'use strict';
// app/opfit.js: whose fit is on a hull, and who on local sits in which ship on the d-scan. Made-up pilots only.
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function load(files) { const ctx = { Date, Math, JSON, Promise, console, Intl, URL, setTimeout }; ctx.window = ctx; vm.createContext(ctx); files.forEach((f) => vm.runInContext(read(f), ctx, { filename: f })); return ctx; }
const j = (x) => JSON.parse(JSON.stringify(x));
const ctx = load(['app/i18n.js', 'app/opcombat.js', 'app/opfit.js']), F = ctx.WCFit, TX = ctx.WCText;
const NOW = Date.parse('2026-12-21T00:00:00Z') / 1000, DAY = 86400, HULL = 587;
// 1..9 are modules, 50 is a charge
const types = { group: () => 55, cat: (ty) => (ty === 50 ? 8 : 7) };
let id = 1000;
const loss = (who, days, mods, o) => Object.assign({ killmail_id: ++id, killmail_time: new Date((NOW - days * DAY) * 1000).toISOString(), solar_system_id: 30000142, zkb: { labels: ['loc:lowsec'] },
  victim: { character_id: who, corporation_id: 98e6 + 1, ship_type_id: HULL, items: mods.map((ty, i) => ({ flag: 11 + i, item_type_id: ty })) }, attackers: [] }, o);
const kill = (who, days, hull) => ({ killmail_id: ++id, killmail_time: new Date((NOW - days * DAY) * 1000).toISOString(), solar_system_id: 30000142, victim: { character_id: 77, ship_type_id: 670 }, attackers: [{ character_id: who, ship_type_id: hull }] });
const answers = (map) => { const asked = []; const zk = (u) => { const p = u.replace('https://zkillboard.com/api/losses/', ''); asked.push(p); const a = map[p]; return a instanceof Error ? Promise.reject(a) : Promise.resolve(a || []); }; zk.asked = asked; return zk; };

test('a pilot\'s own last fit is taken before anybody else\'s, without charges, and says how old it is', async () => {
  const own = F.ownFits([loss(1, 5, [1, 2, 3, 50]), loss(1, 90, [7, 8, 9]), loss(2, 1, [4, 5, 6])], 1, types, NOW), zk = answers({});
  assert.deepStrictEqual(j(F.modules([{ flag: 27, item_type_id: 3 }, { flag: 27, item_type_id: 50 }, { flag: 5, item_type_id: 2 }, { flag: 11, item_type_id: 1 }], types)), [1, 3], 'charges and cargo are not modules');
  const f = await F.find({ id: 1, corp: 98e6 + 1, ally: 0, own, all: true }, HULL, zk, types, NOW);
  assert.strictEqual(f.from, 'own'); assert.strictEqual(f.n, 2); assert.strictEqual(f.sure, 0.81); assert.deepStrictEqual(j(f.rack.low), [1, 2, 3]);
  assert.strictEqual(zk.asked.length, 0, 'nothing asked when it is at hand');
  const old = F.ownFits([loss(1, 150, [1, 2, 3])], 1, types, NOW)[HULL];
  assert.strictEqual(old.sure, 0.65); assert.strictEqual(F.ownFits([loss(1, 900, [1, 2, 3])], 1, types, NOW)[HULL].sure, 0, 'years later no share is claimed');
});

test('a hull never lost: the corporation\'s typical fit when it agrees, one loss per pilot, the pilot left out', async () => {
  const corp = [loss(2, 1, [1, 2, 3, 4]), loss(2, 2, [6, 7, 8, 9]), loss(3, 3, [1, 2, 3, 5]), loss(4, 4, [1, 2, 3, 4])], C = 'corporationID/' + (98e6 + 1) + '/shipTypeID/587/';
  const zk = answers({ [C]: corp }), f = await F.find({ id: 1, corp: 98e6 + 1, ally: 5, space: 'lowsec', own: {}, all: true }, HULL, zk, types, NOW);
  assert.strictEqual(f.from, 'corp'); assert.strictEqual(f.n, 3); assert.deepStrictEqual(j(f.rack.low), [1, 2, 3, 4]); assert.ok(f.sure >= 0.4);
  assert.deepStrictEqual(j(f.share), { 1: 1, 2: 1, 3: 1, 4: 0.67 }); assert.strictEqual(f.p, 1); assert.ok(!f.alts); assert.deepStrictEqual(j(f.of), { corp: 3 });
  const many = Array.from({ length: 12 }, (_, i) => loss(20 + i, 2, [1, 2, 3, 4])), zk1 = answers({ [C]: many }); await F.find({ id: 1, corp: 98e6 + 1, ally: 5, own: {}, all: true }, HULL, zk1, types, NOW);
  assert.deepStrictEqual(zk1.asked, [C], 'a dozen pilots end the search, and a complete loss page is not asked again');
  assert.strictEqual(zk.asked.length, 3, 'three pilots do not');
  const zk2 = answers({ [C]: corp }); await F.find({ id: 1, corp: 98e6 + 1, ally: 0, own: {}, all: false }, HULL, zk2, types, NOW);
  assert.strictEqual(zk2.asked[0], 'characterID/1/shipTypeID/587/', 'first whether the pilot lost one after all');
  const npc = answers({ 'shipTypeID/587/': corp }), g = await F.find({ id: 1, corp: 1000006, ally: 0, own: {}, all: true }, HULL, npc, types, NOW);
  assert.strictEqual(g.from, 'all'); assert.deepStrictEqual(npc.asked, ['shipTypeID/587/'], 'an NPC corporation is no group');
});

// owner, 2026-12-23: "해당 포티자로 발생된 킬을 찾아서 어떤 전자전, 무기를 썼는지 파악하면 도움이 될듯? … 다른무기들도 마찬가지로"
// 101, 102 guns, 201 a launcher, 301 its missile, 401, 402 scramblers, 501 a drone, 601 a fighter
const G2 = { 101: 55, 102: 55, 201: 510, 301: 385, 401: 52, 402: 52, 501: 100, 601: 1653 }, arms = { group: (ty) => G2[ty] || 0, cat: (ty) => (ty === 301 ? 8 : ty === 501 ? 18 : ty === 601 ? 87 : G2[ty] || ty < 10 ? 7 : 0) };
const shot = (who, days, w, o) => { const k = kill(who, days, HULL); k.attackers[0].weapon_type_id = w; return Object.assign(k, o); };
test('the weapon a kill names: counted for each hull, newest use first, the bare hull and old kills left out', () => {
  const l = [shot(1, 1, 101), shot(1, 2, 101), shot(1, 40, 102), shot(1, 1, HULL), shot(1, 500, 401), shot(2, 1, 402)];
  const u = j(F.seen(l.concat(l[0]), 1, NOW));
  assert.deepStrictEqual(u[HULL].map((x) => [x[0], x[1]]), [[101, 2], [102, 1]]); assert.strictEqual(u[HULL][0][2], NOW - DAY);
  l[0].attackers[0].alliance_id = 5; assert.deepStrictEqual(j(F.seen(l, 5, NOW, 'alliance_id'))[HULL].map((x) => x[0]), [101], 'of a group');
});
test('what was seen in use chooses the fit of a hull never lost and is put on it; a newer own fit is left as it is', async () => {
  const C = 'corporationID/' + (98e6 + 1) + '/shipTypeID/587/', two = [loss(2, 1, [1, 2, 102, 102]), loss(3, 2, [1, 2, 102, 102]), loss(4, 3, [3, 4, 101, 101, 402])];
  const who = (used) => ({ id: 1, corp: 98e6 + 1, ally: 0, own: {}, all: true, used });
  assert.deepStrictEqual(j((await F.find(who(), HULL, answers({ [C]: two }), arms, NOW)).rack.low), [1, 2, 102, 102], 'without it: the usual one');
  const f = await F.find(who(F.seen([shot(1, 1, 101), shot(1, 1, 401)], 1, NOW)), HULL, answers({ [C]: two }), arms, NOW);
  assert.deepStrictEqual(j(f.rack.low), [3, 4, 101, 101, 401], 'the loss with that gun, and the scrambler seen instead of the other'); assert.deepStrictEqual(j(f.put), { 401: 1 });
  assert.deepStrictEqual(j(f.seen).map((x) => x[0]).sort(), [101, 401]);
  const dr = await F.find(who(F.seen([shot(1, 1, 501)], 1, NOW)), HULL, answers({ [C]: two }), arms, NOW); assert.deepStrictEqual(j(dr.rack.bay), [[501, 0]], 'a drone seen in use is in the bay');
  // missiles are named, not their launcher: the kind the others fired them from
  const m = await F.find(who(F.seen([shot(1, 1, 301)], 1, NOW)), HULL, answers({ [C]: [loss(2, 1, [1, 2, 102]), loss(3, 2, [1, 2, 102]), loss(4, 3, [7, 8, 9, 6, 201])] }), arms, NOW);
  assert.ok(j(m.rack.low).includes(201) && !j(m.rack.low).includes(102), JSON.stringify(m.rack.low));
  const kms = [loss(1, 5, [1, 2, 102])], used = F.seen([shot(1, 9, 101)], 1, NOW), later = F.seen([shot(1, 2, 101)], 1, NOW);
  assert.deepStrictEqual(j(F.ownFits(kms, 1, arms, NOW, used)[HULL].rack.low), [1, 2, 102], 'used before the loss'); assert.deepStrictEqual(j(F.ownFits(kms, 1, arms, NOW, later)[HULL].rack.low), [1, 2, 101], 'used since');
  const near = await F.find(Object.assign(who(F.seen([shot(1, 1, 101)], 1, NOW)), { near: true }), HULL, answers({ [C]: two }), arms, NOW);
  assert.deepStrictEqual(j(near.rack.low), [1, 2, 102, 102], 'a group keeps its typical fit'); assert.strictEqual(near.seen.length, 1);
  const only = await F.find(who(F.seen([shot(1, 1, 101)], 1, NOW)), HULL, answers({}), arms, NOW);
  assert.strictEqual(only.from, 'seen'); assert.ok(!only.rack, 'no fit anywhere, but what was used is told');
});
test('a structure: its losses have no pilot, loaded ammunition is no module, services and launched fighters are read', async () => {
  const built = (days, extra) => loss(0, days, [], { victim: { corporation_id: 98e6 + 1, ship_type_id: 35833, items: [[27, 47298], [27, 37846], [19, 47351], [20, 47334], [20, 47336], [92, 37260], [164, 35894], [159, 601]].concat(extra || []).map((x) => ({ flag: x[0], item_type_id: x[1], quantity_destroyed: 1 })) } });
  const C = 'corporationID/' + (98e6 + 1) + '/shipTypeID/35833/', f = await F.find({ id: 1, corp: 98e6 + 1, ally: 0, own: {}, all: true }, 35833, answers({ [C]: [built(1), built(2), built(3)] }), arms, NOW);
  assert.deepStrictEqual(j([f.from, f.n, f.built, f.sure, f.tank]), ['corp', 3, 1, 0, ''], 'three losses, and no share is claimed that was not tested');
  assert.deepStrictEqual(j([f.rack.high, f.rack.mid, f.rack.svc, f.rack.bay]), [[47298], [47351, 47334], [35894], [[601, 1]]]);
  const h = F.fitHtml(Object.assign(f, { seen: [[47298, 4, NOW]] }), { t: TXT, name: (ty) => 'M' + ty, hull: () => 'Fortizar', date: () => 'D' });
  assert.match(h, /most typical of 3 structures the corporation lost/); assert.match(h, /fit-seen"><b>Seen on killmails<\/b>.*M47298 <span class="note">kills: 4/); assert.match(h, /opi-mod m-high seen/); assert.match(h, /m-svc/); assert.ok(!/undefined/.test(h));
  assert.ok(!/data-fit-go/.test(h), 'no buttons where no other page can take the fit');
  const go = F.fitHtml(f, { go: true, t: TXT, name: (ty) => 'M' + ty, hull: () => 'Fortizar', date: () => 'D' });
  assert.match(go, /data-fit-go="ap"/); assert.ok(!/data-fit-go="gank"/.test(go), 'nobody ganks a structure');
});
test('a fit goes on to the appraisal and the gank calculator with everything on it', async () => {
  const C = 'corporationID/' + (98e6 + 1) + '/shipTypeID/587/', f = await F.find({ id: 1, corp: 98e6 + 1, ally: 0, own: {}, all: true }, HULL, answers({ [C]: [loss(2, 1, [1, 2, 3, 4]), loss(3, 2, [1, 2, 3, 4])] }), types, NOW);
  const h = F.fitHtml(f, { go: true, t: TXT, name: (ty) => 'M' + ty, hull: () => 'Rifter', date: () => 'D' }), got = [];
  const fit = /data-fit-go="gank" data-fit="([^"]+)"/.exec(h)[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'), el = { dataset: { fitGo: 'gank', fit } };
  assert.strictEqual(F.tap({ target: { closest: (s) => (s === '[data-fit-go]' ? el : null) } }, (...a) => got.push(j(a))), true);
  assert.strictEqual(got[0][0], 'gank'); assert.strictEqual(got[0][1], HULL); assert.deepStrictEqual(got[0][2].low, [1, 2, 3, 4]);
});

test('few losses lead on to the next group, and a closer loss counts more', async () => {
  const C = 'corporationID/' + (98e6 + 1) + '/shipTypeID/587/', A = 'allianceID/5/shipTypeID/587/', E = 'shipTypeID/587/';
  const zk = answers({ [C]: [loss(2, 1, [1, 2, 3]), loss(3, 2, [4, 5, 6])], [A]: [loss(4, 1, [1, 2, 7]), loss(5, 1, [1, 2, 7])], [E]: [loss(2, 1, [8, 9, 9]), loss(6, 1, [8, 9, 9])] });
  const f = await F.find({ id: 1, corp: 98e6 + 1, ally: 5, own: {}, all: true }, HULL, zk, types, NOW);
  assert.strictEqual(f.from, 'corp'); assert.deepStrictEqual(j(f.rack.low), [1, 2, 3], 'the one the alliance is closest to'); assert.deepStrictEqual(zk.asked, [C, A, E]); assert.deepStrictEqual(j(f.of), { corp: 2, ally: 2, all: 1 }, 'a pilot counts once');
  assert.strictEqual(await F.find({ id: 1, corp: 98e6 + 1, ally: 5, own: {}, all: true }, HULL, answers({}), types, NOW), null, 'nobody lost one');
});

test('no answer from zKillboard is an error, not "no fit"; a fit already found is kept', async () => {
  const C = 'corporationID/' + (98e6 + 1) + '/shipTypeID/587/', who = { id: 1, corp: 98e6 + 1, ally: 0, own: {}, all: true };
  await assert.rejects(F.find(who, HULL, answers({ [C]: new Error('HTTP 429') }), types, NOW), /429/);
  const f = await F.find(who, HULL, answers({ [C]: [loss(2, 1, [1, 2, 3]), loss(3, 2, [4, 5, 6])], 'shipTypeID/587/': new Error('HTTP 503') }), types, NOW);
  assert.strictEqual(f.from, 'corp');
  const src = read('app/opintel.js');
  assert.match(src, /\.catch\(function \(\) \{ if \(S\.rep === r\) S\.flyBad\[x\[0\]\] = 1; \}\)/, 'the report does not save a failed look-up as none');
});

// owner, 2026-12-23: "웦스랑 웦디랑 같이 잘 안달거든? 그리고 컨셉에 따라 로키는 투웹을 쓰기도 하고, 뭔가 이런 피팅에는 목적이라는게 있는데"
// real modules: 447, 448 scramblers, 3242, 3244 disruptors, 526, 527 webs, 2913 an autocannon, 2961 artillery, 3841 a shield extender, 20347 a plate
const RG = { 447: 52, 448: 52, 3242: 52, 3244: 52, 526: 65, 527: 65, 2913: 55, 2961: 55, 3841: 38, 20347: 329 }, real = { group: (ty) => RG[ty] || 0, cat: () => 7 };
const fitted = (who, days, high, mid, low, o) => { const k = loss(who, days, [], o); k.victim.items = [[27, high], [19, mid], [11, low]].flatMap(([f, l]) => l.map((ty, i) => ({ flag: f + i, item_type_id: ty }))); return k; };
const BRAWL = [[2913, 2913], [448, 527, 526, 3841], [1]], KITE = [[2961, 2961], [3244, 3841, 3841], [2]];
test('losses are sorted by purpose, and each fit shown is one that was really lost', async () => {
  const C = 'corporationID/' + (98e6 + 1) + '/shipTypeID/587/', l = [2, 3, 4, 5, 6, 7, 8, 9].map((w) => fitted(w, 3, ...BRAWL)).concat([10, 11, 12, 13].map((w) => fitted(w, 3, ...KITE)));
  const f = await F.find({ id: 1, corp: 98e6 + 1, ally: 0, own: {}, all: true }, HULL, answers({ [C]: l }), real, NOW);
  assert.deepStrictEqual(j([f.aim, f.tank, f.n, f.p]), [[2, 'scram', 2913, 1, ''], 'shieldB', 8, 0.67]); assert.strictEqual(f.alts.length, 1);
  assert.deepStrictEqual(j([f.alts[0].aim, f.alts[0].n, f.alts[0].p]), [[0, 'point', 2961, 2, ''], 4, 0.33]);
  [f, f.alts[0]].forEach((x) => assert.ok([BRAWL, KITE].some((y) => JSON.stringify(y) === JSON.stringify([x.rack.high, x.rack.mid, x.rack.low])), 'no mixture'));
  assert.ok(Object.values(j(f.share)).every((x) => x === 1), 'a module is told by the losses of the same purpose');
  // a rare purpose is not named, a pilot seen with the artillery is taken to be a kiter
  const rare = await F.find({ id: 1, corp: 98e6 + 1, ally: 0, own: {}, all: true }, HULL, answers({ [C]: Array.from({ length: 30 }, (_, i) => fitted(20 + i, 3, ...(i ? BRAWL : KITE))) }), real, NOW); assert.ok(!rare.alts);
  const kite = await F.find({ id: 1, corp: 98e6 + 1, ally: 0, own: {}, all: true, used: F.seen([shot(1, 1, 2961)], 1, NOW) }, HULL, answers({ [C]: l }), real, NOW); assert.strictEqual(kite.aim[2], 2961); assert.ok(kite.p > 0.6);
});
test('own losses for two purposes: the last one first, the other beside it with how many there were', () => {
  const f = F.ownFits([fitted(1, 2, ...KITE), fitted(1, 9, ...BRAWL), fitted(1, 20, ...BRAWL)], 1, real, NOW)[HULL];
  assert.deepStrictEqual(j([f.aim[1], f.k, f.of, f.alts.length, f.alts[0].aim[0], f.alts[0].k]), ['point', 1, 3, 1, 2, 2]);
});
test('the purposes are written out with their chance, and a click shows the fit of one', async () => {
  const C = 'corporationID/' + (98e6 + 1) + '/shipTypeID/587/', l = [2, 3, 4].map((w) => fitted(w, 3, ...BRAWL)).concat([10, 11].map((w) => fitted(w, 3, ...KITE)));
  const f = await F.find({ id: 1, corp: 98e6 + 1, ally: 0, own: {}, all: true }, HULL, answers({ [C]: l }), real, NOW), o = { t: TXT, name: (ty) => 'M' + ty, hull: () => 'H', date: () => 'D' }, h = F.fitHtml(f, o);
  assert.match(h, /data-fit-aim="0" aria-pressed="true">.*?Scrambler · 2 webs · Shield buffer tank<br><span class="note">M2913 \(close range\)<\/span><\/span><b>60% chance/); assert.match(h, /data-fit-aim="1" aria-pressed="false">.*?Disruptor · Shield buffer tank<br><span class="note">M2961 \(long range\)<\/span><\/span><b>40% chance/);
  assert.match(h, /data-aim="1" hidden>/); assert.match(h, /3 of 5 losses are fitted like this/); assert.match(h, /corporation 5/); assert.ok(F.typesIn(f).includes(2961), 'the names of the others are looked up too');
  const btn = [0, 1].map((i) => ({ dataset: { fitAim: String(i) }, setAttribute(k, v) { this[k] = v; } })), box = [0, 1].map((i) => ({ dataset: { aim: String(i) } }));
  const set = { querySelectorAll: (s) => (s === '[data-aim]' ? box : btn) }; btn[1].closest = (s) => (s === '.fit-set' ? set : null);
  assert.strictEqual(F.tap({ target: { closest: (s) => (s === '[data-fit-aim]' ? btn[1] : null) } }), true); assert.deepStrictEqual([box[0].hidden, box[1].hidden, btn[0]['aria-pressed'], btn[1]['aria-pressed']], [true, false, 'false', 'true']);
  assert.match(read('app/shot.js'), /data-fit-aim/, 'the saved web page can switch too');
});
test('scramblers and disruptors are told apart: the Warp Disruptor II is no scrambler, faction and compact scramblers are', () => {
  const S = ctx.WCCombat.SCRAM; [3242, 3244, 5405, 14242, 15889, 41062].forEach((ty) => assert.ok(!S[ty], ty)); [447, 448, 5439, 5443, 5445, 14252, 15893, 41061].forEach((ty) => assert.ok(S[ty], ty));
  assert.deepStrictEqual(j(ctx.WCCombat.flagsOf(ctx.WCCombat.slots([{ flag: 19, item_type_id: 3244 }], real), real)), ['point']);
});

test('the same kind of space, a closer group and a newer loss count more', () => {
  const mk = (who, sp, web, o) => Object.assign({ who, t: NOW, sp, m: web ? [1, 2, 526] : [4, 5, 6], items: (web ? [1, 2, 526] : [4, 5, 6]).map((ty, i) => ({ flag: 11 + i, item_type_id: ty })) }, o);
  const l = () => [mk(1, 'w-space', 1), mk(2, 'nullsec', 0), mk(3, 'nullsec', 0), mk(4, 'w-space', 1)];
  assert.deepStrictEqual(j(F.aims(l(), 'w-space', null, real, NOW)[0].loss.m), [1, 2, 526]); assert.deepStrictEqual(j(F.aims(l(), 'nullsec', null, real, NOW)[0].loss.m), [4, 5, 6]);
  assert.ok(F.aims([mk(1, '', 1, { src: 'corp' }), mk(2, '', 0, { src: 'ally' }), mk(3, '', 0, { src: 'all' })], '', null, real, NOW)[0].aim.web === 1);
  assert.ok(F.aims([mk(1, '', 1), mk(2, '', 0, { t: NOW - 90 * DAY })], '', null, real, NOW)[0].aim.web === 1);
  assert.strictEqual(F.spaceOf({ solar_system_id: 31000005 }), 'w-space'); assert.strictEqual(F.spaceOf({ solar_system_id: 30000142, zkb: { labels: ['pvp', 'loc:highsec'] } }), 'highsec');
});

const ship = (type, n, names) => ({ type, n: n || 1, names: names || [] });
test('pilots are put on the ships they fly, a ship seats one pilot, and the chances add up', () => {
  const a = F.flown([1, 3, 8, 20].map((d) => kill(1, d, 587)).concat(kill(1, 2, 11567)), 1, NOW), b = F.flown([1, 2, 5].map((d) => kill(2, d, 587)).concat([kill(2, 3, 621), kill(2, 9, 621)]), 2, NOW);
  assert.deepStrictEqual([a.n, a.d[587], b.d[621]], [5, 4, 2]);
  const one = F.match([{ name: 'Alpha One', fl: a }], [ship(24690), ship(587), ship(621)])[0];
  assert.strictEqual(one.top[0][0], 587); assert.ok(one.top[0][1] > 0.8);
  assert.ok(Math.abs(one.top.reduce((s, x) => s + x[1], one.out) - 1) < 1e-9);
  const two = F.match([{ name: 'Alpha One', fl: a }, { name: 'Bravo Two', fl: b }], [ship(587), ship(621)]);
  assert.deepStrictEqual(j(two.map((x) => x.top[0][0])), [587, 621], 'the second one flies both, the first only one of them');
  // a pilot without a record gets no favourite
  const none = F.match([{ name: 'Charlie', fl: F.flown([], 3, NOW) }], [ship(587), ship(621), ship(24690)])[0];
  assert.ok(none.top[0][1] < 0.4 && none.top[2][1] > 0.25);
});

test('a ship that carries the pilot\'s name is theirs', () => {
  const a = F.flown([1, 3].map((d) => kill(1, d, 587)), 1, NOW), m = F.match([{ name: 'Alpha One', fl: a }], [ship(587), ship(621, 1, ["alpha one's Caracal"])])[0];
  assert.strictEqual(m.named, 621); assert.strictEqual(m.top[0][0], 621);
  assert.strictEqual(F.match([{ name: 'Al', fl: a }], [ship(587), ship(621, 1, ['Alhambra'])])[0].named, 0, 'a two-letter name proves nothing');
});

test('the ships of a scan for the pairing: no pods, no shuttles, stacks counted', () => {
  const c = load(['app/util.js']), of = (ty) => ({ 670: { g: 29 }, 672: { g: 31 }, 587: { g: 25 } })[ty] || null;
  assert.deepStrictEqual(j(c.WCUtil.pairShips([{ type: 587, name: 'Bob', typeName: 'Rifter' }, { type: 587, name: 'Rifter', typeName: 'Rifter' }, { type: 670 }, { type: 672 }, { type: 35832 }, { type: 587, n: 3 }], of)),
    [{ type: 587, n: 5, names: ['Bob'] }]);
  const mixed = c.WCUtil.detectIntel('587\tBob\tRifter\t12 km\nAlpha One\nBravo Two');
  assert.strictEqual(mixed.kind, 'unsure'); assert.strictEqual(mixed.mixed, true); assert.deepStrictEqual(j(mixed.names), ['Alpha One', 'Bravo Two']);
});

// the panel with one other pilot, then a pick among the candidates, on a stand-in page
function panel(c) { const el = { hidden: true, html: '', on: null, querySelectorAll: () => [], addEventListener: (k, f) => { el.on = f; } }; Object.defineProperty(el, 'innerHTML', { set: (v) => { el.html = v; }, get: () => el.html }); const v = F.view(c); v.mount(el); return { el, v }; }
const TXT = (k, ...a) => { const row = TX[k]; assert.ok(row, 'no text for ' + k); return row[1].replace(/\{(\d)\}/g, (_, n) => (a[+n] == null ? '' : a[+n])); };
const ESI = { 'Alpha One': 11, 'Bravo Two': 12 };
const base = (over) => { const kept = {}; return Object.assign({ t: TXT, lang: () => 'en', nameLang: () => 'en', load: (k, d) => (k in kept ? kept[k] : d), save: (k, v) => { kept[k] = v; }, loadScript: () => Promise.resolve(), mine: () => ['My Main'], hull: (ty) => 'Hull ' + ty, typeName: (ty) => Promise.resolve('Module ' + ty), typeSlots: () => Promise.resolve([4, 3, 3, 3]),
  esiPost: (p, b) => Promise.resolve(p === '/universe/ids' ? { characters: b.filter((n) => ESI[n]).map((n) => ({ id: ESI[n], name: n })) } : b.map((x) => ({ character_id: x, corporation_id: 98e6 + 1 }))) }, over); };
test('one other pilot on local: taken to be in one of the ships, with the fit at once; another ship can be picked', async () => {
  ctx.WC_COMBAT = { items: {} };
  const asked = [], zk = (u) => { asked.push(u.replace('https://zkillboard.com/api/', '')); return Promise.resolve(/api\/characterID/.test(u) ? [loss(11, 5, [1, 2, 3]), kill(11, 1, 587)] : /shipTypeID\/621/.test(u) ? [loss(2, 1, [4, 5, 6], {})].map((k) => { k.victim.ship_type_id = 621; return k; }) : []); };
  const { el, v } = panel(base({ zk }));
  await v.run({ names: ['My Main', 'Alpha One'], ships: [ship(587), ship(621)] });
  assert.ok(el.html.includes('Alpha One is the only other pilot on local'), 'says it is an assumption'); assert.ok(!el.html.includes('My Main'));
  assert.ok(el.html.includes('Hull 587') && el.html.includes('their own lost fit') && el.html.includes('Module 1'));
  assert.strictEqual(asked.length, 1, 'the pilot\'s page alone was enough');
  await v.show(0, 621);
  assert.ok(el.html.includes('1 of 1 losses are fitted like this'), 'the picked ship\'s fit'); assert.ok(el.html.includes('Module 4') && !el.html.includes('Module 1'));
});
test('several pilots: a baseless guess is not named, and "that\'s me" takes a pilot out', async () => {
  const c = base({ zk: (u) => Promise.resolve(/characterID\/11\//.test(u) ? [kill(11, 1, 587), kill(11, 2, 587), kill(11, 3, 587)] : []) }), { el, v } = panel(c), P = { names: ['Alpha One', 'Bravo Two'], ships: [ship(587), ship(621), ship(622), ship(24690)] };
  await v.run(P);
  const rows = el.html.split('<li class="fit-row">').slice(1);
  assert.ok(rows[0].includes('Alpha One') && rows[0].includes('Hull 587</b>') && rows[0].includes('data-fit-show'));
  assert.ok(rows[1].includes('Bravo Two') && rows[1].includes(TXT('opi.in.unsure')) && rows[1].includes('data-fit-pick') && !rows[1].includes('data-fit-show'));
  el.on({ target: { closest: (s) => (s === '[data-fit-me]' ? { dataset: { fitMe: '1' } } : null) } });
  assert.deepStrictEqual(j(c.load('intelMe', [])), ['Bravo Two']);
});
test('an error is shown as one', async () => {
  const { el, v } = panel(base({ zk: () => Promise.reject(new Error('HTTP 503')) }));
  await v.run({ names: ['My Main', 'Alpha One'], ships: [ship(587)] });
  assert.ok(el.html.includes('HTTP 503') && !el.html.includes('fit-row'));
});

test('a full local is not read from zKillboard pilot by pilot', async () => {
  let n = 0; const names = Array.from({ length: 40 }, (_, i) => 'Pilot Number ' + i);
  const { el, v } = panel(base({ zk: () => { n++; return Promise.resolve([]); }, esiPost: (p, b) => Promise.resolve(p === '/universe/ids' ? { characters: b.map((x, i) => ({ id: 100 + i, name: x })) } : []) }));
  await v.run({ names, ships: [ship(587, 1, ["Pilot Number 7's ride"]), ship(621)] });
  assert.strictEqual(n, 1); assert.ok(el.html.includes('40 pilots on local'));
});

test('every fit.* text used exists in all seven languages with the same placeholders', () => {
  const used = new Set(), S = ['app/opfit.js', 'app/util.js', 'app/opintel.js'].map(read).join('\n');
  for (const m of S.matchAll(/'((?:fit|opi\.sl)\.[a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)?)'/g)) used.add(m[1]);
  ['own', 'corp', 'ally', 'all', 'of.corp', 'of.ally', 'of.all', 'a.scram', 'a.point', 'a.bubble', 'a.noGun'].forEach((k) => used.add('fit.' + k));
  assert.ok(used.size > 30);
  used.forEach((k) => {
    const row = TX[k]; assert.ok(row && row.length === 7 && row.every(Boolean), k);
    const ph = row.map((x) => (x.match(/\{\d\}/g) || []).sort().join()); assert.ok(ph.every((x) => x === ph[0]), k + ' placeholders: ' + ph.join(' | '));
  });
});

test('the picture takes only the web fonts its text needs', () => {
  const W = load(['app/shot.js']).WCShot;
  assert.deepStrictEqual(j(W.ranges('U+0-FF, U+AC??, U+1F600')), [[0, 255], [0xac00, 0xacff], [0x1f600, 0x1f600]]);
  assert.ok(W.needs('U+AC00-AC7F', ['가'.codePointAt(0)]) && !W.needs('U+AC00-AC7F', [65]) && W.needs('', [65]));
  assert.match(read('app/shot.js'), /credentials: 'omit'/);
});
test('the new files are deployed and packed', () => {
  ['.github/workflows/build.yml', '.github/workflows/pages.yml', 'desktop-map/scripts/prepare-web.js'].forEach((f) => ['app/opfit.js', 'app/shot.js'].forEach((x) => assert.ok(read(f).includes(x), f + ' lacks ' + x)));
});
