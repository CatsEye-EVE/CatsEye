/* Appraisal (Market tab, and its own page catseye-eve.github.io/a/): paste a list of items, see what it is worth at a
   hub, what it reprocesses into, and the cheapest compressed ore that gives the minerals on it. The Industry tab has pages of
   its own for the last two (app/refine.js), which use the arithmetic and the prices here.
   Prices: Fuzzwork's hub summaries first, then the public ESI order books of the most valuable lines, which add the
   buy orders placed in other systems whose range reaches the hub. NPC prices come from data/npc.js, materials from
   data/reproc.js. Ordinary links carry their own data (WCUtil.pack). A public card sends a preview without notes.
   The arithmetic takes plain data, so tests run it without a browser. window.WCAppraisal / module.exports. */
(function (root) {
  'use strict';
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'], LI = {};
  LANGS.forEach(function (l, i) { LI[l] = i; });
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
  var HUBS = { jita: ['지타', 'Jita', 'Jita', 'ジタ'], amarr: ['아마르', 'Amarr', 'Amarr', 'アマー'], dodixie: ['도딕시', 'Dodixie', 'Dodixie', 'ドディクシー'],
    rens: ['렌스', 'Rens', 'Rens', 'レンス'], hek: ['헥', 'Hek', 'Hek', 'ヘク'] };
  var MARKETS = ['jita', 'amarr', 'dodixie', 'rens', 'hek', 'npc'], KINDS = ['ap', 'wtb', 'wts'], SIDES = ['buy', 'split', 'sell'], WAYS = ['now', 'top'];
  var PAY = ['fill', 'buy', 'split', 'sell'];                       // what a compressed ore is taken to cost
  var CLASSES = ['null', 'low', 'high', 'trig', 'r4', 'r8', 'r16', 'r32', 'r64', 'ice', 'other'], GRADES = [-50, 0, 5, 10, 15, 100];   // as tools/build_reproc.py
  // the best ore yield: a Tatara or Athanor with T2 rigs (53% base, 5.5% structure), every skill at V and a 4% implant
  var BEST = 0.53 * 1.055 * 1.15 * 1.1 * 1.1 * 1.04, YIELD = { 'null': BEST * 1.12, low: BEST * 1.06, high: BEST };
  // until 5.20.1 these three were rounded, and a kept setting still has the rounded one
  var ROUND = { 0.9063: 'null', 0.8577: 'low', 0.8092: 'high' };
  function oreYield(v) { return YIELD[ROUND[v]] || v; }
  function shown(v) { return String(Math.round(v * 1e4) / 1e4); }   // as the box shows it
  var TEXT_MAX = 200000, LINES_MAX = 3000, NOTE_MAX = 500, BOOKS_MAX = 100, N_MAX = 1e12;
  var ICON = 'https://images.evetech.net/types/';

  // ---------- reading a pasted list ----------
  // "1,234", "1.234", "1 234", "1'234", "1,000.00" -> whole number, or 0
  function count(s) {
    s = String(s == null ? '' : s).replace(/[\s\u00a0\u202f'\u2019]/g, '');
    if (!/^\d[\d.,]*$/.test(s)) return 0;
    var n = +s.replace(/[.,]\d{1,2}$/, '').replace(/[.,]/g, '');
    return n > 0 && n <= N_MAX ? n : 0;
  }
  function tidy(s) { return String(s).replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\*$/, '').trim(); }
  // one line -> [[type, count], ...], [] for a line that says nothing (an empty slot), null when not understood
  function readLine(raw, lookup) {
    var line = String(raw).replace(/[\u00a0\u202f]/g, ' ').trim(), m, t, k, n;
    m = /^\[([^,\]]+),[^\]]*\]$/.exec(line);                        // [Rifter, my fit]
    if (m && (t = lookup(tidy(m[1])))) return [[t, 1]];
    if (/^\[[^\]]*\]$/.test(line)) return [];                       // [Empty High slot]
    var cols = line.split('\t').map(tidy);
    if (cols.length > 1) {                                          // inventory, contract, multibuy: name, count, ...
      // no number is an assembled ship; a number that is no count (0, -5) is reported, not read as one
      if ((t = lookup(cols[0]))) return (n = count(cols[1])) || !/^[-\u2212]?\d[\d.,' ]*$/.test(cols[1]) ? [[t, n || 1]] : null;
      if ((n = count(cols[0])) && (t = lookup(cols[1]))) return [[t, n]];
      line = cols[0];
    }
    line = tidy(line).replace(/ \/offline$/i, '');
    if ((t = lookup(line))) return [[t, 1]];
    var w = line.split(' ');
    for (k = 1; k <= 4 && k < w.length; k++) {                      // name 5, name x5, name x 5, name 1 234
      n = count(w.slice(-k).join(' ').replace(/^[x\u00d7]\s?/i, ''));
      if (n && (t = lookup(w.slice(0, -k).join(' ').replace(/\s[x\u00d7]$/i, '')))) return [[t, n]];
    }
    for (k = 1; k <= 4 && k < w.length; k++) {                      // 5 name, 5x name, 5 x name, 1 234 name
      n = count(w.slice(0, k).join(' ').replace(/\s?[x\u00d7]$/i, ''));
      if (n && (t = lookup(w.slice(k).join(' ').replace(/^[x\u00d7]\s/i, '')))) return [[t, n]];
    }
    m = /^(.+?)\s*\(([\d.,' ]+)[^)]*\)$/.exec(line);                // name (5 Units)
    if (m && count(m[2]) && (t = lookup(m[1]))) return [[t, count(m[2])]];
    m = /([\d.,']+) x (.+)$/i.exec(line);                           // ... has looted 5 x name
    if (m && count(m[1]) && (t = lookup(m[2]))) return [[t, count(m[1])]];
    k = line.indexOf(', ');                                         // a fitted module and its charge
    if (k > 0 && (t = lookup(line.slice(0, k)))) {
      m = lookup(line.slice(k + 2));
      return m ? [[t, 1], [m, 1]] : null;
    }
    return null;
  }
  // -> {rows: [{type, n}] in the order pasted, fails: [line]}
  function parse(text, lookup) {
    var rows = [], fails = [];
    String(text || '').slice(0, TEXT_MAX).split(/\r?\n/).slice(0, LINES_MAX).forEach(function (raw) {
      if (!raw.trim()) return;
      var got = readLine(raw, lookup);
      if (!got) fails.push(raw.trim().slice(0, 120));
      else got.forEach(function (x) { rows.push({ type: x[0], n: x[1] }); });
    });
    return { rows: rows, fails: fails };
  }
  function merge(rows) {
    var at = {}, out = [];
    rows.forEach(function (r) {
      if (at[r.type]) at[r.type].n += r.n; else out.push(at[r.type] = { type: r.type, n: r.n });
    });
    return out;
  }

  // ---------- prices ----------
  function finite(v) { return typeof v === 'number' && isFinite(v); }
  // mean price of the best 5% of the units; list: [{p, q}] best first (Fuzzwork's percentile)
  function best5(list) {
    var all = list.reduce(function (s, x) { return s + x.q; }, 0), left = Math.max(1, all * 0.05), need = left, isk = 0;
    for (var k = 0; k < list.length && left > 0; k++) { var take = Math.min(left, list[k].q); isk += take * list[k].p; left -= take; }
    return all ? isk / (need - Math.max(0, left)) : null;
  }
  // can a buy order be filled at the station? hub: {station, system}, jumps: {systemId: jumps} inside the hub's region
  function reaches(o, hub, jumps) {
    if (o.location_id === hub.station) return true;
    var r = o.range, d = o.system_id === hub.system ? 0 : jumps && jumps[o.system_id];
    if (r === 'region') return true;
    if (r === 'solarsystem') return d === 0;
    return d != null && +r >= d;                                    // 'station' is NaN: only its own
  }
  // ESI order rows of one type -> {buy, sell, buy5, sell5, sells: [{p, q}]}; hub null: one market for everyone (PLEX)
  function bookOf(rows, hub, jumps) {
    var sells = [], buys = [];
    (rows || []).forEach(function (o) {
      if (!(o.volume_remain > 0) || !(o.price > 0)) return;
      if (o.is_buy_order) { if (!hub || reaches(o, hub, jumps)) buys.push({ p: o.price, q: o.volume_remain }); }
      else if (!hub || o.location_id === hub.station) sells.push({ p: o.price, q: o.volume_remain });
    });
    sells.sort(function (a, b) { return a.p - b.p; });
    buys.sort(function (a, b) { return b.p - a.p; });
    return { buy: buys.length ? buys[0].p : null, sell: sells.length ? sells[0].p : null, buy5: best5(buys), sell5: best5(sells), sells: sells };
  }
  // what n units cost out of the sell orders -> {isk, short: units nobody sells}
  function fill(sells, n) {
    var left = n, isk = 0;
    for (var k = 0; k < sells.length && left > 0; k++) { var take = Math.min(left, sells[k].q); isk += take * sells[k].p; left -= take; }
    return { isk: isk, short: left };
  }
  // unit price of one side; split needs both sides
  function unit(q, side, way) {
    if (!q) return null;
    var b = way === 'top' ? q.buy5 : q.buy, s = way === 'top' ? q.sell5 : q.sell;
    var v = side === 'buy' ? b : side === 'sell' ? s : b > 0 && s > 0 ? (b + s) / 2 : null;
    return finite(v) && v > 0 ? v : null;
  }
  // -> {buy, split, sell: {isk, missing: [type]}, m3, noVol: [type]}
  function totals(rows, quotes, way, vol) {
    var out = { m3: 0, noVol: [] };
    SIDES.forEach(function (side) {
      var x = out[side] = { isk: 0, missing: [] };
      rows.forEach(function (r) {
        var u = unit(quotes[r.type], side, way);
        if (u == null) { if (x.missing.indexOf(r.type) < 0) x.missing.push(r.type); } else x.isk += u * r.n;
      });
    });
    rows.forEach(function (r) { var v = vol(r.type); if (v > 0) out.m3 += v * r.n; else if (out.noVol.indexOf(r.type) < 0) out.noVol.push(r.type); });
    return out;
  }
  // The last traded day's average against the market page's 30-day median.
  function trend(hist, now) {
    var Mkt = typeof module !== 'undefined' && module.exports ? require('./mkt.js') : root.WCMkt;
    var s = Mkt.summary(hist, now);
    return s && s.days30 >= 5 && s.mid30 > 0 ? s.avg / s.mid30 - 1 : null;
  }

  // ---------- reprocessing ----------
  // D: data/reproc.js. eff: {ore, gas, scrap}, or of(type, kind) for a yield of each item's own. What cannot be reprocessed, and units short of a batch, stay as they are.
  function reprocess(rows, D, eff) {
    var out = {}, order = [], kept = [], rate = [eff.scrap, eff.ore, eff.gas];
    var add = function (type, n) { if (!(n > 0)) return; if (out[type] == null) { out[type] = 0; order.push(+type); } out[type] += n; };
    merge(rows).forEach(function (r) {
      var m = D.m[r.type];
      if (!m) { add(r.type, r.n); kept.push(r.type); return; }
      var batches = Math.floor(r.n / m[0]), y = eff.of ? eff.of(r.type, m[1]) : rate[m[1]];
      for (var k = 2; k < m.length; k += 2) add(m[k], Math.floor(batches * m[k + 1] * y + 1e-6));
      add(r.type, r.n - batches * m[0]);
    });
    return { rows: order.map(function (t) { return { type: t, n: out[t] }; }), kept: kept };
  }

  // ---------- compressed ore for a list of minerals ----------
  // Least cost c·x with A x >= b, x >= 0, every c >= 0: the simplex method on the dual (max b·y, A'y <= c), where y = 0 is
  // a start; x is read off the slack columns. A[i][j]: what one unit of j gives of i. null: some row cannot be met.
  function cheapest(A, b, c) {
    var m = b.length, n = c.length, w = m + n + 1, T = [], j, i, k;
    for (j = 0; j < n; j++) {
      var row = new Float64Array(w);
      for (i = 0; i < m; i++) row[i] = A[i][j];
      row[m + j] = 1; row[w - 1] = c[j];
      T.push(row);
    }
    var z = new Float64Array(w);
    for (i = 0; i < m; i++) z[i] = -b[i];
    for (var step = 0; step < 5000; step++) {
      var col = -1, low = -1e-9;
      // after many steps take the first column instead of the steepest: it cannot go round in circles (Bland)
      for (k = 0; k < w - 1; k++) if (z[k] < low) { col = k; if (step > 500) break; low = z[k]; }
      if (col < 0) return Array.prototype.slice.call(z, m, m + n);
      var piv = -1, best = Infinity;
      for (j = 0; j < n; j++) if (T[j][col] > 1e-12) { var q = T[j][w - 1] / T[j][col]; if (q < best - 1e-15) { best = q; piv = j; } }
      if (piv < 0) return null;
      var p = T[piv], f = p[col];
      for (k = 0; k < w; k++) p[k] /= f;
      for (j = 0; j <= n; j++) {
        var r = j < n ? T[j] : z;
        if (r === p || !r[col]) continue;
        for (k = 0, f = r[col]; k < w; k++) r[k] -= f * p[k];
      }
    }
    return null;
  }
  // rows: the list; D: data/reproc.js; opt: {eff: one yield or eff(type), fee(type): tax in ISK on reprocessing one lot, classes: [index], grades: [-50, 0, 5, 10, 15, 100], minerals: may buy the minerals
  // themselves, cost(type) -> ISK per unit or null, vol(type) -> m3, ship: ISK per m3, coll: share of the cost}
  // -> {buy: [{type, n}], over: [{type, n}], ignored: [{type, n}], unmet: [type]}
  function plan(rows, D, opt) {
    var made = {}, all = {}, list = [];
    D.o.forEach(function (o) {
      var m = D.m[o[0]], k;
      for (k = 2; k < m.length; k += 2) all[m[k]] = 1;
      if (opt.classes.indexOf(o[1]) < 0 || opt.grades.indexOf(o[2]) < 0) return;
      var u = opt.cost(o[0]);
      if (!(u > 0)) return;
      var give = {}, y = typeof opt.eff === 'function' ? opt.eff(o[0]) : opt.eff;
      for (k = 2; k < m.length; k += 2) { give[m[k]] = m[k + 1] * y; made[m[k]] = 1; }
      list.push({ type: o[0], lot: m[0], give: give, isk: u, fee: opt.fee ? opt.fee(o[0]) : 0 });
    });
    var need = [], ignored = [], unmet = [];
    merge(rows).forEach(function (r) {
      if (!all[r.type]) { ignored.push(r); return; }
      var u = opt.minerals ? opt.cost(r.type) : null, give = {};
      if (u > 0) { give[r.type] = 1; made[r.type] = 1; list.push({ type: r.type, lot: 1, give: give, isk: u }); }
      if (made[r.type]) need.push(r); else unmet.push(r.type);
    });
    var out = { buy: [], over: [], ignored: ignored, unmet: unmet };
    if (!need.length) return out;
    list = list.filter(function (x) { return need.some(function (r) { return x.give[r.type] > 0; }); });
    list.forEach(function (x) { x.lotIsk = x.lot * (x.isk * (1 + (opt.coll || 0)) + (opt.ship || 0) * (opt.vol(x.type) || 0)) + (x.fee || 0); });
    var x = cheapest(need.map(function (r) { return list.map(function (o) { return (o.give[r.type] || 0) / r.n; }); }), need.map(function () { return 1; }),
      list.map(function (o) { return o.lotIsk; }));
    if (!x) { out.unmet = unmet.concat(need.map(function (r) { return r.type; })); return out; }
    var used = list.map(function (o, i) { return { o: o, k: Math.ceil(x[i] - 1e-7) }; }).filter(function (u) { return u.k > 0; });
    // the game rounds down for each ore on its own
    var got = function (type) { return used.reduce(function (s, u) { return s + Math.floor((u.o.give[type] || 0) * u.k + 1e-6); }, 0); };
    var lacks = function (r) { return got(r.type) < r.n; }, enough = function () { return !need.some(lacks); };
    // that rounding can leave a mineral a few units short: another batch of the ore that gives it for the least
    for (var miss, turn = 0; (miss = need.filter(lacks)[0]) && turn < 1000; turn++) {
      used.filter(function (u) { return u.o.give[miss.type] > 0; }).sort(function (a, b) { return a.o.lotIsk / a.o.give[miss.type] - b.o.lotIsk / b.o.give[miss.type]; })[0].k++;
    }
    // whole batches round up; take back what is not needed, dearest first
    used.sort(function (a, b) { return b.o.lotIsk - a.o.lotIsk; }).forEach(function (u) {
      while (u.k > 0) { u.k--; if (!enough()) { u.k++; break; } }
    });
    out.buy = used.filter(function (u) { return u.k > 0; }).map(function (u) { return { type: u.o.type, n: u.k * u.o.lot }; });
    var side = {};
    used.forEach(function (u) { Object.keys(u.o.give).forEach(function (t) { side[t] = 1; }); });
    Object.keys(side).forEach(function (t) {
      var want = need.filter(function (r) { return r.type === +t; })[0], n = got(+t) - (want ? want.n : 0);
      if (n > 0) out.over.push({ type: +t, n: n });
    });
    return out;
  }

  // ---------- links ----------
  // t: price time in seconds (creation time on older links), u: up to 20 unread examples.
  // Keep the full count and unfinished checks when a recipient shares the result again.
  function payload(c, exact) {
    var z = function (v) { return v > 0 ? (exact ? v : Math.round(v * 100) / 100) : 0; };
    var partial = c.shared ? c.partial : !c.pricedAt || (c.books && (c.books.done !== c.books.all || c.books.failed));
    return { k: 'ap', v: 1, t: Math.round((c.pricedAt || c.at) / 1000), h: c.hub, d: c.kind, b: c.side, x: c.way, p: c.pct, c: c.note || undefined,
      i: c.rows.map(function (r) { var q = c.quotes[r.type] || {}; return [r.type, r.n, z(q.buy), z(q.sell), z(q.buy5), z(q.sell5)]; }),
      u: c.fails.length ? c.fails.slice(0, 20) : undefined, unread: c.unread || (c.fails.length > 20 ? c.fails.length : undefined),
      partial: partial ? true : undefined };
  }
  // a link's content, checked piece by piece; throws on junk
  function fromPayload(p) {
    var pick = function (v, list) { return list.indexOf(v) >= 0 ? v : list[0]; };
    if (!p || p.k !== 'ap' || !Array.isArray(p.i) || !p.i.length || p.i.length > LINES_MAX) throw new Error('appraisal');
    var at = +p.t * 1000, quotes = {}, rows = p.i.map(function (x) {
      if (!Array.isArray(x) || !Number.isSafeInteger(x[0]) || x[0] <= 0 || !Number.isSafeInteger(x[1]) || x[1] <= 0 || x[1] > N_MAX) throw new Error('row');
      var v = [2, 3, 4, 5].map(function (k) { return finite(x[k]) && x[k] > 0 && x[k] < 1e15 ? x[k] : null; });
      quotes[x[0]] = { buy: v[0], sell: v[1], buy5: v[2], sell5: v[3] };
      return { type: x[0], n: x[1] };
    });
    var fails = Array.isArray(p.u) ? p.u.filter(function (s) { return typeof s === 'string'; }).slice(0, 20).map(function (s) { return s.slice(0, 120); }) : [];
    return { at: at > 0 && at < 8.64e15 ? at : Date.now(), hub: pick(p.h, MARKETS), kind: pick(p.d, KINDS), side: pick(p.b, SIDES), way: pick(p.x, WAYS),
      pct: percent(p.p), note: typeof p.c === 'string' ? p.c.slice(0, NOTE_MAX) : '', rows: rows, quotes: quotes, trends: {}, shared: true,
      fails: fails, partial: p.partial === true,
      unread: Number.isSafeInteger(p.unread) && p.unread > fails.length && p.unread <= LINES_MAX ? p.unread : 0 };
  }
  function percent(v) { v = +v; return finite(v) && v >= 1 && v <= 200 ? Math.round(v * 100) / 100 : 100; }
  function share(v, def) { v = +v; return finite(v) && v > 0 && v <= 1 ? v : def; }

  // ---------- page ----------
  var api = null, el = null, cfg = null, cur = null, job = 0, busy = '', note = '', names = null, namesFor = '', tab = 'list', single = false, sort = { k: '', dir: 1 };
  var linkNote = '', held = false, re = null, ore = null, oreTab = 'buy', oreJob = 0, reJob = 0;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function t() { return api.t.apply(null, arguments); }
  var NF = {};
  function nf(v, d) { var l = LOCALE[api.lang()] || 'en-US', k = l + d; return (NF[k] || (NF[k] = new Intl.NumberFormat(l, { maximumFractionDigits: d }))).format(v); }
  function few(n) { return n === 1 ? 1 : nf(n, 0); }   // t() has a form of its own for exactly 1
  function isk(v) { return v == null || !isFinite(v) ? '–' : nf(v, Math.abs(v) >= 1e6 ? 0 : 2); }
  function pct(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + nf(Math.abs(v) * 100, 1) + '%'; }
  function marketName(k) { return k === 'npc' ? 'NPC' : HUBS[k][LI[api.lang()]] || HUBS[k][1]; }
  function nameLang() { return api.nameLang && api.nameLang() || api.lang(); }

  function ask(src, has) { return has() ? Promise.resolve() : api.loadScript(src).then(function () { if (!has()) throw new Error(src); }); }
  // item names in English, the screen language and the chosen name language
  function items() {
    var need = [api.lang(), nameLang()].filter(function (l, i, a) { return l !== 'en' && LI[l] != null && a.indexOf(l) === i; }), key = need.join();
    if (names && namesFor === key) return Promise.resolve();
    return ask('data/items.js', function () { return root.WC_ITEMS; }).then(function () {
      return Promise.all(need.map(function (l) { return ask('data/items_' + l + '.js', function () { return (root.WC_ITEMS_N || {})[l]; }); }));
    }).then(function () {
      var I = root.WC_ITEMS, N = root.WC_ITEMS_N || {}, idx = Object.create(null);
      if (!I._k) { I._k = {}; I.t.forEach(function (r, k) { I._k[r[0]] = k; }); }
      Object.keys(N).forEach(function (l) { N[l].forEach(function (n, k) { if (n) idx[tidy(n).toLowerCase()] = I.t[k][0]; }); });
      I.n.forEach(function (n, k) { idx[tidy(n).toLowerCase()] = I.t[k][0]; });
      names = idx; namesFor = key;
    });
  }
  function lookup(name) { return names[tidy(name).toLowerCase()] || 0; }
  function typeName(type, lang) {
    var I = root.WC_ITEMS, k = I && I._k ? I._k[type] : null, N = (root.WC_ITEMS_N || {})[lang || nameLang()];
    return k == null ? '#' + type : N && N[k] || I.n[k];
  }
  function volume(type) { var I = root.WC_ITEMS, k = I && I._k ? I._k[type] : null; return k == null ? null : I.t[k][2] || null; }
  function materials() { return ask('data/reproc.js', function () { return root.WC_REPROC; }).then(function () { return root.WC_REPROC; }); }

  // summaries for every type at once
  function summary(market, types) {
    var out = {};
    if (market === 'npc') return ask('data/npc.js', function () { return root.WC_NPC; }).then(function () {
      types.forEach(function (x) { var p = root.WC_NPC.p[x]; if (p) out[x] = { sell: p[0] || null, buy: p[1] || null, sell5: p[2] || null, buy5: p[3] || null }; });
      Object.defineProperty(out, 'at', { value: root.WC_NPC.at * 1000 });
      return out;
    });
    var Mkt = root.WCMkt;
    return Mkt.stationPrices(Mkt.hub(market).station, types).then(function (r) {
      types.forEach(function (x) { if (r[x]) out[x] = { sell: r[x].sell, buy: r[x].buy, sell5: r[x].sell5, buy5: r[x].buy5 }; });
      Object.defineProperty(out, 'at', { value: r.at });
      return out;
    });
  }
  // the order book of one type, with the buy orders whose range reaches the hub
  function book(market, type) {
    var Mkt = root.WCMkt, h = Mkt.hub(market), all = Mkt.globalRegion(type);
    return materials().then(function (D) {
      return Mkt.orders(all || h.region, type, { background: true }).then(function (rows) {
        var b = bookOf(rows, all ? null : h, D.j[h.system]);
        if (rows && rows.at > 0) b.at = rows.at;
        return b;
      });
    });
  }
  // summaries, then books and 30-day trends (into.trends) for the most valuable lines. step() after each change; alive() ends the job
  function price(market, rows, into, alive, step) {
    var types = merge(rows).map(function (r) { return r.type; });
    return summary(market, types).then(function (q) {
      if (!alive()) return;
      Object.keys(q).forEach(function (x) { into.quotes[x] = q[x]; });
      into.pricedAt = q.at || Date.now();
      step();
      if (market === 'npc') return;
      var worth = {};
      merge(rows).forEach(function (r) { var x = q[r.type] || {}; worth[r.type] = x.sell || x.buy ? (x.sell || x.buy) * r.n : Infinity; });
      var top = types.slice().sort(function (a, b) { return worth[b] - worth[a]; }).slice(0, BOOKS_MAX);
      into.books = { done: 0, all: top.length, failed: 0, of: types.length };
      return Promise.all(top.map(function (type) {
        var hist = into.trends && root.WCMkt.historyAt(root.WCMkt.hub(market), type, { background: true }).then(function (h) { if (alive()) { into.trends[type] = trend(h); step(); } }, function () { /* no trend */ });
        var b = book(market, type).then(function (x) {
          if (!alive() || !(x.buy || x.sell)) return;
          into.quotes[type] = x;
          if (x.at) into.pricedAt = Math.min(into.pricedAt, x.at);
        }, function () { into.books.failed++; })
          .then(function () { into.books.done++; if (alive()) step(); });
        return Promise.all([hist, b]);
      }));
    });
  }

  // the cheapest compressed ore for the rows, at what the sell orders really cost. o: {eff, fee, classes, grades, minerals} as for
  // plan(), with fee(type, lots) for the final stack (null if unknown), pay: PAY, ship: ISK per m3, coll: %. -> {buy, over, ignored, unmet, short: [type nobody sells enough of], isk, ship,
  // coll, tax, all, m3, quotes, market, direct: the same for buying the minerals themselves, or null}; null when alive() ended it
  function findOre(list, market, o, alive) {
    var books = {};
    return materials().then(function (D) {
      var rows = merge(list), types = D.o.map(function (x) { return x[0]; }), made = {};
      D.o.forEach(function (x) { for (var m = D.m[x[0]], k = 2; k < m.length; k += 2) made[m[k]] = 1; });
      return summary(market, types.concat(Object.keys(made).map(Number), rows.map(function (r) { return r.type; }))).then(function (q) {
        var paid = {}, best = null, at = q.at || Date.now();
        // what the units bought last time really cost out of the sell orders; the best price until then
        var cost = function (type) { return o.pay !== 'fill' ? unit(q[type], o.pay, 'now') : paid[type] || unit(q[type], 'sell', 'now'); };
        var opt = { eff: o.eff, fee: o.fee, classes: o.classes, grades: o.grades, minerals: o.minerals, cost: cost, vol: volume, ship: o.ship, coll: o.coll / 100 };
        var bill = function (buy) {
          var r = { isk: 0, m3: 0, tax: 0, short: [], unread: [] };
          buy.forEach(function (x) {
            var f = o.pay === 'fill' && books[x.type] ? fill(books[x.type].sells, x.n) : { isk: cost(x.type) * x.n, short: 0 };
            r.isk += f.isk; r.m3 += (volume(x.type) || 0) * x.n;
            if (o.fee && D.m[x.type]) {
              var fee = o.fee(x.type, x.n / D.m[x.type][0]);
              if (fee == null) r.noTax = true; else r.tax += fee;
            }
            if (o.pay === 'fill' && !books[x.type]) r.unread.push(x.type);
            if (f.short > 0) r.short.push(x.type);
          });
          r.ship = r.m3 * o.ship; r.coll = r.isk * o.coll / 100; r.all = r.isk + r.ship + r.coll + r.tax;
          return r;
        };
        var read = function (buy) {
          return Promise.all(buy.filter(function (x) { return !books[x.type]; }).map(function (x) {
            return book(market, x.type).then(function (b) {
              books[x.type] = b;
              if (b.at) at = Math.min(at, b.at);
            }, function () { /* the summary price stays */ });
          }));
        };
        var round = function (left) {
          var p = plan(rows, D, opt);
          if (o.pay !== 'fill') { best = { p: p, b: bill(p.buy) }; return null; }
          return read(p.buy).then(function () {
            if (!alive()) return null;
            var b = bill(p.buy), better = !best || b.short.length < best.b.short.length || (b.short.length === best.b.short.length && b.all < best.b.all - 0.01), moved = false;
            if (better) best = { p: p, b: b };
            p.buy.forEach(function (x) {
              if (!books[x.type]) return;
              var f = fill(books[x.type].sells, x.n), got = x.n - f.short, u = f.short ? (got > 0 ? f.isk / got : unit(q[x.type], 'sell', 'now') || 1) * (1 + 10 * f.short / x.n) : f.isk / x.n;
              if (Math.abs(u / cost(x.type) - 1) > 1e-4) moved = true;
              paid[x.type] = u;
            });
            return moved && left > 0 ? round(left - 1) : null;
          });
        };
        var want = rows.filter(function (r) { return made[r.type]; });
        return Promise.resolve(round(6)).then(function () { return alive() && o.pay === 'fill' ? read(want) : null; }).then(function () {
          if (!alive()) return null;
          var p = best.p, b = best.b, known = want.length && want.every(function (r) { return cost(r.type) > 0; });
          var direct = known ? bill(want) : null;
          b.failed = new Set(b.unread.concat(direct ? direct.unread : [])).size;
          return Object.assign(b, p, { quotes: q, market: market, direct: direct, at: at });
        });
      });
    });
  }

  // ---------- settings ----------
  // until 5.19.4 there were four grades, the half yields under +0% and the double ones under +15%: a kept list of all four
  // meant every ore, and still does. six: the list was made with the six of today
  function gradesOf(s) {
    var v = s && s.grd;
    if (!Array.isArray(v) || (!s.six && [0, 5, 10, 15].every(function (g) { return v.indexOf(g) >= 0; }))) return GRADES.slice();
    return v.filter(function (g, i) { return GRADES.indexOf(g) >= 0 && v.indexOf(g) === i; });
  }
  function loadCfg() {
    var s = api.load('apCfg', null) || {}, pick = function (v, list) { return list.indexOf(v) >= 0 ? v : list[0]; };
    if (typeof s !== 'object') s = {};
    var nums = function (v, all) { return Array.isArray(v) ? v.filter(function (x, i) { return all.indexOf(x) >= 0 && v.indexOf(x) === i; }) : all.slice(); };
    cfg = { hub: pick(s.hub, MARKETS), kind: pick(s.kind, KINDS), side: s.side === undefined ? 'split' : pick(s.side, SIDES), way: pick(s.way, WAYS), pct: percent(s.pct),
      merge: s.merge !== false, ore: oreYield(share(s.ore, YIELD['null'])), gas: share(s.gas, 0.95), scrap: share(s.scrap, 0.55), pay: pick(s.pay, PAY),
      ship: s.ship > 0 && s.ship < 1e9 ? +s.ship : 0, coll: s.coll > 0 && s.coll <= 100 ? +s.coll : 0,
      cls: nums(s.cls, CLASSES.map(function (_, i) { return i; })), grd: gradesOf(s), six: 1, min: s.min === true };
  }
  function keep() { api.save('apCfg', cfg); }
  function decimal(s) { var v = +String(s).replace(/\s/g, '').replace(',', '.'); return finite(v) && v >= 0 ? v : NaN; }

  // ---------- markup ----------
  function field(id, label, inner) { return '<label class="gk-cargo" for="' + id + '"><span data-ap="' + label + '"></span>' + inner + '</label>'; }
  function select(id, label, keys, pre) {
    return field(id, label, '<select id="' + id + '">' + keys.map(function (k) { return '<option value="' + k + '"' + (pre ? ' data-ap="' + pre + k + '"' : '') + '></option>'; }).join('') + '</select>');
  }
  function markup() {
    return '<div class="card util-own"><div class="ds-head"><h2 class="util-h" id="apH"></h2><a class="mbtn ds-page" id="apPage" target="_blank" rel="noopener" hidden></a></div><div class="ds-wrap gk-wrap ap-wrap"><div class="ds-inp ap-inp">' +
      '<textarea id="apIn" class="intel-in" rows="8" spellcheck="false" autocomplete="off" maxlength="' + TEXT_MAX + '"></textarea>' +
      select('apKind', 'ap.kind', KINDS, 'ap.kind.') + select('apHub', 'mkt.hub', MARKETS) + select('apSide', 'ap.side', SIDES, 'ap.side.') + select('apWay', 'ap.way', WAYS, 'ap.way.') +
      '<details class="tip" id="apMore"><summary data-ap="ap.more"></summary>' +
      field('apPct', 'ap.pct', '<input id="apPct" type="text" inputmode="decimal" autocomplete="off">') +
      '<input id="apRange" class="ap-range" type="range" min="1" max="200" step="1">' +
      '<label class="ht-f" for="apNote" data-ap="ap.note"></label><textarea id="apNote" class="intel-in ap-note" rows="2" maxlength="' + NOTE_MAX + '"></textarea>' +
      '<label class="check"><input id="apMerge" type="checkbox"><span data-ap="ap.merge"></span></label></details>' +
      '<div class="actions intel-btns"><button type="button" class="mbtn btn-do" id="apRun"></button><button type="button" id="apClear" data-ap="intel.clear"></button></div>' +
      '<p class="note" id="apSay" role="status"></p><p class="note" id="apWhat"></p></div>' +
      '<div><div id="apOut" class="ds-out"></div></div></div></div>';
  }
  function texts() {
    el.querySelectorAll('[data-ap]').forEach(function (n) { n.textContent = t(n.dataset.ap); });
    $('apHub').querySelectorAll('option').forEach(function (o) { o.textContent = o.value === 'npc' ? t('ap.npc') : marketName(o.value); });
    var name = t('util.ap');
    $('apH').textContent = name; $('apRun').textContent = t('ap.run');
    $('apIn').placeholder = t('ap.ph'); $('apIn').setAttribute('aria-label', name); $('apRange').setAttribute('aria-label', t('ap.pct'));
    var page = api.toolPage ? api.toolPage('ap') : '';
    $('apPage').hidden = !page;
    if (page) { $('apPage').href = page; $('apPage').textContent = t('dp.own') + ' ↗'; $('apPage').title = t('dp.ownTip'); }
    about();
  }
  function about() { $('apWhat').textContent = (cfg.hub === 'npc' ? t('ap.aboutNpc') : t('ap.about', marketName(cfg.hub))); }
  function fillIn() {
    $('apKind').value = cfg.kind; $('apHub').value = cfg.hub; $('apSide').value = cfg.side; $('apWay').value = cfg.way;
    $('apPct').value = String(cfg.pct); $('apRange').value = String(cfg.pct); $('apMerge').checked = cfg.merge;
  }
  function say(key) {
    linkNote = ''; note = key || ''; $('apSay').textContent = note ? t(note) : ''; }

  // ---------- results ----------
  function rowsOf(c) { return c.merge ? merge(c.rows) : c.rows; }
  function sideName(c) { return t('ap.side.' + c.side) + (c.way === 'top' ? ' · ' + t('ap.way.top') : '') + (c.pct !== 100 ? ' · ' + nf(c.pct, 2) + '%' : ''); }
  function list(types) { return types.slice(0, 5).map(function (x) { return typeName(x); }).join(', ') + (types.length > 5 ? ' ' + t('ap.andMore', nf(types.length - 5, 0)) : ''); }
  function th(key, label, num, sorted) {
    var on = sorted && sort.k === key;
    return '<th' + (num ? ' class="cnum"' : '') + (on ? ' aria-sort="' + (sort.dir > 0 ? 'ascending' : 'descending') + '"' : '') + '>' +
      (sorted ? '<button type="button" class="sortbtn' + (on ? ' on' : '') + '" data-apsort="' + key + '">' + esc(label) + (on ? (sort.dir > 0 ? ' ▲' : ' ▼') : '') + '</button>' : esc(label)) + '</th>';
  }
  function table(rows, c, id) {
    var val = { item: function (r) { return typeName(r.type).toLowerCase(); }, n: function (r) { return r.n; }, vol: function (r) { return (volume(r.type) || 0) * (single ? 1 : r.n); },
      buy: function (r) { var u = unit(c.quotes[r.type], 'buy', c.way); return u == null ? -1 : u * (single ? 1 : r.n); }, sell: function (r) { var u = unit(c.quotes[r.type], 'sell', c.way); return u == null ? -1 : u * (single ? 1 : r.n); },
      chg: function (r) { var v = c.trends[r.type]; return v == null ? -Infinity : v; } }, f = val[sort.k];
    if (f) rows = rows.slice().sort(function (a, b) { var x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
    var L = { n: t('ap.n'), vol: 'm³', buy: t('mkt.buy'), sell: t('mkt.sell'), chg: t('ap.chg') };
    var cell = function (k, html, cls) { return '<td class="cnum' + (cls ? ' ' + cls : '') + '" data-l="' + esc(L[k]) + '">' + html + '</td>'; };
    return '<div class="ap-bar"><div class="ch-seg ap-seg" role="group" aria-label="' + esc(t('ap.show')) + '"><button type="button" data-apunit="0" aria-pressed="' + !single + '">' + esc(t('ap.total')) + '</button><button type="button" data-apunit="1" aria-pressed="' + single + '">' +
      esc(t('ap.each')) + '</button></div><button type="button" class="mbtn" data-apcopy="' + id + '">' + esc(t('ap.copyList')) + '</button></div>' +
      '<div class="mscroll"><table class="mtable mc ap-t"><thead><tr>' + th('item', t('ap.item'), false, true) + th('n', L.n, true, true) + th('vol', L.vol, true, true) + th('buy', L.buy, true, true) + th('sell', L.sell, true, true) +
      '<th class="cnum" title="' + esc(t('ap.chgTip')) + '">' + th('chg', L.chg, true, true).replace(/^<th[^>]*>|<\/th>$/g, '') + '</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var q = c.quotes[r.type], b = unit(q, 'buy', c.way), s = unit(q, 'sell', c.way), v = volume(r.type), k = single ? 1 : r.n, x = c.trends[r.type], nm = esc(typeName(r.type));
        var pic = '<img src="' + ICON + (+r.type) + '/icon?size=32" alt="" width="24" height="24" loading="lazy">';
        return '<tr><td class="cname">' + (api.openItem ? '<button type="button" class="link icl" data-apitem="' + (+r.type) + '" title="' + esc(t('ap.openItem')) + '">' + pic + '<span>' + nm + '</span></button>' : '<span class="icl">' + pic + '<span>' + nm + '</span></span>') + '</td>' +
          cell('n', nf(r.n, 0)) + cell('vol', v ? nf(v * k, 2) : '–') + cell('buy', isk(b == null ? null : b * k)) + cell('sell', isk(s == null ? null : s * k)) +
          cell('chg', x == null ? '–' : pct(x), x > 0.0005 ? 'up' : x < -0.0005 ? 'down' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function dl(pairs) { return '<dl class="ht-dl">' + pairs.filter(Boolean).map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>'; }
  // a side's total; without any price it is unknown, not 0, and with some missing it says how many
  function sideSum(x, all) {
    var gone = x.missing.length;
    return gone >= all ? '–' : isk(x.isk) + (gone && !busy ? ' (' + t('ap.part', few(gone)) + ')' : '');
  }
  function head(c) {
    var s = totals(rowsOf(c), c.quotes, c.way, volume), main = s[c.side], k = c.pct / 100, all = merge(c.rows).length;
    var warn = [];
    if (c.partial) warn.push('<p class="ap-warn" role="alert">' + esc(t('ap.partial')) + '</p>');
    if (c.fails.length) warn.push('<div class="ap-warn" role="alert"><b>' + esc(t('ap.fails', few(c.unread || c.fails.length))) + '</b><ul>' + c.fails.slice(0, 20).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>');
    else if (c.unread) warn.push('<p class="ap-warn" role="alert">' + esc(t('ap.fails', few(c.unread))) + '</p>');
    if (main.missing.length && !busy) warn.push('<p class="note ap-miss">' + esc(t('ap.missing', few(main.missing.length), list(main.missing))) + '</p>');
    if (s.noVol.length) warn.push('<p class="note">' + esc(t('ap.noVol', list(s.noVol))) + '</p>');
    var state = c.shared ? t('ap.sharedAt', api.when(c.at)) : c.hub === 'npc' ? t('ap.npcAt', c.pricedAt ? api.when(c.pricedAt) : '–') :
      c.books && c.books.done < c.books.all ? t('ap.checking', nf(c.books.done, 0), nf(c.books.all, 0)) :
      c.books ? t('ap.checked', api.when(c.pricedAt)) + (c.books.of > c.books.all ? ' ' + t('ap.checkedTop', nf(c.books.all, 0)) : '') + (c.books.failed ? ' ' + t('ap.checkFail', nf(c.books.failed, 0)) : '') : t('loadingShort');
    var ready = !busy && (c.shared ? !c.partial : c.pricedAt && (!c.books || (c.books.done === c.books.all && !c.books.failed)));
    return '<div class="ap-head"><span class="ap-kind">' + esc(t('ap.kind.' + c.kind) + ' · ' + marketName(c.hub) + ' · ' + sideName(c)) + '</span>' +
      '<strong class="ap-sum">' + (main.missing.length >= all ? '–' : esc(isk(main.isk * k)) + ' <small>ISK</small>') + '</strong>' +
      (c.note ? '<p class="ap-memo">' + esc(c.note) + '</p>' : '') +
      dl([[t('mkt.buy'), sideSum(s.buy, all)], [t('ap.side.split'), sideSum(s.split, all)], [t('mkt.sell'), sideSum(s.sell, all)], [t('ap.volume'), nf(s.m3, 2) + ' m³'], [t('ap.lines'), nf(all, 0)]]) +
      '<p class="note" role="status">' + esc(state) + '</p>' + warn.join('') +
      '<div class="actions intel-btns"><button type="button" class="mbtn" data-apdo="link">' + esc(t('linkCopy')) + '</button><button type="button" class="mbtn" data-apdo="text">' + esc(t('ap.copyText')) + '</button>' +
      (ready ? '<button type="button" class="mbtn" data-apdo="card">' + esc(t(api.openCardApp ? 'card.full' : 'card.open')) + '</button>' : '') +
      (c.shared ? '<button type="button" class="mbtn" data-apdo="fork">' + esc(t('ap.fork')) + '</button>' : '') + '</div><p class="note" id="apLinkMsg" aria-live="polite">' + esc(linkNote) + '</p></div>';
  }
  function numIn(id, label, value) { return '<label class="gk-cargo" for="' + id + '"><span>' + esc(label) + '</span><input id="' + id + '" type="text" inputmode="decimal" autocomplete="off" value="' + esc(value) + '"></label>'; }
  function yieldIn(id) {
    var on = Object.keys(YIELD).filter(function (k) { return YIELD[k] === cfg.ore; })[0] || '';
    return '<label class="gk-cargo" for="' + id + '"><span>' + esc(t('ap.where')) + '</span><select id="' + id + '" data-apyield>' + (on ? '' : '<option value="" selected>' + esc(t('ap.whereOwn')) + '</option>') +
      Object.keys(YIELD).map(function (k) { return '<option value="' + k + '"' + (k === on ? ' selected' : '') + '>' + esc(t('ap.cls.' + k)) + '</option>'; }).join('') + '</select></label>';
  }
  function reForm() {
    return '<div class="ap-form">' + yieldIn('apReWhere') + numIn('apReOre', t('ap.effOre'), shown(cfg.ore)) + numIn('apReGas', t('ap.effGas'), String(cfg.gas)) + numIn('apReScrap', t('ap.effScrap'), String(cfg.scrap)) +
      '<button type="button" class="mbtn" data-apdo="re">' + esc(t('ap.recount')) + '</button></div><p class="note">' + esc(t('ap.effNote')) + '</p>';
  }
  function reHtml(c) {
    if (!re) return '<p class="note" role="status">' + esc(t('loadingShort')) + '</p>';
    if (re.err) return '<p class="note" role="alert">' + esc(t('ap.failed')) + '</p>';
    var a = totals(rowsOf(c), c.quotes, c.way, volume), b = totals(re.rows, re.quotes, c.way, volume), whole = !a[c.side].missing.length && !b[c.side].missing.length, d = b[c.side].isk - a[c.side].isk,
      gone = a[c.side].missing.concat(b[c.side].missing).filter(function (x, i, l) { return l.indexOf(x) === i; });
    return (c.shared ? '<p class="note">' + esc(t('ap.nowPrice')) + '</p>' : '') + dl([[t('ap.reValue') + ' (' + t('ap.side.' + c.side) + ')', isk(b[c.side].isk) + ' ISK'], c.shared ? null : [t('ap.asIs'), isk(a[c.side].isk) + ' ISK'],
      whole && !c.shared ? [t('ap.diff'), (d > 0 ? '+' : d < 0 ? '−' : '') + isk(Math.abs(d)) + ' ISK'] : null, [t('ap.volume'), nf(b.m3, 2) + ' m³']]) +
      (whole ? '' : '<p class="note ap-miss">' + esc(t('ap.missing', few(gone.length), list(gone))) + '</p>') +
      table(re.rows, { quotes: re.quotes, trends: re.trends, way: c.way }, 're');
  }
  function box(kind, v, on, label) { return '<label class="check"><input type="checkbox" data-ap' + kind + '="' + v + '"' + (on ? ' checked' : '') + '> <span>' + esc(label) + '</span></label>'; }
  function oreForm() {
    return '<p class="note">' + esc(t('ap.oreWhat')) + '</p><div class="ap-form">' + yieldIn('apOreWhere') + numIn('apOreEff', t('ap.eff'), shown(cfg.ore)) +
      '<label class="gk-cargo" for="apPay"><span>' + esc(t('ap.pay')) + '</span><select id="apPay">' + PAY.map(function (k) { return '<option value="' + k + '"' + (k === cfg.pay ? ' selected' : '') + '>' + esc(t(k === 'fill' ? 'ap.pay.fill' : 'ap.side.' + k)) + '</option>'; }).join('') + '</select></label>' +
      numIn('apShip', t('ap.ship'), String(cfg.ship)) + numIn('apColl', t('ap.coll'), String(cfg.coll)) + '</div>' +
      '<fieldset class="ap-set"><legend>' + esc(t('ap.include')) + '</legend>' + CLASSES.map(function (k, i) { return box('cls', i, cfg.cls.indexOf(i) >= 0, /^r\d/.test(k) ? k.toUpperCase() : t('ap.cls.' + k)); }).join('') + box('min', 1, cfg.min, t('ap.cls.min')) + '</fieldset>' +
      '<fieldset class="ap-set"><legend>' + esc(t('ap.grades')) + '</legend>' + GRADES.map(function (g) { return box('grd', g, cfg.grd.indexOf(g) >= 0, (g < 0 ? '' : '+') + g + '%'); }).join('') + '</fieldset>' +
      '<div class="actions intel-btns"><button type="button" class="mbtn btn-do" data-apdo="ore">' + esc(t('ap.oreRun')) + '</button></div>';
  }
  function oreHtml() {
    var h = '';
    if (!ore) return h;
    if (ore.busy) return '<p class="note" role="status">' + esc(t('loadingShort')) + '</p>';
    if (ore.err) return '<p class="note" role="alert">' + esc(t('ap.failed')) + '</p>';
    if (ore.unmet.length) h += '<p class="note ap-miss" role="alert">' + esc(t('ap.unmet', list(ore.unmet))) + '</p>';
    if (ore.failed) h += '<p class="note ap-miss" role="alert">' + esc(t('ap.checkFail', few(ore.failed))) + '</p>';
    if (ore.direct && ore.direct.short.length) h += '<p class="note ap-miss">' + esc(t('rfn.ore.thinMin', list(ore.direct.short))) + '</p>';
    if (ore.short.length) h += '<p class="note ap-miss" role="alert">' + esc(t('ap.thin', list(ore.short))) + '</p>';
    if (!ore.buy.length) return h + '<p class="note">' + esc(t('ap.oreNone')) + '</p>' + (ore.ignored.length ? '<p class="note">' + esc(t('ap.oreIgnored') + ': ' + list(ore.ignored.map(function (r) { return r.type; }))) + '</p>' : '');
    var sum = function (rows) { return totals(rows, ore.quotes, 'now', volume).sell.isk; };
    h += dl([[t('ap.oreCost'), isk(ore.isk) + ' ISK'], [t('ap.oreShip'), isk(ore.ship) + ' ISK'], cfg.coll ? [t('ap.coll'), isk(ore.coll) + ' ISK'] : null, [t('ap.oreTotal'), isk(ore.isk + ore.ship + ore.coll) + ' ISK'],
      ore.direct == null ? null : [t('ap.oreDirect'), isk(ore.direct.all) + ' ISK'], [t('ap.volume'), nf(ore.m3, 2) + ' m³'], [t('ap.pricedAt'), marketName(ore.market) + ' · ' + api.when(ore.at)]]);
    var T = [['buy', ore.buy, isk(ore.isk)], ['over', ore.over, isk(sum(ore.over))], ['ignored', ore.ignored, isk(sum(ore.ignored))]];
    h += '<div class="mtabs" role="tablist">' + T.map(function (x) { return '<button type="button" role="tab" data-apore="' + x[0] + '" aria-selected="' + (oreTab === x[0]) + '">' + esc(t('ap.ore.' + x[0])) + '<span class="ct">' + esc(x[2]) + '</span></button>'; }).join('') + '</div>';
    var rows = T.filter(function (x) { return x[0] === oreTab; })[0][1];
    return h + (rows.length ? table(rows, { quotes: ore.quotes, trends: {}, way: 'now' }, 'ore') : '<p class="note">–</p>');
  }
  // prices come in one by one: those repaints wait for a press to end, come slower on long lists and leave the form alone
  var painting = 0;
  function later() {
    if (!painting) painting = setTimeout(function () { painting = 0; if (held) later(); else paint(true); }, cur && cur.rows.length > 200 ? 1000 : 120);
  }
  // what finds the focused control again after its part of the page is written anew
  function mark(n) {
    if (!n || !$('apOut').contains(n)) return '';
    if (n.id) return '#' + n.id;
    var a = Array.prototype.filter.call(n.attributes, function (x) { return /^data-ap/.test(x.name); })[0];
    return a ? '[' + a.name + '="' + a.value + '"]' : '';
  }
  function paint(prices) {
    if (!el) return;
    if (!cur) { $('apOut').innerHTML = busy ? '<p class="note" role="status">' + esc(t('loadingShort')) + '</p>' : ''; return; }
    var spot = mark(document.activeElement), out = $('apOut');
    if (!$('apBody')) { out.innerHTML = '<div id="apHead"></div><div id="apTabs" class="mtabs" role="tablist"></div><div id="apForm"></div><div id="apBody"></div>'; prices = false; }
    $('apHead').innerHTML = head(cur);
    if (prices !== true) {
      $('apTabs').innerHTML = ['list', 're', 'ore'].map(function (k) { return '<button type="button" role="tab" data-aptab="' + k + '" aria-selected="' + (tab === k) + '">' + esc(t('ap.tab.' + k)) + '</button>'; }).join('');
      $('apForm').innerHTML = tab === 're' ? reForm() : tab === 'ore' ? oreForm() : '';
      $('apForm').hidden = tab === 'list';
    }
    $('apBody').innerHTML = tab === 're' ? reHtml(cur) : tab === 'ore' ? oreHtml() : table(rowsOf(cur), cur, 'list');
    var n = spot && document.activeElement === document.body ? out.querySelector(spot) : null;
    if (n) n.focus({ preventScroll: true });
  }

  // ---------- jobs ----------
  function run() {
    var id = ++job, text = $('apIn').value;
    cur = re = ore = null; oreJob++; reJob++;
    busy = text.trim() ? 'run' : '';
    if (busy) say(''); else say('ap.empty');
    paint();
    if (!busy) return Promise.resolve();
    var link = root.WCUtil && root.WCUtil.findLink(text);
    if (link && link.kind === 'ap' && text.trim().length < link.token.length + 400) return open(link.token);
    return items().then(function () {
      if (id !== job) return;
      var p = parse(text, lookup);
      busy = '';
      if (!p.rows.length) { say('ap.none'); paint(); return; }
      cur = { at: Date.now(), hub: cfg.hub, kind: cfg.kind, side: cfg.side, way: cfg.way, pct: cfg.pct, note: $('apNote').value.trim().slice(0, NOTE_MAX), merge: cfg.merge, rows: p.rows, fails: p.fails, quotes: {}, trends: {} };
      busy = 'price'; paint();
      return price(cur.hub, cur.rows, cur, function () { return id === job; }, function () { busy = ''; later(); })
        .then(function () { if (id === job) { busy = ''; later(); if (tab === 're') runRe(); } });
    }).catch(function () { if (id === job) { busy = ''; say('ap.failed'); paint(); } });
  }
  // a list from another page; not saved, so the typed one comes back with the next visit
  function put(text) { $('apIn').value = text; tab = 'list'; return run(); }
  function open(token) {
    var id = ++job;
    busy = 'link'; cur = null; re = ore = null; oreJob++; reJob++; tab = 'list';
    say(''); paint();
    return root.WCUtil.unpack(token).then(fromPayload).then(function (c) {
      return items().then(function () { if (id !== job) return; busy = ''; c.merge = false; cur = c; paint(); });
    }).catch(function () { if (id === job) { busy = ''; say('share.bad'); paint(); } });
  }
  function runRe() {
    if (!cur) return;
    var id = ++reJob, c = cur;
    re = null; paint();
    materials().then(function (D) {
      if (id !== reJob || c !== cur) return;
      var x = { rows: reprocess(c.rows, D, { ore: cfg.ore, gas: cfg.gas, scrap: cfg.scrap }).rows, quotes: {}, trends: {} };
      return price(c.hub, x.rows, x, function () { return id === reJob && c === cur; }, function () { re = x; if (tab === 're') later(); });
    }).catch(function () { if (id === reJob) { re = { err: true }; paint(); } });
  }
  function runOre() {
    if (!cur) return;
    var id = ++oreJob, c = cur, market = c.hub === 'npc' ? 'jita' : c.hub, alive = function () { return id === oreJob && c === cur; };
    ore = { busy: true }; oreTab = 'buy'; paint();
    findOre(c.rows, market, { eff: cfg.ore, classes: cfg.cls, grades: cfg.grd, minerals: cfg.min, pay: cfg.pay, ship: cfg.ship, coll: cfg.coll }, alive).then(function (x) {
      if (x && alive()) { ore = x; later(); }
    }).catch(function () { if (alive()) { ore = { err: true }; paint(); } });
  }

  // name and count, a tab between: pastes into a spreadsheet and into the game's multibuy
  function copyRows(which) {
    var rows = which === 're' ? re.rows : which === 'ore' ? ore[oreTab] : rowsOf(cur), q = which === 're' ? re.quotes : which === 'ore' ? ore.quotes : cur.quotes, way = which === 'ore' ? 'now' : cur.way;
    return rows.map(function (r) { var b = unit(q[r.type], 'buy', way), s = unit(q[r.type], 'sell', way); return [typeName(r.type), r.n].concat(which === 'ore' && oreTab === 'buy' ? [] : [b == null ? '' : b, s == null ? '' : s]).join('\t'); }).join('\n');
  }
  // The light page only connects to price sources. Hand the list to the
  // full app in a fragment, leaving notes and unparsed input on this page.
  function cardPayload(c) {
    // Rounding the average price before multiplying can change a large stack's total.
    return payload(Object.assign({}, c, { rows: rowsOf(c), note: '',
      unread: c.unread || c.fails.length, fails: [] }), true);
  }
  function appraisalCard(c) {
    var rows = rowsOf(c), sum = totals(rows, c.quotes, c.way, volume)[c.side], n = sum.missing.length;
    var total = rows.every(function (r) { return unit(c.quotes[r.type], c.side, c.way) == null; }) ? '–' : isk(sum.isk * c.pct / 100) + ' ISK';
    var unread = c.unread || c.fails.length;
    return { kind: 'ap', at: c.pricedAt || c.at, title: t('ap.kind.' + (c.kind || 'ap')),
      summary: marketName(c.hub) + ' · ' + sideName(c) + ' · ' + total + (n ? ' · ' + t('ap.part', few(n)) : '') + (unread ? ' · ' + t('ap.fails', few(unread)) : ''),
      rows: rows.map(function (r) {
        var p = unit(c.quotes[r.type], c.side, c.way);
        return nf(r.n, 0) + ' × ' + typeName(r.type) + ' · ' + (p == null ? '–' : isk(p * r.n * c.pct / 100) + ' ISK');
      }) };
  }
  function copyText() {
    var c = cur, s = totals(rowsOf(c), c.quotes, c.way, volume);
    return ['[' + t('ap.kind.' + c.kind) + '] ' + marketName(c.hub) + ' · ' + sideName(c) + ' · ' + api.when(c.pricedAt || c.at), isk(s[c.side].isk * c.pct / 100) + ' ISK · ' + nf(s.m3, 2) + ' m³']
      .concat(c.note ? [c.note] : [], s[c.side].missing.length ? [t('ap.missing', few(s[c.side].missing.length), list(s[c.side].missing))] : [], rowsOf(c).map(function (r) { return nf(r.n, 0) + ' × ' + typeName(r.type); }), ["Cat's Eye"]).join('\n');
  }
  function copy(btn, text) {
    var was = btn.textContent, done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = was; }, 1500); }, hand = function () { root.prompt(was, text); };
    try { root.navigator.clipboard.writeText(text).then(done, hand); } catch (e) { hand(); }
  }
  function act(kind, btn) {
    if (kind === 'link' || (kind === 'card' && api.openCardApp)) {
      var c = cur;
      root.WCUtil.pack(kind === 'card' ? cardPayload(c) : payload(c.merge ? Object.assign({}, c, { rows: merge(c.rows) }) : c)).then(function (tok) {
        if (c !== cur) return;
        if (tok.length > root.WCUtil.TOKEN_MAX) { $('apLinkMsg').textContent = linkNote = t('ap.linkLong'); return; }
        if (kind === 'card') return api.openCardApp(tok);
        var url = api.linkFor('ap', tok);
        api.copyLink(btn, url);
        $('apLinkMsg').textContent = linkNote = url.length > 1900 ? t('share.long', nf(url.length, 0)) : t('share.done');
      });
    } else if (kind === 'card') root.WCUtil.shareCard(t, api.lang(), appraisalCard(cur));
    else if (kind === 'text') copy(btn, copyText());
    else if (kind === 'fork') {   // someone's list becomes mine to change, at today's prices
      ['hub', 'kind', 'side', 'way', 'pct'].forEach(function (k) { cfg[k] = cur[k]; });
      $('apIn').value = cur.rows.map(function (r) { return typeName(r.type, 'en') + '\t' + r.n; }).join('\n'); $('apNote').value = cur.note;
      api.save('apIn', $('apIn').value.slice(0, 20000));
      keep(); fillIn(); about(); run();
    } else if (kind === 're') runRe();
    else if (kind === 'ore') runOre();
  }

  function bind() {
    var again = 0;
    [['apKind', 'kind'], ['apHub', 'hub'], ['apSide', 'side'], ['apWay', 'way']].forEach(function (x) {
      $(x[0]).addEventListener('change', function () {
        cfg[x[1]] = this.value; keep(); about();
        if (!cur || cur.shared) return;
        if (x[1] === 'hub') run(); else { cur[x[1]] = this.value; paint(); }
      });
    });
    var setPct = function (v) { cfg.pct = percent(v); keep(); if (cur && !cur.shared) { cur.pct = cfg.pct; paint(); } };
    $('apPct').addEventListener('change', function () { setPct(decimal(this.value)); this.value = String(cfg.pct); $('apRange').value = this.value; });
    $('apRange').addEventListener('input', function () { setPct(this.value); $('apPct').value = String(cfg.pct); });
    $('apNote').addEventListener('input', function () { if (cur && !cur.shared) { cur.note = this.value.trim(); later(); } });
    $('apMerge').addEventListener('change', function () { cfg.merge = this.checked; keep(); if (cur && !cur.shared) { cur.merge = cfg.merge; paint(); } });
    $('apIn').value = String(api.load('apIn', '') || '');
    $('apIn').addEventListener('input', function () { clearTimeout(again); again = setTimeout(function () { api.save('apIn', $('apIn').value.slice(0, 20000)); }, 400); });
    $('apIn').addEventListener('paste', function () { setTimeout(run, 0); });
    $('apRun').addEventListener('click', run);
    $('apClear').addEventListener('click', function () { job++; busy = ''; cur = re = ore = null; $('apIn').value = $('apNote').value = ''; api.save('apIn', ''); say(''); paint(); $('apIn').focus(); });
    $('apOut').addEventListener('click', function (e) {
      var b = e.target.closest('button'), d = b && b.dataset;
      if (!b || !cur) return;
      if (d.aptab) { tab = d.aptab; sort = { k: '', dir: 1 }; if (tab === 're' && !re) runRe(); else paint(); }
      else if (d.apsort) { sort = { k: d.apsort, dir: sort.k === d.apsort ? -sort.dir : d.apsort === 'item' ? 1 : -1 }; paint(); }
      else if (d.apunit) { single = d.apunit === '1'; paint(); }
      else if (d.apcopy) copy(b, copyRows(d.apcopy));
      else if (d.apitem) api.openItem(+d.apitem);
      else if (d.apore) { oreTab = d.apore; paint(); }
      else if (d.apdo) act(d.apdo, b);
    });
    // a click needs its button to stay from press to release
    $('apOut').addEventListener('pointerdown', function () { held = true; });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (k) { root.addEventListener(k, function () { held = false; }); });
    $('apOut').addEventListener('change', function (e) {
      var n = e.target, d = n.dataset, v = decimal(n.value), flip = function (list, x) { return n.checked ? list.concat(x) : list.filter(function (y) { return y !== x; }); };
      if (d.apyield != null) { if (YIELD[n.value]) cfg.ore = YIELD[n.value]; }
      else if (n.id === 'apReOre' || n.id === 'apOreEff') cfg.ore = oreYield(share(v, cfg.ore));
      else if (n.id === 'apReGas') cfg.gas = share(v, cfg.gas);
      else if (n.id === 'apReScrap') cfg.scrap = share(v, cfg.scrap);
      else if (n.id === 'apPay') cfg.pay = PAY.indexOf(n.value) >= 0 ? n.value : 'fill';
      else if (n.id === 'apShip') cfg.ship = v >= 0 && v < 1e9 ? v : cfg.ship;
      else if (n.id === 'apColl') cfg.coll = v >= 0 && v <= 100 ? v : cfg.coll;
      else if (d.apcls) cfg.cls = flip(cfg.cls, +d.apcls);
      else if (d.apgrd) cfg.grd = flip(cfg.grd, +d.apgrd);
      else if (d.apmin) cfg.min = n.checked;
      else return;
      keep();
      if (d.apyield != null || n.type === 'text') paint();
    });
  }
  function init(opt, section) { api = opt; el = section; loadCfg(); el.innerHTML = markup(); fillIn(); texts(); bind(); }
  function setLang() {
    if (!el) return;
    texts(); if (note) say(note);
    if (cur) items().then(function () { paint(); }, function () { paint(); }); else paint();
  }
  function show() { if (el) paint(); }
  // app/refine.js uses the names, prices and searches here without the page
  function use(a) { if (!api) api = a; }

  var pub = { count: count, parse: parse, merge: merge, best5: best5, reaches: reaches, bookOf: bookOf, fill: fill, unit: unit, totals: totals, trend: trend, reprocess: reprocess, cheapest: cheapest, plan: plan,
    payload: payload, fromPayload: fromPayload, YIELD: YIELD, oreYield: oreYield, CLASSES: CLASSES, MARKETS: MARKETS, init: init, show: show, setLang: setLang, open: open, put: put, PAY: PAY, GRADES: GRADES, gradesOf: gradesOf, HUBS: Object.keys(HUBS), use: use, items: items, lookup: lookup, typeName: typeName, volume: volume, materials: materials, price: price, findOre: findOre, marketName: marketName, isk: isk, nf: nf, pct: pct, reload: function () { if (el) { loadCfg(); setLang(); } } };
  if (typeof module !== 'undefined' && module.exports) module.exports = pub;
  root.WCAppraisal = pub;
}(typeof window !== 'undefined' ? window : globalThis));
