// The real page with invented characters and assets, for tests/asset-tabs-browser.test.js: no login, no ESI.
// The ids are nobody's, so the portrait is EVE's grey one. ?many=1: twelve characters. window.release() lets the character that is still loading come in.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { read, ROOT } = require('./helpers');

function mock() {
  const JITA = 60003760, AMARR = 60008494, KEEP = 1000000000001, many = /many=1/.test(location.search);
  const item = (type, qty, loc, more) => Object.assign({ type_id: type, quantity: qty, location_id: loc || JITA, location_flag: 'Hangar' }, more);
  const PRICE = { 34: 5, 35: 12, 12005: 250e6, 28352: 2.5e9, 17738: 180e6, 40519: 900e6, 11129: 9e6, 28606: 1.1e9 };
  const P = [
    { id: 101, name: 'Aria Sample', isk: 1e9, items: [item(34, 1000), item(12005, 2), item(34, 200, AMARR)] },
    { id: 102, name: 'Bo Sample', isk: 2e9, items: [item(34, 500), item(28352, 1, KEEP), item(12005, 1, 2004, { location_flag: 'AssetSafety' })] },
    { id: 103, name: 'Cyn Sample', none: true },
    { id: 104, name: 'Dee Sample', isk: 0, wait: true, items: [item(17738, 1, AMARR)] },
    { id: 105, name: 'Eko Sample', isk: 5, items: [] },
    { id: 106, name: 'Fay Sample', isk: 0, fail: true, items: [] }
  ];
  if (many) {
    P.length = 0;
    for (let i = 1; i <= 12; i++) P.push({ id: 200 + i, name: 'Pilot ' + String.fromCharCode(64 + i) + ' Sample', isk: 0, items: [item(12005, i)] });
  }
  const held = new Promise((ok) => { window.release = ok; }), of = (id) => P.find((p) => p.id === +id);
  P.forEach((p) => (p.items || []).forEach((x, i) => { x.item_id = p.id * 100 + i; }));
  window.fetch = async (url) => {
    const u = String(url), json = (b) => new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json' } });
    if (/\/markets\/prices\//.test(u)) return json(Object.keys(PRICE).map((k) => ({ type_id: +k, average_price: PRICE[k] })).concat(Array.from({ length: 1000 }, (_, i) => ({ type_id: 9e6 + i, average_price: 1 }))));   // a table as long as the app expects of ESI
    if (/aggregates/.test(u)) {
      const out = {};
      new URL(u).searchParams.get('types').split(',').forEach((k) => { if (PRICE[k]) out[k] = { buy: { max: PRICE[k] * 0.8, orderCount: 3, volume: 9 }, sell: { min: PRICE[k] * 1.1, orderCount: 3, volume: 9 } }; });
      return json(out);
    }
    throw new TypeError('no network here');
  };
  const S = window.WCSSO, scopes = /assets|wallet|structures/;
  S.available = () => true;
  S.chars = () => P.map((p) => ({ id: p.id, name: p.name, bad: false }));
  S.current = () => ({ id: P[0].id, name: P[0].name, bad: false });
  S.has = (scope, id) => { const p = of(id || P[0].id); return !!p && !p.none && scopes.test(scope); };
  S.renew = async () => 'x';
  S.keep = { get: async () => null, put: async () => true };
  S.login = async (...a) => { window.asked = a; return new Promise(() => { /* CCP's page */ }); };
  S.esi = async (route) => {
    const ok = (body) => ({ body, expires: Date.now() + 36e5, pages: 1 }), m = /characters\/(\d+)\/(.*?)\/?$/.exec(route), p = m && of(m[1]);
    if (/structures/.test(route)) return ok({ name: 'Perimeter - Sample Keepstar', solar_system_id: 30000144, owner_id: 98000001 });
    if (!p) throw new Error('unexpected ' + route);
    if (m[2] === 'assets') {
      if (p.fail) throw Object.assign(new Error('ESI 403'), { status: 403, detail: 'sample refusal' });
      if (p.wait) await held;
      return ok(p.items);
    }
    if (m[2] === 'wallet') return ok(p.isk);
    return ok([]);
  };
}

// pages: more files by name, {type, body}. head: script file names that run before the app
function start(pages, head) {
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (pages && pages[file]) return send(pages[file].type, pages[file].body);
    if (file === 'mock-assets.js') return send('application/javascript', '(' + mock.toString() + ')()');
    if (file === 'map.html') return send('text/html; charset=utf-8', read('map.html')
      .replace('<script defer src="app/sso.js"></script>', '$&<script defer src="mock-assets.js"></script>')
      .replace('<script src="app/theme.js">', (head || []).map((f) => '<script src="' + f + '"></script>').join('') + '<script src="app/theme.js">'));
    if (/^(app|data|assets)\/[\w./-]+\.(js|css|woff2|webp|png|svg)$/.test(file) && !file.includes('..') && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT, file)))
      return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : file.endsWith('.css') ? 'text/css' : 'application/octet-stream', fs.readFileSync(path.join(ROOT, file)));
    res.writeHead(404); res.end();
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}
module.exports = { start };
