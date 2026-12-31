// for the tests of the sync (sync-store, sync, sync-browser): the store's own code (server/sync/worker.js) over a database in
// memory, with logins signed by a key made here instead of CCP's, and a made-up list of members
'use strict';
const { sqlite, b64 } = require('./reports-setup');

function d1() {   // what the Worker uses of D1, over node:sqlite; a batch is one transaction, as there
  const db = new sqlite.DatabaseSync(':memory:'), bound = (a) => (a.length ? a : []);
  const st = (q, a = []) => ({
    bind: (...v) => st(q, v),
    all: async () => ({ results: db.prepare(q).all(...bound(a)).map((r) => ({ ...r })) }),
    first: async () => { const r = db.prepare(q).get(...bound(a)); return r ? { ...r } : null; },
    run: async () => ({ meta: { changes: Number(db.prepare(q).run(...bound(a)).changes) } }),
    _run: () => ({ meta: { changes: Number(db.prepare(q).run(...bound(a)).changes) } })
  });
  return { prepare: (q) => st(q), db, batch: async (l) => { db.exec('BEGIN'); try { const r = l.map((s) => s._run()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
async function setup() {
  const W = (await import('../server/sync/worker.js')).default, P = W.parts; P.reset();
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = Object.assign(await crypto.subtle.exportKey('jwk', pair.publicKey), { kid: 'K', alg: 'RS256' });
  // world: what the outside says. members: rows of the list, corp: {character: corporation}, down: addresses that do not answer
  const world = { members: [{ kind: 'character', id: 90000001, tier: 'Ruby', from: '2020-01-01' }], corp: {}, down: null, asked: [] };
  const get = async (u, o) => {
    world.asked.push(u);
    if (world.down && world.down.test(u)) throw new Error('down');
    if (/jwks/.test(u)) return new Response(JSON.stringify({ keys: [jwk] }));
    if (/corporations\//.test(u)) return new Response(JSON.stringify({ ceo_id: world.ceo }));
    if (/affiliation/.test(u)) return new Response(JSON.stringify(JSON.parse(o.body).map((id) => ({ character_id: id, corporation_id: world.corp[id] || 98000099 }))));
    return new Response(JSON.stringify({ items: [], unlimited: world.members }));
  };
  const token = async (id, over = {}, at = Date.now()) => {
    const body = Object.assign({ sub: 'CHARACTER:EVE:' + id, iss: 'https://login.eveonline.com', aud: [P.CLIENT, 'EVE Online'], exp: Math.floor(at / 1000) + 900, scp: ['publicData', 'esi-ui.write_waypoint.v1'], name: 'Pilot ' + id, owner: 'owner-of-' + id }, over);
    const d = b64(JSON.stringify({ alg: 'RS256', kid: 'K' })) + '.' + b64(JSON.stringify(body));
    return d + '.' + b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(d))));
  };
  const env = { DB: d1() };
  const raw = (path, auth, body, at = Date.now()) => P.handle(new Request('https://store.example/' + path, body === undefined ? {} : { method: 'POST', headers: auth ? { Authorization: auth } : {}, body: typeof body === 'string' ? body : JSON.stringify(body) }), env, at, get);
  const call = async (...a) => { const r = await raw(...a), j = r.status === 204 ? {} : await r.json(); return Object.assign({ status: r.status }, j); };
  return { P, world, token, env, raw, call, get };
}
module.exports = { sqlite, setup };
