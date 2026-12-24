// incursions from ESI /incursions: kept in WC_LIVE.inc, listed folded in the sovereignty fights card, an optional map layer
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const settings = require('../app/map-settings');
const LV = require('../app/live.js'), T = require('../app/i18n.js');
const js = read('app/map.js'), html = read('map.html'), live = read('app/live.js'), py = read('tools/build_map.py'), theme = read('app/theme.js');

test('incOf keeps known staging systems and the infested ones, in the snapshot row format', () => {
  const kept = { 30000053: true, 30000051: true, 30000052: true };
  const r = { at: '2026-12-18T00:00:00Z', got: 0, body: [
    { constellation_id: 20000008, faction_id: 500019, has_boss: true, infested_solar_systems: [30000051, 30000052, 30000053, 99], influence: 0.8234, staging_solar_system_id: 30000053, state: 'established', type: 'Incursion' },
    { constellation_id: 1, faction_id: 500019, has_boss: false, infested_solar_systems: [5], influence: 1, staging_solar_system_id: 5, state: 'mobilizing' }
  ] };
  assert.deepStrictEqual(LV.incOf(r, kept), { at: '2026-12-18T00:00:00Z', list: [[30000053, [30000051, 30000052, 30000053], 'established', 0.823, 1, 500019, 20000008]] });
  assert.strictEqual(LV.incOf(null, kept), null);
  assert.strictEqual(LV.incOf({ body: { error: 'x' } }, kept), null);
});

test('the request follows the cache rules and is skipped when the viewer hides incursions', () => {
  assert.match(live, /skip\.inc \? null : get\(ESI \+ '\/incursions' \+ Q, \{ withTime: true \}\)\.catch/);
  assert.match(live, /var inc = incOf\(res\[10\], kept\) \|\| prev\.inc \|\| null;/);
  const ctx = { mapSettings: settings, state: {whRoute:false}, uiOff:new Set() };
  require('node:vm').runInNewContext(js.slice(js.indexOf('  function liveSkip()'), js.indexOf('  function firstMode()')), ctx);
  for (const hideCard of [true,false]) for (const hideLayer of [true,false]) {
    settings.toggle(ctx.uiOff, 'card:fw', !hideCard);
    settings.toggle(ctx.uiOff, 'layer:inc', !hideLayer);
    assert.strictEqual(ctx.liveSkip().inc, hideCard && hideLayer);
  }
  assert.match(py, /get_json\(f'\{ESI\}\/incursions\{ESI_Q\}', with_time=True\)/);
  assert.match(py, /'inc': None if incursions is None else/);
});

test('incursions are a tab of the Conflicts card and have a map layer and colours', () => {
  assert.match(js, /foldHtml\('inc', head,/);
  assert.match(js, /tab === 'inc' \? incPanel\(\)/);
  assert.match(html, /data-layer="inc" aria-pressed="false"/);
  assert.ok(settings.layers.includes('inc'));
  assert.strictEqual(settings.defaults.inc, false);
  assert.ok(!settings.preset('pvp').includes('layer:inc'));
  assert.match(js, /LAYER_CARD = \{[^}]*inc: 'fw'/);
  assert.strictEqual((theme.match(/ inc: '#[0-9a-f]{6}'/g) || []).length, 6);   // three free themes, three for members
  for (const k of ['layer.inc', 'inc.title', 'inc.sum', 'inc.st.established', 'inc.st.mobilizing', 'inc.st.withdrawing', 'inc.boss', 'inc.infl', 'inc.sys',
    'inc.staging', 'inc.sansha', 'inc.none', 'inc.noData', 'inc.showMap', 'inc.note']) {
    assert.ok(T[k] && T[k].length === 7 && T[k].every(Boolean), k);
  }
});
