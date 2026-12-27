/* What fleets a corporation or alliance brings and who leads them, for the analysis (app/opintel.js, which loads this file
   for a corporation or alliance only). Read from public killmails: fights of the group's own pilots, put together into
   doctrines by the ships they flew, and the pilots seen in the fleet commander's cruiser. Rules only: no names or ids. */
(function (root) {
  'use strict';
  var HOUR = 3600000, DAY = 24 * HOUR, GAP = 30 * 60000;   // a fight: one system, no more than half an hour without a kill
  var FLAG = 1972, COMMAND = 540, COMMAND_D = 1534;         // ship groups: flag cruiser (Monitor), command ship, command destroyer
  var NO_SHIP = { 29: 1, 31: 1, 237: 1 };                   // capsule, shuttle, corvette
  // what a hull does when it is not there to deal the damage; these say less about which doctrine it is
  var ROLE = { 831: 'tackle', 541: 'tackle', 894: 'tackle', 832: 'logi', 1527: 'logi', 1538: 'fax', 540: 'command', 1534: 'command', 1972: 'command',
    833: 'ewar', 906: 'ewar', 893: 'ewar', 830: 'tackle', 324: '' };
  var SUPPORT = 0.4, SAME = 0.45;                           // the weight of a support hull, and the likeness that makes two fleets one doctrine
  var PILOTS = 10, FEW = 5, ENOUGH = 8;                     // a fleet: 10 of the group's own pilots; 5 when there are fewer than 8 such fleets

  // tech 1 logistics and e-war hulls (app/oprisk.js): for who does what; which fleets are one doctrine goes by the groups alone, as tested
  function byHull(ty) { var R = root.WCRisk; return (R && R.roleOf && R.roleOf(+ty)) || ''; }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (p, q) { return p - q; }), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); }
  // a year of fights is too long a list for Math.max.apply
  function most(a) { return a.reduce(function (m, v) { return Math.max(m, v); }, 0); }
  function least(a) { return a.reduce(function (m, v) { return Math.min(m, v); }, Infinity); }
  function top(map) { return Object.keys(map).map(function (k) { return [+k, map[k]]; }).sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; }); }
  function day(t) { return Math.floor(t / DAY); }

  // the group's fights, with the hull each of its pilots was seen in most: [{sys, start, end, n, pilots: {id: type}, all, kills, lost, km}]
  function fights(kms, mine, group) {
    var seen = {}, open = {}, out = [];
    kms.map(function (k) { return { k: k, t: Date.parse(k.killmail_time) }; }).sort(function (a, b) { return a.t - b.t; }).forEach(function (x) {
      var k = x.k, own, vic = mine(k.victim), f;
      if (isNaN(x.t) || seen[k.killmail_id] || (k.zkb && k.zkb.npc)) return;
      seen[k.killmail_id] = 1;
      own = (k.attackers || []).filter(function (a) { return a.character_id && mine(a); });
      if (!own.length && !vic) return;
      f = open[k.solar_system_id];
      if (!f || x.t - f.end > GAP) { f = open[k.solar_system_id] = { sys: k.solar_system_id, start: x.t, end: x.t, hull: {}, all: 0, kills: 0, lost: 0, km: 0, best: -1 }; out.push(f); }
      f.end = x.t;
      var put = function (id, ty) { if (!id || !ty) return; var h = f.hull[id] = f.hull[id] || {}; if (group(ty) && !NO_SHIP[group(ty)]) h[ty] = (h[ty] || 0) + 1; };
      own.forEach(function (a) { put(a.character_id, a.ship_type_id); });
      if (vic) { put(k.victim.character_id, k.victim.ship_type_id); f.lost++; } else f.kills++;
      f.all = Math.max(f.all, (k.attackers || []).filter(function (a) { return a.character_id; }).length * (vic ? 0 : 1));
      var v = (k.zkb && +k.zkb.totalValue) || 0;
      if (v > f.best) { f.best = v; f.km = k.killmail_id; }
    });
    out.forEach(function (f) {
      f.pilots = {}; f.n = 0;
      Object.keys(f.hull).forEach(function (id) { var h = top(f.hull[id]); f.pilots[id] = h.length ? h[0][0] : 0; if (h.length) f.n++; });
      f.flag = Object.keys(f.hull).filter(function (id) { return Object.keys(f.hull[id]).some(function (ty) { return group(+ty) === FLAG; }); });
      delete f.hull;
    });
    return out;
  }
  function share(f) {
    var m = {}; Object.keys(f.pilots).forEach(function (id) { var ty = f.pilots[id]; if (ty) m[ty] = (m[ty] || 0) + 1 / f.n; });
    return m;
  }
  function weight(ty, group) { return ROLE[group(+ty)] ? SUPPORT : 1; }
  // 0 to 1: how much two fleets are the same ships
  function alike(a, b, group) {
    var same = 0, all = 0;
    Object.keys(a).forEach(function (ty) { var w = weight(ty, group); all += w * a[ty]; if (b[ty]) same += w * Math.min(a[ty], b[ty]); });
    Object.keys(b).forEach(function (ty) { all += weight(ty, group) * b[ty]; });
    return all ? 2 * same / all : 0;
  }
  // the same for many: every mix as a row of weighted shares, one column for each hull
  function rows(S, group) {
    var at = {}, n = 0; S.forEach(function (m) { Object.keys(m).forEach(function (ty) { if (at[ty] == null) at[ty] = n++; }); });
    return S.map(function (m) { var v = new Float64Array(n + 1); Object.keys(m).forEach(function (ty) { var x = weight(ty, group) * m[ty]; v[at[ty]] = x; v[n] += x; }); return v; });
  }
  function near(a, b) { var n = a.length - 1, s = 0, i; for (i = 0; i < n; i++) s += a[i] < b[i] ? a[i] : b[i]; return a[n] + b[n] ? 2 * s / (a[n] + b[n]) : 0; }
  // fleets put together by likeness, average link: [[index, …], …]
  function cluster(S, group, cut) {
    var V = rows(S, group), C = S.map(function (x, i) { return [i]; }), D = S.map(function () { return new Float64Array(S.length); }), i, j, bi, bj, best;
    for (i = 0; i < S.length; i++) { D[i][i] = -1; for (j = 0; j < i; j++) D[i][j] = D[j][i] = near(V[j], V[i]); }
    for (;;) {
      best = cut; bi = -1;
      for (i = 0; i < C.length; i++) if (C[i]) for (j = i + 1; j < C.length; j++) if (C[j] && D[i][j] >= best) { best = D[i][j]; bi = i; bj = j; }
      if (bi < 0) return C.filter(Boolean);
      for (i = 0; i < C.length; i++) if (C[i] && i !== bi && i !== bj) D[i][bi] = D[bi][i] = (D[i][bi] * C[bi].length + D[i][bj] * C[bj].length) / (C[bi].length + C[bj].length);
      C[bi] = C[bi].concat(C[bj]); C[bj] = null;
    }
  }
  function pick(F) {   // the fleets to go by, and the smallest size among them
    var big = F.filter(function (f) { return f.n >= PILOTS; });
    return big.length >= ENOUGH ? { min: PILOTS, list: big } : { min: FEW, list: F.filter(function (f) { return f.n >= FEW; }) };
  }
  // Putting fleets together costs the cube of their number, so of more than MANY only as many, spread evenly over the time,
  // are compared with each other, and each of the others goes to the doctrine it is most like, or to none
  var MANY = 300;
  function sorted(S, group, cut) {
    if (S.length <= MANY) return cluster(S, group, cut);
    var step = S.length / MANY, pickd = [], on = {}, i;
    for (i = 0; i < MANY; i++) { var k = Math.floor(i * step); pickd.push(k); on[k] = 1; }
    var C = cluster(pickd.map(function (k) { return S[k]; }), group, cut).map(function (c) { return c.map(function (x) { return pickd[x]; }); });
    var mid = C.map(function (c) { var m = {}; c.forEach(function (x) { Object.keys(S[x]).forEach(function (ty) { m[ty] = (m[ty] || 0) + S[x][ty] / c.length; }); }); return c.length > 1 ? m : null; });
    var V = rows(S.concat(mid.map(function (m) { return m || {}; })), group);
    S.forEach(function (x, n) {
      if (on[n]) return;
      var best = cut, at = -1; mid.forEach(function (m, j) { var a = m ? near(V[n], V[S.length + j]) : 0; if (a >= best) { best = a; at = j; } });
      if (at >= 0) C[at].push(n);
    });
    return C;
  }
  function doctrines(list, group, opt) {
    list = list.slice().sort(function (a, b) { return a.start - b.start; });
    var S = list.map(share), out = [];
    sorted(S, group, (opt && opt.same) || SAME).forEach(function (c) {
      var sum = {}, seen = {}, days = {}, fl = c.map(function (i) { return list[i]; });
      c.forEach(function (i) { Object.keys(S[i]).forEach(function (ty) { sum[ty] = (sum[ty] || 0) + S[i][ty] / c.length; seen[ty] = (seen[ty] || 0) + 1; }); days[day(list[i].start)] = 1; });
      var hulls = top(sum), line = hulls.filter(function (x) { return !ROLE[group(x[0])]; }), main = line.length && line[0][1] >= 0.1 ? line[0] : hulls[0];
      fl.sort(function (a, b) { return b.start - a.start; });
      out.push({ main: main[0], mainShare: main[1], fleets: c.length, days: Object.keys(days).length, first: fl[fl.length - 1].start, last: fl[0].start,
        med: median(fl.map(function (f) { return f.n; })), max: Math.max.apply(null, fl.map(function (f) { return f.n; })), share: sum,
        hulls: hulls.map(function (x) { return [x[0], x[1], seen[x[0]] / c.length]; }), list: fl });
    });
    return out;
  }

  // Doctrines worth naming came back on another day. again: of doctrines seen this often (level 2: 8 fights and more, 1: 4 to 7,
  // both on 3 days or more; 0: less), the share seen again in the group's later fleets. FC: of the pilots who flew the
  // commander's cruiser on so many days, the share who flew it again. Both from 270 groups with a file, chosen at random from
  // four sizes, cut on 2026-12-08: 90 days before it, the two weeks after it (TEST; every group counts the same, and the
  // 126 with three later fleets of ten pilots and more count at all). named: later fleets that match one of the doctrines
  // named (DOCS, one figure for each tier), page: with the newest 200 killmails alone, other: with the doctrines of another
  // group that has as many of them (5.3.0 said 2 and 3%: groups with hardly any doctrine were drawn too). With twelve named
  // it was 45%, another group's 11%. Of the fleets that match none of the twelve, 80% have a make-up that was not repeated before. Until 2026-12-23 the reading was the newest page and three choices of
  // dear and big fights: 27% on such groups
  var TEST = { groups: 126, fleets: 5433, page: 0.08, fcFights: 406, fc3: 0.82, fcAgain: [0.2, 0.3, 0.69], again: [0.23, 0.32, 0.63], read: [{ named: 0.22, other: 0.02 }, { named: 0.33, other: 0.04 }, { named: 0.39, other: 0.07 }] };
  var LINE = 0.25;   // a hull this common in a fleet is its line, whatever its class: no sign of a special task
  var FADE = 30 * DAY, DOCS = [2, 4, 6], FCS = 6, REGULARS = 8, SEATS = 3, POOL = { fcs: 60, core: 60, roles: 20 };   // doctrines named: Silver, Ruby, Obsidian (owner, 2026-12-23: "2/4/6 으로")
  function level(fleets, days) { return days >= 3 && fleets >= 8 ? 2 : days >= 3 && fleets >= 4 ? 1 : 0; }
  // the three hours most of these fights began in: [hour, share], when there are enough fights to say so
  function peak(list) {
    var h = [], best = -1, at = 0, i, v;
    for (i = 0; i < 24; i++) h.push(0);
    list.forEach(function (f) { h[new Date(f.start).getUTCHours()]++; });
    for (i = 0; i < 24; i++) { v = h[i] + h[(i + 1) % 24] + h[(i + 2) % 24]; if (v > best) { best = v; at = i; } }
    return list.length >= 4 ? [at, Math.round(best / list.length * 100) / 100] : null;
  }
  // What is different in the last NEW days from the two months before (owner, 2026-12-23): doctrines first seen in them, and
  // doctrines flown before and not since. all: every doctrine found, named or not. null: too few fleets on either side to say
  var NEW = 30 * DAY, TURN = { fleets: 5, add: [3, 2], drop: [4, 3] };
  function turn(L, all, now) {
    var cut = now - NEW, since = L.filter(function (f) { return f.start >= cut; }), was = L.filter(function (f) { return f.start < cut && f.start >= cut - 2 * NEW; });
    if (since.length < TURN.fleets || was.length < TURN.fleets) return null;
    var row = function (d) { return { main: d.main, fleets: d.fleets, days: d.days, first: d.first, last: d.last, med: d.med }; }, by = function (a, b) { return b.fleets - a.fleets || b.last - a.last; };
    return { cut: cut, n: [was.length, since.length], med: [was, since].map(function (l) { return median(l.map(function (f) { return f.n; })); }),
      add: all.filter(function (d) { return d.first >= cut && d.fleets >= TURN.add[0] && d.days >= TURN.add[1]; }).sort(by).slice(0, 4).map(row),
      drop: all.filter(function (d) { return d.last < cut && d.fleets >= TURN.drop[0] && d.days >= TURN.drop[1]; }).sort(by).slice(0, 4).map(row) };
  }
  function count(list, key) { var m = {}; list.forEach(function (x) { m[key(x)] = (m[key(x)] || 0) + 1; }); return top(m); }
  function round(v) { return Math.round(v * 1000) / 1000; }
  var SEAT = { 30: 'titan', 485: 'capital', 4594: 'capital', 547: 'capital', 659: 'capital', 5120: 'capital', 1538: 'fax', 28: 'hauler', 380: 'hauler', 1202: 'hauler', 513: 'hauler', 902: 'hauler' };
  var CAPS = { 485: 'dread', 4594: 'lancer', 547: 'carrier', 659: 'super', 30: 'titan', 1538: 'fax', 5120: 'cmdcar', 898: 'blops' };

  // ---------- the site's own files: every killmail of a large group in the last 90 days ----------
  // zKillboard hands out 200 killmails at a time, a few hours of a large alliance. The site build (tools/build_groups.js)
  // has 90 days of all public killmails, so it writes one small file for each group with 1,000 of them and more: the fights
  // with the group's own pilots and ships, as fights() finds them. Doctrines, commanders and regulars are worked out here,
  // on the page. Kept: five of the group's pilots, or a ship that counts in a fight of any size
  function worth(f, group) { return f.n >= FEW || f.flag.length > 0 || Object.keys(f.pilots).some(function (id) { var g = group(f.pilots[id]); return !!(SEAT[g] || CAPS[g]); }); }
  function pack(F, corp, group) {
    var idx = function () { var l = [], at = {}; return { l: l, of: function (x) { x = +x || 0; if (at[x] == null) { at[x] = l.length; l.push(x); } return at[x]; } }; };
    var p = idx(), h = idx(), s = idx(), c = idx(), last = 0;
    var f = F.filter(function (x) { return worth(x, group); }).sort(function (a, b) { return a.start - b.start; }).map(function (x) {
      var m = Math.round(x.start / 60000), row = [m - last, Math.round((x.end - x.start) / 60000), s.of(x.sys), x.flag.map(p.of)]; last = m;
      Object.keys(x.pilots).forEach(function (id) { row.push(p.of(id), h.of(x.pilots[id])); });
      return row;
    });
    return { f: f, p: p.l, c: p.l.map(function (id) { return c.of(corp[id]); }), co: c.l, h: h.l, s: s.l };
  }
  function unpack(d) {
    var t = 0, corp = {};
    d.p.forEach(function (id, i) { corp[id] = d.co[d.c[i]] || 0; });
    return { corp: corp, F: d.f.map(function (x) {
      t += x[0]; var o = { sys: d.s[x[2]], start: t * 60000, end: (t + x[1]) * 60000, n: 0, km: 0, pilots: {}, flag: x[3].map(function (i) { return String(d.p[i]); }) };
      for (var i = 4; i < x.length; i += 2) { var ty = d.h[x[i + 1]]; o.pilots[d.p[x[i]]] = ty; if (ty) o.n++; }
      return o;
    }) };
  }

  /* kms: the group's killmails (doubles are left out); mine(party): one of the group. Plain data, small enough to keep
     opt.file: the site's file of the group, when there is one: then only later killmails count besides it. opt.more: other
     killmails, of which only fights from before all that with a commander's cruiser count, for who commands. opt.docs: how
     many doctrines are named */
  function read(kms, mine, group, now, opt) {
    var file = opt && opt.file, more = (opt && opt.more) || [], old = file ? unpack(file) : null, when = function (k) { return Date.parse(k.killmail_time); };
    var fresh = old ? (kms || []).filter(function (k) { return when(k) >= file.to; }) : kms || [];
    var from = file ? file.from : least((kms || []).map(when)), past = more.filter(function (k) { return when(k) < from; });
    var before = fights(past, mine, group).filter(function (f) { return f.flag.length; });
    var F = fights(fresh, mine, group), nF = F.length + (file ? file.fights : 0); if (old) F = old.F.concat(F);
    var P = pick(F), L = P.list, corp = old ? old.corp : {}, seen = {}, days = {}, n = file ? file.n : 0;
    fresh.concat(past).sort(function (a, b) { return a.killmail_time < b.killmail_time ? -1 : 1; }).forEach(function (k) {
      if (!seen[k.killmail_id]) { seen[k.killmail_id] = 1; if (when(k) >= from) n++; }
      (k.attackers || []).concat(k.victim).forEach(function (a) { if (a && a.character_id && mine(a) && !(corp[a.character_id] && when(k) < from)) corp[a.character_id] = a.corporation_id; });
    });
    L.forEach(function (f) { days[day(f.start)] = 1; });
    var all = doctrines(L, group), w = function (d) { return d.list.reduce(function (s, f) { return s + Math.exp(-Math.max(0, now - f.start) / FADE); }, 0); };
    var docs = all.filter(function (d) { return d.fleets >= 2 && d.days >= 2; }).sort(function (a, b) { return w(b) - w(a) || b.fleets - a.fleets; });
    var rare = L.length - docs.reduce(function (s, d) { return s + d.fleets; }, 0);
    var turned = turn(L, all, now);
    var named = Math.min(docs.length, DOCS[2]);   // what the top tier names
    docs = docs.slice(0, (opt && opt.docs) || DOCS[2]);
    docs.forEach(function (d, i) { d.list.forEach(function (f) { f.doc = i; }); });
    // who flew the commander's cruiser, in a fight of any size
    var fc = {}; F.concat(before).forEach(function (f) { f.flag.forEach(function (id) { var o = fc[id] = fc[id] || { list: [], w: 0, d: {} }; o.list.push(f); o.d[day(f.start)] = 1; o.w += Math.exp(-Math.max(0, now - f.start) / (45 * DAY)); }); });
    var fcs = Object.keys(fc).sort(function (a, b) { return fc[b].w - fc[a].w; }).slice(0, POOL.fcs).map(function (id) {
      var o = fc[id], d = Object.keys(o.d).length, last = Math.max.apply(null, o.list.map(function (f) { return f.start; })), fresh = now - last < 30 * DAY, led = {};
      o.list.forEach(function (f) { if (f.doc != null) led[f.doc] = (led[f.doc] || 0) + 1; });
      return { id: +id, corp: corp[id] || 0, n: o.list.length, days: d, last: last, level: now - last > 180 * DAY ? 0 : d >= 4 && fresh ? 2 : d >= 3 ? 1 : 0,   // half a year without it says little about today
        peak: peak(o.list), led: top(led).slice(0, 3) };
    });
    // who comes to the fleets, in what, and who flies the ships that are not there for the damage
    var who = {}; L.forEach(function (f) { var S = share(f); Object.keys(f.pilots).forEach(function (id) {
      var ty = f.pilots[id], o = who[id] = who[id] || { n: 0, d: {}, hull: {}, role: {}, last: 0 }, g = group(ty);
      o.n++; o.d[day(f.start)] = 1; o.last = Math.max(o.last, f.start);
      if (ty) o.hull[ty] = (o.hull[ty] || 0) + 1;
      var job = byHull(ty) || ROLE[g]; if (ty && S[ty] < LINE && job && g !== FLAG) o.role[job] = (o.role[job] || 0) + 1;
    }); });
    var ids = Object.keys(who), nd = function (o) { return Object.keys(o.d).length; };
    var core = ids.filter(function (id) { return nd(who[id]) >= 2; }).sort(function (a, b) { return nd(who[b]) - nd(who[a]) || who[b].n - who[a].n; });
    var row = function (id) { var o = who[id], h = top(o.hull)[0]; return { id: +id, corp: corp[id] || 0, n: o.n, days: nd(o), last: o.last, hull: h ? h[0] : 0 }; };
    // command ships are a task like the others: they run bursts, or are the damage of a doctrine, so they name no FC (owner, 2026-12-23)
    var roles = {}; ['logi', 'tackle', 'ewar', 'command'].forEach(function (k) {   // the others follow below
      var l = ids.filter(function (id) { return (who[id].role[k] || 0) >= 3; }).sort(function (a, b) { return who[b].role[k] - who[a].role[k]; }).slice(0, POOL.roles).map(function (id) { return [+id, who[id].role[k]]; });
      if (l.length) roles[k] = l;
    });
    // who flies the titans, other capitals and force auxiliaries, and who hauls: seldom in a fleet of the list above, so
    // every fight counts. Whoever was in a capital once has one; a hauler takes two
    var seat = { titan: {}, capital: {}, fax: {}, hauler: {} };
    F.forEach(function (f) { Object.keys(f.pilots).forEach(function (id) { var k = SEAT[group(f.pilots[id])]; if (k) seat[k][id] = (seat[k][id] || 0) + 1; }); });
    Object.keys(seat).forEach(function (k) {
      var l = top(seat[k]).filter(function (x) { return x[1] >= (k === 'hauler' ? 2 : 1); }).slice(0, POOL.roles);
      if (l.length) roles[k] = l;
    });
    var caps = {}; F.forEach(function (f) { var k = {}; Object.keys(f.pilots).forEach(function (id) { var x = CAPS[group(f.pilots[id])]; if (x) k[x] = 1; }); Object.keys(k).forEach(function (x) { var o = caps[x] = caps[x] || { n: 0, last: 0 }; o.n++; o.last = Math.max(o.last, f.start); }); });
    var sizes = L.map(function (f) { return f.n; });
    var g = {
      v: 1, n: n, fights: nF, fleets: L.length, min: P.min, days: Object.keys(days).length, rare: rare, named: named, turn: turned,
      from: file ? file.from : F.length ? least(F.map(function (f) { return f.start; })) : 0, to: F.length ? most(F.map(function (f) { return f.end; })) : 0,
      med: median(sizes), max: most(sizes), peak: peak(L), pilots: ids.length, steady: ids.filter(function (id) { return nd(who[id]) >= 3; }).length,
      docs: docs.map(function (d) {
        var roles = {}; d.hulls.forEach(function (x) { var k = byHull(x[0]) || ROLE[group(x[0])] || 'dps'; if (k !== 'logi' && k !== 'fax' && (x[0] === d.main || x[1] >= LINE)) k = 'dps';   // command ships are the damage of some doctrines
          roles[k] = round((roles[k] || 0) + x[1]); });
        return { main: d.main, share: round(d.mainShare), fleets: d.fleets, days: d.days, first: d.first, last: d.last, med: d.med, max: d.max, level: level(d.fleets, d.days), peak: peak(d.list),
          hulls: d.hulls.filter(function (x) { return x[1] >= 0.015; }).slice(0, 8).map(function (x) { return [x[0], round(x[1]), round(x[2])]; }), roles: roles,
          sys: count(d.list, function (f) { return f.sys; }).slice(0, 3), ev: d.list.slice(0, 3).map(function (f) { return { t: f.start, sys: f.sys, n: f.n, km: f.km }; }) };
      }),
      fcs: fcs, core: core.slice(0, POOL.core).map(row), roles: roles, caps: caps
    };
    return opt && opt.pool ? g : trim(g);
  }
  // The pilots a report names. read() with opt.pool leaves more of them than fit, so that those who have left the group since
  // (owner, 2026-12-24: "다른꼽 간지가 언젠데") make room for the next. stays(id, last): still one of the group; last: when a
  // likely FC was last seen in the commander's cruiser, 0 for the others
  function trim(g, stays) {
    var ok = function (id, last) { return !stays || stays(+id, last); };
    g.fcs = g.fcs.filter(function (x) { return ok(x.id, x.last); }).slice(0, FCS).sort(function (a, b) { return b.level - a.level; });   // the surest first, the latest first among equals
    g.core = g.core.filter(function (x) { return ok(x.id, 0); }).slice(0, REGULARS);
    Object.keys(g.roles).forEach(function (k) {
      g.roles[k] = g.roles[k].filter(function (x) { return ok(x[0], 0); }).slice(0, SEATS);
      if (!g.roles[k].length) delete g.roles[k];
    });
    return g;
  }
  // ids to name: pilots, their corporations, systems and hulls the report shows. who: the pilots alone
  function ids(g, who) {
    var o = {}, put = function (x) { if (x) o[x] = 1; };
    g.fcs.concat(g.core).forEach(function (x) { put(x.id); if (!who) put(x.corp); });
    Object.keys(g.roles).forEach(function (k) { g.roles[k].forEach(function (x) { put(x[0]); }); });
    return Object.keys(o).map(Number);
  }
  // what zKillboard is asked besides the newest page: the dear kills, and the killmails with the ships only a fleet brings.
  // The newest 200 killmails of a large alliance are a few hours; these reach back days to months
  function paths(base) { return ['kills/' + base + 'iskValue/1000000000/', base + 'groupID/' + COMMAND + '/', base + 'groupID/' + COMMAND_D + '/', base + 'shipTypeID/45534/']; }
  var DEEP = [2, 3, 2, 1];   // pages of each path for the top tier; more pages of Monitor killmails named no FC better

  // ---------- drawing: cards for the report of app/opintel.js, whose helpers come in U ----------
  // g.lv: the tier; g.deep: the top one, which also gets the fits and the regulars
  function view(r, ships, U) {
    var g = r.grp, T = U.T, esc = U.esc, N = U.fmtN, pct = U.pct, mon = U.shipName(ships, 45534), X = TEST.read[g.lv == null ? 2 : g.lv], free = g.lv === 0;   // free: no commander by name, how many were found stands in r.found
    var cnt = function (html, n) { return '<span class="opg-c">' + html + ' <em>' + N(n) + '</em></span>'; };   // the number never stands alone on a line
    var hull = function (ty, size) { return '<span class="opg-p">' + U.icon(ty, size || 18) + '<span>' + esc(U.shipName(ships, ty)) + '</span></span>'; };
    var pilot = function (x) { return '<span class="opg-p">' + U.face(x.id) + U.zkA('character', x.id, U.nameOf(r, x.id)) + '</span>'; };
    var when = function (p) { return p && p[1] >= 0.4 ? T('opg.peak', U.hours3(p[0]), pct(p[1])) : ''; };
    var tag = function (l) { return ' <span class="opi-tag opg-l' + l + '">' + esc(T('opg.' + ['lv0', 'lv1', 'lv2'][l])) + '</span>'; };
    var related = function (e) { var d = new Date(e.t).toISOString(); return '<a class="zk" href="https://zkillboard.com/related/' + (+e.sys) + '/' + d.slice(0, 4) + d.slice(5, 7) + d.slice(8, 10) + d.slice(11, 13) + '00/" target="_blank" rel="noopener">' + esc(U.ymd(e.t)) + '</a>'; };
    var read = T('opg.read', N(g.n), N(g.fleets), N(g.min), U.ymd(g.from), U.ymd(g.to));
    var tile = function (name, big, sub) { return '<div class="opi-tile"><span class="opi-tn">' + esc(name) + '</span><b>' + big + '</b><span class="opi-ts">' + sub + '</span></div>'; };
    var fact = function (k, v) { return v ? '<li><span class="opi-tn">' + esc(k) + '</span><span>' + v + '</span></li>' : ''; }, dot = '<i class="opi-dot"> · </i>';

    // the group in one look
    var a = g.docs[0], f = g.fcs[0], h = '<div class="opi-tiles">';
    h += a ? tile(T('opg.main'), hull(a.main, 24), esc(T('opg.fleets', N(a.fleets), N(a.days)) + ' · ' + T('opg.last', U.ymd(a.last)))) : tile(T('opg.main'), esc(T('opi.in.unsure')), esc(T('opg.noDoc')));
    h += free && r.found && r.found.fcs ? tile(T('opg.fc'), esc(T('opi.sh.fcs', N(r.found.fcs))), '<span class="opi-tag tier-name tier-ruby">' + esc(T('opi.sh.from')) + '</span>') : tile(T('opg.fc'), f ? pilot(f) : esc(T('opg.noFcS')), f ? esc(T('opg.fcN', mon, N(f.n), N(f.days))) + tag(f.level) : '');
    if (g.fleets) h += tile(T('opg.size'), esc(T('opg.people', N(g.med))), esc(T('opg.max', N(g.max))));
    var pal = r.more && r.more.pal; if (pal && pal.l.length) h += tile(T('opc.palTile'), esc(T('opg.people', N(pal.all[0]))), esc(T('opc.palOnly', N(pal.own[0]))));   // app/opcorp.js: the group with those who come along
    var p = (r.hours && [r.hours.peak, r.hours.share]) || g.peak;
    if (p) h += tile(T('opg.time') + ' (' + T('opi.eve') + ')', esc(U.hours3(p[0])), esc(T('opg.timeS', pct(p[1]))));
    h += '</div>';
    var cap = Object.keys(g.caps).sort(function (x, y) { return g.caps[y].n - g.caps[x].n; }).slice(0, 4).map(function (k) { return cnt(esc(U.kindName(ships, k)), g.caps[k].n); });
    h += '<div class="opi-facts"><ul>' + fact(T('opg.other'), g.docs.slice(1, 5).map(function (x) { return cnt(hull(x.main), x.fleets); }).join(dot)) +
      fact(T('opg.otherFc'), g.fcs.slice(1, 4).map(pilot).join(dot)) + fact(T('opg.steady'), g.steady ? esc(T('opg.steadyV', N(g.steady), N(g.pilots))) : '') + fact(T('opg.caps'), cap.join(dot)) +
      fact(T('opi.gl.sys'), r.systems.slice(0, 3).map(function (x) { return U.sysHtml(x[0]); }).join(dot)) + '</ul></div>';
    var sum = U.sec('gsum', h, false, [read, T(g.src === 'file' ? 'opg.all' : g.src === 'pages' ? 'opg.pages' : 'opg.bias', mon), T('opg.test', N(TEST.groups), pct(X.named), pct(TEST.page), pct(X.other))]);

    // a doctrine: how sure, what it is made of, when and where, whose fit
    var docs = g.docs.map(function (d, i) {
      var led = g.fcs.filter(function (x) { return x.led.some(function (y) { return g.docs[y[0]] === d; }); }).slice(0, 2);
      var s = U.lead(hull(d.main, 20) + tag(d.level));
      s += '<p>' + esc(T('opg.fleets', N(d.fleets), N(d.days)) + ' · ' + T('opg.sizeV', N(d.med), N(d.max)) + ' · ' + T('opg.last', U.ymd(d.last))) + '</p>';
      s += '<div class="fac-sub">' + esc(T('opg.mix', N(d.med))) + '</div>' + U.rows(d.hulls.map(function (x) { return [x[0], x[1], x[2]]; }), function (x) { return hull(x[0]); }, d.hulls[0][1], function (v) { var k = Math.round(v * d.med); return esc(k ? T('opg.head', N(k)) : pct(v)); });
      s += '<div class="opi-tags">' + Object.keys(d.roles).sort(function (x, y) { return d.roles[y] - d.roles[x]; }).filter(function (k) { return d.roles[k] >= 0.02; }).map(function (k) { return '<span class="opi-tag">' + esc(T('opi.r.' + k)) + ' <b>' + pct(d.roles[k]) + '</b></span>'; }).join('') + '</div>';
      s += '<ul class="opg-facts">' + [when(d.peak) && [T('opg.time'), esc(when(d.peak))], [T('opg.where'), d.sys.map(function (x) { return U.sysHtml(x[0]); }).join(' · ')],
        led.length && [T('opg.led'), led.map(pilot).join(' · ')], [T('opg.ev'), d.ev.map(related).join(' · ')]].filter(Boolean).map(function (x) { return '<li><span class="note">' + esc(x[0]) + '</span><span>' + x[1] + '</span></li>'; }).join('') + '</ul>';
      var fit = g.deep ? U.fit(d.main) : '';
      if (fit) s += '<div class="fac-sub">' + esc(T('opg.fit')) + (d.pack && d.pack.range ? ' · ' + esc(T('opg.range', N(d.pack.range))) : '') + '</div>' + fit;
      return U.sec('gdoc', s, false, [T('opg.again', pct(TEST.again[d.level])), d.pack && T('opg.pack', N(d.pack.fleets), U.dayS(d.pack.last)), fit && T('fit.note')]).replace('<section ', '<section data-doc="' + i + '"' + (fit ? ' data-fly="' + (+d.main) + '"' : '') + ' ');
    });
    if (!docs.length) docs = [U.sec('gdoc', '<p class="note">' + esc(T('opg.noDoc')) + '</p>', false, [read])];

    // who leads
    var b = g.fcs.length ? '<ul class="opg-who">' + g.fcs.map(function (x) {
      return '<li><span class="opg-n">' + pilot(x) + tag(x.level) + '</span><span class="note">' + esc([T('opg.fcN', mon, N(x.n), N(x.days)), T('opg.last', U.ymd(x.last)), when(x.peak)].filter(Boolean).join(' · ')) + '</span>' +
        (x.led.length ? '<span class="opg-led">' + x.led.map(function (y) { return cnt(hull(g.docs[y[0]].main), y[1]); }).join(dot) + '</span>' : '') + (r.kind === 'alliance' && x.corp ? '<span class="note">' + U.gLink(r, 'c' + x.corp) + '</span>' : '') + '</li>';
    }).join('') + '</ul>' : '<p class="note">' + esc(T('opg.noFc', mon)) + '</p>';
    var fc = U.sec('gfc', b, false, [T('opg.fcWhy', mon), g.fcs.length && T('opg.fcTest', mon, N(TEST.fcFights), pct(TEST.fc3), pct(TEST.fcAgain[2]), pct(TEST.fcAgain[1]), pct(TEST.fcAgain[0]))]);

    if (!g.deep) return { sum: sum, docs: docs, fc: free ? '' : fc, core: '' };
    // who comes
    var e = g.core.length ? U.rows(g.core.map(function (x) { return [x, x.days]; }), function (x) { return pilot(x[0]) + (x[0].hull ? U.icon(x[0].hull, 18) : ''); }, g.days, function (v) { return esc(T('opg.d', N(v))); }) : '<p class="note">' + esc(T('opi.empty')) + '</p>';
    Object.keys(g.roles).forEach(function (k) { e += '<div class="fac-sub">' + esc(T('opi.r.' + k)) + '</div><p>' + g.roles[k].map(function (x) { return cnt(pilot({ id: x[0] }), x[1]); }).join(' · ') + '</p>'; });
    var core = U.sec('gcore', e, !g.core.length, [g.core.length && T('opg.coreWhy', N(g.days), N(g.fleets))]);
    return { sum: sum, docs: docs, fc: fc, core: core };
  }

  root.WCGroup = { fights: fights, share: share, alike: alike, cluster: cluster, pick: pick, doctrines: doctrines, pack: pack, unpack: unpack, read: read, trim: trim, ids: ids, paths: paths, view: view, level: level, ROLE: ROLE, FLAG: FLAG, TEST: TEST, DEEP: DEEP, DOCS: DOCS, MONITOR: 3 };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCGroup;
})(typeof window !== 'undefined' ? window : globalThis);
