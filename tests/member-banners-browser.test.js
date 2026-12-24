'use strict';
// A membership on the real page in Chrome, 1280 and 390 px: the comparison table shows the turning ring on the reader's own
// portrait in seven languages; a tier brings the switch for the banners, the notice stays, and all returns when the tier goes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { open } = require('./member-page');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function exercise() {
  const errors = [], q = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
  addEventListener('error', (e) => errors.push(e.message));
  localStorage.setItem('wcmap:lang', '"en"');
  const finish = (v) => { parent.document.getElementById('result').textContent = 'MEMBER_RESULT ' + v; };
  const check = (ok, what) => { if (!ok) throw Error(what); };
  const seen = (s) => !!q(s) && q(s).getClientRects().length > 0, settings = () => { if (q('#lookPop').hidden) q('#look').click(); }, until = (f, what) => window.looks.until(f, what);
  const lang = (l) => { q('#lang').value = l; q('#lang').dispatchEvent(new Event('change', { bubbles: true })); };
  addEventListener('load', () => setTimeout(async () => {
    try {
      await until(() => seen('#promo .promo-slide') && q('#notice .notice-slide'), 'the banner and the notice');
      settings(); check(!q('#lookPromo'), 'no switch without a tier');
      window.looks.rows('Ruby'); await until(() => q('#lookPromo'), 'the switch');
      check(!q('#lookPromo').checked && seen('#promo'), 'a tier hides nothing by itself');
      q('#lookPromo').click(); check(!seen('#promo') && q('#notice .notice-slide'), 'no banner, the notice stays');
      for (const l of [...q('#lang').options].map((o) => o.value)) { lang(l); settings(); check(q('#lookPop').scrollWidth <= q('#lookPop').clientWidth + 1, l + ': the settings are wider than their window'); }
      lang('en');
      window.looks.rows(null); await until(() => seen('#promo .promo-slide'), 'the banner back'); check(!q('#lookPromo') && localStorage.getItem('wcmap:promoOff') === 'true', 'the choice is kept');
      window.looks.rows('Obsidian'); await until(() => !seen('#promo'), 'hidden again'); if (!q('#lookPop').hidden) q('#look').click();
      // the table
      q('#ssoBtn').click(); q('[data-sso="tiers"]').click(); await until(() => seen('#opiTiers .opi-tt-r'), 'the table');
      for (const l of [...q('#lang').options].map((o) => o.value)) {
        lang(l); await until(() => seen('#opiTiers .opi-tt-r'), l + ': the table');
        const t = q('.opi-tt'), box = t.getBoundingClientRect(), r = all('.opi-tt-r .tier-ring');
        check(box.right <= innerWidth + 1 && t.scrollWidth <= t.clientWidth + 1, l + ': the table is wider than the page, ' + box.right);
        check(r.length === 2 && r.every((x) => { const b = x.getBoundingClientRect(); return Math.round(b.width) === 46 && Math.round(b.height) === 46 && x.querySelector('img[src*="/90000001/portrait"]'); }), l + ': rings');
        check(r.every((x) => { const c = getComputedStyle(x, '::before'); return matchMedia('(prefers-reduced-motion: reduce)').matches ? c.animationName === 'none' : c.animationName === 'tier-turn' && c.animationIterationCount === 'infinite'; }), l + ': turning');
      }
      check(!errors.length, errors.join(', '));
      finish('PASS');
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 300));
}

test('the ring in the comparison table and the hidden banners of a member', { skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 170000 }, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const pages = {}; for (const w of [1280, 390]) pages['in' + w] = { type: 'text/html', body: '<!doctype html><output id="result"></output><iframe width="' + w + '" height="844" src="/map.html"></iframe>' };
  const server = await open(exercise, pages);
  t.after(() => server.close());
  const got = await Promise.all(Object.keys(pages).map(async (k) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-member-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1400,1000', '--virtual-time-budget=60000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + k], { timeout: 100000, maxBuffer: 4000000 });
    return k + ' ' + (/MEMBER_RESULT ([^<]+)/.exec(stdout) || [0, 'no result'])[1];
  }));
  assert.deepEqual(got, ['in1280 PASS', 'in390 PASS']);
});
