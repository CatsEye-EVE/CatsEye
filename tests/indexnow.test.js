'use strict';
// tools/indexnow.js: which pages the search engines are told about after a build, and what happens when they refuse.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { KEY, API, pages, due, send, rootPages } = require('../tools/indexnow.js');
const BASE = 'https://catseye-eve.github.io/CatsEye/';
const at = (site, rel, text) => { const f = path.join(site, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const map = (urls) => '<urlset>' + urls.map((u) => `<url><loc>${u}</loc><lastmod>2026-12-30</lastmod></url>`).join('\n') + '</urlset>';
const answer = (status, calls = []) => async (url, o) => { calls.push([url, o]); return { status, ok: status === 200 }; };

test('only what a visitor reads counts as a change', () => {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'cats-eye-indexnow-'));
  try {
    const page = (hash, words) => `<meta content="script-src 'sha256-${hash}'"><script>window.WC_HASH = {"a":"${hash}"};</script><script src="app/map.js?v=${hash}"></script><p>${words}</p>`;
    at(site, 'sitemap.xml', map([BASE, BASE + 'pi.html', BASE + 'tools/dscan/ko/']));
    at(site, 'index.html', page('0123456789', 'map'));
    at(site, 'pi.html', page('0123456789', 'PI'));
    at(site, 'tools/dscan/ko/index.html', page('0123456789', 'scan'));
    const first = pages(site, BASE);
    assert.deepEqual(Object.keys(first), [BASE, BASE + 'pi.html', BASE + 'tools/dscan/ko/']);
    at(site, 'index.html', page('abcdef0123', 'map'));
    at(site, 'pi.html', page('abcdef0123', 'PI, new'));
    const second = pages(site, BASE);
    assert.equal(second[BASE], first[BASE], 'new version tags alone are no change');
    assert.notEqual(second[BASE + 'pi.html'], first[BASE + 'pi.html']);
    at(site, 'sitemap.xml', map(['https://example.com/']));
    assert.throws(() => pages(site, BASE), /outside the site/);
  } finally { fs.rmSync(site, { recursive: true, force: true }); }
});

test('a page is told once per change, at most once a day, and once more when it is gone', async () => {
  const calls = [], now = { [BASE]: 'a', [BASE + 'pi.html']: 'b' };
  let r = await send(now, {}, { day: '2026-12-30', get: answer(202, calls) });
  assert.equal(calls[0][0], API);
  assert.deepEqual(JSON.parse(calls[0][1].body), { host: 'catseye-eve.github.io', key: KEY, urlList: Object.keys(now) });
  assert.deepEqual(due(now, r.sent, '2026-12-31'), []);
  assert.equal((await send(now, r.sent, { day: '2026-12-31', get: answer(200, calls) })).status, 0);
  assert.equal(calls.length, 1, 'nothing changed, nothing sent');
  now[BASE] = 'a2';
  assert.deepEqual(due(now, r.sent, '2026-12-30'), [], 'the same day waits');
  assert.deepEqual(due(now, r.sent, '2026-12-31'), [BASE], 'the next day it goes out');
  delete now[BASE + 'pi.html'];
  r = await send(now, r.sent, { day: '2026-12-31', get: answer(200, calls) });
  assert.deepEqual(r.urls, [BASE, BASE + 'pi.html']);
  assert.deepEqual(r.sent, { [BASE]: ['a2', '2026-12-31'] });
});

test('a refused report is kept for the next build', async () => {
  const sent = { [BASE]: ['old', '2026-12-29'] };
  for (const status of [400, 403, 422, 429, 500]) {
    const r = await send({ [BASE]: 'new' }, sent, { day: '2026-12-30', get: answer(status) });
    assert.equal(r.sent, sent, String(status));
  }
});

test('the root repository adds its own pages by the date in its sitemap', async () => {
  const now = { [BASE]: 'a' }, d = 'https://catseye-eve.github.io/d/';
  const get = (xml, ok = true) => async (url) => { assert.equal(url, 'https://catseye-eve.github.io/sitemap.xml'); return { ok, status: ok ? 200 : 404, text: async () => xml }; };
  assert.deepEqual(await rootPages(now, get(map([d, BASE, 'https://example.com/']))), { [d]: '2026-12-30' });
  assert.equal(await rootPages(now, get('', false)), null, 'unread is not the same as empty');
});

test('the key fits the rules and the workflow reports only after the deploy', () => {
  assert.match(KEY, /^[a-f0-9]{32}$/);
  const yml = fs.readFileSync(path.join(__dirname, '../.github/workflows/pages.yml'), 'utf8').replace(/\r\n/g, '\n');
  const job = yml.slice(yml.indexOf('\n  indexnow:\n'));
  assert.match(job, /^\n  indexnow:\n    needs: \[build, deploy\]\n    if: github\.ref == 'refs\/heads\/main' && github\.repository == 'CatsEye-EVE\/CatsEye'\n/);
  assert.ok(yml.includes("- 'tools/indexnow.js'\n"));
});
