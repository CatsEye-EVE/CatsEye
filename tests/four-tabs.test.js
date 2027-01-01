// The tabs Map, Market, Industry and Tools (5.11.0): which screen belongs to which tab, and that none is left out of the menus.
// The real page is walked through in tests/four-tabs-browser.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const T = require('../app/i18n.js');

const html = read('map.html'), js = read('app/map.js'), util = read('app/util.js'), mkt = read('app/mktview.js');
const run = (src, name) => new Function('var ' + src + '; return ' + name + ';')();
const PAGES = run(/PAGES = \[[^\]]+\]/.exec(util)[0], 'PAGES'), WH = require('../app/whref.js').TABS;
const RAIL = run(/RAIL = \{[\s\S]*?\n  \}/.exec(util)[0], 'RAIL');
const entries = (tab) => RAIL[tab].flatMap((g) => [...g[1]]);

test('four tabs, and a switch between New Eden and the wormhole chain', () => {
  assert.deepEqual([...html.matchAll(/class="view-tab" data-view="(\w+)"/g)].map((m) => m[1]), ['map', 'mkt', 'ind', 'util']);
  const sw = /<div class="map-sw" id="mapSw"[\s\S]*?<\/div>/.exec(html)[0];
  assert.deepEqual([...sw.matchAll(/data-sub="(\w+)"/g)].map((m) => m[1]), ['map', 'chain']);
  assert.deepEqual(['sw.map', 'sw.chain'].map((k) => T[k].slice(0, 2)), [['New Eden', 'New Eden'], ['Wormhole', 'Wormhole']]);
  assert.deepEqual(['view.map', 'view.mkt', 'view.ind', 'view.util'].map((k) => T[k][0]), ['지도', '마켓', '산업', '도구']);
  assert.deepEqual(['view.map', 'view.mkt', 'view.ind', 'view.util'].map((k) => T[k][1]), ['Map', 'Market', 'Industry', 'Tools']);
});

test('every tool page is in a menu, under the tab it belongs to', () => {
  assert.deepEqual(entries('ind'), ['#prod', '#react', 'pi', 're', 'ore', '=min', '=ice', '=moon', '=fuel', '=gas', '=pi']);
  assert.deepEqual(entries('util'), ['opi', 'dscan', 'pvp', 'act', 'lp', 'sale', 'gank', 'haul', 'abyss', 'wh', '^preview', '^guide', 'field', 'priv', 'lic', '^about']);
  // what to look up stands apart from the help and the legal pages (owner, 2026-12-31), in the menu and on the first page alike
  const group = (h) => RAIL.util.find((g) => g[0] === h)[1], HOME = run(/HOME = \[[^\n]+\]\];/.exec(util)[0].slice(0, -1), 'HOME');
  assert.deepEqual([...group('util.home.know')], ['abyss', 'wh']);
  assert.deepEqual([...group('util.home.info')], ['^guide', 'field', 'priv', 'lic', '^about']);
  for (const k of ['know', 'prog', 'info']) assert.deepEqual([...HOME.find((g) => g[0] === k)[1]], [...group('util.home.' + k)], k);
  const menus = [...entries('ind'), ...entries('util')];
  assert.deepEqual([...PAGES].filter((p) => !menus.includes(p)), [], 'a page without a way in');
  // what 5.10.0 had in its utility menu, and the appraisal, which moved to the market
  for (const p of ['dscan', 'opi', 'gank', 'pvp', 'wh', 'pi', 'haul', 'act', 'field']) assert.ok(menus.includes(p), p);
  assert.match(mkt, /nb\('ap', /);
  const tabOf = new Function('RAIL', 'page', /function tabOf\(p\) \{[\s\S]*?\n  \}/.exec(util)[0] + '; return tabOf;')(RAIL, '');
  assert.deepEqual(['pi', 're', 'ore'].map(tabOf), ['ind', 'ind', 'ind']);
  assert.deepEqual(['opi', 'dscan', 'pvp', 'act', 'lp', 'sale', 'gank', 'haul', 'field', 'abyss', 'wh', 'priv', 'lic', '', undefined].map(tabOf), Array(15).fill('util'));
});

test('the price lists of the industry menu are boards of the market', () => {
  const keys = entries('ind').filter((k) => k[0] === '=').map((k) => k.slice(1));
  const list = /var PRICES = \/\^b:q:\(([\w|]+)\)\$\//.exec(js)[1].split('|');
  assert.deepEqual(list, keys);
  for (const k of keys) assert.match(mkt, new RegExp("key: '" + k + "'"), k);
});

test('links written before 5.11.0 are all still read', () => {
  const pages = /utility = \/\^#utab-\(([\w|]+)\)\(\?:-\(([\w|]+)\)\)\?\$\//.exec(js);
  for (const p of ['dscan', 'opi', 'ap', 'gank', 'haul', 'pi', 'pvp', 'act', 'field', 'abyss', 'wh', 'lp', 'priv', 'lic']) assert.ok(pages[1].split('|').includes(p), p);
  assert.deepEqual(pages[2].split('|').sort(), [...WH].sort());
  assert.match(js, /\/\^#\(util\|ind\)\$\//);
  assert.match(js, /hash === '#chain'/);
  assert.match(js, /hash === '#mkt'/);
  assert.match(util, /if \(p==='intel'\) p='dscan';/);
  assert.match(util, /if \(p==='whhome'\) p='wh';/);
});

test('market groups follow one order in every language, set by group id', () => {
  const FIRST = run(/FIRST = \[[^\]]+\]/.exec(mkt)[0], 'FIRST');
  const ctx = { window: {} }; new Function('window', read('data/items.js'))(ctx.window);
  const I = Object.values(ctx.window).find((x) => x && x.g);
  const tops = I.g.filter((g) => g[1] < 0).map((g) => g[0]);
  assert.deepEqual([...FIRST].sort((a, b) => a - b), tops.sort((a, b) => a - b), 'a top group is missing from the order, or gone from the game');
});

test('the words of the new menus are in all seven languages', () => {
  const keys = Object.keys(T).filter((k) => /^(ind|sw|help)\./.test(k)).concat('view.ind', 'mkt.cats', 'util.home.who', 'util.home.know', 'util.home.info', 'util.home.wh', 'util.home.prog', 'util.home.preview', 'util.preview');
  assert.ok(keys.length > 20);
  for (const k of keys) assert.ok(T[k].length === 7 && T[k].every((v) => typeof v === 'string' && v.trim()), k);
});
