// UI/UX review of 3.14.0 (Mitos): top bar fitting on narrow desktop widths, fight log names, empty states, small a11y fixes
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');
const T = require('../app/i18n.js');

const css = read('app/map.css');
const js = read('app/map.js');
const mkt = read('app/mktview.js');
const util = read('app/util.js');
const html = read('map.html');

// ---------- top bar: fitBar adds fit-1..fit-5 until the bar no longer overflows ----------
// widths: the bar's content at each step (no class, fit-1, ...); the bar is `width` wide
function fit(o) {
  const src = /var BAR_FIT = 5, barTick = 0;\n\s*function fitBar\(\) \{[\s\S]*?\n  \}\n/.exec(js)[0];
  const on = new Set(o.start || []);
  const step = () => { let k = 0; while (on.has('fit-' + (k + 1))) k++; return k; };
  const bar = { clientWidth: o.width, get scrollWidth() { return Math.max(o.width, o.widths[step()]); },
    classList: { add: (c) => on.add(c), remove: (c) => on.delete(c) } };
  const ctx = { document: { querySelector: (s) => (s === '.bar' ? bar : null) },
    window: { matchMedia: () => ({ matches: o.width <= 860 }) } };
  const k = vm.runInNewContext(src + 'fitBar();', ctx);
  return { k, cls: [...on].sort() };
}

test('a wide window: the bar stays as it is', () => {
  assert.deepStrictEqual(fit({ width: 1600, widths: [1400, 1300, 1200, 1100, 1000, 900] }), { k: 0, cls: [] });
});

test('1024px logged in: the bar steps down only as far as it needs', () => {
  // about 1180 with everything showing, 868 at fit-4 (estimate from the CSS)
  assert.deepStrictEqual(fit({ width: 1024, widths: [1180, 1090, 1040, 930, 868, 868] }), { k: 3, cls: ['fit-1', 'fit-2', 'fit-3'] });
});

test('when nothing else helps, fit-5 lets the bar wrap instead of pushing buttons off screen', () => {
  assert.deepStrictEqual(fit({ width: 900, widths: [1500, 1400, 1300, 1200, 1100, 1100] }).k, 5);
});

test('it starts over each time, so a wider window gets the labels back', () => {
  assert.deepStrictEqual(fit({ width: 1600, widths: [1180, 1090, 1000, 930, 868, 868], start: ['fit-1', 'fit-2', 'fit-3'] }), { k: 0, cls: [] });
});

test('phones (860px and under) keep their own wrapping layout', () => {
  assert.deepStrictEqual(fit({ width: 800, widths: [1200, 1100, 1000, 900, 850, 850], start: ['fit-2'] }), { k: 0, cls: [] });
});

test('map.js runs fitBar at start and when the bar, its content, fonts or the window change', () => {
  assert.match(js, /initRail\(\);\n\s*initBar\(\);/);
  const init = /function initBar\(\) \{[\s\S]*?\n  \}\n/.exec(js)[0];
  assert.match(init, /ResizeObserver/);
  assert.match(init, /MutationObserver/);
  assert.match(init, /attributeFilter: \['hidden'\]/, 'watching the class would loop on fit-N');
  assert.match(init, /addEventListener\('resize'/);
  assert.match(init, /document\.fonts/);
});

test('switching views refits the bar (web 1280, logged in: My assets -> Asset map pushed settings off screen)', () => {
  const view = /function setView\(v, target\) \{[\s\S]*?\n  \}\n/.exec(js)[0];
  assert.match(view, /syncTabs\(\);\n\s*pageMode\(\);/);
  assert.match(/function syncTabs\(\) \{[\s\S]*?\n  \}\n/.exec(js)[0], /barSoon\(\);/);
});

test('the CSS for each step is wide-layout only and fit-5 wraps', () => {
  assert.match(css, /\.app\.lay-b \.bar\.fit-5 \{ flex-wrap: wrap; \}/);
  for (let k = 1; k <= 4; k++) assert.match(css, new RegExp('\\.bar\\.fit-' + k + ' '), 'fit-' + k);
  assert.match(css, /\.refresh-status \{[^}]*text-overflow: ellipsis/);
  assert.match(js, /\$\('refreshStatus'\)\.title = \$\('refreshStatus'\)\.textContent/, 'a cut status is still readable on hover');
});

test('icon-only buttons in the bar keep a name on hover', () => {
  assert.match(html, /id="dlWin"[^>]*data-tt="dl\.app"|data-tt="dl\.app"[^>]*id="dlWin"/);
  assert.match(html, /data-tt="look\.btn"/);
});

// ---------- fight log: no bare ids ----------
function km(o) {
  const src = /var kmMiss = false;\n[\s\S]*?\n  function kmNamesCame\(\)/.exec(js)[0].replace(/\n  function kmNamesCame\(\)$/, '');
  const asked = [];
  const ctx = Object.assign({
    byId: {}, esiNames: {}, shipN: {}, link: (i) => '<a>' + i + '</a>', esc: (s) => String(s),
    t: (k) => k, needNames: (ids) => asked.push(...ids), loadShips: () => asked.push('ships'),
    typeName: (id) => '#' + id,
  }, o);
  vm.runInNewContext(src + '; out = [kmSys(sys), kmShip(ship), kmMiss];', ctx);
  return { sys: ctx.out[0], ship: ctx.out[1], miss: ctx.out[2], asked };
}

test('a J-space system with no name yet reads "wormhole system", not a number', () => {
  const r = km({ sys: 31000123, ship: 587, typeName: () => 'Rifter' });
  assert.match(r.sys, />km\.whSys</);
  assert.doesNotMatch(r.sys, />31000123</);
  assert.strictEqual(r.ship, 'Rifter');
  assert.deepStrictEqual(r.asked, [31000123]);
  assert.strictEqual(r.miss, true, 'the list is drawn again when the name arrives');
});

test('an unknown ship reads "unknown ship" and the ship list is loaded', () => {
  const r = km({ sys: 30000142, ship: 999999, shipN: null, esiNames: { 30000142: { n: 'Jita' } } });
  assert.strictEqual(r.sys, 'Jita');
  assert.match(r.ship, />km\.someShip</);
  assert.ok(r.asked.includes('ships'));
});

test('names that come in later redraw the kill list and the fight list', () => {
  assert.match(js, /draw\(\); kmNamesCame\(\);/);
  assert.match(js, /renderLivePop\(\); kmNamesCame\(\);/);
  assert.match(js, /function kmNamesCame\(\) \{\n\s*if \(!kmMiss\) return;/);
});

// ---------- empty states and item icons ----------
test('assets, wallet and contracts show no second "log in" text under the permission band', () => {
  assert.match(mkt, /function asEmptyHtml\(chars, ok, none\) \{[\s\S]*?k === 'as\.none' \? ''/);
  for (const k of ['as.empty', 'wl.empty', 'ct.empty']) assert.match(mkt, new RegExp("asEmptyHtml\\([^;]*?'" + k.replace('.', '\\.') + "'\\)"), k);
});

test('my orders: a logged-in empty list says so instead of asking to log in', () => {
  assert.match(mkt, /t\(s \? 'mine\.emptyIn' : 'mine\.empty'\)/);
});

test('a missing item icon becomes a plain placeholder, not a broken image', () => {
  assert.match(mkt, /var MISS_ICON = 'data:image\/svg\+xml,'/);
  assert.match(mkt, /classList\.add\('miss'\)/);
  assert.match(css, /\.micon\.miss \{ background: none; \}/);
});

test('wide tables stop at 1400px on big screens', () => {
  assert.match(css, /\.mtable\.as-t, \.mtable\.wl-t, \.mtable\.mine-t \{ max-width: 1400px; \}/);
});

// ---------- a11y ----------
test('the flat tool menu labels regions and exposes mobile expanded state', () => {
  assert.match(util, /aria-controls="utilNav" aria-expanded="false"/);
  assert.match(util, /aria-controls="upage-'\+\(isAp\(p\) \? 'ap' : p\)/);
  assert.match(util, /setAttribute\('role','region'\)/);
  // a page is named by its menu item; the wormhole tables and the appraisal, which several items lead to, by their own heading
  assert.match(util, /setAttribute\('aria-labelledby','wrH'\); else s\.setAttribute\('aria-labelledby', k==='ap' \? 'apH' : 'utab-'\+k\)/);
  assert.match(read('app/whref.js'), /id="wrH"/);
  assert.match(read('app/appraisal.js'), /id="apH"/);
  assert.match(util, /setAttribute\('aria-current','page'\)/);
  assert.match(util, /function show\(p\) \{ if \(built\) \{ mountRest\(\); go\(came \? page : p \|\| ''\); came = false; \} \}/);
});

test('the login button names the character on hover and in its popover', () => {
  assert.match(js, /btn\.title = c \? t\('sso\.btnIn', c\.name\) \+ \(mine \? .*\) : t\('sso\.btn'\)/);
});

test('new texts exist in all 7 languages', () => {
  for (const k of ['km.whSys', 'km.someSys', 'km.someShip', 'mine.emptyIn', 'sso.btnIn', 'sso.chars']) {
    assert.ok(Array.isArray(T[k]) && T[k].length === 7, k);
  }
});
