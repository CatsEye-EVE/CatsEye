'use strict';
// WCSSO.keep in a real browser: a kept list comes back only for a logged-in character, signing that character out
// erases it, signing everyone out erases all, and one nobody came back for in 30 days goes by itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { read } = require('./helpers');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

async function exercise() {
  const say = (m) => fetch('/result?msg=' + encodeURIComponent(m), { method: 'POST' });
  const check = (ok, m) => { if (!ok) throw new Error(m); };
  const keys = () => new Promise((ok, no) => {
    const r = indexedDB.open('catseye-kept');
    r.onerror = () => no(r.error);
    r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').getAllKeys(); q.onsuccess = () => { r.result.close(); ok(q.result.join()); }; };
  });
  try {
    const K = WCSSO.keep;
    check(WCSSO.chars().length === 2, 'fixture');
    check(await K.put('assets', 11, { f: new Float64Array([1, 2]) }) === true, 'put');
    await K.put('assets', 12, { f: new Float64Array([3]) });
    check(await K.put('assets', 99, { f: [] }) === false, 'a character not logged in is not kept');
    const x = await K.get('assets', 11);
    check(x.f instanceof Float64Array && x.f[1] === 2, 'get');
    check(await K.get('assets', 99) === null, 'a character not logged in gets nothing');
    WCSSO.logout(11);
    check(await K.get('assets', 11) === null, 'signed out');
    check(await keys() === '12:assets', 'left after one sign-out: ' + await keys());
    // an old one goes when the next page opens the store
    await new Promise((ok) => { const r = indexedDB.open('catseye-kept'); r.onsuccess = () => { const tr = r.result.transaction('kv', 'readwrite'); tr.objectStore('kv').put({ at: Date.now() - 31 * 864e5, v: 1 }, '12:old'); tr.oncomplete = () => { r.result.close(); ok(); }; }; });
    const f = document.createElement('iframe'); f.src = '/next'; document.body.append(f); await new Promise((ok) => { f.onload = ok; });
    const next = f.contentWindow.WCSSO;
    await next.keep.get('assets', 12);
    await new Promise((ok) => setTimeout(ok, 200));
    check(await keys() === '12:assets', 'left after 30 days: ' + await keys());
    next.logoutAll();
    check(await next.keep.get('assets', 12) === null, 'all signed out');
    check(await keys() === '', 'left after signing out all: ' + await keys());
    await say('ok');
  } catch (e) { await say(String(e && e.stack || e)); }
}

test('kept lists follow the login', { skip: !chrome ? 'requires Chrome' : false, timeout: 35000 }, async (t) => {
  let finish;
  const done = new Promise((ok) => { finish = ok; });
  const chars = [11, 12].map((id) => ({ id, name: 'Pilot ' + id, rt: '', scp: ['publicData'] }));
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/result') { res.end('ok'); finish(url.searchParams.get('msg')); return; }
    if (url.pathname === '/sso.js') { res.setHeader('Content-Type', 'application/javascript'); res.end(read('app/sso.js')); return; }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<script>sessionStorage.setItem("wcmap:sso",' + JSON.stringify(JSON.stringify({ cur: 11, chars, extra: [] })) + ')</script><script src="/sso.js"></script>' + (url.pathname === '/next' ? '' : '<script>onload=' + exercise.toString() + '</script>'));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ce-keep-'));
  const child = spawn(chrome, ['--headless', '--no-first-run', '--disable-background-networking', '--user-data-dir=' + dir, 'http://127.0.0.1:' + server.address().port + '/'], { stdio: 'ignore' });
  const exit = once(child, 'exit');
  let timer;
  try {
    assert.equal(await Promise.race([done, exit, new Promise((ok) => { timer = setTimeout(() => ok('timeout'), 25000); })]), 'ok');
  } finally {
    clearTimeout(timer); child.kill(); await exit;
    await new Promise((ok) => setTimeout(ok, 400));
    await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 });
  }
});
