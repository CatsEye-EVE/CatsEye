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
    assert.strictEqual(T[l].d.length, FEAT.length, l + ' feature lines');
    for (const k of keys) assert.ok(T[l][k] && T[l][k].length, l + '.' + k);
  }
});

// the page is read as it stands by search engines and without scripts
test('every data-t, data-f and data-d in about.html has a line, and the page holds the English one', () => {
  const text = (s) => s.replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  for (const m of html.matchAll(/data-t="([^"]+)"[^>]*>([^<]*)</g)) assert.strictEqual(text(m[2]), T.en[m[1]], m[1]);
  for (const [name, list] of [['data-f', T.en.f], ['data-d', T.en.d]]) {
    const all = [...html.matchAll(new RegExp(name + '="([^"]+)">([^<]*)<', 'g'))];
    assert.strictEqual(all.length, FEAT.length);
    for (const m of all) assert.strictEqual(text(m[2]), list[FEAT.indexOf(m[1])], m[1]);
  }
});

test('the features stand in groups, each once, with a heading in every language', () => {
  const groups = [...html.matchAll(/<section class="fgroup[^]*?<\/section>/g)].map((m) => m[0]);
  assert.strictEqual(groups.length, 5);
  groups.forEach((g, i) => assert.ok(g.includes('data-g="' + i + '">' + T.en.g[i] + '</h3>'), T.en.g[i]));
  assert.deepStrictEqual(groups.flatMap((g) => [...g.matchAll(/data-f="([^"]+)"/g)].map((m) => m[1])).sort(), [...FEAT].sort());
  for (const l of LANGS) {
    assert.strictEqual(T[l].g.length, 5, l);
    const readme = fs.readFileSync(path.join(root, l === 'en' ? 'README.md' : `README.${l}.md`), 'utf8');
    for (const name of T[l].g) assert.ok(readme.split(/\r?\n/).includes('### ' + name), l + ' README: ' + name);
  }
});

test('every picture and file the page names exists', () => {
  const files = [...html.matchAll(/(?:src|href)="((?:assets|app)\/[^"?]+)"/g)].map((m) => m[1])
    .filter((f) => !f.endsWith('cats-eye-streamer-kit.zip'));   // built by pages.yml
  for (const l of LANGS) {
    const s = l === 'ko' ? 'ko' : 'en';   // the streamer kit
    for (const m of html.matchAll(/data-shot="([^"]+)"/g)) files.push(`assets/guide/${m[1]}-${l}.webp`);
    for (const m of html.matchAll(/data-kit="([^"]+)"/g)) files.push(`assets/brand/streamer-kit/${m[1]}-${s}.png`);
    files.push(`assets/brand/ad-inquiry/ad-map-${l}.webp`);
  }
  for (const l of LANGS) {
    const readme = fs.readFileSync(path.join(root, l === 'en' ? 'README.md' : `README.${l}.md`), 'utf8');
    files.push(...[...readme.matchAll(/(?:src="|\]\()(assets\/[^")]+)/g)].map((m) => m[1]));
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

test('the gank calculator and camp check cards lead to their separate instructions', () => {
  for (const id of ['gank','camps']) {
    const link = html.split('\n').find(line=>line.includes('data-f="' + id + '"'));
    assert.ok(link.includes('href="guide.html#' + id + '" data-guide="' + id + '"'), id);
    for (const lang of LANGS) assert.ok(fs.readFileSync(path.join(root, 'app/guide-'+lang+'.js'),'utf8').includes("id: '"+id+"'"));
  }
});
