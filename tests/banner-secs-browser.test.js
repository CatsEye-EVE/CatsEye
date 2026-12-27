// The owner window in Chrome against a stand-in for GitHub: seconds typed for several banners go out in one save, and the
// banner strip of the app then turns after them. A new banner leads the list, one press takes any to the top, and one
// language can be looked at alone. Also at phone width: nothing in the list is wider than the window.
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

function page() {
  const out = document.getElementById('result'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = (s, e) => (e || document).querySelector(s);
  const check = (ok, what) => { if (!ok) throw Error(what); };
  const pic = (n) => 'assets/banners/' + n + '.webp', commits = [];
  let doc = { v: 1, items: [{ name: 'One', img: pic('one'), langs: ['ko'] }, { name: 'Two', img: pic('two'), langs: ['ko'] }, { name: 'Three', img: pic('three'), langs: ['en'], secs: 30 }], notices: [], unlimited: [] }, sha = 1;
  const reply = (j, status) => Promise.resolve({ ok: !status, status: status || 200, json: async () => j, text: async () => JSON.stringify(j) });
  window.WCNet = { fetch(url, opt) {
    const body = opt && opt.body && JSON.parse(opt.body);
    if (/\/collaborators/.test(url)) return reply({}, 403);
    if (/\/contents\/banners\.json/.test(url)) return reply({ sha: 's' + sha, content: WCAdmin.utf8b64(JSON.stringify(doc)) });
    if (/\/git\/blobs$/.test(url)) return reply({ sha: 'b' });
    if (/\/git\/trees$/.test(url)) { page.next = JSON.parse(body.tree[0].content); return reply({ sha: 't' }); }
    if (/\/git\/commits$/.test(url)) { commits.push(body.message); return reply({ sha: 'c' }); }
    if (/\/git\/refs\/heads\/main$/.test(url)) { doc = page.next; sha++; return reply({}); }
    if (/\/git\/ref\/heads\/main$/.test(url)) return reply({ object: { sha: 'h' } });
    if (/\/git\/commits\//.test(url)) return reply({ tree: { sha: 't0' } });
    if (/^list\/banners\.json$/.test(url)) return reply(doc);
    return reply({}, 404);
  } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const box = (i) => q('.adm-secs[data-i="' + i + '"] input'), save = (i) => q('.adm-secs[data-i="' + i + '"] button');
  const type = (i, v) => { box(i).value = v; box(i).dispatchEvent(new Event('input', { bubbles: true })); };
  (async () => {
    const kept = { adminBox: await WCAdmin.seal('github_pat_test', 'a long password', 1000) };
    WCAdmin.init({ esc, lang: () => 'ko', load: (k, d) => k in kept ? kept[k] : d, save(k, v) { kept[k] = v; }, repo: 'o/notice' });
    WCAdmin.open(); await wait(50);
    q('[name="pw"]').value = 'a long password'; q('[data-adm-form="unlock"] button').click(); await wait(500);
    q('[data-adm-tab="banner"]').click(); await wait(50);
    check([0, 1, 2].map((i) => box(i).value).join() === '8,8,30', 'the times in the list');
    check(save(0).offsetWidth === 0, 'no save button before a change');
    const win = q('.adm-body');
    check(win.scrollWidth <= win.clientWidth, 'the list is wider than the window: ' + win.scrollWidth + ' ' + win.clientWidth);
    type(0, '2'); check(save(0).offsetWidth > 0, 'save button after a change');
    save(0).click(); await wait(100);
    check(!commits.length && /3초부터 120초/.test(q('.adm-msg').textContent) && document.activeElement === box(0), 'two seconds are refused');
    type(0, '3'); type(1, '5'); type(2, '8');
    save(1).click(); await wait(300);
    check(commits.join() === 'Banner times: 3', 'one save for all: ' + commits.join());
    check(doc.items.map((b) => b.secs).join() === '3,5,', 'saved: ' + doc.items.map((b) => b.secs).join());
    // editing a banner keeps its time, and a time typed in the list goes out with the next action there
    q('[data-adm="edit"][data-i="1"]').click(); q('[data-adm-form="banner"] [name="name"]').value = 'Second'; q('[data-adm-form="banner"] [type="submit"]').click(); await wait(300);
    check(doc.items[1].name === 'Second' && doc.items[1].secs === 5, 'time after an edit');
    type(2, '12'); q('[data-adm="up"][data-i="2"]').click(); await wait(300);
    check(doc.items.map((b) => b.name + (b.secs || '')).join() === 'One3,Three12,Second5', 'after moving one up: ' + JSON.stringify(doc.items));
    // a new banner leads the list; one press takes any other to the top
    q('[data-adm="new"]').click();
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10].concat(Array(8).fill(0))), dt = new DataTransfer(), Real = window.Image;
    window.Image = function () { const im = { naturalWidth: 1200, naturalHeight: 200 }; setTimeout(() => im.onload(), 0); return im; };
    dt.items.add(new File([png], 'n.png')); q('[data-adm-form="banner"] [name="img"]').files = dt.files;
    // the form is drawn anew once the picture is read, on a slow machine later than any fixed time; a request holds the browser's virtual clock
    const until = async (f) => { for (let i = 0; i < 400 && !f(); i++) { await new Promise((ok) => { const x = new XMLHttpRequest(); x.onloadend = ok; x.open('GET', location.href); x.send(); }); await wait(10); } }, file = q('[data-adm-form="banner"] [name="img"]');
    file.dispatchEvent(new Event('change', { bubbles: true })); await until(() => !file.isConnected);
    window.Image = Real;
    q('[data-adm-form="banner"] [name="name"]').value = 'New'; q('[data-adm-form="banner"] [type="submit"]').click(); await until(() => doc.items.length === 4); await wait(300);
    check(doc.items.map((b) => b.name).join() === 'New,One,Three,Second', 'a new one comes first: ' + JSON.stringify(doc.items));
    check(!q('[data-adm="top"][data-i="0"]') && !q('[data-adm="top"][data-i="1"]'), 'no "to the top" where "up" does it');
    const n = commits.length; q('[data-adm="top"][data-i="3"]').click(); await wait(300);
    check(doc.items.map((b) => b.name + (b.secs || '')).join() === 'Second5,New,One3,Three12' && commits.length === n + 1, 'to the top in one save: ' + JSON.stringify(doc.items));
    // one language: only its banners, and "up" goes past those of other languages
    doc.items = [doc.items[3], doc.items[0], doc.items[2]]; sha++;   // changed elsewhere: the next step is refused and the list read again
    q('[data-adm="hide"]').click(); await wait(300);
    check(doc.items.map((b) => b.name).join() === 'Three,Second,One', 'prepared: ' + JSON.stringify(doc.items));
    q('[data-lang="ko"]').click();
    check([...document.querySelectorAll('.adm-row-main b')].map((b) => b.textContent).join() === 'Second,One' && q('[data-lang="ko"]').textContent === '한국어 2', 'only Korean ones');
    check(win.scrollWidth <= win.clientWidth, 'the language buttons are wider than the window');
    q('[data-adm="up"]').click(); await wait(300);
    check(doc.items.map((b) => b.name).join() === 'Three,One,Second' && q('[data-lang="ko"]').getAttribute('aria-pressed') === 'true', 'up within a language: ' + JSON.stringify(doc.items));
    q('[data-adm="new"]').click();
    check([...document.querySelectorAll('[name="langs"]:checked')].map((x) => x.value).join() === 'ko', 'a new banner starts with that language');
    q('[data-adm="cancel"]').click();
    WCAdmin.close();
    // the app: One 3 s, Second 5 s, in turn
    document.hasFocus = () => true;
    WCPromo.init({ el: q('#promo'), t: (k) => k, lang: () => 'ko', load: (k, d) => d, save() {}, srcs: ['list/banners.json'], site: '' });
    await wait(100);
    const seen = [], t0 = Date.now(); let last = '';
    while (seen.length < 5 && Date.now() - t0 < 40000) {
      const s = q('.promo-slide:last-child'), n = s && s.title;
      if (n && n !== last) { seen.push([n, Date.now()]); last = n; }
      await wait(50);
    }
    check(seen.length === 5, 'the strip turns: ' + seen.length);
    for (let i = 1; i < 4; i++) {
      const ms = seen[i + 1][1] - seen[i][1], want = seen[i][0] === 'One' ? 3000 : 5000;
      check(Math.abs(ms - want) < 400, seen[i][0] + ' stayed ' + ms);
    }
    // a page left open takes up a banner on its first day although the list has not changed since
    const now = Date.now, iso = Date.prototype.toISOString, names = () => document.querySelectorAll('#promo .promo-dots button').length, look = async (ms) => { page.at = (page.at || 0) + ms; document.dispatchEvent(new Event('visibilitychange')); await wait(100); };
    Date.now = () => now() + (page.at || 0);
    doc.items = doc.items.concat({ name: 'Later', img: pic('later'), langs: ['ko'], from: new Date(now() + 864e5).toISOString().slice(0, 10) });
    await look(16 * 60e3); check(names() === 2, 'not before its day: ' + names());
    Date.prototype.toISOString = function () { return iso.call(new Date(this.getTime() + 864e5)); };
    await look(16 * 60e3); check(names() === 3, 'on its first day: ' + names());
    Date.prototype.toISOString = iso; Date.now = now;
    out.textContent = 'SECS_RESULT PASS';
  })().catch((e) => { out.textContent = 'SECS_RESULT FAIL ' + e.message; });
}

for (const width of [390, 1000]) test('banner seconds in the owner window and in the app in Chrome, ' + width + ' px', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'in') return send('text/html; charset=utf-8', '<!doctype html><html lang="ko"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="app/map.css"><output id="result"></output><div id="promo" class="promo" hidden></div>' +
      '<script src="app/admin.js"></script><script src="app/promo.js"></script><script>(' + page.toString() + ')()</script>');
    if (file === 'all') return send('text/html', '<!doctype html><iframe src="/in" width="' + width + '" height="844" style="border:0"></iframe><output id="r"></output><script>var i=setInterval(function(){var d=frames[0].document,e=d&&d.getElementById("result");if(e&&e.textContent){clearInterval(i);document.getElementById("r").textContent=e.textContent}},100)</script>');
    if (/^app\/(admin|promo)\.js$/.test(file)) return send('application/javascript; charset=utf-8', read(file));
    if (file === 'app/map.css') return send('text/css', read(file));
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-secs-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1100,900', '--virtual-time-budget=70000', '--dump-dom',
    'http://127.0.0.1:' + server.address().port + '/all'], { timeout: 80000, maxBuffer: 4000000 });
  const result = stdout.match(/SECS_RESULT ([^<]+)/);
  assert.ok(result, 'missing test result ' + stdout.slice(-260));
  assert.equal(result[1], 'PASS');
});
