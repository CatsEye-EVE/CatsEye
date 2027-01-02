/* Cat's Eye network helper: fetch with a time limit. A request that never answers (a stalled ESI, GitHub or
   zKillboard connection) used to leave its promise pending for good, and with it a busy flag or a cached
   request, so the feature stayed stuck until a reload. WCNet.fetch aborts it after TIMEOUT_MS (or ms) without
   a response, which rejects like any network error. The limit covers the wait for the response, not the
   download of a large body. window.WCNet. */
(function (root) {
  'use strict';
  var TIMEOUT_MS = 20000, SDE = 'https://sde.evetech.net';
  function timedFetch(url, opt, ms) {
    if (typeof AbortController !== 'function' || (opt && opt.signal)) return root.fetch(url, opt);
    var ctl = new AbortController(), o = {}, k;
    for (k in opt || {}) if (Object.prototype.hasOwnProperty.call(opt, k)) o[k] = opt[k];
    o.signal = ctl.signal;
    var timer = setTimeout(function () { ctl.abort(); }, ms || TIMEOUT_MS);
    return root.fetch(url, o).then(function (r) { clearTimeout(timer); return r; },
      function (e) { clearTimeout(timer); throw e && e.name === 'AbortError' ? new Error('timeout') : e; });
  }
  // Public ESI and static data reads for the map and fight reports only. Never put authorization headers in this pool.
  var jobs = [], active = 0, pending = new Map(), cooldown = new Map();
  function defer(bucket, response) {
    var value = response.headers && response.headers.get('retry-after');
    var wait = value && /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value || '') - Date.now();
    cooldown.set(bucket, Math.max(cooldown.get(bucket) || 0, Date.now() + (wait > 0 ? wait : 60000)));
  }
  async function read(job) {
    if (cooldown.get(job.bucket) > Date.now()) throw new Error('ESI cooldown');
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, timer;
    var timeout = new Promise(function (_, reject) {
      timer = setTimeout(function () { reject(new Error('timeout')); if (ctl) ctl.abort(); }, TIMEOUT_MS);
    });
    try {
      var r = await Promise.race([root.fetch(job.url, Object.assign(ctl ? { signal: ctl.signal } : {}, job.fresh ? { cache: 'no-cache' } : null)), timeout]);
      if (r.status === 429 || r.status === 420) defer(job.bucket, r);
      if (!r.ok) throw new Error('ESI ' + r.status);
      return await Promise.race([r.json(), timeout]);
    } finally { clearTimeout(timer); }
  }
  function drain() {
    while (active < 4 && jobs.length) {
      let job = jobs.shift();
      active++;
      read(job).finally(function () { pending.delete(job.key); active--; drain(); }).then(job.ok, job.fail);
    }
  }
  // fresh: ask the server whether the browser's copy still holds. ESI lets a pilot's public record be kept for a day
  function publicJson(url, fresh) {
    var u = new URL(url), key = (fresh ? 'fresh ' : '') + url;
    if ((u.origin !== 'https://esi.evetech.net' && u.origin !== SDE) || u.username || u.password) return Promise.reject(new Error('unexpected origin'));
    if (pending.has(key)) return pending.get(key);
    var p = new Promise(function (ok, fail) { jobs.push({ url: url, key: key, fresh: fresh === true, bucket: u.pathname.split('/')[1], ok: ok, fail: fail }); });
    pending.set(key, p);
    drain();
    return p;
  }
  // One record of CCP's static data (https://sde.evetech.net). ESI dropped its static /universe routes (systems, types,
  // stargates and so on) at compatibility date 2026-11-19, the date the app asks with. The addresses only hold table
  // names and ids. Rejects like publicJson, also when there is no such record.
  function sde(table, id) {
    if (!/^[A-Za-z]+$/.test(table) || !(Number(id) > 0)) return Promise.reject(new Error('unexpected record'));
    return publicJson(SDE + '/tranquility/latest/' + table + '/' + Number(id) + '.json');
  }
  // Only these public, bounded reports can cross a page restart. No accounts, order books,
  // auth headers or per-player URL keys. A blocked or slow database must never prevent a read.
  var slots = /^(?:sov|fw|camp|kills|jumps|et-hours|heat|lprank)$/;
  var opening;
  function database() {
    if (!opening) opening = new Promise(function (resolve, reject) {
      var req = root.indexedDB.open('catseye-public-v1', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('reports'); };
      req.onerror = function () { reject(req.error); };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () { db.close(); opening = null; };
        db.onclose = function () { opening = null; };
        resolve(db);
      };
    }).catch(function () { return null; });
    return opening;
  }
  function record(key, value) {
    if (!slots.test(key)) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var timer = setTimeout(function () { done(null); }, 250);
      function done(x) { clearTimeout(timer); resolve(x); }
      database().then(function (db) {
        if (!db) return done(null);
        var tx = db.transaction('reports', value ? 'readwrite' : 'readonly');
        var store = tx.objectStore('reports'), req = store.get(key);
        tx.onabort = function () { done(null); };
        req.onsuccess = function () {
          var old = req.result;
          if (!value) return done(old);
          if (!old || !(old.got > value.got && old.got <= Date.now())) store.put(value, key);
        };
        if (value) tx.oncomplete = function () { done(null); };
      }).catch(function () { done(null); });
    });
  }
  async function recent(key, maxAge) {
    var row = await record(key), now = Date.now();
    return row && Number.isFinite(row.got) && Number.isFinite(row.until) && row.got <= now &&
      now < row.until && row.until - row.got <= maxAge ? row : null;
  }
  // Use the existing feature refresh periods, measured from the original download, never the read.
  async function report(key, url, valid, signal) {
    var age = key === 'lprank' ? 21600000 : 3600000;
    // An injected transport has a different data source, even when its URL is identical.
    var allowed = root.WCNet.fetch === timedFetch && /^(et-hours|heat|lprank)$/.test(key) &&
      (url === 'data/' + key + '.json' || url === 'https://catseye-eve.github.io/CatsEye/data/' + key + '.json');
    var old = allowed && await recent(key, age);
    if (old && valid(old.body)) return old;
    var got = Date.now(), r = await root.WCNet.fetch(url, signal ? {signal:signal, cache:'no-store'} : {});
    if (!r.ok) throw new Error(key + '.json ' + r.status);
    var body = await r.json();
    if (!valid(body)) throw new Error(key + '.json');
    var row = {body:body, got:got, until:got + age};
    if (allowed && !r.redirected && r.headers && !/private|no-store|no-cache/i.test(r.headers.get('cache-control') || '')) record(key, row);
    return row;
  }
  root.WCNet = { report: report, recent: recent, saveReport: record, fetch: timedFetch, publicJson: publicJson, sde: sde, TIMEOUT_MS: TIMEOUT_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCNet;
})(typeof window !== 'undefined' ? window : globalThis);
