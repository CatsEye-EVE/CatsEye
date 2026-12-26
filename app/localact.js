/* What the people of a local list mostly do and which ships they mostly fly, beside the list as soon as it is looked up
   (owner, 2026-12-26: "Mostly wormholes", "Mostly exploration", "Mostly suicide ganking" without pressing Analyse).
   One request a group and one a pilot: zKillboard's own statistics, whose recentLabels and recentShips cover the last 90
   days (checked against the killmails of one pilot: 635 kills there, 626 in 85 days and 647 in 88). The same answer
   serves the main systems and the Lancer check, so nothing is asked twice. Only for pilots who mostly lose exploration
   hulls a second page is read: an analyzer fitted on the lost ship says exploration, the hull alone does not (of the
   lost ships an analyzer was on 88% of Asteros and 86% of Herons, but 36% of Magnates).
   Used by app/localintel.js (the D-scan page) and app/map.js. window.WCLocalAct in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.WCLocalAct = factory(root);
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  var ZK = 'https://zkillboard.com/api/', LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'], DAYS = 90;
  // read by itself: the first LEAD groups, more up to GROUPS when two or more of the list are in them, then PAGE pilots
  var LEAD = 3, GROUPS = 8, PAGE = 20, FEW = 3, BIG = 300;
  var SPACE = ['highsec', 'lowsec', 'nullsec', 'w-space', 'pochven', 'abyssal'];
  function set(s) { var o = {}; s.split(',').forEach(function (x) { var p = x.split('-'); for (var i = +p[0]; i <= +(p[1] || p[0]); i++) o[i] = 1; }); return o; }
  // hull groups: capsule, shuttle and corvette are never what somebody flies; mining also has a few single hulls
  var PLAIN = set('29,31,237'), HAUL = set('28,380,513,902,1202'), MINE = set('463,543,883,941,1283,4902'), MINE_T = set('32880,89240,89647-89649');
  var EXPLORE = set('830'), EXPLORE_T = set('586,605,607,29248,33468,33470,72903,72904,72907,72913,77114');
  // data and relic analyzers (group 538), and what the cans of such sites hold: datacores, salvaged materials, materials,
  // decryptors, artifacts, sleeper parts, unknown components, atavum (groups 333, 754, 530, 732-735, 1304, 528, 880, 1314, 4821)
  var ANALYZER = set('3581,22175,22177,30832,30834,41533,41534,49791,85750,93912');
  var LOOT = set('11496,20110,20114-20115,20171-20172,20410-20421,20423-20425,21073-21082,21084-21089,21568-21572,21584-21596,21719-21733,23128-23177,25588-25625,25887,28867,30744-30747,34201-34208,34540-34549,34551-34560,34575,36902,42226,52309,54970-54972,78886-78887,81051,85316');
  // role marks by hull group: [mark, groups, least kills with it, least share of the kills] (as ROLE_MIN in app/opintel.js)
  var MARKS = [['titan', set('30'), 1, 0], ['super', set('659'), 1, 0], ['capital', set('485,547,5120'), 1, 0], ['fax', set('1538'), 1, 0],
    ['blops', set('898'), 3, 0.1], ['dic', set('541,894'), 3, 0.2], ['bomber', set('834'), 3, 0.2], ['logi', set('832,1527'), 3, 0.2]], MARK_MAX = 4;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function low(s) { return String(s).trim().toLowerCase(); }

  // ---------- one zKillboard answer -> what it says ----------
  // labels of the last 90 days (all: of all time). pvp leaves out ships only NPCs killed
  function tally(d, all) {
    var L = (d && (all ? d.labels : d.recentLabels)) || {};
    var at = function (k, w) { return +(L[k] && L[k][w]) || 0; }, kills = function (k) { return at(k, 'shipsDestroyed'); }, lost = function (k) { return at(k, 'shipsLost'); };
    return { k: kills('pvp'), l: lost('pvp'), kills: kills, lost: lost };
  }
  function sum(f, keys) { return keys.reduce(function (n, k) { return n + f(k); }, 0); }
  // the kind of space more than half of it happened in, '' when it is spread
  function spaceOf(f, of) {
    var best = SPACE.slice().sort(function (p, q) { return f('loc:' + q) - f('loc:' + p); })[0];
    return of && f('loc:' + best) * 2 >= of ? best : '';
  }
  // ships lost by class. A pilot's list names the hulls; of a group only the hull groups of all time are known
  function lossOf(d, S, all) {
    var o = { n: 0, mine: 0, haul: 0, explore: 0 }, rows = all ? d.topShips : d.recentShips;
    if (!Array.isArray(rows) || !rows.length) rows = Object.keys(d.groups || {}).map(function (g) { return { groupID: +g, losses: d.groups[g].shipsLost }; });
    rows.forEach(function (x) {
      var n = +x.losses || 0, g = +x.groupID || S.group(x.shipTypeID), ty = x.shipTypeID;
      if (!n || PLAIN[g] || !(ty ? S.group(ty) : S.hull(g))) return;   // a tractor unit or a structure is no ship
      o.n += n;
      if (MINE[g] || MINE_T[ty]) o.mine += n; else if (HAUL[g]) o.haul += n; else if (EXPLORE[g] || EXPLORE_T[ty]) o.explore += n;
    });
    return o;
  }
  function flies(S) { return function (x) { var g = S.group(x[0]); return x[0] && g && !PLAIN[g]; }; }
  function listOf(l, type, key) { var x = (l || []).filter(function (y) { return y.type === type; })[0]; return ((x && x[key]) || []).map(function (v) { return [+v.shipTypeID, +v.kills || 0]; }); }
  // the ships: [[type, kills, losses]], the most used first, and the time they stand for ('week', 'days' or 'all')
  function shipsOf(d, S, group) {
    var l = group ? listOf(d.topLists, 'shipType', 'values') : (Array.isArray(d.recentShips) ? d.recentShips : []).map(function (x) { return [+x.shipTypeID, +x.kills || 0, +x.losses || 0]; });
    l = l.filter(flies(S));
    if (l.length) return { time: group ? 'week' : 'days', list: l.sort(function (p, q) { return q[1] + (q[2] || 0) - p[1] - (p[2] || 0); }) };
    l = listOf(d.topAllTime, 'ship', 'data').filter(flies(S));
    if (!l.length) l = (Array.isArray(d.topShips) ? d.topShips : []).map(function (x) { return [+x.shipTypeID, +x.kills || 0, +x.losses || 0]; }).filter(flies(S));
    return { time: 'all', list: l };
  }
  function lancer(d, S) {   // as riskOf in app/localintel.js
    var g = d.groups || {};
    if (Array.isArray(d.recentShips) && d.recentShips.some(function (v) { return v.kills > 0 && (+v.groupID || S.group(v.shipTypeID)) === 4594; })) return true;
    return !!(g[4594] && g[4594].shipsLost) || (d.topAllTime || []).concat(d.topLists || []).some(function (x) { return (x.data || x.values || []).some(function (v) { return v.shipTypeID && S.group(v.shipTypeID) === 4594; }); });
  }
  /* d: stats/{kind}ID/{id}/kills/ of zKillboard, S: {group(type), hull(group)}, group: an alliance or corporation ->
     act: what they mostly do (gank, fw, explore, mine, haul, a kind of space, mixed, quiet, few, none), where: the space beside
     it, size: solo, skirm or fleet, est: from the hulls lost alone, all: no 90 days on record, so all time, k and l: kills
     and losses, ships, marks, jf: jump freighters killed, ask: the lost fits may say exploration */
  function judge(d, S, group) {
    d = d || {};
    var c = tally(d), all = c.k + c.l < FEW, o = all ? tally(d, true) : null;
    if (o && o.k + o.l > c.k + c.l) c = o; else all = false;
    var ship = shipsOf(d, S, group), r = { act: 'few', where: '', size: '', est: false, all: all, k: c.k, l: c.l, ships: ship.list, time: ship.time, marks: [], jf: 0, ask: false }, g = d.groups || {};
    if (!group) {
      r.jf = (g[902] && +g[902].shipsDestroyed) || 0;
      r.marks = marksOf(d, S, c, all);
    }
    if (c.k + c.l < FEW) { r.act = c.k + c.l ? 'few' : 'none'; return r; }
    var lost = lossOf(d, S, all), fights = c.k >= 5 && (!group || c.k * 10 >= c.l);
    if (lost.n < 2 && !all) lost = lossOf(d, S, true);   // one hull and its capsule: what was lost before says more
    if (c.k < c.l && lost.n >= 2) {   // mostly on the losing side: the hulls lost say more than the few kills
      if (!group && lost.explore >= 2 && lost.explore * 3 >= lost.n) r.ask = true;
      if (Math.max(lost.mine, lost.haul) >= 2 && Math.max(lost.mine, lost.haul) * 2 >= lost.n) {
        r.act = lost.mine >= lost.haul ? 'mine' : 'haul'; r.est = true; r.where = spaceOf(c.lost, c.l);
        return r;
      }
    }
    if (!fights) { r.act = 'quiet'; r.where = spaceOf(c.k > c.l ? c.kills : c.lost, Math.max(c.k, c.l)); return r; }
    var gank = c.kills('ganked'), sp = spaceOf(c.kills, c.k);
    if (gank >= 3 && gank * 20 >= c.k && sp === 'highsec') { r.act = 'gank'; r.marks = r.marks.filter(function (m) { return m !== 'gank'; }); return r; }
    if ((c.kills('fw:calgal') + c.kills('fw:amamin')) * 2 >= c.k) r.act = 'fw'; else r.act = sp || 'mixed';
    // how many were on the killmails: zKillboard's buckets leave each other out
    var many = d.activepvp && d.activepvp.characters && d.activepvp.characters.count > BIG;
    if (!group && c.kills('solo') >= 5 && c.kills('solo') * 3 >= c.k) r.size = 'solo';
    else if (c.k >= 10 && sum(c.kills, ['#:50+', '#:100+', '#:1000+']) * 2 >= c.k) r.size = 'fleet';
    else if (c.k >= 10 && !(group && many) && sum(c.kills, ['#:1', '#:2+', '#:5+']) * 4 >= c.k * 3) r.size = 'skirm';
    return r;
  }
  function marksOf(d, S, c, all) {
    var out = lancer(d, S) ? ['lancer'] : [], rows = (all ? d.topShips : d.recentShips) || [], by = {}, lost = {}, n = 0;
    (Array.isArray(rows) ? rows : []).forEach(function (x) { var g = +x.groupID || S.group(x.shipTypeID); by[g] = (by[g] || 0) + (+x.kills || 0); lost[g] = (lost[g] || 0) + (+x.losses || 0); n += +x.kills || 0; });
    MARKS.forEach(function (m) {
      var u = Object.keys(m[1]).reduce(function (s, g) { return s + (by[g] || 0) + (m[3] ? 0 : lost[g] || 0); }, 0);   // a capital lost was flown too; a share is one of kills
      if (u >= m[2] && u >= m[3] * n) out.push(m[0]);
    });
    // zKillboard's "ganked" is not only highsec: a null fleet commander had 125 of them and 25 kills in highsec, out of 30,777.
    // In 90 days three count, as in app/opintel.js; over all time they have to be a real part of the kills, as in judge()
    var ganks = Math.min(c.kills('ganked'), c.kills('loc:highsec'));
    if (ganks >= 3 && (!all || ganks * 20 >= c.k)) out.push('gank');
    if (d.cyno && d.cyno.count > 0) out.push('cyno');   // ships lost with a cynosural field generator fitted
    return out;
  }
  /* list: the newest killmails of a pilot (characterID/{id}/), now: seconds, all: count every one, not 90 days ->
     {n: ships lost with an analyzer fitted, of: ships lost, loot: of those n, with finds from such sites in the hold} */
  function explored(list, id, now, all, S) {
    var r = { n: 0, of: 0, loot: 0 };
    (Array.isArray(list) ? list : []).forEach(function (k) {
      var v = (k && k.victim) || {}, g = S.group(v.ship_type_id), fit = false, loot = false;
      if (v.character_id !== id || !g || PLAIN[g] || (!all && now - Date.parse(k.killmail_time) / 1000 > DAYS * 86400)) return;
      (v.items || []).forEach(function (x) { if (x.flag >= 11 && x.flag <= 34) fit = fit || !!ANALYZER[x.item_type_id]; else if (x.flag === 5) loot = loot || !!LOOT[x.item_type_id]; });
      r.of++; if (fit) { r.n++; if (loot) r.loot++; }
    });
    return r;
  }
  function withFits(r, x) {   // the fits of the lost ships are read: exploration when they say so
    r.ask = false; r.fit = x;
    if (x.n >= 2 && x.n * 3 >= x.of) { r.act = 'explore'; r.est = false; }
    return r;
  }

  // ---------- who is read ----------
  function groupsOf(list) { return list.filter(function (g) { return g.kind !== 'npc'; }).filter(function (g, i) { return i < LEAD || g.chars.length > 1; }).slice(0, GROUPS); }
  // the pilots, one of each group in turn, the largest group first; the user's own characters and their group are left out
  function queueOf(res, own) {
    var mine = {}, gone = {}, who = {}, out = [];
    (own || []).forEach(function (n) { mine[low(n)] = 1; });
    (res.people || []).forEach(function (p) { who[p.id] = p; });
    res.groups.forEach(function (g) {
      var me = g.chars.filter(function (id) { return who[id] && mine[low(who[id].name)]; });
      if (!me.length) return;
      (g.kind === 'npc' ? me : g.chars).forEach(function (id) { gone[id] = 1; });
    });
    var left = res.groups.map(function (g) { return g.chars.filter(function (id) { return !gone[id]; }); });
    for (var i = 0, more = true; more; i++) { more = false; left.forEach(function (l) { if (l[i]) { out.push(l[i]); more = true; } }); }
    return { ids: out, own: Object.keys(gone).length };
  }

  /* c: {t, num, lang(), nameLang(), zk(url), loadShips(), mine() -> names, el() -> the element the list is in, where(g): the host
     shows the main systems of one more group, redraw(): when the element cannot be painted in place}. zk rejects with
     e.stop === false when there is no record, everything else stops the reading (e.until, e.why: see zkApi in app/map.js) */
  function view(c) {
    var t = c.t, J = null, memo = {}, kept = 15 * 60000, S = { group: function (ty) { return grp[ty] || 0; }, hull: function (g) { return hull[g]; } }, grp = {}, hull = {}, row = {};
    function table() {
      return Promise.resolve(c.loadShips()).then(function () {
        var D = root.WC_SHIPS;
        if (D && !Object.keys(grp).length) D.t.forEach(function (r) { hull[grp[r[0]] = D.g[r[1]][0]] = 1; row[r[0]] = r; });
      }).catch(function () { /* without the table: what they do, but no ships */ });
    }
    function shipName(ty) { var r = row[ty], i = LANGS.indexOf((c.nameLang && c.nameLang()) || c.lang()); return r ? r[2 + i] || r[3] : '#' + ty; }
    function known(k) { var m = memo[k]; return m && Date.now() - m.at < kept ? m.r : null; }
    function put(k, r) { memo[k] = { at: Date.now(), r: r }; return r; }
    function stats(kind, id) {
      var k = kind + id, had = known(k);
      if (had) return Promise.resolve(had);
      return c.zk(ZK + 'stats/' + kind + 'ID/' + (+id) + '/kills/').then(function (d) { return put(k, judge(d, S, kind !== 'character')); }, function (e) {
        if (e && e.stop === false) return put(k, judge({}, S, kind !== 'character'));
        throw e;
      });
    }
    // one after the other, so the page's other questions get in between; a cleared or replaced list stops it
    function each(j, list, f) {
      return list.reduce(function (p, x) { return p.then(function () { return j === J ? f(x) : null; }); }, Promise.resolve());
    }
    function run(j, step) {
      j.busy = true; j.err = null; paint();
      return step().catch(function (e) { j.err = e || new Error(''); }).then(function () { j.busy = false; if (j === J) paint(); });
    }
    function pilot(j, id) {
      return stats('character', id).then(function (r) {
        j.r[id] = r; paint();
        if (!r.ask || j !== J) return null;
        return c.zk(ZK + 'characterID/' + (+id) + '/').then(function (l) { withFits(r, explored(l, +id, Date.now() / 1000, r.all, S)); paint(); }, function (e) { if (!e || e.stop !== false) throw e; r.ask = false; paint(); });
      }).then(function () { j.at++; });
    }
    function pilots(j) {
      j.to = Math.min(j.ids.length, j.at + PAGE);
      return each(j, j.ids.slice(j.at, j.to), function (id) { return pilot(j, id); });
    }
    function start(res) {   // null: the list is gone
      if (J && J.res === res) return;
      J = null;
      if (!res || !res.groups || !res.groups.length) return;
      var q = queueOf(res, c.mine ? c.mine() : []), j = J = { res: res, ids: q.ids, own: q.own, at: 0, to: Math.min(q.ids.length, PAGE), r: {}, g: {}, want: groupsOf(res.groups), who: {}, fold: false };
      res.people.forEach(function (p) { j.who[p.id] = p; });
      j.want.forEach(function (g) { j.g[g.key] = { wait: true }; });
      return run(j, function () {
        return table().then(function () {
          return each(j, j.want, function (g) {
            if (j.want.indexOf(g) >= LEAD && c.where) c.where(g);   // the same answer
            return stats(g.kind, g.id).then(function (r) { j.g[g.key] = r; paint(); });
          });
        }).then(function () { return pilots(j); });
      });
    }
    function more() { var j = J; if (j && !j.busy) run(j, function () { return groupsLeft(j).then(function () { return pilots(j); }); }); }
    function groupsLeft(j) { return table().then(function () { return each(j, j.want.filter(function (g) { return j.g[g.key].wait; }), function (g) { return stats(g.kind, g.id).then(function (r) { j.g[g.key] = r; paint(); }); }); }); }

    // ---------- what is shown ----------
    function word(r) {
      if (r.act === 'none' || r.act === 'few') return t('la.' + r.act);
      return [t('la.' + r.act) + (r.est ? ' (' + t('opi.est') + ')' : '')].concat(r.where ? [t('opi.sp.' + r.where)] : [], r.size ? [t('opi.nb.' + r.size)] : []).join(' · ');
    }
    function shipHtml(r, n) {
      return r.ships.slice(0, n).map(function (x) {
        var im = '<img src="https://images.evetech.net/types/' + (+x[0]) + '/icon?size=32" width="20" height="20" alt="" loading="lazy">', U = root.WCUtil;
        return '<span class="opl-hull">' + (U && U.metaWrap ? U.metaWrap(im, x[0], 20) : im) + esc(shipName(x[0])) + '</span>';
      }).join('');
    }
    function flown(r, n, said) {   // said: "all time" stands beside it already
      var h = shipHtml(r, n);
      return h ? '<span class="opl-hulls">' + h + (r.time === 'all' && !said ? '<span class="note">' + esc(t('la.allTime')) + '</span>' : '') + '</span>' : '';
    }
    function dim(r) { return r.act === 'none' || r.act === 'few' || r.act === 'quiet' ? ' is-dim' : ''; }
    function groupIn(g) {
      var r = J && J.g[g.key];
      if (!r) return '';
      if (r.wait) return J.err ? '' : '<span class="note">' + esc(t('la.wait')) + '</span>';
      return '<b class="la-w' + dim(r) + '" title="' + esc(tale(r)) + '">' + esc(word(r)) + '</b>' + flown(r, 4);
    }
    function tale(r) { return t(r.all ? 'la.klAll' : 'la.kl', c.num(r.k), c.num(r.l)); }
    function marks(r) {
      var h = r.marks.slice(0, MARK_MAX).map(function (m) { return '<span class="opi-neon opi-n-' + m + '">' + esc(t('opi.nb.' + m)) + '</span>'; }).join('');
      return (h ? '<span class="opi-neons">' + h + '</span>' : '') + (r.jf ? '<span class="lz-tag">' + esc(t('risk.jf', c.num(r.jf))) + '</span>' : '');
    }
    function link(id, name) { return '<a class="zk" href="https://zkillboard.com/character/' + (+id) + '/" target="_blank" rel="noopener" title="zKillboard">' + esc(name) + '</a>'; }
    function pilotHtml(id) {
      var r = J.r[id], p = J.who[id], g = p.ally || (p.corp >= 98e6 ? p.corp : 0), n = g ? J.res.nameOf[g] || '' : '';
      return '<li class="la-p"><img class="opl-face" src="https://images.evetech.net/characters/' + (+id) + '/portrait?size=64" width="32" height="32" alt="" loading="lazy">' +
        '<div class="la-who"><div class="la-top">' + link(id, p.name) + (g ? '<img class="la-logo" src="https://images.evetech.net/' + (p.ally ? 'alliances/' : 'corporations/') + (+g) + '/logo?size=32" width="16" height="16" alt="' + esc(n) + '" title="' + esc(n) + '" loading="lazy">' : '') +
        '<b class="la-w' + dim(r) + '">' + esc(word(r)) + '</b>' + marks(r) + '</div>' +
        (r.fit && r.fit.n ? '<div class="note">' + esc(t('la.fit', c.num(r.fit.n), c.num(r.fit.of), c.num(r.fit.loot))) + '</div>' : r.ask ? '<div class="note">' + esc(t('la.fitWait')) + '</div>' : '') +
        '<div class="la-sub">' + flown(r, 3, r.all) + '<span class="note">' + esc(tale(r)) + '</span></div></div></li>';
    }
    function held(e) {   // why the reading stopped, and when it can go on
      if (!e.why) return t('intel.err', e.message || '');
      return t(e.why === 'limit' ? 'rp.zkLimit' : 'rp.zkBusy', Math.max(1, Math.ceil(((e.until || 0) - Date.now()) / 60000)));
    }
    function pilotsIn() {
      var j = J;
      if (!j || !j.ids.length) return '';
      var got = j.ids.filter(function (id) { return j.r[id]; }), some = got.filter(function (id) { return j.r[id].act !== 'none'; }), none = got.filter(function (id) { return j.r[id].act === 'none'; });
      // the active ones first: 90 days before all time
      some.sort(function (p, q) { var a = j.r[p], b = j.r[q]; return a.all - b.all || b.k + b.l - a.k - a.l; });
      var left = j.ids.length - j.at;
      return '<div class="fac-sub">' + esc(t('la.title')) + ' <span class="note" role="status">' + esc(j.busy ? t('risk.prog', c.num(got.length), c.num(j.to)) : t('la.of', c.num(got.length), c.num(j.ids.length))) + '</span></div>' +
        (j.own ? '<p class="note">' + esc(t('opl.mine', c.num(j.own))) + '</p>' : '') +
        (some.length ? '<ul class="la-list">' + some.map(pilotHtml).join('') + '</ul>' : '') +
        (none.length ? '<details class="tip" data-k="la-none"' + (j.fold ? ' open' : '') + '><summary>' + esc(t('la.noneN', c.num(none.length))) + '</summary><p class="note la-none">' + none.map(function (id) { return link(id, j.who[id].name); }).join(' · ') + '</p></details>' : '') +
        (j.err ? '<p class="note opi-err" role="alert">' + esc(held(j.err)) + '</p>' : '') +
        (!j.busy && left > 0 ? '<button type="button" class="link" data-la-more>' + esc(t('la.more', c.num(Math.min(PAGE, left)))) + '</button>' : '');
    }
    /* the host puts these two into its own page; an answer that comes in is painted into them, so that nothing else of the page
       moves and a button is not taken away under the pointer */
    function groupHtml(g) { return J && J.g[g.key] ? '<div class="la-g" data-la-g="' + esc(g.key) + '">' + groupIn(g) + '</div>' : ''; }
    function pilotsHtml() { 
      return J ? '<div class="la-pilots" data-la-p>' + pilotsIn() + '</div><details class="tip" data-k="la-note"><summary>' + esc(t('la.how')) + '</summary><p class="note">' + esc(t('la.note', PAGE)) + '</p></details>' : '';
    }
    function paint() {
      var el = c.el(), box = el && el.querySelector && el.querySelector('[data-la-p]');
      if (!box) { if (el && c.redraw) c.redraw(); return; }
      [].forEach.call(el.querySelectorAll('[data-la-g]'), function (x) {
        var g = J && J.want.filter(function (y) { return y.key === x.dataset.laG; })[0], h = g ? groupIn(g) : '';
        if (x.laHtml !== h) { x.innerHTML = h; x.laHtml = h; }
      });
      var d = box.querySelector('details');
      if (d && J) J.fold = d.open;
      var h = pilotsIn();
      if (box.laHtml !== h) { box.innerHTML = h; box.laHtml = h; }
    }
    return { start: start, stop: function () { J = null; }, more: more, groupHtml: groupHtml, pilotsHtml: pilotsHtml, click: function (el) { if (!el.closest('[data-la-more]')) return false; more(); return true; } };
  }

  return { view: view, judge: judge, explored: explored, withFits: withFits, groupsOf: groupsOf, queueOf: queueOf, PAGE: PAGE, GROUPS: GROUPS };
});
