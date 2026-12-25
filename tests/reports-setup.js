// for the tests of the reports (reports-store, optell, optell-browser): the store's own code (server/reports/worker.js) over a
// database in memory, with logins signed by a key made here instead of CCP's
'use strict';
let sqlite = null; try { sqlite = require('node:sqlite'); } catch (e) { /* an older Node: those tests are skipped */ }
const FAMOUS = [92000001, 92000002, 92000003];
const b64 = (x) => Buffer.from(x).toString('base64url');
const load = async () => (await import('../server/reports/worker.js')).default;

// what the Worker uses of D1, over node:sqlite
function d1() {
  const db = new sqlite.DatabaseSync(':memory:');
  const st = (q, a = []) => ({
    bind: (...v) => st(q, v),
    all: async () => ({ results: db.prepare(q).all(...a).map((r) => ({ ...r })) }),
    first: async () => { const r = db.prepare(q).get(...a); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(db.prepare(q).run(...a).changes) } }), _run() { return { meta: { changes: Number(db.prepare(q).run(...a).changes) } }; }
  });
  return { prepare: (q) => st(q), batch: async (l) => l.map((s) => s._run()), db };
}
async function setup(NOW = Date.UTC(2026, 11, 24, 12)) {
  const W = await load(), P = W.parts; P.reset();
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = Object.assign(await crypto.subtle.exportKey('jwk', pair.publicKey), { kid: 'K', alg: 'RS256' }), asked = [];
  const get = async (u) => { asked.push(u); return /jwks/.test(u) ? new Response(JSON.stringify({ keys: [jwk] })) : new Response(`/* list */ window.WC_KNOWN={"fc":[${FAMOUS[0]},${FAMOUS[1]}],"media":{"${FAMOUS[2]}":[["s","x"]]}};`); };
  const token = async (id, over = {}, key = pair.privateKey) => {
    const body = Object.assign({ sub: 'CHARACTER:EVE:' + id, iss: 'https://login.eveonline.com', aud: [P.CLIENT, 'EVE Online'], exp: NOW / 1000 + 900, scp: 'publicData', name: 'Pilot' }, over), d = b64(JSON.stringify({ alg: 'RS256', kid: 'K', typ: 'JWT' })) + '.' + b64(JSON.stringify(body));
    return d + '.' + b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(d))));
  };
  const env = { DB: sqlite && d1() };
  const call = async (path, tok, body, now = NOW) => { const r = await P.handle(new Request('https://store.example' + path, body === undefined ? {} : { method: 'POST', headers: tok ? { Authorization: 'Bearer ' + tok } : {}, body: typeof body === 'string' ? body : JSON.stringify(body) }), env, now, get); return { status: r.status, j: r.status === 204 ? null : await r.json(), head: r.headers }; };
  return { P, token, call, env, asked, pair, get, boss: () => token(P.OWNER, { scp: ['publicData', P.MINE], exp: Date.now() / 1000 + 900 + Math.max(0, NOW - Date.now()) / 1000 }) };
}
module.exports = { sqlite, setup, load, b64, FAMOUS };
