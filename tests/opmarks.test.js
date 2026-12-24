// the role marks beside a pilot's name (marksOf in app/opintel.js) and the traces they and the report form read off the
// killmails (traces in app/opcombat.js). Made-up pilots
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');
const TX = require('../app/i18n.js');
const box = { console, setTimeout, clearTimeout }; box.window = box.self = box.globalThis = box; vm.createContext(box);
['data/ships.js', 'app/opmbx.js', 'app/opcombat.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), box));
const CB = box.WCCombat, O = box.WCOpIntel, S = O.shipTable();
const ME = 2100000001, FOE = 2100005000, DAY = 864e5, NOW = Date.now() - 36e5;
const SABRE = 22456, ONYX = 11995, RIFTER = 587, REDEEMER = 22428, ARK = 28850, HYENA = 11387, DRAKE = 24698, ZIRNITRA = 52907, RHEA = 28844, CLAYMORE = 22468, HARPY = 11381;
const MOD = { 900001: [52, 7], 900002: [1770, 7], 900003: [658, 7], 900004: [72, 7], 900005: [325, 7], 900006: [53, 7], 900007: [481, 7] };
const types = { group: (t) => S.group(t) || (MOD[t] || [0])[0], cat: (t) => (S.group(t) ? 6 : (MOD[t] || [0, 0])[1]) };
let id = 1; const J = (x) => JSON.parse(JSON.stringify(x));
const who = (c, ship, weapon) => ({ character_id: c, corporation_id: 98000001, ship_type_id: ship, weapon_type_id: weapon, damage_done: 100 });
const crowd = (n) => Array.from({ length: n }, (_, i) => who(2100100000 + i, RIFTER));
const kill = (day, ship, n, o) => Object.assign({ killmail_id: id++, killmail_time: new Date(NOW - day * DAY).toISOString(), solar_system_id: 30000142, victim: Object.assign(who(FOE, RIFTER), (o || {}).v), attackers: [who(ME, ship, (o || {}).weapon)].concat(crowd((n || 1) - 1)), zkb: {} }, (o || {}).k);
const loss = (day, ship, mods, by, npc) => ({ killmail_id: id++, killmail_time: new Date(NOW - day * DAY).toISOString(), solar_system_id: 30000142, victim: Object.assign(who(ME, ship), { items: (mods || []).map((t) => ({ item_type_id: t, flag: 27 })) }), attackers: by || [who(FOE, RIFTER)], zkb: { npc: !!npc } });
const days = (n, f) => Array.from({ length: n }, (_, d) => f(d));
const marks = (kms, more, why) => Array.from(O.marksOf(CB, ME, kms, [], (more || {}).roles || null, Object.assign({}, types, (more || {}).types), Object.assign({ own: {}, id: 0 }, more), null, why));

test('a role is counted by days, from the hull, the weapon and the fit that was lost', () => {
  const T = CB.traces([kill(1, SABRE, 5), kill(1, SABRE, 5), kill(2, ONYX, 5), kill(3, RIFTER, 5, { weapon: 900001 }), kill(4, DRAKE, 5, { weapon: 900004 }), loss(5, CLAYMORE, [900002]), loss(6, RIFTER, [900003]), loss(7, HARPY, [900005, 900005]),
    loss(8, RIFTER, [900007]), loss(9, RIFTER, [900007, 900006, 900006]), loss(10, RHEA), loss(11, RIFTER, [], [{ corporation_id: 1000125 }], true), loss(12, 670), kill(13, CLAYMORE, 5)], ME, types);
  assert.deepEqual({ ...T, k: 0 }, { k: 0, all: 11, tackle: 3, dic: 2, smart: 1, boost: 1, cyno: 1, logi: 1, scout: 1, haul: 1, jf: 1, gank: 1 }, 'a command ship alone is no command burst; a pod and a loss to CONCORD are no day of fighting');
});

test('kills are told apart by how many were on them, and a stargate counts only when the wreck was near it', () => {
  const G = { u: 10, g: [50000001, 142, 100, 0, 0, 1, 142, 0, 0, 0] }, gate = CB.gateTest(G), at = (loc, x) => ({ v: { position: { x, y: 0, z: 0 } }, k: { zkb: { locationID: loc } } });
  assert.equal(gate(kill(1, RIFTER, 1, at(50000001, 1200))), true); assert.equal(gate(kill(1, RIFTER, 1, at(50000001, 9e5))), false, 'the nearest object, but far away'); assert.equal(gate(kill(1, RIFTER, 1, at(40000001, 0))), false); assert.equal(gate(kill(1, RIFTER)), false);
  const K = CB.traces([kill(1, RIFTER, 1, at(50000002, 5)), kill(1, RIFTER, 9), kill(1, RIFTER, 10), kill(1, RIFTER, 30), kill(1, RIFTER, 2, { k: { solar_system_id: 31000005 } })], ME, { ...types, gate }).k;
  assert.deepEqual({ ...K }, { n: 5, solo: 1, small: 2, big: 1, ks: 4, gate: 1 });
});

test('marks: a share of the sorties or kills, never a single evening, and each says what it stands on', () => {
  const why = {}, drake = (n, size) => days(n, (d) => kill(d + 20, DRAKE, size || 15));
  assert.deepEqual(marks(days(4, (d) => kill(d, SABRE, 15)).concat(drake(8)), {}, why), ['dic']); assert.deepEqual(J(why), { dic: ['sortie', 4, 12] });
  assert.deepEqual(marks([kill(1, SABRE, 15), kill(2, SABRE, 15)].concat(drake(4))), [], 'two evenings'); assert.deepEqual(marks(days(3, (d) => kill(d, SABRE, 15)).concat(drake(17))), [], 'now and then');
  assert.deepEqual(marks(days(3, (d) => kill(d, REDEEMER, 15)).concat(drake(17))), ['blops']);
  assert.deepEqual(marks(days(3, (d) => kill(d, SABRE, 15)).concat(drake(3)), { roles: { shares: [{ role: 'tackle', share: 0.9 }] } }), ['dic'], 'the closer word stands for tackle');
  assert.deepEqual(marks(days(10, (d) => kill(d, DRAKE, 1))), ['solo']); assert.deepEqual(marks(days(4, (d) => kill(d, DRAKE, 1))), [], 'four solo kills');
  assert.deepEqual(marks(days(10, (d) => kill(d, DRAKE, 6))), ['skirm']); assert.deepEqual(marks(days(10, (d) => kill(d, DRAKE, 45))), ['fleet']); assert.deepEqual(marks(days(5, (d) => kill(d, DRAKE, 45)).concat(days(6, (d) => kill(d, DRAKE, 6)))), [], 'both kinds of fights');
  assert.deepEqual(marks(days(3, (d) => kill(d, DRAKE, 15, { weapon: 900004 })).concat(drake(9))), ['smart']);
  assert.deepEqual(marks(days(3, (d) => loss(d, RIFTER, [], [{ corporation_id: 1000125 }], true)).concat(drake(9))), ['gank']); assert.deepEqual(marks([loss(1, RHEA)].concat(drake(9))), ['jf']);
  assert.deepEqual(marks(drake(9), { id: ME, st: { groups: { 902: { shipsLost: 2 } } } }, why), ['jf'], 'lost years ago'); assert.deepEqual(J(why.jf), ['jf', 2]);
  assert.deepEqual(marks(days(4, (d) => kill(d, ZIRNITRA, 15))), ['capital']); const titan = S.D.t.find((r) => S.D.g[r[1]][0] === 30)[0], sup = S.D.t.find((r) => S.D.g[r[1]][0] === 659)[0], lancer = S.D.t.find((r) => S.D.g[r[1]][0] === 4594)[0];
  assert.deepEqual(marks(days(4, (d) => kill(d, titan, 15)).concat(days(4, (d) => kill(d, sup, 15)), days(4, (d) => kill(d, lancer, 15)))), ['titan', 'super', 'lancer'], 'a supercarrier and a lancer have a mark of their own');
  assert.deepEqual(marks(days(12, (d) => kill(d, DRAKE, 15)), { types: { gate: () => true } }), ['camp']); assert.deepEqual(marks(days(9, (d) => kill(d, DRAKE, 15)), { types: { gate: () => true } }), []);
  assert.deepEqual(marks(days(12, (d) => kill(d, DRAKE, 45)), { roles: { shares: [{ role: 'dps', share: 1 }] } }, why), ['dps', 'fleet']); assert.deepEqual(J(why.dps), ['role', 100]);
});

test('every mark has a word, a colour and a shape of its own, and only estimates have a broken line', () => {
  const css = read('app/map.css'), src = read('app/opshare.js'), list = eval(/var MARK = (\[[^\]]+\])/.exec(src)[1]), looks = {}, dashed = /^((?:\.opi-n-\w+, )+\.opi-n-\w+) \{ border-style: dashed;/m.exec(css)[1].split(', ').map((x) => x.slice(7)).sort();
  list.forEach((k) => {
    const m = new RegExp('^\\.opi-n-' + k + ' \\{ --n: (#\\w+); --i: (.+?); \\}$', 'm').exec(css); assert.ok(m, k); assert.ok(TX['opi.nb.' + k], k);
    (looks[m[1] + m[2]] = looks[m[1] + m[2]] || []).push(k);
  });
  assert.deepEqual(Object.values(looks).filter((l) => l.length > 1), []); assert.deepEqual(dashed, list.filter((k) => !O.FIRM[k]).sort());
  assert.deepEqual(list.slice(0, 18), ['main', 'fc', 'media', 'tube', 'capital', 'titan', 'fax', 'hauler', 'cyno', 'tackle', 'logi', 'command', 'ewar', 'bomber', 'covert', 'dps', 'rat', 'mine'], 'links people have shared count on these places');
});
