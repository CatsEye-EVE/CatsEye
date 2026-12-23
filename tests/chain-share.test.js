// app/chain.js: sharing requires consent for each room visit, members' characters show even when
// their chain brings nothing new, and the refresh button reads everything again and asks the room at once
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers.js');

test('chain sharing requires a fresh choice even when switching rooms directly', () => {
  const src = read('app/chain.js'), draw = read('app/draw.js');
  assert.doesNotMatch(src, /autoShare|['"]chainShare['"]/);
  assert.ok(src.includes("if (root.confirm(api.t('ch.shareTip')) && roomLive()) startShare();"));
  assert.ok(src.includes('if (!inRoom()) stopShare();'));
  assert.ok(draw.includes('if (quiet) emitRoom();'), 'notify even on a direct switch');
  assert.ok(src.includes('if (share.on) shareNow(true);'), 'refresh respects current consent');
});

test('members\' characters are drawn even when their chain changes nothing here', () => {
  const src = read('app/chain.js');
  assert.ok(/if \(!mergeChain\(ch, r\)\) return false;/.test(src));
  assert.ok(/if \(!\(r && takeIn\(r, who, u\)\) && w && built && shown && !drag\) render\(\);/.test(src));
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
