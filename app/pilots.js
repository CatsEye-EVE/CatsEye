/* Every signed-in character at a glance: online, system, ship and jump fatigue (window.WCPilots).
   Only what each character already allowed is read. Characters are read a few at a time, and each one keeps its own
   state: a refused permission, an expired login or a failed read of one never holds back or blanks the others.
   No DOM and no storage; app/map.js shows the rows. */
(function (root) {
  'use strict';
  var GAP = 60000, FAT_GAP = 300000;               // a character's location and ship at most once a minute, fatigue every five
  var PARALLEL = 3, TIMEOUT = 20000;
  var BACKOFF = [60000, 120000, 300000, 600000];   // after a failed read, then the longest again
  var KEYS = ['loc', 'ship', 'fat'];

  // sso(): app/sso.js or null; changed(): a row changed; now() and later(fn, ms) are replaced in tests
  function create(env) {
    var now = env.now || Date.now, later = env.later || function (f, ms) { return setTimeout(f, ms); };
    var rows = new Map(), on = false, timer = 0, busy = 0, hold = 0;

    function blank(c) {
      return { id: c.id, name: c.name, bad: c.bad, can: {}, online: null, sys: 0, ship: 0, fat: null, at: 0, err: '',
        fails: 0, next: 0, fatNext: 0, task: null };
    }
    // the list follows the sign-ins: a character signed out is dropped with everything read for it
    function sync() {
      var A = env.sso(), list = A ? A.chars() : [], keep = new Map();
      list.forEach(function (c) {
        var r = rows.get(c.id), can = {};
        KEYS.forEach(function (k) { can[k] = !c.bad && A.enabled(k, c.id); });
        // another permission set, or a login that expired or came back: what was read no longer stands
        if (!r || r.bad !== c.bad || KEYS.some(function (k) { return r.can[k] !== can[k]; })) r = blank(c);
        r.name = c.name; r.bad = c.bad; r.can = can;
        keep.set(c.id, r);
      });
      rows = keep;
    }
    function reads(r) { return !r.bad && (r.can.loc || r.can.ship || r.can.fat); }
    function due(r, t) { return reads(r) && !r.task && r.next <= t; }

    function read(A, r) {
      var task = r.task = {}, base = '/characters/' + r.id + '/', opt = { char: r.id, timeout: TIMEOUT };
      var live = function () { return rows.get(r.id) === r && r.task === task; };
      var fail = null, until = Infinity, t0 = now();
      function get(path, take) {
        return Promise.resolve().then(function () { return A.esi(base + path, opt); }).then(function (x) {
          if (!live()) return;
          if (x.expires) until = Math.min(until, x.expires);
          take(x.body);
        }).catch(function (e) { fail = fail || e || new Error('read'); });
      }
      var jobs = [];
      if (r.can.loc) {
        jobs.push(get('online/', function (b) { r.online = !!(b && b.online); }));
        jobs.push(get('location/', function (b) { r.sys = +(b && b.solar_system_id) || 0; r.at = now(); }));
      }
      if (r.can.ship) jobs.push(get('ship/', function (b) { r.ship = +(b && b.ship_type_id) || 0; }));
      if (r.can.fat && r.fatNext <= t0) jobs.push(get('fatigue/', function (b) {
        r.fat = Date.parse((b && b.jump_fatigue_expire_date) || '') || 0;
        r.fatNext = now() + FAT_GAP;
      }));
      return Promise.all(jobs).then(function () {
        if (!live()) return;
        r.task = null;
        var t = now();
        if (fail) {
          r.err = fail.message === 'login' || fail.status === 401 || fail.status === 403 ? 'auth' : 'net';
          r.next = t + Math.max(BACKOFF[Math.min(r.fails, BACKOFF.length - 1)], fail.wait || 0);
          r.fails++;
          // ESI counts errors for the whole address, so every character waits when it asks for a pause
          if (fail.wait > 0) hold = Math.max(hold, t + fail.wait);
        } else {
          r.err = ''; r.fails = 0;
          r.next = Math.max(t + GAP, until === Infinity ? 0 : until);
        }
      });
    }

    // starts what is due, PARALLEL characters at a time; safe to call as often as wanted
    function tick() {
      clearTimeout(timer); timer = 0;
      if (!on) return;
      sync();
      var A = env.sso(), t = now(), next = Infinity;
      if (!A) return;
      rows.forEach(function (r) {
        if (busy < PARALLEL && hold <= t && due(r, t)) {
          busy++;
          read(A, r).then(function () { busy--; env.changed(); tick(); });
        }
        if (reads(r) && !r.task) next = Math.min(next, Math.max(r.next, hold));
      });
      if (next !== Infinity && busy < PARALLEL) timer = later(tick, Math.max(1000, next - t));
    }
    function start() { if (on) { tick(); return; } on = true; tick(); }
    function stop() { on = false; clearTimeout(timer); timer = 0; }

    // state: bad (login expired) | none (nothing allowed) | error | reading | on | off | part (no location permission)
    function stateOf(r) {
      if (r.bad) return 'bad';
      if (!reads(r)) return 'none';
      if (r.err && (r.can.loc ? r.online == null : !r.ship && r.fat == null)) return 'error';
      if (!r.can.loc) return r.ship || r.fat != null ? 'part' : 'reading';
      return r.online == null ? 'reading' : r.online ? 'on' : 'off';
    }
    function list() {
      sync();
      var t = now();
      return Array.from(rows.values()).map(function (r) {
        return { id: r.id, name: r.name, state: stateOf(r), sys: r.sys, ship: r.ship, fat: r.fat > t ? r.fat : 0, at: r.at,
          err: r.err, old: !!r.err && r.at > 0, retry: r.err ? Math.max(r.next, hold) : 0 };
      });
    }
    // permissions changed, or someone signed in or out
    function reset() { sync(); if (on) tick(); }
    return { start: start, stop: stop, tick: tick, reset: reset, list: list, running: function () { return on; } };
  }
  var api = { create: create, PARALLEL: PARALLEL, GAP: GAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCPilots = api;
}(typeof window !== 'undefined' ? window : this));
