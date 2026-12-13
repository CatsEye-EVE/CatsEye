// the left map buttons and the lower-left notice, legend and hint: on a short map they must not overlap (Discord report, 3.14.0)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');

const css = read('app/map.css');
const js = read('app/map.js');

test('map.js runs fitRail at start and again when the buttons, legend, notice or map size change', () => {
  assert.match(js, /initDraw\(\);\n\s*initPromo\(\);\n\s*initRail\(\);/);
  const init = /function initRail\(\) \{[\s\S]*?\n  \}\n/.exec(js)[0];
  assert.match(init, /ResizeObserver/);
  assert.match(init, /MutationObserver/);
  assert.match(init, /childList: true, subtree: true/, 'the drawing tools are rebuilt with innerHTML');
  assert.match(init, /addEventListener\('resize'/);
});

test('the CSS moves the legend, the notice and the hint right of the buttons only while rail-clear is on', () => {
  assert.match(css, /\.stage\.rail-clear \.map-legend \{ left: var\(--rail-x\);/);
  assert.match(css, /\.stage\.rail-clear \.hint \{ left: var\(--rail-x\); \}/);
  assert.match(css, /@media \(min-width: 861px\) \{ \.stage\.rail-clear \.notice \{ left: var\(--rail-x\); \}/);
  assert.match(css, /\.stage\.rail-clear \.notice:not\(\.folded\) \{ width: min\(360px/, 'a folded notice stays a small tab');
  assert.match(css, /@media \(max-width: 860px\) \{ \.stage\.rail-clear \.notice\.folded \{ left: var\(--rail-x\); \} \}/);
});

// fitRail with a tiny fake DOM: boxes are {top, left, width, height} in stage pixels
function run(o) {
  const src = /var railTick = 0;\n\s*function fitRail\(\) \{[\s\S]*?\n  \}\n/.exec(js)[0];
  const box = (b) => ({ top: b.top, left: b.left, right: b.left + b.width, bottom: b.top + b.height, width: b.width, height: b.height });
  const el = (id, b, extra) => Object.assign({ id, hidden: !b, offsetHeight: b ? b.height : 0, getBoundingClientRect: () => box(b || { top: 0, left: 0, width: 0, height: 0 }),
    classList: { contains: (c) => !!(extra && extra.folded && c === 'folded') } }, extra);
  const props = {}, cls = {};
  const tools = o.tools ? [el('', o.tools)] : [];
  const zoom = el('', o.zoom, { querySelectorAll: () => tools });
  const hint = el('', o.hint);
  const stage = { getBoundingClientRect: () => box({ top: 0, left: 0, width: o.w, height: o.h }),
    querySelector: (s) => (s === '.zoom' ? zoom : s === '.hint' ? hint : null),
    classList: { toggle: (c, on) => { cls[c] = on; } }, style: { setProperty: (k, v) => { props[k] = v; } } };
  const ids = { stage, mapLegend: el('mapLegend', o.legend), notice: el('notice', o.notice, { folded: o.folded }) };
  const ctx = { $: (id) => ids[id], window: { matchMedia: () => ({ matches: o.w <= 860 }) } };
  vm.runInNewContext(src + 'fitRail();', ctx);
  return { on: cls['rail-clear'], x: props['--rail-x'] };
}

test('a short map with the drawing tools open: the lower left moves right of both button columns', () => {
  // the screenshot: about 350px of map, the tools column goes down to 452px
  const r = run({ w: 900, h: 350, zoom: { top: 10, left: 10, width: 36, height: 250 }, tools: { top: 10, left: 52, width: 36, height: 442 },
    legend: { top: 200, left: 10, width: 230, height: 114 }, notice: { top: 160, left: 10, width: 200, height: 30 }, folded: true, hint: { top: 320, left: 10, width: 300, height: 22 } });
  assert.strictEqual(r.on, true);
  assert.strictEqual(r.x, '96px');
});

test('a tall map: nothing moves', () => {
  const r = run({ w: 1400, h: 900, zoom: { top: 10, left: 10, width: 36, height: 250 },
    legend: { top: 750, left: 10, width: 230, height: 114 }, notice: { top: 700, left: 10, width: 200, height: 30 }, folded: true, hint: { top: 870, left: 10, width: 300, height: 22 } });
  assert.strictEqual(r.on, false);
  assert.strictEqual(r.x, '0px');
});

test('a phone with the notice open over the map: the open notice is left alone, the legend decides', () => {
  const r = run({ w: 390, h: 600, zoom: { top: 10, left: 10, width: 36, height: 250 },
    legend: { top: 450, left: 10, width: 230, height: 114 }, notice: { top: 8, left: 10, width: 370, height: 584 }, folded: false });
  assert.strictEqual(r.on, false, 'the open notice sits above the buttons on purpose');
  const r2 = run({ w: 390, h: 400, zoom: { top: 10, left: 10, width: 36, height: 300 },
    legend: { top: 250, left: 10, width: 230, height: 114 }, notice: { top: 8, left: 10, width: 370, height: 384 }, folded: false });
  assert.strictEqual(r2.on, true);
  assert.strictEqual(r2.x, '54px');
});
