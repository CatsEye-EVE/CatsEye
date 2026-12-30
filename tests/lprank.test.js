// The LP ranking (app/lprank.js): what may count as proof that points are worth something, how the points are spent, which
// stores belong in the list, and the file behind it (data/lprank.json, tools/build_lprank.py).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { read, ROOT } = require('./helpers');
const S = require('../app/lpstore.js');
const R = require('../app/lprank.js');
const mkt = require('../app/mkt.js');

const D = JSON.parse(read('data/lprank.json'));
const near = (a, b, why) => assert.ok(Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 1e-9), (why || '') + ' ' + a + ' instead of ' + b);
let id = 0;
const offer = (o) => Object.assign({ offer_id: ++id, type_id: 1, quantity: 1, lp_cost: 1000, isk_cost: 0, ak_cost: 0, required_items: [] }, o);
// a market where everything sells well: 1,000 units and 50 trades a day at 1,000,000, and the orders take any amount
const GOOD = [1000, 50, 28, 1e6];
function world(o) {
  const w = Object.assign({ bp: {}, tax: 0, broker: 0, side: 'buy', hist: {}, buys: {}, sells: {}, at: {} }, o);
  return Object.assign(w, { bids: (t) => w.buys[t] || [{ p: 1e6, q: 1e9 }], asks: (t) => (t in w.sells ? w.sells[t] : [{ p: 1e6, q: 1e9 }]), ask: (t) => (t in w.at ? w.at[t] : 1e6) });
}

test('what is really sold is what counts: days, trades and the price that was paid', () => {
  assert.equal(S.sure([1000, 50, 28, 1e6]), true);
  assert.equal(S.sure([1000, S.TRUST.trades, S.TRUST.days, 1e6]), true);
  assert.equal(S.sure([1e6, S.TRUST.trades - 0.1, 28, 1e6]), false, 'one big trade now and then');
  assert.equal(S.sure([1000, 50, S.TRUST.days - 1, 1e6]), false, 'sold for a few days only');
  assert.equal(S.sure(null), false); assert.equal(S.sure(undefined), false);
  assert.equal(S.fair(200, [1, 1, 28, 50]), 50, 'a quote above what is paid'); assert.equal(S.fair(40, [1, 1, 28, 50]), 40);
  assert.equal(S.dear(1, [1, 1, 28, 50]), 25, 'a bait price for what has to be bought'); assert.equal(S.dear(60, [1, 1, 28, 50]), 60);
  assert.equal(S.fair(7, null), 7); assert.equal(S.dear(7, null), 7);
});

test('the record of an item out of ESI\'s history', () => {
  const day = Math.floor(Date.parse('2026-12-24T00:00:00Z') / 864e5), now = Date.parse('2026-12-25T12:00:00Z');
  const h = Array.from({ length: 40 }, (_, n) => [day - 39 + n, n === 39 ? 9e9 : 100 + n % 3, 1, 1, 60, 12]);
  const s = mkt.summary(h, now), r = S.record(s);
  assert.ok(r[3] >= 100 && r[3] <= 102, 'one absurd day does not move the price: ' + r[3]);
  near(r[0], 60, 'units a day'); near(r[1], 12, 'trades a day'); assert.equal(r[2], s.days30); assert.equal(S.sure(r), true);
  assert.equal(S.sure(S.record(null)), false);
  assert.equal(S.sure(S.record(mkt.summary(h.slice(0, 5), now))), false, 'a trade of weeks ago');
});

test('an order list is walked from the best order on, after what is sold already', () => {
  const l = [{ p: 10, q: 5 }, { p: 8, q: 5 }, { p: 1, q: 100 }], as = (p) => p;
  assert.equal(R.walk(l, 0, 5, as), 50); assert.equal(R.walk(l, 0, 7, as), 66); assert.equal(R.walk(l, 5, 2, as), 16);
  assert.equal(R.walk(l, 0, 111, as), null, 'more than all of them take'); assert.equal(R.walk(null, 0, 1, as), null); assert.equal(R.walk([], 0, 1, as), null);
  assert.equal(R.walk([{ p: 99, q: 50, min: 50 }, { p: 5, q: 10 }], 0, 3, as), 15, 'an order for more than there is to sell');
});

test('an item that hardly trades, or an absurd quote, does not win', () => {
  const rare = offer({ type_id: 2 }), odd = offer({ type_id: 3 }), real = offer({ type_id: 4 });
  const W = world({ hist: { 2: [0.2, 0.2, 5, 9e9], 3: [1000, 50, 28, 5e4], 4: GOOD }, buys: { 2: [{ p: 9e9, q: 1e6 }], 3: [{ p: 5e9, q: 1e6 }] } });
  assert.deepEqual(R.plan(W, [rare], 1e5).rows, []); assert.equal(R.plan(W, [rare], 1e5).isk, 0);
  near(R.plan(W, [odd], 1e5).per, 50, 'counts at what is paid for it, not at the quote');
  assert.deepEqual(R.plan(W, [rare, odd, real], 1e5).rows.map((r) => r.type), [4]);
  assert.equal(R.plan(world({ hist: {} }), [real], 1e5).isk, 0, 'no record, no price');
  assert.equal(R.plan(Object.assign(world({ hist: { 4: GOOD } }), { bids: () => null }), [real], 1e5).isk, 0, 'orders that could not be read');
  const sell = world({ side: 'sell', hist: { 3: [1000, 50, 28, 5e4] }, at: { 3: 5e9 } });
  near(R.plan(sell, [odd], 1e5).per, 50, 'the same for a sell order');
  assert.equal(R.plan(world({ side: 'sell', hist: { 3: GOOD }, at: { 3: null } }), [odd], 1e5).isk, 0, 'nobody sells it: no price to stand at');
});

test('no more counts than the market takes in a week, and than the buy orders take', () => {
  const one = offer({ type_id: 2 }), two = offer({ type_id: 2, lp_cost: 2000 });
  const few = Math.floor(10 * R.WEEK * R.SHARE), W = world({ hist: { 2: [10, 5, 28, 1e6] } });
  const p = R.plan(W, [one, two], 1e6);
  assert.equal(p.rows.reduce((n, r) => n + r.n, 0), few, 'two offers of the same item share the limit');
  assert.equal(p.left, 1e6 - few * 1000); near(p.per, few * 1e6 / 1e6, 'points nothing takes are worth nothing');
  const shallow = world({ hist: { 2: GOOD }, buys: { 2: [{ p: 1e6, q: 3 }] } });
  assert.equal(R.plan(shallow, [one], 1e5).rows[0].n, 3);
});

test('how fast it sells: a fifth of a day of trade a day, so a plan is never more than a week of it', () => {
  near(R.pace([406, 21, 28, 1], 500).day, 81.2); near(R.pace([406, 21, 28, 1], 500).days, 500 / 81.2);
  assert.deepEqual(R.pace(undefined, 5), { day: 0, days: 0 });
  const p = R.plan(world({ hist: { 1: GOOD } }), [offer({})], 1e8); assert.ok(p.rows[0].n > 0 && R.pace(GOOD, p.rows[0].n).days <= 7 + 1e-9);
});

test('what an offer asks for has to be bought at a real price', () => {
  const o = offer({ type_id: 2, isk_cost: 100000, required_items: [{ type_id: 9, quantity: 2 }] }), hist = { 2: GOOD, 9: [1000, 50, 28, 1e5] };
  near(R.plan(world({ hist, sells: { 9: [{ p: 1e5, q: 1e6 }] } }), [o], 1000).isk, 1e6 - 1e5 - 2e5);
  near(R.plan(world({ hist, sells: { 9: [{ p: 1, q: 1e6 }] } }), [o], 1000).isk, 1e6 - 1e5 - 1e5, 'a bait price counts as half of the usual one');
  assert.equal(R.plan(world({ hist, sells: { 9: [{ p: 1e5, q: 1 }] } }), [o], 1000).isk, 0, 'not enough in stock');
  assert.equal(R.plan(world({ hist: { 2: GOOD }, sells: { 9: [{ p: 1, q: 1e6 }] } }), [o], 1000).isk, 0, 'never traded');
  assert.equal(R.plan(world({ hist }), [offer({ type_id: 2, isk_cost: 1e6 * (1 - R.MARGIN / 2) })], 1000).isk, 0, 'a margin within the noise of the prices');
});

test('fees, and a blueprint less its materials', () => {
  const o = offer({ type_id: 2 }), hist = { 2: GOOD, 5: GOOD, 6: [1e6, 50, 28, 100] };
  near(R.plan(world({ hist, tax: 0.04, broker: 0.02 }), [o], 1000).isk, 960000); near(R.plan(world({ hist, side: 'sell', tax: 0.04, broker: 0.02 }), [o], 1000).isk, 940000);
  const W = world({ bp: { 77: [5, 1, 6, 1000] }, hist, sells: { 6: [{ p: 100, q: 1e9 }] } }), g = S.gives(offer({ type_id: 77 }), W.bp);
  assert.equal(g.type, 5); assert.ok(g.bp);
  const p = R.plan(W, [offer({ type_id: 77 })], 1000); near(p.isk, 1e6 - 1e5); assert.equal(p.rows[0].type, 5); assert.equal(p.rows[0].bp, g.bp);
});

test('the points go to whatever pays the most at that moment', () => {
  const best = offer({ type_id: 2 }), next = offer({ type_id: 3 }), last = offer({ type_id: 4 });
  const W = world({ hist: { 2: [10, 5, 28, 3e6], 3: [1000, 50, 28, 2e6], 4: GOOD }, buys: { 2: [{ p: 3e6, q: 1e6 }], 3: [{ p: 2e6, q: 1e6 }] } }), p = R.plan(W, [last, next, best], 20000);
  assert.deepEqual(p.rows.map((r) => [r.type, r.k]), [[2, 14], [3, 6]]); near(p.isk, 14 * 3e6 + 6 * 2e6); assert.equal(p.left, 0);
  assert.deepEqual(p.types.sort(), [2, 3]);
});

test('agents of the level, the division and the space asked for', () => {
  const A = [{ co: 1, dv: 0, lv: 4, n: 2, sec: 0.9, band: 'hi' }, { co: 1, dv: 0, lv: 4, n: 1, sec: 0.5, band: 'hi' }, { co: 1, dv: 0, lv: 4, n: 5, sec: 0.2, band: 'lo' }, { co: 2, dv: 1, lv: 4, n: 1, sec: 0.7, band: 'hi' }, { co: 3, dv: 0, lv: 3, n: 1, sec: 0.7, band: 'hi' }];
  assert.deepEqual(R.hiring(A, { lv: 4, dv: 0, sec: 'hi' }), { 1: { n: 3, sec: 0.5 } });
  assert.deepEqual(R.hiring(A, { lv: 4, dv: 0, sec: 'all' }), { 1: { n: 8, sec: 0.2 } });
  assert.equal(R.hiring(A, { lv: 0, dv: 0, sec: 'hi' }), null, 'every store');
  const stores = [{ corps: [3, 1], offers: [offer({ type_id: 77 }), offer({ type_id: 2 })] }, { corps: [2], offers: [] }];
  const l = R.pool(stores, R.hiring(A, { lv: 4, dv: 0, sec: 'hi' }), { 77: [5, 1] }, false);
  assert.deepEqual(l.map((s) => [s.i, s.corps.map((c) => c.co), s.offers.map((o) => o.type_id)]), [[0, [1], [2]]], 'no agent, no row; blueprints only when asked for');
  assert.equal(R.pool(stores, null, { 77: [5, 1] }, true)[0].offers.length, 2); assert.equal(R.pool(stores, null, {}, true).length, 2);
});

test('best first, and stores with the same result are one row', () => {
  const a = offer({ type_id: 2 }), b = offer({ type_id: 3 }), W = world({ hist: { 2: GOOD, 3: [1000, 50, 28, 2e6] }, buys: { 3: [{ p: 2e6, q: 1e6 }] } });
  const store = (i, co, n, offers) => ({ i, corps: [{ co, n, sec: 0.5 }], offers });
  const l = R.rank(W, [store(0, 11, 1, [a]), store(1, 12, 1, [b]), store(2, 13, 4, [a]), store(3, 14, 1, [offer({ type_id: 99 })]), store(4, 15, 1, [offer({ type_id: 98 })])], 1e4);
  assert.deepEqual(l.map((r) => r.corps.map((c) => c.co)), [[12], [13, 11], [14], [15]], 'stores that sell nothing are not thrown together');
});

test('both ways to sell are weighed for every store, and one of them orders the rows', () => {
  // 2 sells for the same either way, 3 is worth three times as much with a sell order, 4 has no buy orders at all
  const a = offer({ type_id: 2 }), b = offer({ type_id: 3 }), c = offer({ type_id: 4 }), hist = { 2: [1000, 50, 28, 2e6], 3: [1000, 50, 28, 9e6], 4: GOOD };
  const o = { hist, buys: { 2: [{ p: 2e6, q: 1e6 }], 4: [] }, at: { 2: 2e6, 3: 3e6 } }, store = (i, co, offers) => ({ i, corps: [{ co, n: 1, sec: 0.5 }], offers });
  const list = () => [store(0, 11, [a]), store(1, 12, [b]), store(2, 13, [c]), store(3, 14, [a])], buy = R.rank(world(o), list(), 1e4), sell = R.rank(world(Object.assign({ side: 'sell' }, o)), list(), 1e4);
  const show = (l) => l.map((r) => [r.corps.map((x) => x.co).join('+'), Math.round(r.by.buy.per), Math.round(r.by.sell.per)]);
  assert.deepEqual(show(buy), [['11+14', 2000, 2000], ['12', 1000, 3000], ['13', 0, 1000]]); assert.deepEqual(show(sell), [['12', 1000, 3000], ['11+14', 2000, 2000], ['13', 0, 1000]]);
  assert.ok(buy.every((r) => r.plan === r.by.buy && r.other === r.by.sell) && sell.every((r) => r.plan === r.by.sell && r.other === r.by.buy));
  for (const side of ['buy', 'sell']) near(buy[1].by[side].per, R.plan(world(Object.assign({}, o, { side })), [b], 1e4).per, 'the same number as when it is asked for alone: ' + side);
  const fee = R.rank(world(Object.assign({ tax: 0.04, broker: 0.02 }, o)), [store(0, 11, [a])], 1e4)[0]; near(fee.by.buy.per, 1920); near(fee.by.sell.per, 1880, 'the broker is paid for a sell order only');
});

test('stores that differ on one side only stay apart', () => {
  // 5 is a good exchange with a sell order and none into buy orders, so both stores come to the same into buy orders
  const a = offer({ type_id: 2 }), x = offer({ type_id: 5 }), W = world({ hist: { 2: GOOD, 5: [1000, 50, 28, 4e6] }, buys: { 5: [] }, at: { 5: 4e6 } });
  const l = R.rank(W, [{ i: 0, corps: [{ co: 11, n: 1 }], offers: [a] }, { i: 1, corps: [{ co: 12, n: 1 }], offers: [a, x] }], 1e4);
  assert.deepEqual(l.map((r) => [r.corps[0].co, r.by.buy.per, r.by.sell.per]), [[12, 1000, 4000], [11, 1000, 1000]], 'same on the chosen side: the better one on the other side first');
});

test('agents that give no missions are not in the list', () => {
  const map = read('app/map.js'), fn = /function agentList\(\) \{[\s\S]*?\n  \}/.exec(map)[0];
  assert.match(map, /var NO_MISSIONS = 500006;/); assert.match(fn, /NO_MISSIONS/);
  const c = { window: {} }; new Function('window', read('data/sysinfo.js'))(c.window);
  assert.ok(c.window.WC_SYS.fa.some((f) => f[0] === 500006), 'CONCORD Assembly is still known by this number');
});

test('the file: offers, stores and trades that fit together', () => {
  const c = { window: {} }; new Function('window', read('data/lpstore.js'))(c.window);
  const L = c.window.WC_LP, U = R.unpack(D), corps = U.stores.flatMap((s) => s.corps);
  assert.equal(D.v, 1); assert.match(D.day, /^\d{4}-\d\d-\d\d$/); assert.ok(D.days >= S.TRUST.days);
  assert.equal(new Set(corps).size, corps.length, 'a corporation has one store'); assert.ok(corps.every((x) => L.co.some((r) => r[0] === x)), 'every one has a name'); assert.ok(corps.length > L.co.length * 0.9);
  assert.ok(U.stores.every((s) => s.offers.length && s.offers.every((o) => o && o.type_id > 0 && o.quantity > 0 && o.lp_cost > 0 && o.isk_cost >= 0 && o.required_items.every((x) => x.type_id > 0 && x.quantity > 0))));
  assert.deepEqual(Object.keys(D.h).sort(), mkt.HUBS.map((h) => h.key).sort());
  for (const [hub, h] of Object.entries(D.h)) for (const [t, r] of Object.entries(h)) assert.ok(r.length === 4 && r[0] > 0 && r[1] > 0 && r[2] >= 1 && r[2] <= D.days && r[3] > 0, hub + ' ' + t + ' ' + r);
  assert.ok(Object.values(D.h.jita).filter(S.sure).length > 200, 'enough to go by in Jita');
  assert.ok(read('data/lprank.json').length < 400000, 'small enough for a phone');
});

test('the build takes in LP stores only, and stores with the same offers once', { skip: spawnSync('python3', ['--version']).status !== 0 && 'needs Python' }, () => {
  const o = (type_id, lp_cost, x) => Object.assign({ type_id, quantity: 1, lp_cost, isk_cost: 5, required_items: [] }, x), good = [o(587, 10), o(77, 20, { required_items: [{ type_id: 34, quantity: 3 }] })];
  const offers = { 1000130: good, 1000035: good.slice().reverse(), 1000036: [o(588, 10), o(589, 0), o(590, 10, { ak_cost: 1 })], 1000419: [o(591, 2500)] };
  const run = spawnSync('python3', ['-c', 'import json,sys\nsys.path.insert(0,"tools")\nfrom build_lprank import table\no,s,g,n=table(json.load(sys.stdin),{"77":[600,1,35,9]},{1000130,1000035,1000036})\nprint(json.dumps([o,s,sorted(g),sorted(n)]))'], { cwd: ROOT, input: JSON.stringify(offers), encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), [[[77, 1, 20, 5, 34, 3], [587, 1, 10, 5], [588, 1, 10, 5]], [[[1000035, 1000130], [0, 1]], [[1000036], [2]]], [587, 588, 600], [34, 35]], 'Paragon asks for EverMarks: its numbers are no LP');
});

test('the page never leaves a text out, and loads the ranking only when it is asked for', () => {
  const T = require('../app/i18n.js').T || require('../app/i18n.js'), src = read('app/lprank.js') + read('app/lpstore.js');
  const used = new Set([...src.matchAll(/'(lp[rs]\.[\w.]+)'/g)].map((m) => m[1])), known = Object.keys(T).filter((k) => /^lpr\./.test(k));
  assert.ok(known.length > 20); for (const k of used) assert.equal((T[k] || []).filter(Boolean).length, 7, k);
  assert.deepEqual(known.filter((k) => !used.has(k)), [], 'texts nothing shows');
  assert.ok(!read('map.html').includes('lprank.js')); assert.match(read('app/lpstore.js'), /loadScript\('app\/lprank\.js/);
  for (const f of ['.github/workflows/pages.yml', '.github/workflows/build.yml', 'desktop-map/scripts/prepare-web.js']) assert.ok(read(f).includes('app/lprank.js'), f);
});

test('a bid minimum can take several exchanges, or leave them to a lower bid', () => {
  const o = offer({ quantity: 10, lp_cost: 1800 });
  const buys = [{ p: 390000, q: 100, min: 100 }];
  const W = world({ hist: { 1: GOOD }, buys: { 1: buys } });
  near(R.plan(W, [o], 18000).isk, 39000000);
  assert.equal(R.plan(W, [o], 16200).isk, 0);
  buys.push({ p: 200000, q: 100 });
  near(R.plan(W, [o], 18000).isk, 39000000);
  near(R.plan(W, [o], 16200).isk, 18000000);
  buys.unshift({ p: 400000, q: 10 });
  near(R.plan(W, [o], 18000).isk, 4000000 + 18000000);
});

test('the ranking can sell the last units of a bid below its original minimum, all together', () => {
  const buys = [{ p: 150, q: 3, min: 5 }, { p: 50, q: 10 }];
  const W = world({ hist: { 1: GOOD }, buys: { 1: buys } });
  const o = offer({});
  assert.equal(R.plan(W, [o], 2000).isk, 100);
  assert.equal(R.plan(W, [o], 3000).isk, 450);
  assert.equal(R.plan(W, [o], 4000).isk, 500);
});

// Drive the page with station summaries and a local order book service.
function page(offers, hist, bp, lp, quotes, book, history = {}, at) {
  const out = {}, timers = [], calls = [], events = {}, cfg = { side: 'buy', hub: 'Jita', rank: { lp, bp: true, lv: 0 } };
  const w = { WCLpStore: S, WC_LP: { bp }, addEventListener() {}, WCMkt: {
    hub: () => ({}), stationPrices: async () => quotes,
    hubBook: async (_, x) => { calls.push(x); return { st: book(x), at }; }
  } };
  new Function('window', 'module', 'document', 'setTimeout', read('app/lprank.js'))(w, undefined,
    { getElementById: (id) => id === 'lprOut' ? out : {} }, (fn) => timers.push(fn));
  w.WCLpRank.init({
    cfg: () => cfg, typing: () => true, count: Number, save() {}, t: (...args) => args.join(' '), esc: String,
    data: async () => ({ ...history, h: { Jita: hist }, stores: [{ corps: [42], offers }] }),
    agents: async () => [], fees: () => ({ tax: 0, broker: 0 }), write: (el, html) => { el.html = html; },
    few: String, whole: String, per: String, daily: String, days: String, item: String, corpName: String, marketName: String, when: String
  }, { addEventListener(k, fn) { events[k] = fn; }, getClientRects: () => [1] });
  return { calls, setPoints(n) {
    events.change({ target: { dataset: { lr: 'lp' }, value: String(n) } });
    timers.splice(0).forEach((fn) => fn());
    return out.html;
  }, async show() {
    w.WCLpRank.show();
    await new Promise(setImmediate);
    timers.splice(0).forEach((fn) => fn());
    return out.html;
  } };
}

const bid = { buy: 1e6, buyVol: 100 };
const full = { buys: [{ p: 1e6, q: 100 }], sells: [] };

test('the selected blueprint pays for materials at actual depth', async () => {
  const p = page([offer({ type_id: 77 })], { 1: GOOD, 6: GOOD }, { 77: [1, 1, 6, 1] }, 8000,
    { 1: bid, 6: { sell: 500000, sell5: 500000, sellVol: 20 } },
    (x) => x === 1 ? full : { buys: [], sells: [{ p: 500000, q: 1 }, { p: 1200000, q: 19 }] });
  assert.match(await p.show(), /lpr.sum 500000</);
  assert.deepEqual(p.calls, [1, 6]);
});

test('a failed book is unread until reopened, an empty one stays empty', async () => {
  let down = true;
  const p = page([offer({})], { 1: GOOD }, {}, 1000, { 1: bid }, () => {
    if (down) throw new Error('429');
    return full;
  });
  const html = await p.show();
  assert.match(html, /as.st.err/); assert.match(html, /data-lrretry/);
  assert.doesNotMatch(html, /lpr.noSale|lpr.bestB|lpr.sum/);
  down = false;
  assert.match(await p.show(), /lpr.sum 1000000/);
  assert.deepEqual(p.calls, [1, 1]);
  const empty = page([offer({})], { 1: GOOD }, {}, 1000, { 1: bid }, () => ({ buys: [], sells: [] }));
  assert.match(await empty.show(), /lpr.noSale/);
  await empty.show(); assert.deepEqual(empty.calls, [1]);
});

test('two offers for one product share the same daily buyers', async () => {
  const p = page([offer({ type_id: 77, quantity: 5, lp_cost: 4000 }), offer({ type_id: 77 })],
    { 1: [5.82, 50, 28, 1e6] }, { 77: [1, 1] }, 7000, { 1: bid }, () => full);
  const html = await p.show();
  near(+/lpr.slow ([\d.]+)/.exec(html)[1], 8 / (5.82 * R.SHARE));
  assert.match(html, /lpr.perDay 1160000/);
});

test('160 units in four weeks permit eight SP-903 exchanges, including the older rounded file', () => {
  const o = offer({ type_id: 13263, lp_cost: 10875 });
  for (const [daily, n] of [[5.71, 8], [160 / 28, 8], [159 / 28, 7]]) {
    const w = world({ side: 'sell', hist: { 13263: [daily, 4, 28, 1e6] } });
    assert.equal(R.plan(w, [o], 100000).rows[0].n, n);
  }
});

test('the ranking shows how many days of the regional trade history are missing', async () => {
  for (const label of require('../app/i18n.js')['lpr.day']) assert.match(label, /EVE Ref/);
  const data = { day: '2026-12-12', days: 28, missing: 2, o: [], s: [], h: {} };
  const show = meta => page([offer({})], { 1: GOOD }, {}, 1000, { 1: bid }, () => full, meta).show();
  const html = await show(R.unpack(data));
  assert.match(html, /lpr.day 2026-12-12/);
  assert.match(html, /lpr.missing 2 28/);
  assert.doesNotMatch(await show({ day: data.day }), /lpr.missing/);
  assert.doesNotMatch(await show({ ...data, missing: 0 }), /lpr.missing/);
});

test('reaching the order book limit leaves a partial ranking, not a best store or a claim of no sales', async () => {
  const hist = { 1: GOOD }, quotes = { 1: bid }, required_items = [];
  for (let type_id = 2; type_id <= 401; ++type_id) {
    hist[type_id] = [1000, 50, 28, 1];
    quotes[type_id] = { sell: 1, sellVol: 100 };
    required_items.push({ type_id, quantity: 1 });
  }
  const p = page([offer({ required_items })], hist, {}, 1000, quotes, x => x === 1 ? full : { buys: [], sells: [{ p: 1, q: 100 }] });
  const html = await p.show();
  assert.match(html, /lpr.partial/);
  assert.doesNotMatch(html, /lpr.bestB|lpr.noSale/);
});

test('the price time survives a cached station summary and an older ESI order book', async () => {
  const at = Date.now() - 120000;
  const q = Object.defineProperty({ 1: bid }, 'at', { value: at });
  for (const time of [at - 60000, at + 60000]) {
    const p = page([offer({})], { 1: GOOD }, {}, 1000, q, () => full, {}, time);
    assert.match(await p.show(), new RegExp('lps.read ' + Math.min(at, time)));
  }
});

test('a change after the book budget is used cannot leave a new unchecked winner on screen', async () => {
  const hist = { 1: GOOD, 401: [1000, 50, 28, 4e6] }, quotes = { 1: bid, 401: { buy: 4e6, buyVol: 100 } };
  const required_items = Array.from({ length: 399 }, (_, i) => {
    const type_id = i + 2;
    hist[type_id] = [1000, 50, 28, 1];
    quotes[type_id] = { sell: 1, sellVol: 100 };
    return { type_id, quantity: 1 };
  });
  const p = page([offer({ required_items }), offer({ type_id: 401, lp_cost: 2000 })], hist, {}, 1000, quotes,
    x => x === 1 ? full : { buys: [], sells: [{ p: 1, q: 100 }] });
  assert.match(await p.show(), /lpr.bestB/);
  assert.equal(p.calls.length, 400);
  const html = p.setPoints(2000);
  assert.match(html, /lpr.partial/);
  assert.doesNotMatch(html, /lpr.bestB|lpr.sum 4000000/);
});

test('one-day highlights follow the selected LP amount without rounding down', async () => {
  const p = page([offer({})], { 1: [100, 10, 28, 1e6] }, {}, 20000, { 1: bid }, () => full);
  const html = await p.show();
  assert.match(html, /class="lp-day">lpr.quick/);
  assert.match(html, /class="lpr-top lp-fast"/);
  assert.doesNotMatch(p.setPoints(21000), /lp-day|lp-fast|lpr.quick/);
});
