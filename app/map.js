/* Cat's Eye — CCP's 2D map of New Eden (Pochven above Exordium) with shortest and safer gate
   routes (optionally through Turnur/Thera wormholes, avoiding chosen systems), jump drive ranges and
   paths in light years, sovereignty blocs, sovereignty fights, killer counts (7/90 days), last-hour
   activity, Pochven exits and the viewer's bookmarks. UI in Korean, English, Russian and Japanese.

   Data: window.WC_MAP / WC_LIVE (data/map.js, data/map_live.js; built by tools/build_map.py) or, when
   served as a web page, map-static.json / map-live.json. Refresh: the Windows app (window.wcDesktop)
   rebuilds everything including killmails; a page opened from a file rebuilds the ESI/EVE-Scout part
   with app/live.js. Bookmarks: the host's `db` store when there is one (synced per person),
   otherwise localStorage. */
(function () {
  'use strict';

  var TX = window.WCText;
  var LANGS = ['ko', 'en', 'ru', 'ja'], LI = { ko: 0, en: 1, ru: 2, ja: 3 };
  var TZ = { ko: 540, en: 0, ru: 0, ja: 540 };   // KST / EVE time (UTC) / EVE time / JST
  // Base jump range in light years (SDE attribute jumpDriveRange); Jump Drive Calibration +20% per level.
  var SHIPS = [
    { id: 'cap', base: 3.5 }, { id: 'lancer', base: 4.0 }, { id: 'super', base: 3.0 }, { id: 'blops', base: 4.0 }, { id: 'jf', base: 5.0 }
  ];
  var SIZES = ['small', 'medium', 'large', 'xlarge', 'capital'];   // EVE-Scout max_ship_size
  var HUB = { turnur: { color: '#2fd1c1' }, thera: { color: '#e45fc8' } };
  var ROUTE = { short: '#5fb3e6', safe: '#5fca86' };
  var POCH = '#ff4d5e', POCH_FILL = '#c7404f', CAMP = '#f0932b', AVOID = '#ff5c5c';
  var HOME = ['Niarja', 'Archee', 'Kino'], BORDER = ['Senda', 'Ahtila', 'Arvasaras', 'Sakenta', 'Urhinichi', 'Otanuomi'];
  // In-game security colours, 0.0 and below .. 1.0.
  var SEC = ['#8d3264', '#731f1f', '#bb1116', '#ce440f', '#dc6d07', '#f3fd82', '#71e554', '#60dba3', '#4ecef8', '#399aeb', '#2c75e1'];
  var HEAT = ['#3b4249', '#8c7650', '#e0873a', '#e23b2e', '#9e0a12'];   // little → a lot: colourless grey to deep red
  var NPC = '#5f6577', EMPIRE = '#262f3a', OFF = '#1f2731';
  var BM_PALETTE = ['#ff6b6b', '#ff9f43', '#f2c14e', '#9fd65a', '#3ecf8e', '#22d3ee', '#4aa8ff', '#9a86ff', '#f472b6', '#e4e8f5'];
  var JITA = 30000142, AMARR = 30002187, TURNUR = 30002086;
  var CARD_DEFAULT = { info: true, measure: true, bm: true, wh: false, camp: false, legend: true, source: false };
  var MODES = ['sec', 'sov', 'k7', 'k90', 'h', 'bm'];

  var M, L, S = [], adj = [], byId = {}, regions = [], regionsBySize = [], cons = [], alliances = [], camps = [];
  var lang = 'ko';
  var state = {
    mode: 'sov', hour: 'ship', ship: 'cap', jdc: 5, sel: -1, menu: -1, start: -1, goal: -1,
    rangeOn: false, gateN: 0, inRange: null, routes: { short: null, safe: null }, show: { short: true, safe: true }, hops: null,
    layers: { turnur: true, thera: true, poch: false, camp: false }, whRoute: true, whSize: 0, avoid: new Set()
  };
  var wh = { list: [], at: '', live: false }, THERA = -1, whAdj = [], pochMax = 0.01, pochDist = null;
  var view = { k: 1, ox: 0, oy: 0 }, W = 0, H = 0, dpr = 1, canvas, ctx, raf = 0;
  var killMax = { k7: 1, k90: 1, ship: 1, npc: 1, jump: 1 };
  var isDesktop = !!window.wcDesktop;
  var onClaude = /claude/.test(location.hostname);

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(key, def) { try { var v = localStorage.getItem('wcmap:' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function save(key, v) { try { localStorage.setItem('wcmap:' + key, JSON.stringify(v)); } catch (e) { /* storage may be blocked */ } }
  function t(key) {
    var row = TX[key];
    var s = row ? (row[LI[lang]] || row[1] || row[0]) : key;
    var args = arguments;
    return String(s).replace(/\{(\d)\}/g, function (_, n) { var v = args[+n + 1]; return v == null ? '' : v; });
  }
  function tr(row) { return row ? (row[LI[lang]] || row[1] || row[0]) : ''; }
  function nm(o) { return o.nm[LI[lang]] || o.nm[1]; }
  function dispSec(v) { return v > 0 && v < 0.05 ? 0.1 : Math.round(v * 10) / 10; }
  function secColor(ds) { return SEC[Math.max(0, Math.min(10, Math.round(ds * 10)))]; }
  function secBadge(ds) { return '<span class="sec-badge" style="color:' + secColor(ds) + '">' + ds.toFixed(1) + '</span>'; }
  function fmt(n, d) { return n.toFixed(d); }
  function num(n) { return Number(n).toLocaleString(lang === 'ko' ? 'ko-KR' : lang); }
  function pct(x) { return x >= 0.995 ? '100%' : x < 0.005 ? '<1%' : Math.round(x * 100) + '%'; }
  function hhmm(min) { min = ((min % 1440) + 1440) % 1440; return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); }
  function when(iso) {   // "11/29 18:41" in the language's time zone
    var ms = Date.parse(iso); if (isNaN(ms)) return '';
    var d = new Date(ms + TZ[lang] * 60000);
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  }
  function lerpColor(a, b, k) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = (pa >> 16) + ((pb >> 16) - (pa >> 16)) * k, g = ((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * k, bl = (pa & 255) + ((pb & 255) - (pa & 255)) * k;
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(bl) + ')';
  }
  function ramp(k) {
    k = Math.max(0, Math.min(1, k)) * (HEAT.length - 1);
    var i = Math.min(HEAT.length - 2, Math.floor(k));
    return lerpColor(HEAT[i], HEAT[i + 1], k - i);
  }
  function alpha(hex, a) { var p = parseInt(hex.slice(1), 16); return 'rgba(' + (p >> 16) + ',' + ((p >> 8) & 255) + ',' + (p & 255) + ',' + a + ')'; }
  function ly(a, b) { var dx = a.X - b.X, dy = a.Y - b.Y, dz = a.Z - b.Z; return Math.sqrt(dx * dx + dy * dy + dz * dz); }
  function ship() { return SHIPS.filter(function (x) { return x.id === state.ship; })[0] || SHIPS[0]; }
  function shipName(s) { return tr(TX.ships[(s || ship()).id]); }
  function range() { return ship().base * (1 + 0.2 * state.jdc); }
  function secClass(s) { return s.ds >= 0.5 ? 'H' : s.ds > 0 ? 'L' : 'N'; }
  function sizeName(n) { return TX.sizes[LI[lang]][n] || TX.sizes[1][n]; }
  function blocName(key) { return tr(TX.blocNames[key]) || (L.b[key] && L.b[key][0]) || key; }
  function factionName(fid) { var f = L.f && L.f[fid]; return Array.isArray(f) ? (f[LI[lang]] || f[1]) : (f || String(fid)); }
  var indieCache = {};
  function indieColor(id) {   // independent alliances: one colour each (golden-angle hues)
    if (!indieCache[id]) { var h = Math.round(((id * 0.6180339887) % 1) * 360); indieCache[id] = 'hsl(' + h + ', 58%, 62%)'; }
    return indieCache[id];
  }
  function allianceColor(a) { return a.bloc === 'indie' ? indieColor(a.id) : (L.b[a.bloc] || ['', '#888'])[1]; }
  function hoursLeft(iso) { return (Date.parse(iso) - Date.now()) / 3600000; }
  function leftText(h) { return h < 1 ? t('lessHour') : t('hours', Math.floor(h)); }
  function link(i, text) { return '<button type="button" class="link" data-go="' + i + '">' + esc(text == null ? nm(S[i]) : text) + '</button>'; }

  // ---------- data ----------
  function prep() {
    byId = {}; indieCache = {};
    regions = M.r.map(function (r) { return { id: r[0], nm: [r[1], r[2], r[3] || r[2], r[4] || r[2]], en: r[2], sx: 0, sy: 0, n: 0 }; });
    cons = M.c.map(function (c) { return { id: c[0], nm: [c[1], c[2], c[4] || c[2], c[5] || c[2]], r: c[3], sx: 0, sy: 0, n: 0 }; });
    S = M.s.map(function (r, i) {
      var s = { i: i, id: r[0], nm: [r[1], r[2], r[11] || r[2], r[12] || r[2]], en: r[2], x: r[3], y: -r[4], X: r[5], Y: r[6], Z: r[7], sec: r[8], c: r[9], st: r[10] };
      s.ds = dispSec(s.sec);
      s.r = cons[s.c].r;
      s.poch = regions[s.r].en === 'Pochven';
      s.noRoute = s.en === 'Zarzakh';
      s.canJump = s.ds <= 0.4 && !s.noRoute && !s.poch;   // no cyno in highsec, Zarzakh or Pochven
      s.search = s.nm.map(function (x) { return String(x).toLowerCase(); });
      byId[s.id] = i;
      var c = cons[s.c], g = regions[s.r];
      c.sx += s.x; c.sy += s.y; c.n++; g.sx += s.x; g.sy += s.y; g.n++;
      return s;
    });
    cons.forEach(function (c) { c.x = c.sx / c.n; c.y = c.sy / c.n; });
    regions.forEach(function (g) { g.x = g.sx / g.n; g.y = g.sy / g.n; });
    regionsBySize = regions.slice().sort(function (a, b) { return b.n - a.n; });
    adj = S.map(function () { return []; });
    for (var k = 0; k < M.g.length; k += 2) { adj[M.g[k]].push(M.g[k + 1]); adj[M.g[k + 1]].push(M.g[k]); }
    THERA = S.length;   // virtual node for routes through Thera (not on the k-space map)
    prepLive();
    (M.p || []).forEach(function (p) { S[p[0]].pochCands = p[1]; p[1].forEach(function (c) { S[c].pochFrom.push(p[0]); }); });
    pochMax = 0.01;
    (M.pc || []).forEach(function (p) { S[p[0]].pochChance = p[1]; if (!S[p[0]].poch) pochMax = Math.max(pochMax, p[1]); });
    pochDist = pochSummary();
  }
  // Everything that comes from WC_LIVE; run again after a refresh.
  function prepLive() {
    alliances = (L.a || []).map(function (a) { return { id: a[0], name: a[1], bloc: a[2], n: 0 }; });
    killMax = { k7: 1, k90: 1, ship: 1, npc: 1, jump: 1 };
    S.forEach(function (s) {
      var v = L.sov && L.sov[s.id];
      s.sov = v ? { a: v[0] >= 0 ? alliances[v[0]] : null, ai: v[0], f: v[1], adm: v[2], vs: v[3], ve: v[4] } : null;
      if (s.sov && s.sov.a) s.sov.a.n++;
      s.fw = L.fw ? L.fw[s.id] : null;
      s.k = (L.k && L.k[s.id]) || [0, 0];
      s.h = (L.h && L.h[s.id]) || [0, 0, 0, 0];
      s.camp = null; s.pochFrom = s.pochFrom || []; if (s.pochChance == null) s.pochChance = 0;
      killMax.k7 = Math.max(killMax.k7, s.k[0]); killMax.k90 = Math.max(killMax.k90, s.k[1]);
      killMax.ship = Math.max(killMax.ship, s.h[0] + s.h[1]); killMax.npc = Math.max(killMax.npc, s.h[2]); killMax.jump = Math.max(killMax.jump, s.h[3]);
    });
    camps = (L.camp || []).map(function (c) {
      var i = byId[c[0]]; if (i == null) return null;
      var o = { i: i, type: c[1], def: c[2] >= 0 ? alliances[c[2]] : null, start: c[3], ds: c[4], as: c[5] };
      S[i].camp = o;
      return o;
    }).filter(Boolean).sort(function (a, b) { return Date.parse(a.start) - Date.parse(b.start); });
    setWh((L.wh && L.wh.list) || [], (L.wh && L.wh.at) || '', !!(L.wh && L.wh.live));
  }
  function pochType(s) { return HOME.indexOf(s.en) >= 0 ? 'home' : BORDER.indexOf(s.en) >= 0 ? 'border' : 'inner'; }
  function pochSummary() {   // the 27 C729 exits on average: one per Pochven system, spread over its candidates
    var reg = {}, sec = { H: 0, L: 0, N: 0, P: 0 };
    S.forEach(function (s) {
      if (!s.pochCands) return;
      var n = s.pochCands.length;
      s.pochCands.forEach(function (c) {
        var x = S[c];
        if (x.poch) { sec.P += 1 / n; return; }
        sec[secClass(x)] += 1 / n;
        reg[x.r] = (reg[x.r] || 0) + 1 / n;
      });
    });
    return { reg: Object.keys(reg).map(function (r) { return [+r, reg[r]]; }).sort(function (a, b) { return b[1] - a[1]; }), sec: sec };
  }

  // Wormhole links: [hub, exitSystemId (0 = J-space), exitName, exitClass, size, expiresAt, type]
  function setWh(list, at, live) {
    wh = { list: list.map(function (w) { return { hub: w[0], i: byId[w[1]], name: w[2], cls: w[3], size: Math.max(0, SIZES.indexOf(w[4])), exp: w[5], type: w[6] }; }), at: at, live: live };
    buildWhAdj();
  }
  function openWh() { return wh.list.filter(function (w) { return hoursLeft(w.exp) > 0; }); }
  function activeWh() { return openWh().filter(function (w) { return state.layers[w.hub]; }); }
  function buildWhAdj() {
    whAdj = new Array(S.length + 1);
    for (var n = 0; n <= S.length; n++) whAdj[n] = [];
    activeWh().forEach(function (w) {
      if (w.i == null || w.size < state.whSize) return;
      var hub = w.hub === 'thera' ? THERA : byId[TURNUR];
      if (hub == null) return;
      whAdj[hub].push({ to: w.i, hub: w.hub }); whAdj[w.i].push({ to: hub, hub: w.hub });
    });
  }

  // ---------- routes ----------
  function isHigh(i) { return i < S.length && S[i].ds >= 0.5 && !S[i].poch; }
  function heapPush(h, x) { h.push(x); var i = h.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; var tmp = h[p]; h[p] = h[i]; h[i] = tmp; i = p; } }
  function heapPop(h) {
    var top = h[0], last = h.pop();
    if (h.length) {
      h[0] = last; var i = 0;
      for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; var tmp = h[m]; h[m] = h[i]; h[i] = tmp; i = m; }
    }
    return top;
  }
  // safe: each lowsec/null/wormhole system entered costs 10,000 jumps, like the in-game "safer" setting.
  function findRoute(a, b, safe, useWh, avoid) {
    if (a < 0 || b < 0) return null;
    var N = S.length + 1, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), via = {}, heap = [[0, a]];
    dist[a] = 0;
    function relax(u, v, hub) {
      if (v < S.length && v !== b && (S[v].noRoute || (avoid && avoid.has(S[v].id)))) return;
      var nd = dist[u] + (safe && !isHigh(v) ? 10000 : 1);
      if (nd < dist[v]) { dist[v] = nd; prev[v] = u; if (hub) via[v] = hub; else delete via[v]; heapPush(heap, [nd, v]); }
    }
    while (heap.length) {
      var top = heapPop(heap), u = top[1];
      if (top[0] > dist[u]) continue;
      if (u === b) break;
      var nb = u < S.length ? adj[u] : [];
      for (var j = 0; j < nb.length; j++) relax(u, nb[j], null);
      if (useWh) for (var k = 0; k < whAdj[u].length; k++) relax(u, whAdj[u][k].to, whAdj[u][k].hub);
    }
    if (dist[b] === Infinity) return null;
    var path = [b];
    while (prev[path[path.length - 1]] >= 0) path.push(prev[path[path.length - 1]]);
    path.reverse();
    var legs = [], whJumps = 0, risky = 0;
    for (var n = 1; n < path.length; n++) {
      var x = path[n - 1], y = path[n];
      if (y !== THERA && !isHigh(y)) risky++;
      if (y === THERA) continue;
      if (x === THERA) { legs.push({ a: path[n - 2], b: y, hub: 'thera' }); whJumps += 2; continue; }
      if (via[y]) whJumps++;
      legs.push({ a: x, b: y, hub: via[y] || null });
    }
    return { path: path, legs: legs, jumps: path.length - 1, whJumps: whJumps, risky: risky, key: path.join(',') };
  }
  function gateBall(i, n) {   // systems within n gate jumps
    var d = new Map(); d.set(i, 0);
    var q = [i], h = 0;
    while (h < q.length) {
      var u = q[h++];
      if (d.get(u) >= n) continue;
      adj[u].forEach(function (v) { if (!d.has(v) && !S[v].noRoute) { d.set(v, d.get(u) + 1); q.push(v); } });
    }
    return d;
  }

  // Grid over 3D light-year positions so range queries only look at nearby cells.
  var grid = null, gridSize = 0;
  function buildGrid(r) {
    if (grid && gridSize === r) return;
    grid = new Map(); gridSize = r;
    S.forEach(function (s) {
      if (!s.canJump) return;
      var key = Math.floor(s.X / r) + ',' + Math.floor(s.Y / r) + ',' + Math.floor(s.Z / r);
      var cell = grid.get(key); if (!cell) grid.set(key, cell = []); cell.push(s.i);
    });
  }
  function within(i, r) {
    buildGrid(r);
    var s = S[i], cx = Math.floor(s.X / r), cy = Math.floor(s.Y / r), cz = Math.floor(s.Z / r), out = [];
    for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) for (var dz = -1; dz <= 1; dz++) {
      var cell = grid.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz));
      if (!cell) continue;
      for (var j = 0; j < cell.length; j++) { var x = cell[j]; if (x !== i && ly(s, S[x]) <= r + 1e-9) out.push(x); }
    }
    return out;
  }
  function capPath(a, b, r) {
    if (a < 0 || b < 0) return null;
    if (!S[b].canJump) return { blocked: true };
    var prev = new Map(); prev.set(a, -1);
    var q = [a], h = 0;
    while (h < q.length) {
      var u = q[h++];
      if (u === b) break;
      var n = within(u, r);
      for (var j = 0; j < n.length; j++) if (!prev.has(n[j])) { prev.set(n[j], u); q.push(n[j]); }
    }
    if (!prev.has(b)) return { none: true };
    var path = [b];
    while (prev.get(path[path.length - 1]) >= 0) path.push(prev.get(path[path.length - 1]));
    return { path: path.reverse() };
  }

  // ---------- bookmarks + avoided systems (one record, synced through the host's db when present) ----------
  var bm = { items: {}, mode: 'local', ref: null, writing: false, again: false, early: false, err: '' };
  function bmDefaults() { var o = {}; (L.bm || []).forEach(function (b, n) { o[b[0]] = { c: b[1], n: '', t: n, d: 1 }; }); return o; }
  function bmOf(i) { return i >= 0 && i < S.length ? bm.items[S[i].id] : null; }
  function bmNote(it, s) { return it.n || (it.d && TX.bmNotes[s.en] ? tr(TX.bmNotes[s.en]) : nm(regions[s.r])); }
  function bmInit() {
    var saved = load('bm', null);
    bm.items = saved && saved.items ? saved.items : bmDefaults();
    state.avoid = new Set(saved && saved.avoid ? saved.avoid : []);
    bm.mode = isDesktop ? 'desktop' : 'local';
    if (isDesktop || !(window.claude && typeof window.claude.use === 'function')) return;
    bm.mode = 'connecting';
    Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (r) {
      var db = r[0], user = r[1];
      if (!db || !user) { bm.mode = 'local'; renderBm(); return null; }
      return user.id().then(function (uid) {
        if (!uid) { bm.mode = 'local'; renderBm(); return; }
        bm.ref = db.doc('data/users/' + uid + '/bookmarks');
        var timer = setTimeout(function () { if (bm.mode === 'connecting') { bm.mode = 'slow'; renderBm(); } }, 10000);
        bm.ref.onSnapshot(function (snap) {
          if (!snap.metadata.fromCache) clearTimeout(timer);
          if (bm.early) { bm.early = false; bmWrite(); }
          else if (snap.exists && !bm.writing && !snap.metadata.hasPendingWrites) {
            var d = snap.data();
            if (d && d.items) bm.items = JSON.parse(JSON.stringify(d.items));
            if (d && d.avoid) state.avoid = new Set(d.avoid);
          }
          bm.mode = 'sync'; renderBm(); renderInfo(); renderLegend(); recompute();
        }, function () { clearTimeout(timer); bm.ref = null; bm.mode = 'local'; renderBm(); });
      });
    }).catch(function () { bm.mode = 'local'; renderBm(); });
  }
  function bmWrite() {
    if (!bm.ref) return;
    if (bm.writing) { bm.again = true; return; }
    bm.writing = true; bm.again = false;
    bm.ref.set({ v: 2, items: bm.items, avoid: Array.from(state.avoid) }).then(function () {
      bm.writing = false; bm.err = ''; if (bm.again) bmWrite(); renderBm();
    }, function (e) { bm.writing = false; bm.err = (e && e.code) || 'error'; renderBm(); });
  }
  function bmChanged() {
    save('bm', { items: bm.items, avoid: Array.from(state.avoid) });
    if (bm.mode === 'connecting' || bm.mode === 'slow') bm.early = true;
    bmWrite();
    renderBm(); renderInfo(); renderLegend(); draw();
  }
  function bmSet(i, color) {
    var id = S[i].id, cur = bm.items[id];
    bm.items[id] = { c: color, n: cur ? cur.n : '', t: cur ? cur.t : Date.now(), d: cur ? cur.d : 0 };
    bmChanged();
  }
  function bmRemove(i) { delete bm.items[S[i].id]; bmChanged(); }
  function bmMemo(i, text) {
    var it = bm.items[S[i].id]; if (!it) return;
    text = text.trim().slice(0, 60);
    if (it.n === text) return;
    it.n = text; bmChanged();
  }
  function bmList() {
    return Object.keys(bm.items).map(function (id) { return { i: byId[id], it: bm.items[id] }; })
      .filter(function (x) { return x.i != null; }).sort(function (a, b) { return (a.it.t || 0) - (b.it.t || 0); });
  }
  function toggleAvoid(i) {
    var id = S[i].id;
    if (state.avoid.has(id)) state.avoid.delete(id); else state.avoid.add(id);
    bmChanged(); recompute();
  }
  function swatches(i, attr) {
    var cur = bmOf(i);
    return BM_PALETTE.map(function (c) {
      return '<button type="button" class="swatch" ' + attr + '="' + c + '" style="background:' + c + '" aria-pressed="' + (!!cur && cur.c === c) + '" aria-label="' + esc(t('bmColor')) + ' ' + c + '"></button>';
    }).join('') + (cur ? '<button type="button" class="swatch-off" ' + attr + '="off">' + esc(t('bmOff')) + '</button>' : '');
  }

  // ---------- view ----------
  function resize() {
    var rect = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    var fresh = !W;
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (fresh) fit(); else draw();
  }
  function fitTo(list, pad) {
    if (!list.length || !W) return;
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    list.forEach(function (i) { var s = S[i]; x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); });
    var w = Math.max(x1 - x0, 20), h = Math.max(y1 - y0, 20);
    view.k = Math.min((W - pad * 2) / w, (H - pad * 2) / h);
    view.ox = W / 2 - (x0 + x1) / 2 * view.k; view.oy = H / 2 - (y0 + y1) / 2 * view.k;
    draw();
  }
  function fit() { fitTo(S.map(function (s) { return s.i; }), 24); }
  function centerOn(i, k) {
    view.k = Math.max(view.k, k || 0);
    view.ox = W / 2 - S[i].x * view.k; view.oy = H / 2 - S[i].y * view.k;
    draw();
  }
  function zoomAt(px, py, f) {
    var k = Math.max(0.3, Math.min(60, view.k * f));
    f = k / view.k;
    view.ox = px - (px - view.ox) * f; view.oy = py - (py - view.oy) * f; view.k = k;
    draw();
  }
  function sx(s) { return s.x * view.k + view.ox; }
  function sy(s) { return s.y * view.k + view.oy; }

  // ---------- colours ----------
  function hourValue(s) { return state.hour === 'npc' ? s.h[2] : state.hour === 'jump' ? s.h[3] : s.h[0] + s.h[1]; }
  // Activity modes: value per system, its maximum, and log-scale helpers (colour and circle size grow together).
  function actInfo() {
    if (state.mode === 'k7') return { v: function (s) { return s.k[0]; }, max: killMax.k7 };
    if (state.mode === 'k90') return { v: function (s) { return s.k[1]; }, max: killMax.k90 };
    if (state.mode === 'h') return { v: hourValue, max: killMax[state.hour] };
    return null;
  }
  var ACT_GAMMA = 1.5;   // keeps the many quiet systems small and muted so the busy ones stand out
  function actT(v, max) { return v > 0 ? Math.pow(Math.log(v + 1) / Math.log(max + 1), ACT_GAMMA) : 0; }
  function actRadius(rad, q) { var s = q * q; return rad * (0.9 + 1.5 * s) + 2.8 * s; }
  function tickValue(q, max) { return Math.max(1, Math.round(Math.exp(Math.pow(q, 1 / ACT_GAMMA) * Math.log(max + 1)) - 1)); }
  function nodeColor(s) {
    if (state.mode === 'bm') { var b = bm.items[s.id]; return b ? b.c : OFF; }
    if (state.mode === 'sec') return secColor(s.ds);
    if (state.mode === 'sov') {
      if (s.poch) return POCH_FILL;
      if (s.sov && s.sov.a) return allianceColor(s.sov.a);
      if (s.ds <= 0 && s.sov && s.sov.f) return NPC;
      return EMPIRE;
    }
    var act = actInfo(), v = act.v(s);
    if (!v) return OFF;
    return ramp(actT(v, act.max));
  }

  // ---------- drawing ----------
  function draw() { if (!raf) raf = requestAnimationFrame(paint); }
  function paint() {
    raf = 0;
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var k = view.k, pad = 40;
    var vis = function (s) { var x = sx(s), y = sy(s); return x > -pad && x < W + pad && y > -pad && y < H + pad; };
    var rad = Math.max(1.3, Math.min(5, k * 1.05));
    var sel = state.sel >= 0 ? S[state.sel] : null;

    // gates
    ctx.lineWidth = k > 6 ? 1.1 : k > 2 ? 0.8 : 0.5;
    ctx.strokeStyle = 'rgba(110, 150, 175, ' + (k > 6 ? 0.45 : 0.28) + ')';
    ctx.beginPath();
    for (var g = 0; g < M.g.length; g += 2) {
      var a = S[M.g[g]], b = S[M.g[g + 1]];
      if (!vis(a) && !vis(b)) continue;
      ctx.moveTo(sx(a), sy(a)); ctx.lineTo(sx(b), sy(b));
    }
    ctx.stroke();

    // Pochven exits
    ctx.save();
    if (state.layers.poch) {
      S.forEach(function (s) {
        if (!s.pochChance || s.poch || !vis(s)) return;
        var q = s.pochChance / pochMax;
        ctx.strokeStyle = alpha(POCH, 0.3 + 0.7 * q); ctx.lineWidth = 1 + 2 * q;
        ctx.beginPath(); ctx.arc(sx(s), sy(s), rad + 3 + 4 * q, 0, Math.PI * 2); ctx.stroke();
      });
    }
    var pochLines = sel && sel.pochCands ? sel.pochCands.map(function (c) { return [sel.i, c]; })
      : sel && state.layers.poch && sel.pochFrom.length ? sel.pochFrom.map(function (p) { return [p, sel.i]; }) : [];
    if (pochLines.length) {
      ctx.setLineDash([4, 4]); ctx.lineWidth = 1.3; ctx.strokeStyle = alpha(POCH, 0.6);
      pochLines.forEach(function (l) { ctx.beginPath(); ctx.moveTo(sx(S[l[0]]), sy(S[l[0]])); ctx.lineTo(sx(S[l[1]]), sy(S[l[1]])); ctx.stroke(); });
      ctx.setLineDash([]); ctx.lineWidth = 2; ctx.strokeStyle = POCH;
      pochLines.forEach(function (l) { var x = S[l[1]]; ctx.beginPath(); ctx.arc(sx(x), sy(x), rad + 4, 0, Math.PI * 2); ctx.stroke(); });
    }
    ctx.restore();

    // sovereignty fights
    if (state.layers.camp) {
      ctx.save(); ctx.strokeStyle = CAMP; ctx.lineWidth = 2;
      camps.forEach(function (c) {
        var s = S[c.i]; if (!vis(s)) return;
        var x = sx(s), y = sy(s), r = rad + 6;
        ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.stroke();
      });
      ctx.restore();
    }

    // wormhole links
    var links = activeWh(), tur = byId[TURNUR];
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
    ctx.restore();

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
    // jump drive path
    if (state.hops && state.hops.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#e3a23b'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.beginPath();
      state.hops.forEach(function (i, n) { var s = S[i]; if (n) ctx.lineTo(sx(s), sy(s)); else ctx.moveTo(sx(s), sy(s)); });
      ctx.stroke();
      ctx.setLineDash([]);
      state.hops.forEach(function (i) {
        ctx.beginPath(); ctx.arc(sx(S[i]), sy(S[i]), 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(227, 162, 59, 0.22)'; ctx.fill();
        ctx.strokeStyle = '#e3a23b'; ctx.lineWidth = 1.5; ctx.stroke();
      });
      ctx.restore();
    }

    // systems
    var dimmed = state.inRange && (state.rangeOn || state.gateN > 0);
    var outline = state.mode === 'sov' && rad >= 2.6;
    var bmMode = state.mode === 'bm';
    var act = actInfo(), busy = [];
    for (var i = 0; i < S.length; i++) {
      var s = S[i];
      if (!vis(s)) continue;
      if (act) { var av = act.v(s); if (av > 0) { busy.push([av, i]); continue; } }
      var mark = bmMode && bm.items[s.id];
      ctx.globalAlpha = dimmed && !state.inRange.has(i) && i !== state.sel ? 0.16 : 1;
      ctx.fillStyle = nodeColor(s);
      ctx.beginPath(); ctx.arc(sx(s), sy(s), mark ? rad + 2.5 : act ? rad * 0.8 : rad, 0, Math.PI * 2); ctx.fill();
      if (outline && s.sov && s.sov.a && s.sov.a.bloc === 'indie') { ctx.strokeStyle = 'rgba(235, 240, 245, 0.85)'; ctx.lineWidth = 1.1; ctx.stroke(); }
    }
    // activity: bigger and redder with more, the biggest drawn last so they stay on top
    busy.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (e) {
      var x = S[e[1]], q = actT(e[0], act.max);
      ctx.globalAlpha = dimmed && !state.inRange.has(e[1]) && e[1] !== state.sel ? 0.16 : 0.9;
      ctx.fillStyle = ramp(q);
      ctx.beginPath(); ctx.arc(sx(x), sy(x), actRadius(rad, q), 0, Math.PI * 2); ctx.fill();
      if (q > 0.45) { ctx.strokeStyle = q > 0.7 ? 'rgba(255, 196, 186, 0.6)' : 'rgba(5, 7, 10, 0.7)'; ctx.lineWidth = 1; ctx.stroke(); }
    });
    ctx.globalAlpha = 1;

    // avoided systems
    ctx.save(); ctx.strokeStyle = AVOID; ctx.lineWidth = 2;
    state.avoid.forEach(function (id) {
      var x0 = byId[id]; if (x0 == null || !vis(S[x0])) return;
      var x = sx(S[x0]), y = sy(S[x0]), r = rad + 3;
      ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
    });
    ctx.restore();

    // bookmarks (other modes): small diamonds
    var marks = bmList();
    if (!bmMode) marks.forEach(function (m) {
      var s = S[m.i]; if (!vis(s)) return;
      ctx.save(); ctx.translate(sx(s), sy(s)); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = m.it.c; ctx.strokeStyle = '#05070a'; ctx.lineWidth = 1.5;
      ctx.fillRect(-4.5, -4.5, 9, 9); ctx.strokeRect(-4.5, -4.5, 9, 9);
      ctx.restore();
    });

    // labels: bookmarks first, then region → constellation → system by zoom; overlapping ones are skipped
    placed = [];
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (bmMode || k >= 1.4) {
      ctx.font = '600 12px ' + uiFont();
      marks.forEach(function (m) { var s = S[m.i]; if (vis(s)) label(nm(s), sx(s), sy(s) - rad - 11, m.it.c, 14); });
    }
    if (k < 2.2) {
      ctx.font = '600 ' + (k < 1 ? 11 : 12) + 'px ' + uiFont();
      regionsBySize.forEach(function (rg) {
        var x = rg.x * k + view.ox, y = rg.y * k + view.oy;
        if (x < -80 || x > W + 80 || y < -20 || y > H + 20) return;
        label(caps(nm(rg)), x, y, rg.en === 'Pochven' ? 'rgba(255, 120, 130, 0.92)' : 'rgba(200, 214, 224, 0.7)', 16);
      });
    } else if (k < 6) {
      ctx.font = '500 11px ' + uiFont();
      cons.forEach(function (c) {
        var x = c.x * k + view.ox, y = c.y * k + view.oy;
        if (x < -60 || x > W + 60 || y < -20 || y > H + 20) return;
        label(nm(c), x, y, 'rgba(150, 175, 190, 0.85)', 15);
      });
    } else {
      ctx.font = '500 11px ' + uiFont();
      for (var j = 0; j < S.length; j++) {
        var x2 = S[j];
        if (!vis(x2)) continue;
        if (dimmed && !state.inRange.has(j) && j !== state.sel) continue;
        label(nm(x2), sx(x2), sy(x2) + rad + 8, x2.ds >= 0.5 ? 'rgba(185, 200, 210, 0.85)' : 'rgba(230, 236, 240, 0.95)', 13);
      }
    }
    if (k >= 2.2) {
      ctx.font = '600 10px ' + uiFont(); ctx.textAlign = 'left';
      links.forEach(function (w) {
        if (w.i == null || !vis(S[w.i])) return;
        halo(t('layer.' + w.hub), sx(S[w.i]) + rad + 6, sy(S[w.i]) - rad - 6, HUB[w.hub].color);
      });
      ctx.textAlign = 'center';
    }

    ring(state.start, '#5fca86', 9);
    ring(state.goal, '#ff6b6b', 9);
    ring(state.sel, '#e8f1f5', 12);
    ring(state.menu, '#4fb8d4', 15);
  }
  function caps(s) { return lang === 'en' || lang === 'ru' ? String(s).toUpperCase() : s; }
  function seg(l) { ctx.beginPath(); ctx.moveTo(sx(S[l.a]), sy(S[l.a])); ctx.lineTo(sx(S[l.b]), sy(S[l.b])); }
  function ring(i, color, r) {
    if (i < 0) return;
    ctx.beginPath(); ctx.arc(sx(S[i]), sy(S[i]), r, 0, Math.PI * 2);
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  }
  var placed = [];
  function label(text, x, y, color, h) {
    var w = ctx.measureText(text).width / 2 + 3, r = [x - w, y - h / 2, x + w, y + h / 2];
    for (var n = 0; n < placed.length; n++) {
      var p = placed[n];
      if (r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]) return;
    }
    placed.push(r);
    halo(text, x, y, color);
  }
  function halo(text, x, y, color) {
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5, 7, 10, 0.9)'; ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  var fontName = null;
  function uiFont() {
    if (!fontName) fontName = getComputedStyle(document.body).fontFamily || 'sans-serif';
    return fontName;
  }

  // ---------- interaction ----------
  var pointers = new Map(), downAt = null, pinch = null, pressTimer = 0;
  function pick(px, py) {
    var best = -1, bd = 16 * 16;
    for (var i = 0; i < S.length; i++) {
      var dx = sx(S[i]) - px, dy = sy(S[i]) - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function local(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) || 1; }

  function openMenu(i, p) {
    var menu = $('ctx');
    if (i < 0) { closeMenu(); return; }
    state.menu = i;
    var s = S[i];
    $('ctxTitle').innerHTML = esc(nm(s)) + (lang === 'ko' && s.nm[0] !== s.en ? ' <span>' + esc(s.en) + '</span>' : '') + ' ' + secBadge(s.ds);
    $('ctxSwatches').innerHTML = swatches(i, 'data-ctx-bm');
    $('ctxAvoid').textContent = state.avoid.has(s.id) ? t('ctx.unavoid') : t('ctx.avoid');
    menu.hidden = false;
    var w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(W - w - 8, p.x + 6)) + 'px';
    menu.style.top = Math.max(8, Math.min(H - h - 8, p.y + 6)) + 'px';
    menu.querySelector('button').focus({ preventScroll: true });
    draw();
  }
  function closeMenu() {
    if (state.menu < 0 && $('ctx').hidden) return;
    state.menu = -1; $('ctx').hidden = true; draw();
  }
  function menuAction(act) {
    var i = state.menu;
    closeMenu();
    if (i < 0) return;
    if (act === 'start' || act === 'goal') {
      setEnd(act, i);
      if (state.start >= 0 && state.goal >= 0) { setSheet(false); openCard('measure'); $('measureCard').scrollIntoView({ block: 'nearest' }); }
    } else if (act === 'avoid') toggleAvoid(i);
    else if (act === 'info') { select(i); setSheet(false); }
    else if (act === 'range') { state.rangeOn = true; state.gateN = 0; select(i); setSheet(false); }
    renderInfo();
  }
  function bindCanvas() {
    canvas.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      clearTimeout(pressTimer);
      var p = local(e);
      openMenu(pick(p.x, p.y), p);
      downAt = null;
    });
    canvas.addEventListener('pointerdown', function (e) {
      closeMenu();
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, local(e));
      if (pointers.size === 1) {
        var at = downAt = { p: local(e), t: Date.now(), moved: false };
        clearTimeout(pressTimer);
        if (e.pointerType !== 'mouse') pressTimer = setTimeout(function () {
          if (downAt !== at || at.moved || pointers.size !== 1) return;
          at.long = true;
          openMenu(pick(at.p.x, at.p.y), at.p);
        }, 550);
      }
      if (pointers.size === 2) { var ps = Array.from(pointers.values()); pinch = { d: dist(ps[0], ps[1]) }; downAt = null; clearTimeout(pressTimer); }
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId)) return;
      var prev = pointers.get(e.pointerId), cur = local(e);
      pointers.set(e.pointerId, cur);
      if (pointers.size === 2 && pinch) {
        var ps = Array.from(pointers.values()), d = dist(ps[0], ps[1]);
        zoomAt((ps[0].x + ps[1].x) / 2, (ps[0].y + ps[1].y) / 2, d / pinch.d); pinch.d = d;
        return;
      }
      if (pointers.size === 1) {
        if (downAt && !downAt.long && Math.abs(cur.x - downAt.p.x) + Math.abs(cur.y - downAt.p.y) > 6) { downAt.moved = true; clearTimeout(pressTimer); canvas.classList.add('dragging'); }
        if (downAt && downAt.long) return;
        if (!downAt || downAt.moved) { view.ox += cur.x - prev.x; view.oy += cur.y - prev.y; draw(); }
      }
    });
    function up(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      clearTimeout(pressTimer);
      canvas.classList.remove('dragging');
      if (pointers.size < 2) pinch = null;
      if (downAt && !downAt.moved && !downAt.long && pointers.size === 0) {
        var p = local(e), i = pick(p.x, p.y);
        select(i);
        if (i >= 0) setSheet(false);
      }
      if (pointers.size === 0) downAt = null;
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      closeMenu();
      var p = local(e);
      zoomAt(p.x, p.y, Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)));
    }, { passive: false });
  }

  // ---------- state changes ----------
  function select(i) {
    state.sel = i;
    updateRange();
    renderInfo();
    $('side').scrollTop = 0;
    draw();
  }
  function setEnd(which, i) {
    state[which] = i;
    save('ends2', [state.start >= 0 ? S[state.start].id : 0, state.goal >= 0 ? S[state.goal].id : 0]);
    recompute();
  }
  function recompute() {
    state.routes.short = findRoute(state.start, state.goal, false, state.whRoute, state.avoid);
    state.routes.safe = findRoute(state.start, state.goal, true, state.whRoute, state.avoid);
    var cp = capPath(state.start, state.goal, range());
    state.hops = cp && cp.path ? cp.path : null;
    renderMeasure(cp);
    updateRange();
    draw();
  }
  function updateRange() {
    if (state.sel < 0 || (!state.rangeOn && !state.gateN)) { state.inRange = null; return; }
    state.inRange = state.gateN > 0 ? new Set(gateBall(state.sel, state.gateN).keys()) : new Set(within(state.sel, range()));
  }
  function setMode(m) {
    if (MODES.indexOf(m) < 0) m = 'sov';
    state.mode = m; save('mode', m);
    document.querySelectorAll('.mode').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.mode === m)); });
    $('hourSel').hidden = m !== 'h';
    renderLegend(); draw();
  }
  function setLayer(layer, on) {
    state.layers[layer] = on; save('layers', state.layers);
    document.querySelectorAll('.layer').forEach(function (b) { b.setAttribute('aria-pressed', String(!!state.layers[b.dataset.layer])); });
    buildWhAdj(); renderWh(); recompute(); renderInfo(); renderLegend();
  }

  // ---------- panel ----------
  function openCard(key) { var d = document.querySelector('details[data-key="' + key + '"]'); if (d) d.open = true; }
  function nameOf(i) { if (i < 0) return ''; var s = S[i]; return nm(s) + (nm(s) !== s.en ? ' (' + s.en + ')' : ''); }
  function routeRow(key) {
    var r = state.routes[key];
    var head = '<label class="check route-check"><input type="checkbox" data-route="' + key + '"' + (state.show[key] ? ' checked' : '') + '>' +
      '<span class="dot" style="background:' + ROUTE[key] + '"></span>' + esc(t('route.' + key)) + '</label>';
    if (!r) return '<dt>' + head + '</dt><dd>' + esc(t('noRoute')) + '</dd>';
    var same = key === 'safe' && state.routes.short && state.routes.short.key === r.key;
    var dd = '<b>' + esc(t('jumps', r.jumps)) + '</b> <span class="note">' + esc(r.risky ? t('risky', r.risky) : t('highOnly')) +
      (r.whJumps ? ' · ' + esc(t('whN', r.whJumps)) : '') + (same ? ' · ' + esc(t('sameShort')) : '') + '</span>';
    var legs = r.legs.filter(function (l) { return l.hub; });
    if (legs.length && state.show[key]) dd += '<br><span class="note">' + legs.map(function (l) {
      return '<span style="color:' + HUB[l.hub].color + '">' + esc(nm(S[l.a])) + ' → ' + (l.hub === 'thera' ? esc(t('layer.thera')) + ' → ' : '') + esc(nm(S[l.b])) + '</span>';
    }).join(', ') + '</span>';
    return '<dt>' + head + '</dt><dd>' + dd + '</dd>';
  }
  function renderMeasure(cp) {
    var sn = $('startName'), gn = $('goalName');
    sn.textContent = state.start >= 0 ? nameOf(state.start) : t('pickStart'); sn.classList.toggle('empty', state.start < 0);
    gn.textContent = state.goal >= 0 ? nameOf(state.goal) : t('pickGoal'); gn.classList.toggle('empty', state.goal < 0);
    $('rangeText').innerHTML = esc(t('rangeText', shipName(), '')) + '<b>' + esc(t('ly', fmt(range(), 1))) + '</b>';
    var nums = '', hops = '', sum = t('pickBoth');
    if (state.start >= 0 && state.goal >= 0) {
      var a = S[state.start], b = S[state.goal], rs = state.routes.short, rf = state.routes.safe;
      nums += routeRow('short') + routeRow('safe');
      nums += '<dt>' + esc(t('straight')) + '</dt><dd><b>' + esc(t('ly', fmt(ly(a, b), 2))) + '</b></dd>';
      var capText = '';
      if (cp && cp.blocked) capText = esc(t('capBlocked'));
      else if (cp && cp.none) capText = esc(t('capNone'));
      else if (cp && cp.path) {
        capText = '<b>' + esc(t('capN', cp.path.length - 1)) + '</b>';
        for (var n = 1; n < cp.path.length; n++) {
          var p = S[cp.path[n]], q = S[cp.path[n - 1]];
          hops += '<li>' + link(p.i) + ' <span class="ly">' + esc(t('ly', fmt(ly(p, q), 2))) + ' · ' + esc(nm(regions[p.r])) + ' · ' + p.ds.toFixed(1) + '</span></li>';
        }
      }
      nums += '<dt>' + esc(t('capJumps')) + '</dt><dd>' + capText + '</dd>';
      sum = (rs ? t('sum.short', rs.jumps) : t('noRoute')) + (rf && (!rs || rf.key !== rs.key) ? ' · ' + t('sum.safe', rf.jumps) : '') +
        ' · ' + t('ly', fmt(ly(a, b), 1)) + (cp && cp.path ? ' · ' + t('sum.cap', cp.path.length - 1) : '');
    } else {
      nums = '<dd class="howto">' + esc(t('howto')) + '</dd>';
    }
    $('measureNums').innerHTML = nums;
    $('hops').innerHTML = hops;
    $('measureSum').textContent = sum;
    var av = Array.from(state.avoid).map(function (id) { return byId[id]; }).filter(function (i) { return i != null; });
    $('avoidBox').innerHTML = '<div class="avoid-head">' + esc(t('avoidTitle')) + (av.length ? ' <span>' + av.length + '</span>' : '') + '</div>' +
      (av.length ? '<div class="avoid-list">' + av.map(function (i) {
        return '<span class="avoid-chip">' + link(i) + '<button type="button" class="bm-x" data-avoid-del="' + i + '" aria-label="' + esc(t('unavoid')) + '">×</button></span>';
      }).join('') + '</div>' : '<p class="note">' + esc(t('avoidNone')) + '</p>');
  }

  function killRow(label, v) { return '<tr><th>' + label + '</th><td>' + num(v ? v[0] : 0) + '</td><td>' + num(v ? v[1] : 0) + '</td></tr>'; }
  function secCount(list) {
    var c = { H: 0, L: 0, N: 0, P: 0 };
    list.forEach(function (i) { if (S[i].poch) c.P++; else c[secClass(S[i])]++; });
    return [c.H ? t('secH') + ' ' + c.H : '', c.L ? t('secL') + ' ' + c.L : '', c.N ? t('secN') + ' ' + c.N : '', c.P ? t('pochven') + ' ' + c.P : ''].filter(Boolean).join(' · ');
  }
  function campStatus(c) {
    var ms = Date.parse(c.start) - Date.now();
    if (ms <= 0) return t('live');
    return ms < 3600000 ? t('inM', Math.ceil(ms / 60000)) : t('inH', Math.floor(ms / 3600000));
  }
  function renderInfo() {
    var card = $('infoCard');
    if (state.sel < 0) { card.hidden = true; return; }
    var s = S[state.sel], c = cons[s.c], g = regions[s.r], mine = bmOf(s.i);
    $('infoTitle').innerHTML = (mine ? '<span class="sw-inline" style="background:' + mine.c + '"></span>' : '') + esc(nm(s)) + ' ' + secBadge(s.ds);
    $('infoSum').textContent = nm(g);
    var h = '<div class="info-where">' + (nm(s) !== s.en ? '<span class="info-en">' + esc(s.en) + '</span> · ' : '') + esc(t('where', nm(c), nm(g))) + '</div>';
    var avoided = state.avoid.has(s.id);
    h += '<div class="actions">' +
      '<button type="button" data-act="start"><span class="end-tag start">' + esc(t('tag.start')) + '</span>' + esc(t('toStart')) + '</button>' +
      '<button type="button" data-act="goal"><span class="end-tag goal">' + esc(t('tag.goal')) + '</span>' + esc(t('toGoal')) + '</button>' +
      '<button type="button" data-act="avoid" class="' + (avoided ? 'on-bad' : '') + '">' + esc(avoided ? t('unavoid') : t('avoid')) + '</button>' +
      (s.ds <= 0.4 ? '<button type="button" data-act="range" class="' + (state.rangeOn ? 'on' : '') + '">' + esc(state.rangeOn ? t('rangeOff') : t('range')) + '</button>' : '') +
      '<label class="gate-range"><span>' + esc(t('gateRange')) + '</span><select id="gateSel">' + [0, 1, 2, 3, 4, 5, 7, 10].map(function (n) {
        return '<option value="' + n + '"' + (state.gateN === n ? ' selected' : '') + '>' + esc(n ? t('gateN', n) : t('gateOff')) + '</option>';
      }).join('') + '</select></label></div>';
    h += '<div class="bm-row"><div class="bm-head">' + esc(t('bmColor')) + (mine ? '' : ' · ' + esc(t('bmPick'))) + '</div><div class="swatches">' + swatches(s.i, 'data-bm') + '</div>' +
      (mine ? '<input id="bmMemo" type="text" maxlength="60" placeholder="' + esc(t('memoPh')) + '" value="' + esc(mine.n || '') + '">' : '') + '</div>';
    h += '<dl class="kv">';
    if (s.ds <= 0) h += '<dt>' + esc(t('trueSec')) + '</dt><dd class="num">' + s.sec.toFixed(2) + '</dd>';
    h += '<dt>' + esc(t('stations')) + '</dt><dd class="num">' + s.st + '</dd>';
    if (s.poch) {
      var type = pochType(s);
      h += '<dt>' + esc(t('pochven')) + '</dt><dd>' + esc(t(type === 'home' ? 'pochHome' : type === 'border' ? 'pochBorder' : 'pochInner')) + '</dd>';
      h += '<dt>' + esc(t('gates')) + '</dt><dd>' + esc(t(type === 'home' ? 'gateHome' : 'gateAny')) + '</dd>';
      if (s.pochCands) h += '<dt>' + esc(t('c729')) + '</dt><dd>' + esc(t('c729Text', s.pochCands.length)) + '<br><span class="note">' + esc(secCount(s.pochCands)) + '</span></dd>';
    } else if (s.sov && s.sov.a) {
      var bloc = blocName(s.sov.a.bloc);
      h += '<dt>' + esc(t('sov')) + '</dt><dd><span class="sw-inline" style="background:' + allianceColor(s.sov.a) + '"></span>' + esc(s.sov.a.name) + ' <span class="chip">' + esc(bloc) + '</span></dd>';
      if (s.sov.adm) h += '<dt>ADM</dt><dd class="num">' + s.sov.adm.toFixed(1) + '</dd>';
      if (s.sov.vs >= 0) h += '<dt>' + esc(t('vuln')) + '</dt><dd><span class="num">' + hhmm(s.sov.vs + TZ[lang]) + '–' + hhmm(s.sov.ve + TZ[lang]) + '</span> ' + esc(t('tz')) + '</dd>';
    } else if (s.sov && s.sov.f) {
      h += '<dt>' + esc(s.ds <= 0 ? t('npcNull') : t('owner')) + '</dt><dd>' + esc(factionName(s.sov.f)) + '</dd>';
    }
    if (s.fw) h += '<dt>' + esc(t('fwOcc')) + '</dt><dd>' + esc(factionName(s.fw)) + '</dd>';
    if (s.camp) h += '<dt>' + esc(t('campRow')) + '</dt><dd>' + esc(t('ev.' + s.camp.type)) + ' · ' + esc(when(s.camp.start)) + ' (' + esc(campStatus(s.camp)) + ')<br><span class="note">' +
      (s.camp.def ? esc(s.camp.def.name) + ' · ' : '') + esc(t('score', pct(s.camp.ds), pct(s.camp.as))) + '</span></dd>';
    if (!s.poch && s.pochFrom.length) {
      h += '<dt>' + esc(t('pochExit')) + '</dt><dd>' + esc(t('pochOpen', pct(s.pochChance))) + '<br><span class="note">' +
        t('pochTo', s.pochFrom.map(function (p) { return link(p); }).join(' · ')) + '</span></dd>';
    }
    var here = activeWh().filter(function (w) { return w.i === s.i; });
    if (here.length) h += '<dt>' + esc(t('wh')) + '</dt><dd>' + here.map(function (w) {
      return '<span style="color:' + HUB[w.hub].color + '">' + esc(t('whLink', t('layer.' + w.hub))) + '</span> · ' + esc(t('upTo', sizeName(w.size))) + ' · ' + esc(leftText(hoursLeft(w.exp)));
    }).join('<br>') + '</dd>';
    if (s.h[0] || s.h[1] || s.h[2] || s.h[3]) h += '<dt>' + esc(t('lastHour')) + '</dt><dd>' + esc(t('hourText', s.h[0], s.h[1], num(s.h[2]), num(s.h[3]))) + '</dd>';
    if (!s.poch) {
      var toJ = findRoute(state.sel, byId[JITA], false, false, null), toA = findRoute(state.sel, byId[AMARR], false, false, null);
      h += '<dt>' + esc(t('hubs')) + '</dt><dd class="num">' + esc(t('hubText', nm(S[byId[JITA]]), toJ ? toJ.jumps : '-', nm(S[byId[AMARR]]), toA ? toA.jumps : '-')) + '</dd>';
    }
    h += '</dl>';
    if (s.poch && s.pochCands) {
      var groups = {};
      s.pochCands.forEach(function (i) { (groups[S[i].r] = groups[S[i].r] || []).push(i); });
      h += '<div class="poch-groups">' + Object.keys(groups).sort(function (a, b) { return groups[b].length - groups[a].length; }).map(function (r) {
        return '<div><span class="poch-reg">' + esc(nm(regions[r])) + ' ' + groups[r].length + '</span>' +
          groups[r].sort(function (x, y) { return nm(S[x]).localeCompare(nm(S[y])); }).map(function (i) { return link(i) + '<span class="note"> ' + S[i].ds.toFixed(1) + '</span>'; }).join(' · ') + '</div>';
      }).join('') + '</div>';
    }
    if (L.kills) {
      h += '<table class="kill-table"><thead><tr><th>' + esc(t('killers')) + '</th><th>' + esc(t('d7')) + '</th><th>' + esc(t('d90')) + '</th></tr></thead><tbody>' +
        killRow(esc(t('rowSys')), s.k) + killRow(esc(t('rowCon', nm(c))), L.kc && L.kc[c.id]) + killRow(esc(t('rowReg', nm(g))), L.kr && L.kr[g.id]) +
        (s.sov && s.sov.a ? killRow(esc(t('rowAlly')), L.ka && L.ka[s.sov.ai]) : '') + '</tbody></table>';
    }
    if (state.rangeOn && state.inRange) h += '<p class="note">' + esc(t('rangeNote', shipName(), t('ly', fmt(range(), 1)), state.inRange.size)) + '</p>';
    if (state.gateN > 0 && state.inRange) h += '<p class="note">' + esc(t('gateNote', state.gateN, state.inRange.size - 1)) + '</p>';
    $('info').innerHTML = h;
    card.hidden = false;
    var memo = $('bmMemo');
    if (memo) memo.addEventListener('change', function () { bmMemo(s.i, memo.value); });
    $('gateSel').addEventListener('change', function () {
      state.gateN = +this.value; if (state.gateN) state.rangeOn = false;
      updateRange(); renderInfo(); draw();
    });
  }

  function renderBm() {
    var list = bmList();
    $('bmSum').textContent = t('bmCount', list.length) + ' · ' + t('bm.' + bm.mode);
    $('bmList').innerHTML = list.length ? list.map(function (m) {
      var s = S[m.i];
      return '<li><span class="bm-dot" style="background:' + m.it.c + '"></span><span class="bm-name">' + link(m.i) + '</span>' +
        '<span class="bm-memo">' + esc(bmNote(m.it, s)) + '</span>' +
        '<button type="button" class="bm-x" data-bm-del="' + m.i + '" aria-label="' + esc(t('bmOff')) + '">×</button></li>';
    }).join('') : '<li class="note">' + esc(t('bmEmpty')) + '</li>';
    $('bmNote').textContent = bm.err ? t('bmNote.err', bm.err) : t('bmNote.' + bm.mode);
  }

  function renderWh() {
    var all = openWh();
    var count = function (hub) { return all.filter(function (w) { return w.hub === hub; }).length; };
    $('whSum').textContent = t('whSum', count('turnur'), count('thera'));
    var age = wh.at ? Math.max(0, Math.round((Date.now() - Date.parse(wh.at)) / 60000)) : null;
    $('whNote').textContent = wh.live ? t('whLive') : t('whSnap', age == null ? '' : age < 90 ? t('agoMin', age) : t('agoH', Math.round(age / 60)));
    var h = '';
    ['turnur', 'thera'].forEach(function (hub) {
      var rows = all.filter(function (w) { return w.hub === hub; }).sort(function (a, b) {
        return (a.i == null) - (b.i == null) || (a.cls > b.cls ? 1 : a.cls < b.cls ? -1 : 0) || hoursLeft(b.exp) - hoursLeft(a.exp);
      });
      var off = !state.layers[hub];
      h += '<h3 class="wh-hub' + (off ? ' off' : '') + '"><span class="dot" style="background:' + HUB[hub].color + '"></span>' + esc(t('layer.' + hub)) + ' <span>' + rows.length + (off ? ' · ' + esc(t('off')) : '') + '</span></h3>';
      if (!rows.length) { h += '<p class="note">' + esc(t('whNone')) + '</p>'; return; }
      h += '<ul class="wh-list' + (off ? ' off' : '') + '">' + rows.map(function (w) {
        var place = w.i != null
          ? link(w.i) + ' ' + secBadge(S[w.i].ds) + ' <span class="wh-meta">' + esc(nm(regions[S[w.i].r])) + '</span>'
          : '<span class="jname">' + esc(w.name) + '</span> <span class="wh-meta">' + esc(String(w.cls).toUpperCase()) + '</span>';
        return '<li class="' + (w.size < state.whSize ? 'small' : '') + '"><span>' + place + '</span><span class="wh-size">' + esc(t('upTo', sizeName(w.size))) + ' · ' + esc(leftText(hoursLeft(w.exp))) + '</span></li>';
      }).join('') + '</ul>';
    });
    $('whList').innerHTML = h;
    renderPoch();
  }
  function renderPoch() {
    var d = pochDist; if (!d) return;
    var max = d.reg.length ? d.reg[0][1] : 1;
    var h = '<h3><span class="dot" style="background:' + POCH + '"></span>' + esc(t('pochTitle')) + ' <span>' + esc(t('pochSub')) + '</span></h3>';
    h += '<div class="dist">' + d.reg.slice(0, 9).map(function (r) {
      return '<span>' + esc(nm(regions[r[0]])) + '</span><span class="bar" style="width:' + Math.max(4, r[1] / max * 100) + '%"></span><span class="v">' + r[1].toFixed(1) + '</span>';
    }).join('') + '</div>';
    h += '<p class="note">' + esc(t('pochSec', d.sec.H.toFixed(1), d.sec.L.toFixed(1), d.sec.N.toFixed(1))) + '. ' +
      esc(t('pochNote', t(M.ps === 'manual' ? 'pochSrcManual' : 'pochSrcEst'))) + '</p>';
    h += '<h3>' + esc(t('pochTraits')) + '</h3><ul class="traits">' + TX.traits.map(function (row) { return '<li>' + (row[LI[lang]] || row[1]) + '</li>'; }).join('') + '</ul>';
    $('pochBox').innerHTML = h;
  }
  function renderCamp() {
    $('campSum').textContent = t('campSum', camps.length);
    $('campList').innerHTML = (camps.length ? '<ul class="camp-list">' + camps.map(function (c) {
      var s = S[c.i];
      return '<li><div>' + link(c.i) + ' ' + secBadge(s.ds) + ' <span class="wh-meta">' + esc(nm(regions[s.r])) + '</span></div>' +
        '<div class="camp-meta"><span>' + esc(t('ev.' + c.type)) + '</span><span>' + esc(when(c.start)) + ' · ' + esc(campStatus(c)) + '</span></div>' +
        '<div class="camp-meta"><span>' + esc(c.def ? c.def.name : '-') + '</span><span>' + esc(t('score', pct(c.ds), pct(c.as))) + '</span></div></li>';
    }).join('') + '</ul>' : '<p class="note">' + esc(t('campEmpty')) + '</p>') + '<p class="note">' + esc(t('campNote')) + '</p>';
  }

  function renderLegend() {
    var el = $('legend'), h = '', sum = '';
    if (state.mode === 'sec') {
      sum = t('mode.sec');
      h = '<div class="ramp" style="background:linear-gradient(90deg,' + SEC.slice().reverse().join(',') + ')"></div><div class="ramp-labels"><span>1.0</span><span>0.5</span><span>0.0</span></div>';
    } else if (state.mode === 'sov') {
      sum = t('mode.sov');
      var count = {};
      S.forEach(function (s) { if (s.sov && s.sov.a && s.sov.a.bloc !== 'indie') count[s.sov.a.bloc] = (count[s.sov.a.bloc] || 0) + 1; });
      var indies = alliances.filter(function (a) { return a.bloc === 'indie' && a.n > 0; }).sort(function (a, b) { return b.n - a.n; });
      h = '<h3>' + esc(t('blocs')) + '</h3><div class="legend-rows">' + Object.keys(L.b).filter(function (k) { return k !== 'indie'; }).sort(function (a, b) { return (count[b] || 0) - (count[a] || 0); }).map(function (k) {
        return '<div class="legend-row"><span class="sw" style="background:' + L.b[k][1] + '"></span>' + esc(blocName(k)) + '<span class="ct">' + (count[k] || 0) + '</span></div>';
      }).join('') + '</div>' +
        '<h3>' + esc(t('indie')) + ' <span>' + esc(t('indieSub')) + '</span></h3><div class="legend-rows">' + indies.slice(0, 10).map(function (a) {
          return '<div class="legend-row"><span class="sw ring" style="background:' + indieColor(a.id) + '"></span>' + esc(a.name) + '<span class="ct">' + a.n + '</span></div>';
        }).join('') + (indies.length > 10 ? '<div class="legend-row more">' + esc(t('more', indies.length - 10)) + '</div>' : '') + '</div>' +
        '<div class="legend-rows"><div class="legend-row"><span class="sw" style="background:' + POCH_FILL + '"></span>' + esc(t('pochFill')) + '</div>' +
        '<div class="legend-row"><span class="sw" style="background:' + NPC + '"></span>' + esc(t('npcNull')) + '</div>' +
        '<div class="legend-row"><span class="sw" style="background:' + EMPIRE + '"></span>' + esc(t('empire')) + '</div></div>' +
        '<p class="note">' + esc(t('blocNote')) + '</p>';
    } else if (state.mode === 'bm') {
      sum = t('mode.bm');
      h = '<p class="note">' + esc(t('bmLegend')) + '</p>';
    } else {
      var act = actInfo(), note = state.mode === 'h' ? t('hourNote', when(L.hAt || L.generated)) : t('killNote');
      sum = actTitle();
      var top = S.filter(function (x) { return act.v(x) > 0; }).sort(function (a, b) { return act.v(b) - act.v(a); }).slice(0, 8);
      h = scaleHtml(act) + '<p class="note">' + esc(note) + '</p>' +
        '<h3>' + esc(t('busiest')) + '</h3><ol class="top-list">' + top.map(function (x) {
          return '<li>' + link(x.i) + ' <span class="note">' + esc(nm(regions[x.r])) + '</span><span class="v">' + num(act.v(x)) + '</span></li>';
        }).join('') + '</ol>';
    }
    h += '<h3>' + esc(t('overlays')) + '</h3><div class="legend-rows">' +
      '<div class="legend-row"><span class="sw" style="background:' + ROUTE.short + '"></span>' + esc(t('route.short')) + ' · <span style="color:' + ROUTE.safe + '">' + esc(t('route.safe')) + '</span></div>' +
      '<div class="legend-row"><span class="sw ring-only" style="border-color:' + HUB.turnur.color + '"></span>' + esc(t('ov.turnur')) + '</div>' +
      '<div class="legend-row"><span class="sw ring-only" style="border-color:' + HUB.thera.color + '"></span>' + esc(t('ov.thera')) + '</div>' +
      '<div class="legend-row"><span class="sw ring-only" style="border-color:' + POCH + '"></span>' + esc(t('ov.poch')) + '</div>' +
      '<div class="legend-row"><span class="sw diamond" style="border-color:' + CAMP + '"></span>' + esc(t('ov.camp')) + '</div>' +
      '<div class="legend-row"><span class="sw cross" style="color:' + AVOID + '">×</span>' + esc(t('ov.avoid')) + '</div></div>';
    el.innerHTML = h;
    $('legendSum').textContent = sum;
    renderMapLegend();
  }
  function actTitle() { return state.mode === 'h' ? t('hourTitle', t('hour.' + state.hour)) : t('killTitle', state.mode === 'k7' ? t('d7') : t('d90')); }
  // Colour bar with real values at its ends and middle, and circle sizes for four steps of the same scale.
  function scaleHtml(act) {
    return '<div class="ramp" style="background:linear-gradient(90deg,' + HEAT.join(',') + ')"></div>' +
      '<div class="ramp-labels"><span>1</span><span>' + num(tickValue(0.5, act.max)) + '</span><span>' + num(act.max) + '</span></div>' +
      '<div class="ml-dots">' + [0.25, 0.5, 0.75, 1].map(function (q) {
        var r = Math.round(actRadius(4, q));
        return '<span><i style="width:' + 2 * r + 'px;height:' + 2 * r + 'px;background:' + ramp(q) + '"></i>' + num(tickValue(q, act.max)) + '</span>';
      }).join('') + '</div>';
  }
  function renderMapLegend() {   // the same scale on the map itself, so values can be read at a glance
    var box = $('mapLegend'), act = actInfo();
    if (!act) { box.hidden = true; return; }
    box.classList.toggle('folded', !!state.legendFold);
    box.setAttribute('aria-expanded', String(!state.legendFold));
    box.innerHTML = '<div class="ml-title">' + esc(actTitle()) + '</div>' + scaleHtml(act) +
      '<div class="ml-note">' + esc(t('sizeNote')) + (state.mode === 'h' ? ' · ' + esc(when(L.hAt || L.generated)) : '') + '</div>';
    box.hidden = false;
  }

  function renderSource() {
    var kills = L.kills ? L.kills[0] + '~' + L.kills[1] : '-';
    $('source').textContent = t('source', when(L.generated), kills, t(M.ps === 'manual' ? 'pochSrcManual' : 'pochSrcEst'));
    $('brandSub').textContent = t('brandSub', num(S.length));
    $('donateText').innerHTML = esc(t('donate', '\u0000')).replace('\u0000', '<b>Enso Mighty</b>');
    $('feedbackText').innerHTML = esc(t('feedback', '\u0000')).replace('\u0000', '<b>Enso Mighty</b>');
  }

  // ---------- language ----------
  function applyStaticText() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t(el.dataset.t); });
    document.querySelectorAll('[data-tp]').forEach(function (el) { el.placeholder = t(el.dataset.tp); });
    document.querySelectorAll('[data-ta]').forEach(function (el) { el.setAttribute('aria-label', t(el.dataset.ta)); });
    document.title = t('brand');
    var shipSel = $('ship'), jdc = $('jdc'), whSize = $('whSize');
    shipSel.innerHTML = SHIPS.map(function (s) { return '<option value="' + s.id + '">' + esc(shipName(s)) + ' (' + esc(t('base', s.base.toFixed(1))) + ')</option>'; }).join('');
    jdc.innerHTML = [5, 4, 3, 2, 1, 0].map(function (n) { return '<option value="' + n + '">' + esc(t('level', n)) + '</option>'; }).join('');
    whSize.innerHTML = [0, 1, 2, 3, 4].map(function (n) { return '<option value="' + n + '">' + esc(sizeName(n)) + '</option>'; }).join('');
    shipSel.value = state.ship; jdc.value = String(state.jdc); whSize.value = String(state.whSize);
    $('sheetToggle').textContent = $('side').classList.contains('collapsed') ? t('sheet.open') : t('sheet.fold');
  }
  function setLang(l) {
    lang = LANGS.indexOf(l) >= 0 ? l : 'en';
    save('lang', lang); $('lang').value = lang;
    fontName = null;
    applyStaticText();
    renderAll();
  }
  function renderAll() {
    renderSource(); renderWh(); renderBm(); renderCamp(); renderLegend(); renderInfo(); recompute(); showRefreshState();
  }

  // ---------- refresh ----------
  var busy = false, rfText = '';
  function showRefreshState() {
    var box = $('refreshBox');
    box.hidden = !(isDesktop || (!onClaude && window.WCLive && window.fetch));
    $('refreshStatus').textContent = busy ? rfText : t('rf.asof', when(L.generated));
  }
  function applyLive(newL) {
    if (!newL || !newL.sov) return;
    L = newL;
    prepLive();
    renderAll();
  }
  function progress(text) { rfText = text; showRefreshState(); }
  function doRefresh() {
    if (busy) return;
    busy = true; $('refresh').disabled = true; progress(t('rf.esi'));
    var finish = function (err) {
      busy = false; $('refresh').disabled = false;
      showRefreshState();
      if (err) $('refreshStatus').textContent = t('rf.fail', err);
    };
    if (isDesktop) {
      window.wcDesktop.refresh().then(function (r) {
        if (r && r.live) applyLive(r.live);
        finish(null);
        if (r && r.kmErr) $('refreshStatus').textContent = t('rf.asof', when(L.generated)) + ' · ' + t('rf.kmFail');
      }, function (e) { finish(String((e && e.message) || e)); });
    } else {
      window.WCLive.buildLive(M, L, { onStep: function () { progress(t('rf.esi')); } }).then(function (nl) {
        nl.wh.live = true; applyLive(nl); finish(null);
      }, function (e) { finish(String((e && e.message) || e)); });
    }
  }

  // ---------- search ----------
  var sugg = [], sIdx = 0;
  function search(q) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    var a = [], b = [];
    for (var i = 0; i < S.length && a.length < 8; i++) {
      var s = S[i], first = false, inside = false;
      for (var n = 0; n < 4; n++) { var x = s.search[n].indexOf(q); if (x === 0) first = true; else if (x > 0) inside = true; }
      if (first) a.push(i); else if (inside && b.length < 8) b.push(i);
    }
    return a.concat(b).slice(0, 8);
  }
  function showSuggest() {
    var ul = $('suggest');
    if (!sugg.length) { ul.hidden = true; return; }
    ul.innerHTML = sugg.map(function (i, n) {
      var s = S[i];
      return '<li role="option" data-i="' + i + '" aria-selected="' + (n === sIdx) + '"><span>' + esc(nm(s)) + (nm(s) !== s.en ? ' <span class="s-where">' + esc(s.en) + '</span>' : '') + '</span><span class="s-where">' + esc(nm(regions[s.r])) + ' · ' + s.ds.toFixed(1) + '</span></li>';
    }).join('');
    ul.hidden = false;
  }
  function choose(i) {
    $('suggest').hidden = true; $('q').value = ''; $('q').blur();
    centerOn(i, 8); select(i); setSheet(false);
  }

  // ---------- wiring ----------
  function setSheet(collapsed) {
    var side = $('side'), btn = $('sheetToggle');
    if (side.classList.contains('collapsed') === collapsed) return;
    side.classList.toggle('collapsed', collapsed);
    btn.textContent = collapsed ? t('sheet.open') : t('sheet.fold'); btn.setAttribute('aria-expanded', String(!collapsed));
    setTimeout(resize, 0);
  }
  function bindUi() {
    document.querySelectorAll('.mode').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.mode); }); });
    document.querySelectorAll('.layer').forEach(function (b) { b.addEventListener('click', function () { setLayer(b.dataset.layer, !state.layers[b.dataset.layer]); }); });
    $('hourSel').addEventListener('change', function () { state.hour = this.value; save('hour', state.hour); renderLegend(); draw(); });
    function foldLegend() { state.legendFold = !state.legendFold; save('legendFold', state.legendFold); renderMapLegend(); }
    $('mapLegend').addEventListener('click', foldLegend);
    $('mapLegend').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); foldLegend(); } });
    $('lang').addEventListener('change', function () { setLang(this.value); });
    $('refresh').addEventListener('click', doRefresh);
    $('zin').addEventListener('click', function () { zoomAt(W / 2, H / 2, 1.6); });
    $('zout').addEventListener('click', function () { zoomAt(W / 2, H / 2, 1 / 1.6); });
    $('zfit').addEventListener('click', fit);
    $('swap').addEventListener('click', function () { var a = state.start; state.start = state.goal; state.goal = a; setEnd('start', state.start); });
    $('clear').addEventListener('click', function () { state.start = state.goal = -1; setEnd('start', -1); });
    $('copyName').addEventListener('click', function () {
      var btn = this;
      var done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = t('copy'); }, 1500); };
      try {
        navigator.clipboard.writeText('Enso Mighty').then(done, function () { selectName(); });
      } catch (e) { selectName(); }
    });
    var shipSel = $('ship'), jdc = $('jdc'), whRoute = $('whRoute'), whSize = $('whSize');
    whRoute.checked = state.whRoute; $('hourSel').value = state.hour;
    shipSel.addEventListener('change', function () { state.ship = shipSel.value; save('ship', state.ship); recompute(); renderInfo(); });
    jdc.addEventListener('change', function () { state.jdc = +jdc.value; save('jdc', state.jdc); recompute(); renderInfo(); });
    whRoute.addEventListener('change', function () { state.whRoute = whRoute.checked; save('whRoute', state.whRoute); recompute(); });
    whSize.addEventListener('change', function () { state.whSize = +whSize.value; save('whSize', state.whSize); buildWhAdj(); renderWh(); recompute(); });
    document.addEventListener('change', function (e) {
      var r = e.target.closest && e.target.closest('[data-route]');
      if (r) { state.show[r.dataset.route] = r.checked; save('show', state.show); renderMeasure(capPath(state.start, state.goal, range())); draw(); }
    });
    document.addEventListener('click', function (e) {
      var item = e.target.closest('[data-ctx]');
      if (item) { menuAction(item.dataset.ctx); return; }
      var cb = e.target.closest('[data-ctx-bm]');
      if (cb) { var mi = state.menu; closeMenu(); if (mi >= 0) { if (cb.dataset.ctxBm === 'off') bmRemove(mi); else bmSet(mi, cb.dataset.ctxBm); } return; }
      if (e.target !== canvas && !e.target.closest('#ctx')) closeMenu();
      var ib = e.target.closest('[data-bm]');
      if (ib && state.sel >= 0) { if (ib.dataset.bm === 'off') bmRemove(state.sel); else bmSet(state.sel, ib.dataset.bm); return; }
      var del = e.target.closest('[data-bm-del]');
      if (del) { bmRemove(+del.dataset.bmDel); return; }
      var adel = e.target.closest('[data-avoid-del]');
      if (adel) { toggleAvoid(+adel.dataset.avoidDel); renderInfo(); return; }
      var go = e.target.closest('[data-go]');
      if (go) { var i = +go.dataset.go; centerOn(i, 6); select(i); return; }
      var act = e.target.closest('[data-act]');
      if (act && state.sel >= 0) {
        if (act.dataset.act === 'start') setEnd('start', state.sel);
        if (act.dataset.act === 'goal') setEnd('goal', state.sel);
        if (act.dataset.act === 'avoid') toggleAvoid(state.sel);
        if (act.dataset.act === 'range') { state.rangeOn = !state.rangeOn; if (state.rangeOn) state.gateN = 0; updateRange(); draw(); }
        renderInfo();
      }
      var li = e.target.closest('#suggest li');
      if (li) choose(+li.dataset.i);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
    var open = load('open', CARD_DEFAULT);
    document.querySelectorAll('details[data-key]').forEach(function (d) {
      var k = d.dataset.key;
      d.open = k in open ? !!open[k] : !!CARD_DEFAULT[k];
      d.addEventListener('toggle', function () { open[k] = d.open; save('open', open); });
    });
    var q = $('q');
    q.addEventListener('input', function () { sugg = search(q.value); sIdx = 0; showSuggest(); });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { sIdx = Math.min(sugg.length - 1, sIdx + 1); showSuggest(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sIdx = Math.max(0, sIdx - 1); showSuggest(); e.preventDefault(); }
      else if (e.key === 'Enter' && sugg.length) { choose(sugg[sIdx]); e.preventDefault(); }
      else if (e.key === 'Escape') { $('suggest').hidden = true; }
    });
    q.addEventListener('blur', function () { setTimeout(function () { $('suggest').hidden = true; }, 150); });
    $('sheetToggle').addEventListener('click', function () { setSheet(!$('side').classList.contains('collapsed')); });
    if (window.ResizeObserver) new ResizeObserver(function () { resize(); }).observe($('stage'));
    else window.addEventListener('resize', resize);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fontName = null; draw(); });
    setInterval(function () { buildWhAdj(); renderWh(); renderCamp(); draw(); }, 5 * 60000);
  }
  function selectName() {
    var r = document.createRange(), b = document.querySelector('#donateText b');
    if (!b) return;
    r.selectNodeContents(b); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  }

  function defaultLang() {
    var n = (navigator.language || 'en').toLowerCase();
    return n.indexOf('ko') === 0 ? 'ko' : n.indexOf('ja') === 0 ? 'ja' : n.indexOf('ru') === 0 ? 'ru' : 'en';
  }

  function start(m, l) {
    M = m; L = l;
    lang = load('lang', null) || defaultLang();
    if (LANGS.indexOf(lang) < 0) lang = 'en';
    state.mode = load('mode', 'sov'); state.hour = load('hour', 'ship'); state.legendFold = load('legendFold', false); state.ship = load('ship', 'cap'); state.jdc = load('jdc', 5);
    state.layers = Object.assign({ turnur: true, thera: true, poch: false, camp: false }, load('layers', {}));
    state.whRoute = load('whRoute', true); state.whSize = load('whSize', 0);
    state.show = Object.assign({ short: true, safe: true }, load('show', {}));
    prep();
    canvas = $('map'); ctx = canvas.getContext('2d');
    bmInit();
    bindUi(); bindCanvas();
    $('lang').value = lang;
    applyStaticText();
    document.querySelectorAll('.layer').forEach(function (b) { b.setAttribute('aria-pressed', String(!!state.layers[b.dataset.layer])); });
    var ends = load('ends2', null);
    state.start = ends && byId[ends[0]] != null ? byId[ends[0]] : -1;
    state.goal = ends && byId[ends[1]] != null ? byId[ends[1]] : -1;
    setMode(state.mode);
    if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) setSheet(true);
    renderAll();
    resize();
    if (isDesktop) {
      window.wcDesktop.onEvent(function (ev) {
        if (ev.type === 'progress') progress(ev.stage === 'km' ? (ev.total ? t('rf.km', ev.done, ev.total) : t('rf.kmCount')) : t('rf.esi'));
        if (ev.type === 'live') applyLive(ev.live);
      });
      window.wcDesktop.ready();
    } else if (!onClaude && window.WCLive && window.fetch) {
      // opened from a file: fetch the live wormhole list right away (EVE-Scout allows it)
      window.WCLive.getJson('https://api.eve-scout.com/v2/public/signatures').then(function (rows) {
        var list = rows.filter(function (w) { return w.signature_type === 'wormhole' && (w.out_system_name === 'Thera' || w.out_system_name === 'Turnur'); }).map(function (w) {
          return [w.out_system_name === 'Thera' ? 'thera' : 'turnur', byId[w.in_system_id] != null ? w.in_system_id : 0, w.in_system_name, w.in_system_class || '', w.max_ship_size || 'medium', w.expires_at, w.wh_type || ''];
        });
        setWh(list, new Date().toISOString(), true);
        renderWh(); recompute(); renderInfo();
      }).catch(function () { /* keep the snapshot */ });
    }
  }

  function boot() {
    var go = function (live) { start(window.WC_MAP, live || window.WC_LIVE); };
    if (window.WC_MAP && window.WC_LIVE) {
      if (isDesktop) window.wcDesktop.getLive().then(go, function () { go(null); });
      else go(null);
      return;
    }
    Promise.all(['map-static.json', 'map-live.json'].map(function (u) {
      return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
    })).then(function (d) { start(d[0], d[1]); }).catch(function (e) {
      lang = defaultLang();
      $('measureNums').innerHTML = '<dd class="howto error">' + esc(t('loadFail', e.message)) + '</dd>';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
