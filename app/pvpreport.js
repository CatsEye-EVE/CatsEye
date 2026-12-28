/* Fight report from killmails, for a fight read from the game logs (app/pvplog.js): the killmails zKillboard
   lists for that system and time (bodies from ESI), who was on which side, what each side lost, and the
   report and briefing scenes. The game logs carry no kills, so this is the part they can't show.
   Killmail: {id, t: ms UTC, isk, v: {c, co, al, ship, dt: damage taken}, a: [{c, co, al, ship, fb, w: weapon type, d: damage done}]}
   window.WCPvpReport in a page, module.exports in Node. */
(function (root) {
  'use strict';
  var PODS = [670, 33328];                 // capsule, Genolution capsule
  var WEEK = 604800, SLACK = 1800000;      // zKillboard's pastSeconds limit; killmails can be listed out of time order
  var QUIET = 12;                          // stop after this many killmails in a row well before the fight

  // ---------- which killmails ----------
  // the fight's window: two minutes before the first log line to five after the last (pods, late kills)
  function range(start, end) { return { from: start - 120000, to: end + 300000 }; }

  function pastSeconds(from, now) { return Math.ceil((now - from) / 3600000 + 1) * 3600; }

  /* zKillboard's list of killmails in a system, newest first, one page at a time. Up to 7 days back the
     list covers the hours since the fight; older fights read the month (from's month). Kills and losses both
     (no /kills/ modifier), so a fight where only NPCs or no one on the far side shot is still listed. */
  function zkUrl(sys, from, now, page, by) {   // by: 'systemID' (default) or 'characterID'
    var base = 'https://zkillboard.com/api/' + (by === 'characterID' ? 'characterID' : 'systemID') + '/' + (+sys) + '/';
    var past = pastSeconds(from, now);
    if (past <= WEEK) return base + 'pastSeconds/' + past + '/page/' + page + '/';
    var d = new Date(from);
    return base + 'year/' + d.getUTCFullYear() + '/month/' + (d.getUTCMonth() + 1) + '/page/' + page + '/';
  }

  /* the system most of these killmails happened in (ties: the one nearest the middle of from..to); 0: none */
  function where(kms, from, to) {
    var n = {}, near = {}, mid = (from + to) / 2, best = 0;
    (kms || []).forEach(function (k) {
      if (!k || !k.sys || k.t < from || k.t > to) return;
      n[k.sys] = (n[k.sys] || 0) + 1;
      near[k.sys] = Math.min(near[k.sys] == null ? Infinity : near[k.sys], Math.abs(k.t - mid));
    });
    Object.keys(n).forEach(function (s) { if (!best || n[s] > n[best] || (n[s] === n[best] && near[s] < near[best])) best = s; });
    return +best || 0;
  }

  /* two collect() results as one (a killmail in both counts once); merge() alone: an empty result */
  function merge(a, b) {
    var out = [], seen = {};
    [a, b].forEach(function (g) { ((g && g.kms) || []).forEach(function (k) { if (k && !seen[k.id]) { seen[k.id] = 1; out.push(k); } }); });
    return { kms: out.sort(function (x, y) { return x.t - y.t || x.id - y.id; }), capped: !!((a && a.capped) || (b && b.capped)),
      listed: ((a && a.listed) || 0) + ((b && b.listed) || 0), failed: ((a && a.failed) || 0) + ((b && b.failed) || 0), near: (a && a.near) || (b && b.near) || 0 };
  }

  /* ESI killmail body + zKillboard's entry -> killmail */
  function norm(body, zkb) {
    if (!body || !body.victim) return null;
    var p = function (x, fb) {
      var o = { c: x.character_id || 0, co: x.corporation_id || 0, al: x.alliance_id || 0, ship: x.ship_type_id || 0 };
      if (fb) o.fb = !!x.final_blow;
      return o;
    };
    var v = p(body.victim), at = body.victim.position;
    if (body.victim.damage_taken) v.dt = +body.victim.damage_taken;
    if (at && isFinite(at.x) && isFinite(at.y) && isFinite(at.z)) v.pos = [+at.x, +at.y, +at.z];   // metres in the system (the 3D replay)
    return { id: +body.killmail_id, t: Date.parse(body.killmail_time), sys: body.solar_system_id, isk: Math.round(+((zkb && zkb.totalValue) || 0)),
      drop: Math.round(+((zkb && zkb.droppedValue) || 0)), loc: +((zkb && zkb.locationID) || 0) || 0,
      v: v, a: (body.attackers || []).map(function (x) { var o = p(x, true); if (x.weapon_type_id) o.w = x.weapon_type_id; if (x.damage_done) o.d = +x.damage_done; return o; }) };
  }

  /* the killmails in [from, to] from a list read page by page.
     o: {from, to, now, page(p, from) -> list of {killmail_id, zkb} (null: can't read), body(entry) -> killmail or null, maxPages}
     Pages are newest first. A page newer than the fight is skipped on its oldest entry alone; inside the
     right page a binary search finds the start, then bodies are read 8 at a time until QUIET in a row are
     more than SLACK before the fight. A page that isn't a list (zKillboard answers errors as {error}) fails the
     whole read rather than reading as "no kills"; bodies that couldn't be read are tried once more at the end.
     -> {kms (oldest first), capped: true when pages ran out first, listed: entries seen in the lists,
         failed: entries whose body couldn't be read, near: time of the killmail closest to the fight (0: none)} */
  function collect(o) {
    var from = o.from, to = o.to, maxP = o.maxPages || 8, out = [], seen = {}, capped = false, cache = {};
    var listed = {}, bad = {}, near = 0, listFrom = from;
    function read(e) {
      return Promise.resolve().then(function () { return o.body(e); }).then(null, function () { return null; }).then(function (k) {
        if (k) { delete bad[e.killmail_id]; if (!near || Math.abs(k.t - (from + to) / 2) < Math.abs(near - (from + to) / 2)) near = k.t; }
        else bad[e.killmail_id] = e;
        return k;
      });
    }
    function at(e) {
      var k = e && e.killmail_id;
      if (!k) return Promise.resolve(null);
      return cache[k] || (cache[k] = read(e));
    }
    function keep(k) { if (k && k.t >= from && k.t <= to && !seen[k.id]) { seen[k.id] = 1; out.push(k); } }
    function page(p) {
      if (p > maxP) { capped = true; return Promise.resolve(null); }
      return Promise.resolve().then(function () { return o.page(p, listFrom); }).then(function (l) {
        if (l == null) { capped = true; return null; }
        if (!Array.isArray(l)) throw new Error('zKillboard: ' + ((l && l.error) || 'not a list'));
        l.forEach(function (e) { if (e && e.killmail_id) listed[e.killmail_id] = 1; });
        return l;
      });
    }
    function done() {
      var again = Object.keys(bad).map(function (k) { return bad[k]; });
      return again.reduce(function (c, e) { return c.then(function () { return read(e).then(keep); }); }, Promise.resolve()).then(function () {
        return { kms: out.sort(function (a, b) { return a.t - b.t || a.id - b.id; }), capped: capped,
          listed: Object.keys(listed).length, failed: Object.keys(bad).length, near: near };
      });
    }
    function seek(list, limit) {   // first index at or before limit; -1 when every entry is newer
      var lo = 0, hi = list.length - 1, ans = -1;
      function step() {
        if (lo > hi) return Promise.resolve(ans);
        var mid = (lo + hi) >> 1;
        return at(list[mid]).then(function (k) {
          if (!k) return lo;   // a body that can't be read says nothing: read on from lo, so no fight kill is skipped
          if (k.t <= limit) { ans = mid; hi = mid - 1; } else lo = mid + 1;
          return step();
        });
      }
      return step();
    }
    function run(p, list, i, quiet) {
      if (i >= list.length) {
        return page(p + 1).then(function (l) { if (l && l.length) return run(p + 1, l, 0, quiet); });
      }
      var batch = list.slice(i, i + 8);
      return Promise.all(batch.map(at)).then(function (ks) {
        for (var j = 0; j < ks.length; j++) {
          if (!ks[j]) continue;
          keep(ks[j]);
          quiet = ks[j].t < from - SLACK ? quiet + 1 : 0;
          if (quiet >= QUIET) return;
        }
        return run(p, list, i + batch.length, quiet);
      });
    }
    function first(p) {
      return page(p).then(function (list) {
        if (!list || !list.length) return;
        return at(list[list.length - 1]).then(function (last) {
          if (last && last.t > to + SLACK) return first(p + 1);
          return seek(list, to + SLACK).then(function (i) { return run(p, list, Math.max(0, i), 0); });
        });
      });
    }
    // A monthly list ends at midnight UTC. Start the next list at page one, but keep
    // the same fight window, nearest killmail and body cache across both lists.
    return first(1).then(function () {
      if (o.now == null || pastSeconds(from, o.now) <= WEEK) return;
      var d = new Date(from);
      listFrom = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
      if (listFrom <= to) return first(1);
    }).then(done);
  }

  // ---------- sides ----------
  function group(p) { return p.al ? 'a' + p.al : p.co ? 'c' + p.co : ''; }
  function isPod(ship) { return PODS.indexOf(ship) >= 0; }

  /* group (alliance, else corporation) -> side 0 or 1. hint: {us: [character ids], them: [character ids]}
     from the game logs. Side 0 starts from our pilots' groups, side 1 from theirs; every other group goes
     against the side it fought most. With no hint the group in most fights starts side 0. Groups never
     linked to either side (another fight in the same system) stay out. */
  function sides(kms, hint) {
    var foe = {}, of = {}, side = {};
    function add(x, y, w) { (foe[x] = foe[x] || {})[y] = (foe[x][y] || 0) + w; }
    kms.forEach(function (k) {
      var vg = group(k.v);
      if (k.v.c && vg) of[k.v.c] = vg;
      k.a.forEach(function (a) {
        var ag = group(a);
        if (!a.c || !ag) return;
        of[a.c] = ag;
        if (vg && ag !== vg) { add(ag, vg, 1); add(vg, ag, 1); }
      });
    });
    hint = hint || {};
    (hint.them || []).forEach(function (c) { if (of[c] && foe[of[c]]) side[of[c]] = 1; });
    (hint.us || []).forEach(function (c) { if (of[c] && foe[of[c]]) side[of[c]] = 0; });
    var us = Object.keys(side).some(function (g) { return side[g] === 0; }) ? 0 : Object.keys(side).length ? 1 : -1;
    if (!Object.keys(side).length) {
      var best = '', bw = 0;
      Object.keys(foe).forEach(function (g) {
        var w = Object.keys(foe[g]).reduce(function (s, y) { return s + foe[g][y]; }, 0);
        if (w > bw || (w === bw && g < best)) { best = g; bw = w; }
      });
      if (best) side[best] = 0;
    }
    for (var changed = true; changed;) {
      changed = false;
      var score = {};
      Object.keys(foe).forEach(function (g) {
        if (g in side) return;
        var s = 0;
        Object.keys(foe[g]).forEach(function (y) { if (y in side) s += foe[g][y] * (side[y] === 0 ? 1 : -1); });
        if (s) score[g] = s;
      });
      Object.keys(score).forEach(function (g) { side[g] = score[g] > 0 ? 1 : 0; changed = true; });
    }
    return { side: side, us: us };
  }

  // ---------- the report ----------
  /* killmails (oldest first) + hint -> {from, to, kms (with s: side), sides: [{isk, ships, pods, pilots,
       groups: [{al, co, pilots, lost, isk}], drop, tiles: [{ship, c, lost, t, isk, drop, id}]}], drop: loot dropped, bins: per minute
       [[ships 0, ships 1, isk 0, isk 1]], top: priciest loss, us: our side or -1, win: 0|1|-1, big, ratio, share} */
  function build(kms, hint) {
    var sd = sides(kms, hint), S = [0, 1].map(function () { return { isk: 0, drop: 0, ships: 0, pods: 0, pilots: {}, groups: {}, lost: [] }; });
    var used = [], dealt = {}, anyDmg = false;
    function grp(sideNo, p) {
      var gk = group(p);
      return S[sideNo].groups[gk] || (S[sideNo].groups[gk] = { al: p.al, co: p.al ? 0 : p.co, pilots: {}, lost: 0, isk: 0 });
    }
    function pilot(sideNo, p) {
      var gr = grp(sideNo, p);
      if (!p.c) return null;
      gr.pilots[p.c] = 1;
      return S[sideNo].pilots[p.c] || (S[sideNo].pilots[p.c] = { c: p.c, co: p.co, al: p.al, ships: {}, lost: 0 });
    }
    kms.forEach(function (k) {
      var vs = sd.side[group(k.v)];
      if (vs == null) return;
      var km = { id: k.id, t: k.t, isk: k.isk, drop: k.drop || 0, v: k.v, a: k.a, s: vs, loc: k.loc || 0 };
      used.push(km);
      var side = S[vs], pod = isPod(k.v.ship);
      side.isk += k.isk; side.drop += k.drop || 0;
      if (pod) side.pods++; else { side.ships++; side.lost.push(km); }
      var vp = pilot(vs, k.v), gr = grp(vs, k.v);
      gr.lost += pod ? 0 : 1; gr.isk += k.isk;
      if (vp && !pod) vp.lost = Math.max(vp.lost, k.t);
      k.a.forEach(function (a) {
        var as = sd.side[group(a)];
        if (as == null || !a.c) return;
        var ap = pilot(as, a);
        if (ap && a.ship && !isPod(a.ship)) {
          ap.ships[a.ship] = (ap.ships[a.ship] || 0) + 1;
          if (!ap.last || ap.last < k.t) { ap.last = k.t; ap.ship = a.ship; }
        }
        // who did the damage: the killmail's own attacker list (damage_done), as zKillboard shows it under "involved"
        var dl = dealt[a.c] || (dealt[a.c] = { c: a.c, co: a.co, al: a.al, s: as, dmg: 0, kills: 0, pods: 0, fb: 0, ships: {}, ws: {} });
        dl.dmg += a.d || 0;
        if (pod) dl.pods++; else dl.kills++;
        if (a.fb) dl.fb++;
        if (a.ship && !isPod(a.ship)) dl.ships[a.ship] = (dl.ships[a.ship] || 0) + (a.d || 0) + 1;
        if (a.w && a.w !== a.ship) dl.ws[a.w] = (dl.ws[a.w] || 0) + (a.d || 0) + 1;
        if (a.d) anyDmg = true;
      });
    });
    // pilots the game logs saw who are on no killmail (they lived and got no kill): {c, co, al, ship, name, foe}
    var logged = {};
    (hint && hint.extra || []).forEach(function (x) {
      if (!x || !x.c) return;
      var known = S[0].pilots[x.c] || S[1].pilots[x.c];
      if (known) return;
      var s = sd.side[group(x)];
      if (s == null) s = sd.us >= 0 ? (x.foe ? 1 - sd.us : sd.us) : (x.foe ? 1 : 0);
      var p = pilot(s, x);
      if (!p) return;
      p.log = { ship: +x.ship || 0, name: x.name || '' };
      logged[x.c] = 1;
    });
    var sides2 = S.map(function (side) {
      var pilots = Object.keys(side.pilots).map(function (c) { return side.pilots[c]; });
      var tiles = side.lost.map(function (k) { return { ship: k.v.ship, c: k.v.c, lost: true, t: k.t, isk: k.isk, drop: k.drop, id: k.id }; });
      pilots.forEach(function (p) {
        if (p.lost) {
          if (p.last > p.lost) tiles.push({ ship: p.ship, c: p.c, lost: false });
          return;
        }
        var ships = Object.keys(p.ships).sort(function (a, b) { return p.ships[b] - p.ships[a] || a - b; });
        if (ships.length) tiles.push({ ship: +ships[0], c: p.c, lost: false });
        else if (p.log) tiles.push({ ship: p.log.ship, shipName: p.log.name, c: p.c, lost: false, log: true });
      });
      tiles.sort(function (a, b) { return (b.lost - a.lost) || (a.lost ? a.t - b.t : a.ship - b.ship || a.c - b.c); });
      var groups = Object.keys(side.groups).map(function (g) {
        var x = side.groups[g];
        return { al: x.al, co: x.co, pilots: Object.keys(x.pilots).length, lost: x.lost, isk: x.isk };
      }).sort(function (a, b) { return b.pilots - a.pilots || b.isk - a.isk || (a.al || a.co) - (b.al || b.co); });
      return { isk: side.isk, drop: side.drop, ships: side.ships, pods: side.pods, pilots: pilots.length, groups: groups, tiles: tiles,
        logOnly: pilots.filter(function (p) { return logged[p.c]; }).length };
    });
    // damage dealt per pilot, most first, per side: {c, co, al, dmg, share (of the side's), kills, pods, fb, ship, w}
    var dealers = [[], []], dealtBy = [0, 0];
    Object.keys(dealt).forEach(function (c) {
      var x = dealt[c], top = function (o) { return +(Object.keys(o).sort(function (a, b) { return o[b] - o[a] || a - b; })[0] || 0); };
      dealtBy[x.s] += x.dmg;
      dealers[x.s].push({ c: x.c, co: x.co, al: x.al, dmg: x.dmg, kills: x.kills, pods: x.pods, fb: x.fb, ship: top(x.ships), w: top(x.ws) });
    });
    dealers.forEach(function (l, k) {
      l.forEach(function (x) { x.share = dealtBy[k] ? x.dmg / dealtBy[k] : 0; });
      l.sort(function (a, b) { return b.dmg - a.dmg || b.kills - a.kills || a.c - b.c; });
    });
    var t0 = used.length ? Math.floor(used[0].t / 60000) * 60000 : 0, bins = [];
    used.forEach(function (k) {
      var m = Math.floor((k.t - t0) / 60000);
      while (bins.length <= m) bins.push([0, 0, 0, 0]);
      if (!isPod(k.v.ship)) bins[m][k.s]++;
      bins[m][2 + k.s] += k.isk;
    });
    var top = null;
    used.forEach(function (k) { if (!top || k.isk > top.isk) top = k; });
    var total = sides2[0].isk + sides2[1].isk, share = total ? sides2[1].isk / total : 0.5;   // side 1's share of the ISK destroyed: high means side 0 won
    var win = !total ? -1 : share >= 0.6 ? 0 : share <= 0.4 ? 1 : -1;
    var lo = Math.min(sides2[0].isk, sides2[1].isk), hi = Math.max(sides2[0].isk, sides2[1].isk);
    return { kms: used, sides: sides2, bins: bins, t0: t0, top: top, us: sd.us, dealers: dealers, dealt: dealtBy, hasDmg: anyDmg, win: win, big: win >= 0 && (share >= 0.8 || share <= 0.2),
      share: share, ratio: lo ? hi / lo : 0, isk: total, drop: sides2[0].drop + sides2[1].drop, ships: sides2[0].ships + sides2[1].ships };
  }

  // ---------- view ----------
  /* a: {t, esc, num, isk(v) -> short ISK, name(id), group(g) -> name, ship(type id) -> name, clock(ms), when(ms),
         dur(secs), km(id, html) -> killmail link, where} */
  var IMG = 'https://images.evetech.net/';
  function img(path, size, cls, alt) {
    return '<img class="' + cls + '" src="' + IMG + path + '?size=' + size + '" alt="' + (alt || '') + '" loading="lazy" decoding="async">';
  }
  /* the game's corner mark (Tech II, faction, ...) on a ship picture; nothing when the app gives none */
  function metaTag(a, ship, size) { return ship && a.metaTag ? a.metaTag(ship, size || 64) : ''; }
  function shipIco(a, ship, size, cls) {
    var tag = metaTag(a, ship, size);
    var im = img('types/' + (+ship) + '/icon', size, cls, '');
    return tag ? '<span class="mt-w">' + im + tag + '</span>' : im;
  }
  function logo(g, size) { return g.al ? img('alliances/' + (+g.al) + '/logo', size, 'rp-logo') : g.co ? img('corporations/' + (+g.co) + '/logo', size, 'rp-logo') : ''; }
  function sideName(a, r, k) {
    var gs = r.sides[k].groups;
    if (!gs.length) return a.t('rp.noSide');
    var tk = a.tick ? a.tick(gs[0]) : '', n = (tk ? '[' + tk + '] ' : '') + a.group(gs[0]);
    return gs.length > 1 ? a.t('rp.andMore', n, gs.length - 1) : n;
  }
  // the side's short name for badges and subtitles: its biggest group's ticker (CAT4U vs DKVC), else its name
  function shortName(a, r, k) {
    var g = r.sides[k].groups[0];
    return g ? (a.tick && a.tick(g)) || a.group(g) : a.t('rp.noSide');
  }
  function durText(a, secs) {
    secs = Math.max(0, Math.round(secs || 0));
    var h = Math.floor(secs / 3600), m = Math.floor(secs % 3600 / 60), sec = secs % 60;
    return h ? a.t('rp.hMin', h, m) : m ? a.t('rp.minSec', m, sec) : a.t('rp.sec', sec);
  }
  /* the one line under the title: how long, how many ships went down, the ISK and the loot */
  function summary(a, r, o) {
    return a.t('rp.sum', durText(a, o.secs), a.num(r.ships), a.isk(r.isk)) + ' · ' + a.t('rp.sumDrop', a.isk(r.drop || 0));
  }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function ratioText(r) { return r.ratio ? (Math.round(r.ratio * 10) / 10).toFixed(1) : '–'; }
  function verdict(a, r) {
    if (!r.isk) return a.t('rp.v.none');
    if (r.win < 0) return a.t('rp.v.even', ratioText(r));
    return a.t(r.big ? 'rp.v.big' : 'rp.v.win', shortName(a, r, r.win), ratioText(r));
  }
  /* one subtitle per scene, also read out by the briefing */
  function lines(a, r, o) {
    var top = r.top;
    return {
      title: a.t('rp.n.title', o.where, durText(a, o.secs), r.ships),
      isk: a.t('rp.n.isk', shortName(a, r, 0), a.isk(r.sides[0].isk), shortName(a, r, 1), a.isk(r.sides[1].isk)),
      dmg: (function () { var b = topDealer(r); return b ? a.t('rp.n.dmg', who(a, b.x), b.x.ship ? a.ship(b.x.ship) : '?', a.num(b.x.dmg), b.x.kills) : ''; })(),
      top: top ? a.t('rp.n.top', a.name(top.v.c) || a.group(top.v), a.ship(top.v.ship), a.isk(top.isk)) : '',
      hold: o.hold && o.hold.length ? a.t('rp.n.hold', mmss(o.hold[0].t), o.hold[0].from, o.hold[0].to, o.hold[0].fx) : '',
      verdict: verdict(a, r)
    };
  }
  function say(text) { return text ? '<p class="rp-say">' + text + '</p>' : ''; }
  function head(a, r, o) {
    return '<div class="rp-title"><span class="rp-kicker">' + a.esc(a.t('rp.kicker')) + '</span>' +
      '<b class="rp-where">' + a.esc(o.where) + '</b><span class="rp-when">' + a.esc(a.when(o.start) + ' · ' + a.t('rp.fightFor', durText(a, o.secs))) + '</span>' +
      '<div class="pv-tiles rp-tiles">' +
      tile(a.t('rp.ships'), a.t('rp.shipsN', a.num(r.ships))) + tile(a.t('rp.isk'), a.isk(r.isk)) + tile(a.t('rp.drop'), a.isk(r.drop || 0)) +
      tile(a.t('rp.pilots'), a.num(r.sides[0].pilots) + ' : ' + a.num(r.sides[1].pilots)) + '</div></div>';
  }
  function tile(l, v) { return '<div class="pv-tile"><span class="pv-tile-l">' + l + '</span><b class="pv-tile-v">' + v + '</b></div>'; }
  function iskBar(a, r) {
    var w0 = r.isk ? Math.round(r.sides[0].isk / r.isk * 1000) / 10 : 50;
    var side = function (k) {
      var s = r.sides[k], g = s.groups[0];
      return '<div class="rp-side s' + k + '">' + (g ? logo(g, 64) : '') + '<span class="rp-team">' + a.esc(sideName(a, r, k)) + '</span>' +
        '<b class="rp-lost">' + a.esc(a.isk(s.isk)) + '</b><span class="note">' + a.esc(a.t('rp.lostShips', s.ships) + (s.pods ? ' · ' + a.t('rp.pods', s.pods) : '')) + '</span>' +
        (r.isk ? '<span class="note">' + a.esc(a.t('rp.eff', Math.round(r.sides[1 - k].isk / r.isk * 100))) + '</span>' : '') +
        (s.drop ? '<span class="note rp-drop">' + a.esc(a.t('rp.dropped', a.isk(s.drop))) + '</span>' : '') + '</div>';
    };
    return '<div class="rp-isk">' + side(0) + '<div class="rp-mid"><span class="rp-ratio">' + a.esc(ratioText(r)) + ' : 1</span>' +
      '<span class="rp-badge' + (r.win >= 0 ? ' s' + r.win : '') + '">' + a.esc(r.win >= 0 ? a.t(r.big ? 'rp.big' : 'rp.win', shortName(a, r, r.win)) : a.t('rp.even')) + '</span></div>' + side(1) +
      '<div class="rp-bar" role="img" aria-label="' + a.esc(a.t('rp.barTip')) + '"><span class="s0" style="width:' + w0 + '%"></span><span class="s1" style="width:' + (100 - w0) + '%"></span></div></div>';
  }
  var TILE_MAX = 30;   // per hull class and side
  /* hull classes, biggest first, each with a small size symbol (a wedge that grows, a hexagon for capitals) */
  /* hull classes, biggest first; the icon is the game's own bracket for that class (.ds-ic, from the D-scan page) */
  var HC = ['titan', 'supercarrier', 'carrier', 'dreadnought', 'forceauxiliary', 'freighter', 'battleship', 'battlecruiser', 'cruiser', 'destroyer', 'frigate',
    'industrialcommand', 'industrial', 'mining', 'capsule', 'other'];
  var HC_OF = { miningbarge: 'mining', miningfrigate: 'mining', rookie: 'other', shuttle: 'other' };
  var HC_BRK = { mining: 'miningbarge', other: '' };
  function hcIcon(h) { var b = h in HC_BRK ? HC_BRK[h] : h; return '<i class="ds-ic ' + (b ? 'b-' + b : 'ds-none') + '" aria-hidden="true"></i>'; }
  function hullOf(a, x) { var b = x.ship && a.brk ? a.brk(x.ship) : ''; b = HC_OF[b] || b; return HC.indexOf(b) >= 0 ? b : 'other'; }
  function grade(a, ship) {
    var key = a.gradeName && a.gradeName(ship);
    return key ? a.t('meta.' + key) : '';
  }
  function shipTile(a, x) {
    var sn = x.ship ? a.ship(x.ship) : x.shipName || '?';
    var label = grade(a, x.ship);
    var tip = sn + (label ? ' · ' + label : '') + (x.c ? ' · ' + a.name(x.c) : '') + (x.lost ? ' · ' + a.isk(x.isk) + (x.drop ? ' · ' + a.t('rp.dropped', a.isk(x.drop)) : '') + ' · ' + a.clock(x.t) : '') + (x.log ? ' · ' + a.t('rp.logOnly') : '');
    var body = x.ship ? img('types/' + (+x.ship) + '/icon', 64, 'rp-ico', '') + metaTag(a, x.ship, 40) : '<span class="rp-ico rp-noico">' + a.esc(sn.slice(0, 3)) + '</span>';
    body += x.lost ? '<i class="rp-x" aria-hidden="true"></i>' : '';
    return x.lost ? a.km(x.id, '<span class="rp-ship lost" data-t="' + x.t + '" title="' + a.esc(tip) + '">' + body + '</span>')
      : '<span class="rp-ship' + (x.log ? ' log' : '') + '" title="' + a.esc(tip) + '">' + body + '</span>';
  }
  function hullRows(a, side) {
    var by = {};
    side.tiles.forEach(function (x) { var h = hullOf(a, x); (by[h] = by[h] || []).push(x); });
    return HC.filter(function (h) { return by[h]; }).map(function (h) {
      var list = by[h], lost = list.filter(function (x) { return x.lost; }).length;
      return { hull: h, list: list, count: lost ? a.t('rp.hc.nLost', list.length, lost) : a.t('rp.hc.n', list.length) };
    });
  }
  function grid(a, r) {
    return '<div class="rp-grid rp-ship-grid">' + [0, 1].map(function (k) {
      var s = r.sides[k];
      var rows = hullRows(a, s).map(function (row) {
        var h = row.hull, l = row.list;
        return '<div class="rp-hc"><span class="rp-hc-l">' + hcIcon(h) + '<b>' + a.esc(a.t('rp.hc.' + h)) + '</b>' +
          '<span class="note">' + a.esc(row.count) + '</span></span>' +
          '<div class="rp-ships">' + l.slice(0, TILE_MAX).map(function (x) {
            var label = grade(a, x.ship);
            return '<span class="rp-tile">' + shipTile(a, x) + (label ? '<small>' + a.esc(label) + '</small>' : '') + '</span>';
          }).join('') +
          (l.length > TILE_MAX ? '<span class="rp-more">+' + (l.length - TILE_MAX) + '</span>' : '') + '</div></div>';
      }).join('');
      return '<div class="rp-col s' + k + '"><div class="rp-col-h">' + a.esc(sideName(a, r, k)) + ' <span class="note">' + a.esc(a.t('rp.gridN', s.pilots, s.ships)) + '</span></div>' + rows + '</div>';
    }).join('') + '</div>';
  }
  /* ships lost per minute: side 0 above the line, side 1 below */
  function minutes(a, r, W) {
    var n = Math.max(1, r.bins.length), H = 140, mid = 66, left = 30, right = 6, pw = W - left - right, bw = pw / n;
    var max = 1;
    r.bins.forEach(function (b) { max = Math.max(max, b[0], b[1]); });
    var hh = mid - 8, g = '', step = n <= 12 ? 1 : n <= 30 ? 5 : 10, lab = W < 420 ? 2 : 1;
    r.bins.forEach(function (b, i) {
      var x = left + i * bw + Math.min(2, bw * 0.15), w = Math.max(1, bw - Math.min(4, bw * 0.3));
      var tip = a.clock(r.t0 + i * 60000) + ' · ' + shortName(a, r, 0) + ' ' + b[0] + ' · ' + shortName(a, r, 1) + ' ' + b[1];
      if (b[0]) g += '<rect class="rp-m s0" data-m="' + i + '" x="' + x.toFixed(1) + '" y="' + (mid - 1 - b[0] / max * hh).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + (b[0] / max * hh).toFixed(1) + '" rx="2"><title>' + a.esc(tip) + '</title></rect>';
      if (b[1]) g += '<rect class="rp-m s1" data-m="' + i + '" x="' + x.toFixed(1) + '" y="' + (mid + 1) + '" width="' + w.toFixed(1) + '" height="' + (b[1] / max * hh).toFixed(1) + '" rx="2"><title>' + a.esc(tip) + '</title></rect>';
      if (i % (step * lab) === 0) g += '<text class="pv-ax" x="' + (left + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 2) + '" text-anchor="middle">' + a.esc(a.t('rp.minN', i + 1)) + '</text>';
    });
    g += '<line class="pv-base" x1="' + left + '" x2="' + (W - right) + '" y1="' + mid + '" y2="' + mid + '"/>' +
      '<text class="pv-ax" x="' + (left - 4) + '" y="' + (mid - hh + 8) + '" text-anchor="end">' + max + '</text>' +
      '<text class="pv-ax" x="' + (left - 4) + '" y="' + (mid + hh) + '" text-anchor="end">' + max + '</text>' +
      '<line class="rp-cursor" x1="0" x2="0" y1="4" y2="' + (H - 16) + '" hidden/>';
    return '<div class="rp-min"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + a.esc(a.t('rp.minTip')) + '" data-n="' + n + '" data-l="' + left + '" data-w="' + pw + '">' + g + '</svg>' +
      '<div class="rp-min-key note"><span><i class="s0"></i>' + a.esc(shortName(a, r, 0)) + '</span><span><i class="s1"></i>' + a.esc(shortName(a, r, 1)) + '</span></div></div>';
  }
  function topCard(a, r) {
    var k = r.top;
    if (!k) return '';
    var fb = k.a.filter(function (x) { return x.fb; })[0];
    return '<div class="rp-top s' + k.s + '">' + (k.v.c ? img('characters/' + (+k.v.c) + '/portrait', 128, 'rp-face') : '') +
      (metaTag(a, k.v.ship, 120) ? '<span class="mt-w rp-render-w">' + img('types/' + (+k.v.ship) + '/render', 256, 'rp-render') + metaTag(a, k.v.ship, 120) + '</span>' : img('types/' + (+k.v.ship) + '/render', 256, 'rp-render')) +
      '<div class="rp-top-txt"><span class="rp-kicker">' + a.esc(a.t('rp.top')) + '</span><b class="rp-top-isk">' + a.esc(a.isk(k.isk)) + '</b>' +
      '<span class="rp-top-ship">' + a.esc(a.ship(k.v.ship)) + '</span>' +
      (k.drop ? '<span class="note">' + a.esc(a.t('rp.dropped', a.isk(k.drop))) + '</span>' : '') +
      '<span>' + a.esc(a.name(k.v.c) || '') + (k.v.al || k.v.co ? ' <span class="note">' + a.esc(a.group(k.v)) + '</span>' : '') + '</span>' +
      (fb && fb.c ? '<span class="note">' + a.esc(a.t('rp.fb', a.name(fb.c), a.ship(fb.ship))) + '</span>' : '') +
      '<span>' + a.km(k.id, a.esc(a.t('rp.open'))) + '</span></div></div>';
  }
  /* who did the damage, from each killmail's attacker list: per side the pilots who dealt the most, and for the
     priciest losses the few who did most of each. Damage on ships that lived is on no killmail. */
  var DEAL_ROWS = 8, KILL_ROWS = 10;
  function pct(v) { return v >= 0.995 ? '100' : v >= 0.095 ? String(Math.round(v * 100)) : (Math.round(v * 1000) / 10).toFixed(1); }
  function who(a, x) { return x.c ? a.name(x.c) || '?' : a.ship(x.ship); }
  function damage(a, r) {
    if (!r.hasDmg) return '';
    var cols = [0, 1].map(function (k) {
      var l = r.dealers[k], max = (l[0] && l[0].dmg) || 1;
      var h = '<div class="rp-col s' + k + '"><div class="rp-col-h">' + a.esc(sideName(a, r, k)) +
        (r.dealt[k] ? ' <span class="note">' + a.esc(a.t('rp.dmg.total', a.num(r.dealt[k]))) + '</span>' : '') + '</div>';
      if (!l.length || !r.dealt[k]) return h + '<p class="note">' + a.esc(a.t('rp.dmg.none')) + '</p></div>';
      return h + '<ol class="rp-dl">' + l.slice(0, DEAL_ROWS).filter(function (x) { return x.dmg; }).map(function (x) {
        var g = x.al || x.co ? ' <span class="note">' + a.esc(a.group(x)) + '</span>' : '';
        var line = a.t('rp.dmg.line', x.kills) + (x.fb ? ' · ' + a.t('rp.dmg.fb', x.fb) : '');
        return '<li>' + img('characters/' + (+x.c) + '/portrait', 64, 'rp-dl-face') +
          '<span class="rp-dl-ico">' + (x.ship ? '<span title="' + a.esc(a.ship(x.ship)) + '">' + shipIco(a, x.ship, 32, 'rp-dl-i') + '</span>' : '') +
          (x.w ? '<span title="' + a.esc(a.ship(x.w)) + '">' + img('types/' + (+x.w) + '/icon', 32, 'rp-dl-i', '') + '</span>' : '') + '</span>' +
          '<span class="rp-dl-txt"><b>' + a.esc(who(a, x)) + '</b>' + g + '<span class="note">' + a.esc((x.ship ? a.ship(x.ship) + ' · ' : '') + line) + '</span></span>' +
          '<span class="rp-dl-n"><b>' + a.esc(a.num(x.dmg)) + '</b><span class="note">' + pct(x.share) + '%</span></span>' +
          '<i class="rp-dl-bar" style="width:' + (x.dmg / max * 100).toFixed(1) + '%"></i></li>';
      }).join('') + '</ol>' + more(a, l.length - DEAL_ROWS) + '</div>';
    }).join('');
    var losses = r.kms.filter(function (k) { return !isPod(k.v.ship) && k.a.some(function (x) { return x.d; }); })
      .sort(function (x, y) { return y.isk - x.isk || x.t - y.t; });
    var kl = losses.slice(0, KILL_ROWS).map(function (k) {
      var tot = k.v.dt || k.a.reduce(function (n, x) { return n + (x.d || 0); }, 0) || 1;
      var at = k.a.filter(function (x) { return x.d; }).sort(function (x, y) { return y.d - x.d; });
      return '<li class="s' + k.s + '">' + a.km(k.id, shipIco(a, k.v.ship, 64, 'rp-kl-i')) +
        '<span class="rp-kl-v"><b>' + a.esc(a.ship(k.v.ship)) + '</b><span class="note">' + a.esc((k.v.c ? a.name(k.v.c) + ' · ' : '') + a.isk(k.isk) + ' · ' + a.clock(k.t)) + '</span>' +
        (k.drop ? '<span class="note rp-drop">' + a.esc(a.t('rp.dropped', a.isk(k.drop))) + '</span>' : '') + '</span>' +
        '<span class="rp-kl-a">' + at.slice(0, 3).map(function (x) {
          return '<span class="rp-lg-chip" title="' + a.esc(a.ship(x.ship) + (x.w && x.w !== x.ship ? ' · ' + a.ship(x.w) : '') + ' · ' + a.num(x.d)) + '"><b>' + a.esc(who(a, x)) + '</b> ' + pct(x.d / tot) + '%</span>';
        }).join('') + '<span class="note">' + a.esc(a.t('rp.dmg.inv', k.a.length)) + '</span></span></li>';
    }).join('');
    return '<h3 class="pv-h">' + a.esc(a.t('rp.dmg.h')) + '</h3><p class="note">' + a.esc(a.t('rp.dmg.note')) + '</p>' +
      '<div class="rp-grid rp-dmg-grid">' + cols + '</div>' +
      (kl ? '<h4 class="rp-lg-h">' + a.esc(a.t('rp.dmg.byKill')) + '</h4><ul class="rp-kl">' + kl + '</ul>' + more(a, losses.length - KILL_ROWS) : '');
  }
  function topDealer(r) {
    var best = null;
    (r.dealers || []).forEach(function (l, k) { if (l[0] && l[0].dmg && (!best || l[0].dmg > best.x.dmg)) best = { x: l[0], s: k }; });
    return best;
  }
  /* who held whom first, from the game logs: o.hold [{t: secs from the fight's start, from, to, fx: label}] */
  function hold(a, o) {
    if (!o.hold || !o.hold.length) return '';
    return '<div class="rp-hold"><span class="rp-kicker">' + a.esc(a.t('rp.hold')) + ' <span class="note">' + a.esc(a.t('rp.holdNote')) + '</span></span><ol>' +
      o.hold.slice(0, 4).map(function (h) {
        return '<li><span class="num">' + mmss(h.t) + '</span> <b>' + a.esc(h.from) + '</b> → <b>' + a.esc(h.to) + '</b> <span class="note">' + a.esc(h.fx) + '</span></li>';
      }).join('') + '</ol></div>';
  }
  function scenes(a, r, o) {
    var n = lines(a, r, o);
    return [
      { key: 'title', html: head(a, r, o), say: n.title },
      { key: 'isk', html: iskBar(a, r), say: n.isk },
      { key: 'grid', html: grid(a, r) + minutes(a, r, o.w || 640), say: '' },
      { key: 'dmg', html: damage(a, r), say: n.dmg },
      { key: 'hold', html: hold(a, o), say: n.hold },
      { key: 'top', html: topCard(a, r), say: n.top },
      { key: 'verdict', html: '<div class="rp-verdict' + (r.win >= 0 ? ' s' + r.win : '') + '"><span class="rp-kicker">' + a.esc(a.t('rp.verdict')) + '</span><b>' + a.esc(n.verdict) + '</b></div>', say: '' }
    ].filter(function (s) { return s.html; });
  }
  // ---------- what the uploaded game logs add: ewar and neuts, who fired what, when each ship came and went ----------
  var LOG_ROWS = 24;
  var LOG_FX = ['scram', 'point', 'jam', 'neut', 'nos'];
  function sideCls(r, s) { return r.us < 0 || !s ? '' : ' s' + (s === 'us' ? r.us : 1 - r.us); }
  function pname(a, r, name, tick, ship, s) {
    return '<span class="rp-lg-n' + sideCls(r, s) + '">' + a.esc(name) + '</span>' + (tick ? ' <span class="note">[' + a.esc(tick) + ']</span>' : '') +
      (ship ? ' <span class="note">' + a.esc(ship) + '</span>' : '');
  }
  function rel(t, t0) { var s = Math.round((t - t0) / 1000); return (s < 0 ? '−' : '+') + mmss(Math.abs(s)); }
  function more(a, n) { return n > 0 ? '<p class="note">' + a.esc(a.t('rp.log.more', n)) + '</p>' : ''; }
  function logEwar(a, r, d) {
    if (!d.ewar.length) return '<p class="note">' + a.esc(a.t('rp.log.ewarNone')) + '</p>';
    var rows = d.ewar.slice(0, LOG_ROWS).map(function (x) {
      var fx = LOG_FX.indexOf(x.fx) >= 0 ? x.fx : 'jam';
      return '<tr><td><span class="pvp-tag fx-' + fx + '">' + a.esc(a.t('pvp.fx.' + fx)) + '</span></td>' +
        '<td>' + pname(a, r, x.from, x.fromTick, '', x.fromSide) + '</td><td>' + pname(a, r, x.to, x.toTick, '', x.toSide) + '</td>' +
        '<td class="num">' + (x.gj ? a.esc(a.num(x.gj)) + ' GJ' : a.esc(a.t('rp.log.count', x.n))) + '</td>' +
        '<td class="num rp-lg-t">' + rel(x.first, d.start) + (x.last - x.first >= 1000 ? '~' + rel(x.last, d.start) : '') + '</td></tr>';
    }).join('');
    return '<table class="pv-tab rp-lg-tab"><thead><tr><th>' + a.esc(a.t('rp.log.kind')) + '</th><th>' + a.esc(a.t('rp.log.from')) + '</th><th>' +
      a.esc(a.t('rp.log.to')) + '</th><th class="num">' + a.esc(a.t('rp.log.amount')) + '</th><th class="num">' + a.esc(a.t('rp.log.when')) + '</th></tr></thead><tbody>' +
      rows + '</tbody></table>' + more(a, d.ewar.length - LOG_ROWS);
  }
  function logGuns(a, r, d) {
    if (!d.guns.length) return '';
    return '<ul class="rp-lg-guns">' + d.guns.slice(0, LOG_ROWS).map(function (g) {
      return '<li><div class="rp-lg-who">' + pname(a, r, g.name, g.tick, g.ship, g.side) + '</div><div class="rp-lg-w">' + g.w.slice(0, 4).map(function (w) {
        var shots = w.hits + w.miss;
        return '<span class="rp-lg-chip"><b>' + a.esc(w.name) + '</b> ' + a.esc(a.num(w.dmg)) +
          (shots ? ' <span class="note">' + a.esc(a.t('rp.log.hits', w.hits, shots)) + '</span>' : '') + '</span>';
      }).join('') + (g.w.length > 4 ? '<span class="note">+' + (g.w.length - 4) + '</span>' : '') + '</div></li>';
    }).join('') + '</ul>' + more(a, d.guns.length - LOG_ROWS) + '<p class="note">' + a.esc(a.t('rp.log.gunsNote')) + '</p>';
  }
  function logTimes(a, r, d, died) {
    if (!d.times.length) return '';
    var list = d.times.slice(0, LOG_ROWS), lo = d.start, hi = d.end;
    list.forEach(function (x) {
      var dt = died[x.name.toLowerCase()];
      if (x.arrive) lo = Math.min(lo, x.arrive.t);
      if (x.leave) hi = Math.max(hi, x.leave.t);
      if (dt) hi = Math.max(hi, dt);
    });
    var span = Math.max(1000, hi - lo), pct = function (t) { return Math.max(0, Math.min(100, (t - lo) / span * 100)).toFixed(2) + '%'; };
    return '<ul class="rp-lg-times">' + list.map(function (x) {
      var dt = died[x.name.toLowerCase()], a0 = x.arrive ? x.arrive.t : x.first, b0 = dt || (x.leave ? x.leave.t : x.last);
      var how = [];
      if (x.arrive) how.push(a.t(x.arrive.how === 'undock' ? 'rp.log.undock' : 'rp.log.jumpIn') + ' ' + rel(x.arrive.t, d.start));
      else how.push(a.t('rp.log.first') + ' ' + rel(x.first, d.start) + (x.logged ? '' : ' ' + a.t('rp.log.est')));
      if (dt) how.push(a.t('rp.log.died') + ' ' + rel(dt, d.start));
      else if (x.leave) how.push(a.t('rp.log.jumpOut') + ' ' + rel(x.leave.t, d.start));
      else how.push(a.t('rp.log.last') + ' ' + rel(x.last, d.start) + (x.logged ? '' : ' ' + a.t('rp.log.est')));
      var bar = '<span class="rp-lg-bar' + (x.arrive || x.logged ? '' : ' est') + sideCls(r, x.side) + '" style="left:' + pct(a0) + ';width:calc(' + pct(b0) + ' - ' + pct(a0) + ' + 3px)"></span>' +
        (x.arrive ? '<i class="rp-lg-in" style="left:' + pct(x.arrive.t) + '" title="' + a.esc(a.t(x.arrive.how === 'undock' ? 'rp.log.undock' : 'rp.log.jumpIn')) + '"></i>' : '') +
        (dt ? '<i class="rp-lg-x" style="left:' + pct(dt) + '" title="' + a.esc(a.t('rp.log.died')) + '"></i>' : '');
      return '<li><div class="rp-lg-who">' + pname(a, r, x.name, x.tick, x.ship, x.side) + '</div><div class="rp-lg-track">' +
        '<i class="rp-lg-fight" style="left:' + pct(d.start) + ';width:calc(' + pct(d.end) + ' - ' + pct(d.start) + ')"></i>' + bar + '</div>' +
        '<div class="note rp-lg-how">' + a.esc(how.join(' · ')) + '</div></li>';
    }).join('') + '</ul>' + more(a, d.times.length - LOG_ROWS) + '<p class="note">' + a.esc(a.t('rp.log.timesNote')) + '</p>';
  }
  /* o.log: {d: WCPvp.detail(fights), died: {lower-case name: killmail time}} */
  function logDetail(a, r, o) {
    var L = o && o.log, d = L && L.d;
    if (!d || !(d.ewar.length || d.guns.length || d.times.length)) {
      // built from killmails alone: say plainly what only the game logs could add
      return o && o.noLog ? '<div class="rp-scene rp-log rp-nolog"><h3 class="pv-h">' + a.esc(a.t('rp.log.h')) + '</h3><p class="note">' + a.esc(a.t('rp.noLog')) + '</p></div>' : '';
    }
    var h3 = function (k) { return '<h4 class="rp-lg-h">' + a.esc(a.t(k)) + '</h4>'; };
    return '<div class="rp-scene rp-log"><h3 class="pv-h">' + a.esc(a.t('rp.log.h')) + '</h3><p class="note">' + a.esc(a.t('rp.log.note')) + '</p>' +
      h3('rp.log.ewar') + logEwar(a, r, d) + h3('rp.log.guns') + logGuns(a, r, d) + h3('rp.log.timesH') + logTimes(a, r, d, L.died || {}) + '</div>';
  }

  /* why the report is empty, with what was searched: o.got {listed, failed, near}, o.win {from, to} */
  function empty(a, o) {
    var g = o.got || {}, w = o.win, eve = a.eve || a.clock;
    if (o.capped) return a.t('rp.tooMany');
    if (!w) return a.t('rp.noKills');
    var a1 = eve(w.from), a2 = eve(w.to);
    var span = a1 + ' ~ ' + (a1.slice(0, -5) === a2.slice(0, -5) ? a2.slice(-5) : a2);   // "EVE 10/18 06:33 ~ 06:54"
    if (!g.listed) return a.t('rp.noList', span);
    return a.t('rp.noMatch', g.listed, span) + (g.near ? ' ' + a.t('rp.near', eve(g.near)) : '');
  }
  /* share: copy the picture, save it (not in the desktop app, which saves no files), copy the link. o.share: {save} */
  function shareMenu(a, o) {
    if (!o.share) return '';
    var k = a.esc(o.key || ''), b = function (what, label) { return '<button type="button" class="rp-btn" data-rp-share="' + what + '" data-rp-key="' + k + '">' + a.esc(a.t(label)) + '</button>'; };
    return '<details class="rp-share"><summary class="rp-btn">' + a.esc(a.t('rp.share')) + '</summary><div class="rp-share-menu">' +
      b('img', 'rp.shareImg') + (o.share.save ? b('save', 'rp.shareSave') : '') + b('link', 'rp.shareLink') + b('card', 'card.open') +
      '<p class="note rp-share-msg" aria-live="polite">' + a.esc(a.t('rp.shareNote')) + '</p></div></details>';
  }
  /* the report as one page under the fight; o: {where, start, secs, w, related (url), capped, key, got, win, share} */
  function report(a, r, o) {
    if (!r.kms.length) return '<div class="rp rp-empty"><p class="note">' + a.esc(empty(a, o)) + '</p>' + (o.related ? '<p class="note">' + o.related + '</p>' : '') + '</div>';
    return '<section class="rp" aria-label="' + a.esc(a.t('rp.title')) + '">' +
      '<div class="rp-bar-top"><h3 class="pv-h">' + a.esc(a.t('rp.title')) + '</h3><div class="rp-acts">' + shareMenu(a, o) +
      '<button type="button" class="rp-btn rp-play-btn" data-rp-play="' + a.esc(o.key || '') + '">' + a.esc(a.t('rp.play')) + '</button>' +
      (o.r3 ? '<button type="button" class="rp-btn rp-3d-btn" data-rp-3d="' + a.esc(o.key || '') + '"' + (o.r3.busy ? ' disabled' : '') + '>' + a.esc(a.t(o.r3.busy ? 'r3.loading' : 'r3.open')) + '</button>' : '') +
      '</div></div>' + (o.r3 && o.r3.err ? '<p class="note rp-3d-err">' + a.esc(o.r3.err) + '</p>' : '') +
      scenes(a, r, o).map(function (s) { return '<div class="rp-scene rp-s-' + s.key + '">' + s.html + say(a.esc(s.say)) + '</div>'; }).join('') + logDetail(a, r, o) +
      '<p class="note rp-src">' + a.esc(a.t('rp.src', r.kms.length)) + (o.capped ? ' ' + a.esc(a.t('rp.capped')) : '') + (o.got && o.got.failed ? ' ' + a.esc(a.t('rp.unread', o.got.failed)) : '') + (o.related ? ' · ' + o.related : '') + '</p></section>';
  }

  // ---------- sharing: a link anyone can open, and the report as one picture ----------
  /* The link carries the system, the fight's time (seconds, UTC) and up to 3 of our pilots who are on the
     killmails, so the opener's report is built from zKillboard the same way and the sides come out the same.
     Nothing from the game logs travels: killmails are public, the log lines are not.
     '#rp=<system id>-<start>-<end>' [+ '&u=<id>.<id>'] */
  var SHARE_MAX = 6 * 3600;   // a fight longer than this is not one fight
  function shareIds(r, ids) {
    var on = {};
    (r.kms || []).forEach(function (k) { if (k.v.c) on[k.v.c] = 1; k.a.forEach(function (x) { if (x.c) on[x.c] = 1; }); });
    return (ids || []).filter(function (c, i, l) { return on[c] && l.indexOf(c) === i; }).slice(0, 3);
  }
  function shareHash(o) {
    var a = Math.floor(o.start / 1000), b = Math.max(a, Math.ceil(o.end / 1000));
    return '#rp=' + (+o.sys) + '-' + a + '-' + b + (o.us && o.us.length ? '&u=' + o.us.map(Number).join('.') : '');
  }
  /* '#rp=...' -> {sys, start, end (ms), us: [ids]}, or null when it isn't a fight link that makes sense */
  function readShare(hash, now) {
    var parts = String(hash || '').split('&'), m = /^#rp=(\d{8})-(\d{10})-(\d{10})$/.exec(parts[0]);
    if (!m) return null;
    var sys = +m[1], a = +m[2], b = +m[3];
    if (sys < 30000000 || sys >= 33000000 || b < a || b - a > SHARE_MAX || a < 1167609600 || a * 1000 > (now || Date.now()) + 86400000) return null;
    var us = [];
    parts.slice(1).forEach(function (p) {
      var kv = /^u=(.{1,80})$/.exec(p);
      if (kv) us = kv[1].split('.').filter(function (x) { return /^\d{1,12}$/.test(x); }).map(Number).slice(0, 3);
    });
    return { sys: sys, start: a * 1000, end: b * 1000, us: us };
  }
  /* one line to go with the link in a chat: where, when, what each side lost */
  function shareText(a, r, o) {
    return a.t('rp.shareText', o.where, a.when(o.start), shortName(a, r, 0), a.isk(r.sides[0].isk), shortName(a, r, 1), a.isk(r.sides[1].isk));
  }

  /* the report as a 1200x675 picture (fits a Discord or forum post): title, what each side lost, the ISK bar,
     the ships, the verdict and the priciest loss. Icons come from EVE's image server; when the browser can't
     use them in a picture (no CORS, offline) the picture is drawn without them. -> Promise of a canvas */
  var CARD = { w: 1200, h: 675, pad: 48, bg: '#101112', bg2: '#17181a', line: '#2c2d30', text: '#e4e2de', muted: '#a09d97',
    s0: '#6ea8dc', s1: '#e0675c', s1t: '#e47b70' };
  // Shared by exported reports and the replay. Keep the browser's normal HTTP cache.
  function loadImage(path, ImageCtor, signal) {
    return new Promise(function (ok) {
      if (signal && signal.aborted) return ok(null);
      var im = new (ImageCtor || root.Image)(), timer = setTimeout(cancel, 6000);
      function finish(value) {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', cancel);
        im.onload = im.onerror = null;
        ok(value);
      }
      function cancel() { finish(null); im.removeAttribute('src'); }
      im.crossOrigin = 'anonymous';
      im.decoding = 'async';
      im.onload = function () { finish(im); };
      im.onerror = function () { finish(null); };
      if (signal) signal.addEventListener('abort', cancel);
      im.src = IMG + path;
    });
  }
  function picture(doc, a, r, o) {
    var font = o.font || 'system-ui, sans-serif';
    // Each class gets its own heading. Group identical hulls separately by loss
    // status and bound the number of icon requests and the exported canvas height.
    var want = {}, height = CARD.h;
    var cols = r.sides.map(function (side) {
      var y = 365, rows = hullRows(a, side), budget = 48;
      rows.forEach(function (row, index) {
        var types = new Map();
        row.list.forEach(function (item) {
          var id = (item.ship || item.shipName || '?') + '/' + !!item.lost;
          if (!types.has(id)) types.set(id, { item: item, n: 0 });
          types.get(id).n++;
        });
        row.y = y;
        row.icons = Array.from(types.values()).slice(0, budget - (rows.length - index - 1) * 2);
        budget -= row.icons.length;
        row.more = row.list.length;
        row.icons.forEach(function (icon) {
          row.more -= icon.n;
          if (icon.item.ship) want['types/' + (+icon.item.ship) + '/icon?size=64'] = 1;
        });
        y += 43 + Math.ceil(row.icons.length / 2) * 56;
      });
      height = Math.max(height, y + 135);
      return rows;
    });
    [0, 1].forEach(function (k) { var g = r.sides[k].groups[0]; if (g && (g.al || g.co)) want[logoPath(g)] = 1; });
    var keys = Object.keys(want);
    return Promise.all(keys.map(function (key) { return loadImage(key, o.Image); })).then(function (ims) {
      var got = {};
      keys.forEach(function (k, i) { got[k] = ims[i]; });
      var c = draw(got);
      try { c.getContext('2d').getImageData(0, 0, 1, 1); return c; } catch (e) { return draw({}); }   // icons tainted the canvas
    });
    function draw(got) {
      var c = doc.createElement('canvas'), x = c.getContext('2d'), W = CARD.w, H = height, P = CARD.pad;
      c.width = W; c.height = H;
      function txt(s, X, Y, size, color, opt) {
        opt = opt || {};
        x.font = (opt.bold ? '700 ' : '400 ') + size + 'px ' + font;
        x.fillStyle = color; x.textAlign = opt.align || 'left'; x.textBaseline = 'alphabetic';
        x.fillText(fit(String(s), opt.max || W), X, Y);
      }
      function fit(s, max) {
        if (x.measureText(s).width <= max) return s;
        while (s.length > 1 && x.measureText(s + '…').width > max) s = s.slice(0, -1);
        return s + '…';
      }
      function box(X, Y, w, h, rad, color) {
        x.fillStyle = color; x.beginPath();
        if (x.roundRect) x.roundRect(X, Y, w, h, rad); else x.rect(X, Y, w, h);
        x.fill();
      }
      x.fillStyle = CARD.bg; x.fillRect(0, 0, W, H);
      // title
      txt("Cat's Eye · " + a.t('rp.kicker'), P, 58, 18, CARD.muted);
      txt(o.where, P, 108, 46, CARD.text, { bold: true, max: 640 });
      txt(a.when(o.start), W - P, 58, 18, CARD.muted, { align: 'right', max: 460 });
      txt(summary(a, r, o), W - P, 104, 20, CARD.text, { align: 'right', max: 520 });
      box(P, 134, W - 2 * P, 1, 0, CARD.line);
      // what each side lost, the ratio between them
      [0, 1].forEach(function (k) {
        var s = r.sides[k], g = s.groups[0], right = k === 1, lg = g && got[logoPath(g)], X = right ? W - P : P, tx = X + (lg ? (right ? -84 : 84) : 0);
        if (lg) x.drawImage(lg, right ? W - P - 72 : P, 160, 72, 72);
        var al = right ? 'right' : 'left';
        txt(sideName(a, r, k), tx, 186, 24, k ? CARD.s1t : CARD.s0, { bold: true, align: al, max: 380 });
        txt(a.isk(s.isk), tx, 230, 38, CARD.text, { bold: true, align: al, max: 380 });
        txt(a.t('rp.lostShips', s.ships) + (s.pods ? ' · ' + a.t('rp.pods', s.pods) : '') + (s.drop ? ' · ' + a.t('rp.dropped', a.isk(s.drop)) : ''), tx, 262, 18, CARD.muted, { align: al, max: 380 });
      });
      txt(ratioText(r) + ' : 1', W / 2, 200, 32, CARD.text, { bold: true, align: 'center', max: 220 });
      txt(r.win >= 0 ? a.t(r.big ? 'rp.big' : 'rp.win', shortName(a, r, r.win)) : a.t('rp.even'), W / 2, 236, 18,
        r.win === 0 ? CARD.s0 : r.win === 1 ? CARD.s1t : CARD.muted, { bold: true, align: 'center', max: 240 });
      var bw = W - 2 * P, w0 = r.isk ? Math.round(r.sides[0].isk / r.isk * bw) : bw / 2;
      box(P, 290, bw, 14, 4, CARD.line);
      if (w0 > 0) box(P, 290, Math.max(4, w0 - (w0 < bw ? 1 : 0)), 14, 4, CARD.s0);
      if (w0 < bw) box(P + w0 + 1, 290, Math.max(4, bw - w0 - 1), 14, 4, CARD.s1);
      var colW = (W - 2 * P - 40) / 2, S = 46;
      cols.forEach(function (rows, k) {
        var s = r.sides[k], X0 = P + k * (colW + 40), accent = k ? CARD.s1t : CARD.s0;
        txt(sideName(a, r, k) + '  ' + a.t('rp.gridN', s.pilots, s.ships), X0, 348, 17, accent, { bold: true, max: colW });
        rows.forEach(function (row) {
          box(X0, row.y, colW, 1, 0, CARD.line);
          txt(a.t('rp.hc.' + row.hull), X0, row.y + 23, 17, CARD.text, { bold: true, max: 240 });
          txt(row.count + (row.more ? '  (+' + row.more + ')' : ''), X0 + colW, row.y + 23, 15, CARD.muted, { align:'right', max: colW - 250 });
          row.icons.forEach(function (icon, i) {
            var t = icon.item, X = X0 + (i % 2) * colW / 2, Y = row.y + 34 + Math.floor(i / 2) * 56;
            var im = got['types/' + (+t.ship) + '/icon?size=64'];
            var name = t.ship ? a.ship(t.ship) : t.shipName || '?';
            box(X, Y, S, S, 4, CARD.bg2);
            if (im) x.drawImage(im, X, Y, S, S);
            else txt(name.slice(0, 3), X + S/2, Y + 29, 14, CARD.muted, {align:'center',max:S-4});
            if (a.metaOf && a.metaOf(t.ship) === 4) {
              // navy and faction: the game's green corner with the white ring, as .mt-navy in map.css
              x.fillStyle = '#13500e';
              x.beginPath(); x.moveTo(X, Y); x.lineTo(X + 16, Y); x.lineTo(X, Y + 16); x.closePath(); x.fill();
              x.strokeStyle = '#fff'; x.lineWidth = 1.3;
              x.beginPath(); x.arc(X + 4.5, Y + 4.5, 2, 0, Math.PI * 2); x.stroke();
            }
            if (t.lost) {
              x.strokeStyle = CARD.s1; x.lineWidth = 2;
              x.strokeRect(X - 1, Y - 1, S + 2, S + 2);
              box(X + S - 16, Y + S - 16, 16, 16, 3, '#b72b31');
              txt('×', X + S - 8, Y + S - 2, 16, '#fff', {bold:true,align:'center'});
            }
            var sub = [grade(a, t.ship), icon.n > 1 ? '× ' + icon.n : ''].filter(Boolean).join(' · ');
            txt(name, X + S + 10, Y + (sub ? 19 : 29), 16, CARD.text, {bold:true,max:colW/2 - S - 18});
            if (sub) txt(sub, X + S + 10, Y + 39, 14, CARD.muted, {max:colW/2 - S - 18});
          });
        });
      });
      // verdict, priciest loss, where it came from
      box(P, H - 123, W - 2 * P, 1, 0, CARD.line);
      txt(verdict(a, r), P, H - 83, 22, r.win === 0 ? CARD.s0 : r.win === 1 ? CARD.s1t : CARD.text, { bold: true, max: W - 2 * P });
      var top = r.top;
      if (top) txt(a.t('rp.top') + ' · ' + a.ship(top.v.ship) + (top.v.c && a.name(top.v.c) ? ' · ' + a.name(top.v.c) : '') + ' · ' + a.isk(top.isk), P, H - 45, 18, CARD.muted, { max: 760 });
      txt(o.site || '', W - P, H - 45, 16, CARD.muted, { align: 'right', max: 320 });
      txt(a.t('rp.src', r.kms.length), W - P, H - 21, 14, CARD.muted, { align: 'right', max: 320 });
      return c;
    }
  }
  function logoPath(g) { return (g.al ? 'alliances/' + (+g.al) : 'corporations/' + (+g.co)) + '/logo?size=64'; }

  // ---------- briefing: the scenes one after another with their subtitles ----------
  var SCENE_MS = 6500;
  function play(doc, a, r, o) {
    var list = scenes(a, r, o), at = 0, timer = 0, raf = 0, anim = null, paused = false, still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var back = doc.activeElement;
    var box = doc.createElement('div');
    box.className = 'rp-play';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', a.t('rp.title'));
    box.innerHTML = '<div class="rp-stage" aria-live="polite"></div><p class="rp-sub"></p>' +
      '<div class="rp-ctl"><button type="button" class="rp-btn" data-k="prev" aria-label="' + a.esc(a.t('rp.prev')) + '">‹</button>' +
      '<button type="button" class="rp-btn" data-k="pause">' + a.esc(a.t('rp.pause')) + '</button>' +
      '<button type="button" class="rp-btn" data-k="next" aria-label="' + a.esc(a.t('rp.next')) + '">›</button>' +
      '<span class="rp-dots">' + list.map(function (_, i) { return '<i data-i="' + i + '"></i>'; }).join('') + '</span>' +
      '<button type="button" class="rp-btn" data-k="close">' + a.esc(a.t('rp.close')) + '</button></div>';
    doc.body.appendChild(box);
    var stage = box.querySelector('.rp-stage'), sub = box.querySelector('.rp-sub'), pauseBtn = box.querySelector('[data-k="pause"]');
    function stop() { clearTimeout(timer); if (raf) root.cancelAnimationFrame(raf); raf = 0; anim = null; }
    // the ship grid: losses go red in time order while a cursor crosses the minute chart
    function boom(len) {
      var ships = [].slice.call(stage.querySelectorAll('.rp-ship.lost')), svg = stage.querySelector('.rp-min svg');
      var cur = svg && svg.querySelector('.rp-cursor'), bars = svg ? [].slice.call(svg.querySelectorAll('.rp-m')) : [];
      var t0 = r.kms[0].t, t1 = r.kms[r.kms.length - 1].t + 1, last = 0;
      anim = { len: len, gone: 0 };
      ships.forEach(function (s) { s.classList.add('alive'); });
      bars.forEach(function (b) { b.classList.add('wait'); });
      if (cur) cur.removeAttribute('hidden');
      function frame(now) {
        if (last && !paused) anim.gone += now - last;   // a pause holds the cursor where it is
        last = now;
        var p = Math.min(1, anim.gone / len), t = t0 + p * (t1 - t0);
        ships.forEach(function (s) { if (+s.dataset.t <= t && s.classList.contains('alive')) { s.classList.remove('alive'); s.classList.add('boom'); } });
        if (svg) {
          var n = +svg.dataset.n, m = Math.floor((t - r.t0) / 60000);
          bars.forEach(function (b) { if (+b.dataset.m <= m) b.classList.remove('wait'); });
          if (cur) { var x = +svg.dataset.l + Math.min(1, (t - r.t0) / (n * 60000)) * +svg.dataset.w; cur.setAttribute('x1', x); cur.setAttribute('x2', x); }
        }
        if (p < 1) raf = root.requestAnimationFrame(frame);
        else { raf = 0; anim = null; if (cur) cur.setAttribute('hidden', ''); }
      }
      raf = root.requestAnimationFrame(frame);
    }
    function show(i) {
      stop();
      at = Math.max(0, Math.min(list.length - 1, i));
      var s = list[at];
      stage.innerHTML = '<div class="rp-scene rp-s-' + s.key + (still ? '' : ' rp-in') + '">' + s.html + '</div>';
      sub.textContent = s.say || '';
      [].forEach.call(box.querySelectorAll('.rp-dots i'), function (d, k) { d.className = k === at ? 'on' : k < at ? 'seen' : ''; });
      var len = SCENE_MS;
      if (s.key === 'grid' && !still && r.kms.length > 1) { len = Math.max(5000, Math.min(12000, r.kms.length * 350)); boom(len - 1500); }
      if (s.key === 'verdict') return;
      tick(len);
    }
    function tick(len) { clearTimeout(timer); if (!paused) timer = setTimeout(function () { show(at + 1); }, len); }
    function close() {
      stop(); doc.removeEventListener('keydown', key, true); box.remove();
      if (back && back.focus) back.focus();
    }
    function toggle() {
      paused = !paused;
      pauseBtn.textContent = a.t(paused ? 'rp.resume' : 'rp.pause');
      if (paused) { clearTimeout(timer); return; }
      // the rest of the ship grid's run, else a shorter wait than a whole scene
      if (list[at].key !== 'verdict') tick(anim ? anim.len - anim.gone + 1500 : SCENE_MS / 2);
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); }
      else if (e.key === ' ' && e.target === doc.body) { e.preventDefault(); toggle(); }
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]'), d = e.target.closest('.rp-dots i');
      if (d) { show(+d.dataset.i); return; }
      if (!b) return;
      var k = b.dataset.k;
      if (k === 'close') close(); else if (k === 'next') show(at + 1); else if (k === 'prev') show(at - 1); else if (k === 'pause') toggle();
    });
    doc.addEventListener('keydown', key, true);
    pauseBtn.focus();
    show(0);
    return { close: close, show: show };
  }

  var WCPvpReport = { range: range, zkUrl: zkUrl, where: where, merge: merge, norm: norm, collect: collect, sides: sides, build: build, lines: lines,
    report: report, scenes: scenes, damage: damage, logDetail: logDetail, play: play, isPod: isPod,
    shareIds: shareIds, shareHash: shareHash, readShare: readShare, shareText: shareText, picture: picture, loadImage: loadImage, durText: durText, summary: summary };
  if (typeof module === 'object' && module.exports) module.exports = WCPvpReport;
  else root.WCPvpReport = WCPvpReport;
})(typeof window !== 'undefined' ? window : this);
