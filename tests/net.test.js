// app/net.js: fetch with a time limit
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const net = require('../app/net.js');

function withFetch(fake, fn) {
  const real = globalThis.fetch;
  globalThis.fetch = fake;
  return Promise.resolve().then(fn).finally(() => { globalThis.fetch = real; });
}
// a fetch that answers only when its signal aborts, like a stalled connection
const stalled = (url, o) => new Promise((ok, no) => {
  o.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; no(e); });
});

test('a request that never answers fails with timeout', () => withFetch(stalled, async () => {
  const t0 = Date.now();
  await assert.rejects(net.fetch('https://x/', null, 50), /timeout/);
  assert.ok(Date.now() - t0 < 2000);
}));

test('an answer passes through, with the caller options kept', () => withFetch((url, o) => Promise.resolve({ ok: true, url, method: o.method, signal: o.signal }), async () => {
  const r = await net.fetch('https://x/a', { method: 'POST' }, 50);
  assert.strictEqual(r.url, 'https://x/a');
  assert.strictEqual(r.method, 'POST');
  assert.ok(r.signal);
}));

test('a caller with its own signal keeps it', () => withFetch((url, o) => Promise.resolve({ signal: o.signal }), async () => {
  const ctl = new AbortController();
  const r = await net.fetch('https://x/', { signal: ctl.signal }, 50);
  assert.strictEqual(r.signal, ctl.signal);
}));
