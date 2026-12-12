// "My assets": ESI refusing (401) one page of a long asset list. app/sso.js must never let the browser's cache
// answer an ESI read, and app/assets.js reads refused pages again with a brand-new token.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers.js');

const CLIENT_ID = /CLIENT_ID = '([0-9a-f]+)'/.exec(read('app/sso.js'))[1];
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (id, n) => b64url({ alg: 'none' }) + '.' + b64url({
  aud: [CLIENT_ID, 'EVE Online'], iss: 'https://login.eveonline.com', sub: 'CHARACTER:EVE:' + id, name: 'Pilot ' + id,
  scp: ['esi-assets.read_assets.v1'], exp: Math.floor(Date.now() / 1000) + 1200, n
}) + '.sig';

function fakeResponse(status, body, headers) {
  const h = new Map(Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
  return { ok: status >= 200 && status < 300, status, headers: { get: (k) => (h.has(k.toLowerCase()) ? h.get(k.toLowerCase()) : null) },
    json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) };
}

// app/sso.js in a page of its own: one logged-in character (id 5) and a fake network
function loadSso(network) {
  const store = new Map([['wcmap:sso', JSON.stringify({ cur: 5, chars: [{ id: 5, name: 'Pilot 5', rt: 'rt0', scp: [] }], extra: [] })]]);
  const ctx = {
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    addEventListener() {}, location: { href: 'https://catseye-eve.github.io/CatsEye/' },
    crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, URL, URLSearchParams, setTimeout, clearTimeout, Promise, JSON,
    fetch: network
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/sso.js'), ctx);
  return ctx.WCSSO;
}
// a network where the token endpoint hands out a new token on every refresh
function tokenNetwork(onEsi) {
  const calls = { tokens: 0, esi: [] };
  const fetch = (url, o) => {
    if (url.startsWith('https://login.eveonline.com/')) {
      calls.tokens++;
      return Promise.resolve(fakeResponse(200, { access_token: jwt(5, calls.tokens), refresh_token: 'rt' + calls.tokens, expires_in: 1199 }));
    }
    calls.esi.push({ url, o });
    return Promise.resolve(onEsi(url, o, calls));
  };
  return { fetch, calls };
}

test('ESI reads never use the browser cache', async () => {
  const net = tokenNetwork(() => fakeResponse(200, [1], { expires: new Date(Date.now() + 3600e3).toUTCString() }));
  const S = loadSso(net.fetch);
  await S.esi('/characters/5/assets/?page=2');
  assert.strictEqual(net.calls.esi.length, 1);
  assert.strictEqual(net.calls.esi[0].o.cache, 'no-store');
  assert.match(net.calls.esi[0].o.headers.Authorization, /^Bearer /);
});

test('a 304 for a known ETag still keeps the stored answer', async () => {
  let n = 0;
  const net = tokenNetwork((url, o) => (n++ === 0 ? fakeResponse(200, ['a'], { etag: '"x"', expires: new Date(Date.now() - 1000).toUTCString() })
    : (assert.strictEqual(o.headers['If-None-Match'], '"x"'), fakeResponse(304, null, { expires: new Date(Date.now() + 60e3).toUTCString() }))));
  const S = loadSso(net.fetch);
  await S.esi('/characters/5/assets/');
  const r = await S.esi('/characters/5/assets/');
  assert.deepStrictEqual(Array.from(r.body), ['a']);
  assert.strictEqual(net.calls.esi[1].o.cache, 'no-store');
});

test('renew() gets a new token even when the one in hand still looks good', async () => {
  const seen = [];
  const net = tokenNetwork((url, o) => { seen.push(o.headers.Authorization); return fakeResponse(200, []); });
  const S = loadSso(net.fetch);
  await S.esi('/characters/5/wallet/');
  await new Promise((ok) => setTimeout(ok, 5100));   // renew() leaves a token got in the last 5 s alone
  await S.renew(5);
  await S.esi('/characters/5/assets/');
  assert.strictEqual(net.calls.tokens, 2);
  assert.notStrictEqual(seen[0], seen[1]);
});

// app/assets.js with a fake login (one character, a list of 4 pages) and no waiting between tries
function loadAssets(A) {
  const ctx = { setTimeout: (f) => setImmediate(f), clearTimeout() {}, Promise, JSON, Date, Math, localStorage: { getItem: () => null, setItem() {} },
    WCNet: { fetch: () => Promise.reject(new Error('offline')) }, module: { exports: {} } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/assets.js'), ctx);
  const W = ctx.module.exports;
  W.init({ sso: () => A, stations: () => Promise.resolve(() => null) });
  return W;
}
function fakeLogin(refuse) {
  const A = { token: 1, renewed: 0, reads: {} };
  A.chars = () => [{ id: 7, name: 'Hauler', bad: false }];
  A.has = (scope) => scope !== 'esi-markets.read_character_orders.v1';
  A.renew = () => { A.renewed++; A.token++; return Promise.resolve('t' + A.token); };
  A.esi = (path) => {
    const m = /assets\/(?:\?page=(\d+))?$/.exec(path), page = m && m[1] ? +m[1] : 1;
    A.reads[page] = (A.reads[page] || 0) + 1;
    if (refuse(page, A)) { const e = new Error('ESI 401'); e.status = 401; e.detail = 'token is not valid'; return Promise.reject(e); }
    const rows = Array.from({ length: 3 }, (_, i) => ({ item_id: page * 100 + i, type_id: 34, quantity: 1, location_id: 60003760, location_flag: 'Hangar' }));
    return Promise.resolve({ body: rows, expires: 1e13, pages: 4 });
  };
  return A;
}

test('a page ESI refuses with 401 is read again with a new token, and the list comes whole', async () => {
  // page 3 is refused for the first token only
  const A = fakeLogin((page, A) => page === 3 && A.token === 1);
  const sum = await loadAssets(A).load(true);
  const ch = sum.chars[0];
  assert.strictEqual(ch.state, 'ok');
  assert.strictEqual(ch.missed, 0);
  assert.strictEqual(ch.items, 12);
  assert.strictEqual(A.renewed, 1);
});

test('a page that ESI keeps refusing is counted as missing, with ESI\'s words', async () => {
  const A = fakeLogin((page) => page === 2);
  const sum = await loadAssets(A).load(true);
  const ch = sum.chars[0];
  assert.strictEqual(ch.state, 'ok');
  assert.strictEqual(ch.missed, 1);
  assert.strictEqual(ch.missWhy, 'ESI 401');
  assert.strictEqual(ch.missDetail, 'token is not valid');
  assert.strictEqual(ch.items, 9);
  assert.strictEqual(A.renewed, 1);
});

test('pages that fail for other reasons do not renew the token', async () => {
  const A = fakeLogin(() => false);
  const esi = A.esi;
  let once = true;
  A.esi = (path) => (once && /page=4/.test(path) ? (once = false, Promise.reject(Object.assign(new Error('ESI 503'), { status: 503 }))) : esi(path));
  const sum = await loadAssets(A).load(true);
  assert.strictEqual(sum.chars[0].missed, 0);
  assert.strictEqual(A.renewed, 0);
});
