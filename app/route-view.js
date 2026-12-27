// The ordered visits drive the strip. Each real system has one summary, including
// every stargate used on arrival or departure, even when the route doubles back.
(function (root) {
  'use strict';
  function bubbleAt(c) {
    return c.gates.reduce(function (last, gate) {
      return gate.hot && Number.isFinite(gate.bubbleLast) && gate.bubbleLast <= 8640000000000000 ? Math.max(last, gate.bubbleLast) : last;
    }, 0);
  }
  function describe(route, S, lookup) {
    var systems = new Map(), stops = [], legIndex = 0;
    (route.stops || []).forEach(function (n, k) { stops[n] = k + 1; });
    var visits = route.path.map(function (i, n) {
      // The router folds a trip through Thera into one leg ending at the exit.
      // A route ending in Thera has no final drawable leg.
      if (i > S.length) return { system: null, node: i };   // a start or goal in wormhole space
      if (i === S.length) return { system: null };
      if (!systems.has(i)) {
        var risk = lookup(i);
        systems.set(i, { i: i, camp: risk.camp, gank: risk.gank, gates: new Set() });
      }
      var system = systems.get(i), leg = n ? route.legs[legIndex++] : null;
      if (leg && !leg.hub && leg.b === i && leg.a === route.path[n - 1] && systems.has(leg.a)) {
        system.gates.add(S[leg.a].id);
        systems.get(leg.a).gates.add(S[i].id);
      }
      return { system: system, stop: stops[n], hub: leg && leg.hub };
    });
    return { systems: systems, visits: visits };
  }

  function usesCampedGate(system, sgInfo) {
    return system.camp.gates.some(function (g) {
      var gate = sgInfo[g.sg];
      return g.hot && gate && system.gates.has(gate[0]);
    });
  }

  function create(options) {
    var { S, HUB, ROUTE, sgInfo, rsysOpen, t, esc, nm, link, secColor, secBadge, wpBtn, legHtml,
      campOf, gankOf, campWords, campable, gankable, canRefresh, liveOn, routeGangs, nodeName,
      feedState, feedCover, feedErr, hhmmLocal, agoText, usualLine } = options;

    // Only share live data within one render, never across feed updates.
    function rows(state) {
      var risk = new Map();
      function lookup(i) {
        if (!risk.has(i)) risk.set(i, { camp: campOf(i), gank: gankOf(i) });
        return risk.get(i);
      }
      return routeRow(state, 'short', lookup) + routeRow(state, 'safe', lookup);
    }
    function routeRow(state, key, lookup) {
      var r = state.routes[key];
      var head = '<label class="check route-check"><input type="checkbox" data-route="' + key + '"' + (state.show[key] ? ' checked' : '') + '>' +
        '<span class="dot" style="background:' + ROUTE[key] + '"></span>' + esc(t('route.' + key)) + '</label>';
      if (!r) return '<dt>' + head + '</dt><dd>' + esc(t('noRoute')) + '</dd>';
      var same = key === 'safe' && state.show.short && state.routes.short && state.routes.short.key === r.key;
      var start = S[r.path[0]], notes = [];
      if (r.risky) notes.push(t('risky', r.risky));
      else if (!r.whJumps && start && start.ds >= 0.5 && !start.poch) notes.push(t('highOnly'));
      if (r.whJumps) notes.push(t('whN', r.whJumps));
      if (same) notes.push(t('sameShort'));
      var dd = '<b>' + esc(t('jumps', r.jumps)) + '</b> <span class="note">' + esc(notes.join(' · ')) + '</span>';
      var wb = same ? '' : wpBtn(key);
      var more = [], detail = state.show[key] && !same;
      var showCamps = state.show[key] && state.layers.gatecamp && canRefresh();
      var model = detail || showCamps ? describe(r, S, lookup) : null;
      var legs = r.legs.filter(function (l) { return l.hub; });
      if (legs.length && state.show[key]) legs.forEach(function (l) { more.push('<span class="note wh-leg">' + legHtml(l) + '</span>'); });
      if (showCamps) more.push(routeCamps(model));
      if (liveOn() && state.layers.kills && state.show[key]) { var rg = routeGangs(r); if (rg) more.push(rg); }
      return '<dt>' + head + '</dt><dd>' + dd + '</dd>' + (wb ? '<dd class="wp-row">' + wb + '</dd>' : '') + (detail ? '<dd class="rs-row">' + routeStrip(model) + '</dd>' : '') +
        (more.length ? '<dd class="rd-row">' + more.join('<br>') + '</dd>' : '') +
        (detail ? '<dd class="rsys-row">' + routeSystems(model, key) + '</dd>' : '');
    }
    // every system on the route with ESI's last-hour ship and capsule kills and its zKillboard page
    function routeSystems(r, key) {
      var list = r.visits.filter(function (visit) { return visit.system; });
      return '<details class="rsys" data-rsys="' + key + '"' + (rsysOpen[key] ? ' open' : '') + '><summary>' + esc(t('rsys.title', list.length)) + '</summary><ol>' +
        list.map(function (x) {
          var i = x.system.i, s = S[i], h = s.h, hot = h && h[0] + h[1] > 0;
          return '<li>' + link(i) + ' ' + secBadge(s.ds) + (x.stop ? ' <span class="pin-tag">' + esc(t('tag.stop') + ' ' + x.stop) + '</span>' : '') + (h ? ' <span class="note' + (hot ? ' rsys-hot' : '') + '">' + esc(t('rsys.h', h[0], h[1])) + '</span>' : '') +
            ' <a class="zk rsys-zk" href="https://zkillboard.com/system/' + (+s.id) + '/" target="_blank" rel="noopener">zKill</a></li>';
        }).join('') + '</ol></details>';
    }
    // one square per system from start to goal in security colours; a bar in the hole's colour where a wormhole
    // leads in, a red ring on a camped gate system, Thera as its own square; a square opens the system
    function routeStrip(r) {
      return '<div class="rstrip">' + r.visits.map(function (visit) {
        if (!visit.system) {
          var th = visit.node ? nodeName(visit.node) : t('layer.thera');
          return '<span class="rs" style="--c:' + HUB[visit.node ? 'chain' : 'thera'].color + '" title="' + esc(th) + '" aria-label="' + esc(th) + '"></span>';
        }
        var i = visit.system.i, s = S[i], c = visit.system.camp, g = visit.system.gank, camp = c && c.status === 'camp', gank = g && g.status === 'gank', hub = visit.hub;
        var kinds = c ? campWords(c) : '';
        var tip = nm(s) + ' ' + s.ds.toFixed(1) + (camp ? ' · ' + t('gc.camp') : '') + (kinds ? ' · ' + kinds : '') + (gank ? ' · ' + t('gk.tag') : '') + (hub ? ' · ' + t('layer.' + hub) : '') +
          (visit.stop ? ' · ' + t('tag.stop') + ' ' + visit.stop : '');
        camp = camp || gank || !!(c && c.sb);
        return '<button type="button" class="rs' + (camp ? ' camp' : '') + (hub ? ' via' : '') + (visit.stop ? ' stop' : '') + '" data-go="' + i + '" style="--c:' + secColor(s.ds) +
          (hub ? ';--w:' + HUB[hub].color : '') + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '"></button>';
      }).join('') + '</div>';
    }
    function routeCamps(r) {
      var path = Array.from(r.systems.keys()), f = feedState(), cover = feedCover();
      var hot = [], gk = [], sb = [], bub = [], out = [];
      r.systems.forEach(function (system, i) {
        var c = system.camp, g = system.gank;
        if (c && c.status === 'camp') hot.push([i, usesCampedGate(system, sgInfo), c]);
        if (c && c.sb) sb.push([i, c.sb]);   // smartbombs: any gate kill this hour, a camp like that stays put
        if (c && c.status === 'camp' && c.bubble) bub.push([i, bubbleAt(c)]);
        if (g && g.status) gk.push([i, g]);
      });
      if (sb.length) out.push('<span class="gc-sum bad gc-kind">' + esc(t('gc.sbRoute')) + ': ' + sb.map(function (x) {
        return link(x[0]) + ' <span class="note">' + esc(x[1] ? agoText(x[1]) : '–') + '</span>';
      }).join(', ') + '<br><span class="note">' + esc(t('gc.sbNote')) + '</span></span>');
      if (bub.length) out.push('<span class="gc-sum bad gc-kind">' + esc(t('gc.bubbleRoute')) + ': ' + bub.map(function (x) {
        return link(x[0]) + ' <span class="note">' + esc(x[1] ? agoText(x[1]) : '–') + '</span>';
      }).join(', ') +
        '<br><span class="note">' + esc(t('gc.bubbleNote')) + '</span></span>');
      if (hot.length) out.push('<span class="gc-sum bad">' + esc(t('gc.route', hot.length)) + ': ' + hot.map(function (h) {
        return link(h[0]) + campKinds(h[2]) + (h[1] ? ' <span class="gc-yours">' + esc(t('gc.yours')) + '</span>' : '');
      }).join(', ') + '</span>');
      if (gk.length) out.push('<span class="gc-sum ' + (gk.some(function (x) { return x[1].status === 'gank'; }) ? 'bad' : 'usual') + '">' +
        esc(t('gk.row')) + ': ' + gk.map(function (x) { return link(x[0]) + ' ' + esc(t('gk.n', x[1].list.length)); }).join(', ') + '</span>');
      var warning = feedErr(f, hhmmLocal);
      if (warning) out.push('<span class="gc-sum">' + esc(warning) + '</span>');
      if (!out.length) {
        var lo = path.some(function (i) { return campable(S[i]); }), hi = path.some(function (i) { return gankable(S[i]); });
        if (!f.checkedAt || f.syncing || f.stale || !f.on || f.err || cover < 30)
          out.push('<span class="gc-sum">' + esc(f.checkedAt ? t('gc.reading', cover) : t('gc.checking')) + '</span>');
        else out.push('<span class="gc-sum ok">' + esc(t(hi ? (lo ? 'gk.clearAll' : 'gk.clear') : 'gc.clear', hhmmLocal(f.checkedAt))) + '</span>');
      }
      return out.join('<br>') + usualLine(path);
    }
    function campKinds(c) {   // what kind of camp, as small tags after the system name
      return (c.sb ? ' <span class="gc-tag sb">' + esc(t('gc.sb')) + '</span>' : '') + (c.bubble ? ' <span class="gc-tag">' + esc(t('gc.bubble')) + '</span>' : '');
    }
    return { rows: rows };
  }

  var api = { create: create, bubbleAt: bubbleAt, describe: describe, usesCampedGate: usesCampedGate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCRouteView = api;
}(typeof window !== 'undefined' ? window : this));
