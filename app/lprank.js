/* Tools tab, LP exchange: which corporation's points bring the most ISK. Loaded by app/lpstore.js with the ranking's first visit.
   Every store is weighed with the same amount of points, spent where they leave the most. What counts, and only that:
   - an item that was really sold on TRUST.days of the last 28 days, TRUST.trades times a day (app/lpstore.js, data/lprank.json)
   - at no more than the middle of those days' average prices: a quote above what is really paid is not worth more
   - up to SHARE of one week's trade for each item, whichever offers it comes from, and into buy orders no more than they take
   - whatever is bought for it (items the offer asks for, a blueprint's materials) has a record of trades too, is in stock, and
     counts at half of its usual price at least
   - an exchange that leaves less than MARGIN of the sale is within the noise of the prices, and is left out
   Points the market takes no more of are worth nothing here, so a store with one good item does not win by it.
   Every store is weighed twice, sold into buy orders and with sell orders (SIDES), since the best exchanges differ; both stand
   side by side, and the setting 'side' says which of them puts the rows in order.
   Offers and trades: data/lprank.json (tools/build_lprank.py). Prices: first the hub's summary, then the order books of
   everything the rows on screen are made of, again until none of them is unread. Until then the list is not the answer yet.
   How many points a mission gives is not in any data of CCP's; the page says what is known and weighs nothing with it.
   window.WCLpRank in a page, module.exports in Node (the pure parts, for the tests). */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports, S = node ? require('./lpstore.js') : root.WCLpStore;
  var SHARE = S.SHARE, pace = S.pace, WEEK = 7, MARGIN = 0.1, STEPS = 20;
  var ROWS = 15, CORPS = 6, ASK_MAX = 400, FRESH = 1800000, SIDES = ['buy', 'sell'];

  // ---------- data/lprank.json ----------
  // -> {day, days, missing, h, stores: [{corps: [corporation], offers: [offer as ESI writes it]}]}
  function unpack(D) {
    var offers = D.o.map(function (o, i) {
      var need = [];
      for (var k = 4; k < o.length; k += 2) need.push({ type_id: o[k], quantity: o[k + 1] });
      return { offer_id: i, type_id: o[0], quantity: o[1], lp_cost: o[2], isk_cost: o[3], ak_cost: 0, required_items: need };
    });
    return { day: D.day, days: D.days, missing: D.missing, h: D.h, stores: D.s.map(function (s) { var x = 0; return { corps: s[0], offers: s[1].map(function (d) { x += d; return offers[x]; }) }; }) };
  }

  // ---------- arithmetic ----------
  // W, the market it is weighed with: {bp, tax, broker (shares), side, hist: {type: [units a day, trades a day, days, price]},
  //   bids(type), asks(type): [{p, q, min}] best first, ask(type): price a sell order can stand at}
  // n units after the first `used`, at price(p) each; null when the list is too short
  function walk(list, used, n, price, bid) {
    var skip = used, left = n, isk = 0;
    for (var k = 0; k < (list || []).length && left > 0; k++) {
      var x = list[k], q = x.q;
      // A skipped bid stays open. Only the winning batch consumes its fills.
      if (bid) q -= bid.filled[k] || 0;
      if (!q) continue;
      // As in the haul calculator, the last units can be sold together below the original minimum.
      var minimum = Math.min(x.min || 1, q);
      if (minimum > left + skip) {
        if (bid) bid.next = Math.min(bid.next, n - left + minimum);
        continue;
      }
      if (skip >= q) { skip -= q; continue; }
      q -= skip; skip = 0;
      var take = Math.min(left, q);
      if (bid) bid.filled[k] = (bid.filled[k] || 0) + take;
      isk += take * price(x.p); left -= take;
    }
    return left > 0 ? null : isk;
  }
  function most(h, W) {
    if (W && W.horizon) return Math.floor(h[0] * W.horizon * SHARE);
    // Recover whole units over four weeks, including small volumes rounded in older files.
    return Math.floor(Math.round(h[0] * WEEK * 4) * SHARE / 4);
  }
  function sold(W, type, used, n, bid) {
    var h = W.hist[type];
    if (!S.sure(h) || used + n > most(h, W)) return null;
    if (W.side !== 'sell') return walk(W.bids(type), 0, n, function (p) { return S.fair(p, h); }, bid);
    var p = W.ask(type);
    return p > 0 ? S.fair(p, h) * n : null;
  }
  function bought(W, type, used, n) {
    var h = W.hist[type];
    return h ? walk(W.asks(type), used, n, function (p) { return S.dear(p, h); }) : null;
  }
  // k exchanges of an offer on top of what is sold and bought already ({out: {type: units}, got: {type: units}}) -> {isk, k} or null
  function gain(W, o, k, st, bid) {
    var g = S.gives(o, W.bp), gross = sold(W, g.type, st.out[g.type] || 0, g.n * k, bid), cost = (o.isk_cost || 0) * k;
    if (gross == null) return null;
    var ok = S.needs(o, W.bp).every(function (x) { var c = bought(W, x.type, st.got[x.type] || 0, x.n * k); cost += c || 0; return c != null; });
    var isk = gross * (1 - W.tax - (W.side === 'sell' ? W.broker : 0)) - cost;
    return ok && isk >= gross * MARGIN ? { isk: isk, cost: cost, k: k, filled: bid.filled } : null;
  }
  // the points spent step by step on whatever leaves the most for a point at that moment
  // -> {isk, per (for each of all the points), left (points nothing takes), rows: [{o, type, bp, n, k, isk}], types: [every item a price was read for]}
  function plan(W, offers, lp) {
    var st = { out: {}, got: {} }, filled = {}, left = lp, all = 0, by = {}, types = {};
    var spent = 0, budget = W.budget == null ? Infinity : W.budget;
    var list = offers.map(function (o) {
      var g = S.gives(o, W.bp), h = W.hist[g.type], max = S.sure(h) ? Math.min(Math.floor(lp / o.lp_cost), Math.floor(most(h, W) / g.n)) : 0;
      return { o: o, g: g, touch: [g.type].concat(S.needs(o, W.bp).map(function (x) { return x.type; })), step: Math.ceil(max / STEPS) || 0, v: undefined };
    }).filter(function (c) { return c.step > 0; });
    for (;;) {
      if (W.cheap && lp - left >= W.minimum) break;
      var best = null;
      list = list.filter(function (c) {
        var k = Math.min(c.step, Math.floor(left / c.o.lp_cost));
        if (W.cheap) k = Math.min(k, Math.ceil((W.minimum - lp + left) / c.o.lp_cost));
        if (k < 1) return false;
        if (!c.v || c.v.cost + spent > budget || c.v.k * c.o.lp_cost > left) {
          for (c.v = null; !c.v && k; k >>= 1) {
            // Try enough exchanges for a better bid, even if a lower one took this batch.
            for (var j = k; j * c.o.lp_cost <= left;) {
              var bid = { filled: (filled[c.g.type] || []).slice(), next: Infinity };
              var v = gain(W, c.o, j, st, bid);
              if (v && spent + v.cost <= budget && (!c.v || v.isk / j > c.v.isk / c.v.k)) c.v = v;
              j = Math.ceil(bid.next / c.g.n);
            }
          }
        }
        if (!c.v) return false;
        c.per = (W.cheap ? -c.v.cost : c.v.isk) / (c.v.k * c.o.lp_cost);
        if (!best || c.per > best.per) best = c;
        return true;
      });
      if (!best) break;
      var b = best, k = b.v.k, r = by[b.o.offer_id] = by[b.o.offer_id] || { o: b.o, type: b.g.type, bp: b.g.bp, n: 0, k: 0, isk: 0 };
      spent += b.v.cost;
      filled[b.g.type] = b.v.filled;
      r.n += b.g.n * k; r.k += k; r.isk += b.v.isk; all += b.v.isk; left -= k * b.o.lp_cost;
      st.out[b.g.type] = (st.out[b.g.type] || 0) + b.g.n * k; types[b.g.type] = 1;
      S.needs(b.o, W.bp).forEach(function (x) { st.got[x.type] = (st.got[x.type] || 0) + x.n * k; types[x.type] = 1; });
      list.forEach(function (c) { if (c.touch.some(function (t) { return b.touch.indexOf(t) >= 0; })) c.v = undefined; });
    }
    // Combine identical products across offers before marking any of their rows.
    var days = 0;
    Object.keys(by).forEach(function (i) {
      var row = by[i], d = pace(W.hist[row.type], st.out[row.type]).days;
      row.fast = S.withinDay(d);
      days = Math.max(days, d);
    });
    return { days: days, spent: spent, isk: all, per: lp > 0 ? all / lp : 0, left: left, types: Object.keys(types).map(Number),
      rows: Object.keys(by).map(function (i) { return by[i]; }).sort(function (a, b) { return b.isk - a.isk || a.o.offer_id - b.o.offer_id; }) };
  }
  // the corporations with the agents asked for: agents [{co, dv, lv, n, sec, band}], f {lv (0: every store), dv, sec ('all' or a band)}
  // -> {corporation: {n, sec: lowest}}, or null for every store
  function hiring(agents, f) {
    if (!f.lv) return null;
    var by = {};
    agents.forEach(function (a) {
      if (a.lv !== f.lv || a.dv !== f.dv || (f.sec !== 'all' && a.band !== f.sec)) return;
      var x = by[a.co] = by[a.co] || { n: 0, sec: 1 };
      x.n += a.n; x.sec = Math.min(x.sec, a.sec);
    });
    return by;
  }
  // the stores that belong in the list: {i, offers, corps: [{co, n, sec}]}, most agents first
  function pool(stores, by, bp, withBp) {
    return stores.map(function (s, i) {
      var corps = s.corps.filter(function (c) { return !by || by[c]; }).map(function (c) { return Object.assign({ co: c, n: 0, sec: null }, by ? by[c] : null); });
      return { i: i, offers: withBp ? s.offers : s.offers.filter(function (o) { return !bp[o.type_id]; }), corps: corps.sort(byAgents) };
    }).filter(function (s) { return s.corps.length; });
  }
  function byAgents(a, b) { return b.n - a.n || (a.sec || 0) - (b.sec || 0) || a.co - b.co; }
  // best first by W.side; stores that come to the very same exchanges on both sides are one row
  // -> [{i, corps, by: {buy: plan, sell: plan}, plan: the one W.side asks for, other}]
  function rank(W, list, lp) {
    var of = {}, out = [], main = W.side === 'sell' ? 'sell' : 'buy', other = main === 'buy' ? 'sell' : 'buy', V = {};
    SIDES.forEach(function (x) { V[x] = Object.assign({}, W, { side: x }); });
    list.forEach(function (s) {
      var by = {}, key = SIDES.map(function (x) { by[x] = plan(V[x], s.offers, lp); return by[x].rows.map(function (r) { return r.o.offer_id + ':' + r.k; }).join(); }).join('/'), same = key !== '/' && of[key];
      if (same) same.corps = same.corps.concat(s.corps).sort(byAgents); else out.push(of[key] = { i: s.i, corps: s.corps, by: by, plan: by[main], other: by[other] });
    });
    return out.sort(function (a, b) { return b.plan.per - a.plan.per || b.other.per - a.other.per || a.i - b.i; });
  }
  // the row that is best on the other side, or null
  function rival(l) { return l.reduce(function (m, r) { return r.other.per > (m ? m.other.per : 0) ? r : m; }, null); }

  // ---------- page: a part of the LP page, which lends its helpers (u, app/lpstore.js) ----------
  var u = null, box = null, D = null, agents = null, job = 0, state = '', market = '', quotes = {}, books = {}, asked = {}, dead = {}, failed = {}, nAsked = 0, wait = 0, readAt = 0, pricedAt = 0;
  var open = {}, all = {}, more = ROWS, timer = 0, held = false, looking = false;
  function M() { return root.WCMkt; }
  function t() { return u.t.apply(null, arguments); }
  function cfg() { return u.cfg(); }
  function f() { return cfg().rank; }
  function $(id) { return document.getElementById(id); }
  function world() {
    var fee = u.fees(), hist = D.h[cfg().hub] || {};
    return {
      bp: root.WC_LP.bp, tax: fee.tax, broker: fee.broker, side: cfg().side, hist: hist,
      bids: function (x) { var b = books[x], q = quotes[x]; return dead[x] ? null : b ? b.buys : q && q.buy > 0 ? [{ p: q.buy5 || q.buy, q: q.buyVol }] : null; },
      asks: function (x) { var b = books[x], q = quotes[x]; return dead[x] ? null : b ? b.sells.map(function (y) { return { p: y.p, q: y.q }; }) : q && q.sell > 0 ? [{ p: q.sell5 || q.sell, q: q.sellVol }] : null; },
      ask: function (x) { var b = books[x], q = quotes[x]; return dead[x] ? null : b ? (b.sells.length ? M().quote(b, { vol30: (hist[x] || [0])[0] }).d.sell : null) : q ? q.sell5 || q.sell : null; }
    };
  }
  function list() { return pool(D.stores, hiring(agents || [], f()), root.WC_LP.bp, f().bp); }
  // every item with a price in the list: what the offers give when it really sells, and what they ask for
  function wanted() {
    var hist = D.h[cfg().hub] || {}, bp = root.WC_LP.bp, out = {};
    D.stores.forEach(function (s) { s.offers.forEach(function (o) {
      var g = S.gives(o, bp);
      if (g.bp && !f().bp || !S.sure(hist[g.type])) return;
      out[g.type] = 1; S.needs(o, bp).forEach(function (x) { if (hist[x.type]) out[x.type] = 1; });
    }); });
    return Object.keys(out).map(Number);
  }
  // the rows, best first; worked out again only when a price or a setting is new
  var kept = null;
  function rows() { return kept || (kept = rank(world(), list(), f().lp)); }
  function load() {
    var id = ++job;
    state = 'load'; kept = null;
    if (market !== cfg().hub || Date.now() - readAt > FRESH) { quotes = {}; books = {}; asked = {}; dead = {}; nAsked = 0; market = cfg().hub; pricedAt = readAt = Date.now(); }
    failed = {}; wait = 0; looking = false; Object.keys(asked).forEach(function (x) { if (!books[x] && !dead[x]) { delete asked[x]; nAsked--; } });
    paint();
    return Promise.all([u.data(), agents || u.agents().then(function (l) { agents = l; })]).then(function (r) {
      if (id !== job) return null;
      D = r[0].stores ? r[0] : unpack(r[0]);
      form();
      return M().stationPrices(M().hub(market).station, wanted().filter(function (x) { return !quotes[x]; }));
    }).then(function (p) {
      if (id !== job || !p) return;
      // stationPrices keeps its timestamp non-enumerable. Keep the oldest source across batches.
      if (p.at) pricedAt = Math.min(pricedAt, p.at);
      Object.assign(quotes, p); state = ''; kept = null;
      look(id); paint();
    }).catch(function () { if (id === job) { state = 'fail'; paint(); } });
  }
  function unread() {
    var out = {}, l = rows(), add = function (p) { p.types.forEach(function (x) { if (!asked[x]) out[x] = 1; }); }, best = rival(l);
    l.slice(0, more).forEach(function (r) { add(r.plan); add(r.other); });
    if (best) add(best.other);   // named above the list, wherever its row stands
    return Object.keys(out);
  }
  // the order books of what the rows on screen are made of; other rows may come up then, so it looks again
  function look(id) {
    if (id !== job || state || wait || !box.getClientRects().length) return;
    var todo = unread(), over = todo.splice(Math.max(0, ASK_MAX - nAsked));
    over.forEach(function (x) { asked[x] = 1; dead[x] = 1; });   // nothing stands here on a price that was not looked at
    if (over.length) kept = null;
    looking = !!todo.length;
    if (!todo.length) { if (over.length) look(id); return; }
    todo.forEach(function (x) {
      asked[x] = 1; nAsked++; wait++;
      M().hubBook(M().hub(market), +x, { background: true }).then(function (b) { if (id === job) { books[x] = b.st; if (b.at) pricedAt = Math.min(pricedAt, b.at); } }, function () { if (id === job) failed[x] = 1; }).then(function () {
        if (id !== job) return;
        wait--; kept = null; later();
        if (!wait) { look(id); later(); }
      });
    });
  }

  // ---------- markup ----------
  function form() {
    var c = f(), off = !c.lv, sel = function (k, o, cur, no) { return '<select data-lr="' + k + '"' + (no ? ' disabled' : '') + '>' + u.opts(o, cur) + '</select>'; };
    if (!u.typing()) u.write($('lprTop'), u.field(t('lpr.lp'), '<input type="text" inputmode="numeric" autocomplete="off" data-lr="lp" value="' + u.esc(u.whole(c.lp)) + '">') +
      u.field(t('lpr.agents'), sel('lv', [5, 4, 3, 2, 1].map(function (l) { return [l, t('lpr.lv', l)]; }).concat([[0, t('lpr.every')]]), c.lv)) +
      u.field(t('af.dv'), sel('dv', u.divisions().map(function (n, d) { return [d, n]; }), c.dv, off)) +
      u.field(t('af.sec'), sel('sec', [['hi', t('af.hi')], ['lo', t('af.lo')], ['null', t('af.null')], ['all', t('af.any')]], c.sec, off)) +
      u.field(t('mkt.hub'), sel('hub', u.hubs(), cfg().hub)) + u.field(t('lpr.by'), sel('side', SIDES.map(function (x) { return [x, way(x)]; }), cfg().side)));
    $('lprBp').checked = c.bp;
  }
  function texts() {
    $('lprBpT').textContent = t('lpr.bp');
    $('lprHow').innerHTML = '<summary><b>' + u.esc(t('lpr.how')) + '</b></summary><ul>' + [t('lpr.how1', S.TRUST.days, S.TRUST.trades), t('lpr.how2'), t('lpr.how3', SHARE * 100), t('lpr.how4'), t('lpr.how5'), t('lpr.how6', SHARE * 100), t('lpr.how7')].map(function (x) { return '<li>' + u.esc(x) + '</li>'; }).join('') + '</ul>';
    form();
  }
  function way(side) { return t(side === 'sell' ? 'pi.sellS' : 'pi.sellB'); }
  function hires(c) { return c.n ? t(c.n === 1 ? 'lpr.ag1' : 'lpr.ag', u.few(c.n), c.sec.toFixed(1)) : agents.some(function (a) { return a.co === c.co; }) ? '' : t('lpr.noAg'); }
  function about(n) { return u.daily(+n.toPrecision(2)); }
  function sells(x, all) { var h = (D.h[cfg().hub] || {})[x.type], d = pace(h, 0).day; return d ? all ? t('lpr.volOf', about(d), u.daily(h[0]), SHARE * 100) : t('lpr.vol', about(d)) : ''; }
  function missing(p) { return p.types.some(function (x) { return failed[x]; }); }
  // one side of a store: what a point brings, and under it all of them, how long that takes to sell and what it leaves a day
  function side(r, x) {
    var p = r.by[x], on = p === r.plan, d = p.days;
    var line = function (s) { return '<small>' + u.esc(s) + '</small>'; };
    return '<td class="cnum lps-per' + (on ? '' : ' lpr-off') + '" data-l="' + u.esc(way(x) + '\n' + t('lps.per')) + '">' + (missing(p) ? line(t('as.st.err')) : p.isk > 0 ? '<b>' + u.per(p.per) + '</b>' + line(t('lpr.sum', u.whole(p.isk))) +
      (S.withinDay(d) ? '<small class="lp-day">' + u.esc(t('lpr.quick')) + '</small>' : line(t('lpr.slow', u.days(d))) + line(t('lpr.perDay', u.whole(+(p.isk / d).toPrecision(3))))) : '<b>–</b>') + '</td>';
  }
  function deals(p, x) {
    if (!p.rows.length || missing(p)) return '';
    return '<div><p class="lpr-way">' + u.esc(way(x)) + '</p><ul class="rf-out">' + p.rows.map(function (y) {
      return '<li' + (y.fast ? ' class="lp-fast"' : '') + '><div>' + u.item(y.type, y.bp) + '<small class="rf-why">' + u.esc(sells(y, true)) + '</small></div><span>×' + u.few(y.n) + '<small class="rf-why">' + u.esc(t('lps.times', u.few(y.k))) + '</small></span><span class="rf-isk">' + u.whole(y.isk) + '</span></li>';
    }).join('') + '<li class="lps-sum"><b>' + u.esc(t('lpr.total')) + '</b><span></span><span class="rf-isk">' + u.whole(p.isk) + '</span></li></ul>' +
      (p.left > f().lp * 0.05 ? '<p class="note">' + u.esc(t('lpr.left', u.whole(p.left))) + '</p>' : '') + '</div>';
  }
  function detail(r) {
    return '<div class="lpr-two">' + SIDES.map(function (x) { return deals(r.by[x], x); }).join('') + '</div><ul class="lpr-co">' + r.corps.slice(0, all[r.i] ? r.corps.length : CORPS).map(function (c) {
      return '<li><span><b>' + u.esc(u.corpName(c.co)) + '</b>' + ' <small>' + u.esc(hires(c)) + '</small>' + '</span><span class="lpr-b">' + (u.openAgents && hires(c) !== t('lpr.noAg') ? '<button type="button" class="mbtn" data-lragents="' + c.co + '">' + u.esc(t('lpr.find')) + '</button>' : '') +
        '<button type="button" class="mbtn" data-lrstore="' + c.co + '">' + u.esc(t('lpr.store')) + '</button></span></li>';
    }).join('') + '</ul>' + (r.corps.length > CORPS && !all[r.i] ? '<button type="button" class="link" data-lrcorps="' + r.i + '">' + u.esc(t('mkt.moreN', u.few(r.corps.length - CORPS))) + '</button>' : '');
  }
  function tableRow(r, i) {
    var o = !!open[r.i], c = r.corps[0], n = r.corps.length - 1, sold = r.plan.rows.length ? r.plan : r.other, from = sold === r.by.sell ? 'sell' : 'buy', top = sold.rows[0], rest = sold.rows.length - 1, more = t('lps.more') + ': ' + u.corpName(c.co);
    return '<tr><td class="cname"><div class="rf-n"><button type="button" class="pi-more" data-lrmore="' + r.i + '" aria-expanded="' + o + '" aria-label="' + u.esc(more) + '">' + (o ? '−' : '+') + '</button><div><b class="lpr-n">' + (i + 1) + '. ' + u.esc(u.corpName(c.co)) + '</b>' +
      (n ? ' <span class="rf-x">' + u.esc(t(n === 1 ? 'lpr.also1' : 'lpr.also', n)) + '</span>' : '') + '<small class="rf-why">' + u.esc(hires(c)) + '</small></div></div></td>' +
      SIDES.map(function (x) { return side(r, x); }).join('') +
      '<td class="lpr-top' + (top.fast && !missing(sold) ? ' lp-fast' : '') + '" data-l="' + u.esc(t('lpr.top') + ' · ' + way(from)) + '">' + u.item(top.type, top.bp) + '<small>' + u.esc((from === cfg().side ? '' : way(from) + ': ') + sells(top) + (rest ? ' · ' + t(rest === 1 ? 'lpr.rest1' : 'lpr.rest', rest) : '')) + '</small></td></tr>' +
      (o ? '<tr class="rf-sub"><td colspan="4">' + detail(r) + '</td></tr>' : '');
  }
  function sellsAny(r) { return r.plan.isk > 0 || r.other.isk > 0; }
  function says(x, r, p) { return t(x === 'sell' ? 'lpr.bestS' : 'lpr.bestB', u.corpName(r.corps[0].co), u.per(p.per)); }
  function head(x) {
    var on = cfg().side === x;
    return '<th class="cnum"' + (on ? ' aria-sort="descending"' : '') + '><button type="button" class="sortbtn' + (on ? ' on' : '') + '" data-lrsort="' + x + '">' + u.esc(way(x)) + (on ? ' ▼' : '') + '</button><small>' + u.esc(t('lps.per')) + '</small></th>';
  }
  function rankingCard(good) {
    var c = f(), filters = c.lv ? [t('lpr.lv', c.lv), u.divisions()[c.dv], t('af.' + (c.sec === 'all' ? 'any' : c.sec))] : [t('lpr.every')];
    if (c.bp) filters.push(t('lpr.bp'));
    var best = good[0];
    return { kind: 'lp', at: pricedAt, title: t('lpr.tab'),
      summary: u.marketName() + ' · ' + u.whole(c.lp) + ' LP · ' + way(cfg().side) + ' · ' + u.corpName(best.corps[0].co) + ' · ' + u.per(best.plan.per) + ' ' + t('lps.per'),
      rows: [filters.join(' · '), S.historyNote(D, t)].concat(good.map(function (r, i) {
        return (i + 1) + '. ' + u.corpName(r.corps[0].co) + ' · ' + u.per(r.plan.per) + ' ' + t('lps.per');
      })) };
  }
  function html() {
    if (state === 'load') return '<p class="note" role="status">' + u.esc(t('loadingShort')) + '</p>';
    if (state === 'fail') return '<p class="note" role="alert">' + u.esc(t('lpr.failed')) + '</p><button type="button" class="mbtn" data-lrretry>' + u.esc(t('room.retry')) + '</button>';
    if (!D) return '';
    var l = rows(), good = l.filter(sellsAny), best = rival(good), busy = wait > 0 || looking, h = '', none = l.reduce(function (n, r) { return n + (sellsAny(r) ? 0 : r.corps.length); }, 0);
    var partial = Object.keys(dead).length > 0;
    if (partial && !busy) h += '<p class="note" role="status">' + u.esc(t('lpr.partial')) + '</p>';
    if (busy) h += '<p class="note" role="status">' + u.esc(t('lpr.busy', u.few(nAsked - wait), u.few(nAsked))) + '</p>';
    else if (Object.keys(failed).length) h += '<p class="note" role="alert">' + u.esc(t('as.retry')) + '</p><button type="button" class="mbtn" data-lrretry>' + u.esc(t('room.retry')) + '</button>';
    else if (good.length && !partial) h += '<p class="rf-say" role="status">' + (good[0].plan.isk > 0 ? u.esc(says(cfg().side, good[0], good[0].plan)) : '') + (best ? ' <small>' + u.esc(says(cfg().side === 'sell' ? 'buy' : 'sell', best, best.other)) + '</small>' : '') + '</p>';
    if (!busy && !partial && !Object.keys(failed).length && good.length && good[0].plan.isk > 0)
      h += '<button type="button" class="mbtn" data-lrcard>' + u.esc(t('card.open')) + '</button>';
    h += good.length ? '<div class="mscroll' + (busy ? ' rf-busy' : '') + '"><table class="mtable mc ap-t rf-t lps-t lpr-t"><thead><tr><th>' + u.esc(t('af.co')) + '</th>' + SIDES.map(head).join('') + '<th>' + u.esc(t('lpr.top')) + '<small>' + u.esc(way(cfg().side)) + '</small></th></tr></thead><tbody>' +
      good.slice(0, more).map(tableRow).join('') + '</tbody></table></div>' : partial ? '' : '<p class="note">' + u.esc(t(l.length ? 'lpr.noSale' : 'lpr.none')) + '</p>';
    if (good.length > more) h += '<button type="button" class="link" data-lrnext>' + u.esc(t('mkt.moreN', u.few(good.length - more))) + '</button>';
    h += '<p class="note">' + u.esc(u.marketName() + ' · ' + t('lps.read', u.when(pricedAt)) + ' · ' + S.historyNote(D, t)) + '</p>';
    if (none && good.length && !partial) h += '<p class="note">' + u.esc(t(none === 1 ? 'lpr.out1' : 'lpr.out', none)) + '</p>';
    return h + (f().lv ? '<p class="note">' + u.esc(t('lpr.sec')) + '</p>' : '');
  }
  function paint() { if (box && $('lprOut')) u.write($('lprOut'), html()); }
  function later() { if (!timer) timer = setTimeout(function () { timer = 0; if (held) later(); else paint(); }, 300); }
  function again() { kept = null; more = ROWS; look(job); paint(); }

  function onClick(e) {
    var b = e.target.closest('button'), d = b && b.dataset;
    if (!b) return;
    if (d.lrcard != null) {
      var good = rows().slice(0, more).filter(function (r) { return r.plan.isk > 0; });
      if (good.length && !wait && !looking && !Object.keys(failed).length && !Object.keys(dead).length) root.WCUtil.shareCard(t, u.lang(), rankingCard(good));
    }
    else if (d.lpitem) u.openItem(+d.lpitem);
    else if (d.lrmore) { open[d.lrmore] = !open[d.lrmore]; paint(); }
    else if (d.lrcorps) { all[d.lrcorps] = true; paint(); }
    else if (d.lragents) u.openAgents(+d.lragents, false, f().lv ? { dv: f().dv, lv: f().lv, sec: f().sec } : null);
    else if (d.lrstore) u.openStore(+d.lrstore);
    else if (d.lrnext != null) { more += ROWS; look(job); paint(); }
    else if (d.lrretry != null) load();
    else if (d.lrsort && d.lrsort !== cfg().side) { cfg().side = d.lrsort; u.save(); form(); again(); }
  }
  function onChange(e) {
    var n = e.target, k = n.dataset.lr, c = f(), v = n.value;
    if (!k) return;
    if (k === 'hub' || k === 'side') cfg()[k] = v;
    else if (k === 'bp') c.bp = n.checked;
    else if (k === 'lp') { var a = u.count(v); if (a >= S.RANK.min && a <= S.RANK.max) c.lp = a; n.value = n.defaultValue = u.whole(c.lp); }
    else c[k] = k === 'sec' ? v : +v;
    u.save(); form();
    if (k === 'hub' || k === 'bp' || state) load(); else if (D) again();
  }
  // host: what the LP page lends; el: its box for the ranking
  function init(host, el) {
    u = host; box = el;
    box.innerHTML = '<div class="pi-set lpr-top" id="lprTop"></div><label class="check"><input type="checkbox" data-lr="bp" id="lprBp"> <span id="lprBpT"></span></label><div id="lprOut"></div><details class="pi-skd rf-fold lpr-how" id="lprHow"></details>';
    box.addEventListener('click', onClick);
    box.addEventListener('change', onChange);
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.lr === 'lp') e.target.blur(); });
    box.addEventListener('pointerdown', function (e) { if (e.target.closest('#lprOut')) held = true; });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (x) { root.addEventListener(x, function () { held = false; }); });
    texts();
  }
  function show() {
    if (!box) return;
    texts();
    if (!D || state === 'fail' || Object.keys(failed).length || market !== cfg().hub || Date.now() - readAt > FRESH) load();
    else if (!state) { kept = null; look(job); paint(); }
  }

  var pub = { unpack: unpack, plan: plan, hiring: hiring, pool: pool, rank: rank, walk: walk, pace: pace, SHARE: SHARE, WEEK: WEEK, MARGIN: MARGIN, init: init, show: show, texts: texts };
  if (node) module.exports = pub;
  root.WCLpRank = pub;
}(typeof window !== 'undefined' ? window : globalThis));
