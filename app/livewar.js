/* Fights and roaming gangs from the kill rows of app/killfeed.js (WCFeed.kills(): the last hour, plus older kills a
   fight still going on chained into it).
   Row: [sequence, killmail id, time ms, system id, victim ship type, ISK, [victim character, corporation, alliance],
         player attackers, [[character, corporation, alliance, ship type], ...] (top ones), [[group, attackers], ...], flags]
   A group is an alliance, or a corporation without one. Flags: 2 = pod, 4 = CONCORD on the killmail.
   A fight where CONCORD destroyed at least half of the ships is a gank (gank: true).
   window.WCWar in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCWar = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var GAP = 10 * 60000;        // a lull this long ends a fight
  var ACTIVE = 15 * 60000;     // a fight with a kill this recent is still on
  var MIN_KILLS = 6;           // ships (pods aside) for a two-sided fight
  var MIN_ONE_SIDED = 15;      // ships for a fight where one side lost nothing
  var LINK_MS = 45 * 60000;    // kills further apart than this never join one gang

  function vGroup(r) { return r[6][2] || r[6][1] || 0; }
  function pod(r) { return (r[10] & 2) !== 0; }
  function concord(r) { return (r[10] & 4) !== 0; }
  function add(m, k, v) { m[k] = (m[k] || 0) + v; }
  function pairAdd(m, a, b, v) { (m[a] = m[a] || {})[b] = (m[a][b] || 0) + v; (m[b] = m[b] || {})[a] = (m[b][a] || 0) + v; }
  function top(m, n) {
    return Object.keys(m).map(function (k) { return [+k, m[k]]; }).sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; }).slice(0, n);
  }

  /* two sides from who shot whom: the most involved group starts side 0, then each group joins the side it fought
     beside more than against; groups with no tie to either side go to side 1 */
  function sides(rows) {
    var part = {}, host = {}, friend = {};
    rows.forEach(function (r) {
      var v = vGroup(r);
      if (v) add(part, v, 1);
      r[9].forEach(function (g, k) {
        add(part, g[0], g[1]);
        if (v && g[0] !== v) pairAdd(host, v, g[0], 1);
        for (var j = k + 1; j < r[9].length; j++) pairAdd(friend, g[0], r[9][j][0], 1);
      });
    });
    var order = Object.keys(part).map(Number).sort(function (a, b) { return part[b] - part[a] || a - b; });
    var side = {}, todo = order.slice(1);
    if (!order.length) return side;
    side[order[0]] = 0;
    var lean = function (g, s) {
      var x = 0;
      Object.keys(side).forEach(function (m) {
        if (side[m] !== s) return;
        x += ((friend[g] && friend[g][m]) || 0) - ((host[g] && host[g][m]) || 0);
      });
      return x;
    };
    var moved = true;
    while (todo.length && moved) {
      moved = false;
      todo = todo.filter(function (g) {
        var a = lean(g, 0), b = lean(g, 1);
        if (!a && !b) return true;
        side[g] = a >= b ? 0 : 1; moved = true;
        return false;
      });
    }
    todo.forEach(function (g) { side[g] = 1; });
    return side;
  }

  function summary(rows, now) {
    var side = sides(rows), out = [0, 1].map(function () { return { groups: {}, lost: 0, pods: 0, isk: 0, ships: {}, chars: {} }; });
    var size = {}, seen = {};
    rows.forEach(function (r) {
      var v = vGroup(r), s = side[v] != null ? side[v] : 1, o = out[s];
      if (pod(r)) o.pods++; else { o.lost++; add(o.ships, r[4], 1); }
      o.isk += r[5];
      if (v) {
        var g = o.groups[v] = o.groups[v] || { id: v, n: 0, lost: 0, isk: 0 };
        if (!pod(r)) g.lost++;
        g.isk += r[5];
        if (r[6][0]) { (seen[v] = seen[v] || {})[r[6][0]] = 1; o.chars[r[6][0]] = 1; }
      }
      // pilots on the killmail's top attackers, by their side (a fight report built from killmails alone uses them to
      // keep Team A and Team B as they are here)
      r[8].forEach(function (x) {
        var g = x[2] || x[1];
        if (x[0] && g && side[g] != null) out[side[g]].chars[x[0]] = 1;
      });
      r[9].forEach(function (x) {
        var t = out[side[x[0]] != null ? side[x[0]] : 0];
        t.groups[x[0]] = t.groups[x[0]] || { id: x[0], n: 0, lost: 0, isk: 0 };
        size[x[0]] = Math.max(size[x[0]] || 0, x[1]);
      });
    });
    var ships = 0, pods = 0, isk = 0, first = Infinity, last = 0, cc = 0;
    rows.forEach(function (r) {
      if (pod(r)) pods++; else { ships++; if (concord(r)) cc++; }
      isk += r[5]; first = Math.min(first, r[2]); last = Math.max(last, r[2]);
    });
    out.forEach(function (o) {
      o.groups = Object.keys(o.groups).map(function (k) {
        var g = o.groups[k];
        g.n = Math.max(size[k] || 0, seen[k] ? Object.keys(seen[k]).length : 0);
        return g;
      }).sort(function (a, b) { return b.n - a.n || b.isk - a.isk || a.id - b.id; });
      o.pilots = o.groups.reduce(function (n, g) { return n + g.n; }, 0);
      o.ships = top(o.ships, 6);
      o.chars = Object.keys(o.chars).map(Number).slice(0, 40);
    });
    if (out[1].pilots > out[0].pilots) out.reverse();   // the bigger side first
    return { sys: rows[0][3], first: first, last: last, ships: ships, pods: pods, isk: isk, sides: out, gank: cc > 0 && cc * 2 >= ships,
      active: now - last < ACTIVE, ids: rows.map(function (r) { return r[1]; }) };
  }

  // fights per system: kills in a row with no lull over GAP; newest first
  function battles(rows, now) {
    var by = {}, out = [];
    rows.forEach(function (r) { (by[r[3]] = by[r[3]] || []).push(r); });
    Object.keys(by).forEach(function (sys) {
      var list = by[sys].sort(function (a, b) { return a[2] - b[2]; }), run = [];
      var close = function () {
        if (!run.length) return;
        var ships = run.filter(function (r) { return !pod(r); }).length;
        if (ships >= MIN_KILLS) {
          var b = summary(run, now);
          if ((b.sides[0].lost && b.sides[1].lost) || ships >= MIN_ONE_SIDED) out.push(b);
        }
        run = [];
      };
      list.forEach(function (r) {
        if (run.length && r[2] - run[run.length - 1][2] > GAP) close();
        run.push(r);
      });
      close();
    });
    return out.sort(function (a, b) { return b.last - a.last; });
  }

  /* gangs: kills joined when their attackers overlap (2 shared pilots, or 1 when both kills had at most 2), within
     LINK_MS; a gang roams when its kills are in 2+ systems. Path = systems in time order, repeats merged.
     fights (from battles()): a gang with a kill in one of them and nothing after that fight's last kill is left out,
     the fight stands for it. */
  function gangs(rows, now, fights) {
    var inFight = {};
    (fights || []).forEach(function (b) { b.ids.forEach(function (id) { inFight[id] = b; }); });
    var list = rows.filter(function (r) { return r[8].length; }).sort(function (a, b) { return a[2] - b[2]; });
    var parent = list.map(function (_, k) { return k; });
    var find = function (k) { while (parent[k] !== k) { parent[k] = parent[parent[k]]; k = parent[k]; } return k; };
    var seenBy = {};   // character -> kill indexes, newest last
    list.forEach(function (r, k) {
      var shared = {};
      r[8].forEach(function (a) {
        (seenBy[a[0]] || []).forEach(function (j) { if (r[2] - list[j][2] <= LINK_MS) shared[j] = (shared[j] || 0) + 1; });
      });
      Object.keys(shared).forEach(function (j) {
        var o = list[+j], small = r[7] <= 2 && o[7] <= 2;
        if (shared[j] >= 2 || small) parent[find(+j)] = find(k);
      });
      r[8].forEach(function (a) { (seenBy[a[0]] = seenBy[a[0]] || []).push(k); });
    });
    var comp = {};
    list.forEach(function (r, k) { (comp[find(k)] = comp[find(k)] || []).push(r); });
    var out = [];
    Object.keys(comp).forEach(function (c) {
      var ks = comp[c], path = [], chars = {}, groups = {}, ships = {}, isk = 0;
      ks.forEach(function (r) {
        var p = path[path.length - 1];
        if (p && p.sys === r[3]) { p.t = r[2]; p.n++; } else path.push({ sys: r[3], t: r[2], first: r[2], n: 1 });
        isk += r[5];
        r[8].forEach(function (a) { chars[a[0]] = [a[2] || a[1], a[3]]; });   // latest group and ship per pilot
      });
      var systems = {};
      path.forEach(function (p) { systems[p.sys] = 1; });
      if (Object.keys(systems).length < 2) return;
      var last = path[path.length - 1].t;
      if (ks.some(function (r) { var b = inFight[r[1]]; return b && b.last >= last; })) return;
      Object.keys(chars).forEach(function (ch) { add(groups, chars[ch][0], 1); if (chars[ch][1]) add(ships, chars[ch][1], 1); });
      var ids = Object.keys(chars).map(Number).sort(function (a, b) { return a - b; });
      out.push({ id: ids[0], pilots: ids.length, chars: ids, path: path, last: last, kills: ks.length, isk: isk, ids: ks.map(function (r) { return r[1]; }),
        groups: top(groups, 3), ships: top(ships, 5), big: ks.reduce(function (m, r) { return Math.max(m, r[7]); }, 0) });
    });
    return out.sort(function (a, b) { return b.last - a.last || b.pilots - a.pilots; });
  }

  return { battles: battles, gangs: gangs, sides: sides, ACTIVE: ACTIVE, GAP: GAP };
});
