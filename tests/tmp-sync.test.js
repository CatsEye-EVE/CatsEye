// Temporary: pictures. Never merge.
'use strict';
const test = require('node:test');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { open } = require('./sync-page');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));
const mark = (n, c) => ({ c: c || '#ff0000', n, t: 5, d: 0 });
function before() {
  const D = window.dev, stop = /v%3D(\w+)/.exec(document.cookie)[1], light = /light/.test(document.cookie), me = /d=(\w+)/.exec(document.cookie)[1], q = (s) => document.querySelector(s), mark = (n, c) => ({ c, n, t: 5, d: 0 });
  let at = +sessionStorage.getItem('at') || 0; const step = (n) => sessionStorage.setItem('at', n);
  if (!at) { D.keep('lang', 'ko'); D.keep('theme', { t: light ? 'light' : 'graphite' }); if (stop === 'both') { D.keep('bm', { items: { 30002659: mark('데이트렉', '#5fca86') }, avoid: [], area: [] }); D.keep('jdc', 3); D.keep('nearRange', 10); } }
  addEventListener('load', () => setTimeout(async () => {
    try {
      await D.until(() => window.WCSSO && q('#ssoBtn') && !q('#ssoBox').hidden, 'page');
      const menu = async () => { if (q('#ssoPop').hidden) q('#ssoBtn').click(); await D.until(() => q('[data-sso="sync"]'), 'btn'); };
      if (at === 0) { step(1); await D.get('next?d=' + me + '&id=90000001'); q('#ssoBtn').click(); q('[data-sso="login"]').click(); return; }
      await D.until(() => WCSSO.current(), 'login');
      if (stop === 'menu0') { await menu(); return; }
      await menu(); q('[data-sso="sync"]').click(); await D.until(() => q('.sy-win'), 'win');
      if (stop === 'start') { document.activeElement.blur(); return; }
      q('[data-sy="goAs"]').click();
      if (stop === 'new') { await D.until(() => q('[data-sy="new"]'), 'new'); q('[data-sy="new"]').click(); await D.until(() => q('.sy-code code'), 'code'); document.activeElement.blur(); return; }
      await D.until(() => q('#syCode'), 'box'); if (stop === 'enter') { q('#syCode').value = (await D.get('hear?k=code')).replace(/(.{4})(?=.)/g, '$1-').slice(0, 9); return; }
      q('#syCode').value = await D.get('hear?k=code'); q('.sy-win [type=submit]').click();
      if (stop === 'both') { await D.until(() => q('[data-sy="both"]'), 'both'); document.activeElement.blur(); return; }
      await D.until(() => q('.sy-chars') && !/#9/.test(q('.sy-chars').innerText), 'on'); await D.nap(300);
      if (stop === 'tiers') { q('[data-sy="close"]').click(); await menu(); q('#ssoPop .mbr').click(); await D.until(() => q('.opi-tt'), 'table'); await D.nap(400); q('#opiTiers').scrollIntoView(); }
      if (stop === 'set') { q('[data-sy="close"]').click(); q('#look').click(); await D.until(() => q('#lookPromo'), 'promo'); }
      if (stop === 'tier') { await D.get('world?on=0'); await WCSync.run(true); }
      if (stop === 'menu') { q('[data-sy="close"]').click(); await menu(); return; }
      if (stop === 'map') { q('[data-sy="close"]').click(); }
      document.activeElement.blur();
    } catch (e) { document.body.insertAdjacentHTML('beforeend', '<pre style="position:fixed;left:0;top:0;z-index:999;background:#fff;color:#000">' + e.message + '</pre>'); }
  }, 300));
}
test('pictures', { skip: !chrome, timeout: 500000 }, async (t) => {
  const run = async ([name, w, h, qs, prep, scale]) => {
    const site = await open(before); t.after(() => site.close());
    if (prep) await site.other({ bm: { items: { 30000142: mark('지타'), 30002187: mark('집결지', '#4fb8d4') }, avoid: [30000144], area: [] }, follows: [{ id: 95000001, kind: 'character', name: 'Foe Sample', c: '#5fca86' }], jdc: 5 }, [90000002]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-')), nap = (ms) => new Promise((r) => setTimeout(r, ms));
    const kid = require('node:child_process').spawn(chrome, ['--headless', '--no-first-run', '--hide-scrollbars', '--user-data-dir=' + dir, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' }); t.after(() => kid.kill());
    const pf = path.join(dir, 'DevToolsActivePort'); for (let i = 0; i < 100 && !fs.existsSync(pf); i++) await nap(100); await nap(200);
    const port = fs.readFileSync(pf, 'utf8').split('\n')[0], tab = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find((x) => x.type === 'page');
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); let n = 0; const wait = {};
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (wait[m.id]) wait[m.id](m.result || m.error); };
    const cdp = (method, params) => new Promise((r) => { wait[++n] = r; ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await cdp('Page.navigate', { url: site.url + '/device?d=x&w=' + w + '&h=' + h + '&' + qs }); await nap(9000);
    const png = (await cdp('Page.captureScreenshot', { format: 'png' })).data; ws.close(); kid.kill();
    fs.writeFileSync(path.join(dir, 'x.png'), Buffer.from(png, 'base64'));
    return [name, fs.readFileSync(path.join(dir, 'x.png')).toString('base64')];
  };
  const list = [['pc-tiers', 1280, 1500, 'v=tiers', 1, 1], ['ph-tiers', 390, 2400, 'v=tiers', 1, 2], ['pc-on', 1280, 800, 'v=on', 1, 1], ['ph-on', 390, 844, 'v=on', 1, 2], ['pc-set', 1280, 900, 'v=set', 1, 1]];
  while (list.length) for (const j of await Promise.allSettled(list.splice(0, 1).map(run))) {
    if (j.status !== 'fulfilled') { console.log('JOBFAIL ' + String(j.reason).slice(0, 300)); continue; }
    const [n, v] = j.value;
for (let turn = 0; turn < 2; turn++) for (let i = 0; i * 3000 < v.length; i++) { console.log('SHOT' + n + ' ' + i + ' ' + v.slice(i * 3000, i * 3000 + 3000) + ' END'); if (i % 4 === 0) await new Promise((r) => setTimeout(r, 25)); }
  }
});
