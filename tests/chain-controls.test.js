// app/chain.js: the side panel shows the chain controls as a list of keys and what they do, in every language
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const chain = require('../app/chain.js');
const T = require('../app/i18n.js');
const { read } = require('./helpers.js');

const LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
const tIn = (i) => (k) => { assert.ok(Array.isArray(T[k]), 'missing text ' + k); return T[k][i]; };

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
  assert.ok(has('Shift+빈 곳 끌기', '여러 항성계 한꺼번에 고르기'));
  assert.ok(has('빈 곳 우클릭', '그 자리에 항성계 추가'));
  assert.ok(has('Delete', '고른 것 삭제 (고정한 곳은 남음)'));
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
