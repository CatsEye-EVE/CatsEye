// opponent analysis (app/opintel.js): the report built from zKillboard stats and killmails, the skill estimate,
// the hours moved to the page's time zone, the name search, the daily limit, the drawing and the wiring
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read, webFiles } = require('./helpers');

function load() {
  const ctx = { console, setTimeout };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/oprisk.js'), ctx);   // fights() lives there
  vm.runInContext(read('app/opintel.js'), ctx);
  return ctx.WCOpIntel;
}
const O = load();
const j = (x) => JSON.parse(JSON.stringify(x));   // arrays made in the vm context are of another realm
const deq = (a, b, m) => assert.deepStrictEqual(j(a), j(b), m);
const NOW = Date.UTC(2026, 11, 20, 8, 0);
// a few ship types: Malediction (interceptor 831), Astarte (command ship 540), Retribution (assault frigate 324)
const GROUP = { 11186: 831, 22466: 540, 11393: 324, 670: 29, 648: 28 };
const ships = { group: (ty) => GROUP[ty] || 0 };

const ME = 1001;
// the text without the colours put on numbers and words
const plain = (h) => h.replace(/<b class="opi-c opi-c-.">([^<]*)<\/b>/g, '$1');
function km(id, t, victim, attackers, extra) {
  return Object.assign({ killmail_id: id, killmail_time: t, solar_system_id: 30000142, victim, attackers, zkb: { totalValue: 1e8, npc: false } }, extra || {});
}
const KMS = [
  km(1, '2026-12-19T20:00:00Z', { character_id: 5, corporation_id: 50, ship_type_id: 11393 },
    [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 22466 }, { character_id: 2, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 }]),
  km(2, '2026-12-19T21:00:00Z', { character_id: 6, corporation_id: 60, ship_type_id: 11393 },
    [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 22466 }, { character_id: 2, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 },
      { character_id: 3, corporation_id: 30, ship_type_id: 11393 }, { ship_type_id: 0, corporation_id: 1000125 }]),
  km(3, '2026-12-18T10:00:00Z', { character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 },
    [{ character_id: 7, corporation_id: 70, ship_type_id: 11393 }]),
  km(4, '2026-12-17T10:00:00Z', { character_id: 8, corporation_id: 80, ship_type_id: 11393 }, [{ character_id: 9, corporation_id: 90 }], { zkb: { npc: true } })
];
const STATS = {
  shipsDestroyed: 600, shipsLost: 100, iskDestroyed: 9e11, iskLost: 1e11, soloKills: 120, soloLosses: 30, dangerRatio: 88, avgGangSize: 4.2,
  info: { name: 'Test Pilot', corporationID: 10, allianceID: 100, secStatus: -2.3, birthday: '2016-12-20T00:00:00Z' },
  labels: { '#:1': { shipsDestroyed: 120, shipsLost: 30 }, '#:2+': { shipsDestroyed: 300, shipsLost: 40 }, '#:5+': { shipsDestroyed: 150, shipsLost: 20 },
    '#:10+': { shipsDestroyed: 30, shipsLost: 10 }, 'loc:lowsec': { shipsDestroyed: 500 }, 'loc:nullsec': { shipsDestroyed: 100 }, 'tz:eu': { shipsDestroyed: 400, shipsLost: 50 } },
  activity: { 0: { 20: 10, 21: 30, 22: 20 }, 3: { 1: 5 } },
  months: { 202607: { shipsDestroyed: 1, shipsLost: 0 }, 202608: { shipsDestroyed: 2 }, 202609: { shipsDestroyed: 3 }, 202610: { shipsDestroyed: 4 }, 202611: { shipsDestroyed: 5 }, 202612: { shipsDestroyed: 6, shipsLost: 1 }, 202606: { shipsDestroyed: 9 } },
  topAllTime: [{ type: 'ship', data: [{ shipTypeID: 22466, kills: 300 }] }],
  activepvp: { kills: { count: 12 }, ships: { count: 3 }, systems: { count: 4 } }
};

test('a pilot report: kills and losses, own ships and roles, companions, fleets and the latest killmails', () => {
  const r = O.analyze('character', ME, STATS, KMS, NOW, ships);
  assert.strictEqual(r.n, 3, 'NPC killmails are left out');
  deq([r.kills, r.losses], [2, 1]);
  deq(r.flown, [[22466, 2]]);
  deq(r.roles, [['command', 2]]);
  assert.strictEqual(r.fc, false, 'too few kills to call anyone an FC');
  deq(r.withC, [[2, 2], [3, 1]], 'companions without the pilot and without NPCs');
  deq(r.withG, [['a100', 2], ['c30', 1]]);
  deq(r.lost, [[11186, 1]]);
  deq([r.fleet.med, r.fleet.max], [3, 3]);
  deq(r.fights, { n: 3, kf: 2, by: false, hours: false, big: 0, tag: 0, all: 0 }, 'three fights read: too few, so the all-time counts stand');
  deq(r.events.map((e) => [e.km, e.loss, e.ship, e.vs]), [[2, false, 22466, 11393], [1, false, 22466, 11393], [3, true, 11186, 0]]);
  assert.strictEqual(r.to, Date.parse('2026-12-19T21:00:00Z'));
  deq(r.months.map((m) => m[0]), ['202607', '202608', '202609', '202610', '202611', '202612'], 'the last six months');
  deq(r.allTime, [[22466, 300]]);
  deq(r.week, { kills: 12, split: null, ships: 3, systems: 4 }, 'not all of the week was read: the sum only');
  const wk = (n) => O.analyze('character', ME, Object.assign({}, STATS, { activepvp: { kills: { count: n }, ships: { count: 2 }, systems: { count: 1 } } }), KMS, NOW, ships);
  deq(wk(3).week, { kills: 3, split: [2, 1], ships: 2, systems: 1 }, 'zKillboard counts kills and losses together');
  const cw = { t: (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : ''), num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' };
  assert.ok(plain(O.render(wk(3), cw)).includes('opi.week(2,1)')); assert.ok(O.render(wk(12), cw).includes('opi.weekAll(12)'));
  const saved = wk(3); delete saved.week.split; assert.ok(O.render(saved, cw).includes('opi.weekAll(3)'), 'a report saved before the split still shows');
  deq([r.name, r.corp, r.ally], ['Test Pilot', 10, 100]);
  // names to ask ESI for: companions, groups, corporation and alliance, ships data/ships.js lacks
  const ids = O.wanted(r, (ty) => ty in GROUP, () => true);
  deq(ids.sort((a, b) => a - b), [2, 3, 10, 30, 100]);
  // systems the map does not know (wormhole space) are named too, so they read as J-codes, not numbers
  const off = O.wanted(r, (ty) => ty in GROUP, (id) => id !== 30000142);
  deq(off.sort((a, b) => a - b), [2, 3, 10, 30, 100, 30000142]);
  const t = (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : '');
  r.names[30000142] = 'J123456';
  const html = O.render(r, { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' });
  assert.ok(html.includes('href="https://zkillboard.com/system/30000142/"') && html.includes('>J123456</a>') && !html.includes('#30000142'), 'named and linked to zKillboard');
});

test('own ships are counted apart by fight size: a big fleet\'s handed-out hull is not the pilot\'s main ship', () => {
  const fleet = (n, t) => km(100 + n, t, { character_id: 6, corporation_id: 60, ship_type_id: 11393 },
    [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 17738 }].concat(Array.from({ length: 40 }, (_, i) => ({ character_id: 500 + i, corporation_id: 50, ship_type_id: 17738 }))));
  const r = O.analyze('character', ME, STATS, KMS.concat([fleet(1, '2026-12-16T10:00:00Z'), fleet(2, '2026-12-15T10:00:00Z'), fleet(3, '2026-12-14T10:00:00Z')]), NOW, ships, 0);
  deq(r.flown, [[22466, 2]], 'fights of 9 or fewer only');
  deq(r.fleetFlown, [[17738, 3]], 'the fleet hull on its own line');
  const t = (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : '');
  const html = O.render(r, { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' });
  assert.ok(html.indexOf('opi.flown') < html.indexOf('opi.fleetFlown'), 'small fights first, then fleets');
  delete r.fleetFlown;
  assert.ok(!O.render(r, { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' }).includes('opi.fleetFlown'), 'a report saved before the split still shows');
});

test('one big battle is one fight: 60 tags in it do not outweigh ten small fights', () => {
  const crowd = (n) => Array.from({ length: n }, (_, i) => ({ character_id: 5000 + i, corporation_id: 50, alliance_id: 500, ship_type_id: 17738, damage_done: 1000 }));
  const at = (d, h, m) => new Date(Date.UTC(2026, 11, d, h, m)).toISOString();
  const list = [];
  // one evening of a 200-pilot battle: 60 killmails with a tag on each, in a handed-out hull, at 03:00
  for (let i = 0; i < 60; i++) list.push(km(1000 + i, at(18, 3, i % 60), { character_id: 7000 + i, corporation_id: 70, ship_type_id: 17738 },
    [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 17738, damage_done: 5 }].concat(crowd(199)), { solar_system_id: 30000001, zkb: { totalValue: 1e8, npc: false, labels: ['loc:nullsec', '#:100+'] } }));
  // ten evenings of small fights with one friend at 20:00
  for (let d = 1; d <= 10; d++) list.push(km(2000 + d, at(d, 20, 5), { character_id: 8000 + d, corporation_id: 80, ship_type_id: 11393 },
    [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 11186, damage_done: 500 }, { character_id: 2, corporation_id: 10, alliance_id: 100, ship_type_id: 11186, damage_done: 500 }],
    { zkb: { totalValue: 1e7, npc: false, labels: ['loc:lowsec', '#:2+'] } }));
  const r = O.analyze('character', ME, STATS, list, NOW, ships, 0);
  deq([r.n, r.fights.n, r.fights.kf, r.fights.by], [70, 11, 11, true]);
  deq([r.fights.big, r.fights.tag], [60, 60], 'the tags are counted and shown as a fact');
  assert.strictEqual(r.fleet.med, 2, 'the usual fight is two pilots');
  assert.strictEqual(r.fleet.max, 200);
  deq(r.gang, [0, 10, 0, 0, 0, 0, 1], 'fight sizes, not killmails');
  deq(r.space.filter((x) => x[1]), [['lowsec', 10], ['nullsec', 1]]);
  deq(r.systems, [[30000142, 10], [30000001, 1]]);
  deq(r.withC[0], [2, 10], 'the friend first, with the fights together');
  deq(r.withG[0], ['a100', 10]);
  deq(r.flown, [[11186, 10]]);
  deq(r.fleetFlown, [[17738, 1]]);
  assert.strictEqual(r.fleet.types[0][0], 11186, 'the hull mix is the average fight');
  assert.ok(r.fleet.types[0][1] > 0.9 && r.fleet.types[1][1] < 0.1);
  deq(r.styles.map((x) => x[0]), ['small']);
  assert.strictEqual(r.events.length, 8, 'the latest fights, one row each');
  deq([r.events[0].sys, r.events[0].k, r.events[0].l], [30000001, 60, 0]);
  const t = (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : ''), cx = { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' };
  const html = O.render(r, cx);
  assert.ok(html.includes('opi.bigNote(70,60,86%,60)') && html.includes('opi.gangF(11)') && html.includes('opi.spaceF') && plain(html).includes('opi.fightKL(60,0)'));
  const zkAll = O.analyze('character', ME, Object.assign({}, STATS, { labels: { '#:2+': { shipsDestroyed: 40 }, '#:50+': { shipsDestroyed: 30 }, '#:100+': { shipsDestroyed: 30 } } }), KMS, NOW, ships, 0);
  assert.ok(O.render(zkAll, cx).includes('opi.bigAll(60%)'), 'the all-time totals say how much of them is big battles');
  // stray fire of others in a battle is no awoxing; shooting an alliance mate in a small fight is
  const label = (k, l) => Object.assign({}, k, { zkb: Object.assign({}, k.zkb, { labels: k.zkb.labels.concat(l) }) });
  const stray = O.analyze('character', ME, STATS, list.map((k, i) => (i < 9 ? label(k, ['a:awox']) : k)).concat(Array.from({ length: 8 }, (_, i) => label(km(4000 + i, at(1 + i, 9, 5), { character_id: 7100 + i, corporation_id: 70, ship_type_id: 17738 }, [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 17738 }].concat(crowd(60)), { zkb: { totalValue: 1e8, npc: false, labels: [] } }), ['awox', 'a:awox']))), NOW, ships, 0);
  assert.ok(!stray.styles.some((x) => x[0] === 'awox'), JSON.stringify(stray.styles));
  const own = O.analyze('character', ME, STATS, list.concat([km(4100, at(12, 9, 5), { character_id: 7200, corporation_id: 71, alliance_id: 100, ship_type_id: 11393 }, [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 }])]), NOW, ships, 0);
  assert.ok(own.styles.some((x) => x[0] === 'awox'));
  // one against one in high sec is a duel; the same shot at a hauler, or in null sec, is awoxing
  const mate = { character_id: 7200, corporation_id: 71, alliance_id: 100, ship_type_id: 11393 }, meA = { character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 };
  const duel = (v, l) => O.analyze('character', ME, STATS, list.concat([km(4101, at(12, 9, 5), Object.assign({}, mate, v), [meA], { zkb: { totalValue: 1e7, npc: false, labels: [l] } })]), NOW, ships, 0).styles.some((x) => x[0] === 'awox');
  deq([duel({}, 'loc:highsec'), duel({ ship_type_id: 648 }, 'loc:highsec'), duel({}, 'loc:nullsec')], [false, true, true]);
  // blown up on agreement: nothing fitted, a corvette or a shuttle, a friend's gank ship under fire from CONCORD
  const fit = [{ flag: 27, item_type_id: 2889 }], shipsN = { group: (ty) => (ty === 601 ? 237 : ships.group(ty)) };
  const staged = (v, more) => O.analyze('character', ME, STATS, list.concat([km(4103, at(12, 9, 5), Object.assign({}, mate, v), [meA].concat(more || []))]), NOW, shipsN, 0).styles.some((x) => x[0] === 'awox');
  deq([staged({ items: fit }), staged({ items: [{ flag: 5, item_type_id: 34 }] }), staged({ items: [] }), staged({ ship_type_id: 601, items: fit }), staged({ items: fit }, [{ corporation_id: 1000125, ship_type_id: 0 }])], [true, false, false, false, false]);
  assert.ok(O.render(own, cx).includes('opi.ownNote') && !O.render(stray, cx).includes('opi.ownNote'), 'what the tag does not mean is said beside it');
  // rats and guns on the killmail are no gang: alone with four of them is still alone
  const npcs = [1, 2, 3, 4].map(() => ({ faction_id: 500010, ship_type_id: 11393, damage_done: 5 }));
  const lone = O.analyze('character', ME, STATS, list.concat([km(4102, at(18, 9, 5), { character_id: 7201, corporation_id: 72, ship_type_id: 11393 }, [meA].concat(npcs))]), NOW, ships, 0);
  deq([lone.events[0].km, lone.events[0].n], [4102, 1]);
  // a brawl of three sides: a group on the same killmails that lost ships to this side is not one fought beside
  const third = { character_id: 6, corporation_id: 60, alliance_id: 600, ship_type_id: 11393 }, foe = { character_id: 7, corporation_id: 70, alliance_id: 700, ship_type_id: 11393 };
  const brawl = list.concat([1, 2, 3].map((i) => km(4200 + i, at(12 + i, 9, 5), { character_id: 7300 + i, corporation_id: 72, alliance_id: 720, ship_type_id: 11393 }, [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 }, third, foe])),
    [1, 2, 3].map((i) => km(4210 + i, at(12 + i, 9, 9), foe, [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 }, third])));
  const sides = O.analyze('character', ME, STATS, brawl, NOW, ships, 0).withG.map((x) => x[0]);
  assert.ok(sides.includes('a600') && !sides.includes('a700') && !sides.includes('a720'), JSON.stringify(sides));
  // peak hours come from fights once there are enough of them
  const more = list.concat(Array.from({ length: 10 }, (_, i) => km(3000 + i, at(1 + i, 14, 5), { character_id: 8100 + i, corporation_id: 80, ship_type_id: 11393 }, [{ character_id: ME, corporation_id: 10, ship_type_id: 11186 }])));
  const h = O.analyze('character', ME, STATS, more, NOW, ships, 0);
  assert.ok(h.fights.hours && h.hours.tot === 21, 'one count per fight in the hours');
});

test('the security status is the one ESI has now, not the one zKillboard read up to a day ago', async () => {
  const st = JSON.parse(JSON.stringify(STATS)); st.info.secStatus = -5.3;
  const run = async (answer, kind) => {
    const asked = [];
    const c = { t: (k) => k, esiPost: () => Promise.resolve([]), esiGet: (p, fresh) => { asked.push([p, fresh]); return p === '/characters/' + ME + '/' ? answer() : Promise.reject(new Error('down')); },
      zk: (u) => Promise.resolve(/\/api\/stats\//.test(u) ? st : KMS) };
    return { r: await O.fetchReport(c, { kind: kind || 'character', id: ME, name: 'X' }), asked };
  };
  const now = await run(() => Promise.resolve({ name: 'Test Pilot', security_status: -9 }));
  assert.strictEqual(now.r.sec, -9);
  deq(now.asked[0], ['/characters/' + ME + '/', true], 'past the copy the browser may keep for a day');
  assert.strictEqual((await run(() => Promise.resolve({ name: 'Test Pilot', security_status: 0 }))).r.sec, 0, 'zero is a value');
  assert.strictEqual((await run(() => new Promise((ok) => setTimeout(() => ok({ security_status: -9 }), 50)))).r.sec, -9, 'a late answer is in the whole report');
  assert.strictEqual((await run(() => Promise.reject(new Error('ESI 503')))).r.sec, -5.3, 'without ESI the value of zKillboard stays');
  assert.strictEqual((await run(() => Promise.resolve({ name: 'Test Pilot' }))).r.sec, -5.3);
  assert.ok(!(await run(() => Promise.resolve({}), 'corporation')).asked.some((x) => x[1]), 'a group has none');
});

test('older pages are read for a pilot whose newest page is mostly big battles, and only then', async () => {
  const big = (n) => Array.from({ length: n }, (_, i) => ({ character_id: 6000 + i, corporation_id: 60, ship_type_id: 11393 }));
  const page = (from, att) => Array.from({ length: 200 }, (_, i) => km(from + i, new Date(Date.UTC(2026, 11, 19) - (from + i) * 36e5).toISOString(), { character_id: 9000 + i, corporation_id: 90, ship_type_id: 11393 },
    [{ character_id: ME, corporation_id: 10, ship_type_id: 11186 }].concat(big(att))));
  const run = async (pages, kind) => {
    const asked = [];
    const c = { t: (k) => k, esiPost: () => Promise.resolve([]), zk: (u) => {
      asked.push(u);
      if (/\/api\/stats\//.test(u)) return Promise.resolve(STATS);
      const m = /\/page\/(\d+)\/$/.exec(u), n = m ? +m[1] : 1;
      return n > pages.length ? Promise.reject(new Error('down')) : Promise.resolve(pages[n - 1]);
    } };
    return { r: await O.fetchReport(c, { kind: kind || 'character', id: ME, name: 'X' }), n: asked.filter((u) => /\/page\//.test(u)).length };
  };
  const small = await run([page(0, 1)]);
  deq([small.r.n, small.n], [200, 0], 'small fights in hand: one page');
  const fleet = await run([page(0, 60), page(200, 1), page(400, 1)]);
  deq([fleet.r.n, fleet.n], [400, 1], 'big battles only: the next page, then enough');
  const line = await run([page(0, 60), page(200, 60), page(400, 60), page(600, 60), page(800, 60)]);
  deq([line.r.n, line.n], [800, 3], 'at most four pages');
  const down = await run([page(0, 60)]);
  deq([down.r.n, down.n], [200, 1], 'a failed page leaves what was read');
  const corp = await run([page(0, 60), page(200, 1)], 'corporation');
  assert.strictEqual(corp.n, 0, 'a group keeps its one page');
});

test('a lost tractor unit or depot is not a ship flown and not a fight lost', async () => {
  const ctx = { console }; ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx);
  ['app/oprisk.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  ctx.WC_SHIPS = { g: [[831], [324]], t: [[11186, 0, 'Malediction', 'Malediction'], [11393, 1, 'Retribution', 'Retribution']] };
  const at = (d) => new Date(Date.now() - d * 864e5).toISOString(), foe = [{ character_id: 7, corporation_id: 70, ship_type_id: 11393 }], me = { character_id: ME, corporation_id: 10 };
  const list = [
    km(1, at(1), Object.assign({ ship_type_id: 33475, items: [{ flag: 5 }] }, me), foe),                         // a tractor unit with loot in it
    km(2, at(5), Object.assign({ ship_type_id: 11186, items: [{ flag: 27 }] }, me), foe),
    km(3, at(6), Object.assign({ ship_type_id: 99999, items: [{ flag: 27 }] }, me), foe),                        // a ship newer than data/ships.js: it is fitted
    km(4, at(7), { character_id: 7, corporation_id: 70, ship_type_id: 33475 }, [Object.assign({ ship_type_id: 11186 }, me)])];   // theirs, shot by the pilot: still a kill
  const c = { t: (k) => k, esiPost: () => Promise.resolve([]), loadShips: () => Promise.resolve(), zk: (u) => Promise.resolve(/\/stats\//.test(u) ? STATS : list) };
  const r = await ctx.WCOpIntel.fetchReport(c, { kind: 'character', id: ME, name: 'X' });
  deq(j(r.lost).map((x) => x[0]).sort(), [11186, 99999]);
  deq([r.fights.n, r.events.length], [3, 3]);
  assert.strictEqual(r.events[0].km, 2, 'the newest record is a ship, not the unit');
});

test('ships lost while ratting or mining are told apart, and three put a mark on the pilot', async () => {
  const ctx = { console }; ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx);
  ['app/oprisk.js', 'app/opcombat.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  const g = { 22456: 541, 28665: 900, 22544: 543, 32880: 25, 11186: 831, 33475: 1250, 670: 29, 4310: 1201, 602: 25 }, mod = { 448: 52, 8427: 38, 26082: 773, 17482: 464, 25266: 737, 52694: 658, 2873: 55 };
  const types = { group: (t) => g[t] || mod[t] || 0, cat: (t) => (mod[t] ? 7 : 6) }, now = Date.now() / 1000, at = (d) => new Date((now - d * 86400) * 1000).toISOString(), CB = ctx.WCCombat;
  const foe = { character_id: 7, corporation_id: 70, ship_type_id: 11186 }, rat = (f, corp) => ({ corporation_id: corp || 1000127, faction_id: f, ship_type_id: 23000 });
  const lost = (id, d, ship, items, by, sys, bare) => ({ killmail_id: id, killmail_time: at(d), solar_system_id: sys || 30000142, victim: { character_id: ME, ship_type_id: ship, items: (items || []).map((t) => ({ flag: 27, item_type_id: t })).concat(bare ? [] : { flag: 19, item_type_id: 8427 }) }, attackers: by || [foe] });
  const list = [
    lost(1, 1, 28665, [2873], [foe, rat(500010)]), lost(2, 2, 28665, [2873], [rat(500021)]), lost(2, 2, 28665, [2873], [rat(500021)]),   // read twice
    lost(3, 3, 28665, [2873], [foe], 31000005), Object.assign(lost(4, 3.02, 33475, [], [foe], 31000005), { gear: ME }),                   // own tractor unit half an hour before
    lost(5, 4, 28665, [2873], [foe, rat(500010, 1000436)]), lost(6, 5, 28665, [2873], [foe, rat(500006)]),                                 // insurgents, CONCORD: a fight
    lost(7, 6, 28665, [2873], [rat(500021)], 32000010), lost(8, 7, 670, [], [foe, rat(500010)]), lost(9, 130, 28665, [2873], [rat(500010)]), // the Abyss, a pod, too old
    lost(10, 8, 22544, [17482]), lost(11, 9, 32880, [25266], [foe, rat(500010)]), lost(12, 10, 32880, [52694]),                            // a Venture with a cyno mines nothing
    Object.assign(lost(13, 4.01, 33475, [], [foe]), { gear: 7 }),
    // whoever comes for a ratter has the rats on the mail too: tackle, a bubbler, somebody shot there the same hour
    lost(14, 11, 28665, [2873, 448], [foe, rat(500010)]), lost(15, 12, 22456, [2873], [foe, rat(500021)]), lost(16, 13, 28665, [2873], [foe, rat(500021)], 31000009),
    { killmail_id: 17, killmail_time: at(13.02), solar_system_id: 31000009, victim: { character_id: 7, ship_type_id: 11186 }, attackers: [{ character_id: ME, ship_type_id: 28665 }] }];
  const p = CB.pve(list, ME, types, now), P = CB.PVE;
  deq([p.rat.n, p.rat.hulls, p.rat.sys, p.rat.p], [3, [[28665, 3]], 30000142, P.rat.p[3]]);
  deq([p.mine.n, p.mine.hulls.map((x) => x[0]).sort(), p.mine.p], [2, [22544, 32880], P.mine.p[2]]);
  deq(CB.pve([], ME, types, now), { rat: null, mine: null, ded: null, mis: null, aby: null, explo: null });
  // a sniper without one tank module waits for pilots, not for rats: it counts only with an own tractor unit lost there;
  // a rig is a tank too, and for a frigate the tank says nothing
  const bare = (ship, items, sys) => lost(30, 1, ship, items, [foe, rat(500021)], sys, true), n = (l) => (CB.pve(l, ME, types, now).rat || { n: 0 }).n;
  const rig = bare(4310, [2873]); rig.victim.items.push({ flag: 92, item_type_id: 26082 });
  deq([n([bare(4310, [2873])]), n([bare(4310, [2873], 31000005), Object.assign(lost(4, 1.02, 33475, [], [foe], 31000005), { gear: ME })]), n([rig]), n([lost(30, 1, 4310, [2873], [foe, rat(500021)])]), n([bare(602, [2873])]), n([lost(31, 1, 4310, [2873, 999999], [foe, rat(500021)], 0, true)]), n([Object.assign(bare(4310, [2873]), { victim: { character_id: ME, ship_type_id: 4310, items: [{ flag: 27, item_type_id: 2873 }, { flag: 19, item_type_id: 999999 }] } })])], [0, 1, 1, 1, 1, 0, 1]);
  for (const k of ['rat', 'mine']) { assert.strictEqual(P[k].p.length, P.steps.length); P[k].p.reduce((a, b) => { assert.ok(b > a); return b; }, 0); assert.ok(P[k].p[2] > 1.9 * P[k].base); }
  // the whole report: the mark, the chance beside the average, the ships
  ctx.WC_SHIPS = { g: [[900], [831]], t: [[28665, 0, 'Vargur', 'Vargur'], [11186, 1, 'Malediction', 'Malediction']] };
  const c = { t: (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : ''), esiPost: () => Promise.resolve([]), loadShips: () => Promise.resolve(), zk: (u) => Promise.resolve(/\/stats\//.test(u) ? STATS : JSON.parse(JSON.stringify(list.slice(0, 9).map((k) => { const y = Object.assign({}, k); delete y.gear; return y; })))) };
  const r = await ctx.WCOpIntel.fetchReport(c, { kind: 'character', id: ME, name: 'X' });
  assert.strictEqual(r.duet.pve.rat.n, 3); assert.ok(j(r.marks).includes('rat') && !j(r.marks).includes('mine'), j(r.marks).join());
});

test('losses at a deadspace complex or on a mission: by the hold and the NPCs on the killmail, two put a mark on the pilot', async () => {
  const ctx = { console }; ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx);
  ['app/oprisk.js', 'app/opcombat.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  const GILA = 17715, HERON = 605, BADGER = 648, DRAMIEL = 17932, KIRIN = 37458, HULK = 22544, EFFECTS = 19410, PASS = 17826, GATE = 2076, DAMSEL = 11742, BURNER = 34143, ROOKIE = 25181, BOSS = 3821, SCRAM = 448;
  const g = { [GILA]: 26, [HERON]: 25, [BADGER]: 28, [DRAMIEL]: 25, [KIRIN]: 1527, [HULK]: 543, 670: 29, 11186: 831, 448: 52, 8427: 38, 17482: 464 }, types = { group: (t) => g[t] || 0, cat: () => 7 };
  const now = Date.now() / 1000, CB = ctx.WCCombat, P = CB.PVE, foe = { character_id: 7, ship_type_id: 11186 }, npc = (t) => ({ corporation_id: 1000127, ship_type_id: t }); let id = 1;
  const lost = (d, ship, hold, by, fit, sys) => ({ killmail_id: id++, killmail_time: new Date((now - d * 86400) * 1000).toISOString(), solar_system_id: sys || 30000142, attackers: by || [foe],
    victim: { character_id: ME, ship_type_id: ship, items: (fit || []).concat(8427).map((t) => ({ flag: 19, item_type_id: t })).concat((hold || []).map((t) => (Array.isArray(t) ? { flag: 5, item_type_id: 3467, items: t.map((x) => ({ flag: 0, item_type_id: x })) } : { flag: 5, item_type_id: t }))) } });
  const of = (...l) => { const p = CB.pve(l, ME, types, now); return [p.ded && p.ded.by, p.mis && p.mis.by].map((x) => (x ? j(x) : 0)); };
  deq(of(lost(1, GILA, [EFFECTS, PASS])), [[1, 1, 0], 0], 'two traces, one loss'); deq(CB.pve([lost(1, GILA, [EFFECTS, PASS])], ME, types, now).ded.n, 1);
  deq(of(lost(1, GILA, [[EFFECTS]])), [[1, 0, 0], 0], 'inside a container in the hold'); deq(of(lost(1, GILA, [], [foe, npc(BOSS)])), [[0, 0, 1], 0]);
  deq(of(lost(1, BADGER, [EFFECTS]), lost(2, HERON, [EFFECTS], [foe], [SCRAM]), lost(3, 670, [EFFECTS]), lost(4, GILA, [EFFECTS], [foe], [], 32000010), lost(130, GILA, [EFFECTS])), [0, 0], 'a hauler, a hunter, no ship, the Abyss, too long ago');
  deq(of(lost(1, GILA, [GATE]), lost(2, GILA, [DAMSEL])), [0, [0, 2]], 'the plain gate key is one of missions'); deq(of(lost(1, BADGER, [DAMSEL])), [0, 0]);
  deq(of(lost(1, DRAMIEL, [], [npc(BURNER)], [SCRAM]), lost(2, KIRIN, [], [npc(BURNER)])), [0, [2, 0]], 'nobody else is shot by them: any hull and fit'); deq(of(lost(1, DRAMIEL, [], [npc(ROOKIE)])), [0, 0], 'the first fights of a new pilot');
  deq(of(lost(1, HULK, [DAMSEL, EFFECTS], [foe], [17482])), [0, 0], 'a miner'); deq(of(lost(1, GILA, [], [{ character_id: 9, ship_type_id: BURNER }])), [0, 0], 'a pilot is no NPC');
  // bubbles, control towers and ships without a pilot are attackers as well, and some of their numbers lie between those of the NPCs
  ctx.window = ctx; vm.runInContext(read('data/ships.js'), ctx);
  for (const t of [12198, 12199, 12200, 12235, 12236, 16213, 33475, 35832].concat(j(ctx.WC_SHIPS.t).map((x) => x[0]))) { const p = CB.pve([lost(1, GILA, [], [foe, { corporation_id: 9, ship_type_id: t }])], ME, types, now); assert.ok(!p.ded && !p.mis, 'attacker ' + t); }
  for (const k of ['ded', 'mis']) assert.ok(P[k].marked > 20 * P[k].base);
  // the marks, from two on, and the lines with what they stand on
  ctx.WC_SHIPS = { g: [[26], [831], [25]], t: [[GILA, 0, 'Gila', 'Gila'], [11186, 1, 'Malediction', 'Malediction'], [DRAMIEL, 2, 'Dramiel', 'Dramiel']] };
  const go = async (list) => { const c = { t: (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : ''), esiPost: () => Promise.resolve([]), loadShips: () => Promise.resolve(), zk: (u) => Promise.resolve(/\/stats\//.test(u) ? STATS : j(list)) }; return ctx.WCOpIntel.fetchReport(c, { kind: 'character', id: ME, name: 'X' }); };
  const two = await go([lost(1, GILA, [EFFECTS]), lost(2, GILA, [PASS]), lost(3, DRAMIEL, [], [npc(BURNER)])]);
  assert.ok(j(two.marks).includes('ded') && !j(two.marks).includes('mis'), j(two.marks).join()); assert.strictEqual(two.duet.pve.mis.n, 1, 'one is a line in the report, no mark');
});

test('ships lost to NPCs in the Abyss, and with an analyzer fitted, make the Abyss runner and the explorer', async () => {
  const ctx = { console }; ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx);
  ['app/oprisk.js', 'app/opcombat.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  const GILA = 17715, HERON = 605, PROSPECT = 33697, RELIC = 22177, HARVESTER = 5279, LOOT = 20412, AD = 32000010, TUT = 34000005;
  const g = { [GILA]: 26, [HERON]: 25, [PROSPECT]: 1283, 670: 29, 11186: 831, [RELIC]: 538, [HARVESTER]: 737, 47957: 1766 }, types = { group: (t) => g[t] || 0, cat: () => 7 };
  const now = Date.now() / 1000, CB = ctx.WCCombat, P = CB.PVE, foe = { character_id: 7, ship_type_id: 11186 }, rat = { corporation_id: 1000127, ship_type_id: 47957 }; let id = 1;
  const lost = (d, ship, sys, by, fit, hold) => ({ killmail_id: id++, killmail_time: new Date((now - d * 86400) * 1000).toISOString(), solar_system_id: sys || 30000142, attackers: by || [foe],
    victim: { character_id: ME, ship_type_id: ship, items: (fit || []).map((t) => ({ flag: 19, item_type_id: t })).concat((hold || []).map((t) => (Array.isArray(t) ? { flag: 5, item_type_id: 3467, items: t.map((x) => ({ flag: 0, item_type_id: x })) } : { flag: 5, item_type_id: t }))) } });
  const of = (...l) => { const p = CB.pve(l, ME, types, now); return [p.aby ? p.aby.n : 0, p.explo ? [p.explo.n, p.explo.by[0]] : 0].map(j); };
  deq(of(lost(1, GILA, AD, [rat]), lost(2, GILA, AD, [rat])), [2, 0]); deq(of(lost(1, GILA, AD, [foe]), lost(2, GILA, AD, [foe, rat]), lost(3, 670, AD, [rat]), lost(130, GILA, AD, [rat])), [0, 0], 'players fighting there, a capsule, too long ago');
  deq(of(lost(1, HERON, 0, [foe], [RELIC]), lost(2, HERON, 0, [rat], [RELIC], [LOOT]), lost(3, GILA, 0, [foe], [RELIC], [[LOOT]])), [0, [3, 2]], 'any hull, whoever shot it, finds in a container too');
  deq(of(lost(1, HERON), lost(2, HERON, 0, [foe], [], [RELIC, LOOT])), [0, 0], 'no analyzer fitted: the hull or one in the hold says nothing'); deq(of(lost(1, HERON, TUT, [rat]), lost(2, HERON, TUT, [rat])), [0, 0], 'the tutorial is not the Abyss');
  deq(of(lost(1, HERON, AD, [rat], [RELIC])), [1, 0], 'one or the other'); const both = CB.pve([lost(1, PROSPECT, 0, [foe], [RELIC, HARVESTER])], ME, types, now); assert.ok(both.mine.n === 1 && both.explo.n === 1);
  assert.strictEqual(CB.pve([lost(1, GILA, AD, [rat])], ME, types, now).aby.sys, 0, 'a pocket is no place to go to'); for (const k of ['aby', 'explo']) assert.ok(P[k].marked > 5 * P[k].base && !P[k].p);
  assert.strictEqual(/LOOT = spans\('([^']+)'\)/.exec(read('app/opcombat.js'))[1], /LOOT = set\('([^']+)'\)/.exec(read('app/localact.js'))[1], 'one list of finds');
  // the marks from two on, drawn as records, and their lines
  ctx.WC_SHIPS = { g: [[26], [831], [25]], t: [[GILA, 0, 'Gila', 'Gila'], [11186, 1, 'Malediction', 'Malediction'], [HERON, 2, 'Heron', 'Heron']] }; ctx.WC_COMBAT = { items: { [RELIC]: [538] } };
  const go = async (list) => { const c = { t: (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : ''), esiPost: () => Promise.resolve([]), loadShips: () => Promise.resolve(), loadScript: () => Promise.resolve(), zk: (u) => Promise.resolve(/\/stats\//.test(u) ? STATS : j(list)) }; return ctx.WCOpIntel.fetchReport(c, { kind: 'character', id: ME, name: 'X' }); };
  const two = await go([lost(1, GILA, AD, [rat]), lost(2, HERON, 0, [foe], [RELIC]), lost(3, HERON, 0, [foe], [RELIC])]);
  assert.ok(j(two.marks).includes('explo') && !j(two.marks).includes('aby'), j(two.marks).join()); assert.strictEqual(two.duet.pve.aby.n, 1);
});

test('a group report counts its members, and outside groups only', () => {
  const r = O.analyze('alliance', 100, STATS, KMS, NOW, ships, 0);
  deq(r.withC, [[1001, 2], [2, 2]], 'members, by the fights they were in');
  deq(r.withG, [['c30', 1]], 'outside groups');
  deq(r.flown, [[11186, 2], [22466, 2]]);
});

test('skill: small-gang kill/loss, ISK, solo, record and age, with a grade only on enough data', () => {
  const s = O.skill(STATS, 'character', NOW);
  deq(s.f.map((x) => x.k), ['sg', 'isk', 'solo', 'exp', 'age']);
  deq(s.f.map((x) => x.m), [35, 25, 15, 15, 10]);
  deq(s.f[0].v, ['5.9', 420, 70], 'small-gang kill/loss with its counts');
  assert.ok(s.score >= 60 && s.tier >= 4, 'a 6:1 small-gang pilot is skilled or better: ' + s.score);
  const rookie = O.skill({ shipsDestroyed: 12, shipsLost: 40, iskDestroyed: 1e8, iskLost: 9e8, labels: { '#:1': { shipsLost: 10 }, '#:2+': { shipsDestroyed: 3, shipsLost: 20 } }, info: { birthday: '2026-10-01T00:00:00Z' } }, 'character', NOW);
  assert.strictEqual(rookie.tier, 1, 'rookie: ' + rookie.score);
  assert.strictEqual(O.skill({ shipsDestroyed: 5, shipsLost: 3 }, 'character', NOW).tier, 0, 'too little data: no grade');
  const corp = O.skill(STATS, 'corporation', NOW);
  assert.ok(!corp.f.some((x) => x.k === 'age'), 'a group has no character age');
  assert.ok(corp.score >= 0 && corp.score <= 100);
});

test('a report is in EVE time in every language, one kept from before 5.2.1 too (owner, 2026-12-23)', () => {
  const w = { t: (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : ''), num: String, lang: () => 'ko', ago: () => 'now', sysLink: () => '' };
  const r = O.analyze('character', ME, STATS, KMS, NOW, ships), kept = Object.assign(JSON.parse(JSON.stringify(r)), { off: 540, hours: JSON.parse(JSON.stringify(O.hours(STATS.activity, 540))) });
  assert.strictEqual(r.hours.peak, 20, 'Sunday 20 to 23 EVE time');
  const now = O.render(r, w), then = O.render(kept, w), card = (h) => h.slice(h.indexOf('opi-s-hours'), h.indexOf('opi-s-hours') + 1500);
  assert.ok(card(now).includes('opi.eve') && !/opi\.kst|opi\.jst/.test(now + then));
  assert.strictEqual(card(then), card(now), 'the Korean hours of an older version are turned back');
  O.render(kept, w); assert.strictEqual(kept.hours.peak, 20, 'once, not at every drawing');
});

test('the grid of active hours can be turned by an offset; the busiest three hours and days', () => {
  const h = O.hours(STATS.activity, 540);   // KST
  // Sunday 20-22 UTC is Monday 05-07 KST; Wednesday 01 UTC is Wednesday 10 KST
  deq([h.grid[1][5], h.grid[1][6], h.grid[1][7], h.grid[3][10]], [10, 30, 20, 5]);
  assert.strictEqual(h.peak, 5);
  assert.strictEqual(Math.round(h.share * 100), 92);
  deq(Array.from(h.top), [1, 3]);
  assert.strictEqual(O.hours({}, 0), null);
  const back = O.hours({ 0: { 2: 4 } }, -300);   // UTC-5: Sunday 02 UTC is Saturday 21
  assert.strictEqual(back.grid[6][21], 4);
});

test('fighting style tags come from the share of kills by gang size and place', () => {
  const st = O.styles(STATS).map((x) => x[0]);
  deq(st, ['solo', 'small']);
  const blob = O.styles({ shipsDestroyed: 100, labels: { '#:50+': { shipsDestroyed: 60 }, '#:10+': { shipsDestroyed: 40 }, capinv: { shipsDestroyed: 30 } } }).map((x) => x[0]);
  deq(blob, ['blob', 'cap']);
  deq(O.styles({}), []);
});

test('faction warfare goes by the militia on the pilot\'s killmails: zKillboard labels no kill of the Angels or the Guristas', () => {
  const at = (n, fac, mine, foe) => Array.from({ length: n }, (_, i) => km(100 * fac % 7919 + i, new Date(NOW - (i + (mine || 0)) * 3 * 3600e3).toISOString(), { character_id: 50 + i, corporation_id: 50, ship_type_id: 11393, faction_id: foe === undefined || i < foe ? 500002 : undefined },
    [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 22466, faction_id: fac || undefined }]));
  const run = (kms) => O.analyze('character', ME, STATS, kms, NOW, ships), tag = (r) => j(r.styles).filter((x) => x[0] === 'fw');
  const a = run(at(12, 500011)); deq(a.mil, [500011, 12, 12, 12]); deq(tag(a), [['fw', 1]]);
  const mixed = at(10, 500001);
  mixed[0].attackers.push({ ...mixed[0].attackers[0], character_id: 888, faction_id: 500003 });
  deq(O.analyze('corporation', 10, STATS, mixed, NOW, ships).mil, [500001, 10, 10, 10]);
  const idle = run(at(12, 500003, 0, 1)); deq(idle.mil, [500003, 12, 12, 1]); deq(tag(idle), [], 'enlisted, but the fights are others: highsec gankers do that');
  deq(run(at(12, 500002)).mil, [500002, 12, 12, 0], 'their own militia is no enemy');
  assert.strictEqual(run(at(12, 0)).mil, null); assert.strictEqual(run(at(4, 500011)).mil, null, 'four killmails are too few');
  const left = run(at(6, 0).concat(at(12, 500010, 6))); assert.strictEqual(left.mil, null, 'the newest killmails are without it: they left');
  assert.strictEqual(run(at(12, 500021)).mil, null, 'no militia');
});

test('a ganker: how many kills were highsec ganks and how many losses went to CONCORD stands beside the skill estimate', () => {
  const st = (g, c) => Object.assign({}, STATS, { labels: Object.assign({}, STATS.labels, { 'loc:highsec': { shipsDestroyed: 500 }, 'loc:lowsec': {}, ganked: { shipsDestroyed: g }, concord: { shipsLost: c } }) }), gk = (g, c) => O.analyze('character', ME, st(g, c), KMS, NOW, ships).gk;
  deq(gk(450, 62), [0.75, 62, 0.62]); deq(gk(450, 0), [0.75, 0, 0]); deq(gk(0, 30), [0, 30, 0.3]);
  assert.strictEqual(gk(100, 5), null);
  const partial = st(0, 10);
  delete partial.shipsLost;
  assert.strictEqual(O.analyze('character', ME, partial, KMS, NOW, ships).gk, null);
  partial.shipsLost = 9;
  assert.strictEqual(O.analyze('character', ME, partial, KMS, NOW, ships).gk, null);
});

test('ganked outside highsec does not count on the skill card', () => {
  const st = { shipsDestroyed: 20, labels: { ganked: { shipsDestroyed: 7 }, 'loc:nullsec': { shipsDestroyed: 20 } } };
  const run = (l) => O.analyze('character', ME, st, l, NOW, ships).gk;
  assert.strictEqual(run([]), null);
  st.labels['loc:highsec'] = { shipsDestroyed: 6 };
  st.labels['loc:nullsec'].shipsDestroyed = 14;
  deq(run([]), [0.3, 0, 0]);
  const l = Array.from({ length: 20 }, (_, i) => ({ ...KMS[0], killmail_id: i + 1, zkb: { labels: i < 7 ? ['ganked', 'loc:nullsec'] : i < 13 ? ['loc:highsec'] : ['loc:nullsec'] } }));
  assert.strictEqual(run(l), null);
  l.forEach((k, i) => { k.killmail_time = new Date(NOW - i * 36e5).toISOString(); });
  assert.ok(!O.analyze('character', ME, st, l, NOW, ships).styles.some((x) => x[0] === 'gank'));
});

test('tech 1 logistics and e-war hulls have their role in a report without the hull model', () => {
  const t = { group: (ty) => ({ 625: 26, 632: 26, 621: 26 })[ty] || 0 }, one = (ship, i) => km(900 + i, new Date(NOW - i * 5 * 3600e3).toISOString(), { character_id: 60, corporation_id: 60, ship_type_id: 11393 }, [{ character_id: ME, corporation_id: 10, ship_type_id: ship }]);
  deq(O.analyze('character', ME, STATS, [625, 632, 621].map(one), NOW, t).roles.map((x) => x[0]).sort(), ['dps', 'ewar', 'logi']);
});

test('names: exact ESI names, tickers from zKillboard search, groups first for a capitalised ticker', () => {
  assert.strictEqual(O.clean('  [GORYN] '), 'GORYN');
  assert.strictEqual(O.clean('<FRT>'), 'FRT');
  const auto = [{ id: 98567606, name: 'Goryn Clade [GORYN]', type: 'corporation' }, { id: 98627541, name: 'Gorynych Corporation', type: 'corporation' },
    { id: 30000142, name: 'Jita (The Forge)', type: 'system' }];
  deq(O.candidates('goryn', {}, auto), [{ kind: 'corporation', id: 98567606, name: 'Goryn Clade [GORYN]' }]);
  const both = O.candidates('GORYN', { characters: [{ id: 2114028869, name: 'Goryn' }], corporations: [{ id: 98567606, name: 'Goryn Clade' }] }, auto);
  deq(both.map((x) => x.kind), ['corporation', 'character'], 'ticker typed in capitals: the group first');
  deq(O.candidates('Goryn', { characters: [{ id: 2114028869, name: 'Goryn' }] }, []).map((x) => x.kind), ['character']);
  assert.strictEqual(O.candidates('gory', {}, auto.slice(0, 2)).length, 2, 'no exact match: the search list to pick from');
  assert.strictEqual(O.candidates('jita', {}, auto.slice(2)).length, 0, 'systems are not targets');
});

test('three pilots and one corporation or alliance per device between two downtimes (11:00 EVE time)', () => {
  const store = {};
  const c = (who) => ({ sso: { current: () => who }, load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); } });
  const a = { id: 1, name: 'A' }, b = { id: 2, name: 'B' };
  assert.strictEqual(O.day(Date.UTC(2026, 11, 20, 10, 59)), '2026-12-19', 'before downtime: still the day before');
  assert.strictEqual(O.day(Date.UTC(2026, 11, 20, 11, 0)), '2026-12-20', 'the day turns at downtime');
  deq(O.gate(c(null), NOW), { ok: false, why: 'login' });
  assert.strictEqual(O.gate(c(a), NOW).ok, true);
  deq(O.LIMIT, { pilot: 3, group: 1 }, 'the numbers the owner set (2026-12-23)');
  const left = (x) => { const g = O.gate(c(x), NOW); return [g.pilot, g.group]; };
  assert.ok(O.spend(c(a), a, NOW, 'character7'));   // 08:00 EVE time
  deq(left(a), [2, 1]);
  assert.ok(O.spend(c(a), a, NOW, 'character7'));
  deq(left(a), [2, 1], 'the same target again is not counted twice');
  assert.ok(O.spend(c(a), a, NOW, 'alliance7'));
  deq(left(a), [2, 0], 'corporations and alliances have one between them');
  assert.strictEqual(O.spend(c(a), a, NOW, 'corporation7'), false);
  assert.strictEqual(O.gate(c(a), NOW, 'corporation7').ok, false);
  assert.strictEqual(O.gate(c(a), NOW, 'alliance7').ok, true, 'the counted one may be read again');
  assert.strictEqual(O.gate(c(a), NOW, 'character9').ok, true, 'and pilots go on');
  assert.strictEqual(O.gate(c(a), NOW).ok, true);
  assert.ok(O.spend(c(a), a, NOW, 'character9')); assert.ok(O.spend(c(a), a, NOW, 'character10'));
  assert.strictEqual(O.gate(c(a), NOW).why, 'used');
  assert.strictEqual(O.spend(c(a), a, NOW, 'character8'), false, 'no fourth one, from another tab either');
  assert.strictEqual(O.gate(c(a), NOW, 'character8').ok, false);
  assert.strictEqual(O.gate(c(a), NOW, 'character7').ok, true, 'a counted target may be read again');
  assert.strictEqual(O.gate(c(a), Date.UTC(2026, 11, 20, 10, 59)).why, 'used', 'still used just before downtime');
  deq(left(b), left(a), 'another character on the device goes on with the same count');
  const after = Date.UTC(2026, 11, 20, 11, 1);
  deq([O.gate(c(a), after).pilot, O.gate(c(a), after).group], [3, 1], 'open again after downtime');
  O.spend(c(b), b, after, 'character7');
  deq(JSON.parse(store.opiUsed), { 2: { d: '2026-12-20', l: ['character7'] } }, 'old days are dropped');
  store.opiUsed = JSON.stringify({ 3: '2026-12-21' });   // as 5.0.2 kept it
  assert.strictEqual(O.gate(c({ id: 3, name: 'C' }), after + 864e5).pilot, 2, 'one used before the update is one used');
  assert.strictEqual(O.untilReset(Date.UTC(2026, 11, 20, 10, 30)), 30 * 60000);
  assert.strictEqual(O.untilReset(Date.UTC(2026, 11, 20, 11, 30)), 23.5 * 3600000);
  assert.ok(!/admin/i.test(read('app/opintel.js')), 'no admin exemption');
});

test('the report draws every section and escapes names from the records', () => {
  const r = O.analyze('character', ME, Object.assign({}, STATS, { info: Object.assign({}, STATS.info, { name: '<img src=x onerror=alert(1)>' }) }), KMS, NOW, ships);
  r.names[2] = '<b>evil</b>';
  const text = JSON.parse(read('app/i18n.js').match(/'util\.opi': (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  assert.strictEqual(text.length, 7);
  const c = { t: (k) => k, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' };
  const html = O.render(r, c);
  ['skill', 'hours', 'style', 'ships', 'with', 'fleet', 'recent', 'known'].forEach((s) => assert.ok(html.includes('opi-s-' + s), s));
  assert.ok(!html.includes('<img src=x') && html.includes('&lt;img src=x'), 'pilot name escaped');
  assert.ok(!html.includes('<b>evil') && html.includes('&lt;b&gt;evil'), 'companion name escaped');
  assert.ok(html.includes('https://zkillboard.com/kill/2/'), 'killmail links');
  assert.ok(/class="opi-grade opi-t[0-5]"><b>opi\.tier[0-5]<\/b>/.test(html), 'the grade');
});

test('sections with nothing to say come last, so they leave no holes between the full ones', () => {
  const r = O.analyze('character', ME, STATS, KMS.slice(2, 3), NOW, ships, 0);   // one loss: no kills, no companions
  const html = O.render(r, { t: (k) => k, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' });
  const order = [...html.matchAll(/<section class="opi-sec opi-s-(\w+)[^"]*"/g)].map((m) => [m[1], /opi-none/.test(m[0])]);
  const first = order.findIndex((x) => x[1]);
  assert.ok(first > 0 && order.slice(first).every((x) => x[1]), JSON.stringify(order));
  assert.ok(order.some((x) => x[0] === 'fleet' && x[1]) && order.some((x) => x[0] === 'recent' && !x[1]));
  deq(order.map((x) => x[0]).sort(), ['fleet', 'hours', 'known', 'recent', 'ships', 'skill', 'style', 'with'], 'every section is still there');
});

test('which corporation and alliance a pilot is in is shown as a record; only what is worked out is marked an estimate', () => {
  const src = read('app/opintel.js'), kind = /var KIND = \{([^}]*)\}/.exec(src)[1];
  assert.ok(!/\bgroup:/.test(kind), 'membership is a record'); assert.ok(/\brel: 'est'/.test(kind) && /\bholes: 'est'/.test(kind) && /\bfly: 'est'/.test(kind));
  assert.match(src, /T\(older \? 'opg\.older' : 'opi\.docHead'\)\) \+ ' <span class="opi-tag opi-guess">' \+ esc\(T\('opi\.est'\)\)/, 'the doctrines are');
  assert.ok(!/'opi\.s\.group': \[[^\]]*(추정|estimate)/.test(read('app/i18n.js')));
});

test('friend and enemy, won and lost, killed and lost are told apart by colour as well as by word', () => {
  const r = O.analyze('character', ME, STATS, KMS, NOW, ships, 0), c = { t: (k, ...a) => a.length ? k + '(' + a.join(',') + ')' : k, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' };
  r.duet = { g: 'a100', pack: '20261220', docs: [], tk: {}, side: { a7: 'e', a8: 'f' },
    rel: { from: '20260601', enemies: [{ g: 'a7', l: 'e', recent: true, was: 'm', co: 1, hit: 125, same: 0, opp: 9 }], friends: [{ g: 'a8', l: 'f', recent: true, was: 'f', co: 239, hit: 0, same: 9, opp: 0 }] },
    bat: [{ g: 'a7', n: 35, w: 22, d: 6, l: 7, iskK: 69, iskL: 31 }],
    holes: [{ sys: 31000101, n: 3, cls: 'C2', res: [['a7', 0, 49, '20261220'], ['a100', 0, 16, '20261220'], ['a55', 0, 3, '20261220']] }] };
  const h = O.render(r, c), at = (x) => { assert.ok(h.includes(x), x); return h.indexOf(x); };
  // the word itself is coloured in the heading, and its groups stand in a block of the same colour
  const e = at('<div class="opi-side opi-side-e">'), f = at('<div class="opi-side opi-side-f">');
  assert.ok(at('opi.relEnemy(<b class="opi-c opi-c-e">opi.relL.e</b>)') > e && at('opi.relFriend(<b class="opi-c opi-c-f">opi.relL.f</b>)') > f);
  assert.ok(h.slice(e, f).includes('/alliance/7/') && h.slice(e, f).includes('>125<') && !h.slice(e, f).includes('/alliance/8/') && e < f, 'enemies first, each group in its block');
  at('opi.bat(35,<b class="opi-c opi-c-g">69%</b>)');
  at('<b class="opi-c opi-c-g">opi.n.w(22)</b><b class="opi-c opi-c-m">opi.n.d(6)</b><b class="opi-c opi-c-r">opi.n.l(7)</b>');
  // those seen most in a wormhole: enemy, own group, and nothing for a group of which nothing is known
  const res = h.slice(h.indexOf('opi-holes'));
  assert.match(res, /<li><b class="opi-c opi-c-e">opi\.relL\.e<\/b> <a[^>]*\/alliance\/7\//);
  assert.match(res, /<li><b class="opi-c opi-c-f">opi\.own<\/b> <a[^>]*\/alliance\/100\//);
  assert.match(res, /<li><a[^>]*\/alliance\/55\//);
  // ships and ISK as one bar each, what was destroyed from the left and what was lost from the right
  const head = h.split('</header>')[0];
  assert.match(head, /opi\.du\.ships<\/span><b>86%<\/b><\/div><div class="opi-du-r"><b class="opi-c opi-c-g">600<\/b><span class="opi-du-b" aria-hidden="true"><i class="w" style="flex-grow:0\.857"><\/i><i class="l" style="flex-grow:0\.143"><\/i><\/span><b class="opi-c opi-c-r">100<\/b>/);
  assert.match(head, /opi\.du\.isk<\/span><b>90%<\/b>/);
  assert.ok(!/[\u0002\u0003]/.test(h), 'no mark is left in the text');
  // a name cannot make a mark of its own
  r.name = '\u0002e<i>x</i>\u0003'; assert.ok(!O.render(r, c).includes('<i>x</i>'));
  const css = read('app/map.css'); assert.strictEqual((css.match(/^ {2}--friend: #/gm) || []).length, 3, 'a friend colour in every theme');
});

test('how many alts fly along and how many people that leaves: likely alts, the fullest killmail of each fight, recent fights', () => {
  const NOW2 = Date.UTC(2026, 11, 20), A = [2, 3, 4], kill = (i, who, h, extra) => km(500 + i, new Date(NOW2 - i * 864e5 + (h || 0) * 6e4).toISOString(), { character_id: 900 + i, ship_type_id: 11393 }, who.map((x) => ({ character_id: x, ship_type_id: 11393 })).concat({ ship_type_id: 1, corporation_id: 1000125 }), extra);
  const list = [];
  for (let i = 1; i <= 6; i++) list.push(kill(i, [ME, 2, 3, 4, 50, 51]), kill(20 + i, [ME, 2], 0));   // four own and two others; then a pair
  list.push(kill(40, [ME, 60, 61, 62]), kill(41, [ME]));
  const w = O.crewOf(list, ME, A, NOW2);
  deq([w.n, w.w, w.alts, w.people], [14, 12, 2, 2]);
  // a second killmail of the same fight with fewer pilots changes nothing; losses and NPC killmails are no fights won
  const more = list.concat(Object.assign(kill(1, [ME, 2], 5), { killmail_id: 990 }), km(991, new Date(NOW2 - 9 * 864e5).toISOString(), { character_id: ME, ship_type_id: 11393 }, [{ character_id: 7 }]), kill(12, [ME, 2, 3, 4], 0, { zkb: { npc: true } }));
  deq(O.crewOf(more, ME, A, NOW2), w);
  deq(O.crewOf(list, ME, [], NOW2), null, 'no alts, nothing to say');
  deq(O.crewOf(list.slice(0, 4), ME, A, NOW2), null, 'too few fights');
  deq(O.crewOf(list, ME, A, NOW2 + 400 * 864e5), null, 'old fights say nothing about now');
  assert.match(read('app/opintel.js'), /r\.crew = crewOf\(kms, r\.id, r\.mbx\.alts\.filter\(function \(x\) \{ return x\.level === 'high'; \}\)/, 'the likely alts only');
});

test('likely alts whose own page was not read yet are read before the chance to come is worked out', async () => {
  const asked = [], page = [{ killmail_id: 5, killmail_time: '2026-12-01T00:00:00Z' }], old = [{ killmail_id: 1, killmail_time: '2026-11-01T00:00:00Z' }];
  const c = { zk: (u) => { asked.push(+/characterID\/(\d+)/.exec(u)[1]); return asked.length === 2 ? Promise.reject(new Error('503')) : Promise.resolve(page); } };
  const alt = (id, level) => ({ id, level }), r = { kind: 'character', id: ME, mbx: { alts: [alt(11, 'high'), alt(12, 'high'), alt(13, 'maybe'), alt(14, 'high'), alt(15, 'high')] } }, full = { [ME]: 1, 11: 1 };
  const x = await O.altPages(c, r, old, full);
  deq(asked, [12, 14, 15], 'the likely ones not read so far, nobody twice');
  deq(x.all.map((k) => k.killmail_id), [1, 5, 5]); deq(Object.keys(x.full).map(Number).sort((a, b) => a - b), [11, 12, 15, ME], 'a page that fails leaves that alt without a chance');
  deq(Object.keys(full).length, 2, 'the pages the estimate was tuned on stay as they were');
  asked.length = 0; await O.altPages(c, Object.assign({}, r, { kind: 'corporation' }), old, full); await O.altPages(c, r, old, {}); deq(asked, []);
  const crowd = { kind: 'character', id: ME, mbx: { alts: Array.from({ length: 12 }, (_, i) => alt(50 + i, 'high')) } };
  await O.altPages(c, crowd, old, { [ME]: 1 }); assert.strictEqual(asked.length, 6, 'no more than six pages');
});

test('the report comes as slides of three cards, one shown, each of them a picture of its own', () => {
  const r = O.analyze('character', ME, STATS, KMS, NOW, ships, 0), c = { t: (k) => k, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' };
  const html = O.render(r, c), parts = html.split('<div class="opi-slide"').slice(1), cards = parts.map((x) => x.split('<section class="opi-sec').length - 1);
  assert.ok(parts.length >= 3);
  deq(parts.filter((x) => !/^ data-slide="\d+" hidden>/.test(x)).length, 1, 'one slide is open');
  parts.forEach((x, i) => { if (i < parts.length - 1 || !x.includes(' opi-none')) assert.ok(cards[i] <= 3 && cards[i] > 0, 'slide ' + i + ': ' + cards[i]); });
  deq((html.match(/data-opi-at="/g) || []).length, parts.length, 'a numbered button for each');
  const none = cards.length && parts[parts.length - 1].split('<section class="opi-sec').slice(1), blank = none.filter((x) => x.slice(0, 80).includes(' opi-none')).length, n = parts.length;
  if (blank === none.length && n > 2) assert.ok(cards[n - 2] % 3 === 0 || cards[n - 2] + blank > 3, 'cards with nothing to say join the slide before when they fit');
  assert.ok(html.includes('data-opi-shot="copy"') && html.includes('data-opi-shot="save"'));
  assert.ok(html.indexOf('opi-top') < html.indexOf('opi-nav') && html.indexOf('opi-nav') < html.indexOf('opi-slide'), 'the pilot stays on top of every slide');
  // the picture leaves out what cannot be used in it
  assert.match(read('app/opintel.js'), /querySelectorAll\('details,\.opi-mod-name,\.opi-more,\.opi-peek,\.opi-cover button'\)/);
});

test('every analysis text is in all seven languages with the same placeholders', () => {
  const src = read('app/i18n.js'), js = read('app/opintel.js') + read('app/map.js');
  const rows = {};
  const twice = [];
  for (const m of src.matchAll(/^ {4}'(opi\.[^']+)': \[(.*)\],$/gm)) { if (rows[m[1]]) twice.push(m[1]); rows[m[1]] = m[2]; }
  deq(twice, [], 'no key is defined twice (the later row would win)');
  const prefixes = ['opi.mil.', 'opi.pv.', 'opi.pv.by.', 'opi.n.', 'opi.nb.', 'opi.pl.', 'opi.why.', 'opi.alv.', 'opi.s.', 'opi.r.', 'opi.k.', 'opi.v.', 'opi.sp.', 'opi.kind.', 'opi.st.', 'opi.f.', 'opi.fr.', 'opi.lord', 'opi.home', 'opi.tier', 'opi.rw.', 'opi.rel.', 'opi.rb', 'opi.slot.', 'opi.tank.', 'opi.fl.', 'opi.relL.', 'opi.q.', 'opi.sz', 'opi.py.', 'opi.tr.', 'opi.dir.', 'opi.at.', 'opi.mk.'];
  const used = [...js.matchAll(/'(opi\.[A-Za-z0-9.-]+)'/g)].map((m) => m[1]).filter((k) => !prefixes.includes(k));
  deq([...new Set(used)].filter((k) => !rows[k]), [], 'every key used is defined');
  const dyn = { 'opi.mil.': ['500001', '500002', '500003', '500004', '500010', '500011'], 'opi.s.': ['skill', 'risk', 'hours', 'style', 'ships', 'with', 'alts', 'fight', 'insight', 'cap', 'fits', 'fly', 'fleet', 'group', 'rel', 'holes', 'recent', 'known'],
    'opi.q.': ['skill', 'risk', 'hours', 'style', 'ships', 'with', 'alts', 'fight', 'insight', 'cap', 'fits', 'fly', 'fleet', 'group', 'rel', 'holes', 'src', 'limit', 'big', 'doc'],
    'opi.lord': ['0', '1', '2', 'x'], 'opi.home': ['1', '2'], 'opi.sz': ['0', '1', '2', '3', '4'], 'opi.dir.': ['up', 'down', 'flat'], 'opi.py.': ['ind', 'small', 'cruiser', 'big', 'cap', 'struct', 'pod'],
    'opi.tr.': ['win', 'solo', 'gang', 'blob', 'grow', 'final', 'dmg', 'dic', 'inty', 'ewar', 'logi', 'boost', 'bomber', 'blops', 't3c', 'cap', 'frig', 'up', 'ind', 'pcap', 'struct', 'pod', 'capup', 'blopsup', 'busy', 'home', 'hulls', 'clock'],
    'opi.pl.': ['cap', 'blops', 's', 'a'], 'opi.at.': ['1', '2', '3'], 'opi.k.': ['fc', 'streamer', 'youtuber'],
    'opi.nb.': ['main', 'fc', 'media', 'tube', 'capital', 'cyno', 'tackle', 'logi', 'command', 'ewar', 'bomber', 'covert', 'dps', 'rat', 'mine', 'ded', 'mis', 'aby', 'explo', 'alt', 'titan', 'fax', 'hauler', 'super', 'lancer', 'dic', 'blops', 'jf', 'gank', 'smart', 'solo', 'skirm', 'fleet', 'camp'],
    'opi.mk.': ['t', 'rec', 'fc', 'bio', 'cap', 'cyno', 'sortie', 'jf', 'gank', 'smart', 'role', 'solo', 'small', 'big', 'gate', 'note'],
    'opi.pv.': ['rat', 'mine', 'ratL', 'mineL', 'dedL', 'misL', 'abyL', 'exploL', 'site', 'run'], 'opi.pv.by.': ['ded0', 'ded1', 'ded2', 'mis0', 'mis1', 'explo0'],
    'opi.relL.': ['f', 'e', 'm'], 'opi.n.': ['w', 'd', 'l'], 'opi.alv.': ['high', 'maybe'],
    'opi.why.': ['made', 'join', 'joins', 'box', 'bio', 'face', 'died', 'follow', 'main', 'name', 'kin', 'sync', 'twin', 'via', 'fit', 'n', 'days', 'joined', 'set'],
    'opi.slot.': ['high', 'mid', 'low', 'rig', 'sub'], 'opi.tank.': ['shield', 'shieldB', 'shieldR', 'shieldBR', 'armor', 'armorB', 'armorR', 'armorBR', 'hull', 'mixed', 'none', 'q'],
    'opi.fl.': ['point', 'scram', 'web', 'neut', 'smartbomb', 'ecm', 'damp', 'disruptor', 'painter', 'cloak', 'covertCloak', 'cyno', 'bubble', 'links', 'mjd', 'mjfg', 'nullifier', 'remoteRep', 'stab', 'drones', 'fighters'], 'opi.tier': ['0', '1', '2', '3', '4', '5'],
    'opi.fr.': ['cyno', 'normal', 'covert', 'industrial', 'drop-normal', 'drop-covert', 'tackle'],
    'opi.f.': ['sg', 'isk', 'solo', 'exp', 'age'], 'opi.v.': ['sg', 'isk', 'solo', 'exp', 'age'], 'opi.kind.': ['character', 'corporation', 'alliance', 'ai', 'est', 'rec'],
    'opi.st.': ['solo', 'small', 'mid', 'blob', 'cap', 'gank', 'wh', 'fw', 'aby', 'awox'], 'opi.sp.': ['highsec', 'lowsec', 'nullsec', 'w-space', 'pochven', 'abyssal'],
    'opi.r.': ['dps', 'tackle', 'logi', 'command', 'ewar', 'bomber', 'capital', 'covert', 'cyno', 'other'],
    'opi.rw.': ['sgFight', 'halfKD'], 'opi.rel.': ['high', 'med', 'low'], 'opi.rb': ['1', '2', '3', '4', '5'] };
  Object.keys(dyn).forEach((p) => dyn[p].forEach((k) => assert.ok(rows[p + k], p + k)));
  for (const [k, row] of Object.entries(rows)) {
    const cells = [...row.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]);
    assert.strictEqual(cells.length, 7, k);
    assert.ok(cells.every(Boolean), k + ' has an empty language');
    const ph = (s) => [...s.matchAll(/\{\d\}/g)].map((m) => m[0]).sort().join();
    assert.ok(cells.every((s) => ph(s) === ph(cells[0])), k + ' placeholders differ');
  }
});

test('a page of its own in the utilities, read with its first visit, and shipped', () => {
  const util = read('app/util.js'), map = read('app/map.js');
  assert.match(util, /<div class="opi" id="opi" hidden><\/div>/);
  assert.match(util, /data-page="opi">' \+ opiCard\(\)/);
  assert.match(util, /opiJob = Promise\.resolve\(api\.opi\(\$\('opi'\)\)\)/);
  assert.strictEqual((util.match(/api\.opi\(/g) || []).length, 1, 'nothing reads it before the page is opened');
  assert.match(map, /opi: function \(el\) \{/);
  assert.match(map, /loadScript\('app\/opintel\.js'\)/);
  assert.match(map, /data-opi="' \+ esc\(g\.kind \+ ':' \+ g\.id\) \+ '"/, 'an Analyze button on local intel groups');
  assert.ok(webFiles().includes('app/opintel.js'), 'on the desktop list');
  assert.match(read('.github/workflows/build.yml'), /- 'app\/opintel\.js'/);
  assert.match(read('.github/workflows/pages.yml'), /'app\/opintel\.js'[,)]/, 'lazy content tag on the web');
});

test('same-owner signs: ESI birth, corp history, bio and the portrait for the candidates', async () => {
  const ctx = { console };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opmbx.js'), ctx);
  vm.runInContext(read('app/opintel.js'), ctx);
  const OI = ctx.WCOpIntel, asked = [];
  const c = {
    esiGet: (p) => { asked.push(p); if (p.includes('/11/')) return Promise.reject(new Error('down'));
      return Promise.resolve(/corporationhistory/.test(p) ? [{ corporation_id: 98000001 + 1, start_date: '2021-03-04T05:06:07Z' }] : { birthday: '2020-01-01T00:00:00Z', description: 'My  Own <b>Text</b>' + (/\/10\//.test(p) ? ' https://www.twitch.tv/some_pilot' : /\/12\//.test(p) ? ' twitch.tv/videos/123' : '') }); },
    portrait: (id) => Promise.resolve(id === 12 ? null : { ph: '00ff00ff00ff00ff', bg: 'ab'.repeat(36) })
  };
  const out = await OI.owners(c, [10, 11, 12]);
  deq(out[10], { born: 1577836800, joins: [[98000002, 1614834367]], ph: '00ff00ff00ff00ff', bg: 'ab'.repeat(36), bio: 'my own text https://www.twitch.tv/some_pilot', media: 1, chan: 'https://www.twitch.tv/some_pilot' });
  assert.ok(!out[11] || !out[11].born, 'a failed call is no data, not an error');
  deq(out[12], { born: 1577836800, joins: [[98000002, 1614834367]], bio: 'my own text twitch.tv/videos/123' }, 'a clip is no channel; a blank portrait gives no portrait sign');
  assert.ok(asked.includes('/characters/10/') && asked.includes('/characters/10/corporationhistory/'));
  assert.strictEqual(await OI.owners({}, [10]), null, 'no ESI route: no signs');
});

test('a companion in tenth place who is only out with the pilot is read and named as a possible alt; twelve pages at most', async () => {
  const ctx = { console };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opmbx.js'), ctx);
  vm.runInContext(read('app/opintel.js'), ctx);
  const OI = ctx.WCOpIntel, MB = ctx.WCMbx, now = Date.now(), DAY = 864e5, page = {}, put = (c, k) => (page[c] = page[c] || []).push(k); let id = 0;
  const fight = (d, h, who, sys) => { const k = { killmail_id: ++id, killmail_time: new Date(Math.floor(now / DAY) * DAY - d * DAY + h * 36e5).toISOString(), solar_system_id: sys, zkb: {}, victim: { character_id: 9000 + id, ship_type_id: 587 }, attackers: who.map((c) => ({ character_id: c, corporation_id: 5, ship_type_id: 587, damage_done: 10 })) }; who.forEach((c) => put(c, k)); };
  // 500 is out on every second day. 1 to 9 and 11 to 15 come along often and also fly without 500; 10 comes along less often and never flies without
  for (let d = 2; d < 60; d += 2) {
    fight(d, 15, [500].concat([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((c) => d < 58 - c), d < 40 ? [10] : [], [11, 12, 13, 14, 15].filter((c) => d < 38 - c)), 30000142);
    if (d < 40) fight(d, 15.2, [10], 30000142);
  }
  for (let d = 1; d < 60; d += 2) for (const c of [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15]) fight(d, 16, [c], 30000100 + c);
  const asked = [], c = { zk: (u) => { const m = /\/api\/characterID\/(\d+)\/$/.exec(u); if (m) asked.push(+m[1]); return Promise.resolve(m ? page[m[1]] : []); } };
  const r = { kind: 'character', id: 500, name: 'Test Pilot', names: {} }, got = await OI.companions(c, r, page[500], page[500]);
  assert.strictEqual(asked.length, 12); assert.strictEqual(asked.indexOf(10), 9, 'tenth place');
  const alts = MB.altsOf(MB.report(got.all, { names: {}, full: got.full }), 500);
  deq(alts.map((x) => [x.id, x.level, x.why]), [[10, 'maybe', ['follow']]]);
});

test('whose pages are read: an owner sign or a like name first, a tackle alt before busier friends, another player\'s set last; older pages for a busy pilot', async () => {
  const ctx = { console };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opmbx.js'), ctx);
  vm.runInContext(read('app/opintel.js'), ctx);
  const OI = ctx.WCOpIntel, now = Date.now(), H = 3600e3, list = [];
  // companion -> days with the pilot: 1 to 6 friends, 7 only flies a dictor, 8 shares the bio, 9 the name, 10 and 11 were made together, 12 too few
  const days = { 1: 30, 2: 29, 3: 28, 4: 27, 5: 26, 6: 25, 7: 16, 8: 4, 9: 5, 10: 30, 11: 30, 12: 1 };
  const kmAt = (id, t, who) => ({ killmail_id: id, killmail_time: new Date(t).toISOString(), solar_system_id: 30000142, zkb: {}, victim: { character_id: 9000 + id, ship_type_id: 587 },
    attackers: who.map((c) => ({ character_id: c, corporation_id: 5, ship_type_id: c === 7 ? 22456 : 587 })) });
  for (let d = 0; d < 30; d++) list.push(kmAt(1 + d, now - (d + 1) * 24 * H, [500].concat(Object.keys(days).map(Number).filter((c) => d < days[c]))));
  for (let i = 0; i < 170; i++) list.push(kmAt(1000 + i, now - 2 * H - i * 1000, [500]));   // a full page of 200 over 30 days
  const char = { 500: ['Test Pilot', 'see you on the other side'], 8: ['Quiet One', 'see you on the other side'], 9: ['Test Pilot II', ''] };
  const asked = [], c = {
    zk: (u) => { asked.push(u.replace('https://zkillboard.com/api/', '')); return Promise.resolve(/page\/2/.test(u) ? [kmAt(5000, now - 60 * 24 * H, [500])] : []); },
    esiPost: (p, ids) => Promise.resolve(ids.map((id) => ({ id, name: (char[id] || ['Someone ' + 'abcdefghijklmno'[id]])[0] }))),
    esiGet: (p) => { const id = +/characters\/(\d+)/.exec(p)[1]; return Promise.resolve(/history/.test(p) ? [] : { birthday: id === 10 || id === 11 ? '2020-05-05T10:0' + (id - 10) + ':00Z' : (id === 500 ? 2003 : 2005 + id) + '-01-01T00:00:00Z', description: (char[id] || [])[1] || '' }); },
    portrait: () => Promise.reject(new Error('none')) };
  const r = { kind: 'character', id: 500, name: 'Test Pilot', names: {} };
  const got = await OI.companions(c, r, list, list, (ty) => (ty === 22456 ? 541 : 25));
  const read1 = asked.filter((u) => /^characterID\/\d+\/$/.test(u)).map((u) => +u.split('/')[1]);
  deq(read1.slice(0, 3), [8, 9, 7], 'bio, then name, then the dictor');
  assert.ok(read1.indexOf(10) < read1.length - 1 && read1[read1.length - 1] === 11, 'one of another player\'s set in its turn, the rest of it last');
  assert.ok(!read1.includes(12), 'one fight together is no companion');
  deq(asked.filter((u) => /page/.test(u)), ['characterID/500/page/2/'], 'one more page: it was the last one');
  assert.strictEqual(got.all.length, 201);
  assert.ok(got.full[500] > 0 && !(1 in got.full), 'complete since the oldest killmail; an empty page says nothing');
  assert.strictEqual(got.own[8].bio, 'see you on the other side');
});

test('a busy pilot: the older pages read for the companions count in the lists too, not in the danger; a quiet one is as before', async () => {
  const ctx = { console, setTimeout, URL };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  ['app/oprisk.js', 'app/opmbx.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  const OI = ctx.WCOpIntel;
  const H = 3600e3, km = (id, t, sys, ty, mate) => ({ killmail_id: id, killmail_time: new Date(t).toISOString(), solar_system_id: sys, zkb: {}, victim: { character_id: 90000 + id, corporation_id: 98000099, ship_type_id: 587 },
    attackers: [{ character_id: 500, corporation_id: 5, ship_type_id: ty, damage_done: 5 }, { character_id: mate, corporation_id: 5, ship_type_id: 587, damage_done: 5 }] });
  // 200 killmails of ten days in a dictor, 150 of the month before in another hull, elsewhere, with somebody else
  const at = Date.now(), one = Array.from({ length: 200 }, (_, i) => km(1000 + i, at - 2 * H - i * 1.2 * H, 30000142, 22456, 71)), two = Array.from({ length: 150 }, (_, i) => km(3000 + i, at - 11 * 24 * H - i * 4 * H, 30002187, 11999, 72));
  const run = (second) => OI.fetchReport({ t: (k) => k, lang: () => 'en', load: () => null, save: () => {}, zk: (u) => Promise.resolve(/stats/.test(u) ? { info: { name: 'Busy Pilot' }, labels: {}, activity: {} } : /characterID\/500\/$/.test(u) && !/losses/.test(u) ? one : /page\/2/.test(u) ? second : []),
    esiPost: (p, ids) => Promise.resolve(ids.map((id) => ({ id, name: 'Someone ' + id }))), esiGet: () => Promise.reject(new Error('none')), loadScript: () => Promise.resolve() }, { kind: 'character', id: 500 });
  const r = await run(two), q = await run([]);
  deq([r.n, r.kills, r.withC.map((x) => x[0]).sort(), r.systems.map((x) => x[0]).sort()], [350, 350, [71, 72], [30000142, 30002187]]);
  assert.ok(r.from < at - 30 * 24 * H && r.to === q.to && !('older' in r), 'the source line tells the longer time; the killmails are not kept');
  deq([q.n, q.withC.map((x) => x[0])], [200, [71]]); deq(r.risk, q.risk, 'the danger goes by the newest page');
});

test('alts on no killmail: corporation mates with neighbouring ids who joined together, an alt\'s own ones, and a corporation of one player', async () => {
  const ctx = { console, setTimeout, URL };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  ['app/oprisk.js', 'app/opmbx.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  const OI = ctx.WCOpIntel, ME = 2123400000, FAR = 2117000000, MIN = 60e3, T0 = Date.UTC(2026, 0, 24, 15), C = 98000500;
  // id -> [corporation, minutes after the pilot that they joined it]. FAR is the pilot's own by the bio, FAR + 4 joined with FAR
  const who = { [ME]: [C, 0], [ME + 3]: [C, 1], [ME - 40]: [C, 300], [ME + 9]: [C, 9000], [ME + 10]: [98000777, 0], [FAR]: [C, 50000], [FAR + 4]: [C, 50001] };
  const asked = [], ctxOf = (upTo) => ({ t: (k) => k, lang: () => 'en', load: () => null, save: () => {}, loadScript: () => Promise.resolve(), portrait: () => Promise.reject(new Error('none')),
    zk: (u) => Promise.resolve(/stats/.test(u) ? { info: { name: 'Quiet Pilot', corporationID: C, memberCount: 5, ceoID: ME }, labels: {}, activity: {} } : []),
    esiPost: (p, ids) => {
      if (!/affiliation/.test(p)) return Promise.resolve(ids.map((id) => ({ id, name: 'Someone ' + (id % 1000) })));
      asked.push(ids.length);
      if (ids.some((x) => x > upTo)) return Promise.reject(Object.assign(new Error('ESI 400'), { status: 400 }));
      return Promise.resolve(ids.map((id) => ({ character_id: id, corporation_id: who[id] ? who[id][0] : 1000167 })));
    },
    esiGet: (p) => {
      const id = +/characters\/(\d+)/.exec(p)[1], w = who[id];
      return Promise.resolve(/history/.test(p) ? [{ corporation_id: w[0], start_date: new Date(T0 + w[1] * MIN).toISOString() }] :
        { birthday: id < ME - 1e6 ? '2019-01-01T00:00:00Z' : '2026-01-24T14:03:10Z', description: id === ME ? 'Main: <a href="showinfo:1377//' + FAR + '">Far One</a>' : '' });
    } });
  const r = await OI.fetchReport(ctxOf(Infinity), { kind: 'character', id: ME }), by = {};
  r.mbx.alts.forEach((x) => { by[x.id] = [x.level, x.why.join('+'), x.via || 0]; });
  deq(by, { [ME + 3]: ['high', 'made+join', 0], [ME - 40]: ['maybe', 'made', 0], [FAR]: ['high', 'said', 0], [FAR + 4]: ['high', 'via', FAR] });
  assert.ok(r.mbx.alts.every((x) => r.names[x.id]), 'every one has a name');
  assert.strictEqual(r.mbx.alts[r.mbx.alts.length - 1].level, 'maybe', 'the possible one last');
  deq(asked, [241, 241]);
  deq(r.mbx.alts.map((x) => [x.near || 0, x.apart || 0]).filter((x) => x[0] && !x[1]), [], 'none of them was ever seen with the pilot');
  // a possible alt's own neighbour is a possible one when it fights beside the pilot, and nobody when it does not
  const maybe = async (together) => {
    const q = { kind: 'character', id: ME, name: 'Quiet Pilot', names: {}, mbx: { alts: [{ id: FAR, level: 'maybe', why: ['join'], days: 5, shared: 5 }] } };
    const kms = Array.from({ length: 4 }, (_, i) => ({ killmail_id: i + 1, killmail_time: new Date(T0 + i * 864e5).toISOString(), victim: { character_id: 1 }, attackers: [ME, FAR].concat(together ? [FAR + 4] : []).map((c) => ({ character_id: c })) }));
    await OI.neighbours(ctxOf(Infinity), q, {}, [], {}, kms);
    return q.mbx.alts.map((x) => [x.id - FAR, x.level, x.days, x.apart || 0]);
  };
  deq(await maybe(true), [[0, 'maybe', 5, 0], [4, 'maybe', 4, 0]]);
  deq(await maybe(false), [[0, 'maybe', 5, 0]]);
  // the end of the range: one id nobody has turns the list down, the side below is still read
  asked.length = 0;
  deq((await OI.nearOf(ctxOf(ME + 20), ME)).map((x) => [x.id - ME, x.sign]), [[-40, 'day']], 'a mate above is out of reach then');
  deq(asked, [241, 121, 121]);
  deq(await OI.nearOf(Object.assign(ctxOf(Infinity), { esiPost: () => Promise.reject(new Error('down')) }), ME), []);
  // the corporation: the CEO and two who joined with them are three of five
  who[ME + 5] = [C, 0];
  const g = await OI.fetchReport(ctxOf(Infinity), { kind: 'corporation', id: C });
  deq(g.mbx.one, { n: 3, of: 5 });
  delete who[ME + 5];
  assert.strictEqual((await OI.fetchReport(ctxOf(Infinity), { kind: 'corporation', id: C })).mbx.one, undefined, 'two of five are no corporation of one player');
});

test('multibox and fight roles: co-attackers\' pages and loss pages, high groups only, roles from the pilot\'s own kills, coalition in the header', async () => {
  const ctx = { console };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opmbx.js'), ctx);
  vm.runInContext(read('app/opintel.js'), ctx);
  const OI = ctx.WCOpIntel, MB = ctx.WCMbx;
  // pilot ME flies with 2 and 3 on every kill of 12 days, dies with them, and their ids sit next to each other
  const A = 2123400000, B = A + 3, C2 = A + 6, list = [];
  for (let d = 0; d < 12; d++) for (let e = 0; e < 2; e++) {
    list.push(km(100 + d * 2 + e, new Date(Date.UTC(2026, 10, 1 + d, 18, e * 20)).toISOString(), { character_id: 9000 + d * 2 + e, corporation_id: 90, ship_type_id: 11393 },
      [A, B, C2].map((c) => ({ character_id: c, corporation_id: 10, alliance_id: 100, ship_type_id: 11393, weapon_type_id: 3001, damage_done: 1000 })), { solar_system_id: 30000100 + (d % 3) }));
  }
  for (let d = 0; d < 7; d++) for (const c of [A, B]) list.push(km(400 + d * 2 + (c === A ? 0 : 1), new Date(Date.UTC(2026, 10, 1 + d, 22, 0, c === A ? 0 : 30)).toISOString(),
    { character_id: c, corporation_id: 10, alliance_id: 100, ship_type_id: 11393, items: c === A && d === 0 ? [{ item_type_id: 21096, flag: 27 }] : [] },
    [{ character_id: 7, corporation_id: 70, ship_type_id: 11393 }], { solar_system_id: 30000300 }));
  const r = OI.analyze('character', A, STATS, list, NOW, ships, 0);
  const asked = [];
  const c = { zk: (u) => {
    asked.push(u);
    const m = /\/api\/losses\/characterID\/(\d+)\/$/.exec(u);
    return Promise.resolve(m ? list.filter((k) => k.victim.character_id === +m[1]) : list);
  } };
  const got = await OI.companions(c, r, list);
  const comp = asked.filter((u) => /\/api\/characterID\/\d+\/$/.test(u)), loss = asked.filter((u) => /\/api\/losses\/characterID\/\d+\/$/.test(u));
  assert.ok(comp.length >= 1 && comp.length <= 12, 'at most 12 companion pages');
  assert.strictEqual(loss.length, Math.min(comp.length, 2) + 1, 'the loss pages of the pilot and of the first two companions');
  assert.ok(loss[0].endsWith('/characterID/' + A + '/') && loss.slice(1).every((u, i) => comp[i].replace('/api/', '/api/losses/') === u));
  assert.strictEqual(comp.length + loss.length, asked.length);
  assert.strictEqual(got.all.length, list.length * (comp.length + 1));
  assert.strictEqual(got.losses.length, 14, '7 losses each');
  const all = got.all;
  OI.estimate(MB, r, all, list, { group: ships.group, names: {}, lossOnly: got.losses });
  assert.strictEqual(r.mbx.pages, asked.length);
  assert.ok(r.mbx.player, 'a high group');
  assert.deepStrictEqual(j(r.mbx.player.chars).sort(), [A, B, C2].sort());
  assert.ok(r.mbx.player.proofKm > 0 && r.mbx.player.proven === 3);
  assert.deepStrictEqual(j(r.fight.roles.map((x) => x.role)), ['cyno'], 'a fitted cyno on a loss');
  assert.strictEqual(r.fight.losses, 7, 'the pilot\'s loss page counted once with the kills page');
  const t = (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : '');
  const cx = { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '', coalOf: (id) => id === 100 ? { key: 'imperium', name: 'Imperium', color: '#e3b341' } : null };
  const html = OI.render(r, cx);
  assert.ok(html.includes('opi-s-alts') && html.includes('opi-s-fight'));
  const head = html.slice(0, html.indexOf('</header>'));
  assert.ok(head.includes('opi.sameHead') && !head.includes('opi.altHead') && head.includes('/character/' + B + '/') && head.includes('/character/' + C2 + '/'), 'the likely alts named at the top');
  assert.ok(!head.includes('opi.altMore'), 'two alts fit');
  assert.ok(html.includes('opi.alts(3)') && html.includes('opi.altsProven(3)') && html.includes('opi.est'));
  assert.strictEqual(html.split('opi.alv.high').length - 1, 2, 'each alt with how sure');
  assert.ok(html.includes('opi.why.died') && html.includes('opi.why.made') && html.includes('opi.altsNoteC('), 'and why');
  assert.ok(html.includes('opi.fr.cyno(opi.fr.normal,1)') && html.includes('opi.fact'));
  assert.ok(html.includes('opi.coal(Imperium)') && html.includes('--coal:#e3b341'), 'coalition from the map');
  // two old, unrelated characters who always fly together look the same as a 2-box: not shown
  const X = 91000001, Y = 95000002, duo = [];
  for (let d = 0; d < 4; d++) for (let e = 0; e < 2; e++) duo.push(km(700 + d * 2 + e, new Date(Date.UTC(2026, 10, 1 + d, 19, e * 20)).toISOString(), { character_id: 9500 + d * 2 + e, corporation_id: 90, ship_type_id: 11393 },
    [X, Y].map((c) => ({ character_id: c, corporation_id: c === X ? 11 : 12, ship_type_id: 11393, damage_done: 1000 }))));
  const r2 = OI.analyze('character', X, STATS, duo, NOW, ships, 0);
  OI.estimate(MB, r2, duo, duo, { group: ships.group, names: {} });
  assert.strictEqual(r2.mbx.player, null);
  deq(r2.mbx.alts, []);
  assert.ok(OI.render(r2, cx).includes('opi.altsC0'));
  // one reason only: named, but as possible, in the card and at the top
  r2.mbx.alts = [{ id: Y, level: 'maybe', why: ['follow'], days: 12, shared: 30, out: { days: 14, both: 13, main: false } }];
  const may = OI.render(r2, cx);
  assert.ok(may.includes('opi.alv.maybe') && may.includes('opi.why.follow(14,13)') && may.includes('opi.alts(2)') && !may.includes('opi.alv.high'));
  assert.ok(may.slice(0, may.indexOf('</header>')).includes('(opi.alv.maybe)'));
  r2.mbx.alts = [{ id: Y, level: 'high', why: [], days: 5, shared: 9 }];
  assert.ok(OI.render(r2, cx).includes('opi.why.set · opi.why.n(5)'), 'never a name without a reason');
  r2.mbx.alts = [{ id: Y, level: 'high', why: ['died'], days: 5, shared: 9 }];
  assert.ok(OI.render(r2, cx).includes('opi.why.died · opi.why.set · opi.why.n(5)'), 'likely on one sign: the score of their fights is the second');
  r2.mbx.alts = [{ id: Y, level: 'high', why: ['said'], days: 5, shared: 9 }];
  assert.ok(!OI.render(r2, cx).includes('opi.why.set'), 'their own words need no second reason');
  // the main of an alt: marks, the chance to come and the ship at the top; interdictors by their class
  r2.marks = ['tackle'];
  r2.mbx.alts = [{ id: Y, level: 'maybe', why: ['follow'], days: 12, shared: 30, out: { days: 14, both: 13, main: true }, marks: ['fc', 'capital'], comes: { fights: 39, came: 22, p: 0.49, hulls: [[11393, 0.3]] } }];
  const top = OI.render(r2, cx), hd = top.slice(0, top.indexOf('</header>'));
  assert.ok(hd.includes('opi-n-tackle') && hd.includes('opi.nb.alt(opi.nb.tackle)') && hd.includes('opi.mainHead'), 'the pilot is named as an alt, the other as the main');
  const come = top.slice(top.indexOf('opi-come'), top.indexOf('</ul>', top.indexOf('opi-come')));
  assert.ok(['opi-n-main', 'opi-n-fc', 'opi-n-capital', '49%', '30%', 'opi.come.n(39,22)'].every((x) => come.includes(x)), come);
  assert.ok(!come.includes('opi.nb.alt('), 'the main is not called an alt');
  // more than four who come along: the likeliest four as cards, all the others below with their chance; nobody is left out
  const one = r2.mbx.alts[0], many = Array.from({ length: 10 }, (_, i) => Object.assign({}, one, { id: 700 + i, out: null, marks: [], comes: { fights: 50, came: 40 - i, p: 0.8 - i * 0.05, hulls: [[11393, 0.3]] } }));
  r2.mbx.alts = many; const crowd = OI.render(r2, cx), more = crowd.slice(crowd.indexOf('opi-come-r'), crowd.indexOf('</ul>', crowd.indexOf('opi-come-r')));
  assert.ok(crowd.includes('opi-come-h">opi.altMore(6)<') && (more.match(/<li /g) || []).length === 6, more);
  assert.ok(more.indexOf('<b>60%</b>') > 0 && more.indexOf('<b>60%</b>') < more.indexOf('<b>35%</b>') && !more.includes('<b>65%</b>'), 'likeliest first, the cards not repeated');
  r2.mbx.alts = [one]; assert.ok(!OI.render(r2, cx).includes('opi-come-r'));
  // a likely alt who hardly ever comes along is still named, as one who flies apart, with the ships of their own sorties
  const low = (id, level, p) => Object.assign({}, one, { id, level, out: null, marks: [], comes: { fights: 39, came: 5, p, hulls: [[11393, 0.3]] }, fly: { n: 55, hulls: [[22456, 7], [22452, 7], [22460, 6]] } });
  r2.mbx.alts = [low(801, 'high', 0.066), low(802, 'maybe', 0.05)];
  const alone = OI.render(r2, cx), far = alone.slice(alone.indexOf('opi.come.apart<'), alone.indexOf('</ul>', alone.indexOf('opi-come-a')));
  assert.ok(far.includes('/character/801/') && far.includes('<b>7%</b>') && far.includes('opi.come.n(39,5)') && !far.includes('/character/802/'), far);
  assert.ok(far.includes('types/22456/') && far.includes('types/22452/') && !far.includes('types/22460/') && !far.includes('types/11393/'), 'two ships of their own, not the guess for this pilot\'s fight');
  assert.ok(!alone.includes('>opi.come.t<') && alone.includes('opi.come.apartN(10%)'), 'nobody is said to come along');
  r2.mbx.alts = many.concat(low(801, 'high', 0.066)); const mix = OI.render(r2, cx);
  assert.ok(mix.indexOf('>opi.come.t<') > 0 && mix.indexOf('>opi.come.t<') < mix.indexOf('>opi.come.apart<') && mix.includes('opi-come-h">opi.altMore(6)<'), 'after those who come, and not counted among them');
  r2.mbx.alts = [one]; assert.ok(!OI.render(r2, cx).includes('opi.come.apart'));
  // the alt list names the ships themselves, one when it is half of the sorties
  r2.mbx.alts[0].fly = { n: 40, hulls: [[22456, 30], [22452, 6], [22460, 4]] };
  const fly1 = OI.render(r2, cx); assert.ok(/opi-alt-fly">(?:(?!<\/span><\/span>).)*75%/.test(fly1) && !/opi-alt-fly">(?:(?!opi-alt-m note).)*15%/.test(fly1), 'only the ship that is most of it');
  r2.mbx.alts[0].fly.hulls[0][1] = 12;
  assert.ok(/opi-alt-fly">(?:(?!opi-alt-m note).)*30%(?:(?!opi-alt-m note).)*15%/.test(OI.render(r2, cx)), 'else the first three');
  // a report saved when only high groups were kept
  delete r2.mbx.alts;
  assert.ok(OI.render(r2, cx).includes('opi.alts0'));
  // a report saved before these sections existed still draws
  const old = OI.analyze('character', ME, STATS, KMS, NOW, ships, 0);
  assert.ok(!OI.render(old, cx).includes('opi-s-alts'));
  assert.ok(!OI.render(old, cx).includes('opi-risk'));
});

test('who is the main: the older character with clearly more kills; when the two disagree nobody is called an alt', async () => {
  const Y = 365 * 86400, a = { id: 1, born: 50 * Y, k: 8000 }, b = { id: 2, born: 53 * Y, k: 3000 };
  assert.strictEqual(O.mainOf([b, a]), 1);
  assert.strictEqual(O.mainOf([Object.assign({}, a, { born: 54 * Y }), b]), 0, 'more kills, but the younger one');
  assert.strictEqual(O.mainOf([Object.assign({}, a, { k: 3500 }), b]), 0, 'about as many kills');
  assert.strictEqual(O.mainOf([a, b, { id: 3, born: 49 * Y, k: 7000 }]), 0, 'has to stand out from every one of them');
  assert.strictEqual(O.mainOf([a, b, { id: 3, born: 52 * Y, k: 0 }]), 1);
  const D = 86400, m = { id: 1, born: 50 * Y, k: 3000 }; deq([[80, 150], [80, 700], [20, 150]].map((x) => O.mainOf([m, { id: 2, born: 50 * Y + x[0] * D, k: x[1] }])), [1, 0, 0], 'a month is enough with five times the kills');
  // a trained character can be bought: the younger one is the main with twice the kills, in all and in the last two years
  const buy = { id: 5, born: 45 * Y, k: 900, n: 100 }, now = { id: 6, born: 52 * Y, k: 6000, n: 2000 };
  assert.strictEqual(O.mainOf([buy, now]), 6);
  assert.strictEqual(O.mainOf([buy, Object.assign({}, now, { k: 1700 })]), 0, 'under twice in all');
  assert.strictEqual(O.mainOf([Object.assign({}, buy, { n: 1500 }), now]), 0, 'the older one flies about as much today');
  assert.strictEqual(O.mainOf([{ id: 5, born: 45 * Y, k: 3, n: 0 }, { id: 6, born: 52 * Y, k: 15, n: 15 }]), 0, 'too few kills to tell');
  assert.strictEqual(O.mainOf([buy, { id: 6, born: 52 * Y, k: 6000 }]), 0, 'without the months nothing is said');
  const st = { months: { 202612: { year: 2026, month: 12, shipsDestroyed: 5 }, 202501: { year: 2025, month: 1, shipsDestroyed: 7, shipsLost: 90 }, 202412: { year: 2024, month: 12, shipsDestroyed: 100 }, 202611: { year: 2026, month: 11, shipsLost: 4 } } };
  assert.deepStrictEqual([O.lately(st, Date.UTC(2026, 11, 26)), O.lately(null, 0), O.lately({}, 0)], [12, 0, 0]);
  // looked up: the younger one. The other is named the main, the pilot the alt
  const r = O.analyze('character', ME, STATS, KMS, NOW, ships, 0), OLD = 90000009, asked = [];
  const alt = (id, more) => Object.assign({ id, level: 'high', why: ['died', 'fit'], days: 84, shared: 208, out: null, marks: ['tackle'], comes: { fights: 37, came: 32, p: 0.84, hulls: [[11393, 0.2]] } }, more);
  r.marks = ['command']; r.names[OLD] = 'Older One'; r.names[7] = 'Third One';
  const kd = r.totals.kd, zk = (n) => (u) => { asked.push(u); return n == null ? Promise.reject(new Error('refused')) : Promise.resolve({ info: {}, shipsDestroyed: n }); };
  const own = { [ME]: { born: 53 * Y }, [OLD]: { born: 50 * Y }, 7: { born: 55 * Y } };
  const t = (k, ...x) => k + (x.length ? '(' + x.join(',') + ')' : ''), cx = { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '', coalOf: () => null };
  const draw = () => { const h = O.render(r, cx); return { head: h.slice(0, h.indexOf('</header>')), come: h.slice(h.indexOf('opi-come"'), h.indexOf('</ul>', h.indexOf('opi-come"'))), all: h }; };
  r.mbx = { n: 10, alts: [alt(OLD)] };
  await O.mainFacts({ zk: zk(kd * 3 + 10) }, r, own);
  assert.ok(asked.length === 1 && asked[0].endsWith('/api/stats/characterID/' + OLD + '/kills/'), 'one request for each likely alt');
  assert.strictEqual(r.mbx.main, OLD);
  let d = draw();
  assert.ok(d.head.includes('opi.mainHead') && !d.head.includes('opi.altHead') && d.head.includes('opi.nb.alt(opi.nb.command)'), d.head);
  assert.ok(d.come.includes('opi-n-main') && d.come.includes('>opi.nb.tackle<') && !d.come.includes('opi.nb.alt('), d.come);
  assert.ok(d.all.includes('opi.why.facts(2019,' + (kd * 3 + 10) + ')') && d.all.includes('opi.mainNote('), 'and what that rests on');
  // looked up: the main
  r.mbx = { n: 10, alts: [alt(OLD)] }; await O.mainFacts({ zk: zk(0) }, r, { [ME]: { born: 50 * Y }, [OLD]: { born: 53 * Y } });
  assert.strictEqual(r.mbx.main, ME); d = draw();
  assert.ok(d.head.includes('opi-n-main') && d.head.includes('opi.altHead') && !d.head.includes('opi.nb.alt(') && d.come.includes('opi.nb.alt(opi.nb.tackle)'));
  // it cannot be told: no word of main or alt
  r.mbx = { n: 10, alts: [alt(OLD)] }; await O.mainFacts({ zk: zk(0) }, r, own);
  assert.strictEqual(r.mbx.main, 0); d = draw();
  assert.ok(d.head.includes('opi.sameHead') && !/opi\.(mainHead|altHead)|opi-n-main|opi\.nb\.alt/.test(d.head + d.come), d.head + d.come);
  // zKillboard refused: only the sign of who keeps to whose days is left
  r.mbx = { n: 10, alts: [alt(OLD, { out: { days: 14, both: 13, main: true } })] }; await O.mainFacts({ zk: zk(null) }, r, own);
  assert.strictEqual(r.mbx.main, undefined); assert.ok(draw().head.includes('opi.mainHead'));
  // both a main and another alt
  r.mbx = { n: 10, alts: [alt(7), alt(OLD)], main: OLD }; d = draw();
  assert.ok(d.head.indexOf('Older One') < d.head.indexOf('opi.altHead') && d.head.indexOf('opi.altHead') < d.head.indexOf('Third One'), d.head);
  assert.ok(d.come.indexOf('Older One') < d.come.indexOf('Third One'), 'the main first');
  // a possible alt alone asks nothing
  asked.length = 0; r.mbx = { n: 10, alts: [alt(OLD, { level: 'maybe' })] }; await O.mainFacts({ zk: zk(0) }, r, own); assert.strictEqual(asked.length, 0);
});
test('the first slide: small boxes for the forecast, and the later slides in short form under them', () => {
  const r = O.analyze('character', ME, STATS, KMS, NOW, ships, 0), t = (k, ...x) => k + (x.length ? '(' + x.join(',') + ')' : '');
  r.duet = { next: null, sortie: { n: 20, hulls: [{ hull: 11393, sorties: 5 }, { hull: 22456, sorties: 10 }] }, roles: { shares: [{ role: 'other', share: 0.5 }, { role: 'tackle', share: 0.3 }, { role: 'dps', share: 0.02 }] }, cap: { capital: false } };
  r.mbx = { n: 5, alts: [{ id: 5, level: 'high', why: ['died'], days: 9, shared: 9, comes: { fights: 9, came: 8, p: 0.8, hulls: [] } }] };
  r.crew = { n: 40, w: 33, alts: 1, people: 6 };
  const h = O.render(r, { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '', coalOf: () => null }), f = h.slice(h.indexOf('opi-facts'), h.indexOf('opi-slide" data-slide="1"'));
  assert.ok(f.includes('opi.gl.ships') && f.indexOf('types/22456/') < f.indexOf('types/11393/') && f.includes('50%') && f.includes('25%'), 'the ships by sorties');
  assert.ok(/opi\.gl\.role<\/span><span>opi\.r\.tackle <em>30%<\/em><\/span>/.test(f), 'only roles that say something: ' + f);
  assert.ok(f.includes('opi.gl.day') && f.includes('opi.crew.a('), 'the days and the characters who come along');
  assert.ok(!f.includes('opi.s.cap'), 'no capital, no line about it');
  const css = read('app/map.css');
  assert.ok(/\.opi-tiles \{ display: flex; flex-wrap: wrap/.test(css), 'boxes fill their row at any width');
});
test('risk: the estimate from app/oprisk.js on the skill card, with its reliability and tested error; optional', () => {
  const ctx = { console };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opintel.js'), ctx);
  const OI = ctx.WCOpIntel;
  assert.strictEqual(OI.risk(ME, KMS, [], STATS, { group: ships.group }), null, 'without the module the analysis goes on');
  vm.runInContext(read('app/oprisk.js'), ctx);
  // 12 small fights won and 2 lost in the last days, an hour apart
  const list = [];
  for (let i = 0; i < 14; i++) {
    const t = new Date(Date.UTC(2026, 11, 19 - (i % 5), 10 + i)).toISOString(), lost = i >= 12;
    list.push(km(900 + i, t, lost ? { character_id: ME, ship_type_id: 11393 } : { character_id: 5000 + i, ship_type_id: 11393 },
      lost ? [{ character_id: 7, ship_type_id: 11393 }] : [{ character_id: ME, ship_type_id: 11393, damage_done: 100 }]));
  }
  const r = OI.analyze('character', ME, STATS, list, NOW, ships, 0);
  r.risk = OI.risk(ME, list, [], STATS, { group: ships.group });
  assert.ok(r.risk && r.risk.estimate);
  assert.deepStrictEqual([r.risk.w, r.risk.x, r.risk.lo, r.risk.n, r.risk.rel], [12, 0, 2, 14, 'med']);
  const t = (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : '');
  const cx = { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' };
  const html = OI.render(r, cx);
  assert.ok(r.risk.level >= 1 && r.risk.level <= 10 && r.risk.band === Math.ceil(r.risk.level / 2));
  assert.ok(html.includes('opi-risk opi-rb' + r.risk.band) && html.includes('opi-s-risk') && !html.includes('opi-s-skill'), 'the risk card replaces the skill card');
  assert.ok(html.includes('opi.risk(' + r.risk.level + ',opi.rb' + r.risk.band + ')') && html.includes('opi.rel(opi.rel.med)'));
  assert.strictEqual((html.match(/<i class="on"><\/i>/g) || []).length, r.risk.level, 'one lit step per level');
  const head = html.slice(0, html.indexOf('</header>'));
  assert.ok(head.includes('opi-grade opi-rb' + r.risk.band) && head.includes('<b>' + r.risk.level + '<small>/10</small></b>') && !head.includes('opi.tier'), 'the header shows the risk level, not the old grade');
  assert.ok(html.includes('opi.evid') && html.includes('opi-ev opi-ev2') && !/<span class="num">\d+\/\d+<\/span>/.test(html), 'the record stays, without the old points');
  assert.ok(plain(html).includes('opi.riskP(' + Math.round(r.risk.p * 100) + '%,' + (100 - Math.round(r.risk.p * 100)) + '%)'), 'chance to win and to lose');
  assert.ok(plain(html).includes('opi.riskRec(12,0,2)') && html.includes('opi.riskNote(' + Math.round(r.risk.err * 100) + ')'));
  assert.ok(html.indexOf('opi-risk') < html.indexOf('opi-ev'), 'above the record');
  const noRisk = OI.analyze('character', ME, STATS, list, NOW, ships, 0), old = OI.render(noRisk, cx);
  assert.ok(old.includes('opi-s-skill') && old.includes('opi.tier') && !old.includes('opi-s-risk'), 'without an estimate the old grade stays');
  assert.ok(!html.includes('opi.hoursFew'), '14 killmails read');
  const few = OI.analyze('character', ME, STATS, list.slice(0, 5), NOW, ships, 0);
  assert.ok(OI.render(few, cx).includes('opi.hoursFew(5)'), 'peak hours from under 10 killmails carry a caution');
});

test('names: one failure is asked once more, one id ESI does not know costs only its own name, an outage is not asked again and again', async () => {
  const run = async (bad, status, first = 0) => {
    const r = { names: {} }, ids = Array.from({ length: 60 }, (_, i) => 1000 + i); let n = 0;
    await O.named({ nameWait: 1, esiPost: (p, l) => { n++; const e = new Error('ESI'); if (status) e.status = status; return n <= first || bad.some((b) => l.includes(b)) ? Promise.reject(e) : Promise.resolve(l.map((id) => ({ id, name: 'N' + id }))); } }, r, ids);
    return { n, named: Object.keys(r.names).length };
  };
  const got = [], stuck = { names: {} };   // it may well be a character: looked up by itself
  await O.named({ esiGet: (p) => { got.push(p); return Promise.resolve({ name: 'Found' }); }, esiPost: (p, l) => (l.includes(97000001) ? Promise.reject(Object.assign(new Error('ESI'), { status: 404 })) : Promise.resolve(l.map((id) => ({ id, name: 'N' })))) }, stuck, [97000000, 97000001, 97000002]);
  deq([got, stuck.names], [['/characters/97000001/'], { 97000000: 'N', 97000001: 'Found', 97000002: 'N' }]);
  const one = await run([1017], 404);
  assert.strictEqual(one.named, 59);
  assert.ok(one.n <= 14, one.n + ' questions');
  assert.deepStrictEqual(await run([1017], 503), { n: 2, named: 0 }, 'an outage: once more, then without names');
  assert.deepStrictEqual(await run([], 0, 1), { n: 2, named: 60 }, 'one failed request no longer costs every name');
  assert.deepStrictEqual(await run([1017], 429), { n: 1, named: 0 }, 'ESI asked for a pause');
  assert.deepStrictEqual(await run([], 0), { n: 1, named: 60 });
  assert.strictEqual((await run(Array.from({ length: 60 }, (_, i) => 1000 + i), 404)).n, 30, 'never more than that');
});

test('a companion out of the closest ones is read by the bio alone, and counts only when that names the pilot', async () => {
  const ctx = { console }; ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx);
  ['app/oprisk.js', 'app/opmbx.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  const OI = ctx.WCOpIntel, H = 3600e3, now = Date.now(), list = [], ids = Array.from({ length: 70 }, (_, i) => 90000100 + i * 1000);
  // seventy companions, each a little less often around than the one before; 40 and 65 write whose alt they are, 41 names somebody else
  ids.forEach((id, i) => { for (let d = 0; d < 3; d++) for (let e = 0; e <= (i < 32 ? 1 : 0); e++) list.push(km(1000 + i * 10 + d * 3 + e, new Date(now - (d * 24 + 30 + (i < 32 ? e * 24 * 4 : 0)) * H - i * 60e3).toISOString(),
    { character_id: 9000 + i, corporation_id: 90, ship_type_id: 11393 }, [ME, id].map((x) => ({ character_id: x, corporation_id: 10, ship_type_id: 11393, damage_done: 1000 })))); });
  const bio = (x) => 'Alt of <a href="showinfo:1377//' + x + '">somebody</a>', got = [];
  const c = { t: (k) => k, zk: (u) => Promise.resolve(/characterID\/1001\/$/.test(u) && !/losses/.test(u) ? list : []), esiPost: (p, l) => Promise.resolve(l.map((id) => ({ id, name: 'P' + id }))), portrait: () => Promise.reject(new Error('none')),
    esiGet: (p) => { const id = +/characters\/(\d+)/.exec(p)[1], at = ids.indexOf(id), hist = /history/.test(p); got.push([at, hist]); return Promise.resolve(hist ? [] : { birthday: '20' + (10 + id % 12) + '-01-0' + (1 + id % 9) + 'T00:00:00Z', description: at === 40 || at === 65 ? bio(ME) : at === 41 ? bio(555) : '' }); } };
  const r = OI.analyze('character', ME, STATS, list, now, ships, 0);
  await OI.deepen(c, r, list, {}, { group: ships.group, rows: {} }, list);
  const alts = r.mbx.alts.map((a) => [ids.indexOf(a.id), a.why.includes('said')]);
  assert.ok(alts.some(([i, s]) => i === 40 && s), 'found by its bio');
  assert.ok(!alts.some(([i]) => i === 41 || i === 65), 'not somebody else\'s alt, nor one beyond the reach');
  assert.ok(got.some(([i, h]) => i === 40 && h) && !got.some(([i, h]) => i === 45 && h), 'the rest is read only for whom it concerns');
});
