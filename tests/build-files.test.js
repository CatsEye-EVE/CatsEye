// the desktop build copies an explicit file list (desktop-map/scripts/prepare-web.js): every script the page
// loads must be on it, every listed file must exist, and app scripts must also start the build (build.yml paths)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read, exists, webFiles } = require('./helpers');

const list = webFiles();
const pageScripts = [...read('map.html').matchAll(/<script(?: defer)? src="([^"]+)"/g)].map((m) => m[1]);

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

// the policy in a page's <meta> stops the browser from looking ahead for scripts, so a plain tag is asked for only
// when the one before it has arrived and run: 45 of them queued one by one on the map. With defer they are fetched
// together and still run in order. theme.js stays plain: the first paint needs it.
test('page scripts are fetched together, not one after another', () => {
  for (const f of ['map.html', 'guide.html', 'about.html', 'appraisal.html', 'gank.html', 'wormholes.html', 'pi.html']) {
    const html = read(f).replace(/<template[^]*?<\/template>/g, '');
    const plain = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
    assert.deepStrictEqual(plain, ['app/theme.js'], f);
  }
  assert.match(read('tools/split_i18n.js'), /document\.write\('<script defer src=/);
});
