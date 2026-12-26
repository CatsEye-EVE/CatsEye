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
  assert.match(js, /BM_STATION = '#f2c14e'/);
  assert.match(js, /\.filter\(function \(x\) \{ return x\.i != null && !x\.it\.y; \}\)/);
  assert.match(js, /bm\.items\[stId\] = \{ c: sys && !sys\.y \? sys\.c : BM_STATION, n: '', t: Date\.now\(\), d: 0, y: \+sysId \};/);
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

test('bookmarks offer seventeen colours, each a distinct hex value (owner, 4.7.2)', () => {
  const m = /var BM_PALETTE = \[([^\]]+)\]/.exec(js);
  assert.ok(m);
  const list = [...m[1].matchAll(/'(#[0-9a-f]{6})'/g)].map((x) => x[1]);
  assert.strictEqual(list.length, 17);
  assert.strictEqual(new Set(list).size, list.length);
  // the ten earlier colours stay, so bookmarks saved with them still show as picked
  for (const c of ['#ff6b6b', '#ff9f43', '#f2c14e', '#9fd65a', '#3ecf8e', '#22d3ee', '#4aa8ff', '#9a86ff', '#f472b6', '#e4e8f5']) assert.ok(list.includes(c), c);
});

test('the via tag lines up with start and goal: the stop row style stays inside the stop list (owner, 4.7.2)', () => {
  const css = read('app/map.css');
  assert.ok(!/(^|\n)\.stop \{/.test(css), 'a bare .stop rule also reaches <span class="end-tag stop">');
  assert.match(css, /\.stop-list > \.stop \{ display: flex;/);
  assert.match(html, /<span class="end-tag stop" data-t="tag\.stop">/);
});

test('Thera and Turnur connections say the hole letter before the ship size (owner, 4.7.2)', () => {
  assert.match(js, /var SIZE_TAG = \['S', 'M', 'L', 'XL', 'XL'\];/);
  assert.match(js, /function holeSize\(n\) \{ return \(SIZE_TAG\[n\] \|\| 'M'\) \+ ' ' \+ t\('upTo', sizeName\(n\)\); \}/);
  // every hole size on screen goes through the letter: the list, the map tooltip, the system card and the route rows
  assert.strictEqual((js.match(/t\('upTo', sizeName\(/g) || []).length, 2, 'only holeSize and the lettered list row');
  assert.match(js, /<b class="wh-sz">' \+ \(SIZE_TAG\[w\.size\] \|\| 'M'\) \+ '<\/b> '/);
  assert.strictEqual((js.match(/holeSize\(/g) || []).length, 6);   // the function, the Nexum line, three route rows (one for the chain), the system card
  // the same S/M/L/XL as the wormhole reference's jump mass classes
  const R = require('../app/whref.js');
  assert.deepStrictEqual([5e6, 62e6, 375e6, 1e9, 2e9].map(R.sizeOf), ['S', 'M', 'L', 'XL', 'XL']);
});

test('routes can go around lowsec at the top insurgency corruption stage, where bubbles work (owner, 4.7.2)', () => {
  // stage 5 corruption in lowsec allows interdiction spheres, HIC bubbles and bombs (Havoc); highsec and nullsec are left alone
  assert.match(js, /function insBubble\(s\) \{ return !!\(s\.ins && s\.ins\.cs >= 5 && s\.ds > 0 && s\.ds < 0\.5\); \}/);
  assert.match(js, /if \(key === 'ins'\) return insBubble;/);
  assert.match(js, /\['low', 'null', 'ins'\]\.map\(function \(k\) \{/);
  // a new insurgency list rebuilds the avoided systems, and the route memo keys follow it
  assert.match(js, /insPrep\(\);\n\s+if \(state\.avoidArea\.concat\(areaLink\)\.indexOf\('ins'\) >= 0\) areaRebuild\(\);/);
  assert.match(js, /function avoidKey\(\) \{[^}]*\+ '\|' \+ areaGen; \}/);
  assert.match(js, /if \(next\.size !== areaIds\.size \|\| Array\.from\(next\)\.some\(function \(id\) \{ return !areaIds\.has\(id\); \}\)\) areaGen\+\+;/);
  // the system card and the insurgency list say it too
  assert.match(js, /insBubble\(s\) \? '<br><span class="ins-bubble">'/);
  assert.match(js, /insBubble\(S\[x\.i\]\) \? ' <span class="chip ins-bchip"/);
  for (const k of ['area.ins', 'area.insTip', 'area.insOff', 'ins.bubble', 'ins.bubbleShort']) assert.ok(T[k] && T[k].length === 7 && T[k].every(Boolean), k);
});
