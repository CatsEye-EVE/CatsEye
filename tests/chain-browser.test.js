// The wormhole chain tab on the actual map in Chrome: import, undo, mass, the route. Local fixtures only.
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
  const JITA = 30000142, AMARR = 30002187, HOLE = 31000005, OTHER = 31000007, NOW = Date.now(), H = 3600000;
  const set = (k, v) => localStorage.setItem('wcmap:' + k, JSON.stringify(v));
  set('lang', lang);
  set('shipKg', { 28846: 1000000000, 587: 1070000 });   // Nomad and Rifter hull mass
  set('chain', { v: 1, n: [{ s: HOLE, x: 100, y: 100, h: 1, t: NOW - H, u: NOW - H }, { s: JITA, x: 400, y: 100, t: NOW - H, u: NOW - H }],
    l: [{ id: 'one', a: HOLE, b: JITA, w: 'H296', z: 4, t: NOW - H, u: NOW - H }], g: {}, gt: {}, d: {} });
  const finish = (v) => { parent.document.getElementById('result').textContent = 'CHAIN_RESULT ' + v; };
  const check = (v, label) => { if (!v) throw Error(label); };
  const q = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, label) => { for (let i = 0; i < 500; i++) { if (f()) return; await wait(20); } throw Error('timeout ' + label + ' | ' + (q('#chMsg') || {}).textContent); };
  const T = (key, ...a) => WCText[key][lang === 'ko' ? 0 : 1].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const saved = () => JSON.parse(localStorage.getItem('wcmap:chain'));
  const ids = () => saved().n.map((n) => n.s).sort().join();
  const give = (v) => {   // a chosen file
    const dt = new DataTransfer();
    dt.items.add(new File([typeof v === 'string' ? v : JSON.stringify(v)], 'chain.json', { type: 'application/json' }));
    q('#chImport').files = dt.files; q('#chImport').dispatchEvent(new Event('change', { bubbles: true }));
  };
  const pick = (sel, name) => { q(sel).value = name; q(sel).dispatchEvent(new Event('input', { bubbles: true })); q(sel).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); };
  // signed in with a freighter at Jita and a frigate in the hole
  const chars = [[1, 'Hauler', JITA, 28846], [2, 'Scout', HOLE, 587]].map(([id, name, sys, ship]) => ({ id, name, sys, ship }));
  let service;
  Object.defineProperty(window, 'WCSSO', { configurable: true, get: () => service, set: (A) => {
    service = Object.assign(A, {
      available: () => true, chars: () => chars.map((c) => ({ ...c })), current: () => ({ ...chars[0] }), enabled: () => true, resume: async () => null,
      esi: async (p, o) => {
        const c = chars.find((x) => x.id === o.char);
        return { expires: Date.now(), body: p.includes('online') ? { online: true } : p.includes('location') ? { solar_system_id: c.sys } : p.includes('ship') ? { ship_type_id: c.ship } : {} };
      }
    });
  } });
  window.addEventListener('load', () => setTimeout(async () => {
    try {
      q('#mapSw [data-sub="chain"]').click();
      await until(() => q('.ch-node, [data-n]') && q('#chBoard'), 'board');
      const file = { kind: 'catseye-chain', v: 1, n: [{ s: OTHER, x: 0, y: 0, h: 1, t: NOW - H }, { s: JITA, x: 0, y: 0, t: NOW - H }, { s: AMARR, x: 0, y: 200, t: NOW - H }],
        l: [{ id: 'two', a: JITA, b: OTHER, w: 'B274', z: 4, m: 1, t: NOW - H }, { id: 'three', a: OTHER, b: AMARR, w: '', z: 4, m: 2, e: NOW - 60000, el: 2, t: NOW - H }], g: {} };
      const before = ids();

      give('not a chain');
      await until(() => q('#chMsg').textContent === T('ch.importBad'), 'a bad file');
      check(ids() === before, 'a bad file changed the chain');

      // merge: what was here stays, and undo takes the import out again
      give(file);
      await until(() => q('#chMsg [data-imp="merge"]'), 'the question');
      check(q('#chMsg').textContent.includes(T('ch.importHow', 3, 2)), 'question text ' + q('#chMsg').textContent);
      check(ids() === before, 'changed before the answer');
      check(document.activeElement === q('#chMsg [data-imp="merge"]'), 'keyboard focus on the first answer');
      q('#chMsg [data-imp=""]').click();
      check(!q('#chMsg').textContent && ids() === before, 'cancel');
      give(file);
      await until(() => q('#chMsg [data-imp="merge"]'), 'the question again');
      q('#chMsg [data-imp="merge"]').click();
      await until(() => saved().n.length === 4 && saved().l.length === 3, 'merged');
      check(q('#chMsg').textContent.includes(T('ch.importMerged', 2, 2)), 'merge text ' + q('#chMsg').textContent);
      check(saved().n.filter((n) => n.h).map((n) => n.s).join() === String(HOLE), 'home changed');
      const at = saved().n.map((n) => n.x + ',' + n.y);
      check(new Set(at).size === 4 && saved().n.every((n) => n.x >= 0 && n.y >= 0), 'systems on top of each other ' + at);
      check(document.querySelectorAll('#chNodes > *').length >= 4, 'drawn');

      // a route over it says the holes are nearly gone
      q('[data-view="map"]').click();
      if (!q('#routeWh').checked) q('#routeWh').click();
      pick('#startIn', 'Jita'); pick('#goalIn', 'Amarr');
      await until(() => q('.leg-warn'), 'route warning');
      check(q('.leg-warn').textContent === T('ch.ms2') + ' · S-EOL', 'route warning ' + q('.leg-warn').textContent);
      q('#mapSw [data-sub="chain"]').click();

      const undo = q('#chMsg [data-undo]');
      check(undo, 'undo offered');
      undo.click();
      await until(() => ids() === before, 'undone');
      check(saved().l.length === 1 && saved().l[0].w === 'H296', 'link after undo');

      // replace, then a system added by hand, then undo: the added one stays
      give(file);
      await until(() => q('#chMsg [data-imp="replace"]'), 'the question a third time');
      q('#chMsg [data-imp="replace"]').click();
      await until(() => saved().n.length === 3 && !ids().includes(HOLE), 'replaced');
      q('#chMsg [data-undo]').click();
      await until(() => ids() === before, 'replacement undone');

      // the link's panel: what is left, and what each ship here would do to it
      const hit = q('#chLinks [data-l] .hit'), hb = hit.getBoundingClientRect();
      ['pointerdown', 'pointerup'].forEach((k) => hit.dispatchEvent(new PointerEvent(k, { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: k === 'pointerdown' ? 1 : 0, clientX: hb.x + hb.width / 2, clientY: hb.y + hb.height / 2 })));
      await until(() => q('.ch-left'), 'mass line');
      const left = () => q('.ch-left').textContent;
      await until(() => left().includes('Hauler') && left().includes('Scout'), 'both ships ' + left());
      check(left().includes(T('ch.fit.back')) && left().includes(T('ch.fit.ok')), 'fits ' + left());
      q('#chSide [data-m="2"]').click();
      await until(() => left().includes(T('ch.massAtMost', '').split(/[.。]/)[1].trim()), 'unseen ships ' + left());
      check(left().includes(T('ch.fit.shut')) && !left().includes(T('ch.fit.ok')), 'critical ' + left());
      check(!/undefined|NaN|\{\d\}/.test(q('#chSide').textContent + q('#chMsg').textContent), 'broken text');
      check(!errors.length, errors.join(', '));
      finish('PASS ' + lang);
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 150));
}

test('chain import, undo, mass and the route warning in Chrome', {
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-chain-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1440,900', '--virtual-time-budget=70000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 45000, maxBuffer: 4000000 });
    const result = stdout.match(/CHAIN_RESULT ([^<]+)/);
    assert.ok(result, 'missing test result ' + stdout.slice(-260));
    assert.match(result[1], new RegExp('^PASS ' + lang + '$'));
  }));
});
