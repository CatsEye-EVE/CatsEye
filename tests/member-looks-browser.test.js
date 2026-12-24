'use strict';
// The looks of a member on the real page in Chrome, 1280 and 390 px: the list gives a tier, the themes open, the banners go
// and the notice stays; the tier is taken away and everything is as before; a locked room shows the stones of checked pilots.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { open } = require('./looks-page');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function exercise() {
  const errors = [], q = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)], html = document.documentElement;
  addEventListener('error', (e) => errors.push(e.message));
  localStorage.setItem('wcmap:lang', '"en"'); localStorage.setItem('wcmap:theme', JSON.stringify({ t: 'classic', a: '', cvd: false, fz: '' }));
  const finish = (v) => { parent.document.getElementById('result').textContent = 'LOOKS_RESULT ' + v; };
  const check = (ok, what) => { if (!ok) throw Error(what); };
  const on = () => html.dataset.theme, seen = (s) => !!q(s) && q(s).getClientRects().length > 0, look = (k) => q('[data-look-m="' + k + '"]'), settings = () => { if (q('#lookPop').hidden) q('#look').click(); };
  const tier = async (x, level) => { window.looks.rows(x); await window.looks.until(() => WCTheme.level() === level, (x || 'no tier') + ', level ' + WCTheme.level()); };
  addEventListener('load', () => setTimeout(async () => {
    try {
      await window.looks.until(() => seen('#promo .promo-slide') && q('#notice .notice-slide'), 'the banner and the notice');
      settings(); check(all('.look-mem .locked').length === 3 && !q('#lookPromo'), 'without a tier: three themes to see, none to use');
      await tier('Ruby', 1);
      check(on() === 'classic' && seen('#promo'), 'a tier changes nothing by itself');
      check(all('.look-mem .locked').length === 1 && look('obsidian').classList.contains('locked'), 'Obsidian stays closed to Ruby');
      look('ruby').click(); check(on() === 'ruby' && look('ruby').getAttribute('aria-pressed') === 'true' && !q('[data-look-t][aria-pressed="true"]'), 'Ruby on: ' + on());
      check(getComputedStyle(document.body).backgroundColor === 'rgb(18, 12, 14)', 'its ground ' + getComputedStyle(document.body).backgroundColor);
      q('#lookPromo').click(); check(!seen('#promo') && q('#notice .notice-slide'), 'no banner, the notice stays');
      const pop = q('#lookPop').getBoundingClientRect(); check(pop.left >= 0 && pop.right <= innerWidth, 'the settings fit');
      for (const l of [...q('#lang').options].map((o) => o.value)) {
        q('#lang').value = l; q('#lang').dispatchEvent(new Event('change', { bubbles: true })); settings();
        all('.look-mem button').forEach((b) => check(b.scrollWidth <= b.clientWidth + 1 && b.textContent.trim(), l + ': cut ' + b.textContent));
        check(q('#lookPop').scrollWidth <= q('#lookPop').clientWidth + 1, l + ': the settings are wider than their window');
      }
      q('#lang').value = 'en'; q('#lang').dispatchEvent(new Event('change', { bubbles: true }));
      // the membership ends: as it was before, on its own
      await tier(null, 0); check(on() === 'classic' && seen('#promo .promo-slide'), 'back to Classic with the banner: ' + on());
      check(JSON.parse(localStorage.getItem('wcmap:theme')).m === 'ruby' && localStorage.getItem('wcmap:promoOff') === 'true', 'the choice is kept');
      await tier('Obsidian', 2); check(on() === 'ruby' && !seen('#promo'), 'and returns with the next one: ' + on());
      settings(); look('obsidian').click(); check(on() === 'obsidian', 'Obsidian on');
      q('[data-look-t="graphite"]').click(); check(on() === 'graphite', 'a free theme takes it off'); q('#look').click();
      // a locked room
      if (innerWidth > 860) {
        await window.looks.room();
        const rows = [...all('.dr-people').pop().children].map((li) => li.querySelector('.dr-nm').textContent.replace(/ .*/, '') + ':' + [...li.querySelectorAll('.dr-gem')].map((g) => (/gems\/(\w+)/.exec(g.src) || [0, 'logo'])[1]).join('+'));
        check(rows.join(' ') === 'Olga:obsidian+logo Ada:ruby Bo: Vi:vip+logo Cyn:', 'the list: ' + rows.join(' '));
        check(q('#drawRoom').scrollWidth <= q('#drawRoom').clientWidth + 1, 'the room window');
      }
      check(!errors.length, errors.join(', '));
      finish('PASS');
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 300));
}

test('themes, banners and marks of a member', { skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 170000 }, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const pages = {}; for (const w of [1280, 390]) pages['in' + w] = { type: 'text/html', body: '<!doctype html><output id="result"></output><iframe width="' + w + '" height="844" src="/map.html"></iframe>' };
  const server = await open(exercise, pages);
  t.after(() => server.close());
  const got = await Promise.all(Object.keys(pages).map(async (k) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-looks-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1400,1000', '--virtual-time-budget=60000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + k], { timeout: 100000, maxBuffer: 4000000 });
    return k + ' ' + (/LOOKS_RESULT ([^<]+)/.exec(stdout) || [0, 'no result'])[1];
  }));
  assert.deepEqual(got, ['in1280 PASS', 'in390 PASS']);
});
