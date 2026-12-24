'use strict';
// PI profit with systems chosen, on its own page (pi.html) in Chrome at 1280 and 390 px: typed names, a wormhole by its number,
// what stays in the list, bought inputs, the customs hint, a failed read, the choice after a reload. Prices and ESI are made up.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { read } = require('./helpers');
const { start } = require('./asset-page');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function exercise() {
  const errors = [], q = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)], again = sessionStorage.getItem('again');
  let down = false;
  addEventListener('error', (e) => errors.push(e.message)); addEventListener('unhandledrejection', (e) => errors.push('unhandled ' + (e.reason && e.reason.message)));
  if (!again) { localStorage.clear(); localStorage.setItem('wcmap:lang', '"en"'); }
  window.fetch = async (url) => {
    const u = String(url), json = (b) => new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json' } });
    if (/aggregates/.test(u)) return json(Object.fromEntries(new URL(u).searchParams.get('types').split(',').map((k) => [k, { buy: { max: 900 + k % 97, orderCount: 3, volume: 9 }, sell: { min: 1000 + k % 97, orderCount: 3, volume: 9 } }])));
    if (down) throw new TypeError('down');
    if (/\/systems\/31000021\//.test(u)) return json({ planets: [{ planet_id: 1 }, { planet_id: 2 }, { planet_id: 3 }] });
    const p = /\/planets\/(\d)\//.exec(u);
    if (p) return json({ type_id: [11, 2016, 30889][p[1] - 1] });
    throw new TypeError('no network here');
  };
  const finish = (v) => { parent.document.getElementById('result').textContent = 'PI_RESULT ' + v; }, check = (ok, what) => { if (!ok) throw Error(what); };
  const tick = () => new Promise((ok) => { const x = new XMLHttpRequest(); x.onloadend = ok; x.open('GET', 'app/map.css'); x.send(); });   // a request holds the browser's virtual clock
  const until = async (f, what) => { for (let i = 0; i < 300; i++) { if (f()) return; await tick(); await new Promise((ok) => setTimeout(ok, 20)); } throw Error('waited for ' + what); };
  const tiers = () => all('[data-pitier]').map((b) => b.innerText).join(' '), rows = () => all('tr[data-piid]').length, msg = () => q('#piSysMsg').innerText, chips = () => all('.pi-chip').length;
  const type = async (text) => { const i = q('#piSysIn'); i.focus(); i.value = text; i.dispatchEvent(new Event('input', { bubbles: true })); await until(() => all('#piSug li').length, 'names for ' + text); };
  const key = (k) => q('#piSysIn').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const add = async (text) => { const n = chips(); await type(text); key('Enter'); await until(() => chips() > n && q('#piSysMsg b'), 'the planets of ' + text); };
  const fits = (what) => { check(document.documentElement.scrollWidth <= innerWidth + 1, 'page wider than the window: ' + what); all('.pi-sys *, .pi-tiers').forEach((e) => { const r = e.getBoundingClientRect(); check(!r.width || r.left >= 0 && r.right <= innerWidth + 1, what + ': outside the window ' + e.className); }); };
  addEventListener('load', () => setTimeout(async () => {
    try {
      await until(() => q('#piSysIn') && rows(), 'the prices');
      if (again) {
        await until(() => q('#piSysMsg b'), 'the saved systems');
        check(chips() === 2 && /Rakapas/.test(q('#piChips').innerText) && /J135038/.test(q('#piChips').innerText), 'kept: ' + q('#piChips').innerText);
        q('[data-pisysdel="all"]').click(); check(!chips() && rows() === 24 && tiers() === 'P1 P2 P3 P4', 'all removed: ' + tiers());
      } else {
        check(rows() === 24 && tiers() === 'P1 P2 P3 P4' && /Pick systems/.test(msg()), 'no system: everything');
        await type('raka'); check(/Rakapas/.test(q('#piSug li').innerText) && /0\.2/.test(q('#piSug li').innerText), 'first name'); fits('names');
        key('Escape'); check(q('#piSug').hidden && !chips(), 'closed'); await add('Rakapas');
        check(tiers() === 'P1 10 P2 13 P3 5 P4 0' && rows() === 13, 'Rakapas: ' + tiers() + ', ' + rows()); check(/Usable planets 6: Barren 3, Gas 2, Oceanic 1/.test(msg()), msg()); fits('one system');
        q('[data-pizone="pc"]').click(); check(q('[data-pi="zone"]').value === 'pc' && !q('[data-pizone]') && chips() === 1, 'customs');
        q('[data-pimore]').click(); check(all('.pi-where').length && all('.pi-where').every((e) => /^(Gas|Barren|Oceanic|·)+$/.test(e.innerText)), 'where it is mined'); fits('materials');
        q('[data-pitier="4"]').click(); check(!rows() && /can't make any P4/.test(q('#piOut').innerText), 'no P4'); fits('empty');
        q('[data-pifrom="3"]').click(); check(rows() === 8 && /^3 planets/.test(q('#piLayout').innerText) && /bought inputs/.test(q('#piOut').innerText), 'P4 from bought P3: ' + q('#piLayout').innerText);
        q('[data-pifrom="0"]').click(); q('[data-pitier="2"]').click();
        down = true; await type('135038'); key('Enter'); await until(() => q('[data-pisysretry]'), 'the failure'); check(!rows() && chips() === 2, 'nothing shown for a system not read'); fits('failed');
        down = false; q('[data-pisysretry]').click(); await until(() => q('#piSysMsg b'), 'the wormhole'); check(/Usable planets 8: Barren 4, Gas 2, Temperate 1, Oceanic 1/.test(msg().replace('Oceanic 1, Temperate 1', 'Temperate 1, Oceanic 1')), msg()); fits('two systems');
        check(!errors.length, errors.join(', '));
        sessionStorage.setItem('again', '1'); location.reload(); return;
      }
      check(!errors.length, errors.join(', '));
      finish('PASS');
    } catch (e) { finish('FAIL ' + e.message); }
  }, 300));
}

test('PI profit for the planets of chosen systems', { skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 170000 }, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const pages = {
    'exercise.js': { type: 'application/javascript', body: '(' + exercise.toString() + ')()' },
    'pi.html': { type: 'text/html; charset=utf-8', body: read('pi.html').replace('<script src="app/theme.js">', '<script src="exercise.js"></script><script src="app/theme.js">') }
  };
  for (const w of [1280, 390]) pages['in' + w] = { type: 'text/html', body: '<!doctype html><output id="result"></output><iframe width="' + w + '" height="844" src="/pi.html"></iframe>' };
  const server = await start(pages);
  t.after(() => server.close());
  const got = await Promise.all(['in1280', 'in390'].map(async (k) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-pi-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1400,1000', '--virtual-time-budget=20000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + k], { timeout: 80000, maxBuffer: 4000000 });
    return k + ' ' + (/PI_RESULT ([^<]+)/.exec(stdout) || [0, 'no result'])[1];
  }));
  assert.deepEqual(got, ['in1280 PASS', 'in390 PASS']);
});
