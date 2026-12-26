// Only the three named records can cross the bridge. No generic file or decryption IPC.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const SLOTS = ['sso', 'ssoRoom', 'dcHook'];
const MAX = 512 * 1024;

function valid(slot, raw) {
  if (!SLOTS.includes(slot) || typeof raw !== 'string' || Buffer.byteLength(raw) > MAX) return false;
  try {
    const value = JSON.parse(raw);
    if (slot === 'dcHook') return typeof value === 'string' && value.length <= 2048 &&
      /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(value);
    return !!value && Array.isArray(value.chars) && value.chars.every(c =>
      c && Number.isSafeInteger(c.id) && c.id > 0 && (!c.rt || typeof c.rt === 'string'));
  } catch { return false; }
}

const idsOf = raw => JSON.parse(raw).chars.map(c => c.id);

function createStore({dir, safeStorage, platform = process.platform, timeout = 5000}) {
  const data = new Map(), savedIds = new Map(), locked = new Set();
  let enabled = false, opened = false, failed = false, pending = Promise.resolve(), busy = 0;
  const file = slot => path.join(dir, slot + '.bin');
  function enqueue(task) {
    busy++;
    const op = pending.then(task);
    pending = op.catch(() => { failed = true; }).finally(() => { busy--; });
    return op;
  }
  async function bounded(operation) {
    let timer;
    try {
      return await Promise.race([operation, new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('storage timeout')), timeout);
      })]);
    } finally { clearTimeout(timer); }
  }
  async function available() {
    try {
      if (platform === 'linux' && !['gnome_libsecret','kwallet','kwallet5','kwallet6'].includes(safeStorage.getSelectedStorageBackend())) return false;
      return await bounded(safeStorage.isAsyncEncryptionAvailable()) === true;
    } catch { return false; }
  }
  function status() {
    return {mode: failed ? 'error' : locked.size ? 'locked' : enabled ? 'protected' : 'memory', locked: [...locked]};
  }
  async function persist(slot, raw) {
    const dest = file(slot), tmp = dest + '.' + process.pid + '.tmp';
    try {
      const bytes = await bounded(safeStorage.encryptStringAsync(JSON.stringify({v:1,slot,raw})));
      if (!Buffer.isBuffer(bytes) || !bytes.length) throw Error('storage');
      fs.mkdirSync(dir,{recursive:true,mode:0o700});
      fs.writeFileSync(tmp,bytes,{mode:0o600,flag:'wx',flush:true});
      fs.renameSync(tmp,dest);
      if (slot !== 'dcHook') savedIds.set(slot,idsOf(raw));
      return true;
    } catch {
      try { fs.rmSync(tmp,{force:true}); } catch { /* no plaintext written */ }
      enabled = false;
      return false;
    }
  }
  function erase(slot) {
    try { fs.rmSync(file(slot),{force:true}); locked.delete(slot); savedIds.delete(slot); }
    catch { failed = true; locked.add(slot); }
  }
  async function restore(slot, legacy) {
    const dest = file(slot);
    let bytes;
    try {
      const stat = fs.lstatSync(dest);
      if (!stat.isFile() || stat.size > MAX * 3 || !enabled) throw Error('locked');
      bytes = fs.readFileSync(dest);
    } catch (err) {
      if (err.code !== 'ENOENT') { locked.add(slot); return; }
      if (valid(slot,legacy)) {
        data.set(slot,legacy);
        if (enabled) await persist(slot,legacy);
      }
      return;
    }
    try {
      const decrypted = await bounded(safeStorage.decryptStringAsync(bytes));
      const record = JSON.parse(decrypted.result);
      if (record.v !== 1 || record.slot !== slot || !valid(slot,record.raw)) throw Error('invalid');
      data.set(slot,record.raw);
      if (slot !== 'dcHook') savedIds.set(slot,idsOf(record.raw));
      if (decrypted.shouldReEncrypt) await persist(slot,record.raw);
    } catch { locked.add(slot); }
  }
  function open(legacy = {}) {
    return enqueue(async () => {
      if (!opened) {
        enabled = await available();
        await Promise.all(SLOTS.map(k => restore(k,legacy && legacy[k])));
        opened = true;
      }
      return {...status(), values:Object.fromEntries(data)};
    });
  }
  function save(slot, raw) {
    return enqueue(async () => {
      if (!opened || !SLOTS.includes(slot) || (raw !== null && !valid(slot,raw))) return {mode:'error', locked:[...locked]};
      const ids = raw !== null && slot !== 'dcHook' ? idsOf(raw) : null;
      if (raw === null || (ids && !ids.length)) {
        data.delete(slot);
        erase(slot);
      } else {
        data.set(slot,raw);
        // Never overwrite an unreadable record. Only explicit removal may discard it.
        if (!locked.has(slot)) {
          if (!enabled) enabled = await available();
          const saved = enabled && await persist(slot,raw);
          // The kept file must not bring back a character that was signed out since.
          if (!saved && (savedIds.get(slot) || []).some(id => !ids.includes(id))) erase(slot);
        }
      }
      return status();
    });
  }
  return {open, save, idle:()=>pending, busy:()=>busy>0};
}

module.exports = {createStore};
