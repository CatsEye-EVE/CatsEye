/* Utility tab, wormhole reference page: system effects by class, which wormhole types open from which class to which,
   every wormhole type with its mass and lifetime, and how far a ship lands from the hole after a jump.
   Data
   - effects, wormhole types (target class, mass, jump mass, regeneration, lifetime), J-space classes and statics:
     data/wh.js (CCP SDE through tools/build_map.py; statics from anoik.is), the same file the chain tab reads
   - where each type opens (SRC below): EVE University wiki "Wormhole attributes", column "Goes from", checked 2026-12-13;
     a type that is a static of a class (data/wh.js) also counts as opening there
   - C13 systems have C6-strength effects, the five Drifter systems C2-strength (EVE University "W-space", checked 2026-12-13)
   - distance after a jump: CCP Fozzie, dev blog "Into the Known Unknowns" (2014-08-06), section "Mass-Based Spawn
     Distance after Wormhole Jumps": a base distance that grows with ship mass (to about 14 km for the heaviest ships), a
     random shift either way of up to 2 km on a fresh hole and up to 5 km on a heavily used one, never closer than 2.5 km,
     and the 5 km jump range; JUMP holds the example ships the blog lists with their base distance
   - sleeper sites (anomalies, relic, data, gas and ore sites of C1-C6, and the capital escalations): data/whsites.js, from the
     public Google sheet "Wormhole Site Guide" (Rykki Atruin, Karr, Grubu Niminenson) through tools/build_whsites.py; the
     raw tabs are kept in tools/whsites/raw. The page names the sheet and links to it.
   Nothing is fetched or sent. window.WCWhRef in a page, module.exports in Node (the pure parts, for the tests). */
(function (root) {
  'use strict';
  // classes as in data/wh.js: 1-6 C1-C6, 7 high, 8 low, 9 null, 12 Thera, 13 C13, 14-18 Drifter systems, 25 Pochven
  var KS = [7, 8, 9];
  var SRC = {
    A239: [2], A641: [7], A982: [3], B041: [7], B274: [2], B449: [8, 9], B520: [6], C125: [1], C140: [5, 6], C247: [4], C248: [6], C391: [6],
    D364: [5], D382: [2], D792: [5], D845: [3], E175: [5], E545: [2], E587: [12], F135: [2, 3, 5], F216: [2, 3, 4, 5, 6], F353: [1], G024: [6],
    H121: [1], H296: [5], H900: [4], I182: [3], J244: [1], J377: [1, 2, 3, 4], J492: [4], K329: [4], K346: [3], L031: [9], L477: [6], L614: [1],
    M164: [8], M267: [5], M555: [7], M609: [1], N062: [2], N110: [1], N290: [4], N432: [8, 9], N766: [4], N770: [3], N944: [8, 9], N968: [3],
    O128: KS, O477: [2], O883: [1], P060: [4], Q063: [12], Q317: [6], R051: [7], R081: [25], R474: [2], R943: KS, S047: [4], S199: [8, 9],
    S804: [1], T405: [3], T458: [7], U210: [3], U319: [8, 9], U372: [9], U574: [4], V283: [7], V301: [3], V753: [5], V898: [12], V911: [6],
    W237: [6], X450: [25], X702: KS, X877: [4], Y683: [2], Y790: [5], Z060: [1], Z142: [5, 6], Z457: [6], Z647: [2], Z971: KS
  };
  // rows and columns of the connection table; 0 = origin unknown, 14 stands for all five Drifter systems
  var FROM = [1, 2, 3, 4, 5, 6, 13, 7, 8, 9, 12, 25, 0];
  var TO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 25, 14];
  // ships in CCP's example: [text key, mass in tonnes, base distance in km]
  var JUMP = [['cov', 1280, 5.5], ['t3c', 14300, 6.9], ['bhaal', 101000, 8.8], ['orca', 250000, 10.1], ['carrier', 1120000, 13.5], ['dread', 1240000, 13.8]];
  var JUMP_RANGE = 5, FLOOR = 2.5, DEV_FRESH = 2, DEV_CRIT = 5;
  var FX_SHOW = [0, 2, 3, 4, 5, 1];   // data/wh.js effect order -> magnetar, red giant, pulsar, wolf-rayet, cataclysmic, black hole

  function drift(c) { return c >= 14 && c <= 18 ? 14 : c; }
  // size class by the heaviest ship that may pass (jump mass in kg)
  function sizeOf(kg) { return kg == null ? '' : kg <= 5e6 ? 'S' : kg <= 62e6 ? 'M' : kg < 1e9 ? 'L' : 'XL'; }
  // distance left to the 5 km jump range after landing: [nearest, farthest] in km for a base distance and a shift
  function toRange(base, dev) {
    var lo = Math.max(FLOOR, base - dev), hi = Math.max(FLOOR, base + dev);
    var r = function (x) { return Math.round(Math.max(0, x - JUMP_RANGE) * 10) / 10; };
    return [r(lo), r(hi)];
  }
  // what the page shows, from data/wh.js: {types: [{code, to, from, stat, size, mass, jump, regen, life}], cells: {from: {to: [codes]}},
  //   statics: {class: {code: 1}}, drifters: [[system id, class, code]]}
  function model(W) {
    var statics = {}, types = {}, byTo = {}, drifters = [];
    (W.s || []).forEach(function (r) {
      var c = r[2];
      if (c >= 14 && c <= 18) return;
      (r[4] || []).forEach(function (code) { (statics[c] = statics[c] || {})[code] = 1; });
    });
    var list = (W.w || []).filter(function (w) { return w[1] != null; }).map(function (w) {
      var code = w[0], from = (SRC[code] || []).slice();
      Object.keys(statics).forEach(function (c) { if (statics[c][code] && from.indexOf(+c) < 0) from.push(+c); });
      from.sort(function (a, b) { return FROM.indexOf(a) - FROM.indexOf(b); });
      var stat = Object.keys(statics).some(function (c) { return statics[c][code]; });
      var o = { code: code, to: w[1], from: from, stat: stat, size: sizeOf(w[4]), mass: w[3], jump: w[4], regen: w[5] || 0, life: w[2] };
      types[code] = o;
      byTo[w[1]] = (byTo[w[1]] || []).concat(code);
      return o;
    });
    (W.s || []).forEach(function (r) {
      if (r[2] >= 14 && r[2] <= 18) (byTo[r[2]] || []).forEach(function (code) { drifters.push([31000000 + r[0], r[2], code]); });
    });
    drifters.sort(function (a, b) { return a[1] - b[1]; });
    var cells = {};
    list.forEach(function (o) {
      var to = drift(o.to);
      if (TO.indexOf(to) < 0) return;
      (o.from.length ? o.from : [0]).forEach(function (f) {
        if (FROM.indexOf(f) < 0) return;
        var row = cells[f] = cells[f] || {};
        (row[to] = row[to] || []).push(o.code);
      });
    });
    return { types: list, byCode: types, cells: cells, statics: statics, drifters: drifters };
  }
  // effect rows by CCP's English attribute name: our own short name (wr.fx.*) and whether a rise helps the ship (1) or
  // hurts it (-1). CCP's names say "bonus" or "multiplier" whatever the sign, and one attribute can help in one
  // effect and hurt in another (targeting range: Magnetar down, Black Hole up), so the word comes from the sign.
  var FXN = {
    'Targeting Range Bonus': ['range', 1], 'Tracking Speed Multiplier': ['track', 1], 'Damage multiplier multiplier': ['dmg', 1],
    'Explosion radius multiplier': ['expRad', -1], 'Target painter effectiveness multiplier': ['tp', 1], 'Inertia Modifier': ['inertia', -1],
    'Missile velocity multiplier': ['misVel', 1], 'Maximum velocity multiplier': ['maxVel', 1], 'Explosion Velocity Multiplier': ['expVel', 1],
    'Stasis Webifier strength multiplier': ['web', 1], 'Heat damage multiplier': ['heat', -1], 'Overload bonus multiplier': ['overload', 1],
    'Smart bomb range multiplier': ['sbRange', 1], 'Smart bomb damage multiplier': ['sbDmg', 1], 'Shield Hitpoint Bonus': ['shHp', 1],
    'Signature Penalty': ['sig', -1], 'Armor Damage Resistance': ['armRes', 1], 'Capacitor recharge multiplier': ['capRe', -1],
    'Energy warfare modifier': ['ewar', 1], 'Armor Hitpoint Bonus': ['armHp', 1], 'Shield Resistance': ['shRes', 1],
    'Small weapon damage multiplier': ['smallDmg', 1], 'Repair amount multiplier': ['rep', 1], 'Shield repair multiplier': ['shRep', 1],
    'Shield transfer amount multiplier': ['shTr', 1], 'Remote repair amount multiplier': ['rrep', 1], 'Capacitor capacity multiplier': ['capCap', 1],
    'Energy Transfer Amount': ['capTr', 1]
  };
  // one effect row's name and its kind: {n: name, k: 'good' | 'bad' | ''}; l is the data/wh.js label row, v a value
  // of the row (every class moves the same way), L the language index, tr the page's text function
  function fxName(l, v, L, tr) {
    l = l || [];
    var f = FXN[l[1]];
    var own = f && tr ? tr('wr.fx.' + f[0]) : '';
    var n = own && own !== 'wr.fx.' + f[0] ? own : (l[L] || l[1] || '');
    return { n: n, k: f && v ? (v * f[1] > 0 ? 'good' : 'bad') : '' };
  }
  // effects: [{id, name index, rows: [[label index, [C1..C6]]], extra: [[class, strength class]]}]
  function effects(W) {
    var extra = {};
    (W.s || []).forEach(function (r) {
      var c = r[2];
      if (r[3] < 0) return;
      if (c === 13) (extra[r[3]] = extra[r[3]] || {})[13] = 6;
      if (c >= 14 && c <= 18) (extra[r[3]] = extra[r[3]] || {})[c] = 2;
    });
    return FX_SHOW.filter(function (i) { return W.e && W.e[i]; }).map(function (i) {
      return { i: i, id: W.e[i][0], rows: (W.x && W.x[i]) || [],
        extra: Object.keys(extra[i] || {}).map(Number).sort(function (a, b) { return a - b; }).map(function (c) { return [c, extra[i][c]]; }) };
    });
  }
  // search: a class name in any language finds what leads there or opens there; anything else is a code (or the start
  // of a class name, from two letters)
  var ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17, 18, 25, -1];
  function matches(o, q, names) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return true;
    var low = function (c) { return (names(c) || []).map(function (n) { return String(n).toLowerCase(); }); };
    var exact = ALL.filter(function (c) { return low(c).indexOf(q) >= 0; });
    if (exact.length) return exact.indexOf(o.to) >= 0 || o.from.some(function (c) { return exact.indexOf(c) >= 0; });
    if (o.code.toLowerCase().indexOf(q) === 0) return true;
    var pre = function (c) { return q.length >= 2 && low(c).some(function (n) { return n.indexOf(q) === 0; }); };
    return pre(o.to) || o.from.some(pre);
  }
  var SORTS = {
    code: function (o) { return o.code; }, to: function (o) { return TO.indexOf(drift(o.to)) * 100 + o.to; }, size: function (o) { return ['S', 'M', 'L', 'XL'].indexOf(o.size); },
    stat: function (o) { return o.stat ? 0 : 1; }, mass: function (o) { return o.mass || 0; }, jump: function (o) { return o.jump || 0; },
    regen: function (o) { return o.regen || 0; }, life: function (o) { return o.life || 0; }
  };
  function sorted(list, key, dir) {
    var f = SORTS[key] || SORTS.code;
    return list.slice().sort(function (a, b) {
      var x = f(a), y = f(b);
      return (x < y ? -1 : x > y ? 1 : a.code < b.code ? -1 : 1) * (dir < 0 ? -1 : 1);
    });
  }

  // ---------- page ----------
  var api = null, el = null, built = false, shown = false, W = null, M = null, FX = null, req = null;
  var onTab = null;
  var tab = 'fx', pick = 0, q = '', sortKey = 'code', sortDir = 1;
  var TABS = ['fx', 'st', 'list', 'sites', 'jump'];
  // sleeper sites: the class or kind picked (1-6, gas, ore, cap), the site kind, the search, the order and the open sites
  var S = null, sReq = null, ws = { c: '1', k: '', q: '', by: 'loot' }, wsOpen = {};
  function t() { return api.t.apply(null, arguments); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
  function li() { return Math.max(0, LANGS.indexOf(api.lang())); }
  function nf(v, d) { return Number(v).toLocaleString(api.lang(), { maximumFractionDigits: d || 0 }); }
  function badge(c) {
    return c >= 1 && c <= 6 ? ['c' + c, 'C' + c] : c === 7 ? ['hs', 'H'] : c === 8 ? ['ls', 'L'] : c === 9 ? ['ns', '0.0'] : c === 12 ? ['thera', 'T'] :
      c === 13 ? ['c13', 'C13'] : c === 25 ? ['poch', 'P'] : c >= 14 && c <= 18 ? ['drift', 'D'] : c === -1 ? ['unk', 'K'] : ['unk', '?'];
  }
  function sysName(id) {
    var r = W && W.s.filter(function (x) { return 31000000 + x[0] === id; })[0];
    return !r ? '' : typeof r[1] === 'string' ? r[1] : r[1][li()] || r[1][1];
  }
  function clsName(c) {
    return c >= 1 && c <= 6 ? 'C' + c : c === 7 ? t('ch.cls.hs') : c === 8 ? t('ch.cls.ls') : c === 9 ? t('ch.cls.ns') : c === 12 ? sysName(31000005) || 'Thera' :
      c === 13 ? 'C13' : c === 25 ? t('ch.cls.poch') : c >= 14 && c <= 18 ? t('ch.cls.drift') : c === -1 ? t('ch.cls.kspace') : c === 0 ? t('wr.unknown') : '?';
  }
  // every name a class goes by, for the search box (all languages of the page's own words)
  function allNames(c) {
    var b = badge(c)[1], out = [b, clsName(c)];
    var k = c === 7 ? 'ch.cls.hs' : c === 8 ? 'ch.cls.ls' : c === 9 ? 'ch.cls.ns' : c === 25 ? 'ch.cls.poch' : c >= 14 && c <= 18 ? 'ch.cls.drift' : c === -1 ? 'ch.cls.kspace' : '';
    if (k && root.WCText && root.WCText[k]) out = out.concat(root.WCText[k]);
    if (c === 12) out.push('thera', 'T');
    if (c === 9) out.push('null', 'ns');
    return out;
  }
  function cls(c) { var b = badge(c); return '<b class="ch-cls ch-' + b[0] + '" title="' + esc(clsName(c)) + '">' + esc(b[1]) + '</b>'; }
  function tons(kg) { return kg ? nf(Math.round(kg / 1000)) + ' t' : ''; }

  function load() {
    if (!req) req = (root.WC_WH ? Promise.resolve() : api.loadScript('data/wh.js')).then(function () {
      W = root.WC_WH || { s: [], e: [], w: [], x: [], xl: [] };
      M = model(W);
      FX = effects(W);
    });
    return req;
  }
  function build(section) {
    el = section;
    el.innerHTML = '<div class="card util-own wr"><h2 class="util-h" id="wrH"></h2><div class="mtabs wr-tabs" role="tablist" id="wrTabs"></div><div id="wrOut" class="wr-out"></div></div>';
    $('wrTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-wrtab]'); if (b) go(b.dataset.wrtab); });
    $('wrOut').addEventListener('click', function (e) {
      var p = e.target.closest('[data-wrpick]');
      if (p) { pick = +p.dataset.wrpick || 0; api.save('whrefPick', pick); render(); return; }
      var c = e.target.closest('[data-wrcode]');
      if (c) { q = c.dataset.wrcode; go('list'); return; }
      var s = e.target.closest('[data-wrsort]');
      if (s) { var k = s.dataset.wrsort; sortDir = k === sortKey ? -sortDir : 1; sortKey = k; render(); return; }
      var w = e.target.closest('[data-ws]');
      if (w) {
        var kv = w.dataset.ws.split(':'), was = /^(gas|ore)$/.test(ws.c);
        ws[kv[0]] = kv[1];
        // a new class clears the kind; going between the gas/ore and the combat lists brings back that list's first order
        if (kv[0] === 'c') { ws.k = ''; if (was !== /^(gas|ore)$/.test(ws.c)) ws.by = ''; }
        api.save('whsites', ws); renderSites();
      }
    });
    $('wrOut').addEventListener('input', function (e) {
      if (e.target.id === 'wsQ') { ws.q = e.target.value; renderSites(true); return; }
      if (e.target.id !== 'wrQ') return;
      q = e.target.value;
      renderList(true);
    });
    // a site opened or closed stays so when the list is drawn again
    $('wrOut').addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.site) { if (d.open) wsOpen[d.dataset.site] = 1; else delete wsOpen[d.dataset.site]; } }, true);
    var sv = api.load('whsites', null);
    if (sv && typeof sv === 'object') ['c', 'k', 'by'].forEach(function (k) { if (typeof sv[k] === 'string') ws[k] = sv[k]; });
    tab = TABS.indexOf(String(api.load('whrefTab', 'fx'))) >= 0 ? String(api.load('whrefTab', 'fx')) : 'fx';
    pick = +api.load('whrefPick', 0) || 0;
    built = true;
  }
  function go(k) {
    tab = TABS.indexOf(k) >= 0 ? k : 'fx';
    api.save('whrefTab', tab);
    tabs();
    if (shown) render();
    if (onTab) onTab();
  }
  function tabs() {
    $('wrH').textContent=t('util.wh') + (onTab?' / '+t('wr.tab.'+tab):'');
    $('wrTabs').hidden=!!onTab;
    if (onTab) return;
    $('wrTabs').innerHTML = TABS.map(function (k) {
      return '<button type="button" role="tab" data-wrtab="' + k + '" aria-selected="' + (k === tab) + '">' + esc(t('wr.tab.' + k)) + '</button>';
    }).join('');
  }
  function render() {
    if (!built || !shown) return;
    if (!M) { $('wrOut').innerHTML = '<p class="note">' + esc(t('wr.loading')) + '</p>'; load().then(render, function () { $('wrOut').innerHTML = '<p class="note">' + esc(t('wr.fail')) + '</p>'; }); return; }
    if (tab === 'fx') renderFx();
    else if (tab === 'st') renderSt();
    else if (tab === 'list') renderList();
    else if (tab === 'sites') renderSites();
    else renderJump();
  }
  function sign(v) { return v == null ? '' : (v > 0 ? '+' : '') + v + '%'; }
  // one class picked: each effect as a short list of that class's numbers; none: the C1-C6 table of every effect
  function renderFx() {
    var L = li();
    var picks = [0, 1, 2, 3, 4, 5, 6, 13, 14];
    var h = '<div class="wr-pick" role="group" aria-label="' + esc(t('wr.pick')) + '"><span>' + esc(t('wr.pick')) + '</span>' + picks.map(function (c) {
      if (!c) return '<button type="button" data-wrpick="0" aria-pressed="' + (!pick) + '" class="wr-all">' + esc(t('wr.all')) + '</button>';
      var b = badge(c);
      return '<button type="button" data-wrpick="' + c + '" aria-pressed="' + (pick === c) + '" class="ch-cls ch-' + b[0] + '">' + esc(c === 14 ? t('wr.drift') : b[1]) + '</button>';
    }).join('') + '</div>';
    if (!pick) h += '<p class="note">' + esc(t('wr.pickHint')) + '</p>';
    h += '<div class="wr-fx' + (pick ? ' wr-fx1' : '') + '">';
    var shown = 0;
    FX.forEach(function (f) {
      var name = W.e[f.i][1 + L] || W.e[f.i][2];
      var head = '<i class="ch-fx fx-' + f.id + '"></i> ' + esc(name);
      var row = function (r, v) { return fxName(W.xl[r[0]], v, L, t); };
      var label = function (fn) { return esc(fn.n) + (fn.k ? ' <b class="wr-k">' + esc(t('wr.' + fn.k)) + '</b>' : ''); };
      if (pick) {
        // C13 has C6 strength and the Drifter systems C2; an effect no system of the class has is left out
        var at = pick >= 1 && pick <= 6 ? pick : 0;
        f.extra.forEach(function (x) { if (pick === x[0] || (pick === 14 && x[0] >= 14 && x[0] <= 18)) at = x[1]; });
        if (!at) return;
        shown++;
        h += '<section class="wr-fxc"><h3 class="wr-fxh">' + head + '</h3><dl class="wr-fxd">' + f.rows.map(function (r) {
          var v = r[1][at - 1], fn = row(r, v);
          return v == null ? '' : '<div class="wr-' + (fn.k || 'na') + '"><dt>' + label(fn) + '</dt><dd>' + esc(sign(v)) + '</dd></div>';
        }).join('') + '</dl></section>';
        return;
      }
      shown++;
      var also = [];
      f.extra.forEach(function (x) { var k = x[0] === 13 ? 'wr.alsoC13' : 'wr.alsoDrift'; if (also.indexOf(k) < 0) also.push(k); });
      h += '<section class="wr-fxc"><table class="ds-t wr-t wr-fxt"><thead><tr><th class="wr-fxn">' + head + '</th>' + [1, 2, 3, 4, 5, 6].map(function (c) {
        var b = badge(c);
        return '<th class="num"><span class="ch-cls ch-' + b[0] + '">' + esc(b[1]) + '</span></th>';
      }).join('') + '</tr></thead><tbody>' + f.rows.map(function (r) {
        var fn = row(r, r[1].filter(function (x) { return x; })[0]);
        return '<tr class="wr-' + (fn.k || 'na') + '"><td class="wr-fxl">' + label(fn) + '</td>' + [1, 2, 3, 4, 5, 6].map(function (c) {
          return '<td class="num">' + esc(sign(r[1][c - 1])) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table>' + (also.length ? '<p class="wr-also">' + also.map(function (k) { return esc(t(k)); }).join(' · ') + '</p>' : '') + '</section>';
    });
    h += '</div>' + (pick && !shown ? '<p class="note">' + esc(t('wr.pickNone')) + '</p>' : '') + '<p class="note">' + esc(t('wr.fxNote')) + '</p>';
    $('wrOut').innerHTML = h;
  }
  function codeBtn(code, from) {
    var o = M.byCode[code], st = from && M.statics[from] && M.statics[from][code];
    return '<button type="button" class="wr-code' + (st ? ' wr-st' : '') + '" data-wrcode="' + esc(code) + '" title="' + esc(code + ' → ' + clsName(o.to) + (st ? ' · ' + t('wr.col.stat') : '')) + '">' + esc(code) + '</button>';
  }
  function renderSt() {
    // one line per class the hole opens in, with the classes it leads to after it: it wraps instead of scrolling sideways
    var h = '<p class="note">' + esc(t('wr.stLine')) + '</p><div class="wr-sg" role="list">' + FROM.filter(function (f) { return M.cells[f]; }).map(function (f) {
      var row = M.cells[f];
      return '<div class="wr-sr" role="listitem"><div class="wr-sf">' + (f === 0 ? '<span class="ch-cls ch-unk" title="' + esc(t('wr.unknown')) + '">?</span>' : cls(f)) +
        '<span class="wr-arr" aria-hidden="true">→</span></div><div class="wr-sto">' + TO.filter(function (c) { return (row[c] || []).length; }).map(function (c) {
          return '<span class="wr-sd">' + cls(c) + ' ' + row[c].sort().map(function (code) { return codeBtn(code, f); }).join(' ') + '</span>';
        }).join('') + '</div></div>';
    }).join('') + '</div><p class="note">' + esc(t('wr.stNote')) + '</p>';
    if (M.drifters.length) {
      h += '<h3 class="gk-h">' + esc(t('wr.driftH')) + '</h3><table class="ds-t wr-t wr-drift"><thead><tr><th>' + esc(t('wr.system')) + '</th><th>' + esc(t('wr.col.code')) + '</th></tr></thead><tbody>' +
        M.drifters.map(function (d) {
          return '<tr><td><span class="ch-cls ch-drift">C' + d[1] + '</span> ' + esc(sysName(d[0])) + '</td><td>' + codeBtn(d[2], 0) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }
    $('wrOut').innerHTML = h;
  }
  function renderList(keepInput) {
    var rows = sorted(M.types.filter(function (o) { return matches(o, q, allNames); }), sortKey, sortDir);
    var head = [['code', 'wr.col.code', ''], ['from', 'wr.col.from', 'nosort'], ['to', 'wr.col.to', ''], ['size', 'wr.col.size', ''], ['stat', 'wr.col.stat', ''],
      ['mass', 'wr.col.total', 'num'], ['jump', 'wr.col.jump', 'num'], ['regen', 'wr.col.regen', 'num'], ['life', 'wr.col.life', 'num']];
    var table = '<table class="ds-t wr-t wr-list"><thead><tr>' + head.map(function (x) {
      if (x[2] === 'nosort') return '<th>' + esc(t(x[1])) + '</th>';
      var on = sortKey === x[0];
      return '<th class="' + x[2] + '" aria-sort="' + (on ? sortDir > 0 ? 'ascending' : 'descending' : 'none') + '"><button type="button" class="wr-sort" data-wrsort="' + x[0] + '">' + esc(t(x[1])) +
        (on ? (sortDir > 0 ? ' ▲' : ' ▼') : '') + '</button></th>';
    }).join('') + '</tr></thead><tbody>' + rows.map(function (o) {
      var l = function (k) { return ' data-l="' + esc(t(k)) + '"'; };
      return '<tr><td class="wr-lc"><b>' + esc(o.code) + '</b></td><td class="wr-lf">' + (o.from.length ? o.from.map(cls).join(' ') : '<span class="ch-dim">?</span>') + '</td>' +
        '<td class="wr-lt">' + cls(o.to) + '</td><td class="wr-ls" title="' + esc(o.size ? t('wr.size.' + o.size) : '') + '">' + esc(o.size) + '</td>' +
        '<td class="wr-lst">' + (o.stat ? '<span title="' + esc(t('wr.col.stat')) + '">✓<i class="wr-lsn"> ' + esc(t('wr.col.stat')) + '</i></span>' : '') + '</td>' +
        '<td class="num"' + l('wr.col.total') + '>' + tons(o.mass) + '</td><td class="num"' + l('wr.col.jump') + '>' + tons(o.jump) + '</td><td class="num"' + l('wr.col.regen') + '>' + (o.regen ? tons(o.regen) : '') + '</td>' +
        '<td class="num"' + l('wr.col.life') + '>' + (o.life ? nf(o.life, 1) + ' h' : '') + '</td></tr>';
    }).join('') + '</tbody></table>';
    var count = '<span class="note" id="wrCount">' + esc(t('wr.count', rows.length)) + '</span>';
    if (keepInput && $('wrList')) { $('wrList').innerHTML = table; $('wrCount').outerHTML = count; return; }
    $('wrOut').innerHTML = '<div class="wr-find"><input id="wrQ" type="search" autocomplete="off" spellcheck="false" placeholder="' + esc(t('wr.search')) + '" aria-label="' + esc(t('wr.search')) + '" value="' + esc(q) + '">' +
      count + '</div><div class="wr-scroll" id="wrList">' + table + '</div><p class="note">' + esc(t('wr.listNote')) + '</p>' +
      '<p class="note">' + ['S', 'M', 'L', 'XL'].map(function (s) { return esc(t('wr.size.' + s)); }).join(' · ') + '</p>';
  }
  function renderJump() {
    var km = function (v) { return nf(v, 1) + ' km'; };
    var span = function (r) { return km(r[0]) + ' ~ ' + km(r[1]); };
    var h = '<table class="ds-t wr-t wr-jump"><thead><tr><th>' + esc(t('wr.col.ship')) + '</th><th class="num">' + esc(t('wr.col.mass')) + '</th><th class="num">' + esc(t('wr.col.base')) + '</th>' +
      '<th class="num">' + esc(t('wr.col.fresh')) + '</th><th class="num">' + esc(t('wr.col.crit')) + '</th></tr></thead><tbody>' + JUMP.map(function (r) {
        var l = function (k) { return ' data-l="' + esc(t(k)) + '"'; };
        return '<tr><td class="wr-jn">' + esc(t('wr.ship.' + r[0])) + '</td><td class="num"' + l('wr.col.mass') + '>' + nf(r[1]) + ' t</td><td class="num"' + l('wr.col.base') + '>' + km(r[2]) + '</td>' +
          '<td class="num"' + l('wr.col.fresh') + '>' + span(toRange(r[2], DEV_FRESH)) + '</td><td class="num"' + l('wr.col.crit') + '>' + span(toRange(r[2], DEV_CRIT)) + '</td></tr>';
      }).join('') + '</tbody></table><p class="note">' + esc(t('wr.jumpSub')) + '</p><ul class="wr-notes">' +
      ['wr.jump1', 'wr.jump2', 'wr.jump3', 'wr.jump4'].map(function (k) { return '<li>' + esc(t(k)) + '</li>'; }).join('') + '</ul>' +
      '<p class="note">' + esc(t('wr.jumpSrc')) + ' <a href="https://www.eveonline.com/news/view/into-the-known-unknowns" target="_blank" rel="noopener">eveonline.com</a></p>';
    $('wrOut').innerHTML = h;
  }

  // ---------- sleeper sites (data/whsites.js) ----------
  var WS_PICKS = ['1', '2', '3', '4', '5', '6', 'gas', 'ore', 'cap'], WS_KINDS = ['anom', 'relic', 'data'];
  function loadSites() {
    if (!sReq) sReq = (root.WC_WHSITES ? Promise.resolve() : api.loadScript('data/whsites.js')).then(function () { S = root.WC_WHSITES || null; if (!S) throw new Error('none'); });
    return sReq;
  }
  function isk(v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v);
    return a >= 1e9 ? nf(v / 1e9, 2) + 'B' : a >= 1e6 ? nf(v / 1e6, 1) + 'M' : a >= 1e3 ? nf(v / 1e3, 0) + 'K' : nf(v, 0);
  }
  // what a site asks of the ship that runs it: the heaviest wave's DPS and which effects any wave brings
  function siteSum(st) {
    var out = { dps: 0, ehp: 0, scram: 0, web: 0, neut: 0, rr: 0 };
    st.waves.forEach(function (w) {
      var tot = w[2] || [];
      out.dps = Math.max(out.dps, tot[4] || 0); out.ehp += tot[6] || 0;
      w[1].forEach(function (n) {
        var x = S.npc[n[1]] || [];
        if (x[1]) out.scram = 1; if (x[2]) out.web = 1; if (x[3]) out.neut = 1; if (x[4]) out.rr = 1;
      });
    });
    return out;
  }
  // the order in use: gas and ore sites go by resource value first, the others by blue loot
  function wsBy(res) { var ok = res ? ['val', 'loot', 'name'] : ['loot', 'ie', 'name']; return ok.indexOf(ws.by) >= 0 ? ws.by : ok[0]; }
  function wsSites() {
    var c = ws.c, list = S.sites.filter(function (st) { return String(st.c) === c && (!ws.k || st.k === ws.k); }), qq = ws.q.trim().toLowerCase();
    if (qq) list = list.filter(function (st) { return st.n.toLowerCase().indexOf(qq) >= 0 || st.waves.some(function (w) { return w[1].some(function (n) { return n[1].toLowerCase().indexOf(qq) >= 0; }); }); });
    var by = wsBy(c === 'gas' || c === 'ore'), key = by === 'name' ? null : by;
    return list.slice().sort(function (a, b) { return key ? (b[key] || 0) - (a[key] || 0) || a.n.localeCompare(b.n) : a.n.localeCompare(b.n); });
  }
  function chip(k, on, label, extra) { return '<button type="button" data-ws="' + k + '" aria-pressed="' + on + '"' + (extra || '') + '>' + label + '</button>'; }
  function renderSites(keepInput) {
    if (!S) {
      $('wrOut').innerHTML = '<p class="note">' + esc(t('wr.loading')) + '</p>';
      loadSites().then(function () { if (tab === 'sites') renderSites(); }, function () { sReq = null; if (tab === 'sites') $('wrOut').innerHTML = '<p class="note">' + esc(t('wr.fail')) + '</p>'; });
      return;
    }
    if (WS_PICKS.indexOf(ws.c) < 0) ws.c = '1';
    var res = ws.c === 'gas' || ws.c === 'ore', cap = ws.c === 'cap';
    var body = cap ? capHtml() : sitesHtml(res);
    if (keepInput && $('wsList')) { $('wsList').innerHTML = body; return; }
    var h = srcHtml() +
      '<div class="wr-pick ws-pick" role="group" aria-label="' + esc(t('wr.pick')) + '"><span>' + esc(t('wr.pick')) + '</span>' + WS_PICKS.map(function (c) {
        var lab = /^\d$/.test(c) ? 'C' + c : t('ws.' + c);
        return chip('c:' + c, ws.c === c, esc(lab), /^\d$/.test(c) ? ' class="ch-cls ch-c' + c + '"' : ' class="wr-all"');
      }).join('') + '</div>';
    if (!cap) {
      h += '<div class="wr-find ws-find">' + (res ? '' : '<div class="wr-pick" role="group" aria-label="' + esc(t('ws.kind')) + '">' + chip('k:', !ws.k, esc(t('wr.all')), ' class="wr-all"') +
        WS_KINDS.map(function (k) { return chip('k:' + k, ws.k === k, '<i class="ws-kd ws-' + k + '"></i>' + esc(t('ws.k.' + k))); }).join('') + '</div>') +
        '<input id="wsQ" type="search" autocomplete="off" spellcheck="false" placeholder="' + esc(t('ws.search')) + '" aria-label="' + esc(t('ws.search')) + '" value="' + esc(ws.q) + '">' +
        '<div class="wr-pick" role="group" aria-label="' + esc(t('ws.sort')) + '"><span>' + esc(t('ws.sort')) + '</span>' +
        (res ? [['val', 'ws.val'], ['loot', 'ws.loot'], ['name', 'ws.byName']] : [['loot', 'ws.loot'], ['ie', 'ws.ie'], ['name', 'ws.byName']]).map(function (x) {
          return chip('by:' + x[0], wsBy(res) === x[0], esc(t(x[1])), ' class="wr-all"');
        }).join('') + '</div></div>';
      if (ws.c === '5' || ws.c === '6') h += '<p class="note ws-cnote">' + esc(t('ws.dtaNote')) + '</p>';
    }
    h += '<div id="wsList" class="ws-list">' + body + '</div>' + (cap ? '' : '<p class="note">' + esc(t(res ? 'ws.priceNote' : 'ws.sumNote')) + '</p>') + srcFoot();
    $('wrOut').innerHTML = h;
  }
  function srcHtml() {
    return '<p class="ws-src">' + esc(t('ws.src', S.src.at || '–')) + ' <a href="' + esc(S.src.url) + '" target="_blank" rel="noopener">' + esc(t('ws.srcOpen')) + ' ↗</a></p>';
  }
  function srcFoot() { return '<p class="note">' + esc(t('ws.thanks')) + '</p>'; }
  function flag(on, k) { return on ? '<span class="ws-fx ws-fx-' + k + '" title="' + esc(t('ws.' + k)) + '">' + esc(t('ws.' + k)) + '</span>' : ''; }
  function sitesHtml(res) {
    var list = wsSites();
    if (!list.length) return '<p class="note">' + esc(t('ws.none')) + '</p>';
    return '<p class="note ws-count">' + esc(t('ws.count', list.length)) + '</p>' + list.map(function (st) {
      var sm = siteSum(st), id = st.c + ':' + st.n;
      var head = '<summary><span class="ws-kind ws-' + st.k + '">' + esc(t('ws.k.' + st.k)) + '</span><b class="ws-name">' + esc(st.n) + '</b>' +
        '<span class="ws-money">' + (res ? '<span class="ws-val" title="' + esc(t('ws.val')) + '">' + esc(t('ws.valV', isk(st.val || null))) + '</span>' : '') +
        '<span class="ws-loot" title="' + esc(t('ws.loot')) + '">' + esc(t('ws.lootV', isk(st.loot))) + '</span></span>' +
        '<span class="ws-meta">' + esc(t('ws.meta', nf(st.ie), nf(sm.dps), st.waves.length)) + '</span>' +
        '<span class="ws-fxs">' + flag(sm.scram, 'scram') + flag(sm.web, 'web') + flag(sm.neut, 'neut') + flag(sm.rr, 'rr') + '</span></summary>';
      return '<details class="ws-site" data-site="' + esc(id) + '"' + (wsOpen[id] ? ' open' : '') + '>' + head + '<div class="ws-body">' + wavesHtml(st) + (res ? resHtml(st) : '') +
        (st.note ? '<p class="note ws-memo"><b>' + esc(t('ws.memo')) + '</b> ' + esc(st.note) + '</p>' : '') + '</div></details>';
    }).join('');
  }
  function wavesHtml(st) {
    var cols = [['ws.qty', 'num'], ['ws.npc', ''], ['ws.size', ''], ['ws.scram', 'num'], ['ws.web', 'num'], ['ws.neut', 'num'], ['ws.rr', 'num'], ['ws.sig', 'num'], ['ws.orbit', 'num'], ['ws.dps', 'num'], ['ws.ehp', 'num']];
    var n0 = function (v) { return v ? nf(Math.abs(v)) : ''; };   // neut is a drain the sheet writes as a negative number
    return '<div class="wr-scroll"><table class="ds-t wr-t ws-t"><thead><tr>' + cols.map(function (c) { return '<th class="' + c[1] + '">' + esc(t(c[0])) + '</th>'; }).join('') + '</tr></thead>' +
      st.waves.map(function (w) {
        var tot = w[2] || [], label = /^Wave (\d+)$/.exec(w[0]);
        return '<tbody><tr class="ws-wave"><th colspan="3">' + esc(label ? t('ws.wave', label[1]) : t('ws.def')) + '</th><td class="num">' + n0(tot[0]) + '</td><td class="num">' + n0(tot[1]) + '</td><td class="num">' + n0(tot[2]) +
          '</td><td class="num">' + n0(tot[3]) + '</td><td></td><td></td><td class="num">' + n0(tot[4]) + '</td><td class="num">' + n0(tot[6]) + '</td></tr>' + w[1].map(function (n) {
            var x = S.npc[n[1]] || [];
            return '<tr class="ws-npc' + (n[2] ? ' ws-tag-' + n[2] : '') + '"><td class="num">' + nf(n[0]) + '</td><td class="ws-nn">' + esc(n[1]) +
              (n[2] ? ' <span class="ws-tag ws-tag-' + n[2] + '" title="' + esc(t('ws.tip.' + n[2])) + '">' + esc(t('ws.t.' + n[2])) + '</span>' : '') + '</td>' +
              '<td class="ws-sz" title="' + esc(t('ws.sz.' + x[0])) + '">' + esc(t('ws.sz.' + x[0])) + '</td><td class="num">' + n0(x[1]) + '</td><td class="num">' + n0(x[2]) + '</td><td class="num">' + n0(x[3]) +
              '</td><td class="num">' + n0(x[4]) + '</td><td class="num">' + n0(x[5]) + '</td><td class="num">' + (x[7] ? nf(x[7] / 1000, 1) + ' km' : '') + '</td><td class="num">' + n0(x[9]) + '</td><td class="num">' + n0(x[11]) + '</td></tr>';
          }).join('') + '</tbody>';
      }).join('') + '</table></div>';
  }
  function resHtml(st) {
    if (!st.res || !st.res.length) return '';
    return '<div class="wr-scroll"><table class="ds-t wr-t ws-res"><thead><tr><th>' + esc(t('ws.res')) + '</th><th class="num">' + esc(t('ws.units')) + '</th><th class="num">m³</th><th class="num">' + esc(t('ws.isk')) + '</th></tr></thead><tbody>' +
      st.res.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td class="num">' + nf(r[1]) + '</td><td class="num">' + nf(r[2]) + '</td><td class="num">' + esc(isk(r[3])) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><th>' + esc(t('ws.val')) + '</th><td></td><td class="num">' + nf(st.res.reduce(function (a, r) { return a + r[2]; }, 0)) + '</td><td class="num"><b>' + esc(isk(st.val)) + '</b></td></tr></tfoot></table></div>';
  }
  // the capital escalations: the Drifter battleships and the Upgraded Avenger
  function capHtml() {
    var rows = [['ws.scram', 1], ['ws.web', 2], ['ws.neut', 3], ['ws.sig', 5], ['ws.speed', 6], ['ws.orbit', 7], ['ws.vel', 8], ['ws.dps', 9]];
    return S.caps.map(function (c) {
      var x = c.npc;
      return '<section class="ws-cap"><h3 class="gk-h">' + esc(c.n) + ' <span class="ws-loot">' + esc(t('ws.lootV', isk(c.loot))) + '</span></h3>' +
        '<p class="note">' + esc(t('ws.cap.' + (c.kind === 'avenger' ? 'avenger' : /Recon/.test(c.n) ? 'recon' : 'response'))) + '</p>' +
        '<div class="ws-capg"><dl class="ws-capd">' + rows.map(function (r) {
          var v = x[r[1]];
          return '<div><dt>' + esc(t(r[0])) + '</dt><dd>' + (r[0] === 'ws.orbit' ? nf(v / 1000, 1) + ' km' : r[0] === 'ws.vel' || r[0] === 'ws.speed' ? nf(v) + ' m/s' : nf(Math.abs(v))) + '</dd></div>';
        }).join('') + '<div><dt>EHP</dt><dd>' + nf(c.ehp[0]) + ' ~ ' + nf(c.ehp[1]) + '</dd></div></dl>' +
        '<div class="wr-scroll"><table class="ds-t wr-t ws-res"><thead><tr><th></th><th class="num">HP</th><th class="num">EM</th><th class="num">' + esc(t('gr.ex')) + '</th><th class="num">' + esc(t('gr.ki')) + '</th><th class="num">' + esc(t('gr.th')) + '</th></tr></thead><tbody>' +
        c.hp.map(function (h) { return '<tr><th>' + esc(t('pvp.layer.' + (h[0] === 'structure' ? 'hull' : h[0]))) + '</th><td class="num">' + nf(h[1]) + '</td>' + h[2].map(function (v) { return '<td class="num">' + nf(v) + '%</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table></div></div></section>';
    }).join('') + '<p class="note">' + esc(t('ws.capNote')) + '</p>';
  }

  // opt: the utility tab's api ({t, lang, load, save, loadScript})
  function mount(section, opt, onChange) { onTab=onChange; api = opt; build(section); setLang(); }
  function setLang() {
    if (!built) return;
    tabs();
    render();
  }
  function show() { if (built) { shown = true; render(); } }
  // open the page on one tab (the chain tab's effect box links here)
  function open(k, c, code) {
    if (k==='list' && code!=null) q=code;
    if (c >= 1 && c <= 6 || c === 13) { pick = c; api.save('whrefPick', pick); } else if (c >= 14 && c <= 18) { pick = 14; api.save('whrefPick', pick); }
    if (built) go(k); else tab = k;
  }

  root.WCWhRef = { tabKey:function(){return tab;}, mount: mount, setLang: setLang, show: show, open: open, model: model, effects: effects, fxName: fxName, FXN: FXN, sizeOf: sizeOf, toRange: toRange,
    matches: matches, sorted: sorted, SRC: SRC, JUMP: JUMP, TABS: TABS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCWhRef;
})(typeof window !== 'undefined' ? window : globalThis);
