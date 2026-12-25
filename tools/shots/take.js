// Pictures of the app for the guide, About, the Tools pages and the READMEs, in every language, in one go:
//   node tools/shots/take.js                      every picture in the seven languages
//   node tools/shots/take.js --only route,jump    some pictures      --langs ko,en   some languages
// demo is the moving picture of the READMEs and goes one folder up.
//   --base http://127.0.0.1:8000/                 a local copy instead of the live site
//   --out DIR                                     somewhere else than assets/guide      --jobs 4   pages at a time
// Needs Playwright with Chromium and Python with Pillow (WebP). The page is the live site with live prices, killmails and
// routes. Of the banners only our own is shown, nothing is sent to the session counter, and every player in a picture is
// invented (tools/shots/people.js).
'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const SHOTS = require('./shots'), people = require('./people');
const { readFeed } = require('./feed');

const LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
const LOCALE = { ko: 'ko-KR', en: 'en-GB', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
const ZONE = { ko: 'Asia/Seoul', ja: 'Asia/Tokyo' };
const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const BASE = arg('base', 'https://catseye-eve.github.io/CatsEye/').replace(/\/?$/, '/');
const OUT = path.resolve(arg('out', path.join(__dirname, '../../assets/guide')));
const langs = arg('langs', LANGS.join()).split(','), only = arg('only', Object.keys(SHOTS).join()).split(',');
const CLIENT = /CLIENT_ID = '(\w+)'/.exec(fs.readFileSync(path.join(__dirname, '../../app/sso.js'), 'utf8'))[1];
const unknown = langs.filter((l) => !LANGS.includes(l)).concat(only.filter((k) => !SHOTS[k]));
if (unknown.length) { console.error('Unknown: ' + unknown.join(', ')); process.exit(2); }

// one picture, or several as a moving one of two seconds each
function save(pngs, key, lang) {
  const to = key !== 'demo' ? path.join(OUT, `${key}-${lang}.webp`) : path.join(path.basename(OUT) === 'guide' ? path.dirname(OUT) : OUT, lang === 'en' ? 'demo.webp' : `demo-${lang}.webp`);
  execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nf=[Image.open(p).convert("RGB") for p in sys.argv[2:]]\nf[0].save(sys.argv[1], quality=80 if len(f)==1 else 70, method=6, **({} if len(f)==1 else dict(save_all=True, append_images=f[1:], duration=2000, loop=0, kmin=0, kmax=1)))', to].concat(pngs));
}

let feed = '';
async function take(browser, key, lang, dir) {
  const s = SHOTS[key], [w, h] = s.view || [1280, 720], phone = w < 600;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: LOCALE[lang], timezoneId: ZONE[lang] || 'UTC', isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
  try {
    const keep = Object.assign({ lang, welcome: '1', noCount: true, noticeOpen: false }, s.login && people.keep(), s.keep && s.keep(lang));
    await ctx.addInitScript(([all, kf]) => {
      if (sessionStorage.getItem('shot')) return;   // once: a reload keeps what the page saved
      sessionStorage.setItem('shot', '1');
      for (const k in all) localStorage.setItem('wcmap:' + k, k === 'welcome' ? all[k] : JSON.stringify(all[k]));
      if (kf) localStorage.setItem('wcmap:kf', kf);
    }, [keep, feed]);
    await ctx.routeWebSocket(/.*/, () => { /* no session counter, no rooms */ });
    await ctx.route(/banners\.json/, (r) => r.fulfill({ json: { v: 1, notices: [], items: [{ name: "Cat's Eye Discord", img: `assets/banners/discord-community-v2-${lang}.webp`, url: 'https://discord.gg/vTZBW32BdU' }], unlimited: s.login ? people.tier('Obsidian') : [] } }));
    if (s.login || s.people) await people.route(ctx, CLIENT);
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(45000);
    await page.goto((s.url ? s.url(BASE, lang) : BASE) + (s.hash || ''), { waitUntil: 'load' });
    const pngs = [], snap = async (clip) => {
      await page.mouse.move(2, h - 2);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      pngs.push(path.join(dir, `${key}-${lang}-${pngs.length}.png`));
      await page.screenshot(Object.assign({ path: pngs[pngs.length - 1] }, clip && { clip }));
    };
    const clip = await s.run(page, lang, snap);
    if (!pngs.length) await snap(clip);
    if (errors.length) console.log(`${key}-${lang}: page error: ${errors[0]}`);
    return pngs;
  } finally { await ctx.close(); }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const kf = path.join(os.tmpdir(), 'catseye-shots-feed.json');   // an hour of live kills, the same in every picture
  if (!fs.existsSync(kf) || Date.now() - fs.statSync(kf).mtimeMs > 40 * 60000) { console.log('Reading the past hour of kills (up to ten minutes)'); await readFeed(BASE, kf); }
  feed = fs.readFileSync(kf, 'utf8');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shots-')), browser = await chromium.launch();
  const jobs = only.flatMap((k) => langs.map((l) => [k, l])), failed = [];
  await Promise.all(Array.from({ length: +arg('jobs', 4) }, async () => {
    while (jobs.length) {
      const [k, l] = jobs.shift();
      for (let n = 1; ; n++) {
        const t = Date.now();
        try { save(await take(browser, k, l, dir), k, l); console.log(`${k}-${l} ${Math.round((Date.now() - t) / 1000)} s`); break; }
        catch (e) { if (n === 2) { failed.push(`${k}-${l}: ${String(e.message).split('\n')[0]}`); break; } }
      }
    }
  }));
  await browser.close();
  fs.rmSync(dir, { recursive: true });
  if (failed.length) { console.error('\nNot taken:\n' + failed.join('\n')); process.exit(1); }
})();
