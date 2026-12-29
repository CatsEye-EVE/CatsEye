// Starts a packaged Cat's Eye, reads the credential bridge over DevTools, optionally saves a made-up login, closes the window.
import { spawn, execSync } from 'node:child_process';
const [app, label, save, opt] = process.argv.slice(2);
const sh = (c) => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch (e) { return 'ERR ' + String(e.stderr || e.message).trim().slice(0, 300); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
const p = spawn(app + '/Contents/MacOS/CatsEye', ['--remote-debugging-port=9333', '--host-resolver-rules=MAP login.eveonline.com 127.0.0.1:9'], { stdio: ['ignore', 'pipe', 'pipe'] });
let err = ''; p.stderr.on('data', (d) => { err += d; }); let gone = false; p.on('exit', (c) => { gone = true; console.log(`[${label}] exit ${c} at ${at()}`); });
let ws = null, n = 0; const wait = new Map();
for (let i = 0; i < 120 && !ws; i++) {
  try {
    const l = await (await fetch('http://127.0.0.1:9333/json')).json(), t = l.find((x) => /map\.html/.test(x.url));
    if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); }
  } catch (e) { ws = null; }
  if (!ws) await sleep(250);
}
if (!ws) { console.log(`[${label}] no page`, err.slice(-1500)); p.kill('SIGKILL'); process.exit(0); }
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d.result); wait.delete(d.id); } };
const ev = (expression) => Promise.race([new Promise((r) => { const id = ++n; wait.set(id, r); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); }), sleep(30000).then(() => ({ result: { value: 'no answer in 30 s' } }))]).then((r) => r && r.result && r.result.value);
const look = `(()=>{const c=wcDesktop.credentials;return JSON.stringify({s:c.status(),sso:(JSON.parse(c.getItem('wcmap:sso')||'{}').chars||[]).map(x=>x.name),v:window.WC_VERSION})})()`;
console.log(`[${label}] page at ${at()}: ${await ev(look)}`);
await ev(`wcDesktop.getLive().then(()=>1)`);
console.log(`[${label}] store answered at ${at()}: ${await ev(look)}`);
await sleep(3000);
console.log(`[${label}] SecurityAgent: ${sh('pgrep -lf SecurityAgent') || 'none'}`);
sh(`mkdir -p shots; screencapture -x shots/${label}.png`);
if (opt === 'cancel') { console.log(`[${label}] kill agent: ${sh('sudo pkill -f SecurityAgent')}`); await sleep(3000); console.log(`[${label}] after cancel: ${await ev(look)}`); }
if (save) {
  const v = JSON.stringify({ cur: 90000000 + save.charCodeAt(5), chars: [{ id: 90000000 + save.charCodeAt(5), name: save, rt: 'made-up-' + save, scp: ['publicData'] }], extra: [] });
  const s = Date.now();
  console.log(`[${label}] saved ${save}: ${await ev(`(wcDesktop.credentials.setItem('wcmap:sso',${JSON.stringify(v)}),wcDesktop.credentials.flushed().then(x=>JSON.stringify(x)))`)} in ${Date.now() - s} ms`);
}
if (opt === 'allow') {
  await sleep(6000);
  console.log(`[${label}] answer: ${sh('osascript .github/diag/answer.applescript')}`);
  await sleep(3000); console.log(`[${label}] after the answer: ${await ev(look)}`);
}
await sleep(500);
ev('window.close()').catch(() => {});
for (let i = 0; i < 60 && !gone; i++) await sleep(250);
if (!gone) { console.log(`[${label}] still running 15 s after the window closed`); p.kill('SIGKILL'); await sleep(500); }
console.log(`[${label}] files: ${sh('ls -la ~/Library/Application\\ Support/CatsEye/private-v1 | tail -n +4').replace(/\n/g, ' | ')}`);
const k = err.split('\n').filter((x) => /keychain|crypt|OSStatus|-25|-128/i.test(x)).slice(0, 5).join('\n'); if (k) console.log(`[${label}] log: ${k}`);
process.exit(0);
