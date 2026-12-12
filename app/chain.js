/* Wormhole chain tab: systems joined by wormholes, kept on this device (localStorage wcmap:chain).
   Links come from logged-in characters' locations (a move between two systems with no stargate between them),
   from the probe scanner list pasted in, or by hand. Wormhole space data from data/wh.js (SDE), loaded on demand.
   Stored: {v: 1, n: [node], l: [link], g: {systemId: [signature]}, gt: {systemId: signatures changed}, d: {key: removed}}
     node {s: systemId, x, y, k: display name, st: statics text, h: 1 = home, lk: 1 = locked, t: added, u: changed}
     link {id, a, b: systemIds, w: type code, ws: 'a'|'b' side the code is seen on, z: size 0-4 or -1,
           m: mass 0 stable, 1 reduced, 2 critical, e: end-of-life mark time or 0, t: first seen, sa, sb: signature ids, u: changed}
     signature {i: 'ABC-123', k: kind, n: site name, p: signal %, t: first seen}
     d keys: 'n' + systemId, 'l' + lowId-highId; kept 48 h so a shared room does not bring removed parts back
   Shared rooms (app/draw.js): members who share send the whole chain; the newer side wins per system, link and signature list.
   window.WCChain. */
(function (root) {
  'use strict';
  var NODE_W = 168, NODE_H = 54, COL_W = 270, ROW_H = 76, PAD = 24, GAP_V = 22, ROW_V = 106;
  var POLL_MS = 10000, GAP_MS = 75000, KILLS_MS = 600000, MAX_NODES = 300, MAX_SIGS = 120;
  var SHARE_MS = 45000, SHARE_MAX = 120000, TOMB_MS = 48 * 3600000, Z_MIN = 0.4, Z_MAX = 1.6;
  var EOL_MS = 4 * 3600000, LIFE_DEF_H = 48, LIFE_GRACE_MS = 3600000;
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
      pos[id] = vert ? { x: PAD + Math.round(y * (NODE_W + GAP_V)), y: PAD + depth * ROW_V } : { x: PAD + depth * COL_W, y: PAD + Math.round(y * ROW_H) };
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
  var sel = null, connectFrom = 0, drag = null, pan = null, press = 0, menuFor = null, pts = {}, pinch = null, zoom = 1, worldW = 0, worldH = 0;
  var share = { on: false, timer: 0, beat: 0, seen: {}, wait: {}, offer: '' };
  var chars = {}, pollTimer = 0, autoOn = true, kills = { at: 0, k: {}, j: {} }, killReq = null;
  var subs = [];

  function now() { return Date.now(); }
  // a stored or imported chain, keeping only well-formed systems, links and signatures
  function clean(v) {
    if (!v || v.v !== 1 || !Array.isArray(v.n) || !Array.isArray(v.l)) return null;
    var have = {}, n = [];
    v.n.forEach(function (x) {
      if (!x || typeof x.s !== 'number' || have[x.s] || !isFinite(x.x) || !isFinite(x.y)) return;
      have[x.s] = 1;
      n.push({ s: x.s, x: Math.max(0, Math.min(20000, +x.x)), y: Math.max(0, Math.min(20000, +x.y)), k: String(x.k || '').slice(0, 24),
        st: String(x.st || '').slice(0, 40), h: x.h ? 1 : 0, lk: x.lk ? 1 : 0, t: +x.t || now(), u: +x.u || +x.t || now() });
    });
    var l = [], ids = {};
    v.l.forEach(function (x) {
      if (!x || typeof x.id !== 'string' || ids[x.id] || !have[x.a] || !have[x.b] || x.a === x.b) return;
      ids[x.id] = 1;
      l.push({ id: x.id.slice(0, 20), a: x.a, b: x.b, w: /^[A-Z]\d{3}$/.test(x.w) ? x.w : '', ws: x.ws === 'b' ? 'b' : 'a',
        z: [0, 1, 2, 3, 4].indexOf(x.z) >= 0 ? x.z : -1, m: [0, 1, 2].indexOf(x.m) >= 0 ? x.m : 0, e: +x.e || 0, t: +x.t || now(),
        sa: /^[A-Z]{3}-\d{3}$/.test(x.sa) ? x.sa : '', sb: /^[A-Z]{3}-\d{3}$/.test(x.sb) ? x.sb : '', by: x.by === 'auto' ? 'auto' : 'hand',
        u: +x.u || +x.t || now() });
    });
    var g = {};
    if (v.g && typeof v.g === 'object') Object.keys(v.g).forEach(function (k) {
      if (!have[k] || !Array.isArray(v.g[k])) return;
      g[k] = v.g[k].filter(function (s) { return s && /^[A-Z]{3}-\d{3}$/.test(s.i); }).slice(0, MAX_SIGS)
        .map(function (s) { return { i: s.i, k: KINDS.indexOf(s.k) >= 0 ? s.k : '', n: String(s.n || '').slice(0, 60), p: isFinite(s.p) ? +s.p : null, t: +s.t || now() }; });
    });
    var gt = {}, d = {}, old = now() - TOMB_MS;
    if (v.gt && typeof v.gt === 'object') Object.keys(v.gt).forEach(function (k) { if (g[k] && +v.gt[k] > 0) gt[k] = +v.gt[k]; });
    if (v.d && typeof v.d === 'object') Object.keys(v.d).slice(0, 4000).forEach(function (k) { if (/^(n\d+|l\d+-\d+)$/.test(k) && +v.d[k] > old) d[k] = +v.d[k]; });
    return { n: n, l: l, g: g, gt: gt, d: d };
  }
  function empty() { return { n: [], l: [], g: {}, gt: {}, d: {} }; }
  function load() { return clean(api.load('chain', null)) || empty(); }
  // what changed since the last store gets the time now, what went away a removal mark
  function pairKey(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
  // positions stay on each device: a phone arranges top to bottom, a desktop left to right
  function nodeSig(n) { return [n.k, n.st, n.h, n.lk].join('|'); }
  function linkSig(l) {
    var f = l.a < l.b;
    return [l.w, (l.ws === 'a') === f ? 0 : 1, l.z, l.m, l.e, f ? l.sa : l.sb, f ? l.sb : l.sa].join('|');
  }
  function sigsOf(c) {
    var o = { n: {}, l: {}, g: {} };
    c.n.forEach(function (n) { o.n[n.s] = nodeSig(n); });
    c.l.forEach(function (l) { o.l[pairKey(l.a, l.b)] = linkSig(l); });
    Object.keys(c.g).forEach(function (k) { o.g[k] = JSON.stringify(c.g[k]); });
    return o;
  }
  var last = null;
  function stamp() {
    var t = now(), cur = sigsOf(ch);
    if (last) {
      ch.n.forEach(function (n) { if (last.n[n.s] !== cur.n[n.s]) n.u = t; });
      ch.l.forEach(function (l) { var k = pairKey(l.a, l.b); if (last.l[k] !== cur.l[k]) l.u = t; });
      Object.keys(cur.g).forEach(function (k) { if (last.g[k] !== cur.g[k]) ch.gt[k] = t; });
      Object.keys(last.n).forEach(function (k) { if (!(k in cur.n)) ch.d['n' + k] = t; });
      Object.keys(last.l).forEach(function (k) { if (!(k in cur.l)) ch.d['l' + k] = t; });
    }
    Object.keys(ch.gt).forEach(function (k) { if (!ch.g[k]) delete ch.gt[k]; });
    Object.keys(ch.d).forEach(function (k) { if (ch.d[k] < t - TOMB_MS) delete ch.d[k]; });
    last = cur;
  }
  // merged: true after taking in a shared chain, which is saved as it is and not sent on again
  function store(merged) {
    if (merged) last = sigsOf(ch); else stamp();
    api.save('chain', { v: 1, n: ch.n, l: ch.l, g: ch.g, gt: ch.gt, d: ch.d });
    subs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } });
    if (!merged) shareSoon();
  }
  // another member's chain into c (both as clean() gives them); true when c changed
  function mergeChain(c, r) {
    var changed = false, byN = {}, byL = {};
    c.n.forEach(function (n) { byN[n.s] = n; });
    c.l.forEach(function (l) { byL[pairKey(l.a, l.b)] = l; });
    Object.keys(r.d).forEach(function (k) {
      if ((c.d[k] || 0) >= r.d[k]) return;
      c.d[k] = r.d[k];
      var key = k.slice(1), x = k[0] === 'n' ? byN[key] : byL[key];
      if (!x || x.u >= r.d[k]) return;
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
      else if (n.u >= x.u) return;
      n.k = x.k; n.st = x.st; n.h = x.h; n.lk = x.lk; n.u = x.u; n.t = Math.min(n.t, x.t);
      changed = true;
    });
    r.l.forEach(function (x) {
      var k = pairKey(x.a, x.b);
      if ((c.d['l' + k] || 0) >= x.u || !byN[x.a] || !byN[x.b]) return;
      var l = byL[k];
      if (!l) {
        l = byL[k] = { id: c.l.some(function (o) { return o.id === x.id; }) ? rid() : x.id, a: x.a, b: x.b, by: x.by, t: x.t };
        c.l.push(l);
      } else if (l.u >= x.u) return;
      var flip = l.a !== x.a;
      l.w = x.w; l.ws = flip ? (x.ws === 'a' ? 'b' : 'a') : x.ws; l.z = x.z; l.m = x.m; l.e = x.e;
      l.sa = flip ? x.sb : x.sa; l.sb = flip ? x.sa : x.sb; l.u = x.u; l.t = Math.min(l.t, x.t);
      changed = true;
    });
    Object.keys(r.g).forEach(function (k) {
      if (!byN[k] || (c.gt[k] || 0) >= (r.gt[k] || 0)) return;
      c.g[k] = r.g[k]; c.gt[k] = r.gt[k];
      changed = true;
    });
    return changed;
  }
  // k-space systems joined through the chain, each pair once: {a, b, n: wormhole jumps, z: smallest size on the way
  // (-1 when one is unknown), via: wormhole space systems between, sa, sb: signatures to warp to at a and b}.
  // A link of unknown size only counts for the smallest ships (minSize 0).
  function tunnelsOf(c, minSize) {
    var out = [], adj = {};
    c.l.forEach(function (l) {
      if (!(l.z >= minSize || (l.z < 0 && !minSize))) return;
      (adj[l.a] = adj[l.a] || []).push(l); (adj[l.b] = adj[l.b] || []).push(l);
    });
    c.n.forEach(function (st) {
      if (isJ(st.s) || !adj[st.s]) return;
      var info = {}, q = [st.s];
      info[st.s] = { n: 0, z: 4, via: [], sa: '' };
      for (var h = 0; h < q.length; h++) {
        var u = q[h], iu = info[u];
        adj[u].forEach(function (l) {
          var v = l.a === u ? l.b : l.a;
          if (info[v]) return;
          var iv = info[v] = { n: iu.n + 1, z: iu.z < 0 || l.z < 0 ? -1 : Math.min(iu.z, l.z), via: iu.via.concat(isJ(v) ? [v] : []), sa: iu.n ? iu.sa : (l.a === u ? l.sa : l.sb) };
          if (isJ(v)) { if (adj[v]) q.push(v); }
          else if (v > st.s) out.push({ a: st.s, b: v, n: iv.n, z: iv.z, via: iv.via, sa: iv.sa, sb: l.a === v ? l.sa : l.sb });
        });
      }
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
    return wh.x[w.e].map(function (r) { var l = wh.xl[r[0]] || []; return [l[li] || l[1] || '', r[1][w.c - 1]]; }).filter(function (r) { return r[1] != null; });
  }
  function fxTable(id) {
    var rows = fxRows(id);
    return rows.length ? '<table class="ch-fxt">' + rows.map(function (r) {
      return '<tr><td>' + esc(r[0]) + '</td><td>' + (r[1] > 0 ? '+' : '') + r[1] + '%</td></tr>';
    }).join('') + '</table>' : '';
  }
  function fxTip(id) {
    var fx = effectId(id);
    return fx ? '<div class="ch-fxh"><i class="ch-fx fx-' + fx + '"></i><b>' + esc(effectName(id)) + '</b>' + badge(id) + '</div>' + fxTable(id) : '';
  }
  // my characters in a system: the one picked in the login window first, the rest as "+N" with every name on hover
  function charsHtml(me) {
    var A = sso(), cur = A && A.current ? A.current() : null;
    var list = me.slice().sort(function (a, b) { return (cur && b.id === cur.id) - (cur && a.id === cur.id) || String(a.name).localeCompare(String(b.name)); });
    return '<span class="ch-who" title="' + esc(list.map(function (c) { return c.name; }).join('\n')) + '">' + esc(list[0].name) +
      (list.length > 1 ? ' <span class="ch-dim">' + esc(api.t('ch.more', list.length - 1)) + '</span>' : '') + '</span>';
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
    return { x: x, y: y };
  }
  function addNode(id, near) {
    var n = node(id);
    if (n) return n;
    var p = spot(near, id);
    n = { s: id, x: p.x, y: p.y, k: '', st: '', h: ch.n.length ? 0 : 1, lk: 0, t: now() };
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
    l = { id: rid(), a: a, b: b, w: '', ws: 'a', z: -1, m: 0, e: 0, t: now(), sa: '', sb: '', by: how || 'hand' };
    ch.l.push(l);
    return l;
  }
  function removeNode(id, quiet) {
    ch.n = ch.n.filter(function (n) { return n.s !== id; });
    ch.l = ch.l.filter(function (l) { return l.a !== id && l.b !== id; });
    delete ch.g[id];
    if (sel && sel.k === 'n' && sel.id === id) sel = null;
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
  }
  // wormholes close: an end-of-life mark after 4 h, any other after the type's lifetime (48 h when unknown) and an hour's grace
  function expire() {
    var t = now(), gone = [];
    ch.l.forEach(function (l) {
      var tp = whTypes[l.w], life = (tp && tp.life ? tp.life : LIFE_DEF_H) * 3600000;
      if ((l.e && t - l.e > EOL_MS) || t - l.t > life + LIFE_GRACE_MS) gone.push(l);
    });
    if (!gone.length) return false;
    var ends = {};
    gone.forEach(function (l) { ends[l.a] = 1; ends[l.b] = 1; });
    ch.l = ch.l.filter(function (l) { return gone.indexOf(l) < 0; });
    // systems left with no link that nobody stands in go with them
    var here = {};
    Object.keys(chars).forEach(function (c) { if (chars[c].sys) here[chars[c].sys] = 1; });
    ch.n = ch.n.filter(function (n) { return !ends[n.s] || n.h || n.lk || here[n.s] || linksOf(n.s).length; });
    return true;
  }

  // ---------- automatic record from the characters' locations ----------
  function sso() { return api.sso(); }
  function poll() {
    clearTimeout(pollTimer);
    var A = sso();
    if (!A || !autoOn) { chars = {}; renderBar(); return; }
    var list = A.chars().filter(function (c) { return !c.bad; });
    if (!list.length) { chars = {}; renderBar(); return; }
    Object.keys(chars).forEach(function (id) { if (!list.some(function (c) { return String(c.id) === id; })) delete chars[id]; });
    Promise.all(list.map(function (c) { return pollChar(A, c); })).then(function () {
      if (expire()) store();
      renderBar(); if (shown) render();
    }, function () {}).then(function () { pollTimer = setTimeout(poll, POLL_MS); });
  }
  function pollChar(A, c) {
    var base = '/characters/' + c.id + '/', o = { char: c.id };
    return A.esi(base + 'online/', o).then(function (r) {
      var st = chars[c.id] || (chars[c.id] = { id: c.id, name: c.name, sys: 0, ship: 0, at: 0, online: false });
      st.name = c.name;
      st.online = !!(r.body && r.body.online);
      if (!st.online) { st.sys = 0; return; }
      return Promise.all([A.esi(base + 'location/', o), A.esi(base + 'ship/', o)]).then(function (x) {
        var loc = x[0].body || {}, sh = x[1].body || {};
        var cur = { sys: loc.solar_system_id || 0, ship: sh.ship_type_id || 0, docked: !!(loc.station_id || loc.structure_id), at: now() };
        var prev = st.sys ? { sys: st.sys, ship: st.ship, at: st.at } : null;
        moved(prev, cur);
        st.sys = cur.sys; st.ship = cur.ship; st.at = cur.at;
      });
    }).catch(function () { /* the next poll tries again */ });
  }
  function moved(prev, cur) {
    if (!cur.sys) return;
    var changed = false;
    if (isWormholeMove(prev, cur, { gate: api.gate, jspace: isJ, group: api.hullGroup, inChain: node })) {
      addNode(prev.sys, 0);
      addNode(cur.sys, prev.sys);
      addLink(prev.sys, cur.sys, 'auto');
      changed = true;
    } else if (isJ(cur.sys) && !node(cur.sys)) {
      addNode(cur.sys, 0);   // in wormhole space with no known way in: the system stands alone until a link is made
      changed = true;
    }
    if (changed) store();
  }
  function charsAt(id) {
    return Object.keys(chars).map(function (k) { return chars[k]; }).filter(function (c) { return c.online && c.sys === id; });
  }

  // ---------- kills and jumps in the last hour (ESI, public) ----------
  function loadKills() {
    if (killReq || now() - kills.at < KILLS_MS || !root.fetch) return;
    killReq = Promise.all(['/universe/system_kills/', '/universe/system_jumps/'].map(function (p) {
      return fetch(ESI + p + DS).then(function (r) { if (!r.ok) throw new Error('ESI ' + r.status); return r.json(); });
    })).then(function (x) {
      var k = {}, j = {};
      (x[0] || []).forEach(function (o) { k[o.system_id] = [o.ship_kills || 0, o.pod_kills || 0, o.npc_kills || 0]; });
      (x[1] || []).forEach(function (o) { j[o.system_id] = o.ship_jumps || 0; });
      kills = { at: now(), k: k, j: j };
      if (shown) render();
    }, function () { kills.at = now() - KILLS_MS + 60000; }).then(function () { killReq = null; });
  }

  // ---------- drawing ----------
  var ICON = {
    me: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="currentColor"><circle cx="8" cy="5" r="3"/><path d="M2.5 14c.6-3 2.7-4.6 5.5-4.6s4.9 1.6 5.5 4.6z"/></svg>',
    kill: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="5"/><path d="M8 1v4M8 11v4M1 8h4M11 8h4"/></svg>',
    home: '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" fill="currentColor"><path d="M8 2 1.5 7.5h2V14h3.5v-4h2v4h3.5V7.5h2z"/></svg>',
    lock: '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" fill="currentColor"><path d="M4.5 7V5a3.5 3.5 0 017 0v2h1v7.5h-9V7zm2 0h3V5a1.5 1.5 0 00-3 0z"/></svg>'
  };
  function fmtAge(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    return m < 60 ? api.t('ch.min', m) : api.t('ch.hm', Math.floor(m / 60), m % 60);
  }
  function nodeHtml(n) {
    var me = charsAt(n.s), k = kills.k[n.s], kn = k ? k[0] + k[1] : 0, eff = effectName(n.s), kin = isJ(n.s) ? null : api.sysInfo(n.s);
    var on = sel && sel.k === 'n' && sel.id === n.s;
    var fx = effectId(n.s);
    var sub = [n.k ? '<span class="ch-real">' + esc(sysName(n.s)) + '</span>' : '',
      n.st ? '<span class="ch-st" title="' + esc(api.t('ch.statics')) + '">' + esc(n.st) + '</span>' : ''].filter(Boolean).join('');
    var marks = (staticsOf(n.s).length ? '<span class="ch-sts">' + staticBadges(n.s) + '</span>' : '') +
      (n.h ? '<span class="ch-home" title="' + esc(api.t('ch.home')) + '">' + ICON.home + '</span>' : '') +
      (n.lk ? '<span class="ch-lock" title="' + esc(api.t('ch.lock')) + '">' + ICON.lock + '</span>' : '') +
      (me.length ? '<span class="ch-me" title="' + esc(me.map(function (c) { return c.name; }).join('\n')) + '">' + ICON.me + me.length + '</span>' : '') +
      (kn ? '<span class="ch-kill" title="' + esc(api.t('ch.kills1h', k[0], k[1], k[2])) + '">' + ICON.kill + kn + '</span>' : '');
    return '<div class="ch-node' + (on ? ' on' : '') + (connectFrom === n.s ? ' from' : '') + (me.length ? ' here' : '') + (n.h ? ' home' : '') + (n.lk ? ' locked' : '') +
      '" data-s="' + n.s + '" style="left:' + n.x + 'px;top:' + n.y + 'px" tabindex="0">' +
      '<div class="ch-n-top">' + badge(n.s) + '<span class="ch-n-name' + (n.k ? ' ch-renamed' : '') + '">' + esc(label(n.s)) + '</span>' +
      (fx ? '<i class="ch-fx fx-' + fx + '" data-fx="' + n.s + '" aria-label="' + esc(eff) + '"></i>' : '') + '</div>' +
      '<div class="ch-n-sub"><span class="ch-n-l">' + (sub || (kin ? '<span class="ch-dim">' + esc(kin.region) + '</span>' : '')) + '</span>' +
      (marks ? '<span class="ch-n-r">' + marks + '</span>' : '') + '</div></div>';
  }
  function linkLabel(l) {
    var parts = [];
    if (l.w) parts.push(l.w);
    if (l.z >= 0) parts.push(SIZE_ABBR[l.z]);
    if (l.e) parts.push('EOL');
    return parts.join(' · ');
  }
  function linkSvg(l) {
    var a = node(l.a), b = node(l.b);
    if (!a || !b) return '';
    var x1 = a.x + NODE_W / 2, y1 = a.y + NODE_H / 2, x2 = b.x + NODE_W / 2, y2 = b.y + NODE_H / 2;
    var on = sel && sel.k === 'l' && sel.id === l.id;
    var cls = 'ch-link m' + l.m + (l.e ? ' eol' : '') + (on ? ' on' : '') + (l.z >= 0 ? ' z' + l.z : '');
    return '<g class="' + cls + '" data-l="' + esc(l.id) + '"><line class="hit" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>' +
      '<line class="ln" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/></g>';
  }
  function labelHtml(l) {
    var a = node(l.a), b = node(l.b), txt = linkLabel(l);
    if (!a || !b || !txt) return '';
    var x = (a.x + b.x) / 2 + NODE_W / 2, y = (a.y + b.y) / 2 + NODE_H / 2;
    return '<div class="ch-lab m' + l.m + (l.e ? ' eol' : '') + '" data-l="' + esc(l.id) + '" style="left:' + x + 'px;top:' + y + 'px">' + esc(txt) + '</div>';
  }
  function render() {
    if (!built) return;
    hideTip();
    var w = $('chWorld'), maxX = 0, maxY = 0;
    ch.n.forEach(function (n) { maxX = Math.max(maxX, n.x + NODE_W); maxY = Math.max(maxY, n.y + NODE_H); });
    worldW = maxX + PAD * 4; worldH = maxY + PAD * 4;
    w.style.width = worldW + 'px'; w.style.height = worldH + 'px';
    $('chLinks').setAttribute('width', worldW); $('chLinks').setAttribute('height', worldH);
    applyZoom();
    $('chLinks').innerHTML = ch.l.map(linkSvg).join('');
    $('chNodes').innerHTML = ch.n.map(nodeHtml).join('') + ch.l.map(labelHtml).join('');
    $('chEmpty').hidden = ch.n.length > 0;
    if (shown) loadKills();
    $('chBoard').classList.toggle('connecting', !!connectFrom);
    $('chain').classList.toggle('has-sel', !!sel);
    renderSide();
    renderBar();
  }
  function redrawLinks() {
    $('chLinks').innerHTML = ch.l.map(linkSvg).join('');
    var labs = ch.l.map(labelHtml).join('');
    $('chNodes').querySelectorAll('.ch-lab').forEach(function (x) { x.remove(); });
    $('chNodes').insertAdjacentHTML('beforeend', labs);
  }

  // ---------- toolbar ----------
  function renderBar() {
    if (!built) return;
    var t = api.t, A = sso(), st = $('chAutoSt'), btn = $('chAuto');
    btn.setAttribute('aria-pressed', String(autoOn));
    btn.classList.toggle('on', autoOn);
    var on = Object.keys(chars).filter(function (k) { return chars[k].online; }).length;
    st.textContent = !autoOn ? t('ch.autoOff') : !A || !A.chars().length ? t('ch.autoLogin') : t('ch.autoOn', on);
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
    var t = api.t, list = ch.g[id] || [];
    if (!list.length) return '<p class="note">' + esc(t('ch.sigNone')) + '</p>';
    var to = {};
    linksOf(id).forEach(function (l) { var s = l.a === id ? l.sa : l.sb; if (s) to[s] = other(l, id); });
    return '<table class="ch-sigs"><thead><tr><th>ID</th><th>' + esc(t('ch.sigKind')) + '</th><th>' + esc(t('ch.sigName')) + '</th><th>%</th><th></th></tr></thead><tbody>' +
      list.map(function (s) {
        var dest = to[s.i] ? ' → ' + label(to[s.i]) : '';
        return '<tr class="k-' + esc(s.k || 'none') + '"><td class="num">' + esc(s.i) + '</td><td>' + esc(kindName(s.k)) + '</td><td>' + esc((s.n || '') + dest) +
          '</td><td class="num">' + (s.p != null ? esc(String(Math.round(s.p))) : '') + '</td><td><button type="button" class="ch-x" data-delsig="' + esc(s.i) + '" aria-label="' + esc(t('ch.del')) + '">×</button></td></tr>';
      }).join('') + '</tbody></table>';
  }
  // gate jumps from a k-space system to each trade hub, nearest first
  function hubJumps(id) {
    return HUBS.map(function (h) { return { h: h, n: api.jumps(id, h) }; }).filter(function (x) { return x.n != null; }).sort(function (a, b) { return a.n - b.n; });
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
  function nodePanel(n) {
    var t = api.t, id = n.s, me = charsAt(id), k = kills.k[id], j = kills.j[id], eff = effectName(id), kin = api.sysInfo(id);
    var info = [];
    if (eff && !fxRows(id).length) info.push(esc(t('ch.effect') + ': ' + eff));
    if (kin && kin.region) info.push(esc(kin.region));
    info.push(esc(t('ch.kills1h', k ? k[0] : 0, k ? k[1] : 0, k ? k[2] : 0) + (isJ(id) ? '' : ' · ' + t('ch.jumps1h', j || 0))));
    if (me.length) info.push(esc(t('ch.chars')) + ': ' + charsHtml(me));
    var av = api.assets ? api.assets(id) : '';
    if (av) info.push(esc(t('ch.assets', av)));
    var ls = linksOf(id);
    return '<div class="ch-p-head">' + badge(id) + (effectId(id) ? '<i class="ch-fx fx-' + effectId(id) + '"></i>' : '') + '<h3>' + esc(label(id)) +
      (n.k ? ' <small class="ch-dim">' + esc(sysName(id)) + '</small>' : '') + '</h3></div>' +
      (fxRows(id).length ? '<div class="ch-fxbox">' + fxTip(id) + '</div>' : '') +
      '<p class="ch-info">' + info.join('<br>') + '</p>' +
      '<div class="actions">' + (isJ(id) ? '' : '<button type="button" data-act="map">' + esc(t('ch.onMap')) + '</button>') +
      '<button type="button" data-act="home" aria-pressed="' + !!n.h + '"' + (n.h ? ' class="on"' : '') + '>' + esc(t('ch.home')) + '</button>' +
      '<button type="button" data-act="lock" aria-pressed="' + !!n.lk + '"' + (n.lk ? ' class="on"' : '') + ' title="' + esc(t('ch.lockTip')) + '">' + esc(t(n.lk ? 'ch.unlock' : 'ch.lock')) + '</button>' +
      '<button type="button" data-act="connect">' + esc(t('ch.connect')) + '</button>' +
      '<button type="button" data-act="delnode"' + (n.lk ? ' disabled title="' + esc(t('ch.lockTip')) + '"' : '') + '>' + esc(t('ch.del')) + '</button></div>' +
      '<label class="ch-f"><span>' + esc(t('ch.nick')) + '</span><input id="chNick" maxlength="24" value="' + esc(n.k) + '" placeholder="' + esc(sysName(id)) + '" autocomplete="off"></label>' +
      (staticsOf(id).length ? '<h4>' + esc(t('ch.statics')) + '</h4><ul class="ch-ll ch-stl">' + staticsOf(id).map(function (c) {
        var w = whTypes[c], d = destBadge(w.to);
        return '<li><span><b class="ch-cls ch-' + d.c + '">' + esc(d.b) + '</b> ' + esc(c) + '</span><span class="note">' +
          esc([w.jump ? t('ch.jumpMass') + ' ' + fmtMass(w.jump) : '', w.life ? t('ch.life', w.life) : ''].filter(Boolean).join(' · ')) + '</span></li>';
      }).join('') + '</ul>' : '') +
      '<label class="ch-f"><span>' + esc(t(staticsOf(id).length ? 'ch.note' : 'ch.statics')) + '</span><input id="chSt" maxlength="40" value="' + esc(n.st) + '" placeholder="' + esc(t(staticsOf(id).length ? 'ch.notePh' : 'ch.staticsPh')) + '" autocomplete="off"></label>' +
      hubsHtml(id) +
      (ls.length ? '<h4>' + esc(t('ch.links')) + '</h4><ul class="ch-ll">' + ls.map(function (l) {
        var o = other(l, id);
        return '<li><button type="button" data-sel-l="' + esc(l.id) + '">' + badge(o) + '<span>' + esc(label(o)) + '</span><span class="ch-dim">' + esc(linkLabel(l)) + '</span></button></li>';
      }).join('') + '</ul>' : '') +
      '<h4>' + esc(t('ch.sigs')) + '</h4>' +
      '<textarea id="chSigIn" class="intel-in" rows="3" spellcheck="false" autocomplete="off" placeholder="' + esc(t('ch.sigPh')) + '"></textarea>' +
      '<p class="note" id="chSigMsg" aria-live="polite"></p>' + sigTable(id) +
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
  function linkPanel(l) {
    var t = api.t, tp = whTypes[l.w], age = now() - l.t;
    var sigOpt = function (sys, cur) {
      var list = (ch.g[sys] || []).filter(function (s) { return s.k === 'wh' || !s.k; });
      return opt('', '-', cur) + list.map(function (s) { return opt(s.i, s.i + (s.n ? ' · ' + s.n : ''), cur); }).join('') + (cur && !list.some(function (s) { return s.i === cur; }) ? opt(cur, cur, cur) : '');
    };
    var facts = [];
    if (tp && tp.mass) facts.push(t('ch.mass') + ': ' + fmtMass(tp.mass));
    if (tp && tp.jump) facts.push(t('ch.jumpMass') + ': ' + fmtMass(tp.jump));
    if (tp && tp.life) facts.push(t('ch.life', tp.life));
    var left = l.e ? EOL_MS - (now() - l.e) : (tp && tp.life ? tp.life * 3600000 - age : 0);
    return '<div class="ch-p-head"><h3>' + badge(l.a) + esc(label(l.a)) + ' ⇄ ' + badge(l.b) + esc(label(l.b)) + '</h3></div>' +
      '<p class="ch-info">' + esc(t('ch.seen', new Date(l.t).toLocaleString(api.lang(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }), fmtAge(age))) +
      (l.by === 'auto' ? ' · ' + esc(t('ch.byAuto')) : '') + (left > 0 ? '<br>' + esc(t('ch.left', fmtAge(left))) : '') + '</p>' +
      '<label class="ch-f"><span>' + esc(t('ch.type')) + '</span><select id="chType">' + typeOptions(l) + '</select></label>' +
      '<div class="ch-side-pick" role="group" aria-label="' + esc(t('ch.typeSide')) + '"><span>' + esc(t('ch.typeSide')) + '</span>' +
      '<button type="button" data-ws="a" aria-pressed="' + (l.ws !== 'b') + '">' + esc(label(l.a)) + '</button><button type="button" data-ws="b" aria-pressed="' + (l.ws === 'b') + '">' + esc(label(l.b)) + '</button></div>' +
      (facts.length ? '<p class="ch-info">' + facts.map(esc).join(' · ') + '</p>' : '') +
      '<label class="ch-f"><span>' + esc(t('ch.size')) + '</span><select id="chSize">' + opt(-1, t('ch.unknown'), l.z) + [0, 1, 2, 3, 4].map(function (z) { return opt(z, api.sizeName(z), l.z); }).join('') + '</select></label>' +
      '<div class="ch-seg" role="group" aria-label="' + esc(t('ch.massSt')) + '"><span>' + esc(t('ch.massSt')) + '</span>' + [0, 1, 2].map(function (m) {
        return '<button type="button" class="m' + m + '" data-m="' + m + '" aria-pressed="' + (l.m === m) + '">' + esc(t('ch.m' + m)) + '</button>';
      }).join('') + '</div>' +
      '<div class="actions"><button type="button" data-act="eol" aria-pressed="' + !!l.e + '"' + (l.e ? ' class="on"' : '') + '>EOL</button>' +
      '<button type="button" data-act="dellink">' + esc(t('ch.del')) + '</button></div>' +
      '<label class="ch-f"><span>' + esc(t('ch.sigIn', label(l.a))) + '</span><select id="chSa">' + sigOpt(l.a, l.sa) + '</select></label>' +
      '<label class="ch-f"><span>' + esc(t('ch.sigIn', label(l.b))) + '</span><select id="chSb">' + sigOpt(l.b, l.sb) + '</select></label>';
  }
  function renderSide() {
    var el = $('chSide'), t = api.t, focus = document.activeElement && document.activeElement.id;
    if (focus === 'chNick' || focus === 'chSt' || focus === 'chSigIn') return;   // typing: the list refreshes when it ends
    var n = sel && sel.k === 'n' ? node(sel.id) : null, l = sel && sel.k === 'l' ? link(sel.id) : null;
    if (!n && !l) { sel = null; $('chain').classList.remove('has-sel'); el.innerHTML = '<p class="note">' + esc(t(ch.n.length ? 'ch.pick' : 'ch.help')) + '</p>' + '<p class="note">' + esc(t('ch.keep')) + '</p>'; return; }
    el.innerHTML = '<button type="button" class="ch-close" data-act="close" aria-label="' + esc(t('ch.close')) + '" title="' + esc(t('ch.close')) + '">×</button>' + (n ? nodePanel(n) : linkPanel(l));
  }
  function select(s) {
    var ae = document.activeElement;
    if (ae && $('chSide').contains(ae)) ae.blur();
    sel = s; connectFrom = 0;
    render();
    if (s && narrow()) { var n = s.k === 'n' ? node(s.id) : link(s.id) && node(link(s.id).a); if (n) scrollTo(n.s, true); }
    if (api.nav) api.nav();
  }
  function portrait() { var b = $('chBoard'); return !!b && b.clientHeight > b.clientWidth; }
  function narrow() { return root.matchMedia ? root.matchMedia('(max-width: 860px)').matches : false; }

  // ---------- context menu ----------
  function openMenu(x, y, what) {
    var t = api.t, m = $('chMenu'), items = [];
    menuFor = what;
    if (what.k === 'n') {
      var n = node(what.id);
      if (!n) return;
      items = [['connect', t('ch.connect')], ['rename', t('ch.rename')]].concat(n.h ? [] : [['home', t('ch.home')]])
        .concat([['lock', t(n.lk ? 'ch.unlock' : 'ch.lock')]]).concat(isJ(what.id) ? [] : [['map', t('ch.onMap')]]).concat(n.lk ? [] : [['delnode', t('ch.del')]]);
    } else {
      var l = link(what.id);
      if (!l) return;
      items = [['m0', t('ch.m0')], ['m1', t('ch.m1')], ['m2', t('ch.m2')], ['eol', l.e ? t('ch.eolOff') : 'EOL'], ['dellink', t('ch.del')]];
    }
    m.innerHTML = items.map(function (i) { return '<button type="button" role="menuitem" data-act="' + i[0] + '">' + esc(i[1]) + '</button>'; }).join('');
    m.hidden = false;
    var bd = $('chBoard'), b = bd.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = bd.scrollLeft + Math.max(4, Math.min(x - b.left, bd.clientWidth - w - 4)) + 'px';
    m.style.top = bd.scrollTop + Math.max(4, Math.min(y - b.top, bd.clientHeight - h - 4)) + 'px';
    m.querySelector('button').focus({ preventScroll: true });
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
    what = what || sel;
    if (!what) return;
    var n = what.k === 'n' ? node(what.id) : null, l = what.k === 'l' ? link(what.id) : null;
    if (a === 'map' && n) { api.goSys(n.s); return; }
    if (a === 'close') { select(null); return; }
    if (a === 'home' && n) { ch.n.forEach(function (x) { x.h = x === n ? 1 : 0; }); store(); render(); return; }
    if (a === 'lock' && n) { n.lk = n.lk ? 0 : 1; store(); render(); return; }
    if (a === 'rename' && n) { select({ k: 'n', id: n.s }); var inp = $('chNick'); if (inp) { inp.focus(); inp.select(); } return; }
    if (a === 'connect' && n) { connectFrom = n.s; sel = what; render(); say(api.t('ch.connectHint')); return; }
    if (a === 'delnode' && n && !n.lk) { removeNode(n.s); return; }
    if (a === 'clrsig' && n) { delete ch.g[n.s]; store(); render(); return; }
    if (a === 'dellink' && l) { removeLink(l.id); return; }
    if (a === 'eol' && l) { l.e = l.e ? 0 : now(); store(); render(); return; }
    if (/^m[012]$/.test(a) && l) { l.m = +a[1]; store(); render(); }
  }

  // ---------- pointer: select, drag systems, pan the board, pinch or ctrl+wheel to zoom, connect, long press menu ----------
  function onDown(e) {
    if (e.button > 0) return;
    if (e.target.closest('#chMenu')) return;   // the menu sits in the board: a press on its items is theirs, not the board's
    closeMenu();
    var b = $('chBoard'), el = e.target.closest('.ch-node'), lk = e.target.closest('[data-l]');
    clearTimeout(press);
    if (e.pointerType !== 'mouse') {
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var many = Object.keys(pts).length;
      if (many === 2) { startPinch(); return; }
      if (many > 2) return;
    }
    if (el) {
      var id = +el.dataset.s, n = node(id);
      if (!n) return;
      drag = { id: id, sx: e.clientX, sy: e.clientY, x0: n.x, y0: n.y, moved: false, pid: e.pointerId, lk: !!n.lk };
      if (e.pointerType !== 'mouse') press = setTimeout(function () { if (drag && !drag.moved) { var d = drag; drag = null; openMenu(d.sx, d.sy, { k: 'n', id: d.id }); } }, 550);
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    var lid = lk ? lk.dataset.l : '';
    if (lid && e.pointerType !== 'mouse') press = setTimeout(function () { pan = null; openMenu(e.clientX, e.clientY, { k: 'l', id: lid }); }, 550);
    pan = { link: lid, sx: e.clientX, sy: e.clientY, l: b.scrollLeft, t: b.scrollTop, moved: false };
  }
  function startPinch() {
    clearTimeout(press);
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
    if (drag) {
      var dx = (e.clientX - drag.sx) / zoom, dy = (e.clientY - drag.sy) / zoom;
      if (!drag.moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 5) return;
      drag.moved = true; clearTimeout(press);
      var n = node(drag.id);
      if (!n || drag.lk) return;
      n.x = Math.max(0, Math.round((drag.x0 + dx) / 2) * 2); n.y = Math.max(0, Math.round((drag.y0 + dy) / 2) * 2);
      var el = $('chNodes').querySelector('.ch-node[data-s="' + drag.id + '"]');
      if (el) { el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; }
      redrawLinks();
    } else if (pan) {
      var bd = $('chBoard');
      if (!pan.moved && Math.abs(e.clientX - pan.sx) + Math.abs(e.clientY - pan.sy) > (e.pointerType === 'mouse' ? 4 : 8)) { pan.moved = true; pan.link = ''; clearTimeout(press); }
      if (pan.moved) { bd.scrollLeft = pan.l - (e.clientX - pan.sx); bd.scrollTop = pan.t - (e.clientY - pan.sy); }
    }
  }
  function onUp(e) {
    clearTimeout(press);
    delete pts[e.pointerId];
    if (pinch) { if (Object.keys(pts).length < 2) { pinch = null; api.save('chainZoom', zoom); } return; }
    if (drag) {
      var d = drag; drag = null;
      if (e.type === 'pointercancel') return;
      if (d.moved && !d.lk) { store(); render(); return; }
      if (connectFrom && connectFrom !== d.id) { var l = addLink(connectFrom, d.id, 'hand'); connectFrom = 0; store(); select({ k: 'l', id: l.id }); return; }
      select({ k: 'n', id: d.id });
      return;
    }
    if (pan) {
      var p = pan; pan = null;
      if (e.type === 'pointercancel' || p.moved) return;
      if (p.link) { select({ k: 'l', id: p.link }); return; }
      if (connectFrom) { connectFrom = 0; render(); } else if (sel) select(null);
    }
  }
  // zoom: the world is scaled, a sizer under it gives the board its scroll size
  function applyZoom() {
    var w = $('chWorld'), z = $('chSizer');
    if (!w) return;
    w.style.transform = zoom === 1 ? '' : 'scale(' + zoom + ')';
    z.style.width = Math.ceil(worldW * zoom) + 'px'; z.style.height = Math.ceil(worldH * zoom) + 'px';
    $('chZoomV').textContent = Math.round(zoom * 100) + '%';
  }
  // keep world point (wx, wy) under board point (ax, ay)
  function setZoomAt(z, wx, wy, ax, ay) {
    var b = $('chBoard');
    zoom = Math.max(Z_MIN, Math.min(Z_MAX, Math.round(z * 100) / 100));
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
    if (!el && !lk) return;
    e.preventDefault();
    drag = null; pan = null;
    openMenu(e.clientX, e.clientY, el ? { k: 'n', id: +el.dataset.s } : { k: 'l', id: lk.dataset.l });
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
  function say(msg) {
    var el = $('chMsg');
    if (!el) return;
    el.textContent = msg;
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { el.textContent = ''; }, 6000);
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
  function suggest() {
    var inp = $('chAdd'), dl = $('chAddList');
    dl.innerHTML = findSys(inp.value).map(function (id) { return '<option value="' + esc(sysName(id)) + '"></option>'; }).join('');
  }
  function exportJson() {
    var data = JSON.stringify({ kind: 'catseye-chain', v: 1, at: new Date().toISOString(), n: ch.n, l: ch.l, g: ch.g }, null, 1);
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = 'catseye-chain-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function importJson(file) {
    var t = api.t;
    file.text().then(function (s) {
      var v = JSON.parse(s), got = v && v.kind === 'catseye-chain' ? clean(v) : null;
      if (!got || !got.n.length) throw new Error('kind');
      if (ch.n.length && !root.confirm(t('ch.importAsk', got.n.length))) return;
      ch = got; sel = null; connectFrom = 0;
      store(); render();
      say(t('ch.imported', ch.n.length, ch.l.length));
    }).catch(function () { say(t('ch.importBad')); });
  }

  // ---------- build ----------
  function build() {
    var el = $('chain');
    el.innerHTML = '<div class="ch-bar" id="chBar"><p class="ch-alpha"><b id="chAlphaB"></b><span id="chAlphaT"></span></p>' +
      '<div class="ch-add"><input id="chAdd" list="chAddList" autocomplete="off" spellcheck="false"><datalist id="chAddList"></datalist>' +
      '<button type="button" id="chAddBtn"></button><button type="button" id="chLinkTo"></button></div>' +
      '<div class="ch-tools"><div class="actions"><button type="button" id="chLayout"></button>' +
      '<button type="button" id="chAuto" aria-pressed="true"></button><span class="ch-auto-st" id="chAutoSt"></span></div>' +
      '<div class="actions"><button type="button" id="chShare" aria-pressed="false"></button><span class="ch-auto-st" id="chShareSt"></span></div>' +
      '<div class="actions ch-zoom"><button type="button" id="chZoomOut">−</button><span id="chZoomV">100%</span><button type="button" id="chZoomIn">+</button><button type="button" id="chFit"></button></div>' +
      '<div class="actions ch-file"><button type="button" id="chExport"></button><button type="button" id="chImportBtn"></button>' +
      '<input type="file" id="chImport" accept="application/json,.json" hidden><button type="button" id="chClear"></button></div></div>' +
      '<span class="ch-msg" id="chMsg" role="status"></span></div>' +
      '<div class="ch-board" id="chBoard"><div class="ch-sizer" id="chSizer"></div><div class="ch-world" id="chWorld"><svg class="ch-links" id="chLinks" aria-hidden="true"></svg><div id="chNodes"></div></div>' +
      '<p class="ch-empty note" id="chEmpty"></p><div class="ch-menu" id="chMenu" role="menu" hidden></div><div class="ch-tip" id="chTip" role="tooltip" hidden></div></div>' +
      '<aside class="ch-side" id="chSide" aria-live="polite"></aside>';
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
    $('chZoomIn').addEventListener('click', function () { zoomBy(1.2); });
    $('chZoomOut').addEventListener('click', function () { zoomBy(1 / 1.2); });
    $('chFit').addEventListener('click', fit);
    $('chShare').addEventListener('click', toggleShare);
    b.addEventListener('keydown', function (e) {
      var nd = e.target.closest && e.target.closest('.ch-node');
      if (nd && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select({ k: 'n', id: +nd.dataset.s }); }
      if (e.key === 'Escape') { closeMenu(); if (connectFrom) { connectFrom = 0; render(); } }
    });
    $('chMenu').addEventListener('click', function (e) {
      var x = e.target.closest('[data-act]');
      if (!x) return;
      var what = menuFor;
      closeMenu();
      act(x.dataset.act, what);
    });
    document.addEventListener('pointerdown', function (e) { if (!e.target.closest || !e.target.closest('#chMenu')) closeMenu(); }, true);
    document.addEventListener('keydown', function (e) {
      if (!shown || !sel || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
      var tg = e.target && e.target.tagName;
      if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
      e.preventDefault();
      act(sel.k === 'n' ? 'delnode' : 'dellink');
    });
    $('chAdd').addEventListener('input', suggest);
    $('chAdd').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addTyped(e.shiftKey || !!(sel && sel.k === 'n')); } });
    $('chAddBtn').addEventListener('click', function () { addTyped(false); });
    $('chLinkTo').addEventListener('click', function () { addTyped(true); });
    $('chLayout').addEventListener('click', function () {
      var pos = layout(ch.n, ch.l, home(), portrait());
      ch.n.forEach(function (n) { if (pos[n.s] && !n.lk) { n.x = pos[n.s].x; n.y = pos[n.s].y; } });
      store(); render();
    });
    $('chAuto').addEventListener('click', function () { autoOn = !autoOn; api.save('chainAuto', autoOn); poll(); renderBar(); });
    $('chExport').addEventListener('click', exportJson);
    $('chImportBtn').addEventListener('click', function () { $('chImport').click(); });
    $('chImport').addEventListener('change', function () { var f = this.files && this.files[0]; if (f) importJson(f); this.value = ''; });
    $('chClear').addEventListener('click', function () {
      if (!ch.n.length || !root.confirm(api.t('ch.clearAsk'))) return;
      var kept = ch.n.filter(function (n) { return n.lk; }), keep = {};
      kept.forEach(function (n) { keep[n.s] = 1; });
      ch = { n: kept, l: ch.l.filter(function (l) { return keep[l.a] && keep[l.b]; }), g: ch.g, gt: ch.gt, d: ch.d };
      Object.keys(ch.g).forEach(function (s) { if (!keep[s]) delete ch.g[s]; });
      sel = null; connectFrom = 0;
      store(); render();
    });
    var side = $('chSide');
    side.addEventListener('click', function (e) {
      var x = e.target.closest('[data-act],[data-sel-l],[data-sel-n],[data-delsig],[data-ws],[data-m]');
      if (!x) return;
      if (x.dataset.selL) { select({ k: 'l', id: x.dataset.selL }); return; }
      if (x.dataset.selN) { select({ k: 'n', id: +x.dataset.selN }); scrollTo(+x.dataset.selN); return; }
      if (x.dataset.delsig && sel && sel.k === 'n') {
        ch.g[sel.id] = (ch.g[sel.id] || []).filter(function (s) { return s.i !== x.dataset.delsig; });
        store(); render(); return;
      }
      var l = sel && sel.k === 'l' ? link(sel.id) : null;
      if (x.dataset.ws && l) { setType(l, l.w, x.dataset.ws); store(); render(); return; }
      if (x.dataset.m && l) { l.m = +x.dataset.m; store(); render(); return; }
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
    return JSON.stringify(s).length > SHARE_MAX ? null : s;
  }
  function shareNow() {
    clearTimeout(share.timer);
    if (!share.on || !roomLive()) return;
    var s = snapshot();
    if (!s) { say(api.t('ch.shareBig')); return; }
    roomApi().roomSend(s);
  }
  function shareSoon() { if (share.on) { clearTimeout(share.timer); share.timer = setTimeout(shareNow, 1200); } }
  function takeIn(r, who) {
    if (!mergeChain(ch, r)) return;
    // systems new here go next to a system they link to
    var fresh = ch.n.filter(function (n) { return n.fresh; });
    fresh.forEach(function (n) { delete n.fresh; });
    fresh.forEach(function (n) { n.x = n.y = -9999; });
    fresh.forEach(function (n, k) {
      // a neighbour that was here before, or one placed just now
      var nb = linksOf(n.s).map(function (l) { return node(other(l, n.s)); }).filter(function (o) { return o && fresh.indexOf(o) < k; })[0];
      var p = spot(nb ? nb.s : 0, n.s);
      n.x = p.x; n.y = p.y;
    });
    store(true);
    if (built) render();
    say(api.t('ch.shareGot', who, r.n.length));
  }
  function onRoomChain(c, who, u) {
    var r = clean(c);
    if (!r) return;
    if (!share.on) { share.wait[u] = { r: r, who: who }; share.offer = who; renderBar(); return; }
    var fresh = !share.seen[u];
    share.seen[u] = 1;
    takeIn(r, who);
    if (fresh) shareSoon();
  }
  function toggleShare() {
    if (!roomLive()) { say(api.t('ch.shareNeed')); if (api.openRoom) api.openRoom(); return; }
    if (share.on) { stopShare(); renderBar(); return; }
    share.on = true; share.seen = {};
    Object.keys(share.wait).forEach(function (u) { share.seen[u] = 1; takeIn(share.wait[u].r, share.wait[u].who); });
    share.wait = {}; share.offer = '';
    shareNow();
    share.beat = setInterval(shareNow, SHARE_MS);
    renderBar();
  }
  function stopShare() { share.on = false; clearInterval(share.beat); clearTimeout(share.timer); share.wait = {}; share.offer = ''; }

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
    $('chExport').textContent = t('ch.export');
    $('chImportBtn').textContent = t('ch.import');
    $('chClear').textContent = t('ch.clear');
    $('chShare').textContent = t('ch.share');
    $('chShare').title = t('ch.shareTip');
    $('chZoomIn').title = $('chZoomIn').ariaLabel = t('ch.zoomIn');
    $('chZoomOut').title = $('chZoomOut').ariaLabel = t('ch.zoomOut');
    $('chFit').textContent = t('ch.fitAll');
    $('chAlphaB').textContent = t('ch.alpha');
    $('chAlphaT').textContent = t('ch.alphaT');
    $('chAlphaT').title = t('ch.alphaT');
    $('chEmpty').textContent = t('ch.empty');
    render();
  }

  // opt: {t, lang, nameLang, load, save, loadScript, nav, sizeName(z), sso() -> WCSSO|null,
  //   sysInfo(id) -> {name, cls: 'H'|'L'|'N', poch, region}|null for k-space, search(q, n) -> [systemId],
  //   gate(a, b) -> stargate between two k-space systems, jumps(a, b) -> gate jumps or null, hullGroup(typeId) -> group id or 0, goSys(id)}
  function init(opt) {
    api = opt;
    autoOn = api.load('chainAuto', true) !== false;
    var z = +api.load('chainZoom', 0);
    zoom = z >= Z_MIN && z <= Z_MAX ? z : narrow() ? 0.8 : 1;
    ch = load();
    last = sigsOf(ch);
    if (root.WCDraw && root.WCDraw.onRoomMsg) {
      root.WCDraw.onRoomMsg(onRoomChain);
      root.WCDraw.onRoom(function () { if (!inRoom()) stopShare(); renderBar(); });
    }
    loadWh().then(function () { if (expire()) store(); if (built) render(); }, function () {});
    poll();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
    if (root.WCSSO) root.WCSSO.on(function () { poll(); });
  }
  function show() {
    shown = true;
    if (!built) build();
    loadWh().then(function () { if (expire()) store(); render(); }, function () { render(); });
    render();
  }
  function hide() { shown = false; closeMenu(); }

  root.WCChain = {
    init: init, show: show, hide: hide, setLang: setLang,
    nodes: function () { return ch.n.slice(); },
    links: function () { return ch.l.slice(); },
    on: function (f) { subs.push(f); },
    // for the map: k-space pairs joined through the chain, k-space systems with a link, a name given in the chain
    tunnels: function (minSize) { return tunnelsOf(ch, minSize || 0); },
    exits: function () { return ch.n.filter(function (n) { return !isJ(n.s) && linksOf(n.s).length; }).map(function (n) { return n.s; }); },
    nick: function (id) { var n = node(+id); return n && n.k ? n.k : ''; },
    label: function (id) { return label(+id); },
    // pure helpers for the tests
    parseSigs: parseSigs, mergeSigs: mergeSigs, layout: layout, sizeOf: sizeOf, isWormholeMove: isWormholeMove, kindOf: kindOf,
    mergeChain: mergeChain, tunnelsOf: tunnelsOf, clean: clean
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCChain;
})(typeof window !== 'undefined' ? window : globalThis);
