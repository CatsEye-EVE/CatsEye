// Map overlays use the current frame and palette. Never retain projected coordinates.
(function (root) {
  'use strict';
  function create(options) {
    var { ctx, S, byId, HUB, sx, sy, alpha, colorHidden, iskTier, rainbowHue, rainbowFill,
      rainbowCol, goldFill, sparkle, shineLater } = options;

    function land(state, P, visible, k) {
      // coalition land: a soft disc per held system in its coalition's colour; overlaps read as territory
      if (state.mode === 'coal') {
        var gr = Math.max(6, 6 * k);
        ctx.save();
        for (var q = 0; q < visible.length; q++) {
          var cs = visible[q];
          if (!cs.sov || !cs.sov.a || colorHidden(cs)) continue;
          ctx.globalAlpha = cs.sov.a.coal ? P.land[0] : P.land[1];
          ctx.fillStyle = cs.sov.a.coal ? cs.sov.a.coal.color : P.neutral;
          ctx.beginPath(); ctx.arc(sx(cs), sy(cs), gr, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    function activity(state, P, visible, vis, sel, rad, pochMax, camps, incs) {
      // Pochven exits
      ctx.save();
      if (state.layers.poch) {
        visible.forEach(function (s) {
          if (!s.pochChance || s.poch) return;
          var q = s.pochChance / pochMax;
          ctx.strokeStyle = alpha(P.poch, 0.3 + 0.7 * q); ctx.lineWidth = 1 + 2 * q;
          ctx.beginPath(); ctx.arc(sx(s), sy(s), rad + 3 + 4 * q, 0, Math.PI * 2); ctx.stroke();
        });
      }
      var pochLines = sel && sel.pochCands ? sel.pochCands.map(function (c) { return [sel.i, c]; })
        : sel && state.layers.poch && sel.pochFrom.length ? sel.pochFrom.map(function (p) { return [p, sel.i]; }) : [];
      if (pochLines.length) {
        ctx.setLineDash([4, 4]); ctx.lineWidth = 1.3; ctx.strokeStyle = alpha(P.poch, 0.6);
        pochLines.forEach(function (l) { ctx.beginPath(); ctx.moveTo(sx(S[l[0]]), sy(S[l[0]])); ctx.lineTo(sx(S[l[1]]), sy(S[l[1]])); ctx.stroke(); });
        ctx.setLineDash([]); ctx.lineWidth = 2; ctx.strokeStyle = P.poch;
        pochLines.forEach(function (l) { var x = S[l[1]]; ctx.beginPath(); ctx.arc(sx(x), sy(x), rad + 4, 0, Math.PI * 2); ctx.stroke(); });
      }
      ctx.restore();

      // sovereignty fights
      if (state.layers.camp) {
        ctx.save(); ctx.strokeStyle = P.camp; ctx.lineWidth = 2;
        camps.forEach(function (c) {
          var s = S[c.i]; if (!vis(s)) return;
          var x = sx(s), y = sy(s), r = rad + 6;
          ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.stroke();
        });
        ctx.restore();
      }

      // incursions: a dashed ring on each infested system, a solid one on the staging system
      if (state.layers.inc && incs.length) {
        ctx.save(); ctx.strokeStyle = P.inc;
        incs.forEach(function (c) {
          c.sys.forEach(function (i) {
            var s = S[i]; if (!vis(s)) return;
            var st = i === c.i;
            ctx.lineWidth = st ? 2.2 : 1.3; ctx.setLineDash(st ? [] : [3, 2]);
            ctx.beginPath(); ctx.arc(sx(s), sy(s), rad + (st ? 6 : 4), 0, Math.PI * 2); ctx.stroke();
          });
          if (c.sys.indexOf(c.i) < 0 && vis(S[c.i])) { ctx.lineWidth = 2.2; ctx.setLineDash([]); ctx.beginPath(); ctx.arc(sx(S[c.i]), sy(S[c.i]), rad + 6, 0, Math.PI * 2); ctx.stroke(); }
        });
        ctx.restore();
      }
    }

    function assets(state, P, vis, rad, asSpots) {
      // my assets: a square per system, larger with more ISK; amber below a billion, its own colour from 1B,
      // a glowing gold frame with sparkles from 100B, a larger rainbow frame with a neon glow from 1T; values labelled above
      var asTags = [];
      if (state.layers.assets && asSpots.length) {
        ctx.save(); ctx.lineWidth = 1.5;
        asSpots.forEach(function (a) {
          var s = S[a.i]; if (!vis(s)) return;
          var x = sx(s), y = sy(s), r = rad + 3 + Math.min(6, Math.max(0, Math.log10(a.v / 1e6)) * 1.5), tier = iskTier(a.v);
          if (tier === 't') {
            var tn = performance.now(), hue = rainbowHue(tn), rb = rainbowFill(x - r, y - r, x + r, y + r, tn);
            r += 3;
            ctx.save(); ctx.shadowColor = rainbowCol(hue + 60, 0.95); ctx.shadowBlur = 22;
            ctx.fillStyle = rainbowCol(hue + 180, 0.2); ctx.strokeStyle = rb; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.rect(x - r, y - r, r * 2, r * 2); ctx.fill(); ctx.stroke();
            ctx.shadowColor = rainbowCol(hue + 240, 0.9); ctx.shadowBlur = 14; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.rect(x - r - 5, y - r - 5, r * 2 + 10, r * 2 + 10); ctx.stroke();
            ctx.restore();
            sparkle(x, y, r + 4, tn, P.spark);
            shineLater();
          } else if (tier === 'h') {
            var th = performance.now(), gd = goldFill(x - r, y - r, x + r, y + r);
            ctx.save(); ctx.shadowColor = P.iskGlow; ctx.shadowBlur = 12;
            ctx.fillStyle = alpha(P.iskH[1], 0.22); ctx.strokeStyle = gd; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.rect(x - r, y - r, r * 2, r * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
            ctx.strokeStyle = gd; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.rect(x - r - 4, y - r - 4, r * 2 + 8, r * 2 + 8); ctx.stroke();
            ctx.lineWidth = 1.5;
            sparkle(x, y, r + 2, th, P.iskH[0]);
            shineLater();
          } else {
            var c = tier === 'b' ? P.iskB : P.amber;
            ctx.strokeStyle = c; ctx.fillStyle = alpha(c, 0.16);
            ctx.beginPath(); ctx.rect(x - r, y - r, r * 2, r * 2); ctx.fill(); ctx.stroke();
          }
          asTags.push(a);
        });
        ctx.restore();
      }
      return asTags;
    }

    function wormholes(state, vis, rad, links, tur, chainX, chainT) {
      // wormhole links
      ctx.save();
      ctx.setLineDash([5, 4]); ctx.lineWidth = 1.3; ctx.strokeStyle = alpha(HUB.turnur.color, 0.55);
      links.forEach(function (w) {
        if (w.i == null || w.hub !== 'turnur' || tur == null) return;
        ctx.beginPath(); ctx.moveTo(sx(S[tur]), sy(S[tur])); ctx.lineTo(sx(S[w.i]), sy(S[w.i])); ctx.stroke();
      });
      ctx.setLineDash([]);
      links.forEach(function (w) {
        if (w.i == null || !vis(S[w.i])) return;
        ctx.strokeStyle = HUB[w.hub].color; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(sx(S[w.i]), sy(S[w.i]), rad + 4, 0, Math.PI * 2); ctx.stroke();
      });
      // chain tab: dashed tunnels between k-space systems joined through it, a double ring on its exits
      if (state.layers.chain && chainX.length) {
        ctx.setLineDash([2, 4]); ctx.lineWidth = 1.6; ctx.strokeStyle = alpha(HUB.chain.color, 0.75);
        chainT.forEach(function (c) {
          var a = S[byId[c.a]], b = S[byId[c.b]];
          if (!vis(a) && !vis(b)) return;
          ctx.beginPath(); ctx.moveTo(sx(a), sy(a)); ctx.lineTo(sx(b), sy(b)); ctx.stroke();
        });
        ctx.setLineDash([]); ctx.strokeStyle = HUB.chain.color;
        chainX.forEach(function (i) {
          if (!vis(S[i])) return;
          ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(sx(S[i]), sy(S[i]), rad + 7, 0, Math.PI * 2); ctx.stroke();
          ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(sx(S[i]), sy(S[i]), rad + 10, 0, Math.PI * 2); ctx.stroke();
        });
      }
      ctx.restore();
    }

    function jumps(state, P) {
      // jump drive paths: the other choice faint, the chosen one on top
      if (state.hopsAlt && state.hopsAlt.length > 1) {
        ctx.save();
        ctx.strokeStyle = alpha(P.amber, 0.38); ctx.lineWidth = 1.5; ctx.setLineDash([2, 4]);
        ctx.beginPath();
        state.hopsAlt.forEach(function (i, n) { var s = S[i]; if (n) ctx.lineTo(sx(s), sy(s)); else ctx.moveTo(sx(s), sy(s)); });
        ctx.stroke();
        ctx.restore();
      }
      var gl = state.cp && state.cp.gate ? state.cp.gate.path : null;
      if (gl && gl.length > 1) {
        ctx.save();
        ctx.strokeStyle = P.amber; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
        ctx.beginPath();
        gl.forEach(function (i, n) { var s = S[i]; if (n) ctx.lineTo(sx(s), sy(s)); else ctx.moveTo(sx(s), sy(s)); });
        ctx.stroke();
        ctx.restore();
      }
      if (state.hops && state.hops.length > 1) {
        ctx.save();
        ctx.strokeStyle = P.amber; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
        ctx.beginPath();
        state.hops.forEach(function (i, n) { var s = S[i]; if (n) ctx.lineTo(sx(s), sy(s)); else ctx.moveTo(sx(s), sy(s)); });
        ctx.stroke();
        ctx.setLineDash([]);
        state.hops.forEach(function (i) {
          ctx.beginPath(); ctx.arc(sx(S[i]), sy(S[i]), 6, 0, Math.PI * 2);
          ctx.fillStyle = alpha(P.amber, 0.22); ctx.fill();
          ctx.strokeStyle = P.amber; ctx.lineWidth = 1.5; ctx.stroke();
        });
        ctx.restore();
      }
    }

    function pilot(P, rad, vis, tags, i, name) {
      if (i < 0 || !vis(S[i])) return;
      var x = sx(S[i]), y = sy(S[i]), r = rad + 7;
      var shape = function () { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); };
      ctx.save();
      shape(); ctx.strokeStyle = P.bg; ctx.lineWidth = 5; ctx.stroke();
      shape(); ctx.strokeStyle = P.accent; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.restore();
      tags.push([S[i], name, P.accent, -r - 9]);
    }
    return { land, activity, assets, wormholes, jumps, pilot };
  }

  var api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCMapLayers = api;
}(typeof window !== 'undefined' ? window : this));
