/* Utility tab: d-scan reading, the local intel and fight analysis windows, the gank check (app/gank.js) and the wormhole
   reference (app/whref.js), one page at a time (wcmap:utilPage).
   The two windows keep their own code in app/map.js; init() moves their cards into the tab.
   D-scan: the lines copied from the game's directional scanner (type id, name, type, distance, tab separated);
   ships by hull group (data/ships.js), on grid within GRID_KM, groups to watch for, and other objects by type.
   Nothing leaves this device unless a link is made: #ds=<token> carries the scan as ship type, distance band and
   count, #lc=<token> the names of a local list (pack/unpack below; app/map.js opens them). window.WCUtil. */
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
  function rank(g) { return RANK[BRK[g]] || 0; }
  function view() { return api.load('dsView', 'dist') === 'hull' ? 'hull' : 'dist'; }
  // distance bands, nearest first; ships without a distance last
  var AU_KM = 149597871, NEAR_KM = 500, BANDS = ['near', 'grid', 'au1', 'au5', 'far', 'unk'];
  function bandOf(km) { return km == null ? 'unk' : km <= NEAR_KM ? 'near' : km <= GRID_KM ? 'grid' : km <= AU_KM ? 'au1' : km <= 5 * AU_KM ? 'au5' : 'far'; }
  var PAGES = ['dscan', 'intel', 'pvp', 'pi', 'gank', 'wh'];
  var api = null, built = false, page = 'dscan', ships = null, shipsReq = null, lastText = '', timer = 0, shared = null;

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
      if (type) return { type: type, name: names[i], typeName: names[i], km: km };
    }
    return null;
  }
  // a scan passed on through chat has its tabs turned into spaces: runs of two or more split columns,
  // and a line of single spaces still gives the type id in front and the distance or "-" at the end;
  // chat prefixes ("[ 12:34:56 ] Pilot > ", "[3:12 PM] Pilot: ") are dropped and other talk is skipped
  var DIST = new RegExp('^(-|' + NUM + UNIT + ')$', 'i');
  var ID_LINE = new RegExp('^\\s*(\\d+)\\s+(?!' + UNIT + '(?:\\s|$))(.+?)\\s+(-|' + NUM + UNIT + ')\\s*$', 'i');
  var CHAT = /^\s*\[[^\]\n]{1,40}\]\s*(?:[^\t>:]{1,40}?\s*[>:]\s*)?/;
  function parse(text, byName) {
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      line = line.replace(CHAT, '');
      if (!line.trim()) return;
      var c = line.split('\t');
      if (c.length >= 3 && /^\d+$/.test(c[0].trim())) { out.push({ type: +c[0], name: c[1].trim(), typeName: c[2].trim(), km: distKm(c[3]) }); return; }
      c = line.trim().split(/\s{2,}/);
      if (c.length >= 4 && /^\d+$/.test(c[0]) && DIST.test(c[c.length - 1])) {
        out.push({ type: +c[0], name: c.slice(1, -2).join(' '), typeName: c[c.length - 2], km: distKm(c[c.length - 1]) });
        return;
      }
      var x = byName ? loose(line, byName) : null, m = !x && ID_LINE.exec(line);
      if (m) x = { type: +m[1], name: m[2], typeName: m[2], km: distKm(m[3]) };
      if (x) out.push(x);
      else out.skipped = (out.skipped || 0) + 1;
    });
    return out;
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
  function pack(obj) {
    var raw = new TextEncoder().encode(JSON.stringify(obj));
    if (!root.CompressionStream || !root.Response) return Promise.resolve('j' + b64u(raw));
    return pipe(raw, new root.CompressionStream('deflate-raw')).then(function (z) { return 'z' + b64u(z); }, function () { return 'j' + b64u(raw); });
  }
  function unpack(tok) {
    tok = String(tok || '');
    return new Promise(function (ok) {
      if (tok.length > TOKEN_MAX || !/^[zj][A-Za-z0-9_-]+$/.test(tok)) throw new Error('token');
      var bytes = unb64u(tok.slice(1));
      if (tok[0] === 'j') { ok(bytes); return; }
      if (!root.DecompressionStream || !root.Response) throw new Error('zip');
      ok(pipe(bytes, new root.DecompressionStream('deflate-raw')));
    }).then(function (b) {
      if (b.length > JSON_MAX) throw new Error('size');
      return JSON.parse(new TextDecoder().decode(b));
    });
  }
  // a Cat's Eye link anywhere in pasted text -> {kind: 'ds'|'lc', token}
  function findLink(text) {
    var m = /#(ds|lc)=([zj][A-Za-z0-9_-]{4,})/.exec(String(text || ''));
    return m ? { kind: m[1], token: m[2] } : null;
  }
  // d-scan rows -> what a link carries: ships as [type id, distance band, count], other objects as [name, count, on grid]
  var BAND_KM = { near: 100, grid: 5000, au1: 1000000, au5: 2 * AU_KM, far: 10 * AU_KM, unk: null };
  function scanPayload(rows, shipOf) {
    var s = {}, o = {};
    rows.forEach(function (x) {
      if (shipOf(x.type)) { var k = x.type + ':' + BANDS.indexOf(bandOf(x.km)); s[k] = (s[k] || 0) + 1; return; }
      var name = String(x.typeName || x.name || '?').slice(0, 60), b = o[name] || (o[name] = [name, 0, 0]);
      b[1]++; if (x.km != null && x.km <= GRID_KM) b[2]++;
    });
    return { k: 'ds', v: 1, t: Math.round(Date.now() / 1000),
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
      if (!Array.isArray(x) || typeof x[0] !== 'string') return;
      for (var i = 0; i < Math.min(+x[1] || 0, ROWS_MAX) && rows.length < ROWS_MAX; i++) rows.push({ type: 0, name: x[0], typeName: x[0].slice(0, 60), km: i < (+x[2] || 0) ? 100 : null });
    });
    return rows;
  }

  // rows + ship table {type id: [group id, names...]} -> summary
  function summarize(rows, shipOf) {
    var r = { total: rows.length, ships: 0, grid: 0, groups: {}, other: {}, watch: {}, bands: {} };
    rows.forEach(function (x) {
      var s = shipOf(x.type), near = x.km != null && x.km <= GRID_KM;
      if (!s) {
        var o = r.other[x.typeName] || (r.other[x.typeName] = { name: x.typeName, n: 0, grid: 0 });
        o.n++; if (near) o.grid++;
        return;
      }
      r.ships++; if (near) r.grid++;
      var g = r.groups[s.g] || (r.groups[s.g] = { g: s.g, n: 0, grid: 0, types: {} });
      g.n++; if (near) g.grid++;
      var ty = g.types[x.type] || (g.types[x.type] = { type: x.type, name: x.typeName, n: 0, grid: 0 });
      ty.n++; if (near) ty.grid++;
      if (WATCH[s.g]) r.watch[WATCH[s.g]] = (r.watch[WATCH[s.g]] || 0) + 1;
      var bk = bandOf(x.km), b = r.bands[bk] || (r.bands[bk] = { key: bk, n: 0, groups: {} });
      b.n++;
      var bg = b.groups[s.g] || (b.groups[s.g] = { g: s.g, n: 0, types: {} });
      bg.n++;
      var bt = bg.types[x.type] || (bg.types[x.type] = { type: x.type, name: x.typeName, n: 0 });
      bt.n++;
    });
    var byN = function (a, b) { return b.n - a.n || (a.name || '').localeCompare(b.name || ''); };
    r.groups = Object.keys(r.groups).map(function (k) {
      var g = r.groups[k]; g.types = Object.keys(g.types).map(function (t) { return g.types[t]; }).sort(byN); return g;
    }).sort(function (a, b) { return b.n - a.n; });
    r.other = Object.keys(r.other).map(function (k) { return r.other[k]; }).sort(byN);
    r.bands = BANDS.filter(function (k) { return r.bands[k]; }).map(function (k) {
      var b = r.bands[k];
      b.groups = Object.keys(b.groups).map(function (g) {
        var x = b.groups[g]; x.types = Object.keys(x.types).map(function (ty) { return x.types[ty]; }).sort(byN); return x;
      }).sort(function (a, c) { return c.n - a.n || rank(c.g) - rank(a.g); });
      return b;
    });
    return r;
  }

  function loadShips() {
    if (ships) return Promise.resolve(ships);
    if (!shipsReq) {
      shipsReq = (root.WC_SHIPS ? Promise.resolve() : api.loadScript('data/ships.js')).then(function () {
        var D = root.WC_SHIPS, t = {};
        var n = {};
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
  function groupName(gid) {
    var D = ships && ships.D, row = D && D.g.filter(function (g) { return g[0] === gid; })[0];
    return row ? row[1 + LI[api.lang()]] || row[2] : String(gid);
  }
  function byName(name) { return ships && ships.n[String(name).trim().toLowerCase()] || 0; }
  function typeName(type, pasted) {
    var r = ships && ships.t[type];
    return r ? r[2 + LI[api.nameLang ? api.nameLang() : api.lang()]] || r[3] : pasted;
  }

  function shipImg(type, size) {
    return +type > 0 ? metaWrap('<img class="ds-img" src="https://images.evetech.net/types/' + (+type) + '/icon?size=64" width="' + size + '" height="' + size + '" alt="" loading="lazy">', type, size) : '';
  }
  /* The game's corner mark on a ship icon (Tech II, faction and the rest), so a Drake Navy Issue doesn't read as a Drake.
     Which ships carry which mark comes from data/ships.js "m" (SDE metaGroupID); nothing loads until the ships are in. */
  var META = { 2: 't2', 14: 't3', 4: 'fac', 3: 'story', 5: 'off', 6: 'dead' }, META_G = { 2: 'II', 14: 'III' };
  var navyIx = {}, metaD = null, metaIx = null, grpD = null, grpIx = null;
  function metaOf(type) {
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
    var m = isNavy(type) ? 'navy' : META[metaOf(type)];
    if (!m) return '';
    var g = size >= 24 ? (m === 'navy' ? 'N' : META_G[metaOf(type)] || '') : '';
    var lang = api && api.t ? api.t : null, tip = lang ? lang('meta.' + m) : '';
    return '<i class="mt mt-' + m + '"' + (g ? ' data-g="' + g + '" style="font-size:' + Math.max(7, Math.round(size * 0.17)) + 'px"' : '') + (tip ? ' title="' + esc(tip) + '"' : '') + '></i>';
  }
  /* img html with the mark laid over its top-left corner; unchanged when the ship has no mark */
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
  function hullIcon(g) { return BRK[g] ? '<i class="ds-ic b-' + BRK[g] + '" aria-hidden="true"></i>' : '<i class="ds-ic ds-none" aria-hidden="true"></i>'; }
  function bandsHtml(r, t) {
    return '<div class="ds-bands">' + r.bands.map(function (b) {
      return '<section class="ds-band ds-b-' + b.key + '"><h3 class="ds-bh"><span>' + esc(t('ds.b.' + b.key, api.num(GRID_KM), api.num(NEAR_KM), api.num(14.3))) + '</span><b>' + esc(t('ds.ships', b.n)) + '</b></h3><ul class="ds-bl">' +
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
  function scanNow() { return lastText.trim() ? parse(lastText, byName) : shared ? shared.rows : []; }
  function renderScan() {
    var out = $('dsOut');
    if (!out) return;
    var t = api.t;
    $('dsLink').disabled = !lastText.trim() && !shared;
    if (!lastText.trim() && !shared) { out.innerHTML = ''; return; }
    loadShips().then(function () {
      var rows = scanNow(), from = !lastText.trim() && shared ? '<p class="ds-from">' + esc(t('share.from', api.when(shared.t), api.ago(shared.t))) + '</p>' : '';
      if (!rows.length) { out.innerHTML = from + '<p class="note">' + esc(t('ds.none')) + '</p>'; return; }
      var r = summarize(rows, shipOf), h = from + '<p class="ds-sum">' + esc(t('ds.sum', r.ships, r.grid, r.total - r.ships)) + '</p>';
      var w = ['cap', 'bubble', 'cyno', 'cov'].filter(function (k) { return r.watch[k]; });
      if (w.length) h += '<div class="ds-watch">' + w.map(function (k) { return '<span class="ds-w ds-' + k + '">' + esc(t('ds.w.' + k, r.watch[k])) + '</span>'; }).join('') + '</div>';
      if (r.groups.length) {
        var v = view();
        h += '<div class="ds-view" role="group">' + [['dist', t('ds.byDist')], ['hull', t('ds.byHull')]].map(function (o) {
          return '<button type="button" class="mbtn' + (v === o[0] ? ' on' : '') + '" data-dsv="' + o[0] + '" aria-pressed="' + (v === o[0]) + '">' + esc(o[1]) + '</button>';
        }).join('') + '</div>' + (v === 'dist' ? bandsHtml(r, t) : hullHtml(r, t));
      }
      if (r.other.length) {
        h += '<details class="ds-other"><summary>' + esc(t('ds.other', r.total - r.ships)) + '</summary><ul>' +
          r.other.slice(0, 40).map(function (o) { return '<li><span>' + esc(o.name) + '</span><b>' + o.n + '</b></li>'; }).join('') + '</ul></details>';
      }
      out.innerHTML = h;
    }, function () { out.innerHTML = '<p class="note">' + esc(t('ds.fail')) + '</p>'; });
  }

  function build() {
    var el = $('util'), t = api.t;
    el.innerHTML = '<nav class="util-nav" id="utilNav" role="tablist"></nav><div class="util-main" id="utilMain">' +
      '<section class="util-page" data-page="dscan"><div class="card util-own"><h2 class="util-h" id="dsH"></h2><div class="ds-wrap"><div class="ds-inp">' +
      '<textarea id="dsIn" class="intel-in" rows="3" spellcheck="false" autocomplete="off"></textarea>' +
      '<div class="actions intel-btns"><button type="button" id="dsClear"></button><button type="button" id="dsLink"></button></div><p class="note" id="dsLinkMsg" aria-live="polite"></p></div>' +
      '<div id="dsOut" class="ds-out"></div></div></div></section>' +
      '<section class="util-page" data-page="intel"></section><section class="util-page" data-page="pvp"></section><section class="util-page" data-page="pi"></section><section class="util-page" data-page="gank"></section><section class="util-page" data-page="wh"></section></div>';
    api.cards.forEach(function (c) {
      var box = el.querySelector('.util-page[data-page="' + c.page + '"]');
      if (box && c.el) { box.appendChild(c.el); c.el.open = true; c.el.classList.add('util-card'); }
    });
    if (root.WCPI) root.WCPI.init(api, el.querySelector('.util-page[data-page="pi"]'));   // PI profit page (app/pi.js)
    var inp = $('dsIn');
    inp.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        // a shared link pasted here opens what it carries
        var l = findLink(inp.value);
        if (l && inp.value.trim().length < l.token.length + 400) { inp.value = lastText = ''; openLink(l.kind, l.token); return; }
        lastText = inp.value; $('dsLinkMsg').textContent = ''; renderScan();
      }, 150);
    });
    $('dsClear').addEventListener('click', function () { inp.value = lastText = ''; shared = null; $('dsLinkMsg').textContent = ''; renderScan(); inp.focus(); });
    $('dsLink').addEventListener('click', function () {
      var btn = this;
      loadShips().then(function () {
        var rows = scanNow();
        if (!rows.length) return;
        var p = scanPayload(rows, shipOf);
        if (shared && !lastText.trim()) p.t = shared.t;   // passing on a scan keeps when it was made
        return pack(p).then(function (tok) { linkMade(btn, $('dsLinkMsg'), api.shareBase() + '#ds=' + tok); });
      });
    });
    $('dsOut').addEventListener('click', function (e) { var b = e.target.closest('[data-dsv]'); if (b) { api.save('dsView', b.dataset.dsv); renderScan(); } });
    $('utilNav').addEventListener('click', function (e) { var b = e.target.closest('[data-upage]'); if (b) go(b.dataset.upage); });
    // the moved windows stay open: their summary line is the page title here
    el.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('util-card') && !e.target.open) e.target.open = true; }, true);
    // gank check (app/gank.js): its own page, mounted once
    var gk = el.querySelector('.util-page[data-page="gank"]');
    if (root.WCGank && gk) root.WCGank.mount(gk, api);
    // wormhole reference (app/whref.js): its own page, mounted once
    var wr = el.querySelector('.util-page[data-page="wh"]');
    if (root.WCWhRef && wr) root.WCWhRef.mount(wr, api);
    built = true;
    setLang();
  }
  function go(p) {
    page = PAGES.indexOf(p) >= 0 && pageOk(p) ? p : 'dscan';
    api.save('utilPage', page);
    document.querySelectorAll('#util .util-page').forEach(function (s) {
      s.hidden = s.dataset.page !== page;
      s.id = 'upage-' + s.dataset.page;   // screen readers: each page is the panel of its tab
      s.setAttribute('role', 'tabpanel');
      s.setAttribute('aria-labelledby', 'utab-' + s.dataset.page);
    });
    document.querySelectorAll('#utilNav [data-upage]').forEach(function (b) { var on = b.dataset.upage === page; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    if (page === 'dscan' && $('dsIn') && !matchMedia('(pointer: coarse)').matches) $('dsIn').focus({ preventScroll: true });
    if (page === 'pi' && root.WCPI) root.WCPI.show();
    if (page === 'gank' && root.WCGank) root.WCGank.show();
    if (page === 'wh' && root.WCWhRef) root.WCWhRef.show();
    if (api.onPage) api.onPage(page);
    if (api.nav) api.nav();
  }
  function pageOk(p) {
    if (p === 'dscan') return true;
    if (p === 'pi') return !!root.WCPI;
    if (p === 'gank') return !!root.WCGank;
    if (p === 'wh') return !!root.WCWhRef;
    var c = api.cards.filter(function (x) { return x.page === p; })[0];
    return !!(c && c.el && !c.el.hidden);
  }
  function setLang() {
    if (!built) return;
    var t = api.t;
    $('utilNav').innerHTML = PAGES.map(function (p) {
      return '<button type="button" class="mnav-btn" role="tab" id="utab-' + p + '" aria-controls="upage-' + p + '" data-upage="' + p + '"' + (pageOk(p) ? '' : ' disabled') + '>' + esc(t('util.' + p)) + '</button>';
    }).join('');
    $('dsH').textContent = t('util.dscan');
    $('dsIn').placeholder = t('ds.ph');
    $('dsIn').setAttribute('aria-label', t('util.dscan'));
    $('dsClear').textContent = t('intel.clear');
    $('dsLink').textContent = t('linkCopy');
    $('dsLink').title = t('share.tip');
    renderScan();
    if (root.WCPI) root.WCPI.setLang();
    if (root.WCGank) root.WCGank.setLang();
    if (root.WCWhRef) root.WCWhRef.setLang();
    go(page);
  }
  // opt: {t, lang: () => code, num, load, save, loadScript, nav, onPage: (page) => void, cards: [{page, el}],
  //   shareBase: () => page address for links, copyLink(btn, url), when(ms), ago(ms) -> text, onLocal(payload)}
  function init(opt) {
    api = opt;
    page = String(api.load('utilPage', 'dscan'));
    build();
  }
  // a link was opened (page address or pasted): a d-scan shows here, a local list goes to the local intel window
  function openLink(kind, token) {
    return unpack(token).then(function (p) {
      if (kind === 'ds') {
        var rows = scanRows(p);
        if (!rows.length) throw new Error('empty');
        shared = { rows: rows, t: (+p.t || 0) * 1000 || Date.now() };
        lastText = '';
        if ($('dsIn')) $('dsIn').value = '';
        go('dscan');
        renderScan();
      } else if (api.onLocal) {
        go('intel');
        api.onLocal(p);
      }
    }).catch(function () {
      go(kind === 'ds' ? 'dscan' : 'intel');
      var m = kind === 'ds' ? $('dsLinkMsg') : null;
      if (m) m.textContent = api.t('share.bad');
    });
  }
  // the link is on the clipboard (or shown to copy by hand); long ones get a word about chat limits
  function linkMade(btn, msg, url) {
    api.copyLink(btn, url);
    if (msg) msg.textContent = url.length > 1900 ? api.t('share.long', api.num(url.length)) : api.t('share.done');
  }
  function show() { if (built) go(page); }
  function pageKey() { return page; }

  root.WCUtil = { init: init, show: show, setLang: setLang, go: go, pageKey: pageKey, parse: parse, summarize: summarize, distKm: distKm,
    pack: pack, unpack: unpack, findLink: findLink, openLink: openLink, linkMade: linkMade, scanPayload: scanPayload, scanRows: scanRows,
    isNavy: isNavy, metaOf: metaOf, metaTag: metaTag, metaWrap: metaWrap, brkOf: brkOf, brkRank: brkRank };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCUtil;
})(typeof window !== 'undefined' ? window : globalThis);
