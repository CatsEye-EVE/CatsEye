// The jump route's waits and docking, and the region risk change, on the actual map in Chrome. Local fixtures only.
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
  const set = (k, v) => localStorage.setItem('wcmap:' + k, JSON.stringify(v));
  set('lang', lang); set('ship', 'cap'); set('jdc', 5); set('stOnly', false);
  // four earlier hours: two losses an hour in Metropolis, forty in The Forge
  const hour = 3600000, last = Math.floor(Date.now() / 60000) * 60000 - 5 * 60000, METRO = 10000042, FORGE = 10000002;
  set('regHist', [4, 3, 2, 1].map((n) => ({ at: last - n * hour, r: { [METRO]: 2, [FORGE]: 40 } })));
  const finish = (v) => { parent.document.getElementById('result').textContent = 'CAPITAL_RESULT ' + v; };
  const check = (v, label) => { if (!v) throw Error(label); };
  const q = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, label) => { for (let i = 0; i < 500; i++) { if (f()) return; await wait(20); } throw Error('timeout ' + label); };
  const T = (key, ...a) => WCText[key][lang === 'ko' ? 0 : 1].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const pick = (sel, name) => { q(sel).value = name; q(sel).dispatchEvent(new Event('input', { bubbles: true })); q(sel).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); };
  const choose = (sel, v) => { q(sel).value = v; q(sel).dispatchEvent(new Event('change', { bubbles: true })); };
  const fat = () => [...document.querySelectorAll('#hops .hop-fat')].map((x) => x.textContent);
  window.addEventListener('load', () => setTimeout(async () => {
    try {
      // two lowsec ends with several jumps between
      pick('#startIn', 'Amamake'); pick('#goalIn', 'Tama');
      await until(() => fat().length > 1, 'waits on the hops');
      check(!fat()[0].includes(' · '), 'the first jump waits for nothing ' + fat()[0]);
      check(/0:\d\d.* · /.test(fat()[1]), 'the second jump waits ' + fat()[1]);
      const total = () => [...document.querySelectorAll('#jumpNums dt')].find((x) => x.textContent === T('fat.row')).nextElementSibling.textContent;
      const fresh = total(), one = fat()[0];
      // fatigue typed by hand lengthens what follows at once
      q('#fatigueIn').value = '4:00'; q('#fatigueIn').dispatchEvent(new Event('change', { bubbles: true }));
      await until(() => total() !== fresh, 'fatigue typed in');
      check(fat()[0] !== one && fat()[0].includes('5:00'), 'fatigue after the first jump ' + fat()[0]);
      q('#fatigueIn').value = ''; q('#fatigueIn').dispatchEvent(new Event('change', { bubbles: true }));
      await until(() => total() === fresh, 'fatigue cleared');
      choose('#ship', 'jf');
      await until(() => fat().length && fat()[0].match(/\d:\d\d/g).pop() < '0:30', 'a jump freighter tires less ' + fat()[0]);

      // stations and sovereignty do not count for a supercarrier
      choose('#ship', 'cap');
      await until(() => document.querySelector('#hops .st-tag:not(.none)'), 'station stops for a carrier');
      check(q('#superNote').hidden && !q('#dockCoal').disabled, 'note for a carrier');
      choose('#ship', 'super');
      await until(() => !q('#superNote').hidden, 'the Keepstar note');
      const tags = [...document.querySelectorAll('#hops .st-tag')];
      check(tags.length && tags.every((x) => x.classList.contains('none') && x.textContent === T('dock.noKeep')), 'tags ' + tags.map((x) => x.textContent));
      check(q('#dockCoal').disabled, 'sovereignty pick for a supercarrier');

      check(!/undefined|NaN|\{\d\}/.test(q('#jumpCard').textContent), 'broken text');
      check(q('#jumpCard').scrollWidth <= q('#jumpCard').clientWidth + 1, 'card too wide');

      // no live data here: the system card says so instead of comparing
      const row = () => { const d = [...document.querySelectorAll('#info dt')].find((x) => x.textContent === T('rk.row')); return d && d.nextElementSibling; };
      q('#hops .hop-main button, #hops .hop-main a').click();
      await until(row, 'region row');
      check(!row().querySelector('b') && row().textContent.includes(T('rk.old')), 'a claim without data ' + row().textContent);

      // the next hour from ESI: 35 ships and capsules in one Metropolis system, the usual forty around Jita
      const auner = WC_MAP.s.find((x) => x.includes('Auner'))[0], iso = new Date(last).toISOString();
      WCLive.buildLive = async (M, base) => Object.assign({}, base, { h: { [auner]: [30, 5, 0, 60], 30000142: [38, 2, 0, 900] }, hAt: iso, jumpAt: iso });
      q('#refresh').click();
      await until(() => row() && row().querySelector('b'), 'comparison after a refresh');
      check(row().querySelector('b').className === 'rk-up' && row().textContent.includes(T('rk.up')) && row().textContent.includes('35'), 'rising ' + row().textContent);
      check(JSON.parse(localStorage.getItem('wcmap:regHist')).length === 5, 'this hour kept');
      q('[data-mode="h"]').click();
      await until(() => q('.rk-list'), 'regions in the legend');
      check(q('.rk-list').children.length === 1 && q('.rk-list').textContent.includes('35'), 'only the region that rose ' + q('.rk-list').textContent);
      check(!errors.length, errors.join(', '));
      finish('PASS ' + lang);
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 150));
}

test('jump waits, Keepstar docking and region risk change in Chrome', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'ko' || file === 'en') return send('text/html', '<!doctype html><output id="result"></output><iframe width="1440" height="900" src="/map.html?lang=' + file + '"></iframe>');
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
  await Promise.all(['ko', 'en'].map(async (lang) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-capital-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1440,900', '--virtual-time-budget=70000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 45000, maxBuffer: 4000000 });
    const result = stdout.match(/CAPITAL_RESULT ([^<]+)/);
    assert.ok(result, 'missing test result ' + stdout.slice(-260));
    assert.match(result[1], new RegExp('^PASS ' + lang + '$'));
  }));
});
