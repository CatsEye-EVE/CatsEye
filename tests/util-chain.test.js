// app/util.js (d-scan distances, share tokens) and app/chain.js (signature paste, saved chain cleanup)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const util = require('../app/util.js');
const chain = require('../app/chain.js');

test('d-scan distances', () => {
  assert.strictEqual(util.distKm('1,234 km'), 1234);
  assert.ok(util.distKm('2.5 AU') > 3e8);
  assert.strictEqual(util.distKm('nonsense'), null);
});

test('share tokens survive a round trip and reject junk', async () => {
  const obj = { a: [1, 2, '한글'], b: 'x' };
  const tok = await util.pack(obj);
  assert.match(tok, /^[zj][A-Za-z0-9_-]+$/);
  assert.deepStrictEqual(await util.unpack(tok), obj);
  await assert.rejects(util.unpack('<script>'));
});

test('signature paste: wormholes kept, anomalies and repeats dropped', () => {
  const text = 'ABC-123\tCosmic Signature\tWormhole\tUnstable Wormhole\t100.0%\t4.2 AU\n' +
    'XYZ-999\tCosmic Anomaly\tCombat Site\tSerpentis Hideaway\t100.0%\t2 AU\nABC-123\tagain';
  const sigs = chain.parseSigs(text);
  assert.strictEqual(sigs.length, 1);
  assert.strictEqual(sigs[0].i, 'ABC-123');
  assert.strictEqual(sigs[0].k, 'wh');
});

test('saved chain cleanup drops bad nodes and clamps positions', () => {
  assert.strictEqual(chain.clean(null), null);
  assert.strictEqual(chain.clean({ v: 2, n: [], l: [] }), null);
  const c = chain.clean({ v: 1, n: [{ s: 1, x: 5, y: 30000, k: 'x'.repeat(50) }, { s: 1, x: 1, y: 1 }, { s: 'a', x: 1, y: 1 }], l: [] });
  assert.strictEqual(c.n.length, 1);
  assert.ok(c.n[0].y <= 20000);
  assert.ok(c.n[0].k.length <= 24);
});
