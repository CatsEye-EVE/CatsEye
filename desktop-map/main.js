// Cat's Eye for Windows: the map page, and Refresh rebuilds live data from ESI, EVE-Scout and EVE Ref killmails.
'use strict';
const { app, BrowserWindow, ipcMain, shell, Menu, net, screen, session, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');
const { fileURLToPath } = require('url');
const { Worker } = require('worker_threads');
const { spawn } = require('child_process');
const { makeUpdater, PUBKEY } = require('./updater');
const Pack = require('./pack');
const SHELL = require('./shell.json');   // api: which web packs this shell can run (pack.js)

const SMOKE = process.argv.includes('--smoke-test');
const START = process.argv.includes('--start-test');   // CI: the page starts (from a pack when one is installed), then exit
const EXPECT_WEB = (process.argv.find((a) => a.startsWith('--expect-web=')) || '').slice(13);   // with it: 'pack' or 'built-in'
const BUILTIN = path.join(__dirname, 'web');
const BUILTIN_VERSION = app.getVersion();
// Web packs (pack.js): a packaged app takes those signed with the release key. Run from source it takes none,
// unless CATSEYE_PACK_TEST_KEY names a test key (tests and local checks); a packaged app ignores that variable.
const PACK_PUB = app.isPackaged ? PUBKEY : (process.env.CATSEYE_PACK_TEST_KEY || '');
const PACKS = path.join(app.getPath('userData'), 'pack');
const packOpts = () => ({ dir: PACKS, fs, pub: PACK_PUB, api: SHELL.api, builtin: BUILTIN_VERSION });
// the page in use: the built-in web/ or an installed pack's web/ folder, and its version
let WEB = BUILTIN, webVersion = BUILTIN_VERSION, webPack = null, Live = null;
// a file: URL inside the page's folder (the page may only navigate there), compared as a path: one folder can be
// spelled differently in URLs (percent escapes, drive letter case), and '..' is resolved before the check
function inWeb(u) {
  if (typeof u !== 'string' || !/^file:/i.test(u)) return false;
  let p;
  try { p = path.resolve(fileURLToPath(u.replace(/[?#].*$/, ''))); } catch (err) { return false; }
  const root = WEB + path.sep;
  return process.platform === 'win32' ? p.toLowerCase().startsWith(root.toLowerCase()) : p.startsWith(root);
}
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'notifications']);   // copy buttons, bookmark alerts; everything else is denied
const KILL_DAYS = 90;
// a pack whose page has not reported ready by then is given up (shorter from source for tests: CATSEYE_PACK_READY_MS)
const READY_MS = (!app.isPackaged && +process.env.CATSEYE_PACK_READY_MS) || 60000;

// switch to a pack (or null: the built-in page). live.js runs here too, so it comes from the same folder as the page.
function useWeb(pick) {
  const root = pick ? pick.root : BUILTIN;
  const live = require(path.join(root, 'app', 'live.js'));
  WEB = root; webVersion = pick ? pick.version : BUILTIN_VERSION; webPack = pick ? pick.version : null;
  Live = live; mapData = null;
}
function startWeb() {
  let pick = null;
  if (PACK_PUB) { try { pick = Pack.startPick(packOpts()); } catch (e) { pick = null; } }
  while (pick) {
    try { useWeb(pick); return; } catch (e) {
      console.error(`web pack ${pick.version} does not load: ${e.message}`);
      Pack.markBad(packOpts(), pick.version);
      try { pick = Pack.startPick(packOpts()); } catch (err) { pick = null; }
    }
  }
  useWeb(null);
}

let win = null;
if (!SMOKE && !START) {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  app.on('second-instance', () => {
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
}
let running = null;
let mapData = null;
startWeb();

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
function headers() { return { 'User-Agent': `CatsEye/${webVersion}` }; }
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
const credentials = require('./credentials').createStore({
  dir: path.join(app.getPath('userData'), 'private-v1'), safeStorage,
  // a page that is still loading gets them with its own private:open
  onLate: state => {
    if (win && !win.isDestroyed() && fromMap({ sender: win.webContents, senderFrame: win.webContents.mainFrame })) win.webContents.send('private:late', state);
  }
});
function fromMap(e) {
  if (!fromPage(e)) return false;
  try { return path.relative(path.join(WEB, 'map.html'), fileURLToPath(e.senderFrame.url)) === ''; }
  catch { return false; }
}
let restarting = false;
ipcMain.handle('private:open', (e, legacy) => !restarting && fromMap(e) ? credentials.open(legacy) : null);
ipcMain.handle('private:save', (e, slot, raw) => !restarting && fromMap(e) ? credentials.save(slot, raw) : null);
let draining = false;
app.on('before-quit', e => {
  if (!credentials.busy()) return;
  e.preventDefault();
  if (draining) return;
  draining = true;
  credentials.idle().then(() => { draining = false; app.quit(); });
});
ipcMain.handle('live:get', (e) => (fromPage(e) ? cachedLive() : null));
ipcMain.handle('live:refresh', (e, skip) => {
  if (!fromPage(e)) throw new Error('refused');
  const s = skip && typeof skip === 'object' ? { fw: skip.fw === true, scout: skip.scout === true, coal: skip.coal === true } : {};
  if (!running) running = refresh(KILL_DAYS, s).finally(() => { running = null; });
  return running;
});

// updates (updater.js): the page asks, this process picks the web pack or the Release file, downloads it and checks it
let updater = null, installing = null;
function getUpdater() {
  return updater || (updater = makeUpdater({
    fetch: netFetch, headers: headers(), version: () => webVersion, platform: process.platform, arch: process.arch,
    packaged: app.isPackaged, env: process.env, downloads: app.getPath('downloads'), fs,
    spawn, beforeSpawn: async () => {
      // Finish queued writes before the replacement can read this profile.
      restarting = true;
      await credentials.idle();
      app.releaseSingleInstanceLock();
    },
    spawnFailed: () => {
      if (app.requestSingleInstanceLock()) restarting = false;
      else app.quit();   // another instance already owns the profile
    },
    pubkey: app.isPackaged ? undefined : (PACK_PUB || undefined), pack: PACK_PUB ? { dir: PACKS, api: SHELL.api } : null,
    openPath: (p) => shell.openPath(p), showItem: (p) => shell.showItemInFolder(p), quit: () => app.quit()
  }));
}
const updError = (e) => ({ error: (e && e.code) || 'net' });
ipcMain.handle('update:check', (e) => {
  if (!fromPage(e)) throw new Error('refused');
  return getUpdater().check().catch(updError);
});
ipcMain.handle('update:install', (e, packOnly) => {
  if (!fromPage(e)) throw new Error('refused');
  if (!installing) {
    installing = getUpdater().install((p) => send(Object.assign({ type: 'update' }, p)), { packOnly: packOnly === true })
      .catch(updError).finally(() => { installing = null; });
  }
  return installing;
});
// a downloaded pack now: the window reloads into it (the page saves everything as it goes, like a refresh)
ipcMain.handle('update:apply', (e) => {
  if (!fromPage(e)) throw new Error('refused');
  if (!PACK_PUB) return { error: 'dev' };
  let pick = null;
  try { pick = Pack.choose(packOpts()); } catch (err) { pick = null; }
  if (!pick || Pack.cmpVer(pick.version, webVersion) <= 0) return { error: 'latest' };
  try { useWeb(pick); } catch (err) { Pack.markBad(packOpts(), pick.version); return { error: 'hash' }; }
  Pack.tryStart(packOpts(), pick.version);
  if (updater) updater.forget();
  setImmediate(loadPage);   // after this answer has reached the page
  return { version: pick.version };
});

// a pack's page counts as working once it reports ready; until then a failed load, a crashed page or READY_MS of
// silence marks the pack bad and the window goes back to the built-in page (or an older pack that works)
let pageReady = false, readyTimer = null;
function loadPage() {
  if (!win || win.isDestroyed()) return;
  clearTimeout(readyTimer);
  pageReady = false;
  if (webPack) readyTimer = setTimeout(() => packFailed('no ready signal'), READY_MS);
  win.loadFile(path.join(WEB, 'map.html'));
}
function packFailed(why) {
  clearTimeout(readyTimer);
  const v = webPack;
  if (!v || pageReady) return;
  console.error(`web pack ${v} failed (${why}); loading the built-in page`);
  Pack.markBad(packOpts(), v);
  let next = null;
  try { next = Pack.choose(packOpts()); } catch (e) { next = null; }
  try { useWeb(next); } catch (e) { if (next) Pack.markBad(packOpts(), next.version); next = null; useWeb(null); }
  if (next) Pack.tryStart(packOpts(), next.version);
  if (updater) updater.forget();
  loadPage();
}
ipcMain.on('page:ready', (e) => {
  if (!fromPage(e)) return;
  clearTimeout(readyTimer);
  pageReady = true;
  if (webPack) Pack.markGood(packOpts(), webPack);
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
  // For a page on file:// every file on the computer, and every network share, is "its own" origin, so its content
  // policy lets a script from there run. Only the page's own folder is read (navigation is checked again below).
  // The default session's file: requests come from pages only; the main process reads files with fs.
  ses.webRequest.onBeforeRequest((d, done) => done({ cancel: /^file:/i.test(d.url) && !inWeb(d.url) }));
}

// The small route window (app/compact.js): an empty window our own page draws into, on top of the game. It is the only
// window a page may open, it loads nothing, and it closes with the main window. A place saved on a monitor that is no
// longer there is moved onto the nearest one.
const ROUTE_WIN = 'catseyeRoute';
function routeWindow(features) {
  const n = (key, def) => { const m = new RegExp('(?:^|,)' + key + '=(-?\\d{1,5})(?:,|$)').exec(features || ''); return m ? +m[1] : def; };
  const size = { width: Math.max(260, n('width', 340)), height: Math.max(240, n('height', 520)) };
  const x = n('left', null), y = n('top', null);
  const area = (x == null || y == null ? screen.getPrimaryDisplay() : screen.getDisplayMatching({ x, y, ...size })).workArea;
  const width = Math.min(size.width, area.width), height = Math.min(size.height, area.height);
  const place = x == null || y == null ? {} : {
    x: Math.min(Math.max(x, area.x), area.x + area.width - width), y: Math.min(Math.max(y, area.y), area.y + area.height - height)
  };
  return { width, height, ...place, minWidth: 260, minHeight: 240, alwaysOnTop: true, fullscreenable: false, autoHideMenuBar: true,
    backgroundColor: '#101112', icon: path.join(__dirname, 'build', 'icon.png') };
}
function openWindow(wc, { url, frameName, features }) {
  if (win && wc === win.webContents && frameName === ROUTE_WIN && (url === '' || url === 'about:blank') && inWeb(wc.getURL()))
    return { action: 'allow', overrideBrowserWindowOptions: routeWindow(features) };
  openOutside(url);
  return { action: 'deny' };
}

app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (e) => e.preventDefault());
  wc.setWindowOpenHandler((o) => openWindow(wc, o));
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
  win.once('ready-to-show', () => { if (!SMOKE && !START) win.show(); });
  win.on('focus', () => win.flashFrame(false));
  win.webContents.on('render-process-gone', () => packFailed('page crashed'));
  win.webContents.on('did-fail-load', (_e, code, _desc, _url, mainFrame) => { if (mainFrame && code !== -3) packFailed('load failed ' + code); });
  loadPage();
}

if (SMOKE) {
  // CI check: the page starts, a refresh with 2 days of killmails works, then exit 0.
  const fail = (msg) => { console.error('SMOKE FAIL: ' + msg); app.exit(1); };
  const timer = setTimeout(() => fail('timeout'), 240000);
  ipcMain.once('page:ready', async () => {
    try {
      const shown = await win.webContents.executeJavaScript("document.getElementById('brandSub').textContent");
      if (!shown) return fail('page did not render');
      const mode = await win.webContents.executeJavaScript('window.wcDesktop.credentials.status().mode');
      if (!['protected','memory'].includes(mode)) return fail('credential bridge not ready');
      // Only an isolated, disposable test profile. Never write fixtures into a real pilot's records.
      const dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'catseye-check-'));
      try {
        const openTest = () => require('./credentials').createStore({dir,safeStorage});
        // Match the three 4.7.3 localStorage values. Test both the one-time
        // import and a later reopen without presenting the old values again.
        const legacy = {
          sso: JSON.stringify({cur:1,chars:[{id:1,name:'Fixture',rt:'fixture-only',scp:['publicData']},{id:2,name:'Alt',rt:'second-fixture',scp:[]}],extra:[]}),
          ssoRoom: JSON.stringify({cur:3,chars:[{id:3,name:'Room',rt:'room-fixture'}]}),
          dcHook: JSON.stringify('https://discord.com/api/webhooks/123/fixture-only')
        };
        const check = openTest(), saved = await check.open(legacy);
        if (process.platform === 'win32' && saved.mode !== 'protected') return fail('Windows protected storage unavailable');
        const restored = openTest(), result = await restored.open();
        for (const slot of Object.keys(legacy)) {
          if (saved.values[slot] !== legacy[slot]) return fail('legacy import ' + slot);
          if (saved.mode === 'protected' ? result.values[slot] !== legacy[slot] : result.values[slot] != null) return fail('credential restore ' + slot);
        }
        await restored.save('sso',null);
        await restored.save('ssoRoom',null);
        const after = await openTest().open();
        if (after.values.sso || after.values.ssoRoom || after.values.dcHook !== result.values.dcHook) return fail('login removal');
        await restored.save('dcHook',null);
        if (fs.readdirSync(dir).length) return fail('credential delete');
        console.log('4.7.3 profile import check OK (' + saved.mode + ')');
        console.log('Credential storage check OK (' + saved.mode + ')');
      } finally { fs.rmSync(dir,{recursive:true,force:true}); }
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
}

if (START) {
  const timer = setTimeout(() => { console.error('START FAIL: timeout'); app.exit(1); }, 120000);
  ipcMain.on('page:ready', async (e) => {
    if (!fromPage(e)) return;
    clearTimeout(timer);
    let shown = '';
    try { shown = await win.webContents.executeJavaScript("document.getElementById('brandSub').textContent ? String(window.WC_VERSION) : ''"); } catch (err) { /* empty */ }
    const from = webPack ? 'pack' : 'built-in', ok = !!shown && (!EXPECT_WEB || EXPECT_WEB === from);
    console.log(`START ${ok ? 'OK' : 'FAIL'}: web ${webVersion} from ${from}, page version ${shown || 'none'}`);
    app.exit(ok ? 0 : 1);
  });
}

if (process.platform === 'win32') app.setAppUserModelId('site.wormholecats.catseye');   // Windows notifications name the app

app.whenReady().then(() => {
  // macOS keeps copy, paste and quit shortcuts in the application menu; elsewhere the window has none
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  lockDown(session.defaultSession);
  createWindow();
  // packs the app no longer needs: older than the built-in page, bad, or behind the one in use and the newest
  if (PACK_PUB) setTimeout(() => { try { Pack.cleanup(packOpts(), webPack); } catch (e) { /* next start */ } }, 15000);
});
app.on('window-all-closed', () => app.quit());
