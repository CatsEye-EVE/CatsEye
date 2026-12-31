// The four tabs, the two views of the map and the wormhole reference at phone width in every language, on the actual map in Chrome: nothing makes the page wider than the
// screen. German and Russian button texts are the longest.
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
  (async () => {
    const wide = [];
    for (const lang of ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr']) {
      localStorage.setItem('wcmap:lang', JSON.stringify(lang));
      await new Promise((r) => { frame.onload = r; frame.src = '/map.html?' + lang; });
      await wait(400);
      const d = frame.contentDocument;
      if (d.documentElement.lang !== lang) throw Error('language ' + d.documentElement.lang + ' for ' + lang);
      d.querySelectorAll('dialog[open]').forEach((x) => x.close());
      for (const v of ['[data-view="map"]', '[data-sub="chain"]', '#utab-wh', '[data-view="mkt"]', '[data-view="ind"]', '[data-view="util"]']) {
        d.querySelector(v).click();
        await wait(250);
        if (d.documentElement.scrollWidth > 390) wide.push(lang + ' ' + v + ' ' + d.documentElement.scrollWidth);
      }
      if (!d.querySelector('.ch-add')) throw Error('no chain bar');
    }
    out.textContent = 'WIDTH_RESULT ' + (wide.length ? 'FAIL ' + wide.join(', ') : 'PASS');
  })().catch((e) => { out.textContent = 'WIDTH_RESULT FAIL ' + e.message; });
}

test('no view is wider than a phone in any language in Chrome', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'all') return send('text/html', '<!doctype html><output id="result"></output><iframe width="390" height="844" style="border:0"></iframe><script>(' + parentPage.toString() + ')()</script>');
    if (file === 'map.html') return send('text/html; charset=utf-8', read('map.html')
      .replace(/connect-src [^;]+;/, "connect-src 'self';").replace("img-src 'self' data: blob: https:", "img-src 'self' data: blob:"));
    if (/^(app|data)\/[\w.-]+\.(js|css)$/.test(file) && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT, file)))
      return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css', read(file));
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-width-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1000,1000', '--virtual-time-budget=60000', '--dump-dom',
    'http://127.0.0.1:' + server.address().port + '/all'], { timeout: 60000, maxBuffer: 4000000 });
  const result = stdout.match(/WIDTH_RESULT ([^<]+)/);
  assert.ok(result, 'missing test result ' + stdout.slice(-260));
  assert.equal(result[1], 'PASS');
});
