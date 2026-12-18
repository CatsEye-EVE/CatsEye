// 4.3.3: Faction warfare and Sovereignty fights are one Conflicts card with four tabs; agents work from the layer alone
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const js = read('app/map.js'), html = read('map.html'), T = require('../app/i18n.js');

test('one Conflicts card with occupancy, insurgencies, incursions and sovereignty fights', () => {
  assert.ok(!html.includes('id="campCard"'), 'the old Sovereignty fights card is gone');
  assert.match(html, /id="fwCard" data-key="fw">\s*<summary><span class="card-title" data-t="card\.fw">Conflicts</);
  assert.match(js, /var CF_TABS = \['occ', 'ins', 'inc', 'sov'\];/);
  assert.match(js, /function cfTabs\(\) \{ return fwOn\(\) \? CF_TABS : \['inc', 'sov'\]; \}/);
  assert.match(js, /tab === 'inc' \? incPanel\(\) : tab === 'sov' \? sovPanel\(\)/);
  assert.match(js, /\['live', 'follow', 'intel', 'pvp', 'fw', 'agents', 'legend'\]/);
  assert.ok(!/UI_CARDS = \[[^\]]*'camp'/.test(js));
  assert.deepStrictEqual(T['card.fw'].slice(0, 2), ['분쟁 지역', 'Conflicts']);
  for (const k of ['card.fw', 'nav.fw', 'cf.sov', 'cf.sumSov', 'cf.sovMap']) assert.ok(T[k].length === 7 && T[k].every(Boolean), k);
});

test('saved picks carry over: the old card, its open state, and the occupancy / insurgency choice', () => {
  assert.match(js, /var toolWasCamp = load\('tool', ''\) === 'camp';/);
  assert.match(js, /String\(load\('tool', 'measure'\) \|\| ''\)\.replace\(\/\^camp\$\/, 'fw'\)/);
  assert.match(js, /state\.cfTab = CF_TABS\.indexOf\(cf\) >= 0 \? cf : toolWasCamp \? 'sov' : state\.fwView;/);
  assert.match(js, /if \('camp' in open && !\('fw' in open\)\) open\.fw = open\.camp;/);
  // the map's FW mode buttons still pick occupancy or insurgencies, and the card follows
  assert.match(js, /save\('fwView', state\.fwView\); setCfTab\(state\.fwView\); \}/);
  // the sov and incursion layers open their tab
  assert.match(js, /LAYER_TAB = \{ camp: 'sov', inc: 'inc' \}/);
});

test('"Fighting now" reads "Live fights"', () => {
  assert.deepStrictEqual(T['fw.fights'].slice(0, 2), ['실시간 교전', 'Live fights']);
});

test('the agent list folds and the Agents layer works without opening the card', () => {
  assert.match(js, /foldHtml\('af-list', /);
  assert.match(html, /data-layer="agents" id="agLayer" aria-pressed="false">/);
  assert.ok(!/LAYER_CARD = \{[^}]*agents/.test(js), 'turning the layer on does not jump to the card');
  assert.match(js, /if \(layer === 'agents'\) \{ if \(on && !afHits\.length\) afEnsure\(\);/);
  assert.match(js, /if \(state\.layers\.agents && !load\('agentFind', null\)\) state\.layers\.agents = false;/);
  assert.match(js, /if \(state\.layers\.agents\) setTimeout\(afEnsure, 2500\);/);
});

test('station bookmarks share the record with systems and stay out of system-only lists', () => {
  assert.match(js, /\.filter\(function \(x\) \{ return x\.i != null && !x\.it\.y; \}\)/);
  assert.match(js, /bm\.items\[stId\] = \{ c: sys && !sys\.y \? sys\.c : BM_PALETTE\[2\], n: '', t: Date\.now\(\), d: 0, y: \+sysId \};/);
  assert.match(js, /data-st-bm="' \+ x\[0\] \+ '" data-st-sys="' \+ s\.id \+ '"/);
  assert.match(js, /if \(sgo\) \{ var gi = \+sgo\.dataset\.bmGoal; setEnd\('goal', gi\);/);
  // same storage and sync record as before, so updates and older versions keep them
  assert.match(js, /save\('bm', \{ items: bm\.items, avoid:/);
  for (const k of ['bm.stAdd', 'bm.stOff', 'bm.stGoal', 'bm.stColor', 'bm.stSum', 'bm.stOf']) assert.ok(T[k] && T[k].length === 7 && T[k].every(Boolean), k);
});

test('the desktop app keeps its storage across updates: a fixed app name and the shared file: origin', () => {
  const main = read('desktop-map/main.js'), pkg = JSON.parse(read('desktop-map/package.json'));
  assert.strictEqual(pkg.productName, 'CatsEye');
  assert.strictEqual(pkg.build.productName, 'CatsEye');
  assert.ok(!/setPath\(\s*'userData'/.test(main), 'userData stays in the default per-app folder');
  assert.match(main, /win\.loadFile\(path\.join\(WEB, 'map\.html'\)\)/);
});
