// Activity at a chosen EVE hour. All rates use observed samples, including
// zeroes. No API calls per system. See tools/build_hours.py for the wire format.
(function (root) {
  'use strict';
  var HOUR = 3600000;
  var weights = { pvp: 20, losses: 20, npc: 25, jumps: 20, sov: 10, crab: 5 };
  var caps = { losses: 4, npc: 400, jumps: 120, crab: 0.3 };
  function count(x) { return Number.isSafeInteger(x) && x >= 0; }
  function valid(d, now) {
    return !!(d && d.v === 1 && d.days === 28 && count(d.kmDays) && d.kmDays > 0 && d.kmDays <= d.days &&
      /^\d{4}-\d\d-\d\d$/.test(d.kmEnd) && Date.parse(d.kmEnd) <= now &&
      Array.isArray(d.latest) && d.latest.length === 24 && Array.isArray(d.n) && d.n.length === 24 &&
      d.n.some(Boolean) && d.n.every(function (n, h) {
        var last = d.latest[h];
        return count(n) && n <= d.days && count(last) && (n ? last % 24 === h && last * HOUR <= now : !last);
      }) && d.s && !Array.isArray(d.s) && Object.keys(d.s).length &&
      Object.keys(d.s).every(function (id) {
        var row = d.s[id];
        return /^\d+$/.test(id) && Array.isArray(row) && row.length === 120 &&
          row.every(function (v, i) { return count(v) && (i % 5 !== 3 || v <= d.kmDays); });
      }));
  }
  function usable(d, h, now) {
    return !!(d && d.n[h] && now - Math.max.apply(null, d.latest) * HOUR < 72 * HOUR &&
      now - d.latest[h] * HOUR < 7 * 24 * HOUR && now - Date.parse(d.kmEnd) < 120 * HOUR);
  }
  // Minutes in [hour, hour + 1) that overlap the current hub window, even
  // when that window spans midnight. No window means no inferred bonus.
  function overlap(sov, hour) {
    if (!sov || !count(sov.vs) || !count(sov.ve) || sov.vs >= 1440 || sov.ve >= 1440) return 0;
    var start = sov.vs, end = sov.ve + (sov.ve < start ? 1440 : 0);
    function minutes(t) { return Math.max(0, Math.min(t + 60, end) - Math.max(t, start)); }
    return minutes(hour * 60) + minutes(hour * 60 + 1440);
  }
  function scaled(rate, key) {
    return weights[key] * Math.min(1, Math.log1p(rate) / Math.log1p(caps[key]));
  }
  function measure(d, s, hour) {
    var r = d.s[s.id], n = d.n[hour], i = hour * 5;
    if (!r || !n) return null;
    var losses = r[i] / n, npc = r[i + 1] / n, jumps = r[i + 2] / n, pvp = r[i + 3], crab = r[i + 4];
    var minutes = overlap(s.sov, hour);
    var score = weights.pvp * Math.min(1, 2 * pvp / d.kmDays) +
      scaled(losses, 'losses') + scaled(npc, 'npc') + scaled(jumps, 'jumps') +
      scaled(crab / d.kmDays, 'crab');
    // A scheduled vulnerability window alone is not evidence of activity.
    if (score > 0) score += weights.sov * minutes / 60;
    return { losses: losses, npc: npc, jumps: jumps, pvp: pvp, crab: crab, minutes: minutes,
      score: score > 0 ? Math.max(1, Math.round(score)) : 0 };
  }
  // Compute once on arrival, hour change or a new sovereignty snapshot.
  function project(d, systems, hour, now) {
    if (!usable(d, hour, now)) return null;
    var max = 1, values = Object.create(null);
    systems.forEach(function (s) {
      var m = measure(d, s, hour);
      if (!m) return;
      values[s.id] = m;
      max = Math.max(max, m.score);
    });
    return { values: values, max: max };
  }

  // One lazy download for all 24 hours. Keep the last good response on
  // outages. The UI checks each hour's real age before displaying it.
  function create(read) {
    var data = null, pending = null, next = 0, failed = false;
    function refresh(now) {
      if (pending || now < next) return pending;
      var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 25000);
      pending = Promise.resolve().then(function () { return read(ctl.signal); }).then(function (result) {
        var d = result && result.body || result;
        if (!valid(d, now) || (data && (Math.max.apply(null, d.latest) < Math.max.apply(null, data.latest) ||
            d.kmEnd < data.kmEnd))) throw new Error('Invalid or older ET data');
        data = d; failed = false; next = result.body ? Math.min(result.until, now + HOUR) : now + HOUR;
      }).catch(function () { failed = true; next = now + 5 * 60000; }).finally(function () {
        clearTimeout(timer); pending = null;
      });
      return pending;
    }
    return { refresh: refresh, data: function () { return data; }, failed: function () { return failed; } };
  }
  var api = { weights: weights, measure: measure, project: project, overlap: overlap, valid: valid, usable: usable, create: create };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WCEtHours = api;
})(this);
