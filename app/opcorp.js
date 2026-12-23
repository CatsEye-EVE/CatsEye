/* What the members' cards of a corporation or alliance go by: what changed in the last 30 days (Ruby), the record of the
   reader's own corporation against the one looked up, and the report on the own corporation (both Obsidian).
   Loaded by app/opintel.js with the first analysis of a group, and by tools/build_groups.js, which keeps facts() of every
   large group in its file (x), worked out by this code. From public killmails of 90 days; rules only, no names or ids.
   window.WCCorp in a page, module.exports in Node. */
(function (root) {
  'use strict';
  var HOUR = 3600000, DAY = 24 * HOUR, SPAN = 90 * DAY, NEW = 30 * DAY, POD = { 670: 1, 33328: 1 };
  var HOLES = 1;                                 // the "region" of all wormholes: they have no region worth a name
  var FOES = 60, FOE_MIN = 3, REGS = 5;
  var MOVED = { n: 1000, gap: 0.1 }, FEW = 30;   // killmails, and how much more of them the new region has than before
  var QUIET = 6, HOURS_MIN = 60;                 // hours in a row; pilots seen before hours say anything
  // Checked on the two weeks after 2026-12-07, with the 90 days before them. moved: of 64 groups with 1,000 killmails and more
  // whose main region changed, the share of their later killmails in the new region and in the old one. add, drop, stay: of
  // the doctrines first seen in the last 30 days (156), flown before and not since (151), and flown in both (595), how many
  // came again. quiet: the share of a group's pilots seen in its six quietest hours, and in those of everybody (327 groups)
  var TEST = { moved: [0.34, 0.09], add: 0.47, drop: 0.29, stay: 0.54, quiet: [0.08, 0.13] };

  function zeros() { var a = [], i; for (i = 0; i < 24; i++) a.push(0); return a; }
  function sum(a) { return a.reduce(function (s, v) { return s + v; }, 0); }
  function keyOf(p) { return p.alliance_id ? 'a' + p.alliance_id : p.corporation_id >= 98e6 ? 'c' + p.corporation_id : ''; }
  function corpOf(p) { return p.alliance_id && p.corporation_id >= 98e6 ? 'c' + p.corporation_id : ''; }

  /* kms: the group's killmails; mine(party): one of the group; to: the end of the 90 days; start: since when they are
     complete; region(system) -> id. Small, for it goes into a file for every large group:
     n [killmails of the 60 days before, of the last 30], d the days of the first part, r [[region, before, since]],
     h pilots of the group seen in each hour of the day (EVE time), l ships it lost in each,
     f [[alliance, or minus a corporation without one, killmails won, lost, last day, system seen most]], c the same for
     corporations inside an alliance */
  function facts(kms, mine, to, region, start) {
    var from = Math.max(to - SPAN, start || 0), cut = to - NEW, h = zeros(), l = zeros(), n = [0, 0], reg = {}, F = {}, C = {}, seen = {}, dup = {}, own = {};
    kms.forEach(function (k) { k.attackers.concat(k.victim).forEach(function (p) { if (p && p.alliance_id && mine(p)) own['a' + p.alliance_id] = 1; }); });
    kms.forEach(function (k) {
      var t = Date.parse(k.killmail_time), vic = mine(k.victim), sys = k.solar_system_id, us, r, i, H, them = {}, inner = {};
      if (!(t >= from && t < to) || dup[k.killmail_id] || (k.zkb && k.zkb.npc)) return;
      us = k.attackers.filter(function (p) { return p.character_id && mine(p); });
      if (!us.length && !vic) return;
      dup[k.killmail_id] = 1; i = t >= cut ? 1 : 0; n[i]++;
      r = sys >= 31e6 && sys < 32e6 ? HOLES : (region && region(sys)) || 0;
      if (r) { reg[r] = reg[r] || [0, 0]; reg[r][i]++; }
      H = Math.floor(t / HOUR);
      us.concat(vic && k.victim.character_id ? k.victim : []).forEach(function (p) { var x = H + ':' + p.character_id; if (!seen[x]) { seen[x] = 1; h[H % 24]++; } });
      if (vic && !POD[k.victim.ship_type_id]) l[H % 24]++;
      (vic ? k.attackers : [k.victim]).forEach(function (p) {
        if (!p || mine(p)) return;
        var a = keyOf(p), c = corpOf(p); if (a && !own[a]) { them[a] = 1; if (c) inner[c] = 1; }
      });
      [[F, them], [C, inner]].forEach(function (x) { Object.keys(x[1]).forEach(function (g) {
        var o = x[0][g] = x[0][g] || { k: 0, l: 0, last: 0, sys: {} };
        o[vic ? 'l' : 'k']++; o.last = Math.max(o.last, t); o.sys[sys] = (o.sys[sys] || 0) + 1;
      }); });
    });
    var best = function (m) { return +Object.keys(m).sort(function (a, b) { return m[b] - m[a] || a - b; })[0]; };
    var rows = function (m) {
      return Object.keys(m).filter(function (g) { return m[g].k + m[g].l >= FOE_MIN; }).sort(function (a, b) { return m[b].k + m[b].l - m[a].k - m[a].l || (a < b ? -1 : 1); }).slice(0, FOES)
        .map(function (g) { var o = m[g]; return [g[0] === 'c' ? -g.slice(1) : +g.slice(1), o.k, o.l, Math.floor(o.last / DAY), best(o.sys)]; });
    };
    var top = function (i) { return Object.keys(reg).filter(function (r) { return reg[r][i]; }).sort(function (a, b) { return reg[b][i] - reg[a][i] || a - b; }).slice(0, REGS); };
    var both = top(1).concat(top(0)).filter(function (r, i, a) { return a.indexOf(r) === i; });
    return { v: 1, to: to, n: n, d: Math.max(0, Math.round((cut - from) / DAY)), r: both.map(function (r) { return [+r, reg[r][0], reg[r][1]]; }), h: h, l: l, f: rows(F), c: rows(C) };
  }

  // ---------- readings ----------
  // n hours in a row with the fewest (or, most: true, the most) of h: [first hour, share]
  function span(h, n, most) {
    var s = sum(h), at = 0, best = null, i, j, v;
    for (i = 0; i < 24; i++) { for (v = 0, j = 0; j < n; j++) v += h[(i + j) % 24]; if (best == null || (most ? v > best : v < best)) { best = v; at = i; } }
    return s ? [at, best / s] : null;
  }
  function part(h, at, n) { var s = sum(h), v = 0, j; for (j = 0; j < n; j++) v += h[(at + j) % 24]; return s ? v / s : 0; }
  // the three hours in which the less active of the two is out most: [first hour, share of a, share of b]
  function together(a, b) {
    var best = null, i, x;
    for (i = 0; i < 24; i++) { x = [i, part(a, i, 3), part(b, i, 3)]; if (!best || Math.min(x[1], x[2]) > Math.min(best[1], best[2])) best = x; }
    return best;
  }
  function known(h) { return !!h && sum(h) >= HOURS_MIN; }
  // Regions: the share of the 60 days before and of the last 30. moved: [old, new] when another one leads by enough and the
  // group is large enough for that to have held (TEST)
  function regions(x) {
    var a = x.n[0], b = x.n[1];
    if (a < FEW || b < FEW) return null;
    var l = x.r.map(function (r) { return [r[0], r[1] / a, r[2] / b]; }), was = l.slice().sort(function (p, q) { return q[1] - p[1]; })[0], is = l.slice().sort(function (p, q) { return q[2] - p[2]; })[0];
    if (!is) return null;
    return { list: l.sort(function (p, q) { return Math.max(q[1], q[2]) - Math.max(p[1], p[2]); }).slice(0, 4), main: is[0], moved: was[0] !== is[0] && is[2] - is[1] >= MOVED.gap && a + b >= MOVED.n ? [was[0], is[0]] : null };
  }
  // turn: WCGroup.turn. null: nothing can be said
  function change(x, turn) {
    var R = x ? regions(x) : null, day = x && R && x.d >= 30 ? [x.n[0] / x.d, x.n[1] / 30] : null;
    if (!R && !turn) return null;
    return { reg: R, day: day, turn: turn || null };
  }
  // how much of it is news: what a covered card says it holds
  function news(c) { return !c ? 0 : (c.reg && c.reg.moved ? 1 : 0) + (c.turn ? c.turn.add.length + c.turn.drop.length : 0); }
  function rowOf(x, key) { var id = key[0] === 'c' ? -key.slice(1) : +key.slice(1); return x ? x.f.concat(x.c).filter(function (r) { return r[0] === id; })[0] || null : null; }
  function flip(r) { return r && [r[0], r[2], r[1], r[3], r[4]]; }
  /* the record of us against them. own: {key, ally}, ours and theirs: facts(), target: {key, ally}. The own corporation's
     killmails go before the target's, which may have cut us off its list; the own alliance's record stands beside it */
  function versus(own, ours, theirs, target) {
    var pick = function (r) { return r ? { k: r[1], l: r[2], last: r[3] * DAY, sys: r[4] } : null; };
    var rec = pick(rowOf(ours, target.key) || flip(rowOf(theirs, own.key))), all = own.ally ? pick(flip(rowOf(theirs, own.ally))) : null, a = ours && ours.h, b = theirs && theirs.h, out = { rec: rec, all: all, own: own, h: null };
    if (known(a) && known(b)) {
      var q = span(b, QUIET);
      out.h = a; out.t = b; out.both = together(a, b); out.quiet = [q[0], q[1], part(a, q[0], QUIET)];
    }
    return out;
  }
  // the own corporation as others can read it. grp: WCGroup.read's report
  function self(x, grp) {
    if (!x) return null;
    var worst = x.f.filter(function (r) { return r[2]; }).sort(function (a, b) { return b[2] - a[2] || b[1] - a[1]; }).slice(0, 5).map(function (r) { return { g: r[0] < 0 ? 'c' + -r[0] : 'a' + r[0], k: r[1], l: r[2], last: r[3] * DAY, sys: r[4] }; });
    var named = grp.docs.reduce(function (s, d) { return s + d.fleets; }, 0), q = known(x.h) ? span(x.h, QUIET) : null, lost = sum(x.l) >= 20 ? span(x.l, 3, true) : null;
    return { n: x.n[0] + x.n[1], docs: grp.named, read: grp.fleets ? named / grp.fleets : 0, fcs: grp.fcs.length, foes: worst, h: q ? x.h : null, l: q ? x.l : null, quiet: q, lost: lost && [lost[0], lost[1], q ? part(x.h, lost[0], 3) : 0] };
  }

  // ---------- drawing, with the tools of app/opintel.js in U ----------
  function region(U, id) { return id === HOLES ? U.T('opc.holes') : U.region(id); }
  // two rows of 24 bars, one up and one down, each a share of its own day
  function twin(U, a, b, na, nb, cls) {
    var A = sum(a), B = sum(b), top = Math.max.apply(null, a.map(function (v) { return v / A; }).concat(b.map(function (v) { return B ? v / B : 0; }))), bar = function (v, s) { return Math.max(v ? 2 : 0, Math.round(s ? v / s / top * 100 : 0)); };
    return '<div class="opc-twin ' + cls + '" role="img" aria-label="' + U.esc(na + ', ' + nb) + '"><p><span class="a">' + U.esc(na) + '</span><span class="b">' + U.esc(nb) + '</span></p><div class="opc-bars">' + a.map(function (v, i) {
      return '<i title="' + U.esc(U.hour(i) + ' · ' + na + ' ' + U.pct(v / A) + ' · ' + nb + ' ' + U.pct(B ? b[i] / B : 0)) + '"><b class="a" style="height:' + bar(v, A) / 2 + '%"></b><b class="b" style="height:' + bar(b[i], B) / 2 + '%"></b></i>';
    }).join('') + '</div><div class="opc-ax" aria-hidden="true">' + [0, 6, 12, 18, 24].map(function (x) { return '<span>' + (x < 10 ? '0' : '') + x + '</span>'; }).join('') + '</div></div>';
  }
  function fact(U, k, v) { return v ? '<li><span class="note">' + U.esc(U.T(k)) + '</span><span>' + v + '</span></li>' : ''; }
  function arrow(a, b) { var d = a ? Math.round((b / a - 1) * 100) : 0; return d > 0 ? '▲ ' + d + '%' : d < 0 ? '▼ ' + -d + '%' : ''; }
  function changeBody(r, U) {
    var c = r.more.chg, T = U.T, esc = U.esc, N = U.fmtN, R = c.reg, t = c.turn, h = '', head = [], small = function (v) { return v < 10 ? U.num(Math.round(v * 10) / 10) : N(Math.round(v)); };
    if (R) head.push(R.moved ? T('opc.moved', region(U, R.moved[0]), region(U, R.moved[1])) : T('opc.stays', region(U, R.main)));
    else if (t) head.push(T(t.add.length + t.drop.length ? 'opc.turned' : 'opc.same', N(t.add.length), N(t.drop.length)));
    h += U.lead(esc(head[0]));
    h += '<ul class="opg-facts">' + fact(U, 'opc.day', c.day && esc(small(c.day[0]) + ' → ' + small(c.day[1])) + ' <span class="note">' + arrow(c.day[0], c.day[1]) + '</span>') + fact(U, 'opg.size', t && esc(T('opg.people', N(t.med[0])) + ' → ' + T('opg.people', N(t.med[1])))) + '</ul>';
    if (R) h += '<div class="fac-sub">' + esc(T('opc.regs')) + '</div><table class="opc-reg"><thead><tr><td></td><th scope="col">' + esc(T('opc.was')) + '</th><th scope="col">' + esc(T('opc.is')) + '</th></tr></thead><tbody>' + R.list.map(function (x) {
      return '<tr><th scope="row">' + esc(region(U, x[0])) + '</th><td>' + U.pct(x[1]) + '</td><td class="' + (x[2] - x[1] >= 0.05 ? 'up' : x[1] - x[2] >= 0.05 ? 'dn' : '') + '"><b>' + U.pct(x[2]) + '</b></td></tr>'; }).join('') + '</tbody></table>';
    if (t) [['add', 'opc.add'], ['drop', 'opc.drop']].forEach(function (x) {
      h += '<div class="fac-sub">' + esc(T(x[1])) + '</div>' + (t[x[0]].length ? '<ul class="opc-docs">' + t[x[0]].map(function (d) { return '<li>' + U.hull(d.main) + '<span class="note">' + esc(T('opg.fleets', N(d.fleets), N(d.days)) + ' · ' + T('opg.last', U.ymd(d.last))) + '</span></li>'; }).join('') + '</ul>' : '<p class="note">' + esc(T('opc.none')) + '</p>');
    });
    return h;
  }
  function changeCard(r, U) {
    var c = r.more && r.more.chg, T = U.T;
    return !c ? '' : U.secT('chg', 1, changeBody(r, U), false, [T('opc.chgHow'), T('opc.chgTest', U.pct(TEST.moved[0]), U.pct(TEST.moved[1]), U.pct(TEST.add), U.pct(TEST.drop), U.pct(TEST.stay))]);
  }
  function lastSeen(U, x) { return '<span class="note">' + U.esc(U.T('opi.foesLast', U.md(x.last))) + (x.sys ? ' · ' + U.sysHtml(x.sys) : '') + '</span>'; }
  function duelRow(U, name, x) { return '<li>' + U.duel(name, x.k, x.l, U.fmtN) + lastSeen(U, x) + '</li>'; }
  function versusCard(r, U) {
    var v = r.more && r.more.vs, T = U.T, esc = U.esc;
    if (!v) return '';
    var us = U.gName(v.own.key), h = '';
    if (!v.rec) h += '<p class="note">' + esc(T('opc.vs0', us)) + '</p>';
    if (v.rec || v.all) h += '<ul class="opi-alts opi-bats">' + (v.rec ? duelRow(U, us, v.rec) : '') + (v.all ? duelRow(U, U.gName(v.own.ally), v.all) : '') + '</ul>';
    if (v.h) h += '<div class="fac-sub">' + esc(T('opc.hours')) + '</div>' + twin(U, v.h, v.t, us, r.name, 'opc-we') + '<ul class="opg-facts">' + fact(U, 'opc.both', '<b>' + esc(U.hours3(v.both[0])) + '</b>') +
      fact(U, 'opc.quiet', '<b>' + esc(U.hours3(v.quiet[0], QUIET)) + '</b> <span class="note">' + esc(T('opc.quietV', U.pct(v.quiet[1]), U.pct(v.quiet[2]))) + '</span>') + '</ul>';
    else h += '<p class="note">' + esc(T('opc.noHours')) + '</p>';
    return U.secT('vs', 2, h, false, [T('opc.vsHow'), T('opc.quietTest', U.pct(TEST.quiet[0]), U.pct(TEST.quiet[1]))]);
  }
  function selfCard(r, U) {
    var s = r.more && r.more.self, T = U.T, esc = U.esc, N = U.fmtN;
    if (!s) return '';
    var h = '<ul class="opg-facts">' + fact(U, 'opc.seen', esc(s.docs ? T('opc.seenV', N(s.docs), U.pct(s.read)) : T('opg.noDoc'))) + fact(U, 'opg.fc', esc(s.fcs ? T('opi.sh.fcs', N(s.fcs)) : T('opg.noFcS'))) +
      fact(U, 'opc.gap', s.quiet && '<b>' + esc(U.hours3(s.quiet[0], QUIET)) + '</b> <span class="note">' + esc(T('opc.gapV', U.pct(s.quiet[1]))) + '</span>') + fact(U, 'opc.lost', s.lost && '<b>' + esc(U.hours3(s.lost[0])) + '</b> <span class="note">' + esc(T('opc.lostV', U.pct(s.lost[1]), U.pct(s.lost[2]))) + '</span>') + '</ul>';
    if (s.h) h += '<div class="fac-sub">' + esc(T('opc.hours')) + '</div>' + twin(U, s.h, s.l, T('opc.pilots'), T('opc.losses'), 'opc-loss');
    return U.secT('self', 2, h, false, [T('opc.selfHow'), T('opc.quietTest', U.pct(TEST.quiet[0]), U.pct(TEST.quiet[1]))]);
  }
  // the second card of the same report: the groups on most of the corporation's losses
  function attackCard(r, U) {
    var s = r.more && r.more.self;
    return !s || !s.foes.length ? '' : U.secT('atk', 2, '<ul class="opi-alts opi-bats">' + s.foes.map(function (x) { return '<li><span class="opi-bat-h"><span>' + U.gLink(x.g) + '</span>' + lastSeen(U, x) + '</span>' + U.duel('', x.k, x.l, U.fmtN) + '</li>'; }).join('') + '</ul>', false, [U.T('opc.atkHow')]);
  }
  function view(r, U) { return [selfCard(r, U), attackCard(r, U), changeCard(r, U), versusCard(r, U)].filter(Boolean); }
  // what is to be named: groups by their keys ('a…', 'c…'), systems and hulls
  function ids(r) {
    var m = r.more || {}, g = [], sys = [], hulls = [], k = function (x) { if (x && g.indexOf(x) < 0) g.push(x); };
    if (m.vs) { k(m.vs.own.key); k(m.vs.own.ally); [m.vs.rec, m.vs.all].forEach(function (x) { if (x) sys.push(x.sys); }); }
    if (m.self) m.self.foes.forEach(function (x) { k(x.g); sys.push(x.sys); });
    if (m.chg && m.chg.turn) m.chg.turn.add.concat(m.chg.turn.drop).forEach(function (d) { hulls.push(d.main); });
    return { groups: g, sys: sys, hulls: hulls };
  }

  root.WCCorp = { facts: facts, span: span, part: part, together: together, regions: regions, change: change, news: news, versus: versus, self: self, rowOf: rowOf, known: known, view: view, ids: ids, twin: twin, TEST: TEST, QUIET: QUIET, HOLES: HOLES, SPAN: SPAN };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCCorp;
})(typeof window !== 'undefined' ? window : globalThis);
