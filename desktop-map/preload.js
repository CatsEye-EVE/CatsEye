'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wcDesktop', {
  getLive: () => ipcRenderer.invoke('live:get'),
  refresh: (skip) => ipcRenderer.invoke('live:refresh', skip),   // skip {fw, scout, coal}: parts hidden on the page
  onEvent: (cb) => { ipcRenderer.on('live:event', (_e, ev) => cb(ev)); },
  ready: () => ipcRenderer.send('page:ready'),
  window: (what) => ipcRenderer.send('page:window', what),   // 'flash' | 'focus' (bookmark alerts)
  login: (url) => ipcRenderer.invoke('sso:login', url),   // EVE login page in its own window; resolves the callback URL or null
  update: {   // newest Release: check() says what is out, install() downloads it (progress as live:event type 'update')
    check: () => ipcRenderer.invoke('update:check'),
    install: () => ipcRenderer.invoke('update:install')
  }
});
