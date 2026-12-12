// the desktop build copies an explicit file list (desktop-map/scripts/prepare-web.js): every script the page
// loads must be on it, every listed file must exist, and app scripts must also start the build (build.yml paths)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read, exists, webFiles } = require('./helpers');

const list = webFiles();
const pageScripts = [...read('map.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);

test('every file on the desktop list exists', () => {
  assert.deepStrictEqual(list.filter((f) => !exists(f)), []);
});

test('every script map.html loads is on the desktop list', () => {
  assert.ok(pageScripts.length > 10);
  assert.deepStrictEqual(pageScripts.filter((s) => !list.includes(s)), []);
});

// a build.yml path pattern as a RegExp: * within a folder, ** across folders
const glob = (p) => new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\0/g, '.*') + '$');

test('every file on the desktop list starts the desktop build when it changes', () => {
  const yml = read('.github/workflows/build.yml');
  const paths = [...yml.matchAll(/^\s+- '([^']+)'/gm)].map((m) => glob(m[1]));
  assert.deepStrictEqual(list.filter((f) => !paths.some((re) => re.test(f))), []);
});
