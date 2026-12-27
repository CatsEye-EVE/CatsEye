// Guide tip/example boxes: only the box label is a heading line. Bold words inside the
// sentence stay inline (user report: "중계 서버 직접 지정" broke out as its own line).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const html = read('guide.html');
const js = read('app/guide.js');

test('the label is the box\'s direct <b>, and the text sits in a <p>', () => {
  assert.match(js, /<div class="g-box g-tip"><b>/);
  assert.match(js, /<div class="g-box g-ex"><b>/);
});

test('label styles only hit the direct <b>, never bold words inside the sentence', () => {
  assert.match(html, /\.g-box > b \{ display: block;/);
  assert.doesNotMatch(html, /\.g-box b \{/);
  assert.doesNotMatch(html, /\.g-(ex|tip) b(::before)? \{/);
  assert.doesNotMatch(html, /\.g-(ex|tip) b(::before)?,/);
});

test('every guide section is on the page and in the contents, in every language, and so is every section a page links to', () => {
  // a section missing in GROUPS used to vanish: the 5.1.0 web build stopped at a tool page's link to #opi (2026-12-23)
  const path = require('path'), out = JSON.parse(require('child_process').execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'guide_pages.js')], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  const guides = require('../tools/feature_pages.js').loadGuides(), topics = require('../tools/feature_pages.js').TOPICS;
  for (const l of Object.keys(out)) {
    const ids = guides[l].sections.map((s) => s.id);
    for (const id of ids) {
      assert.ok(out[l].doc.includes('id="' + id + '"'), l + ' page: ' + id);
      assert.ok(out[l].toc.includes('href="#' + id + '"'), l + ' contents: ' + id);
    }
    for (const t of topics) for (const id of t[1]) assert.ok(ids.includes(id), l + ' ' + t[0] + ' links to #' + id);
  }
  // one that nobody listed goes to the end instead of taking the place of another
  assert.match(js, /rest\.push\(s\)/);
});

test('the topics carry the utilities page\'s colours, in every theme (owner, 2026-12-23)', () => {
  const css = read('app/map.css'), keys = [...js.matchAll(/^    \['(\w+)', \[/gm)].map((m) => m[1]);
  assert.deepStrictEqual(keys, ['basics', 'routes', 'holes', 'intel', 'scout', 'market', 'more']);
  for (const k of keys) assert.ok(html.includes('.g-c-' + k + ' { --g:'), k);
  for (const [mine, theirs] of [['--c-intel', '--bad-text'], ['--c-move', '--data'], ['--c-trade', '--amber'], ['--c-know', '--thera']]) {
    const vals = (t, n) => [...t.matchAll(new RegExp(n + ': (#[0-9a-f]{6})', 'g'))].map((m) => m[1]).slice(0, 3);
    assert.deepStrictEqual(vals(html, mine), vals(css, theirs), mine);
  }
});
