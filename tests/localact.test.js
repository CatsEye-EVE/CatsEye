// what the people of a local list mostly do and fly (app/localact.js; owner, 2026-12-26). The numbers are made up in the
// shape of zKillboard's stats/{kind}ID/{id}/kills/ and characterID/{id}/
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const A = require('../app/localact.js');
const T = require('../app/i18n.js');
const { read } = require('./helpers');

globalThis.window = globalThis.window || globalThis;
require('../data/ships.js');
const D = globalThis.WC_SHIPS || globalThis.window.WC_SHIPS, G = {}, H = {};
D.t.forEach((r) => { G[r[0]] = D.g[r[1]][0]; H[G[r[0]]] = 1; });
const S = { group: (t) => G[t] || 0, hull: (g) => H[g] };
const HERON = 605, ASTERO = 33468, HULK = 22544, CHARON = 20185, CATALYST = 16240, LOKI = 29990, POD = 670, SABRE = 22456, LANCER = 77283, IBIS = 601;
const lab = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { shipsDestroyed: v[0], shipsLost: v[1] || 0 }]));
const flew = (...l) => l.map(([shipTypeID, kills, losses]) => ({ shipTypeID, groupID: G[shipTypeID], kills, losses: losses || 0, appearances: kills + (losses || 0) }));
const pilot = (labels, ships, more) => Object.assign({ recentLabels: lab(labels), recentShips: flew(...(ships || [])) }, more);
const act = (d, group) => { const r = A.judge(d, S, group); return [r.act, r.where, r.size].filter(Boolean).join(' '); };

test('where somebody fights is what they mostly do', () => {
  assert.strictEqual(act(pilot({ pvp: [60, 5], 'loc:w-space': [50, 5], 'loc:lowsec': [10], '#:10+': [60] }, [[LOKI, 60, 1]])), 'w-space');
  assert.strictEqual(act(pilot({ pvp: [60, 5], 'loc:lowsec': [55], '#:1': [30], solo: [25] })), 'lowsec solo');
  assert.strictEqual(act(pilot({ pvp: [60, 5], 'loc:nullsec': [60], '#:50+': [20], '#:100+': [20] })), 'nullsec fleet');
  assert.strictEqual(act(pilot({ pvp: [60, 5], 'loc:nullsec': [25], 'loc:lowsec': [25], 'loc:highsec': [10], '#:2+': [50] })), 'mixed skirm');
  assert.strictEqual(act(pilot({ pvp: [60, 5], 'loc:lowsec': [60], 'fw:calgal': [40], '#:10+': [60] })), 'fw');
  // as many lost as killed is still fighting
  assert.strictEqual(act(pilot({ pvp: [31, 40], 'loc:lowsec': [31, 40] }, [[LOKI, 31, 40]])), 'lowsec');
});

test('a suicide ganker is one by a few CONCORD kills already, but only in highsec', () => {
  assert.strictEqual(act(pilot({ pvp: [645, 70], 'loc:highsec': [640], ganked: [52], '#:1': [600] }, [[CATALYST, 645, 390]])), 'gank');
  const low = A.judge(pilot({ pvp: [606, 15], 'loc:highsec': [127], 'loc:lowsec': [460], ganked: [55], '#:10+': [606] }), S);
  assert.strictEqual(low.act, 'lowsec'); assert.ok(low.marks.includes('gank'), 'said as a mark beside the rest');
  assert.strictEqual(act(pilot({ pvp: [2000, 100], 'loc:highsec': [1900], ganked: [20], '#:10+': [2000] })), 'highsec', 'a war in highsec is no ganking');
  const marked = (l) => A.judge(l, S).marks.includes('gank'), ever = (x) => ({ labels: lab(x) });
  assert.ok(!marked(ever({ pvp: [30777, 1242], 'loc:nullsec': [30000], 'loc:highsec': [25], ganked: [125] })), 'a null fleet commander of many years is no highsec ganker');
  assert.ok(!marked(ever({ pvp: [1043, 181], 'loc:nullsec': [900], 'loc:highsec': [19], ganked: [13] })), 'nor by one in a hundred');
  assert.ok(marked(ever({ pvp: [222, 71], 'loc:nullsec': [150], 'loc:highsec': [44], ganked: [16] })), 'a real part of the kills');
  assert.ok(!marked(pilot({ pvp: [300, 10], 'loc:lowsec': [298], 'loc:highsec': [2], ganked: [9] })) && marked(pilot({ pvp: [300, 10], 'loc:lowsec': [250], 'loc:highsec': [50], ganked: [4] })), 'in 90 days three are enough, in highsec');
  assert.strictEqual(act({ recentLabels: lab({ pvp: [986, 92], 'loc:highsec': [980], ganked: [215] }) }, true), 'gank', 'groups by the same rule');
});

test('miners and haulers by the ships they lose, as an estimate; capsules, corvettes and tractor units do not count', () => {
  const r = A.judge(pilot({ pvp: [0, 6], 'loc:highsec': [0, 6] }, [[HULK, 0, 2], [POD, 0, 2], [IBIS, 0, 3], [33475, 0, 4]]), S);
  assert.deepStrictEqual([r.act, r.where, r.est, r.k, r.l], ['mine', 'highsec', true, 0, 6]);
  assert.deepStrictEqual(r.ships.map((x) => x[0]), [HULK]);
  assert.strictEqual(act(pilot({ pvp: [1, 5], 'loc:nullsec': [1, 5] }, [[CHARON, 0, 3], [LOKI, 1, 1]])), 'haul nullsec');
  assert.strictEqual(act(pilot({ pvp: [0, 4], 'loc:lowsec': [0, 4] }, [[HULK, 0, 1], [CHARON, 0, 1], [LOKI, 0, 1]])), 'quiet lowsec', 'one of each says nothing');
  // one hull and its capsule lately: what was lost before says more
  assert.strictEqual(act(Object.assign(pilot({ pvp: [0, 3], 'loc:highsec': [0, 3] }, [[HULK, 0, 1]]), { topShips: flew([HULK, 0, 4]) })), 'mine highsec');
  // somebody who kills more than they lose is no miner for two lost barges
  assert.strictEqual(act(pilot({ pvp: [30, 4], 'loc:w-space': [30] }, [[HULK, 0, 2], [LOKI, 30, 0]])), 'w-space');
});

test('exploration needs an analyzer fitted on the lost ships, the hull alone does not say it', () => {
  const now = Date.parse('2026-12-26T00:00:00Z') / 1000, km = (type, items, day, who) => ({ killmail_time: day || '2026-12-01T00:00:00Z', victim: { character_id: who || 7, ship_type_id: type, items: items.map(([item_type_id, flag]) => ({ item_type_id, flag })) } });
  const d = pilot({ pvp: [0, 8], 'loc:nullsec': [0, 8] }, [[HERON, 0, 3], [ASTERO, 0, 1]]), r = A.judge(d, S);
  assert.deepStrictEqual([r.act, r.ask], ['quiet', true], 'the fits are asked for');
  const relic = 22177, data = 22175, salvage = 25589, cyno = 21096, list = [
    km(HERON, [[relic, 20], [salvage, 5]]), km(HERON, [[data, 21]]), km(ASTERO, [[cyno, 27]]), km(HERON, [[relic, 5]]),   // the last one only carried it
    km(POD, []), km(HERON, [[relic, 20]], '2025-12-01T00:00:00Z'), km(HERON, [[relic, 20]], '', 8)];
  const x = A.explored(list, 7, now, false, S);
  assert.deepStrictEqual(x, { n: 2, of: 4, loot: 1 }, 'capsules, a year ago and somebody else left out');
  assert.strictEqual(A.explored(list, 7, now, true, S).n, 3, 'all of it when nothing recent is on record');
  assert.deepStrictEqual([A.withFits(r, x).act, r.ask, r.where], ['explore', false, 'nullsec']);
  assert.strictEqual(A.withFits(A.judge(d, S), { n: 1, of: 5, loot: 1 }).act, 'quiet');
  assert.ok(!A.judge(pilot({ pvp: [300, 8], 'loc:lowsec': [300, 8] }, [[HERON, 0, 6], [LOKI, 300, 1]]), S).ask, 'a hunter who also explores is asked nothing more');
});

test('little on record: all time instead of 90 days, then said so', () => {
  const old = A.judge({ recentLabels: lab({ pvp: [0, 1] }), labels: lab({ pvp: [38, 29], 'loc:w-space': [35, 20], '#:2+': [30] }), topAllTime: [{ type: 'ship', data: [{ shipTypeID: LOKI, kills: 30 }, { shipTypeID: POD, kills: 9 }] }] }, S);
  assert.deepStrictEqual([old.act, old.size, old.all, old.k, old.l, old.time], ['w-space', 'skirm', true, 38, 29, 'all']);
  assert.deepStrictEqual(old.ships.map((x) => x[0]), [LOKI]);
  assert.strictEqual(act(pilot({ pvp: [0, 2] })), 'few');
  for (const d of [{}, [], null, { recentLabels: [], groups: [], topLists: [] }]) assert.strictEqual(act(d), 'none');
});

test('groups: kills count unless ten times as much is lost; ships of the last week; no small gangs for hundreds of pilots', () => {
  const g = { recentLabels: lab({ pvp: [15, 84], 'loc:w-space': [15, 80], '#:2+': [15] }), topLists: [{ type: 'shipType', values: [{ shipTypeID: POD, kills: 90 }, { shipTypeID: LOKI, kills: 8 }, { shipTypeID: SABRE, kills: 12 }] }] };
  const r = A.judge(g, S, true);
  assert.deepStrictEqual([r.act, r.size, r.time, r.ships.map((x) => x[0])], ['w-space', 'skirm', 'week', [SABRE, LOKI]]);
  assert.strictEqual(A.judge(Object.assign({ activepvp: { characters: { count: 900 } } }, g), S, true).size, '');
  assert.strictEqual(act({ recentLabels: lab({ pvp: [13, 393], 'loc:nullsec': [5, 150], 'loc:w-space': [5, 140] }), groups: { 25: { shipsLost: 9000 } } }, true), 'quiet');
  assert.strictEqual(act({ recentLabels: lab({ pvp: [0, 12], 'loc:lowsec': [0, 12] }), groups: { 513: { shipsLost: 900 }, 25: { shipsLost: 300 }, 1250: { shipsLost: 5000 } } }, true), 'haul lowsec');
});

test('interdictor marks need three kills and a fifth of kills, regardless of losses', () => {
  const marks = (kills) => A.judge(pilot({ pvp: [15, 3] }, [[LOKI, 15 - kills], [SABRE, kills, 3]]), S).marks;
  assert.deepStrictEqual(marks(0), []);
  assert.deepStrictEqual(marks(3), ['dic']);
});

test('a capital that was only lost still says that the pilot flies one', () => {
  const g = Object.assign({}, S, { group: (id) => id === 11567 ? 30 : S.group(id) });
  assert.deepStrictEqual(A.judge(pilot({ pvp: [12, 1] }, [[LOKI, 12], [11567, 0, 1]]), g).marks, ['titan']);
});

test('a recent Bane kill marks a Lancer without a loss or a top list', () => {
  assert.deepStrictEqual(A.judge(pilot({ pvp: [12, 0] }, [[LANCER, 12]]), S).marks, ['lancer']);
});

test('marks: a Lancer, capitals, interdictors, a cyno on a lost ship, jump freighters killed', () => {
  const r = A.judge(pilot({ pvp: [40, 3], 'loc:nullsec': [40] }, [[SABRE, 20, 1], [LOKI, 20, 0]], { topAllTime: [{ type: 'ship', data: [{ shipTypeID: LANCER, kills: 3 }] }], cyno: { count: 2 }, groups: { 902: { shipsDestroyed: 4 } } }), S);
  assert.deepStrictEqual([r.marks, r.jf], [['lancer', 'dic', 'cyno'], 4]);
  assert.deepStrictEqual(A.judge(pilot({ pvp: [40, 3] }, [[SABRE, 2, 0], [LOKI, 38, 0]]), S).marks, []);
});

const people = (n, corp) => Array.from({ length: n }, (_, k) => ({ id: corp * 100 + k, name: 'P' + corp + '-' + k, corp, ally: 0 }));
const list = (...gs) => { const all = [].concat(...gs); return { people: all, nameOf: {}, groups: gs.map((g) => ({ key: 'corporation' + g[0].corp, kind: 'corporation', id: g[0].corp, name: 'C' + g[0].corp, chars: g.map((p) => p.id) })) }; };

test('who is read: the first three groups, more with two or more pilots, and the pilots of each group in turn', () => {
  const res = list(people(4, 1), people(3, 2), people(1, 3), people(2, 4), people(1, 5));
  assert.deepStrictEqual(A.groupsOf(res.groups).map((g) => g.id), [1, 2, 3, 4]);
  assert.strictEqual(A.groupsOf(Array.from({ length: 30 }, () => ({ kind: 'alliance', chars: [1, 2] }))).length, A.GROUPS);
  assert.deepStrictEqual(A.queueOf(res, []).ids.slice(0, 7), [100, 200, 300, 400, 500, 101, 201]);
  const q = A.queueOf(res, ['p2-1']);
  assert.deepStrictEqual([q.own, q.ids.some((id) => id >= 200 && id < 300), q.ids.length], [3, false, 8], 'the user\'s own group is left out');
  res.groups[1].kind = 'npc';
  assert.deepStrictEqual(A.queueOf(res, ['P2-1']).own, 1, 'of an NPC corporation only the user');
});

// the view against answers that can be held back
function panel(res, over) {
  const t = (k, ...a) => (assert.ok(T[k], k), T[k][1].replace(/\{(\d)\}/g, (_, n) => (a[n] == null ? '' : a[n]))), asked = [], where = [];
  const el = { redrawn: 0, querySelector: () => null };
  const v = A.view(Object.assign({ t, num: String, lang: () => 'en', nameLang: () => 'en', el: () => el, redraw: () => { el.redrawn++; }, loadShips: () => { globalThis.WC_SHIPS = D; }, mine: () => [], where: (g) => where.push(g.id),
    zk: (u) => { asked.push(u.replace('https://zkillboard.com/api/', '')); return Promise.resolve(pilot({ pvp: [50, 2], 'loc:w-space': [50] }, [[LOKI, 50, 0]])); } }, over));
  return { v, asked, where, el, html: () => v.pilotsHtml() };
}

test('it reads by itself, twenty pilots at a time, one question after the other', async () => {
  let open = 0, most = 0; const res = list(people(30, 1), people(2, 2), people(2, 3), people(2, 4));
  const asked = [], both = Object.assign(pilot({ pvp: [50, 2], 'loc:w-space': [50] }, [[LOKI, 50, 0]]), { topLists: [{ type: 'shipType', values: [{ shipTypeID: LOKI, kills: 5 }] }] });
  const q = panel(res, { zk: (u) => { asked.push(u); most = Math.max(most, ++open); return new Promise((ok) => setTimeout(() => { open--; ok(/characterID\/101\//.test(u) ? {} : both); }, 1)); } });
  await q.v.start(res);
  assert.strictEqual(most, 1);
  assert.deepStrictEqual([asked.filter((u) => /corporationID/.test(u)).length, asked.filter((u) => /characterID/.test(u)).length, q.where], [4, 20, [4]], 'the host shows the systems of the fourth group too');
  assert.match(q.v.groupHtml(res.groups[0]), /Mostly wormholes[\s\S]*Loki/);
  assert.match(q.html(), /20 of 36 checked/); assert.match(q.html(), /data-la-more>Check 16 more</); assert.match(q.html(), /No zKillboard records: 1/); assert.match(q.html(), /90 days: 50 kills · 2 losses/);
  assert.ok(q.v.click({ closest: (s) => s === '[data-la-more]' })); assert.ok(!q.v.click({ closest: () => null }));
  while (!/36 of 36/.test(q.html())) await new Promise((r) => setTimeout(r, 5));
  assert.ok(!/data-la-more/.test(q.html()));
  const n = asked.length; q.v.stop(); await q.v.start(Object.assign({}, res)); assert.strictEqual(asked.length, n, 'the same people again: nothing is asked twice');
});

test('a refusal stops it and says when to go on; the button reads what is missing', async () => {
  let shut = true; const res = list(people(3, 1)), until = Date.now() + 119000;
  const p = panel(res, { zk: (u) => (shut && /characterID/.test(u) ? Promise.reject(Object.assign(new Error('HTTP 429'), { stop: true, why: 'limit', until })) : Promise.resolve(pilot({ pvp: [50, 2], 'loc:w-space': [50] }, [[LOKI, 50, 0]]))) });
  await p.v.start(res);
  assert.match(p.html(), /paused us[\s\S]*2 min/); assert.match(p.html(), /Check 3 more/);
  shut = false; p.v.more();
  while (!/3 of 3/.test(p.html())) await new Promise((r) => setTimeout(r, 5));
  assert.ok(!/paused us/.test(p.html()));
  // a pilot without a record does not stop it
  const q = panel(res, { zk: () => Promise.reject(Object.assign(new Error('HTTP 404'), { stop: false })) });
  await q.v.start(res); assert.match(q.html(), /No zKillboard records: 3/);
});

test('a new list ends the reading of the old one', async () => {
  const a = list(people(5, 1)), b = list(people(1, 2)), asked = [], held = [];
  const p = panel(a, { zk: (u) => { asked.push(u); return new Promise((ok) => held.push(() => ok({}))); } });
  p.v.start(a); while (!held.length) await new Promise((r) => setTimeout(r, 1));
  const second = p.v.start(b); while (held.length < 2) await new Promise((r) => setTimeout(r, 1));
  for (let k = 0; k < 6; k++) { held.splice(0).forEach((f) => f()); await new Promise((r) => setTimeout(r, 2)); }
  await second;
  assert.ok(!asked.some((u) => /characterID\/1\d\d\//.test(u)), asked.join());
  p.v.stop(); assert.strictEqual(p.html(), ''); assert.strictEqual(p.v.groupHtml(b.groups[0]), '');
});

test('names from outside are written as text', async () => {
  const res = list(people(1, 98000001)); res.people[0].name = '<img src=x>'; res.nameOf[98000001] = '"><b>';
  const p = panel(res); await p.v.start(res);
  assert.ok(p.html().includes('&lt;img src=x&gt;') && !p.html().includes('<img src=x>') && !p.html().includes('"><b>'));
});

test('every text is there in seven languages with the same placeholders, and the file is deployed and packed', () => {
  const src = read('app/localact.js'), used = new Set(['gank', 'fw', 'explore', 'mine', 'haul', 'highsec', 'lowsec', 'nullsec', 'w-space', 'pochven', 'abyssal', 'mixed', 'quiet', 'few', 'none'].map((k) => 'la.' + k)
    .concat(['titan', 'super', 'capital', 'fax', 'blops', 'dic', 'bomber', 'logi', 'lancer', 'gank', 'cyno', 'solo', 'skirm', 'fleet'].map((k) => 'opi.nb.' + k), ['highsec', 'lowsec', 'nullsec', 'w-space', 'pochven', 'abyssal'].map((k) => 'opi.sp.' + k)));
  for (const m of src.matchAll(/'((?:la|opl|opi|rp|risk|intel)\.[a-zA-Z.]+[a-zA-Z])'/g)) used.add(m[1]);
  used.forEach((k) => { const row = T[k]; assert.ok(row && row.length === 7 && row.every(Boolean), k); const ph = row.map((x) => (x.match(/\{\d\}/g) || []).sort().join()); assert.ok(ph.every((x) => x === ph[0]), k + ': ' + ph.join(' | ')); });
  Object.keys(T).filter((k) => /^la\./.test(k)).forEach((k) => assert.ok(used.has(k), k + ' is not used'));
  ['.github/workflows/build.yml', '.github/workflows/pages.yml', 'desktop-map/scripts/prepare-web.js'].forEach((f) => assert.ok(read(f).includes('app/localact.js'), f));
});
