'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { deck } = require('../app/shot.js');
const { read } = require('./helpers');
const opts = { name: '</title><script>oops()</script>', date: '2026-01-01', lang: 'ko', full: 'Full', copy: 'Copy', copied: 'Done' };

test('the portable report does not include the login, the app, or a script from the name', () => {
  const html = deck('<article>report</article>', '', opts);
  assert.ok(html.includes('&lt;/title&gt;'));
  assert.equal(html.match(/<script>/g).length, 1);
  assert.doesNotMatch(html, /WCSSO|localStorage|fetch\(|\.cookie|<script src/);
  assert.match(html, /noindex/);
  assert.match(read('app/opintel.js'), /data-opi-web/);
});

test('portable reader opens a shared slide and navigates with buttons, keys and horizontal swipes', async () => {
  const events = {}, pos = {}, prev = {}, next = {}, full = {}, copy = { dataset: { done: 'ok' } };
  const slides = Array.from({ length: 4 }, () => ({ hasAttribute: () => false }));
  const buttons = slides.map((s, i) => ({ title: String(i), setAttribute() {}, removeAttribute() {} }));
  const on = (ev, cb) => { events[ev] = cb; };
  const location = { hash: '#slide-2', protocol: 'https:', href: 'https://example.org/#slide-2' };
  let copied;
  const doc = { body: {classList:{toggle(){}}}, addEventListener:on,
    querySelectorAll: s => s === '.opi-slide' ? slides : buttons,
    querySelector: s => s.includes('-1') ? prev : next,
    getElementById: id => ({deckPos:pos, deckFull:full, deckLink:copy})[id] };
  const script = deck('', '', opts).match(/<script>([\s\S]*)<\/script>/)[1];
  vm.runInNewContext(script, { document: doc, window:{ addEventListener:on, scrollTo(){} }, location,
    navigator: { clipboard: { writeText: async s => { copied=s; } } }, setTimeout(){}, clearTimeout(){},
    history: { replaceState: (s, t, hash) => { location.hash=hash; } } });
  const current = () => slides.map(s=>!s.hidden);
  assert.deepEqual(current(), [false,true,false,false]);
  await copy.onclick();
  assert.equal(copied,location.href);
  events.keydown({key:'ArrowLeft',target:{matches:()=>false}});
  assert.ok(prev.disabled);
  events.click({ target:{ closest:()=>({hasAttribute:k=>k==='data-opi-at',dataset:{opiAt:'3'}}) } });
  assert.ok(next.disabled);
  assert.equal(location.hash,'#slide-4');
  const swipe = (x,y) => {
    events.touchstart({touches:[{clientX:0,clientY:0}],target:{closest:()=>false}});
    events.touchend({touches:[],changedTouches:[{clientX:x,clientY:y}]});
  };
  swipe(80,170);
  assert.equal(location.hash,'#slide-4');
  swipe(80,5);
  assert.deepEqual(current(),[false,false,true,false]);
  assert.equal(location.hash,'#slide-3');
  location.hash='#slide-999';
  events.hashchange();
  assert.ok(next.disabled);
});
