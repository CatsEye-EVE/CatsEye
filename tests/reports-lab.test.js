// tools/reports-lab.js: which pairs count, that a sign is never judged by itself, and when a changed estimate is called better
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const L = require('../tools/reports-lab.js'), { ROOT } = require('./helpers');

test('each pair counts once, whoever and however many reported it; what is invalid or not trusted stays out', () => {
  const e = (who, cand, o) => Object.assign({ kind: 'alt', who, cand, use: 1, own: '', self: 0 }, o);
  assert.deepEqual(L.pairsOf({ entries: [e(1, 2), e(2, 1, { self: 1 }), e(1, 2), e(3, 4, { use: 0 }), e(5, 6, { use: 0, own: 'bad' }), { kind: 'fc', who: 7, cand: 0, use: 1 }, e(8, 8)] }), [{ a: 1, b: 2, own: '', self: 1 }, { a: 5, b: 6, own: 'bad', self: 0 }]);
});

test('a pair is proven without the sign in question', () => {
  assert.equal(L.proven(['joins'], ''), true); assert.equal(L.proven(['joins'], '', 'joins'), false); assert.equal(L.proven(['joins'], '', 'join'), false, 'the same fact by another name');
  assert.equal(L.proven(['made', 'name'], ''), true); assert.equal(L.proven(['made', 'name'], '', 'name'), false); assert.equal(L.proven(['name'], ''), false); assert.equal(L.proven([], 'valid', 'said'), true, 'the owner knows them');
  const rows = [{ set: 'in', own: '', signs: ['joins', 'face'], val: {} }, { set: 'in', own: '', signs: ['said'], val: {} }, { set: 'in', own: '', signs: [], val: {} }, { set: 'other', own: '', signs: [], val: {} }, { set: 'other', own: '', signs: ['said'], val: {} }].map((r) => Object.assign(r, { val: { hours: r.set === 'in' ? 0.9 : 0.1, systems: 0, ships: 0, swap: 0, corps: 0 } }));
  const t = Object.fromEntries(L.signTable(rows).map((r) => [r.sign, r])); assert.deepEqual([t.said.n, t.said.sure], [1, 0]); assert.equal(t.said.o, 1, 'somebody else who is proven to be one player is no "other"'); assert.equal(t['hours *'].auc, 1); assert.equal(t['swap *'].auc, 0.5);
});

test('better means more proven alts in the half kept aside, and no more of the others', () => {
  const l = (n, f) => Array.from({ length: n }, (_, i) => Object.assign({ a: i }, f(i))), same = l(80, () => ({ old: false, now: false }));
  assert.equal(L.verdict(l(20, () => ({ old: false, now: true })), same).say, 'too few'); assert.equal(L.verdict(l(80, (i) => ({ old: i >= 20, now: true })), same).say, 'better');
  assert.equal(L.verdict(l(80, (i) => ({ old: i >= 6, now: true })), same).say, 'not sure', 'three more may be chance'); assert.equal(L.verdict(l(80, () => ({ old: true, now: true })), same).say, 'not better');
  assert.equal(L.verdict(l(80, (i) => ({ old: i >= 20, now: true })), l(80, (i) => ({ old: false, now: i < 4 }))).say, 'more false alarms');
  assert.equal(L.verdict(l(80, (i) => ({ old: i % 2 || i >= 40, now: true })), same).say, 'not better', 'only better where it was tuned');
  assert.ok(Math.abs(L.tail(10, 10) - 1 / 1024) < 1e-12); assert.equal(L.auc([1, 1], [1, 1]), 0.5); assert.equal(L.auc([], [1]), null);
});

test('what somebody does in fleets, whatever the hull', () => {
  const kms = Array.from({ length: 12 }, (_, i) => ({ victim: { character_id: 9, damage_taken: 1200 }, attackers: Array.from({ length: 12 }, (_, j) => ({ character_id: j + 1, damage_done: j ? 100 : 0, ship_type_id: j ? 1 : 2 + i % 2 })) }));
  const f = L.fleetFacts(kms, 1, (t) => (t === 2 ? 833 : t === 3 ? 541 : 25)); assert.deepEqual([f.fleets, f.logi, f.ewar, f.tackle, f.tags, f.followed], [1, 0, 0.5, 0.5, 1, 1]); assert.equal(L.fleetFacts(kms.slice(0, 5), 1, () => 0), null);
  const t = L.markTable([{ set: 'in', val: { logi: 0 } }, { set: 'other', val: { logi: 1 } }]); assert.deepEqual([t[0].auc, t[0].n, t[0].o], [0, 1, 1]);
});

test('a report alone makes nobody an FC: what is on hold stays out on both sides until the owner says so', () => {
  const e = (who, state, o) => Object.assign({ kind: 'lc', who, state, own: '', use: state === 'bad' ? 0 : 1 }, o), r = L.markIds([e(1, 'hold'), e(2, 'hold', { own: 'valid' }), e(3, 'valid'), e(4, 'bad'), e(5, 'valid', { own: 'bad', use: 0 }), e(6, 'valid', { use: 0 }), e(7, 'valid', { kind: 'fc' })], 'lc');
  assert.deepEqual([r.ids, [...r.known]], [[2, 3], [1, 2, 3, 6]]);
});

test('ids of players are never written into the repository', async () => {
  const say = console.error; let said = ''; console.error = (s) => { said = s; };
  try { assert.equal(await L.main(['signs', 'x.json', '--cache', path.join(ROOT, 'tmp')]), 2); } finally { console.error = say; } assert.match(said, /outside the repository/);
});
