'use strict';
// Market numbers that must not mislead (4.4.2): windows counted from the newest ESI day rather than an item's last
// trade, a failed request said as a failure, one price model for lists and item pages, wallet results after the
// period's sales tax, and the Other slice of the allocation card listed under its legend.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const M = require('../app/mkt.js');
const T = require('../app/i18n.js');
const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'mktview.js'), 'utf8');
const assets = fs.readFileSync(path.join(__dirname, '..', 'app', 'assets.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'app', 'map.css'), 'utf8');

function fn(name, from) {
  const s = from || src, at = s.indexOf('  function ' + name + '(');
  assert.ok(at >= 0, name);
  return s.slice(at, s.indexOf('\n  }\n', at) + 4);
}
// 2026-12-19 15:00 UTC: ESI's update for 12-18 is out, so the newest day it can hold is 12-18
const NOW = Date.UTC(2026, 11, 19, 15, 0);
const TOP = Math.floor(Date.UTC(2026, 11, 18) / 864e5);
const rows = (from, to, price, units) => { const h = []; for (let d = from; d <= to; d++) h.push([d, price, price * 1.02, price * 0.98, units, 20]); return h; };

test('the newest ESI day follows its 11:05 UTC update', () => {
  assert.equal(M.histDay(NOW), TOP);
  assert.equal(M.histDay(Date.UTC(2026, 11, 19, 10, 0)), TOP - 1);   // before the update: 12-17
  assert.equal(M.histDay(Date.UTC(2026, 11, 19, 11, 10)), TOP);
});

test('an item that stopped trading months ago counts no trades now, and confidence says how old its last one is', () => {
  const s = M.summary(rows(TOP - 120, TOP - 91, 1e6, 500), NOW);
  assert.equal(s.idle, 91);
  assert.equal(s.days30, 0);
  assert.equal(s.vol30, 0);
  assert.equal(s.chg7, null);
  assert.equal(s.avg7, null);
  assert.equal(s.avg30, null);
  assert.deepEqual(s.spark, []);
  const cf = M.confidence({ sell: 1.02e6, buy: 0.98e6, sellVol: 9000, buyVol: 9000, sellN: 30, buyN: 30 }, s);
  assert.equal(cf.level, 'low');   // it read "high" (100) before: the windows ended at the last trade
  assert.ok(cf.why.some((w) => w[0] === 'cf.stale' && w[1] === 91));
  // one quiet week is said too, without hiding an otherwise busy month
  const w = M.summary(rows(TOP - 40, TOP - 8, 1e6, 500), NOW);
  assert.equal(w.idle, 8);
  assert.ok(M.confidence({ sell: 1e6, buy: 0.99e6, sellVol: 9000, buyVol: 9000, sellN: 30, buyN: 30 }, w).why.some((x) => x[0] === 'cf.stale'));
});

test('a busy item keeps its numbers, also when ESI is a day late', () => {
  const h = rows(TOP - 59, TOP, 100, 1000);
  const s = M.summary(h, NOW);
  assert.equal(s.idle, 0);
  assert.equal(s.days30, 30);
  assert.equal(s.vol30, 1000);
  assert.equal(s.vol7, 1000);
  const late = M.summary(h.slice(0, -1), NOW);   // 12-18 not out yet at this hour
  assert.equal(late.idle, 1);
  assert.equal(late.days30, 30);
  assert.equal(late.vol7, 1000);
  assert.ok(!M.confidence({ sell: 100, buy: 99, sellVol: 9000, buyVol: 9000, sellN: 30, buyN: 30 }, late).why.some((x) => x[0] === 'cf.stale'));
});

test('a change needs a trade inside its window and one in the window before it', () => {
  // Rare item, Heimatar: two trades 59 days apart read as a 7-day change of +14,851,385% before
  const s = M.summary([[TOP - 60, 100, 100, 100, 1, 1], [TOP - 1, 200, 200, 200, 1, 1]], NOW);
  assert.equal(s.chg7, null);
  assert.ok(Math.abs(s.chg30 - 1) < 1e-9);   // 12-17 against 10-19: inside the 30 days before the window
  const t = M.summary([[TOP - 10, 100, 100, 100, 1, 1], [TOP - 1, 110, 110, 110, 1, 1]], NOW);
  assert.ok(Math.abs(t.chg7 - 0.1) < 1e-9);
});

test('one cheap unit on top moves neither the price nor the stock near it', () => {
  const st = M.book([
    { order_id: 1, price: 0.8e6, volume_remain: 1, location_id: 60003760, is_buy_order: false },
    { order_id: 2, price: 1.0e6, volume_remain: 150, location_id: 60003760, is_buy_order: false },
    { order_id: 3, price: 0.97e6, volume_remain: 500, location_id: 60003760, is_buy_order: true }
  ], 60003760);
  const s = M.summary(rows(TOP - 29, TOP, 1e6, 1000), NOW);
  const q = M.quote(st, s);
  assert.ok(q.d.thinSell);
  assert.ok(Math.abs(q.d.sell - 990000) < 1);
  assert.equal(q.sellVol, 151);   // within 10% of the price for 20 units, not of the lone 0.8M unit
  assert.ok(q.cf.why.some((w) => w[0] === 'cf.shallow' && Math.abs(w[1] - 0.151) < 1e-9));
});

test('lists price and rate a row the way the item page does', () => {
  const rate = fn('rate');
  assert.match(rate, /Mkt\.quote\(d\.bk\.st, d\.sum\)/);
  assert.match(rate, /d\.sell = q \? q\.d\.sell : f\.sell/);
  assert.doesNotMatch(src, /sellVol: null/);
  assert.match(fn('quoteOf'), /Mkt\.quote\(b\.st, sumOf\(key\)\)/);
  assert.match(fn('cfOf'), /q\.cf/);
  assert.match(fn('renderHubRows'), /quoteOf\(h\.key\)\.sellVol/);
  // the first rows read their ESI book behind what is on screen
  assert.match(fn('renderBoard'), /boardHist\(hx, k, tok, 0\); boardBook\(hx, k, tok, 0\)/);
  assert.match(fn('boardBook'), /Mkt\.hubBook\(hx, I\.t\[k\]\[0\], \{ background: true \}\)/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'app', 'mkt.js'), 'utf8'), /var qk = 'o' \+ region \+ ':' \+ type, urgent = !\(opt && opt\.background\)/);
  // until then the price says it is Fuzzwork's top order
  assert.match(fn('listPrice'), /mkt\.listTip/);
});

test('a failed request reads as a failure, not as an item without trades, and is asked again', () => {
  const board = fn('boardHist');
  assert.match(board, /d\.herr = \(e && e\.message\) \|\| 'error'/);
  assert.match(board, /later\('history', n, tok/);
  assert.match(fn('rate'), /d\.herr \? \{ err: d\.herr \}/);
  assert.match(fn('cfBadge'), /cf\.err[^]*cf-err[^]*t\('cf\.err'\)/);
  assert.match(fn('cfOf'), /h instanceof Error \? \{ err: histErr\(key\) \}/);
  assert.match(fn('vol30Cell'), /histErr\(key\) \? failDash/);
  assert.match(fn('haulCells'), /haulCfg\.sell === 'sell' && histErr\(h\.key\)/);
  assert.match(fn('renderTiles'), /err \? failDash\(err\)/);
  assert.match(fn('later'), /Mkt\.cooldown\(kind\)/);
  assert.match(css, /\.cf-err\b/);
});

test('wallet results take off the sales tax the journal shows for the period', () => {
  const box = {};
  vm.runInNewContext(fn('wlFees') + fn('wlReal') + 'this.f = { wlFees, wlReal };', box);
  const { wlFees, wlReal } = box.f;
  const w = { chars: [{ id: 1, state: 'ok' }, { id: 2, state: 'ok' }], feeOk: { 1: 1, 2: 1 },
    fees: [{ char: 1, at: 50, kind: 'tax', v: 300 }, { char: 1, at: 60, kind: 'broker', v: 40 }, { char: 2, at: 70, kind: 'tax', v: 100 }, { char: 1, at: 500, kind: 'tax', v: 9 }] };
  assert.deepEqual(JSON.parse(JSON.stringify(wlFees(w, 0, 100, 0))), { tax: 400, broker: 40 });
  assert.deepEqual(JSON.parse(JSON.stringify(wlFees(w, 0, 100, 2))), { tax: 100, broker: 0 });
  assert.equal(wlFees({ chars: w.chars, feeOk: { 1: 1 }, fees: w.fees }, 0, 100, 0), null);   // a journal missing: no total
  const items = [{ bq: 100000, sq: 100000, ab: 4, as: 4.2 }, { bq: 5, sq: 0, ab: 1, as: null }];
  wlReal(items, 0.03375);
  assert.ok(Math.abs(items[0].real - 5825) < 1e-6);   // 20,000 before tax, 14,175 of tax on 420,000
  assert.equal(items[1].real, null);
  // the rate comes from the period's tax over every item's sales, never above the base rate
  assert.match(fn('paintWallet'), /Math\.min\(Mkt\.FEE\.tax, fee\.tax \/ all\.tot\.s\) : Mkt\.fees\(feeCfg, 'jita'\)\.tax/);
  assert.match(assets, /\/wallet\/journal\//);
  assert.match(fn('feeRows', assets), /transaction_tax|FEE_REF/);
  assert.match(assets, /var FEE_REF = \{ transaction_tax: 'tax', brokers_fee: 'broker' \}/);
});

test('Other is listed under the allocation legend and fills the height beside the trend', () => {
  assert.match(fn('asAlloc'), /parts: parts\.sort/);
  assert.match(fn('asRestHtml'), /as-sw-o/);
  assert.match(css, /@container \(min-width: 648px\)[^}]*\.as-top > \.as-card \{ align-self: stretch; \}/);
  assert.match(css, /\.as-top \{ container-type: inline-size; \}/);
  // the trend chart and the allocation card share one axis-step helper
  assert.equal(src.split('  function niceStep(').length - 1, 1);
});

test('the new texts exist in all seven languages', () => {
  const D = T.DICT || T.dict || T;
  const keys = ['cf.stale', 'cf.err', 'cf.retry', 'mkt.listTip', 'wl.fees', 'wl.feesNote', 'wl.feesNone', 'as.restIn', 'as.noGroup'];
  const text = fs.readFileSync(path.join(__dirname, '..', 'app', 'i18n.js'), 'utf8');
  keys.forEach((k) => {
    const line = text.split('\n').find((l) => l.startsWith("    '" + k + "': ["));
    assert.ok(line, k);
    const arr = vm.runInNewContext('[' + line.slice(line.indexOf('[') + 1, line.lastIndexOf(']')) + ']');
    assert.equal(arr.length, 7, k);
    arr.forEach((v) => assert.ok(v && typeof v === 'string', k));
  });
  assert.ok(D);
});

test('the left menu opens the market groups from the start on wide screens; what the prices are stays with the prices', () => {
  const run = (wide, seen) => {
    const nav = { innerHTML: '' }, box = { addEventListener() { } };
    const st = { page: null, treeOpen: seen };
    new Function('I', 'st', 't', '$', 'esc', 'watch', 'mineCount', 'asOk', 'treeNode', 'markNav', 'api', 'narrow', 'const langIdx=()=>1;'+fn('econName')+fn('renderNav') + '\nrenderNav();')(
      { tops: [7] }, st, (k) => '[' + k + ']', (id) => (id === 'mnav' ? nav : box), String, () => [], () => 0, () => true, (g) => '<i>' + g + '</i>', () => { }, { appraisal() { } }, () => !wide);
    return nav.innerHTML;
  };
  const html = run(true);
  assert.match(html, /<details class="mnav-tree" id="mtreeBox" open><summary class="mnav-h">\[mkt\.tree\]<\/summary><div class="tree" id="mtree"><i>7<\/i>/);
  assert.match(run(false), /id="mtreeBox"><summary/, 'phones start with the group buttons of the first page instead');
  assert.match(run(true, false), /id="mtreeBox"><summary/, 'a folded list stays folded');
  assert.match(run(false, true), /id="mtreeBox" open/);
  for (const k of ['heat', 'watch', 'ap', 'mine', 'assets', 'contracts', 'wallet']) assert.ok(html.includes('data-board="' + k + '"'), k);
  assert.ok(!html.includes('mkt.listTip'));
  assert.match(src, /class="mquick" title="' \+ esc\(t\('mkt\.listTip'\)\)/);
});

test('monthly item profit uses all sales of the selected pilot and hides aggregate fees', () => {
  const box = { Mkt: M, feeCfg: {} };
  vm.runInNewContext(src.slice(src.indexOf('  function spanIn('), src.indexOf('  function wlMonthsHtml(')) + fn('wlReal'), box);
  const at = new Date(2026, 10, 10).getTime();
  const w = { at, feeOk: { 1: 1 }, led: { chars: { 1: { cover: [[at - 864e5, at]], fcover: [[at - 864e5, at]] } } }, fees: [{ char: 1, at, kind: 'tax', v: 4200 }, { char: 2, at, kind: 'tax', v: 9000 }] };
  const list = [{ at, type: 1, qty: 1, price: 9000, buy: true }, { at, type: 1, qty: 1, price: 10000 },
    { at, type: 2, qty: 1, price: 90000 }, { at: at - 31 * 864e5, type: 2, qty: 1, price: 100 }];
  const filtered = box.wlMonths(w, list, 1, 1);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].real, 580);
  assert.equal(filtered[0].s, 10000);
  assert.equal(filtered[0].fee, null);
  assert.equal(box.wlMonths(w, list, 1)[0].fee.tax, 4200);
  assert.match(fn('paintWallet'), /wlMonths\(w, every, wlF.char, wlF.type\)/);
});

test('skills and standings follow character switches in either response order', async () => {
  for (const first of [1, 2]) {
    const pending = {}, feeCfg = { hubs: {} }, noop = () => {};
    let id = 1;
    const A = { enabled: () => true, has: () => true, esi: (path) => new Promise((resolve) => { pending[path] = resolve; }) };
    const box = { mineSso: () => ({ A, c: { id } }), Mkt: M, feeCfg, renderFeeSk: noop, saveFees: noop, renderFeePanel: noop, refreshNumbers: noop };
    vm.runInNewContext(src.slice(src.indexOf('  var SK_ACC'), src.indexOf('  function renderFeeSk(')), box);
    box.feeSkills();
    box.feeStandings(true);
    id = 2;
    box.feeSkills();
    assert.ok(pending['/characters/2/skills/']);
    for (const pilot of [first, 3 - first]) {
      pending['/characters/' + pilot + '/skills/']({ body: { skills: [{ skill_id: 16622, active_skill_level: pilot }] } });
      await Promise.resolve();
      pending['/characters/' + pilot + '/standings/']({ body: [{ from_type: 'faction', from_id: M.HUBS[0].facId, standing: pilot }] });
      await Promise.resolve();
      assert.notEqual(feeCfg.sk, 1);
      assert.notEqual(feeCfg.ss, 1);
    }
    assert.equal(feeCfg.acc, 2);
    assert.equal(feeCfg.hubs[M.HUBS[0].key].fs, 2);
  }
});

test('first day trades need journal coverage and a successful current read', () => {
  const box = { Mkt: M, feeCfg: { on: true } };
  vm.runInNewContext(src.slice(src.indexOf('  function spanIn('), src.indexOf('  function wlMonthsHtml(')) + fn('wlReal'), box);
  const at = new Date(2026, 11, 1, 12).getTime(), c = { cover: [[at - 864e5, at]], fcover: [] };
  const w = { at, led: { chars: { 1: c } }, fees: [], feeOk: {} };
  const list = [true, false].map(buy => ({ char: 1, at, type: 1, qty: 1, price: buy ? 90 : 100, buy }));
  const month = () => box.wlMonths(w, list, 1)[0];
  assert.equal(month().fee == null, true);
  assert.equal(month().real, 100 * (1 - M.fees(box.feeCfg, 'jita').tax) - 90);
  c.fcover = [[at - 864e5, at - 3600000]];
  assert.equal(month().fee == null, true);
  w.feeOk[1] = 1;
  assert.equal(month().fee.tax, 0);
  c.fcover = [];
  assert.equal(month().fee == null, true);
});

test('late wallet and contract names stay cached without repainting another board', async () => {
  const box = { byType: {}, xName: {}, st: { token: 1 }, window: { WCAssets: { names: async () => ({ 1: 'pilot', 2: 'item' }) } } };
  vm.runInNewContext(fn('asNames'), box);
  let paints = 0;
  box.asNames([1], () => paints++);
  box.st.token++;
  await Promise.resolve();
  assert.equal(paints, 0);
  assert.equal(box.xName[1], 'pilot');
  box.asNames([2], () => paints++);
  await Promise.resolve();
  assert.equal(paints, 1);
});

test('PLEX without an ask shows a dash only while the key prices card shows current sells', () => {
  const blank = () => '', box = {
    heat: { k: [[44992, 0, [12345]]] }, byType: { 44992: 1 }, t: String, esc: String, isk: String,
    ovName: blank, ovBack: blank, chgHtml: blank, spark: blank, ovPts: blank, ovWhen: blank,
    ovCard: (title, when, html) => html, ovTable: (head, rows) => head[1] + rows.join('')
  };
  vm.runInNewContext(fn('ovKey'), box);
  box.hnow = () => ({ k: [] });
  assert.match(box.ovKey(), /mkt.sell.*>–<\/td>/);
  box.hnow = () => ({ k: [[44992, 23456]] });
  assert.match(box.ovKey(), /mkt.sell.*>23456<\/td>/);
  box.hnow = () => null;
  assert.match(box.ovKey(), /mkt.price.*>12345<\/td>/);
});

test('levels and standings typed while an answer is on its way stay', async () => {
  const pending = {}, h = M.HUBS[0].key, feeCfg = { hubs: {}, acc: 1, br: 1 }, noop = () => {};
  const A = { enabled: () => true, has: () => true, esi: (path) => new Promise((resolve) => { pending[path] = resolve; }) };
  const box = { mineSso: () => ({ A, c: { id: 1 } }), Mkt: M, feeCfg, renderFeeSk: noop, saveFees: noop, renderFeePanel: noop, refreshNumbers: noop, renderFeeNums: noop, isFinite };
  vm.runInNewContext(src.slice(src.indexOf('  var SK_ACC'), src.indexOf('  function renderFeeSk(')) + src.slice(src.indexOf('  function onFeeInput('), src.indexOf('  // what the margin numbers on the page mean')), box);
  box.feeSkills(true); box.feeStandings(true);
  box.onFeeInput({ target: { dataset: { fee: 'acc' }, value: '4' } });
  box.onFeeInput({ target: { dataset: { feeHub: h, k: 'fs' }, value: '2.5' } });
  pending['/characters/1/standings/']({ body: [{ from_type: 'faction', from_id: M.HUBS[0].facId, standing: 9 }] });
  pending['/characters/1/skills/']({ body: { skills: [{ skill_id: 16622, active_skill_level: 5 }] } });
  await new Promise(setImmediate);
  assert.equal(feeCfg.acc, 4); assert.equal(feeCfg.man, true); assert.equal(feeCfg.hubs[h].fs, 2.5); assert.equal(feeCfg.stMan, true);
  // asked for by the button afterwards, they are read again
  box.feeSkills(true); pending['/characters/1/skills/']({ body: { skills: [{ skill_id: 16622, active_skill_level: 5 }] } });
  await new Promise(setImmediate); assert.equal(feeCfg.acc, 5); assert.equal(feeCfg.man, false);
});

test('the chart and daily table cover the same complete days as the market summary', () => {
  for (const now of [NOW, NOW - 6 * 3600000]) {
    for (const lag of [0, 1, 12]) {
      const h = rows(TOP - 400, M.histDay(now) - lag, 10, 1);
      const end = M.summary(h, now).day;
      for (const range of [30, 90, 365]) {
        const shown = vm.runInNewContext(fn('rangeRows') + '\nrangeRows(h)', {
          Mkt: M, h, st: { range }, Date: { now: () => now }
        });
        assert.deepEqual(shown, h.filter(r => r[0] > end - range));
      }
    }
  }
});

test('one sale in a month is distinguishable from no sales', () => {
  const qty = vm.runInNewContext(fn('qty') + '\nqty', { nf: (v, d) => v.toFixed(d) });
  assert.equal(qty(1 / 30), '0.03');
  assert.equal(qty(0), '0');
  assert.equal(qty(2.34), '2.3');
});

test('market history names its source, last trade and number of trading days for the chosen range', () => {
  const elements = { mchart: {}, mctitle: {}, mdaily: {} };
  const item = { hists: { jita: rows(TOP - 40, TOP - 26, 10, 1) } };
  const render = vm.runInNewContext(fn('rangeRows') + '\n' + fn('renderItemChart') + '\nrenderItemChart', {
    Mkt: M, st: { range: 30 }, Date: { now: () => NOW }, item, itemHub: () => ({ key: 'jita' }),
    document: { querySelectorAll: () => [] }, $: id => elements[id], t: (...a) => a.join(' '),
    day: String, chart() {}, renderDaily() {}, esc: String, Error
  });
  render();
  assert.match(elements.mctitle.textContent, new RegExp('mkt.traded 5 30 ' + (TOP - 26)));
  for (const label of T['mkt.traded']) assert.match(label, /ESI/);
  item.hists.jita.push([TOP - 25, 10, 10, 10, 0, 0]);
  render();
  assert.match(elements.mctitle.textContent, new RegExp('mkt.traded 5 30 ' + (TOP - 26)));
  item.hists.jita = new Error('offline');
  elements.mdaily.innerHTML = 'old prices';
  render();
  assert.doesNotMatch(elements.mctitle.textContent, /mkt.traded/);
  assert.doesNotMatch(elements.mdaily.innerHTML, /old prices/);
});

test('zero-volume days set the window boundary but never the last price or a comparison price', () => {
  const h = rows(TOP - 30, TOP, 100, 1);
  h[23] = [TOP - 7, 900, 900, 900, 0, 0];
  h[30] = [TOP, 0, 0, 0, 0, 0];
  const s = M.summary(h, NOW);
  assert.deepEqual([s.day, s.last, s.avg, s.idle], [TOP, TOP - 1, 100, 1]);
  assert.equal(s.chg7, 0);
  assert.equal(s.days30, 28);
  assert.equal(s.spark.length, 28);
  assert.equal(M.summary([h[30]], NOW), null);
});
