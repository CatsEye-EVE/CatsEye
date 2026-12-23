// what members get on the map besides what is free (app/intel-alerts.js, app/map.js, app/pilot-watch.js): a wider range of the
// alerts around the pilot, tracking alerts kept to a range, more tracked names, a whole list at once
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');
const A = require('../app/intel-alerts'), src = read('app/map.js');

test('nothing free is taken away, and each tier holds all of the one below', () => {
  const [silver, ruby, obsidian] = A.PERKS;
  assert.deepEqual(silver, { near: 3, follow: 50, far: false, many: false }, 'what everybody had before 5.3.0');
  for (const k of ['near', 'follow', 'far', 'many']) assert.ok(+silver[k] <= +ruby[k] && +ruby[k] <= +obsidian[k], k);
  assert.equal(A.perks(false), silver); assert.equal(A.perks({ until: '', tier: 'VIP' }), silver, 'VIP is about the daily count alone'); assert.equal(A.perks({ until: '', tier: 'Ruby' }), ruby); assert.equal(A.perks({ until: '2036-12-22', tier: 'Obsidian' }), obsidian);
  assert.ok(A.RANGES.includes(silver.near) && A.RANGES.includes(ruby.near) && A.RANGES.at(-1) === obsidian.near, 'every limit can be picked');
});

test('a pasted list: one name per line, with or without its kind, each once', () => {
  assert.deepEqual(A.names('character: Pilot One\r\n  Pilot   Two \n\nCorporation : Some Corp\npilot two\nalliance:Red: Blue'),
    [{ kind: 'character', name: 'Pilot One' }, { kind: '', name: 'Pilot Two' }, { kind: 'corporation', name: 'Some Corp' }, { kind: 'alliance', name: 'Red: Blue' }]);
  assert.deepEqual(A.names(null), []);
});

// the functions of the map that use it, on a row of 30 systems joined by gates
const part = (from, to) => { const i = src.indexOf(from); assert.ok(i > 0, from); return src.slice(i, src.indexOf(to, i)); };
function map(o) {
  const live = { window: {} }; vm.runInNewContext(read('app/live-intel.js'), live);
  const adj = Array.from({ length: 30 }, (_, i) => [i - 1, i + 1].filter((j) => j >= 0 && j < 30)), sent = [], S = adj.map((_, i) => ({ id: 100 + i }));
  const el = () => ({ value: '', textContent: '', innerHTML: '', hidden: true, select() {}, insertAdjacentHTML(_, h) { this.innerHTML += h; } }), els = {};
  const c = { console, Promise, adj, S, byId: Object.fromEntries(S.map((s, i) => [s.id, i])), $: (id) => (els[id] = els[id] || el()), t: (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : ''), esc: String,
    document: { activeElement: null }, canRefresh: () => true, nearCenter: () => c.at, at: 0, notify: (x) => sent.push(x), nm: (s) => 'S' + s.id, nameFor: (id) => 'N' + id, typeName: String, iskShort: String,
    follows: [], followSet: {}, followAlert: true, FOLLOW_COOL: 1, esiNames: {}, load: (_, d) => d, save() {}, followSave() { c.followSet = Object.fromEntries(c.follows.map((f) => [f.id, f])); }, renderLive() {}, renderFollow() {}, draw() {}, nextFollowColor: () => '#fff',
    esiPost: async (_p, names) => o.ids(names) };
  c.window = { WCIntelAlerts: A, WCLiveIntel: live.window.WCLiveIntel, WCFeed: { hits: () => [], kills: () => [] }, WCSSO: { member: () => (o.tier ? { until: '', tier: o.tier } : false) } };
  c.intelAlerts = A.create(); c.trail = {}; vm.createContext(c);
  vm.runInContext('var FOLLOW_ALL = 200;' + part('  var nearRange = 3, foRange = 0;', '  function rangeOptions(') + part('  // a whole list at once.', '  /* where a tracked id was seen:') + part('  function followAlerts(now)', '  // ---- alerts: one list') + 'followTrail = function (id) { return trail[id] || []; }; function range(n, f) { nearRange = n; foRange = f; }', c);
  return { c, sent, els };
}
const now = Date.UTC(2026, 11, 23), hit = (km, sys, t) => ({ km, t: t || now, sys, ship: 587, isk: 1, role: 1 });

test('what was saved counts only up to the tier of now', () => {
  for (const [tier, near, far] of [[null, 3, 0], ['Ruby', 10, 10], ['Obsidian', 20, 20]]) { const m = map({ tier }); m.c.range(20, 20); assert.deepEqual([m.c.nearJumps(), m.c.followRange()], [near, far], tier); }
  const m = map({ tier: 'Obsidian' }); m.c.range(5, 0); assert.deepEqual([m.c.nearJumps(), m.c.followRange()], [5, 0], 'and a shorter one as it was picked');
});

test('tracking alerts kept to a range: silent beyond it, with the distance in the text; without a membership or a place all come as before', () => {
  const run = (tier, at, f) => { const m = map({ tier }), c = m.c; c.at = at; c.range(3, f); c.follows = [{ id: 7, name: 'Seven' }, { id: 8, name: 'Eight' }]; c.followAlerts(now); c.trail = { 7: [hit(1, 104)], 8: [hit(2, 115)] }; c.followAlerts(now + 1); return m.sent.map((x) => x.body.split(' · ').slice(0, 2)); };
  assert.deepEqual(run('Ruby', 0, 5), [['S104', 'near.d(4)']]);
  assert.deepEqual(run('Ruby', 0, 0), [['S104', 'near.d(4)'], ['S115', 'near.d(15)']], 'no range picked: all of them');
  assert.deepEqual(run(null, 0, 5), [['S104', 'fo.kill'], ['S115', 'fo.kill']], 'the free alerts are what they were');
  assert.deepEqual(run('Ruby', -1, 5), [['S104', 'fo.kill'], ['S115', 'fo.kill']], 'in a wormhole nobody is kept from an alert');
});

test('a sighting out of range is not used up: it comes when the pilot gets near while it is fresh', () => {
  const { c, sent } = map({ tier: 'Obsidian' }); c.range(3, 5); c.follows = [{ id: 7, name: 'Seven' }]; c.followAlerts(now); c.trail = { 7: [hit(1, 110)] };
  c.followAlerts(now + 1000); assert.equal(sent.length, 0); c.at = 7; c.followAlerts(now + 2000); assert.equal(sent.length, 1);
});

test('a whole list: groups before pilots of the same name, no name twice, up to the limit, and only for Obsidian', async () => {
  const ids = (names) => ({ characters: names.filter((n) => /^P/.test(n)).map((name) => ({ id: 1000 + +name.slice(1), name })), corporations: names.includes('P1') ? [{ id: 98000001, name: 'P1' }] : [] });
  const m = map({ tier: 'Obsidian', ids }); await m.c.followMany('P1\ncharacter: P2\np2\nWho');
  assert.deepEqual(Array.from(m.c.follows, (f) => [f.kind, f.id]), [['corporation', 98000001], ['character', 1002]]); assert.equal(m.els.foManyMsg.textContent, 'fo.manyDone(2) fo.manyMiss(Who)');
  await m.c.followMany(Array.from({ length: 300 }, (_, i) => 'P' + (i + 10)).join('\n')); assert.equal(m.c.follows.length, 200); assert.match(m.els.foManyMsg.textContent, /fo\.full\(200\)/);
  const r = map({ tier: 'Ruby', ids }); await r.c.followMany('P1'); assert.equal(r.c.follows.length, 0);
});

test('names tracked as a member stay when the membership ends; only adding stops at the limit', () => {
  assert.match(src, /follows\.length >= perks\(\)\.follow\) \{ followFull\(\); return; \}/); assert.match(src, /\.slice\(0, FOLLOW_ALL\)/); assert.match(src, /FOLLOW_ALL = 200/);
  assert.equal(A.PERKS.at(-1).follow, 200);
});

test('the radar reads its range again when it changes', () => {
  const box = { window: {} }; vm.runInNewContext(read('app/pilot-watch.js'), box); const asked = [];
  let range = 3; const radar = box.window.WCPilotWatch.createRadar((s, a, n) => { asked.push(n); return {}; }, () => range, 1), scan = () => radar.scan({ now, from: 0, adj, byId: {}, systems: [], campOf: () => null, gangs: [], follows: [], followTrail: () => [] }), adj = [[]];
  scan(); scan(); range = 10; scan(); assert.deepEqual(asked, [3, 10]);
});
