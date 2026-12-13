// room topics (app/draw.js prepare): the topic is visible on the public relay, so it must come from a slow hash of the
// room code (PBKDF2), never a fast one that lets anyone walk all the codes and open the rooms behind the topics
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const vm = require('vm');
const { read } = require('./helpers');

function load() {
  const ctx = { window: {}, crypto: globalThis.crypto, TextEncoder, TextDecoder, Uint8Array, Promise, setTimeout, clearTimeout };
  vm.createContext(ctx);
  vm.runInContext(read('app/draw.js'), ctx);
  return ctx.window.WCDraw._test;
}

test('room topic is a PBKDF2 of the code under catseye/v2/', async () => {
  const T = load();
  const code = 'ABCDE23456';
  const a = await T.prepare(code), b = await T.prepare(code), c = await T.prepare('ABCDE23457');
  assert.match(a.topic, /^catseye\/v2\/[0-9a-f]{32}$/);
  assert.strictEqual(a.topic, b.topic);
  assert.notStrictEqual(a.topic, c.topic);
  const want = crypto.pbkdf2Sync(code, 'catseye-topic-v2', 120000, 16, 'sha256').toString('hex');
  assert.strictEqual(a.topic, 'catseye/v2/' + want);
  const fast = crypto.createHash('sha256').update('catseye-topic-v1:' + code).digest('hex').slice(0, 32);
  assert.ok(!a.topic.includes(fast), 'the old fast-hash topic is gone');
});

test('room messages still open with the key from the same code', async () => {
  const T = load();
  const r = await T.prepare('L' + 'ABCDE23456'), other = await T.prepare('ZZZZZ23456');
  const box = await T.seal(r, { k: 'hi', n: 'x' });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await T.unseal(r, box))), { k: 'hi', n: 'x' });
  await assert.rejects(T.unseal(other, box));
});
