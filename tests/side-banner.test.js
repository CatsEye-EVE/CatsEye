// banners: at the bottom of the map; under the left column of the market, chain and utility tabs on wide screens
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const css = read('app/map.css');
const js = read('app/map.js');
const rule = (sel) => { const m = new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}').exec(css); return m ? m[1] : ''; };

test('the page tabs have a left column with room for the banner under it', () => {
  assert.match(rule('.mkt'), /grid-template-columns: 320px minmax\(0, 1fr\)/);
  assert.match(rule('.mkt'), /grid-template-areas: "top top" "nav main" "ad main"/);
  assert.match(rule('.util'), /grid-template-columns: 320px minmax\(0, 1fr\)/);
  assert.match(rule('.util'), /grid-template-areas: "nav main" "ad main"/);
  assert.match(rule('.chain'), /grid-template-columns: 320px minmax\(0, 1fr\)/);
  assert.match(rule('.chain'), /grid-template-areas: "bar bar" "side board" "ad board"/);
  assert.match(css, /\.mkt > \.promo, \.util > \.promo, \.chain > \.promo \{ grid-area: ad;/);
});

test('the bottom banner rules only reach the banner while it is a child of the page', () => {
  assert.ok(!/\.app\.v-page \.promo/.test(css), 'v-page rules use > .promo');
  assert.ok(!/side-off \.promo/.test(css), 'lay-b rules use > .promo');
});

test('map.js moves the banner into the open page tab on wide screens and back otherwise', () => {
  assert.match(js, /function placePromo\(\) \{[^}]*curView !== 'map' && tabMode\(\) \? \$\(curView\) : \$\('app'\)/);
  assert.match(js, /pageMode\(\);\n\s*placePromo\(\);/);
  assert.match(js, /wideMq\.addEventListener\('change', placePromo\)/);
});

const chainSrc = read('app/chain.js');

test('chain zoom: a small column at the lower left of the board, not in the top bar', () => {
  assert.match(chainSrc, /<div class="ch-zoomer" id="chZoomer" role="group"><button type="button" id="chZoomIn">/);
  assert.doesNotMatch(chainSrc, /actions ch-zoom/);
  assert.match(css, /\.ch-zoomer \{ grid-area: board; align-self: end; justify-self: start;/);
});

test('chain: dragging from a name links two systems, elsewhere on the box moves it', () => {
  assert.match(chainSrc, /var pull = !add && !!e\.target\.closest\('\.ch-n-name'\);/);
  assert.match(chainSrc, /if \(drag\.pull\) \{ pullTo\(e\.clientX, e\.clientY\); return; \}/);
  assert.match(chainSrc, /nl = addLink\(d\.id, d\.to, 'hand'\)/);
  assert.match(css, /\.ch-pull \{[^}]*pointer-events: none/);
});

test('chain: critical mass is a stronger red than the theme red', () => {
  assert.match(css, /\.chain \{ --crit: color-mix\(in srgb, var\(--bad\) 35%, #ff1f1f\); \}/);
  assert.match(css, /\.ch-link\.m2 \.ln \{ stroke: var\(--crit\); \}/);
});

test('in the left column the banner keeps the same margin and frame as the map tab, in a 320px column', () => {
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'map.css'), 'utf8');
  assert.match(css, /\.mkt > \.promo, \.util > \.promo, \.chain > \.promo \{ grid-area: ad; padding: 8px 10px 10px;/);
  assert.doesNotMatch(css, /\.promo-box \{ border: 0; \}/);
});
