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

test('success clears only the notice report that was sent', async () => {
  const js = read('app/promo.js'), start = js.indexOf('    function sendRep()');
  for (const edited of [false, true]) {
    const ta = { value: 'Original draft' }, s = { repText: ta.value, rep: { querySelector: () => ta } };
    let finish, sent;
    const ctx = { s, root: {}, o: { who() {}, lang() {}, save() {} }, reportFields: (f) => f, repBlocked: () => false, repKey: () => 'key',
      data: {}, repSay() {}, repSent: () => [], REPORT: '', REP_TIMEOUT: 1, REP_DAY: 3, setTimeout() {}, clearTimeout() {},
      fetch(u, x) { sent = JSON.parse(x.body); return new Promise((r) => { finish = r; }); } };
    require('node:vm').runInNewContext(js.slice(start, js.indexOf('\n    return s;', start)) + '\nsendRep();', ctx);
    if (edited) s.repText = ta.value = 'Corrected draft';
    finish({ ok: true, json: async () => ({ success: true }) }); await new Promise(setImmediate);
    assert.equal(sent.text, 'Original draft'); assert.equal(s.repBusy, false);
    assert.equal(ta.value, edited ? 'Corrected draft' : ''); assert.equal(s.repText, ta.value);
  }
});
