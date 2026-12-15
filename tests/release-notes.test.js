'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { highlights, backfill } = require('../tools/release-notes.js');
const history = require('../data/patches.json').patches;
const version = history[0].v;
const tagName = 'v' + version;
const legacy = 'Windows 10/11, 64-bit. Download `CatsEye-' + version +
  '.exe` and run it, nothing to install.\n\nLinux download\n\n```\nsha checksum\n```\n';
const release = { tagName, isDraft: false, isPrerelease: false, body: legacy };

test('headings and highlights match the exact shipping entry in Korean and English', () => {
  const output = highlights(version);
  assert.ok(output.startsWith('<!-- catseye-patch-notes:' + tagName + ' -->'));
  assert.ok(output.includes('## 변경 사항'));
  assert.ok(output.includes("## What's new"));
  for (const lang of ['ko', 'en']) {
    assert.ok(output.includes('### ' + history[0].title[lang]));
    assert.ok(output.includes('- ' + history[0].text[lang].split('\n')[0].replace(/^·\s*/, '')));
  }
});

test('highlights select the exact version and fail for missing or incomplete notes', () => {
  assert.ok(highlights(history[1].v).includes(history[1].title.en));
  assert.throws(() => highlights('999.0.0'), /exactly one/);
  assert.throws(() => highlights(version, [history[0], history[0]]), /exactly one/);
  assert.throws(() => highlights(version, [{ ...history[0], text: { ko: '한글' } }]), /Missing en/);
  assert.throws(() => highlights('v4.0.0'), /x.y.z/);
});

test('backfill only changes legacy notes, keeps existing text intact and is idempotent', () => {
  const body = backfill(version, release);
  assert.equal(body, highlights(version) + '---\n\n' + legacy);
  for (const patch of [
    { body },
    { body: 'Custom notes' },
    { body: legacy + '\n## Hand-written changelog' },
    { tagName: 'v0.0.0' },
    { isDraft: true },
    { isPrerelease: true },
  ]) assert.equal(backfill(version, { ...release, ...patch }), '');
});
