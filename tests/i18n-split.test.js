'use strict';
// The web build loads the UI text of one language (tools/split_i18n.js): each file has to give exactly what
// app/i18n.js gives for its language, all seven together the whole table, and the page has to pick the file the
// same way app/map.js picks the language.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { LANGS, file, page, LOADER } = require('../tools/split_i18n.js');
const T = require('../app/i18n.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const plain = (x) => JSON.parse(JSON.stringify(x));   // tables made in another context compare as plain data
const run = (src, self) => { vm.runInNewContext(src, { self }); return self; };

test('each language file gives that language for every text, and all of them the whole table', () => {
  const all = {};
  LANGS.forEach((l, i) => {
    const src = file(T, l), W = plain(run(src, {}).WCText);
    run(src, all);
    for (const [k, v] of Object.entries(T)) {
      if (k === 'langName' || /^ch\.cls\./.test(k)) assert.deepEqual(W[k], v, k);   // kept in all languages
      else if (k === 'ships' || k === 'bmNotes') for (const j of Object.keys(v)) assert.equal(W[k][j][i], v[j][i], k + '.' + j);
      else if (k === 'traits') v.forEach((row, j) => assert.equal(W[k][j][i], row[i], k + j));
      else {
        assert.deepEqual(W[k][i], v[i], k + ' ' + l);
        assert.equal(W[k].filter((x) => x != null).length, 1, k + ' has one language');
      }
    }
    // app/map.js langLoaded looks at the sizes list of a language
    assert.ok(W.sizes[i] && !W.sizes[(i + 1) % LANGS.length]);
    assert.ok(src.length * 4 < read('app/i18n.js').length, l + ' is a small part of the whole');
  });
  assert.deepEqual(plain(all.WCText), plain(T));
});

test('a new kind of entry stops the build instead of being dropped', () => {
  assert.throws(() => file({ ...T, odd: { a: 1 } }, 'en'), /odd/);
  assert.throws(() => file({ ...T, ships: { 1: ['only one'] } }, 'en'), /ships/);
  assert.throws(() => file(T, 'xx'), /unknown language/);
});

test('the page loader picks the language as app/map.js does', () => {
  assert.equal(read('map.html').split('<script defer src="app/i18n.js"></script>').length, 2);
  const out = page(read('map.html'));
  assert.ok(!out.includes('src="app/i18n.js"'));
  assert.equal(out.split(LOADER).length, 2);
  // it stays before the one that fills the page text and before app/map.js
  assert.ok(out.indexOf(LOADER) < out.indexOf('src="app/page-text.js"'));
  assert.ok(out.indexOf(LOADER) < out.indexOf('src="app/map.js"'));
  assert.throws(() => page(out));
  const js = LOADER.replace(/^<script>|<\/script>$/g, '');
  const pick = (saved, nav, hash) => {
    let wrote = '';
    vm.runInNewContext(js, {
      window: { WC_HASH: hash },
      navigator: { language: nav },
      localStorage: { getItem: () => saved },
      document: { write: (s) => { wrote += s; } }
    });
    return wrote;
  };
  // app/map.js startLang: load('lang') (JSON) if one of ours, else the browser's two letters if one of ours, else English
  const map = (saved, nav) => {
    let l = null;
    try { l = JSON.parse(saved); } catch (e) { /* as load() */ }
    const n = (nav || 'en').toLowerCase().slice(0, 2);
    return LANGS.includes(l) ? l : LANGS.includes(n) ? n : 'en';
  };
  assert.match(read('app/map.js'), /var s = load\('lang', null\), l = LANGS\.indexOf\(s\) >= 0 \? s : defaultLang\(\);/);
  for (const [saved, nav] of [[null, 'ko-KR'], ['"de"', 'ko-KR'], [null, 'pt-BR'], ['"xx"', 'fr-FR'], ['"__proto__"', 'ja'], ['{', 'ru-RU'], [null, undefined], ['"ja"', 'en-US']]) {
    const l = map(saved, nav);
    assert.equal(pick(saved, nav, {}), '<script defer src="app/i18n-' + l + '.js"></script>', saved + ' ' + nav);
  }
  assert.equal(pick('"es"', 'en', { 'app/i18n-es.js': 'abc123def0' }), '<script defer src="app/i18n-es.js?v=abc123def0"></script>');
});

test('the Pages build splits the text, tags the files it loads on demand, and the menu waits for the text', () => {
  const yml = read('.github/workflows/pages.yml');
  const split = yml.indexOf('node tools/split_i18n.js _site'), mini = yml.indexOf('node tools/minify.js _site/app');
  assert.ok(split > yml.indexOf('cp -r map.html') && split < mini, 'split after the copy, before minifying');
  assert.match(yml, /- 'tools\/split_i18n\.js'/);
  assert.match(yml, /re\.fullmatch\(r'app\/i18n-\[a-z\]\{2\}\\\.js', k\)/);
  assert.match(yml, /'app\/admin\.js'/);
  const map = read('app/map.js');
  assert.match(map, /function langLoaded\(l\) \{ return !!\(TX\.sizes && TX\.sizes\[LI\[l\]\]\); \}/);
  assert.match(map, /loadScript\('app\/i18n-' \+ l \+ '\.js'\)/);
  assert.match(map, /\$\('lang'\)\.addEventListener\('change', function \(\) \{ pickLang\(this\.value\); \}\)/);
  assert.match(map, /if \(sl\.want !== lang\) \{ \$\('lang'\)\.value = sl\.want; pickLang\(sl\.want\); \}/);
  assert.match(map, /lang = startLang\(\)\.now;/);
});

test('the admin panel loads when it is opened, not with the page', () => {
  assert.ok(!/src="app\/admin\.js"/.test(read('map.html')));
  const map = read('app/map.js');
  assert.match(map, /loadScript\('app\/admin\.js'\)/);
  assert.match(map, /function adminHash\(\)[^]*?adminLoad\(\)\.then\(function \(\) \{ window\.WCAdmin\.open\(\); \}/);
  // the desktop app still ships it, so the panel opens there too
  assert.match(read('desktop-map/scripts/prepare-web.js'), /admin\.js/);
});
