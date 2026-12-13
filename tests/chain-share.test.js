// app/chain.js: sharing in a room is on by default (switched off stays off), members' characters show even when
// their chain brings nothing new, and the refresh button reads everything again and asks the room at once
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers.js');

test('room sharing switches on by itself unless switched off on this device', () => {
  const src = read('app/chain.js');
  assert.ok(/function shareWanted\(\) \{ return api\.load\('chainShare', 'on'\) !== 'off'; \}/.test(src));
  assert.ok(/stopShare\(\); api\.save\('chainShare', 'off'\)/.test(src), 'switching off is kept');
  assert.ok(/api\.save\('chainShare', 'on'\);\n    startShare\(\);/.test(src), 'switching on is kept');
  assert.ok(/onRoom\(function \(\) \{ if \(!inRoom\(\)\) stopShare\(\); else autoShare\(\);/.test(src), 'starts when the room goes live');
});

test('members\' characters are drawn even when their chain changes nothing here', () => {
  const src = read('app/chain.js');
  assert.ok(/if \(!mergeChain\(ch, r\)\) return false;/.test(src));
  assert.ok(/if \(!\(r && takeIn\(r, who\)\) && w && built && shown && !drag\) render\(\);/.test(src));
  assert.ok(/share\.wait\[u\] = \{ r: r \|\| \(share\.wait\[u\] && share\.wait\[u\]\.r\), who: who, w: w, at: at \}/.test(src), 'kept while sharing is off');
  assert.ok(/if \(x\.w && at - x\.at <= HERE_MS\) others\[u\] = /.test(src), 'shown as soon as sharing goes on');
});

test('the refresh button reads everything again and asks the room to send theirs back', () => {
  const src = read('app/chain.js'), i18n = read('app/i18n.js');
  assert.ok(/id="chRefresh"/.test(src) && /addEventListener\('click', refreshAll\)/.test(src));
  assert.ok(/function refreshAll\(\) \{[\s\S]*?kills\.at = 0; loadKills\(\);[\s\S]*?shareNow\(true\);[\s\S]*?poll\(\);/.test(src));
  assert.ok(/if \(ask\) s\.q = 1;/.test(src) && /c\.q === 1\)\) shareSoon\(\)/.test(src));
  ['ch.refresh', 'ch.refreshTip', 'ch.refreshed', 'ch.refreshedRoom'].forEach((k) => assert.ok(i18n.includes("'" + k + "'"), k));
});
