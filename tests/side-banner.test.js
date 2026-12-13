// banners: at the bottom of the map; under the left column of the market, chain and utility tabs on wide screens
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const css = read('app/map.css');
const js = read('app/map.js');
const rule = (sel) => { const m = new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}').exec(css); return m ? m[1] : ''; };

test('the page tabs have a left column with room for the banner under it', () => {
  assert.match(rule('.mkt'), /grid-template-columns: 300px minmax\(0, 1fr\)/);
  assert.match(rule('.mkt'), /grid-template-areas: "top top" "nav main" "ad main"/);
  assert.match(rule('.util'), /grid-template-columns: 300px minmax\(0, 1fr\)/);
  assert.match(rule('.util'), /grid-template-areas: "nav main" "ad main"/);
  assert.match(rule('.chain'), /grid-template-columns: 360px minmax\(0, 1fr\)/);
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
