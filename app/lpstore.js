/* Tools tab: LP exchange. What a point of one corporation's loyalty store brings in ISK, per offer, and with the points held.
   Offers: ESI /loyalty/stores/{corporation}/offers, read for the store on screen (public, renewed once a day at about 11:05 UTC).
   Names of the corporations, the blueprints' materials and which store gives what: data/lpstore.js (tools/build_lp.py).
   Names, volumes and hub names come from app/appraisal.js; prices, order books, daily volume and fees from app/mkt.js:
   - first the hub's summary prices for everything in the store, then the order books and 30-day trade of the rows on screen
     (ROWS at a time, ASK_MAX in all), for the amount really sold
   - into buy orders: sales tax. As a sell order: sales tax and broker fee, from the market tab's fee settings
   - items an offer asks for, and a blueprint's materials, are bought from sell orders. Blueprints of these stores have no
     research: one run takes the full amounts. The installation fee of the job is not counted, and the page says so
   - an offer without a price on either side, or paid in analysis kredits, is counted but not ranked
   - a quote is believed up to the middle of the prices really paid in the last weeks (fair, dear), and an item that hardly
     sells (TRUST) is hidden and never the advice. That record is data/lprank.json first, then ESI's history of the item
   The other view of the page compares the corporations: app/lprank.js, loaded when it is first opened.
   Settings: 'lpCfg' (goes with the sync), points held per corporation with it, as typed in.
   Points out of the game: ESI /characters/{id}/loyalty/points/ with SCOPE, asked for by the button of this page only. They stay
   in memory, apart from the typed ones; a number typed over them counts for this visit. ESI renews them once an hour.
   window.WCLpStore in a page, module.exports in Node (the pure parts, for the tests). */
(function (root) {
  'use strict';
  var ESI = 'https://esi.evetech.net/loyalty/stores/', DS = '/offers?compatibility_date=2026-11-19', TTL = 1800000, DAY = 864e5;
  var ICON = 'https://images.evetech.net/types/', SIDES = ['buy', 'sell'], KINDS = ['', 'item', 'bp'], SORTS = ['per', 'profit', 'lp', 'vol'];
  var FIRST = 1000130;                                       // Sisters of EVE, until a corporation is chosen
  var SCOPE = 'esi-characters.read_loyalty.v1', BACK = 'wcmap:lpBack', CHIPS = 6;   // CHIPS: stores with points of one's own that get a button
  var ROWS = 25, ASK_MAX = 100, HAVE_MAX = 1e10, THIN = 0.5, CUT = 1.1; // CUT: a quote this far over the real price gets a line; THIN: less than half an exchange is traded in a day
  // an item's price means something when it was sold on this many of the last days (28 in the file, 30 from ESI), and this often a day
  var TRUST = { days: 20, trades: 3 }, NONE = [0, 0, 0, null];
  var VIEWS = ['store', 'rank'], RANK = { min: 1000, max: 1e8, def: 100000 }, SECS = ['hi', 'lo', 'null', 'all'];   // the ranking's settings
  var LI = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };

  // ---------- arithmetic ----------
  // Use the same daily share in the exchange list and in multi-offer plans.
  var SHARE = 0.2;
  function pace(h, n) { var d = h ? h[0] * SHARE : 0; return { day: d, days: d > 0 ? n / d : 0 }; }
  function withinDay(d) { return d > 0 && d <= 1; }
  function finite(v) { return typeof v === 'number' && isFinite(v); }
  // what an offer gives: a blueprint's product, runs times the units of a run
  function gives(o, bp) { var b = bp && bp[o.type_id]; return b ? { type: b[0], n: o.quantity * b[1], bp: true } : { type: o.type_id, n: o.quantity, bp: false }; }
  // everything bought for one exchange: [{type, n, mat: true for a blueprint's material}]
  function needs(o, bp) {
    var b = bp && bp[o.type_id], out = (o.required_items || []).map(function (r) { return { type: r.type_id, n: r.quantity }; });
    if (b) for (var k = 2; k < b.length; k += 2) out.push({ type: b[k], n: b[k + 1] * o.quantity, mat: true });
    return out;
  }
  // an offer that can be weighed: it costs points, and no analysis kredits
  function counts(o) { return o.lp_cost > 0 && !(o.ak_cost > 0) && o.quantity > 0; }
  // P: {out(type, n), cost(type, n): price of a unit or null, tax, broker (shares), side, times: exchanges at once}
  // -> {type, n, bp, lp, isk, need: [{type, n, mat, isk}], gross, fee, cost, profit, per (ISK for a point), miss: [type]}; per exchange
  function value(o, bp, P) {
    var g = gives(o, bp), times = P.times > 1 ? P.times : 1, miss = [], u = P.out(g.type, g.n * times), cost = o.isk_cost || 0;
    var need = needs(o, bp).map(function (x) {
      var p = P.cost(x.type, x.n * times), isk = finite(p) && p > 0 ? p * x.n : null;
      if (isk == null) miss.push(x.type); else cost += isk;
      return { type: x.type, n: x.n, mat: !!x.mat, isk: isk };
    });
    if (!(finite(u) && u > 0)) miss.push(g.type);
    var ok = !miss.length, gross = ok ? u * g.n : null, fee = ok ? gross * (P.tax + (P.side === 'sell' ? P.broker : 0)) : null, profit = ok ? gross - fee - cost : null;
    return { type: g.type, n: g.n, bp: g.bp, lp: o.lp_cost, isk: o.isk_cost || 0, need: need, gross: gross, fee: fee, cost: ok ? cost : null, profit: profit, per: ok ? profit / o.lp_cost : null, miss: miss };
  }
  // how often the points held pay for an offer
  function times(have, lp) { return have > 0 && lp > 0 ? Math.floor(have / lp) : 0; }
  // rows with a value first, best first; the same order for equal ones whatever the store's order is
  function order(rows, key, dir) {
    var of = { per: function (r) { return r.per; }, profit: function (r) { return r.profit; }, lp: function (r) { return r.lp; }, vol: function (r) { return r.vol; } }[key] || function (r) { return r.per; };
    return rows.slice().sort(function (a, b) {
      var x = of(a), y = of(b);
      if (x == null || y == null) return (x == null) - (y == null) || a.id - b.id;
      return (x - y) * dir || a.id - b.id;
    });
  }
  // {corporation: points} out of ESI's list
  function points(l) {
    var by = {};
    (Array.isArray(l) ? l : []).forEach(function (x) { if (x && Number.isSafeInteger(x.corporation_id) && Number.isSafeInteger(x.loyalty_points) && x.loyalty_points > 0) by[x.corporation_id] = x.loyalty_points; });
    return by;
  }
  // the corporations with points that have a store, most points first: [[corporation, points]]
  function stores(by, co) {
    return co.filter(function (c) { return by[c[0]] > 0; }).map(function (c) { return [c[0], by[c[0]]]; }).sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
  }
  // h: what an item was really sold for: [units a day, trades a day, days with trades, middle of the days' average prices]
  function sure(h) { return !!h && h[2] >= TRUST.days && h[1] >= TRUST.trades; }
  function fair(p, h) { return h && h[3] > 0 ? Math.min(p, h[3]) : p; }        // what is sold counts at no more than that
  function dear(p, h) { return h && h[3] > 0 ? Math.max(p, h[3] / 2) : p; }    // what is bought at no less than half of it
  // the same out of ESI's history (WCMkt.summary); null: nothing was sold
  function record(s) { return s ? [s.vol30, s.trades30, s.days30, s.mid30] : NONE; }
  // units of a day against the units of one exchange
  function thin(vol, n) { return vol != null && vol < n * THIN; }

  // ---------- data/lpstore.js ----------
  // {type: [store index]} out of the lists of the stores
  function index(L) {
    if (!L._of) {
      var of = {};
      L.g.forEach(function (l, i) { var x = 0; l.forEach(function (d) { x += d; (of[x] = of[x] || []).push(i); }); });
      Object.defineProperty(L, '_of', { value: of });
    }
    return L._of;
  }
  // corporations whose store gives the item (or its blueprint)
  function sellers(L, type) { var s = index(L)[type] || []; return L.co.filter(function (c) { return s.indexOf(c[2]) >= 0; }).map(function (c) { return c[0]; }); }

  // ---------- settings ----------
  function pick(v, list, def) { return list.indexOf(v) >= 0 ? v : def; }
  function readCfg(s, hubs) {
    s = s && typeof s === 'object' ? s : {};
    var have = {}, h = s.have && typeof s.have === 'object' ? s.have : {};
    Object.keys(h).slice(0, 300).forEach(function (c) { if (/^\d{7}$/.test(c) && Number.isSafeInteger(h[c]) && h[c] > 0 && h[c] <= HAVE_MAX) have[c] = h[c]; });
    var r = s.rank && typeof s.rank === 'object' ? s.rank : {};
    return { co: Number.isSafeInteger(s.co) && s.co > 0 ? s.co : FIRST, hub: pick(s.hub, hubs, hubs[0]), side: pick(s.side, SIDES, 'buy'), kind: pick(s.kind, KINDS, ''), thin: s.thin === true, have: have, view: pick(s.view, VIEWS, 'store'),
      rank: { lp: Number.isSafeInteger(r.lp) && r.lp >= RANK.min && r.lp <= RANK.max ? r.lp : RANK.def, lv: pick(r.lv, [0, 1, 2, 3, 4, 5], 4), dv: pick(r.dv, [0, 1, 2], 0), sec: pick(r.sec, SECS, 'hi'), bp: r.bp === true } };
  }

  // ---------- page ----------
  var api = null, el = null, cfg = null, ready = false, job = 0, state = '', offers = null, at = 0, cache = {};
  var quotes = {}, books = {}, sums = {}, asked = {}, nAsked = 0, wait = 0, failed = 0, pricedAt = 0, pricedHub = '';
  var sort = { k: 'per', dir: -1 }, open = {}, more = ROWS, find = 0, q = '', timer = 0, held = false;
  var trades = null, tradesP = null, tradesAt = 0, ranked = false, rankP = null;   // data/lprank.json; whether app/lprank.js drew its part
  var pts = {}, over = {}, who = 0, lpJob = 0, lpState = '', lpErr = '', seen = '', first = false;   // pts: {character: {corporation: points}}; first: no store was ever chosen
  function A() { return root.WCAppraisal; }
  function M() { return root.WCMkt; }
  function L() { return root.WC_LP; }
  function t() { return api.t.apply(null, arguments); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function few(n) { return n === 1 ? 1 : A().nf(n, 0); }
  function daily(n) { return A().nf(n, n > 0 && n < 0.1 ? 2 : n < 10 ? 1 : 0); }   // units traded in a day
  function days(n) { return A().nf(n, n < 3 ? 1 : 0); }
  function whole(v) { return v == null ? '–' : A().nf(Math.round(v), 0); }
  function per(v) { return v == null ? '–' : A().nf(v, Math.abs(v) < 100 ? 1 : 0); }
  function store() { api.save('lpCfg', first ? Object.assign({}, cfg, { co: undefined }) : cfg); }   // a store nobody chose is not kept
  function corp(id) { return L().co.filter(function (c) { return c[0] === id; })[0]; }
  function tr(row, from) { return row[from + (LI[api.lang()] == null ? 1 : LI[api.lang()])] || row[from + 1]; }
  function corpName(id) { var c = corp(id); return c ? tr(c, 3) : '#' + id; }
  function hub() { return M().hub(cfg.hub); }
  function fees() { return M().fees(api.load('mktFees', null), cfg.hub); }
  function have() { var m = mine(); return m ? over[cfg.co] || m[cfg.co] || 0 : cfg.have[cfg.co] || 0; }

  // ---------- points out of the game ----------
  function account() { return api.account ? api.account() : null; }
  function pilots() { var S = account(); return S ? S.chars() : []; }
  function pilot() { var S = account(); return pilots().filter(function (c) { return c.id === who; })[0] || (S && S.current()) || null; }
  function granted() { var S = account(), c = pilot(); return !!(c && !c.bad && S.has(SCOPE, c.id)); }
  function mine() { var c = pilot(); return c && granted() && pts[c.id] || null; }
  function whose() { return pilots().map(function (c) { return c.id; }).join() + ' ' + ((pilot() || {}).id || 0) + granted(); }
  function readPoints() {
    var S = account(), c = pilot(), id = ++lpJob;
    lpState = ''; seen = whose();
    if (!granted()) { whoLine(); return Promise.resolve(); }
    lpState = 'busy'; whoLine();
    return S.esi('/characters/' + c.id + '/loyalty/points/', { char: c.id }).then(function (r) {
      if (id !== lpJob) return;
      pts[c.id] = points(r.body); lpState = '';
      arrived();
    }).catch(function () { if (id === lpJob) { lpState = 'fail'; whoLine(); } });
  }
  // new points: into the form, the line below it and the table. Without a store chosen before, the one with the most points
  function arrived() {
    var top = ready && first && !find && mine() ? stores(mine(), L().co)[0] : null;
    if (top) { first = false; if (top[0] !== cfg.co) { go(top[0]); return; } }
    if (!ready) return;
    form(); paint(); look(job);
  }
  function go(co) { cfg.co = co; first = false; store(); form(); load(); }
  function grant() {
    var S = account(), c = pilot();
    if (!S) return;
    lpErr = '';
    // the web login leaves this page: app/util.js opens it again on the way back
    try { sessionStorage.setItem(BACK, String(Date.now())); } catch (e) { /* storage off */ }
    var done = function () { try { sessionStorage.removeItem(BACK); } catch (e) { /* storage off */ } };
    S.login([SCOPE], false, c ? c.id : 0).then(function () { done(); readPoints(); }, function (e) { done(); lpErr = api.accountFail(e); whoLine(); });
  }
  // a login, a sign-out or another character: points of whoever is signed out go at once
  function changed() {
    var ids = pilots().map(function (c) { return c.id; });
    Object.keys(pts).forEach(function (id) { if (ids.indexOf(+id) < 0) delete pts[id]; });
    if (who && ids.indexOf(who) < 0) who = 0;
    // only other characters or permissions clear what was typed over and read again (a login for another page tells this one too)
    var now = whose(), same = now === seen;
    if (!same) { seen = now; over = {}; }
    if (!ready || same) return;
    form(); paint();
    if (granted() && !mine() && el.getClientRects().length) readPoints();
  }
  function item(type, bp) {
    var x = '<img src="' + ICON + (+type) + '/icon?size=32" alt="" width="24" height="24" loading="lazy"><span>' + esc(A().typeName(type)) + '</span>';
    return (api.openItem ? '<button type="button" class="link icl" data-lpitem="' + (+type) + '" title="' + esc(t('ap.openItem')) + '">' + x + '</button>' : '<span class="icl">' + x + '</span>') +
      (bp ? ' <span class="st-tag" title="' + esc(t('lps.bpTip')) + '">' + esc(t('lps.bpc')) + '</span>' : '');
  }

  // ---------- prices ----------
  function sumOf(type) { return sums[type] || null; }
  // the record of an item's sales: ESI's once it is read, before that the ranking's file; null while neither is there
  function past(type) { var h = trades && trades.h[cfg.hub]; return asked[type] === 'ok' ? record(sumOf(type)) : h ? h[type] || NONE : null; }
  function historyNote(d, text) {
    return text('lpr.day', d.day) + (d.missing ? ' · ' + text('lpr.missing', d.missing, d.days) : '');
  }
  // Only sell whole exchanges. A smaller batch can fall below a bid minimum, so price it again.
  function bidFill(list, n, lot) {
    while (n > 0) {
      var left = n, isk = 0;
      for (var i = 0; i < list.length && left; i++) {
        var x = list[i], take = Math.min(left, x.q);
        if (take < Math.min(x.min || 1, x.q)) continue;
        left -= take; isk += take * x.p;
      }
      if (!left) return { n: n, price: isk / n };
      n = Math.floor((n - left) / lot) * lot;
    }
    return { n: 0, price: null };
  }
  function quoted(type, n, side, fill) {
    var b = books[type], s = quotes[type];
    if (b) return side === 'sell' ? M().quote(b, sumOf(type)).d.sell : (fill || bidFill(b.buys, n, 1)).price;
    return s ? s[side] : null;
  }
  function costPrice(type, n) { var b = books[type], p = b ? M().vwap(b.sells, n) : quotes[type] ? quotes[type].sell : null; return p > 0 ? dear(p, past(type)) : null; }
  // the file of the ranking, read once; the page works without it, with ESI's history alone
  function readTrades() {
    if (trades && Date.now() - tradesAt < DAY / 4) return Promise.resolve(trades);
    if (!tradesP) tradesP = root.WCNet.fetch(api.lpRankSrc).then(function (r) { if (!r.ok) throw new Error('lprank.json ' + r.status); return r.json(); })
      .then(function (d) { if (!d || !d.h || !Array.isArray(d.o) || !Array.isArray(d.s)) throw new Error('lprank.json'); trades = d; tradesAt = Date.now(); return d; })
      .catch(function (e) { if (trades) return trades; throw e; })
      .finally(function () { tradesP = null; });
    return tradesP;
  }
  function row(o) {
    var f = fees(), n = times(have(), o.lp_cost), g = gives(o, L().bp);
    var supply = needs(o, L().bp).reduce(function (limit, x) {
      var b = books[x.type];
      if (!b) return limit;
      var stock = b.sells.reduce(function (s, order) { return s + order.q; }, 0);
      return Math.min(limit, Math.floor(stock / x.n));
    }, Math.max(1, n));
    var units = g.n * supply;
    var b = books[g.type], fill = b && bidFill(b.buys, units, g.n), h = past(g.type);
    var raw = { buy: quoted(g.type, units, 'buy', fill), sell: quoted(g.type, units, 'sell') };
    var of = function (side) {
      return value(o, L().bp, { side: side, tax: f.tax, broker: f.broker, cost: costPrice,
        times: side === 'buy' && fill ? fill.n / g.n : supply, out: function () { return supply ? fair(raw[side], h) : null; } });
    };
    var r = of(cfg.side), other = of(cfg.side === 'buy' ? 'sell' : 'buy'), s = sumOf(r.type), price = raw[cfg.side];
    r.id = o.offer_id; r.other = other.per; r.times = n; r.vol = s ? s.vol30 : asked[r.type] === 'ok' ? 0 : h && h !== NONE ? h[0] : null; r.room = fill ? fill.n : null;
    r.past = h; r.sure = h ? sure(h) : null; r.cut = price > 0 && h && h[3] > 0 && price > h[3] * CUT ? [price, h[3]] : null;
    r.supply = supply;
    r.can = Math.min(n, cfg.side === 'buy' && fill ? fill.n / g.n : supply);
    r.unchecked = !b || r.need.some(function (x) { return !books[x.type]; });
    return r;
  }
  function fits(r) {
    if (cfg.kind && r.bp !== (cfg.kind === 'bp')) return false;
    if (find && r.type !== find) return false;
    return !q || (A().typeName(r.type) + ' ' + A().typeName(r.type, 'en')).toLowerCase().indexOf(q) >= 0;
  }
  // what the page shows: rows in order, how many were left out and why
  function table() {
    var rows = [], out = { skip: 0, none: [], thin: 0 };
    offers.forEach(function (o) {
      if (!counts(o)) { out.skip++; return; }
      var r = row(o);
      if (r.per == null) { out.skip++; if (find && r.type === find) out.none.push(r); return; }
      if (!fits(r)) return;
      if (!cfg.thin && !find && (r.sure === false || thin(r.vol, r.n))) { out.thin++; return; }
      rows.push(r);
    });
    out.rows = order(rows, sort.k, sort.dir);
    return out;
  }
  // order books and daily volume of the rows on screen that have none yet; other rows may come up, so it looks again after
  function look(id) {
    if (id !== job || pricedHub !== cfg.hub || !offers || !visible()) return;
    var list = table().rows.slice(0, more), types = {};
    list.forEach(function (r) {
      if (!asked[r.type] || asked[r.type] === 'need') types[r.type] = 'out';
      r.need.forEach(function (x) { if (!asked[x.type]) types[x.type] = types[x.type] || 'need'; });
    });
    // A material that becomes a product already has its book. Only its history is new.
    var room = ASK_MAX + more - ROWS - nAsked;
    var todo = Object.keys(types).filter(function (x) { return asked[x] === 'need' || room-- > 0; });
    if (!todo.length) return;
    todo.forEach(function (type) {
      var bg = { background: true }, live = function () { return id === job; };
      var tasks = [];
      if (!asked[type]) {
        nAsked++;
        tasks.push(M().hubBook(hub(), +type, bg).then(function (b) {
          if (!live()) return;
          books[type] = b.st;
          if (b.at > 0) pricedAt = Math.min(pricedAt, b.at);
        }, function () { if (live()) failed++; }));
      }
      asked[type] = 'wait'; wait++;
      if (types[type] === 'out') tasks.push(M().historyAt(hub(), +type, bg).then(function (h) {
        if (live()) { sums[type] = M().summary(h); asked[type] = 'ok'; }
      }, function () { /* keep the ranking history */ }));
      Promise.all(tasks).then(function () {
        if (!live()) return;
        if (types[type] === 'need') asked[type] = 'need';
        wait--; later(); if (!wait) look(id);
      });
    });
    later();
  }
  function readOffers(co) {
    var c = cache[co];
    if (c && Date.now() - c.at < TTL) return Promise.resolve(c);
    return root.WCNet.fetch(ESI + co + DS).then(function (r) { if (!r.ok) throw new Error('ESI ' + r.status); return r.json(); }).then(function (l) {
      if (!Array.isArray(l)) throw new Error('offers');
      return (cache[co] = { at: Date.now(), l: l });
    });
  }
  function load() {
    var id = ++job, co = cfg.co, market = cfg.hub;
    pricedHub = market;
    state = 'load'; offers = null; quotes = {}; books = {}; sums = {}; asked = {}; nAsked = wait = failed = 0; open = {}; more = ROWS;
    paint();
    return readOffers(co).then(function (c) {
      if (id !== job) return null;
      var types = {};
      c.l.filter(counts).forEach(function (o) { types[gives(o, L().bp).type] = 1; needs(o, L().bp).forEach(function (x) { types[x.type] = 1; }); });
      var file = Promise.race([readTrades().catch(function () { return null; }), new Promise(function (ok) { setTimeout(ok, 4000); })]);
      return Promise.all([M().stationPrices(M().hub(market).station, Object.keys(types).map(Number)), file]).then(function (got) {
        var p = got[0];
        if (id !== job) return;
        Object.keys(types).forEach(function (x) { if (p[x]) quotes[x] = { buy: p[x].buy, sell: p[x].sell }; });
        offers = c.l; at = c.at; pricedAt = p.at || Date.now(); state = '';
        look(id); paint();
      });
    }).catch(function () { if (id === job) { state = 'fail'; paint(); } });
  }

  // ---------- markup ----------
  function opts(list, cur) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function field(label, inner, cls) { return '<label class="pi-f' + (cls || '') + '"><span>' + esc(label) + '</span>' + inner + '</label>'; }
  function corpOpts() {
    var by = {}, coll = function (a, b) { return a[1].localeCompare(b[1], api.lang()); }, has = find ? sellers(L(), find) : null;
    L().co.forEach(function (c) { if (!has || has.indexOf(c[0]) >= 0) (by[c[1]] = by[c[1]] || []).push([c[0], tr(c, 3)]); });
    // stores with points of one's own come first, and only there
    var own = mine() ? stores(mine(), L().co).filter(function (x) { return !has || has.indexOf(x[0]) >= 0; }) : [], ids = own.map(function (x) { return x[0]; });
    Object.keys(by).forEach(function (f) { by[f] = by[f].filter(function (c) { return ids.indexOf(c[0]) < 0; }); if (!by[f].length) delete by[f]; });
    return (own.length ? '<optgroup label="' + esc(t('lps.myStores')) + '">' + opts(own.map(function (x) { return [x[0], corpName(x[0]) + ' · ' + A().nf(x[1], 0)]; }), cfg.co) + '</optgroup>' : '') +
      Object.keys(by).map(function (f) { return [f, f >= 0 ? tr(L().fa[f], 1) : t('lps.others')]; }).sort(coll).map(function (f) {
      return '<optgroup label="' + esc(f[1]) + '">' + opts(by[f[0]].sort(coll), cfg.co) + '</optgroup>';
    }).join('');
  }
  // a number being typed is not written over
  function typing() { var n = document.activeElement; return !!(n && n.dataset && n.dataset.lp === 'have' && n.value !== n.defaultValue); }
  function form() {
    var h = have();
    whoLine();
    if (!typing()) write($('lpsTop'), field(t('lps.corp'), '<select id="lpsCo" data-lp="co">' + corpOpts() + '</select>', ' lps-co') +
      field(t('lps.have'), '<input type="text" inputmode="numeric" autocomplete="off" data-lp="have" placeholder="0" value="' + (h ? esc(A().nf(h, 0)) : '') + '">') +
      field(t('mkt.hub'), '<select data-lp="hub">' + opts(A().HUBS.map(function (k) { return [k, A().marketName(k)]; }), cfg.hub) + '</select>') +
      field(t('pi.sell'), '<select data-lp="side">' + opts([['buy', t('pi.sellB')], ['sell', t('pi.sellS')]], cfg.side) + '</select>'));
    write($('lpsGo'), (api.openAgents ? '<button type="button" data-lpgo="agents">' + esc(t('lps.agents')) + '</button><button type="button" data-lpgo="store">' + esc(t('lps.where')) + '</button>' : ''));
    write($('lpsFind'), find ? '<p class="lps-find"><span>' + esc(t('lps.find', few(sellers(L(), find).length))) + '</span> ' + item(find) + ' <button type="button" class="mbtn" data-lpall>' + esc(t('lps.all')) + '</button></p>' : '');
  }
  // whose points these are, the stores they are for, or the button that asks for them
  function whoLine() {
    var box = $('lpsWho'), S = account(), c = pilot(), l = pilots(), m = mine(), h = '';
    if (!box || !S) return;
    if (l.length > 1) h += '<select data-lp="who" aria-label="' + esc(t('lps.who')) + '">' + opts(l.map(function (x) { return [x.id, x.name]; }), c && c.id) + '</select>';
    if (!granted()) {
      var last = S.lastLogin ? S.lastLogin() : null, msg = lpErr;
      if (!msg && last && c && last.want === c.id && last.got !== last.want) msg = t(root.wcDesktop && root.wcDesktop.login ? 'as.wrongD' : 'as.wrong', last.gotName, last.wantName);
      h += '<button type="button" class="mbtn" data-lpgrant>' + esc(t('lps.load')) + '</button><span class="note">' + esc(msg || t('lps.ask')) + '</span>';
    } else if (m) {
      var all = ready ? stores(m, L().co) : [];
      h += '<span class="note">' + esc(all.length ? t('lps.from', c.name) : t('lps.noLp', c.name)) + '</span>' + all.slice(0, CHIPS).map(function (x) {
        return '<button type="button" class="lps-chip" data-lpco="' + x[0] + '" aria-pressed="' + (x[0] === cfg.co) + '">' + esc(corpName(x[0])) + ' <b>' + A().nf(x[1], 0) + '</b></button>';
      }).join('');
      if (over[cfg.co]) h += '<span class="note">' + esc(t('lps.typed', A().nf(m[cfg.co] || 0, 0))) + '</span><button type="button" class="link" data-lpback>' + esc(t('lps.back')) + '</button>';
    } else if (lpState === 'fail') h += '<span class="note" role="alert">' + esc(t('lps.loadFail')) + '</span><button type="button" class="mbtn" data-lpread>' + esc(t('room.retry')) + '</button>';
    else h += '<span class="note" role="status">' + esc(t('fee.skBusy')) + '</span>';
    write(box, h);
  }
  // what finds the focused control again after its part of the page is written anew
  function spot(box) {
    var n = document.activeElement;
    if (!n || !box || !box.contains(n)) return null;
    var a = Array.prototype.filter.call(n.attributes, function (x) { return /^data-l[pr]/.test(x.name); })[0];
    return a ? '[' + a.name + '="' + a.value + '"]' : null;
  }
  function write(box, html) {
    var s = spot(box), n;
    box.innerHTML = html;
    if (s && (n = box.querySelector(s))) n.focus({ preventScroll: true });
  }
  function card(label, v, sub, on) { return '<div class="rf-card' + (on ? ' on' : '') + '"><span>' + esc(label) + '</span><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
  function th(k, label) {
    var on = sort.k === k;
    return '<th class="cnum"' + (on ? ' aria-sort="' + (sort.dir > 0 ? 'ascending' : 'descending') + '"' : '') + '><button type="button" class="sortbtn' + (on ? ' on' : '') + '" data-lpsort="' + k + '">' + esc(label) + (on ? (sort.dir > 0 ? ' ▲' : ' ▼') : '') + '</button></th>';
  }
  function line(html, n, isk, cls) { return '<li' + (cls ? ' class="' + cls + '"' : '') + '>' + html + '<span>' + n + '</span><span class="rf-isk">' + (isk == null ? '–' : whole(isk)) + '</span></li>'; }
  function part(x) { return line(item(x.type) + (!books[x.type] && x.isk != null ? '<small>' + esc(t('ap.way.now')) + '</small>' : ''), '×' + A().nf(x.n, 0), x.isk == null ? null : -x.isk); }
  function detail(r) {
    var f = fees(), own = r.need.filter(function (x) { return !x.mat; }), mats = r.need.filter(function (x) { return x.mat; }), word = function (k) { return '<span>' + esc(t(k)) + '</span>'; };
    var cut = A().nf((f.tax + (cfg.side === 'sell' ? f.broker : 0)) * 100, 2) + '%';
    return '<ul class="rf-out">' + line(word('lps.sold'), '×' + A().nf(r.n, 0), r.gross) + (r.fee > 0 ? line(word('lps.fee'), cut, -r.fee) : '') + (r.isk ? line(word('lps.isk'), '', -r.isk) : '') + own.map(part).join('') +
      (mats.length ? '<li class="lps-sub"><b>' + esc(t('lps.mats')) + '</b></li>' + mats.map(part).join('') : '') + line('<b>' + esc(t('lps.profit')) + '</b>', '', r.profit, 'lps-sum') + '</ul>' +
      (r.bp ? '<p class="note">' + esc(t('lps.bpNote')) + '</p>' : '');
  }
  function warn(r) {
    var n = r.n * Math.max(1, r.can), days = r.vol > 0 ? n / r.vol : 0, l = [];
    if (r.unchecked && !wait) l.push(t('lps.unchecked'));
    if (r.supply < r.times) l.push(t('lps.inputs', few(r.supply)));
    if (cfg.side === 'buy' && r.room != null && r.room < r.supply * r.n) l.push(t('lps.room', A().nf(r.room, 0)));
    if (r.vol === 0) l.push(t('lps.noTrade')); else if (days >= 2) l.push(t('lps.days', A().nf(days, days < 10 ? 1 : 0)));
    if (r.vol !== 0 && r.sure === false && asked[r.type] === 'ok') l.push(t('lps.few', r.past[2], A().nf(r.past[1], r.past[1] < 0.1 ? 2 : 1)));
    if (r.cut) l.push(t('lps.cut', whole(r.cut[0]), whole(r.cut[1])));
    return l.length ? '<small class="rf-why">' + esc(l.join(' · ')) + '</small>' : '';
  }
  function tableRow(r) {
    var o = !!open[r.id], cell = function (l, html, cls) { return '<td class="cnum' + (cls || '') + '" data-l="' + esc(l) + '">' + html + '</td>'; }, lp = have() > 0;
    var lots = lp ? r.times : 1, units = r.n * lots;
    var fast = r.sure && !r.unchecked && !r.miss.length && lots > 0 && r.supply >= lots &&
      (cfg.side !== 'buy' || r.room >= units) && withinDay(pace([r.vol], units).days);
    return '<tr><td class="cname' + (fast ? ' lp-fast' : '') + '"><div class="rf-n"><button type="button" class="pi-more" data-lpmore="' + r.id + '" aria-expanded="' + o + '" aria-label="' + esc(t('lps.more')) + '" title="' + esc(t('lps.more')) + '">' + (o ? '−' : '+') + '</button><div><div class="rf-i">' + item(r.type, r.bp) +
      (r.n > 1 ? '<span class="rf-x">×' + A().nf(r.n, 0) + '</span>' : '') + '</div>' +
      (fast ? '<small class="lp-day">' + esc(t('lpr.quick')) + '</small>' : '') + warn(r) + '</div></div></td>' +
      cell(t('lps.per'), '<b>' + per(r.per) + '</b><small title="' + esc(t(cfg.side === 'buy' ? 'pi.sellS' : 'pi.sellB')) + '">' + esc(t(cfg.side === 'buy' ? 'lps.asSell' : 'lps.asBuy', per(r.other))) + '</small>', r.per > 0 ? ' lps-per' : ' lps-per down') +
      (lp ? cell(t('lps.mine'), r.times ? whole(r.profit * r.can) + '<small>' + esc(t('lps.times', few(r.can))) + '</small>' : '–<small>' + esc(t('lps.short')) + '</small>') : '') +
      cell(t('lps.profit'), whole(r.profit)) + cell(t('lps.lp'), whole(r.lp) + (r.cost ? '<small>+ ' + whole(r.cost) + ' ISK</small>' : '')) +
      cell(t('mkt.vol30'), r.vol == null ? '–' : daily(r.vol)) + '</tr>' + (o ? '<tr class="rf-sub"><td colspan="' + (lp ? 6 : 5) + '">' + detail(r) + '</td></tr>' : '');
  }
  function stateLine() {
    var all = Object.keys(asked).length, m = A().marketName(cfg.hub);
    return m + ' · ' + (wait ? t('lps.reading', A().nf(all - wait, 0), A().nf(all, 0)) : t('lps.read', api.when(pricedAt))) + (failed ? ' ' + t('ap.checkFail', A().nf(failed, 0)) : '');
  }
  function html() {
    if (state === 'load') return '<p class="note" role="status">' + esc(t('loadingShort')) + '</p>';
    if (state === 'fail') return '<p class="note" role="alert">' + esc(t('lps.failed')) + '</p><button type="button" class="mbtn" data-lpretry>' + esc(t('room.retry')) + '</button>';
    if (!offers) return '';
    var x = table(), l = x.rows, lp = have(), h = '';
    // the best of all, whatever the table is sorted by, that really sells and that the orders at the hub take; with points held, one they pay for
    var top = order(l, 'per', -1).filter(function (r) { return r.sure && !thin(r.vol, r.n) && (!lp || r.can > 0); })[0];
    if (top && !top.unchecked && !q && !find) {
      h += '<p class="rf-say" role="status">' + esc(t(top.per > 0 ? 'lps.best' : 'lps.loss', A().typeName(top.type), per(top.per))) + '</p>';
      h += '<div class="rf-cards">' + card(t('lps.per'), per(top.per) + ' <i>ISK</i>', esc(t(cfg.side === 'buy' ? 'pi.sellB' : 'pi.sellS')), true) + card(t('lps.profit'), whole(top.profit) + ' <i>ISK</i>', esc(whole(top.lp) + ' ' + t('lps.unit'))) +
        card(t('lps.mine'), lp ? whole(top.profit * top.can) + ' <i>ISK</i>' : '–', esc(lp ? t('lps.times', few(top.can)) : t(mine() ? 'lps.zero' : 'lps.enter'))) + '</div>';
    } else if (!top && !q && !find && l.length && !wait) h += '<p class="note" role="status">' + esc(t('lps.noSure')) + '</p>';
    h += '<div class="ap-bar"><div class="ch-seg ap-seg" role="group" aria-label="' + esc(t('ap.show')) + '">' + KINDS.map(function (k) { return '<button type="button" data-lpkind="' + k + '" aria-pressed="' + (cfg.kind === k) + '">' + esc(t(k === 'bp' ? 'lps.bpc' : k ? 'lps.items' : 'rfn.allRows')) + '</button>'; }).join('') + '</div>' +
      '<label class="check"><input type="checkbox" data-lpthin="1"' + (cfg.thin ? ' checked' : '') + '> <span>' + esc(t('lps.thin')) + '</span></label></div>';
    h += l.length ? '<div class="mscroll"><table class="mtable mc ap-t rf-t lps-t"><thead><tr><th>' + esc(t('ap.item')) + '</th>' + th('per', t('lps.per')) + (lp ? '<th class="cnum">' + esc(t('lps.mine')) + '</th>' : '') + th('profit', t('lps.profit')) + th('lp', t('lps.lp')) + th('vol', t('mkt.vol30')) + '</tr></thead><tbody>' +
      l.slice(0, more).map(tableRow).join('') + '</tbody></table></div>' : '<p class="note">' + esc(t(x.none.length ? 'lps.noPrice' : 'lps.none')) + '</p>';
    if (l.length > more) h += '<button type="button" class="link" data-lpnext>' + esc(t('mkt.moreN', A().nf(l.length - more, 0))) + '</button>';
    var fallback = trades && trades.day && l.slice(0, more).some(function (r) {
      return asked[r.type] !== 'ok' || r.need.some(function (x) { return asked[x.type] !== 'ok' && past(x.type) !== NONE; });
    });
    h += '<p class="note">' + esc(stateLine() + (fallback ? ' · ' + historyNote(trades, t) : '')) + '</p>' + (x.thin ? '<p class="note">' + esc(t('lps.hidden', few(x.thin))) + '</p>' : '') + (x.skip ? '<p class="note">' + esc(t('lps.skipped', few(x.skip))) + '</p>' : '');
    return h + '<p class="note">' + esc(t('lps.note')) + '</p>';
  }
  function visible() { return ready && cfg.view === 'store' && el.getClientRects().length; }
  function paint() { if (visible()) write($('lpsOut'), html()); }
  function later() {
    if (timer) return;
    timer = setTimeout(function () { timer = 0; if (held) later(); else paint(); }, 300);
  }
  function texts() {
    var on = cfg.view === 'rank';
    $('lpsH').textContent = t('util.lp'); $('lpsWhat').textContent = t(on ? 'lpr.what' : 'lps.what');
    write($('lpsView'), VIEWS.slice().reverse().map(function (v) { return '<button type="button" data-lpview="' + v + '" aria-pressed="' + (cfg.view === v) + '">' + esc(t(v === 'rank' ? 'lpr.tab' : 'lpr.tabStore')) + '</button>'; }).join(''));
    $('lpsView').setAttribute('aria-label', t('ap.show'));
    $('lpsStore').hidden = on; $('lpsRank').hidden = !on;
    $('lpsQ').placeholder = t('lps.search'); $('lpsQ').setAttribute('aria-label', t('lps.search'));
    form();
  }

  // ---------- the ranking, in its own file ----------
  // what app/lprank.js borrows from this page
  function lend() {
    return { t: t, lang: api.lang, esc: esc, opts: opts, write: write, item: item, corpName: corpName, few: few, daily: daily, days: days, whole: whole, per: per, fees: fees, save: store, data: readTrades, when: api.when, openItem: api.openItem, openAgents: api.openAgents,
      agents: api.agentList, divisions: api.divisions, count: function (v) { return A().count(v); }, cfg: function () { return cfg; }, field: field, marketName: function () { return A().marketName(cfg.hub); },
      typing: function () { var n = document.activeElement; return !!(n && n.dataset && n.dataset.lr === 'lp' && n.value !== n.defaultValue); },
      hubs: function () { return A().HUBS.map(function (k) { return [k, A().marketName(k)]; }); }, openStore: function (co) { to(co); view('store'); } };
  }
  function ranking() {
    if (root.WCLpRank && $('lpsRank').firstChild && ranked) { root.WCLpRank.show(); return Promise.resolve(); }
    if (rankP) return rankP;
    $('lpsRank').innerHTML = '<p class="note" role="status">' + esc(t('loadingShort')) + '</p>';
    rankP = Promise.resolve(root.WCLpRank ? null : api.loadScript('app/lprank.js')).then(function () {
      root.WCLpRank.init(lend(), $('lpsRank')); ranked = true; rankP = null;
      if (cfg.view === 'rank') root.WCLpRank.show();
    }).catch(function () { rankP = null; $('lpsRank').innerHTML = '<p class="note" role="alert">' + esc(t('lpr.failed')) + '</p><button type="button" class="mbtn" data-lpview="rank">' + esc(t('room.retry')) + '</button>'; });
    return rankP;
  }
  function view(v) {
    if (cfg.view !== v) { cfg.view = v; store(); }
    texts(); show();
  }

  function onClick(e) {
    var b = e.target.closest('button'), d = b && b.dataset;
    if (!b || d.lpview == null && b.closest('#lpsRank')) return;
    if (d.lpview) view(d.lpview);
    else if (d.lpitem) api.openItem(+d.lpitem);
    else if (d.lpgo) api.openAgents(cfg.co, d.lpgo === 'store');
    else if (d.lpgrant != null) grant();
    else if (d.lpread != null) readPoints();
    else if (d.lpback != null) { delete over[cfg.co]; form(); paint(); look(job); }
    else if (d.lpco) { if (+d.lpco !== cfg.co) { find = 0; go(+d.lpco); } }
    else if (d.lpmore) { open[d.lpmore] = !open[d.lpmore]; paint(); }
    else if (d.lpsort) { sort = { k: d.lpsort, dir: sort.k === d.lpsort ? -sort.dir : d.lpsort === 'lp' ? 1 : -1 }; paint(); look(job); }
    else if (d.lpkind != null) { cfg.kind = d.lpkind; store(); more = ROWS; paint(); look(job); }
    else if (d.lpnext != null) { more += ROWS; paint(); look(job); }
    else if (d.lpretry != null) load();
    else if (d.lpall != null) { find = 0; form(); paint(); look(job); }
  }
  function onChange(e) {
    var n = e.target, d = n.dataset, v = n.value;
    if (n.closest('#lpsRank')) return;
    if (d.lpthin) { cfg.thin = n.checked; store(); paint(); look(job); return; }
    if (d.lp === 'co') go(+v);
    else if (d.lp === 'who') { who = +v; seen = whose(); over = {}; lpErr = ''; form(); paint(); if (granted()) readPoints(); }
    else if (d.lp === 'hub') { cfg.hub = pick(v, A().HUBS, cfg.hub); store(); load(); }
    else if (d.lp === 'side') { cfg.side = pick(v, SIDES, cfg.side); store(); paint(); look(job); }
    else if (d.lp === 'have') {
      var c = A().count(v);
      if (mine()) { if (c && c <= HAVE_MAX && c !== mine()[cfg.co]) over[cfg.co] = c; else if (!c || c <= HAVE_MAX) delete over[cfg.co]; }
      else { if (c && c <= HAVE_MAX) cfg.have[cfg.co] = c; else if (!c) delete cfg.have[cfg.co]; store(); }
      n.value = n.defaultValue = have() ? A().nf(have(), 0) : '';
      whoLine(); paint(); look(job);
    }
  }

  // a: the utility tab's api; box: the page's section
  function init(a, box) {
    api = a; el = box; ready = ranked = false;
    A().use(a);
    var kept = api.load('lpCfg', null);
    cfg = readCfg(kept, A().HUBS); first = !(kept && kept.co);
    if (account()) { seen = whose(); account().on(changed); }
    el.innerHTML = '<div class="card util-own rf lps"><h2 class="util-h" id="lpsH"></h2><div class="ch-seg ap-seg lps-view" id="lpsView" role="group"></div><p class="note" id="lpsWhat"></p><div id="lpsStore"><div class="pi-set lps-top" id="lpsTop"></div><div class="lps-who" id="lpsWho"></div><div class="actions lps-go" id="lpsGo"></div><div id="lpsFind"></div>' +
      '<input type="search" id="lpsQ" class="lps-q" autocomplete="off" spellcheck="false"><div id="lpsOut"></div></div><div id="lpsRank" hidden></div></div>';
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.lp === 'have') e.target.blur(); });
    el.addEventListener('pointerdown', function (e) { if (e.target.closest('#lpsOut')) held = true; });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (x) { root.addEventListener(x, function () { held = false; }); });
    var w = 0;
    $('lpsQ').addEventListener('input', function () { clearTimeout(w); w = setTimeout(function () { q = $('lpsQ').value.trim().toLowerCase(); more = ROWS; paint(); look(job); }, 200); });
  }
  function draw() {
    var ask = root.WC_LP ? Promise.resolve() : api.loadScript('data/lpstore.js');
    return Promise.all([ask, A().items()]).then(function () {
      if (!corp(cfg.co)) cfg.co = corp(FIRST) ? FIRST : L().co[0][0];
      ready = true;
      if (find) toFind();
      texts(); paint();
    });
  }
  // a corporation whose store has the item looked for
  function toFind() {
    var s = sellers(L(), find);
    if (!s.length) { find = 0; return; }
    if (s.indexOf(cfg.co) < 0) { cfg.co = s[0]; offers = null; }
  }
  function show() {
    if (!el) return;
    if (cfg.view === 'rank') {
      (ready ? Promise.resolve(texts()) : draw()).then(function () { return cfg.view === 'rank' ? ranking() : show(); })
        .catch(function () { $('lpsRank').innerHTML = '<p class="note" role="alert">' + esc(t('ap.failed')) + '</p>'; $('lpsRank').hidden = false; });
      return;
    }
    if (ready) { texts(); readPoints(); if (pricedHub !== cfg.hub || !offers && state !== 'load' || offers && Date.now() - at > TTL) load(); else { paint(); look(job); } return; }
    draw().then(function () {
      var p = readPoints();
      if (!first || !granted()) return load();
      // the points choose the store: a moment for them, so that no other store is read for nothing
      state = 'load'; paint();
      return Promise.race([p, new Promise(function (ok) { setTimeout(ok, 4000); })]).then(function () { return job ? null : load(); });
    }).catch(function () { $('lpsOut').innerHTML = '<p class="note" role="alert">' + esc(t('ap.failed')) + '</p>'; });
  }
  // co: a corporation's store; type: an item, shown in the stores that give it
  function to(co, type) {
    find = type || 0; q = ''; more = ROWS;
    if (!el) return;
    if ((co || type) && cfg.view !== 'store') { cfg.view = 'store'; store(); }   // a link leads into a store
    $('lpsQ').value = '';
    var was = cfg.co;
    if (co) { cfg.co = co; first = false; }
    if (!ready) return;
    if (co && !corp(co)) cfg.co = was;
    if (find) toFind();
    if (cfg.co !== was) { offers = null; state = ''; store(); }
  }
  function setLang() { if (ready) draw().then(function () { if (cfg.view === 'rank') ranking(); }).catch(function () { /* the old names stay */ }); }
  // the sync wrote the settings
  function reload() { if (el) { cfg = readCfg(api.load('lpCfg', null), A().HUBS); if (ready) { texts(); if (cfg.view === 'store') load(); else { offers = null; state = ''; ranking(); } } } }

  var pub = { SHARE: SHARE, pace: pace, withinDay: withinDay, gives: gives, needs: needs, counts: counts, value: value, times: times, order: order, thin: thin, sure: sure, fair: fair, dear: dear, record: record, historyNote: historyNote, TRUST: TRUST, RANK: RANK, points: points, stores: stores, SCOPE: SCOPE, index: index, sellers: sellers, readCfg: readCfg, FIRST: FIRST,
    dates: function () { return offers && { offers: at, prices: pricedAt }; },
    init: init, show: show, to: to, setLang: setLang, reload: reload };
  if (typeof module !== 'undefined' && module.exports) module.exports = pub;
  root.WCLpStore = pub;
}(typeof window !== 'undefined' ? window : globalThis));
