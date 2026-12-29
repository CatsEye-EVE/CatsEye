'use strict';
const { contextBridge, ipcRenderer } = require('electron');

// Keep the renderer's synchronous reads in memory. Only the main process can
// persist these three records, and it never accepts a path from the page.
const slots = new Map([['wcmap:sso','sso'], ['wcmap:ssoRoom','ssoRoom'], ['wcmap:dcHook','dcHook']]);
const records = new Map();
const removed = new Set(), lateSubs = [];
let opening, lastWrite = Promise.resolve(), mode = 'loading', locked = [], cleanupError = false;
function updateStatus(result) {
  mode = result ? result.mode : 'error';
  if (result) locked = result.locked;
}
function prepare() {
  if (opening) return opening;
  opening = (async () => {
    const legacy = {};
    for (const [key,slot] of slots) {
      try { legacy[slot] = localStorage.getItem(key); } catch { cleanupError = true; }
    }
    const state = await ipcRenderer.invoke('private:open', legacy);
    if (!state) throw Error('storage');
    updateStatus(state);
    for (const [key,slot] of slots) {
      if (state.values[slot]) records.set(key,state.values[slot]);
      if (!legacy[slot]) continue;
      // Do not destroy an unimported record when storage is temporarily locked.
      if (!state.values[slot]) { cleanupError = true; continue; }
      try { localStorage.removeItem(key); } catch { cleanupError = true; }
    }
    for (const key of ['wcmap:ssoLast','wcmap:ssoPending']) {
      try { localStorage.removeItem(key); } catch { cleanupError = true; }
    }
  })().catch(() => { mode = 'error'; });
  return opening;
}
function change(key, value) {
  if (!slots.has(key) && key !== 'wcmap:ssoLast' && key !== 'wcmap:ssoPending') throw Error('storage');
  if (value === null) { records.delete(key); removed.add(key); }
  else records.set(key,value);
  if (!slots.has(key)) return;
  if (value === null) {
    try { localStorage.removeItem(key); } catch { cleanupError = true; }
  }
  lastWrite = ipcRenderer.invoke('private:save',slots.get(key),value).then(updateStatus, () => updateStatus(null));
}
// The operating system handed the key over after the start (credentials.js): its records join those of this session.
// A character signed in meanwhile keeps the newer login.
function joined(slot, was, now) {
  if (slot === 'dcHook') return now;
  const a = JSON.parse(was), b = JSON.parse(now), list = (x,y) => [...new Set([...(x || []),...(y || [])])];
  const chars = b.chars.concat(a.chars.filter(c => !b.chars.some(x => x.id === c.id)));
  return JSON.stringify({...a,...b,cur:b.cur || a.cur,chars,...(a.extra || b.extra ? {extra:list(b.extra,a.extra)} : {})});
}
ipcRenderer.on('private:late', (_e, state) => {
  updateStatus(state);
  for (const [key,slot] of slots) {
    const was = state.values[slot], now = records.get(key);
    if (!was || removed.has(key)) continue;
    if (now) change(key,joined(slot,was,now));
    else records.set(key,was);
  }
  lateSubs.forEach(f => { try { f(); } catch { /* the page's own */ } });
});
const credentials = {
  getItem: key => records.get(key) || null,
  setItem: (key,value) => change(key,String(value)),
  removeItem: key => change(key,null),
  status: () => ({mode:cleanupError ? 'error' : mode,locked:locked.slice()}),
  flushed: () => lastWrite.then(() => credentials.status()),
  onLate: cb => { lateSubs.push(cb); }
};

contextBridge.exposeInMainWorld('wcDesktop', {
  credentials,
  getLive: async () => {
    const [live] = await Promise.all([ipcRenderer.invoke('live:get').catch(() => null), prepare()]);
    return live;
  },
  refresh: (skip) => ipcRenderer.invoke('live:refresh', skip),   // skip {fw, scout, coal}: parts hidden on the page
  onEvent: (cb) => { ipcRenderer.on('live:event', (_e, ev) => cb(ev)); },
  ready: () => ipcRenderer.send('page:ready'),
  window: (what) => ipcRenderer.send('page:window', what),   // 'flash' | 'focus' (bookmark alerts)
  // EVE login page in its own window; resolves the callback URL or null. opt.fresh: start signed out (another EVE account)
  login: (url, opt) => ipcRenderer.invoke('sso:login', url, !!(opt && opt.fresh)),
  update: {   // newest Release: check() says what is out, install() downloads it (progress as live:event type 'update')
    check: () => ipcRenderer.invoke('update:check'),
    install: (o) => ipcRenderer.invoke('update:install', !!(o && o.packOnly)),   // packOnly: never the full download
    apply: () => ipcRenderer.invoke('update:apply')   // a downloaded web pack: reload into it now
  }
});
