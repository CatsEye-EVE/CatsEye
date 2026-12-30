// Map overlays use the current frame and palette. Never retain projected coordinates.
(function (root) {
  'use strict';
  function create(options) {
    var { ctx, S, byId, HUB, sx, sy, alpha, colorHidden, sectorOff, iskTier, rainbowHue, rainbowFill,
      rainbowCol, goldFill, sparkle, shineLater,
      PIRATES, FW_ORDER, FWC, FW_FOE, INS_CORR, INS_SUPP, fightOf, hugeFight, warRows, gangsShown,
      gangLabel, followTrail, FLASH_MS, TRAIL_MAX, FOLLOWC, draw } = options;

    function land(state, P, visible, k) {
      // coalition land: a soft disc per held system in its coalition's colour; overlaps read as territory
      if (state.mode === 'coal') {
        var gr = Math.max(6, 6 * k);
        ctx.save();
        for (var q = 0; q < visible.length; q++) {
          var cs = visible[q];
          if (!cs.sov || !cs.sov.a || colorHidden(cs) || (state.layers.station && !(cs.st > 0)) || sectorOff(cs)) continue;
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
          if (!s.pochChance || s.poch || sectorOff(s)) return;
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
          var s = S[c.i]; if (!vis(s) || sectorOff(s)) return;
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
            var s = S[i]; if (!vis(s) || sectorOff(s)) return;
            var st = i === c.i;
            ctx.lineWidth = st ? 2.2 : 1.3; ctx.setLineDash(st ? [] : [3, 2]);
            ctx.beginPath(); ctx.arc(sx(s), sy(s), rad + (st ? 6 : 4), 0, Math.PI * 2); ctx.stroke();
          });
          if (c.sys.indexOf(c.i) < 0 && vis(S[c.i]) && !sectorOff(S[c.i])) { ctx.lineWidth = 2.2; ctx.setLineDash([]); ctx.beginPath(); ctx.arc(sx(S[c.i]), sy(S[c.i]), rad + 6, 0, Math.PI * 2); ctx.stroke(); }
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

    // FW mode marks: militia fights (red ring now, dashed amber within the hour), VP change, insurgency suppression and FOB
    function fwOverlay(P, rad, visible, state, fwFight) {
      var insV = state.fwView === 'ins', side = insV ? PIRATES : FW_ORDER;
      visible.forEach(function (s) {
        if (sectorOff(s)) return;
        var x = sx(s), y = sy(s), r0 = insV ? (s.ins ? rad * (1 + 0.2 * s.ins.cs) : rad * 0.75) : s.fwx ? rad * (1 + Math.min(1, s.fwx[3] / 100)) : rad * 0.75;
        if (insV && s.ins) {
          if (s.ins.ss > 0) {
            ctx.strokeStyle = alpha(INS_SUPP, 0.45 + 0.11 * s.ins.ss); ctx.lineWidth = 0.8 + 0.4 * s.ins.ss;
            ctx.beginPath(); ctx.arc(x, y, r0 + 1.5 + 0.35 * s.ins.ss, 0, Math.PI * 2); ctx.stroke();
          }
          if (s.ins.c.origin === s.i) {
            var d = r0 + 6;
            ctx.strokeStyle = INS_CORR; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); ctx.stroke();
          }
        }
        if (!insV && s.fwx && s.fwd && Math.abs(s.fwd) >= 10) {   // 0.1 % or more since the previous snapshot
          var up = s.fwd > 0, c = up ? FWC[FW_FOE[s.fwx[0]]] : FWC[s.fwx[0]], r = Math.max(3.2, Math.min(5, rad * 0.9));
          var tx = x - r0 - r - 1.5, ty = y - r0 - r * 0.2;
          ctx.beginPath();
          if (up) { ctx.moveTo(tx, ty - r); ctx.lineTo(tx + r * 0.9, ty + r * 0.6); ctx.lineTo(tx - r * 0.9, ty + r * 0.6); }
          else { ctx.moveTo(tx, ty + r); ctx.lineTo(tx + r * 0.9, ty - r * 0.6); ctx.lineTo(tx - r * 0.9, ty - r * 0.6); }
          ctx.closePath(); ctx.fillStyle = c || P.ink; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = P.bg; ctx.stroke();
        }
        var f = fwFight[s.i] && fightOf(s.i);
        if (f && side.some(function (q) { return f.sides[q]; })) {
          var hot = f.status === 'hot', rr = r0 + (hot ? 4.5 : 3.5);
          ctx.save();
          if (hot && P.glow) { ctx.shadowColor = alpha(P.alarm, 0.7); ctx.shadowBlur = 6; }
          ctx.strokeStyle = hot ? P.alarm : alpha(P.amber, 0.85); ctx.lineWidth = hot ? 2.2 : 1.4;
          if (!hot) ctx.setLineDash([3, 2]);
          ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      });
    }

    // a gold ring and four glints turning around a fight over HUGE_FIGHT; still when the system asks for less motion
    function glitter(P, x, y, r, tnow) {
      var still = matchMedia('(prefers-reduced-motion: reduce)').matches, ph = still ? 0.125 : (tnow % 2400) / 2400;
      ctx.strokeStyle = P.amber; ctx.lineWidth = 2;
      ctx.globalAlpha = still ? 0.9 : 0.55 + 0.45 * Math.sin(ph * Math.PI * 4);
      ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      for (var n = 0; n < 4; n++) {
        var a = (n / 4 + ph / 4) * Math.PI * 2, gx = x + Math.cos(a) * (r + 10), gy = y + Math.sin(a) * (r + 10);
        var g = still ? 4 : 2.5 + 3 * Math.abs(Math.sin((ph * 2 + n / 4) * Math.PI));
        ctx.globalAlpha = still ? 0.9 : 0.5 + 0.5 * Math.abs(Math.sin((ph * 2 + n / 4) * Math.PI));
        ctx.beginPath(); ctx.moveTo(gx - g, gy); ctx.lineTo(gx + g, gy); ctx.moveTo(gx, gy - g); ctx.lineTo(gx, gy + g); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    }
    function liveOverlay(P, rad, vis, tags, state, war, gangSel, flash, follows, feed) {
      var now = Date.now(), tnow = performance.now(), anim = false, huge = false;
      ctx.save();
      if (state.layers.kills) {
        Object.keys(war.bySys).forEach(function (key) {
          var i = +key, s = S[i], b = war.bySys[key];
          if (!vis(s) || sectorOff(s)) return;
          var age = Math.min(1, (now - b.last) / 3600000), r = Math.max(2, rad * 0.7) + Math.min(8, Math.log(1 + b.isk / 1e7) * 1.1);
          ctx.globalAlpha = 0.2 + 0.55 * (1 - age);
          ctx.fillStyle = age < 0.17 ? P.bad : P.amber;
          ctx.beginPath(); ctx.arc(sx(s), sy(s), r, 0, Math.PI * 2); ctx.fill();
        });
        ctx.globalAlpha = 1;
        war.fights.forEach(function (b) {
          var i = byId[b.sys], s = S[i];
          if (!vis(s) || sectorOff(s)) return;
          var r = 9 + Math.min(12, Math.log(1 + b.ships) * 3);
          ctx.strokeStyle = b.active ? P.alarm : alpha(P.bad, 0.55); ctx.lineWidth = b.active ? 2.2 : 1.2;
          ctx.setLineDash(b.active ? [] : [3, 3]);
          ctx.beginPath(); ctx.arc(sx(s), sy(s), r, 0, Math.PI * 2); ctx.stroke();
          if (hugeFight(b)) { ctx.setLineDash([]); glitter(P, sx(s), sy(s), r, tnow); huge = true; }
          if (b.active) tags.push([s, warRows(b, i), P.bad, -r - 4]);
        });
        ctx.setLineDash([]);
        gangsShown().forEach(function (x) {
          var head = S[byId[x.g.path[x.g.path.length - 1].sys]];
          if (head && x.g.id !== gangSel && sectorOff(head)) return;
          trail(P, x.g.path.map(function (p) { return byId[p.sys]; }), x.color, x.g.id === gangSel, now - x.g.last > 15 * 60000, vis, tags, gangLabel(x.g.pilots));
        });
        Object.keys(flash).forEach(function (key) {
          var age = tnow - flash[key], s = S[+key];
          if (age > FLASH_MS) { delete flash[key]; return; }
          if (!vis(s) || sectorOff(s)) return;
          anim = true;
          var q = age / FLASH_MS;
          ctx.globalAlpha = 1 - q; ctx.strokeStyle = P.alarm; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(sx(s), sy(s), 4 + q * 26, 0, Math.PI * 2); ctx.stroke();
        });
        ctx.globalAlpha = 1;
      } else Object.keys(flash).forEach(function (key) { delete flash[key]; });
      follows.forEach(function (fo) {
        var tr = followTrail(fo.id, feed);
        if (tr.length) trail(P, tr.map(function (h) { return byId[h.sys]; }).slice(-TRAIL_MAX), fo.c || FOLLOWC, false, false, vis, tags, fo.name);
      });
      ctx.restore();
      if (anim) draw();
      else if (huge) shineLater();
    }

    // a path in time order: line, an arrow on the last leg, a dot and a tag at the head
    function trail(P, list, color, strong, old, vis, tags, tag) {
      list = list.filter(function (i, n) { return i != null && (n === 0 || i !== list[n - 1]); });
      if (!list.length) return;
      var head = S[list[list.length - 1]];
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = strong ? 3 : 1.6; ctx.globalAlpha = old && !strong ? 0.55 : 0.9;
      ctx.setLineDash(old && !strong ? [4, 4] : []);
      if (list.length > 1) {
        ctx.beginPath(); ctx.moveTo(sx(S[list[0]]), sy(S[list[0]]));
        for (var n = 1; n < list.length; n++) ctx.lineTo(sx(S[list[n]]), sy(S[list[n]]));
        ctx.stroke();
        var a = S[list[list.length - 2]], x = sx(head), y = sy(head), ang = Math.atan2(y - sy(a), x - sx(a)), r = strong ? 16 : 13;
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * 4, y - Math.sin(ang) * 4);
        ctx.lineTo(x - Math.cos(ang - 0.45) * (r + 4), y - Math.sin(ang - 0.45) * (r + 4));
        ctx.lineTo(x - Math.cos(ang + 0.45) * (r + 4), y - Math.sin(ang + 0.45) * (r + 4));
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1; ctx.strokeStyle = P.bg; ctx.lineWidth = 1.2; ctx.stroke();   // outline keeps it apart from camp marks
        ctx.strokeStyle = color;
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(sx(head), sy(head), strong ? 4.5 : 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = P.bg; ctx.lineWidth = 1.2; ctx.stroke();
      if (vis(head) && tag) tags.push([head, tag, color, 13]);
    }

    return { land, activity, assets, wormholes, jumps, pilot, fwOverlay, liveOverlay };
  }

  var api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCMapLayers = api;
}(typeof window !== 'undefined' ? window : this));
