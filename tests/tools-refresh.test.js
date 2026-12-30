'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');
const wait = () => new Promise(resolve => setImmediate(resolve));
const hour = 3600000;

function page() {
  const ctx = { now: Date.UTC(2027, 0, 3, 23, 59), calls: 0 };
  ctx.Date = class extends Date { static now() { return ctx.now; } };
  ctx.window = ctx.root = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/net.js'), ctx);
  ctx.WCNet.fetch = async () => { ctx.calls++; return { ok: true, json: async () => ctx.reply }; };
  return ctx;
}

test('sales checks UTC midnight and the hourly file only in view, leaving unchanged controls alone', async () => {
  const c = page(), nodes = {}, box = { addEventListener() {}, querySelector: () => ({}) };
  c.document = { getElementById: id => nodes[id] ||= {}, addEventListener: (k, f) => { c[k] = f; } };
  c.setInterval = (f, ms) => { assert.equal(ms, 60000); c.tick = f; return 1; };
  c.clearInterval = () => {};
  c.reply = { at: '2027-01-03', days: [['2027-01-03', 5]], sales: [], cur: [], list: {} };
  vm.runInContext(read('app/sale.js').replace('  var pub =', `
    form = function () { root.paints = (root.paints || 0) + 1; };
    top = function () { return iso(Date.now()) + ':' + D.days[0].isk; };
    date = filters = grid = table = chart = function () { return ''; };
    var pub =`), c);
  c.WCSale.init({ load: () => null, t: String }, box);
  c.WCSale.show();
  await wait();
  assert.match(nodes.slOut.innerHTML, /01-03:5/);
  c.now += 60000;
  c.tick();
  assert.match(nodes.slOut.innerHTML, /01-04:5/);
  c.now += hour;
  c.tick();
  await wait();
  assert.equal(c.calls, 2);
  assert.equal(c.paints, 2);
  c.now += hour;
  c.reply = { ...c.reply, at: '2027-01-04', days: [['2027-01-04', 7]] };
  box.hidden = true;
  c.tick();
  box.hidden = false;
  c.document.hidden = true;
  c.visibilitychange();
  assert.equal(c.calls, 2);
  c.document.hidden = false;
  c.visibilitychange();
  await wait();
  assert.match(nodes.slOut.innerHTML, /01-04:7/);
});

function pi() {
  const c = page();
  c.hub = 'jita';
  c.stations = [];
  c.regions = [];
  c.WCMkt = {
    HUBS: [{ key: 'jita', station: 1, region: 10 }, { key: 'amarr', station: 2, region: 20 }],
    stationPrices: async id => { c.stations.push(id); if (c.fail) throw Error(); return { id }; },
    history: async region => { c.regions.push(region); return { vol30: 0 }; }, summary: x => x
  };
  vm.runInContext(read('app/pi.js').replace('  var WCPI =', `
    form = feeSel = sysOut = function () {};
    out = function () {
      root.price = prices && prices.id;
      if (prices) loadVols([{ id: 34 }]);
    };
    root.refresh = function () { loadPrices(true); };
    root.change = onChange;
    var WCPI =`), c);
  c.WCPI.init({ load: () => ({ hub: c.hub }), save() {}, t: String }, { addEventListener() {}, querySelector: k => k.startsWith('td') ? null : {} });
  c.WCPI.show();
  return c;
}

test('PI drops another station on sync and on manual changes and rechecks after an hour', async () => {
  const c = pi();
  await wait();
  assert.equal(c.price, 1);
  let release;
  const read = c.WCMkt.stationPrices;
  c.WCMkt.stationPrices = () => new Promise(resolve => { release = resolve; });
  c.refresh();
  c.WCMkt.stationPrices = read;
  c.fail = true;
  c.hub = 'amarr';
  c.WCPI.reload();
  await wait();
  release({ id: 1 });
  await wait();
  assert.equal(c.price, null);
  assert.deepEqual(c.stations, [1, 2]);
  c.fail = false;
  c.WCPI.show();
  await wait();
  assert.equal(c.price, 2);
  c.now += hour;
  c.WCPI.show();
  await wait();
  assert.deepEqual(c.stations, [1, 2, 2, 2]);
  c.fail = true;
  c.change({ target: { closest: () => ({ dataset: { pi: 'hub' }, value: 'jita' }) } });
  await wait();
  assert.equal(c.price, null);
});

test('PI renews even zero volumes on expiry, refresh and return to a hub', async () => {
  const c = pi();
  await wait();
  c.WCPI.show();
  assert.deepEqual(c.regions, [10]);
  c.now += 6 * hour;
  c.WCPI.show();
  await wait();
  assert.deepEqual(c.regions, [10, 10]);
  c.refresh();
  await wait();
  for (const hub of ['amarr', 'jita']) {
    c.hub = hub;
    c.WCPI.reload();
    await wait();
  }
  assert.deepEqual(c.regions, [10, 10, 10, 20, 10]);
});

for (const [file, fn, good] of [['mktview', 'loadHeat', { t: [] }], ['lpstore', 'readTrades', { h: {}, o: [], s: [] }]]) {
  test(file + ' retries invalid JSON shapes and keeps the last good file without extending its age', async () => {
    const c = page(), src = read('app/' + file + '.js');
    const start = src.indexOf('  function ' + fn + '(');
    Object.assign(c, { api: {}, heat: null, heatP: null, trades: null, tradesP: null, DAY: 24 * hour, HEAT_TTL: hour });
    vm.runInContext(src.slice(start, src.indexOf('\n  }', start) + 4), c);
    c.reply = {};
    await assert.rejects(c[fn]());
    c.reply = good;
    assert.equal(await c[fn](), good);
    c.now += 7 * hour;
    c.reply = {};
    assert.equal(await c[fn](), good);
    c.reply = { ...good };
    assert.equal(await c[fn](), c.reply);
    assert.equal(c.calls, 4);
  });
}

test('later character analyses retry failed status after a minute and refresh open and closed status hourly', async () => {
  const c = page(), src = read('app/opintel.js');
  vm.runInContext(read('app/optell.js'), c);
  c.WCTell.store = 'store';
  c.S = { c: { t: String }, rep: { kind: 'character', id: 1 } };
  c.esc = c.face = String;
  c.draw = () => {};
  vm.runInContext(src.slice(src.indexOf('  var tellOn'), src.indexOf('  function draw()', src.indexOf('  var tellOn'))), c);
  c.reply = {};
  c.tell(); c.tell();
  await wait();
  c.now += 59999;
  c.tell();
  assert.equal(c.calls, 1);
  c.reply = { open: true };
  c.now++;
  c.tell();
  await wait();
  assert.match(c.WCTell.html(c.S.rep), /opiTell/);
  c.reply = { open: false };
  c.now += hour - 1;
  c.tell();
  assert.equal(c.calls, 2);
  c.now++;
  c.tell();
  await wait();
  assert.equal(c.WCTell.html(c.S.rep), '');
  c.reply = { open: true };
  c.now += hour;
  c.tell();
  await wait();
  assert.equal(c.calls, 4);
  c.reply = {};
  c.now += hour;
  c.tell();
  await wait();
  assert.equal(c.calls, 5);
  assert.match(c.WCTell.html(c.S.rep), /opiTell/, 'a failed check does not take away the form');
});

test('the market overview left open reads the file again after an hour and draws only a newer one', async () => {
  const c = page(), src = read('app/mktview.js');
  const cut = (fn) => { const i = src.indexOf('  function ' + fn + '('); return src.slice(i, src.indexOf('\n  }', i) + 4); };
  Object.assign(c, { api: {}, heat: { t: [], date: 'a', now: { t: 1 } }, heatP: null, heatAt: c.now, HEAT_TTL: hour, shown: true,
    st: { token: 1, page: { board: 'heat' } }, document: { hidden: false }, paints: 0, paintHeat() { c.paints++; } });
  vm.runInContext(cut('loadHeat') + cut('heatTick'), c);
  c.reply = { t: [], date: 'a', now: { t: 1 } };
  c.heatTick();
  assert.equal(c.calls, 0, 'not before the hour is over');
  c.now += hour;
  c.document.hidden = true; c.heatTick();
  c.document.hidden = false; c.st.page.board = 'mine'; c.heatTick();
  assert.equal(c.calls, 0, 'not out of sight');
  c.st.page.board = 'heat'; c.heatTick(); await wait();
  assert.deepEqual([c.calls, c.paints], [1, 0]);
  c.now += hour; c.reply = { t: [], date: 'a', now: { t: 2 } };
  c.heatTick(); await wait();
  assert.deepEqual([c.calls, c.paints], [2, 1]);
  c.now += hour; c.WCNet.fetch = async () => { throw new Error('offline'); };
  c.heatTick(); await wait();
  assert.equal(c.paints, 1);
  assert.match(src, /setInterval\(heatTick, 10 \* 60000\);\s*document\.addEventListener\('visibilitychange', heatTick\);/);
});
