// app/admin.js: the notice tab shows the version notice the app builds from patches.json and marks old patch-* rows as unseen
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');
const admin = require('../app/admin.js');
const promo = require('../app/promo.js');

const src = read('app/admin.js');
const body = (name) => { const i = src.indexOf('function ' + name + '('); return src.slice(i, src.indexOf('\n  }\n', i)); };

test('patch-* rows are the ones the app drops', () => {
  const rows = [{ id: 'patch-4.2.3', text: { en: 'old' } }, { id: 'n-abc', text: { en: 'hi' } }];
  assert.deepStrictEqual(rows.filter(admin.oldPatch).map((n) => n.id), ['patch-4.2.3']);
  assert.deepStrictEqual(promo.mergeNotices(rows, null).map((n) => n.id), ['n-abc'], 'same rows the app keeps');
  assert.strictEqual(admin.oldPatch({ id: 'n-patch' }), false);
});

test('notice list shows the current release read-only and flags old patch rows', () => {
  const list = body('noticeList');
  assert.match(list, /relHtml\(T\)/);
  assert.match(list, /oldPatch\(n\)/);
  assert.match(list, /T\.oldPatch/);
  const rel = body('relHtml');
  assert.match(rel, /api\.release && api\.release\(\)/);
  assert.doesNotMatch(rel, /data-adm=/, 'the automatic notice has no edit or delete buttons');
});

test('both label sets name the automatic notice', () => {
  for (const l of ['ko', 'en']) for (const k of ['autoNotice', 'autoNone', 'oldPatch']) assert.ok(admin.S[l][k], l + '.' + k);
});

test('the app hands the window the release notice it built', () => {
  assert.match(read('app/promo.js'), /current: function \(\) \{ return release; \}/);
  assert.match(read('app/map.js'), /release: function \(\) \{ return window\.WCPromo && window\.WCPromo\.current/);
});
