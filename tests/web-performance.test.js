'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read, mapGraph} = require('./helpers');

function part(file, start, end) {
  const src = read('app/' + file + '.js');
  const i = src.indexOf(start), j = src.indexOf(end, i + 1);
  assert.ok(i >= 0 && j > i, start);
  return src.slice(i, j);
}

test('chain exits reuse the five trade hub distance tables and other origins stay bounded', () => {
  const {S, adj} = mapGraph();
  const byId = Object.fromEntries(S.map(s => [s.id, s.i]));
  const ctx = {S, adj, byId};
  vm.runInNewContext(part('map', '  var jumpFrom', '  function ptName') +
    part('chain', '  var HUBS =', ';') + '; var api = {jumps: jumpsBetween};' +
    part('chain', '  function hubJumps', '  function exitsFrom'), ctx);
  const size = () => ctx.jumpFrom.size ?? Object.keys(ctx.jumpFrom).length;
  const expected = Array.from(ctx.HUBS, h => {
    const d = new Map([[byId[h], 0]]);
    for (const [i, n] of d) for (const j of adj[i]) if (!d.has(j)) d.set(j, n + 1);
    return {h, d};
  });
  for (const s of S.slice(0, 50)) {
    const want = expected.map(({h, d}) => [h, d.get(s.i)]).filter(x => x[1] != null).sort((a, b) => a[1] - b[1]);
    assert.deepEqual(Array.from(ctx.hubJumps(s.id), x => [x.h, x.n]), want);
  }
  assert.equal(size(), 5);
  for (const s of S.slice(0, 50)) assert.equal(ctx.jumpsBetween(s.id, s.id), 0);
  assert.ok(size() <= 16);
  assert.equal(ctx.jumpsBetween(ctx.HUBS[0], ctx.HUBS[1]), expected[0].d.get(byId[ctx.HUBS[1]]));
  assert.equal(ctx.jumpsBetween(-1, ctx.HUBS[0]), null);
});

test('market suggestions leave lower priority matches unranked when 30 names already start with the query', () => {
  const ctx = {window: {}, lang: () => 'en', nlang: () => 'en', heat: null, searchIdx: null, byType: {}};
  vm.runInNewContext(read('data/items.js'), ctx);
  const I = ctx.I = ctx.window.WC_ITEMS;
  vm.runInNewContext(part('mktview', '  function buildSearch', '  function showSuggest'), ctx);
  const rank = ctx.searchRank();
  const prefixes = I.n.map((s, i) => i).filter(i => /^a/i.test(I.n[i]));
  const order = (a, b) => (rank[I.t[a][0]] || 0) - (rank[I.t[b][0]] || 0) || I.n[a].length - I.n[b].length || a - b;
  const want = Array.from(prefixes.sort(order).slice(0, 30));
  const ids = new Set(prefixes.map(i => String(I.t[i][0])));
  let other = 0;
  ctx.rankMap = new Proxy(rank, {get(target, key) { if (!ids.has(key)) other++; return target[key]; }});
  assert.deepEqual(Array.from(ctx.search(' A ')), want);
  assert.equal(other, 0);
  ctx.heat = {t: [[I.t[prefixes.at(-1)][0]]]};
  assert.equal(ctx.search('a')[0], prefixes.at(-1));
});

test('replay skips distant pairs and still joins overlapping ships of different sizes', () => {
  let checks = 0;
  const math = Object.create(Math);
  math.abs = x => { checks++; return Math.abs(x); };
  const ctx = {Math: math};
  vm.runInNewContext(part('pvp3d', '  function spreadOut', '  function camRot'), ctx);
  const items = Array.from({length: 300}, (_, i) => ({x: (i * 71 % 300) * 40, y: 0, s: 18, key: i, side: i % 2}));
  items[0].s = 84; // 40 < (84 + 18) * 0.4
  items[0].keep = true;
  const moves = ctx.spreadOut(items);
  assert.deepEqual(Array.from(moves[0]), [0, 0]);
  assert.ok(moves[items.findIndex(p => p.x === 40)]);
  assert.equal(moves.filter(Boolean).length, 2);
  assert.ok(checks < items.length * 10, checks + ' coordinate comparisons');
});

const wait = () => new Promise(resolve => setImmediate(resolve));
function market() {
  const scripts = [], alerts = [], writes = [], main = {};
  const hub = require('../app/mkt.js').hub('jita');
  const ctx = {
    window: {}, document: {
      createElement: () => ({}), head: {appendChild: el => scripts.push(el)},
      getElementById: id => id === 'mmain' ? main : null,
      querySelector: () => ({set outerHTML(html) { writes.push(html); }})
    },
    api: {
      lang: () => 'ko', t: (...args) => args.join(' '), notify: x => alerts.push(x),
      sysName: () => 'Jita', load: (k, d) => k === 'mktMine' ? [{type: 34, hub: 'jita', price: 10, side: 's'}] : d
    },
    Mkt: {hub: () => hub, HUBS: [hub], orders: async () => []},
    qTip: () => '', markNav: () => {}, fullIsk: String, shown: false, st: {page: {board: 'mine'}},
    I: null, byType: {}, gOf: {}, FIRST: [], itemsLoad: null, langLoad: {}
  };
  vm.runInNewContext(part('map', '  var sysInfo = null', '  function loadStyle'), ctx);
  ctx.api.loadScript = ctx.loadScript;
  vm.runInNewContext(part('mktview', '  var LIDX', '  var C =') +
    part('mktview', '  function $(id)', '  function placeName') +
    part('mktview', '  // ---------- data ----------', '  function watch()') +
    part('mktview', '  var ORD_SCOPE', '  function mineAdd'), ctx);
  async function load(el) {
    vm.runInNewContext(read(el.src.split('?')[0]), ctx);
    el.onload();
    await wait();
  }
  return {ctx, hub, scripts, alerts, writes, load};
}

test('My orders reads and replaces each group once while comparing each own price separately', async () => {
  const {ctx, hub, writes} = market();
  ctx.shown = true;
  const order = (order_id, price, buy = false) => ({
    order_id, price, is_buy_order: buy, type_id: 34, location_id: hub.station, region_id: hub.region, system_id: hub.system
  });
  ctx.mineGame = [order(1, 9), order(2, 12), order(3, 6, true), order(4, 7, true)];
  let calls = 0;
  ctx.Mkt.orders = async () => {
    calls++;
    return [...ctx.mineGame, order(5, 11), order(6, 6.5, true), {...order(7, 1), location_id: 99}];
  };
  ctx.renderMine();
  await wait();
  assert.deepEqual(Object.values(ctx.mineRes).map(x => x.best).sort(), [11, 11, 11, 6.5, 6.5]);
  assert.deepEqual([1, 2, 3, 4].map(id => ctx.mineRes['o' + id].under), [false, true, true, false]);
  assert.equal(writes.length, 2);
  assert.equal(calls, 2);
});

test('background order checks wait for a real alert to load names and notify only once', async () => {
  const {ctx, hub, scripts, alerts, load} = market();
  let price = 11, checks = 0;
  ctx.Mkt.orders = async () => { checks++; return [{location_id: hub.station, price}]; };
  ctx.mineTick();
  await wait();
  assert.equal(scripts.length, 0);
  assert.equal(checks, 1);
  price = 8;
  ctx.mineTick();
  await wait();
  assert.equal(scripts.length, 3);
  for (const s of scripts) await load(s);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].title, 'mine.alertT ' + ctx.itemName(ctx.byType[34]));
  assert.equal(alerts[0].orderType, 34);
  assert.equal(alerts[0].place, 'Jita');
  assert.deepEqual(Array.from(alerts[0].eventId), [8, 10]);
  ctx.mineTick();
  await wait();
  assert.equal(alerts.length, 1);
});

test('Market and a fitting report share pending item scripts, including language data', async () => {
  const {ctx, scripts, load} = market();
  ctx.root = ctx.window;
  vm.runInNewContext(part('opintel', '  function loadItems', '  function moduleNames'), ctx);
  const prices = ctx.ensureData(), report = ctx.loadItems(ctx.api, 'ko');
  assert.equal(scripts.filter(s => s.src === 'data/items.js').length, 1);
  for (const s of scripts) await load(s);
  await Promise.all([prices, report]);
  assert.equal(scripts.filter(s => s.src === 'data/items_ko.js').length, 1);
  assert.equal(ctx.I, ctx.window.WC_ITEMS);
  assert.ok(ctx.I.n[ctx.byType[34]]);
});

test('script loads distinguish content tags and a failure can be retried', async () => {
  const {ctx, scripts} = market();
  const request = () => ctx.api.loadScript('data/map_live.js', 'a');
  const a = request(), b = request(), c = ctx.api.loadScript('data/map_live.js', 'b');
  assert.equal(scripts.length, 2);
  scripts[0].onerror();
  scripts[1].onload();
  await Promise.all([assert.rejects(a), assert.rejects(b), c]);
  const retry = request();
  assert.equal(scripts.length, 3);
  scripts[2].onload();
  await retry;
});

test('an older price check cannot overwrite a refreshed order group', async () => {
  const {ctx, hub, writes} = market();
  ctx.shown = true;
  const replies = [];
  ctx.Mkt.orders = () => new Promise(resolve => replies.push(price => resolve([{location_id: hub.station, price}])));
  ctx.renderMine();
  ctx.renderMine();
  replies[1](9);
  await wait();
  replies[0](11);
  await wait();
  assert.equal(Object.values(ctx.mineRes)[0].best, 9);
  assert.equal(writes.length, 1);
});

test('an undercut with notifications disabled needs no data scripts', async () => {
  const {ctx, hub, scripts, alerts} = market();
  const load = ctx.api.load;
  ctx.api.load = (k, d) => k === 'mineAlert' ? false : load(k, d);
  ctx.Mkt.orders = async () => [{location_id: hub.station, price: 8}];
  ctx.mineTick();
  await wait();
  assert.equal(scripts.length, 0);
  assert.equal(Object.values(ctx.mineRes)[0].under, true);
  assert.equal(alerts.length, 0);
});

test('a delayed background quote cannot replace a newer table price or send a stale alert', async () => {
  const {ctx, hub, scripts, alerts, load, writes} = market();
  const ready = ctx.ensureData();
  for (const s of scripts) await load(s);
  await ready;
  ctx.shown = true;
  const replies = [];
  ctx.Mkt.orders = () => new Promise(resolve => replies.push(price => resolve([{location_id: hub.station, price}])));
  ctx.mineTick();
  await wait();
  ctx.renderMine();
  replies[1](11);
  await wait();
  replies[0](8);
  await wait();
  assert.equal(Object.values(ctx.mineRes)[0].best, 11);
  assert.equal(alerts.length, 0);
  assert.equal(writes.length, 1);

  // Opening the table while the monitor waits for the same book must still deliver a real alert.
  ctx.mineTick();
  await wait();
  ctx.renderMine();
  replies[2](8);
  replies[3](8);
  await wait();
  assert.equal(alerts.length, 1);
  assert.deepEqual(Array.from(alerts[0].eventId), [8, 10]);
});

test('removing a manual order while its item name loads cancels the alert', async () => {
  const {ctx, hub, scripts, alerts, load} = market();
  ctx.Mkt.orders = async () => [{location_id: hub.station, price: 8}];
  ctx.mineTick();
  await wait();
  assert.ok(scripts.length);
  ctx.api.load = (k, d) => d;
  ctx.renderMine();
  for (const s of scripts) await load(s);
  assert.equal(alerts.length, 0);
});

test('alerts use the selected item language even if the catalogue was loaded in another language', async () => {
  const {ctx, hub, scripts, alerts, load} = market();
  const ready = ctx.ensureData();
  for (const s of scripts.splice(0)) await load(s);
  await ready;
  ctx.api.nameLang = () => 'ja';
  ctx.Mkt.orders = async () => [{location_id: hub.station, price: 8}];
  ctx.mineTick();
  await wait();
  assert.deepEqual(scripts.map(s => s.src), ['data/items_ja.js']);
  await load(scripts[0]);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].title, 'mine.alertT ' + ctx.window.WC_ITEMS_N.ja[ctx.byType[34]]);
});

test('a fitting report that starts first shares both outstanding scripts with Market', async () => {
  const {ctx, scripts, load} = market();
  ctx.root = ctx.window;
  vm.runInNewContext(part('opintel', '  function loadItems', '  function moduleNames'), ctx);
  const report = ctx.loadItems(ctx.api, 'ko'), prices = ctx.ensureData();
  await load(scripts[0]); // the report now asks for names while the market's language script is pending
  assert.equal(scripts.filter(s => s.src === 'data/items_ko.js').length, 1);
  assert.equal(scripts.filter(s => s.src === 'data/items.js').length, 1);
  for (const s of scripts.slice(1)) await load(s);
  await Promise.all([report, prices]);
  assert.equal(ctx.I, ctx.window.WC_ITEMS);
  assert.equal(ctx.itemName(ctx.byType[34]), ctx.window.WC_ITEMS_N.ko[ctx.byType[34]]);
});

test('an open My orders table follows new, replaced and completed orders on the next poll', async () => {
  const {ctx, hub} = market(), main = ctx.document.getElementById('mmain');
  const order = (order_id, type_id) => ({order_id, type_id, price: 7, location_id: hub.station, region_id: hub.region});
  let body = [];
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id: 42}), has: () => true, esi: async () => ({body})});
  ctx.shown = true;
  ctx.renderMine();
  await wait();
  assert.match(main.innerHTML, /mine.emptyIn/);
  body = [order(1, 34)];
  ctx.mineTick();
  await wait();
  assert.match(main.innerHTML, /data-mine="o1"/);
  body = [order(2, 35)];
  ctx.mineTick();
  await wait();
  assert.doesNotMatch(main.innerHTML, /data-mine="o1"/);
  assert.match(main.innerHTML, /data-mine="o2"/);
  body = [];
  ctx.mineTick();
  await wait();
  assert.match(main.innerHTML, /mine.emptyIn/);
  assert.doesNotMatch(main.innerHTML, /data-mine="o2"/);
});

test('a late personal order list cannot undo a newer poll or alert for a completed order', async () => {
  const {ctx, hub, alerts, scripts} = market(), pending = [];
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id: 42}), has: () => true,
    esi: () => new Promise(resolve => pending.push(body => resolve({body})))});
  ctx.Mkt.orders = async () => [{location_id: hub.station, price: 8}];
  ctx.mineTick();
  ctx.mineTick();
  pending[1]([]);
  await wait();
  pending[0]([{order_id: 1, type_id: 34, price: 10, location_id: hub.station, region_id: hub.region}]);
  await wait();
  assert.equal(ctx.mineRows().length, 0);
  assert.equal(scripts.length, 0);
  assert.equal(alerts.length, 0);
});

test('an invalid personal order list offers a retry instead of reporting no orders', async () => {
  const {ctx} = market(), main = ctx.document.getElementById('mmain');
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id: 42}), has: () => true, esi: async () => ({body: null})});
  ctx.shown = true;
  ctx.renderMine();
  await wait();
  assert.match(main.innerHTML, /mineRetry/);
  assert.doesNotMatch(main.innerHTML, /mine.emptyIn/);
});

test('a new order in a previously empty group can trigger its own alert', async () => {
  const {ctx, hub, alerts, scripts, load} = market();
  const ready = ctx.ensureData();
  for (const s of scripts) await load(s);
  await ready;
  const order = {order_id: 1, type_id: 34, price: 10, location_id: hub.station, region_id: hub.region};
  let body;
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id: 42}), has: () => true, esi: async () => ({body})});
  ctx.Mkt.orders = async () => [{location_id: hub.station, price: 8}];
  for (body of [[order], [order], [], [{...order, order_id: 2, price: 11}]]) {
    ctx.mineTick();
    await wait();
  }
  assert.deepEqual(alerts.map(a => Array.from(a.eventId)), [[8, 10], [8, 11]]);
});

test('opening My orders during the first poll reuses the list and still checks for an alert', async () => {
  const {ctx, hub, scripts, load, alerts} = market(), pending = [];
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id: 42}), has: () => true,
    esi: () => new Promise(resolve => pending.push(body => resolve({body})))});
  ctx.Mkt.orders = async () => [{location_id: hub.station, price: 8}];
  ctx.mineTick();
  ctx.shown = true;
  ctx.renderMine();
  assert.equal(pending.length, 1);
  pending[0]([{order_id: 1, type_id: 34, price: 10, location_id: hub.station, region_id: hub.region}]);
  await wait();
  for (const s of scripts) await load(s);
  assert.match(ctx.document.getElementById('mmain').innerHTML, /data-mine="o1"/);
  assert.equal(alerts.length, 1);
});

test('one pilot’s undercut alert does not silence another pilot at the same station', async () => {
  const {ctx, hub, alerts, scripts, load} = market();
  const ready = ctx.ensureData();
  for (const s of scripts) await load(s);
  await ready;
  let id;
  const resets = [];
  ctx.api.clearOrderHistory = () => resets.push(id);
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id}), has: () => true, esi: async () => ({
    body: [{order_id: id, type_id: 34, price: 10 + id, location_id: hub.station, region_id: hub.region}]
  })});
  ctx.Mkt.orders = async () => [{location_id: hub.station, price: 8}];
  for (id of [1, 2, 2]) {
    ctx.mineTick();
    await wait();
  }
  assert.deepEqual(alerts.map(a => Array.from(a.eventId)), [[8, 11], [8, 12]]);
  assert.deepEqual(resets, [1, 2]);
  ctx.api.sso = () => null;
  ctx.mineTick();
  await wait();
  assert.equal(resets.length, 3);
});

test('equal prices for two pilots reach alert delivery separately without repeating a manual alert', async () => {
  const {ctx, hub, alerts, scripts, load} = market();
  const ready = ctx.ensureData();
  for (const s of scripts) await load(s);
  await ready;
  let id;
  // The manual sell order for type 34 is shared by both pilots.
  ctx.api.sso = () => ({current: () => ({id}), has: () => true, esi: async () => ({
    body: [{order_id: id, type_id: 35, price: 10, location_id: hub.station, region_id: hub.region}]
  })});
  ctx.Mkt.orders = async () => [{location_id: hub.station, price: 8}];
  for (id of [1, 2, 2]) {
    ctx.mineTick();
    await wait();
  }
  const sent = [];
  const delivery = require('../app/alert-delivery').create({}, () => 'test', title => sent.push(title));
  for (const alert of alerts) await delivery.send(alert);
  assert.equal(sent.length, 3);
  assert.equal(alerts.length, 3);
});

test('an open order book removes the own-order tag after a fill', async () => {
  const {ctx, hub} = market(), box = {};
  let body = [{order_id: 1, type_id: 34, price: 10, location_id: hub.station, region_id: hub.region}];
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id: 1}), has: () => true, esi: async () => ({body})});
  ctx.api.locName = () => 'Jita';
  ctx.api.jumps = () => 0;
  ctx.st.page = {item: 0};
  ctx.shown = true;
  ctx.item = {tab: 'orders', scope: 'hub', nB: 10, nS: 10,
    books: {[hub.key]: {st: {buys: [], sells: [{id: 1, p: 10, q: 1}]}}}};
  vm.runInNewContext(part('mktview', '  function renderOrders(', '  var sysReady'), ctx);
  Object.assign(ctx, {sysReady: true, itemHub: () => hub, placeName: () => 'Jita', nf: String,
    renderTab: () => ctx.renderOrders(box)});
  ctx.renderTab();
  await wait();
  assert.match(box.innerHTML, /class="bk-mine"/);
  body = [];
  ctx.mineTick();
  await wait();
  assert.doesNotMatch(box.innerHTML, /class="bk-mine"/);
});

test('a changed sell price cannot inherit the previous undercut when the book fails', async () => {
  const {ctx, hub} = market();
  let price = 10;
  ctx.shown = true;
  ctx.api.load = (k, d) => k === 'mineAlert' ? false : d;
  ctx.api.sso = () => ({current: () => ({id: 1}), has: () => true, esi: async () => ({
    body: [{order_id: 1, type_id: 34, price, location_id: hub.station, region_id: hub.region}]
  })});
  ctx.Mkt.orders = async () => [{location_id: hub.station, price: 8}];
  ctx.mineTick();
  await wait();
  assert.equal(ctx.mineRes.o1.under, true);
  price = 7;
  ctx.Mkt.orders = async () => { throw Error('offline'); };
  ctx.mineTick();
  await wait();
  const html = ctx.document.getElementById('mmain').innerHTML;
  assert.match(html, /mine-my[^>]*>7</);
  assert.doesNotMatch(html, /mine-under/);
});

test('invalid order sides and nonnumeric prices cannot start a quote check', async () => {
  const {ctx, hub} = market();
  let row, checks = 0;
  const sell = {order_id: 1, type_id: 34, price: 10, location_id: hub.station, region_id: hub.region};
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id: 1}), has: () => true, esi: async () => ({body: [row]})});
  ctx.Mkt.orders = async () => { checks++; return []; };
  for (row of [{...sell, is_buy_order: 'false'}, {...sell, price: '10'}, {...sell, type_id: true}]) {
    ctx.mineTick();
    await wait();
    assert.equal(checks, 0);
    assert.ok(ctx.mineFailed);
  }
});

test('revoking order access clears an open book without waiting for the next poll', async () => {
  const {ctx, hub} = market();
  let granted = true, change, marked;
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id: 1}), has: () => granted, esi: async () => ({
    body: [{order_id: 1, type_id: 34, price: 10, location_id: hub.station, region_id: hub.region}]
  })});
  ctx.window.WCSSO = {on: fn => { change = fn; }};
  ctx.document.addEventListener = () => {};
  Object.assign(ctx, {setTimeout() {}, setInterval() {}, loadFees() {}, loadHaul() {}, feeSkills() {},
    renderFeeSk() {}, heatTick() {}, asF: {}, Led: null, asKey: () => '1', item: {tab: 'orders'},
    renderTab: () => { marked = ctx.mineRows().length; }});
  vm.runInNewContext(part('mktview', '  var inited = false, shown', '  function show()'), ctx);
  ctx.init(ctx.api);
  ctx.st.page = {item: 0};
  ctx.shown = true;
  ctx.mineTick();
  await wait();
  assert.equal(marked, 1);
  granted = false;
  change();
  await wait();
  assert.equal(marked, 0);
});

test('the navigation count follows a successful first read of My orders', async () => {
  const {ctx, hub} = market();
  let count = 0;
  ctx.markNav = () => { count = ctx.mineCount(); };
  ctx.api.load = (k, d) => d;
  ctx.api.sso = () => ({current: () => ({id: 1}), has: () => true, esi: async () => ({
    body: [{order_id: 1, type_id: 34, price: 10, location_id: hub.station, region_id: hub.region}]
  })});
  ctx.shown = true;
  ctx.renderMine();
  await wait();
  assert.equal(count, 1);
});

test('My orders marks two misses or one old comparison stale and clears it on success without alerts', async () => {
  const {ctx, hub, writes, alerts} = market();
  let now = 10000000, fail = false;
  ctx.Date = {now: () => now};
  ctx.shown = true;
  ctx.Mkt.orders = async () => {
    if (fail) throw Error('offline');
    return [{location_id: hub.station, price: 11}];
  };
  const check = async () => { ctx.checkMineGroups(ctx.mineGroups(ctx.mineRows())); await wait(); return writes.at(-1); };
  assert.match(await check(), /mine.top/);
  fail = true;
  assert.match(await check(), /mine.top/);
  assert.match(await check(), /mine.stale/);
  fail = false;
  assert.match(await check(), /mine.top/);
  fail = true;
  now += 15 * 60000 + 1;
  assert.match(await check(), /mine.stale/);
  assert.equal(alerts.length, 0);
});
