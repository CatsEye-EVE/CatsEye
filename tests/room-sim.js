// Several browsers in one locked or open room, inside this process: app/draw.js as it is, a relay that hands every message
// to everyone, made-up EVE logins signed with a key of our own. Used by tests/room-members.test.js. Time runs FAST times faster.
'use strict';
const vm = require('node:vm');
const path = require('node:path');
const fs = require('node:fs');
const R = require('../app/roomlock.js');
const FAST = 20, CLIENT = 'c'.repeat(32), S = globalThis.crypto.subtle;
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function until(f, what, ms = 6000) { for (const t = Date.now(); Date.now() - t < ms; await wait(5)) if (await f()) return; throw new Error('timeout: ' + what); }

async function world(o = {}) {
  const src = fs.readFileSync(o.draw || path.join(__dirname, '..', 'app', 'draw.js'), 'utf8');
  const kp = await S.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwks = { keys: [Object.assign(await S.exportKey('jwk', kp.publicKey), { kid: 'k1', alg: 'RS256' })] };
  let n = 0;
  const token = async (c) => { const d = b64({ alg: 'RS256', kid: 'k1' }) + '.' + b64({ iss: 'https://login.eveonline.com', aud: [CLIENT, 'EVE Online'], sub: 'CHARACTER:EVE:' + c.id, name: c.name, jti: 'j' + (++n), iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 1199 }); return d + '.' + Buffer.from(await S.sign('RSASSA-PKCS1-v1_5', kp.privateKey, Buffer.from(d))).toString('base64url'); };
  const people = {}, wires = [], log = [], timers = [];
  const relay = (from, topic, bytes) => { log.push({ topic, bytes }); wires.forEach((w) => { if (w.topic === topic && w !== from) setTimeout(() => w.on && w.on(bytes), 1); }); };

  function browser(c, kept = {}) {   // c: {id, name, corp} or null for nobody logged in
    if (c) people[c.id] = c;
    const store = JSON.parse(JSON.stringify(kept)), later = (f, ms) => { const t = setTimeout(f, ms / FAST); timers.push(t); return t; }, every = (f, ms) => { const t = setInterval(f, ms / FAST); timers.push(t); return t; };
    const ctx = { document: { getElementById: () => null, addEventListener() {} }, location: { hash: '' }, crypto: globalThis.crypto, TextEncoder, TextDecoder, console, setTimeout: later, clearTimeout, setInterval: every, clearInterval, confirm: () => true,
      WCSSO: { CLIENT_ID: CLIENT, available: () => true, on() {}, pass: { current: () => c && { id: c.id, name: c.name }, token: () => (c ? token(c) : Promise.reject(new Error('login'))) } },
      WCRoomLock: Object.assign({}, R, { jwks: async () => jwks, names: async () => [], affiliation: async (l) => l.filter((i) => people[i]).map((i) => ({ character_id: i, corporation_id: people[i].corp || 0, alliance_id: 0 })) }) };
    ctx.window = ctx;
    const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('draw.js changed: ' + a); return [i, j]; };
    const [i, j] = cut('  function mqtt(', '  // ---------- room: session');
    const code = (src.slice(0, i) + '  function mqtt(url, id, topic, on, state) { return window.wire(topic, on, state); }\n\n' + src.slice(j))
      .replace('  window.WCDraw = {', '  window.T = { api: function (a) { api = a; }, room: function () { return room; }, join: join, leave: leave, createLocked: createLocked, give: give, dropEntry: dropEntry, audit: audit, send: send, sendLobby: sendLobby, handle: handle, sealK: sealK, addShape: addShape, mine: function () { return st.mine; }, eraseAt: eraseAt, undo: undo };\n  window.WCDraw = {');
    ctx.wire = (topic, on, state) => { const w = { topic, on }; wires.push(w); setTimeout(() => state('live'), 1); return { pub: (b) => relay(w, topic, b), sub() {}, unsub() {}, close() { w.on = null; const k = wires.indexOf(w); if (k >= 0) wires.splice(k, 1); } }; };
    vm.runInNewContext(code, ctx);
    ctx.T.api({ load: (k, d) => (k in store ? JSON.parse(JSON.stringify(store[k])) : d), save: (k, v) => { store[k] = JSON.parse(JSON.stringify(v)); }, toScreen: (x, y) => ({ x, y }), redraw() {}, canNet: true, t: (k) => k });
    const T = ctx.T;
    return { T, ctx, store, char: c, room: () => T.room(), lk: () => T.room() && T.room().lk, live: () => T.room() && T.room().st === 'live',
      inside: () => !!(T.room() && T.room().lk && T.room().lk.key && T.room().lk.dsE === T.room().lk.e),
      sees: () => Object.values(T.room().peers).filter((p) => p.w).map((p) => p.w.name).sort(),
      peer: (name) => Object.entries(T.room().peers).filter(([, p]) => p.w && p.w.name === name).map(([u, p]) => Object.assign({ u }, p))[0] };
  }
  return { browser, token, log, relay, until, wait, R, FAST, end() { timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); wires.length = 0; } };
}
module.exports = { world };
