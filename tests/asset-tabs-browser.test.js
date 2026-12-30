'use strict';
// My assets, a tab for each character, on the real page in Chrome at 1280 and 390 px: totals, items and places of the one
// chosen; a character without access, one still loading, one that failed and one with nothing; twelve characters.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { start } = require('./asset-page');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function exercise() {
  const errors = [], q = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)], many = /many=1/.test(location.search);
  addEventListener('error', (e) => errors.push(e.message));
  localStorage.setItem('wcmap:lang', '"en"');
  const finish = (v) => { parent.document.getElementById('result').textContent = 'TABS_RESULT ' + v; };
  const check = (ok, what) => { if (!ok) throw Error(what); };
  // reading IndexedDB (the wallet's record) does not hold the browser's virtual clock, a request does
  const tick = () => new Promise((ok) => { const x = new XMLHttpRequest(); x.onloadend = ok; x.open('GET', 'app/map.css'); x.send(); });
  const until = async (f, what) => { for (let i = 0; i < 300; i++) { if (f()) return; await tick(); await new Promise((ok) => setTimeout(ok, 20)); } throw Error('waited for ' + what + ' ' + (q('.as-hero-v') ? q('.as-hero-v').title + ' ' + (q('.as-hero-split') || {}).innerText : (q('#mmain') || q('#mkt')).innerText.slice(0, 300)).replace(/[<\s]+/g, ' ')); };
  const tab = (name) => all('.as-tab').find((b) => b.innerText.includes(name)), press = (name) => { const b = tab(name); check(b && b.getClientRects().length, 'no tab ' + name); b.click(); check(tab(name).getAttribute('aria-selected') === 'true', 'not chosen: ' + name); };
  const total = () => Math.round(+q('.as-hero-v').title.replace(/[^\d.]/g, '')), body = () => q('#mmain').innerText, rows = () => all('.as-t tbody.as-place').length;
  const narrow = (what) => { check(document.documentElement.scrollWidth <= innerWidth + 1, 'page wider than the window: ' + what); all('.as-tab,.as-tabs select').forEach((e) => { const r = e.getBoundingClientRect(); check(r.left >= 0 && r.right <= innerWidth + 1, 'tab outside: ' + what + ' ' + e.innerText); }); };
  addEventListener('load', () => setTimeout(async () => {
    try {
      q('[data-view="mkt"]').click();
      await until(() => q('#mnav [data-board="assets"]'), 'the market menu');
      q('#mnav [data-board="assets"]').click();
      if (many) {
        await until(() => q('.as-hero-v') && total() === 78 * 250e6, 'twelve lists');
        check(all('.as-tab').length === 6 && q('#asChar').options.length === 13, 'five largest and a list: ' + all('.as-tab').length);
        check(tab('Pilot L') && tab('Pilot H') && !tab('Pilot A'), 'the largest have tabs');
        narrow('many');
        q('#asChar').value = '201'; q('#asChar').dispatchEvent(new Event('change', { bubbles: true }));
        check(total() === 250e6 && tab('Pilot A').getAttribute('aria-selected') === 'true' && all('.as-tab').length === 7, 'picked from the list');
        check(q('#asChar').value === '201' && !q('.as-chars-fold'), 'the list shows who is chosen');
        press('All characters'); check(total() === 78 * 250e6 && q('.as-chars-fold'), 'back to all');
        q('.as-chars-fold').open = true; all('.as-clist button').find((b) => b.innerText === 'Pilot B Sample').click();
        check(total() === 500e6, 'picked from the folded list');
      } else {
        const A = 1200 * 5 + 500e6 + 1e9, B = 500 * 5 + 2.5e9 + 250e6 + 2e9;
        await until(() => tab('Aria') && !/Loading/.test(tab('Aria').innerText) && !/Loading/.test(tab('Bo').innerText), 'the first lists');
        check(all('.as-tab').length === 7 && !q('#asChar') && !q('.as-chars'), 'a tab each');
        press('Dee'); check(/Loading/.test(tab('Dee').innerText) && !q('.as-hero') && /Loading/.test(all('#asResults > .mnote').pop().innerText) && !/expired/.test(body()), 'still loading');
        await until(() => { press('Aria'); return q('.as-hero-v') && total() === A; }, 'the wallet');
        window.release();
        await until(() => !/Loading/.test(tab('Dee').innerText), 'the last list');
        check(document.activeElement === tab('Aria') || document.activeElement === document.body, 'focus');
        check(total() === A && rows() === 2, 'Aria: ' + total() + ' ' + rows());
        check(!q('[data-act="asBy"][data-v="char"]') && !q('[data-act="asMap"]') && !q('.as-safe'), 'only what is about one character');
        q('[data-act="asTab"][data-v="place"]').click(); check(rows() === 2, 'places of Aria ' + rows()); narrow('Aria');
        press('Bo'); check(document.activeElement === tab('Bo'), 'the tab keeps the focus');
        check(total() === B && rows() === 3 && q('.as-safe'), 'Bo: ' + total() + ' ' + rows());
        press('Dee'); check(total() === 180e6 && rows() === 1, 'Dee: ' + total());
        press('Eko'); check(total() === 5 && /This character has no assets/.test(body()), 'nothing there');
        press('Cyn'); check(!q('.as-hero') && all('[data-act="asGrant"]').length === 1 && /Cyn/.test(q('[data-act="asGrant"]').innerText), 'asks for access'); narrow('Cyn');
        press('Fay'); check(/403/.test(tab('Fay').innerText) && !q('.as-hero') && !q('[data-act="asGrant"]'), 'says what failed'); narrow('Fay');
        press('All characters'); check(total() === A + B + 180e6 + 5 && q('[data-act="asBy"][data-v="char"]'), 'all: ' + total());
        // Inject a public global book only. Quantity must stay on the device.
        const realBook = WCMkt.hubBook;
        let bid = 5e6;
        WCMkt.hubBook = (h, type, opt) => type === 44992 ? Promise.resolve({st:{buy:bid, sell:bid+1000}, at:Date.now()}) : realBook(h,type,opt);
        const edit = () => q('[data-act="asVault"]').click();
        const enter = value => { const el = q('#vaultInput'); el.value = value; el.dispatchEvent(new Event('input')); };
        const savePlex = async () => { q('#vaultSave').click(); await until(() => !q('#vaultDialog'), 'vault save'); };
        edit();
        await until(() => q('#vaultRate').innerText.includes('5,000,000'), 'global bid');
        check(q('#vaultPilot').value === '101' && q('#vaultDialog').scrollWidth <= q('#vaultDialog').clientWidth + 1, 'vault picker fits');
        enter('-2'); check(q('#vaultSave').disabled, 'negative rejected');
        enter('10'); await savePlex();
        check(total() === A+B+180e6+5+50e6 && q('.as-vault').innerText.includes('10 PLEX'), 'vault included once');
        press('Bo'); check(total() === B, 'separate vault');
        edit(); q('#vaultUnit').value = 'isk'; q('#vaultUnit').dispatchEvent(new Event('change'));
        enter('12,000,000');
        check(q('#vaultPreview').innerText.includes('2 PLEX') && q('#vaultPreview').innerText.includes('2,000,000 ISK left'), 'whole PLEX and remainder');
        await savePlex();
        check(total() === B+10e6 && localStorage.getItem('wcmap:plexVault:102') === '2', 'save whole PLEX');
        press('All characters');
        check(total() === A+B+180e6+5+60e6 && q('.as-vault').innerText.includes('12 PLEX'), 'two vaults');
        edit(); enter('19'); bid = 6e6; q('#vaultRetry').click();
        await until(() => q('#vaultRate').innerText.includes('6,000,000'), 'price update');
        check(q('#vaultInput').value === '19' && total() === A+B+180e6+5+72e6, 'draft survives price refresh');
        q('#vaultCancel').click(); await until(() => !q('#vaultDialog'), 'cancel');
        for (const name of ['Aria','Bo']) { press(name); edit(); enter('0'); await savePlex(); }
        press('All characters'); check(total() === A+B+180e6+5, 'cleared');
        WCMkt.hubBook = realBook;
        await until(() => { q('[data-act="asVal"][data-v="buy"]').click(); return total() !== A + B + 180e6 + 5; }, 'Jita prices');
        check(total() === Math.round((A + B - 3e9 + 180e6) * 0.8 + 3e9 + 5), 'all at Jita buy ' + total());
        press('Aria'); check(total() === (1200 * 5 + 500e6) * 0.8 + 1e9, 'Aria at Jita buy ' + total());
        WCMktView.openAssets(30000142); check(tab('All characters').getAttribute('aria-selected') === 'true', 'a system from the map shows everyone');
      }
      check(!errors.length, errors.join(', '));
      finish('PASS');
    } catch (e) { finish('FAIL ' + e.message); }
  }, 300));
}

test('a tab for each character in My assets', { skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 170000 }, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const pages = { 'exercise.js': { type: 'application/javascript', body: '(' + exercise.toString() + ')()' } };
  for (const w of [1280, 390]) for (const m of ['', '?many=1']) pages['in' + w + (m ? 'm' : '')] = { type: 'text/html', body: '<!doctype html><output id="result"></output><iframe width="' + w + '" height="844" src="/map.html' + m + '"></iframe>' };
  const server = await start(pages, ['exercise.js']);
  t.after(() => server.close());
  const got = await Promise.all(Object.keys(pages).filter((k) => /^in/.test(k)).map(async (k) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-tabs-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1400,1000', '--virtual-time-budget=20000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + k], { timeout: 80000, maxBuffer: 4000000 });
    return k + ' ' + (/TABS_RESULT ([^<]+)/.exec(stdout) || [0, 'no result'])[1];
  }));
  assert.deepEqual(got, ['in1280 PASS', 'in1280m PASS', 'in390 PASS', 'in390m PASS']);
});
