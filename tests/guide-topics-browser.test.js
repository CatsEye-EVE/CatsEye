// The guide shows one topic at a time (owner, 2026-12-26: "쭉 늘어뜨리지말고, 클릭해서 해당 가이드만 띄워지게! 모바일에서 불편하더라고").
// Both kinds of page: guide.html, which loads its text, and guide-<lang>.html, which has it in the HTML already.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { execFileSync } = require('node:child_process');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { /* no browser here */ }
const ROOT = path.join(__dirname, '..'), TYPE = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
const PARTS = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'tools/guide_pages.js')], { encoding: 'utf8', maxBuffer: 1 << 26 }));

// what .github/workflows/pages.yml does to the page
function still(l) {
  const G = PARTS[l]; let p = fs.readFileSync(path.join(ROOT, 'guide.html'), 'utf8');
  for (const [a, b] of [['<html lang="en">', `<html lang="${l}" data-guide="${l}">`],
    ['<h2 id="gTocH">Contents</h2><ol id="gToc"></ol>', `<h2 id="gTocH">${G.tocH}</h2><ol id="gToc">${G.toc}</ol>`],
    ['<h1 id="gTitle">Cat\'s Eye guide</h1><p id="gSub"></p>', `<h1 id="gTitle">${G.title}</h1><p id="gSub">${G.sub}</p>`],
    ['<div id="gDoc"></div>', `<div id="gDoc">${G.doc}</div>`]]) { assert.ok(p.includes(a), a); p = p.replace(a, () => b); }
  return p;
}
const shown = () => [...document.querySelectorAll('.g-sec')].filter((s) => s.offsetParent).map((s) => s.id).join();
const cards = () => [...document.querySelectorAll('.g-card')].filter((s) => s.offsetParent).map((a) => a.getAttribute('href').slice(1));

test('one topic at a time, on a phone and on a computer', { skip: chromium ? false : 'needs playwright', timeout: 60000 }, async (t) => {
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x').pathname, m = /^\/guide-(\w\w)\.html$/.exec(u);
    if (m) { r.setHeader('content-type', TYPE.html); return r.end(still(m[1])); }
    const f = path.join(ROOT, path.normalize(u)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', TYPE[f.split('.').pop()] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch();
  t.after(async () => { await b.close(); srv.close(); });
  const open = async (o, url) => { const c = await b.newContext(o), p = await c.newPage(), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', (e) => errs.push(String(e))); p.errs = errs; await p.goto(base + url); return p; };
  const at = (p, v) => p.waitForFunction((x) => document.querySelector('.g-wrap').getAttribute('data-view') === x, v);
  const phone = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }, desk = { viewport: { width: 1280, height: 800 } };

  for (const url of ['guide.html?lang=ko', 'guide-ko.html']) {
    const p = await open(phone, url); await at(p, 'index');
    assert.equal(await p.evaluate(shown), '', url + ': only the list of topics');
    assert.equal((await p.evaluate(cards)).length, 47);
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('.g-card')].every((a) => a.getBoundingClientRect().height >= 48)), 'big enough for a thumb');
    // far down in the list, a topic opens alone and from its top; back returns to the same place
    await p.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
    await p.locator('.g-card[href="#lp"]').tap(); await at(p, 'one');
    assert.equal(await p.evaluate(shown), 'lp', url); assert.equal(await p.evaluate(() => scrollY), 0);
    assert.match(await p.title(), /^LP 환산기와 LP 랭킹 \| /);
    assert.equal(await p.evaluate(() => document.querySelector('.g-toc').offsetParent), null, 'no contents beside it on a phone');
    const list = await p.evaluate(() => document.querySelector('#lp .g-go').getAttribute('href')); assert.equal(list, './#utab-lp');
    await p.locator('#lp .g-nx').tap(); await p.waitForFunction(() => document.querySelector('.g-on').id === 'pi');
    await p.goBack(); await p.waitForFunction(() => document.querySelector('.g-on').id === 'lp');
    await p.goBack(); await at(p, 'index');
    assert.ok(Math.abs(await p.evaluate(() => scrollY) - 900) < 400, 'the list where it was left');
    // search in the whole text, in every topic
    await p.fill('#gFind', '스마트밤'); const hits = await p.evaluate(cards); assert.ok(hits.includes('camps') && hits.length < 12, hits.join());
    await p.press('#gFind', 'Enter'); await at(p, 'one'); assert.equal(await p.evaluate(shown), hits[0]);
    await p.locator('.g-on .g-back').first().tap(); await at(p, 'index'); assert.deepEqual(await p.evaluate(cards), hits);
    await p.fill('#gFind', 'qqqq'); assert.ok(await p.locator('#gNone').isVisible()); await p.fill('#gFind', ''); assert.equal((await p.evaluate(cards)).length, 47);
    // a link inside a text and everything on one page
    await p.goto(base + url + '#sync'); await at(p, 'one'); assert.equal(await p.evaluate(shown), 'sync');
    await p.goto(base + url + '#all'); await at(p, 'all'); assert.equal((await p.evaluate(shown)).split(',').length, 47);
    assert.deepEqual(p.errs, []); await p.context().close();
  }
  // no topic is wider than the phone, in the languages with the longest words too
  for (const l of ['ko', 'ru', 'de', 'fr']) {
    const p = await open(phone, 'guide-' + l + '.html'); await at(p, 'index');
    const wide = await p.evaluate(async () => { const out = []; const w = () => document.documentElement.scrollWidth > innerWidth; if (w()) out.push('index');
      for (const s of document.querySelectorAll('.g-sec')) { location.hash = '#' + s.id; await new Promise((ok) => addEventListener('hashchange', () => setTimeout(ok, 0), { once: true })); if (w()) out.push(s.id); } return out; });
    assert.deepEqual(wide, [], l); await p.context().close();
  }
  // on a computer the contents stay beside the topic, with it marked
  const d = await open(desk, 'guide-en.html#opirole'); await at(d, 'one');
  assert.equal(await d.evaluate(shown), 'opirole');
  assert.equal(await d.evaluate(() => document.querySelector('#gToc [aria-current]').getAttribute('href')), '#opirole');
  assert.ok(await d.evaluate(() => { const a = document.querySelector('#gToc [aria-current]').getBoundingClientRect(); return a.top > 0 && a.bottom < innerHeight; }), 'in sight');
  await d.locator('#gToc a[href="#route"]').click(); await d.waitForFunction(() => document.querySelector('.g-on').id === 'route'); assert.equal(await d.evaluate(shown), 'route'); await d.context().close();
  // before the script runs a static page already shows the topic of its address alone; without scripts it shows all
  const raw = await b.newContext(desk), q = await raw.newPage(); await q.route('**/app/guide.js', (r) => r.abort());
  await q.goto(base + 'guide-ko.html#camps'); assert.equal(await q.evaluate(shown), 'camps'); await raw.close();
  const off = await b.newContext({ ...desk, javaScriptEnabled: false }), n = await off.newPage(); await n.goto(base + 'guide-ko.html');
  assert.ok(await n.locator('#start').isVisible() && await n.locator('#faq').isVisible() && !await n.locator('#gFind').isVisible()); await off.close();
});

test('every topic has a summary, leads to others, and opens a tool that the map knows', () => {
  const js = fs.readFileSync(path.join(ROOT, 'app/guide.js'), 'utf8'), map = fs.readFileSync(path.join(ROOT, 'app/map.js'), 'utf8');
  global.window = {}; for (const l of Object.keys(PARTS)) require(path.join(ROOT, 'app/guide-' + l + '.js'));
  const G = window.WCGuide, ids = G.ko.sections.map((s) => s.id);
  for (const l of Object.keys(PARTS)) {
    assert.deepEqual(G[l].sections.map((s) => s.id), ids, l);
    for (const [i, s] of G[l].sections.entries()) {
      const k = G.ko.sections[i];
      assert.ok(s.h && s.s && s.see.length, l + ' ' + s.id);
      for (const id of s.see) assert.ok(ids.includes(id) && id !== s.id, l + ' ' + s.id + ' see ' + id);
      for (const f of ['p', 'steps', 'list', 'img', 'qa', 'see']) assert.equal((s[f] || []).length, (k[f] || []).length, l + ' ' + s.id + ' ' + f);
      for (const m of JSON.stringify(s).matchAll(/href=\\"#(\w+)\\"/g)) assert.ok(ids.includes(m[1]), l + ' ' + s.id + ' -> ' + m[1]);
      for (const x of s.img || []) assert.ok(fs.existsSync(path.join(ROOT, 'assets/guide', x + '-' + l + '.webp')), x + ' ' + l);
      assert.doesNotMatch(JSON.stringify(s), /undefined|\{[bst@]/, l + ' ' + s.id);
    }
  }
  const util = new RegExp(/var utility = \/(.+)\/\.exec\(hash\);/.exec(map)[1]), tool = new RegExp(/var tool = \/(.+)\/\.exec\(hash\);/.exec(map)[1]);
  const opens = [...js.slice(js.indexOf('var OPEN = {'), js.indexOf('function section(')).matchAll(/(\w+): '(#[^']+)'/g)];
  assert.ok(opens.length > 20);
  for (const [, id, hash] of opens) assert.ok(ids.includes(id) && (util.test(hash) || tool.test(hash) || map.includes("hash === '" + hash + "'")), id + ' ' + hash);
});
