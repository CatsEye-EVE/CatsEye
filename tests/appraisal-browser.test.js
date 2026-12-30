// The appraisal and the tools' own windows in Chrome: the light pages (appraisal.html, gank.html, wormholes.html, pi.html), the utility menu of
// the full app and ?tool=pvp. Prices come from local fixtures only.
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

function parentPage() {
  const frame = document.querySelector('iframe'), out = document.getElementById('result'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const lang = location.pathname.slice(1), at = { ko: 0, ru: 2 }[lang], EVIL = '"><img src=x data-evil onerror="parent.evil=1">';
  let w, d, copied = '', asked = [], slow = 0;
  const q = (s) => d.querySelector(s), check = (v, label) => { if (!v) throw Error(label); }, errors = [];
  const until = async (f, label) => { for (let i = 0; i < 200; i++) { if (f()) return; await wait(20); } throw Error('timeout ' + label); };
  const T = (key, ...a) => w.WCText[key][at].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const put = (sel, v, type) => { q(sel).value = v; q(sel).dispatchEvent(new w.Event(type || 'input', { bubbles: true })); };
  const text = () => q('#apOut').textContent;
  // the longest fixed part of a text is on the page
  const has = (key) => text().includes(w.WCText[key][at].split(/\{\d\}/).sort((a, b) => b.length - a.length)[0]);
  const open = async (url) => {
    await new Promise((r) => { frame.onload = r; frame.src = 'about:blank'; });
    await new Promise((r) => { frame.onload = r; frame.src = url; });
    w = frame.contentWindow; d = frame.contentDocument;
    w.addEventListener('error', (e) => errors.push(e.message));
    Object.defineProperty(w.navigator, 'clipboard', { configurable: true, value: { writeText: async (s) => { copied = s; } } });
    if (!w.WCMkt) return;
    // sell 10 and buy 8 at the station; one buy order at 9 from the next system reaches it; Amarr is twice as dear
    const x = (station) => (station === 60003760 ? 1 : 2);
    w.WCMkt.stationPrices = async (station, types) => {
      asked.push(station);
      if (slow) { const ms = slow; slow = 0; await wait(ms); }
      const o = {};
      types.forEach((t) => { if (t !== 35) o[t] = { sell: 10 * x(station), buy: 8 * x(station), sell5: 11 * x(station), buy5: 7 * x(station) }; });
      Object.defineProperty(o, 'at', { value: Date.now() });
      return o;
    };
    w.WCMkt.orders = async (region, type) => (type === 35 ? [] : [{ is_buy_order: false, price: 10, volume_remain: 1e9, location_id: 60003760, system_id: 30000142 },
      { is_buy_order: true, price: 8, volume_remain: 1e9, location_id: 60003760, system_id: 30000142, range: 'station' },
      { is_buy_order: true, price: 9, volume_remain: 1e9, location_id: 1, system_id: 30000144, range: '1' }]);
    w.WCMkt.historyAt = async () => [100, 100, 100, 100, 150].map((p, i) => [Math.floor(Date.now() / 864e5) - 6 + i, p, p, p, 5, 1]);
  };
  const sum = () => +(q('.ap-sum').textContent.replace(/[^\d]/g, ''));
  (async () => {
    localStorage.setItem('wcmap:lang', JSON.stringify(lang));
    localStorage.setItem('wcmap:welcome', '1');
    // the light page
    await open('/appraisal.html');
    await until(() => q('#apIn'), 'page');
    check(d.title.startsWith(T('util.ap')) && q('#dpSub').textContent === T('util.ap'), 'page name');
    check(q('#apPage').hidden, 'no link to itself');
    q('#apRun').click();
    check(q('#apSay').textContent === T('ap.empty'), 'nothing pasted');
    put('#apIn', 'nothing here'); q('#apRun').click();
    await until(() => q('#apSay').textContent === T('ap.none'), 'no items');
    put('#apIn', 'Tritanium 100\nTritanium 100\nPyerite 5\n' + EVIL); q('#apRun').click();
    await until(() => has('ap.checked'), 'order books read');
    // 200 Tritanium: 9 with the reaching buy order, 10 to sell, so 9.5 between them
    check(sum() === 1900, 'split total ' + sum());
    check(text().includes(T('ap.fails1')) && q('.ap-warn li').textContent === EVIL, 'the unread line is shown as text');
    check(has('ap.missing1') && q('.ap-miss'), 'an item without a price is named');
    check(has('ap.part'), 'each side says how many items it lacks');
    check(d.querySelectorAll('.ap-t tbody tr').length === 2 && q('.ap-t td.up').textContent.includes('50'), 'merged lines and the 30-day change');
    put('#apSide', 'sell', 'change'); check(sum() === 2000, 'sell ' + sum());
    put('#apPct', '90', 'change'); check(sum() === 1800, '90 percent ' + sum());
    put('#apSide', 'buy', 'change'); check(sum() === 1620, 'buy orders in range ' + sum());
    put('#apPct', '100', 'change');
    q('#apMerge').click(); check(d.querySelectorAll('.ap-t tbody tr').length === 3, 'lines as pasted'); q('#apMerge').click();
    q('[data-apunit="1"]').click(); check(q('.ap-t tbody tr td:nth-child(4)').textContent === '9', 'one unit'); q('[data-apunit="0"]').click();
    q('[data-apsort="n"]').click(); check(q('.ap-t tbody tr td:nth-child(2)').textContent === '200', 'largest first');
    q('[data-apsort="n"]').click(); check(q('.ap-t tbody tr td:nth-child(2)').textContent === '5', 'smallest first');
    q('[data-apcopy]').click(); check(/\t200\t9\t10$/m.test(copied), 'copied table ' + copied);
    put('#apNote', EVIL);
    put('#apHub', 'amarr', 'change');
    await until(() => q('.ap-kind') && q('.ap-kind').textContent.includes(q('#apHub').selectedOptions[0].textContent), 'another hub');
    check(asked.includes(60008494), 'asked Amarr');
    put('#apHub', 'jita', 'change');
    await until(() => q('.ap-sum') && sum() === 1800 && q('.ap-memo'), 'back in Jita');
    check(q('.ap-memo').textContent === EVIL, 'the note is shown as text');

    put('#apIn', 'Pyerite 5'); q('#apRun').click();
    await until(() => q('.ap-head .ht-dl') && has('ap.checked'), 'nothing priced');
    check([...d.querySelectorAll('.ap-head dd')].slice(0, 3).every((x) => x.textContent === '\u2013') && q('.ap-sum').textContent === '\u2013', 'an unknown total is not 0');

    // reprocessing: 100 Veldspar is one batch
    put('#apIn', 'Veldspar 250'); q('#apRun').click();
    await until(() => q('.ap-sum') && q('.ap-t') && text().includes('250'), 'ore');
    q('[data-aptab="re"]').click();
    await until(() => q('.ap-t') && q('.ap-t tbody tr:nth-child(2)'), 'reprocessed');
    const per = w.WC_REPROC.m[1230][3], trit = Math.floor(2 * per * 0.9063 + 1e-6), nums = () => [...d.querySelectorAll('.ap-t tbody td:nth-child(2)')].map((c) => +c.textContent.replace(/[^\d]/g, ''));
    check(nums()[0] === trit && nums()[1] === 50, 'minerals and the half batch ' + nums());
    put('#apReOre', '0,5', 'change'); q('[data-apdo="re"]').click();
    await until(() => q('.ap-t') && nums()[0] === per, 'own yield ' + (q('.ap-t') && nums()));

    // prices that come in late leave a pressed button and an open field in place
    const fast = w.WCMkt.orders;
    w.WCMkt.orders = (...x) => wait(500).then(() => fast(...x));
    q('[data-aptab="list"]').click(); put('#apIn', 'Veldspar 300'); q('#apRun').click();
    await until(() => q('[data-apdo="link"]') && has('ap.checking'), 'first prices');
    const button = q('[data-apdo="link"]');
    button.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true }));
    await wait(900);
    check(button.isConnected && !has('ap.checked'), 'a pressed button was replaced');
    w.dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true }));
    await until(() => has('ap.checked'), 'late prices after the release');
    q('[data-aptab="re"]').click();
    await until(() => q('.ap-t'), 'reprocessed again');
    const field = q('#apReWhere'), first = q('.ap-t');
    field.focus();
    await until(() => q('.ap-t') && q('.ap-t') !== first, 'late prices of the minerals');
    check(field.isConnected && d.activeElement === field, 'an open field was replaced');
    w.WCMkt.orders = fast;

    // compressed ore for 1,000 Tritanium
    put('#apIn', 'Tritanium 1000\nRifter 1'); q('#apRun').click();
    await until(() => q('.ap-sum') && !text().includes('250'), 'minerals');
    q('[data-aptab="ore"]').click();
    put('#apOreWhere', 'null', 'change');
    q('[data-apdo="ore"]').click();
    await until(() => q('[data-apore]'), 'ore plan');
    check(nums().length >= 1 && nums().every((n) => n % 100 === 0), 'whole batches ' + nums());
    q('[data-apore="ignored"]').click(); check(nums().join() === '1', 'the ship is left out ' + nums());
    d.querySelectorAll('[data-apcls]').forEach((c) => c.click());
    q('[data-apdo="ore"]').click();
    await until(() => q('.ap-miss[role="alert"]'), 'no ore chosen');
    d.querySelectorAll('[data-apcls]').forEach((c) => c.click());

    // a slow answer for an older list must not replace the newer one
    slow = 400; put('#apIn', 'Tritanium 7'); q('#apRun').click();
    await wait(60); put('#apIn', 'Tritanium 3'); q('#apRun').click();
    await until(() => q('.ap-sum') && sum() > 0, 'second list'); await wait(500);
    check(sum() === 27, 'the newer list stays ' + sum());

    // a link: same prices, marked as shared, and open for changes
    put('#apNote', EVIL);
    await until(() => q('.ap-memo'), 'note');
    q('[data-apdo="link"]').click();
    await until(() => copied.includes('/appraisal.html#'), 'link ' + copied);
    const link = copied;
    await open(link);
    await until(() => q('.ap-sum') && sum() === 27, 'shared list');
    check(q('[data-apdo="fork"]') && q('.ap-memo').textContent === EVIL, 'shared state');
    put('#apSide', 'sell', 'change'); check(sum() === 27, 'my settings leave a shared one alone');
    q('[data-apdo="fork"]').click();
    await until(() => q('#apIn').value === 'Tritanium\t3' && !q('[data-apdo="fork"]') && q('.ap-sum') && sum() === 27, 'copied into my list');
    check(!d.querySelector('[data-evil]') && !window.evil, 'markup from a list or link');
    check(d.documentElement.scrollWidth <= innerWidthOf(), 'page wider than the screen ' + d.documentElement.scrollWidth);
    check(!/undefined|NaN|\{\d\}/.test(d.body.textContent), 'broken text');
    await open('/appraisal.html#zBroken_token');
    await until(() => q('#apSay') && q('#apSay').textContent === T('share.bad'), 'broken link');

    // the gank calculator on its own
    await open('/gank.html');
    await until(() => q('#gkIn'), 'gank page');
    check(d.title.startsWith(T('util.gank')), 'gank page name');
    put('#gkIn', '[Badger, x]\n\nTritanium x1000');
    await until(() => /Badger|뱃져|バジャー/i.test(q('#dpCard').textContent) && d.querySelectorAll('#dpCard table').length, 'gank result');
    check(d.documentElement.scrollWidth <= innerWidthOf(), 'gank page wider than the screen');
    // abyssal modules: no verdict before a grade is chosen, the choice stays with this fit only
    const FITS = ['one', 'two'].map((n) => '[Vargur, ' + n + ']\nAbyssal Gyrostabilizer\nAbyssal Gyrostabilizer\nAbyssal Warp Scrambler\n\nLight Mutated Drone x5');
    const grade = (id, g) => q('[data-gkaby="' + id + '"][data-g="' + g + '"]'), judged = () => d.querySelectorAll('#gkOut td .gk-v').length;
    put('#gkIn', FITS[0]);
    await until(() => grade(49730, 'off') && /10/.test(grade(49730, 'off').textContent), 'a price on every grade');
    check(!judged() && q('.gk-abq').textContent === T('gr.aby', 8) && d.querySelectorAll('.gk-ab').length === 4 && !grade(47732, 'off'), 'asked first');
    grade('all', 'off').click();
    check(judged() === 5 && !q('.gk-abq') && grade('all', 'off').getAttribute('aria-checked') === 'true' && grade(47732, 'fac').getAttribute('aria-checked') === 'true', 'one for all');
    grade(49730, 'off').focus(); grade(49730, 'off').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    check(d.activeElement === grade(49730, 't2') && grade(49730, 't2').getAttribute('aria-checked') === 'true' && !d.querySelector('[data-gkaby="all"][aria-checked="true"]') && judged() === 5, 'by keyboard');
    check(d.documentElement.scrollWidth <= innerWidthOf(), 'grades wider than the screen');
    put('#gkIn', FITS[1]); await until(() => q('.gk-abq') && !judged(), 'another fit is asked again');
    put('#gkIn', FITS[0]); await until(() => judged() === 5 && !q('.gk-abq') && grade(49730, 't2').getAttribute('aria-checked') === 'true', 'the fit it was chosen for keeps it');

    // the wormhole tables and the planetary calculator on their own
    for (const [file, name, ready] of [['/wormholes.html', 'util.whReference', () => d.querySelectorAll('#wrOut table').length], ['/pi.html', 'util.pi', () => d.querySelectorAll('#dpCard select').length > 1]]) {
      await open(file);
      await until(ready, file);
      check(d.title.startsWith(T(name)) && q('#dpSub').textContent === T(name), file + ' name');
      check(d.documentElement.scrollWidth <= innerWidthOf(), file + ' wider than the screen');
      check(!/undefined|NaN|\{\d\}/.test(d.body.textContent), file + ' text');
    }

    // the full app: menu order, the windows beside it, the tool inside the market
    await open('/map.html#utab-ap');
    await until(() => q('#apIn'), 'tool in the app');
    check([...d.querySelectorAll('#utilNav [data-upage]')].map((b) => b.dataset.upage).join() === 'pi,re,ore,opi,dscan,pvp,act,lp,sale,gank,haul,field,abyss,priv,lic', 'menu order');
    check(!q('#mkt').hidden && q('#util').hidden && q('#mktAp #apIn') && w.WCMktView.pageKey() === 'b:ap' && q('[data-view="mkt"]').getAttribute('aria-selected') === 'true', 'the appraisal is a page of the market');
    const base = location.origin + '/';
    check([...d.querySelectorAll('#utilNav .unav-ext')].map((a) => a.href.replace(base, '')).join() === 'pi.html,map.html?tool=pvp,gank.html', 'own windows');
    check(q('#utilNav .unav-own').href === base + 'wormholes.html', 'own window of the wormhole tables');
    check(q('#apPage').href === base + 'appraisal.html' && !q('#apPage').hidden, 'button on the card');
    put('#apIn', 'Tritanium 3'); q('#apRun').click();
    await until(() => q('[data-apitem]'), 'item link');
    q('[data-apitem]').click();
    await until(() => w.WCMktView.pageKey() === 'i:34' && q('#mktAp').hidden && !q('#mmain').hidden, 'market page of the item');
    await open('/map.html' + link.slice(link.indexOf('#')).replace('#', '#ap='));
    await until(() => q('.ap-sum') && sum() === 27, 'link opened in the app');

    // the fight analysis on its own; the main window keeps the view it was on
    localStorage.setItem('wcmap:view', '"mkt"');
    await open('/map.html?tool=pvp');
    await until(() => q('.app.v-solo') && !q('#pvpCard').hidden, 'fight analysis alone');
    const shown = (s) => { const e = q(s); return !!e && e.getClientRects().length > 0; };
    check(shown('#pvpCard') && shown('#soloBar') && !shown('.views') && !shown('.util-rail') && !shown('.search'), 'only the tool');
    check(d.title.startsWith(T('util.pvp')), 'window name ' + d.title);
    check(localStorage.getItem('wcmap:view') === '"mkt"', 'saved view');
    check(d.documentElement.scrollWidth <= innerWidthOf(), 'window wider than the screen');
    // the sign-in page returns without the parameter: the tab still knows
    await new Promise((r) => { frame.onload = r; w.location.href = '/map.html?code=x&state=unknown'; });
    w = frame.contentWindow; d = frame.contentDocument;
    await until(() => q('.app.v-solo'), 'alone after signing in');
    await until(() => w.location.search === '?tool=pvp', 'address after signing in ' + w.location.search);
    q('#soloFull').click();
    check(shown('.views') && !shown('#soloBar') && !w.location.search, 'whole app');
    await open('/map.html');
    check(!q('.app.v-solo'), 'a later visit is the whole app');
    check(!errors.length, errors.join(', '));
    out.textContent = 'APPRAISAL_RESULT PASS';
  })().catch((e) => { out.textContent = 'APPRAISAL_RESULT FAIL ' + e.message + ' ' + errors.join(', ') + ' @ ' + ((d.querySelector('#apOut') || d.body).textContent + '' + (q('#apSay') || {}).textContent).slice(0, 200); });
  function innerWidthOf() { return w.innerWidth; }
}

test('the appraisal and the tools in their own windows in Chrome, desktop and phone', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 120000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const local = (html) => html.replace(/connect-src [^;]+;/, "connect-src 'self';").replace(/img-src [^;]+;/, "img-src 'self' data: blob:;");
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'ko' || file === 'ru') return send('text/html; charset=utf-8', '<!doctype html><output id="result"></output><iframe ' + (file === 'ko' ? 'width="1440" height="900"' : 'width="390" height="844"') +
      ' style="border:0"></iframe><script>(' + parentPage.toString() + ')()</script>');
    if (file === 'signin.js') return send('application/javascript', 'WCSSO.available = function () { return true; };');   // a local copy has no sign-in otherwise
    if (['map.html', 'appraisal.html', 'gank.html', 'wormholes.html', 'pi.html'].includes(file)) return send('text/html; charset=utf-8', local(read(file))
      .replace('<script defer src="app/sso.js"></script>', (s) => s + (req.url.includes('code=') ? '<script defer src="signin.js"></script>' : '')));
    if (/^(app|data)\/[\w.-]+\.(js|css)$/.test(file) && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT, file)))
      return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css', read(file));
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  await Promise.all(['ko', 'ru'].map(async (lang) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-appraisal-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1500,1000', '--virtual-time-budget=60000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 80000, maxBuffer: 4000000 });
    const result = stdout.match(/APPRAISAL_RESULT ([^<]+)/);
    assert.ok(result, lang + ': missing test result ' + stdout.slice(-260));
    assert.equal(result[1].trim(), 'PASS', lang);
  }));
});
