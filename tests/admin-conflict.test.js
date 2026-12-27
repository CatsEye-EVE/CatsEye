// Exercise the window's handlers with a second copy of banners.json in place of GitHub.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

function panel(kind, initial) {
  const w = { JSON, kind, initial, confirm: () => true, writes: [], remote: initial, rev: 1 };
  vm.runInNewContext(read('app/admin.js').replace('  var X = {', `
    tab = root.kind; doc = root.initial; sha = 1;
    api = { esc: String, lang: () => 'en', repo: 'a/b' };
    box = { querySelector: s => s === '.adm-msg' ? { classList: { toggle() {} } } : root.fields };
    paint = capture;
    gh = async () => ({ object: { sha: root.rev } });
    readFile = async () => ({ doc: root.remote, sha: root.rev });
    push = async (entries, message, check) => {
      await check(root.rev);
      root.remote = JSON.parse(entries[0].text);
      root.writes.push(root.remote);
    };
    Object.assign(root, { onClick, onSubmit, message: () => msg, draft: () => form && form.draft });
    var X = {`), w);
  w.click = (action) => w.onClick({ target: { closest: () => ({
    hasAttribute: () => false, getAttribute: k => k === 'data-adm' ? action : '0'
  }) } });
  const fields = { notice: { 'text-en': 'draft' }, banner: { name: 'draft' }, free: { until: '2027-02-01', tier: 'Ruby' } };
  w.submit = () => {
    w.fields = { getAttribute: () => kind, elements: Object.entries(fields[kind]).map(([name, value]) => ({ name, value })) };
    w.onSubmit({ preventDefault() {}, target: { closest: () => w.fields } });
  };
  w.change = doc => { w.remote = doc; w.rev++; };
  return w;
}
const settle = () => new Promise(resolve => setImmediate(resolve));
const notice = { id: 'first', text: { en: 'before' } }, banner = { img: 'assets/banners/a.webp', name: 'before' };
const member = { kind: 'character', id: 90000001, name: 'Pilot', tier: 'Ruby', pay: [71], until: '2027-01-01' };

test('a retry follows an unchanged edit past an insertion, including another tier of the same pilot', async () => {
  for (const [kind, key, row, other] of [
    ['notice', 'notices', notice, { ...notice, id: 'new' }],
    ['banner', 'items', banner, { ...banner, name: 'new' }],
    ['free', 'unlimited', member, { ...member, tier: 'Obsidian' }]
  ]) {
    const w = panel(kind, { [key]: [row] });
    w.click('edit'); w.change({ [key]: [other, row] }); w.submit(); await settle();
    assert.equal(w.writes.length, 0);
    w.submit(); await settle();
    const [first, edited] = w.writes[0][key];
    assert.deepEqual(first, other);
    if (kind === 'notice') { assert.equal(edited.id, row.id); assert.equal(edited.text.en, 'draft'); }
    if (kind === 'banner') assert.equal(edited.name, 'draft');
    if (kind === 'free') { assert.equal(edited.until, '2027-02-01'); assert.deepEqual(Array.from(edited.pay), [71]); }
  }
});

test('changed, missing and ambiguous rows refuse a retry, while a new notice can still be saved', async () => {
  for (const notices of [[], [{ ...notice, text: { en: 'changed' } }], [notice, notice]]) {
    const w = panel('notice', { notices: [notice] });
    w.click('edit'); w.change({ notices }); w.submit(); await settle();
    assert.match(w.message(), /draft/); assert.equal(w.draft().text.en, 'draft');
    w.submit(); await settle(); assert.equal(w.writes.length, 0);
  }
  const w = panel('notice', { notices: [] });
  w.click('new'); w.change({ notices: [notice] }); w.submit(); await settle(); w.submit(); await settle();
  assert.equal(w.remote.notices[0].text.en, 'draft'); assert.equal(w.remote.notices[1].id, notice.id);
});

test('a button pressed on an old list writes nothing', async () => {
  for (const action of ['extend', 'del', 'up', 'top', 'hide', 'show']) {
    const free = action === 'extend' || action === 'del', key = free ? 'unlimited' : 'items', row = free ? member : banner;
    const w = panel(free ? 'free' : 'banner', { [key]: [row] });
    w.change({ [key]: [{ ...row, name: 'other' }, row] }); w.click(action); await settle(); assert.equal(w.writes.length, 0, action);
  }
});

test('deleting a member keeps only distinct journal numbers, newest first', async () => {
  const w = panel('free', { unlimited: [{ ...member, pay: [71, 71, 'Pilot', 82] }], paid: [66, 71] });
  w.click('del'); await settle();
  assert.equal(w.remote.unlimited.length, 0);
  assert.deepEqual(Array.from(w.remote.paid), [82, 71, 66]);
  assert.ok(w.WCAdmin.giftDone(w.remote.unlimited, 71, w.remote.paid));
  const full = panel('free', { unlimited: [member], paid: Array.from({ length: 5000 }, (_, i) => i + 100) });
  full.click('del'); await settle();
  assert.equal(full.remote.paid.length, 5000); assert.equal(Math.min(...full.remote.paid), 100);
});
