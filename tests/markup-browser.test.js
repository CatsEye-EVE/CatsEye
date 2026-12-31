// The actual map in Chrome with markup in every list and setting a backup file, a chain file or a room member can fill:
// all of it must show as text. The page's content policy would stop a script, but no element of theirs may appear at all.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { read, ROOT } = require('./helpers');
const { LOCAL } = require('../app/ledger.js');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function stored(X, now) {
  const J = 30000142, A = 30002187, W = 31000001;
  return {
    chain: { v: 1, n: [{ s: W, x: 0, y: 0, h: 1, k: X, st: X, c: X, t: now, u: now }, { s: J, x: 200, y: 0, k: X.slice(0, 24), st: X, t: now, u: now }],
      l: [{ id: X, a: W, b: J, w: X, sa: X, sb: X, e: now, t: now, u: now, p: [{ t: now - 6e4, f: W, s: 587, k: 1e6, n: X }, { t: now - 5e4, f: J, s: X, k: X, n: X }] }],
      g: { [W]: [{ i: 'ABC-123', k: X, n: X, p: X, t: now }, { i: 'ABD-124', k: 'wh', n: X, p: 50, t: now }] }, gt: { [W]: now }, d: {} },
    follows: [{ id: X, kind: 'character', name: X, c: X }, { id: 90000001, kind: X, name: X, c: X }, { id: 90000002, kind: 'character', name: X, c: X }, { id: 98000001, kind: 'corporation', name: X }],
    names: { 90000001: X, 90000002: { n: X, c: X }, 98000001: { n: X, c: 'corporation' } }, tickers: { 98000001: X, 99000001: X, [X]: X },
    routes: [{ id: X, a: J, b: A, stops: [X], ship: X, jdc: X, at: X, via: [X], launch: X }, { id: 'ok1', a: J, b: A, stops: [], ship: 'jf', jdc: 5, at: '2026-12-01T00:00:00Z' }],
    haulTrips: [{ at: now, a: J, b: A, ship: X, jumps: X, value: X, profit: X }, { at: now - 1, a: J, b: A, ship: X, jumps: 5, value: 1e9, profit: 1e7 }],
    mktWatch: [X, 34, { id: X }], mktMine: [X, { id: X, q: X, p: X }, { id: 34, q: X, p: X, n: X }], mktFees: { broker: X, tax: X }, mktHaul: { m3: X, isk: X, from: X, to: X },
    haulTrip: { a: J, b: A, ship: X, cargo: X, reward: X, coll: X, sell: X }, alertWays: { [X]: X }, bmAlert: X, nearAlert: X, nearRange: X, foAlert: X, foRange: X, fightAlert: X, fightMin: { s: X, i: X }, mineAlert: X, srvAlert: X,
    homes: { [X]: X, 90000001: X }, pi: { sys: X, plan: X, level: X }, gankFit: '[Badger, ' + X + ']\nAbyssal Damage Control\n' + X, gankAby: { fit: '648|' + X + '|52227', g: { 52227: X, [X]: X } }, gankCargo: X, gankSec: X, apIn: 'Tritanium 5\n' + X, apCfg: { hub: X, kind: X, side: X, way: X, pct: X, ore: X, gas: X, scrap: X, pay: X, ship: X, coll: X, cls: [X], grd: X, min: X },
    refine: { hub: X, side: X, place: X, rig: X, sec: X, imp: X, tax: X, own: { ore: X }, char: X, sk: { 3385: X }, pay: X, ship: X, cls: [X], grd: X }, lpCfg: { co: X, hub: X, side: X, kind: X, thin: X, have: { [X]: X, 1000130: X } }, saleCfg: { view: X, pack: X, mon: X, cur: X }, reIn: 'Tritanium 5\n' + X, oreNeed: [[34, X], [X, 5], X, [35, 1000]], shipKg: { [X]: X, 587: X },
    dock: [X, 99000001], dockCoal: X, whsites: { [X]: X, q: X }, jdc: X, ship: X,
    bm: { items: { [J]: { c: X, n: X, t: now, d: 1 }, [A]: { c: '#ff0000', n: X, t: now }, 60003760: { c: X, n: X, y: J, t: now }, [X]: { c: X, n: X } }, avoid: [X, A], area: [X] },
    ends2: [J, A], stops: [X], capVia: [X], colorHide: [X], alertLog: [{ key: X, title: X, body: X, url: 'javascript:alert(1)', t: now, i: X }]
  };
}

function fixture(make) {
  const lang = new URLSearchParams(location.search).get('lang'), now = Date.now(), errors = [], hits = [];
  const X = '"><img src=x data-evil onerror="window.__evil=1">\'<b data-evil>';
  window.addEventListener('error', (e) => { if (e.message) errors.push(e.message); });
  localStorage.setItem('wcmap:lang', JSON.stringify(lang));
  const all = make(X, now);
  Object.keys(all).forEach((k) => localStorage.setItem('wcmap:' + k, JSON.stringify(all[k])));
  new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType !== 1) return;
    (n.matches('[data-evil]') ? [n] : [...n.querySelectorAll('[data-evil]')]).forEach((e) => hits.push((n.id || n.className || n.tagName) + ': ' + (e.parentElement || e).outerHTML.slice(0, 120).replace(/[<>&]/g, '|')));
  }))).observe(document, { childList: true, subtree: true });
  const finish = (v) => { parent.document.getElementById('result').textContent = 'MARKUP_RESULT ' + v; };
  const check = (v, label) => { if (!v) throw Error(label); };
  const q = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, label) => { for (let i = 0; i < 400; i++) { if (f()) return; await wait(20); } throw Error('timeout ' + label); };
  const press = (e) => { ['pointerdown', 'pointerup'].forEach((k) => e.dispatchEvent(new PointerEvent(k, { bubbles: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 }))); e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); };
  // in a room with someone who sends a chain; the sharing question is answered yes
  let fromRoom = null, draw;
  Object.defineProperty(window, 'WCDraw', { configurable: true, get: () => draw, set: (D) => {
    draw = Object.assign(D, { roomLive: () => true, inRoom: () => true, roomSend: () => {}, onRoomMsg: (f) => { fromRoom = f; } });
  } });
  window.confirm = () => true;
  window.addEventListener('load', () => setTimeout(async () => {
    try {
      document.querySelectorAll('dialog[open]').forEach((d) => d.close());
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      check(q('#bmList li') && q('#savedRoutes li') && q('#followList .fo-item'), 'bookmarks, routes and tracked names are listed');
      for (const v of ['[data-view="mkt"]', '[data-view="ind"]', '[data-view="util"]', '#utab-wh', '[data-view="map"]', '[data-sub="map"]', '[data-sub="chain"]']) {
        press(q(v)); await wait(150);
        for (const e of [...document.querySelectorAll('[role="tab"], [data-tool], [data-cf]')]) if (e.offsetParent) { press(e); await wait(10); }
      }
      press(q('[data-sub="chain"]'));
      await until(() => document.querySelectorAll('.ch-node').length === 2, 'the stored chain');
      press(q('#chShare'));
      const room = make(X, Date.now()).chain;
      room.n.push({ s: 31000002, x: 0, y: 200, k: X, st: X, t: now, u: now }); room.l.push({ id: X + 2, a: 31000001, b: 31000002, w: X, t: now, u: now, p: [{ t: now - 1000, f: 31000001, s: 587, k: 1, n: X }] });
      room.at = Date.now(); room.w = [{ i: 90000009, n: X, s: 31000002, t: 587 }];
      check(fromRoom, 'the chain listens to the room');
      fromRoom(room, X, 'u1');
      await until(() => document.querySelectorAll('.ch-node').length === 3, 'the member\'s system');
      for (const e of [...document.querySelectorAll('.ch-node, .ch-lab, #chLinks [data-l]')]) { press(e); await wait(30); }
      check(q('#chain').textContent.includes('data-evil'), 'their text shows as text');
      await wait(300);
      check(!hits.length, hits.length + ' elements, first ' + hits[0]);
      check(!window.__evil, 'a script ran');
      check(!errors.length, 'page error ' + errors[0]);
      finish('PASS ' + lang);
    } catch (e) { finish('FAIL ' + String(e.message).replace(/[<>&]/g, '|')); }
  }, 300));
}

test('every list a backup can restore is in the markup check', () => {
  const have = stored('x', 1);
  LOCAL.lists.concat(LOCAL.sets, LOCAL.marks).forEach((k) => assert.ok(have[k] !== undefined, k));
});

test('markup in stored, imported and shared data shows as text in Chrome', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'ko' || file === 'en') return send('text/html', '<!doctype html><output id="result"></output><iframe width="1440" height="900" src="/map.html?lang=' + file + '"></iframe>');
    if (file === 'fixture.js') return send('application/javascript', '(' + fixture.toString() + ')(' + stored.toString() + ')');
    if (file === 'map.html') return send('text/html; charset=utf-8', read('map.html')
      .replace(/connect-src [^;]+;/, "connect-src 'self';").replace("img-src 'self' data: blob: https:", "img-src 'self' data: blob:")
      .replace('<script src="app/theme.js">', '<script src="fixture.js"></script><script src="app/theme.js">'));
    if (/^(app|data)\/[\w.-]+\.(js|css)$/.test(file) && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT, file)))
      return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css', read(file));
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  await Promise.all(['ko', 'en'].map(async (lang) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-markup-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1440,900', '--virtual-time-budget=60000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 45000, maxBuffer: 8000000 });
    const result = stdout.match(/MARKUP_RESULT ([^<]+)/);
    assert.ok(result, 'missing test result ' + stdout.slice(-260));
    assert.match(result[1], new RegExp('^PASS ' + lang + '$'));
  }));
});
