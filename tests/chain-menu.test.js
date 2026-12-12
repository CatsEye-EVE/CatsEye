// app/chain.js: right-click on the empty chain board opens "Add a system here"; a right-button drag still pans the board
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const chain = require('../app/chain.js');
const T = require('../app/i18n.js');
const { read } = require('./helpers.js');

test('a right click that did not move opens the menu, in both browser event orders', () => {
  const now = 10000;
  // macOS and Linux: contextmenu comes while the button is still down, so the menu waits for the button to come up
  assert.strictEqual(chain.boardCtx({ right: true, moved: false }, null, now), 'defer');
  // Windows: contextmenu comes after the button came up without moving
  assert.strictEqual(chain.boardCtx(null, { t: now - 20, moved: false }, now), 'open');
  // the menu key on the keyboard, no button at all
  assert.strictEqual(chain.boardCtx(null, null, now), 'open');
});

test('a right-button drag pans and opens no menu', () => {
  const now = 10000;
  // Windows: the drag ended just before contextmenu arrived
  assert.strictEqual(chain.boardCtx(null, { t: now - 20, moved: true }, now), 'skip');
  // a finger panning (long press on a phone): no menu on the empty board, as before
  assert.strictEqual(chain.boardCtx({ right: false, moved: false }, null, now), 'skip');
  // an old drag does not swallow a later menu-key press
  assert.strictEqual(chain.boardCtx(null, { t: now - 5000, moved: true }, now), 'open');
});

test('a system added there sits on the clicked spot, on the grid, without covering another', () => {
  const G = chain.GRID;
  const p = chain.spotAt(500, 300, []);
  assert.strictEqual(p.x % G, 0);
  assert.strictEqual(p.y % G, 0);
  assert.ok(Math.abs(p.x + chain.NODE_W / 2 - 500) <= G, 'centred on the click across');
  assert.ok(Math.abs(p.y + chain.NODE_H / 2 - 300) <= G, 'centred on the click down');
  const q = chain.spotAt(500, 300, [{ x: p.x, y: p.y }]);
  assert.strictEqual(q.x, p.x);
  assert.ok(q.y >= p.y + chain.NODE_H, 'moved below the system already there');
  const z = chain.spotAt(0, 0, []);
  assert.ok(z.x >= 0 && z.y >= 0, 'never off the board');
});

test('the board menu is wired up and its text exists in every language', () => {
  const src = read('app/chain.js');
  assert.match(src, /k === 'b'/, 'openMenu has the empty-board menu');
  assert.match(src, /boardCtx\(pan, lastRight/, 'contextmenu decides with boardCtx');
  assert.match(src, /right: e\.button === 2/, 'a right-button pan is marked');
  assert.ok(Array.isArray(T['ch.addHere']) && T['ch.addHere'].length === 7);
});

test('a left drag on the empty board pans; Shift picks in a box', () => {
  const src = read('app/chain.js');
  assert.match(src, /if \(e\.shiftKey \|\| e\.ctrlKey \|\| e\.metaKey\) startBox\(e\.clientX, e\.clientY, e\.ctrlKey \|\| e\.metaKey\);\s*else pan = /);
  assert.doesNotMatch(read('app/i18n.js'), /오른쪽 버튼이나 Space를 누른 채 끌어 움직입니다/);
});

test('the board leaves room to the right and below, and zooming out keeps names readable', () => {
  assert.ok(chain.ROOM_X >= 1600 && chain.ROOM_Y >= 1000);
  assert.ok(chain.LOD2 < chain.LOD1 && chain.LOD1 < 1);
  assert.ok(0.7 < chain.LOD1, 'at 70 % the second line already shrinks to its marks');
  const css = read('app/map.css');
  // a name is at least 12 screen pixels down to 50 % zoom: 12px / zoom in the box, up to 24px
  assert.match(css, /\.ch-n-name \{ font-size: clamp\(calc\(13px \* var\(--fz\)\), calc\(12px \* var\(--fz\) \/ var\(--chz, 1\)\), calc\(24px \* var\(--fz\)\)\); \}/);
  assert.match(css, /\.ch-board\.lod2 \.ch-n-sub \{ display: none; \}|\.ch-board\.lod2 \.ch-n-sub/);
});
