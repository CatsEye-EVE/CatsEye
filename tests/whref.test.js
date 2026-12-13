// app/whref.js: the wormhole reference page (effects, connections by class, wormhole types, distance after a jump)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const R = require('../app/whref.js');

global.window = global.window || {};
require('../data/wh.js');
const W = window.WC_WH;
const M = R.model(W);

test('size class from jump mass', () => {
  assert.strictEqual(R.sizeOf(5e6), 'S');
  assert.strictEqual(R.sizeOf(62e6), 'M');
  assert.strictEqual(R.sizeOf(375e6), 'L');
  assert.strictEqual(R.sizeOf(410e6), 'L');
  assert.strictEqual(R.sizeOf(1e9), 'XL');
  assert.strictEqual(R.sizeOf(2e9), 'XL');
});

test('distance to jump range matches CCP\'s example for a heavily used hole', () => {
  // CCP Fozzie's dev blog: base 13.5 km -> 3.5 to 13.5 km, 10.1 -> 0.1 to 10.1, 5.5 -> 0 to 5.5
  assert.deepStrictEqual(R.toRange(13.5, 5), [3.5, 13.5]);
  assert.deepStrictEqual(R.toRange(13.8, 5), [3.8, 13.8]);
  assert.deepStrictEqual(R.toRange(10.1, 5), [0.1, 10.1]);
  assert.deepStrictEqual(R.toRange(5.5, 5), [0, 5.5]);
  assert.deepStrictEqual(R.toRange(13.5, 2), [6.5, 10.5]);
  assert.deepStrictEqual(R.toRange(1, 2), [0, 0]);   // never closer than 2.5 km, still inside jump range
});

test('every wormhole type in the data is listed once, K162 left out', () => {
  const codes = M.types.map((o) => o.code);
  assert.strictEqual(new Set(codes).size, codes.length);
  assert.ok(!codes.includes('K162'));
  assert.ok(codes.length >= 95);
  for (const c of Object.keys(R.SRC)) assert.ok(M.byCode[c], c + ' in SRC but not in data/wh.js');
});

test('well known connections land in the right cells', () => {
  const cell = (f, t) => (M.cells[f] || {})[t] || [];
  assert.ok(cell(7, 5).includes('M555'));    // highsec -> C5
  assert.ok(cell(8, 5).includes('N432'));    // lowsec -> C5
  assert.ok(cell(9, 5).includes('N432'));
  assert.ok(cell(5, 5).includes('H296'));    // C5 -> C5
  assert.ok(cell(1, 7).includes('N110'));    // C1 -> highsec
  assert.ok(cell(4, 4).includes('X877'));
  assert.ok(cell(12, 7).includes('Q063'));   // Thera -> highsec
  assert.ok(cell(13, 9).includes('Q003'));   // C13 static to null
  assert.ok(cell(7, 14).length === 0);
  assert.ok(cell(0, 14).includes('S877'));   // Drifter holes: origin unknown
  for (const k of [7, 8, 9]) assert.ok(cell(k, 1).includes('Z971'));
});

test('statics and origins', () => {
  assert.ok(M.statics[5].H296);
  assert.ok(!M.statics[5].Z971);
  assert.strictEqual(M.byCode.H296.stat, true);
  assert.strictEqual(M.byCode.Z971.stat, false);
  assert.deepStrictEqual(M.byCode.Z971.from, [7, 8, 9]);
  assert.strictEqual(M.byCode.H296.size, 'XL');
  assert.strictEqual(M.byCode.A009.life, 4.5);
  assert.strictEqual(M.drifters.length, 5);
});

test('effects: six effects, C13 and Drifter columns where they exist', () => {
  const F = R.effects(W);
  assert.strictEqual(F.length, 6);
  F.forEach((f) => assert.ok(f.rows.length >= 3));
  const wolf = F.find((f) => f.id === 30669);
  assert.deepStrictEqual(wolf.extra.map((x) => x[0]), [13, 18]);
  assert.deepStrictEqual(wolf.extra[0], [13, 6]);
  assert.deepStrictEqual(wolf.extra[1], [18, 2]);
  const black = F.find((f) => f.id === 30575);
  assert.deepStrictEqual(black.extra, []);
  F.forEach((f) => f.rows.forEach((r) => assert.strictEqual(r[1].length, 6)));
  // magnetar damage rises with the class: +30% in C1 to +100% in C6 (a value every wormholer knows)
  const mag = F.find((f) => f.id === 30574);
  assert.ok(mag.rows.some((r) => r[1][0] === 30 && r[1][5] === 100));
});

test('search: code, class name in any language, prefix', () => {
  const names = (c) => ({ 5: ['C5'], 7: ['H', 'Highsec', '하이섹'], 8: ['L', 'Lowsec'], 9: ['0.0', 'Nullsec'], 1: ['C1'], 13: ['C13'] })[c] || [];
  const find = (q) => M.types.filter((o) => R.matches(o, q, names)).map((o) => o.code);
  assert.deepStrictEqual(find('H296'), ['H296']);
  assert.ok(find('하이섹').includes('M555'));
  assert.ok(find('high').includes('B041'));
  assert.ok(!find('C1').includes('C140'));   // a class name finds by class, not by code
  assert.ok(find('C1').includes('Z971'));
  assert.ok(find('C1').includes('C125'));    // C125 spawns in C1
  assert.ok(find('c14').includes('C140'));   // not a class here: a code prefix
  assert.strictEqual(find('').length, M.types.length);
});

test('sorting by mass, both ways', () => {
  const up = R.sorted(M.types, 'mass', 1), down = R.sorted(M.types, 'mass', -1);
  assert.ok(up[0].mass <= up[up.length - 1].mass);
  assert.ok(down[0].mass >= down[down.length - 1].mass);
});
