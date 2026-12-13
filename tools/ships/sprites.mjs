// Renders every converted ship into a sprite sheet with headless Chrome and writes <dir>/<typeId>.webp and
// <dir>/index.json. Prints only counts, timings and pixel checks.
// node sprites.mjs <hologram dist> <converted out> <sprite dir> [typeId,typeId...]   (BUILD: the client build, kept in index.json)
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const [dist, out, dest, only] = process.argv.slice(2);
const here = fileURLToPath(new URL('.', import.meta.url));
const roots = { '/dist/': resolve(dist), '/out/': resolve(out), '/': here };
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const pre = Object.keys(roots).find((p) => path.startsWith(p));
  const file = normalize(join(roots[pre], path.slice(pre.length)));
  if (!file.startsWith(roots[pre])) { res.writeHead(403).end(); return; }
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body); }
  catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/render.html`;
await mkdir(dest, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  protocolTimeout: 0,   // a big hull takes well over the default three minutes in software rendering
});
const metas = {}, checks = [], times = [];
let bytes = 0;
const saveShip = async (r) => {
  if (r.skipped) { console.log(`type ${r.typeId}: skipped (${r.skipped})`); return; }
  const buf = Buffer.from(r.webp, 'base64');
  await writeFile(join(dest, `${r.typeId}.webp`), buf);
  bytes += buf.length; times.push(r.ms);
  metas[r.typeId] = { m: Math.round(r.radius) };
  checks.push({ id: r.typeId, nose: (r.guessed ? 'guess ' : '') + r.nose.join(','), grow: r.reach / r.hullReach, ...r.check });
};
const open = async () => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('page error:', e.message));
  await page.exposeFunction('saveShip', saveShip);
  await page.goto(url);
  await page.waitForFunction('window.ready === true');
  return page;
};
const first = await open();
const ids = only ? only.split(',').map(Number) : await first.evaluate('window.shipIds()');
// Several pages draw side by side: software rendering is single-threaded per page, and the runner has more cores.
const workers = Math.max(1, Math.min(Number(process.env.WORKERS) || 3, ids.length));
console.log(`ships to draw: ${ids.length}, ${workers} at a time`);
const t0 = Date.now();
const results = [];
let next = 0, done = 0;
// One stuck ship must not hold the whole run (there is no protocol timeout): after 10 minutes it is left out
// and its page is replaced.
const LIMIT = 10 * 60 * 1000;
const work = async (page) => {
  while (next < ids.length) {
    const id = ids[next++];
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('took over 10 minutes')), LIMIT); });
    try { results.push(...await Promise.race([page.evaluate((list) => window.renderShips(list), [id]), late])); }
    catch (e) {
      results.push({ typeId: id, error: String(e.message || e).slice(0, 160) });
      if (/10 minutes/.test(e.message)) { await page.close().catch(() => {}); page = await open(); }
    }
    finally { clearTimeout(timer); }
    if (++done % 25 === 0 || done === ids.length) console.log(`  ${done}/${ids.length} after ${Math.round((Date.now() - t0) / 1000)}s`);
  }
};
const pages = [first];
for (let i = 1; i < workers; i++) pages.push(await open());
await Promise.all(pages.map(work));
await browser.close(); server.close();
const errors = results.filter((r) => r.error);
errors.slice(0, 20).forEach((r) => console.log(`type ${r.typeId}: ${r.error}`));
const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const hist = {}; checks.forEach((c) => { hist[c.nose] = (hist[c.nose] || 0) + 1; });
console.log(`drawn ${checks.length}, errors ${errors.length}, ${(bytes / 1e6).toFixed(1)}MB, median ${Math.round(med(times))}ms a ship, ${Math.round((Date.now() - t0) / 1000)}s in all`);
console.log('nose axes:', JSON.stringify(hist));
console.log(`median cover front ${med(checks.map((c) => c.front.cover)).toFixed(3)} side ${med(checks.map((c) => c.side.cover)).toFixed(3)} top ${med(checks.map((c) => c.top.cover)).toFixed(3)}`);
console.log(`side wider than head-on: ${checks.filter((c) => c.side.w > c.front.w * 1.3).length}/${checks.length}; top taller than wide: ${checks.filter((c) => c.top.h > c.top.w).length}/${checks.length}`);
console.log(`reach over hull radius: median ${med(checks.map((c) => c.grow)).toFixed(2)}, max ${Math.max(...checks.map((c) => c.grow)).toFixed(2)}`);
console.log(`back brighter than front: ${checks.filter((c) => c.back.lum > c.front.lum).length}/${checks.length}; empty side views: ${checks.filter((c) => c.side.cover < 0.002).length}`);
checks.slice(0, 6).forEach((c) => console.log(`  ${c.id}: nose ${c.nose} side ${c.side.w}x${c.side.h} front ${c.front.w}x${c.front.h} top ${c.top.w}x${c.top.h} lum f/b ${c.front.lum.toFixed(0)}/${c.back.lum.toFixed(0)}`));
await writeFile(join(dest, 'index.json'), JSON.stringify({ v: 1, build: process.env.BUILD || '', size: 128, yaw: 24, pitch: [-60, -30, 0, 30, 60], dist: 2.4, focal: 1.762, types: metas }));
if (!checks.length) process.exit(1);
