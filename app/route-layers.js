// Route lines and live danger markers occupy different levels in the map's draw order.
(function (root) {
  'use strict';
  var AMBER_K = 2.5;
  function create(options) {
    var { ctx, S, HUB, ROUTE, sx, sy, alpha, uiFont, t, campOf, gankOf, sectorOff } = options;
    function routeSet(state) {
      var on = new Set();
      ['short', 'safe'].forEach(function (key) {
        var r = state.routes[key];
        if (r && state.show[key]) r.path.forEach(function (i) { if (i < S.length) on.add(i); });
      });
      return on;
    }
    function seg(l) { ctx.beginPath(); if (l.a >= S.length || l.b >= S.length) return; ctx.moveTo(sx(S[l.a]), sy(S[l.a])); ctx.lineTo(sx(S[l.b]), sy(S[l.b])); }
    function drawRoutes(state) {
      // routes: safer under shortest; wormhole legs dashed in the hub colour
      var shown = [];
      ['safe', 'short'].forEach(function (key) {
        var r = state.routes[key];
        if (!r || !state.show[key]) return;
        if (shown.some(function (o) { return o.key === r.key; })) return;
        shown.push(r);
        ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        r.legs.forEach(function (l) {
          if (l.hub) return;
          ctx.strokeStyle = alpha(ROUTE[key], 0.28); ctx.lineWidth = 7; seg(l); ctx.stroke();
          ctx.strokeStyle = ROUTE[key]; ctx.lineWidth = 2.4; seg(l); ctx.stroke();
        });
        ctx.setLineDash([7, 5]); ctx.lineWidth = 3;
        r.legs.forEach(function (l) { if (l.hub) { ctx.strokeStyle = HUB[l.hub].color; seg(l); ctx.stroke(); } });
        ctx.restore();
      });
    }

    function drawAlerts(state, gateCamp, gankBy, vis, rad, k, P) {
      // gate camps: red triangle now, amber within the hour; on a route, a ring and a "CAMP" tag
      var campTags = [];
      var onRoute = routeSet(state);
      Object.keys(gateCamp).forEach(function (key) {
        var i = +key, s = S[i];
        if (!s || !vis(s)) return;
        var c = campOf(i);
        if (!c || !c.status) return;
        var mine = onRoute.has(i), hot = c.status === 'camp';
        if (!mine && sectorOff(s)) return;
        if (!hot && !mine && i !== state.sel && k < AMBER_K) return;
        campMark(sx(s), sy(s), rad, hot, mine, k, P);
        if (mine && (hot || c.sb)) campTags.push([s, t('gc.camp') + (c.sb ? ' · ' + t('gc.sb') : '')]);
      });
      Object.keys(gankBy).forEach(function (key) {
        var i = +key, s = S[i];
        if (!s || !vis(s)) return;
        var g = gankOf(i);
        if (!g || !g.status) return;
        var mine = onRoute.has(i), hot = g.status === 'gank';
        if (!mine && sectorOff(s)) return;
        if (!hot && !mine && i !== state.sel && k < AMBER_K) return;
        gankMark(sx(s), sy(s), rad, hot, mine, k, P);
        if (mine && hot) campTags.push([s, t('gk.tag')]);
      });
      return campTags;
    }

    // warning triangle; 1.7x larger with the whole map in view (k <= 1), normal size from k = 5 in
    function campMark(x, y, rad, hot, onRoute, k, P) {
      var z = Math.max(0, Math.min(1, Math.log(Math.max(k, 1)) / Math.log(5))), grow = 1.7 - 0.7 * z;
      var r = (hot ? 6.5 : 5) * grow * (onRoute ? 1.2 : 1), cx = x + rad + r * 0.5, cy = y - rad - r * 0.55;
      if (onRoute && hot) {
        ctx.strokeStyle = alpha(P.alarm, 0.95); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y, rad + 7, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.95, cy + r * 0.75); ctx.lineTo(cx - r * 0.95, cy + r * 0.75); ctx.closePath();
      ctx.save();
      if (hot && P.glow) { ctx.shadowColor = alpha(P.alarm, 0.7); ctx.shadowBlur = 6 * grow; }
      ctx.fillStyle = hot ? P.alarm : P.amber; ctx.fill();
      ctx.restore();
      ctx.lineWidth = 1.2 + 0.6 * (grow - 1); ctx.strokeStyle = P.bg; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '800 ' + Math.max(7, Math.round(r * 1.15)) + 'px ' + uiFont();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('!', cx, cy + r * 0.2);
    }

    // scope: ring with four ticks, red for a gank in the last 15 min or 2+ in 30 min, amber within the hour
    function gankMark(x, y, rad, hot, onRoute, k, P) {
      var z = Math.max(0, Math.min(1, Math.log(Math.max(k, 1)) / Math.log(5))), grow = 1.7 - 0.7 * z;
      var r = (hot ? 5.5 : 4.3) * grow * (onRoute ? 1.2 : 1), cx = x + rad + r * 0.6, cy = y - rad - r * 0.6, col = hot ? P.alarm : P.amber;
      if (onRoute && hot) {
        ctx.strokeStyle = alpha(P.alarm, 0.95); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y, rad + 7, 0, Math.PI * 2); ctx.stroke();
      }
      var ticks = function () {
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.moveTo(cx, cy - r * 1.55); ctx.lineTo(cx, cy - r * 0.45); ctx.moveTo(cx, cy + r * 0.45); ctx.lineTo(cx, cy + r * 1.55);
        ctx.moveTo(cx - r * 1.55, cy); ctx.lineTo(cx - r * 0.45, cy); ctx.moveTo(cx + r * 0.45, cy); ctx.lineTo(cx + r * 1.55, cy);
      };
      ctx.save();
      ctx.lineCap = 'round';
      ticks(); ctx.strokeStyle = P.bg; ctx.lineWidth = (1.9 + 0.6 * (grow - 1)) + 2.2; ctx.stroke();
      if (hot && P.glow) { ctx.shadowColor = alpha(P.alarm, 0.7); ctx.shadowBlur = 6 * grow; }
      ticks(); ctx.strokeStyle = col; ctx.lineWidth = 1.9 + 0.6 * (grow - 1); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2, r * 0.22), 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
      ctx.restore();
    }

    return { routeSet: routeSet, drawRoutes: drawRoutes, drawAlerts: drawAlerts };
  }

  var api = { create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCRouteLayers = api;
}(typeof window !== 'undefined' ? window : this));
