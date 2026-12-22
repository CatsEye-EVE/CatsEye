// about page (about.html + app/about.js): every language has every line, and every line the page asks for exists
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const { T, LANGS, FEAT } = require(path.join(root, 'app/about.js'));
const html = fs.readFileSync(path.join(root, 'about.html'), 'utf8');

test('every language has the same lines as English', () => {
  const keys = Object.keys(T.en).sort();
  for (const l of LANGS) {
    assert.deepStrictEqual(Object.keys(T[l]).sort(), keys, l);
    assert.strictEqual(T[l].f.length, FEAT.length, l + ' feature names');
    for (const k of keys) assert.ok(T[l][k] && T[l][k].length, l + '.' + k);
  }
});

test('every data-t and data-f in about.html has a line', () => {
  for (const m of html.matchAll(/data-t="([^"]+)"/g)) assert.ok(m[1] in T.en, m[1]);
  for (const m of html.matchAll(/data-f="([^"]+)"/g)) assert.ok(FEAT.includes(m[1]), m[1]);
});

test('the features stand in groups, each once, with a heading in every language', () => {
  const groups = [...html.matchAll(/<section class="fgroup[^]*?<\/section>/g)].map((m) => m[0]);
  assert.strictEqual(groups.length, 4);
  groups.forEach((g, i) => assert.ok(g.includes('data-g="' + i + '">' + T.en.g[i] + '</h3>'), T.en.g[i]));
  assert.deepStrictEqual(groups.flatMap((g) => [...g.matchAll(/data-f="([^"]+)"/g)].map((m) => m[1])).sort(), [...FEAT].sort());
  for (const l of LANGS) {
    assert.strictEqual(T[l].g.length, 4, l);
    const readme = fs.readFileSync(path.join(root, l === 'en' ? 'README.md' : `README.${l}.md`), 'utf8');
    for (const name of T[l].g) assert.ok(readme.split(/\r?\n/).includes('### ' + name), l + ' README: ' + name);
  }
});

test('every picture and file the page names exists', () => {
  const files = [...html.matchAll(/(?:src|href)="((?:assets|app)\/[^"?]+)"/g)].map((m) => m[1])
    .filter((f) => !f.endsWith('cats-eye-streamer-kit.zip'));   // built by pages.yml
  for (const l of LANGS) {
    const s = l === 'ko' ? 'ko' : 'en';
    for (const m of html.matchAll(/data-shot="([^"]+)"/g)) files.push(`assets/guide/${m[1]}-${s}.webp`);
    for (const m of html.matchAll(/data-kit="([^"]+)"/g)) files.push(`assets/brand/streamer-kit/${m[1]}-${s}.png`);
    files.push(`assets/brand/ad-inquiry/ad-map-${l}.webp`);
  }
  assert.deepStrictEqual(files.filter((f) => !fs.existsSync(path.join(root, f))), []);
});

test('a picture has one address: the one app/about.js gives it for the language', () => {
  const page = html.replace(/<noscript>[^]*?<\/noscript>/g, '');
  const imgs = [...page.matchAll(/<img [^>]*>/g)].map((m) => m[0]).filter((t) => /data-shot|data-kit|aAdImg/.test(t));
  assert.ok(imgs.length > 20);
  assert.deepEqual(imgs.filter((t) => / src=/.test(t)), []);
  assert.match(html, /<noscript>.*assets\/guide\/screen-en\.webp/);
});
