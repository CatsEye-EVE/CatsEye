// Several devices of one player over the store's own code (app/sync.js, server/sync/worker.js): changes on two sides,
// deletions, a long absence, wrong clocks, the first merge and its way back, the lock
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sqlite, setup } = require('./sync-setup');
const { read } = require('./helpers');
const skip = sqlite ? false : 'needs node:sqlite', FILE = require.resolve('../app/sync.js'), A = 90000001, DAY = 864e5;
const fresh = () => { delete require.cache[FILE]; return require(FILE); };

// a device: its storage, and a stand-in for the app that reads values and writes them back tidied, as app/map.js does
function device(s, start, opt = {}) {
  const S = fresh(), kept = new Map(Object.entries(start || {}).map(([k, v]) => [k, JSON.stringify(v)]));
  const d = { S, kept, skew: opt.skew || 0, online: true, applied: [], get: (k) => (kept.has(k) ? JSON.parse(kept.get(k)) : null), set(k, v) { kept.set(k, JSON.stringify(v)); d.S.parts.stampNow(); } };
  d.now = () => s.at + d.skew;
  d.boot = (engine) => { d.S = engine || fresh(); d.S.init({ load: d.get, save: (k, v) => kept.set(k, JSON.stringify(v)), drop: (k) => kept.delete(k), now: d.now, sso: () => null, lang: () => 'en',
    applied(keys) { d.applied.push(Object.keys(keys)); const b = d.get('bm'); if (keys.bm && b) { Object.values(b.items).forEach((x) => { x.n = String(x.n || ''); }); kept.set('bm', JSON.stringify(b)); } },
    fetch: async (u, o) => { if (!d.online) throw new Error('offline'); return s.raw(u.split('/').pop(), o.headers.Authorization, o.body, s.at); } }); };
  d.boot(S);
  d.token = (id = A) => s.token(id, {}, s.at);
  d.start = async () => { d.code = await d.S.begin(await d.token()); return d.code; };
  d.join = async (code, how = 'both') => { const t = await d.token(), p = await s.call('peek', 'Bearer ' + t, {}, s.at), got = await d.S.tryCode(code, p.doc); d.apart = d.S.apart(got.d); return d.S.join(t, got, p.doc, p.rev, how); };
  d.sync = () => d.S.run(true);
  d.restart = () => d.boot();
  return d;
}
async function world() { const s = await setup(); s.at = Date.UTC(2026, 11, 24, 12); return s; }
const bm = (o, more) => Object.assign({ items: Object.fromEntries(Object.entries(o).map(([k, n]) => [k, { c: '#ff0000', n, t: 5, d: 0 }])), avoid: [], area: [] }, more);
const names = (d) => Object.fromEntries(Object.entries(d.get('bm').items).map(([k, v]) => [k, v.n]));
const later = (s, ms) => { s.at += ms; };

test('two devices end up the same, whatever each of them changed', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'home', 2: 'staging' }), follows: [{ id: 7, kind: 'character', name: 'Foe', c: '#fff' }], homes: { [A]: 30000142 }, jdc: 5, sso: { secret: 1 }, chain: { n: [1] } });
  const code = await pc.start();
  assert.match(code, /^[0-9A-HJKMNP-TV-Z]{12}$/);
  const phone = device(s, {}); await phone.join(code);
  assert.deepEqual(names(phone), { 1: 'home', 2: 'staging' }); assert.equal(phone.get('jdc'), 5); assert.deepEqual(phone.get('homes'), { [A]: 30000142 });
  assert.equal(phone.get('sso'), null); assert.equal(phone.get('chain'), null, 'logins and the chain stay where they are');
  // both change different things, without having met
  later(s, 1000); pc.set('bm', bm({ 1: 'home', 2: 'new staging' })); pc.set('follows', []);
  later(s, 1000); phone.set('bm', bm({ 1: 'home', 2: 'staging', 3: 'camp' })); phone.set('jdc', 4);
  await pc.sync(); await phone.sync(); await pc.sync();
  for (const d of [pc, phone]) { assert.deepEqual(names(d), { 1: 'home', 2: 'new staging', 3: 'camp' }); assert.equal(d.get('jdc'), 4); assert.deepEqual(d.get('follows'), []); }
  // the same thing on both: the later one stays
  later(s, 1000); pc.set('jdc', 3); later(s, 1000); phone.set('jdc', 2);
  await phone.sync(); await pc.sync(); await phone.sync();
  assert.equal(pc.get('jdc'), 2); assert.equal(phone.get('jdc'), 2);
});

test('both save at the same moment and nothing is lost', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'a' }) }), code = await pc.start(), lap = device(s, {}); await lap.join(code);
  later(s, 1000); pc.set('bm', bm({ 1: 'a', 2: 'pc' })); lap.set('bm', bm({ 1: 'a', 3: 'laptop' }));
  await Promise.all([pc.sync(), lap.sync()]); await pc.sync(); await lap.sync();
  assert.deepEqual(names(pc), { 1: 'a', 2: 'pc', 3: 'laptop' }); assert.deepEqual(names(lap), names(pc));
  const n = s.env.DB.db.prepare('SELECT rev FROM bundles').get().rev; await pc.sync(); await lap.sync();
  assert.equal(s.env.DB.db.prepare('SELECT rev FROM bundles').get().rev, n, 'and then it is quiet');
});

test('what was deleted stays deleted, also for a device that was away for half a year', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'a', 2: 'b', 3: 'c' }) }), code = await pc.start(), old = device(s, {}); await old.join(code);
  later(s, DAY); pc.set('bm', bm({ 1: 'a', 3: 'c' })); await pc.sync();
  later(s, DAY); old.online = false; old.set('bm', bm({ 1: 'a', 2: 'b', 3: 'c', 4: 'made on the road' }));
  later(s, 180 * DAY); pc.set('jdc', 4); await pc.sync();   // the notes of old deletions are gone by now
  assert.equal(JSON.stringify(pc.get('syncDoc')).includes('bm/2'), false);
  old.online = true; old.restart(); await old.sync(); await pc.sync();
  assert.deepEqual(names(old), { 1: 'a', 3: 'c', 4: 'made on the road' }); assert.deepEqual(names(pc), names(old));
});

test('a clock that is wrong loses no edit', { skip }, async () => {
  const s = await world(), pc = device(s, { jdc: 1 }, { skew: 3 * 365 * DAY }), code = await pc.start(), lap = device(s, {}, { skew: -400 * DAY }); await lap.join(code);
  for (const [d, o, v] of [[lap, pc, 2], [pc, lap, 3], [lap, pc, 4], [pc, lap, 5]]) { later(s, 60000); d.set('jdc', v); await d.sync(); await o.sync(); assert.equal(o.get('jdc'), v); }
  pc.skew = 9 * 365 * DAY; pc.set('jdc', 1); await pc.sync();   // the clock jumps while the page is open: noted far ahead, put right on the way
  later(s, 60000); await lap.sync(); lap.set('jdc', 2); await lap.sync(); await pc.sync();
  assert.equal(pc.get('jdc'), 2);
});

test('the first merge keeps both sides, and can be taken back everywhere', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'pc', 2: 'both, pc' }), jdc: 5, follows: [{ id: 7, kind: 'character', name: 'Foe', c: '#fff' }] }), code = await pc.start(), before = { bm: bm({ 2: 'both, laptop', 9: 'laptop' }), jdc: 3, nearRange: 10 };
  before.bm.items[5] = { c: '#0f0', n: '', t: 0, d: 1 };   // set by the app itself: perhaps deleted on the PC long ago
  const lap = device(s, before); later(s, DAY); await lap.join(code);
  assert.equal(lap.apart, 4, 'two bookmarks, two settings');
  assert.deepEqual(names(lap), { 1: 'pc', 2: 'both, pc', 9: 'laptop' }); assert.equal(lap.get('jdc'), 5); assert.equal(lap.get('nearRange'), 10);
  await pc.sync(); assert.deepEqual(names(pc), names(lap)); assert.equal(pc.get('nearRange'), 10);
  later(s, DAY); pc.set('bm', bm({ 1: 'pc', 2: 'both, pc', 9: 'laptop', 11: 'since then' })); await pc.sync();
  assert.ok(lap.S.undoOf()); await lap.S.undo();
  assert.deepEqual(lap.get('bm'), before.bm); assert.equal(lap.get('jdc'), 3); assert.equal(lap.get('nearRange'), 10); assert.equal(lap.get('follows'), null);
  assert.equal(lap.S.active(), false); assert.equal(lap.get('sync'), null);
  await pc.sync(); assert.deepEqual(names(pc), { 1: 'pc', 2: 'both, pc', 11: 'since then' }); assert.equal(pc.get('nearRange'), null);
});

test('taking the bundle’s settings instead leaves nothing of this device in it', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'pc' }) }), code = await pc.start(), lap = device(s, { bm: bm({ 9: 'laptop' }), nearRange: 10 });
  await lap.join(code, 'theirs'); await pc.sync();
  assert.deepEqual(names(lap), { 1: 'pc' }); assert.equal(lap.get('nearRange'), null); assert.deepEqual(names(pc), { 1: 'pc' });
  await lap.S.undo(); assert.deepEqual(names(lap), { 9: 'laptop' }); assert.equal(lap.get('nearRange'), 10); await pc.sync(); assert.deepEqual(names(pc), { 1: 'pc' });
});

test('an undo without a network changes nothing', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'pc' }) }), code = await pc.start(), lap = device(s, { bm: bm({ 9: 'laptop' }) }); await lap.join(code);
  lap.online = false; await assert.rejects(lap.S.undo()); assert.deepEqual(names(lap), { 1: 'pc', 9: 'laptop' });
  lap.online = true; await lap.S.retry(); await pc.sync(); assert.deepEqual(names(pc), { 1: 'pc', 9: 'laptop' });
});

test('the store cannot read a thing, and a wrong code opens nothing', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 30000142: 'my secret hole' }) }), code = await pc.start(), lap = device(s, {});
  const kept = s.env.DB.db.prepare('SELECT * FROM bundles').get();
  assert.ok(!Buffer.from(kept.doc, 'base64').toString('latin1').includes('secret'));
  const sent = JSON.stringify([kept, s.env.DB.db.prepare('SELECT * FROM devices').all()]); assert.ok(!sent.includes(code));
  await assert.rejects(lap.join('0000-0000-0000'), /code/); assert.equal(lap.get('sync'), null);
  await lap.join(' ' + pc.S.showCode(code).toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l') + ' ');
  assert.deepEqual(names(lap), { 30000142: 'my secret hole' });
  // a parcel somebody at the store has changed is refused, and what is here stays
  s.env.DB.db.prepare('UPDATE bundles SET doc = ?, rev = 9').run(kept.doc.slice(0, -8) + 'AAAAAAA='); await lap.sync();
  assert.equal(lap.S.state.err, 'code'); assert.deepEqual(names(lap), { 30000142: 'my secret hole' });
});

test('membership over, switched off elsewhere, no network: the settings here stay and go on working', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'a' }) }), code = await pc.start(), lap = device(s, {}); await lap.join(code);
  lap.online = false; lap.set('jdc', 2); assert.equal(await lap.sync(), false); assert.equal(lap.S.state.err, 'net'); assert.equal(lap.get('jdc'), 2);
  lap.online = true; await lap.S.retry(); assert.equal(lap.S.state.err, ''); await pc.sync(); assert.equal(pc.get('jdc'), 2);
  const list = s.world.members; s.world.members = []; s.P.reset(); await pc.sync();
  assert.equal(pc.S.state.err, 'tier'); assert.equal(pc.S.state.until, s.at + 90 * DAY); assert.deepEqual(names(pc), { 1: 'a' });
  later(s, 3 * DAY); pc.set('bm', bm({ 1: 'a', 2: 'while it was off' }));
  s.world.members = list; s.P.reset(); await pc.S.retry(); await lap.sync(); assert.deepEqual(names(lap), { 1: 'a', 2: 'while it was off' });
  await pc.S.mine('others'); await lap.sync();
  assert.equal(lap.S.state.err, 'device'); assert.equal(lap.S.active(), false); assert.deepEqual(names(lap), { 1: 'a', 2: 'while it was off' });
});

test('the database taken back to an older day costs nothing', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'a' }) }); await pc.start();
  const old = s.env.DB.db.prepare('SELECT * FROM bundles').get();
  later(s, DAY); pc.set('bm', bm({ 1: 'a', 2: 'b' })); await pc.sync();
  s.env.DB.db.prepare('UPDATE bundles SET doc = ?, rev = ?').run(old.doc, old.rev); await pc.sync();
  assert.deepEqual(names(pc), { 1: 'a', 2: 'b' });
  assert.deepEqual(Object.keys((await pc.S.parts.unlock(pc.get('sync').k, s.env.DB.db.prepare('SELECT doc FROM bundles').get().doc)).e).sort(), ['bm/1', 'bm/2']);
});

test('longer lists than the app shows are kept, not cut', { skip }, async () => {
  const s = await world(), f = (from, n) => Array.from({ length: n }, (_, i) => ({ id: from + i, kind: 'character', name: 'P' + (from + i), c: '#fff' }));
  const pc = device(s, { follows: f(1, 150) }), code = await pc.start(), lap = device(s, { follows: f(1001, 150) }); await lap.join(code); await pc.sync(); await lap.sync();
  assert.equal(pc.get('follows').length, 200); assert.equal(pc.get('follows')[0].id, 1, 'the own order first');
  assert.equal(Object.values(pc.get('syncDoc').e).filter((x) => x.length > 1).length, 300);
  pc.set('follows', pc.get('follows').slice(100)); await pc.sync(); await lap.sync();
  assert.equal(Object.values(lap.get('syncDoc').e).filter((x) => x.length > 1).length, 200, 'and come into view when there is room');
});

test('settings this version does not know go through untouched', { skip }, async () => {
  const s = await world(), pc = device(s, { jdc: 1 }), code = await pc.start(), P = pc.S.parts, st = pc.get('syncDoc');
  st.e['new/1'] = [s.at, { x: 1 }]; st.e['s/future'] = [s.at, 7]; st.p = { 'new/1': 1, 's/future': 1 }; pc.kept.set('syncDoc', JSON.stringify(st)); await pc.sync();
  const lap = device(s, {}); await lap.join(code); later(s, 1000); lap.set('jdc', 2); await lap.sync(); await pc.sync();
  assert.deepEqual(P.entries().e['new/1'][1], { x: 1 }); assert.equal(P.entries().e['s/future'][1], 7); assert.equal(pc.get('jdc'), 2); assert.equal(lap.get('future'), null);
});

test('nothing private is among what moves', () => {
  const S = fresh(), never = ['sso', 'ssoRoom', 'dcHook', 'admin', 'adminBox', 'chain', 'chainUndo', 'draw', 'roomLocks', 'lastRoom', 'asHist', 'seen', 'haulTrips', 'haulTrip', 'gankFit', 'gankCargo', 'apIn', 'reIn', 'oreNeed', 'alertWays', 'sync', 'syncDoc', 'syncUndo', 'names', 'daily', 'daysKey'];
  assert.deepEqual(S.KEYS.filter((k) => never.includes(k)), []);
  const all = read('app/map.js') + read('app/mktview.js') + read('app/pi.js') + read('app/appraisal.js') + read('app/refine.js') + read('app/lpstore.js') + read('app/map-settings.js');
  S.KEYS.forEach((k) => assert.ok(all.includes("save('" + k + "'"), k + ' is still a key of the app'));
  assert.equal(S.LISTS.follows.max, +/FOLLOW_ALL = (\d+)/.exec(all)[1]); assert.equal(S.LISTS.mktMine.max, +/MINE_MAX = (\d+)/.exec(all)[1]);
});

test('the window says everything in seven languages', () => {
  const W = require('../app/syncwin.js'), src = read('app/syncwin.js'), holes = (s) => (s.match(/\{\d\}/g) || []).sort().join();
  assert.deepEqual(W.LANGS, JSON.parse(/LANGS = (\[[^\]]+\])/.exec(read('app/map.js'))[1].replace(/'/g, '"')));
  for (const [k, row] of Object.entries(W.TX)) {
    assert.equal(row.length, 7, k); row.forEach((x, i) => { assert.ok(x.trim(), k); assert.equal(holes(x), holes(row[1]), k + ' ' + W.LANGS[i]); });
    assert.ok(!/[—–]/.test(row[0]), k + ': no dashes in Korean');
  }
  const used = new Set([...src.matchAll(/T\('(\w+)'/g)].map((m) => m[1]).concat([...src.matchAll(/\? '(offQ|offLast)'|: '(offQ|offLast)'/g)].map((m) => m[1] || m[2]), ['movesV', 'staysV', 'whereV', 'moves', 'stays', 'where']));
  assert.deepEqual([...used].filter((k) => !W.TX[k]), []); assert.deepEqual(Object.keys(W.TX).filter((k) => !used.has(k)), []);
});

test('a sync login asks separately for waypoint permission and keeps neither token', { skip }, async () => {
  const s = await world(), scopes = ['publicData', 'esi-ui.write_waypoint.v1'], token = await s.token(A, { scp: scopes });
  const saved = new Map(), storage = { getItem: (k) => saved.get(k), setItem: (k, v) => saved.set(k, v), removeItem: (k) => saved.delete(k) };
  const W = { atob, btoa, TextDecoder, TextEncoder, URL, URLSearchParams, setTimeout, clearTimeout, setInterval() {}, crypto, addEventListener() {},
    localStorage: storage, sessionStorage: storage, location: { search: '' }, wcDesktop: { credentials: storage, async login(url) {
      const q = new URL(url).searchParams;
      assert.deepEqual(q.get('scope').split(' '), scopes);
      return q.get('redirect_uri') + '?code=test&state=' + q.get('state');
    } }, fetch: async () => Response.json({ access_token: token, refresh_token: 'secret-refresh' }) };
  W.window = W; require('node:vm').runInNewContext(read('app/sso.js'), W);
  assert.equal((await W.WCSSO.who()).who, token);
  const plain = await s.token(A, { scp: 'publicData' });
  W.fetch = async () => Response.json({ access_token: plain });
  await assert.rejects(W.WCSSO.who(), /state/);
  assert.equal(W.WCSSO.current(), null); assert.equal(W.WCSSO.plain(), null);
  assert.ok(![...saved.values()].some((v) => v.includes(token) || v.includes(plain) || v.includes('secret-refresh')));
  assert.doesNotMatch(read('app/syncwin.js'), /\.proof\(/);
});

for (const how of ['both', 'theirs']) test('no merge without a verified undo copy: ' + how, { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'pc' }) }), lap = device(s, { bm: bm({ 9: 'lap' }), jdc: 3 });
  const code = await pc.start(), set = lap.kept.set.bind(lap.kept);
  if (how === 'both') set('syncUndo', JSON.stringify({ at: s.at, raw: {}, mine: {} }));
  lap.kept.set = (k, v) => { if (k !== 'syncUndo') set(k, v); };
  await assert.rejects(lap.join(code, how), /storage/);
  assert.deepEqual(names(lap), { 9: 'lap' }); assert.equal(lap.get('jdc'), 3);
  assert.equal(lap.S.active(), false); assert.deepEqual(lap.applied, []);
});

for (const race of [false, true]) test('undo keeps a remote edit ' + (race ? 'during save' : 'before load'), { skip }, async () => {
  const s = await world(), pc = device(s), lap = device(s, { bm: bm({ 8: 'keep', 9: 'remove' }) });
  await lap.join(await pc.start()); await pc.sync();
  later(s, 1000); pc.set('bm', bm({ 8: 'edited', 9: 'remove' }));
  if (race) {
    const raw = s.raw;
    s.raw = async (...args) => {
      if (args[0] === 'save') { s.raw = raw; await pc.sync(); }
      return raw(...args);
    };
  } else await pc.sync();
  later(s, 1000); await lap.S.undo(); await pc.sync();
  assert.deepEqual(names(pc), { 8: 'edited' });
  assert.deepEqual(names(lap), { 8: 'keep', 9: 'remove' });
});

for (const key of ['bm', 'syncDoc', 'sync']) test('join rolls back a failed ' + key + ' write', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'remote' }), jdc: 2 }), code = await pc.start();
  const lap = device(s, { bm: bm({ 9: 'lap' }), jdc: 3 }), set = lap.kept.set.bind(lap.kept);
  const bundle = () => s.env.DB.db.prepare('SELECT rev, doc FROM bundles').get(), before = bundle();
  lap.kept.set = (k, v) => k === key && (k !== 'bm' || v.includes('remote')) ? false : set(k, v);
  await assert.rejects(lap.join(code, key === 'syncDoc' ? 'theirs' : 'both'), /storage/);
  assert.equal(lap.S.active(), false);
  assert.equal(lap.get('jdc'), 3);
  assert.deepEqual(names(lap), { 9: 'lap' });
  assert.deepEqual(bundle(), before);
});

test('losing the sync document forces a full load even on a send-only round', { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'remote' }), jdc: 2 }), lap = device(s);
  await lap.join(await pc.start());
  lap.kept.delete('syncDoc'); lap.kept.delete('bm');
  later(s, 1000); lap.set('jdc', 3);
  const calls = [], raw = s.raw;
  s.raw = async (...args) => { calls.push(args[0]); return raw(...args); };
  assert.equal(await lap.S.run(false), true);
  assert.equal(calls[0], 'load');
  assert.deepEqual(names(lap), { 1: 'remote' });
  await pc.sync();
  assert.deepEqual(names(pc), { 1: 'remote' });
});

for (const key of ['bm', 'syncDoc']) test('settings from another device come in whole or not at all: ' + key, { skip }, async () => {
  const s = await world(), pc = device(s, { bm: bm({ 1: 'a' }), jdc: 5 }), lap = device(s);
  await lap.join(await pc.start());
  later(s, 1000); pc.set('jdc', 4); pc.set('bm', bm({ 1: 'b' })); await pc.sync();
  const set = lap.kept.set.bind(lap.kept);
  lap.kept.set = (k, v) => (k === key ? false : set(k, v));
  later(s, 1000); await lap.sync();
  assert.equal(lap.get('jdc'), 5, 'nothing of it stays'); assert.deepEqual(names(lap), { 1: 'a' });
  // the other device goes on; the one that had no room must not pass the older value off as an edit of its own
  later(s, 1000); pc.set('jdc', 3); await pc.sync();
  lap.kept.set = set; later(s, DAY); await lap.sync(); await pc.sync();
  for (const d of [pc, lap]) { assert.equal(d.get('jdc'), 3); assert.deepEqual(names(d), { 1: 'b' }); }
});

test('a first device that cannot keep its code leaves no bundle behind', { skip }, async () => {
  for (const key of ['syncDoc', 'sync']) {
    const s = await world(), pc = device(s, { jdc: 5 }), set = pc.kept.set.bind(pc.kept);
    pc.kept.set = (k, v) => (k === key ? false : set(k, v));
    await assert.rejects(pc.start(), /storage/);
    assert.equal(s.env.DB.db.prepare('SELECT count(*) n FROM bundles').get().n, 0);
    pc.kept.set = set; assert.match(await pc.start(), /^[0-9A-Z]{12}$/); assert.equal(pc.get('jdc'), 5);
  }
});

test('a cut-off join reply cannot replace this device’s settings', { skip }, async () => {
  const s = await world(), pc = device(s, { jdc: 5 }), lap = device(s, { jdc: 2 });
  const code = await pc.start(), raw = s.raw;
  s.raw = (...args) => args[0] === 'join' ? new Response('{"dev":') : raw(...args);
  await assert.rejects(lap.join(code, 'theirs'), /net/);
  assert.equal(lap.get('jdc'), 2);
  assert.deepEqual(lap.applied, []);
  assert.equal(lap.get('syncUndo'), null);
  assert.equal(lap.get('syncDoc'), null);
});

test('a join with an incomplete device key cannot apply settings and then lose the undo copy', { skip }, async () => {
  const s = await world(), pc = device(s, { jdc: 5 }), lap = device(s, { jdc: 2 });
  const code = await pc.start(), raw = s.raw;
  s.raw = async (...args) => {
    const reply = await raw(...args);
    if (args[0] !== 'join') return reply;
    const j = await reply.json();
    j.key = j.key.slice(1);
    return Response.json(j);
  };
  await assert.rejects(lap.join(code, 'theirs'), /net/);
  assert.equal(lap.get('jdc'), 2);
  assert.deepEqual(lap.applied, []);
  assert.equal(lap.S.active(), false);
});

for (const create of [false, true]) test('another tab’s connection, settings and undo survive a late ' + (create ? 'first device' : 'join'), { skip }, async () => {
  const s = await world(), pc = device(s, { jdc: 5 }), lap = device(s, { jdc: 2 });
  s.world.members.push({ ...s.world.members[0], id: A + 1 });
  const code = await pc.start(), raw = s.raw;
  let release;
  const waiting = new Promise(ready => {
    s.raw = async (...args) => {
      const reply = await raw(...args);
      if (args[0] !== 'join') return reply;
      return new Promise(resolve => { release = () => resolve(reply); ready(); });
    };
  });
  const first = create ? lap.S.begin(await lap.token(A + 1)) : lap.join(code, 'theirs');
  await waiting;
  s.raw = raw;
  lap.restart();
  await lap.join(code, 'theirs');
  const joined = lap.S.conf().dev;
  later(s, 1000);
  lap.set('jdc', 4);
  release();
  await first;
  assert.equal(lap.get('jdc'), 4);
  assert.equal(lap.S.conf().dev, joined);
  assert.equal(lap.S.undoOf().raw.jdc, 2);
  assert.equal(s.env.DB.db.prepare('SELECT COUNT(*) AS n FROM devices').get().n, 2);
  assert.equal(s.env.DB.db.prepare('SELECT COUNT(*) AS n FROM bundles').get().n, 1);
});

test('a save without a revision leaves the edit pending for a retry', { skip }, async () => {
  const s = await world(), pc = device(s, { jdc: 5 }), lap = device(s);
  await lap.join(await pc.start());
  later(s, 1000); pc.set('jdc', 2);
  const raw = s.raw;
  s.raw = (...args) => args[0] === 'save' ? Response.json({}) : raw(...args);
  assert.equal(await pc.sync(), false);
  assert.equal(pc.S.state.err, 'net');
  assert.ok(pc.get('syncDoc').p['s/jdc']);
  s.raw = raw;
  assert.equal(await pc.S.retry(), true);
  await lap.sync();
  assert.equal(lap.get('jdc'), 2);
});

test('a load with a newer revision but no settings must be retried', { skip }, async () => {
  const s = await world(), pc = device(s, { jdc: 5 }), lap = device(s);
  await lap.join(await pc.start());
  later(s, 1000); pc.set('jdc', 3); await pc.sync();
  const raw = s.raw;
  s.raw = () => Response.json({ rev: pc.S.conf().rev });
  assert.equal(await lap.sync(), false);
  s.raw = raw;
  await lap.S.retry();
  assert.equal(lap.get('jdc'), 3);
});

test('a late refusal for a disconnected device cannot disconnect a new join in another tab', { skip }, async () => {
  const s = await world(), pc = device(s, { jdc: 5 }), lap = device(s);
  const code = await pc.start();
  await lap.join(code);
  const old = lap.S, raw = s.raw;
  let release;
  s.raw = (...args) => args[0] === 'load' ? new Promise(resolve => { release = () => resolve(raw(...args)); }) : raw(...args);
  const pending = old.run(true);
  s.raw = raw;
  await old.off();
  lap.restart();
  await lap.join(code);
  const joined = lap.S.conf();
  release();
  assert.equal(await pending, false);
  assert.deepEqual(lap.S.conf(), joined);
  assert.ok(lap.S.undoOf());
});

test('undo restores before a slow leave reply can overwrite a later edit from another tab', { skip }, async () => {
  const s = await world(), pc = device(s, { jdc: 5 }), lap = device(s, { jdc: 2 });
  await lap.join(await pc.start(), 'theirs');
  const raw = s.raw;
  let release;
  const leaving = new Promise(start => {
    s.raw = (...args) => args[0] === 'leave' ? new Promise(resolve => {
      release = () => resolve(raw(...args));
      start();
    }) : raw(...args);
  });
  const undo = lap.S.undo();
  await leaving;
  const restored = lap.get('jdc');
  lap.set('jdc', 4);
  release();
  await undo;
  assert.equal(lap.get('jdc'), 4);
  assert.equal(restored, 2);
});
