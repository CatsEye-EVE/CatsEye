'use strict';
// The daily live data check (tools/live-check.js, .github/workflows/live-check.yml): it asks ESI with the app's own
// compatibility date, covers each outside source the app reads, only warns for zKillboard's API (which may refuse a
// runner's address), and the workflow opens one issue on failure and closes it once a run passes again.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const tool = fs.readFileSync(path.join(root, 'tools', 'live-check.js'), 'utf8');
const flow = fs.readFileSync(path.join(root, '.github', 'workflows', 'live-check.yml'), 'utf8');

test('the check covers every source and keeps optional checks separate', () => {
  const { checks } = require('../tools/live-check.js');
  const names = checks.map((c) => c.name);
  assert.equal(new Set(names).size, names.length);
  for (const want of [/ESI status/, /market prices/, /market history/, /market orders/, /Fuzzwork/, /R2Z2/, /zKillboard API/, /EVE-Scout/,
    /ESI routes/, /kills in the last hour/, /jumps in the last hour/, /ESI sovereignty$/, /campaigns/, /warfare systems/, /warfare totals/, /incursions/, /static data/, /Market overview/, /Coalition/, /insurgencies/]) {
    assert.ok(names.some((n) => want.test(n)), String(want));
  }
  assert.deepEqual(checks.filter((c) => c.soft).map((c) => c.name), ['Desktop catalogue', 'Pirate insurgencies (eveonline.com)', 'zKillboard API (system stats)']);
  checks.forEach((c) => assert.equal(typeof c.run, 'function'));
});

// CCP removes routes by compatibility date, so every route the app calls has to be in the list the check compares
// with ESI's specification of that date
test('every ESI route in app/*.js is on the list the daily check compares with the specification', () => {
  const { ROUTES } = require('../tools/live-check.js');
  assert.equal(new Set(ROUTES).size, ROUTES.length);
  const known = ROUTES.map((r) => new RegExp('^' + r.replace(/\{\}/g, '[^/]+') + '$'));
  const roots = Array.from(new Set(ROUTES.map((r) => r.split('/')[1]))).concat('contracts', 'dogma', 'fleets', 'industry', 'loyalty', 'route', 'wars').join('|');
  // a path literal and what is added to it: '/markets/' + rid + '/orders/?' -> /markets/X/orders
  const call = new RegExp("'(/(?:" + roots + ")(?:/[a-z_]+)*/?)(\\?[^']*)?'((?:\\s*\\+\\s*(?:\\([^()]*(?:\\([^()]*\\))?[^()]*\\)|[\\w.\\[\\]]+|'[^']*'))*)", 'g');
  const dir = path.join(root, 'app'), seen = new Set();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js') && !/^(guide|i18n|fieldref)/.test(x))) {
    for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(call)) {
      const tail = m[2] ? '' : (m[3] || '').replace(/\s*\+\s*('([^']*)'|\([^()]*(?:\([^()]*\))?[^()]*\)|[\w.[\]]+)/g, (a, b, lit) => (lit !== undefined ? lit : 'X'));
      const p = (m[1] + tail).split('?')[0].replace(/\/$/, '').replace(/([a-z])X$/, '$1').replace(/\/X+$/, '/X');
      if (known.some((r) => r.test(p.replace(/\/X$/, '')))) { seen.add(p.replace(/\/X$/, '')); continue; }   // '/status/' + ESI_DATE
      seen.add(p);
      assert.ok(known.some((r) => r.test(p)), f + ': ' + p);
    }
  }
  assert.ok(seen.size >= 20, 'found only ' + Array.from(seen).join(' '));
});

test('ESI is asked with the date the app uses, and only GET requests are sent', () => {
  const live = fs.readFileSync(path.join(root, 'app', 'live.js'), 'utf8');
  assert.match(tool, /app', 'live\.js'/);
  assert.match(live, /compatibility_date=\d{4}-\d{2}-\d{2}/);
  assert.doesNotMatch(tool, /method:\s*'(POST|PUT|DELETE|PATCH)'/);
});

test('the workflow runs daily, reads the code only, and keeps one issue for failures', () => {
  assert.match(flow, /schedule:\s*\n\s*- cron: '41 12 \* \* \*'/);
  assert.match(flow, /workflow_dispatch:/);
  assert.match(flow, /contents: read/);
  assert.match(flow, /issues: write/);
  assert.doesNotMatch(flow, /contents: write|pages: write|releases/);
  assert.match(flow, /title="Live data check failed"/);
  assert.match(flow, /state=closed/);
  assert.match(flow, /if: steps\.run\.outcome == 'failure'\s*\n\s*run: exit 1/);
});

test('a fresh Steam timestamp cannot hide a stale currency', async (t) => {
  const d = JSON.parse(fs.readFileSync(path.join(root, 'data/sales.json'), 'utf8'));
  const now = new Date().toISOString();
  d.days.at(-1)[0] = now.slice(0, 10);
  d.shop.at = d.steam.at = now.slice(0, 16);
  d.steam.times = Object.fromEntries(Object.keys(d.steam.log.at(-1)[1]).map(c => [c, d.steam.at]));
  t.mock.method(global, 'fetch', async () => ({ status: 200, text: async () => JSON.stringify(d) }));
  const check = require('../tools/live-check.js').checks.find(c => c.name.startsWith('PLEX and Omega'));
  await check.run();
  d.steam.times.KRW = '2020-01-01T12:00';
  await assert.rejects(check.run(), /KRW/);
});

test('live checks catch stale parts, exports and missing supporters independently', async t => {
  const { checks } = require('../tools/live-check');
  const run = prefix => checks.find(c => c.name.startsWith(prefix)).run();
  let now = Date.parse('2026-12-28T11:30Z'), body, modified;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(global, 'fetch', async url => ({
    status: 200, headers: { get: () => modified },
    text: async () => url.includes('/notice/main/') ? '{"items":[],"unlimited":[{}]}' :
      typeof body === 'string' ? body : JSON.stringify(body)
  }));
  for (const [file, key, days] of [['lpstore.js', 'WC_LP', 4], ['npc.js', 'WC_NPC', 16]]) {
    body = 'window.' + key + '={"at":' + (now / 1000 - days * 86400) + '};';
    await run(file);
    now += 1000;
    await assert.rejects(run(file), /days old/);
  }
  body = { t: Array(300), mv: {}, vs: [], vs7: [], mi: [1], mn: [], k: [], mer: { m: '2026-11' },
    date: '2026-12-27', now: { t: now / 1000, ref: 1, mv: {} }, iv: { t1: now / 1000 }, s0: '2026-12-02', s1: '2026-12-02' };
  await assert.rejects(run('Market overview'), /mineral/);
  body.s0 = body.s1 = body.date;
  body.mer.m = '2026-07';
  await assert.rejects(run('Market overview'), /monthly/);
  body = {};
  await assert.rejects(run('Supporters'), /supporter list/);
  body.unlimited = [{}];
  await run('Supporters');
  body = '{"releaseDate":"2030-12-28T00:00:00Z"}\n{}';
  await assert.rejects(run('Desktop catalogue'), /catalogue/);
  body = Array(100).fill({ system_id: 1, ship_kills: 0, npc_kills: 0, pod_kills: 0, ship_jumps: 0 });
  modified = 'Mon, 28 Dec 2026 08:00:00 GMT';
  for (const name of ['ESI kills', 'ESI jumps']) {
    now = Date.parse('2026-12-28T11:29Z');
    await run(name);
    now += 60000;
    await assert.rejects(run(name), /Last-Modified/);
  }
});
