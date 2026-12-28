/* Wormhole chain tab: systems joined by wormholes, kept on this device (localStorage wcmap:chain).
   Links come from logged-in characters' locations (a move between two systems with no stargate between them),
   from the probe scanner list pasted in, or by hand. Wormhole space data from data/wh.js (SDE), loaded on demand.
   Stored: {v: 1, n: [node], l: [link], g: {systemId: [signature]}, gt: {systemId: signatures changed}, d: {key: removed}}
     node {s: systemId, x, y, k: display name, st: statics text, h: 1 = home, lk: 1 = locked, c: colour tag '' or one of TAGS,
           t: added, u: changed}
     link {id, a, b: systemIds, w: type code, ws: 'a'|'b' side the code is seen on, z: size 0-4 or -1,
           m: mass 0 stable, 1 reduced, 2 critical, e: end-of-life mark time or 0, el: 1 EOL (under 4 h), 2 super EOL (under 1 h),
           end: optional imported expiry, t: first seen, sa, sb: signature ids, u: changed}
     node and link f: {group: changed} for the groups of fields (NODE_G, LINK_G) last changed before u, so two members who
           change different things on the same system or link both keep their change
   Positions snap to a GRID px grid (Alt while dragging moves freely); a drag on the empty board picks systems in a box.
     signature {i: 'ABC-123', k: kind, n: site name, p: signal %, t: first seen, x: closed at (only once closed)}
       a wormhole signature is closed 48 h after it was first seen, and a link's signatures when the link closes; closed ones
       stay in the list, marked, so the player still sees what was there. Any first seen 24 h ago or more that no link
       points at is offered for clearing (it may be gone); clearing is the player's choice
     d keys: 'n' + systemId, 'l' + lowId-highId; kept 48 h so a shared room does not bring removed parts back
   Shared rooms (app/draw.js): members who share send the whole chain; the newer side wins per group of fields and per
   signature list. Times are each device's own clock, so a member whose clock is far off is not merged and both are told.
   window.WCChain. */
(function (root) {
  'use strict';
  var NODE_W = 168, NODE_H = 54, GRID = 24, COL_W = 264, ROW_H = 72, PAD = 24, GAP_V = 24, ROW_V = 96, ROOM_X = 2400, ROOM_Y = 1600;
  var PASS_MAX = 40, MASS_VAR = 0.1;   // ships kept per link; a hole's total mass is its type's within ±10 %
  var UNDO_MAX = 10, UNDO_AGE = 48 * 3600 * 1000, UNDO_CHARS = 400000;   // the size cap leaves the browser's storage room for the chain itself   // undo steps kept: count, age, stored size
  var LOD1 = 0.85, LOD2 = 0.65;   // zoomed out below these: the second line keeps only its marks, then goes
  var POLL_MS = 10000, GAP_MS = 75000, KILLS_MS = 600000, MAX_NODES = 300, MAX_LINKS = 900, MAX_SIGS = 120;
  var SHARE_MS = 45000, SHARE_MAX = 120000, HERE_MS = 135000, HERE_MAX = 30, TOMB_MS = 48 * 3600000, TOMB_MAX = 4000, Z_MIN = 0.4, Z_MAX = 1.7;
  var Z_STEPS = [60, 70, 80, 90, 100, 110, 125, 150, 175, 200, 250];   // what the − and + buttons step through, as shown
  // board backgrounds: '' follows the theme; each other one is [colour, dot colour]
  var BGS = { '': null, gray: ['#34373b', 'rgba(255,255,255,.10)'], dark: ['#222427', 'rgba(255,255,255,.09)'], black: ['#0a0a0b', 'rgba(255,255,255,.09)'], navy: ['#0f1828', 'rgba(255,255,255,.09)'], light: ['#e4e6e9', 'rgba(0,0,0,.12)'] };
  var Z_BASE = 0.68;   // the scale shown as 100 %: systems at the size people found right; zoom itself stays the real scale
  var EOL_MS = 4 * 3600000, EOL2_MS = 3600000, LIFE_DEF_H = 48;   // no wormhole lives past 48 h; EOL goes within 4 h of being marked, super EOL within 1 h
  var SIG_OLD_MS = 24 * 3600000, SIG_WH_MS = LIFE_DEF_H * 3600000;   // a signature may be gone after 24 h; a wormhole's is closed after 48 h
  var SKEW_MS = 5 * 60000, FILE_MAX = 5e6;   // a room member's clock may be this far off; the largest chain file read
  var TAGS = ['b', 'g', 'y', 'r', 'p'];   // colour marks: blue safe, green friendly, yellow caution, red danger, violet other
  var CAPSULES = { 670: 1, 33328: 1 };
  var JUMP_HULLS = { 547: 1, 485: 1, 1538: 1, 5120: 1, 4594: 1, 659: 1, 30: 1, 898: 1, 902: 1, 883: 1 };
  var ESI = 'https://esi.evetech.net', DS = '?compatibility_date=2026-11-19';
  var SIZE_ABBR = ['S', 'M', 'L', 'XL', 'C'];
  var HUBS = [30000142, 30002187, 30002659, 30002510, 30002053];   // Jita, Amarr, Dodixie, Rens, Hek
  // probe scanner group and type words in the seven clients
  var KIND_WORDS = {
    wh: ['Wormhole', '웜홀', 'Червоточина', 'ワームホール', 'Wurmloch', 'Agujero de gusano', 'Trou de ver'],
    combat: ['Combat Site', '전투 사이트', 'Боевой район', '戦闘サイト', 'Kampfgebiet', 'Zona de combate', 'Site de combat'],
    relic: ['Relic Site', '유물 사이트', 'Археологический район', '遺物サイト', 'Reliktgebiet', 'Zona de reliquias', 'Site de reliques'],
    data: ['Data Site', '데이터 사이트', 'Информационный район', 'データサイト', 'Datengebiet', 'Zona de datos', 'Site de données'],
    gas: ['Gas Site', '가스 사이트', 'Газовый район', 'ガスサイト', 'Gasgebiet', 'Zona de gas', 'Site de collecte de gaz'],
    ore: ['Ore Site', '채광 사이트', 'Астероидный район', '鉱石サイト', 'Mineraliengebiet', 'Yacimiento de menas', 'Site de minerai']
  };
  var ANOMALY = ['Cosmic Anomaly', '코즈믹 어노말리', 'Космическая аномалия', '宇宙の特異点', 'Kosmische Anomalie', 'Anomalía cósmica', 'Anomalie cosmique'];
  var KINDS = ['wh', 'combat', 'relic', 'data', 'gas', 'ore'];
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];

  function snap(v) { return Math.max(0, Math.round(v / GRID) * GRID); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function low(s) { return String(s || '').trim().toLowerCase(); }

  // ---------- pure helpers (also used by the tests) ----------
  // ship size class a wormhole lets through, from its jump mass (kg): the map's EVE-Scout sizes
  function sizeOf(jumpMass) {
    if (!(jumpMass > 0)) return -1;
    return jumpMass <= 5e6 ? 0 : jumpMass <= 62e6 ? 1 : jumpMass <= 410e6 ? 2 : jumpMass <= 1e9 ? 3 : 4;
  }
  function kindOf(word) {
    var w = low(word);
    if (!w) return '';
    for (var k = 0; k < KINDS.length; k++) if (KIND_WORDS[KINDS[k]].some(function (x) { return low(x) === w; })) return KINDS[k];
    return '';
  }
  // where a system added by a right-click on the empty board goes: centred on the point, on the grid,
  // and moved down a row at a time while it would cover another system
  function spotAt(wx, wy, others) {
    var x = snap(wx - NODE_W / 2), y = snap(wy - NODE_H / 2);
    while ((others || []).some(function (o) { return Math.abs(o.x - x) < NODE_W && Math.abs(o.y - y) < NODE_H + 8; })) y += ROW_H;
    return { x: x, y: y };
  }
  // a right-click on the empty board: the right button also pans, so its menu opens only for a click that did not move.
  // Windows sends contextmenu after the button comes up, macOS and Linux when it goes down.
  // pan: the pan in progress or null; last: {t, moved} from the last right-button release; t: now in ms.
  // 'defer': wait for the button to come up; 'open': open now; 'skip': it was a drag, or a finger is panning
  function boardCtx(pan, last, t) {
    if (pan) return pan.right ? 'defer' : 'skip';
    if (last && t - last.t < 800 && last.moved) return 'skip';
    return 'open';
  }
  // probe scanner list (Ctrl+A, Ctrl+C): id, group, type, name, signal, distance; tabs, or runs of spaces after chat
  function parseSigs(text) {
    var out = [], seen = {};
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var m = /^\s*([A-Z]{3}-\d{3})\b(.*)$/.exec(line);
      if (!m || seen[m[1]]) return;
      var rest = m[2], cols = rest.indexOf('\t') >= 0 ? rest.split('\t') : rest.split(/\s{2,}/);
      cols = cols.map(function (c) { return c.trim(); });
      if (cols[0] === '') cols.shift();
      if (ANOMALY.some(function (a) { return low(a) === low(cols[0]); })) return;
      var pct = null;
      cols.forEach(function (c) { var p = /^(\d{1,3}(?:[.,]\d+)?)\s?%$/.exec(c); if (p) pct = parseFloat(p[1].replace(',', '.')); });
      var kind = kindOf(cols[1]), name = cols[2] && !/%$/.test(cols[2]) ? cols[2] : '';
      seen[m[1]] = 1;
      out.push({ i: m[1], k: kind, n: name.slice(0, 60), p: pct });
    });
    return out;
  }
  // a pasted list replaces the system's list: known ids keep their first-seen time and anything the new line lacks
  function mergeSigs(old, fresh, now) {
    var byId = {};
    (old || []).forEach(function (s) { byId[s.i] = s; });
    var added = 0, list = fresh.map(function (s) {
      var o = byId[s.i];
      if (!o) { added++; return { i: s.i, k: s.k, n: s.n, p: s.p, t: now }; }
      return { i: s.i, k: s.k || o.k, n: s.n || o.n, p: s.p != null ? s.p : o.p, t: o.t || now };
    });
    var keep = {};
    list.forEach(function (s) { keep[s.i] = 1; });
    var gone = (old || []).filter(function (s) { return !keep[s.i]; }).map(function (s) { return s.i; });
    return { list: list.slice(0, MAX_SIGS), added: added, gone: gone };
  }
  // a link has been open at least since it, or a signature it points at, was first seen (g: the chain's signatures)
  function foundAt(l, g) {
    var t = l.t;
    [[l.a, l.sa], [l.b, l.sb]].forEach(function (p) {
      if (p[1]) ((g || {})[p[0]] || []).forEach(function (s) { if (s.i === p[1] && s.t > 0 && s.t < t) t = s.t; });
    });
    return t;
  }
  // the signature ids links point at, by system
  function sigsInUse(links) {
    var u = {};
    links.forEach(function (l) {
      if (l.sa) (u[l.a] = u[l.a] || {})[l.sa] = 1;
      if (l.sb) (u[l.b] = u[l.b] || {})[l.sb] = 1;
    });
    return u;
  }
  // signatures that close now and when: a wormhole's 48 h after it was first seen, and the ones closing links point at,
  // when the link closed (its x, else at). Ones already closed are left as they are. {systemId: {id: closed at}}
  function closedSigs(g, closing, at) {
    var out = {}, by = {};
    (closing || []).forEach(function (l) {
      var x = l.x || at;
      if (l.sa) (by[l.a] = by[l.a] || {})[l.sa] = x;
      if (l.sb) (by[l.b] = by[l.b] || {})[l.sb] = x;
    });
    Object.keys(g || {}).forEach(function (k) {
      (g[k] || []).forEach(function (s) {
        if (s.x) return;
        var x = by[k] && by[k][s.i] ? by[k][s.i] : s.k === 'wh' && at - s.t >= SIG_WH_MS ? s.t + SIG_WH_MS : 0;
        if (x) (out[k] = out[k] || {})[s.i] = x;
      });
    });
    return out;
  }
  // marks the signatures closed in place (they stay in the list) and gives the keys whose list changed
  function markClosed(g, m) {
    return Object.keys(m).filter(function (k) {
      var hit = false;
      if (g[k]) g[k] = g[k].map(function (s) {
        if (s.x || !m[k][s.i]) return s;
        hit = true;
        var o = {}; Object.keys(s).forEach(function (f) { o[f] = s[f]; }); o.x = m[k][s.i];
        return o;
      });
      return hit;
    });
  }
  // signatures first seen 24 h ago or more that no link points at and not known to be closed: they may be gone, so the
  // board offers to clear them (closed ones are kept as history). {systemId: [ids]}; only: one system
  function oldSigs(g, links, at, only) {
    var out = {}, use = sigsInUse(links || []);
    Object.keys(g || {}).forEach(function (k) {
      if (only != null && String(only) !== k) return;
      var ids = (g[k] || []).filter(function (s) { return !s.x && at - s.t >= SIG_OLD_MS && !(use[k] && use[k][s.i]); }).map(function (s) { return s.i; });
      if (ids.length) out[k] = ids;
    });
    return out;
  }
  function countIds(m) { return Object.keys(m).reduce(function (a, k) { return a + m[k].length; }, 0); }
  // takes the listed signatures out of g and gives the keys whose list changed. A list left empty stays (as []) with its time,
  // so a shared room does not bring the old list back from a member who has not cleared it.
  function dropSigs(g, m) {
    return Object.keys(m).filter(function (k) {
      if (!g[k]) return false;
      var rest = g[k].filter(function (s) { return m[k].indexOf(s.i) < 0; });
      if (rest.length === g[k].length) return false;
      g[k] = rest;
      return true;
    });
  }
  // tree layout from the home system: one column per wormhole jump, leaves one row each, parents centred on their children
  // vert: rows by depth and the leaves side by side, for a board taller than wide (phones)
  function layout(nodes, links, home, vert) {
    var nb = {}, pos = {}, seen = {}, row = 0;
    nodes.forEach(function (n) { nb[n.s] = []; });
    links.slice().sort(function (x, y) { return (x.t || 0) - (y.t || 0); }).forEach(function (l) {
      if (nb[l.a] && nb[l.b]) { nb[l.a].push(l.b); nb[l.b].push(l.a); }
    });
    function tree(top) {
      var kids = {}, q = [top];
      seen[top] = 1;
      while (q.length) {
        var u = q.shift();
        kids[u] = [];
        nb[u].forEach(function (v) { if (!seen[v]) { seen[v] = 1; kids[u].push(v); q.push(v); } });
      }
      return kids;
    }
    function place(id, depth, kids) {
      var ys = kids[id].map(function (k) { return place(k, depth + 1, kids); });
      var y = ys.length ? (ys[0] + ys[ys.length - 1]) / 2 : row++;
      pos[id] = vert ? { x: snap(PAD + y * (NODE_W + GAP_V)), y: PAD + depth * ROW_V } : { x: PAD + depth * COL_W, y: snap(PAD + y * ROW_H) };
      return y;
    }
    [home].concat(nodes.map(function (n) { return n.s; })).forEach(function (id) {
      if (!id || !nb[id] || seen[id]) return;
      place(id, 0, tree(id));
      row += 0.5;
    });
    return pos;
  }
  // a move a character made between two polls is a wormhole jump when no stargate joins the two systems and
  // nothing else explains it: docked on arrival (clone jump, pod death), a jump drive hull, or a changed ship
  function isWormholeMove(prev, cur, o) {
    if (!prev || !cur || prev.sys === cur.sys || !prev.sys || !cur.sys) return false;
    if (cur.at - prev.at > GAP_MS) return false;
    if (cur.docked) return false;
    if (o.gate(prev.sys, cur.sys)) return false;
    var jPrev = o.jspace(prev.sys), jCur = o.jspace(cur.sys);
    if (jPrev || jCur) return true;
    if (prev.ship !== cur.ship || CAPSULES[cur.ship]) return false;
    if (JUMP_HULLS[o.group(cur.ship)]) return false;
    return !!o.inChain(prev.sys);
  }

  // ---------- state ----------
  var api = null, built = false, shown = false, wh = null, whReq = null, whById = {}, whTypes = {};
  var ch = { n: [], l: [], g: {} };
  var sel = null, connectFrom = 0, drag = null, pan = null, lastRight = null, press = 0, menuFor = null, pts = {}, pinch = null, zoom = Z_BASE, worldW = 0, worldH = 0;
  var multi = [], box = null, spaceDown = false, undos = [], tickTimer = 0;   // multi: systems picked together (two or more)
  var dict = function () { return Object.create(null); };   // lists by a room member's id, which comes from outside
  var share = { on: false, timer: 0, beat: 0, seen: dict(), wait: dict(), skew: dict(), cut: dict(), offer: '' };
  var look = { grid: true, bg: '' };   // the board: grid dots, background colour
  var others = dict(), lastWhere = '', panelTab = 'base';   // others: room members' characters by member, {who, at, w: [{i, n, s, t}]}
  var chars = {}, pollTimer = 0, autoOn = true, kills = { at: 0, k: {}, j: {} }, killReq = null;
  var subs = [];

  function now() { return Date.now(); }
  // Objects from JSON need not even have a callable toString.
  function num(v) { return (typeof v === 'number' || typeof v === 'string') && isFinite(v) ? +v : NaN; }
  function str(v) { return typeof v === 'string' ? v : ''; }
  function flag(v) { return v === true || num(v) === 1 ? 1 : 0; }
  // a stored or imported chain, keeping only well-formed systems, links and signatures
  function clean(v) {
    if (!v || v.v !== 1 || !Array.isArray(v.n) || !Array.isArray(v.l)) return null;
    var have = {}, n = [];
    v.n.forEach(function (x) {
      if (!x || typeof x.s !== 'number' || !isFinite(x.s) || !(x.s > 0) || x.s % 1 || have[x.s] || !isFinite(num(x.x)) || !isFinite(num(x.y))) return;
      have[x.s] = 1;
      n.push({ s: x.s, x: snap(Math.min(20000, num(x.x))), y: snap(Math.min(20000, num(x.y))), k: str(x.k).slice(0, 24),
        st: str(x.st).slice(0, 40), h: flag(x.h), lk: flag(x.lk), c: TAGS.indexOf(x.c) >= 0 ? x.c : '', t: num(x.t) || now(), u: num(x.u) || num(x.t) || now() });
      cleanTimes(n[n.length - 1], x.f, NODE_G);
    });
    var l = [], ids = {}, pairs = {};
    v.l.forEach(function (x) {
      if (!x || typeof x.id !== 'string' || typeof x.a !== 'number' || typeof x.b !== 'number' || !have[x.a] || !have[x.b] || x.a === x.b) return;
      var id = x.id.slice(0, 20), pk = pairKey(x.a, x.b);
      if (pairs[pk]) { addPasses(pairs[pk], cleanPasses(x.p)); return; }   // two systems have one link between them
      if (ids[id] || l.length >= MAX_LINKS) return;
      ids[id] = 1;
      l.push(pairs[pk] = { id: id, a: x.a, b: x.b, w: /^[A-Z]\d{3}$/.test(str(x.w)) ? x.w : '', ws: x.ws === 'b' ? 'b' : 'a',
        z: [0, 1, 2, 3, 4].indexOf(x.z) >= 0 ? x.z : -1, m: [0, 1, 2].indexOf(x.m) >= 0 ? x.m : 0, e: num(x.e) || 0, el: num(x.e) ? (x.el === 2 ? 2 : 1) : 0, t: num(x.t) || now(),
        sa: /^[A-Z]{3}-\d{3}$/.test(str(x.sa)) ? x.sa : '', sb: /^[A-Z]{3}-\d{3}$/.test(str(x.sb)) ? x.sb : '', by: x.by === 'auto' ? 'auto' : 'hand',
        ba: flag(x.ba), bb: flag(x.bb), p: cleanPasses(x.p), u: num(x.u) || num(x.t) || now() });
      if (num(x.end) > 0) pairs[pk].end = +x.end;
      cleanTimes(pairs[pk], x.f, LINK_G);
    });
    var g = {};
    if (v.g && typeof v.g === 'object') Object.keys(v.g).forEach(function (k) {
      if (have[k] !== 1 || !Array.isArray(v.g[k])) return;
      g[k] = v.g[k].filter(function (s) { return s && /^[A-Z]{3}-\d{3}$/.test(str(s.i)); }).slice(0, MAX_SIGS)
        .map(function (s) {
          var o = { i: s.i, k: KINDS.indexOf(s.k) >= 0 ? s.k : '', n: str(s.n).slice(0, 60), p: typeof s.p === 'number' && isFinite(s.p) ? s.p : null, t: num(s.t) || now() };
          if (num(s.x) > 0) o.x = num(s.x);
          return o;
        });
    });
    var gt = {}, d = {}, old = now() - TOMB_MS;
    if (v.gt && typeof v.gt === 'object') Object.keys(v.gt).forEach(function (k) { if (Array.isArray(g[k]) && num(v.gt[k]) > 0) gt[k] = num(v.gt[k]); });
    if (v.d && typeof v.d === 'object') Object.keys(v.d).slice(0, TOMB_MAX).forEach(function (k) { if (/^(n\d+|l\d+-\d+)$/.test(k) && num(v.d[k]) > old) d[k] = num(v.d[k]); });
    return { n: n, l: l, g: g, gt: gt, d: d };
  }
  // a chain read from a file: at most MAX_NODES systems, and no time later than now, which would keep a link open
  // for ever and win over every later edit
  function fromFile(v) {
    var c = clean(v), t = now();
    if (!c) return null;
    c.over = Math.max(0, c.n.length - MAX_NODES);
    if (c.over) {
      var keep = {};
      c.n = c.n.filter(function (n) { return n.h; }).concat(c.n.filter(function (n) { return !n.h; })).slice(0, MAX_NODES);
      c.n.forEach(function (n) { keep[n.s] = 1; });
      c.l = c.l.filter(function (l) { return keep[l.a] && keep[l.b]; });
      Object.keys(c.g).forEach(function (k) { if (!keep[k]) { delete c.g[k]; delete c.gt[k]; } });
    }
    return capTimes(c, t);
  }
  // no time later than t: a clock that was ahead when the chain was changed
  function capTimes(c, t) {
    var cap = function (o, f) { if (o[f] > t) o[f] = t; };
    c.n.concat(c.l).forEach(function (x) { cap(x, 't'); cap(x, 'u'); if (x.e) cap(x, 'e'); if (x.f) Object.keys(x.f).forEach(function (g) { cap(x.f, g); }); });
    Object.keys(c.g).forEach(function (k) { c.g[k].forEach(function (x) { cap(x, 't'); if (x.x) cap(x, 'x'); }); if (c.gt[k]) cap(c.gt, k); });
    Object.keys(c.d).forEach(function (k) { cap(c.d, k); });
    return c;
  }
  // a room member's chain: nothing in it may be later than the clocks may differ. An edit or a removal dated years ahead
  // would win over everyone's for good, and passes dated ahead would push out the real ones
  function fromRoom(v, at) {
    var c = clean(v), top = at + SKEW_MS;
    if (!c) return null;
    c.l.forEach(function (l) { l.p = l.p.filter(function (x) { return x.t <= top; }); });
    return capTimes(c, top);
  }
  // the ships my characters (or the room's) took through a link: {t: when, f: from system, s: ship type, k: hull mass kg, n: who}
  function cleanPasses(p) {
    if (!Array.isArray(p)) return [];
    var seen = {};
    return p.filter(function (x) {
      if (!x || !(num(x.t) > 0) || typeof x.f !== 'number') return false;
      var k = passKey(x);
      if (seen[k]) return false;
      return (seen[k] = 1);
    }).map(function (x) {
      return { t: num(x.t), f: x.f, s: Math.max(0, Math.floor(num(x.s)) || 0), k: Math.min(1e10, Math.max(0, num(x.k) || 0)), n: str(x.n).slice(0, 40) };
    }).sort(function (a, b) { return a.t - b.t; }).slice(-PASS_MAX);
  }
  var ANON = /^#\d+$/;
  function passKey(x) { return Math.round(num(x.t) / 1000) + '|' + (num(x.s) || 0) + '|' + str(x.n); }
  // another list of passes into the link's own; true when one was new
  // a pass from an exported file has a number for a name (unnamed): it is the same jump as one here at that second in
  // that ship, so its mass is not counted twice
  function addPasses(l, more) {
    var mine = l.p || [], keys = {}, add = [];
    mine.forEach(function (x) { keys[passKey(x)] = 1; });
    var fresh = (more || []).filter(function (x) { var k = passKey(x); return keys[k] ? false : (keys[k] = 1); });
    if (!fresh.length) return false;
    var theirs = {};
    more.forEach(function (x) { theirs[passKey(x)] = 1; });
    var open = mine.filter(function (x) { return !theirs[passKey(x)]; });   // mine that nothing of theirs matches by name
    fresh.forEach(function (x) {
      for (var i = 0; i < open.length; i++) {
        if (sameJump(open[i], x) && (ANON.test(x.n) || ANON.test(open[i].n))) { open.splice(i, 1); return; }
      }
      add.push(x);
    });
    if (!add.length) return false;
    l.p = cleanPasses(mine.concat(add));
    return true;
  }
  function sameJump(x, y) { return Math.round(x.t / 1000) === Math.round(y.t / 1000) && x.s === y.s && x.f === y.f; }
  function passedKg(l) { return (l.p || []).reduce(function (a, x) { return a + (x.k || 0); }, 0); }
  // what the passed mass says for certain: a hole's total is its type's ±10 %, so it is reduced (half gone) once the
  // passes reach half of the most it could be, critical once they reach 90 % of that. 0: nothing certain yet.
  // Holes that grow their mass back are left to the hand.
  function massBy(kg, tp) {
    if (!tp || !tp.mass || tp.regen || !(kg > 0)) return 0;
    var top = tp.mass * (1 + MASS_VAR);
    return kg >= Math.round(top * 0.9) ? 2 : kg >= Math.round(top * 0.5) ? 1 : 0;
  }
  // what may be left of a hole: {lo, hi, sure, unseen} in kg, or null when the type is unknown or grows its mass back.
  // The state seen in space bounds it: over half left, reduced under half, critical under a tenth. sure: what is left even
  // when others jumped too; unseen: the passes known here cannot explain the state, so others did
  function massLeft(l, tp) {
    if (!tp || !tp.mass || tp.regen) return null;
    var kg = passedKg(l), low = tp.mass * (1 - MASS_VAR), top = tp.mass * (1 + MASS_VAR), floor = low * [0.5, 0.1, 0][l.m || 0];
    var unseen = l.m === 2 ? kg < low * 0.9 : l.m === 1 ? kg < low * 0.5 : false;
    var hi = Math.max(0, Math.min(top - kg, top * [1, 0.5, 0.1][l.m || 0]));
    var lo = Math.min(hi, unseen ? floor : Math.max(0, low - kg));
    return { lo: lo, hi: hi, sure: Math.min(lo, floor), unseen: unseen };
  }
  // a ship of this hull mass against it: 'big' does not fit, 'shut' closes the hole, 'may' may close it, 'back' may close
  // it on the way back, 'ok' leaves it open there and back, '' not known. Hull mass only: a running propulsion module adds more
  function shipFit(kg, tp, left) {
    if (!(kg > 0) || !tp) return '';
    if (tp.jump && kg > tp.jump) return 'big';
    if (!left) return '';
    return kg >= left.hi ? 'shut' : kg >= left.sure ? 'may' : kg * 2 >= left.sure ? 'back' : 'ok';
  }
  // semi-automatic: the passes only ever move the state up; a hand can set it to anything
  function autoMass(l) {
    var m = massBy(passedKg(l), whTypes[l.w]);
    if (m > (l.m || 0)) { l.m = m; return true; }
    return false;
  }
  function empty() { return { n: [], l: [], g: {}, gt: {}, d: {} }; }
  var saved = null, saveFailed = false, storageTimer = 0;
  // Read the original text so a broken record can be kept even when JSON.parse fails.
  function readChain() {
    var raw, c;
    try { raw = localStorage.getItem('wcmap:chain'); } catch (e) { return false; }
    if (raw === saved) return null;
    if (raw != null) {
      try { c = clean(JSON.parse(raw)); } catch (e) { /* unreadable */ }
      if (!c) {
        try {
          if (localStorage.getItem('wcmap:chainBad') == null) localStorage.setItem('wcmap:chainBad', raw);
        } catch (e) { return false; }   // leave the only copy in place
      }
    }
    saved = raw;
    return c ? capTimes(c, now()) : null;
  }
  function load() { return readChain() || empty(); }
  // what changed since the last store gets the time now, what went away a removal mark
  function pairKey(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
  // positions stay on each device: a phone arranges top to bottom, a desktop left to right
  var NODE_G = { k: ['k'], st: ['st'], h: ['h'], lk: ['lk'], c: ['c'] };
  var LINK_G = { w: ['w', 'ws', 'z'], m: ['m'], e: ['e', 'el', 'end'], s: ['sa', 'sb'], b: ['ba', 'bb'] };   // each group is changed together
  function groupVal(x, G, g) { return G[g].map(function (f) { return x[f] || 0; }).join('|'); }
  function groupVals(x, G) { var o = {}; Object.keys(G).forEach(function (g) { o[g] = groupVal(x, G, g); }); return o; }
  function groupTime(x, g) { return (x.f && x.f[g]) || x.u || x.t || 0; }
  // x's groups with their own times: only the ones older than x.u are written down
  function setTimes(x, G, u, time) {
    var f = {}, n = 0;
    Object.keys(G).forEach(function (g) { var t = time(g); if (t > 0 && t < u) { f[g] = t; n++; } });
    x.u = u;
    if (n) x.f = f; else delete x.f;
  }
  function cleanTimes(x, f, G) { if (f && typeof f === 'object') setTimes(x, G, x.u, function (g) { return num(f[g]) || x.u; }); }
  // x changed at t; was: its groups' values before (undefined: new here)
  function touch(x, G, was, t) {
    if (!was) { x.u = t; delete x.f; return; }
    var old = {}, cur = groupVals(x, G);
    Object.keys(G).forEach(function (g) { old[g] = cur[g] === was[g] ? groupTime(x, g) : t; });
    setTimes(x, G, t, function (g) { return old[g]; });
  }
  // y's newer groups into x (y as it is seen from x's side); true when a value changed. A tie goes to the larger value,
  // so two devices that changed the same thing in the same moment still end up the same
  function takeGroups(x, y, G) {
    var hit = false, at = {}, u = Math.max(x.u || 0, y.u || 0);
    Object.keys(G).forEach(function (g) {
      var a = groupTime(x, g), b = groupTime(y, g), va = groupVal(x, G, g), vb = groupVal(y, G, g);
      at[g] = Math.max(a, b);
      if (va === vb || b < a || (b === a && vb < va)) return;
      G[g].forEach(function (f) { x[f] = y[f]; });
      hit = true;
    });
    setTimes(x, G, u, function (g) { return at[g]; });
    return hit;
  }
  // two members can each pick a home at once: the later pick stays, the same one on every device
  function oneHome(c) {
    var hs = c.n.filter(function (n) { return n.h; });
    if (hs.length < 2) return;
    hs.sort(function (a, b) { return groupTime(b, 'h') - groupTime(a, 'h') || b.s - a.s; });
    var at = groupTime(hs[0], 'h');
    hs.slice(1).forEach(function (n) {
      var old = {};
      Object.keys(NODE_G).forEach(function (g) { old[g] = g === 'h' ? at : groupTime(n, g); });
      n.h = 0;
      setTimes(n, NODE_G, Math.max(n.u, at), function (g) { return old[g]; });
    });
  }
  function flipped(l) {
    return { a: l.b, b: l.a, w: l.w, ws: l.ws === 'a' ? 'b' : 'a', z: l.z, m: l.m, e: l.e, el: l.el, end: l.end, sa: l.sb, sb: l.sa, ba: l.bb, bb: l.ba, u: l.u, t: l.t, f: l.f };
  }
  function nodeSig(n) { return [n.k, n.st, n.h, n.lk, n.c || ''].join('|'); }
  function linkSig(l) {
    var f = l.a < l.b;
    return [l.w, (l.ws === 'a') === f ? 0 : 1, l.z, l.m, l.e, l.el || 0, l.end || 0, f ? l.sa : l.sb, f ? l.sb : l.sa, (f ? l.ba : l.bb) ? 1 : 0, (f ? l.bb : l.ba) ? 1 : 0, (l.p || []).length + ':' + ((l.p || []).length ? l.p[l.p.length - 1].t : 0)].join('|');
  }
  function sigsOf(c) {
    var o = { n: {}, l: {}, g: {}, nv: {}, lv: {}, pos: {} };
    c.n.forEach(function (n) { o.pos[n.s] = n.x + ',' + n.y; o.n[n.s] = nodeSig(n); o.nv[n.s] = groupVals(n, NODE_G); });
    c.l.forEach(function (l) { var k = pairKey(l.a, l.b); o.l[k] = linkSig(l); o.lv[k] = groupVals(l.a < l.b ? l : flipped(l), LINK_G); });
    Object.keys(c.g).forEach(function (k) { o.g[k] = JSON.stringify(c.g[k]); });
    return o;
  }
  var last = null;
  function stamp(remote) {
    var t = now(), cur = sigsOf(ch);
    if (last) {
      ch.n.forEach(function (n) { if (last.n[n.s] !== cur.n[n.s] && !(remote && remote.d['n' + n.s] >= n.u)) touch(n, NODE_G, last.nv[n.s], t); });
      ch.l.forEach(function (l) {
        var k = pairKey(l.a, l.b), was = last.lv[k];
        if (last.l[k] === cur.l[k] || (remote && remote.d['l' + k] >= l.u)) return;
        if (l.a < l.b) { touch(l, LINK_G, was, t); return; }
        var o = flipped(l);
        touch(o, LINK_G, was, t);
        l.u = o.u; if (o.f) l.f = o.f; else delete l.f;
      });
      Object.keys(cur.g).forEach(function (k) { if (last.g[k] !== cur.g[k]) ch.gt[k] = t; });
      Object.keys(last.n).forEach(function (k) { if (!(k in cur.n)) ch.d['n' + k] = t; });
      Object.keys(last.l).forEach(function (k) { if (!(k in cur.l)) ch.d['l' + k] = t; });
    }
    Object.keys(ch.gt).forEach(function (k) { if (!ch.g[k]) delete ch.gt[k]; });
    Object.keys(ch.d).forEach(function (k) { if (ch.d[k] < t - TOMB_MS) delete ch.d[k]; });
    if (undoOpen) { undoOpen.e = t; undoOpen = null; api.save('chainUndo', undos); }   // when the step just kept took effect
    last = cur;
  }
  function saveWarning() {
    if (built) $('chSaveWarn').textContent = saveFailed ? api.t('ch.saveFail') : '';
  }
  function notify() {
    subs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } });
  }
  // Tabs share a layout. Keep a move made here since the previous snapshot.
  function takeStored(r, before) {
    var pos = {};
    r.n.forEach(function (n) { pos[n.s] = n; });
    ch.n.forEach(function (n) {
      var p = pos[n.s];
      if (p && !saveFailed && before.pos[n.s] === n.x + ',' + n.y) { n.x = p.x; n.y = p.y; }
    });
    mergeChain(ch, r);
    // Both tabs can add a system at the same empty spot.
    ch.n.forEach(function (n) {
      if (!n.fresh) return;
      delete n.fresh;
      if (ch.n.some(function (o) { return !pos[o.s] && o.x === n.x && o.y === n.y; })) {
        n.y = spotAt(n.x + NODE_W / 2, n.y + NODE_H / 2, ch.n).y;
      }
    });
    last = sigsOf(ch);
  }
  function storage() {
    clearTimeout(storageTimer);
    if (share.on) return;
    var ae = document.activeElement;
    if (drag || pan || box || pinch || (ae && /^(chNick|chSt|chSigIn|chType|chSize|chSa|chSb)$/.test(ae.id))) {
      storageTimer = setTimeout(storage, 200);
      return;
    }
    var r = readChain();
    if (!r) return;
    takeStored(r, last);
    notify();
    render();
  }
  // merged: true after taking in a shared chain, which is saved as it is and not sent on again
  function store(merged) {
    var before = last, r = !share.on && !merged ? readChain() : null;
    if (merged) last = sigsOf(ch); else stamp(r);
    if (r) takeStored(r, before);
    var value = { v: 1, n: ch.n, l: ch.l, g: ch.g, gt: ch.gt, d: ch.d };
    saveFailed = r === false || api.save('chain', value) === false;
    if (!saveFailed) saved = JSON.stringify(value);
    saveWarning();
    notify();
    if (r && built && !drag) render();
    if (!merged) shareSoon();
  }
  // another member's chain into c (both as clean() gives them); true when c changed
  function mergeChain(c, r) {
    var changed = false, byN = {}, byL = {}, marks = Object.keys(c.d).length;
    c.n.forEach(function (n) { byN[n.s] = n; });
    c.l.forEach(function (l) { byL[pairKey(l.a, l.b)] = l; });
    Object.keys(r.d).forEach(function (k) {
      if ((c.d[k] || 0) >= r.d[k]) return;
      if (!c.d[k] && ++marks > TOMB_MAX) return;
      c.d[k] = r.d[k];
      var key = k.slice(1), x = k[0] === 'n' ? byN[key] : byL[key];
      if (!x || x.u > r.d[k]) return;
      if (k[0] === 'n') { c.n.splice(c.n.indexOf(x), 1); delete byN[key]; delete c.g[key]; delete c.gt[key]; }
      else { c.l.splice(c.l.indexOf(x), 1); delete byL[key]; }
      changed = true;
    });
    var kept = c.l.filter(function (l) { return byN[l.a] && byN[l.b]; });
    if (kept.length !== c.l.length) { c.l.splice(0, c.l.length); [].push.apply(c.l, kept); changed = true; }
    r.n.forEach(function (x) {
      if ((c.d['n' + x.s] || 0) >= x.u) return;
      var n = byN[x.s];
      if (!n) { if (c.n.length >= MAX_NODES) return; n = byN[x.s] = { s: x.s, x: x.x, y: x.y, t: x.t, fresh: 1 }; c.n.push(n); }
      else { if (takeGroups(n, x, NODE_G)) changed = true; n.t = Math.min(n.t, x.t); return; }
      n.k = x.k; n.st = x.st; n.h = x.h; n.lk = x.lk; n.c = x.c || ''; n.u = x.u; n.t = Math.min(n.t, x.t);
      if (x.f) n.f = x.f;
      changed = true;
    });
    r.l.forEach(function (x) {
      var k = pairKey(x.a, x.b);
      if ((c.d['l' + k] || 0) >= x.u || !byN[x.a] || !byN[x.b]) return;
      var l = byL[k];
      if (!l) {
        if (c.l.length >= MAX_LINKS) return;
        l = byL[k] = { id: c.l.some(function (o) { return o.id === x.id; }) ? rid() : x.id, a: x.a, b: x.b, by: x.by, t: x.t, p: [] };
        c.l.push(l);
      } else {
        // the ships through a link add up from everyone, whoever changed the link last
        var more = addPasses(l, x.p);
        if (takeGroups(l, l.a !== x.a ? flipped(x) : x, LINK_G)) changed = true;
        if (more) { autoMass(l); changed = true; }
        l.t = Math.min(l.t, x.t);
        return;
      }
      l.w = x.w; l.ws = x.ws; l.z = x.z; l.m = x.m; l.e = x.e; l.el = x.e ? x.el || 1 : 0;
      if (x.end) l.end = x.end;
      l.sa = x.sa; l.sb = x.sb; l.ba = x.ba ? 1 : 0; l.bb = x.bb ? 1 : 0;
      if (addPasses(l, x.p)) autoMass(l);
      l.u = x.u; l.t = Math.min(l.t, x.t);
      if (x.f) l.f = x.f;
      changed = true;
    });
    Object.keys(r.g).forEach(function (k) {
      if (!byN[k]) return;
      var mine = c.g[k] || [], rt = r.gt[k] || 0, ct = c.gt[k] || 0;
      var newer = rt > ct || (rt === ct && JSON.stringify(r.g[k]) > JSON.stringify(mine));
      var list = newer ? fillSigs(r.g[k], mine) : fillSigs(mine, r.g[k]);
      if (newer && rt) c.gt[k] = rt;
      if (!newer && !c.g[k]) return;
      if (JSON.stringify(list) === JSON.stringify(mine) && c.g[k]) return;
      c.g[k] = list;
      changed = true;
    });
    oneHome(c);
    return changed;
  }
  // the newer list decides which signatures there are; what it does not know yet about one (kind, name) comes from the other
  function fillSigs(list, from) {
    var by = {};
    from.forEach(function (s) { by[s.i] = s; });
    return list.map(function (s) {
      var o = by[s.i];
      if (!o || s.x || (s.k && s.n) || (s.k && o.k && s.k !== o.k)) return s;
      var k = s.k || o.k, n = s.n || o.n;
      if (k === s.k && n === s.n) return s;
      return Object.assign({}, s, { k: k, n: n, p: s.p == null ? o.p : o.p == null ? s.p : Math.max(s.p, o.p), t: Math.min(s.t, o.t) });
    });
  }
  // the links a ship of this size fits through, by system; a link of unknown size only counts for the smallest ships (minSize 0)
  function linkMap(c, minSize) {
    var adj = {};
    c.l.forEach(function (l) {
      if (!(l.z >= minSize || (l.z < 0 && !minSize))) return;
      (adj[l.a] = adj[l.a] || []).push(l); (adj[l.b] = adj[l.b] || []).push(l);
    });
    return adj;
  }
  // every system reached from one through wormhole space only (a k-space system ends the way), fewest wormholes first:
  // {a, b, n: wormhole jumps, z: smallest size on the way (-1 when one is unknown), via: wormhole space systems between,
  // sa, sb: signatures to warp to at a and b, m: worst mass state and e: worst end-of-life state on the way,
  // pts: [[system, signature back toward a, signature on toward b]...]}
  function waysFrom(adj, id) {
    var info = {}, q = [id], out = [];
    info[id] = { n: 0, z: 4, pts: [[id, '', '']], m: 0, e: 0 };
    for (var h = 0; h < q.length; h++) {
      var u = q[h], iu = info[u];
      (adj[u] || []).forEach(function (l) {
        var v = l.a === u ? l.b : l.a, p = iu.pts[iu.n];
        if (info[v]) return;
        var iv = info[v] = { n: iu.n + 1, z: iu.z < 0 || l.z < 0 ? -1 : Math.min(iu.z, l.z), m: Math.max(iu.m, l.m || 0), e: Math.max(iu.e, l.e ? l.el || 1 : 0),
          pts: iu.pts.slice(0, -1).concat([[u, p[1], l.a === u ? l.sa : l.sb], [v, l.a === v ? l.sa : l.sb, '']]) };
        if (isJ(v)) q.push(v);
        out.push({ a: id, b: v, n: iv.n, z: iv.z, via: iv.pts.slice(1, -1).map(function (x) { return x[0]; }), sa: iv.pts[0][2], sb: iv.pts[iv.n][1], m: iv.m, e: iv.e, pts: iv.pts });
      });
    }
    return out;
  }
  // k-space systems joined through the chain, each pair once
  function tunnelsOf(c, minSize) {
    var out = [], adj = linkMap(c, minSize);
    c.n.forEach(function (st) {
      if (!isJ(st.s) && adj[st.s]) waysFrom(adj, st.s).forEach(function (w) { if (!isJ(w.b) && w.b > st.s) out.push(w); });
    });
    return out;
  }
  function node(id) { for (var i = 0; i < ch.n.length; i++) if (ch.n[i].s === id) return ch.n[i]; return null; }
  function link(id) { for (var i = 0; i < ch.l.length; i++) if (ch.l[i].id === id) return ch.l[i]; return null; }
  function linkBetween(a, b) { for (var i = 0; i < ch.l.length; i++) { var l = ch.l[i]; if ((l.a === a && l.b === b) || (l.a === b && l.b === a)) return l; } return null; }
  function linksOf(id) { return ch.l.filter(function (l) { return l.a === id || l.b === id; }); }
  function other(l, id) { return l.a === id ? l.b : l.a; }
  function home() { var h = ch.n.filter(function (n) { return n.h; })[0]; return h ? h.s : ch.n.length ? ch.n[0].s : 0; }
  function rid() { return now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // ---------- systems ----------
  function isJ(id) { return +id >= 31000000 && +id < 32000000; }
  function whInfo(id) { return whById[id] || null; }
  function langIdx() { return Math.max(0, LANGS.indexOf(api.nameLang ? api.nameLang() : api.lang())); }
  function sysName(id) {
    if (isJ(id)) { var w = whInfo(id); if (!w) return 'J' + (id - 31000000); return typeof w.n === 'string' ? w.n : w.n[langIdx()] || w.n[1]; }
    var k = api.sysInfo(id);
    return k ? k.name : String(id);
  }
  // the name a chain gives a system (renamed by its users), else the game's
  function label(id) { var n = node(id); return n && n.k ? n.k : sysName(id); }
  function effectId(id) { var w = whInfo(id); return w && w.e >= 0 && wh.e[w.e] ? wh.e[w.e][0] : 0; }
  // {c: css class, b: badge text, tip}
  function clsOf(id) {
    var t = api.t;
    if (isJ(id)) {
      var w = whInfo(id), c = w ? w.c : 0;
      if (c >= 1 && c <= 6) return { c: 'c' + c, b: 'C' + c, tip: t('ch.cls.c', c) };
      if (c === 12) return { c: 'thera', b: 'T', tip: sysName(id) };
      if (c === 13) return { c: 'c13', b: 'C13', tip: t('ch.cls.c13') };
      if (c >= 14 && c <= 18) return { c: 'drift', b: 'D', tip: t('ch.cls.drift') };
      return { c: 'unk', b: '?', tip: '' };
    }
    var k = api.sysInfo(id);
    if (!k) return { c: 'unk', b: '?', tip: '' };
    if (k.poch) return { c: 'poch', b: 'P', tip: t('ch.cls.poch') };
    return k.cls === 'H' ? { c: 'hs', b: 'H', tip: t('ch.cls.hs') } : k.cls === 'L' ? { c: 'ls', b: 'L', tip: t('ch.cls.ls') } : { c: 'ns', b: '0.0', tip: t('ch.cls.ns') };
  }
  // a destination class as a badge: {c: css class, b: text}
  function destBadge(c) {
    return c >= 1 && c <= 6 ? { c: 'c' + c, b: 'C' + c } : c === 7 ? { c: 'hs', b: 'H' } : c === 8 ? { c: 'ls', b: 'L' } : c === 9 ? { c: 'ns', b: '0.0' } :
      c === 12 ? { c: 'thera', b: 'T' } : c === 13 ? { c: 'c13', b: 'C13' } : c === 25 ? { c: 'poch', b: 'P' } : c >= 14 && c <= 18 ? { c: 'drift', b: 'D' } : { c: 'unk', b: '?' };
  }
  function staticsOf(id) { var w = whInfo(id); return w && w.st ? w.st.filter(function (c) { return whTypes[c]; }) : []; }
  function staticBadges(id) {
    return staticsOf(id).map(function (c) {
      var d = destBadge(whTypes[c].to);
      return '<b class="ch-cls ch-sm ch-' + d.c + '" title="' + esc(api.t('ch.static') + ' ' + c + ' → ' + destName(whTypes[c].to)) + '">' + esc(d.b) + '</b>';
    }).join('');
  }
  function effectName(id) {
    var w = whInfo(id);
    if (!w || w.e < 0 || !wh.e[w.e]) return '';
    var row = wh.e[w.e];
    return row[1 + langIdx()] || row[2];
  }
  // the effect's attribute changes at the system's class: [[label, percent]], empty outside C1-C6
  function fxRows(id) {
    var w = whInfo(id);
    if (!w || w.e < 0 || !(w.c >= 1 && w.c <= 6) || !wh.x || !wh.x[w.e]) return [];
    var li = Math.max(0, LANGS.indexOf(api.lang()));
    var R = root.WCWhRef;
    return wh.x[w.e].map(function (r) {
      var l = wh.xl[r[0]] || [], v = r[1][w.c - 1];
      var f = R && R.fxName ? R.fxName(l, v, li, api.t) : { n: l[li] || l[1] || '', k: '' };
      return [f.n, v, f.k];
    }).filter(function (r) { return r[1] != null; });
  }
  // the same words as the wormhole reference page: our own short name, then bonus or penalty from the sign
  function fxTable(id) {
    var rows = fxRows(id);
    return rows.length ? '<table class="ch-fxt">' + rows.map(function (r) {
      return '<tr class="wr-' + (r[2] || 'na') + '"><td>' + esc(r[0]) + (r[2] ? ' <b class="wr-k">' + esc(api.t('wr.' + r[2])) + '</b>' : '') + '</td><td>' + (r[1] > 0 ? '+' : '') + r[1] + '%</td></tr>';
    }).join('') + '</table>' : '';
  }
  function fxTip(id) {
    var fx = effectId(id);
    return fx ? '<div class="ch-fxh"><i class="ch-fx fx-' + fx + '"></i><b>' + esc(effectName(id)) + '</b>' + badge(id) + '</div>' + fxTable(id) : '';
  }
  // a whole number that can be an EVE id
  function isId(x) { return typeof x === 'number' && x > 0 && x < 1e10 && Math.floor(x) === x; }
  // a room member's characters from their message: [{i: character, n: name, s: system, t: ship type}], checked and capped
  function cleanWhere(w) {
    if (!Array.isArray(w)) return null;
    var out = [], seen = {};
    w.slice(0, HERE_MAX).forEach(function (c) {
      if (!c || !isId(c.i) || !isId(c.s) || seen[c.i]) return;
      seen[c.i] = 1;
      out.push({ i: c.i, n: String(c.n || '').replace(/[\u0000-\u001f]/g, '').slice(0, 40) || '?', s: c.s, t: isId(c.t) ? c.t : 0 });
    });
    return out;
  }
  // everyone seen in one system: my own online characters first, then what room members sent in the last HERE_MS
  function hereList(mine, room, sys, at) {
    var out = [], seen = {};
    mine.forEach(function (c) {
      if (!c.online || c.sys !== sys || seen[c.id]) return;
      seen[c.id] = 1;
      out.push({ id: +c.id, name: c.name, ship: c.ship || 0, mine: true, who: '' });
    });
    Object.keys(room).forEach(function (u) {
      var r = room[u];
      if (!r || at - r.at > HERE_MS) return;
      r.w.forEach(function (c) {
        if (c.s !== sys || seen[c.i]) return;
        seen[c.i] = 1;
        out.push({ id: c.i, name: c.n, ship: c.t, mine: false, who: r.who });
      });
    });
    return out;
  }
  function shipName(id) { return !id ? '' : api.typeName ? api.typeName(id) : '#' + id; }
  function shipPic(id) {
    if (!id) return '<span class="ch-ship"></span>';
    var im = '<img class="ch-ship" src="https://images.evetech.net/types/' + (+id) + '/render?size=64" width="22" height="22" alt="" loading="lazy">';
    return root.WCUtil && root.WCUtil.metaWrap ? root.WCUtil.metaWrap(im, id, 22) : im;
  }
  // with many in one system, a line of what flies how many comes first: 바르거 8 · 로키 2
  var HERE_SUM = 6;
  function shipCounts(list) {
    var by = {}, out = [];
    list.forEach(function (c) { var k = c.ship || 0; if (!by[k]) out.push(by[k] = { ship: k, n: 0 }); by[k].n++; });
    return out.sort(function (a, b) { return b.n - a.n; });
  }
  // the characters in a system with their ships: the one picked in the login window first, then the rest of mine, then the room's
  function hereHtml(list) {
    var t = api.t, A = sso(), cur = A && A.current ? A.current() : null;
    if (!list.length) return '<p class="note">' + esc(t('ch.noOne')) + (share.on ? '' : ' ' + esc(t('ch.hereHint'))) + '</p>';
    list = list.slice().sort(function (a, b) {
      return (b.mine - a.mine) || (cur && b.id === +cur.id) - (cur && a.id === +cur.id) || String(a.name).localeCompare(String(b.name));
    });
    var sum = list.length >= HERE_SUM ? '<p class="ch-here-sum">' + shipCounts(list).map(function (x) {
      return '<span>' + shipPic(x.ship) + esc(shipName(x.ship) || '?') + ' <b>' + x.n + '</b></span>';
    }).join('') + '</p>' : '';
    return sum + '<ul class="ch-here">' + list.map(function (c) {
      var sh = shipName(c.ship);
      return '<li title="' + esc(c.name + ' · ' + (sh || '?') + (c.who ? '\n' + t('ch.fromRoom', c.who) : '')) + '">' + shipPic(c.ship) + '<span><b>' + esc(c.name) + '</b>' +
        '<span class="ch-dim">' + esc(sh || '?') + (c.who ? ' · ' + esc(c.who) : '') + '</span></span></li>';
    }).join('') + '</ul>' + (share.on ? '' : '<p class="note">' + esc(t('ch.hereHint')) + '</p>');
  }
  function badge(id) { var c = clsOf(id); return '<b class="ch-cls ch-' + c.c + '"' + (c.tip ? ' title="' + esc(c.tip) + '"' : '') + '>' + esc(c.b) + '</b>'; }
  function loadWh() {
    if (wh) return Promise.resolve(wh);
    if (!whReq) whReq = (root.WC_WH ? Promise.resolve() : api.loadScript('data/wh.js')).then(function () {
      wh = root.WC_WH || { s: [], e: [], w: [] };
      wh.s.forEach(function (r) { whById[31000000 + r[0]] = { n: r[1], c: r[2], e: r[3], st: r[4] || [] }; });
      wh.w.forEach(function (r) { whTypes[r[0]] = { code: r[0], to: r[1], life: r[2], mass: r[3], jump: r[4], regen: r[5] }; });
      return wh;
    }, function (e) { whReq = null; throw e; });
    return whReq;
  }
  function findSys(q) {
    q = low(q);
    if (/^\d{3,6}$/.test(q)) q = 'j' + q;   // J-space names typed without the J
    if (!q) return [];
    var out = [];
    if (wh) wh.s.forEach(function (r) {
      if (out.length >= 8) return;
      var names = typeof r[1] === 'string' ? [r[1]] : r[1];
      if (names.some(function (n) { return low(n).indexOf(q) === 0; })) out.push(31000000 + r[0]);
    });
    return out.concat(api.search(q, 12 - out.length));
  }
  function findExact(q) {
    q = low(q);
    if (/^\d{6}$/.test(q)) q = 'j' + q;
    var hit = findSys(q).filter(function (id) { return low(sysName(id)) === q; })[0];
    return hit || findSys(q)[0] || 0;
  }

  // ---------- edits ----------
  // a free place next to system near (to the right, or below on a tall board), else under everything
  function spot(near, self) {
    var x = PAD, y = PAD, b = near && node(near), others = ch.n.filter(function (o) { return o.s !== self; });
    if (b) {
      var v = built && portrait();
      x = v ? b.x : b.x + COL_W; y = v ? b.y + ROW_V : b.y;
      while (others.some(function (o) { return Math.abs(o.x - x) < NODE_W && Math.abs(o.y - y) < NODE_H + 8; })) { if (v) x += NODE_W + GAP_V; else y += ROW_H; }
    } else if (others.length) {
      y = Math.max.apply(null, others.map(function (o) { return o.y; })) + ROW_H;
    }
    return { x: snap(x), y: snap(y) };
  }
  // at: {x, y} to put it there instead of beside near
  function addNode(id, near, at) {
    var n = node(id);
    if (n) return n;
    var p = at || spot(near, id);
    n = { s: id, x: p.x, y: p.y, k: '', st: '', h: ch.n.length ? 0 : 1, lk: 0, c: '', t: now() };
    ch.n.push(n);
    if (ch.n.length > MAX_NODES) dropOldest();
    return n;
  }
  function dropOldest() {
    var keep = {};
    Object.keys(chars).forEach(function (c) { if (chars[c].sys) keep[chars[c].sys] = 1; });
    var cand = ch.n.filter(function (n) { return !n.h && !n.lk && !keep[n.s]; }).sort(function (a, b) { return a.t - b.t; })[0];
    if (cand) removeNode(cand.s, true);
  }
  function addLink(a, b, how) {
    if (a === b) return null;
    var l = linkBetween(a, b);
    if (l) return l;
    l = { id: rid(), a: a, b: b, w: '', ws: 'a', z: -1, m: 0, e: 0, el: 0, t: now(), sa: '', sb: '', by: how || 'hand', p: [] };
    ch.l.push(l);
    return l;
  }
  function removeNode(id, quiet) {
    ch.n = ch.n.filter(function (n) { return n.s !== id; });
    ch.l = ch.l.filter(function (l) { return l.a !== id && l.b !== id; });
    delete ch.g[id];
    if (sel && sel.k === 'n' && sel.id === id) sel = null;
    multi = multi.filter(function (s) { return s !== id; });
    if (!quiet) { store(); render(); }
  }
  function removeLink(id) {
    ch.l = ch.l.filter(function (l) { return l.id !== id; });
    if (sel && sel.k === 'l' && sel.id === id) sel = null;
    store(); render();
  }
  function setType(l, code, side) {
    l.w = code || ''; l.ws = side === 'b' ? 'b' : 'a';
    var tp = whTypes[l.w];
    if (tp && tp.jump) l.z = sizeOf(tp.jump);
    autoMass(l);
  }
  // wormholes close: an end-of-life mark after 4 h (a super EOL mark after 1 h), any other after the type's lifetime
  // (48 h when unknown) and an hour's grace
  function eolMs(l) { return l.el === 2 ? EOL2_MS : EOL_MS; }
  function eolLeft(l) { return l.e ? eolMs(l) - (now() - l.e) : 0; }
  // when a link closes by itself: its type's lifetime (48 h at most, 48 h when the type is unknown) from when it was found,
  // or 4 h (EOL) or 1 h (super EOL) from when it was marked, whichever comes first
  function closesAt(l, lifeH) {
    var h = lifeH > 0 ? Math.min(lifeH, LIFE_DEF_H) : LIFE_DEF_H, at = l.t + h * 3600000;
    if (l.end) at = Math.min(at, l.end);
    return l.e ? Math.min(at, l.e + eolMs(l)) : at;
  }
  function lifeOf(l) { var tp = whTypes[l.w]; return tp && tp.life ? tp.life : 0; }
  // counted from when the link or one of its signatures was first seen, whichever was earlier
  function closeTime(l) { return closesAt({ t: foundAt(l, ch.g), e: l.e, el: l.el, end: l.end }, lifeOf(l)); }
  // links past their time close; their signatures, and wormhole signatures after 48 h, are marked closed and kept
  function expire() {
    var t = now(), gone = [];
    ch.l.forEach(function (l) { if (t >= closeTime(l)) gone.push(l); });
    var sigs = closeSigs(gone.map(function (l) { return { a: l.a, b: l.b, sa: l.sa, sb: l.sb, x: Math.min(t, closeTime(l)) }; }), t);
    if (!gone.length) return sigs;
    var ends = {};
    gone.forEach(function (l) { ends[l.a] = 1; ends[l.b] = 1; });
    ch.l = ch.l.filter(function (l) { return gone.indexOf(l) < 0; });
    // systems left with no link that nobody stands in go with them
    var here = {};
    Object.keys(chars).forEach(function (c) { if (chars[c].sys) here[chars[c].sys] = 1; });
    ch.n = ch.n.filter(function (n) { return !ends[n.s] || n.h || n.lk || here[n.s] || linksOf(n.s).length; });
    return true;
  }
  // every device closes signatures by the same rule, so this is not a change to send on: the list keeps its time
  // and a member's newer paste still wins in a shared room
  function closeSigs(gone, t) {
    var keys = markClosed(ch.g, closedSigs(ch.g, gone, t));
    if (last) keys.forEach(function (k) { last.g[k] = JSON.stringify(ch.g[k]); });
    return keys.length > 0;
  }

  // ---------- automatic record from the characters' locations ----------
  function sso() { return api.sso(); }
  var pollRound = 0;
  function clearPositions() {
    var hadPositions = Object.keys(chars).length > 0;
    chars = {};
    if (hadPositions) shareWhere();
    renderBar();
    if (hadPositions && shown) render();
  }
  function poll() {
    var round = ++pollRound;
    clearTimeout(pollTimer);
    var A = sso();
    if (!A || !autoOn) { clearPositions(); return; }
    var list = A.chars().filter(function (c) { return !c.bad && A.enabled('loc', c.id); });
    if (!list.length) { clearPositions(); return; }
    var removed = false;
    Object.keys(chars).forEach(function (id) {
      if (!list.some(function (c) { return String(c.id) === id; })) { delete chars[id]; removed = true; }
    });
    list.forEach(function (c) {
      if (chars[c.id] && chars[c.id].ship && !A.enabled('ship', c.id)) { chars[c.id].ship = 0; removed = true; }
    });
    if (removed) shareWhere();   // revocations must not wait for unrelated ESI reads
    Promise.all(list.map(function (c) { return pollChar(A, c, round); })).then(function () {
      if (round !== pollRound) return;
      if (expire()) store();
      shareWhere();
      renderBar(); if (shown) render();
    }, function () {}).then(function () { if (round === pollRound) pollTimer = setTimeout(poll, POLL_MS); });
  }
  function pollChar(A, c, round) {
    var base = '/characters/' + c.id + '/', o = { char: c.id };
    return A.esi(base + 'online/', o).then(function (r) {
      if (round !== pollRound || !A.enabled('loc', c.id)) return;
      var st = chars[c.id] || (chars[c.id] = { id: c.id, name: c.name, sys: 0, ship: 0, at: 0, online: false });
      st.name = c.name;
      st.online = !!(r.body && r.body.online);
      if (!st.online) { st.sys = 0; return; }
      return Promise.all([A.esi(base + 'location/', o), A.enabled('ship', c.id) ? A.esi(base + 'ship/', o) : { body: {} }]).then(function (x) {
        if (round !== pollRound || !A.enabled('loc', c.id)) return;
        var loc = x[0].body || {}, sh = A.enabled('ship', c.id) && x[1].body || {};
        var cur = { sys: loc.solar_system_id || 0, ship: sh.ship_type_id || 0, docked: !!(loc.station_id || loc.structure_id), at: now() };
        var prev = st.sys ? { sys: st.sys, ship: st.ship, at: st.at } : null;
        moved(prev, cur, c.name);
        st.sys = cur.sys; st.ship = cur.ship; st.at = cur.at;
      });
    }).catch(function () {
      // A gap in observations is not a wormhole transit. Only this round can invalidate the position.
      if (round === pollRound) delete chars[c.id];
    });
  }
  function moved(prev, cur, who) {
    if (!cur.sys) return;
    var changed = false;
    if (isWormholeMove(prev, cur, { gate: api.gate, jspace: isJ, group: api.hullGroup, inChain: node })) {
      addNode(prev.sys, 0);
      addNode(cur.sys, prev.sys);
      var l = addLink(prev.sys, cur.sys, 'auto');
      if (l) notePass(l, { t: cur.at, f: prev.sys, s: cur.ship || 0, k: shipKg[cur.ship] || 0, n: who || '' });
      changed = true;
    } else if (isJ(cur.sys) && !node(cur.sys)) {
      addNode(cur.sys, 0);   // in wormhole space with no known way in: the system stands alone until a link is made
      changed = true;
    }
    if (changed) store();
  }
  // a ship through a link: kept with its hull mass (fetched once per ship type), which may move the mass state up
  function notePass(l, x) {
    addPasses(l, [x]);
    autoMass(l);
    if (!x.k && x.s) fillMass(x.s);
  }
  // a ship type's mass into every pass still without it
  function fillMass(id) {
    return massOf(id).then(function (kg) {
      if (!kg) return;
      var hit = false;
      ch.l.forEach(function (o) {
        var got = false;
        (o.p || []).forEach(function (q) { if (q.s === id && !q.k) { q.k = kg; got = true; } });
        if (got) { hit = true; autoMass(o); }
      });
      if (hit) { store(); if (shown) render(); }
    });
  }
  var shipKg = {}, kgReq = {};
  // a ship type's hull mass from CCP's static data, kept on the device: no modules, no propulsion running
  function massOf(id) {
    if (shipKg[id]) return Promise.resolve(shipKg[id]);
    if (!root.fetch || !root.WCNet) return Promise.resolve(0);
    if (!kgReq[id]) kgReq[id] = root.WCNet.sde('types', id).then(function (b) {
      var kg = b && +b.mass > 0 ? +b.mass : 0;
      if (kg) { shipKg[id] = kg; api.save('shipKg', shipKg); }
      return kg;
    }, function () { delete kgReq[id]; return 0; });
    return kgReq[id];
  }
  function charsAt(id) { return hereList(Object.keys(chars).map(function (k) { return chars[k]; }), others, id, now()); }
  // my online characters for the room: where they are and what they fly
  function myWhere() {
    return Object.keys(chars).map(function (k) { return chars[k]; }).filter(function (c) { return c.online && c.sys; })
      .slice(0, HERE_MAX).map(function (c) { return { i: +c.id, n: String(c.name || ''), s: c.sys, t: c.ship || 0 }; });
  }
  // a move or a ship change goes to the room at once, in a small message an older Cat's Eye ignores
  function shareWhere() {
    if (!share.on || !roomLive()) return;
    var w = myWhere(), key = JSON.stringify(w);
    if (key === lastWhere) return;
    lastWhere = key;
    roomApi().roomSend({ v: 1, w: w });
  }

  // ---------- kills and jumps in the last hour (ESI, public) ----------
  function loadKills() {
    if (document.hidden || killReq || now() - kills.at < KILLS_MS || !root.fetch) return;
    killReq = Promise.all(['/universe/system_kills/', '/universe/system_jumps/'].map(function (p) {
      return window.WCNet.fetch(ESI + p + DS).then(function (r) { if (!r.ok) throw new Error('ESI ' + r.status); return r.json(); });
    })).then(function (x) {
      var k = {}, j = {};
      function count(v) { return Number.isSafeInteger(v) && v >= 0; }
      x.forEach(function (rows, i) {
        if (!Array.isArray(rows) || !rows.every(function (o) {
          if (!o || !Number.isSafeInteger(o.system_id) || o.system_id <= 0) return false;
          if (i) return count(o.ship_jumps);
          var a = [o.ship_kills, o.pod_kills, o.npc_kills];
          return a.some(count) && a.every(function (v) { return v === undefined || count(v); });
        })) throw new Error('Invalid ESI counts');
      });
      x[0].forEach(function (o) { k[o.system_id] = [o.ship_kills || 0, o.pod_kills || 0, o.npc_kills || 0]; });
      x[1].forEach(function (o) { j[o.system_id] = o.ship_jumps; });
      kills = { at: now(), k: k, j: j };
      if (shown) render();
    }).catch(function () { kills.at = now() - KILLS_MS + 60000; }).finally(function () { killReq = null; });
  }

  // ---------- drawing ----------
  var ICON = {
    me: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="currentColor"><circle cx="8" cy="5" r="3"/><path d="M2.5 14c.6-3 2.7-4.6 5.5-4.6s4.9 1.6 5.5 4.6z"/></svg>',
    kill: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="5"/><path d="M8 1v4M8 11v4M1 8h4M11 8h4"/></svg>',
    home: '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" fill="currentColor"><path d="M8 2 1.5 7.5h2V14h3.5v-4h2v4h3.5V7.5h2z"/></svg>',
    lock: '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" fill="currentColor"><path d="M4.5 7V5a3.5 3.5 0 017 0v2h1v7.5h-9V7zm2 0h3V5a1.5 1.5 0 00-3 0z"/></svg>',
    up: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    fit: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  function fmtAge(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    return m < 60 ? api.t('ch.min', m) : api.t('ch.hm', Math.floor(m / 60), m % 60);
  }
  function nodeHtml(n) {
    var all = charsAt(n.s), me = all.filter(function (c) { return c.mine; }), k = kills.k[n.s], kn = k ? k[0] + k[1] : 0, eff = effectName(n.s), kin = isJ(n.s) ? null : api.sysInfo(n.s);
    var on = sel && sel.k === 'n' && sel.id === n.s;
    var fx = effectId(n.s);
    var sub = [n.k ? '<span class="ch-real">' + esc(sysName(n.s)) + '</span>' : '',
      n.st ? '<span class="ch-st" title="' + esc(api.t('ch.statics')) + '">' + esc(n.st) + '</span>' : ''].filter(Boolean).join('');
    var marks = (staticsOf(n.s).length ? '<span class="ch-sts">' + staticBadges(n.s) + '</span>' : '') +
      (n.h ? '<span class="ch-home" title="' + esc(api.t('ch.home')) + '">' + ICON.home + '</span>' : '') +
      (n.lk ? '<span class="ch-lock" title="' + esc(api.t('ch.lock')) + '">' + ICON.lock + '</span>' : '') +
      (all.length ? '<span class="ch-me' + (me.length ? '' : ' ch-room') + '" title="' + esc(all.map(function (c) { return c.name + (c.ship ? ' · ' + shipName(c.ship) : ''); }).join('\n')) + '">' + ICON.me + all.length + '</span>' : '') +
      (kn ? '<span class="ch-kill" title="' + esc(api.t('ch.kills1h', k[0], k[1], k[2])) + '">' + ICON.kill + kn + '</span>' : '');
    return '<div class="ch-node' + (on ? ' on' : '') + (connectFrom === n.s ? ' from' : '') + (me.length ? ' here' : '') + (n.h ? ' home' : '') + (n.lk ? ' locked' : '') +
      (n.c ? ' tg-' + n.c : '') + (multi.indexOf(n.s) >= 0 ? ' pick' : '') +
      '" data-s="' + n.s + '" style="left:' + n.x + 'px;top:' + n.y + 'px" tabindex="0" title="' + esc(sysName(n.s) + (kin ? ' · ' + kin.region : '')) + '">' +
      '<div class="ch-n-top">' + badge(n.s) + '<span class="ch-n-name' + (n.k ? ' ch-renamed' : '') + '">' + esc(label(n.s)) + '</span>' +
      (fx ? '<i class="ch-fx fx-' + fx + '" data-fx="' + n.s + '" aria-label="' + esc(eff) + '"></i>' : '') + '</div>' +
      '<div class="ch-n-sub"><span class="ch-n-l">' + (sub || (kin ? '<span class="ch-dim">' + esc(kin.region) + '</span>' : '')) + '</span>' +
      (marks ? '<span class="ch-n-r">' + marks + '</span>' : '') + '</div></div>';
  }
  function hm(ms) { var m = Math.max(0, Math.ceil(ms / 60000)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); }
  // [[class, text]]: type, size, mass when not stable, end of life with the time left at most
  function linkParts(l) {
    var parts = [];
    if (l.w) parts.push(['', l.w]);
    if (l.z >= 0) parts.push(['', SIZE_ABBR[l.z]]);
    if (l.m) parts.push(['lb-m' + l.m, api.t('ch.ms' + l.m)]);
    if (l.e) parts.push(['lb-eol' + (l.el === 2 ? 2 : 1), (l.el === 2 ? 'S-EOL ' : 'EOL ') + hm(eolLeft(l))]);
    return parts;
  }
  function linkLabel(l) { return linkParts(l).map(function (p) { return p[1]; }).join(' · '); }
  // how each link is drawn. Boxes apart side by side are joined across with right angles (ㄱ, ㄴ): out of one box,
  // along a trunk, into the other; boxes apart one above the other the same way downwards (the phone layout goes
  // down). The bend sits by the system with more links on that side, so a system's links share one trunk and fan
  // out from it. Boxes that overlap are joined straight. Per link: d (the line), hit (the part a click takes: all of
  // it, or only its own branch when the trunk is shared), ends {a, b}: where it meets each box and which way it
  // leaves, lab: where the label goes
  var TRUNK = 24, BEND_R = 6, BUB_R = 18;
  function plan(moved) {
    var out = {}, cnt = {}, fan = {}, prefer = portrait() ? 'y' : 'x';
    var nodes = {};
    ch.n.forEach(function (n) { nodes[n.s] = n; });
    var geo = ch.l.map(function (l) {
      var a = nodes[l.a], b = nodes[l.b];
      if (!a || !b) return null;
      var gx = Math.max(b.x - a.x - NODE_W, a.x - b.x - NODE_W), gy = Math.max(b.y - a.y - NODE_H, a.y - b.y - NODE_H);
      var dir = (prefer === 'x' ? gx : gy) >= GRID ? prefer : (prefer === 'x' ? gy : gx) >= GRID ? (prefer === 'x' ? 'y' : 'x') : '';
      var lo = dir === 'x' ? (a.x < b.x ? a : b) : dir === 'y' ? (a.y < b.y ? a : b) : a, hi = lo === a ? b : a;
      if (dir) { cnt[lo.s + '+' + dir] = (cnt[lo.s + '+' + dir] || 0) + 1; cnt[hi.s + '-' + dir] = (cnt[hi.s + '-' + dir] || 0) + 1; }
      return { l: l, a: a, b: b, dir: dir, lo: lo, hi: hi, gap: dir === 'x' ? gx : gy };
    });
    geo.forEach(function (g) {
      if (!g || !g.dir) return;
      g.atLo = (cnt[g.lo.s + '+' + g.dir] || 0) >= (cnt[g.hi.s + '-' + g.dir] || 0);
      g.key = (g.atLo ? g.lo.s + '+' : g.hi.s + '-') + g.dir;
      fan[g.key] = (fan[g.key] || 0) + 1;
    });
    geo.forEach(function (g) {
      // All links count towards shared trunks, but only moving branches need paths during a drag.
      if (!g || moved && !moved[g.a.s] && !moved[g.b.s]) return;
      var lo = g.lo, hi = g.hi, r = {}, off = Math.min(TRUNK, g.gap / 2), pts, mine, e1, e2;
      if (g.dir === 'x') {
        var y1 = lo.y + NODE_H / 2, y2 = hi.y + NODE_H / 2, x1 = lo.x + NODE_W, x2 = hi.x, tx = g.atLo ? x1 + off : x2 - off;
        pts = [[x1, y1], [tx, y1], [tx, y2], [x2, y2]];
        mine = g.atLo ? [[tx, y2], [x2, y2]] : [[x1, y1], [tx, y1]];
        e1 = { x: x1, y: y1, dx: 1, dy: 0 }; e2 = { x: x2, y: y2, dx: -1, dy: 0 };
        r.lab = g.atLo ? { x: x2 - 5, y: y2 - 3, cls: 'lr' } : { x: x1 + 5, y: y1 - 3, cls: 'll' };
      } else if (g.dir === 'y') {
        var cx1 = lo.x + NODE_W / 2, cx2 = hi.x + NODE_W / 2, yy1 = lo.y + NODE_H, yy2 = hi.y, ty = g.atLo ? yy1 + off : yy2 - off;
        pts = [[cx1, yy1], [cx1, ty], [cx2, ty], [cx2, yy2]];
        mine = g.atLo ? [[cx2, ty], [cx2, yy2]] : [[cx1, yy1], [cx1, ty]];
        e1 = { x: cx1, y: yy1, dx: 0, dy: 1 }; e2 = { x: cx2, y: yy2, dx: 0, dy: -1 };
        r.lab = g.atLo ? { x: cx2 + 5, y: yy2 - 3, cls: 'lt' } : { x: cx1 + 5, y: yy1 + 3, cls: 'lb' };
      } else {
        var ax = g.a.x + NODE_W / 2, ay = g.a.y + NODE_H / 2, bx = g.b.x + NODE_W / 2, by = g.b.y + NODE_H / 2;
        var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, k = Math.min(dx ? NODE_W / 2 / Math.abs(dx) : 1, dy ? NODE_H / 2 / Math.abs(dy) : 1);
        pts = [[ax, ay], [bx, by]]; mine = pts;
        e1 = { x: ax + dx * k, y: ay + dy * k, dx: dx / len, dy: dy / len }; e2 = { x: bx - dx * k, y: by - dy * k, dx: -dx / len, dy: -dy / len };
        r.lab = { x: (ax + bx) / 2, y: (ay + by) / 2, cls: '' };
      }
      r.d = bendPath(pts);
      r.hit = fan[g.key] > 1 ? bendPath(mine) : r.d;
      // a bubble on a shared trunk's end would not say which link it is on: it goes where the link's own branch starts
      var lo1 = fan[g.key] > 1 && g.atLo ? { x: mine[0][0], y: mine[0][1], dx: g.dir === 'x' ? 1 : 0, dy: g.dir === 'y' ? 1 : 0 } : e1;
      var hi2 = fan[g.key] > 1 && !g.atLo ? { x: mine[1][0], y: mine[1][1], dx: g.dir === 'x' ? -1 : 0, dy: g.dir === 'y' ? -1 : 0 } : e2;
      r.ends = lo === g.a ? { a: lo1, b: hi2 } : { a: hi2, b: lo1 };
      // a bubble where the label would sit pushes the label aside
      var bubAt = function (id) { return id === g.l.a ? g.l.ba : g.l.bb; }, room = BUB_R + 2;
      if (r.lab.cls === 'lr' && bubAt(hi.s)) r.lab.x -= room;
      if (r.lab.cls === 'll' && bubAt(lo.s)) r.lab.x += room;
      if ((r.lab.cls === 'lt' && bubAt(hi.s)) || (r.lab.cls === 'lb' && bubAt(lo.s))) r.lab.x += room;
      out[g.l.id] = r;
    });
    return out;
  }
  // a polyline with its corners rounded; repeated and straight-through points dropped
  function bendPath(p) {
    var q = [];
    p.forEach(function (pt) { var z = q[q.length - 1]; if (!z || Math.abs(z[0] - pt[0]) > 0.5 || Math.abs(z[1] - pt[1]) > 0.5) q.push(pt); });
    q = q.filter(function (pt, i) {
      if (!i || i === q.length - 1) return true;
      var u = q[i - 1], w = q[i + 1];
      return Math.abs((pt[0] - u[0]) * (w[1] - pt[1]) - (pt[1] - u[1]) * (w[0] - pt[0])) > 0.5;
    });
    var f = function (v) { return Math.round(v * 10) / 10; }, d = 'M' + f(q[0][0]) + ' ' + f(q[0][1]);
    for (var i = 1; i < q.length; i++) {
      var c = q[i];
      if (i === q.length - 1) { d += 'L' + f(c[0]) + ' ' + f(c[1]); break; }
      var u = q[i - 1], w = q[i + 1], l1 = Math.hypot(c[0] - u[0], c[1] - u[1]), l2 = Math.hypot(w[0] - c[0], w[1] - c[1]), r = Math.min(BEND_R, l1 / 2, l2 / 2);
      d += 'L' + f(c[0] - (c[0] - u[0]) / l1 * r) + ' ' + f(c[1] - (c[1] - u[1]) / l1 * r) +
        'Q' + f(c[0]) + ' ' + f(c[1]) + ' ' + f(c[0] + (w[0] - c[0]) / l2 * r) + ' ' + f(c[1] + (w[1] - c[1]) / l2 * r);
    }
    return d;
  }
  // a warp disruption bubble on the hole in one system: a soft see-through field centred where the link meets that
  // system, so it wraps round the box's edge there the way the bubble wraps round the hole
  function bubbleSvg(l, end, id) {
    if (!end) return '';
    var f = function (v) { return Math.round(v * 10) / 10; }, r = BUB_R;
    return '<g class="bub" transform="translate(' + f(end.x) + ' ' + f(end.y) + ')"><title>' + esc(api.t('ch.bubIn', label(id))) + '</title>' +
      '<circle class="bs" r="' + r + '"/><circle class="br" r="' + f(r - 0.5) + '"/></g>';
  }
  // the field: strongest round the hole, fading out to nothing at its edge
  var BUB_DEFS = '<defs><radialGradient id="chBubG" cx="50%" cy="50%" r="50%"><stop offset="0" class="bg0"/><stop offset="0.55" class="bg1"/><stop offset="1" class="bg2"/></radialGradient></defs>';
  function linkSvg(l, r) {
    if (!r) return '';
    var on = sel && sel.k === 'l' && sel.id === l.id;
    var cls = 'ch-link m' + l.m + (l.e ? ' eol' + (l.el === 2 ? ' eol2' : '') : '') + (on ? ' on' : '') + (l.z >= 0 ? ' z' + l.z : '');
    return '<g class="' + cls + '" data-l="' + esc(l.id) + '"><path class="hit" d="' + r.hit + '"/><path class="ln" d="' + r.d + '"/>' +
      (l.ba ? bubbleSvg(l, r.ends.a, l.a) : '') + (l.bb ? bubbleSvg(l, r.ends.b, l.b) : '') + '</g>';
  }
  function labelHtml(l, r) {
    var parts = linkParts(l);
    if (!r || !parts.length) return '';
    return '<div class="ch-lab ' + r.lab.cls + ' m' + l.m + (l.e ? ' eol' + (l.el === 2 ? ' eol2' : '') : '') + '" data-l="' + esc(l.id) + '" style="left:' + r.lab.x + 'px;top:' + r.lab.y + 'px">' +
      parts.map(function (p) { return p[0] ? '<span class="' + p[0] + '">' + esc(p[1]) + '</span>' : esc(p[1]); }).join(' · ') + '</div>';
  }
  function linksHtml() {
    var R = plan();
    return { svg: BUB_DEFS + ch.l.map(function (l) { return linkSvg(l, R[l.id]); }).join(''), labs: ch.l.map(function (l) { return labelHtml(l, R[l.id]); }).join('') };
  }
  function render() {
    if (!built) return;
    hideTip();
    multi = multi.filter(function (s) { return node(s); });
    if (multi.length < 2) multi = [];
    var w = $('chWorld'), maxX = 0, maxY = 0;
    ch.n.forEach(function (n) { maxX = Math.max(maxX, n.x + NODE_W); maxY = Math.max(maxY, n.y + NODE_H); });
    worldW = maxX + ROOM_X; worldH = maxY + ROOM_Y;   // the top left stays put; there is room to the right and below
    w.style.width = worldW + 'px'; w.style.height = worldH + 'px';
    $('chLinks').setAttribute('width', worldW); $('chLinks').setAttribute('height', worldH);
    applyZoom();
    var L = linksHtml();
    $('chLinks').innerHTML = L.svg;
    $('chNodes').innerHTML = ch.n.map(nodeHtml).join('') + L.labs;
    $('chEmpty').hidden = ch.n.length > 0;
    if (shown) loadKills();
    $('chBoard').classList.toggle('connecting', !!connectFrom);
    $('chain').classList.toggle('has-sel', !!sel || multi.length > 1);
    renderSide();
    renderBar();
    renderOld();
  }
  // the toolbar's offer to clear signatures that may be gone, with their number
  function renderOld() {
    var box = $('chOldBox');
    if (!box) return;
    var n = countIds(oldSigs(ch.g, ch.l, now())), t = api.t;
    box.hidden = !n;
    if (n) { $('chOldSig').textContent = t('ch.sigOldBar', n); $('chOldSig').title = t('ch.sigOldTip'); }
  }
  // the player's choice: signatures that may be gone come off, in one system or the whole chain, with an undo
  function clearOld(only) {
    var t = api.t, m = oldSigs(ch.g, ch.l, now(), only), n = countIds(m);
    if (!n) return;
    keepUndo(t('ch.sigOldBar', n));
    dropSigs(ch.g, m);
    store(); render();
    say(t('ch.sigOldDone', n), true);
  }
  function dragLinks(d) {
    if (drag !== d) return;
    var routes = plan(d.changed), links = {};
    d.changed = null;
    ch.l.forEach(function (l) { if (routes[l.id]) links[l.id] = l; });
    function update(el) {
      var id = el.dataset.l, l = links[id];
      if (l) el.outerHTML = el.classList.contains('ch-link') ? linkSvg(l, routes[id]) : labelHtml(l, routes[id]);
    }
    $('chLinks').querySelectorAll('.ch-link').forEach(update);
    $('chNodes').querySelectorAll('.ch-lab').forEach(update);
  }
  function redrawLinks() {
    var L = linksHtml();
    $('chLinks').innerHTML = L.svg;
    $('chNodes').querySelectorAll('.ch-lab').forEach(function (x) { x.remove(); });
    $('chNodes').insertAdjacentHTML('beforeend', L.labs);
  }

  // ---------- toolbar ----------
  // Only the system pairs. Never share labels, home, signatures, pilots or room data.
  function chainCard(links, name, t) {
    return { kind: 'ch', title: t('card.chain'), summary: t('ch.links') + ' · ' + links.length,
      rows: links.map(function (l) {
        return name(l.a) + ' ↔ ' + name(l.b) + (l.m ? ' · ' + t('ch.m' + l.m) : '') +
          (l.e ? ' · ' + t(l.el === 2 ? 'ch.eol2' : 'ch.eol1') : '');
      }) };
  }
  function renderBar() {
    if (!built) return;
    var t = api.t, A = sso(), st = $('chAutoSt'), btn = $('chAuto');
    btn.setAttribute('aria-pressed', String(autoOn));
    btn.classList.toggle('on', autoOn);
    var on = Object.keys(chars).filter(function (k) { return chars[k].online; }).length;
    st.textContent = !autoOn ? t('ch.autoOff') : !A || !A.chars().length ? t('ch.autoLogin') : !A.chars().some(function (c) { return A.enabled('loc', c.id); }) ? t('sso.locHint') : t('ch.autoOn', on);
    $('chCard').disabled = !ch.l.length;
    $('chLinkTo').disabled = !(sel && sel.k === 'n');
    var live = roomLive(), sb = $('chShare');
    if (share.on && !inRoom()) stopShare();
    sb.setAttribute('aria-pressed', String(share.on)); sb.classList.toggle('on', share.on);
    $('chShareSt').textContent = share.on ? t('ch.shareOn') : live && share.offer ? t('ch.shareOffer', share.offer) : '';
  }

  // ---------- side panel ----------
  function opt(v, label, cur) { return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  function kindName(k) { return k ? api.t('ch.k.' + k) : api.t('ch.k.none'); }
  function sigTable(id) {
    var t = api.t, list = ch.g[id] || [], at = now();
    if (!list.length) return '<p class="note">' + esc(t('ch.sigNone')) + '</p>';
    var to = {}, old = oldSigs(ch.g, ch.l, at, id)[id] || [];
    var when = function (ms) { return new Date(ms).toLocaleString(api.lang(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };
    linksOf(id).forEach(function (l) { var s = l.a === id ? l.sa : l.sb; if (s) to[s] = other(l, id); });
    return '<table class="ch-sigs"><thead><tr><th>ID</th><th>' + esc(t('ch.sigKind')) + '</th><th>' + esc(t('ch.sigName')) + '</th><th>%</th><th></th></tr></thead><tbody>' +
      list.map(function (s) {
        var dest = to[s.i] ? ' → ' + label(to[s.i]) : '', isOld = old.indexOf(s.i) >= 0;
        var seen = t('ch.seen', when(s.t), fmtAge(at - s.t)) + (s.x ? '\n' + t('ch.sigClosedAt', when(s.x)) : '');
        return '<tr class="k-' + esc(s.k || 'none') + (isOld ? ' old' : '') + (s.x ? ' closed' : '') + '" title="' + esc(seen) + '"><td class="num">' + esc(s.i) + '</td><td>' + esc(kindName(s.k)) + '</td><td>' + esc((s.n || '') + dest) +
          (s.x ? ' <span class="ch-sig-closed">' + esc(t('ch.sigClosed')) + '</span>' : '') +
          (isOld ? ' <span class="ch-sig-age">' + esc(t('ch.sigAge', Math.floor((at - s.t) / 3600000))) + '</span>' : '') + '</td><td class="num">' + (s.p != null ? esc(String(Math.round(s.p))) : '') + '</td><td><button type="button" class="ch-x" data-delsig="' + esc(s.i) + '" aria-label="' + esc(t('ch.del')) + '">×</button></td></tr>';
      }).join('') + '</tbody></table>';
  }
  function oldSigNote(id) {
    var n = (oldSigs(ch.g, ch.l, now(), id)[id] || []).length, t = api.t;
    return n ? '<p class="note ch-sig-old" title="' + esc(t('ch.sigOldTip')) + '">' + esc(t('ch.sigOld', n)) +
      ' <button type="button" class="link" data-act="clroldsig">' + esc(t('ch.sigOldClr')) + '</button></p>' : '';
  }
  // gate jumps from a k-space system to each trade hub, nearest first
  function hubJumps(id) {
    // Gates go both ways. Start at the five hubs so every exit reuses the same distance tables.
    return HUBS.map(function (h) { return { h: h, n: api.jumps(h, id) }; }).filter(function (x) { return x.n != null; }).sort(function (a, b) { return a.n - b.n; });
  }
  // k-space systems reachable through the chain from a system, fewest wormholes first
  function exitsFrom(id) {
    var d = {}, q = [id], out = [];
    d[id] = 0;
    for (var i = 0; i < q.length; i++) {
      var u = q[i];
      if (u !== id && !isJ(u) && api.sysInfo(u)) out.push({ s: u, n: d[u] });
      linksOf(u).forEach(function (l) { var v = other(l, u); if (d[v] == null) { d[v] = d[u] + 1; q.push(v); } });
    }
    return out;
  }
  function hubsHtml(id) {
    var t = api.t;
    if (!isJ(id) && api.sysInfo(id)) {
      var hj = hubJumps(id);
      return hj.length ? '<h4>' + esc(t('ch.hubs')) + '</h4><p class="ch-info">' + hj.map(function (x) { return esc(t('ch.jumpsTo', sysName(x.h), x.n)); }).join(' · ') + '</p>' : '';
    }
    var ex = exitsFrom(id);
    if (!ex.length) return '';
    return '<h4>' + esc(t('ch.exits')) + '</h4><ul class="ch-ll">' + ex.slice(0, 8).map(function (x) {
      var hj = hubJumps(x.s)[0];
      return '<li><button type="button" data-sel-n="' + x.s + '">' + badge(x.s) + '<span>' + esc(label(x.s)) + '</span><span class="ch-dim">' +
        esc(t('ch.whN', x.n) + (hj ? ' · ' + t('ch.jumpsTo', sysName(hj.h), hj.n) : '')) + '</span></button></li>';
    }).join('') + '</ul>';
  }
  // a system's panel in two tabs: what you keep about it (marks, names, notes, links, signatures) and what is going on there now
  function nodePanel(n) {
    var t = api.t, id = n.s, here = charsAt(id), k = kills.k[id], j = kills.j[id], eff = effectName(id), kin = api.sysInfo(id);
    var ls = linksOf(id), tab = panelTab === 'now' ? 'now' : 'base';
    var head = '<div class="ch-p-head">' + badge(id) + (effectId(id) ? '<i class="ch-fx fx-' + effectId(id) + '"></i>' : '') + '<h3>' + esc(label(id)) +
      (n.k ? ' <small class="ch-dim">' + esc(sysName(id)) + '</small>' : '') + '</h3></div>' +
      '<div class="ch-tabs" role="tablist">' +
      '<button type="button" role="tab" data-tab="base" aria-selected="' + (tab === 'base') + '">' + esc(t('ch.tabBase')) + '</button>' +
      '<button type="button" role="tab" data-tab="now" aria-selected="' + (tab === 'now') + '">' + esc(t('ch.tabNow')) +
      (here.length ? ' <span class="ch-tab-n">' + here.length + '</span>' : '') + '</button></div>';
    if (tab === 'now') {
      var info = [];
      if (eff && !fxRows(id).length) info.push(esc(t('ch.effect') + ': ' + eff));
      if (kin && kin.region) info.push(esc(kin.region));
      info.push(esc(t('ch.kills1h', k ? k[0] : 0, k ? k[1] : 0, k ? k[2] : 0) + (isJ(id) ? '' : ' · ' + t('ch.jumps1h', j || 0))));
      var av = api.assets ? api.assets(id) : '';
      if (av) info.push(esc(t('ch.assets', av)));
      return head + '<h4>' + esc(t('ch.chars')) + '</h4>' + hereHtml(here) +
        '<p class="ch-info">' + info.join('<br>') + '</p>' +
        (fxRows(id).length ? '<div class="ch-fxbox">' + fxTip(id) + (api.openRef ? '<button type="button" class="linkish ch-fxref" data-act="whref">' + esc(t('wr.open')) + '</button>' : '') + '</div>' : '') +
        hubsHtml(id);
    }
    return head +
      '<div class="actions">' + (isJ(id) ? '' : '<button type="button" data-act="map">' + esc(t('ch.onMap')) + '</button>') +
      '<button type="button" data-act="home" aria-pressed="' + !!n.h + '"' + (n.h ? ' class="on"' : '') + '>' + esc(t('ch.home')) + '</button>' +
      '<button type="button" data-act="lock" aria-pressed="' + !!n.lk + '"' + (n.lk ? ' class="on"' : '') + ' title="' + esc(t('ch.lockTip')) + '">' + esc(t(n.lk ? 'ch.unlock' : 'ch.lock')) + '</button>' +
      '<button type="button" data-act="connect">' + esc(t('ch.connect')) + '</button>' +
      '<button type="button" data-act="delnode"' + (n.lk ? ' disabled title="' + esc(t('ch.lockTip')) + '"' : '') + '>' + esc(t('ch.del')) + '</button></div>' +
      tagRow(n.c, true) +
      '<label class="ch-f"><span>' + esc(t('ch.nick')) + '</span><input id="chNick" maxlength="24" value="' + esc(n.k) + '" placeholder="' + esc(sysName(id)) + '" autocomplete="off"></label>' +
      (staticsOf(id).length ? '<h4>' + esc(t('ch.statics')) + '</h4><ul class="ch-ll ch-stl">' + staticsOf(id).map(function (c) {
        var w = whTypes[c], d = destBadge(w.to);
        return '<li><span><b class="ch-cls ch-' + d.c + '">' + esc(d.b) + '</b> ' + esc(c) + '</span><span class="note">' +
          esc([w.jump ? t('ch.jumpMass') + ' ' + fmtMass(w.jump) : '', w.life ? t('ch.life', w.life) : ''].filter(Boolean).join(' · ')) + '</span></li>';
      }).join('') + '</ul>' : '') +
      '<label class="ch-f"><span>' + esc(t(staticsOf(id).length ? 'ch.note' : 'ch.statics')) + '</span><input id="chSt" maxlength="40" value="' + esc(n.st) + '" placeholder="' + esc(t(staticsOf(id).length ? 'ch.notePh' : 'ch.staticsPh')) + '" autocomplete="off"></label>' +
      (ls.length ? '<h4>' + esc(t('ch.links')) + '</h4><ul class="ch-ll">' + ls.map(function (l) {
        var o = other(l, id);
        return '<li><button type="button" data-sel-l="' + esc(l.id) + '">' + badge(o) + '<span>' + esc(label(o)) + '</span><span class="ch-dim">' + esc(linkLabel(l)) + '</span></button></li>';
      }).join('') + '</ul>' : '') +
      '<h4>' + esc(t('ch.sigs')) + '</h4>' +
      '<textarea id="chSigIn" class="intel-in" rows="3" spellcheck="false" autocomplete="off" placeholder="' + esc(t('ch.sigPh')) + '"></textarea>' +
      '<p class="note" id="chSigMsg" aria-live="polite"></p>' + oldSigNote(id) + sigTable(id) +
      ((ch.g[id] || []).length ? '<div class="actions"><button type="button" data-act="clrsig">' + esc(t('ch.sigClear')) + '</button></div>' : '');
  }
  function typeOptions(l) {
    var t = api.t, codes = Object.keys(whTypes).sort();
    // codes that lead to the class of the far end first
    var far = l.ws === 'b' ? l.a : l.b, fc = isJ(far) ? (whInfo(far) || {}).c : (function () { var k = api.sysInfo(far); return !k ? 0 : k.poch ? 25 : k.cls === 'H' ? 7 : k.cls === 'L' ? 8 : 9; })();
    var near = l.ws === 'b' ? l.b : l.a, sts = staticsOf(near);
    var fit = codes.filter(function (c) { return whTypes[c].to === fc && sts.indexOf(c) < 0; }), rest = codes.filter(function (c) { return whTypes[c].to !== fc && c !== 'K162' && sts.indexOf(c) < 0; });
    return opt('', t('ch.unknown'), l.w) + opt('K162', 'K162', l.w) +
      (sts.length ? '<optgroup label="' + esc(t('ch.statics') + ' · ' + label(near)) + '">' + sts.map(function (c) { return opt(c, c + ' · ' + destName(whTypes[c].to), l.w); }).join('') + '</optgroup>' : '') +
      (fit.length ? '<optgroup label="' + esc(t('ch.fit')) + '">' + fit.map(function (c) { return opt(c, c + ' · ' + destName(whTypes[c].to), l.w); }).join('') + '</optgroup>' : '') +
      '<optgroup label="' + esc(t('ch.other')) + '">' + rest.map(function (c) { return opt(c, c + ' · ' + destName(whTypes[c].to), l.w); }).join('') + '</optgroup>';
  }
  function destName(c) {
    var t = api.t;
    return c >= 1 && c <= 6 ? 'C' + c : c === 7 ? t('ch.cls.hs') : c === 8 ? t('ch.cls.ls') : c === 9 ? t('ch.cls.ns') : c === 12 ? sysName(31000005) :
      c === 13 ? 'C13' : c === 25 ? t('ch.cls.poch') : c >= 14 && c <= 18 ? t('ch.cls.drift') : c === -1 ? t('ch.cls.kspace') : '?';
  }
  function fmtMass(kg) { return kg >= 1e9 ? (kg / 1e9).toLocaleString(api.lang(), { maximumFractionDigits: 2 }) + 'B kg' : Math.round(kg / 1e6).toLocaleString(api.lang()) + 'M kg'; }
  function fmtT(kg) { return Math.round(kg / 1000).toLocaleString(api.lang()) + ' t'; }
  // the ships through this link, newest first, with what they add up to and what may be left
  // sum: one line under the mass buttons (what passed, what may be left, what that says); list: the ships, at the end
  function passesHtml(l, tp) {
    var t = api.t, list = (l.p || []).slice().reverse();
    if (!list.length) return { sum: '', list: '<h4>' + esc(t('ch.passes')) + '</h4><p class="note">' + esc(t('ch.passNone')) + '</p>' };
    list.forEach(function (x) { if (!x.k && x.s) fillMass(x.s); });
    var kg = passedKg(l), sum = t('ch.passSum', fmtT(kg));
    var by = massBy(kg, tp);
    var when = function (ms) { return new Date(ms).toLocaleString(api.lang(), { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };
    return { sum: '<p class="ch-info ch-pass-sum">' + esc(sum) + (by ? '<br>' + esc(t('ch.passBy', t('ch.m' + by))) : '') + '</p>',
      list: '<h4>' + esc(t('ch.passes')) + ' <span class="ch-tab-n">' + list.length + '</span></h4>' +
      '<ul class="ch-pass">' + list.map(function (x) {
        var to = x.f === l.a ? l.b : l.a;
        return '<li title="' + esc(label(x.f) + ' → ' + label(to)) + '">' + shipPic(x.s) + '<span><b>' + esc(shipName(x.s) || '?') + '</b>' +
          '<span class="ch-dim">' + esc((x.n ? x.n + ' · ' : '') + when(x.t) + ' · → ' + label(to)) + '</span></span>' +
          '<span class="ch-pass-kg">' + esc(x.k ? fmtT(x.k) : '…') + '</span></li>';
      }).join('') + '</ul><p class="note">' + esc(t('ch.passNote')) + '</p>' };
  }
  // what may be left, and what each of my ships at either end would do to the hole
  function leftHtml(l, tp) {
    var t = api.t, left = massLeft(l, tp), rows = [];
    if (left) rows.push(esc(left.unseen ? t('ch.massAtMost', fmtT(left.hi)) : t('ch.passLeft', fmtT(left.lo), fmtT(left.hi))));
    Object.keys(chars).forEach(function (k) {
      var c = chars[k];
      if (!c.ship || !tp || (c.sys !== l.a && c.sys !== l.b)) return;
      if (!shipKg[c.ship]) { massOf(c.ship).then(function (kg) { if (kg && shown) renderSide(); }); return; }
      var fit = shipFit(shipKg[c.ship], tp, left);
      if (fit) rows.push('<span class="ch-fit-' + fit + '">' + esc(c.name + ' · ' + (shipName(c.ship) || '?') + ': ' + t('ch.fit.' + fit)) + '</span>');
    });
    return rows.length ? '<p class="ch-info ch-left">' + rows.join('<br>') + '</p>' : '';
  }
  function linkPanel(l) {
    var t = api.t, tp = whTypes[l.w], age = now() - l.t, ps = passesHtml(l, tp);
    var sigOpt = function (sys, cur) {
      var list = (ch.g[sys] || []).filter(function (s) { return (s.k === 'wh' || !s.k) && !s.x; });
      return opt('', '-', cur) + list.map(function (s) { return opt(s.i, s.i + (s.n ? ' · ' + s.n : ''), cur); }).join('') + (cur && !list.some(function (s) { return s.i === cur; }) ? opt(cur, cur, cur) : '');
    };
    var facts = [];
    if (tp && tp.mass) facts.push(t('ch.mass') + ': ' + fmtMass(tp.mass));
    if (tp && tp.jump) facts.push(t('ch.jumpMass') + ': ' + fmtMass(tp.jump));
    if (tp && tp.life) facts.push(t('ch.life', tp.life));
    var left = closeTime(l) - now();
    return '<div class="ch-p-head"><h3>' + badge(l.a) + esc(label(l.a)) + ' ⇄ ' + badge(l.b) + esc(label(l.b)) + '</h3></div>' +
      '<p class="ch-info">' + esc(t('ch.seen', new Date(l.t).toLocaleString(api.lang(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }), fmtAge(age))) +
      (l.by === 'auto' ? ' · ' + esc(t('ch.byAuto')) : '') + (left > 0 ? '<br>' + esc(t('ch.left', fmtAge(left))) : '') + '</p>' +
      '<label class="ch-f"><span>' + esc(t('ch.type')) + '</span><select id="chType">' + typeOptions(l) + '</select></label>' +
      '<div class="ch-side-pick" role="group" aria-label="' + esc(t('ch.typeSide')) + '"><span>' + esc(t('ch.typeSide')) + '</span>' +
      '<button type="button" data-ws="a" aria-pressed="' + (l.ws !== 'b') + '">' + esc(label(l.a)) + '</button><button type="button" data-ws="b" aria-pressed="' + (l.ws === 'b') + '">' + esc(label(l.b)) + '</button></div>' +
      (facts.length ? '<p class="ch-info">' + facts.map(esc).join(' · ') + '</p>' : '') +
      '<label class="ch-f"><span>' + esc(t('ch.size')) + '</span><select id="chSize">' + opt(-1, t('ch.unknown'), l.z) + [0, 1, 2, 3, 4].map(function (z) { return opt(z, api.sizeName(z), l.z); }).join('') + '</select></label>' +
      '<div class="ch-seg" role="group" aria-label="' + esc(t('ch.massSt')) + '"><span>' + esc(t('ch.massSt')) + '</span>' + [0, 1, 2].map(function (m) {
        return '<button type="button" class="m' + m + '" data-m="' + m + '" aria-pressed="' + (l.m === m) + '" title="' + esc(t('ch.mTip' + m)) + '">' + esc(t('ch.m' + m)) + '</button>';
      }).join('') + '</div>' + leftHtml(l, tp) + ps.sum +
      '<div class="ch-seg" role="group" aria-label="' + esc(t('ch.lifeSt')) + '"><span>' + esc(t('ch.lifeSt')) + '</span>' + [0, 1, 2].map(function (v) {
        return '<button type="button" class="el' + v + '" data-el="' + v + '" aria-pressed="' + ((l.e ? l.el || 1 : 0) === v) + '">' + esc(t('ch.eol' + v)) + '</button>';
      }).join('') + '</div>' +
      '<div class="ch-seg ch-bubs" role="group" aria-label="' + esc(t('ch.bub')) + '"><span>' + esc(t('ch.bub')) + '</span>' + ['a', 'b'].map(function (k) {
        return '<button type="button" data-act="bub_' + k + '" aria-pressed="' + !!l['b' + k] + '" title="' + esc(t('ch.bubIn', label(l[k]))) + '">' + esc(label(l[k])) + '</button>';
      }).join('') + '</div>' +
      '<div class="actions"><button type="button" data-act="dellink">' + esc(t('ch.del')) + '</button></div>' +
      '<label class="ch-f"><span>' + esc(t('ch.sigIn', label(l.a))) + '</span><select id="chSa">' + sigOpt(l.a, l.sa) + '</select></label>' +
      '<label class="ch-f"><span>' + esc(t('ch.sigIn', label(l.b))) + '</span><select id="chSb">' + sigOpt(l.b, l.sb) + '</select></label>' + ps.list;
  }
  // ---------- the controls card in the side panel ----------
  // a row is [keys, what it does]; a key is an i18n key or the key's own name. 'mod' is Ctrl, or Cmd on a Mac.
  var CTL = {
    mouse: [[['ch.kClick'], 'ch.cOpen'], [['ch.kDragName'], 'ch.cLink'], [['ch.kDragBox'], 'ch.cMoveOne'], [['ch.kDrag'], 'ch.cPan'], [['ch.kShift', 'ch.kDrag'], 'ch.cBox'], [['mod', 'ch.kDrag'], 'ch.cBoxAdd'],
      [['ch.kRight'], 'ch.cMenu'], [['ch.kRightEmpty'], 'ch.cBoardMenu'], [['ch.kCtrl', 'ch.kWheel'], 'ch.cZoom'],
      [['ch.kDel'], 'ch.cDel'], [['mod', 'Z'], 'ch.undo'], [['mod', 'A'], 'ch.cAll']],
    touch: [[['ch.kTap'], 'ch.cOpen'], [['ch.kDragName'], 'ch.cLink'], [['ch.kDragBox'], 'ch.cMoveOne'], [['ch.kDrag'], 'ch.cPan'], [['ch.kHold'], 'ch.cMenu'], [['ch.kHoldDrag'], 'ch.cBox'], [['ch.kPinch'], 'ch.cZoom']],
    multi: [[['ch.kDragSys'], 'ch.cMove'], [['ch.kShift', 'ch.kClick'], 'ch.cToggle'], [['ch.kDel'], 'ch.cDel'], [['ch.kRightEmpty'], 'ch.cDel'], [['mod', 'Z'], 'ch.undo'], [['Esc'], 'ch.unpick']],
    multiTouch: [[['ch.kDragSys'], 'ch.cMove']]
  };
  function ctlRows(kind, mac, t) {
    return (CTL[kind] || []).map(function (r) {
      return { keys: r[0].map(function (k) { return k === 'mod' ? (mac ? '⌘ Cmd' : t('ch.kCtrl')) : /^ch\./.test(k) ? t(k) : k; }), what: t(r[1]) };
    });
  }
  function touchOnly() { return !!(root.matchMedia && root.matchMedia('(hover: none) and (pointer: coarse)').matches); }
  function onMac() {
    var nv = root.navigator || {}, p = String((nv.userAgentData && nv.userAgentData.platform) || nv.platform || '') + ' ' + (nv.userAgent || '');
    return /mac/i.test(p) && !/iphone|ipad/i.test(p);
  }
  function ctlHtml(kind, title) {
    var t = api.t, touch = touchOnly(), rows = ctlRows(touch ? (kind === 'multi' ? 'multiTouch' : 'touch') : kind, onMac(), t);
    return '<section class="ch-ctl" aria-label="' + esc(t('ch.ctl')) + '">' + (title ? '<h4>' + esc(t('ch.ctl')) + '</h4>' : '') + '<ul>' + rows.map(function (r) {
      return '<li><span class="ch-keys">' + r.keys.map(function (k) { return '<span class="ch-k">' + esc(k) + '</span>'; }).join('<i>+</i>') + '</span><span>' + esc(r.what) + '</span></li>';
    }).join('') + '</ul></section>';
  }
  function renderSide() {
    var el = $('chSide'), t = api.t, focus = document.activeElement && document.activeElement.id;
    if (focus === 'chNick' || focus === 'chSt' || focus === 'chSigIn') return;   // typing: the list refreshes when it ends
    if (multi.length > 1) { el.innerHTML = '<button type="button" class="ch-close" data-act="unpick" aria-label="' + esc(t('ch.unpick')) + '" title="' + esc(t('ch.unpick')) + '">×</button>' + multiPanel(); return; }
    var n = sel && sel.k === 'n' ? node(sel.id) : null, l = sel && sel.k === 'l' ? link(sel.id) : null;
    if (!n && !l) { sel = null; $('chain').classList.remove('has-sel'); el.innerHTML = (ch.n.length ? '' : '<p class="note">' + esc(t('ch.help')) + '</p>') + ctlHtml('mouse', true) + '<p class="note">' + esc(t('ch.keep')) + '</p>'; return; }
    el.innerHTML = '<button type="button" class="ch-close" data-act="close" aria-label="' + esc(t('ch.close')) + '" title="' + esc(t('ch.close')) + '">×</button>' + (n ? nodePanel(n) : linkPanel(l));
  }
  function select(s) {
    var ae = document.activeElement;
    if (ae && $('chSide').contains(ae)) ae.blur();
    sel = s; connectFrom = 0; multi = [];
    render();
    if (s && narrow()) { var n = s.k === 'n' ? node(s.id) : link(s.id) && node(link(s.id).a); if (n) scrollTo(n.s, true); }
    if (api.nav) api.nav();
  }
  function portrait() { var b = $('chBoard'); return !!b && b.clientHeight > b.clientWidth; }
  function narrow() { return root.matchMedia ? root.matchMedia('(max-width: 860px)').matches : false; }

  // ---------- context menu ----------
  // colour marks as a row of swatches; wide: with their names (side panel)
  function tagRow(cur, wide) {
    var t = api.t;
    return '<div class="ch-sw' + (wide ? ' wide' : '') + '" role="group" aria-label="' + esc(t('ch.tag')) + '">' + (wide ? '<span>' + esc(t('ch.tag')) + '</span>' : '') +
      [''].concat(TAGS).map(function (c) {
        return '<button type="button" class="sw sw-' + (c || 'none') + '" data-tag="' + (c || '-') + '" aria-pressed="' + ((cur || '') === c) + '" title="' + esc(t('ch.tag.' + (c || 'none'))) + '">' +
          '<i aria-hidden="true"></i>' + (wide ? '<span>' + esc(t('ch.tag.' + (c || 'none'))) + '</span>' : '') + '</button>';
      }).join('') + '</div>';
  }
  function openMenu(x, y, what) {
    var t = api.t, m = $('chMenu'), items = [], head = '', tags = '';
    menuFor = what;
    if (what.k === 'm') {
      var list = multi.map(node).filter(Boolean), free = list.filter(function (o) { return !o.lk; }).length;
      head = '<div class="ch-mh">' + esc(t('ch.picked', list.length)) + '</div>';
      items = [['lockall', t('ch.lockAll')], ['unlockall', t('ch.unlockAll')]].concat(free ? [['delsel', t('ch.delSel', free)]] : []).concat([['unpick', t('ch.unpick')]]);
      tags = tagRow(sameTag(list), false);
    } else if (what.k === 'n') {
      var n = node(what.id);
      if (!n) return;
      items = [['start', t('ctx.start')], ['goal', t('ctx.goal')], ['connect', t('ch.connect')], ['rename', t('ch.rename')]].concat(n.h ? [] : [['home', t('ch.home')]])
        .concat(api.myHome && api.myHome() != null ? [['myhome', t(api.myHome() === n.s ? 'home.unset' : 'home.set')]] : [])   // the logged-in character's own home
        .concat([['lock', t(n.lk ? 'ch.unlock' : 'ch.lock')]]).concat(isJ(what.id) ? [] : [['map', t('ch.onMap')]]).concat(n.lk ? [] : [['delnode', t('ch.del')]]);
      tags = tagRow(n.c, false);
    } else if (what.k === 'b') {   // the empty board: type a system to put at the clicked spot
      head = '<div class="ch-mh">' + esc(t('ch.addHere')) + '</div><form class="ch-madd" id="chMenuAdd">' +
        '<input id="chMenuIn" list="chMenuList" autocomplete="off" spellcheck="false" placeholder="' + esc(t('ch.addPh')) + '" aria-label="' + esc(t('ch.addPh')) + '">' +
        '<datalist id="chMenuList"></datalist><button type="submit">' + esc(t('ch.add')) + '</button></form>';
      items = boardItems(picked().map(node).filter(Boolean), multi.length > 1, t, ch.n.length);   // with systems picked: delete them from here too
    } else {
      var l = link(what.id);
      if (!l) return;
      var el = l.e ? l.el || 1 : 0;
      items = [['m0', t('ch.m0'), l.m === 0], ['m1', t('ch.m1'), l.m === 1], ['m2', t('ch.m2'), l.m === 2], 0,
        ['eol0', t('ch.eol0'), el === 0], ['eol1', t('ch.eol1'), el === 1], ['eol2', t('ch.eol2'), el === 2], 0,
        ['bub_a', t('ch.bubIn', label(l.a)), !!l.ba, 1], ['bub_b', t('ch.bubIn', label(l.b)), !!l.bb, 1], 0, ['dellink', t('ch.del')]];
    }
    m.innerHTML = head + items.map(function (i) {
      if (!i) return '<hr>';
      return '<button type="button" role="' + (i.length > 2 ? (i[3] ? 'menuitemcheckbox' : 'menuitemradio') + '" aria-checked="' + !!i[2] : 'menuitem') + '" data-act="' + i[0] + '"' +
        (i[2] || i[3] ? ' class="' + (i[3] ? 'chk' : '') + (i[2] ? ' cur' : '') + '"' : '') + '>' + esc(i[1]) + '</button>';
    }).join('') + tags;
    m.hidden = false;
    var bd = $('chBoard'), b = bd.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = bd.scrollLeft + Math.max(4, Math.min(x - b.left, bd.clientWidth - w - 4)) + 'px';
    m.style.top = bd.scrollTop + Math.max(4, Math.min(y - b.top, bd.clientHeight - h - 4)) + 'px';
    (what.k === 'b' ? $('chMenuIn') : m.querySelector('button')).focus({ preventScroll: true });
  }
  // the empty-board menu's lines under the add box: "Select all (12)" while some systems are not picked (as Ctrl+A),
  // "Delete 7" for the picked systems (locked ones are not counted), and unpick
  function boardItems(list, several, t, total) {
    var free = list.filter(function (o) { return !o.lk; }).length, out = [];
    if (total > 1 && list.length < total) out.push(['pickall', t('ch.selAll', total)]);
    if (free) out.push(['delpick', t('ch.delSel', free)]);
    if (several) out.push(['unpick', t('ch.unpick')]);
    return out.length ? [0].concat(out) : [];
  }
  function boardAt(cx, cy) { var w = worldPt(cx, cy); return { k: 'b', x: w.x, y: w.y }; }
  // the menu's box on the empty board: add the typed system at the clicked spot; one already in the chain is shown where it is
  function addAt(what, q) {
    var id = findExact(q), t = api.t;
    if (!id) { say(t('ch.notFound', String(q || '').trim())); return false; }
    if (!node(id)) { addNode(id, 0, spotAt(what.x, what.y, ch.n)); store(); }
    select({ k: 'n', id: id });
    scrollTo(id);
    return true;
  }
  function sameTag(list) { var c = list.length ? list[0].c || '' : ''; return list.every(function (o) { return (o.c || '') === c; }) ? c : null; }
  function setTag(what, c) {
    c = TAGS.indexOf(c) >= 0 ? c : '';
    var list = what && what.k === 'm' ? multi.map(node) : what && what.k === 'n' ? [node(what.id)] : [];
    list = list.filter(Boolean);
    if (!list.length) return;
    list.forEach(function (o) { o.c = c; });
    store(); render();
  }
  // effect attributes beside the colour square, as Pathfinder shows them
  function showTip(f) {
    var tip = $('chTip'), html = fxTip(+f.dataset.fx);
    if (!tip || !html) return;
    tip.innerHTML = html;
    tip.hidden = false;
    var r = f.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(4, Math.min(r.right + 8, root.innerWidth - w - 4)) + 'px';
    tip.style.top = Math.max(4, Math.min(r.top - 6, root.innerHeight - h - 4)) + 'px';
  }
  function hideTip() { var tip = $('chTip'); if (tip && !tip.hidden) tip.hidden = true; }
  function closeMenu() { var m = $('chMenu'); if (m && !m.hidden) { m.hidden = true; menuFor = null; } }

  function act(a, what) {
    if (a === 'unpick') { multi = []; render(); return; }
    if (a === 'lockall' || a === 'unlockall') { multi.map(node).forEach(function (o) { if (o) o.lk = a === 'lockall' ? 1 : 0; }); store(); render(); return; }
    if (a === 'delsel') { removeMany(multi); return; }
    if (a === 'delpick') { removeMany(picked()); return; }
    if (a === 'pickall') { pickMany(ch.n.map(function (o) { return o.s; })); return; }
    what = what || sel;
    if (!what) return;
    var n = what.k === 'n' ? node(what.id) : null, l = what.k === 'l' ? link(what.id) : null;
    if (a === 'map' && n) { api.goSys(n.s); return; }
    if ((a === 'start' || a === 'goal') && n) { var r = api.setRouteEnd(a, n.s); say(r.text, false, r.ready); return; }
    if (a === 'whref' && n && api.openRef) { var wi = whInfo(n.s); api.openRef('fx', wi ? wi.c : 0); return; }
    if (a === 'close') { select(null); return; }
    if (a === 'home' && n) { ch.n.forEach(function (x) { x.h = x === n ? 1 : 0; }); store(); render(); return; }
    if (a === 'myhome' && n && api.setMyHome) { api.setMyHome(api.myHome() === n.s ? 0 : n.s); return; }
    if (a === 'lock' && n) { n.lk = n.lk ? 0 : 1; store(); render(); return; }
    if (a === 'rename' && n) { select({ k: 'n', id: n.s }); var inp = $('chNick'); if (inp) { inp.focus(); inp.select(); } return; }
    if (a === 'connect' && n) { connectFrom = n.s; sel = what; render(); say(api.t('ch.connectHint')); return; }
    if (a === 'delnode' && n && !n.lk) { keepUndo(api.t('ch.delWhat', label(n.s))); removeNode(n.s); say(api.t('ch.deleted'), true); return; }
    if (a === 'clrsig' && n) { if (share.on) delete ch.g[n.s]; else ch.g[n.s] = []; store(); render(); return; }
    if (a === 'clroldsig' && n) { clearOld(n.s); return; }
    if (a === 'dellink' && l) { keepUndo(api.t('ch.delWhat', label(l.a) + ' – ' + label(l.b))); removeLink(l.id); say(api.t('ch.deleted'), true); return; }
    if (/^eol[012]$/.test(a) && l) { setEol(l, +a[3]); store(); render(); return; }
    if (/^m[012]$/.test(a) && l) { l.m = +a[1]; store(); render(); return; }
    if ((a === 'bub_a' || a === 'bub_b') && l) { var k = a === 'bub_a' ? 'ba' : 'bb'; l[k] = l[k] ? 0 : 1; store(); render(); }
  }
  // end of life: 0 none, 1 EOL (closes within 4 h), 2 super EOL (within 1 h); counted from when it is marked
  function setEol(l, v) {
    var cur = l.e ? l.el || 1 : 0;
    if (v === cur) return;
    delete l.end;   // a new lifetime report replaces the imported deadline
    l.e = v ? now() : 0; l.el = v;
  }
  // several systems at once; locked ones stay
  function removeMany(ids) {
    var t = api.t, set = {}, locked = 0;
    ids.forEach(function (id) { var o = node(id); if (!o) return; if (o.lk) locked++; else set[id] = 1; });
    var n = Object.keys(set).length;
    if (!n) { say(t('ch.delNone')); return; }
    keepUndo(n === 1 ? t('ch.delWhat', label(+Object.keys(set)[0])) : t('ch.delSel', n));
    ch.n = ch.n.filter(function (o) { return !set[o.s]; });
    ch.l = ch.l.filter(function (l) { return !set[l.a] && !set[l.b]; });
    Object.keys(set).forEach(function (id) { delete ch.g[id]; delete ch.gt[id]; });
    if (sel && ((sel.k === 'n' && set[sel.id]) || (sel.k === 'l' && !link(sel.id)))) sel = null;
    multi = multi.filter(function (s) { return !set[s]; });
    store(); render();
    say(t('ch.delMany', n) + (locked ? ' ' + t('ch.delLocked', locked) : ''), true);
  }
  // the last removal can be taken back (Ctrl+Z, or the button beside the message)
  // keeps the newest UNDO_MAX well-formed steps younger than UNDO_AGE whose snapshots fit in UNDO_CHARS together (newest last)
  function trimUndos(list, at) {
    var out = [], size = 0;
    (Array.isArray(list) ? list : []).slice().reverse().some(function (u) {
      if (!u || typeof u.s !== 'string' || !(at - u.t < UNDO_AGE) || u.t > at + 60000) return false;
      if (out.length >= UNDO_MAX || (out.length && size + u.s.length > UNDO_CHARS)) return true;   // the newest step always stays
      size += u.s.length; var o = { t: u.t, w: String(u.w || '').slice(0, 80), s: u.s };
      if (u.e > 0) o.e = u.e;
      if (u.r) o.r = 1;
      if (u.only) o.only = 1;
      if (u.m) o.m = 1;
      if (u.b) o.b = 1;
      out.unshift(o);
      return false;
    });
    return out;
  }
  // removals can be taken back several steps (Ctrl+Z, or the button beside the message). The steps are saved with the chain,
  // so a reload or an app restart keeps them: the last UNDO_MAX removals from the last UNDO_AGE, within UNDO_CHARS of storage (the newest step is kept even if larger).
  // whole: the step replaces the chain (an import), so its layout comes back too
  var undoOpen = null;
  function keepUndo(what, whole) {
    undos.push({ t: now(), w: String(what || ''), s: JSON.stringify({ n: ch.n, l: ch.l, g: ch.g, gt: ch.gt }), r: whole ? 1 : 0 });
    undos = trimUndos(undos, now());
    undoOpen = undos[undos.length - 1];
    // Only imports add or edit systems and links. A tab can edit one in the very same millisecond as a removal.
    if (!share.on && whole == null) undoOpen.only = 1;
    api.save('chainUndo', undos);
  }
  // a step the room caused. m: what a member removed (undoing brings back what is missing and leaves the rest);
  // b: the chain from before sharing was switched on, marks of removed systems included (undoing goes back to it whole)
  function keepRoomUndo(what, s, kind) {
    var u = { t: now(), w: String(what || ''), s: s };
    u[kind] = 1;
    undos.push(u); undos = trimUndos(undos, now());
    api.save('chainUndo', undos);
  }
  function undoLost(c, s) {
    var out = { n: c.n.slice(), l: c.l.slice(), g: Object.assign({}, c.g), gt: Object.assign({}, c.gt) }, have = {}, links = {};
    out.n.forEach(function (n) { have[n.s] = 1; });
    out.l.forEach(function (l) { links[pairKey(l.a, l.b)] = 1; });
    s.n.forEach(function (n) {
      if (have[n.s] || out.n.length >= MAX_NODES) return;
      have[n.s] = 1; out.n.push(n);
      if (s.g[n.s] && !out.g[n.s]) { out.g[n.s] = s.g[n.s]; if ((s.gt || {})[n.s]) out.gt[n.s] = s.gt[n.s]; }
    });
    s.l.forEach(function (l) { if (!links[pairKey(l.a, l.b)] && have[l.a] && have[l.b] && out.l.length < MAX_LINKS) out.l.push(l); });
    oneHome(out);
    return out;
  }
  // the chain with one step taken back: what the step at time e removed, added or changed goes back to s (the chain before
  // it), and everything done since stays, by hand, by a jump or by a room member. A step saved before 5.0.0 has no e and
  // brings s back as it was.
  function undoInto(c, s, e, whole, only) {
    var out = { n: [], l: [], g: {}, gt: {} }, was = {}, have = {}, busy = {};
    var pick = function (list, before, key, mark, add) {
      var cur = {}, old = {};
      list.forEach(function (x) { cur[key(x)] = x; });
      before.forEach(function (x) {
        var k = key(x), y = cur[k];
        old[k] = 1;
        if (!y) { if (!e || !c.d[mark + k] || c.d[mark + k] === e) add(x); return; }   // removed again since: stays removed
        if (!e || (!only && y.u === e)) { add(x); return; }
        if (whole) { if (mark === 'n') { y.x = x.x; y.y = x.y; } y.t = x.t; }
        if (mark === 'l') addPasses(y, x.p);
        add(y);
      });
      list.forEach(function (x) { if (!old[key(x)] && e && (only || x.u !== e || busy[x.s])) add(x); });
    };
    s.n.forEach(function (n) { was[n.s] = 1; });
    c.l.forEach(function (l) { if (e && l.u !== e) { busy[l.a] = 1; busy[l.b] = 1; } });   // a link made since keeps its systems
    pick(c.n, s.n, function (n) { return n.s; }, 'n', function (n) { out.n.push(n); have[n.s] = 1; });
    pick(c.l, s.l, function (l) { return pairKey(l.a, l.b); }, 'l', function (l) { if (have[l.a] && have[l.b]) out.l.push(l); });
    Object.keys(have).forEach(function (k) {
      var old = !c.g[k] || !e || c.gt[k] === e, g = old && s.g[k] ? s.g[k] : c.g[k];
      if (!g || (old && !s.g[k] && was[k])) return;
      out.g[k] = g;
      var t = g === s.g[k] ? (s.gt || {})[k] : c.gt[k];
      if (t) out.gt[k] = t;
    });
    oneHome(out);
    return out;
  }
  function undo() {
    undos = trimUndos(undos, now());
    var top = undos.pop(), t = api.t;
    if (top && top.b && !root.confirm(t('ch.shareBack'))) { undos.push(top); return; }
    api.save('chainUndo', undos);
    if (!top) return;
    undoOpen = null;
    var old = JSON.parse(top.s);
    if (top.b) {   // not told to the room: sharing goes off first, and nothing is marked as removed
      if (share.on) stopShare();
      ch.n = old.n; ch.l = old.l; ch.g = old.g; ch.gt = old.gt; ch.d = old.d || {};
      multi = []; sel = null;
      store(true); renderBar(); render();
      say(t('ch.undoneWhat', top.w), false);
      return;
    }
    // An outstanding storage event may still carry the very removal we are about to undo.
    var pending = !share.on && readChain();
    if (pending) takeStored(pending, last);
    if (top.m) share.cut = dict();   // the next removals count anew
    var u = top.m ? undoLost(ch, old) : undoInto(ch, old, top.e, top.r, top.only);
    u.n.forEach(function (o) { delete ch.d['n' + o.s]; });
    u.l.forEach(function (l) { delete ch.d['l' + pairKey(l.a, l.b)]; });
    ch.n = u.n; ch.l = u.l; ch.g = u.g; ch.gt = u.gt;
    multi = []; sel = null;
    store(); render();
    say((top.w ? t('ch.undoneWhat', top.w) : t('ch.undone')) + (undos.length ? ' ' + t('ch.undoLeft', undos.length) : ''), true);
  }
  function multiPanel() {
    var t = api.t, list = multi.map(node).filter(Boolean), free = list.filter(function (o) { return !o.lk; }).length;
    return '<div class="ch-p-head"><h3>' + esc(t('ch.picked', list.length)) + '</h3></div>' +
      '<p class="ch-info ch-picklist">' + list.slice(0, 24).map(function (o) { return '<span>' + badge(o.s) + ' ' + esc(label(o.s)) + (o.lk ? ' ' + ICON.lock : '') + '</span>'; }).join('') +
      (list.length > 24 ? '<span class="ch-dim">' + esc(t('ch.moreSys', list.length - 24)) + '</span>' : '') + '</p>' +
      '<div class="actions"><button type="button" data-act="lockall">' + esc(t('ch.lockAll')) + '</button><button type="button" data-act="unlockall">' + esc(t('ch.unlockAll')) + '</button>' +
      '<button type="button" data-act="delsel"' + (free ? '' : ' disabled') + '>' + esc(t('ch.delSel', free)) + '</button></div>' +
      tagRow(sameTag(list), true) +
      ctlHtml('multi', false);
  }

  // ---------- pointer: select, drag systems, pick in a box, pan the board, pinch or ctrl+wheel to zoom, connect, long press menu ----------
  // mouse on the empty board: a left, right or middle drag pans (a right click without moving opens "add a system here");
  // Shift with the left button picks systems in a box, Ctrl or Cmd adds them to the pick.
  // finger: one finger pans, a long press then drag picks in a box. Shift, Ctrl or Cmd with a click adds or removes a system.
  function worldPt(cx, cy) {
    var b = $('chBoard'), r = b.getBoundingClientRect();
    return { x: (cx - r.left + b.scrollLeft) / zoom, y: (cy - r.top + b.scrollTop) / zoom };
  }
  function picked() { return multi.length ? multi.slice() : sel && sel.k === 'n' ? [sel.id] : []; }
  // a set of systems becomes the selection: one is selected as usual, two or more are picked together
  function pickMany(ids) {
    var seen = {};
    ids = ids.filter(function (s) { if (seen[s] || !node(s)) return false; seen[s] = 1; return true; });
    if (ids.length === 1) { select({ k: 'n', id: ids[0] }); return; }
    connectFrom = 0;
    if (!ids.length) { select(null); return; }
    var ae = document.activeElement;
    if (ae && $('chSide').contains(ae)) ae.blur();
    sel = null; multi = ids;
    render();
    if (api.nav) api.nav();
  }
  function togglePick(id) {
    var list = picked(), k = list.indexOf(id);
    if (k >= 0) list.splice(k, 1); else list.push(id);
    pickMany(list);
  }
  function startBox(cx, cy, add) {
    var p = worldPt(cx, cy);
    box = { x0: p.x, y0: p.y, x1: p.x, y1: p.y, sx: cx, sy: cy, moved: false, base: add ? picked() : [] };
  }
  function boxIds(bx) {
    var x0 = Math.min(bx.x0, bx.x1), x1 = Math.max(bx.x0, bx.x1), y0 = Math.min(bx.y0, bx.y1), y1 = Math.max(bx.y0, bx.y1);
    return ch.n.filter(function (n) { return n.x < x1 && n.x + NODE_W > x0 && n.y < y1 && n.y + NODE_H > y0; }).map(function (n) { return n.s; });
  }
  function drawBox() {
    var d = $('chBox'), x0 = Math.min(box.x0, box.x1), y0 = Math.min(box.y0, box.y1);
    d.style.left = x0 + 'px'; d.style.top = y0 + 'px';
    d.style.width = Math.abs(box.x1 - box.x0) + 'px'; d.style.height = Math.abs(box.y1 - box.y0) + 'px';
    d.hidden = false;
    var on = {};
    box.base.concat(boxIds(box)).forEach(function (s) { on[s] = 1; });
    $('chNodes').querySelectorAll('.ch-node').forEach(function (el) { el.classList.toggle('pick', !!on[el.dataset.s]); });
  }
  function onDown(e) {
    if (e.target.closest && e.target.closest('#chMenu')) return;   // the menu sits in the board: a press on its items is theirs, not the board's
    closeMenu();
    var b = $('chBoard'), el = e.target.closest('.ch-node'), lk = e.target.closest('[data-l]'), mouse = e.pointerType === 'mouse';
    clearTimeout(press);
    var fo = document.activeElement;   // take focus from a toolbar button, so Space pans here instead of pressing it
    if (!el && fo && fo !== b && !b.contains(fo)) b.focus({ preventScroll: true });
    if (!mouse) {
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var many = Object.keys(pts).length;
      if (many === 2) { box = null; $('chBox').hidden = true; startPinch(); return; }
      if (many > 2) return;
    }
    // right or middle button on the empty board, or Space held: pan
    if (mouse && (e.button === 1 || (e.button === 2 && !el && !lk) || (e.button === 0 && spaceDown))) {
      pan = { link: '', sx: e.clientX, sy: e.clientY, l: b.scrollLeft, t: b.scrollTop, moved: false, hand: true, right: e.button === 2 };
      b.classList.add('panning');
      b.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    if (e.button > 0) return;
    if (el) {
      var id = +el.dataset.s, n = node(id);
      if (!n) return;
      var add = e.shiftKey || e.ctrlKey || e.metaKey, group = !add && multi.indexOf(id) >= 0 ? multi : [id];
      // a drag that starts on the name draws a line to another system and links the two; elsewhere on the box it moves it
      var pull = !add && !!e.target.closest('.ch-n-name');
      drag = { id: id, sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId, lk: !!n.lk, add: add, pull: pull, to: 0,
        group: group.map(node).filter(Boolean).map(function (o) { return { s: o.s, x0: o.x, y0: o.y, lk: !!o.lk }; }) };
      if (!mouse) press = setTimeout(function () { if (drag && !drag.moved) { var d = drag; drag = null; openMenu(d.sx, d.sy, multi.indexOf(d.id) >= 0 ? { k: 'm' } : { k: 'n', id: d.id }); } }, 550);
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    var lid = lk ? lk.dataset.l : '';
    if (!lid && mouse) {   // empty board: a drag moves the board; with Shift it picks systems in a box, with Ctrl or Cmd it adds them
      if (e.shiftKey || e.ctrlKey || e.metaKey) startBox(e.clientX, e.clientY, e.ctrlKey || e.metaKey);
      else pan = { link: '', sx: e.clientX, sy: e.clientY, l: b.scrollLeft, t: b.scrollTop, moved: false };
      b.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    if (lid && !mouse) press = setTimeout(function () { pan = null; openMenu(e.clientX, e.clientY, { k: 'l', id: lid }); }, 550);
    if (!lid) press = setTimeout(function () {   // a finger held still on the empty board starts a box
      if (!pan || pan.moved) return;
      var p = pan; pan = null;
      startBox(p.sx, p.sy, false);
      box.moved = true; drawBox();
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (x) { /* not allowed */ }
    }, 500);
    pan = { link: lid, sx: e.clientX, sy: e.clientY, l: b.scrollLeft, t: b.scrollTop, moved: false };
  }
  // the line from a grabbed name to the pointer, and the system under the pointer that it would link to
  function pullTo(cx, cy) {
    var n = node(drag.id), svg = $('chPull');
    if (!n || !svg) return;
    var w = worldPt(cx, cy), hit = document.elementFromPoint ? document.elementFromPoint(cx, cy) : null;
    var over = hit && hit.closest ? hit.closest('.ch-node') : null, to = over ? +over.dataset.s : 0;
    if (to === drag.id) to = 0;
    if (to !== drag.to) {
      $('chNodes').querySelectorAll('.ch-node.drop').forEach(function (el) { el.classList.remove('drop'); });
      if (to) over.classList.add('drop');
      drag.to = to;
    }
    var t = to && node(to), x2 = t ? t.x + NODE_W / 2 : w.x, y2 = t ? t.y + NODE_H / 2 : w.y;
    var ln = svg.firstChild;
    ln.setAttribute('x1', n.x + NODE_W / 2); ln.setAttribute('y1', n.y + NODE_H / 2);
    ln.setAttribute('x2', x2); ln.setAttribute('y2', y2);
    svg.classList.toggle('ok', !!to);
    svg.removeAttribute('hidden');
    $('chBoard').classList.add('pulling');
  }
  function endPull() {
    var svg = $('chPull');
    if (svg) svg.setAttribute('hidden', '');
    $('chBoard').classList.remove('pulling');
    $('chNodes').querySelectorAll('.ch-node.drop').forEach(function (el) { el.classList.remove('drop'); });
  }
  function startPinch() {
    clearTimeout(press);
    if (drag && drag.shifted) redrawLinks();
    drag = null; pan = null;
    var p = Object.keys(pts).map(function (k) { return pts[k]; }), b = $('chBoard'), r = b.getBoundingClientRect();
    var mx = (p[0].x + p[1].x) / 2 - r.left, my = (p[0].y + p[1].y) / 2 - r.top;
    pinch = { d0: Math.max(10, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)), z0: zoom, wx: (b.scrollLeft + mx) / zoom, wy: (b.scrollTop + my) / zoom };
  }
  function onMove(e) {
    if (pts[e.pointerId]) pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pinch) {
      var p = Object.keys(pts).map(function (k) { return pts[k]; });
      if (p.length < 2) return;
      var b = $('chBoard'), r = b.getBoundingClientRect();
      var mx = (p[0].x + p[1].x) / 2 - r.left, my = (p[0].y + p[1].y) / 2 - r.top;
      setZoomAt(pinch.z0 * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / pinch.d0, pinch.wx, pinch.wy, mx, my);
      return;
    }
    if (box) {
      if (!box.moved && Math.abs(e.clientX - box.sx) + Math.abs(e.clientY - box.sy) < 5) return;
      box.moved = true;
      var w = worldPt(e.clientX, e.clientY);
      box.x1 = w.x; box.y1 = w.y;
      drawBox();
      return;
    }
    if (drag) {
      var dx = (e.clientX - drag.sx) / zoom, dy = (e.clientY - drag.sy) / zoom;
      if (!drag.moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 5) return;
      drag.moved = true; clearTimeout(press);
      if (drag.pull) { pullTo(e.clientX, e.clientY); return; }
      if (drag.add || drag.lk) return;
      // the grabbed system snaps to the grid (Alt: freely) and the others picked with it keep their places beside it
      var lead = drag.group.filter(function (g) { return g.s === drag.id; })[0];
      if (!lead) return;
      var tx = e.altKey ? Math.max(0, Math.round((lead.x0 + dx) / 2) * 2) : snap(lead.x0 + dx);
      var ty = e.altKey ? Math.max(0, Math.round((lead.y0 + dy) / 2) * 2) : snap(lead.y0 + dy);
      var current = node(lead.s);
      if (!current || current.x === tx && current.y === ty) return;
      var d = drag;
      if (!d.changed) {
        d.changed = {};
        requestAnimationFrame(function () { dragLinks(d); });
      }
      d.shifted = true;
      drag.group.forEach(function (g) {
        var n = node(g.s);
        if (!n || g.lk) return;
        var x = Math.max(0, g.x0 + tx - lead.x0), y = Math.max(0, g.y0 + ty - lead.y0);
        if (n.x === x && n.y === y) return;
        d.changed[g.s] = true;
        n.x = x; n.y = y;
        var el = $('chNodes').querySelector('.ch-node[data-s="' + g.s + '"]');
        if (el) { el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; }
      });
    } else if (pan) {
      var bd = $('chBoard');
      if (!pan.moved && Math.abs(e.clientX - pan.sx) + Math.abs(e.clientY - pan.sy) > (e.pointerType === 'mouse' ? 4 : 8)) { pan.moved = true; pan.link = ''; clearTimeout(press); bd.classList.add('panning'); }
      if (pan.moved) { bd.scrollLeft = pan.l - (e.clientX - pan.sx); bd.scrollTop = pan.t - (e.clientY - pan.sy); }
    }
  }
  function onUp(e) {
    clearTimeout(press);
    delete pts[e.pointerId];
    $('chBoard').classList.remove('panning');
    if (pinch) { if (Object.keys(pts).length < 2) { pinch = null; api.save('chainZoom', zoom); } return; }
    if (box) {
      var bx = box; box = null;
      $('chBox').hidden = true;
      if (e.type === 'pointercancel') { render(); return; }
      if (bx.moved) { pickMany(bx.base.concat(boxIds(bx))); return; }
      if (connectFrom) { connectFrom = 0; render(); } else if (sel || multi.length) { multi = []; select(null); }
      return;
    }
    if (drag) {
      var d = drag; drag = null;
      if (d.pull && d.moved) {
        endPull();
        if (e.type === 'pointercancel' || !d.to || d.to === d.id) return;
        var had = !!linkBetween(d.id, d.to), nl = addLink(d.id, d.to, 'hand');
        connectFrom = 0;
        if (!had) store();
        select({ k: 'l', id: nl.id });
        return;
      }
      if (e.type === 'pointercancel') { if (d.shifted) render(); return; }
      if (d.add) { togglePick(d.id); return; }
      if (d.moved && !d.lk) { if (d.shifted) { store(); render(); } return; }
      if (connectFrom && connectFrom !== d.id) { var l = addLink(connectFrom, d.id, 'hand'); connectFrom = 0; store(); select({ k: 'l', id: l.id }); return; }
      if (!d.moved) select({ k: 'n', id: d.id });
      return;
    }
    if (pan) {
      var p = pan; pan = null;
      if (p.right) {   // a right click that did not move opens the menu to add a system there (see boardCtx)
        lastRight = { t: Date.now(), moved: p.moved || e.type === 'pointercancel' };
        if (lastRight.moved) return;
        if (p.ctx) { lastRight = null; openMenu(p.sx, p.sy, boardAt(p.sx, p.sy)); return; }
        var mine = lastRight;   // no contextmenu came after the button (some shells drop it): open the menu anyway
        setTimeout(function () { if (lastRight === mine) { lastRight = null; openMenu(p.sx, p.sy, boardAt(p.sx, p.sy)); } }, 250);
        return;
      }
      if (e.type === 'pointercancel' || p.moved || p.hand) return;
      if (p.link) { select({ k: 'l', id: p.link }); return; }
      if (connectFrom) { connectFrom = 0; render(); } else if (sel || multi.length) select(null);
    }
  }
  // zoom: the world is scaled, a sizer under it gives the board its scroll size
  function applyZoom() {
    var w = $('chWorld'), z = $('chSizer');
    if (!w) return;
    w.style.transform = zoom === 1 ? '' : 'scale(' + zoom + ')';
    var bd = $('chBoard');
    bd.style.setProperty('--chz', zoom);
    bd.classList.toggle('lod1', zoom < LOD1 && zoom >= LOD2);
    bd.classList.toggle('lod2', zoom < LOD2);
    z.style.width = Math.ceil(worldW * zoom) + 'px'; z.style.height = Math.ceil(worldH * zoom) + 'px';
    $('chZoomV').textContent = zoomPct(zoom);
  }
  function zoomPct(z) { return Math.round(z / Z_BASE * 100); }
  // the next button step from a shown percent: up (dir 1) or down (dir -1), the ends staying put
  function zoomStep(pct, dir) {
    if (dir > 0) { for (var i = 0; i < Z_STEPS.length; i++) if (Z_STEPS[i] > pct) return Z_STEPS[i]; return Z_STEPS[Z_STEPS.length - 1]; }
    for (var k = Z_STEPS.length - 1; k >= 0; k--) if (Z_STEPS[k] < pct) return Z_STEPS[k];
    return Z_STEPS[0];
  }
  function stepZoom(dir) { zoomBy(zoomStep(zoomPct(zoom), dir) * Z_BASE / 100 / zoom); }
  // the board's look: grid dots on or off, a background colour
  function applyLook() {
    var bd = $('chBoard'), g = $('chGrid'), c = $('chBg');
    if (!bd) return;
    var bg = BGS[look.bg] || null;
    bd.classList.toggle('nogrid', !look.grid);
    if (bg) { bd.style.setProperty('--chbg', bg[0]); bd.style.setProperty('--chdot', bg[1]); } else { bd.style.removeProperty('--chbg'); bd.style.removeProperty('--chdot'); }
    if (g) { g.setAttribute('aria-pressed', String(look.grid)); g.classList.toggle('on', look.grid); }
    if (c) c.value = look.bg;
  }
  // keep world point (wx, wy) under board point (ax, ay)
  function setZoomAt(z, wx, wy, ax, ay) {
    var b = $('chBoard');
    zoom = Math.max(Z_MIN, Math.min(Z_MAX, Math.round(z * 1000) / 1000));
    applyZoom();
    b.scrollLeft = wx * zoom - ax; b.scrollTop = wy * zoom - ay;
  }
  function zoomBy(f, ax, ay) {
    var b = $('chBoard'), r = b.getBoundingClientRect();
    if (ax == null) { ax = r.width / 2; ay = r.height / 2; }
    setZoomAt(zoom * f, (b.scrollLeft + ax) / zoom, (b.scrollTop + ay) / zoom, ax, ay);
    api.save('chainZoom', zoom);
  }
  function fit() {
    var b = $('chBoard');
    if (!b || !ch.n.length) return;
    var x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
    ch.n.forEach(function (n) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x + NODE_W); y1 = Math.max(y1, n.y + NODE_H); });
    var w = b.clientWidth - 32, h = b.clientHeight - 32;
    zoom = Math.max(narrow() ? 0.6 : Z_MIN, Math.min(1.2, Math.floor(Math.min(w / (x1 - x0), h / (y1 - y0)) * 100) / 100));
    applyZoom();
    b.scrollLeft = x0 * zoom - 16; b.scrollTop = y0 * zoom - 16;
    api.save('chainZoom', zoom);
  }
  function onContext(e) {
    var el = e.target.closest('.ch-node'), lk = e.target.closest('[data-l]');
    e.preventDefault();
    if (!el && !lk) {   // the empty board: a right click adds a system there, a right drag pans
      if (box || drag || pinch) return;
      var how = boardCtx(pan, lastRight, Date.now());
      lastRight = null;
      if (how === 'defer') { pan.ctx = true; return; }
      if (how === 'skip') return;
      var x = e.clientX, y = e.clientY;
      if (!x && !y) { var r = $('chBoard').getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 3; }   // the menu key
      openMenu(x, y, boardAt(x, y));
      return;
    }
    if (drag && drag.shifted) redrawLinks();
    drag = null; pan = null; box = null;
    var id = el ? +el.dataset.s : 0;
    if (el && multi.indexOf(id) < 0 && multi.length) { multi = []; render(); }
    openMenu(e.clientX, e.clientY, el ? (multi.indexOf(id) >= 0 ? { k: 'm' } : { k: 'n', id: id }) : { k: 'l', id: lk.dataset.l });
  }

  // ---------- add, export, import ----------
  function addTyped(linkSel) {
    var inp = $('chAdd'), id = findExact(inp.value), t = api.t;
    if (!id) { say(t('ch.notFound', inp.value.trim())); return; }
    var from = linkSel && sel && sel.k === 'n' ? sel.id : 0;
    addNode(id, from || 0);
    var l = from ? addLink(from, id, 'hand') : null;
    inp.value = '';
    store();
    select(l ? { k: 'l', id: l.id } : { k: 'n', id: id });
    scrollTo(id);
  }
  var sayTimer = 0;
  // a question in the message line, answered by its buttons: [[answer, label]]
  function ask(msg, answers) {
    var el = $('chMsg');
    if (!el) return;
    clearTimeout(sayTimer);
    el.innerHTML = esc(msg) + answers.map(function (a) { return ' <button type="button" class="link" data-imp="' + a[0] + '">' + esc(a[1]) + '</button>'; }).join('');
    var b = el.querySelector('button');
    if (b) b.focus();
  }
  // withUndo: a button that takes the last removal back
  // route: a button to the map's route window beside the message
  function say(msg, withUndo, route) {
    var el = $('chMsg');
    if (!el || (incoming && el.querySelector('[data-imp]'))) return;   // a question waiting for its answer stays
    el.innerHTML = esc(msg) + (withUndo && undos.length ? ' <button type="button" class="link" data-undo>' + esc(api.t('ch.undo')) + '</button>' : '') +
      (route ? ' <button type="button" class="link" data-route>' + esc(api.t('end.show')) + '</button>' : '');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { el.textContent = ''; }, withUndo || route ? 12000 : 6000);
  }
  // top: on a phone the panel covers the lower half, so the system goes to the upper part of the board
  function scrollTo(id, top) {
    var n = node(id), b = $('chBoard');
    if (!n || !b) return;
    var w = b.clientWidth, h = b.clientHeight, x = n.x * zoom, y = n.y * zoom, nw = NODE_W * zoom, nh = NODE_H * zoom;
    if (x < b.scrollLeft || x + nw > b.scrollLeft + w) b.scrollLeft = Math.max(0, x - w / 2 + nw / 2);
    if (top) b.scrollTop = Math.max(0, y - Math.min(h * 0.2, 60));
    else if (y < b.scrollTop || y + nh > b.scrollTop + h) b.scrollTop = Math.max(0, y - h / 2 + nh / 2);
  }
  function suggest(inp, dl) {
    inp = inp || $('chAdd'); dl = dl || $('chAddList');
    dl.innerHTML = findSys(inp.value).map(function (id) { return '<option value="' + esc(sysName(id)) + '"></option>'; }).join('');
  }
  // the links for a file that may be passed on: who jumped becomes a number, the ship, its mass and the time stay
  function unnamed(links) {
    var ids = {}, used = {}, k = 0;
    links.forEach(function (l) { (l.p || []).forEach(function (x) { if (ANON.test(x.n)) used[x.n] = 1; }); });
    var number = function (n) {
      if (!n || ANON.test(n)) return n;
      if (!ids[n]) { do k++; while (used['#' + k]); ids[n] = '#' + k; }
      return ids[n];
    };
    return links.map(function (l) {
      return Object.assign({}, l, { p: (l.p || []).map(function (x) { return Object.assign({}, x, { n: number(x.n) }); }) });
    });
  }
  function exportJson() {
    var data = JSON.stringify({ kind: 'catseye-chain', v: 1, at: new Date().toISOString(), n: ch.n, l: unnamed(ch.l), g: ch.g, gt: ch.gt }, null, 1);
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = 'catseye-chain-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  // a Nexum map backup comes in as a chain file: systems by EVE id, laid out here as a tree from its home
  function fromNexum(s) {
    if (!root.WCNexum || s.indexOf('nexum-map') < 0) return Promise.resolve(null);
    return loadWh().then(function () {
      var r = root.WCNexum.toChain(s, function (id) { return isJ(id) ? !!whById[id] : !!api.sysInfo(id); },
        function (code) { var tp = whTypes[code]; return tp && tp.life ? tp.life : 0; }, now(), MAX_NODES);
      var got = clean(r.chain);
      if (!got) return null;
      got.l.forEach(function (l) { var tp = whTypes[l.w]; if (l.z < 0 && tp && tp.jump) l.z = sizeOf(tp.jump); });
      var h = got.n.filter(function (n) { return n.h; })[0], pos = layout(got.n, got.l, h ? h.s : got.n.length ? got.n[0].s : 0, built && portrait());
      got.n.forEach(function (n) { if (pos[n.s]) { n.x = pos[n.s].x; n.y = pos[n.s].y; } });
      if (!h && got.n.length) got.n[0].h = 1;
      got.skipped = r.skipped;
      return got;
    });
  }
  // the file is read first; with a chain already here the player then chooses to merge it in or to replace the chain
  var incoming = null;
  function importJson(file) {
    var t = api.t;
    incoming = null;
    if (file.size > FILE_MAX) { say(t('ch.importBad')); return; }
    file.text().then(function (s) {
      return fromNexum(s).then(function (nx) { return { s: s, nx: nx }; });
    }).then(function (r) {
      var v = r.nx ? null : JSON.parse(r.s), got = r.nx || (v && v.kind === 'catseye-chain' ? fromFile(v) : null);
      if (!got || !got.n.length) throw new Error('kind');
      if (!ch.n.length) { importAs(got, 'replace'); return; }
      incoming = got;
      ask(t('ch.importHow', got.n.length, got.l.length) + (share.on ? ' ' + t('ch.importShared') : ''),
        [['merge', t('ch.importMerge')], ['replace', t('ch.importReplace')], ['', t('nx.cancel')]]);
    }).catch(function () { say(t('ch.importBad')); });
  }
  // how: 'merge' | 'replace'. Both are one step to undo
  function importAs(got, how) {
    var t = api.t, had = ch.n.length, was = [ch.n.length, ch.l.length];
    if (had) keepUndo(t('ch.import'), how === 'replace');
    if (how === 'merge') {
      mergeFile(ch, got, now(), home());
      placeFresh();
    } else {
      got.d = Object.assign({}, ch.d, got.d);   // what was removed here stays removed for the room, unless the file has it
      got.n.forEach(function (n) { delete got.d['n' + n.s]; });
      got.l.forEach(function (l) { delete got.d['l' + pairKey(l.a, l.b)]; });
      ch = got;
    }
    sel = null; connectFrom = 0; multi = [];
    if (expire()) { /* closed while the file lay around */ }
    store(); render();
    var skip = got.skipped || {}, over = got.over || 0;
    say((how === 'merge' ? t('ch.importMerged', ch.n.length - was[0], ch.l.length - was[1]) : t('ch.imported', ch.n.length, ch.l.length)) +
      (skip.systems || skip.links ? ' ' + t('ch.importSkip', skip.systems, skip.links) : '') + (over ? ' ' + t('ch.importOver', over, MAX_NODES) : ''), !!had);
  }
  // a file into the chain c: the newer value wins where both know something, and what is only in the file is added even if
  // it was removed here before, since the player asked for it. The chain keeps its own home.
  function mergeFile(c, got, t, homeId) {
    var byN = {}, byL = {};
    c.n.forEach(function (n) { byN[n.s] = n; });
    c.l.forEach(function (l) { byL[pairKey(l.a, l.b)] = l; });
    got.d = {};
    got.n.forEach(function (x) {
      var n = byN[x.s];
      if (homeId) x.h = n ? n.h : 0;
      if (n) return;
      x.u = t; delete x.f; delete c.d['n' + x.s];
    });
    got.l.forEach(function (x) { var k = pairKey(x.a, x.b); if (!byL[k]) { x.u = t; delete x.f; delete c.d['l' + k]; } });
    return mergeChain(c, got);
  }

  // ---------- build ----------
  function build() {
    var el = $('chain');
    el.innerHTML = '<div class="ch-bar" id="chBar">' +
      '<div class="ch-add"><input id="chAdd" list="chAddList" autocomplete="off" spellcheck="false"><datalist id="chAddList"></datalist>' +
      '<button type="button" id="chAddBtn"></button><button type="button" id="chLinkTo"></button></div>' +
      '<div class="ch-tools"><div class="actions"><button type="button" id="chLayout"></button>' +
      '<button type="button" id="chAuto" aria-pressed="true"></button><span class="ch-auto-st" id="chAutoSt"></span></div>' +
      '<div class="actions"><button type="button" id="chShare" aria-pressed="false"></button><span class="ch-auto-st" id="chShareSt"></span></div>' +
      '<div class="actions ch-look">' +
      '<button type="button" id="chRefresh"></button><button type="button" id="chGrid" aria-pressed="true"></button><label class="ch-bgsel"><span id="chBgL"></span><select id="chBg"></select></label></div>' +
      '<div class="actions ch-file"><button type="button" id="chExport"></button><button type="button" id="chCard"></button><button type="button" id="chImportBtn"></button>' +
      '<input type="file" id="chImport" accept="application/json,.json" hidden><button type="button" id="chClear"></button></div>' +
      '<div class="actions ch-oldsig" id="chOldBox" hidden><button type="button" id="chOldSig"></button></div></div>' +
      '<span class="ch-msg" id="chSaveWarn" role="alert"></span>' +
      '<span class="ch-msg" id="chMsg" role="status"></span></div>' +
      '<div class="ch-board" id="chBoard" tabindex="-1"><div class="ch-sizer" id="chSizer"></div><div class="ch-world" id="chWorld"><svg class="ch-links" id="chLinks" aria-hidden="true"></svg><div id="chNodes"></div><svg class="ch-pull" id="chPull" aria-hidden="true" hidden><line/></svg><div class="ch-box" id="chBox" hidden></div></div>' +
      '<p class="ch-empty note" id="chEmpty"></p><div class="ch-menu" id="chMenu" role="menu" hidden></div><div class="ch-tip" id="chTip" role="tooltip" hidden></div></div>' +
      '<aside class="ch-side" id="chSide" aria-live="polite"></aside>' +
      // zoom: a small column over the lower left corner of the board, out of the way of the chain
      '<div class="ch-zoomer" id="chZoomer" role="group"><button type="button" id="chZoomIn">' + ICON.up + '</button><span id="chZoomV">100</span>' +
      '<button type="button" id="chZoomOut">' + ICON.down + '</button><button type="button" id="chFit">' + ICON.fit + '</button></div>';
    var b = $('chBoard');
    b.addEventListener('pointerdown', onDown);
    b.addEventListener('pointerdown', hideTip, true);
    b.addEventListener('scroll', hideTip, { passive: true });
    b.addEventListener('mouseover', function (e) { var f = e.target.closest && e.target.closest('.ch-fx[data-fx]'); if (f) showTip(f); });
    b.addEventListener('mouseout', function (e) { var f = e.target.closest && e.target.closest('.ch-fx[data-fx]'); if (f && !f.contains(e.relatedTarget)) hideTip(); });
    b.addEventListener('pointermove', onMove);
    b.addEventListener('pointerup', onUp);
    b.addEventListener('pointercancel', onUp);
    b.addEventListener('contextmenu', onContext);
    b.addEventListener('wheel', function (e) {
      if (!e.ctrlKey) return;
      e.preventDefault();
      var r = b.getBoundingClientRect();
      zoomBy(Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    $('chZoomIn').addEventListener('click', function () { stepZoom(1); });
    $('chZoomOut').addEventListener('click', function () { stepZoom(-1); });
    $('chGrid').addEventListener('click', function () { look.grid = !look.grid; api.save('chainLook', look); applyLook(); });
    $('chBg').addEventListener('change', function (e) { look.bg = BGS.hasOwnProperty(e.target.value) ? e.target.value : ''; api.save('chainLook', look); applyLook(); });
    $('chFit').addEventListener('click', fit);
    $('chShare').addEventListener('click', toggleShare);
    $('chRefresh').addEventListener('click', refreshAll);
    b.addEventListener('keydown', function (e) {
      var nd = e.target.closest && e.target.closest('.ch-node');
      if (nd && (e.key === 'Enter' || (e.key === ' ' && !e.repeat))) {   // Space also pans (below), so it keeps a pick of several
        e.preventDefault();
        if (e.key === 'Enter' || !multi.length) select({ k: 'n', id: +nd.dataset.s });
      }
      if (e.key === 'Escape') {
        var m = $('chMenu');
        if (m && !m.hidden) { closeMenu(); e.preventDefault(); return; }   // the picked systems stay picked
        if (connectFrom) { connectFrom = 0; render(); }
      }
    });
    $('chMenu').addEventListener('click', function (e) {
      var x = e.target.closest('[data-act],[data-tag]');
      if (!x) return;
      var what = menuFor;
      closeMenu();
      if (x.dataset.tag) setTag(what, x.dataset.tag); else act(x.dataset.act, what);
    });
    $('chMenu').addEventListener('submit', function (e) {
      e.preventDefault();
      var what = menuFor;
      if (what && what.k === 'b' && addAt(what, $('chMenuIn').value)) closeMenu();
    });
    $('chMenu').addEventListener('input', function (e) { if (e.target.id === 'chMenuIn') suggest(e.target, $('chMenuList')); });
    $('chMsg').addEventListener('click', function (e) {
      if (e.target.closest('[data-undo]')) { undo(); return; }
      if (e.target.closest('[data-route]')) { api.showRoute(); return; }
      var b = e.target.closest('[data-imp]'), got = incoming;
      if (!b) return;
      incoming = null; $('chMsg').textContent = '';
      if (got && b.dataset.imp) importAs(got, b.dataset.imp);
    });
    document.addEventListener('pointerdown', function (e) { if (!e.target.closest || !e.target.closest('#chMenu')) closeMenu(); }, true);
    document.addEventListener('keydown', function (e) {
      if (!shown) return;
      var tg = e.target && e.target.tagName;
      if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT' || (e.target && e.target.isContentEditable)) return;
      var mod = e.ctrlKey || e.metaKey;
      if (e.key === ' ' && !e.repeat && !(e.target.closest && e.target.closest('button,a,summary'))) {   // Space held: the left button pans
        spaceDown = true; $('chBoard').classList.add('grab'); e.preventDefault(); return;
      }
      if (mod && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) { if (undos.length) { e.preventDefault(); undo(); } return; }
      if (mod && (e.key === 'a' || e.key === 'A') && ch.n.length) { e.preventDefault(); pickMany(ch.n.map(function (n) { return n.s; })); return; }
      if (e.key === 'Escape' && multi.length && !e.defaultPrevented) { multi = []; render(); return; }
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      if (multi.length) { e.preventDefault(); removeMany(multi); return; }
      if (!sel) return;
      e.preventDefault();
      act(sel.k === 'n' ? 'delnode' : 'dellink');
    });
    var spaceUp = function () { spaceDown = false; if (built) $('chBoard').classList.remove('grab'); };
    document.addEventListener('keyup', function (e) { if (e.key === ' ') spaceUp(); });
    root.addEventListener('blur', spaceUp);
    $('chAdd').addEventListener('input', function () { suggest(); });
    $('chAdd').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addTyped(e.shiftKey || !!(sel && sel.k === 'n')); } });
    $('chAddBtn').addEventListener('click', function () { addTyped(false); });
    $('chLinkTo').addEventListener('click', function () { addTyped(true); });
    $('chOldSig').addEventListener('click', function () { clearOld(); });
    $('chLayout').addEventListener('click', function () {
      var pos = layout(ch.n, ch.l, home(), portrait());
      ch.n.forEach(function (n) { if (pos[n.s] && !n.lk) { n.x = pos[n.s].x; n.y = pos[n.s].y; } });
      store(); render();
    });
    $('chAuto').addEventListener('click', function () { autoOn = !autoOn; api.save('chainAuto', autoOn); poll(); renderBar(); });
    $('chCard').addEventListener('click', function () {
      if (ch.l.length) root.WCUtil.shareCard(api.t, api.lang(), chainCard(ch.l, sysName, api.t));
    });
    $('chExport').addEventListener('click', exportJson);
    $('chImportBtn').addEventListener('click', function () { $('chImport').click(); });
    $('chImport').addEventListener('change', function () { var f = this.files && this.files[0]; if (f) importJson(f); this.value = ''; });
    $('chClear').addEventListener('click', function () {
      if (!ch.n.length || !root.confirm(api.t('ch.clearAsk'))) return;
      keepUndo(api.t('ch.clear'));
      var kept = ch.n.filter(function (n) { return n.lk; }), keep = {};
      kept.forEach(function (n) { keep[n.s] = 1; });
      ch = { n: kept, l: ch.l.filter(function (l) { return keep[l.a] && keep[l.b]; }), g: ch.g, gt: ch.gt, d: ch.d };
      Object.keys(ch.g).forEach(function (s) { if (!keep[s]) delete ch.g[s]; });
      sel = null; connectFrom = 0; multi = [];
      store(); render();
      say(api.t('ch.cleared'), true);
    });
    var side = $('chSide');
    side.addEventListener('click', function (e) {
      var x = e.target.closest('[data-act],[data-sel-l],[data-sel-n],[data-delsig],[data-ws],[data-m],[data-el],[data-tag],[data-tab]');
      if (!x) return;
      if (x.dataset.tab) { panelTab = x.dataset.tab === 'now' ? 'now' : 'base'; api.save('chainTab', panelTab); renderSide(); return; }
      if (x.dataset.tag) { setTag(multi.length > 1 ? { k: 'm' } : sel, x.dataset.tag); return; }
      if (x.dataset.selL) { select({ k: 'l', id: x.dataset.selL }); return; }
      if (x.dataset.selN) { select({ k: 'n', id: +x.dataset.selN }); scrollTo(+x.dataset.selN); return; }
      if (x.dataset.delsig && sel && sel.k === 'n') {
        // Another tab may have cleared a different signature while the editor had focus.
        var stored = !share.on && readChain();
        if (stored) {
          takeStored(stored, last);
          if (stored.g[sel.id] && !saveFailed) ch.g[sel.id] = stored.g[sel.id];
        }
        ch.g[sel.id] = (ch.g[sel.id] || []).filter(function (s) { return s.i !== x.dataset.delsig; });
        store(); render(); return;
      }
      var l = sel && sel.k === 'l' ? link(sel.id) : null;
      if (x.dataset.ws && l) { setType(l, l.w, x.dataset.ws); store(); render(); return; }
      if (x.dataset.m && l) { l.m = +x.dataset.m; store(); render(); return; }
      if (x.dataset.el && l) { setEol(l, +x.dataset.el); store(); render(); return; }
      if (x.dataset.act) act(x.dataset.act);
    });
    side.addEventListener('change', function (e) {
      var l = sel && sel.k === 'l' ? link(sel.id) : null, id = e.target.id;
      if (!l) return;
      if (id === 'chType') setType(l, e.target.value, l.ws);
      else if (id === 'chSize') l.z = +e.target.value;
      else if (id === 'chSa') l.sa = e.target.value;
      else if (id === 'chSb') l.sb = e.target.value;
      else return;
      store(); render();
    });
    side.addEventListener('input', function (e) {
      var n = sel && sel.k === 'n' ? node(sel.id) : null;
      if (!n) return;
      if (e.target.id === 'chNick') { n.k = e.target.value.slice(0, 24); store(); refreshNode(n); }
      else if (e.target.id === 'chSt') { n.st = e.target.value.slice(0, 40); store(); refreshNode(n); }
      else if (e.target.id === 'chSigIn') pasteSigs(n, e.target.value);
    });
    side.addEventListener('focusout', function (e) { if (e.target.id === 'chNick' || e.target.id === 'chSt') setTimeout(function () { if (!side.contains(document.activeElement)) render(); }, 0); });
    built = true;
    setLang();
  }
  function refreshNode(n) {
    var el = $('chNodes').querySelector('.ch-node[data-s="' + n.s + '"]');
    if (el) el.outerHTML = nodeHtml(n);
  }
  function pasteSigs(n, text) {
    var got = parseSigs(text), t = api.t;
    if (!got.length) { $('chSigMsg').textContent = text.trim() ? t('ch.sigBad') : ''; return; }
    var r = mergeSigs(ch.g[n.s], got, now());
    ch.g[n.s] = r.list;
    // links whose signature is no longer in the list lose it
    linksOf(n.s).forEach(function (l) {
      if (l.a === n.s && r.gone.indexOf(l.sa) >= 0) l.sa = '';
      if (l.b === n.s && r.gone.indexOf(l.sb) >= 0) l.sb = '';
    });
    store();
    var ta = $('chSigIn');
    ta.value = '';
    ta.blur();
    render();
    var msg = $('chSigMsg');
    if (msg) msg.textContent = t('ch.sigDone', r.list.length, r.added) + (r.gone.length ? ' ' + t('ch.sigGone', r.gone.length) : '');
  }
  // ---------- sharing through the room of app/draw.js ----------
  function roomApi() { return root.WCDraw && root.WCDraw.roomLive ? root.WCDraw : null; }
  function roomLive() { var D = roomApi(); return !!(D && D.roomLive()); }
  function inRoom() { var D = roomApi(); return !!(D && D.inRoom()); }
  function snapshot() {
    var s = { v: 1, n: ch.n, l: ch.l, g: ch.g, gt: ch.gt, d: ch.d };
    if (JSON.stringify(s).length > SHARE_MAX) s = { v: 1, n: ch.n, l: ch.l, g: {}, gt: {}, d: ch.d };
    if (JSON.stringify(s).length > SHARE_MAX) return null;
    s.w = myWhere();
    s.at = now();   // the sender's clock: edits are ordered by it
    return s;
  }
  // ask: the others who share send theirs back at once (the refresh button); an older Cat's Eye ignores it
  function shareNow(ask) {
    clearTimeout(share.timer);
    if (!share.on || !roomLive()) return;
    var s = snapshot();
    lastWhere = JSON.stringify(myWhere());
    if (!s) { s = { v: 1, w: myWhere() }; say(api.t('ch.shareBig')); }
    if (ask) s.q = 1;
    roomApi().roomSend(s);
  }
  function shareSoon() { if (share.on) { clearTimeout(share.timer); share.timer = setTimeout(shareNow, 1200); } }
  // Anyone in the room can remove systems for everyone, one by mistake or the whole chain on purpose. From the third
  // system of one member within CUT_MS on, the chain as it was before the first of them is kept as an undo step.
  var CUT_MS = 10 * 60000, CUT_N = 3, CUT_STEPS = 3;
  function takeIn(r, who, u) {
    var cut = ch.n.filter(function (n) { var d = r.d['n' + n.s] || 0; return d > (ch.d['n' + n.s] || 0) && d >= (n.u || 0); }).length;
    var was = cut ? JSON.stringify({ n: ch.n, l: ch.l, g: ch.g, gt: ch.gt }) : '';
    if (!mergeChain(ch, r)) return false;
    placeFresh();
    store(true);
    if (built) render();
    var gone = cut ? cutBy(u, who, cut, was) : 0;
    if (gone) say(api.t('ch.cutBy', who, gone), true);
    else say(api.t('ch.shareGot', who, r.n.length));
    return true;
  }
  function cutBy(u, who, n, was) {
    var at = now(), c = share.cut[u];
    if (!c || at - c.t > CUT_MS) c = share.cut[u] = { t: at, n: 0, s: was, kept: 0 };
    c.n += n;
    if (c.n < CUT_N) return 0;
    if (!c.kept && undos.filter(function (x) { return x.m; }).length < CUT_STEPS) { c.kept = 1; keepRoomUndo(api.t('ch.cutBy', who, c.n), c.s, 'm'); }
    return c.kept ? c.n : 0;
  }
  // systems new here go next to a system they link to
  function placeFresh() {
    var fresh = ch.n.filter(function (n) { return n.fresh; });
    fresh.forEach(function (n) { delete n.fresh; });
    fresh.forEach(function (n) { n.x = n.y = -9999; });
    fresh.forEach(function (n, k) {
      // a neighbour that was here before, or one placed just now
      var nb = linksOf(n.s).map(function (l) { return node(other(l, n.s)); }).filter(function (o) { return o && fresh.indexOf(o) < k; })[0];
      var p = spot(nb ? nb.s : 0, n.s);
      n.x = p.x; n.y = p.y;
    });
  }
  function onRoomChain(c, who, u) {
    var w = cleanWhere(c && c.w), at = now();
    if (w && share.on) {
      others[u] = { who: String(who || '?'), at: at, w: w };
      Object.keys(others).forEach(function (k) { if (at - others[k].at > HERE_MS) delete others[k]; });
    }
    var r = fromRoom(c, at), off = c && +c.at > 0 ? +c.at - at : 0;
    if (r && Math.abs(off) > SKEW_MS) {   // its edits would wrongly win, or lose, for as long as the clocks differ
      r = null;
      if (share.on && !share.skew[u]) say(api.t('ch.shareClock', String(who || '?'), Math.round(Math.abs(off) / 60000)));
      share.skew[u] = 1;
    } else if (r) delete share.skew[u];
    if (!share.on) {
      if (r || w) { share.wait[u] = { r: r || (share.wait[u] && share.wait[u].r), who: who, w: w, at: at }; share.offer = who; renderBar(); }
      return;
    }
    var fresh = !share.seen[u];
    share.seen[u] = 1;
    // where the members' characters are changes far more often than the chain: draw it even when the chain is the same
    if (!(r && takeIn(r, who, u)) && w && built && shown && !drag) render();
    if (fresh || (c && c.q === 1)) shareSoon();
  }
  // Consent belongs to this visit. Never carry a saved preference into a different room.
  function toggleShare() {
    if (share.on) { stopShare(); renderBar(); return; }
    if (!roomLive()) { say(api.t('ch.shareNeed')); if (api.openRoom) api.openRoom(); return; }
    if (root.confirm(api.t('ch.shareTip')) && roomLive()) startShare();
  }
  function startShare() {
    share.on = true; share.seen = dict(); share.skew = dict(); share.cut = dict();
    if (ch.n.length) keepRoomUndo(api.t('ch.shareBase'), JSON.stringify({ n: ch.n, l: ch.l, g: ch.g, gt: ch.gt, d: ch.d }), 'b');
    var at = now(), drew = false;
    Object.keys(share.wait).forEach(function (u) {
      var x = share.wait[u];
      if (x.w && at - x.at <= HERE_MS) others[u] = { who: String(x.who || '?'), at: x.at, w: x.w };
      // asked back at once below, so no need to count them as seen
      if (x.r && takeIn(x.r, x.who, u)) drew = true;
    });
    share.wait = dict(); share.offer = '';
    shareNow(true);
    clearInterval(share.beat);
    share.beat = setInterval(shareNow, SHARE_MS);
    if (!drew && built && shown) render();
    renderBar();
  }
  // the refresh button: my characters' places and ships now, kills and jumps again, the room's chains and characters
  // asked for at once, links past their time closed, ship masses still missing fetched
  function refreshAll() {
    var b = $('chRefresh');
    if (b) { b.disabled = true; setTimeout(function () { b.disabled = false; }, 3000); }
    if (expire()) store();
    kills.at = 0; loadKills();
    var need = {};
    ch.l.forEach(function (l) { (l.p || []).forEach(function (x) { if (!x.k && x.s) need[x.s] = 1; }); });
    Object.keys(need).forEach(function (id) { fillMass(+id); });
    if (share.on) shareNow(true);
    poll();
    render();
    say(api.t(share.on ? 'ch.refreshedRoom' : 'ch.refreshed'));
  }
  function stopShare() { others = dict(); lastWhere = ''; share.on = false; clearInterval(share.beat); clearTimeout(share.timer); share.wait = dict(); share.offer = ''; }

  function setLang() {
    if (!built) return;
    var t = api.t;
    $('chAdd').placeholder = t('ch.addPh');
    $('chAdd').setAttribute('aria-label', t('ch.addPh'));
    $('chAddBtn').textContent = t('ch.add');
    $('chLinkTo').textContent = t('ch.addLink');
    $('chLinkTo').title = t('ch.addLinkTip');
    $('chLayout').textContent = t('ch.layout');
    $('chAuto').textContent = t('ch.auto');
    $('chAuto').title = t('ch.autoTip');
    $('chCard').textContent = t('card.open');
    $('chExport').textContent = t('ch.export');
    saveWarning();
    $('chImportBtn').textContent = t('ch.import');
    $('chClear').textContent = t('ch.clear');
    $('chShare').textContent = t('ch.share');
    $('chShare').title = t('ch.shareTip');
    $('chZoomIn').title = $('chZoomIn').ariaLabel = t('ch.zoomIn');
    $('chZoomOut').title = $('chZoomOut').ariaLabel = t('ch.zoomOut');
    $('chFit').title = $('chFit').ariaLabel = t('ch.fitAll');
    $('chZoomer').ariaLabel = t('ch.cZoom');
    $('chRefresh').textContent = t('ch.refresh');
    $('chRefresh').title = t('ch.refreshTip');
    $('chGrid').textContent = t('ch.grid');
    $('chGrid').title = t('ch.gridTip');
    $('chBgL').textContent = t('ch.bg');
    $('chBg').innerHTML = Object.keys(BGS).map(function (k) { return '<option value="' + k + '">' + esc(t('ch.bg.' + (k || 'theme'))) + '</option>'; }).join('');
    applyLook();
    $('chEmpty').textContent = t('ch.empty');
    render();
  }

  // opt: {t, lang, nameLang, load, save, loadScript, nav, sizeName(z), sso() -> WCSSO|null,
  //   sysInfo(id) -> {name, cls: 'H'|'L'|'N', poch, region}|null for k-space, search(q, n) -> [systemId],
  //   gate(a, b) -> stargate between two k-space systems, jumps(a, b) -> gate jumps or null, hullGroup(typeId) -> group id or 0, typeName(typeId) -> ship name, goSys(id)}
  function init(opt) {
    api = opt;
    autoOn = api.load('chainAuto', true) !== false;
    var z = +api.load('chainZoom', 0);
    zoom = z >= Z_MIN && z <= Z_MAX ? z : narrow() ? 0.8 : Z_BASE;
    ch = load();
    undos = trimUndos(api.load('chainUndo', []), now());
    panelTab = api.load('chainTab', 'base') === 'now' ? 'now' : 'base';
    var kg = api.load('shipKg', null);
    if (kg && typeof kg === 'object') Object.keys(kg).forEach(function (k) { if (+kg[k] > 0) shipKg[k] = +kg[k]; });
    var lk = api.load('chainLook', null) || {};
    look = { grid: lk.grid !== false, bg: typeof lk.bg === 'string' && BGS.hasOwnProperty(lk.bg) ? lk.bg : '' };
    last = sigsOf(ch);
    if (root.WCDraw && root.WCDraw.onRoomMsg) {
      root.WCDraw.onRoomMsg(onRoomChain);
      root.WCDraw.onRoom(function () { if (!inRoom()) stopShare(); renderBar(); });
    }
    loadWh().then(function () { if (expire()) store(); if (built) render(); }, function () { if (expire()) store(); });
    // links close on time even while the chain is out of sight and nobody is logged in (the map draws them too)
    setInterval(function () { if (!shown && !drag && expire()) store(); }, 60000);
    poll();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { if (shown) loadKills(); poll(); } });
    if (root.WCSSO) root.WCSSO.on(function () { poll(); });
  }
  function show() {
    shown = true;
    if (!built) build();
    loadWh().then(function () { if (expire()) store(); render(); }, function () { render(); });
    render();
    // end-of-life marks count down on the links and close on time, logged in or not
    clearInterval(tickTimer);
    tickTimer = setInterval(function () {
      if (!shown || drag || box || pan) return;
      loadKills();
      if (expire()) { store(); render(); } else { if (ch.l.some(function (l) { return l.e; })) redrawLinks(); renderOld(); }
    }, 30000);
  }
  function hide() { shown = false; closeMenu(); clearInterval(tickTimer); }

  root.WCChain = {
    chainCard: chainCard,
    init: init, show: show, hide: hide, setLang: setLang, storage: storage,
    nodes: function () { return ch.n.slice(); },
    links: function () { return ch.l.slice(); },
    on: function (f) { subs.push(f); },
    // for the map: k-space pairs joined through the chain, k-space systems with a link, a name given in the chain
    tunnels: function (minSize) { return tunnelsOf(ch, minSize || 0); },
    // a start or goal of a route in wormhole space: the ways from it, and the chain's wormhole systems with name and class
    ways: function (id, minSize) { return waysFrom(linkMap(ch, minSize || 0), +id); },
    holes: function () { return ch.n.filter(function (n) { return isJ(n.s); }).map(function (n) { return n.s; }); },
    about: function (id) { var c = clsOf(+id); return { name: sysName(+id), nick: this.nick(id), c: c.c, b: c.b }; },
    exits: function () { return ch.n.filter(function (n) { return !isJ(n.s) && linksOf(n.s).length; }).map(function (n) { return n.s; }); },
    nick: function (id) { var n = node(+id); return n && n.k ? n.k : ''; },
    label: function (id) { return label(+id); },
    // for the map's home and follow: names typed (wormhole systems too), and the board moved to a system while the tab is open
    find: function (q) { return findSys(q); },
    exact: function (q) { return findExact(q); },
    focus: function (id) { if (shown && built && node(+id)) scrollTo(+id); },
    // pure helpers for the tests
    cleanWhere: cleanWhere, hereList: hereList, HERE_MS: HERE_MS, HERE_MAX: HERE_MAX,
    cleanPasses: cleanPasses, addPasses: addPasses, massBy: massBy, autoMass: autoMass, PASS_MAX: PASS_MAX, MASS_VAR: MASS_VAR, shipCounts: shipCounts,
    parseSigs: parseSigs, mergeSigs: mergeSigs, layout: layout, sizeOf: sizeOf, isWormholeMove: isWormholeMove, kindOf: kindOf,
    mergeChain: mergeChain, mergeFile: mergeFile, fromFile: fromFile, fromRoom: fromRoom, unnamed: unnamed, MAX_LINKS: MAX_LINKS, TOMB_MAX: TOMB_MAX, SKEW_MS: SKEW_MS, undoInto: undoInto, massLeft: massLeft, shipFit: shipFit, touch: touch, capTimes: capTimes, NODE_G: NODE_G, LINK_G: LINK_G,
    tunnelsOf: tunnelsOf, linkMap: linkMap, waysFrom: waysFrom, clean: clean, snap: snap, GRID: GRID, spotAt: spotAt, boardCtx: boardCtx, ctlRows: ctlRows, boardItems: boardItems, trimUndos: trimUndos, UNDO_MAX: UNDO_MAX, UNDO_AGE: UNDO_AGE, UNDO_CHARS: UNDO_CHARS,
    closesAt: closesAt, EOL_MS: EOL_MS, EOL2_MS: EOL2_MS,
    foundAt: foundAt, closedSigs: closedSigs, markClosed: markClosed, oldSigs: oldSigs, dropSigs: dropSigs, countIds: countIds, SIG_OLD_MS: SIG_OLD_MS, SIG_WH_MS: SIG_WH_MS,
    zoomPct: zoomPct, zoomStep: zoomStep, Z_STEPS: Z_STEPS, BGS: BGS, Z_BASE: Z_BASE, Z_MIN: Z_MIN, Z_MAX: Z_MAX,
    NODE_W: NODE_W, NODE_H: NODE_H, LOD1: LOD1, LOD2: LOD2, ROOM_X: ROOM_X, ROOM_Y: ROOM_Y
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCChain;
})(typeof window !== 'undefined' ? window : globalThis);
