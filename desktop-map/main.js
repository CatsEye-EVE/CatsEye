// Cat's Eye for Windows: the map page, and Refresh rebuilds live data from ESI, EVE-Scout and EVE Ref killmails.
'use strict';
const { app, BrowserWindow, ipcMain, shell, Menu, net, session } = require('electron');
const fs = require('fs');
const path = require('path');
const { fileURLToPath } = require('url');
const { Worker } = require('worker_threads');
const { spawn } = require('child_process');
const { makeUpdater } = require('./updater');

const SMOKE = process.argv.includes('--smoke-test');
const WEB = path.join(__dirname, 'web');
// a file: URL inside web/ (the page may only navigate there), compared as a path: one folder can be spelled
// differently in URLs (percent escapes, drive letter case), and '..' is resolved before the check
function inWeb(u) {
  if (typeof u !== 'string' || !/^file:/i.test(u)) return false;
  let p;
  try { p = path.resolve(fileURLToPath(u.replace(/[?#].*$/, ''))); } catch (err) { return false; }
  const root = WEB + path.sep;
  return process.platform === 'win32' ? p.toLowerCase().startsWith(root.toLowerCase()) : p.startsWith(root);
}
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'notifications']);   // copy buttons, bookmark alerts; everything else is denied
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
      net.fetch(url, { headers: hdrs, signal: ctl.signal }).then(async (r) => ({ status: r.status, retryAfter: r.headers.get('retry-after'), body: r.ok ? await r.arrayBuffer() : null })),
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
          (r) => w.postMessage({ type: 'fetched', id: m.id, status: r.status, retryAfter: r.retryAfter, body: r.body }, r.body ? [r.body] : []),
          (e) => w.postMessage({ type: 'fetched', id: m.id, error: `${m.url.replace(/^https:\/\//, '')}: ${(e && e.message) || e}` }));
      } else if (m.type === 'done') { resolve(m.result); w.terminate(); }
      else if (m.type === 'error') { reject(new Error(m.message)); w.terminate(); }
    });
    w.on('error', reject);
    w.on('exit', (code) => { if (code !== 0) reject(new Error(`killmail worker stopped (${code})`)); });
  });
}

// ESI and EVE-Scout first (seconds), then killmails (minutes on the first run, seconds after).
async function refresh(days, skip) {
  send({ type: 'progress', stage: 'esi' });
  let live = await Live.buildLive(map(), cachedLive() || bundledLive(), { headers: headers(), fetch: netFetch, revalidate: true, skip });
  saveLive(live);
  send({ type: 'live', live });
  let kmErr = null;
  try {
    const killers = await runKillers(days);
    send({ type: 'progress', stage: 'esi' });
    live = await Live.buildLive(map(), live, { headers: headers(), fetch: netFetch, revalidate: true, killers, skip });
    saveLive(live);
  } catch (e) {
    kmErr = String((e && e.message) || e);
  }
  return { live, kmErr };
}

// IPC only from the main frame of our own window showing our own page
function fromPage(e) {
  const f = e.senderFrame;
  return !!(win && e.sender === win.webContents && f && !f.parent && inWeb(f.url));
}
ipcMain.handle('live:get', (e) => (fromPage(e) ? cachedLive() : null));
ipcMain.handle('live:refresh', (e, skip) => {
  if (!fromPage(e)) throw new Error('refused');
  const s = skip && typeof skip === 'object' ? { fw: skip.fw === true, scout: skip.scout === true, coal: skip.coal === true } : {};
  if (!running) running = refresh(KILL_DAYS, s).finally(() => { running = null; });
  return running;
});

// updates (updater.js): the page asks, this process picks the Release file, downloads it and checks its SHA256
let updater = null, installing = null;
function getUpdater() {
  return updater || (updater = makeUpdater({
    fetch: netFetch, headers: headers(), version: app.getVersion(), platform: process.platform, arch: process.arch,
    packaged: app.isPackaged, env: process.env, downloads: app.getPath('downloads'), fs, spawn,
    openPath: (p) => shell.openPath(p), showItem: (p) => shell.showItemInFolder(p), quit: () => app.quit()
  }));
}
const updError = (e) => ({ error: (e && e.code) || 'net' });
ipcMain.handle('update:check', (e) => {
  if (!fromPage(e)) throw new Error('refused');
  return getUpdater().check().catch(updError);
});
ipcMain.handle('update:install', (e) => {
  if (!fromPage(e)) throw new Error('refused');
  if (!installing) {
    installing = getUpdater().install((p) => send(Object.assign({ type: 'update' }, p)))
      .catch(updError).finally(() => { installing = null; });
  }
  return installing;
});

// bookmark alerts: flash the taskbar button, or bring the window forward when an alert is clicked
ipcMain.on('page:window', (e, what) => {
  if (!fromPage(e) || !win) return;
  if (what === 'flash' && !win.isFocused()) win.flashFrame(true);
  if (what === 'focus') { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
});

// optional EVE login (app/sso.js): the login page in its own window with an in-memory session; the redirect to
// the callback address is caught here and its URL handed back, so no page of ours runs outside web/
const SSO_AUTH = 'https://login.eveonline.com/v2/oauth/authorize?';
const SSO_CALLBACK = 'https://catseye-eve.github.io/CatsEye/';
const ssoContents = new Set();
let ssoWin = null, ssoLocked = false;
// fresh: forget the EVE sign-in first, so the login page asks for an account again (the wrong character came back last
// time, and CCP's page cannot be told which one to pick)
ipcMain.handle('sso:login', async (e, url, fresh) => {
  if (!fromPage(e) || typeof url !== 'string' || !url.startsWith(SSO_AUTH)) throw new Error('refused');
  if (ssoWin && !ssoWin.isDestroyed()) ssoWin.close();
  const ses = session.fromPartition('sso');
  if (!ssoLocked) { lockDown(ses); ssoLocked = true; }
  if (fresh === true) { try { await ses.clearStorageData(); } catch (err) { /* a login page with the old sign-in */ } }
  return new Promise((resolve) => {
    let done = false;
    const w = ssoWin = new BrowserWindow({
      parent: win, width: 520, height: 780, autoHideMenuBar: true, backgroundColor: '#ffffff', icon: path.join(__dirname, 'build', 'icon.png'),
      webPreferences: { session: ses, contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, spellcheck: false }
    });
    const id = w.webContents.id;
    ssoContents.add(id);
    const catchBack = (ev, to) => {
      if (to.startsWith(SSO_CALLBACK)) { ev.preventDefault(); if (!done) { done = true; resolve(to); } w.close(); }
      else if (!to.startsWith('https://')) ev.preventDefault();
    };
    w.webContents.on('will-redirect', catchBack);
    w.webContents.on('will-navigate', catchBack);
    w.on('closed', () => { ssoContents.delete(id); if (ssoWin === w) ssoWin = null; if (!done) { done = true; resolve(null); } });
    w.loadURL(url);
  });
});

// https pages and mailto links go to the system browser / mail app; nothing else leaves the app
function openOutside(url) {
  let u;
  try { u = new URL(url); } catch (err) { return; }
  if (u.protocol === 'https:' || (u.protocol === 'mailto:' && /^mailto:[^\s"'<>]+$/.test(url))) shell.openExternal(u.href);
}

function lockDown(ses) {
  ses.setPermissionRequestHandler((wc, permission, done) => done(ALLOWED_PERMISSIONS.has(permission)));
  ses.setPermissionCheckHandler((wc, permission) => ALLOWED_PERMISSIONS.has(permission));
  ses.on('will-download', (e) => e.preventDefault());
}

app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (e) => e.preventDefault());
  wc.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => {
    if (inWeb(url) || ssoContents.has(wc.id)) return;   // the login window checks its own
    e.preventDefault();
    if (url.startsWith('mailto:')) openOutside(url);
  });
  wc.on('will-redirect', (e, url) => { if (!inWeb(url) && !ssoContents.has(wc.id)) e.preventDefault(); });
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 960, minHeight: 600, show: false,
    backgroundColor: '#05070a', autoHideMenuBar: true, icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false,
      webSecurity: true, allowRunningInsecureContent: false, webviewTag: false, spellcheck: false
    }
  });
  win.once('ready-to-show', () => { if (!SMOKE) win.show(); });
  win.on('focus', () => win.flashFrame(false));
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

if (process.platform === 'win32') app.setAppUserModelId('site.wormholecats.catseye');   // Windows notifications name the app

app.whenReady().then(() => {
  // macOS keeps copy, paste and quit shortcuts in the application menu; elsewhere the window has none
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  lockDown(session.defaultSession);
  createWindow();
});
app.on('window-all-closed', () => app.quit());
