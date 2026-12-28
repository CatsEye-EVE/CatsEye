// Fewer zKillboard requests for fight reports: a fight the live feed saw is read killmail by killmail from ESI with
// the hashes the feed kept; route look-ahead waits behind reports; a stopped queue says so even without an HTTP status.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');
const F = require('../app/killfeed.js');

const js = read('app/map.js');
// one top-level function of app/map.js by name, its source up to the matching closing brace
function fn(name) {
  const at = js.indexOf('  function ' + name + '(');
  assert.ok(at >= 0, name);
  let i = js.indexOf('{', at), d = 0;
  for (; i < js.length; i++) { if (js[i] === '{') d++; else if (js[i] === '}' && --d === 0) break; }
  return js.slice(at, i + 1);
}
const T0 = Date.UTC(2026, 11, 14, 2, 0, 0);
const HASH = 'a'.repeat(40);
function row(id, t, sys, hash, victim, att) {
  return [id, id, t, sys, 587, 10e6, [victim || 0, 1, 2], 1, (att || []).map((c) => [c, 3, 4, 587]), [[4, 1]], 0, hash, 2e6, 40000001];
}
function load(kills, status) {
  const ctx = { window: { WCFeed: { kills: () => kills, status: () => status } }, Infinity, Promise };
  vm.createContext(ctx);
  vm.runInContext('var FEED_LATE = 10 * 60000;\n' + ['repPool', 'repFeedCovers', 'repFeedWhere', 'repFeed'].map(fn).join('\n'), ctx);
  return ctx;
}

test('a live-feed kill row keeps the killmail hash, the dropped value and the location', () => {
  const d = { sequence_id: 9, killmail_id: 123, hash: 'h2',
    esi: { killmail_time: '2026-12-14T02:00:00Z', solar_system_id: 30000142, victim: { ship_type_id: 587, character_id: 5 }, attackers: [{ character_id: 7, final_blow: true }] },
    zkb: { hash: 'h1', totalValue: 12.4e6, droppedValue: 3.6e6, locationID: 50000001 } };
  const r = F.akRow(d);
  assert.strictEqual(r[11], 'h1');
  assert.strictEqual(r[12], 3600000);
  assert.strictEqual(r[13], 50000001);
  assert.strictEqual(F.akRow(Object.assign({}, d, { zkb: { totalValue: 1 } }))[11], 'h2');
});

test('a fight from the live kills is read from the feed when every killmail of it has a hash', () => {
  const w = { from: T0 - 600000, to: T0 + 600000 };
  const kills = [row(1, T0, 30000142, HASH), row(2, T0 + 60000, 30000142, HASH), row(3, T0, 30000144, HASH)];
  const c = load(kills, { since: 0, at: 0 });
  const got = c.repFeed({ war: true, ids: [1, 2] }, 30000142, w);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(got)), [
    { killmail_id: 1, zkb: { hash: HASH, totalValue: 10e6, droppedValue: 2e6, locationID: 40000001 } },
    { killmail_id: 2, zkb: { hash: HASH, totalValue: 10e6, droppedValue: 2e6, locationID: 40000001 } }]);
  // a killmail of the fight the feed no longer has, or a row kept before hashes: zKillboard as before
  assert.strictEqual(c.repFeed({ war: true, ids: [1, 2, 9] }, 30000142, w), null);
  const old = load([row(1, T0, 30000142, HASH), row(2, T0, 30000142, '')], {});
  assert.strictEqual(old.repFeed({ war: true, ids: [1, 2] }, 30000142, w), null);
});

test('a fight from logs uses the feed only when the feed read without a gap from before it to well after it', () => {
  const w = { from: T0 - 600000, to: T0 + 600000 };
  const kills = [row(0, T0 - 3000000, 30000100, HASH), row(1, T0, 30000142, HASH, 0, [11, 12]), row(2, T0 + 60000, 30000142, HASH, 12)];
  const confirmed = { since: T0 - 3600000, at: T0 + 1800000, checkedAt: T0 + 1200000, err: '' };
  const ok = load(kills, confirmed);
  assert.strictEqual(ok.repFeed({}, 30000142, w).length, 2);
  assert.strictEqual(ok.repFeedWhere([12, 99], w), 30000142);
  assert.strictEqual(ok.repFeedWhere([99], w), 0);
  // the feed started after the fight began, has not read far enough past it, or stopped on an error
  // A recent history response alone cannot extend coverage. Require a confirmed head
  // at least ten minutes past the end, including after a legacy snapshot is restored.
  [{ ...confirmed, since: T0 }, { ...confirmed, checkedAt: T0 + 900000 }, { ...confirmed, err: 'x' },
    { ...confirmed, checkedAt: confirmed.checkedAt - 1 }, { since: confirmed.since, at: confirmed.at }]
    .forEach((st) => {
      const c = load(kills, st);
      assert.strictEqual(c.repFeed({}, 30000142, w), null);
      assert.strictEqual(c.repFeedWhere([12], w), null);
    });
});

test('killmails from the feed are read a few at a time from ESI, in order, a failed one as null', async () => {
  const c = load([], {});
  let open = 0, most = 0;
  const out = await c.repPool([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3, (x) => {
    open++; most = Math.max(most, open);
    return new Promise((ok, no) => setTimeout(() => { open--; if (x === 4) no(new Error('x')); else ok(x * 10); }, 5));
  });
  assert.deepStrictEqual(Array.from(out), [10, 20, 30, null, 50, 60, 70, 80, 90, 100]);
  assert.ok(most <= 3);
});

test('the report reads the feed first and no longer searches zKillboard by pilot when the feed knows where', () => {
  assert.match(js, /var fed = repFeed\(o, sid, w\);/);
  assert.match(js, /return repPool\(fed, 6, body\)/);
  assert.match(js, /var fedAt = !o\.sysId \? repFeedWhere\(/);
  assert.match(js, /themIds: \(b\.sides\[1\]\.chars \|\| \[\]\)\.slice\(\), shared: true, war: true, ids: \(b\.ids \|\| \[\]\)\.slice\(\) \}/);
});

test('route look-ahead stats wait behind fight reports and go slower', () => {
  assert.match(js, /zkApi\(ZK_STATS \+ id \+ '\/kills\/', true\)/);
  assert.match(js, /var ZK_GAP_BG = 4000, zkbg = \[\];/);
  assert.match(js, /if \(bg && \(!zkbg\.length \|\| repReading\(\)\)\)/);
  assert.match(js, /var rest = zkq\.concat\(zkbg\); zkq = \[\]; zkbg = \[\];/);
});

test('a stopped zKillboard queue gives the wait, also for a block that looks like a network error', () => {
  assert.match(js, /var held = zkUntil > Date\.now\(\) && m !== 'nosys' && m !== 'unread';/);
  assert.match(js, /\(\(\/waiting\/\.test\(m\) \|\| held\) && zkWhy === 'limit'\) \? t\('rp\.zkLimit', mins\)/);
  assert.match(js, /\/waiting\|HTTP 5\\d\\d\/\.test\(m\) \|\| held \? t\('rp\.zkBusy', mins\)/);
});

test('a selected off-route estimate renews once and disappears after seven days', () => {
  const s = { id: 42, i: 0 }, h = { at: Date.now(), grid: Array(168).fill(1), perDay: 8 };
  let calls = 0;
  const c = { s, S: [s], hourData: { 42: h }, hourQ: [], hourBusy: false, hourFail: {}, HOUR_TTL: 43200000,
    HOUR_RETRY: 600000, document: { hidden: false }, ZK_STATS: '', zkApi() { calls++; return new Promise(() => {}); } };
  const card = js.slice(js.indexOf('      var gcs = campOf(s.i);'), js.indexOf("      h += '<dt>' + esc(t('gc.row'))"));
  c.campOf = () => null;
  vm.runInNewContext(['hourRun', 'hourPump', 'usualNow'].map(fn).join('\n') + '\nfunction show() {' + card + 'return un;}', c);
  assert.ok(c.show() > 0); assert.equal(calls, 0);
  h.at -= 13 * 3600000;
  assert.ok(c.show() > 0); c.show();
  assert.equal(calls, 1); assert.equal(c.hourQ.length, 0);
  h.at -= 7 * 86400000;
  assert.equal(c.show(), null);
});
