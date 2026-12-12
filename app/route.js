/* Cat's Eye routing core: the gate route search behind the map's shortest and safer routes, kept apart from
   app/map.js so it can be tested in Node (tests/route.test.js). No state of its own: the map hands in its graph.
   g = { S: systems (ds = security, poch = Pochven, noRoute, id), adj: gate neighbours by index,
         whAdj: wormhole links by index ({ to, hub, c, t }), thera: index of the Thera node (S.length) }.
   window.WCRoute. */
(function (root) {
  'use strict';
  function isHigh(S, i) { return i < S.length && S[i].ds >= 0.5 && !S[i].poch; }
  function heapPush(h, x) { h.push(x); var i = h.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; var tmp = h[p]; h[p] = h[i]; h[i] = tmp; i = p; } }
  function heapPop(h) {
    var top = h[0], last = h.pop();
    if (h.length) {
      h[0] = last; var i = 0;
      for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; var tmp = h[m]; h[m] = h[i]; h[i] = tmp; i = m; }
    }
    return top;
  }
  // safe: each lowsec/null/wormhole system entered costs 10,000 jumps, like the in-game "safer" setting.
  // useWh: true = Turnur and Thera links, 'thera' = Thera links only (the destination is Thera)
  function findRoute(g, a, b, safe, useWh, avoid, wAdj) {
    if (a < 0 || b < 0) return null;
    var S = g.S, adj = g.adj, THERA = g.thera, WA = wAdj || g.whAdj || [], none = [];
    function isHi(i) { return isHigh(S, i); }
    var N = S.length + 1, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), via = {}, viaT = {}, heap = [[0, a]];
    dist[a] = 0;
    // e: a wormhole edge; a chain edge of n jumps passes n - 1 wormhole space systems
    function relax(u, v, hub, e) {
      if (v < S.length && v !== b && (S[v].noRoute || (avoid && avoid.has(S[v].id)))) return;
      var nd = dist[u] + (e && e.c > 1 ? (e.c - 1) * (safe ? 10000 : 1) : 0) + (safe && !isHi(v) ? 10000 : 1);
      if (nd < dist[v]) { dist[v] = nd; prev[v] = u; if (hub) { via[v] = hub; viaT[v] = e && e.t; } else delete via[v]; heapPush(heap, [nd, v]); }
    }
    while (heap.length) {
      var top = heapPop(heap), u = top[1];
      if (top[0] > dist[u]) continue;
      if (u === b) break;
      var nb = u < S.length ? adj[u] : [];
      for (var j = 0; j < nb.length; j++) relax(u, nb[j], null);
      var wa = useWh ? (WA[u] || none) : none;
      for (var k = 0; k < wa.length; k++) if (useWh !== 'thera' || wa[k].hub === 'thera') relax(u, wa[k].to, wa[k].hub, wa[k]);
    }
    if (dist[b] === Infinity) return null;
    var path = [b];
    while (prev[path[path.length - 1]] >= 0) path.push(prev[path[path.length - 1]]);
    path.reverse();
    var legs = [], whJumps = 0, risky = 0, extra = 0;
    for (var n = 1; n < path.length; n++) {
      var x = path[n - 1], y = path[n];
      if (y !== THERA && !isHi(y)) risky++;
      if (via[y] === 'chain' && viaT[y]) {
        var ct = viaT[y];
        whJumps += ct.n; extra += ct.n - 1; risky += ct.via.length;
        legs.push({ a: x, b: y, hub: 'chain', t: ct });
        continue;
      }
      if (y === THERA) continue;
      if (x === THERA && n === 1) { legs.push({ a: THERA, b: y, hub: 'thera' }); whJumps++; continue; }
      if (x === THERA) { legs.push({ a: path[n - 2], b: y, hub: 'thera' }); whJumps += 2; continue; }
      if (via[y]) whJumps++;
      legs.push({ a: x, b: y, hub: via[y] || null });
    }
    return { path: path, legs: legs, jumps: path.length - 1 + extra, whJumps: whJumps, risky: risky, key: path.join(',') };
  }

  root.WCRoute = { isHigh: isHigh, heapPush: heapPush, heapPop: heapPop, findRoute: findRoute };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCRoute;
})(typeof window !== 'undefined' ? window : globalThis);
