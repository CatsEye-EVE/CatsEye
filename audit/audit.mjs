// Temporary: opens the live site in Chrome, uses it, and writes numbers, errors and pictures to out/.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const SITE = 'https://catseye-eve.github.io/CatsEye/', part = process.argv[2];
fs.mkdirSync('out', { recursive: true });
const R = {}, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const VP = { pc: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
async function ctx(kind, opt = {}) {
  const c = await b.newContext({ viewport: VP[kind], isMobile: kind === 'phone', hasTouch: kind === 'phone', deviceScaleFactor: 1, locale: 'en-US' });
  await c.addInitScript((o) => {
    try {
      localStorage.setItem('wcmap:lang', JSON.stringify(o.lang));
      if (o.me && !sessionStorage.getItem('wcmap:sso')) sessionStorage.setItem('wcmap:sso', JSON.stringify({ cur: o.me.id, chars: [{ id: o.me.id, name: o.me.name, rt: 'test', scp: ['publicData'] }], extra: [] }));
    } catch (e) { /* frames */ }
    window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true }); } catch (e) { /* none */ }
    window.__lcp = 0; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__lcp = Math.round(e.startTime); })).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (e) { /* none */ }
    window.__cls = 0; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) { /* none */ }
  }, { lang: opt.lang || 'ko', me: opt.me });
  if (opt.me) await c.route('https://login.eveonline.com/**', (r) => r.request().url().includes('token') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ access_token: b64({ alg: 'none' }) + '.' + b64({ aud: ['ba0bf39e7e7245c2a1ebd19695489560', 'EVE Online'], iss: 'https://login.eveonline.com', sub: 'CHARACTER:EVE:' + opt.me.id, name: opt.me.name, scp: 'publicData', exp: Math.floor(Date.now() / 1000) + 1200 }) + '.x', refresh_token: 'test', expires_in: 1199 }) }) : r.abort());
  return c;
}
async function open(c, hash = '') {
  const p = await c.newPage(), log = { errors: [], bad: [], reqs: [] };
  p.on('pageerror', (e) => log.errors.push('page: ' + String(e.stack || e).slice(0, 400)));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.errors.push(m.type() + ': ' + m.text().slice(0, 300) + ' @' + (m.location().url || '').slice(0, 120)); });
  p.on('response', (r) => { if (r.status() >= 400) log.bad.push(r.status() + ' ' + r.url().slice(0, 160)); });
  p.on('requestfailed', (r) => log.bad.push('failed ' + (r.failure() || {}).errorText + ' ' + r.url().slice(0, 160)));
  p.on('request', (r) => log.reqs.push([Date.now(), r.url()]));
  p.log = log;
  await p.goto(SITE + hash, { waitUntil: 'load', timeout: 60000 });
  return p;
}
const shot = (p, n) => p.screenshot({ path: 'out/' + n + '.jpg', type: 'jpeg', quality: 60 }).catch(() => {});
const closeDialogs = (p) => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
const hosts = (a) => { const h = {}; a.forEach(([, u]) => { let k = 'other'; try { const x = new URL(u); k = x.protocol === 'https:' ? x.host + (x.host.includes('github.io') ? '/' + x.pathname.split('/')[2] : '') : x.protocol; } catch (e) { /* */ } h[k] = (h[k] || 0) + 1; }); return h; };
// broken text and boxes: raw keys, undefined, NaN, wider than the window
const scan = (p) => p.evaluate(() => {
  const out = [], vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const s = n.nodeValue.trim(), e = n.parentElement; if (!s || !e || /SCRIPT|STYLE|TEMPLATE|TEXTAREA/.test(e.tagName) || !vis(e)) continue;
    if (/\bundefined\b|\bNaN\b|\[object |\{\d\}|\bnull\b/.test(s) || /^[a-z]{2,6}\.[a-zA-Z.]{2,24}$/.test(s) && !/\.(com|net|org|js|json|txt)$/.test(s)) out.push('text "' + s.slice(0, 80) + '" in ' + e.tagName + '.' + e.className); }
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('wide ' + document.documentElement.scrollWidth + '>' + innerWidth);
  document.querySelectorAll('button,.view-tab,h2,h3,th,label').forEach((e) => { if (vis(e) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible' && e.clientWidth > 0) out.push('cut ' + e.tagName + '#' + e.id + '.' + String(e.className).slice(0, 30) + ' "' + (e.innerText || '').trim().slice(0, 40) + '" ' + e.scrollWidth + '>' + e.clientWidth); });
  return out.slice(0, 40);
});
async function metrics(p) { const s = p.cdp || (p.cdp = await p.context().newCDPSession(p)); await s.send('Performance.enable'); const m = {}; (await s.send('Performance.getMetrics')).metrics.forEach((x) => { m[x.name] = x.value; }); return { task: +m.TaskDuration.toFixed(2), script: +m.ScriptDuration.toFixed(2), layout: +m.LayoutDuration.toFixed(2), style: +m.RecalcStyleDuration.toFixed(2), heap: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners }; }
const gc = async (p) => { const s = p.cdp || (p.cdp = await p.context().newCDPSession(p)); await s.send('HeapProfiler.collectGarbage').catch(() => {}); };

if (part === 'perf') {
  for (const kind of ['pc', 'phone']) {
    const c = await ctx(kind), p = await c.newPage(), log = { reqs: [] }; p.log = log;
    const s = await c.newCDPSession(p); p.cdp = s; await s.send('Network.enable'); await s.send('Performance.enable');
    const bytes = {}, types = {}, urls = {}; let total = 0, count = 0;
    s.on('Network.responseReceived', (e) => { urls[e.requestId] = [e.response.url, e.type]; });
    s.on('Network.loadingFinished', (e) => { total += e.encodedDataLength; count++; const [u, t] = urls[e.requestId] || ['', '?']; types[t] = (types[t] || 0) + e.encodedDataLength; bytes[u] = (bytes[u] || 0) + e.encodedDataLength; });
    p.on('request', (r) => log.reqs.push([Date.now(), r.url()]));
    if (kind === 'phone') { await s.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 75e4 / 8 }); }
    const t0 = Date.now(); await p.goto(SITE, { waitUntil: 'load', timeout: 120000 });
    const atLoad = { ms: Date.now() - t0, requests: count, kb: Math.round(total / 1024) };
    await wait(15000);
    const nav = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0], f = performance.getEntriesByName('first-contentful-paint')[0]; return { fcp: Math.round(f && f.startTime), lcp: window.__lcp, dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), cls: +window.__cls.toFixed(3), long: window.__lt.slice(0, 40), longSum: window.__lt.reduce((a, x) => a + x[1], 0) }; });
    R[kind] = { atLoad, nav, at15s: { requests: count, kb: Math.round(total / 1024) }, types: Object.fromEntries(Object.entries(types).map(([k, v]) => [k, Math.round(v / 1024)])), top: Object.entries(bytes).sort((a, z) => z[1] - a[1]).slice(0, 18).map(([u, v]) => Math.round(v / 1024) + ' KB ' + u.slice(0, 110)), hosts: hosts(log.reqs) };
    await gc(p); const m0 = await metrics(p), n0 = log.reqs.length; await wait(180000); await gc(p); const m1 = await metrics(p);
    R[kind].idle3min = { cpu: +(m1.task - m0.task).toFixed(2), script: +(m1.script - m0.script).toFixed(2), layoutStyle: +(m1.layout + m1.style - m0.layout - m0.style).toFixed(2), heap: [m0.heap, m1.heap], nodes: [m0.nodes, m1.nodes], listeners: [m0.listeners, m1.listeners], requests: log.reqs.length - n0, hosts: hosts(log.reqs.slice(n0)), long: (await p.evaluate(() => window.__lt.filter((x) => x[0] > 20000))).slice(0, 20) };
    await shot(p, 'perf-' + kind);
    // second visit from the cache
    if (kind === 'pc') { const t = Date.now(); total = 0; count = 0; await p.goto(SITE + '?again', { waitUntil: 'load' }); R.again = { ms: Date.now() - t, kb: Math.round(total / 1024), requests: count }; }
    await c.close();
  }
}
if (part === 'langs') {
  for (const kind of ['pc', 'phone']) for (const lang of ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr']) {
    const c = await ctx(kind, { lang }), p = await open(c), key = kind + '-' + lang; R[key] = {};
    await wait(3500); await closeDialogs(p);
    for (const v of ['map', 'mkt', 'chain', 'util']) { await p.evaluate((x) => document.querySelector('[data-view="' + x + '"]').click(), v); await wait(1500); R[key][v] = await scan(p); }
    for (const t of ['dscan', 'opi', 'ap', 'gank', 'pvp', 'wh', 'pi', 'haul', 'act', 'field']) { await p.evaluate((x) => { const e = document.getElementById('utab-' + x); if (e) e.click(); }, t); await wait(900); R[key][t] = await scan(p); if (lang === 'de' || lang === 'ru') await shot(p, key + '-' + t); }
    R[key].errors = p.log.errors.slice(0, 12); R[key].bad = p.log.bad.slice(0, 12); await c.close();
  }
}
if (part === 'tools') {
  const { default: run } = await import('./tools.mjs'); await run({ ctx, open, shot, scan, metrics, gc, closeDialogs, wait, R, hosts });
}
if (part === 'analysis') {
  const { default: run } = await import('./analysis.mjs'); await run({ ctx, open, shot, scan, metrics, gc, closeDialogs, wait, R, hosts });
}
if (part === 'again') {
  const { default: run } = await import('./again.mjs'); await run({ ctx, open, shot, scan, metrics, gc, closeDialogs, wait, R, hosts });
}
fs.writeFileSync('out/result.json', JSON.stringify(R, null, 1));
console.log('RESULT_BEGIN'); console.log(JSON.stringify(R, null, 1)); console.log('RESULT_END');
await b.close();
