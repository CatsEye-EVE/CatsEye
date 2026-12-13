// app/route.js homePlan: the "Home" button's way from where the character is to their home system
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const R = require('../app/route.js');

// New Eden: 30000001 - 30000002 - 30000003 - 30000004 by stargate (one jump each)
const K = [30000001, 30000002, 30000003, 30000004];
const kspace = (id) => K.indexOf(id) >= 0;
const gate = (a, b) => (kspace(a) && kspace(b) ? Math.abs(K.indexOf(a) - K.indexOf(b)) : null);
// chain: home J1 (31000001) - J2 (31000002) - exit 30000004 ; J2 - exit 30000001 ; J9 alone with exit 30000003
const links = [
  { a: 31000001, b: 31000002, sa: 'AAA-111', sb: 'BBB-222' },
  { a: 31000002, b: 30000004, sa: 'CCC-333', sb: 'DDD-444' },
  { a: 30000001, b: 31000002, sa: 'EEE-555', sb: 'FFF-666' },
  { a: 31000009, b: 30000003, sa: 'GGG-777', sb: 'HHH-888' }
];
const plan = (from, home) => R.homePlan({ from, home, kspace, gate, links });

test('both in New Eden: the normal route search', () => {
  assert.deepStrictEqual(plan(30000001, 30000004), { kind: 'gate' });
});

test('already home', () => {
  assert.strictEqual(plan(31000001, 31000001).kind, 'here');
});

test('no home or no location', () => {
  assert.strictEqual(plan(0, 31000001).kind, 'none');
  assert.strictEqual(plan(30000001, 0).kind, 'none');
});

test('inside the chain: wormholes only, each with the signature that leads on', () => {
  const p = plan(30000004, 31000001);
  assert.strictEqual(p.kind, 'chain');
  assert.deepStrictEqual(p.wh, [[30000004, 'DDD-444'], [31000002, 'BBB-222'], [31000001, '']]);
});

test('in New Eden away from the chain: stargates to the nearest exit, then wormholes', () => {
  const p = plan(30000002, 31000001);
  assert.strictEqual(p.kind, 'in');
  assert.strictEqual(p.exit, 30000001);   // 1 jump + 2 holes beats 2 jumps + 2 holes to 30000004
  assert.strictEqual(p.gate, 1);
  assert.deepStrictEqual(p.wh, [[30000001, 'EEE-555'], [31000002, 'BBB-222'], [31000001, '']]);
});

test('in another wormhole system with a home in New Eden: out through its exit, then stargates', () => {
  const p = plan(31000009, 30000001);
  assert.strictEqual(p.kind, 'out');
  assert.strictEqual(p.exit, 30000003);
  assert.strictEqual(p.gate, 2);
  assert.deepStrictEqual(p.wh, [[31000009, 'GGG-777'], [30000003, '']]);
});

test('from one wormhole chain to another: out, stargates, in again', () => {
  const p = plan(31000009, 31000001);
  assert.strictEqual(p.kind, 'both');
  assert.strictEqual(p.exit, 30000003);
  assert.strictEqual(p.entry, 30000004);   // 1 hole + 1 jump + 2 holes beats 2 jumps to 30000001
  assert.deepStrictEqual(p.out, [[31000009, 'GGG-777'], [30000003, '']]);
  assert.deepStrictEqual(p.wh, [[30000004, 'DDD-444'], [31000002, 'BBB-222'], [31000001, '']]);
});

test('wormhole home the chain does not reach', () => {
  assert.strictEqual(plan(30000002, 31000050).kind, 'none');
  assert.strictEqual(plan(31000050, 31000001).kind, 'none');
});
