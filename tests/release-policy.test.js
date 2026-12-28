'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { checkRelease } = require('../tools/check-release');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-release-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.org',
    '-c', 'commit.gpgsign=false', ...args], { cwd: root });
  const commit = (file, message = 'change') => {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.appendFileSync(target, message);
    git('add', file);
    git('commit', '-qm', message);
  };
  git('init', '-q');
  commit('app/version.js');
  for (const tag of ['v3.9.9', 'v3.10.9', 'v4.0.0-beta']) git('tag', tag);
  const check = (version, previous = '3.10.9') => checkRelease(root, version, [{ v: version }, { v: previous }]);
  return { commit, check };
}

test('a later notice or scheduled data refresh cannot hide an unversioned app change', t => {
  const { commit, check } = fixture(t);
  for (const file of ['app/guide-ko.js', 'data/coalitions.json', 'data/banners.json']) commit(file);
  check('3.10.9');
  commit('app/map.js');
  commit('README.md');
  assert.throws(() => check('3.10.9'), /App changes/);
  check('3.10.10');
  check('3.11.0');
  assert.throws(() => check('3.11.1'), /Invalid release step/);
  assert.throws(() => check('3.10.11'), /Invalid release step/);
  assert.throws(() => check('3.10.8'), /Invalid release step/);
  assert.throws(() => check('3.10.10', '3.10.8'), /Keep the previous/);
});

test('desktop fixes also require a new release', t => {
  const { commit, check } = fixture(t);
  commit('desktop-map/main.js');
  assert.throws(() => check('3.10.9'), /App changes/);
});

test('a major step needs an approval record for the exact version on the bump commit', t => {
  const { commit, check } = fixture(t);
  commit('app/version.js');
  assert.throws(() => check('4.0.0'), /owner approval/);
  commit('app/version.js', 'bump\n\nOwner-Approved-Major: 3.0.0');
  assert.throws(() => check('4.0.0'), /owner approval/);
  commit('app/version.js', 'bump\n\nOwner-Approved-Major: 4.0.0');
  commit('data/coalitions.json');
  check('4.0.0');
  assert.throws(() => check('5.0.0'), /Invalid release step/);
});

test('an older desktop catalogue only warns and either export can reveal it', t => {
  const { warnCatalogue } = require('../tools/check-release');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ce-catalogue-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'data'));
  const write = (name, day) => fs.writeFileSync(path.join(root, 'data', name + '.js'), 'window.X={"sde":"2026-12-' + day + '"};');
  const log = t.mock.method(console, 'warn', () => {});
  for (const file of ['items', 'lpstore', 'reproc']) write(file, 10);
  warnCatalogue(root);
  assert.equal(log.mock.callCount(), 0);
  for (const file of ['lpstore', 'reproc']) {
    write(file, 17);
    warnCatalogue(root);
    write(file, 10);
  }
  assert.equal(log.mock.callCount(), 2);
});
