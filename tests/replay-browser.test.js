// The 3D replay's controls on real canvases in Chrome: kills on the time line, seeking, fingers and the keyboard.
// A made-up fight, no network.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { read, ROOT } = require('./helpers');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function fixture() {
  const errors = [], lang = new URLSearchParams(location.search).get('lang'), phone = innerWidth < 640;
  window.addEventListener('error', (e) => errors.push(e.message));
  // pointers made by a script cannot be captured
  HTMLCanvasElement.prototype.setPointerCapture = () => {};
  const finish = (v) => fetch('/result', { method: 'POST', body: v });
  const check = (v, label) => { if (!v) throw Error(label); };
  const q = (s) => document.querySelector(s);
  // the replay moves with drawn frames: wait for frames, however slow the machine draws them
  const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
  const until = async (f, label) => { for (let i = 0; i < 900; i++) { if (f()) return; await frames(1); } throw Error('timeout ' + label); };
  const T = (key, ...a) => WCText[key][{ ko: 0, en: 1, de: 4 }[lang]].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const T0 = Date.UTC(2026, 11, 22, 12), START = T0 - 60000, sec = (n) => T0 + n * 1000;
  const clock = (t) => new Date(t).toISOString().slice(11, 19);
  // side A loses three ships and a capsule, side B two
  const kill = (id, s, at, ship, isk) => ({ id, t: sec(at), s, isk, v: { c: 100 + id, ship, pos: [id * 9000, id * 500, s ? 30000 : -30000] },
    a: [{ c: 300 + (s ? 0 : 1), ship: 587, fb: true, w: 2048, d: 100 }] });
  const kms = [kill(1, 0, 60, 587, 1e6), kill(2, 1, 180, 24690, 2e8), kill(3, 0, 300, 587, 1e6), kill(4, 0, 302, 670, 1e4), kill(5, 1, 480, 587, 1e6), kill(6, 0, 540, 24690, 3e8)];
  const pilots = Array.from({ length: 14 }, (_, k) => ({ c: 300 + k, side: k % 2, ship: 587, shipName: 'Rifter' }));
  const api = { t: T, esc: (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), isk: (v) => (v / 1e6).toFixed(1) + 'M ISK', dur: (s) => s + 's', clock,
    name: (c) => 'Pilot ' + c, ship: (id) => 'Hull ' + id, tick: () => 'TICK', brk: null, isShip: () => false };
  const sc = WCPvp3D.scene({ start: START, end: sec(600), kms, pilots, anchors: [{ id: 1, name: 'Gate', kind: 'stargates', pos: [0, 0, 0] }], fire: [], ewar: [] });
  const btn = (k) => q('.r3 [data-k="' + k + '"]'), feed = () => [...document.querySelectorAll('.r3-feed li')].map((x) => x.textContent);
  const seekTo = (v) => { q('.r3-seek').value = v; q('.r3-seek').dispatchEvent(new Event('input', { bubbles: true })); };
  const press = (key, more) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key, bubbles: true, cancelable: true }, more)));
  const top = () => document.querySelectorAll('.r3-c')[document.querySelectorAll('.r3-c').length - 1];
  const point = (type, id, x, y, pointerType) => top().dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, pointerType, bubbles: true, cancelable: true }));
  // where ships are on the screen, found the way a mouse finds them
  const extent = () => {
    let l = 1e9, r = -1; const hits = [];
    for (let y = 100; y < innerHeight - 160; y += 18) for (let x = 6; x < innerWidth; x += 12) {
      point('pointermove', 1, x, y, 'mouse');
      if (!q('.r3-tip').hidden && q('.r3-tip').textContent.startsWith('Pilot')) { l = Math.min(l, x); r = Math.max(r, x); hits.push([x, y]); }
    }
    point('pointerleave', 1, 0, 0, 'mouse');
    // well inside a ship or a group of them: at the rim of one, a tap misses once the view is a pixel off
    const around = (p) => hits.filter((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < 30).length;
    return { width: r - l, any: hits.reduce((m, p) => (!m || around(p) > around(m) ? p : m), null) };
  };
  setTimeout(async () => {
    try {
      const page = q('#behind'); page.focus();
      WCPvp3D.open(document, api, sc, { where: 'Tama', start: START, secs: 660, sides: ['Alpha', 'Beta'], groups: [], fps: 30 });
      await until(() => q('.r3-clock').textContent, 'first frame');
      check(q('.r3-say').textContent === T('r3.start', sc.actors.length, 5), 'opening line ' + q('.r3-say').textContent);
      // five ships on the line, the capsule not counted; A above, B below
      const marks = [...document.querySelectorAll('.r3-marks i')];
      check(marks.length === 5 && marks.filter((m) => m.className === 's1').length === 2, 'marks ' + marks.length);
      const line = q('.r3-seek').getBoundingClientRect(), one = marks[0].getBoundingClientRect(), last = marks[4].getBoundingClientRect();
      check(one.top < line.top + 9 && one.left > line.left && last.right <= line.right && one.left < last.left, 'marks lie on the line');

      // seeking while stopped at the end: the button plays from there, and list and caption show that moment
      btn('play').click(); seekTo(1000);
      check(btn('play').textContent === T('r3.again'), 'at the end');
      seekTo(Math.round((sec(325) - sc.t0) / (sc.t1 - sc.t0) * 1000));
      check(btn('play').textContent === T('r3.play'), 'button after seeking back ' + btn('play').textContent);
      check(feed().length === 3 && feed()[0].startsWith(clock(sec(300))), 'losses so far ' + feed());
      check(q('.r3-say').textContent.startsWith(clock(sec(300))), 'caption of that moment');
      await until(() => q('.r3-seek').getAttribute('aria-valuetext').startsWith(clock(sec(325)).slice(0, 7)), 'position as a time');

      // the next kill plays by itself; before it, back goes to the one before
      btn('next').click();
      check(btn('play').textContent === T('rp.pause') && feed().length === 3, 'next kill starts before it');
      await until(() => feed().length === 4 && feed()[0].startsWith(clock(sec(480))), 'the next kill happens');
      btn('play').click();
      btn('play').focus();
      press('ArrowLeft'); btn('play').click();
      check(feed().length < 4, 'back before the kill ' + feed().length);
      press('ArrowLeft'); press('ArrowLeft'); press('ArrowLeft'); press('ArrowLeft'); btn('play').click();
      check(feed().length === 0 && q('.r3-say').textContent === T('r3.start', sc.actors.length, 5), 'back to the first kill');
      const was = q('.r3-seek').value; q('.r3-seek').focus(); press('ArrowRight');
      check(q('.r3-seek').value === was && feed().length === 0, 'arrows on the time line stay its own');

      btn('cam').click(); point('pointerdown', 5, 200, 200, 'mouse'); point('pointermove', 5, 240, 200, 'mouse'); point('pointerup', 5, 240, 200, 'mouse');
      const go = q('.r3-resume').getBoundingClientRect(), total = q('.r3-big').getBoundingClientRect();
      check(go.width && (go.right <= total.left || go.bottom <= total.top || go.left >= total.right), 'play on over the ISK total ' + go.right + ' ' + total.left);
      btn('teams').click();

      // two fingers moving apart bring the ships closer, and lifting one does not turn the view
      await frames(3);
      const before = extent();
      check(before.any, 'ships under the mouse');
      const mx = innerWidth / 2, my = innerHeight * 0.4;
      point('pointerdown', 11, mx - 40, my, 'touch'); point('pointerdown', 12, mx + 40, my, 'touch');
      for (let k = 1; k <= 6; k++) { point('pointermove', 11, mx - 40 - k * 4, my, 'touch'); point('pointermove', 12, mx + 40 + k * 4, my, 'touch'); }
      await frames(3);
      check(!btn('view').hidden, 'zoomed by two fingers');
      point('pointerup', 12, mx + 64, my, 'touch'); point('pointermove', 11, mx - 64, my, 'touch'); point('pointerup', 11, mx - 64, my, 'touch');
      await frames(3);
      const after = extent();
      check(after.width > before.width * 1.1 || after.width >= innerWidth - 40, 'closer: ' + before.width + ' -> ' + after.width);
      check(q('.r3-tip').hidden, 'lifting two fingers is not a tap');
      btn('view').click(); await frames(3);
      const again = extent(); check(Math.abs(again.width - before.width) <= 24, 'view reset');
      // a tap tells what a ship is
      const [tx, ty] = again.any; for (const type of ['pointerdown', 'pointerup', 'pointerleave']) point(type, 21, tx, ty, 'touch');
      check(!q('.r3-tip').hidden && q('.r3-tip').textContent.startsWith('Pilot'), 'tap on a ship at ' + tx + ', ' + ty + ', first seen at ' + before.any);

      // the keyboard stays in the dialog, and closing gives it back
      const all = [...document.querySelectorAll('.r3 button, .r3 input, .r3 select')].filter((x) => x.offsetParent);
      all[all.length - 1].focus(); press('Tab');
      check(document.activeElement === all[0], 'Tab from the last control ' + document.activeElement.className);
      press('Tab', { shiftKey: true });
      check(document.activeElement === all[all.length - 1], 'Shift+Tab from the first');
      check(q('.r3-foot').scrollWidth <= q('.r3-foot').clientWidth + 1, 'controls too wide');
      check(!/undefined|NaN|\{\d\}/.test(q('.r3').textContent), 'broken text');
      press('Escape');
      check(!q('.r3') && document.activeElement === page, 'closed, focus back');
      check(!errors.length, errors.join(', '));
      finish('PASS ' + lang + (phone ? ' phone' : ''));
    } catch (e) { if (q('.r3')) btn('close').click(); finish('FAIL ' + lang + (phone ? ' phone ' : ' ') + e.message + ' ' + errors.join(', ')); }
  }, 60);
}

test('the 3D replay in Chrome: kills on the time line, seeking, two fingers, keyboard', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const got = [];
  let done;
  const all = new Promise((resolve) => { done = resolve; });
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    const frame = (w, h, lang) => '<iframe width="' + w + '" height="' + h + '" src="/page?lang=' + lang + '"></iframe>';
    if (file === 'result') {
      let body = '';
      req.on('data', (c) => { body += c; }).on('end', () => { got.push(body); send('text/plain', ''); if (got.length === 3) done(); });
      return;
    }
    if (file === 'all') return send('text/html', '<!doctype html>' + frame(1280, 800, 'ko') + frame(390, 780, 'de') + frame(390, 780, 'en'));
    if (file === 'page') return send('text/html; charset=utf-8', '<!doctype html><meta charset="utf-8">' +
      // ship pictures and hulls come from the network: without them every ship is a dot, and the clock does not wait for them
      '<meta http-equiv="Content-Security-Policy" content="default-src \'self\' \'unsafe-inline\'; img-src data:; connect-src \'self\'"><link rel="stylesheet" href="app/map.css"><button id="behind">x</button>' +
      '<script src="app/i18n.js"></script><script src="app/pvp3d.js"></script><script src="fixture.js"></script>');
    if (file === 'fixture.js') return send('application/javascript', '(' + fixture.toString() + ')()');
    if (/^app\/[\w.-]+\.(js|css)$/.test(file) && fs.existsSync(path.join(ROOT, file))) return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css', read(file));
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-replay-'));
  // the replay runs on drawn frames, so this runs in real time and the pages say when they are done
  const run = spawn(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1800,1700',
    'http://127.0.0.1:' + server.address().port + '/all'], { stdio: 'ignore', detached: true });
  const ended = new Promise((resolve) => run.on('close', resolve));
  t.after(async () => {
    // Chrome's helpers go with it: one still writing would keep the profile folder from being removed
    try { process.kill(-run.pid, 'SIGKILL'); } catch (e) { /* already gone */ }
    await ended; server.close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 });
  });
  await Promise.race([all, ended, new Promise((resolve) => setTimeout(resolve, 60000).unref())]);
  assert.deepEqual(got.sort(), ['PASS de phone', 'PASS en phone', 'PASS ko']);
});
