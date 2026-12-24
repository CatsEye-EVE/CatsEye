import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { start } = createRequire(import.meta.url)('../tests/asset-page.js');
fs.mkdirSync('out', { recursive: true });
const s = await start(), base = 'http://127.0.0.1:' + s.address().port + '/map.html', b = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = {};
for (const [name, w, h, lang, q] of [['pc-ko', 1360, 900, 'ko', ''], ['phone-ko', 390, 844, 'ko', ''], ['pc-many', 1360, 900, 'ko', '?many=1'], ['phone-many', 390, 844, 'ko', '?many=1'], ...['en', 'ru', 'ja', 'de', 'es', 'fr'].map((l) => ['phone-' + l, 390, 844, l, ''])]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); const er = [];
  await c.addInitScript((l) => { localStorage.setItem('wcmap:lang', JSON.stringify(l));
    if (!localStorage.getItem('wcmap:asHist')) { const H = []; for (let i = 14; i > 0; i--) { const d = new Date(Date.now() - i * 864e5), n = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); const e = { d: n, c: {} }; [[90000001, 4.8e8, 9e8], [90000002, 2.6e9, 1.9e9], [90000004, 1.7e8, 0], [90000005, 0, 5]].forEach(([id, v, k], j) => { e.c[id] = [Math.round(v * (1 + Math.sin(i * (j + 1)) / 20)), k]; }); H.push(e); } localStorage.setItem('wcmap:asHist', JSON.stringify(H)); } }, lang);
  const p = await c.newPage(); p.on('pageerror', (e) => er.push(String(e).slice(0, 200)));
  await p.goto(base + q); await wait(1500); await p.evaluate(() => document.getElementById('asGo').click()); await wait(1500);
  if (!q) await p.screenshot({ path: `out/${name}-0load.jpg`, type: 'jpeg', quality: 70 });
  await p.evaluate(() => window.release()); await wait(1200);
  await p.screenshot({ path: `out/${name}-1all.jpg`, type: 'jpeg', quality: 70 });
  const tab = (i) => p.evaluate((k) => document.querySelectorAll('.as-tab')[k].click(), i);
  for (const [i, n] of q ? [[2, 'one']] : [[1, 'aria'], [2, 'bo'], [3, 'cyn'], [5, 'eko'], [6, 'fay']]) { await tab(i); await wait(250); await p.screenshot({ path: `out/${name}-2${n}.jpg`, type: 'jpeg', quality: 70 });
    R[name + n] = await p.evaluate(() => [document.documentElement.scrollWidth, ...[...document.querySelectorAll('.as-tab')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText)]); }
  R[name] = er; await c.close();
}
console.log(JSON.stringify(R)); const want = process.env.WANT ? new RegExp(process.env.WANT) : /^(pc-ko|phone-ko|pc-many|phone-many)/; for (const f of fs.readdirSync('out').filter((x) => want.test(x))) { console.log('IMG ' + f); const t = fs.readFileSync('out/' + f).toString('base64'); for (let i = 0; i < t.length; i += 6000) console.log('B64 ' + t.slice(i, i + 6000)); } await b.close(); s.close();
