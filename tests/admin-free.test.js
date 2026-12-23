// app/admin.js: unlimited use of the analyses for a pilot, a corporation or an alliance, with a first and a last day
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');
const A = require('../app/admin.js');

const corp = { kind: 'corporation', id: 98000001, name: 'Test Corp' };

test('months end the day before they began, and at the end of a shorter month', () => {
  assert.deepStrictEqual([['2026-12-23', 1], ['2026-12-23', 2], ['2026-12-01', 1], ['2027-01-31', 1], ['2027-12-31', 2], ['2026-11-30', 3]].map((x) => A.monthsEnd(...x)),
    ['2027-01-22', '2027-02-22', '2026-12-31', '2027-02-28', '2028-02-29', '2027-02-28']);
});

test('one month more goes on after the last day, or begins today when it is over', () => {
  const now = Date.UTC(2026, 11, 23, 5), x = Object.assign({ from: '2026-11-01' }, corp);
  assert.deepStrictEqual(A.extended(Object.assign({}, x, { until: '2026-12-31' }), now), Object.assign({}, x, { until: '2027-01-31' }));
  assert.deepStrictEqual(A.extended(Object.assign({}, x, { until: '2026-12-01' }), now), Object.assign({}, x, { from: '2026-12-23', until: '2027-01-22' }));
  assert.deepStrictEqual(A.extended(x, now), x, 'without a last day nothing changes');
});

test('an entry needs somebody found by name, fitting dates and a place of its own', () => {
  const T = A.S.en, ok = A.cleanFree({ who: corp, from: '2026-12-23', until: '2027-01-22' }, [], -1, T);
  assert.deepStrictEqual(ok, { free: { kind: 'corporation', id: 98000001, name: 'Test Corp', tier: 'Ruby', from: '2026-12-23', until: '2027-01-22' } });
  assert.deepStrictEqual(A.cleanFree({ who: corp, from: '', until: '' }, [], -1, T).free, Object.assign({ tier: 'Ruby' }, corp), 'no dates: from now on, without an end');
  assert.strictEqual(A.cleanFree({ who: null }, [], -1, T).error, T.eWho);
  assert.strictEqual(A.cleanFree({ who: { kind: 'system', id: 1, name: 'x' } }, [], -1, T).error, T.eWho);
  assert.strictEqual(A.cleanFree({ who: corp, from: '2027-01-22', until: '2026-12-23' }, [], -1, T).error, T.eDate);
  assert.match(A.cleanFree({ who: corp }, [corp], -1, T).error, /^Test Corp is on the list in that tier already/);
  assert.strictEqual(A.cleanFree({ who: corp, tier: 'Obsidian' }, [corp], -1, T).free.tier, 'Obsidian', 'a row of the other tier may stand beside it');
  assert.strictEqual(A.cleanFree({ who: corp, tier: 'VIP' }, [corp], -1, T).free.tier, 'VIP', 'given by the owner, not for ISK'); assert.ok(A.cleanFree({ who: corp, tier: 'VIP' }, [Object.assign({ tier: 'VIP' }, corp)], -1, T).error); assert.strictEqual(A.cleanFree({ who: corp, tier: 'Gold' }, [], -1, T).free.tier, 'Ruby');
  assert.ok(A.cleanFree({ who: corp, until: '2027-01-22' }, [corp], 0, T).free, 'its own row may change');
});

test('Ruby is for a pilot and Obsidian for a corporation, in whole months, so an amount never means two things', () => {
  const W = {}; require('vm').runInNewContext(read('app/sso.js'), Object.assign(W, { window: W, addEventListener() {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, URLSearchParams, setTimeout, clearTimeout }));
  const P = W.WCSSO.PLAN, R = P.tiers.Ruby.isk, O = P.tiers.Obsidian.isk, x = (v, k) => { const y = A.giftFor(v, P, k); return y && [y.tier, y.months]; };
  assert.deepStrictEqual([R - 1, R, R * 15.5, O].map((v) => x(v, 'character')), [null, ['Ruby', 1], ['Ruby', 15], ['Ruby', O / R]]);
  assert.deepStrictEqual([O - 1, O, O * 2.9].map((v) => x(v, 'corporation')), [null, ['Obsidian', 1], ['Obsidian', 2]]); assert.strictEqual(x(O * 9, 'alliance'), null, 'an alliance is added by hand');
});

test('ISK received: the months go on after the last day, and one gift never counts twice', () => {
  const now = Date.UTC(2026, 11, 23, 5);
  const one = A.gifted([], corp, 1, 71, now);
  assert.deepStrictEqual(one, { list: [Object.assign({}, corp, { tier: 'Ruby', from: '2026-12-23', until: '2027-01-22', pay: [71] })], entry: one.list[0] });
  const two = A.gifted(one.list, corp, 2, 72, now); assert.strictEqual(two.list.length, 1); assert.strictEqual(two.entry.until, '2027-03-22'); assert.deepStrictEqual(two.entry.pay, [71, 72]);
  assert.strictEqual(one.entry.until, '2027-01-22', 'the list before stays as it was');
  const up = A.gifted(two.list, corp, 1, 74, now, 'Obsidian'); assert.deepStrictEqual(up.list.map((x) => [x.tier, x.until]), [['Ruby', '2027-03-22'], ['Obsidian', '2027-01-22']], 'the higher tier does not eat the months of the lower');
  const v = A.gifted([Object.assign({ tier: 'VIP', from: '2026-12-01', until: '2027-06-01' }, corp)], corp, 1, 75, now, 'Obsidian'); assert.deepStrictEqual(v.list.map((x) => [x.tier, x.until, x.pay]), [['VIP', '2027-06-01', undefined], ['Obsidian', '2027-01-22', [75]]], 'ISK of a VIP opens the tier it is for');
  assert.deepStrictEqual([A.giftDone(two.list, 72), A.giftDone(two.list, 73), A.giftDone(undefined, 72)], [true, false, false]);
  const ever = A.gifted([Object.assign({}, corp)], corp, 1, 73, now).entry; assert.ok(!ever.until, 'without a last day it stays so');
  assert.ok(!/amount|note/.test(JSON.stringify(two.list)), 'no amount and no note goes to the public list');
});

test('gifts in the wallet journal: ISK sent on purpose by others, newest first', () => {
  const W = {}; require('vm').runInNewContext(read('app/assets.js'), { window: W, setTimeout, console });
  const row = (id, ref_type, amount, first, second, date, reason) => ({ id, ref_type, amount, first_party_id: first, second_party_id: second, date, reason });
  const l = W.WCAssets.giftRows([row(1, 'player_donation', 1e8, 50, 7, '2026-12-20T10:00:00Z', 'Test Corp'), row(2, 'player_donation', -1e8, 7, 50, '2026-12-21T10:00:00Z'), row(3, 'bounty_prizes', 5e6, 9, 7, '2026-12-21T10:00:00Z'),
    row(4, 'corporation_account_withdrawal', 5e8, 98000001, 7, '2026-12-22T10:00:00Z')], 7);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(l.map((x) => [x.ref, x.v, x.from, x.note]))), [[4, 5e8, 98000001, ''], [1, 1e8, 50, 'Test Corp']]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(W.WCAssets.giftRows(null, 7))), []);
});

test('both label sets have the tab, and the list survives the other tabs and the copy on the site', () => {
  assert.deepStrictEqual(Object.keys(A.S.ko).filter((k) => !(k in A.S.en)).concat(Object.keys(A.S.en).filter((k) => !(k in A.S.ko))), []);
  assert.match(read('app/admin.js'), /\['free', T\.tFree\]/);
  // app/sso.js reads the same name of the list
  assert.match(read('app/sso.js'), /d\.unlimited/); assert.match(read('app/admin.js'), /next\.unlimited\.push/);
});

test('the hourly wallet check is only called running after a recent one', () => {
  const now = Date.UTC(2026, 11, 23, 7), st = {}, run = (h, conclusion) => ({ updated_at: new Date(now - h * 36e5).toISOString(), conclusion: conclusion || 'success' });
  assert.deepStrictEqual([[null, null], [{ bad: 'x' }, run(1)], [st, run(1, 'failure')], [st, run(1)], [st, run(2.9)], [st, run(3.3)]].map((x) => A.autoState(x[0], x[1], now)),
    ['autoOff', 'autoBad', 'autoFail', 'autoOn', 'autoOn', 'autoLate']);
  assert.strictEqual(A.autoState(st, null, now), 'autoOn', 'GitHub did not say when: nothing is claimed about the time');
  const src = read('app/admin.js');
  ['autoOff', 'autoOn', 'autoLate', 'autoBad', 'autoFail'].forEach((k) => assert.strictEqual(src.split(k + ": '").length, 3, k + ' in Korean and English'));
});
