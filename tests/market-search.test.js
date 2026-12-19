// the market search list: whole names on hover, the words stay after a pick, and the list comes back on the box
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const js = read('app/mktview.js');

test('each row shows its whole name and group on hover', () => {
  assert.match(js, /'" title="' \+ esc\(name \+ '\\n' \+ group\) \+ '">' \+ icon\(k, 24\)/);
});

test('a pick from the list keeps the words in the box', () => {
  const open = /function openItem\(k, fromList\) \{([\s\S]*?)\n  \}/.exec(js);
  assert.ok(open, 'openItem(k, fromList)');
  assert.ok(!/\$\('mq'\)\.value = ''/.test(open[1]), 'the box is not emptied');
  assert.match(open[1], /if \(fromList\) sPick = k;/);
  assert.match(js, /openItem\(sugg\[sIdx\], true\)/);
  assert.match(js, /openItem\(\+li\.dataset\.k, true\)/);
});

test('a click, focus or the down arrow brings the list back, on the item picked last', () => {
  assert.match(js, /var reopen = function \(\) \{\s*if \(sugg\.length\) return false;\s*sugg = search\(q\.value\);\s*var at = sugg\.indexOf\(sPick\);\s*sIdx = at >= 0 \? at : 0;/);
  assert.match(js, /q\.addEventListener\('focus', reopen\);/);
  assert.match(js, /q\.addEventListener\('click', reopen\);/);
  assert.match(js, /if \(e\.key === 'ArrowDown' && !sugg\.length\) \{ if \(reopen\(\)\) e\.preventDefault\(\); \}/);
});
