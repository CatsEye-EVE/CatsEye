// The small route window and the character overview on the actual map in Chrome. Local fixtures only.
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
  const errors = [], lang = new URLSearchParams(location.search).get('lang');
  window.addEventListener('error', (e) => errors.push(e.message));
  localStorage.setItem('wcmap:lang', JSON.stringify(lang));
  delete window.documentPictureInPicture;   // needs a real click; the plain window is drawn by the same code
  const finish = (v) => { parent.document.getElementById('result').textContent = 'COMPACT_RESULT ' + v; };
  const check = (v, label) => { if (!v) throw Error(label); };
  const q = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, label) => { for (let i = 0; i < 700; i++) { if (f()) return; await wait(20); } throw Error('timeout ' + label + (window.dbg ? ' ' + window.dbg() : '')); };
  const T = (key, ...a) => WCText[key][lang === 'ko' ? 0 : 1].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const pick = (sel, name) => { q(sel).value = name; q(sel).dispatchEvent(new Event('input', { bubbles: true })); q(sel).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); };
  const IKUCHI = 30000138, PERIMETER = 30000144, JITA = 30000142, AMARR = 30002187;
  // four characters: one signed in and on the route, one offline, one with an expired login, one that fails.
  // Put in place as app/sso.js loads, before the map asks whether a sign-in is possible here
  const chars = [[1, 'Hauler', false], [2, 'Scout', false], [3, 'Alt', true], [4, 'Broken', false]].map(([id, name, bad]) => ({ id, name, bad }));
  let at = JITA, cur = 1, service;
  Object.defineProperty(window, 'WCSSO', { configurable: true, get: () => service, set: (A) => {
    service = Object.assign(A, {
      available: () => true, chars: () => chars.map((c) => ({ ...c })), current: () => ({ ...chars.find((c) => c.id === cur) }), enabled: () => true, resume: async () => null,
      esi: async (p, o) => {
        if (o.char === 4) throw Object.assign(Error('ESI 502'), { status: 502 });
        const body = p.includes('online') ? { online: o.char === 1 } : p.includes('location') ? { solar_system_id: o.char === 1 ? at : AMARR } : p.includes('ship') ? { ship_type_id: 12745 } : p.includes('fatigue') ? {} : { skills: [] };
        return { body, expires: Date.now() };
      }
    });
  } });
  window.addEventListener('load', () => setTimeout(async () => {
    try {
      if (q('#routeWh').checked) q('#routeWh').click();
      const real = WCFeed.status;
      let feed = { on: true, at: Date.now(), checkedAt: Date.now(), cover: 5 };
      WCFeed.status = () => feed;

      // the overview in the sign-in window: each character by itself
      q('#ssoBtn').click();
      let win = null;
      const out = () => win.document.getElementById('cw').textContent;
      window.dbg = () => (win ? out() : q('#ssoPop').textContent).slice(0, 400);
      const line = (n) => document.querySelectorAll('.sso-chars li')[n].querySelector('.note').textContent;
      await until(() => q('.sso-chars') && line(1).includes(T('sso.off')) && line(3).includes(T('sso.reading')) === false, 'overview');
      check(line(1).includes(lang === 'ko' ? '아마르' : 'Amarr'), 'second character ' + line(1));
      check(line(2) === T('sso.bad'), 'expired login ' + line(2));
      check(line(3).includes(T('pl.err', '').split(',')[0].trim().slice(0, 5)), 'failed character ' + line(3));
      check(!/undefined|NaN|\{\d\}/.test(q('.sso-chars').textContent), 'broken text in the overview');
      q('#ssoBtn').click();

      const b = q('#routeWin');
      check(b && b.getAttribute('aria-pressed') === 'false', 'button');
      const opened = window.open;
      window.open = (...a) => (win = opened.apply(window, a));
      b.hidden = false; b.click();
      await until(() => win && win.document.getElementById('cw') && win.document.getElementById('cw').textContent, 'small window');
      const c = (s) => win.document.querySelector(s);
      check(b.getAttribute('aria-pressed') === 'true', 'button state');
      check(out().includes(T('cw.none')), 'no route yet');
      check(win.document.querySelectorAll('link[rel=stylesheet]').length === 2 && !win.document.querySelector('script'), 'styles only');
      check(win.document.documentElement.getAttribute('data-theme') === document.documentElement.getAttribute('data-theme'), 'theme');

      pick('#startIn', 'Jita'); pick('#goalIn', 'Amarr');
      await until(() => out().includes(T('cw.left', 11)), 'jumps left');
      check(!c('.cw-s.ok') && out().includes(T('trip.state.unknown')), 'a feed with 5 minutes read as clear');
      check(win.document.querySelectorAll('.cw-l li').length === 8 && out().includes(T('gc.more', 4)), 'systems ahead');
      check(win.document.querySelectorAll('.cw-p li').length === 4, 'characters');

      feed = { on: true, at: Date.now(), checkedAt: Date.now(), cover: 60 };
      at = IKUCHI;
      await until(() => out().includes(T('cw.left', 10)), 'moved one jump');   // read again by the location poll
      await until(() => c('.cw-s.ok'), 'fresh feed');
      at = PERIMETER;   // next to the route, not on it
      await until(() => c('[data-cw="from"]'), 'off the route');
      check(!c('.cw-left'), 'jumps counted from a system off the route');
      c('[data-cw="from"]').click();
      await until(() => !c('[data-cw="from"]') && /\d/.test(out()), 'recalculated');
      check(q('#startIn').value.includes(lang === 'ko' ? '페리미터' : 'Perimeter'), 'start moved ' + q('#startIn').value);

      c('[data-cw="key"][data-v="safe"]').click();
      check(c('[data-cw="key"][data-v="safe"]').getAttribute('aria-pressed') === 'true' && out().includes(T('route.safe')), 'safer route');
      check(!/undefined|NaN|\{\d\}/.test(out()), 'broken text ' + out());
      check(win.document.documentElement.scrollWidth <= win.innerWidth + 1, 'wider than its window');

      b.click();
      await until(() => win.closed, 'closed by the button');
      check(b.getAttribute('aria-pressed') === 'false', 'button after closing');

      // alerts per channel
      q('#look').click();
      const box = q('[data-aw="near-dc"]');
      check(box && box.checked, 'channel on by default');
      box.click();
      check(JSON.parse(localStorage.getItem('wcmap:alertWays')).near.dc === false, 'channel saved');
      WCFeed.status = real;
      check(!errors.length, errors.join(', '));
      finish('PASS ' + lang);
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 150));
}

test('the small route window and the character overview in Chrome', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'ko' || file === 'en') return send('text/html', '<!doctype html><output id="result"></output><iframe width="1440" height="900" src="/map.html?lang=' + file + '"></iframe>');
    if (file === 'fixture.js') return send('application/javascript', '(' + fixture.toString() + ')()');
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-compact-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--disable-popup-blocking',
      '--user-data-dir=' + dir, '--window-size=1440,900', '--virtual-time-budget=70000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 45000, maxBuffer: 4000000 });
    const result = stdout.match(/COMPACT_RESULT ([^<]+)/);
    assert.ok(result, 'missing test result ' + stdout.slice(-260));
    assert.match(result[1], new RegExp('^PASS ' + lang + '$'));
  }));
});
