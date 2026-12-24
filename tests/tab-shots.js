// Mockup only, never merge: pictures of the four-tab menu on the real page, with invented characters and an invented chain.
'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { start } = require('./asset-page');
const { read } = require('./helpers');
const js = (body) => ({ type: 'application/javascript; charset=utf-8', body });

function before() {
  const q = new URLSearchParams(location.search), go = (q.get('go') || '').split('|').filter(Boolean);
  const keep = (k, v) => localStorage.setItem('wcmap:' + k, JSON.stringify(v)), NOW = Date.now(), H = 3600000;
  keep('lang', q.get('lang') || 'ko'); keep('welcome', '1'); keep('noCount', true); keep('dsView', 'hull');
  if (q.get('theme')) keep('theme', { t: q.get('theme') });
  const node = (s, x, y, o) => Object.assign({ s, x, y, t: NOW - H, u: NOW - H }, o);
  const link = (id, a, b, z, sa, sb, o) => Object.assign({ id, a, b, w: '', z, sa, sb, t: NOW - H, u: NOW - H }, o);
  const W = innerWidth < 600 ? [120, 24, 216, 24, 216] : [48, 312, 312, 576, 576], Y = innerWidth < 600 ? [48, 168, 168, 288, 288] : [168, 72, 264, 72, 264];
  const id = [31001886, 31000885, 31000361, 30002187, 30000144];
  keep('chain', { v: 1, n: [node(id[0], W[0], Y[0], { h: 1, k: 'Home' }), node(id[1], W[1], Y[1]), node(id[2], W[2], Y[2]), node(id[3], W[3], Y[3]), node(id[4], W[4], Y[4])],
    l: [link('one', id[0], id[1], 2, 'ABC-123', 'BCD-234'), link('two', id[1], id[3], 2, 'CDE-345', 'DEF-456'), link('three', id[0], id[2], 2, 'EFG-567', 'FGH-678'), link('four', id[2], id[4], 2, 'GHI-789', 'HIJ-890', { e: NOW - 60000, el: 1 })], g: {}, gt: {}, d: {} });
  const real = window.fetch.bind(window);
  window.fetch = (url, opt) => {
    const u = String((url && url.url) || url), m = /github\.io\/CatsEye\/(data\/[\w.-]+)/.exec(u);
    if (m) return real('/' + m[1], opt);
    if (/^https:\/\/(esi\.evetech\.net|sde\.evetech\.net|market\.fuzzwork\.co\.uk)\//.test(u) || /github\.io\/CatsEye\/grp\//.test(u) || !/^(https?:)?\/\//.test(u) || u.startsWith(location.origin)) return real(url, opt);
    return Promise.reject(new TypeError('no network here'));
  };
  const $ = (s) => document.querySelector(s), nap = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, w) => { for (let i = 0; i < 200; i++) { if (f()) return; await nap(50); } throw Error('timeout ' + w); };
  addEventListener('load', async () => {
    try {
      await until(() => window.WCUtil && $('.view-tab[aria-selected="true"]'), 'page');
      for (const s of go) { await until(() => $(s), s); $(s).click(); await nap(700); }
    } catch (e) { document.body.insertAdjacentHTML('beforeend', '<pre style="position:fixed;left:0;top:0;z-index:999;background:#fff;color:#000">' + e.stack + '</pre>'); console.log(e.stack); }
  });
}
function login() {   // invented characters; nobody's ids, so EVE's grey portrait
  const S = window.WCSSO, P = [{ id: 101, name: 'Aria Sample', bad: false }];
  S.available = () => true; S.chars = () => P.map((p) => ({ ...p })); S.current = () => ({ ...P[0] });
  S.has = (scope) => /location|online|ship_type|assets|wallet|contracts|orders|skills/.test(scope); S.renew = async () => 'x'; S.resume = async () => null;
  S.keep = { get: async () => null, put: async () => true };
  S.esi = async (r) => ({ expires: Date.now() + 36e5, pages: 1, body: /online/.test(r) ? { online: true } : /location/.test(r) ? { solar_system_id: 30000142 } : /ship/.test(r) ? { ship_type_id: 587, ship_name: 'Rifter' } : /skills/.test(r) ? { skills: [] } : /wallet\/?$/.test(r) ? 1e9 : [] });
}

(async () => {
  const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f)), nap = (ms) => new Promise((r) => setTimeout(r, ms));
  const server = await start({ 'mock-assets.js': js('(' + login + ')()'), 'before.js': js('(' + before + ')()'),
    'app/fonts.css': { type: 'text/css', body: read('app/fonts.css') } }, ['before.js']);
  const old = server.listeners('request')[0]; server.removeAllListeners('request');
  server.on('request', (req, res) => {   // data files and no other connections than the listed ones
    const p = new URL(req.url, 'http://x').pathname.slice(1);
    if (/^data\/[\w-]+\.json$/.test(p) || /^assets\/[\w./-]+\.(webp|png|jpg)$/.test(p) && !p.includes('..')) { try { const b = fs.readFileSync(path.join(__dirname, '..', p)); res.writeHead(200); return res.end(b); } catch (e) { res.writeHead(404); return res.end(); } }
    if (p === 'map.html') res.setHeader('Content-Security-Policy', "connect-src 'self' https://esi.evetech.net https://sde.evetech.net https://market.fuzzwork.co.uk https://catseye-eve.github.io; img-src 'self' data: blob: https://images.evetech.net");
    old(req, res);
  });
  const base = 'http://127.0.0.1:' + server.address().port + '/map.html?';
  const one = async ([name, w, h, scale, qs, wait, clip]) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shot-'));
    const kid = require('node:child_process').spawn(chrome, ['--headless', '--no-first-run', '--hide-scrollbars', '--user-data-dir=' + dir, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
    const pf = path.join(dir, 'DevToolsActivePort'); for (let i = 0; i < 300 && !fs.existsSync(pf); i++) await nap(100); await nap(300);
    const port = fs.readFileSync(pf, 'utf8').split('\n')[0], tab = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find((x) => x.type === 'page');
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); let n = 0; const box = {};
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (box[m.id]) box[m.id](m.result || m.error); };
    const cdp = (method, params) => new Promise((r) => { box[++n] = r; ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    if (w < 600) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
    await cdp('Page.navigate', { url: base + qs }); await nap(wait || 9000);
    // anything wider than the screen, or a tab or switch whose text does not fit
    const chk = await cdp('Runtime.evaluate', { returnByValue: true, expression: "JSON.stringify({over: document.documentElement.scrollWidth - innerWidth, bar: document.querySelector('.bar').className + ' ' + document.querySelector('.bar').offsetHeight, cut: [...document.querySelectorAll('.bar button, .util-nav button, #mnav button, .mcats button')].filter(b => b.offsetParent && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent.trim().slice(0, 30))})" });
    console.log('CHECK ' + name + ' ' + (chk.result && chk.result.value));
    const v = (await cdp('Page.captureScreenshot', Object.assign({ format: 'webp', quality: 80 }, clip && { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3], scale: 1 } }))).data; ws.close(); kid.kill();
    for (let i = 0; i * 3000 < v.length; i++) { console.log('SHOT ' + name + ' ' + i + ' ' + v.slice(i * 3000, i * 3000 + 3000) + ' END'); if (i % 4 === 0) await nap(15); }
    console.log('LEN ' + name + ' ' + v.length);
  };
  const list = JSON.parse(read('tests/tab-shots.json'));
  await Promise.all([0, 1, 2, 3].map(async (k) => { await nap(k * 700); while (list.length) await one(list.shift()); }));
  process.exit(0);
})();
