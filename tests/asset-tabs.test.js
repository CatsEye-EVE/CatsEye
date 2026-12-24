'use strict';
// one character's part of the asset list (WCAssets.only): the same places and prices, only what it owns, nothing read
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../app/assets.js');
const T = require('../app/i18n.js');

const JITA = 60003760, row = (item, type, qty, loc, more) => Object.assign({ item_id: item, type_id: type, quantity: qty, location_id: loc }, more);
const st = (loc) => (loc === JITA ? { sys: 30000142, name: 'Jita 4-4' } : { sys: 30002187, name: 'Amarr' });
const ok = (id, rows, orders) => ({ c: { id, name: 'Pilot ' + id }, state: 'ok', rows, orders: orders || [] });
const list = () => {
  const g = A.gather([
    ok(1, [row(11, 34, 100, JITA), row(12, 34, 50, JITA), row(13, 35, 10, 60008494)], [{ is_buy_order: true, escrow: 700 }, { location_id: JITA, type_id: 34, volume_remain: 5 }]),
    ok(2, [row(21, 34, 30, JITA), row(22, 36, 1, JITA, { is_blueprint_copy: true }), row(23, 35, 2, 2004, { location_flag: 'AssetSafety' })]),
    { c: { id: 3, name: 'Pilot 3' }, state: 'scope' }, ok(4, [])
  ], { 34: 5, 35: 40, 36: 1000 });
  return A.finish(g, st, {});
};

test('the parts of all characters add up to the whole, place by place', () => {
  const sum = list(), was = JSON.stringify(sum), parts = [1, 2, 3, 4].map((id) => A.only(sum, id));
  assert.equal(JSON.stringify(sum), was, 'the list itself is not touched');
  assert.equal(parts.reduce((a, p) => a + p.total, 0), sum.total);
  assert.equal(parts.reduce((a, p) => a + p.escrow, 0), sum.escrow);
  for (const p of sum.places) assert.equal(parts.reduce((a, x) => a + (x.places.find((y) => y.key === p.key) || { value: 0 }).value, 0), p.value, p.key);
  parts.forEach((p) => assert.equal(p.total, p.chars[0].value, p.chars[0].name));
});

test('one character: its quantities, its places, asset safety first; nothing for one without access or assets', () => {
  const sum = list(), one = A.only(sum, 1), two = A.only(sum, 2);
  assert.deepEqual(one.places.map((p) => [p.name, p.items.map((x) => [x.type, !!x.sell, x.qty, x.value])]), [['Jita 4-4', [[34, false, 150, 750], [34, true, 5, 25]]], ['Amarr', [[35, false, 10, 400]]]]);
  assert.deepEqual([one.escrow, one.bySys], [700, { 30000142: 775, 30002187: 400 }]);
  assert.deepEqual(two.places.map((p) => p.kind), ['safe', 'st']);
  assert.deepEqual(two.places[1].items.map((x) => [x.type, x.bpc, x.value]), [[34, false, 150], [36, true, 0]]);
  for (const id of [3, 4]) { const p = A.only(sum, id); assert.deepEqual([p.total, p.places, p.chars.length], [0, [], 1]); }
});

test('the text of an empty character is in seven languages', () => { assert.equal(T['as.charNone'].length, 7); });
