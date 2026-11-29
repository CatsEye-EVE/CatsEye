/* Coalitions: which alliances belong together.
   Names, colours and core alliances come from a short curated list (data/coalitions.json, also read
   from the public repository on every refresh). Every other alliance joins the listed coalition whose
   members it shares the most kills with (killmails of the last 90 days), when that is clearly one
   coalition. Alliances that mostly fight alongside each other outside any listed coalition form
   unnamed groups, named after their biggest member. Run again whenever the data changes.
   Classic script: window.WCCoal in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCCoal = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MIN_SHARED = 15;    // shared kills before two alliances count as fighting together
  var MAX_SHOT = 0.25;    // ...unless they also shot each other this often (third parties on one mail)
  var JOIN = 0.3;         // share of the smaller alliance's kills needed to join a coalition
  var CLEAR = 0.6;        // the runner-up coalition must stay below this fraction of the best
  var GROUP = 0.35;       // share that ties two unlisted alliances into one group
  var GROUP_MIN_SYS = 10; // an unlisted group is shown when it holds at least this many systems
  var SOLO_MIN_SYS = 50;  // an alliance on its own holding this much is listed by itself
  var AUTO_COLORS = ['#4fb8d4', '#d6c25a', '#e07a9a', '#7ad6c0', '#5a8fd6', '#c9d65a', '#d69a5a', '#a07ad6'];

  /**
   * L: WC_LIVE — a: [[id, name], ...], sov: {systemId: [allianceIdx, ...]},
   *    an: kills per alliance index, co: [[i, j, shared kills, kills where one shot the other], ...].
   * cl: {coalitions: [{key, name, names: {ko, en, ru, ja}, color, members: [alliance names]}],
   *      colors: {allianceName: colour}} or null.
   * Returns {list: [{key, name, names, color, auto, members: [{i, auto, sys}], sys}], of: {allianceIdx: listIdx}, held}.
   */
  function assign(L, cl) {
    var A = (L && L.a) || [], N = (L && L.an) || [];
    var list = [], of = {}, byName = {}, held = [];
    for (var i = 0; i < A.length; i++) { byName[A[i][1]] = i; held.push(0); }
    var sov = (L && L.sov) || {};
    Object.keys(sov).forEach(function (s) { var x = sov[s][0]; if (x >= 0 && x < held.length) held[x]++; });

    var friends = {};
    ((L && L.co) || []).forEach(function (p) {
      var a = p[0], b = p[1], shared = p[2], shot = p[3];
      if (shared < MIN_SHARED || shot >= MAX_SHOT * shared) return;
      var m = Math.min(N[a] || 0, N[b] || 0);
      if (!m) return;
      var share = Math.min(1, shared / m);
      (friends[a] = friends[a] || {})[b] = share;
      (friends[b] = friends[b] || {})[a] = share;
    });

    ((cl && cl.coalitions) || []).forEach(function (c) {
      if (!c || !c.name) return;
      var k = list.length, members = [];
      (c.members || []).forEach(function (name) {
        var x = byName[name];
        if (x !== undefined && of[x] === undefined) { of[x] = k; members.push({ i: x, auto: false }); }
      });
      list.push({ key: String(c.key || 'c' + k), name: String(c.name), names: c.names || null, color: c.color || '#9aa3ad', auto: false, members: members });
    });
    var listed = list.length;

    // Join the listed coalition this alliance clearly fights alongside (judged against listed members only).
    var joins = [];
    for (var x = 0; x < A.length; x++) {
      if (of[x] !== undefined || !friends[x]) continue;
      var best = [];
      for (var k = 0; k < listed; k++) best.push(0);
      Object.keys(friends[x]).forEach(function (y) {
        var c = of[y];
        if (c !== undefined && c < listed) best[c] = Math.max(best[c], friends[x][y]);
      });
      var order = best.map(function (v, c) { return [v, c]; }).sort(function (p, q) { return q[0] - p[0]; });
      if (order.length && order[0][0] >= JOIN && (order.length < 2 || order[1][0] <= CLEAR * order[0][0])) joins.push([x, order[0][1]]);
    }
    joins.forEach(function (j) { of[j[0]] = j[1]; list[j[1]].members.push({ i: j[0], auto: true }); });

    // Unlisted sovereignty holders that mostly fight together: strongest pairs first; a newcomer joins a
    // group only when it fights alongside at least half of the group (no chains through third parties).
    var pairs = [];
    Object.keys(friends).forEach(function (a) {
      a = +a;
      if (of[a] !== undefined || !held[a]) return;
      Object.keys(friends[a]).forEach(function (b) {
        b = +b;
        if (b > a && of[b] === undefined && held[b] && friends[a][b] >= GROUP) pairs.push([friends[a][b], a, b]);
      });
    });
    pairs.sort(function (p, q) { return q[0] - p[0]; });
    var groupOf = {}, groups = [];
    function fits(v, g) {
      var n = 0;
      g.forEach(function (w) { if ((friends[v] && friends[v][w]) >= GROUP / 2) n++; });
      return n * 2 >= g.length;
    }
    pairs.forEach(function (p) {
      var a = p[1], b = p[2], ga = groupOf[a], gb = groupOf[b];
      if (ga === undefined && gb === undefined) { groupOf[a] = groupOf[b] = groups.length; groups.push([a, b]); }
      else if (ga === undefined && fits(a, groups[gb])) { groupOf[a] = gb; groups[gb].push(a); }
      else if (gb === undefined && fits(b, groups[ga])) { groupOf[b] = ga; groups[ga].push(b); }
    });
    var colors = (cl && cl.colors) || {};
    groups
      .filter(function (g) { return g.reduce(function (s, v) { return s + held[v]; }, 0) >= GROUP_MIN_SYS; })
      .map(function (g) { return g.sort(function (p, q) { return held[q] - held[p] || (N[q] || 0) - (N[p] || 0); }); })
      .sort(function (p, q) { return held[q[0]] - held[p[0]]; })
      .forEach(function (g, n) {
        var k = list.length, lead = A[g[0]][1];
        g.forEach(function (v) { of[v] = k; });
        list.push({ key: 'auto' + n, name: lead + ' +' + (g.length - 1), names: null,
          color: colors[lead] || AUTO_COLORS[n % AUTO_COLORS.length], auto: true,
          members: g.map(function (v) { return { i: v, auto: true }; }) });
      });

    // Large independents (no coalition, no group) are listed on their own.
    A.map(function (a, v) { return v; })
      .filter(function (v) { return of[v] === undefined && held[v] >= SOLO_MIN_SYS; })
      .sort(function (p, q) { return held[q] - held[p]; })
      .forEach(function (v, n) {
        var k = list.length, name = A[v][1];
        of[v] = k;
        list.push({ key: 'solo' + n, name: name, names: null, solo: true, auto: true,
          color: colors[name] || AUTO_COLORS[(groups.length + n) % AUTO_COLORS.length], members: [{ i: v, auto: false }] });
      });

    list.forEach(function (c) {
      c.members.forEach(function (m) { m.sys = held[m.i]; });
      c.members.sort(function (p, q) { return q.sys - p.sys || (N[q.i] || 0) - (N[p.i] || 0); });
      c.sys = c.members.reduce(function (s, m) { return s + m.sys; }, 0);
    });
    return { list: list, of: of, held: held };
  }

  // A curated list from outside (the public repository): keep only well-formed entries.
  function clean(cl) {
    if (!cl || typeof cl !== 'object' || !Array.isArray(cl.coalitions)) return null;
    var hex = /^#[0-9a-fA-F]{6}$/;
    var out = { v: 1, updated: String(cl.updated || '').slice(0, 10), basis: String(cl.basis || '').slice(0, 300), coalitions: [], colors: {} };
    cl.coalitions.slice(0, 40).forEach(function (c) {
      if (!c || typeof c.name !== 'string' || !Array.isArray(c.members)) return;
      var names = null;
      if (c.names && typeof c.names === 'object') {
        names = {};
        ['ko', 'en', 'ru', 'ja'].forEach(function (l) { if (typeof c.names[l] === 'string') names[l] = c.names[l].slice(0, 60); });
      }
      out.coalitions.push({
        key: String(c.key || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'c' + out.coalitions.length,
        name: c.name.slice(0, 60), names: names, color: hex.test(c.color) ? c.color : '#9aa3ad',
        members: c.members.filter(function (m) { return typeof m === 'string'; }).slice(0, 200).map(function (m) { return m.slice(0, 80); })
      });
    });
    if (cl.colors && typeof cl.colors === 'object') {
      Object.keys(cl.colors).slice(0, 100).forEach(function (k) { if (hex.test(cl.colors[k])) out.colors[k.slice(0, 80)] = cl.colors[k]; });
    }
    return out.coalitions.length ? out : null;
  }

  return { assign: assign, clean: clean };
});
