// Fight report from killmails (app/pvpreport.js): which zKillboard list to read, reading only the fight's
// killmails from it, splitting the pilots into two sides, and the report's scenes.
const test = require('node:test');
const assert = require('node:assert');
const R = require('../app/pvpreport.js');

const T0 = Date.UTC(2026, 11, 12, 20, 0, 0);
const min = (m) => T0 + m * 60000;
// alliance 1 (pilots 11, 12, 13) against alliance 2 (pilots 21, 22); pods are type 670
function km(id, t, v, a, isk) { return { id, t, sys: 30000142, isk, v, a }; }
const P = (c, al, ship) => ({ c, co: al * 10, al, ship });
const A = (c, al, ship, fb) => ({ c, co: al * 10, al, ship, fb: !!fb });
const KMS = [
  km(1, min(0), P(21, 2, 24690), [A(11, 1, 17738, true), A(12, 1, 17738)], 300e6),
  km(2, min(0.5), P(21, 2, 670), [A(11, 1, 17738, true)], 20e6),
  km(3, min(1), P(22, 2, 24690), [A(11, 1, 17738), A(13, 1, 11993, true)], 280e6),
  km(4, min(3), P(13, 1, 11993), [A(22, 2, 24690, true)], 90e6),
];
const api = {
  t: (k, ...v) => k + (v.length ? '(' + v.join('|') + ')' : ''),
  esc: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
  num: String, isk: (v) => (v / 1e6).toFixed(0) + 'M', name: (c) => 'pilot' + c, group: (g) => 'group' + (g.al || g.co),
  ship: (s) => 'ship' + s, clock: String, when: String, dur: (s) => s + 's', km: (id, html) => '<a class="km" href="#' + id + '">' + html + '</a>',
};

test('the zKillboard list: hours back while within a week, else the fight\'s month', () => {
  const now = T0 + 3 * 3600000;
  assert.strictEqual(R.zkUrl(30000142, T0, now, 1), 'https://zkillboard.com/api/systemID/30000142/pastSeconds/14400/page/1/');
  assert.strictEqual(R.zkUrl(30000142, T0, T0 + 10 * 86400000, 2), 'https://zkillboard.com/api/systemID/30000142/year/2026/month/12/page/2/');
  assert.deepStrictEqual(R.range(1000000, 2000000), { from: 880000, to: 2300000 });
});

test('a killmail from ESI and zKillboard', () => {
  const k = R.norm({ killmail_id: 9, killmail_time: '2026-12-12T20:00:00Z', solar_system_id: 1,
    victim: { character_id: 5, corporation_id: 6, ship_type_id: 7 }, attackers: [{ character_id: 8, alliance_id: 3, final_blow: true }] }, { totalValue: 1.5e6 });
  assert.deepStrictEqual(k, { id: 9, t: T0, sys: 1, isk: 1500000, drop: 0, loc: 0, v: { c: 5, co: 6, al: 0, ship: 7 }, a: [{ c: 8, co: 0, al: 3, ship: 0, fb: true }] });
  const p = R.norm({ killmail_id: 9, killmail_time: '2026-12-12T20:00:00Z', solar_system_id: 1,
    victim: { character_id: 5, ship_type_id: 7, position: { x: 1.5, y: -2, z: 3e9 } }, attackers: [{ character_id: 8, weapon_type_id: 2488 }] }, { totalValue: 1, locationID: 50000001 });
  assert.deepStrictEqual(p.v.pos, [1.5, -2, 3e9], 'where the victim died, for the 3D replay');
  assert.strictEqual(p.a[0].w, 2488);
  assert.strictEqual(p.loc, 50000001);
  assert.strictEqual(R.norm({ killmail_id: 1, killmail_time: '2026-12-12T20:00:00Z', victim: { ship_type_id: 7 } }, { totalValue: 348430000, droppedValue: 34530000 }).drop, 34530000, 'loot dropped, from zKillboard');
  assert.strictEqual(R.norm({}, null), null);
});

test('collect reads only the fight\'s killmails, skipping newer pages and stopping well before it', async () => {
  // a busy system: kills every minute, newest first, 50 to a page; the fight is minutes 0 to 10
  const all = [];
  for (let m = 400; m >= -200; m--) all.push({ id: 1000 + m, t: min(m) });
  const pages = [];
  for (let i = 0; i < all.length; i += 50) pages.push(all.slice(i, i + 50).map((x) => ({ killmail_id: x.id, zkb: { hash: 'h' + x.id } })));
  let reads = 0, pageReads = 0;
  const byId = Object.fromEntries(all.map((x) => [x.id, x]));
  const got = await R.collect({ from: min(0), to: min(10), maxPages: 20,
    page: (p) => { pageReads++; return pages[p - 1] || []; },
    body: (e) => { reads++; const x = byId[e.killmail_id]; return km(x.id, x.t, P(1, 1, 1), [], 1); } });
  assert.deepStrictEqual(got.kms.map((k) => k.id), [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010]);
  assert.strictEqual(got.capped, false);
  assert.ok(reads < 140, 'read ' + reads + ' bodies');      // not all 601
  assert.ok(pageReads <= 13);
});

test('collect stops when the pages run out first', async () => {
  const got = await R.collect({ from: min(0), to: min(10), maxPages: 2,
    page: () => [{ killmail_id: 1, zkb: {} }, { killmail_id: 2, zkb: {} }],
    body: (e) => km(e.killmail_id, min(500), P(1, 1, 1), [], 1) });
  assert.strictEqual(got.kms.length, 0);
  assert.strictEqual(got.capped, true);
  const none = await R.collect({ from: min(0), to: min(10), page: () => null, body: () => null });
  assert.strictEqual(none.capped, true);
});

test('an empty fight across UTC months reports the nearest killmail from either list', async () => {
  const midnight = Date.UTC(2026, 2, 1);
  const got = await R.collect({
    from: midnight - 60000, to: midnight + 300000, now: midnight + 10 * 864e5,
    page: (p, start) => p === 1 ? [{ killmail_id: start === midnight ? 2 : 1 }] : [],
    body: e => ({ id: e.killmail_id, t: midnight + (e.killmail_id === 1 ? -60 : 6) * 60000 })
  });
  assert.deepStrictEqual(got.kms, []);
  assert.strictEqual(got.near, midnight + 6 * 60000);
  assert.strictEqual(got.listed, 2);
});

test('a zKillboard error is a failed read, not "no kills"', async () => {
  await assert.rejects(R.collect({ from: min(0), to: min(10), page: () => ({ error: 'pastSeconds is limited to a max of 7 days' }), body: () => null }),
    /zKillboard: pastSeconds is limited/);
});

test('bodies that fail are tried once more, and what was searched is reported', async () => {
  const tries = {};
  const list = [3, 2, 1].map((id) => ({ killmail_id: id, zkb: { hash: 'h' } }));
  const got = await R.collect({ from: min(0), to: min(10), page: (p) => (p === 1 ? list : []),
    body: (e) => {
      const n = tries[e.killmail_id] = (tries[e.killmail_id] || 0) + 1;
      if (e.killmail_id === 2 && n === 1) throw new Error('ESI 429');   // fails once, then reads
      if (e.killmail_id === 3) return null;                              // never reads
      return km(e.killmail_id, min(e.killmail_id === 1 ? 30 : 5), P(1, 1, 1), [], 1);
    } });
  assert.deepStrictEqual(got.kms.map((k) => k.id), [2]);
  assert.strictEqual(got.listed, 3);
  assert.strictEqual(got.failed, 1);
  assert.strictEqual(got.near, min(5));
});

test('an empty report says what was searched', () => {
  const a = Object.assign({}, api, { eve: (ms) => 'EVE 12/12 ' + new Date(ms).toISOString().slice(11, 16) });
  const r = R.build([], {});
  const win = { from: min(-2), to: min(15) };
  assert.match(R.report(a, r, { win, got: { listed: 0 } }), /rp\.noList\(EVE 12\/12 19:58 ~ 20:15\)/);
  assert.match(R.report(a, r, { win, got: { listed: 40, near: min(90) } }), /rp\.noMatch\(40\|EVE 12\/12 19:58 ~ 20:15\) rp\.near\(EVE 12\/12 21:30\)/);
  assert.match(R.report(a, r, { win, capped: true, got: { listed: 40 } }), /rp\.tooMany/);
});

test('sides follow the game logs, and with no hint the busiest group starts side 0', () => {
  assert.deepStrictEqual(R.sides(KMS, { us: [21] }).side, { a2: 0, a1: 1 });
  assert.strictEqual(R.sides(KMS, { us: [21] }).us, 0);
  assert.strictEqual(R.sides(KMS, { them: [11] }).us, 1);
  assert.deepStrictEqual(R.sides(KMS, null).side, { a1: 0, a2: 1 });
  assert.strictEqual(R.sides(KMS, null).us, -1);
});

test('the report: losses per side, ship tiles, minutes, the priciest loss and who won', () => {
  const r = R.build(KMS, { us: [11] });
  assert.strictEqual(r.us, 0);
  assert.deepStrictEqual([r.sides[0].isk, r.sides[0].ships, r.sides[0].pods], [90e6, 1, 0]);
  assert.deepStrictEqual([r.sides[1].isk, r.sides[1].ships, r.sides[1].pods], [600e6, 2, 1]);
  assert.strictEqual(r.sides[0].pilots, 3);
  assert.strictEqual(r.sides[1].pilots, 2);
  assert.deepStrictEqual(r.sides[1].tiles.map((x) => [x.ship, x.lost]), [[24690, true], [24690, true], [24690, false]]);
  assert.deepStrictEqual(r.sides[0].tiles.map((x) => [x.ship, x.c, x.lost]), [[11993, 13, true], [17738, 11, false], [17738, 12, false]]);
  assert.deepStrictEqual(r.bins.map((b) => b.slice(0, 2)), [[0, 1], [0, 1], [0, 0], [1, 0]]);
  assert.strictEqual(r.top.id, 1);
  assert.strictEqual(r.win, 0);
  assert.strictEqual(r.big, true);
  assert.strictEqual(Math.round(r.ratio * 10) / 10, 6.7);
  assert.strictEqual(r.ships, 3);
});

test('a victim with no character and a fight with nothing lost still build', () => {
  const r = R.build([km(1, min(0), { c: 0, co: 30, al: 0, ship: 24690 }, [A(11, 1, 17738, true)], 5e6)], null);
  assert.strictEqual(r.sides[0].ships + r.sides[1].ships, 1);
  const empty = R.build([], null);
  assert.strictEqual(empty.win, -1);
  assert.strictEqual(empty.isk, 0);
});

test('the report page and its subtitles', () => {
  const r = R.build(KMS, { us: [11] });
  const o = { where: 'Jita', start: T0, secs: 240, w: 600, key: 'f:x', hold: [{ t: 5, from: 'pilot11', to: 'pilot21', fx: 'scram' }] };
  const n = R.lines(api, r, o);
  assert.strictEqual(n.title, 'rp.n.title(Jita|rp.minSec(4|0)|3)', 'the fight\'s length in words, not 4:00');
  assert.ok(!('grid' in n), 'no "most ships went down in minute 3" line');
  assert.strictEqual(n.top, 'rp.n.top(pilot21|ship24690|300M)');
  assert.strictEqual(n.hold, 'rp.n.hold(0:05|pilot11|pilot21|scram)');
  assert.match(n.verdict, /^rp\.v\.big\(group1\|6\.7\)$/);
  assert.deepStrictEqual(R.scenes(api, r, o).map((s) => s.key), ['title', 'isk', 'grid', 'hold', 'top', 'verdict']);
  const html = R.report(api, r, o);
  assert.match(html, /data-rp-play="f:x"/);
  assert.match(html, /rp-ship lost/);
  assert.match(html, /href="#1"/);
  assert.ok(!/undefined|NaN/.test(html), 'no undefined or NaN in the page');
  assert.match(R.report(api, R.build([], null), { capped: true }), /rp\.tooMany/);
  assert.match(R.report(api, R.build([], null), {}), /rp\.noKills/);
});

test('names from killmails are escaped', () => {
  const r = R.build(KMS, { us: [11] });
  const evil = Object.assign({}, api, { name: () => '<img src=x onerror=1>', group: () => '"><script>' });
  const html = R.report(evil, r, { where: '<b>', start: T0, secs: 1, key: 'k"' });
  assert.ok(!/<img src=x|<script>/.test(html));
  assert.ok(!html.includes('<b><b>') && html.includes('&lt;b&gt;'));
});

test('a share link carries the system, the time and our pilots who are on the killmails, nothing else', () => {
  const r = R.build(KMS, { us: [11] });
  // 99 was in our fleet but on no killmail: it stays out of the link
  assert.deepStrictEqual(R.shareIds(r, [11, 99, 11, 13, 12, 22]), [11, 13, 12]);
  const h = R.shareHash({ sys: 30000142, start: T0 + 400, end: min(4) + 1, us: R.shareIds(r, [11, 99]) });
  assert.strictEqual(h, '#rp=30000142-' + T0 / 1000 + '-' + (min(4) / 1000 + 1) + '&u=11');
  assert.deepStrictEqual(R.readShare(h, T0), { sys: 30000142, start: T0, end: min(4) + 1000, us: [11] });
  assert.deepStrictEqual(R.readShare('#rp=31000005-' + T0 / 1000 + '-' + T0 / 1000, T0).us, []);
  // the same sides come out for whoever opens it
  const back = R.build(KMS, { us: R.readShare(h, T0).us });
  assert.strictEqual(back.sides[0].isk, r.sides[0].isk);
});

test('broken or odd share links are turned away', () => {
  const s = T0 / 1000;
  ['', '#rp=', '#sys=30000142', '#rp=30000142-' + s, '#rp=29999999-' + s + '-' + s, '#rp=30000142-' + s + '-' + (s - 1),
    '#rp=30000142-' + s + '-' + (s + 7 * 3600), '#rp=30000142-1000000000-1000000060', '#rp=30000142-' + (s + 3 * 86400) + '-' + (s + 3 * 86400)]
    .forEach((h) => assert.strictEqual(R.readShare(h, T0), null, h));
  assert.deepStrictEqual(R.readShare('#rp=30000142-' + s + '-' + s + '&u=1.x.2.3.4', T0).us, [1, 2, 3]);
});

test('the share menu: image, save where files can be saved, link', () => {
  const r = R.build(KMS, { us: [11] });
  const o = { where: 'Jita', start: T0, secs: 240, key: 'f:x' };
  assert.doesNotMatch(R.report(api, r, o), /data-rp-share/);
  const web = R.report(api, r, Object.assign({ share: { save: true } }, o));
  assert.match(web, /data-rp-share="img" data-rp-key="f:x"/);
  assert.match(web, /data-rp-share="save"/);
  assert.match(web, /data-rp-share="link"/);
  assert.doesNotMatch(R.report(api, r, Object.assign({ share: { save: false } }, o)), /data-rp-share="save"/);
  assert.strictEqual(R.shareText(api, r, o), 'rp.shareText(Jita|' + T0 + '|group1|90M|group2|600M)');
});

test('the share picture draws with or without icons', async () => {
  const r = R.build(KMS, { us: [11] });
  const said = [];
  const ctx = new Proxy({ measureText: (s) => ({ width: s.length * 10 }), fillText: (s) => said.push(s), getImageData: () => ({}) },
    { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true });
  const doc = { createElement: () => ({ getContext: () => ctx }) };
  // EVE's image server unreachable: every icon fails and the picture still comes out
  function NoImg() {}
  Object.defineProperty(NoImg.prototype, 'src', { set() { setTimeout(() => this.onerror(), 0); } });
  const c = await R.picture(doc, api, r, { where: 'Jita', start: T0, secs: 240, site: 'catseye-eve.github.io/CatsEye', Image: NoImg });
  assert.strictEqual(c.width, 1200);
  assert.strictEqual(c.height, 675);
  assert.ok(said.includes('rp.hc.other'));
  assert.ok(said.some(s=>/^ship[0-9]/.test(s)));
  assert.ok(said.includes('×'));
  assert.ok(said.includes('Jita'));
  assert.ok(said.includes('catseye-eve.github.io/CatsEye'));
  assert.ok(said.some((s) => /^rp\.v\./.test(s)), 'the verdict is on it');
});

// wormhole space: a wormhole jump writes no line, so the system comes from the pilots' own killmails
test('the system a fight happened in, from killmails of its pilots', () => {
  assert.match(R.zkUrl(9001, Date.now() - 3600e3, Date.now(), 1, 'characterID'), /\/api\/characterID\/9001\/pastSeconds\/\d+\/page\/1\/$/);
  assert.match(R.zkUrl(31000005, Date.now() - 3600e3, Date.now(), 1), /\/api\/systemID\/31000005\//);
  const T = Date.UTC(2026, 11, 13, 12, 0, 0), k = (t, sys) => ({ id: t, t: T + t * 1000, sys });
  assert.strictEqual(R.where([k(0, 31002238), k(30, 31002238), k(60, 30000142)], T - 60e3, T + 120e3), 31002238);
  assert.strictEqual(R.where([k(-600, 30000142), k(10, 31002238)], T - 60e3, T + 120e3), 31002238, 'outside the window does not count');
  assert.strictEqual(R.where([k(100, 30000142), k(5, 31002238)], T - 60e3, T + 120e3), 31002238, 'a tie goes to the one nearest the middle');
  assert.strictEqual(R.where([], T, T + 1), 0);
});

test('merge counts a killmail once and adds up the rest', () => {
  const P = require('../app/pvpreport.js');
  const a = { kms: [{ id: 2, t: 20 }, { id: 1, t: 10 }], capped: false, listed: 2, failed: 1 };
  const b = { kms: [{ id: 2, t: 20 }, { id: 3, t: 5 }], capped: true, listed: 3, failed: 0 };
  const m = P.merge(a, b);
  assert.deepStrictEqual(m.kms.map((k) => k.id), [3, 1, 2]);
  assert.strictEqual(m.capped, true);
  assert.strictEqual(m.listed, 5);
  assert.strictEqual(m.failed, 1);
  assert.deepStrictEqual(P.merge().kms, []);
  assert.strictEqual(P.merge(null, a).kms.length, 2);
});

test('build: pilots seen only in the logs join their side as survivors', () => {
  const P = require('../app/pvpreport.js');
  const kms = [{ id: 1, t: 1000, sys: 30000142, isk: 5e7, v: { c: 11, co: 100, al: 0, ship: 587 }, a: [{ c: 21, co: 200, al: 0, ship: 621, fb: true }] }];
  const r = P.build(kms, { us: [21], them: [11], extra: [
    { c: 12, co: 100, al: 0, ship: 0, name: 'Caracal', foe: true },
    { c: 22, co: 999, al: 0, ship: 17738, name: 'Machariel', foe: false },
    { c: 21, co: 200, al: 0, ship: 1, name: 'x', foe: false }] });
  assert.strictEqual(r.us, 0);
  const s0 = r.sides[0], s1 = r.sides[1];
  assert.strictEqual(s1.pilots, 2, 'the logged opponent joins their corp on side 1');
  assert.ok(s1.tiles.some((x) => x.c === 12 && x.log && x.shipName === 'Caracal' && !x.ship));
  assert.ok(s0.tiles.some((x) => x.c === 22 && x.log && x.ship === 17738), 'an unknown corp goes with us when not a foe');
  assert.strictEqual(s0.tiles.filter((x) => x.c === 21).length, 1, 'a pilot on a killmail is not added twice');
  assert.strictEqual(s0.logOnly, 1);
  assert.strictEqual(r.ships, 1, 'survivors add no losses');
});

test('build and report: loot dropped per side, on the priciest loss and in the title', () => {
  const P = require('../app/pvpreport.js');
  const kms = [
    { id: 1, t: 1000, sys: 31000001, isk: 348430000, drop: 34530000, v: { c: 11, co: 100, al: 0, ship: 22470 }, a: [{ c: 21, co: 200, al: 0, ship: 621, fb: true }] },
    { id: 2, t: 2000, sys: 31000001, isk: 1e7, drop: 0, v: { c: 22, co: 200, al: 0, ship: 621 }, a: [{ c: 11, co: 100, al: 0, ship: 22470, fb: true }] }];
  const r = P.build(kms, { us: [21], them: [11] });
  assert.strictEqual(r.drop, 34530000);
  assert.strictEqual(r.sides[1].drop, 34530000);
  assert.strictEqual(r.sides[0].drop, 0);
  assert.strictEqual(r.top.drop, 34530000);
  const a = { t: (k, ...v) => k + (v.length ? ':' + v.join(',') : ''), esc: (x) => String(x), num: String, dur: String, clock: String, isk: (v) => v + ' ISK',
    when: String, eve: String, km: (id, h) => h, name: () => '', group: () => '', ship: () => '' };
  const h = P.report(a, r, { key: 'k', where: 'J011563', start: 0, secs: 60, hold: [] });
  assert.ok(h.includes('rp.drop'), 'a title tile for the loot');
  assert.ok(h.includes('rp.dropped:34530000 ISK'), 'the side that lost it and the priciest loss say how much dropped');
});

test('sides go by their biggest group\'s ticker, not "our side"', () => {
  const P = require('../app/pvpreport.js');
  const kms = [{ id: 1, t: 1000, sys: 1, isk: 9e8, v: { c: 11, co: 100, al: 0, ship: 587 }, a: [{ c: 21, co: 200, al: 300, ship: 621, fb: true }] }];
  const r = P.build(kms, { us: [21], them: [11] });
  const a = { t: (k, ...v) => k + '(' + v.join('|') + ')', esc: String, num: String, dur: String, clock: String, isk: (v) => v, when: String, eve: String,
    km: (id, h) => h, name: () => '', group: (g) => 'G' + (g.al || g.co), ship: () => '', tick: (g) => ({ 300: 'CAT4U', 100: 'DKVC' })[g.al || g.co] || '' };
  assert.strictEqual(P.shareText(a, r, { where: 'J011563', start: 0 }), 'rp.shareText(J011563|0|CAT4U|0|DKVC|900000000)');
  const h = P.report(a, r, { key: 'k', where: 'J011563', start: 0, secs: 60, hold: [] });
  assert.ok(h.includes('[CAT4U] G300') && !h.includes('rp.us'));
  assert.ok(h.includes('rp.eff(100)'), 'efficiency: the share of the ISK the side destroyed');
});

test('the report shows what the logs add, and nothing when there are no logs', () => {
  const r = R.build(KMS, { us: [11] });
  const d = { start: T0, end: T0 + 60000,
    ewar: [{ fx: 'neut', from: 'pilot22', to: 'pilot11', n: 3, gj: 900, first: T0, last: T0 + 20000, fromSide: 'them', toSide: 'us' }],
    guns: [{ name: 'pilot11', tick: 'A', ship: 'Loki', side: 'us', dmg: 500, w: [{ name: 'Gun <II>', dmg: 500, hits: 4, miss: 1 }] }],
    times: [{ name: 'pilot11', side: 'us', first: T0, last: T0 + 60000, logged: true, arrive: { t: T0 - 30000, how: 'jump' } },
      { name: 'pilot13', side: 'us', first: T0 + 10000, last: T0 + 50000, logged: false }] };
  const h = R.report(api, r, { log: { d, died: { pilot13: T0 + 180000 } } });
  assert.match(h, /rp-scene rp-log"/);
  assert.match(h, /pvp\.fx\.neut/);
  assert.match(h, /900 GJ/);
  assert.match(h, /Gun &lt;II&gt;/, 'weapon names are escaped');
  assert.match(h, /rp\.log\.hits\(4\|5\)/);
  assert.match(h, /rp\.log\.jumpIn −0:30/, 'a gate jump before the fight');
  assert.match(h, /rp\.log\.first \+0:10 rp\.log\.est/, 'someone without a log is an estimate');
  assert.match(h, /rp\.log\.died \+3:00/, 'death from the killmail');
  assert.doesNotMatch(R.report(api, r, {}), /rp-scene rp-log"/);
});

test('3.15.6 feedback: fight length in words, kills and value destroyed, loot shown', () => {
  assert.strictEqual(R.durText(api, 2556), 'rp.minSec(42|36)');
  assert.strictEqual(R.durText(api, 40), 'rp.sec(40)');
  assert.strictEqual(R.durText(api, 3720), 'rp.hMin(1|2)');
  const r = R.build(KMS, { us: [11] });
  const html = R.report(api, r, { where: 'Jita', start: T0, secs: 2556, w: 600, key: 'k' });
  assert.match(html, /rp\.fightFor\(rp\.minSec\(42\|36\)\)/, 'the head says it is the fight\'s length');
  assert.match(html, /rp\.shipsN\(3\)/, 'ships shot down, capsules not counted');
  assert.match(html, /rp\.drop<\/span>/, 'the loot tile shows even when no loot dropped');
  assert.strictEqual(R.summary(api, r, { secs: 2556 }), 'rp.sum(rp.minSec(42|36)|3|690M) · rp.sumDrop(0M)');
  const scenes = R.scenes(api, r, { where: 'Jita', start: T0, secs: 60, w: 600 });
  assert.strictEqual(scenes.filter((s) => s.key === 'grid')[0].say, '');
  assert.match(html, /class="rp-scene rp-s-grid"/, 'the scene box has its own class, so it doesn\'t take the grid layout of what is inside');
  assert.match(html, /rp\.minN\(1\)/, 'minutes written on the chart axis');
});

test('3.15.6 feedback: ships grouped by hull class with the game brackets, and the corner marks', () => {
  const BR = { 24690: 'battlecruiser', 670: 'capsule', 11993: 'cruiser', 17738: 'battleship' };
  const a = Object.assign({}, api, { brk: (s) => BR[s] || '', metaTag: (s) => (s === 11993 ? '<i class="mt mt-t2"></i>' : '') });
  const r = R.build(KMS, { us: [11] });
  const html = R.report(a, r, { where: 'Jita', start: T0, secs: 240, w: 600, key: 'k' });
  assert.match(html, /<div class="rp-hc"><span class="rp-hc-l"><i class="ds-ic b-battlecruiser"[^>]*><\/i><b>rp\.hc\.battlecruiser<\/b>/);
  assert.ok(html.indexOf('rp.hc.battleship') < html.indexOf('rp.hc.cruiser'), 'bigger classes first');
  assert.match(html, /<i class="mt mt-t2"><\/i>/, 'a Tech II ship gets its corner mark');
  const plain = R.report(api, r, { where: 'Jita', start: T0, secs: 240, w: 600, key: 'k' });
  assert.match(plain, /rp\.hc\.other/, 'without class data everything sits in one group');
  assert.ok(!/class="mt /.test(plain));
});

test('page overlap shares body reads and retries only the failed ID', async () => {
  const attempts = {}, pages = [];
  const got = await R.collect({from:min(0),to:min(10),maxPages:2,
    page(n){ pages.push(n); return (n === 1 ? [4,3,2] : [2,1]).map(killmail_id=>({killmail_id})); },
    body({killmail_id:id}) {
      attempts[id] = (attempts[id]||0)+1;
      if (id===2 && attempts[id]===1) throw Error('offline');
      return km(id,min(id),P(1,1,1),[],1);
    }});
  assert.deepEqual(pages,[1,2]); assert.equal(got.capped,true);
  assert.deepEqual(got.kms.map(x=>x.id),[1,2,3,4]); assert.equal(got.failed,0);
  assert.deepEqual(attempts,{1:1,2:2,3:1,4:1});
});

test('a later final blow puts the replacement hull in the report and replay', () => {
  const D = require('../app/pvp3d.js');
  const r = R.build([
    km(1, min(1), P(11, 1, 587), [A(21, 2, 24690, true)], 100),
    km(2, min(4), P(21, 2, 24690), [A(11, 1, 17738, true)], 200)
  ], { us: [11] });
  assert.deepStrictEqual(r.sides[0].tiles.map((x) => [x.ship, x.lost]), [[587, true], [17738, false]]);
  assert.strictEqual(r.sides[0].pilots, 1);
  const pilots = r.sides.flatMap((s, side) => s.tiles.filter((x) => !x.lost).map((x) => ({ ...x, side })));
  const sc = D.scene({ kms: r.kms, pilots });
  const [first, next] = sc.actors.filter((x) => x.c === 11);
  assert.strictEqual(next.ship, 17738);
  assert.ok(next.tIn > first.dies && next.tIn <= min(4));
  assert.strictEqual(D.posAt(sc, next, min(2)), null);
  assert.ok(sc.shots.some((x) => x.from === next && x.to.c === 21 && x.t > first.dies));
});
