// "My assets" said "needs access" for a character that had just given it. app/sso.js must take the scopes on file
// over an older token in memory (a login in another tab), and a refresh that was already running must not overwrite
// that login. app/assets.js must not call an ESI 403 "needs access" for a character whose token has the scope.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers.js');

const CLIENT_ID = /CLIENT_ID = '([0-9a-f]+)'/.exec(read('app/sso.js'))[1];
const ASSETS = 'esi-assets.read_assets.v1', WALLET = 'esi-wallet.read_character_wallet.v1';
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (id, scp, n) => b64url({ alg: 'none' }) + '.' + b64url({
  aud: [CLIENT_ID, 'EVE Online'], iss: 'https://login.eveonline.com', sub: 'CHARACTER:EVE:' + id, name: 'Pilot ' + id,
  scp, exp: Math.floor(Date.now() / 1000) + 1200, n
}) + '.sig';
function fakeResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, headers: { get: () => null },
    json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) };
}
// app/sso.js with character 5 on file; the token endpoint answers each refresh token with the scopes in grants[rt]
function loadSso(grants, opt) {
  opt = opt || {};
  const store = new Map([['wcmap:sso', JSON.stringify({ cur: 5, chars: [{ id: 5, name: 'Pilot 5', rt: 'old', scp: [ASSETS] }], extra: [] })]]);
  const calls = { tokens: [], esi: [] };
  const fetch = (url, o) => {
    if (url.startsWith('https://login.eveonline.com/')) {
      const rt = decodeURIComponent(/refresh_token=([^&]*)/.exec(o.body)[1]);
      calls.tokens.push(rt);
      const answer = () => fakeResponse(200, { access_token: jwt(5, grants[rt], calls.tokens.length), refresh_token: rt, expires_in: 1199 });
      return opt.slow && rt === 'old' ? new Promise((ok) => { opt.slow(); ok(answer()); }) : Promise.resolve(answer());
    }
    calls.esi.push(o.headers.Authorization);
    return Promise.resolve(fakeResponse(200, []));
  };
  const ctx = {
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    addEventListener() {}, location: { href: 'https://catseye-eve.github.io/CatsEye/' },
    crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, URL, URLSearchParams, setTimeout, clearTimeout, Promise, JSON, fetch
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/sso.js'), ctx);
  // another tab logs character 5 in again with asset and wallet access
  const otherTab = () => store.set('wcmap:sso', JSON.stringify({ cur: 5, chars: [{ id: 5, name: 'Pilot 5', rt: 'new', scp: [ASSETS, WALLET] }], extra: [ASSETS, WALLET] }));
  return { S: ctx.WCSSO, calls, otherTab, stored: () => JSON.parse(store.get('wcmap:sso')).chars[0] };
}

test('a login in another tab counts at once, and the older token in memory is replaced on its next use', async () => {
  const t = loadSso({ old: [ASSETS], new: [ASSETS, WALLET] });
  await t.S.esi('/characters/5/assets/');
  assert.strictEqual(t.S.has(WALLET, 5), false);
  t.otherTab();
  assert.strictEqual(t.S.has(WALLET, 5), true);
  await t.S.esi('/characters/5/wallet/');
  assert.deepStrictEqual(t.calls.tokens, ['old', 'new']);
  assert.notStrictEqual(t.calls.esi[0], t.calls.esi[1]);
  // and once renewed, the token is kept (no new refresh on every read)
  await t.S.esi('/characters/5/wallet/transactions/');
  assert.strictEqual(t.calls.tokens.length, 2);
});

test('a refresh that was running when the other tab logged in does not overwrite that login', async () => {
  let t;
  t = loadSso({ old: [ASSETS], new: [ASSETS, WALLET] }, { slow: () => t.otherTab() });
  await t.S.esi('/characters/5/assets/');
  assert.deepStrictEqual(t.calls.tokens, ['old', 'new']);
  assert.strictEqual(t.stored().rt, 'new');
  assert.deepStrictEqual(Array.from(t.stored().scp), [ASSETS, WALLET]);
  assert.strictEqual(t.S.has(WALLET, 5), true);
});

// app/assets.js with one character whose token has every scope, and ESI answering 403 for its assets and wallet
function loadAssets() {
  const A = {
    chars: () => [{ id: 7, name: 'Hauler', bad: false }],
    has: () => true,
    renew: () => Promise.resolve('t'),
    esi: (path) => {
      if (/orders/.test(path)) return Promise.resolve({ body: [] });
      return Promise.reject(Object.assign(new Error('ESI 403'), { status: 403, detail: 'Forbidden for this character' }));
    }
  };
  const ctx = {
    setTimeout: (f) => { setImmediate(f); return 0; }, clearTimeout() {}, setInterval() { return 0; },
    Promise, JSON, Date, Math, localStorage: { getItem: () => null, setItem() {} },
    WCNet: { fetch: () => Promise.reject(new Error('offline')) }, module: { exports: {} }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/assets.js'), ctx);
  const W = ctx.module.exports;
  W.init({ sso: () => A, stations: () => Promise.resolve(() => null) });
  return W;
}

test('an ESI 403 for a character that has the scope is a read error with ESI\'s words, not "needs access"', async () => {
  const W = loadAssets();
  const sum = await W.load(true);
  assert.strictEqual(sum.chars[0].state, 'err');
  assert.match(sum.chars[0].why, /^ESI 403: Forbidden for this character/);
  const w = await W.wallet(true);
  assert.strictEqual(w.chars[0].state, 'err');
  assert.match(w.chars[0].why, /^ESI 403/);
});

test('a character whose token lacks the scope still asks for it', async () => {
  const W = loadAssets();
  const A = { chars: () => [{ id: 7, name: 'Hauler', bad: false }], has: () => false, esi: () => Promise.reject(new Error('no read')) };
  W.init({ sso: () => A, stations: () => Promise.resolve(() => null) });
  const sum = await W.load(true);
  assert.strictEqual(sum.chars[0].state, 'scope');
});
