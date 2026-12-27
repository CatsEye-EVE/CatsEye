// Two browsers with a profile of their own, a PC of 1280 px and a phone of 390 px, on the real page: the PC switches the sync on,
// the phone comes in with another character and the code, both change things and see each other's, the phone takes its merge back,
// the membership ends, the PC deletes everything. The login leaves the page and comes back, as on the web.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { sqlite } = require('./sync-setup');
const { open } = require('./sync-page');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function exercise() {
  const D = window.dev, me = /d=(\w+)/.exec(document.cookie)[1], q = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
  const mark = (n, c) => ({ c: c || '#ff0000', n, t: 5, d: 0 }), errors = [];
  addEventListener('error', (e) => errors.push(e.message)); addEventListener('unhandledrejection', (e) => errors.push('unhandled ' + (e.reason && e.reason.message)));
  let at = +sessionStorage.getItem('at') || 0;   // the step goes on after the login came back
  if (!at) {
    D.keep('lang', 'en');
    if (me === 'pc') { D.keep('bm', { items: { 30000142: mark('Trade'), 30002187: mark('Staging') }, avoid: [30000144], area: [] }); D.keep('follows', [{ id: 95000001, kind: 'character', name: 'Foe Sample', c: '#5fca86' }]); D.keep('jdc', 5); }
    else { D.keep('bm', { items: { 30002659: mark('From the phone') }, avoid: [], area: [] }); D.keep('jdc', 3); }
  }
  const check = (ok, what) => { if (!ok) throw Error(what); }, finish = (v) => { parent.document.getElementById('result').textContent = 'SYNC_RESULT ' + v; };
  const press = (s) => { const b = q(s); check(b, 'no ' + s + ' in: ' + (q('.sy-win') || q('#ssoPop')).innerText.slice(0, 300)); b.click(); }, win = () => (q('.sy-win') ? q('.sy-win').innerText : ''), sees = (x) => D.until(() => win().includes(x), x + ', but: ' + win().slice(0, 300));
  const step = (n) => { at = n; sessionStorage.setItem('at', n); }, fits = (what) => { const w = q('.sy-win'), b = q('.sy-win .adm-body'); check(b.scrollWidth <= b.clientWidth + 1 && w.getBoundingClientRect().right <= innerWidth + 1, what + ' is wider than the window'); all('.sy-win button').forEach((x) => check(x.scrollWidth <= x.clientWidth + 1, what + ': cut ' + x.innerText)); };
  const menu = async () => { if (q('#ssoPop').hidden) q('#ssoBtn').click(); await D.until(() => q('[data-sso="sync"]'), 'the button'); press('[data-sso="sync"]'); await D.until(() => q('.sy-win'), 'the window'); };
  const sync = async (f, what) => { await D.until(async () => { await WCSync.run(true); return f(); }, what, 80); };
  addEventListener('load', () => setTimeout(async () => {
    try {
      await D.until(() => window.WCSSO && q('#ssoBtn') && !q('#ssoBox').hidden, 'the page');
      if (at === 0) {
        check(!window.WCSync, 'nothing is loaded for somebody who does not use it');
        step(1); await D.get('next?d=' + me + '&id=' + (me === 'pc' ? 90000001 : 90000002));
        if (me === 'phone') await D.hear('two');
        q('#ssoBtn').click(); if (me === 'phone') q('[data-permission="wp"]').click();   // the phone's login may do more than say a name
        press('[data-sso="login"]'); return;
      }
      if (me === 'pc') {
        if (at === 1) {
          await D.until(() => WCSSO.current(), 'the login'); check(WCSSO.current().name === 'Olga Sample', 'Olga');
          await menu(); fits('the start'); check(/operat|run Cat/.test(win()), 'says who can read it');
          check(!q('[data-sy="goAs"]') && /waypoint/.test(win()), 'a plain login also needs a separate sync login');
          step(3); press('[data-sy="go"]'); return;
        }
        if (at === 3) {
          await sees('not in a sync yet'); press('[data-sy="new"]');
          await D.until(() => q('.sy-code code'), 'the code'); fits('the code'); check(/^\w{4}-\w{4}-\w{4}$/.test(q('.sy-code code').textContent), 'as three groups');
          await D.say('code', q('.sy-code code').textContent);
          step(2); await D.get('next?d=pc&id=90000002'); press('[data-sy="add"]'); return;
        }
        await sees('Bo Sample'); check(all('.sy-chars li').length === 2, 'two characters'); check(WCSSO.chars().length === 1, 'joining adds no login to the map');
        await D.say('two'); await D.hear('merged');
        await sync(() => D.kept('bm').items[30002659], 'the bookmark of the phone'); check(/From the phone/.test(q('#bmList') ? q('#bmList').innerText : document.body.innerText), 'and it is on the screen');
        check(D.kept('jdc') === 5 && q('#jdc').value === '5', 'the setting of the bundle stays');
        q('#jdc').value = '4'; q('#jdc').dispatchEvent(new Event('change', { bubbles: true })); q('[data-sy="close"]').click(); check(!q('.sy-win'), 'closed');
        await D.nap(1500); await sync(() => !Object.keys(D.kept('syncDoc').p).length, 'sent'); await D.say('jdc');
        await D.hear('undone'); await sync(() => !D.kept('bm').items[30002659], 'what the phone brought is gone'); check(D.kept('bm').items[30000142], 'the own ones stay');
        await D.get('world?on=0'); await WCSync.run(true); await menu(); await sees('No membership'); check(/Paused · last synced/.test(win()) && !/On · last/.test(win()), 'it says so'); fits('without a membership'); check(D.kept('bm').items[30000142] && D.kept('jdc') === 4, 'the settings stay');
        await D.get('world?on=1'); press('[data-sy="now"]'); await sees('On · last synced');
        press('[data-sy="wipe"]'); await sees('cannot be brought back'); press('[data-sy="yes"]'); await sees('Everything in the store is deleted'); check(!D.kept('sync') && !D.kept('syncDoc') && D.kept('bm').items[30000142], 'off, with the settings');
      } else {
        if (at === 1) {
          await D.until(() => WCSSO.current(), 'the login'); await menu(); check(!q('[data-sy="goAs"]'), 'a login that may do more is not sent'); fits('the start');
          step(2); press('[data-sy="go"]'); return;
        }
        await D.until(() => q('#syCode'), 'the box for the code, but: ' + win()); check(document.activeElement === q('#syCode'), 'the cursor stands in it'); fits('the box');
        q('#syCode').value = 'AAAA-BBBB-CCCC'; press('.sy-win [type="submit"]'); await sees('does not fit'); check(!WCSync.active(), 'nothing opened');
        q('#syCode').value = (await D.hear('code')).toLowerCase(); press('.sy-win [type="submit"]'); await sees('settings of its own'); fits('the choice');
        press('[data-sy="both"]'); await sees('On · last synced'); fits('on');
        const has = Object.keys(D.kept('bm').items); check(['30000142', '30002187', '30002659'].every((x) => has.includes(x)), 'both sides: ' + has); check(q('#jdc').value === '5', 'taken over at once: ' + q('#jdc').value);
        check(/Foe Sample/.test(q('#followCard').textContent), 'the tracked name is on the page');
        const lang = q('#lang'); for (const l of [...lang.options].map((o) => o.value)) { lang.value = l; lang.dispatchEvent(new Event('change', { bubbles: true })); await D.nap(30); fits('the window in ' + l); }
        lang.value = 'en'; lang.dispatchEvent(new Event('change', { bubbles: true }));
        await D.say('merged'); await D.hear('jdc'); await sync(() => D.kept('jdc') === 4, 'the change of the PC'); check(q('#jdc').value === '4', 'shown');
        press('[data-sy="undo"]'); await sees('switch the sync off'); press('[data-sy="yes"]'); await sees('from before the merge are back');
        check(Object.keys(D.kept('bm').items).join() === '30002659' && D.kept('jdc') === 3 && q('#jdc').value === '3' && !/Foe Sample/.test(q('#followCard').textContent), 'as it was: ' + JSON.stringify([D.kept('bm'), D.kept('jdc'), D.kept('follows')]));
        check(!WCSync.active(), 'and off'); await D.say('undone');
      }
      check(!errors.length, errors.join(', ')); finish('PASS');
    } catch (e) { finish('FAIL ' + me + ' step ' + at + ': ' + e.message + ' ' + errors.join(', ')); D.say('two'); }
  }, 300));
}

test('two browsers, one set of settings', { skip: !sqlite || (!chrome && !process.env.GITHUB_ACTIONS) ? 'needs Chrome on the Linux runner' : false, timeout: 200000 }, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const site = await open(exercise); t.after(() => site.close());
  const got = await Promise.all([['pc', 1280], ['phone', 390]].map(async ([d, w]) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-sync-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1400,1000', '--virtual-time-budget=150000', '--dump-dom', site.url + '/device?d=' + d + '&w=' + w], { timeout: 150000, maxBuffer: 8000000 });
    return d + ' ' + (/SYNC_RESULT ([^<]+)/.exec(stdout) || [0, 'no result'])[1];
  }));
  assert.deepEqual(got, ['pc PASS', 'phone PASS']);
  assert.equal(site.s.env.DB.db.prepare('SELECT (SELECT COUNT(*) FROM bundles) + (SELECT COUNT(*) FROM chars) + (SELECT COUNT(*) FROM devices) AS n').get().n, 0, 'the store is empty again');
});
