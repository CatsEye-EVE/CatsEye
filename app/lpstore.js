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
   Settings: 'lpCfg' (goes with the sync), points held per corporation with it.
   window.WCLpStore in a page, module.exports in Node (the pure parts, for the tests). */
(function (root) {
  'use strict';
  var ESI = 'https://esi.evetech.net/loyalty/stores/', DS = '/offers?compatibility_date=2026-11-19', TTL = 1800000;
  var ICON = 'https://images.evetech.net/types/', SIDES = ['buy', 'sell'], KINDS = ['', 'item', 'bp'], SORTS = ['per', 'profit', 'lp', 'vol'];
  var FIRST = 1000130;                                       // Sisters of EVE, until a corporation is chosen
  var ROWS = 25, ASK_MAX = 100, HAVE_MAX = 1e10, THIN = 0.5; // THIN: less than half an exchange is traded in a day
  var LI = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };

  // ---------- arithmetic ----------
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
    return { co: Number.isSafeInteger(s.co) && s.co > 0 ? s.co : FIRST, hub: pick(s.hub, hubs, hubs[0]), side: pick(s.side, SIDES, 'buy'), kind: pick(s.kind, KINDS, ''), thin: s.thin === true, have: have };
  }

  // ---------- page ----------
  var api = null, el = null, cfg = null, ready = false, job = 0, state = '', offers = null, at = 0, cache = {};
  var quotes = {}, books = {}, sums = {}, asked = {}, nAsked = 0, wait = 0, failed = 0, pricedAt = 0;
  var sort = { k: 'per', dir: -1 }, open = {}, more = ROWS, find = 0, q = '', timer = 0, held = false;
  function A() { return root.WCAppraisal; }
  function M() { return root.WCMkt; }
  function L() { return root.WC_LP; }
  function t() { return api.t.apply(null, arguments); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function few(n) { return n === 1 ? 1 : A().nf(n, 0); }
  function whole(v) { return v == null ? '–' : A().nf(Math.round(v), 0); }
  function per(v) { return v == null ? '–' : A().nf(v, Math.abs(v) < 100 ? 1 : 0); }
  function store() { api.save('lpCfg', cfg); }
  function corp(id) { return L().co.filter(function (c) { return c[0] === id; })[0]; }
  function tr(row, from) { return row[from + (LI[api.lang()] == null ? 1 : LI[api.lang()])] || row[from + 1]; }
  function corpName(id) { var c = corp(id); return c ? tr(c, 3) : '#' + id; }
  function hub() { return M().hub(cfg.hub); }
  function fees() { return M().fees(api.load('mktFees', null), cfg.hub); }
  function have() { return cfg.have[cfg.co] || 0; }
  function item(type, bp) {
    var x = '<img src="' + ICON + (+type) + '/icon?size=32" alt="" width="24" height="24" loading="lazy"><span>' + esc(A().typeName(type)) + '</span>';
    return (api.openItem ? '<button type="button" class="link icl" data-lpitem="' + (+type) + '" title="' + esc(t('ap.openItem')) + '">' + x + '</button>' : '<span class="icl">' + x + '</span>') +
      (bp ? ' <span class="st-tag" title="' + esc(t('lps.bpTip')) + '">' + esc(t('lps.bpc')) + '</span>' : '');
  }

  // ---------- prices ----------
  function sumOf(type) { return sums[type] || null; }
  function outPrice(type, n, side) {
    var b = books[type], s = quotes[type];
    if (b) return side === 'sell' ? M().quote(b, sumOf(type)).d.sell : M().deep(b, n).buy;
    return s ? s[side] : null;
  }
  function costPrice(type, n) { var b = books[type]; return b ? M().deep(b, n).sell : quotes[type] ? quotes[type].sell : null; }
  // units the buy orders at the hub take now; null while the book is not read
  function room(type) { var b = books[type]; return b ? b.buys.reduce(function (s, x) { return s + x.q; }, 0) : null; }
  function row(o) {
    var f = fees(), n = times(have(), o.lp_cost), P = { cost: costPrice, tax: f.tax, broker: f.broker, times: n };
    var of = function (side) { return value(o, L().bp, Object.assign({ side: side, out: function (type, k) { return outPrice(type, k, side); } }, P)); };
    var r = of(cfg.side), other = of(cfg.side === 'buy' ? 'sell' : 'buy'), s = sumOf(r.type);
    r.id = o.offer_id; r.other = other.per; r.times = n; r.vol = s ? s.vol30 : asked[r.type] === 'ok' ? 0 : null; r.room = room(r.type);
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
      if (!cfg.thin && !find && thin(r.vol, r.n)) { out.thin++; return; }
      rows.push(r);
    });
    out.rows = order(rows, sort.k, sort.dir);
    return out;
  }
  // order books and daily volume of the rows on screen that have none yet; other rows may come up, so it looks again after
  function look(id) {
    if (id !== job || !offers) return;
    var list = table().rows.slice(0, more), types = {};
    list.forEach(function (r) { if (!asked[r.type]) types[r.type] = 'out'; r.need.forEach(function (x) { if (!x.mat && !asked[x.type]) types[x.type] = types[x.type] || 'need'; }); });
    var todo = Object.keys(types).slice(0, Math.max(0, ASK_MAX + more - ROWS - nAsked));
    if (!todo.length) return;
    todo.forEach(function (type) {
      var bg = { background: true }, live = function () { return id === job; };
      asked[type] = 'wait'; nAsked++; wait++;
      Promise.all([M().hubBook(hub(), +type, bg).then(function (b) { if (live()) books[type] = b.st; }, function () { if (live()) failed++; }),
        types[type] === 'out' ? M().historyAt(hub(), +type, bg).then(function (h) { if (live()) { sums[type] = M().summary(h); asked[type] = 'ok'; } }, function () { /* no volume shown */ }) : null])
        .then(function () { if (!live()) return; wait--; later(); if (!wait) look(id); });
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
    state = 'load'; offers = null; quotes = {}; books = {}; sums = {}; asked = {}; nAsked = wait = failed = 0; open = {}; more = ROWS;
    paint();
    return readOffers(co).then(function (c) {
      if (id !== job) return null;
      var types = {};
      c.l.filter(counts).forEach(function (o) { types[gives(o, L().bp).type] = 1; needs(o, L().bp).forEach(function (x) { types[x.type] = 1; }); });
      return M().stationPrices(M().hub(market).station, Object.keys(types).map(Number)).then(function (p) {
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
    return Object.keys(by).map(function (f) { return [f, f >= 0 ? tr(L().fa[f], 1) : t('lps.others')]; }).sort(coll).map(function (f) {
      return '<optgroup label="' + esc(f[1]) + '">' + opts(by[f[0]].sort(coll), cfg.co) + '</optgroup>';
    }).join('');
  }
  function form() {
    var h = have();
    write($('lpsTop'), field(t('lps.corp'), '<select id="lpsCo" data-lp="co">' + corpOpts() + '</select>', ' lps-co') +
      field(t('lps.have'), '<input type="text" inputmode="numeric" autocomplete="off" data-lp="have" placeholder="0" value="' + (h ? esc(A().nf(h, 0)) : '') + '">') +
      field(t('mkt.hub'), '<select data-lp="hub">' + opts(A().HUBS.map(function (k) { return [k, A().marketName(k)]; }), cfg.hub) + '</select>') +
      field(t('pi.sell'), '<select data-lp="side">' + opts([['buy', t('pi.sellB')], ['sell', t('pi.sellS')]], cfg.side) + '</select>'));
    write($('lpsGo'), (api.openAgents ? '<button type="button" data-lpgo="agents">' + esc(t('lps.agents')) + '</button><button type="button" data-lpgo="store">' + esc(t('lps.where')) + '</button>' : ''));
    write($('lpsFind'), find ? '<p class="lps-find"><span>' + esc(t('lps.find', few(sellers(L(), find).length))) + '</span> ' + item(find) + ' <button type="button" class="mbtn" data-lpall>' + esc(t('lps.all')) + '</button></p>' : '');
  }
  // what finds the focused control again after its part of the page is written anew
  function spot(box) {
    var n = document.activeElement;
    if (!n || !box || !box.contains(n)) return null;
    var a = Array.prototype.filter.call(n.attributes, function (x) { return /^data-lp/.test(x.name); })[0];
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
  function part(x) { return line(item(x.type), '×' + A().nf(x.n, 0), x.isk == null ? null : -x.isk); }
  function detail(r) {
    var f = fees(), own = r.need.filter(function (x) { return !x.mat; }), mats = r.need.filter(function (x) { return x.mat; }), word = function (k) { return '<span>' + esc(t(k)) + '</span>'; };
    var cut = A().nf((f.tax + (cfg.side === 'sell' ? f.broker : 0)) * 100, 2) + '%';
    return '<ul class="rf-out">' + line(word('lps.sold'), '×' + A().nf(r.n, 0), r.gross) + (r.fee > 0 ? line(word('lps.fee'), cut, -r.fee) : '') + (r.isk ? line(word('lps.isk'), '', -r.isk) : '') + own.map(part).join('') +
      (mats.length ? '<li class="lps-sub"><b>' + esc(t('lps.mats')) + '</b></li>' + mats.map(part).join('') : '') + line('<b>' + esc(t('lps.profit')) + '</b>', '', r.profit, 'lps-sum') + '</ul>' +
      (r.bp ? '<p class="note">' + esc(t('lps.bpNote')) + '</p>' : '');
  }
  function warn(r) {
    var n = r.n * Math.max(1, r.times), days = r.vol > 0 ? n / r.vol : 0, l = [];
    if (cfg.side === 'buy' && r.room != null && r.room < n) l.push(t('lps.room', A().nf(r.room, 0)));
    if (r.vol === 0) l.push(t('lps.noTrade')); else if (days >= 2) l.push(t('lps.days', A().nf(days, days < 10 ? 1 : 0)));
    return l.length ? '<small class="rf-why">' + esc(l.join(' · ')) + '</small>' : '';
  }
  function tableRow(r) {
    var o = !!open[r.id], cell = function (l, html, cls) { return '<td class="cnum' + (cls || '') + '" data-l="' + esc(l) + '">' + html + '</td>'; }, lp = have() > 0;
    return '<tr><td class="cname"><div class="rf-n"><button type="button" class="pi-more" data-lpmore="' + r.id + '" aria-expanded="' + o + '" aria-label="' + esc(t('lps.more')) + '" title="' + esc(t('lps.more')) + '">' + (o ? '−' : '+') + '</button><div><div class="rf-i">' + item(r.type, r.bp) +
      (r.n > 1 ? '<span class="rf-x">×' + A().nf(r.n, 0) + '</span>' : '') + '</div>' + warn(r) + '</div></div></td>' +
      cell(t('lps.per'), '<b>' + per(r.per) + '</b><small title="' + esc(t(cfg.side === 'buy' ? 'pi.sellS' : 'pi.sellB')) + '">' + esc(t(cfg.side === 'buy' ? 'lps.asSell' : 'lps.asBuy', per(r.other))) + '</small>', r.per > 0 ? ' lps-per' : ' lps-per down') +
      (lp ? cell(t('lps.mine'), r.times ? whole(r.profit * r.times) + '<small>' + esc(t('lps.times', few(r.times))) + '</small>' : '–<small>' + esc(t('lps.short')) + '</small>') : '') +
      cell(t('lps.profit'), whole(r.profit)) + cell(t('lps.lp'), whole(r.lp) + (r.cost ? '<small>+ ' + whole(r.cost) + ' ISK</small>' : '')) +
      cell(t('mkt.vol30'), r.vol == null ? '–' : A().nf(r.vol, r.vol < 10 ? 1 : 0)) + '</tr>' + (o ? '<tr class="rf-sub"><td colspan="' + (lp ? 6 : 5) + '">' + detail(r) + '</td></tr>' : '');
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
    // the best of all, whatever the table is sorted by; with points held, the best that they pay for
    var top = order(l, 'per', -1).filter(function (r) { return !lp || r.times; })[0];
    if (top && !q && !find) {
      h += '<p class="rf-say" role="status">' + esc(t(top.per > 0 ? 'lps.best' : 'lps.loss', A().typeName(top.type), per(top.per))) + '</p>';
      h += '<div class="rf-cards">' + card(t('lps.per'), per(top.per) + ' <i>ISK</i>', esc(t(cfg.side === 'buy' ? 'pi.sellB' : 'pi.sellS')), true) + card(t('lps.profit'), whole(top.profit) + ' <i>ISK</i>', esc(whole(top.lp) + ' ' + t('lps.unit'))) +
        card(t('lps.mine'), lp ? whole(top.profit * top.times) + ' <i>ISK</i>' : '–', esc(lp ? t('lps.times', few(top.times)) : t('lps.enter'))) + '</div>';
    }
    h += '<div class="ap-bar"><div class="ch-seg ap-seg" role="group" aria-label="' + esc(t('ap.show')) + '">' + KINDS.map(function (k) { return '<button type="button" data-lpkind="' + k + '" aria-pressed="' + (cfg.kind === k) + '">' + esc(t(k === 'bp' ? 'lps.bpc' : k ? 'lps.items' : 'rfn.allRows')) + '</button>'; }).join('') + '</div>' +
      '<label class="check"><input type="checkbox" data-lpthin="1"' + (cfg.thin ? ' checked' : '') + '> <span>' + esc(t('lps.thin')) + '</span></label></div>';
    h += l.length ? '<div class="mscroll"><table class="mtable mc ap-t rf-t lps-t"><thead><tr><th>' + esc(t('ap.item')) + '</th>' + th('per', t('lps.per')) + (lp ? '<th class="cnum">' + esc(t('lps.mine')) + '</th>' : '') + th('profit', t('lps.profit')) + th('lp', t('lps.lp')) + th('vol', t('mkt.vol30')) + '</tr></thead><tbody>' +
      l.slice(0, more).map(tableRow).join('') + '</tbody></table></div>' : '<p class="note">' + esc(t(x.none.length ? 'lps.noPrice' : 'lps.none')) + '</p>';
    if (l.length > more) h += '<button type="button" class="link" data-lpnext>' + esc(t('mkt.moreN', A().nf(l.length - more, 0))) + '</button>';
    h += '<p class="note">' + esc(stateLine()) + '</p>' + (x.thin ? '<p class="note">' + esc(t('lps.hidden', few(x.thin))) + '</p>' : '') + (x.skip ? '<p class="note">' + esc(t('lps.skipped', few(x.skip))) + '</p>' : '');
    return h + '<p class="note">' + esc(t('lps.note')) + '</p>';
  }
  function paint() { if (ready) write($('lpsOut'), html()); }
  function later() {
    if (timer) return;
    timer = setTimeout(function () { timer = 0; if (held) later(); else paint(); }, 300);
  }
  function texts() {
    $('lpsH').textContent = t('util.lp'); $('lpsWhat').textContent = t('lps.what');
    $('lpsQ').placeholder = t('lps.search'); $('lpsQ').setAttribute('aria-label', t('lps.search'));
    form();
  }

  function onClick(e) {
    var b = e.target.closest('button'), d = b && b.dataset;
    if (!b) return;
    if (d.lpitem) api.openItem(+d.lpitem);
    else if (d.lpgo) api.openAgents(cfg.co, d.lpgo === 'store');
    else if (d.lpmore) { open[d.lpmore] = !open[d.lpmore]; paint(); }
    else if (d.lpsort) { sort = { k: d.lpsort, dir: sort.k === d.lpsort ? -sort.dir : d.lpsort === 'lp' ? 1 : -1 }; paint(); look(job); }
    else if (d.lpkind != null) { cfg.kind = d.lpkind; store(); more = ROWS; paint(); look(job); }
    else if (d.lpnext != null) { more += ROWS; paint(); look(job); }
    else if (d.lpretry != null) load();
    else if (d.lpall != null) { find = 0; form(); paint(); look(job); }
  }
  function onChange(e) {
    var n = e.target, d = n.dataset, v = n.value;
    if (d.lpthin) { cfg.thin = n.checked; store(); paint(); look(job); return; }
    if (d.lp === 'co') { cfg.co = +v; store(); form(); load(); }
    else if (d.lp === 'hub') { cfg.hub = pick(v, A().HUBS, cfg.hub); store(); load(); }
    else if (d.lp === 'side') { cfg.side = pick(v, SIDES, cfg.side); store(); paint(); look(job); }
    else if (d.lp === 'have') {
      var c = A().count(v);
      if (c && c <= HAVE_MAX) cfg.have[cfg.co] = c; else if (!c) delete cfg.have[cfg.co];
      n.value = have() ? A().nf(have(), 0) : '';
      store(); paint(); look(job);
    }
  }

  // a: the utility tab's api; box: the page's section
  function init(a, box) {
    api = a; el = box; ready = false;
    A().use(a);
    cfg = readCfg(api.load('lpCfg', null), A().HUBS);
    el.innerHTML = '<div class="card util-own rf lps"><h2 class="util-h" id="lpsH"></h2><p class="note" id="lpsWhat"></p><div class="pi-set lps-top" id="lpsTop"></div><div class="actions lps-go" id="lpsGo"></div><div id="lpsFind"></div>' +
      '<input type="search" id="lpsQ" class="lps-q" autocomplete="off" spellcheck="false"><div id="lpsOut"></div></div>';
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
    if (ready) { texts(); if (!offers && state !== 'load' || offers && Date.now() - at > TTL) load(); else { paint(); look(job); } return; }
    draw().then(load).catch(function () { $('lpsOut').innerHTML = '<p class="note" role="alert">' + esc(t('ap.failed')) + '</p>'; });
  }
  // co: a corporation's store; type: an item, shown in the stores that give it
  function to(co, type) {
    find = type || 0; q = ''; more = ROWS;
    if (!el) return;
    $('lpsQ').value = '';
    var was = cfg.co;
    if (co) cfg.co = co;
    if (!ready) return;
    if (co && !corp(co)) cfg.co = was;
    if (find) toFind();
    if (cfg.co !== was) { offers = null; state = ''; store(); }
  }
  function setLang() { if (ready) draw().catch(function () { /* the old names stay */ }); }
  function reload() { if (el) { cfg = readCfg(api.load('lpCfg', null), A().HUBS); if (ready) { texts(); load(); } } }   // the sync wrote the settings

  var pub = { gives: gives, needs: needs, counts: counts, value: value, times: times, order: order, thin: thin, index: index, sellers: sellers, readCfg: readCfg, FIRST: FIRST,
    init: init, show: show, to: to, setLang: setLang, reload: reload };
  if (typeof module !== 'undefined' && module.exports) module.exports = pub;
  root.WCLpStore = pub;
}(typeof window !== 'undefined' ? window : globalThis));
