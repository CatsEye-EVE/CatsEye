// app/risk-trend.js: a region's last hour against the hours seen before, and silence while there is too little to go by
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../app/risk-trend.js');
const { read } = require('./helpers');

const NOW = Date.UTC(2026, 11, 22, 12), H = 3600000;
const past = (list) => list.reduce((hist, n, k) => { const at = NOW - (list.length - k) * H; return T.add(hist, at, { 7: n }, at); }, []);

test('a clear rise, a clear fall, and the usual ups and downs', () => {
  const h = past([10, 12, 8, 10]);
  assert.deepEqual(T.of(h, 7, NOW, 30, NOW), { n: 30, base: 10, seen: 4, dir: 'up' });
  assert.equal(T.of(h, 7, NOW, 13, NOW).dir, 'same');
  assert.equal(T.of(past([40, 44, 36]), 7, NOW, 10, NOW).dir, 'down');
  assert.equal(T.of(past([1, 0, 2]), 7, NOW, 4, NOW).dir, 'same', 'a few ships are chance');
  assert.equal(T.of(past([0, 0, 0]), 7, NOW, 9, NOW).dir, 'up');
  assert.equal(T.of(h, 8, NOW, 0, NOW).dir, 'same', 'a region with no losses at all');
});

test('too few hours or an old last hour say nothing about a change', () => {
  const two = T.of(past([1, 1]), 7, NOW, 90, NOW);
  assert.deepEqual([two.dir, two.seen], ['few', 2]);
  assert.equal(T.of(past([10, 10, 10]), 7, NOW, 90, NOW + 3 * H).dir, 'old');
  assert.equal(T.of(past([10, 10, 10]), 7, 0, 90, NOW).dir, 'old');
});

test('the same hour counts once, a day is kept, and damaged or future entries are dropped', () => {
  let h = T.add([], NOW, { 7: 5, 8: 0 }, NOW);
  assert.deepEqual(h, [{ at: NOW, r: { 7: 5 } }]);
  h = T.add(h, NOW + 10 * 60000, { 7: 6 }, NOW + 10 * 60000);
  assert.equal(h.length, 1, 'ten minutes later is mostly the same hour');
  assert.equal(T.of(h, 7, NOW + 10 * 60000, 6, NOW + 10 * 60000).seen, 0, 'and is not compared with itself');
  const long = past(Array(40).fill(3));
  assert.ok(long.length <= 24 && long[0].at >= NOW - 26 * H);
  assert.deepEqual(T.add('junk', NOW, {}, NOW).length, 1);
  assert.equal(T.add([{ at: NOW + 5 * H, r: {} }, null, { at: NOW - H }], NOW, {}, NOW).length, 1);
  assert.equal(T.add([], NOW - 30 * H, { 7: 1 }, NOW).length, 0);
});

test('the map records only data it has just read', () => {
  const src = read('app/map.js');
  assert.match(src, /if \(refreshed\) regNote\(\);/);
});
