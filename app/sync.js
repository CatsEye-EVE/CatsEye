/* The same settings on every device: bookmarks, routes, tracked names, homes, alerts and calculator settings, for members.
   window.WCSync in a page, module.exports in Node. Loaded by app/map.js only when it is switched on here or its window opens,
   so nobody else asks the store (server/sync, a Cloudflare Worker) for anything.

   Joining. A character signs in once per device (WCSSO.who), then the device uses its own key from the store.
   The parcel is locked here with a key made from a code of twelve characters, shown on the first device and typed once
   on each other one. The store never gets the code, so nobody there can read what is in it.

   The parcel is a list of entries, {key: [stamp, value]}: one per bookmark, route, tracked name and so on ('bm/30000142'), one
   per setting ('s/jdc'). [stamp] alone is a deletion. Of two versions of an entry the later one stays, so changes on two devices
   both survive, and something deleted does not come back with an old device. What is changed here is noticed by comparing the
   app's own storage with the entries (edit()) as soon as it is saved, on the store's clock and never earlier than the version
   it replaces, so a wrong clock cannot lose an edit. Deletions older than OLD go, and 'cut' says up to when: a device that
   was away longer drops what is missing up to there instead of bringing it back.

   Kept on the device: 'sync' (keys, code, number of the last version), 'syncDoc' (the entries), 'syncUndo' (what was here
   before the first merge). Never sent: logins, wallet, ledger, assets, anything pasted, the wormhole chain, drawings. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.WCSync = factory(root);
})(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';
  var STORE = 'https://catseye-sync.evecatseye.workers.dev';
  var DAY = 864e5, OLD = 90 * DAY, UNDO_MS = 30 * DAY, GO = 'wcmap:syncGo', GO_MS = 30 * 60000;
  var EDIT_MS = 1200, PUSH_MS = 12000, GAP_MS = 45000, LOOK_MS = 15 * 60000, WAITS = [60000, 5 * 60000, 30 * 60000], TIER_MS = 6 * 3600000;
  var ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', CODE_N = 12, ITER = 600000;

  // ---------- what moves ----------
  var one = function () { return 1; }, self = function (x) { return x; };
  // lists: id(row) names the entry, max: as many as the app itself keeps (more stay in the parcel, unseen here)
  var LISTS = {
    routes: { id: function (r) { return r && r.id != null && String(r.id); }, max: 30, sort: function (a, b) { return String(b.at || '') < String(a.at || '') ? -1 : 1; } },
    follows: { id: function (f) { return f && f.id > 0 && String(f.id); }, max: 200 },
    mktWatch: { id: function (v) { return v > 0 && String(v); }, max: 500 },
    mktMine: { id: function (x) { return x && x.type > 0 && [x.type, x.hub, x.side].join('-'); }, max: 50 },
    dock: { id: function (v) { return v > 0 && String(v); }, max: 2000 }
  };
  var SETS = ['ship', 'jdc', 'dockCoal', 'nearAlert', 'nearRange', 'foAlert', 'foRange', 'bmAlert', 'fightAlert', 'fightMin', 'mineAlert', 'srvAlert', 'mktFees', 'mktHaul', 'pi', 'apCfg', 'refine', 'lpCfg'];
  var KEYS = ['bm', 'homes'].concat(Object.keys(LISTS), SETS), isKey = {}; KEYS.forEach(function (k) { isKey[k] = 1; });
  var BM = { bm: 1, av: 1, ar: 1 };
  function home(k) { var i = k.indexOf('/'), f = k.slice(0, i); return f === 's' ? k.slice(i + 1) : BM[f] ? 'bm' : f; }   // the storage key an entry belongs to
  function obj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }

  // the app's storage as entries. gone: storage keys with nothing kept, which says nothing about deletions
  function take(load) {
    var out = {}, gone = {}, v = load('bm');
    if (obj(v) && obj(v.items)) {
      Object.keys(v.items).forEach(function (id) { if (/^\d{1,13}$/.test(id) && obj(v.items[id])) out['bm/' + id] = v.items[id]; });
      (Array.isArray(v.avoid) ? v.avoid : []).forEach(function (id) { if (id > 0) out['av/' + id] = 1; });
      (Array.isArray(v.area) ? v.area : []).forEach(function (a) { if (typeof a === 'string') out['ar/' + a] = 1; });
    } else gone.bm = 1;
    v = load('homes');
    if (obj(v)) Object.keys(v).forEach(function (id) { if (+v[id] > 0) out['homes/' + id] = +v[id]; }); else gone.homes = 1;
    Object.keys(LISTS).forEach(function (k) {
      var l = load(k), id;
      if (!Array.isArray(l)) { gone[k] = 1; return; }
      l.forEach(function (x) { if ((id = LISTS[k].id(x))) out[k + '/' + id] = x; });
    });
    SETS.forEach(function (k) { var x = load(k); if (x === null || x === undefined) gone[k] = 1; else out['s/' + k] = x; });
    return { cur: out, gone: gone };
  }
  // the entries of these storage keys written back, in the order this device has. Returns nothing: settle() reads what came of it
  function put(st, keys, load, save, drop) {
    var by = {};
    Object.keys(st.e).forEach(function (k) { var h = home(k); if (keys[h] && st.e[k].length > 1) (by[h] = by[h] || []).push(k); });
    var name = function (k) { return k.slice(k.indexOf('/') + 1); }, late = function (a, b) { return st.e[a][0] - st.e[b][0] || (a < b ? -1 : 1); };
    Object.keys(keys).forEach(function (h) {
      var l = (by[h] || []).sort(late), v;
      if (h === 'bm') {
        v = Object.assign({}, load('bm') || {}, { items: {}, avoid: [], area: [] });
        l.forEach(function (k) { if (k[0] === 'b') v.items[name(k)] = st.e[k][1]; else if (k[1] === 'v') v.avoid.push(+name(k)); else v.area.push(name(k)); });
        save('bm', v);
      } else if (h === 'homes') {
        v = {}; l.forEach(function (k) { v[name(k)] = st.e[k][1]; }); save(h, v);
      } else if (LISTS[h]) {
        var L = LISTS[h], at = {};
        (load(h) || []).forEach(function (x, i) { at[h + '/' + L.id(x)] = i; });
        l.sort(function (a, b) { return (a in at ? at[a] : 1e9) - (b in at ? at[b] : 1e9) || late(a, b); });
        v = l.map(function (k) { return st.e[k][1]; }); if (L.sort) v.sort(L.sort);
        save(h, v.slice(0, L.max));
      } else if (isKey[h]) { if (l.length) save(h, st.e[l[0]][1]); else drop(h); }
    });
  }

  // ---------- entries ----------
  // one text for one value, whatever order its fields were saved in
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join() + ']';
    if (obj(v)) return '{' + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join() + '}';
    return JSON.stringify(v);
  }
  function blank() { return { e: {}, p: {}, l: {}, cut: 0 }; }   // p: not at the store yet; l: how the app wrote an entry down when not as it came
  function said(st, k) { return k in st.l ? st.l[k] : st.e[k] && st.e[k].length > 1 ? canon(st.e[k][1]) : ''; }
  function mark(st, k, now, v) {
    var t = Math.max(now, st.e[k] ? st.e[k][0] + 1 : 0);
    st.e[k] = v === undefined ? [t] : [t, v]; st.p[k] = 1; delete st.l[k];
  }
  // what changed in the app since the last look, noted with the time. True when anything did
  function edit(st, load, now) {
    var x = take(load), n = 0;
    Object.keys(x.cur).forEach(function (k) { if (canon(x.cur[k]) !== said(st, k)) { mark(st, k, now, x.cur[k]); n++; } });
    Object.keys(st.e).forEach(function (k) { var h = home(k); if (isKey[h] && !x.gone[h] && !(k in x.cur) && said(st, k)) { mark(st, k, now); n++; } });
    return n > 0;
  }
  // after the app took the values over (it tidies some): what stands there now is no edit of the player
  function settle(st, keys, load) {
    var x = take(load);
    Object.keys(st.e).forEach(function (k) {
      if (!keys[home(k)]) return;
      var is = k in x.cur ? canon(x.cur[k]) : '';
      delete st.l[k]; if (is !== said(st, k)) st.l[k] = is;
    });
  }
  /* What a device brings along when it joins a bundle that is in use: old by definition, so for the same entry the bundle's
     version stays, and everything only this device has comes in. Bookmarks the app itself set (d) are left out: one of them may
     have been deleted elsewhere before there was a bundle to remember it */
  function bring(load) {
    var st = blank(), x = take(load).cur;
    Object.keys(x).forEach(function (k) { if (!(k.slice(0, 3) === 'bm/' && x[k].d)) { st.e[k] = [1, x[k]]; st.p[k] = 1; } });
    return st;
  }
  function later(a, b) { return a[0] !== b[0] ? a[0] > b[0] : (a.length > 1 ? canon(a[1]) : '') > (b.length > 1 ? canon(b[1]) : ''); }
  // the parcel into the entries here. Returns the storage keys that change
  function merge(st, doc) {
    var keys = {}, R = obj(doc && doc.e) ? doc.e : {}, cut = +(doc && doc.cut) || 0;
    var good = function (x) { return Array.isArray(x) && x[0] >= 0 && x.length > 0; };
    Object.keys(R).forEach(function (k) {
      if (!good(R[k]) || k.indexOf('/') < 1) return;
      var a = st.e[k], b = R[k];
      if (!a || later(b, a)) {
        var was = said(st, k); st.e[k] = b; delete st.l[k]; delete st.p[k];
        if (said(st, k) !== was) keys[home(k)] = 1;
      } else if (later(a, b)) st.p[k] = 1; else delete st.p[k];
    });
    Object.keys(st.e).forEach(function (k) {
      if (good(R[k])) return;
      if (!st.p[k] && st.e[k][0] <= cut) { if (said(st, k)) keys[home(k)] = 1; delete st.e[k]; delete st.l[k]; }   // deleted long ago, and the note of it has gone too
      else st.p[k] = 1;
    });
    st.cut = Math.max(st.cut || 0, cut);
    return keys;
  }
  function parcel(st, now) {
    Object.keys(st.e).forEach(function (k) {
      var x = st.e[k];
      if (x.length < 2 && x[0] < now - OLD) { st.cut = Math.max(st.cut || 0, x[0]); delete st.e[k]; delete st.p[k]; delete st.l[k]; }
    });
    return { v: 1, cut: st.cut || 0, e: st.e };
  }

  // ---------- the lock ----------
  var C = function () { return root.crypto; };
  function b64(a) { var s = '', i; a = new Uint8Array(a); for (i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }
  function bytes(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function newCode() { return Array.from(C().getRandomValues(new Uint8Array(CODE_N)), function (x) { return ABC[x & 31]; }).join(''); }
  // as typed: small letters, spaces and hyphens are fine, and the letters easily taken for a digit are read as one
  function cleanCode(s) { return String(s || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''); }
  function showCode(c) { return c.replace(/(.{4})(?=.)/g, '$1-'); }
  function keyOf(code, salt) {
    return C().subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']).then(function (k) {
      return C().subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: ITER }, k, 256);
    }).then(b64);
  }
  function aes(k, use) { return C().subtle.importKey('raw', bytes(k), 'AES-GCM', false, [use]); }
  // parcel: 1 byte version, 16 bytes salt, 12 bytes nonce, the locked text
  function lock(k, salt, o) {
    var iv = C().getRandomValues(new Uint8Array(12)), text = new TextEncoder().encode(JSON.stringify(o));
    return aes(k, 'encrypt').then(function (key) { return C().subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: salt }, key, text); }).then(function (x) {
      var a = new Uint8Array(29 + x.byteLength); a[0] = 1; a.set(salt, 1); a.set(iv, 17); a.set(new Uint8Array(x), 29); return b64(a);
    });
  }
  function saltOf(doc) { return bytes(doc.slice(0, 24)).slice(1, 17); }
  function unlock(k, doc) {
    var a = bytes(doc);
    if (a[0] !== 1) return Promise.reject(new Error('version'));
    return aes(k, 'decrypt').then(function (key) { return C().subtle.decrypt({ name: 'AES-GCM', iv: a.slice(17, 29), additionalData: a.slice(1, 17) }, key, a.slice(29)); })
      .then(function (x) { return JSON.parse(new TextDecoder().decode(x)); }, function () { throw new Error('code'); });
  }

  // ---------- this device ----------
  // env: {load(key) -> value|null, save(key, v), drop(key), applied({key: 1}) (the app reads them again), sso(), lang(), names(ids),
  // tiers() (the membership table), esc, now, fetch}; the last two are for tests
  var env = null, busy = false, running = null, again = false, timer = 0, looked = 0, sent = 0, fails = 0, state = { err: '', until: 0 };
  function conf() { var c = env && env.load('sync'); return obj(c) && c.dev && c.key && c.k ? c : null; }
  function current(c) { var active = conf(); return !!active && active.dev === c.dev; }
  function entries() { var s = env.load('syncDoc'); return obj(s) && obj(s.e) ? { e: s.e, p: s.p || {}, l: s.l || {}, cut: +s.cut || 0 } : null; }
  function checkedSave(k, v) {
    var ok = env.save(k, v);
    if (ok === false || ((ok !== true || k === 'syncUndo') && canon(env.load(k)) !== canon(v))) throw new Error('storage');
  }
  function clock() { return (env.now || Date.now)(); }
  function now(c) { return clock() + ((c && +c.off) || 0); }
  function keep(patch) { var c = conf(); if (c) env.save('sync', Object.assign(c, patch)); return c; }
  function ask(path, auth, body) {
    var F = env.fetch || function (u, o) { return root.fetch(u, o); }, ac = typeof AbortController === 'function' ? new AbortController() : null, late = ac && setTimeout(function () { ac.abort(); }, 25000);
    var o = { method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), cache: 'no-store' };
    if (ac) o.signal = ac.signal;
    return Promise.resolve(F(X.store + '/' + path, o)).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        clearTimeout(late);
        if (!r.ok) { var e = new Error(j && j.error || 'store'); e.status = r.status; e.body = j; throw e; }
        // Never replace local settings or acknowledge an edit on an incomplete reply.
        if (!obj(j)) throw new Error('net');
        if (path === 'join' || path === 'peek' || path === 'load' || path === 'save') {
          if (!Number.isSafeInteger(j.rev) || j.rev < 1) throw new Error('net');
          // Match the device credentials accepted by withDevice in server/sync/worker.js.
          if (path === 'join' && (!/^[0-9a-f]{16}$/.test(j.dev) || !/^[0-9a-f]{64}$/.test(j.key) || !Number.isSafeInteger(j.now) || j.now <= 0)) throw new Error('net');
          if ((path === 'peek' || (path === 'load' && j.rev !== body.rev)) && !j.doc) throw new Error('net');
          if (path === 'save' && j.rev !== body.rev + 1) throw new Error('net');
        }
        return j;
      });
    }, function () { clearTimeout(late); throw new Error('net'); });
  }
  function mine(path, body) {
    var c = conf();
    if (!c) return Promise.reject(new Error('off'));
    return ask(path, 'Device ' + c.dev + '.' + c.key, body).then(function (j) {
      if (path !== 'leave' && !current(c)) throw new Error('off');
      return j;
    });
  }
  function note(j) {   // the store's clock, and who and how many share it
    var p = { off: j.now ? j.now - clock() : 0 };
    if (Math.abs(p.off) < 2000) p.off = 0;
    if (j.chars) { p.chars = j.chars; p.devices = j.devices; }
    return keep(p);
  }
  function write(st, keys) {   // entries into the app
    if (!Object.keys(keys).length) return;
    busy = true;
    try {
      put(st, keys, env.load, checkedSave, env.drop);
      try { env.applied(keys); } catch (e) { /* the next start reads them */ }
      settle(st, keys, env.load);
    } finally { busy = false; }
  }
  function restore(raw, keys) {   // raw: key -> what was there, null for nothing
    busy = true;
    try {
      // Free the space taken by incoming settings before restoring the originals.
      Object.keys(raw).forEach(function (k) { if (canon(env.load(k)) !== canon(raw[k])) env.drop(k); });
      Object.keys(raw).forEach(function (k) { if (raw[k] !== null && env.load(k) === null) env.save(k, raw[k]); });
      try { env.applied(keys); } catch (err) { /* the next start reads them */ }
    } finally { busy = false; }
  }
  function absorb(doc, rev) {
    var c = conf();
    return unlock(c.k, doc).then(function (d) {
      if (!current(c)) throw new Error('off');
      if (d.v > 1) throw new Error('version');   // written by a newer Cat's Eye: this one waits for its update
      var st = entries(), t = now(c);
      // Without a baseline the surviving settings are not evidence of newer edits.
      if (st) edit(st, env.load, t); else st = bring(env.load);
      Object.keys(st.p).forEach(function (k) { if (st.e[k] && st.e[k][0] > t + 5000) st.e[k][0] = t; });   // noted while the clock here was ahead
      var keys = merge(st, d), was = {};
      Object.keys(keys).forEach(function (k) { var v = env.load(k); was[k] = v === undefined ? null : v; });
      // all of it or nothing: what stayed of a broken write would pass for an edit made here, newer than the real one
      try { write(st, keys); checkedSave('syncDoc', st); } catch (e) { restore(was, keys); throw e; }
      keep({ rev: rev });
    });
  }
  function send(tries, undoMine) {
    var c = conf(), st = entries();
    if (!st) throw new Error('storage');
    if (edit(st, env.load, now(c))) checkedSave('syncDoc', st);
    // Only the outgoing parcel gets undo deletions. On a conflict, merge the real entries and check again.
    if (undoMine) Object.keys(undoMine).forEach(function (k) {
      if (st.e[k] && st.e[k][0] === undoMine[k]) mark(st, k, now(c));
    });
    if (!Object.keys(st.p).length) return Promise.resolve();
    var doc = parcel(st, now(c)), was = {};
    Object.keys(st.p).forEach(function (k) { if (st.e[k]) was[k] = st.e[k][0]; });
    if (!undoMine) checkedSave('syncDoc', st);
    return lock(c.k, bytes(c.salt), doc).then(function (x) {
      if (!current(c)) throw new Error('off');
      return mine('save', { rev: c.rev, doc: x });
    }).then(function (j) {
      sent = clock(); note(j);
      var s = entries();
      if (!s) throw new Error('storage');
      Object.keys(was).forEach(function (k) { if (s.e[k] && s.e[k][0] === was[k]) delete s.p[k]; }); checkedSave('syncDoc', s); keep({ rev: j.rev });
    }, function (e) {
      if (!current(c) || e.message !== 'newer' || !(tries > 0)) throw e;
      note(e.body);
      return absorb(e.body.doc, e.body.rev).then(function () { return send(tries - 1, undoMine); });
    });
  }
  // one round: look (when due), take over, send. Tabs of one browser take turns
  function round(look, undoMine) {
    var c = conf(), go = function () {
      var missing = !entries();
      return (missing || look || !looked ? mine('load', { rev: missing ? 0 : c.rev }).then(function (j) { looked = clock(); note(j); return j.doc ? absorb(j.doc, j.rev) : keep({ rev: j.rev }); }) : Promise.resolve()).then(function () { return send(4, undoMine); });
    }, L = root.navigator && root.navigator.locks;
    if (!c) return Promise.resolve(false);
    return L && L.request ? L.request('wcmap:sync', function () { if (!current(c)) return false; c = conf(); return go(); }) : go();
  }
  function run(look, undoMine) {
    clearTimeout(timer); timer = 0;
    var c = conf();
    if (!c) return Promise.resolve(false);
    if (running) { again = again || look || 'send'; return running; }
    state.busy = true; tell();
    var done = function () { running = null; state.busy = false; if (again) { var l = again === true; again = false; later1(l ? 0 : PUSH_MS, l); } tell(); };
    // Another tab may have left and joined again during the request. A refusal belongs to the old device.
    return (running = round(look, undoMine).then(function () {
      if (!current(c)) { done(); return false; }
      fails = 0; state.err = ''; state.until = 0; keep({ at: clock(), hold: 0, err: '' }); done(); return true;
    }, function (e) { if (current(c)) failed(e); done(); return false; }));
  }
  function failed(e) {
    var why = e && e.message, wait = WAITS[Math.min(fails++, WAITS.length - 1)];
    if (why === 'device') { forget(); state.err = 'device'; return; }   // switched off from another device, or all deleted
    state.err = ['tier', 'day', 'closed', 'version', 'code', 'form', 'off', 'storage'].indexOf(why) >= 0 ? why : 'net';
    if (why === 'tier') { state.until = (e.body && e.body.until) || 0; wait = TIER_MS; }
    if (why === 'day' || why === 'version' || why === 'form') wait = TIER_MS;
    if (why === 'closed') wait = 3600000;
    keep({ hold: clock() + wait, err: state.err, until: state.until });
    later1(wait, true);
  }
  function held() { var c = conf(); return c && c.hold > clock() && c.hold < clock() + TIER_MS + 1000; }
  function later1(ms, look) { clearTimeout(timer); timer = setTimeout(function () { timer = 0; if (!held()) run(look); }, Math.min(ms + 50, 2147483647)); if (timer.unref) timer.unref(); }
  // app/map.js saved something. The time is noted soon, also without a network; sending waits for more of it
  var noted = 0;
  function touched(key) {
    if (busy || !isKey[key] || !conf()) return;
    clearTimeout(noted);
    noted = setTimeout(function () { stampNow(); if (!held()) later1(Math.max(PUSH_MS, GAP_MS - (clock() - sent))); }, EDIT_MS);
    if (noted.unref) noted.unref();
  }
  function stampNow() { var c = conf(), st; if (!c || busy) return false; st = entries(); if (!st || !edit(st, env.load, now(c))) return false; env.save('syncDoc', st); return true; }
  function hidden() { if (!conf()) return; clearTimeout(noted); stampNow(); var st = entries(); if (!held() && (!st || Object.keys(st.p).length)) run(); }
  function shown() { if (conf() && !held() && clock() - looked > LOOK_MS / 3) run(true); }

  function forget() { ['sync', 'syncDoc', 'syncUndo'].forEach(env.drop); clearTimeout(timer); looked = 0; fails = 0; }
  // off on this device only. Settings stay as they are
  function off() { var p = conf() ? mine('leave').catch(function () { /* its key is forgotten here either way */ }) : Promise.resolve(); forget(); state.err = ''; tell(); return p; }
  function wipe() { return mine('wipe').then(function () { forget(); state.err = ''; tell(); }); }

  // ---------- joining ----------
  function undoCopy(st) {
    var raw = {}, m = {};
    KEYS.forEach(function (k) { var v = env.load(k); raw[k] = v === undefined ? null : v; });
    Object.keys(st.p).forEach(function (k) { m[k] = st.e[k][0]; });
    return { at: clock(), raw: raw, mine: m };
  }
  function device(j, code, k, salt, rev) { looked = 0; fails = 0; checkedSave('sync', { v: 1, dev: j.dev, key: j.key, code: code, k: k, salt: b64(salt), rev: rev, at: clock(), off: j.now - clock(), chars: j.chars, devices: j.devices }); }
  function begin(token) {   // the first device of a bundle
    var code = newCode(), salt = C().getRandomValues(new Uint8Array(16)), st = blank(), k;
    edit(st, env.first || env.load, clock());
    return keyOf(code, salt).then(function (x) { k = x; return lock(k, salt, parcel(st, clock())); }).then(function (doc) { return ask('join', 'Bearer ' + token, { new: 1, doc: doc }); }).then(function (j) {
      if (conf()) return discardJoin(j, true);   // another tab connected while we waited
      st.p = {};
      try { checkedSave('syncDoc', st); device(j, code, k, salt, j.rev); } catch (e) { env.drop('syncDoc'); return cancelJoin(j, true); }
      state.err = ''; looked = sent = clock(); tell();
      return code;
    });
  }
  // the code tried on the parcel: {k, doc} or an error 'code'
  function tryCode(code, doc) { var c = cleanCode(code), k; return keyOf(c, saltOf(doc)).then(function (x) { k = x; return unlock(k, doc); }).then(function (d) { return { code: c, k: k, d: d }; }); }
  // how many entries this device has that the bundle does not have, or has differently
  function apart(d) { var st = bring(env.load), R = (d && d.e) || {}; return Object.keys(st.e).filter(function (k) { return !R[k] || R[k].length < 2 || canon(R[k][1]) !== canon(st.e[k][1]); }).length; }
  // first: this device had just made the bundle. Nobody was shown its code, so it goes as well
  function discardJoin(j, first) {
    return ask(first ? 'wipe' : 'leave', 'Device ' + j.dev + '.' + j.key).catch(function () { /* best effort */ });
  }
  function cancelJoin(j, first) {
    return discardJoin(j, first).then(function () { throw new Error('storage'); });
  }
  // how: 'both' keeps what only this device has, 'theirs' leaves it out. Either way a copy of what was here stays for 30 days
  function join(token, got, doc, rev, how) {
    return ask('join', 'Bearer ' + token, {}).then(function (j) {
      if (conf()) return discardJoin(j);   // keep the other tab's connection and its undo copy
      var st = how === 'theirs' ? blank() : bring(env.load), undo, keys, all = {};
      KEYS.forEach(function (k) { all[k] = 1; });
      undo = undoCopy(blank());
      keys = merge(st, got.d);
      Object.keys(st.p).forEach(function (k) { undo.mine[k] = st.e[k][0] = j.now; });   // from here on as new as any other entry
      try { checkedSave('syncUndo', undo); } catch (e) { return cancelJoin(j); }
      try {
        if (how === 'theirs') { busy = true; KEYS.forEach(env.drop); busy = false; keys = all; }
        write(st, keys); checkedSave('syncDoc', st);
        device(j, got.code, got.k, saltOf(doc), rev);
      } catch (e) {
        forget(); restore(undo.raw, keys);
        return cancelJoin(j);
      }
      state.err = '';
      return run(true);
    });
  }
  function undoOf() { var u = env.load('syncUndo'); return obj(u) && obj(u.raw) && clock() - u.at < UNDO_MS ? u : null; }
  // back to before this device joined: what it brought goes from the other devices too, then it leaves and gets its old settings
  function undo() {
    var u = undoOf(), c = conf();
    if (!u || !c) return Promise.reject(new Error('off'));
    return (running || Promise.resolve()).then(function () {
      if (!current(c)) throw new Error('off');
      return run(true, u.mine);
    }).then(function (ok) {
      if (!ok) throw new Error(state.err || 'net');
      if (!current(c)) throw new Error('off');
      // Restore at disconnect. A late leave reply must never undo subsequent edits.
      var leaving = off(), keys = {}; busy = true;
      try { KEYS.forEach(function (k) { keys[k] = 1; if (u.raw[k] === null) env.drop(k); else env.save(k, u.raw[k]); }); env.applied(keys); } finally { busy = false; }
      tell();
      return leaving;
    });
  }

  var subs = [];
  function tell() { subs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } }); }
  function init(e) {
    env = e;
    var D = root.document, c = conf();
    if (c) { state.err = c.err || ''; state.until = c.until || 0; stampNow(); }
    if (D && root.addEventListener && !init.done) {
      init.done = true;
      if (env.sso() && env.sso().onMember) env.sso().onMember(function () { if (state.err === 'tier' && env.sso().member()) retry(); });
      D.addEventListener('visibilitychange', function () { if (D.hidden) hidden(); else shown(); });
      root.addEventListener('pagehide', hidden);
      root.addEventListener('online', function () { if (conf() && state.err === 'net') { keep({ hold: 0 }); run(true); } });
      // another tab changed something: this one reads it again, so that its next save does not undo it everywhere
      root.addEventListener('storage', function (x) {
        var k = String(x.key || '').replace(/^wcmap:/, '');
        if (k === 'sync') { if (!conf()) clearTimeout(timer); tell(); }
        if (!isKey[k] || !conf() || x.newValue === null) return;
        var o = {}; o[k] = 1; busy = true; try { env.applied(o); } finally { busy = false; }
      });
      setInterval(function () { if (!D.hidden && conf() && !held() && !running && clock() - looked > LOOK_MS) run(true); }, 60000);
    }
    if (!c) return;
    if (held()) later1(c.hold - clock(), true); else run(true);
  }
  function retry() { if (!conf()) return Promise.resolve(false); keep({ hold: 0 }); return run(true); }

  var X = { store: STORE, KEYS: KEYS, LISTS: LISTS, init: init, on: function (f) { subs.push(f); }, active: function () { return !!conf(); }, conf: conf, state: state, touched: touched, run: run, off: off, wipe: wipe, mine: mine, note: note, ask: ask,
    begin: begin, tryCode: tryCode, apart: apart, join: join, undo: undo, undoOf: undoOf, showCode: showCode, cleanCode: cleanCode, held: held, retry: retry, hidden: hidden, tell: tell, CODE_N: CODE_N,
    parts: { take: take, put: put, canon: canon, blank: blank, edit: edit, settle: settle, bring: bring, merge: merge, parcel: parcel, mark: mark, lock: lock, unlock: unlock, keyOf: keyOf, newCode: newCode, entries: entries, stampNow: stampNow, OLD: OLD } };
  return X;
});
