// One map refresh at a time. A wake-up and a timer can fire in the same turn.
// Data age advances on success only. Provider-specific retry rules stay in live.js.
(function (root) {
  'use strict';
  function create(o) {
    var last = null, fullAt = null, buildAt = Date.now(), retryAt = 0;
    var active = null, pending = false, manual = false, reconnect = false, changed = false;
    var generation = 0, offline = !o.online();
    function due(at, interval, now) { return at == null || now < at || now - at >= interval; }
    function run() {
      if (active) return active.promise;
      if (!manual && (o.hidden() || !o.online())) return;
      var now = Date.now(), forced = manual;
      var full = forced || reconnect || fullAt == null || (!!o.desktop && due(fullAt, o.fullMs, now));
      var build = !o.desktop && due(buildAt, o.fullMs, now);
      if (!forced && !reconnect && !changed && now < retryAt) return;
      if (!full && !changed && !build && !due(last, o.lightMs, now)) return;
      var job = { full: full, generation: generation, settings: o.settings() };
      active = job;
      manual = reconnect = changed = pending = false;
      if (build) buildAt = now;
      if (full) o.begin(forced);
      job.promise = execute(job, build).finally(function () {
        active = null;
        if (pending) return run();
      });
      return job.promise;
    }
    async function execute(job, build) {
      var message = null;
      try {
        var result = await o.fetch(job.full, job.settings, build);
        if (job.generation !== generation) return;
        o.apply(result);
        last = Date.now();
        if (job.full) fullAt = last;
        retryAt = 0;
        message = result.kmErr ? ['rf.kmFail'] : null;
      } catch (e) {
        retryAt = Date.now() + o.lightMs;
        message = ['rf.fail', String((e && e.message) || e)];
      } finally {
        o.finish(job.full, message, job.generation !== generation);
      }
    }
    function request(reason) {
      if (reason === 'offline') {
        if (!offline) generation++;
        offline = reconnect = true;
        return;
      }
      if (reason === 'online' && offline) { offline = false; reconnect = true; }
      if (reason === 'manual' && !(active && active.full)) manual = true;
      if (reason === 'settings') changed = !active || JSON.stringify(active.settings) !== JSON.stringify(o.settings());
      if (active && (manual || reconnect || changed)) pending = true;
      return run();
    }
    return { request: request };
  }
  var api = { create: create };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WCRefreshSchedule = api;
})(this);
