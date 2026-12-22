/* Whether a region is getting more dangerous: ships and capsules lost in ESI's last hour against the hours this device saw
   before, up to 24 hours back. ESI gives only the last hour, so with too few hours seen nothing is said.
   window.WCRiskTrend in a page, module.exports in Node. */
(function (root) {
  'use strict';
  var HOUR = 3600000, KEEP = 24 * HOUR, APART = 50 * 60000, FRESH = 130 * 60000, NEED = 3;

  function clean(hist, now) {
    return (Array.isArray(hist) ? hist : []).filter(function (h) {
      return h && h.at > now - KEEP - HOUR && h.at <= now + 5 * 60000 && h.r && typeof h.r === 'object';
    }).sort(function (a, b) { return a.at - b.at; });
  }
  // the history with this hour in it: totals {region id: ships and capsules lost}. The same hour is not counted twice
  function add(hist, at, totals, now) {
    var list = clean(hist, now);
    if (!(at > now - KEEP) || at > now + 5 * 60000) return list;
    if (list.some(function (h) { return Math.abs(h.at - at) < APART; })) return list;
    var r = {};
    Object.keys(totals).forEach(function (k) { if (totals[k] > 0) r[k] = totals[k]; });
    return list.concat([{ at: at, r: r }]).sort(function (a, b) { return a.at - b.at; }).slice(-24);
  }
  // -> {n: lost in the hour at `at`, base: the average of the hours before it, seen: how many of those,
  //     dir: 'up' | 'down' | 'same' | 'few' (not enough hours) | 'old' (that hour is long past)}
  function of(hist, id, at, n, now) {
    var past = clean(hist, now).filter(function (h) { return h.at <= at - APART && h.at > at - KEEP; });
    var out = { n: n || 0, base: 0, seen: past.length, dir: 'few' };
    if (!(at > 0) || now - at > FRESH) { out.dir = 'old'; return out; }
    if (past.length < NEED) return out;
    out.base = past.reduce(function (a, h) { return a + (h.r[id] || 0); }, 0) / past.length;
    // a change of half again or more, and more than hour-to-hour chance would give
    var gap = out.n - out.base, chance = Math.max(5, 2 * Math.sqrt(Math.max(out.base, out.n)));
    out.dir = gap >= chance && out.n >= out.base * 1.5 ? 'up' : -gap >= chance && out.n <= out.base / 1.5 ? 'down' : 'same';
    return out;
  }

  var api = { add: add, of: of, NEED: NEED };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WCRiskTrend = api;
})(typeof window !== 'undefined' ? window : this);
