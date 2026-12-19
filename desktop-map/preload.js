'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wcDesktop', {
  getLive: () => ipcRenderer.invoke('live:get'),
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
