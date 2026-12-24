// The real page on two made-up devices, for tests/sync-browser.test.js: EVE's login page, its token answer and the store of the
// sync stand on this computer (the store with its own code, server/sync/worker.js). The login leaves the page and comes back as
// on the web. Pilots, ids and settings are nobody's. /next?id= says which character EVE's login gives next; /say and /hear let
// the two browsers wait for each other; /world changes the list of members.
'use strict';
const http = require('node:http');
const { start } = require('./asset-page');
const { read } = require('./helpers');
const { setup } = require('./sync-setup');

const PILOTS = { 90000001: 'Olga Sample', 90000002: 'Bo Sample', 90000003: 'Cyn Sample' };

function mock() {   // everything outside: made-up answers, no network
  const real = window.fetch.bind(window), PILOTS = window.PILOTS;
  window.fetch = async (url, opt) => {
    const u = String((url && url.url) || url), json = (b) => new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json' } });
    if (/characters\/affiliation/.test(u)) return json(JSON.parse(opt.body).map((id) => ({ character_id: id, corporation_id: 98000001 })));
    if (/universe\/names/.test(u)) return json(JSON.parse(opt.body).map((id) => ({ id, name: PILOTS[id] || 'Pilot ' + id, category: 'character' })));
    if (/banners\.json/.test(u)) return json({ v: 1, items: [], notices: [], unlimited: [{ kind: 'character', id: 90000001, tier: 'Ruby', from: '2020-01-01' }] });
    if (/^(https?:)?\/\//.test(u) && !u.startsWith(location.origin)) throw new TypeError('no network here');
    return real(url, opt);
  };
  const get = (p) => real('/' + p, { cache: 'no-store' }).then((r) => r.text()), nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
  // real time: what the crypto threads do does not hold the browser's virtual clock, a request does
  const until = async (f, what, n) => { for (let i = 0; i < (n || 900); i++) { const v = await f(); if (v) return v; await get('tick'); await nap(12); } throw Error('waited for ' + what); };
  window.dev = { get, nap, until, say: (k, v) => get('say?k=' + k + '&v=' + encodeURIComponent(v == null ? '1' : v)), hear: (k) => until(() => get('hear?k=' + k), k, 4000),
    kept: (k) => JSON.parse(localStorage.getItem('wcmap:' + k)), keep: (k, v) => localStorage.setItem('wcmap:' + k, JSON.stringify(v)) };
}

// before(): runs ahead of the page's scripts, again after each return from the login. pages: more files by name
async function open(before, pages) {
  const s = await setup(), said = {}, codes = {}; let next = 90000001;
  s.world.members = [{ kind: 'character', id: 90000001, tier: 'Ruby', from: '2020-01-01' }];
  const js = (body) => ({ type: 'application/javascript; charset=utf-8', body }), site = 'http://HOST/map.html';
  const sso = read('app/sso.js').replace("var CALLBACK = 'https://catseye-eve.github.io/CatsEye/'", "var CALLBACK = location.origin + '/map.html'").replace("var LOGIN = 'https://login.eveonline.com/v2/oauth/'", "var LOGIN = location.origin + '/eve/'");
  const inner = await start(Object.assign({ 'mock-assets.js': js(''), 'app/sso.js': js(sso), 'app/sync.js': js(read('app/sync.js').replace(/var STORE = '[^']+'/, "var STORE = location.origin + '/store'")),
    'net.js': js('window.PILOTS = ' + JSON.stringify(PILOTS) + ';(' + mock.toString() + ')()'), 'before.js': js('(' + before.toString() + ')()'), tick: { type: 'text/plain', body: '.' } }, pages), ['net.js', 'before.js']);
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://' + req.headers.host), q = u.searchParams, end = (code, body, head) => { res.writeHead(code, Object.assign({ 'Cache-Control': 'no-store' }, head)); res.end(body || ''); };
    let b = ''; if (req.method === 'POST') for await (const x of req) b += x;
    if (u.pathname.startsWith('/store/')) { const r = await s.raw(u.pathname.slice(7), req.headers.authorization, req.method === 'POST' ? b : undefined); return end(r.status, await r.text(), { 'Content-Type': 'application/json' }); }
    if (u.pathname === '/eve/authorize') { const c = 'c' + Object.keys(codes).length; codes[c] = { id: +(said['id' + (/d=(\w+)/.exec(req.headers.cookie || '') || [])[1]] || next), scp: q.get('scope').split(' ') }; return end(302, '', { Location: q.get('redirect_uri') + '?code=' + c + '&state=' + q.get('state') }); }
    if (u.pathname === '/eve/token') { const f = new URLSearchParams(b), c = codes[f.get('code') || f.get('refresh_token')]; return end(200, JSON.stringify({ access_token: await s.token(c.id, { name: PILOTS[c.id], scp: c.scp.length > 1 ? c.scp : c.scp[0] }), refresh_token: f.get('code') || f.get('refresh_token'), expires_in: 1199 }), { 'Content-Type': 'application/json' }); }
    if (u.pathname === '/next') { next = said['id' + q.get('d')] = +q.get('id'); return end(200, 'ok'); }
    if (u.pathname === '/say') { said[q.get('k')] = q.get('v'); return end(200, 'ok'); }
    if (u.pathname === '/hear') return end(200, said[q.get('k')] || '');
    if (u.pathname === '/world') { s.world.members = q.get('on') === '1' ? [{ kind: 'character', id: 90000001, tier: 'Ruby', from: '2020-01-01' }] : []; s.P.reset(); return end(200, 'ok'); }
    if (u.pathname === '/device') return end(200, '<!doctype html><meta charset="utf-8"><body style="margin:0"><output id="result" hidden></output><iframe style="border:0;display:block" width="' + (+q.get('w')) + '" height="' + (+q.get('h') || 844) + '" src="/map.html' + '"></iframe>', { 'Content-Type': 'text/html', 'Set-Cookie': ['d=' + q.get('d') + '; Path=/', 'opt=' + encodeURIComponent(u.search) + '; Path=/'] });
    inner.emit('request', req, res);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  // a device that is there already: a bundle made by the app's own code. Returns the code
  const other = async (kept, chars) => {
    const file = require.resolve('../app/sync.js'); delete require.cache[file];
    const S = require(file), m = new Map(Object.entries(kept)); delete require.cache[file];
    S.init({ load: (k) => (m.has(k) ? structuredClone(m.get(k)) : null), save: (k, v) => m.set(k, structuredClone(v)), drop: (k) => m.delete(k), applied() {}, sso: () => null, lang: () => 'en', fetch: (u, o) => s.raw(u.split('/').pop(), o.headers.Authorization, o.body) });
    const code = await S.begin(await s.token(90000001)); for (const id of chars || []) await S.mine('add', { token: await s.token(id) });
    said.code = code; return { code, S, m };
  };
  return { url: 'http://127.0.0.1:' + server.address().port, close() { server.close(); server.closeAllConnections(); inner.close(); }, s, said, other };
}
module.exports = { open, PILOTS };
