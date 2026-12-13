// app/chain.js: links close by themselves (48 h at most, EOL 4 h, super EOL 1 h), the chain stays saved on the device,
// and a bubble looks like a bubble
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const chain = require('../app/chain.js');
const { read } = require('./helpers.js');
const H = 3600000;

test('every link closes 48 hours after it was found, sooner when its type lives shorter', () => {
  const t0 = 1e12;
  assert.strictEqual(chain.closesAt({ t: t0, e: 0 }, 0), t0 + 48 * H);       // type unknown
  assert.strictEqual(chain.closesAt({ t: t0, e: 0 }, 16), t0 + 16 * H);
  assert.strictEqual(chain.closesAt({ t: t0, e: 0 }, 72), t0 + 48 * H);      // never past 48 h
});

test('EOL closes 4 hours after it is marked, super EOL after 1 hour, unless the 48 hours end first', () => {
  const t0 = 1e12;
  assert.strictEqual(chain.closesAt({ t: t0, e: t0 + 10 * H, el: 1 }, 0), t0 + 14 * H);
  assert.strictEqual(chain.closesAt({ t: t0, e: t0 + 10 * H, el: 2 }, 0), t0 + 11 * H);
  assert.strictEqual(chain.closesAt({ t: t0, e: t0 + 46 * H, el: 1 }, 0), t0 + 48 * H);
  assert.strictEqual(chain.EOL_MS, 4 * H);
  assert.strictEqual(chain.EOL2_MS, H);
});

test('the chain is saved on the device at every change and read back at start, and closes on time when out of sight', () => {
  const src = read('app/chain.js');
  assert.ok(/api\.save\('chain', \{ v: 1, n: ch\.n, l: ch\.l/.test(src), 'every change is stored');
  assert.ok(/function load\(\) \{ return clean\(api\.load\('chain', null\)\)/.test(src), 'read back at start');
  assert.ok(/localStorage\.setItem\('wcmap:' \+ key/.test(read('app/map.js')), 'kept in the browser or app storage');
  assert.ok(/setInterval\(function \(\) \{ if \(!shown && !drag && expire\(\)\) store\(\); \}, 60000\)/.test(src));
  assert.ok(chain.UNDO_CHARS <= 400000, 'undo steps leave room for the chain');
});

test('a bubble is a soft see-through field round where the link meets the system, with no hard ring', () => {
  const src = read('app/chain.js'), css = read('app/map.css');
  assert.ok(/<radialGradient id="chBubG" cx="50%" cy="50%"/.test(src));
  assert.ok(/translate\(' \+ f\(end\.x\) \+ ' ' \+ f\(end\.y\)/.test(src), 'centred on the link end');
  assert.ok(/\.ch-link \.bub \.bs \{ fill: url\(#chBubG\); stroke: none; \}/.test(css));
  assert.ok(!/\.bub \.br \{[^}]*dasharray/.test(css), 'no dashed ring');
  assert.ok(/\.ch-links \.bg2 \{ stop-color: var\(--bad\); stop-opacity: \.06/.test(css), 'fades out at the edge');
});
