// app/admin.js: the open admin token is kept in memory only, and a token that reaches the app repository is refused
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const src = read('app/admin.js');
const body = (name) => { const i = src.indexOf('function ' + name + '('); return src.slice(i, src.indexOf('\n  }\n', i)); };

test('no "remember" option and nothing readable saved', () => {
  assert.doesNotMatch(src, /name="remember"/);
  assert.doesNotMatch(src, /api\.save\('admin',\s*\{/, 'the token is never written to localStorage');
  assert.doesNotMatch(src, /sessionStorage\.setItem/, 'nor to sessionStorage');
  assert.match(body('keep'), /token = t;\s*wipe\(\)/);
});

test('what older versions stored is wiped when the window loads', () => {
  const i = body('init');
  assert.match(i, /token = null/);
  assert.match(i, /wipe\(\)/);
  const w = body('wipe');
  assert.match(w, /api\.save\('admin', null\)/);
  assert.match(w, /dropSession\(\)/);
});

test('setup and unlock refuse classic tokens and tokens that reach the app repository', () => {
  const n = body('narrow');
  assert.match(n, /github_pat_/);
  assert.match(n, /\/collaborators/);
  assert.match(n, /403 \|\| e\.status === 404/);
  assert.match(body('setup'), /narrow\(tok\)\.then/);
  assert.match(body('unlock'), /narrow\(tok\)/);
});

test('both languages have the new lines', () => {
  const A = require('../app/admin.js');
  for (const k of ['setSession', 'classic', 'wide', 'wideCheck']) {
    assert.ok(A.S.ko[k] && A.S.en[k], k);
    assert.strictEqual(A.S.ko.remember, undefined);
  }
});
