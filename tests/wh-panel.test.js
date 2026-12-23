// the wormhole panel lists Turnur, Thera and Pochven folded at first and holds no routing settings;
// whether routes use Thera, Turnur and chain wormholes, and the ship size, live in the Route panel only
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const html = read('map.html'), js = read('app/map.js'), T = require('../app/i18n.js');
const card = (key) => { const i = html.indexOf('data-key="' + key + '"'); return html.slice(i, html.indexOf('</details>\n\n', i)); };

test('the wormhole panel has no route, chain or reference buttons and no routing settings', () => {
  const wh = card('wh');
  for (const id of ['whLinks', 'whPlan', 'whChain', 'whRoute', 'whSize', 'data-tool-page']) assert.ok(!wh.includes(id), id + ' is still in the wormhole panel');
  for (const id of ['whPlan', 'whChain', "'whRoute'", "'whSize'"]) assert.ok(!js.includes("$(" + (id[0] === "'" ? id : "'" + id + "'") + ')'), id + ' is still used in map.js');
});

test('the Route panel holds the wormhole switch and the ship size, with a label in every language', () => {
  const r = card('measure');
  assert.match(r, /id="routeWh"/);
  assert.match(r, /<label class="route-size-l" for="routeSize" data-t="whSize">/);
  assert.match(r, /data-t="route\.whUse"/);
  assert.equal(T['route.whUse'].length, 7);
  T['route.whUse'].forEach((s) => assert.ok(s && s.length > 5));
  assert.match(js, /t\(chainOn \? 'route\.whUse' : 'whRoute'\)/);
  // the saved keys stay the same, so earlier choices carry over
  const settings = require('../app/map-settings');
  const defaults = settings.restore((key,fallback)=>fallback,[]).map;
  assert.strictEqual(defaults.whRoute,true);
  assert.strictEqual(defaults.whSize,0);
  for (const size of [0,1,2,3,4]) {
    const saved = {whRoute:false,whSize:size};
    const restored = settings.restore((key,fallback)=>saved[key] ?? fallback,[]).map;
    assert.strictEqual(restored.whRoute,false);
    assert.strictEqual(restored.whSize,size);
  }
  assert.ok(js.includes("$('routeWh').checked = state.whRoute;"));
  assert.ok(js.includes("$('routeSize').value = String(state.whSize);"));
});

test('Turnur, Thera and Pochven start folded and keep what the viewer opened across redraws', () => {
  assert.match(js, /var whOpen = \{\};/);
  assert.match(js, /'<details class="wh-fold" data-fold="' \+ esc\(key\) \+ '"' \+ \(whOpen\[key\] \? ' open' : ''\)/);
  assert.match(js, /h \+= foldHtml\(hub, head, '<ul class="wh-list'/);
  assert.match(js, /\$\('pochBox'\)\.innerHTML = foldHtml\('poch'/);
  assert.match(js, /whOpen\[d\.dataset\.fold\] = d\.open/);
  assert.match(js, /\['whList', 'pochBox', 'fwBox', 'agentBox'\]\.forEach/);
});

test('sovereignty fights and faction warfare sections start folded too', () => {
  assert.match(js, /return foldHtml\('camp-' \+ k, /);
  for (const k of ['fw-fights', 'fw-moves', 'fw-hot', 'fw-board', 'fw-corps', 'ins-fights', 'ins-militia']) assert.ok(js.includes("foldHtml('" + k + "'"), k);
  assert.match(js, /foldHtml\('ins-' \+ c\.f \+ '-' \+ c\.start, head, b\)/);
  // the sub-tab switch and the map link stay outside the folds
  assert.match(js, /box\.innerHTML = cfSeg\(tab\) \+ /);
});
