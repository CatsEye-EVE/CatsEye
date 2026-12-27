/* Cat's Eye pilot analysis: what the records mean, not the records (window.WCInsight, no interface).
   Learned from 203 days of public killmails (EVE Ref daily dumps, 1 June to 20 December 2026, a tenth of all pilots)
   and tested on fights after the cut that it had not seen (research repository, analysis/insight):
   - next: how many pilots the next fight brings, whether a small start grows, whether capitals or black ops come, and
     what they shoot. The pilot's own fights, newer ones more, are pulled toward everyone's average, so five fights do
     not read as a habit. Better than the pilot's own record alone in all five.
   - seen: the chance of a killmail in the next 3 and 24 hours, a logistic model on how lately, how often and at which
     hours they fought.
   - traits: where the pilot stands among all active pilots. Only measures that last are here: the top tenth before the
     cut had to stay in the top quarter in the month after it far more often than chance (25%).
   Rows: [time, system, own hull, pilots attacking (no NPCs), loss, victim hull, capital on their side, black ops on their side, final blow,
   damage share], one per killmail, as the research tools build them. */
(function (root) {
  'use strict';
  var CUT = '2026-11-20', TESTED = 1524, ACTIVE = 4938;
  var MIX = {
    size: {base: [0.1099, 0.1963, 0.2042, 0.2327, 0.2569], tau: 120, A: 4, own: 1.4337, model: 1.2692},
    grow: {base: [0.96, 0.04], tau: 120, A: 8, own: 0.2135, model: 0.1634},
    cap: {base: [0.9353, 0.0647], tau: 0, A: 8, own: 0.2349, model: 0.2162},
    blops: {base: [0.9454, 0.0546], tau: 120, A: 8, own: 0.1915, model: 0.1667},
    prey: {base: [0.0633, 0.277, 0.2638, 0.2176, 0.0332, 0.1209, 0.0242], tau: 120, A: 8, own: 1.6906, model: 1.5305}
  };
  var WHEN = {
    h3: { base: 0.0299, auc: 0.858, aucRate: 0.768,
      mu: [0,1.1683,0.8045,1.9492,-0.3075,-0.2091,0.0305,0.1805,2.9181,0.1838],
      sd: [1,1.1436,0.8719,0.957,0.8287,0.6321,0.1721,0.3846,1.2419,0.1978],
      b: [-4.4218,-0.1758,0.2054,0.3226,0.9496,0.0865,0.1392,0.0475,-0.3113,0.2133] },
    h24: { base: 0.1524, auc: 0.799, aucRate: 0.762,
      mu: [0,1.1685,0.8055,1.9525,0,-0.2063,0.0298,0.1794,2.919,0.1849],
      sd: [1,1.1434,0.8727,0.9561,1,0.6253,0.1702,0.3837,1.2396,0.1992],
      b: [-1.9295,-0.0412,0.2486,0.4059,0,0.091,0.0224,0.0749,-0.2639,0.2293] }
  };
  // key: [mean over all active pilots, values at the 75/90/95/98/99th percentile, share of the top tenth still in the top quarter a month later]
  var TRAITS = {
    win: [0.6235, [0.7789,0.8671,0.9059,0.9414,0.9596], 0.76],
    solo: [0.1219, [0.1366,0.3184,0.4776,0.6517,0.7394], 0.88],
    gang: [0.3966, [0.5586,0.7112,0.78,0.8461,0.8751], 0.8],
    blob: [0.2565, [0.3847,0.6048,0.7026,0.7747,0.8156], 0.92],
    grow: [0.0421, [0.0361,0.1185,0.1565,0.1815,0.2252], 0.67],
    final: [0.2146, [0.2696,0.359,0.4287,0.5054,0.5753], 0.67],
    dmg: [0.2876, [0.3354,0.3831,0.4135,0.4487,0.4742], 0.6],
    dic: [0.0531, [0.0199,0.1288,0.2799,0.52,0.6659], 0.85],
    inty: [0.0309, [0.0116,0.0711,0.1517,0.3086,0.4796], 0.68],
    ewar: [0.0329, [0.0124,0.082,0.1533,0.2837,0.4345], 0.71],
    logi: [0.0132, [0.0047,0.03,0.0675,0.1414,0.2116], 0.62],
    boost: [0.032, [0.0113,0.0752,0.1773,0.317,0.4786], 0.83],
    bomber: [0.0255, [0.0096,0.0641,0.1145,0.2045,0.2861], 0.66],
    blops: [0.0227, [0.0076,0.0314,0.1045,0.2855,0.4809], 0.66],
    t3c: [0.0511, [0.0319,0.1434,0.2514,0.4481,0.6185], 0.76],
    cap: [0.0145, [0.0048,0.0247,0.0639,0.1304,0.2215], 0.65],
    frig: [0.3641, [0.5396,0.7589,0.8341,0.897,0.9306], 0.88],
    up: [0.1683, [0.2233,0.3163,0.4003,0.4851,0.5547], 0.68],
    ind: [0.0631, [0.0748,0.1387,0.1974,0.2965,0.4778], 0.73],
    pcap: [0.0321, [0.0373,0.0801,0.1168,0.1629,0.2239], 0.6],
    struct: [0.1188, [0.1505,0.2485,0.3456,0.5125,0.6223], 0.72],
    pod: [0.1985, [0.273,0.378,0.4512,0.5505,0.6236], 0.74],
    capup: [0.0618, [0.0765,0.1519,0.2124,0.31,0.3979], 0.72],
    blopsup: [0.0503, [0.0432,0.1178,0.2121,0.4234,0.5851], 0.75],
    busy: [3.7634, [4.3597,8.0339,11.417,16.8181,21.832], 0.63],
    home: [0.2391, [0.2,0.3636,0.5217,0.7,0.7838], 0.82],
    hulls: [0, [1.1624,1.4189,1.5766,1.723,1.8027], 0.62],
    clock: [0.4886, [0.4583,0.5789,0.6471,0.7273,0.7778], 0.69]
  };
  var DAY = 86400, POD = 29, MIN = 5, TRAIT_MIN = 10, TRAIT_A = 6, TRAIT_DAYS = 90, SHOW = 5;
  var TOP = [25, 10, 5, 2, 1];   // the percentile steps of TRAITS, as "top N%"
  var set = function (l) { var o = {}; l.forEach(function (x) { o[x] = 1; }); return o; };
  var IND = set([28, 380, 1202, 513, 902, 463, 543, 1283, 941, 883, 4902]), SMALL = set([25, 324, 831, 830, 893, 834, 1305, 420, 1534, 541, 1527, 237, 31]);
  var CRU = set([26, 358, 832, 833, 906, 894, 963, 1972]), BIG = set([419, 1201, 540, 27, 900, 898]), CAP = set([30, 659, 547, 485, 1538, 4594, 5120]), BLOPS = 898;
  var PREY = ['ind', 'small', 'cruiser', 'big', 'cap', 'struct', 'pod'], NOCTIS = 32880;
  function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }

  function rowsOf(kms, id, group) {
    var out = [];
    (kms || []).forEach(function (k) {
      var v = k.victim || {}, at = k.attackers || [], t = Date.parse(k.killmail_time) / 1000, n = at.filter(function (a) { return a.character_id; }).length;   // pilots: rats and guns are no gang
      if (!t || (k.zkb && k.zkb.npc)) return;
      if (v.character_id === id) { out.push([t, k.solar_system_id, v.ship_type_id || 0, n, 1, 0, 0, 0, 0, 0]); return; }
      var me = at.filter(function (a) { return a.character_id === id; })[0], cap = 0, bl = 0, tot = 0;
      if (!me) return;
      at.forEach(function (a) {
        tot += a.damage_done || 0;
        var g = group(a.ship_type_id), ours = a.character_id && ((me.alliance_id && a.alliance_id === me.alliance_id) || a.corporation_id === me.corporation_id);
        if (ours && CAP[g]) cap = 1; else if (ours && g === BLOPS) bl = 1;
      });
      out.push([t, k.solar_system_id, me.ship_type_id || 0, n, 0, v.ship_type_id || 0, cap, bl, me.final_blow ? 1 : 0, (me.damage_done || 0) / (tot || 1)]);
    });
    return out.sort(function (a, b) { return a[0] - b[0]; });
  }
  // one side's records in one system less than 30 minutes apart
  function fights(rows, group) {
    var F = [], open = {};
    rows.forEach(function (r) {
      var f = open[r[1]];
      if (!f || r[0] - f.end >= 1800) F.push(f = open[r[1]] = { t: r[0], end: r[0], sys: r[1], k: [], l: [] });
      f.end = r[0]; (r[4] ? f.l : f.k).push(r);
    });
    F.forEach(function (f) {
      f.n = f.k.reduce(function (m, r) { return Math.max(m, r[3]); }, 0); f.first = f.k.length ? f.k[0][3] : 0;
      f.ship = f.l.filter(function (r) { return group(r[2]) !== POD; }).length;
      f.own = f.k.concat(f.l).map(function (r) { return r[2]; }).filter(function (ty) { return ty && group(ty) !== POD; })[0] || 0;
    });
    return F.filter(function (f) { return f.k.length || f.ship; });
  }
  function preyOf(ty, group) {
    var g = group(ty);
    return ty === NOCTIS || IND[g] ? 'ind' : SMALL[g] ? 'small' : CRU[g] ? 'cruiser' : BIG[g] ? 'big' : CAP[g] ? 'cap' : g === POD ? 'pod' : 'struct';
  }
  function size(n) { return n <= 1 ? 0 : n <= 4 ? 1 : n <= 9 ? 2 : n <= 24 ? 3 : 4; }
  function hot(n, i) { var o = []; for (var k = 0; k < n; k++) o.push(k === i ? 1 : 0); return o; }

  function next(F, now, group) {
    var K = F.filter(function (f) { return f.k.length; });
    if (K.length < MIN) return null;
    var prey = function (f) {
      var v = f.k.map(function (r) { return preyOf(r[5], group); }), s = v.filter(function (x) { return x !== 'pod'; }), u = s.length ? s : v;
      return PREY.map(function (p) { return u.filter(function (x) { return x === p; }).length / u.length; });
    };
    var of = {
      size: function (f) { return hot(5, size(f.n)); }, grow: function (f) { return f.first <= 4 ? hot(2, f.n >= 10 ? 1 : 0) : null; },
      cap: function (f) { return hot(2, f.k.some(function (r) { return r[6]; }) ? 1 : 0); }, blops: function (f) { return hot(2, f.k.some(function (r) { return r[7]; }) ? 1 : 0); }, prey: prey
    }, out = { n: K.length };
    Object.keys(of).forEach(function (k) {
      var M = MIX[k], s = M.base.map(function (v) { return v * M.A; }), w = M.A, n = 0;
      K.forEach(function (f) { var h = of[k](f), u; if (!h) return; n++; u = M.tau ? Math.exp(-Math.max(0, now - f.end) / DAY / M.tau) : 1; w += u; h.forEach(function (v, i) { s[i] += u * v; }); });
      if (k === 'grow' && n < 3) return;   // too few small starts to say
      out[k] = s.map(function (v) { return v / w; });
    });
    return out;
  }
  function seen(F, now, span) {
    var M = WHEN['h' + span], E = F.map(function (f) { return f.end; }).filter(function (e) { return e <= now; }).slice(-120);
    if (E.length < MIN || now - E[E.length - 1] > 30 * DAY) return null;
    var age = (now - E[E.length - 1]) / DAY, n7 = 0, n30 = 0, blk = 0, wd = 0, w = 0, d = new Date(now * 1000).getUTCDay(), act = {}, pb = Math.min(1, (span + 2) / 24);
    E.forEach(function (e) {
      var a = (now - e) / DAY, u, h;
      if (a < 14) act[Math.floor(a)] = 1;
      if (a < 7) n7++;
      if (a < 30) n30++;
      if (a >= 90) return;
      u = Math.exp(-a / 45); w += u; h = ((e - now) % DAY + DAY) % DAY;
      if (h < (span + 1) * 3600 || h > DAY - 3600) blk += u;
      if (new Date(e * 1000).getUTCDay() === d) wd += u;
    });
    var x = [1, Math.min(age, 30) / 7, Math.log(1 + n7), Math.log(1 + n30), Math.log((blk + 3 * pb) / (w + 3) / pb), Math.log((wd + 3 / 7) / (w + 3) * 7), age < 0.125 ? 1 : 0, age < 1 ? 1 : 0, Math.log(1 + age * 4), Object.keys(act).length / 14];
    return 1 / (1 + Math.exp(-sum(x.map(function (v, i) { return M.b[i] * (v - M.mu[i]) / M.sd[i]; }))));
  }

  var rank = function (ty, group) { return { ind: 1, small: 1, cruiser: 2, big: 3, cap: 4 }[preyOf(ty, group)] || 0; };
  // key: [which fights count, the value 0..1 of one fight]
  function shares(group) {
    var kf = function (f) { return f.k.length > 0; }, flown = function (f) { return f.own; }, mean = function (l) { return sum(l) / (l.length || 1); };
    var hull = function (list) { var s = set(list); return [flown, function (f) { return s[group(f.own)] ? 1 : 0; }]; };
    var prey = function (c) { return [kf, function (f) { var s = f.k.map(function (r) { return preyOf(r[5], group); }).filter(function (p) { return p !== 'pod'; }); return s.length ? s.filter(function (p) { return p === c; }).length / s.length : 0; }]; };
    var few = function (f) { return kf(f) && f.n >= 2 && f.n <= 24; };
    return {
      win: [function (f) { return (f.k.length ? f.n : f.l[0][3]) <= 9; }, function (f) { return f.k.length ? (f.ship ? 0.5 : 1) : 0; }],
      solo: [kf, function (f) { return f.n <= 1 ? 1 : 0; }], gang: [kf, function (f) { return f.n >= 2 && f.n <= 9 ? 1 : 0; }], blob: [kf, function (f) { return f.n >= 25 ? 1 : 0; }],
      grow: [function (f) { return kf(f) && f.first <= 4; }, function (f) { return f.n >= 10 ? 1 : 0; }],
      final: [few, function (f) { return mean(f.k.map(function (r) { return r[8]; })); }],
      dmg: [few, function (f) { return Math.min(1, mean(f.k.map(function (r) { return r[9] * r[3]; })) / 3); }],
      dic: hull([541, 894]), inty: hull([831]), ewar: hull([833, 906, 893]), logi: hull([832, 1527]), boost: hull([540, 1534]), bomber: hull([834]), blops: hull([BLOPS]), t3c: hull([963]), cap: hull(Object.keys(CAP)),
      frig: [flown, function (f) { return preyOf(f.own, group) === 'small' ? 1 : 0; }],
      up: [function (f) { return kf(f) && f.n <= 9 && rank(f.own, group); }, function (f) { return Math.max.apply(null, f.k.map(function (r) { return rank(r[5], group); })) > rank(f.own, group) ? 1 : 0; }],
      ind: prey('ind'), pcap: prey('cap'), struct: prey('struct'), pod: [kf, function (f) { return f.k.some(function (r) { return preyOf(r[5], group) === 'pod'; }) ? 1 : 0; }],
      capup: [kf, function (f) { return f.k.some(function (r) { return r[6]; }) ? 1 : 0; }], blopsup: [kf, function (f) { return f.k.some(function (r) { return r[7]; }) ? 1 : 0; }]
    };
  }
  // two measures of the same habit: only the stronger one is named
  var TWIN = { cap: 'capup', capup: 'cap', blops: 'blopsup', blopsup: 'blops', final: 'dmg', dmg: 'final' };
  function traits(all, now, group) {
    var F = all.filter(function (f) { return now - f.end < TRAIT_DAYS * DAY; }), out = [], S = shares(group), used = {};
    if (F.length < TRAIT_MIN) return { n: F.length, list: out };
    var put = function (k, v, show, extra) {
      var T = TRAITS[k], step = -1;
      T[1].forEach(function (q, i) { if (v >= q) step = i; });
      if (step >= 1) out.push({ k: k, top: TOP[step], keep: T[2], v: show, avg: T[0], x: extra });
    };
    Object.keys(S).forEach(function (k) {
      var l = F.filter(S[k][0]), v = sum(l.map(S[k][1]));
      if (l.length >= MIN) put(k, (v + TRAIT_A * TRAITS[k][0]) / (l.length + TRAIT_A), v / l.length);
    });
    var days = Math.max(14, (now - F[0].t) / DAY), sys = {}, hulls = {}, h = hot(24, -1), best = 0, at = 0, i;
    F.forEach(function (f) { sys[f.sys] = (sys[f.sys] || 0) + 1; if (f.own) hulls[f.own] = 1; h[new Date(f.t * 1000).getUTCHours()]++; });
    var home = Object.keys(sys).sort(function (a, b) { return sys[b] - sys[a]; })[0], nh = Object.keys(hulls).length;
    for (i = 0; i < 24; i++) { var v3 = h[i] + h[(i + 1) % 24] + h[(i + 2) % 24]; if (v3 > best) { best = v3; at = i; } }
    put('busy', F.length / (days / 7), F.length / (days / 7));
    put('home', (sys[home] - 1) / (F.length + 4), sys[home] / F.length, +home);
    put('hulls', nh / Math.pow(F.length, 0.7), nh);
    put('clock', best / (F.length + 6), best / F.length, at);
    out.sort(function (a, b) { return a.top - b.top || b.keep - a.keep; });
    out = out.filter(function (x) { if (used[TWIN[x.k]]) return false; return (used[x.k] = 1); });
    return { n: F.length, list: out.slice(0, SHOW) };
  }
  // the last 30 days beside the 30 before, only when what was read goes back that far (from: the oldest record read)
  function trend(F, now, from) {
    if (!from || now - from < 60 * DAY) return null;
    var c = function (a, b) { return F.filter(function (f) { var d = (now - f.end) / DAY; return d >= a && d < b; }).length; };
    return { now: c(0, 30), was: c(30, 60) };
  }
  // more: every record was read (the pilot has fewer than a full page), so a short history is a real one
  function analyse(kms, id, group, now, more) {
    now = now || Date.now() / 1000;
    var rows = rowsOf(kms, id, group), F = fights(rows, group);
    if (!F.length) return null;
    return { n: F.length, next: next(F, now, group), h3: seen(F, now, 3), h24: seen(F, now, 24), traits: traits(F, now, group), trend: trend(F, now, more ? 1 : rows[0][0]) };
  }
  root.WCInsight = { analyse: analyse, rowsOf: rowsOf, fights: fights, next: next, seen: seen, traits: traits, trend: trend, PREY: PREY, MIX: MIX, WHEN: WHEN, TRAITS: TRAITS, CUT: CUT, TESTED: TESTED, ACTIVE: ACTIVE };
})(typeof window !== 'undefined' ? window : globalThis);
