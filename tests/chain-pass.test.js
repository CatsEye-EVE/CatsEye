// app/chain.js: ships through a link are kept with their mass and time, the mass state follows them up (by hand
// still), the characters list stays small with many in one system, and links are easier to grab
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const chain = require('../app/chain.js');
const { read } = require('./helpers.js');

const tp = { mass: 3e9, regen: 0 };   // a 3,000M kg hole, really between 2,700M and 3,300M

test('mass state moves only when the passed mass makes it certain within the hole\'s ±10 %', () => {
  assert.strictEqual(chain.MASS_VAR, 0.1);
  assert.strictEqual(chain.massBy(1.6e9, tp), 0);          // could still be over half left on a 3,300M hole
  assert.strictEqual(chain.massBy(1.65e9, tp), 1);         // half of 3,300M gone: reduced for sure
  assert.strictEqual(chain.massBy(2.9e9, tp), 1);
  assert.strictEqual(chain.massBy(2.97e9, tp), 2);         // 90 % of 3,300M gone: critical for sure
  assert.strictEqual(chain.massBy(3e9, { mass: 3e9, regen: 3e9 }), 0, 'holes that grow back are left to the hand');
  assert.strictEqual(chain.massBy(3e9, null), 0, 'unknown type: nothing certain');
});

test('passes are cleaned, deduplicated, kept in time order and capped', () => {
  const p = chain.cleanPasses([
    { t: 3000, f: 31000001, s: 17740, k: 1.2e8, n: 'Meowing' },
    { t: 1000, f: 31000002, s: 582, k: 1.48e6, n: 'A' },
    { t: 3000, f: 31000001, s: 17740, k: 1.2e8, n: 'Meowing' },
    { t: 'x', f: 1 }, null, { t: 5, f: 'x' }
  ]);
  assert.deepStrictEqual(p.map((x) => x.t), [1000, 3000]);
  const many = [];
  for (let i = 1; i <= 60; i++) many.push({ t: i * 1000, f: 1, s: 1, k: 1, n: 'c' });
  assert.strictEqual(chain.cleanPasses(many).length, chain.PASS_MAX);
  assert.strictEqual(chain.cleanPasses(many)[0].t, (60 - chain.PASS_MAX + 1) * 1000, 'the newest are kept');
});

test('a stored link keeps its passes, and a shared one adds the room\'s to them', () => {
  const n = (s) => ({ s, x: 0, y: 0, t: 1 });
  const mk = (p, u) => chain.clean({ v: 1, n: [n(31000001), n(31000002)], l: [{ id: 'L1', a: 31000001, b: 31000002, t: 1, u, p }] });
  const mine = mk([{ t: 1000, f: 31000001, s: 1, k: 5e7, n: 'A' }], 10);
  assert.strictEqual(mine.l[0].p.length, 1);
  const theirs = mk([{ t: 2000, f: 31000002, s: 2, k: 9e7, n: 'B' }], 5);   // older change, new ship all the same
  assert.ok(chain.mergeChain(mine, theirs));
  assert.deepStrictEqual(mine.l[0].p.map((x) => x.n), ['A', 'B']);
  assert.ok(!chain.mergeChain(mine, theirs), 'the same ships twice change nothing');
});

test('a jump records the ship, its mass from the static data and the time on the link, shown when the link is opened', () => {
  const src = read('app/chain.js');
  assert.ok(/moved\(prev, cur, c\.name\)/.test(src));
  assert.ok(/notePass\(l, \{ t: cur\.at, f: prev\.sys, s: cur\.ship/.test(src));
  assert.ok(/WCNet\.sde\('types', id\)/.test(src), 'hull mass from the static data');
  assert.ok(/api\.save\('shipKg', shipKg\)/.test(src), 'kept on the device');
  assert.ok(/ps\.sum/.test(src) && /ps\.list/.test(src), 'summary under the mass buttons, list in the link panel');
  const i18n = read('app/i18n.js');
  ['ch.passes', 'ch.passNone', 'ch.passSum', 'ch.passLeft', 'ch.passBy', 'ch.passNote'].forEach((k) => assert.ok(i18n.includes("'" + k + "'"), k));
});

test('the characters in a system: two columns, small pictures, a ship count line when many', () => {
  const css = read('app/map.css');
  assert.ok(/\.ch-here \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/.test(css));
  assert.ok(/\.ch-ship \{[^}]*width: 22px; height: 22px/.test(css));
  assert.ok(/\.chain \{[^}]*grid-template-columns: 320px minmax\(0, 1fr\)/.test(css), 'side panel kept narrow, on the left');
  const c = chain.shipCounts([{ ship: 1 }, { ship: 2 }, { ship: 2 }, { ship: 2 }, { ship: 1 }, { ship: 3 }]);
  assert.deepStrictEqual(c.map((x) => [x.ship, x.n]), [[2, 3], [1, 2], [3, 1]]);
});

test('links are a little thicker and much easier to grab', () => {
  const css = read('app/map.css');
  assert.ok(/\.ch-link \.hit \{[^}]*stroke-width: calc\(28px/.test(css));
  assert.ok(/\.ch-link \.ln \{[^}]*stroke-width: 3\.6/.test(css));
});
