/* Fight analysis charts (utility tab): one fight read from a game log, or a fleet battle put together from
   several characters' logs (WCPvp.fleet). Plain SVG and HTML, drawn from the numbers app/pvplog.js keeps;
   one pointer handler shows the values under the cursor. window.WCPvpView in a page, module.exports in Node.
   a: {t, esc, num, kNum, pct, dur, clock(ms) -> "21:58:03", quality: () -> 6 hit words} */
(function (root) {
  'use strict';
  var BIN = 5;          // seconds per timeline bin (WCPvp.BIN)
  var W = 640;          // chart width in viewBox units, set from the space the chart gets (a.w) so text stays near 1:1
  function width(a) { W = Math.round(Math.max(480, Math.min(1200, (a && a.w) || 640))); }
  var PAL = 8;          // pilot colours --pv1..--pv8 (map.css); the rest share --pv0
  var MARK_KINDS = ['scram', 'point', 'jam', 'neut', 'nos'];

  function sum(a) { return a.reduce(function (s, v) { return s + v; }, 0); }
  function attr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

  // ---------- scales ----------
  // a round step that gives about n ticks up to max
  function niceStep(max, n) {
    var raw = max / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }
  function niceMax(max) { if (max <= 0) return 1; var s = niceStep(max, 3); return Math.ceil(max / s) * s; }
  // seconds between time ticks, about six across
  function timeStep(secs) {
    var c = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
    for (var i = 0; i < c.length; i++) if (secs / c[i] <= 7) return c[i];
    return 7200;
  }
  function mmss(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  // ---------- pieces ----------
  function tile(label, value, sub, cls) {
    return '<div class="pv-tile' + (cls ? ' ' + cls : '') + '"><span class="pv-tile-l">' + label + '</span><b class="pv-tile-v">' + value + '</b>' +
      (sub ? '<span class="pv-tile-s">' + sub + '</span>' : '') + '</div>';
  }
  function h3(a, key, extra) { return '<h3 class="pv-h">' + a.esc(a.t(key)) + (extra ? ' <span class="note">' + extra + '</span>' : '') + '</h3>'; }

  /* time chart: rows [{cls, label, vals: per bin (already per second)}], start ms; marks [{t, end, dir, fx, who}] */
  function timeChart(a, rows, start, nb, marks) {
    var H = 168, top = 10, bot = 22, left = 44, right = 8, ph = H - top - bot, pw = W - left - right;
    var max = 0;
    rows.forEach(function (r) { r.vals.forEach(function (v) { if (v > max) max = v; }); });
    var ymax = niceMax(max), ystep = niceStep(ymax, 3), secs = nb * BIN, tstep = timeStep(secs);
    var x = function (s) { return left + (nb > 1 ? s / ((nb - 1) * BIN) : 0.5) * pw; };
    var y = function (v) { return top + ph - v / ymax * ph; };
    var g = '';
    for (var v = 0; v <= ymax + 1e-9; v += ystep) {
      g += '<line class="pv-grid" x1="' + left + '" x2="' + (W - right) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/>' +
        '<text class="pv-ax" x="' + (left - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">' + a.esc(a.kNum(v)) + '</text>';
    }
    for (var s = 0; s <= (nb - 1) * BIN + 1e-9; s += tstep) {
      g += '<text class="pv-ax" x="' + x(s).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + mmss(s) + '</text>';
    }
    rows.forEach(function (r) {
      var pts = r.vals.map(function (val, i) { return x(i * BIN).toFixed(1) + ',' + y(val).toFixed(1); });
      if (nb === 1) pts = [left + ',' + y(r.vals[0]).toFixed(1), (W - right) + ',' + y(r.vals[0]).toFixed(1)];
      var first = pts[0].split(',')[0], last = pts[pts.length - 1].split(',')[0];
      g += '<path class="pv-area ' + r.cls + '" d="M' + first + ',' + y(0) + 'L' + pts.join('L') + 'L' + last + ',' + y(0) + 'Z"/>' +
        '<polyline class="pv-line ' + r.cls + '" points="' + pts.join(' ') + '"/>';
    });
    g += '<line class="pv-base" x1="' + left + '" x2="' + (W - right) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>' +
      '<line class="pv-cross" x1="0" x2="0" y1="' + top + '" y2="' + (top + ph) + '" hidden/>';
    // tackle, jams and capacitor warfare under the chart: on me (upper lane), by me (lower lane)
    var lanes = '', lh = 0;
    if (marks && marks.length) {
      var LH = 9, gap = 3;
      lh = LH * 2 + gap + 6;
      ['in', 'out'].forEach(function (dir, k) {
        var yy = H + 4 + k * (LH + gap);
        lanes += '<text class="pv-ax" x="' + (left - 6) + '" y="' + (yy + LH - 1) + '" text-anchor="end">' + a.esc(a.t(dir === 'in' ? 'pvp.did' : 'pvp.got')) + '</text>' +
          '<rect class="pv-lane" x="' + left + '" y="' + yy + '" width="' + pw + '" height="' + LH + '"/>';
        marks.filter(function (m) { return m.dir === dir; }).forEach(function (m) {
          var x0 = x(Math.max(0, (m.t - start) / 1000)), x1 = x(Math.max(0, (m.end - start) / 1000) + BIN);
          lanes += '<rect class="pv-mark fx-' + m.fx + '" x="' + x0.toFixed(1) + '" y="' + yy + '" width="' + Math.max(3, x1 - x0).toFixed(1) + '" height="' + LH + '">' +
            '<title>' + a.esc(a.t('pvp.fx.' + m.fx) + ' · ' + m.who + ' · ' + mmss((m.t - start) / 1000)) + '</title></rect>';
        });
      });
    }
    var data = { s: start, n: nb, l: left, w: pw, r: rows.map(function (r) { return [r.label, r.cls, r.vals.map(Math.round)]; }) };
    var kinds = marks ? MARK_KINDS.filter(function (k) { return marks.some(function (m) { return m.fx === k; }); }) : [];
    return '<div class="pv-chart" data-pv="' + attr(JSON.stringify(data)) + '">' +
      '<svg viewBox="0 0 ' + W + ' ' + (H + lh) + '" role="img" aria-label="' + attr(a.t('pvp.dpsChart')) + '">' + g + lanes + '</svg>' +
      '<div class="pv-tip" hidden></div></div>' +
      '<div class="pv-key">' + rows.map(function (r) { return '<span><i class="' + r.cls + '"></i>' + a.esc(r.label) + '</span>'; }).join('') +
      kinds.map(function (k) { return '<span><i class="pv-sq fx-' + k + '"></i>' + a.esc(a.t('pvp.fx.' + k)) + '</span>'; }).join('') + '</div>';
  }

  /* horizontal bars: [{name, sub, n, segs: [{cls, n, tip}], tip}], cls of a plain bar; the longest fills the row */
  function bars(a, rows, cls, total) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.n; }).concat(1));
    return '<ul class="pv-bars">' + rows.map(function (r) {
      var w = r.n / max * 100, inner = r.segs ? r.segs.filter(function (s) { return s.n > 0; }).map(function (s) {
        return '<i class="' + s.cls + '" style="width:' + (s.n / (r.n || 1) * 100).toFixed(2) + '%"' + (s.tip ? ' title="' + attr(s.tip) + '"' : '') + '></i>';
      }).join('') : '<i class="' + cls + '" style="width:100%"></i>';
      return '<li><div class="pv-bar-l"><span class="pv-bar-n">' + r.name + '</span>' + (r.sub ? '<span class="note">' + r.sub + '</span>' : '') + '</div>' +
        '<div class="pv-bar-t"><span class="pv-bar"' + (r.tip ? ' title="' + attr(r.tip) + '"' : '') + ' style="width:' + Math.max(0.5, w).toFixed(2) + '%">' + inner + '</span></div>' +
        '<div class="pv-bar-v"><b>' + a.esc(a.kNum(r.n)) + '</b>' + (total ? '<span class="note">' + a.esc(a.pct(r.n / total)) + '</span>' : '') + '</div></li>';
    }).join('') + '</ul>';
  }

  // hit quality as one 100% bar per side, the miss share in grey
  function quality(a, f) {
    var words = a.quality();
    function row(label, side, cls) {
      var shots = side.hits + side.miss;
      if (!shots) return '';
      var unknown = side.hits - sum(side.q);
      var segs = side.q.map(function (c, i) { return { c: c, cls: cls + ' q' + i, tip: words[i] }; })
        .concat([{ c: unknown, cls: cls + ' qu', tip: a.t('pvp.hit') }, { c: side.miss, cls: 'qm', tip: a.t('pvp.miss') }]);
      return '<div class="pv-q-row"><span class="pv-q-l">' + a.esc(label) + '</span><span class="pv-qbar">' + segs.filter(function (s) { return s.c > 0; }).map(function (s) {
        return '<i class="' + s.cls + '" style="width:' + (s.c / shots * 100).toFixed(2) + '%" title="' + attr(s.tip + ' ' + a.num(s.c) + ' (' + a.pct(s.c / shots) + ')') + '"></i>';
      }).join('') + '</span><span class="pv-q-v"><b>' + a.esc(a.pct(side.hits / shots)) + '</b><span class="note">' + a.esc(a.t('pvp.shots', a.num(shots))) + '</span></span></div>';
    }
    var h = row(a.t('pvp.qMine'), f.out, 'qo') + row(a.t('pvp.qTheirs'), f.in, 'qi');
    if (!h) return '';
    return h3(a, 'pvp.quality') + h + '<div class="pv-key">' + words.map(function (w, i) { return '<span><i class="qo q' + i + '"></i>' + a.esc(w) + '</span>'; }).join('') +
      '<span><i class="qm"></i>' + a.esc(a.t('pvp.miss')) + '</span></div>';
  }

  function tags(a, m) {
    return MARK_KINDS.filter(function (k) { return m[k]; }).map(function (k) {
      return '<span class="pvp-tag fx-' + k + '">' + a.esc(a.t('pvp.fx.' + k)) + '</span>';
    }).join('');
  }
  // a.foe: the page can analyse a pilot (app/map.js)
  function foeName(a, x) { return (a.foe && x.player ? '<button type="button" class="link pv-foe" data-pvfoe="' + attr(x.name) + '" title="' + attr(a.t('pvp.foe')) + '">' + a.esc(x.name) + '</button>' : a.esc(x.name)) + (x.tick ? ' <span class="note">[' + a.esc(x.tick) + ']</span>' : ''); }

  function layerText(a, r) {
    return ['shield', 'armor', 'hull', 'cap'].filter(function (k) { return r[k]; }).map(function (k) {
      return a.esc(a.t('pvp.layer.' + k)) + ' ' + a.esc(a.kNum(r[k])) + (k === 'cap' ? ' GJ' : '');
    }).join(' · ');
  }

  /* ---------- one fight ---------- */
  function fight(a, f) {
    width(a);
    var o = f.out, n = f.in, so = o.hits + o.miss, si = n.hits + n.miss, both = o.dmg + n.dmg;
    var foes = f.foes.filter(function (x) { return x.dealt || x.taken || Object.keys(x.did).length || Object.keys(x.got).length; });
    var h = '<div class="pv-tiles">' +
      tile(a.esc(a.t('pvp.dealt')), a.esc(a.kNum(o.dmg)), a.esc(a.t('pvp.dpsLine', a.kNum(o.dps), a.kNum(o.peak))), 'out') +
      tile(a.esc(a.t('pvp.taken')), a.esc(a.kNum(n.dmg)), a.esc(a.t('pvp.dpsLine', a.kNum(n.dps), a.kNum(n.peak))), 'in') +
      tile(a.esc(a.t('pvp.dur')), a.esc(a.dur(f.secs)), a.esc(a.t('pvp.foesN', foes.length))) +
      tile(a.esc(a.t('pvp.hitrate')), so ? a.esc(a.pct(o.hits / so)) : '–', si ? a.esc(a.t('pvp.theirRate', a.pct(n.hits / si))) : '') + '</div>';
    if (both) {
      h += '<div class="pv-balance" title="' + attr(a.t('pvp.dealt') + ' ' + a.pct(o.dmg / both) + ' · ' + a.t('pvp.taken') + ' ' + a.pct(n.dmg / both)) + '">' +
        '<i class="out" style="width:' + (o.dmg / both * 100).toFixed(2) + '%"></i><i class="in" style="width:' + (n.dmg / both * 100).toFixed(2) + '%"></i></div>' +
        '<p class="note pv-balance-l">' + a.esc(a.t('pvp.balance', a.pct(o.dmg / both))) + '</p>';
    }
    var reps = f.bins.some(function (b) { return b[2]; }), rows = [
      { cls: 'out', label: a.t('pvp.dealt'), vals: f.bins.map(function (b) { return b[0] / BIN; }) },
      { cls: 'in', label: a.t('pvp.taken'), vals: f.bins.map(function (b) { return b[1] / BIN; }) }];
    if (reps) rows.push({ cls: 'rep', label: a.t('pvp.repsIn'), vals: f.bins.map(function (b) { return b[2] / BIN; }) });
    h += h3(a, 'pvp.dpsChart') + timeChart(a, rows, f.start, f.bins.length, f.marks);

    var hitTargets = f.foes.filter(function (x) { return x.dealt > 0; }).sort(function (p, q) { return q.dealt - p.dealt; });
    var hitBy = f.foes.filter(function (x) { return x.taken > 0; }).sort(function (p, q) { return q.taken - p.taken; });
    var cols = '';
    if (hitTargets.length) {
      cols += '<div>' + h3(a, 'pvp.targets') + bars(a, hitTargets.slice(0, 8).map(function (x) {
        return { name: foeName(a, x), sub: x.ships.length ? a.esc(x.ships.join(', ')) : '', n: x.dealt };
      }), 'out', o.dmg) + more(a, hitTargets.length - 8) + '</div>';
    }
    if (hitBy.length) {
      cols += '<div>' + h3(a, 'pvp.sources') + bars(a, hitBy.slice(0, 8).map(function (x) {
        return { name: foeName(a, x), sub: x.ships.length ? a.esc(x.ships.join(', ')) : '', n: x.taken };
      }), 'in', n.dmg) + more(a, hitBy.length - 8) + '</div>';
    }
    if (cols) h += '<div class="pv-cols">' + cols + '</div>';
    if (f.weapons.length) {
      var words = a.quality();
      h += h3(a, 'pvp.weapons') + bars(a, f.weapons.slice(0, 8).map(function (w) {
        var shots = w.hits + w.miss;
        return { name: a.esc(w.name), sub: shots ? a.esc(a.t('pvp.hitLine', a.pct(w.hits / shots), a.kNum(w.top))) : '', n: w.dmg,
          segs: w.q.map(function (c, i) { return { cls: 'qo q' + i, n: w.dmg * c / (w.hits || 1), tip: words[i] + ' ' + c }; })
            .concat([{ cls: 'qo qu', n: w.dmg * (w.hits - sum(w.q)) / (w.hits || 1) }]) };
      }), 'out', o.dmg);
    }
    h += quality(a, f);
    var hostile = f.hostile.filter(function (w) { return w.dmg > 0; });
    if (hostile.length) h += h3(a, 'pvp.hostile') + bars(a, hostile.slice(0, 6).map(function (w) { return { name: a.esc(w.name), n: w.dmg }; }), 'in', n.dmg);
    var ew = foes.filter(function (x) { return Object.keys(x.did).length || Object.keys(x.got).length; });
    if (ew.length) {
      h += h3(a, 'pvp.ewar') + '<ul class="pv-ew">' + ew.slice(0, 10).map(function (x) {
        var did = tags(a, x.did), got = tags(a, x.got);
        return '<li><span class="pv-bar-n">' + foeName(a, x) + '</span>' +
          (did ? '<span class="pvp-tags"><span class="note">' + a.esc(a.t('pvp.did')) + '</span>' + did + '</span>' : '') +
          (got ? '<span class="pvp-tags"><span class="note">' + a.esc(a.t('pvp.got')) + '</span>' + got + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    var rin = layerText(a, f.reps.in), rout = layerText(a, f.reps.out), cap = f.cap, sup = '';
    if (rin) sup += tile(a.esc(a.t('pvp.repsIn')), a.esc(a.kNum(sum(['shield', 'armor', 'hull'].map(function (k) { return f.reps.in[k]; })))), rin + (f.healers.length ? ' · ' + a.esc(f.healers.slice(0, 3).map(function (x) { return x.name; }).join(', ')) : ''), 'rep');
    if (rout) sup += tile(a.esc(a.t('pvp.repsOut')), a.esc(a.kNum(sum(['shield', 'armor', 'hull'].map(function (k) { return f.reps.out[k]; })))), rout, 'rep');
    if (cap.neutIn || cap.nosIn) sup += tile(a.esc(a.t('pvp.capIn')), a.esc(a.num(cap.neutIn + cap.nosIn)) + ' GJ', '');
    if (cap.neutOut || cap.nosOut) sup += tile(a.esc(a.t('pvp.capOut')), a.esc(a.num(cap.neutOut + cap.nosOut)) + ' GJ', '');
    if (sup) h += h3(a, 'pvp.support') + '<div class="pv-tiles">' + sup + '</div>';
    return h;
  }
  function more(a, k) { return k > 0 ? '<p class="note">' + a.esc(a.t('pvp.more', k)) + '</p>' : ''; }

  /* ---------- fleet battle ---------- */
  function pc(i) { return 'pv' + (i < PAL ? i + 1 : 0); }
  function pilotSegs(a, b, by) {
    return by.map(function (v, i) { return { cls: pc(i), n: v, tip: b.pilots[i].name + ' ' + a.kNum(v) }; });
  }
  function battle(a, b) {
    width(a);
    var opp = b.targets.concat(b.sources).map(function (x) { return x.name; }).filter(function (x, i, arr) { return arr.indexOf(x) === i; });
    var shots = sum(b.pilots.map(function (p) { return p.hits + p.miss; })), hits = sum(b.pilots.map(function (p) { return p.hits; }));
    var h = '<div class="pv-tiles">' +
      tile(a.esc(a.t('pvp.dealt')), a.esc(a.kNum(b.out.dmg)), a.esc(a.t('pvp.dpsLine', a.kNum(b.out.dps), a.kNum(b.out.peak))), 'out') +
      tile(a.esc(a.t('pvp.taken')), a.esc(a.kNum(b.in.dmg)), a.esc(a.t('pvp.dpsLine', a.kNum(b.in.dps), a.kNum(b.in.peak))), 'in') +
      tile(a.esc(a.t('pvp.dur')), a.esc(a.dur(b.secs)), a.esc(a.t('pvp.sides', b.pilots.length, opp.length))) +
      tile(a.esc(a.t('pvp.hitrate')), shots ? a.esc(a.pct(hits / shots)) : '–', a.esc(a.t('pvp.fleetAvg'))) + '</div>';
    var nb = b.bins.length;
    h += h3(a, 'pvp.dpsChart') + timeChart(a, [
      { cls: 'out', label: a.t('pvp.dealt'), vals: b.bins.map(function (x) { return sum(x[1]) / BIN; }) },
      { cls: 'in', label: a.t('pvp.taken'), vals: b.bins.map(function (x) { return sum(x[2]) / BIN; }) }], b.start, nb, null);
    h += h3(a, 'pvp.lanes') + '<p class="note pv-help">' + a.esc(a.t('pvp.laneHelp')) + '</p>' + lanes(a, b);
    // who did what
    h += h3(a, 'pvp.contrib') + '<table class="pv-tab"><thead><tr><th></th><th>' + a.esc(a.t('pvp.dealt')) + '</th><th>' + a.esc(a.t('pvp.taken')) +
      '</th><th class="num">' + a.esc(a.t('pvp.repsOutShort')) + '</th><th class="num">' + a.esc(a.t('pvp.hitrate')) + '</th></tr></thead><tbody>' +
      b.pilots.map(function (p, i) {
        var s = p.hits + p.miss;
        return '<tr><td><span class="pv-dot ' + pc(i) + '"></span>' + a.esc(p.name) + '</td>' +
          '<td>' + cell(a, p.dealt, b.out.dmg, 'out') + '</td><td>' + cell(a, p.taken, b.in.dmg, 'in') + '</td>' +
          '<td class="num">' + (p.repOut ? a.esc(a.kNum(p.repOut)) : '') + '</td><td class="num">' + (s ? a.esc(a.pct(p.hits / s)) : '') + '</td></tr>';
      }).join('') + '</tbody></table>';
    var cols = '';
    if (b.targets.length) {
      cols += '<div>' + h3(a, 'pvp.focus') + bars(a, b.targets.slice(0, 10).map(function (x) {
        return { name: foeName(a, x), sub: a.esc((x.ships.length ? x.ships.join(', ') + ' · ' : '') + a.t('pvp.shooters', x.count) + ' · ' + span(x, b.start)), n: x.n, segs: pilotSegs(a, b, x.by) };
      }), '', b.out.dmg) + more(a, b.targets.length - 10) + '</div>';
    }
    if (b.sources.length) {
      cols += '<div>' + h3(a, 'pvp.focusIn') + bars(a, b.sources.slice(0, 8).map(function (x) {
        return { name: foeName(a, x), sub: a.esc((x.ships.length ? x.ships.join(', ') + ' · ' : '') + a.t('pvp.victims', x.count) + ' · ' + span(x, b.start)), n: x.n, segs: pilotSegs(a, b, x.by) };
      }), '', b.in.dmg) + more(a, b.sources.length - 8) + '</div>';
    }
    if (cols) h += '<div class="pv-cols">' + cols + '</div>';
    h += tackle(a, b);
    h += '<div class="pv-key">' + b.pilots.map(function (p, i) { return '<span><i class="' + pc(i) + '"></i>' + a.esc(p.name) + '</span>'; }).join('') + '</div>' +
      '<p class="note pv-rule">' + a.esc(a.t('pvp.fleetRule')) + '</p>';
    return h;
  }
  // who held whom, one row per tackler: bar length = how many of the other side they held
  function tackle(a, b) {
    var rows = b.tackle || [];
    if (!rows.length) return '';
    function list(side, key) {
      var r = rows.filter(function (x) { return x.side === side; });
      if (!r.length) return '';
      return '<div>' + h3(a, key) + bars(a, r.slice(0, 10).map(function (x) {
        var fx = ['scram', 'point'].filter(function (k) { return x.fx[k]; });
        return { name: foeName(a, x) + ' ' + fx.map(function (k) { return '<span class="pvp-tag fx-' + k + '">' + a.esc(a.t('pvp.fx.' + k)) + '</span>'; }).join(' '),
          sub: a.esc((x.ships.length ? x.ships.join(', ') + ' · ' : '') + a.t('pvp.heldOn', x.on.length) + ' · ' + mmss((x.first - b.start) / 1000) + '–' + mmss((x.last - b.start) / 1000) +
            ' · ' + x.on.slice(0, 4).join(', ') + (x.on.length > 4 ? ' …' : '')),
          n: x.on.length, tip: x.on.join(', '), segs: [{ cls: 'fx-' + fx[0], n: x.on.length }] };
      }), '', 0) + more(a, r.length - 10) + '</div>';
    }
    return h3(a, 'pvp.tackle') + '<div class="pv-cols">' + list('them', 'pvp.tackleThem') + list('us', 'pvp.tackleUs') + '</div><p class="note">' + a.esc(a.t('pvp.tackleNote')) + '</p>';
  }
  function span(x, start) { return mmss((x.first - start) / 1000) + '–' + mmss((x.last - start) / 1000); }
  function cell(a, v, total, cls) {
    return '<span class="pv-cell"><span class="pv-mini"><i class="' + cls + '" style="width:' + (total ? v / total * 100 : 0).toFixed(1) + '%"></i></span>' +
      '<b>' + (v ? a.esc(a.kNum(v)) : '0') + '</b></span>';
  }
  // one row per pilot: dealt (upper half) and taken (lower half) per 5 s, darker = more
  function lanes(a, b) {
    var nb = b.bins.length, left = 120, right = 8, RH = 18, gap = 4, pw = W - left - right, bw = pw / nb;
    var maxOut = 1, maxIn = 1;
    b.bins.forEach(function (x) { x[1].forEach(function (v) { maxOut = Math.max(maxOut, v); }); x[2].forEach(function (v) { maxIn = Math.max(maxIn, v); }); });
    var g = '', H = b.pilots.length * (RH + gap) + 18;
    b.pilots.forEach(function (p, i) {
      var y0 = i * (RH + gap);
      g += '<text class="pv-ax pv-lane-n" x="' + (left - 8) + '" y="' + (y0 + RH - 5) + '" text-anchor="end">' + a.esc(p.name.length > 18 ? p.name.slice(0, 17) + '…' : p.name) + '<title>' + a.esc(p.name) + '</title></text>' +
        '<rect class="pv-lane" x="' + left + '" y="' + y0 + '" width="' + pw + '" height="' + RH + '"/>' +
        '<rect class="pv-swatch ' + pc(i) + '" x="' + (left - 5) + '" y="' + y0 + '" width="3" height="' + RH + '"/>';
      b.bins.forEach(function (x, k) {
        var o = x[1][i], n = x[2][i], xx = (left + k * bw).toFixed(1), ww = Math.max(0.8, bw - (nb > 80 ? 0 : 1)).toFixed(1);
        var tip = '<title>' + a.esc(mmss(k * BIN) + ' · ' + p.name + ' · ' + a.t('pvp.dealt') + ' ' + a.kNum(o) + ' · ' + a.t('pvp.taken') + ' ' + a.kNum(n)) + '</title>';
        if (o) g += '<rect class="pv-heat out" x="' + xx + '" y="' + y0 + '" width="' + ww + '" height="' + (RH / 2) + '" style="opacity:' + (0.18 + 0.82 * o / maxOut).toFixed(2) + '">' + tip + '</rect>';
        if (n) g += '<rect class="pv-heat in" x="' + xx + '" y="' + (y0 + RH / 2) + '" width="' + ww + '" height="' + (RH / 2) + '" style="opacity:' + (0.18 + 0.82 * n / maxIn).toFixed(2) + '">' + tip + '</rect>';
      });
      var ht = b.held && b.held[p.name];
      if (ht >= b.start && ht <= b.end + BIN) {
        var hx = (left + (ht - b.start) / BIN / nb * pw).toFixed(1);
        g += '<rect class="pv-held" x="' + hx + '" y="' + (y0 - 1) + '" width="2.5" height="' + (RH + 2) + '"><title>' + a.esc(mmss((ht - b.start) / 1000) + ' · ' + p.name + ' · ' + a.t('pvp.held')) + '</title></rect>';
      }
    });
    var tstep = timeStep(nb * BIN), yb = b.pilots.length * (RH + gap) + 12;
    for (var s = 0; s < nb * BIN; s += tstep) g += '<text class="pv-ax" x="' + (left + s / BIN * bw).toFixed(1) + '" y="' + yb + '" text-anchor="middle">' + mmss(s) + '</text>';
    return '<div class="pv-chart pv-lanes"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + attr(a.t('pvp.lanes')) + '">' + g + '</svg></div>' +
      '<div class="pv-key"><span><i class="out"></i>' + a.esc(a.t('pvp.laneOut')) + '</span><span><i class="in"></i>' + a.esc(a.t('pvp.laneIn')) + '</span>' +
      (b.held && Object.keys(b.held).length ? '<span><i class="pv-sq held"></i>' + a.esc(a.t('pvp.held')) + '</span>' : '') + '</div>';
  }

  /* a small dealt/taken sparkline for a list row */
  function spark(bins, pick) {
    var w = 72, hh = 16, n = bins.length, max = 1;
    var vals = bins.map(function (b) { var v = pick(b); max = Math.max(max, v[0], v[1]); return v; });
    var line = function (k) {
      return vals.map(function (v, i) { return (n > 1 ? i / (n - 1) * w : w / 2).toFixed(1) + ',' + (hh - 1 - v[k] / max * (hh - 2)).toFixed(1); }).join(' ');
    };
    return '<svg class="pv-spark" viewBox="0 0 ' + w + ' ' + hh + '" aria-hidden="true"><polyline class="in" points="' + line(1) + '"/><polyline class="out" points="' + line(0) + '"/></svg>';
  }

  // ---------- the value under the pointer (one listener for every chart) ----------
  var hooked = false;
  function hook(doc, a) {
    if (hooked || !doc) return;
    hooked = true;
    function hide(box) { var tip = box.querySelector('.pv-tip'), cr = box.querySelector('.pv-cross'); if (tip) tip.hidden = true; if (cr) cr.setAttribute('hidden', ''); }
    // a mouse shows the value as it moves; a finger shows it where it taps, and it stays until the next tap
    function show(e) {
      var box = e.target.closest && e.target.closest('.pv-chart[data-pv]');
      doc.querySelectorAll('.pv-chart[data-pv] .pv-tip:not([hidden])').forEach(function (tp) { if (tp.parentNode !== box) hide(tp.parentNode); });
      if (!box) return;
      var d = JSON.parse(box.dataset.pv), svg = box.querySelector('svg'), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      var scale = r.width / vb.width, xv = (e.clientX - r.left) / scale;
      if (xv < d.l - 4 || xv > d.l + d.w + 4) { hide(box); return; }
      var k = d.n > 1 ? Math.round((xv - d.l) / d.w * (d.n - 1)) : 0;
      k = Math.max(0, Math.min(d.n - 1, k));
      var cx = d.l + (d.n > 1 ? k / (d.n - 1) : 0.5) * d.w, cr = box.querySelector('.pv-cross'), tip = box.querySelector('.pv-tip');
      cr.setAttribute('x1', cx); cr.setAttribute('x2', cx); cr.removeAttribute('hidden');
      tip.innerHTML = '<b>' + mmss(k * BIN) + '</b> <span class="note">' + a.esc(a.clock(d.s + k * BIN * 1000)) + '</span>' +
        d.r.map(function (row) { return '<div><i class="' + row[1] + '"></i>' + a.esc(row[0]) + ' <b>' + a.esc(a.kNum(row[2][k])) + '</b> DPS</div>'; }).join('');
      tip.hidden = false;
      var px = cx * scale, tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(r.width - tw, px + 10 > r.width - tw ? px - tw - 10 : px + 10)) + 'px';
    }
    doc.addEventListener('pointermove', show);
    doc.addEventListener('pointerdown', show);
    doc.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') doc.querySelectorAll('.pv-chart[data-pv]').forEach(hide); }, true);
  }

  var WCPvpView = { fight: fight, battle: battle, spark: spark, hook: hook, niceStep: niceStep, niceMax: niceMax, timeStep: timeStep, mmss: mmss };
  if (typeof module === 'object' && module.exports) module.exports = WCPvpView;
  else root.WCPvpView = WCPvpView;
})(typeof window !== 'undefined' ? window : this);
