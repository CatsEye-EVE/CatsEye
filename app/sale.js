/* Tools tab, PLEX and Omega sales: what a sale was really worth, with the PLEX price and the exchange rate of its day.
   Two sales of 20% are not the same: how much ISK a PLEX brings, and how much of one's own money a dollar costs, move more
   than the discount does. So every sale is put on one scale:
   - PLEX: money for 1,000,000,000 ISK = dollars for the pack / PLEX in it / ISK a PLEX traded at that day x 1,000,000,000
   - Omega: money for a month. Bought for PLEX it counts at what those PLEX cost in the EVE Store that day (the VALUE pack,
     a confirmed sale of that day included); PLEX that came with a pack are taken off the same way.
   Dollars are the base for everybody, since the prices CCP announces are in dollars; the currency of one's language, or the
   one chosen, stands on top at that day's rate. A sale whose notice does not give the price of the pack (u in the data) is
   shown and takes no part in the ranking.
   Data: data/sales.json (tools/build_sales.py). Settings: 'saleCfg'.
   window.WCSale in a page, module.exports in Node (the pure parts, for the tests). */
(function (root) {
  'use strict';
  var PACKS = [500, 1000, 1500, 3000, 6000, 12000, 20000], MONTHS = [1, 3, 6, 12, 24], VALUE = 1000;
  var OWN = { ko: 'KRW', ja: 'JPY', ru: 'RUB', de: 'EUR', es: 'EUR', fr: 'EUR' }, BILLION = 1e9, DAY = 864e5, NEAR = 10, ROWS = 12;

  // ---------- arithmetic ----------
  function ms(iso) { return Date.parse(iso + 'T00:00:00Z'); }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  // data/sales.json -> {cur, list, sales, days: [{d, isk, fx: {USD: 1, KRW: ...}}], shop}
  function unpack(D) {
    return { at: D.at, cur: ['USD'].concat(D.cur), list: D.list, sales: D.sales, shop: D.shop || null, days: D.days.map(function (r) {
      var fx = { USD: 1 };
      D.cur.forEach(function (c, i) { if (r[i + 2]) fx[c] = r[i + 2]; });
      return { d: r[0], isk: r[1], fx: fx };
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
    D.list[k].forEach(function (x) { if (x[0] <= d) v = x[1][n]; });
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
    if (s.k !== 'op') return s.p[n];
    var f = full(D, 'op', n, s.s);
    return f ? (1 - s.p[n] / f) * 100 : null;
  }
  function best(D, s) { return Object.keys(s.p).reduce(function (m, n) { return Math.max(m, off(D, s, n) || 0); }, 0); }
  // dollars for one PLEX on a day
  function plexUsd(D, d) {
    var f = full(D, 'plex', VALUE, d), s = running(D, 'plex', VALUE, d, true);
    return f == null ? null : cents(f * (1 - (s ? s.p[VALUE] : 0) / 100)) / VALUE;
  }
  function row(D, d, usd, more) {
    var y = dayOf(D, d);
    return y && usd != null ? Object.assign({ d: d, usd: usd, isk: y.isk, fx: y.fx }, more) : null;
  }
  // a pack bought for so many dollars on a day -> {d, pay: dollars, usd: dollars for a billion ISK, isk: ISK for a PLEX, fx}
  function plexAt(D, d, n, pay) { var y = dayOf(D, d); return y && pay != null ? row(D, d, pay / n / y.isk * BILLION, { pay: pay }) : null; }
  // a term of Omega -> {d, pay (dollars or PLEX, all of it), usd: dollars for a month, plex: PLEX for a month or 0, bill: ISK for a month}
  function omegaAt(D, d, k, n, pay, bonus) {
    var y = dayOf(D, d), p = plexUsd(D, d);
    if (!y || p == null || pay == null) return null;
    var usd = (k === 'op' ? pay * p : pay - (bonus || 0) * p) / n;
    return row(D, d, usd, { pay: pay, plex: k === 'op' ? pay / n : 0, bill: usd / p * y.isk, bonus: bonus || 0 });
  }
  // a sale for a pack (kind 'plex') or a term, on the scale of the page; null when the sale does not have it
  function worth(D, s, n) {
    var v = s.p[n], f = full(D, s.k, n, s.s);
    if (v == null || f == null) return null;
    var pay = s.k === 'op' ? v : cents(f * (1 - v / 100)), r = s.k === 'plex' ? plexAt(D, s.s, n, pay) : omegaAt(D, s.s, s.k, n, pay, s.b && s.b[n]);
    return r && Object.assign(r, { sale: s, k: s.k, off: off(D, s, n), full: f });
  }
  // the same without a sale, on any day
  function plain(D, d, k, n) { var f = full(D, k, n, d); return k === 'plex' ? plexAt(D, d, n, f) : omegaAt(D, d, k, n, f); }
  function money(r, cur) { return r && r.fx[cur] ? r.usd * r.fx[cur] : null; }
  // every sale with this pack, newest first
  function worths(D, kinds, n) { return D.sales.filter(function (s) { return kinds.indexOf(s.k) >= 0; }).map(function (s) { return worth(D, s, n); }).filter(Boolean); }
  // today: {row, off, sale or null}. The store's page counts before the list when it was read within two days
  function today(D, k, n, d) {
    var shop = D.shop && k !== 'op' && ms(d) - ms(D.shop.at.slice(0, 10)) <= 2 * DAY ? D.shop[k][n] : null, s = running(D, k, n, d, true), at = D.days[D.days.length - 1].d;
    var f = shop ? shop[0] : full(D, k, n, d), pay = shop ? shop[1] : s ? (k === 'op' ? s.p[n] : cents(f * (1 - s.p[n] / 100))) : f;
    if (dayOf(D, d)) at = d;   // else the newest numbers there are, with their day
    var r = k === 'plex' ? plexAt(D, at, n, pay) : omegaAt(D, at, k, n, pay, s && s.b && s.b[n]);
    return r && { row: r, off: f ? (1 - pay / f) * 100 : 0, full: f, sale: pay < f || s && s.b && s.b[n] ? s : null, day: dayOf(D, at).d };
  }
  // how many confirmed sales of the past were cheaper than v in a currency -> {n, of, best: the cheapest}
  function standing(rows, v, cur, not) {
    var l = rows.filter(function (r) { return !r.sale.u && r.sale !== not && money(r, cur) != null; });
    return { of: l.length, n: l.filter(function (r) { return money(r, cur) < v; }).length, best: l.reduce(function (m, r) { return !m || money(r, cur) < money(m, cur) ? r : m; }, null) };
  }
  // the deepest discount that began in each month -> {year: [12 x percent or 0]}, years without a gap
  function calendar(D, kinds) {
    var out = {}, l = D.sales.filter(function (s) { return kinds.indexOf(s.k) >= 0; });
    if (!l.length) return out;
    var ys = l.map(function (s) { return +s.s.slice(0, 4); });
    for (var y = Math.min.apply(0, ys); y <= Math.max(Math.max.apply(0, ys), +D.days[D.days.length - 1].d.slice(0, 4)); y++) out[y] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    l.forEach(function (s) { var a = out[s.s.slice(0, 4)], m = +s.s.slice(5, 7) - 1; a[m] = Math.max(a[m], best(D, s)); });
    return out;
  }
  // round numbers for an axis from lo to hi, about n of them
  function ticks(lo, hi, n) {
    var raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), step = [1, 2, 2.5, 5, 10].filter(function (x) { return x * p >= raw; })[0] * p, out = [];
    for (var k = Math.floor(lo / step); k <= Math.ceil(hi / step); k++) out.push(+(k * step).toPrecision(12));
    return out;
  }
  function readCfg(v) {
    v = v && typeof v === 'object' ? v : {};
    return { view: v.view === 'omega' ? 'omega' : 'plex', pack: PACKS.indexOf(v.pack) >= 0 ? v.pack : 1000, mon: MONTHS.indexOf(v.mon) >= 0 ? v.mon : 12, cur: typeof v.cur === 'string' && /^[A-Z]{3}$/.test(v.cur) ? v.cur : '' };
  }

  // ---------- page ----------
  var api = null, el = null, cfg = null, D = null, ask = null, sort = { k: 'd', up: false }, all = false, sized = null;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function t() { return api.t.apply(null, arguments); }
  function cur() { var c = cfg.cur || OWN[api.lang()] || 'USD'; return !D || D.days[D.days.length - 1].fx[c] ? c : 'USD'; }   // no rate of today, no comparison with today
  function kinds() { return cfg.view === 'omega' ? ['oc', 'op'] : ['plex']; }
  function size() { return cfg.view === 'omega' ? cfg.mon : cfg.pack; }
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
  function main(r) { var c = cur(), v = money(r, c); return v == null ? cash(r.usd, 'USD') : cash(v, c); }
  function span(s) {
    var e = lastDay(s), a = date(s.s);
    if (!e) return a;
    if (!s.e && runs(s, iso(Date.now()))) return a + ' –';   // nobody but the store's page knows when it ends
    return a + ' – ' + (e.slice(0, 7) === s.s.slice(0, 7) ? date(e, { day: 'numeric' }) : e.slice(0, 4) === s.s.slice(0, 4) ? date(e, { month: 'short', day: 'numeric' }) : date(e));
  }
  function how(k) { return t(k === 'op' ? 'sale.op' : 'sale.oc'); }

  function field(label, k, list, v) {
    return '<label class="pi-f"><span>' + esc(label) + '</span><select data-sale="' + k + '">' + list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></label>';
  }
  function form() {
    var om = cfg.view === 'omega';
    $('slView').innerHTML = ['plex', 'omega'].map(function (v) { return '<button type="button" data-saleview="' + v + '" aria-pressed="' + (cfg.view === v) + '">' + esc(v === 'plex' ? 'PLEX' : t('sale.omega')) + '</button>'; }).join('');
    $('slTop').innerHTML = (om ? field(t('sale.term'), 'mon', MONTHS.map(function (n) { return [n, months(n)]; }), cfg.mon) : field(t('sale.pack'), 'pack', PACKS.map(function (n) { return [n, api.num(n) + ' PLEX']; }), cfg.pack)) +
      field(t('sale.cur'), 'cur', D.cur.map(function (c) { return [c, c + ' · ' + name(c)]; }), cur());
    $('slWhat').textContent = t(om ? 'sale.whatO' : 'sale.what');
  }
  function card(on, head, value, small) { return '<div class="rf-card' + (on ? ' on' : '') + '"><span>' + esc(head) + '</span>' + value + (small ? '<small>' + small + '</small>' : '') + '</div>'; }
  function until(s) { return !s ? '' : s.e ? ' · ' + t('sale.until', date(s.e, { month: 'short', day: 'numeric' })) : ''; }
  function top() {
    var d = iso(Date.now()), n = size(), c = cur(), rows = worths(D, kinds(), n), h = '';
    if (cfg.view === 'plex') {
      var x = today(D, 'plex', n, d), b = standing(rows, money(x.row, c), c, x.sale), sale = x.off > .5, was = plexAt(D, x.row.d, n, x.full);
      h = '<p class="rf-say">' + esc(t('sale.say', main(x.row))) + '</p><div class="rf-cards">' +
        card(sale, sale ? t('sale.nowOff', pc(x.off)) : t('sale.nowFull'), both(x.row, 'b'), esc(api.num(n) + ' PLEX ' + cash(x.row.pay, 'USD') + (sale ? until(x.sale) : ''))) +
        card(false, t('sale.cheaper'), '<b>' + esc(t('sale.of', b.n, b.of)) + '</b>', esc(sale ? t('sale.without', main(was)) : t('sale.confirmed'))) +
        (b.best ? card(false, t('sale.best'), both(b.best, 'b'), esc(date(b.best.d) + ' · ' + pc(b.best.off))) : '') + '</div>';
    } else {
      var a = today(D, 'oc', n, d), p = today(D, 'op', n, d), win = a.row.usd <= p.row.usd ? a : p, y = standing(rows, money(win.row, c), c, win.sale);
      h = '<p class="rf-say">' + esc(t(win === a ? 'sale.sayC' : 'sale.sayP', months(n), main(win.row))) + '</p><div class="rf-cards">' +
        [[a, card(win === a, t('sale.oc') + (a.off > .5 ? ' · ' + pc(a.off) : ''), both(a.row, 'b'), esc(t('sale.all', cash(a.row.pay, 'USD')) + (a.off > .5 ? until(a.sale) : '')))], [p, card(win === p, t('sale.op') + (p.off > .5 ? ' · ' + pc(p.off) : ''), both(p.row, 'b'), esc(t('sale.all', api.num(p.row.pay) + ' PLEX') + (p.off > .5 ? until(p.sale) : '')) + '<br>' + esc(t('sale.bill', isk(p.row.bill))))]].sort(function (q, r) { return (r[0] === win) - (q[0] === win); }).map(function (q) { return q[1]; }).join('') +
        card(false, t('sale.cheaper'), '<b>' + esc(t('sale.of', y.n, y.of)) + '</b>', y.best ? esc(t('sale.best') + ': ' + main(y.best) + ' · ' + date(y.best.d)) : '') + '</div>';
    }
    return h;
  }

  function legend() {
    var om = cfg.view === 'omega', i = function (cls, text) { return '<span><i class="' + cls + '"></i>' + esc(text) + '</span>'; };
    return '<p class="sl-leg">' + i('l', t(om ? 'sale.lineO' : 'sale.line')) + (om ? i('a', how('oc')) + i('b', how('op')) : i('a', t('sale.dot'))) + i('u', t('sale.unsure')) + '</p>';
  }
  // the price without a sale as a line, every sale as a mark on the scale of the chosen currency
  function chart(box) {
    var W = box.clientWidth, H = box.clientHeight, c = cur(), n = size(), k0 = cfg.view === 'omega' ? 'oc' : 'plex';
    if (!W || !H) return;
    var line = D.days.map(function (y) { return plain(D, y.d, k0, n); }).filter(function (r) { return r && money(r, c) != null; });
    var dots = worths(D, kinds(), n).filter(function (r) { return money(r, c) != null; }).reverse();
    if (!line.length) { box.innerHTML = ''; return; }
    var vs = line.concat(dots).map(function (r) { return money(r, c); }), tk = ticks(Math.min.apply(0, vs) * .97, Math.max.apply(0, vs) * 1.02, H < 260 ? 4 : 5), lo = tk[0], hi = tk[tk.length - 1];
    var lab = tk.map(function (v) { return c === 'KRW' || c === 'JPY' || c === 'RUB' || hi >= 100 ? cash(v, c).replace(/[.,]00(?=\D*$)/, '') : cash(v, c); }), L = Math.min(96, Math.max.apply(0, lab.map(function (s) { return s.length; })) * 6.6 + 14), R = 14, T = 14, B = 26;
    var t0 = ms(line[0].d), t1 = Math.max(ms(line[line.length - 1].d), dots.length ? ms(dots[dots.length - 1].d) : 0);
    var x = function (d) { return L + (ms(d) - t0) / (t1 - t0) * (W - L - R); }, y = function (r) { return T + (hi - money(r, c)) / (hi - lo) * (H - T - B); }, yv = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
    var h = tk.map(function (v, i) { return '<line class="g" x1="' + L + '" x2="' + (W - R) + '" y1="' + yv(v) + '" y2="' + yv(v) + '"/><text x="' + (L - 8) + '" y="' + (yv(v) + 4) + '" text-anchor="end">' + esc(lab[i]) + '</text>'; }).join('');
    for (var yr = +line[0].d.slice(0, 4) + 1; ms(yr + '-01-01') < t1; yr++) { var X = x(yr + '-01-01'); h += '<line class="g" x1="' + X + '" x2="' + X + '" y1="' + T + '" y2="' + (H - B) + '"/>'; if (X < W - R - 30) h += '<text x="' + (X + 5) + '" y="' + (H - 8) + '">' + yr + '</text>'; }
    h += '<path class="l" d="M' + line.map(function (r) { return x(r.d).toFixed(1) + ' ' + y(r).toFixed(1); }).join('L') + '"/>';
    var mark = function (r, big) {
      var X = x(r.d), Y = y(r), s = big ? 6.5 : 5, cls = (r.k === 'op' ? 'b' : 'a') + (r.sale.u ? ' u' : '');
      return r.k === 'op' ? '<rect class="' + cls + '" x="' + (X - s * .85) + '" y="' + (Y - s * .85) + '" width="' + s * 1.7 + '" height="' + s * 1.7 + '" transform="rotate(45 ' + X + ' ' + Y + ')"/>' : '<circle class="' + cls + '" cx="' + X + '" cy="' + Y + '" r="' + s + '"/>';
    };
    h += dots.map(function (r) { return mark(r); }).join('');
    var low = standing(dots, 0, c).best;
    if (low) { var lx = x(low.d); h += '<text class="pk" x="' + lx + '" y="' + (y(low) + 20) + '" text-anchor="' + (lx > W - 80 ? 'end' : lx < L + 60 ? 'start' : 'middle') + '">' + esc(cash(money(low, c), c)) + '</text>'; }
    box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" tabindex="0" role="img" aria-label="' + esc(t(cfg.view === 'omega' ? 'sale.chartO' : 'sale.chart') + (low ? '. ' + t('sale.best') + ': ' + cash(money(low, c), c) + ', ' + date(low.d) : '')) + '">' + h + '<g class="cr"></g></svg><div class="sl-tip" role="status" hidden></div>';
    var svg = box.firstChild, tip = box.lastChild, cr = svg.querySelector('.cr'), at = dots.length;
    function show(r) {
      var X = x(r.d), s = r.sale;
      cr.innerHTML = '<line x1="' + X + '" x2="' + X + '" y1="' + T + '" y2="' + (H - B) + '"/>' + (s ? mark(r, true) : '<circle class="n" cx="' + X + '" cy="' + y(r) + '" r="4"/>');
      tip.innerHTML = '<span>' + esc(s ? span(s) : date(r.d)) + '</span>' + both(r, 'b') + '<span>' + esc(s ? (cfg.view === 'omega' ? how(r.k) + ' · ' : '') + pc(r.off) + (r.bonus ? ' · +' + api.num(r.bonus) + ' PLEX' : '') : t(cfg.view === 'omega' ? 'sale.lineO' : 'sale.line')) + '</span><span>1 PLEX = ' + esc(isk(r.isk)) + '</span>' +
        (c !== 'USD' && r.fx[c] ? '<span>$1 = ' + esc(rate(r.fx[c]) + ' ' + c) + '</span>' : '') + (s && s.u ? '<span>' + esc(t('sale.unsure')) + '</span>' : '');
      tip.hidden = false;
      var w = tip.offsetWidth, left = X + 14 + w > W ? X - 14 - w : X + 14;
      tip.style.left = Math.max(0, Math.min(W - w, left)) + 'px'; tip.style.top = Math.max(0, Math.min(H - B - tip.offsetHeight, y(r) - tip.offsetHeight / 2)) + 'px';
    }
    function hide() { tip.hidden = true; cr.innerHTML = ''; }
    // a mark within reach of the pointer, else the line on the day under it
    svg.onpointermove = svg.onpointerdown = function (e) {
      var b = svg.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, near = null, m = e.pointerType === 'mouse' ? 14 : 24;
      dots.forEach(function (r, i) { var q = Math.hypot(x(r.d) - px, y(r) - py); if (q < m) { m = q; near = r; at = i; } });
      if (!near) line.forEach(function (r) { var q = Math.abs(x(r.d) - px); if (!near || q < m) { m = q; near = r; } });
      show(near);
    };
    svg.onpointerleave = function (e) { if (e.pointerType === 'mouse') hide(); };
    svg.onblur = hide;
    svg.onkeydown = function (e) {
      var go = { ArrowLeft: -1, ArrowRight: 1, PageUp: -10, PageDown: 10 }[e.key];
      if (e.key === 'Escape') hide();
      if (!go || !dots.length) return;
      e.preventDefault(); at = Math.max(0, Math.min(dots.length - 1, at + go)); show(dots[at]);
    };
  }

  function grid() {
    var C = calendar(D, kinds()), ys = Object.keys(C).reverse(), m = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], top = Math.max.apply(0, ys.map(function (y) { return Math.max.apply(0, C[y]); }).concat(25)), end = D.days[D.days.length - 1].d.slice(0, 7);
    var mon = function (i, w) { return date('2026-' + ('0' + (i + 1)).slice(-2) + '-01', { month: w }); };
    return '<table class="sl-cal"><thead><tr><td></td>' + m.map(function (i) { return '<th scope="col" abbr="' + esc(mon(i, 'long')) + '">' + (i + 1) + '</th>'; }).join('') + '</tr></thead><tbody>' + ys.map(function (y) {
      return '<tr><th scope="row">' + y + '</th>' + m.map(function (i) {
        var v = C[y][i], key = y + '-' + ('0' + (i + 1)).slice(-2);
        return '<td' + (v ? ' class="v" style="--v:' + Math.round(14 + Math.min(1, v / Math.min(top, 30)) * 46) + '%" title="' + esc(date(key + '-01', { year: 'numeric', month: 'long' }) + ' · ' + pc(v)) + '"' : key > end || key < D.days[0].d.slice(0, 7) ? ' class="x"' : '') + '>' + (v ? Math.round(v) : key > end || key < D.days[0].d.slice(0, 7) ? '' : '·') + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }

  function table() {
    var om = cfg.view === 'omega', n = size(), c = cur(), rows = worths(D, kinds(), n), low = standing(rows, 0, c).best;
    var val = { d: function (r) { return r.d; }, off: function (r) { return r.off; }, v: function (r) { var m = money(r, c); return m == null ? Infinity : m; } }[sort.k];
    rows.sort(function (a, b) { var p = val(a), q = val(b); return (p < q ? -1 : p > q ? 1 : a.d < b.d ? 1 : -1) * (sort.up ? 1 : -1); });
    var th = function (k, label, cls) { var on = sort.k === k; return '<th scope="col"' + (cls ? ' class="' + cls + '"' : '') + (on ? ' aria-sort="' + (sort.up ? 'ascending' : 'descending') + '"' : '') + '>' + (k ? '<button type="button" class="sortbtn' + (on ? ' on' : '') + '" data-salesort="' + k + '">' + esc(label) + (on ? sort.up ? ' ▲' : ' ▼' : '') + '</button>' : esc(label)) + '</th>'; };
    var td = function (label, h, cls) { return '<td class="cnum' + (cls || '') + '" data-l="' + esc(label) + '">' + h + '</td>'; }, L = { off: t('sale.th.off'), pay: t(om ? 'sale.th.payO' : 'sale.th.pay'), isk: t('sale.th.isk'), bill: t('sale.th.bill'), fx: t('sale.th.fx'), v: t(om ? 'sale.th.mon' : 'sale.th.v') };
    var shown = all ? rows : rows.slice(0, ROWS), now = iso(Date.now());
    return '<div class="mscroll"><table class="mtable mc rf-t sl-t"><thead><tr>' + th('d', t('sale.th.when')) + th('off', L.off, 'cnum') + th('', L.pay, 'cnum') + th('', om ? L.bill : L.isk, 'cnum') + (c === 'USD' ? '' : th('', L.fx, 'cnum')) + th('v', L.v, 'cnum') + '</tr></thead><tbody>' + shown.map(function (r) {
      var s = r.sale, when = esc(span(s));
      return '<tr' + (r === low ? ' class="sl-low"' : '') + '><td class="cname">' + (s.n ? '<a href="https://www.eveonline.com/news/view/' + encodeURIComponent(s.n) + '" target="_blank" rel="noopener">' + when + '</a>' : when) + (runs(s, now) ? ' <span class="rf-badge sl-on">' + esc(t('sale.on')) + '</span>' : r === low ? ' <span class="rf-badge">' + esc(t('sale.best')) + '</span>' : '') +
        (om ? '<small class="rf-why">' + esc(how(r.k)) + '</small>' : '') + (s.u ? '<small class="rf-why">' + esc(t('sale.unsure')) + '</small>' : s.a ? '<small class="rf-why">' + esc(t('sale.auto')) + '</small>' : '') + '</td>' +
        td(L.off, r.off > .05 ? pc(r.off) : '–', ' sl-off') + td(L.pay, (r.k === 'op' ? api.num(r.pay) + ' PLEX' : cash(r.pay, 'USD')) + (r.bonus ? '<small>+' + api.num(r.bonus) + ' PLEX</small>' : '')) + td(om ? L.bill : L.isk, om ? isk(r.bill) : isk(r.isk)) + (c === 'USD' ? '' : td(L.fx, r.fx[c] ? rate(r.fx[c]) : '–')) + td(L.v, both(r, 'b'), ' sl-v') + '</tr>';
    }).join('') + '</tbody></table></div>' + (rows.length > ROWS ? '<button type="button" class="mbtn" id="slAll" aria-expanded="' + all + '">' + esc(all ? t('sale.less') : t('sale.more', rows.length)) + '</button>' : '');
  }
  function paintTable() { $('slTable').innerHTML = table(); }
  function paint() {
    if (!D) return;
    var om = cfg.view === 'omega', box;
    form();
    $('slOut').innerHTML = top() + '<section><h3>' + esc(t(om ? 'sale.chartO' : 'sale.chart')) + '</h3>' + legend() + '<div class="sl-ch"></div></section><section><h3>' + esc(t('sale.cal')) + '</h3><p class="note">' + esc(t('sale.calNote')) + '</p>' + grid() + '</section><section><h3>' + esc(t('sale.list')) + '</h3><div id="slTable">' + table() + '</div></section>';
    $('slHow').innerHTML = '<summary><b>' + esc(t('sale.how')) + '</b></summary><ul>' + ['sale.how1', 'sale.how2', 'sale.how3', 'sale.how4', 'sale.how5', 'sale.how6'].map(function (k) { return '<li>' + esc(t(k)) + '</li>'; }).join('') +
      '<li>' + esc(t('sale.src', date(D.days[D.days.length - 1].d))) + ' <a href="https://store.eveonline.com/" target="_blank" rel="noopener">EVE Store</a> · <a href="https://mrd-e.github.io/CEVE-History/deals/" target="_blank" rel="noopener">CEVE-History (MRD-E)</a></li></ul>';
    box = el.querySelector('.sl-ch');
    if (sized) sized.disconnect();
    chart(box);
    if (root.ResizeObserver) { var was = box.clientWidth; sized = new root.ResizeObserver(function () { if (box.clientWidth && box.clientWidth !== was) { was = box.clientWidth; chart(box); } }); sized.observe(box); }
  }
  function load() {
    if (ask) return ask;
    if (!D) $('slOut').innerHTML = '<p class="note" role="status">' + esc(t('loadingShort')) + '</p>';
    ask = root.WCNet.fetch(api.saleSrc).then(function (r) { if (!r.ok) throw new Error('sales.json ' + r.status); return r.json(); }).then(function (j) { D = unpack(j); D.got = Date.now(); paint(); })
      .catch(function () { if (!D) $('slOut').innerHTML = '<p class="note" role="alert">' + esc(t('ap.failed')) + '</p><button type="button" class="mbtn" id="slRetry">' + esc(t('room.retry')) + '</button>'; }).then(function () { ask = null; });
    return ask;
  }
  function onClick(e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'slRetry') load();
    if (b.id === 'slAll') { all = !all; paintTable(); $('slAll').focus({ preventScroll: true }); }
    if (b.dataset.saleview) { cfg.view = b.dataset.saleview; keep(); $('slView').querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); }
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
    keep(); $('slTop').querySelector('[data-sale="' + k + '"]').focus({ preventScroll: true });
  }
  function keep() { api.save('saleCfg', cfg); paint(); }
  function init(a, box) {
    api = a; el = box; cfg = readCfg(api.load('saleCfg', null));
    el.innerHTML = '<div class="card util-own rf sl"><h2 class="util-h" id="slH"></h2><div class="ch-seg ap-seg" id="slView" role="group"></div><p class="note" id="slWhat"></p><div class="pi-set" id="slTop"></div><div id="slOut"></div><details class="pi-skd rf-fold lpr-how" id="slHow"></details></div>';
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
  }
  function show() {
    if (!el) return;
    $('slH').textContent = t('util.sale');
    if (D) paint();
    if (!D || Date.now() - D.got > 36e5) load();
  }
  function setLang() { if (el) { $('slH').textContent = t('util.sale'); paint(); } }

  var pub = { unpack: unpack, dayOf: dayOf, full: full, off: off, worth: worth, worths: worths, plain: plain, today: today, running: running, standing: standing, calendar: calendar, plexUsd: plexUsd, money: money, ticks: ticks, readCfg: readCfg, OWN: OWN, PACKS: PACKS, MONTHS: MONTHS,
    init: init, show: show, setLang: setLang };
  if (typeof module !== 'undefined' && module.exports) module.exports = pub;
  root.WCSale = pub;
}(typeof window !== 'undefined' ? window : globalThis));
