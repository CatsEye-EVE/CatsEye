// the map panel on the left (wide screens) is wide enough for the legend and can be resized like the tool panel
// (bug report, 4.6.1: "The map (left) panel is too narrow for the contents of the legend and the panel cannot be resized")
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');

const html = read('map.html');
const css = read('app/map.css');
const js = read('app/map.js');

test('map.html has a width grip for the map panel next to it, reachable by keyboard', () => {
  const g = /<\/aside>\s*<div class="lp-grip" id="lpGrip"[^>]*><\/div>/.exec(html);
  assert.ok(g, 'the grip follows the map panel');
  assert.match(g[0], /role="separator"/);
  assert.match(g[0], /aria-orientation="vertical"/);
  assert.match(g[0], /aria-controls="lpanel"/);
  assert.match(g[0], /tabindex="0"/);
  assert.match(g[0], /data-ta="grip\.tip"/);
  assert.match(js, /\$\('sideGrip'\)\.title = \$\('lpGrip'\)\.title = t\('grip\.tip'\)/, 'the tip follows a language change');
});

test('the CSS gives the map panel room for the legend, keeps a dragged width under 40vw and shows the grip only with the panel', () => {
  const px = (re) => +re.exec(css)[1];
  assert.ok(px(/\.app\.lay-b \{ --lp-w: calc\((\d+)px \* var\(--fz\)\);/) >= 248, 'was 216 px, which cut the coalition names');
  assert.ok(px(/@media \(min-width: 1600px\) \{ \.app\.lay-b \{ --lp-w: calc\((\d+)px \* var\(--fz\)\); \} \}/) >= 280);
  assert.match(css, /\.app\.lay-b \{ --lp-w: [^;]+; grid-template-columns: min\(var\(--lp-w\), 40vw\) minmax\(0, 1fr\)/);
  assert.match(css, /\.app\.lay-b\.side-off \{ grid-template-columns: min\(var\(--lp-w\), 40vw\) minmax\(0, 1fr\);/);
  assert.doesNotMatch(css, /grid-template-columns: var\(--lp-w\)/, 'every column with the map panel is capped');
  assert.match(css, /\.lpanel, \.lp-grip \{ display: none; \}/, 'narrow screens have no map panel and no grip');
  assert.match(css, /\.app\.lay-b:not\(\.lp-off\):not\(\.v-page\) > \.lp-grip \{ display: block; grid-area: lp; justify-self: end;/);
  assert.match(css, /\.lp-grip::after \{/);
});

test('the legend keeps system names whole and shows cut names in full on hover', () => {
  assert.match(css, /#legend \.top-list li > \.link \{ flex: none; white-space: nowrap; \}/);
  assert.match(css, /#legend \.top-list li > \.note \{ min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; \}/);
  assert.match(js, /'<span class="lg-name" title="' \+ text \+ '">'/);
  assert.match(js, /'<span class="coal-name" title="' \+ esc\(coalName\(c\)\) \+ '">'/);
  assert.match(js, /' <span class="note" title="' \+ esc\(nm\(regions\[x\.r\]\)\) \+ '">'/);
});

// the grip code from map.js with stand-ins for the DOM: the panel is as wide as its CSS property says
function grips(o) {
  const src = /\n  var GRIPS = \{[\s\S]*?\n  function initPanelGrip\(o\) \{[\s\S]*?\n  \}\n/.exec(js)[0];
  const props = {}, store = Object.assign({}, o.saved);
  const el = (id) => {
    const on = {};
    return { id, title: '', on, addEventListener: (k, f) => { on[k] = f; }, setPointerCapture() {}, classList: { add() {}, remove() {} } };
  };
  const ids = { sideGrip: el('sideGrip'), lpGrip: el('lpGrip') };
  const wide = (prop, def) => () => ({ width: props[prop] ? parseFloat(props[prop]) : def });
  ids.side = { getBoundingClientRect: wide('--side-w', 380) };
  ids.lpanel = { getBoundingClientRect: wide('--lp-w', 248) };
  ids.app = { style: { setProperty: (k, v) => { props[k] = v; }, removeProperty: (k) => { delete props[k]; } } };
  const ctx = {
    $: (id) => ids[id], t: (k) => k, window: { innerWidth: o.w || 1366 },
    load: (k, d) => (k in store ? store[k] : d), save: (k, v) => { store[k] = v; }, Math
  };
  vm.runInNewContext(src + 'initGrip();', ctx);
  const ev = (x, extra) => Object.assign({ clientX: x, button: 0, pointerId: 1, preventDefault() {} }, extra);
  const drag = (g, from, to) => { g.on.pointerdown(ev(from)); g.on.pointermove(ev(to)); g.on.pointerup(ev(to)); };
  const key = (g, k) => g.on.keydown(ev(0, { key: k }));
  return { ids, props, store, drag, key };
}

test('dragging the map panel grip to the right widens the panel and saves the width', () => {
  const r = grips({});
  r.drag(r.ids.lpGrip, 250, 310);
  assert.strictEqual(r.props['--lp-w'], '308px');
  assert.strictEqual(r.store.lpW, 308);
  r.drag(r.ids.lpGrip, 310, 250);
  assert.strictEqual(r.props['--lp-w'], '248px');
});

test('the map panel stays between 200 px and 40% of the window', () => {
  const r = grips({ w: 1366 });
  r.drag(r.ids.lpGrip, 250, 1200);
  assert.strictEqual(r.props['--lp-w'], '546px');
  r.drag(r.ids.lpGrip, 546, 5);
  assert.strictEqual(r.props['--lp-w'], '200px');
});

test('a tiny wiggle is a click, not a drag', () => {
  const r = grips({});
  r.drag(r.ids.lpGrip, 250, 252);
  assert.strictEqual(r.props['--lp-w'], undefined);
  assert.strictEqual(r.store.lpW, undefined);
});

test('arrow keys: right widens the map panel, left narrows it; the tool panel keeps its own directions', () => {
  const r = grips({});
  r.key(r.ids.lpGrip, 'ArrowRight');
  assert.strictEqual(r.props['--lp-w'], '268px');
  r.key(r.ids.lpGrip, 'ArrowLeft'); r.key(r.ids.lpGrip, 'ArrowLeft');
  assert.strictEqual(r.props['--lp-w'], '228px');
  assert.strictEqual(r.store.lpW, 228);
  r.key(r.ids.sideGrip, 'ArrowLeft');
  assert.strictEqual(r.props['--side-w'], '400px', 'the tool panel is on the right: left widens it');
  r.key(r.ids.sideGrip, 'ArrowRight'); r.key(r.ids.sideGrip, 'ArrowRight');
  assert.strictEqual(r.props['--side-w'], '360px');
  assert.strictEqual(r.store.sideW, 360);
});

test('the tool panel grip still drags to the left to widen, within 300 px and half the window', () => {
  const r = grips({ w: 1366 });
  r.drag(r.ids.sideGrip, 990, 930);
  assert.strictEqual(r.props['--side-w'], '440px');
  r.drag(r.ids.sideGrip, 930, 0);
  assert.strictEqual(r.props['--side-w'], '683px');
  r.drag(r.ids.sideGrip, 0, 1300);
  assert.strictEqual(r.props['--side-w'], '300px');
});

test('a saved width comes back at start; a double-click goes back to the default', () => {
  const r = grips({ saved: { lpW: 320, sideW: 420 } });
  assert.strictEqual(r.props['--lp-w'], '320px');
  assert.strictEqual(r.props['--side-w'], '420px');
  r.ids.lpGrip.on.dblclick();
  assert.strictEqual(r.props['--lp-w'], undefined);
  assert.strictEqual(r.store.lpW, 0);
  assert.strictEqual(r.props['--side-w'], '420px', 'the other panel keeps its width');
});

test('a saved width under the minimum is ignored', () => {
  const r = grips({ saved: { lpW: 120, sideW: 200 } });
  assert.strictEqual(r.props['--lp-w'], undefined);
  assert.strictEqual(r.props['--side-w'], undefined);
});
