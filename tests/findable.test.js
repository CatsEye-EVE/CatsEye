// Discord feedback: new users could not find the map panel button or My assets
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const html = read('map.html');
const css = read('app/map.css');
const js = read('app/map.js');
const i18n = read('app/i18n.js');

test('the map panel button has a word on it, like Tools, and sits at the top left on its own', () => {
  assert.match(html, /<button type="button" id="lpOpen" class="lpan-open" data-tt="lp\.show" hidden><svg[^]*?<\/svg><span data-t="lp\.btn">Filters<\/span><\/button>\n    <div class="zoom">/);
  assert.match(i18n, /'lp\.btn': \['필터', 'Filters',/);
  assert.match(css, /\.lpan-open \{ position: absolute; top: 10px; left: max\(10px/);
  assert.match(css, /\.stage:has\(> #lpOpen:not\(\[hidden\]\)\) > \.zoom \{ top: 48px; \}/, 'the zoom buttons move down while it shows');
});

test('My assets is in the menu of the Market tab and asks for the login (5.11.0; it had a button in the top bar before)', () => {
  const mkt = read('app/mktview.js');
  assert.doesNotMatch(html, /asGo/);
  assert.match(mkt, /nb\('assets', '◈ ' \+ t\('as\.title'\)\)/);
  assert.match(mkt, /if \(el\.dataset\.board === 'assets'\) \{ asF\.sys = 0; if \(api\.askLogin\) api\.askLogin\(\); \} openBoard\(el\.dataset\.board\);/);
  assert.match(js, /askLogin: asAskLogin/);
});

test('the My assets layer shows before login, and turning it on then opens the login', () => {
  assert.match(js, /\$\('asLayer'\)\.hidden = !A;/);
  assert.match(js, /if \(layer === 'assets'\) \{ if \(on\) asAskLogin\(\);/);
  assert.match(js, /function asAskLogin\(\) \{\n\s*var A = sso\(\);\n\s*if \(!A \|\| A\.chars\(\)\.length\) return;/);
});

test('every new text has all seven languages', () => {
  ['lp.btn', 'view.ind', 'sw.label', 'sw.map', 'sw.chain', 'mkt.cats', 'help.guide'].forEach((k) => {
    const m = new RegExp("'" + k.replace('.', '\\.') + "': \\[([^\\n]*)\\],\\n").exec(i18n);
    assert.ok(m, k);
    assert.strictEqual(m[1].split(/', '/).length, 7, k);
  });
});
