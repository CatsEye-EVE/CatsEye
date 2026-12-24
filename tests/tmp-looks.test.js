// Temporary: pictures. Never merge.
'use strict';
const test = require('node:test');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { open } = require('./member-page');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));
function before() {
  const p = new URLSearchParams(location.search), out = p.get('out');
  localStorage.setItem('wcmap:lang', JSON.stringify(p.get('l') || 'ko'));
  localStorage.setItem('wcmap:theme', JSON.stringify({ t: p.get('th') || 'graphite' }));
  if (out) localStorage.removeItem('wcmap:sso');
  if (p.get('off')) localStorage.setItem('wcmap:promoOff', 'true');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = (s) => document.querySelector(s);
  // the owner's own portrait, for his eyes
  new MutationObserver(() => document.querySelectorAll('img[src*="/90000001/"]').forEach((x) => { x.src = x.src.replace('90000001', '2115848793'); })).observe(document, { childList: true, subtree: true });
  addEventListener('load', () => setTimeout(async () => {
    try {
      const v = p.get('v'); if (p.get('tier')) window.looks.rows(p.get('tier')); await wait(1200);
      const nx = q('.notice-x'); if (nx && nx.getClientRects().length) nx.click();
      if (v === 'look') { q('#look').click(); await wait(200); q('#lookPromo').scrollIntoView({ block: 'center' }); }
      if (v === 'tiers' || v === 'film') { q('[data-view=util]').click(); await wait(300); WCUtil.tiers(); await wait(3000); const e = q('#opiTiers'); if (e) e.scrollIntoView({ block: 'start' }); }
      if (v === 'film') {
        const t = q('.opi-tt').cloneNode(true), rows = [...t.tBodies[0].rows]; rows.slice(3).forEach((r) => r.remove());
        const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:var(--bg);display:grid;grid-template-columns:repeat(3,440px);gap:0;align-content:start';
        for (let i = 0; i < 12; i++) { const d = document.createElement('div'); d.style.cssText = 'width:440px;height:205px;padding:6px 14px;box-sizing:border-box;overflow:hidden;background:var(--bg)'; const c = t.cloneNode(true); d.append(c); c.querySelectorAll('.tier-ring').forEach((r) => r.style.setProperty('--at', '-' + (i * 3500 / 12) + 'ms')); box.append(d); }
        const st = document.createElement('style'); st.textContent = '.opi-tt .tier-ring::before{animation-play-state:paused!important}'; document.body.append(st, box);
      }
    } catch (e) { document.body.insertAdjacentHTML('beforeend', '<pre style="position:fixed;left:0;top:0;z-index:999;background:#fff;color:#000">' + e.message + '</pre>'); }
  }, 500));
}
test('pictures', { skip: !chrome, timeout: 500000 }, async (t) => {
  const pages = {};
  for (const w of [1360, 390]) pages['w' + w] = { type: 'text/html', body: '<!doctype html><body style="margin:0"><script>document.write(\'<iframe style="border:0;display:block" width="' + w + '" height="844" src="/map.html\' + location.search + \'"></iframe>\')</script>' };
  const server = await open(before, pages); t.after(() => server.close());
  const run = async (name, w, qs, scale) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'looks-')), f = path.join(dir, 'x.jpeg');
    await exec(chrome, ['--headless', '--no-first-run', '--hide-scrollbars', '--user-data-dir=' + dir, '--window-size=' + Math.max(w, 500) + ',844', '--force-device-scale-factor=' + scale, '--virtual-time-budget=16000', '--screenshot=' + path.join(dir, 'x.png'), 'http://127.0.0.1:' + server.address().port + '/w' + w + '?' + qs], { timeout: 100000, maxBuffer: 2e7 });
    return [name, fs.readFileSync(path.join(dir, 'x.png')).toString('base64')];
  };
  const list = [['tab', 1360, 'v=tiers', 1.5], ['tabph', 390, 'v=tiers', 2], ['tabob', 1360, 'v=tiers&tier=Obsidian', 1], ['ph-en', 390, 'v=tiers&l=en', 1], ['ph-ru', 390, 'v=tiers&l=ru', 1], ['ph-ja', 390, 'v=tiers&l=ja', 1], ['ph-de', 390, 'v=tiers&l=de', 1], ['ph-es', 390, 'v=tiers&l=es', 1], ['ph-fr', 390, 'v=tiers&l=fr', 1], ['pc-de', 1360, 'v=tiers&l=de', 1], ['light', 1360, 'v=tiers&th=light', 1]];
  while (list.length) for (const j of await Promise.allSettled(list.splice(0, 4).map((x) => run(...x)))) {
    if (j.status !== 'fulfilled') { console.log('JOBFAIL ' + String(j.reason).slice(0, 300)); continue; }
    const [n, v] = j.value;
    for (let i = 0; i * 3000 < v.length; i++) { console.log('SHOT' + n + ' ' + i + ' ' + v.slice(i * 3000, i * 3000 + 3000) + ' END'); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 4)); }
  }
});
