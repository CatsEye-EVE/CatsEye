'use strict';
// preview/: what the release of Cat's Eye Preview is made from (.github/workflows/preview-release.yml)
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.join(__dirname, '..'), dir = path.join(root, 'preview');

test('latest.json names the installer beside it', () => {
  const j = JSON.parse(fs.readFileSync(path.join(dir, 'latest.json'), 'utf8')), exe = fs.readFileSync(path.join(dir, j.file));
  assert.equal(j.app, 'catseye-preview');   // the program takes no other, and the desktop app takes no such file as its own
  assert.match(j.version, /^\d+\.\d+\.\d+$/);
  assert.equal(j.file, 'CatsEyePreview-Setup-' + j.version + '.exe');
  assert.equal(j.size, exe.length);
  assert.equal(j.sha256, crypto.createHash('sha256').update(exe).digest('hex'));
  assert.ok(j.notes.length && j.notes.every((n) => typeof n === 'string' && n));
  // notes is Korean, which 0.1.0 to 0.3.0 show; from 0.4.0 on the program takes its own language from notesIn
  assert.deepEqual(Object.keys(j.notesIn).sort(), ['de', 'en', 'es', 'fr', 'ja', 'ru']);
  for (const [l, x] of Object.entries(j.notesIn)) assert.ok(x.length === j.notes.length && x.every((n) => typeof n === 'string' && n), l);
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.endsWith('.exe')), [j.file], 'only the newest one is kept here');
});

test('its release stays apart from those of the map and the desktop app', () => {
  const y = fs.readFileSync(path.join(root, '.github', 'workflows', 'preview-release.yml'), 'utf8');
  for (const m of y.match(/gh release (create|edit) .*/g)) assert.match(m, /--prerelease --latest=false/);
  assert.ok(!/WEBHOOK|workflow run|workflow_call/.test(y), 'nothing is announced');
});
