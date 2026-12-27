/* Once a day this device says "one more" to the store of the daily numbers (server/reports, come()), so the owner sees how many
   use the app each day (app/admin-days.js). Sent: the day, web or app, the page language, the version, whether it is the first time
   this week, this month or ever, and the number the online counter shows. No id of any kind: what was counted already is
   remembered here, on the device, and never told.
   Counted is a page that was on the screen for STAY ms, on days as the owner reads them (they turn at midnight in Korea).
   Switched off with the online counter (wcmap:noCount): then nothing is sent. window.WCDaily in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.WCDaily = factory(root);
})(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';
  var STORE = 'https://catseye-reports.evecatseye.workers.dev';
  var DAY = 86400000, KST = 32400000, STEP = 5000, STAY = 20000, WAIT = 75000, AGAIN = 1800000;   // WAIT: for the online counter's first number
  function dayOf(ms) { return Math.floor((ms + KST) / DAY); }
  function week(d) { return Math.floor((d + 3) / 7); }   // from Monday: day 0 was a Thursday
  function month(d) { return new Date(d * DAY).toISOString().slice(0, 7); }
  // 1: the first time this week, 2: this month, 4: ever. last: the day counted before, 0 for none
  function first(last, d, fresh) { return (last && week(last) === week(d) ? 0 : 1) + (last && month(last) === month(d) ? 0 : 2) + (fresh ? 4 : 0); }

  // api: load, save, stat() "ko 5.13.0 web", online() the counter's number or null, fresh: nothing of the app was kept here yet
  function start(api) {
    var nav = root.navigator || {}, loc = root.location || {}, doc = root.document;
    if (nav.webdriver || !root.fetch || (/^https?:$/.test(loc.protocol) && /^(localhost|127\.|\[::1\])/.test(loc.hostname))) return null;
    function kept() { var v = api.load('daily', null); return v && typeof v === 'object' ? v : {}; }
    if (api.fresh && !kept().d) api.save('daily', { n: 1 });   // whoever leaves at once and comes back later is still new
    var seen = 0, at = Date.now(), shown = !doc.hidden, today = dayOf(at), next = 0;
    function look(leaving) {
      var now = Date.now(), d = dayOf(now), was = kept(), gone = leaving === true || doc.hidden, n;
      if (d !== today) { today = d; seen = 0; next = 0; } else if (shown) seen += Math.max(0, Math.min(now - at, 2 * STEP));
      at = now; shown = !gone;
      if (was.d === d || now < next || seen < STAY || api.load('noCount', false) === true) return;
      n = api.online();
      if (n == null && seen < WAIT && !gone) return;
      function reserve() {
        was = kept();
        if (was.d !== d && now >= next && !api.load('noCount', false)) return send(was, d, n, now, false);
      }
      // one tab at a time. A page that is going away cannot wait for its turn
      if (nav.locks && !gone) nav.locks.request('wcmap:daily', reserve).catch(function () {});
      else reserve();
    }
    function send(was, d, n, now, retry) {
      var s = String(api.stat()).split(' ');
      api.save('daily', { d: d });
      if (kept().d !== d) { stop(); return; }   // nothing can be kept here: the same visitor would count again and again
      var no = function () { if (kept().d === d) api.save('daily', was); };
      next = now + AGAIN;
      return root.fetch(STORE + '/day', { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', body: JSON.stringify({ d: d, a: s[2], l: s[0], v: s[1], f: first(was.d || 0, d, !!was.n), n: n || 0 }) })
        .then(function (r) {
          if (r.status === 409 && !retry) return r.json().then(function (j) {
            if (kept().d !== d) return;
            no();   // the store counted nothing. Use the previous visit for the first-time bits
            if (!Number.isInteger(j.d)) return;
            // counted there already: the clock here is ahead, so it is asked again in half an hour
            if (was.d !== j.d && !api.load('noCount', false)) return send(was, j.d, n, now, true);
          }, no);
          if (!r.ok && r.status !== 429 && r.status !== 400) no();
        }, no);
    }
    var timer = setInterval(look, STEP), leave = function () { look(true); };
    doc.addEventListener('visibilitychange', look);
    root.addEventListener('pagehide', leave);
    function stop() { clearInterval(timer); doc.removeEventListener('visibilitychange', look); root.removeEventListener('pagehide', leave); }
    return { look: look, stop: stop };
  }
  return { start: start, first: first, dayOf: dayOf, store: STORE, STAY: STAY, WAIT: WAIT, AGAIN: AGAIN };
});
