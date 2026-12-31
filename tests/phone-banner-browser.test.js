'use strict';
// The banner of a phone on the actual page in Chrome, 390 and 360 px and on its side: on every view it stands at the bottom edge of the
// screen, also with the page scrolled to its end, and nothing to press ends up behind it. Without banners no room is kept.
// (Until 5.11.0 it lay below the map and below every view but the market, out of the screen.)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { start } = require('./asset-page');
const { read } = require('./helpers');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function mock() {
  const real = window.fetch.bind(window), none = /none/.test(location.search);
  window.fetch = async (url, opt) => {
    const u = String((url && url.url) || url);
    if (/banners\.json/.test(u)) return new Response(JSON.stringify({ v: 1, items: none ? [] : [{ name: 'Sample banner', img: 'assets/banners/ad-here-en.webp', url: 'https://example.com/' }], notices: [] }), { headers: { 'Content-Type': 'application/json' } });
    if (/^(https?:)?\/\//.test(u) && !u.startsWith(location.origin)) throw new TypeError('no network here');
    return real(url, opt);
  };
}

function exercise() {
  const errors = [], q = (s) => document.querySelector(s), nap = (ms) => new Promise((r) => setTimeout(r, ms)), none = /none/.test(location.search);
  addEventListener('error', (e) => errors.push(e.message));
  localStorage.clear();
  localStorage.setItem('wcmap:lang', '"en"'); localStorage.setItem('wcmap:welcome', '"1"'); localStorage.setItem('wcmap:noCount', 'true');
  if (none) localStorage.setItem('wcmap:adOn', 'true');   // there was a banner last time
  const finish = (v) => { parent.document.getElementById('result').textContent = 'STRIP_RESULT ' + v; };
  const check = (ok, what) => { if (!ok) throw Error(what); };
  const until = async (f, what) => { for (let i = 0; i < 400; i++) { if (f()) return; await nap(25); } throw Error('waited for ' + what); };
  const box = (e) => e.getBoundingClientRect(), shown = (e) => !!e && e.getClientRects().length > 0;
  const room = () => parseFloat(getComputedStyle(q('.app')).paddingBottom);
  function end() {   // everything that scrolls, to its end
    const all = [...document.querySelectorAll('.app, .app *')].filter((e) => shown(e) && e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY));
    for (let i = 0; i < 2; i++) { all.forEach((e) => { e.scrollTop = 1e6; }); window.scrollTo(0, 1e6); }
  }
  function strip(what) {
    const r = box(q('#promo'));
    check(shown(q('#promo')) && Math.abs(r.bottom - innerHeight) < 1.5 && r.left === 0 && r.height > 50 && r.height < innerHeight / 4, what + ': the banner at ' + [r.top, r.bottom, innerHeight].map(Math.round));
    check(Math.abs(r.height - room()) < 1.5, what + ': room of ' + room() + ' for ' + r.height);
    const seen = document.elementFromPoint(innerWidth / 2, r.top + r.height / 2);
    check(q('#promo').contains(seen), what + ': covered by ' + (seen && (seen.id || seen.className)));
    return r.top;
  }
  function clear(what, top) {   // the lower edge of everything to press is above the banner, or cut off by a box that ends above it
    document.querySelectorAll('.app button, .app a, .app input, .app select, .app summary').forEach((e) => {
      if (q('#promo').contains(e) || !shown(e)) return;
      const r = box(e), x = r.left + r.width / 2, y = r.bottom - 1;
      if (!r.width || !r.height || x < 0 || x > innerWidth || y <= top) return;
      for (let c = e.parentElement; c && c !== document.body; c = c.parentElement) if (getComputedStyle(c).overflowY !== 'visible' && box(c).bottom <= top + 1) return;
      throw Error(what + ': behind the banner, ' + (e.id || e.className || e.tagName) + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom) + ' of ' + Math.round(top));
    });
  }
  addEventListener('load', () => setTimeout(async () => {
    try {
      await until(() => q('.view-tab[aria-selected="true"]') && !document.documentElement.hasAttribute('data-start'), 'the page');
      if (none) {
        await until(() => !document.documentElement.classList.contains('foot-room'), 'the room to go');
        check(!shown(q('#promo')) && room() === 0 && localStorage.getItem('wcmap:adOn') === 'false', 'no banner, no room');
        return finish(errors.length ? 'FAIL ' + errors.join(', ') : 'PASS');
      }
      await until(() => shown(q('#promo .promo-slide')), 'the banner');
      check(localStorage.getItem('wcmap:adOn') === 'true', 'the next start keeps the room');
      for (const v of ['.view-tab[data-view="map"]', '[data-sub="chain"]', '[data-sub="wh"]', '.view-tab[data-view="mkt"]', '.view-tab[data-view="ind"]', '.view-tab[data-view="util"]']) {
        q(v).click(); window.scrollTo(0, 0); await nap(500);
        const top = strip(v);
        if (/"map"/.test(v) && innerHeight > 600) check(box(q('#sheetToggle')).bottom <= top && box(q('#stage')).height >= 239, 'the button of the tools stands above the banner');
        end(); await nap(60); strip(v + ' at its end'); clear(v, top);
      }
      q('.view-tab[data-view="map"]').click(); q('#mapSw [data-sub="map"]').click(); await nap(200);
      q('#sheetToggle').click(); await nap(300); end(); await nap(60); clear('the open tools', strip('the open tools'));
      window.scrollTo(0, 0); q('#look').click(); await nap(200);
      check(box(q('#lookPop')).bottom <= strip('the settings') && box(q('#lookPop')).top >= 0, 'the settings stand above the banner');
      const settings = q('#lookPop'), close = q('#lookClose'), initial = box(close);
      check(shown(close) && close.textContent.includes('Close') && initial.height >= 44, 'visible settings close action');
      settings.scrollTop = settings.scrollHeight;
      await nap(80);
      const r = box(close);
      check(settings.scrollTop > 0 && Math.abs(initial.top - r.top) <= 1 && r.right <= innerWidth, 'close stays visible after scrolling');
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      check(hit && hit.closest('#lookClose') === close, 'close can be tapped');
      hit.click();
      check(settings.hidden && q('#look').getAttribute('aria-expanded') === 'false' && document.activeElement === q('#look'), 'close settings and restore focus');
      check(!errors.length, errors.join(', '));
      finish('PASS');
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 300));
}

test('phones: the banner stays at the bottom edge of the screen on every view', { skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 110000 }, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const js = (body) => ({ type: 'application/javascript; charset=utf-8', body }), pages = { 'mock-assets.js': js(''), 'before.js': js('(' + mock + ')();(' + exercise + ')()') };
  const want = { 'in390': [390, 760, ''], 'in360': [360, 640, ''], 'side': [844, 390, ''], 'none': [390, 760, '?none'] };
  for (const k in want) pages[k] = { type: 'text/html', body: '<!doctype html><output id="result"></output><iframe width="' + want[k][0] + '" height="' + want[k][1] + '" style="border:0" src="/map.html' + want[k][2] + '"></iframe>' };
  const server = await start(pages, ['before.js']);
  t.after(() => server.close());
  const got = await Promise.all(Object.keys(want).map(async (k) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-strip-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1400,1000', '--virtual-time-budget=40000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + k], { timeout: 60000, maxBuffer: 4000000 });
    return k + ' ' + (/STRIP_RESULT ([^<]+)/.exec(stdout) || [0, 'no result'])[1];
  }));
  assert.deepEqual(got, Object.keys(want).map((k) => k + ' PASS'));
});

test('what stands at the bottom edge of a phone keeps clear of the banner', () => {
  const css = read('app/map.css');
  for (const sel of ['.fresh-pop', '.sso-pop', '.look-pop', '.online-pop', '.mfee-panel', '.alert-box', '.ch-side'])
    assert.match(css, new RegExp('\\' + sel + ' \\{ (?:position: fixed; )?[^}]*bottom: [^;]*var\\(--ad-h, 0px\\)'), sel);
  assert.match(css, /html\.foot-room \{[^}]*--ad-h: calc\([^;]*safe-area-inset-bottom/, 'the home bar of an iPhone');
});
