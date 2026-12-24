// A wormhole of the chain as the start and goal of a route, on the actual map in Chrome: the chain's right-click menu, the
// route window's boxes, swap, save, copy as text, reload. Desktop and phone width. Local fixtures only.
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
  const errors = [], params = new URLSearchParams(location.search), lang = params.get('lang'), again = params.get('again');
  window.addEventListener('error', (e) => errors.push(e.message));
  const JITA = 30000142, AMARR = 30002187, PERI = 30000144, HOME = HOME_ID, MID = MID_ID, SIDE = SIDE_ID, NOW = Date.now(), H = 3600000;
  const set = (k, v) => localStorage.setItem('wcmap:' + k, JSON.stringify(v));
  const node = (s, x, y, o) => Object.assign({ s, x, y, t: NOW - H, u: NOW - H }, o);
  const link = (id, a, b, z, sa, sb, o) => Object.assign({ id, a, b, w: '', z, sa, sb, t: NOW - H, u: NOW - H }, o);
  if (!again) {
    set('lang', lang);
    set('chain', { v: 1, n: [node(HOME, 40, 160, { h: 1, k: 'Den' }), node(MID, 300, 60), node(SIDE, 300, 260), node(AMARR, 560, 60), node(PERI, 560, 260)],
      l: [link('one', HOME, MID, 2, 'ABC-123', 'BCD-234'), link('two', MID, AMARR, 2, 'CDE-345', 'DEF-456'), link('three', HOME, SIDE, 2, 'EFG-567', 'FGH-678'), link('four', SIDE, PERI, 0, 'GHI-789', 'HIJ-890', { e: NOW - 60000, el: 1 })], g: {}, gt: {}, d: {} });
  }
  const finish = (v) => { parent.document.getElementById('result').textContent = 'HOLE_RESULT ' + v; };
  const check = (v, label) => { if (!v) throw Error(label); };
  const q = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, label) => { for (let i = 0; i < 400; i++) { if (f()) return; await wait(20); } throw Error('timeout ' + label + ' | ' + q('#measureNums').textContent.slice(0, 300) + ' | ' + (q('#chMsg') || {}).textContent); };
  const T = (key, ...a) => WCText[key][lang === 'ko' ? 0 : 1].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const type = (sel, text) => { const e = q(sel); e.focus(); e.value = text; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const enter = (sel) => q(sel).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  const menu = (id, act) => {
    const n = q('.ch-node[data-s="' + id + '"]'), b = n.getBoundingClientRect();
    n.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: b.x + 20, clientY: b.y + 10 }));
    const item = q('#chMenu [data-act="' + act + '"]');
    check(item, 'menu item ' + act); item.click();
  };
  const ends = () => JSON.parse(localStorage.getItem('wcmap:ends2')).join();
  const nums = () => q('#measureNums').textContent, legs = () => [...document.querySelectorAll('#measureNums .wh-leg')].map((x) => x.textContent);
  const j = (id) => ({ [HOME]: 'J103251', [MID]: 'J102057', [SIDE]: 'J222822' })[id];
  let copied = '';
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (v) => { copied = v; } } });
  window.addEventListener('load', () => setTimeout(async () => {
    try {
      if (again) {   // after a reload the wormhole is still the start
        await until(() => q('#startIn').value === 'Den (' + j(HOME) + ')' && legs().length, 'the start after a reload: ' + q('#startIn').value);
        check(!errors.length, errors.join(', '));
        return finish('PASS ' + lang);
      }
      // from the chain's menu: the start, then a goal in New Eden; the chain stays open and says the result
      q('#mapSw [data-sub="chain"]').click();
      await until(() => q('.ch-node[data-s="' + HOME + '"]'), 'board');
      menu(HOME, 'start');
      check(q('#chMsg').textContent === T('hole.setStart', 'Den') && !q('#chMsg [data-route]'), 'message for one end: ' + q('#chMsg').textContent);
      menu(AMARR, 'goal');
      check(ends() === HOME + ',' + AMARR, 'ends ' + ends());
      check(q('#chMsg').textContent.includes('Den → ') && q('#chMsg').textContent.includes(T('jumps', 2)), 'message for both: ' + q('#chMsg').textContent);
      q('#chMsg [data-route]').click();
      await until(() => q('#measureNums .wh-leg') && q('#measureCard').offsetHeight > 0 && !q('.v-chain'), 'route window');
      check(legs()[0].includes('Den ABC-123 → ' + j(MID) + ' CDE-345 → '), 'the way in order with signatures: ' + legs()[0]);

      // the goal typed in the box; the fast exit is a frigate hole near its end, a bigger ship goes the other way
      type('#goalIn', 'Jita'); enter('#goalIn');
      await until(() => ends() === HOME + ',' + JITA, 'typed goal');
      check(q('#startIn').value === 'Den (' + j(HOME) + ')', 'start box ' + q('#startIn').value);
      check(legs()[0].includes('Den EFG-567 → ' + j(SIDE) + ' GHI-789 → ') && legs()[0].includes('EOL'), 'fastest exit: ' + legs()[0]);
      check(nums().includes(T('hole.out')) && nums().includes(T('jumps', 3)), 'exit row and jumps: ' + nums());
      check(q('#routeLink').disabled && q('#routeLink').title === T('hole.noLink') && !q('#routeCopy').disabled && !q('#routeSave').disabled, 'buttons');
      const small = q('#routeSize').value;
      q('#routeSize').value = '2'; q('#routeSize').dispatchEvent(new Event('change', { bubbles: true }));
      await until(() => legs()[0] && legs()[0].includes('CDE-345'), 'a battleship leaves by Amarr');
      q('#routeSize').value = '3'; q('#routeSize').dispatchEvent(new Event('change', { bubbles: true }));
      await until(() => nums().includes(T('noRoute')) && nums().includes('Den'), 'no hole for a freighter: ' + nums());
      q('#routeSize').value = small; q('#routeSize').dispatchEvent(new Event('change', { bubbles: true }));
      await until(() => legs().length, 'back to the small ship');

      // wormholes in routes switched off: the way out stays
      q('#routeWh').click(); check(legs().length && nums().includes(T('jumps', 3)), 'switched off: ' + nums()); q('#routeWh').click();

      // copy, save, swap
      q('#routeCopy').click(); await wait(20);
      check(copied.includes('Den → ') && copied.includes('GHI-789') && !copied.includes('#route=') && !/undefined|NaN/.test(copied), 'copied: ' + copied);
      q('#routeSave').click();
      check(q('#savedRoutes [data-route-open]').textContent.startsWith('Den → '), 'saved');
      q('#swap').click();
      check(ends() === JITA + ',' + HOME && legs()[legs().length - 1].includes('Den'), 'swapped ' + ends() + ' ' + legs());
      check(legs()[0].includes('HIJ-890 → ' + j(SIDE) + ' FGH-678 → Den'), 'the way back: ' + legs()[0]);
      check(nums().includes(T('hole.in')), 'entrance row');

      // the J number typed without the J, wormhole to wormhole
      type('#startIn', j(MID).slice(1));
      const li = q('#startIn').parentNode.querySelector('li');
      check(li && +li.dataset.i === MID && li.textContent.includes(T('layer.chain')), 'offered: ' + (li || {}).textContent);
      enter('#startIn');
      check(ends() === MID + ',' + HOME && nums().includes(T(lang === 'ko' ? 'jumps' : 'jumps1', 1)), 'hole to hole: ' + ends() + ' ' + nums());

      // clear, then the saved one again
      q('#clear').click();
      check(ends() === '0,0' && !q('#startIn').value && !q('#goalIn').value, 'cleared');
      q('#savedRoutes [data-route-open]').click();
      check(ends() === HOME + ',' + JITA && legs().length, 'opened again');
      check(document.documentElement.scrollWidth <= innerWidth, 'wider than the page: ' + document.documentElement.scrollWidth);
      check(!/undefined|NaN|\{\d\}/.test(nums() + q('#chMsg').textContent), 'broken text');
      check(!errors.length, errors.join(', '));
      location.href = 'map.html?again=1&lang=' + lang;
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 150));
}

test('a wormhole as the start and goal of a route in Chrome', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const code = fixture.toString().replace('HOME_ID', '31001886').replace('MID_ID', '31000885').replace('SIDE_ID', '31000361');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    const size = { ko: 'width="1440" height="900"', en: 'width="390" height="844"' }[file];
    if (size) return send('text/html', '<!doctype html><output id="result"></output><iframe ' + size + ' src="/map.html?lang=' + file + '"></iframe>');
    if (file === 'fixture.js') return send('application/javascript', '(' + code + ')()');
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-hole-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1440,900', '--virtual-time-budget=70000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 45000, maxBuffer: 4000000 });
    const result = stdout.match(/HOLE_RESULT ([^<]+)/);
    assert.ok(result, 'missing test result ' + stdout.slice(-260));
    assert.match(result[1], new RegExp('^PASS ' + lang + '$'));
  }));
});
