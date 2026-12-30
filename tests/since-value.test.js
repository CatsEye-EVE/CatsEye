'use strict';
// My assets (app/mktview.js): the "since your last visit" card compares with the last visit that ended at least an
// hour ago, and net worth can be valued at Jita buy or sell next to CCP's average, with types whose average sits far
// above what Jita pays flagged and the sources and their age written under the total.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'mktview.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'app', 'map.css'), 'utf8');
const T = require('../app/i18n.js');

// objects made inside the sandbox have its own prototypes: compare their JSON
const plain = (x) => JSON.parse(JSON.stringify(x));
function fn(name) {
  const at = src.indexOf('  function ' + name + '(');
  assert.ok(at >= 0, name);
  return src.slice(at, src.indexOf('\n  }\n', at) + 4);
}

function seenBox(list, now, s) {
  const store = { seen: list };
  const box = {
    api: { load: (k, d) => (k in store ? store[k] : d), save: (k, v) => { store[k] = v; } },
    SEEN_S: s, SEEN_MAX: 8, Date: { now: () => now }, store,
  };
  vm.runInNewContext('var Date = this.Date;' + fn('seenList') + fn('seenBase') + fn('seenPut') + 'this.f = { seenList, seenBase, seenPut };', box);
  return box;
}

test('the last visit is the latest earlier one that ended an hour ago, else the latest earlier one', () => {
  const H = 3600e3, now = 100 * H;
  let b = seenBox([{ s: 10 * H, at: 20 * H }, { s: 90 * H, at: 99.5 * H }, { s: 99.9 * H, at: 99.95 * H }], now, 99.99 * H);
  assert.equal(b.f.seenBase().s, 10 * H);          // the two recent ones ended minutes ago: a reload is not a visit
  b = seenBox([{ s: 90 * H, at: 99.5 * H }], now, 99.99 * H);
  assert.equal(b.f.seenBase().s, 90 * H);
  b = seenBox([{ s: 99.99 * H, at: now }], now, 99.99 * H);
  assert.equal(b.f.seenBase(), null);              // only this visit: the first-visit hint
  b = seenBox('junk', now, 1);
  assert.deepEqual(plain(b.f.seenList()), []);
});

test('a visit stores one snapshot, updated in place, and only the last eight are kept', () => {
  const list = Array.from({ length: 8 }, (_, i) => ({ s: i + 1, at: i + 1 }));
  const b = seenBox(list, 50, 40);
  b.f.seenPut((c) => { c.v = { 7: 5 }; });
  b.f.seenPut((c) => { c.w = { 34: 4.2 }; });
  const kept = b.store.seen;
  assert.equal(kept.length, 8);
  assert.equal(kept[0].s, 2);
  assert.deepEqual(plain(kept[7]), { s: 40, at: 50, v: { 7: 5 }, w: { 34: 4.2 } });
});

test('the card reads only what is new and is shown above the totals', () => {
  const load = fn('seenLoad');
  assert.match(load, /if \(!seenX\.wRun && ids\.length\)/);                 // once a visit each
  assert.match(load, /if \(!seenX\.kmRun && kc\.length && A\.esi\)/);
  assert.match(load, /fresh\.slice\(0, SEEN_KM\)/);                         // at most 20 killmails read
  assert.match(load, /known\[c\.id\]\.indexOf\(\+x\.killmail_id\) < 0/);
  assert.match(load, /stationPrices\(JITA, ids, \{ background: true \}\)/);
  const html = fn('seenHtml');
  assert.match(html, /t\('as\.sinceFirst'\)/);
  assert.match(html, /Math\.abs\(x\.c\) >= 0\.03/);                         // watch movers of 3% or more
  assert.match(html, /asPctChg\(d, from\)/);
  assert.match(fn('paintAssets'), /seenHtml\(/);
  assert.match(fn('paintAssets'), /seenLoad\(\); asJitaLoad\(full\);/);
  assert.match(fn('asRecord'), /seenPut\(/);
  assert.match(css, /\.as-since \{/);
});

function valBox(mode, prices) {
  const sum = {
    at: 1, priceAt: 2, total: 0, bySys: {}, chars: [{ id: 1, value: 0 }, { id: 2, value: 0 }],
    places: [
      { kind: 'station', sys: 30000142, value: 0, items: [
        { type: 34, qty: 1000, value: 5000, chars: { 1: 600, 2: 400 } },                // 5 a unit
        { type: 99, qty: 1, value: 5e8, chars: { 1: 1 } },                                // 500M average, Jita pays 100M
        { type: 77, qty: 2, value: 4e7, chars: { 2: 2 } },                                // no Jita order at all
        { type: 55, qty: 1, value: 1e9, bpc: true, chars: { 1: 1 } },
      ] },
    ],
  };
  const box = { asF: { val: mode }, asJita: { for: sum, at: 9, p: prices }, asViewGot: null, asFarGot: null, AS_FAR_MIN: 1e7, AS_FAR_X: 2, sum };
  vm.runInNewContext(fn('asView') + fn('asFarOf') + 'this.f = { asView, asFarOf };', box);
  return box;
}
const P = { 34: { buy: 4, sell: 6 }, 99: { buy: 1e8, sell: 1.2e8 }, 77: { buy: null, sell: null } };

test('net worth at Jita buy: every item, place and character worked out again, missing sides at the average', () => {
  const b = valBox('buy', P);
  const v = b.f.asView(b.sum);
  assert.notEqual(v, b.sum);
  assert.equal(v.mode, 'buy');
  assert.equal(v.total, 4000 + 1e8 + 4e7);           // the BPC stays at 0 as in the average view
  assert.equal(v.kept, 1);                           // type 77 kept at its average
  assert.deepEqual(plain(v.chars.map((c) => [c.id, c.value])), [[1, 2400 + 1e8], [2, 1600 + 4e7]]);
  assert.equal(v.bySys[30000142], v.total);
  assert.equal(b.sum.places[0].items[0].value, 5000); // the summary itself is untouched
  assert.equal(b.f.asView(b.sum), v);                // worked out once per price read
  b.asF.val = 'avg';
  assert.equal(b.f.asView(b.sum), b.sum);
});

test('types far above what Jita pays are flagged, small ones are not', () => {
  const b = valBox('avg', P);
  const far = b.f.asFarOf(b.sum);
  assert.deepEqual(Object.keys(far).sort(), ['77', '99']);
  assert.equal(far[99].x, 5);
  assert.equal(far[77].x, Infinity);
  assert.equal(far[34], undefined);                  // 5 ISK at 4 buy, and under 10M anyway
  b.asJita.p = null;
  b.asFarGot = null;
  assert.deepEqual(plain(b.f.asFarOf(b.sum)), {});          // nothing flagged without Jita prices
});

test('the hero offers the valuation, says where the numbers come from and keeps the choice', () => {
  const paint = fn('paintAssets');
  assert.match(paint, /whole = asView\(full\)/);
  assert.match(paint, /as-val/);
  assert.match(paint, /asSrcLine\(/);
  assert.match(paint, /asFarLine\(/);
  assert.match(src, /api\.save\('asVal'/);
  assert.match(src, /api\.load\('asVal'/);
  for (const k of ['.as-val', '.as-far', '.as-farl', '.as-src']) assert.ok(css.includes(k + ' {'), k);
});

test('every new text exists in all seven languages', () => {
  const keys = ['as.val', 'as.valAvg', 'as.valBuy', 'as.valSell', 'as.valAvgIs', 'as.valKept', 'as.far', 'as.farTip', 'as.farNone',
    'as.farLine', 'as.farSee', 'as.srcEsi', 'as.srcAvg', 'as.srcJita', 'as.srcJitaNo', 'as.trendAvg', 'as.since', 'as.sinceFirst',
    'as.sinceTx', 'as.sinceCt', 'as.sinceKm', 'as.sinceNone', 'as.d365', 'as.dAll', 'wl.tabMonth', 'wl.month', 'wl.monthNote',
    'rec.title', 'rec.line', 'rec.noKeep', 'rec.note', 'rec.save', 'rec.load', 'rec.csvTx', 'rec.csvM', 'rec.saved', 'rec.fail',
    'rec.bad', 'rec.loaded', 'rec.gap'];
  const dict = T.dict || T.T || T;
  for (const k of keys) {
    assert.ok(src.includes("'" + k + "'"), 'used: ' + k);
    const row = dict[k];
    assert.ok(Array.isArray(row) && row.length === 7 && row.every((s) => typeof s === 'string' && s.trim()), k);
  }
});

test('a place folds by hand while a search is on, and a new search opens every match again', () => {
  const box = { asF: { q: ' Cat ', sys: 0, safe: false } };
  vm.runInNewContext(fn('asFilt') + 'this.f = asFilt;', box);
  assert.equal(box.f(), 'cat|0|false');
  box.asF.q = '';
  assert.equal(box.f(), '');
  box.asF.safe = true;
  assert.equal(box.f(), '|0|true');
  // the list opens a matching place unless it was closed under this same filter; the click toggles that mark
  assert.match(fn('asPlaceHtml'), /var open = filt \? !\(asShut\.f === filt && asShut\.m\[p\.key\]\) : asOpen\[p\.key\]/);
  assert.match(src, /if \(f\) \{ if \(asShut\.f !== f\) asShut = \{ f: f, m: \{\} \}; asShut\.m\[k\] = !asShut\.m\[k\]; \} else asOpen\[k\] = !asOpen\[k\];/);
  assert.doesNotMatch(src, /var open = filt \|\| asOpen\[p\.key\]/);
});

// Run the page's listener and private reads together, without a DOM or ESI.
function privatePage(late, ledger) {
  const data = {}, main = {}, A = {
    chars: () => b.chars, has: () => true, on: (f) => { b.change = f; }
  };
  const b = { WCTheme: { pal: () => ({}) }, WCMkt: { HUBS: [] }, WCSSO: A, WCLedger: ledger, chars: [{ id: 7, state: 'ok' }],
    document: { addEventListener() {}, getElementById: () => main }, setTimeout() {}, setInterval() {}, data, main };
  b.window = b;
  const assets = { key: () => b.chars.map((c) => c.id + 'aw').join() };
  if (!late) b.WCAssets = assets;
  vm.runInNewContext(src.replace('  window.WCMktView =', `
    mineTick = feeSkills = renderFeeSk = renderNav = loadHaul = loadFees = function () {};
    window.run = function (code) { return eval(code); };
    window.WCMktView =`), b);
  b.WCMktView.init({ stations: () => new Promise(() => {}), sso: () => A, load: (k, d) => data[k] || d, save: (k, v) => { data[k] = v; } });
  b.WCAssets = assets;
  return b;
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

test('first logout clears the wallet and CSV and invalidates a hidden page read even with late assets', async () => {
  for (const late of [true, false]) for (const visible of [true, false]) {
    const b = privatePage(late);
    let finish;
    b.WCAssets.wallet = () => new Promise((resolve) => { finish = resolve; });
    b.run("st.page = { board: 'wallet' }; asHead = t = function () { return ''; }; renderWallet(); wlView = wlSum = asSum = ctSum = {}");
    b.main.innerHTML = 'private';
    b.run('shown = ' + visible);
    b.chars = [];
    b.change();
    finish({ tx: [] });
    await tick();
    assert.doesNotMatch(b.main.innerHTML, /private/);
    assert.deepEqual(plain(b.run('[wlView, wlSum, asSum, ctSum]')), [null, null, null, null]);
  }
});

test('a character change drops old kill and contract reads and totals count only current characters', async () => {
  const b = privatePage();
  b.data.seen = [{ s: 1, at: 2, k: { 7: [] } }];
  b.WCSSO.esi = async () => ({ body: [{ killmail_id: 3 }] });
  b.WCAssets.contracts = async () => ({ chars: [], list: [] });
  b.WCNet = { publicJson: async () => ({ killmail_time: new Date().toISOString() }) };
  b.run('asSum = { chars: window.chars }; seenLoad()');
  b.chars = [{ id: 8 }];
  b.change();
  await tick();
  assert.equal(b.run('!!(seenX.km || seenX.kmRun || seenX.ctRun || ctSum)'), false);
  const html = b.run(`seenX.km = { all: true, list: [{ c: 7, at: 3 }, { c: 8, at: 3, loss: true }] };
    t = function (k, a, b) { return [k,a,b].join('/'); }; esc = nf = String; locale = function () { return 'en'; };
    seenHtml(window.chars, {}, false, 0)`);
  assert.match(html, /as.sinceKm\/0\/1/);
});

test('recording a day merges other tabs and mirrors the merged days to local storage', async () => {
  const L = require('../app/ledger.js'), store = L.memStore();
  L.use(store);
  const b = privatePage(false, L);
  await tick();
  const d = b.run('asDay(Date.now())'), prev = b.run('asDay(Date.now() - 864e5)');
  await store.put('nw', [{ d: prev, c: { 9: [4, 0] } }, { d, c: { 8: [5, 1], 7: [8, 6] } }]);
  b.run("asSum = { priced: true, at: Date.now(), chars: [{ id: 7, state: 'ok', value: 10 }] }; asRecord()");
  await tick();
  const expected = [{ d: prev, c: { 9: [4, 0] } }, { d, c: { 8: [5, 1], 7: [10, 6] } }];
  assert.deepEqual(await store.get('nw'), expected);
  assert.deepEqual(plain(L.nw()), expected);
  assert.deepEqual(plain(b.data.asHist), expected);
});

test('missing asset pages preserve the complete value and only update an existing balance', () => {
  const b = privatePage();
  b.data.asHist = [{ d: b.run('asDay(Date.now())'), c: { 7: [100, 1] } }];
  b.run(`asSum = { priced: true, at: Date.now(), chars: [7, 8, 9].map(function (id) {
    return { id: id, state: 'ok', value: 5, missed: id === 9 ? 0 : 1 };
  }) }; wlSum = { chars: [{ id: 7, state: 'ok', balance: 2 }] }; asRecord()`);
  assert.deepEqual(plain(b.data.asHist[0].c), { 7: [100, 2], 9: [5, 0] });
});

test('asset search keeps the input through composition and shares 200 rows across matching places', () => {
  const events = {}, jobs = new Set(), q = { focus() {}, setSelectionRange() {}, addEventListener: (name, f) => { events[name] = f; } };
  let paints = 0, results = 0, html;
  const main = { set innerHTML(v) { paints++; }, querySelector: () => null };
  const list = { set innerHTML(v) { results++; html = v; } };
  const items = Array.from({ length: 150 }, (_, type) => ({ type, chars: {}, qty: 1, value: 2 }));
  const places = ['지타1', '지타2', '기타'].map(key => ({ key, items, value: 300 }));
  const blank = () => '', id = x => x;
  const box = {
    $: key => ({ mmain: main, asQ: q, asResults: list })[key], document: {},
    setTimeout: f => { jobs.add(f); return f; }, clearTimeout: f => jobs.delete(f),
    asSum: { places, chars: [{ state: 'ok' }], part: true, total: 900 }, asF: { q: '', tab: 'place', by: 'cat' },
    AS_ROWS: 200, asLimit: 200, asLimitFor: '', asOpen: {}, asShut: { f: '' }, asPlaceName: p => p.key,
    asView: id, asCharOf: blank, asFarOf: blank, asWal: blank, asWalErr: false, asBalLast: () => ({}),
    asDay: blank, asTrend: () => ({ pts: [] }), asSeg: blank, asFarLine: blank, asSrcLine: blank,
    vaultTotal: () => ({ value: 0 }), vaultHtml: blank, vaultQty: () => 0, vaultValue: () => 0,
    asAlloc: blank, asAllocHtml: blank, api: {}, asBusy: false, asPressed: 0, asHead: blank, asWhen: blank, asBusyHtml: blank,
    asGrantHtml: blank, asChips: blank, asSafeHtml: blank, recHtml: blank, qTip: blank, recBind: blank,
    asOwnTag: blank, asRegion: blank, asSysCell: blank, asNames: blank, asTag: blank, typeCell: id,
    byType: {}, typeLabel: blank, esc: id, isk: id, fullIsk: id, nf: id, t: id
  };
  vm.createContext(box);
  vm.runInContext(['asMatch', 'asPlaceHtml', 'paintAssets'].map(fn).join('\n') +
    '\n' + src.match(/  function asFilt\(\).*/)[0] + '\npaintAssets();', box);
  q.value = '지'; events.input();
  assert.equal(paints, 1);
  const run = () => { const l = [...jobs]; jobs.clear(); l.forEach(f => f()); };
  // the last syllable stays open until the next key: the list follows it, the page around the box waits
  events.compositionstart();
  q.value = '지타'; events.input();
  assert.equal(jobs.size, 1);
  run();
  assert.equal(results, 2);
  vm.runInContext('paintAssets()', box);
  assert.equal(paints, 1);
  events.compositionend();
  assert.equal(jobs.size, 1);
  run();
  assert.equal(paints, 2);
  assert.equal(results, 3);
  assert.equal((html.match(/class="as-it"/g) || []).length, 200);
  assert.match(html, /200\/300/);
  assert.doesNotMatch(html, /기타/);
});

test('an order failure cannot replace a complete net worth with the items alone', () => {
  const b = privatePage();
  b.data.asHist = [{ d: b.run('asDay(Date.now())'), c: { 7: [600, 1] } }];
  b.run(`asSum = { priced: true, at: Date.now(), chars: [
    { id: 7, state: 'ok', value: 100, ordersMissing: true },
    { id: 8, state: 'ok', value: 200 }
  ] }; asRecord()`);
  assert.deepEqual(plain(b.data.asHist[0].c), { 7: [600, 1], 8: [200, 0] });
  assert.deepEqual(plain(b.data.seen[0].v), { 8: 200 });
});

test('missing pages or failed orders cannot appear as a loss since the previous visit', () => {
  const b = privatePage();
  b.data.seen = [{ s: 1, at: 2, v: { 7: 600 } }];
  b.run("t = esc = nf = String; locale = function () { return 'en'; }; wlSigned = String");
  const html = flag => b.run("seenHtml([{id: 7, value: 100, " + flag + ": true}], {}, false, 0)");
  assert.match(html('complete'), /as.total/);
  assert.doesNotMatch(html('ordersMissing'), /as.total/);
  assert.doesNotMatch(html('missed'), /as.total/);
});

test('the daily comparison is hidden until the selected assets and orders are complete', () => {
  const b = privatePage();
  b.main.querySelector = () => null;
  b.run(`
    $ = function (key) { return key === 'mmain' ? window.main : {
      value: '', addEventListener: function () {}
    }; };
    asHead = asGrantHtml = asChips = asSafeHtml = recHtml = recBind = asDeco = asNames =
      asOwnTag = asFarLine = asSrcLine = asAllocHtml = asAlloc = asFarOf = qTip = asEmptyHtml = function () { return ''; };
    asTrend = function () { return { pts: [] }; };
    asSeries = function () { return [{d: 20250101, v: 600}]; };
    esc = t = nf = isk = fullIsk = String; locale = function () { return 'en'; };
    asSum = { at: Date.UTC(2026, 0, 1), places: [], total: 100, chars: [{id: 7, value: 100, state: 'ok'}] };
    paintAssets();
  `);
  assert.match(b.main.innerHTML, /as.chg/);
  b.run('asSum.chars[0].ordersMissing = true; paintAssets()');
  assert.doesNotMatch(b.main.innerHTML, /as.chg/);
  b.run('asSum.chars[0].ordersMissing = false; asSum.chars[0].missed = 1; paintAssets()');
  assert.doesNotMatch(b.main.innerHTML, /as.chg/);
});

test('PLEX vault stores whole units, rejecting ambiguous entries and unpriced ISK', () => {
  const b = privatePage();
  const convert = (n, unit = 'plex', p = 5e6) => plain(b.run('vaultAmount(' + JSON.stringify(n) + ', "' + unit + '", ' + p + ')'));
  assert.deepEqual(convert('1,200'), { count: 1200, remainder: 0 });
  assert.deepEqual(convert('15 500 000', 'isk'), { count: 3, remainder: 500000 });
  assert.deepEqual(convert('0'), { count: 0, remainder: 0 });
  for (const bad of ['', '-1', '1.2', '55,55', '1e4', '1 000,000', '1000000000']) assert.equal(convert(bad), null);
  assert.equal(convert('4999999', 'isk'), null);
  assert.equal(convert('5000000', 'isk', null), null);
});

test('vault revaluation changes the chosen pilots and history once, never their ISK wallets', () => {
  const b = privatePage();
  b.data['plexVault:7'] = 12;
  b.data['plexVault:8'] = 30;
  b.data['plexVault:9'] = 80;
  b.run(`asSum = { priced:true, at: Date.now(), chars: [
    { id:7, state:'ok', value:30, escrow:2 }, { id:8, state:'ok', value:20 }, { id:9, state:'err' }
  ] }; wlSum = { chars: [{id:7, state:'ok', balance:100}] }; vaultQuote = {price:5}; asRecord();`);
  assert.deepEqual(plain(b.run('vaultTotal(asSum.chars)')), { count:42, value:210 });
  assert.deepEqual(plain(b.data.asHist[0].c), { 7:[92,100], 8:[170,0] });
  b.run('vaultQuote = null; asRecord()');
  assert.deepEqual(plain(b.data.asHist[0].c), { 7:[92,100], 8:[170,0] });
  b.run('vaultQuote = {price:6}; asRecord(); asRecord()');
  assert.deepEqual(plain(b.data.asHist[0].c), { 7:[104,100], 8:[200,0] });
  b.data['plexVault:7'] = 0;
  b.run('asRecord()');
  assert.deepEqual(plain(b.data.asHist[0].c), { 7:[32,100], 8:[200,0] });
});
