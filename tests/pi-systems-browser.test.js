'use strict';
// PI profit with systems chosen, on its own page (pi.html) in Chrome at 1280 and 390 px: typed names, a wormhole by its number,
// what stays in the list, bought inputs, the customs hint, a failed read, the choice after a reload; hauling, the market's fees, units
// traded, the link to the market, and the board that lights up one product's materials. Prices and ESI are made up.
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
  if (!again) { localStorage.clear(); localStorage.setItem('wcmap:lang', '"en"'); localStorage.setItem('wcmap:mktFees', JSON.stringify({ v: 2, on: true, acc: 5, br: 5, hubs: {} })); }
  window.fetch = async (url) => {
    const u = String(url), json = (b) => new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json' } });
    if (/aggregates/.test(u)) return json(Object.fromEntries(new URL(u).searchParams.get('types').split(',').map((k) => [k, { buy: { max: 900 + k % 97, orderCount: 3, volume: 9 }, sell: { min: 1000 + k % 97, orderCount: 3, volume: 9 } }])));
    if (/\/history\//.test(u)) return json(Array.from({ length: 30 }, (_, i) => ({ date: new Date(Date.now() - (30 - i) * 864e5).toISOString().slice(0, 10), average: 1000, highest: 1100, lowest: 900, volume: 300, order_count: 9 })));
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
        await add('Jita'); check(/No planet here takes a colony/.test(msg()) && !rows(), 'Jita takes no colony: ' + msg()); q('[data-pisysdel]').click(); check(!chips() && rows() === 24, 'and away again');
        await type('raka'); check(/Rakapas/.test(q('#piSug li').innerText) && /0\.2/.test(q('#piSug li').innerText), 'first name'); fits('names');
        key('Escape'); check(q('#piSug').hidden && !chips(), 'closed'); await add('Rakapas');
        check(tiers() === 'P1 10 P2 13 P3 5 P4 0' && rows() === 13, 'Rakapas: ' + tiers() + ', ' + rows()); check(/Usable planets 6: Barren 3, Gas 2, Oceanic 1/.test(msg()), msg()); fits('one system');
        q('[data-pizone="pc"]').click(); check(q('[data-pi="zone"]').value === 'pc' && !q('[data-pizone]') && chips() === 1, 'customs');
        q('[data-pimore]').click(); check(all('.pi-where').length && all('.pi-where').every((e) => /^(Gas|Barren|Oceanic|·)+$/.test(e.innerText)), 'where it is mined'); fits('materials');
        q('[data-pitier="4"]').click(); check(!rows() && /can't make any P4/.test(q('#piOut').innerText), 'no P4'); fits('empty');
        q('[data-pifrom="3"]').click(); check(rows() === 8 && /^3 planets/.test(q('#piLayout').innerText) && /bought inputs/.test(q('#piOut').innerText), 'P4 from bought P3: ' + q('#piLayout').innerText);
        q('[data-pifrom="0"]').click(); q('[data-pitier="2"]').click();
        const day = () => q('tr[data-piid] td:nth-child(4) b').innerText, set = (k, v) => { const e = q('[data-pi="' + k + '"]'); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
        check(q('[data-pi="fee"]').value === 'mkt', 'the market fees'); const fees = q('#piAt').innerText; set('fee', 'own'); check(q('#piAt').innerText !== fees, 'fees by the skills'); set('fee', 'mkt'); check(q('#piAt').innerText === fees, 'and back');
        const was = day(); set('haul', '500'); check(day() !== was && /m³/.test(q('.pi-units').innerText) && /Hauling counts/.test(q('#piOut').innerText), 'hauling'); fits('hauling'); set('haul', '0'); check(day() === was, 'no hauling');
        await until(() => all('td[data-pivol]').every((e) => /^3\d\d|^300|^29\d/.test(e.innerText.trim().replace(/^Volume\/day\s*/, ''))), 'units traded: ' + q('td[data-pivol]').innerText);
        check(all('td[data-pivol] .pi-skc').length > 0, 'more than the region trades'); check(/#mkt=\d+$/.test(q('a.pi-mkt').href), 'link to the market'); fits('volume');
        q('[data-piview="board"]').click(); check(all('.pi-b').length === 83 && q('.pi-tiers').hidden && all('.pi-b.no').length === 5 + 5 + 11 + 16 + 8, 'board: ' + all('.pi-b.no').length); fits('board');
        const press = (n) => all('.pi-b').find((e) => e.querySelector('span').firstChild.data === n).click(), lit = () => all('.pi-b.need').map((e) => e.querySelector('span').firstChild.data).sort().join();
        press('Coolant'); check(lit() === 'Aqueous Liquids,Electrolytes,Ionic Solutions,Water' && all('.pi-b.off').length > 60 && !q('.pi-lack'), 'lit: ' + lit()); fits('lit');
        // the lines: one for each branch of each link, from the right edge of a box to the left edge of what it goes into; none on a phone, where the boxes say it
        press('Integrity Response Drones');
        const wide = innerWidth > 760, near = (a, b) => Math.abs(a - b) < 2, lineEnds = (what) => {
          const o = q('.pi-board').getBoundingClientRect(), rect = (id) => q('.pi-b[data-pipick="' + id + '"]').getBoundingClientRect();
          all('.pi-links path').forEach((e) => { const n = e.getAttribute('d').match(/-?\d+/g).map(Number), a = rect(e.dataset.a), z = rect(e.dataset.z);
            check(near(n[0], a.right - o.left) && n[1] > a.top - o.top && n[1] < a.bottom - o.top && near(n[6], z.left - o.left) && n[7] > z.top - o.top && n[7] < z.bottom - o.top, what + ': a line misses its box'); });
        };
        check(all('.pi-links path').length === (wide ? 48 : 0) && all('.pi-key').length === 3 && all('.pi-b.many').length === 12, 'lines: ' + all('.pi-links path').length); lineEnds('drawn'); fits('lines');
        const label = q('.pi-b.need .pi-to'); check(wide ? getComputedStyle(label).display === 'none' : /^→ /.test(label.innerText), 'into what, on the box');
        const viral = all('.pi-b.need').find((e) => /Viral Agent/.test(e.innerText)); viral.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
        check(all('.pi-b.hot').length === 7 && /Viral Agent → Hazmat Detection Systems/.test(q('#piTrace').innerText) && all('.pi-links path.hot').length === (wide ? 6 : 0), 'one followed: ' + all('.pi-b.hot').length + ' ' + all('.pi-links path.hot').length);
        q('#piH').dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })); check(!q('.pi-b.hot'), 'and all again');
        q('.pi-key').click(); check(q('.pi-key').getAttribute('aria-pressed') === 'true' && all('.pi-b.hot').length > 8, 'a branch kept'); q('.pi-key').click(); check(!q('.pi-b.hot'), 'and let go');
        if (wide) {   // the window narrower, then another language: the lines go along
          const first = q('.pi-links path').getAttribute('d'); frameElement.width = 1000; await until(() => q('.pi-links path').getAttribute('d') !== first, 'the lines after a resize'); lineEnds('resized');
          const lang = (l) => { const e = q('#dpLang'); e.value = l; e.dispatchEvent(new Event('change', { bubbles: true })); };
          lang('ko'); await until(() => { if (!/산소/.test(q('.pi-board').innerText)) return false; try { lineEnds('in Korean'); return true; } catch (e) { return false; } }, 'the lines in Korean'); lang('en'); await until(() => /Oxygen/.test(q('.pi-board').innerText), 'English'); frameElement.width = 1280;
        }
        press('Rocket Fuel'); check(/Suspended Plasma/.test(q('.pi-lack').innerText) && q('.pi-b.on.no'), 'what is missing here'); press('Coolant');
        q('[data-pirow]').click(); check(q('.pi-hit') && /Coolant/.test(q('.pi-hit').innerText) && !q('.pi-tiers').hidden, 'back to its row');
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
