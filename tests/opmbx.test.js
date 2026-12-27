// multibox and fight-role estimates (app/opmbx.js) on synthetic killmails only: made-up ids and names, no real pilots.
// The same generator and expectations as the private research model this was ported from.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read, webFiles } = require('./helpers');

function load() {
  const ctx = { console };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opmbx.js'), ctx);
  return ctx.WCMbx;
}
const M = load();
const j = (x) => JSON.parse(JSON.stringify(x));

// A 6-client multiboxer (5 Vexors + a Scimitar, corp 100), 4 friends who often fly apart, a 3-client box joining the
// friends' fights, 15 big fleet fights with the multiboxer in them and 600 random small gangs.
function synth(seed0) {
  let seed = seed0 || 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const kms = []; let id = 1; const t0 = Date.parse('2026-11-01T12:00:00Z');
  const att = (c, corp, ship, weapon, dmg) => ({ character_id: c, corporation_id: corp, ship_type_id: ship, weapon_type_id: weapon, damage_done: dmg });
  const randoms = Array.from({ length: 400 }, (_, i) => 5000 + i);
  const km = (time, sys, attackers, victim) => kms.push({ killmail_id: id++, killmail_time: new Date(time).toISOString(), solar_system_id: sys, attackers,
    victim: victim || { character_id: pick(randoms), corporation_id: 9, ship_type_id: 587 } });
  for (let d = 0; d < 20; d++) for (let e = 0; e < 3; e++) {
    const time = t0 + d * 864e5 + e * 900e3 + rnd() * 6e5, sys = 30000000 + Math.floor(rnd() * 10);
    const box = [1001, 1002, 1003, 1004, 1005].map((c) => att(c, 100, 626, 2185, 900 + rnd() * 100)).concat([att(1006, 100, 11978, 0, 0)]);
    const extra = Array.from({ length: Math.floor(rnd() * 6) }, () => att(pick(randoms), 7, 621, 0, 500));
    km(time, sys, box.filter(() => rnd() > 0.05).concat(extra));
  }
  km(t0 + 21 * 864e5, 30000003, [att(pick(randoms), 7, 621, 0, 1)], { character_id: 1001, corporation_id: 100, ship_type_id: 626 });
  km(t0 + 21 * 864e5 + 20e3, 30000003, [att(pick(randoms), 7, 621, 0, 1)], { character_id: 1002, corporation_id: 100, ship_type_id: 626 });
  for (let d = 0; d < 20; d++) for (let e = 0; e < 4; e++) {
    const time = t0 + d * 864e5 + 3600e3 * 5 + e * 1200e3;
    const fr = [2001, 2002, 2003, 2004].filter(() => rnd() > 0.45);
    if (fr.length >= 2 && rnd() < 0.7) km(time, 30000020 + Math.floor(rnd() * 5), fr.map((c) => att(c, 200 + (c % 2), pick([621, 627, 17843]), pick([0, 1, 2]), rnd() * 3000)));
    else for (const c of fr) km(time + rnd() * 60e3, 30000030 + Math.floor(rnd() * 20), [att(c, 200 + (c % 2), pick([621, 627]), 0, 1000), att(pick(randoms), 7, 621, 0, 400)]);
  }
  for (let d = 0; d < 12; d++) {
    const time = t0 + d * 864e5 + 7200e3, sys = 30000050 + (d % 4);
    km(time, sys, [3001, 3002, 3003].map((c) => att(c, 300, 22456, 2929, 2000 + rnd() * 200)).concat([att(2001, 200, 621, 0, 400)]));
  }
  for (let f = 0; f < 15; f++) {
    const time = t0 + f * 864e5 + 1e7, fleet = randoms.slice(0, 150).filter(() => rnd() > 0.3).map((c) => att(c, 7, 621, 0, 200));
    km(time, 30000100, fleet.concat([att(1001, 100, 626, 2185, 900), att(1002, 100, 626, 2185, 900)]));
  }
  for (let r = 0; r < 600; r++) km(t0 + rnd() * 20 * 864e5, 30000200 + Math.floor(rnd() * 40), Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => att(pick(randoms), 7, 621, 0, 300)));
  return kms;
}

test('the 6-client box is high, the 3-client box med; friends and random pilots never reach med or high', () => {
  for (const seed of [7, 11, 101, 2024, 31337]) {
    const rep = M.report(synth(seed), {});
    const big = rep.players.find((p) => p.chars.includes(1001));
    assert.ok(big, 'seed ' + seed + ': the multiboxer is found');
    assert.deepStrictEqual(j(big.chars).sort(), [1001, 1002, 1003, 1004, 1005, 1006], 'seed ' + seed + ': all six, nobody else');
    assert.strictEqual(big.confidence, 'high', 'seed ' + seed);
    assert.ok(big.clients.seenTogetherMax >= 5 && big.clients.proofKm > 0, 'a hard lower bound with its killmail');
    assert.ok(big.why.diedTogether, 'they died together');
    const three = rep.players.find((p) => p.chars.includes(3001));
    assert.deepStrictEqual(j(three.chars).sort(), [3001, 3002, 3003]);
    assert.strictEqual(three.confidence, 'med', 'no sign of one owner: med, so the app does not show it');
    for (const p of rep.players.filter((x) => x.confidence !== 'low')) assert.ok(!p.chars.some((c) => c >= 2001 && c <= 2004 || c >= 5000), 'seed ' + seed + ': no friend or random pilot in a med or high group');
    assert.strictEqual(M.playerOf(rep, 2001), null);
    assert.strictEqual(M.playerOf(rep, 1004).chars.length, 6);
  }
});

test('a set made together (ids next to each other, one name pattern) becomes one high group; pairChars lists who to name', () => {
  let id = 1, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = 2123300000, names = {}, kms = [];
  for (let i = 0; i < 6; i++) names[base + i * 7] = 'Guard ' + ['I', 'II', 'III', 'IV', 'V', 'VI'][i];
  for (let d = 0; d < 14; d++) for (let e = 0; e < 3; e++) {
    const who = Object.keys(names).map(Number).filter((c) => c < base + 21 || rnd() > 0.6);
    kms.push({ killmail_id: id++, killmail_time: new Date(Date.parse('2026-10-01T12:00:00Z') + d * 864e5 + e * 1800e3).toISOString(), solar_system_id: 30001000 + (d % 5),
      attackers: who.map((c) => ({ character_id: c, corporation_id: 500, ship_type_id: c === base ? 11978 : 24690, weapon_type_id: 3001, damage_done: 1000 + rnd() * 100 })),
      victim: { character_id: 4000000 + id, corporation_id: 9, ship_type_id: 587 } });
  }
  const group = (ty) => ({ 11978: 832, 24690: 419 })[ty] || 0;
  const ask = j(M.pairChars(kms, { group })).sort();
  assert.deepStrictEqual(ask, Object.keys(names).map(Number).sort(), 'every candidate is named before scoring');
  const rep = M.report(kms, { names, group });
  const g = rep.players.find((p) => p.chars.includes(base));
  assert.strictEqual(g.confidence, 'high');
  assert.ok(g.chars.length >= 3 && g.why.madeTogether >= 60);
  assert.ok(M.similarNames('Guard I', 'Guard IV') && M.similarNames('dein', 'fein') && !M.similarNames('Alpha', 'Omega'));
  assert.deepStrictEqual(j(M.playersIn(rep, 'corporation', 500).map((p) => p.chars.length)), [g.chars.length], 'the group sits inside its corporation');
});

// a made-up portrait: a soft gradient with one bright block, as RGBA bytes
function face(w, h, bx, tint, flip) {
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, v = ((flip ? w - x : x) * 3 + y) % 200 + (x >= bx && x < bx + 30 && y > 40 && y < 90 ? 55 : 0);
    px[i] = Math.min(255, v + tint); px[i + 1] = v; px[i + 2] = Math.max(0, v - tint); px[i + 3] = 255;
  }
  return px;
}

test('portrait signs: one face hashes alike, another apart; the edge colours compare on their own', () => {
  const a = M.portraitSig(face(128, 128, 20, 0), 128, 128), b = M.portraitSig(face(128, 128, 20, 6), 128, 128), c = M.portraitSig(face(128, 128, 80, 0, true), 128, 128);
  assert.match(a.ph, /^[0-9a-f]{16}$/);
  assert.match(a.bg, /^[0-9a-f]{72}$/);
  assert.ok(M.hamming(a.ph, b.ph) <= M.OWNER.portrait, 'a little tint is the same face');
  assert.ok(M.hamming(a.ph, c.ph) > M.OWNER.portrait, 'mirrored light and the block moved: another face');
  assert.ok(M.bgDist(a.bg, b.bg) <= M.OWNER.bg && M.bgDist(a.bg, a.bg) === 0);
  assert.strictEqual(M.hamming('ffff', '0000'), 16);
  assert.strictEqual(M.hamming('', 'ab'), 64, 'nothing to compare is no sign');
  assert.strictEqual(M.nameStyle('MEWGA Test7'), 'A Aa9');
});

test('owner signs from ESI and portraits: two halves of one set merge, and the merged set stays high', () => {
  // two made-up 4-client boxes (old ids far apart, different names) that fight apart, plus 3 kills together
  let id = 1, seed = 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const t0 = Date.parse('2026-10-01T12:00:00Z'), kms = [], A = [7001, 7202, 7403, 7604], B = [7805, 8006, 8207, 8408];
  const att = (c, corp) => ({ character_id: c, corporation_id: corp, ship_type_id: 24690, weapon_type_id: 3001, damage_done: 1000 + rnd() * 100 });
  const km = (t, who, corp) => kms.push({ killmail_id: id++, killmail_time: new Date(t).toISOString(), solar_system_id: 30001000 + (id % 6),
    attackers: who.map((c) => att(c, corp)), victim: { character_id: 4100000 + id, corporation_id: 9, ship_type_id: 587 } });
  for (let d = 0; d < 16; d++) for (let e = 0; e < 3; e++) { km(t0 + d * 864e5 + e * 1800e3, A, 600); km(t0 + d * 864e5 + 6 * 3600e3 + e * 1800e3, B, 601); }
  for (let k = 0; k < 3; k++) km(t0 + 20 * 864e5 + k * 3600e3, A.concat(B), 600);
  for (let k = 0; k < 3; k++) for (const c of A.slice(0, 2)) kms.push({ killmail_id: id++, killmail_time: new Date(t0 + (21 + k) * 864e5 + (c % 7) * 9e3).toISOString(), solar_system_id: 30001001,
    attackers: [{ character_id: 9001, corporation_id: 9, ship_type_id: 621 }], victim: { character_id: c, corporation_id: 600, ship_type_id: 24690 } });
  for (let k = 0; k < 3; k++) for (const c of B.slice(0, 2)) kms.push({ killmail_id: id++, killmail_time: new Date(t0 + (25 + k) * 864e5 + (c % 7) * 9e3).toISOString(), solar_system_id: 30001002,
    attackers: [{ character_id: 9001, corporation_id: 9, ship_type_id: 621 }], victim: { character_id: c, corporation_id: 601, ship_type_id: 24690 } });
  const without = M.report(kms, {});
  assert.notDeepStrictEqual(j(M.playerOf(without, 7001).chars).sort(), A.concat(B).sort(), 'killmails alone keep the halves apart');
  const sig = M.portraitSig(face(128, 128, 20, 0), 128, 128), owners = {};
  A.concat(B).forEach((c, i) => { owners[c] = { born: 1.6e9 + i * 60, joins: [[1000167, 1.6e9 + i * 60], [98123456, 1.7e9 + i * 30]], ph: sig.ph, bg: sig.bg }; });
  const rep = M.report(kms, { owners });
  const g = M.playerOf(rep, 7001);
  assert.deepStrictEqual(j(g.chars).sort(), A.concat(B).sort(), 'one player of 8');
  assert.strictEqual(g.confidence, 'high', 'each half scored by its own links');
  assert.ok(g.why.sameFace >= 30 && g.why.joinedTogether >= 30 && g.why.madeTogether >= 30);
  const p = rep.pairs.find((x) => x.a === 7001 && x.b === 7202);
  assert.ok(p.f.bornClose > 0 && p.f.joinSync > 0 && p.f.portrait > 0 && p.f.idClose === 0, 'an NPC starter corp is no join sign');
});

test('loss pages only feed the died-together sign: two old characters who die together on 7 days link, coupling unchanged', () => {
  // made-up old ids far apart, different corporations and names: nothing says "made together"
  const X = 91000001, Y = 95000003, kms = [], lossOnly = [], t0 = Date.parse('2026-11-01T18:00:00Z');
  let id = 1;
  const att = (c, corp) => ({ character_id: c, corporation_id: corp, ship_type_id: 11393, weapon_type_id: 3001, damage_done: 1000 });
  const km = (list, time, sys, attackers, victim) => list.push({ killmail_id: id++, killmail_time: new Date(time).toISOString(), solar_system_id: sys, attackers,
    victim: victim || { character_id: 8000 + id, corporation_id: 9, ship_type_id: 587 } });
  for (let d = 0; d < 5; d++) km(kms, t0 + d * 864e5, 30000100 + d, [att(X, 11), att(Y, 12), att(7000 + d, 70)]);   // together on 5 kills
  for (let d = 0; d < 10; d++) {   // and each often out alone, so neither is on most of the other's kills
    km(kms, t0 + d * 864e5 + 7200e3, 30000200 + d, [att(X, 11), att(7100 + d, 71)]);
    km(kms, t0 + d * 864e5 + 10800e3, 30000300 + d, [att(Y, 12), att(7200 + d, 72)]);
  }
  for (let d = 0; d < 7; d++) for (const c of [X, Y]) {   // both die in one small fight on 7 days: only on their loss pages
    km(lossOnly, t0 + d * 864e5 + 14400e3 + (c === Y ? 40e3 : 0), 30000400 + d, [att(7300 + d, 73), att(7400 + d, 74)],
      { character_id: c, corporation_id: c === X ? 11 : 12, ship_type_id: 11393 });
  }
  const pair = (rep) => rep.pairs.find((p) => p.a === X && p.b === Y);
  const without = M.report(kms, {}), withLoss = M.report(kms, { lossOnly });
  assert.ok(!M.playerOf(without, X) || M.playerOf(without, X).confidence === 'low', 'one page of kills alone: not linked');
  const mine = M.playerOf(withLoss, X);
  assert.ok(mine && mine.confidence === 'high' && mine.why.diedTogether, 'linked by dying together');
  assert.deepStrictEqual(j(mine.chars).sort(), [X, Y].sort());
  assert.strictEqual(pair(withLoss).syncDays, 7);
  assert.deepStrictEqual(j(pair(withLoss).together), j(pair(without).together), 'loss pages do not change the coupling');
  assert.strictEqual(pair(withLoss).shared, pair(without).shared);
  assert.strictEqual(withLoss.killmails, without.killmails, 'loss-page killmails are not counted as shared fights');
  assert.strictEqual(mine.clients.seenTogetherMax, 2);
});

test('a wingman who flies with a box every day, in another corp and hull and never dying with it, stays out of the group', () => {
  let id = 1, seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const kms = [], t0 = Date.parse('2026-11-01T12:00:00Z');
  const att = (c, corp, ship, weapon, dmg) => ({ character_id: c, corporation_id: corp, ship_type_id: ship, weapon_type_id: weapon, damage_done: dmg });
  const km = (time, sys, attackers, victim) => kms.push({ killmail_id: id++, killmail_time: new Date(time).toISOString(), solar_system_id: sys, attackers,
    victim: victim || { character_id: 6000 + Math.floor(rnd() * 300), corporation_id: 9, ship_type_id: 587 } });
  for (let d = 0; d < 22; d++) for (let e = 0; e < 3; e++) {
    const time = t0 + d * 864e5 + e * 900e3 + rnd() * 6e5;
    const box = [4001, 4002, 4003, 4004].map((c) => att(c, 400, 626, 2185, 900 + rnd() * 100));
    km(time, 30000000 + Math.floor(rnd() * 10), box.concat(rnd() < 0.85 ? [att(4100, 401, 17843, 3001, 1500 + rnd() * 900)] : []));
  }
  for (let k = 0; k < 3; k++) for (const c of [4001, 4002, 4003]) km(t0 + (23 + k) * 864e5 + (c - 4001) * 20e3, 30000003, [att(6001, 9, 621, 0, 1)], { character_id: c, corporation_id: 400, ship_type_id: 626 });
  const rep = M.report(kms, {});
  const box = rep.players.find((p) => p.chars.includes(4001));
  assert.deepStrictEqual(j(box.chars).sort(), [4001, 4002, 4003, 4004], 'the box without its wingman');
  assert.strictEqual(box.confidence, 'high');
  assert.strictEqual(M.playerOf(rep, 4100), null, 'the wingman is nobody\'s alt');
  assert.deepStrictEqual(j(box.near), [4100], 'but is kept apart as always with them: it may be another set of the same owner');
});

test('fight roles: a fitted cyno on a loss is a fact; drops and tackle are estimates with killmail ids', () => {
  const G = { 22852: 898, 23757: 547, 11963: 833, 12034: 834, 587: 25, 11176: 831, 621: 26 };
  const group = (t) => G[t] || 0, ME = 7001, kms = [];
  let id = 1;
  const add = (attackers, victim) => kms.push({ killmail_id: id++, killmail_time: '2026-11-01T00:00:00Z', solar_system_id: 30002000, attackers, victim: victim || { character_id: 8000 + id, ship_type_id: 587, items: [] } });
  for (let i = 0; i < 5; i++) add([{ character_id: 9001, ship_type_id: 22852, damage_done: 5000 }, { character_id: ME, ship_type_id: 11963, damage_done: 10 }]);   // covert drops
  for (let i = 0; i < 4; i++) add([{ character_id: 9002, ship_type_id: 23757, damage_done: 9000 }, { character_id: ME, ship_type_id: 587, damage_done: 5 }]);    // capital drops
  for (let i = 0; i < 6; i++) add([{ character_id: ME, ship_type_id: 621, damage_done: 0, weapon_type_id: 447 }, { character_id: 9003, ship_type_id: 621, damage_done: 900 }]);   // a scrambler
  add([{ character_id: 9003, ship_type_id: 621, damage_done: 900 }], { character_id: ME, ship_type_id: 11963, items: [{ item_type_id: 28646, flag: 27 }] });
  add([{ character_id: 9003, ship_type_id: 621, damage_done: 900 }], { character_id: ME, ship_type_id: 587, items: [{ item_type_id: 21096, flag: 27 }] });
  const r = M.roles(kms, ME, { group });
  assert.strictEqual(r.kills, 15);
  assert.strictEqual(r.losses, 2);
  const by = Object.fromEntries(j(r.roles).map((x) => [x.role, x]));
  assert.deepStrictEqual(by.cyno.kinds, ['covert', 'normal']);
  assert.strictEqual(by.cyno.fact, true);
  // one carried in the hold (flag 5) or the fleet hangar (155) is no fitted cyno
  const held = (flag) => ({ killmail_id: 900 + flag, killmail_time: '2026-11-02T00:00:00Z', solar_system_id: 30002000, attackers: [{ character_id: 9003, ship_type_id: 621, damage_done: 900 }], victim: { character_id: ME, ship_type_id: 11176, items: [{ item_type_id: 21096, flag }] } });
  const has = (list) => j(M.roles(list, ME, { group }).roles).filter((x) => x.role === 'cyno').map((x) => x.n);
  assert.deepStrictEqual(has([held(5), held(155)]), []);
  assert.deepStrictEqual(has([held(5), held(28)]), [1], 'only the fitted one counts');
  assert.strictEqual(by['drop-covert'].n, 5);
  assert.strictEqual(by['drop-normal'].n, 4);
  assert.strictEqual(by.tackle.n, 6);
  assert.ok(!by['drop-covert'].fact && by['drop-covert'].km.every(Number.isInteger), 'estimates carry killmail ids');
});

test('look-alike names in a local: one name plus numbers, or one letter apart with a corp or day sign, as one estimate', () => {
  const N = M.NEW_ID, P = 98e6 + 100;   // made-up ids: new characters and a player corporation
  const g = j(M.nameGroups([
    { id: N + 10, name: 'Test Name', corp: P }, { id: N + 15, name: 'Test Name-1', corp: P }, { id: N + 19, name: 'Test Name-2', corp: P },
    { id: 4e6 + 1, name: 'Loner' },
    { id: N + 300, name: 'de Qx', corp: P + 1 }, { id: N + 4000, name: 'fe Qx', corp: P + 1 },   // one letter apart, one corp
    { id: N + 9e6, name: 'Kilo One', corp: P + 2 }, { id: N + 2e6, name: 'Kilo Ona', corp: P + 3 },   // one letter apart, nothing else
    { id: 5e6 + 1, name: 'Nyx II', corp: P + 4 }, { id: 6e6 + 1, name: 'Nyx 89', corp: P + 4 },   // two numbering styles, even in one corp
    { id: N + 20, name: 'Gallente Citizen 123' }, { id: N + 21, name: 'Gallente Citizen 124' },   // the game's default names
    { id: 7e6 + 1, name: 'Ab 1' }, { id: 7e6 + 2, name: 'Ab 2' },   // stem too short
    { id: N + 500, name: 'Wolf I' }, { id: N + 700, name: 'Wolf II' }, { id: N + 900, name: 'Wolf XVIII' }
  ]));
  assert.deepStrictEqual(g.map((x) => x.names), [['Test Name', 'Test Name-1', 'Test Name-2'], ['Wolf I', 'Wolf II', 'Wolf XVIII'], ['de Qx', 'fe Qx']]);
  assert.deepStrictEqual(g[0].why, { sameDay: true, sameCorp: true });
  assert.deepStrictEqual(g[1].why, { sameDay: true, sameCorp: false });
  assert.ok(g.every((x) => x.estimate));
  assert.deepStrictEqual(j(M.nameGroups([])), []);
  assert.deepStrictEqual(j(M.nameGroups([{ id: 1, name: 'Solo' }])), []);
});

test('one name inside the other is a small name sign; short names, long insertions and unlike words are not', () => {
  const yes = [['redfox moon', 'redfoxtail moon'], ['Kilo Starling', 'The Kilo Starling'], ['Quarry Dig', 'QUARRYDIG PI1'], ['Mira Sol', 'Mira Vex Sol']];
  const no = [['Mark', 'Markus'], ['Bravo Team', 'Bravo Teammate Long'], ['Hollowpine', 'Hollowpine Bright Water River'], ['Delta One', 'Echo Two'], ['Ab Cd', 'Ab Cd Ef']];
  yes.forEach(([a, b]) => assert.ok(M.nameInside(a, b) && M.nameInside(b, a), a + ' / ' + b));
  no.forEach(([a, b]) => assert.ok(!M.nameInside(a, b), a + ' / ' + b));
  assert.strictEqual(M.W.nameInside, 0.3);
  assert.ok(M.W.nameInside < M.W.nameLike);
  // in a local: only with a corporation or same-day sign, like one letter apart
  const N = M.NEW_ID, P = 98e6 + 300;
  const g = j(M.nameGroups([{ id: N + 1, name: 'redfox moon', corp: P }, { id: N + 9e5, name: 'redfoxtail moon', corp: P }, { id: 3e6, name: 'Kilo Starling' }, { id: 4e6, name: 'The Kilo Starling' }]));
  assert.deepStrictEqual(g.map((x) => x.names), [['redfox moon', 'redfoxtail moon']]);
  assert.deepStrictEqual(g[0].why, { sameDay: false, sameCorp: true });
});

test('bio sign: one text of their own is a sign; an empty one, the game\'s own and a stray mark are not', () => {
  assert.strictEqual(M.bioKey("u'\\uc548\\ub155'"), '\uc548\ub155', 'the escaped form ESI sends');
  assert.strictEqual(M.bioKey('<font size="13">Fly  <b>SAFE</b></font> '), 'fly safe');
  assert.strictEqual(M.bioKey(''), ''); assert.strictEqual(M.bioKey(null), ''); assert.strictEqual(M.bioKey('.'), '');
  assert.strictEqual(M.bioKey("Soldiers who have graduated from the Imperial Academy represent the long and storied lineage of the Amarr Empire's military interests."), '', 'the game\'s text for a new character');
  assert.strictEqual(M.bioKey('제국 사관학교 출신 군인들은 아마르 제국군의 유서깊은 역사를 잇는 상징적인 존재입니다.'), '', 'in another client language');
});

test('alts one by one: only out on the main\'s days, bio, join; two reasons are likely, one is possible, a busy commander has no followers', () => {
  // main 1 is out on 30 of 60 days, always in systems with friend 9 of the same corp, who is out daily. 2 and 3 only
  // come with the main and never meet each other; 4 comes along on half of its days and is out as often without them
  const D = 864e5, t0 = Date.parse('2026-09-01T18:00:00Z'), kms = []; let id = 1;
  const km = (day, sys, who, h) => kms.push({ killmail_id: id++, killmail_time: new Date(t0 + day * D + (h || 0) * 60e3).toISOString(), solar_system_id: sys, zkb: {}, victim: { character_id: 70000 + id, corporation_id: 9, ship_type_id: 587 },
    attackers: who.map((c) => ({ character_id: c, corporation_id: 100 + c, ship_type_id: 600 + c, weapon_type_id: 700 + c, damage_done: 100 * c })) });
  for (let d = 0; d < 60; d++) {
    if (d % 2 === 0) { km(d, 30000001 + d % 5, [1, 9].concat(d % 4 === 0 ? [2] : [3], d % 8 === 0 ? [4] : [])); km(d, 30000001 + d % 5, [1, 9].concat(d % 4 === 0 ? [2] : [3]), 5); km(d, 30000050, [1], 200); }
    else { km(d, 30000020, [9]); if (d % 8 === 1) km(d, 30000030, [4]); }
  }
  const full = { 1: 0, 2: 0, 3: 0, 4: 0, 9: 0 }, names = { 1: 'Ab', 2: 'Cd', 3: 'Ef', 4: 'Gh', 9: 'Ij' };
  const alts = (o) => j(M.altsOf(M.report(kms, Object.assign({ names }, o)), 1)).map((x) => [x.id, x.level, x.why.join('+')]);
  assert.deepStrictEqual(alts({}), [], 'without the pages of both nothing is said about their days');
  assert.deepStrictEqual(alts({ full }), [[2, 'maybe', 'follow'], [3, 'maybe', 'follow']]);
  const bio = 'see you on the other side', T = 1609068720;
  assert.deepStrictEqual(alts({ full, owners: { 1: { bio, joins: [[98000009, T]] }, 2: { bio }, 3: { joins: [[98000009, T + 60]] }, 4: { joins: [[98000009, T + 540]] }, 9: { joins: [[98000009, T - 3300]] } } }),
    [[2, 'high', 'bio+follow'], [3, 'high', 'join+follow']], 'a corp founded that hour: only the one who joined in the same two minutes');
  // 2 keeps to the main's days but shares the portrait of 4, who is not in this set: that player's alt, not named here
  const face = { ph: '0000000000000000', bg: 'ab'.repeat(36) };
  assert.deepStrictEqual(alts({ full, owners: { 2: face, 4: face } }), [[3, 'maybe', 'follow']]);
  const rep = M.report(kms, { names, full }), out = j(M.altsOf(rep, 1))[0].out;
  assert.deepStrictEqual([out.days, out.both, out.main], [15, 15, false]);
  assert.strictEqual(j(M.altsOf(rep, 2))[0].out.main, true, 'seen from the alt the other one is the main');
  // 4's page only reaches back over days with the main: the time before it is not counted as "always together"
  const f = (x, since) => M.followOf(rep.on.get(1), rep.on.get(x), since);
  assert.ok(f(2, 0).ok && !f(4, 0).ok);
  assert.ok(!f(2, t0 / 1000 + 50 * 86400).ok, 'too few days left');
  assert.ok(!M.followOf(rep.on.get(9), rep.on.get(1), 0).ok, 'out nearly every day: everyone would follow them');
});

test('a gang that keeps to its organiser\'s days says little about one of them; a set of clients is one player', () => {
  // main 1 is out on 30 of 60 days; each follower only comes on days of the main, on every second one of them
  const D = 864e5, t0 = Date.parse('2026-09-01T18:00:00Z'), names = { 1: 'Ab', 2: 'Cd', 3: 'Ef', 4: 'Gh', 5: 'Ij', 6: 'Kl', 7: 'Mn' };
  const fights = (flw) => { let id = 1; const kms = []; for (let d = 0; d < 60; d += 2) {
    const km = (who, h, sys) => kms.push({ killmail_id: id++, killmail_time: new Date(t0 + d * D + h * 60e3).toISOString(), solar_system_id: sys, zkb: {}, victim: { character_id: 70000 + id, corporation_id: 9, ship_type_id: 587 },
      attackers: who.map((c) => ({ character_id: c, corporation_id: 100 + c, ship_type_id: 600 + c, weapon_type_id: 700 + c, damage_done: 100 * c })) });
    const come = flw.filter((c) => (d / 2 + c) % 2 === 0);
    km([1].concat(come), 0, 30000001 + d % 5); km([1].concat(come), 5, 30000001 + d % 5); km([1], 200, 30000050);
  } return kms; };
  const run = (flw, owners) => { const full = { 1: 0 }; flw.forEach((c) => { full[c] = 0; }); return M.report(fights(flw), { names, full, owners: owners || {} }); };
  const alts = (rep) => j(M.altsOf(rep, 1)).map((x) => [x.id, x.level, x.why.join('+')]);
  const pair = (rep, x) => rep.pairs.find((p) => p.a === 1 && p.b === x);
  assert.deepStrictEqual(alts(run([2])), [[2, 'maybe', 'follow']], 'alone it is a reason');
  const gang = run([2, 3, 4, 5, 6, 7]);
  assert.deepStrictEqual(alts(gang), [], 'six players on the same days: none of them is named for it');
  assert.ok(pair(gang, 2).gang >= 4 && pair(gang, 2).f.follow > 0 && pair(gang, 2).f.follow < pair(run([2]), 2).f.follow, 'worth less, not nothing');
  // the same six, five of them with one bio: one player beside the sixth
  const bio = 'see you on the other side', one = {}; [3, 4, 5, 6, 7].forEach((c) => { one[c] = { bio }; });
  assert.strictEqual(pair(run([2, 3, 4, 5, 6, 7], one), 2).gang, 1);
  // a gang member with a sign of the main's own hand stays the main's alt
  const T = 1609068720, own = { 1: { joins: [[98000009, T]] }, 2: { joins: [[98000009, T + 60]] } };
  assert.strictEqual(pair(run([2, 3, 4, 5, 6, 7], own), 2).f.joinSync > 0, true);
  assert.ok(alts(run([2, 3, 4, 5, 6, 7], own)).some((x) => x[0] === 2), 'the other reasons still count');
});

test('names that share their beginning or a whole word are a small sign; short or common ones and those already alike are not', () => {
  const yes = [['Coppercup', 'CopperPot Jane'], ['Lena Marwick', 'Oldest marwick'], ['Tarn Velloso', 'Velloso Q']];
  const no = [['Coppercup', 'Copse'], ['Bray Captain', 'Orlo the Captain'], ['Ann Lee', 'Lee Bo'], ['Rook 2024', 'Pawn 2024'], ['Wolf I', 'Wolf II'], ['Kilo Starling', 'The Kilo Starling']];
  yes.forEach(([a, b]) => assert.ok(M.nameKin(a, b) && M.nameKin(b, a), a + ' / ' + b));
  no.forEach(([a, b]) => assert.ok(!M.nameKin(a, b), a + ' / ' + b));
  assert.strictEqual(M.signsOf(null, null, 'Coppercup', 'CopperPot Jane'), 1);
});

test('in and out together in one ship, and the same fit lost side by side; friends on half of the days and doctrine fleets are not', () => {
  const D = 86400, T = Date.parse('2026-09-01T18:00:00Z') / 1000, row = (k, t, o) => Object.assign({ k, t, s: 30000001, ship: 600, n: 5, na: 5, loss: false }, o);
  const days = (n, f) => [].concat(...Array.from({ length: n }, (_, d) => f(d)));
  const main = days(12, (d) => [row(d * 10, T + d * D), row(d * 10 + 1, T + d * D + 7200)]);
  const twin = days(12, (d) => [row(d * 10, T + d * D + 60), row(d * 10 + 1, T + d * D + 7100)]);
  assert.ok(M.syncOf(main, twin, 0).ok);
  assert.ok(!M.syncOf(main, twin.map((r) => Object.assign({}, r, { ship: 601 })), 0).ok, 'each in a ship of their own');
  assert.ok(!M.syncOf(main, twin.map((r) => r.k % 10 ? Object.assign({}, r, { t: r.t - 3600 }) : r), 0).ok, 'leaves an hour earlier');
  const alone = (h) => days(12, (d) => [row(500 + d * 10 + h, T + (d + 20) * D)]);
  assert.ok(!M.syncOf(main.concat(alone(1)), twin.concat(alone(2).map((r) => Object.assign(r, { t: r.t + 20 * D }))), 0).ok, 'half of the days without each other');
  const fit = (x) => Array.from({ length: 12 }, (_, i) => ({ flag: 11 + i, item_type_id: i === 11 && x ? x : 2000 + i })).concat([{ flag: 5, item_type_id: x || 1 }]);
  const lost = (n, o, x) => days(n, (d) => [row(900 + d * 10 + (o.who || 0), T + d * D + (o.who || 0) * 300, Object.assign({ loss: true, items: fit(x) }, o))]);
  assert.ok(M.twinOf(lost(3, {}), lost(3, { who: 1 }, 77)).ok, 'one module of twelve may differ, the cargo does not count');
  assert.ok(!M.twinOf(lost(1, {}), lost(1, { who: 1 })).ok, 'one day is chance');
  assert.ok(!M.twinOf(lost(3, { na: 60 }), lost(3, { who: 1, na: 60 })).ok, 'a big fleet has one fit for all');
  assert.ok(!M.twinOf(lost(3, {}), lost(3, { who: 1, ship: 601 })).ok);
  assert.ok(!M.twinOf(lost(3, {}), lost(3, { who: 1, items: fit().map((i) => ({ flag: i.flag, item_type_id: i.item_type_id + 100 })) })).ok, 'another fit');
});

test('a like name alone is possible after five days together, unless they were ever in two places at once; a possible one brings its own set', () => {
  // 1 is out every day; 2 has a name of the same family, 3 only knows 2 (made in the same minutes, joined with them), 4 has nothing
  const kms = []; let id = 1;
  const km = (d, h, sys, who) => kms.push({ killmail_id: id++, killmail_time: new Date(Date.parse('2026-09-01T18:00:00Z') + d * 864e5 + h * 60e3).toISOString(), solar_system_id: sys, zkb: {}, victim: { character_id: 70000 + id, ship_type_id: 587 },
    attackers: who.map((c) => ({ character_id: c, corporation_id: 100 + c, ship_type_id: 600 + c, weapon_type_id: 700 + c, damage_done: 100 * c })) });
  for (let d = 0; d < 30; d++) { km(d, 0, 30000001 + d % 5, [1, 8, 9].concat(d % 4 === 0 ? [2, 3, 4] : [])); km(d, 40, 30000050, [1, 9]); if (d % 4 === 1) km(d, 300, 30000070, [2, 3, 5]); }
  const T = 1609068720, names = { 1: 'Coppercup', 2: 'CopperPot Jane', 3: 'Nobody Else', 4: 'Quite Unlike', 8: 'Hanger On', 9: 'Best Friend' }, owners = { 2: { born: T, joins: [[98000009, T + 9e5]] }, 3: { born: T + 60, joins: [[98000009, T + 9e5]] } };
  const alts = (o) => j(M.altsOf(M.report(kms, Object.assign({ names, owners }, o)), 1)).map((x) => [x.id, x.level, x.why.join('+'), x.via || 0]);
  assert.deepStrictEqual(alts({}), [[2, 'maybe', 'kin', 0], [3, 'maybe', 'via', 2]]);
  assert.deepStrictEqual(alts({ owners: {} }), [[2, 'maybe', 'kin', 0]]);
  assert.deepStrictEqual(alts({ owners: { 1: { joins: [[98000009, T + 9e5]] }, 2: owners[2] } }), [[2, 'high', 'join+kin', 0]], 'with a sign of one owner it is likely');
  assert.deepStrictEqual(alts({ owners: {}, names: { 1: 'Coppercup', 2: 'Jane' } }), []);
  km(13, 1, 30000090, [2, 5]); km(13, 0, 30000080, [1, 9]); km(13, 1, 30000090, [2, 5]);
  assert.deepStrictEqual(alts({ owners: {} }), [], 'both doing damage in two systems within the same minutes');
});

test('who changes ships together with a multibox set is its owner\'s too; friends with their own ships and a doctrine fleet are not', () => {
  // four clients made alike fly one hull a day; 20 flies that very hull with them, friends 31 to 34 bring their own
  const SET = [11, 12, 13, 14], names = { 11: 'Boxer 1', 12: 'Boxer 2', 13: 'Boxer 3', 14: 'Boxer 4', 20: 'Someone', 21: 'Other Half', 31: 'Ann', 32: 'Bert', 33: 'Cid', 34: 'Dee' }, full = {};
  Object.keys(names).forEach((x) => { full[x] = 0; });
  const run = (o) => {
    const kms = []; let id = 1;
    const km = (d, who, h) => kms.push({ killmail_id: id++, killmail_time: new Date(Date.parse('2026-10-01T18:00:00Z') + d * 864e5 + (h || 0) * 36e5).toISOString(), solar_system_id: 31000001 + d % 4, victim: { character_id: 900 + id, ship_type_id: 587 },
      attackers: who.map(([c, ship]) => ({ character_id: c, corporation_id: 100 + c, ship_type_id: ship, weapon_type_id: ship, damage_done: 50 + c })) });
    for (let d = 0; d < 8; d++) {
      const hull = 700 + d % (o.hulls || 4), friends = [31, 32, 33, 34].map((c) => [c, o.doctrine ? hull : c]);
      km(d, SET.map((c) => [c, hull]).concat([[20, o.own ? 20 : hull]], friends)); for (let h = 1; h < 5; h++) km(d, SET.map((c) => [c, hull]), h);   // mostly out by themselves, so the pair score does not tie 20 to them
      if (o.away) km(d + 20, [[20, 20]]), km(d + 40, [[20, 20]]);
    }
    return M.report(kms, { names, full: o.full || full, owners: o.owners });
  };
  const found = (rep, id) => j(M.altsOf(rep, id)).filter((x) => x.why.includes('box')).map((x) => [x.id, x.level]);
  const all = run({});
  assert.deepStrictEqual(j(all.box).map((b) => [b.id, b.hulls, b.sure]), [[20, 4, true]], 'four hulls together, no friend');
  assert.deepStrictEqual(found(all, 20), SET.map((x) => [x, 'high']), 'from their other character: the whole set');
  assert.deepStrictEqual(found(all, 11), [[20, 'high']], 'and from the set: the other character');
  assert.deepStrictEqual(j(run({ hulls: 2 }).box).map((b) => [b.id, b.sure]), [[20, false]], 'two hulls only: possible, not likely');
  assert.deepStrictEqual(found(run({ hulls: 2 }), 11), [[20, 'maybe']]);
  assert.strictEqual(run({ hulls: 1 }).box.length, 0, 'one hull says nothing');
  assert.strictEqual(run({ own: 1 }).box.length, 0, 'a friend in a ship of their own');
  assert.strictEqual(run({ doctrine: 1 }).box.length, 0, 'everybody in that hull');
  assert.strictEqual(run({ away: 1 }).box.length, 0, 'out on many days without the set');
  assert.strictEqual(run({ full: { 11: 0 } }).box.length, 0, 'their own page was not read: how often they are out alone is not known');
});

test('joining corporations together on two dates is enough, once is not, and one evening counts once', () => {
  const kms = [], T = 1609068720, D = 86400;
  for (let i = 0; i < 4; i++) kms.push({ killmail_id: i + 1, killmail_time: '2026-11-0' + (i + 1) + 'T18:00:00Z', solar_system_id: 1 + i, victim: { character_id: 50 + i }, attackers: [1, 2].map((c) => ({ character_id: c, ship_type_id: 600 + c, corporation_id: 100 + c })) });
  const alts = (a, b) => j(M.altsOf(M.report(kms, { names: { 1: 'Ab', 2: 'Cd' }, owners: { 1: { joins: a }, 2: { joins: b } } }), 1)).map((x) => [x.level, x.why.join('+'), x.one || 0]);
  const one = [98000001, T], two = [98000002, T + 300 * D], back = [98000001, T + 600 * D], soon = [98000002, T + D];
  const late = (l) => l.map((x) => [x[0], x[1] + 40]);
  assert.deepStrictEqual(alts([one], late([one])), [['maybe', 'join', 0]]);
  assert.deepStrictEqual(alts([one, two], late([one, two])), [['high', 'joins', 1]]);
  assert.deepStrictEqual(alts([one, back], late([one, back])), [['high', 'joins', 1]], 'the same corporation again, two years later');
  assert.deepStrictEqual(alts([one, soon], late([one, soon])), [['maybe', 'join', 0]], 'a move by way of another corporation within days is one move');
  assert.strictEqual(M.joinTimes([[1000001, T], two], [[1000001, T], two]), 1, 'NPC corporations do not count');
  // pilots who change corporations every month: two meetings among twenty joins are chance or friends, four are not
  const hop = (off, meet) => Array.from({ length: 20 }, (_, i) => (i % Math.round(20 / meet) === 0 ? [98100000 + i, T + i * 30 * D + off] : [98200000 + i + off * 100, T + i * 30 * D + off * 200]));
  assert.strictEqual(M.joinTimes(hop(0, 2), hop(40, 2)), 1);
  assert.strictEqual(M.joinTimes(hop(0, 4), hop(40, 4)), 4);
  // what one of them did before the other was made is left out of the count
  assert.strictEqual(M.joinTimes(hop(0, 1).slice(1).map((x) => [x[0], x[1] - 900 * D]).concat([one, two]), [[1000001, T], one, two]), 2);
});

test('one portrait needs the same background when the shapes only look alike', () => {
  const bg = 'ab'.repeat(36), far = '10'.repeat(36), on = { full: {} };
  const pair = (a, b) => { const kms = []; for (let i = 0; i < 4; i++) kms.push({ killmail_id: i + 1, killmail_time: '2026-11-0' + (i + 1) + 'T18:00:00Z', solar_system_id: 1, victim: { character_id: 50 + i }, attackers: [1, 2].map((c) => ({ character_id: c })) });
    return M.build(kms, Object.assign({ owners: { 1: a, 2: b } }, on)).pairs[0].f.portrait > 0; };
  assert.ok(pair({ ph: '0000000000000000', bg }, { ph: '000000000000001f', bg: far }), '5 bits: the same picture');
  assert.ok(pair({ ph: '0000000000000000', bg }, { ph: '00000000000000ff', bg }), '8 bits, one background');
  assert.ok(!pair({ ph: '0000000000000000', bg }, { ph: '00000000000000ff', bg: far }), '8 bits, another background');
});

test('rules only: no character names or id lists in the module, and it ships with the analysis', () => {
  const src = read('app/opmbx.js');
  assert.ok(!/\b9\d{7}\b|\b21\d{8}\b/.test(src.replace(/NEW_ID = 2100000000/, '')), 'no character ids');
  assert.ok(!/names\s*=\s*\{\s*\d/.test(src), 'no stored names');
  assert.ok(webFiles().includes('app/opmbx.js'), 'on the desktop list');
  assert.match(read('.github/workflows/build.yml'), /- 'app\/opmbx\.js'/);
  assert.match(read('.github/workflows/pages.yml'), /'app\/opmbx\.js'/, 'lazy content tag on the web');
  assert.match(read('app/map.js'), /loadScript\('app\/opmbx\.js'\)/);
});

test('characters a pilot links as main or alt in the bio, and only those', () => {
  const l = (id, n = 'Some Pilot') => `<a href="showinfo:1377//${id}">${n}</a>`, is = (s) => M.saidIn(s, 1).map((x) => x.id + (x.as ? ':' + x.as : ''));
  assert.deepEqual(is('Main: ' + l(5)), ['5:main']);
  assert.deepEqual(is('<b>Alt of </b>' + l(5) + '<br>o7'), ['5:main']);
  assert.deepEqual(is(l(5) + "'s alt"), ['5:main']);
  assert.deepEqual(is('Alts: ' + l(5) + ' ' + l(6) + ', ' + l(7)), ['5:alt', '6:alt', '7:alt']);
  assert.deepEqual(is(l(5) + ' alt'), ['5'], 'whose alt is not said');
  assert.deepEqual(is('Old main / alt: ' + l(5)), ['5']);
  assert.deepEqual(is('\ubcf8\uce90: ' + l(5) + '<br>\ubd80\uce90: ' + l(6)), ['5:main', '6:alt']);
  assert.deepEqual(is('Main: ' + l(1)), [], 'a link to oneself');
  // denied, quoted, pasted from a chat, told about others, or no word on it at all
  for (const s of ['NOT a ' + l(5) + ' alt', 'Not ' + l(5) + ' ALT', '[12:01:02] ' + l(5) + ' > nice alt', l(5) + ' &gt; you need a second alt',
    '"my main" ' + l(5), 'Ever met an alt of you? ' + l(5), 'RIP ' + l(5), 'Main FC of my corp is ' + l(5), l(5) + ' fly safe',
    'Main: <a href="showinfo:2//98000001">Some Corp</a>', 'This long story about how my main once met somebody at a gate in the middle of the night ' + l(5)])
    assert.deepEqual(is(s), [], s);
  assert.deepEqual(M.saidIn("u'Main: " + l(5) + "'", 1).map((x) => x.id), [5], 'the other way ESI sends a bio');
  assert.deepEqual(M.linkedIn('Friends ' + l(5) + '<br>' + l(6) + l(5) + l(1) + '<a href="showinfo:2//98">Corp</a>', 1), [5, 6], 'every linked character once, no corporation, not the pilot');
});
test('one person by what the characters write, both ways and through each other', () => {
  const own = { 1: {}, 2: { said: [{ id: 1, as: 'main' }] }, 3: { said: [{ id: 2, as: '' }] }, 9: { said: [{ id: 8, as: 'main' }] } };
  assert.deepEqual(M.saidOf(1, [], own), { ids: [2, 3], main: 1 });
  assert.deepEqual(M.saidOf(3, [], own), { ids: [2, 1], main: 1 });
  assert.deepEqual(M.saidOf(9, [], own), { ids: [8], main: 8 });
  assert.deepEqual(M.saidOf(1, [], { 1: { said: [{ id: 2, as: 'main' }] }, 2: { said: [{ id: 1, as: 'main' }] } }), { ids: [2], main: 0 }, 'each calls the other one the main');
  assert.deepEqual(M.saidOf(4, [], {}), { ids: [], main: 0 });
});
test('neighbouring ids: only where ids were counted up, and what the join dates of two corporation mates say', () => {
  const l = j(M.nearIds(2123400000));
  assert.deepEqual([l.length, l[0], l[240]], [241, 2123399880, 2123400120]);
  assert.strictEqual(M.nearIds(95000000).length, 241);
  for (const id of [1000, 500000000, 1999999999, 97999999, 90000001, 2100000001, 0, undefined]) assert.strictEqual(M.nearIds(id).length, 0, 'no neighbours: ' + id);
  const D = 86400, T = 1.7e9, a = [[1000167, T], [98000001, T + 100], [98000002, T + 90 * D]];
  assert.strictEqual(M.nearSign(a, [[98000001, T + 160]]), 'join');
  assert.strictEqual(M.nearSign(a, [[98000001, T + 160], [98000002, T + 90 * D + 60]]), 'joins');
  assert.strictEqual(M.nearSign(a, [[98000001, T + 5 * 3600]]), 'day');
  assert.strictEqual(M.nearSign(a, [[98000001, T + 3 * D]]), '');
  assert.strictEqual(M.nearSign(a, [[1000167, T]]), '', 'the corporation of new characters says nothing');
  assert.strictEqual(M.nearSign([], null), '');
});

test('name, owner and final passes share one meeting index and rescore only changed pilots', () => {
  const c = { builds: 0, scores: 0 };
  c.self = c;
  vm.runInNewContext(read('app/opmbx.js')
    .replace('var byKm = new Map();', 'builds++; var byKm = new Map();')
    .replace('var A = on.get(p.a)', 'scores++; var A = on.get(p.a)'), c);
  const kms = synth(), opts = { analysis: {}, full: { 1001: 0, 1002: 0 } };
  const fresh = () => ({ ...opts, analysis: undefined });
  assert.deepStrictEqual(j(c.WCMbx.pairChars(kms, opts)), j(M.pairChars(kms.slice(), fresh())));
  const first = c.scores;
  opts.lossOnly = [1001, 1002].map((id, i) => ({ ...kms[i], killmail_id: 90000 + i, victim: { character_id: id } }));
  opts.names = { 1001: 'Pilot One' };
  opts.owners = { 1001: { born: 100 } };
  const check = () => {
    const rep = c.WCMbx.report(kms, opts), expected = M.report(kms.slice(), fresh());
    assert.deepStrictEqual(j([rep, ...rep.on]), j([expected, ...expected.on]));
    return rep.pairs;
  };
  const pairs = check();
  const touching = ids => pairs.filter(p => ids.includes(p.a) || ids.includes(p.b)).length;
  opts.names[1002] = 'Pilot Two';
  opts.owners[1002] = { born: 102 };
  check();
  assert.equal(c.builds, 1);
  assert.equal(first, pairs.length);
  assert.equal(c.scores, first + touching([1001, 1002]) + touching([1002]));
});

test('what is learned about the others in a gang reaches a pair that was worked out before', () => {
  const D = 864e5, t0 = Date.parse('2026-09-01T18:00:00Z'), names = { 1: 'Ab', 2: 'Cd', 3: 'Ef', 4: 'Gh', 5: 'Ij', 6: 'Kl', 7: 'Mn' }, full = {}, kms = [], flw = [2, 3, 4, 5, 6, 7];
  for (let i = 1; i < 8; i++) full[i] = 0;
  let id = 1;
  for (let d = 0; d < 60; d += 2) for (const [who, h, sys] of [[[1].concat(flw.filter((c) => (d / 2 + c) % 2 === 0)), 0, 30000001 + d % 5], [[1].concat(flw.filter((c) => (d / 2 + c) % 2 === 0)), 5, 30000001 + d % 5], [[1], 200, 30000050]]) {
    kms.push({ killmail_id: id++, killmail_time: new Date(t0 + d * D + h * 60e3).toISOString(), solar_system_id: sys, zkb: {}, victim: { character_id: 70000 + id, corporation_id: 9, ship_type_id: 587 },
      attackers: who.map((c) => ({ character_id: c, corporation_id: 100 + c, ship_type_id: 600 + c, weapon_type_id: 700 + c, damage_done: 100 * c })) });
  }
  const analysis = {}, owners = {}, of = (cache) => { const p = M.report(kms, { names, full, owners, analysis: cache }).pairs.find((x) => x.a === 1 && x.b === 2); return [p.gang, p.weak, p.score]; };
  const before = of(analysis);
  for (const c of [3, 4, 5, 6, 7]) owners[c] = { bio: 'see you on the other side' };
  const after = of(analysis);
  assert.notDeepEqual(after, before); assert.deepEqual(after, of());
});
