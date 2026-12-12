// app/mkt.js: market fees and trade math
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const mkt = require('../app/mkt.js');

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' vs ' + b);

test('sales tax and broker fee follow the skills', () => {
  near(mkt.salesTax(0), 0.075);
  near(mkt.salesTax(5), 0.075 * (1 - 0.55));
  near(mkt.salesTax(9), mkt.salesTax(5));   // skill levels stop at 5
  near(mkt.brokerFee(0, 0, 0), 0.03);
  near(mkt.brokerFee(5, 0, 0), 0.015);
  near(mkt.brokerFee(5, 10, 10), 0.015 - 0.003 - 0.002);
  assert.ok(mkt.brokerFee(5, 99, 99) >= 0);
  near(mkt.structureFee(1), 0.015);
});

test('fees: off, NPC station, player structure', () => {
  assert.deepStrictEqual(mkt.fees({ on: false }), { tax: 0, broker: 0, off: true });
  const npc = mkt.fees({ on: true, acc: 5, br: 5, hubs: {} }, 'jita');
  near(npc.tax, mkt.salesTax(5)); near(npc.broker, 0.015); assert.strictEqual(npc.structure, false);
  const st = mkt.fees({ on: true, acc: 5, br: 5, hubs: { x: { st: true, own: 2 } } }, 'x');
  near(st.broker, 0.025); assert.strictEqual(st.structure, true);
});

test('margin', () => {
  assert.strictEqual(mkt.margin(0, 90), null);
  near(mkt.margin(100, 90), 0.1);
  near(mkt.margin(100, 90, { tax: 0.05, broker: 0.01 }), (100 * 0.94 - 90 * 1.01) / 100);
});

test('vwap walks the order book', () => {
  const rows = [{ p: 10, q: 5 }, { p: 12, q: 5 }];
  near(mkt.vwap(rows, 5), 10);
  near(mkt.vwap(rows, 10), 11);
  near(mkt.vwap(rows, 100), 11);   // only what is there
  assert.strictEqual(mkt.vwap([], 5), null);
});
