// app/chain.js: the side panel shows the chain controls as a list of keys and what they do, in every language
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const chain = require('../app/chain.js');
const T = require('../app/i18n.js');
const { read } = require('./helpers.js');

const LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
const tIn = (i) => (k, ...a) => { assert.ok(Array.isArray(T[k]), 'missing text ' + k); return T[k][i].replace(/\{(\d)\}/g, (m, n) => a[n]); };

test('every row has its keys and text in all seven languages', () => {
  LANGS.forEach((lang, i) => {
    ['mouse', 'touch', 'multi', 'multiTouch'].forEach((kind) => {
      const rows = chain.ctlRows(kind, false, tIn(i));
      assert.ok(rows.length > 0, kind + ' has rows');
      rows.forEach((r) => {
        assert.ok(r.keys.length && r.keys.every((k) => k && !/^ch\./.test(k)), lang + ' ' + kind + ' keys: ' + r.keys);
        assert.ok(r.what && !/^ch\./.test(r.what), lang + ' ' + kind + ' text');
      });
    });
  });
});

test('the mouse list teaches Shift-drag, right-click to add, Delete and undo', () => {
  const rows = chain.ctlRows('mouse', false, tIn(0));
  const has = (keys, what) => rows.some((r) => r.keys.join('+') === keys && r.what === what);
  assert.ok(has('Shift+빈 곳 끌기', '여러 개 고르기'));
  assert.ok(has('빈 곳 우클릭', '항성계 추가·삭제'));
  assert.ok(has('Delete', '고른 것 삭제'));
  assert.ok(has('Ctrl+Z', '되돌리기'));
});

test('on a Mac the shortcuts say Cmd, but zooming stays Ctrl with the wheel', () => {
  const rows = chain.ctlRows('mouse', true, tIn(1));
  assert.ok(rows.some((r) => r.keys.join('+') === '⌘ Cmd+Z'));
  assert.ok(rows.some((r) => r.keys.join('+') === 'Ctrl+Wheel'));
  assert.ok(!rows.some((r) => r.keys.join('+') === 'Ctrl+Z'));
});

test('German, Spanish and French use their own key names', () => {
  const keys = (i) => chain.ctlRows('mouse', false, tIn(i)).map((r) => r.keys.join('+'));
  assert.ok(keys(4).includes('Umschalt+Leere Fläche ziehen') && keys(4).includes('Strg+Z') && keys(4).includes('Entf'));
  assert.ok(keys(5).includes('Supr'));
  assert.ok(keys(6).includes('Maj+Glisser le vide'));
});

test('the side panel uses the controls card instead of the long paragraphs', () => {
  const src = read('app/chain.js');
  assert.match(src, /ctlHtml\('mouse', true\)/);
  assert.match(src, /ctlHtml\('multi', false\)/);
  assert.doesNotMatch(src, /'ch\.pickHelp'|'ch\.pick'\)/);
  assert.ok(!('ch.pick' in T) && !('ch.pickHelp' in T));
  assert.match(read('app/map.css'), /\.ch-ctl \{/);
});

test('the empty-board menu offers "Delete N" for the picked systems, counting only unlocked ones', () => {
  const ko = tIn(0);
  const sys = (s, lk) => ({ s, lk: lk ? 1 : 0 });
  assert.deepStrictEqual(chain.boardItems([], false, ko), [], 'nothing picked: only the add box');
  const seven = [1, 2, 3, 4, 5, 6, 7].map((s) => sys(s));
  assert.deepStrictEqual(chain.boardItems(seven, true, ko), [0, ['delpick', '7곳 삭제'], ['unpick', '선택 풀기']]);
  assert.deepStrictEqual(chain.boardItems([sys(1), sys(2), sys(3), sys(4, true)], true, ko)[1], ['delpick', '3곳 삭제']);
  assert.deepStrictEqual(chain.boardItems([sys(9)], false, ko), [0, ['delpick', '1곳 삭제']], 'one system selected');
  assert.deepStrictEqual(chain.boardItems([sys(1, true), sys(2, true)], true, ko), [0, ['unpick', '선택 풀기']], 'all locked: no delete');
  assert.deepStrictEqual(chain.boardItems(seven, true, tIn(1))[1], ['delpick', 'Delete 7']);
  // with the whole chain's count: "Select all" first while not every system is picked
  assert.deepStrictEqual(chain.boardItems([], false, ko, 12), [0, ['pickall', '전체 선택 (12)']], 'nothing picked: select all');
  assert.deepStrictEqual(chain.boardItems(seven, true, ko, 12).slice(0, 3), [0, ['pickall', '전체 선택 (12)'], ['delpick', '7곳 삭제']]);
  assert.deepStrictEqual(chain.boardItems(seven, true, ko, 7), [0, ['delpick', '7곳 삭제'], ['unpick', '선택 풀기']], 'all picked: no select all');
  assert.deepStrictEqual(chain.boardItems([], false, ko, 1), [], 'one system: nothing to pick together');
  assert.deepStrictEqual(chain.boardItems([], false, tIn(1), 3)[1], ['pickall', 'Select all (3)']);
  const src = read('app/chain.js');
  assert.match(src, /items = boardItems\(picked\(\)\.map\(node\)\.filter\(Boolean\), multi\.length > 1, t, ch\.n\.length\)/);
  assert.match(src, /if \(a === 'pickall'\) \{ pickMany\(ch\.n\.map\(function \(o\) \{ return o\.s; \}\)\); return; \}/);
  assert.match(src, /if \(a === 'delpick'\) \{ removeMany\(picked\(\)\); return; \}/);
});

test('undo keeps several steps, saved with the chain so a reload keeps them', () => {
  const at = 1e12, step = (i, size) => ({ t: at - (20 - i) * 1000, w: 'step ' + i, s: JSON.stringify({ n: [{ s: i }], pad: 'x'.repeat(size || 0) }) });
  const many = Array.from({ length: 15 }, (_, i) => step(i));
  const kept = chain.trimUndos(many, at);
  assert.strictEqual(kept.length, chain.UNDO_MAX, 'only the newest steps');
  assert.strictEqual(kept[kept.length - 1].w, 'step 14', 'newest last');
  assert.strictEqual(kept[0].w, 'step ' + (15 - chain.UNDO_MAX));
  // too old, broken, or from the future: dropped
  const old = { t: at - chain.UNDO_AGE - 1, w: 'old', s: '{}' };
  assert.deepStrictEqual(chain.trimUndos([old, null, { t: at, w: 'x' }, { t: at + 3600e3, w: 'f', s: '{}' }, step(1)], at).map((u) => u.w), ['step 1']);
  assert.deepStrictEqual(chain.trimUndos('junk', at), []);
  // a very large step keeps only itself, so the last removal can always be undone
  const big = chain.trimUndos([step(1), step(2, chain.UNDO_CHARS)], at);
  assert.deepStrictEqual(big.map((u) => u.w), ['step 2']);
  const src = read('app/chain.js');
  assert.match(src, /api\.save\('chainUndo', undos\)/);
  assert.match(src, /undos = trimUndos\(api\.load\('chainUndo', \[\]\), now\(\)\)/);
  assert.doesNotMatch(src, /undoSnap/);
  ['ch.delWhat', 'ch.undoneWhat', 'ch.undoLeft'].forEach((k) => assert.ok(Array.isArray(T[k]) && T[k].length === 7, k));
});

test('drag skips the same grid cell and updates only moving paths and labels once per frame', () => {
  const frames = [], writes = [], n = [0, 300, 600, 900].map((x, i) => ({ s: i + 1, x, y: 0 }));
  const l = [1, 2, 3].map(a => ({ a, b: a + 1, id: 'L' + a, w: 'A123' }));
  const board = { classList: { remove() {} }, querySelector: () => ({ style: {} }),
    querySelectorAll: cls => l.map(link => ({ dataset: { l: link.id }, classList: { contains: k => cls === '.' + k },
      set outerHTML(html) { writes.push(html); } })) };
  const env = { ch: { n, l }, $: () => board, clearTimeout, requestAnimationFrame: f => frames.push(f),
    drag: { id: 1, sx: 0, sy: 0, group: n.slice(0, 2).map(o => ({ s: o.s, x0: o.x, y0: o.y })) },
    node: s => n[s - 1], pts: {}, box: null, pinch: null, press: 0, zoom: 1, GRID: 24, snap: x => Math.round(x / 24) * 24,
    portrait: () => false, NODE_W: chain.NODE_W, NODE_H: chain.NODE_H, esc: x => x, sel: null,
    redrawLinks: () => assert.fail('full redraw during drag'), store() {}, render() { env.dropped = env.linksHtml(); } };
  const src = read('app/chain.js');
  const part = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
  require('node:vm').runInNewContext(part('  function linkParts(', '  function render()') +
    (src.includes('  function dragLinks(') ? part('  function dragLinks(', '  function redrawLinks(') : '') + part('  function onMove(', '  function applyZoom('), env);
  const move = (clientX, altKey) => env.onMove({ clientX, clientY: 0, altKey });
  move(8);
  assert.equal(frames.length, 0);
  move(16); move(31, true);
  assert.equal(frames.length, 1);
  frames.shift()();
  assert.deepEqual(n.map(o => o.x), [32, 332, 600, 900]);
  assert.equal(writes.length, 4);
  const full = env.linksHtml();
  for (const html of writes) {
    assert.doesNotMatch(html, /L3"/);
    assert.ok(full.svg.includes(html) || full.labs.includes(html));
  }
  move(48);
  env.onUp({ type: 'pointerup' });
  frames.shift()();
  assert.equal(writes.length, 4);
  assert.deepEqual(env.dropped, env.linksHtml());
});
