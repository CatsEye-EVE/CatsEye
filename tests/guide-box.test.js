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

test('Back and Forward restore the guide language and index place without redrawing on topic changes', async () => {
  const events = {}, nodes = {}, canon = {}, location = { protocol: 'https:', origin: 'https://example.org', pathname: '/guide.html', search: '?lang=en', hash: '' };
  const addEventListener = (k, f) => { events[k] = f; };
  const node = () => ({ addEventListener, setAttribute() {}, getAttribute() {}, querySelector() { return null; }, classList: { contains: () => false } });
  let draws = 0;
  const document = {
    documentElement: node(), getElementById: id => nodes[id] || (nodes[id] = node()),
    querySelector: q => q.includes('canonical') ? canon : node(), querySelectorAll: () => [],
    createElement: node, head: { appendChild: s => s.onload() }
  };
  Object.defineProperty(document.getElementById('gDoc'), 'innerHTML', { set() { draws++; } });
  const window = { WCGuide: { en: { title: 'Guide', sections: [] }, fr: { title: 'Aide', sections: [] } },
    scrollY: 0, scrollTo({ top }) { window.scrollY = top; } };
  const history = { replaceState() { location.search = '?lang=fr'; } };
  require('node:vm').runInNewContext(js, { document, location, window, history, addEventListener });
  await Promise.resolve();
  window.scrollY = 345;
  location.hash = '#all';
  events.hashchange();
  assert.equal(draws, 1);
  nodes.gLang.value = 'fr';
  events.change();
  await Promise.resolve();
  for (const [lang, hash, top] of [['en', '', 345], ['fr', '#all', 0], ['en', '#all', 0]]) {
    location.search = '?lang=' + lang;
    location.hash = hash;
    if (events.popstate) events.popstate();
    events.hashchange();
    await Promise.resolve();
    assert.equal(document.documentElement.lang, lang);
    assert.equal(nodes.gLang.value, lang);
    assert.equal(canon.href, location.origin + '/guide-' + lang + '.html');
    assert.equal(window.scrollY, top);
  }
  assert.equal(draws, 5);
});

test('a guide that fell back to English goes on opening its topics', async () => {
  const events = {}, nodes = {}, location = { protocol: 'https:', origin: 'https://example.org', pathname: '/guide.html', search: '?lang=fr', hash: '' };
  const node = () => ({ addEventListener(k, f) { events[k] = f; }, setAttribute() {}, getAttribute() {}, querySelector() { return null; }, classList: { contains: () => false } });
  const window = { WCGuide: { en: { title: 'Guide', sections: [] } }, scrollY: 0, scrollTo({ top }) { window.scrollY = top; } };
  const document = { documentElement: node(), getElementById: (id) => nodes[id] || (nodes[id] = node()), querySelector: node, querySelectorAll: () => [],
    createElement: node, head: { appendChild: (s) => (/guide-fr/.test(s.src) ? s.onerror() : s.onload && s.onload()) } };
  require('node:vm').runInNewContext(js, { document, location, window, history: {}, addEventListener(k, f) { events[k] = f; } });
  for (let i = 0; i < 5; i++) await Promise.resolve();
  assert.equal(document.documentElement.lang, 'en');
  window.scrollY = 345; location.hash = '#all'; events.hashchange();
  assert.equal(window.scrollY, 0, 'the topic is shown from its top');
});
