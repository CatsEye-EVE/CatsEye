/* The tool pages of the Tools and Industry tabs: combined D-scan/local intel, fight
   analysis, the gank check (app/gank.js), the hauling calculator (app/haul-report.js), PI (app/pi.js), reprocessing and compressed
   ore (app/refine.js), the appraisal of the Market tab (app/appraisal.js), the wormhole reference (app/whref.js), and the
   privacy and licence pages (app/legal.js). One section draws them all;
   the menu at its left shows the part that belongs to the top tab (app/map.js syncTabs).
   The two windows keep their own code in app/map.js; init() moves their cards into the tab.
   D-scan: the lines copied from the game's directional scanner (type id, name, type, distance, tab separated);
   ships by hull group (data/ships.js), on grid within GRID_KM, groups to watch for, NPCs on their own (data/entities.js),
   and other objects by type.
   D-scan stays local. Only pilot names are submitted for ESI lookup, never chat bodies.
   #ds=<token> carries type, distance band and count; #lc=<token> carries names. #op=<token> is the summary of an analysis (app/opshare.js). window.WCUtil. */
(function (root) {
  'use strict';
  var GRID_KM = 10000;
  // hull groups worth a warning: capitals, warp disruption, cyno and covert ships
  var WATCH = { 30: 'cap', 485: 'cap', 547: 'cap', 659: 'cap', 1538: 'cap', 4594: 'cap', 5120: 'cap', 883: 'cap', 541: 'bubble', 894: 'bubble', 833: 'cyno', 898: 'cyno', 834: 'cov', 830: 'cov' };
  // ship class bracket of the game client for each hull group, and a size rank for sorting
  var BRK = {}, RANK = { rookie: 0, capsule: 0, shuttle: 0, industrial: 0.5, miningbarge: 0.6, industrialcommand: 0.7, miningfrigate: 1, frigate: 1, destroyer: 2, cruiser: 3,
    battlecruiser: 4, battleship: 5, freighter: 5.5, carrier: 6, dreadnought: 6, forceauxiliary: 6, supercarrier: 7, titan: 8 };
  [['frigate', [25, 324, 831, 830, 834, 893, 1527, 1022]], ['miningfrigate', [1283]], ['destroyer', [420, 541, 1534, 1305]], ['cruiser', [26, 358, 894, 833, 906, 832, 963, 1972, 5087]],
    ['battlecruiser', [419, 1201, 540]], ['battleship', [27, 898, 900]], ['capsule', [29]], ['shuttle', [31]], ['rookie', [237]], ['carrier', [547, 5120]], ['dreadnought', [485, 4594]],
    ['forceauxiliary', [1538]], ['supercarrier', [659]], ['titan', [30]], ['freighter', [513, 902]], ['industrial', [28, 1202, 380]], ['industrialcommand', [941, 883, 4902]],
    ['miningbarge', [463, 543]]].forEach(function (x) { x[1].forEach(function (g) { BRK[g] = x[0]; }); });
  // an NPC group says its class in its English name ("Asteroid Angel Cartel Cruiser"); "Drifter Entities" and the like have none
  var NPC_BRK = [[/battle ?cruiser/i, 'battlecruiser'], [/battleship/i, 'battleship'], [/destroyer/i, 'destroyer'], [/mining frigate/i, 'miningfrigate'], [/frigate/i, 'frigate'], [/cruiser/i, 'cruiser'],
    [/dreadnought/i, 'dreadnought'], [/super ?carrier/i, 'supercarrier'], [/carrier/i, 'carrier'], [/titan/i, 'titan'], [/force auxiliary/i, 'forceauxiliary'], [/freighter/i, 'freighter'],
    [/industrial command/i, 'industrialcommand'], [/hauler|industrial|transport/i, 'industrial'], [/barge|exhumer/i, 'miningbarge'], [/shuttle/i, 'shuttle'], [/capsule/i, 'capsule']];
  function brk(g) {
    if (BRK[g] || !npcs || !npcs.g[g]) return BRK[g] || '';
    var hit = NPC_BRK.filter(function (x) { return x[0].test(npcs.g[g][2]); })[0];
    return hit ? hit[1] : '';
  }
  function rank(g) { return RANK[brk(g)] || 0; }
  function view() { return (shared && shared.view) || (api.load('dsView', 'dist') === 'hull' ? 'hull' : 'dist'); }   // a link opens as it was sent
  // distance bands, nearest first; ships without a distance last
  var AU_KM = 149597871, NEAR_KM = 500, BANDS = ['near', 'grid', 'au1', 'au5', 'far', 'unk'];
  function bandOf(km) { return km == null ? 'unk' : km <= NEAR_KM ? 'near' : km <= GRID_KM ? 'grid' : km <= AU_KM ? 'au1' : km <= 5 * AU_KM ? 'au5' : 'far'; }
  var PAGES = ['act', 'field', 'abyss', 'dscan', 'opi', 'pvp', 'gank', 'haul', 'wh', 'pi', 're', 'ore', 'lp', 'sale', 'priv', 'lic'];
  // The left menu by top tab (owner, 2026-12-25): [heading, entries]. '#' is still to come, '=' a price list of the market
  // (app/mktview.js QUICK), '^' a page beside the app (the guide, About) or another program of ours (Cat's Eye Preview).
  var RAIL = {
    ind: [['ind.make', ['#prod', '#react', 'pi']], ['ind.mat', ['re', 'ore']], ['ind.price', ['=min', '=ice', '=moon', '=fuel', '=gas', '=pi']]],
    util: [['util.home.who', ['opi', 'dscan', 'pvp', 'act']], ['util.home.calc', ['lp', 'sale', 'gank', 'haul']], ['util.home.know', ['abyss', 'wh']], ['util.home.prog', ['^preview']], ['util.home.info', ['^guide', 'field', 'priv', 'lic', '^about']]]
  };
  // The colour of a group by its heading (.g-* in map.css): make things, trade and prices, travel, intel and fights, data to look up; help and the legal pages stay grey.
  var KIND = { 'ind.make': 'make', 'ind.mat': 'make', 'ind.price': 'trade', 'util.home.who': 'who', 'util.home.calc': 'trade', 'util.home.know': 'know', 'util.home.prog': 'prog', 'util.home.info': 'info' };
  function kindOf(p) {
    var k = '';
    Object.keys(RAIL).forEach(function (tab) { RAIL[tab].forEach(function (g) { if (p && g[1].indexOf(p) >= 0) k = KIND[g[0]]; }); });
    return k;
  }
  // the top tab a page belongs to; the first page is that of Tools
  function tabOf(p) {
    p = p == null ? page : p;
    return p && RAIL.ind.some(function (g) { return g[1].indexOf(p) >= 0; }) ? 'ind' : 'util';
  }
  var api = null, built = false, page = '', ships = null, shipsReq = null, lastText = '', timer = 0, shared = null;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }

  // "1,234 km", "1.234 km", "850 m", "4.2 AU", "4,2 AU", "-" -> km, or null when unknown
  function distKm(s) {
    var m = /^([\d.,']+)(.*)$/.exec(String(s || '').replace(/[\s\u00a0\u202f]/g, ''));
    if (!m) return null;
    var raw = m[1], unit = m[2].toLowerCase(), digits = raw.replace(/[^\d]/g, '');
    if (unit === 'km' || unit === 'км') return +digits;
    if (unit === 'm' || unit === 'м') return digits / 1000;
    if (!/^(au|ae|ua|а\.?е\.?|天文単位)$/.test(unit)) return null;
    // astronomical units: a separator with one or two digits after it is the decimal mark
    var last = Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(','));
    var v = last >= 0 && raw.length - last <= 3 ? +(raw.slice(0, last).replace(/[^\d]/g, '') + '.' + raw.slice(last + 1)) : +digits;
    return isFinite(v) ? v * 149597871 : null;
  }

  // A client in another language than English can mark translated names with a star ("로키*"). It is no part of the name;
  // a name somebody gave to a ship keeps its own.
  function unstar(s) { return s.replace(/\*$/, ''); }
  function scanRow(type, name, typeName, km) { var ty = unstar(typeName); return { type: type, name: name === typeName ? ty : name, typeName: ty, km: km }; }
  // text -> [{type, name, typeName, km}]; d-scan lines start with the type id, other lines
  // ("Nighthawk 133km", overview copies) are kept when a column is a ship name byName knows
  var NUM = "[\\d][\\d.,'\\s\\u00a0\\u202f]*", UNIT = '(?:km|m|au|ae|ua|км|м|а\\.\\s?е\\.?|天文単位)';
  var D_ONLY = new RegExp('^' + NUM + UNIT + '$', 'i'), D_TAIL = new RegExp('^(.*?)\\s*(' + NUM + UNIT + ')$', 'i'), D_HEAD = new RegExp('^(' + NUM + UNIT + ')\\s*(.+)$', 'i');
  function loose(line, byName) {
    var cols = line.split(/\t|\s{2,}/).map(function (x) { return x.trim(); }).filter(Boolean), km = null, names = [];
    cols.forEach(function (c) {
      if (D_ONLY.test(c)) { km = distKm(c); return; }
      var m = D_TAIL.exec(c) || null, h = !m || !m[1] ? D_HEAD.exec(c) : null;
      if (m && m[1]) { names.push(m[1]); if (km == null) km = distKm(m[2]); } else if (h) { names.push(h[2]); if (km == null) km = distKm(h[1]); } else names.push(c);
    });
    // a lone name with no distance is more likely a pilot's name in chat than a ship
    if (cols.length < 2 && km == null) return null;
    // the type column comes after the name column, and a pilot or a ship may be named after a hull
    for (var i = names.length - 1; i >= 0; i--) {
      var type = byName(names[i]);
      if (type) return scanRow(type, names[i], names[i], km);
    }
    return null;
  }
  // a scan passed on through chat has its tabs turned into spaces: runs of two or more split columns,
  // and a line of single spaces still gives the type id in front and the distance or "-" at the end;
  // chat prefixes ("[ 12:34:56 ] Pilot > ", "[3:12 PM] Pilot: ") are dropped and other talk is skipped
  var DIST = new RegExp('^(-|' + NUM + UNIT + ')$', 'i');
  var ID_LINE = new RegExp('^\\s*(\\d+)\\s+(?!' + UNIT + '(?:\\s|$))(.+?)\\s+(-|' + NUM + UNIT + ')\\s*$', 'i');
  var CHAT = /^\s*\[[^\]\n]{1,40}\]\s*(?:[^\t>:]{1,40}?\s*[>:]\s*)?/;
  function parse(text, byName, strict) {
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      line = line.replace(CHAT, '');
      if (!line.trim()) return;
      var c = line.split('\t');
      if (c.length >= 3 && /^\d+$/.test(c[0].trim())) {
        // In auto mode, a generic numeric table is not a native D-scan.
        // Manual parse keeps the older partial/tabbed input behavior.
        if (!strict || (c.length === 4 && c[2].trim() && DIST.test(c[3].trim()))) {
          out.push(scanRow(+c[0], c[1].trim(), c[2].trim(), distKm(c[3])));
        } else out.skipped = (out.skipped || 0) + 1;
        return;
      }
      c = line.trim().split(/\s{2,}/);
      if (c.length >= 4 && /^\d+$/.test(c[0]) && DIST.test(c[c.length - 1])) {
        out.push(scanRow(+c[0], c.slice(1, -2).join(' '), c[c.length - 2], distKm(c[c.length - 1])));
        return;
      }
      var x = byName ? loose(line, byName) : null, m = !x && ID_LINE.exec(line);
      if (m) x = scanRow(+m[1], m[2], m[2], distKm(m[3]));
      if (x) out.push(x);
      else out.skipped = (out.skipped || 0) + 1;
    });
    return out;
  }

  // Local names are plain text, not a typed clipboard format. Don't guess from
  // one unmarked line, a partial paste, prose, hull names or mixed rows.
  var SPEAKER = /^\[\s*(?:\d{4}[.\/-]\d\d[.\/-]\d\d\s+)?\d{1,2}:\d\d(?::\d\d)?\s*(?:[ap]m)?\s*\]\s*([^>:\t]{1,38}?)\s*([>:])/i;
  function legacyName(n) { return /^[A-Za-z0-9][A-Za-z0-9 .'-]{1,35}[A-Za-z0-9.'-]$/.test(n); }
  function pilotName(n) {
    return legacyName(n) && /[a-z]/i.test(n) && n.split(' ').length <= 3 && !/^EVE System$/i.test(n) && !D_ONLY.test(n);
  }
  function detectIntel(text, lookup, model) {
    var names = [], seen = new Set(), scans = 0, chat = 0, eveChat = 0, plain = 0, unknown = 0, hull = false, distinctive = false;
    if (String(text || '').length > 500000) return { kind: 'unsure', suggest: '', names: [] };
    String(text || '').split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      if (line.length > 1024) { unknown++; return; }
      // Includes scans forwarded via chat; never treat the sender as the scan.
      if (parse(line, lookup, true).length) { scans++; return; }
      var m = SPEAKER.exec(line), n = m ? m[1].trim() : line;
      if (m && /^EVE System$/i.test(n)) return;
      if (!pilotName(n) || (!m && (D_HEAD.test(n) || D_TAIL.test(n)))) { unknown++; return; }
      if (m) {
        chat++;
        if (m[2] === '>') eveChat++;
      } else {
        plain++;
        // Without a client marker, normal names/headings can't be told
        // apart. Look for an attached digit or CamelCase in at least one
        // pilot handle. Spaces and title case alone aren't enough.
        if (/(?:[A-Za-z]-?\d|\d[A-Za-z]|[a-z][A-Z])/.test(n)) distinctive = true;
        if (lookup && lookup(n)) hull = true;
      }
      if (!seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); names.push(n); }
    });
    var kind = 'unsure', suggest = '';
    if (scans && !plain && !chat && !unknown) kind = 'ds';
    if (!scans && !unknown && names.length && names.length <= 2000) {
      if (chat && !plain) {
        if (chat === eveChat) kind = 'lc';
        else suggest = 'lc';
      }
      if (!chat && plain && !hull) {
        // Local inference only. The model can veto a lookup, not turn an
        // invalid row, bare single pilot or arbitrary prose into an ESI post.
        model = model || root.WCIntelModel;
        var result = model && model.predict(text);
        if (result && result.kind === 'lc' && result.confidence >= 0.85) {
          if (names.length > 1 && distinctive) kind = 'lc';
          else suggest = 'lc';
        } else if (names.length === 1) suggest = 'lc';
      }
    }
    // mixed: d-scan rows and names in one paste; nothing is looked up before the user says so
    return { kind: kind, suggest: suggest, names: names.slice(0, 2000), mixed: !!(scans && names.length && !unknown) };
  }

  // ---------- share links ----------
  // token: 'z' + base64url of the deflated JSON where the browser can compress, else 'j' + base64url of the JSON
  var TOKEN_MAX = 60000, JSON_MAX = 2000000, ROWS_MAX = 5000;
  function b64u(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(s) {
    var b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), out = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  }
  function pipe(bytes, stream) {
    return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  // unpacks a link's text and stops at max bytes: 45 KB can be made to unpack to 46 MB
  function inflate(bytes, max) {
    var r = new Blob([bytes]).stream().pipeThrough(new root.DecompressionStream('deflate-raw')).getReader(), parts = [], n = 0;
    return (function more() {
      return r.read().then(function (x) {
        if (x.done) {
          var out = new Uint8Array(n), at = 0;
          parts.forEach(function (p) { out.set(p, at); at += p.length; });
          return out;
        }
        n += x.value.length;
        if (n > max) { r.cancel().catch(function () { /* closed */ }); throw new Error('size'); }
        parts.push(x.value);
        return more();
      });
    })();
  }
  function pack(obj) {
    var raw = new TextEncoder().encode(JSON.stringify(obj));
    if (!root.CompressionStream || !root.Response) return Promise.resolve('j' + b64u(raw));
    return pipe(raw, new root.CompressionStream('deflate-raw')).then(function (z) { return 'z' + b64u(z); }, function () { return 'j' + b64u(raw); });
  }
  function unpack(tok) {
    tok = String(tok || '');
    return new Promise(function (ok) {
      if (tok.length > TOKEN_MAX || !/^[zjb][A-Za-z0-9_-]+$/.test(tok)) throw new Error('token');
      var bytes = unb64u(tok.slice(1));
      if (tok[0] === 'b') { ok(unpackScan(bytes)); return; }
      if (tok[0] === 'j') { ok(bytes); return; }
      if (!root.DecompressionStream || !root.Response) throw new Error('zip');
      ok(inflate(bytes, JSON_MAX));
    }).then(function (b) {
      if (!(b instanceof Uint8Array)) return b;   // a 'b' link, already read
      if (b.length > JSON_MAX) throw new Error('size');
      return JSON.parse(new TextDecoder().decode(b));
    });
  }
  // a Cat's Eye link anywhere in pasted text -> {kind: 'ds'|'lc'|'ap'|'op', token}
  function findLink(text) {
    var s = String(text || ''), m = /#(ds|lc|ap|op)=([zjb][A-Za-z0-9_-]{4,})/.exec(s);
    if (m) return { kind: m[1], token: m[2] };
    m = /\/d\/#([zjb][A-Za-z0-9_-]{4,})/.exec(s);   // the D-scan page: catseye-eve.github.io/d/#<token>
    if (m) return { kind: 'ds', token: m[1] };
    m = /(?:\/d\/#|#op=)([ac-ikm-yA-HJ-NP-Z2-9]{6})(?![\w-])/.exec(s);   // a share code on /d/ or its fallback in the full app
    if (m) return { kind: 'op', token: m[1] };
    m = /\/appraisal\.html#([zj][A-Za-z0-9_-]{4,})/.exec(s);   // the appraisal page
    return m ? { kind: 'ap', token: m[1] } : null;
  }

  // Short d-scan links (4.6.2; a player found them too long): 'b' + base64url of bytes, type ids instead of names.
  //   1, minutes since 2025-01-01 UTC,
  //   ships:   n, then [type id step from the one before, count * 8 + band] sorted by type and band,
  //   objects: n, then [type id step, count, on grid] sorted by type (names come from ESI when the link opens),
  //   named:   n, then [UTF-8 length, name, count, on grid] for objects without a type id (from an older link).
  // Numbers are unsigned base-128 varints. The 'z' / 'j' JSON links from before still open.
  var BIN_V = 1, BIN_EPOCH = 1735689600, BIN_MAX = 5000;
  function putNum(out, n) {
    n = Math.max(0, Math.floor(+n || 0));
    while (n >= 128) { out.push(n % 128 + 128); n = Math.floor(n / 128); }
    out.push(n);
  }
  function packScan(p) {
    var out = [BIN_V], last = 0;
    putNum(out, Math.round(((+p.t || 0) - BIN_EPOCH) / 60));
    var s = (p.s || []).slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    putNum(out, s.length);
    s.forEach(function (x) { putNum(out, x[0] - last); last = x[0]; putNum(out, x[2] * 8 + x[1]); });
    var ids = (p.o || []).filter(function (x) { return typeof x[0] === 'number'; }).sort(function (a, b) { return a[0] - b[0]; });
    var named = (p.o || []).filter(function (x) { return typeof x[0] !== 'number'; });
    putNum(out, ids.length); last = 0;
    ids.forEach(function (x) { putNum(out, x[0] - last); last = x[0]; putNum(out, x[1]); putNum(out, x[2]); });
    putNum(out, named.length);
    named.forEach(function (x) {
      var u = new TextEncoder().encode(String(x[0]).slice(0, 60));
      putNum(out, u.length); for (var i = 0; i < u.length; i++) out.push(u[i]);
      putNum(out, x[1]); putNum(out, x[2]);
    });
    return 'b' + b64u(new Uint8Array(out));
  }
  // -> the same shape as a JSON link, with objects as [type id, count, on grid] or [name, count, on grid]; throws on junk
  function unpackScan(bytes) {
    var k = 0;
    var num = function () {
      var n = 0, f = 1;
      for (var i = 0; i < 5; i++) {
        if (k >= bytes.length) throw new Error('short');
        var c = bytes[k++];
        n += (c % 128) * f; f *= 128;
        if (c < 128) return n;
      }
      throw new Error('number');
    };
    var list = function () { var n = num(); if (n > BIN_MAX) throw new Error('size'); return n; };
    if (bytes[k++] !== BIN_V) throw new Error('version');
    var p = { k: 'ds', v: 2, t: BIN_EPOCH + num() * 60, s: [], o: [] }, i, n, last = 0;
    for (i = 0, n = list(); i < n; i++) { last += num(); var cb = num(); p.s.push([last, cb % 8, Math.floor(cb / 8)]); }
    for (i = 0, n = list(), last = 0; i < n; i++) { last += num(); p.o.push([last, num(), num()]); }
    for (i = 0, n = list(); i < n; i++) {
      var len = num();
      if (len > 240 || k + len > bytes.length) throw new Error('name');
      var name = new TextDecoder().decode(bytes.subarray(k, k + len)); k += len;
      p.o.push([name, num(), num()]);
    }
    return p;
  }
  // d-scan rows -> what a link carries: ships and NPCs as [type id, distance band, count], other objects as [name, count, on grid].
  // A page from before NPCs had their own section lists those of such a link among the other objects
  var BAND_KM = { near: 100, grid: 5000, au1: 1000000, au5: 2 * AU_KM, far: 10 * AU_KM, unk: null };
  function scanPayload(rows, shipOf, npcOf) {
    var s = {}, o = {};
    rows.forEach(function (x) {
      if (shipOf(x.type) || (npcOf && npcOf(x.type))) { var k = x.type + ':' + BANDS.indexOf(bandOf(x.km)); s[k] = (s[k] || 0) + 1; return; }
      var key = x.type > 0 && x.type < 2147483648 ? x.type : String(x.typeName || x.name || '?').slice(0, 60);
      var b = o['k' + key] || (o['k' + key] = [key, 0, 0]);
      b[1]++; if (x.km != null && x.km <= GRID_KM) b[2]++;
    });
    return { k: 'ds', v: 2, t: Math.round(Date.now() / 1000),
      s: Object.keys(s).map(function (k) { var p = k.split(':'); return [+p[0], +p[1], s[k]]; }),
      o: Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 60) };
  }
  // and back to rows that summarize() reads the same way
  function scanRows(p) {
    var rows = [];
    if (!p || p.k !== 'ds' || !Array.isArray(p.s)) return rows;
    p.s.forEach(function (x) {
      if (!Array.isArray(x) || !(+x[0] > 0) || !BANDS[x[1]]) return;
      for (var i = 0; i < Math.min(+x[2] || 0, ROWS_MAX) && rows.length < ROWS_MAX; i++) rows.push({ type: +x[0], name: '', typeName: '', km: BAND_KM[BANDS[x[1]]] });
    });
    (Array.isArray(p.o) ? p.o : []).forEach(function (x) {
      if (!Array.isArray(x)) return;
      var id = typeof x[0] === 'number' && x[0] > 0 && x[0] < 2147483648 ? Math.floor(x[0]) : 0;
      if (!id && typeof x[0] !== 'string') return;
      var label = id ? objLabel(id) : x[0].slice(0, 60);
      for (var i = 0; i < Math.min(+x[1] || 0, ROWS_MAX) && rows.length < ROWS_MAX; i++) rows.push({ type: id, name: id ? '' : x[0], typeName: label, km: i < (+x[2] || 0) ? 100 : null });
    });
    return rows;
  }
  /* A result as it stands on the screen (owner, 2026-12-25: "이대로 보여주고싶은데 ... 그대로 짧은링크로 공유할수있게"), behind six
     characters of the server (app/opshare.js save()) or, without its answer, in the address itself. k: what is shown, 'ds' or
     'lc'. When a scan and a local list are being matched, the other one goes along.
       t, u: seconds, when the shown one and the other were read; w: ships by 'dist' or 'hull'; n: the names of the local list;
       s, o: the scan as scanPayload() has it; m: [[type, number of a name in n, ...]], the ships named after somebody on local.
     No other ship name leaves the page. x: {kind, rows, names, t, u, view}, times in ms */
  function linkData(x, shipOf, npcOf) {
    var p = { k: x.kind, v: x.kind === 'ds' ? 2 : 1, t: Math.round(x.t / 1000) }, rows = x.rows || [], names = x.names || [], by = {}, s;
    if (names.length) p.n = names;
    if (rows.length) { s = scanPayload(rows, shipOf, npcOf); p.s = s.s; p.o = s.o; p.w = x.view === 'hull' ? 'hull' : 'dist'; }
    if (!names.length || !rows.length) return p;
    p.u = Math.round(x.u / 1000);
    s = names.map(function (n) { return n.toLowerCase(); });
    rows.forEach(function (r) {
      if (!r.name || r.name === r.typeName || !shipOf(r.type)) return;
      var y = r.name.toLowerCase();
      s.forEach(function (n, i) { if (n.length >= 3 && y.indexOf(n) >= 0) (by[r.type] = by[r.type] || {})[i] = 1; });
    });
    p.m = Object.keys(by).map(function (k) { return [+k].concat(Object.keys(by[k]).map(Number)); });
    return p;
  }
  // and back; throws when there is nothing to show. Links from before hold one of the two and no w
  function linkRead(p) {
    var when = function (v) { v = +v * 1000; return isFinite(v) && v > 0 && v <= 8640000000000000 ? v : Date.now(); };
    if (!p || (p.k !== 'ds' && p.k !== 'lc')) throw new Error('kind');
    var names = [], rows = scanRows({ k: 'ds', s: p.s, o: p.o });
    if (p.n != null) {
      if (!Array.isArray(p.n) || p.n.length > 2000 || !p.n.every(function (n) { return typeof n === 'string' && legacyName(n); })) throw new Error('names');
      names = Array.from(new Set(p.n));
    }
    if (!(p.k === 'ds' ? rows : names).length) throw new Error('empty');
    (Array.isArray(p.m) ? p.m : []).forEach(function (x) {
      var who = Array.isArray(x) ? x.slice(1).map(function (i) { return typeof i === 'number' && p.n && p.n[i]; }).filter(Boolean) : [];
      for (var i = 0; who.length && i < rows.length; i++) if (rows[i].type === x[0] && !rows[i].name) { rows[i].name = who.join('|'); break; }
    });
    return { kind: p.k, rows: rows, names: names, t: when(p.t), u: when(p.u || p.t), view: p.w === 'hull' || p.w === 'dist' ? p.w : '' };
  }
  // Names of the objects in a short link: ESI's /universe/names, which answers in English only (the localized
  // /universe/types route is gone at ESI_DATE). Kept for the session; until then "Object #id".
  var objNames = {};
  function objLabel(id) { return objNames[id] || (api ? api.t('ds.obj', id) : '#' + id); }
  function nameObjects(rows, job) {
    var ids = [];
    rows.forEach(function (x) { if (x.type > 0 && !x.name && !objNames[x.type] && ids.indexOf(x.type) < 0 && !shipOf(x.type)) ids.push(x.type); });
    if (!ids.length || !api.typeNames || !api.canLocal()) return;
    api.typeNames(ids.slice(0, 1000)).then(function (got) {
      Object.keys(got || {}).forEach(function (k) { if (typeof got[k] === 'string' && got[k]) objNames[k] = got[k].slice(0, 60); });
      if (job !== generation || !shared) return;
      shared.rows.forEach(function (x) { if (x.type > 0 && !x.name && objNames[x.type]) x.typeName = objNames[x.type]; });
      renderScan();
    }, function () { /* offline or ESI down: the objects keep their numbers */ });
  }

  // NPCs of a link, in the reader's language: one ESI call for each kind, and English until it answers (or for good, past NPC_ASK kinds)
  var NPC_ASK = 40, npcNames = {};
  function nameNpcs(rows, job) {
    var l = api.nameLang ? api.nameLang() : api.lang(), got = npcNames[l] || (npcNames[l] = {}), ids = [];
    if (l === 'en' || !api.fit || !api.canLocal()) return;
    rows.forEach(function (x) { if (!x.name && !(x.type in got) && ids.indexOf(x.type) < 0 && npcOf(x.type)) ids.push(x.type); });
    ids = ids.slice(0, NPC_ASK);
    if (!ids.length) return;
    var ask = api.fit().typeName;
    Promise.all(ids.map(function (id) {
      got[id] = '';   // asked for once
      return ask(id, l).then(function (n) { if (typeof n === 'string') got[id] = n.slice(0, 60); }, function () { delete got[id]; });
    })).then(function () { if (job === generation && ids.some(function (id) { return got[id]; })) renderScan(); });
  }

  // rows + ship table {type id: [group id, names...]} -> summary. NPCs are counted apart, in .npc: a fleet is not to be
  // taken for more than it is, and no warning goes up for them
  function summarize(rows, shipOf, npcOf) {
    var r = { total: rows.length, ships: 0, grid: 0, groups: {}, other: Object.create(null), watch: {}, bands: {}, npc: { ships: 0, grid: 0, groups: {}, bands: {} } };   // other: by a name out of the paste or the link
    rows.forEach(function (x) {
      var s = shipOf(x.type), near = x.km != null && x.km <= GRID_KM, to = r;
      if (!s && npcOf && (s = npcOf(x.type))) to = r.npc;
      if (!s) {
        var nm = x.typeName || (x.type > 0 ? objLabel(x.type) : ''), o = r.other[nm] || (r.other[nm] = { name: nm, n: 0, grid: 0 });
        o.n++; if (near) o.grid++;
        return;
      }
      to.ships++; if (near) to.grid++;
      var g = to.groups[s.g] || (to.groups[s.g] = { g: s.g, n: 0, grid: 0, types: {} });
      g.n++; if (near) g.grid++;
      var ty = g.types[x.type] || (g.types[x.type] = { type: x.type, name: x.typeName, n: 0, grid: 0 });
      ty.n++; if (near) ty.grid++;
      if (to === r && WATCH[s.g]) r.watch[WATCH[s.g]] = (r.watch[WATCH[s.g]] || 0) + 1;
      var bk = bandOf(x.km), b = to.bands[bk] || (to.bands[bk] = { key: bk, n: 0, groups: {} });
      b.n++;
      var bg = b.groups[s.g] || (b.groups[s.g] = { g: s.g, n: 0, types: {} });
      bg.n++;
      var bt = bg.types[x.type] || (bg.types[x.type] = { type: x.type, name: x.typeName, n: 0 });
      bt.n++;
    });
    var byN = function (a, b) { return b.n - a.n || (a.name || '').localeCompare(b.name || ''); };
    r.other = Object.keys(r.other).map(function (k) { return r.other[k]; }).sort(byN);
    r.others = r.total - r.ships - r.npc.ships;
    [r, r.npc].forEach(function (x) {
      x.groups = Object.keys(x.groups).map(function (k) {
        var g = x.groups[k]; g.types = Object.keys(g.types).map(function (t) { return g.types[t]; }).sort(byN); return g;
      }).sort(function (a, b) { return b.n - a.n; });
      x.bands = BANDS.filter(function (k) { return x.bands[k]; }).map(function (k) {
        var b = x.bands[k];
        b.groups = Object.keys(b.groups).map(function (g) {
          var y = b.groups[g]; y.types = Object.keys(y.types).map(function (ty) { return y.types[ty]; }).sort(byN); return y;
        }).sort(function (a, c) { return c.n - a.n || rank(c.g) - rank(a.g); });
        return b;
      });
    });
    return r;
  }
  function sumText(r, t) { return r.npc.ships ? t('ds.sumNpc', r.ships, r.grid, r.npc.ships, r.others) : t('ds.sum', r.ships, r.grid, r.others); }

  function loadShips() {
    if (ships) return Promise.resolve(ships);
    if (!shipsReq) {
      shipsReq = (root.WC_SHIPS ? Promise.resolve() : api.loadScript('data/ships.js')).then(function () {
        var D = root.WC_SHIPS, t = {};
        var n = Object.create(null);
        if (D) D.t.forEach(function (r) { t[r[0]] = r; for (var i = 2; i < r.length; i++) if (r[i]) n[String(r[i]).toLowerCase()] = r[0]; });
        ships = { D: D, t: t, n: n };
        return ships;
      }, function (e) { shipsReq = null; throw e; });
    }
    return shipsReq;
  }
  var LI = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };
  function shipOf(type) {
    var r = ships && ships.t[type];
    return r ? { g: ships.D.g[r[1]][0], gi: r[1] } : null;
  }
  // The NPC table is read when a scan has something on it that is no ship. Without it NPCs stay among the other objects
  var npcs = null, npcsReq = null;
  function loadNpcs(rows) {
    if (npcs || rows.every(function (x) { return shipOf(x.type); })) return Promise.resolve();
    if (!npcsReq) {
      npcsReq = (root.WC_ENTITIES ? Promise.resolve() : api.loadScript('data/entities.js')).then(function () {
        var D = root.WC_ENTITIES, x = { g: {}, t: {} }, id = 0;
        if (!D || !D.t) return;
        D.g.forEach(function (g) { x.g[g[0]] = g; });
        for (var i = 0; i < D.t.length; i += 2) { id += D.t[i]; x.t[id] = D.g[D.t[i + 1]][0]; }
        npcs = x;
      }).catch(function () { npcsReq = null; });
    }
    return npcsReq;
  }
  function npcOf(type) { var g = npcs && npcs.t[type]; return g ? { g: g } : null; }
  function groupName(gid) {
    var D = ships && ships.D, row = (D && D.g.filter(function (g) { return g[0] === gid; })[0]) || (npcs && npcs.g[gid]);
    return row ? row[1 + LI[api.lang()]] || row[2] : String(gid);
  }
  function byName(name) { return ships && ships.n[unstar(String(name).trim()).toLowerCase()] || 0; }
  function typeName(type, pasted) {
    var r = ships && ships.t[type];
    if (r) return r[2 + LI[api.nameLang ? api.nameLang() : api.lang()]] || r[3];
    return shared && npcOf(type) ? (npcNames[api.nameLang ? api.nameLang() : api.lang()] || {})[type] || pasted || objLabel(type) : pasted;
  }

  function shipImg(type, size) {
    return +type > 0 ? metaWrap('<img class="ds-img" src="https://images.evetech.net/types/' + (+type) + '/icon?size=64" width="' + size + '" height="' + size + '" alt="" loading="lazy">', type, size) : '';
  }
  /* The game's corner mark on a ship icon (Tech II, faction and the rest), so a Drake Navy Issue doesn't read as a Drake.
     Which ships carry which mark comes from data/ships.js "m" (SDE metaGroupID); nothing loads until the ships are in. */
  // Explicit Tech I hulls, Officer and Abyssal items. tools/build_item_grades.py
  var SPECIAL = {"1":[582,583,584,585,586,587,589,590,592,593,594,597,598,599,602,603,605,607,608,609,620,621,622,623,624,625,626,627,628,629,630,631,632,633,634,635,638,639,640,641,642,643,644,645,648,649,650,652,653,655,656,670,671,672,1944,2006,2161,2863,2998,3764,3766,11567,16227,16229,16231,16233,16236,16238,16240,16242,17476,17478,17480,19720,19724,19726,19744,20183,20185,20187,20189,23913,24696,24698,24700,24702,29248,32872,32874,32876,32878,32880,37604,37605,47269,47270,49710,49712,54731,54732,64034,77114,81008,81040,89240],"5":[14375,14377,14379,14381,14383,14385,14387,14389,14391,14393,14395,14397,14399,14401,14403,14405,14407,14409,14411,14413,14415,14417,14419,14421,14423,14425,14427,14429,14431,14433,14435,14437,14439,14441,14443,14445,14447,14449,14451,14453,14455,14457,14459,14461,14463,14465,14467,14469,14471,14473,14475,14484,14486,14488,14490,14492,14494,14496,14498,14500,14502,14504,14506,14508,14510,14512,14514,14516,14518,14520,14522,14524,14525,14526,14527,14528,14530,14532,14534,14536,14538,14540,14542,14544,14546,14548,14550,14552,14554,14556,14560,14564,14568,14572,14576,14580,14584,14588,14592,14597,14599,14601,14603,14606,14610,14614,14618,14622,14626,14630,14634,14636,14638,14640,14642,14644,14646,14648,14650,14652,14654,14656,14658,14660,14662,14664,14666,14668,14670,14672,14674,14676,14678,14680,14681,14682,14683,14684,14686,14688,14690,14692,14694,14696,14698,14700,14701,14702,14703,14704,14705,14706,14707,14708,14710,14712,14714,14716,14718,14720,14722,14724,14726,14728,14730,14732,14734,14736,14738,14740,14742,14744,14746,14748,14749,14750,14751,14752,14753,14754,14755,14756,14757,14758,14759,14760,14761,14762,14763,14764,14765,14766,14767,14768,14770,14772,14774,14776,14778,14780,14782,14784,14786,14788,14790,14792,14794,14796,14798,14800,14802,14804,14806,14808,14810,14812,14814,14816,14818,14820,14822,14824,14826,14828,14830,14832,14834,14836,14838,14840,14842,14844,14846,14848,14849,14850,14851,14852,14853,14854,14855,14856,14858,14860,14862,14864,14866,14868,14870,14872,14874,14876,14878,14880,14882,14884,14886,14888,14890,14892,14894,14896,14898,14900,14902,14904,14906,14908,14910,14912,14914,14916,14918,14920,14922,14924,14926,14928,14930,14932,14934,14936,14938,14940,14942,14944,14946,14948,14950,14952,14954,14956,14958,14960,14962,14964,14966,14968,14970,14972,14974,14976,14978,14980,14982,14984,14986,14988,14990,14992,14994,14996,14998,15000,15002,15004,15006,15008,15010,15012,15014,15016,15018,15020,15022,15024,15026,15028,15030,15032,15034,15036,15038,15040,15042,15044,15046,15048,15050,15052,15054,15056,15058,15060,15062,15064,15066,15068,15070,15072,15074,15076,15078,15080,15082,15084,15086,15088,15090,15092,15094,15096,15098,15100,15102,15104,15106,15108,15110,15112,15114,15116,15118,15120,15122,15124,15126,15128,15130,15132,15134,15136,15138,15140,15142,15144,15146,15148,15150,15152,15154,15156,15158,15160,15161,15162,15163,15164,15166,15168,15170,15172,15174,15176,15178,15180,15182,15184,15186,15188,15190,15192,15194,15196,15198,15200,15202,15204,15206,15208,15210,15212,15214,15216,15218,15220,15222,15224,15226,15228,15230,15232,15234,15236,15238,15240,15242,15244,15246,15248,15250,15252,15254,15256,15258,15260,15262,15264,15266,15268,15270,15272,15274,15276,15278,15280,15282,15284,15286,15288,15290,15292,15294,15296,15298,15300,15302,15304,15306,15308,15310,15312,15314,15437,15447,16599,16601,16603,16605,20201,20203,20205,20207,21816,21817,21818,21819,32919,32921,32923,32925,32927,32929,32931,32933,32935,32937,32939,32941,32943,32945,32947,32949,32951,32953,32955,32957,33454,33455,33456,33457,33458,33461,33462,33463,33465,33834,33836,33838,33840,40691,40692,40693,40694,41192,41193,41194,41195,41203,41204,41205,41206,41207,41208,41210,41211,52236,52237,52238,52239,52240,52241,52242,52243,78741,79176,83660,83661,84740,84741,84742,84743,84959,84961,84962,84963,84964,84965,84966,84967,84968,84969,84970,84971,84972,84973,84985,84986,84987,84988,84989,84991,84992,84993,84994,84995,84996,84997,84998,84999,85000,85001,85002,85003,85004,85005,85007,85008,85009,85010,85011,85012,85013,85014,85015,85021,85023,85025,85026,85027,85028,85033,85034,85035,88262,88264,88265,88266,88267,92451,92453,92454,93905,93906,93910,93912,93914,93919,93920,93965,95556,97710,97711,97712,97716,97717,97718,98168,98725,98726,98751,98752,98831,99058],"15":[47408,47702,47732,47736,47740,47745,47749,47753,47757,47769,47773,47777,47781,47785,47789,47793,47800,47804,47808,47812,47817,47820,47824,47828,47832,47836,47838,47840,47842,47844,47846,48419,48423,48427,48431,48435,48439,49722,49726,49730,49734,49738,52227,52230,56303,56304,56305,56306,56307,56308,56309,56310,56311,56312,56313,60478,60479,60480,60481,60482,60483,78621,84434,84435,84436,84437,84438,84439,84440,84441,84442,84443,84444,84445,85438,85439,85440,85441,85442,85443,85445,85446,85447,85448,85449,85450,85451,85452,85453,85454,85455,85456,85457,85458,85459,85460,85461,85462,85463,85464,85465,85466,85467,85468,85469,85470,85471,85472,85473,85474,85475,85476,85477,85478,85479,85480,85481,85482,85483,85484,85485,85486,85487,85488,85489,85490,85491,85492,85493,85494,85495,85496,85497,85498,85499,85500,85501,85502,85504,85506,85507,85508,85509,85510,85511,85512,85513,85514,85515,85516,85517,85518,85519,85520,85521,85522,85523,85524,85525,85526,85527,85528,85529,85530,85531,85532,85533,85534,85535,85536,85537,85538,85539,85540,85541,85542,85543,85544,85545,85546,85547,85548,85549,85550,85551,85552,85553,85554,85555,85556,85557,85558,85559,85640,85641,85642,85643,85644,85645,85646,85647,85648,85649,85650,85651,85652,85653,85654,85655,85656,85657,85660,85661,85662,85663,85664,85665,85666,85667,85668,85669,85670,85671,85672,85673,85674,85675,85676,85677,85678,85679,85680,85681,85682,85685,85686,85687,85688,85690,85691,85692,85693,85696,85698,85942,90460,90467,90474,90483,90487,90493,90498,90502,90524,90529,90593,90614,90618,90621,90622,97242,97243,97244,97245,97641,97642,97643,97648,97653,97654,97655,97657,97665,97666,97667,97668,97672,97673,97674,97675]};
  var techOne = new Set(SPECIAL[1]);
  var extraMeta = {};
  [5, 15].forEach(function (id) { SPECIAL[id].forEach(function (type) { extraMeta[type] = +id; }); });
  function gradeName(type) { return isNavy(type) ? 'navy' : META[metaOf(type)] || (techOne.has(+type) ? 't1' : ''); }
  var META = { 2: 't2', 14: 't3', 4: 'fac', 3: 'story', 5: 'off', 6: 'dead', 15: 'abyssal' }, META_G = { 2: 'II', 14: 'III' };
  var navyIx = {}, metaD = null, metaIx = null, grpD = null, grpIx = null;
  function metaOf(type) {
    if (extraMeta[+type]) return extraMeta[+type];
    var D = root.WC_SHIPS;
    if (!D || !D.m) return 0;
    if (metaD !== D) {
      metaD = D; metaIx = {}; navyIx = {};
      Object.keys(D.m).forEach(function (k) { D.m[k].forEach(function (id) { metaIx[id] = +k; }); });
      // SDE metaGroup 4 also contains pirate and special-edition hulls.
      // Use the canonical English SDE name, independent of the UI language.
      (D.t || []).forEach(function (r) {
        if (metaIx[r[0]] === 4 && (/(?: Navy| Fleet) Issue$/.test(r[3]) ||
          /^(Caldari Navy Hookbill|Imperial Navy Slicer|Federation Navy Comet|Republic Fleet Firetail)$/.test(r[3]))) navyIx[r[0]] = true;
      });
    }
    return metaIx[+type] || 0;
  }
  function isNavy(type) { return metaOf(type) === 4 && !!navyIx[+type]; }
  function metaTag(type, size) {
    var m = gradeName(type);
    if (!m || m === 't1') return '';
    var g = size >= 24 ? META_G[metaOf(type)] || '' : '';
    var lang = api && api.t ? api.t : null, tip = lang ? lang('meta.' + m) : '';
    return '<i class="mt mt-' + m + '"' + (g ? ' data-g="' + g + '" style="font-size:' + Math.max(7, Math.round(size * 0.17)) + 'px"' : '') + (tip ? ' title="' + esc(tip) + '"' : '') + '></i>';
  }
  /* img html with a grade tooltip and the green corner of navy and faction hulls; unchanged when the ship has no mark */
  function metaWrap(imgHtml, type, size, cls) {
    var tag = metaTag(type, size || 32);
    return tag ? '<span class="mt-w' + (cls ? ' ' + cls : '') + '">' + imgHtml + tag + '</span>' : imgHtml;
  }
  /* the game's bracket class for a ship type ("frigate", "titan", ...), '' when unknown */
  function brkOf(type) {
    var D = root.WC_SHIPS;
    if (!D) return '';
    if (grpD !== D) { grpD = D; grpIx = {}; D.t.forEach(function (r) { grpIx[r[0]] = D.g[r[1]][0]; }); }
    return BRK[grpIx[+type]] || '';
  }
  function brkRank(b) { return RANK[b] || 0; }
  function hullIcon(g) { var b = brk(g); return b ? '<i class="ds-ic b-' + b + '" aria-hidden="true"></i>' : '<i class="ds-ic ds-none" aria-hidden="true"></i>'; }
  function bandsHtml(r, t, count) {   // count: the text for a number of ships, or of NPCs
    return '<div class="ds-bands">' + r.bands.map(function (b) {
      return '<section class="ds-band ds-b-' + b.key + '"><h3 class="ds-bh"><span>' + esc(t('ds.b.' + b.key, api.num(GRID_KM), api.num(NEAR_KM), api.num(14.3))) + '</span><b>' + esc(t(count || 'ds.ships', b.n)) + '</b></h3><ul class="ds-bl">' +
        b.groups.map(function (g) {
          var ty = g.types.slice(0, 8).map(function (x) {
            var nm = typeName(x.type, x.name);
            return '<span class="ds-chip" title="' + esc(nm + (x.n > 1 ? ' ×' + x.n : '')) + '">' + shipImg(x.type, 28) + '<span>' + esc(nm) + '</span>' + (x.n > 1 ? '<b>×' + x.n + '</b>' : '') + '</span>';
          }).join('') + (g.types.length > 8 ? '<span class="ds-more">+' + (g.types.length - 8) + '</span>' : '');
          return '<li' + (WATCH[g.g] ? ' class="ds-hot"' : '') + '>' + hullIcon(g.g) + '<span class="ds-gn">' + esc(groupName(g.g)) + '</span><b class="ds-gc">' + g.n + '</b>' +
            '<span class="ds-gt">' + ty + '</span></li>';
        }).join('') + '</ul></section>';
    }).join('') + '</div>';
  }
  function hullHtml(r, t) {
    return '<table class="ds-t"><thead><tr><th>' + esc(t('ds.hull')) + '</th><th class="num">' + esc(t('ds.all')) + '</th><th class="num">' + esc(t('ds.grid')) + '</th></tr></thead>' +
      r.groups.map(function (g) {
        return '<tbody class="ds-g' + (WATCH[g.g] ? ' ds-hot' : '') + '"><tr class="ds-gh"><th>' + hullIcon(g.g) + esc(groupName(g.g)) + '</th><td class="num">' + g.n + '</td><td class="num">' + (g.grid || '') + '</td></tr>' +
          g.types.map(function (x) { return '<tr class="ds-ty"><td>' + shipImg(x.type, 20) + esc(typeName(x.type, x.name)) + '</td><td class="num">' + x.n + '</td><td class="num">' + (x.grid || '') + '</td></tr>'; }).join('') + '</tbody>';
      }).join('') + '</table>';
  }
  function scanNow() { return shared ? shared.rows : lastText.trim() ? parse(lastText, byName) : []; }
  function renderScan() {
    var out = $('dsOut');
    if (!out || (active !== 'ds' && !(shared && shared.both))) return;
    var t = api.t, job = generation;
    if (active === 'ds') shareOn(false);
    if (!lastText.trim() && !shared) { out.innerHTML = ''; return; }
    loadShips().then(function () { return job === generation && loadNpcs(scanNow()); }).then(function () {
      if (job !== generation) return;
      var rows = scanNow(), from = shared ? '<p class="ds-from">' + esc(t('share.from', api.when(shared.t), api.ago(shared.t))) + '</p>' : '';
      if (!rows.length) { out.innerHTML = from + '<p class="note">' + esc(t('ds.none')) + '</p>'; return; }
      shareOn(true);
      var r = summarize(rows, shipOf, npcOf), h = from + '<p class="ds-sum">' + esc(sumText(r, t)) + '</p>';
      var w = ['cap', 'bubble', 'cyno', 'cov'].filter(function (k) { return r.watch[k]; });
      if (w.length) h += '<div class="ds-watch">' + w.map(function (k) { return '<span class="ds-w ds-' + k + '">' + esc(t('ds.w.' + k, r.watch[k])) + '</span>'; }).join('') + '</div>';
      if (r.groups.length || r.npc.ships) {
        var v = view(), list = v === 'dist' ? bandsHtml : hullHtml;
        h += '<div class="ds-view" role="group">' + [['dist', t('ds.byDist')], ['hull', t('ds.byHull')]].map(function (o) {
          return '<button type="button" class="mbtn' + (v === o[0] ? ' on' : '') + '" data-dsv="' + o[0] + '" aria-pressed="' + (v === o[0]) + '">' + esc(o[1]) + '</button>';
        }).join('') + '</div>' + (r.ships ? list(r, t) : '');
        if (r.npc.ships) h += '<section class="ds-npc"><h3 class="ds-nh">' + esc(t('ds.npc', r.npc.ships, r.npc.grid)) + '</h3>' + list(r.npc, t, 'ds.npcs') + '</section>';
      }
      if (r.other.length) {
        h += '<details class="ds-other"><summary>' + esc(t('ds.other', r.others)) + '</summary><ul>' +
          r.other.slice(0, 40).map(function (o) { return '<li><span>' + esc(o.name) + '</span><b>' + o.n + '</b></li>'; }).join('') + '</ul></details>';
      }
      out.innerHTML = h;
      if (shared && r.npc.ships) nameNpcs(rows, job);
    }, function () { if (job === generation) out.innerHTML = '<p class="note">' + esc(t('ds.fail')) + '</p>'; });
  }

  var generation = 0, active = '', localNames = [], localFrom = 0, statusKey = '', statusCount = 0, openedLink = '', readAt = 0, code = null;   // code: {c, view} of a link of six characters that is on the screen
  // the button above a result; there is nothing to share before there is one
  function shareOn(on) { $('dsCard').hidden = active !== 'ds'; $('dsShare').hidden = !on; $('dsLink').disabled = !on; }
  function status(key, count) {
    statusKey = key; statusCount = count;
    $('dsStatus').textContent = key ? api.t(key, count) : '';
  }
  function resetIntel() {
    generation++;
    clearTimeout(timer);
    if (active === 'lc' || (shared && shared.both)) api.clearLocal();
    lastText = active = openedLink = '';
    shared = code = null; localNames = []; localFrom = 0;
    $('dsLocal').hidden = true;
    $('dsOut').innerHTML = '';
    shareSay(''); shareOn(false);
    localReady(null);
    if ($('dsPair')) $('dsPair').hidden = true;
    status('');
  }
  // The last local list and the last d-scan are kept side by side (owner, 2026-12-22: with one other pilot on local and
  // a ship on the scan, that pilot is taken to be in it). Whoever is in which ship, and its fit: app/opfit.js.
  var PAIR_MS = 20 * 60000, HINT_MAX = 40, kept = { names: null, nt: 0, rows: null, rt: 0, link: false }, pairView = null, pairJob = 0;
  function keep(what, v, from) { kept.link = false; kept[what] = v && v.length && (!from || Date.now() - from < PAIR_MS) ? v : null; kept[what === 'names' ? 'nt' : 'rt'] = from || Date.now(); pairNow(); }
  // the ships of a scan by type, without pods and shuttles: {type, n, names: [the names players gave them]}
  function pairShips(rows, of) {
    var by = {}, out = [];
    rows.forEach(function (r) {
      var s = of(r.type);
      if (!s || s.g === 29 || s.g === 31) return;
      var x = by[r.type]; if (!x) out.push(x = by[r.type] = { type: r.type, n: 0, names: [] });
      x.n += r.n || 1; if (r.name && r.name !== r.typeName) x.names.push(r.name);
    });
    return out;
  }
  function pairNow() {
    var el = $('dsPair'), now = Date.now(), job = ++pairJob, t = api.t;
    if (!el || !api.fit || !api.canLocal()) return;
    if (!kept.link) {   // the two of a link belong together, however old it is
      if (kept.names && now - kept.nt > PAIR_MS) kept.names = null;
      if (kept.rows && now - kept.rt > PAIR_MS) kept.rows = null;
    }
    el.hidden = false;
    if (!kept.names || !kept.rows) {
      el.hidden = !(kept.rows || (kept.names && kept.names.length <= HINT_MAX));
      if (!el.hidden) el.innerHTML = '<p class="note">' + esc(t(kept.names ? 'fit.addScan' : 'fit.addLocal')) + '</p>';
      return;
    }
    loadShips().then(function () { return root.WCFit || api.loadScript('app/opfit.js'); }).then(function () {
      if (job !== pairJob) return null;
      if (!pairView) { pairView = root.WCFit.view(Object.assign({}, api.fit(), { hull: function (ty) { return typeName(ty); } })); pairView.mount(el); }
      return pairView.run({ names: kept.names, ships: pairShips(kept.rows, shipOf) });
    }).catch(function () { if (job === pairJob) el.hidden = true; });
  }
  function showLocal(names, from, manual) {
    if (!api.canLocal()) { status('intel.offline'); return; }
    if (!names.length) { status('intel.noNames'); return; }
    if (!manual && !$('dsAuto').checked) { status('intel.suggestLocal', names.length); return; }
    active = 'lc'; localNames = names; localFrom = from;
    $('dsLocal').hidden = false;
    shareOn(true);
    status('intel.detected', names.length);
    api.runLocal(names, from);
    keep('names', names, from);
  }
  // a scan that is on screen, for the pairing
  function scanKept(from) { loadShips().then(function () { if (active === 'ds') keep('rows', scanNow(), from); }, function () { /* the card says so */ }); }
  function readIntel(paste, mode) {
    var text = $('dsIn').value;
    if (paste && openedLink && text.trim().endsWith(openedLink)) { $('dsIn').value = lastText; return; }
    if (paste && active && text === lastText) return;
    if (mode === 'lc' && active === 'lc' && api.localBusy()) return;
    resetIntel();
    var job = generation;
    if (!text.trim()) return;
    var l = findLink(text);
    if (l && !(solo && l.kind === 'ap') && !/[\r\n]/.test(text.trim()) && text.trim().length < l.token.length + 400 && (paste || mode)) {
      openLink(l.kind, l.token); return;
    }
    lastText = text; readAt = Date.now();
    // Manual buttons are one-shot actions, never a persistent lookup mode.
    if (mode === 'ds') { active = 'ds'; status('ds.read'); renderScan(); scanKept(); return; }
    if (mode === 'lc') {
      var candidates = detectIntel(text, byName);
      if (candidates.mixed) { kept.rows = parse(text, byName, true); kept.rt = Date.now(); }
      showLocal(candidates.names, 0, true);
      return;
    }
    timer = setTimeout(function () {
      loadShips().then(function () {
        if (job !== generation) return;
        var r = detectIntel(text, byName);
        // a short list of plain names could be anything, unless one of them is the user's own character
        var own = Object.create(null); if (r.suggest === 'lc' && api.fit) { var f = api.fit(); f.mine().concat(f.load('intelMe', [])).forEach(function (n) { own[String(n).toLowerCase()] = 1; }); }
        if (r.names.length > 1 && r.names.some(function (n) { return own[n.toLowerCase()]; })) r.kind = 'lc';
        if (r.kind === 'ds') { active = 'ds'; status('ds.read'); renderScan(); scanKept(); }
        else if (r.kind === 'lc' && paste) showLocal(r.names, 0);
        else if (r.mixed) status('intel.mixed', r.names.length);
        else status(r.kind === 'lc' || r.suggest === 'lc' ? 'intel.suggestLocal' : 'intel.choose', r.names.length);
      }, function () { if (job === generation) status('ds.fail'); });
    }, 120);
  }
  // ---------- the result on the screen as a link ----------
  function loadShare() { return Promise.resolve(root.WCOpShare || api.loadScript('app/opshare.js')).then(function () { return root.WCOpShare; }); }
  function shareSay(text, url) {
    var m = $('dsLinkMsg');
    m.textContent = text;
    if (url) { var a = document.createElement('a'); a.href = a.textContent = url; a.target = '_blank'; a.rel = 'noopener'; m.append(' ', a); }
  }
  // Safari only lets a page copy while the click is being handled, so it gets a promise of the text. w: the window
  function copyLater(job, w) {
    var nav = w.navigator && w.navigator.clipboard, plain = function () { return job.then(function (s) { return nav.writeText(s); }); };
    if (!w.ClipboardItem || !nav || !nav.write) return plain();
    var blob = job.then(function (s) { return new Blob([s], { type: 'text/plain' }); });
    // A denied write may never consume the blob. The fallback still reports the job's error.
    blob.catch(function () {});
    try { return nav.write([new w.ClipboardItem({ 'text/plain': blob })]).catch(plain); } catch (e) { return plain(); }
  }
  // A separate, public summary. No paste, saved state or arbitrary address goes
  // into a card. Show exactly the bounded rows that will be sent, before POST.
  var CARD_STORE = 'https://catseye-reports.evecatseye.workers.dev/s';
  function resultCard(t, lang, x) {
    function line(s, max) {
      s = String(s).replace(/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/g, ' ').trim() || '–';
      return s.length <= max ? s : s.slice(0, max - 1).replace(/[\ud800-\udbff]$/, '') + '…';
    }
    var c = { kind: x.kind, title: line(x.title, 80), lang: lang, at: x.at || Date.now(), summary: line(x.summary, 240),
      hash: x.hash || '', rows: [], make: t('card.make'), more: t(x.kind === 'route' ? 'ap.recount' : 'war.more') };
    var enc = new TextEncoder(), n = enc.encode(JSON.stringify(c)).length;
    for (var i = 0; i < x.rows.length; i++) {
      var row = line(x.rows[i], 500);
      n += enc.encode(JSON.stringify(row)).length + 1;
      if ((i === 99 && x.rows.length > 100) || n > 11990) { c.rows.push('…'); break; }
      c.rows.push(row);
    }
    return c;
  }
  function cardTime(at) { return new Date(at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'; }
  function cardMessage(c, code, format) {
    if (typeof code !== 'string' || !/^[ac-ikm-yA-HJ-NP-Z2-9]{6}$/.test(code)) throw new Error('code');
    var url = CARD_STORE + '/' + code;
    if (format === 'link') return url;
    if (format === 'embed') return '<iframe title="Cat’s Eye" loading="lazy" width="100%" height="360" referrerpolicy="no-referrer" sandbox="allow-popups allow-popups-to-escape-sandbox" src="' + url + '"></iframe>';
    // Plain text for both clients. No Discord mentions, markup or extra links.
    var text = (c.title + ' · ' + c.summary).replace(/[@<>*_~`|[\]\\]/g, '').replace(/https?:\/\//gi, '');
    return text + ' · ' + cardTime(c.at) + '\n' + url;
  }
  function shareCard(t, lang, x) {
    var c = resultCard(t, lang, x), d = document.createElement('dialog'), code = '';
    d.className = 'result-card';
    var button = '<button type="button" class="mbtn"></button>';
    d.innerHTML = button + '<p></p><strong></strong><pre></pre><div class="actions">' + button.repeat(3) + '</div><p role="status"></p><textarea readonly hidden></textarea>';
    var buttons = d.querySelectorAll('button'), status = d.querySelector('[role=status]'), out = d.querySelector('textarea');
    buttons[0].textContent = t('close');
    buttons[0].onclick = function () { d.close(); };
    d.onclose = function () { d.remove(); };
    d.setAttribute('aria-label', t('card.open'));
    d.querySelector('p').textContent = t('card.notice');
    d.querySelector('strong').textContent = c.title + ' · ' + c.summary;
    d.querySelector('pre').textContent = [cardTime(c.at)].concat(c.rows, c.hash || []).join('\n');
    function copy(format) {
      buttons[1].disabled = buttons[2].disabled = buttons[3].disabled = true;
      status.textContent = t('share.make');
      var job = code ? Promise.resolve({ c: code }) : Promise.resolve().then(function () {
        return ((root.WCNet && root.WCNet.fetch) || root.fetch)(CARD_STORE, {
          method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c)
        }, 6000);
      }).then(function (r) { if (!r.ok) throw new Error('store'); return r.json(); });
      var message = job.then(function (r) {
        var s = cardMessage(c, r.c, format);
        code = r.c; out.value = s; out.hidden = false;
        return s;
      });
      copyLater(message, root).then(function () { status.textContent = t('copied'); }, function () {
        status.textContent = t(code ? 'opi.sh.fail' : 'card.fail');
        if (code) out.select();
      }).then(function () { buttons[1].disabled = buttons[2].disabled = buttons[3].disabled = false; });
    }
    buttons[1].textContent = t('linkCopy'); buttons[1].onclick = function () { copy('link'); };
    buttons[2].textContent = t('card.copy'); buttons[2].onclick = function () { copy('text'); };
    buttons[3].textContent = t('card.embed'); buttons[3].onclick = function () { copy('embed'); };
    document.body.appendChild(d); d.showModal();
  }
  function scanCard(rows, ship, name, t, at, npc) {
    var r = summarize(rows, ship, npc), line = function (x) { return x.n + ' × ' + name(x.type, x.name) + ' · ' + t('ds.grid') + ' ' + x.grid; };
    var lines = function (of, head) { return of.groups.reduce(function (list, g) { return list.concat(g.types.map(function (x) { return head + line(x); })); }, []); };
    return { kind: 'ds', at: at, title: t('card.scan'), summary: sumText(r, t), rows: lines(r, '').concat(lines(r.npc, t('ds.npcTag') + ' · ')) };
  }

  function onScreen() {
    var both = shared ? shared.both : kept.names && kept.rows && !$('dsPair').hidden, scan = active === 'ds';
    var st = shared ? shared.t : scan ? readAt : kept.rt, lt = localFrom || (scan ? kept.nt : readAt);
    return { kind: active, rows: scan || both ? (shared || scan ? scanNow() : kept.rows) : [], names: !scan ? localNames : both ? (shared ? localNames : kept.names) : [], t: scan ? st : lt, u: scan ? lt : st, view: view() };
  }
  function shareNow() {
    var job = generation, t = api.t, x = active ? onScreen() : null, far = false, p, link;
    if (!x || !(active === 'ds' ? x.rows : x.names).length) return Promise.resolve();
    p = linkData(x, shipOf, npcOf);
    // what a link of six characters opened is sent on as that link, unless its ships are sorted another way now
    link = code && code.view === x.view ? loadShare().then(function (X) { return X.PAGE + code.c; }) : pack(p).then(function (tok) {
      return loadShare().then(function (X) { return X.save(tok).then(function (c) { return X.PAGE + c; }); }).catch(function () {   // no answer, or the day's links are used up
        far = true;
        return api.linkFor(p.k, p.k === 'ds' && !p.n ? packScan(p) : tok);
      });
    });
    $('dsLink').disabled = true; shareSay(t('share.make'));
    var url = '', done = function (say) { if (job !== generation) return; $('dsLink').disabled = false; say(); };
    return copyLater(link.then(function (u) { return (url = u); }), root).then(function () {
      done(function () { if (far) shareSay(t('share.far') + ' ' + (url.length > 1900 ? t('share.long', api.num(url.length)) : t('share.done'))); else shareSay(t('share.short'), url); });
    }, function () { done(function () { shareSay(t('opi.sh.fail'), url); }); });
  }
  function bindIntel() {
    var inp = $('dsIn'), paste = null;
    $('dsAuto').checked = api.load('intelAuto', true) !== false;
    $('dsAuto').addEventListener('change', function () { api.save('intelAuto', this.checked); });
    inp.addEventListener('paste', function (e) {
      // Do not accidentally submit text that was already in the editor.
      paste = !e.clipboardData || (inp.selectionStart === 0 && inp.selectionEnd === inp.value.length);
      setTimeout(function () { paste = null; }, 0);
    });
    inp.addEventListener('input', function (e) {
      readIntel(paste != null ? paste : e.inputType === 'insertFromPaste');
      paste = null;
    });
    $('dsGo').addEventListener('click', function (e) { if (e.target.closest('button') && lcRes) checkLocal(lcRes); });
    $('dsClear').addEventListener('click', function () { inp.value = ''; kept.names = kept.rows = null; pairJob++; if (pairView) pairView.clear(); resetIntel(); inp.focus(); });
    $('dsAsScan').addEventListener('click', function () { readIntel(false, 'ds'); });
    $('dsAsLocal').addEventListener('click', function () { readIntel(false, 'lc'); });
    $('dsCard').addEventListener('click', function () {
      if (active === 'ds') shareCard(api.t, api.lang(), scanCard(scanNow(), shipOf, typeName, api.t, shared ? shared.t : readAt, npcOf));
    });
    $('dsLink').addEventListener('click', shareNow);
    $('dsOut').addEventListener('click', function (e) { var b = e.target.closest('[data-dsv]'); if (b) { if (shared) shared.view = ''; api.save('dsView', b.dataset.dsv); renderScan(); } });
  }

  function dscanCard() {
    return '<div class="card util-own"><div class="ds-head"><h2 class="util-h" id="dsH"></h2><a class="mbtn ds-page" id="dsPage" target="_blank" rel="noopener" hidden></a></div><div class="ds-wrap"><div class="ds-inp">' +
      '<textarea id="dsIn" aria-describedby="dsPrivacy dsStatus" class="intel-in" rows="3" spellcheck="false" autocomplete="off"></textarea>' +
      '<label class="check"><input id="dsAuto" type="checkbox"><span id="dsAutoLabel"></span></label>' +
      '<p class="note" id="dsPrivacy"></p><p id="dsStatus" role="status"></p>' +
      '<div class="actions intel-btns"><button type="button" class="btn-do" id="dsAsScan"></button><button type="button" class="btn-do" id="dsAsLocal"></button>' +
      '<button type="button" id="dsClear"></button></div></div>' +
      '<div><div id="dsShare" class="ds-share" hidden><button type="button" class="btn-do" id="dsLink"></button><button type="button" class="mbtn" id="dsCard"></button><span class="note" id="dsLinkTip"></span><p class="note" id="dsLinkMsg" aria-live="polite"></p></div><div id="dsGo" class="ds-go" hidden></div><div class="opl" id="oplBox" hidden></div><div id="dsPair" class="ds-pair" hidden></div><div id="dsOut" class="ds-out"></div><div id="dsLocal" hidden></div></div></div>' +
      '</div>';
  }
  // the analysis of a pilot, corporation or alliance (app/opintel.js), its own page since 5.1.0: at the foot of the d-scan
  // card nobody found it. How dangerous a whole local is belongs to the local list it was read from (owner, 2026-12-22)
  function opiCard() {
    return '<div class="card util-own"><h2 class="util-h" id="opiH"></h2><p class="note" id="opiWhat"></p><p class="note" id="opiWait" role="status" hidden></p><div class="opi" id="opi" hidden></div></div>';
  }
  function build() {
    var el = $('util'), t = api.t;
    el.innerHTML = '<aside class="util-rail"><button type="button" id="utilMenuToggle" aria-controls="utilNav" aria-expanded="false"></button><nav class="util-nav" id="utilNav"></nav></aside><div class="util-body"><div id="utilSearch" role="search"></div><div class="util-main" id="utilMain">' +
      '<section class="util-page" data-page="home"><div id="utilHome"></div><div id="actHome" hidden></div></section>' +
      '<section class="util-page" data-page="dscan">' + dscanCard() + '</section><section class="util-page" data-page="opi">' + opiCard() + '</section>' +
      '<section class="util-page" data-page="ap"></section><section class="util-page" data-page="re"></section><section class="util-page" data-page="ore"></section><section class="util-page" data-page="lp"></section><section class="util-page" data-page="sale"></section><section class="util-page" data-page="pvp"></section><section class="util-page" data-page="pi"></section><section class="util-page" data-page="gank"></section><section class="util-page" data-page="haul"></section><section class="util-page" data-page="wh"></section><section class="util-page" data-page="act"></section><section class="util-page" data-page="abyss"></section><section class="util-page" data-page="field"></section><section class="util-page" data-page="priv"></section><section class="util-page" data-page="lic"></section></div></div>';
    api.cards.forEach(function (c) {
      var box = c.page === 'intel' ? $('dsLocal') : el.querySelector('.util-page[data-page="' + c.page + '"]');
      if (box && c.el) { box.appendChild(c.el); c.el.open = true; c.el.classList.add('util-card'); }
    });
    // The old map-only editor remains a fallback if Utilities cannot start.
    $('intelIn').remove();
    $('intelRun').parentElement.remove();
    bindIntel();
    resetIntel();
    $('utilMenuToggle').addEventListener('click',function(){
      this.setAttribute('aria-expanded',String(this.getAttribute('aria-expanded')!=='true'));
    });
    $('utilHome').addEventListener('click',function(e){
      var b=e.target.closest('[data-home]'), k=b && b.dataset.home;
      if (!k) return;
      go(k, k==='field' ? '' : null); $('utilMain').scrollTop=0;
    });
    $('utilNav').addEventListener('keydown',function(e){ if(e.key==='Escape') closeMenu(); });
    $('utilNav').addEventListener('click',function(e){
      var b=e.target.closest('[data-upage],[data-prices],[data-doc]'), d=b && b.dataset;
      if (!b) return;
      if (d.upage) { if ($('util').hidden) api.openTool(d.upage); else go(d.upage, d.upage === 'field' ? '' : null); return; }   // hidden: the menu stands beside a price list
      closeMenu();
      if (d.doc) return;   // a link: the page opens beside this one
      api.openPrices(d.prices);
    });
    // the moved windows stay open: their summary line is the page title here
    el.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('util-card') && !e.target.open) e.target.open = true; }, true);
    built = true;
    setLang();
    // back from the EVE login that the analysis asked for: the page it left from (app/opintel.js puts the box back)
    try { if (sessionStorage.getItem('wcmap:opiBack')) { came = true; go('opi'); } else if (sessionStorage.getItem(BACK)) { came = true; go('dscan'); setTimeout(putBack, 0); } else if (lpBack()) { came = asked = true; go('lp'); } } catch (e) { /* storage off */ }
    if (root.requestIdleCallback) root.requestIdleCallback(mountRest, { timeout: 6000 }); else setTimeout(mountRest, 2500);
  }
  // The gank, wormhole and field reference pages are filled once the map is up, or when this tab opens before that:
  // the start does not wait for pages nobody looks at yet.
  var restOn = false;
  function mountRest() {
    if (restOn || !built || solo) return;
    restOn = true;
    var el = $('util');
    // gank check (app/gank.js): its own page, mounted once
    var gk = el.querySelector('.util-page[data-page="gank"]');
    if (root.WCGank && gk) root.WCGank.mount(gk, api);
    // wormhole reference (app/whref.js): its own page, mounted once
    var wr = el.querySelector('.util-page[data-page="wh"]');
    if (root.WCWhRef && wr) root.WCWhRef.mount(wr,api,function(){
      if (page==='wh') $('utilMain').scrollTop=0;
    });
  }
  // the address of the D-scan page (catseye-eve.github.io/d/) when this copy links to it; '' on that page itself
  function dsPage() { return !solo && api.dsPage ? api.dsPage() : ''; }
  function ownPage(p) { return p === 'dscan' ? dsPage() : p === 'opi' ? dsPage() && dsPage() + '#opi' : api.toolPage ? api.toolPage(p) : ''; }
  // pages of their own beside the app: the name of each, and its address in the language of the page
  var DOCS = { guide: 'help.guide', about: 'aboutLink', preview: 'util.preview' };
  function docHref(k) { return api.docPage(k); }
  function navMarkup() {
    var t=api.t, nav=$('utilNav');
    var side=function(text) { return '<span class="ct">'+esc(text)+'</span>'; };
    function entry(p) {
      var k=p.slice(1);
      if (p==='#prod') return '<button type="button" class="mnav-btn" data-prices="prod" id="utab-price-prod">'+esc(t('ind.prod'))+'</button>';
      if (p[0]==='#') return '<button type="button" class="mnav-btn" disabled>'+esc(t('ind.'+k))+side(t('ind.soon'))+'</button>';
      if (p[0]==='=') return '<button type="button" class="mnav-btn" id="utab-price-'+k+'" data-prices="'+k+'"'+(api.openPrices ? '' : ' disabled')+'>'+esc(t('ind.p.'+k))+'</button>';
      if (p[0]==='^') return '<a class="mnav-btn unav-out" data-doc="'+k+'" href="'+esc(docHref(k))+'" target="_blank" rel="noopener">'+esc(t(DOCS[k]))+'<span class="ct" aria-hidden="true">↗</span></a>';
      var b='<button type="button" class="mnav-btn" id="utab-'+p+'" aria-controls="upage-'+p+'" data-upage="'+p+'"'+(pageOk(p)?'':' disabled')+'>'+esc(pageName(p))+'</button>';
      // a tool's own page beside its menu item, to open on its own and bookmark (owner, 4.7.1 and 5.0.0)
      var own=pageOk(p)?ownPage(p):'', ds=p==='dscan';
      return own ? '<div class="unav-row">'+b+'<a class="unav-ext" href="'+esc(own)+'" target="_blank" rel="noopener" title="'+esc(t(ds?'dp.openTip':'dp.ownTip'))+'" aria-label="'+esc(ds?t('dp.open'):pageName(p)+' · '+t('dp.own'))+'">↗</a></div>' : b;
    }
    nav.innerHTML=Object.keys(RAIL).map(function(tab) {
      return '<div class="unav-sec" data-rail="'+tab+'">'+RAIL[tab].map(function(g) { return '<div class="unav-g g-'+KIND[g[0]]+'"><div class="mnav-h">'+esc(t(g[0]))+'</div>'+g[1].map(entry).join('')+'</div>'; }).join('')+'</div>';
    }).join('');
  }
  function pageName(p) { return api.t(p==='field' ? 'util.faq' : p==='wh' ? 'util.whReference' : p==='re' || p==='ore' ? 'ap.tab.'+p : 'util.'+p); }
  // map.js says which top tab is on; its part of the menu shows, with the entry on screen marked. A price list of the
  // Industry tab is drawn by the market section, so the menu stands in there meanwhile (host).
  function rail(tab, prices, host) {
    if (!built || solo) return;
    var box=$('utilNav').parentNode, nav=$('utilNav');
    if (box.parentNode !== host) host.insertBefore(box, host.firstChild);
    nav.setAttribute('aria-label', api.t('view.'+tab));
    nav.dataset.rail=tab;
    nav.querySelectorAll('.unav-sec').forEach(function(s) { s.hidden=s.dataset.rail!==tab; });
    var active=$(prices ? 'utab-price-'+prices : 'utab-'+page);
    nav.querySelectorAll('button').forEach(function(b) {
      b.classList.toggle('on',b===active);
      if (b===active) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
    });
  }
  function revealQuestion(focus) {
    var row=$('upage-field').querySelector('details[open] > summary');
    if (row) {
      if (focus) row.focus({preventScroll:true});
      row.scrollIntoView({block:'nearest'});
    }
  }
  function openMenu() { $('utilMenuToggle').setAttribute('aria-expanded','true'); }   // phones: the list under the tabs
  function closeMenu() {
    var toggle=$('utilMenuToggle');
    if (toggle.getAttribute('aria-expanded')==='true') {
      toggle.setAttribute('aria-expanded','false');
      if ($('utilNav').contains(document.activeElement)) toggle.focus({preventScroll:true});
    }
  }
  // Pages tags the template's script URL with the same content hash as other scripts.
  // Keep one in-flight load per tool and start price/skill reads only for an open page.
  var LAZY = { pi: { src: 'piSource', mod: 'WCPI', err: 'pi.loadError' }, ap: { src: 'apSource', mod: 'WCAppraisal', err: 'ap.failed', init: mountAp, show: showAp }, haul: { src: 'haulSource', mod: 'WCHaulReport', err: 'trip.loadError' }, re: refine('re'), ore: refine('ore'),
    lp: { src: 'lpSource', mod: 'WCLpStore', err: 'ap.failed', first: { src: 'apSource', mod: 'WCAppraisal' } },
    abyss: { src: 'fieldSource', mod: 'WCFieldRef', err: 'util.docError', init: function (box) { root.WCFieldRef.mountAbyss(box, api); }, show: function () { root.WCFieldRef.showAbyss(); } },
    sale: { src: 'saleSource', mod: 'WCSale', err: 'ap.failed' }, priv: legal('priv'), lic: legal('lic'), field: { src: 'fieldSource', mod: 'WCFieldRef', err: 'util.faqError', init: mountFaq, show: showFaq } };
  // the questions: the search box sits above the page; faqAt is the question a link asked for
  var faqAt = null;
  function mountFaq(box) {
    box.innerHTML = '';
    root.WCFieldRef.mount(box, { t: api.t, lang: api.lang, openPage: go, fwAvailable: api.fwAvailable, openFwMap: api.openFwMap, searchHost: $('utilSearch'), onSearch: function () { $('utilMain').scrollTop = 0; }, scrollTop: function () { $('utilMain').scrollTop = 0; } });
  }
  function showFaq() {
    if (faqAt != null) root.WCFieldRef.select(faqAt);
    root.WCFieldRef.syncFw();
    if (faqAt) revealQuestion(true);
    faqAt = null;
  }
  // reprocessing and compressed ore (app/refine.js) count with the names, prices and arithmetic of the appraisal
  function refine(k) {
    return { src: 'refineSource', mod: 'WCRefine', err: 'ap.failed', first: { src: 'apSource', mod: 'WCAppraisal' }, init: function (box) { root.WCRefine.init(k, api, box); }, show: function () { root.WCRefine.show(k); } };
  }
  // what is sent and kept, and the licence (app/legal.js)
  function legal(k) {
    return { src: 'legalSource', mod: 'WCLegal', err: 'util.docError', init: function (box) { root.WCLegal.init(k, api, box); }, show: function () { root.WCLegal.show(k); } };
  }
  // ---------- one thing handed over from another page: an item, a corporation, a load, a fit ----------
  // Nothing handed over is saved in place of what somebody typed there: that comes back with the next visit.
  var given = null, TAKE = {
    re: function (v) { root.WCRefine.put('re', v.type); }, ore: function (v) { root.WCRefine.put('ore', v.type); }, pi: function (v) { root.WCPI.put(v.type); },
    lp: function (v) { root.WCLpStore.to(v.co, v.type); }, ap: function (v) { root.WCAppraisal.put(v); }, gank: function (v) { root.WCGank.put(v); }, haul: function (v) { root.WCHaulReport.put(v); }
  };
  function give(p, v) { given = { p: p, v: v }; }
  function take(p) { var x = given; given = null; if (x && x.p === p) TAKE[p](x.v); }
  // a fit as text in EFT's format with English names, as every tool here reads it; rack: slots of type ids, bay [[type, units]]
  function fitText(hull, rack) {
    return Promise.resolve(root.WC_ITEMS ? null : api.loadScript('data/items.js')).then(function () {
      var I = root.WC_ITEMS, by = {};
      I.t.forEach(function (r, k) { by[r[0]] = I.n[k]; });
      var part = function (l) { return (l || []).map(function (ty) { return by[ty]; }).filter(Boolean).join('\n'); };
      return ['[' + (by[hull] || '') + ', Cat\'s Eye]\n' + part(rack.low), part(rack.mid), part(rack.high), part(rack.rig), part(rack.sub), part(rack.svc),
        (rack.bay || []).filter(function (b) { return by[b[0]]; }).map(function (b) { return by[b[0]] + ' x' + (b[1] || 1); }).join('\n')].filter(Boolean).join('\n\n');
    });
  }
  function scriptOf(x) { return api.loadScript($(x.src).content.querySelector('script').getAttribute('src')); }
  function showLazy(p) {
    var box = $('upage-' + p), tool = LAZY[p];
    if (!box || tool.loading) return;
    function mount() {
      if (box.closest('[hidden]')) return;   // left meanwhile
      if (!root[tool.mod]) throw new Error(p);
      if (!tool.ready) { if (tool.init) tool.init(box); else root[tool.mod].init(api, box); tool.ready = true; }
      take(p);
      if (tool.show) tool.show(); else root[tool.mod].show();
    }
    if (root[tool.mod] && !(tool.first && !root[tool.first.mod])) { mount(); return; }
    box.innerHTML = '<p class="note" role="status">' + esc(api.t('loadingShort')) + '</p>';
    tool.loading = Promise.resolve(tool.first && !root[tool.first.mod] ? scriptOf(tool.first) : null).then(function () { return root[tool.mod] ? null : scriptOf(tool); }).then(mount).catch(function () {
      box.innerHTML = '<p class="note" role="alert">' + esc(api.t(tool.err)) +
        '</p><button class="mbtn" type="button">' + esc(api.t('room.retry')) + '</button>';
      box.querySelector('button').addEventListener('click', function () { showLazy(p); });
    }).finally(function () { tool.loading = null; });
  }
  // ---------- appraisal (app/appraisal.js), shown by the Market tab ----------
  var apToken = '';
  function mountAp(box) { root.WCAppraisal.init(api, box); }
  function showAp() {
    root.WCAppraisal.show();
    if (apToken) { var k = apToken; apToken = ''; root.WCAppraisal.open(k); }
  }
  function apTo(host) {
    var box = $('upage-ap');
    if (box.parentNode !== host) host.appendChild(box);
    box.hidden = false;
    showLazy('ap');
  }
  // ---------- sector activity (app/activity.js): the board on the first page, and its own page ----------
  function showActivity(renew) {
    if (page && page !== 'act') return;
    if (!api.activity || $('util').hidden) return;   // the pages are also laid out while the map is on screen
    var own = page === 'act', box = $(own ? 'upage-act' : 'actHome');
    if (!box) return;
    box.hidden = false;
    if (own && !box.innerHTML) box.innerHTML = '<p class="note" role="status">' + esc(api.t('loadingShort')) + '</p>';
    api.activity().then(function (A) { return own ? A.page(box, renew) : A.board(box, renew); }).catch(function () {
      if (renew && box.querySelector('.ax-top')) return;
      if (own) box.innerHTML = '<p class="note" role="alert">' + esc(api.t('act.fail')) + '</p>'; else if (!box.firstChild) box.hidden = true;   // the tools stand without it
    });
  }
  // ---------- pilot, corporation and alliance analysis: its modules are read with the first visit of the page, not with the map ----------
  var opiJob = null, lcRes = null;
  function showOpi() {
    if (opiJob) return opiJob;
    var w = $('opiWait');
    w.hidden = false; w.textContent = api.t('loadingShort');
    opiJob = Promise.resolve(api.opi($('opi'))).then(function () { w.hidden = true; var q = $('opiQ'); if (q && !matchMedia('(pointer: coarse)').matches && !document.activeElement.closest('input,textarea')) q.focus({ preventScroll: true }); });
    opiJob.catch(function () { opiJob = null; w.textContent = api.t('opi.loadFail'); });
    return opiJob;
  }
  // a group or pilot of the list or scan on screen: the analysis page, which leads back here
  function analyse(target) { go('opi'); return showOpi().then(function () { return root.WCOpIntel.open(Object.assign({ from: 'local' }, target)); }).catch(function () { /* the page says so */ }); }
  function tiers() { go('opi'); return showOpi().then(function () { root.WCOpIntel.tiers(); }).catch(function () { /* the page says so */ }); }
  // ---------- how dangerous the local list on screen is (app/oplocal.js), in place; read with the first click ----------
  var threat = null, threatJob = null, backTo = false;
  function threatView() {
    if (!threatJob) threatJob = Promise.all([api.threat(), root.WCOpLocal || api.loadScript('app/oplocal.js')]).then(function (g) {
      var c = g[0], own = c.sso && Object.create(c.sso);
      if (own) own.login = function () { keepText(); return c.sso.login.apply(c.sso, arguments); };
      threat = root.WCOpLocal.view(Object.assign({}, c, { sso: own, tiers: tiers, analyse: function (id, name) { return analyse({ kind: 'character', id: id, name: name }); } }));
      threat.mount($('oplBox'));
      return threat;
    });
    threatJob.catch(function () { threatJob = null; });
    return threatJob;
  }
  function checkLocal(r) {
    if (r.people.length === 1) return analyse({ kind: 'character', id: r.people[0].id, name: r.people[0].name });
    $('dsGo').innerHTML = '<p class="note" role="status">' + esc(api.t('loadingShort')) + '</p>';
    return threatView().then(function (v) { drawGo(); return lcRes === r ? v.go(r) : null; }, function () { if (lcRes === r) $('dsGo').innerHTML = '<p class="note opi-err" role="alert">' + esc(api.t('opi.loadFail')) + '</p>'; });
  }
  // the local list on screen has been looked up (null: cleared, or being read)
  function localReady(r) {
    lcRes = r && r.people && r.people.length ? r : null;
    if (threat) threat.set(lcRes && r.people.length > 1 ? r : null);
    else if (backTo && lcRes) threatView().then(function (v) { if (lcRes === r) { v.set(r); drawGo(); } }, function () { /* the button is still there */ });
    if (lcRes) backTo = false;
    drawGo();
    // known commanders and creators of the list (app/opknown.js, 20 KB) stand beside the button at once
    if (lcRes && !root.WC_KNOWN && api.canLocal && api.canLocal()) Promise.resolve(root.WCKnown || api.loadScript('app/opknown.js')).then(function () { return root.WCKnown.load(api.loadScript); }).then(drawGo, function () { /* without them */ });
  }
  // The EVE login leaves the page: what was pasted is put back when it returns (this tab only, dropped once read)
  var BACK = 'wcmap:dsBack', BACK_MS = 30 * 60000, came = false, asked = false;   // came: this visit began with such a return; asked: to a page that shows itself what the login brought
  function lpBack() {   // set by the LP page's own button (app/lpstore.js), read once
    var at = +sessionStorage.getItem('wcmap:lpBack'); sessionStorage.removeItem('wcmap:lpBack');
    return at > 0 && Date.now() - at < BACK_MS;
  }
  function keepText() {
    var v = $('dsIn') ? $('dsIn').value : '';
    try { if (v.trim() && v.length < 200000) sessionStorage.setItem(BACK, JSON.stringify({ at: Date.now(), v: v, as: active === 'lc' ? 'lc' : 'ds', th: active === 'lc' && !!threat })); else sessionStorage.removeItem(BACK); } catch (e) { /* pasted again, then */ }
  }
  function putBack() {
    var x = null;
    try { x = JSON.parse(sessionStorage.getItem(BACK) || 'null'); sessionStorage.removeItem(BACK); } catch (e) { /* nothing kept */ }
    if (!x || !x.v || !(Date.now() - x.at < BACK_MS) || $('dsIn').value) return;
    backTo = !!x.th; $('dsIn').value = x.v; readIntel(false, x.as === 'lc' ? 'lc' : 'ds');
  }
  // a button until the check has been opened once; after that it stands under the list by itself
  function drawGo() {
    var el = $('dsGo'), n = lcRes ? lcRes.people.length : 0;
    if (!el) return;
    el.hidden = !n || active !== 'lc' || !(n > 1 ? api.threat && api.canLocal() && !threat : pageOk('opi'));
    el.innerHTML = el.hidden ? '' : '<button type="button" class="mbtn opl-go">' + esc(n > 1 ? api.t('ds.go', api.num(n)) : api.t('ds.go1', lcRes.people[0].name)) + '</button><span class="note">' + esc(api.t(n > 1 ? 'ds.goNote' : 'ds.goNote1')) + '</span>' + (root.WCKnown ? root.WCKnown.html(lcRes.people, api.t, api.num) : '');
  }
  // what was put into the analysis box: one name, a local list ('list') or a d-scan ('scan')
  function askKind(text) {
    var r = detectIntel(text, byName);
    return r.kind === 'ds' ? { kind: 'scan', names: [] } : r.names.length > 1 ? { kind: 'list', names: r.names } : { kind: 'one', names: r.names };
  }
  function openText(text, kind) { go('dscan'); $('dsIn').value = text; readIntel(false, kind === 'list' ? 'lc' : 'ds'); }

  // ---------- the first page of the tab: the tools by what somebody wants to do ----------
  var HOME = [['who', ['opi', 'dscan', 'pvp']], ['calc', ['lp', 'sale', 'gank', 'haul']], ['know', ['abyss', 'wh']], ['prog', ['^preview']], ['info', ['^guide', 'field', 'priv', 'lic', '^about']]];
  function drawHome() {
    var t = api.t;
    $('utilHome').innerHTML = HOME.map(function (g) {
      var l = g[1].filter(function (k) { return k[0] === '^' || pageOk(k); });
      return !l.length ? '' : '<section class="uh-g g-' + g[0] + '"><h3>' + esc(t('util.home.' + g[0])) + '</h3><div class="uh-l">' + l.map(function (k) {
        if (k[0] === '^') { k = k.slice(1); return '<a class="uh-c" data-doc="' + k + '" href="' + esc(docHref(k)) + '" target="_blank" rel="noopener"><b>' + esc(t(DOCS[k])) + ' ↗</b><span>' + esc(t('util.home.' + k)) + '</span></a>'; }
        return '<button type="button" class="uh-c" data-home="' + k + '"><b>' + esc(pageName(k)) + '</b><span>' + esc(t('util.home.' + k)) + '</span></button>';
      }).join('') + '</div></section>';
    }).join('');
  }

  function go(p, leaf, code) {
    if (solo) { if (p==='opi' || p==='dscan') soloGo(p); return; }   // the D-scan page has these two
    if (p) mountRest();
    if (p==='intel') p='dscan'; // saved local-intel pages and older links
    if (p==='whhome') p='wh';   // the list of wormhole tables before 5.11.0
    if (p==='ap') { if (api.openAppraisal) api.openAppraisal(); return; }   // in the Market tab since 5.11.0
    var oldPage = page;
    page = PAGES.indexOf(p) >= 0 && pageOk(p) ? p : '';
    closeMenu();
    $('utilSearch').hidden = page !== 'field';
    if (page==='field' && leaf!=null) faqAt=leaf;
    if (page==='wh' && leaf) root.WCWhRef.open(leaf,null,code);
    if (oldPage !== page) $('utilMain').scrollTop = 0;
    document.querySelectorAll('#util .util-page').forEach(function (s) {
      var k = s.dataset.page;
      s.hidden = k !== (page || 'home');
      s.id = 'upage-' + k;
      if (k==='home') return;
      s.setAttribute('role','region');
      if (kindOf(k)) s.classList.add('g-' + kindOf(k));
      if (k==='wh') s.setAttribute('aria-labelledby','wrH'); else s.setAttribute('aria-labelledby', k==='ap' ? 'apH' : 'utab-'+k);
    });
    if (oldPage !== page && page === 'dscan' && $('dsIn') && !matchMedia('(pointer: coarse)').matches) $('dsIn').focus({ preventScroll: true });
    if (LAZY[page]) showLazy(page);
    if (!page || page === 'act') showActivity();
    if (page === 'opi') showOpi();
    if (page === 'gank' && root.WCGank) { root.WCGank.show(); take('gank'); }
    if (page === 'wh' && root.WCWhRef) root.WCWhRef.show();
    if (api.onPage) api.onPage(page);
    if (api.nav) api.nav();
  }
  function pageOk(p) {
    if (p === 'dscan') return true;
    if (p === 'act') return !!api.activity;
    if (p === 'opi') return !!api.opi && api.canLocal();
    if (p === 'haul') return !!(root.WCGank && api.trip && (root.WCHaulReport || (api.loadScript && $('haulSource'))));
    if (p === 're' || p === 'ore') return pageOk('ap') && !!(root.WCRefine || $('refineSource'));
    if (p === 'lp') return pageOk('ap') && !!(root.WCLpStore || $('lpSource'));
    if (p === 'sale') return !!(api.saleSrc && (root.WCSale || (api.loadScript && $('saleSource'))));
    if (p === 'ap') return !!(root.WCMkt && (root.WCAppraisal || (api.loadScript && $('apSource'))));
    if (p === 'pi') return !!(root.WCPI || (api.loadScript && $('piSource')));
    if (p === 'gank') return !!root.WCGank;
    if (p === 'wh') return !!root.WCWhRef;
    if (p === 'priv' || p === 'lic') return !!(root.WCLegal || (api.loadScript && $('legalSource')));
    if (p === 'field' || p === 'abyss') return !!(root.WCFieldRef || (api.loadScript && $('fieldSource')));
    var c = api.cards.filter(function (x) { return x.page === p; })[0];
    return !!(c && c.el && !c.el.hidden);
  }
  function setLang() {
    if (!built) return;
    var t = api.t;
    if (!solo) {
      navMarkup();
      $('utilMenuToggle').textContent=t('util.menu');
      $('utilSearch').setAttribute('aria-label',t('util.wikiSearch'));
      drawHome();
    } else soloTabs();
    $('opiH').textContent = t('util.opi');
    $('opiWhat').textContent = t('opi.what');
    drawGo();
    $('dsH').textContent = t('util.dscan');
    var dp = dsPage(), dpa = $('dsPage');
    dpa.hidden = !dp;
    if (dp) { dpa.href = dp; dpa.textContent = t('dp.open') + ' ↗'; dpa.title = t('dp.openTip'); }
    if (!$('dsPair').hidden) { if (kept.names && kept.rows && pairView) pairView.render(); else pairNow(); }
    $('dsIn').placeholder = t('intel.input');
    $('dsAsScan').textContent = t('intel.scan');
    $('dsAsLocal').textContent = t('intel.query');
    $('dsAsLocal').disabled = !api.canLocal();
    $('dsPrivacy').textContent = t(api.canLocal() ? 'intel.privacy' : 'intel.offline');
    $('dsAutoLabel').textContent = t('intel.auto');
    $('dsAuto').disabled = !api.canLocal();
    status(statusKey, statusCount);
    $('dsIn').setAttribute('aria-label', t('util.dscan'));
    $('dsClear').textContent = t('intel.clear');
    $('dsCard').textContent = t('card.open');
    $('dsLink').textContent = t('share.go');
    $('dsLinkTip').textContent = t('share.note');
    renderScan();
    if (root.WCOpIntel && opiJob) root.WCOpIntel.setLang();
    if (threat) threat.render();
    if (solo) return;
    if (root.WCPI) root.WCPI.setLang();
    if (root.WCAppraisal) root.WCAppraisal.setLang();
    if (root.WCRefine) root.WCRefine.setLang();
    if (root.WCLpStore) root.WCLpStore.setLang();
    if (root.WCSale) root.WCSale.setLang();
    if (root.WCHaulReport) root.WCHaulReport.setLang();
    if (root.WCGank) root.WCGank.setLang();
    if (root.WCWhRef) root.WCWhRef.setLang();
    if (root.WCFieldRef) root.WCFieldRef.setLang();
    if (root.WCLegal) root.WCLegal.setLang();
    go(page);
  }
  // opt: {t, lang: () => code, num, load, save, loadScript, nav, onPage: (page) => void, cards: [{page, el}],
  //   shareBase: () => page address for links, copyLink(btn, url), when(ms), ago(ms) -> text, canLocal(), runLocal(names, from), clearLocal(), localBusy()}
  function init(opt) {
    api = opt;
    build();
  }
  // The d-scan and local card and the pilot & corporation analysis as two tabs, for the D-scan page at catseye-eve.github.io/d/ (app/dscan-page.js). opt as for init(),
  // with cards: []; runLocal looks a local list up on that page too (app/localintel.js).
  var solo = false;
  function initDscan(opt, el) {
    api = opt; solo = true;
    el.innerHTML = '<div class="mtabs ds-tabs" id="dsTabs" role="tablist"></div><section data-solo="dscan" role="tabpanel">' + dscanCard() + '</section><section data-solo="opi" role="tabpanel" hidden>' + opiCard() + '</section>';
    $('dsTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-solo-tab]'); if (b) soloGo(b.dataset.soloTab); });
    page = 'dscan';
    bindIntel();
    resetIntel();
    built = true;
    setLang();
  }
  function soloTabs() {
    $('dsTabs').innerHTML = ['dscan', 'opi'].map(function (p) { return '<button type="button" role="tab" data-solo-tab="' + p + '" aria-selected="' + (p === page) + '"' + (p === page ? ' class="on"' : '') + '>' + esc(api.t('util.' + p)) + '</button>'; }).join('');
  }
  function soloGo(p) {
    if (page !== p) {
      page = p;
      document.querySelectorAll('[data-solo]').forEach(function (s) { s.hidden = s.dataset.solo !== p; });
      soloTabs();
      // the address names the tab, so a bookmark opens it; a link with a scan in it stays
      var named = /^#op(i$|=)/.test(location.hash);   // #opi the tab, #op=<token> a shared analysis in it
      if (named !== (p === 'opi') && !/[?&]state=/.test(location.search)) try { history.replaceState(history.state, '', location.pathname + (p === 'opi' ? '#opi' : '')); } catch (e) { /* a file */ }
    }
    if (p === 'opi') showOpi();
  }
  // Opening either legacy link supersedes any pending paste or link decode.
  function openLink(kind, token) {
    if (kind === 'ap') {   // an appraisal: its page, then the list once the tool is in
      apToken = token;
      go('ap');
      return Promise.resolve();
    }
    if (kind === 'op' && token.length === 6 && page !== 'opi') return openCode(token);
    if (kind === 'op') {   // the summary of an analysis (app/opshare.js); one that cannot be read is said on its page
      go('opi');
      return showOpi().then(function () { return token[0] === 'b' || token.length === 6 ? token : unpack(token).catch(function () { return null; }); }).then(function (a) { return root.WCOpIntel.shared(a); }).catch(function () { /* the page says so */ });
    }
    resetIntel();
    var job = generation;
    $('dsIn').value = '';
    go('dscan');
    return unpack(token).then(function (p) {
      if (job !== generation) return;
      showShared(p);
      openedLink = '#' + kind + '=' + token;
    }).catch(function () { if (job === generation) status('share.bad'); });
  }
  // what a link holds, as whoever sent it saw it; a scan and a local list that came together are both listed
  function showShared(p) {
    var x = linkRead(p), job = generation, both = !!(x.rows.length && x.names.length) && api.canLocal();
    if (x.rows.length) shared = { rows: x.rows, t: x.kind === 'ds' ? x.t : x.u, view: x.view, both: both };
    if (x.kind === 'lc') { $('dsIn').value = lastText = x.names.join('\n'); showLocal(x.names, x.t, true); }
    else {
      active = 'ds'; status('ds.read');
      if (both) { localNames = x.names; localFrom = x.u; $('dsLocal').hidden = false; api.runLocal(x.names, x.u); }
    }
    toResult();
    if (!x.rows.length || (x.kind === 'lc' && !both)) return;
    renderScan();
    loadShips().then(function () { if (job === generation) nameObjects(x.rows, job); }, function () {});
    if (!both) { scanKept(x.t); return; }
    kept.names = x.names; kept.rows = x.rows; kept.nt = x.kind === 'lc' ? x.t : x.u; kept.rt = shared.t; kept.link = true;
    pairNow();
  }
  // On a phone the result is under the box, and whoever got a link came for the result. It is drawn piece by piece as ship data,
  // names and corporations arrive, and only then is there room to scroll: every time it grows, until somebody touches the page
  function toResult() {
    var box = $('dsShare').parentElement, job = generation, ev = ['pointerdown', 'touchstart', 'wheel', 'keydown'], seen;
    if (typeof ResizeObserver !== 'function' || $('dsIn').getBoundingClientRect().bottom >= box.getBoundingClientRect().top) return;
    function stop() { seen.disconnect(); clearTimeout(end); ev.forEach(function (k) { removeEventListener(k, stop, true); }); }
    var end = setTimeout(stop, 15000);
    seen = new ResizeObserver(function () { if (job !== generation) stop(); else box.scrollIntoView({ block: 'start' }); });
    seen.observe(box);
    ev.forEach(function (k) { addEventListener(k, stop, true); });
  }
  // six characters: the server says whether they hold a scan, a local list or the summary of an analysis
  function openCode(c) {
    resetIntel();
    var job = generation;
    $('dsIn').value = '';
    go('dscan'); status('opi.sh.load');
    return loadShare().then(function (X) { return X.load(c); }).then(function (tok) { return unpack(tok).catch(function () { return null; }); }).then(function (p) {
      if (job === generation) return openShared(p, c);
    }, function (e) { if (job === generation) status(e.status === 404 ? 'opi.sh.gone' : 'opi.sh.off'); });
  }
  function openShared(p, c) {   // app/opintel.js hands over what is no analysis
    if (!p || (p.k !== 'ds' && p.k !== 'lc')) { status(''); go('opi'); return showOpi().then(function () { return root.WCOpIntel.shared(p); }).catch(function () { /* the page says so */ }); }
    resetIntel(); $('dsIn').value = ''; go('dscan');
    try { showShared(p); code = { c: c, view: view() }; openedLink = '/d/#' + c; } catch (e) { status('share.bad'); }
    return Promise.resolve();
  }
  // the link is on the clipboard (or shown to copy by hand); long ones get a word about chat limits. For the editor of the map
  // that stands in when this page cannot start (intelLink in app/map.js)
  function linkMade(btn, msg, url) {
    api.copyLink(btn, url);
    if (msg) msg.textContent = url.length > 1900 ? api.t('share.long', api.num(url.length)) : api.t('share.done');
  }
  function show(p) { if (built) { mountRest(); go(came ? page : p || ''); came = false; } }   // a page, the first one of Tools, or the one a login came back to
  function pageKey() { return page; }

  root.WCUtil = { shareCard: shareCard, resultCard: resultCard, cardMessage: cardMessage, scanCard: scanCard, give: give, fitText: fitText, analyse: analyse, tiers: tiers, checkLocal: checkLocal, putBack: putBack, keepText: keepText, came: function () { return came; }, asked: function () { return asked; }, localReady: localReady, askKind: askKind, openText: openText, init: init, show: show, tabOf: tabOf, rail: rail, openMenu: openMenu, appraisal: function (host) { apTo(host); }, setLang: setLang, go: go, pageKey: pageKey, renewActivity: function () { showActivity(true); }, detectIntel: detectIntel, parse: parse, summarize: summarize, distKm: distKm,
    initDscan: initDscan, pairShips: pairShips, pack: pack, unpack: unpack, TOKEN_MAX: TOKEN_MAX, packScan: packScan, findLink: findLink, openLink: openLink, linkMade: linkMade, openShared: openShared, copyLater: copyLater, linkData: linkData, linkRead: linkRead, scanPayload: scanPayload, scanRows: scanRows,
    gradeName: gradeName, isNavy: isNavy, metaOf: metaOf, metaTag: metaTag, metaWrap: metaWrap, brkOf: brkOf, brkRank: brkRank };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCUtil;
})(typeof window !== 'undefined' ? window : globalThis);
