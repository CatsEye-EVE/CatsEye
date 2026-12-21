// combat context in the pilot analysis (app/opcombat.js, the duet step and sections of app/opintel.js, data/combat.js):
// capital use, fits of the pilot's own losses, the group's drops, doctrines and wormhole residents
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');

function load(files) {
  const ctx = { console };
  ctx.globalThis = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  files.forEach((f) => vm.runInContext(read(f), ctx, { filename: f }));
  return ctx;
}
const j = (x) => JSON.parse(JSON.stringify(x));
// ship and item groups: Revelation (dread 485), Naglfar (485), Rifter (frigate 25), Amarr Shuttle (31), Capsule (29),
// Warp Scrambler II (52), Covert Ops Cloaking Device II (330), Covert Cynosural Field Generator I (658), 200mm AutoCannon II (55)
const GROUP = { 19720: 485, 19722: 485, 587: 25, 11134: 31, 670: 29, 448: 52, 11578: 330, 28646: 658, 2889: 55 };
const types = { group: (ty) => GROUP[ty] || 0, cat: (ty) => (GROUP[ty] === 25 || GROUP[ty] === 485 || GROUP[ty] === 31 ? 6 : GROUP[ty] ? 7 : 0) };
const km = (id, t, sys, victim, attackers) => ({ killmail_id: id, killmail_time: t, solar_system_id: sys, victim, attackers });

test('capital profile: hulls with their fight counts, dates with the year, holes of the last 180 days', () => {
  const C = load(['app/opcombat.js']).WCCombat;
  const kms = [
    km(1, '2026-12-10T10:00:00Z', 31000005, { character_id: 9, ship_type_id: 587 }, [{ character_id: 1, ship_type_id: 19720 }]),
    km(2, '2026-12-10T10:20:00Z', 31000005, { character_id: 8, ship_type_id: 587 }, [{ character_id: 1, ship_type_id: 19720 }]),   // same fight
    km(3, '2026-12-12T10:00:00Z', 30000142, { character_id: 1, ship_type_id: 19722 }, [{ character_id: 7, ship_type_id: 587 }]),
    km(4, '2026-01-02T10:00:00Z', 31000077, { character_id: 6, ship_type_id: 587 }, [{ character_id: 1, ship_type_id: 19720 }])     // old hole
  ];
  const p = j(C.capitalProfile(kms, 1, types, Date.parse('2026-12-21') / 1000));
  assert.ok(p.capital && p.mainKind === 'dread' && p.score100 > 0 && p.score100 <= 100);
  assert.strictEqual(p.last, '2026-12-12');
  assert.deepStrictEqual(p.hulls.map((h) => [h.type, h.n]).sort((a, b) => b[1] - a[1]), [[19720, 2], [19722, 1]], 'one count per hull per system-hour');
  assert.strictEqual(p.losses, 1);
  assert.deepStrictEqual(p.holes.map((h) => h[0]), [31000005], 'a hole used a year ago is left out');
});

test('fits skip pods, shuttles and rookie ships, and read the threat modules', () => {
  const C = load(['app/opcombat.js']).WCCombat;
  const items = [{ flag: 27, item_type_id: 2889 }, { flag: 28, item_type_id: 11578 }, { flag: 29, item_type_id: 28646 }, { flag: 19, item_type_id: 448 }];
  const kms = [
    km(1, '2026-12-01T10:00:00Z', 30000142, { character_id: 1, ship_type_id: 587, items }, []),
    km(2, '2026-12-02T10:00:00Z', 30000142, { character_id: 1, ship_type_id: 587, items }, []),
    km(3, '2026-12-03T10:00:00Z', 30000142, { character_id: 1, ship_type_id: 11134, items: [] }, []),
    km(4, '2026-12-04T10:00:00Z', 30000142, { character_id: 1, ship_type_id: 11134, items: [] }, [])
  ];
  const f = j(C.pilotFits(kms, 1, types));
  assert.strictEqual(f.losses, 2, 'the shuttles are not counted');
  assert.deepStrictEqual(f.fits.map((x) => x.hull), [587]);
  assert.strictEqual(f.fits[0].latest.id, 2);
  for (const k of ['scram', 'covertCloak', 'cyno']) assert.strictEqual(f.flags[k], 1, k);
});

test('the pack holds group summaries only, and the sections show tickers, years and scores out of 100', async () => {
  const src = read('data/combat.js');
  const ctx = load(['data/combat.js']);
  const P = ctx.WC_COMBAT;
  assert.ok(P.v >= 2 && P.doctrines.length && P.drops.length && P.items);
  assert.ok(!/character_id|characterID|"chars"|"pilots":\[/.test(src), 'no character data');
  // relations and battles: group pairs only (owner's choice on 2026-12-21: group level in the app)
  const gk = /^[ac]\d+$/;
  assert.ok(P.relations.length && P.relations.every((x) => gk.test(x[0]) && gk.test(x[1]) && x.length === 13), 'relations are group pairs');
  assert.ok(P.battles.length && P.battles.every((x) => gk.test(x[0]) && gk.test(x[1]) && x.length === 12), 'battles are group pairs');
  assert.ok(Object.keys(P.groups).every((g) => gk.test(g)), 'only groups are named');
  // the report: run the duet step on a small report and draw it
  const c2 = load(['app/i18n.js', 'app/opcombat.js', 'app/opintel.js']);
  c2.WC_COMBAT = { made: '2026-12-21T00:00:00Z', items: { 448: [52, 7], 2889: [55, 7], 11578: [330, 7], 28646: [658, 7] }, groups: { a100: ['Test Alliance', 'TEST', ''] },
    drops: [{ g: 'a100', base: 30000142, conf: 'medium', range: 8, drops30: 12, classes: { dread: 5, blops: 2 }, last: '2026-12-20' }],
    doctrines: [{ id: 'd1', g: 'a100', main: 587, fleets: 9, last: '2026-12-19', pilots: 14, hulls: { 587: 0.8 }, fit: { tank: 'armor', weapon: 2889, rangeKm: 12 }, counter: ['armorHole'] }],
    wormholes: { holes: { 31000005: { cls: 'C5', residents: [['a100', 2, 6, '2026-12-18']] } } }, counterText: { armorHole: { ko: '장갑 탱킹', en: 'Armor tank' } },
    relInfo: { from: '2026-06-01' }, battleInfo: { from: '2026-06-01' },
    relations: [['a100', 'a200', 'f', 'e', 'f', 40, 1, 3, 0, 90, 5, 6, 1], ['a300', 'a100', 'e', 'e', 'e', 0, 12, 0, 4, 2, 50, 0, 9]],
    battles: [['a300', 'a100', 7, 5, 1, 1, 900e9, 100e9, 50, 10, '2026-12-18', [500e9, 30000142, '2026-11-02T19:10']]] };
  c2.WC_COMBAT.groups.a200 = ['Blue Friends', 'BLUE', '']; c2.WC_COMBAT.groups.a300 = ['Red Enemy', 'RED', ''];
  const O = c2.WCOpIntel, TX = c2.WCText;
  const t = function (k) { const row = TX[k]; const s = row ? row[0] : k; const a = arguments; return String(s).replace(/\{(\d)\}/g, (_, n) => (a[+n + 1] == null ? '' : a[+n + 1])); };
  const ships = { rows: { 587: 1, 19720: 1 }, group: (ty) => GROUP[ty] || 0, name: (ty) => ({ 587: '리프터', 19720: '레벨레이션' })[ty] || '', groupName: (g) => ({ 485: '드레드노트', 898: '블랙옵스' })[g] || '' };
  const kms = [km(1, '2026-12-10T10:00:00Z', 31000005, { character_id: 9, corporation_id: 9, ship_type_id: 587 }, [{ character_id: 1, corporation_id: 10, alliance_id: 100, ship_type_id: 19720 }])];
  const r = O.analyze('character', 1, { info: { name: 'Pilot', corporationID: 10, allianceID: 100 } }, kms, Date.parse('2026-12-21'), ships, 540);
  const c = { t, lang: () => 'ko', nameLang: () => 'ko', num: String, esiPost: () => Promise.resolve([{ id: 10, name: 'Test Corp' }, { id: 100, name: 'Test Alliance' }]), esiGet: () => Promise.resolve({ ticker: 'TC' }), loadScript: () => Promise.resolve() };
  await O.deepen(c, r, kms, {}, ships);
  assert.ok(r.duet && r.duet.cap.capital && r.duet.drop && r.duet.docs.length === 1);
  const html = O.render(r, Object.assign({ ago: () => '', sysLink: () => '' }, c));
  assert.ok(html.includes('[TEST] Test Alliance'), 'the group with its ticker');
  assert.ok(/캐피탈 \d+\/100/.test(html), 'the capital score out of 100');
  assert.ok(html.includes('2026-12-20') && html.includes('2026-12-10'), 'dates carry the year');
  assert.ok(html.includes('opi-s-cap') && html.includes('opi-s-group') && html.includes('opi-s-holes'));
  assert.ok(html.includes('opi-s-rel') && html.includes('[BLUE] Blue Friends') && html.includes('[RED] Red Enemy'), 'friends and enemies with tickers');
  assert.ok(html.includes('그 전 4주: 적'), 'a change from the 4 weeks before is shown');
  assert.ok(html.includes('교전 7회 · 1승 5패 1무 · ISK 효율 10% · 마지막 2026-12-18'), 'the fight record is seen from the pilot\'s group');
  assert.ok(html.includes('가장 큰 교전 2026-11-02'), 'the biggest fight with its year');
  assert.ok(!/이빅션|먼저 잡/.test(html), 'facts only');
});

test('contribution, sorties and the next sortie', () => {
  const C = load(['app/opcombat.js']).WCCombat;
  // a solo kill counts in full; a small tag in a 200-pilot fight counts little
  assert.strictEqual(C.contrib(1, 1, true), 1);
  assert.ok(C.contrib(200, 0.002, false) < 0.05, 'a blob tag counts little');
  assert.ok(C.contrib(5, 0.3, false) > 0.9, 'a real part in a small fight counts almost in full');
  const att = (c, ty, dmg, fb) => ({ character_id: c, ship_type_id: ty, damage_done: dmg, final_blow: !!fb });
  const blob = []; for (let i = 0; i < 199; i++) blob.push(att(100 + i, 587, 100));
  const kms = [
    // one sortie: two kills an hour apart in a Rifter, then the Rifter is lost
    km(1, '2026-12-01T10:00:00Z', 30000142, { character_id: 9, ship_type_id: 587, damage_taken: 100 }, [att(1, 587, 100, 1)]),
    km(2, '2026-12-01T11:00:00Z', 30000142, { character_id: 8, ship_type_id: 587, damage_taken: 100 }, [att(1, 587, 100, 1)]),
    km(3, '2026-12-01T11:30:00Z', 30000142, { character_id: 1, ship_type_id: 587, damage_taken: 100 }, [att(9, 587, 100, 1)]),
    // a new sortie in the same hull after the loss; a shuttle loss is no sortie
    km(4, '2026-12-01T12:00:00Z', 30000142, { character_id: 7, ship_type_id: 587, damage_taken: 20000 }, [att(1, 587, 40)].concat(blob)),
    km(5, '2026-12-02T12:00:00Z', 30000142, { character_id: 1, ship_type_id: 11134, damage_taken: 10 }, [att(9, 587, 10, 1)])
  ];
  const recs = C.records(kms, 1, types), S = C.sorties(recs);
  assert.strictEqual(recs.length, 4, 'the shuttle loss is left out');
  assert.strictEqual(S.length, 2, 'two sorties: the loss ends the first');
  assert.deepStrictEqual(j(S.map((s) => [s.kills, s.loss])), [[2, 1], [1, 0]]);
  assert.ok(recs[3].w < 0.05, 'the blob kill counts little');
  const H = C.sortieHulls(S);
  assert.deepStrictEqual(j(H.map((x) => [x.hull, x.sorties, x.kills])), [[587, 2, 3]]);
  // next sortie: only the pilot's own candidates, a top pick with the calibrated chance
  const many = []; for (let d = 1; d <= 12; d++) many.push(km(100 + d, `2026-11-${String(d).padStart(2, '0')}T20:00:00Z`, 30000142, { character_id: 50 + d, ship_type_id: 587, damage_taken: 1 }, [att(1, d % 3 ? 587 : 19720, 1, 1)]));
  const model = { mu: new Array(10).fill(0), sd: new Array(10).fill(1), b: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0], calib: [[0, 0.1], [0.4, 0.3], [0.8, 0.5]] };
  const x = C.nextSortie(C.records(many, 1, types), Date.parse('2026-12-01') / 1000, model, (s) => String(s.hull));
  assert.strictEqual(x.top[0].key, '587', 'the hull with most sorties first');
  assert.ok(x.chance === 0.3 || x.chance === 0.1);
});

test('role from a lost fit and role shares over sorties', () => {
  const C = load(['app/opcombat.js']).WCCombat;
  // groups: Rifter 25 (frigate), Warp Scrambler 52 (448), 200mm AutoCannon 55 (2889), Covert Cyno 658 (28646)
  const it = (flag, ty) => ({ flag, item_type_id: ty });
  assert.strictEqual(C.fitRole([it(27, 2889), it(19, 448)], 25, types), 'tackle', 'a point on a frigate');
  assert.strictEqual(C.fitRole([it(27, 2889), it(28, 28646)], 25, types), 'cyno');
  assert.strictEqual(C.fitRole([it(27, 2889)], 25, types), 'dps');
  assert.strictEqual(C.fitRole([], 25, types), null, 'no fit, no answer');
  const model = { roles: ['dps', 'tackle', 'cyno'], hull: { 587: [0.6, 0.3, 0.1] }, group: {} };
  const S = [{ hull: 587 }, { hull: 587 }];
  const a = j(C.pilotRoles([], 1, S, types, model));
  assert.deepStrictEqual(a.shares.map((x) => x.role), ['dps', 'tackle', 'cyno'], 'the hull model when the pilot never lost the hull');
  const loss = km(9, '2026-12-01T10:00:00Z', 30000142, { character_id: 1, ship_type_id: 587, items: [it(27, 2889), it(28, 28646)] }, []);
  const b = j(C.pilotRoles([loss], 1, S, types, model));
  assert.deepStrictEqual([b.shares[0].role, b.ownFit], ['cyno', 2], 'the pilot\'s own fit wins');
});
