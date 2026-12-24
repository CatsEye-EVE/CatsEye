// Temporary: pictures. Never merge.
'use strict';
const test = require('node:test');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { open } = require('./looks-page');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));
function before() {
  const p = new URLSearchParams(location.search), th = p.get('th'), free = ['graphite', 'classic', 'light'].includes(th), day = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  localStorage.setItem('wcmap:lang', JSON.stringify(p.get('l') || 'ko'));
  localStorage.setItem('wcmap:theme', JSON.stringify({ t: free ? th : 'graphite', m: free ? '' : th, cvd: p.get('cvd') === '1' }));
  localStorage.setItem('wcmap:lookPass', JSON.stringify({ l: 2, d: day }));
  if (p.get('off')) localStorage.setItem('wcmap:promoOff', 'true');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = (s) => document.querySelector(s);
  addEventListener('load', () => setTimeout(async () => {
    try {
      const v = p.get('v'); window.looks.rows(p.get('tier') || 'Obsidian'); await wait(1200);
      const nx = q('.notice-x'); if (nx && nx.getClientRects().length) nx.click();
      if (v === 'look') { q('#look').click(); await wait(200); q('.look-mem').scrollIntoView({ block: 'center' }); }
      if (v === 'room') await window.looks.room();
      if (v === 'tiers') { q("[data-view=util]").click(); await wait(300); WCUtil.tiers(); await wait(3000); const e = [...document.querySelectorAll('.opi-tt-g')].slice(-3)[0]; if (e) e.scrollIntoView({ block: 'center' }); }
      if (v === 'market') { q('[data-view="mkt"]').click(); await wait(1500); }
      if (v === 'chain') { q('[data-view="chain"]').click(); await wait(1500); }
      if (v === 'util') { q('[data-view="util"]').click(); await wait(1500); }
    } catch (e) { document.title = e.message; document.body.insertAdjacentHTML('beforeend', '<pre style="position:fixed;left:0;top:0;z-index:999;background:#fff;color:#000">' + e.message + '</pre>'); }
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
  const list = [];
  for (const th of ['graphite', 'ruby', 'nebula', 'obsidian']) { list.push(['pc-' + th, 1360, 'th=' + th, 1.25], ['ph-' + th, 390, 'th=' + th, 2]); }
  for (const th of ['ruby', 'nebula', 'obsidian']) for (const v of ['market', 'chain', 'util']) list.push([v + '-' + th, 1360, 'th=' + th + '&v=' + v, 1]);
  list.push(['room', 1360, 'th=obsidian&v=room&off=1', 1.5], ['look', 1360, 'th=ruby&v=look&off=1', 1.5], ['tiers', 1360, 'th=nebula&v=tiers&off=1', 1], ['cvd', 1360, 'th=nebula&cvd=1', 1], ['lookph', 390, 'th=nebula&v=look', 2], ['rubylook', 1360, 'th=graphite&v=look&tier=Ruby&l=en', 1]);
  while (list.length) for (const j of await Promise.allSettled(list.splice(0, 4).map((x) => run(...x)))) {
    if (j.status !== 'fulfilled') { console.log('JOBFAIL ' + String(j.reason).slice(0, 300)); continue; }
    const [n, v] = j.value;
    for (let i = 0; i * 3000 < v.length; i++) { console.log('SHOT' + n + ' ' + i + ' ' + v.slice(i * 3000, i * 3000 + 3000) + ' END'); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 4)); }
  }
});
