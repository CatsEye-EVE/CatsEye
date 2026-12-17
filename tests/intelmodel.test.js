'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const {ROOT, read} = require('./helpers');
const train = require('../tools/intel/training');
const held = require('./intel-holdout');
const challenge = require('./intel-challenge');

const window = {};
// Browser-like scope without network, filesystem, clipboard or storage APIs.
vm.runInNewContext(read('app/intelmodel.js'), {window});
vm.runInNewContext(read('data/ships.js'), {window});
const {predict} = window.WCIntelModel;
const hulls = new Map();
for (const [id, , ...names] of window.WC_SHIPS.t) {
  for (const s of names) if (s) hulls.set(s.toLowerCase(), id);
}
const lookup = name => hulls.get(name.toLowerCase());

test('offline fitting reproduces shipped weights; paste corpora are disjoint', () => {
  execFileSync(process.execPath, ['tools/intel/train.js'], {cwd: ROOT});
  const examples = [train, held, challenge].flatMap(set => Object.values(set).flat());
  const normalized = examples.map(s => s.trim().replace(/\s+/g, ' ').toLowerCase());
  assert.equal(new Set(normalized).size, examples.length);
  assert.deepEqual(Object.keys(window.WCIntelModel), ['predict']);
});

test('invalid, single, repeated and nearly homogeneous mixed input abstains', () => {
  const list = Array.from({length: 1999}, (_, i) => 'Yuzu' + i).join('\n');
  const rows = '587\tKite\tRifter\t200 km\n'.repeat(1999);
  for (const text of [undefined, null, {}, '', ' \r\n', 'Blue Raven', 'Lee7\nlee7',
    'A'.repeat(500001), 'X'.repeat(1025), 'Jonas5\n'.repeat(2001),
    list + '\n123 km Nighthawk', rows + 'Zer0', list + '\nhttps://example.invalid',
    ' [ 01:33 ] 1234 > o7', '900 m\n1.8 AE', 'Finance Team\nTest Document',
    'Shopping List\nBuy Food', 'Employee Login\nSecret123',
  ]) assert.equal(predict(text).kind, 'unsure');
});

test('native scanner rows across available SDE language columns (format sweep only)', t => {
  let count = 0;
  for (const [id, , ...names] of window.WC_SHIPS.t) {
    if (id >= 582 && id <= 588) continue;
    for (const name of names) if (name) {
      const row = id + '\tA & B\t' + name + '\t1,875 km';
      assert.equal(predict(row).kind, 'ds', row);
      count++;
    }
  }
  assert.ok(count > 500);
  t.diagnostic(count + ' localized hull rows; one layout, not independent observations');
});

function matrix(t, label, corpus, classify) {
  const kinds = ['ds', 'lc', 'unsure'];
  const result = kinds.map(expected => {
    const row = [0, 0, 0];
    for (const text of corpus[expected]) {
      const {kind, confidence} = classify(text);
      assert.ok(kinds.includes(kind));
      if (confidence !== undefined) {
        assert.ok(confidence >= 0 && confidence <= 1);
        if (kind !== 'unsure') assert.ok(confidence >= 0.85);
      }
      row[kinds.indexOf(kind)]++;
    }
    return row;
  });
  t.diagnostic(label + ' actual rows / predicted columns [ds,lc,unsure]: ' + JSON.stringify(result));
  return result;
}

test('model-only confusion includes ambiguous ordinary titles; not ESI authorization', t => {
  for (const [set, corpus, minLocal, maxFalseLocal] of [
    ['initial', held, 13, 2], ['challenge', challenge, 9, 3],
  ]) {
    const [ds, lc, other] = matrix(t, set, corpus, predict);
    assert.equal(ds[0], corpus.ds.length);
    assert.ok(lc[1] >= minLocal && lc[0] === 0);
    assert.ok(other[1] <= maxFalseLocal && other[0] === 0);
  }
});

test('combined classifier vetoes unrelated title lists, mixed input and unrelated tables', t => {
  const {detectIntel} = require('../app/util');
  const classify = text => detectIntel(text, lookup, window.WCIntelModel);
  for (const [set, corpus, minLocal] of [['initial', held, 10], ['challenge', challenge, 6]]) {
    const [ds, lc, other] = matrix(t, set, corpus, classify);
    assert.equal(ds[0], corpus.ds.length);
    assert.ok(lc[1] >= minLocal && lc[0] === 0);
    assert.equal(other[2], corpus.unsure.length);
  }
});
