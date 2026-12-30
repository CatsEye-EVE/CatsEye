/* "The server is up" after the daily downtime (switch in the settings, wcmap:srvAlert, off until somebody turns it on).
   ESI /status answers with the moment the server started (start_time) and whether only CCP gets in (vip). An opening is a
   start this page has not seen before, open to everybody. While the server is down ESI answers 5xx, but it does so on
   other days too, and a copy of the last good answer can turn up in between: neither makes an opening by itself.
   Looks: once when the page opens, then from a minute after 11:00 UTC every 30 s (the answer is cached for 30 s), every
   60 s once downtime has lasted an hour, and every 3 min for the first 20 min after an opening, in case it goes down again.
   Outside of that nothing is asked. window.WCServerUp in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.WCServerUp = factory(root);
})(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';
  var URL_ = 'https://esi.evetech.net/latest/status/?datasource=tranquility';
  var MIN = 60000, DAY = 1440 * MIN, DT = 660 * MIN, TICK = 10000;
  var FIRST = MIN, SPREAD = 20000, FAST = 30000, SLOW = MIN, LONG = 60 * MIN, AFTER = 3 * MIN, WATCH = 20 * MIN;
  var FRESH = 30 * MIN;      // an opening longer ago than this is no news (the computer slept through it)
  var OLD = 20 * 60 * MIN;   // a start this long ago is the one before downtime
  var NONE = 120 * MIN;      // still the old start this long after 11:00 UTC: no downtime today
  function downtime(now) { return Math.floor((now - DT) / DAY) * DAY + DT; }   // the last 11:00 UTC

  // One page's view of the server, from born on. see(answer, now) takes {up, start, players}, {vip: true}, {err: true} (ESI
  // answers 5xx) or {} (no answer) and returns the opening to tell about, or null. next(now): when to ask again
  function watch(born, spread) {
    var known = 0, vip = 0, err = 0, lost = false, first = true, done = 0, last = 0, up = 0;
    function see(x, now) {
      var news = null, dt = downtime(now), old, since;
      last = now; first = false;
      if (!x.up) {
        lost = true; up = done = 0;
        if (x.vip) vip = now;
        if (x.err) err = now;
        return null;
      }
      old = now - x.start >= OLD;
      if (x.start !== known) {
        // the first good answer is what this page came to, not news, unless the page was here before the server
        since = Math.max(x.start, vip);
        if ((known || vip || (lost && x.start >= born) || (err && now - x.start < WATCH)) && !old && now - since < FRESH) news = { start: x.start, players: x.players };
        known = x.start;
      }
      up = x.start;
      if (now >= Math.max(dt, x.start) + (old ? NONE : WATCH) && now - Math.max(vip, err) >= WATCH) done = dt;
      if (!old) { vip = err = 0; lost = false; }
      return news;
    }
    function next(now) {
      var dt = downtime(now);
      if (first) return now;
      if (done === dt) return dt + DAY + FIRST + spread;
      return Math.max(dt + FIRST + spread, last + (up >= dt ? AFTER : now - dt < LONG ? FAST : SLOW));
    }
    return { see: see, next: next };
  }

  function read(json) {
    var start = json && Date.parse(json.start_time);
    if (!(start > 0)) return {};
    return json.vip === true ? { vip: true } : { up: true, start: start, players: json.players >= 0 ? +json.players : null };
  }

  // api: on(), get(url) as WCNet.publicJson, told() and tell(opening, again). told keeps the last opening an alert went out
  // for on this device: a second window that hears of it later shows it without another notification
  function start(api) {
    var w = null, busy = false, turn = 0;
    function look() {
      if (!api.on()) { w = null; return; }
      var now = Date.now(), nav = root.navigator;
      if (!w) w = watch(now, Math.floor(Math.random() * SPREAD));
      if (busy || (nav && nav.onLine === false) || now < w.next(now)) return;
      busy = true;
      var mine = w;
      return api.get(URL_).then(read, function (e) { return /^ESI 5\d\d$/.test(e && e.message) ? { err: true } : {}; }).then(function (x) {
        busy = false;
        if (mine !== w || !api.on()) return;   // switched off, or off and on again, in the meantime
        var news = w.see(x, Date.now());
        if (news) api.tell(news, api.told() === news.start);
      });
    }
    turn = setInterval(look, TICK);
    if (root.document) root.document.addEventListener('visibilitychange', look);
    if (root.addEventListener) root.addEventListener('online', look);
    look();
    return { look: look, stop: function () { clearInterval(turn); } };
  }
  return { URL: URL_, watch: watch, read: read, start: start, downtime: downtime };
});
