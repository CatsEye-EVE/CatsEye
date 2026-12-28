// The owner's tab with the users of each day in Chrome, over the store's own code: a login the first time, a key after that,
// a day chosen, another period. Nothing is wider than the window, on a phone either. Made-up numbers
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { read, exists } = require('./helpers');
const { sqlite, setup } = require('./reports-setup');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function page(today, span) {
  const out = document.getElementById('result'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = (s) => document.querySelector(s);
  const check = (ok, what) => { if (!ok) throw Error(what); }, until = async (f, what) => { for (let i = 0; i < 100; i++) { if (f()) return; await wait(50); } throw Error('waited for ' + what + ': ' + document.body.innerText.slice(0, 400)); };
  const kept = {}, asked = [], real = window.fetch, box = () => { q('#adm').innerHTML = '<div id="admDays"></div>'; return q('#admDays'); };
  const date = (ago) => new Date((today - ago) * 864e5).toISOString().slice(0, 10);
  const title = { ko: '작은 <수정>', en: 'Small <fix>' };
  const patches = [1, 2, 2, 3].map((ago, i) => ({ v: '5.6.' + (4 - i), date: date(ago), title }));
  let releases = 0;
  window.fetch = (u, o) => {
    const path = new URL(u, location.href).pathname;
    if (path.endsWith('/data/patches.json')) return Promise.resolve(Response.json({ patches }));
    if (path === '/repos/CatsEye-EVE/CatsEye/releases') {
      releases++;
      return Promise.resolve(Response.json([{ tag_name: 'v5.6.3', published_at: date(2) + 'T23:30:00Z' }]));
    }
    asked.push(path); return real('/store' + path, o);
  };
  let me = null; const api = { lang: () => document.documentElement.lang, esc: (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'), plan: { to: { name: 'Enso Mighty' } }, langs: { ko: '한국어', en: 'English' }, load: (k, d) => (k in kept ? JSON.parse(kept[k]) : d), save: (k, v) => { kept[k] = JSON.stringify(v); },
    reports: { who: () => me, login: async () => (me = { mine: await real('/token').then((r) => r.text()), exp: Date.now() + 9e5 }) } };
  const fits = (what) => { const b = q('.adm-body'); check(b.scrollWidth <= b.clientWidth + 1, what + ' is wider than the window: ' + b.scrollWidth + ' ' + b.clientWidth); document.querySelectorAll('.add-tile b, .adm-bars b, .add-table td').forEach((x) => check(x.scrollWidth <= x.clientWidth + 1, 'cut: ' + x.innerText)); };
  const marks = () => {
    const chart = q('.add-chart'), dots = [...chart.querySelectorAll('.add-patch')];
    check(dots.length === 3, 'one mark per release day');
    check(/5\.6\.4.*5\.6\.3/.test(dots[2].parentElement.getAttribute('aria-label')), 'versions on the Korean day');
    for (const items of [dots, [...chart.querySelectorAll('.add-x span')]]) {
      let edge = 0;
      for (const rect of items.map(x => x.getBoundingClientRect()).sort((a,b) => a.left - b.left)) {
        check(rect.width > 0 && rect.height > 0 && rect.left >= edge, 'visible, separate marks and dates');
        edge = rect.right;
      }
    }
    fits('patch days');
    const say = q('.add-say'), next = q('[data-add-fold="table"]');
    check(say.scrollHeight <= say.clientHeight + 1 && say.getBoundingClientRect().bottom <= next.getBoundingClientRect().top + 1, 'the patches of the day run into what follows');
  };
  (async () => {
    WCAdminDays.mount(box(), api); check(q('[data-add="login"]') && !asked.length, 'a login first'); fits('the login'); q('[data-add="login"]').click();
    await until(() => q('.add-tile'), 'the numbers'); check(asked.join() === '/owner/days' && /^"[0-9a-f]{64}"$/.test(kept.daysKey), 'a key is kept'); fits('the numbers');
    const bars = () => [...document.querySelectorAll('[data-add="day"]')]; check(bars().length === 30, 'thirty days: ' + bars().length); check(q('.add-tile b').innerText.includes('7'), 'today');
    await until(() => bars()[28].getAttribute('aria-label').includes('5.6.3'), 'release times'); marks();
    bars()[28].click(); check(q('.add-say').innerText.includes(title[api.lang()]), 'translated patch title as text');
    bars()[27].focus(); bars()[27].click(); check(document.activeElement === bars()[27] && bars()[27].getAttribute('aria-pressed') === 'true', 'the chosen day keeps the cursor'); check(/\b130\b/.test(q('.add-say').innerText) && /31/.test(q('.add-say').innerText), 'its numbers in words: ' + q('.add-say').innerText);
    q('[data-add-fold="table"] summary').click(); await wait(50); check(q('.add-table tbody').rows.length === 30, 'the table'); fits('the table');
    q('[data-add="per"][data-i="7"]').click(); await until(() => bars().length === 7, 'seven days'); check(asked.join() === '/owner/days,/days' && q('[data-add-fold="table"]').open, 'by the key, and the table stays open');
    marks(); check(releases === 1, 'no release request on selection or period change');
    me = null; WCAdminDays.mount(box(), api); check(q('.add-tile') && asked.length === 2, 'opened again: at once, without a question');
    q('[data-add="per"][data-i="90"]').click(); await until(() => bars().length === span, 'since the first day'); marks();
    kept.daysKey = '"' + '0'.repeat(64) + '"'; q('[data-add="again"]').click(); await until(() => q('[data-add="login"]'), 'a login again when the key is gone');
    out.textContent = 'DAYS_RESULT PASS';
  })().catch((e) => { out.textContent = 'DAYS_RESULT FAIL ' + e.message; });
}

for (const [width, span] of [[320, 90], [360, 31], [390, 62], [1000, 41]]) test('users per day in Chrome, ' + width + ' px', { skip: !sqlite || (!chrome && !process.env.GITHUB_ACTIONS) ? 'needs Chrome on the Linux runner' : false, timeout: 90000 }, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const store = await setup(Date.now()), db = store.env.DB.db, today = store.P.homeDay(Date.now()), lang = width === 390 ? 'ko' : 'en';
  assert.equal((await store.call('/owner/days', await store.boss(), {}, Date.now())).status, 200);   // makes the tables
  for (let i = span - 1; i >= 0; i--) { db.prepare('INSERT INTO days VALUES (?, ?, ?, ?, ?, ?)').run(today - i, 'web', 'ko', '5.14.0', 0, i ? 128 + i : 7); db.prepare('INSERT INTO hours VALUES (?, 21, 31, 5)').run(today - i); }
  const server = http.createServer((q, res) => {
    const file = new URL(q.url, 'http://localhost').pathname.slice(1), send = (type, data, status) => { res.writeHead(status || 200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'in') return send('text/html; charset=utf-8', '<!doctype html><html lang="' + lang + '"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="app/map.css"><style>html,body{height:auto;overflow:auto}</style><div class="adm" style="position:static"><div class="adm-win"><div class="adm-body" id="adm"></div></div></div><output id="result"></output><script src="app/admin-days.js"></script><script>(' + page + ')(' + today + ',' + span + ')</script>');
    if (file === 'all') return send('text/html', '<!doctype html><iframe src="/in" width="' + width + '" height="844" style="border:0"></iframe><output id="r"></output><script>var i=setInterval(function(){var d=frames[0].document.getElementById("result");if(d&&/PASS|FAIL/.test(d.textContent)){clearInterval(i);document.getElementById("r").textContent=d.textContent;document.body.insertAdjacentHTML("beforeend","<output id=result>"+d.textContent.replace(/[<&]/g,"")+"</output>")}},50)</script>');
    if (file === 'token') return store.boss().then((k) => send('text/plain', k));
    if (file.startsWith('store/')) { let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => store.call(file.slice(5), String(q.headers.authorization || '').slice(7), b, Date.now()).then((r) => send('application/json', JSON.stringify(r.j), r.status))); return; }
    if (/^(app|assets)\/[\w./-]+$/.test(file) && !file.includes('..') && exists(file)) return send(/\.js$/.test(file) ? 'application/javascript; charset=utf-8' : /\.css$/.test(file) ? 'text/css' : 'application/octet-stream', /\.(js|css)$/.test(file) ? read(file) : fs.readFileSync(path.join(__dirname, '..', file)));
    return send('text/plain', '', 404);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-days-'));
  t.after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1100,900', '--virtual-time-budget=60000', '--dump-dom', 'http://127.0.0.1:' + server.address().port + '/all'], { timeout: 80000, maxBuffer: 8000000 });
  const result = stdout.match(/<output id="r">DAYS_RESULT ([^<]+)/);
  assert.ok(result, 'missing test result ' + stdout.slice(-300));
  assert.equal(result[1], 'PASS');
});
