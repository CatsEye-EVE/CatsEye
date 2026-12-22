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
  assert.deepStrictEqual(ok, { free: { kind: 'corporation', id: 98000001, name: 'Test Corp', from: '2026-12-23', until: '2027-01-22' } });
  assert.deepStrictEqual(A.cleanFree({ who: corp, from: '', until: '' }, [], -1, T).free, corp, 'no dates: from now on, without an end');
  assert.strictEqual(A.cleanFree({ who: null }, [], -1, T).error, T.eWho);
  assert.strictEqual(A.cleanFree({ who: { kind: 'system', id: 1, name: 'x' } }, [], -1, T).error, T.eWho);
  assert.strictEqual(A.cleanFree({ who: corp, from: '2027-01-22', until: '2026-12-23' }, [], -1, T).error, T.eDate);
  assert.match(A.cleanFree({ who: corp }, [corp], -1, T).error, /^Test Corp is on the list already/);
  assert.ok(A.cleanFree({ who: corp, until: '2027-01-22' }, [corp], 0, T).free, 'its own row may change');
});

test('both label sets have the tab, and the list survives the other tabs and the copy on the site', () => {
  assert.deepStrictEqual(Object.keys(A.S.ko).filter((k) => !(k in A.S.en)).concat(Object.keys(A.S.en).filter((k) => !(k in A.S.ko))), []);
  assert.match(read('app/admin.js'), /\['free', T\.tFree\]/);
  // app/sso.js reads the same name of the list
  assert.match(read('app/sso.js'), /d\.unlimited/); assert.match(read('app/admin.js'), /next\.unlimited\.push/);
});
