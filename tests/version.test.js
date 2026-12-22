// one version everywhere: app/version.js, desktop-map/package.json and its lock file (tools/bump_version.py sets all three)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

test('version is the same in the web app and the desktop app', () => {
  const web = require('../app/version.js');
  const pkg = JSON.parse(read('desktop-map/package.json'));
  const lock = JSON.parse(read('desktop-map/package-lock.json'));
  assert.match(web, /^\d+\.\d+\.\d+$/);
  assert.strictEqual(pkg.version, web, 'desktop-map/package.json');
  assert.strictEqual(lock.version, web, 'package-lock.json version');
  assert.strictEqual(lock.packages[''].version, web, 'package-lock.json packages[""].version');
});

test('patch history starts with the shipping version and is readable in all seven languages', () => {
  const version = require('../app/version.js');
  const { patchOk } = require('../app/promo.js');
  const { patches } = JSON.parse(read('data/patches.json'));
  assert.ok(Array.isArray(patches) && patches.length, 'empty data/patches.json');
  assert.strictEqual(patches[0].v, version, 'prepend the new release to data/patches.json');
  assert.strictEqual(patches[0].url, 'https://github.com/CatsEye-EVE/CatsEye/releases/tag/v' + version);
  const languages = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
  for (const lang of languages) {
    assert.ok(patches[0].title?.[lang]?.trim(), version + ': missing title in ' + lang);
  }
  let previous;
  for (const patch of patches) {
    for (const lang of languages) {
      assert.ok(patchOk(patch, lang), patch.v + ': invalid patch entry for ' + lang);
      // The UI can fall back to English. A release needs the actual translations.
      assert.ok(patch.text?.[lang]?.trim(), patch.v + ': missing text in ' + lang);
    }
    const parts = patch.v.split('.').map(Number);
    if (previous) {
      const i = parts.findIndex((value, index) => value !== previous[index]);
      assert.ok(i !== -1 && parts[i] < previous[i], patch.v + ': duplicate or out of order');
    }
    previous = parts;
  }
});

test('all README release summaries match the patch history', () => {
  require('../tools/sync-readmes').sync(true);
});

test('README sync preserves Windows line endings and still detects stale notes', t => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { sync } = require('../tools/sync-readmes');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'catseye-readmes-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const suffix of ['', '.ko', '.ru', '.ja', '.de', '.es', '.fr']) {
    const name = 'README' + suffix + '.md';
    fs.writeFileSync(path.join(dir, name), read(name).replace(/\r?\n/g, '\r\n'));
  }
  sync(true, dir);
  const file = path.join(dir, 'README.ko.md');
  const original = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, original.replace('<!-- release:start -->', '<!-- release:start -->stale'));
  assert.throws(() => sync(true, dir), /sync-readmes/);
  sync(false, dir);
  assert.strictEqual(fs.readFileSync(file, 'utf8'), original);
});
