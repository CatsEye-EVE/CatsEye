// The LP calculator (app/lpstore.js): what an exchange leaves in ISK for a point, and the data it stands on (data/lpstore.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const S = require('../app/lpstore.js');
const load = (file, name) => { const w = {}; new Function('window', read(file))(w); return w[name]; };
const L = load('data/lpstore.js', 'WC_LP'), I = load('data/items.js', 'WC_ITEMS'), R = load('data/reproc.js', 'WC_REPROC');

const BP = { 900: [901, 2, 34, 100, 35, 10] };                       // two units of 901 a run, from 100 of 34 and 10 of 35
const offer = (o) => Object.assign({ offer_id: 1, type_id: 587, quantity: 1, lp_cost: 1000, isk_cost: 0, ak_cost: 0, required_items: [] }, o);
const P = (o) => Object.assign({ out: (t) => ({ 587: 1000, 901: 5000 }[t] || null), cost: (t) => ({ 34: 5, 35: 20, 40: 300 }[t] || null), tax: 0.05, broker: 0.01, side: 'buy', times: 1 }, o);

test('an item: price less tax, ISK and the items asked for, over the points', () => {
  const r = S.value(offer({ quantity: 10, lp_cost: 50, isk_cost: 2000, required_items: [{ type_id: 40, quantity: 3 }] }), BP, P());
  assert.equal(r.gross, 10000); assert.equal(r.fee, 500); assert.equal(r.cost, 2900); assert.equal(r.profit, 6600); assert.equal(r.per, 132);
  assert.equal(S.value(offer({ quantity: 10 }), BP, P({ side: 'sell' })).fee, 600, 'a sell order pays the broker too');
});
test('a blueprint is the product of its runs less the materials of every run', () => {
  const r = S.value(offer({ type_id: 900, quantity: 3, lp_cost: 100 }), BP, P({ tax: 0 }));
  assert.deepEqual([r.type, r.n, r.bp], [901, 6, true]);
  assert.deepEqual(r.need.map((x) => [x.type, x.n, x.mat]), [[34, 300, true], [35, 30, true]]);
  assert.equal(r.profit, 30000 - 1500 - 600); assert.equal(r.per, 279);
});
test('without a price on either side there is no answer, and it says which item', () => {
  const a = S.value(offer({ type_id: 1 }), BP, P()), b = S.value(offer({ required_items: [{ type_id: 77, quantity: 1 }] }), BP, P());
  assert.equal(a.per, null); assert.deepEqual(a.miss, [1]); assert.equal(b.profit, null); assert.deepEqual(b.miss, [77]);
});
test('the price is the one for everything the points held pay for', () => {
  const asked = []; S.value(offer({ quantity: 10, required_items: [{ type_id: 40, quantity: 2 }] }), BP, P({ times: 7, out: (t, n) => { asked.push(n); return 1; }, cost: (t, n) => { asked.push(n); return 1; } }));
  assert.deepEqual(asked, [70, 14]);
  assert.equal(S.times(2500, 1000), 2); assert.equal(S.times(999, 1000), 0); assert.equal(S.times(0, 1000), 0);
});
test('offers for analysis kredits or without points are not weighed', () => {
  assert.ok(S.counts(offer())); assert.ok(!S.counts(offer({ lp_cost: 0 }))); assert.ok(!S.counts(offer({ ak_cost: 5 }))); assert.ok(!S.counts(offer({ quantity: 0 })));
});
test('rows without a value come last in both directions, equal ones keep one order', () => {
  const l = [{ id: 3, per: null }, { id: 2, per: 5 }, { id: 1, per: 5 }, { id: 4, per: -9 }];
  assert.deepEqual(S.order(l, 'per', -1).map((r) => r.id), [1, 2, 4, 3]); assert.deepEqual(S.order(l, 'per', 1).map((r) => r.id), [4, 1, 2, 3]);
  assert.ok(S.thin(0, 1) && S.thin(4, 10) && !S.thin(5, 10) && !S.thin(null, 10), 'unknown volume hides nothing');
});
test('saved settings that make no sense are dropped', () => {
  const hubs = ['jita', 'amarr'], rank = { lp: 100000, lv: 4, dv: 0, sec: 'hi', bp: false };
  assert.deepEqual(S.readCfg(null, hubs), { co: S.FIRST, hub: 'jita', side: 'buy', kind: '', thin: false, have: {}, view: 'store', rank });
  assert.deepEqual(S.readCfg({ co: 1000035, hub: 'amarr', side: 'sell', kind: 'bp', thin: true, have: { 1000035: 500, x: 1, 1000036: -4, 1000037: 1.5, 1000038: 1e12 } }, hubs),
    { co: 1000035, hub: 'amarr', side: 'sell', kind: 'bp', thin: true, have: { 1000035: 500 }, view: 'store', rank });
  const own = { lp: 5000, lv: 0, dv: 2, sec: 'null', bp: true };
  assert.deepEqual(S.readCfg({ view: 'rank', rank: own }, hubs).rank, own); assert.equal(S.readCfg({ view: 'rank' }, hubs).view, 'rank');
  assert.deepEqual(S.readCfg({ view: 'x', rank: { lp: 999, lv: 6, dv: 3, sec: 'x', bp: 1 } }, hubs).rank, rank); assert.deepEqual(S.readCfg({ rank: { lp: 1e9, lv: '4' } }, hubs).rank, rank);
  assert.equal(S.readCfg({ co: '"><b>', hub: 'x', side: 1, kind: 7, thin: 'yes' }, hubs).co, S.FIRST);
});

test('points out of the game: only sound rows, and the stores they can be spent in, most points first', () => {
  const by = S.points([{ corporation_id: 1000130, loyalty_points: 500 }, { corporation_id: 1000035, loyalty_points: 9000 }, { corporation_id: 1000036, loyalty_points: 0 }, { corporation_id: '1', loyalty_points: 5 }, { corporation_id: 7, loyalty_points: 1.5 }, null, { corporation_id: 1000999, loyalty_points: 77 }]);
  assert.deepEqual(by, { 1000130: 500, 1000035: 9000, 1000999: 77 });
  assert.deepEqual(S.points(null), {}); assert.deepEqual(S.points({ error: 'x' }), {});
  assert.deepEqual(S.stores(by, L.co), [[1000035, 9000], [1000130, 500]], 'a corporation without a store is left out');
  assert.deepEqual(S.stores({}, L.co), []);
});
test('the login may be asked for the points, and names the permission in its list', () => {
  assert.ok(read('app/sso.js').includes("'" + S.SCOPE + "'")); assert.match(read('app/map.js'), /SSO_FEATS = \[[^\]]*'lp'\]/);
});

test('the data file: every corporation has a store and a name in seven languages', () => {
  assert.ok(L.co.length > 150 && L.g.length <= L.co.length); assert.ok(L.co.some((c) => c[0] === S.FIRST));
  for (const c of L.co) { assert.ok(L.g[c[2]] && (c[1] < 0 || L.fa[c[1]]), c[0]); assert.equal(c.slice(3).length, 7); assert.ok(c.slice(3).every((n) => typeof n === 'string' && n), c[0]); }
  for (const f of L.fa) assert.equal(f.slice(1).filter(Boolean).length, 7);
});
test('the data file: the items, products and materials are known to the market', () => {
  const known = new Set(I.t.map((r) => r[0])), of = S.index(L);
  assert.ok(Object.keys(of).length > 1000); for (const g of L.g) assert.ok(g.slice(1).every((d) => d > 0), 'ids grow');
  for (const [bp, b] of Object.entries(L.bp)) { assert.ok(b.length % 2 === 0 && b[1] > 0, bp); for (let k = 0; k < b.length; k += k ? 2 : 2) assert.ok(known.has(b[k]), bp + ' ' + b[k]); }
  const s = S.sellers(L, 17715);                                     // Gila, from its blueprint
  assert.ok(s.length && s.every((c) => L.co.some((x) => x[0] === c))); assert.deepEqual(S.sellers(L, 34), []);
});
test('the data file: what can be reprocessed, and what comes out of compressed ore', () => {
  const groups = new Set(L.re), bad = I.t.filter((r) => groups.has(I.g[r[1]][0]) && !R.m[r[0]]);
  assert.deepEqual(bad.map((r) => r[0]), [], 'an item offered for reprocessing that gives nothing');
  for (const m of [34, 35, 36, 37, 38, 39, 40, 11399]) assert.ok(L.ore.includes(m), m);
});
test('the market counts the stores of an item as the page does', () => {
  const src = read('app/mktview.js'), n = new Function(/function lpCount\(L, type\) \{[\s\S]*?\n  \}/.exec(src)[0] + '; return lpCount;')();
  for (const type of [17715, 34, 30488, 28758]) assert.equal(n(L, type), S.sellers(L, type).length, type);
});

test('One store follows the ranking hub even during an older price load', async () => {
  const cfg = { co: 1, hub: 'Jita', view: 'store' }, requests = [];
  const w = { WC_LP: { bp: {} }, WCMkt: {
    hub: (station) => ({ station }),
    stationPrices: (station) => new Promise((resolve) => requests.push({ station, resolve }))
  } };
  const src = read('app/lpstore.js').replace('  var pub =', `
    el = {}; ready = true; cfg = window.cfg;
    texts = paint = look = readPoints = function () {};
    readTrades = function () { return Promise.resolve(null); };
    cache[1] = { at: Date.now(), l: [window.offer] };
    window.price = function () { return quoted(587, 1, 'buy'); };
    var pub =`);
  w.cfg = cfg; w.offer = offer({});
  new Function('window', 'module', 'setTimeout', src)(w, undefined, () => {});
  const show = async (hub) => { cfg.hub = hub; w.WCLpStore.show(); await new Promise(setImmediate); };
  await show('Jita');
  requests[0].resolve({ 587: { buy: 30e6 } });
  await show('Jita');
  assert.equal(w.price(), 30e6);
  await show('Amarr');
  assert.deepEqual(requests.map((r) => r.station), ['Jita', 'Amarr']);
  requests[1].resolve({ 587: { buy: 20e6 } });
  await new Promise(setImmediate);
  assert.equal(w.price(), 20e6);
  await show('Jita'); await show('Amarr');
  requests[3].resolve({ 587: { buy: 21e6 } });
  requests[2].resolve({ 587: { buy: 31e6 } });
  await new Promise(setImmediate);
  assert.equal(w.price(), 21e6);
});

test('hidden store pauses discovery and painting, then reuses completed books on return', async () => {
  const calls = [], pages = [];
  let shown = false;
  const root = { getClientRects: () => shown ? [{}] : [], pages, WCMkt: {
    hub: () => ({}), hubBook: async (_, type) => { calls.push(type); return { st: type }; },
    historyAt: async () => [], summary: () => ({})
  } };
  const setup = `
    el = root; ready = true; cfg = { view: 'store', hub: pricedHub }; offers = []; at = Date.now();
    texts = readPoints = function () {};
    table = function () { return { rows: [{ type: books[1] ? 2 : 1, need: [] }] }; };
    $ = function () {}; html = function () { return books[1]; };
    write = function (_, page) { root.pages.push(page); }; later = paint;
    root.resume = function () { look(job); paint(); };
  `;
  new Function('window', read('app/lpstore.js').replace('  var pub =', setup + '  var pub ='))(root);
  root.resume();
  assert.deepEqual(calls, []);
  assert.deepEqual(pages, []);
  shown = true; root.WCLpStore.show();
  shown = false; pages.length = 0;
  await new Promise(setImmediate);
  assert.deepEqual(calls, [1]);
  assert.deepEqual(pages, []);
  shown = true; root.WCLpStore.show();
  await new Promise(setImmediate);
  assert.deepEqual(calls, [1, 2]);
  assert.equal(pages[0], 1);
});

function quoteRow(o, points, book, parts = {}, side = 'buy', history) {
  const w = { WC_LP: { bp: {} }, WCMkt: require('../app/mkt.js'), WCAppraisal: {
    marketName: String, nf: (v, d) => String(+v.toFixed(d)), typeName: String
  } };
  const setup = `
    root.sample = function (o, points, book, parts, side, history) {
      api = { t: (...a) => a.join(' '), when: String, load: () => ({ on: false }) };
      cfg = { hub: 'jita', co: 42, have: { 42: points }, side };
      trades = { day: '2026-12-23', days: 28, missing: 2, h: { jita: { 587: [1000, 50, 26, 1000] } } };
      quotes = { 587: { buy: 1000 } };
      books = Object.assign({ 587: book }, parts);
      if (history) {
        asked[587] = 'ok'; sums[587] = history; cfg.thin = true;
        trades.h.jita[34] = [50, 3, 25, 20];
      }
      offers = [o];
      return { r: row(o), html: html() };
    };
  `;
  new Function('window', read('app/lpstore.js').replace('  var pub =', setup + '  var pub ='))(w);
  return w.sample(o, points, book, parts, side, history);
}

test('one store identifies the trade data behind its estimate and withholds advice on an unread book', () => {
  const { html } = quoteRow(offer({}), 1000, null);
  assert.match(html, /lpr.day 2026-12-23/);
  assert.match(html, /lpr.missing 2 28/);
  assert.doesNotMatch(html, /lps.best|lps.noSure/);
});

test('one store ignores bids above the offered quantity and prices only whole exchanges', () => {
  const bids = [{ p: 1000, q: 100, min: 100 }, { p: 80, q: 5 }, { p: 10, q: 3 }];
  const book = { buys: bids, buy: 1000, sells: [], sell: null };
  const { r } = quoteRow(offer({ quantity: 5 }), 2000, book);
  assert.equal(r.can, 1);
  assert.equal(r.gross, 400);
  const { r: enough } = quoteRow(offer({ quantity: 5 }), 20000, book);
  assert.equal(enough.can, 20);
  assert.equal(enough.gross, 5000);
  const { r: short } = quoteRow(offer({ quantity: 5 }), 2000, { ...book, buys: bids.slice(0, 1) });
  assert.equal(short.per, null);
});

test('a smaller LP sale needs only the inputs for the exchanges that fit', () => {
  const o = offer({ required_items: [{ type_id: 34, quantity: 2 }] });
  const b = { buy: 100, buys: [{ p: 100, q: 1 }], sells: [] };
  const part = { sell: 5, sells: [{ p: 5, q: 2 }, { p: 50, q: 10 }], buys: [] };
  const { r } = quoteRow(o, 3000, b, { 34: part });
  assert.equal(r.can, 1);
  assert.equal(r.profit, 90);
});

test('a store cannot recommend more exchanges than its required items can supply', () => {
  const o = offer({ required_items: [{ type_id: 34, quantity: 2 }] });
  const b = { buy: 100, buys: [{ p: 100, q: 100 }], sells: [] };
  const part = { sell: 5, sells: [{ p: 5, q: 2 }, { p: 5.04, q: 3 }], buys: [] };
  for (const side of ['sell', 'buy']) {
    const { r, html } = quoteRow(o, 3000, { ...b, sell: 150, sells: [{ p: 150, q: 20 }] }, { 34: part }, side);
    assert.equal(r.can, 2);
    assert.equal(r.cost, 10.04);
    assert.match(html, /lps.inputs 2/);
  }
  const low = quoteRow(o, 3000, b, { 34: { ...part, sells: [{ p: 5, q: 1 }] } });
  assert.equal(low.r.per, null);
  assert.doesNotMatch(low.html, /lps.best/);
});

test('the store checks blueprint materials along with the product and keeps the older price time', async () => {
  const calls = [], at = Date.now() - 60000;
  const w = { getClientRects: () => [1], WCMkt: {
    hub: () => ({}), historyAt: async () => [], summary: () => null,
    hubBook: async (_, type) => { calls.push(type); return { st: {}, at: type === 34 ? at : at + 5000 }; }
  } };
  const setup = `
    el = root; ready = true; cfg = { view: 'store', hub: pricedHub }; offers = []; pricedAt = Date.now();
    table = () => ({ rows: [{ type: 901, need: [{ type: 34, mat: true }] }] });
    root.start = () => look(job);
    root.at = () => pricedAt;
    later = () => {};
  `;
  new Function('window', read('app/lpstore.js').replace('  var pub =', setup + '  var pub ='))(w);
  w.start(); await new Promise(setImmediate);
  assert.deepEqual(calls.sort(), [34, 901]);
  assert.equal(w.at(), at);
});

test('days of trade use the sale that fits the book, even for a single trade in a month', () => {
  const b = { buy: 100, buys: [{ p: 100, q: 1 }], sells: [] };
  const { html } = quoteRow(offer({}), 3000, b, {}, 'buy', { vol30: 1 / 30, days30: 1, trades30: 1 / 30, mid30: 100 });
  assert.match(html, /lps.days 30(?:<| ·)/);
  assert.match(html, />0\.03<\/td>/);
  assert.match(html, /lps.few 1 0\.03/);
  assert.doesNotMatch(html, /lpr.day/);
});

test('an ESI-priced product still credits the ranking history used to value its materials', () => {
  const b = { buy: 100, buys: [{ p: 100, q: 1 }], sells: [] };
  const parts = { 34: { sell: 1, sells: [{ p: 1, q: 2 }], buys: [] } };
  const o = offer({ required_items: [{ type_id: 34, quantity: 2 }] });
  const { r, html } = quoteRow(o, 1000, b, parts, 'buy', { vol30: 100, days30: 30, trades30: 10, mid30: 100 });
  assert.equal(r.cost, 20);
  assert.match(html, /lpr.day 2026-12-23/);
  assert.match(html, /lpr.missing 2 28/);
});

test('an item first checked as a material gets its history when it becomes a product', async () => {
  const books = [], histories = [];
  const w = { getClientRects: () => [1], WCMkt: {
    hub: () => ({}), historyAt: async (_, type) => { histories.push(type); return []; }, summary: () => null,
    hubBook: async (_, type) => { books.push(type); return { st: {} }; }
  } };
  const setup = `
    el = root; ready = true; cfg = { view: 'store', hub: pricedHub }; offers = [];
    table = () => ({ rows: root.rows });
    root.start = () => look(job);
    later = () => {};
  `;
  new Function('window', read('app/lpstore.js').replace('  var pub =', setup + '  var pub ='))(w);
  w.rows = [{ type: 901, need: [{ type: 34, mat: true }] }];
  w.start(); await new Promise(setImmediate);
  assert.deepEqual(books.sort(), [34, 901]);
  assert.deepEqual(histories, [901]);
  w.rows = [{ type: 34, need: [] }];
  w.start(); await new Promise(setImmediate);
  assert.deepEqual(books.sort(), [34, 901]);
  assert.deepEqual(histories, [901, 34]);
});

test('one-day highlight needs enough volume and orders for the full exchange', () => {
  const book = { buy: 1000, buys: [{ p: 1000, q: 500 }], sells: [] };
  const html = (n, lp = 1000, b = book) => quoteRow(offer({ quantity: n }), lp, b).html;
  assert.match(html(100, 2000), /class="lp-day">lpr.quick/);
  assert.doesNotMatch(html(201), /lp-day/);
  assert.doesNotMatch(html(1, 500), /lp-day/);
  assert.doesNotMatch(html(1, 1000, null), /lp-day/);
  assert.doesNotMatch(html(100, 2000, { ...book, buys: [{ p: 1000, q: 100 }] }), /lp-day/);
  assert.doesNotMatch(quoteRow(offer({}), 1000, book, {}, 'buy', { vol30: 100, days30: 1, trades30: 10, mid30: 1000 }).html, /lp-day/);
});
