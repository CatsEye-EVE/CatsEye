// app/i18n.js: every key has all 7 languages (ko, en, ru, ja, de, es, fr), none blank, same {0} placeholders
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const T = require('../app/i18n.js');

test('every text has 7 languages, none blank', () => {
  const bad = [];
  for (const [k, v] of Object.entries(T)) {
    if (!Array.isArray(v)) continue;
    if (v.length !== 7) { bad.push(k + ': ' + v.length + ' languages'); continue; }
    v.forEach((s, i) => { if (s === '' || s == null) bad.push(k + '[' + i + '] blank'); });
  }
  assert.deepStrictEqual(bad, []);
});

test('placeholders match across languages', () => {
  const ph = (s) => (String(s).match(/\{\d\}/g) || []).sort().join();
  const bad = [];
  for (const [k, v] of Object.entries(T)) {
    if (!Array.isArray(v)) continue;
    const want = ph(v[1]);   // English
    v.forEach((s, i) => { if (typeof s === 'string' && ph(s) !== want) bad.push(k + '[' + i + '] ' + ph(s) + ' vs ' + want); });
  }
  assert.deepStrictEqual(bad, []);
});
