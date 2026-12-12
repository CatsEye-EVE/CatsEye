// every script parses (node --check), so a stray bracket fails here and not on the live site
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const path = require('path');
const { ROOT, jsFiles } = require('./helpers');

const files = [...jsFiles('app'), ...jsFiles('tools'), ...jsFiles('tests'),
  ...jsFiles('desktop-map').filter((f) => !f.startsWith('desktop-map/web/'))];

test('every JS file parses', () => {
  const bad = [];
  for (const f of files) {
    try { execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' }); }
    catch (e) { bad.push(f + ': ' + String(e.stderr).split('\n').slice(0, 5).join(' ')); }
  }
  assert.deepStrictEqual(bad, []);
  assert.ok(files.length > 20);
});
