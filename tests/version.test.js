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
