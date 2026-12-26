/* Combat context for the analyzer: a pilot's sorties, roles, next sortie, fits and capital use (shown by
   app/opintel.js), and drafts no screen uses yet, which need the full research pack: doctrine match for a d-scan, who can
   hot-drop here, who is usually out at this hour, friend/enemy between two groups, a pilot's usual fit and threat
   flags, and whether a pilot flies capitals (which hull, how lately, in which holes) for wormhole evictions.
   Reads the group-level pack built by catseye-research analysis/combat/tools/pack.js (no character ids); the pilot
   parts work on killmails the analyzer already downloads from zKillboard.
   Same rules as the research tools (doctrine.js match, hotdrop.js threats, activity.js regions, fit.js modal/flags,
   capital.js); tests/opcombat.test.js in the research folder checks both give the same answers.
   window.WCCombat in a page, module.exports in Node. ES5 like the other app modules.
   map: {pos(sys) -> {X,Y,Z} | null, region(sys) -> region id, adj(sys) -> [gate neighbours], whClass(sys) -> 1..18 | 0}
   from the app's star map (data/map.js) and wormhole table (data/wh.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCCombat = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* settings chosen on the research time split; the pack carries its own copy (pack.match / pack.threat) */
  var M = { near: 5, floor: 0.03, alpha: 0.25, beta: 0.5, whC: 0.05 };
  var TH = { actW: 0.1, baseW: 2, clsW: 0.1 };
  function isWh(s) { return s >= 31000000 && s < 32000000; }
  function share(c) { var n = 0, k, o = {}; for (k in c) n += c[k]; for (k in c) o[k] = c[k] / (n || 1); return o; }
  function norm(v) { var s = 0; for (var k in v) s += v[k] * v[k]; return Math.sqrt(s) || 1; }
  function cos(a, b) { var d = 0; for (var k in a) if (b[k]) d += a[k] * b[k]; return d / (norm(a) * norm(b)); }
  function set(pack) { var m = pack.match || {}, t = pack.threat || {}, k; for (k in m) M[k] = m[k]; for (k in t) TH[k] = t[k]; }
  function groupVec(v, groupOf) { var o = {}; for (var t in v) { var g = 'g' + groupOf(+t); o[g] = (o[g] || 0) + v[t]; } return o; }

  /* where groups and doctrines fly: group presence (pack.presence) and doctrine places (d.place), both decayed */
  function prior(pack, map) {
    set(pack);
    var S = {}, SD = {}, WC = {}, g, i, x, seen = {};
    var addWh = function (s) { if (seen[s] || !isWh(s) || !map || !map.whClass) return; seen[s] = 1; var c = map.whClass(s); if (c) (WC[c] = WC[c] || []).push(s); };
    for (g in pack.presence || {}) pack.presence[g].forEach(function (p) { (S[p[0]] = S[p[0]] || {})[g] = (S[p[0]][g] || 0) + p[1]; addWh(p[0]); });
    pack.doctrines.forEach(function (d) { (d.place || []).forEach(function (p) { (SD[p[0]] = SD[p[0]] || {})[d.id] = (SD[p[0]][d.id] || 0) + p[1]; addWh(p[0]); }); });
    return { S: S, SD: SD, WC: WC, near: {} };
  }
  /* k-space: systems within NEAR gate jumps, weight 1/(1+jumps). Wormholes: the hole (1) and holes of its class (whC) */
  function nearby(sys, map, pr) {
    var out = {}, d, i, j;
    if (isWh(sys)) {
      out[sys] = 1;
      var c = map.whClass ? map.whClass(sys) : 0;
      if (c && M.whC) (pr.WC[c] || []).forEach(function (s) { if (s !== sys) out[s] = M.whC; });
      return out;
    }
    var front = [sys]; out[sys] = 1;
    for (d = 1; d <= M.near; d++) {
      var nx = [];
      for (i = 0; i < front.length; i++) { var a = map.adj(front[i]) || []; for (j = 0; j < a.length; j++) if (!(a[j] in out)) { out[a[j]] = 1 / (1 + d); nx.push(a[j]); } }
      front = nx;
    }
    return out;
  }
  function presence(pr, sys, map) {
    if (pr.near[sys]) return pr.near[sys];
    var G = {}, D = {}, tg = 0, td = 0, s, k, N = nearby(sys, map, pr);
    for (s in N) {
      var w = N[s], m = pr.S[s], md = pr.SD[s];
      if (m) for (k in m) { G[k] = (G[k] || 0) + m[k] * w; tg += m[k] * w; }
      if (md) for (k in md) { D[k] = (D[k] || 0) + md[k] * w; td += md[k] * w; }
    }
    for (k in G) G[k] /= tg; for (k in D) D[k] /= td;
    return (pr.near[sys] = { G: G, D: D });
  }

  /* counts: {shipTypeId: n} from the d-scan; opts {sys, groups: ['a99003581', ...] seen in local, map, prior, n,
     groupOf(typeId) -> ship group id (the app's ship table)}.
     score = (0.75 hull cosine + 0.25 hull-class cosine) x (floor + 0.5 group presence + 0.5 doctrine presence near sys)
     confidence from the group's summed share: on held-out data high was right 63%, medium 50%, low 28%. */
  function matchDoctrine(pack, counts, opts) {
    opts = opts || {}; set(pack);
    var v = share(counts), go = opts.groupOf || function (t) { return (pack.hullGroup || {})[t] || 0; }, gv = groupVec(v, go);
    var pr = opts.sys && opts.map ? (opts.prior || prior(pack, opts.map)) : null, near = pr ? presence(pr, opts.sys, opts.map) : null;
    var only = null; if (opts.groups) { only = {}; opts.groups.forEach(function (g) { only[g] = 1; }); }
    var list = pack.doctrines.filter(function (d) { return !only || only[d.g]; }).map(function (d) {
      var c = (1 - M.alpha) * cos(v, d.hulls) + M.alpha * cos(gv, d.gv || {});
      var s = near ? c * (M.floor + M.beta * (near.G[d.g] || 0) + (1 - M.beta) * (near.D[d.id] || 0)) : c;
      return { id: d.id, g: d.g, hull: Math.round(c * 1000) / 1000, s: s, doctrine: d };
    }).sort(function (a, b) { return b.s - a.s; });
    var top = list.slice(0, 20), tot = top.reduce(function (a, x) { return a + x.s; }, 0) || 1, gs = {};
    top.forEach(function (x) { gs[x.g] = (gs[x.g] || 0) + x.s / tot; });
    return list.slice(0, opts.n || 5).map(function (m) {
      var p = m.s / tot, gp = gs[m.g] || p;
      return { id: m.id, g: m.g, hull: m.hull, p: Math.round(p * 1000) / 1000, groupP: Math.round(gp * 1000) / 1000,
        confidence: gp >= 0.6 ? 'high' : gp >= 0.3 ? 'medium' : 'low', doctrine: m.doctrine };
    });
  }

  /* threat score out of 100: 100 x (1 - exp(-score / 2)); a base in range alone (2 points) is 63/100 */
  function threat100(s) { return Math.round(100 * (1 - Math.exp(-s / 2))); }
  function ly(a, b) { var dx = a.X - b.X, dy = a.Y - b.Y, dz = a.Z - b.Z; return Math.sqrt(dx * dx + dy * dy + dz * dz); }
  /* who can drop capitals or black ops on sys.
     k-space: recent drops within jump range (decayed 14 days) + actW x recent activity in range + baseW if the base reaches.
     wormhole: capital use in this hole + clsW x in holes of the same class. */
  function threats(pack, sys, map, n) {
    set(pack);
    var out = [];
    if (isWh(sys)) {
      var me = map.whClass ? map.whClass(sys) : 0;
      pack.drops.forEach(function (x) {
        var s = 0, inHole = false;
        ((x.w || {}).holes || []).forEach(function (h) { if (h[0] === sys) { s += h[1]; inHole = true; } else if (me && map.whClass && map.whClass(h[0]) === me) s += TH.clsW * h[1]; });
        if (s > 0) out.push({ g: x.g, score: Math.round(s * 1000) / 1000, score100: threat100(s), inHole: inHole, last: x.last, classes: x.classes });
      });
    } else {
      var here = map.pos(sys); if (!here) return [];
      pack.drops.forEach(function (x) {
        var r = x.range, s = 0, near = 0, w = x.w || {};
        (w.drops || []).forEach(function (d) { var p = map.pos(d[0]); if (p && ly(p, here) <= r) { s += d[1]; near += d[1]; } });
        (w.act || []).forEach(function (d) { var p = map.pos(d[0]); if (p && ly(p, here) <= r) s += TH.actW * d[1]; });
        var b = x.base && map.pos(x.base), fromBase = b ? ly(b, here) : Infinity;
        if (fromBase <= r) s += TH.baseW;
        if (s > 0) out.push({ g: x.g, score: Math.round(s * 1000) / 1000, score100: threat100(s), baseLy: isFinite(fromBase) ? Math.round(fromBase * 10) / 10 : null, inRangeOfBase: fromBase <= r,
          dropsNear: Math.round(near * 100) / 100, last: x.last, classes: x.classes, conf: x.conf });
      });
    }
    return out.sort(function (a, b) { return b.score - a.score; }).slice(0, n || 10);
  }

  /* region key used by the activity table: k-space region id, or 'whc' + class for wormholes */
  function regionKey(sys, map) { if (isWh(sys)) { var c = map.whClass ? map.whClass(sys) : 0; return c ? 'whc' + c : 'wh'; } return String(map.region(sys)); }
  /* busiest groups in a region (or wormhole class) in the 3-hour block of hourUtc (EVE time) */
  function whoAt(pack, region, hourUtc) {
    var r = pack.regions[region] || pack.regions[String(region)];
    if (!r) return null;
    var b = r[Math.floor(((hourUtc % 24) + 24) % 24 / 3)];
    return { appearances: b[0], top: b[1].map(function (x) { return { g: x[0], share: x[1] }; }) };
  }

  /* friend / enemy between two groups (only when the pack carries relations; "now" = last 4 weeks, decayed) */
  var LBL = { f: 'friend', e: 'enemy', m: 'mixed', u: 'unknown' };
  function relation(pack, a, b) {
    var rows = pack.relations || [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if ((r[0] === a && r[1] === b) || (r[0] === b && r[1] === a)) return { now: LBL[r[2]], before: LBL[r[3]], overall: LBL[r[4]], last4w: { co: r[5], hit: r[6], same: r[7], opp: r[8] } };
    }
    return null;
  }

  /* ---- pilot: usual fit and threat flags from the pilot's own losses (zKillboard killmails) ----
     types: {group(ty), cat(ty)} from the app's ship/item tables. With now (s), hulls are ordered by recent losses. */
  var SHIELD = { 38: 1, 40: 1, 77: 1, 295: 1, 57: 1, 770: 1, 774: 1, 1156: 1, 1700: 1, 5272: 1, 338: 1, 39: 1 };
  var ARMOR = { 62: 1, 98: 1, 326: 1, 328: 1, 329: 1, 773: 1, 1150: 1, 1199: 1, 1699: 1 };
  var FLAG = { 52: 'point', 65: 'web', 71: 'neut', 72: 'smartbomb', 201: 'ecm', 208: 'damp', 291: 'disruptor', 379: 'painter', 330: 'cloak', 658: 'cyno',
    899: 'bubble', 589: 'bubble', 1770: 'links', 1189: 'mjd', 1533: 'mjfg', 4117: 'nullifier', 41: 'remoteRep', 325: 'remoteRep', 1697: 'remoteRep', 1698: 'remoteRep', 2018: 'remoteRep', 315: 'stab' };
  // the warp scramblers of group 52 (the client's own names and data, 2026-12); the rest of the group are disruptors.
  // Until 5.3.4 the Warp Disruptor II counted as a scrambler and most scramblers as disruptors
  var SCRAM = {}, COVERT_CLOAK = { 11578: 1 };
  [447, 448, 5439, 5441, 5443, 5445, 14252, 14254, 14256, 14258, 14260, 14664, 14666, 14668, 14670, 15433, 15887, 15893, 16140, 21512, 28518, 40750, 40752, 40754, 40756, 40758, 40762, 40764, 41061, 47732, 56303, 97956].forEach(function (ty) { SCRAM[ty] = 1; });
  function slotOf(f) { return f >= 27 && f <= 34 ? 'high' : f >= 19 && f <= 26 ? 'mid' : f >= 11 && f <= 18 ? 'low' : f >= 92 && f <= 99 ? 'rig' : f === 87 ? 'drone' : f >= 158 && f <= 163 ? 'fighter' : ''; }   // 159-163: the launch tubes
  // ammunition and scripts of structures, which the item table leaves out: loaded, they share a slot with their module
  var LOADED = {}; [37821, 37822, 37823, 37824, 37843, 37844, 37845, 37846, 37847, 37848, 37849, 37850, 37851, 47300, 47301, 47336, 62030, 63195, 80994].forEach(function (ty) { LOADED[ty] = 1; });
  function isCharge(ty, types) { return !!LOADED[ty] || types.cat(ty) === 8; }
  function slots(items, types) {
    var o = { high: {}, mid: {}, low: {}, rig: {}, drone: {}, fighter: {} };
    (items || []).forEach(function (it) {
      var s = slotOf(it.flag); if (!s || isCharge(it.item_type_id, types)) return;
      o[s][it.item_type_id] = (o[s][it.item_type_id] || 0) + 1;
    });
    return o;
  }
  /* a loss as the fitting window shows it: one module per slot in slot order, subsystems, the service modules of a
     structure, drones and fighters with how many */
  var SUB0 = 125, SUB1 = 132, SVC0 = 164, SVC1 = 171;
  function rackOf(items, types) {
    var o = { high: [], mid: [], low: [], rig: [], sub: [], bay: [] }, bay = {};
    (items || []).slice().sort(function (a, b) { return a.flag - b.flag; }).forEach(function (it) {
      var ty = it.item_type_id, s = it.flag >= SUB0 && it.flag <= SUB1 ? 'sub' : it.flag >= SVC0 && it.flag <= SVC1 ? 'svc' : slotOf(it.flag);
      if (!s || isCharge(ty, types)) return;
      if (s === 'svc' && !o.svc) o.svc = [];
      if (s === 'drone' || s === 'fighter') bay[ty] = (bay[ty] || 0) + (it.quantity_destroyed || 0) + (it.quantity_dropped || 0);
      else o[s].push(ty);
    });
    o.bay = Object.keys(bay).map(function (ty) { return [+ty, bay[ty]]; }).sort(function (a, b) { return b[1] - a[1]; });
    return o;
  }
  function flagsOf(o, types) {
    var f = {};
    ['high', 'mid', 'low'].forEach(function (s) { Object.keys(o[s]).forEach(function (ty) {
      var name = FLAG[types.group(+ty)];
      if (name === 'point') f[SCRAM[ty] ? 'scram' : 'point'] = 1; else if (name === 'cloak') f[COVERT_CLOAK[ty] ? 'covertCloak' : 'cloak'] = 1; else if (name) f[name] = 1;
    }); });
    if (Object.keys(o.drone).length) f.drones = 1;
    if (Object.keys(o.fighter).length) f.fighters = 1;
    return Object.keys(f).sort();
  }
  /* how a fit holds: 'shield' or 'armor' with B (buffer: extenders, plates, resistances), R (a local booster or repairer) or BR
     (both), 'hull' (bulkheads, whose resistances come from the damage control), 'mixed' or 'none'. Extenders, plates and
     repairers count double and bulkheads one and a half: over 29,714 losses without a local repairer, none of them used to
     choose the rule, the layer named so is the one whose hit points the modules raise most in 99.1% (gank.js computes them;
     before 5.2.1 the transverse bulkhead rigs made a hull tank an armor tank). As many points for the hull as for another
     layer: hull (owner, 2026-12-23: "벌크헤드 끼면 헐탱"); of 50 such losses the bulkheads raised the hull most in 43 */
  var EXT = 38, PLATE = 329, BULK = 78, BOOST = { 40: 1, 1156: 1 }, REPAIR = { 62: 1, 1199: 1 };
  var BULK_RIG = {}; [33890, 33892, 33894, 33896, 33898, 33900, 33902, 33904].forEach(function (ty) { BULK_RIG[ty] = 1; });   // transverse bulkheads, in the group of the armor rigs
  function tankOf(o, types) {
    var w = { shield: 0, armor: 0, hull: 0 }, buf = {}, rep = {};
    ['mid', 'low', 'rig'].forEach(function (s) { Object.keys(o[s]).forEach(function (ty) {
      var g = types.group(+ty), n = o[s][ty], L = g === BULK || BULK_RIG[ty] ? 'hull' : SHIELD[g] ? 'shield' : ARMOR[g] ? 'armor' : '';
      if (!L) return;
      if (g === EXT || g === PLATE) buf[L] = 1; else if (BOOST[g] || REPAIR[g]) rep[L] = 1;
      w[L] += n * (L === 'hull' ? 1.5 : g === EXT || g === PLATE || BOOST[g] || REPAIR[g] ? 2 : 1);
    }); });
    var by = Object.keys(w).sort(function (a, b) { return w[b] - w[a]; }), L = by[0];
    return !w[L] ? 'none' : w[L] === w[by[1]] ? (w.hull === w[L] ? 'hull' : 'mixed') : L === 'hull' ? L : L + (rep[L] ? (buf[L] ? 'BR' : 'R') : 'B');
  }
  /* kms: zKillboard killmails; returns the usual fit of each hull lost at least twice, and how often each flag was fitted */
  function pilotFits(kms, charId, types, now) {
    var by = {}, flagN = {}, n = 0;
    (kms || []).forEach(function (k) {
      var v = k.victim || {};
      var vg = types.group(v.ship_type_id);
      if (v.character_id !== charId || !v.items || vg === 29 || vg === 31 || vg === 237) return;   /* not pods, shuttles or rookie ships */
      var o = slots(v.items, types); n++;
      (by[v.ship_type_id] = by[v.ship_type_id] || []).push({ id: k.killmail_id, t: Date.parse(k.killmail_time || 0) || 0, o: o, items: v.items });
      flagsOf(o, types).forEach(function (f) { flagN[f] = (flagN[f] || 0) + 1; });
    });
    var rank = {}; Object.keys(by).forEach(function (t) { rank[t] = by[t].reduce(function (x, y) { return x + (now ? Math.exp(-Math.max(0, now - y.t / 1000) / (90 * 86400)) : 1); }, 0); });
    var fits = Object.keys(by).filter(function (t) { return by[t].length >= 2; }).sort(function (a, b) { return rank[b] - rank[a]; }).slice(0, 3).map(function (t) {
      var list = by[t], per = {}, tanks = {};
      list.forEach(function (x) { ['high', 'mid', 'low', 'rig'].forEach(function (s) { Object.keys(x.o[s]).forEach(function (ty) { var k = s + ':' + ty; per[k] = (per[k] || 0) + 1; }); }); tanks[tankOf(x.o, types)] = (tanks[tankOf(x.o, types)] || 0) + 1; });
      var mods = Object.keys(per).filter(function (k) { return per[k] / list.length >= 0.5; }).map(function (k) { var p = k.split(':'); return [p[0], +p[1]]; });
      var tank = Object.keys(tanks).sort(function (a, b) { return tanks[b] - tanks[a]; })[0];
      /* the latest loss of the hull as is: closer to the next one than the usual fit (77-79% vs 75-78% module overlap) */
      var last = list.slice().sort(function (a, b) { return b.t - a.t; })[0], lm = [];
      ['high', 'mid', 'low', 'rig'].forEach(function (s) { Object.keys(last.o[s]).forEach(function (ty) { lm.push([s, +ty]); }); });
      return { hull: +t, losses: list.length, modules: mods, tank: tank, latest: { id: last.id, modules: lm, rack: rackOf(last.items, types) },
        confidence: list.length >= 10 ? 'high' : list.length >= 4 ? 'medium' : 'low', kills: list.slice(-3).map(function (x) { return x.id; }) };
    });
    fits = fits.filter(function (f) { return f.modules.length || f.latest.modules.length; });
    var flags = {}; Object.keys(flagN).forEach(function (f) { flags[f] = Math.round(flagN[f] / (n || 1) * 100) / 100; });
    return { losses: n, fits: fits, flags: flags };
  }


  /* ---- capital pilots: who flies capitals, which hull, how lately, in which holes (facts only) ----
     From the pilot's killmails: attacker rows in a capital hull and capital losses. One count per hull per
     system-hour, weight exp(-age/30 days) (capital.js, chosen on the time split). On held-out weeks: the main kind
     (dread/FAX/...) was right for 84-86% of pilots who flew a capital again, the exact hull 67% (top 2: 75%); pilots
     with score100 >= 63 (score 3) flew a capital again within 2 weeks 48-52% of the time they were seen (any pilot: 5-6%).
     Show kinds with the client's group names (app ship table, e.g. Korean 드레드노트, 포스 악실리아) and dates with the year.
     A capital that never lands a hit is not on killmails, so FAX pilots are under-counted (seen mostly when lost). */
  var CAP = { 30: 'titan', 659: 'super', 547: 'carrier', 485: 'dread', 1538: 'fax', 4594: 'lancer', 5120: 'cmdcar' };   // 5120: command carriers, capitals of late 2026
  var CAP_W = { dread: 3, fax: 3, lancer: 2.5, carrier: 1.5, cmdcar: 1.5, super: 4, titan: 5 };
  var CAP_DECAY = 30, CAP_HOLE = 10, CAP_HOLE_DAYS = 180;
  /* scores shown out of 100: 100 x (1 - exp(-score / 3)) */
  function to100(s) { return Math.round(100 * (1 - Math.exp(-s / 3))); }
  function capitalProfile(kms, charId, types, now) {
    now = now || Date.now() / 1000;
    var rows = [], all = 0, once = {};
    (kms || []).forEach(function (k) {
      var t = Date.parse(k.killmail_time) / 1000, s = k.solar_system_id, v = k.victim || {};
      if (v.character_id === charId && types.group(v.ship_type_id) !== 29) { all++; if (CAP[types.group(v.ship_type_id)]) rows.push({ t: t, s: s, ty: v.ship_type_id, lost: 1, id: k.killmail_id }); }
      (k.attackers || []).forEach(function (a) {
        if (a.character_id !== charId || !a.ship_type_id || types.group(a.ship_type_id) === 29) return;
        all++; if (CAP[types.group(a.ship_type_id)]) rows.push({ t: t, s: s, ty: a.ship_type_id, lost: 0, id: k.killmail_id, w: a.weapon_type_id });
      });
    });
    if (!rows.length) return { capital: false, appearances: all };
    var hull = {}, hullN = {}, kinds = {}, kindW = {}, kindS = {}, holes = {}, score = 0, last = 0, lost = 0, fights = 0;
    rows.sort(function (a, b) { return b.t - a.t; }).forEach(function (r) {
      var key = r.ty + ':' + r.s + ':' + Math.floor(r.t / 3600), kd = CAP[types.group(r.ty)];
      kinds[kd] = (kinds[kd] || 0) + 1; last = Math.max(last, r.t); if (r.lost) lost++;
      if (once[key]) return; once[key] = 1; fights++; hullN[r.ty] = (hullN[r.ty] || 0) + 1;
      var w = Math.exp(-(now - r.t) / (CAP_DECAY * 86400));
      hull[r.ty] = (hull[r.ty] || 0) + w; kindW[kd] = (kindW[kd] || 0) + w; kindS[kd] = (kindS[kd] || 0) + w * CAP_W[kd]; score += w * CAP_W[kd];
      if (isWh(r.s) && now - r.t <= CAP_HOLE_DAYS * 86400) holes[r.s] = (holes[r.s] || 0) + w * CAP_W[kd];
    });
    var byW = function (m) { return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }); };
    var mainKind = byW(kindW)[0];
    return { capital: true, score: Math.round(score * 100) / 100, score100: to100(score), mainKind: mainKind, kinds: kinds, kindScore: kindS,
      hulls: byW(hull).slice(0, 3).map(function (t) { return { type: +t, kind: CAP[types.group(+t)], n: hullN[t], w: Math.round(hull[t] * 100) / 100 }; }),
      fights: fights, losses: lost, last: new Date(last * 1000).toISOString().slice(0, 10), daysAgo: Math.floor((now - last) / 86400),
      share: Math.round(rows.length / (all || 1) * 100) / 100, alt: rows.length / (all || 1) >= 0.8 && rows.length >= 3,
      holes: byW(holes).slice(0, 5).map(function (h) { return [+h, Math.round(holes[h] * 100) / 100]; }),
      strength: score >= 3 ? 'strong' : score >= 1 ? 'some' : 'old',   /* score100 >= 63 / >= 28 / below */
      evidence: rows.slice(0, 5).map(function (r) { return r.id; }) };
  }
  /* the capital pilots among charIds (e.g. pilots seen in a hole), listed by score + CAP_HOLE x their capital use in
     this hole (last 180 days): those with capital records in this hole come first */
  function holeCapitalPilots(kms, charIds, sys, types, now) {
    return charIds.map(function (c) {
      var p = capitalProfile(kms, c, types, now); if (!p.capital) return null;
      var inHole = 0; p.holes.forEach(function (h) { if (h[0] === sys) inHole = h[1]; });
      return { id: c, order: Math.round((p.score + CAP_HOLE * inHole) * 100) / 100, inHole: inHole > 0, profile: p };
    }).filter(Boolean).sort(function (a, b) { return b.order - a.order; });
  }

  /* ---- contribution, sorties and the next sortie (research bench-weight.js, bench-sortie.js, ml-next.js) ----
     Contribution of one attacker on one killmail: fleet size decay (9 or fewer attackers count in full, then
     1 / (1 + (n - 9) / 10)) times 0.5 + 0.5 x their part (damage share against an even split of up to 10, or a
     final blow). A tag of a few percent in a 200-pilot blob counts about 0.03; a solo kill counts 1. On the time
     split this beat 1 per kill for companions, small-fight win share, hulls and capital use (bench-weight.json).
     Sortie: one pilot in one hull, each record less than 3 hours after the one before; losing the hull ends it.
     Pods are left out. Next sortie: a conditional logit over the pilot's own hulls / regions / 3-hour blocks (UTC),
     trained on one month and tested on the next (WC_COMBAT.next); the top pick's chance is the fit month's hit rate
     for that raw probability. */
  var SMALL = 9, GAP = 3 * 3600, DAYS = 86400;
  function contrib(n, share, fb) {
    var size = n <= SMALL ? 1 : 1 / (1 + (n - SMALL) / 10);
    return size * (0.5 + 0.5 * Math.max(Math.min(1, share * Math.min(n, 10)), fb ? 1 : 0));
  }
  function weightOf(k, a) {
    var att = k.attackers || [], tot = (k.victim && k.victim.damage_taken) || 0;
    if (!tot) att.forEach(function (x) { tot += x.damage_done || 0; });
    return contrib(att.length, (a.damage_done || 0) / (tot || 1), a.final_blow);
  }
  /* the pilot's own records, oldest first: {t (s), hull, sys, loss, n, w}; pods, shuttles and rookie ships are left out */
  var SKIP_G = { 29: 1, 31: 1, 237: 1 };
  function records(kms, charId, types) {
    var out = [], seen = {};
    (kms || []).forEach(function (k) {
      if (!k || seen[k.killmail_id]) return; seen[k.killmail_id] = 1;
      var t = Date.parse(k.killmail_time) / 1000, n = (k.attackers || []).length, v = k.victim || {};
      if (isNaN(t)) return;
      if (v.character_id === charId && v.ship_type_id && !SKIP_G[types.group(v.ship_type_id)]) out.push({ t: t, hull: v.ship_type_id, sys: k.solar_system_id, loss: 1, n: n, w: 0 });
      (k.attackers || []).forEach(function (a) {
        if (a.character_id === charId && a.ship_type_id && !SKIP_G[types.group(a.ship_type_id)]) out.push({ t: t, hull: a.ship_type_id, sys: k.solar_system_id, loss: 0, n: n, w: weightOf(k, a) });
      });
    });
    return out.sort(function (a, b) { return a.t - b.t; });
  }
  function sorties(recs) {
    var open = {}, all = [];
    recs.forEach(function (e) {
      var s = open[e.hull];
      if (!s || e.t - s.end > GAP) { s = { hull: e.hull, start: e.t, end: e.t, sys: e.sys, kills: 0, wk: 0, loss: 0, small: 0, n: e.n }; open[e.hull] = s; all.push(s); }
      s.end = e.t; s.n = Math.min(s.n, e.n); if (e.n <= SMALL) s.small = 1;
      if (e.loss) { s.loss = 1; delete open[e.hull]; } else { s.kills++; s.wk += e.w; }
    });
    return all;
  }
  /* hulls by sorties: [{hull, sorties, small, kills, losses, last, w}], ordered by w: each sortie by the size of its
     smallest fight and, with now (s), its age (30 days). Of the later sorties the first three hulls were 38.4% (39.9%
     of those with a small fight), against 37.3% (38.3%) for plain sortie counts and 34.3% (33.7%) for kills
     (research analysis/blob/bench-own.js, 3,112 pilots) */
  function sortieHulls(S, now) {
    var m = {};
    S.forEach(function (s) {
      var x = m[s.hull] = m[s.hull] || { hull: s.hull, sorties: 0, small: 0, kills: 0, losses: 0, last: 0, w: 0 };
      x.sorties++; x.small += s.small; x.kills += s.kills; x.losses += s.loss; x.last = Math.max(x.last, s.end);
      x.w += (s.n <= SMALL ? 1 : 1 / (1 + (s.n - SMALL) / 10)) * (now ? Math.exp(-Math.max(0, now - s.start) / (30 * DAYS)) : 1);
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.w - a.w || b.last - a.last; });
  }
  /* candidates and scores for one field ('hull', 'region', 'block'); keyOf(sortie) gives the field's key */
  function nextSortie(recs, now, model, keyOf, limit, many) {
    var hist = recs.filter(function (e) { return e.t < now; }).slice(-(limit || 250));
    if (hist.length < 10 || !model) return null;
    var S = sorties(hist), C = {}, order = [];
    S.forEach(function (s) {
      var key = keyOf(s); if (key == null) return;
      var x = C[key]; if (!x) { x = C[key] = { sorties: 0, r7: 0, r30: 0, kills: 0, wk: 0, losses: 0, small: 0, lastT: 0 }; order.push(key); }
      var age = (now - s.start) / DAYS;
      x.sorties++; x.r7 += Math.exp(-age / 7); x.r30 += Math.exp(-age / 30); x.kills += s.kills; x.wk += s.wk; x.losses += s.loss; x.small += s.small; x.lastT = Math.max(x.lastT, s.start);
    });
    if (!order.length) return null;
    var last = S[S.length - 1], lk = keyOf(last);
    var sc = order.map(function (key) {
      var x = C[key], v = [Math.log(1 + x.sorties), Math.log(1 + x.r7), Math.log(1 + x.r30), Math.log(1 + x.kills), Math.log(1 + x.wk), Math.log(1 + x.losses),
        x.small / x.sorties, Math.log(1 + (now - x.lastT) / DAYS), key === lk ? 1 : 0, key === lk && last.loss ? 1 : 0];
      var z = 0; for (var j = 0; j < v.length; j++) z += (v[j] - model.mu[j]) / model.sd[j] * model.b[j];
      return { key: key, z: z, sorties: x.sorties, kills: x.kills };
    });
    var mx = Math.max.apply(null, sc.map(function (x) { return x.z; })), P = 0;
    sc.forEach(function (x) { x.p = Math.exp(x.z - mx); P += x.p; });
    sc.forEach(function (x) { x.p /= P; });
    sc.sort(function (a, b) { return b.p - a.p; });
    var cal = 0; (model.calib || []).forEach(function (c) { if (sc[0].p >= c[0]) cal = c[1]; });
    return { top: sc.slice(0, many || 3), chance: cal, sorties: S.length };
  }

  /* ---- who comes along: when x is out, does y (an alt, or the main) show up in that fight, and in which hull ----
     Fights of x: killmails in one system no more than half an hour apart, fleet fights over 60 left out; y came when
     they are on a killmail there within half an hour of it. Chance: the share of x's fights, newer ones heavier (30
     days). Hull: half the next-sortie model on y's own records, half what y flew when x was there. since: from when both
     characters' pages are complete. Research analysis/alts/expect.js, about 2,100 fights of six known players, each
     predicted from what came before it: the chance is right (said 93%: 93%, 55%: 53%, 35%: 41%); the first hull 30%
     (22% for y's recent sorties alone), one of the first three 50%. */
  var WITH = { gap: 1800, big: 60, days: 100, min: 10 };
  function comesAlong(kms, x, y, types, now, since, model) {
    var from = Math.max(since || 0, now - WITH.days * DAYS), ok = function (k) { return (k.attackers || []).filter(function (a) { return a.character_id; }).length <= WITH.big; };
    var use = kms.filter(ok), fights = function (id) {
      var open = {}, all = [];
      records(use, id, types).forEach(function (e) {
        if (e.t < from) return;
        var f = open[e.sys];
        if (!f || e.t - f.e > WITH.gap) { f = open[e.sys] = { sys: e.sys, s: e.t, e: e.t, h: {} }; all.push(f); }
        f.e = e.t; f.h[e.hull] = (f.h[e.hull] || 0) + 1;
      });
      return all;
    };
    var X = fights(x), Y = fights(y), came = 0, w = 0, a = 0, hull = {}, hw = 0;
    if (X.length < WITH.min) return null;
    X.forEach(function (f) {
      var u = Math.exp(-(now - f.s) / (30 * DAYS)), h = {}, hit = Y.filter(function (q) { return q.sys === f.sys && q.s <= f.e + WITH.gap && q.e >= f.s - WITH.gap; });
      w += u; if (!hit.length) return;
      came++; a += u;
      hit.forEach(function (q) { Object.keys(q.h).forEach(function (k) { h[k] = (h[k] || 0) + q.h[k]; }); });
      var top = Object.keys(h).sort(function (m, n) { return h[n] - h[m]; })[0];
      hull[top] = (hull[top] || 0) + u; hw += u;
    });
    var next = nextSortie(records(use, y, types), now, model, function (s) { return String(s.hull); }), mix = {};
    Object.keys(hull).forEach(function (k) { mix[k] = (next ? 0.5 : 1) * hull[k] / hw; });
    if (next) next.top.forEach(function (n) { mix[n.key] = (mix[n.key] || 0) + (hw ? 0.5 : 1) * n.p; });
    return { fights: X.length, came: came, p: (a + 0.5) / (w + 1),
      with: Object.keys(hull).sort(function (m, n) { return hull[n] - hull[m]; }).slice(0, 8).map(function (k) { return [+k, Math.round(1000 * hull[k] / hw) / 1000]; }),
      hulls: Object.keys(mix).sort(function (m, n) { return mix[n] - mix[m]; }).slice(0, 3).map(function (k) { return [+k, Math.round(mix[k] * 1000) / 1000]; }) };
  }

  /* ---- role per sortie (research ml-role.js) ----
     The truth is each lost ship's fit: a cyno, 2+ remote repairers, a command burst, 2+ e-war modules, a probe
     launcher or cloak with at most one gun, tackle on a small hull, else damage; capitals, bombers, shuttles and
     industrials by hull. The model is how often each hull carried each role in 5M losses (WC_COMBAT.role); the
     pilot's own last fit of that hull wins when they lost one. On losses after the split, combat hulls: fixed hull
     table 61.5%, hull model 82.0%, with the pilot's own fits 88.7%. */
  var R_CAP = { 485: 1, 4594: 1, 547: 1, 659: 1, 30: 1 }, R_OTHER = { 29: 1, 31: 1, 28: 1, 380: 1, 1202: 1, 513: 1, 902: 1, 463: 1, 543: 1, 883: 1, 941: 1, 1022: 1, 5087: 1, 4902: 1, 1283: 1 };
  var R_WEAPON = { 53: 1, 55: 1, 74: 1, 506: 1, 507: 1, 508: 1, 509: 1, 510: 1, 511: 1, 771: 1, 524: 1, 1245: 1, 1673: 1, 1674: 1, 1986: 1, 4060: 1, 72: 1, 862: 1 };
  // A ship carries one mutadaptive remote repairer at most, so one of them is logistics already on a hull without guns, and on
  // a logistics ship or cruiser without the Triglavian gun: the Zarmazds and Rodivas lost had small smartbombs against drones
  // or a civilian gun, to be on the killmail, beside it (118 losses: 12 called logistics before, all of them now)
  function oneRep(one, w, tri, hg) { return one > 0 && (!w || (!tri && (hg === 832 || hg === 26))); }
  var MUTA = 2018, TRI_GUN = 1986, R_REMOTE = { 325: 1, 41: 1, 1697: 1, 1698: 1, 2018: 1, 585: 1 }, R_EWAR = { 201: 1, 208: 1, 291: 1, 379: 1 }, R_TACKLE = { 52: 1, 589: 1, 899: 1 };
  var R_SMALL = { 25: 1, 831: 1, 324: 1, 420: 1, 1305: 1, 541: 1, 894: 1, 893: 1, 1534: 1, 830: 1, 834: 1 };
  function fitRole(items, hg, types) {
    if (R_CAP[hg]) return 'capital';
    if (R_OTHER[hg]) return 'other';
    if (hg === 834) return 'bomber';
    var w = 0, rem = 0, one = 0, tri = 0, cmd = 0, ew = 0, tk = 0, cyno = 0, probe = 0, cloak = 0, mods = 0;
    (items || []).forEach(function (it) {
      if (!(it.flag >= 11 && it.flag <= 34)) return;
      var g = types.group(it.item_type_id); mods++;
      if (R_WEAPON[g]) w++; if (R_REMOTE[g]) rem++; if (g === MUTA) one++; if (g === TRI_GUN) tri++; if (g === 1770) cmd++; if (R_EWAR[g]) ew++; if (R_TACKLE[g]) tk++;
      if (g === 658) cyno++; if (g === 481) probe++; if (g === 330) cloak++;
    });
    if (!mods) return null;
    if (cyno) return 'cyno';
    if (rem >= 2 || oneRep(one, w, tri, hg)) return 'logi';
    if (cmd) return 'command';
    if (ew >= 2) return 'ewar';
    if ((probe || cloak) && w <= 1) return 'covert';
    if (tk && R_SMALL[hg]) return 'tackle';
    return 'dps';
  }
  // titans, force auxiliaries and haulers go by the hull, over the model, which has them under capital, logi and other
  // (owner, 2026-12-23). A hauler lost with a cyno fitted was there to light it
  var BY_HULL = { 30: 'titan', 1538: 'fax', 5120: 'command', 28: 'hauler', 380: 'hauler', 1202: 'hauler', 513: 'hauler', 902: 'hauler' };
  // the model was fitted when two remote repairers made a logistics ship, so it calls these two damage dealers (89% and 83%)
  var BY_TYPE = { 49713: 'logi', 49712: 'logi' };   // Zarmazd, Rodiva
  function hullRole(v, types) {
    var r = BY_HULL[types.group(v.ship_type_id)];
    return r === 'hauler' && (v.items || []).some(function (it) { return it.flag >= 11 && it.flag <= 34 && types.group(it.item_type_id) === 658; }) ? 'cyno' : r;
  }
  /* role shares over the pilot's sorties: [{role, share}], plus how many sorties used the pilot's own fit */
  function pilotRoles(kms, charId, S, types, model) {
    if (!model || !S || !S.length) return null;
    var own = {}, last = {};
    (kms || []).forEach(function (k) {
      var v = k.victim || {}; if (v.character_id !== charId || !v.ship_type_id) return;
      var t = Date.parse(k.killmail_time), r = hullRole(v, types) || fitRole(v.items, types.group(v.ship_type_id), types);
      if (r && !(last[v.ship_type_id] > t)) { own[v.ship_type_id] = r; last[v.ship_type_id] = t; }
    });
    var R = model.roles, sum = R.map(function () { return 0; }), byOwn = 0, more = {};
    S.forEach(function (s) {
      var p, h = own[s.hull] || BY_TYPE[s.hull] || BY_HULL[types.group(s.hull)];
      if (h && R.indexOf(h) < 0) { more[h] = (more[h] || 0) + 1 / S.length; if (own[s.hull]) byOwn++; return; }
      if (h) { p = R.map(function (r) { return r === h ? 1 : 0; }); if (own[s.hull]) byOwn++; }
      else p = model.hull[s.hull] || model.group[types.group(s.hull)] || R.map(function (r) { return r === 'dps' ? 1 : 0; });
      p.forEach(function (x, i) { sum[i] += x / S.length; });
    });
    return { shares: R.map(function (r, i) { return { role: r, share: Math.round(sum[i] * 1000) / 1000 }; })
      .concat(Object.keys(more).map(function (r) { return { role: r, share: Math.round(more[r] * 1000) / 1000 }; })).filter(function (x) { return x.share >= 0.01; })
      .sort(function (a, b) { return b.share - a.share; }), sorties: S.length, ownFit: byOwn };
  }

  /* ---- ships lost while ratting or mining (research analysis/pve/) ----
     Ratting: a rat's faction is on the killmail (pirates, Sleepers, Drifters, rogue drones, Triglavians; not CONCORD, the
     empires' militias or the two insurgency corporations, who shoot people in fights too), or the pilot lost a tractor
     unit in that system within an hour. Rats also shoot whoever comes for the ratter, so with rats alone the loss does not
     count when the ship had a scrambler, disruptor or bubble, or the pilot shot somebody else's ship there within the
     hour (30-40% of the pilots with tackle did, 1-7% of most without). A cruiser or larger without one tank module does
     not count on the rats alone either: it waited for other pilots there (an own tractor unit was lost at the same place
     and hour with 8.2% of the tanked ones, 0.5% of the others and 0.2% where no rats were; 57,400 losses). For frigates and
     destroyers the tank says nothing. Hulls that scout, haul, tackle, repair or lead do not rat. Mining: a harvester was fitted; the hull alone says little, since 3 of 4 Ventures lost without one carried a
     cyno. Abyssal losses are left out: nobody can be caught there.
     p: how often pilots with that many such losses in 120 days had another in the next 60, fitted on 90,666 pilots at
     2026-10-01. On 89,136 others at 2026-10-20 every step came out within 0.06 and the log loss fell from 0.275 to 0.241
     (ratting) and from 0.165 to 0.147 (mining). The share of the losses says far less than their number (20% against 38%). */
  var PVE = { days: 120, ahead: 60, mark: 3, tested: 89136, steps: [0, 1, 2, 3, 4, 5, 7, 10, 15],
    rat: { base: 0.08, marked: 0.38, p: [0.042, 0.14, 0.194, 0.269, 0.328, 0.407, 0.506, 0.57, 0.7] },
    mine: { base: 0.037, marked: 0.27, p: [0.018, 0.077, 0.154, 0.188, 0.231, 0.272, 0.383, 0.53, 0.651] } };
  var RATS = { 500010: 1, 500011: 1, 500012: 1, 500019: 1, 500020: 1, 500021: 1, 500024: 1, 500025: 1, 500026: 1 }, INSURGENTS = { 1000436: 1, 1000437: 1 };
  var HARVEST = { 54: 1, 464: 1, 483: 1, 737: 1, 4138: 1 }, TRACTOR = { 33475: 1, 33700: 1, 33702: 1, 56701: 1, 81951: 1 }, NOT_LOST = { 29: 1, 31: 1, 237: 1 }, TACKLE_FIT = { 52: 1, 899: 1, 589: 1 };
  var NO_RATTER = { 830: 1, 28: 1, 380: 1, 1202: 1, 513: 1, 902: 1, 831: 1, 541: 1, 894: 1, 893: 1, 833: 1, 906: 1, 832: 1, 1527: 1, 1534: 1, 941: 1, 883: 1, 4902: 1, 1283: 1 };
  /* ---- which of them were at a deadspace complex or on a mission (owner, 2026-12-26: "데드도는놈이라던지 이런거 구분 좀 가능하려나? 드랍템 같은거 보고") ----
     ded: overseer's personal effects or the key to a complex in the hold, or an overseer on the killmail. Rated and unrated complexes
     and escalations are not told apart. The keys are those named after a complex (their carriers had overseer's effects aboard as
     well in 8 to 81% of the losses); the plain "Gate Key" and Zbikoki's Hacker Card (2% and 12%) belong to missions, where their
     carriers were shot by mission NPCs. Deadspace modules in the hold say nothing: haulers and scouts carry them as often.
     mis: an NPC of the groups "Mission ..." or "Storyline Mission ..." on the killmail (without the two that shoot new pilots in their
     first frigates), or an item only missions ask for in the hold. Seven of ten such losses were to the burner missions; pirates of
     ordinary missions look like those of any other site.
     The hull and the tackle rule of ratting stand for complexes; with mission NPCs on the mail neither made a difference (2+ such
     losses in a scout or logistics hull: 25% again, with a scrambler: 22%).
     Two in 120 days make the mark. Of 178,523 pilots who lost a ship in 120 days to 2026-10-26, these had another such loss in the
     next 60: complexes 17.5% with the mark (553), 5.3% with one loss, 0.5% of all; missions 23.2% (2,127), 7.4%, 1.0%.
     NPC types from CCP's static data of 2026-12-17. A range holds nothing else but numbers without a type: an anchored bubble or a
     control tower is an attacker without a pilot too, and some of their numbers lie between those of the NPCs. */
  /* ---- who runs the Abyss, and who explores (owner, 2026-12-26: "카드 두 개 추가") ----
     aby: a ship lost in the Abyss with NPCs alone on the killmail; with a pilot on it, it was a fight of players. explo: a ship lost
     elsewhere with a data or relic analyzer fitted, whatever the hull; loot: of those, with finds of such sites in the hold (the list
     of app/localact.js). The systems from 34000000 on are not the Abyss but the tutorial's: all 1,352 ships lost there in 180 days
     were civilian Asteros, 1,148 pilots, none with an analyzer fitted. Two in 120 days make the mark, as above.
     Of 179,645 pilots who lost a ship in 120 days to 2026-10-26, these lost another the same way in the next 60: Abyss 19.0% with the
     mark (3,446), 7.8% with one loss, 1.2% of all; exploration 26.9% (12,915), 10.5%, 4.7%. The share of such losses among all of a
     pilot changes little (22 to 30%), so their number decides. */
  PVE.aby = { base: 0.012, marked: 0.19 }; PVE.explo = { base: 0.047, marked: 0.269 }; PVE.runTested = 179645;
  var ABYSS = 32e6, TUTORIAL = 34e6, ANALYZER = 538, LOOT = spans('11496,20110,20114-20115,20171-20172,20410-20421,20423-20425,21073-21082,21084-21089,21568-21572,21584-21596,21719-21733,23128-23177,25588-25625,25887,28867,30744-30747,34201-34208,34540-34549,34551-34560,34575,36902,42226,52309,54970-54972,78886-78887,81051,85316');
  PVE.site = 2; PVE.siteTested = 178523; PVE.ded = { base: 0.005, marked: 0.175 }; PVE.mis = { base: 0.01, marked: 0.232 };
  var EFFECTS = [19400, 19422], KEYS = spans('17826-17827,17853-17856,17892,17904-17907,17910,17985-17990,17995,17998,19585-19586,19954,20103,25304');
  var ERRAND = spans('2074,2076,3814,11742,16630,20456-20458,22796,28260,29229,30975,32408');
  var OVERSEER = spans('2846-2847,3821,3823,3825,3827,3882,3884,3889-3891,4010,4012,4015,4354-4356,15396,15413-15415,17141-17142,17162,17165-17166,17283-17285,17412-17413,' +
    '17615-17616,17744-17746,17749,17800,17823-17824,17890,17900,17903,17973,17997,18004,18024,18565,18584,18641,19423-19424,19592,19620,19701,19704,19731,' +
    '20078-20080,20173-20174,22716,22759,24582,24584,25306,25374,25407,25549,25578,25581,25808,25818,25848,25865,25870-25873,25877,25881,25884,25886,25990,' +
    '25995,26117-26119,26130,26142,26264,26661,26678-26694,26714,26716,26745,26749,26753,26756-26758,26763-26766,26768-26772,26793,26796-26803,26807-26833,' +
    '26844,26862-26866,26881,28506-28507,28509,28863-28864');
  var MISSION = spans('2045,2222,2224,2378,2594,2877-2879,2882-2885,2916,3070,3921,3959-3961,10110,11593-11600,11636-11639,11650-11652,11655-11677,11679,11681-11685,11699,' +
    '11704-11705,11708,11710-11714,11721-11722,11745,11947-11948,12029,12046-12048,12197,12244,12251-12256,12388-12440,12464,12835,12892,12996-12999,' +
    '13104-13105,13107-13112,13163,13201,13268,13513-13514,13670-13673,13771-13772,13895-13917,14294,14349-14356,14359-14364,14478-14482,15320-15330,' +
    '15333-15352,15354-15395,15411-15412,15577-15586,15969-15978,15982-15991,16010-16024,16027-16028,16030-16031,16033-16040,16087-16102,16104-16117,' +
    '16160-16164,16170-16178,16190-16193,16195-16203,16208-16209,16212,16226,16244,16250-16252,16254-16256,16287-16288,16545,16553-16560,16570-16590,' +
    '16607-16613,16615-16616,16618-16621,16626-16628,16698-16703,16870-16873,17622,17625,17742,17846,17851,17917,18573-18579,18656,18678,19589,19662,19674,' +
    '19676-19677,19679,19681-19683,19768-19769,20163,20279,20324,20330-20335,20359,20363,20370,20373,20435-20442,20459-20461,20545,20547,20549,20552,20714,' +
    '21049,21056,21061,21063,21065,21068,21090,21092,21101-21103,21127,21181,21448,21452,21490,21495,21503,21515,21518,21563,21597,21618,21621,21630,21636,' +
    '21643,21647-21658,21660,21670,21675,21735,21786-21788,21792,21794-21796,21840,21859-21860,21881-21882,21886-21887,21972,22040-22042,22048,22052,' +
    '22057-22058,22075-22076,22079,22082,22086,22088,22091-22094,22097,22104-22106,22153-22154,22160,22171,22233,22235-22240,22246,22250-22253,22273-22276,' +
    '22316,22322-22324,22706,22753,22789,22800,23233,23235,23271,23422,23557,23596,23598,23601,23609,23612,23614,23616,23619,23623,23628,23685,23873,23951,' +
    '23955-23959,23965,24258-24261,24271,24282,24307,24454-24455,24583,24661-24662,24718,24754,24757,24759,24777-25142,25144-25180,25183-25202,25389,25400,' +
    '25557,25576,25814,25820,25883,26139,26212,26227,26244,26246,26279,26284-26285,26454,26741-26742,26744,26748,26767,26795,26806,26848,26859,26867,' +
    '26878-26880,26882-26885,26959,26969-26970,27001,27287,27295-27298,27717-27721,27898-27901,28160-28163,28167-28182,28826,29019,29024-29025,29144-29147,' +
    '29200-29201,29228,29233-29245,29290-29293,29466,29665-29667,29671-29707,29746-29893,29904-29927,30725-30742,30763-30766,30769-30773,30790-30792,' +
    '30818-30819,30948,30950,30970-30974,30995,32190,32230,32268-32269,32293,32296-32297,32348,32384,32388,32390,32392,32446-32457,32784-32786,33805-33806,' +
    '34141-34145,34154-34155,34182-34187,34592,34783,34785,35646,35689,36846-36848,40574,45050-45051,45057,45461-45469,46027,46275,50110-50111,64404,96298,' +
    '96301,96322');
  function spans(s) { return s.split(',').map(function (x) { var p = x.split('-'); return [+p[0], +(p[1] || p[0])]; }); }   // in rising order
  function within(l, n) { var a = 0, b = l.length - 1, m; while (a <= b) { m = (a + b) >> 1; if (n < l[m][0]) b = m - 1; else if (n > l[m][1]) a = m + 1; else return true; } return false; }
  // what a lost ship shows of the site: {ded: [effects, keys, overseers], mis: [NPCs, items]}, each 0 or 1
  function siteOf(k, hull, tackle) {   // hull: one that does such sites itself
    var hold = [], npc = (k.attackers || []).filter(function (a) { return !a.character_id && a.ship_type_id; }).map(function (a) { return a.ship_type_id; });
    (k.victim.items || []).forEach(function (it) { hold.push(it.item_type_id); (it.items || []).forEach(function (x) { hold.push(x.item_type_id); }); });
    var any = function (l, list) { return l.some(function (n) { return within(list, n); }) ? 1 : 0; };
    return { ded: hull && !tackle ? [any(hold, [EFFECTS]), any(hold, KEYS), any(npc, OVERSEER)] : [], mis: [any(npc, MISSION), hull ? any(hold, ERRAND) : 0] };
  }
  var SMALL_HULL = { 25: 1, 324: 1, 420: 1, 1305: 1, 834: 1 };   // frigate and destroyer size
  // harvesters too rare to be in the module table
  var HARVEST_T = { 5231: 1, 5233: 1, 5235: 1, 5237: 1, 5241: 1, 5243: 1, 12108: 1, 22921: 1, 25542: 1, 28369: 1, 54658: 1, 74256: 1, 90483: 1, 95895: 1 };
  // a cruiser or larger without one tank module; not said when a module is unknown (the module table did not load)
  function bare(v, types) {
    if (SMALL_HULL[types.group(v.ship_type_id)]) return false;
    var o = slots(v.items, types);
    return tankOf(o, types) === 'none' && ['mid', 'low', 'rig'].every(function (s) { return Object.keys(o[s]).every(function (ty) { return types.group(+ty); }); });
  }
  /* kms: killmails of the pilot, NPC-only ones too; a lost deployable carries its owner in k.gear (app/opintel.js) */
  function pve(kms, charId, types, now) {
    var seen = {}, lost = [], mtu = [], shots = [], out = { rat: null, mine: null, ded: null, mis: null, aby: null, explo: null };
    (kms || []).forEach(function (k) {
      var v = (k && k.victim) || {}, t = k && Date.parse(k.killmail_time) / 1000;
      if (!t || seen[k.killmail_id] || t > now || t < now - PVE.days * 86400 - 3600) return;
      seen[k.killmail_id] = 1;
      if (k.gear === charId) { if (TRACTOR[v.ship_type_id]) mtu.push([t, k.solar_system_id]); return; }
      if (v.character_id === charId && v.ship_type_id && !NOT_LOST[types.group(v.ship_type_id)] && !(k.solar_system_id >= TUTORIAL) && t >= now - PVE.days * 86400) lost.push([t, k]);
      else if (v.ship_type_id && types.group(v.ship_type_id) !== 29 && v.character_id && (k.attackers || []).some(function (a) { return a.character_id === charId; })) shots.push([t, k.solar_system_id]);
    });
    var near = function (list, t, k) { return list.some(function (m) { return m[1] === k.solar_system_id && Math.abs(m[0] - t) <= 3600; }); };
    lost.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (x) {
      var put = function (kind) {
        var o = out[kind] = out[kind] || { n: 0, hulls: {} };
        o.n++; o.hulls[k.victim.ship_type_id] = (o.hulls[k.victim.ship_type_id] || 0) + 1; o.last = x[0]; o.sys = k.solar_system_id;
        return o;
      };
      var k = x[1];
      if (k.solar_system_id >= ABYSS) { if (!(k.attackers || []).some(function (a) { return a.character_id; })) put('aby').sys = 0; return; }   // the place says nothing: it is gone
      var fit = (k.victim.items || []).filter(function (it) { return it.flag >= 11 && it.flag <= 34; }), has = function (g, t) { return fit.some(function (it) { return g[types.group(it.item_type_id)] || (t && t[it.item_type_id]); }); };
      var rats = (k.attackers || []).some(function (a) { return !a.character_id && RATS[a.faction_id] && !INSURGENTS[a.corporation_id]; });
      var kind = has(HARVEST, HARVEST_T) ? 'mine' : NO_RATTER[types.group(k.victim.ship_type_id)] ? '' : near(mtu, x[0], k) || (rats && !has(TACKLE_FIT) && !near(shots, x[0], k) && !bare(k.victim, types)) ? 'rat' : '';
      if (kind) put(kind);
      if (fit.some(function (it) { return types.group(it.item_type_id) === ANALYZER; })) {
        var e = put('explo'), found = (k.victim.items || []).some(function (it) { return it.flag === 5 && [it].concat(it.items || []).some(function (y) { return within(LOOT, y.item_type_id); }); });
        e.by = [((e.by && e.by[0]) || 0) + (found ? 1 : 0)];
      }
      if (kind === 'mine') return;
      // beside ratting, not in its place: the chances of PVE.rat were fitted with these losses among them
      var on = siteOf(k, !NO_RATTER[types.group(k.victim.ship_type_id)], has(TACKLE_FIT));
      ['ded', 'mis'].forEach(function (s) {
        if (!on[s].some(Boolean)) return;
        var o = put(s); o.by = on[s].map(function (n, i) { return n + ((o.by && o.by[i]) || 0); });
      });
    });
    Object.keys(out).forEach(function (kind) {
      var o = out[kind], i = 0;
      if (!o) return;
      if (PVE[kind].p) { while (i + 1 < PVE.steps.length && o.n >= PVE.steps[i + 1]) i++; o.p = PVE[kind].p[i]; }
      o.hulls = Object.keys(o.hulls).map(function (t) { return [+t, o.hulls[t]]; }).sort(function (a, b) { return b[1] - a[1]; });
    });
    return out;
  }

  /* ---- what the killmails show of each role (the report form, the role marks, tools/reports-lab.js) ----
     A day counts once for a role, however many killmails it left (the day turns at downtime). kinds: tackle (an interceptor,
     interdictor or heavy interdictor, a scrambler, disruptor or web on the killmail, or lost on a small hull), dic (the two
     interdictors), boost (lost with a command burst fitted; the hull alone is no proof, some fleets fly command ships for
     their damage), logi (a logistics hull, or lost with two remote repairers), ewar
     (recon or electronic attack ship, or lost with two e-war modules), bomber, blops, cyno (lost with one in a high slot),
     scout (covert ops, or lost with a probe launcher and at most one gun), haul (an industrial, transport or freighter), jf
     (a jump freighter), gank (lost a ship to CONCORD), smart (a smartbomb did it). all: days with a killmail of players.
     k: kills, counted one by one: n, solo (alone), small (2 to 9 pilots), big (30 or more), ks (outside wormholes) and gate
     (of those, within 300 km of a stargate; only with types.gate, see gateTest) */
  var CONCORD = 1000125, CYNO_FIT = 658, BURST = 1770, BIG = 30, AT_GATE = 3e5;
  var T_HULL = { 831: ['tackle'], 541: ['tackle', 'dic'], 894: ['tackle', 'dic'], 832: ['logi'], 1527: ['logi'], 833: ['ewar'], 906: ['ewar'], 893: ['ewar'], 834: ['bomber'], 898: ['blops'], 830: ['scout'],
    28: ['haul'], 380: ['haul'], 1202: ['haul'], 513: ['haul'], 902: ['haul', 'jf'] };
  function fitTraces(v, types) {
    var w = 0, rem = 0, one = 0, tri = 0, ew = 0, tk = 0, probe = 0, out = [], cmd = 0, cy = 0;
    (v.items || []).forEach(function (it) {
      if (!(it.flag >= 11 && it.flag <= 34)) return;
      var g = types.group(it.item_type_id);
      if (R_WEAPON[g]) w++; if (R_REMOTE[g]) rem++; if (g === MUTA) one++; if (g === TRI_GUN) tri++; if (R_EWAR[g]) ew++; if (R_TACKLE[g]) tk++; if (g === 481) probe++; if (g === BURST) cmd++; if (g === CYNO_FIT && it.flag >= 27) cy++;
    });
    if (tk && R_SMALL[types.group(v.ship_type_id)]) out.push('tackle');
    if (cmd) out.push('boost'); if (rem >= 2 || oneRep(one, w, tri, types.group(v.ship_type_id))) out.push('logi'); if (ew >= 2) out.push('ewar'); if (cy) out.push('cyno'); if (probe && w <= 1) out.push('scout');
    return out;
  }
  // G: data/gates.js. Whether a killmail happened at a stargate: zKillboard names the nearest object, which can be far away
  function gateTest(G) {
    var at = {}, id = 0, g = (G && G.g) || [], i;
    for (i = 0; i + 4 < g.length; i += 5) { id += g[i]; at[id] = i; }
    return function (k) {
      var x = at[(k.zkb || {}).locationID], p = (k.victim || {}).position, a, b, c;
      if (x == null || !p) return false;
      a = p.x - g[x + 2] * G.u; b = p.y - g[x + 3] * G.u; c = p.z - g[x + 4] * G.u;
      return a * a + b * b + c * c <= AT_GATE * AT_GATE;
    };
  }
  function traces(kms, charId, types) {
    var D = {}, seen = {}, out = { k: { n: 0, solo: 0, small: 0, big: 0, ks: 0, gate: 0 } }, K = out.k;
    (kms || []).forEach(function (k) {
      var t = k && Date.parse(k.killmail_time) / 1000, v = (k && k.victim) || {}, day, me, put, n, z = (k && k.zkb) || {};
      if (!t || seen[k.killmail_id]) return;
      seen[k.killmail_id] = 1; day = Math.floor((t - 39600) / DAYS);
      put = function (r) { (D[r] = D[r] || {})[day] = 1; };
      if (v.character_id === charId) {
        if (SKIP_G[types.group(v.ship_type_id)]) return;
        if ((k.attackers || []).some(function (a) { return a.corporation_id === CONCORD; })) put('gank');
        (T_HULL[types.group(v.ship_type_id)] || []).concat(fitTraces(v, types)).forEach(put);
        if (!z.npc) put('all');
        return;
      }
      if (z.npc) return;
      n = 0; (k.attackers || []).forEach(function (a) { if (a.character_id) n++; if (a.character_id === charId) me = a; });
      if (!me || SKIP_G[types.group(me.ship_type_id)]) return;
      put('all'); K.n++; if (n === 1) K.solo++; else if (n <= SMALL) K.small++; else if (n >= BIG) K.big++;
      if (!isWh(k.solar_system_id)) { K.ks++; if (types.gate && types.gate(k)) K.gate++; }
      (T_HULL[types.group(me.ship_type_id)] || []).forEach(put);
      var g = types.group(me.weapon_type_id);
      if (g === 52 || g === 65) put('tackle'); if (g === 72) put('smart');
    });
    Object.keys(D).forEach(function (r) { out[r] = Object.keys(D[r]).length; });
    return out;
  }

  return { traces: traces, gateTest: gateTest, PVE: PVE, pve: pve, comesAlong: comesAlong, isCapital: function (g) { return !!CAP[g]; }, prior: prior, regionKey: regionKey, fitRole: fitRole, pilotRoles: pilotRoles, contrib: contrib, weightOf: weightOf, records: records, sorties: sorties, sortieHulls: sortieHulls, nextSortie: nextSortie, capitalProfile: capitalProfile, holeCapitalPilots: holeCapitalPilots, to100: to100, CAP_GROUP: { titan: 30, super: 659, carrier: 547, dread: 485, fax: 1538, lancer: 4594 }, matchDoctrine: matchDoctrine, threats: threats, whoAt: whoAt, relation: relation, pilotFits: pilotFits, flagsOf: flagsOf, slots: slots, rackOf: rackOf, isCharge: isCharge, SCRAM: SCRAM, tankOf: tankOf,
    M: M, TH: TH };
});
