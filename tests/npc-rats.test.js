// NPC rats map mode: the pirate faction of every region and the picks of the legend.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const settings = require('../app/map-settings');
global.window = global.window || {};
require('../data/map.js');
const M = global.window.WC_MAP, id = (en) => M.r.find((r) => r[2] === en)[0];

test('every k-space region has one pirate faction, except the three without rats', () => {
  const all = settings.rats.flatMap((f) => f.r);
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.every((r) => M.r.some((x) => x[0] === r)));
  assert.deepEqual(M.r.filter((r) => !settings.ratOf(r[0])).map((r) => r[2]).sort(), ['Exordium', 'Pochven', 'Yasna Zakh']);
  for (const [region, faction] of [['Curse', 'angel'], ['Venal', 'guristas'], ['Delve', 'blood'], ['Stain', 'sansha'], ['Fountain', 'serpentis'], ['Oasa', 'drones'],
    ['Heimatar', 'angel'], ['The Forge', 'guristas'], ['Aridia', 'blood'], ['Domain', 'sansha'], ['Essence', 'serpentis']])
    assert.equal(settings.ratOf(id(region)).c, faction, region);
});

test('only known factions are kept from storage', () => {
  assert.deepEqual([...settings.ratPicks([500010, 1, '500011', 500010, 500025])], [500010, 500025]);
  assert.deepEqual([...settings.ratPicks('x')], []);
});
