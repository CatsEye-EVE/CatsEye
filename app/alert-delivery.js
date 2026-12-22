// In-page history belongs to each map. Coordinate only external dispatch attempts.
// Receipts contain a short-lived digest and channel bits, never text or webhook URLs.
(function (root) {
  'use strict';
  var STORE = 'wcmap:alertReceipts', TTL = 90000, LIMIT = 256;
  // allow(alert, 'os' | 'dc'): the kinds the user wants on that channel; without it everything goes out
  function create(env, hook, post, open, allow) {
    function may(a, way) { return !allow || allow(a, way) !== false; }
    var memory = [], local = [];
    function recent(rows, now) {
      return Array.isArray(rows) ? rows.filter(function (r) {
        return Array.isArray(r) && r.length === 3 && typeof r[0] === 'string' &&
          Number.isFinite(r[1]) && now >= r[1] && now - r[1] < TTL &&
          Number.isInteger(r[2]) && r[2] > 0 && r[2] <= 7;
      }).slice(-LIMIT) : [];
    }
    function system(a, title) {
      var opt = { body: a.body, tag: 'catseye-' + a.key, icon: 'assets/icon-192.png' };
      try {
        var n = new env.Notification(title, opt);
        n.onclick = function () {
          if (env.wcDesktop && env.wcDesktop.window) env.wcDesktop.window('focus');
          else env.focus();
          open(a);
          n.close();
        };
      } catch (e) {
        var sw = env.navigator.serviceWorker;
        if (!sw) return false;
        sw.getRegistration().then(function (r) {
          if (r) return r.showNotification(title, opt);
        }).catch(function () { /* the worker may have shut down */ });
      }
      return true;
    }
    async function send(a) {
      if (a.quiet) return;
      var dest = may(a, 'dc') && hook(), here = may(a, 'os'), desk = here && env.wcDesktop, os = here && env.Notification && env.Notification.permission === 'granted';
      if (!dest && !(desk && desk.window) && !os) return;
      var id = JSON.stringify([a.key, a.eventId]), shared = false;
      try {
        var bytes = await env.crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
        id = Array.from(new Uint8Array(bytes), function (v) { return v.toString(16).padStart(2, '0'); }).join('');
        shared = true;
      } catch (e) { /* unavailable crypto: use page memory only */ }
      var started = false;
      function dispatch() {
        started = true;
        var now = Date.now(), rows = recent(shared ? memory : local, now);
        if (shared) {
          try {
            var saved = recent(JSON.parse(env.localStorage.getItem(STORE)), now).filter(function (r) {
              return /^[0-9a-f]{64}$/.test(r[0]);
            });
            rows = rows.filter(function (r) { return !saved.some(function (s) { return s[0] === r[0]; }); }).concat(saved);
          }
          catch (e) { /* blocked storage or corrupt record */ }
        }
        var row = rows.find(function (r) { return r[0] === id; });
        var sent = row ? row[2] : 0, before = sent;
        var title = a.title + (a.tag ? ' · ' + a.tag : '');
        if (!(sent & 1) && dest && dest === hook()) {
          try { post(title, a.body, a.url); sent |= 1; } catch (e) { /* independent channels */ }
        }
        if (!(sent & 2) && desk && desk.window) {
          try { desk.window('flash'); sent |= 2; } catch (e) { /* closed */ }
        }
        if (!(sent & 4) && os && env.Notification.permission === 'granted') {
          try { if (system(a, title)) sent |= 4; } catch (e) { /* unavailable */ }
        }
        if (sent === before) return;
        if (row) row[2] = sent;
        else rows.push([id, now, sent]);
        if (!shared) { local = rows.slice(-LIMIT); return; }
        memory = rows.slice(-LIMIT);
        try { env.localStorage.setItem(STORE, JSON.stringify(memory)); }
        catch (e) { /* storage full */ }
      }
      // Never hold the lock while waiting for a webhook, a worker or a click.
      try {
        if (shared && env.navigator.locks) return await env.navigator.locks.request(STORE, dispatch);
      } catch (e) { if (started) return; }
      dispatch();
    }
    return { send: send };
  }
  var api = { create: create };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WCAlertDelivery = api;
})(this);
