// Feed rows are immutable inputs. Each update builds fresh groups for the
// map and alert evaluators, which cache results by array identity.
(function (root) {
  'use strict';
  function gates(rows, byId) {   // feed rows grouped by system, then by gate
    var by = {};
    rows.forEach(function (r) {
      var i = byId[r[3]];
      if (i == null) return;
      var c = by[i] = by[i] || {};
      (c[r[4]] = c[r[4]] || []).push({ t: r[2], p: r[5] != null ? [r[5], r[6], r[7]] : null, att: r[8], bubble: !!(r[9] & 1), pod: !!(r[9] & 2), sb: !!(r[9] & 4) });
    });
    var gateCamp = {};
    Object.keys(by).forEach(function (i) { gateCamp[i] = Object.keys(by[i]).map(function (sg) { return { sg: +sg, list: by[i][sg] }; }); });
    return gateCamp;
  }

  function ganks(rows, byId) {
    var gankBy = {};
    rows.forEach(function (r) {
      var i = byId[r[3]];
      if (i != null) (gankBy[i] = gankBy[i] || []).push({ id: r[1], t: r[2], ship: r[5], isk: r[6], att: r[7].length });
    });
    return gankBy;
  }

  function militia(rows, byId) {
    var fwFight = {};
    rows.forEach(function (r) {
      var i = byId[r[3]];
      if (i == null) return;
      var x = fwFight[i] = fwFight[i] || { n: 0, last: 0, isk: 0, lost: {}, sides: {}, kills: [] };
      x.n++; x.last = Math.max(x.last, r[2]); x.isk += r[7] || 0;
      if (r[4]) { x.lost[r[4]] = (x.lost[r[4]] || 0) + 1; x.sides[r[4]] = 1; }
      r[5].forEach(function (f) { x.sides[f] = 1; });
      x.kills.push({ id: r[1], t: r[2], ship: r[6], isk: r[7], vf: r[4] });
    });
    Object.keys(fwFight).forEach(function (k) { fwFight[k].kills.sort(function (a, b) { return b.t - a.t; }); });
    return fwFight;
  }

  function beacons(rows, byId, type, now) {
    var cut = now - 3600000, live = {};
    rows.forEach(function (r) {
      var i = byId[r[3]];
      if (r[4] === type && i != null && r[2] >= cut) (live[i] = live[i] || []).push(r);
    });
    return live;
  }

  // The gate graph is undirected. Search from all route systems together,
  // visiting each reachable system at most once, independent of gang count.
  function distances(starts, adj, max) {
    var distance = {}, queue = [];
    starts.forEach(function (i) {
      if (adj[i] && distance[i] == null) { distance[i] = 0; queue.push(i); }
    });
    for (var n = 0; n < queue.length; n++) {
      var i = queue[n], d = distance[i];
      if (d >= max) break;
      adj[i].forEach(function (j) {
        if (distance[j] == null) { distance[j] = d + 1; queue.push(j); }
      });
    }
    return distance;
  }

  function nearby(gangs, path, byId, adj, max, now) {
    var heads = [], out = [];
    gangs.forEach(function (g) {
      if (!g.path.length || now - g.last > 20 * 60000) return;
      var i = byId[g.path[g.path.length - 1].sys];
      if (i != null) heads.push({ g: g, i: i });
    });
    if (!heads.length || !path.length) return out;
    // For few heads and a long route, search from the smaller side.
    if (heads.length < path.length) {
      var goal = new Set(path), memo = new Map();
      heads.forEach(function (x) {
        if (!memo.has(x.i)) {
          var d = -1;
          if (goal.has(x.i)) d = 0;
          else {
            var reach = distances([x.i], adj, max);
            path.forEach(function (i) {
              if (reach[i] != null && (d < 0 || reach[i] < d)) d = reach[i];
            });
          }
          memo.set(x.i, d);
        }
        x.d = memo.get(x.i);
        if (x.d >= 0) out.push(x);
      });
    } else {
      var reach = distances(path, adj, max);
      heads.forEach(function (x) {
        if (reach[x.i] != null) { x.d = reach[x.i]; out.push(x); }
      });
    }
    return out.sort(function (a, b) { return a.d - b.d || b.g.last - a.g.last; });
  }

  var api = { gates: gates, ganks: ganks, militia: militia, beacons: beacons, distances: distances, nearby: nearby };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCLiveIntel = api;
}(typeof window !== 'undefined' ? window : this));
