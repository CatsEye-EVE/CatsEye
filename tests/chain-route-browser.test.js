// A wormhole of the chain as the start and goal of a route, on the actual map in Chrome: the chain's right-click menu, the
// route window's boxes, swap, save, copy as text, reload. Desktop and phone width. Local fixtures only.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { read, ROOT } = require('./helpers');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function fixture() {
  const errors = [], params = new URLSearchParams(location.search), lang = params.get('lang'), again = params.get('again');
  window.addEventListener('error', (e) => errors.push(e.message));
  const JITA = 30000142, AMARR = 30002187, PERI = 30000144, HOME = HOME_ID, MID = MID_ID, SIDE = SIDE_ID, NOW = Date.now(), H = 3600000;
  const set = (k, v) => localStorage.setItem('wcmap:' + k, JSON.stringify(v));
  const node = (s, x, y, o) => Object.assign({ s, x, y, t: NOW - H, u: NOW - H }, o);
  const link = (id, a, b, z, sa, sb, o) => Object.assign({ id, a, b, w: '', z, sa, sb, t: NOW - H, u: NOW - H }, o);
  if (!again) {
    set('lang', lang);
    set('chain', { v: 1, n: [node(HOME, 40, 160, { h: 1, k: 'Den' }), node(MID, 300, 60), node(SIDE, 300, 260), node(AMARR, 560, 60), node(PERI, 560, 260)],
      l: [link('one', HOME, MID, 2, 'ABC-123', 'BCD-234'), link('two', MID, AMARR, 2, 'CDE-345', 'DEF-456'), link('three', HOME, SIDE, 2, 'EFG-567', 'FGH-678'), link('four', SIDE, PERI, 0, 'GHI-789', 'HIJ-890', { e: NOW - 60000, el: 1 })], g: {}, gt: {}, d: {} });
  }
  const finish = (v) => { parent.document.getElementById('result').textContent = 'HOLE_RESULT ' + v; };
  const check = (v, label) => { if (!v) throw Error(label); };
  const q = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, label) => { for (let i = 0; i < 400; i++) { if (f()) return; await wait(20); } throw Error('timeout ' + label + ' | ' + q('#measureNums').textContent.slice(0, 300) + ' | ' + (q('#chMsg') || {}).textContent); };
  const T = (key, ...a) => WCText[key][lang === 'ko' ? 0 : 1].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const type = (sel, text) => { const e = q(sel); e.focus(); e.value = text; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const enter = (sel) => q(sel).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  const menu = (id, act) => {
    const n = q('.ch-node[data-s="' + id + '"]'), b = n.getBoundingClientRect();
    n.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: b.x + 20, clientY: b.y + 10 }));
    const item = q('#chMenu [data-act="' + act + '"]');
    check(item, 'menu item ' + act); item.click();
  };
  const ends = () => JSON.parse(localStorage.getItem('wcmap:ends2')).join();
  const nums = () => q('#measureNums').textContent, legs = () => [...document.querySelectorAll('#measureNums .wh-leg')].map((x) => x.textContent);
  const j = (id) => ({ [HOME]: 'J103251', [MID]: 'J102057', [SIDE]: 'J222822' })[id];
  let copied = '';
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (v) => { copied = v; } } });
  window.addEventListener('load', () => setTimeout(async () => {
    try {
      if (again) {   // after a reload the wormhole is still the start
        await until(() => q('#startIn').value === 'Den (' + j(HOME) + ')' && legs().length, 'the start after a reload: ' + q('#startIn').value);
        check(!errors.length, errors.join(', '));
        return finish('PASS ' + lang);
      }
      const shot = params.get('shot');
      const go = (v) => q('[data-view="' + v + '"]').click();
      setInterval(() => document.fonts.ready.then(() => dispatchEvent(new Event('resize'))), 1500); setTimeout(() => { const z = q('[data-z="in"], #zin'); if (z) z.click(); }, 6000);
      go('chain'); await until(() => q('.ch-node[data-s="' + HOME + '"]'), 'board');
      if (shot === 'menu') {
        const n = q('.ch-node[data-s="' + HOME + '"]'), b = n.getBoundingClientRect();
        n.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: b.x + 60, clientY: b.y + 30 })); return;
      }
      menu(HOME, 'start');
      if (shot === 'type') { go('map'); await wait(300); q('#sheetToggle').click(); q('#measureCard').open = true; await wait(400); scrollTo(0, scrollY + q('#measureCard').getBoundingClientRect().top - 60); type('#goalIn', j(MID).slice(1, 4)); return; }
      if (shot === 'msg') { menu(AMARR, 'goal'); return; }
      go('map'); await wait(300);
      type('#goalIn', 'Jita'); enter('#goalIn');
      if (shot === 'size') { q('#routeSize').value = '3'; q('#routeSize').dispatchEvent(new Event('change', { bubbles: true })); }
      if (shot === 'back') q('#swap').click();
      await wait(300); q('#measureCard').open = true;
      if (innerWidth < 600) { q('#sheetToggle').click(); await wait(400); scrollTo(0, scrollY + q('#measureCard').getBoundingClientRect().top - 60); }
      return;
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 150));
}

test('a wormhole as the start and goal of a route in Chrome', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 400000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const code = fixture.toString().replace('HOME_ID', '31001886').replace('MID_ID', '31000885').replace('SIDE_ID', '31000361');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (/^s-/.test(file)) { const [, w, shot] = file.split('-'); return send('text/html', '<!doctype html><body style="margin:0"><output id="result" style="position:absolute;right:0;top:0;z-index:2;max-width:200px"></output><iframe style="border:0;position:absolute;left:0;top:0" width="' + w + '" height="' + (w === '390' ? 844 : 900) + '" src="/map.html?lang=ko&shot=' + shot + '"></iframe>'); }
    if (file === 'fixture.js') return send('application/javascript', '(' + code + ')()');
    if (file === 'map.html') return send('text/html; charset=utf-8', read('map.html')
      .replace(/<meta[^>]*Content-Security-Policy[^>]*>/, '<meta http-equiv="Content-Security-Policy" content="connect-src \'self\'"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;600;700&family=IBM+Plex+Sans:wght@400;600;700&display=block">').replace("img-src 'self' data: blob: https:", "img-src 'self' data: blob:")
      .replace('<script src="app/theme.js">', '<script src="fixture.js"></script><script src="app/theme.js">'));
    if (/^(app|data)\/[\w.-]+\.(js|css)$/.test(file) && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT, file)))
      return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css', read(file));
    if (/^app\/[\w.-]+\.(png|webp)$/.test(file)) { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(fs.readFileSync(path.join(ROOT, file))); }
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  for (const [w, shot] of [[1440, 'menu'], [1440, 'msg'], [1440, 'route'], [390, 'route'], [390, 'type'], [390, 'msg'], [390, 'size']]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-hole-')), png = path.join(dir, 'x.png');
    await exec(chrome, ['--headless', '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=' + (w === 390 ? 2 : 1.25), '--user-data-dir=' + dir, '--window-size=' + (w === 390 ? '600,844' : '1440,900'), '--virtual-time-budget=15000', '--screenshot=' + png,
      'http://127.0.0.1:' + server.address().port + '/s-' + w + '-' + shot], { timeout: 60000 });
    const b = fs.readFileSync(png).toString('base64');
    for (let i = 0; i * 3000 < b.length; i++) { console.log('SHOT' + w + shot + ' ' + i + ' ' + b.slice(i * 3000, i * 3000 + 3000) + ' END'); await new Promise((r) => setTimeout(r, 4)); }
  }
});
