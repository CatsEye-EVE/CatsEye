/* Cat's Eye routing core: the gate route search behind the map's shortest and safer routes, kept apart from
   app/map.js so it can be tested in Node (tests/route.test.js). No state of its own: the map hands in its graph.
   g = { S: systems (ds = security, poch = Pochven, noRoute, id), adj: gate neighbours by index,
         whAdj: wormhole links by index ({ to, hub, c, t }), thera: index of the Thera node (S.length),
         ends: links of a start or goal in wormhole space (holeEnds), nodes: how many nodes there are with those ends }.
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
    var S = g.S, adj = g.adj, THERA = g.thera, WA = wAdj || g.whAdj || [], EN = g.ends || {}, none = [];
    function isHi(i) { return isHigh(S, i); }
    var N = Math.max(S.length + 1, g.nodes || 0), dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), via = {}, viaT = {}, heap = [[0, a]];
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
      // the way out of a start in wormhole space and into such a goal, also with wormholes in routes switched off
      var en = EN[u] || none;
      for (var m = 0; m < en.length; m++) if (en[m].t.dir > 0 ? u === a : en[m].to === b) relax(u, en[m].to, en[m].hub, en[m]);
    }
    if (dist[b] === Infinity) return null;
    var path = [b];
    while (prev[path[path.length - 1]] >= 0) path.push(prev[path[path.length - 1]]);
    path.reverse();
    var legs = [], whJumps = 0, risky = 0, extra = 0, at = [0];   // at: jumps made when each system of the path is reached
    for (var n = 1; n < path.length; n++) {
      var x = path[n - 1], y = path[n];
      at.push(at[n - 1] + (via[y] === 'chain' && viaT[y] ? viaT[y].n : 1));
      if (y < S.length && !isHi(y)) risky++;   // low/null arrivals only; wormholes have their own count
      if (via[y] === 'chain' && viaT[y]) {
        var ct = viaT[y];
        whJumps += ct.n; extra += ct.n - 1;
        legs.push({ a: x, b: y, hub: 'chain', t: ct });
        continue;
      }
      if (y === THERA) { if (n === path.length - 1) whJumps++; continue; }
      if (x === THERA && n === 1) { legs.push({ a: THERA, b: y, hub: 'thera' }); whJumps++; continue; }
      if (x === THERA) { legs.push({ a: path[n - 2], b: y, hub: 'thera' }); whJumps += 2; continue; }
      if (via[y]) whJumps++;
      legs.push({ a: x, b: y, hub: via[y] || null });
    }
    return { path: path, legs: legs, jumps: path.length - 1 + extra, whJumps: whJumps, risky: risky, at: at, key: path.join(',') };
  }

  /* A start or goal in wormhole space: a node of its own after Thera, joined to every k-space system the wormhole chain
     leads to from there (and straight to the other end when both are in one chain).
     o = {from, to: {node, id, ways} or null, idx(id) -> node of a k-space system or -1}; ways: WCChain.ways of that system
     Returns {node: [{to, hub: 'chain', c: wormhole jumps, t: the way, with dir 1 (out of the start) or -1 (into the goal)}]} */
  function holeEnds(o) {
    var out = {}, A = o.from, B = o.to;
    function add(u, v, w, dir) { if (u >= 0 && v >= 0) (out[u] = out[u] || []).push({ to: v, hub: 'chain', c: w.n, t: Object.assign({}, w, { dir: dir }) }); }
    if (A) A.ways.forEach(function (w) { add(A.node, B && w.b === B.id ? B.node : o.idx(w.b), w, 1); });
    if (B) B.ways.forEach(function (w) { if (!A || w.b !== A.id) add(o.idx(w.b), B.node, w, -1); });
    return out;
  }

  /* "Home": from where the character is to their home system, which may be in wormhole space.
     o = {from, home: system ids, kspace(id) -> true when the map has the system (stargates),
          gate(a, b) -> gate jumps or null, links: [{a, b, sa, sb}] the wormhole chain's links}
     Returns {kind: 'here'} | {kind: 'gate'} (both on the map: the normal route search does it)
       | {kind: 'chain', wh: [[id, sig]...]} (all through the chain)
       | {kind: 'in', exit, gate, wh} (stargates to the chain's exit, then wormholes home)
       | {kind: 'out', exit, gate, wh} (wormholes out to an exit, then stargates home) | {kind: 'none'}
     wh lists the systems in order, each with the signature to warp to there (or ''). */
  function homePlan(o) {
    var from = +o.from, home = +o.home;
    if (!from || !home) return { kind: 'none' };
    if (from === home) return { kind: 'here' };
    var ks = function (id) { return !!o.kspace(id); };
    if (ks(from) && ks(home)) return { kind: 'gate' };
    var adj = {};
    (o.links || []).forEach(function (l) {
      (adj[l.a] = adj[l.a] || []).push([l.b, l.sa || '', l.sb || '']); (adj[l.b] = adj[l.b] || []).push([l.a, l.sb || '', l.sa || '']);
    });
    // breadth first from one end: steps, and for each system where it came from with the signatures on both sides
    function walk(src) {
      var prev = {}, d = {}, q = [src];
      d[src] = 0;
      for (var i = 0; i < q.length; i++) {
        var u = q[i];
        (adj[u] || []).forEach(function (e) { if (d[e[0]] == null) { d[e[0]] = d[u] + 1; prev[e[0]] = [u, e[1], e[2]]; q.push(e[0]); } });
      }
      return { d: d, prev: prev };
    }
    // from dst back to the walk's start, each system with the signature that leads on toward the start
    function back(w, dst) {
      var out = [], v = dst;
      while (w.prev[v]) { out.push([v, w.prev[v][2]]); v = w.prev[v][0]; }
      out.push([v, '']);
      return out;
    }
    // from the walk's start out to dst, each system with the signature that leads on toward dst
    function forth(w, dst) {
      var out = [[dst, '']], v = dst;
      while (w.prev[v]) { out.unshift([w.prev[v][0], w.prev[v][1]]); v = w.prev[v][0]; }
      return out;
    }
    var wh = walk(home), best = null;
    if (wh.d[from] != null) return { kind: 'chain', wh: back(wh, from) };
    if (ks(from)) {   // in New Eden: stargates to the exit that makes the whole way shortest
      Object.keys(wh.d).forEach(function (k) {
        var x = +k;
        if (x === home || !ks(x)) return;
        var g = o.gate(from, x);
        if (g == null) return;
        var tot = g + wh.d[x];
        if (!best || tot < best.tot || (tot === best.tot && wh.d[x] < wh.d[best.exit])) best = { tot: tot, exit: x, gate: g };
      });
      return best ? { kind: 'in', exit: best.exit, gate: best.gate, wh: back(wh, best.exit) } : { kind: 'none' };
    }
    var me = walk(from);   // in wormhole space, away from home's chain: out to New Eden, stargates, and in again when home is a hole
    var ins = ks(home) ? [home] : Object.keys(wh.d).map(Number).filter(function (y) { return y !== home && ks(y); });
    Object.keys(me.d).forEach(function (k) {
      var x = +k;
      if (!ks(x)) return;
      ins.forEach(function (y) {
        var g = o.gate(x, y);
        if (g == null) return;
        var tot = me.d[x] + g + (wh.d[y] || 0);
        if (!best || tot < best.tot || (tot === best.tot && me.d[x] + (wh.d[y] || 0) < best.holes)) best = { tot: tot, holes: me.d[x] + (wh.d[y] || 0), exit: x, entry: y, gate: g };
      });
    });
    if (best && !ks(home)) return { kind: 'both', exit: best.exit, entry: best.entry, gate: best.gate, out: forth(me, best.exit), wh: back(wh, best.entry) };
    return best ? { kind: 'out', exit: best.exit, gate: best.gate, wh: forth(me, best.exit) } : { kind: 'none' };
  }

  root.WCRoute = { isHigh: isHigh, heapPush: heapPush, heapPop: heapPop, findRoute: findRoute, holeEnds: holeEnds, homePlan: homePlan };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCRoute;
})(typeof window !== 'undefined' ? window : globalThis);
