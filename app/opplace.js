/* Pilot analysis by place (loaded on demand by app/opintel.js with data/place.js): which ship a pilot brings to one
   place, and whether their group's capitals or black ops can be there.
   Place: {sp: 'h' | 'l' | 'n' | 'w', c: wormhole class, e: effect index of data/wh.js or -1, sys: system id or 0,
   hole: the largest ship the way in lets through, 0 S to 4 capital, or null}.
   A pilot's history is a list of sorties [hull, start, end, kills, lost, small, system, sp, c, e].
   Model: the conditional logit of app/opcombat.js nextSortie, plus how often each hull was flown in this kind of space,
   class, effect and system, and how much more or less everybody flies it there. Fitted and tested in the research
   repository, analysis/place (35,605 pilots, 80,977 later sorties): first pick 32.9% against 31.6% without the place, under
   a wormhole effect 30.7% against 28.3% (wormholes have their own weights). The size of the hole is a rule of the game, not an estimate. */
(function (root) {
  'use strict';
  var DAY = 86400;
  // ship groups by the hole that lets them through; anything else is a cruiser or battlecruiser size (M)
  var SIZE = {};
  [[0, [25, 31, 237, 324, 420, 541, 830, 831, 834, 893, 1283, 1305, 1527, 1534, 2001]], [2, [27, 381, 898, 900, 941]], [3, [513, 902]], [4, [30, 485, 547, 659, 883, 1538, 4594, 5120]]]
    .forEach(function (x) { x[1].forEach(function (g) { SIZE[g] = x[0]; }); });
  function sizeOf(group, type) { return type === 42244 ? 1 : SIZE[group] == null ? 1 : SIZE[group]; }   // the Porpoise is far lighter than the Orca
  // the way in when only the class is known: C13 frigate holes, C1 medium, C2-C4 large, C5 and C6 let capitals in
  function holeOf(c) { return c === 13 ? 0 : c === 1 ? 1 : c >= 2 && c <= 4 ? 2 : c === 5 || c === 6 ? 4 : null; }
  function env(x) { return x ? [x.sp, x.c || 0, x.e == null ? -1 : x.e] : ['x', 0, -1]; }
  // sorties of app/opcombat.js to a list that can be saved with the report
  function pack(sorties, info) {
    return sorties.slice(-160).map(function (s) { return [s.hull, s.start, s.end, s.kills, s.loss ? 1 : 0, s.small ? 1 : 0, s.sys].concat(env(info(s.sys))); });
  }
  function lift(D, key, hull) { var t = D.lift[key]; return (t && t[hull]) || 0; }
  // {top: [{key, p}], chance, sorties, cut: hulls too big for the hole} or null
  function next(hist, now, place, D, group) {
    if (!hist || hist.length < 5 || !D) return null;
    var C = {}, order = [], last = hist[0], m = place.sp === 'w' ? D.model.w : D.model.k;
    hist.forEach(function (s) {
      var x = C[s[0]], age = (now - s[1]) / DAY, u = Math.exp(-age / 60);
      if (!x) { x = C[s[0]] = { n: 0, r7: 0, r30: 0, k: 0, l: 0, sm: 0, last: 0, sp: 0, c: 0, e: 0, sys: 0 }; order.push(s[0]); }
      x.n++; x.r7 += Math.exp(-age / 7); x.r30 += Math.exp(-age / 30); x.k += s[3]; x.l += s[4]; x.sm += s[5]; x.last = Math.max(x.last, s[1]);
      if (s[7] === place.sp) x.sp += u;
      if (s[7] === 'w' && place.sp === 'w') { if (s[8] === place.c) x.c += u; if (s[9] === place.e) x.e += u; }
      if (place.sys && s[6] === place.sys) x.sys += u;
      if (s[1] >= last[1]) last = s;
    });
    var cut = 0, list = order.filter(function (h) { var ok = place.hole == null || sizeOf(group(h), h) <= place.hole; if (!ok) cut++; return ok; }).map(function (h) {
      var x = C[h], w = place.sp === 'w', L = Math.log, v = [L(1 + x.n), L(1 + x.r7), L(1 + x.r30), L(1 + x.k), L(1 + x.l), x.sm / x.n, L(1 + (now - x.last) / DAY),
        h === last[0] ? 1 : 0, h === last[0] && last[4] ? 1 : 0, L(1 + x.sp), L(1 + x.c), L(1 + x.e), L(1 + x.sys),
        lift(D, 'sp' + place.sp, h), w ? lift(D, 'c' + place.c, h) : 0, w && place.e >= 0 ? lift(D, 'e' + place.e, h) : 0], z = 0;
      for (var j = 0; j < v.length; j++) z += (v[j] - m.mu[j]) / m.sd[j] * m.b[j];
      return { key: String(h), z: z, sorties: x.n };
    });
    if (!list.length) return { top: [], chance: 0, sorties: hist.length, cut: cut };
    var mx = Math.max.apply(null, list.map(function (x) { return x.z; })), P = 0, cal = 0;
    list.forEach(function (x) { x.p = Math.exp(x.z - mx); P += x.p; });
    list.forEach(function (x) { x.p /= P; });
    list.sort(function (a, b) { return b.p - a.p; });
    m.calib.forEach(function (c) { if (list[0].p >= c[0]) cal = c[1]; });
    return { top: list.slice(0, 6), chance: cal, sorties: hist.length, cut: cut };
  }
  // the chance that a fight of this group here has one of its own capitals (or black ops) in it: how often its low and
  // null fights had one over the last 60 days, times what the distance from where it uses them does to that
  function reach(D, g, place, ly) {
    var x = D && D.reach.g[g];
    if (!x || !place.sys || (place.sp !== 'l' && place.sp !== 'n')) return null;
    var one = function (n, base, t) {
      if (!base) return null;
      var d = ly(base, place.sys); if (d == null) return null;
      var i = 0; while (d >= t.to[i]) i++;
      // on the odds, so a group that nearly always has them stays under 100%; high capital forecasts came true less often
      // than said, so they stop at one half, or at the group's own rate when that is higher
      var avg = n / x[0], o = Math.min(0.98, avg) / (1 - Math.min(0.98, avg)) * t.x[i], p = o / (1 + o);
      return { p: t.max ? Math.min(p, Math.max(t.max, avg)) : p, avg: avg, base: base, ly: d };
    };
    var cap = one(x[1], x[2], D.reach.cap), blops = one(x[3], x[4], D.reach.blops);
    return cap || blops ? { n: x[0], cap: cap, blops: blops } : null;
  }
  root.WCPlace = { sizeOf: sizeOf, holeOf: holeOf, pack: pack, next: next, reach: reach };
})(typeof window !== 'undefined' ? window : globalThis);
