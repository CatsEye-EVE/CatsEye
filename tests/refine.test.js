// reprocessing and compressed ore, the pages of the Industry tab (app/refine.js): yields against the game's own figures,
// sell or reprocess, the tax, the settings, and the search for the cheapest ore with a yield of each ore's own
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const A = require('../app/appraisal.js');
const R = require('../app/refine.js');

const load = (f, key) => { const w = {}; new Function('window', read(f))(w); return w[key]; };
const D = load('data/reproc.js', 'WC_REPROC'), I = load('data/items.js', 'WC_ITEMS');
const id = {}; I.n.forEach((n, k) => { id[n] = I.t[k][0]; });
const max = Object.fromEntries(R.SKILLS.map((k) => [k, 5]));
const F = (o) => Object.assign({ place: 'tatara', rig: 2, sec: 'null', imp: 4, sk: max, own: { ore: 0.7, gas: 0.8, scrap: 0.5 } }, o);
const SIMPLE = 60377, near = (a, b, m) => assert.ok(Math.abs(a - b) < 5e-5, (m || '') + ' ' + a + ' not ' + b);

test('ore yields as in the game: place, rig, security, skills and implant', () => {
  // the three best yields the appraisal has offered since 4.7
  near(R.oreYield(F(), SIMPLE), 0.9063); near(R.oreYield(F({ sec: 'low' }), SIMPLE), 0.8577); near(R.oreYield(F({ sec: 'high' }), SIMPLE), 0.8092);
  // to the last digit: rounded ones changed the minerals of big stacks, and are taken for the exact ones where they were kept
  for (const sec of ['null', 'low', 'high']) assert.ok(Math.abs(R.oreYield(F({ sec }), SIMPLE) - A.YIELD[sec]) < 1e-12, sec);
  assert.deepEqual([0.9063, 0.8577, 0.8092, 0.71].map(A.oreYield), [A.YIELD['null'], A.YIELD.low, A.YIELD.high, 0.71]);
  near(R.oreYield(F({ place: 'npc', imp: 0 }), SIMPLE), 0.5 * 1.15 * 1.1 * 1.1, 'an NPC station has neither rig nor structure bonus');
  near(R.oreYield(F({ place: 'npc', imp: 0, sk: {} }), SIMPLE), 0.5);
  near(R.oreYield(F({ place: 'other', rig: 0, imp: 0, sk: {} }), SIMPLE), 0.5, 'without a rig security makes no difference');
  near(R.oreYield(F({ place: 'athanor', rig: 1, sec: 'high', imp: 0, sk: {} }), SIMPLE), 0.51 * 1.02);
  near(R.oreYield(F({ imp: 0, sk: Object.assign({}, max, { [SIMPLE]: 0 }) }), SIMPLE), 0.53 * 1.12 * 1.055 * 1.15 * 1.1, 'the ore has a skill of its own');
  assert.equal(R.oreYield(F({ place: 'own' }), SIMPLE), 0.7);
});

test('modules and gas have yields of their own', () => {
  near(R.scrapYield(F()), 0.55); near(R.scrapYield(F({ place: 'npc', sk: {} })), 0.5);
  near(R.gasYield(F()), 0.95); near(R.gasYield(F({ place: 'athanor' })), 0.89); near(R.gasYield(F({ place: 'other', sk: {} })), 0.8);
  assert.equal(R.gasYield(F({ place: 'npc' })), 0, 'stations do not decompress gas');
});

test('every ore knows its processing skill, and the skills are in the item list by name', () => {
  const of = {}; Object.entries(D.s).forEach(([s, l]) => l.forEach((x) => { of[x] = +s; }));
  const ores = Object.keys(D.m).filter((k) => D.m[k][1] === 1);
  assert.deepEqual(ores.filter((k) => !R.ORES.includes(of[k])), []);
  assert.equal(of[id['Compressed Veldspar']], 60377); assert.equal(of[id['Compressed Arkonor']], 60380); assert.equal(of[id.Mercoxit], 12189); assert.equal(of[id['Blue Ice']], 18025); assert.equal(of[id.Bitumens], 46152);
  const known = new Set(I.t.map((r) => r[0])); assert.deepEqual(R.SKILLS.concat(35835, 35836).filter((k) => !known.has(k)), []);
  assert.match(read('tools/build_reproc.py'), /ORE_SKILL = 790/);
});

const V = id['Compressed Veldspar'], TRIT = 34;
const cmp = (rows, q, o = {}) => R.compare(A, rows, q, o.adj || null, D, R.yields(F(o.F), D), o.tax || 0, o.side || 'buy');

test('sell or reprocess: the better one for each item, and the three sums', () => {
  const per = D.m[V][3];                                   // Tritanium in one batch of 100
  const q = { [V]: { buy: 10, sell: 12 }, [TRIT]: { buy: 4, sell: 5 }, [id.Rifter]: { buy: 1e6, sell: 2e6 } };
  D.m[id.Rifter].filter((_, i) => i > 1 && !(i % 2)).forEach((m) => { q[m] = q[m] || { buy: 1, sell: 2 }; });
  const x = cmp([{ type: V, n: 1000 }, { type: id.Rifter, n: 1 }], q), v = x.rows[0], r = x.rows[1], n = Math.floor(10 * per * R.oreYield(F(), SIMPLE) + 1e-6);
  assert.equal(n, 3625, 'as counted by hand: 10 x 400 x 0.90628'); assert.deepEqual(v.out, [{ type: TRIT, n }]);
  assert.equal(v.asIs, 10000); assert.equal(v.re, n * 4); assert.equal(v.diff, n * 4 - 10000); assert.equal(v.pick, 're');
  assert.equal(r.pick, 'sell'); assert.ok(r.diff < 0);
  assert.equal(x.asIs, 10000 + 1e6); assert.equal(x.best, n * 4 + 1e6); assert.equal(x.all, v.re + r.re); assert.ok(x.best >= x.asIs && x.best >= x.all);
  assert.equal(cmp([{ type: V, n: 1000 }], q, { side: 'sell' }).rows[0].re, n * 5);
});

test('units short of a batch stay as they are; what cannot be reprocessed says so', () => {
  const q = { [V]: { buy: 10, sell: 12 }, [TRIT]: { buy: 4, sell: 5 } };
  const x = cmp([{ type: V, n: 150 }], q).rows[0]; assert.deepEqual(x.out.find((o) => o.type === V), { type: V, n: 50 }); assert.equal(x.re, 362 * 4 + 500);
  const few = cmp([{ type: V, n: 99 }], q); assert.equal(few.rows[0].pick, 'no'); assert.equal(few.rows[0].lot, 100); assert.equal(few.all, 990, 'counted as sold');
  assert.equal(cmp([{ type: TRIT, n: 5 }], q).rows[0].pick, 'no');
  const gas = +Object.keys(D.m).find((k) => D.m[k][1] === 2), g = cmp([{ type: gas, n: 1000 }], { [gas]: { buy: 5 }, [D.m[gas][2]]: { buy: 50 } }, { F: { place: 'npc' } }).rows[0];
  assert.equal(g.pick, 'no'); assert.equal(g.y, 0); assert.ok(g.lot > 0);
});

test('a missing price is no verdict and is named', () => {
  const x = cmp([{ type: V, n: 1000 }], { [V]: { buy: 10 } });
  assert.equal(x.rows[0].pick, 'none'); assert.equal(x.rows[0].re, null); assert.deepEqual(x.missing, [TRIT]); assert.equal(x.best, 10000);
});

test('the tax is taken on the adjusted price of what comes out, not on the units left over', () => {
  const q = { [V]: { buy: 13, sell: 14 }, [TRIT]: { buy: 4, sell: 5 } }, rows = [{ type: V, n: 1050 }];
  assert.equal(cmp(rows, q).rows[0].pick, 're');
  const x = cmp(rows, q, { tax: 0.5, adj: { [TRIT]: 3 } }).rows[0];
  assert.equal(x.tax, 3625 * 3 * 0.5); assert.equal(x.re, 3625 * 4 + 50 * 13 - x.tax); assert.equal(x.pick, 'sell', 'the tax turns it round');
  const bare = cmp(rows, q, { tax: 0.1 }); assert.deepEqual(bare.noAdj, [TRIT]); near(bare.rows[0].tax, 3625 * 5 * 0.1, 'the hub stands in');
  const lot = R.lotTax(D, R.yields(F(), D), { [TRIT]: 3 }, null, 0.1); near(lot(V), 400 * R.oreYield(F(), SIMPLE) * 3 * 0.1); assert.equal(R.lotTax(D, null, null, null, 0)(V), 0);
});

test('what the chosen rows give is added up', () => {
  assert.deepEqual(R.gives([{ out: [{ type: 34, n: 1 }, { type: 35, n: 2 }] }, { out: [{ type: 34, n: 3 }] }]), [{ type: 34, n: 4 }, { type: 35, n: 2 }]);
});

test('the cheapest ore: each ore with its own yield and tax, and enough after rounding down', () => {
  const S = id['Compressed Scordite'], isk = { [V]: 10, [S]: 25 }, opt = { classes: A.CLASSES.map((_, i) => i), grades: A.GRADES, minerals: false, cost: (x) => isk[x] || null, vol: () => 0.01, ship: 0, coll: 0 };
  const need = [{ type: 34, n: 1e6 }, { type: 35, n: 50001 }], check = (of, p) => {
    const got = {}; p.buy.forEach((b) => A.reprocess([b], D, { of }).rows.forEach((o) => { got[o.type] = (got[o.type] || 0) + o.n; }));
    need.forEach((r) => assert.ok(got[r.type] >= r.n, r.type + ': ' + got[r.type]));
  };
  for (const sk of [max, Object.assign({}, max, { 60377: 0 }), {}]) { const of = R.yields(F({ sk }), D); check(of, A.plan(need, D, Object.assign({ eff: (x) => of(x, 1) }, opt))); }
  const one = A.plan([{ type: 34, n: 1000 }], D, Object.assign({ eff: 0.5 }, opt)); assert.deepEqual(one.buy, [{ type: V, n: 500 }]);
  const taxed = A.plan([{ type: 34, n: 1000 }], D, Object.assign({ eff: 0.5, fee: (x) => (x === V ? 1e9 : 0) }, opt)); assert.ok(taxed.buy.every((b) => b.type !== V), 'an ore taxed that much is left alone');
});

test('rounding down for each ore never leaves the plan short', () => {
  const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7), of = R.yields(F({ imp: 1 }), D);
  for (let k = 0; k < 40; k++) {
    const price = {}, cost = (x) => (price[x] = price[x] || 5 + rnd() * 3000), need = [34, 35, 36, 37, 38, 39, 40].map((type) => ({ type, n: 1 + Math.floor(rnd() * 20000) }));
    const p = A.plan(need, D, { eff: (x) => of(x, 1), classes: A.CLASSES.map((_, i) => i), grades: A.GRADES, minerals: false, cost, vol: () => 0.01, ship: 0, coll: 0 });
    const got = {}; p.buy.forEach((b) => A.reprocess([b], D, { of }).rows.forEach((o) => { got[o.type] = (got[o.type] || 0) + o.n; }));
    need.forEach((r) => assert.ok(got[r.type] >= r.n, k + ' ' + r.type + ': ' + got[r.type] + ' of ' + r.n));
  }
});

test('settings: junk falls back, the appraisal hands over what was set there, a second start keeps its own', () => {
  const X = '"><b>', def = R.readCfg(null, null, A);
  assert.deepEqual(R.readCfg({ hub: X, side: X, place: X, rig: X, sec: X, imp: X, tax: X, own: { ore: X }, char: X, sk: { 3385: X }, pay: X, ship: X, coll: -1, cls: X, grd: X }, null, A), def);
  assert.deepEqual(def.grd, [-50, 0, 5, 10, 15, 100]);
  assert.deepEqual(R.readCfg(null, { grd: [0, 5, 10, 15] }, A).grd, A.GRADES, 'all four of the old list meant every ore');
  assert.deepEqual(R.readCfg({ grd: [0, 5, 10, 15] }, null, A).grd, A.GRADES);
  assert.deepEqual(R.readCfg({ grd: [0, 5, 10, 15], six: 1 }, null, A).grd, [0, 5, 10, 15], 'chosen among six');
  assert.deepEqual(R.readCfg({ grd: [15] }, null, A).grd, [15]);
  assert.deepEqual(R.readCfg({ grd: [-50, 100] }, null, A).grd, [-50, 100]);
  assert.equal(def.place, 'tatara'); assert.equal(def.char, null); assert.equal(def.taxNpc, 5); assert.equal(def.sk[3385], 5);
  const old = R.readCfg(null, { hub: 'amarr', ore: 0.72, scrap: 0.5, ship: 300, coll: 1, min: true, cls: [0], pay: 'buy' }, A);
  assert.equal(old.place, 'own', 'a yield typed there goes on'); assert.equal(old.own.ore, 0.72); assert.equal(old.own.scrap, 0.5);
  assert.deepEqual([old.hub, old.ship, old.coll, old.min, old.cls, old.pay], ['amarr', 300, 1, true, [0], 'buy']);
  assert.equal(R.readCfg(null, { ore: A.YIELD.low }, A).place, 'tatara', 'a preset does not');
  assert.equal(R.readCfg(null, { hub: 'npc' }, A).hub, 'jita');
  const mine = Object.assign({}, def, { place: 'npc', taxNpc: 3, cls: [], ship: 0 }); assert.deepEqual(R.readCfg(JSON.parse(JSON.stringify(mine)), { ship: 9, cls: [1] }, A), mine);
});

test('amounts kept for the ore page are whole numbers of real items, each once', () => {
  assert.deepEqual(R.readNeed([[34, 5], [34, 6], ['x', 5], [35, -1], [36, 1.5], null, [37, 1e13], [38, 2]]), [{ type: 34, n: 5 }, { type: 38, n: 2 }]); assert.deepEqual(R.readNeed('x'), []);
});

test('skills of a character: active levels, 0 for one not trained', () => {
  const s = R.skillLevels({ skills: [{ skill_id: 3385, active_skill_level: 4, trained_skill_level: 5 }, { skill_id: 60377, trained_skill_level: 3 }, { skill_id: 1, active_skill_level: 5 }] });
  assert.equal(s[3385], 4); assert.equal(s[60377], 3); assert.equal(s[3389], 0); assert.equal(Object.keys(s).length, R.SKILLS.length);
});

test('every text of the two pages exists in seven languages', () => {
  const T = require('../app/i18n.js'), src = read('app/refine.js'), used = new Set([...src.matchAll(/'((?:rfn|ap|pi|mkt|intel|sso)\.[\w.]+)'/g)].map((m) => m[1]).filter((k) => !k.endsWith('.')));
  ['other', 'npc', 'own'].forEach((k) => used.add('rfn.place.' + k)); A.CLASSES.filter((k) => !/^r\d/.test(k)).forEach((k) => used.add('ap.cls.' + k)); used.delete('pi.k');
  assert.ok(used.size > 70); for (const k of used) assert.ok(Array.isArray(T[k]) && T[k].length === 7 && T[k].every((s) => typeof s === 'string' && s.trim()), k);
  Object.keys(T).filter((k) => k.startsWith('rfn.')).forEach((k) => { assert.ok(used.has(k) || used.has(k + '1') || src.includes(k), k + ' is not used'); assert.ok(!/[—]/.test(T[k][0]), k); });
});

// Price one actual ore against its mineral using local station orders.
async function oreBill(stock, fail, tax = 0, adj = { [TRIT]: 3 }) {
  const w = { WC_REPROC: D, WCMkt: {
    hub: () => ({ system: 30000142, station: 60003760 }), globalRegion: () => null,
    stationPrices: async () => Object.defineProperty({ [V]: { sell: 10 }, [TRIT]: { sell: 4 } }, 'at', { value: 2000 }),
    orders: async (_, type) => {
      if (type === fail) throw Error('offline');
      const rows = [{ location_id: 60003760, price: type === V ? 10 : 4, volume_remain: stock[type] ?? 100000 }];
      return Object.defineProperty(rows, 'at', { value: type === V ? 3000 : 1000 });
    }
  } };
  new Function('window', read('app/appraisal.js'))(w);
  const of = R.yields(F(), D);
  return w.WCAppraisal.findOre([{ type: TRIT, n: 3600 }], 'jita', {
    eff: type => of(type, 1), fee: R.lotTax(D, of, adj, null, tax), classes: [2], grades: [0],
    minerals: false, pay: 'fill', ship: 0, coll: 0
  }, () => true);
}

function industryPage() {
  const w = { WCAppraisal: { ...A, nf: String, typeName: String, volume: () => 1, marketName: String, pct: String } };
  const setup = `
    api = { t: (...args) => args.join(' '), when: String };
    cfg = window.config; D = window.data;
    root.showOre = x => { ore.x = x; return oreHtml(); };
    root.compare = (rows, quotes, prices, staleAt) => {
      re.rows = rows; re.quotes = quotes; adj = prices; adjBad = !!staleAt; adjAt = staleAt;
      return reHtml();
    };
  `;
  w.config = { ...F(), hub: 'jita', tax: 10, side: 'buy' }; w.data = D;
  new Function('window', read('app/refine.js').replace('  var pub =', setup + '  var pub ='))(w);
  return w;
}

test('the ore bill taxes the same whole mineral units as reprocessing the entire stack', async () => {
  const x = await oreBill({}, null, 0.1);
  assert.deepEqual(x.buy, [{ type: V, n: 1000 }]);
  assert.equal(x.tax, 3625 * 3 * 0.1);
  assert.equal(x.all, 11087.5);
});

test('a short order book on either side cannot decide between ore and minerals', async () => {
  const page = industryPage();
  assert.match(page.showOre(await oreBill({})), /rfn.ore.less/);
  for (const type of [V, TRIT]) {
    const html = page.showOre(await oreBill({ [type]: 10 }));
    assert.match(html, /rfn.ore.noDirect/);
    assert.doesNotMatch(html, /rfn.ore.(less|more)|rf-card on/);
  }
});

test('an unread order book in the ore comparison is reported separately from a short one', async () => {
  const page = industryPage();
  for (const type of [V, TRIT]) {
    const x = await oreBill({}, type);
    const html = page.showOre(x);
    assert.match(html, /ap.checkFail 1/);
    assert.match(html, /rfn.ore.noDirect/);
    assert.doesNotMatch(html, /ap.thin|rfn.ore.thinMin/);
  }
});

test('the reprocessing result names fallback prices and does not turn an unknown sale into a gain', () => {
  const page = industryPage(), rows = [{ type: V, n: 1000 }];
  const q = { [TRIT]: { buy: 4, sell: 5 } };
  const html = page.compare(rows, q, { 35: 3 });
  assert.match(html, /rfn.taxHub/);
  assert.doesNotMatch(html, /rfn.re.gain|rfn.taxHow/);
  assert.match(page.compare(rows, { ...q, [V]: { buy: 10 } }, { [TRIT]: 3 }), /rfn.re.gain/);
});

test('a missing adjusted price cannot produce a tax-inclusive ore verdict', async () => {
  const x = await oreBill({}, null, 0.1, { 35: 3 });
  x.taxed = true;
  const html = industryPage().showOre(x);
  assert.match(html, /rfn.taxNone/);
  assert.match(html, /rfn.ore.noDirect/);
  assert.doesNotMatch(html, /rfn.taxHow|rf-card on/);
});

test('the hub bid can stand in for a missing adjusted price when there is no ask', () => {
  const q = { [V]: { buy: 10 }, [TRIT]: { buy: 4 } };
  const x = cmp([{ type: V, n: 1000 }], q, { tax: 0.1 });
  assert.equal(x.rows[0].tax, 3625 * 4 * 0.1);
  assert.deepEqual(x.noAdj, [TRIT]);
});

test('the appraisal also flags incomplete direct mineral prices and failed books', async () => {
  const w = {};
  const setup = `
    api = { lang: () => 'en', t: (...args) => args.join(' '), when: ms => 'date-' + ms };
    cfg = { coll: 0 };
    root.showOre = x => { ore = x; return oreHtml(); };
  `;
  new Function('window', read('app/appraisal.js').replace('  var pub =', setup + '  var pub ='))(w);
  assert.match(w.showOre(await oreBill({ [TRIT]: 1 })), /rfn.ore.thinMin/);
  assert.match(w.showOre(await oreBill({}, V)), /ap.checkFail 1/);
  assert.match(w.showOre(await oreBill({})), /Jita · date-1000/);
});

test('a failed refresh dates the older adjusted prices used for tax', () => {
  const page = industryPage(), rows = [{ type: V, n: 1000 }];
  const q = { [TRIT]: { buy: 4 }, [V]: { buy: 10 } }, prices = { [TRIT]: 3 };
  assert.match(page.compare(rows, q, prices, 123000), /rfn.taxOld 123000/);
  assert.doesNotMatch(page.compare(rows, q, prices), /rfn.taxOld/);
});

test('the ore comparison dates the oldest price including the direct mineral book', async () => {
  assert.equal((await oreBill({})).at, 1000);
  assert.equal((await oreBill({}, TRIT)).at, 2000);
});
