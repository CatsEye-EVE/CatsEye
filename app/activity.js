/* Sector activity: ships lost in each sector and in the space of the four empires, and the goods traded around the four
   trade hubs, each now against its average of a year (100). window.WCActivity.
   Loaded after the map, never with it: line() draws one line over the map (PC only), board() the display board on the
   first page of Utilities, page() the detail page with the chart of a year, the regions and the monthly report. Members see
   who fights in a region and where (grp/regions.json from tools/build_groups.js, 7 KB, read on that page and by them only).
   Data: data/activity.json (0.6 KB) for the line and the board, data/activity-year.json (6 KB) with the page only;
   both from tools/build_activity.py. Every sector, empire and hub keeps one colour everywhere
   (class s-, f-, h- in app/activity.css); hubs wear the colour of their empire. Players online come from ESI through the map page (api.players). */
(function (root) {
  'use strict';
  var KEY = ['high', 'low', 'null', 'wh', 'pochven'], FAC = ['caldari', 'amarr', 'gallente', 'minmatar'], HUB = { jita: [30000142, 10000002], amarr: [30002187, 10000043], dodixie: [30002659, 10000032], rens: [30002510, 10000030] }, UP = 110, DOWN = 90, HOUR = 3600000, LATE = 4 * 86400000;
  // digits of a display board, 5 x 7 dots
  var FONT = { 0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111', 3: '11111000100010000010000011000101110', 4: '00010001100101010010111110001000010',
    5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100', ' ': '00000000000000000000000000000000000' };
  var api = null, now = null, nowAt = 0, nowP = null, year = null, yearAt = 0, yearP = null, online = null, pick = 'wh', seen = [], regs = null, regsAt = 0, regsP = null, regBad = false, at = 0, named = {}, HOLES = 1;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tone(v) { return v >= UP ? 'up' : v <= DOWN ? 'down' : 'mid'; }
  // an entry of the board: 'high' a sector, 'f.caldari' an empire, 'h.jita' a hub (its system and region in HUB)
  function kind(k) { return k[1] === '.' ? k[0] : 's'; }
  function bare(k) { return k[1] === '.' ? k.slice(2) : k; }
  function css(k) { return kind(k) + '-' + bare(k); }
  function get(d, k) { return (d[{ s: 'sec', f: 'fac', h: 'hub' }[kind(k)]] || {})[bare(k)]; }
  function name(k) { return kind(k) === 'h' ? api.system(HUB[bare(k)][0]) : api.t('act.' + kind(k) + '.' + bare(k)); }
  // m3 in millions, ISK in billions
  function vol(q) { return q >= 1000 ? api.num((q / 1000).toFixed(1)) + 'B' : api.num(q >= 100 ? Math.round(q) : +q.toFixed(1)) + 'M'; }
  function isk(b) { return b >= 1000 ? api.num((b / 1000).toFixed(1)) + 'T' : api.num(b) + 'B'; }
  function diff(a, b) { var d = a - b; return d > 0 ? '▲ ' + d : d < 0 ? '▼ ' + -d : api.t('act.same'); }
  // days as UTC: '2026-12-22' plus n days
  function day(iso, n) { return new Date(Date.parse(iso + 'T00:00:00Z') + (n || 0) * 86400000); }
  function fmt(d, o) { return d.toLocaleDateString(api.locale(), Object.assign({ timeZone: 'UTC' }, o || { month: 'long', day: 'numeric' })); }

  // ---------- data ----------
  function load() {
    if (now && Date.now() - nowAt < HOUR) return Promise.resolve(now);
    return nowP || (nowP = api.site('data/activity.json').then(function (d) {
      if (!d || !d.d || (now && d.d < now.d) || !d.sec || !KEY.every(function (k) { return Array.isArray(d.sec[k]); })) throw new Error('activity.json');
      now = d; nowAt = Date.now(); return d;
    }).catch(function (e) { if (now) return now; throw e; }).finally(function () { nowP = null; }));
  }
  function loadYear() {
    if (year && now && year.d === now.d && Date.now() - yearAt < HOUR) return Promise.resolve(year);
    return yearP || (yearP = api.site('data/activity-year.json').then(function (d) {
      if (!d || !d.sec || (year && d.d < year.d)) throw new Error('activity-year.json');
      if (year && year.mer && (!d.mer || d.mer.m < year.mer.m)) d.mer = year.mer;
      yearAt = Date.now();
      return (year = d);
    }).catch(function (e) { if (year) return year; throw e; }).finally(function () { yearP = null; }));
  }
  function level() { return api.level ? api.level() : 0; }
  function loadRegs() {
    if (regs && Date.now() - regsAt < HOUR) return Promise.resolve(regs);
    return regsP || (regsP = api.site('grp/regions.json').then(function (d) {
      if (!d || !d.r) throw new Error('regions.json');
      regs = d; regsAt = Date.now(); return d;
    }).catch(function (e) { if (regs) return regs; throw e; }).finally(function () { regsP = null; }));
  }
  function players() { return api.players().then(function (n) { if (n != null) online = n; }, function () { /* the last number stays */ }); }

  // ---------- the parts ----------
  function dots(s, on) {
    var h = '', c, i;
    for (c = 0; c < 3; c++) for (i = 0; i < 35; i++) if ((FONT[s[c]][i] === '1') === !!on) h += '<circle cx="' + (c * 6 + i % 5 + 0.5) + '" cy="' + (Math.floor(i / 5) + 0.5) + '" r=".41"/>';
    return h;
  }
  function led(v) { var s = ('  ' + Math.min(999, v)).slice(-3); return '<svg class="ax-led" viewBox="0 0 17 7" aria-hidden="true"><g class="o">' + dots(s) + '</g><g class="i">' + dots(s, 1) + '</g></svg>'; }
  function spark(a) {
    var lo = Math.min.apply(0, a.concat(95)), hi = Math.max.apply(0, a.concat(105)), y = function (v) { return (32 - (v - lo) / (hi - lo) * 28).toFixed(1); };
    return '<svg class="ax-sp" viewBox="0 0 122 36" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="122" y1="' + y(100) + '" y2="' + y(100) + '" vector-effect="non-scaling-stroke"/><path vector-effect="non-scaling-stroke" d="M' +
      a.map(function (v, i) { return (i / (a.length - 1) * 120 + 1).toFixed(1) + ' ' + y(v); }).join('L') + '"/></svg>';
  }
  // sel: the sector picked on the detail page; null on the first page of Utilities, where a click leads there
  function cells(d, sel) {
    return '<div class="ax-cells">' + KEY.map(function (k) {
      var s = d.sec[k];
      var w = { up: 'act.busy', down: 'act.quiet' }[tone(s[0])];
      return '<button type="button" class="ax-cell ' + css(k) + '" data-ax="' + k + '"' + (sel ? ' aria-pressed="' + (k === sel) + '"' : '') + '><span class="ax-n">' + esc(name(k)) + (w ? ' <small>' + esc(api.t(w)) + '</small>' : '') + '</span>' + led(s[0]) + '<span class="sr">' + s[0] + '</span>' +
        '<span class="ax-d"><b>' + esc(diff(s[0], s[1])) + '</b> <span class="ax-w">' + esc(api.t('act.vs')) + '</span></span>' + spark(s[4]) +
        '<span class="ax-d ax-last">' + esc(fmt(day(d.d), { month: 'short', day: 'numeric' })) + ' <b>' + s[2] + '</b> · <span class="ax-k">' + esc(api.t('act.kills', api.num(s[3]))) + '</span></span></button>';
    }).join('') + '</div>' + rows(d, sel);
  }
  // under the sectors: the empires, and below each of them its trade hub
  function rows(d, sel) {
    function one(g, keys, title, sub) {
      return !d[g] ? '' : '<div class="ax-row"><p><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></p>' + keys.map(function (k) {
        var s = get(d, k);
        return !s ? '' : '<button type="button" class="ax-c2 ' + css(k) + '" data-ax="' + k + '"' + (sel ? ' aria-pressed="' + (k === sel) + '"' : '') + '><span class="ax-n">' + esc(name(k)) + '</span>' + led(s[0]) + '<span class="sr">' + s[0] + '</span>' +
          '<span class="ax-d"><b>' + esc(diff(s[0], s[1])) + '</b> <span class="ax-k">' + esc(g === 'hub' ? vol(s[4]) + ' m³' : api.t('act.kills', api.num(s[3]))) + '</span></span></button>';
      }).join('') + '</div>';
    }
    return one('fac', FAC.map(function (k) { return 'f.' + k; }), api.t('act.facs'), api.t('act.facsWhat')) +
      one('hub', Object.keys(HUB).map(function (k) { return 'h.' + k; }), api.t('act.hubs'), d.hub ? api.t('act.hubsWhat', fmt(day(d.hub.d), { month: 'short', day: 'numeric' })) : '');
  }
  function ticker(d) {
    var h = d.reg.map(function (r) { return '<span data-ax-reg="' + (+r[0]) + '"><i class="ax-dot ' + css(KEY[r[3]]) + '"></i>' + esc(api.region(r[0])) + '<b>' + r[1] + '</b>' + esc(diff(r[1], r[2])) + '</span>'; }).join('');
    // the second copy only closes the loop; it is not read out
    return !h ? '' : '<div class="ax-tick"><div class="ax-run"><div>' + h + '</div><div aria-hidden="true">' + h + '</div></div></div>';
  }
  function head(d) {
    return '<div class="ax-top"><h2>' + esc(api.t('act.title')) + '</h2><p>' + esc(api.t('act.base', fmt(day(d.d)))) + '</p>' +
      (online == null ? '' : '<p class="on">' + esc(api.t('act.online')) + '<b>' + esc(api.num(online)) + '</b></p>') + '</div>' +
      (Date.now() - day(d.d, 1) > LATE ? '<p class="note" role="status">' + esc(api.t('act.late', fmt(day(d.d)))) + '</p>' : '');
  }

  // ---------- one line over the map ----------
  function drawLine(el) {
    if (!now) return;
    el.innerHTML = '<button type="button" class="ax-line" data-ax=""><span class="t">' + esc(api.t('act.title')) + '</span>' + KEY.map(function (k) {
      var s = now.sec[k];
      return '<span class="c ' + css(k) + '"><i class="ax-dot"></i>' + esc(name(k)) + '<b>' + s[0] + '</b>' + esc(diff(s[0], s[1])) + '</span>';
    }).join('') + (online == null ? '' : '<span class="p">' + esc(api.t('act.online')) + ' <b>' + esc(api.num(online)) + '</b></span>') + '</button>' +
      '<button type="button" class="ax-x" data-ax-off title="' + esc(api.t('act.hide')) + '" aria-label="' + esc(api.t('act.hide')) + '">×</button>';
    el.firstChild.title = api.t('act.base', fmt(day(now.d)));
  }
  function drawBoard(el) { if (now) el.innerHTML = head(now) + '<div class="ax-board">' + cells(now, null) + ticker(now) + '</div>'; }

  // ---------- the detail page ----------
  function chart(el, k) {
    var s = get(year, k), a = s.i, W = el.clientWidth, H = el.clientHeight, L = 36, R = 14, T = 44, B = 26, n = a.length - 1, start = day(kind(k) === 'h' ? year.hub.d : year.d, -n);
    if (!W || !H) return;
    var lo = Math.max(0, Math.floor(Math.min.apply(0, a.concat(80)) / 20) * 20), hi = Math.ceil(Math.max.apply(0, a.concat(120)) / 20) * 20, step = hi - lo > 160 ? 40 : 20;
    var x = function (i) { return L + i / n * (W - L - R); }, y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); }, at = function (i) { return new Date(+start + i * 86400000); };
    var h = '', v, i, c = 0, every = W < 520 ? 3 : 1;
    for (v = lo; v <= hi; v += step) if (v !== 100) h += '<line class="g" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
    for (i = 0; i <= n; i++) if (at(i).getUTCDate() === 1 && c++ % every === 0) h += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(fmt(at(i), { month: 'short' })) + '</text>';
    var line = a.map(function (v, i) { return x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join('L'), area = 'M' + L + ' ' + y(100) + 'L' + line + 'L' + x(n) + ' ' + y(100) + 'Z';
    var top = a.indexOf(Math.max.apply(0, a)), px = x(top), side = px > W - 110 ? 'end' : px < L + 90 ? 'start' : 'middle';
    h += '<clipPath id="axU"><rect x="0" y="0" width="' + W + '" height="' + y(100) + '"/></clipPath><clipPath id="axD"><rect x="0" y="' + y(100) + '" width="' + W + '" height="' + H + '"/></clipPath>' +
      '<path class="u" d="' + area + '" clip-path="url(#axU)"/><path class="d" d="' + area + '" clip-path="url(#axD)"/>' +
      '<line class="h" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(100) + '" y2="' + y(100) + '"/><text class="pk" x="' + (L - 8) + '" y="' + (y(100) + 4) + '" text-anchor="end">100</text><path class="l" d="M' + line + '"/>' +
      '<circle cx="' + px + '" cy="' + y(a[top]) + '" r="4"/><text class="pk" x="' + px + '" y="' + (y(a[top]) - 9) + '" text-anchor="' + side + '">' + esc(api.t('act.peak', a[top], fmt(at(top), { month: 'short', day: 'numeric' }))) + '</text><g class="cr"></g>';
    el.innerHTML = '<svg class="' + css(k) + '" viewBox="0 0 ' + W + ' ' + H + '" tabindex="0" role="img" aria-label="' + esc(name(k) + ' · ' + api.t('act.year') + ' · ' + api.t('act.peak', a[top], fmt(at(top)))) + '">' + h + '</svg><div class="ax-tip" role="status" hidden></div>';
    var svg = el.firstChild, tip = el.lastChild, cr = svg.querySelector('.cr'), cur = n;
    function show(i) {
      cur = Math.max(0, Math.min(n, i));
      var X = x(cur);
      cr.innerHTML = '<line x1="' + X + '" x2="' + X + '" y1="' + T + '" y2="' + (H - B) + '"/><circle cx="' + X + '" cy="' + y(a[cur]) + '" r="4"/>';
      tip.hidden = false; tip.innerHTML = '<b>' + a[cur] + '</b>' + esc(api.t('act.to7', fmt(at(cur), { year: 'numeric', month: 'short', day: 'numeric' })));
      tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, X - tip.offsetWidth / 2)) + 'px';
    }
    function hide() { tip.hidden = true; cr.innerHTML = ''; }
    svg.onpointermove = svg.onpointerdown = function (e) { show(Math.round((e.clientX - svg.getBoundingClientRect().left - L) / (W - L - R) * n)); };
    svg.onpointerleave = hide; svg.onblur = hide;
    svg.onkeydown = function (e) { var d = { ArrowLeft: -1, ArrowRight: 1, PageUp: -30, PageDown: 30 }[e.key]; if (d) { e.preventDefault(); show(tip.hidden ? n : cur + d); } };
  }
  function chartHead(k) {
    var s = get(year, k), m = s.wd.indexOf(Math.max.apply(0, s.wd)), h = kind(k) === 'h', n = h ? vol : api.num;
    // 2026-01-05 was a Monday
    return '<h3><i class="ax-dot ' + css(k) + '"></i>' + esc(name(k) + ' · ' + (h ? api.t('act.hubs') + ' · ' : '') + api.t('act.year')) + '</h3><p class="s">' + esc(api.t(h ? 'act.avgHub' : 'act.avg', n(s.avg), fmt(day('2026-01-05', m), { weekday: 'long' }), n(s.wd[m]))) + '</p>';
  }
  function regions() {
    var hi = year.reg.filter(function (r) { return r[2] >= UP; }).slice(0, 6), lo = year.reg.filter(function (r) { return r[2] <= DOWN; }).slice(-6).reverse();
    function list(l, cls, m) {
      return !l.length ? '<p class="note">' + esc(api.t('act.none')) + '</p>' : '<ul class="ax-reg ' + cls + '">' + l.map(function (r) {
        return '<li class="' + css(KEY[r[1]]) + '"><span><button type="button" class="ax-go" data-ax-reg="' + (+r[0]) + '">' + esc(api.region(r[0])) + '</button> <small>' + esc(name(KEY[r[1]])) + '</small></span><i style="width:' + Math.max(3, Math.min(100, Math.abs(r[2] - 100) / m * 100)).toFixed(0) + '%"></i><b>' + r[2] + '</b></li>';
      }).join('') + '</ul>';
    }
    return '<h3>' + esc(api.t('act.regs')) + '</h3><p class="s">' + esc(api.t('act.regsWhat')) + '</p><h4>' + esc(api.t('act.up')) + '</h4>' + list(hi, 'hi', hi.length ? Math.max(1, hi[0][2] - 100) : 1) +
      '<h4>' + esc(api.t('act.down')) + '</h4>' + list(lo, 'lo', 100);
  }
  // ---------- one region: who was on most of its killmails of the last 30 days, and where they were ----------
  // Of the groups of the 90 days before 2026-12-07 the five on most killmails of a region were on 38% of its killmails of the
  // next two weeks; the five of another region on 9%
  var TEST = [38, 9], STONE = '<svg class="ax-gem" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path fill="#8c1f39" d="M5 1h6l4 4v6l-4 4H5l-4-4V5z"/><path fill="#e0405f" d="M5 1h6l-1.5 3h-3zM1 5l3 1.5v3L1 11zM6 4.5h4L11.5 6v4L10 11.5H6L4.5 10V6z"/><path fill="#ffd3da" d="M6 4.5h4L6 10z" opacity=".75"/></svg>';
  function place(id) { return id === HOLES ? api.t('act.s.wh') : api.region(id); }
  function sectorOf(id) { var r = year.reg.filter(function (x) { return x[0] === id; })[0]; return id === HOLES ? 'wh' : r ? KEY[r[1]] : ''; }
  function thing(id) { return named[id] || '#' + id; }
  function covered() {
    var bar = function (w) { return '<li><i class="f"></i><i class="t" style="width:' + w + '%"></i><i class="v"></i></li>'; };
    return '<section class="ax-card ax-det ax-shut"><h3>' + esc(api.t('act.reg', place(at))) + '<small>' + STONE + esc(api.t('act.regMem')) + '</small></h3><p class="s">' + esc(api.t('act.regWhat')) + '</p><div class="ax-dt"><ul aria-hidden="true">' + [44, 31, 52, 38].map(bar).join('') + '</ul><ul aria-hidden="true">' + [36, 48, 28, 41].map(bar).join('') + '</ul></div>' +
      '<button type="button" class="mbtn" data-ax-tiers>' + esc(api.t('opi.tb.t')) + '</button></section>';
  }
  function detail() {
    if (!level()) return covered();
    var x = regs && regs.r[at], h = '<section class="ax-card ax-det"><h3>' + (sectorOf(at) ? '<i class="ax-dot s-' + sectorOf(at) + '"></i>' : '') + '<span>' + esc(api.t('act.reg', place(at))) + '</span>' + STONE;
    if (!regs) return h + '</h3><p class="note" role="' + (regBad ? 'alert' : 'status') + '">' + esc(api.t(regBad ? 'act.regFail' : 'loadingShort')) + '</p></section>';
    var ids = Object.keys(regs.r).map(Number), opts = ids.filter(function (id) { return id !== HOLES; }).sort(function (a, b) { return place(a).localeCompare(place(b), api.locale()); });
    if (regs.r[HOLES]) opts.unshift(HOLES);
    if (opts.indexOf(at) < 0) opts.unshift(at);
    h += '<label class="ax-sel"><span class="sr">' + esc(api.t('act.regPick')) + '</span><select>' + opts.map(function (id) { return '<option value="' + id + '"' + (id === at ? ' selected' : '') + '>' + esc(place(id)) + '</option>'; }).join('') + '</select></label></h3>';
    if (!x) return h + '<p class="note">' + esc(api.t('act.reg0')) + '</p></section>';
    var th = function (k, c) { return '<th scope="col"' + (c ? ' class="' + c + '"' : '') + '>' + esc(api.t(k)) + '</th>'; }, top = x.s.length ? x.s[0][1] : 1, pc = function (v) { return Math.min(100, Math.round(v / x.n * 100)) + '%'; };
    h += '<p class="s">' + esc(api.t('act.regSpan', fmt(new Date(regs.to - 1)), api.num(x.n))) + '</p><div class="ax-dt"><div><h4>' + esc(api.t('act.regWho')) + '</h4>' + (!x.g.length ? '<p class="note">' + esc(api.t('act.reg0')) + '</p>' :
      '<table><thead><tr><td></td>' + th('act.r.part') + th('act.r.kill') + th('act.r.loss') + th('act.r.pilots', 'w') + th('act.r.last', 'w') + '</tr></thead><tbody>' + x.g.map(function (g) {
        var corp = g[0] < 0, id = Math.abs(g[0]), kind = corp ? 'corporation' : 'alliance';
        return '<tr><th scope="row"><div><img src="https://images.evetech.net/' + kind + 's/' + id + '/logo?size=32" width="20" height="20" alt="" loading="lazy"><a href="https://zkillboard.com/' + kind + '/' + id + '/" target="_blank" rel="noopener" title="zKillboard">' + esc(thing(id)) + '</a><button type="button" class="ax-an" data-ax-who="' + kind + ':' + id + '">' + esc(api.t('act.regRun')) + '</button></div></th><td><b>' + pc(g[5] == null ? g[1] + g[2] : g[5]) + '</b></td><td>' + api.num(g[1]) + '</td><td>' + api.num(g[2]) + '</td><td class="w">' + api.num(g[3]) + '</td><td class="w">' + esc(fmt(new Date(g[4] * 86400000), { month: 'short', day: 'numeric' })) + '</td></tr>';
      }).join('') + '</tbody></table>') + '</div><div><h4>' + esc(api.t('act.regSys')) + '</h4><ul class="ax-sy">' + x.s.map(function (y) {
        return '<li><span>' + (api.sysLink(y[0]) || '<a href="https://zkillboard.com/system/' + (+y[0]) + '/" target="_blank" rel="noopener" title="zKillboard">' + esc(thing(y[0])) + '</a>') + '</span><i style="width:' + Math.max(3, y[1] / top * 100).toFixed(0) + '%"></i><b>' + api.num(y[1]) + '</b></li>';
      }).join('') + '</ul></div></div><details class="tip"><summary>' + esc(api.t('act.regHow')) + '</summary><p class="note">' + esc(api.t('act.regNote')) + '</p><p class="note">' + esc(api.t('act.regTest', TEST[0] + '%', TEST[1] + '%')) + '</p></details></section>';
    return h;
  }
  // draws the card, and again when its numbers and then the names have come
  function drawDetail(el) {
    var box = el.querySelector('.ax-here'), put1 = function () { if (box.isConnected) keepPlace(box, function () { box.innerHTML = detail(); }); };
    if (!box) return Promise.resolve();
    if (!at) at = year.reg.length ? year.reg[0][0] : 10000002;
    put1();
    if (!level()) return Promise.resolve();
    return loadRegs().then(function (R) {
      regBad = false; put1();
      var x = R.r[at], want = !x ? [] : x.g.map(function (g) { return Math.abs(g[0]); }).concat(x.s.map(function (y) { return y[0]; }).filter(function (id) { return !api.sysLink(id); })).filter(function (id) { return !named[id]; });
      return want.length ? api.names(want).then(function (m) { Object.keys(m).forEach(function (id) { named[id] = m[id]; }); if (Object.keys(m).length) put1(); }) : null;
    }).catch(function () { if (!regs) { regBad = true; put1(); } });
  }
  function toRegion(el, id) {
    at = id; drawDetail(el);
    var box = el.querySelector('.ax-here'); if (box && box.scrollIntoView) box.scrollIntoView({ block: 'nearest', behavior: root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  // how much moves through each hub: a day on average of the last week, next to the year
  function trade() {
    var h = now.hub, y = year.hub;
    if (!h || !y) return '';
    var keys = Object.keys(HUB).filter(function (k) { return h[k] && y[k]; }), top = Math.max.apply(0, keys.map(function (k) { return h[k][4]; }));
    var th = function (k) { return '<th scope="col">' + esc(api.t(k)) + '</th>'; };
    return '<section class="ax-card ax-mon ax-hub"><h3>' + esc(api.t('act.hubs')) + '</h3><p class="s">' + esc(api.t('act.hubsNote', fmt(day(h.d)))) + '</p><table><thead><tr>' + th('act.h.hub') + th('act.h.vol') + th('act.h.year') + th('act.h.isk') + th('act.h.year') + '</tr></thead><tbody>' +
      keys.map(function (k) {
        var a = h[k], b = y[k];
        return '<tr class="h-' + k + '"><th scope="row"><i class="ax-dot"></i>' + esc(api.system(HUB[k][0])) + ' <small>' + esc(api.region(HUB[k][1])) + '</small></th><td class="v"><div><span><i style="width:' + Math.max(1, a[4] / top * 100).toFixed(1) + '%"></i></span><b>' + vol(a[4]) + '</b></div></td><td>' + vol(b.avg) + '</td><td><b>' + isk(a[5]) + '</b></td><td>' + isk(b.isk) + '</td></tr>';
      }).join('') + '</tbody></table></section>';
  }
  function month() {
    var m = year.mer;
    if (!m) return '';
    function vs(a, b) { if (!b) return '–'; var p = Math.round((a / b - 1) * 100); return p > 0 ? '▲ ' + p + '%' : p < 0 ? '▼ ' + -p + '%' : '0%'; }
    var th = function (k) { return '<th scope="col">' + esc(api.t(k)) + '</th>'; };
    return '<section class="ax-card ax-mon"><h3>' + esc(api.t('act.month', fmt(day(m.m + '-01'), { year: 'numeric', month: 'long' }))) + '</h3><p class="s">' + esc(api.t('act.monthSrc')) + '</p><table><thead><tr>' +
      th('act.m.sec') + th('act.m.lost') + th('act.m.prev') + th('act.m.mined') + th('act.m.prev') + '</tr></thead><tbody>' + KEY.filter(function (k) { return m.sec[k]; }).map(function (k) {
      var v = m.sec[k];
      return '<tr class="' + css(k) + '"><th scope="row"><i class="ax-dot"></i>' + esc(name(k)) + '</th><td><b>' + api.num((v[0] / 100).toFixed(1)) + 'T</b></td><td>' + vs(v[0], v[2]) + '</td><td><b>' + vol(v[1]) + '</b></td><td>' + vs(v[1], v[3]) + '</td></tr>';
    }).join('') + '</tbody></table></section>';
  }
  var sized = null;
  function drawPage(el) {
    if (!now || !year) return;
    if (!get(year, pick) || !get(now, pick)) pick = 'wh';
    el.innerHTML = head(now) + '<div class="ax-board">' + cells(now, pick) + ticker(now) + '</div><div class="ax-two"><section class="ax-card"><div class="ax-ct">' + chartHead(pick) + '</div><div class="ax-ch"></div></section><section class="ax-card">' + regions() + '</section></div><div class="ax-here"></div>' +
      trade() + month() + '<p class="note ax-note">' + esc(api.t('act.note')) + ' ' + esc(api.t('act.note2')) + '</p>';
    var box = el.querySelector('.ax-ch'), size = function () { return box.clientWidth + 'x' + box.clientHeight; }, was;
    if (sized) sized.disconnect();
    chart(box, pick); was = size();
    drawDetail(el);
    if (root.ResizeObserver) { sized = new ResizeObserver(function () { if (box.clientWidth && size() !== was) { was = size(); chart(box, pick); } }); sized.observe(box); }
  }
  function choose(el, k) {
    pick = k;
    el.querySelectorAll('.ax-cell,.ax-c2').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.ax === k)); });
    el.querySelector('.ax-ct').innerHTML = chartHead(k);
    chart(el.querySelector('.ax-ch'), k);
  }

  // ---------- places: each is drawn at once with what is known, then again with the players online ----------
  function keepPlace(el, draw) {
    var doc = el.ownerDocument, active = doc && doc.activeElement, scroll = doc && doc.getElementById('utilMain');
    var top = scroll && scroll.scrollTop, focused = active && el.contains(active);
    draw();
    if (focused) {
      var next = Array.prototype.find.call(el.querySelectorAll('button,select,svg[tabindex],a,summary'), function (b) {
        if (b.tagName !== active.tagName) return false;
        if (b.matches('select,svg,summary')) return true;
        if (b.href) return b.href === active.href;
        return Object.keys(active.dataset).some(function (k) { return b.dataset[k] === active.dataset[k]; });
      });
      if (next) next.focus({ preventScroll: true });
    }
    if (scroll) scroll.scrollTop = top;
  }
  function put(el, draw, need, renew) {
    var p = seen.filter(function (x) { return x.el === el; })[0];
    if (!p) {
      seen.push(p = { el: el, draw: draw });
      el.classList.add('ax');
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ax],[data-ax-off],[data-ax-reg],[data-ax-tiers],[data-ax-who]');
        if (!b) return;
        if (b.hasAttribute('data-ax-off')) api.hideLine();
        else if (b.hasAttribute('data-ax-tiers')) api.tiers();
        else if (b.dataset.axWho) { var w = b.dataset.axWho.split(':'); api.analyse({ kind: w[0], id: +w[1], name: named[w[1]] || '' }); }
        else if (b.dataset.axReg) { if (draw === drawPage) toRegion(el, +b.dataset.axReg); else { at = +b.dataset.axReg; api.open(); } }
        else if (draw === drawPage) choose(el, b.dataset.ax);
        else { if (b.dataset.ax) pick = b.dataset.ax; api.open(); }
      });
      if (draw === drawPage) el.addEventListener('change', function (e) { if (e.target.closest('.ax-sel')) { at = +e.target.value; drawDetail(el).then(function () { var s = el.querySelector('.ax-sel select'); if (s && document.activeElement === document.body) s.focus(); }); } });
    }
    return load().then(function () {
      if (need) return loadYear();
    }).then(function () {
      if (renew && need && level() && (!regs || Date.now() - regsAt >= HOUR)) {
        var before = JSON.stringify(regs);
        return loadRegs().then(function () { return before !== JSON.stringify(regs); }, function () { return false; });
      }
    }).then(function (changed) {
      if (renew && el.ownerDocument && (el.ownerDocument.hidden || el.closest('[hidden]'))) return;
      var data = JSON.stringify([now, need && year, Date.now() - day(now.d, 1) > LATE]);
      if (!renew || data !== p.data) {
        if (renew) keepPlace(el, function () { draw(el); });
        else draw(el);
        p.data = data; p.online = online;
      } else if (changed) drawDetail(el);
      players().then(function () {
        if (online !== p.online && el.isConnected) { head2(el, draw); p.online = online; }
      });
    });
  }
  // only the number of players has changed: the chart and what is hovered or focused stay
  function head2(el, draw) {
    if (draw === drawLine) { drawLine(el); return; }
    var t = document.createElement('div'), old = el.querySelector('.ax-top');
    t.innerHTML = head(now);
    if (old) old.replaceWith(t.firstChild);
  }
  function redraw() { seen.forEach(function (p) { if (p.el.isConnected && p.el.innerHTML) p.draw(p.el); }); }

  root.WCActivity = {
    dates: function () { return now && { day: now.d, hubs: now.hub && now.hub.d }; },
    init: function (a) { api = a; },
    line: function (el) { return put(el, drawLine); }, board: function (el, renew) { return put(el, drawBoard, false, renew); }, page: function (el, renew) { return put(el, drawPage, true, renew); },
    redraw: redraw, pick: function (k) { pick = k; },
    who: function () { seen.forEach(function (p) { if (p.draw === drawPage && p.el.isConnected && p.el.innerHTML && year) drawDetail(p.el); }); },   // another character, or a tier has begun or ended
    tone: tone, diff: diff, cells: cells, ticker: ticker, led: led
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCActivity;
})(typeof window !== 'undefined' ? window : globalThis);
