// Temporary: a look at the live site after the release. Never merge.
'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawn } = require('node:child_process');
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), URL0 = 'https://catseye-eve.github.io/CatsEye/';
(async () => {
  for (const [name, w, h, scale] of [['pc-live', 1280, 800, 1], ['ph-live', 390, 844, 2]]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'live-'));
    const kid = spawn('/usr/bin/google-chrome', ['--headless', '--no-first-run', '--hide-scrollbars', '--user-data-dir=' + dir, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
    const pf = path.join(dir, 'DevToolsActivePort'); for (let i = 0; i < 100 && !fs.existsSync(pf); i++) await nap(100); await nap(300);
    const port = fs.readFileSync(pf, 'utf8').split('\n')[0], tab = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find((x) => x.type === 'page');
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); let n = 0; const wait = {}, errs = [], files = [];
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (wait[m.id]) wait[m.id](m.result || m.error);
      if (m.method === 'Runtime.exceptionThrown') errs.push((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text);
      if (m.method === 'Log.entryAdded' && /Content Security/.test(m.params.entry.text)) errs.push(m.params.entry.text);
      if (m.method === 'Network.responseReceived' && /sync(win)?\.js|catseye-sync/.test(m.params.response.url)) files.push(m.params.response.status + ' ' + m.params.response.url); };
    const cdp = (method, params) => new Promise((r) => { wait[++n] = r; ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
    const js = async (x) => { const r = await cdp('Runtime.evaluate', { expression: '(async () => {' + x + '})()', awaitPromise: true, returnByValue: true }); return r.exceptionDetails ? 'THREW ' + JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description) : r.result && r.result.value; };
    for (const d of ['Runtime', 'Log', 'Network', 'Page']) await cdp(d + '.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await cdp('Page.navigate', { url: URL0 }); await nap(8000);
    console.log(name, 'version', await js("return document.body.innerText.match(/v\\d+\\.\\d+\\.\\d+/)+' sync loaded for a new visitor: '+!!window.WCSync+' notice: '+(document.body.innerText.match(/[^\\n]*5\\.9\\.0[^\\n]*/g)||[]).join(' | ')"));
    console.log(name, 'store', await js("const S='https://catseye-sync.evecatseye.workers.dev/', a=await (await fetch(S+'status')).text(), r=await fetch(S+'peek',{method:'POST',headers:{Authorization:'Bearer x.y.z','Content-Type':'application/json'},body:'{}'}); return a+' | peek '+r.status+' '+await r.text()"));
    // a device the store does not know: the button shows, the real files load, the store says no
    await js("localStorage.setItem('wcmap:lang','\"ko\"'); localStorage.setItem('wcmap:sync',JSON.stringify({v:1,dev:'0'.repeat(32),key:'0'.repeat(64),code:'000000000000',k:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',salt:'AAAA',rev:0,at:Date.now(),off:0,chars:[],devices:1}))");
    await cdp('Page.navigate', { url: URL0 }); await nap(2500);
    console.log(name, 'button', await js("document.querySelector('#ssoBtn').click(); const b=document.querySelector('[data-sso=\"sync\"]'); if(!b) return 'none'; const x=b.innerText; b.click(); return x.replace(/\\n/g,' ')"));
    await nap(6000);
    console.log(name, 'window', await js("const w=document.querySelector('.sy-win'); return w?w.innerText.replace(/\\n+/g,' / ').slice(0,300):'none'"), 'kept:', await js("return localStorage.getItem('wcmap:sync')"));
    const png = (await cdp('Page.captureScreenshot', { format: 'png' })).data;
    console.log(name, 'files', JSON.stringify([...new Set(files)])); console.log(name, 'errors', JSON.stringify(errs.slice(0, 5)));
    for (let turn = 0; turn < 2; turn++) for (let i = 0; i * 3000 < png.length; i++) { console.log('SHOT' + name + ' ' + i + ' ' + png.slice(i * 3000, i * 3000 + 3000) + ' END'); if (i % 4 === 0) await nap(25); }
    ws.close(); kid.kill();
  }
  process.exit(0);
})().catch((e) => { console.log('JOBFAIL ' + e.stack); process.exit(1); });
