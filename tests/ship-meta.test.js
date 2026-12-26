// The game's corner mark (Tech II, faction, ...) on ship icons across the app, from data/ships.js "m".
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const src = read('data/ships.js');
global.window = global.window || {};
new Function('window', src)(global.window);
const D = global.window.WC_SHIPS;
const U = require('../app/util.js');
const nameOf = (n) => D.t.filter((r) => r[3] === n)[0][0];

test('ships.js says which ships carry a mark, and look-alike hulls come apart', () => {
  assert.ok(D.m && D.m['2'] && D.m['4'] && D.m['14']);
  assert.strictEqual(U.metaOf(nameOf('Drake')), 0);
  assert.strictEqual(U.metaOf(nameOf('Drake Navy Issue')), 4);
  assert.strictEqual(U.metaOf(nameOf('Nighthawk')), 2);
  assert.strictEqual(U.metaOf(nameOf('Tengu')), 14);
});

test('the mark goes over the icon only when there is one; big icons show II / III', () => {
  const img = '<img src="x">';
  assert.strictEqual(U.metaWrap(img, nameOf('Drake'), 32), img);
  assert.match(U.metaWrap(img, nameOf('Nighthawk'), 40), /^<span class="mt-w"><img src="x"><i class="mt mt-t2" data-g="II"/);
  assert.match(U.metaWrap(img, nameOf('Drake Navy Issue'), 16, 'gk'), /^<span class="mt-w gk"><img src="x"><i class="mt mt-navy"><\/i><\/span>$/);
  assert.strictEqual(U.brkOf(nameOf('Drake')), 'battlecruiser');
});

test('every place that shows a ship icon puts the mark on it', () => {
  assert.match(read('app/map.js'), /window\.WCUtil\.metaWrap\(im, id, 16, 'gk'\)/);
  assert.ok(!/\(k\.ship \? '<img class="gk-ship"/.test(read('app/map.js')));
  assert.match(read('app/gank.js'), /'<div class="gk-head">' \+ shipPic\(p\.ship\)/);
  assert.match(read('app/chain.js'), /root\.WCUtil\.metaWrap\(im, id, 22\)/);
  assert.match(read('app/mktview.js'), /!r\[3\] && window\.WCUtil && window\.WCUtil\.metaWrap/);
  assert.match(read('app/map.js'), /brk: U\.brkOf \|\| null, metaOf: U\.metaOf \|\| null, metaTag: U\.metaTag \|\| null/);
  assert.match(read('tools/build_map.py'), /META_TAGS = \(2, 3, 4, 5, 6, 14, 15\)/);
  const css = read('app/map.css');
  assert.doesNotMatch(css, /\.mt-(?:t2|t3|off|dead|abyssal)\s*[,{]/);
  // navy and faction: the game's green corner with the white ring at the top left, no letter
  const navy = /\.mt-fac, \.mt-navy \{([^\n]*)\}/.exec(css)[1];
  assert.match(navy, /M0 0H32L0 32z' fill='%2313500e'/);
  assert.match(navy, /circle [^>]*stroke='%23fff'/);
  assert.doesNotMatch(navy, /left:|right:/);
  assert.doesNotMatch(css, /\.mt-navy[^{]*::after/);
  assert.doesNotMatch(read('app/pvpreport.js'), /txt\('N'/);
  // the shared picture and the kill card of the replay draw it for the same hulls
  assert.match(read('app/pvpreport.js'), /a\.metaOf && a\.metaOf\(t\.ship\) === 4/);
  assert.match(read('app/pvp3d.js'), /a\.metaOf && a\.metaOf\(k\.ship\) === 4/);
});

test('the chain tab has no Alpha badge any more', () => {
  assert.ok(!/data-t="ch\.alpha"/.test(read('map.html')));
  assert.ok(!/ch-alpha/.test(read('app/chain.js')));
});
test('Navy is a display distinction within SDE faction metaGroup 4', () => {
  for (const id of [33155, 33157, 17619, 17703, 17841, 17812, 73787]) {
    assert.equal(U.metaOf(id), 4);
    assert.ok(U.isNavy(id));
    assert.match(U.metaTag(id, 40), /mt-navy"(?! data-g)/);
  }
  for (const id of [17715, 17738, 11936, 33468, 42124]) {   // 42124 Vehement
    assert.equal(U.metaOf(id), 4);
    assert.ok(!U.isNavy(id));
    assert.match(U.metaTag(id, 40), /mt-fac/);
  }
  assert.match(read('app/map.css'), /\.rp-ship > \.mt \{ z-index: 1/);
  assert.equal(U.isNavy(0), false);
});

test('official item icon grades stay distinct, including mutated drones', () => {
  for (const [id,key] of [[14484,'off'],[47408,'abyssal'],[60479,'abyssal'],[17715,'fac'],[33155,'navy'],[22470,'t2'],[11567,'t1'],[19722,'']]) {
    assert.equal(U.gradeName(id),key);
    assert.doesNotMatch(U.metaTag(id,40), /background|clip-path/);
  }
});
