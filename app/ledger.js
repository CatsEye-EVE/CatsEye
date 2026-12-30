/* Records kept on this device for longer than ESI keeps them. window.WCLedger in a page, module.exports in Node.
   ESI hands out a character's market transactions and wallet journal for about 30 days only; each read is added here
   (IndexedDB 'catseye-ledger', one value per key), so the trade history grows for as long as the page is opened at
   least once a month. Keys: 'tx:<character>' and 'fee:<character>' (rows newest first, by ESI id), 'nw' (one total a
   day per character: [{d: yyyymmdd, c: {id: [items + escrow, balance]}}]) and 'meta' ({chars: {id: {name, n: rows kept,
   cover, fcover}}}). cover / fcover: the spans of time read whole, as [from, to] in ms: a read at T covers T - 29 days to T
   (one day short of ESI's 30, to claim nothing ESI may already have dropped), or from its oldest row when ESI sent a
   full page (TX_PAGE rows). The holes between spans are what was lost while the page stayed closed for over a month.
   A backup file carries all of it plus the lists and settings in LOCAL; reading one back merges, never replaces.
   Everything is kept for three years (KEEP_DAYS): older trades, fees, net worth days and covered spans are dropped
   when the next read is merged. Once something is kept, the browser is asked once a visit not to clear this site's
   storage when space runs low (navigator.storage.persist; Firefox asks the player, Chrome decides by itself);
   stats().safe says what it answered.
   Without IndexedDB (some private windows) everything still works for the session, and nothing is kept. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCLedger = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DB = 'catseye-ledger', STORE = 'kv', DAY = 864e5, SPAN = 29 * DAY, TX_PAGE = 2500;
  var KEEP_DAYS = 1096, KEEP_MS = KEEP_DAYS * DAY, NW_KEEP = KEEP_DAYS;   // three years, a leap day included
  var KIND = "Cat's Eye backup", BACKUP_V = 1, FILE_MAX = 64 * 1024 * 1024;
  // lists merged with what this device has; settings taken only when this device has none
  var LOCAL = { lists: ['mktWatch', 'mktMine', 'routes', 'follows', 'haulTrips'], sets: ['mktFees', 'mktHaul', 'haulTrip', 'alertWays', 'bmAlert', 'nearAlert', 'nearRange', 'foAlert', 'foRange', 'fightAlert', 'fightMin', 'mineAlert', 'srvAlert',
    'homes', 'tickers', 'pi', 'gankFit', 'gankAby', 'gankCargo', 'gankSec', 'apIn', 'apCfg', 'refine', 'lpCfg', 'saleCfg', 'reIn', 'oreNeed', 'shipKg', 'dock', 'dockCoal', 'whsites', 'jdc', 'ship'], marks: 'bm' };
  // bookmarks and avoided systems ({items: {system: row}, avoid: [], area: []}): this device's own rows stay as they are
  function mergeMarks(mine, other) {
    var obj = function (x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }, a = obj(mine), b = obj(other);
    var items = Object.assign({}, obj(a.items)), add = 0;
    Object.keys(obj(b.items)).forEach(function (id) {
      var x = b.items[id];
      if (!/^\d{1,10}$/.test(id) || items[id] || !x || typeof x !== 'object') return;
      items[id] = { c: /^#[0-9a-f]{3,8}$/i.test(x.c) ? x.c : '#8f8c86', n: String(x.n || '').slice(0, 200), t: +x.t || 0, d: x.d ? 1 : 0 };
      if (+x.y > 0) items[id].y = +x.y;
      add++;
    });
    var join = function (p, q, ok) {
      var out = Array.isArray(p) ? p.slice() : [];
      (Array.isArray(q) ? q : []).forEach(function (v) { if (ok(v) && out.indexOf(v) < 0) { out.push(v); add++; } });
      return out;
    };
    var avoid = join(a.avoid, b.avoid, function (v) { return typeof v === 'number' && v > 0; });
    var area = join(a.area, b.area, function (v) { return /^(low|null|ins|[cr]\d{1,10})$/.test(v); });
    return { add: add, v: { items: items, avoid: avoid, area: area } };
  }

  // ---------- storage: IndexedDB, or a Map for the session (and for tests) ----------
  function memStore() {
    var m = {};
    return {
      kept: false,
      get: function (k) { return Promise.resolve(m[k] === undefined ? undefined : JSON.parse(m[k])); },
      put: function (k, v) { m[k] = JSON.stringify(v); return Promise.resolve(); }
    };
  }
  function idbStore(idb) {
    var dbP = new Promise(function (ok, no) {
      var r = idb.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { no(r.error); };
      r.onblocked = function () { no(new Error('blocked')); };
    });
    function run(keys, edit, snapshot) {
      return dbP.then(function (db) {
        return new Promise(function (ok, no) {
          var tr = db.transaction(STORE, edit ? 'readwrite' : 'readonly'), s = tr.objectStore(STORE), data = {}, left = keys.length;
          tr.oncomplete = function () { ok(data); };
          tr.onabort = function () { no(tr.error || new Error('idb')); };
          keys.forEach(function read(k) {
            var r = s.get(k);
            r.onsuccess = function () {
              data[k] = r.result;
              if (snapshot && k === 'meta') {
                // Queue every character in the same readonly transaction as the index.
                backupKeys(data.meta).forEach(function (key) { left++; read(key); });
              }
              // Queue writes in the last read callback, while the transaction is still active.
              if (--left || !edit) return;
              try {
                var writes = edit(data);
                Object.keys(writes).forEach(function (key) { s.put(writes[key], key); });
              } catch (e) { tr.abort(); no(e); }
            };
          });
        });
      });
    }
    return {
      kept: true, ready: dbP,
      get: function (k) { return run([k]).then(function (data) { return data[k]; }); },
      snapshot: function () { return run(['meta', 'nw'], null, true); },
      update: run
    };
  }
  function update(keys, edit) {
    if (store.update) return store.update(keys, edit);
    // Memory stores can also be shared by two pages in tests.
    var s = store, p = (s.chain || Promise.resolve()).then(function () {
      var data = {};
      return Promise.all(keys.map(function (k) { return s.get(k).then(function (v) { data[k] = v; }); })).then(function () {
        var writes = edit(data);
        return Promise.all(Object.keys(writes).map(function (k) { return s.put(k, writes[k]); }));
      });
    });
    s.chain = p.catch(function () {});
    return p;
  }
  var pending = null;
  function kept() { return !!(store && store.kept && !pending); }
  var store = null, readyP = null, meta = { chars: {} }, nwMem = null, nwLate = false, chain = Promise.resolve(), clock = Date.now, safe = null, safeP = null;
  // clock: the time the three years are counted back from (tests pass a fixed one)
  function use(s, now) { store = s; pending = null; readyP = null; meta = { chars: {} }; nwMem = null; nwLate = false; chain = Promise.resolve(); clock = now || Date.now; safe = null; safeP = null; }
  function ready() {
    if (readyP) return readyP;
    if (!store) {
      var idb = null;
      try { idb = typeof indexedDB !== 'undefined' ? indexedDB : null; } catch (e) { idb = null; }
      store = idb ? idbStore(idb) : memStore();
    }
    var s = store;
    readyP = (s.ready || Promise.resolve()).then(function () { return Promise.all([s.get('meta'), s.get('nw')]); })
      .catch(function () { if (store === s) store = memStore(); return [null, null]; })
      .then(function (r) {
        meta = r[0] && r[0].chars ? r[0] : { chars: {} };
        nwMem = Array.isArray(r[1]) ? r[1] : [];
        return api;
      });
    return readyP;
  }
  // writes one after another, so two reads of the same character never interleave
  function serial(fn) { var p = chain.then(fn); chain = p.catch(function () {}); return p; }

  // ---------- pure helpers (exported for tests) ----------
  // rows of the same character by id, newest first; add wins over old (ESI may correct a row)
  function mergeRows(old, add) {
    var by = {}, n = 0;
    (old || []).forEach(function (r) { by[r.id] = r; });
    (add || []).forEach(function (r) { if (!(r.id in by)) n++; by[r.id] = r; });
    var rows = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.at - a.at || b.id - a.id; });
    return { rows: rows, added: n };
  }
  // spans [from, to] joined where they touch or overlap, oldest first
  function joinSpans(list) {
    var s = (list || []).filter(function (x) { return Array.isArray(x) && x[1] >= x[0]; }).map(function (x) { return [+x[0], +x[1]]; })
      .sort(function (a, b) { return a[0] - b[0]; }), out = [];
    s.forEach(function (x) {
      var l = out[out.length - 1];
      if (l && x[0] <= l[1] + 1) l[1] = Math.max(l[1], x[1]); else out.push(x);
    });
    return out;
  }
  // the span one read covers: back to 29 days before it, or only to its oldest row when ESI sent a full page
  function spanOf(at, rows, full) {
    var from = at - SPAN;
    if (full && rows.length) from = Math.max(from, Math.min.apply(null, rows.map(function (r) { return r.at; })));
    return [from, at];
  }
  // the holes between covered spans, [from, to]
  function holes(spans) {
    var s = joinSpans(spans), out = [];
    for (var i = 1; i < s.length; i++) out.push([s[i - 1][1], s[i][0]]);
    return out;
  }
  // ---------- three years kept ----------
  function dayNum(ms) { var d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function cutRows(rows, now) { var from = now - KEEP_MS; return (rows || []).filter(function (r) { return r.at >= from; }); }
  function cutSpans(spans, now) {
    var from = now - KEEP_MS;
    return (spans || []).filter(function (x) { return x[1] >= from; }).map(function (x) { return [Math.max(x[0], from), x[1]]; });
  }
  function cutNw(list, now) { var from = dayNum(now - KEEP_MS); return (list || []).filter(function (e) { return e && e.d >= from; }).slice(-NW_KEEP); }
  // asks the browser once a visit to keep this site's storage (only when there is something kept); true, false, or
  // null where the browser has no such question (the desktop app's storage is never cleared by itself)
  function protect() {
    if (safeP) return safeP;
    var sm = null;
    try { sm = typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist ? navigator.storage : null; } catch (e) { sm = null; }
    if (!sm || !store || !store.kept) return Promise.resolve(safe);
    safeP = Promise.resolve().then(function () { return sm.persisted ? sm.persisted() : false; })
      .then(function (p) { return p || sm.persist(); })
      .then(function (p) { safe = !!p; return safe; }, function () { safe = false; return safe; });
    return safeP;
  }
  // net worth days merged: a day this side has keeps its numbers, a character it lacks comes from the other side
  function mergeNw(mine, other) {
    var by = {};
    (mine || []).forEach(function (e) { if (e && e.d > 0 && e.c) by[e.d] = { d: e.d, c: Object.assign({}, e.c) }; });
    (other || []).forEach(function (e) {
      if (!e || !(e.d > 0) || !e.c || typeof e.c !== 'object') return;
      var x = by[e.d] || (by[e.d] = { d: e.d, c: {} });
      Object.keys(e.c).forEach(function (id) { if (!x.c[id] && Array.isArray(e.c[id])) x.c[id] = e.c[id].slice(0, 2).map(function (v) { return +v || 0; }); });
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return a.d - b.d; }).slice(-NW_KEEP);
  }
  function txRow(x) {
    return { id: +x.id, at: +x.at, type: +x.type, qty: +x.qty || 0, price: +x.price || 0, buy: !!x.buy, loc: +x.loc || 0, client: +x.client || 0, personal: !!x.personal };
  }
  function feeRow(x) { return { id: +x.id, at: +x.at, kind: x.kind === 'broker' ? 'broker' : 'tax', v: +x.v || 0 }; }
  function goodTx(x) { return x && isFinite(x.id) && x.id > 0 && x.at > 0 && x.type > 0; }
  function goodFee(x) { return x && isFinite(x.id) && x.id > 0 && x.at > 0 && (x.kind === 'tax' || x.kind === 'broker'); }

  // ---------- the wallet: this read added to what is kept, and everything kept for these characters ----------
  // Retry unsaved characters together with the next read, even if ESI no longer returns their rows.
  function mergePending(data, m, writes) {
    if (pending) pending.ids.forEach(function (id) {
      var prev = pending.rows.meta.chars[id], c = m.chars[id] || (m.chars[id] = { name: prev.name });
      c.cover = joinSpans((c.cover || []).concat(prev.cover));
      c.fcover = joinSpans((c.fcover || []).concat(prev.fcover));
      ['tx:', 'fee:'].forEach(function (prefix) {
        var k = prefix + id;
        data[k] = writes[k] = mergeRows(data[k], pending.rows[k]).rows;
      });
      c.n = data['tx:' + id].length;
    });
  }
  function walletUpdate(ids, restore, edit) {
    var keys = ['meta'], writes = {};
    if (restore) keys.push('nw');
    ids = ids.map(String);
    if (pending) pending.ids.forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    ids.forEach(function (id) { keys.push('tx:' + id, 'fee:' + id); });
    return update(keys, function (data) {
      var m = data.meta || { chars: {} };
      mergePending(data, m, writes);
      edit(data, m, writes);
      writes.meta = m;
      return writes;
    }).then(function () {
      meta = writes.meta; pending = null;
      if (writes.nw) nwMem = writes.nw;
    }, function (e) {
      if (!writes.meta || restore) throw e;
      meta = writes.meta; pending = { ids: ids, rows: writes };
    });
  }
  // w: WCAssets.wallet()'s result (chars, tx and fees with .char, feeOk, at). Resolves to
  // {tx, fees, chars: {id: {first, cover, fcover, gaps}}, kept: whether it stays after the page closes}
  function mergeWallet(w) {
    return ready().then(function () {
      return serial(function () {
        var ok = (w.chars || []).filter(function (c) { return c.state === 'ok'; });
        var tx = [], fees = [], info = {};
        return walletUpdate(ok.map(function (c) { return c.id; }), false, function (old, meta, writes) {
          ok.forEach(function (c) {
            var m = meta.chars[c.id] || (meta.chars[c.id] = { cover: [], fcover: [] });
            m.name = c.name;
            var mine = (w.tx || []).filter(function (x) { return x.char === c.id; }).map(txRow);
            var t = mergeRows(old['tx:' + c.id], mine);
            t.rows = cutRows(t.rows, w.at);
            m.cover = cutSpans(joinSpans((m.cover || []).concat([spanOf(w.at, mine, mine.length >= TX_PAGE)])), w.at);
            m.n = t.rows.length;
            writes['tx:' + c.id] = t.rows;
            var f = { rows: old['fee:' + c.id] || [] };
            if (w.feeOk && w.feeOk[c.id]) {
              var got = (w.fees || []).filter(function (x) { return x.char === c.id && goodFee(x); }).map(feeRow);
              f = mergeRows(f.rows, got);
              m.fcover = joinSpans((m.fcover || []).concat([spanOf(w.at, got, false)]));
            }
            f.rows = cutRows(f.rows, w.at);
            m.fcover = cutSpans(m.fcover || [], w.at);
            writes['fee:' + c.id] = f.rows;
            t.rows.forEach(function (r) { var x = Object.assign({}, r); x.char = c.id; tx.push(x); });
            f.rows.forEach(function (r) { var x = Object.assign({}, r); x.char = c.id; fees.push(x); });
            info[c.id] = { first: m.cover.length ? m.cover[0][0] : w.at, cover: m.cover, fcover: m.fcover || [], gaps: holes(m.cover) };
          });
        }).then(function () {
          tx.sort(function (a, b) { return b.at - a.at || b.id - a.id; });
          if (ok.length) protect();
          return { tx: tx, fees: fees, chars: info, kept: kept() };
        });
      });
    });
  }

  // ---------- net worth days ----------
  function nw() { return nwMem; }   // null until ready()
  // nwLate: the last days are on the page only, writing them failed; a backup takes them from there
  // A live read edits the stored day in place. Lists supplied directly win for the characters they contain.
  function putNw(list) {
    function apply(old) { return cutNw(typeof list === 'function' ? list(old) : mergeNw(list, old), clock()); }
    if (nwMem) nwMem = apply(nwMem);   // the page draws at once; the merged list takes its place when it is written
    return ready().then(function () {
      return serial(function () {
        var days;
        return update(['nw'], function (data) {
          days = apply(data.nw || []);
          return { nw: days };
        }).then(function () { nwLate = false; }, function () {
          // The page also keeps the latest days in localStorage.
          nwLate = true;
          if (!days) days = apply(nwMem);
        }).then(function () { nwMem = days; return days; });
      });
    });
  }
  // the days this device had before 4.5.0 (localStorage, 120 days) join the kept ones once
  function adoptNw(local) {
    if (!local || !local.length) return ready().then(nw);
    return putNw(function (old) { return mergeNw(old, local); });
  }

  // ---------- what is kept, for the records panel ----------
  function stats() {
    return ready().then(function () {
      var ids = Object.keys(meta.chars), n = 0, first = 0;
      ids.forEach(function (id) {
        var m = meta.chars[id], c = m.cover || [];
        n += +m.n || 0;
        if (c.length && (!first || c[0][0] < first)) first = c[0][0];
      });
      return { tx: n, first: first, days: (nwMem || []).length, chars: ids.length, kept: kept(), keepDays: KEEP_DAYS, safe: safe };
    });
  }

  // ---------- backup file ----------
  function backupKeys(m) {
    var keys = [], ids = Object.keys(m && m.chars || {});
    if (pending) pending.ids.forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    ids.forEach(function (id) { keys.push('tx:' + id, 'fee:' + id); });
    return keys;
  }
  function snapshot() {
    if (store.snapshot) return store.snapshot();
    return store.get('meta').then(function (m) {
      var data = { meta: m };
      return Promise.all(['nw'].concat(backupKeys(m)).map(function (k) {
        return store.get(k).then(function (v) { data[k] = v; });
      })).then(function () { return data; });
    });
  }
  function backup(local, version) {
    return ready().then(function () {
      return serial(function () {
        return snapshot().then(function (data) {
          var index = data.meta || { chars: {} }, chars = {}, keep = {};
          mergePending(data, index, {});
          Object.keys(index.chars).forEach(function (id) {
            var m = index.chars[id];
            chars[id] = { name: m.name || '', cover: m.cover || [], fcover: m.fcover || [], tx: data['tx:' + id] || [], fees: data['fee:' + id] || [] };
          });
          LOCAL.lists.concat(LOCAL.sets, LOCAL.marks).forEach(function (k) { var v = local(k); if (v !== undefined && v !== null) keep[k] = v; });
          return { kind: KIND, v: BACKUP_V, at: new Date().toISOString(), app: version || '', ledger: { chars: chars }, nw: nwLate ? mergeNw(nwMem, data.nw) : mergeNw(data.nw, nwMem), local: keep };
        });
      });
    });
  }
  // a backup file read back: checked whole first, then merged. local(k) reads and local(k, v) writes this device's value
  function check(doc) {
    if (!doc || typeof doc !== 'object' || doc.kind !== KIND) return 'kind';
    if (!(doc.v >= 1) || doc.v > BACKUP_V) return 'version';
    if (!doc.ledger || typeof doc.ledger.chars !== 'object' || Array.isArray(doc.ledger.chars)) return 'shape';
    var bad = Object.keys(doc.ledger.chars).some(function (id) {
      var c = doc.ledger.chars[id];
      return !/^\d{1,12}$/.test(id) || !c || !Array.isArray(c.tx) || !Array.isArray(c.fees) || !Array.isArray(c.cover || []);
    });
    if (bad || (doc.nw && !Array.isArray(doc.nw)) || (doc.local && (typeof doc.local !== 'object' || Array.isArray(doc.local)))) return 'shape';
    return '';
  }
  function restore(doc, local) {
    var why = check(doc);
    if (why) return Promise.reject(new Error(why));
    return ready().then(function () {
      return serial(function () {
        var ids = Object.keys(doc.ledger.chars), got = { tx: 0, fees: 0, days: 0, local: 0 };
        return walletUpdate(ids, true, function (old, meta, writes) {
          ids.forEach(function (id) {
            var c = doc.ledger.chars[id], m = meta.chars[id] || (meta.chars[id] = { cover: [], fcover: [] });
            if (!m.name && typeof c.name === 'string') m.name = c.name.slice(0, 64);
            var now = clock(), t = mergeRows(old['tx:' + id], cutRows(c.tx.filter(goodTx).map(txRow), now)), f = mergeRows(old['fee:' + id], cutRows(c.fees.filter(goodFee).map(feeRow), now));
            t.rows = cutRows(t.rows, now); f.rows = cutRows(f.rows, now);
            got.tx += t.added; got.fees += f.added; m.n = t.rows.length;
            m.cover = cutSpans(joinSpans((m.cover || []).concat(c.cover || [])), now);
            m.fcover = cutSpans(joinSpans((m.fcover || []).concat(c.fcover || [])), now);
            writes['tx:' + id] = t.rows; writes['fee:' + id] = f.rows;
          });
          writes.nw = cutNw(mergeNw(old.nw, doc.nw || []), clock());
          got.days = writes.nw.length - (old.nw || []).length;
        }).then(function () {
          var L = doc.local || {};
          function saveLocal(k, v, count) {
            if (!count) return;
            if (local(k, v) === false) got.partial = true;
            else got.local += count;
          }
          LOCAL.lists.forEach(function (k) {
            if (!Array.isArray(L[k])) return;
            var mine = local(k), have = {}, out = Array.isArray(mine) ? mine.slice() : [];
            out.forEach(function (x) { have[JSON.stringify(x)] = 1; });
            L[k].forEach(function (x) { if (x === null || x === undefined) return; var s = JSON.stringify(x); if (!have[s]) { have[s] = 1; out.push(x); } });
            saveLocal(k, out, out.length - (Array.isArray(mine) ? mine.length : 0));
          });
          LOCAL.sets.forEach(function (k) {
            var cur = local(k);
            if (L[k] !== undefined && L[k] !== null && (cur === undefined || cur === null)) saveLocal(k, L[k], 1);
          });
          if (L[LOCAL.marks]) {
            var marks = mergeMarks(local(LOCAL.marks), L[LOCAL.marks]);
            saveLocal(LOCAL.marks, marks.v, marks.add);
          }
          protect(); return got;
        });
      });
    });
  }

  // ---------- CSV ----------
  function csvCell(v) {
    var s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = "'" + s;   // a cell a spreadsheet would run as a formula
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csv(head, rows) {
    return '\ufeff' + [head].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }

  var api = {
    ready: ready, use: use, memStore: memStore, mergeWallet: mergeWallet, nw: nw, putNw: putNw, adoptNw: adoptNw, stats: stats,
    backup: backup, restore: restore, check: check, csv: csv, csvCell: csvCell,
    mergeRows: mergeRows, joinSpans: joinSpans, spanOf: spanOf, holes: holes, mergeNw: mergeNw, mergeMarks: mergeMarks, cutRows: cutRows, cutSpans: cutSpans, cutNw: cutNw, protect: protect,
    LOCAL: LOCAL, KIND: KIND, SPAN: SPAN, TX_PAGE: TX_PAGE, FILE_MAX: FILE_MAX, NW_KEEP: NW_KEEP, KEEP_DAYS: KEEP_DAYS,
    kept: kept
  };
  return api;
});
