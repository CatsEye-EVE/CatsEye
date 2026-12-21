// Geometry shared by the map layers. Systems stay in data order and keep their live fields.
(function (root) {
  'use strict';

  function create(systems, gates) {
    var byX = systems.slice().sort(function (a, b) { return a.x - b.x; });
    var visible = [], mask = new Uint8Array(systems.length);
    var k, ox, oy, width, height, path;

    function trace(target) {
      for (var g = 0; g < gates.length; g += 2) {
        var from = gates[g], to = gates[g + 1];
        if (!mask[from] && !mask[to]) continue;
        var a = systems[from], b = systems[to];
        target.moveTo(a.x * k + ox, a.y * k + oy);
        target.lineTo(b.x * k + ox, b.y * k + oy);
      }
    }

    // A single reusable frame. Positions are CSS pixels, with DPR and style applied at stroke time.
    var frame = {
      visible: visible,
      vis: function (s) { return !!mask[s.i]; },
      strokeGates: function (ctx) {
        if (typeof Path2D === 'function') {
          if (!path) { path = new Path2D(); trace(path); }
          ctx.stroke(path);
        } else {
          ctx.beginPath();
          trace(ctx);
          ctx.stroke();
        }
      }
    };

    function project(view, w, h) {
      if (view.k === k && view.ox === ox && view.oy === oy && w === width && h === height) return frame;
      k = view.k; ox = view.ox; oy = view.oy; width = w; height = h;
      path = null;
      visible.length = 0;
      for (var i = 0; i < systems.length; i++) {
        var s = systems[i], x = s.x * k + ox, y = s.y * k + oy;
        var inside = x > -40 && x < w + 40 && y > -40 && y < h + 40;
        mask[i] = inside;
        if (inside) visible.push(s);
      }
      return frame;
    }

    // The pointer may arrive after a camera change but before the next paint.
    function pick(view, px, py) {
      var lo = 0, hi = byX.length, best = -1, bd = 16 * 16;
      if (view.k > 0) {
        while (lo < hi) {
          var mid = (lo + hi) >>> 1;
          if (byX[mid].x * view.k + view.ox - px <= -16) lo = mid + 1;
          else hi = mid;
        }
      }
      for (var i = lo; i < byX.length; i++) {
        var s = byX[i], dx = s.x * view.k + view.ox - px;
        if (view.k > 0 && dx >= 16) break;
        var dy = s.y * view.k + view.oy - py, d = dx * dx + dy * dy;
        if (d < bd || (d === bd && s.i < best)) { bd = d; best = s.i; }
      }
      return best;
    }
    return { project: project, pick: pick };
  }

  // Test only labels in intersecting horizontal strips. Clamp distant off-screen
  // coordinates to the outer strips and always use exact bounds for the decision.
  function labels() {
    var strips = new Map();
    function strip(y) { return Math.max(-1, Math.min(512, Math.floor(y / 32))); }
    function reserve(r) {
      for (var n = strip(r[1]), last = strip(r[3]); n <= last; n++) {
        if (!strips.has(n)) strips.set(n, []);
        strips.get(n).push(r);
      }
    }
    function place(r) {
      for (var n = strip(r[1]), last = strip(r[3]); n <= last; n++) {
        var row = strips.get(n);
        if (!row) continue;
        for (var i = 0; i < row.length; i++) {
          var p = row[i];
          if (r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]) return false;
        }
      }
      reserve(r);
      return true;
    }
    return { reset: function () { strips.clear(); }, place: place, reserve: reserve };
  }

  var api = { create: create, labels: labels };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCViewport = api;
}(typeof window !== 'undefined' ? window : this));
