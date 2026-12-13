/* Fight report from killmails, for a fight read from the game logs (app/pvplog.js): the killmails zKillboard
   lists for that system and time (bodies from ESI), who was on which side, what each side lost, and the
   report and briefing scenes. The game logs carry no kills, so this is the part they can't show.
   Killmail: {id, t: ms UTC, isk, v: {c, co, al, ship}, a: [{c, co, al, ship, fb}]}
   window.WCPvpReport in a page, module.exports in Node. */
(function (root) {
  'use strict';
  var PODS = [670, 33328];                 // capsule, Genolution capsule
  var WEEK = 604800, SLACK = 1800000;      // zKillboard's pastSeconds limit; killmails can be listed out of time order
  var QUIET = 12;                          // stop after this many killmails in a row well before the fight

  // ---------- which killmails ----------
  // the fight's window: two minutes before the first log line to five after the last (pods, late kills)
  function range(start, end) { return { from: start - 120000, to: end + 300000 }; }

  /* zKillboard's list of killmails in a system, newest first, one page at a time. Up to 7 days back the
     list covers the hours since the fight; older fights read the month (from's month). Kills and losses both
     (no /kills/ modifier), so a fight where only NPCs or no one on the far side shot is still listed. */
  function zkUrl(sys, from, now, page) {
    var base = 'https://zkillboard.com/api/systemID/' + (+sys) + '/';
    var past = Math.ceil((now - from) / 3600000 + 1) * 3600;
    if (past <= WEEK) return base + 'pastSeconds/' + past + '/page/' + page + '/';
    var d = new Date(from);
    return base + 'year/' + d.getUTCFullYear() + '/month/' + (d.getUTCMonth() + 1) + '/page/' + page + '/';
  }

  /* ESI killmail body + zKillboard's entry -> killmail */
  function norm(body, zkb) {
    if (!body || !body.victim) return null;
    var p = function (x, fb) {
      var o = { c: x.character_id || 0, co: x.corporation_id || 0, al: x.alliance_id || 0, ship: x.ship_type_id || 0 };
      if (fb) o.fb = !!x.final_blow;
      return o;
    };
    return { id: +body.killmail_id, t: Date.parse(body.killmail_time), sys: body.solar_system_id, isk: Math.round(+((zkb && zkb.totalValue) || 0)),
      v: p(body.victim), a: (body.attackers || []).map(function (x) { return p(x, true); }) };
  }

  /* the killmails in [from, to] from a list read page by page.
     o: {from, to, page(p) -> list of {killmail_id, zkb} (null: can't read), body(entry) -> killmail or null, maxPages}
     Pages are newest first. A page newer than the fight is skipped on its oldest entry alone; inside the
     right page a binary search finds the start, then bodies are read 8 at a time until QUIET in a row are
     more than SLACK before the fight. A page that isn't a list (zKillboard answers errors as {error}) fails the
     whole read rather than reading as "no kills"; bodies that couldn't be read are tried once more at the end.
     -> {kms (oldest first), capped: true when pages ran out first, listed: entries seen in the lists,
         failed: entries whose body couldn't be read, near: time of the killmail closest to the fight (0: none)} */
  function collect(o) {
    var from = o.from, to = o.to, maxP = o.maxPages || 8, out = [], seen = {}, capped = false, cache = {};
    var listed = {}, bad = {}, near = 0;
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
      return Promise.resolve().then(function () { return o.page(p); }).then(function (l) {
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
        return page(p + 1).then(function (l) { return l && l.length ? run(p + 1, l, 0, quiet) : done(); });
      }
      var batch = list.slice(i, i + 8);
      return Promise.all(batch.map(at)).then(function (ks) {
        for (var j = 0; j < ks.length; j++) {
          if (!ks[j]) continue;
          keep(ks[j]);
          quiet = ks[j].t < from - SLACK ? quiet + 1 : 0;
          if (quiet >= QUIET) return done();
        }
        return run(p, list, i + batch.length, quiet);
      });
    }
    function first(p) {
      return page(p).then(function (list) {
        if (!list || !list.length) return done();
        return at(list[list.length - 1]).then(function (last) {
          if (last && last.t > to + SLACK) return first(p + 1);
          return seek(list, to + SLACK).then(function (i) { return run(p, list, Math.max(0, i), 0); });
        });
      });
    }
    return first(1);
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
       groups: [{al, co, pilots, lost, isk}], tiles: [{ship, c, lost, t, isk, id}]}], bins: per minute
       [[ships 0, ships 1, isk 0, isk 1]], top: priciest loss, us: our side or -1, win: 0|1|-1, big, ratio, share} */
  function build(kms, hint) {
    var sd = sides(kms, hint), S = [0, 1].map(function () { return { isk: 0, ships: 0, pods: 0, pilots: {}, groups: {}, lost: [] }; });
    var used = [];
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
      var km = { id: k.id, t: k.t, isk: k.isk, v: k.v, a: k.a, s: vs };
      used.push(km);
      var side = S[vs], pod = isPod(k.v.ship);
      side.isk += k.isk;
      if (pod) side.pods++; else { side.ships++; side.lost.push(km); }
      var vp = pilot(vs, k.v), gr = grp(vs, k.v);
      gr.lost += pod ? 0 : 1; gr.isk += k.isk;
      if (vp && !pod) vp.lost++;
      k.a.forEach(function (a) {
        var as = sd.side[group(a)];
        if (as == null || !a.c) return;
        var ap = pilot(as, a);
        if (ap && a.ship && !isPod(a.ship)) ap.ships[a.ship] = (ap.ships[a.ship] || 0) + 1;
      });
    });
    var sides2 = S.map(function (side) {
      var pilots = Object.keys(side.pilots).map(function (c) { return side.pilots[c]; });
      var tiles = side.lost.map(function (k) { return { ship: k.v.ship, c: k.v.c, lost: true, t: k.t, isk: k.isk, id: k.id }; });
      pilots.forEach(function (p) {
        if (p.lost) return;
        var ships = Object.keys(p.ships).sort(function (a, b) { return p.ships[b] - p.ships[a] || a - b; });
        if (ships.length) tiles.push({ ship: +ships[0], c: p.c, lost: false });
      });
      tiles.sort(function (a, b) { return (b.lost - a.lost) || (a.lost ? a.t - b.t : a.ship - b.ship || a.c - b.c); });
      var groups = Object.keys(side.groups).map(function (g) {
        var x = side.groups[g];
        return { al: x.al, co: x.co, pilots: Object.keys(x.pilots).length, lost: x.lost, isk: x.isk };
      }).sort(function (a, b) { return b.pilots - a.pilots || b.isk - a.isk || (a.al || a.co) - (b.al || b.co); });
      return { isk: side.isk, ships: side.ships, pods: side.pods, pilots: pilots.length, groups: groups, tiles: tiles };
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
    return { kms: used, sides: sides2, bins: bins, t0: t0, top: top, us: sd.us, win: win, big: win >= 0 && (share >= 0.8 || share <= 0.2),
      share: share, ratio: lo ? hi / lo : 0, isk: total, ships: sides2[0].ships + sides2[1].ships };
  }

  // ---------- view ----------
  /* a: {t, esc, num, isk(v) -> short ISK, name(id), group(g) -> name, ship(type id) -> name, clock(ms), when(ms),
         dur(secs), km(id, html) -> killmail link, where} */
  var IMG = 'https://images.evetech.net/';
  function img(path, size, cls, alt) {
    return '<img class="' + cls + '" src="' + IMG + path + '?size=' + size + '" alt="' + (alt || '') + '" loading="lazy" decoding="async">';
  }
  function logo(g, size) { return g.al ? img('alliances/' + (+g.al) + '/logo', size, 'rp-logo') : g.co ? img('corporations/' + (+g.co) + '/logo', size, 'rp-logo') : ''; }
  function sideName(a, r, k) {
    var gs = r.sides[k].groups;
    if (!gs.length) return a.t('rp.noSide');
    var n = a.group(gs[0]);
    if (r.us === k) n = a.t('rp.us') + ' · ' + n;
    return gs.length > 1 ? a.t('rp.andMore', n, gs.length - 1) : n;
  }
  // the side's short name for badges and subtitles: "Us", else its biggest group
  function shortName(a, r, k) {
    if (r.us === k) return a.t('rp.us');
    var g = r.sides[k].groups[0];
    return g ? a.group(g) : a.t('rp.noSide');
  }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function ratioText(r) { return r.ratio ? (Math.round(r.ratio * 10) / 10).toFixed(1) : '–'; }
  function verdict(a, r) {
    if (!r.isk) return a.t('rp.v.none');
    if (r.win < 0) return a.t('rp.v.even', ratioText(r));
    return a.t(r.big ? 'rp.v.big' : 'rp.v.win', shortName(a, r, r.win), ratioText(r));
  }
  function peakMin(r) {
    var best = -1, bv = 0;
    r.bins.forEach(function (b, i) { if (b[0] + b[1] > bv) { bv = b[0] + b[1]; best = i; } });
    return best;
  }
  /* one subtitle per scene, also read out by the briefing */
  function lines(a, r, o) {
    var top = r.top, peak = peakMin(r);
    return {
      title: a.t('rp.n.title', o.where, a.dur(o.secs), r.ships),
      isk: a.t('rp.n.isk', shortName(a, r, 0), a.isk(r.sides[0].isk), shortName(a, r, 1), a.isk(r.sides[1].isk)),
      grid: peak >= 0 && r.ships ? a.t('rp.n.grid', peak + 1, r.bins[peak][0] + r.bins[peak][1]) : a.t('rp.n.gridNone'),
      top: top ? a.t('rp.n.top', a.name(top.v.c) || a.group(top.v), a.ship(top.v.ship), a.isk(top.isk)) : '',
      hold: o.hold && o.hold.length ? a.t('rp.n.hold', mmss(o.hold[0].t), o.hold[0].from, o.hold[0].to, o.hold[0].fx) : '',
      verdict: verdict(a, r)
    };
  }
  function say(text) { return text ? '<p class="rp-say">' + text + '</p>' : ''; }
  function head(a, r, o) {
    return '<div class="rp-title"><span class="rp-kicker">' + a.esc(a.t('rp.kicker')) + '</span>' +
      '<b class="rp-where">' + a.esc(o.where) + '</b><span class="rp-when">' + a.esc(a.when(o.start) + ' · ' + a.dur(o.secs)) + '</span>' +
      '<div class="pv-tiles rp-tiles">' +
      tile(a.t('rp.ships'), a.num(r.ships)) + tile(a.t('rp.isk'), a.isk(r.isk)) +
      tile(a.t('rp.pilots'), a.num(r.sides[0].pilots) + ' : ' + a.num(r.sides[1].pilots)) + '</div></div>';
  }
  function tile(l, v) { return '<div class="pv-tile"><span class="pv-tile-l">' + l + '</span><b class="pv-tile-v">' + v + '</b></div>'; }
  function iskBar(a, r) {
    var w0 = r.isk ? Math.round(r.sides[0].isk / r.isk * 1000) / 10 : 50;
    var side = function (k) {
      var s = r.sides[k], g = s.groups[0];
      return '<div class="rp-side s' + k + '">' + (g ? logo(g, 64) : '') + '<span class="rp-team">' + a.esc(sideName(a, r, k)) + '</span>' +
        '<b class="rp-lost">' + a.esc(a.isk(s.isk)) + '</b><span class="note">' + a.esc(a.t('rp.lostShips', s.ships) + (s.pods ? ' · ' + a.t('rp.pods', s.pods) : '')) + '</span></div>';
    };
    return '<div class="rp-isk">' + side(0) + '<div class="rp-mid"><span class="rp-ratio">' + a.esc(ratioText(r)) + ' : 1</span>' +
      '<span class="rp-badge' + (r.win >= 0 ? ' s' + r.win : '') + '">' + a.esc(r.win >= 0 ? a.t(r.big ? 'rp.big' : 'rp.win', shortName(a, r, r.win)) : a.t('rp.even')) + '</span></div>' + side(1) +
      '<div class="rp-bar" role="img" aria-label="' + a.esc(a.t('rp.barTip')) + '"><span class="s0" style="width:' + w0 + '%"></span><span class="s1" style="width:' + (100 - w0) + '%"></span></div></div>';
  }
  var TILE_MAX = 60;
  function grid(a, r) {
    return '<div class="rp-grid">' + [0, 1].map(function (k) {
      var s = r.sides[k], tiles = s.tiles.slice(0, TILE_MAX);
      return '<div class="rp-col s' + k + '"><div class="rp-col-h">' + a.esc(sideName(a, r, k)) + ' <span class="note">' + a.esc(a.t('rp.gridN', s.pilots, s.ships)) + '</span></div>' +
        '<div class="rp-ships">' + tiles.map(function (x) {
          var tip = a.ship(x.ship) + (x.c ? ' · ' + a.name(x.c) : '') + (x.lost ? ' · ' + a.isk(x.isk) + ' · ' + a.clock(x.t) : '');
          var body = img('types/' + (+x.ship) + '/icon', 64, 'rp-ico', '') + (x.lost ? '<i class="rp-x" aria-hidden="true"></i>' : '');
          return x.lost ? a.km(x.id, '<span class="rp-ship lost" data-t="' + x.t + '" title="' + a.esc(tip) + '">' + body + '</span>')
            : '<span class="rp-ship" title="' + a.esc(tip) + '">' + body + '</span>';
        }).join('') + (s.tiles.length > TILE_MAX ? '<span class="rp-more">+' + (s.tiles.length - TILE_MAX) + '</span>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  /* ships lost per minute: side 0 above the line, side 1 below */
  function minutes(a, r, W) {
    var n = Math.max(1, r.bins.length), H = 120, mid = 60, left = 30, right = 6, pw = W - left - right, bw = pw / n;
    var max = 1;
    r.bins.forEach(function (b) { max = Math.max(max, b[0], b[1]); });
    var hh = mid - 8, g = '', step = n <= 12 ? 1 : n <= 30 ? 5 : 10;
    r.bins.forEach(function (b, i) {
      var x = left + i * bw + Math.min(2, bw * 0.15), w = Math.max(1, bw - Math.min(4, bw * 0.3));
      var tip = a.clock(r.t0 + i * 60000) + ' · ' + shortName(a, r, 0) + ' ' + b[0] + ' · ' + shortName(a, r, 1) + ' ' + b[1];
      if (b[0]) g += '<rect class="rp-m s0" data-m="' + i + '" x="' + x.toFixed(1) + '" y="' + (mid - 1 - b[0] / max * hh).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + (b[0] / max * hh).toFixed(1) + '" rx="2"><title>' + a.esc(tip) + '</title></rect>';
      if (b[1]) g += '<rect class="rp-m s1" data-m="' + i + '" x="' + x.toFixed(1) + '" y="' + (mid + 1) + '" width="' + w.toFixed(1) + '" height="' + (b[1] / max * hh).toFixed(1) + '" rx="2"><title>' + a.esc(tip) + '</title></rect>';
      if (i % step === 0) g += '<text class="pv-ax" x="' + (left + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 2) + '" text-anchor="middle">' + (i + 1) + '</text>';
    });
    g += '<line class="pv-base" x1="' + left + '" x2="' + (W - right) + '" y1="' + mid + '" y2="' + mid + '"/>' +
      '<text class="pv-ax" x="' + (left - 4) + '" y="' + (mid - hh + 8) + '" text-anchor="end">' + max + '</text>' +
      '<text class="pv-ax" x="' + (left - 4) + '" y="' + (mid + hh) + '" text-anchor="end">' + max + '</text>' +
      '<line class="rp-cursor" x1="0" x2="0" y1="4" y2="' + (H - 14) + '" hidden/>';
    return '<div class="rp-min"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + a.esc(a.t('rp.minTip')) + '" data-n="' + n + '" data-l="' + left + '" data-w="' + pw + '">' + g + '</svg>' +
      '<div class="rp-min-key note"><span><i class="s0"></i>' + a.esc(shortName(a, r, 0)) + '</span><span><i class="s1"></i>' + a.esc(shortName(a, r, 1)) + '</span><span>' + a.esc(a.t('rp.minAxis')) + '</span></div></div>';
  }
  function topCard(a, r) {
    var k = r.top;
    if (!k) return '';
    var fb = k.a.filter(function (x) { return x.fb; })[0];
    return '<div class="rp-top s' + k.s + '">' + (k.v.c ? img('characters/' + (+k.v.c) + '/portrait', 128, 'rp-face') : '') +
      img('types/' + (+k.v.ship) + '/render', 256, 'rp-render') +
      '<div class="rp-top-txt"><span class="rp-kicker">' + a.esc(a.t('rp.top')) + '</span><b class="rp-top-isk">' + a.esc(a.isk(k.isk)) + '</b>' +
      '<span class="rp-top-ship">' + a.esc(a.ship(k.v.ship)) + '</span>' +
      '<span>' + a.esc(a.name(k.v.c) || '') + (k.v.al || k.v.co ? ' <span class="note">' + a.esc(a.group(k.v)) + '</span>' : '') + '</span>' +
      (fb && fb.c ? '<span class="note">' + a.esc(a.t('rp.fb', a.name(fb.c), a.ship(fb.ship))) + '</span>' : '') +
      '<span>' + a.km(k.id, a.esc(a.t('rp.open'))) + '</span></div></div>';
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
      { key: 'grid', html: grid(a, r) + minutes(a, r, o.w || 640), say: n.grid },
      { key: 'hold', html: hold(a, o), say: n.hold },
      { key: 'top', html: topCard(a, r), say: n.top },
      { key: 'verdict', html: '<div class="rp-verdict' + (r.win >= 0 ? ' s' + r.win : '') + '"><span class="rp-kicker">' + a.esc(a.t('rp.verdict')) + '</span><b>' + a.esc(n.verdict) + '</b></div>', say: '' }
    ].filter(function (s) { return s.html; });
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
  /* the report as one page under the fight; o: {where, start, secs, w, related (url), capped, key, got, win} */
  function report(a, r, o) {
    if (!r.kms.length) return '<div class="rp rp-empty"><p class="note">' + a.esc(empty(a, o)) + '</p>' + (o.related ? '<p class="note">' + o.related + '</p>' : '') + '</div>';
    return '<section class="rp" aria-label="' + a.esc(a.t('rp.title')) + '">' +
      '<div class="rp-bar-top"><h3 class="pv-h">' + a.esc(a.t('rp.title')) + '</h3><button type="button" class="rp-btn rp-play-btn" data-rp-play="' + a.esc(o.key || '') + '">' + a.esc(a.t('rp.play')) + '</button></div>' +
      scenes(a, r, o).map(function (s) { return '<div class="rp-scene rp-' + s.key + '">' + s.html + say(a.esc(s.say)) + '</div>'; }).join('') +
      '<p class="note rp-src">' + a.esc(a.t('rp.src', r.kms.length)) + (o.capped ? ' ' + a.esc(a.t('rp.capped')) : '') + (o.got && o.got.failed ? ' ' + a.esc(a.t('rp.unread', o.got.failed)) : '') + (o.related ? ' · ' + o.related : '') + '</p></section>';
  }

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
      stage.innerHTML = '<div class="rp-scene rp-' + s.key + (still ? '' : ' rp-in') + '">' + s.html + '</div>';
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

  var WCPvpReport = { range: range, zkUrl: zkUrl, norm: norm, collect: collect, sides: sides, build: build, lines: lines,
    report: report, scenes: scenes, play: play, isPod: isPod };
  if (typeof module === 'object' && module.exports) module.exports = WCPvpReport;
  else root.WCPvpReport = WCPvpReport;
})(typeof window !== 'undefined' ? window : this);
