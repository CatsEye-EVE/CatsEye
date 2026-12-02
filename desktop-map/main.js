// Cat's Eye for Windows: the map page, and Refresh rebuilds live data from ESI, EVE-Scout and EVE Ref killmails.
'use strict';
const { app, BrowserWindow, ipcMain, shell, Menu, net } = require('electron');
const fs = require('fs');
const path = require('path');
const { Worker } = require('worker_threads');

const SMOKE = process.argv.includes('--smoke-test');
const WEB = path.join(__dirname, 'web');
const KILL_DAYS = 90;
const Live = require(path.join(WEB, 'app', 'live.js'));

let win = null;
let running = null;
let mapData = null;

function readScriptData(file, name) {
  const holder = {};
  new Function('window', fs.readFileSync(file, 'utf8'))(holder);
  return holder[name];
}
function map() { return mapData || (mapData = readScriptData(path.join(WEB, 'data', 'map.js'), 'WC_MAP')); }
function bundledLive() { return readScriptData(path.join(WEB, 'data', 'map_live.js'), 'WC_LIVE'); }
function livePath() { return path.join(app.getPath('userData'), 'live.json'); }
function cachedLive() { try { return JSON.parse(fs.readFileSync(livePath(), 'utf8')); } catch (e) { return null; } }
function saveLive(live) {
  fs.mkdirSync(path.dirname(livePath()), { recursive: true });
  fs.writeFileSync(livePath() + '.tmp', JSON.stringify(live));
  fs.renameSync(livePath() + '.tmp', livePath());
}
function headers() { return { 'User-Agent': `CatsEye/${app.getVersion()}` }; }
// Chromium's network stack: Windows proxy settings and certificate store, as in a browser.
const netFetch = (url, init) => net.fetch(url, init);
const ARCHIVE_TIMEOUT_MS = 180000;
async function download(url, hdrs) {
  const ctl = new AbortController();
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => { ctl.abort(); reject(new Error('timeout')); }, ARCHIVE_TIMEOUT_MS); });
  try {
    return await Promise.race([
      net.fetch(url, { headers: hdrs, signal: ctl.signal }).then(async (r) => ({ status: r.status, body: r.ok ? await r.arrayBuffer() : null })),
      late
    ]);
  } finally {
    clearTimeout(timer);
  }
}
function send(ev) { if (win && !win.isDestroyed()) win.webContents.send('live:event', ev); }

function systemInfo() {
  const m = map();
  const out = {};
  for (const s of m.s) { const c = m.c[s[9]]; out[s[0]] = [c[0], m.r[c[3]][0]]; }
  return out;
}

function runKillers(days) {
  return new Promise((resolve, reject) => {
    const w = new Worker(path.join(__dirname, 'killers-worker.js'), {
      workerData: { dir: path.join(app.getPath('userData'), 'killmails'), days, systems: systemInfo(), lancers: map().lt || [], bzip2: path.join(WEB, 'app', 'bzip2.js'), headers: headers(), viaMain: true },
      resourceLimits: { maxOldGenerationSizeMb: 4096 }
    });
    w.on('message', (m) => {
      if (m.type === 'progress') send({ type: 'progress', stage: 'km', done: m.done, total: m.total });
      else if (m.type === 'fetch') {
        download(m.url, m.headers).then(
          (r) => w.postMessage({ type: 'fetched', id: m.id, status: r.status, body: r.body }, r.body ? [r.body] : []),
          (e) => w.postMessage({ type: 'fetched', id: m.id, error: `${m.url.replace(/^https:\/\//, '')}: ${(e && e.message) || e}` }));
      } else if (m.type === 'done') { resolve(m.result); w.terminate(); }
      else if (m.type === 'error') { reject(new Error(m.message)); w.terminate(); }
    });
    w.on('error', reject);
    w.on('exit', (code) => { if (code !== 0) reject(new Error(`killmail worker stopped (${code})`)); });
  });
}

// ESI and EVE-Scout first (seconds), then killmails (minutes on the first run, seconds after).
async function refresh(days) {
  send({ type: 'progress', stage: 'esi' });
  let live = await Live.buildLive(map(), cachedLive() || bundledLive(), { headers: headers(), fetch: netFetch, revalidate: true });
  saveLive(live);
  send({ type: 'live', live });
  let kmErr = null;
  try {
    const killers = await runKillers(days);
    send({ type: 'progress', stage: 'esi' });
    live = await Live.buildLive(map(), live, { headers: headers(), fetch: netFetch, revalidate: true, killers });
    saveLive(live);
  } catch (e) {
    kmErr = String((e && e.message) || e);
  }
  return { live, kmErr };
}

ipcMain.handle('live:get', () => cachedLive());
ipcMain.handle('live:refresh', () => {
  if (!running) running = refresh(KILL_DAYS).finally(() => { running = null; });
  return running;
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 960, minHeight: 600, show: false,
    backgroundColor: '#05070a', autoHideMenuBar: true, icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https:\/\/|mailto:)/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith('file://')) return;
    e.preventDefault();
    if (/^mailto:[^\s"'<>]+$/.test(url)) shell.openExternal(url);
  });
  win.once('ready-to-show', () => { if (!SMOKE) win.show(); });
  win.loadFile(path.join(WEB, 'map.html'));
}

if (SMOKE) {
  // CI check: the page starts, a refresh with 2 days of killmails works, then exit 0.
  const fail = (msg) => { console.error('SMOKE FAIL: ' + msg); app.exit(1); };
  const timer = setTimeout(() => fail('timeout'), 240000);
  ipcMain.once('page:ready', async () => {
    try {
      const shown = await win.webContents.executeJavaScript("document.getElementById('brandSub').textContent");
      if (!shown) return fail('page did not render');
      const r = await refresh(2);
      const sov = Object.keys(r.live.sov).length;
      console.log(`SMOKE OK: sov ${sov}, alliances ${r.live.a.length}, wormholes ${r.live.wh.list.length}, killmails ${JSON.stringify(r.live.kills)}`);
      if (sov < 1000) return fail('too few sovereignty entries');
      if (r.kmErr) return fail('killmails: ' + r.kmErr);
      clearTimeout(timer);
      app.exit(0);
    } catch (e) {
      fail(String((e && e.stack) || e));
    }
  });
} else {
  ipcMain.on('page:ready', () => {});
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
});
app.on('window-all-closed', () => app.quit());
