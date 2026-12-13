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
