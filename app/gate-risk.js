// Evaluate each kill against its own time window. Feed batches replace their
// arrays, so cached results can be keyed by the batch and expire on a boundary.
(function (root) {
  'use strict';
  var MINUTE = 60000, QUARTER = 15 * MINUTE, HALF = 30 * MINUTE, HOUR = 60 * MINUTE;
  var GATE_METRES = 300000;

  function gateSummary(g, info, now) {
    var chars = new Set(), recent = 0, expires = Infinity;
    var out = { sg: g.sg, n: 0, last: 0, att: 0, bubble: false, bubbleLast: 0, pods: 0, sb: 0, sbLast: 0, hot: false };
    g.list.forEach(function (k) {
      var age = now - k.t;
      if (!Number.isFinite(k.t) || age >= HOUR) return;
      if (info && info[1] != null && k.p) {
        var dx = k.p[0] - info[1], dy = k.p[1] - info[2], dz = k.p[2] - info[3];
        if (dx * dx + dy * dy + dz * dz > GATE_METRES * GATE_METRES) return;
      }
      expires = Math.min(expires, k.t + HOUR);
      out.n++; out.last = Math.max(out.last, k.t);
      k.att.forEach(function (c) { chars.add(c); });
      if (k.bubble) { out.bubble = true; out.bubbleLast = Math.max(out.bubbleLast, k.t); }
      if (k.pod) out.pods++;
      if (k.sb) { out.sb++; out.sbLast = Math.max(out.sbLast, k.t); }
      if (age < HALF) {
        expires = Math.min(expires, k.t + HALF);
        if (++recent >= 2 || k.sb) out.hot = true;
      }
      if (age < QUARTER && k.att.length >= 4 && new Set(k.att).size >= 4) {
        expires = Math.min(expires, k.t + QUARTER);
        out.hot = true;
      }
    });
    out.att = chars.size;
    return { gate: out, expires: expires };
  }

  function camps(rows, info, now) {
    var expires = Infinity, gates = [];
    rows.forEach(function (g) {
      var summary = gateSummary(g, info[g.sg], now);
      expires = Math.min(expires, summary.expires);
      if (summary.gate.n) gates.push(summary.gate);
    });
    gates.sort(function (a, b) { return b.last - a.last; });
    return { expires: expires, value: {
      gates: gates, status: gates.some(function (g) { return g.hot; }) ? 'camp' : gates.length ? 'recent' : '',
      sb: gates.reduce(function (last, g) { return Math.max(last, g.sbLast); }, 0),
      bubble: gates.some(function (g) { return g.hot && g.bubble; })
    } };
  }

  function ganks(rows, info, now) {
    var expires = Infinity;
    var list = rows.filter(function (g) {
      var age = now - g.t;
      if (!Number.isFinite(g.t) || age >= HOUR) return false;
      expires = Math.min(expires, g.t + (age < QUARTER ? QUARTER : age < HALF ? HALF : HOUR));
      return true;
    }).sort(function (a, b) { return b.t - a.t; });
    var hot = (list[0] && now - list[0].t < QUARTER) || (list[1] && now - list[1].t < HALF);
    return { expires: expires, value: { list: list, status: hot ? 'gank' : list.length ? 'recent' : '' } };
  }

  function create(info) {
    function memoize(evaluate) {
      var cache = new WeakMap(), empty = [];
      return function (rows, now) {
        rows = rows || empty;
        var result = cache.get(rows);
        if (!result || now < result.at || now >= result.expires) {
          result = evaluate(rows, info, now);
          result.at = now;
          cache.set(rows, result);
        }
        return result.value;
      };
    }
    return { camps: memoize(camps), ganks: memoize(ganks) };
  }
  var api = { create: create, gateSummary: gateSummary, gankHotMs: QUARTER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCGateRisk = api;
}(typeof window !== 'undefined' ? window : this));
