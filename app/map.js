/* Cat's Eye map: New Eden in 2D with gate and jump routes, sov, coalitions, activity, Pochven and bookmarks.
   Data from WC_MAP / WC_LIVE (data/*.js, tools/build_map.py) or map-static.json / map-live.json on the web.
   Refresh goes through wcDesktop in the Windows app and app/live.js on a file page. Bookmarks use the host db if there is one. */
(function () {
  'use strict';

  var TX = window.WCText;
  // the order of name columns in the data and of i18n entries (tools/build_map.py LANGS)
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'], LI = {}, NL = LANGS.length;
  LANGS.forEach(function (l, i) { LI[l] = i; });
  var TZ_OFF = { ko: 540, ja: 540 };   // KST and JST; EVE time (UTC) for the rest
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
  // WC_SYS rows start with one name per language
  var OP_MASK = NL, CO_FA = NL, CO_LP = NL + 1, CO_ID = NL + 2;
  function tzOff() { return TZ_OFF[lang] || 0; }
  // Base jump range in light years (SDE attribute jumpDriveRange); Jump Drive Calibration +20% per level.
  // fat: the share of the distance that counts for jump fatigue, where it is less than all (SDE attribute jumpFatigueMultiplier)
  var SHIPS = [
    { id: 'cap', base: 3.5 }, { id: 'cmd', base: 3.75 }, { id: 'lancer', base: 4.0 }, { id: 'super', base: 3.0 }, { id: 'blops', base: 4.0, fat: 0.25 }, { id: 'jf', base: 5.0, fat: 0.1 }
  ];
  var SIZES = ['small', 'medium', 'large', 'xlarge', 'capital'];   // EVE-Scout max_ship_size
  // colours of the current theme (app/theme.js), set by applyPalette()
  var P = {}, HUB = { turnur: {}, thera: {}, chain: {} }, ROUTE = {}, POCH, POCH_FILL, CAMP, INC, AVOID, SEC, HEAT, NPC, EMPIRE, OFF, NEUTRAL;
  var HOME = ['Niarja', 'Archee', 'Kino'], BORDER = ['Senda', 'Ahtila', 'Arvasaras', 'Sakenta', 'Urhinichi', 'Otanuomi'];
  // bookmark colours, in rainbow order (owner, 4.7.2: seven more). Saved bookmarks keep their colour as a hex value,
  // so an older copy of the app still paints the new ones; a station bookmark starts yellow (BM_STATION)
  var BM_PALETTE = ['#ff6b6b', '#e11d48', '#ff9f43', '#b7794a', '#f2c14e', '#9fd65a', '#3ecf8e', '#14b8a6', '#22d3ee', '#4aa8ff',
    '#6366f1', '#9a86ff', '#d946ef', '#f472b6', '#ffb4a2', '#8b93a7', '#e4e8f5'], BM_STATION = '#f2c14e';
  var JITA = 30000142, AMARR = 30002187, TURNUR = 30002086;
  var CARD_DEFAULT = { info: true, measure: true, jump: true, bm: true, agents: false, wh: false, fw: false, legend: true, source: false };
  var mapSettings = window.WCMapSettings, MODES = mapSettings.modes;
  // Faction warfare: occupier colours (checked with the dataviz validator, all pairs, on the map background)
  var FWC = { 500003: '#c39327', 500001: '#3f86ea', 500004: '#26a596', 500002: '#c43d2c' };   // Amarr, Caldari, Gallente, Minmatar
  var FW_FOE = { 500001: 500004, 500004: 500001, 500003: 500002, 500002: 500003 };
  var FW_ORDER = [500003, 500002, 500001, 500004];
  var FW_FRONTS = [[500003, 500002], [500001, 500004]];
  var PIRATES = [500011, 500010];   // Angel Cartel (Amarr-Minmatar warzone), Guristas (Caldari-Gallente)
  // insurgency view: corruption fill and suppression ring (fill vs ring, checked with the dataviz validator against both themes)
  var INS_CORR = '#a35bd0', INS_SUPP = '#8fcbee';
  var FW_HOT_MS = 15 * 60000, FW_BASE_MAX = 3.5 * 3600000;   // fight "now"; oldest snapshot a VP change is measured against

  var M, L, viewport, S = [], adj = [], byId = {}, regions = [], regionsBySize = [], cons = [], alliances = [], camps = [], incs = [];
  var coal = { list: [], of: {}, held: [], cl: null }, coalColors = {}, coalSpots = [];
  var AUTO_REFRESH_MS = 30 * 60000, LIGHT_MS = 5 * 60000;   // app: full refresh with killmails; everywhere: ESI and EVE-Scout
  var lang = 'ko', nameLang = '';   // nameLang: language of system, region and type names ('' follows lang)
  var state = {
    mode: 'sov', hour: 'ship', ship: 'cap', jdc: 5, sel: -1, menu: -1, start: -1, goal: -1,
    rangeOn: false, gateN: 0, inRange: null, routes: { short: null, safe: null }, show: { short: true, safe: true }, hops: null,
    layers: { turnur: true, thera: true, poch: false, camp: false, inc: false, gatecamp: true, kills: true, station: false, agents: false, assets: false }, whRoute: true, whSize: 0, avoid: new Set(), avoidLink: new Set(), avoidArea: [], hide: new Set(), secOff: new Set(), ratOnly: new Set(), cp: null,
    stOnly: false, noLancer: false, toThera: false, fromThera: false, hole: { start: 0, goal: 0 }, capVia: [], capLaunch: 0, stops: [], altOpen: -1, dock: new Set(), dockCoal: '',
    fwView: 'occ', cfTab: 'occ', fwPer: 'y', cyno: -1
  };
  var wh = { list: [], at: '', live: false }, THERA = -1, THERA_ID = 31000005, whAdj = [], pochMax = 0.01, pochDist = null;
  // lists in the wormhole, sovereignty fights and faction warfare cards start folded; what the viewer opens stays open while the app runs
  var whOpen = {};
  function foldHtml(key, head, body, cls) {
    return '<details class="wh-fold" data-fold="' + esc(key) + '"' + (whOpen[key] ? ' open' : '') + '><summary><h3' + (cls ? ' class="' + cls + '"' : '') + '>' + head + '</h3></summary>' + body + '</details>';
  }
  var view = { k: 1, ox: 0, oy: 0 }, W = 0, H = 0, dpr = 1, canvas, ctx, raf = 0;
  var killMax = { k7: 1, k90: 1, ship: 1, npc: 1, jump: 1, crab: 1 };
  var crabLive = {}, CRAB = 60244;   // system index -> beacon kill rows of the last hour (live feed)
  var isDesktop = !!window.wcDesktop;
  var onClaude = /claude/.test(location.hostname);

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // nothing of the map kept here yet: the first time on it (the About page keeps its visit and the language)
  var FRESH = (function () { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^wcmap:/.test(k) && !/^wcmap:(welcome|lang|about)$/.test(k)) return false; } return true; } catch (e) { return false; } })();
  function load(key, def) { try { var v = localStorage.getItem('wcmap:' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  var unsavedDisplay = new Set(), syncSaved = null;   // syncSaved(key): the sync is on (app/sync.js)
  function save(key, v) {
    var failed = false;
    try { localStorage.setItem('wcmap:' + key, JSON.stringify(v)); } catch (e) { failed = true; }
    if (syncSaved) syncSaved(key);
    if (!/^(hideUi|layers|mode|mapFps|dense|menuFold|sheetFold)$/.test(key)) return !failed;
    if (failed) unsavedDisplay.add(key); else unsavedDisplay.delete(key);
    var warning = $('mapSaveWarn');
    if (warning) warning.hidden = !unsavedDisplay.size;
    return !failed;
  }
  function t(key) {
    var row = arguments[1] === 1 && TX[key + '1'] || TX[key];   // "<key>1" is the singular form where a language has one
    var s = row ? (row[LI[lang]] || row[1] || row[0]) : key;
    var args = arguments;
    return String(s).replace(/\{(\d)\}/g, function (_, n) { var v = args[+n + 1]; return v == null ? '' : v; });
  }
  function tr(row) { return row ? (row[LI[lang]] || row[1] || row[0]) : ''; }
  function nl() { return nameLang || lang; }
  function nm(o) { return o.nm[LI[nl()]] || o.nm[1]; }
  function dispSec(v) { return v > 0 && v < 0.05 ? 0.1 : Math.round(v * 10) / 10; }
  function secColor(ds) { return SEC[Math.max(0, Math.min(10, Math.round(ds * 10)))]; }
  function secBadge(ds) { return '<span class="sec-badge" style="color:' + secColor(ds) + '">' + ds.toFixed(1) + '</span>'; }
  function fmt(n, d) { return n.toFixed(d); }
  function lyTxt(v) { var r = Math.round(v * 100) / 100; return Math.round(r * 10) / 10 !== r ? r.toFixed(2) : r.toFixed(1); }   // 6.75 stays 6.75
  var NUMF = {};
  function num(n) { var l = LOCALE[lang] || 'en-US'; return (NUMF[l] || (NUMF[l] = new Intl.NumberFormat(l))).format(Number(n)); }
  function iskShort(v) {
    var l = LOCALE[lang] || 'en-US', f = NUMF['1' + l] || (NUMF['1' + l] = new Intl.NumberFormat(l, { maximumFractionDigits: 1 }));
    v = +v || 0;
    return (v >= 1e9 ? f.format(v / 1e9) + 'B' : v >= 1e6 ? f.format(v / 1e6) + 'M' : num(Math.round(v))) + ' ISK';
  }
  // asset value tiers: amber below 1B, blue from 1B ('b'), sparkling gold from 100B ('h'), a turning rainbow from 1T ('t')
  function iskTier(v) { return v >= 1e12 ? 't' : v >= 1e11 ? 'h' : v >= 1e9 ? 'b' : ''; }
  function stillMotion() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  // gold along (x0, y0)-(x1, y1)
  function goldFill(x0, y0, x1, y1) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    P.iskH.forEach(function (c, k) { g.addColorStop(k / (P.iskH.length - 1), c); });
    return g;
  }
  // the hue the rainbow starts at now (degrees), and the rainbow along (x0, y0)-(x1, y1) from there
  function rainbowHue(tnow) { return stillMotion() ? 0 : (tnow % 4000) / 4000 * 360; }
  function rainbowCol(h, a) { return 'hsla(' + Math.round(h % 360) + ', ' + P.rainbow[0] + '%, ' + P.rainbow[1] + '%, ' + (a == null ? 1 : a) + ')'; }
  function rainbowFill(x0, y0, x1, y1, tnow) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1), h = rainbowHue(tnow);
    for (var k = 0; k <= 6; k++) g.addColorStop(k / 6, rainbowCol(h + k * 60));
    return g;
  }
  // four small four-pointed stars around a square of half-size r that light up in turn
  function sparkle(x, y, r, tnow, col) {
    var still = stillMotion(), ph = still ? 0.2 : (tnow % 1800) / 1800, pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = 1.4;
    pts.forEach(function (p, n) {
      var on = Math.max(0, Math.sin((ph + n / 4) * Math.PI * 2)), g = still ? 3.5 : 1.5 + 4 * on;
      if (!still && on < 0.05) return;
      var gx = x + p[0] * (r + 5), gy = y + p[1] * (r + 5);
      ctx.globalAlpha = still ? 0.9 : 0.35 + 0.65 * on;
      ctx.beginPath(); ctx.moveTo(gx - g, gy); ctx.lineTo(gx + g, gy); ctx.moveTo(gx, gy - g); ctx.lineTo(gx, gy + g); ctx.stroke();
    });
    ctx.restore();
  }
  // shining assets on screen: draw again in a moment (eight times a second, as big fights do)
  function shineLater() {
    if (!hugeTimer && !stillMotion()) hugeTimer = setTimeout(function () { hugeTimer = 0; if (!document.hidden) draw(); }, HUGE_FPS_MS);
  }
  function iskB(v) {   // 12.3B, 450M: map labels
    var l = LOCALE[lang] || 'en-US', f = NUMF['1' + l] || (NUMF['1' + l] = new Intl.NumberFormat(l, { maximumFractionDigits: 1 }));
    return v >= 1e12 ? f.format(v / 1e12) + 'T' : v >= 1e9 ? f.format(v / 1e9) + 'B' : v >= 1e6 ? f.format(v / 1e6) + 'M' : num(Math.round(v / 1e3)) + 'K';
  }
  function pct(x) { return x >= 0.995 ? '100%' : x < 0.005 ? '<1%' : Math.round(x * 100) + '%'; }
  function hhmm(min) { min = ((min % 1440) + 1440) % 1440; return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); }
  function eveWhen(ms) {   // "EVE 11/29 09:41": EVE time (UTC), which the game and its logs use
    var d = new Date(ms); if (isNaN(d)) return '';
    return 'EVE ' + (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  }
  /* a fight's time: the language's clock, with EVE time beside it where the two differ (ko, ja), so a time in
     the list can be matched against the logs, zKillboard and the charts, which all use EVE time */
  function eveAt(ms) { var d = new Date(ms); return 'EVE ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); }
  function fightWhen(ms) { var local = when(new Date(ms).toISOString()); return tzOff() ? local + ' · ' + eveAt(ms) : local + ' EVE'; }
  // a row in the fight list: the date in .pvp-when ("10/18 15:35", or "10/18 06:35 EVE" where the two clocks are
  // the same), and EVE time at the start of the row's second line where they differ
  function rowWhen(ms) { return tzOff() ? when(new Date(ms).toISOString()) : fightWhen(ms); }
  function rowEve(ms) { return tzOff() ? eveAt(ms) + ' · ' : ''; }
  function when(iso) {   // "11/29 18:41" in the language's time zone
    var ms = Date.parse(iso); if (isNaN(ms)) return '';
    var d = new Date(ms + tzOff() * 60000);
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
  // the letter players use for a hole (owner, 4.7.2: "L hole", "XL hole"), as the wormhole reference sorts jump mass:
  // S frigate holes, M up to battlecruisers, L up to battleships, XL freighters and capitals (1,000,000 t and more)
  var SIZE_TAG = ['S', 'M', 'L', 'XL', 'XL'];
  function holeSize(n) { return (SIZE_TAG[n] || 'M') + ' ' + t('upTo', sizeName(n)); }
  function coalName(c) { return (c.names && c.names[lang]) || c.name; }
  function curated() {   // newer of the two coalition lists
    if (!window.WCCoal) return null;
    var a = window.WCCoal.clean(L.cl), b = window.WC_LIVE && window.WC_LIVE !== L ? window.WCCoal.clean(window.WC_LIVE.cl) : null;
    if (a && b) return (b.updated || '') > (a.updated || '') ? b : a;
    return a || b;
  }
  function factionName(fid) { var f = L.f && L.f[fid]; return Array.isArray(f) ? (f[LI[lang]] || f[1]) : (f || String(fid)); }
  var indieCache = {};
  function indieColor(id) {   // independent alliances: one colour each (golden-angle hues)
    if (!indieCache[id]) { var h = Math.round(((id * 0.6180339887) % 1) * 360); indieCache[id] = 'hsl(' + h + ', ' + P.indieSat + '%, 62%)'; }
    return indieCache[id];
  }
  // coalition colours pulled toward warm grey by the theme's soften share
  function tone(hex) {
    var m = /^#([0-9a-f]{6})$/i.exec(hex || ''), f = P.soften || 0;
    if (!m || !f) return hex;
    var n = parseInt(m[1], 16), g = [150, 147, 141], c = [n >> 16 & 255, n >> 8 & 255, n & 255];
    return '#' + c.map(function (v, i) { return ('0' + Math.round(v * (1 - f) + g[i] * f).toString(16)).slice(-2); }).join('');
  }
  function applyPalette() {
    P = window.WCTheme.pal();
    HUB.turnur.color = P.hub.turnur; HUB.thera.color = P.hub.thera; HUB.chain.color = P.hub.chain;
    ROUTE.short = P.route.short; ROUTE.safe = P.route.safe;
    POCH = P.poch; POCH_FILL = P.pochFill; CAMP = P.camp; INC = P.inc; AVOID = P.avoid;
    SEC = P.sec; HEAT = P.heat; NPC = P.npc; EMPIRE = P.empire; OFF = P.off; NEUTRAL = P.neutral;
    indieCache = {};
    coal.list.forEach(function (c) { c.color = tone(c.base); });
  }
  // a name that opens its zKillboard page (alliance, corporation, location, system)
  function zk(kind, id, text) {
    if (!(+id > 0)) return esc(text);
    return '<a class="zk" href="https://zkillboard.com/' + kind + '/' + (+id) + '/" target="_blank" rel="noopener" title="zKillboard">' + esc(text) + '</a>';
  }
  // the same place or group on other community tools (Dotlan takes English names with underscores)
  function ext(href, text) { return '<a class="link ext" href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(text) + '</a>'; }
  function dotlanName(n) { return encodeURIComponent(String(n).replace(/ /g, '_')); }
  function allyExt(a) {
    return '<span class="ext-mini">' + ext('https://evemaps.dotlan.net/alliance/' + dotlanName(a.name), 'Dotlan') + ' · ' + ext('https://evewho.com/alliance/' + (+a.id), 'EveWho') + '</span>';
  }
  function allianceColor(a) { return a.coal ? a.coal.color : (coalColors[a.name] ? tone(coalColors[a.name]) : indieColor(a.id)); }
  function hoursLeft(iso) { return (Date.parse(iso) - Date.now()) / 3600000; }
  function leftText(h) { return h < 1 ? t('lessHour') : t('hours', Math.floor(h)); }
  function link(i, text) { return '<button type="button" class="link" data-go="' + i + '">' + esc(text == null ? nm(S[i]) : text) + '</button>'; }

  // ---------- data ----------
  function prep() {
    byId = {}; indieCache = {};
    var names = function (row, from, en) { var out = []; for (var k = 0; k < NL - 2; k++) out.push(row[from + k] || en); return out; };   // ru onwards
    regions = M.r.map(function (r) { return { id: r[0], nm: [r[1], r[2]].concat(names(r, 3, r[2])), en: r[2], sx: 0, sy: 0, n: 0 }; });
    cons = M.c.map(function (c) { return { id: c[0], nm: [c[1], c[2]].concat(names(c, 4, c[2])), r: c[3], members: [], sx: 0, sy: 0, n: 0 }; });
    S = M.s.map(function (r, i) {
      var s = { i: i, id: r[0], nm: [r[1], r[2]].concat(names(r, 11, r[2])), en: r[2], x: r[3], y: -r[4], X: r[5], Y: r[6], Z: r[7], sec: r[8], c: r[9], st: r[10] };
      s.ds = dispSec(s.sec);
      s.r = cons[s.c].r;
      s.poch = regions[s.r].en === 'Pochven';
      s.noRoute = s.en === 'Zarzakh';
      s.canJump = s.ds <= 0.4 && !s.noRoute && !s.poch;   // no cyno in highsec, Zarzakh or Pochven
      s.search = s.nm.map(function (x) { return String(x).toLowerCase(); });
      byId[s.id] = i;
      var c = cons[s.c], g = regions[s.r];
      c.members.push(s);
      c.sx += s.x; c.sy += s.y; c.n++; g.sx += s.x; g.sy += s.y; g.n++;
      return s;
    });
    cons.forEach(function (c) { c.x = c.sx / c.n; c.y = c.sy / c.n; });
    regions.forEach(function (g) { g.x = g.sx / g.n; g.y = g.sy / g.n; });
    regionsBySize = regions.slice().sort(function (a, b) { return b.n - a.n; });
    adj = S.map(function () { return []; });
    for (var k = 0; k < M.g.length; k += 2) { adj[M.g[k]].push(M.g[k + 1]); adj[M.g[k + 1]].push(M.g[k]); }
    viewport = window.WCViewport.create(S, M.g);
    placed = window.WCViewport.labels();
    THERA = S.length;   // Thera, off the map
    prepLive();
    (M.p || []).forEach(function (p) { S[p[0]].pochCands = p[1]; p[1].forEach(function (c) { S[c].pochFrom.push(p[0]); }); });
    pochMax = 0.01;
    (M.pc || []).forEach(function (p) { S[p[0]].pochChance = p[1]; if (!S[p[0]].poch) pochMax = Math.max(pochMax, p[1]); });
    pochDist = pochSummary();
  }
  // Everything that comes from WC_LIVE; run again after a refresh.
  function prepLive(refreshed) {
    alliances = (L.a || []).map(function (a) { return { id: a[0], name: a[1], n: 0, coal: null }; });
    killMax = { k7: 1, k90: 1, ship: 1, npc: 1, jump: 1, crab: 1 };
    S.forEach(function (s) {
      var v = L.sov && L.sov[s.id];
      s.sov = v ? { a: v[0] >= 0 ? alliances[v[0]] : null, ai: v[0], f: v[1], adm: v[2], vs: v[3], ve: v[4], dev: (L.dev || {})[s.id] || null } : null;
      if (s.sov && s.sov.a) s.sov.a.n++;
      s.fw = L.fw ? L.fw[s.id] : null;
      s.fwx = L.fwx ? L.fwx[s.id] || null : null;
      s.k = (L.k && L.k[s.id]) || [0, 0];
      s.lz = (L.lz && L.lz[s.id]) || null;
      s.cb = (L.cb && L.cb[s.id]) || null;
      s.h = (L.h && L.h[s.id]) || [0, 0, 0, 0];
      s.camp = null; s.pochFrom = s.pochFrom || []; if (s.pochChance == null) s.pochChance = 0;
      killMax.k7 = Math.max(killMax.k7, s.k[0]); killMax.k90 = Math.max(killMax.k90, s.k[1]);
      killMax.ship = Math.max(killMax.ship, s.h[0] + s.h[1]); killMax.npc = Math.max(killMax.npc, s.h[2]); killMax.jump = Math.max(killMax.jump, s.h[3]);
      if (s.cb) killMax.crab = Math.max(killMax.crab, s.cb[0]);
    });
    fwClasses();
    insPrep();
    if (state.avoidArea.concat(areaLink).indexOf('ins') >= 0) areaRebuild();   // the insurgency moved on: so do the avoided systems
    fwSnapNote();
    if (refreshed) regNote();
    var cl = curated();
    coalColors = (cl && cl.colors) || {};
    coal = window.WCCoal ? window.WCCoal.assign(L, cl) : { list: [], of: {}, held: [] };
    coal.cl = cl;
    coal.list.forEach(function (c) { c.base = c.color; c.color = tone(c.base); });
    alliances.forEach(function (a, i) { var k = coal.of[i]; a.coal = k === undefined ? null : coal.list[k]; });
    coalSpots = coalLabelSpots();
    camps = (L.camp || []).map(function (c) {
      var i = byId[c[0]]; if (i == null) return null;
      var o = { i: i, type: c[1], def: c[2] >= 0 ? alliances[c[2]] : null, start: c[3], ds: c[4], as: c[5] };
      S[i].camp = o;
      return o;
    }).filter(Boolean).sort(function (a, b) { return Date.parse(a.start) - Date.parse(b.start); });
    // incursions: established first, then mobilizing, then withdrawing; higher influence first
    var IST = { established: 0, mobilizing: 1, withdrawing: 2 };
    incs = ((L.inc && L.inc.list) || []).map(function (c) {
      var i = byId[c[0]]; if (i == null) return null;
      return { i: i, sys: (c[1] || []).map(function (x) { return byId[x]; }).filter(function (x) { return x != null; }), state: c[2], infl: +c[3] || 0, boss: !!c[4], f: c[5] };
    }).filter(Boolean).sort(function (a, b) { return ((IST[a.state] == null ? 3 : IST[a.state]) - (IST[b.state] == null ? 3 : IST[b.state])) || b.infl - a.infl; });
    setWh((L.wh && L.wh.list) || [], (L.wh && L.wh.at) || '', !!(refreshed && L.wh && L.wh.live));
  }
  // ships and capsules lost per region in ESI's last hour, kept by the hour so the next ones have something to compare with
  var regTot = null, regHist = null;
  function regSeen() { return regHist || (regHist = load('regHist', [])); }
  function regTotals() {
    if (!regTot || regTot.h !== L.h) {
      regTot = { h: L.h, n: {} };
      S.forEach(function (s) { var id = regions[s.r].id, k = s.h[0] + s.h[1]; if (k) regTot.n[id] = (regTot.n[id] || 0) + k; });
    }
    return regTot.n;
  }
  function regNote() {
    var at = Date.parse(L.hAt || '');
    if (!at) return;
    regHist = window.WCRiskTrend.add(regSeen(), at, regTotals(), Date.now());
    save('regHist', regHist);
  }
  function regTrend(r) { return window.WCRiskTrend.of(regSeen(), regions[r].id, Date.parse(L.hAt || '') || 0, regTotals()[regions[r].id], Date.now()); }
  function regTrendText(x) {
    return x.dir === 'old' ? t('rk.old') : x.dir === 'few' ? t('rk.few', x.n, x.seen, window.WCRiskTrend.NEED) : t('rk.line', x.n, x.seen, fmt(x.base, 1));
  }
  function regTrendHtml(r) {
    var x = regTrend(r), known = x.dir === 'up' || x.dir === 'down' || x.dir === 'same';
    return (known ? '<b class="rk-' + x.dir + '">' + esc(t('rk.' + x.dir)) + '</b> ' : '') + '<span class="note">' + esc(regTrendText(x)) + '</span>';
  }
  // one coalition label per stretch of land, the biggest stretch plus any with 25+ systems
  function coalLabelSpots() {
    var spots = [], seen = new Uint8Array(S.length);
    coal.list.forEach(function (c, k) {
      if (!c.sys) return;
      var ours = function (i) { var s = S[i]; return !!(s.sov && s.sov.a && s.sov.a.coal === c); };
      var take = function (i, queue) { if (!seen[i] && ours(i)) { seen[i] = 1; queue.push(i); } };
      seen.fill(0);
      var parts = [];
      for (var i = 0; i < S.length; i++) {
        if (seen[i] || !ours(i)) continue;
        var part = { n: 0, x: 0, y: 0 }, queue = [i];
        seen[i] = 1;
        while (queue.length) {
          var v = queue.pop();
          part.n++; part.x += S[v].x; part.y += S[v].y;
          adj[v].forEach(function (w) {
            if (ours(w)) take(w, queue);
            else adj[w].forEach(function (u) { take(u, queue); });
          });
        }
        parts.push(part);
      }
      parts.sort(function (p, q) { return q.n - p.n; }).forEach(function (p, n) {
        if (n === 0 || p.n >= 25) spots.push({ k: k, x: p.x / p.n, y: p.y / p.n, n: p.n });
      });
    });
    return spots.sort(function (p, q) { return q.n - p.n; });
  }
  function pochType(s) { return HOME.indexOf(s.en) >= 0 ? 'home' : BORDER.indexOf(s.en) >= 0 ? 'border' : 'inner'; }
  function pochSummary() {   // 27 C729 exits on average, one per Pochven system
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

  // Wormhole links: [hub, exitSystemId (0 = J-space), exitName, exitClass, size, expiresAt, type, sig in the exit system, sig in the hub]
  function setWh(list, at, live) {
    wh = { list: list.map(function (w) { return { hub: w[0], i: byId[w[1]], name: w[2], cls: w[3], size: Math.max(0, SIZES.indexOf(w[4])), exp: w[5], type: w[6], sig: w[7] || '', hubSig: w[8] || '' }; }), at: at, live: live };
    buildWhAdj();
  }
  function openWh() { return wh.list.filter(function (w) { return hoursLeft(w.exp) > 0; }); }
  function activeWh() { return openWh().filter(function (w) { return state.layers[w.hub]; }); }
  // Rebuild when the next known connection expires, even during a provider outage.
  var whTimer, whDue = Infinity;
  function expireWh() {
    if (document.hidden) return;
    buildWhAdj(); renderWh(); renderInfo(); recompute();
  }
  function buildWhAdj() {
    clearTimeout(whTimer);
    var now = Date.now();
    whDue = Infinity;
    wh.list.forEach(function (w) {
      var end = Date.parse(w.exp);
      if (end > now && end < whDue) whDue = end;
    });
    if (isFinite(whDue)) whTimer = setTimeout(expireWh, Math.min(whDue - now + 1, 2147483647));
    haulCache.clear();
    whAdj = new Array(S.length + 1);
    for (var n = 0; n <= S.length; n++) whAdj[n] = [];
    activeWh().forEach(function (w) {
      if (w.i == null || w.size < state.whSize) return;
      var hub = w.hub === 'thera' ? THERA : byId[TURNUR];
      if (hub == null) return;
      whAdj[hub].push({ to: w.i, hub: w.hub }); whAdj[w.i].push({ to: hub, hub: w.hub });
    });
    if (state.layers.chain) chainEdges(whAdj, state.whSize);
  }
  // k-space systems joined through the wormhole chain tab (app/chain.js): one edge of n wormhole jumps
  var chainT = [], chainX = [];
  function chainEdges(wa, size) {
    if (!chainOn) return;
    window.WCChain.tunnels(size).forEach(function (c) {
      var a = byId[c.a], b = byId[c.b];
      if (a == null || b == null) return;
      wa[a].push({ to: b, hub: 'chain', c: c.n, t: c }); wa[b].push({ to: a, hub: 'chain', c: c.n, t: c });
    });
  }
  function chainChanged() {
    chainT = window.WCChain.tunnels(0).filter(function (c) { return byId[c.a] != null && byId[c.b] != null; });
    chainX = window.WCChain.exits().map(function (id) { return byId[id]; }).filter(function (i) { return i != null; });
    buildWhAdj(); recompute(); draw();
  }

  // ---------- routes ----------
  // the search itself lives in app/route.js (window.WCRoute), with tests in tests/route.test.js
  function isHigh(i) { return window.WCRoute.isHigh(S, i); }
  function heapPush(h, x) { window.WCRoute.heapPush(h, x); }
  function heapPop(h) { return window.WCRoute.heapPop(h); }
  // safe: each lowsec/null/wormhole system entered costs 10,000 jumps, like the in-game "safer" setting.
  // useWh: true = Turnur and Thera links, 'thera' = Thera links only (the destination is Thera)
  function findRoute(a, b, safe, useWh, avoid, wAdj) {
    return window.WCRoute.findRoute({ S: S, adj: adj, whAdj: whAdj, thera: THERA, ends: endAdj, nodes: THERA + 3 }, a, b, safe, useWh, avoid, wAdj);
  }
  // A start or goal in wormhole space, picked from the chain tab: its id is in state.hole, state.start or state.goal stays -1
  // as with Thera, and the search gets a node for it after Thera. Thera itself stays state.toThera / state.fromThera, and
  // the chain's own links of Thera count too.
  var endAdj = {};
  function isHole(id) { return id >= 31000000 && id < 32000000; }
  function endNode(k) {
    if (k === 'start' ? state.fromThera : state.toThera) return THERA;
    if (!state.hole[k]) return state[k];
    return THERA + (k === 'start' || state.hole.goal === state.hole.start ? 1 : 2);
  }
  function endId(k) { return endNode(k) === THERA ? THERA_ID : state.hole[k] || (state[k] >= 0 ? S[state[k]].id : 0); }
  function bothEnds() { return endNode('start') >= 0 && endNode('goal') >= 0; }
  function anyHole() { return !!(state.hole.start || state.hole.goal); }
  function nodeName(i) { return i < S.length ? nm(S[i]) : i === THERA ? t('layer.thera') : sysLabel(state.hole[i === THERA + 1 && state.hole.start ? 'start' : 'goal']); }
  function holeEnds() {
    var end = function (k) {
      var id = endId(k);
      return chainOn && isHole(id) ? { node: endNode(k), id: id, ways: window.WCChain.ways(id, state.whSize) } : null;
    };
    endAdj = window.WCRoute.holeEnds({ from: end('start'), to: end('goal'), idx: function (id) { return byId[id] != null ? byId[id] : -1; } });
  }
  // ---------- hauling routes for the market tab ----------
  // kind: 'short' | 'safe' (highsec first) | 'wh' (open Turnur and Thera holes for ships of `size`, any layer)
  // | 'jf' (gates plus jump drive hops of `r` ly). Returns {jumps, gates, wh, jf} or null.
  var haulCache = new Map();
  function whAdjFor(size) {
    var wa = new Array(S.length + 1);
    for (var n = 0; n <= S.length; n++) wa[n] = [];
    openWh().forEach(function (w) {
      if (w.i == null || w.size < size) return;
      var hub = w.hub === 'thera' ? THERA : byId[TURNUR];
      if (hub == null) return;
      wa[hub].push({ to: w.i, hub: w.hub }); wa[w.i].push({ to: hub, hub: w.hub });
    });
    chainEdges(wa, size);
    return wa;
  }
  // fewest jumps counting gate jumps and jump drive hops alike (BFS); jump drive hops land in lowsec or null only
  function jfRoute(a, b, r) {
    var prev = new Int32Array(S.length).fill(-2), how = new Uint8Array(S.length), q = [a], h = 0, j, x;
    prev[a] = -1;
    while (h < q.length && prev[b] === -2) {
      var u = q[h++], g = adj[u], n = within(u, r);
      for (j = 0; j < g.length; j++) if (prev[g[j]] === -2 && !S[g[j]].noRoute) { prev[g[j]] = u; how[g[j]] = 0; q.push(g[j]); }
      for (j = 0; j < n.length; j++) if (prev[n[j]] === -2) { prev[n[j]] = u; how[n[j]] = 1; q.push(n[j]); }
    }
    if (prev[b] === -2) return null;
    var gates = 0, hops = 0, path = [b];
    for (x = b; prev[x] >= 0; x = prev[x]) { if (how[x]) hops++; else gates++; path.unshift(prev[x]); }
    return { jumps: gates + hops, gates: gates, wh: 0, jf: hops, path: path };
  }
  function haulRoute(fromId, toId, kind, size, r) {
    var a = byId[fromId], b = byId[toId];
    if (a == null || b == null) return null;
    var key = [fromId, toId, kind, size, r, wh.at].join('|');
    if (kind === 'wh' && Date.now() >= whDue) haulCache.delete(key);
    if (haulCache.has(key)) return haulCache.get(key);
    var out;
    if (kind === 'jf') out = jfRoute(a, b, r);
    else {
      var rt = findRoute(a, b, kind === 'safe', kind === 'wh', null, kind === 'wh' ? whAdjFor(size) : null);
      out = rt ? { jumps: rt.jumps, gates: rt.jumps - rt.whJumps, wh: rt.whJumps, jf: 0 } : null;
    }
    if (haulCache.size >= 512) haulCache.delete(haulCache.keys().next().value);
    haulCache.set(key, out);
    return out;
  }
  // What the hauling report (app/haul-report.js) reads from the map, by system id. Routes follow the map's own choices:
  // avoided systems and areas, wormholes in routes on or off, and the stops while the ends are the map's ends.
  function tripApi() {
    function info(i) {
      var s = S[i];
      return { id: s.id, sec: s.ds, camp: campOf(i), gank: gankOf(i), h: s.h || null, hour: hourData[s.id] || null };
    }
    function trip(r) {
      return r && { jumps: r.jumps, wh: r.whJumps || r.wh || 0, jf: r.jf || 0, key: r.path.join(','),
        systems: r.path.filter(function (i) { return i < S.length; }).map(info), regions: regionsOn(r.path) };
    }
    function regionsOn(path) {
      var seen = {};
      return path.filter(function (i) { return i < S.length && !seen[S[i].r] && (seen[S[i].r] = 1); }).map(function (i) {
        var x = regTrend(S[i].r);
        return { name: nm(regions[S[i].r]), dir: x.dir, n: x.n, base: x.base, seen: x.seen };
      });
    }
    return {
      sys: function (id) { var i = byId[id]; return i == null ? null : { id: +id, name: nm(S[i]), sec: S[i].ds }; },
      ends: function () {
        var ok = !state.fromThera && !state.toThera;
        return { a: ok && state.start >= 0 ? S[state.start].id : 0, b: ok && state.goal >= 0 ? S[state.goal].id : 0 };
      },
      picker: function (inp, cur, pick) { picker(inp, cur, function (i) { pick(i >= 0 ? S[i].id : 0); }); },
      routes: function (from, to, size, r) {
        var a = byId[from], b = byId[to], av = avoidAll(), wa = state.whRoute ? whAdjFor(size) : null;
        if (a == null || b == null) return {};
        var find = a === state.start && b === state.goal && !state.fromThera && !state.toThera ? stopRoute : findRoute;
        return { short: trip(find(a, b, false, state.whRoute, av, wa)), safe: trip(find(a, b, true, state.whRoute, av, wa)), jump: r ? trip(jfRoute(a, b, r)) : null };
      },
      feed: function () {
        var f = feedState();
        return { on: canRefresh() && f.on, err: f.err, stale: f.stale, syncing: f.syncing, checkedAt: f.checkedAt, cover: f.cover || 0, text: feedErr(f, hhmmLocal) };
      },
      hourAt: function () { return L.hAt ? when(L.hAt) : '–'; },
      // reads the usual kills by hour of these systems, one at a time behind everything else; tell({left, failed}) after each
      hours: function (ids, tell) {
        var list = ids.map(function (id) { return byId[id]; }).filter(function (i) { return i != null; });
        tripHours = { ids: list.map(function (i) { return S[i].id; }), tell: tell };
        if (canRefresh()) hourRun(list);
        hourTell();
      },
      go: function (id) { var i = byId[id]; if (i == null) return; setView('map'); centerOn(i, 6); select(i); },
      show: function (from, to) {
        if (byId[from] == null || byId[to] == null) return;
        setView('map');
        if (state.start !== byId[from] || state.goal !== byId[to]) { clearRoute(); setEnd('start', byId[from]); setEnd('goal', byId[to]); }
        openCard('measure'); fitRoute();
      },
      copy: function (btn, text) {
        var label = btn.textContent, done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = label; }, 1500); };
        var fallback = function () { window.prompt(label, text); };
        try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
      }
    };
  }
  var tripHours = null;
  function hourTell() {
    if (!tripHours) return;
    var left = 0, failed = 0;
    tripHours.ids.forEach(function (id) {
      if (hourQ.indexOf(id) >= 0 || hourBusy === id) left++;
      else if (!hourData[id]) failed++;
    });
    tripHours.tell({ left: left, failed: failed });
    if (!left) tripHours = null;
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
  // dockable = NPC station, a system the pilot marked, or the picked coalition's sov. A supercarrier or titan docks only at
  // a Keepstar, which neither a station nor sovereignty shows, so for them only the pilot's own marks count
  function supers() { return state.ship === 'super'; }
  function dockKind(s) {
    if (supers()) return state.dock.has(s.id) ? 'mine' : '';
    if (s.st > 0) return 'npc';
    if (state.dock.has(s.id)) return 'mine';
    if (state.dockCoal && s.sov && s.sov.a && s.sov.a.coal && s.sov.a.coal.key === state.dockCoal) return 'coal';
    return '';
  }
  function canDock(s) { return !!dockKind(s); }
  function canMarkDock(s) { return s.canJump && (supers() || state.dock.has(s.id) || !(s.st > 0)); }
  function dockText(s) {
    var k = dockKind(s);
    return k === 'npc' ? t('stN', s.st) : k === 'mine' ? t('dockMine') : k === 'coal' ? t('dockCoal', coalName(s.sov.a.coal)) : t(supers() ? 'dock.noKeep' : 'stNone');
  }
  // the waiting and the fatigue along a jump route, from what is left now
  function capFatigue(cp) {
    if (!cp || !cp.path || cp.path.length < 2) return null;
    var legs = cp.path.slice(1).map(function (i, n) { return ly(S[i], S[cp.path[n]]); }), end = fatigueEnd();
    return window.WCFatigue.plan(legs, { mult: ship().fat || 1, fat: end ? (end - Date.now()) / 60000 : 0,
      wait: end && meChar() && me.fat === end ? window.WCFatigue.waitLeft(me.jumpAt, end, Date.now()) : 0 });
  }
  function toggleDock(i) {
    var id = S[i].id;
    if (state.dock.has(id)) state.dock.delete(id); else state.dock.add(id);
    save('dock', Array.from(state.dock)); recompute(); renderInfo();
  }
  // fewest jumps first, then fewest stops without a station, then fewest ly
  // (noLz = no stops where Lancers were on killmails, avoided systems are never stops)
  function capLeg(a, b, r, noLz) {
    if (a === b) return [a];
    var dist = new Map(), best = new Map(), prev = new Map(), q = [a], h = 0;
    dist.set(a, 0); best.set(a, [0, 0]); prev.set(a, -1);
    while (h < q.length) {
      var u = q[h++], du = dist.get(u);
      if (dist.has(b) && du >= dist.get(b)) break;
      var n = within(u, r), bu = best.get(u);
      for (var j = 0; j < n.length; j++) {
        var v = n[j];
        if (v !== b && (avoided(S[v].id) || (noLz && lzHot(S[v])))) continue;
        var cost = [bu[0] + (v !== b && !canDock(S[v]) ? 1 : 0), bu[1] + ly(S[u], S[v])];
        if (!dist.has(v)) { dist.set(v, du + 1); best.set(v, cost); prev.set(v, u); q.push(v); }
        else if (dist.get(v) === du + 1) {
          var c = best.get(v);
          if (cost[0] < c[0] || (cost[0] === c[0] && cost[1] < c[1] - 1e-9)) { best.set(v, cost); prev.set(v, u); }
        }
      }
    }
    if (!prev.has(b)) return null;
    var path = [b];
    while (prev.get(path[path.length - 1]) >= 0) path.push(prev.get(path[path.length - 1]));
    return path.reverse();
  }
  // Station stops: fewest stops without docking first, then fewest jumps, then fewest ly.
  // Dijkstra on bare * 1e6 + jumps * 1e3 + ly (a leg never reaches 1000 ly or 1000 jumps).
  function capLegDock(a, b, r, noLz) {
    if (a === b) return [a];
    var cost = new Map(), prev = new Map(), done = new Set(), heap = [[0, a]];
    cost.set(a, 0); prev.set(a, -1);
    while (heap.length) {
      var u = heapPop(heap)[1];
      if (done.has(u)) continue;
      done.add(u);
      if (u === b) break;
      var n = within(u, r), cu = cost.get(u);
      for (var j = 0; j < n.length; j++) {
        var v = n[j];
        if (done.has(v) || (v !== b && (avoided(S[v].id) || (noLz && lzHot(S[v]))))) continue;
        var c = cu + (v !== b && !canDock(S[v]) ? 1e6 : 0) + 1e3 + ly(S[u], S[v]);
        if (!cost.has(v) || c < cost.get(v) - 1e-9) { cost.set(v, c); prev.set(v, u); heapPush(heap, [c, v]); }
      }
    }
    if (!done.has(b)) return null;
    var path = [b];
    while (prev.get(path[path.length - 1]) >= 0) path.push(prev.get(path[path.length - 1]));
    return path.reverse();
  }
  // The whole jump route, through the midpoints the pilot pinned ("other systems" on a hop), else through the stops.
  function capVias(a, b) {
    return (state.capVia.length ? state.capVia : stopIds()).map(function (id) { return byId[id]; })
      .filter(function (i) { return i != null && i !== a && i !== b && S[i].canJump; });
  }
  function capPath(a, b, r, dock) {
    if (a < 0 || b < 0) return null;
    if (!S[b].canJump) return { blocked: true };
    var noJump = state.capVia.length ? [] : stopList(a, b).filter(function (i) { return !S[i].canJump; });
    if (noJump.length) return { blocked: true, stop: noJump[0] };
    var vias = capVias(a, b), gate = null, from = a, pin = byId[state.capLaunch], own = canLaunch(a);
    if (!own || (pin != null && pin !== a)) {   // a start that can jump gates out only to a launch system the pilot picked
      gate = launchFor(a, vias.length ? vias[0] : b, r);
      if (own && gate && gate.auto) gate = null;
      if (!gate && !own) return { none: true };
      if (gate) { from = gate.l; if (vias[0] === from) vias = vias.slice(1); }
    }
    var stops = [from].concat(vias, [b]), path = [from], pinned = {}, leg1 = dock ? capLegDock : capLeg;
    for (var k = 1; k < stops.length; k++) {
      var leg = leg1(stops[k - 1], stops[k], r, state.noLancer);
      if (!leg) return { none: true, lz: state.noLancer && !!capLeg(stops[k - 1], stops[k], r, false) };
      path = path.concat(leg.slice(1));
      if (k < stops.length - 1) pinned[path.length - 1] = true;
    }
    return { path: path, pinned: pinned, gate: gate };
  }
  // ---------- jump freighter helpers: gate in then one jump, e-cyno coverage ----------
  // Gate distance from a: 1000 per gate plus 1 per lowsec, null or Pochven system entered,
  // so the order is fewest gates, then fewest of those outside highsec.
  var gateCostMemo = { key: '', cost: null, prev: null };
  function gateCost(a) {
    var av = avoidAll(), key = a + '|' + avoidKey();
    if (gateCostMemo.key === key) return gateCostMemo.cost;
    var cost = new Float64Array(S.length).fill(Infinity), prev = new Int32Array(S.length).fill(-1), heap = [[0, a]];
    cost[a] = 0;
    while (heap.length) {
      var top = heapPop(heap), u = top[1];
      if (top[0] > cost[u]) continue;
      for (var j = 0; j < adj[u].length; j++) {
        var v = adj[u][j];
        if (S[v].noRoute || av.has(S[v].id)) continue;
        var c = top[0] + 1000 + (isHigh(v) ? 0 : 1);
        if (c < cost[v]) { cost[v] = c; prev[v] = u; heapPush(heap, [c, v]); }
      }
    }
    gateCostMemo = { key: key, cost: cost, prev: prev };
    return cost;
  }
  function gatePath(a, l) {
    gateCost(a);
    var prev = gateCostMemo.prev, path = [l];
    while (path[path.length - 1] !== a && prev[path[path.length - 1]] >= 0) path.push(prev[path[path.length - 1]]);
    return path.reverse();
  }
  // ---------- launch system when the ship can't jump from the start (highsec, Pochven, Zarzakh) ----------
  // Fewest drive jumps among systems at most LAUNCH_SLACK gates past the nearest one, then fewest gates,
  // fewest of those outside highsec, shortest jump into the target. The pilot can pin another one;
  // danger on the gate leg is shown as tags and never changes the pick.
  var LAUNCH_SLACK = 5, BUSY_KILLERS = 100, BUSY_HOUR = 5;
  // jump freighters and Black Ops can jump out of highsec; no cyno can be lit there, so nothing jumps in
  function canLaunch(i) { return S[i].canJump || ((state.ship === 'jf' || state.ship === 'blops') && isHigh(i) && !S[i].noRoute); }
  // busy = 100+ killer characters in 7 days or 5+ ships and pods lost in the last hour
  function busySys(s) { return s.k[0] >= BUSY_KILLERS || s.h[0] + s.h[1] >= BUSY_HOUR; }
  // camps and busy systems on the gate leg, as tags beside a launch system
  function legTags(a, l) {
    var camps = 0, busy = 0;
    legPath(a, l).forEach(function (i) {
      if (isHigh(i)) return;
      var c = campOf(i);
      if (c && c.status === 'camp') camps++;
      if (busySys(S[i])) busy++;
    });
    return (camps ? ' <span class="lz-tag">' + esc(t('gc.route', camps)) + '</span>' : '') +
      (busy ? ' <span class="lz-tag busy" title="' + esc(t('jf.busyTip')) + '">' + esc(t('jf.busy', busy)) + '</span>' : '');
  }
  function launchOk(i) { return S[i].canJump && !avoided(S[i].id) && !(state.noLancer && lzHot(S[i])); }
  // drive jumps from tg outward, level by level; stops after the first level holding one of want (all levels without want)
  var levelMemo = { key: '', d: null };
  function jumpLevels(tg, r, want) {
    var key = tg + '|' + r + '|' + state.noLancer + '|' + avoidKey();
    if (!want && levelMemo.key === key) return levelMemo.d;
    var d = new Map([[tg, 0]]), q = [tg], h = 0, hit = want && want.has(tg) ? 0 : -1;
    while (h < q.length) {
      var u = q[h], du = d.get(u);
      if (hit >= 0 && du >= hit) break;   // finish the level that found one, then stop
      h++;
      var n = within(u, r);
      for (var j = 0; j < n.length; j++) {
        var v = n[j];
        if (d.has(v) || !launchOk(v)) continue;
        d.set(v, du + 1); q.push(v);
        if (want && want.has(v)) hit = du + 1;
      }
    }
    if (!want) levelMemo = { key: key, d: d };
    return d;
  }
  function launchCands(a, tg) {
    var cost = gateCost(a), out = [];
    for (var i = 0; i < S.length; i++) {
      if (i === a || cost[i] === Infinity || (i !== tg && !launchOk(i))) continue;
      out.push({ i: i, gates: Math.floor(cost[i] / 1000), risky: cost[i] % 1000 });
    }
    return out;
  }
  function launchSort(tg) {
    return function (x, y) { return x.d - y.d || x.gates - y.gates || x.risky - y.risky || ly(S[x.i], S[tg]) - ly(S[y.i], S[tg]); };
  }
  var launchMemo = { key: '', g: null };
  function launchFor(a, tg, r) {
    var key = [a, tg, r, state.noLancer, state.capLaunch, state.ship, avoidKey()].join('|');
    if (launchMemo.key === key) return launchMemo.g;
    var g = launchPick(a, tg, r);
    launchMemo = { key: key, g: g };
    return g;
  }
  function launchPick(a, tg, r) {
    var cand = launchCands(a, tg), cost = gateCost(a), pin = byId[state.capLaunch], pick = null;
    if (!cand.length) return null;
    if (pin != null && cost[pin] < Infinity && (pin === tg || launchOk(pin) || canLaunch(pin))) {
      pick = { i: pin, gates: Math.floor(cost[pin] / 1000), risky: cost[pin] % 1000, auto: false };
    } else {
      var gmin = cand.reduce(function (m, c) { return Math.min(m, c.gates); }, Infinity);
      var near = cand.filter(function (c) { return c.gates <= gmin + LAUNCH_SLACK; });
      [near, cand].some(function (set) {
        var d = jumpLevels(tg, r, new Set(set.map(function (c) { return c.i; })));
        var hit = set.filter(function (c) { return d.has(c.i); }).map(function (c) { c.d = d.get(c.i); return c; });
        if (!hit.length) return false;
        pick = hit.sort(launchSort(tg))[0];
        return true;
      });
      if (!pick) return null;
      pick.auto = true;
    }
    var path = legPath(a, pick.i);
    return { a: a, l: pick.i, gates: path.length - 1, risky: path.slice(1).filter(function (i) { return !isHigh(i); }).length, auto: pick.auto, path: path };
  }
  // other launch systems under the gate row (within 15 gates of the nearest): first the trade-offs where
  // no other system has both fewer gates and fewer drive jumps, then the nearest by gates
  function launchAlts(cp) {
    var g = cp.gate, r = range(), vias = capVias(state.start, state.goal).filter(function (i) { return i !== g.l; });
    var tg = vias.length ? vias[0] : state.goal, cand = launchCands(g.a, tg);
    var gmin = cand.reduce(function (m, c) { return Math.min(m, c.gates); }, Infinity), d = jumpLevels(tg, r, null);
    var list = cand.filter(function (c) { return c.i !== g.l && c.gates <= gmin + 15 && d.has(c.i); })
      .map(function (c) { c.d = d.get(c.i); return c; })
      .sort(function (x, y) { return x.gates - y.gates || x.risky - y.risky || x.d - y.d; });
    var front = [], best = Infinity;
    list.forEach(function (c) { if (c.d < best) { best = c.d; front.push(c); } });
    return front.concat(list.filter(function (c) { return front.indexOf(c) < 0; })).slice(0, 8);
  }
  // A jump freighter in highsec gates through highsec only: no cyno and no lowsec gate before the jump.
  var hsMemo = { key: '', d: null, prev: null };
  function hsGates(a) {
    var av = avoidAll(), key = a + '|' + avoidKey();
    if (hsMemo.key === key) return hsMemo;
    var d = new Int32Array(S.length).fill(-1), prev = new Int32Array(S.length).fill(-1), q = [a], h = 0;
    d[a] = 0;
    while (h < q.length) {
      var u = q[h++];
      for (var j = 0; j < adj[u].length; j++) {
        var v = adj[u][j];
        if (d[v] >= 0 || !isHigh(v) || S[v].noRoute || av.has(S[v].id)) continue;
        d[v] = d[u] + 1; prev[v] = u; q.push(v);
      }
    }
    hsMemo = { key: key, d: d, prev: prev };
    return hsMemo;
  }
  function jfHs(a) { return state.ship === 'jf' && isHigh(a) && !S[a].noRoute; }
  function legPath(a, l) {
    if (!jfHs(a) || !isHigh(l) || hsGates(a).d[l] < 0) return gatePath(a, l);
    var prev = hsMemo.prev, path = [l];
    while (path[path.length - 1] !== a) path.push(prev[path[path.length - 1]]);
    return path.reverse();
  }
  // highsec systems one jump of r ly from tg, reached from a through highsec gates
  function hsEntries(a, tg, r, max) {
    var d = hsGates(a).d, out = [];
    for (var i = 0; i < S.length; i++) if (d[i] > 0 && ly(S[i], S[tg]) <= r + 1e-9) out.push({ i: i, gates: d[i], risky: 0, ly: ly(S[i], S[tg]) });
    return out.sort(function (x, y) { return x.gates - y.gates || x.ly - y.ly; }).slice(0, max);
  }
  // systems where the jump drive works and one jump of r ly reaches b, closest to a by gates
  function entryPoints(a, b, r, max) {
    var cost = gateCost(a);
    return within(b, r).filter(function (i) { return cost[i] < Infinity; })
      .map(function (i) { return { i: i, gates: Math.floor(cost[i] / 1000), risky: cost[i] % 1000, ly: ly(S[i], S[b]) }; })
      .sort(function (x, y) { return x.gates - y.gates || x.risky - y.risky || x.ly - y.ly; })
      .slice(0, max);
  }
  // Gate in, then one jump to the first drive target. Shown when the start can't light a jump drive (gate),
  // for a jump freighter in highsec (highsec gates only), and from low/null when the first target is 2+ jumps away.
  function renderJf() {
    var box = $('jfEntry'), a = state.start, b = state.goal, cp = state.cp, kind = '';
    if (a >= 0 && b >= 0 && !state.fromThera && !state.toThera && S[b].canJump && !(cp && cp.blocked)) {
      var vias = capVias(a, b), tg = vias.length ? vias[0] : b;
      if (jfHs(a)) kind = 'hs';
      else if (!S[a].canJump) kind = 'gate';
      else if (byId[state.capLaunch] != null || (cp && cp.path && cp.path.indexOf(tg) >= 2)) kind = 'low';
    }
    box.hidden = !kind;
    if (!kind) { box.innerHTML = ''; return; }
    var r = range(), use = cp && cp.gate ? cp.gate.l : -1;
    var list = kind === 'hs' ? hsEntries(a, tg, r, 5) : entryPoints(a, tg, r, 6).filter(function (e) { return kind === 'gate' || e.gates > 0; }).slice(0, 5);
    box.innerHTML = '<h3>' + esc(t('jf.title')) + '</h3>' +
      '<p class="note">' + esc(t(kind === 'hs' ? 'jf.noteHs' : kind === 'low' ? 'jf.noteLow' : 'jf.note', nm(S[a]), nm(S[tg]))) + '</p>' +
      (list.length ? '<ol class="hops entry-list">' + list.map(function (e) {
        var p = S[e.i];
        return '<li><div class="hop-main">' + link(e.i) + ' <span class="ly">' + esc(t('capGateN', e.gates)) + (e.risky ? ' (' + esc(t('jf.risky', e.risky)) + ')' : '') +
          ' · ' + esc(t('jf.toGoal', t('ly', fmt(e.ly, 2)))) + ' · ' + esc(nm(regions[p.r])) + ' · ' + p.ds.toFixed(1) + '</span> ' + stTag(p) + legTags(a, e.i) +
          (e.i === use ? ' <span class="pin-tag">' + esc(t('capPinned')) + '</span>' : ' <button type="button" class="link" data-cap-launch="' + e.i + '">' + esc(t('jf.use')) + '</button>') + '</div></li>';
      }).join('') + '</ol>' : '<p class="note">' + esc(t(kind === 'hs' ? 'jf.noneHs' : 'jf.none', nm(S[tg]))) + '</p>');
  }
  // every system on the gate routes measured against the jump range from the cyno system
  // a help line folded behind a "?" until asked for
  function tipHtml(s, label) { return '<details class="tip"><summary>' + esc(label) + '</summary><p class="note">' + esc(s) + '</p></details>'; }
  function renderCyno() {
    var out = $('cynoOut'), inp = $('cynoIn'), c = state.cyno;
    if (document.activeElement !== inp) inp.value = endName('cyno');
    if (c < 0) { out.innerHTML = tipHtml(t('cyno.note'), t('tip.cyno')); return; }
    if (!S[c].canJump) { out.innerHTML = '<p class="note cyno-bad">' + esc(t('cyno.bad', nm(S[c]))) + '</p>'; return; }
    var r = range(), seen = {}, rows = [];
    ['short', 'safe'].forEach(function (k) {
      var rt = state.routes[k];
      if (!rt || seen[rt.key]) return;
      seen[rt.key] = true;
      var d = rt.path.filter(function (i) { return i < S.length; }).map(function (i) { return { i: i, d: ly(S[i], S[c]) }; });
      var far = d.filter(function (x) { return x.d > r + 1e-9; }).sort(function (x, y) { return y.d - x.d; });
      var max = d.reduce(function (m, x) { return x.d > m.d ? x : m; }, d[0]);
      var head = '<b>' + esc(t('route.' + k)) + '</b> · ';
      if (!far.length) {
        rows.push('<p class="cyno-row ok">' + head + esc(t('cyno.ok', d.length, t('ly', lyTxt(r)), nm(S[max.i]), t('ly', fmt(max.d, 2)))) + '</p>');
        return;
      }
      rows.push('<p class="cyno-row out">' + head + esc(t('cyno.out', far.length, d.length, t('ly', lyTxt(r)))) + '</p>' +
        '<div class="avoid-list">' + far.slice(0, 12).map(function (x) {
          return '<span class="avoid-chip">' + link(x.i) + ' <span class="ly">' + esc(t('ly', fmt(x.d, 2))) + '</span></span>';
        }).join('') + (far.length > 12 ? '<span class="note">+' + (far.length - 12) + '</span>' : '') + '</div>');
    });
    out.innerHTML = rows.length ? rows.join('') : '<p class="note">' + esc(t('cyno.need')) + '</p>';
  }
  function pickCyno(i) {
    state.cyno = i;
    save('cyno', i >= 0 ? S[i].id : 0);
    renderCyno();
  }

  // ---------- saved routes (localStorage) ----------
  function savedList() {   // a backup file may hold anything: only what looks like a saved route
    var l = load('routes', []);
    return (Array.isArray(l) ? l : []).filter(function (r) { return r && typeof r === 'object' && r.id != null && r.a > 0 && r.b > 0; }).map(function (r) {
      return Array.isArray(r.stops || []) && Array.isArray(r.via || []) ? r : Object.assign({}, r, { stops: [], via: [] });
    });
  }
  function routeSave() {
    if (!canSave()) return;
    var list = savedList();
    var r = { id: Date.now().toString(36), a: endId('start'), b: endId('goal'), stops: stopIds(), ship: state.ship, jdc: state.jdc, stOnly: state.stOnly, noLancer: state.noLancer, via: state.capVia.slice(), launch: state.capLaunch, at: new Date().toISOString() };
    list = list.filter(function (x) { return !(x.a === r.a && x.b === r.b && x.ship === r.ship && String(x.stops || '') === String(r.stops)); });
    list.unshift(r); save('routes', list.slice(0, 30)); renderSaved();
  }
  function canSave() { return bothEnds() && !state.fromThera && !state.toThera; }
  function endOk(id) { return byId[id] != null || (chainOn && isHole(id)); }
  function putEnd(k, id) { state[k] = byId[id] != null ? byId[id] : -1; state.hole[k] = state[k] < 0 && isHole(id) && id !== THERA_ID ? id : 0; }
  function routeOpen(id) {
    var r = savedList().filter(function (x) { return x.id === id; })[0];
    if (!r || !endOk(r.a) || !endOk(r.b)) return;
    state.ship = r.ship || state.ship; state.jdc = r.jdc != null ? r.jdc : state.jdc; state.stOnly = !!r.stOnly; state.noLancer = !!r.noLancer;
    save('ship', state.ship); save('jdc', state.jdc); save('stOnly', state.stOnly); save('noLancer', state.noLancer);
    $('ship').value = state.ship; $('jdc').value = state.jdc; $('noLancer').checked = state.noLancer;
    putEnd('start', r.a); putEnd('goal', r.b); state.fromThera = state.toThera = false; state.capVia = (r.via || []).slice(); state.capLaunch = r.launch || 0; state.altOpen = -1;
    state.stops = (r.stops || []).map(function (id) { return byId[id]; }).filter(function (i) { return i != null; }); stopNote = '';
    save('ends2', [r.a, r.b]); save('stops', stopIds()); saveVia();
    recompute(); fitRoute();
  }
  function fitRoute() {
    var pts = [state.start, state.goal].concat(state.stops, state.hops || []);
    ['short', 'safe'].forEach(function (k) { var rr = state.routes[k]; if (rr && state.show[k]) pts = pts.concat(rr.path); });
    fitTo(pts.filter(function (i) { return i >= 0 && i < S.length; }), 40);
  }
  function renderSaved() {
    var box = $('savedRoutes'), list = savedList();
    if (!box) return;
    box.innerHTML = list.length ? '<div class="avoid-head">' + esc(t('routesSaved')) + ' <span>' + list.length + '</span></div><ul class="saved-list">' + list.map(function (r) {
      if (!endOk(r.a) || !endOk(r.b)) return '';
      var nv = (r.stops || []).length;
      return '<li><button type="button" class="link" data-route-open="' + esc(r.id) + '">' + esc(sysLabel(r.a) + ' → ' + sysLabel(r.b)) + '</button>' +
        (nv ? ' <span class="pin-tag">' + esc(t('stopsN', nv)) + '</span>' : '') +
        ' <span class="note">' + esc(shipName(SHIPS.filter(function (x) { return x.id === r.ship; })[0])) + '</span>' +
        '<button type="button" class="bm-x" data-route-del="' + esc(r.id) + '" aria-label="' + esc(t('routeDel')) + '">×</button></li>';
    }).join('') + '</ul>' : '';
  }
  function routeCard() {
    var from = state.start, to = state.goal, stops = stopIds(), rows = [];
    var headline = nodeName(from) + ' → ' + nodeName(to);
    ['short', 'safe'].forEach(function (k) {
      var r = state.routes[k];
      if (!r || (k === 'safe' && state.routes.short && r.key === state.routes.short.key)) return;
      var label = t('route.' + k) + ' · ' + t('jumps', r.jumps);
      if (!rows.length) headline += ' · ' + label;
      rows.push(label);
      // Thera already has a node in the path. A chain tunnel can stand for
      // several jumps. Label it without the private systems or signatures.
      var path = r.path.map(nodeName), pos = 0;
      r.legs.forEach(function (l) {
        pos += l.hub === 'thera' ? 2 : 1;
        if (l.hub === 'chain') {
          var marks = [t('whN', l.t.n)];
          if (l.t.m) marks.push(t('ch.m' + l.t.m));
          if (l.t.e) marks.push(t('ch.eol' + l.t.e));
          path[pos] = '(' + marks.join(' · ') + ') → ' + path[pos];
        } else if (l.hub === 'turnur') path[pos] = '(' + t('whLink', t('layer.turnur')) + ') → ' + path[pos];
      });
      for (var i = 0; i < path.length; i += 12) rows.push(path.slice(i, i + 12).join(' → '));
    });
    // Recalculate from the public stops only. Leave the sender's settings and avoid lists out.
    return { kind: 'route', title: t('nav.measure'), summary: headline, rows: rows,
      hash: '#route=' + S[from].id + '-' + S[to].id + (stops.length ? '&v=' + stops.join('.') : '') };
  }
  // route as plain text for notes or chat
  function routeText() {
    var out = [], dictors = new Map(), hasSb = false;
    function observed(at) {
      return at ? t('brandClock', new Date(at).toISOString().slice(0, 16).replace('T', ' ')) : '–';
    }
    var sysTxt = function (i) {
      var s = S[i], c = campOf(i), g = gankOf(i);
      if (c && c.status === 'camp' && c.bubble) dictors.set(i, window.WCRouteView.bubbleAt(c));
      if (c && c.sb) hasSb = true;
      var kinds = c ? campWords(c) : '';
      return nm(s) + ' (' + s.ds.toFixed(1) + ')' + (c && c.status === 'camp' ? ' [' + t('gc.camp') + (kinds ? ': ' + kinds : '') + ']' :
        c && c.sb ? ' [' + t('gc.sb') + ']' : '') +
        (g && g.status === 'gank' ? ' [' + t('gk.tag') + ']' : '');
    };
    var ends = [nodeName(endNode('start'))].concat(stopList(state.start, state.goal).map(function (i) { return nm(S[i]); }), [nodeName(endNode('goal'))]);
    out.push("Cat's Eye · " + ends.join(' → ') + ' · ' + when(new Date().toISOString()) + ' (' + t('tz') + ')');
    ['short', 'safe'].forEach(function (k) {
      var r = state.routes[k];
      if (!r || (k === 'safe' && state.routes.short && state.routes.short.key === r.key)) return;
      out.push('', t('route.' + k) + ': ' + t('jumps', r.jumps));
      out.push(r.path.filter(function (i) { return i !== THERA; }).map(function (i) { return i < S.length ? sysTxt(i) : nodeName(i); }).join(' → '));
      r.legs.filter(function (l) { return l.hub; }).forEach(function (l) { out.push(t('layer.' + l.hub) + ': ' + legText(l)); });
      var e = theraEntrance(r), w = e >= 0 ? holeAt('thera', e) : null;
      if (w) out.push(t('theraIn') + ': ' + nm(S[e]) + (w.sig ? ' ' + w.sig : '') + (w.hubSig ? ' · ' + t('theraBack', w.hubSig) : ''));
      var x = theraExit(r), wx = x >= 0 ? holeAt('thera', x) : null;
      if (wx) out.push(t('theraOut') + ': ' + (wx.hubSig ? t('theraBack', wx.hubSig) + ' → ' : '') + nm(S[x]) + (wx.sig ? ' ' + wx.sig : ''));
    });
    var feed = feedState(), warning = feedErr(feed, hhmmLocal);
    if (warning) out.push(warning);
    else if ((feed.cover || 0) < 30) out.push(t('gc.reading', feed.cover || 0));
    dictors.forEach(function (at, i) {
      out.push(t('gc.bubbleRoute') + ' · ' + nm(S[i]) + ' · ' + observed(at));
    });
    if (dictors.size) out.push(t('gc.bubbleNote'));
    if (hasSb) out.push(t('gc.sbNote'));
    var cp = state.cp;
    if (cp && cp.path) {
      out.push('', t('capJumps') + ' (' + t(state.stOnly ? 'capDock' : 'capFast') + ') · ' + shipName() + ' · JDC ' + state.jdc + ' · ' + t('ly', lyTxt(range())) + ': ' + t('capN', cp.path.length - 1));
      var cf = capFatigue(cp);
      if (cp.gate) out.push(t('capGateN', cp.gate.gates) + ': ' + cp.gate.path.map(function (i) { return nm(S[i]); }).join(' → '));
      for (var n = 1; n < cp.path.length; n++) {
        var p = S[cp.path[n]], q = S[cp.path[n - 1]];
        out.push(n + '. ' + nm(p) + ' · ' + t('ly', fmt(ly(p, q), 2)) + ' · ' + p.ds.toFixed(1) + ' · ' + dockText(p) + ' · ' + hopWait(cf.steps[n - 1]));
      }
      if (cf) out.push(t('fat.row') + ': ' + fatTotal(cf));   // none when the way ends at the last gate
    }
    var url = shareUrl('route');
    if (url) out.push('', url);
    return out.join('\n');
  }
  function avoidLinkHtml() {
    var al = Array.from(state.avoidLink).map(function (id) { return byId[id]; }).filter(function (i) { return i != null; });
    if (!al.length && !areaLink.length) return '';
    return '<div class="avoid-head">' + esc(t('avoidLink')) + ' <span>' + (al.length + areaLink.length) + '</span></div><div class="avoid-list">' + al.map(function (i) {
      return '<span class="avoid-chip avoid-tmp">' + link(i) + '<button type="button" class="bm-x" data-avoid-del="' + i + '" aria-label="' + esc(t('unavoid')) + '">×</button></span>';
    }).join('') + areaLink.map(function (k) {
      return '<span class="avoid-chip avoid-tmp">' + esc(areaName(k)) + '<button type="button" class="bm-x" data-link-area="' + esc(k) + '" aria-label="' + esc(t('unavoid')) + '">×</button></span>';
    }).join('') + '</div><button type="button" class="link" id="avoidKeep">' + esc(t('avoidKeep')) + '</button>';
  }
  function routeCopy() {
    if (!bothEnds()) return;
    var text = routeText(), btn = $('routeCopy');
    var done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = t('routeCopy'); }, 1500); };
    var fallback = function () { window.prompt(t('routeCopy'), text); };
    try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
  }

  // keyboard and mouse list, opened with ?
  function keysHelp(show) {
    var box = $('keysPop');
    if (show == null) show = !box || box.hidden;
    if (!show) { if (box) box.hidden = true; return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'keysPop'; box.className = 'keys-pop'; box.setAttribute('role', 'dialog');
      document.body.appendChild(box);
      box.addEventListener('click', function (e) { if (e.target.closest('[data-keys-close]')) keysHelp(false); });
    }
    var rows = [['/', 'keys.search'], ['↑ ↓ Enter', 'keys.pick'], ['Esc', 'keys.esc'], ['Ctrl+Z', 'keys.undo'],
      [t('keys.kWheel'), 'keys.wheel'], [t('keys.kDrag'), 'keys.drag'], [t('keys.kRight'), 'keys.right'], ['?', 'keys.help']];
    box.setAttribute('aria-label', t('keys.title'));
    box.innerHTML = '<div class="keys-head"><span>' + esc(t('keys.title')) + '</span><button type="button" class="win-x" data-keys-close aria-label="' + esc(t('close')) + '">' + CLOSE_ICON + '</button></div>' +
      '<dl>' + rows.map(function (r) { return '<dt><kbd>' + esc(r[0]) + '</kbd></dt><dd>' + esc(t(r[1])) + '</dd>'; }).join('') + '</dl>';
    box.hidden = false;
  }
  function typing(el) { return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); }

  // ---------- share links: #sys=<system id> opens a system, #route=<from id>-<to id> a route ----------
  // the page a link opens: this page on the web, the web page from the app or a claude.ai preview
  var OFFICIAL_SITE = 'https://catseye-eve.github.io/CatsEye/', DS_PAGE = 'https://catseye-eve.github.io/d/';
  function dsPage() { return pageBase().indexOf(OFFICIAL_SITE) === 0 ? DS_PAGE : ''; }
  // the pages of single tools beside map.html (run by app/dscan-page.js; the fight analysis is this page alone); '' without one
  var TOOL_PAGE = { ap: 'appraisal.html', gank: 'gank.html', wh: 'wormholes.html', pi: 'pi.html' };
  function toolPage(p) {
    var at = pageBase();
    return TOOL_PAGE[p] ? at.replace(/[^/]*$/, TOOL_PAGE[p]) : p === 'pvp' ? at + '?tool=pvp' : '';
  }
  // ?tool=pvp: only the fight analysis, in a window of its own. The sign-in page comes back without the parameter, so
  // the tab remembers it for that one return.
  var soloTool = (function () {
    var key = 'wcmap:soloTool', q = new URLSearchParams(location.search), v = q.get('tool') || '';
    try {
      if (q.has('state') && (q.has('code') || q.has('error'))) v = sessionStorage.getItem(key) || '';
      if (v === 'pvp') sessionStorage.setItem(key, v); else sessionStorage.removeItem(key);
    } catch (e) { /* storage off */ }
    return v === 'pvp' ? v : '';
  })();
  function leaveSolo() {
    soloTool = '';
    $('app').classList.remove('v-solo');
    $('soloBar').hidden = true;
    try { sessionStorage.removeItem('wcmap:soloTool'); } catch (e) { /* storage off */ }
    try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) { /* file */ }
    retitle();
  }
  function pageBase() { return !isDesktop && !onClaude && /^https?:$/.test(location.protocol) ? location.origin + location.pathname : webBase(); }
  function shareUrl(kind) {
    var base = pageBase();
    if (kind === 'sys') return state.sel >= 0 ? base + '#sys=' + S[state.sel].id : '';
    if (state.start < 0 || state.goal < 0 || state.fromThera || state.toThera) return '';
    // route options travel with it: jump ship, JDC, wormhole size or no wormholes, avoided systems
    var x = Array.from(state.avoid).concat(Array.from(state.avoidLink)).filter(function (id, n, a) { return byId[id] != null && a.indexOf(id) === n; });
    var areas = state.avoidArea.concat(areaLink);
    return base + '#route=' + S[state.start].id + '-' + S[state.goal].id + '&s=' + state.ship + '&j=' + state.jdc +
      '&w=' + (state.whRoute ? state.whSize : 'off') + (x.length ? '&x=' + x.join('.') : '') + (areas.length ? '&area=' + areas.join('.') : '') +
      (state.stops.length ? '&v=' + stopIds().join('.') : '');
  }
  function copyLink(btn, url) {
    if (!url) return;
    var label = t('linkCopy');
    var done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = label; }, 1500); };
    var fallback = function () { window.prompt(label, url); };
    try { navigator.clipboard.writeText(url).then(done, fallback); } catch (e) { fallback(); }
  }
  function applyShare(hash) {
    // Preserve bookmarks to the former wiki menu buttons as FAQ row links.
    var entry = /^#utab-field-([a-z0-9]+)$/.exec(hash);
    if (utilOn && entry) {   // an unknown one opens the whole list
      setView('util'); window.WCUtil.go('field', entry[1]); return true;
    }
    if (utilOn && /^#(util|ind)$/.test(hash)) { openTab(hash.slice(1)); return true; }
    if (chainOn && hash === '#chain') { setView('chain'); return true; }
    var market = !$('views').hidden;
    if (market && hash === '#mkt') { openTab('mkt'); return true; }
    // #mkt=<type id>: an item's market page, as pi.html links it
    var it = /^#mkt=(\d{1,9})$/.exec(hash);
    if (it && market) { setView('mkt', { page: 'i:' + it[1] }); return true; }
    var utility = /^#utab-(dscan|opi|ap|gank|haul|pi|pvp|act|field|abyss|wh|re|ore|lp|sale|priv|lic)(?:-(st|list|sites|fx|jump))?$/.exec(hash);
    if (utilOn && utility && (!utility[2] || utility[1] === 'wh')) {
      if (utility[1] !== 'ap') setView('util');   // the appraisal is a page of the market
      window.WCUtil.go(utility[1], utility[2]);
      return true;
    }
    // #tool-<card>: one tool of the map, as About and the guide link it
    var tool = /^#tool-(measure|jump|wh|live|follow|fw|agents|bm)$/.exec(hash);
    if (tool) {
      if (curView !== 'map') setView('map');
      if (phoneSheet()) setSheet(false);
      bringCard(tool[1]); return true;
    }
    // #ds=<token> a d-scan, #lc=<token> a local list, #ap=<token> an appraisal, #op=<token> an analysis (app/util.js)
    var lk = utilOn && /^#(ds|lc|ap|op)=/.test(String(hash || '')) ? window.WCUtil.findLink(hash) : null;
    if (lk) { if (lk.kind !== 'ap') setView('util'); window.WCUtil.openLink(lk.kind, lk.token); return true; }
    // #rp=<system>-<start>-<end> a fight report (app/pvpreport.js)
    if (/^#rp=/.test(String(hash || ''))) {
      var rp = window.WCPvpReport && window.WCPvpReport.readShare(hash);
      if (!utilOn || !$('pvpCard') || $('pvpCard').hidden || !window.WCPvpReport) return false;
      if (rp) repShared(rp); else { pvp.shared = 'bad'; setView('util'); window.WCUtil.go('pvp'); renderPvp(); }
      return true;
    }
    var parts = String(hash || '').split('&'), m = /^#(sys|route)=(\d+)(?:-(\d+))?$/.exec(parts[0]);
    var a = m ? byId[+m[2]] : null, b = m && m[3] ? byId[+m[3]] : null;
    if (a == null || (m[1] === 'route' && b == null)) return false;
    if (curView !== 'map') setView('map');
    if (m[1] === 'sys') { centerOn(a, 6); select(a); setSheet(false, true); return true; }
    var o = {};
    parts.slice(1).forEach(function (p) { var kv = p.split('='); if (kv.length === 2) o[kv[0]] = kv[1]; });
    if (o.s && SHIPS.some(function (x) { return x.id === o.s; })) { state.ship = o.s; save('ship', state.ship); $('ship').value = state.ship; stDefault(); }
    if (/^[0-5]$/.test(o.j || '')) { state.jdc = +o.j; save('jdc', state.jdc); $('jdc').value = String(state.jdc); }
    if (o.w === 'off' || /^[0-4]$/.test(o.w || '')) {
      state.whRoute = o.w !== 'off'; save('whRoute', state.whRoute); $('routeWh').checked = state.whRoute;
      if (state.whRoute) { state.whSize = +o.w; save('whSize', state.whSize); $('routeSize').value = String(state.whSize); buildWhAdj(); renderWh(); }
    }
    areaLink = Array.from(new Set((o.area || '').split('.'))).filter(function (k) { return areaTest(k); });
    areaRebuild();
    state.avoidLink = new Set((o.x || '').split('.').map(Number).filter(function (id) { return byId[id] != null && !state.avoid.has(id); }));
    state.start = a; state.goal = b; state.fromThera = false; state.toThera = false; state.hole = { start: 0, goal: 0 }; state.capVia = []; state.capLaunch = 0; state.altOpen = -1;
    state.stops = (o.v || '').split('.').map(function (id) { return byId[+id]; }).filter(function (i) { return i != null && i !== a && i !== b; }).slice(0, MAX_STOPS);
    stopNote = ''; save('stops', stopIds());
    saveEnds(); saveVia();
    recompute();
    if (phoneSheet() && load('sheetFold', null) !== true) setSheet(false);   // the numbers of the route lie in the sheet
    fitRoute();
    if (o.t === 'jump') bringCard('jump'); else openCard('measure');   // t: the capital page of the site asks for the jumps
    return true;
  }
  function clearHash() {   // the link has done its job; a reload should not jump back
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { /* sandboxed frame */ }
  }

  // Systems that can take midpoint n's place: in range of both neighbours, so the jump count stays the same.
  function capAlts(cp, n) {
    var r = range(), p = cp.path[n - 1], nx = cp.path[n + 1], cur = cp.path[n];
    return within(p, r).filter(function (x) {
      return x !== cur && x !== nx && !avoided(S[x].id) && (!state.stOnly || canDock(S[x]) || !canDock(S[cur])) && !(state.noLancer && lzHot(S[x])) && ly(S[x], S[nx]) <= r + 1e-9;
    }).map(function (x) { return { i: x, legs: [ly(S[p], S[x]), ly(S[x], S[nx])] }; })
      .sort(function (u, v) { return canDock(S[v.i]) - canDock(S[u.i]) || (u.legs[0] + u.legs[1]) - (v.legs[0] + v.legs[1]); })
      .slice(0, 8);
  }
  function capPin(n, x) {
    var cp = state.cp, via = [];
    if (!cp || !cp.path) return;
    for (var k = 1; k < cp.path.length - 1; k++) {
      if (k === n) via.push(S[x].id);
      else if (cp.pinned[k]) via.push(S[cp.path[k]].id);
    }
    state.capVia = via; state.altOpen = -1; saveVia(); recompute();
  }
  function capUnpin(i) {
    if (hasStop(i)) { state.stops = state.stops.filter(function (x) { return x !== i; }); stopNote = ''; save('stops', stopIds()); }
    state.capVia = state.capVia.filter(function (id) { return id !== S[i].id; });
    state.altOpen = -1; saveVia(); recompute();
  }
  function saveVia() {
    save('capVia', { a: state.start >= 0 ? S[state.start].id : 0, b: state.goal >= 0 ? S[state.goal].id : 0, via: state.capVia, launch: state.capLaunch });
  }

  // ---------- stops: start -> stops in list order -> goal, for the gate and the jump route ----------
  var MAX_STOPS = 20, HK_MAX = 12, stopNote = '';
  function stopList(a, b) {   // without the ends and without the same system twice in a row
    var out = [];
    state.stops.forEach(function (i) { if (i !== a && i !== b && out[out.length - 1] !== i) out.push(i); });
    return out;
  }
  function stopIds() { return state.stops.map(function (i) { return S[i].id; }); }
  function stopsChanged() {
    state.capVia = []; state.capLaunch = 0; state.altOpen = -1;
    save('stops', stopIds()); saveVia(); recompute();
  }
  function hasStop(i) { return state.stops.indexOf(i) >= 0; }
  function canStop(i) { return i >= 0 && i < S.length && i !== state.start && i !== state.goal && (hasStop(i) || state.stops.length < MAX_STOPS); }
  function toggleStop(i) {
    if (!canStop(i)) return;
    if (hasStop(i)) state.stops = state.stops.filter(function (x) { return x !== i; }); else state.stops.push(i);
    stopNote = ''; stopsChanged();
  }
  // A local alternative only. Do not put imported paths in state.routes: intel,
  // alerts, sharing and ESI waypoint actions read the normal routes.
  var nxDraft = null, nxActive = [], nxTicket = 0, nxTimer = 0, nxError = false;
  function nxRender() {
    var nx = window.WCNexum, now = Date.now(), size = state.whSize;
    var preview = $('nxPreview'), output = $('nxRoute'), next = Infinity;
    clearTimeout(nxTimer);
    $('nxError').hidden = !nxError;
    $('nxCancel').hidden = $('nxApply').hidden = !nxDraft;
    $('nxClear').hidden = !nxActive.length && !nxDraft;
    preview.textContent = ''; output.textContent = '';
    function line(parent, str) {
      var el = document.createElement('div');
      el.textContent = str;
      parent.appendChild(el);
      return el;
    }
    function describe(l) {
      var why = nx.reason(l, size, now);
      if (!l.reason && l.until > now) next = Math.min(next, l.until);
      return (l.left || '?') + ' ↔ ' + (l.right || '?') + ' · ' +
        (why ? t('nx.' + why) : holeSize(l.z) + ' · ' + new Date(l.until).toISOString().slice(5, 16).replace('T', ' ') + ' UTC');
    }
    if (nxDraft) {
      line(preview, new Date(nxDraft.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC · ' +
        t('nx.count', nxDraft.links.filter(function (l) { return !nx.reason(l, size, now); }).length, nxDraft.links.length));
      line(preview, t('nx.chainHint')).className = 'note';
      nxDraft.links.forEach(function (l) {
        var label = document.createElement('label'), input = document.createElement('input');
        input.type = 'checkbox'; input.disabled = !!nx.reason(l, size, now);
        if (input.disabled) l.checked = false;
        input.checked = !!l.checked;
        input.onchange = function () { l.checked = input.checked; nxButtons(); };
        label.append(input, ' ' + describe(l));
        preview.appendChild(label);
      });
      nxButtons();
    }
    if (nxActive.length) {
      line(output, t('nx.active'));
      var names = new Map();
      nxActive.forEach(function (l) {
        names.set(l.a, l.left); names.set(l.b, l.right);
        var row = line(output, describe(l)), button = document.createElement('button');
        button.type = 'button'; button.className = 'link'; button.textContent = t('nx.remove');
        button.setAttribute('aria-label', t('nx.remove') + ' ' + l.left + ' ↔ ' + l.right);
        button.onclick = function () {
          nxActive = nxActive.filter(function (link) { return link !== l; });
          nxRender();
        };
        row.append(' ', button);
      });
      if (!state.whRoute) line(output, t('nx.enable'));
      else if (state.start < 0 || state.goal < 0 || state.fromThera || state.toThera) line(output, t('pickBoth'));
      else {
        var wa = nx.candidate(whAdj, nxActive, size, now, byId, window.WCChain);
        [false, true].forEach(function (safe) {
          var r = stopRoute(state.start, state.goal, safe, true, avoidAll(), wa);
          if (!r || !r.legs.some(function (l) { return l.t && l.t.nexum; })) {
            line(output, t(safe ? 'sum.safe' : 'sum.short', '—') + ' · ' + t('nx.unused'));
            return;
          }
          var path = [nm(S[state.start])];
          r.legs.forEach(function (l) {
            if (l.t && l.t.nexum) {
              var mid = l.t.via.map(function (id) { return names.get(id); });
              if (byId[l.t.a] !== l.a) mid.reverse();
              path.push('[Nexum' + (mid.length ? ' · ' + mid.join(' → ') : '') + ']', nm(S[l.b]));
            } else if (l.hub) path.push(legText(l));
            else path.push(nm(S[l.b]));
          });
          line(output, t(safe ? 'sum.safe' : 'sum.short', t('jumps', r.jumps)) + ' · ' + path.join(' → '));
        });
      }
    }
    if (next < Infinity) nxTimer = setTimeout(nxRender, next - now + 1);
  }
  function nxButtons() {
    $('nxApply').disabled = !nxDraft.links.some(function (l) { return l.checked; });
  }
  function nxBind() {
    var file = $('nxFile');
    $('nxPick').onclick = function () { file.click(); };
    $('nxBox').addEventListener('toggle', function () {
      if (!$('nxBox').open || !file.disabled) return;
      (window.WC_WH ? Promise.resolve() : loadScript('data/wh.js')).then(function () {
        $('nxPick').disabled = file.disabled = false; nxError = false; nxRender();
      }).catch(function () { nxError = true; nxRender(); });
    });
    file.onchange = async function () {
      var f = file.files[0];
      file.value = '';
      if (!f) return;
      var ticket = ++nxTicket;
      nxDraft = null; nxError = false; nxRender();
      try {
        if (!/\.json$/i.test(f.name) || !f.size || f.size > window.WCNexum.LIMIT) throw new Error();
        var text = new TextDecoder('utf-8', {fatal:true}).decode(await f.arrayBuffer());
        if (ticket !== nxTicket) return;
        nxDraft = window.WCNexum.parse(text, S, window.WC_WH, window.WCChain, Date.now());
      } catch (err) { if (ticket !== nxTicket) return; nxError = true; }
      nxRender();
    };
    $('nxApply').onclick = function () {
      if (!nxDraft) return;
      var selected = nxDraft.links.filter(function (l) { return l.checked; });
      if (!selected.length || selected.some(function (l) { return window.WCNexum.reason(l, state.whSize, Date.now()); })) return nxRender();
      nxActive = selected; nxDraft = null; nxRender();
    };
    $('nxCancel').onclick = function () { nxTicket++; nxDraft = null; nxError = false; nxRender(); };
    $('nxClear').onclick = function () { nxActive = []; $('nxCancel').onclick(); };
    document.addEventListener('visibilitychange', function () { if (!document.hidden) nxRender(); });
    window.addEventListener('pageshow', nxRender);
  }
  function stopRoute(a, b, safe, useWh, av, wa) {
    if (a < 0 || b < 0) return null;
    var pts = [a].concat(stopList(a, b), [b]);
    if (pts.length === 2) return findRoute(a, b, safe, useWh, av, wa);
    var out = { path: [a], legs: [], jumps: 0, whJumps: 0, risky: 0, at: [0], stops: [] };
    for (var k = 1; k < pts.length; k++) {
      var r = findRoute(pts[k - 1], pts[k], safe, useWh, av, wa);
      if (!r) return null;
      out.path = out.path.concat(r.path.slice(1)); out.legs = out.legs.concat(r.legs);
      out.at = out.at.concat(r.at.slice(1).map(function (n) { return n + out.jumps; }));
      out.jumps += r.jumps; out.whJumps += r.whJumps; out.risky += r.risky;
      if (k < pts.length - 1) out.stops.push(out.path.length - 1);
    }
    out.key = out.path.join(',');
    return out;
  }
  // jumps from src to every node as findRoute counts them; avoided and closed systems end a path, never carry one
  function jumpDists(src, useWh, av) {
    var d = new Int32Array(THERA + 3).fill(-1), q = [[0, src]], into = [], j;
    function go(v, n) { if (d[v] < 0 || n < d[v]) { d[v] = n; heapPush(q, [n, v]); } }
    d[src] = 0;
    while (q.length) {
      var top = heapPop(q), u = top[1];
      if (top[0] > d[u] || (u !== src && u < S.length && (S[u].noRoute || av.has(S[u].id)))) continue;
      var nb = u < S.length ? adj[u] : [], wa = useWh && whAdj[u] || [], en = endAdj[u] || [];
      for (j = 0; j < nb.length; j++) go(nb[j], d[u] + 1);
      for (j = 0; j < wa.length; j++) if (useWh !== 'thera' || wa[j].hub === 'thera') go(wa[j].to, d[u] + (wa[j].c || 1));
      for (j = 0; j < en.length; j++) if (en[j].t.dir < 0) into.push([en[j].to, d[u] + en[j].c]); else if (u === src) go(en[j].to, d[u] + en[j].c);
    }
    into.forEach(function (x) { if (d[x[0]] < 0 || x[1] < d[x[0]]) d[x[0]] = x[1]; });   // into a goal in wormhole space, never through it
    return d;
  }
  // D: (n + 2) x (n + 2) jumps, rows 0..n-1 the stops, n the start, n + 1 the goal. Returns the stop order.
  function heldKarp(D, n) {
    var F = 1 << n, dp = new Float64Array(F * n).fill(Infinity), par = new Int8Array(F * n).fill(-1), j, k, m;
    for (j = 0; j < n; j++) dp[(1 << j) * n + j] = D[n][j];
    for (m = 1; m < F; m++) for (j = 0; j < n; j++) {
      var c = dp[m * n + j];
      if (!(m & (1 << j)) || c === Infinity) continue;
      for (k = 0; k < n; k++) {
        if (m & (1 << k)) continue;
        var mk = (m | (1 << k)) * n + k, v = c + D[j][k];
        if (v < dp[mk]) { dp[mk] = v; par[mk] = j; }
      }
    }
    var last = -1, best = Infinity, order = [];
    for (j = 0; j < n; j++) { var e = dp[(F - 1) * n + j] + D[j][n + 1]; if (e < best) { best = e; last = j; } }
    for (m = F - 1; last >= 0;) { order.push(last); var p = par[m * n + last]; m &= ~(1 << last); last = p; }
    return order.length === n ? order.reverse() : null;
  }
  function nearTwoOpt(D, n) {   // nearest neighbour from the start, then 2-opt with both ends fixed
    var left = [], seq = [n], at = n, k, pass;
    for (k = 0; k < n; k++) left.push(k);
    while (left.length) {
      var bi = 0;
      for (k = 1; k < left.length; k++) if (D[at][left[k]] < D[at][left[bi]]) bi = k;
      at = left.splice(bi, 1)[0]; seq.push(at);
    }
    seq.push(n + 1);
    for (pass = 0, k = 1; k && pass < 50; pass++) {
      k = 0;
      for (var i = 1; i < seq.length - 2; i++) for (var j = i + 1; j < seq.length - 1; j++) {
        if (D[seq[i - 1]][seq[j]] + D[seq[i]][seq[j + 1]] < D[seq[i - 1]][seq[i]] + D[seq[j]][seq[j + 1]]) {
          seq = seq.slice(0, i).concat(seq.slice(i, j + 1).reverse(), seq.slice(j + 1)); k = 1;
        }
      }
    }
    return seq.slice(1, -1);
  }
  // Best order: the stop order with the fewest gate jumps, start and goal fixed
  function stopOrder() {
    var a = endNode('start'), b = endNode('goal'), st = stopList(a, b), n = st.length;
    if (a < 0 || b < 0 || n < 2) return;
    var useWh = (state.toThera || state.fromThera) && !state.whRoute ? 'thera' : state.whRoute, av = avoidAll(), pts = st.concat([a, b]);
    var D = pts.map(function (p) { var d = jumpDists(p, useWh, av); return pts.map(function (x) { return d[x] < 0 ? Infinity : d[x]; }); });
    var cost = function (o) { var c = D[n][o[0]] + D[o[n - 1]][n + 1]; for (var k = 1; k < n; k++) c += D[o[k - 1]][o[k]]; return c; };
    var best = (n <= HK_MAX ? heldKarp(D, n) : nearTwoOpt(D, n)), before = cost(st.map(function (x, k) { return k; })), after = best ? cost(best) : Infinity;
    if (!(after < before)) { stopNote = after === Infinity ? t('stopFar') : t('stopSame', after); renderMeasure(state.cp); return; }
    state.stops = best.map(function (k) { return st[k]; });
    stopNote = before === Infinity ? t('stopDone', after) : t('stopBest', before, after);
    stopsChanged();
  }
  function moveStop(k) {   // one place up
    if (k < 1 || k >= state.stops.length) return;
    var s = state.stops; s.splice(k - 1, 0, s.splice(k, 1)[0]);
    stopNote = ''; stopsChanged();
  }
  function renderStops() {
    var st = state.stops, ok = bothEnds();
    $('stopList').innerHTML = st.map(function (i, k) {
      return '<li class="stop"><span class="stop-n">' + (k + 1) + '</span>' + link(i) + ' ' + secBadge(S[i].ds) + '<span class="stop-btns">' +
        (k ? '<button type="button" class="bm-x" data-stop-up="' + k + '" title="' + esc(t('stopUp')) + '" aria-label="' + esc(t('stopUp')) + '">↑</button>' : '') +
        '<button type="button" class="bm-x" data-stop-del="' + i + '" aria-label="' + esc(t('stopDel')) + '">×</button></span></li>';
    }).join('');
    $('stopList').hidden = !st.length;
    $('stopActs').innerHTML = !st.length ? '' : (st.length > 1 ? '<button type="button" data-stop-opt title="' + esc(t('stopOptTip')) + '"' + (ok ? '' : ' disabled') + '>' + esc(t('stopOpt')) + '</button>' : '') +
      '<button type="button" data-stop-clear>' + esc(t('stopClear')) + '</button>' + (stopNote ? '<span class="note">' + esc(stopNote) + '</span>' : '');
    $('stopActs').hidden = !st.length;
    $('stopIn').disabled = st.length >= MAX_STOPS;
  }

  // ---------- bookmarks + avoided systems (one record, synced through the host's db when present) ----------
  var bm = { items: {}, mode: 'local', ref: null, writing: false, again: false, early: false, err: '' };
  function bmDefaults() { var o = {}; (L.bm || []).forEach(function (b, n) { o[b[0]] = { c: b[1], n: '', t: n, d: 1 }; }); return o; }
  function bmOf(i) { return i >= 0 && i < S.length ? bm.items[S[i].id] : null; }
  function bmNote(it, s) { return it.n || (it.d && TX.bmNotes[s.en] ? tr(TX.bmNotes[s.en]) : nm(regions[s.r])); }
  // stored rows as the page may draw them: a system or station id and a colour, whatever the record says
  function bmItems(items) {
    var o = {};
    Object.keys(items && typeof items === 'object' ? items : {}).forEach(function (id) {
      var x = items[id];
      if (!/^\d{1,13}$/.test(id) || !x || typeof x !== 'object') return;
      o[id] = Object.assign({}, x, { c: /^#[0-9a-f]{3,8}$/i.test(x.c) ? x.c : '#8f8c86', n: String(x.n || '') });
    });
    return o;
  }
  function bmAvoid(saved) {
    state.avoid = new Set((Array.isArray(saved.avoid) ? saved.avoid : []).filter(function (id) { return id > 0; }));
    state.avoidArea = (Array.isArray(saved.area) ? saved.area : []).filter(function (k) { return typeof k === 'string'; });
  }
  function bmInit() {
    var saved = load('bm', null);
    bm.items = saved && saved.items ? bmItems(saved.items) : bmDefaults();
    bmAvoid(saved || {});
    areaRebuild();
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
            if (d && d.items) bm.items = bmItems(d.items);
            if (d && Array.isArray(d.avoid)) state.avoid = new Set(d.avoid);
            if (d && Array.isArray(d.area)) { state.avoidArea = d.area.slice(); areaRebuild(); }
          }
          bm.mode = 'sync'; renderBm(); renderInfo(); renderLegend(); recompute();
        }, function () { clearTimeout(timer); bm.ref = null; bm.mode = 'local'; renderBm(); });
      });
    }).catch(function () { bm.mode = 'local'; renderBm(); });
  }
  // a backup was merged into the saved bookmarks: show them now, so the next edit does not write the old set back
  function bmRestored() {
    var saved = load('bm', null);
    if (!saved || !saved.items) return;
    bm.items = bmItems(saved.items);
    bmAvoid(saved);
    areaRebuild(); bmChanged(); recompute();
  }
  function bmWrite() {
    if (!bm.ref) return;
    if (bm.writing) { bm.again = true; return; }
    bm.writing = true; bm.again = false;
    bm.ref.set({ v: 2, items: bm.items, avoid: Array.from(state.avoid), area: state.avoidArea.slice() }).then(function () {
      bm.writing = false; bm.err = ''; if (bm.again) bmWrite(); renderBm();
    }, function (e) { bm.writing = false; bm.err = (e && e.code) || 'error'; renderBm(); });
  }
  function bmChanged() {
    save('bm', { items: bm.items, avoid: Array.from(state.avoid), area: state.avoidArea.slice() });
    if (bm.mode === 'connecting' || bm.mode === 'slow') bm.early = true;
    bmWrite();
    renderBm(); renderInfo(); renderLegend(); draw();
    if (alertOn) { gcRun(); alertCheck(); }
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
      .filter(function (x) { return x.i != null && !x.it.y; }).sort(function (a, b) { return (a.it.t || 0) - (b.it.t || 0); });
  }
  // station bookmarks (4.3.3) share the record: key = station id, y = its system id. Older versions skip them
  // (no system has that id) and write them back untouched, so the record works across versions and devices.
  function bmStations() {
    return Object.keys(bm.items).filter(function (id) { return bm.items[id].y && byId[bm.items[id].y] != null; })
      .map(function (id) { return { id: id, it: bm.items[id], i: byId[bm.items[id].y] }; }).sort(function (a, b) { return (a.it.t || 0) - (b.it.t || 0); });
  }
  function bmStToggle(stId, sysId) {
    if (bm.items[stId]) delete bm.items[stId];
    else { var sys = bm.items[sysId]; bm.items[stId] = { c: sys && !sys.y ? sys.c : BM_STATION, n: '', t: Date.now(), d: 0, y: +sysId }; }
    bmChanged();
  }
  function bmStColor(stId) {
    var it = bm.items[stId]; if (!it) return;
    it.c = BM_PALETTE[(BM_PALETTE.indexOf(it.c) + 1) % BM_PALETTE.length]; bmChanged();
  }
  function bmStMemo(stId, text) {
    var it = bm.items[stId]; if (!it) return;
    text = String(text).trim().slice(0, 60);
    if (it.n !== text) { it.n = text; bmChanged(); }
  }
  function bmStName(x) {
    stIndex();
    var hit = stById && stById[x.id];
    return hit ? stationName(S[x.i], hit[1]) : t('bm.stOf', nm(S[x.i]));
  }
  // own list plus the systems a shared route link avoids (those last for that route only)
  function avoided(id) { return state.avoid.has(id) || state.avoidLink.has(id) || areaIds.has(id); }
  var avoidArm = 0;   // until this time the clear-all button asks for a second click
  // memo key of everything avoided: systems, link systems, areas
  function avoidKey() { return Array.from(state.avoid).join('.') + '|' + Array.from(state.avoidLink).join('.') + '|' + state.avoidArea.join('.') + '|' + areaGen; }
  var avoidMemo = { key: null, set: null };
  function avoidAll() {
    if (!state.avoidLink.size && !areaIds.size) return state.avoid;
    var key = avoidKey();
    if (avoidMemo.key === key) return avoidMemo.set;
    var all = new Set(state.avoid);
    state.avoidLink.forEach(function (id) { all.add(id); });
    areaIds.forEach(function (id) { all.add(id); });
    avoidMemo = { key: key, set: all };
    return all;
  }
  // ---------- avoided areas: 'r<region id>', 'c<constellation id>', 'low' (0.1-0.4), 'null' (0.0 and below, not Pochven),
  // 'ins' (lowsec at the top corruption stage of a running pirate insurgency, where bubbles and bombs work: owner, 4.7.2) ----------
  var areaLink = [];   // areas from the route link stay out of saved bookmarks
  var areaIds = new Set(), areaGen = 0;   // areaGen moves when the systems behind the areas change (the insurgency list does)
  function insBubble(s) { return !!(s.ins && s.ins.cs >= 5 && s.ds > 0 && s.ds < 0.5); }
  function areaTest(key) {
    if (typeof key !== 'string') return null;
    if (key === 'low') return function (s) { return s.ds > 0 && s.ds < 0.5; };
    if (key === 'ins') return insBubble;
    if (key === 'null') return function (s) { return s.ds <= 0 && !s.poch; };
    if (!/^[rc][1-9]\d*$/.test(key)) return null;
    var id = +key.slice(1), list = key[0] === 'r' ? regions : cons, k = -1;
    for (var n = 0; n < list.length; n++) if (list[n].id === id) k = n;
    if (k < 0) return null;
    return key[0] === 'r' ? function (s) { return s.r === k; } : function (s) { return s.c === k; };
  }
  function areaName(key) {
    if (key === 'low' || key === 'null' || key === 'ins') return t('area.' + key);
    var id = +key.slice(1), list = key[0] === 'r' ? regions : cons;
    for (var n = 0; n < list.length; n++) if (list[n].id === id) return nm(list[n]);
    return key;
  }
  function areaRebuild() {
    state.avoidArea = state.avoidArea.filter(function (k, n, a) { return a.indexOf(k) === n && !!areaTest(k); });
    areaLink = areaLink.filter(function (k) { return state.avoidArea.indexOf(k) < 0; });
    var tests = state.avoidArea.concat(areaLink).map(areaTest), next = new Set();
    if (tests.length) S.forEach(function (s) { if (tests.some(function (f) { return f(s); })) next.add(s.id); });
    if (next.size !== areaIds.size || Array.from(next).some(function (id) { return !areaIds.has(id); })) areaGen++;
    areaIds = next;
  }
  function toggleArea(key) {
    var n = state.avoidArea.indexOf(key);
    if (n >= 0) state.avoidArea.splice(n, 1); else state.avoidArea.push(key);
    areaRebuild(); bmChanged(); recompute();
  }
  function areaKeys(i) { return { r: 'r' + regions[S[i].r].id, c: 'c' + cons[S[i].c].id }; }
  function toggleAvoid(i) {
    var id = S[i].id;
    if (state.avoidLink.has(id)) { state.avoidLink.delete(id); recompute(); return; }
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
    if (fpsLimit) dpr = Math.min(dpr, fpsLimit === 15 ? 1 : 1.5);
    var fresh = !W;
    W = rect.width; H = rect.height;
    var width = Math.round(W * dpr), height = Math.round(H * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (fresh || stillPlaced()) place(); else draw();
  }
  // The header and the panels settle in the first moments. Until the map is moved or anything is pressed it follows
  // them, so it opens where it was left; before, a phone's map came back a little lower on every visit.
  var placedAt = null;
  function place() {
    if (W && camBack()) draw(); else fit();
    placedAt = W ? [view.k, view.ox, view.oy] : null;
  }
  function stillPlaced() { return !!placedAt && placedAt[0] === view.k && placedAt[1] === view.ox && placedAt[2] === view.oy; }
  ['pointerdown', 'keydown', 'wheel'].forEach(function (ev) { window.addEventListener(ev, function () { placedAt = null; }, { passive: true, capture: true }); });
  // the map opens where it was left: the middle of the screen in map units and the zoom (wcmap:cam), saved shortly
  // after the view stops moving and when the page goes away. A share link opened afterwards still moves it.
  var camAt = null, camT = 0;
  function camBack() {
    var c = load('cam', null);
    if (!Array.isArray(c) || c.length !== 3 || !c.every(function (v) { return typeof v === 'number' && isFinite(v); }) || c[2] < 0.3 || c[2] > 60) return false;
    view.k = c[2]; view.ox = W / 2 - c[0] * c[2]; view.oy = H / 2 - c[1] * c[2];
    camAt = c;
    return true;
  }
  function camSave() {
    clearTimeout(camT); camT = 0;
    if (!W || !H) return;
    var c = [Math.round((W / 2 - view.ox) / view.k * 100) / 100, Math.round((H / 2 - view.oy) / view.k * 100) / 100, Math.round(view.k * 1e4) / 1e4];
    if (camAt && camAt[0] === c[0] && camAt[1] === c[1] && camAt[2] === c[2]) return;
    camAt = c; save('cam', c);
  }
  // The map as it is left, for the next start (app/theme.js shows it until the real one is drawn): systems and gates in
  // their colours only. Nothing of a login, a chain, a route or intel goes into it.
  var snapAt = -1;
  function snapSave() {
    if (curView !== 'map' || soloTool || !ctx || !W || !H || !P || snapAt === lastPaint) return;
    snapAt = lastPaint;
    var q = Math.min(1.5, dpr, 1500 / W), box = document.createElement('canvas'), c = box.getContext('2d'), r = canvas.getBoundingClientRect();
    if (!c) return;
    box.width = Math.round(W * q); box.height = Math.round(H * q);
    c.fillStyle = getComputedStyle($('stage')).getPropertyValue('--map').trim() || P.bg;
    c.fillRect(0, 0, box.width, box.height);
    c.setTransform(q, 0, 0, q, 0, 0);
    var k = view.k, frame = viewport.project(view, W, H), rad = Math.max(1.3, Math.min(5, k * 1.05));
    c.lineWidth = k > 6 ? 1.1 : k > 2 ? 0.8 : 0.5;
    c.strokeStyle = 'rgba(' + P.gate + ', ' + (k > 6 ? P.gateA[0] : P.gateA[1]) + ')';
    frame.strokeGates(c);
    frame.visible.forEach(function (s) { c.fillStyle = nodeColor(s); c.beginPath(); c.arc(sx(s), sy(s), rad, 0, Math.PI * 2); c.fill(); });
    var d = box.toDataURL('image/webp', 0.6);
    if (d.indexOf('data:image/webp') !== 0) d = box.toDataURL('image/jpeg', 0.6);   // Safari
    if (d.length > 400000) return;
    save('snap', { vw: innerWidth, vh: innerHeight, r: [r.left, r.top + (phoneSheet() ? window.scrollY : 0), W, H], t: window.WCTheme.get().t, d: d });
  }
  function camSoon() { if (!camT && W) camT = setTimeout(camSave, 1500); }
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
  // Jita in the middle at a zoom that shows the trade lanes around it (button under the zoom, map menu)
  function jitaIdx() { for (var n = 0; n < S.length; n++) if (S[n].id === JITA) return n; return -1; }
  function centerJita() { var j = jitaIdx(); if (j < 0) return; view.k = 6; centerOn(j, 6); }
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
  // FW system class by stargates: 1 frontline (an enemy-held system one jump away),
  // 2 command operations (one jump from a friendly frontline), 3 rearguard
  function fwClasses() {
    S.forEach(function (s) { s.fwc = 0; });
    S.forEach(function (s) {
      var foe = s.fwx && FW_FOE[s.fwx[0]];
      if (foe && adj[s.i].some(function (n) { return S[n].fwx && S[n].fwx[0] === foe; })) s.fwc = 1;
    });
    S.forEach(function (s) {
      if (s.fwx && !s.fwc) s.fwc = adj[s.i].some(function (n) { return S[n].fwc === 1 && S[n].fwx[0] === s.fwx[0]; }) ? 2 : 3;
    });
  }
  function sx(s) { return s.x * view.k + view.ox; }
  function sy(s) { return s.y * view.k + view.oy; }

  // ---------- ET activity (a lazy 28-day report shared by desktop and web) ----------
  var et = window.WCEtHours, etMap = null, etPending = null;
  var etSource = et.create(function (signal) {
    return window.WCNet.report('et-hours', siteData('et-hours'), function (d) {
      return et.valid(d, Date.now());
    }, signal);
  });
  var ET_COLORS = ['#b7c9d3', '#f0cc89', '#ff8842', '#e53b2d', '#aa0929'];
  function etColor(q) {
    var x = q * (ET_COLORS.length - 1), i = Math.min(ET_COLORS.length - 2, Math.floor(x));
    return lerpColor(ET_COLORS[i], ET_COLORS[i + 1], x - i);
  }
  function etTime(h) { return hhmm(h * 60) + '–' + hhmm((h + 1) * 60) + ' ET'; }
  function etValue(s) { var m = etMap && etMap.values[s.id]; return m ? m.score : null; }
  function etProject() { etMap = et.project(etSource.data(), S, state.et, Date.now()); }
  function etRedraw() {
    if (state.mode !== 'et') return;
    etProject(); renderLegend(); renderInfo(); draw();
  }
  function etRefresh() {
    if (state.mode !== 'et' || document.hidden || curView !== 'map' || etPending) return;
    if (etMap && !et.usable(etSource.data(), state.et, Date.now())) etRedraw();
    etPending = etSource.refresh(Date.now());
    if (etPending) etPending.then(function () { etPending = null; etRedraw(); });
  }
  function etChoose(h) {
    if (state.mode !== 'et' || !Number.isInteger(h) || h < 0 || h >= 24) return;
    state.et = h; save('et', h); $('etSel').value = String(h);
    etRedraw(); etRefresh();
  }
  function etInit() {
    var sel = $('etSel');
    for (var h = 0; h < 24; h++) sel.add(new Option(etTime(h), String(h)));
    sel.value = String(state.et);
    sel.addEventListener('change', function () { etChoose(+this.value); });
    $('info').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-et-hour]');
      if (btn) {
        etChoose(+btn.dataset.etHour);
        var next = $('info').querySelector('[data-et-hour][aria-pressed="true"]');
        if (next) next.focus({ preventScroll: true });
      }
    });
    document.addEventListener('visibilitychange', etRefresh);
    window.addEventListener('online', etRefresh);
    setInterval(etRefresh, 60000);
  }
  function etStatus() {
    var d = etSource.data();
    if (!etMap) return t(d ? 'et.empty' : etSource.failed() ? 'et.error' : 'et.loading');
    var day = new Date(d.latest[state.et] * 3600000).toISOString().slice(0, 10);
    return (etSource.failed() ? t('et.kept') + ' · ' : '') +
      t('et.samples', d.n[state.et], d.days, day) + (d.n[state.et] < 7 || d.kmDays < 7 ? ' · ' + t('et.low') : '');
  }
  function etScale() {
    return (etMap ? '<div class="ramp" style="background:linear-gradient(90deg,' + ET_COLORS.join(',') + ')"></div>' +
      '<div class="ramp-labels"><span>0 · ' + esc(t('act.quiet')) + '</span><span>' + esc(t('act.busy')) + ' · ' + etMap.max + '</span></div>' : '') +
      '<div class="ml-note">' + esc(etStatus()) + '</div>';
  }
  function etLegend() {
    if (!etMap) return etScale();
    var d = etSource.data(), w = et.weights;
    return etScale() + '<div class="note">' + esc(t('et.archives', d.kmDays, d.kmEnd)) + '</div>' +
      qTip(t('et.method', w.pvp, w.losses, w.npc, w.jumps, w.sov, w.crab)) +
      '<p class="note">' + esc(t('et.caution')) + '</p>';
  }
  function etInfo(s) {
    var d = etSource.data(), m = etMap && etMap.values[s.id], now = Date.now();
    if (!d || !d.s[s.id]) return '<p class="note">' + esc(d ? t('et.empty') : etStatus()) + '</p>';
    var peak = -1, best = 0, bars = '';
    for (var h = 0; h < 24; h++) {
      var v = et.usable(d, h, now) ? et.measure(d, s, h).score : null;
      if (v > best) { best = v; peak = h; }
      var caption = etTime(h) + ' · ' + (v == null ? t('et.empty') : v + '/100');
      bars += '<button type="button" data-et-hour="' + h + '" aria-pressed="' + (state.et === h) +
        '" title="' + esc(caption) + '" aria-label="' + esc(caption) + '"><i style="height:' +
        (v == null ? 0 : 5 + 0.95 * v) + '%;background:' + etColor((v || 0) / 100) + '"></i></button>';
    }
    function rate(v) { return v > 0 && v < 0.1 ? '<0.1' : num(Math.round(v * 10) / 10); }
    return '<section class="et-info"><div class="et-head"><b>' + etTime(state.et) + '</b><strong>' +
      (m ? m.score + ' / 100' : '—') + '</strong></div>' +
      (m ? '<div>' + esc(t('et.rates', rate(m.losses), rate(m.npc), rate(m.jumps))) + '</div>' +
        '<div>' + esc(t('et.detail', m.pvp, d.kmDays, m.crab, m.minutes)) + '</div>' : esc(etStatus())) +
      '<div class="et-bars">' + bars + '</div><div class="et-ticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>' +
      (peak < 0 ? '' : '<div class="note">' + esc(t('et.peak', etTime(peak), best)) + '</div>') + '</section>';
  }

  // ---------- colours ----------
  function hourValue(s) { return state.hour === 'crab' ? crabValue(s) : state.hour === 'npc' ? s.h[2] : state.hour === 'jump' ? s.h[3] : s.h[0] + s.h[1]; }
  // CRAB beacons lost in the last 7 days (killmail archive) plus the ones on the live feed this hour
  function crabValue(s) { return (s.cb ? s.cb[0] : 0) + (crabLive[s.i] ? crabLive[s.i].length : 0); }
  function crabOn() { return state.mode === 'h' && state.hour === 'crab'; }
  // activity modes share one log scale for colour and size
  function actInfo() {
    if (state.mode === 'et') return { v: etValue, max: etMap ? etMap.max : 1, et: true };
    if (state.mode === 'k7') return { v: function (s) { return s.k[0]; }, max: killMax.k7 };
    if (state.mode === 'k90') return { v: function (s) { return s.k[1]; }, max: killMax.k90 };
    if (state.mode === 'h') return { v: hourValue, max: killMax[state.hour] };
    return null;
  }
  var ACT_GAMMA = 1.5;   // keeps quiet systems small and dim
  function actT(v, max) { return v > 0 ? Math.pow(Math.log(v + 1) / Math.log(max + 1), ACT_GAMMA) : 0; }
  function actRadius(rad, q) { var s = q * q; return rad * (0.9 + 1.5 * s) + 2.8 * s; }
  function tickValue(q, max) { return Math.max(1, Math.round(Math.exp(Math.pow(q, 1 / ACT_GAMMA) * Math.log(max + 1)) - 1)); }
  // colours hidden from the legend (wcmap:colorHide)
  // keys c:<coalition>, a:<alliance id>, x:neutral|npc|emp|poch
  function colorKey(s) {
    if (s.poch) return 'x:poch';
    if (s.sov && s.sov.a) {
      var a = s.sov.a;
      if (state.mode === 'coal') return a.coal ? 'c:' + a.coal.key : 'x:neutral';
      return a.coal && !a.coal.solo ? 'c:' + a.coal.key : 'a:' + a.id;
    }
    if (s.ds <= 0 && s.sov && s.sov.f) return 'x:npc';
    return 'x:emp';
  }
  function colorHidden(s) {
    if (state.mode === 'rat') return !ratShown(s);   // stays dark next to the security filter, too
    return state.hide.size > 0 && (state.mode === 'sov' || state.mode === 'coal') && state.hide.has(colorKey(s));
  }
  function toggleHide(key) {
    if (state.hide.has(key)) state.hide.delete(key); else state.hide.add(key);
    save('colorHide', Array.from(state.hide)); renderLegend(); draw();
  }
  // NPC rats: the pirate faction of the region, coloured in the 'rat' mode. Picked rows of the legend (wcmap:ratOnly) leave only those
  function ratOf(s) { return s.poch ? null : mapSettings.ratOf(regions[s.r].id); }
  function ratShown(s) { var f = ratOf(s); return !!f && (!state.ratOnly.size || state.ratOnly.has(f.id)); }
  function ratName(f) { return f.c === 'drones' ? t('rat.drones') : factionName(f.id); }
  function toggleRat(id) {
    if (state.ratOnly.has(id)) state.ratOnly.delete(id); else state.ratOnly.add(id);
    if (state.ratOnly.size === mapSettings.rats.length) state.ratOnly.clear();
    save('ratOnly', Array.from(state.ratOnly)); renderLegend(); draw();
  }
  function nodeColor(s) {
    if (state.mode === 'rat') {
      return ratShown(s) ? P.rat[ratOf(s).c] : OFF;
    }
    if (state.mode === 'bm') { var b = bm.items[s.id]; return b ? b.c : OFF; }
    if ((state.mode === 'coal' || state.mode === 'sov') && colorHidden(s)) return OFF;
    if (state.mode === 'coal') {
      if (s.poch) return POCH_FILL;
      if (s.sov && s.sov.a) return s.sov.a.coal ? s.sov.a.coal.color : NEUTRAL;
      if (s.ds <= 0 && s.sov && s.sov.f) return NPC;
      return EMPIRE;
    }
    if (state.mode === 'sec') return secColor(s.ds);
    if (state.mode === 'fw' && state.fwView === 'ins') return s.ins ? lerpColor(OFF, INS_CORR, 0.25 + 0.15 * s.ins.cs) : OFF;
    if (state.mode === 'fw') return s.fwx && FWC[s.fwx[0]] ? FWC[s.fwx[0]] : OFF;
    if (state.mode === 'sov') {
      if (s.poch) return POCH_FILL;
      if (s.sov && s.sov.a) return allianceColor(s.sov.a);
      if (s.ds <= 0 && s.sov && s.sov.f) return NPC;
      return EMPIRE;
    }
    if (state.mode === 'et') {
      var score = etValue(s);
      return score == null ? OFF : etColor(score / etMap.max);
    }
    var act = actInfo(), v = act.v(s);
    if (!v) return OFF;
    return ramp(actT(v, act.max));
  }

  // the NPC stations layer: systems without one go dark, except what the pilot picked: the open system, the ends and
  // stops of the route, and bookmarks in their own mode. The systems that stay get a colour that stands out from the dark ones
  function picked(s) { return s.i === state.sel || routeEnd(s.i) || !!(state.mode === 'bm' && bm.items[s.id]); }
  function noStation(s) { return !(s.st > 0) && !picked(s); }
  // the security filter: highsec, lowsec, nullsec and Pochven can each be turned off (state.secOff), in every map mode.
  // Those systems go dark the same way, and what the map marks there by itself (kills, camps, wormholes) goes too
  function sector(s) { return s.poch ? 'pochven' : s.ds >= 0.5 ? 'high' : s.ds > 0 ? 'low' : 'null'; }
  function sectorOff(s) { return state.secOff.size > 0 && state.secOff.has(sector(s)) && !picked(s); }
  function goesDark(s) { return (state.layers.station && noStation(s)) || sectorOff(s); }
  function litColor(c) { return !state.layers.station && !state.secOff.size ? c : c === NPC ? P.ink : c === EMPIRE || c === OFF ? NEUTRAL : c; }

  // ---------- drawing ----------
  var highlightConstellation = load('highlightConstellation', false) === true;
  function drawConstellation(sel, vis, rad) {
    if (!highlightConstellation || !sel || !cons[sel.c]) return;
    ctx.save();
    ctx.strokeStyle = '#ba88ff';
    ctx.fillStyle = 'rgba(173,111,255,0.22)';
    ctx.lineWidth = 2;
    cons[sel.c].members.forEach(function (s) {
      if (!vis(s)) return;
      ctx.beginPath();
      ctx.arc(sx(s), sy(s), rad * 1.6 + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }
  // Throttle only the 2D canvas. Intel, alerts and controls keep their own clocks.
  var fpsLimit = load('mapFps', 0), lastPaint = -Infinity, paintTimer = 0;
  if (fpsLimit !== 15 && fpsLimit !== 30) fpsLimit = 0;
  function draw() {
    camSoon();
    if (raf || paintTimer || document.hidden || curView !== 'map') return;
    var wait = fpsLimit ? 1000 / fpsLimit - (performance.now() - lastPaint) : 0;
    if (wait > 0) {
      paintTimer = setTimeout(function () { paintTimer = 0; draw(); }, Math.ceil(wait));
    } else raf = requestAnimationFrame(paint);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) draw(); });
  function paint() {
    raf = 0;
    if (document.hidden || curView !== 'map') return;
    lastPaint = performance.now();
    clearBtn();
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var k = view.k, frame = viewport.project(view, W, H);
    var visible = frame.visible, vis = frame.vis;
    var rad = Math.max(1.3, Math.min(5, k * 1.05));
    var sel = state.sel >= 0 ? S[state.sel] : null;

    mapLayers.land(state, P, visible, k);

    // Decoration only. Gates, routes and intel retain their normal draw order.
    drawConstellation(sel, vis, rad);

    // gates
    ctx.lineWidth = k > 6 ? 1.1 : k > 2 ? 0.8 : 0.5;
    ctx.strokeStyle = 'rgba(' + P.gate + ', ' + (k > 6 ? P.gateA[0] : P.gateA[1]) + ')';
    frame.strokeGates(ctx);

    mapLayers.activity(state, P, visible, vis, sel, rad, pochMax, camps, incs);

    var asTags = mapLayers.assets(state, P, vis, rad, asSpots);

    var links = activeWh().filter(function (w) { return w.i == null || !sectorOff(S[w.i]); });
    mapLayers.wormholes(state, vis, rad, links, byId[TURNUR], chainX, chainT);

    routeLayers.drawRoutes(state);
    mapLayers.jumps(state, P);

    // systems
    var dimmed = state.inRange && (state.rangeOn || state.gateN > 0);
    var outline = state.mode === 'sov' && rad >= 2.6;
    var bmMode = state.mode === 'bm', fwMode = state.mode === 'fw', insView = fwMode && state.fwView === 'ins';
    var act = actInfo(), busy = [];
    for (var vi = 0; vi < visible.length; vi++) {
      var s = visible[vi], i = s.i;
      if (goesDark(s)) {
        ctx.globalAlpha = 0.5; ctx.fillStyle = OFF;
        ctx.beginPath(); ctx.arc(sx(s), sy(s), rad * 0.75, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      if (act) { var av = act.v(s); if (av > 0) { busy.push([av, i]); continue; } }
      var mark = bmMode && bm.items[s.id];
      ctx.globalAlpha = dimmed && !state.inRange.has(i) && i !== state.sel ? 0.16 : 1;
      ctx.fillStyle = colorHidden(s) ? OFF : litColor(nodeColor(s));
      var fwr = !fwMode ? 0 : insView ? (s.ins ? rad * (1 + 0.2 * s.ins.cs) : rad * 0.75) : s.fwx ? rad * (1 + Math.min(1, s.fwx[3] / 100)) : rad * 0.75;
      ctx.beginPath(); ctx.arc(sx(s), sy(s), mark ? rad + 2.5 : fwr || (act ? rad * 0.8 : rad), 0, Math.PI * 2); ctx.fill();
      if (fwMode && !insView && s.fwx && s.fwx[2] >= 2) { ctx.strokeStyle = alpha(P.ink, 0.9); ctx.lineWidth = 1.3; ctx.stroke(); }
      if (outline && s.sov && s.sov.a && (!s.sov.a.coal || s.sov.a.coal.solo)) { ctx.strokeStyle = alpha(P.ink, 0.85); ctx.lineWidth = 1.1; ctx.stroke(); }
    }
    // activity: bigger and redder with more, the biggest drawn last so they stay on top
    busy.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (e) {
      var x = S[e[1]], q = act.et ? e[0] / act.max : actT(e[0], act.max);
      ctx.globalAlpha = dimmed && !state.inRange.has(e[1]) && e[1] !== state.sel ? 0.16 : 0.9;
      ctx.fillStyle = act.et ? etColor(q) : ramp(q);
      ctx.beginPath(); ctx.arc(sx(x), sy(x), actRadius(rad, q), 0, Math.PI * 2); ctx.fill();
      if (q > 0.45) { ctx.strokeStyle = q > 0.7 ? 'rgba(255, 196, 186, 0.6)' : alpha(P.bg, 0.7); ctx.lineWidth = 1; ctx.stroke(); }
    });
    ctx.globalAlpha = 1;
    if (fwMode) mapLayers.fwOverlay(P, rad, visible, state, fwFight);
    var liveTags = [];
    if (liveOn()) mapLayers.liveOverlay(P, rad, vis, liveTags, state, war, gangSel, flash, follows,
      follows.length && window.WCFeed && window.WCFeed.trailSnapshot());
    mapLayers.pilot(P, rad, vis, liveTags, meSys(), me.name);

    // avoided systems
    ctx.save(); ctx.strokeStyle = AVOID; ctx.lineWidth = 2;
    [state.avoid, state.avoidLink].forEach(function (set) { set.forEach(function (id) {
      var x0 = byId[id]; if (x0 == null || !vis(S[x0])) return;
      var x = sx(S[x0]), y = sy(S[x0]), r = rad + 3;
      ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
    }); });
    ctx.restore();

    var campTags = state.layers.gatecamp ?
      routeLayers.drawAlerts(state, gateCamp, gankBy, vis, rad, k, P) : [];

    // bookmarks (other modes): small diamonds
    var marks = bmList();
    if (!bmMode) marks.forEach(function (m) {
      var s = S[m.i]; if (!vis(s)) return;
      ctx.save(); ctx.translate(sx(s), sy(s)); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = m.it.c; ctx.strokeStyle = P.bg; ctx.lineWidth = 1.5;
      ctx.fillRect(-4.5, -4.5, 9, 9); ctx.strokeRect(-4.5, -4.5, 9, 9);
      ctx.restore();
    });

    // agent finder results: violet outlined diamonds
    var afm = afMarks(), afR = Math.max(5, rad + 3);
    if (afm.length) {
      ctx.save(); ctx.strokeStyle = AF_C; ctx.lineWidth = 1.6;
      afm.forEach(function (m) {
        var s = S[m.i]; if (!vis(s)) return;
        var r = afR;
        ctx.beginPath(); ctx.moveTo(sx(s), sy(s) - r); ctx.lineTo(sx(s) + r, sy(s)); ctx.lineTo(sx(s), sy(s) + r); ctx.lineTo(sx(s) - r, sy(s)); ctx.closePath(); ctx.stroke();
      });
      ctx.restore();
    }

    // labels: bookmarks first, then region → constellation → system by zoom; overlapping ones are skipped
    placed.reset(); plates = [];
    var fk = window.WCTheme ? window.WCTheme.scale() : 1;   // text size setting
    function lf(w, n) { return w + ' ' + Math.round(n * fk) + 'px ' + uiFont(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (campTags.length) {
      ctx.font = lf(800, 11);
      campTags.forEach(function (c) { label(c[1], sx(c[0]), sy(c[0]) + rad + 14 * fk, P.bad, 13 * fk); });
    }
    // agent count beside each diamond (L4 ×3), nearest systems first
    if (afm.length && af.dv !== 3) {
      ctx.font = lf(700, 10);
      afm.slice(0, k < 1.4 ? 20 : 150).forEach(function (m) {
        var s = S[m.i]; if (!m.n || !vis(s)) return;
        var txt = 'L' + af.lv + ' ×' + m.n;
        label(txt, sx(s) + afR + 3 * fk + ctx.measureText(txt).width / 2, sy(s), AF_C, 12 * fk);
      });
    }
    if (asTags.length) {
      ctx.font = lf(700, 11);
      asTags.slice(0, k < 1.4 ? 15 : 80).forEach(function (a) {
        var s = S[a.i], x = sx(s), y = sy(s) - rad - 12 * fk, txt = iskB(a.v), tier = iskTier(a.v);
        if (tier !== 't' && tier !== 'h') { label(txt, x, y, tier === 'b' ? P.iskB : P.amber, 13 * fk); return; }
        var big = tier === 't', tn = performance.now();
        ctx.save(); ctx.font = lf(800, big ? 14 : 12);
        var w = ctx.measureText(txt).width / 2;
        ctx.shadowColor = big ? rainbowCol(rainbowHue(tn) + 60, 0.95) : P.iskGlow; ctx.shadowBlur = big ? 16 : 10;
        label(txt, x, y - (big ? 5 : 2) * fk, big ? rainbowFill(x - w, y, x + w, y, tn) : goldFill(x - w, y, x + w, y), (big ? 16 : 14) * fk);
        ctx.restore();
      });
    }
    if (state.layers.assets && asWh.length) whAssets(lf, fk);
    if (liveTags.length) {
      liveTags.forEach(function (c) {
        if (typeof c[1] === 'string') { ctx.font = lf(700, 11); label(c[1], sx(c[0]), sy(c[0]) + c[3], c[2], 13 * fk); }
        else plate(c[1], sx(c[0]), sy(c[0]) + c[3], fk, lf);
      });
    }
    if (state.mode === 'coal' && k < 3.5 && !state.secOff.has('null')) {
      coalSpots.forEach(function (p) {
        var c = coal.list[p.k], x = p.x * k + view.ox, y = p.y * k + view.oy;
        if (!c || state.hide.has('c:' + c.key) || x < -120 || x > W + 120 || y < -30 || y > H + 30) return;
        var size = Math.round(Math.min(18, 11 + Math.sqrt(p.n) * 0.6));
        ctx.font = lf(700, size);
        label(caps(coalName(c)), x, y, c.color, (size + 6) * fk);
      });
    }
    var named = {};   // a favourite has its name in its own colour above it, not once more below
    if (bmMode || k >= 1.4) {
      ctx.font = lf(600, 12);
      marks.forEach(function (m) { var s = S[m.i]; if (vis(s) && label(nm(s), sx(s), sy(s) - offRing(m.i, rad + 11 * fk, fk), m.it.c, 14 * fk)) named[m.i] = 1; });
    }
    if (k < 2.2) {
      ctx.font = lf(600, k < 1 ? 11 : 12);
      regionsBySize.forEach(function (rg) {
        var x = rg.x * k + view.ox, y = rg.y * k + view.oy;
        if (x < -80 || x > W + 80 || y < -20 || y > H + 20) return;
        label(caps(nm(rg)), x, y, rg.en === 'Pochven' ? P.regionPoch : P.region, 16 * fk);
      });
    } else if (k < 6) {
      ctx.font = lf(500, 11);
      cons.forEach(function (c) {
        var x = c.x * k + view.ox, y = c.y * k + view.oy;
        if (x < -60 || x > W + 60 || y < -20 || y > H + 20) return;
        label(nm(c), x, y, P.cons, 15 * fk);
      });
    } else {
      ctx.font = lf(500, 11);
      for (var vj = 0; vj < visible.length; vj++) {
        var x2 = visible[vj], j = x2.i;
        if (named[j] || (dimmed && !state.inRange.has(j) && j !== state.sel) || goesDark(x2)) continue;
        label(nm(x2), sx(x2), sy(x2) + offRing(j, rad + 8 * fk, fk), x2.ds >= 0.5 ? P.sysHi : P.sysLo, 13 * fk);
      }
    }
    if (k >= 2.2) {
      ctx.font = lf(600, 10); ctx.textAlign = 'left';
      links.forEach(function (w) {
        if (w.i == null || !vis(S[w.i])) return;
        halo(t('layer.' + w.hub), sx(S[w.i]) + rad + 6, sy(S[w.i]) - rad - 6, HUB[w.hub].color);
      });
      if (state.layers.chain) chainX.forEach(function (i) {
        if (vis(S[i])) halo(t('layer.chain'), sx(S[i]) + rad + 9, sy(S[i]) + rad + 9, HUB.chain.color);
      });
      ctx.textAlign = 'center';
    }

    ring(state.start, P.good, 9);
    ring(state.goal, P.bad, 9);
    if (state.stops.length) {
      ctx.font = lf(700, 11); ctx.textAlign = 'left';
      state.stops.forEach(function (i, n) {
        if (i === state.start || i === state.goal) return;
        ring(i, P.accent, 9);
        if (vis(S[i])) halo(String(n + 1), sx(S[i]) + 10, sy(S[i]) - 8, P.accent);
      });
      ctx.textAlign = 'center';
    }
    if (state.toThera) ring(theraEntrance(state.routes.short), HUB.thera.color, 9);
    if (state.fromThera) ring(theraExit(state.routes.short), HUB.thera.color, 9);
    if (anyHole()) ['start', 'goal'].forEach(function (k) { var l = endLeg(state.routes.short, k); if (l) ring(kSide(l), HUB.chain.color, 9); });
    if (crabOn()) Object.keys(crabLive).forEach(function (i) { if (vis(S[i]) && !sectorOff(S[i])) ring(+i, P.accent, 8); });
    ring(state.sel, P.ink, 12);
    ring(state.menu, P.accent, 15);
    if (window.WCDraw && drawReady) { ctx.save(); window.WCDraw.paint(ctx); ctx.restore(); }
    placeLivePop();
  }
  function caps(s) { return !P.caps || lang === 'ko' || lang === 'ja' ? s : String(s).toUpperCase(); }

  function ring(i, color, r) {
    if (i < 0 || i >= S.length) return;
    ctx.beginPath(); ctx.arc(sx(S[i]), sy(S[i]), r, 0, Math.PI * 2);
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  }
  // how far from its dot a system's name stands: clear of the ring around the selected system or an end of the route
  function offRing(i, d, fk) {
    var r = i === state.sel ? 12 : routeEnd(i) ? 9 : 0;
    return r ? Math.max(d, r + 1 + 7 * fk) : d;
  }
  function routeEnd(i) { return i === state.start || i === state.goal || state.stops.indexOf(i) >= 0; }
  var placed;
  function label(text, x, y, color, h) {   // h: line height; '\n' starts another line, the block centred on y
    var lines = String(text).split('\n'), w = 0, top = y - h * lines.length / 2;
    lines.forEach(function (l) { w = Math.max(w, ctx.measureText(l).width); });
    w = w / 2 + 3;
    var r = [x - w, top, x + w, top + h * lines.length];
    if (!placed.place(r)) return false;
    lines.forEach(function (l, k) { halo(l, x, top + h * (k + 0.5), color); });
    return true;
  }
  // wormhole and Thera assets have no place on the map: a list in the empty Jove area (map units)
  var JOVE_X = 197, JOVE_Y = -440, WH_ROWS = 8;
  function whAssets(lf, fk) {
    var rows = asWh.slice(0, WH_ROWS), more = asWh.length - rows.length, title = t('as.whBox');
    var names = rows.map(function (a) {
      var k = chainOn && window.WCChain.nick(a.id);
      return a.id === THERA_ID ? t('layer.thera') : k ? k : esiNames[a.id] ? esiNames[a.id].n : '…';
    });
    var vals = rows.map(function (a) { return iskB(a.v); });
    ctx.save(); ctx.textBaseline = 'middle';
    ctx.font = lf(600, 12);
    var nw = 0, vw = 0;
    names.forEach(function (n) { nw = Math.max(nw, ctx.measureText(n).width); });
    vals.forEach(function (v) { vw = Math.max(vw, ctx.measureText(v).width); });
    ctx.font = lf(700, 12);
    var padX = 8 * fk, h = 17 * fk, gap = 16 * fk, head = h + 3 * fk, n = rows.length + (more > 0 ? 1 : 0);
    var w = Math.ceil(Math.max(ctx.measureText(title).width, nw + gap + vw) + padX * 2), ht = Math.ceil(head + h * n + 6 * fk);
    var x0 = Math.round(JOVE_X * view.k + view.ox - w / 2), y0 = Math.round(JOVE_Y * view.k + view.oy - ht / 2);
    placed.reserve([x0, y0, x0 + w, y0 + ht]);
    ctx.fillStyle = alpha(P.bg, 0.92); ctx.fillRect(x0, y0, w, ht);
    ctx.fillStyle = alpha(P.amber, 0.14); ctx.fillRect(x0, y0, w, head);
    ctx.strokeStyle = P.amber; ctx.lineWidth = 1.5; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, ht - 1);
    ctx.fillStyle = P.ink; ctx.textAlign = 'left'; ctx.fillText(title, x0 + padX, y0 + head / 2);
    ctx.font = lf(600, 12);
    rows.forEach(function (a, i) {
      var cy = y0 + head + 3 * fk + h * (i + 0.5), tier = iskTier(a.v);
      ctx.fillStyle = alpha(P.ink, 0.78); ctx.textAlign = 'left'; ctx.fillText(names[i], x0 + padX, cy);
      ctx.textAlign = 'right';
      if (tier === 't' || tier === 'h') {
        var tw = ctx.measureText(vals[i]).width, tn = performance.now(), gx0 = x0 + w - padX - tw, gx1 = x0 + w - padX;
        ctx.save(); ctx.font = lf(800, 12);
        ctx.shadowColor = tier === 't' ? rainbowCol(rainbowHue(tn) + 60, 0.9) : P.iskGlow; ctx.shadowBlur = tier === 't' ? 12 : 8;
        ctx.fillStyle = tier === 't' ? rainbowFill(gx0, 0, gx1, 0, tn) : goldFill(gx0, 0, gx1, 0);
        ctx.fillText(vals[i], x0 + w - padX, cy); ctx.restore();
        if (tier === 't') shineLater();
      } else { ctx.fillStyle = tier === 'b' ? P.iskB : P.amber; ctx.fillText(vals[i], x0 + w - padX, cy); }
    });
    if (more > 0) { ctx.fillStyle = alpha(P.ink, 0.55); ctx.textAlign = 'left'; ctx.fillText(t('as.whMore', more), x0 + padX, y0 + head + 3 * fk + h * (rows.length + 0.5)); }
    ctx.restore();
  }
  // a tag on a dark plate above (x, bottom): a title row, then rows of cells in aligned columns (numbers
  // right-aligned, row colour per side); the plate is a click target for system tg.i (plateAt)
  var plates = [];
  function plate(tg, x, bottom, fk, font) {
    var closeSize = Math.max(24, Math.round(24 * fk));
    if (tg.fight.folded) {
      // Keep only the + hit box, offset from the system and the old summary.
      var left = Math.round(x + 6), top = Math.round(bottom - closeSize);
      var box = [left, top, left + closeSize, top + closeSize];
      placed.reserve(box);
      plates.push({ r: box, i: tg.i, fight: tg.fight, closeSize: closeSize });
      ctx.fillStyle = P.bg; ctx.fillRect(left, top, closeSize, closeSize);
      ctx.strokeStyle = tg.gold ? P.amber : P.bad; ctx.lineWidth = 1;
      ctx.strokeRect(left + 0.5, top + 0.5, closeSize - 1, closeSize - 1);
      ctx.font = font(700, 18); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText('+', left + closeSize / 2, top + closeSize / 2);
      return;
    }
    var rows = tg.rows, padX = 6 * fk, padY = 3 * fk, gap = 7 * fk, h = 16 * fk, cols = [], sum = 0;
    ctx.font = font(600, 12);
    rows.forEach(function (r) { r.cells.forEach(function (c, k) { cols[k] = Math.max(cols[k] || 0, c ? ctx.measureText(c).width : 0); }); });
    cols.forEach(function (w) { sum += w; });
    ctx.font = font(700, 12);
    var tw = ctx.measureText(tg.title).width;
    ctx.font = font(600, 11);
    var gw = tg.tag ? ctx.measureText(tg.tag).width + gap : 0, sw = tg.sub ? ctx.measureText(tg.sub.text).width + gap : 0;
    var w = Math.ceil(Math.max(sum + gap * (cols.length - 1), tw + sw + gw + closeSize) + padX * 2), ht = Math.ceil(closeSize + h * rows.length + padY);
    var x0 = Math.round(x - w / 2), y0 = Math.round(bottom - ht), r = [x0, y0, x0 + w, y0 + ht];
    if (!placed.place(r)) return;
    plates.push({ r: r, i: tg.i, fight: tg.fight, closeSize: closeSize });
    ctx.fillStyle = alpha(P.bg, 0.9); ctx.fillRect(x0, y0, w, ht);
    ctx.fillStyle = alpha(P.bad, 0.16); ctx.fillRect(x0, y0, w, closeSize);
    ctx.strokeStyle = tg.gold ? P.amber : alpha(P.bad, 0.85); ctx.lineWidth = tg.gold ? 1.5 : 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, ht - 1);
    var mid = y0 + closeSize / 2;
    if (tg.tag) { ctx.fillStyle = tg.gold ? P.amber : P.bad; ctx.textAlign = 'right'; ctx.fillText(tg.tag, x0 + w - closeSize - padX, mid); }
    if (tg.sub) { ctx.fillStyle = tg.sub.color; ctx.textAlign = 'left'; ctx.fillText(tg.sub.text, x0 + padX + tw + gap, mid); }
    ctx.font = font(700, 18); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
    ctx.fillText('−', x0 + w - closeSize / 2, mid);
    ctx.font = font(700, 12); ctx.fillStyle = P.ink; ctx.textAlign = 'left';
    ctx.fillText(tg.title, x0 + padX, mid);
    ctx.font = font(600, 12);
    rows.forEach(function (row, i) {
      var cx = x0 + padX, cy = y0 + closeSize + h * (i + 0.5);
      row.cells.forEach(function (c, k) {
        var right = k === 1 || k === 3;
        ctx.fillStyle = k ? row.color : alpha(P.ink, 0.62);
        ctx.textAlign = right ? 'right' : 'left';
        if (c) ctx.fillText(c, right ? cx + cols[k] : cx, cy);
        cx += cols[k] + gap;
      });
    });
    ctx.textAlign = 'center';
  }
  function halo(text, x, y, color) {
    ctx.lineWidth = 3; ctx.strokeStyle = P.halo; ctx.strokeText(text, x, y);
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
    return viewport ? viewport.pick(view, px, py) : -1;
  }
  function plateAt(x, y) {
    for (var n = plates.length - 1; n >= 0; n--) { var r = plates[n].r; if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return plates[n]; }
    return null;
  }
  function local(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) || 1; }

  // right-click / long press menu
  function openMenu(i, p) {
    var menu = $('ctx');
    state.menu = i;
    $('ctxSys').hidden = i < 0; $('ctxMapTitle').hidden = true; $('ctxSep').hidden = i < 0;
    mapMenu();
    if (i < 0) { placeMenu(menu, p); return; }
    var s = S[i];
    $('ctxTitle').innerHTML = esc(nm(s)) + (nl() === 'ko' && s.nm[0] !== s.en ? ' <span>' + esc(s.en) + '</span>' : '') + ' ' + secBadge(s.ds);
    $('ctxSwatches').innerHTML = swatches(i, 'data-ctx-bm');
    $('ctxAvoid').textContent = state.avoid.has(s.id) || state.avoidLink.has(s.id) ? t('ctx.unavoid') : t('ctx.avoid');
    var ak = areaKeys(i);
    $('ctxAvoidC').textContent = t(state.avoidArea.indexOf(ak.c) >= 0 ? 'ctx.unavoidArea' : 'ctx.avoidArea', nm(cons[s.c]));
    $('ctxAvoidR').textContent = t(state.avoidArea.indexOf(ak.r) >= 0 ? 'ctx.unavoidArea' : 'ctx.avoidArea', nm(regions[s.r]));
    $('ctxDock').textContent = state.dock.has(s.id) ? t('ctx.undock') : t('ctx.dock');
    $('ctxDock').hidden = !canMarkDock(s);
    $('ctxStopT').textContent = t(hasStop(i) ? 'ctx.unstop' : 'ctx.stop'); $('ctxStop').hidden = !canStop(i);
    $('ctxHome').hidden = !meChar(); $('ctxHome').textContent = t(myHome() === s.id ? 'home.unset' : 'home.set');
    placeMenu(menu, p);
  }
  // outside the map (a route square): at the pointer, in page coordinates
  function openMenuAt(i, cx, cy) {
    var menu = $('ctx');
    openMenu(i, { x: 0, y: 0 });
    ['ctxSep', 'ctxGRoute', 'ctxGView', 'ctxGDraw', 'ctxGLayer'].forEach(function (g) { $(g).hidden = true; });   // the system's items only
    menu.classList.add('ctx-fixed');
    menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, cx + 6)) + 'px';
    menu.style.top = Math.max(8, Math.min(innerHeight - menu.offsetHeight - 8, cy + 6)) + 'px';
  }
  function placeMenu(menu, p) {
    menu.classList.remove('ctx-fixed');
    menu.hidden = false;
    var w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(W - w - 8, p.x + 6)) + 'px';
    menu.style.top = Math.max(8, Math.min(H - h - 8, p.y + 6)) + 'px';
    var first = menu.querySelector('button:not([hidden])');
    if (first) first.focus({ preventScroll: true });
    draw();
  }
  // The map's own items, shown only when they would do something.
  function mapMenu() {
    var both = canSave(), any = endNode('start') >= 0 || endNode('goal') >= 0, thera = bothEnds() && !both;
    var show = function (id, on) { $(id).hidden = !on; };
    var holes = openWh().some(function (w) { return w.hub === 'thera' && w.i != null; });
    show('ctxThera', !state.toThera && holes); show('ctxTheraFrom', !state.fromThera && holes);
    show('ctxGoHome', !!meChar());
    show('ctxClear', any); show('ctxSwap', both || thera); show('ctxFitRoute', both); show('ctxSave', both); show('ctxCopy', both || thera);
    show('ctxRangeOff', state.rangeOn || state.gateN > 0);
    show('ctxAvoidClear', state.avoid.size > 0); $('ctxAvoidClear').textContent = t('ctx.avoidClear', state.avoid.size);
    show('ctxGc', canRefresh()); $('ctxGc').textContent = t(state.layers.gatecamp ? 'ctx.gcOff' : 'ctx.gcOn');
    $('ctxWh').textContent = t(state.layers.turnur || state.layers.thera ? 'ctx.whOff' : 'ctx.whOn');
    show('ctxRefresh', canRefresh() && !busy);
    show('ctxRoom', drawReady && window.WCDraw.canRoom());
    show('ctxDrawClear', drawReady && window.WCDraw.count() > 0);
    ['ctxGRoute', 'ctxGView', 'ctxGDraw', 'ctxGLayer'].forEach(function (g) { $(g).hidden = !$(g).querySelector('button:not([hidden])'); });
  }
  function clearRoute() { state.stops = []; stopNote = ''; save('stops', []); state.capVia = []; state.capLaunch = 0; state.altOpen = -1; state.start = state.goal = -1; state.toThera = state.fromThera = false; state.hole = { start: 0, goal: 0 }; state.avoidLink.clear(); areaLink = []; areaRebuild(); setEnd('start', -1); }
  // buttons under Jita, each shown only when there is something to clear: the route, and the drawings
  function clearBtn() {
    var r = $('zclear'), d = $('zdclear');
    if (r) r.hidden = endNode('start') < 0 && endNode('goal') < 0;
    if (d) d.hidden = !(drawReady && window.WCDraw.count() > 0);
  }
  function swapRoute() {
    state.altOpen = -1;
    if (state.toThera || state.fromThera || anyHole()) {   // to Thera <-> from Thera, and the same with a wormhole system
      var to = state.toThera; state.toThera = state.fromThera; state.fromThera = to;
      var x = state.start; state.start = state.goal; state.goal = x;
      state.hole = { start: state.hole.goal, goal: state.hole.start };
      state.stops.reverse(); save('stops', stopIds());
      state.capVia = []; state.capLaunch = 0; saveEnds(); saveVia(); recompute(); return;
    }
    var a = state.start; state.start = state.goal; state.goal = a; state.capVia = state.capVia.slice().reverse(); state.capLaunch = 0;
    state.stops.reverse(); save('stops', stopIds()); setEnd('start', state.start);
  }
  var MAP_ACTS = {
    clear: clearRoute,
    swap: swapRoute,
    thera: setThera,
    theraFrom: setTheraFrom,
    fitRoute: function () { fitRoute(); },
    fitAll: function () { fit(); },
    jita: function () { centerJita(); },
    room: function () { if (drawReady) window.WCDraw.openRoom(); },
    drawClear: function () { if (drawReady) window.WCDraw.clear(); },
    save: function () { routeSave(); openCard('measure'); },
    copy: function () { routeCopy(); },
    rangeOff: function () { state.rangeOn = false; state.gateN = 0; updateRange(); draw(); renderInfo(); },
    avoidClear: function () { state.avoid.clear(); state.avoidArea = []; areaRebuild(); bmChanged(); recompute(); renderInfo(); },
    gc: function () { setLayer('gatecamp', !state.layers.gatecamp); },
    wh: function () { var on = !(state.layers.turnur || state.layers.thera); setLayer('turnur', on); setLayer('thera', on); },
    refresh: function () { if (!busy) doRefresh(); },
    goHome: function () { goHome(); }
  };
  function closeMenu() {
    if (state.menu < 0 && $('ctx').hidden) return;
    state.menu = -1; $('ctx').hidden = true; draw();
  }
  function menuAction(act) {
    var i = state.menu;
    closeMenu();
    if (MAP_ACTS[act]) { MAP_ACTS[act](); return; }
    if (i < 0) return;
    if (act === 'start' || act === 'goal') {
      setEnd(act, i);
      if (canSave()) { setSheet(false); openCard('measure'); $('measureCard').scrollIntoView({ block: 'nearest' }); }
    } else if (act === 'stop') {
      var add = !hasStop(i);
      toggleStop(i);
      if (add && bothEnds()) { setSheet(false); openCard('measure'); }
    } else if (act === 'avoid') toggleAvoid(i);
    else if (act === 'avoidC' || act === 'avoidR') toggleArea(areaKeys(i)[act === 'avoidC' ? 'c' : 'r']);
    else if (act === 'dock') toggleDock(i);
    else if (act === 'info') { select(i); setSheet(false); }
    else if (act === 'range') { state.rangeOn = true; state.gateN = 0; select(i); setSheet(false); }
    else if (act === 'wp') sendWaypoints([i], null);
    else if (act === 'home') { var hc = meChar(); if (hc) setHome(hc.id, myHome() === S[i].id ? 0 : S[i].id); }
    renderInfo();
  }
  var drawPtr = null, drawReady = false;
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
      if (drawReady && window.WCDraw.active() && pointers.size === 0) {
        canvas.setPointerCapture(e.pointerId); drawPtr = e.pointerId; window.WCDraw.down(local(e)); return;
      }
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
      if (drawReady) window.WCDraw.hover(local(e));
      if (!pointers.size && e.pointerType === 'mouse') { var hp = local(e); canvas.classList.toggle('on-plate', !!plateAt(hp.x, hp.y)); }
      if (drawPtr === e.pointerId) { window.WCDraw.move(local(e)); return; }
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
      if (drawPtr === e.pointerId) { drawPtr = null; window.WCDraw.up(local(e)); return; }
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      clearTimeout(pressTimer);
      canvas.classList.remove('dragging');
      if (pointers.size < 2) pinch = null;
      if (e.type === 'pointerup' && downAt && !downAt.moved && !downAt.long && pointers.size === 0) {
        var p = local(e), pl = plateAt(p.x, p.y);
        if (pl && p.x >= pl.r[2] - pl.closeSize && p.y <= pl.r[1] + pl.closeSize) {
          pl.fight.folded = !pl.fight.folded;
          downAt = null;
          canvas.classList.remove('on-plate');
          draw();
          return;
        }
        var i = pl ? pl.i : pick(p.x, p.y);
        select(i);
        if (i >= 0 && liveFightAt(i)) { showLiveAt(i); openLivePop(narrowMq.matches ? -1 : i); }
        else { if (i >= 0) setSheet(false, true); openLivePop(i); }
      }
      if (pointers.size === 0) downAt = null;
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      closeMenu();
      var p = local(e), dir = state.zoomInv && !e.ctrlKey ? 1 : -1;   // ctrlKey: trackpad pinch keeps its direction
      zoomAt(p.x, p.y, Math.exp(dir * e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)));
    }, { passive: false });
  }

  // ---------- state changes ----------
  function select(i) {
    state.sel = i;
    updateRange();
    renderInfo();
    if (i >= 0 && tabMode()) setTool('info');
    gcRun();
    $('side').scrollTop = 0;
    if (i >= 0) requestAnimationFrame(function () { var c = $('infoCard'); if (!c.hidden && !$('side').classList.contains('collapsed')) pageReveal(c, 190); });
    draw();
    navLater();
  }
  function setEnd(which, i) {
    if (state[which] !== i) { state.capVia = []; state.capLaunch = 0; state.altOpen = -1; }
    state[which] = i;
    if (hasStop(i)) { state.stops = state.stops.filter(function (x) { return x !== i; }); save('stops', stopIds()); }
    if (which === 'goal') state.toThera = false;
    if (which === 'start') state.fromThera = false;
    state.hole[which] = 0;
    saveEnds();
    saveVia();
    recompute();
  }
  // a wormhole system of the chain tab as an end; Thera goes the way of its own buttons
  function setHole(which, id) {
    var thera = id === THERA_ID;
    state[which] = -1; state.hole[which] = thera ? 0 : id;
    if (which === 'start') { state.fromThera = thera; if (thera) state.toThera = false; } else { state.toThera = thera; if (thera) state.fromThera = false; }
    state.capVia = []; state.capLaunch = 0; state.altOpen = -1;
    saveEnds(); saveVia();
    recompute();
  }
  function holeName(id) { var a = window.WCChain.about(id); return a.nick ? a.nick + ' (' + a.name + ')' : a.name; }
  function endName(k) {
    if (k === 'cyno') return state.cyno >= 0 ? nameOf(state.cyno) : '';
    if (k === 'start' ? state.fromThera : state.toThera) return t('layer.thera');
    if (state.hole[k]) return chainOn ? holeName(state.hole[k]) : sysLabel(state.hole[k]);
    return state[k] >= 0 ? nameOf(state[k]) : '';
  }
  // the chain tab's right-click menu: sets the end and says what the route comes to, so the player can stay in the chain
  function chainEnd(which, id) {
    if (byId[id] != null) setEnd(which, byId[id]); else setHole(which, id);
    if (!bothEnds()) return { text: t(which === 'start' ? 'hole.setStart' : 'hole.setGoal', sysLabel(id)), ready: false };
    var r = state.routes.short;
    return { text: nodeName(endNode('start')) + ' → ' + nodeName(endNode('goal')) + ' · ' + (r ? t('jumps', r.jumps) + (r.whJumps ? ' · ' + t('whN', r.whJumps) : '') : t('noRoute')), ready: true };
  }
  function showRoute() { setView('map'); setSheet(false); bringCard('measure'); fitRoute(); }
  // a system typed into the route window: an empty box clears that end
  function pickEnd(k, i) {
    if (i < 0) { if (endNode(k) >= 0) setEnd(k, -1); return; }
    if (isHole(i)) setHole(k, i); else setEnd(k, i);
    if (bothEnds()) fitRoute(); else if (!isHole(i)) centerOn(i, 8);
  }
  function saveEnds() { save('ends2', [endId('start'), endId('goal')]); }
  // Thera as the destination: the route ends at the THERA node through the nearest entrance that fits the ship
  function setThera() {
    if (state.start < 0 && !state.hole.start && state.sel >= 0) state.start = state.sel;
    state.goal = -1; state.hole.goal = 0; state.toThera = true; state.fromThera = false; state.capVia = []; state.capLaunch = 0; state.altOpen = -1;
    saveEnds(); saveVia();
    if (!state.layers.thera) setLayer('thera', true); else recompute();
    openCard('measure');
  }
  // Thera as the start: the route leaves through the Thera hole that gets closest to the destination
  function setTheraFrom() {
    if (state.goal < 0 && !state.hole.goal && state.sel >= 0) state.goal = state.sel;
    state.start = -1; state.hole.start = 0; state.fromThera = true; state.toThera = false; state.capVia = []; state.capLaunch = 0; state.altOpen = -1;
    saveEnds(); saveVia();
    if (!state.layers.thera) setLayer('thera', true); else recompute();
    openCard('measure');
  }
  function theraExit(r) { return r && r.path.length > 1 && r.path[0] === THERA ? r.path[1] : -1; }
  function theraEntrance(r) { return r && r.path.length > 1 && r.path[r.path.length - 1] === THERA ? r.path[r.path.length - 2] : -1; }
  function holeAt(hub, i) {   // the open hole of a hub in system i that fits the ship, largest and longest-lived first
    return openWh().filter(function (w) { return w.hub === hub && w.i === i && w.size >= state.whSize; })
      .sort(function (a, b) { return b.size - a.size || hoursLeft(b.exp) - hoursLeft(a.exp); })[0] || null;
  }
  // points of a wormhole leg with the signature to warp to at each: [systemIdx or THERA, sig]
  // Thera legs run A -> Thera -> B; Turnur legs run between Turnur and another system
  function legSigs(l) {
    if (l.hub === 'chain') {
      var c = l.t, fwd = c.dir ? c.dir > 0 : byId[c.a] === l.a, pts = fwd ? c.pts : c.pts.slice().reverse(), end = pts.length - 1;
      return pts.map(function (p, n) { return [byId[p[0]] != null ? byId[p[0]] : window.WCChain.label(p[0]), p[fwd === (n < end) ? 2 : 1]]; });
    }
    if (l.hub === 'thera' && l.a === THERA) { var wo = holeAt('thera', l.b); return [[THERA, wo && wo.hubSig], [l.b, wo && wo.sig]]; }
    if (l.hub === 'thera') {
      var w1 = holeAt('thera', l.a), w2 = holeAt('thera', l.b);
      return [[l.a, w1 && w1.sig], [THERA, w2 && w2.hubSig], [l.b, w2 && w2.sig]];
    }
    var tu = byId[TURNUR], w = holeAt('turnur', l.a === tu ? l.b : l.a);
    return l.a === tu ? [[l.a, w && w.hubSig], [l.b, w && w.sig]] : [[l.a, w && w.sig], [l.b, w && w.hubSig]];
  }
  // the chain leg out of a start in wormhole space or into such a goal, and its k-space system (-1 when the whole way is wormholes)
  function endLeg(r, k) {
    var l = r && r.legs[k === 'start' ? 0 : r.legs.length - 1];
    return l && l.t && l.t.dir && (k === 'start' ? l.a : l.b) >= S.length ? l : null;
  }
  function kSide(l) { var i = l.t.dir > 0 ? l.b : l.a; return i < S.length ? i : -1; }
  function legHtml(l) {
    return '<span style="color:' + HUB[l.hub].color + '">' + legSigs(l).map(function (pt) {
      var name = pt[0] === THERA ? t('layer.thera') : typeof pt[0] === 'string' ? pt[0] : nm(S[pt[0]]);
      return esc(name) + (pt[1] ? ' <b class="wh-sig">' + esc(pt[0] === THERA ? t('whExit', pt[1]) : pt[1]) + '</b>' : '');
    }).join(' → ') + '</span>' + (legState(l) ? ' <span class="leg-warn">' + esc(legState(l)) + '</span>' : '');
  }
  // a chain hole that is critical or near its end: the route may not be there when the pilot arrives
  function legState(l) {
    var c = l.t;
    return !c ? '' : [c.m === 2 ? t('ch.ms2') : c.m === 1 ? t('ch.ms1') : '', c.e === 2 ? 'S-EOL' : c.e ? 'EOL' : ''].filter(Boolean).join(' · ');
  }
  function legText(l) {
    return legSigs(l).map(function (pt) {
      var name = pt[0] === THERA ? t('layer.thera') : typeof pt[0] === 'string' ? pt[0] : nm(S[pt[0]]);
      return name + (pt[1] ? ' ' + (pt[0] === THERA ? t('whExit', pt[1]) : pt[1]) : '');
    }).join(' → ') + (legState(l) ? ' (' + legState(l) + ')' : '');
  }
  function recompute() {
    var thera = state.toThera || state.fromThera, start = endNode('start'), goal = endNode('goal');
    holeEnds();
    var useWh = thera && !state.whRoute ? 'thera' : state.whRoute;
    var av = avoidAll();
    state.routes.short = stopRoute(start, goal, false, useWh, av);
    state.routes.safe = stopRoute(start, goal, true, useWh, av);
    var r = range();
    state.capOpts = thera ? { fast: null, dock: null } :
      { fast: capPath(state.start, state.goal, r, false), dock: capPath(state.start, state.goal, r, true) };
    var cp = pickCap();
    renderMeasure(cp);
    renderHome();
    updateRange();
    draw(); compactDraw();
    gcRun();
    if (meNearOn) { renderNear(); if (feedReady) meNearCheck(); }
  }
  // the chosen jump route (fewest jumps, or every stop dockable) feeds the hop list, the map and the copy text
  function pickCap() {
    var o = state.capOpts || {}, cp = state.stOnly ? o.dock : o.fast;
    state.cp = cp || null;
    state.hops = cp && cp.path ? cp.path : null;
    var alt = state.stOnly ? o.fast : o.dock;
    state.hopsAlt = alt && alt.path && cp && cp.path && alt.path.join() !== cp.path.join() ? alt.path : null;
    return state.cp;
  }
  function hopWait(x) { return (x.wait ? t('fat.before', window.WCFatigue.hm(x.wait)) + ' · ' : '') + t('fat.after', window.WCFatigue.hm(x.fat)); }
  function fatTotal(f) { return t('fat.total', window.WCFatigue.hm(f.wait), window.WCFatigue.hm(f.next), window.WCFatigue.hm(f.fat)); }
  function capStats(cp) {
    var tot = 0, bare = 0;
    for (var n = 1; n < cp.path.length; n++) {
      tot += ly(S[cp.path[n]], S[cp.path[n - 1]]);
      if (n < cp.path.length - 1 && !canDock(S[cp.path[n]])) bare++;
    }
    return { n: cp.path.length - 1, ly: tot, bare: bare };
  }
  function capOptHtml() {
    var o = state.capOpts || {};
    if (!o.fast || o.fast.blocked) return '';
    var same = o.fast.path && o.dock && o.dock.path && o.fast.path.join() === o.dock.path.join();
    return ['fast', 'dock'].map(function (key) {
      var cp = o[key], on = (key === 'dock') === state.stOnly, val, note, st = null;
      if (!cp || cp.none) {
        val = '-';
        note = t(cp && cp.lz ? 'capNoneLz' : 'capNone');
      } else {
        st = capStats(cp);
        val = '<b>' + esc(t('capN', st.n)) + '</b> · ' + esc(t('ly', fmt(st.ly, 1)));
        var bare = supers() ? 'dock.bareKeep' : key === 'dock' && !same ? 'capBareMin' : 'capBare';
        note = key === 'dock' && same ? t('capSame') + (st.bare ? ' · ' + t(bare, st.bare) : '') : !st.bare ? t('capAllDock') : t(bare, st.bare);
        if (st.n > 1) note += ' · ' + t('fat.waits', window.WCFatigue.hm(capFatigue(cp).wait));
      }
      return '<button type="button" class="cap-opt' + (on ? ' on' : '') + (st && st.bare ? ' bare' : '') + '" data-cap-opt="' + key + '" role="radio" aria-checked="' + on + '"' +
        (!cp || cp.none ? ' disabled' : '') + ' title="' + esc(t(key === 'dock' ? 'capDockTip' : 'capFastTip')) + '">' +
        '<span class="co-name">' + esc(t(key === 'dock' ? 'capDock' : 'capFast')) + '</span><span class="co-val">' + val + '</span>' +
        '<span class="co-note">' + esc(note) + '</span></button>';
    }).join('');
  }
  // until the pilot picks one, a jump freighter starts on station stops and other ships on fewest jumps
  function stDefault() { var p = load('stOnly', null); state.stOnly = p == null ? state.ship === 'jf' : !!p; }
  function setCapOpt(key) {
    var dock = key === 'dock';
    if (dock === state.stOnly) return;
    state.stOnly = dock; save('stOnly', dock); state.altOpen = -1;
    renderMeasure(pickCap()); draw();
  }
  function updateRange() {
    if (state.sel < 0 || (!state.rangeOn && !state.gateN)) { state.inRange = null; return; }
    state.inRange = state.gateN > 0 ? new Set(gateBall(state.sel, state.gateN).keys()) : new Set(within(state.sel, range()));
  }
  function setMode(m, starting) {
    if (MODES.indexOf(m) < 0) m = 'sov';
    var wasEt = state.mode === 'et';
    state.mode = m; save('mode', m);
    syncModes();
    $('hourSel').hidden = m !== 'h';
    $('etSel').hidden = $('etKey').hidden = m !== 'et';
    if (m === 'et') { etProject(); etRefresh(); }
    if ((wasEt || m === 'et') && state.sel >= 0) renderInfo();
    if (!starting) { renderLegend(); renderFw(); draw(); gcRun(); }
  }
  // the FW mode has two buttons, occupancy (fw) and insurgencies (ins); both are state.mode 'fw' with state.fwView
  function modeKey() { return state.mode === 'fw' && state.fwView === 'ins' ? 'ins' : state.mode; }
  // The group moves between the header and the sidebar. Market controls share its CSS classes.
  function mapModeButtons() { return $('mapModes').querySelectorAll('button[data-mode]'); }
  function modeOptions() {
    var sel = $('modeSel');
    sel.options.length = 0;
    mapModeButtons().forEach(function (b) {
      if (b.classList.contains('ui-off')) return;
      var key = b.dataset.mode;
      sel.add(new Option(key === 'h' ? t('phone.hour') : b.textContent, key));
    });
    sel.value = modeKey();
  }
  function syncModes() {
    var k = modeKey();
    $('modeSel').value = k;
    mapModeButtons().forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.mode === k)); });
  }
  function setFwView(v) { state.fwView = v === 'ins' ? 'ins' : 'occ'; save('fwView', state.fwView); setCfTab(state.fwView); }
  // Conflicts card (the old Faction warfare and Sovereignty fights cards): occupancy, insurgencies, incursions, sovereignty fights.
  // Only the first two follow the map's FW mode (state.fwView); without the FW mode the card keeps the other two.
  var CF_TABS = ['occ', 'ins', 'inc', 'sov'];
  function cfTabs() { return fwOn() ? CF_TABS : ['inc', 'sov']; }
  function cfTab() { return cfTabs().indexOf(state.cfTab) >= 0 ? state.cfTab : cfTabs()[0]; }
  function setCfTab(v) { if (CF_TABS.indexOf(v) < 0) return; state.cfTab = v; save('cfTab', v); }
  function setLayer(layer, on) {
    state.layers[layer] = on; save('layers', state.layers);
    document.querySelectorAll('.layer').forEach(function (b) { b.setAttribute('aria-pressed', String(!!state.layers[b.dataset.layer])); });
    if (layer === 'station') { renderLegend(); draw(); return; }
    if (layer === 'agents') { if (on && !afHits.length) afEnsure(); draw(); return; }
    if (layer === 'assets') { if (on) asAskLogin(); asLoad(); draw(); renderInfo(); return; }
    buildWhAdj(); renderWh(); recompute(); renderInfo(); renderLegend(); gcCount();
    if (layer === 'inc' || layer === 'camp') renderFw();
    if (layer === 'kills') { gcRun(); warUpdate(); if (!on) openLivePop(-1); }
  }

  function setSector(k) {
    if (!mapSettings.sector(state.secOff, k)) return;
    save('secOff', Array.from(state.secOff)); renderLegend(); draw();
  }
  function sectorName(k) { return t(k === 'pochven' ? 'act.s.pochven' : { high: 'af.hi', low: 'af.lo', null: 'af.null' }[k]); }
  // the switches of the security filter, in the colours the security mode uses
  function renderSectors() {
    var dots = { high: secColor(0.9), low: secColor(0.3), null: secColor(0), pochven: POCH_FILL };
    var one = state.secOff.size === mapSettings.sectors.length - 1;
    document.querySelectorAll('.sector').forEach(function (b) {
      var k = b.dataset.sector, on = !state.secOff.has(k);
      b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-disabled', String(on && one));
      b.title = t(on && one ? 'sect.last' : on ? 'sect.off' : 'sect.on', sectorName(k));
      b.lastChild.textContent = sectorName(k);
      b.style.setProperty('--lc', dots[k]);
    });
  }

  // ---------- faction warfare extras: VP change, militia fights, insurgencies, warzone stats ----------
  var MIL_ORDER = FW_ORDER.concat(PIRATES);
  function milColor(f) { return FWC[f] || (PIRATES.indexOf(+f) >= 0 ? INS_CORR : OFF); }
  // VP in 0.01 % (older data carries whole percents only)
  function fwBp(x) { return x.length > 4 ? x[4] : x[3] * 100; }
  function bpText(bp) { return (Math.abs(bp) / 100).toFixed(Math.abs(bp) < 1000 ? 2 : 1) + '%'; }
  /* ESI's FW snapshot changes every 30 min; the newest three stay in wcmap:fwSnap so a reload still compares
     with the one before. s.fwd = VP change in 0.01 % against fwBase, null without a baseline */
  var fwBase = null;
  function fwSnapNote() {
    fwBase = null;
    S.forEach(function (s) { s.fwd = null; });
    if (!L.fwx || !L.fwAt || isNaN(Date.parse(L.fwAt))) return;
    var cur = { at: L.fwAt, bp: {} }, t0 = Date.parse(L.fwAt), snaps = load('fwSnap', []);
    Object.keys(L.fwx).forEach(function (id) { cur.bp[id] = fwBp(L.fwx[id]); });
    snaps = (Array.isArray(snaps) ? snaps : []).filter(function (x) {
      return x && typeof x.at === 'string' && x.bp && typeof x.bp === 'object' && x.at !== cur.at && !isNaN(Date.parse(x.at));
    });
    var older = snaps.filter(function (x) { return Date.parse(x.at) < t0; })
      .sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); })[0];
    if (older && t0 - Date.parse(older.at) <= FW_BASE_MAX) fwBase = older;
    save('fwSnap', snaps.concat([cur]).sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); }).slice(0, 3));
    if (fwBase) S.forEach(function (s) { if (s.fwx && fwBase.bp[s.id] != null) s.fwd = fwBp(s.fwx) - fwBase.bp[s.id]; });
  }
  function fwDeltaHtml(s) {
    if (!s.fwd) return '';
    var up = s.fwd > 0;
    return '<span class="fw-d ' + (up ? 'up' : 'down') + '" title="' + esc(t(up ? 'fw.upTip' : 'fw.downTip')) + '">' + (up ? '▲' : '▼') + bpText(s.fwd) + '</span>';
  }
  // militia kills of the last hour per system index (WCFeed.fwRows): {n, last, isk, lost: {faction: n}, sides: {faction: 1}, kills}
  var fwFight = {};
  function fightOf(i) {
    var x = fwFight[i], now = Date.now();
    if (!x || now - x.last > 3600000) return null;
    x.status = now - x.last < FW_HOT_MS ? 'hot' : 'recent';
    return x;
  }
  function fwWatch() { return state.mode === 'fw'; }
  function sidesHtml(x) {
    return MIL_ORDER.filter(function (f) { return x.sides[f]; }).map(function (f) {
      return '<span class="sw-inline" style="background:' + milColor(f) + '" title="' + esc(factionName(f)) + '"></span>';
    }).join('');
  }
  function fightHtml(x) {
    if (!x) return esc(feedEmpty('fw'));
    var lost = MIL_ORDER.filter(function (f) { return x.lost[f]; }).map(function (f) { return factionName(f) + ' ' + x.lost[f]; }).join(' · ');
    return '<div class="gc-line' + (x.status === 'hot' ? ' hot' : '') + '">' + esc(t('fw.line', x.n, agoText(x.last), iskShort(x.isk))) + '</div>' +
      (lost ? '<div class="note">' + esc(t('fw.lost', lost)) + '</div>' : '') +
      x.kills.slice(0, 3).map(function (k) {
        return '<div class="gc-line gk-line"><a class="zk" href="https://zkillboard.com/kill/' + (+k.id) + '/" target="_blank" rel="noopener" title="zKillboard">' +
          shipIcon(k.ship) +
          esc(iskShort(k.isk)) + '</a> · ' + esc(agoText(k.t)) +
          (k.vf ? ' · <span class="sw-inline" style="background:' + milColor(k.vf) + '"></span>' + esc(factionName(k.vf)) : '') + '</div>';
      }).join('');
  }
  /* insurgency campaigns (L.ins, CCP Frontlines): insList [{id, f, state, start, end, origin (index or -1), cth, sth, sys, corr, supp}];
     s.ins = {c: campaign, cp, cs, sp, ss} = corruption % and stage, suppression % and stage */
  var insList = [];
  function insPrep() {
    S.forEach(function (s) { s.ins = null; });
    insList = ((L.ins && L.ins.list) || []).map(function (c) {
      var o = { id: c[0], f: c[1], state: c[2], start: c[3], end: c[4], origin: byId[c[5]] != null ? byId[c[5]] : -1,
        cth: c[6] || 0, sth: c[7] || 0, sys: [], corr: 0, supp: 0 };
      (c[8] || []).forEach(function (x) {
        var i = byId[x[0]];
        if (i == null) return;
        var r = { i: i, cp: +x[1] || 0, cs: +x[2] || 0, sp: +x[3] || 0, ss: +x[4] || 0 };
        if (r.cp >= 100) o.corr++;
        if (r.sp >= 100) o.supp++;
        o.sys.push(r);
      });
      o.sys.sort(function (a, b) { return b.cs - a.cs || b.cp - a.cp || a.ss - b.ss; });
      return o;
    }).filter(function (o) {   // running campaigns, and the result of one that ended in the last week
      return o.state === 0 || (o.end && Date.now() - Date.parse(o.end) < 7 * 86400000);
    }).sort(function (a, b) { return a.state - b.state || PIRATES.indexOf(a.f) - PIRATES.indexOf(b.f); });
    insList.forEach(function (o) {
      if (o.state === 0) o.sys.forEach(function (r) { S[r.i].ins = { c: o, cp: r.cp, cs: r.cs, sp: r.sp, ss: r.ss }; });
    });
  }
  function insPct(v) { return v >= 100 ? '100%' : Math.floor(v) + '%'; }
  function insStageText(x) { return t('ins.stage', x.cs, insPct(x.cp), x.ss, insPct(x.sp)); }
  function shortNum(v) {
    var l = LOCALE[lang] || 'en-US', f = NUMF['k1' + l] || (NUMF['k1' + l] = new Intl.NumberFormat(l, { maximumFractionDigits: 1 }));
    v = +v || 0;
    return v >= 1e6 ? f.format(v / 1e6) + 'M' : v >= 1e4 ? f.format(v / 1e3) + 'K' : num(v);
  }
  function segHtml(attr, cur, opts) {
    return '<div class="seg" role="radiogroup">' + opts.map(function (o) {
      return '<button type="button" role="radio" data-' + attr + '="' + o[0] + '" aria-checked="' + (cur === o[0]) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function perSeg() { return segHtml('fwper', state.fwPer, [['y', t('fw.perY')], ['w', t('fw.perW')]]); }
  // warzone totals per faction (ESI /fw/stats): occupied systems, pilots, kills and VP for yesterday or last week
  function fwBoardHtml(factions) {
    var st = L.fws && L.fws.f, y = state.fwPer === 'y';
    if (!st) return '';
    var row = function (f) {
      var v = st[f];
      if (!v) return '';
      return '<tr><th scope="row"><span class="sw-inline" style="background:' + milColor(f) + '"></span>' + esc(factionName(f)) + '</th>' +
        '<td>' + num(v[0]) + '</td><td>' + num(v[1]) + '</td><td>' + num(y ? v[2] : v[3]) + '</td><td>' + shortNum(y ? v[4] : v[5]) + '</td></tr>';
    };
    return '<div class="tbl-wrap"><table class="fw-board"><thead><tr><th></th><th>' + esc(t('fw.cSys')) + '</th><th>' + esc(t('fw.cPil')) + '</th><th>' +
      esc(t('fw.cKills')) + '</th><th>' + esc(t('fw.cVp')) + '</th></tr></thead>' +
      factions.map(function (p) { return '<tbody>' + p.map(row).join('') + '</tbody>'; }).join('') + '</table></div>';
  }
  // militia corporations, top 5 by kills and by VP (ESI /fw/leaderboards/corporations)
  function fwCorpsHtml() {
    var lb = L.fwlb, y = state.fwPer === 'y';
    if (!lb || !lb.c) return '';
    var list = function (key, isK) {
      var rows = (lb[key] || []).filter(function (r) { return lb.c[r[0]]; }).slice(0, 5);
      if (!rows.length) return '<p class="note">-</p>';
      return '<ol class="top-list">' + rows.map(function (r) {
        var c = lb.c[r[0]];
        return '<li><span class="sw-inline" style="background:' + milColor(c[2]) + '"' + (c[2] ? ' title="' + esc(factionName(c[2])) + '"' : '') + '></span>' +
          zk('corporation', c[0], c[1]) + '<span class="v">' + (isK ? num(r[1]) : shortNum(r[1])) + '</span></li>';
      }).join('') + '</ol>';
    };
    return '<div class="fw-corps"><div><h4>' + esc(t('fw.cKills')) + '</h4>' + list(y ? 'ky' : 'kw', true) + '</div>' +
      '<div><h4>' + esc(t('fw.cVp')) + '</h4>' + list(y ? 'vy' : 'vw', false) + '</div></div>';
  }
  function fightListHtml(sideOf) {
    if (!canRefresh()) return '';
    var list = Object.keys(fwFight).map(function (k) { return [+k, fightOf(+k)]; })
      .filter(function (e) { return e[1] && sideOf.some(function (f) { return e[1].sides[f]; }); })
      .sort(function (a, b) { return (b[1].status === 'hot') - (a[1].status === 'hot') || b[1].n - a[1].n || b[1].last - a[1].last; });
    if (!list.length) return '<p class="note">' + esc(feedEmpty('fw')) + '</p>';
    return '<ol class="top-list fw-fights">' + list.slice(0, 8).map(function (e) {
      var x = e[1];
      return '<li' + (x.status === 'hot' ? ' class="hot"' : '') + '>' + sidesHtml(x) + link(e[0]) + ' <span class="note">' + esc(agoText(x.last)) + '</span>' +
        '<span class="v">' + esc(t('fw.kills', x.n)) + '</span></li>';
    }).join('') + '</ol>';
  }
  // FW mode, legend: what the colours mean; the rest is in the faction warfare window (renderFw)
  function fwLegend() {
    var occ = {};
    S.forEach(function (x) { if (x.fwx) occ[x.fwx[0]] = (occ[x.fwx[0]] || 0) + 1; });
    return '<div class="legend-rows">' + FW_ORDER.map(function (f) {
      return '<div class="legend-row"><span class="sw" style="background:' + FWC[f] + '"></span>' + esc(factionName(f)) + '<span class="ct">' + num(occ[f] || 0) + '</span></div>';
    }).join('') + '</div>' + qTip(t('fwNote'));
  }
  function fwPanel() {
    var hot = [], moved = [];
    S.forEach(function (x) {
      if (!x.fwx) return;
      if (fwBp(x.fwx) > 0) hot.push(x);
      if (x.fwd) moved.push(x);
    });
    hot.sort(function (a, b) { return fwBp(b.fwx) - fwBp(a.fwx); });
    moved.sort(function (a, b) { return Math.abs(b.fwd) - Math.abs(a.fwd); });
    var h = '';
    if (canRefresh()) h += foldHtml('fw-fights', esc(t('fw.fights')) + ' <span class="h-sub">' + esc(t('fw.fightsSub')) + '</span>', fightListHtml(FW_ORDER));
    h += foldHtml('fw-moves', esc(t('fw.moves')) + (fwBase ? ' <span class="h-sub">' + esc(t('fw.since', when(fwBase.at))) + '</span>' : ''),
      !fwBase ? '<p class="note">' + esc(t('fw.movesWait')) + '</p>' : moved.length ? '<ol class="top-list">' + moved.slice(0, 8).map(function (x) {
        return '<li><span class="sw-inline" style="background:' + FWC[x.fwx[0]] + '"></span>' + link(x.i) + ' ' + fwDeltaHtml(x) + '<span class="v">' + bpText(fwBp(x.fwx)) + '</span></li>';
      }).join('') + '</ol>' : '<p class="note">' + esc(t('fw.movesNone')) + '</p>');
    if (hot.length) h += foldHtml('fw-hot', esc(t('fwHot')), '<ol class="top-list">' + hot.slice(0, 8).map(function (x) {
      return '<li><span class="sw-inline" style="background:' + FWC[x.fwx[0]] + '"></span>' + link(x.i) + ' <span class="note">' + esc(t('fwSt' + x.fwx[2])) + '</span><span class="v">' + bpText(fwBp(x.fwx)) + '</span></li>';
    }).join('') + '</ol>');
    if (L.fws || L.fwlb) {
      h += foldHtml('fw-board', esc(t('fw.board')), perSeg() + fwBoardHtml(FW_FRONTS));
      if (L.fwlb) h += foldHtml('fw-corps', esc(t('fw.corps')), fwCorpsHtml());
      h += qTip(t('fw.boardNote', when((L.fws && L.fws.at) || (L.fwlb && L.fwlb.at) || '')));
    }
    return h;
  }
  function insLegend() {
    return '<div class="legend-rows"><div class="legend-row"><span class="sw" style="background:' + INS_CORR + '"></span>' + esc(t('ins.corr')) + '</div>' +
      '<div class="legend-row"><span class="sw ring-only" style="border-color:' + INS_SUPP + '"></span>' + esc(t('ins.supp')) + '</div>' +
      '<div class="legend-row"><span class="sw diamond" style="border-color:' + INS_CORR + '"></span>' + esc(t('ins.fob')) + '</div></div>' +
      qTip(t('ins.note', L.ins && L.ins.at ? when(L.ins.at) : '-'));
  }
  function insPanel() {
    var h = '';
    if (!insList.length) h += '<p class="note">' + esc(t(L.ins ? 'ins.none' : 'ins.noData')) + '</p>';
    insList.forEach(function (c) {
      var head = '<span class="sw-inline" style="background:' + INS_CORR + '"></span>' + esc(factionName(c.f)) + ' <span class="h-sub">' +
        esc(c.state === 0 ? t('ins.started', when(c.start)) : t('ins.st' + c.state)) + '</span>', b = '';
      if (c.origin >= 0) b += '<div class="note">' + esc(t('ins.fob')) + ' ' + link(c.origin) + '</div>';
      b += '<div class="dist ins-prog"><span>' + esc(t('ins.corrDone')) + '</span><span class="dbar" style="background:' + INS_CORR + ';width:' + Math.min(100, Math.max(3, 100 * c.corr / (c.cth || 1))) + '%"></span><span class="v">' + c.corr + ' / ' + c.cth + '</span>' +
        '<span>' + esc(t('ins.suppDone')) + '</span><span class="dbar" style="background:' + INS_SUPP + ';width:' + Math.min(100, Math.max(3, 100 * c.supp / (c.sth || 1))) + '%"></span><span class="v">' + c.supp + ' / ' + c.sth + '</span></div>';
      b += '<ol class="top-list ins-sys">' + c.sys.map(function (x) {
        return '<li>' + link(x.i) + (x.i === c.origin ? ' <span class="chip">' + esc(t('ins.fobShort')) + '</span>' : '') +
          (insBubble(S[x.i]) ? ' <span class="chip ins-bchip" title="' + esc(t('ins.bubble')) + '">' + esc(t('ins.bubbleShort')) + '</span>' : '') + '<span class="v ins-v" title="' + esc(insStageText(x)) + '">' + esc(t('ins.stageShort', x.cs, x.ss)) + '</span></li>';
      }).join('') + '</ol>';
      h += '<div class="ins-camp">' + foldHtml('ins-' + c.f + '-' + c.start, head, b) + '</div>';
    });
    if (canRefresh()) h += foldHtml('ins-fights', esc(t('ins.fights')) + ' <span class="h-sub">' + esc(t('fw.fightsSub')) + '</span>', fightListHtml(PIRATES));
    if (L.fws && L.fws.f) h += foldHtml('ins-militia', esc(t('ins.militia')), perSeg() + fwBoardHtml([PIRATES]));
    return h;
  }
  function fwViewSeg() { return segHtml('fwview', state.fwView, [['occ', t('fw.vOcc')], ['ins', t('fw.vIns')]]); }
  function cfSeg(cur) {
    var name = { occ: t('fw.vOcc'), ins: t('fw.vIns'), inc: t('inc.title'), sov: t('cf.sov') };
    return segHtml('cftab', cur, cfTabs().map(function (k) { return [k, name[k]]; }));
  }
  // faction warfare window: occupancy (fights, VP, contested systems, warzone totals, corporations) or insurgencies
  function renderFw() {
    var box = $('fwBox');
    if (!box) return;
    var ins = insList.filter(function (c) { return c.state === 0; }).length, fights = 0;
    Object.keys(fwFight).forEach(function (k) { var x = fightOf(+k); if (x && x.status === 'hot') fights++; });
    if (!fwOn()) { fights = 0; ins = 0; }
    $('fwSum').textContent = [fights ? t('fw.sumFights', fights) : '', ins ? t('fw.sumIns', ins) : '', incs.length ? t('inc.sum', incs.length) : '',
      camps.length ? t('cf.sumSov', camps.length) : ''].filter(Boolean).join(' · ');
    var tab = cfTab();
    box.innerHTML = cfSeg(tab) + (tab === 'inc' ? incPanel() : tab === 'sov' ? sovPanel() :
      (state.mode !== 'fw' ? '<p class="note"><button type="button" class="link" data-fw-show>' + esc(t('fw.showMap')) + '</button></p>' : '') +
      (tab === 'ins' ? insPanel() : fwPanel()));
  }
  // ---------- gate camps and ganks (zKillboard's live feed, app/killfeed.js; last hour) ----------
  // gate kill = the location is a stargate and the kill is within 300 km of it (positions from data/gates.js)
  // red = 2+ on one gate in 30 min or 4+ attackers in 15 min, shown map-wide; amber = any gate kill this hour,
  // shown from 2.5x zoom, on routes and for the selected system
  var CAMP_TTL = 5 * 60000, gateRisk;
  var gateCamp = {}, gcTimer = 0, sgInfo = {}, gatesP = null;
  // ganks, highsec only (WCFeed.ganks): red = one in the last 15 min or 2+ in 30 min, map-wide; amber = any this hour
  var gankBy = {};
  function campable(s) { return s.ds < 0.5 && !s.poch; }
  function gankable(s) { return s.ds >= 0.5 && !s.poch; }
  function feedState() { return window.WCFeed ? window.WCFeed.status() : { at: 0, since: 0, filling: false, err: '' }; }
  function feedCover() { return feedState().cover || 0; }
  function feedErr(f, fmt) {
    if (!f.on) return t('fr.feedOff');
    if (f.err) {
      if (!f.until) return t('gc.err');
      return t(f.err === 'blocked' ? 'gc.blocked' : f.err === 'busy' ? 'gc.busy' : 'gc.errAt', fmt(f.until));
    }
    if (f.stale) return t('fr.feedStale', fmt(f.checkedAt));
    if (f.syncing || !f.checkedAt) return t('fr.feedSync');
    return '';
  }
  function feedEmpty(kind) {
    var f = feedState(), cover = f.cover || 0;
    return feedErr(f, hhmmLocal) || (cover < 60 ? t(kind + '.noneSoFar', cover) : t(kind + '.none'));
  }
  function feedSummary(f) {
    var problem = feedErr(f, hm);
    if (!f.on || !f.checkedAt || f.stale && !f.err) return problem;
    return (problem ? problem + ' · ' : '') + t('fr.feedVal', hm(f.checkedAt, true), f.cover || 0);
  }
  function crabFeed(rows) {
    if (!rows) rows = window.WCFeed ? window.WCFeed.kills() : [];
    crabLive = window.WCLiveIntel.beacons(rows, byId, CRAB, Date.now());
    var max = 1;
    S.forEach(function (s) { if (s.cb || crabLive[s.i]) max = Math.max(max, crabValue(s)); });
    killMax.crab = max;
  }
  function gcFeed() {
    var feed = window.WCFeed.snapshot(), intel = window.WCLiveIntel;
    gateCamp = intel.gates(feed.rows, byId);
    gankBy = intel.ganks(feed.ganks, byId);
    fwFight = intel.militia(feed.fw, byId);
    crabFeed(feed.kills);
    gcChanged(-1);
  }
  function loadGates() {   // stargate positions and destinations, low/null only
    if (!gatesP) gatesP = (window.WC_GATES ? Promise.resolve() : loadScript('data/gates.js')).then(function () {
      var G = window.WC_GATES, g = (G && G.g) || [], u = (G && G.u) || 10000, id = 0;
      for (var n = 0; n + 4 < g.length; n += 5) { id += g[n]; sgInfo[id] = [30000000 + g[n + 1], g[n + 2] * u, g[n + 3] * u, g[n + 4] * u]; }
      gateRisk = window.WCGateRisk.create(sgInfo);   // loaded positions change which kills count
      gcChanged(-1);
    }, function () { gatesP = null; });
    return gatesP;
  }
  function campOf(i) {
    if (!campable(S[i])) return null;
    var f = feedState();
    if (!f.at && !gateCamp[i]) return null;
    var m = gateRisk.camps(gateCamp[i], Date.now());
    return { at: f.at, gates: m.gates, status: m.status, sb: m.sb, bubble: m.bubble };
  }
  function gankOf(i) {
    if (!gankable(S[i])) return null;
    var f = feedState();
    if (!f.at && !gankBy[i]) return null;
    var m = gateRisk.ganks(gankBy[i], Date.now());
    return { at: f.at, list: m.list, status: m.status };
  }
  // zKillboard load: after 15 min without input the feed waits 30 s at its head instead of 8 s; after an hour, and while
  // the market view is open, it stops until the next input. Alerts that need the feed keep the usual pace.
  var lastInput = Date.now(), IDLE_SLOW = 15 * 60000, IDLE_STOP = 60 * 60000, feedReady = false;
  function idleMs() { return Date.now() - lastInput; }
  function feedWait() { return idleMs() > IDLE_SLOW && !liveBackground() ? 30000 : 0; }
  function feedQuiet() { return (curView === 'mkt' || idleMs() > IDLE_STOP) && !liveBackground(); }
  function feedInput() {
    var was = idleMs() > IDLE_SLOW;
    lastInput = Date.now();
    if (was) { gcRun(); if (window.WCFeed) window.WCFeed.poke(); }
  }
  function gcRun() {   // the feed runs while the layer is on; usual danger for the route systems
    if (!window.WCFeed) return;
    if (!(state.layers.gatecamp || alertWatch() || fwWatch() || liveFeed() || compactOn()) || !canRefresh() || feedQuiet()) { window.WCFeed.stop(); return; }
    loadGates();
    window.WCFeed.start();
    if (!document.hidden) hourRun(Array.from(routeSet()).filter(function (i) { return campable(S[i]); }));
  }
  function gcCount() {   // red camps found so far, on the layer button
    var el = $('gcCount'), n = 0;
    if (!el) return;
    if (state.layers.gatecamp) {
      Object.keys(gateCamp).forEach(function (k) { var c = campOf(+k); if (c && c.status === 'camp') n++; });
      Object.keys(gankBy).forEach(function (k) { var g = gankOf(+k); if (g && g.status === 'gank') n++; });
    }
    el.textContent = n; el.hidden = !n;
  }
  /* Feed updates come once per killmail (twice a second while the past hour fills in); the map, the cards and the
     fight list are worked out again at most every GC_FEED_GAP. In a hidden tab only the alerts are checked;
     the rest is drawn once when the tab is shown again. */
  var gcFeedT = 0, gcFeedAt = 0, GC_FEED_GAP = 2000, gcHidden = false;
  function gcFeedSoon() {
    if (gcFeedT) return;
    gcFeedT = setTimeout(function () { gcFeedT = 0; gcFeedAt = Date.now(); gcFeed(); }, Math.max(0, gcFeedAt + GC_FEED_GAP - Date.now()));
  }
  function gcShown() {
    if (!document.hidden && gcHidden) { gcHidden = false; renderWar(); gcChanged(-1); }
  }
  function gcChanged(i) {
    clearTimeout(gcTimer);
    gcTimer = setTimeout(function () {
      if (document.hidden) { alertCheck(); warUpdate(); compactDraw(); gcHidden = true; return; }
      gcCount();
      alertCheck();
      warUpdate();
      if (state.mode === 'fw') renderLegend();
      renderFw();
      renderMeasure(state.cp); renderJf();
      if (i === state.sel || i < 0) renderInfo();
      draw(); compactDraw();
    }, 150);
  }
  // ---------- bookmark alerts: one notice when a bookmarked system turns red (gate camp or gank) ----------
  // runs the feed for bookmarked systems even with the layer off, and in a hidden tab (WCFeed background option)
  var intelAlerts = window.WCIntelAlerts.create();
  var alertOn = false, alertLog = [], alertTimer = 0;
  function alertWatch() {
    return alertOn && canRefresh() && bmList().some(function (m) { return campable(S[m.i]) || gankable(S[m.i]) || (fwOn() && !!S[m.i].fwx); });
  }
  // kinds per bookmark: camp or gank, a militia fight in the last 15 min, vulnerable FW system; each new kind alerts once
  function alertCheck() {
    if (!alertOn) { intelAlerts.resetBookmarks(); return; }
    var feed = feedState(), partial = !feed.on || feed.err || feed.stale || feed.syncing || feed.cover < 30;
    var entries = bmList().map(function (m) {
      var s = S[m.i], fw = fwOn() && !!s.fwx;
      return { id: s.id, i: m.i, c: campOf(m.i), g: gankOf(m.i), f: fw ? fightOf(m.i) : null, vulnerable: fw && s.fwx[2] === 2 };
    });
    intelAlerts.bookmarks(entries, Date.now(), partial).forEach(function (x) {
      var e = x.entry;
      alertFire(e.i, x.kind, e.c, e.g, e.f);
    });
  }
  function alertBody(kind, c, g, f) {
    if (kind === 'fight') return t('fw.fightRow') + ': ' + t('fw.line', f.n, agoText(f.last), iskShort(f.isk));
    if (kind === 'camp') {
      var hot = c.gates.filter(function (x) { return x.hot; })[0] || c.gates[0];
      return t('gc.row') + ': ' + t('gc.line', gateName(hot.sg), hot.n, agoText(hot.last), hot.att);
    }
    var x = g.list[0];
    return t('gk.row') + ': ' + iskShort(x.isk) + ' · ' + t('gk.line', agoText(x.t), x.att);
  }
  function alertFire(i, kind, c, g, f) {
    var title = nm(S[i]) + ' · ' + t({ camp: 'gc.camp', gank: 'gk.row', fight: 'fw.fightRow', vuln: 'fw.vulnAlert' }[kind]),
      body = kind === 'vuln' ? t('fwOcc') + ': ' + factionName(S[i].fwx[0]) + ' · ' + bpText(fwBp(S[i].fwx)) : alertBody(kind, c, g, f);
    notify({ key: 'bm:' + S[i].id, eventId: kind, i: i, title: title, body: body });
  }
  // Keep private prices in this page only. Separate the short-lived cards from the
  // history so a burst of orders cannot evict a camp warning or a server notice.
  var ORDER_HISTORY_MAX = 100, ORDER_TTL = 5000, orderHistory = [], orderCards = [], orderPaint = 0;
  function clearOrderHistory() {
    orderHistory = [];
    var dlg = $('orderHistory');
    if (dlg) dlg.close();
    if (orderCards.length) { orderCards = []; renderAlerts(); }
  }
  function orderRows() {
    return orderHistory.length ? orderHistory.map(function (a) {
      return '<li><span>' + esc(fightWhen(a.at)) + ' · ' + esc(a.place) + '</span><b>' + esc(a.title) + '</b>' +
        esc(a.body) + '</li>';
    }).join('') : '<li>' + esc(t('mine.noneYet')) + '</li>';
  }
  function showOrderHistory() {
    if ($('orderHistory')) return;
    var dlg = document.createElement('dialog');
    dlg.id = 'orderHistory'; dlg.setAttribute('aria-labelledby', 'orderHistoryTitle');
    dlg.innerHTML = '<header><b id="orderHistoryTitle">' + esc(t('mine.history')) + '</b>' +
      '<button type="button" class="alert-x" aria-label="' + esc(t('close')) + '">×</button></header>' +
      '<p>' + esc(t('mine.historyHint', ORDER_HISTORY_MAX)) + '</p><ol tabindex="0">' + orderRows() + '</ol>';
    document.body.appendChild(dlg);
    dlg.querySelector('button').onclick = function () { dlg.close(); };
    dlg.onclose = function () { dlg.remove(); };
    dlg.showModal();
    if (orderCards.length) { orderCards = []; renderAlerts(); }
  }
  function recordOrderAlert(a) {
    var dlg = $('orderHistory');
    // Independent buy, sell and station prices stay distinct in history, but
    // a given item only needs one card. Never replay a queue of hidden cards.
    if (orderHistory.some(function (x) { return x.key === a.key && a.at - x.at < ORDER_TTL && x.body === a.body; })) return;
    orderHistory.unshift(a);
    orderHistory.length = Math.min(orderHistory.length, ORDER_HISTORY_MAX);
    if (!dlg || !dlg.open) {
      a.ttl = ORDER_TTL;
      orderCards = [a].concat(orderCards.filter(function (x) { return x.orderType !== a.orderType; })).slice(0, ORDER_HISTORY_MAX);
    }
    // Several market requests can finish together. Paint their results once.
    if (!orderPaint) orderPaint = setTimeout(function () {
      orderPaint = 0;
      var list = document.querySelector('#orderHistory ol');
      if (list) list.innerHTML = orderRows();
      renderAlerts();
    }, 50);
  }
  function renderAlerts() {
    var box = $('alertBox'), now = Date.now();
    if (!box) {
      box = document.createElement('div'); box.id = 'alertBox'; box.className = 'alert-box'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
      box.addEventListener('click', function (e) {
        var x = e.target.closest('[data-al-x]'), go = e.target.closest('[data-al-go]');
        if (e.target.closest('[data-order-close]')) { orderCards = []; renderAlerts(); return; }
        if (go && go.hasAttribute('data-order-history')) { showOrderHistory(); return; }
        if (x) {
          orderCards = orderCards.filter(function (a) { return a.key !== x.dataset.alX; });
          alertLog = alertLog.filter(function (a) { return a.key !== x.dataset.alX; });
          renderAlerts(); return;
        }
        if (go) goAlert(alertLog.filter(function (a) { return a.key === go.dataset.alKey; })[0]);
      });
    }
    alertLog = alertLog.filter(function (a) { return !a.ttl || now - a.at < a.ttl; });
    var bar = document.querySelector('.bar');   // just below the header on wide screens
    box.style.top = bar && window.innerWidth > 860 ? Math.round(bar.getBoundingClientRect().bottom + 8) + 'px' : '';
    orderCards = orderCards.filter(function (a) { return now - a.at < a.ttl; });
    var slots = Math.max(0, (window.innerWidth <= 860 ? 2 : 4) - alertLog.length);
    var grouped = orderCards.length > slots;
    var visible = alertLog.concat(orderCards.slice(0, grouped ? Math.min(1, slots) : slots));
    box.hidden = !visible.length;
    box.innerHTML = visible.map(function (a) {
      var more = a.orderType && grouped ? '<em class="al-more">' + esc(t('mine.more', orderCards.length - 1)) + '</em>' : '';
      return '<div class="alert-item' + (a.good ? ' good' : a.quiet ? ' quiet' : '') + '"><button type="button" class="alert-go" data-al-go ' +
        (a.orderType ? 'data-order-history aria-haspopup="dialog" ' : '') + 'data-al-key="' + esc(a.key) + '"><span class="al-head"><b>' + esc(a.title) + '</b>' + (a.tag ? '<em class="al-tag">' + esc(a.tag) + '</em>' : more) + '</span>' +
        '<span class="al-body">' + esc(a.body) + '</span></button>' +
        '<button type="button" class="alert-x" ' + (more ? 'data-order-close ' : '') + 'data-al-x="' + esc(a.key) + '" aria-label="' + esc(t('close')) + '">×</button></div>';
    }).join('');
    var next = alertLog.concat(orderCards).filter(function (a) { return a.ttl; }).map(function (a) { return a.at + a.ttl - now; }).sort(function (a, b) { return a - b; })[0];
    clearTimeout(alertTimer);
    if (next != null) alertTimer = setTimeout(renderAlerts, Math.max(1, next));
  }
  function setAlert(on) {
    alertOn = !!on; save('bmAlert', alertOn);
    if (alertOn) askNotify();
    else { alertLog = alertLog.filter(function (a) { return a.key.indexOf('bm:') !== 0; }); renderAlerts(); }
    intelAlerts.resetBookmarks();
    gcRun(); alertCheck(); renderBm();
  }
  function alertNote() {
    var perm = 'Notification' in window ? Notification.permission : 'denied';
    return t('al.note') + (alertOn && perm !== 'granted' ? ' ' + t('al.inPage') : '');
  }
  // ---------- live kills, fights, roaming gangs and tracking (WCFeed.kills / hits, app/livewar.js) ----------
  // Layer: every player kill of the last hour as one dot per system (size by ISK, red while fresh), a ring on new
  // arrivals, fights ringed with their ship count, gang trails in time order. Tracked names draw whatever the layer.
  var BIG_KILL = 20e9, BIG_LIST = 1e9, FIGHT_SHIPS = [10, 20, 30, 50, 100, 200], FIGHT_ISK = [5e9, 10e9, 20e9, 50e9, 100e9, 300e9], GANG_SHOW = 10, GANG_RECENT = 30 * 60000, NEAR_JUMPS = 3;
  var FOLLOW_ALL = 200, FOLLOW_COOL = 5 * 60000, FLASH_MS = 1600, TRAIL_MAX = 8;
  var HUGE_FIGHT = 100e9, HUGE_FPS_MS = 125, hugeTimer = 0;   // fights over 100B ISK glitter (redrawn 8 times a second)
  var GANGC = ['#4fc3f7', '#ffb74d', '#ce93d8', '#81c784', '#f48fb1', '#fff176', '#4db6ac', '#9fa8da', '#ff8a65', '#c5e1a5'];
  var FOLLOWC = '#59c3ff', FOLLOW_PAL = ['#59c3ff', '#ffb74d', '#81c784', '#f48fb1', '#fff176', '#ce93d8', '#4db6ac', '#ff8a65'];
  function hexColor(c) { return /^#[0-9a-f]{6}$/i.test(c) ? String(c).toLowerCase() : ''; }
  function nextFollowColor() {   // first palette colour nobody uses yet
    var used = follows.map(function (f) { return f.c; });
    return FOLLOW_PAL.filter(function (c) { return used.indexOf(c) < 0; })[0] || FOLLOW_PAL[follows.length % FOLLOW_PAL.length];
  }
  var war = { fights: [], gangs: [], bySys: {}, big: [], at: 0 }, warTimer = 0, warLast = 0, flash = {};
  var follows = [], followSet = null, followAlert = false, fightAlert = false, fightMin = { s: 30, i: 20e9 };
  var ISK_UNIT = { ja: [1e8, '億'], ru: [1e9, ' млрд'], de: [1e9, ' Mrd.'], es: [1e6, ' M'], fr: [1e9, ' Md'] };
  function iskAmount(v) {   // threshold label in the language's own unit, without "ISK"
    var u = ISK_UNIT[lang] || [1e9, 'B'];
    return num(Math.round(v / u[0])) + u[1];
  }
  var esiNames = {}, nameWait = {}, nameBusy = false, nameTimer = 0, namesSaveT = 0, namesHook = false, shipsP = null, shipN = null;
  var NAME_GATHER_MS = 400, NAME_RETRY_MS = 300000;
  var liveTab = 'fights', gangSel = 0, fightOpen = null, gangOpen = 0;   // fightOpen: killmail ids of the unfolded fight
  function liveOn() { return canRefresh() && !!window.WCFeed && !!window.WCWar; }
  function liveFeed() { return nearWatch() || (liveOn() && (state.layers.kills || fightAlert || crabOn())) || followWatch(); }   // runs the feed
  function liveRows() { return liveOn() && (nearWatch() || state.layers.kills || fightAlert || !uiOff.has('card:live') || crabOn()); }   // keeps every kill row
  function followWatch() { return liveOn() && follows.length > 0; }
  function liveBackground() { return compactOn() || nearWatch() || alertWatch() || (followAlert && followWatch()) || (fightAlert && liveOn()); }

  // names: alliances from the live data, the rest from ESI /universe/names (cached in wcmap:names)
  function nameFor(id) {
    if (!id) return '';
    if (esiNames[id]) return esiNames[id].n;
    var a = allyObj(id);
    return a ? a.name : '#' + id;
  }
  var FO_KINDS = ['character', 'corporation', 'alliance'];
  // members: a wider range, more names, tracking alerts kept to a range (app/intel-alerts.js). What was saved counts only up
  // to what the reader has now, and names already tracked stay when a membership ends
  var nearRange = 3, foRange = 0;
  function perks() { var A = window.WCSSO; return window.WCIntelAlerts.perks(A && A.member && canRefresh() ? A.member() : false); }
  function nearJumps() { return Math.min(nearRange, perks().near); }
  function followRange() { var P = perks(); return P.far && foRange ? Math.min(foRange, P.near) : 0; }
  function rangeOptions(el, cur, any, most) {
    if (!el || document.activeElement === el) return;
    el.innerHTML = (any ? '<option value="0"' + (cur ? '' : ' selected') + '>' + esc(t('near.any')) + '</option>' : '') + window.WCIntelAlerts.RANGES.map(function (n) {
      return '<option value="' + n + '"' + (n === cur ? ' selected' : '') + (n <= most ? '>' + esc(t('near.in', n)) : ' disabled>' + esc(t('near.in', n) + ' · ' + (n <= window.WCIntelAlerts.PERKS[1].near ? 'Ruby' : 'Obsidian'))) + '</option>';
    }).join('');
  }
  function renderPerks() {
    var P = perks();
    rangeOptions($('nearRange'), nearJumps(), false, P.near);
    rangeOptions($('foRange'), followRange(), true, P.far ? P.near : 0);
    ['foManyIn', 'foManyGo', 'foManyCopy'].forEach(function (id) { if ($(id)) $(id).disabled = !P.many; });
    if ($('foManyNote')) $('foManyNote').hidden = P.many;
  }
  function kindOf(id) {
    var c = esiNames[id] && esiNames[id].c;
    return FO_KINDS.indexOf(c) >= 0 ? c : allyObj(id) ? 'alliance' : '';
  }
  function needNames(ids) {
    var now = Date.now(), add = false;
    ids.forEach(function (id) { if (id && !esiNames[id] && !allyObj(id) && !(nameWait[id] > now)) { nameWait[id] = 0; add = true; } });
    if (add && !nameTimer) nameTimer = setTimeout(nameRun, NAME_GATHER_MS);   // ids asked for within this time go in one call
  }
  function nameRun() {
    nameTimer = 0;
    if (nameBusy) return;
    var ids = Object.keys(nameWait).filter(function (k) { return !nameWait[k]; }).map(Number).slice(0, 1000);
    if (!ids.length) return;
    nameBusy = true;
    var mark = function (list, ms) { list.forEach(function (id) { nameWait[id] = Date.now() + ms; }); };
    var got = 0;
    var ask = function (list) {
      return namesAsk(list, function (x) { esiNames[x.id] = { n: x.name, c: x.category }; delete nameWait[x.id]; got++; },
        function (bad) { mark(bad, 3600000); }, function (later) { mark(later, NAME_RETRY_MS); });
    };
    ask(ids).then(function () {
      nameBusy = false;
      mark(ids.filter(function (id) { return nameWait[id] === 0; }), 3600000);   // left out of a good answer: not asked again for an hour
      if (got) {
        namesSaveSoon();
        renderLive(); renderFollow(); renderLivePop(); draw(); kmNamesCame();
      }
      if (Object.keys(nameWait).some(function (k) { return !nameWait[k]; })) nameTimer = setTimeout(nameRun, 300);
    });
  }
  /* /universe/names for up to 1000 ids. ESI fails the whole call with 404 when one id is unknown, so only a 404
     splits the list until the bad id is alone (bad(list)); any other failure (offline, 5xx, error limit) gives
     the whole list back once (later(list)) instead of turning one outage into hundreds of calls. */
  function namesAsk(list, each, bad, later) {
    return esiPost('/universe/names', list).then(function (rs) { (rs || []).forEach(each); }, function (err) {
      if (!err || err.status !== 404) { if (later) later(list); return null; }
      if (list.length < 2) { if (bad) bad(list); return null; }
      var h = Math.ceil(list.length / 2);
      return namesAsk(list.slice(0, h), each, bad, later).then(function () { return namesAsk(list.slice(h), each, bad, later); });
    });
  }
  // wcmap:names (up to 4000 names) is written at most every 5 s and when the page goes away, not after every answer
  function namesSaveSoon() {
    if (!namesSaveT) namesSaveT = setTimeout(namesSaveNow, 5000);
    if (!namesHook) { namesHook = true; window.addEventListener('pagehide', namesSaveNow); }
  }
  function namesSaveNow() {
    if (!namesSaveT) return;
    clearTimeout(namesSaveT); namesSaveT = 0;
    var keep = {}, keys = Object.keys(esiNames).slice(-4000);
    keys.forEach(function (k) { keep[k] = esiNames[k]; });
    esiNames = keep; save('names', esiNames);
  }
  // ship names from data/ships.js (SDE, loaded when first needed); other types by their ESI name
  function loadShips() {
    if (!shipsP) shipsP = (window.WC_SHIPS ? Promise.resolve() : loadScript('data/ships.js')).then(function () {
      var D = window.WC_SHIPS;
      shipN = {};
      if (D) D.t.forEach(function (r) { shipN[r[0]] = r; });
      renderLive(); renderFollow(); renderLivePop(); kmNamesCame();
    }, function () { shipsP = null; });
    return shipsP;
  }
  function typeName(id) {
    var r = shipN && shipN[id];
    if (r) return r[2 + LI[nl()]] || r[3];
    if (shipN && !esiNames[id]) needNames([id]);
    return esiNames[id] ? esiNames[id].n : '#' + id;
  }
  // a ship's 16px icon, with the game's Tech II / faction corner mark when it has one (WCUtil.metaWrap)
  function shipIcon(id) {
    if (!id) return '';
    var im = '<img class="gk-ship" src="https://images.evetech.net/types/' + (+id) + '/icon?size=32" width="16" height="16" alt="" loading="lazy">';
    return window.WCUtil && window.WCUtil.metaWrap ? window.WCUtil.metaWrap(im, id, 16, 'gk') : im;
  }
  function kmLink(id, html) { return '<a class="zk" href="https://zkillboard.com/kill/' + (+id) + '/" target="_blank" rel="noopener" title="zKillboard">' + html + '</a>'; }
  function entLink(id, kind) {
    var k = kind || kindOf(id);
    return k ? zk(k, id, labelFor(id, k)) : esc(nameFor(id));
  }
  // "[TICK] Name" for corporations and alliances; tickers come from ESI one id at a time and are kept like the names
  var tickers = {}, tickWait = {}, tickKind = {}, tickBusy = 0, tickTimer = 0;
  function labelFor(id, kind) {
    var k = kind || kindOf(id), tk = k === 'alliance' || k === 'corporation' ? tickerOf(id, k) : '';
    return (tk ? '[' + tk + '] ' : '') + nameFor(id);
  }
  function tickerOf(id, k) {
    if (tickers[id]) return tickers[id];
    if (!(tickWait[id] > Date.now()) && tickWait[id] !== 0) { tickWait[id] = 0; tickKind[id] = k; setTimeout(tickRun, 0); }
    return '';
  }
  function tickRun() {
    var ids = Object.keys(tickWait).filter(function (k) { return tickWait[k] === 0; });
    while (tickBusy < 3 && ids.length) tickOne(+ids.shift());
  }
  function tickOne(id) {
    var k = tickKind[id] || kindOf(id);
    tickWait[id] = Date.now() + 3600000;
    if (k !== 'alliance' && k !== 'corporation') return;
    tickBusy++;
    window.WCNet.fetch(ESI_INTEL + '/' + (k === 'alliance' ? 'alliances' : 'corporations') + '/' + id + '/' + ESI_DATE).then(function (r) {
      if (!r.ok) throw new Error('ESI ' + r.status);
      return r.json();
    }).then(function (r) {
      var tk = r && typeof r.ticker === 'string' ? r.ticker.trim().slice(0, 5) : '';
      if (tk) { tickers[id] = tk; delete tickWait[id]; }
    }, function () { /* kept out for an hour */ }).then(function () {
      tickBusy--;
      tickRun();
      clearTimeout(tickTimer);
      tickTimer = setTimeout(function () {
        var keep = {}; Object.keys(tickers).slice(-4000).forEach(function (x) { keep[x] = tickers[x]; });
        tickers = keep; save('tickers', tickers);
        renderLive(); renderFollow(); renderLivePop(); draw();
      }, 400);
    });
  }

  // ---- recompute (from gcChanged, at most once a second) ----
  function warUpdate() {
    if (!liveOn()) { meNearCheck(); return; }
    var wait = warLast + 1000 - Date.now();
    if (wait > 0) { clearTimeout(warTimer); warTimer = setTimeout(warUpdate, wait); return; }
    warLast = Date.now();
    // fights read every kept kill (a fight longer than an hour keeps its start); the rest shows the last hour
    var now = Date.now(), cut = now - 3600000, all = window.WCFeed.kills(), rows = all.filter(function (r) { return r[2] >= cut; });
    var fresh = intelAlerts.arrivals(rows, now, feedState()), ids = [];
    war.bySys = {};
    war.big = [];
    rows.forEach(function (r) {
      var i = byId[r[3]];
      if (i == null) return;
      var b = war.bySys[i] = war.bySys[i] || { n: 0, isk: 0, last: 0 };
      b.n++; b.isk += r[5]; b.last = Math.max(b.last, r[2]);
      if (r[5] >= BIG_LIST) war.big.push(r);
      if (fresh.delete(r[1])) {
        flash[i] = performance.now();
        if (r[5] >= BIG_KILL && state.layers.kills) bigKillNote(r, i);
      }
    });
    war.big.sort(function (a, b) { return b[5] - a[5]; });
    var fights = window.WCWar.battles(all, now).filter(function (b) { return byId[b.sys] != null; });
    keepFolded(war.fights, fights, plates);
    draw(); // A throttled refresh can run after gcChanged has already painted.
    war.fights = fights;
    war.gangs = window.WCWar.gangs(rows, now, war.fights).filter(function (g) { return g.path.every(function (p) { return byId[p.sys] != null; }); });
    war.at = now;
    meNearCheck();   // include the new gang heads, even on the final update before a disconnect
    war.fights.slice(0, 12).forEach(function (b) { b.sides.forEach(function (s) { s.groups.slice(0, 8).forEach(function (g) { ids.push(g.id); }); }); });
    war.gangs.slice(0, 20).forEach(function (g) { g.groups.forEach(function (x) { ids.push(x[0]); }); });
    war.big.slice(0, 15).forEach(function (r) { ids.push(r[6][2] || r[6][1]); });
    needNames(ids);
    if (rows.length || follows.length) loadShips();
    fightAlerts(now);
    followAlerts(now);
    if (document.hidden) { gcHidden = true; return; }
    renderWar();
  }
  function renderWar() {
    renderLive(); renderFollow(); renderLivePop();
    var c = $('warCount'), n = war.fights.filter(function (b) { return b.active; }).length;
    if (c) { c.textContent = n; c.hidden = !(n && state.layers.kills); }
  }

  // ---- map ----
  function gangsShown() {
    var now = Date.now(), out = [];
    war.gangs.forEach(function (g, n) {
      if (g.id !== gangSel && (now - g.last > GANG_RECENT || out.length >= GANG_SHOW)) return;
      out.push({ g: g, color: GANGC[n % GANGC.length] });
    });
    return out;
  }
  // ---- fights ----
  // Backfilled kills can move a fight's start. Match by killmail, so a new fight in the same system still shows.
  function keepFolded(previous, fights, visible) {
    var tracked = new Map();
    previous.forEach(function (b) { if (b.folded) tracked.set(b.ids[b.ids.length - 1], { folded: true }); });
    // A click may arrive after the feed changes but before the next animation frame.
    (visible || []).forEach(function (pl) {
      var b = pl.fight;
      tracked.set(b.ids[b.ids.length - 1], { folded: b.folded, plate: pl });
    });
    if (!tracked.size) return;
    fights.forEach(function (b) {
      if (!b.active) return;
      b.ids.forEach(function (id) {
        var match = tracked.get(id);
        if (!match) return;
        if (match.folded) b.folded = true;
        if (match.plate) match.plate.fight = b;
      });
    });
  }
  function fightKey(b) { return b.sys + ':' + b.first; }
  // a fight stays unfolded by its killmails: its first kill moves back while the hour is still being read
  function fightIsOpen(b) { return !!fightOpen && b.ids.some(function (id) { return fightOpen[id]; }); }
  function openFight(b) { fightOpen = null; if (b) { fightOpen = {}; b.ids.forEach(function (id) { fightOpen[id] = 1; }); } }
  function sideNames(side, n) {
    var list = side.groups.slice(0, n).map(function (g) { return labelFor(g.id); });
    return list.join(', ') + (side.groups.length > n ? ' ' + t('war.moreG', side.groups.length - n) : '');
  }
  // a side's pilots: the largest attacker count seen per group, at least one when it lost a ship
  function sidePilots(sd) { return Math.max(sd.pilots, sd.lost ? 1 : 0); }
  // per side: pilots, ships lost and their value, so a small side that destroyed more does not read as the one that lost
  function sideTxt(sd) { return sd.lost ? t('war.side', sidePilots(sd), sd.lost, iskShort(sd.isk).replace(/ ISK$/, '')) : t('war.side0', sidePilots(sd)); }
  // sides are named Team A (sides[0]) and Team B (sides[1]) everywhere a fight is shown
  function team(n) { return t('war.team', n ? 'B' : 'A'); }
  // the ticker of a side's biggest group (its alliance or corporation), '' until ESI has it or when both sides share it
  function sideTick(sd) {
    var g = sd && sd.groups[0], k = g ? kindOf(g.id) : '';
    if (g && !k) needNames([g.id]);
    return k === 'alliance' || k === 'corporation' ? tickerOf(g.id, k) : '';
  }
  function teamTick(b, n) {
    var a = sideTick(b.sides[n]), o = sideTick(b.sides[1 - n]);
    return a && a !== o ? a : '';
  }
  // "A팀[CONDI] vs B팀[FRT]": the teams introduced by their biggest group
  function teamName(b, n) { var tk = teamTick(b, n); return team(n) + (tk ? (lang === 'ko' || lang === 'ja' ? '' : ' ') + '[' + tk + ']' : ''); }
  function fightTag(b) { return teamName(b, 0) + ' ' + t('war.vs') + ' ' + teamName(b, 1); }
  function teamTxt(b, n) { return team(n) + ' ' + sideTxt(b.sides[n]); }
  function warTag(b) { return teamTxt(b, 0) + ' ' + t('war.vs') + ' ' + teamTxt(b, 1); }
  // the map tag of a fight: the system name, then one row per team (team, pilots, losses, ISK), drawn by plate()
  // beside the system name on a fight tag: the sovereignty holder's ticker, else the security status in empire space
  function plateSub(s) {
    if (s.sov && s.sov.a) { var tk = tickerOf(s.sov.a.id, 'alliance'); return tk ? { text: '[' + tk + ']', color: alpha(P.ink, 0.72) } : null; }
    return s.ds > 0 ? { text: s.ds.toFixed(1), color: secColor(s.ds) } : null;
  }
  function hugeFight(b) { return b.active && b.isk >= HUGE_FIGHT; }
  function warRows(b, i) {
    return { i: i, fight: b, title: nm(S[i]), sub: plateSub(S[i]), gold: hugeFight(b), tag: t(b.gank ? 'war.gank' : 'war.fight'), rows: b.sides.map(function (sd, n) {
      return { color: n ? P.bad : P.accent, cells: [teamTick(b, n) ? '[' + teamTick(b, n) + ']' : team(n), t('war.pN', sidePilots(sd)),
        t('war.lN', sd.lost), sd.lost ? iskShort(sd.isk).replace(/ ISK$/, '') : ''] };
    }) };
  }
  // the team that destroyed more ships (the other team's losses), what it destroyed and what it lost
  function warSay(b) {
    var a = b.sides[0], c = b.sides[1];
    if (a.lost === c.lost) return t('war.sayEven', a.lost);
    var wi = a.lost < c.lost ? 0 : 1, w = b.sides[wi], l = b.sides[1 - wi];
    return w.lost ? t('war.say', team(wi), l.lost, w.lost) : t('war.sayClean', team(wi), l.lost);
  }
  // head-to-head board: pilots per side, ships destroyed in the middle, losses below, bar = share of ships lost
  function scoreHtml(b) {
    var lost = (b.sides[0].lost + b.sides[1].lost) || 1;
    var side = function (sd, n) {
      var p = sidePilots(sd);
      return '<div class="ws-side s' + n + '"><div class="ws-team">' + esc(team(n)) + '</div><div class="ws-n"><b>' + p + '</b>' + (lang === 'ko' || lang === 'ja' ? '' : ' ') + esc(t('war.pil', p)) + '</div>' +
        '<div class="ws-name">' + esc(sideNames(sd, 2)) + '</div><div class="ws-loss">' + esc(t('war.loss', sd.lost, iskShort(sd.isk))) + '</div></div>';
    };
    return '<div class="war-score">' + side(b.sides[0], 0) +
      '<div class="ws-mid"><span class="ws-vs">vs</span><b class="ws-boom">' + esc(t('war.boom', b.ships)) + '</b>' +
      '<span class="note">' + esc((b.pods ? t('war.pods', b.pods) + ' · ' : '') + iskShort(b.isk)) + '</span></div>' + side(b.sides[1], 1) +
      '<div class="ws-bar" title="' + esc(t('war.barTip')) + '"><span class="s0" style="width:' + Math.round(b.sides[0].lost / lost * 100) + '%"></span>' +
      '<span class="s1" style="width:' + Math.round(b.sides[1].lost / lost * 100) + '%"></span></div><p class="ws-say">' + esc(warSay(b)) + '</p></div>';
  }
  // the same hour on the battle-report sites that read zKillboard (/related/<system>/<YYYYMMDDHH00>)
  function brLinks(sid, start) {
    var tail = relatedUrl({ sys: sid, first: start }).replace(/^https:\/\/zkillboard\.com\/related\//, '');
    return ext(relatedUrl({ sys: sid, first: start }), t('pvp.zkill')) + ' · ' + ext('https://br.evetools.org/related/' + tail.replace(/\/$/, ''), 'EVE Tools BR') +
      ' · ' + ext('https://warbeacon.net/br/related/' + tail, 'WarBeacon BR');
  }
  // a fight report and the 3D replay straight from a fight here, from its killmails alone (no game logs needed)
  function warRepOk() { return utilOn && !!window.WCPvpReport && !!$('pvpCard') && !$('pvpCard').hidden; }
  function warRepBtns(b) {
    if (!warRepOk()) return '';
    var k = esc(fightKey(b));
    // the report only: its own green 3D button opens the replay for whoever wants it
    return '<button type="button" class="rp-btn war-rp" data-war-rep="' + k + '">' + esc(t('war.rep')) + '</button>';
  }
  function warByKey(k) { return war.fights.filter(function (b) { return fightKey(b) === k; })[0] || null; }
  function warRepClick(e) {
    var x = e.target.closest('[data-war-rep]');
    if (!x) return false;
    var b = warByKey(x.getAttribute('data-war-rep'));
    if (b) repWar(b);
    return true;
  }
  function relatedUrl(b) {
    var d = new Date(b.first), p = function (x) { return ('0' + x).slice(-2); };
    return 'https://zkillboard.com/related/' + b.sys + '/' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + '00/';
  }
  function warHtml(b) {
    var i = byId[b.sys], s = S[i], key = fightKey(b), open = fightIsOpen(b);
    if (open) openFight(b);
    var stateTxt = b.active ? t('war.on') + ' · ' + t('war.dur', Math.max(1, Math.round((b.last - b.first) / 60000))) : t('war.ended', agoText(b.last));
    var h = '<li class="war-item' + (b.active ? ' active' : '') + (hugeFight(b) ? ' huge' : '') + (open ? ' open' : '') + '"><div class="war-head">' + link(i) + ' ' + secBadge(s.ds) +
      ' <span class="note">' + esc(nm(regions[s.r])) + '</span>' + (b.gank ? '<span class="war-gank">' + esc(t('war.gank')) + '</span>' : '') +
      (hugeFight(b) ? '<span class="war-huge">' + esc(iskShort(b.isk)) + '</span>' : '') +
      '<span class="war-state">' + esc(stateTxt) + '</span></div>' +
      '<button type="button" class="war-line" data-war-open="' + esc(key) + '" aria-expanded="' + open + '" title="' + esc(t(open ? 'war.less' : 'war.more')) + '">' +
      '<span class="wl-s s0">' + esc(teamTxt(b, 0)) + '</span><span class="wl-vs">' + esc(t('war.vs')) + '</span><span class="wl-s s1">' + esc(teamTxt(b, 1)) + '</span></button>';
    if (open) {
      h += scoreHtml(b) + '<div class="war-acts">' + warRepBtns(b) + ext(relatedUrl(b), t('war.related')) + '</div>';
      h += b.sides.map(function (sd, n) {
        return '<div class="war-detail s' + n + '"><div class="wd-team">' + esc(team(n)) + '</div><table class="war-groups"><tbody>' + sd.groups.slice(0, 12).map(function (g) {
          return '<tr><th scope="row">' + entLink(g.id) + '</th><td>' + esc(t('gang.n', g.n)) + '</td><td>' + esc(t('war.lostN', g.lost)) + '</td><td>' + esc(iskShort(g.isk)) + '</td>' +
            '<td>' + followBtn(g.id, kindOf(g.id)) + '</td></tr>';
        }).join('') + '</tbody></table>' +
          (sd.ships.length ? '<div class="note">' + esc(t('war.lostShips')) + ': ' + sd.ships.map(function (x) { return typeName(x[0]) + ' ' + x[1]; }).map(esc).join(' · ') + '</div>' : '') + '</div>';
      }).join('');
    }
    return h + '</li>';
  }
  function fightAlerts(now) {
    if (!fightAlert) return;
    intelAlerts.battles(war.fights, now, fightMin).forEach(function (b) {
      fightNotify(b, 0, fightEpoch);
    });
  }
  var fightEpoch = 0;
  // the alert waits up to about four seconds for both teams' tickers, then goes with what it has
  function fightNotify(b, tries, epoch) {
    if (!fightAlert || epoch !== fightEpoch || !intelAlerts.qualifies(b, Date.now(), fightMin)) return;
    var want = b.sides.some(function (sd) { return sd.groups[0] && !sideTick(sd); });
    if (want && tries < 4) { setTimeout(function () { fightNotify(b, tries + 1, epoch); }, 1000); return; }
    var i = byId[b.sys];
    notify({ key: 'fight:' + b.sys, i: i, fight: 1, title: nm(S[i]) + ' · ' + t(b.gank ? 'war.gank' : 'war.fightAlert'), tag: fightTag(b),
      body: warTag(b) + '\n' + warSay(b), url: relatedUrl(b) });
  }
  function bigKillNote(r, i) {
    needNames([r[6][2] || r[6][1]]);
    notify({ key: 'km:' + r[1], i: i, title: t('kill.big') + ' · ' + iskShort(r[5]), body: typeName(r[4]) + ' · ' + nm(S[i]),
      url: 'https://zkillboard.com/kill/' + r[1] + '/', ttl: 5 * 60000, quiet: true });
  }

  // ---- gangs ----
  function gangLabel(n) { return n > 1 ? t('gang.tag', n) : t('gang.solo'); }
  function gangHtml(g, n) {
    var color = GANGC[n % GANGC.length], open = gangOpen === g.id, sel = gangSel === g.id, main = g.groups[0];
    var path = g.path.slice(-6).map(function (p) { return link(byId[p.sys]) + (p.n > 1 ? '<span class="note">×' + p.n + '</span>' : ''); }).join(' <span class="note">→</span> ');
    var h = '<li class="war-item gang' + (sel ? ' sel' : '') + '"><div class="war-head"><span class="sw-inline" style="background:' + color + '"></span>' +
      '<b>' + (main ? entLink(main[0]) : '') + '</b>' + (g.groups.length > 1 ? ' <span class="note">' + esc(t('war.moreG', g.groups.length - 1)) + '</span>' : '') +
      '<span class="war-state">' + esc(gangLabel(g.pilots) + ' · ' + agoText(g.last)) + '</span></div>' +
      '<div class="gang-path">' + (g.path.length > 6 ? '<span class="note">… </span>' : '') + path + '</div>' +
      '<div class="note">' + esc(t('gang.line', g.kills, iskShort(g.isk))) + (g.ships.length ? ' · ' + g.ships.slice(0, 3).map(function (x) { return esc(typeName(x[0]) + ' ' + x[1]); }).join(', ') : '') + '</div>' +
      '<div class="war-acts"><button type="button" class="link" data-gang-show="' + esc(g.id) + '" aria-pressed="' + sel + '">' + esc(t('gang.show')) + '</button>' +
      '<button type="button" class="link" data-gang-open="' + esc(g.id) + '">' + esc(t(open ? 'war.less' : 'gang.pilots')) + '</button>' +
      (main ? followBtn(main[0], kindOf(main[0])) : '') + '</div>';
    if (open) {
      needNames(g.chars.slice(0, 40));
      h += '<ul class="gang-pilots">' + g.chars.slice(0, 40).map(function (c) {
        return '<li>' + zk('character', c, nameFor(c)) + ' ' + followBtn(c, 'character') + '</li>';
      }).join('') + '</ul>';
    }
    return h + '</li>';
  }
  // gangs seen within NEAR_JUMPS gate jumps of a route: [{g, i (head system), d (jumps)}]
  function gangsNear(path) {
    return window.WCLiveIntel.nearby(war.gangs, path, byId, adj, NEAR_JUMPS, Date.now());
  }
  function routeGangs(r) {
    var near = gangsNear(r.path.filter(function (i) { return i < S.length; }));
    if (!near.length) return '';
    return '<span class="gc-sum bad">' + esc(t('gang.near')) + ':</span>' + near.slice(0, 3).map(function (x) {
      var main = x.g.groups[0];
      return '<br><span class="gc-sum bad">' + (main ? esc(nameFor(main[0])) + ' ' : '') + esc(gangLabel(x.g.pilots)) + ' · ' + link(x.i) + ' ' +
        esc((x.d ? t('gang.dist', x.d) : t('gang.onRoute')) + ' · ' + agoText(x.g.last)) + '</span>';
    }).join('');
  }

  // ---- big kills ----
  function bigHtml(r) {
    var i = byId[r[3]], g = r[6][2] || r[6][1];
    return '<li class="war-item kill"><div class="war-head">' + kmLink(r[1], shipIcon(r[4]) + esc(typeName(r[4]))) +
      '<span class="war-state">' + esc(iskShort(r[5])) + '</span></div><div class="note">' + (g ? entLink(g) + ' · ' : '') +
      (i != null ? link(i) + ' · ' : '') + agoTip(r[2]) + ' · ' + esc(t('lp.att', r[7])) + '</div></li>';
  }

  function showGang(id) {
    var g = war.gangs.filter(function (y) { return y.id === id; })[0];
    gangSel = gangSel === id ? 0 : id;
    if (gangSel && g) { if (!state.layers.kills) setLayer('kills', true); centerOn(byId[g.path[g.path.length - 1].sys], Math.max(view.k, 2.5)); }
    renderLive(); renderLivePop(); draw();
  }

  // ---- live card beside a system: what happened there in the last hour ----
  var popSys = -1, marksOpen = false;
  function liveAt(i) {
    var id = S[i].id, now = Date.now(), cut = now - 3600000;
    var rows = window.WCFeed ? window.WCFeed.kills().filter(function (r) { return r[3] === id && r[2] >= cut; }).sort(function (a, b) { return b[2] - a[2]; }) : [];
    return {
      rows: rows,
      fight: war.fights.filter(function (b) { return b.sys === id; })[0] || null,
      gangs: war.gangs.filter(function (g) { return now - g.last < 3600000 && g.path.some(function (p) { return p.sys === id; }); })
    };
  }
  function openLivePop(i) {
    popSys = i >= 0 && liveOn() && state.layers.kills ? i : -1;
    if (popSys >= 0) { var a = liveAt(i); if (!a.rows.length && !a.fight && !a.gangs.length) popSys = -1; }
    renderLivePop();
  }
  function renderLivePop() {
    if (document.hidden) { gcHidden = true; return; }
    var box = $('livePop');
    if (!box) return;
    if (popSys < 0 || !state.layers.kills) { box.hidden = true; box.innerHTML = ''; popSys = -1; return; }
    var i = popSys, s = S[i], a = liveAt(i), b = war.bySys[i], ids = [];
    a.rows.slice(0, 5).forEach(function (r) { ids.push(r[6][2] || r[6][1]); });
    a.gangs.forEach(function (g) { if (g.groups[0]) ids.push(g.groups[0][0]); });
    if (a.fight) a.fight.sides.forEach(function (sd) { sd.groups.slice(0, 2).forEach(function (g) { ids.push(g.id); }); });
    needNames(ids);
    if (a.rows.length) loadShips();
    var h = '<div class="lp-head">' + link(i) + ' ' + secBadge(s.ds) + ' <span class="note">' + esc(nm(regions[s.r])) + '</span>' +
      '<button type="button" class="win-x" data-lp-close aria-label="' + esc(t('close')) + '">' + CLOSE_ICON + '</button></div><div class="lp-body">';
    if (b) h += '<p class="note">' + esc(t('lp.sum', b.n, iskShort(b.isk), agoText(b.last))) + '</p>';
    if (a.fight) {
      var f = a.fight;
      h += '<div class="lp-fight' + (f.active ? ' active' : '') + '"><b>' + esc(f.active ? t('war.on') + ' · ' + t('war.dur', Math.max(1, Math.round((f.last - f.first) / 60000))) : t('war.ended', agoText(f.last))) + '</b>' +
        scoreHtml(f) + (warRepOk() ? '<div class="war-acts">' + warRepBtns(f) + '</div>' : '') + '</div>';
    }
    if (a.rows.length) {
      h += '<h3>' + esc(t('lp.kills')) + '</h3><ul class="lp-kills">' + a.rows.slice(0, 5).map(function (r) {
        var g = r[6][2] || r[6][1];
        return '<li>' + kmLink(r[1], shipIcon(r[4]) + esc(typeName(r[4]))) + ' <span class="lp-isk">' + esc(iskShort(r[5])) + '</span>' +
          '<div class="note">' + (g ? entLink(g) + ' · ' : '') + esc(t('lp.att', r[7])) + ' · ' + agoTip(r[2]) + '</div></li>';
      }).join('') + '</ul>' + (a.rows.length > 5 ? '<p class="note">' + esc(t('war.moreG', a.rows.length - 5)) + '</p>' : '');
    }
    if (a.gangs.length) {
      h += '<h3>' + esc(t('lp.gangs')) + '</h3><ul class="lp-gangs">' + a.gangs.slice(0, 3).map(function (g) {
        var n = war.gangs.indexOf(g), main = g.groups[0];
        return '<li><span class="sw-inline" style="background:' + GANGC[n % GANGC.length] + '"></span>' + (main ? entLink(main[0]) + ' ' : '') +
          '<span class="note">' + esc(gangLabel(g.pilots) + ' · ' + agoText(g.last)) + '</span> ' +
          '<button type="button" class="link" data-gang-show="' + esc(g.id) + '" aria-pressed="' + (gangSel === g.id) + '">' + esc(t('gang.show')) + '</button></li>';
      }).join('') + '</ul>';
    }
    h += '</div><div class="lp-foot"><button type="button" class="link" data-lp-more>' + esc(t('lp.more')) + '</button></div>';
    box.innerHTML = h;
    box.setAttribute('aria-label', nm(s));
    box.hidden = false;
    placeLivePop();
  }
  // beside the system, flipped to its left near the right edge, kept inside the map; docked at the bottom on narrow screens (map.css)
  var narrowMq = window.matchMedia('(max-width: 860px)');
  narrowMq.addEventListener('change', function () { if (orderCards.length || alertLog.length) renderAlerts(); });
  function placeLivePop() {
    var box = $('livePop');
    if (!box || box.hidden || popSys < 0) return;
    if (narrowMq.matches) { box.style.left = box.style.top = box.style.visibility = ''; return; }
    var s = S[popSys], x = sx(s), y = sy(s), w = box.offsetWidth, h = box.offsetHeight, gap = 16;
    var off = x < -20 || x > W + 20 || y < -20 || y > H + 20;
    box.style.visibility = off ? 'hidden' : '';
    var left = x + gap + w <= W - 8 ? x + gap : x - gap - w;
    left = Math.max(8, Math.min(W - w - 8, left));
    var top = Math.max(8, Math.min(H - h - 8, y - 24));
    box.style.left = Math.round(left) + 'px'; box.style.top = Math.round(top) + 'px';
  }
  function livePopClick(e) {
    var x;
    if (e.target.closest('[data-lp-close]')) { popSys = -1; renderLivePop(); return; }
    if (warRepClick(e)) { popSys = -1; renderLivePop(); return; }
    if ((x = e.target.closest('[data-gang-show]'))) { showGang(+x.dataset.gangShow); return; }
    if (e.target.closest('[data-lp-more]')) {
      showLiveAt(popSys);
      if (narrowMq.matches) { popSys = -1; renderLivePop(); }
    }
  }
  // with live kills on, a tap on a system with a fight or a roaming gang opens it in the live window instead of the system card
  function liveFightAt(i) {
    if (!liveOn() || !state.layers.kills) return false;
    var a = liveAt(i);
    return !!(a.fight || a.gangs.length);
  }
  function showLiveAt(i) {
    var a = liveAt(i), sel = '';
    if (a.fight) { liveTab = 'fights'; openFight(a.fight); sel = '[data-war-open="' + fightKey(a.fight) + '"]'; }
    else if (a.gangs.length) { liveTab = 'gangs'; gangOpen = a.gangs[0].id; sel = '[data-gang-open="' + gangOpen + '"]'; }
    else liveTab = 'kills';
    save('liveTab', liveTab); renderLive();
    setSheet(false);
    var d = cardOf('live');
    if (!d || d.hidden || d.classList.contains('ui-off')) return;
    if (tabMode()) setTool('live');
    d.open = true;
    setTimeout(function () {   // after the sheet has opened
      var el = sel && $('liveBox').querySelector(sel), li = el && el.closest('li'), head = d.querySelector('summary');
      if (li) scrollToCard(li, (head ? head.offsetHeight : 0) + 4); else scrollToCard(d);
    }, 0);
  }

  // ---- live card ----
  function renderLive() {
    if (document.hidden) { gcHidden = true; return; }
    var box = $('liveBox');
    if (!box) return;
    var act = war.fights.filter(function (b) { return b.active; }).length;
    $('liveSum').textContent = war.at ? t('live.sum', act, war.gangs.filter(function (g) { return Date.now() - g.last < GANG_RECENT; }).length) : '';
    var f = feedState(), cover = feedCover(), h = '<details class="tip"' + (marksOpen ? ' open' : '') + ' id="liveMarks"><summary>' + esc(t('live.marksT')) + '</summary><p class="note">' + esc(t('live.marks')) + '</p></details>' +
      segHtml('livetab', liveTab, [['fights', t('war.tabF')], ['gangs', t('war.tabG')], ['kills', t('war.tabK')]]);
    var status = '';
    if (!f.on && !war.at) status = t('live.off');
    else if (!f.on && idleMs() > IDLE_STOP && liveOn()) status = t('live.idle');
    else status = feedErr(f, hhmmLocal) || (cover < 60 ? t('live.reading', cover) : '');
    if (liveTab === 'fights') {
      h += war.fights.length ? '<ul class="war-list">' + war.fights.slice(0, 15).map(warHtml).join('') + '</ul>' : '<p class="note">' + esc(status || t('war.none')) + '</p>';
      var selS = '<select data-fight-min="s" aria-label="' + esc(t('war.minShips')) + '">' + FIGHT_SHIPS.map(function (v) { return '<option value="' + v + '"' + (v === fightMin.s ? ' selected' : '') + '>' + num(v) + '</option>'; }).join('') + '</select>';
      var selI = '<select data-fight-min="i" aria-label="' + esc(t('war.minIsk')) + '">' + FIGHT_ISK.map(function (v) { return '<option value="' + v + '"' + (v === fightMin.i ? ' selected' : '') + '>' + esc(iskAmount(v)) + '</option>'; }).join('') + '</select>';
      h += '<label class="check fight-alert"><input type="checkbox" id="fightAlert"' + (fightAlert ? ' checked' : '') + '> <span>' + esc(t('war.alert', '%S', '%I')).replace('%S', selS).replace('%I', selI) + '</span></label>';
      h += '<details class="tip"><summary>' + esc(t('war.how')) + '</summary><p class="note">' + esc(t('war.rule')) + '</p></details>';
    } else if (liveTab === 'gangs') {
      h += war.gangs.length ? '<ul class="war-list">' + war.gangs.slice(0, 20).map(gangHtml).join('') + '</ul>' : '<p class="note">' + esc(status || t('gang.none')) + '</p>';
      h += '<details class="tip"><summary>' + esc(t('war.how')) + '</summary><p class="note">' + esc(t('gang.rule')) + '</p></details>';
    } else {
      h += war.big.length ? '<ul class="war-list">' + war.big.slice(0, 15).map(bigHtml).join('') + '</ul>' : '<p class="note">' + esc(status || t('kill.none')) + '</p>';
    }
    if (status && (war.fights.length || war.gangs.length || war.big.length)) h += '<p class="note">' + esc(status) + '</p>';
    var keep = document.activeElement && box.contains(document.activeElement) ? document.activeElement.getAttribute('data-war-open') || document.activeElement.getAttribute('data-gang-open') || document.activeElement.getAttribute('data-gang-show') : null;
    box.innerHTML = h;
    $('liveMarks').addEventListener('toggle', function () { marksOpen = this.open; });
    if (keep) { var el = box.querySelector('[data-war-open="' + keep + '"],[data-gang-open="' + keep + '"],[data-gang-show="' + keep + '"]'); if (el) el.focus(); }
  }
  function liveClick(e) {
    var x;
    if ((x = e.target.closest('[data-livetab]'))) { liveTab = x.dataset.livetab; save('liveTab', liveTab); renderLive(); return; }
    if (warRepClick(e)) return;
    if ((x = e.target.closest('[data-war-open]'))) {
      var f = war.fights.filter(function (b) { return fightKey(b) === x.dataset.warOpen; })[0];
      openFight(f && !fightIsOpen(f) ? f : null); renderLive(); return;
    }
    if ((x = e.target.closest('[data-gang-open]'))) { gangOpen = gangOpen === +x.dataset.gangOpen ? 0 : +x.dataset.gangOpen; renderLive(); return; }
    if ((x = e.target.closest('[data-gang-show]'))) { showGang(+x.dataset.gangShow); return;
    }
    followClick(e);
  }

  // ---- tracking ----
  function followBtn(id, kind) {
    if (!id || FO_KINDS.indexOf(kind) < 0) return '';
    var on = !!(followSet && followSet[id]);
    return '<button type="button" class="link fo-btn" data-fo="' + (+id) + '" data-fo-kind="' + esc(kind) + '" aria-pressed="' + on + '">' + esc(t(on ? 'fo.unfollow' : 'fo.follow')) + '</button>';
  }
  function followSave(kept) {   // kept: as it was just read
    if (!kept) save('follows', follows);
    followSet = follows.length ? {} : null;
    follows.forEach(function (f) { followSet[f.id] = 1; });
    gcRun();
  }
  function followToggle(id, kind) {
    if (!(id > 0) || FO_KINDS.indexOf(kind) < 0) return;
    if (followSet && followSet[id]) follows = follows.filter(function (f) { return f.id !== id; });
    else {
      if (follows.length >= perks().follow) { followFull(); return; }
      follows.push({ id: id, kind: kind, name: esiNames[id] || allyObj(id) ? nameFor(id) : '', c: nextFollowColor() });
      if (!esiNames[id] && !allyObj(id)) needNames([id]);
      intelAlerts.prime(id, followTrail(id));   // alert on new sightings only
      openCard('follow');
    }
    followSave(); renderLive(); renderFollow(); draw();
  }
  function followClick(e) {
    var x = e.target.closest('[data-fo]');
    if (x) { followToggle(+x.dataset.fo, x.dataset.foKind); return true; }
    var g = e.target.closest('[data-fo-go]');
    if (g) { var i = +g.dataset.foGo; centerOn(i, Math.max(view.k, 4)); select(i); return true; }
    return false;
  }
  function followMsg(s) { var m = $('followMsg'); if (m) { m.textContent = s || ''; m.hidden = !s; } }
  // as many as the reader's tier holds; where a higher one holds more, the way to the comparison table
  function followFull() {
    followMsg(t('fo.full', perks().follow));
    if (perks().follow < FOLLOW_ALL) $('followMsg').insertAdjacentHTML('beforeend', ' <button type="button" class="mbr" data-fo-tiers>' + esc(t('opi.tb.t')) + '</button>');
  }
  function followAdd(text) {
    var n = String(text || '').trim().replace(/\s+/g, ' ');
    if (!n) return;
    followMsg(t('loadingShort'));
    esiPost('/universe/ids', [n]).then(function (r) {
      var found = [];
      [['characters', 'character'], ['corporations', 'corporation'], ['alliances', 'alliance']].forEach(function (k) {
        ((r && r[k[0]]) || []).forEach(function (x) { esiNames[x.id] = { n: x.name, c: k[1] }; found.push({ id: x.id, kind: k[1], name: x.name }); });
      });
      if (!found.length) { followMsg(t('fo.notFound', n)); return; }
      if (found.length === 1) {
        followMsg('');
        $('followIn').value = '';
        if (!(followSet && followSet[found[0].id])) followToggle(found[0].id, found[0].kind);
        return;
      }
      var m = $('followMsg');
      m.hidden = false;
      m.innerHTML = esc(t('fo.pick')) + ' ' + found.map(function (x) {
        return '<button type="button" class="link" data-fo="' + (+x.id) + '" data-fo-kind="' + esc(x.kind) + '">' + esc(x.name) + ' (' + esc(t('fo.k.' + x.kind)) + ')</button>';
      }).join(' · ');
    }, function (e) { followMsg(t('intel.err', String((e && e.message) || e))); });
  }
  // a whole list at once. A name that fits several kinds is taken as a group before a pilot
  function followMany(text) {
    var want = window.WCIntelAlerts.names(text), say = function (s) { $('foManyMsg').textContent = s; $('foManyMsg').hidden = !s; }, max = perks().follow;
    if (!perks().many || !want.length) return Promise.resolve();
    say(t('loadingShort'));
    return esiPost('/universe/ids', want.slice(0, 500).map(function (x) { return x.name; }).filter(function (n, i, l) { return l.indexOf(n) === i; })).then(function (r) {
      var by = {}, miss = [], ids = [], full = false;
      [['alliances', 'alliance'], ['corporations', 'corporation'], ['characters', 'character']].forEach(function (k) {
        ((r && r[k[0]]) || []).forEach(function (x) { esiNames[x.id] = { n: x.name, c: k[1] }; var n = x.name.toLowerCase(); by[k[1] + ':' + n] = x.id; if (!by[':' + n]) { by[':' + n] = x.id; by['k:' + n] = k[1]; } });
      });
      want.forEach(function (x) {
        var n = x.name.toLowerCase(), id = by[x.kind + ':' + n], kind = x.kind || by['k:' + n];
        if (!id) { miss.push(x.name); return; }
        if (followSet && followSet[id] || ids.indexOf(id) >= 0) return;
        if (follows.length >= max) { full = true; return; }
        follows.push({ id: id, kind: kind, name: nameFor(id), c: nextFollowColor() }); ids.push(id);
      });
      ids.forEach(function (id) { intelAlerts.prime(id, followTrail(id)); });
      if (ids.length) { followSave(); renderLive(); renderFollow(); draw(); $('foManyIn').value = ''; }
      say([t('fo.manyDone', ids.length), full && t('fo.full', max), miss.length && t('fo.manyMiss', miss.slice(0, 10).join(', ') + (miss.length > 10 ? ' …' : ''))].filter(Boolean).join(' '));
    }, function (e) { say(t('intel.err', String((e && e.message) || e))); });
  }
  function followCopy() {
    var s = follows.filter(function (f) { return f.name; }).map(function (f) { return f.kind + ': ' + f.name; }).join('\n'), m = $('foManyMsg');
    if (!perks().many || !s) return;
    var hand = function () { $('foManyIn').value = s; $('foManyIn').select(); };   // copying refused: ready to copy by hand
    try { navigator.clipboard.writeText(s).then(function () { m.textContent = t('fo.manyCopied'); m.hidden = false; }, hand); } catch (e) { hand(); }
  }
  /* where a tracked id was seen: follow hits (every attacker checked, 24 h) plus the kept kill rows
     (top attackers only), oldest first: [{km, t, sys, role, n, ship, isk}] */
  function followTrail(id, feed) {
    if (!window.WCFeed) return [];
    feed = feed || window.WCFeed.trailSnapshot();
    if (feed !== trails.key) trails = { key: feed, by: {} };
    return trails.by[id] || (trails.by[id] = readTrail(id, feed));
  }
  var trails = { key: null, by: {} };
  function readTrail(id, feed) {
    var out = {}, add = function (km, tm, sys, role, n, ship, isk) { if (!out[km]) out[km] = { km: km, t: tm, sys: sys, role: role, n: n, ship: ship, isk: isk }; };
    feed.hits.forEach(function (h) { if (h[3] === id) add(h[0], h[1], h[2], h[4], h[5], h[6], h[7]); });
    feed.kills.forEach(function (r) {
      if (r[6].indexOf(id) >= 0) add(r[1], r[2], r[3], 2, 1, r[4], r[5]);
      else {
        var n = r[8].filter(function (a) { return a[0] === id || a[1] === id || a[2] === id; }).length;
        if (n) add(r[1], r[2], r[3], 1, n, r[4], r[5]);
      }
    });
    return Object.keys(out).map(function (k) { return out[k]; }).sort(function (a, b) { return a.t - b.t; });
  }
  function renderFollow() {
    if (document.hidden) { gcHidden = true; return; }
    var list = $('followList');
    if (!list) return;
    if (document.activeElement && document.activeElement.classList.contains('fo-color') && list.contains(document.activeElement)) return;
    $('followSum').textContent = follows.length ? String(follows.length) : '';
    if (!follows.length) { list.innerHTML = '<li class="note">' + esc(t('fo.empty')) + '</li>'; return; }
    var renamed = false;
    list.innerHTML = follows.map(function (fo) {
      var tr = followTrail(fo.id), last = tr[tr.length - 1], name = nameFor(fo.id);
      if (name.charAt(0) !== '#' && name !== fo.name) { fo.name = name; renamed = true; }
      var seen = last ? '<div class="note">' + (byId[last.sys] != null ? link(byId[last.sys]) + ' · ' : '') +
        agoTip(last.t) + ' · ' + esc(t(last.role === 2 ? 'fo.loss' : 'fo.kill')) + ' · ' + kmLink(last.km, shipIcon(last.ship) + esc(typeName(last.ship))) + '</div>' : '<div class="note">' + esc(t('fo.never')) + '</div>';
      var path = '';
      if (tr.length > 1) {
        var sys = tr.map(function (h) { return byId[h.sys]; }).filter(function (i, n, a) { return i != null && (n === 0 || i !== a[n - 1]); }).slice(-5);
        path = '<div class="gang-path">' + sys.map(function (i) { return link(i); }).join(' <span class="note">→</span> ') + '</div>';
      }
      return '<li class="fo-item"><div class="war-head"><input type="color" class="fo-color" data-fo-color="' + (+fo.id) + '" value="' + esc(fo.c || FOLLOWC) + '" aria-label="' + esc(t('fo.color')) + '" title="' + esc(t('fo.color')) + '">' + zk(fo.kind, fo.id, fo.kind === 'character' ? fo.name || '#' + fo.id : (tickerOf(fo.id, fo.kind) ? '[' + tickers[fo.id] + '] ' : '') + (fo.name || '#' + fo.id)) +
        ' <span class="chip">' + esc(t('fo.k.' + fo.kind)) + '</span>' + (tr.length ? '<span class="war-state">' + esc(t('fo.count', tr.length)) + '</span>' : '') +
        '<button type="button" class="alert-x fo-x" data-fo="' + (+fo.id) + '" data-fo-kind="' + esc(fo.kind) + '" aria-label="' + esc(t('fo.unfollow')) + '" title="' + esc(t('fo.unfollow')) + '">×</button></div>' +
        seen + path + '</li>';
    }).join('');
    if (renamed) save('follows', follows);
  }
  function followAlerts(now) {   // one alert per tracked name and FOLLOW_COOL, newest sighting with the count
    if (!follows.length || !window.WCFeed) return;
    // a member can keep them to the systems around the pilot or the start; without a place on the gate network all are sent
    var from = nearCenter(), far = followRange(), dist = followAlert && perks().far && from >= 0 ? window.WCLiveIntel.distances([from], adj, far || 40) : null;
    intelAlerts.sightings(follows, !far || !dist ? followTrail : function (id) { return followTrail(id).filter(function (h) { return dist[byId[h.sys]] != null; }); }, now, followAlert, FOLLOW_COOL).forEach(function (x) {
      var fo = x.fo, h = x.last, i = byId[h.sys];
      notify({ key: 'fo:' + fo.id, eventId: h.km, i: i, title: t('card.follow') + ' · ' + (fo.name || nameFor(fo.id)),
        body: (i != null ? nm(S[i]) + ' · ' : '') + (dist && dist[i] != null ? t('near.d', dist[i]) + ' · ' : '') + t(h.role === 2 ? 'fo.loss' : 'fo.kill') + ' · ' + typeName(h.ship) + ' · ' + iskShort(h.isk) +
          (x.count > 1 ? ' · ' + t('fo.count', x.count) : ''),
        url: 'https://zkillboard.com/kill/' + h.km + '/' });
    });
  }

  // ---- alerts: one list for bookmarks, tracking, fights and big kills; system notifications and Discord ----
  var delivery;
  function notify(a) {
    a.at = Date.now();
    if (a.orderType) recordOrderAlert(a);
    else {
      alertLog = [a].concat(alertLog.filter(function (x) { return x.key !== a.key; })).slice(0, 4);
      renderAlerts();
    }
    if (a.quiet) return;
    if (!delivery) delivery = window.WCAlertDelivery.create(window, dcHook, dcSend, goAlert, alertAllowed);
    delivery.send(a);
  }
  // which kinds of alert leave the page, and how: {kind: {os: false, dc: false}}; anything not switched off is sent
  var ALERT_KINDS = ['bm', 'near', 'fo', 'fight', 'ord', 'srv'];
  function alertWays() { var w = load('alertWays', {}); return w && typeof w === 'object' && !Array.isArray(w) ? w : {}; }
  function alertAllowed(a, way) {
    if (a.channels && !a.channels[way]) return false;
    var kind = String(a.key).split(':')[0], w = alertWays();
    return !Object.prototype.hasOwnProperty.call(w, kind) || !w[kind] || w[kind][way] !== false;
  }
  function alertWaysHtml() {
    if (!canRefresh()) return '';
    return '<details class="tip" id="alertWays"><summary>' + esc(t('aw.title')) + '</summary><table class="aw-t"><thead><tr><th></th><th scope="col">' + esc(t('aw.os')) + '</th><th scope="col">Discord</th></tr></thead><tbody>' +
      ALERT_KINDS.map(function (k) {
        return '<tr><th scope="row">' + esc(t('aw.' + k)) + '</th>' + ['os', 'dc'].map(function (way) {
          return '<td><input type="checkbox" data-aw="' + k + '-' + way + '"' + (alertAllowed({ key: k }, way) ? ' checked' : '') + ' aria-label="' + esc(t('aw.' + k) + ' · ' + (way === 'dc' ? 'Discord' : t('aw.os'))) + '"></td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table><p class="note">' + esc(t('aw.note')) + '</p></details>';
  }
  function setAlertWay(id, on) {
    var x = id.split('-'), w = alertWays();
    if (ALERT_KINDS.indexOf(x[0]) < 0 || (x[1] !== 'os' && x[1] !== 'dc')) return;
    var row = Object.assign({}, w[x[0]]);
    if (on) delete row[x[1]]; else row[x[1]] = false;
    w = Object.assign({}, w); w[x[0]] = row;
    save('alertWays', w);
  }
  // an alert opens what it is about: the map on its system, and for a fight that fight in the live window
  function goAlert(a) {
    if (!a || a.i == null) return;
    if (curView !== 'map') setView('map');
    var i = a.i;
    setTimeout(function () {   // after the map view has its size again
      centerOn(i, 6);
      if (a.fight && liveAt(i).fight) { select(i); showLiveAt(i); } else select(i);
    }, 0);
  }
  function askNotify(then) {
    var done = then || renderBm;
    if ('Notification' in window && Notification.permission === 'default') {
      try { Notification.requestPermission().then(done, done); } catch (e) { /* older API */ }
    }
  }

  // ---- the server is up again after downtime (app/server-up.js): one switch in the settings, off at first ----
  var serverUp = null;
  function srvOn() { return load('srvAlert', false) === true; }
  function srvHtml() {
    if (!serverUp) return '';
    var on = srvOn(), perm = 'Notification' in window ? Notification.permission : 'denied';
    return '<label class="check"><input type="checkbox" id="srvAlert"' + (on ? ' checked' : '') + ' aria-describedby="srvNote"> ' + esc(t('srv.toggle')) + '</label>' +
      '<p class="note" id="srvNote">' + esc(t('srv.note') + (on && perm !== 'granted' ? ' ' + t('al.inPage') : '')) + '</p>';
  }
  function setSrv(on) {
    save('srvAlert', !!on);
    if (on) askNotify(renderLookPop);
    else { alertLog = alertLog.filter(function (a) { return a.key.indexOf('srv:') !== 0; }); renderAlerts(); }
    serverUp.look();
    renderLookPop();
  }
  function srvStart() {
    if (!window.WCServerUp) return;
    serverUp = window.WCServerUp.start({
      on: srvOn, get: window.WCNet.publicJson,
      told: function () { return load('srvTold', 0); },
      tell: function (up, again) {   // again: another window of this device has sent it already
        notify({ key: 'srv:' + up.start, eventId: 'up', quiet: again, good: true, ttl: 60 * 60000, title: t('srv.title'),
          body: t('srv.at', hhmmLocal(up.start), t('tz')) + (up.players == null ? '' : ' · ' + t('srv.on', num(up.players))) });
        save('srvTold', up.start);
      }
    });
  }

  // ---- Discord webhook: the alerts above, posted from this device while the page is open ----
  var dcQueue = [], dcBusy = false, DC_RE = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;
  function deviceStore() { return typeof window !== 'undefined' && window.wcDesktop ? window.wcDesktop.credentials : null; }
  function dcStore() { return typeof window !== 'undefined' && window.wcDesktop ? deviceStore() : localStorage; }
  function dcHook() {
    try {
      var h = JSON.parse(dcStore().getItem('wcmap:dcHook') || 'null');
      return typeof h === 'string' && DC_RE.test(h) ? h : '';
    } catch (e) { return ''; }
  }
  function deviceStatus() { return deviceStore() ? deviceStore().status() : { mode: 'memory', locked: [] }; }
  function deviceNote() {
    var mode = deviceStatus().mode;
    return t(mode === 'protected' ? 'sso.device' : mode === 'locked' ? 'sso.locked' : mode === 'memory' ? 'sso.memory' : 'sso.storeError');
  }
  function dcSend(title, body, url, cb) {
    var hook = dcHook();
    if (!hook) { if (cb) cb('dc.bad'); return; }
    if (dcQueue.length >= 10) dcQueue.shift();
    dcQueue.push({ hook: hook, text: '**' + title + '**\n' + body + (url ? '\n<' + url + '>' : ''), cb: cb });
    dcPump();
  }
  function dcPump() {   // one post every 2.5 s (Discord allows 30 a minute per webhook)
    if (dcBusy || !dcQueue.length) return;
    dcBusy = true;
    var m = dcQueue.shift();
    if (m.hook !== dcHook()) { dcBusy = false; dcPump(); return; }
    window.WCNet.fetch(m.hook, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: "Cat's Eye", content: m.text.slice(0, 1900), allowed_mentions: { parse: [] } }) })
      .then(function (r) { if (m.cb) m.cb(r.ok ? 'dc.ok' : 'dc.fail', r.status); }, function (e) { if (m.cb) m.cb('dc.fail', String((e && e.message) || e)); })
      .then(function () { setTimeout(function () { dcBusy = false; dcPump(); }, 2500); });
  }
  function forgetHook() {
    try { dcStore().removeItem('wcmap:dcHook'); } catch (e) { return false; }
    dcQueue = [];
    if ($('dcHook')) $('dcHook').value = '';
    return true;
  }
  function dcInit() {
    var inp = $('dcHook'), msg = $('dcMsg');
    if (!inp) return;
    inp.value = dcHook();
    if (deviceStore() && deviceStore().onLate) deviceStore().onLate(function () { if (!inp.value) inp.value = dcHook(); });
    var say = function (k, v) { msg.textContent = k ? t(k, v) : ''; msg.hidden = !k; };
    function saved(k) {
      if (!deviceStore()) { say(k); return; }
      deviceStore().flushed().then(function (status) {
        if (status.mode === 'error') say('sso.storeError');
        else if (status.mode === 'locked') say('sso.locked');
        else say(status.mode === 'memory' && k === 'dc.saved' ? 'sso.memory' : k);
      });
    }
    function storeHook(v) {
      try {
        if (v) dcStore().setItem('wcmap:dcHook', JSON.stringify(v));
        else dcStore().removeItem('wcmap:dcHook');
      } catch (e) { say('dc.storeFail'); return false; }
      dcQueue = dcQueue.filter(function (m) { return m.hook === v; });
      return true;
    }
    $('dcClear').addEventListener('click', function () {
      saved(forgetHook() ? 'dc.removed' : 'dc.storeFail');
    });
    inp.addEventListener('change', function () {
      var v = inp.value.trim();
      if (v && !DC_RE.test(v)) { say('dc.bad'); return; }
      if (storeHook(v)) saved(v ? 'dc.saved' : 'dc.removed');
    });
    $('dcTest').addEventListener('click', function () {
      var v = inp.value.trim();
      if (!DC_RE.test(v)) { say('dc.bad'); return; }
      if (!storeHook(v)) return;
      say('loadingShort');
      dcSend("Cat's Eye", t('dc.testMsg'), '', function (k, v2) { say(k, v2); });
    });
  }

  // tracked names and the alerts of the live window as they are kept
  function followRead() {
    var fl = load('follows', []);
    follows = (Array.isArray(fl) ? fl : []).filter(function (f) { return f && f.id > 0 && FO_KINDS.indexOf(f.kind) >= 0; }).slice(0, FOLLOW_ALL)
      .map(function (f, n) { return { id: +f.id, kind: f.kind, name: String(f.name || ''), c: hexColor(f.c) || FOLLOW_PAL[n % FOLLOW_PAL.length] }; });
    followSet = null;
    if (follows.length) { followSet = {}; follows.forEach(function (f) { followSet[f.id] = 1; }); }
    followAlert = load('foAlert', false) === true;
    fightAlert = load('fightAlert', false) === true;
    var fm = load('fightMin', null); fightMin = { s: 30, i: 20e9 };
    if (fm && FIGHT_SHIPS.indexOf(fm.s) >= 0) fightMin.s = fm.s;
    if (fm && FIGHT_ISK.indexOf(fm.i) >= 0) fightMin.i = fm.i;
    var picked = function (k, d) { var n = +load(k, d); return window.WCIntelAlerts.RANGES.indexOf(n) >= 0 ? n : d; };
    foRange = picked('foRange', 0); nearRange = picked('nearRange', 3);
  }
  function liveInit() {
    var n = load('names', {});
    esiNames = {};
    Object.keys(n && typeof n === 'object' ? n : {}).forEach(function (id) { if (n[id] && typeof n[id].n === 'string') esiNames[id] = n[id]; });
    var tk = load('tickers', {});
    tickers = tk && typeof tk === 'object' ? tk : {};
    followRead();
    liveTab = ['fights', 'gangs', 'kills'].indexOf(load('liveTab', 'fights')) >= 0 ? load('liveTab', 'fights') : 'fights';
    $('liveBox').addEventListener('click', liveClick);
    $('livePop').addEventListener('click', livePopClick);
    $('liveBox').addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-fight-min');
      if (k) {
        fightMin[k] = +e.target.value; save('fightMin', fightMin);
        if (fightAlert) fightAlerts(Date.now());
        return;
      }
      if (e.target.id !== 'fightAlert') return;
      fightAlert = e.target.checked; save('fightAlert', fightAlert); fightEpoch++; intelAlerts.resetFights();
      if (fightAlert) { askNotify(); fightAlerts(Date.now()); }
      gcRun();
    });
    $('followCard').addEventListener('click', function (e) { followClick(e); });
    // trail colour: the map follows while the picker moves, the choice is saved when it closes
    $('followCard').addEventListener('input', function (e) {
      var x = e.target.closest('[data-fo-color]'), fo = x && follows.filter(function (f) { return f.id === +x.dataset.foColor; })[0], c = x && hexColor(x.value);
      if (fo && c) { fo.c = c; draw(); }
    });
    $('followCard').addEventListener('change', function (e) {
      if (!e.target.closest('[data-fo-color]')) return;
      save('follows', follows); e.target.blur(); renderFollow();
    });
    $('followGo').addEventListener('click', function () { followAdd($('followIn').value); });
    $('followIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); followAdd($('followIn').value); } });
    $('foRange').addEventListener('change', function () { foRange = +this.value; save('foRange', foRange); });
    $('foManyGo').addEventListener('click', function () { followMany($('foManyIn').value); });
    $('foManyCopy').addEventListener('click', followCopy);
    $('foManyTiers').addEventListener('click', showTiers);
    $('followMsg').addEventListener('click', function (e) { if (e.target.closest('[data-fo-tiers]')) showTiers(); });
    renderPerks();
    $('foAlert').checked = followAlert;
    $('foAlert').addEventListener('change', function () { followAlert = this.checked; save('foAlert', followAlert); if (followAlert) askNotify(); intelAlerts.resetTracking(); followAlerts(Date.now()); gcRun(); });
    dcInit();
    needNames(follows.filter(function (f) { return !f.name; }).map(function (f) { return f.id; }));
    renderLive(); renderFollow();
  }

  // ---------- local intel: pasted character names -> corporation and alliance (ESI, public endpoints) ----------
  // groups by alliance (corporation without one, NPC corporations together), names seen on camp or gank killmails
  // of the last hour, and the systems where the largest groups kill most lately (zKillboard stats): three at once, up to
  // eight as app/localact.js reads on, which also says what groups and pilots mostly do and fly
  var ESI_INTEL = 'https://esi.evetech.net', ESI_DATE = '?compatibility_date=2026-11-19';   // same date as app/live.js
  var intel = { busy: false, res: null, err: '', where: {}, from: 0 };   // from: when a shared list was made
  function intelNames(text) {   // one name a line; chat lines '[ time ] Name > text' give the speaker
    var seen = {}, out = [];
    String(text).split(/\r?\n/).forEach(function (line) {
      var m = /^\s*\[[^\]]*\]\s*([^>]+?)\s*>/.exec(line), n = (m ? m[1] : line).trim().replace(/\s+/g, ' '), k = n.toLowerCase();
      if (/^[A-Za-z0-9][A-Za-z0-9 .'-]{1,35}[A-Za-z0-9.'-]$/.test(n) && !seen[k]) { seen[k] = 1; out.push(n); }
    });
    return out.slice(0, 2000);
  }
  function esiPost(path, body, again, job) {   // one retry after a 5xx
    if (job && job !== intel) return Promise.reject(new Error('superseded'));
    return window.WCNet.fetch(ESI_INTEL + path + ESI_DATE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        if (r.status >= 500 && !again) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return esiPost(path, body, true, job); });
        if (!r.ok) { var err = new Error('ESI ' + r.status); err.status = r.status; throw err; }
        return r.json();
      });
  }
  function chunks(a, n) { var out = []; for (var k = 0; k < a.length; k += n) out.push(a.slice(k, k + n)); return out; }
  function affiliation(ids, job) {   // POST /characters/affiliation; when that route fails, GET /characters/{id} each (first 300, 6 at a time)
    return Promise.all(chunks(ids, 1000).map(function (c) { return esiPost('/characters/affiliation', c, false, job); }))
      .then(function (rs) { return [].concat.apply([], rs); }, function (err) {
        // Never turn an outage or a rate limit into hundreds of fallback requests.
        if (!err || [400, 404, 422].indexOf(err.status) < 0) throw err;
        var list = ids.slice(0, 300), out = [], k = 0;
        var next = function () {
          if ((job && job !== intel) || k >= list.length) return Promise.resolve();
          var id = list[k++];
          return window.WCNet.publicJson(ESI_INTEL + '/characters/' + id + ESI_DATE).catch(function () { return null; })
            .then(function (c) { if (c && c.corporation_id) out.push({ character_id: id, corporation_id: c.corporation_id, alliance_id: c.alliance_id }); return next(); });
        };
        return Promise.all([next(), next(), next(), next(), next(), next()]).then(function () { return out; });
      });
  }
  // Job identity invalidates late callbacks, including background group/risk
  // lookups. Clearing or replacing a list must not block the new lookup.
  function clearIntel() {
    if (intelAct) intelAct.stop();
    intel = { busy: false, res: null, err: '', where: {}, from: 0 };
    risk = { busy: false, res: null, ids: [], err: '' };
    renderIntel(); intelDone();
  }
  function intelLink(btn) {
    var names = intelNames($('intelIn').value);
    if (!names.length || !window.WCUtil) return;
    var p = { k: 'lc', v: 1, t: intel.from ? Math.round(intel.from / 1000) : Math.round(Date.now() / 1000), n: names };
    window.WCUtil.pack(p).then(function (tok) { window.WCUtil.linkMade(btn, $('intelLinkMsg'), pageBase() + '#lc=' + tok); });
  }
  function intelTake(text) {
    $('intelLinkMsg').textContent = '';
    intelRun(intelNames(text), 0);
  }
  function allyObj(id) { for (var k = 0; k < alliances.length; k++) if (alliances[k].id === id) return alliances[k]; return null; }
  function intelRun(names, from) {
    if (!canRefresh()) return;
    if (intel.busy && intel.names === names.join('\n')) return;
    clearIntel();
    if (!names.length) return;
    var job = intel;
    intel.names = names.join('\n');
    intel.from = from;
    intel.busy = true; renderIntel();
    var chars = [], aff = {}, nameOf = {};
    Promise.all(chunks(names, 500).map(function (c) { return esiPost('/universe/ids', c, false, job); })).then(function (rs) {
      if (job !== intel) return;
      rs.forEach(function (r) { ((r && r.characters) || []).forEach(function (c) { chars.push(c); nameOf[c.id] = c.name; }); });
      return affiliation(chars.map(function (c) { return c.id; }), job);
    }).then(function (list) {
      if (job !== intel) return;
      var ids = {};
      list.forEach(function (a) { aff[a.character_id] = a; ids[a.corporation_id] = 1; if (a.alliance_id) ids[a.alliance_id] = 1; });
      alliances.forEach(function (x) { nameOf[x.id] = x.name; });
      // names are optional: groups still show (as ids, linked to zKillboard) when this call fails
      return Promise.all(chunks(Object.keys(ids).map(Number), 1000).map(function (c) {
        var got = [];
        var each = function (x) { got.push(x); }, failed = null;
        return namesAsk(c, each, null, function (l) { failed = l; }).then(function () {   // once more after a failure
          return failed && job === intel ? new Promise(function (ok) { setTimeout(ok, 2000); }).then(function () { return namesAsk(failed, each); }) : null;
        }).then(function () { return got; });
      }));
    }).then(function (rs) {
      if (job !== intel) return;
      rs.forEach(function (r) { r.forEach(function (x) { nameOf[x.id] = x.name; }); });
      intel.res = intelGroups(names.length, chars, aff, nameOf);
      intel.where = {};
      intel.res.groups.filter(function (g) { return g.kind !== 'npc'; }).slice(0, 3).forEach(intelWhere);
    }).catch(function (e) { job.res = null; job.err = String((e && e.message) || e); }).then(function () {
      if (job === intel) { intel.busy = false; renderIntel(); intelDone(); if (intel.res) intelActs(job); }
    });
  }
  // what groups and pilots mostly do and fly (app/localact.js), read by itself once the list is there
  var intelAct = null;
  function intelActs(job) {
    (window.WCLocalAct ? Promise.resolve() : loadScript('app/localact.js')).then(function () {
      if (!intelAct) intelAct = window.WCLocalAct.view({ t: t, num: num, lang: function () { return lang; }, nameLang: nl, zk: zkApi, loadShips: loadShips,
        el: function () { return $('intelOut'); }, redraw: renderIntel, where: function (g) { if (!intel.where[g.key]) intelWhere(g); },
        mine: function () { return (window.WCSSO ? window.WCSSO.chars().map(function (c) { return c.name; }) : []).concat(load('intelMe', [])); } });
      if (job === intel) intelAct.start(intel.res);
    }).catch(function () { /* the list stands without it */ });
  }
  function fitCtx() {   // also what app/opfit.js gets
    return Object.assign(opiCtx(), { mine: function () { return window.WCSSO ? window.WCSSO.chars().map(function (c) { return c.name; }) : []; },
      analyse: function (id, name) { window.WCUtil.analyse({ kind: 'character', id: id, name: name }); },
      toFit: function (p, hull, rack) { window.WCUtil.fitText(hull, rack).then(function (text) { toPage(p, text); }).catch(function () { /* the item names could not be read: the button stays */ }); } });
  }
  // a page of another tab with something handed over: an item, a corporation, a load, a fit (WCUtil.give)
  function toPage(p, x) {
    window.WCUtil.give(p, x);
    if (p === 'ap') setView('mkt', { page: 'b:ap' }); else setView('util', p);
  }
  // an opponent of the combat log: the log has the name only
  function pvpFoe(btn) {
    var name = btn.dataset.pvfoe;
    btn.disabled = true;
    esiPost('/universe/ids', [name]).then(function (r) {
      var c = ((r && r.characters) || [])[0];
      if (!c) throw new Error('no pilot');
      window.WCUtil.analyse({ kind: 'character', id: c.id, name: c.name, from: '' });
    }).then(function () { btn.disabled = false; }, function () { btn.disabled = false; btn.title = t('pvp.foeNone', name); btn.classList.add('none'); });
  }
  // the utilities page offers the analysis of the list once it is looked up (app/util.js)
  function intelDone() { if (utilOn) window.WCUtil.localReady(intel.res); }
  function intelGroups(asked, chars, aff, nameOf) {
    var by = {}, corps = {};
    chars.forEach(function (c) {
      var a = aff[c.id];
      if (!a) return;
      corps[a.corporation_id] = 1;
      var npc = !a.alliance_id && a.corporation_id < 2000000;   // NPC corporations: 1000000-1999999
      var key = npc ? 'npc' : a.alliance_id ? 'a' + a.alliance_id : 'c' + a.corporation_id;
      (by[key] = by[key] || { key: key, kind: npc ? 'npc' : a.alliance_id ? 'alliance' : 'corporation', id: npc ? 0 : a.alliance_id || a.corporation_id, chars: [] }).chars.push(c.id);
    });
    var groups = Object.keys(by).map(function (k) { var g = by[k]; g.name = nameOf[g.id] || String(g.id); return g; })
      .sort(function (p, q) { return q.chars.length - p.chars.length || p.name.localeCompare(q.name); });
    return { asked: asked, found: chars.length, groups: groups, corps: Object.keys(corps).length, nameOf: nameOf,
      allies: groups.filter(function (g) { return g.kind === 'alliance'; }).length, ids: chars.map(function (c) { return c.id; }),
      people: chars.map(function (c) { return { id: c.id, name: c.name, corp: aff[c.id] ? aff[c.id].corporation_id : 0, ally: (aff[c.id] && aff[c.id].alliance_id) || 0 }; }) };
  }
  // look-alike names (A, A-1, A-2) as one probable player, from app/opmbx.js when it is loaded; an estimate
  var SAME_MAX = 12;
  function sameHtml(r) {
    if (!r.same && window.WCMbx && window.WCMbx.nameGroups) r.same = window.WCMbx.nameGroups(r.people || []);
    var list = r.same || [];
    if (!list.length) return '';
    return '<div class="intel-same"><div class="fac-sub">' + esc(t('intel.same', list.length)) + '</div>' + list.slice(0, SAME_MAX).map(function (g) {
      var tags = [t('intel.same.name')].concat(g.why.sameDay ? [t('intel.same.day')] : [], g.why.sameCorp ? [t('intel.same.corp')] : []);
      return '<div>' + g.chars.map(function (id, k) { return zk('character', id, g.names[k]); }).join(' · ') +
        ' <span class="note">(' + esc(t('intel.same.n', g.chars.length)) + ' · ' + tags.map(esc).join(', ') + ')</span></div>';
    }).join('') + (list.length > SAME_MAX ? '<p class="note">' + esc(t('gc.more', list.length - SAME_MAX)) + '</p>' : '') +
      tipHtml(t('intel.same.note'), t('tip.same')) + '</div>';
  }
  function intelWhere(g) {   // zKillboard stats: top systems of the group lately
    var job = intel;
    job.where[g.key] = { loading: true };
    zkApi('https://zkillboard.com/api/stats/' + (g.kind === 'alliance' ? 'allianceID' : 'corporationID') + '/' + g.id + '/kills/')
      .then(function (d) {
        var top = ((d && d.topLists) || []).filter(function (x) { return x.type === 'solarSystem'; })[0];
        job.where[g.key] = { list: ((top && top.values) || []).map(function (v) { return byId[v.solarSystemID]; }).filter(function (i) { return i != null; }).slice(0, 5) };
      }, function () { job.where[g.key] = { list: [] }; })
      .then(function () { if (job === intel) renderIntel(); });
  }
  // opponent analysis (app/opintel.js): zKillboard through the shared queue, names from ESI, systems as map links
  function opiCtx() {
    return { t: t, lang: function () { return lang; }, nameLang: nl, num: num, isk: iskB, when: when, ago: agoText,
      load: load, save: save, zk: zkApi, esiPost: function (path, body) { return esiPost(path, body); }, loadShips: loadShips, loadScript: loadScript,
      esiGet: function (path, fresh) { return window.WCNet.publicJson(ESI_INTEL + path + ESI_DATE, fresh); },
      // an item's name in the client's language (abyssal modules are in no table here); this ESI call has no dated route
      typeName: function (id, l) { return window.WCNet.publicJson(ESI_INTEL + '/latest/universe/types/' + (+id) + '/?datasource=tranquility&language=' + l).then(function (x) { return x && x.name; }); },
      // how many slots a hull has: [high, mid, low, rig] (ESI dogma attributes)
      typeSlots: function (id) {
        return window.WCNet.publicJson(ESI_INTEL + '/latest/universe/types/' + (+id) + '/?datasource=tranquility').then(function (x) {
          return [14, 13, 12, 1137].map(function (a) { var v = ((x && x.dogma_attributes) || []).filter(function (y) { return y.attribute_id === a; })[0]; return v ? Math.round(v.value) : 0; });
        });
      },
      // the killmails of large groups, written with the web build (tools/build_groups.js)
      site: function (path) { return window.WCNet.fetch((/\.github\.io$/.test(location.hostname) ? '' : webBase()) + path).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); },
      sysLink: function (id) { var i = byId[id]; return i != null ? link(i) : ''; }, sso: window.WCSSO || null,
      sysRegion: function (id) { var i = byId[id]; return i != null && regions[S[i].r] ? regions[S[i].r].id : 0; },
      // the place of a fight: the kind of space, light years between two systems, a name typed by the user, their own system
      sysSpace: function (id) { var i = byId[id]; return i != null ? secClass(S[i]).toLowerCase() : ''; },
      sysLy: function (a, b) { var i = byId[a], j = byId[b]; return i != null && j != null ? ly(S[i], S[j]) : null; },
      sysName: function (id) { var i = byId[id]; return i != null ? nm(S[i]) : ''; },
      findSys: function (q) { var i = sysOf(q.trim()), l = i < 0 ? search(q) : [i]; return l.length ? S[l[0]].id : 0; },
      hereSys: function () { return me.sid || 0; }, sizeName: sizeName,
      regionName: function (id) { var r = regions.filter(function (x) { return x.id === id; })[0]; return r ? nm(r) : String(id); },
      coalOf: function (id) {   // the alliance's coalition on the map (data/coalitions.json and killmails), if any
        var a = id && alliances.filter(function (x) { return x.id === +id; })[0], c = a && a.coal;
        return c ? { key: c.key, name: coalName(c), color: c.base || c.color } : null;
      } };
  }
  function opiGo(btn) {
    var p = String(btn.dataset.opi).split(':'), g = intel.res && intel.res.groups.filter(function (x) { return x.kind === p[0] && x.id === +p[1]; })[0];
    if (utilOn && g) window.WCUtil.analyse({ kind: g.kind, id: g.id, name: g.name });
  }
  function intelSeen(ids) {   // character id -> {system id: 1} on camp or gank killmails of the last hour
    var want = {}, out = {};
    ids.forEach(function (id) { want[id] = 1; });
    if (!window.WCFeed) return out;
    var mark = function (c, sys) { if (want[c]) (out[c] = out[c] || {})[sys] = 1; };
    window.WCFeed.rows().forEach(function (r) { r[8].forEach(function (c) { mark(c, r[3]); }); });
    window.WCFeed.ganks().forEach(function (r) { if (!(r[8] & 4)) r[7].forEach(function (c) { mark(c, r[3]); }); });
    return out;
  }
  // Lancer Dreadnought pilots and jump freighter killers, all time, from zKillboard character stats.
  // Lancer: one among the ships they kill with most (all time or lately), or one lost. Kept in memory for this page only.
  var RISK_MAX = 60, RISK_KM = 5, riskMemo = {}, risk = { busy: false, res: null, ids: [], err: '' };
  function riskOf(d) {
    var g = (d && d.groups) || {}, D = window.WC_SHIPS, lz = !!(g[4594] && g[4594].shipsLost);
    if (d && Array.isArray(d.recentShips)) d.recentShips.forEach(function (v) {
      var r = shipN && shipN[v.shipTypeID];
      if (v.kills > 0 && (+v.groupID || (r && D && D.g[r[1]][0])) === 4594) lz = true;
    });
    ((d && d.topAllTime) || []).concat((d && d.topLists) || []).forEach(function (x) {
      (x.data || x.values || []).forEach(function (v) { var r = shipN && shipN[v.shipTypeID]; if (r && D && D.g[r[1]][0] === 4594) lz = true; });
    });
    return { lz: lz, jf: (g[902] && g[902].shipsDestroyed) || 0 };
  }
  function riskRun() {
    var res = intel.res;
    if (!res || risk.busy) return;
    risk.busy = true; risk.err = ''; risk.res = res; risk.ids = res.ids.slice(0, RISK_MAX);
    renderIntel();
    var todo = risk.ids.filter(function (id) { return !riskMemo[id]; });
    var next = function () {
      if (!todo.length || intel.res !== res) return null;
      var id = todo.shift();
      return zkApi('https://zkillboard.com/api/stats/characterID/' + id + '/kills/').then(function (d) {
        if (intel.res !== res) return;
        var x = riskMemo[id] = riskOf(d);
        renderIntel();
        if (!x.jf) return next();
        // the jump freighter killmails themselves, newest first, for links
        return zkApi('https://zkillboard.com/api/kills/characterID/' + id + '/groupID/902/').then(function (list) {
          if (intel.res !== res) return;
          x.jfk = (Array.isArray(list) ? list : []).map(function (k) { return +k.killmail_id; }).filter(Boolean)
            .sort(function (p, q) { return q - p; }).slice(0, RISK_KM);
          renderIntel(); return next();
        }, function (e) { if (intel.res !== res) return; if (e && e.stop === false) return next(); risk.err = String((e && e.message) || e); return null; });
      }, function (e) {
        if (intel.res !== res) return;
        if (e && e.stop === false) { riskMemo[id] = { lz: false, jf: 0 }; return next(); }   // no stats for this pilot
        risk.err = String((e && e.message) || e); return null;
      });
    };
    loadShips().then(next).then(function () { if (intel.res === res) { risk.busy = false; renderIntel(); } });
  }
  function riskHtml(r) {
    var ids = risk.res === r ? risk.ids : [], done = ids.filter(function (id) { return riskMemo[id]; });
    var hits = done.filter(function (id) { return riskMemo[id].lz || riskMemo[id].jf; })
      .sort(function (p, q) { return riskMemo[q].lz - riskMemo[p].lz || riskMemo[q].jf - riskMemo[p].jf; });
    var h = '<div class="intel-risk"><div class="fac-sub">' + esc(t('risk.title')) + '</div>';
    if (!ids.length) h += '<button type="button" class="link" data-risk-run>' + esc(t('risk.run', Math.min(RISK_MAX, r.ids.length))) + '</button>';
    else h += '<p class="note">' + esc(risk.busy ? t('risk.prog', done.length, ids.length) : t('risk.done', done.length, hits.length)) + '</p>' +
      hits.map(function (id) {
        var x = riskMemo[id];
        return '<div>' + zk('character', id, r.nameOf[id] || id) + (x.lz ? ' <span class="lz-tag">' + esc(t('risk.lz')) + '</span>' : '') +
          (x.jf ? ' ' + (x.jfk && x.jfk.length ? kmLink(x.jfk[0], '<span class="lz-tag">' + esc(t('risk.jf', num(x.jf))) + '</span>') +
            ' <span class="risk-km note">' + esc(t('risk.km')) + ' ' + x.jfk.map(function (k, n) { return kmLink(k, String(n + 1)); }).join(' · ') + '</span>' :
            '<span class="lz-tag">' + esc(t('risk.jf', num(x.jf))) + '</span>') : '') + '</div>';
      }).join('') + (risk.err ? '<p class="note">' + esc(t('intel.err', risk.err)) + '</p>' : '');
    return h + tipHtml(t('risk.note', RISK_MAX), t('tip.risk')) + '</div>';
  }
  function renderIntel() {
    var out = $('intelOut'), r = intel.res;
    if (!out) return;
    if ($('intelRun')) $('intelRun').disabled = intel.busy;
    $('intelSum').textContent = r ? t('intel.sumShort', r.found) : '';
    if (intel.busy) { out.innerHTML = '<p class="note">' + esc(t('loadingShort')) + '</p>'; return; }
    if (intel.err) { out.innerHTML = '<p class="note">' + esc(t('intel.err', intel.err)) + '</p>'; return; }
    if (!r) { out.innerHTML = ''; return; }
    var max = r.groups.length ? r.groups[0].chars.length : 1;
    var h = (intel.from ? '<p class="ds-from">' + esc(t('share.from', when(new Date(intel.from).toISOString()), agoText(intel.from))) + '</p>' : '') +
      '<p class="intel-sum">' + esc(t('intel.sum', r.found, r.allies, r.corps)) + (r.asked > r.found ? ' · ' + esc(t('intel.miss', r.asked - r.found)) : '') + '</p>';
    h += '<ul class="intel-list">' + r.groups.slice(0, 15).map(function (g) {
      var a = g.kind === 'alliance' ? allyObj(g.id) : null, color = g.kind === 'npc' ? NPC : a ? allianceColor(a) : indieColor(g.id);
      var name = g.kind === 'npc' ? esc(t('intel.npc')) : zk(g.kind, g.id, g.name), w = intel.where[g.key], where = '';
      if (w && w.loading) where = '<div class="intel-where note">' + esc(t('loadingShort')) + '</div>';
      else if (w && w.list.length) where = '<div class="intel-where"><span class="note">' + esc(t('intel.where')) + '</span> ' + w.list.map(function (i) { return link(i); }).join(' · ') + '</div>';
      var coalTip = a && a.coal && !a.coal.solo ? ' title="' + esc(coalName(a.coal)) + '"' : '';
      var logo = g.kind === 'npc' ? '<span class="intel-logo"></span>' : '<img class="intel-logo" src="https://images.evetech.net/' + (g.kind === 'alliance' ? 'alliances/' : 'corporations/') + (+g.id) + '/logo?size=32" width="20" height="20" alt="" loading="lazy">';
      return '<li><div class="intel-row"><span class="sw-inline" style="background:' + color + '"' + coalTip + '></span>' + logo + '<span class="intel-name"' + coalTip + '>' + name +
        (utilOn && g.kind !== 'npc' ? ' <button type="button" class="link opi-go" data-opi="' + esc(g.kind + ':' + g.id) + '" title="' + esc(t('opi.goTip')) + '">' + esc(t('opi.run')) + '</button>' : '') + '</span>' +
        '<span class="intel-bar"><i style="width:' + Math.max(4, Math.round(g.chars.length / max * 100)) + '%"></i></span><span class="num">' + g.chars.length + '</span></div><div class="intel-more">' + (intelAct ? intelAct.groupHtml(g) : '') + where + '</div></li>';
    }).join('') + '</ul>';
    if (r.groups.length > 15) h += '<p class="note">' + esc(t('gc.more', r.groups.length - 15)) + '</p>';
    if (intelAct) h += intelAct.pilotsHtml();
    h += sameHtml(r);
    if (canRefresh()) h += riskHtml(r);
    if (window.WCFeed && (state.layers.gatecamp || alertWatch())) {
      var seen = intelSeen(r.ids), ids = Object.keys(seen);
      h += '<div class="intel-seen"><div class="fac-sub">' + esc(t('intel.seen', ids.length)) + '</div>' + ids.slice(0, 10).map(function (c) {
        return '<div>' + zk('character', +c, r.nameOf[c] || c) + ' · ' + Object.keys(seen[c]).map(function (sid) { var i = byId[sid]; return i != null ? link(i) : ''; }).join(' · ') + '</div>';
      }).join('') + '</div>';
    } else {
      h += '<p class="note">' + esc(t('intel.feedOff')) + '</p>';
    }
    var open = {}, name = function (d) { return d.dataset.k || d.querySelector('summary').textContent; };
    [].forEach.call(out.querySelectorAll('details'), function (d) { open[name(d)] = d.open; });
    out.innerHTML = h;
    [].forEach.call(out.querySelectorAll('details'), function (d) { if (open[name(d)] != null) d.open = open[name(d)]; });   // an answer that comes in does not fold an open note
  }
  // ---------- fight analysis from the client's game logs (app/pvplog.js); files stay on the device ----------
  var pvp = { logs: [], fights: [], battles: [], skipped: [], busy: false, open: '', shared: '' };
  var PVP_MAX = 64 * 1024 * 1024;
  var sysByName = null;
  function sysOf(name) {
    if (!name) return -1;
    if (!sysByName) { sysByName = Object.create(null); S.forEach(function (s) { s.search.forEach(function (n) { if (!(n in sysByName)) sysByName[n] = s.i; }); }); }
    var i = sysByName[String(name).toLowerCase()];
    return i == null ? -1 : i;
  }
  var pvpHooked = false, pvpGeneration = 0;
  function pvpRead(files) {
    files = Array.prototype.slice.call(files || []).filter(function (f) { return /\.txt$/i.test(f.name) || !f.type || f.type === 'text/plain'; });
    if (!files.length || pvp.busy) return;
    var generation = pvpGeneration;
    pvp.busy = true; renderPvp();
    Promise.all([featureScript('pvpLogSource', 'WCPvp'), featureScript('pvpViewSource', 'WCPvpView')]).then(function () {
      if (generation !== pvpGeneration) return;
      if (!pvpHooked) { window.WCPvpView.hook(document, pvpApi); pvpHooked = true; }
      return parsePvpFiles(files);
    }).catch(function () {
      if (generation !== pvpGeneration) return;
      pvp.busy = false; renderPvp();
      featureRetry($('pvpOut'), 'util.pvp', function () { pvpRead(files); });
    });
  }
  // the game opens a new file at every login: one listener and one start are one session, whatever the file is called.
  // A copy adds nothing, one that has grown since or holds another part adds what is new in it
  function addPvpLog(l) {
    var at = -1, W = window.WCPvp;
    pvp.logs.forEach(function (x, i) {
      if (at < 0 && x.listener === l.listener && x.started === l.started && (l.listener && l.started || x.file === l.file)) at = i;
    });
    var was = at < 0 ? null : pvp.logs[at], old = [];
    if (was) {
      var a = was.events.length < l.events.length ? l : was, b = a === l ? was : l, had = Object.create(null), more = [];
      a.events.forEach(function (e) { var k = JSON.stringify(e); had[k] = (had[k] || 0) + 1; });
      b.events.forEach(function (e) { var k = JSON.stringify(e); if (had[k]) had[k]--; else more.push(e); });
      if (a === was && !more.length) return;
      l = Object.assign({}, a, { events: more.length ? a.events.concat(more).sort(function (x, y) { return x.t - y.t; }) : a.events });
      old = pvp.fights.filter(function (f) { return f.log === at; });
      pvp.fights = pvp.fights.filter(function (f) { return f.log !== at; });
      pvp.logs[at] = l;
    } else at = pvp.logs.push(l) - 1;
    W.fights(l).forEach(function (f) {
      f.log = at;
      var same = old.filter(function (x) { return x.start === f.start && x.end === f.end && x.events.length === f.events.length; })[0];
      pvp.fights.push(same || f);   // an unchanged fight stays the same one, with the report made of it
    });
  }
  function parsePvpFiles(files) {
    var skipped = [], generation = pvpGeneration;
    return Promise.all(files.map(function (f) {
      if (f.size > PVP_MAX) { skipped.push(f.name); return null; }
      return f.arrayBuffer().then(function (buf) { return window.WCPvp.parse(window.WCPvp.decode(buf), f.name); }, function () { skipped.push(f.name); return null; });
    })).then(function (logs) {
      if (generation !== pvpGeneration) return;
      logs.forEach(function (l) { if (l) addPvpLog(l); });
      pvp.skipped = skipped;
      pvp.fights.sort(function (a, b) { return b.start - a.start; });
      pvp.battles = window.WCPvp.fleet(pvp.fights);
      refreshPvpReports();
      pvp.busy = false; pvp.open = '';
      renderPvp();
      pvpCheckNames();
      pvpGuessSys();
    });
  }
  // names that look like pilots but aren't characters to ESI are NPCs (some NPCs carry brackets in newer logs);
  // asked once per name for the session, and only a lookup that worked changes anything
  var pvpChars = Object.create(null), pvpAsked = Object.create(null);
  function pvpCheckNames() {
    var P = window.WCPvp, ask = P.playerNames(pvp.fights, pvp.battles).filter(function (n) { return !pvpAsked[n.toLowerCase()]; });
    function apply() {
      var known = Object.keys(pvpAsked);
      P.demote(pvp.fights, pvp.battles, pvpChars, known);
      Object.keys(rep).forEach(function (k) { if (/^[fb]:/.test(k) && !rep[k].r && !rep[k].busy) delete rep[k]; });   // reports not made yet pick up the new sides
      renderPvp();
    }
    if (!ask.length) { if (Object.keys(pvpAsked).length) apply(); return; }
    Promise.all(chunks(ask.slice(0, 1500), 500).map(function (c) {
      return esiPost('/universe/ids', c).then(function (r) {
        c.forEach(function (n) { pvpAsked[n.toLowerCase()] = 1; });
        ((r && r.characters) || []).forEach(function (x) { pvpChars[String(x.name).toLowerCase()] = 1; });
      }, function () { return null; });
    })).then(apply);
  }
  function pvpShown() {
    var only = $('pvpOnly').checked;
    return pvp.fights.filter(function (f) { return !only || f.players > 0; });
  }
  function dur(secs) { secs = Math.round(secs); return Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'); }
  function kNum(v) { return v >= 10000 ? iskShort(v).replace(/ ISK$/, '') : num(Math.round(v)); }
  // charts and tables come from app/pvpview.js; these are the map's own helpers it needs
  var pvpApi = {
    t: t, esc: esc, num: num, kNum: kNum, pct: pct, dur: dur,
    quality: function () { return window.WCPvp.quality(lang); },
    clock: function (ms) { var d = new Date(ms); return 'EVE ' + [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()].map(function (v) { return String(v).padStart(2, '0'); }).join(':'); }
  };
  function pvpLinks(sys, start, zk) {
    var i = sysOf(sys);
    if (i < 0 && !sys && zk && zk.id) { i = S.findIndex(function (x) { return x.id === zk.id; }); if (i < 0) return '<div class="pvp-links">' + brLinks(zk.id, start) + '</div>'; }
    return i >= 0 ? '<div class="pvp-links">' + link(i, t('pvp.show')) + ' · ' + brLinks(S[i].id, start) + '</div>' : '';
  }
  function pvpDetail(f) { return repBox(fightRep(f)) + window.WCPvpView.fight(pvpApi, f) + pvpLinks(f.sys, f.start, f.zk); }
  // x: the fight or fleet; its zk is where its own characters' zKillboard records put it (the log named no system)
  function pvpWhere(sys, x) {
    var i = sysOf(sys), z = x && x.zk;
    return i >= 0 ? nm(S[i]) : sys || (z && z.name) || t(z && z.busy ? 'pvp.sysFind' : 'pvp.noSys');
  }
  function pvpSpark(f) { return window.WCPvpView.spark(f.bins, function (b) { return [b[0], b[1]]; }); }
  function pvpBattleSpark(b) { return window.WCPvpView.spark(b.bins, function (x) { return [x[1].reduce(function (s, v) { return s + v; }, 0), x[2].reduce(function (s, v) { return s + v; }, 0)]; }); }
  function renderPvp() {
    var out = $('pvpOut');
    if (!out) return;
    $('pvpPick').disabled = pvp.busy;
    $('pvpOpts').hidden = !pvp.logs.length;
    if (pvp.busy) { out.innerHTML = '<p class="note">' + esc(t('pvp.reading')) + '</p>'; $('pvpSum').textContent = ''; return; }
    if (pvp.shared && !pvp.logs.length) pvpApi.w = out.clientWidth || pvpApi.w;
    var list = pvpShown(), h = repSharedBox();
    $('pvpSum').textContent = pvp.logs.length ? t('pvp.sum', list.length) : '';
    if (pvp.skipped.length) h += '<p class="note">' + esc(t('pvp.skip', pvp.skipped.join(', '))) + '</p>';
    if (!pvp.logs.length) { out.innerHTML = h; return; }
    var events = pvp.logs.reduce(function (s, l) { return s + l.events.length; }, 0);
    var who = pvp.logs.map(function (l) { return l.listener; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    h += '<p class="pvp-head">' + esc(who.join(', ')) + (who.length ? ' · ' : '') + esc(t('pvp.files', pvp.logs.length)) + '</p>';
    if (!events) { out.innerHTML = h + '<p class="note">' + esc(t('pvp.empty')) + '</p>'; return; }
    if (!list.length) { out.innerHTML = h + '<p class="note">' + esc(t(pvp.fights.length ? 'pvp.none' : 'pvp.noFights')) + '</p>'; return; }
    var many = who.length > 1, inBattle = [], body = '';
    // wide screen: list on the left, the chosen fight on the right; narrow: it opens under its row
    var W = out.clientWidth, wide = W >= 980;
    pvp.wide = wide;
    pvpApi.w = wide ? W - 400 - 33 : W;
    // fleet battles: logs of different characters that fought the same fight
    var battles = pvp.battles.filter(function (b) { return b.fights.some(function (f) { return list.indexOf(f) >= 0; }); });
    battles.forEach(function (b) { inBattle = inBattle.concat(b.fights); });
    if (wide && !pvp.open) pvp.open = battles.length ? 'b0' : 'f' + pvp.fights.indexOf(list[0]);
    function item(key, cls, row, detail) {
      var open = pvp.open === key;
      if (open && wide) body = detail();
      return '<li class="pvp-f' + cls + (open ? ' open' : '') + '"><button type="button" class="pvp-row" data-pvp="' + key + '" aria-' + (wide ? 'current' : 'expanded') + '="' + open + '">' + row + '</button>' +
        (open && !wide ? '<div class="pvp-body">' + detail() + '</div>' : '') + '</li>';
    }
    var side = '';
    if (battles.length) {
      side += '<h3 class="pv-h">' + esc(t('pvp.fleet')) + '</h3><ul class="pvp-list">' + battles.slice(0, 20).map(function (b, k) {
        var opp = b.targets.concat(b.sources).map(function (x) { return x.name; }).filter(function (x, i, arr) { return arr.indexOf(x) === i; }).length;
        return item('b' + k, ' fleet',
          '<span class="pvp-when">' + esc(rowWhen(b.start)) + '</span>' +
          '<span class="pvp-where">' + esc(pvpWhere(b.sys, b)) + ' <span class="pvp-tag fleet">' + esc(t('pvp.fleetN', b.pilots.length)) + '</span></span>' +
          '<span class="pvp-dmg"><b class="d-out">' + kNum(b.out.dmg) + '</b> / <b class="d-in">' + kNum(b.in.dmg) + '</b></span>' +
          '<span class="pvp-meta note">' + rowEve(b.start) + dur(b.secs) + (opp ? ' · ' + esc(t('pvp.oppN', opp)) : '') + ' · ' + esc(b.pilots.map(function (p) { return p.name; }).join(', ')) + '</span>' + pvpBattleSpark(b),
          function () { return repBox(battleRep(b)) + window.WCPvpView.battle(pvpApi, b) + pvpLinks(b.sys, b.start, b.zk); });
      }).join('') + '</ul><h3 class="pv-h">' + esc(t('pvp.each')) + '</h3>';
    } else if (many) {
      side += '<p class="note">' + esc(t('pvp.fleetHint')) + '</p>';
    }
    side += '<ul class="pvp-list">' + list.slice(0, 50).map(function (f) {
      var k = pvp.fights.indexOf(f);
      return item('f' + k, '',
        '<span class="pvp-when">' + esc(rowWhen(f.start)) + '</span>' +
        '<span class="pvp-where">' + esc(pvpWhere(f.sys, f)) + (many ? ' <span class="note">' + esc(f.listener) + '</span>' : '') +
        (inBattle.indexOf(f) >= 0 ? ' <span class="pvp-tag fleet">' + esc(t('pvp.inFleet')) + '</span>' : '') + '</span>' +
        '<span class="pvp-dmg"><b class="d-out">' + kNum(f.out.dmg) + '</b> / <b class="d-in">' + kNum(f.in.dmg) + '</b></span>' +
        '<span class="pvp-meta note">' + rowEve(f.start) + dur(f.secs) + (f.players ? ' · ' + esc(t('pvp.pilots', f.players)) : '') + '</span>' + pvpSpark(f),
        function () { return pvpDetail(f) + kmOfFight(f); });
    }).join('') + '</ul>';
    if (list.length > 50) side += '<p class="note">' + esc(t('gc.more', list.length - 50)) + '</p>';
    h += wide ? '<div class="pvp-wide"><div class="pvp-side">' + side + '</div><div class="pvp-pane">' + (body || '<p class="note">' + esc(t('pvp.pickOne')) + '</p>') + '</div></div>' : side;
    out.innerHTML = h;
  }
  // ---- recent kills and losses of the logged-in character (esi-killmails), details from the public killmail endpoint ----
  var KM_SCOPE = 'esi-killmails.read_killmails.v1';
  var KM_MAX = 20, KM_TTL = 300000, km = { id: 0, list: null, busy: false, err: '', at: 0 }, kmBodies = {};
  // the fight analysis window is on screen: open in the side panel, or the page shown in the utility tab
  function pvpOnScreen() {
    var d = $('pvpCard');
    if (!d || !d.open) return false;
    return !d.closest('#util') || (curView === 'util' && window.WCUtil.pageKey() === 'pvp');
  }
  function kmLoad() {
    var A = sso(), c = meChar();
    if (!c || !A.has(KM_SCOPE, c.id) || km.busy || ($('pvpCard') && !pvpOnScreen()) || (km.id === c.id && km.list && Date.now() - km.at < KM_TTL)) return;
    if (km.id !== c.id) km.list = null;
    var request = km;
    km.busy = true; km.id = c.id; km.err = ''; renderKm();
    A.esi('/characters/' + c.id + '/killmails/recent/').then(function (r) {
      if (km !== request) return [];
      var refs = (Array.isArray(r.body) ? r.body : []).slice(0, KM_MAX);
      return Promise.all(refs.map(function (x) { return kmBody(x.killmail_id, x.killmail_hash, c.id).catch(function () { return null; }); }));
    }).then(function (list) {
      if (km !== request || km.id !== c.id) return;
      km.list = list.filter(Boolean).sort(function (a, b) { return b.t - a.t; }); km.at = Date.now(); km.busy = false;
      renderKm(); renderPvp();
    }, function (e) { if (km !== request) return; km.busy = false; km.err = ssoFail(e); renderKm(); });
  }
  function kmBody(id, hash, who) {
    var key = id + ':' + who, bodies = kmBodies;
    if (kmBodies[key]) return Promise.resolve(kmBodies[key]);
    return window.WCNet.publicJson(ESI_INTEL + '/killmails/' + (+id) + '/' + encodeURIComponent(hash) + '/' + ESI_DATE)
      .then(function (k) {
        var v = k.victim || {};
        return (bodies[key] = { id: +id, t: Date.parse(k.killmail_time), sys: k.solar_system_id, ship: v.ship_type_id, loss: v.character_id === who });
      });
  }
  // names in the list: ships from data/ships.js, other types and wormhole systems by their ESI name. Until those
  // arrive the row says "wormhole system" / "unknown ship", never the bare id; kmMiss redraws the list when they come
  var kmMiss = false;
  function kmSys(id) {
    var i = byId[id];
    if (i != null) return link(i);
    if (esiNames[id]) return esc(esiNames[id].n);
    kmMiss = true; needNames([id]);
    return '<span title="' + (+id) + '">' + esc(t(+id >= 31000000 && +id < 32000000 ? 'km.whSys' : 'km.someSys')) + '</span>';
  }
  function kmShip(id) {
    if (!shipN) { kmMiss = true; loadShips(); }
    var n = typeName(id);
    if (n.charAt(0) !== '#') return esc(n);
    kmMiss = true;
    return '<span title="' + (+id) + '">' + esc(t('km.someShip')) + '</span>';
  }
  function kmNamesCame() {
    if (!kmMiss) return;
    kmMiss = false;
    renderKm();
    if (pvp.fights.length) renderPvp();
  }
  function kmRow(k) {
    return '<li><span class="km-tag' + (k.loss ? ' loss' : '') + '">' + esc(t(k.loss ? 'km.loss' : 'km.kill')) + '</span> ' + esc(when(new Date(k.t).toISOString())) +
      ' · ' + kmSys(k.sys) + ' · ' + shipIcon(k.ship) + kmShip(k.ship) + ' ' + kmLink(k.id, 'zKill') + '</li>';
  }
  function renderKm() {
    var box = $('pvpKm'), c = meChar();
    if (!box) return;
    box.hidden = !c;
    if (!c) return;
    var h = '<h3 class="pvp-km-h">' + esc(t('km.title', c.name)) + '</h3>';
    if (!sso().has(KM_SCOPE, c.id)) {
      box.innerHTML = h + '<button type="button" data-km-grant>' + esc(t('km.grant')) + '</button>';
      box.querySelector('[data-km-grant]').onclick = function () {
        var request = km;
        sso().login([KM_SCOPE], false, c.id).catch(function (e) {
          if (request === km) { km.err = ssoFail(e); renderKm(); }
        });
      };
      if (km.err) { var note = document.createElement('p'); note.textContent = km.err; box.appendChild(note); }
      return;
    }
    if (km.err) h += '<p class="note">' + esc(km.err) + '</p>';
    else if (!km.list) h += '<p class="note">' + esc(t('sso.reading')) + '</p>';
    else if (!km.list.length) h += '<p class="note">' + esc(t('km.none')) + '</p>';
    else h += '<ul class="pvp-km-list">' + km.list.map(kmRow).join('') + '</ul>';
    box.innerHTML = h;
  }
  // killmails inside a fight read from the game logs: same system, from a minute before to three minutes after
  function kmOfFight(f) {
    if (!km.list || !meChar()) return '';
    var i = sysOf(f.sys), id = i >= 0 ? S[i].id : null, a = f.start - 60000, b = f.start + (f.secs + 180) * 1000;
    var list = km.list.filter(function (k) { return k.t >= a && k.t <= b && (id == null || k.sys === id); });
    return list.length ? '<div class="pvp-kms"><span class="note">' + esc(t('km.match')) + '</span><ul class="pvp-km-list">' + list.map(kmRow).join('') + '</ul></div>' : '';
  }
  // ---- fight report: the killmails zKillboard lists for the fight's system and time (app/pvpreport.js) ----
  // per fight or battle {o: what to look for, busy, err, r: report, capped}; killmail bodies are kept for the session
  var rep = {}, repBodies = {};
  function uniqNames(list) { var seen = Object.create(null); return list.filter(function (n) { var k = String(n || '').toLowerCase(); if (!k || seen[k]) return false; seen[k] = 1; return true; }); }
  function fxName(fx) { return t('pvp.fx.' + fx); }
  function clearPvpLogs() {
    guessRun++; pvpGeneration++;
    Object.keys(rep).forEach(function (key) { if (/^[fb]:/.test(key)) delete rep[key]; });
    pvp.busy = false; pvp.logs = []; pvp.fights = []; pvp.battles = []; pvp.skipped = []; pvp.open = ''; renderPvp();
  }
  // a report the player has read is built again when a new log changed its fight, without asking for the killmails it has
  function refreshPvpReports() {
    Object.keys(rep).forEach(function (key) {
      if (!/^[fb]:/.test(key)) return;
      var old = rep[key], fs = old.o.fights, b = key.charAt(0) === 'b';
      var like = function (f) { return f.listener === fs[0].listener && f.log === fs[0].log && f.start === fs[0].start; };
      var now = b ? pvp.battles.filter(function (x) { return x.fights.some(like); })[0] : pvp.fights.filter(like)[0], list = !now ? [] : b ? now.fights : [now];
      if (list.length === fs.length && fs.every(function (f) { return list.indexOf(f) >= 0; })) return;
      delete rep[key];
      if (!now || !old.got) return;
      var st = b ? battleRep(now) : fightRep(now), w = window.WCPvpReport.range(st.o.start, st.o.end);
      st.o.sysId = old.o.sysId;
      if (old.win && old.win.from <= w.from && old.win.to >= w.to) st.kept = old.got;
      repRun(st.o.key);
    });
  }
  function fightRep(f) {
    var key = 'f:' + f.listener + ':' + f.start + ':' + f.log;
    var hold = f.marks.filter(function (m) { return m.fx === 'scram' || m.fx === 'point'; }).slice(0, 4).map(function (m) {
      return { t: (m.t - f.start) / 1000, from: m.dir === 'in' ? m.who : f.listener, to: m.dir === 'in' ? f.listener : m.who, fx: fxName(m.fx) };
    });
    return rep[key] = rep[key] || { o: { key: key, sys: f.sys, start: f.start, end: f.end, secs: f.secs, hold: hold,
      ships: window.WCPvp.shipsOf([f]), fights: [f],
      us: uniqNames([f.listener].concat(f.mates)), usIds: f.charId ? [f.charId] : [], them: uniqNames(f.foes.filter(function (x) { return x.player; }).map(function (x) { return x.name; })) } };
  }
  function battleRep(b) {
    var key = 'b:' + b.start + ':' + b.sys, us = b.pilots.map(function (p) { return p.name; });
    b.fights.forEach(function (f) { us = us.concat(f.mates); });
    var hold = (b.tackle || []).map(function (x) { return { t: (x.first - b.start) / 1000, from: x.name, to: x.on[0], fx: fxName(x.fx.scram ? 'scram' : 'point') }; })
      .sort(function (x, y) { return x.t - y.t; }).slice(0, 4);
    return rep[key] = rep[key] || { o: { key: key, sys: b.sys, start: b.start, end: b.end, secs: b.secs, hold: hold, us: uniqNames(us), usIds: (b.charIds || []).slice(),
      ships: window.WCPvp.shipsOf(b.fights), fights: b.fights, src: b,
      them: uniqNames(b.targets.concat(b.sources).filter(function (x) { return x.player; }).map(function (x) { return x.name; })) } };
  }
  function repApi() {
    var U = window.WCUtil || {};
    return { t: t, esc: esc, num: num, dur: dur, clock: pvpApi.clock, km: kmLink,
      isk: function (v) { return iskShort(v); },
      // the game's hull class bracket and Tech II / faction corner mark for a ship (data/ships.js)
      gradeName: U.gradeName || null, brk: U.brkOf || null, metaOf: U.metaOf || null, metaTag: U.metaTag || null,
      when: fightWhen, eve: eveWhen,
      name: function (id) { return id ? nameFor(id) : ''; },
      group: function (g) { return nameFor(g.al || g.co); },
      tick: function (g) { return tickers[g.al || g.co] || ''; },
      ship: function (id) { return typeName(id); } };
  }
  function repOpts(st) {
    var o = st.o, i = sysOf(o.sys);
    return { key: o.key, where: pvpWhere(o.sys), start: o.start, secs: o.secs, hold: o.hold, capped: st.capped, got: st.got, win: st.win,
      share: st.r && o.sysId ? { save: !isDesktop } : null,
      r3: st.r && o.sysId && window.HTMLCanvasElement ? { busy: st.r3busy, err: st.r3err } : null,
      w: Math.round(Math.max(320, Math.min(900, pvpApi.w || 640))),
      related: o.sysId ? brLinks(o.sysId, o.start) : i >= 0 ? brLinks(S[i].id, o.start) : '', log: st.r ? repLog(st) : null, noLog: !!o.war };
  }
  // what the uploaded logs add to the report: ewar and neuts, weapons, when each ship came and went; deaths from the killmails
  function repLog(st) {
    if (st.logFor === st.r) return st.log;
    var W = window.WCPvp, d = W && W.detail ? W.detail(st.o.fights || []) : null, byId = {}, died = Object.create(null);
    Object.keys(st.byName || {}).forEach(function (n) { byId[st.byName[n]] = n; });
    ((st.r && st.r.kms) || []).forEach(function (k) {
      var n = k.v && k.v.c && byId[k.v.c];
      if (n && !(k.v.ship && window.WCPvpReport.isPod(k.v.ship)) && (!died[n] || k.t < died[n])) died[n] = k.t;
    });
    // a character's own log never names their ship: take it from the killmails they are on
    var flew = Object.create(null);
    ((st.r && st.r.kms) || []).forEach(function (k) {
      [k.v].concat(k.a || []).forEach(function (x) {
        var n = x && x.c && byId[x.c];
        if (n && x.ship && !window.WCPvpReport.isPod(x.ship) && !flew[n]) flew[n] = typeName(x.ship);
      });
    });
    if (d) d.times.concat(d.guns).forEach(function (x) { if (!x.ship) x.ship = flew[x.name.toLowerCase()] || ''; });
    st.logFor = st.r; st.log = d ? { d: d, died: died } : null;
    return st.log;
  }
  // while a report is read: a big box with a moving bar, which fight it is, the step and how many killmails so far
  function repLoadText(st) {
    var g = st.prog || {}, step = t('rp.st.' + (g.step || 'names'));
    if (g.read) step += ' · ' + (g.listed ? t('rp.readOf', g.read, g.listed) : t('rp.readN', g.read));
    return step;
  }
  function repLoadBox(st) {
    var o = st.o;
    return '<div class="rp-load" role="status" aria-live="polite" data-rp-load="' + esc(o.key) + '">' +
      '<div class="rp-load-ring" aria-hidden="true"></div>' +
      '<b class="rp-load-h">' + esc(t('rp.loading')) + '</b>' +
      '<span class="rp-load-where">' + esc(pvpWhere(o.sys) + ' · ' + fightWhen(o.start)) + '</span>' +
      '<span class="rp-load-bar" aria-hidden="true"><i></i></span>' +
      '<span class="rp-load-step">' + esc(repLoadText(st)) + '</span>' +
      '<span class="note rp-load-note">' + esc(t('rp.loadNote')) + '</span></div>';
  }
  // only the step line changes while reading: no full redraw for every killmail
  function repProg(st, step) {
    var g = st.prog = st.prog || { read: 0, listed: 0, seen: {}, ids: {} };
    if (step) g.step = step;
    if (g.tick) return;
    g.tick = setTimeout(function () {
      g.tick = 0;
      if (!st.busy || rep[st.o.key] !== st) return;
      var el = document.querySelector('[data-rp-load="' + (window.CSS && CSS.escape ? CSS.escape(st.o.key) : st.o.key) + '"] .rp-load-step');
      if (el) el.textContent = repLoadText(st);
    }, 150);
  }
  function repBox(st) {
    if (!window.WCPvpReport) return '';
    if (st.r) return window.WCPvpReport.report(repApi(), st.r, repOpts(st)) + repDeepBox(st);
    var k = esc(st.o.key);
    if (st.busy) return repLoadBox(st);
    if (st.needSys) return '<div class="rp-go rp-sys"><span class="note">' + esc(st.err) + '</span>' +
      '<span class="rp-sys-row"><input type="text" class="rp-sys-in" maxlength="40" spellcheck="false" autocomplete="off" data-rp-sys="' + k + '" placeholder="' + esc(t('rp.sysPh')) + '" aria-label="' + esc(t('rp.sysPh')) + '">' +
      '<button type="button" class="rp-btn main" data-rp-sysgo="' + k + '">' + esc(t('rp.sysGo')) + '</button></span></div>';
    return '<div class="rp-go"><button type="button" class="rp-btn main" data-rp-go="' + k + '">' + esc(t(st.err ? 'rp.retry' : 'rp.make')) + '</button>' +
      '<span class="note">' + esc(st.err || t('rp.makeNote')) + '</span><span class="note rp-warn">' + esc(t('rp.zkWarn')) + '</span></div>';
  }
  // the fight's killmails as the live feed kept them ({killmail_id, zkb} like a zKillboard list), or null when the
  // feed can't vouch for the whole fight: a fight from the live kills needs every one of its killmails with a hash,
  // a fight from logs needs the feed to have read without a gap from before the fight to well after it
  var FEED_LATE = 10 * 60000;   // killmails reach zKillboard a few minutes after the fight
  // f over every item, n at a time, results in order (ESI is kind, but not to hundreds of requests at once)
  function repPool(items, n, f) {
    var out = new Array(items.length), at = 0;
    var lane = function () {
      if (at >= items.length) return Promise.resolve();
      var k = at++;
      return Promise.resolve().then(function () { return f(items[k]); }).then(null, function () { return null; }).then(function (v) { out[k] = v; return lane(); });
    };
    var lanes = [];
    for (var j = 0; j < Math.min(n, items.length); j++) lanes.push(lane());
    return Promise.all(lanes).then(function () { return out; });
  }
  function repFeedCovers(w) {
    var F = window.WCFeed, f = F && F.status ? F.status() : null, all = F && F.kills ? F.kills() : [];
    var oldest = all.reduce(function (m, r) { return Math.min(m, r[2]); }, Infinity);
    return !!(f && f.since && !f.err && all.length && w.from >= f.since && w.from >= oldest && w.to <= (f.checkedAt || 0) - FEED_LATE);
  }
  // where the log's own pilots killed or died then, from the live feed; null when the feed doesn't cover the fight
  function repFeedWhere(ids, w) {
    if (!ids.length || !repFeedCovers(w)) return null;
    var mine = {}, n = {}, best = 0;
    ids.forEach(function (id) { mine[id] = 1; });
    window.WCFeed.kills().forEach(function (r) {
      if (r[2] < w.from || r[2] > w.to || !r[11]) return;
      if (mine[r[6][0]] || r[8].some(function (a) { return mine[a[0]]; })) n[r[3]] = (n[r[3]] || 0) + 1;
    });
    Object.keys(n).forEach(function (k) { if (!best || n[k] > n[best]) best = +k; });
    return best;
  }
  function repFeed(o, sid, w) {
    var F = window.WCFeed;
    if (!F || !F.kills || !sid) return null;
    var all = F.kills(), rows = all.filter(function (r) { return r[3] === sid && r[2] >= w.from && r[2] <= w.to; });
    if (!rows.length || rows.some(function (r) { return !r[11]; })) return null;
    if (o.war) {
      var have = {};
      rows.forEach(function (r) { have[r[1]] = 1; });
      if ((o.ids || []).some(function (id) { return !have[id]; })) return null;
    } else if (!repFeedCovers(w)) return null;
    return rows.map(function (r) { return { killmail_id: r[1], zkb: { hash: r[11], totalValue: r[5], droppedValue: r[12] || 0, locationID: r[13] || 0 } }; });
  }
  function repBody(e) {
    var id = +e.killmail_id, h = e.zkb && e.zkb.hash;
    if (!id || !h) return Promise.resolve(null);
    return repBodies[id] || (repBodies[id] = window.WCNet.publicJson(ESI_INTEL + '/killmails/' + id + '/' + encodeURIComponent(h) + '/' + ESI_DATE)
      .then(function (b) { return window.WCPvpReport.norm(b, e.zkb); }, function () { delete repBodies[id]; return null; }));
  }
  // names for the report's pilots and groups before it is drawn (one call per 1000; a bad id splits the call)
  function repNames(r) {
    var want = {};
    function add(id) { if (id && !esiNames[id] && !allyObj(id)) want[id] = 1; }
    r.sides.forEach(function (s) { s.tiles.forEach(function (x) { add(x.c); }); s.groups.forEach(function (g) { add(g.al || g.co); }); });
    if (r.top) { add(r.top.v.c); add(r.top.v.al || r.top.v.co); r.top.a.forEach(function (x) { if (x.fb) add(x.c); }); }
    // the damage scene: the top dealers, the few who did most of each loss, and the weapons they used (type names)
    (r.dealers || []).forEach(function (l) { l.slice(0, 8).forEach(function (x) { add(x.c); add(x.al || x.co); if (x.w && !(shipN && shipN[x.w])) add(x.w); }); });
    r.kms.forEach(function (k) {
      (k.a || []).filter(function (x) { return x.d; }).sort(function (x, y) { return y.d - x.d; }).slice(0, 3).forEach(function (x) {
        add(x.c); if (x.w && !(shipN && shipN[x.w])) add(x.w);
      });
    });
    function ask(list) { return namesAsk(list, function (x) { esiNames[x.id] = { n: x.name, c: x.category }; }); }
    var ids = Object.keys(want).map(Number);
    return Promise.all(chunks(ids, 1000).map(ask)).then(function () { if (ids.length) namesSaveSoon(); });
  }
  // the fight's system from killmails of its own pilots when the log can't say (a wormhole jump writes no line):
  // the listener's own killmails first (already read), then zKillboard's lists for up to three of the pilots
  function repFindSys(hint, w, now, skip, zk, body) {
    zk = zk || zkApi; body = body || repBody;
    var P = window.WCPvpReport, own = P.where(km.list || [], w.from, w.to);
    if (own) return Promise.resolve(own);
    var ids = hint.us.concat(hint.them).filter(function (x, k, a) { return x && a.indexOf(x) === k && (skip || []).indexOf(x) < 0; }).slice(0, 3), err = null;
    return ids.reduce(function (c, id) {
      return c.then(function (found) {
        if (found) return found;
        return P.collect({ from: w.from, to: w.to, now: now, maxPages: 2,
          page: function (p, from) { return zk(P.zkUrl(id, from, now, p, 'characterID')); }, body: body })
          .then(function (got) { return P.where(got.kms, w.from, w.to); }, function (e) { err = e; return 0; });
      });
    }, Promise.resolve(0)).then(function (found) { if (!found && err) throw err; return found; });
  }
  // the killmails of the log's own characters at that time (the id is in each log's file name): no system needed,
  // and where they happened says where the fight was. Up to four characters, one after another
  function repChars(ids, w, now, zk, body) {
    zk = zk || zkApi; body = body || repBody;
    var P = window.WCPvpReport, all = null, err = null;
    return ids.reduce(function (c, id) {
      return c.then(function () {
        return P.collect({ from: w.from, to: w.to, now: now, maxPages: 2,
          page: function (p, from) { return zk(P.zkUrl(id, from, now, p, 'characterID')); }, body: body })
          .then(function (got) { all = P.merge(all, got); }, function (e) { err = err || e; });
      });
    }, Promise.resolve()).then(function () { if (!all && err) throw err; return all; });
  }
  // a ship's type id from the name a game log wrote (any client language); 0 when not a ship the map knows
  var shipByName = null;
  function shipId(name) {
    if (!name || !window.WC_SHIPS) return 0;
    if (!shipByName) {
      shipByName = Object.create(null);
      window.WC_SHIPS.t.forEach(function (r) { r.slice(2).forEach(function (n) { if (n) shipByName[String(n).toLowerCase()] = r[0]; }); });
    }
    return shipByName[String(name).toLowerCase()] || 0;
  }
  // pilots the logs saw who are on none of the killmails (they lived and scored no kill): their corporation and
  // alliance from ESI, so they join their side; ships from the log lines
  function repExtra(o, byName, kms) {
    var on = {}, list = [];
    kms.forEach(function (k) { on[k.v.c] = 1; k.a.forEach(function (x) { on[x.c] = 1; }); });
    function add(names, foe) {
      names.forEach(function (n) {
        var c = byName[String(n).toLowerCase()];
        if (c && !on[c] && list.length < 300) { on[c] = 1; list.push({ c: c, name: (o.ships || {})[n] || '', foe: foe }); }
      });
    }
    add(o.us, false); add(o.them, true);
    if (!list.length) return Promise.resolve([]);
    return affiliation(list.map(function (x) { return x.c; })).then(function (rs) {
      var by = {};
      (rs || []).forEach(function (a) { by[a.character_id] = a; });
      return list.filter(function (x) { return by[x.c]; }).map(function (x) {
        return { c: x.c, co: by[x.c].corporation_id || 0, al: by[x.c].alliance_id || 0, ship: shipId(x.name), name: x.name, foe: x.foe };
      });
    }, function () { return []; });
  }
  // the tickers of each side's biggest groups (CAT4U vs DKVC), read before the report is drawn
  function repTicks(r) {
    var want = [];
    r.sides.forEach(function (s) { s.groups.slice(0, 3).forEach(function (g) { var id = g.al || g.co; if (id && !tickers[id] && want.indexOf(id) < 0) want.push(id); }); });
    return Promise.all(want.map(function (id) {
      var al = !!r.sides.some(function (s) { return s.groups.some(function (g) { return g.al === id; }); });
      return window.WCNet.publicJson(ESI_INTEL + '/' + (al ? 'alliances' : 'corporations') + '/' + id + '/' + ESI_DATE)
        .then(function (b) { var tk = b && typeof b.ticker === 'string' ? b.ticker.trim().slice(0, 5) : ''; if (tk) tickers[id] = tk; }, function () {});
    }));
  }
  // the list's rows before any report: where each fleet or lone fight was, from one of its own characters'
  // zKillboard records (a second character only if the first has none then). The first GUESS_MAX groups only,
  // one at a time through the same queue; the report later reads these pages from the 15-minute cache.
  var GUESS_MAX = 6, guessRun = 0;
  function pvpSysFound(b, fights, sid, name) {
    if (!sid || !name) return;
    var z = { id: sid, name: name };
    (fights || []).forEach(function (f) { if (!f.sys) f.zk = z; });
    pvp.battles.forEach(function (x) {
      if (!x.sys && (x === b || x.fights.some(function (f) { return (fights || []).indexOf(f) >= 0; }))) {
        x.zk = z; x.fights.forEach(function (f) { if (!f.sys) f.zk = z; });
      }
    });
  }
  function pvpGuessSys() {
    var P = window.WCPvpReport;
    if (!P || !pvp.fights.length) return;
    var run = ++guessRun, todo = [], inB = [];
    pvp.battles.forEach(function (b) {
      inB = inB.concat(b.fights);
      var ids = (b.charIds || []).filter(function (x, k, a) { return x && a.indexOf(x) === k; });
      if (!b.sys && !b.zk && ids.length) todo.push({ x: b, ids: ids, fights: b.fights });
    });
    pvp.fights.forEach(function (f) {
      if (!f.sys && !f.zk && f.charId && inB.indexOf(f) < 0) todo.push({ x: f, ids: [f.charId], fights: [f] });
    });
    todo = todo.slice(0, GUESS_MAX);
    if (!todo.length || Date.now() < zkUntil) return;
    // the group and its log rows say "finding" until its answer; settle() puts back whatever wasn't found
    var mark = function (g, z) { [g.x].concat(g.fights).forEach(function (y) { if (!y.sys && (!y.zk || y.zk.busy)) y.zk = z; }); };
    todo.forEach(function (g) { mark(g, { busy: true }); });
    renderPvp();
    var stop = false;
    todo.reduce(function (c, g) {
      return c.then(function () {
        if (stop || run !== guessRun) { mark(g, null); return; }
        var w = P.range(g.x.start, g.x.end), now = Date.now(), sid = 0;
        var one = function (k) {
          if (k >= Math.min(2, g.ids.length)) return Promise.resolve(0);
          return repChars([g.ids[k]], w, now).then(function (got) { return (got && P.where(got.kms, w.from, w.to)) || one(k + 1); });
        };
        return one(0).then(function (s) {
          sid = s;
          if (!sid) return null;
          var tmp = {};
          return repSysName(tmp, sid).then(function () { return tmp.sys; });
        }).then(function (name) {
          if (sid && name) pvpSysFound(g.x.fights ? g.x : null, g.fights, sid, name);
          mark(g, null);
        }, function (e) {
          mark(g, null);
          if (/waiting|HTTP (429|403|5\d\d)/.test(String((e && e.message) || e))) stop = true;
        }).then(function () { if (run === guessRun) renderPvp(); });
      });
    }, Promise.resolve());
  }
  function repRun(key) {
    var st = rep[key], P = window.WCPvpReport;
    if (!st || st.busy || !P) return;
    var o = st.o, i = sysOf(o.sys), ask = o.us.concat(o.them).slice(0, 499), kept = st.kept;   // kept: killmails read for this report before
    st.kept = null;
    if (i < 0 && o.sys && !o.sysId) ask.push(o.sys);
    st.busy = true; st.err = ''; st.needSys = false; st.prog = null; repProg(st, 'names'); renderPvp();
    // count what is read, for the loading box: killmail lists from zKillboard, then each killmail's own record
    var zk = function (url) {
      return zkApi(url).then(function (l) {
        if (Array.isArray(l)) l.forEach(function (e) { var id = e && e.killmail_id; if (id && !st.prog.ids[id]) { st.prog.ids[id] = 1; st.prog.listed++; } });
        repProg(st); return l;
      });
    };
    var body = function (e) {
      return repBody(e).then(function (k) { var id = e && e.killmail_id; if (k && id && !st.prog.seen[id]) { st.prog.seen[id] = 1; st.prog.read++; repProg(st); } return k; });
    };
    (ask.length ? esiPost('/universe/ids', ask).then(null, function () { return {}; }) : Promise.resolve({})).then(function (ids) {
      var byName = Object.create(null);
      ((ids && ids.characters) || []).forEach(function (c) { byName[String(c.name).toLowerCase()] = c.id; });
      st.byName = byName;
      var pick = function (names) { return names.map(function (n) { return byName[n.toLowerCase()]; }).filter(Boolean); };
      var hint = { us: pick(o.us).concat(o.usIds || []), them: pick(o.them).concat(o.themIds || []) }, w = P.range(o.start, o.end), now = Date.now();
      // from the log (or typed) unless a link or an earlier run already settled it
      var logged = !o.sysId, named = i >= 0 ? S[i].id : (((ids && ids.systems) || [])[0] || {}).id;
      var read = function (sid) {
        // killmails the live feed already saw: each one straight from ESI, no zKillboard list at all
        var fed = repFeed(o, sid, w);
        if (fed) {
          repProg(st, 'read'); st.prog.listed = fed.length;
          return repPool(fed, 6, body).then(function (ks) {
            var kms = ks.filter(function (k) { return k && k.t >= w.from && k.t <= w.to; }).sort(function (a, b) { return a.t - b.t || a.id - b.id; });
            return { kms: kms, capped: false, listed: fed.length, failed: ks.filter(function (k) { return !k; }).length, near: 0, feed: true };
          });
        }
        return P.collect({ from: w.from, to: w.to, now: now, maxPages: 6,
          page: function (p, from) { repProg(st, 'read'); return zk(P.zkUrl(sid, from, now, p)); }, body: body });
      };
      var mine = (o.usIds || []).filter(function (x, k, a) { return x && a.indexOf(x) === k; }).slice(0, 4), own = null;
      // the log's own characters first: their killmails say where the fight was, even when the log can't
      // the live feed may already say where they were: then no zKillboard search by pilot
      var fedAt = !o.sysId ? repFeedWhere(mine.concat(hint.us, hint.them).filter(function (x, k, a) { return x && a.indexOf(x) === k; }), w) : null;
      if (mine.length && !o.sysId && fedAt == null) repProg(st, 'where');
      return (fedAt != null ? Promise.resolve(fedAt ? { kms: [], fedAt: fedAt } : null) : mine.length && !o.sysId ? repChars(mine, w, now, zk, body).then(null, function (e) {
        if (/waiting|HTTP (429|403)/.test(String((e && e.message) || e))) throw e;
        return null;
      }) : Promise.resolve(null)).then(function (got) {
        own = got && got.fedAt ? null : got;
        var seen = got && got.fedAt ? got.fedAt : own ? P.where(own.kms, w.from, w.to) : 0;
        if (o.sysId) return o.sysId;
        if (o.typed) return named;
        // the log's system unless its own pilots died or killed somewhere else then (a wormhole jump writes no line)
        if (named && (!seen || (own ? own.kms.some(function (k) { return k.sys === named; }) : seen === named))) return named;
        if (seen || named) return seen || named;
        repProg(st, 'where');
        return repFindSys(hint, w, now, mine, zk, body);
      }).then(function (sid) {
        if (!sid) throw new Error('nosys');
        var withOwn = function (got) {
          return own ? P.merge(got, { kms: own.kms.filter(function (k) { return k.sys === sid; }), failed: own.failed }) : got;
        };
        return (kept ? Promise.resolve(kept) : read(sid).then(withOwn)).then(function (got) {
          // a logged system may be stale: after a wormhole jump the log still names the last gate system
          if (got.kms.length || got.failed || !logged || !named || o.typed) return got;
          repProg(st, 'where');
          return repFindSys(hint, w, now, mine, zk, body).then(function (s2) {
            if (!s2 || s2 === sid) return got;
            sid = s2;
            return read(s2).then(withOwn);
          }, function () { return got; });
        }).then(function (got) {
          o.sysId = sid; repProg(st, 'build');
          // nothing found while some killmails couldn't be read is a failed read, not "no kills"
          if (!got.kms.length && got.failed) throw new Error('unread');
          return Promise.all([loadShips().then(null, function () { return null; }), repExtra(o, byName, got.kms)]).then(function (res) {
            hint.extra = res[1];
            var r = P.build(got.kms, hint);
            if (o.shared) r.us = -1;   // the sides stay as the sharer saw them, but "us" is not the reader
            var place = sid === (i >= 0 ? S[i].id : named) && o.sys ? Promise.resolve(null) : repSysName(o, sid);
            return Promise.all([repNames(r), place, repTicks(r)]).then(function () {
              if (rep[key] !== st) return;
              pvpSysFound(o.src, o.fights, sid, o.sys); st.r = r; st.capped = got.capped; st.got = got; st.win = w; st.hint = hint;
            });
          });
        });
      });
    }).then(function () {
      st.busy = false; renderPvp();
    }, function (e) {
      var m = String((e && e.message) || e);
      st.busy = false;
      st.needSys = m === 'nosys';
      var mins = Math.max(1, Math.ceil((zkUntil - Date.now()) / 60000));
      var held = zkUntil > Date.now() && m !== 'nosys' && m !== 'unread';   // the queue stopped: a 429, a 5xx or a block that looks like a network error
      st.err = m === 'nosys' ? t('rp.noSys') : /HTTP (429|403)/.test(m) || ((/waiting/.test(m) || held) && zkWhy === 'limit') ? t('rp.zkLimit', mins) :
        /waiting|HTTP 5\d\d/.test(m) || held ? t('rp.zkBusy', mins) : m === 'unread' ? t('rp.unreadAll') :
        /^zKillboard: /.test(m) ? t('rp.zkSaid', m.replace(/^zKillboard: /, '').slice(0, 120)) : t('rp.fail');
      renderPvp();
    });
  }
  // ---- the opponents' own zKillboard records for the fight's time, ten at a time on a click ----
  // killmails in the fight's system join the report; ones elsewhere (a chase, a second grid) are listed
  var DEEP_MAX = 10;
  function deepLeft(st) {
    var done = st.deepDone || {};
    return ((st.hint && st.hint.them) || []).filter(function (c, k, a) { return c && !done[c] && a.indexOf(c) === k; });
  }
  function repDeepBox(st) {
    if (st.o.shared || !st.hint) return '';
    var k = esc(st.o.key), left = deepLeft(st), h = '';
    if (st.deepBusy) return '<div class="rp-go rp-deep"><p class="note">' + esc(t('rp.deepBusy')) + '</p></div>';
    if (st.deepN) {
      var where = (st.elsewhere || []).map(function (x) { return ext(relatedUrl({ sys: x.sys, first: st.o.start }), (x.name || '#' + x.sys) + ' ' + t('rp.kmN', x.n)); });
      h += '<p class="note">' + esc(t('rp.deepDone', st.deepN, st.deepNew || 0)) + (where.length ? ' ' + esc(t('rp.elsewhere')) + ' ' + where.join(', ') : '') + '</p>';
    }
    if (st.deepErr) h += '<p class="note">' + esc(st.deepErr) + '</p>';
    if (left.length) h += '<button type="button" class="rp-btn" data-rp-deep="' + k + '">' + esc(t('rp.deepGo', Math.min(DEEP_MAX, left.length))) + '</button>' +
      '<span class="note">' + esc(t('rp.deepNote')) + '</span><span class="note rp-warn">' + esc(t('rp.zkWarn')) + '</span>';
    return h ? '<div class="rp-go rp-deep">' + h + '</div>' : '';
  }
  function repDeep(key) {
    var st = rep[key], P = window.WCPvpReport;
    if (!st || !st.r || st.deepBusy || !P) return;
    var ids = deepLeft(st).slice(0, DEEP_MAX), sid = st.o.sysId;
    if (!ids.length) return;
    st.deepBusy = true; st.deepErr = ''; renderPvp();
    repChars(ids, st.win, Date.now()).then(function (got) {
      st.deepDone = st.deepDone || {};
      ids.forEach(function (c) { st.deepDone[c] = 1; });
      st.deepN = (st.deepN || 0) + ids.length;
      var had = {}, here = [], far = {};
      st.got.kms.forEach(function (k) { had[k.id] = 1; });
      ((got && got.kms) || []).forEach(function (k) {
        if (k.sys === sid) { if (!had[k.id]) here.push(k); } else far[k.sys] = (far[k.sys] || 0) + 1;
      });
      st.deepNew = (st.deepNew || 0) + here.length;
      var prev = {};
      (st.elsewhere || []).forEach(function (x) { prev[x.sys] = x.n; });
      Object.keys(far).forEach(function (s) { prev[s] = Math.max(prev[s] || 0, far[s]); });
      var ids2 = Object.keys(prev).map(Number);
      var names = ids2.length ? esiPost('/universe/names', ids2).then(function (rs) { return rs || []; }, function () { return []; }) : Promise.resolve([]);
      if (here.length) st.got = P.merge(st.got, { kms: here });
      var r = here.length ? P.build(st.got.kms, st.hint) : st.r;
      return Promise.all([names, here.length ? repNames(r) : null]).then(function (res) {
        var nm2 = {};
        res[0].forEach(function (x) { nm2[x.id] = x.name; });
        st.elsewhere = ids2.map(function (s) { return { sys: s, n: prev[s], name: nm2[s] || '' }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6);
        st.r = r;
      });
    }).then(function () { st.deepBusy = false; renderPvp(); }, function (e) {
      var m = String((e && e.message) || e), mins = Math.max(1, Math.ceil((zkUntil - Date.now()) / 60000));
      st.deepBusy = false;
      st.deepErr = /HTTP (429|403)/.test(m) || (/waiting/.test(m) && zkWhy === 'limit') ? t('rp.zkLimit', mins) : /waiting|HTTP 5\d\d/.test(m) ? t('rp.zkBusy', mins) : t('rp.fail');
      renderPvp();
    });
  }
  // the name of a system the log didn't give (or gave wrong): the map's own list, else ESI
  function repSysName(o, sid) {
    var k = S.findIndex(function (x) { return x.id === sid; });
    if (k >= 0) { o.sys = S[k].nm[1]; return Promise.resolve(null); }
    return esiPost('/universe/names', [sid]).then(function (rs) {
      var x = (rs || []).filter(function (y) { return y.id === sid; })[0];
      o.sys = x ? x.name : '';
    }, function () { o.sys = ''; });
  }
  // a system typed in when the report couldn't find one (J123456 or any name ESI knows)
  function repTypedSys(key) {
    var st = rep[key], box = document.querySelector('[data-rp-sys="' + CSS.escape(key) + '"]');
    var v = box ? box.value.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    if (/^j\d{6}$/i.test(v)) v = v.toUpperCase();
    if (!st || !v) { if (box) box.focus(); return; }
    st.o.sys = v; st.o.sysId = null; st.o.typed = true;
    repRun(key);
  }
  function repPlay(key) {
    var st = rep[key];
    if (st && st.r && st.r.kms.length) window.WCPvpReport.play(document, repApi(), st.r, repOpts(st));
  }
  // ---- 3D replay (app/pvp3d.js, loaded on the first click): wrecks at their killmail coordinates around the
  // nearest celestial zKillboard names, the fire from the game logs on a time line. Two to four static data reads a fight.
  var r3P = null, r3Where = {};
  function load3d() {
    return r3P || (r3P = (window.WCPvp3D ? Promise.resolve() : loadScript('app/pvp3d.js')).then(null, function (e) { r3P = null; throw e; }));
  }
  // {id, kind, name, pos} of the places a fight can be near. ESI's own names for them are kept ("Jita IV - Moon 4",
  // "Stargate (Perimeter)"): the static data only has the numbers, so they are put together here.
  function repAnchors(sid, kms) {
    if (!sid || !kms.some(function (k) { return k.v && k.v.pos; })) return Promise.resolve([]);
    var n = {}, loc = 0, sde = window.WCNet.sde;
    kms.forEach(function (k) { if (k.loc) { n[k.loc] = (n[k.loc] || 0) + 1; if (!loc || n[k.loc] > n[loc]) loc = k.loc; } });
    var key = sid + ':' + loc;
    if (r3Where[key]) return r3Where[key];
    function en(rec) { return String(rec && rec.name && rec.name.en || ''); }
    function sysEn(id) { return byId[id] != null ? Promise.resolve(S[byId[id]].nm[1]) : sde('mapSolarSystems', id).then(en); }
    function place(kind, id, sysName) {
      return sde({ stargates: 'mapStargates', stations: 'npcStations', planets: 'mapPlanets', moons: 'mapMoons', asteroid_belts: 'mapAsteroidBelts' }[kind], id).then(function (b) {
        if (!b || !b.position) return null;
        var own = String(b.uniqueName && b.uniqueName.en || ''), at = sysName + ' ' + roman(+b.celestialIndex || 0);
        return (own ? Promise.resolve(own)
          : kind === 'stargates' ? sysEn(b.destination && b.destination.solarSystemID).then(function (x) { return 'Stargate (' + x + ')'; })
          : kind === 'stations' ? esiPost('/universe/names', [id]).then(function (r) { return r && r[0] && r[0].name || ''; })
          : Promise.resolve(kind === 'moons' ? at + ' - Moon ' + b.orbitIndex : kind === 'asteroid_belts' ? at + ' - Asteroid Belt ' + b.orbitIndex : at))
          .then(null, function () { return ''; }).then(function (x) {
            return { id: id, kind: kind, name: x || sysName, pos: [b.position.x, b.position.y, b.position.z] };
          });
      }).then(null, function () { return null; });
    }
    return r3Where[key] = Promise.all([sde('mapSolarSystems', sid), loadSysInfo().then(null, function () { return null; })]).then(function (r) {
      var s = r[0], list = [], npc = sysInfo && sysInfo.s[sid] ? sysInfo.s[sid][3] : [];
      if (loc >= 50000000 && loc < 60000000) list = [['stargates', loc]];
      else if (loc >= 60000000 && loc < 70000000) list = [['stations', loc]];
      else if ((s.planetIDs || []).indexOf(loc) >= 0) list = [['planets', loc]];
      // a moon or a belt: the id does not say which, and the other table answers "not found"
      else if (loc >= 40000000 && loc < 50000000 && loc !== s.starID) list = [['moons', loc], ['asteroid_belts', loc]];
      // zKillboard's nearest celestial when it gave one; otherwise the gates and stations to pick from
      else list = (s.stargateIDs || []).slice(0, 10).map(function (g) { return ['stargates', g]; })
        .concat(npc.slice(0, 8).map(function (x) { return ['stations', x[0]]; }));
      return Promise.all(list.map(function (x) { return place(x[0], x[1], en(s)); })).then(function (a) { return a.filter(Boolean); });
    }).then(function (a) { if (!a.length) delete r3Where[key]; return a; }, function () { delete r3Where[key]; return []; });
  }
  // who shot whom, when and with what, from the fights' own log lines (characters ESI named only)
  function repFire(st) {
    var by = st.byName || {}, out = [], W = window.WCPvp;
    var id = function (nm2) { return by[String(nm2 || '').toLowerCase()]; };
    (st.o.fights || []).forEach(function (f) {
      var self = id(f.listener) || f.charId;
      if (!self) return;
      (f.events || []).forEach(function (e) {
        if (e.k !== 'dmg' || !e.who || out.length > 40000) return;
        var p = W.who(e.who), c = p.player ? id(p.name) : 0;
        if (!c) return;
        out.push(e.dir === 'out' ? { t: e.t, from: self, to: c, w: e.w, hit: e.q !== 6 } : { t: e.t, from: c, to: self, w: e.w, hit: e.q !== 6 });
      });
    });
    return out;
  }
  // tackle, jams and capacitor warfare from the same logs, for the 3D replay's tethers
  function repEwar(st) {
    var by = st.byName || {}, out = [], W = window.WCPvp, seen = {};
    var id = function (s) { var p = W.who(s); return p.player ? by[String(p.name || '').toLowerCase()] : 0; };
    (st.o.fights || []).forEach(function (f) {
      var self = by[String(f.listener || '').toLowerCase()] || f.charId;
      (f.events || []).forEach(function (e) {
        if ((e.k !== 'cap' && e.k !== 'ewar') || !e.who || out.length > 20000 || !self) return;
        var c = id(e.who);
        if (c) out.push(e.dir === 'out' ? { t: e.t, from: self, to: c, fx: e.fx } : { t: e.t, from: c, to: self, fx: e.fx });
      });
      (f.seen || []).forEach(function (e) {
        var a = id(e.from), b = id(e.to), k = e.t + ':' + a + ':' + b + ':' + e.fx;
        if (a && b && !seen[k]) { seen[k] = 1; out.push({ t: e.t, from: a, to: b, fx: e.fx }); }
      });
    });
    return out;
  }
  function repHull(id) {
    var r = shipN && shipN[id], D = window.WC_SHIPS;
    return r && D && D.g[r[1]] ? window.WCPvp3D.hullClass(D.g[r[1]][2]) : '';
  }
  function repScene(key) {
    var st = rep[key];
    if (!st || !st.r || !st.r.kms.length || st.r3busy) return;
    st.r3busy = true; st.r3err = ''; renderPvp();
    Promise.all([load3d(), repAnchors(st.o.sysId, st.r.kms), loadShips().then(null, function () { return null; })]).then(function (res) {
      if (rep[key] !== st) return;
      var r = st.r, pilots = [];
      [0, 1].forEach(function (s) {
        r.sides[s].tiles.forEach(function (x) { if (!x.lost && x.c && pilots.length < 300) pilots.push({ c: x.c, side: s, ship: x.ship, shipName: x.shipName }); });
      });
      var sc = window.WCPvp3D.scene({ start: st.o.start, end: st.o.end, kms: r.kms, pilots: pilots, anchors: res[1], fire: repFire(st), ewar: repEwar(st), hull: repHull, wname: typeName });
      var api = repApi(), sides = [0, 1].map(function (k) { var g = r.sides[k].groups[0]; return g ? api.tick(g) || api.group(g) : ''; });
      st.r3busy = false; renderPvp();
      api.isShip = function (id) { return !!(shipN && shipN[id]); };
      api.loadImage = window.WCPvpReport.loadImage;
      window.WCPvp3D.open(document, api, sc, { where: pvpWhere(st.o.sys), start: st.o.start, secs: st.o.secs, sides: sides, fps: fpsLimit,
        groups: [0, 1].map(function (k) { return r.sides[k].groups[0] || null; }) });
    }).then(null, function () { st.r3busy = false; st.r3err = t('r3.fail'); renderPvp(); });
  }
  // ---- sharing a report: a link that rebuilds it from zKillboard, or the report as a PNG ----
  function repLink(st) {
    var P = window.WCPvpReport, o = st.o;
    return pageBase() + P.shareHash({ sys: o.sysId, start: o.start, end: o.end, us: P.shareIds(st.r, (st.hint && st.hint.us) || []) });
  }
  function repPng(st) {
    var o = Object.assign(repOpts(st), { font: getComputedStyle(document.body).fontFamily, site: webBase().replace(/^https:\/\//, '').replace(/\/$/, '') });
    return window.WCPvpReport.picture(document, repApi(), st.r, o).then(function (c) {
      return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b); else no(new Error('png')); }, 'image/png'); });
    });
  }
  function repFile(st) {
    var d = new Date(st.o.start), two = function (v) { return String(v).padStart(2, '0'); };
    return 'catseye-fight-' + st.o.sysId + '-' + d.getUTCFullYear() + two(d.getUTCMonth() + 1) + two(d.getUTCDate()) + '-' + two(d.getUTCHours()) + two(d.getUTCMinutes()) + '.png';
  }
  function fightCard(st, P) {
    var o = st.o, a = repApi(), i = byId[o.sysId], where = i == null ? String(o.sysId) : nm(S[i]);
    var hash = P.shareHash({ sys: o.sysId, start: o.start, end: o.end });
    return { kind: 'rp', title: t('rp.title'), at: o.start, hash: P.readShare(hash) ? hash : '',
      summary: where + ' · ' + P.summary(a, st.r, o),
      rows: [P.shareText(a, st.r, { where: where, start: o.start }), t('rp.src', st.r.kms ? st.r.kms.length : 0) +
        (st.capped ? ' ' + t('rp.capped') : '') + (st.got && st.got.failed ? ' ' + t('rp.unread', st.got.failed) : '')] };
  }
  function repShare(btn) {
    var st = rep[btn.dataset.rpKey], P = window.WCPvpReport, what = btn.dataset.rpShare;
    if (!st || !st.r || !st.o.sysId || !P) return;
    var box = btn.closest('.rp-share-menu'), msg = box && box.querySelector('.rp-share-msg');
    var say = function (k) { if (msg) msg.textContent = t(k); };
    if (what === 'card') { window.WCUtil.shareCard(t, lang, fightCard(st, P)); return; }
    if (what === 'link') {
      var url = repLink(st);   // the address alone, so it pastes as a link
      var ask = function () { window.prompt(t('rp.shareLink'), url); };
      try { navigator.clipboard.writeText(url).then(function () { say('rp.linkCopied'); }, ask); } catch (e) { ask(); }
      return;
    }
    say('rp.imgMaking');
    var png = repPng(st), failed = function () { say(what === 'img' && !isDesktop ? 'rp.imgFail' : 'rp.imgFailNoSave'); };
    if (what === 'img') {
      // the PNG is handed over as a promise so the copy still counts as the click (Safari)
      try { navigator.clipboard.write([new window.ClipboardItem({ 'image/png': png })]).then(function () { say('rp.imgCopied'); }, failed); } catch (e) { failed(); }
      return;
    }
    png.then(function (b) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = repFile(st);
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      say('rp.imgSaved');
    }, failed);
  }
  // a report link was opened: the report shows on the fight analysis page, built the same way
  function repShared(x) {
    var i = byId[x.sys], key = 's:' + x.sys + ':' + x.start;
    rep[key] = rep[key] || { o: { key: key, sys: i != null ? S[i].nm[1] : '', sysId: x.sys, start: x.start, end: x.end, secs: Math.round((x.end - x.start) / 1000),
      hold: [], us: [], them: [], usIds: x.us, shared: true } };
    pvp.shared = key;
    setView('util'); window.WCUtil.go('pvp'); $('pvpCard').open = true;
    renderPvp();
    if (!rep[key].r) repRun(key);
    var el = $('pvpOut').querySelector('.pvp-shared');
    if (el) el.scrollIntoView({ block: 'start' });
  }
  // a fight from the live kills: the same report, built from zKillboard with no game logs; Team A stays side 0.
  function repWar(b) {
    var i = byId[b.sys], end = b.active ? Math.max(b.last, Date.now()) : b.last, key = 'w:' + b.sys + ':' + b.first;
    var st = rep[key] = rep[key] || { o: { key: key, sys: i != null ? S[i].nm[1] : '', sysId: b.sys, start: b.first, end: end,
      secs: Math.round((end - b.first) / 1000), hold: [], us: [], them: [], usIds: (b.sides[0].chars || []).slice(),
      themIds: (b.sides[1].chars || []).slice(), shared: true, war: true, ids: (b.ids || []).slice() } };
    // a fight still going on: read again for the kills since, unless a read is under way
    if (st.r && b.active && !st.busy && end - st.o.end > 60000) { st.o.end = end; st.o.secs = Math.round((end - st.o.start) / 1000); st.o.ids = (b.ids || []).slice(); st.r = null; }
    pvp.shared = key;
    setView('util'); window.WCUtil.go('pvp'); $('pvpCard').open = true;
    renderPvp();
    if (!st.r) repRun(key);
    var el = $('pvpOut').querySelector('.pvp-shared');
    if (el) el.scrollIntoView({ block: 'start' });
  }
  function repSharedBox() {
    var st = pvp.shared && rep[pvp.shared], x = '<button type="button" class="win-x" data-rp-unshare aria-label="' + esc(t('close')) + '">' + CLOSE_ICON + '</button>';
    if (pvp.shared === 'bad') return '<div class="pvp-shared"><div class="pvp-shared-h"><span class="note">' + esc(t('rp.shareBad')) + '</span>' + x + '</div></div>';
    if (!st) return '';
    var w = st.o.war;
    return '<div class="pvp-shared"><div class="pvp-shared-h"><b>' + esc(t(w ? 'rp.warHead' : 'rp.sharedHead')) + '</b> <span class="note">' + esc(t(w ? 'rp.warNote' : 'rp.sharedNote')) + '</span>' + x + '</div>' + repBox(st) + '</div>';
  }
  function initPvp() {
    var card = $('pvpCard');
    if (!$('pvpLogSource') || !$('pvpViewSource') || !window.TextDecoder || !window.Promise) { card.hidden = true; return; }
    var input = $('pvpFile'), drop = $('pvpDrop');
    // the whole box opens the file picker, not just the button
    drop.addEventListener('click', function (e) { if (e.target !== input && !pvp.busy) input.click(); });
    input.addEventListener('change', function () { pvpRead(input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    // moving over the button inside fires dragleave too; only clear when the pointer really leaves the box
    drop.addEventListener('dragleave', function (e) { if (!drop.contains(e.relatedTarget)) drop.classList.remove('over'); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); });
    drop.addEventListener('drop', function (e) { if (e.dataTransfer) pvpRead(e.dataTransfer.files); });
    $('pvpOnly').addEventListener('change', function () { pvp.open = ''; renderPvp(); });
    card.addEventListener('toggle', kmLoad);
    $('pvpClear').addEventListener('click', clearPvpLogs);
    $('pvpOut').addEventListener('keydown', function (e) {
      var box = e.key === 'Enter' && e.target.closest && e.target.closest('[data-rp-sys]');
      if (box) { e.preventDefault(); repTypedSys(box.dataset.rpSys); }
    });
    $('pvpOut').addEventListener('click', function (e) {
      var foe = e.target.closest('[data-pvfoe]');
      if (foe) { pvpFoe(foe); return; }
      var go = e.target.closest('[data-rp-go]'), pl = e.target.closest('[data-rp-play]'), sh = e.target.closest('[data-rp-share]');
      if (go) { repRun(go.dataset.rpGo); return; }
      var dp = e.target.closest('[data-rp-deep]');
      if (dp) { repDeep(dp.dataset.rpDeep); return; }
      var sg = e.target.closest('[data-rp-sysgo]');
      if (sg) { repTypedSys(sg.dataset.rpSysgo); return; }
      if (e.target.closest('[data-rp-sys]')) return;
      if (pl) { repPlay(pl.dataset.rpPlay); return; }
      var r3 = e.target.closest('[data-rp-3d]');
      if (r3) { repScene(r3.getAttribute('data-rp-3d')); return; }
      if (sh) { repShare(sh); return; }
      if (e.target.closest('[data-rp-unshare]')) { pvp.shared = ''; renderPvp(); return; }
      var b = e.target.closest('[data-pvp]');
      if (!b) return;
      var k = b.dataset.pvp;
      pvp.open = pvp.open === k && !pvp.wide ? '' : k;
      renderPvp();
      if (pvp.wide) { var pane = $('pvpOut').querySelector('.pvp-pane'); if (pane && pane.getBoundingClientRect().top < 0) pane.scrollIntoView({ block: 'start' }); return; }
      var row = $('pvpOut').querySelector('[data-pvp="' + k + '"]');
      if (row && pvp.open === k) row.scrollIntoView({ block: 'nearest' });
    });
    if (window.ResizeObserver) {
      var lastW = 0, rt = 0;
      new ResizeObserver(function () {
        var w = $('pvpOut').clientWidth;
        if (!w || !pvp.logs.length || Math.abs(w - lastW) < 60) return;
        lastW = w; clearTimeout(rt); rt = setTimeout(renderPvp, 120);
      }).observe($('pvpOut'));
    }
    renderPvp();
  }
  function routeSet() { return routeLayers.routeSet(state); }
  function gateName(sg) {
    var d = sgInfo[sg] && sgInfo[sg][0], i = d > 0 ? byId[d] : null;
    return i != null ? t('gc.gate', nm(S[i])) : t('gc.someGate');
  }
  // minutes counted on the clock, so "6 min ago" matches 05:36 on zKillboard against 05:42 EVE time
  function agoText(ms) {
    var m = Math.max(0, Math.floor(Date.now() / 60000) - Math.floor(ms / 60000));
    return m < 1 ? t('gc.now') : m < 60 ? t('ago.m', m) : t('ago.h', Math.floor(m / 60));
  }
  function agoTip(ms) {
    var d = new Date(ms), p = function (n) { return String(n).padStart(2, '0'); };
    var stamp = d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes());
    return '<span title="' + esc(t('brandClock', stamp)) + '">' + esc(agoText(ms)) + '</span>';
  }
  function campHtml(c) {
    if (!c.gates.length) return esc(feedEmpty('gc'));
    return c.gates.slice(0, 4).map(function (g) {
      return '<div class="gc-line' + (g.hot ? ' hot' : '') + '">' + esc(t('gc.line', gateName(g.sg), g.n, agoText(g.last), g.att)) +
        (g.sb ? ' · <b class="gc-sb">' + esc(t('gc.sb')) + '</b>' : '') +
        (g.bubble ? ' · <b>' + esc(t('gc.bubble')) + '</b>' : '') + (g.pods ? ' · ' + esc(t('gc.pods', g.pods)) : '') + '</div>';
    }).join('');
  }
  function gankHtml(g) {
    if (!g.list.length) return esc(feedEmpty('gk'));
    return g.list.slice(0, 4).map(function (x, n) {
      var hot = Date.now() - x.t < window.WCGateRisk.gankHotMs;
      return '<div class="gc-line gk-line' + (hot ? ' hot' : '') + '"><a class="zk" href="https://zkillboard.com/kill/' + (+x.id) + '/" target="_blank" rel="noopener" title="zKillboard">' +
        shipIcon(x.ship) +
        esc(iskShort(x.isk)) + '</a> · ' + esc(t('gk.line', agoText(x.t), x.att)) + '</div>';
    }).join('') + (g.list.length > 4 ? '<div class="note">' + esc(t('gc.more', g.list.length - 4)) + '</div>' : '');
  }
  // ---------- panel ----------
  function openCard(key) { if (tabMode()) { setTool(key); return; } var d = cardOf(key); if (d) d.open = true; }
  // a map mode or layer with a window of its own opens that window when it is switched on
  var MODE_CARD = { fw: 'fw', ins: 'fw', bm: 'bm' }, LAYER_CARD = { kills: 'live', camp: 'fw', inc: 'fw', poch: 'wh' }, LAYER_TAB = { camp: 'sov', inc: 'inc' };
  function showCard(key) {
    var d = cardOf(key);
    if (!d || d.hidden || d.classList.contains('ui-off')) return;
    if (tabMode()) { setTool(key); return; }
    d.open = true;
    scrollToCard(d);
  }
  // Open a card and go to it, also right after the page has loaded: cards above it are still filling then, so its place
  // is checked once more, unless the reader has moved on
  function bringCard(key) {
    var d = cardOf(key), y;
    openCard(key);
    if (!d || d.hidden || tabMode()) return;
    setTimeout(function () { scrollToCard(d); }, 60);
    setTimeout(function () { y = window.scrollY; }, 900);
    setTimeout(function () { if (d.open && Math.abs(window.scrollY - y) < 2 && Math.abs(d.getBoundingClientRect().top - navH()) > 40) scrollToCard(d); }, 1800);
  }
  function cardOf(key) { return document.querySelector('details.card[data-key="' + key + '"]'); }

  // Strip of window buttons at the top of the panel. A button opens its window and scrolls to it,
  // or folds it when it is already in view. Card headers stick right under the strip.
  var NAV_GROUPS = [
    ['info', 'measure', 'wh', 'jump', 'bm'],
    ['live', 'follow', 'intel', 'pvp', 'fw', 'agents', 'legend']
  ];
  var NAV_KEYS = NAV_GROUPS[0].concat(NAV_GROUPS[1]);
  var FOLD_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.5l4-4 4 4M4 12.5l4-4 4 4"/></svg>';
  var CLOSE_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  function buildNav() {
    $('sideNav').innerHTML = '<div class="sn-grid">' + NAV_GROUPS.map(function (keys, i) {
      return '<div class="sn-group" role="group" aria-label="' + esc(t(i ? 'nav.intelligence' : 'nav.travel')) + '">' +
        keys.filter(function (k) { var d = cardOf(k); return !d || !!d.closest('#side'); }).map(function (k) {
          return '<button type="button" class="sn" data-card="' + k + '" title="' + esc(t('nav.go', t('card.' + k))) + '">' + esc(t('nav.' + k)) + '</button>';
        }).join('') + '</div>';
    }).join('') + '</div><button type="button" class="sn sn-fold" data-fold-all title="' + esc(t('nav.foldAll')) + '" aria-label="' + esc(t('nav.foldAll')) + '">' + FOLD_ICON + '</button>';
    syncNav();
  }
  function syncNav() {
    var nav = $('sideNav'), any = false, tabs = tabMode();
    if (!nav.firstChild) return;
    nav.querySelectorAll('[data-card]').forEach(function (b) {
      var k = b.dataset.card, d = cardOf(k), on = !!d && !d.hidden && (tabs ? tool === k : d.open);
      b.disabled = !d || d.hidden;
      b.hidden = (!!d && d.classList.contains('ui-off')) || (tabs && k === 'legend');
      if (on) any = true;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    var fold = nav.querySelector('[data-fold-all]'), lbl = t(tabs ? 'tools.close' : 'nav.foldAll');
    fold.disabled = !any;
    fold.innerHTML = tabs ? CLOSE_ICON : FOLD_ICON; fold.title = lbl; fold.setAttribute('aria-label', lbl);
    navHSoon();
  }
  // the height is read once before the next frame, however many times the cards change until then
  var navHT = 0;
  function navHSoon() {
    if (!navHT) navHT = requestAnimationFrame(function () { navHT = 0; $('side').style.setProperty('--nav-h', navH() + 'px'); });
  }
  function toolSync() { if (tabMode()) applyTool(); else syncNav(); }
  function navH() { var n = $('sideTools'); return n.offsetParent ? n.offsetHeight : 0; }
  function adH() { return $('promo').offsetHeight; }   // phones: the banner strip at the bottom edge of the screen (map.css)
  function cardInView(d) {
    var box = $('side').getBoundingClientRect(), r = d.getBoundingClientRect(), top = box.top + navH();
    var bottom = box.bottom;
    if (document.documentElement.classList.contains('m-page')) {
      top = Math.max(top, navH());
      bottom = Math.min(bottom, innerHeight - adH());
    }
    return Math.min(r.bottom, bottom) - Math.max(r.top, top) >= Math.min(48, r.height);
  }
  function scrollToCard(d, below) {   // below: px of sticky header to keep clear above d
    var side = $('side'), dy = d.getBoundingClientRect().top - side.getBoundingClientRect().top - navH() - (below || 0) - 4;
    var behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    // On phones the document scrolls, not the panel. Leave a folded sheet folded.
    if (document.documentElement.classList.contains('m-page')) {
      if (!side.classList.contains('collapsed')) window.scrollBy({ top: dy + side.getBoundingClientRect().top, behavior: behavior });
    } else side.scrollTo({ top: side.scrollTop + dy, behavior: behavior });
  }
  function goCard(k) {
    var d = cardOf(k);
    if (!d || d.hidden) return;
    if (tabMode()) { setTool(tool === k ? '' : k); return; }
    if (d.open && cardInView(d)) { d.open = false; return; }
    d.open = true;
    scrollToCard(d);
  }
  function foldAll() {
    if (tabMode()) { setTool(''); return; }
    document.querySelectorAll('details.card[data-key]').forEach(function (d) { d.open = false; });
    $('side').scrollTop = 0;
  }
  // a window folded from its stuck header would otherwise end up above the visible part of the panel
  function keepHeader(d) {
    var side = $('side'), top = side.getBoundingClientRect().top + navH(), r = d.getBoundingClientRect();
    if (r.top < top) side.scrollTop -= top - r.top + 4;
  }

  // Wide screens: map modes, layers, legend, sources and credits in a left panel; the right panel shows one tool
  // at a time (wcmap:tool, '' = closed) and gives its width to the map when closed or when every tool is hidden.
  // Narrow screens keep the bar controls and the bottom sheet of cards.
  var wideMq = window.matchMedia ? window.matchMedia('(min-width: 861px)') : null;
  var toolWasCamp = load('tool', '') === 'camp';   // the Sovereignty fights card is a tab of Conflicts since 4.3.3
  var tool = String(load('tool', 'measure') || '').replace(/^camp$/, 'fw'), toolBack = '', toolLast = tool || 'measure', lpOff = !!load('lpOff', false);
  function tabMode() { return !wideMq || wideMq.matches; }
  function toolOk(k) { var d = k && k !== 'legend' && cardOf(k); return !!d && !d.hidden && !d.classList.contains('ui-off') && !!d.closest('#side'); }
  function placeUi() {
    var wide = tabMode(), ctl = document.querySelector('.bar .controls'), side = $('side');
    var moved = [$('mapModes'), $('hourSel'), document.querySelector('.layers'), $('etSel'), $('ratPick')], sect = document.querySelector('.sectors');
    var tail = [$('legendCard'), cardOf('source'), document.querySelector('.credit')];
    if (wide) {
      $('lpModes').appendChild(moved[0]); $('lpModes').appendChild(moved[1]);
      $('lpModes').appendChild(moved[4]); $('lpModes').appendChild(moved[3]); $('lpModes').appendChild($('etKey'));
      $('lpSectors').appendChild(sect); $('lpLayers').appendChild(moved[2]);
      tail.forEach(function (el) { $('lpRest').appendChild(el); });
    } else {
      moved.forEach(function (el) { ctl.appendChild(el); });
      $('stage').appendChild(sect);   // over the map: one more row in the bar would push the tools button behind the banner
      tail.forEach(function (el) { side.appendChild(el); });
      document.querySelectorAll('#side details.card').forEach(function (d) { d.classList.remove('tab-off'); });
      $('app').classList.remove('side-off', 'lp-off');
    }
    $('app').classList.toggle('lay-b', wide);
    $('lpanel').hidden = !wide; ctl.hidden = wide;
    applyTool();
    pageMode();
  }
  function applyTool() {
    if (!tabMode()) { syncNav(); return; }
    if (tool && !toolOk(tool)) tool = toolOk(toolBack) ? toolBack : '';
    document.querySelectorAll('#side details.card[data-key]').forEach(function (d) {
      var on = d.dataset.key === tool;
      d.classList.toggle('tab-off', !on);
      if (on && !d.open) d.open = true;
    });
    var app = $('app'), any = NAV_KEYS.some(toolOk), was = app.className;
    app.classList.toggle('side-off', !tool);
    app.classList.toggle('lp-off', lpOff);
    $('toolsOpen').hidden = !!tool || !any;
    $('lpOpen').hidden = !lpOff;
    syncNav();
    if (app.className !== was) setTimeout(resize, 0);
  }
  function setTool(k) {   // '' closes the right panel
    if (k && !toolOk(k)) return;
    if (k === 'info' && tool !== 'info') toolBack = tool;
    tool = k || '';
    if (tool !== 'info') save('tool', tool);
    if (tool && tool !== 'info') toolLast = tool;
    applyTool();
    $('side').scrollTop = 0;
  }
  function setLp(off) { lpOff = off; save('lpOff', off); applyTool(); }

  // Panel widths: drag a grip, arrows step 20 px, double-click resets. The tool panel's grip is on its left edge
  // (wcmap:sideW, up to 50vw); the map panel's is on its right edge (wcmap:lpW, up to 40vw, the same limits as the CSS).
  var GRIPS = {
    side: { grip: 'sideGrip', panel: 'side', prop: '--side-w', key: 'sideW', min: 300, max: 0.5, dir: -1 },
    lp: { grip: 'lpGrip', panel: 'lpanel', prop: '--lp-w', key: 'lpW', min: 200, max: 0.4, dir: 1 }   // bug report, 4.6.1: it could not be resized
  };
  function panelWidth(o, px) {
    if (px > 0) $('app').style.setProperty(o.prop, px + 'px'); else $('app').style.removeProperty(o.prop);
  }
  function clampPanel(o, w) { return Math.round(Math.max(o.min, Math.min(window.innerWidth * o.max, w))); }
  function initGrip() { initPanelGrip(GRIPS.side); initPanelGrip(GRIPS.lp); }
  function initPanelGrip(o) {   // o.dir: 1 when moving right widens the panel
    var g = $(o.grip), x0 = 0, w0 = 0, drag = false, moved = false;
    var width = function () { return $(o.panel).getBoundingClientRect().width; };
    var saved = +load(o.key, 0) || 0;
    if (saved >= o.min) panelWidth(o, saved);
    g.title = t('grip.tip');
    g.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      drag = true; moved = false; x0 = e.clientX; w0 = width();
      g.setPointerCapture(e.pointerId); g.classList.add('drag'); e.preventDefault();
    });
    g.addEventListener('pointermove', function (e) {
      if (!drag || (!moved && Math.abs(e.clientX - x0) < 3)) return;
      moved = true; panelWidth(o, clampPanel(o, w0 + o.dir * (e.clientX - x0)));
    });
    var end = function () {
      if (!drag) return;
      drag = false; g.classList.remove('drag');
      if (moved) save(o.key, Math.round(width()));
    };
    g.addEventListener('pointerup', end);
    g.addEventListener('pointercancel', end);
    g.addEventListener('dblclick', function () { panelWidth(o, 0); save(o.key, 0); });
    g.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 20 : e.key === 'ArrowLeft' ? -20 : 0;
      if (!d) return;
      var w = clampPanel(o, width() + o.dir * d);
      panelWidth(o, w); save(o.key, w); e.preventDefault();
    });
  }
  function nameOf(i) { if (i < 0) return ''; var s = S[i]; return nm(s) + (nm(s) !== s.en ? ' (' + s.en + ')' : ''); }
  var routeView, routeLayers, mapLayers, rsysOpen = {};
  function initRouteView() {
    routeView = window.WCRouteView.create({
      S, HUB, ROUTE, sgInfo, rsysOpen, t, esc, nm, link, secColor, secBadge, wpBtn, legHtml,
      campOf, gankOf, campWords, campable, gankable, canRefresh, liveOn, routeGangs, nodeName,
      feedState, feedCover, feedErr, hhmmLocal, agoText, usualLine
    });
    mapLayers = window.WCMapLayers.create({ ctx, S, byId, HUB, sx, sy, alpha, colorHidden, sectorOff,
      iskTier, rainbowHue, rainbowFill, rainbowCol, goldFill, sparkle, shineLater,
      PIRATES, FW_ORDER, FWC, FW_FOE, INS_CORR, INS_SUPP, fightOf, hugeFight, warRows, gangsShown,
      gangLabel, followTrail, FLASH_MS, TRAIL_MAX, FOLLOWC, draw });
    routeLayers = window.WCRouteLayers.create({ ctx, S, HUB, ROUTE, sx, sy, alpha, uiFont, t, campOf, gankOf, sectorOff });
  }
  function campWords(c) {   // the same as plain words, for tooltips and copied text
    return [c.sb ? t('gc.sb') : '', c.bubble ? t('gc.bubble') : ''].filter(Boolean).join(', ');
  }
  function usualLine(path) {   // systems on the path that usually see kills at this hour
    var busy = path.filter(function (i) { return campable(S[i]); }).map(function (i) { return [i, usualNow(S[i].id)]; })
      .filter(function (x) { return x[1] != null && x[1] >= USUAL_MID; }).sort(function (a, b) { return b[1] - a[1]; });
    if (!busy.length) return '';
    var hi = busy[0][1] >= USUAL_HIGH;
    return '<br><span class="gc-sum usual' + (hi ? ' high' : '') + '" title="' + esc(t('gc.usualTip')) + '">' + esc(t('gc.usual')) + ' ' +
      busy.slice(0, 3).map(function (x) { return link(x[0]) + ' ' + esc(t('gc.usualN', usualTxt(x[1]))); }).join(' · ') +
      (busy.length > 3 ? ' ' + esc(t('gc.more', busy.length - 3)) : '') + '</span>';
  }
  // entrance row for a route that ends in Thera: system, signature, hole type, size, time left, signature inside
  function theraRow(r, label) {
    if (endLeg(r, 'goal')) return chainRow(r, 'goal', label);
    var e = theraEntrance(r), w = e >= 0 ? holeAt('thera', e) : null;
    if (!w) return '<dt>' + esc(t(label)) + '</dt><dd>' + esc(t('theraNone')) + '</dd>';
    return '<dt>' + esc(t(label)) + '</dt><dd>' + link(e) + ' ' + secBadge(S[e].ds) +
      (w.sig ? ' <b class="wh-sig">' + esc(w.sig) + '</b>' : '') + '<br><span class="note">' +
      esc([w.type, holeSize(w.size), leftText(hoursLeft(w.exp))].filter(Boolean).join(' · ')) +
      (w.hubSig ? ' · ' + esc(t('theraBack', w.hubSig)) : '') + '</span></dd>';
  }
  function theraOutRow(r, label) {
    if (endLeg(r, 'start')) return chainRow(r, 'start', label);
    var e = theraExit(r), w = e >= 0 ? holeAt('thera', e) : null;
    if (!w) return '<dt>' + esc(t(label)) + '</dt><dd>' + esc(t('theraOutNone')) + '</dd>';
    return '<dt>' + esc(t(label)) + '</dt><dd>' + (w.hubSig ? '<b class="wh-sig">' + esc(t('theraBack', w.hubSig)) + '</b> → ' : '') +
      link(e) + ' ' + secBadge(S[e].ds) + (w.sig ? ' <b class="wh-sig">' + esc(w.sig) + '</b>' : '') + '<br><span class="note">' +
      esc([w.type, holeSize(w.size), leftText(hoursLeft(w.exp))].filter(Boolean).join(' · ')) + '</span></dd>';
  }
  // the chain's exit (or entrance) a route takes: system, wormhole jumps between it and the end, ship size, crit and EOL
  function chainRow(r, k, label) {
    var l = endLeg(r, k), i = l ? kSide(l) : -1;
    if (i < 0) return '';
    return '<dt>' + esc(t(label)) + '</dt><dd>' + link(i) + ' ' + secBadge(S[i].ds) + '<br><span class="note">' +
      esc([t('ch.whN', l.t.n), l.t.z >= 0 ? holeSize(l.t.z) : '', legState(l)].filter(Boolean).join(' · ')) + '</span></dd>';
  }
  function holeRows() {
    var rs = state.routes.short, rf = state.routes.safe;
    var out = ['start', 'goal'].map(function (k) {
      if (!state.hole[k]) return '';
      var a = endLeg(rs, k), b = endLeg(rf, k), id = state.hole[k], label = k === 'start' ? 'hole.out' : 'hole.in';
      if (!window.WCChain.ways(id, 0).length) return '<dd class="howto">' + esc(t('hole.alone', sysLabel(id))) + '</dd>';
      if (!window.WCChain.ways(id, state.whSize).length) return '<dd class="howto">' + esc(t('hole.small', sysLabel(id), sizeName(state.whSize))) + '</dd>';
      return chainRow(rs, k, label) + (a && b && kSide(a) !== kSide(b) ? chainRow(rf, k, label + 'Safe') : '');
    });
    return out.join('');
  }
  function hhmmLocal(ms) { return when(new Date(ms).toISOString()).replace(/^\d+\/\d+ /, ''); }
  function renderMeasure(cp) {
    if (nxDraft || nxActive.length || nxError) nxRender();
    // Shared links, saved settings and either panel all use the same route state.
    $('routeWh').checked = state.whRoute;
    $('routeLayerNote').hidden = !state.whRoute || state.layers.turnur || state.layers.thera;
    $('routeSize').value = String(state.whSize);
    // the same two ends stand in the route panel and in the jump panel
    ['start', 'goal'].forEach(function (k) { [k + 'In', k === 'start' ? 'jStartIn' : 'jGoalIn'].forEach(function (id) { var el = $(id); if (document.activeElement !== el) el.value = endName(k); }); });
    $('jSwap').disabled = $('swap').disabled = !endName('start') && !endName('goal');
    $('rangeText').innerHTML = esc(t('rangeText', shipName(), '')) + '<b>' + esc(t('ly', lyTxt(range()))) + '</b>';
    var nums = '', hops = '', sum = t('pickBoth'), jnums = '', jsum = t('rangeText', shipName(), t('ly', lyTxt(range())));
    if (anyHole() && bothEnds()) {
      var hs = state.routes.short, hf = state.routes.safe;
      nums += routeView.rows(state) + (chainOn ? holeRows() : '') + (state.toThera ? theraRow(hs, 'theraIn') : state.fromThera ? theraOutRow(hs, 'theraOut') : '');
      sum = (hs ? t('sum.short', hs.jumps) : t('noRoute')) + (hf && (!hs || hf.key !== hs.key) ? ' · ' + t('sum.safe', hf.jumps) : '');
      jnums = '<dd class="howto">' + esc(t('hole.cap')) + '</dd>';
    } else if (state.start >= 0 && state.toThera) {
      var ts = state.routes.short, tf = state.routes.safe;
      nums += routeView.rows(state) + theraRow(ts, 'theraIn');
      if (tf && theraEntrance(tf) !== theraEntrance(ts)) nums += theraRow(tf, 'theraInSafe');
      sum = ts ? t('sum.thera', ts.jumps) : t('theraNone');
      jnums = '<dd class="howto">' + esc(t('capThera')) + '</dd>';
    } else if (state.fromThera && state.goal >= 0) {
      var os = state.routes.short, of = state.routes.safe;
      nums += routeView.rows(state) + theraOutRow(os, 'theraOut');
      if (of && theraExit(of) !== theraExit(os)) nums += theraOutRow(of, 'theraOutSafe');
      sum = os ? t('sum.fromThera', os.jumps) : t('theraOutNone');
      jnums = '<dd class="howto">' + esc(t('capTheraFrom')) + '</dd>';
    } else if (state.start >= 0 && state.goal >= 0) {
      var a = S[state.start], b = S[state.goal], rs = state.routes.short, rf = state.routes.safe;
      nums += routeView.rows(state);
      jnums += '<dt>' + esc(t('straight')) + '</dt><dd><b>' + esc(t('ly', fmt(ly(a, b), 2))) + '</b></dd>';
      var capText = '';
      if (cp && cp.blocked) capText = esc(cp.stop != null ? t('capBlockedStop', nm(S[cp.stop])) : t('capBlocked'));
      else if (cp && cp.path) {
        var cf = capFatigue(cp);
        if (cf) jnums += [['fat.row', cf.wait], ['fat.next', cf.next], ['fat.end', cf.fat]].map(function (x) { return '<dt>' + esc(t(x[0])) + '</dt><dd><b>' + esc(window.WCFatigue.hm(x[1])) + '</b></dd>'; }).join('') + '<dd class="howto">' + tipHtml(t('fat.how'), t('tip.fat')) + '</dd>';
        if (cp.gate) hops += gateHopHtml(cp);
        for (var n = 1; n < cp.path.length; n++) {
          var p = S[cp.path[n]], q = S[cp.path[n - 1]], last = n === cp.path.length - 1, isStop = cp.pinned[n] && hasStop(p.i);
          hops += '<li class="hop' + (cp.pinned[n] ? ' pinned' : '') + '"><div class="hop-main">' + link(p.i) +
            ' <span class="ly">' + esc(t('ly', fmt(ly(p, q), 2))) + ' · ' + esc(nm(regions[p.r])) + ' · ' + p.ds.toFixed(1) + '</span> ' + stTag(p) + lzTag(p) +
            (cp.pinned[n] ? ' <span class="pin-tag">' + esc(t(isStop ? 'tag.stop' : 'capPinned')) + '</span>' : '') + '</div>' +
            '<div class="hop-fat">' + esc(hopWait(cf.steps[n - 1])) + '</div>' +
            (last ? '' : '<div class="hop-acts"><button type="button" class="link" data-cap-alt="' + n + '" aria-expanded="' + (state.altOpen === n) + '">' + esc(t('capAlt')) + '</button>' +
              (cp.pinned[n] ? '<button type="button" class="link" data-cap-unpin="' + p.i + '">' + esc(t(isStop ? 'stopDel' : 'capUnpin')) + '</button>' : '') +
              '<button type="button" class="link" data-cap-avoid="' + p.i + '">' + esc(t('capAvoid')) + '</button></div>') +
            (!last && state.altOpen === n ? altHtml(cp, n) : '') + '</li>';
        }
      }
      if (capText) jnums += '<dt>' + esc(t('capJumps')) + '</dt><dd>' + capText + '</dd>';
      sum = (rs ? t('sum.short', rs.jumps) : t('noRoute')) + (rf && (!rs || rf.key !== rs.key) ? ' · ' + t('sum.safe', rf.jumps) : '');
      jsum = cp && cp.path ? (state.stOnly ? t('capDock') + ' ' : '') + t('capN', cp.path.length - 1) + ' · ' + t('ly', fmt(capStats(cp).ly, 1)) : t('ly', fmt(ly(a, b), 1));
    } else {
      nums = '<dd class="howto">' + esc(t('howto')) + '</dd>';
      jnums = '<dd class="howto">' + esc(t('jump.howto')) + '</dd>';
    }
    $('measureNums').innerHTML = nums;
    renderStops();
    $('jumpNums').innerHTML = jnums; $('jumpNums').hidden = !jnums;
    var co = capOptHtml();
    $('capOpts').innerHTML = co; $('capOpts').hidden = !co;
    $('jumpSum').textContent = jsum;
    $('hops').innerHTML = hops;
    jumpMore();
    fillDockCoal(); renderSaved();
    $('routeSave').disabled = !canSave();
    $('routeCopy').disabled = !bothEnds();
    $('routeLink').disabled = !shareUrl('route');
    $('routePreview').disabled = $('routeLink').disabled || !(state.routes.short || state.routes.safe);
    $('routeLink').title = anyHole() ? t('hole.noLink') : '';   // the chain is only on this device or in its room
    $('measureSum').textContent = sum;
    renderJf(); renderCyno();
    var av = Array.from(state.avoid).map(function (id) { return byId[id]; }).filter(function (i) { return i != null; });
    var ar = state.avoidArea, places = ar.filter(function (k) { return k !== 'low' && k !== 'null' && k !== 'ins'; });
    var insN = S.filter(insBubble).length;
    var excluded = avoidAll().size;
    $('avoidCount').textContent = excluded ? ' (' + num(excluded) + ')' : '';
    $('avoidBox').innerHTML = '<div class="avoid-head">' + esc(t('avoidTitle')) + (av.length ? ' <span>' + av.length + '</span>' : '') +
      (av.length || ar.length ? ' <button type="button" class="link avoid-clear" data-avoid-clear>' + esc(t(Date.now() < avoidArm ? 'avoidClearSure' : 'avoidClear')) + '</button>' : '') + '</div>' +
      (av.length ? '<div class="avoid-list">' + av.map(function (i) {
        return '<span class="avoid-chip">' + link(i) + '<button type="button" class="bm-x" data-avoid-del="' + i + '" aria-label="' + esc(t('unavoid')) + '">×</button></span>';
      }).join('') + '</div>' : tipHtml(t('avoidNone'), t('tip.avoid'))) +
      '<div class="avoid-list avoid-areas"><span class="avoid-sub">' + esc(t('areaTitle')) + '</span>' + ['low', 'null', 'ins'].map(function (k) {
        var ins = k === 'ins';
        return '<button type="button" class="area-tog' + (ins ? ' area-ins' : '') + '" data-area="' + k + '" aria-pressed="' + (ar.indexOf(k) >= 0) + '"' +
          (ins ? ' title="' + esc(t(L.ins ? 'area.insTip' : 'area.insOff')) + '"' : '') + '>' + esc(t('area.' + k)) +
          (ins ? ' <span class="area-n">' + (L.ins ? num(insN) : '–') + '</span>' : '') + '</button>';
      }).join('') + places.map(function (k) {
        return '<span class="avoid-chip">' + esc(areaName(k)) + ' <span class="note">' + esc(t(k[0] === 'r' ? 'area.r' : 'area.c')) + '</span>' +
          '<button type="button" class="bm-x" data-area="' + esc(k) + '" aria-label="' + esc(t('unavoid')) + '">×</button></span>';
      }).join('') + '</div>' + avoidLinkHtml();
  }

  // fatigue, Lancers and docking are folded away until one of them is set; then the fold says so
  var jumpMoreOn = null;
  function jumpMore() {
    var on = !!state.noLancer || !!state.dockCoal || !!($('fatigueIn').value || '').trim();
    if (on && jumpMoreOn === null) $('jumpMore').open = true;
    jumpMoreOn = on; $('jumpMore').classList.toggle('set', on);
  }

  // ---------- agent finder (sysinfo station rows, field 9; co rows carry faction, LP store, corp id) ----------
  // division 0-2 = sysinfo dv order (security, distribution, mining), 3 = LP stores only, 4 = every NPC station
  var AF_DEFAULT = { dv: 0, lv: 4, fa: 0, co: 0, sec: 'hi', lp: false };
  var LP_BIT = 1 << 9;   // service 25 in SERVICES (tools/build_map.py)
  var AF_C = '#b48cff';   // finder marks on the map
  var af = null, afHits = [], afMore = 20, afFrom = -1;
  function afBand(s) { return s.ds >= 0.5 ? 'hi' : s.ds > 0 ? 'lo' : 'null'; }
  function afCorp(c) { var row = sysInfo.co[c]; return row && (!af.co || row[CO_ID] === af.co) && (!af.fa || (row[CO_FA] >= 0 && sysInfo.fa[row[CO_FA]][0] === af.fa)); }
  function afLpHere(x) { return !!(sysInfo.op[x[4]][OP_MASK] & LP_BIT) && !!sysInfo.co[x[3]][CO_LP]; }
  function afOrigin() { return afFrom >= 0 ? afFrom : state.sel >= 0 ? state.sel : state.start >= 0 ? state.start : jitaIdx(); }
  function afSearch() {
    afHits = [];
    if (!sysInfo || !af) return;
    var o = afOrigin(), d = null;
    afFrom = o;
    if (o >= 0) d = gateDistances(o);
    Object.keys(sysInfo.s).forEach(function (id) {
      var i = byId[id];
      if (i == null || (af.sec !== 'all' && afBand(S[i]) !== af.sec)) return;
      sysInfo.s[id][3].forEach(function (x) {
        var lp = afLpHere(x), dist = d ? d[i] : -1;
        if (af.dv === 3) { if (lp && afCorp(x[3])) afHits.push({ i: i, x: x, c: x[3], n: 0, d: dist, lp: true }); return; }
        if (af.dv === 4) { if (afCorp(x[3])) afHits.push({ i: i, x: x, c: x[3], n: 0, d: dist, lp: lp }); return; }
        var a = x[9] || [];
        for (var k = 0; k < a.length; k += 4) {
          if (a[k + 1] !== af.dv || a[k + 2] !== af.lv || !afCorp(a[k])) continue;
          var own = lp && x[3] === a[k];
          if (af.lp && !own) continue;
          afHits.push({ i: i, x: x, c: a[k], n: a[k + 3], d: dist, lp: own });
        }
      });
    });
    afHits.sort(function (p, q) { return (p.d < 0 ? 1e6 : p.d) - (q.d < 0 ? 1e6 : q.d) || q.n - p.n || S[p.i].ds - S[q.i].ds; });
  }
  function afFaName(c) { var f = sysInfo.co[c][CO_FA]; return f >= 0 ? tr(sysInfo.fa[f].slice(1)) : ''; }
  // every NPC station, any faction: the nearest station of each faction (afHits is nearest first)
  function afByFaction() {
    if (af.dv !== 4 || af.fa || af.co || !afHits.length) return '';
    var seen = {}, rows = [];
    afHits.forEach(function (h) {
      var f = sysInfo.co[h.c][CO_FA];
      if (f < 0 || seen[f]) return;
      seen[f] = 1; rows.push({ f: f, h: h });
    });
    if (!rows.length) return '';
    return '<p class="af-sub">' + esc(t('af.byFa')) + '</p><ul class="af-list af-fa">' + rows.map(function (r) {
      var s = S[r.h.i];
      return '<li><span class="af-fn">' + esc(tr(sysInfo.fa[r.f].slice(1))) + '</span><button type="button" class="link af-go" data-af-go="' + r.h.i + '">' + esc(stationName(s, r.h.x)) +
        '</button><span class="af-meta"><span class="sec-badge" style="color:' + secColor(s.ds) + '">' + s.ds.toFixed(1) + '</span> ' + esc(r.h.d >= 0 ? t('jumps', r.h.d) : '–') + '</span></li>';
    }).join('') + '</ul><p class="af-sub">' + esc(t('af.all')) + '</p>';
  }
  function afOptions(list, cur) {
    return list.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
  }
  function renderAgents() {
    var box = $('agentBox');
    if (!box || !$('agentCard').open) return;
    if (!sysInfo) {
      box.innerHTML = '<p class="note">' + esc(t('loadingShort')) + '</p>';
      loadSysInfo().then(function () { renderAgents(); draw(); }, function () { box.innerHTML = '<p class="note">' + esc(t('af.fail')) + '</p>'; });
      return;
    }
    if (!af) af = Object.assign({}, AF_DEFAULT, load('agentFind', {}));
    // factions and corps that have agents in the chosen division (or LP stores)
    var facs = {}, corps = {};
    Object.keys(sysInfo.s).forEach(function (id) {
      sysInfo.s[id][3].forEach(function (x) {
        if (af.dv === 3) { if (afLpHere(x)) corps[x[3]] = 1; return; }
        if (af.dv === 4) { corps[x[3]] = 1; return; }
        var a = x[9] || [];
        for (var k = 0; k < a.length; k += 4) if (a[k + 1] === af.dv) corps[a[k]] = 1;
      });
    });
    Object.keys(corps).forEach(function (c) { var f = sysInfo.co[c][CO_FA]; if (f >= 0) facs[f] = 1; });
    var faList = [[0, t('af.any')]].concat(Object.keys(facs).map(function (f) { return [sysInfo.fa[f][0], tr(sysInfo.fa[f].slice(1))]; })
      .sort(function (p, q) { return p[1].localeCompare(q[1]); }));
    if (!faList.some(function (f) { return f[0] === af.fa; })) af.fa = 0;
    var coList = [[0, t('af.any')]].concat(Object.keys(corps).filter(function (c) { var f = sysInfo.co[c][CO_FA]; return !af.fa || (f >= 0 && sysInfo.fa[f][0] === af.fa); })
      .map(function (c) { return [sysInfo.co[c][CO_ID], tr(sysInfo.co[c])]; }).sort(function (p, q) { return p[1].localeCompare(q[1]); }));
    if (!coList.some(function (c) { return c[0] === af.co; })) af.co = 0;
    afSearch(); afLayer();
    var dvList = sysInfo.dv.map(function (n, k) { return [k, tr(n)]; }).concat([[3, t('af.lpOnly')], [4, t('af.stAll')]]);
    var lvList = [1, 2, 3, 4, 5].map(function (n) { return [n, 'L' + n]; });
    var secList = [['all', t('af.any')], ['hi', t('af.hi')], ['lo', t('af.lo')], ['null', t('af.null')]];
    var o = afOrigin(), shown = afHits.slice(0, afMore);
    $('agentSum').textContent = t('af.n', num(afHits.length));
    box.innerHTML = '<div class="af-form">' +
      '<label>' + esc(t('af.dv')) + '<select data-af="dv">' + afOptions(dvList, af.dv) + '</select></label>' +
      '<label>' + esc(t('af.lv')) + '<select data-af="lv"' + (af.dv >= 3 ? ' disabled' : '') + '>' + afOptions(lvList, af.lv) + '</select></label>' +
      '<label>' + esc(t('af.fa')) + '<select data-af="fa">' + afOptions(faList, af.fa) + '</select></label>' +
      '<label>' + esc(t('af.co')) + '<select data-af="co">' + afOptions(coList, af.co) + '</select></label>' +
      '<label>' + esc(t('af.sec')) + '<select data-af="sec">' + afOptions(secList, af.sec) + '</select></label></div>' +
      (af.dv >= 3 ? '' : '<label class="check"><input type="checkbox" data-af="lp"' + (af.lp ? ' checked' : '') + '> ' + esc(t('af.lpHere')) + '</label>') +
      (state.sel >= 0 && state.sel !== o ? '<p class="note af-from"><button type="button" class="link" data-af-here>' + esc(t('af.here')) + '</button></p>' : '') +
      foldHtml('af-list', esc(o >= 0 ? t('af.from', nm(S[o])) : t('af.all')) + ' <span>' + num(afHits.length) + '</span>', afByFaction() +
      (shown.length ? '<ol class="af-list">' + shown.map(function (h) {
        var s = S[h.i];
        return '<li><button type="button" class="link af-go" data-af-go="' + h.i + '">' + esc(stationName(s, h.x)) + '</button>' +
          '<span class="af-meta"><span class="sec-badge" style="color:' + secColor(s.ds) + '">' + s.ds.toFixed(1) + '</span> ' +
          esc(h.d >= 0 ? t('jumps', h.d) : '–') + (h.n ? ' · L' + af.lv + ' ×' + h.n : '') +
          (af.dv === 4 ? (af.fa ? '' : ' · ' + esc(afFaName(h.c))) : h.c !== h.x[3] || af.co === 0 ? ' · ' + esc(tr(sysInfo.co[h.c])) : '') +
          (h.lp ? ' ' + lpTag(sysInfo.co[h.x[3]][CO_ID], 'st-tag', 'LP') : '') + '</span></li>';
      }).join('') + '</ol>' : '<p class="note">' + esc(t('af.none')) + '</p>') +
      (afHits.length > shown.length ? '<button type="button" class="link" data-af-more>' + esc(t('mkt.moreN', num(afHits.length - shown.length))) + '</button>' : '')) +
      qTip(t('af.note'));
  }
  function onAgentBox(e) {
    var el = e.target;
    if (el.dataset && el.dataset.af) {
      var k = el.dataset.af;
      af[k] = k === 'lp' ? el.checked : k === 'sec' ? el.value : +el.value;
      if (k === 'fa') af.co = 0;
      save('agentFind', af); afMore = 20; afShow(); renderAgents(); draw();
    }
  }
  function onAgentClick(e) {
    var go = e.target.closest('[data-af-go]'), more = e.target.closest('[data-af-more]'), here = e.target.closest('[data-af-here]');
    if (go) { var i = +go.dataset.afGo; centerOn(i, 4); select(i); }
    else if (more) { afMore += 40; renderAgents(); }
    else if (here) { afFrom = state.sel; afMore = 20; afShow(); renderAgents(); draw(); }
  }
  // results stay on the map under the Agents layer; the layer works without opening the card (4.3.3):
  // turning it on runs the saved search (or the default one) once data/sysinfo.js is in
  function afLayer() { $('agLayer').hidden = false; }
  // the loyalty store of a corporation: a button to the LP page where there is one
  function lpTag(co, cls, text) {
    return utilOn ? '<button type="button" class="' + cls + ' lp-go" data-lp-co="' + (+co) + '" title="' + esc(t('af.lpGo')) + '">' + esc(text) + '</button>' : '<span class="' + cls + '" title="' + esc(t('af.lpTitle')) + '">' + esc(text) + '</span>';
  }
  // for the ranking of the LP page: [{co: corporation id, dv, lv, n: agents, sec: security, band}], one row per station.
  // Without the agents of CONCORD's corporations: the game's data still has them, but they give no missions (patch 18.09, 2020)
  var NO_MISSIONS = 500006;
  function agentList() {
    return loadSysInfo().then(function () {
      var out = [], off = sysInfo.co.map(function (c) { return c[CO_FA] >= 0 && sysInfo.fa[c[CO_FA]][0] === NO_MISSIONS; });
      Object.keys(sysInfo.s).forEach(function (id) {
        var s = S[byId[id]];
        if (s) sysInfo.s[id][3].forEach(function (x) { var a = x[9] || []; for (var k = 0; k < a.length; k += 4) if (!off[a[k]]) out.push({ co: sysInfo.co[a[k]][CO_ID], dv: a[k + 1], lv: a[k + 2], n: a[k + 3], sec: s.ds, band: afBand(s) }); });
      });
      return out;
    });
  }
  // from the LP page: the agents of a corporation, or the stations with its store. as: {dv, lv, sec} it was looked at with
  function openAgents(co, store, as) {
    loadSysInfo().then(function () {
      var has = {};
      Object.keys(sysInfo.s).forEach(function (id) {
        sysInfo.s[id][3].forEach(function (x) { var a = x[9] || []; for (var k = 0; k < a.length; k += 4) if (sysInfo.co[a[k]][CO_ID] === co) has[a[k + 1] + ':' + a[k + 2]] = 1; });
      });
      if (!af) af = Object.assign({}, AF_DEFAULT, load('agentFind', {}));
      // the division and level chosen before when the corporation has them, else its first division and highest level
      var l = Object.keys(has).sort(function (p, q) { return p.charAt(0) - q.charAt(0) || q.slice(2) - p.slice(2); });
      var at = store || !l.length ? [3, af.lv] : has[af.dv + ':' + af.lv] ? [af.dv, af.lv] : l[0].split(':').map(Number);
      if (as && has[as.dv + ':' + as.lv]) at = [as.dv, as.lv]; else as = null;
      Object.assign(af, { dv: at[0], lv: at[1], fa: 0, co: co, sec: as ? as.sec : 'all', lp: false });
      save('agentFind', af); afMore = 20; whOpen['af-list'] = true;
      setView('map');
      if (phoneSheet()) setSheet(false);
      showCard('agents'); afShow(); renderAgents(); draw();
    }).catch(function () { /* the page stays */ });
  }
  function afEnsure() {
    if (!af) af = Object.assign({}, AF_DEFAULT, load('agentFind', {}));
    return loadSysInfo().then(function () { afSearch(); draw(); }, function () { /* the card says why when opened */ });
  }
  function afShow() { if (!state.layers.agents) setLayer('agents', true); }
  // one mark per system, nearest first: {i, n} with n = matching agents over its stations (0 for LP stores)
  function afMarks() {
    if (!af || !afHits.length || !state.layers.agents) return [];
    var seen = {}, out = [];
    afHits.forEach(function (h) {
      var m = seen[h.i];
      if (!m) { m = seen[h.i] = { i: h.i, n: 0 }; out.push(m); }
      m.n += h.n;
    });
    return out;
  }

  // ---------- system contents (data/sysinfo.js, loaded once) ----------
  var sysInfo = null, sysInfoP = null, fromJson = false, facOpen = {};
  // Different views can ask for the same data before its script has set the shared global.
  var loadingScripts = new Map();
  function loadScript(src, version) {
    var v = version || (window.WC_HASH && window.WC_HASH[src]), url = v ? src + '?v=' + v : src;
    if (loadingScripts.has(url)) return loadingScripts.get(url);
    var pending = new Promise(function (ok, no) {
      var el = document.createElement('script');
      el.src = url; el.onload = function () { ok(); }; el.onerror = function () { no(new Error(src)); };
      document.head.appendChild(el);
    });
    function done() { loadingScripts.delete(url); }
    loadingScripts.set(url, pending);
    pending.then(done, done);
    return pending;
  }
  function loadStyle(href) {
    return new Promise(function (ok, no) {
      var el = document.createElement('link'), v = window.WC_HASH && window.WC_HASH[href];
      el.rel = 'stylesheet'; el.href = v ? href + '?v=' + v : href; el.onload = function () { ok(); }; el.onerror = function () { no(new Error(href)); };
      document.head.appendChild(el);
    });
  }
  // Pages tags scripts inside these templates. Share in-flight loads, including
  // when just one member of a pair needs a retry.
  var featureLoads = {};
  function featureScript(id, name) {
    if (featureLoads[id]) return featureLoads[id];
    if (window[name]) return Promise.resolve(window[name]);
    var src = $(id).content.querySelector('script').getAttribute('src');
    featureLoads[id] = loadScript(src).then(function () {
      if (!window[name]) throw new Error(src);
      return window[name];
    }).catch(function (e) { delete featureLoads[id]; throw e; });
    return featureLoads[id];
  }
  function featureRetry(box, label, retry) {
    var message = document.createElement('p'), button = document.createElement('button');
    message.className = 'note'; message.setAttribute('role', 'alert');
    message.appendChild(document.createTextNode(t('mkt.fail', t(label)) + ' '));
    button.type = 'button'; button.className = 'mbtn'; button.textContent = t('room.retry');
    button.addEventListener('click', retry);
    message.appendChild(button); box.appendChild(message);
  }
  function loadSysInfo() {
    if (sysInfo) return Promise.resolve(sysInfo);
    if (!sysInfoP) {
      sysInfoP = (window.WC_SYS ? Promise.resolve() : fromJson
        ? window.WCNet.fetch('sysinfo.json').then(function (r) { if (!r.ok) throw new Error('sysinfo ' + r.status); return r.json(); }).then(function (d) { window.WC_SYS = d; })
        : loadScript('data/sysinfo.js'))
        .then(function () { sysInfo = window.WC_SYS || null; return sysInfo; }, function (e) { sysInfoP = null; throw e; });
    }
    return sysInfoP;
  }
  function roman(n) {
    var r = '';
    [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(function (m) { while (n >= m[0]) { r += m[1]; n -= m[0]; } });
    return r;
  }
  // x = [stationId, planet, moon, owner, operation, useOperationName, refine %]
  function stationName(s, x) {
    var place = nm(s) + (x[1] ? ' ' + roman(x[1]) : '') + (x[2] ? ' - ' + t('moonWord') + ' ' + x[2] : '');
    return place + ' - ' + tr(sysInfo.co[x[3]]) + (x[5] ? ' ' + tr(sysInfo.op[x[4]]) : '');
  }
  var stById = null;
  // NPC station name, or "structure · system" for citadels (their names need SSO)
  function stIndex() {
    if (sysInfo && !stById) {
      stById = {};
      Object.keys(sysInfo.s).forEach(function (sid) { sysInfo.s[sid][3].forEach(function (x) { stById[x[0]] = [+sid, x]; }); });
    }
    return stById;
  }
  // (station id) => {sys, name} once data/sysinfo.js is in; for app/assets.js
  function stations() {
    return loadSysInfo().then(function () {
      stIndex();
      return function (loc) { var hit = stById && stById[loc]; return hit && byId[hit[0]] != null ? { sys: hit[0], name: stationName(S[byId[hit[0]]], hit[1]) } : null; };
    });
  }
  function locName(loc, sysId) {
    var i = byId[sysId];
    stIndex();
    var hit = stById && stById[loc];
    if (hit && byId[hit[0]] != null) return stationName(S[byId[hit[0]]], hit[1]);
    return t('structureIn', i != null ? nm(S[i]) : String(sysId));
  }
  var jumpFrom = new Map();
  function gateDistances(a) {
    if (jumpFrom.has(a)) return jumpFrom.get(a);
    var d = new Int16Array(S.length).fill(-1), q = [a]; d[a] = 0;
    for (var h = 0; h < q.length; h++) { var u = q[h]; adj[u].forEach(function (v) { if (d[v] < 0) { d[v] = d[u] + 1; q.push(v); } }); }
    // Room for the trade hubs and recent agent searches. Each table covers the whole map.
    if (jumpFrom.size >= 16) jumpFrom.delete(jumpFrom.keys().next().value);
    jumpFrom.set(a, d);
    return d;
  }
  function jumpsBetween(fromSys, toSys) {
    var a = byId[fromSys], b = byId[toSys];
    if (a == null || b == null) return null;
    var n = gateDistances(a)[b];
    return n < 0 ? null : n;
  }
  function ptName(k) { var n = tr(sysInfo.pt[k].slice(1)); return lang === 'ko' ? n.replace(/ 행성$/, '') : n; }
  // mission agents (sysinfo row fields 7 and 8)
  function agentHtml(x) {
    var sec = x[7] || '', other = x[8] || 0, dv = sysInfo.dv;
    if (!dv || (!sec && !other)) return '';
    var h = '';
    if (sec) {
      h += '<span class="ag-div">' + esc(tr(dv[0])) + '</span>';
      for (var i = 0; i < 5; i++) {
        var n = +sec.charAt(i);
        if (n) h += '<span class="lv lv' + (i + 1) + '">L' + (i + 1) + (n > 1 ? ' ×' + n : '') + '</span>';
      }
    }
    var levels = function (m) { var o = []; for (var i = 0; i < 5; i++) if (m & (1 << i)) o.push('L' + (i + 1)); return o.join('·'); };
    var rest = [], dm = other & 31, mm = other >> 5;
    if (dm) rest.push(tr(dv[1]) + ' ' + levels(dm));
    if (mm) rest.push(tr(dv[2]) + ' ' + levels(mm));
    if (rest.length) h += '<span class="ag-rest">' + esc(rest.join(' · ')) + '</span>';
    return '<div class="agents" title="' + esc(t('agTitle')) + '">' + h + '</div>';
  }
  // facilities and kill times fold from their headers; folded sections stay folded (wcmap:infoFold)
  var infoFold = null;
  // Facilities and the zKillboard hour box start folded (4.3.4); infoFold[key] === false keeps one the viewer opened
  function secShut(key) { if (!infoFold) infoFold = load('infoFold', {}) || {}; return infoFold[key] !== false; }
  function secHead(key, title, extra, sum) {
    var shut = secShut(key);
    return '<div class="fac-head sec-head" data-sec="' + key + '" role="button" tabindex="0" aria-expanded="' + !shut + '">' + title +
      (shut && sum ? ' <span class="sec-sum">' + esc(sum) + '</span>' : '') + (extra || '') + '</div>';
  }
  function secBox(box, key) { box.classList.toggle('folded', secShut(key)); }
  function toggleSec(key) {
    infoFold[key] = !secShut(key); save('infoFold', infoFold);
    if (state.sel >= 0) { if (key === 'fac') renderFac(S[state.sel]); else renderZ(S[state.sel]); }
  }
  function renderFac(s) {
    var box = $('sysFac');
    if (!box) return;
    secBox(box, 'fac');
    if (!sysInfo) {
      box.innerHTML = secHead('fac', esc(t('fac'))) + '<p class="note">' + esc(t('loadingShort')) + '</p>';
      loadSysInfo().then(function () { if (state.sel === s.i) renderFac(s); }, function () { var b = $('sysFac'); if (b) b.innerHTML = ''; });
      return;
    }
    var rec = sysInfo.s[s.id];
    if (!rec) { box.innerHTML = ''; return; }
    var pc = rec[0], planets = 0, types = [];
    for (var k = 0; k < pc.length; k += 2) { planets += pc[k + 1]; types.push(esc(ptName(pc[k])) + ' ' + pc[k + 1]); }
    var h = secHead('fac', esc(t('fac')), '', t('facCount', planets, rec[1], rec[2])) +
      '<div class="fac-line">' + esc(t('facCount', planets, rec[1], rec[2])) + '</div>' +
      (types.length ? '<div class="fac-types">' + types.join(' · ') + '</div>' : '');
    var st = rec[3];
    if (st.length) {
      var all = !!facOpen[s.id], show = all ? st : st.slice(0, 4);
      h += '<div class="fac-sub">' + esc(t('facStations', st.length)) + '</div><ul class="fac-st">' + show.map(function (x) {
        var mask = sysInfo.op[x[4]][OP_MASK];
        var chips = sysInfo.sv.map(function (sv, b) {
          if (!(mask & (1 << b))) return '';
          if (1 << b === LP_BIT && sysInfo.co[x[3]][CO_LP]) return lpTag(sysInfo.co[x[3]][CO_ID], 'svc', tr(sv.slice(1)));
          return '<span class="svc">' + esc(tr(sv.slice(1)) + (sv[0] === 5 && x[6] ? ' ' + x[6] + '%' : '')) + '</span>';
        }).join('');
        var on = !!bm.items[x[0]];
        return '<li><div class="st-name"><button type="button" class="st-bm" data-st-bm="' + x[0] + '" data-st-sys="' + s.id + '" aria-pressed="' + on + '" title="' + esc(t(on ? 'bm.stOff' : 'bm.stAdd')) + '" aria-label="' + esc(t(on ? 'bm.stOff' : 'bm.stAdd')) + '">' + (on ? '★' : '☆') + '</button>' + esc(stationName(s, x)) + '</div>' + (chips ? '<div class="svcs">' + chips + '</div>' : '') + agentHtml(x) + '</li>';
      }).join('') + '</ul>' +
        (st.length > 4 ? '<button type="button" class="link fac-more" data-fac-more="' + s.id + '">' + esc(all ? t('facLess') : t('facMore', st.length - 4)) + '</button>' : '');
    } else {
      h += '<p class="note">' + esc(t('facNone')) + '</p>';
    }
    box.innerHTML = h;
  }

  // ---------- when kills happen here: zKillboard stats (weekday × hour in UTC, who kills, where) ----------
  var zst = {}, zTimer = 0, byEn = null;
  var ZK_STATS = 'https://zkillboard.com/api/stats/solarSystemID/';
  // zkillboard.com/api: one request at a time, ZK_GAP apart; a 429, 403, 5xx or network error fails the queue
  // and refuses new requests for ZK_WAIT (longer per error in a row)
  // an answer is kept ZK_KEEP, so building a report again (or a second report on the same pilots) asks nothing new
  // ZK_GAP was 1500 until 5.12.2: an analysis asks about 20 times and mostly waited (owner, 2026-12-25). When refusals (429)
  // come up more often, go back to it, here, in app/localintel.js and in app/dscan-page.js
  var ZK_GAP = 1000, ZK_WAIT = [120000, 600000, 1800000], ZK_KEEP = 15 * 60000, zkq = [], zkBusy = false, zkUntil = 0, zkWhy = '', zkErrs = 0, zkLast = 0, zkTimer = 0, zkKept = {};
  // bg: a look-ahead nobody is waiting for (usual kills along a route): it waits while anything else is queued or a
  // fight report is being read, and goes ZK_GAP_BG apart, so it never uses up zKillboard's patience before a report
  var ZK_GAP_BG = 4000, zkbg = [];
  function zkApi(url, bg) {
    var c = zkKept[url];
    if (c && Date.now() - c.at < ZK_KEEP) return c.p;
    if (Date.now() < zkUntil) return Promise.reject(zkHeld(new Error('zKillboard: waiting')));
    var p = new Promise(function (ok, no) { (bg ? zkbg : zkq).push({ url: url, ok: ok, no: no }); zkPump(); });
    zkKept[url] = { at: Date.now(), p: p };
    p.then(null, function () { if (zkKept[url] && zkKept[url].p === p) delete zkKept[url]; });
    return p;
  }
  function zkHeld(e) { e.until = zkUntil; e.why = zkWhy; return e; }   // the one who asked can say when to try again
  function repReading() { return Object.keys(rep).some(function (k) { return rep[k] && rep[k].busy; }); }
  function zkPump() {
    clearTimeout(zkTimer); zkTimer = 0;
    if (zkBusy) return;
    var bg = !zkq.length;
    if (bg && (!zkbg.length || repReading())) { if (zkbg.length) zkTimer = setTimeout(zkPump, ZK_GAP_BG); return; }
    var wait = zkLast + (bg ? ZK_GAP_BG : ZK_GAP) - Date.now();
    if (wait > 0) { zkTimer = setTimeout(zkPump, wait); return; }
    var job = (bg ? zkbg : zkq).shift();
    zkBusy = true; zkLast = Date.now();
    window.WCNet.fetch(job.url).then(function (r) {
      if (r.ok) return r.json();
      var e = new Error('HTTP ' + r.status);
      e.stop = r.status === 429 || r.status === 403 || r.status >= 500;
      throw e;
    }).then(function (d) { zkErrs = 0; job.ok(d); }, function (e) {
      if (e && e.stop === false) { job.no(e); return; }
      // a dropped connection or a server error is asked once more before the whole queue stops; a refusal stops it at once
      if (!job.again && !/HTTP (429|403)/.test((e && e.message) || '')) { job.again = true; (bg ? zkbg : zkq).unshift(job); return; }
      zkWhy = e && /HTTP (429|403)/.test(e.message) ? 'limit' : 'busy';
      zkUntil = Date.now() + Math.round(ZK_WAIT[Math.min(zkErrs++, ZK_WAIT.length - 1)] * (1 + Math.random() * 0.4));   // jitter: pages behind one IP retry apart
      var rest = zkq.concat(zkbg); zkq = []; zkbg = [];
      e = zkHeld(e || new Error('')); job.no(e); rest.forEach(function (j) { j.no(e); });
    }).then(function () { zkBusy = false; zkPump(); });
  }
  function renderZ(s) {
    var box = $('zBox');
    if (!box) return;
    if (!canRefresh()) { box.innerHTML = ''; return; }
    secBox(box, 'z');
    var z = zst[s.id], head = secHead('z', esc(t('zTitle')), ' <a class="link zlink" href="https://zkillboard.com/system/' + s.id + '/" target="_blank" rel="noopener">zKillboard</a>');
    if (secShut('z')) { box.innerHTML = head; return; }   // folded: nothing is asked of zKillboard until it is opened
    if (!z || (!z.loading && Date.now() - z.at > 30 * 60000)) {
      box.innerHTML = head + '<p class="note">' + esc(t('loadingShort')) + '</p>';
      clearTimeout(zTimer);
      zTimer = setTimeout(function () { if (state.sel === s.i) zFetch(s.id); }, 500);
      return;
    }
    if (z.loading) { box.innerHTML = head + '<p class="note">' + esc(t('loadingShort')) + '</p>'; return; }
    box.innerHTML = head + (z.err ? '<p class="note">' + esc(t('zFail')) + '</p>' : zBody(z.d));
  }
  function zFetch(id) {
    zst[id] = { loading: true };
    zkApi(ZK_STATS + id + '/kills/')
      .then(function (d) { zst[id] = { at: Date.now(), d: d }; hourKeep(id, hourStats(d)); }, function (e) { zst[id] = { at: Date.now(), err: String((e && e.message) || e) }; })
      .then(function () { if (state.sel >= 0 && S[state.sel].id === id) renderZ(S[state.sel]); });
  }
  // ---------- usual kills at this hour (zKillboard stats: activity weekday x hour in UTC, kills per month) ----------
  // usual kills = kills a week (last full month, or this month from day 7) x the share of the activity grid
  // in this weekday's current hour +-1. Kept for 12 h per system (wcmap:zHour, at most 300 systems).
  var HOUR_TTL = 12 * 3600000, HOUR_RETRY = 600000, USUAL_MID = 2, USUAL_HIGH = 8;
  var hourData = {}, hourQ = [], hourBusy = false, hourFail = {};
  function hourStats(d) {
    var a = (d && d.activity) || {}, grid = [], dd, hh;
    for (dd = 0; dd < 7; dd++) {
      var r = a[dd] || a[String(dd)] || [];
      for (hh = 0; hh < 24; hh++) grid.push(+(Array.isArray(r) ? r[hh] : r[String(hh)]) || 0);
    }
    var m = (d && d.months) || {}, keys = Object.keys(m).sort(), now = new Date(), cur = now.getUTCFullYear() * 100 + now.getUTCMonth() + 1, perDay = 0;
    for (var k = keys.length - 1; k >= 0; k--) {
      var ym = +keys[k], kills = +((m[keys[k]] || {}).shipsDestroyed || 0);
      if (ym > cur) continue;
      if (ym === cur) { if (now.getUTCDate() >= 7) { perDay = kills / now.getUTCDate(); break; } continue; }
      perDay = kills / new Date(Date.UTC(Math.floor(ym / 100), ym % 100, 0)).getUTCDate();
      break;
    }
    return { at: Date.now(), grid: grid, perDay: perDay };
  }
  function hourKeep(id, h) {
    hourData[id] = h;
    var ids = Object.keys(hourData);
    if (ids.length > 300) ids.sort(function (a, b) { return hourData[a].at - hourData[b].at; }).slice(0, ids.length - 300).forEach(function (k) { delete hourData[k]; });
    save('zHour', hourData);
  }
  function usualNow(id) {   // kills usually seen on this weekday within an hour of now, null when not loaded
    var h = hourData[id];
    if (!h || !h.grid || h.grid.length !== 168 || !h.at || Date.now() - h.at > 7 * 86400000) return null;
    var total = 0, win = 0, now = new Date(), d0 = now.getUTCDay(), h0 = now.getUTCHours();
    for (var n = 0; n < 168; n++) total += h.grid[n];
    if (!total || !h.perDay) return 0;
    for (var o = -1; o <= 1; o++) {
      var H = h0 + o, D = d0;
      if (H < 0) { H += 24; D = (D + 6) % 7; } else if (H > 23) { H -= 24; D = (D + 1) % 7; }
      win += h.grid[D * 24 + H];
    }
    return h.perDay * 7 * win / total;
  }
  function usualTxt(x) { return x >= 10 ? String(Math.round(x)) : String(Math.round(x * 10) / 10); }
  function hourRun(list) {   // stats for these systems, one request at a time
    list.forEach(function (i) {
      var id = S[i].id, h = hourData[id];
      if (hourBusy === id || (h && Date.now() - h.at < HOUR_TTL) || Date.now() - (hourFail[id] || 0) < HOUR_RETRY || hourQ.indexOf(id) >= 0) return;
      hourQ.push(id);
    });
    hourPump();
  }
  function hourPump() {
    if (hourBusy || !hourQ.length || document.hidden) return;
    var id = hourQ.shift();
    hourBusy = id;
    zkApi(ZK_STATS + id + '/kills/', true)
      .then(function (d) { zst[id] = { at: Date.now(), d: d }; hourKeep(id, hourStats(d)); }, function () { hourFail[id] = Date.now(); })
      .then(function () { hourBusy = false; gcChanged(-1); hourTell(); hourPump(); });
  }
  function locale() { return LOCALE[lang] || 'en-US'; }
  function dayName(d, long) { return new Date(Date.UTC(2024, 0, 7 + d)).toLocaleDateString(locale(), { weekday: long ? 'long' : 'short', timeZone: 'UTC' }); }   // 2024-01-07 was a Sunday
  function two(n) { return String(n).padStart(2, '0'); }
  function locGateName(n) {   // zKillboard location names: 'Stargate (Jita)'
    var m = /^Stargate \((.+)\)$/.exec(n);
    if (!m) return n;
    if (!byEn) { byEn = {}; S.forEach(function (s) { byEn[s.en] = s.i; }); }
    return t('gateTo', byEn[m[1]] != null ? nm(S[byEn[m[1]]]) : m[1]);
  }
  function zBody(d) {
    var act = d && d.activity, h = '';
    if (act && act.max > 0) {
      var off = Math.round(tzOff() / 60), grid = [], byH = [], byD = [], max = 0, dd, hh;
      for (dd = 0; dd < 7; dd++) { grid.push([]); byD.push(0); for (hh = 0; hh < 24; hh++) grid[dd].push(0); }
      for (hh = 0; hh < 24; hh++) byH.push(0);
      for (dd = 0; dd < 7; dd++) for (hh = 0; hh < 24; hh++) {
        var v = (act[dd] || act[String(dd)] || [])[hh] || 0, H = hh + off, D = dd;
        while (H >= 24) { H -= 24; D = (D + 1) % 7; }
        while (H < 0) { H += 24; D = (D + 6) % 7; }
        grid[D][H] += v; byH[H] += v; byD[D] += v;
        if (grid[D][H] > max) max = grid[D][H];
      }
      h += '<div class="zheat">' + [1, 2, 3, 4, 5, 6, 0].map(function (D) {
        return '<div class="zrow"><span class="zday">' + esc(dayName(D)) + '</span>' + grid[D].map(function (v, H) {
          var a = v && max ? 0.1 + 0.9 * Math.pow(v / max, 0.75) : 0;
          return '<i style="background:rgba(232,72,72,' + a.toFixed(2) + ')" title="' + esc(dayName(D) + ' ' + two(H) + ':00 · ' + num(v)) + '"></i>';
        }).join('') + '</div>';
      }).join('') + '<div class="zrow zaxis"><span class="zday"></span>' + [0, 6, 12, 18].map(function (H) { return '<b style="left:' + (H / 24 * 100) + '%">' + two(H) + '</b>'; }).join('') + '</div></div>';
      var win = function (sign) {
        var best = null, at = 0;
        for (var H = 0; H < 24; H++) { var v = byH[H] + byH[(H + 1) % 24] + byH[(H + 2) % 24]; if (best === null || sign * v > sign * best) { best = v; at = H; } }
        return at;
      };
      var hot = win(1), cold = win(-1), dmax = byD.indexOf(Math.max.apply(null, byD));
      h += '<p class="zsum">' + esc(t('zHot', two(hot) + '–' + two((hot + 3) % 24), dayName(dmax, true))) + '<br>' + esc(t('zCold', two(cold) + '–' + two((cold + 3) % 24))) +
        ' <span class="note">(' + esc(t('tz')) + ')</span></p>';
    }
    var lists = (d && d.topLists) || [], pick = function (type) { return ((lists.filter(function (x) { return x.type === type; })[0] || {}).values || []); };
    var al = pick('alliance'), co = pick('corporation'), lo = pick('location');
    if (al.length) h += '<div class="zlist"><div class="fac-sub">' + esc(t('zAll')) + '</div>' + al.slice(0, 5).map(function (a) {
      return '<div><span>' + zk('alliance', a.allianceID, (a.aticker ? '[' + a.aticker + '] ' : '') + (a.allianceName || a.name || '')) + '</span><span class="num">' + num(a.kills || 0) + '</span></div>';
    }).join('') + '</div>';
    if (co.length) h += '<div class="zlist"><div class="fac-sub">' + esc(t('zCorp')) + '</div>' + co.slice(0, 5).map(function (a) {
      return '<div><span>' + zk('corporation', a.corporationID, (a.cticker ? '[' + a.cticker + '] ' : '') + (a.corporationName || a.name || '')) + '</span><span class="num">' + num(a.kills || 0) + '</span></div>';
    }).join('') + '</div>';
    if (lo.length) h += '<div class="zlist"><div class="fac-sub">' + esc(t('zLoc')) + '</div>' + lo.slice(0, 4).map(function (x) {
      return '<div><span>' + zk('location', x.locationID, locGateName(x.locationName || x.name || '')) + '</span><span class="num">' + num(x.kills || 0) + '</span></div>';
    }).join('') + '</div>';
    return h || '<p class="note">' + esc(t('zNone')) + '</p>';
  }

  // Lancer Dreadnoughts on killmails in this system over 30 days (WC_LIVE.lz: [killmails, attacking, lost, last day])
  function lzHot(s) { return !!(s.lz && s.lz[0] > 0); }
  function lzTag(s) {
    if (!lzHot(s)) return '';
    return ' <span class="lz-tag" title="' + esc(t('lzTitle', s.lz[0], s.lz[1], s.lz[2], s.lz[3])) + '">' + esc(t('lzTag', s.lz[0])) + '</span>';
  }
  function stTag(s) {
    var k = dockKind(s);
    return '<span class="st-tag' + (k === 'npc' ? '' : k ? ' mine' : ' none') + '">' + esc(dockText(s)) + '</span>';
  }
  function fillDockCoal() {
    var sel = $('dockCoal');
    if (!sel) return;
    var list = coal.list.filter(function (c) { return c.sys > 0; });
    var html = '<option value="">' + esc(t('dockNone')) + '</option>' + list.map(function (c) {
      return '<option value="' + esc(c.key) + '">' + esc(coalName(c)) + ' (' + num(c.sys) + ')</option>';
    }).join('');
    if (sel.dataset.html !== html) { sel.innerHTML = html; sel.dataset.html = html; }
    sel.disabled = supers(); $('superNote').hidden = !supers();
    sel.value = list.some(function (c) { return c.key === state.dockCoal; }) ? state.dockCoal : '';
  }
  // first row when the start can't light a jump drive: gates to the launch system, other launch systems on demand
  function gateHopHtml(cp) {
    var g = cp.gate, p = S[g.l];
    return '<li class="hop gate-hop' + (g.auto ? '' : ' pinned') + '"><div class="hop-main">' + link(g.l) +
      ' <span class="ly">' + esc(t('capGateN', g.gates)) + (g.risky ? ' (' + esc(t('jf.risky', g.risky)) + ')' : '') + ' · ' + esc(nm(regions[p.r])) + ' · ' + p.ds.toFixed(1) + '</span> ' +
      stTag(p) + lzTag(p) + legTags(g.a, g.l) + (g.auto ? '' : ' <span class="pin-tag">' + esc(t('capPinned')) + '</span>') + '</div>' +
      (canLaunch(g.a) ? '<p class="note">' + esc(t('capGateThen', nm(S[g.a]), nm(p))) + '</p>' +
        '<div class="hop-acts"><button type="button" class="link" data-cap-launch="-1">' + esc(t('jf.direct', nm(S[g.a]))) + '</button></div></li>' :
      '<p class="note">' + esc(t(cp.path.length > 1 ? 'capGateNote' : 'capGateOnly', nm(S[g.a]), nm(p))) + '</p>' +
      '<div class="hop-acts"><button type="button" class="link" data-cap-alt="0" aria-expanded="' + (state.altOpen === 0) + '">' + esc(t('capLaunchAlt')) + '</button>' +
      (g.auto ? '' : '<button type="button" class="link" data-cap-launch="-1">' + esc(t('capUnpin')) + '</button>') + '</div>' +
      (state.altOpen === 0 ? launchAltHtml(cp) : '') + '</li>');
  }
  function launchAltHtml(cp) {
    var alts = launchAlts(cp);
    if (!alts.length) return '<p class="note alts">' + esc(t('capNoAlt')) + '</p>';
    return '<div class="alts">' + alts.map(function (a) {
      var s = S[a.i];
      return '<button type="button" class="alt" data-cap-launch="' + a.i + '"><span class="alt-name">' + esc(nm(s)) + '</span> ' + stTag(s) + lzTag(s) + legTags(cp.gate.a, a.i) +
        '<span class="ly">' + esc(t('capGateN', a.gates)) + (a.risky ? ' (' + esc(t('jf.risky', a.risky)) + ')' : '') + ' · ' + esc(t('capJumps')) + ' ' + esc(t('capN', a.d)) + ' · ' + s.ds.toFixed(1) + '</span></button>';
    }).join('') + '</div>';
  }
  function altHtml(cp, n) {
    var alts = capAlts(cp, n);
    if (!alts.length) return '<p class="note alts">' + esc(t('capNoAlt')) + '</p>';
    return '<div class="alts">' + alts.map(function (a) {
      var s = S[a.i];
      return '<button type="button" class="alt" data-cap-pick="' + n + ':' + a.i + '"><span class="alt-name">' + esc(nm(s)) + '</span> ' + stTag(s) + lzTag(s) +
        '<span class="ly">' + esc(t('ly', fmt(a.legs[0], 1)) + ' + ' + t('ly', fmt(a.legs[1], 1))) + ' · ' + s.ds.toFixed(1) + '</span></button>';
    }).join('') + '</div>';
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
  // ADM opens the development indices behind it (ESI sovereignty systems)
  function admHtml(sv) {
    var d = sv.dev, v = sv.adm.toFixed(1);
    if (!d) return '<span class="num">' + v + '</span>';
    return '<details class="sovadm"><summary title="' + esc(t('adm.tip')) + '"><span class="num">' + v + '</span></summary><div class="sovadm-body">' +
      [['adm.mil', d[0]], ['adm.ind', d[1]], ['adm.str', d[2]]].map(function (x) {
        return '<span class="sovadm-i">' + esc(t(x[0])) + ' <b>' + x[1] + '</b></span>';
      }).join('') + (d[3] || d[4] ? '<span class="note">' + esc([d[3] ? t('adm.since', d[3]) : '', d[4] ? t('adm.capital') : ''].filter(Boolean).join(' · ')) + '</span>' : '') +
      '</div></details>';
  }
  // what comes next once this system is one end of a route: the other end, or the way to the route itself
  function endHint(i) {
    if (i !== state.start && i !== state.goal) return '';
    var a = endName('start'), b = endName('goal'), sr = state.routes.short;
    if (!a || !b) return '<p class="end-hint" role="status">' + esc(a ? t('end.needGoal', t('toGoal')) : t('end.needStart', t('toStart'))) + '</p>';
    return '<p class="end-hint" role="status"><b>' + esc(a) + ' → ' + esc(b) + '</b>' + (sr ? ' · ' + esc(t(sr.jumps === 1 ? 'jumps1' : 'jumps', sr.jumps)) : '') + ' <button type="button" class="link" data-act="route">' + esc(t('end.show')) + '</button></p>';
  }
  function renderInfo() {
    var card = $('infoCard'), side = $('side'), keep = side.scrollTop;   // live updates redraw the card in place
    if (state.sel < 0) { card.hidden = true; toolSync(); return; }
    var s = S[state.sel], c = cons[s.c], g = regions[s.r], mine = bmOf(s.i);
    $('infoTitle').innerHTML = (mine ? '<span class="sw-inline" style="background:' + mine.c + '"></span>' : '') + esc(nm(s)) + ' ' + secBadge(s.ds);
    $('infoSum').textContent = nm(g);
    var h = '<div class="info-where">' + (nm(s) !== s.en ? '<span class="info-en">' + esc(s.en) + '</span> · ' : '') + esc(t('where', nm(c), nm(g))) + '</div>';
    if (state.mode === 'et') h += etInfo(s);
    var asHere = state.layers.assets && asSum && asSum.bySys[s.id];
    if (asHere) h += '<div class="info-as"><span>' + esc(t('as.here', iskShort(asHere))) + '</span> <button type="button" class="link" data-as-open="' + s.id + '">' + esc(t('as.open')) + '</button></div>';
    var isAvoided = state.avoid.has(s.id) || state.avoidLink.has(s.id);
    h += '<div class="actions">' +
      '<button type="button" data-act="constellation" aria-pressed="' + highlightConstellation + '"' +
        (highlightConstellation ? ' class="on"' : '') + '>◎ ' + esc(t('highlightConstellation')) + '</button>' +
      '<button type="button" data-act="start"' + (s.i === state.start ? ' class="on"' : '') + ' aria-pressed="' + (s.i === state.start) + '"><span class="end-tag start">' + esc(t('tag.start')) + '</span>' + esc(t('toStart')) + '</button>' +
      '<button type="button" data-act="goal"' + (s.i === state.goal ? ' class="on"' : '') + ' aria-pressed="' + (s.i === state.goal) + '"><span class="end-tag goal">' + esc(t('tag.goal')) + '</span>' + esc(t('toGoal')) + '</button>' +
      (canStop(s.i) ? '<button type="button" data-act="stop"' + (hasStop(s.i) ? ' class="on"' : '') + '><span class="end-tag stop">' + esc(t('tag.stop')) + '</span>' + esc(t(hasStop(s.i) ? 'ctx.unstop' : 'toStop')) + '</button>' : '') +
      '<button type="button" data-act="avoid" class="' + (isAvoided ? 'on-bad' : '') + '">' + esc(isAvoided ? t('unavoid') : t('avoid')) + '</button>' +
      '<button type="button" data-act="link">' + esc(t('linkCopy')) + '</button>' +
      (canMarkDock(s) ? '<button type="button" data-act="dock" class="' + (state.dock.has(s.id) ? 'on' : '') + '">' + esc(state.dock.has(s.id) ? t('ctx.undock') : t('ctx.dock')) + '</button>' : '') +
      (s.ds <= 0.4 ? '<button type="button" data-act="range" class="' + (state.rangeOn ? 'on' : '') + '">' + esc(state.rangeOn ? t('rangeOff') : t('range')) + '</button>' : '') +
      '<label class="gate-range"><span>' + esc(t('gateRange')) + '</span><select id="gateSel">' + [0, 1, 2, 3, 4, 5, 7, 10].map(function (n) {
        return '<option value="' + n + '"' + (state.gateN === n ? ' selected' : '') + '>' + esc(n ? t('gateN', n) : t('gateOff')) + '</option>';
      }).join('') + '</select></label></div>' + endHint(s.i);
    h += '<dl class="kv">';
    if (s.ds <= 0) h += '<dt>' + esc(t('trueSec')) + '</dt><dd class="num">' + s.sec.toFixed(2) + '</dd>';
    h += '<dt>' + esc(t('stations')) + '</dt><dd class="num">' + s.st + '</dd>';
    if (s.poch) {
      var type = pochType(s);
      h += '<dt>' + esc(t('pochven')) + '</dt><dd>' + esc(t(type === 'home' ? 'pochHome' : type === 'border' ? 'pochBorder' : 'pochInner')) + '</dd>';
      h += '<dt>' + esc(t('gates')) + '</dt><dd>' + esc(t(type === 'home' ? 'gateHome' : 'gateAny')) + '</dd>';
      if (s.pochCands) h += '<dt>' + esc(t('c729')) + '</dt><dd>' + esc(t('c729Text', s.pochCands.length)) + '<br><span class="note">' + esc(secCount(s.pochCands)) + '</span></dd>';
    } else if (s.sov && s.sov.a) {
      var cn = s.sov.a.coal && !s.sov.a.coal.solo ? coalName(s.sov.a.coal) : t('indie');
      h += '<dt>' + esc(t('sov')) + '</dt><dd><span class="sw-inline" style="background:' + allianceColor(s.sov.a) + '"></span>' + zk('alliance', s.sov.a.id, s.sov.a.name) + ' <span class="chip">' + esc(cn) + '</span>' + allyExt(s.sov.a) + '</dd>';
      if (s.sov.adm) h += '<dt>ADM</dt><dd>' + admHtml(s.sov) + '</dd>';
      if (s.sov.vs >= 0) h += '<dt>' + esc(t('vuln')) + '</dt><dd><span class="num">' + hhmm(s.sov.vs + tzOff()) + '–' + hhmm(s.sov.ve + tzOff()) + '</span> ' + esc(t('tz')) + '</dd>';
    } else if (s.sov && s.sov.f) {
      h += '<dt>' + esc(s.ds <= 0 ? t('npcNull') : t('owner')) + '</dt><dd>' + esc(factionName(s.sov.f)) + '</dd>';
    }
    var rat = ratOf(s);
    if (rat) h += '<dt>' + esc(t('mode.rat')) + '</dt><dd><span class="sw-inline" style="background:' + P.rat[rat.c] + '"></span>' + esc(ratName(rat)) + '</dd>';
    var dk = dockKind(s);
    if (dk === 'mine' || dk === 'coal') h += '<dt>' + esc(t('dockRow')) + '</dt><dd>' + stTag(s) + '</dd>';
    if (s.fw && fwOn()) h += '<dt>' + esc(t('fwOcc')) + '</dt><dd><span class="sw-inline" style="background:' + (FWC[s.fw] || OFF) + '"></span>' + esc(factionName(s.fw)) +
      (s.fwx ? ' <span class="note">' + esc(t('fwSt' + s.fwx[2])) + (fwBp(s.fwx) ? ' · ' + bpText(fwBp(s.fwx)) : '') + '</span>' +
        (s.fwd ? ' ' + fwDeltaHtml(s) + ' <span class="note">' + esc(t('fw.since', when(fwBase.at))) + '</span>' : '') +
        (s.fwc ? '<br><span class="fw-class fwc' + s.fwc + '" title="' + esc(t('fwCN' + s.fwc)) + '">' + esc(t('fwC' + s.fwc)) + '</span>' : '') +
        (s.fwx[1] && s.fwx[1] !== s.fwx[0] ? '<br><span class="note">' + esc(t('fwOwner', factionName(s.fwx[1]))) + '</span>' : '') : '') + '</dd>';
    if (s.fwx && fwOn() && canRefresh()) h += '<dt>' + esc(t('fw.fightRow')) + '</dt><dd>' + fightHtml(fightOf(s.i)) + '</dd>';
    if (s.ins && fwOn()) h += '<dt>' + esc(t('ins.row')) + '</dt><dd><span class="sw-inline" style="background:' + INS_CORR + '"></span>' + esc(factionName(s.ins.c.f)) +
      (s.ins.c.origin === s.i ? ' <span class="chip">' + esc(t('ins.fob')) + '</span>' : '') + '<br><span class="note">' + esc(insStageText(s.ins)) + '</span>' +
      (insBubble(s) ? '<br><span class="ins-bubble">' + esc(t('ins.bubble')) + '</span>' : '') + '</dd>';
    if (state.layers.gatecamp && canRefresh() && campable(s)) {
      var gcs = campOf(s.i);
      if (hourData[s.id]) hourRun([s.i]);   // renew an estimate even with kill times folded
      var un = usualNow(s.id);
      h += '<dt>' + esc(t('gc.row')) + '</dt><dd>' + (gcs ? campHtml(gcs) : esc(feedEmpty('gc'))) +
        (un != null ? '<br><span class="gc-sum usual' + (un >= USUAL_HIGH ? ' high' : un >= USUAL_MID ? '' : ' low') + '" title="' + esc(t('gc.usualTip')) + '">' + esc(t('gc.usualCard', usualTxt(un))) + '</span>' : '') + '</dd>';
    }
    if (state.layers.gatecamp && canRefresh() && gankable(s)) {
      var gks = gankOf(s.i);
      h += '<dt>' + esc(t('gk.row')) + '</dt><dd>' + (gks ? gankHtml(gks) : esc(feedEmpty('gk'))) + '</dd>';
    }
    if (L.lzd && s.ds < 0.5) {   // Lancer Dreadnoughts here, killmails of the last 30 days
      h += '<dt>' + esc(t('lzRow')) + '</dt><dd>' + (lzHot(s) ? '<span class="lz-tag">' + esc(t('lzTag', s.lz[0])) + '</span> ' +
        esc(t('lzLine', s.lz[1], s.lz[2], s.lz[3])) : esc(t('lzZero'))) + '</dd>';
    }
    if (s.cb || crabLive[s.i]) {   // CRAB beacons lost here
      var cl = crabLive[s.i] || [];
      h += '<dt>' + esc(t('crab.row')) + '</dt><dd>' + (cl.length ? '<b>' + esc(t('crab.live', cl.length)) + '</b> · ' + agoTip(cl[cl.length - 1][2]) + '<br>' : '') +
        (s.cb ? esc(t('crab.line', s.cb[0], s.cb[1], s.cb[2])) + (s.cb[3] || s.cb[4] ? '<br><span class="note">' + esc(t('crab.owner')) + ' ' +
          entLink(s.cb[3] || s.cb[4], s.cb[3] ? 'alliance' : 'corporation') + '</span>' : '') : '') + '</dd>';
    }
    if (s.camp) h += '<dt>' + esc(t('campRow')) + '</dt><dd>' + esc(t('ev.' + s.camp.type)) + ' · ' + esc(when(s.camp.start)) + ' (' + esc(campStatus(s.camp)) + ')<br><span class="note">' +
      (s.camp.def ? esc(s.camp.def.name) + ' · ' : '') + esc(t('score', pct(s.camp.ds), pct(s.camp.as))) + '</span></dd>';
    if (!s.poch && s.pochFrom.length) {
      h += '<dt>' + esc(t('pochExit')) + '</dt><dd>' + esc(t('pochOpen', pct(s.pochChance))) + '<br><span class="note">' +
        t('pochTo', s.pochFrom.map(function (p) { return link(p); }).join(' · ')) + '</span></dd>';
    }
    var here = activeWh().filter(function (w) { return w.i === s.i; });
    if (here.length) h += '<dt>' + esc(t('wh')) + '</dt><dd>' + here.map(function (w) {
      return '<span style="color:' + HUB[w.hub].color + '">' + esc(t('whLink', t('layer.' + w.hub))) + '</span> · ' + esc(holeSize(w.size)) + ' · ' + esc(leftText(hoursLeft(w.exp)));
    }).join('<br>') + '</dd>';
    if (s.h[0] || s.h[1] || s.h[2] || s.h[3]) h += '<dt>' + esc(t('lastHour')) + '</dt><dd>' + esc(t('hourText', s.h[0], s.h[1], num(s.h[2]), num(s.h[3]))) + '</dd>';
    if (canRefresh()) h += '<dt>' + esc(t('rk.row')) + '</dt><dd>' + esc(nm(g)) + ' ' + regTrendHtml(s.r) + '</dd>';
    if (!s.poch) {
      var toJ = findRoute(state.sel, byId[JITA], false, false, null), toA = findRoute(state.sel, byId[AMARR], false, false, null);
      h += '<dt>' + esc(t('hubs')) + '</dt><dd class="num">' + esc(t('hubText', nm(S[byId[JITA]]), toJ ? toJ.jumps : '-', nm(S[byId[AMARR]]), toA ? toA.jumps : '-')) + '</dd>';
    }
    h += '<dt>' + esc(t('ext.row')) + '</dt><dd>' + ext('https://evemaps.dotlan.net/system/' + dotlanName(s.nm[1]), 'Dotlan') + ' · ' +
      ext('https://evemaps.dotlan.net/map/' + dotlanName(g.nm[1]) + '/' + dotlanName(s.nm[1]), t('ext.map')) + ' · ' + ext('https://zkillboard.com/system/' + s.id + '/', 'zKillboard') + '</dd>';
    h += '</dl>';
    if (s.poch && s.pochCands) {
      var groups = {};
      s.pochCands.forEach(function (i) { (groups[S[i].r] = groups[S[i].r] || []).push(i); });
      h += '<div class="poch-groups">' + Object.keys(groups).sort(function (a, b) { return groups[b].length - groups[a].length; }).map(function (r) {
        return '<div><span class="poch-reg">' + esc(nm(regions[r])) + ' ' + groups[r].length + '</span>' +
          groups[r].sort(function (x, y) { return nm(S[x]).localeCompare(nm(S[y])); }).map(function (i) { return link(i) + '<span class="note"> ' + S[i].ds.toFixed(1) + '</span>'; }).join(' · ') + '</div>';
      }).join('') + '</div>';
    }
    // Keep disclosures and an in-progress memo through live refreshes of this system only.
    function extra(id, title, expanded) {
      var old = $(id), open = old && old.dataset.sys === String(s.id) ? old.open : expanded;
      return '<details class="info-extra" id="' + id + '" data-sys="' + s.id + '"' + (open ? ' open' : '') + '><summary>' + esc(title) + '</summary>';
    }
    var editing = $('bmMemo') && document.activeElement === $('bmMemo') && $('infoBookmark').dataset.sys === String(s.id) ? $('bmMemo') : null;
    h += extra('infoBookmark', t('ctx.bm'), mine && mine.n);
    h += '<div class="bm-row"><div class="bm-head">' + esc(t('bmColor')) + (mine ? '' : ' · ' + esc(t('bmPick'))) + '</div><div class="swatches">' + swatches(s.i, 'data-bm') + '</div>' +
      (mine ? '<input id="bmMemo" type="text" maxlength="60" placeholder="' + esc(t('memoPh')) + '" value="' + esc(mine.n || '') + '">' : '') + '</div>';
    h += '</details>';
    if (L.kills) {
      h += extra('infoPilots', t('killers') + ' · ' + t('d7') + ' / ' + t('d90'), false);
      h += '<table class="kill-table"><thead><tr><th>' + esc(t('killers')) + '</th><th>' + esc(t('d7')) + '</th><th>' + esc(t('d90')) + '</th></tr></thead><tbody>' +
        killRow(esc(t('rowSys')), s.k) + killRow(esc(t('rowCon', nm(c))), L.kc && L.kc[c.id]) + killRow(esc(t('rowReg', nm(g))), L.kr && L.kr[g.id]) +
        (s.sov && s.sov.a ? killRow(esc(t('rowAlly')), L.ka && L.ka[s.sov.ai]) : '') + '</tbody></table></details>';
    }
    h += '<div id="sysFac" class="sysfac"></div><div id="zBox" class="sysfac"></div>';
    if (state.rangeOn && state.inRange) h += '<p class="note">' + esc(t('rangeNote', shipName(), t('ly', lyTxt(range())), state.inRange.size)) + '</p>';
    if (state.gateN > 0 && state.inRange) h += '<p class="note">' + esc(t('gateNote', state.gateN, state.inRange.size - 1)) + '</p>';
    $('info').innerHTML = h;
    card.hidden = false; toolSync();
    renderFac(s); renderZ(s);
    if (side.scrollTop !== keep) side.scrollTop = keep;
    var memo = $('bmMemo');
    if (memo && editing) {
      memo.value = editing.value; memo.focus({ preventScroll: true });
      memo.setSelectionRange(editing.selectionStart, editing.selectionEnd);
    }
    if (memo) memo.addEventListener('change', function () { bmMemo(s.i, memo.value); });
    $('gateSel').addEventListener('change', function () {
      state.gateN = +this.value; if (state.gateN) state.rangeOn = false;
      updateRange(); renderInfo(); draw();
    });
  }

  function renderBm() {
    var list = bmList(), sts = bmStations();
    if (sts.length && !sysInfo) loadSysInfo().then(renderBm, function () { /* names wait for the next try */ });
    $('bmSum').textContent = t('bmCount', list.length) + (sts.length ? ' · ' + t('bm.stSum', sts.length) : '') + ' · ' + t('bm.' + bm.mode);
    var under = {}, order = [];
    sts.forEach(function (x) { if (!under[x.i]) { under[x.i] = []; order.push(x.i); } under[x.i].push(x); });
    var stRows = function (i) {
      return (under[i] || []).map(function (x) {
        return '<li class="bm-st"><button type="button" class="bm-dot bm-dot-btn" data-bm-st-color="' + x.id + '" style="background:' + x.it.c + '" title="' + esc(t('bm.stColor')) + '" aria-label="' + esc(t('bm.stColor')) + '"></button>' +
          '<button type="button" class="link bm-st-name" data-bm-goal="' + x.i + '" title="' + esc(t('bm.stGoal')) + '">' + esc(bmStName(x)) + '</button>' +
          '<input class="bm-st-memo" type="text" maxlength="60" data-bm-st-memo="' + x.id + '" value="' + esc(x.it.n || '') + '" placeholder="' + esc(t('memoPh')) + '" aria-label="' + esc(t('memoPh')) + '">' +
          '<button type="button" class="bm-x" data-bm-st-del="' + x.id + '" aria-label="' + esc(t('bm.stOff')) + '">×</button></li>';
      }).join('');
    };
    var marked = {};
    var h = list.map(function (m) {
      var s = S[m.i]; marked[m.i] = 1;
      return '<li><span class="bm-dot" style="background:' + m.it.c + '"></span><span class="bm-name">' + link(m.i) + '</span>' +
        '<span class="bm-memo">' + esc(bmNote(m.it, s)) + '</span>' +
        '<button type="button" class="bm-x" data-bm-del="' + m.i + '" aria-label="' + esc(t('bmOff')) + '">×</button></li>' + stRows(m.i);
    }).join('') + order.filter(function (i) { return !marked[i]; }).map(function (i) {
      return '<li class="bm-st-sys"><span class="bm-name">' + link(i) + '</span> ' + secBadge(S[i].ds) + '</li>' + stRows(i);
    }).join('');
    $('bmList').innerHTML = h || '<li class="note">' + esc(t('bmEmpty')) + '</li>';
    $('bmNote').textContent = bm.err ? t('bmNote.err', bm.err) : t('bmNote.' + bm.mode);
    var ab = $('bmAlert');
    ab.checked = alertOn; ab.parentNode.hidden = !canRefresh();
    $('alNote').textContent = canRefresh() ? alertNote() : '';
    $('alTip').hidden = !$('alNote').textContent;
  }

  function routeWhText() { $('routeWhText').textContent = t(chainOn ? 'route.whUse' : 'whRoute'); }
  function renderWh() {
    var all = openWh();
    var count = function (hub) { return all.filter(function (w) { return w.hub === hub; }).length; };
    $('whSum').textContent = t('whSum', count('turnur'), count('thera'));
    var age = wh.at ? Math.max(0, Math.round((Date.now() - Date.parse(wh.at)) / 60000)) : null;
    $('whNote').textContent = !Number.isFinite(age) ? t('whMissing') :
      wh.live && age < LIGHT_MS / 60000 ? t('whLive') : t('whSnap', age < 90 ? t('agoMin', age) : t('agoH', Math.round(age / 60)));
    var h = '';
    ['turnur', 'thera'].forEach(function (hub) {
      var rows = all.filter(function (w) { return w.hub === hub; }).sort(function (a, b) {
        return (a.i == null) - (b.i == null) || (a.cls > b.cls ? 1 : a.cls < b.cls ? -1 : 0) || hoursLeft(b.exp) - hoursLeft(a.exp);
      });
      var off = !state.layers[hub];
      var head = '<span class="dot" style="background:' + HUB[hub].color + '"></span>' + esc(t('layer.' + hub)) + ' <span>' + rows.length + (off ? ' · ' + esc(t('off')) : '') + '</span>';
      if (!rows.length) { h += foldHtml(hub, head, '<p class="note">' + esc(t('whNone')) + '</p>', 'wh-hub' + (off ? ' off' : '')); return; }
      h += foldHtml(hub, head, '<ul class="wh-list' + (off ? ' off' : '') + '">' + rows.map(function (w) {
        var place = w.i != null
          ? link(w.i) + ' ' + secBadge(S[w.i].ds) + ' <span class="wh-meta">' + esc(nm(regions[S[w.i].r])) + '</span>'
          : '<span class="jname">' + esc(w.name) + '</span> <span class="wh-meta">' + esc(String(w.cls).toUpperCase()) + '</span>';
        return '<li class="' + (w.size < state.whSize ? 'small' : '') + '"><span>' + place + (w.sig ? ' <span class="wh-sig" title="' + esc(t('whSigTip', w.hubSig || '-')) + '">' + esc(w.sig) + '</span>' : '') + '</span><span class="wh-size"><b class="wh-sz">' + (SIZE_TAG[w.size] || 'M') + '</b> ' + esc(t('upTo', sizeName(w.size))) + ' · ' + esc(leftText(hoursLeft(w.exp))) + '</span></li>';
      }).join('') + '</ul>', 'wh-hub' + (off ? ' off' : ''));
    });
    $('whList').innerHTML = h;
    renderPoch();
  }
  function renderPoch() {
    var d = pochDist; if (!d) return;
    var max = d.reg.length ? d.reg[0][1] : 1;
    var h = '';
    h += '<div class="dist">' + d.reg.slice(0, 9).map(function (r) {
      return '<span>' + esc(nm(regions[r[0]])) + '</span><span class="dbar" style="width:' + Math.max(4, r[1] / max * 100) + '%"></span><span class="v">' + r[1].toFixed(1) + '</span>';
    }).join('') + '</div>';
    h += qTip(t('pochSec', d.sec.H.toFixed(1), d.sec.L.toFixed(1), d.sec.N.toFixed(1)) + '. ' +
      t('pochNote', t(M.ps === 'manual' ? 'pochSrcManual' : 'pochSrcEst')), t('q.poch'));
    h += '<details class="tip"><summary>' + esc(t('pochTraits')) + '</summary><ul class="traits">' +
      TX.traits.map(function (row) { return '<li>' + (row[LI[lang]] || row[1]) + '</li>'; }).join('') + '</ul></details>';
    $('pochBox').innerHTML = foldHtml('poch', '<span class="dot" style="background:' + POCH + '"></span>' + esc(t('pochTitle')) + ' <span>' + esc(t('pochSub')) + '</span>', h);
  }
  // sovereignty fights and incursions are tabs of the Conflicts card (renderFw)
  function renderCamp() { renderFw(); }
  function sovPanel() {
    var kinds = [];
    camps.forEach(function (c) { if (kinds.indexOf(c.type) < 0) kinds.push(c.type); });
    return (state.layers.camp ? '' : '<p class="note"><button type="button" class="link" data-layer-on="camp">' + esc(t('cf.sovMap')) + '</button></p>') +
      (camps.length ? kinds.map(function (k) {
        var rows = camps.filter(function (c) { return c.type === k; });
        return foldHtml('camp-' + k, esc(t('ev.' + k)) + ' <span>' + rows.length + '</span>', '<ul class="camp-list">' + rows.map(campRow).join('') + '</ul>');
      }).join('') : '<p class="note">' + esc(t('campEmpty')) + '</p>') + qTip(t('campNote'));
  }
  function incPanel() {
    var head = '<span class="dot" style="background:' + INC + '"></span>' + esc(t('inc.title')) + ' <span>' + incs.length + '</span>';
    if (!L.inc) return '<p class="note">' + esc(t('inc.noData')) + '</p>';
    return (state.layers.inc ? '' : '<p class="note"><button type="button" class="link" data-layer-on="inc">' + esc(t('inc.showMap')) + '</button></p>') +
      (incs.length ? foldHtml('inc', head, '<ul class="camp-list inc-list">' + incs.map(incRow).join('') + '</ul>') : '<p class="note">' + esc(t('inc.none')) + '</p>') +
      qTip(t('inc.note', when(L.inc.at)));
  }
  function incRow(c) {
    var s = S[c.i], fn = factionName(c.f);
    if (!c.f || /^\d+$/.test(fn)) fn = t('inc.sansha');
    var others = c.sys.filter(function (i) { return i !== c.i; });
    return '<li><div>' + link(c.i) + ' ' + secBadge(s.ds) + ' <span class="wh-meta">' + esc(nm(cons[s.c])) + ' · ' + esc(nm(regions[s.r])) + '</span></div>' +
      '<div class="camp-meta"><span class="inc-st inc-' + esc(c.state) + '">' + esc(t('inc.st.' + c.state)) + (c.boss ? ' · ' + esc(t('inc.boss')) : '') + '</span><span>' + esc(t('inc.infl', Math.round(c.infl * 100))) + '</span></div>' +
      '<div class="camp-meta"><span>' + esc(fn) + ' · ' + esc(t('inc.staging')) + '</span><span>' + esc(t('inc.sys', c.sys.length)) + '</span></div>' +
      (others.length ? '<div class="inc-sys">' + others.map(function (i) { return link(i); }).join(' ') + '</div>' : '') + '</li>';
  }
  function campRow(c) {
    var s = S[c.i];
    return '<li><div>' + link(c.i) + ' ' + secBadge(s.ds) + ' <span class="wh-meta">' + esc(nm(regions[s.r])) + '</span></div>' +
      '<div class="camp-meta"><span>' + esc(t('ev.' + c.type)) + '</span><span>' + esc(when(c.start)) + ' · ' + esc(campStatus(c)) + '</span></div>' +
      '<div class="camp-meta"><span>' + esc(c.def ? c.def.name : '-') + '</span><span>' + esc(t('score', pct(c.ds), pct(c.as))) + '</span></div></li>';
  }

  // regions losing clearly more ships than in the hours before
  function risingHtml() {
    var list = regions.map(function (g, r) { return { r: r, x: regTrend(r) }; }), one = list[0] && list[0].x;
    var up = list.filter(function (o) { return o.x.dir === 'up'; }).sort(function (a, b) { return (b.x.n - b.x.base) - (a.x.n - a.x.base); }).slice(0, 6);
    return '<h3>' + esc(t('rk.title')) + '</h3>' + (up.length ? '<ul class="top-list rk-list">' + up.map(function (o) {
      return '<li>' + esc(nm(regions[o.r])) + ' <span class="note">' + esc(t('rk.base', fmt(o.x.base, 1))) + '</span><span class="v rk-up">' + num(o.x.n) + '</span></li>';
    }).join('') + '</ul>' : '<p class="note">' + esc(!one || one.dir === 'old' ? t('rk.old') : one.dir === 'few' ? t('rk.wait', one.seen, window.WCRiskTrend.NEED) : t('rk.none', one.seen)) + '</p>');
  }
  function renderLegend() {
    renderSectors(); renderRats();
    var el = $('legend'), h = '', sum = '';
    if (state.mode === 'sec') {
      sum = t('mode.sec');
      h = '<div class="ramp" style="background:linear-gradient(90deg,' + SEC.slice().reverse().join(',') + ')"></div><div class="ramp-labels"><span>1.0</span><span>0.5</span><span>0.0</span></div>';
    } else if (state.mode === 'sov') {
      sum = t('mode.sov');
      var cls = coal.list.filter(function (c) { return c.sys > 0 && !c.solo; });
      var indies = alliances.filter(function (a) { return (!a.coal || a.coal.solo) && a.n > 0; }).sort(function (a, b) { return b.n - a.n; });
      h = '<h3>' + esc(t('coals')) + '</h3><div class="legend-rows">' + cls.map(function (c) {
        return tgRow('c:' + c.key, '<span class="sw" style="background:' + c.color + '"></span>', esc(coalName(c)), num(c.sys));
      }).join('') + '</div>' +
        '<h3>' + esc(t('indie')) + ' <span>' + esc(t('indieSub')) + '</span></h3><div class="legend-rows">' + indies.slice(0, 10).map(function (a) {
          return tgRow('a:' + a.id, '<span class="sw ring" style="background:' + allianceColor(a) + '"></span>', esc(a.name), a.n);
        }).join('') + (indies.length > 10 ? '<div class="legend-row more">' + esc(t('more', indies.length - 10)) + '</div>' : '') + '</div>' +
        otherFills() + hideFoot() +
        qTip(t('sovNote'));
    } else if (state.mode === 'rat') {
      sum = t('mode.rat');
      h = qTip(t('rat.note'), t('q.how'));
    } else if (state.mode === 'coal') {
      sum = t('mode.coal');
      var named = coal.list.filter(function (c) { return c.sys > 0 && !c.auto; });
      var unnamed = coal.list.filter(function (c) { return c.sys > 0 && c.auto && !c.solo; });
      var solos = coal.list.filter(function (c) { return c.sys > 0 && c.solo; });
      var nSys = 0;
      alliances.forEach(function (a) { if (!a.coal) nSys += a.n; });
      h = '<h3>' + esc(t('coals')) + '</h3>' + named.map(coalRow).join('') +
        (unnamed.length ? '<h3>' + esc(t('unnamed')) + '</h3>' + unnamed.map(coalRow).join('') : '') +
        (solos.length ? '<h3>' + esc(t('solo')) + '</h3>' + solos.map(coalRow).join('') : '') +
        '<div class="legend-rows">' + tgRow('x:neutral', '<span class="sw" style="background:' + NEUTRAL + '"></span>', esc(t('neutral')), num(nSys)) + '</div>' +
        otherFills() + hideFoot() +
        qTip(t('coalNote', (coal.cl && coal.cl.updated) || '-'));
    } else if (state.mode === 'fw') {
      sum = t('fwTitle');
      h = fwViewSeg() + (state.fwView === 'ins' ? insLegend() : fwLegend()) + '<p class="note"><button type="button" class="link" data-card-go="fw">' + esc(t('fw.openCard')) + '</button></p>';
    } else if (state.mode === 'bm') {
      sum = t('mode.bm');
      h = qTip(t('bmLegend'));
    } else if (state.mode === 'et') {
      sum = etTime(state.et);
      h = etLegend();
      $('etKey').innerHTML = etScale();
    } else {
      var act = actInfo(), note = crabOn() ? t('crab.note', (L.kills || [])[2] || '-', (L.kills || [])[1] || '-') : state.mode === 'h' ? t('hourNote', when(hourStamp()) || '—') : t('killNote');
      sum = actTitle();
      var top = S.filter(function (x) { return act.v(x) > 0 && !sectorOff(x); }).sort(function (a, b) { return act.v(b) - act.v(a); }).slice(0, 8);
      h = scaleHtml(act) + qTip(note) +
        '<h3>' + esc(t('busiest')) + '</h3><ol class="top-list">' + top.map(function (x) {
          return '<li>' + link(x.i) + ' <span class="note" title="' + esc(nm(regions[x.r])) + '">' + esc(nm(regions[x.r])) + '</span><span class="v">' + num(act.v(x)) + '</span></li>';
        }).join('') + '</ol>' + (state.mode === 'h' && state.hour === 'ship' && !crabOn() && canRefresh() ? risingHtml() : '');
    }
    h += '<h3>' + esc(t('overlays')) + '</h3><div class="legend-rows">' +
      '<div class="legend-row"><span class="sw" style="background:' + ROUTE.short + '"></span>' + esc(t('route.short')) + ' · <span style="color:' + ROUTE.safe + '">' + esc(t('route.safe')) + '</span></div>' +
      (canRefresh() ? '<div class="legend-row"><span class="sw tri"></span>' + esc(t('ov.gatecamp')) + '</div>' +
        '<div class="legend-row"><span class="sw scope"></span>' + esc(t('ov.gank')) + '</div>' : '') +
      '<div class="legend-row"><span class="sw ring-only" style="border-color:' + HUB.thera.color + '"></span>' + esc(t('ov.thera')) + '</div>' +
      '<div class="legend-row"><span class="sw ring-only" style="border-color:' + HUB.turnur.color + '"></span>' + esc(t('ov.turnur')) + '</div>' +
      '<div class="legend-row"><span class="sw diamond" style="border-color:' + CAMP + '"></span>' + esc(t('ov.camp')) + '</div>' +
      '<div class="legend-row"><span class="sw ring-only" style="border-color:' + POCH + '"></span>' + esc(t('ov.poch')) + '</div>' +
      '<div class="legend-row"><span class="sw cross" style="color:' + AVOID + '">×</span>' + esc(t('ov.avoid')) + '</div></div>' +
      (canRefresh() && state.layers.gatecamp ? qTip(t('gc.note'), t('q.gc')) : '');
    el.innerHTML = h;
    $('legendSum').textContent = sum;
    renderMapLegend();
  }
  // explanatory text folded behind a "?" toggle (click or tap)
  function qTip(text, label) {
    return '<details class="tip"><summary>' + esc(label || t('q.how')) + '</summary><p class="note">' + esc(text) + '</p></details>';
  }
  function tgRow(key, sw, text, ct) {
    var off = state.hide.has(key);
    return '<button type="button" class="legend-row lg-tg' + (off ? ' off' : '') + '" data-hide="' + esc(key) + '" aria-pressed="' + (!off) + '">' +
      sw + '<span class="lg-name" title="' + text + '">' + text + '</span>' + (ct != null ? '<span class="ct">' + ct + '</span>' : '') + '</button>';
  }
  // under the mode buttons: the sidebar on a computer, below the mode list on a phone
  function renderRats() {
    var box = $('ratPick'), n = {}, only = state.ratOnly;
    box.hidden = state.mode !== 'rat';
    if (box.hidden) return;
    S.forEach(function (s) { var f = ratOf(s); if (f && !sectorOff(s)) n[f.id] = (n[f.id] || 0) + 1; });
    var had = box.contains(document.activeElement) ? document.activeElement.dataset.rat : '';
    box.innerHTML = mapSettings.rats.map(function (f) {
      var on = only.has(f.id), name = esc(ratName(f));
      return '<button type="button" class="rat' + (only.size && !on ? ' dim' : '') + '" data-rat="' + f.id + '" aria-pressed="' + on + '" title="' + name + ' · ' + num(n[f.id] || 0) + '">' +
        '<span class="dot" style="background:' + P.rat[f.c] + '"></span><span class="rat-n">' + name + '</span><span class="ct">' + num(n[f.id] || 0) + '</span></button>';
    }).join('') + (only.size ? '<button type="button" class="link" data-rat-reset="1">' + esc(t('rat.reset')) + '</button>' : '');
    if (had) { var again = box.querySelector('[data-rat="' + had + '"]'); if (again) again.focus(); }
  }
  function ratClick(e) {
    var b = e.target.closest('[data-rat]');
    if (b) toggleRat(+b.dataset.rat);
    else if (e.target.closest('[data-rat-reset]')) { state.ratOnly.clear(); save('ratOnly', []); renderLegend(); draw(); }
    else return false;
    return true;
  }
  function hideFoot() {
    var n = 0;
    state.hide.forEach(function () { n++; });
    return qTip(t('hideHint')) +
      (n ? '<button type="button" class="link" data-hide-reset="1">' + esc(t('hideReset', n)) + '</button>' : '');
  }
  function otherFills() {
    return '<div class="legend-rows">' + tgRow('x:poch', '<span class="sw" style="background:' + POCH_FILL + '"></span>', esc(t('pochFill'))) +
      tgRow('x:npc', '<span class="sw" style="background:' + litColor(NPC) + '"></span>', esc(t('npcNull'))) +
      tgRow('x:emp', '<span class="sw" style="background:' + litColor(EMPIRE) + '"></span>', esc(t('empire'))) + '</div>';
  }
  function coalRow(c) {
    var k = coal.list.indexOf(c), k7 = 0, k90 = 0;
    var held = c.members.filter(function (m) { return m.sys > 0; });
    c.members.forEach(function (m) { var v = L.ka && L.ka[m.i]; if (v) { k7 += v[0]; k90 += v[1]; } });
    var off = state.hide.has('c:' + c.key);
    // the coalition's own colour is the show/hide switch: filled when shown, a ring when hidden
    return '<details class="coal' + (off ? ' off' : '') + '"><summary><button type="button" class="eye" data-hide="c:' + esc(c.key) + '" aria-pressed="' + (!off) + '" aria-label="' + esc(t(off ? 'hideOn' : 'hideOff')) + '" title="' + esc(t(off ? 'hideOn' : 'hideOff')) + '" style="--c:' + c.color + '"></button>' +
      '<span class="coal-name" title="' + esc(coalName(c)) + '">' + esc(coalName(c)) + '</span><span class="ct">' + num(c.sys) + '</span></summary>' +
      '<div class="coal-body"><div class="note">' + esc(t('coalMeta', c.members.length, num(k7), num(k90))) + '</div>' +
      '<ol class="coal-members">' + held.map(function (m) {
        return '<li><span>' + zk('alliance', alliances[m.i].id, alliances[m.i].name) + (m.auto && !c.auto ? ' <span class="auto">*</span>' : '') + '</span><span class="ct">' + m.sys + '</span></li>';
      }).join('') + '</ol>' +
      (c.members.length > held.length ? '<div class="note">' + esc(t('coalNoSov', c.members.length - held.length)) + '</div>' : '') +
      '<button type="button" class="link" data-coal="' + k + '">' + esc(t('coalShow')) + '</button></div></details>';
  }
  function hourStamp() { return state.hour === 'jump' && L.jumpAt != null ? L.jumpAt : L.hAt; }
  function actTitle() { return crabOn() ? t('crab.title') : state.mode === 'h' ? t('hourTitle', t('hour.' + state.hour)) : t('killTitle', state.mode === 'k7' ? t('d7') : t('d90')); }
  // Colour bar with real values at its ends and middle, and circle sizes for four steps of the same scale.
  function scaleHtml(act) {
    return '<div class="ramp" style="background:linear-gradient(90deg,' + HEAT.join(',') + ')"></div>' +
      '<div class="ramp-labels"><span>1</span><span>' + num(tickValue(0.5, act.max)) + '</span><span>' + num(act.max) + '</span></div>' +
      '<div class="ml-dots">' + [0.25, 0.5, 0.75, 1].map(function (q) {
        var r = Math.round(actRadius(4, q));
        return '<span><i style="width:' + 2 * r + 'px;height:' + 2 * r + 'px;background:' + ramp(q) + '"></i>' + num(tickValue(q, act.max)) + '</span>';
      }).join('') + '</div>';
  }
  // on the map itself, so a map with highsec off is not taken for a quiet highsec when the switches are folded away
  function sectorNote() {
    var off = mapSettings.sectors.filter(function (k) { return state.secOff.has(k); });
    return off.length ? '<div class="ml-note ml-off">' + esc(t('sect.note', off.map(sectorName).join(' · '))) + '</div>' : '';
  }
  function renderMapLegend() {   // scale drawn on the map
    var box = $('mapLegend'), act = actInfo();
    if (!act) { box.hidden = true; return; }
    box.classList.toggle('folded', !!state.legendFold);
    box.setAttribute('aria-expanded', String(!state.legendFold));
    if (act.et) {
      box.innerHTML = '<div class="ml-title">' + etTime(state.et) + '</div><div class="et-key">' + etScale() + '</div>' + sectorNote();
      box.hidden = false;
      return;
    }
    box.innerHTML = '<div class="ml-title">' + esc(actTitle()) + '</div>' + scaleHtml(act) +
      '<div class="ml-note">' + esc(t('sizeNote')) + (crabOn() ? ' · ' + esc(t('crab.ml')) : state.mode === 'h' && hourStamp() ? ' · ' + esc(t('ml.hourAt', when(hourStamp()), hm(Date.parse(hourStamp()) + 3600000))) : '') + '</div>' + sectorNote();
    box.hidden = false;
  }

  function renderSource() {
    var kills = L.kills ? L.kills[0] + '~' + L.kills[1] : '-';
    $('source').textContent = t('source', when(L.generated), kills, t(M.ps === 'manual' ? 'pochSrcManual' : 'pochSrcEst')) +
      (coal.cl ? ' ' + t('coalSrc', coal.cl.updated || '-', coal.cl.basis || '') : '');
    renderBrandSub();
  }
  function renderBrandSub() { $('brandSub').textContent = t('brandSub', num(S.length)) + ' · ' + t('brandClock', eveClock(false)); }

  // ---------- language ----------
  function applyStaticText() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t(el.dataset.t); });
    modeOptions();
    document.querySelectorAll('[data-tp]').forEach(function (el) { el.placeholder = t(el.dataset.tp); });
    document.querySelectorAll('[data-ta]').forEach(function (el) { el.setAttribute('aria-label', t(el.dataset.ta)); });
    document.querySelectorAll('[data-tt]').forEach(function (el) { el.title = t(el.dataset.tt); });
    $('zclear').title = t('zclearTip'); $('zdclear').title = t('zdclearTip'); $('sideGrip').title = $('lpGrip').title = t('grip.tip');
    $('refresh').title = t('refresh');
    document.querySelectorAll('.brand-mark, .brand-name').forEach(function (el) { el.title = t('brandTip'); });
    buildNav();
    retitle();
    var shipSel = $('ship'), jdc = $('jdc'), whSize = $('routeSize');
    shipSel.innerHTML = SHIPS.map(function (s) { return '<option value="' + s.id + '">' + esc(shipName(s)) + ' (' + esc(t('base', lyTxt(s.base))) + ')</option>'; }).join('');
    jdc.innerHTML = [5, 4, 3, 2, 1, 0].map(function (n) { return '<option value="' + n + '">' + esc(t('level', n)) + '</option>'; }).join('');
    whSize.innerHTML = [0, 1, 2, 3, 4].map(function (n) { return '<option value="' + n + '">' + SIZE_TAG[n] + ' · ' + esc(sizeName(n)) + '</option>'; }).join('');
    routeWhText();
    shipSel.value = state.ship; jdc.value = String(state.jdc); whSize.value = String(state.whSize);
    $('sheetToggle').textContent = $('side').classList.contains('collapsed') ? t('sheet.open') : t('sheet.fold');
    var j = S.length ? jitaIdx() : -1;
    $('zjita').textContent = j >= 0 ? nm(S[j]) : 'Jita';
    renderHelp();
  }
  function retitle() { document.title = isDesktop && window.WC_VERSION ? "Cat's Eye " + window.WC_VERSION : soloTool ? t('util.' + soloTool) + " · Cat's Eye" : t('docTitle'); }
  // market heatmap data, built daily with the web version (tools/build_heat.py); the web build reads its own copy
  function heatSrc() { return siteData('heat'); }
  function siteData(k) {
    var o = load(k + 'Src', null);   // local tests only
    return typeof o === 'string' && o ? o : (/\.github\.io$/.test(location.hostname) ? '' : webBase()) + 'data/' + k + '.json';
  }
  // guide page: beside the page on the web and in file pages, on the public site in the app and on claude.ai
  function webBase() {
    var parts = ((window.WCLive && window.WCLive.REPO) || 'CatsEye-EVE/CatsEye').split('/');
    return 'https://' + parts[0].toLowerCase() + '.github.io/' + parts[1] + '/';
  }
  // the guide and the About page in the language of the page: beside it on the web, on the public site from the app.
  // preview: where Cat's Eye Preview is downloaded, a Windows program with releases of its own
  function docPage(k) {
    if (k === 'preview') return 'https://github.com/CatsEye-EVE/CatsEye/releases/tag/catseye-preview';
    var local = !isDesktop && !onClaude && /^(https?|file):$/.test(location.protocol), base = local ? '' : webBase();
    if (k === 'about') return base + 'about.html' + (lang === 'en' ? '' : '?lang=' + lang);
    var site = !local || /\.github\.io$/.test(location.hostname);   // the public site has a page per language
    return base + (site ? 'guide-' + lang + '.html' : 'guide.html?lang=' + lang);
  }
  function renderHelp() {
    var a = $('help');
    if (!a) return;
    a.href = docPage('guide');
    a.title = t('help');
    $('helpGuide').href = a.href;
    // footer links (also what search engines follow from the map to the guide and the about page)
    var g = $('guideLink'), ab = $('aboutLink');
    if (g) g.href = a.href;
    if (ab) ab.href = docPage('about');
    if ($('toolsLink')) $('toolsLink').href = webBase() + 'tools/' + (lang === 'en' ? '' : lang + '/');   // made for the public site only
  }
  function setNameLang(l) {
    nameLang = LANGS.indexOf(l) >= 0 ? l : '';
    save('nameLang', nameLang);
    renderAll(); draw();
    renderNear();
    if (marketView) marketView.setLang();
    if (utilOn) window.WCUtil.setLang();
    if (window.WCActivity) window.WCActivity.redraw();
    if (chainOn) window.WCChain.setLang();
  }
  /* The web build loads the UI text of the visitor's language only (tools/split_i18n.js puts a loader in map.html
     that picks it as startLang does); another one is loaded when the language menu picks it. The desktop app and a
     local copy load app/i18n.js whole, so every language is already there. */
  var langP = {};
  function langLoaded(l) { return !!(TX.sizes && TX.sizes[LI[l]]); }
  function langReady(l) {
    if (langLoaded(l)) return Promise.resolve();
    return langP[l] || (langP[l] = loadScript('app/i18n-' + l + '.js').then(function () {
      if (!langLoaded(l)) throw new Error('i18n ' + l);
    }).then(null, function (e) { delete langP[l]; throw e; }));
  }
  // the saved pick, else the browser's language, else English; while that one is still loading, a loaded one
  function startLang() {
    var s = load('lang', null), l = LANGS.indexOf(s) >= 0 ? s : defaultLang();   // as map.html's scripts pick it
    return { want: l, now: langLoaded(l) ? l : LANGS.filter(langLoaded)[0] || l };
  }
  function pickLang(l) {
    langReady(l).then(function () { if ($('lang').value === l) setLang(l); }, function () { if ($('lang').value === l) $('lang').value = lang; });
  }
  function setLang(l) {
    lang = LANGS.indexOf(l) >= 0 ? l : 'en';
    save('lang', lang); $('lang').value = lang;
    fontName = null;
    applyStaticText();
    renderAll();
    renderVersion();
    renderNear();
    if (marketView) marketView.setLang();
    if (utilOn) window.WCUtil.setLang();
    if (window.WCActivity) window.WCActivity.redraw();
    if (chainOn) window.WCChain.setLang();
    if (adminOn && window.WCAdmin) window.WCAdmin.setLang();
    if (drawReady) window.WCDraw.setLang();
    if (window.WCPromo) window.WCPromo.setLang();
    if (window.WCSyncWin) window.WCSyncWin.setLang();
    renderOnline(); renderOnlinePop(); renderLookPop();
  }

  // ---------- my assets on the map (app/assets.js): every logged-in character, CCP average prices ----------
  var asSum = null, asSpots = [], asWh = [], asTimer = 0, AS_EVERY = 3600e3;
  function asReady() { return !!window.WCAssets && !!sso(); }
  function asSync() {
    var A = sso(), on = !!A && A.chars().length > 0;
    // shown before login too, so new users find it; turning it on then opens the login (Discord feedback)
    $('asLayer').hidden = !A;
    if (!on && asSum) { asSum = null; asSpots = []; draw(); renderInfo(); }
  }
  function asTake(sum) {
    asSum = sum || null;
    asSpots = []; asWh = [];
    if (asSum) Object.keys(asSum.bySys).forEach(function (id) {
      var i = byId[id], v = asSum.bySys[id];
      if (!(v > 0)) return;
      if (i != null) asSpots.push({ i: i, v: v });
      else if (+id >= 31000000 && +id < 32000000) asWh.push({ id: +id, v: v });   // wormhole space and Thera
    });
    asSpots.sort(function (a, b) { return b.v - a.v; });
    asWh.sort(function (a, b) { return b.v - a.v; });
    needNames(asWh.filter(function (a) { return a.id !== THERA_ID; }).map(function (a) { return a.id; }));
    var n = $('asCount');
    n.textContent = asSpots.length; n.hidden = !(asSpots.length && state.layers.assets);
    draw(); renderInfo();
  }
  function asLoad(force) {
    clearInterval(asTimer); asTimer = 0;
    if (!state.layers.assets || !asReady()) { $('asCount').hidden = true; return; }
    asTimer = setInterval(function () { asLoad(true); }, AS_EVERY);
    // what is known so far goes on the map at once, unless a whole list is already on it
    window.WCAssets.load(force, function (part) { if (state.layers.assets && (!asSum || asSum.part)) asTake(part); }).then(function (sum) {
      if (!state.layers.assets) return;
      // nobody has given the asset scope yet: the Market tab's asset page asks for it
      if (sum && sum.chars.length && sum.chars.every(function (c) { return c.state !== 'ok'; }) && !$('views').hidden && !force) {
        setView('mkt', { page: 'b:assets' });
      }
      asTake(sum);
    }, function () { /* keep what is drawn */ });
  }
  // no character logged in yet: open the EVE login window, which says why
  function asAskLogin() {
    var A = sso();
    if (!A || A.chars().length) return;
    setTimeout(function () { if ($('ssoPop').hidden) $('ssoBtn').click(); }, 0);
  }
  function initAssets() {
    if (!asReady()) { $('asLayer').hidden = true; return; }
    window.WCAssets.init({ sso: sso, stations: stations });
    window.WCAssets.on(function () { var x = window.WCAssets.last(); if (state.layers.assets && x !== asSum) asTake(x); });
    if (window.WCSSO) window.WCSSO.on(function () { asSync(); if (state.layers.assets) asLoad(); });
    asSync();
    asLoad();
  }

  // ---------- views: the map, the market, the wormhole chain or the tool pages (app/util.js) ----------
  // curView is the section on screen. The four top tabs (owner, 2026-12-25: map, market, industry, tools) follow from it and
  // its page, see topTab(), so links, the back button and the return from a login open sections as they always did.
  var curView = 'map', utilOn = false, chainOn = false;
  // ---------- sector activity (app/activity.js): one line over the map on wide screens, a board and a page in Tools ----------
  // Nothing of it is read before the map is up; the line's place is kept free from the start, so the map does not move.
  var actP = null, actUp = false, ACT_MS = 10 * 60000;
  function activity() {
    if (!actP) actP = (window.WCActivity ? Promise.resolve() : Promise.all([loadScript('app/activity.js'), loadStyle('app/activity.css')])).then(function () {
      window.WCActivity.init({ t: t, num: num, locale: locale,
        site: function (path) { return window.WCNet.fetch((/\.github\.io$/.test(location.hostname) ? '' : webBase()) + path).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); },
        region: function (id) { var r = regions.filter(function (x) { return x.id === id; })[0]; return r ? nm(r) : '#' + id; },
        system: function (id) { return byId[id] == null ? '#' + id : nm(S[byId[id]]); },
        players: function () { return tqPlayers().then(function () { return tq.n; }); },
        open: function () { setView('util'); window.WCUtil.go('act'); },
        // the detail of a region, for members
        level: function () { var m = window.WCSSO && window.WCSSO.member(); return !m ? 0 : m.tier === 'Ruby' ? 1 : 2; },
        names: function (ids) { var out = {}; return namesAsk(ids, function (x) { out[x.id] = x.name; }).then(function () { return out; }); },
        sysLink: function (id) { return byId[id] == null ? '' : link(byId[id]); },
        tiers: function () { window.WCUtil.tiers(); }, analyse: function (x) { window.WCUtil.analyse(Object.assign({ from: '' }, x)); },
        hideLine: function () { setActLine(false); renderLookPop(); } });
      if (window.WCSSO) window.WCSSO.on(function () { window.WCActivity.who(); });
      return window.WCActivity;
    });
    actP.catch(function () { actP = null; });
    return actP;
  }
  function actOn() { return load('actLine', true) !== false; }
  function actWide() { return tabMode() && !soloTool && canRefresh() && utilOn; }
  function setActLine(on) { save('actLine', !!on); actPlace(); actDraw(); }
  function actPlace() {
    var on = actOn() && actWide() && !actFail;
    $('actLine').hidden = !on;
    if ($('app').classList.contains('act-on') === on) return;   // map.html has it from the start
    $('app').classList.toggle('act-on', on);
    if (curView === 'map' && canvas) resize();
  }
  var actFail = false;
  function actDraw() {
    if (!actUp || !actOn() || !actWide() || document.hidden || curView !== 'map') return;
    activity().then(function (A) { return A.line($('actLine')); }).then(function () { actFail = false; }, function () { if (!$('actLine').firstChild) actFail = true; }).then(actPlace);
  }
  function initActivity() {
    actPlace();
    (window.requestIdleCallback || function (f) { setTimeout(f, 1500); })(function () { setTimeout(function () { actUp = true; actDraw(); }, 600); }, { timeout: 8000 });
    function renew() {
      if (document.hidden) return;
      if (curView === 'util' && window.WCUtil) window.WCUtil.renewActivity();
      else actDraw();
    }
    setInterval(renew, ACT_MS);
    document.addEventListener('visibilitychange', renew);
    if (window.matchMedia) window.matchMedia('(min-width: 861px)').addEventListener('change', function () { actPlace(); actDraw(); });
  }
  // d-scan, local intel and fight analysis move from the side panel to the Tools tab
  function initUtil() {
    if (!window.WCUtil) return;
    utilOn = pvpApi.foe = true;
    if (tool === 'intel' || tool === 'pvp') { tool = 'measure'; save('tool', tool); }
    window.WCUtil.init({ t: t, lang: function () { return lang; }, nameLang: nl, num: num, load: load, save: save, loadScript: loadScript, nav: navLater,
      fwAvailable: fwOn,
      openFwMap: function () {
        if (!fwOn()) return;
        setView('map');
        setFwView('occ');
        setMode('fw');
      },
      onPage: function (p) { syncTabs(); if (p === 'pvp' && curView === 'util') kmLoad(); },
      openPrices: function (k) { setView('mkt', { page: k === 'prod' ? 'b:prod' : 'b:q:' + k }); },   // a material list of the market, in the Industry menu
      openAppraisal: function () { setView('mkt', { page: 'b:ap' }); },
      openTool: function (p) { setView('util', p); },
      openAgents: soloTool ? null : openAgents,
      agentList: agentList, divisions: function () { return sysInfo ? sysInfo.dv.map(function (n) { return tr(n); }) : ['–', '–', '–']; }, lpRankSrc: siteData('lprank'), saleSrc: siteData('sales'),
      account: sso, accountFail: ssoFail,   // the logged-in characters, for the points on the LP page
      activity: canRefresh() && !soloTool ? activity : null,   // sector activity (app/activity.js): board and detail page
      opi: function (el) {   // pilot and corporation analysis (app/opintel.js), loaded with the first visit of its page
        // the multibox, fight-role, risk and combat-context estimates load beside it; the analysis works without them
        var skip = function () { /* optional */ };
        var mbx = Promise.all([window.WCMbx || loadScript('app/opmbx.js').catch(skip), window.WCRisk || loadScript('app/oprisk.js').catch(skip),
          window.WCCombat || loadScript('app/opcombat.js').catch(skip), window.WCInsight || loadScript('app/opinsight.js').catch(skip), window.WCFit || loadScript('app/opfit.js').catch(skip)]);
        return (window.WCOpIntel ? mbx : Promise.all([mbx, loadScript('app/opintel.js')])).then(function () {
          window.WCOpIntel.mount(el, Object.assign(fitCtx(), { asked: window.WCUtil.askKind, toIntel: window.WCUtil.openText, back: function () { window.WCUtil.go('dscan'); }, show: function () { if (curView !== 'util') setView('util'); window.WCUtil.go('opi'); } }));
        });
      },
      // the ships of a d-scan and the pilots of a local list put together (app/opfit.js); how dangerous a local is (app/oplocal.js)
      fit: fitCtx, threat: fitCtx,
      typeNames: function (ids) {   // English names of type ids for short d-scan links (POST /universe/names)
        return esiPost('/universe/names', ids).then(function (r) {
          var o = {};
          (Array.isArray(r) ? r : []).forEach(function (x) { if (x && x.category === 'inventory_type') o[x.id] = x.name; });
          return o;
        });
      },
      // d-scans and local lists open on the light D-scan page of the official site (catseye-eve.github.io/d/,
      // app/dscan-page.js); copies elsewhere (a fork, a local server) and the desktop app pointing elsewhere keep this page
      linkFor: function (kind, tok) {
        if (kind === 'ap') return toolPage('ap') + '#' + tok;   // appraisals open on their own light page
        var d = dsPage();
        return d ? d + '#' + (kind === 'ds' ? '' : kind + '=') + tok : pageBase() + '#' + kind + '=' + tok;
      },
      docPage: docPage,
      toolPage: function (p) { return soloTool ? '' : toolPage(p); },
      openItem: function (type) {   // an item's market page
        setView('mkt', { page: 'i:' + type });
        document.querySelector('.view-tab[data-view="mkt"]').focus({ preventScroll: true });
      },
      dsPage: dsPage,   // the D-scan page button on the d-scan card and beside its menu item
      shareBase: pageBase, copyLink: copyLink, when: function (ms) { return when(new Date(ms).toISOString()); }, ago: agoText, canLocal: canRefresh, runLocal: intelRun, clearLocal: clearIntel,
      localBusy: function () { return intel.busy; }, trip: tripApi(),
      cards: [{ page: 'intel', el: $('intelCard') }, { page: 'pvp', el: $('pvpCard') }] });
    UI_CARDS = UI_CARDS.filter(function (k) { return k !== 'intel' && k !== 'pvp'; });
    applyUi();
    buildNav(); applyTool();
  }
  // wormhole chain tab (app/chain.js): k-space names, stargates and ship groups come from here
  function initChain() {
    if (!window.WCChain) return;
    chainOn = true;
    $('chainLayer').hidden = false;
    window.WCChain.on(chainChanged);
    window.addEventListener('storage', function (e) {
      if (e.key === 'wcmap:chain') window.WCChain.storage();
    });
    window.WCChain.init({ t: t, lang: function () { return lang; }, nameLang: nl, load: load, save: save, loadScript: loadScript, nav: navLater, sizeName: sizeName, sso: sso,
      openRoom: function () { if (!drawReady) return; setView('map'); window.WCDraw.openRoom(); },
      openRef: window.WCWhRef ? function (tab, c) { if (!utilOn) return; setView('wh'); window.WCWhRef.open(tab, c); } : null,
      assets: function (id) { var a = asWh.filter(function (x) { return x.id === id; })[0]; return a ? iskB(a.v) : ''; },
      sysInfo: function (id) {
        var i = byId[id];
        if (i == null) return null;
        var s = S[i];
        return { name: nm(s), cls: secClass(s), poch: !!s.poch, region: nm(regions[s.r]) };
      },
      search: function (q, n) {
        var out = [];
        for (var i = 0; i < S.length && out.length < n; i++) if (S[i].search.some(function (x) { return x.indexOf(q) === 0; })) out.push(S[i].id);
        return out;
      },
      gate: function (a, b) { var i = byId[a], j = byId[b]; return i != null && j != null && adj[i].indexOf(j) >= 0; },
      jumps: jumpsBetween,
      typeName: function (id) { loadShips(); return typeName(id); },
      hullGroup: function (id) {
        var r = shipN && shipN[id], D = window.WC_SHIPS;
        if (!shipN) loadShips();
        return r && D ? D.g[r[1]][0] : 0;
      },
      goSys: function (id) { var i = byId[id]; if (i == null) return; setView('map'); centerOn(i, 6); select(i); },
      setRouteEnd: chainEnd, showRoute: showRoute,
      myHome: function () { return meChar() ? myHome() : null; },
      setMyHome: function (id) { var c = meChar(); if (c) setHome(c.id, +id || 0); }
    });
    chainChanged();
  }
  var marketApi, marketView, marketLoading, marketTarget, orderRetry;
  function loadMarket() {
    if (!marketLoading) marketLoading = featureScript('mktSource', 'WCMktView').then(function (view) {
      view.init(marketApi);
      marketView = view;
      clearTimeout(orderRetry);
      return view;
    }).catch(function (e) { marketLoading = null; throw e; });
    return marketLoading;
  }
  // Order monitoring also runs for manual entries without a login.
  function watchOrders() {
    if (marketView || !marketApi) return;
    var a = sso(), c = a && a.current(), manual = load('mktMine', []);
    if (!(Array.isArray(manual) && manual.length) &&
        !(c && !c.bad && a.has('esi-markets.read_character_orders.v1', c.id))) return;
    loadMarket().catch(function () {
      clearTimeout(orderRetry);
      orderRetry = setTimeout(watchOrders, 60000);
    });
  }
  function marketPage() {
    if (marketTarget) return marketTarget.page;
    if (marketView) return marketView.pageKey();
    var saved = load('mkt', {}), p = saved && saved.page;
    return p && p.type != null ? 'i:' + p.type : 'b:' + (p && p.board || 'heat');
  }
  function showMarket(target) {
    marketTarget = target || { page: marketPage() };
    var request = marketTarget, box = $('mkt');
    function show(view) {
      if (curView !== 'mkt' || marketTarget !== request) return;
      marketTarget = null;
      view.show();
      if (request.sys != null) view.openAssets(request.sys);
      else view.goPage(request.page);
      syncTabs();
      placePromo();
    }
    if (marketView) { show(marketView); return; }
    syncTabs();
    box.textContent = t('mkt.loading');
    loadMarket().then(show, function () {
      if (curView !== 'mkt' || marketTarget !== request) return;
      box.textContent = '';
      featureRetry(box, 'view.mkt', function () { showMarket(request); });
      placePromo();
    });
  }
  function initViews() {
    var ok = !onClaude && !!$('mktSource') && !!window.WCMkt && !!window.fetch;
    $('views').hidden = !ok;
    if (!ok) return;
    initUtil();
    initChain();
    routeWhText();
    $('liveLinks').hidden = !utilOn;
    document.querySelectorAll('[data-tool-page]').forEach(function (btn) {
      var p = btn.dataset.toolPage, card = $(p + 'Card');
      btn.hidden = !utilOn || (p === 'wh' ? !window.WCWhRef : !!(card && card.hidden));
    });
    marketApi = {
      askNotify: askNotify,
      industrySystem: function (s) { var i = sysOf(s.trim()); return i < 0 ? null : S[i].id; },
      openAssetMap: function (id) {
        setView('map');
        if (!state.layers.assets) setLayer('assets', true);
        if (id && byId[id] != null) { centerOn(byId[id], 6); select(byId[id]); }
        document.querySelector('.view-tab[data-view="map"]').focus({ preventScroll: true });
        if (phoneSheet()) window.scrollTo(0, 0);
      },
      t: t, lang: function () { return lang; }, nameLang: nl, load: load, save: save,
      loadScript: loadScript, loadSysInfo: loadSysInfo, locName: locName, jumps: jumpsBetween, route: haulRoute,
      sysName: function (id) { var i = byId[id]; return i != null ? nm(S[i]) : String(id); },
      regionName: function (id) { var r = regions.filter(function (x) { return x.id === id; })[0]; return r ? nm(r) : String(id); },
      sysRegion: function (id) { var i = byId[id]; return i != null ? nm(regions[S[i].r]) : ''; },
      toPage: utilOn ? toPage : null, links: function () { return window.WC_LP ? Promise.resolve(window.WC_LP) : loadScript('data/lpstore.js').then(function () { return window.WC_LP; }); },
      restored: bmRestored, heatSrc: heatSrc(), lpRankSrc: siteData('lprank'), nav: navLater, onPage: syncTabs, askLogin: asAskLogin,
      appraisalPage: toolPage('ap'), appraisal: utilOn && (window.WCAppraisal || $('apSource')) ? window.WCUtil.appraisal : null, notify: notify, sso: sso, stations: stations,
      showOrderHistory: showOrderHistory, clearOrderHistory: clearOrderHistory,
      goSys: function (id) { var i = byId[id]; if (i == null) return; setView('map'); centerOn(i, 6); select(i); }
    };
    if (window.WCSSO) window.WCSSO.on(watchOrders);
    watchOrders();
    if (load('econActive', false)) setTimeout(function () {
      loadMarket().then(function (view) { return view.economy(false); }).catch(function () {});
    }, 15000);
    document.querySelectorAll('.view-tab').forEach(function (b) {
      if (b.dataset.view === 'ind' || b.dataset.view === 'util') b.hidden = !utilOn;
      b.addEventListener('click', function () { openTab(b.dataset.view); });
    });
    $('mapSw').querySelectorAll('button').forEach(function (b) {
      if (b.dataset.sub === 'chain') b.hidden = !chainOn;
      b.addEventListener('click', function () { setView(b.dataset.sub); });
    });
    viewsUp = true;
    setView((soloTool && $('pvpCard') && !$('pvpCard').hidden) || (utilOn && window.WCUtil.came()) ? 'util' : drawReady && window.WCDraw.invited() ? 'map' : load('view', 'map'));   // an invitation shows the room window
    if (soloTool && curView === 'util') {
      window.WCUtil.go(soloTool);
      $('app').classList.add('v-solo');
      $('soloBar').hidden = false;
      $('soloFull').addEventListener('click', function () { leaveSolo(); placePromo(); });
      retitle();
    } else soloTool = '';
  }
  // the banners sit at the bottom of the screen on the map and, always in view, on narrow screens; on wide screens the market, chain and
  // tool pages carry them under their left column (the sections' grid area "ad" in map.css), so the page keeps its height
  // the element is kept here, so a banner that a section rebuild took out of the page comes back on the next call
  var promoEl = null;
  function placePromo() {
    var p = promoEl || (promoEl = $('promo')), host = curView !== 'map' && tabMode() ? $(curView) : $('app');
    if (p && host && p.parentNode !== host) host.appendChild(p);
  }
  // the lists of materials the market draws for the Industry tab
  var PRICES = /^b:q:(min|ice|moon|fuel|gas|pi)$/, viewsUp = false;
  function pricesOf() { if (curView === 'mkt' && marketPage() === 'b:prod') return 'prod'; var m = curView === 'mkt' && utilOn && PRICES.exec(marketPage()); return m ? m[1] : ''; }
  function topTab() { return curView === 'mkt' ? (pricesOf() ? 'ind' : 'mkt') : curView === 'util' ? window.WCUtil.tabOf() : 'map'; }
  // a press on a top tab: the map tab comes back to the view of it used last (New Eden or the wormhole chain), a second press goes
  // to the map itself; the market keeps its page, unless that is a list of the Industry tab
  function openTab(v) {
    if (v === 'map') setView(topTab() !== 'map' && load('mapSub', 'map') === 'chain' ? 'chain' : 'map');
    else if (v === 'mkt') setView('mkt', (PRICES.test(marketPage()) || marketPage() === 'b:prod') ? { page: 'b:heat' } : undefined);
    else setView(v);
    if (v === 'ind' && phoneSheet()) window.WCUtil.openMenu();   // its first page is a tool, so the list shows what else is there
  }
  // the tabs, the switch beside them and the left menu follow what is on screen; it is also what the next visit opens
  function syncTabs() {
    if (!viewsUp) return;
    var tab = topTab(), prices = pricesOf();
    $('app').dataset.tab = tab;   // the colour of what is chosen (--sel in map.css)
    document.querySelectorAll('.view-tab').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.view === tab)); });
    $('mapSw').hidden = tab !== 'map' || !!soloTool || !chainOn;
    $('mapSw').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(tab === 'map' && b.dataset.sub === curView)); });
    if (tab === 'map') save('mapSub', curView);
    if (!soloTool) save('view', curView !== 'util' ? curView : tab);
    var there = !!prices && !!marketView && !!$('mnav');
    $('mkt').classList.toggle('m-ind', there);
    if (utilOn) window.WCUtil.rail(tab, prices, $(there ? 'mkt' : 'util'));
    barSoon();
  }
  // v: a section (map, chain, mkt, util), or 'ind' and 'wh', the first page of Industry and the wormhole reference of Tools (saved as a view up to 5.27)
  // target: the page of the market ({page} or {sys}), or the key of a tool page
  function setView(v, target) {
    var first = v === 'ind' ? 'pi' : v === 'wh' ? 'wh' : v === 'util' && typeof target === 'string' ? target : '';
    if (first) v = 'util';
    if (soloTool && v !== 'util') leaveSolo();   // a system, item or map button needs the whole app
    curView = $('views').hidden ? 'map' : v === 'mkt' ? 'mkt' : v === 'util' && utilOn ? 'util' : v === 'chain' && chainOn ? 'chain' : 'map';
    $('app').classList.toggle('v-page', curView !== 'map');
    $('app').classList.toggle('v-mkt', curView === 'mkt');
    $('app').classList.toggle('v-util', curView === 'util');
    $('app').classList.toggle('v-chain', curView === 'chain');
    $('mkt').hidden = curView !== 'mkt';
    $('util').hidden = curView !== 'util';
    $('chain').hidden = curView !== 'chain';
    if (curView === 'mkt') showMarket(target);
    else { marketTarget = null; if (marketView) marketView.hide(); }
    if (curView === 'util') window.WCUtil.show(first);
    if (curView === 'chain') window.WCChain.show();
    else if (chainOn) window.WCChain.hide();
    syncTabs();
    pageMode();   // after the switch beside the tabs: it makes the bar of a phone taller
    // after show(): the market and chain tabs fill their section with innerHTML the first time they open, which would
    // take a banner already moved in there out of the page for good (3.14.0: no banners on those tabs, then none on the map)
    placePromo();
    if (curView === 'map') { resize(); draw(); actDraw(); if (state.mode === 'et') etRefresh(); }
    if (feedReady) gcRun();
    navLater();
  }

  // ---------- back gesture and back button: steps inside the page are browser history entries ----------
  // an entry holds {v: view, pg: market page, sel: selected system id, sh: phone sheet open, ov: open popup};
  // opening something pushes an entry, closing it goes back to the entry below, another selection replaces the top
  var OVERLAYS = ['ctx', 'mfee', 'freshPop', 'onlinePop', 'lookPop', 'drawRoom'];
  var nav = { on: false, applying: false, sched: false, pend: 0, queued: false, idx: 0, stack: [] };
  function phoneSheet() { return !!window.matchMedia && window.matchMedia('(max-width: 860px)').matches; }
  function openOverlay() {
    for (var k = 0; k < OVERLAYS.length; k++) {
      var el = document.getElementById(OVERLAYS[k]);
      if (el && (el.tagName !== 'DETAILS' || el.open) && el.getClientRects().length) return OVERLAYS[k];
    }
    return '';
  }
  function navSnap() {
    return { v: curView, pg: curView === 'util' && utilOn ? window.WCUtil.pageKey() : marketPage(), sel: state.sel >= 0 ? S[state.sel].id : 0,
      sh: phoneSheet() && !$('side').classList.contains('collapsed') ? 1 : 0, ov: openOverlay() };
  }
  function sameSnap(a, b) { return !!a && !!b && a.v === b.v && a.pg === b.pg && a.sel === b.sel && a.sh === b.sh && a.ov === b.ov; }
  function navWrite(push, s) {
    var n = push ? nav.idx + 1 : nav.idx;
    try { history[push ? 'pushState' : 'replaceState']({ catseye: 1, n: n, s: s }, ''); } catch (e) { nav.on = false; return; }
    if (push) nav.stack.length = n;
    nav.idx = n; nav.stack[n] = s;
  }
  function navSync() {
    if (!nav.on || nav.applying) return;
    if (nav.pend) { nav.queued = true; return; }   // our own step back has not landed yet
    var s = navSnap(), cur = nav.stack[nav.idx], prev = nav.idx > 0 ? nav.stack[nav.idx - 1] : null;
    if (sameSnap(s, cur)) return;
    if (sameSnap(s, prev)) { nav.pend = setTimeout(navLanded, 800); history.back(); return; }
    var push;
    if (!cur) push = false;
    else if (s.ov !== cur.ov) push = !!s.ov;
    else if (s.v !== cur.v || ((s.v === 'mkt' || s.v === 'util') && s.pg !== cur.pg)) push = true;
    else push = (!cur.sel && !!s.sel || !cur.sh && !!s.sh) && !(cur.sel && !s.sel || cur.sh && !s.sh);
    navWrite(push, s);
  }
  function navLater() {
    if (!nav.on || nav.applying || nav.sched) return;
    nav.sched = true;
    Promise.resolve().then(function () { nav.sched = false; navSync(); });
  }
  function navLanded() {
    clearTimeout(nav.pend); nav.pend = 0;
    if (nav.queued) { nav.queued = false; navSync(); }
  }
  function closeOverlay(id) {
    var el = document.getElementById(id);
    if (!el) return;
    if (id === 'ctx') closeMenu();
    else if (id === 'lookPop') closeLook();
    else if (el.tagName === 'DETAILS') el.open = false;
    else el.hidden = true;
  }
  function navApply(s) {
    nav.applying = true;
    try {
      var ov = openOverlay();
      if (ov && ov !== s.ov) closeOverlay(ov);
      if (s.v !== curView) setView(s.v, { page: s.pg });
      else if (curView === 'mkt') {
        if (marketView) marketView.goPage(s.pg);
        else showMarket({ page: s.pg });
      }
      if (curView === 'util' && utilOn && s.pg !== window.WCUtil.pageKey()) window.WCUtil.go(s.pg);
      var i = s.sel && byId[s.sel] != null ? byId[s.sel] : -1;
      if (i !== state.sel) select(i);
      if (phoneSheet()) setSheet(!s.sh);
    } finally { nav.applying = false; }
  }
  function initNav() {
    if (onClaude || !window.history || !history.replaceState) return;
    var h = history.state;
    nav.idx = h && h.catseye === 1 && h.n > 0 ? h.n : 0;   // a reload keeps the entry's place in the history
    nav.on = true;
    navWrite(false, navSnap());
    if (!nav.on) return;
    window.addEventListener('popstate', function (e) {
      var h = e.state;
      if (!nav.on || !h || h.catseye !== 1 || !h.s) return;
      nav.idx = h.n; nav.stack[h.n] = h.s;
      if (nav.pend) { navLanded(); return; }   // our own step back: the page already shows it
      navApply(h.s);
    });
    if (window.MutationObserver) new MutationObserver(function (ms) {
      for (var k = 0; k < ms.length; k++) if (OVERLAYS.indexOf(ms[k].target.id) >= 0) { navLater(); return; }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });
  }

  // community banners and notices (app/promo.js): the notice repository first, then the site's copy
  function initPromo() {
    if (!window.WCPromo || onClaude) return;
    var web = /\.github\.io$/.test(location.hostname) ? '' : webBase();
    var notice = window.WCLive && window.WCLive.NOTICE;   // the admin window writes there; the site keeps a copy
    window.WCPromo.init({ fresh: FRESH, off: promoHid, el: $('promo'), notice: $('notice'), below: $('mapLegend'), t: t, lang: function () { return lang; }, load: load, save: save,
      srcs: (notice ? ['https://raw.githubusercontent.com/' + notice + '/main/banners.json'] : []).concat(web + 'data/banners.json'),
      site: web, onVersion: pageOld,
      who: function () { var A = sso(); return A ? A.current() : null; },
      login: sso() ? function () { setTimeout(function () { if ($('ssoPop').hidden) $('ssoBtn').click(); }, 0); } : null,
      onWho: function (f) { if (window.WCSSO) window.WCSSO.on(f); } });
  }

  // the left buttons (zoom, then the drawing tools in a second column on short screens) can run down into the
  // notice, the legend and the hint at the lower left on a short map; then those move right, past the buttons
  var railTick = 0;
  function fitRail() {
    railTick = 0;
    var stage = $('stage'), zoom = stage && stage.querySelector('.zoom');
    if (!stage || !zoom) return;
    var s = stage.getBoundingClientRect(), right = 0, bottom = 0, top = Infinity;
    [zoom].concat([].slice.call(zoom.querySelectorAll('.draw-tools'))).forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      right = Math.max(right, r.right - s.left); bottom = Math.max(bottom, r.bottom - s.top);
    });
    var phone = window.matchMedia && window.matchMedia('(max-width: 860px)').matches;
    [$('mapLegend'), $('notice'), stage.querySelector('.hint')].forEach(function (el) {
      if (!el || el.hidden || !el.offsetHeight) return;
      // an open notice on a phone covers the lower map on purpose, above the buttons
      if (phone && el.id === 'notice' && !el.classList.contains('folded')) return;
      top = Math.min(top, el.getBoundingClientRect().top - s.top);
    });
    var clash = right > 0 && bottom + 6 > top;
    stage.classList.toggle('rail-clear', clash);
    stage.style.setProperty('--rail-x', clash ? Math.ceil(right + 8) + 'px' : '0px');
  }
  function railSoon() { if (!railTick) railTick = window.requestAnimationFrame ? window.requestAnimationFrame(fitRail) : setTimeout(fitRail, 16); }
  function initRail() {
    var stage = $('stage'), zoom = stage && stage.querySelector('.zoom');
    if (!stage || !zoom) return;
    if (window.ResizeObserver) {
      var ro = new window.ResizeObserver(railSoon);
      [stage, zoom, $('mapLegend'), $('notice')].forEach(function (el) { if (el) ro.observe(el); });
    }
    if (window.MutationObserver) {
      var mo = new window.MutationObserver(railSoon);
      mo.observe(zoom, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
      [$('mapLegend'), $('notice')].forEach(function (el) { if (el) mo.observe(el, { attributes: true, attributeFilter: ['hidden', 'class'] }); });
    }
    window.addEventListener('resize', railSoon);
    railSoon();
  }

  // the top bar on wide screens is one line (lay-b): when it does not fit (a narrow window, a long ESI error, a login,
  // a longer language) it gives up room step by step: fit-1 … fit-4 in app/map.css, cumulative; fit-5 lets it wrap.
  // Phones wrap the bar on purpose and are left alone. (UI review 3.14.0: settings, help and language went off screen)
  var BAR_FIT = 5, barTick = 0;
  function fitBar() {
    barTick = 0;
    var bar = document.querySelector('.bar');
    if (!bar) return 0;
    var k;
    for (k = 1; k <= BAR_FIT; k++) bar.classList.remove('fit-' + k);
    if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) return 0;
    for (k = 0; k < BAR_FIT && bar.scrollWidth > bar.clientWidth + 1;) bar.classList.add('fit-' + (++k));
    return k;
  }
  function barSoon() { if (!barTick) barTick = window.requestAnimationFrame ? window.requestAnimationFrame(fitBar) : setTimeout(fitBar, 16); }
  function initBar() {
    var bar = document.querySelector('.bar');
    if (!bar) return;
    if (window.ResizeObserver) new window.ResizeObserver(barSoon).observe(bar);
    // what is in the bar changes: login, tabs, the status text, the version badge; not the bar's own class (no loop)
    if (window.MutationObserver) new window.MutationObserver(barSoon).observe(bar, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
    window.addEventListener('resize', barSoon);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(barSoon);
    barSoon();
  }

  // ---------- version: shown by the brand; the Windows app also says when a newer release is out ----------
  var newer = null;
  // drawing tools and rooms (app/draw.js) need the view transform
  function initDraw() {
    if (!window.WCDraw) return;
    window.WCDraw.init({
      t: t, esc: esc, load: load, save: save, font: uiFont, redraw: draw,
      toMap: function (px, py) { return { x: (px - view.ox) / view.k, y: (py - view.oy) / view.k }; },
      toScreen: function (x, y) { return { x: x * view.k + view.ox, y: y * view.k + view.oy }; },
      scale: function () { return view.k; },
      snap: function (px, py) { var i = pick(px, py); return i >= 0 ? { x: S[i].x, y: S[i].y } : { x: (px - view.ox) / view.k, y: (py - view.oy) / view.k }; },
      stage: $('stage'), canvas: canvas, toolbarHost: document.querySelector('.zoom'),
      canNet: !onClaude && !!window.WebSocket && !!(window.crypto && window.crypto.subtle),
      stat: statLine,
      show: function () { if (curView !== 'map') setView('map'); }, webUrl: webBase()
    });
    drawReady = true;
    initOnline();
    if (window.WCDaily && !onClaude) window.WCDaily.start({ load: load, save: save, stat: statLine, online: function () { return onlineN; }, fresh: FRESH });
  }
  function statLine() { return lang + ' ' + (window.WC_VERSION || '0.0.0') + ' ' + (isDesktop ? 'app' : 'web'); }
  // online counter chip; wcmap:noCount turns it off, the daily number (app/daily.js) with it, and nothing is sent
  var onlineN = null, onlineEst = false, onlineOff = false;
  function onOnline(n, est) { onlineN = n; onlineEst = !!est; renderOnline(); renderOnlinePop(); }
  function onlineText(key) { return t(onlineEst ? key + 'Est' : key, num(onlineN)); }
  var setCounterOff = null;
  function initOnline() {
    var chip = $('online');
    if (!chip || onClaude || !window.WebSocket) return;
    chip.hidden = false;
    onlineOff = load('noCount', false) === true;
    var away = false, delay = setTimeout(sync, 2000);
    function sync() {
      clearTimeout(delay);
      if (away || onlineOff) { window.WCDraw.stopOnline(onlineOff); onOnline(null, false); }
      else window.WCDraw.startOnline(onOnline);
      renderOnline(); renderOnlinePop();
      if ($('privacyCounter')) $('privacyCounter').checked = onlineOff;
    }
    setCounterOff = function (off) {
      onlineOff = off;
      save('noCount', off);
      sync();
      if (load('noCount', null) !== off) window.alert(t('dc.storeFail'));
    };
    window.addEventListener('storage', function (e) {
      if (e.key !== null && e.key !== 'wcmap:noCount') return;
      onlineOff = load('noCount', false) === true;
      sync();
    });
    window.addEventListener('pagehide', function () { away = true; sync(); });
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      away = false; onlineOff = load('noCount', onlineOff) === true; sync();
    });
    renderOnline();
    chip.addEventListener('click', function (e) { e.stopPropagation(); var pop = $('onlinePop'); pop.hidden = !pop.hidden; if (!pop.hidden) renderOnlinePop(); });
    $('onlinePop').addEventListener('change', function (e) {
      if (e.target.id !== 'noCount') return;
      setCounterOff(e.target.checked);
    });
    document.addEventListener('click', function (e) { var pop = $('onlinePop'); if (!pop.hidden && !e.target.closest('.online-box')) pop.hidden = true; });
  }
  function renderOnline() {
    var chip = $('online');
    if (!chip || chip.hidden) return;
    var off = onlineOff;
    $('onlineN').textContent = off ? '–' : onlineN == null ? '…' : (onlineEst ? '≈' : '') + num(onlineN);
    chip.classList.toggle('live', !off && onlineN != null);
    chip.title = off ? t('online.offTitle') : onlineN == null ? t('online.wait') : onlineText('online.title');
    chip.setAttribute('aria-label', chip.title);
  }
  function renderOnlinePop() {
    var pop = $('onlinePop'), off = onlineOff;
    if (!pop || pop.hidden) return;
    pop.innerHTML = '<p>' + esc(off ? t('online.offTitle') : onlineN == null ? t('online.wait') : onlineText('online.title')) + '</p>' +
      '<p class="note">' + esc(t('online.note')) + '</p>' +
      '<label class="check"><input type="checkbox" id="noCount"' + (off ? ' checked' : '') + '> ' + esc(t('online.optout')) + '</label>';
  }
  // ---------- screen layout: map modes, layers and side cards turned off by the viewer (wcmap:hideUi) ----------
  var UI_LAYERS = mapSettings.layers, UI_CARDS = mapSettings.cards, NET_UI = mapSettings.net;
  var uiOff = new Set();
  // Folding is only a presentation choice. Never change the active layers or presets.
  function phoneMenu(folded) {
    $('app').classList.toggle('menu-folded', folded);
    $('mapMenu').setAttribute('aria-expanded', String(!folded));
  }
  function setDense(on) {
    document.documentElement.classList.toggle('ui-dense', on);
  }
  function uiLoad() {
    var restored = mapSettings.restore(load, SHIPS);
    uiOff = restored.off;
    Object.assign(state, restored.map);
    setDense(restored.dense);
    phoneMenu(restored.folded);
  }
  function fwOn() { return !uiOff.has('mode:fw'); }
  // data the viewer has hidden is not requested (WCLive.buildLive opts.skip); Thera links stay while routes use them
  function liveSkip() { return mapSettings.skip(uiOff, state.whRoute, state.avoidArea.concat(areaLink).indexOf('ins') >= 0); }
  function firstMode() { return mapSettings.firstMode(uiOff); }
  function applyUi() {
    if (window.WCFieldRef) window.WCFieldRef.syncFw();
    mapModeButtons().forEach(function (b) { b.classList.toggle('ui-off', uiOff.has('mode:' + (b.dataset.mode === 'ins' ? 'fw' : b.dataset.mode))); });
    document.querySelectorAll('.layer').forEach(function (b) { b.classList.toggle('ui-off', uiOff.has('layer:' + b.dataset.layer)); });
    modeOptions();
    $('agLayer').classList.toggle('ui-off', uiOff.has('card:agents'));
    $('lpLayers').classList.toggle('ui-off', UI_LAYERS.every(function (l) { return uiOff.has('layer:' + l); }));
    document.querySelectorAll('details.card[data-key]').forEach(function (d) { d.classList.toggle('ui-off', uiOff.has('card:' + d.dataset.key) && !d.closest('#util')); });
    toolSync();
  }
  function setUi(key, on) {
    if (!mapSettings.toggle(uiOff, key, on)) return;
    save('hideUi', Array.from(uiOff));
    applyUi();
    if (uiOff.has('mode:' + state.mode)) setMode(firstMode());
    var layer = key.indexOf('layer:') === 0 ? key.slice(6) : '';
    if (layer && uiOff.has(key) && state.layers[layer]) setLayer(layer, false);
    if (key === 'mode:fw') { gcRun(); alertCheck(); renderInfo(); }
    if (on && /^(mode:(fw|coal|sov)|layer:(thera|turnur)|card:wh)$/.test(key)) lightRefresh();
    renderLookPop();
  }
  // Presets affect map controls only. Preserve routes, alerts, login and the other tabs.
  function uiPreset() { return mapSettings.identify(uiOff); }
  function setPreset(p) {
    var hidden = mapSettings.preset(p);
    if (!hidden) return;
    uiOff = new Set(hidden);
    save('hideUi', Array.from(uiOff));
    applyUi();
    UI_LAYERS.forEach(function (l) { var want = !uiOff.has('layer:' + l) && !!mapSettings.defaults[l]; if (!!state.layers[l] !== want) setLayer(l, want); });
    if (uiOff.has('mode:' + state.mode)) setMode(firstMode());
    gcRun(); alertCheck(); renderInfo();
    if (p !== 'simple') lightRefresh();
    renderLookPop();
  }
  function uiHtml() {
    var group = function (label, items) {
      return '<h4>' + esc(t(label)) + '</h4><div class="ui-chips">' + items.map(function (x) {
        return '<button type="button" data-ui="' + x[0] + '" aria-pressed="' + !uiOff.has(x[0]) + '">' + esc(x[1]) + '</button>';
      }).join('') + '</div>';
    };
    var pre = uiPreset();
    return '<h3>' + esc(t('ui.title')) + '</h3><p class="note" role="status" id="mapSaveWarn"' +
      (unsavedDisplay.size ? '' : ' hidden') + '>' + esc(t('ui.unsaved')) + '</p><div class="ui-presets">' +
      '<button type="button" data-ui-preset="simple" aria-pressed="' + (pre === 'simple') + '">' + esc(t('ui.simple')) + '</button>' +
      '<button type="button" data-ui-preset="all" aria-pressed="' + (pre === 'all') + '">' + esc(t('ui.all')) + '</button>' +
      mapSettings.roles.map(function (key) {
        return '<button type="button" data-ui-preset="' + key + '" aria-pressed="' + (pre === key) + '">' + esc(t('ui.' + key)) + '</button>';
      }).join('') + '</div><h4>' + esc(t('ui.fps')) + '</h4><div class="ui-presets">' +
      [0, 30, 15].map(function (n) {
        return '<button type="button" data-map-fps="' + n + '" aria-pressed="' + (fpsLimit === n) + '">' +
          esc(t(n === 15 ? 'ui.multi' : n === 30 ? 'ui.light' : 'ui.native')) + '</button>';
      }).join('') +
      '<button type="button" id="denseUi" aria-pressed="' + document.documentElement.classList.contains('ui-dense') +
      '" title="' + esc(t('ui.denseTip')) + '">' + esc(t('ui.dense')) + '</button></div>' +
      '<p class="note">' + esc(t('ui.note')) + '</p>' +
      group('ui.modes', MODES.map(function (m) { return ['mode:' + m, t('mode.' + m)]; })) +
      group('ui.layers', UI_LAYERS.filter(function (l) { return !NET_UI['layer:' + l] || canRefresh(); }).map(function (l) { return ['layer:' + l, t('layer.' + l)]; })) +
      group('ui.cards', UI_CARDS.filter(function (c) { return !NET_UI['card:' + c] || canRefresh(); }).map(function (c) { return ['card:' + c, t('card.' + c)]; }));
  }
  // ---------- optional EVE login (app/sso.js): reads from the game what is otherwise typed or picked by hand ----------
  // location only while the character is online and the page is visible; each answer is kept until ESI's Expires
  var ME_LOC_MS = 10000, ME_SLOW_MS = 300000, ME_NEAR_MS = 30 * 60000;
  var JUMP_GROUP = { 547: 'cap', 485: 'cap', 1538: 'cap', 5120: 'cmd', 4594: 'lancer', 659: 'super', 30: 'super', 898: 'blops', 902: 'jf', 883: 'jf' };
  var JDC_SKILL = 21611, SSO_FEATS = ['loc', 'ship', 'skill', 'fat', 'wp', 'km', 'ord', 'st', 'as', 'lp'];
  var SSO_APPS = 'https://developers.eveonline.com/authorized-apps';
  var KEY_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="5.5" cy="10.5" r="3"/><path d="M7.6 8.4 14 2M11.5 4.5l1.8 1.8M9.8 6.2l1.4 1.4"/></svg>';
  // login failures in words a player can act on; '' when the page simply stayed
  function storageNotice(A) {
    return (isDesktop ? deviceNote() : t(A.sessionOnly() ? 'sso.tab' : 'sso.migrate')) + ' ' + t('sso.store');
  }
  function ssoFail(e) {
    var m = String((e && e.message) || e || '');
    if (m === 'stay') return '';
    if (m === 'storage') return t('dc.storeFail');
    if (m === 'state') return t('sso.eState');
    if (m === 'timeout') return t('sso.eTime');
    if (m === 'access_denied') return t('sso.eDeny');
    if ((e && e.name === 'TypeError') || /failed to fetch|networkerror|load failed/i.test(m)) return t('sso.eNet');
    return t('sso.fail', m);
  }
  var me = { id: 0, name: '', online: null, sys: -1, sid: 0, ship: 0, jdc: null, fat: null, slowAt: 0 }, meFollow = true, meErr = '', meNearOn = false;
  var pilotPoller, nearRadar;
  function sso() { var A = window.WCSSO; return A && canRefresh() && A.available() ? A : null; }
  function meChar() { var A = sso(), c = A && A.current(); return c && !c.bad ? c : null; }
  function meSys() { var c = meChar(); return c && c.id === me.id && me.online && me.sys >= 0 ? me.sys : -1; }
  function meReset(id) {
    pilotPoller.reset();
    me = { id: id || 0, name: '', online: null, sys: -1, sid: 0, ship: 0, jdc: null, fat: null, slowAt: 0 };
    meErr = '';
    nearRadar.reset();
    km = { id: id || 0, list: null, busy: false, err: '', at: 0 };
    kmBodies = {};
  }
  function meChanged() {
    var c = meChar();
    var access = c && ['loc', 'ship', 'skill', 'fat'].map(function (k) { return +sso().enabled(k, c.id); }).join('');
    if (!c || c.id !== me.id || me.access !== access) { meReset(c ? c.id : 0); me.access = access; }
    else if (!sso().has(KM_SCOPE, c.id)) { km = { id: c.id, list: null, busy: false, err: '', at: 0 }; kmBodies = {}; }
    if (c) { me.name = c.name; me.useLocation = sso().enabled('loc', c.id); }
    if (pilots) pilots.reset();
    renderSso(); renderMeUi(); renderKm(); draw(); compactDraw();
    if (c) { mePoll(); kmLoad(); }
    if (feedReady && meNearOn) gcRun();
  }
  function mePoll() {
    var c = meChar();
    if (c && c.id === me.id) return pilotPoller.poll(sso(), me);
  }
  function initPilotWatch() {
    nearRadar = window.WCPilotWatch.createRadar(window.WCLiveIntel.distances, nearJumps, ME_NEAR_MS);
    pilotPoller = window.WCPilotWatch.createPoller({
      current: function (owner) { var c = meChar(); return owner === me && c && c.id === owner.id; },
      visible: function () { return !document.hidden || compactOn(); },
      slow: meSlow, repeat: mePoll, fastMs: ME_LOC_MS, slowMs: ME_SLOW_MS,
      update: function (online, loc, ship, err) {
        me.online = online;
        if (online === false || err) me.ship = 0;
        meSet(loc, ship, err);
      },
      failure: function (e) {
        me.online = null;
        meSet({}, {}, e);
      }
    });
  }
  // skills and fatigue change slowly: read with the first poll and every ME_SLOW_MS after
  function meSlow(A, base) {
    var id = me.id, owner = me;
    if (A.enabled('skill', id)) A.esi(base + 'skills/', { char: id }).then(function (r) {
      var sk = ((r.body && r.body.skills) || []).filter(function (s) { return s.skill_id === JDC_SKILL; })[0];
      var lv = sk ? sk.active_skill_level : 0;
      if (me !== owner || lv === me.jdc) return;
      me.jdc = lv;
      if (state.jdc !== lv) { state.jdc = lv; save('jdc', lv); $('jdc').value = String(lv); recompute(); renderInfo(); }
      renderMeUi();
    }, function () { /* the line stays empty */ });
    if (A.enabled('fat', id)) A.esi(base + 'fatigue/', { char: id }).then(function (r) {
      if (me !== owner) return;
      var end = Date.parse((r.body && r.body.jump_fatigue_expire_date) || '') || 0;
      me.fat = end;
      me.jumpAt = Date.parse((r.body && r.body.last_jump_date) || '') || 0;
      setFatigue(end > Date.now() ? end : 0);
    }, function () { /* manual entry stays */ });
  }
  function meSet(loc, sh, err) {
    var sid = +loc.solar_system_id || 0, i = byId[sid], moved = sid !== me.sid, first = !me.sid;
    me.fixAt = sid ? Date.now() : 0;
    me.sys = i != null ? i : -1; me.sid = sid; meErr = err ? ssoFail(err) : '';
    if (sh.ship_type_id && sh.ship_type_id !== me.ship) { me.ship = sh.ship_type_id; meShip(); }
    if (moved && sid) {
      if (meFollow && !(first && meLinked)) meGo();   // a page opened from a shared link keeps its view until the first jump
    }
    if (moved && meNearOn && feedReady) { gcRun(); meNearCheck(); }
    renderSso(); renderMeUi(); draw(); compactDraw();
  }
  // a jump-capable hull sets the jump route's ship class; picking another class by hand holds until the next change
  function meShip() {
    var owner = me, requested = me.ship;
    loadShips().then(function () {
      if (me !== owner || me.ship !== requested) return;
      var r = shipN && shipN[me.ship], D = window.WC_SHIPS, g = r && D ? D.g[r[1]][0] : 0, k = JUMP_GROUP[g];
      if (k && state.ship !== k) { state.ship = k; save('ship', k); $('ship').value = k; stDefault(); recompute(); renderInfo(); }
      renderSso(); renderMeUi();
    });
  }
  function meStatus() {
    if (!sso().enabled('loc', me.id)) return me.ship ? typeName(me.ship) : '';
    if (me.online == null) return t('sso.reading');
    if (!me.online) return t('sso.off');
    return [t('sso.on'), me.sys >= 0 ? nm(S[me.sys]) : t('sso.noSys'), me.ship ? typeName(me.ship) : ''].filter(Boolean).join(' · ');
  }
  // follow my location: the map (and the chain tab, when open) moves to the character's system on each jump
  function meGo() {
    if (me.sys >= 0) centerOn(me.sys, Math.max(view.k, 6));
    if (chainOn && me.sid && window.WCChain.focus) {
      var sid = me.sid, owner = me;
      window.WCChain.focus(sid);
      setTimeout(function () { if (meFollow && me === owner && me.sid === sid) window.WCChain.focus(sid); }, 11000);   // after the chain's own poll has added a new system
    }
  }
  // a phone has no hover, so a press says in words what the crosshair button now does
  var zmeTipT = 0;
  function zmeTip() {
    var b = $('zme'); if (!b) return;
    var tip = $('zmeTip');
    if (!tip) { tip = document.createElement('div'); tip.id = 'zmeTip'; tip.className = 'zme-tip'; tip.setAttribute('role', 'status'); b.parentNode.appendChild(tip); }
    tip.textContent = t(meFollow ? 'zme.on' : 'zme.off');
    tip.style.top = b.offsetTop + 'px';
    tip.hidden = false;
    clearTimeout(zmeTipT);
    zmeTipT = setTimeout(function () { tip.hidden = true; }, 3200);
  }
  function setFollow(on) {
    meFollow = !!on; save('meFollow', meFollow);
    if (meFollow) meGo();
    renderSso(); renderMeUi();
  }

  // home system per character (wcmap:homes {characterId: systemId}); it may be a wormhole system from the chain tab
  var homes = {}, homeEdit = 0, homeTail = null, meLinked = typeof location !== 'undefined' && String(location.hash || '').length > 2;
  function homesRead() {
    var hs = load('homes', {});
    homes = {};
    if (hs && typeof hs === 'object') Object.keys(hs).forEach(function (k) { if (+k > 0 && +hs[k] > 0) homes[+k] = +hs[k]; });
  }
  function homeOf(cid) { var h = +homes[cid]; return h > 0 ? h : 0; }
  function myHome() { var c = meChar(); return c ? homeOf(c.id) : 0; }
  function setHome(cid, sid) {
    if (!cid) return;
    if (sid) homes[cid] = sid; else delete homes[cid];
    save('homes', homes);
    renderSso(); renderMeUi(); draw();
  }
  function sysLabel(id) {
    var i = byId[id];
    if (i != null) return nm(S[i]);
    return chainOn ? window.WCChain.label(id) : String(id);
  }
  // a typed name: New Eden first, then wormhole systems the chain tab knows by name
  function homeFind(q) {
    q = String(q || '').trim();
    if (!q) return 0;
    var lq = q.toLowerCase();
    for (var i = 0; i < S.length; i++) if (S[i].search.indexOf(lq) >= 0) return S[i].id;
    return chainOn && window.WCChain.exact ? window.WCChain.exact(q) : 0;
  }
  function homeSuggest(q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return [];
    if (chainOn && window.WCChain.find) return window.WCChain.find(q).slice(0, 10);
    var out = [];
    for (var i = 0; i < S.length && out.length < 10; i++) if (S[i].search.some(function (x) { return x.indexOf(q) === 0; })) out.push(S[i].id);
    return out;
  }
  function homeMsg(html) { homeTail = { start: state.start, goal: state.goal, html: html }; renderHome(); openCard('measure'); }
  function whLine(list) {
    return list.map(function (pt) { return esc(sysLabel(pt[0])) + (pt[1] ? ' <b class="wh-sig">' + esc(pt[1]) + '</b>' : ''); }).join(' → ');
  }
  // Home: from where the character is to their home, through stargates and the chain tab's wormholes (WCRoute.homePlan)
  function goHome() {
    var c = meChar(), h = myHome();
    if (!c) return;
    if (!h) { homeMsg(esc(t('home.need'))); return; }
    if (!me.sid) { homeMsg(esc(t('home.noLoc'))); return; }
    var av = avoidAll();
    var p = window.WCRoute.homePlan({
      from: me.sid, home: h,
      kspace: function (id) { return byId[id] != null; },
      gate: function (a, b) { var r = findRoute(byId[a], byId[b], false, state.whRoute, av); return r ? r.jumps : null; },
      links: chainOn ? window.WCChain.links() : []
    });
    var head = '<b>' + esc(t('home.to', sysLabel(h))) + '</b>';
    if (p.kind === 'here') { homeMsg(esc(t('home.here'))); return; }
    if (p.kind === 'none') { homeMsg(head + '<br>' + esc(t(byId[h] == null ? 'home.noWay' : 'home.noLoc'))); return; }
    if (p.kind === 'chain') { homeMsg(head + '<br>' + esc(t('home.chain', p.wh.length - 1)) + ' ' + whLine(p.wh)); return; }
    var a = p.kind === 'gate' || p.kind === 'in' ? byId[me.sid] : byId[p.exit];
    var b = p.kind === 'gate' || p.kind === 'out' ? byId[h] : p.kind === 'in' ? byId[p.exit] : byId[p.entry];
    var lines = [head];
    if (p.kind === 'out' || p.kind === 'both') lines.push(esc(t('home.first', (p.out || p.wh).length - 1)) + ' ' + whLine(p.out || p.wh));
    if (p.kind === 'in' || p.kind === 'both') lines.push(esc(t('home.then', p.wh.length - 1)) + ' ' + whLine(p.wh));
    state.stops = []; stopNote = ''; save('stops', []);
    state.toThera = state.fromThera = false; state.hole = { start: 0, goal: 0 };
    setEnd('start', a);
    pickEnd('goal', b);
    homeMsg(lines.join('<br>'));
    setSheet(false);
  }
  function renderHome() {
    var el = $('homeNote');
    if (!el) return;
    if (homeTail && (homeTail.start !== state.start || homeTail.goal !== state.goal)) homeTail = null;
    el.hidden = !homeTail;
    el.innerHTML = homeTail ? homeTail.html : '';
  }

  // route start from the character's system; Send to game: every system of a gate route as an autopilot waypoint
  function meFrom() { var i = meSys(); if (i >= 0) pickEnd('start', i); }
  var wpBusy = false;
  function sendWaypoints(list, btn) {
    var A = sso();
    var pilot = meChar();
    if (!A || !pilot || wpBusy || !list.length) return;
    // A new consent must never send a route automatically, especially after switching characters.
    if (!A.enabled('wp', pilot.id)) {
      if (window.confirm(t('sso.wpAsk', pilot.name))) {
        A.login(A.featureScopes(['wp']), false, pilot.id).catch(function (e) { meErr = ssoFail(e); renderSso(); });
      }
      return;
    }
    wpBusy = true;
    var n = 0, label = btn ? btn.textContent : '';
    var step = function () {
      if (n >= list.length) return Promise.resolve();
      if (!meChar() || meChar().id !== pilot.id || !A.enabled('wp', pilot.id)) return Promise.reject(new Error('login'));
      if (btn) btn.textContent = t('wp.sending', n + 1, list.length);
      return A.esi('/ui/autopilot/waypoint/?add_to_beginning=false&clear_other_waypoints=' + (n === 0) + '&destination_id=' + S[list[n]].id, { method: 'POST', char: pilot.id })
        .then(function () { n++; return step(); });
    };
    step().then(function () {
      wpBusy = false;
      if (btn) { btn.textContent = t('wp.sent', list.length); setTimeout(function () { btn.textContent = label; }, 2500); }
    }, function (e) {
      wpBusy = false;
      if (btn) { btn.textContent = t('wp.fail', n, list.length); setTimeout(function () { btn.textContent = label; }, 4000); }
      meErr = ssoFail(e); renderSso();
    });
  }
  function routeWaypoints(key) {
    var r = state.routes[key];
    if (!r || r.whJumps) return [];
    return r.path.filter(function (i) { return i < S.length; }).slice(1);
  }
  function wpBtn(key) {
    var r = state.routes[key];
    if (!meChar() || !r) return '';
    return r.whJumps ? '<span class="note">' + esc(t('wp.noWh')) + '</span>' : '<button type="button" class="link wp-send" data-wp="' + key + '">' + esc(t('wp.send')) + '</button>';
  }

  // jump fatigue: typed as h:mm or read from the character; kept as the time it ends (wcmap:fatigueEnd)
  function setFatigue(end) {
    var was = fatigueEnd();
    save('fatigueEnd', end || 0); renderFatigue();
    if (was !== fatigueEnd() && state.cp && state.cp.path) renderMeasure(state.cp);   // the waits on the way start from it
  }
  function fatigueEnd() { var e = +load('fatigueEnd', 0) || 0; return e > Date.now() ? e : 0; }
  function hmLeft(ms) { var m = Math.ceil(ms / 60000); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); }
  function renderFatigue() {
    var out = $('fatigueOut'), inp = $('fatigueIn');
    if (!out) return;
    var end = fatigueEnd(), auto = meChar() && me.fat != null;
    if (document.activeElement !== inp) inp.value = end ? hmLeft(end - Date.now()) : '';
    out.textContent = end ? t('fat.out', when(new Date(end).toISOString()), hmLeft(end - Date.now())) + (auto ? ' · ' + t('fat.auto') : '') : auto ? t('fat.none') : '';
  }
  // the parts that work without login: fatigue typed by hand, alerts around the route start
  function initMeManual() {
    $('nearBox').hidden = !canRefresh();
    meNearOn = canRefresh() && load('nearAlert', false) === true;
    $('nearAlert').checked = meNearOn;
    renderNear();
    $('nearAlert').addEventListener('change', function () { setNear(this.checked); });
    $('nearRange').addEventListener('change', function () { nearRange = +this.value; save('nearRange', nearRange); meNearCheck(); });
    var inp = $('fatigueIn');
    inp.addEventListener('change', function () { readFatigue(inp.value); });
    $('meFromBtn').addEventListener('click', meFrom);
    $('homeBtn').addEventListener('click', goHome);
    $('zme').addEventListener('click', function () { setFollow(!meFollow); zmeTip(); });
    renderFatigue();
    setInterval(function () { if (!document.hidden) renderFatigue(); }, 30000);
  }
  function readFatigue(v) {
    var m = String(v || '').trim().match(/^(\d{1,2})(?::(\d{1,2}))?$/);
    if (!m) { if (!String(v || '').trim()) setFatigue(0); return; }
    var mins = m[2] != null ? +m[1] * 60 + +m[2] : +m[1] * 60;
    setFatigue(mins ? Date.now() + mins * 60000 : 0);
  }

  // what the login filled in, under the controls it set
  function renderMeUi() {
    renderNear();
    var c = meChar(), j = $('meJump'), fb = $('meFromBtn'), cw = $('ctxWp'), hb = $('homeBtn'), zm = $('zme');
    if (fb) fb.hidden = meSys() < 0;
    if (cw) cw.hidden = !c;
    if (hb) { hb.hidden = !c; hb.title = myHome() ? t('home.to', sysLabel(myHome())) : t('home.need'); }
    if (zm) { zm.hidden = !c || !sso().enabled('loc', c.id); zm.setAttribute('aria-pressed', String(!!(c && meFollow))); zm.title = t('sso.follow') + '\n' + t(c && meFollow ? 'zme.on' : 'zme.off'); zm.setAttribute('aria-label', t('sso.follow')); }
    if (j) {
      var parts = [];
      if (c && me.ship) parts.push(t('me.ship', typeName(me.ship)));
      if (c && me.jdc != null) parts.push(t('me.jdc', me.jdc));
      j.hidden = !parts.length; j.textContent = parts.join(' · ');
    }
    renderFatigue();
  }

  // alerts within nearJumps() of the route start, or of the character's system when logged in: gate camps,
  // gang heads of the last 20 minutes and tracked names; each one once per ME_NEAR_MS
  function showTiers() { setView('util'); window.WCUtil.tiers(); }
  function nearCenter() {
    // A wormhole or an unavailable character location is not a gate route start.
    if (me.useLocation) return meSys();
    return state.fromThera ? -1 : state.start;
  }
  function renderNear() {
    var el = $('nearStatus');
    el.hidden = $('nearRangeBox').hidden = !meNearOn;
    renderPerks();
    if (!meNearOn) { el.textContent = ''; return; }
    var from = nearCenter();
    el.textContent = from < 0 ? t(me.useLocation ? 'near.noPilot' : 'near.noStart') :
      me.useLocation ? t('near.pilot', nm(S[from]), hhmmLocal(me.fixAt)) : t('near.start', nm(S[from]));
  }
  function nearWatch() { return meNearOn && canRefresh() && nearCenter() >= 0; }
  function meNearCheck() {
    if (!nearWatch()) return;
    nearRadar.scan({ now: Date.now(), from: nearCenter(), adj, byId, systems: S,
      campOf, gangs: liveOn() ? war.gangs : [], follows, followTrail }).forEach(function (hit) {
      var x = hit.item, label = hit.kind === 'camp' ? t('gc.camp') :
        hit.kind === 'gang' ? gangLabel(x.pilots) : x.name || nameFor(x.id);
      notify({ key: 'near:' + hit.key, i: hit.i, title: nm(S[hit.i]) + ' · ' + label, body: t('near.d', hit.distance) });
    });
  }
  function setNear(on) {
    meNearOn = !!on;
    save('nearAlert', meNearOn);
    renderNear();
    if (meNearOn) askNotify();
    gcRun();
    meNearCheck();
  }

  // ---- every signed-in character (app/pilots.js), and the small route window (app/compact.js) ----
  var pilots = null, compact = null, compactKey = 'short', compactAt = { key: '', k: 0 };
  function compactOn() { return !!compact && compact.open(); }
  function compactDraw() { if (compactOn()) compact.draw(); }
  // the other characters are read only while something shows them
  function pilotsSync() {
    var A = sso(), pop = $('ssoPop');
    if (!A || !window.WCPilots) return;
    if (!pilots) pilots = window.WCPilots.create({ sso: sso, changed: function () { renderSso(); compactDraw(); } });
    if (compactOn() || (!document.hidden && pop && !pop.hidden)) { loadShips(); pilots.start(); } else pilots.stop();
  }
  // a row of the overview; the map's own character is read more often (mePoll), so its newer answer is used
  function pilotRows() {
    var c = meChar();
    return pilots ? pilots.list().map(function (p) {
      if (c && p.id === c.id && me.id === c.id && me.online != null) {
        p.state = me.online ? 'on' : 'off'; p.old = false;
        if (me.sid) { p.sys = me.sid; p.at = me.fixAt; }
        if (me.ship) p.ship = me.ship;
      }
      p.i = byId[p.sys];
      return p;
    }) : [];
  }
  function pilotDanger(p) {   // only what was seen: a system without a sign is never called safe here
    if (p.state !== 'on' || p.i == null) return '';
    var c = campOf(p.i), g = gankOf(p.i);
    return c && (c.status === 'camp' || c.sb) ? t('gc.camp') : g && g.status === 'gank' ? t('gk.tag') : '';
  }
  function pilotText(p) {   // [state, ship, fatigue, why the row is incomplete]
    var words = [];
    if (p.state === 'bad') return [t('sso.bad')];
    if (p.state === 'none') return sso().EXTRA.some(function (s) { return sso().has(s, p.id); }) ? [] : [t('pl.none')];   // allowed something this row does not show (skills, assets, LP)
    if (p.state === 'reading') return [t('sso.reading')];
    if (p.state !== 'error' && p.state !== 'part') words.push(t('sso.' + p.state));
    if (p.ship) words.push(typeName(p.ship));
    if (p.fat) words.push(t('pl.fat', hmLeft(p.fat - Date.now())));
    if (p.err === 'auth') words.push(t('pl.auth'));
    else if (p.err) words.push(t('pl.err', hhmmLocal(p.retry)));
    return words;
  }
  function pilotHtml(id) {
    var p = pilotRows().filter(function (x) { return x.id === id; })[0];
    if (!p) return esc(meChar() && meChar().id === id ? meStatus() : '');
    var hot = pilotDanger(p), where = !p.sys ? '' : p.i == null ? esc(t('sso.noSys')) :
      '<button type="button" class="link" data-pilot-go="' + p.i + '">' + esc(nm(S[p.i])) + '</button> ' + secBadge(S[p.i].ds);
    if (where && p.old) where += ' ' + esc(t('pl.old', hhmmLocal(p.at)));
    return [hot ? '<span class="pl-hot">' + esc(hot) + '</span>' : '', where].concat(pilotText(p).map(esc)).filter(Boolean).join(' · ');
  }
  function feedClear() {
    var f = feedState();
    return !!f.on && !f.err && !f.stale && !f.syncing && !!f.checkedAt && (f.cover || 0) >= 30;
  }
  function compactModel() {
    var r = state.routes[compactKey] || state.routes.short || state.routes.safe, f = feedState(), here = meSys();
    if (!r) return { state: 'none' };
    if (compactAt.key !== r.key) compactAt = { key: r.key, k: 0 };
    var m = window.WCCompact.model({ path: r.path, at: r.at, here: here, last: compactAt.k,
      info: function (i) { var s = S[i]; return s ? { name: nm(s), sec: s.ds, camp: campOf(i), gank: gankOf(i), lost: s.h ? (s.h[0] || 0) + (s.h[1] || 0) : null } : null; },
      feed: { ready: feedClear(), text: feedErr(f, hhmmLocal) || (feedClear() ? '' : t('gc.reading', f.cover || 0)) } });
    if (m.k >= 0) compactAt.k = m.k;
    return m;
  }
  function compactTags(x) {
    return x.kinds.map(function (k) { return t({ camp: 'gc.camp', gate: 'trip.gateKill', sb: 'gc.sb', bubble: 'gc.bubble', gank: 'gk.tag' }[k]); }).join(', ');
  }
  function compactHtml() {
    var m = compactModel(), f = feedState(), h = '', A = sso();
    var sys = function (x) { return '<button type="button" class="link" data-cw="go" data-v="' + x.i + '">' + esc(x.name) + '</button>'; };
    if (m.state === 'none') h += '<p class="cw-say">' + esc(bothEnds() ? t('noRoute') : t('cw.none')) + '</p>';
    else {
      h += '<h1 class="cw-h">' + esc(endName('start') + ' → ' + endName('goal')) + '</h1><div class="cw-r">' + ['short', 'safe'].map(function (k) {
        var r = state.routes[k];
        return r ? '<button type="button" data-cw="key" data-v="' + k + '" aria-pressed="' + (compactKey === k) + '">' + esc(t('route.' + k)) + ' ' + r.jumps + '</button>' : '';
      }).join('') + '</div>';
      if (m.state !== 'off') h += '<p class="cw-left"><b>' + esc(m.state === 'there' ? t('cw.there') : t('cw.left', m.left)) + '</b>' +
        (m.state === 'on' ? ' <span class="note">' + esc(nm(S[me.sys]) + ' · ' + hhmmLocal(me.fixAt)) + '</span>' : '') + '</p>';
      if (m.state === 'off') h += '<p class="cw-say">' + esc(t('cw.off', nm(S[me.sys]))) + ' <button type="button" data-cw="from">' + esc(t('cw.from')) + '</button></p>';
      var d = m.danger || m.watch;
      h += '<p class="cw-s ' + (m.danger ? 'bad' : m.watch ? 'watch' : m.calm ? 'ok' : '') + '" role="status">' + (d ? sys(d) + ' · ' + esc(compactTags(d) + ' · ' + (d.d ? t('cw.ahead', d.d) : t('cw.now'))) :
        esc(m.calm ? t('gk.clearAll', hhmmLocal(f.checkedAt)) : t('trip.state.unknown'))) + '</p>';
      if (m.feedText) h += '<p class="note">' + esc(m.feedText) + '</p>';
      h += '<ol class="cw-l">' + m.next.map(function (x, n) {
        return '<li class="' + (x.hot ? 'hot' : '') + (n === 0 && m.state === 'on' ? ' here' : '') + '"><span class="cw-d">' + x.d + '</span> ' + secBadge(x.sec) + ' ' + sys(x) +
          (x.kinds.length ? ' <span class="cw-k">' + esc(compactTags(x)) + '</span>' : '') + (x.lost ? ' <span class="note">' + esc(t('cw.lost', x.lost)) + '</span>' : '') + '</li>';
      }).join('') + '</ol>' + (m.more ? '<p class="note">' + esc(t('gc.more', m.more)) + '</p>' : '');
    }
    var list = pilotRows();
    if (list.length) h += '<h2 class="cw-h2">' + esc(t('sso.chars')) + '</h2><ul class="cw-p">' + list.map(function (p) {
      var hot = pilotDanger(p);
      return '<li class="' + (hot ? 'hot' : '') + '"><b>' + esc(p.name) + '</b> ' + (p.i != null ? '<button type="button" class="link" data-cw="go" data-v="' + p.i + '">' + esc(nm(S[p.i])) + '</button> ' + secBadge(S[p.i].ds) : p.sys ? esc(t('sso.noSys')) : '') +
        (hot ? ' <span class="cw-k">' + esc(hot) + '</span>' : '') + ' <span class="note">' + esc((p.old && p.at ? [t('pl.old', hhmmLocal(p.at))] : []).concat(pilotText(p)).join(' · ')) + '</span></li>';
    }).join('') + '</ul>';
    if (m.state === 'plan') h += '<p class="note">' + esc(t(A && A.current() ? 'cw.noLoc' : 'cw.login')) + '</p>';
    return h;
  }
  function initCompact() {
    var b = $('routeWin');
    if (!window.WCCompact || !b) return;
    compactKey = load('compactKey', 'short') === 'safe' ? 'safe' : 'short';
    compact = window.WCCompact.create({
      load: load, save: save, html: compactHtml,
      title: function () { return (endName('goal') ? endName('goal') + ' · ' : '') + "Cat's Eye"; },
      // a failed read waits for its own timer; the others are answered from the ESI cache until they expire
      beat: function () { if (!meErr) mePoll(); if (pilots) pilots.tick(); },
      changed: function (on) { b.setAttribute('aria-pressed', String(on)); pilotsSync(); gcRun(); mePoll(); },
      act: function (what, v) {
        if (what === 'key') { compactKey = v === 'safe' ? 'safe' : 'short'; save('compactKey', compactKey); compactDraw(); }
        if (what === 'from') meFrom();
        if (what === 'go' && S[+v]) { setView('map'); centerOn(+v, 6); select(+v); }
      }
    });
    // a phone shows one page at a time: a second window would only cover the map
    b.hidden = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
    b.addEventListener('click', function () {
      if (compactOn()) { compact.close(); return; }
      compact.show().then(function (ok) { if (!ok) window.alert(t('cw.blocked')); });
    });
  }

  // ---- header button and window ----
  // Ruby and Obsidian: a ring round the portrait, and in the window the tier with its last day (owner, 2026-12-23). The first
  // question waits until the page stands (tierOn); the ring turns once in the bar and only goes on turning in the open window
  var tierOn = false, faceHtml = '';
  function tierTill(m) { return m.until ? t('sso.till', new Date(m.until + 'T00:00:00Z').toLocaleDateString(locale(), { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })) : t('sso.noEnd'); }
  function pilotFace(id, size, m) {
    var img = '<img src="https://images.evetech.net/characters/' + (+id) + '/portrait?size=64" width="' + size + '" height="' + size + '" alt="">';
    // the window is drawn anew at every poll: the ring goes on where the clock says (7 s a turn)
    return m ? '<span class="tier-ring tier-' + m.tier.toLowerCase() + '"' + (size > 20 ? ' style="--at:-' + Date.now() % 7000 + 'ms"' : '') + '>' + img + '</span>' : img;
  }
  function closeSso() { var p = $('ssoPop'); if (p) { p.hidden = true; $('ssoBtn').setAttribute('aria-expanded', 'false'); pilotsSync(); } }
  function renderSso() {
    var A = sso(), pop = $('ssoPop'), btn = $('ssoBtn');
    if (!A || !pop) return;
    var c = A.current(), list = A.chars(), tier = pop.hidden ? {} : A.tiers(), mine = c && tierOn && (tier[c.id] || A.member());
    $('ssoT').textContent = c ? c.name : t('sso.btn');
    var face = c ? pilotFace(c.id, 20, mine) : KEY_ICON;
    if (face !== faceHtml) { faceHtml = face; $('ssoFace').innerHTML = face; }   // not at every poll: the picture would be set anew
    btn.classList.toggle('bad', !!(c && c.bad));
    btn.title = c ? t('sso.btnIn', c.name) + (mine ? ' · ' + mine.tier + ' · ' + tierTill(mine) : '') : t('sso.btn');   // logged in: no "(optional)" any more (UI review 3.14.0)
    if (pop.hidden) return;
    var fo = document.activeElement;
    if (homeEdit && fo && fo.closest && fo.closest('.sso-hform')) return;   // the location poll must not wipe a name being typed
    var checked = Array.from(pop.querySelectorAll('[data-permission]:checked:not(:disabled)')).map(function (x) { return x.dataset.permission; });
    if (pop.dataset.pilot !== String(c ? c.id : 0)) checked = [];
    pop.dataset.pilot = String(c ? c.id : 0);
    var choices = '<div class="sso-list">' + ['loc','ship','skill','fat','wp'].map(function (key) {
      var active = c && A.enabled(key, c.id);
      return '<label class="check"><input type="checkbox" data-permission="' + key + '"' +
        (active ? ' checked disabled' : checked.indexOf(key) >= 0 ? ' checked' : '') + '><span>' + esc(t('sso.f.' + key)) + '</span></label>';
    }).join('') + '</div>';
    var feats = '<ul class="sso-list">' + SSO_FEATS.map(function (k) {
      return '<li><b>' + esc(t('sso.f.' + k)) + '</b><span>' + esc(t('sso.m.' + k)) + '</span></li>';
    }).join('') + '</ul>';
    var h = c ? '<h3>' + esc(t('sso.chars')) + '</h3>' : '<h3>' + esc(t('sso.btn')) + '</h3><p class="sso-opt">' + esc(t('sso.opt')) + '</p>';
    if (!c) {
      h += '<p class="note">' + esc(t('sso.what')) + '</p>' + choices + '<details class="tip"><summary>' + esc(t('sso.scopes')) + '</summary>' + feats + '</details>' + '<p class="note">' + esc(storageNotice(A)) + '</p>' +
        '<div class="sso-acts"><button type="button" class="sso-go" data-sso="login">' + esc(t('sso.go')) + '</button>' +
        '<button type="button" data-sso="skip">' + esc(t('sso.skip')) + '</button>' + adminBtn() + '</div>';
    } else {
      h += '<ul class="sso-chars">' + list.map(function (x) {
        var cur = x.id === c.id, m = tier[x.id];
        return '<li' + (cur ? ' class="cur"' : '') + '>' + pilotFace(x.id, 32, m) +
          '<span class="sso-name"><b>' + esc(x.name) + (m ? ' <span class="tier-tag tier-' + m.tier.toLowerCase() + '">' + m.tier + '</span>' : '') + '</b>' + (m ? '<span class="sso-tier">' + esc(tierTill(m)) + '</span>' : '') + '<span class="note">' + pilotHtml(x.id) + '</span>' + homeRow(x.id) + '</span>' +
          (cur || x.bad ? '' : '<button type="button" class="link" data-sso-use="' + (+x.id) + '">' + esc(t('sso.use')) + '</button>') +
          '<button type="button" class="link" data-sso-out="' + (+x.id) + '">' + esc(t('sso.out')) + '</button></li>';
      }).join('') + '</ul>' +
        (utilOn && canRefresh() ? '<button type="button" class="mbr" data-sso="tiers">' + esc(t('sso.mbr')) + '</button>' : '') + syncBtn() +
        choices + '<div class="sso-acts"><button type="button" data-sso="grant"' + (c.bad || checked.length ? '' : ' disabled') + '>' + esc(t('sso.grant', c.name)) + '</button></div>' +
        '<label class="check"' + (A.enabled('loc', c.id) ? '' : ' hidden') + '><input type="checkbox" id="meFollow"' + (meFollow ? ' checked' : '') + '> <span>' + esc(t('sso.follow')) + '</span></label>' +
        '<div class="sso-acts"><button type="button" data-sso="login">' + esc(c.bad ? t('sso.again') : t('sso.add')) + '</button>' +
        adminBtn() + '</div>' +
        '<button type="button" class="link" data-sso="outAll">' + esc(t('sso.outAll')) + '</button>' +
        '<details class="tip"><summary>' + esc(t('sso.scopes')) + '</summary>' + feats + '<p class="note">' + esc(storageNotice(A)) + '</p></details>' +
        '<p class="note"><a href="' + SSO_APPS + '" target="_blank" rel="noopener">' + esc(t('sso.revoke')) + '</a></p>';
    }
    if (!c && load('sync', null)) h += syncBtn();
    if (!c && A.pass.current()) h += '<button type="button" class="link" data-sso="outAll">' + esc(t('sso.outAll')) + '</button>';
    if (meErr) h += '<p class="note sso-err">' + esc(meErr) + '</p>';
    pop.innerHTML = h;
  }
  // the home line under each character in the login window, or the box to type a new one
  function homeRow(cid) {
    var h = homeOf(cid);
    if (homeEdit === cid) {
      return '<form class="sso-hform" data-hform="' + (+cid) + '"><input id="ssoHomeIn" list="ssoHomeList" autocomplete="off" spellcheck="false" value="' + esc(h ? sysLabel(h) : '') +
        '" placeholder="' + esc(t('home.ph')) + '" aria-label="' + esc(t('home.label')) + '"><datalist id="ssoHomeList"></datalist>' +
        '<button type="submit">' + esc(t('home.save')) + '</button>' +
        (h ? '<button type="button" class="link" data-sso-hclear="' + (+cid) + '">' + esc(t('home.clear')) + '</button>' : '') +
        '<span class="note sso-hmsg" id="ssoHomeMsg"></span></form>';
    }
    return '<span class="note sso-home">' + esc(t('home.label')) + ': ' + esc(h ? sysLabel(h) : t('home.none')) +
      ' <button type="button" class="link" data-sso-home="' + (+cid) + '">' + esc(t('home.change')) + '</button></span>';
  }
  function initSso() {
    var A = window.WCSSO, box = $('ssoBox');
    if (!A || !canRefresh() || !A.available()) { if (box) box.hidden = true; return; }
    box.hidden = false;
    meFollow = load('meFollow', true) !== false;
    homesRead();
    var btn = $('ssoBtn'), pop = $('ssoPop');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden));
      pilotsSync(); renderSso();
    });
    pop.addEventListener('click', function (e) {
      e.stopPropagation();
      var at = e.target.closest('[data-pilot-go]');
      if (at) { closeSso(); setView('map'); centerOn(+at.dataset.pilotGo, 6); select(+at.dataset.pilotGo); return; }
      var hb = e.target.closest('[data-sso-home]');
      if (hb) { homeEdit = +hb.getAttribute('data-sso-home'); renderSso(); var hi = $('ssoHomeIn'); if (hi) { hi.focus(); hi.select(); } return; }
      var hx = e.target.closest('[data-sso-hclear]');
      if (hx) { homeEdit = 0; setHome(+hx.getAttribute('data-sso-hclear'), 0); return; }
      var a = e.target.closest('[data-sso], [data-sso-use], [data-sso-out]');
      if (!a) return;
      if (a.hasAttribute('data-sso-use')) { A.use(+a.getAttribute('data-sso-use')); return; }
      if (a.hasAttribute('data-sso-out')) { A.logout(+a.getAttribute('data-sso-out')); return; }
      if (a.getAttribute('data-sso') === 'outAll') {
        if (window.confirm(t('sso.confirmOut'))) A.logoutAll();
        return;
      }
      if (a.getAttribute('data-sso') === 'skip') { closeSso(); return; }
      if (a.getAttribute('data-sso') === 'tiers') { closeSso(); showTiers(); return; }
      if (a.getAttribute('data-sso') === 'sync') { closeSso(); syncOpen(); return; }
      if (a.getAttribute('data-sso') === 'admin') { closeSso(); window.WCAdmin.open(); return; }
      meErr = '';
      var current = A.current();
      var grant = a.getAttribute('data-sso') === 'grant';
      var want = current && (current.bad || grant) ? current.id : 0;
      var selected = !current || want ? Array.from(pop.querySelectorAll('[data-permission]:checked:not(:disabled)')).map(function (x) { return x.dataset.permission; }) : [];
      if (grant && (!current || (!selected.length && !current.bad))) return;
      A.login(A.featureScopes(selected), false, want).then(function () { renderSso(); }, function (err) { meErr = ssoFail(err); renderSso(); });
    });
    pop.addEventListener('change', function (e) {
      if (e.target.id === 'meFollow') setFollow(e.target.checked);
      if (e.target.hasAttribute('data-permission')) {
        var b = pop.querySelector('[data-sso="grant"]'), c = A.current();
        if (b) b.disabled = !c || (!c.bad && !pop.querySelector('[data-permission]:checked:not(:disabled)'));
      }
    });
    pop.addEventListener('input', function (e) {
      if (e.target.id !== 'ssoHomeIn') return;
      $('ssoHomeList').innerHTML = homeSuggest(e.target.value).map(function (id) { return '<option value="' + esc(sysLabel(id)) + '"></option>'; }).join('');
    });
    pop.addEventListener('submit', function (e) {
      var f = e.target.closest('[data-hform]');
      if (!f) return;
      e.preventDefault();
      var q = $('ssoHomeIn').value, id = homeFind(q);
      if (!String(q).trim()) { homeEdit = 0; renderSso(); return; }
      if (!id) { $('ssoHomeMsg').textContent = t('home.notFound', String(q).trim()); return; }
      homeEdit = 0;
      setHome(+f.getAttribute('data-hform'), id);
    });
    document.addEventListener('click', function (e) { if (!pop.hidden && !e.target.closest('.sso-box')) closeSso(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { closeSso(); btn.focus(); } });
    document.addEventListener('visibilitychange', function () { pilotsSync(); if (!document.hidden) mePoll(); });
    A.on(meChanged);
    A.onMember(renderSso); A.onMember(renderNear); A.onMember(promoTier);
    A.onOut(function () { if (load('sync', null)) syncLoad().then(function () { return window.WCSync.off(); }, function () { /* offline: still on */ }); });
    initSync();
    setTimeout(function () { tierOn = true; renderSso(); promoTier(); }, 3000);
    setInterval(promoTier, 3600e3);   // a page left open keeps the pass fresh
    var back = A.resume();   // takes ?code&state out of the address; a reload should still find the window of one tool
    if (soloTool && !/[?&]tool=/.test(location.search)) { try { history.replaceState(history.state, '', location.pathname + '?tool=' + soloTool + location.hash); } catch (e) { /* file */ } }
    back.then(function (c) { if (c && c.who) syncOpen(c); if (c && (c.key != null || c.mine != null)) { if (c.mine != null) adminMine = c; else adminKey = c; adminLoad().then(function () { window.WCAdmin.open(); }, function () { /* offline */ }); } if (c && !c.pass && !(window.WCUtil && window.WCUtil.asked())) { pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); pilotsSync(); renderSso(); } },
      function (err) { meErr = ssoFail(err); pop.hidden = false; renderSso(); });
    meChanged();
  }

  // ---------- the same settings on every device (app/sync.js, app/syncwin.js) ----------
  // Asked for by nobody who has not switched it on: the first file comes when it is on here, the second with its window
  var syncP = null, syncWinP = null;
  function syncEnv() {
    return { load: function (k) { return load(k, null); }, save: save, drop: function (k) { try { localStorage.removeItem('wcmap:' + k); } catch (e) { /* storage off */ } },
      // the bookmarks a new map shows are kept nowhere until one is changed: the first device brings them along all the same
      first: function (k) { var v = load(k, null); return k === 'bm' && !v ? { items: bmDefaults(), avoid: [], area: [] } : v; },
      applied: syncApplied, sso: sso, lang: function () { return lang; }, locale: locale, esc: esc, tiers: showTiers, names: function (ids) { return esiPost('/universe/names', ids); } };
  }
  function syncLoad() {
    if (!syncP) syncP = (window.WCSync ? Promise.resolve() : loadScript('app/sync.js')).then(function () { window.WCSync.on(function () { renderSso(); }); window.WCSync.init(syncEnv()); syncSaved = window.WCSync.touched; });
    syncP.catch(function () { syncP = null; });
    return syncP;
  }
  function syncOpen(c) {
    return syncLoad().then(function () {
      if (!syncWinP) syncWinP = (window.WCSyncWin ? Promise.resolve() : loadScript('app/syncwin.js')).then(function () { window.WCSyncWin.init(syncEnv(), window.WCSync); });
      syncWinP.catch(function () { syncWinP = null; });
      return syncWinP;
    }).then(function () { if (c) window.WCSyncWin.back(c); else window.WCSyncWin.open(); }, function (e) { meErr = t('mkt.fail', e && e.message || e); $('ssoPop').hidden = false; renderSso(); });
  }
  function syncBtn() {
    var c = load('sync', null);
    return '<button type="button" class="sso-sync" data-sso="sync">' + esc(t('sso.sync')) + (c ? '<span class="' + (c.err && c.err !== 'net' ? 'bad' : 'ok') + '">' + esc(t(c.err && c.err !== 'net' ? 'sso.syncHold' : 'sso.syncOn')) + '</span>' : '') + '</button>';
  }
  function initSync() { if (load('sync', null)) setTimeout(function () { syncLoad().catch(function () { /* the next start tries again */ }); }, 4000); }
  // these keys were written by the sync or by another tab: what is held in memory is read again, or the next save would put the old state back
  function syncApplied(keys) {
    var any = function () { return Array.prototype.some.call(arguments, function (k) { return keys[k]; }); };
    if (keys.bm) {
      if (load('bm', null)) bmRestored();
      else { bm.items = bmDefaults(); bmAvoid({}); areaRebuild(); renderBm(); renderInfo(); renderLegend(); recompute(); draw(); }
    }
    if (keys.homes) { homesRead(); renderMeUi(); }
    if (keys.routes) renderSaved();
    if (any('ship', 'jdc', 'dock', 'dockCoal')) {
      var m = mapSettings.restore(load, SHIPS).map;
      state.ship = m.ship; state.jdc = m.jdc; state.dock = m.dock; state.dockCoal = m.dockCoal;
      $('ship').value = state.ship; $('jdc').value = String(state.jdc); stDefault(); fillDockCoal(); state.altOpen = -1; recompute(); renderInfo();
    }
    if (canRefresh() && any('follows', 'foAlert', 'foRange', 'fightAlert', 'fightMin', 'nearAlert', 'nearRange', 'bmAlert')) {
      followRead(); followSave(true);
      $('foAlert').checked = followAlert; alertOn = load('bmAlert', false) === true; $('bmAlert').checked = alertOn;
      meNearOn = load('nearAlert', false) === true; $('nearAlert').checked = meNearOn;
      needNames(follows.filter(function (f) { return !f.name; }).map(function (f) { return f.id; }));
      renderNear(); renderLive(); renderFollow(); renderBm(); draw();
    }
    if (window.WCMktView && any('mktFees', 'mktHaul', 'mktWatch', 'mktMine', 'mineAlert')) window.WCMktView.reload();
    if (window.WCPI && any('pi', 'mktFees')) window.WCPI.reload();   // PI takes its fees from the market tab
    if (window.WCAppraisal && keys.apCfg) window.WCAppraisal.reload();
    if (window.WCRefine && keys.refine) window.WCRefine.reload();
    if (window.WCLpStore && any('lpCfg', 'mktFees')) window.WCLpStore.reload();
    if (keys.srvAlert && serverUp) { serverUp.look(); renderLookPop(); }
    if (keys.homes) renderSso();
  }

  // ---------- owner window (app/admin.js): opened with #admin; the login window shows it while unlocked ----------
  // app/admin.js is loaded only when the owner opens the window: nobody else needs its 30 KB
  var adminOn = false, adminP = null, adminKey = null, adminMine = null;   // adminKey: the wallet login just made for the automatic registration; adminMine: the one for the list of reports
  function initAdmin() {
    if (onClaude || !window.fetch || !window.WCLive || !(window.crypto && window.crypto.subtle)) return;
    adminOn = true;
    // a plain token older versions kept on this device (app/admin.js drops it too when the window opens)
    if (load('admin', null) !== null) save('admin', null);
  }
  function adminLoad() {
    if (!adminP) adminP = (window.WCAdmin ? Promise.resolve() : loadScript('app/admin.js')).then(function () {
      window.WCAdmin.init({
        esc: esc, lang: function () { return lang; }, load: load, save: save, repo: window.WCLive.NOTICE,
        // who a name or a ticker may mean, with the names as the game writes them
        find: function (q) {
          return (window.WCOpIntel ? Promise.resolve() : loadScript('app/opintel.js')).then(function () { return window.WCOpIntel.resolve(opiCtx(), q); }).then(function (l) {
            return !l.length ? l : esiPost('/universe/names', l.map(function (x) { return x.id; })).then(function (r) {
              var o = {}; r.forEach(function (x) { o[x.id] = x.name; });
              return l.map(function (x) { return { kind: x.kind, id: x.id, name: o[x.id] || x.name }; });
            });
          });
        },
        // ISK sent to the owner's character, with who sent it and the corporation and alliance they are in now
        plan: window.WCSSO && window.WCSSO.PLAN,
        giftLogin: function () { return window.WCAssets.grant(); },
        walletKey: function () { return window.WCSSO.key().then(function (c) { adminKey = c; return c; }); },   // the web page leaves for the login and comes back with it
        // what players reported (app/admin-reports.js): a login of its own, kept in this page's memory for its 20 minutes
        loadScript: loadScript, reports: { login: function () { return window.WCSSO.mine().then(function (c) { adminMine = c; return c; }); }, who: function () { return adminMine; }, ctx: opiCtx },
        key: function (done) { var k = adminKey; if (done) adminKey = null; return k; },
        look: window.WCAdmin.finder(function (u) { return /zkillboard/.test(u) ? zkApi(u) : window.WCNet.publicJson(u); }, function (u, b) { return esiPost(u.replace(/^https:\/\/[^/]+|\?.*$/g, ''), b); }),
        gifts: function () {
          return window.WCAssets.gifts(window.WCSSO.PLAN.to.id).then(function (g) {
            var ids = g.list.map(function (x) { return x.from; }).filter(function (x, i, l) { return l.indexOf(x) === i; }), o = {}, side = {};
            if (!ids.length) return g;
            var put = function (r) { r.forEach(function (x) { o[x.id] = x; }); };
            return esiPost('/universe/names', ids).then(function (r) {
              put(r);
              var pilots = r.filter(function (x) { return x.category === 'character'; }).map(function (x) { return x.id; });
              return pilots.length ? esiPost('/characters/affiliation', pilots) : [];
            }).then(function (r) {
              var more = [];
              r.forEach(function (x) { side[x.character_id] = x; [x.corporation_id, x.alliance_id].forEach(function (y) { if (y && !o[y] && more.indexOf(y) < 0) more.push(y); }); });
              return more.length ? esiPost('/universe/names', more).then(put) : null;
            }).then(function () {
              var as = function (kind, id) { return id && o[id] ? { kind: kind, id: id, name: o[id].name } : null; };
              g.list.forEach(function (x) {
                var a = side[x.from] || {}, corp = o[x.from] && o[x.from].category === 'corporation';
                x.who = { character: corp ? null : as('character', x.from), corporation: as('corporation', corp ? x.from : a.corporation_id), alliance: as('alliance', a.alliance_id) };
              });
              return g;
            });
          });
        },
        draw: window.WCDraw, release: function () { return window.WCPromo && window.WCPromo.current ? window.WCPromo.current() : null; }, online: function () { return onlineN == null ? null : (onlineEst ? '≈' : '') + onlineN; }
      });
    }, function (e) { adminP = null; throw e; });
    return adminP;
  }
  function adminBtn() { return adminOn && window.WCAdmin && window.WCAdmin.ready() ? '<button type="button" data-sso="admin">' + esc(t('admin.open')) + '</button>' : ''; }
  function adminHash() {
    if (location.hash !== '#admin') return false;
    if (adminOn) adminLoad().then(function () { window.WCAdmin.open(); }, function () { /* offline: #admin again later */ });
    return true;
  }

  // ---------- hidden banners, for members (Ruby and up) ----------
  // The page starts before anybody is logged in, so it goes by promoPass, the last day the last answer on the tier holds: a
  // week without a new one (no network, EVE's login down) and never past the end of the membership. The choice (promoOff)
  // stays when a membership ends, and counts again with the next one. Any character logged in here will do
  var promoOff = load('promoOff', false) === true;
  function dayIn(n) { return new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); }   // EVE's day, like the dates of the list
  function promoMay() { var d = load('promoPass', ''); return typeof d === 'string' && d >= dayIn(0) && d <= dayIn(8); }
  function promoHid() { return promoOff && promoMay(); }
  function promoTier() {
    var A = sso(), had = promoMay(), end = dayIn(7);
    if (!A || !A.best || !canRefresh()) return;
    var x = A.best(promoOff || had);
    if (x === null) return;   // not known: what the last answer allowed stays
    save('promoPass', !x ? '' : x.until && x.until < end ? x.until : end);
    if (promoMay() === had) return;
    if (window.WCPromo) window.WCPromo.refresh();
    renderLookPop();
  }
  function promoHtml() {
    return !promoMay() ? '' : '<label class="check"><input type="checkbox" id="lookPromo"' + (promoOff ? ' checked' : '') + '> ' + esc(t('look.promo')) + '</label><p class="note">' + esc(t('look.promoNote')) + '</p>';
  }
  // ---------- colour theme: graphite or classic, faction accent, colour-blind mode (app/theme.js) ----------
  var FAC_ACCENT = { amarr: 500003, caldari: 500001, gallente: 500004, minmatar: 500002 };
  function closeLook() { $('lookPop').hidden = true; $('look').setAttribute('aria-expanded', 'false'); }
  function privacyHtml() {
    var A = sso(), pilots = A ? A.chars().length : 0, D = window.WCDraw;
    var relay = D && D.roomRelay ? D.roomRelay() : 'MQTT';
    function note(text) { return '<p class="note">' + esc(text) + '</p>'; }
    function section(label, body) {
      return '<details class="tip"><summary>' + esc(t(label)) + '</summary>' + body + '</details>';
    }
    var counter = setCounterOff ? '<label class="check"><input type="checkbox" id="privacyCounter"' +
      (onlineOff ? ' checked' : '') + '> ' + esc(t('online.optout')) + '</label>' + section('privacy.relay', note(t('online.note')) + note(t('privacy.window'))) : '';
    var locked = deviceStatus().locked;
    var idle = A && A.idle ? '<label class="note" for="privacyIdle">' + esc(t('privacy.idle')) +
      '</label> <select id="privacyIdle">' + A.idle.options.map(function (d) {
        return '<option value="' + d + '"' + (A.idle.days() === d ? ' selected' : '') + '>' +
          esc(d ? t('privacy.days', d) : t('off')) + '</option>';
      }).join('') + '</select>' + note(t('privacy.idleHint')) : '';
    var auth = A ? note(t('sso.chars') + ' · ' + pilots) +
      ((pilots || A.pass.current() || locked.includes('sso') || locked.includes('ssoRoom')) ? '<button type="button" class="mbtn" id="privacyOut">' + esc(t('sso.outAll')) + '</button>' : '') +
      note(storageNotice(A)) : '';
    var hook = dcHook() || locked.includes('dcHook') ? '<button type="button" class="mbtn" id="privacyHook">' + esc(t('privacy.hook')) + '</button>' : '';
    return '<details class="tip" id="privacySettings"><summary>' + esc(t('privacy.title')) + '</summary>' +
      counter + auth + idle + hook + '<p class="note" role="status" id="privacyResult"></p>' +
      section('room.title', note(t('room.note', relay)) + note(t('ch.shareTip')) + note(t('privacy.room'))) +
      section('card.intel', note(t('intel.privacy')) + note(t('intel.note')) + note(t('privacy.local'))) +
      section('notice.rep', note(t('notice.repSend') + ' · ' + t('notice.repInfo')) + note(t('privacy.report'))) +
      section('dc.title', note(t('dc.note'))) + note(t('privacy.copy')) + '</details>';
  }
  function initLook() {
    var b = $('look'), pop = $('lookPop');
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      pop.hidden = !pop.hidden; b.setAttribute('aria-expanded', String(!pop.hidden));
      renderLookPop();
    });
    pop.addEventListener('click', function (e) {
      e.stopPropagation();   // the window is redrawn below, so the target is gone by the time a document handler looks
      if (e.target.closest('#lookClose')) {
        closeLook();
        b.focus({ preventScroll: true });
        return;
      }
      if (e.target.id === 'privacyOut') {
        var auth = sso();
        if (auth && window.confirm(t('sso.confirmOut'))) {
          auth.logoutAll(); renderLookPop(); $('privacySettings').open = true;
          if (deviceStore()) deviceStore().flushed().then(function () { renderLookPop(); });
        }
        return;
      }
      if (e.target.id === 'privacyHook') {
        var removed = forgetHook();
        if (removed) e.target.hidden = true;
        function hookResult(ok) {
          if ($('privacyResult')) $('privacyResult').textContent = t(ok ? 'dc.removed' : 'dc.storeFail');
          if (!ok && $('privacyHook')) $('privacyHook').hidden = false;
        }
        if (removed && deviceStore()) deviceStore().flushed().then(function (x) { hookResult(x.mode !== 'error'); });
        else hookResult(removed);
        return;
      }
      var u = e.target.closest('[data-ui]'), pr = e.target.closest('[data-ui-preset]');
      var limit = e.target.closest('[data-map-fps]');
      if (limit) {
        fpsLimit = +limit.dataset.mapFps;
        save('mapFps', fpsLimit);
        pop.querySelectorAll('[data-map-fps]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.mapFps === fpsLimit)); });
        resize();
        return;
      }
      if (e.target.closest('#denseUi')) {
        var dense = !document.documentElement.classList.contains('ui-dense');
        save('dense', dense); setDense(dense);
        $('denseUi').setAttribute('aria-pressed', String(dense));
        if (phoneSheet()) {
          phoneMenu(dense); save('menuFold', dense);
          save('sheetFold', dense || null);
          if (curView === 'map') {
            if (dense) { closeLook(); $('mapMenu').focus(); setSheet(true); }
            window.scrollTo(0, 0);
          }
          pageMode();
        }
        barSoon(); railSoon(); resize();
        return;
      }
      if (pr) { setPreset(pr.getAttribute('data-ui-preset')); return; }
      if (u) { setUi(u.getAttribute('data-ui'), u.getAttribute('aria-pressed') !== 'true'); return; }
      var x = e.target.closest('[data-look-t], [data-look-a], [data-look-f]');
      if (!x) return;
      if (x.hasAttribute('data-look-f')) window.WCTheme.set({ fz: x.getAttribute('data-look-f') });
      else if (x.hasAttribute('data-look-t')) window.WCTheme.set({ t: x.getAttribute('data-look-t') });
      else window.WCTheme.set({ a: x.getAttribute('data-look-a') });
    });
    pop.addEventListener('change', function (e) {
      if (e.target.id === 'privacyIdle') {
        var A = sso(), saved = A && A.idle && A.idle.set(+e.target.value);
        if (!saved && A && A.idle) e.target.value = String(A.idle.days());
        $('privacyResult').textContent = saved ? '' : t('sso.storeError');
        return;
      }
      if (e.target.id === 'srvAlert') { setSrv(e.target.checked); return; }
      if (e.target.dataset.aw) { setAlertWay(e.target.dataset.aw, e.target.checked); return; }
      if (e.target.id === 'privacyCounter' && setCounterOff) setCounterOff(e.target.checked);
      if (e.target.id === 'lookCvd') window.WCTheme.set({ cvd: e.target.checked });
      if (e.target.id === 'lookZoom') { state.zoomInv = e.target.checked; save('zoomInv', state.zoomInv); }
      if (e.target.id === 'lookAct') setActLine(e.target.checked);
      if (e.target.id === 'lookPromo') { promoOff = e.target.checked; save('promoOff', promoOff); window.WCPromo.refresh(); }
      if (e.target.id === 'lookNames') setNameLang(e.target.value);
    });
    document.addEventListener('click', function (e) { if (!pop.hidden && !e.target.closest('.look-box')) closeLook(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { closeLook(); b.focus(); } });
    window.WCTheme.on(function () {
      applyPalette(); fontName = null;
      renderAll(); draw();
      if (marketView && curView === 'mkt') marketView.setTheme();
      renderLookPop();
    });
    renderLookPop();
  }
  function namesOpts() {
    var opt = function (v, label) { return '<option value="' + v + '"' + (nameLang === v ? ' selected' : '') + '>' + esc(label) + '</option>'; };
    return opt('', t('look.namesUi')) + LANGS.map(function (l) { var o = $('lang').querySelector('option[value="' + l + '"]'); return opt(l, o ? o.textContent : l); }).join('');
  }
  function renderLookPop() {
    var pop = $('lookPop'), b = $('look');
    if (!pop) return;
    b.title = t('look.btn');
    if (pop.hidden) return;
    var c = window.WCTheme.get(), f = document.activeElement, keep = '';
    if (f && pop.contains(f)) keep = f.id ? '#' + f.id : f.hasAttribute('data-look-f') ? '[data-look-f="' + f.getAttribute('data-look-f') + '"]' : f.hasAttribute('data-look-t') ? '[data-look-t="' + f.getAttribute('data-look-t') + '"]' : f.hasAttribute('data-look-a') ? '[data-look-a="' + f.getAttribute('data-look-a') + '"]' : f.hasAttribute('data-ui') ? '[data-ui="' + f.getAttribute('data-ui') + '"]' : f.hasAttribute('data-ui-preset') ? '[data-ui-preset="' + f.getAttribute('data-ui-preset') + '"]' : '';
    var seg = window.WCTheme.themes.map(function (k) {
      return '<button type="button" data-look-t="' + k + '" aria-pressed="' + (c.t === k) + '">' + esc(t('look.' + k)) + '</button>';
    }).join('');
    var acc = window.WCTheme.accents.map(function (k) {
      var name = k ? factionName(FAC_ACCENT[k]) : t('look.accentDef');
      return '<button type="button" data-look-a="' + k + '" aria-pressed="' + (c.a === k) + '"><i' + (k ? ' class="' + k + '"' : '') + '></i><span>' + esc(name) + '</span></button>';
    }).join('');
    var fs = window.WCTheme.sizes.map(function (k) {
      return '<button type="button" data-look-f="' + k + '" aria-pressed="' + (c.fz === k) + '">' + esc(t('look.fs' + (k || 'n'))) + '</button>';
    }).join('');
    var keepPrivacy = $('privacySettings') && $('privacySettings').open;
    var keepWays = $('alertWays') && $('alertWays').open;
    pop.innerHTML = '<div class="look-head"><strong>' + esc(t('look.btn')) + '</strong>' +
      '<button type="button" id="lookClose"><span aria-hidden="true">×</span> ' + esc(t('close')) + '</button></div>' +
      privacyHtml() + alertWaysHtml() + srvHtml() + uiHtml() + promoHtml() + '<h3 class="look-sep">' + esc(t('look.title')) + '</h3><div class="look-seg">' + seg + '</div>' +
      '<h3>' + esc(t('look.fs')) + '</h3><div class="look-seg">' + fs + '</div>' +
      '<h3>' + esc(t('look.accent')) + '</h3><div class="look-acc">' + acc + '</div>' +
      '<label class="check"><input type="checkbox" id="lookCvd"' + (c.cvd ? ' checked' : '') + '> ' + esc(t('look.cvd')) + '</label>' +
      '<p class="note">' + esc(t('look.cvdNote')) + '</p>' +
      '<h3>' + esc(t('look.names')) + '</h3><select id="lookNames" class="look-sel">' + namesOpts() + '</select>' +
      '<p class="note">' + esc(t('look.namesNote')) + '</p>' +
      '<h3>' + esc(t('ctx.map')) + '</h3><label class="check"><input type="checkbox" id="lookZoom"' + (state.zoomInv ? ' checked' : '') + '> ' + esc(t('look.zoomInv')) + '</label>' +
      (canRefresh() ? '<label class="check act-look"><input type="checkbox" id="lookAct"' + (actOn() ? ' checked' : '') + '> ' + esc(t('look.act')) + '</label>' : '');
    var n = keep && pop.querySelector(keep);
    if (n) n.focus();
    if (keepPrivacy) $('privacySettings').open = true;
    if (keepWays && $('alertWays')) $('alertWays').open = true;
  }
  // web build only (pages.yml sets WC_HASH): a service worker keeps the content-tagged files (app/sw.js)
  function initCache() {
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (!window.WC_HASH || !('serviceWorker' in navigator) || !(location.protocol === 'https:' || (location.protocol === 'http:' && local))) return;
    navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      var urls = [].slice.call(document.querySelectorAll('script[src*="?v="], link[href*="?v="], img[src*="?v="]')).map(function (el) { return el.src || el.href; });
      // Keep optional features available offline without executing them on map startup.
      document.querySelectorAll('template[id$="Source"]').forEach(function (source) {
        var script = source.content.querySelector('script[src]');
        if (script) urls.push(new URL(script.getAttribute('src'), location.href).href);
      });
      if (reg.active) reg.active.postMessage({ warm: urls, page: location.href.split('#')[0] });
    }).catch(function () { /* no worker: the browser cache still applies */ });
  }
  // web only: desktop app menu (Windows, macOS, Linux) with the visitor's system first and this page as an app after it;
  // Windows and macOS resolve the file from releases/latest on click, Linux opens the release page (.deb or AppImage)
  var dlRel = null;
  function dlOs() {
    var p = String((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '') + ' ' + navigator.userAgent;
    return /mac/i.test(p) && !/iphone|ipad/i.test(p) ? 'mac' : /linux|x11/i.test(p) && !/android/i.test(p) ? 'linux' : 'win';
  }
  function dlAsset(repo, re) {
    if (!dlRel) dlRel = window.WCNet.fetch('https://api.github.com/repos/' + repo + '/releases/latest')
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (rel) { if (!rel || !rel.assets || !rel.assets.length) dlRel = null; return rel; });
    return dlRel.then(function (rel) {
      var hit = rel && (rel.assets || []).filter(function (x) { return re.test(x.name); })[0], u = hit && String(hit.browser_download_url || '');
      if (!u) dlRel = null;
      return u && u.toLowerCase().indexOf(('https://github.com/' + repo + '/releases/download/').toLowerCase()) === 0 ? u : null;
    });
  }
  // Chrome, Edge and their relatives install the web page as an app of its own (Start menu, Dock, home screen). They hand
  // over their dialog with this event, but only after a click and about half a minute on the site, and not once it is
  // installed: until then the menu entry says where the browser keeps its own button
  var pwaAsk = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); pwaAsk = e; });
  function pwaCan() {
    if (window.matchMedia('(display-mode: standalone)').matches) return false;   // this window is that app
    var brands = ((navigator.userAgentData && navigator.userAgentData.brands) || []).map(function (b) { return b.brand; }).join();
    return !!pwaAsk || (/Chromium/.test(brands) && !/WebView/.test(brands));
  }
  function initInstall(menu, close) {
    var btn = $('dlPwa'), text = $('dlPwaText');
    if (/android/i.test(navigator.userAgent)) menu.insertBefore(btn, menu.firstChild);   // the files are for computers
    btn.addEventListener('click', function () {
      var ask = pwaAsk;
      if (!ask) { btn.classList.add('how'); text.textContent = t('dl.pwaHow'); return; }
      pwaAsk = null;   // the browser takes each event once
      close();
      ask.prompt();
    });
    return function () { btn.hidden = !pwaCan(); btn.classList.remove('how'); text.textContent = t('dl.pwaP'); };
  }
  // the ? button: the guide, and the questions beside it
  function initHelp() {
    var btn = $('help'), menu = $('helpMenu');
    var open = function (on) { menu.hidden = !on; btn.setAttribute('aria-expanded', String(on)); };
    btn.addEventListener('click', function (e) {
      if (!utilOn) return;   // without the tool pages it stays a link to the guide
      e.preventDefault(); open(menu.hidden);
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('#helpFaq')) { setView('util'); window.WCUtil.go('field', ''); }
      if (e.target.closest('a,button')) open(false);
    });
    document.addEventListener('click', function (e) { if (!menu.hidden && !e.target.closest('.help-box')) open(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { open(false); btn.focus(); } });
  }
  function initDownload() {
    var box = $('dlBox'), btn = $('dlWin'), menu = $('dlMenu'), repo = window.WCLive && window.WCLive.REPO;
    if (!box || isDesktop || onClaude || location.protocol !== 'https:' || !repo) return;
    var page = 'https://github.com/' + repo + '/releases/latest', FILE = { win: /\.exe$/i, mac: /-mac\.dmg$/i };
    var mine = menu.querySelector('[data-os="' + dlOs() + '"]');
    if (mine) { menu.insertBefore(mine, menu.firstChild); mine.classList.add('mine'); }
    menu.querySelectorAll('[data-os]').forEach(function (a) { a.href = page; });
    box.hidden = false;
    var open = function (on) { if (on) fresh(); menu.hidden = !on; btn.setAttribute('aria-expanded', String(on)); };
    var fresh = initInstall(menu, function () { open(false); });
    btn.addEventListener('click', function () { open(menu.hidden); });
    document.addEventListener('click', function (e) { if (!menu.hidden && !box.contains(e.target)) open(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { open(false); btn.focus(); } });
    menu.addEventListener('click', function (e) {
      var a = e.target.closest('[data-os]'), file = a && FILE[a.dataset.os];
      if (!a) return;
      open(false);
      if (!file) return;
      e.preventDefault();
      dlAsset(repo, file).then(function (u) { if (u) location.href = u; else window.open(page, '_blank', 'noopener'); });
    });
  }
  function renderVersion() {
    var a = $('brandVer'), v = window.WC_VERSION, repo = window.WCLive && window.WCLive.REPO;
    if (!a) return;
    a.hidden = !v;
    if (!v) return;
    a.textContent = 'v' + v + (newer ? ' → ' + newer.v : '');
    a.title = newer ? t(newer.page ? 'ver.reload' : updApi() ? 'upd.newTip' : 'ver.new', newer.v) : t(updApi() ? 'upd.checkTip' : 'ver.title', v);
    a.classList.toggle('new', !!newer);
    if (newer && !newer.page) a.href = newer.url; else if (repo) a.href = 'https://github.com/' + repo + '/releases'; else a.removeAttribute('href');
    renderUpd();
  }
  function cmpVer(a, b) {
    a = String(a).split('.').map(Number); b = String(b).split('.').map(Number);
    for (var i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0);
    return 0;
  }
  // An open web page stays the version it was opened with, for days when the tab is never closed (reported 2026-12-23: the
  // words of 5.1 while 5.3 was out). app/promo.js reads the newest version every few minutes; the version beside the name
  // then says so, and a click on it loads the page anew
  function pageOld(v) {
    if (isDesktop || onClaude || !window.WC_VERSION || !/^\d+\.\d+\.\d+$/.test(v) || cmpVer(v, window.WC_VERSION) <= 0) return;
    if (newer && newer.v === v) return;
    newer = { v: v, page: true }; renderVersion();
  }
  function checkUpdate() {
    var repo = window.WCLive && window.WCLive.REPO;
    if (updApi()) return updates.check(false);
    if (!isDesktop || !repo || !window.WC_VERSION || !window.fetch) return;
    window.WCNet.fetch('https://api.github.com/repos/' + repo + '/releases/latest').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.tag_name) return;
      var v = String(j.tag_name).replace(/^v/, ''), url = String(j.html_url || '');
      if (!/^\d+\.\d+\.\d+$/.test(v) || url.indexOf('https://github.com/') !== 0) return;
      if (cmpVer(v, window.WC_VERSION) > 0) { newer = { v: v, url: url }; renderVersion(); }
    }).catch(function () { /* offline: no notice */ });
  }
  // The shell verifies the download. The controller coordinates retries and progress.
  var UPD_EVERY = 6 * 3600 * 1000;
  function updApi() { return isDesktop && window.wcDesktop.update ? window.wcDesktop.update : null; }
  var updates = window.WCUpdateController.create(updApi(), {
    render: function (s) {
      var info = s.info;
      if (s.st === 'dl' && s.pct > 0) return renderUpd();
      newer = info && info.newer ? { v: info.latest, url: 'https://github.com/' + window.WCLive.REPO + '/releases/latest' } : null;
      renderVersion();
    },
    openRelease: function () {
      window.open('https://github.com/' + window.WCLive.REPO + '/releases/latest', '_blank', 'noopener');
    }
  });
  var upd = updates.state;
  function renderUpd() {
    var b = $('brandUpd'), box = $('updNote');
    if (!b) return;
    var st = upd.st, label = '', tip = '', off = false, calm = false;
    if (st === 'checking') { label = t('upd.checking'); off = calm = true; }
    else if (st === 'latest') { label = t('upd.latest'); off = calm = true; }
    else if (st === 'checkErr') { label = t('upd.errShort'); off = calm = true; tip = t('upd.errCheck'); }
    else if (st === 'dl') { label = t('upd.dl', upd.pct); off = true; calm = upd.quiet; }
    else if (st === 'restart') { label = t('upd.restart'); off = true; }
    else if (st === 'ready') { label = t('upd.ready'); tip = t('upd.readyTip', upd.ready || (newer && newer.v) || ''); }
    else if (st === 'applying') { label = t('upd.applying'); off = true; }
    else if (st === 'opened') { label = t('upd.opened'); tip = upd.note ? t.apply(null, upd.note) : ''; }
    else if (st === 'err') { label = t('upd.retry'); tip = upd.note ? t(upd.note[0]) : ''; }
    else if (st === 'page') { label = t('upd.page'); tip = upd.note ? t(upd.note[0]) : ''; }
    else if (newer && updApi()) {
      label = t('upd.go');
      tip = upd.info && upd.info.pack ? t('upd.goTipPack', newer.v, Math.max(1, Math.round((upd.info.size || 0) / 1048576)))
        : t(upd.info && upd.info.kind !== 'dev' && !upd.info.auto ? 'upd.goTipFile' : 'upd.goTip', newer.v);
    }
    b.hidden = !label || !updApi();
    b.textContent = label;
    b.title = tip;
    b.disabled = off;
    b.classList.toggle('calm', calm);
    if (box) {
      box.hidden = !upd.note || !(st === 'opened' || st === 'err' || st === 'page');
      if (!box.hidden) $('updNoteT').textContent = t.apply(null, upd.note);
    }
  }
  function initUpd() {
    if (!isDesktop) $('brandVer').addEventListener('click', function (e) { if (newer && newer.page && !e.ctrlKey && !e.metaKey) { e.preventDefault(); location.reload(); } });
    if (!updApi()) return;
    $('brandVer').addEventListener('click', function (e) {   // the app checks here; the release page is behind Update
      e.preventDefault();
      if (upd.st === 'ready' || (newer && !upd.st)) return updates.install();
      updates.check(true);
    });
    $('brandUpd').addEventListener('click', updates.install);
    setInterval(function () { updates.check(false); }, UPD_EVERY);
    $('updNoteX').addEventListener('click', updates.dismiss);
  }
  function renderAll() {
    renderSource(); renderWh(); renderBm(); renderIntel(); renderPvp(); renderLive(); renderFollow(); renderPerks(); renderFw(); renderLegend(); renderInfo(); recompute(); showRefreshState();
    renderSso(); renderMeUi();
  }

  // ---------- refresh ----------
  var busy = false, refreshPending = navigator.onLine === false, rfMsg = null;   // [key, args...], translated on render
  function canRefresh() { return isDesktop || (!onClaude && !!window.WCLive && !!window.fetch); }
  function partialSources() {
    var keys = { sov: 'mode.sov', camp: 'layer.camp', fw: 'mode.fw', kills: 'fr.kills', jumps: 'hour.jump', names: 'fr.names' };
    return L && Array.isArray(L.partial) ? L.partial.filter(function (k) {
      return Object.prototype.hasOwnProperty.call(keys, k);
    }).map(function (k) { return t(keys[k]); }).join(', ') : '';
  }
  function showRefreshState() {
    $('refreshBox').hidden = !canRefresh();
    var missing = partialSources();
    $('refreshStatus').textContent = rfMsg ? t.apply(null, rfMsg) : missing ? t('rf.partial', missing) : '';
    $('refreshStatus').title = $('refreshStatus').textContent;   // cut short with … in a narrow bar
    renderFresh();
  }
  // How old the map is: LIVE right after a refresh, then minutes / hours / days.
  function renderFresh() {
    var el = $('fresh'), at = L && L.generated, ms = at ? Date.now() - Date.parse(at) : NaN;
    if (!(ms >= 0)) { el.hidden = true; return; }
    var m = Math.floor(ms / 60000), h = Math.floor(m / 60);
    el.hidden = false;
    el.className = 'fresh ' + (m < 15 ? 'live' : m < 180 ? 'recent' : 'old');
    el.textContent = m < 15 ? t('fresh.live') : m < 60 ? t('ago.m', m) : h < 48 ? t('ago.h', h) : t('ago.d', Math.floor(h / 24));
    var missing = partialSources();
    if (missing) {
      el.className = 'fresh recent';
      el.textContent = t('fr.partial');
    }
    el.title = missing ? t('rf.partial', missing) : t('fr.title');
    var offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (offline || (typeof refreshPending !== 'undefined' && refreshPending)) {
      el.className = 'fresh old';
      el.textContent = t(offline ? 'fr.offline' : 'fr.cached');
      el.title = el.textContent + ' · ' + el.title;
    }
    renderBrandSub();
    if (!$('freshPop').hidden) renderFreshPop();
  }
  function eveClock(sec) { var d = new Date(); return two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + (sec ? ':' + two(d.getUTCSeconds()) : ''); }
  function hm(ms, sec) {   // HH:MM in the language's time zone
    var d = new Date(ms + tzOff() * 60000);
    return two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + (sec ? ':' + two(d.getUTCSeconds()) : '');
  }
  // Second clock under the server clock: KST/JST for ko/ja (the zone of the times below), else the device's own zone.
  // [label, offset in minutes] or null when it would repeat EVE time.
  function localClock() {
    if (tzOff()) return [t('tz'), tzOff()];
    var off = -new Date().getTimezoneOffset(), name = '';
    if (!off) return null;
    try {
      var o = { timeZoneName: 'longGeneric' }, p = new Intl.DateTimeFormat(locale(), o).formatToParts(new Date());
      name = (p.find(function (x) { return x.type === 'timeZoneName'; }) || {}).value || '';
    } catch (e) { /* older engines: offset only */ }
    name = name.charAt(0).toLocaleUpperCase(locale()) + name.slice(1);
    return [t('fr.device', name || 'UTC' + (off > 0 ? '+' : '−') + hhmm(Math.abs(off)).replace(/:00$/, '')), off];
  }
  // players online on Tranquility (ESI /status/, cached 30 s there), read while the clock window is open and with the
  // sector activity; the promise ends when an answer is in
  var tq = { n: null, at: 0, busy: null };
  function tqPlayers() {
    if (tq.busy) return tq.busy;
    if (!canRefresh() || Date.now() - tq.at < 60000) return Promise.resolve();
    return tq.busy = window.WCNet.fetch(ESI_INTEL + '/status/' + ESI_DATE).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { tq.n = j && typeof j.players === 'number' ? j.players : null; }, function () { tq.n = null; })
      .then(function () { tq.at = Date.now(); tq.busy = null; if (!$('freshPop').hidden) renderFreshPop(); });
  }
  // what each part of the map is from, next to the server clock
  function renderFreshPop() {
    var pop = $('freshPop'), f = feedState();
    var row = function (k, v, how) { return '<dt>' + esc(t(k)) + '</dt><dd>' + esc(v) + '</dd>' + (how ? '<dd class="fr-how">' + esc(t(how)) + '</dd>' : ''); };
    var lc = localClock(), now = Date.now();
    var h = '<p class="fr-now"><span>' + esc(t('fr.server')) + '</span><b>' + eveClock(true) + '</b></p>';
    tqPlayers();
    if (tq.n != null) h += '<p class="fr-now fr-loc"><span>' + esc(t('fr.players')) + '</span><b>' + esc(num(tq.n)) + '</b></p>';
    if (lc) {
      var d = new Date(now + lc[1] * 60000);
      h += '<p class="fr-now fr-loc"><span>' + esc(lc[0]) + '</span><b>' + two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + ':' + two(d.getUTCSeconds()) + '</b></p>' +
        '<p class="note">' + esc(t('fr.local', t('tz'))) + '</p>';
    }
    h += '<dl>';
    var net=canRefresh(), missing=partialSources();
    function heading(key) {return '<dt class="fr-section">'+esc(t(key))+'</dt>';}
    function stamp(key,iso) {
      var label=when(iso || '');
      return row(key,label || t('fr.na'));
    }
    function millis(key,ms) {
      return Number.isFinite(ms) && ms>0 && ms<864e13 ? stamp(key,new Date(ms).toISOString()) : '';
    }
    if (missing) h+=row('fr.partial',t('rf.partial',missing));
    h+=stamp('fr.checked',L.generated);
    h+=heading('fr.sources');
    h+=stamp('fr.kills',L.hAt)+stamp('hour.jump',L.jumpAt);
    h+=stamp('mode.sov',L.sovAt)+stamp('layer.camp',L.campAt);
    h+=stamp('mode.fw',L.fwAt);
    if (L.fws) h+=stamp('fw.board',L.fws.at);
    if (L.fwlb) h+=stamp('fr.lb',L.fwlb.at);
    if (L.ins) h+=stamp('mode.ins',L.ins.at);
    if (L.inc) h+=stamp('layer.inc',L.inc.at);
    if (L.wh) h+=stamp('fr.wh',L.wh.at);
    if (net) h+=row('fr.feed',feedSummary(f));
    if (L.kills && L.kills[1]) {
      h+=row('fr.km',t('fr.kmVal',L.kills[1]));
      if (L.cb && L.kills[2]) h+=row('hour.crab',L.kills[2]+' – '+L.kills[1]);
    }
    if (coal.cl && coal.cl.updated) h+=row('fr.coal',t('fr.coalVal',coal.cl.updated));
    // Use the active snapshots only. Never start a feature or request a price from the clock.
    var extra='', hours=etSource.data(), activity=window.WCActivity && window.WCActivity.dates && window.WCActivity.dates();
    if (hours && hours.latest) extra+=millis('mode.et',Math.max.apply(null,hours.latest)*3600000);
    if (activity) {
      if (activity.day) extra+=row('act.title',activity.day);
      if (activity.hubs) extra+=row('act.hubs',activity.hubs);
    }
    var mkt=$('mAt'), lp=window.WCLpStore && window.WCLpStore.dates && window.WCLpStore.dates();
    if (mkt && !mkt.hidden && mkt.textContent) extra+=row('view.mkt',mkt.textContent);
    if (window.WCMktView && window.WCMktView.vaultAt) extra+=millis('fr.vault',window.WCMktView.vaultAt());
    if (lp) extra+=millis('fr.offers',lp.offers)+millis('fr.prices',lp.prices);
    if (window.WC_LP && window.WC_LP.at) extra+=millis('util.lp',window.WC_LP.at*1000);
    var sde=window.WC_ITEMS || window.WC_SHIPS || window.WC_WH;
    if (sde && sde.sde) extra+='<dt>CCP SDE</dt><dd>'+esc(sde.sde)+'</dd>';
    if (extra) h+=heading('fr.localData')+extra+'<dd class="fr-how">'+esc(t('fr.loaded'))+'</dd>';
    var scroll=pop.scrollTop;
    pop.innerHTML=h+'</dl>';
    pop.scrollTop=scroll;
  }
  // one header window at a time: whichever way one opens, the others close
  var POPS = [['ssoPop', 'ssoBtn'], ['lookPop', 'look'], ['onlinePop', ''], ['freshPop', ''], ['dlMenu', 'dlWin'], ['helpMenu', 'help'], ['drawRoom', '']];
  function initOnePop() {
    if (!window.MutationObserver) return;
    var obs = new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.target.hidden) return;
        POPS.forEach(function (p) {
          var el = $(p[0]);
          if (!el || el === m.target || el.hidden) return;
          el.hidden = true;
          if (p[1] && $(p[1])) $(p[1]).setAttribute('aria-expanded', 'false');
        });
      });
    });
    POPS.forEach(function (p) { var el = $(p[0]); if (el) obs.observe(el, { attributes: true, attributeFilter: ['hidden'] }); });
  }
  function initFresh() {
    var b = $('fresh'), pop = $('freshPop'), tick = 0;
    var close = function () { pop.hidden = true; clearInterval(tick); };
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!pop.hidden) { close(); return; }
      pop.hidden = false; renderFreshPop();
      tick = setInterval(function () { if (pop.hidden) clearInterval(tick); else renderFreshPop(); }, 1000);
    });
    document.addEventListener('click', function (e) { if (!pop.hidden && !e.target.closest('.fresh-box')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) close(); });
  }
  function applyLive(newL) {
    if (!newL || !newL.sov) return;
    L = newL;
    prepLive(true);
    if (state.mode === 'et') { etProject(); etRefresh(); }
    renderAll();
    gcRun();
    alertCheck();
  }
  function progress() { rfMsg = Array.prototype.slice.call(arguments); showRefreshState(); }
  // A new web data pack is usable only with this page's program. Commit the
  // content tag after the script and ESI merge have both succeeded.
  var buildStale = false, schedule;
  async function newPack() {
    var H = window.WC_HASH, file = 'data/map_live.js';
    if (!H || !H[file] || buildStale) return;
    var r = await window.WCNet.fetch(location.pathname, { cache: 'no-store' });
    if (!r.ok) return;
    var html = await r.text(), m = /"data\/map_live\.js":"([0-9a-f]{10})"/.exec(html);
    if (!m || m[1] === H[file]) return;
    var mine = {};
    Array.prototype.forEach.call(document.scripts, function (s) { var a = /(app\/[\w.-]+\.js)\?v=(\w+)/.exec(s.src); if (a) mine[a[1]] = a[2]; });
    var re = /src="(app\/[\w.-]+\.js)\?v=(\w+)"/g, a;
    while ((a = re.exec(html))) if (mine[a[1]] && mine[a[1]] !== a[2]) { buildStale = true; return; }
    var old = window.WC_LIVE;
    await loadScript(file, m[1]);
    var candidate = window.WC_LIVE;
    window.WC_LIVE = old;
    // Compare snapshots, since local ESI merges advance L.generated too.
    if (old && old.generated && !(Date.parse(candidate && candidate.generated) >= Date.parse(old.generated))) return;
    if (candidate && candidate !== old && candidate.sov) return { live: candidate, hash: m[1] };
  }
  async function fetchRefresh(full, skip, build) {
    if (isDesktop && full) {
      // Older desktop builders only understand fw, and the shell may strip ins.
      if (skip.fw && skip.ins === false) skip = Object.assign({}, skip, { fw: false });
      return window.wcDesktop.refresh(skip);
    }
    var base = L, pack = build && await newPack().catch(function () { return null; });
    var live = await window.WCLive.buildLive(M, pack ? pack.live : base, { skip: skip });
    return { live: live, base: base, pack: pack };
  }
  function refreshSchedule() {
    if (!schedule) schedule = window.WCRefreshSchedule.create({
      desktop: isDesktop, lightMs: LIGHT_MS, fullMs: AUTO_REFRESH_MS,
      online: function () { return navigator.onLine !== false; },
      hidden: function () { return document.hidden; }, settings: liveSkip, fetch: fetchRefresh,
      begin: function (manual) {
        if (manual && window.WCFeed && state.layers.gatecamp) window.WCFeed.poke();
        busy = true; $('refresh').disabled = true; progress('rf.esi');
      },
      apply: function (result) {
        if (!result || !result.live || !result.live.sov || (result.base && L !== result.base)) throw Error('map data');
        applyLive(result.live);
        if (result.pack) {
          window.WC_LIVE = result.pack.live;
          window.WC_HASH['data/map_live.js'] = result.pack.hash;
        }
      },
      finish: function (full, msg, interrupted) {
        if (full) { busy = false; $('refresh').disabled = false; }
        if (!interrupted) refreshPending = !!(msg && msg[0] === 'rf.fail');
        rfMsg = interrupted ? null : msg;
        showRefreshState();
      }
    });
    return schedule;
  }
  function lightRefresh() { if (canRefresh()) refreshSchedule().request('settings'); }
  function doRefresh() { if (canRefresh()) refreshSchedule().request('manual'); }
  function initRefresh() {
    var tasks = refreshSchedule();
    function wake() { tasks.request('wake'); }
    function connection() {
      if (navigator.onLine === false) refreshPending = true;
      tasks.request(navigator.onLine === false ? 'offline' : 'online');
      showRefreshState();
    }
    window.addEventListener('offline', connection);
    window.addEventListener('online', connection);
    document.addEventListener('visibilitychange', wake);
    setTimeout(wake, 1200);
    setInterval(wake, 30000);
  }

  // ---------- search ----------
  var sugg = [], sIdx = 0;
  // Korean initial consonants: 지타 -> ㅈㅌ, so "ㅈㅌ" finds 지타
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function cho(str) {
    return str.replace(/[\uac00-\ud7a3]/g, function (c) { return CHO.charAt(Math.floor((c.charCodeAt(0) - 0xac00) / 588)); });
  }
  function search(q) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    var a = [], b = [], e = [], qc = /[\u3131-\u314e]/.test(q) ? cho(q) : '';
    for (var i = 0; i < S.length && (qc || a.length < 8); i++) {
      var s = S[i], first = false, inside = false;
      for (var n = 0; n < 4; n++) { var x = s.search[n].indexOf(q); if (x === 0) first = true; else if (x > 0) inside = true; }
      if (qc) {
        if (s.cho == null) s.cho = cho(s.search[0]);
        var y = s.cho.indexOf(qc);
        if (y === 0 && s.cho.length === qc.length) { e.push(i); continue; }
        if (y === 0) first = true; else if (y > 0) inside = true;
      }
      if (first) a.push(i); else if (inside && b.length < 8) b.push(i);
    }
    if (e.length > 1) e = e.filter(function (i) { return bmOf(i); }).concat(e.filter(function (i) { return !bmOf(i); }));   // bookmarks first
    return e.concat(a, b).slice(0, 8);
  }
  // for the route's two ends: the chain's wormhole systems too, by the name given in the chain or the J number (also
  // without the J). A number or a full name puts them first; they come back as system ids, k-space systems as indexes.
  function searchEnds(q) {
    var list = search(q), lq = q.trim().toLowerCase(), first = false;
    if (!lq || !chainOn) return list;
    var holes = window.WCChain.holes().filter(function (id) {
      var a = window.WCChain.about(id), names = [a.name.toLowerCase(), a.nick.toLowerCase()];
      if (names.indexOf(lq) >= 0) first = true;
      return names.some(function (x) { return x.indexOf(lq) >= 0; });
    }).slice(0, 5);
    if (/^j?\d/.test(lq)) first = true;
    list = list.slice(0, 8 - holes.length);
    return first ? holes.concat(list) : list.concat(holes);
  }
  function suggestHtml(list, idx) {
    return list.map(function (i, n) {
      if (isHole(i)) {
        var a = window.WCChain.about(i);
        return '<li role="option" data-i="' + i + '" aria-selected="' + (n === idx) + '"><span>' + esc(a.nick || a.name) + (a.nick ? ' <span class="s-where">' + esc(a.name) + '</span>' : '') +
          '</span><span class="s-where">' + esc(t('layer.chain')) + ' · <b class="ch-cls ch-' + a.c + '">' + esc(a.b) + '</b></span></li>';
      }
      var s = S[i];
      return '<li role="option" data-i="' + i + '" aria-selected="' + (n === idx) + '"><span>' + esc(nm(s)) + (nm(s) !== s.en ? ' <span class="s-where">' + esc(s.en) + '</span>' : '') + '</span><span class="s-where">' + esc(nm(regions[s.r])) + ' · ' + s.ds.toFixed(1) + '</span></li>';
    }).join('');
  }
  function showSuggest() {
    var ul = $('suggest');
    if (!sugg.length) { ul.hidden = true; return; }
    ul.innerHTML = suggestHtml(sugg, sIdx);
    ul.hidden = false;
  }
  // a typed system box with its own suggestion list; pick(-1) when the box is left empty
  // keep: the box stays focused after a pick, for adding several in a row
  function picker(inp, cur, pick, keep, find) {
    var ul = inp.parentNode.querySelector('.suggest'), list = [], idx = 0;
    function show() { ul.innerHTML = suggestHtml(list, idx); ul.hidden = !list.length; }
    function done(i) { list = []; ul.hidden = true; pick(i); inp.value = cur(); if (!keep || inp.disabled) inp.blur(); }
    inp.addEventListener('focus', function () { inp.select(); });
    inp.addEventListener('input', function () { list = (find || search)(inp.value); idx = 0; show(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && list.length) { idx = Math.min(list.length - 1, idx + 1); show(); e.preventDefault(); }
      else if (e.key === 'ArrowUp' && list.length) { idx = Math.max(0, idx - 1); show(); e.preventDefault(); }
      else if (e.key === 'Enter') { if (list.length) done(list[idx]); e.preventDefault(); }
      else if (e.key === 'Escape') { list = []; ul.hidden = true; inp.value = cur(); inp.blur(); }
    });
    ul.addEventListener('mousedown', function (e) { e.preventDefault(); });   // keep focus until the click lands
    ul.addEventListener('click', function (e) { var li = e.target.closest('li'); if (li) done(+li.dataset.i); });
    inp.addEventListener('blur', function () {
      var empty = !inp.value.trim();   // read now: a redraw before the timer refills the box
      setTimeout(function () {
        if (document.activeElement === inp) return;
        ul.hidden = true; list = [];
        if (empty) pick(-1);
        inp.value = cur();
      }, 150);
    });
  }
  function choose(i) {
    $('suggest').hidden = true; $('q').value = ''; $('q').blur();
    centerOn(i, 8); select(i); setSheet(false, true);
  }

  // ---------- wiring ----------
  function setSheet(collapsed, selection) {
    if (selection && phoneSheet() && load('sheetFold', false) === true) return;
    var side = $('side'), btn = $('sheetToggle');
    if (side.classList.contains('collapsed') === collapsed) return;
    side.classList.toggle('collapsed', collapsed);
    btn.textContent = collapsed ? t('sheet.open') : t('sheet.fold'); btn.setAttribute('aria-expanded', String(!collapsed));
    // Let navLater push the open state before scrolling. Otherwise history.back()
    // restores the scrolled position over the folded toolbar.
    if (!collapsed) requestAnimationFrame(function () {
      if (!side.classList.contains('collapsed')) pageReveal(side, 220);
    });
    setTimeout(resize, 0);
    navLater();
  }
  // Phone map view: the map keeps a fixed height and the panel continues below it, so the page scrolls instead
  // of the map shrinking. --bar-h and --peek size the map; the rest is CSS (html.m-page).
  function pageMode() {
    var on = phoneSheet() && curView !== 'mkt', root = document.documentElement;
    root.classList.toggle('m-page', on);
    if (!on) return;
    root.style.setProperty('--bar-h', document.querySelector('.bar').offsetHeight + 'px');
    root.style.setProperty('--peek', (curView === 'map' ? $('sheetToggle').offsetHeight + 8 : 0) + 'px');
  }
  // scrolls the page just enough to show the first `span` px of el, the bar going first and then the map
  function pageReveal(el, span) {
    if (!document.documentElement.classList.contains('m-page')) return;
    var r = el.getBoundingClientRect(), need = Math.min(r.top + Math.min(span, r.height + 12) - innerHeight + adH(), r.top - innerHeight * 0.45);
    if (need > 0) window.scrollBy({ top: need, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function bindUi() {
    nxBind();
    function chooseMode(key) {
      var fw = key === 'fw' || key === 'ins';
      if (fw) setFwView(key);
      setMode(fw ? 'fw' : key);
      if (MODE_CARD[key]) showCard(MODE_CARD[key]);
    }
    $('modeSel').addEventListener('change', function () { chooseMode(this.value); });
    mapModeButtons().forEach(function (b) {
      b.addEventListener('click', function () { chooseMode(b.dataset.mode); });
    });
    document.querySelectorAll('.layer').forEach(function (b) {
      b.addEventListener('click', function () {
        var l = b.dataset.layer, on = !state.layers[l];
        setLayer(l, on);
        if (on && LAYER_TAB[l]) { setCfTab(LAYER_TAB[l]); renderFw(); }
        if (on && LAYER_CARD[l]) showCard(LAYER_CARD[l]);
      });
    });
    etInit();
    document.querySelector('.sectors').addEventListener('click', function (e) { var b = e.target.closest('.sector'); if (b) setSector(b.dataset.sector); });
    $('hourSel').addEventListener('change', function () { state.hour = this.value; save('hour', state.hour); crabFeed(); renderLegend(); draw(); gcRun(); });
    function foldLegend() { state.legendFold = !state.legendFold; save('legendFold', state.legendFold); renderMapLegend(); }
    $('mapLegend').addEventListener('click', foldLegend);
    $('mapLegend').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); foldLegend(); } });
    $('lang').addEventListener('change', function () { pickLang(this.value); });
    $('refresh').addEventListener('click', doRefresh);
    initFresh();
    $('zin').addEventListener('click', function () { zoomAt(W / 2, H / 2, 1.6); });
    $('zout').addEventListener('click', function () { zoomAt(W / 2, H / 2, 1 / 1.6); });
    $('zfit').addEventListener('click', fit);
    $('zjita').addEventListener('click', centerJita);
    $('zclear').addEventListener('click', clearRoute);
    $('zdclear').addEventListener('click', function () { window.WCDraw.clear(); draw(); });
    $('swap').addEventListener('click', swapRoute); $('jSwap').addEventListener('click', swapRoute);
    $('toThera').addEventListener('click', setThera);
    $('fromThera').addEventListener('click', setTheraFrom);
    $('clear').addEventListener('click', clearRoute); $('jClear').addEventListener('click', clearRoute);
    $('mail').addEventListener('click', function (e) { if (window.WCPromo && window.WCPromo.report('ask')) e.preventDefault(); });
    $('copyMail').addEventListener('click', function () {
      var btn = this, addr = $('mail').textContent;
      var done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = t('copyMail'); }, 1500); };
      var pick = function () { var r = document.createRange(); r.selectNodeContents($('mail')); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); };
      try { navigator.clipboard.writeText(addr).then(done, pick); } catch (e) { pick(); }
    });
    $('copyName').addEventListener('click', function () {
      var btn = this;
      var done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = t('copy'); }, 1500); };
      try {
        navigator.clipboard.writeText('Enso Mighty').then(done, function () { selectName(); });
      } catch (e) { selectName(); }
    });
    var shipSel = $('ship'), jdc = $('jdc'), routeWh = $('routeWh'), routeSize = $('routeSize');
    routeWh.checked = state.whRoute; $('hourSel').value = state.hour;
    shipSel.addEventListener('change', function () { state.ship = shipSel.value; save('ship', state.ship); stDefault(); recompute(); renderInfo(); });
    jdc.addEventListener('change', function () { state.jdc = +jdc.value; save('jdc', state.jdc); recompute(); renderInfo(); });
    routeWh.addEventListener('change', function () { state.whRoute = routeWh.checked; save('whRoute', state.whRoute); recompute(); });
    $('avoidJump').addEventListener('click', function () {
      $('avoidBox').focus({ preventScroll: true });
      $('avoidBox').scrollIntoView({ block: 'center' });
    });
    document.querySelectorAll('[data-tool-page]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setView('util');
        window.WCUtil.go(btn.dataset.toolPage);
        var tab = $('utab-' + btn.dataset.toolPage);
        if (tab && document.activeElement !== $('dsIn')) tab.focus();
        if (phoneSheet()) window.scrollTo(0, 0);
      });
    });
    var noLz = $('noLancer');
    noLz.checked = state.noLancer;
    noLz.addEventListener('change', function () { state.noLancer = noLz.checked; save('noLancer', state.noLancer); state.altOpen = -1; recompute(); });
    $('dockCoal').addEventListener('change', function () { state.dockCoal = this.value; save('dockCoal', state.dockCoal); state.altOpen = -1; recompute(); });
    $('routeSave').addEventListener('click', routeSave);
    $('routeCopy').addEventListener('click', routeCopy);
    $('measureNums').addEventListener('toggle', function (e) { var d = e.target.closest && e.target.closest('[data-rsys]'); if (d) rsysOpen[d.dataset.rsys] = d.open; }, true);
    $('routePreview').addEventListener('click', function () {
      if (shareUrl('route')) window.WCUtil.shareCard(t, lang, routeCard());
    });
    $('routeLink').addEventListener('click', function () { copyLink($('routeLink'), shareUrl('route')); });
    initCompact();
    $('bmList').addEventListener('change', function (e) { var m = e.target.closest && e.target.closest('[data-bm-st-memo]'); if (m) bmStMemo(m.dataset.bmStMemo, m.value); });
    ['whList', 'pochBox', 'fwBox', 'agentBox'].forEach(function (id) {
      $(id).addEventListener('toggle', function (e) { var d = e.target; if (d.classList && d.classList.contains('wh-fold')) whOpen[d.dataset.fold] = d.open; }, true);
    });
    routeSize.addEventListener('change', function () { state.whSize = +routeSize.value; save('whSize', state.whSize); buildWhAdj(); renderWh(); recompute(); });
    document.addEventListener('change', function (e) {
      var r = e.target.closest && e.target.closest('[data-route]');
      if (r) { state.show[r.dataset.route] = r.checked; save('show', state.show); renderMeasure(state.cp); draw(); }
    });
    document.addEventListener('contextmenu', function (e) {
      var sq = e.target.closest && e.target.closest('.rs[data-go]');
      if (!sq) return;
      e.preventDefault();
      openMenuAt(+sq.dataset.go, e.clientX, e.clientY);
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
      var lpc = e.target.closest('[data-lp-co]');
      if (lpc) { toPage('lp', { co: +lpc.dataset.lpCo }); return; }
      var sbm = e.target.closest('[data-st-bm]');
      if (sbm) { bmStToggle(sbm.dataset.stBm, sbm.dataset.stSys); renderInfo(); return; }
      var sdl = e.target.closest('[data-bm-st-del]');
      if (sdl) { delete bm.items[sdl.dataset.bmStDel]; bmChanged(); return; }
      var scl = e.target.closest('[data-bm-st-color]');
      if (scl) { bmStColor(scl.dataset.bmStColor); return; }
      var sgo = e.target.closest('[data-bm-goal]');
      if (sgo) { var gi = +sgo.dataset.bmGoal; setEnd('goal', gi); showCard('measure'); return; }
      var tmpArea = e.target.closest('[data-link-area]');
      if (tmpArea) {
        areaLink = areaLink.filter(function (k) { return k !== tmpArea.dataset.linkArea; });
        areaRebuild(); recompute(); renderInfo(); return;
      }
      var area = e.target.closest('[data-area]');
      if (area) { toggleArea(area.dataset.area); renderInfo(); return; }
      var adel = e.target.closest('[data-avoid-del]');
      if (adel) { toggleAvoid(+adel.dataset.avoidDel); renderInfo(); return; }
      if (e.target.closest('[data-avoid-clear]')) {   // a second click within 4 s clears the whole list
        if (Date.now() >= avoidArm) { avoidArm = Date.now() + 4000; renderMeasure(state.cp); setTimeout(function () { renderMeasure(state.cp); }, 4050); return; }
        avoidArm = 0; state.avoid.clear(); state.avoidArea = []; areaRebuild(); bmChanged(); recompute(); renderInfo(); return;
      }
      if (e.target.closest('#avoidKeep')) {
        state.avoidLink.forEach(function (id) { state.avoid.add(id); });
        state.avoidArea = state.avoidArea.concat(areaLink);
        state.avoidLink.clear(); areaLink = []; areaRebuild(); bmChanged(); recompute(); renderInfo(); return;
      }
      var sdel = e.target.closest('[data-stop-del]');
      if (sdel) { toggleStop(+sdel.dataset.stopDel); renderInfo(); return; }
      var sup = e.target.closest('[data-stop-up]');
      if (sup) { moveStop(+sup.dataset.stopUp); return; }
      if (e.target.closest('[data-stop-opt]')) { stopOrder(); return; }
      if (e.target.closest('[data-stop-clear]')) { state.stops = []; stopNote = ''; stopsChanged(); renderInfo(); return; }
      var ro = e.target.closest('[data-route-open]');
      if (ro) { routeOpen(ro.dataset.routeOpen); return; }
      var wp = e.target.closest('[data-wp]');
      if (wp) { sendWaypoints(routeWaypoints(wp.dataset.wp), wp); return; }
      var rd = e.target.closest('[data-route-del]');
      if (rd) { save('routes', savedList().filter(function (x) { return x.id !== rd.dataset.routeDel; })); renderSaved(); return; }
      var sh = e.target.closest('[data-sec]');
      if (sh && !e.target.closest('a')) { toggleSec(sh.dataset.sec); return; }
      var fm = e.target.closest('[data-fac-more]');
      if (fm) { facOpen[fm.dataset.facMore] = !facOpen[fm.dataset.facMore]; if (state.sel >= 0) renderFac(S[state.sel]); return; }
      var copt = e.target.closest('[data-cap-opt]');
      if (copt) { setCapOpt(copt.dataset.capOpt); return; }
      var calt = e.target.closest('[data-cap-alt]');
      if (calt) { var an = +calt.dataset.capAlt; state.altOpen = state.altOpen === an ? -1 : an; renderMeasure(state.cp); return; }
      var cpick = e.target.closest('[data-cap-pick]');
      if (cpick) { var pk = cpick.dataset.capPick.split(':'); capPin(+pk[0], +pk[1]); return; }
      var cla = e.target.closest('[data-cap-launch]');
      if (cla) { var li = +cla.dataset.capLaunch; state.capLaunch = li >= 0 ? S[li].id : 0; state.altOpen = -1; saveVia(); recompute(); return; }
      var cun = e.target.closest('[data-cap-unpin]');
      if (cun) { capUnpin(+cun.dataset.capUnpin); return; }
      var cav = e.target.closest('[data-cap-avoid]');
      if (cav) {
        var ai = +cav.dataset.capAvoid;
        state.capVia = state.capVia.filter(function (id) { return id !== S[ai].id; }); state.altOpen = -1; saveVia();
        if (hasStop(ai)) { state.stops = state.stops.filter(function (x) { return x !== ai; }); save('stops', stopIds()); }
        if (!avoided(S[ai].id)) toggleAvoid(ai); else recompute();
        renderInfo(); return;
      }
      var fv = e.target.closest('[data-fwview]');
      if (fv) { setFwView(fv.dataset.fwview); syncModes(); renderLegend(); renderFw(); draw(); return; }
      var fp = e.target.closest('[data-fwper]');
      if (fp) { state.fwPer = fp.dataset.fwper === 'w' ? 'w' : 'y'; save('fwPer', state.fwPer); renderFw(); return; }
      if (e.target.closest('[data-fw-show]')) { setMode('fw'); return; }
      var lo = e.target.closest('[data-layer-on]');
      if (lo) { setLayer(lo.dataset.layerOn, true); renderFw(); return; }
      var ct = e.target.closest('[data-cftab]');
      if (ct) {
        var v = ct.dataset.cftab;
        if (v === 'occ' || v === 'ins') { setFwView(v); syncModes(); renderLegend(); draw(); } else setCfTab(v);
        renderFw(); return;
      }
      var cg = e.target.closest('[data-card-go]');
      if (cg) { openCard(cg.dataset.cardGo); var cd = cardOf(cg.dataset.cardGo); if (cd) cd.scrollIntoView({ block: 'nearest' }); return; }
      var hb = e.target.closest('[data-hide]');
      if (hb) { e.preventDefault(); toggleHide(hb.dataset.hide); return; }
      if (ratClick(e)) return;
      if (e.target.closest('[data-hide-reset]')) { state.hide.clear(); save('colorHide', []); renderLegend(); draw(); return; }
      var cb = e.target.closest('[data-coal]');
      if (cb) {
        var cc = coal.list[+cb.dataset.coal];
        if (cc) {
          if (state.mode !== 'coal') setMode('coal');
          fitTo(S.filter(function (s) { return s.sov && s.sov.a && s.sov.a.coal === cc; }).map(function (s) { return s.i; }), 40);
          if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) setSheet(true);
        }
        return;
      }
      var go = e.target.closest('[data-go]');
      if (go) { var i = +go.dataset.go; if (curView !== 'map') setView('map'); centerOn(i, 6); select(i); return; }
      var aso = e.target.closest('[data-as-open]');
      if (aso && !$('views').hidden) { setView('mkt', { page: 'b:assets', sys: +aso.dataset.asOpen }); return; }
      var act = e.target.closest('[data-act]');
      if (act && state.sel >= 0) {
        if (act.dataset.act === 'constellation') {
          highlightConstellation = !highlightConstellation;
          save('highlightConstellation', highlightConstellation);
          act.setAttribute('aria-pressed', String(highlightConstellation));
          act.classList.toggle('on', highlightConstellation);
          draw();
          return;
        }
        if (act.dataset.act === 'route') { showCard('measure'); return; }
        if (act.dataset.act === 'start') setEnd('start', state.sel);
        if (act.dataset.act === 'goal') setEnd('goal', state.sel);
        if (act.dataset.act === 'stop') toggleStop(state.sel);
        if (act.dataset.act === 'avoid') toggleAvoid(state.sel);
        if (act.dataset.act === 'link') copyLink(act, shareUrl('sys'));
        if (act.dataset.act === 'dock') toggleDock(state.sel);
        if (act.dataset.act === 'range') { state.rangeOn = !state.rangeOn; if (state.rangeOn) state.gateN = 0; updateRange(); draw(); }
        renderInfo();
        var hint = /^(start|goal)$/.test(act.dataset.act) && $('infoCard').querySelector('.end-hint');
        if (hint) pageReveal(hint, hint.offsetHeight + 10);
      }
      var li = e.target.closest('#suggest li');
      if (li) choose(+li.dataset.i);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeMenu(); keysHelp(false); if (popSys >= 0) openLivePop(-1); }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)) { e.preventDefault(); keysHelp(); }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)) {   // search shortcut
        var box = curView === 'mkt' ? $('mq') : $('q');
        if (box && box.offsetParent) { e.preventDefault(); box.focus(); box.select(); }
      }
      var sh = (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-sec]');
      if (sh) { e.preventDefault(); toggleSec(sh.dataset.sec); }
    });
    var defaults = phoneSheet() ? { info: true } : CARD_DEFAULT;
    var open = load('open', null);
    if (!open || typeof open !== 'object') open = Object.assign({}, defaults);
    if ('camp' in open && !('fw' in open)) open.fw = open.camp;
    document.querySelectorAll('details[data-key]').forEach(function (d) {
      var k = d.dataset.key;
      d.open = k in open ? !!open[k] : !!defaults[k];
      d.addEventListener('toggle', function () {
        if (tabMode() && d.closest('#side')) return;
        open[k] = d.open; save('open', open); if (!d.open) keepHeader(d); syncNav();
      });
    });
    $('side').addEventListener('click', function (e) {
      var sm = tabMode() && e.target.closest('summary');
      if (sm && sm.parentNode.matches('#side > details.card[data-key]')) e.preventDefault();
    });
    $('toolsOpen').addEventListener('click', function () { setTool([toolBack, toolLast, 'measure'].concat(NAV_KEYS).filter(toolOk)[0] || ''); });
    $('lpClose').addEventListener('click', function () { setLp(true); });
    $('lpOpen').addEventListener('click', function () { setLp(false); });
    if (wideMq) { if (wideMq.addEventListener) wideMq.addEventListener('change', placeUi); else if (wideMq.addListener) wideMq.addListener(placeUi); }
    if (wideMq) { if (wideMq.addEventListener) wideMq.addEventListener('change', placePromo); else if (wideMq.addListener) wideMq.addListener(placePromo); }
    placeUi();
    $('sideNav').addEventListener('click', function (e) {
      var b = e.target.closest('[data-card]');
      if (b) goCard(b.dataset.card);
      else if (e.target.closest('[data-fold-all]')) foldAll();
    });
    if (window.ResizeObserver) {
      // A longer freshness label can wrap the phone bar. Writing grid heights
      // during size delivery would resize the stage in the same observer pass.
      var layoutFrame = 0;
      var layoutObserver = new ResizeObserver(function () {
        if (layoutFrame) return;
        layoutFrame = requestAnimationFrame(function () {
          layoutFrame = 0;
          syncNav();
          pageMode();
        });
      });
      layoutObserver.observe($('sideTools'));
      layoutObserver.observe(document.querySelector('.bar'));
    }
    initGrip();
    $('agentCard').addEventListener('toggle', function () { renderAgents(); draw(); });
    $('agentBox').addEventListener('change', onAgentBox);
    $('agentBox').addEventListener('click', onAgentClick);
    var q = $('q');
    q.addEventListener('input', function () { sugg = search(q.value); sIdx = 0; showSuggest(); });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { sIdx = Math.min(sugg.length - 1, sIdx + 1); showSuggest(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sIdx = Math.max(0, sIdx - 1); showSuggest(); e.preventDefault(); }
      else if (e.key === 'Enter' && sugg.length) { choose(sugg[sIdx]); e.preventDefault(); }
      else if (e.key === 'Escape') { $('suggest').hidden = true; }
    });
    q.addEventListener('blur', function () { setTimeout(function () { $('suggest').hidden = true; }, 150); });
    picker($('startIn'), function () { return endName('start'); }, function (i) { pickEnd('start', i); }, false, searchEnds);
    picker($('goalIn'), function () { return endName('goal'); }, function (i) { pickEnd('goal', i); }, false, searchEnds);
    picker($('jStartIn'), function () { return endName('start'); }, function (i) { pickEnd('start', i); });
    picker($('jGoalIn'), function () { return endName('goal'); }, function (i) { pickEnd('goal', i); });
    picker($('stopIn'), function () { return ''; }, function (i) { if (i >= 0 && !hasStop(i)) toggleStop(i); }, true);
    picker($('cynoIn'), function () { return endName('cyno'); }, pickCyno);
    $('mapMenu').addEventListener('click', function () {
      var fold = !$('app').classList.contains('menu-folded');
      phoneMenu(fold); save('menuFold', fold);
      pageMode(); resize(); railSoon();
    });
    $('sheetToggle').addEventListener('click', function () {
      var fold = !$('side').classList.contains('collapsed');
      save('sheetFold', fold); setSheet(fold);
      if (fold) {
        pageMode();
        requestAnimationFrame(function () {
          if ($('side').classList.contains('collapsed')) window.scrollTo({ top: 0, behavior: 'instant' });
        });
      }
    });
    if (window.ResizeObserver) new ResizeObserver(function () { resize(); }).observe($('stage'));
    else window.addEventListener('resize', resize);
    window.addEventListener('pagehide', function () { camSave(); snapSave(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) snapSave(); });   // phones end a page without pagehide
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fontName = null; draw(); });
    // wormhole ages and camp marks move on; a hidden tab skips the redraw and does it once when shown
    var ageDue = false;
    function ageRedraw() {
      if (document.hidden) { ageDue = true; return; }
      ageDue = false;
      renderCamp();
      if (Date.now() >= whDue) expireWh();
      else { renderWh(); draw(); }
    }
    setInterval(ageRedraw, 5 * 60000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && (ageDue || Date.now() >= whDue)) ageRedraw();
    });
    xsInit();
  }
  // rows that scroll sideways (phones): an arrow on the side with more that scrolls on tap, and the
  // chosen button kept in view when a row is drawn again
  var XS_SEL = '.modes, .layers, .mnav-chips, .util-nav', xsQueued = false;
  function xsMark(el) {
    var max = el.scrollWidth - el.clientWidth;
    el.classList.toggle('xs-l', max > 2 && el.scrollLeft > 2);
    el.classList.toggle('xs-r', max > 2 && el.scrollLeft < max - 2);
  }
  function xsAll() {
    xsQueued = false;
    document.querySelectorAll(XS_SEL).forEach(function (el) {
      if (!el.dataset.xs) {
        el.dataset.xs = '1';
        var on = el.querySelector('.on, [aria-checked="true"], [aria-selected="true"]');
        if (on && el.scrollWidth > el.clientWidth + 2) {
          var r = on.getBoundingClientRect(), p = el.getBoundingClientRect();
          if (r.right > p.right - 24 || r.left < p.left + 24) el.scrollLeft += (r.left + r.right - p.left - p.right) / 2;
        }
      }
      xsMark(el);
    });
  }
  function xsQueue() { if (!xsQueued) { xsQueued = true; requestAnimationFrame(xsAll); } }
  function xsInit() {
    document.addEventListener('scroll', function (e) { var el = e.target; if (el && el.dataset && el.dataset.xs) xsMark(el); }, true);
    document.addEventListener('click', function (e) {
      var el = e.target;
      if (!el || !el.dataset || !el.dataset.xs) return;
      var r = el.getBoundingClientRect(), step = Math.max(80, el.clientWidth * 0.7);
      if (el.classList.contains('xs-r') && e.clientX > r.right - 30) el.scrollBy({ left: step, behavior: 'smooth' });
      else if (el.classList.contains('xs-l') && e.clientX < r.left + 30) el.scrollBy({ left: -step, behavior: 'smooth' });
    });
    window.addEventListener('resize', xsQueue);
    if (window.MutationObserver) new MutationObserver(xsQueue).observe(document.body, { childList: true, subtree: true });
    xsQueue();
  }
  function selectName() {
    var r = document.createRange(), b = $('authorName');
    if (!b) return;
    r.selectNodeContents(b); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  }

  // browser language on the first visit if we have it, otherwise English (map.html does the same before data loads)
  function defaultLang() {
    var n = (navigator.language || 'en').toLowerCase().slice(0, 2);
    return LANGS.indexOf(n) >= 0 ? n : 'en';
  }

  function start(m, l) {
    if (window.WCTheme && window.WCTheme.started) window.WCTheme.started();   // the layout below is measured as it will be
    if (window.WCSSO && window.WCSSO.idle) window.WCSSO.idle.start();
    M = m; L = l;
    applyPalette();
    var sl = startLang();
    lang = sl.now;
    nameLang = load('nameLang', '');
    if (LANGS.indexOf(nameLang) < 0) nameLang = '';
    uiLoad();
    state.legendFold = load('legendFold', false);
    // the Agents layer used to be on by default with nothing to show until a search; it stays on only after one
    if (state.layers.agents && !load('agentFind', null)) state.layers.agents = false;
    stDefault();
    state.fwView = load('fwView', 'occ') === 'ins' ? 'ins' : 'occ';
    // 4.3.3 merged the Sovereignty fights card into Conflicts: an old pick of that card opens its tab
    var cf = load('cfTab', null);
    state.cfTab = CF_TABS.indexOf(cf) >= 0 ? cf : toolWasCamp ? 'sov' : state.fwView;
    state.fwPer = load('fwPer', 'y') === 'w' ? 'w' : 'y';
    state.noLancer = !!load('noLancer', false);
    state.zoomInv = !!load('zoomInv', false);
    prep();
    canvas = $('map'); ctx = canvas.getContext('2d');
    gateRisk = window.WCGateRisk.create(sgInfo);
    initRouteView();
    bmInit();
    bindUi(); bindCanvas();
    $('lang').value = lang;
    applyStaticText();
    if (sl.want !== lang) { $('lang').value = sl.want; pickLang(sl.want); }   // its text was not loaded yet (web build)
    document.querySelectorAll('.layer').forEach(function (b) { b.setAttribute('aria-pressed', String(!!state.layers[b.dataset.layer])); });
    var ends = load('ends2', null);
    if (Array.isArray(ends)) { putEnd('start', ends[0]); putEnd('goal', ends[1]); }
    state.toThera = !!ends && ends[1] === THERA_ID;
    state.fromThera = !!ends && ends[0] === THERA_ID && !state.toThera;
    var cy = load('cyno', 0);
    state.cyno = byId[cy] != null ? byId[cy] : -1;
    var hidden = load('colorHide', []);
    state.hide = new Set(Array.isArray(hidden) ? hidden : []);
    var sv = load('stops', []);
    state.stops = (Array.isArray(sv) ? sv : []).map(function (id) { return byId[id]; }).filter(function (i) { return i != null; }).slice(0, MAX_STOPS);
    var via = load('capVia', null);
    state.capVia = via && ends && via.a === ends[0] && via.b === ends[1] && Array.isArray(via.via) ? via.via : [];
    state.capLaunch = via && state.capVia === via.via && byId[via.launch] != null ? via.launch : 0;
    applyUi();
    setMode(uiOff.has('mode:' + state.mode) ? firstMode() : state.mode, true);  // renderAll follows
    if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) setSheet(load('sheetFold', null) !== false);
    renderAll();
    resize();
    renderVersion();
    if (state.layers.agents) setTimeout(afEnsure, 2500);   // the saved agent search, drawn without opening its card
    document.querySelectorAll('.brand-mark, .brand-name').forEach(function (el) { el.addEventListener('click', function () { location.reload(); }); });
    initDownload();
    initHelp();
    // Give the visible map first access to the network and main thread.
    if (window.requestIdleCallback) window.requestIdleCallback(initCache, {timeout: 2500});
    else setTimeout(initCache, 500);
    initDraw();
    initPromo();
    initRail();
    initBar();
    initLook();
    initPvp();
    initPilotWatch();
    initMeManual();
    initSso();
    initOnePop();
    if (isDesktop && window.WC_VERSION) document.title = "Cat's Eye " + window.WC_VERSION;
    initViews();
    initActivity();
    initAssets();
    initAdmin();
    if (applyShare(location.hash) || adminHash()) clearHash();
    window.addEventListener('hashchange', function () { if (applyShare(location.hash) || adminHash()) clearHash(); });
    initNav();
    initUpd();
    setTimeout(checkUpdate, 4000);
    if (isDesktop) {
      window.wcDesktop.onEvent(function (ev) {
        if (ev.type === 'update') updates.progress(ev);
        if (ev.type === 'progress') { if (ev.stage === 'km') progress(ev.total ? 'rf.km' : 'rf.kmCount', ev.done, ev.total); else progress('rf.esi'); }
        if (ev.type === 'live') applyLive(ev.live);
      });
      window.wcDesktop.ready();
    }
    ['gatecamp', 'kills'].forEach(function (l) { var b = document.querySelector('.layer[data-layer="' + l + '"]'); if (b) b.hidden = !canRefresh(); });
    ['intelCard', 'liveCard', 'followCard'].forEach(function (id) { $(id).hidden = !canRefresh(); });   // need ESI and zKillboard
    if (canRefresh()) {
      try { localStorage.removeItem('wcmap:sgInfo'); } catch (e) { /* unused key from earlier versions */ }
      var hc = load('zHour', {});
      hourData = hc && typeof hc === 'object' ? hc : {};
      alertOn = load('bmAlert', false) === true;
      srvStart();
      if (!utilOn) {
        $('intelRun').addEventListener('click', function () { intelTake($('intelIn').value); });
        $('intelClear').addEventListener('click', function () { $('intelIn').value = ''; $('intelLinkMsg').textContent = ''; clearIntel(); });
        $('intelIn').addEventListener('input', clearIntel);
        $('intelLink').addEventListener('click', function () { intelLink(this); });
      }
      $('intelOut').addEventListener('click', function (e) { var o = e.target.closest('[data-opi]'); if (intelAct && intelAct.click(e.target)) return; if (e.target.closest('[data-risk-run]')) riskRun(); else if (o) opiGo(o); });
      $('bmAlert').addEventListener('change', function () { setAlert(this.checked); });
      renderBm();
      if (window.WCFeed) window.WCFeed.init({ keep: function (id) { var i = byId[id]; return i != null && campable(S[i]); },
        keepHs: function (id) { var i = byId[id]; return i != null && gankable(S[i]); },
        keepFw: function (id) { var i = byId[id]; return fwOn() && i != null && !!S[i].fwx; }, onChange: gcFeedSoon, background: liveBackground, wait: feedWait,
        all: liveRows, watch: function () { return followSet; },
        get: function (k) { return load(k, null); }, set: save });
      liveInit();
      feedReady = true;
      gcRun();
      setInterval(gcRun, CAMP_TTL);
      document.addEventListener('visibilitychange', gcRun);
      document.addEventListener('visibilitychange', gcShown);
      ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, feedInput, { passive: true, capture: true }); });
      initRefresh();
    }
    setInterval(function () { if (!document.hidden) renderFresh(); }, 15000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) renderFresh(); });
    // Expire cached danger and refresh the route even when there are no more kill events.
    setInterval(function () {
      if (document.hidden || !liveOn()) return;
      var f = feedState();
      if ((f.on || f.at) && Date.now() - gcFeedAt >= 15000) gcFeedSoon();
      else { renderLive(); renderFollow(); renderLivePop(); }
    }, 30000);
  }

  function boot() {
    var go = function (live) { start(window.WC_MAP, live || window.WC_LIVE); };
    if (window.WC_MAP && window.WC_LIVE) {
      if (isDesktop) window.wcDesktop.getLive().then(go, function () { go(null); });
      else go(null);
      return;
    }
    Promise.all(['map-static.json', 'map-live.json'].map(function (u) {
      return window.WCNet.fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
    })).then(function (d) { fromJson = true; start(d[0], d[1]); }).catch(function (e) {
      if (window.WCTheme && window.WCTheme.started) window.WCTheme.started();
      lang = startLang().now;
      $('measureNums').innerHTML = '<dd class="howto error">' + esc(t('loadFail', e.message)) + '</dd>';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
