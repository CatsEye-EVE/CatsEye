// Every signed-in character at a glance (app/pilots.js): 1, 4 and 12 characters, one failing without the others.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/pilots');

function setup(n, opt = {}) {
  const env = { t: 1e12, chars: [], calls: [], open: 0, most: 0, changed: 0, timers: [], off: new Set(), gate: null, fail: {} };
  for (let i = 1; i <= n; i++) env.chars.push({ id: i, name: 'Pilot ' + i, bad: false });
  const sso = {
    chars: () => env.chars.map((c) => ({ ...c })),
    enabled: (k, id) => !env.off.has(k + id) && !env.off.has(k),
    esi: async (path, o) => {
      assert.equal(+path.split('/')[2], o.char, 'read with its own character');
      env.calls.push(path);
      env.active = env.active || new Map();
      env.active.set(o.char, (env.active.get(o.char) || 0) + 1);
      env.most = Math.max(env.most, env.active.size);
      if (env.gate) await env.gate; else await null;
      const left = env.active.get(o.char) - 1;
      if (left) env.active.set(o.char, left); else env.active.delete(o.char);
      const e = env.fail[o.char];
      if (e && (!e.only || path.includes(e.only))) throw Object.assign(new Error(e.message || 'ESI'), e);
      const body = path.includes('online') ? { online: o.char % 2 === 1 } : path.includes('location') ? { solar_system_id: 30000000 + o.char }
        : path.includes('ship') ? { ship_type_id: 600 + o.char } : { jump_fatigue_expire_date: new Date(env.t + 3600000).toISOString() };
      return { body, expires: env.t + 5000 };
    }
  };
  env.pilots = P.create({ sso: () => (opt.none ? null : sso), changed: () => env.changed++, now: () => env.t,
    later: (f, ms) => { env.timers.push([f, ms]); return 0; } });
  env.settle = async () => { for (let i = 0; i < 400; i++) await null; };
  env.pass = async (ms) => { env.t += ms; env.pilots.tick(); await env.settle(); };
  return env;
}

for (const n of [1, 4, 12]) test(n + ' characters are all read, at most ' + P.PARALLEL + ' at a time', async () => {
  const s = setup(n);
  s.pilots.start();
  await s.settle();
  const rows = s.pilots.list();
  assert.equal(rows.length, n);
  rows.forEach((r) => {
    assert.equal(r.state, r.id % 2 ? 'on' : 'off');
    assert.equal(r.sys, 30000000 + r.id);
    assert.equal(r.ship, 600 + r.id);
    assert.ok(r.fat > s.t && !r.err && !r.old);
  });
  assert.equal(s.calls.length, n * 4);
  assert.ok(s.most <= P.PARALLEL, 'characters at once ' + s.most);
  // nothing again within the minute, then location and ship but not fatigue
  await s.pass(P.GAP - 1000);
  assert.equal(s.calls.length, n * 4);
  await s.pass(2000);
  assert.equal(s.calls.length, n * 7);
});

test('an expired login, a refused permission and a failed read stay with their own character', async () => {
  const s = setup(4);
  s.chars[0].bad = true;
  s.fail[2] = { status: 403 };
  s.fail[3] = { status: 502 };
  s.pilots.start();
  await s.settle();
  const [a, b, c, d] = s.pilots.list();
  assert.equal(a.state, 'bad');
  assert.ok(!s.calls.some((p) => p.includes('/characters/1/')), 'an expired login is not read');
  assert.deepEqual([b.state, b.err], ['error', 'auth']);
  assert.deepEqual([c.state, c.err], ['error', 'net']);
  assert.deepEqual([d.state, d.sys, d.err], ['off', 30000004, '']);
});

test('one failed answer keeps the rest of that character, marked as older', async () => {
  const s = setup(1);
  s.pilots.start();
  await s.settle();
  s.fail[1] = { status: 502, only: 'location' };
  await s.pass(P.GAP + 1);
  const r = s.pilots.list()[0];
  assert.deepEqual([r.state, r.sys, r.old, r.err], ['on', 30000001, true, 'net']);
  assert.ok(r.retry > s.t);
});

test('repeated failures wait longer each time, and a pause asked for by ESI holds every character', async () => {
  const s = setup(1);
  s.fail[1] = { status: 502 };
  s.pilots.start();
  await s.settle();
  const waits = [];
  for (let i = 0; i < 5; i++) {
    const w = s.pilots.list()[0].retry - s.t;
    waits.push(w);
    await s.pass(w);
  }
  assert.deepEqual(waits, [60000, 120000, 300000, 600000, 600000]);

  const h = setup(4);
  h.fail[1] = { status: 420, wait: 90000 };
  h.pilots.start();
  await h.settle();
  const before = h.calls.length;
  await h.pass(P.GAP + 1);
  assert.equal(h.calls.length, before, 'read during the pause');
  delete h.fail[1];
  await h.pass(60000);
  assert.ok(h.calls.length > before);
  assert.ok(h.pilots.list().every((r) => !r.err));
});

test('only what was allowed is read, and no permission reads as unknown, not offline', async () => {
  const s = setup(3);
  ['loc1', 'ship1', 'fat1', 'loc2', 'fat2'].forEach((k) => s.off.add(k));
  s.pilots.start();
  await s.settle();
  const [a, b, c] = s.pilots.list();
  assert.equal(a.state, 'none');
  assert.deepEqual([b.state, b.ship, b.sys], ['part', 602, 0]);
  assert.equal(c.state, 'on');
  assert.deepEqual(s.calls.filter((p) => /\/[12]\//.test(p)), ['/characters/2/ship/']);
});

test('an answer that arrives after signing out or losing the permission is dropped', async () => {
  const s = setup(2);
  let open;
  s.gate = new Promise((r) => { open = r; });
  s.pilots.start();
  s.chars.shift();
  s.off.add('loc2');
  s.pilots.reset();
  s.gate = null;
  open();
  await s.settle();
  const rows = s.pilots.list();
  assert.deepEqual(rows.map((r) => r.id), [2]);
  assert.equal(rows[0].sys, 0, 'location kept without the permission');
});

test('nothing is read while nobody looks, or without a sign-in service', async () => {
  const s = setup(4);
  s.pilots.list();
  s.pilots.tick();
  await s.settle();
  assert.equal(s.calls.length, 0);
  s.pilots.start();
  s.pilots.stop();
  await s.settle();
  const n = s.calls.length;
  await s.pass(P.GAP * 3);
  assert.equal(s.calls.length, n);
  const none = setup(2, { none: true });
  none.pilots.start();
  assert.deepEqual(none.pilots.list(), []);
});
