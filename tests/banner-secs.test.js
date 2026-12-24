// banners: how long each one stays (app/promo.js: stay) and the boxes for it in the admin window (app/admin.js: withSecs)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const A = require('../app/admin.js');
const P = require('../app/promo.js');

const ko = { name: 'a', img: 'assets/banners/a.webp', langs: ['ko'] }, en = { name: 'a', img: 'assets/banners/b.webp', langs: ['en'] };

test('a banner stays as long as its own seconds say, 8 s without them or with a value that makes no sense', () => {
  assert.equal(P.stay(ko), 8000);
  assert.deepEqual([3, 20, 120].map((n) => P.stay({ secs: n })), [3000, 20000, 120000]);
  for (const n of [0, 2, 121, -5, 4.5, '20', null, NaN, 1e9]) assert.equal(P.stay({ secs: n }), 8000, String(n));
  assert.ok(P.usable(Object.assign({ secs: 'x' }, ko), 'ko', '2026-12-24'), 'a bad time never hides the banner');
});

test('typed seconds go to their banner only; the usual 8 s are not written', () => {
  const items = [ko, Object.assign({ secs: 30 }, en)], was = JSON.stringify(items);
  const k = (b) => b.img + '|' + b.langs.join(',');
  assert.deepEqual(A.withSecs(items, { [k(ko)]: '15' }).items, [Object.assign({ secs: 15 }, ko), items[1]]);
  assert.deepEqual(A.withSecs(items, { [k(en)]: '8' }).items, [ko, en]);
  assert.deepEqual(A.withSecs(items, { [k(en)]: ' ' }).items, [ko, en], 'an emptied box means the usual time');
  assert.deepEqual(A.withSecs(items, {}).items, items);
  assert.equal(JSON.stringify(items), was, 'the list itself is not touched');
});

test('seconds out of range are refused and nothing is written', () => {
  for (const v of ['2', '121', '4.5', '-3', '1e2', 'abc', '?']) {
    const r = A.withSecs([ko], { 'assets/banners/a.webp|ko': v }, A.S.ko);
    assert.equal(r.items, undefined, v);
    assert.match(r.error, /3초부터 120초까지/);
  }
});

test('hiding and showing a banner keeps its seconds', () => {
  const b = Object.assign({ secs: 20 }, ko), hidden = A.hideBanner(b, Date.UTC(2026, 11, 24));
  assert.equal(hidden.secs, 20);
  assert.deepEqual(A.showBanner(hidden), b);
});

test('one language: its banners and those for every language; moving one up leaves the order of the others alone', () => {
  const all = { name: 'x', img: 'assets/banners/x.webp' }, none = Object.assign({ langs: [] }, all), items = [ko, en, all, en, none];
  assert.deepEqual(A.ofLang(items, 'ko'), [0, 2, 4]);
  assert.deepEqual(A.ofLang(items, 'en'), [1, 2, 3, 4]);
  assert.deepEqual(A.ofLang(items, ''), [0, 1, 2, 3, 4]);
  const l = ['k1', 'e1', 'e2', 'k2', 'k3'];
  assert.deepEqual(A.lift(l, 3, 0), ['k2', 'k1', 'e1', 'e2', 'k3']);
  assert.deepEqual(A.lift(l, 4, 3), ['k1', 'e1', 'e2', 'k3', 'k2']);
  assert.deepEqual([A.lift(l, 1, 1), A.lift(l, 1, 3), A.lift(l, 1, NaN)], [l, l, l], 'only up');
});

test('the admin window and the app allow the same seconds, in both languages of the window', () => {
  const num = (src, k) => +new RegExp('\\b' + k + ' = (\\d+)').exec(src)[1], a = read('app/admin.js'), p = read('app/promo.js');
  for (const k of ['SECS_MIN', 'SECS_MAX']) assert.equal(num(a, k), num(p, k), k);
  assert.equal(num(a, 'SECS') * 1000, num(p, 'EVERY'));
  for (const l of ['ko', 'en']) for (const k of ['secs', 'secsUnit', 'secsSave', 'secsNote', 'eSecs']) assert.ok(A.S[l][k], l + '.' + k);
});
