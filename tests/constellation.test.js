'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');
const source = read('app/map.js');

test('constellation rings follow selection, including index zero, and skip offscreen systems', () => {
  const arcs = [];
  const cons = [{ members: [1, 2, 3] }, { members: [4] }];
  const ctx = { save() {}, restore() {}, beginPath() {}, fill() {}, stroke() {}, arc(x) { arcs.push(x); } };
  const env = { cons, ctx, sx: x => x, sy: x => x, load: (_, fallback) => fallback };
  vm.runInNewContext(source.slice(source.indexOf('  var highlightConstellation ='), source.indexOf('  function draw() {')), env);
  function paint(sel) {
    arcs.length = 0;
    env.drawConstellation(sel, x => x !== 3, 4);
    return arcs.slice();
  }
  assert.deepEqual(paint({ c: 0 }), []);
  env.highlightConstellation = true;
  assert.deepEqual(paint({ c: 0 }), [1, 2]);
  assert.deepEqual(paint({ c: 1 }), [4]);
  assert.deepEqual(paint(null), []);
  env.highlightConstellation = false;
  assert.deepEqual(paint({ c: 1 }), []);
});

test('highlight stays behind gates, routes and intel', () => {
  const paint = source.slice(source.indexOf('  function paint()'));
  const layer = paint.indexOf('drawConstellation(sel, vis, rad)');
  assert.ok(layer >= 0);
  for (const later of ['// gates', '// routes:', 'campMark(']) assert.ok(paint.indexOf(later) > layer);
});
