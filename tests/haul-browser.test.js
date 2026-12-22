// The hauling report on the actual map in Chrome: routes, prices, holds, saving. Local fixtures only.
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
  const finish = (v) => { parent.document.getElementById('result').textContent = 'HAUL_RESULT ' + v; };
  const check = (v, label) => { if (!v) throw Error(label); };
  const q = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, label) => { for (let i = 0; i < 150; i++) { if (f()) return; await wait(20); } throw Error('timeout ' + label); };
  const T = (key, ...a) => WCText[key][lang === 'ko' ? 0 : 1].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const put = (sel, value, type) => { q(sel).value = value; q(sel).dispatchEvent(new Event(type || 'input', { bubbles: true })); };
  const pick = (sel, name) => { put(sel, name); q(sel).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); };
  const out = () => q('#htOut').textContent;
  window.addEventListener('load', () => setTimeout(async () => {
    try {
      check(!window.WCHaulReport, 'the report must not load before its page opens');
      if (q('#routeWh').checked) q('#routeWh').click();
      const real = WCMkt.stationPrices;
      let jita = 'ok';
      const asked = [];
      WCMkt.stationPrices = async (station, types) => {
        asked.push(station);
        if (jita === 'fail') throw Error('prices down');
        const o = {};
        types.forEach((id) => { if (!(jita === 'gap' && id === 34)) o[id] = station === 60003760 ? { sell: 100, buy: 90, sellVol: 1e9, buyVol: 1e9 } : { sell: 140, buy: 130, sellVol: 1e9, buyVol: 1e9 }; });
        Object.defineProperty(o, 'at', { value: Date.now() });
        return o;
      };
      const status = WCFeed.status;
      let feed = { on: true, at: Date.now(), checkedAt: Date.now() - 180000, stale: true, cover: 60 };
      WCFeed.status = () => feed;
      location.hash = '#utab-haul';
      await until(() => q('#htRun'), 'page');
      check(q('#upage-haul h2').textContent === T('util.haul'), 'title');
      q('#htRun').click();
      check(out() === T('trip.noEnds'), 'no ends');
      q('#htMap').click();
      check(out() === T('trip.noMap'), 'no ends on the map');
      pick('#htFrom', 'Jita'); pick('#htTo', 'Amarr');
      const names = lang === 'ko' ? ['지타', '아마르'] : ['Jita', 'Amarr'];
      check(q('#htFrom').value === names[0] && q('#htTo').value === names[1], 'picked systems ' + q('#htFrom').value + '/' + q('#htTo').value);
      put('#htFit', '[Bustard, test]\nDamage Control II\n\nTritanium x1000000');
      put('#htValue', 'lots');
      q('#htRun').click();
      check(out() === T('gr.badCargo'), 'unreadable value');
      put('#htValue', '');

      // a feed that fell behind: both routes are known, neither is called quiet
      q('#htRun').click();
      await until(() => q('.ht-t'), 'report');
      const cells = (n) => [...document.querySelectorAll('.ht-t tbody tr')][n].querySelectorAll('td');
      const named = (key) => [...[...document.querySelectorAll('.ht-t tbody tr')].find((x) => x.querySelector('th').textContent === T(key)).querySelectorAll('td')];
      check(cells(0).length === 2 && cells(0)[0].textContent.startsWith('11') && cells(0)[1].textContent.startsWith('34'), 'route lengths ' + cells(0)[0].textContent + '/' + cells(0)[1].textContent);
      check(!q('.ht-quiet') && document.querySelectorAll('.ht-unknown').length === 2, 'late feed called quiet');
      check(q('.ht-miss'), 'late feed not listed');
      check(q('#htShip').value === 'dst', 'hull of the fit');
      check(asked.includes(60008494), 'goal hub prices');
      // 1,000,000 Tritanium: 0.01 m3 each, bought at 100 and sold to buy orders at 130 less tax
      const fee = WCMkt.fees(null, 'amarr'), profit = 1e6 * (130 * (1 - fee.tax) - 100);
      check(out().includes(new Intl.NumberFormat(lang === 'ko' ? 'ko-KR' : 'en-US', { maximumFractionDigits: 1 }).format(profit / 1e6) + 'M ISK'), 'profit ' + profit);
      check(out().includes(T('trip.stake')) && !named('trip.gank')[0].textContent.includes(T('trip.hold')), 'complete prices rated');
      check(named('rk.row').length === 2 && named('rk.row').every((c) => c.textContent === T('trip.hold')), 'region change without earlier hours');
      check(out().includes(T('trip.hoursFew', 0, 12)), 'no hourly records yet');

      feed = { on: true, at: Date.now(), checkedAt: Date.now(), stale: false, cover: 60 };
      q('#htRun').click();
      await until(() => document.querySelectorAll('.ht-quiet').length === 2, 'fresh feed');

      // the align time of the fit, and the gank check's caveat only for a ship that insta-warps
      const alignOf = () => (out().match(new RegExp(T('gr.align', '#', '#').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/#/g, '([\\d.,]+)'))) || [])[1];
      check(parseFloat(alignOf()) > 2 && !q('.gk-insta'), 'align of a transport ' + alignOf());
      const fit = q('#htFit').value;
      put('#htFit', '[Atron, x]\nNanofiber Internal Structure II\nNanofiber Internal Structure II\nInertial Stabilizers II\n\nSmall Low Friction Nozzle Joints I\nSmall Low Friction Nozzle Joints I\nSmall Low Friction Nozzle Joints I\n\nTritanium x1000');
      q('#htRun').click();
      await until(() => q('.gk-insta'), 'insta-warp caveat');
      check(parseFloat(alignOf()) <= 2 && q('.gk-insta').textContent.includes(alignOf()), 'insta-warp align ' + alignOf());
      check(/Atron|아트론/.test(q('.gk-val').textContent) && !out().includes('60,000') && out().includes(T('trip.miss.cap')), 'a hull outside the hauler classes keeps its own name and an open hold ' + q('.gk-val').textContent);
      put('#htFit', fit);
      q('#htRun').click();
      await until(() => q('.ht-t') && !q('.gk-insta'), 'transport again');

      // save, reload the list, copy, delete
      let copied = '';
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s) => { copied = s; } } });
      q('[data-hta="copy"]').click();
      check(copied.includes(names.join(' → ')) && copied.includes(T('trip.note')) && !/undefined|NaN|\{\d\}/.test(copied), 'copied text');
      check(!/undefined|NaN|\{\d\}/.test(out()), 'broken text on the page');
      q('[data-hta="save"]').click();
      check(JSON.parse(localStorage.getItem('wcmap:haulTrips')).length === 1 && q('#htLog li'), 'saved trip');
      q('#htLog [data-htdel]').click();
      check(!q('#htLog li'), 'deleted trip');
      check(q('#util').scrollWidth <= innerWidth + 1, 'page wider than the screen ' + q('#util').scrollWidth);

      // a contract without a hub, and the ends handed to the map
      put('#htEarn', 'contract', 'change');
      check(!q('[data-for="contract"]').hidden && q('[data-for="trade"]').hidden, 'contract fields');
      put('#htReward', '55m'); put('#htColl', '1b');
      q('#htRun').click();
      await until(() => out().includes('5M ISK'), 'reward per jump');
      q('[data-hta="map"]').click();
      check(q('#startIn').value.startsWith(names[0]) && q('#goalIn').value.startsWith(names[1]) && q('#util').hidden, 'route on the map ' + [q('#startIn').value, q('#goalIn').value, q('#util').hidden]);
      WCMkt.stationPrices = real; WCFeed.status = status;
      check(!errors.length, errors.join(', '));
      finish('PASS ' + lang + ' ' + innerWidth);
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 150));
}

test('the hauling report in Chrome at desktop and phone widths', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'ko' || file === 'en') {
      const size = file === 'ko' ? 'width="1440" height="900"' : 'width="390" height="844"';
      return send('text/html', '<!doctype html><output id="result"></output><iframe ' + size + ' src="/map.html?lang=' + file + '"></iframe>');
    }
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
  await Promise.all([[1440, 900, 'ko'], [390, 844, 'en']].map(async ([width, height, lang]) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-haul-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run',
      '--user-data-dir=' + dir, '--window-size=' + width + ',' + height, '--virtual-time-budget=9000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 35000, maxBuffer: 4000000 });
    const result = stdout.match(/HAUL_RESULT ([^<]+)/);
    assert.ok(result, 'missing test result ' + stdout.slice(-260));
    assert.match(result[1], new RegExp('^PASS ' + lang + ' ' + width + '$'));
  }));
});
