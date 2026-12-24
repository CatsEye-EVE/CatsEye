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
