// app/map.js: facilities and the zKillboard hour box in the system panel start folded (4.3.4)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const src = read('app/map.js');
const body = (name) => { const i = src.indexOf('function ' + name + '('); return src.slice(i, src.indexOf('\n  }\n', i)); };

test('a section is shut unless the viewer opened it', () => {
  const s = body('secShut');
  assert.match(s, /infoFold\[key\] !== false/);
  assert.match(body('toggleSec'), /infoFold\[key\] = !secShut\(key\)/);
  assert.match(body('secBox'), /secShut\(key\)/);
});

test('folded kill box asks nothing of zKillboard', () => {
  assert.match(body('renderZ'), /if \(secShut\('z'\)\) \{ box\.innerHTML = head; return; \}/);
});
