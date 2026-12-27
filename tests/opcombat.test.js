// combat context in the pilot analysis (app/opcombat.js, the duet step and sections of app/opintel.js, data/combat.js):
// capital use, fits of the pilot's own losses, the group's drops, doctrines and wormhole residents
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');

function load(files) {
  const ctx = { console, setTimeout };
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

const deqs = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b);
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
    doctrines: [{ id: 'd1', g: 'a100', main: 587, fleets: 9, last: '2026-12-19', pilots: 14, hulls: { 587: 0.2, 19720: 0.6 }, fit: { tank: 'armor', weapon: 2889, rangeKm: 12 } }],
    wormholes: { holes: { 31000005: { cls: 'C5', residents: [['a100', 2, 6, '2026-12-18']] } } },
    relInfo: { from: '2026-06-01' }, battleInfo: { from: '2026-06-01' },
    relations: [['a100', 'a200', 'f', 'e', 'f', 40, 1, 3, 0, 90, 5, 6, 1], ['a300', 'a100', 'e', 'e', 'e', 0, 12, 0, 4, 2, 50, 0, 9],
      ['a100', 'a400', 'e', 'e', 'e', 189, 20, 4, 3, 400, 40, 9, 6]],
    battles: [['a300', 'a100', 7, 5, 1, 1, 900e9, 100e9, 50, 10, '2026-12-18', [500e9, 30000142, '2026-11-02T19:10']]] };
  c2.WC_COMBAT.groups.a200 = ['Blue Friends', 'BLUE', '']; c2.WC_COMBAT.groups.a300 = ['Red Enemy', 'RED', ''];
  const O = c2.WCOpIntel, TX = c2.WCText;
  const t = function (k) { const row = TX[k]; const s = row ? row[0] : k; const a = arguments; return String(s).replace(/\{(\d)\}/g, (_, n) => (a[+n + 1] == null ? '' : a[+n + 1])); };
  const ships = { rows: { 587: 1, 19720: 1 }, group: (ty) => GROUP[ty] || 0, name: (ty) => ({ 587: '리프터', 19720: '레벨레이션' })[ty] || '', groupName: (g) => ({ 485: '드레드노트', 898: '블랙옵스' })[g] || '' };
  const kms = [km(1, '2026-12-10T10:00:00Z', 31000005, { character_id: 9, corporation_id: 9, ship_type_id: 587 }, [{ character_id: 1, corporation_id: 10, alliance_id: 100, ship_type_id: 19720 }])];
  const r = O.analyze('character', 1, { info: { name: 'Pilot', corporationID: 10, allianceID: 100 } }, kms, Date.parse('2026-12-21'), ships);
  const asked = [];
  const c = { t, lang: () => 'ko', nameLang: () => 'ko', num: String, esiPost: (_, l) => (asked.push(l), Promise.resolve([{ id: 10, name: 'Test Corp' }, { id: 100, name: 'Test Alliance' }])), esiGet: () => Promise.resolve({ ticker: 'TC' }), loadScript: () => Promise.resolve() };
  await O.deepen(c, r, kms, {}, ships);
  asked.forEach((l) => assert.strictEqual(new Set(l).size, l.length, 'no id twice in one name request (ESI refuses the whole list)'));
  Object.assign(r.names, { 587: '리프터', 19720: '레벨레이션' });   // the ship table is not loaded here
  assert.ok(r.duet && r.duet.cap.capital && r.duet.drop && r.duet.docs.length === 1);
  const html = O.render(r, Object.assign({ ago: () => '', sysLink: () => '' }, c));
  assert.ok(html.includes('[TEST] Test Alliance'), 'the group with its ticker');
  assert.ok(/캐피탈 \d+\/100/.test(html), 'the capital score out of 100');
  assert.ok(html.includes('2026년 12월 20일') && html.includes('2026년 12월 10일') && !/\d{4}-\d\d-\d\d/.test(html), 'dates carry the year, the Korean way');
  assert.ok(html.includes('opi-s-cap') && html.includes('opi-s-group') && html.includes('opi-s-holes'));
  assert.ok(html.includes('opi-s-rel') && html.includes('[BLUE] Blue Friends') && html.includes('[RED] Red Enemy'), 'friends and enemies with tickers');
  assert.ok(!html.includes('/alliance/400/'), 'a group with 189 shared kills is not called an enemy');
  assert.ok(html.includes('레벨레이션 독트린') && html.includes('리프터 피팅:'), 'a doctrine is named after its common hull, its fit after the hull it is of');
  assert.ok(html.includes('거점 추정') && html.includes('킬메일 12건'), 'uses are killmails, with the estimated base');
  assert.ok(html.includes('그 전 4주: <b class="opi-c opi-c-e">적</b>'), 'a change from the 4 weeks before is shown');
  assert.ok(html.includes('기준 승패') && html.replace(/<[^>]+>/g, '|').includes('|1승||1무||5패|') && html.replace(/<[^>]+>/g, '').includes('교전 7번 · ISK 효율 10%'), 'the fight record is seen from the pilot\'s group');
  assert.ok(html.includes('<summary>상대별 최대 교전</summary>') && html.includes('2026년 11월 2일'), 'the biggest fight with its year, folded');
  assert.ok(!/이빅션|먼저 잡|잘 들어감/.test(html), 'facts only');
  assert.ok(!/AI/.test(html.replace(/base64,[A-Za-z0-9+/=]+/g, '')), 'a trained model is called that');   // not in the letters of a picture
});

// owner, 2026-12-23: "주요 웜홀? 이거 주민 추정 이게 직관성 너무떨어져 그래서 집주인이 누구라는건지 모르겠어"
test('the wormhole card names one landlord, or says that it cannot be told', async () => {
  const x = load(['app/i18n.js', 'app/opcombat.js', 'app/opintel.js']), O = x.WCOpIntel, TX = x.WCText, day = Math.floor(Date.now() / 864e5), to = day * 864e5; let left = null;
  x.WC_COMBAT = { made: '2026-12-21T00:00:00Z', items: {}, groups: { a100: ['Our Alliance', 'OURS'], c98000007: ['Home Corp', 'HOME'] }, doctrines: [], relations: [], battles: [], wormholes: { holes: { 31000201: { cls: 'C5', residents: [['a300', 2, 6, '2026-12-18']] } } } };
  x.WC_WH = { s: [[5, 'Thera', 12], [201, 'J1', 5], [202, 'J2', 3], [203, 'J3', 13], [204, 'J4', 2]] };
  const t = function (k) { const a = arguments; return String(TX[k] ? TX[k][1] : k).replace(/\{(\d)\}/g, (_, n) => (a[+n + 1] == null ? '' : a[+n + 1])); };
  const ships = { rows: { 587: 1 }, group: (ty) => GROUP[ty] || 0, name: () => 'Rifter', groupName: () => '' }, asked = [];
  const file = { v: 1, from: to - 90 * 864e5, to, h: { 201: { l: ['c98000007', 40, 3, day - 2, 'a200'], w: ['a400', 25, 2, day - 3], o: ['a500', day - 20, 1] }, 202: { l: ['c98000008', 20, 1, day - 1], o: ['c98000008', day - 4, 1] },
    203: { m: [['a300', 3, day - 9], ['a100', 2, day - 8]] }, 999: { l: ['a100', 18, 4, day - 1] } } };
  const run = async (site) => {
    const kms = [201, 202, 203, 204, 5].flatMap((n, i) => Array.from({ length: 6 - i }, (_, q) => km(n * 10 + q, new Date(Date.now() - (q + 1) * 864e5).toISOString(), 31000000 + n, { character_id: 9, corporation_id: 9, ship_type_id: 587 }, [{ character_id: 1, corporation_id: 98000001, alliance_id: 100, ship_type_id: 587 }])));
    const r = O.analyze('character', 1, { info: { name: 'Pilot', corporationID: 98000001, allianceID: 100 } }, kms, Date.now(), ships);
    const c = { t, lang: () => 'en', num: String, site, fileWait: 200, esiPost: (_, l) => Promise.resolve(l.map((id) => ({ id, name: 'Group ' + id }))), esiGet: () => Promise.resolve({}), loadScript: () => Promise.resolve() };
    await O.deepen(c, r, kms, {}, ships); return { r, h: O.render(r, Object.assign({ ago: () => '', sysLink: (id) => 'J' + (id - 31000000) }, c)) };
  };
  const card = (h) => /<section class="opi-sec opi-s-holes[^]*?<\/section>/.exec(h)[0], one = (h, n) => card(h).split('<li><b>').find((y) => y.startsWith('J' + n + '<'));
  let g = await run((p) => (asked.push(p), Promise.resolve(p === 'grp/index.json' ? { v: 1, to, a: [], c: [] } : file))), h = g.h;
  deqs(asked, ['grp/index.json', 'grp/holes.json?v=' + to]);
  assert.match(one(h, 201), /C5 · 6 fights[^]*opi-lord-2"><span class="opi-tag">Home of<\/span> <b><a[^>]*corporation\/98000007\/[^>]*>\[HOME\] Home Corp<[^]*Seen on 40 of 90 days · at most 3 in any other wormhole/);
  assert.match(one(h, 201), /Probably also living there<\/span> <a[^>]*alliance\/400\/[^]*Lost a structure there<\/span> <a[^>]*alliance\/500\//);
  assert.match(one(h, 202), /opi-lord-1"><span class="opi-tag">Probably home of/, 'twenty days, but it lost its own station there');
  assert.match(one(h, 203), /C13 · 4 fights[^]*Residents unknown[^]*Seen most[^]*alliance\/300\/[^]*3 days[^]*opi\.own|own<\/b> <a[^>]*alliance\/100\//); assert.ok(!/opi-lord-[12]/.test(one(h, 203)));
  assert.match(one(h, 204), /Residents unknown[^]*No group was seen there on two days/); assert.match(one(h, 5), /No residents[^]*No structure can be anchored/);
  assert.match(card(h), /opi-home"><span class="opi-tag">Home wormhole<\/span><b>J999<\/b>/, 'where their own alliance lives, though none of these fights was there');
  assert.match(card(h), /at least 2 times as often[^]*Tested: within the next 30 days 94% of the groups given as home[^]*65% of the probable ones, and 26%/);
  file.h[201].l[0] = 'a100'; delete file.h[999]; h = (await run((p) => Promise.resolve(p === 'grp/index.json' ? { v: 1, to, a: [], c: [] } : file))).h;
  assert.ok(!/opi-home/.test(h), 'their home is in the list already'); assert.match(one(h, 201), /Home of<\/span> <b><b class="opi-c opi-c-f">own<\/b> <a[^>]*alliance\/100\//);
  // without the daily file: the groups seen most in the longer research, and no word about who lives there
  g = await run(() => Promise.reject(new Error('offline'))); left = one(g.h, 201);
  assert.match(left, /Seen most[^]*alliance\/300\//); assert.ok(!/opi-lord/.test(left)); assert.ok(!/opi-home/.test(g.h)); assert.match(one(g.h, 5), /No residents/);
});

// owner, 2026-12-23: "FC인데 왜 알려진 정보에 FC라고 표기가 안될까? 모니터 타고 몇번 출격했었다 이런게 있어야하지않나"
test('the record in a Monitor: sorties, kills and losses in the known card, and one loss or three kills make an FC', async () => {
  const MON = 45534, run = async (rows, fail) => {
    const x = load(['app/i18n.js', 'app/opcombat.js', 'app/opintel.js']), O = x.WCOpIntel, TX = x.WCText, asked = [];
    x.WC_COMBAT = { made: '2026-12-21T00:00:00Z', items: {}, groups: {} };
    const t = function (k) { const a = arguments; return String(TX[k] ? TX[k][1] : k).replace(/\{(\d)\}/g, (_, n) => (a[+n + 1] == null ? '' : a[+n + 1])); };
    const ships = { rows: { 587: 1 }, group: (ty) => GROUP[ty] || 0, name: (ty) => (ty === 587 ? 'Rifter' : ''), groupName: () => '' };
    const r = O.analyze('character', 1, { info: { name: 'Pilot', corporationID: 10 } }, [km(1, '2026-12-10T10:00:00Z', 30000142, { character_id: 9, corporation_id: 9, ship_type_id: 587 }, [{ character_id: 1, corporation_id: 10, ship_type_id: 587 }])], Date.parse('2026-12-21'), ships, 0);
    const c = { t, lang: () => 'en', num: String, esiPost: () => Promise.resolve([]), esiGet: () => Promise.resolve({}), loadScript: () => Promise.resolve(), zk: (u) => { asked.push(u); return /shipTypeID\/45534\/$/.test(u) ? (fail ? Promise.reject(new Error('HTTP 429')) : Promise.resolve(rows)) : Promise.resolve([]); } };
    await O.deepen(c, r, [], {}, ships);
    assert.strictEqual(asked.filter((u) => /shipTypeID\/45534/.test(u)).length, 1);
    return { r: j(r), h: O.render(r, Object.assign({ ago: () => '', sysLink: () => '' }, c)) };
  };
  const in1 = (id, t) => km(id, t, 30000142, { character_id: 9, ship_type_id: 587 }, [{ character_id: 1, ship_type_id: MON }]), lost1 = km(20, '2026-08-20T12:00:00Z', 30000142, { character_id: 1, ship_type_id: MON, items: [] }, [{ character_id: 7, ship_type_id: 587 }]);
  // somebody else in the Monitor, on a killmail the pilot is on in another hull, is not the pilot's record
  const other = km(30, '2026-11-01T12:00:00Z', 30000142, { character_id: 9, ship_type_id: 587 }, [{ character_id: 2, ship_type_id: MON }, { character_id: 1, ship_type_id: 587 }]);
  let x = await run([in1(10, '2026-12-01T20:00:00Z'), in1(11, '2026-12-01T20:10:00Z'), lost1, other]);
  assert.deepStrictEqual([x.r.fcLog.trips, x.r.fcLog.kills, x.r.fcLog.lost, x.r.fcLog.km], [2, 2, 1, [11, 10, 20]], 'two kills in one evening are one sortie');
  assert.ok(x.r.marks.includes('fc')); assert.match(x.h, /opi-s-known/); assert.match(x.h, /<span class="opi-tag opi-star">FC<\/span>[^]*? sorties: 2/); assert.match(x.h, /kills: 2 · lost: 1 · last Dec 1, 2026/);
  x = await run([in1(10, '2026-12-01T20:00:00Z')]); assert.ok(!x.r.marks.includes('fc')); assert.match(x.h, /sorties: 1</); assert.ok(!/opi-star">FC/.test(x.h), 'one kill is told, and names nobody an FC');
  x = await run([]); assert.match(x.h, /No record in a Monitor/);
  x = await run([], true); assert.ok(!x.r.fcLog, 'no answer is not the same as no record');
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
  // the order: small and recent sorties first, whatever the kill counts
  const so = (hull, day, n, kills) => ({ hull, start: day * 86400, end: day * 86400, n, small: n <= 9 ? 1 : 0, kills, wk: 0, loss: 0 });
  const mix = [so(1, 95, 200, 90), so(1, 96, 200, 80), so(1, 97, 200, 70), so(2, 95, 3, 1), so(2, 97, 3, 1), so(3, 1, 3, 1), so(3, 2, 3, 1)];
  assert.deepStrictEqual(j(C.sortieHulls(mix, 100 * 86400).map((x) => x.hull)), [2, 1, 3], 'small and recent, then big fleets, then long ago');
  // next sortie: only the pilot's own candidates, a top pick with the calibrated chance
  const many = []; for (let d = 1; d <= 12; d++) many.push(km(100 + d, `2026-11-${String(d).padStart(2, '0')}T20:00:00Z`, 30000142, { character_id: 50 + d, ship_type_id: 587, damage_taken: 1 }, [att(1, d % 3 ? 587 : 19720, 1, 1)]));
  const model = { mu: new Array(10).fill(0), sd: new Array(10).fill(1), b: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0], calib: [[0, 0.1], [0.4, 0.3], [0.8, 0.5]] };
  const x = C.nextSortie(C.records(many, 1, types), Date.parse('2026-12-01') / 1000, model, (s) => String(s.hull));
  assert.strictEqual(x.top[0].key, '587', 'the hull with most sorties first');
  assert.ok(x.chance === 0.3 || x.chance === 0.1);
});

test('old losses give fits, not sorties, and a weak first guess is not shown as one', async () => {
  const c2 = load(['app/i18n.js', 'app/opcombat.js', 'app/oprisk.js', 'app/opfit.js', 'app/opintel.js']);
  c2.WC_COMBAT = { made: '2026-12-21T00:00:00Z', items: { 448: [52, 7], 2889: [55, 7] }, groups: {}, next: { split: '2026-11-15', fit: '2026-10-01', records: 250, killmails: 1, test: {}, models: {} } };
  const model = (chance) => ({ mu: new Array(10).fill(0), sd: new Array(10).fill(1), b: new Array(10).fill(0), calib: [[0, chance]] });
  c2.WC_COMBAT.next.models = { hull: model(0.09), region: model(0.4), block: model(0.5) };
  const O = c2.WCOpIntel, TX = c2.WCText, t = function (k) { const row = TX[k], a = arguments; return String(row ? row[0] : k).replace(/\{(\d)\}/g, (_, n) => (a[+n + 1] == null ? '' : a[+n + 1])); };
  const ships = { rows: { 587: 1, 19720: 1 }, group: (ty) => GROUP[ty] || 0, name: (ty) => ({ 587: '리프터', 19720: '레벨레이션' })[ty] || '', groupName: () => '' };
  const now = Date.now(), iso = (d) => new Date(now - d * 864e5).toISOString(), items = [{ flag: 27, item_type_id: 2889 }, { flag: 19, item_type_id: 448 }];
  const kms = Array.from({ length: 12 }, (_, i) => km(500 + i, iso(1 + i), 30000142, { character_id: 9, corporation_id: 9, ship_type_id: 587 }, [{ character_id: 1, corporation_id: 10, ship_type_id: 587 }]));
  const old = [600, 700, 800].map((d, i) => km(700 + i, iso(d), 30000142, { character_id: 1, corporation_id: 10, ship_type_id: 19720, items }, [{ character_id: 9, ship_type_id: 587 }]));
  const r = O.analyze('character', 1, { info: { name: 'Pilot', corporationID: 10 } }, kms, now, ships, 0);
  const c = { t, lang: () => 'ko', nameLang: () => 'ko', num: String, zk: (u) => Promise.resolve(/losses/.test(u) ? old : []), esiPost: () => Promise.resolve([]), esiGet: () => Promise.resolve({}), sysRegion: () => 10000002, regionName: () => '더 포지', ago: () => '', sysLink: () => 'x' };
  // the loss page is read by the multibox step; hand it over through a stand-in of that module
  c2.WCMbx = { report: () => ({ killmails: 0, pairs: [], players: [] }), playerOf: () => null, pairChars: () => [], roles: () => ({ roles: [], losses: 0 }), similarNames: () => false, altsOf: () => [], signsOf: () => 0, bioKey: () => '', supportHull: () => false, NEW_ID: 98e6 };
  await O.deepen(c, r, kms, {}, ships);
  assert.deepStrictEqual(j(r.duet.sortie.hulls.map((x) => [x.hull, x.sorties])), [[587, 12]], 'no sorties from losses of two years ago');
  assert.deepStrictEqual(j(r.duet.fits.fits.map((x) => x.hull)), [19720], 'their fits still count');
  const html = O.render(r, c), next = html.slice(html.indexOf('opi-s-insight'), html.indexOf('opi-grid'));
  assert.ok(next.includes('불분명') && !next.includes('>9%<'), 'a 9% guess is not named');
  assert.ok(next.includes('더 포지'), 'a likely one is');
  // the fit as the round window: a slot per module, named on hover or tap, nothing dashed when the loss is the usual fit
  assert.deepStrictEqual(j(r.duet.fits.fits[0].latest.rack), { high: [2889], mid: [448], low: [], rig: [], sub: [], bay: [] });
  const ring = html.slice(html.indexOf('opi-ring'), html.indexOf('opi-mod-name'));
  assert.ok(/types\/19720\/render/.test(ring) && ring.split('data-opi-mod').length === 3 && !ring.includes(' odd"'));
  r.duet.fits.fits[0].slots = [3, 1, 0, 0];
  assert.strictEqual(O.render(r, c).split(' none" data-opi-mod').length - 1, 2, 'the empty high slots');
});

test('who comes along: the share of the pilot\'s fights the other one is in, and the ship flown there', () => {
  const C = load(['app/opcombat.js']).WCCombat, now = Date.parse('2026-12-21T00:00:00Z') / 1000, kms = []; let id = 1;
  const at = (days, sys, who, n) => kms.push(km(id++, new Date((now - days * 86400) * 1000).toISOString(), sys, { character_id: 9, ship_type_id: 587 },
    who.map(([c, h]) => ({ character_id: c, ship_type_id: h })).concat(Array.from({ length: n || 0 }, (_, i) => ({ character_id: 100 + i, ship_type_id: 587 })))));
  // 20 fights of pilot 1; 2 is in ten of them (once only on a killmail of their own, 20 minutes later) and flies something else alone
  for (let d = 1; d <= 20; d++) { at(d, 30000100 + d, d % 2 ? [[1, 587]] : d === 2 ? [[1, 587]] : [[1, 587], [2, 19720]]); if (d === 2) at(d - 20 / 1440, 30000100 + d, [[2, 19720]]); at(d + 0.4, 30000500, [[2, 587]]); }
  for (let d = 1; d <= 20; d++) at(d + 0.2, 30000700, [[1, 587], [2, 587]], 70);   // fleet fights say nothing
  const r = j(C.comesAlong(kms, 1, 2, types, now, 0, null));
  assert.deepStrictEqual([r.fights, r.came], [20, 10]);
  assert.ok(r.p > 0.42 && r.p < 0.58, String(r.p));
  assert.deepStrictEqual(r.hulls, [[19720, 1]], 'the ship flown with the pilot, not the one flown alone');
  const model = { mu: new Array(10).fill(0), sd: new Array(10).fill(1), b: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0], calib: [] };
  const mixed = j(C.comesAlong(kms, 1, 2, types, now, 0, model)).hulls;
  assert.strictEqual(mixed.length, 2, 'with the model their own records count too');
  assert.ok(mixed[0][0] === 19720 && Math.abs(mixed[0][1] + mixed[1][1] - 1) < 0.01);
  assert.strictEqual(C.comesAlong(kms, 1, 2, types, now, now - 6 * 86400, null), null, 'six fights since both pages are complete: too few');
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

test('one mutadaptive repairer makes a logistics ship of a Zarmazd or a Rodiva, never of a Vedmak or a Leshak with its gun', () => {
  const C = load(['app/opcombat.js']).WCCombat, MUTA = 47700, GUN = 47800, BOMB = 3977, CIV = 3640, G = { 49713: 832, 49712: 26, 47270: 26, 47271: 27, [MUTA]: 2018, [GUN]: 1986, [BOMB]: 72, [CIV]: 53 };
  const ty = { group: (t) => G[t] || 0, cat: () => 6 }, fit = (...l) => l.map((t, i) => ({ flag: 27 + i, item_type_id: t })), role = (hull, ...l) => C.fitRole(fit(...l), G[hull], ty);
  assert.deepStrictEqual([role(49713, MUTA), role(49713, BOMB, MUTA), role(49712, CIV, MUTA), role(47270, GUN, MUTA), role(47270, GUN), role(47271, GUN, MUTA)], ['logi', 'logi', 'logi', 'dps', 'dps', 'dps']);
  const model = { roles: ['dps', 'logi'], hull: { 49713: [0.9, 0.1] }, group: {} };
  assert.deepStrictEqual(j(C.pilotRoles([], 1, [{ hull: 49713 }], ty, model).shares), [{ role: 'logi', share: 1 }], 'the hull says it when none was lost');
  const day = (d, hull, l) => km(d, '2026-12-0' + d + 'T20:00:00Z', 30000142, { character_id: 1, ship_type_id: hull, items: fit(...l) }, [{ character_id: 2, ship_type_id: 587 }]);
  assert.strictEqual(C.traces([day(1, 49712, [BOMB, MUTA]), day(2, 47270, [GUN, MUTA])], 1, ty).logi, 1);
});

test('titans, force auxiliaries and haulers are roles of their own, by the hull; a hauler lost with a cyno lit it', () => {
  const C = load(['app/opcombat.js']).WCCombat, G = { 11567: 30, 37604: 1538, 648: 28, 20185: 513, 12729: 1202, 19720: 485, 28646: 658, 587: 25 };
  const ty = { group: (t) => G[t] || 0, cat: () => 6 }, S = (l) => l.map((hull) => ({ hull }));
  const model = { roles: ['dps', 'logi', 'capital', 'cyno', 'other'], hull: { 37604: [0, 1, 0, 0, 0] }, group: { 485: [0, 0, 1, 0, 0], 30: [0, 0, 1, 0, 0], 28: [0, 0, 0, 0, 1] } };
  const shares = (l, k = []) => Object.fromEntries(j(C.pilotRoles(k, 1, S(l), ty, model).shares).map((x) => [x.role, x.share]));
  assert.deepStrictEqual(shares([11567, 37604, 648, 19720]), { capital: 0.25, titan: 0.25, fax: 0.25, hauler: 0.25 });
  assert.deepStrictEqual(shares([20185, 12729, 587, 587]), { dps: 0.5, hauler: 0.5 });
  const lost = (hull, items) => km(77, '2026-12-01T10:00:00Z', 30000142, { character_id: 1, ship_type_id: hull, items }, []);
  assert.deepStrictEqual(shares([648, 648], [lost(648, [{ flag: 27, item_type_id: 28646 }])]), { cyno: 1 }, 'fitted');
  assert.deepStrictEqual(shares([648, 648], [lost(648, [{ flag: 5, item_type_id: 28646 }])]), { hauler: 1 }, 'in the hold it is cargo');
  const now = Date.parse('2026-12-20T00:00:00Z') / 1000, p = C.capitalProfile([km(1, '2026-12-19T10:00:00Z', 30000142, { character_id: 5, ship_type_id: 587 }, [{ character_id: 1, ship_type_id: 11567 }]),
    km(2, '2026-12-18T10:00:00Z', 30000142, { character_id: 5, ship_type_id: 587 }, [{ character_id: 1, ship_type_id: 37604 }])], 1, ty, now);
  assert.ok(p.kindScore.titan > 4 && p.kindScore.fax > 2 && !p.kindScore.dread);
});

test('the kind of tank: a buffer, a repair fit, both, or the hull itself (owner, 2026-12-23)', () => {
  const C = load(['app/opcombat.js']).WCCombat, G = { 1: 38, 2: 40, 3: 77, 4: 329, 5: 62, 6: 328, 7: 78, 8: 60, 9: 59, 33890: 773 }, types = { group: (ty) => G[ty] || 0 };
  const EXT = 1, BOOST = 2, HARD = 3, PLATE = 4, REP = 5, MEMB = 6, BULK = 7, DC = 8, GUNMOD = 9, HULLRIG = 33890;
  const kind = (mid, low, rig) => { const n = (l) => (l || []).reduce((o, x) => { o[x] = (o[x] || 0) + 1; return o; }, {}); return C.tankOf({ high: {}, mid: n(mid), low: n(low), rig: n(rig) }, types); };
  assert.strictEqual(kind([EXT, EXT, HARD], [DC]), 'shieldB');
  assert.strictEqual(kind([BOOST, HARD, HARD], [DC]), 'shieldR');
  assert.strictEqual(kind([EXT, BOOST, HARD], []), 'shieldBR');
  assert.strictEqual(kind([], [PLATE, PLATE, MEMB, DC]), 'armorB');
  assert.strictEqual(kind([], [REP, REP, MEMB]), 'armorR');
  assert.strictEqual(kind([], [PLATE, REP, MEMB]), 'armorBR');
  assert.strictEqual(kind([], [DC, BULK, BULK, BULK, GUNMOD], [HULLRIG, HULLRIG]), 'hull', 'bulkheads and a damage control');
  assert.strictEqual(kind([], [DC, GUNMOD]), 'none', 'a damage control alone is no tank');
  assert.strictEqual(kind([EXT], [PLATE]), 'mixed');
  assert.strictEqual(kind([], [DC, BULK, BULK, BULK, BULK, GUNMOD, GUNMOD], [33890, 33890, 6]), 'hull', 'an armor rig among them changes nothing');
  assert.deepStrictEqual([kind([HARD, EXT], [BULK, BULK]), kind([], [BULK, BULK, MEMB, PLATE]), kind([EXT, EXT, HARD], [BULK])], ['hull', 'hull', 'shieldB'], 'as many points for the hull as for the other layer: hull');
});

// Command carriers came in late 2026 and were on 2,113 killmails of two months while five lists did not know them: every
// place that asks "is this a capital" has to know every capital the jump planner knows
test('every list of capital hulls holds every capital that jumps', () => {
  const read = (f) => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8'), nums = (s) => (s.match(/\d{2,5}/g) || []).map(Number);
  const cut = (f, from, to) => { const s = read(f), i = s.indexOf(from); assert.ok(i >= 0, f + ': ' + from); return nums(s.slice(i + from.length, s.indexOf(to, i + from.length))); };
  const caps = cut('app/chain.js', 'JUMP_HULLS = {', '}').filter((g) => ![898, 902, 883].includes(g));   // black ops, jump freighters and the Rorqual jump too
  assert.ok(caps.length >= 7 && caps.includes(5120));
  const lists = [['app/opcombat.js', 'var CAP = {', '}'], ['app/opintel.js', 'var CAPS = {', '}'], ['app/opintel.js', 'var CAPG = {', '}'], ['app/opgroup.js', 'var SEAT = {', '}'], ['app/opgroup.js', 'var CAPS = {', '}'], ['app/opmbx.js', 'DROP_GROUPS = new Set([', ']'],
    ['app/opinsight.js', 'CAP = set([', ']'], ['app/localact.js', 'var MARKS = [', "['blops'"], ['app/util.js', 'var WATCH = {', '}'], ['app/map.js', 'JUMP_GROUP = {', '}'], ['tools/build_groups.js', 'CAPITAL = {', '}']];
  lists.forEach((l) => { const has = cut(...l).concat(l[0] === 'app/localact.js' ? 4594 : []);   // a Lancer has a mark of its own there
    assert.deepStrictEqual(caps.filter((g) => !has.includes(g)), [], l[0] + ' ' + l[1]); });
  const now = Date.parse('2026-12-20T00:00:00Z') / 1000, km = { killmail_id: 1, killmail_time: '2026-12-19T10:00:00Z', solar_system_id: 30000142, victim: { character_id: 5, ship_type_id: 587 }, attackers: [{ character_id: 1, ship_type_id: 92823, damage_done: 5 }] };
  const p = load(['app/opcombat.js']).WCCombat.capitalProfile([km], 1, { group: (ty) => (ty === 92823 ? 5120 : 25) }, now); assert.strictEqual(p.capital, true); assert.strictEqual(p.mainKind, 'cmdcar');
});

test('a single observed hull gets the measured hit rate on its fit card, never a guaranteed prediction', () => {
  const w = load(['app/i18n.js', 'app/opcombat.js', 'app/oprisk.js', 'app/opfit.js', 'app/opintel.js', 'data/combat.js', 'data/ships.js']);
  const now = Date.UTC(2026, 11, 21), O = w.WCOpIntel, C = w.WCCombat;
  const kills = Array.from({ length: 12 }, (_, i) => km(1 + i, new Date(now - (i + 1) * 864e5).toISOString(), 30000142,
    { character_id: 7, ship_type_id: 587 }, [{ character_id: 1, ship_type_id: 587 }]));
  const hull = C.nextSortie(C.records(kills, 1, types), now / 1000, w.WC_COMBAT.next.models.hull, s => String(s.hull));
  assert.equal(hull.top[0].p, 1);
  assert.ok(hull.chance > 0.15 && hull.chance < 1);
  const ships = { group: ty => GROUP[ty], name: String, groupName: String };
  const r = O.analyze('character', 1, { info: { name: 'Pilot' } }, kills, now, ships, 0);
  r.duet = { lost: [], next: { hull, test: {}, split: '2026-11-15' } };
  const c = { lang: () => 'en', sysLink: String, ago: String, num: String, t: (key, ...args) => [key, ...args].join(' ') };
  const fit = () => /data-fly="587"[^]*?<\/section>/.exec(O.render(r, c))[0];
  assert.doesNotMatch(fit(), /100%/);
  assert.ok(fit().includes('opi.fly.hit ' + Math.round(hull.chance * 100) + '%'));
  hull.chance = 0.09;
  assert.match(fit(), /opi.in.unsure/);
});
