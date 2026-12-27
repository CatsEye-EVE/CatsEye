// The button above a d-scan and a local list in Chrome, against the store's own code: what one page shows and copies, the
// other shows again, on a phone's width; without the store a long link that holds the result. Made-up pilots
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

// every page: the store and ESI answered here, the clipboard kept
function shim() {
  const go = window.fetch.bind(window), json = (x) => Promise.resolve(new Response(JSON.stringify(x))), idOf = (n) => 2.1e9 + [...n].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9e7, 7);
  window.asked = [];
  window.fetch = (u, o) => {
    u = String(u); const store = 'https://catseye-reports.evecatseye.workers.dev/', b = o && o.body && !u.startsWith(store) ? JSON.parse(o.body) : null;
    if (u.startsWith(store)) { window.asked.push((o && o.method) || 'GET'); return parent.down ? Promise.reject(new TypeError('down')) : go('/store/' + u.slice(store.length), o); }
    if (u.startsWith('https://zkillboard.com/')) return json([]);
    if (/universe\/ids/.test(u)) return json({ characters: b.map((name) => ({ name, id: idOf(name) })) });
    if (/affiliation/.test(u)) return json(b.map((i) => ({ character_id: i, corporation_id: 98000001 + i % 2 })));
    if (/universe\/names/.test(u)) return json(b.map((id) => (id < 9e7 ? { id, name: 'Object ' + id, category: 'inventory_type' } : { id, name: 'Corporation ' + id % 10, category: 'corporation' })));
    return u.startsWith('http') && !u.startsWith(location.origin) ? Promise.reject(new TypeError('closed')) : go(u, o);
  };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: (s) => { if (parent.shut) return Promise.reject(new Error('shut')); window.copied = s; return Promise.resolve(); } } });
  // ship data over a slow line: on the live site the result was drawn after the page had tried to go down to it (5.15.0)
  const put = Node.prototype.appendChild; Node.prototype.appendChild = function (e) { if (e.tagName === 'SCRIPT' && /data\/ships\.js/.test(e.src)) { setTimeout(() => put.call(this, e), 700); return e; } return put.call(this, e); };
  localStorage.setItem('wcmap:lang', JSON.stringify('de')); localStorage.setItem('wcmap:zkGap', '0');
}
function runner() {
  const out = document.getElementById('result'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), check = (ok, what) => { if (!ok) throw Error(what); };
  let step = '';
  // Chrome's clock runs ahead here and does not wait for the unpacking of a link: /tick answers after 15 ms of real time
  const until = async (f, what) => { for (let i = 0; i < 400; i++) { let x = null; try { x = f(); } catch (e) { /* the page is loading */ } if (x) return x; await wait(25); await fetch('/tick'); } throw Error('waited for ' + what); };
  const open = async (w, hash) => {   // a page of its own each time, as somebody else would open the link
    const f = document.createElement('iframe'); f.width = w; f.height = 844; f.style.border = 0; f.src = '/d/' + hash; document.body.append(f);
    const p = { f, w: () => f.contentWindow, q: (s) => f.contentDocument.querySelector(s), t: (s) => { const e = p.q(s); return e && !e.hidden && e.offsetParent !== null ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, T: (k, ...a) => String((p.w().WCText[k] || [])[4] || '?' + k).replace(/\{(\d)\}/g, (_, n) => a[+n]) };
    await until(() => p.q('#dsIn') && p.w().WCDscanPage && p.t('#dsAsScan'), 'the page'); return p;
  };
  const type = (p, text, how) => { p.q('#dsIn').value = text; p.q(how).click(); };
  const send = async (p) => { p.w().copied = ''; p.q('#dsLink').click(); await until(() => !p.q('#dsLink').disabled && p.t('#dsLinkMsg') !== p.T('share.make'), 'the link'); return p.w().copied; };
  const fits = (p, what) => { const e = p.f.contentDocument.documentElement; check(e.scrollWidth <= e.clientWidth + 1, what + ' is wider than the window: ' + e.scrollWidth); };
  const SCAN = "22456\tNora Wick's bubble\tSabre\t32 km\n29990\tmy secret plan\tLoki\t45 km\n29990\tLoki\tLoki\t4,000 km\n11192\tq\tBuzzard\t-\n33474\tstash\tMobile Depot\t30 km", LOCAL = 'Nora Wick\nOle Brandt\nPia Sund', SIX = /\/d\/#[A-Za-z2-9]{6}$/;
  (async () => {
    step = 'a scan'; const a = await open(1200, ''); check(!a.t('#dsShare') && a.q('#dsLink').disabled, 'nothing to share yet');
    type(a, SCAN, '#dsAsScan'); await until(() => a.t('#dsOut .ds-sum'), 'the scan'); a.q('[data-dsv="hull"]').click(); await until(() => a.q('#dsOut .ds-t'), 'by hull');
    check(a.q('#dsShare').getBoundingClientRect().bottom <= a.q('#dsOut').getBoundingClientRect().top && a.t('#dsLink') === a.T('share.go'), 'the button stands above the result');
    const one = await send(a), sum = a.t('#dsOut'); check(SIX.test(one) && a.t('#dsLinkMsg') === a.T('share.short') + ' ' + one && a.q('#dsLinkMsg a').href === one, 'copied and shown: ' + one + ' ' + a.t('#dsLinkMsg')); check(await send(a) === one, 'the same address the second time');
    const b = await open(390, one.slice(one.indexOf('#'))); await until(() => b.t('#dsOut .ds-from'), 'the scan at the other end'); check(b.t('#dsOut').endsWith(sum), 'the same result: ' + b.t('#dsOut') + ' <> ' + sum); fits(b, 'the scan');
    await until(() => b.w().scrollY > 0, 'the result in view'); await until(() => Math.abs(b.q('#dsShare').parentElement.getBoundingClientRect().top) < 2 || b.w().innerHeight + b.w().scrollY >= b.q('html').scrollHeight - 2, 'the result as what a phone shows first');
    b.w().dispatchEvent(new b.f.contentWindow.Event('touchstart')); b.w().scrollTo(0, 0); b.q('#dsOut').insertAdjacentHTML('beforeend', '<p id="more">more</p>'); await wait(300); check(b.w().scrollY === 0, 'whoever scrolls stays where they are'); if (b.q('#more')) b.q('#more').remove(); check(!b.t('#dsLocal'), 'no list');
    b.w().asked.length = 0; check((await send(b)).endsWith(one.slice(one.indexOf('/d/'))) && !b.w().asked.length, 'sent on as it came'); b.q('[data-dsv="dist"]').click(); await until(() => b.q('#dsOut .ds-bands'), 'by distance'); const other = await send(b); check(SIX.test(other) && other !== one, 'sorted another way it is another link');
    b.q('#dsClear').click(); check(!b.t('#dsShare') && !b.t('#dsOut'), 'nothing left');

    step = 'a local list'; type(a, LOCAL, '#dsAsLocal'); a.q('#dsClear').click(); type(a, LOCAL, '#dsAsLocal'); await until(() => /Corporation/.test(a.t('#dsLocal')), 'the list'); const two = await send(a); check(SIX.test(two), two);
    const c = await open(390, two.slice(two.indexOf('#'))); await until(() => /Corporation/.test(c.t('#dsLocal')) && c.t('#dsLocal .ds-from'), 'the list at the other end'); await until(() => !/…|\.\.\./.test(a.t('#dsLocal') + c.t('#dsLocal')) && c.t('#dsLocal').endsWith(a.t('#dsLocal')) && c.q('#dsIn').value === LOCAL, 'the same groups: ' + c.t('#dsLocal') + ' <> ' + a.t('#dsLocal')); check(!c.t('#dsOut'), 'no scan'); fits(c, 'the list');

    step = 'both'; type(a, SCAN, '#dsAsScan'); await until(() => a.t('#dsOut .ds-sum') && a.q('#dsPair .fit-one, #dsPair .opi-lead, #dsPair b'), 'the guess'); const three = await send(a); check(SIX.test(three) && three !== one, three);
    const d = await open(390, three.slice(three.indexOf('#'))); await until(() => d.t('#dsOut .ds-sum') && /Corporation/.test(d.t('#dsLocal')) && /Nora Wick/.test(d.t('#dsPair')), 'scan, list and who sits where');
    const kept = await (await fetch('/kept')).text(); check(!/secret|bubble|stash/.test(kept) && kept.includes('Nora Wick'), 'no name of a ship is kept: ' + kept); fits(d, 'both');
    type(d, SCAN, '#dsAsScan'); await until(() => d.t('#dsOut .ds-sum') && !d.t('#dsOut .ds-from') && !/Corporation/.test(d.t('#dsLocal')), 'a scan of their own takes its place');

    // the two of a link belong together hours later as well, unlike two pastes of one's own
    const was = JSON.parse(kept).pop(), three2 = await open(390, '#ds=' + await a.w().WCUtil.pack(Object.assign(was, { t: was.t - 4e4, u: was.u - 4e4 }))); await until(() => /Nora Wick/.test(three2.t('#dsPair')) && /11/.test(three2.t('#dsOut .ds-from')), 'an old link');

    step = 'no store'; window.down = true; a.q('#dsClear').click(); type(a, SCAN, '#dsAsScan'); await until(() => a.t('#dsOut .ds-sum'), 'the scan'); const far = await send(a); check(/\/d\/#b[\w-]{20,}$/.test(far) && a.t('#dsLinkMsg') === a.T('share.far') + ' ' + a.T('share.done'), 'a long link: ' + far + ' ' + a.t('#dsLinkMsg'));
    const e = await open(390, far.slice(far.indexOf('#'))); await until(() => e.t('#dsOut .ds-from'), 'the long link'); const g = await open(390, one.slice(one.indexOf('#'))); await until(() => g.t('#dsStatus') === g.T('opi.sh.off'), 'said that the store is silent'); window.down = false;
    const h = await open(390, '#aaaaaa'); await until(() => h.t('#dsStatus') === h.T('opi.sh.gone'), 'said that there is no such link');
    step = 'no clipboard'; window.shut = true; a.q('#dsClear').click(); type(a, SCAN, '#dsAsScan'); await until(() => a.t('#dsOut .ds-sum'), 'the scan'); await send(a); check(a.t('#dsLinkMsg').startsWith(a.T('opi.sh.fail')) && SIX.test(a.q('#dsLinkMsg a').href), 'the address to copy by hand: ' + a.t('#dsLinkMsg'));
    out.textContent = 'SHARE_RESULT PASS';
  })().catch((e) => { out.textContent = 'SHARE_RESULT FAIL ' + step + ': ' + e.message; });
}

test('a d-scan, a local list and both of them as a short link, on both ends, in Chrome', {
  skip: !sqlite || (!chrome && !process.env.GITHUB_ACTIONS) ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const store = await setup(Date.now()), script = (f) => '<script>(' + f.toString() + ')()</script>';
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1), send = (type, data, status) => { res.writeHead(status || 200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (!file) return send('text/html; charset=utf-8', '<!doctype html><output id="result"></output>' + script(runner));
    if (file === 'd/') return send('text/html; charset=utf-8', '<!doctype html><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/CatsEye/app/map.css"><link rel="stylesheet" href="/CatsEye/app/dscan-page.css"><div id="dp"></div>' + script(shim) +
      ['net', 'intelmodel', 'util', 'dscan-page'].map((f) => '<script src="/CatsEye/app/' + f + '.js"></script>').join('') + '<script>WCDscanPage.start()</script>');   // as d/boot.js of the root site
    if (file === 'tick') return setTimeout(() => send('text/plain', ''), 15);
    if (file === 'kept') return import('../app/util.js').then((u) => Promise.all(store.env.DB.db.prepare('SELECT token FROM links').all().map((r) => u.default.unpack(r.token)))).then((l) => send('text/plain; charset=utf-8', JSON.stringify(l)));
    if (file.startsWith('store/')) { let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => store.P.handle(new Request('https://store.example/' + file.slice(6), req.method === 'POST' ? { method: 'POST', body: b } : {}), store.env, Date.now(), store.get).then(async (r) => send('application/json', await r.text(), r.status))); return undefined; }
    const own = file.replace(/^CatsEye\//, '');
    if (/^(app|data|assets)\/[\w./-]+$/.test(own) && !own.includes('..') && exists(own)) return send(/\.js$/.test(own) ? 'application/javascript; charset=utf-8' : /\.css$/.test(own) ? 'text/css' : 'application/octet-stream', fs.readFileSync(path.join(__dirname, '..', own)));
    return send('text/plain', '', 404);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-share-')); t.after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1300,900', '--virtual-time-budget=60000', '--dump-dom', 'http://127.0.0.1:' + server.address().port + '/'], { timeout: 80000, maxBuffer: 8000000 });
  const result = stdout.match(/SHARE_RESULT ([^<]+)/);
  assert.ok(result, 'missing test result ' + stdout.slice(-300));
  assert.equal(result[1], 'PASS');
});
