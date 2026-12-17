// ESI /universe/names: ids asked for close together go in one call, an outage is not split into hundreds of calls
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const js = read('app/map.js');
const fn = (name) => { const m = new RegExp('\\n  function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}').exec(js); assert.ok(m, name); return m[0]; };

function asker(answer) {
  const calls = [];
  const esiPost = (path, list) => { calls.push(list.slice()); return answer(list); };
  // eslint-disable-next-line no-new-func
  const namesAsk = new Function('esiPost', fn('namesAsk') + '\nreturn namesAsk;')(esiPost);
  return { calls, namesAsk };
}
const fail = (status) => Promise.reject(Object.assign(new Error('ESI ' + status), status ? { status } : {}));
const ids = Array.from({ length: 1000 }, (_, k) => 90000000 + k);

test('an outage (5xx, timeout, error limit) is one call, and the ids wait for a later try', async () => {
  for (const st of [502, 503, 420, 429, 0]) {
    const { calls, namesAsk } = asker(() => fail(st));
    let later = null, bad = null;
    await namesAsk(ids, () => {}, (b) => { bad = b; }, (l) => { later = l; });
    assert.strictEqual(calls.length, 1, 'status ' + st);
    assert.strictEqual(later.length, 1000);
    assert.strictEqual(bad, null);
  }
});

test('a 404 (one unknown id) splits the call until the bad id is alone', async () => {
  const BAD = ids[637], got = [];
  const { calls, namesAsk } = asker((list) => list.includes(BAD) ? fail(404) : Promise.resolve(list.map((id) => ({ id, name: 'n' + id, category: 'character' }))));
  let bad = [];
  await namesAsk(ids, (x) => got.push(x.id), (b) => { bad = bad.concat(b); }, () => assert.fail('no outage'));
  assert.deepStrictEqual(bad, [BAD]);
  assert.strictEqual(got.length, 999);
  assert.ok(calls.length <= 2 * Math.ceil(Math.log2(1000)) + 1, calls.length + ' calls');
});

test('names asked for close together wait a moment and go in one call; the store is written at most every 5 s', () => {
  assert.match(fn('needNames'), /if \(add && !nameTimer\) nameTimer = setTimeout\(nameRun, NAME_GATHER_MS\)/);
  assert.match(fn('nameRun'), /ids\.filter\(function \(id\) \{ return nameWait\[id\] === 0; \}\), 3600000\)/, 'ids a good answer left out wait an hour, no loop');
  assert.ok(!/save\('names'/.test(fn('nameRun')), 'nameRun does not write the 4000-name store itself');
  assert.match(fn('namesSaveSoon'), /if \(!namesSaveT\) namesSaveT = setTimeout\(namesSaveNow, 5000\)/);
  assert.match(fn('namesSaveSoon'), /addEventListener\('pagehide', namesSaveNow\)/);
});
