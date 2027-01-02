/* Tools tab, PLEX, Omega and Skill Extractor sales: what a sale was really worth, with the PLEX price and the exchange rate of its day.
   Two sales of 20% are not the same: how much ISK a PLEX brings, and how much of one's own money a dollar costs, move more
   than the discount does. So every sale is put on one scale:
   - PLEX: money for 1,000,000,000 ISK = dollars for the pack / PLEX in it / ISK a PLEX traded at that day x 1,000,000,000
   - Omega: money for a month. Bought for PLEX it counts at what those PLEX cost in the EVE Store that day (the VALUE pack,
     a confirmed sale of that day included); PLEX that came with a pack are taken off the same way.
   - Skill Extractors: money for one, from either store the same way. Beside it what one trades at in Jita that day: bought
     there with ISK from PLEX, and what the stores' extractors bring when they are sold for ISK instead of PLEX.
   Dollars are the base for everybody, since the prices CCP announces are in dollars; the currency of one's language, or the
   one chosen, stands on top at that day's rate. A sale whose notice does not give the price of the pack (u in the data) is
   shown and takes no part in the ranking.
   Steam sells the same packs at prices of its own in every currency. They are what one pays, so no exchange rate comes in;
   there is no record of them before 26 December 2026, so past sales are the EVE Store's.
   In euros and pounds the EVE Store has prices of its own as well: the figure in dollars is the one in euros, 0.8 of it the one
   in pounds, whatever the exchange rate (its notices give all three; forums.eveonline.com/t/494478 for 2025).
   Data: data/sales.json (tools/build_sales.py). Settings: 'saleCfg'.
   window.WCSale in a page, module.exports in Node (the pure parts, for the tests). */
(function (root) {
  'use strict';
  var PACKS = [500, 1000, 1500, 3000, 6000, 12000, 20000], MONTHS = [1, 3, 6, 12, 24], EXTS = [1, 10, 50], VALUE = 1000;
  var OWN = { ko: 'KRW', ja: 'JPY', ru: 'RUB', de: 'EUR', es: 'EUR', fr: 'EUR' }, BILLION = 1e9, DAY = 864e5, NEAR = 10, FIXED = { EUR: 1, GBP: .8 }, ROWS = 6, LINES = ['v', 'isk', 'fx'], SPANS = [0, 2, 1];
  // kinds of sales in a view: in money, in PLEX
  var KINDS = { plex: ['plex'], omega: ['oc', 'op'], ext: ['xc', 'xp'] };
  function inPlex(k) { return k === 'op' || k === 'xp'; }

  // ---------- arithmetic ----------
  function ms(iso) { return Date.parse(iso + 'T00:00:00Z'); }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  // data/sales.json -> {cur, list, sales, days: [{d, isk, ext: ISK for a Skill Extractor or 0, fx: {USD: 1, KRW: ...}}], shop}
  function unpack(D) {
    return { at: D.at, cur: ['USD'].concat(D.cur), list: D.list, sales: D.sales, shop: D.shop || null, steam: D.steam || null, days: D.days.map(function (r, n) {
      var fx = { USD: 1 };
      D.cur.forEach(function (c, i) { if (r[i + 2]) fx[c] = r[i + 2]; });
      return { d: r[0], isk: r[1], ext: D.ext && D.ext[n] || 0, fx: fx };
    }) };
  }
  // the numbers of a day: its own, or the last ones before it, NEAR days back at most
  function dayOf(D, d) {
    var l = D.days, a = 0, b = l.length - 1, at = -1;
    while (a <= b) { var m = (a + b) >> 1; if (l[m].d <= d) { at = m; a = m + 1; } else b = m - 1; }
    return at >= 0 && ms(d) - ms(l[at].d) <= NEAR * DAY ? l[at] : null;
  }
  // what a pack or a term costs without a sale
  function full(D, k, n, d) {
    var v = null;
    (D.list[k] || []).forEach(function (x) { if (x[0] <= d) v = x[1][n]; });
    return v == null ? null : v;
  }
  function cents(v) { return Math.round(v * 100) / 100; }
  // the last day of a sale; one that only the store's page showed runs until it is gone from there
  function lastDay(s) { return s.e || (s.a ? s.t : ''); }
  function runs(s, d) { return s.s <= d && lastDay(s) >= d; }
  // the sale of a kind on a day that has this pack, the deepest one; sure: confirmed ones only
  function running(D, k, n, d, sure) {
    return D.sales.filter(function (s) { return s.k === k && s.p[n] != null && runs(s, d) && !(sure && s.u); }).sort(function (a, b) { return off(D, b, n) - off(D, a, n); })[0] || null;
  }
  // the discount in percent, whichever way the notice put it
  function off(D, s, n) {
    if (s.p[n] == null) return null;
    if (!inPlex(s.k)) return s.p[n];
    var f = full(D, s.k, n, s.s);
    return f ? (1 - s.p[n] / f) * 100 : null;
  }
  // dollars for one PLEX on a day
  function plexUsd(D, d) {
    var f = full(D, 'plex', VALUE, d), s = running(D, 'plex', VALUE, d, true);
    return f == null ? null : cents(f * (1 - (s ? s.p[VALUE] : 0) / 100)) / VALUE;
  }
  function row(D, d, usd, more) {
    var y = dayOf(D, d);
    return y && usd != null ? Object.assign({ d: d, usd: usd, isk: y.isk, ext: y.ext, fx: y.fx }, more) : null;
  }
  // a pack bought for so many dollars on a day -> {d, pay: dollars, usd: dollars for a billion ISK, isk: ISK for a PLEX, fx}
  function plexAt(D, d, n, pay) { var y = dayOf(D, d); return y && pay != null ? row(D, d, pay / n / y.isk * BILLION, { pay: pay }) : null; }
  // a term of Omega or a pack of extractors -> {d, pay (dollars or PLEX, all of it), usd: dollars for a month or an extractor,
  // plex: PLEX for it or 0, bill: ISK for it}
  function unitAt(D, d, k, n, pay, bonus, p) {
    var y = dayOf(D, d);
    if (p === undefined) p = plexUsd(D, d);
    if (!y || p == null || pay == null) return null;
    var usd = (inPlex(k) ? pay * p : pay - (bonus || 0) * p) / n;
    return row(D, d, usd, { pay: pay, plex: inPlex(k) ? pay / n : 0, bill: usd / p * y.isk, bonus: bonus || 0 });
  }
  // a sale for a pack (kind 'plex') or a term, on the scale of the page; null when the sale does not have it
  function worth(D, s, n) {
    var v = s.p[n], f = full(D, s.k, n, s.s);
    if (v == null || f == null) return null;
    var pay = inPlex(s.k) ? v : cents(f * (1 - v / 100)), r = s.k === 'plex' ? plexAt(D, s.s, n, pay) : unitAt(D, s.s, s.k, n, pay, s.b && s.b[n]);
    return r && Object.assign(r, { sale: s, k: s.k, off: off(D, s, n), full: f });
  }
  // the same without a sale, on any day
  function plain(D, d, k, n) { var f = full(D, k, n, d); return k === 'plex' ? plexAt(D, d, n, f) : unitAt(D, d, k, n, f); }
  // what a dollar of the store's price is in a currency: fixed where the store asks for it, else the rate of the day
  function per(fx, cur) { return FIXED[cur] || fx[cur] || null; }
  function money(r, cur) { return r && per(r.fx, cur) ? r.usd * per(r.fx, cur) : null; }
  // every sale with this pack, newest first
  function worths(D, kinds, n) { return D.sales.filter(function (s) { return kinds.indexOf(s.k) >= 0; }).map(function (s) { return worth(D, s, n); }).filter(Boolean); }
  // a store's reading [list, asked] of an earlier day, as it stands on day d: a sale of the list that ended since is over
  function since(D, k, n, at, d, x) {
    var s = x && x[1] < x[0] ? running(D, k, n, at.slice(0, 10), true) : null;
    return s && s.e && s.e < d ? [x[0], x[0]] : x;
  }
  function read(D, d, S) { return S && ms(d) - ms(S.at.slice(0, 10)) <= 2 * DAY; }
  // today: {row, off, sale or null}. The store's page counts before the list when it was read within two days, unless a
  // sale of the list began since
  function today(D, k, n, d) {
    var s = running(D, k, n, d, true), at = D.days[D.days.length - 1].d;
    var shop = !inPlex(k) && read(D, d, D.shop) && D.shop[k] && !(s && s.s > D.shop.at.slice(0, 10)) ? since(D, k, n, D.shop.at, d, D.shop[k][n]) : null;
    var f = shop ? shop[0] : full(D, k, n, d), pay = shop ? shop[1] : s ? (inPlex(k) ? s.p[n] : cents(f * (1 - s.p[n] / 100))) : f;
    if (dayOf(D, d)) at = d;   // else the newest numbers there are, with their day
    // Only the market numbers can be old. What costs PLEX counts at the pack price shown today.
    var pack = k !== 'plex' && today(D, 'plex', VALUE, d);
    var r = k === 'plex' ? plexAt(D, at, n, pay) : unitAt(D, at, k, n, pay, s && s.b && s.b[n], pack && pack.row.pay / VALUE);
    return r && { row: r, off: f ? (1 - pay / f) * 100 : 0, full: f, sale: pay < f || s && s.b && s.b[n] ? s : null, day: dayOf(D, at).d };
  }
  // what Steam asks for a pack or a term in a currency -> [list, asked] or null
  function steamAt(S, cur) { return S && (S.times ? S.times[cur] : S.at); }
  function steam(D, k, n, cur, d) {
    var S = D.steam, at = steamAt(S, cur), p = at && read(D, d, { at: at }) && S.log.length ? S.log[S.log.length - 1][1][cur] : null;
    return p && p[k] && p[k][n] ? since(D, k, n, at, d, p[k][n]) : null;
  }
  // Each change lasts until the next one. Count only days Steam answered in this currency.
  function steamThen(D, s, n, cur) {
    var S = D.steam, at = steamAt(S, cur), best = null;
    if (!at || s.k !== 'plex' && s.k !== 'oc') return null;
    var end = lastDay(s) || s.s, seen = S.seen && S.seen[cur];
    if (at.slice(0, 10) < end) end = at.slice(0, 10);
    S.log.forEach(function (x, i) {
      var p = x[1][cur] && x[1][cur][s.k][n], next = S.log[i + 1], start = x[0] > s.s ? x[0] : s.s;
      if (!p || p[1] >= p[0] || start > end || next && next[0] <= start) return;
      if (seen && !seen.some(function (d) { return d >= start && d <= end && (!next || d < next[0]); })) return;
      if (best == null || p[1] < best) best = p[1];
    });
    return best;
  }
  // every place that sells it now, cheapest first, v on the scale of the page in the chosen currency
  // -> [{at: eve, steam, nes or jita, v, ask, cur: of ask (USD, the chosen one, PLEX, ISK), off, sale, via: where its PLEX are cheapest, bill}]
  function offers(D, view, n, cur, d) {
    var K = KINDS[view], a = today(D, K[0], n, d), p = steam(D, K[0], n, cur, d), y = a && dayOf(D, a.day), out = [];
    if (!a || !per(y.fx, cur)) return out;
    out.push({ at: 'eve', v: money(a.row, cur), ask: a.row.pay, cur: 'USD', off: a.off, sale: a.sale });
    if (p) out.push({ at: 'steam', v: view === 'plex' ? p[1] / n / y.isk * BILLION : p[1] / n, ask: p[1], cur: cur, off: (1 - p[1] / p[0]) * 100, sale: null });
    if (K[1]) {
      var eve = today(D, 'plex', VALUE, d).row.pay / VALUE * per(y.fx, cur), one = steam(D, 'plex', VALUE, cur, d), st = one ? one[1] / VALUE : Infinity;
      var via = st < eve * .9999 ? 'steam' : 'eve', plex = Math.min(eve, st), o = today(D, K[1], n, d);
      if (o) out.push({ at: 'nes', v: plex * o.row.plex, ask: o.row.pay, cur: 'PLEX', off: o.off, sale: o.sale, via: via, bill: o.row.bill });
      if (view === 'ext' && y.ext) out.push({ at: 'jita', v: plex * y.ext / y.isk, ask: y.ext, cur: 'ISK', off: 0, sale: null, via: via, bill: y.ext });
    }
    return out.sort(function (q, r) { return q.v - r.v; });
  }
  // money for a billion ISK when they are sold, v being the money for one of them and ext the ISK it brings
  function sold(v, ext) { return v == null || !ext ? null : v / ext * BILLION; }
  // how many confirmed sales of the past were cheaper than v in a currency -> {n, of, best: the cheapest, worst: the dearest}
  function standing(rows, v, cur, not) {
    var l = rows.filter(function (r) { return !r.sale.u && [].concat(not || []).indexOf(r.sale) < 0 && money(r, cur) != null; }), end = function (sign) { return l.reduce(function (m, r) { return !m || (money(r, cur) - money(m, cur)) * sign < 0 ? r : m; }, null); };
    return { of: l.length, n: l.filter(function (r) { return money(r, cur) < v; }).length, best: end(1), worst: end(-1), rows: l };
  }
  // v against them in one word; '' when there are too few to say
  function level(b) { return b.of < 5 ? '' : b.n <= b.of / 3 ? 'lo' : b.n <= b.of * 2 / 3 ? 'mid' : 'hi'; }
  // the cheapest sale with this pack that began in each month -> {year: [12 x row or null]}, years without a gap. The discount
  // in percent says little: 48% off 500 PLEX, 42% off 1,000 and 20% off 20,000 came to the same money (September 2026)
  function calendar(D, kinds, n, cur) {
    var out = {}, l = worths(D, kinds, n).filter(function (r) { return money(r, cur) != null; }), last = +D.days[D.days.length - 1].d.slice(0, 4);
    if (!l.length) return out;
    l.forEach(function (r) { last = Math.max(last, +r.d.slice(0, 4)); });   // prices can lag into January
    for (var y = +D.days[0].d.slice(0, 4); y <= last; y++) out[y] = [null, null, null, null, null, null, null, null, null, null, null, null];
    l.forEach(function (r) {
      var a = out[r.d.slice(0, 4)], m = +r.d.slice(5, 7) - 1, o = a && a[m];
      if (a && (!o || !!o.sale.u > !!r.sale.u || !!o.sale.u === !!r.sale.u && money(r, cur) < money(o, cur))) a[m] = r;
    });
    return out;
  }
  // PLEX put aside in one sale and spent on Omega in a later one: for every confirmed sale of the New Eden Store with this term
  // the confirmed PLEX sale of the year before that made a month cheapest -> [{sale, buy, off, lag: days, v, then}], newest
  // first. v and then: money for a month at the rate of the day the PLEX were bought; then: bought on the day of the Omega
  // sale instead, null when a PLEX sale nobody could confirm was on. PLEX keep their number, so their ISK price has no part
  function ahead(D, n, pack, cur) {
    return D.sales.filter(function (s) { return s.k === 'op' && !s.u && s.p[n] != null; }).map(function (s) {
      var cost = function (d, less) { var y = dayOf(D, d), f = full(D, 'plex', pack, d); return y && per(y.fx, cur) && f != null ? s.p[n] * cents(f * (1 - less / 100)) / pack / n * per(y.fx, cur) : null; };
      var l = D.sales.filter(function (b) { return b.k === 'plex' && !b.u && b.p[pack] != null && b.s <= (lastDay(s) || s.s) && ms(s.s) - ms(b.s) <= 366 * DAY; })
        .map(function (b) { return { sale: s, buy: b, off: b.p[pack], lag: Math.max(0, Math.round((ms(s.s) - ms(b.s)) / DAY)), v: cost(b.s, b.p[pack]) }; })
        .filter(function (x) { return x.v != null; }).sort(function (a, b) { return a.v - b.v || a.lag - b.lag; });
      var on = running(D, 'plex', pack, s.s);
      return l[0] && Object.assign(l[0], { then: on && on.u ? null : cost(s.s, on ? on.p[pack] : 0) });
    }).filter(Boolean);
  }
  // round numbers for an axis from lo to hi, about n of them
  function ticks(lo, hi, n) {
    var raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), step = [1, 2, 2.5, 5, 10].filter(function (x) { return x * p >= raw; })[0] * p, out = [];
    for (var k = Math.floor(lo / step); k <= Math.ceil(hi / step); k++) out.push(+(k * step).toPrecision(12));
    return out;
  }
  function readCfg(v) {
    v = v && typeof v === 'object' ? v : {};
    return { view: KINDS.hasOwnProperty(v.view) ? v.view : 'plex', pack: PACKS.indexOf(v.pack) >= 0 ? v.pack : 1000, mon: MONTHS.indexOf(v.mon) >= 0 ? v.mon : 12, ext: EXTS.indexOf(v.ext) >= 0 ? v.ext : 10, ahead: !!v.ahead, hide: Array.isArray(v.hide) ? LINES.filter(function (k) { return v.hide.indexOf(k) >= 0; }).slice(0, LINES.length - 1) : [], span: SPANS.indexOf(v.span) >= 0 ? v.span : 0, stock: PACKS.indexOf(v.stock) >= 0 ? v.stock : 1000, cur: typeof v.cur === 'string' && /^[A-Z]{3}$/.test(v.cur) ? v.cur : '' };
  }

  // ---------- page ----------
  var api = null, el = null, cfg = null, D = null, ask = null, sort = { k: 'd', up: false }, all = false, sized = null;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function t() { return api.t.apply(null, arguments); }
  function cur() { var c = cfg.cur || OWN[api.lang()] || 'USD'; return !D || D.days[D.days.length - 1].fx[c] ? c : 'USD'; }   // no rate of today, no comparison with today
  function kinds() { return KINDS[cfg.view]; }
  function by(p, o, x) { return { plex: p, omega: o, ext: x }[cfg.view]; }   // the one of the view
  function size() { return by(cfg.pack, cfg.mon, cfg.ext); }
  function cash(v, c) {
    if (v == null) return '–';
    var d = c === 'KRW' || c === 'JPY' ? 0 : c === 'RUB' && v >= 100 ? 0 : 2;
    return new Intl.NumberFormat(api.lang(), { style: 'currency', currency: c, currencyDisplay: c === 'USD' ? 'narrowSymbol' : 'symbol', minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  }
  function isk(v) {   // 5.26M, 1.18B: ISK in M, B and T in every language, as players write it
    var u = v >= 999.995e9 ? [1e12, 'T'] : v >= 999.995e6 ? [1e9, 'B'] : [1e6, 'M'];
    return new Intl.NumberFormat(api.lang(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v / u[0]) + u[1] + ' ISK';
  }
  function rate(v) { return new Intl.NumberFormat(api.lang(), { maximumSignificantDigits: 5 }).format(v); }
  function pc(v) { return new Intl.NumberFormat(api.lang(), { style: 'percent', maximumFractionDigits: v % 1 > .05 && v % 1 < .95 && v < 20 ? 1 : 0 }).format(v / 100); }
  function date(d, o) { return new Intl.DateTimeFormat(api.lang(), Object.assign({ timeZone: 'UTC' }, o || { year: 'numeric', month: 'short', day: 'numeric' })).format(ms(d)); }
  function months(n) { return new Intl.NumberFormat(api.lang(), { style: 'unit', unit: 'month', unitDisplay: 'long' }).format(n); }
  function name(c) { try { return new Intl.DisplayNames([api.lang()], { type: 'currency' }).of(c); } catch (e) { return c; } }
  // the chosen currency with the dollars under it; dollars alone when they are the choice
  function both(r, tag) { var c = cur(); return c === 'USD' || money(r, c) == null ? '<' + tag + '>' + cash(r.usd, 'USD') + '</' + tag + '>' : '<' + tag + '>' + cash(money(r, c), c) + '</' + tag + '><small>' + cash(r.usd, 'USD') + '</small>'; }
  function floats() { return cur() !== 'USD' && !FIXED[cur()]; }   // the exchange rate has a part in it
  function tag(v) { return FIXED[cur()] ? cash(cents(v * FIXED[cur()]), cur()) : cash(v, 'USD'); }   // a price of the EVE Store
  function main(r) { var c = cur(), v = money(r, c); return v == null ? cash(r.usd, 'USD') : cash(v, c); }
  function span(s) {
    var e = lastDay(s), a = date(s.s);
    if (!e) return a;
    if (!s.e && runs(s, iso(Date.now()))) return a + ' –';   // nobody but the store's page knows when it ends
    return a + ' – ' + (e.slice(0, 7) === s.s.slice(0, 7) ? date(e, { day: 'numeric' }) : e.slice(0, 4) === s.s.slice(0, 4) ? date(e, { month: 'short', day: 'numeric' }) : date(e));
  }
  function how(k) { return t(inPlex(k) ? 'sale.op' : 'sale.oc'); }
  function pieces(n) { return t('sale.ext.n', api.num(n)); }

  function field(label, k, list, v) {
    return '<label class="pi-f"><span>' + esc(label) + '</span><select data-sale="' + k + '">' + list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></label>';
  }
  // every pack or term with what it comes to now, wherever that is cheapest
  function choices(l, view, text) {
    var d = iso(Date.now()), c = cur();
    return l.map(function (n) { var o = offers(D, view, n, c, d)[0]; return [n, text(n) + (o ? ' · ' + cash(o.v, c) : '')]; });
  }
  function packs(k, v) { return field(t('sale.pack'), k, choices(PACKS, 'plex', function (n) { return api.num(n) + ' PLEX'; }), v); }
  function form() {
    $('slView').innerHTML = ['plex', 'omega', 'ext'].map(function (v) { return '<button type="button" data-saleview="' + v + '" aria-pressed="' + (cfg.view === v) + '">' + esc(v === 'plex' ? 'PLEX' : t(v === 'omega' ? 'sale.omega' : 'sale.ext')) + '</button>'; }).join('');
    $('slTop').innerHTML = (cfg.view === 'plex' ? packs('pack', cfg.pack) : cfg.view === 'omega' ? field(t('sale.term'), 'mon', choices(MONTHS, 'omega', months), cfg.mon) : field(t('sale.ext.pack'), 'ext', choices(EXTS, 'ext', pieces), cfg.ext)) +
      field(t('sale.cur'), 'cur', D.cur.map(function (c) { return [c, c + ' · ' + name(c)]; }), cur());
    $('slWhat').textContent = t(by('sale.what', 'sale.whatO', 'sale.whatX'));
  }
  function until(s) { return !s ? '' : s.e ? ' · ' + t('sale.until', date(s.e, { month: 'short', day: 'numeric' })) : ''; }
  function place(k) { return t({ eve: 'sale.oc', steam: 'sale.steam', nes: 'sale.op', jita: 'sale.jita' }[k]); }
  // what one hands over there: 1,000 PLEX for $36.00 · 20% off · until 3 Jan
  function deal(o) {
    var via = o.via ? ' · ' + t('sale.via', place(o.via)) : '';
    if (o.cur === 'ISK') return pieces(1) + ' ' + isk(o.ask) + via;
    var ask = o.cur === 'PLEX' ? api.num(o.ask) + ' PLEX' : o.at === 'eve' ? tag(o.ask) + (floats() ? ' (' + t('sale.conv') + ')' : '') : cash(o.ask, o.cur);
    return by(api.num(size()) + ' PLEX', months(size()), pieces(size())) + ' ' + ask + ' · ' + (o.off > .5 ? t('sale.nowOff', pc(o.off)) + until(o.sale) : t('sale.nowFull')) + via;
  }
  // the answer at a glance: cheap or not, the money over its place among the past sales, and every place that sells it
  function top() {
    var n = size(), c = cur(), l = offers(D, cfg.view, n, c, iso(Date.now())), x = l[0];
    if (!x) return '';
    var b = standing(worths(D, kinds(), n), x.v, c, l.map(function (o) { return o.sale; }).filter(Boolean)), lv = level(b), ranked = b.of > 1, dear = l[l.length - 1].v;
    return '<section class="sl-hero' + (lv ? ' ' + lv : '') + '" style="--at:' + (ranked ? b.n / b.of * 100 : 0).toFixed(2) + '">' + (ranked ? '<h3 class="sl-say">' + (lv ? esc(t('sale.' + lv)) : '') + '<span>' + esc(t('sale.rank', b.n, b.of)) + '</span></h3>' : '') + '<div class="sl-two"><div class="sl-where">' +
      '<p class="sl-big"><span>' + esc(t('sale.now')) + '</span> <b>' + esc(cash(x.v, c)) + '</b> / ' + esc(by('1B ISK', t('sale.month'), pieces(1))) + '</p>' + (ranked ? scale(b, lv) : '') + '</div>' +
      '<ul class="sl-else">' + l.map(function (o, i) { return '<li><b>' + esc(place(o.at)) + '</b><b>' + esc(cash(o.v, c)) + '</b><i><u style="width:' + (o.v / dear * 100).toFixed(1) + '%"></u></i><small>' + esc(deal(o)) + '</small>' + (i ? '<small>' + esc(o.v / x.v < 1.005 ? t('sale.same') : t('sale.dearer', pc((o.v / x.v - 1) * 100))) + '</small>' : '') + '</li>'; }).join('') + '</ul></div>' + resale(l, c) + '</section>';
  }
  // extractors bring ISK as PLEX do: the cheapest store's sold in Jita, against PLEX bought and sold today
  function resale(l, c) {
    var x = l.filter(function (o) { return o.at !== 'jita'; })[0], j = l.filter(function (o) { return o.at === 'jita'; })[0], p = offers(D, 'plex', VALUE, c, iso(Date.now()))[0];
    return cfg.view !== 'ext' || !x || !j || !p ? '' : '<p class="sl-sell">' + esc(t('sale.sell', place(x.at), cash(sold(x.v, j.ask), c), cash(p.v, c))) + '</p>';
  }
  // a cell for every past sale, the cheapest first, and the mark after those that were cheaper than now. By their order and not
  // by their money: the thirds of level() are thirds of the bar then, and sales of nearly the same money do not lie on each other
  function scale(b, lv) {
    var part = function (i) { return ['lo', 'mid', 'hi'][Math.floor((i + .5) / b.of * 3)]; }, end = function (k, q) { return '<span>' + esc(t(k)) + '<b>' + esc(main(q)) + '</b>' + esc(date(q.d)) + '</span>'; };
    return '<div class="sl-bar' + (b.of > 40 ? ' fine' : '') + '" role="img" aria-label="' + esc(t('sale.rank', b.n, b.of)) + '">' + b.rows.map(function (q, i) { return '<i' + (lv && part(i) === lv ? ' class="on"' : '') + '></i>'; }).join('') + '<b></b></div>' +
      (lv ? '<div class="sl-part">' + [['lo', 'sale.part.lo'], ['mid', 'sale.part.mid'], ['hi', 'sale.part.hi']].map(function (k) { return '<span' + (k[0] === lv ? ' class="on"' : '') + '>' + esc(t(k[1])) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="sl-ends">' + end('sale.best', b.best) + end('sale.worst', b.worst) + '</div>';
  }

  // the lines one can switch, each button being the legend of its own. A rate only where it has a part in the money
  function lines() { return LINES.filter(function (k) { return k !== 'fx' || floats(); }); }
  function drawn() { var l = lines().filter(function (k) { return cfg.hide.indexOf(k) < 0; }); return l.length ? l : ['v']; }
  function lineName(k) { return k === 'v' ? t(by('sale.chart', 'sale.chartO', 'sale.chartX')) : k === 'isk' ? t(by('sale.isk', 'sale.isk', 'sale.ext.isk')) : t('sale.fx'); }
  function filters() {
    var on = drawn(), om = cfg.view !== 'plex', year = function (n) { return new Intl.NumberFormat(api.lang(), { style: 'unit', unit: 'year', unitDisplay: 'long' }).format(n); }, i = function (cls, text) { return '<span><i class="' + cls + '"></i>' + esc(text) + '</span>'; };
    return '<div class="sl-fil"><div class="ch-seg" role="group" aria-label="' + esc(t('sale.show')) + '">' + lines().map(function (k) { var o = on.indexOf(k) >= 0; return '<button type="button" class="ln-' + k + '" data-saleline="' + k + '" aria-pressed="' + o + '"' + (o && on.length === 1 ? ' aria-disabled="true"' : '') + '><i></i>' + esc(lineName(k)) + '</button>'; }).join('') + '</div>' +
      '<div class="ch-seg" role="group" aria-label="' + esc(t('sale.th.when')) + '">' + SPANS.map(function (n) { return '<button type="button" data-salespan="' + n + '" aria-pressed="' + (cfg.span === n) + '">' + esc(n ? year(n) : t('sale.span0')) + '</button>'; }).join('') + '</div></div>' +
      '<p class="sl-leg">' + (on.indexOf('v') < 0 ? '' : (om ? i('a', how('oc')) + i('b', how('op')) : i('a', t('sale.dot'))) + i('u', t('sale.unsure'))) + (on.length > 1 ? '<span>' + esc(t('sale.index')) + '</span>' : '') + '</p>';
  }
  // the money without a sale, the ISK a PLEX traded at and the exchange rate as lines, every sale as a mark. One line has the
  // axis of its own unit. More of them have no unit in common: they share the change in percent since the first day shown
  function chart(box) {
    var W = box.clientWidth, H = box.clientHeight, c = cur(), n = size(), on = drawn(), many = on.length > 1, wide = many && W >= 640, k0 = kinds()[0], ext = cfg.view === 'ext';
    if (!W || !H) return;
    var from = cfg.span ? iso(ms(D.days[D.days.length - 1].d) - cfg.span * 365.25 * DAY) : '', fits = function (r) { return r && r.d >= from && money(r, c) != null && (!ext || r.ext); };
    var line = D.days.map(function (y) { return plain(D, y.d, k0, n); }).filter(fits), dots = on.indexOf('v') < 0 ? [] : worths(D, kinds(), n).filter(fits).reverse();
    if (!line.length) { box.innerHTML = ''; return; }
    var of = { v: function (r) { return money(r, c); }, isk: function (r) { return ext ? r.ext : r.isk; }, fx: function (r) { return r.fx[c]; } }, whole = function (s) { return s.replace(/[.,]00(?=\D*$)/, ''); };
    var change = function (k, r) { return (of[k](r) / of[k](line[0]) - 1) * 100; }, val = function (k, r) { return many ? change(k, r) : of[k](r); };
    var signed = function (v) { return new Intl.NumberFormat(api.lang(), { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(v / 100); };
    var vs = [].concat.apply([], on.map(function (k) { return line.map(function (r) { return val(k, r); }); })).concat(dots.map(function (r) { return val('v', r); }));
    var min = Math.min.apply(0, vs), max = Math.max.apply(0, vs), pad = (max - min) * .1, lo = min - pad, hi = max + pad / 2, tk = ticks(lo, hi, 6).filter(function (v) { return v >= lo && v <= hi; });
    var word = many ? signed : on[0] === 'isk' ? function (v) { return new Intl.NumberFormat(api.lang(), { maximumFractionDigits: 2 }).format(v / 1e6) + 'M'; } : on[0] === 'fx' ? rate : function (v) { return c === 'KRW' || c === 'JPY' || c === 'RUB' || hi >= 100 ? whole(cash(v, c)) : cash(v, c); };
    var lab = tk.map(word), L = Math.min(96, Math.max.apply(0, lab.map(function (s) { return s.length; })) * 6.6 + 14), T = 14, B = 26, last = line[line.length - 1];
    var ends = wide ? on.map(function (k) { return { k: k, text: lineName(k) + ' ' + signed(change(k, last)) }; }) : [], R = 14;
    if (wide) { box.innerHTML = '<svg></svg>'; ends.forEach(function (e) { var q = document.createElementNS('http://www.w3.org/2000/svg', 'text'); q.textContent = e.text; box.firstChild.appendChild(q); R = Math.max(R, Math.min(170, q.getComputedTextLength() + 22)); }); }
    var t0 = Math.min(ms(line[0].d), dots.length ? ms(dots[0].d) : Infinity), t1 = Math.max(ms(last.d), dots.length ? ms(dots[dots.length - 1].d) : 0);
    var x = function (d) { return L + (ms(d) - t0) / (t1 - t0) * (W - L - R); }, yv = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); }, y = function (r) { return yv(val('v', r)); };
    var h = tk.map(function (v, i) { return '<line class="g' + (many && !v ? ' z' : '') + '" x1="' + L + '" x2="' + (W - R) + '" y1="' + yv(v) + '" y2="' + yv(v) + '"/><text x="' + (L - 8) + '" y="' + (yv(v) + 4) + '" text-anchor="end">' + esc(lab[i]) + '</text>'; }).join('');
    for (var by = cfg.span === 1 ? 3 : cfg.span ? 6 : 12, m = new Date(Date.UTC(new Date(t0).getUTCFullYear(), 0, 1)); m.getTime() < t1; m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + by, 1))) {
      if (m.getTime() < t0) continue;
      var X = x(iso(m.getTime()));
      h += '<line class="g" x1="' + X + '" x2="' + X + '" y1="' + T + '" y2="' + (H - B) + '"/>';
      if (X < W - R - 30) h += '<text x="' + (X + 5) + '" y="' + (H - 8) + '">' + esc(by === 12 || !m.getUTCMonth() ? String(m.getUTCFullYear()) : date(iso(m.getTime()), { month: 'short' })) + '</text>';
    }
    h += on.map(function (k) { return '<path class="l ln-' + k + '" d="M' + line.map(function (r) { return x(r.d).toFixed(1) + ' ' + yv(val(k, r)).toFixed(1); }).join('L') + '"/>'; }).join('');
    // the names at the ends of the lines, 15 px apart at least
    ends.forEach(function (e) { e.y = yv(change(e.k, last)); });
    ends.sort(function (a, b) { return a.y - b.y; }).forEach(function (e, i) { if (i) e.y = Math.max(e.y, ends[i - 1].y + 15); });
    for (var i = ends.length - 1, floor = H - B; i >= 0; i--, floor -= 15) ends[i].y = Math.min(ends[i].y, floor);
    h += ends.map(function (e) { return '<circle class="e ln-' + e.k + '" cx="' + (W - R + 9) + '" cy="' + e.y + '" r="4"/><text class="en" x="' + (W - R + 17) + '" y="' + (e.y + 4) + '">' + esc(e.text) + '</text>'; }).join('');
    var mark = function (r, big) {
      var X = x(r.d), Y = y(r), s = big ? 6.5 : 5, cls = (inPlex(r.k) ? 'b' : 'a') + (r.sale.u ? ' u' : '');
      return inPlex(r.k) ? '<rect class="' + cls + '" x="' + (X - s * .85) + '" y="' + (Y - s * .85) + '" width="' + s * 1.7 + '" height="' + s * 1.7 + '" transform="rotate(45 ' + X + ' ' + Y + ')"/>' : '<circle class="' + cls + '" cx="' + X + '" cy="' + Y + '" r="' + s + '"/>';
    };
    h += dots.map(function (r) { return mark(r); }).join('');
    var low = standing(dots, 0, c).best;
    if (low) { var lx = x(low.d); h += '<text class="pk" x="' + lx + '" y="' + (y(low) + 20) + '" text-anchor="' + (lx > W - R - 60 ? 'end' : lx < L + 60 ? 'start' : 'middle') + '">' + esc(cash(money(low, c), c)) + '</text>'; }
    box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" tabindex="0" role="img" aria-label="' + esc(on.map(function (k) { return lineName(k) + (many ? ' ' + signed(change(k, last)) : ''); }).join(', ') + (low ? '. ' + t('sale.best') + ': ' + cash(money(low, c), c) + ', ' + date(low.d) : '')) + '">' + h + '<g class="cr"></g></svg><div class="sl-tip" role="status" hidden></div>';
    var svg = box.firstChild, tip = box.lastChild, cr = svg.querySelector('.cr'), stops = dots.length ? dots : line, at = stops.length;
    function show(r, py) {
      var X = x(r.d), s = r.sale, plus = function (k) { return many ? ' (' + signed(change(k, r)) + ')' : ''; }, row = function (k, text) { return '<span class="' + (on.indexOf(k) >= 0 ? 'ln ln-' + k : '') + '">' + esc(text + plus(k)) + '</span>'; };
      cr.innerHTML = '<line x1="' + X + '" x2="' + X + '" y1="' + T + '" y2="' + (H - B) + '"/>' + on.map(function (k) { return k === 'v' && s ? mark(r, true) : '<circle class="e ln-' + k + '" cx="' + X + '" cy="' + yv(val(k, r)) + '" r="4"/>'; }).join('');
      tip.innerHTML = '<span>' + esc(s ? span(s) : date(r.d)) + '</span>' + both(r, 'b') + '<span>' + esc(s ? (cfg.view === 'plex' ? '' : how(r.k) + ' · ') + pc(r.off) + (r.bonus ? ' · +' + api.num(r.bonus) + ' PLEX' : '') : t(cfg.view === 'plex' ? 'sale.line' : 'sale.lineO')) + '</span>' + row('isk', ext ? t('sale.jita') + ' ' + isk(r.ext) : '1 PLEX = ' + isk(r.isk)) +
        (floats() && r.fx[c] ? row('fx', '$1 = ' + rate(r.fx[c]) + ' ' + c) : '') + (s && s.u ? '<span>' + esc(t('sale.unsure')) + '</span>' : '');
      tip.hidden = false;
      var w = tip.offsetWidth, left = X + 14 + w > W ? X - 14 - w : X + 14;
      tip.style.left = Math.max(0, Math.min(W - w, left)) + 'px'; tip.style.top = Math.max(0, Math.min(H - B - tip.offsetHeight, (py == null ? yv(val(on[0], r)) : py) - tip.offsetHeight / 2)) + 'px';
    }
    function hide() { tip.hidden = true; cr.innerHTML = ''; }
    // a mark within reach of the pointer, else the lines on the day under it
    svg.onpointermove = svg.onpointerdown = function (e) {
      var b = svg.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, near = null, m = e.pointerType === 'mouse' ? 14 : 24;
      dots.forEach(function (r, i) { var q = Math.hypot(x(r.d) - px, y(r) - py); if (q < m) { m = q; near = r; at = i; } });
      if (!near) line.forEach(function (r) { var q = Math.abs(x(r.d) - px); if (!near || q < m) { m = q; near = r; } });
      show(near, py);
    };
    svg.onpointerleave = function (e) { if (e.pointerType === 'mouse') hide(); };
    svg.onblur = hide;
    svg.onkeydown = function (e) {
      var go = { ArrowLeft: -1, ArrowRight: 1, PageUp: -10, PageDown: 10 }[e.key];
      if (e.key === 'Escape') hide();
      if (!go) return;
      e.preventDefault(); at = Math.max(0, Math.min(stops.length - 1, at + go)); show(stops[at]);
    };
  }

  function grid() {
    var c = cur(), C = calendar(D, kinds(), size(), c), ys = Object.keys(C).reverse(), end = D.days[D.days.length - 1].d.slice(0, 7), from = D.days[0].d.slice(0, 7);
    if (ys.length) C[ys[0]].forEach(function (r) { if (r && r.d.slice(0, 7) > end) end = r.d.slice(0, 7); });
    var vs = [].concat.apply([], ys.map(function (y) { return C[y].filter(Boolean).map(function (r) { return money(r, c); }); })), lo = Math.min.apply(0, vs), hi = Math.max.apply(0, vs), kilo = hi >= 1000 ? 1000 : 1, part = hi / kilo >= 100 ? 0 : hi / kilo >= 10 ? 1 : 2;
    var mon = function (i, w) { return date('2026-' + ('0' + (i + 1)).slice(-2) + '-01', { month: w }); }, m = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], nf = new Intl.NumberFormat(api.lang(), { minimumFractionDigits: part, maximumFractionDigits: part });
    return '<p class="note">' + esc(t(by('sale.calNote', 'sale.calNoteO', 'sale.calNoteX')) + (kilo > 1 ? ' ' + t('sale.unit', cash(1000, c).replace(/[.,]00(?=\D*$)/, '')) : '')) + '</p><table class="sl-cal"><thead><tr><td></td>' + m.map(function (i) { return '<th scope="col" abbr="' + esc(mon(i, 'long')) + '">' + (i + 1) + '</th>'; }).join('') + '</tr></thead><tbody>' + ys.map(function (y) {
      return '<tr><th scope="row">' + y + '</th>' + m.map(function (i) {
        var r = C[y][i], key = y + '-' + ('0' + (i + 1)).slice(-2), out = key > end || key < from;
        if (!r) return '<td' + (out ? ' class="x"' : '') + '>' + (out ? '' : '·') + '</td>';
        return '<td class="v' + (r.sale.u ? ' u' : '') + '" style="--v:' + Math.round(14 + (hi > lo ? (hi - money(r, c)) / (hi - lo) : 1) * 46) + '%" title="' + esc(date(r.d) + ' · ' + main(r) + (r.off > .5 ? ' · ' + pc(r.off) : '') + (r.sale.u ? ' · ' + t('sale.unsure') : '')) + '">' + esc(nf.format(money(r, c) / kilo)) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }

  // an option for whoever plans further: PLEX bought in an earlier sale. Closed until it is asked for
  function early() {
    var n = cfg.mon, c = cur(), l = ahead(D, n, cfg.stock, c), low = l.reduce(function (m, x) { return !m || x.v < m.v ? x : m; }, null), now = iso(Date.now());
    var L = [t('sale.th.nes'), t('sale.th.then'), t('sale.th.diff'), t('sale.th.ahead')], td = function (i, h, cls) { return '<td class="cnum' + (cls || '') + '" data-l="' + esc(L[i]) + '">' + h + '</td>'; };
    var days = function (x) { return new Intl.NumberFormat(api.lang(), { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(x); };
    return '<p class="note">' + esc(t('sale.aheadP')) + '</p><div class="pi-set">' + packs('stock', cfg.stock) + '</div>' + (!low ? '<p class="note">–</p>' : '<p class="sl-lead">' + esc(t('sale.aheadBest', date(low.buy.s), date(low.sale.s), cash(low.v, c))) + '</p>' +
      '<div class="mscroll"><table class="mtable mc rf-t sl-t"><thead><tr>' + L.map(function (x, i) { return '<th scope="col"' + (i ? ' class="cnum"' : '') + '>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' + l.map(function (x) {
        var diff = x.then ? (x.v / x.then - 1) * 100 : null;
        return '<tr' + (x === low ? ' class="sl-low"' : '') + '><td class="cname">' + esc(span(x.sale)) + (runs(x.sale, now) ? ' <span class="rf-badge sl-on">' + esc(t('sale.on')) + '</span>' : '') + '<small class="rf-why">' + esc(t(x.lag ? 'sale.bought' : 'sale.bought0', date(x.buy.s), pc(x.off), days(x.lag))) + '</small></td>' +
          td(1, x.then ? esc(cash(x.then, c)) : '–') + td(2, diff == null ? '–' : Math.abs(diff) < .5 ? esc(pc(0)) : (diff < 0 ? '−' : '+') + esc(pc(Math.abs(diff))), ' sl-off') + td(3, '<b>' + esc(cash(x.v, c)) + '</b>', ' sl-v') + '</tr>';
      }).join('') + '</tbody></table></div>');
  }

  function table() {
    var om = cfg.view !== 'plex', ext = cfg.view === 'ext', n = size(), c = cur(), rows = worths(D, kinds(), n), low = standing(rows, 0, c).best;
    var val = { d: function (r) { return r.d; }, off: function (r) { return r.off; }, v: function (r) { var m = money(r, c); return m == null ? Infinity : m; } }[sort.k];
    rows.sort(function (a, b) { var p = val(a), q = val(b); return (p < q ? -1 : p > q ? 1 : a.d < b.d ? 1 : -1) * (sort.up ? 1 : -1); });
    var th = function (k, label, cls) { var on = sort.k === k; return '<th scope="col"' + (cls ? ' class="' + cls + '"' : '') + (on ? ' aria-sort="' + (sort.up ? 'ascending' : 'descending') + '"' : '') + '>' + (k ? '<button type="button" class="sortbtn' + (on ? ' on' : '') + '" data-salesort="' + k + '">' + esc(label) + (on ? sort.up ? ' ▲' : ' ▼' : '') + '</button>' : esc(label)) + '</th>'; };
    var td = function (label, h, cls) { return '<td class="cnum' + (cls || '') + '" data-l="' + esc(label) + '">' + h + '</td>'; }, L = { off: t('sale.th.off'), pay: t(om ? 'sale.th.payO' : 'sale.th.pay'), isk: t('sale.th.isk'), bill: t(ext ? 'sale.jita' : 'sale.th.bill'), fx: t('sale.th.fx'), v: t(by('sale.th.v', 'sale.th.mon', 'sale.th.one')) };
    var shown = all ? rows : rows.slice(0, ROWS), now = iso(Date.now());
    return '<div class="mscroll"><table class="mtable mc rf-t sl-t"><thead><tr>' + th('d', t('sale.th.when')) + th('off', L.off, 'cnum') + th('', L.pay, 'cnum') + th('', om ? L.bill : L.isk, 'cnum') + (floats() ? th('', L.fx, 'cnum') : '') + (ext ? th('', t('sale.sold'), 'cnum') : '') + th('v', L.v, 'cnum') + '</tr></thead><tbody>' + shown.map(function (r) {
      var s = r.sale, when = esc(span(s));
      return '<tr' + (r === low ? ' class="sl-low"' : '') + '><td class="cname">' + (s.n ? '<a href="https://www.eveonline.com/news/view/' + encodeURIComponent(s.n) + '" target="_blank" rel="noopener">' + when + '</a>' : when) + (runs(s, now) ? ' <span class="rf-badge sl-on">' + esc(t('sale.on')) + '</span>' : r === low ? ' <span class="rf-badge">' + esc(t('sale.best')) + '</span>' : '') +
        (om ? '<small class="rf-why">' + esc(how(r.k)) + '</small>' : '') + (s.u ? '<small class="rf-why">' + esc(t('sale.unsure')) + '</small>' : s.a ? '<small class="rf-why">' + esc(t('sale.auto')) + '</small>' : '') + '</td>' +
        td(L.off, r.off > .05 ? pc(r.off) : '–', ' sl-off') + td(L.pay, (inPlex(r.k) ? api.num(r.pay) + ' PLEX' : tag(r.pay)) + (r.bonus ? '<small>+' + api.num(r.bonus) + ' PLEX</small>' : '') + (steamThen(D, s, n, c) ? '<small>' + esc(t('sale.steam') + ' ' + cash(steamThen(D, s, n, c), c)) + '</small>' : '')) + td(om ? L.bill : L.isk, ext ? r.ext ? isk(r.ext) : '–' : om ? isk(r.bill) : isk(r.isk)) + (floats() ? td(L.fx, r.fx[c] ? rate(r.fx[c]) : '–') : '') + (ext ? td(t('sale.sold'), r.ext ? esc(main({ usd: sold(r.usd, r.ext), fx: r.fx })) + '<small>PLEX ' + esc(main({ usd: sold(plexUsd(D, r.d), r.isk), fx: r.fx })) + '</small>' : '–') : '') + td(L.v, both(r, 'b'), ' sl-v') + '</tr>';
    }).join('') + '</tbody></table></div>' + (rows.length > ROWS ? '<button type="button" class="mbtn" id="slAll" aria-expanded="' + all + '">' + esc(all ? t('sale.less') : t('sale.more', rows.length)) + '</button>' : '');
  }
  function paintTable() { $('slTable').innerHTML = table(); }
  var painted = '', snapshot = '', timer = null;
  function paint() {
    if (!D) return;
    var om = cfg.view === 'omega', box;
    painted = iso(Date.now());
    form();
    $('slOut').innerHTML = top() + '<section><h3>' + esc(t('sale.trend')) + '</h3>' + filters() + '<div class="sl-ch"></div></section><section><h3>' + esc(t('sale.cal')) + '</h3>' + grid() + '</section><section><h3>' + esc(t('sale.list')) + '</h3><div id="slTable">' + table() + '</div></section>' +
      (om ? '<details class="pi-skd rf-fold" id="slEarly"' + (cfg.ahead ? ' open' : '') + '><summary><b>' + esc(t('sale.ahead')) + '</b></summary><div>' + (cfg.ahead ? early() : '') + '</div></details>' : '');
    $('slHow').innerHTML = '<summary><b>' + esc(t('sale.how')) + '</b></summary><ul>' + ['sale.how1', 'sale.how2', 'sale.how3', 'sale.how4', 'sale.how5', 'sale.how9', 'sale.how7', 'sale.how8', 'sale.how6'].map(function (k) { return '<li>' + esc(t(k)) + '</li>'; }).join('') +
      '<li>' + esc(t('sale.src', date(D.days[D.days.length - 1].d))) + ' <a href="https://store.eveonline.com/" target="_blank" rel="noopener">EVE Store</a> · <a href="https://store.steampowered.com/app/8500/" target="_blank" rel="noopener">Steam</a> · <a href="https://mrd-e.github.io/CEVE-History/deals/" target="_blank" rel="noopener">CEVE-History (MRD-E)</a> · <a href="https://wiki.eveuniversity.org/Events_and_Offers" target="_blank" rel="noopener">EVE University Wiki</a></li></ul>';
    box = el.querySelector('.sl-ch');
    if (sized) sized.disconnect();
    chart(box);
    if (root.ResizeObserver) { var was = box.clientWidth; sized = new root.ResizeObserver(function () { if (box.clientWidth && box.clientWidth !== was) { was = box.clientWidth; chart(box); } }); sized.observe(box); }
  }
  function load() {
    if (ask) return ask;
    if (!D) $('slOut').innerHTML = '<p class="note" role="status">' + esc(t('loadingShort')) + '</p>';
    ask = root.WCNet.fetch(api.saleSrc).then(function (r) { if (!r.ok) throw new Error('sales.json ' + r.status); return r.json(); }).then(function (j) {
        if (!j.list || !Array.isArray(j.days) || !j.days.length || !Array.isArray(j.sales) || (D && D.at && (!j.at || j.at < D.at))) throw new Error('sales.json');
        var data = JSON.stringify([j.cur, j.list, j.sales, j.shop, j.steam, j.days, j.ext]);
        if (data !== snapshot) { D = unpack(j); snapshot = data; painted = ''; }
        D.at = j.at; D.got = Date.now();
        if (visible() && painted !== iso(Date.now())) paint();
      })
      .catch(function () { if (!D) $('slOut').innerHTML = '<p class="note" role="alert">' + esc(t('ap.failed')) + '</p><button type="button" class="mbtn" id="slRetry">' + esc(t('room.retry')) + '</button>'; }).then(function () { ask = null; });
    return ask;
  }
  function onClick(e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'slRetry') load();
    if (b.id === 'slAll') { all = !all; paintTable(); $('slAll').focus({ preventScroll: true }); }
    if (b.dataset.saleview) { cfg.view = b.dataset.saleview; keep(); $('slView').querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); }
    if (b.dataset.saleline && b.getAttribute('aria-disabled') !== 'true') {
      var p = b.dataset.saleline, on = cfg.hide.indexOf(p) < 0;
      cfg.hide = on ? cfg.hide.concat(p) : cfg.hide.filter(function (k) { return k !== p; });
      again('[data-saleline="' + p + '"]');
    }
    if (b.dataset.salespan) { cfg.span = +b.dataset.salespan; again('[data-salespan="' + cfg.span + '"]'); }
    if (b.dataset.salesort) {
      var k = b.dataset.salesort;
      sort = { k: k, up: sort.k === k ? !sort.up : k === 'v' };
      paintTable(); $('slTable').querySelector('[data-salesort="' + k + '"]').focus({ preventScroll: true });
    }
  }
  function onChange(e) {
    var k = e.target.dataset.sale;
    if (!k) return;
    cfg[k] = k === 'cur' ? e.target.value : +e.target.value;
    if (k === 'cur' && cfg.cur === (OWN[api.lang()] || 'USD')) cfg.cur = '';   // the one of the language goes with the language
    again('[data-sale="' + k + '"]');
  }
  // the option opens by its summary; the event of a details element does not bubble
  function onToggle(e) {
    if (e.target.id !== 'slEarly' || e.target.open === cfg.ahead) return;
    cfg.ahead = e.target.open; api.save('saleCfg', cfg);
    if (cfg.ahead) e.target.lastElementChild.innerHTML = early();
  }
  function again(sel) { keep(); el.querySelector(sel).focus({ preventScroll: true }); }
  function keep() { api.save('saleCfg', cfg); paint(); }
  function init(a, box) {
    api = a; el = box; cfg = readCfg(api.load('saleCfg', null));
    el.innerHTML = '<div class="card util-own rf sl"><h2 class="util-h" id="slH"></h2><div class="ch-seg ap-seg" id="slView" role="group"></div><p class="note" id="slWhat"></p><div class="pi-set" id="slTop"></div><div id="slOut"></div><details class="pi-skd rf-fold lpr-how" id="slHow"></details></div>';
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('toggle', onToggle, true);
    document.addEventListener('visibilitychange', check);
  }
  function show() {
    if (!el) return;
    $('slH').textContent = t('util.sale');
    check();
  }
  function visible() { return !document.hidden && !el.hidden && el.offsetParent !== null; }
  function check() {
    if (!visible()) { clearInterval(timer); timer = null; return; }
    if (timer == null) timer = setInterval(check, 60000);
    if (D && painted !== iso(Date.now())) paint();
    if (!D || Date.now() - D.got >= 36e5) load();
  }
  function setLang() { if (el) { $('slH').textContent = t('util.sale'); paint(); } }

  var pub = { unpack: unpack, dayOf: dayOf, full: full, off: off, worth: worth, worths: worths, plain: plain, today: today, running: running, standing: standing, calendar: calendar, level: level, ahead: ahead, steam: steam, steamThen: steamThen, offers: offers, sold: sold, plexUsd: plexUsd, money: money, ticks: ticks, readCfg: readCfg, OWN: OWN, PACKS: PACKS, MONTHS: MONTHS, EXTS: EXTS,
    init: init, show: show, setLang: setLang };
  if (typeof module !== 'undefined' && module.exports) module.exports = pub;
  root.WCSale = pub;
}(typeof window !== 'undefined' ? window : globalThis));
