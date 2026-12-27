/* Combat analysis of a whole local list: who in it is dangerous, who flies together, who is only working. The full
   analysis (app/opintel.js) asks zKillboard about 18 times for one pilot; a local has dozens of pilots, so this one
   asks once for each: the newest page of kills and losses. Such a page also names everybody the pilot fought beside,
   so pilots not read yet are partly known from their friends' pages, and those nobody has mentioned are read first.
   Rules and numbers were measured on public killmails: 1,965 real locals of 2026-12-13 to 12-20 with two gangs or more,
   rebuilt from everything that happened in one system within an hour and judged only from what was known before it.
   Of the pairs put in one gang 94% were on one side in that hour, 92% of the pairs on one side were found, and 0.3% of
   the pairs that shot at each other were put together. Five pages find 88% already.
   Everything but dates and counts is an estimate. window.WCOpLocal in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.WCOpLocal = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  var DAY = 86400, GAP = 1800, PAGE = 200, SMALL = 9;
  // together: a fight side by side within LINK.days, or one corporation or alliance. Two sets become one gang only when
  // at least LINK.cover of the pairs between them fought side by side: a friend of a friend is no gang
  var LINK = { days: 30, cover: 0.5 };

  // ---------- what the pages say ----------
  function key(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
  function groupOf(p) { return p.ally ? 'a' + p.ally : p.corp >= 98e6 ? 'c' + p.corp : ''; }   // NPC corporations are no group
  /* people: [{id, name, corp, ally}] */
  function start(people) {
    var S = { who: {}, ids: [], ev: [], npc: {}, km: {}, read: {}, sorted: true };
    people.forEach(function (p) { if (!S.who[p.id]) { S.who[p.id] = p; S.ids.push(p.id); } });
    return S;
  }
  // one pilot's page: every killmail with somebody of the list on it is kept once
  function add(S, id, list) {
    list = Array.isArray(list) ? list : [];
    S.read[id] = list.length < PAGE ? 0 : list.reduce(function (t, k) { return Math.min(t, Date.parse(k.killmail_time) / 1000 || t); }, Infinity);
    list.forEach(function (k) {
      if (!k || !k.killmail_id || S.km[k.killmail_id]) return;
      var t = Date.parse(k.killmail_time) / 1000, v = k.victim || {}, a = [], seen = {};
      if (isNaN(t)) return;
      if (k.zkb && k.zkb.npc) {
        if (S.who[v.character_id]) (S.npc[v.character_id] = S.npc[v.character_id] || []).push(k);
        S.km[k.killmail_id] = 1;
        return;
      }
      (k.attackers || []).forEach(function (x) { if (S.who[x.character_id] && !seen[x.character_id]) { seen[x.character_id] = 1; a.push(x.character_id); } });
      S.km[k.killmail_id] = 1;
      S.ev.push({ t: t, sys: k.solar_system_id, n: (k.attackers || []).length, a: a, v: S.who[v.character_id] ? v.character_id : 0, k: k });
      S.sorted = false;
    });
  }
  function sort(S) { if (!S.sorted) { S.ev.sort(function (p, q) { return p.t - q.t; }); S.sorted = true; } }

  // fights of each pilot and of each pair: killmails in one system, each less than half an hour after the one before
  function ties(S, now) {
    sort(S);
    var last = {}, own = {}, pair = {}, foe = {}, from = now - LINK.days * DAY;
    var fresh = function (q, e) { var o = last[q], y = !o || o[1] !== e.sys || e.t - o[0] > GAP; last[q] = [e.t, e.sys]; return y; };
    S.ev.forEach(function (e) {
      if (e.t > now) return;
      e.a.concat(e.v ? [e.v] : []).forEach(function (x) { if (fresh(x, e)) (own[x] = own[x] || []).push(e.t); });
      for (var i = 0; i < e.a.length; i++) {
        for (var j = i + 1; j < e.a.length; j++) {
          var q = key(e.a[i], e.a[j]), y = fresh(q, e), p;
          if (e.t < from) continue;
          p = pair[q] = pair[q] || { a: Math.min(e.a[i], e.a[j]), b: Math.max(e.a[i], e.a[j]), n: 0, w: 0, last: 0 };
          if (y) { p.n++; p.w += Math.exp(-(now - e.t) / DAY / LINK.days) * (e.n <= SMALL ? 1 : 1 / (1 + (e.n - SMALL) / 10)); }
          p.last = e.t;
        }
        if (e.v && e.v !== e.a[i] && e.t >= from) { q = key(e.a[i], e.v); foe[q] = (foe[q] || 0) + 1; }
      }
    });
    return { own: own, pair: pair, foe: foe };
  }

  // ---------- who to read next ----------
  // the pilot the pages in hand say least about; among equals one of the largest group nobody was read from yet
  function next(S, now, skip) {
    var T = ties(S, now), left = {}, had = {}, best = 0, bs = null;
    S.ids.forEach(function (id) { var g = groupOf(S.who[id]) || 'x' + id; if (S.read[id] != null) had[g] = (had[g] || 0) + 1; else left[g] = (left[g] || 0) + 1; });
    S.ids.forEach(function (id) {
      if (S.read[id] != null || (skip && skip[id])) return;
      var g = groupOf(S.who[id]) || 'x' + id, s = [(T.own[id] || []).length, had[g] || 0, -left[g]];
      if (!bs || s[0] < bs[0] || (s[0] === bs[0] && (s[1] < bs[1] || (s[1] === bs[1] && s[2] < bs[2])))) { bs = s; best = id; }
    });
    return best;
  }

  // ---------- gangs ----------
  // strongest ties first; two sets that shot at each other more than they fought together stay apart
  function gangs(S, T) {
    var of = {}, sets = {}, links = Object.keys(T.pair).map(function (q) { return T.pair[q]; });
    S.ids.forEach(function (id) { of[id] = id; sets[id] = [id]; });
    var by = {};
    S.ids.forEach(function (id) { var g = groupOf(S.who[id]); if (!g) return; if (by[g]) links.push({ a: by[g], b: id, w: S.who[id].corp === S.who[by[g]].corp ? 1 : 0.5, n: 0 }); else by[g] = id; });
    links.sort(function (p, q) { return q.w - p.w; }).forEach(function (l) {
      var a = of[l.a], b = of[l.b], good = 0, bad = 0, met = 0;
      if (a === b) return;
      sets[a].forEach(function (x) { sets[b].forEach(function (y) {
        var q = key(x, y), g = groupOf(S.who[x]);
        if (T.foe[q]) bad += T.foe[q];
        if (T.pair[q]) { good += T.pair[q].n; met++; } else if (g && g === groupOf(S.who[y])) met++;
      }); });
      if (bad > good || met < LINK.cover * sets[a].length * sets[b].length) return;
      sets[b].forEach(function (x) { of[x] = a; }); sets[a] = sets[a].concat(sets[b]); delete sets[b];
    });
    return Object.keys(sets).map(function (k) { return sets[k]; }).sort(function (p, q) { return q.length - p.length; });
  }

  // ---------- one pilot ----------
  // Chance to win small fights from one page alone, for app/oprisk.js: the model of the full analysis needs zKillboard's
  // monthly numbers, a second request. Fitted on 19,251 pilots, records before 2026-12-01 against the 20 days after,
  // five folds: said 19/35/45/55/65/75/83/88/92/97%, happened 17/35/49/58/66/75/82/86/92/97% (levels 1 to 10).
  var MODEL = { names: ['sgFight', 'kShare'], mu: [0.17517, 0.7292], sd: [1.30371, 1.8096], b: [0.3412, 0.84285, 0.42187] };
  // band: how likely somebody dies to them soon. BAND_TEST: percent with a small-fight kill in the 7 days after
  // 2026-12-13, by the band the records before gave them (34,996 pilots)
  // Kills decide the top band, not the chance to win: 72% of those with 10 kills had another one, 40% of those at level 9
  // or higher with fewer
  var BAND = { hotDays: 7, hotKills: 10, days: 14 }, BAND_TEST = { hot: 72, warn: 30, calm: 3 };
  var ORDER = { hot: 0, warn: 1, ask: 2, calm: 3, none: 4 };
  function bandOf(x) {
    if (!x.last) return x.read ? 'none' : 'ask';
    var l = x.risk ? x.risk.level : 0;
    if (x.idle <= BAND.hotDays && x.kills >= BAND.hotKills) return 'hot';
    if ((x.idle <= BAND.hotDays && (x.kills || l >= 5)) || (x.idle <= BAND.days && (x.kills >= 3 || l >= 7))) return 'warn';
    return x.read ? 'calm' : 'ask';   // a friend's page can show that somebody is active, never that they are quiet
  }
  /* h: {R: WCRisk, C: WCCombat, types: {group, cat}, role: pack.role, marks(id, kms, roles, pve) -> [mark],
     known: WCKnown}, each optional */
  function pilot(S, id, now, kms, h) {
    var x = { id: id, read: S.read[id] != null, last: 0, idle: null, kills: 0, risk: null, hulls: [], marks: [] }, g = (h.types && h.types.group) || function () { return 0; };
    kms.forEach(function (e) {
      x.last = Math.max(x.last, e.t);
      if (e.v !== id && e.n <= SMALL && e.t > now - 30 * DAY && g((e.k.victim || {}).ship_type_id) !== 29) x.kills++;
    });
    if (x.last) x.idle = Math.max(0, (now - x.last) / DAY);
    var list = kms.map(function (e) { return e.k; });
    // the chance to win only from the pilot's own page: friends' pages show the fights won together, not those lost alone
    if (h.R && x.read && list.length) x.risk = h.R.assess(id, list, [], {}, now * 1000, { group: g, model: MODEL });
    if (h.C && h.types && (list.length || S.npc[id])) {
      var so = h.C.sorties(h.C.records(list, id, h.types)), pv = x.read ? h.C.pve(S.npc[id] ? list.concat(S.npc[id]) : list, id, h.types, now) : null;
      x.hulls = h.C.sortieHulls(so, now).slice(0, 3).map(function (y) { return y.hull; });
      if (h.marks) x.marks = h.marks(id, list, h.role ? h.C.pilotRoles(list, id, so, h.types, h.role) : null, pv);
    }
    if (h.known) x.marks = h.known.join(id, x.marks);
    x.band = bandOf(x);
    return x;
  }

  // ---------- one gang ----------
  function median(a) { a = a.slice().sort(function (p, q) { return p - q; }); return a.length ? a[a.length >> 1] : 0; }
  function heads(k) { return (k.attackers || []).filter(function (a) { return a.character_id; }).length; }
  function gang(S, T, ids, X, now) {
    var on = {}, by = {}, open = {}, sizes = [], G = { ids: ids.slice(), n: ids.length, hot: 0, warn: 0, last: 0, sys: 0, size: 0, hulls: [], marks: {}, groups: [], met: 0 }, hull = {}, met = {};
    ids.forEach(function (id) {
      var g = groupOf(S.who[id]), x = X[id];
      on[id] = 1; by[g] = (by[g] || 0) + 1;
      if (x.band === 'hot') G.hot++; else if (x.band === 'warn') G.warn++;
      x.hulls.forEach(function (ty, i) { hull[ty] = (hull[ty] || 0) + 1 / (i + 1); });
      x.marks.forEach(function (m) { G.marks[m] = (G.marks[m] || 0) + 1; });
    });
    S.ev.forEach(function (e) {
      var a = e.a.filter(function (x) { return on[x]; }), o = open[e.sys];
      if (a.length < 2 || e.t < now - LINK.days * DAY || e.t > now) return;
      a.forEach(function (x) { met[x] = 1; });
      if (e.t >= G.last) { G.last = e.t; G.sys = e.sys; }
      if (!o || e.t - o.t > GAP) { o = open[e.sys] = { t: e.t, n: 0 }; sizes.push(o); }
      o.t = e.t; o.n = Math.max(o.n, heads(e.k));
    });
    G.met = Object.keys(met).length;
    G.fights = sizes.length;
    G.size = median(sizes.map(function (o) { return o.n; }));
    G.hulls = Object.keys(hull).sort(function (p, q) { return hull[q] - hull[p]; }).slice(0, 5).map(Number);
    G.groups = Object.keys(by).filter(Boolean).sort(function (p, q) { return by[q] - by[p]; }).map(function (g) { return [g, by[g]]; });
    G.ids.sort(function (p, q) { return rank(X[p], X[q]); });
    return G;
  }
  function rank(x, y) {
    return ORDER[x.band] - ORDER[y.band] || (y.risk ? y.risk.level : 0) - (x.risk ? x.risk.level : 0) || y.kills - x.kills || y.last - x.last;
  }

  // sets of characters taken for one player: look-alike names, and the multibox estimate where it is sure (app/opmbx.js)
  function players(S, M, group) {
    if (!M) return [];
    var names = {}, link = {}, find = function (x) { while (link[x] !== undefined) x = link[x]; return x; }, out = {};
    S.ids.forEach(function (id) { names[id] = S.who[id].name; });
    var sets = M.nameGroups(S.ids.map(function (id) { return S.who[id]; })).map(function (g) { return g.chars; });
    // fleets say little about who sits at one desk and cost most of the time
    var few = S.ev.filter(function (e) { return e.a.length + (e.v ? 1 : 0) >= 2 && e.n <= 30; }).slice(-3000).map(function (e) { return e.k; });
    sets = sets.concat(M.report(few, { group: group, names: names }).players.filter(function (p) { return p.confidence === 'high'; }).map(function (p) { return p.chars; }));
    sets.forEach(function (l) { l = l.filter(function (x) { return S.who[x]; }); l.slice(1).forEach(function (x) { var a = find(l[0]), b = find(x); if (a !== b) link[b] = a; }); });
    S.ids.forEach(function (id) { var r = find(id); (out[r] = out[r] || []).push(id); });
    return Object.keys(out).map(function (k) { return out[k]; }).filter(function (l) { return l.length > 1; });
  }

  // everything the screen shows, from the pages in hand
  function result(S, now, h) {
    var T = ties(S, now), of = {}, X = {}, n = { hot: 0, warn: 0, ask: 0, calm: 0, none: 0 };
    S.ids.forEach(function (id) { of[id] = []; });
    S.ev.forEach(function (e) { if (e.t <= now) e.a.concat(e.v && e.a.indexOf(e.v) < 0 ? [e.v] : []).forEach(function (x) { of[x].push(e); }); });
    S.ids.forEach(function (id) { n[(X[id] = pilot(S, id, now, of[id], h || {})).band]++; });
    var L = gangs(S, T).filter(function (l) { return l.length > 1; }).map(function (l) { return gang(S, T, l, X, now); })
      .sort(function (p, q) { return q.hot - p.hot || q.warn - p.warn || q.n - p.n; });
    L.forEach(function (g, i) { g.ids.forEach(function (x) { X[x].gang = i + 1; }); });
    // gangs that shot at each other lately
    L.forEach(function (g, i) { g.foes = L.map(function (o, j) { var m = 0; if (i !== j) g.ids.forEach(function (x) { o.ids.forEach(function (y) { m += T.foe[key(x, y)] || 0; }); }); return m ? j + 1 : 0; }).filter(Boolean); });
    return { pilots: S.ids.map(function (id) { return X[id]; }).sort(rank), by: X, gangs: L, n: n };
  }

  // ---------- who may analyse ----------
  // Owner: only with an EVE login, LIMIT local lists a day per device, whichever character is logged in, and the day turns at downtime (11:00
  // EVE time), like the pilot analysis. A list counts once, when its first page has arrived; reading on in the same list
  // is no second analysis. The count is kept in this browser, and in memory where the browser keeps nothing.
  // Members of the owner's alliance, and those the owner opened it to for a time (WCSSO.member), are not counted at all.
  var LIMIT = 3, DT = 11 * 3600000, DAY_MS = 86400000, kept = {};
  function day(ms) { return new Date(ms - DT).toISOString().slice(0, 10); }
  function untilReset(ms) { return DAY_MS - (((ms - DT) % DAY_MS) + DAY_MS) % DAY_MS; }
  function listKey(ids) {   // the same pilots in any order
    var h = 5381, l = ids.slice().sort(function (a, b) { return a - b; });
    l.join().split('').forEach(function (x) { h = (h * 33 + x.charCodeAt(0)) >>> 0; });
    return l.length + '.' + h.toString(36);
  }
  function usedBy(c, now) {
    var d = day(now), out = [];
    [c.load('oplUsed', {}), kept].forEach(function (s) {
      Object.keys(s || {}).forEach(function (id) { var u = s[id]; (u && u.d === d && Array.isArray(u.l) ? u.l : []).forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); }); });
    });
    return out;
  }
  /* -> {ok, why: 'login' | 'used', who, left, again: this list is already counted today} */
  function gate(c, k, now) {
    var who = c.sso && c.sso.current && c.sso.current();
    if (!who) return { ok: false, why: 'login', left: 0 };
    var m = c.sso.member && c.sso.member();
    if (m) return { ok: true, why: '', who: who, left: LIMIT, again: false, free: m };
    var l = usedBy(c, now), left = Math.max(0, LIMIT - l.length), again = l.indexOf(k) >= 0;
    return { ok: again || left > 0, why: again || left ? '' : 'used', who: who, left: left, again: again };
  }
  function spend(c, k, now) {
    var g = gate(c, k, now), all = c.load('oplUsed', {}) || {}, d = day(now);
    if (!g.ok || g.again || g.free) return g.ok;
    var l = usedBy(c, now).concat([k]);
    Object.keys(all).forEach(function (id) { if (!all[id] || all[id].d !== d) delete all[id]; });
    all[g.who.id] = kept[g.who.id] = { d: d, l: l };
    c.save('oplUsed', all);
    return true;
  }

  // ---------- the screen, below the groups of the local list ----------
  var ZK = 'https://zkillboard.com', MAX = 40, SECS = 1.6, SHOW = 12;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* c: what the analysis gets (opiCtx in app/map.js), with mine() -> names of the user's characters and
     analyse(id, name) -> the full analysis of one pilot */
  function view(c) {
    var t = c.t, el = null, J = null, kit = null, turn = 0;
    var low = function (s) { return String(s).toLowerCase(); };
    function me() { return c.sso && c.sso.current && c.sso.current(); }
    // the analysis modules, loaded once
    function tools() {
      if (kit) return Promise.resolve(kit);
      var get = function (have, file) { return Promise.resolve(root[have] || c.loadScript(file)).catch(function () { /* that part is left out */ }); };
      return Promise.all([c.loadShips(), get('WCMbx', 'app/opmbx.js'), get('WCRisk', 'app/oprisk.js'), get('WCCombat', 'app/opcombat.js'), get('WCOpIntel', 'app/opintel.js'), get('WC_COMBAT', 'data/combat.js'), get('WC_GATES', 'data/gates.js'), known()]).then(function () {
        var O = root.WCOpIntel, P = root.WC_COMBAT || {}, items = P.items || {}, ships = O ? O.shipTable() : null, sg = function (ty) { return (ships && ships.group(ty)) || 0; };
        var types = { group: function (ty) { return sg(ty) || (items[ty] ? items[ty][0] : 0); }, cat: function (ty) { return items[ty] ? items[ty][1] : sg(ty) ? 6 : 0; } };
        if (root.WC_GATES && root.WCCombat) types.gate = root.WCCombat.gateTest(root.WC_GATES);
        kit = { O: O, M: root.WCMbx, ships: ships, h: { R: root.WCRisk, C: root.WCCombat, types: types, role: P.role, known: root.WCKnown,
          marks: O && root.WCCombat ? function (id, kms, roles, pv) { return O.marksOf(root.WCCombat, id, kms, [], roles, types, { own: {}, id: 0 }, pv).filter(function (m) { return m !== 'dps'; }); } : null } };
        return kit;
      });
    }
    // the short list of known commanders and creators (app/opknown.js): small, so it is there before anything is read
    function known() { return Promise.resolve(root.WCKnown || c.loadScript('app/opknown.js')).then(function () { return root.WCKnown.load(c.loadScript); }).catch(function () { /* without the list */ }); }
    // the user's own characters and everybody in their corporation or alliance are left out
    function split(people) {
      var own = Object.create(null), g = {}, w = me();
      (c.mine ? c.mine() : []).concat(c.load('intelMe', [])).forEach(function (n) { own[low(n)] = 1; });
      var mine = function (p) { return own[low(p.name)] || (w && p.id === w.id); };
      people.forEach(function (p) { if (mine(p) && groupOf(p)) g[groupOf(p)] = 1; });
      var blue = people.filter(function (p) { return mine(p) || g[groupOf(p)]; });
      return { blue: blue, rest: people.filter(function (p) { return blue.indexOf(p) < 0; }) };
    }
    /* r: a local list looked up by app/localintel.js or app/map.js: {people: [{id, name, corp, ally}], nameOf} */
    function set(r) {
      if (J && J.r === r) return Promise.resolve();
      if (J) J.stop = true;
      if (!r || !r.people || !r.people.length) { J = null; render(); return Promise.resolve(); }
      var s = split(r.people);
      J = { r: r, k: listKey(s.rest.map(function (p) { return p.id; })), S: start(s.rest), rest: s.rest, blue: s.blue, state: 'ready', got: 0, max: 0, err: '', res: null, same: [], open: {} };
      var back = restore(J), j = J; render();
      known().then(function () { if (j === J && j.rest.some(function (p) { return root.WCKnown && root.WCKnown.marks(p.id).length; })) render(); });
      return back;
    }
    // shown and read at once: the click on the button of the list
    function go(r) { return set(r).then(function () { return J && J.r === r ? run() : null; }); }
    // a list read to its end today is shown again without reading it a second time
    function restore(j) {
      var w = me(), o = w && (c.load('oplLast', []) || []).filter(function (x) { return x && x.who === w.id && x.k === j.k && x.d === day(Date.now()); })[0];
      if (!o) return Promise.resolve();
      return tools().then(function () {
        if (j !== J || j.state !== 'ready') return;
        var by = {}; o.pilots.forEach(function (x) { by[x.id] = x; });
        j.res = { pilots: o.pilots, by: by, gangs: o.gangs, n: o.n }; j.same = o.same; j.got = j.rest.length; j.at = o.at; j.state = 'done';
        render();
      });
    }
    function keep(j) {
      var w = me(), d = day(Date.now());
      if (!w || j.got < j.rest.length) return;
      var l = (c.load('oplLast', []) || []).filter(function (x) { return x && x.d === d && !(x.who === w.id && x.k === j.k); });
      c.save('oplLast', l.concat([{ who: w.id, k: j.k, d: d, at: Date.now(), pilots: j.res.pilots, gangs: j.res.gangs, n: j.res.n, same: j.same }]).slice(-LIMIT));
    }
    function run() {
      var j = J;
      if (!j || j.state === 'busy' || j.got >= j.rest.length) return Promise.resolve();
      if (!gate(c, j.k, Date.now()).ok) { render(); return Promise.resolve(); }
      j.state = 'busy'; j.stop = false; j.err = ''; j.max = Math.min(j.rest.length, j.got + MAX); render();
      return tools().then(function () {
        var step = function () {
          var id = j.stop || j !== J || j.got >= j.max || !gate(c, j.k, Date.now()).ok ? 0 : next(j.S, Date.now() / 1000);
          if (!id) return null;
          return Promise.resolve(c.zk(ZK + '/api/characterID/' + id + '/')).catch(function (e) { if (e && e.stop === false) return []; throw e; }).then(function (l) {
            // counted now, not at the click: nothing is used up when zKillboard does not answer. Another tab may have taken the last one
            if (!spend(c, j.k, Date.now())) return null;
            if (kit.O && kit.ships) l = kit.O.disown(l, kit.ships.rows);
            add(j.S, id, l); j.got++;
            if (j === J) { j.res = result(j.S, Date.now() / 1000, kit.h); render(); }
            return step();
          });
        };
        return step();
      }).catch(function (e) { j.err = String((e && e.message) || e); j.held = (e && e.until) || 0; j.why = e && e.why; }).then(function () {
        j.state = j.got ? 'done' : 'ready';
        if (j.got && kit) {
          try { j.same = players(j.S, kit.M, kit.h.types.group); } catch (e) { j.same = []; }
          j.res = result(j.S, Date.now() / 1000, kit.h);
          keep(j);
        }
        if (j === J) render();
      });
    }

    // ---- drawing ----
    function ago(s) { var d = (Date.now() / 1000 - s) / DAY; return d < 2 ? c.ago(s * 1000) : t('opl.days', c.num(Math.floor(d))); }
    function link(id, name) { return '<a class="zk" href="' + ZK + '/character/' + (+id) + '/" target="_blank" rel="noopener" title="zKillboard">' + esc(name) + '</a>'; }
    function gName(g) { return J.r.nameOf[g.slice(1)] || '#' + g.slice(1); }
    function hull(ty) { return (kit.ships && kit.ships.name(ty, (c.nameLang && c.nameLang()) || c.lang())) || '#' + ty; }
    function hulls(l) { return l.map(function (ty) { return '<span class="opl-hull"><img class="opi-ic" src="https://images.evetech.net/types/' + (+ty) + '/icon?size=32" width="20" height="20" alt="" loading="lazy">' + esc(hull(ty)) + '</span>'; }).join(''); }
    function band(b) { return '<span class="opl-band opl-' + b + '">' + esc(t('opl.' + b)) + '</span>'; }
    // id: whose they are, when they are one pilot's: a streamer's mark leads to the channel
    function neon(l, id) { return l.length ? '<span class="opi-neons">' + l.slice(0, 4).map(function (k) { var at = id && root.WCKnown && root.WCKnown.chan(id, k); return at ? root.WCKnown.link(k, t, at) : '<span class="opi-neon opi-n-' + k + '">' + esc(t('opi.nb.' + k)) + '</span>'; }).join('') + '</span>' : ''; }
    function people(g) { var cut = 0; J.same.forEach(function (l) { var k = l.filter(function (x) { return g.ids.indexOf(x) >= 0; }).length; if (k > 1) cut += k - 1; }); return g.n - cut; }
    function title(g) { return g.groups.length ? gName(g.groups[0][0]) : J.S.who[g.ids[0]].name; }
    function lead(R) {
      var g = R.gangs.filter(function (x) { return x.hot + x.warn > 0; })[0], p = R.pilots[0];
      if (g && g.hot + g.warn > 1) return t('opl.leadGang', title(g), c.num(g.n));
      if (p && (p.band === 'hot' || p.band === 'warn')) return t('opl.leadOne', J.S.who[p.id].name);
      return R.n.ask ? '' : t('opl.leadCalm');
    }
    function gangHtml(g, i, R) {
      var logo = g.groups[0], real = people(g), sub = [], m = Object.keys(g.marks).filter(function (k) { return ['rat', 'mine', 'ded', 'mis', 'aby', 'explo', 'media', 'tube', 'solo', 'skirm', 'fleet', 'camp'].indexOf(k) < 0; });   // the size of their fights stands above
      if (real < g.n) sub.push(t('opl.people', c.num(real)));
      if (g.size) sub.push(t('opl.size', c.num(g.size)));
      sub.push(g.last ? t('opl.last', ago(g.last)) : t('opl.notSeen'));
      if (g.groups.length > 1) sub.push(t('opl.others', g.groups.slice(1, 4).map(function (x) { return gName(x[0]) + ' ' + x[1]; }).join(', ')));
      return '<li class="opl-gang' + (g.hot ? ' is-hot' : g.warn ? ' is-warn' : '') + '"><div class="opl-gh">' +
        (logo ? '<img class="intel-logo" src="https://images.evetech.net/' + (logo[0][0] === 'a' ? 'alliances/' : 'corporations/') + (+logo[0].slice(1)) + '/logo?size=32" width="20" height="20" alt="" loading="lazy">' : '') +
        '<b>' + esc(title(g)) + '</b><span class="num">' + esc(t('intel.same.n', c.num(g.n))) + '</span></div>' +
        '<p class="note">' + sub.map(esc).join(' · ') + (g.sys && c.sysLink && c.sysLink(g.sys) ? ' · ' + c.sysLink(g.sys) : '') + '</p>' +
        (g.hulls.length ? '<div class="opl-hulls">' + hulls(g.hulls) + '</div>' : '') +
        (m.length ? '<div>' + m.sort(function (p, q) { return g.marks[q] - g.marks[p]; }).slice(0, 5).map(function (k) { return neon([k]) + '<span class="num opl-x">' + g.marks[k] + '</span>'; }).join('') + '</div>' : '') +
        '<p class="opl-mem">' + g.ids.map(function (id) { return '<span class="opl-one"><span class="opl-dot opl-' + R.by[id].band + '" title="' + esc(t('opl.' + R.by[id].band)) + '"></span>' + link(id, J.S.who[id].name) + '</span>'; }).join(' ') + '</p>' +
        (g.foes.length ? '<p class="note opl-foe">' + esc(t('opl.foes', g.foes.map(function (k) { return title(R.gangs[k - 1]); }).join(', '))) + '</p>' : '') + '</li>';
    }
    function rowHtml(x, R) {
      var p = J.S.who[x.id], g = x.gang && R.gangs[x.gang - 1], why = [];
      if (x.last) why.push(t('opl.lastFight', ago(x.last)));
      if (x.kills) why.push(t('opl.kills', c.num(x.kills)));
      if (g) why.push(t('opl.with', title(g), c.num(g.n)));
      if (!x.read) why.push(t(x.last ? 'opl.partial' : 'opl.unread'));
      return '<li class="opl-row"><img class="opl-face" src="https://images.evetech.net/characters/' + (+x.id) + '/portrait?size=64" width="32" height="32" alt="" loading="lazy">' +
        '<div class="opl-who"><div>' + band(x.band) + ' <b>' + link(x.id, p.name) + '</b>' + neon(x.marks, x.id) + '</div><div class="note">' + why.map(esc).join(' · ') + '</div>' +
        (x.hulls.length ? '<div class="opl-hulls">' + hulls(x.hulls) + '</div>' : '') + '</div>' +
        '<div class="opl-act">' + (x.risk ? '<span class="opl-lv ' + (x.risk.rel === 'low' ? 'opl-few' : 'opi-rb' + x.risk.band) + '" title="' + esc(t('opi.riskHelp')) + '">' + esc(t('opl.lv', x.risk.level)) + (x.risk.rel === 'low' ? '<small>' + esc(t('opl.few')) + '</small>' : '') + '</span>' : '') +
        (c.analyse ? '<button type="button" class="link" data-opl-an="' + (+x.id) + '">' + esc(t('opl.full')) + '</button>' : '') + '</div></li>';
    }
    function fold(k, head, body) { return '<details class="opl-fold" data-opl-fold="' + k + '"' + (J.open[k] ? ' open' : '') + '><summary>' + esc(head) + '</summary>' + body + '</details>'; }
    function names(l) { return '<p class="opl-mem">' + l.map(function (p) { return link(p.id, p.name); }).join(' · ') + '</p>'; }
    function wait(ms) { var m = Math.ceil(ms / 60000), h = Math.floor(m / 60); return h ? t('opi.hm', h, m % 60) : t('opi.m', m); }
    function html() {
      var g = gate(c, J.k, Date.now()), R = J.res, left = J.rest.length - J.got, cut = R && root.WCOpIntel && root.WCOpIntel.gem, h = '<h3 class="opi-h">' + esc(t('opl.title')) + ' <span class="opi-tag opi-ai">' + esc(t('opi.est')) + '</span>' + (cut ? '<span class="gem-mark" title="' + (g.free ? g.free.tier || 'Ruby' : 'Silver') + '">' + cut(g.free ? g.free.tier || 'Ruby' : 'Silver', root.WCOpIntel.GEM) + '</span>' : '') + '</h3>', say = function (s) { return '<p class="note" role="status">' + esc(s) + '</p>'; };
      if (!J.rest.length) return h + say(t('opl.onlyMine'));
      if (g.why === 'login') return h + '<div class="opl-bar">' + say(t('opl.login', LIMIT)) + (c.sso && c.sso.login && c.sso.available && c.sso.available() ? '<button type="button" class="mbtn opl-go" data-opl="login">' + esc(t('opi.loginBtn')) + '</button>' : '') + '</div>';
      var mbr = c.tiers && !g.free ? '<button type="button" class="mbr" data-opl="tiers">' + esc(t('opi.mbr')) + '</button>' : '';
      if (!g.ok) h += '<div class="opi-limit">' + say(t('opl.used', g.who.name, LIMIT, wait(untilReset(Date.now())))) + mbr + '</div>';
      else h += '<div class="opi-limit"><span class="note">' + esc(!g.free ? t('opl.left', g.who.name, g.left) : g.free.until ? t('opi.freeTill', g.who.name, g.free.until) : t('opi.freeOpen', g.who.name)) + '</span>' + mbr + '</div>';
      h += root.WCKnown ? root.WCKnown.html(J.rest, t, c.num) : '';
      if (J.at) h += say(t('opl.saved', c.ago(J.at)));
      if (J.state === 'busy') h += '<div class="opl-bar"><div class="opi-bar"><i style="width:' + Math.round(100 * J.got / (J.max || 1)) + '%"></i></div>' + say(t('opl.prog', J.got, J.max, c.num(Math.ceil((J.max - J.got) * SECS)))) + '<button type="button" class="link" data-opl="stop">' + esc(t('opl.stop')) + '</button></div>';
      else if (left > 0 && g.ok) {
        h += '<div class="opl-bar"><button type="button" class="mbtn opl-go" data-opl="run">' + esc(t(J.got ? 'opl.more' : 'opl.run', c.num(Math.min(MAX, left)))) + '</button>' +
          say(t('opl.runNote', c.num(Math.ceil(Math.min(MAX, left) * SECS))) + (J.blue.length ? ' ' + t('opl.mine', c.num(J.blue.length)) : '') + (g.again && !J.got ? ' ' + t('opl.again') : '')) + '</div>';
      }
      if (J.err) h += '<p class="note err">' + esc(!J.got && J.held ? t(J.why === 'limit' ? 'rp.zkLimit' : 'rp.zkBusy', c.num(Math.max(1, Math.ceil((J.held - Date.now()) / 60000)))) + ' ' + t('opi.unused') : t('opl.err', c.num(J.got))) + '</p>';
      if (!R) return h;
      var top = R.pilots.filter(function (x) { return x.band === 'hot' || x.band === 'warn'; }), ask = R.pilots.filter(function (x) { return x.band === 'ask'; });
      var rest = R.pilots.filter(function (x) { return x.band === 'calm' || x.band === 'none'; }), more = top.slice(SHOW), L = lead(R);
      h += '<div class="opl-sum">' + ['hot', 'warn', 'calm', 'none'].concat(ask.length ? ['ask'] : []).map(function (b) { return '<div class="opl-tile opl-' + b + '"><b>' + c.num(R.n[b]) + '</b><span>' + esc(t('opl.' + b)) + '</span></div>'; }).join('') + '</div>';
      if (L) h += '<p class="opi-lead">' + esc(L) + '</p>';
      if (R.gangs.length) h += '<div class="fac-sub">' + esc(t('opl.gangs')) + '</div><ul class="opl-gangs">' + R.gangs.slice(0, 6).map(function (g, i) { return gangHtml(g, i, R); }).join('') + '</ul>' +
        (R.gangs.length > 6 ? fold('gangs', t('opl.moreG', c.num(R.gangs.length - 6)), '<ul class="opl-gangs">' + R.gangs.slice(6).map(function (g, i) { return gangHtml(g, i + 6, R); }).join('') + '</ul>') : '');
      var rows = function (l) { return '<ul class="opl-list">' + l.map(function (x) { return rowHtml(x, R); }).join('') + '</ul>'; };
      if (top.length) h += '<div class="fac-sub">' + esc(t('opl.pilots')) + '</div>' + rows(top.slice(0, SHOW)) + (more.length ? fold('more', t('opl.moreP', c.num(more.length)), rows(more)) : '');
      if (rest.length) h += fold('calm', t('opl.calmN', c.num(rest.length)), rows(rest));
      if (ask.length && J.state !== 'busy') h += fold('ask', t('opl.askN', c.num(ask.length)), names(ask.map(function (x) { return J.S.who[x.id]; })));
      if (J.blue.length) h += fold('blue', t('opl.mineN', c.num(J.blue.length)), names(J.blue));
      return h + '<details class="tip" data-opl-fold="tip"' + (J.open.tip ? ' open' : '') + '><summary>' + esc(t('tip.opl')) + '</summary><p class="note">' + esc(t('opl.help', BAND_TEST.hot, BAND_TEST.warn, BAND_TEST.calm)) + '</p></details>';
    }
    function render() {
      if (!el) return;
      el.hidden = !J; el.innerHTML = J ? html() : '';
      clearTimeout(turn);
      if (J && me()) { turn = setTimeout(render, untilReset(Date.now()) + 1000); if (turn && turn.unref) turn.unref(); }   // the count starts again at downtime
    }
    return {
      mount: function (box) {
        el = box;
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-opl]'), a = e.target.closest('[data-opl-an]'), k = b && b.dataset.opl;
          if (k === 'run') run(); else if (k === 'tiers') c.tiers(); else if (k === 'login') c.sso.login().catch(function () { /* the login page shows its own error */ }); else if (k === 'stop' && J) { J.stop = true; b.disabled = true; }
          if (a) c.analyse(+a.dataset.oplAn, J.S.who[a.dataset.oplAn].name);
        });
        el.addEventListener('toggle', function (e) { var f = e.target.dataset && e.target.dataset.oplFold; if (f && J) J.open[f] = e.target.open; }, true);
        if (c.sso && c.sso.on) c.sso.on(function () { if (J && J.state === 'ready') { var r = J.r; J = null; set(r); } else render(); });
        if (c.sso && c.sso.onMember) c.sso.onMember(render);
        render();
      },
      set: set, go: go, run: run, render: render, state: function () { return J; }
    };
  }

  return { LINK: LINK, MODEL: MODEL, BAND: BAND, BAND_TEST: BAND_TEST, start: start, add: add, ties: ties, next: next, gangs: gangs, groupOf: groupOf, players: players, result: result, LIMIT: LIMIT, gate: gate, spend: spend, listKey: listKey, untilReset: untilReset, view: view };
});
