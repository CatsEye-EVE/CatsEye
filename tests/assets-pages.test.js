// "My assets": a long asset list whose pages ESI refuses. ESI's rate limit (429) must be waited out as long as ESI
// asks, with every read of that list held back meanwhile; a refused token (401) costs 5 of the limit's tokens, so it
// is tried a few times only; and a read that runs out of time is really stopped.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers.js');

// app/assets.js on a fake clock: a timer moves the clock on by its delay and runs at once
function loadAssets(A) {
  const clock = { now: 1.7e12, waits: [] };
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.now); } static now() { return clock.now; } }
  const ctx = {
    setTimeout: (f, ms) => { clock.waits.push(ms || 0); clock.now += ms || 0; setImmediate(f); return 0; }, clearTimeout() {}, setInterval() { return 0; },
    Promise, JSON, Date: FakeDate, Math, localStorage: { getItem: () => null, setItem() {} },
    WCNet: { fetch: () => Promise.reject(new Error('offline')) }, module: { exports: {} }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/assets.js'), ctx);
  const W = ctx.module.exports;
  W.init({ sso: () => A, stations: () => Promise.resolve(() => null) });
  A.clock = clock;
  A.W = W;
  return W;
}
// one character with a list of 4 pages; answer(page, try) gives an error to throw, or nothing for the page's rows
function fakeLogin(answer) {
  const A = { renewed: 0, reads: {}, log: [] };
  A.chars = () => [{ id: 7, name: 'Hauler', bad: false }];
  A.has = (scope) => scope !== 'esi-markets.read_character_orders.v1';
  A.renew = () => { A.renewed++; return Promise.resolve('t'); };
  A.esi = (path) => {
    const m = /assets\/(?:\?page=(\d+))?$/.exec(path), page = m && m[1] ? +m[1] : 1;
    A.reads[page] = (A.reads[page] || 0) + 1;
    A.log.push({ page, at: A.clock.now });
    const e = answer(page, A.reads[page], A);
    if (e) return Promise.reject(e);
    const rows = Array.from({ length: 3 }, (_, i) => ({ item_id: page * 100 + i, type_id: 34, quantity: 1, location_id: 60003760, location_flag: 'Hangar' }));
    return Promise.resolve({ body: rows, expires: 1e13, pages: 4 });
  };
  return A;
}
const err = (status, more) => Object.assign(new Error('ESI ' + status), { status }, more || {});

test('ESI\'s rate limit is waited out as long as ESI asks, and the wait uses up no try', async () => {
  // page 3 is refused seven times in a row, each time with "come back in 2 minutes"
  const A = fakeLogin((page, n) => (page === 3 && n <= 7 ? err(429, { wait: 120e3 }) : null));
  const sum = await loadAssets(A).load(true);
  const ch = sum.chars[0];
  assert.strictEqual(ch.missed, 0);
  assert.strictEqual(ch.items, 12);
  assert.strictEqual(A.reads[3], 8);
  // each read of page 3 came only after ESI's wait (2 minutes and a second)
  const p3 = A.log.filter((x) => x.page === 3).map((x) => x.at);
  for (let i = 1; i < p3.length; i++) assert.ok(p3[i] - p3[i - 1] >= 121e3, 'read ' + i + ' came early');
});

test('while ESI asks to wait, no other page of that list is read', async () => {
  // page 2 is told to come back in 5 minutes; page 4 fails once at the same time and must not be read again before then
  let held = 0;
  const A = fakeLogin((page, n, A) => {
    if (page === 2 && n === 1) { held = A.clock.now + 300e3; return err(429, { wait: 300e3 }); }
    if (page === 4 && n === 1) return err(503);
    return null;
  });
  const sum = await loadAssets(A).load(true);
  assert.strictEqual(sum.chars[0].missed, 0);
  assert.ok(held > 0);
  const p4 = A.log.filter((x) => x.page === 4);
  assert.strictEqual(p4.length, 2);
  assert.ok(p4[1].at >= held, 'page 4 was read during the wait');
});

test('a rate limit with no readable wait holds 1, then 2 minutes', async () => {
  const A = fakeLogin((page, n) => (page === 2 && n <= 2 ? err(429) : null));
  const sum = await loadAssets(A).load(true);
  assert.strictEqual(sum.chars[0].missed, 0);
  const p2 = A.log.filter((x) => x.page === 2).map((x) => x.at);
  assert.ok(p2[1] - p2[0] >= 60e3 && p2[1] - p2[0] < 120e3);
  assert.ok(p2[2] - p2[1] >= 120e3 && p2[2] - p2[1] < 240e3);
});

test('a rate limit that never lifts ends after about 20 minutes, the page counted missing', async () => {
  const A = fakeLogin((page) => (page === 2 ? err(429, { wait: 900e3 }) : null));
  const sum = await loadAssets(A).load(true);
  assert.strictEqual(sum.chars[0].missed, 1);
  assert.strictEqual(sum.chars[0].missWhy, 'ESI 429');
});

test('a page ESI keeps refusing (401) is tried 3 times, then twice on the late try', async () => {
  const A = fakeLogin((page) => (page === 2 ? err(401, { detail: 'token is not valid' }) : null));
  const sum = await loadAssets(A).load(true);
  assert.strictEqual(sum.chars[0].missed, 1);
  assert.strictEqual(A.reads[2], 5);
  assert.strictEqual(A.renewed, 1);
});

test('a refused token is not tried again once the rate limit is nearly used up', async () => {
  const A = fakeLogin((page) => (page === 2 ? err(401, { left: 10 }) : null));
  const sum = await loadAssets(A).load(true);
  assert.strictEqual(sum.chars[0].missed, 1);
  assert.strictEqual(A.reads[2], 2);   // once, and once more on the late try
});

test('the loading line gets ESI\'s last refusal, and how long ESI asked us to wait', async () => {
  const seen = [];
  const A = fakeLogin((page, n, A) => {
    if (page === 2 && n === 2) seen.push(A.W.progress('assets'));
    if (page === 3 && n === 2) seen.push(A.W.progress('assets'));
    if (page === 2 && n === 1) return err(401);
    if (page === 3 && n === 1) return err(429, { wait: 60e3 });
    return null;
  });
  const sum = await loadAssets(A).load(true);
  assert.strictEqual(sum.chars[0].missed, 0);
  assert.ok(seen.some((p) => /^ESI (401|429)$/.test(p.why)), JSON.stringify(seen));
  // a wait in progress is counted down
  A.clock.now = 0;
  assert.ok(A.W.progress('assets').wait >= 0);
});

// app/sso.js in a page of its own: one logged-in character (id 5) and a fake network
function loadSso(network) {
  const CLIENT_ID = /CLIENT_ID = '([0-9a-f]+)'/.exec(read('app/sso.js'))[1];
  const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const jwt = b64url({ alg: 'none' }) + '.' + b64url({ aud: [CLIENT_ID], iss: 'https://login.eveonline.com', sub: 'CHARACTER:EVE:5', name: 'P',
    scp: ['esi-assets.read_assets.v1'], exp: Math.floor(Date.now() / 1000) + 1200 }) + '.sig';
  const store = new Map([['wcmap:sso', JSON.stringify({ cur: 5, chars: [{ id: 5, name: 'P', rt: 'rt0', scp: [] }], extra: [] })]]);
  const ctx = {
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    addEventListener() {}, location: { href: 'https://catseye-eve.github.io/CatsEye/' }, AbortController,
    crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, URL, URLSearchParams, setTimeout, clearTimeout, Promise, JSON,
    fetch: (url, o) => (url.startsWith('https://login.eveonline.com/')
      ? Promise.resolve(res(200, { access_token: jwt, refresh_token: 'rt1', expires_in: 1199 })) : network(url, o))
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/sso.js'), ctx);
  return ctx.WCSSO;
}
function res(status, body, headers) {
  const h = new Map(Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
  return { ok: status >= 200 && status < 300, status, headers: { get: (k) => (h.has(k.toLowerCase()) ? h.get(k.toLowerCase()) : null) },
    json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) };
}

test('a read that runs out of time is stopped, not left open', async () => {
  let signal = null;
  const S = loadSso((url, o) => { signal = o.signal; return new Promise(() => {}); });
  await assert.rejects(S.esi('/characters/5/assets/?page=2', { timeout: 50 }), /timeout/);
  assert.ok(signal && signal.aborted);
});

test('the tokens left in ESI\'s rate limit come with an answer and with a refusal', async () => {
  let n = 0;
  const S = loadSso(() => (n++ === 0 ? res(200, [1], { 'x-ratelimit-remaining': 1700 }) : res(429, { error: 'too many' }, { 'x-ratelimit-remaining': 0, 'retry-after': 30 })));
  const r = await S.esi('/characters/5/assets/');
  assert.strictEqual(r.left, 1700);
  await assert.rejects(S.esi('/characters/5/assets/?page=2'), (e) => e.status === 429 && e.left === 0 && e.wait === 30e3);
});

test('a growing journal retries once and keeps partial fees without claiming coverage', async () => {
  for (const stable of [false, true]) {
    const A = fakeLogin(() => null);
    let starts = 0;
    A.esi = async (path) => {
      if (!path.includes('/journal/')) return { body: [] };
      const page = Number(path.split('?page=')[1] || 1);
      if (page === 1) starts++;
      const pages = page === 1 && !(stable && starts === 2) ? 2 : 3;
      return { pages, expires: 1e13 + page * 1000, body: [{ id: page, ref_type: 'transaction_tax', amount: -10 }] };
    };
    const w = await loadAssets(A).wallet(true);
    assert.equal(starts, 2);
    assert.equal(!!w.feeOk[7], stable);
    assert.equal(w.fees.length, stable ? 3 : 2);
  }
});

test('ESI stops stalled success and error bodies and releases the read for retry', async () => {
  for (const status of [200, 503]) {
    let signal, calls = 0;
    const S = loadSso((url, o) => {
      if (calls++) return res(200, [7]);
      signal = o.signal;
      const r = res(status);
      r.json = r.text = () => new Promise((resolve, reject) => {
        const guard = setTimeout(() => reject(new Error('body still waiting')), 500);
        signal.addEventListener('abort', () => { clearTimeout(guard); reject(new Error('aborted')); });
      });
      return r;
    });
    const readPage = () => S.esi('/characters/5/assets/', { timeout: 20 });
    await assert.rejects(readPage(), (e) => status === 200 ? e.message === 'timeout' : e.status === 503);   // a refusal keeps its status
    assert.ok(signal.aborted);
    assert.deepEqual((await readPage()).body, [7]);
    assert.equal(calls, 2);
  }
});

test('a large ESI body can take longer than the header timeout', async () => {
  const S = loadSso(() => {
    const r = res(200);
    r.json = () => new Promise(resolve => setTimeout(() => resolve([7]), 45));
    return r;
  });
  assert.deepEqual((await S.esi('/characters/5/assets/', { timeout: 30 })).body, [7]);
});
