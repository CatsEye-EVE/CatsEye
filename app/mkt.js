/* Market prices for Cat's Eye's price tab: the five trade hubs, live orders and daily history from ESI,
   station summaries from Fuzzwork for long lists. Everything is fetched by the viewer's own browser or PC.
   Classic script: window.WCMkt in a page, module.exports in Node (tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCMkt = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ESI = 'https://esi.evetech.net/latest';
  var DS = 'datasource=tranquility';
  var FUZZ = 'https://market.fuzzwork.co.uk/aggregates/';
  // The trade hubs: solar system, the hub station, its region. Names come from the map data.
  // owner = the station's corporation and its faction (names ko, en, ru, ja from the SDE): broker fees in an NPC
  // station go down with your standing toward both.
  var FACTION = {
    caldari: ['칼다리 연합', 'Caldari State', 'Государство Калдари', 'カルダリ連合'],
    amarr: ['아마르 제국', 'Amarr Empire', 'Амаррская Империя', 'アマー帝国'],
    gallente: ['갈란테 연방', 'Gallente Federation', 'Галлентская Федерация', 'ガレンテ連邦'],
    minmatar: ['민마타 공화국', 'Minmatar Republic', 'Республика Минматар', 'ミンマター共和国']
  };
  var HUBS = [
    { key: 'jita', system: 30000142, station: 60003760, region: 10000002,
      corp: ['칼다리 해군', 'Caldari Navy', 'Caldari Navy', 'カルダリ海軍'], faction: FACTION.caldari },
    { key: 'amarr', system: 30002187, station: 60008494, region: 10000043,
      corp: ['황실', 'Emperor Family', 'Emperor Family', '皇族'], faction: FACTION.amarr },
    { key: 'dodixie', system: 30002659, station: 60011866, region: 10000032,
      corp: ['연방 해군', 'Federation Navy', 'Federation Navy', '連邦海軍'], faction: FACTION.gallente },
    { key: 'rens', system: 30002510, station: 60004588, region: 10000030,
      corp: ['브루터 부족', 'Brutor Tribe', 'Brutor Tribe', 'ブルートー部族'], faction: FACTION.minmatar },
    { key: 'hek', system: 30002053, station: 60005686, region: 10000042,
      corp: ['바운들리스 크리에이션', 'Boundless Creation', 'Boundless Creation', 'バウンドレスクリエーション'], faction: FACTION.minmatar }
  ];
  var TIMEOUT_MS = 30000;
  // Traded on one market for all of New Eden instead of per region: PLEX (ESI region 19000001; its orders sit in
  // many stations but every one of them is open to the whole cluster).
  var GLOBAL = { 44992: 19000001 };
  function globalRegion(type) { return GLOBAL[type] || null; }

  function hub(key) { return HUBS.filter(function (h) { return h.key === key; })[0] || HUBS[0]; }

  function withTimeout(p, ms) {
    var timer;
    return Promise.race([p, new Promise(function (_, no) { timer = setTimeout(function () { no(new Error('timeout')); }, ms); })])
      .then(function (v) { clearTimeout(timer); return v; }, function (e) { clearTimeout(timer); throw e; });
  }
  function getJson(url, opt) {
    var f = (opt && opt.fetch) || fetch;
    return withTimeout(f(url), TIMEOUT_MS).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json().then(function (body) { return { body: body, headers: r.headers }; });
    });
  }

  // One promise per key while it is fresh, so two views asking at once share a request.
  var mem = {};
  function cached(key, ttl, make) {
    var hit = mem[key];
    if (hit && hit.until > Date.now()) return hit.p;
    var p = make();
    mem[key] = { p: p, until: Date.now() + ttl };
    p.catch(function () { if (mem[key] && mem[key].p === p) delete mem[key]; });
    return p;
  }

  // At most n requests at a time. Urgent ones (the item on screen) go before background ones (history for a
  // long list), and a queued background request can be moved to the front when it becomes urgent.
  function limiter(n) {
    var active = 0, hi = [], lo = [], byKey = {};
    function next() {
      while (active < n && (hi.length || lo.length)) {
        var job = hi.length ? hi.shift() : lo.shift();
        if (job.key) delete byKey[job.key];
        active++;
        job.fn().then(function (v) { active--; job.ok(v); next(); }, function (e) { active--; job.no(e); next(); });
      }
    }
    var run = function (fn, urgent, key) {
      return new Promise(function (ok, no) {
        var job = { fn: fn, ok: ok, no: no, key: key };
        if (key) byKey[key] = job;
        (urgent === false ? lo : hi).push(job);
        next();
      });
    };
    run.promote = function (key) {
      var job = byKey[key], k = job ? lo.indexOf(job) : -1;
      if (k >= 0) { lo.splice(k, 1); hi.push(job); next(); }
    };
    return run;
  }
  var esiQueue = limiter(6);

  // ---------- orders ----------
  // All orders of one type in a region (ESI pages through X-Pages), cached five minutes like ESI itself.
  function orders(region, type, opt) {
    return cached('o' + region + ':' + type, 5 * 60000, function () {
      var url = ESI + '/markets/' + region + '/orders/?' + DS + '&order_type=all&type_id=' + type;
      return esiQueue(function () { return getJson(url + '&page=1', opt); }).then(function (first) {
        var n = Math.min(+(first.headers.get('x-pages') || 1) || 1, 20), more = [];
        for (var p = 2; p <= n; p++) more.push(esiQueue(getJson.bind(null, url + '&page=' + p, opt)));
        return Promise.all(more).then(function (rest) {
          return rest.reduce(function (all, r) { return all.concat(r.body); }, first.body);
        });
      });
    });
  }
  // The order book at one station (or the whole region when station is null), like the market window:
  // sellers cheapest first, buyers dearest first. Each order: {p price, q quantity, loc, sys, range, min, exp}.
  function book(rows, station) {
    var sells = [], buys = [];
    (rows || []).forEach(function (o) {
      if (station != null && o.location_id !== station) return;
      var x = { p: o.price, q: o.volume_remain, loc: o.location_id, sys: o.system_id, range: o.range || '', min: o.min_volume || 1,
        exp: Date.parse(o.issued || '') + (o.duration || 0) * 864e5 };
      (o.is_buy_order ? buys : sells).push(x);
    });
    sells.sort(function (a, b) { return a.p - b.p; });
    buys.sort(function (a, b) { return b.p - a.p; });
    // what is on offer near the best price (within 10%): far-off orders, like 0.01 ISK buy orders, are left out
    var near = function (l, ok) { return l.reduce(function (s, x) { return ok(x.p) ? s + x.q : s; }, 0); };
    var bs = sells.length ? sells[0].p : null, bb = buys.length ? buys[0].p : null;
    return {
      sell: bs, buy: bb,
      sellVol: near(sells, function (p) { return p <= bs * 1.1; }), buyVol: near(buys, function (p) { return p >= bb * 0.9; }),
      sellN: sells.length, buyN: buys.length, sells: sells, buys: buys
    };
  }
  // {st: the hub station's book, all: the whole region's} (PLEX: one book for the cluster-wide market)
  function hubBook(h, type, opt) {
    var g = GLOBAL[type];
    return orders(g || h.region, type, opt).then(function (rows) {
      var st = book(rows, g ? null : h.station);
      return { st: st, all: g ? st : book(rows, null) };
    });
  }

  // How far to trust a hub's prices for one item: is there steady trade behind them, is there stock near the
  // best price, and is that price close to what people actually paid lately? b = a book (or a Fuzzwork summary),
  // s = summary() of the region's daily history. Reasons come back as [text key, value] for the page to word.
  function confidence(b, s) {
    if (!b || (b.sell == null && b.buy == null)) return { level: 'low', score: 0, why: [['cf.noOrders']] };
    if (!s) return { level: 'low', score: 10, why: [['cf.noHistory']] };
    var score = 100, why = [], price = s.avg30 || s.avg, iskDay = s.vol30 * price;
    if (s.days30 < 10) { score -= 40; why.push(['cf.rare', s.days30]); }
    else if (s.days30 < 20) { score -= 20; why.push(['cf.some', s.days30]); }
    if (iskDay < 5e6) { score -= 35; why.push(['cf.thin', iskDay]); }
    else if (iskDay < 5e7) { score -= 15; why.push(['cf.small', iskDay]); }
    if (b.sell != null && price) {
      var dev = b.sell / price - 1;
      if (Math.abs(dev) > 0.25) { score -= 30; why.push(['cf.far', dev]); }
      else if (Math.abs(dev) > 0.1) { score -= 10; why.push(['cf.off', dev]); }
    }
    // a margin needs both sides: a buy price far under what people paid lately is not a price you can count on
    if (b.buy != null && price) {
      var devB = b.buy / price - 1;
      if (devB < -0.3) { score -= 35; why.push(['cf.buyFar', devB]); }
      else if (devB < -0.15) { score -= 10; why.push(['cf.buyOff', devB]); }
    }
    if (s.vol30 > 0 && b.sellVol != null && b.sellVol < s.vol30 * 0.2) { score -= 15; why.push(['cf.shallow', b.sellVol / s.vol30]); }
    if (b.sellN != null && b.sellN + (b.buyN || 0) < 5) { score -= 10; why.push(['cf.few', b.sellN + (b.buyN || 0)]); }
    score = Math.max(0, score);
    return { level: score >= 70 ? 'high' : score >= 40 ? 'mid' : 'low', score: score, why: why };
  }
  // ---------- fees ----------
  // The game's own skill text (ESI type descriptions, read 2026-11-30): sales tax starts at 7.5% and each level of
  // Accounting takes 11% off it; the broker fee in an NPC station is 3%, less 0.3% per level of Broker Relations,
  // 0.03% per point of standing toward the station owner's faction and 0.02% toward its corporation (unmodified
  // standings, EVE University "Trading"). In a player (Upwell) structure the broker fee is the SCC's 0.5% plus the
  // owner's rate and no skill or standing counts. Sales tax is the same everywhere. Not counted: relisting costs and
  // the 100 ISK minimum per order.
  var FEE = { tax: 0.075, perAcc: 0.11, broker: 0.03, perBr: 0.003, perFaction: 0.0003, perCorp: 0.0002, scc: 0.005 };
  var FEE_DEFAULT = { on: true, acc: 4, br: 4, hubs: {} };
  function level(x) { x = Math.round(+x || 0); return x < 0 ? 0 : x > 5 ? 5 : x; }
  function standing(x) { x = +x || 0; return x < -10 ? -10 : x > 10 ? 10 : x; }
  function salesTax(acc) { return FEE.tax * (1 - FEE.perAcc * level(acc)); }
  function brokerFee(br, faction, corp) {
    return Math.max(0, FEE.broker - FEE.perBr * level(br) - FEE.perFaction * standing(faction) - FEE.perCorp * standing(corp));
  }
  function structureFee(ownerPct) { return FEE.scc + Math.max(0, +ownerPct || 0) / 100; }
  // cfg = {on, acc, br, hubs: {key: {fs, cs, st, own}}}: the fees on orders you place at that hub (all 0 when off)
  function fees(cfg, key) {
    cfg = cfg || FEE_DEFAULT;
    if (cfg.on === false) return { tax: 0, broker: 0, off: true };
    var h = (cfg.hubs || {})[key] || {};
    return { tax: salesTax(cfg.acc), broker: h.st ? structureFee(h.own) : brokerFee(cfg.br, h.fs, h.cs), structure: !!h.st };
  }
  // Station trading at one hub: in with a buy order, out with a sell order. Share of the sell price that is left.
  function margin(sell, buy, f) {
    if (!sell || !buy) return null;
    f = f || { tax: 0, broker: 0 };
    return (sell * (1 - f.broker - f.tax) - buy * (1 + f.broker)) / sell;
  }
  // Buying at hub A from its sell orders (no fee) and selling at hub B: as a sell order there (broker fee and sales
  // tax), or straight into its buy orders (sales tax only). fb = the fees at B; none given = before fees.
  function hubTrade(a, b, fb) {
    if (!a || a.sell == null || !b) return null;
    fb = fb || { tax: 0, broker: 0 };
    return { buyAt: a.sell, viaSell: b.sell != null ? b.sell * (1 - fb.broker - fb.tax) / a.sell - 1 : null,
      viaBuy: b.buy != null ? b.buy * (1 - fb.tax) / a.sell - 1 : null };
  }

  // ---------- station summaries (Fuzzwork) ----------
  // Lowest sell and highest buy at a station for many types at once; refreshed there about every 30 minutes.
  function parseAggregates(body) {
    var out = {};
    Object.keys(body || {}).forEach(function (id) {
      var x = body[id] || {}, s = x.sell || {}, b = x.buy || {};
      out[id] = {
        sell: +s.orderCount > 0 ? +s.min : null, buy: +b.orderCount > 0 ? +b.max : null,
        sellVol: +s.volume || 0, buyVol: +b.volume || 0, sellN: +s.orderCount || 0, buyN: +b.orderCount || 0
      };
    });
    return out;
  }
  function stationPrices(station, types, opt) {
    var chunks = [];
    for (var k = 0; k < types.length; k += 200) chunks.push(types.slice(k, k + 200));
    return Promise.all(chunks.map(function (ids) {
      var key = 'f' + station + ':' + ids.join(',');
      return cached(key, 5 * 60000, function () {
        return getJson(FUZZ + '?station=' + station + '&types=' + ids.join(','), opt).then(function (r) { return parseAggregates(r.body); });
      });
    })).then(function (parts) { return Object.assign.apply(null, [{}].concat(parts)); });
  }

  // ---------- daily history ----------
  // ESI rows -> [[day number (days since 1970-01-01 UTC), average, highest, lowest, volume, orders]], oldest first.
  function compactHistory(rows) {
    return (rows || []).map(function (r) {
      return [Math.round(Date.parse(r.date + 'T00:00:00Z') / 864e5), r.average, r.highest, r.lowest, r.volume, r.order_count];
    }).filter(function (r) { return isFinite(r[0]); }).sort(function (a, b) { return a[0] - b[0]; });
  }
  // What a list row shows: newest daily average, change over 7 and 30 days, mean daily volume
  // (days without trades count as zero), the last 30 days of averages for a small trend line.
  function summary(h) {
    if (!h || !h.length) return null;
    var last = h[h.length - 1], day = last[0];
    function avgAt(d) { for (var k = h.length - 1; k >= 0; k--) if (h[k][0] <= day - d) return h[k][1]; return null; }
    function volOver(n) { var s = 0; for (var k = h.length - 1; k >= 0 && h[k][0] > day - n; k--) s += h[k][4]; return s / n; }
    var a7 = avgAt(7), a30 = avgAt(30), isk = 0, units = 0, days = 0;
    for (var k = h.length - 1; k >= 0 && h[k][0] > day - 30; k--) { isk += h[k][1] * h[k][4]; units += h[k][4]; if (h[k][4] > 0) days++; }
    return {
      day: day, avg: last[1], chg7: a7 ? last[1] / a7 - 1 : null, chg30: a30 ? last[1] / a30 - 1 : null,
      vol7: volOver(7), vol30: volOver(30), avg30: units ? isk / units : last[1], days30: days,
      spark: h.filter(function (r) { return r[0] > day - 30; }).map(function (r) { return [r[0], r[1]]; })
    };
  }

  // Kept in localStorage until ESI publishes the next day (its Expires header, about 11:05 UTC).
  var LS = 'wcmap:mh:', LS_INDEX = 'wcmap:mhIndex', LS_MAX = 150;
  function lsGet(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function lsPut(k, v) {
    try {
      var idx = lsGet(LS_INDEX) || {};
      idx[k] = Date.now();
      var keys = Object.keys(idx).sort(function (a, b) { return idx[a] - idx[b]; });
      while (keys.length > LS_MAX) { var old = keys.shift(); delete idx[old]; localStorage.removeItem(old); }
      localStorage.setItem(k, JSON.stringify(v));
      localStorage.setItem(LS_INDEX, JSON.stringify(idx));
    } catch (e) { /* storage full or blocked: memory only */ }
  }
  // opt.background: a long list asking ahead of time; an item opened on screen asks urgently (and jumps the queue).
  function history(region, type, opt) {
    var key = LS + region + ':' + type, qk = 'h' + region + ':' + type, urgent = !(opt && opt.background);
    if (urgent) esiQueue.promote(qk);
    return cached(qk, 30 * 60000, function () {
      var c = lsGet(key);
      if (c && c.exp > Date.now() && Array.isArray(c.h)) return Promise.resolve(c.h);
      return esiQueue(function () { return getJson(ESI + '/markets/' + region + '/history/?' + DS + '&type_id=' + type, opt); }, urgent, qk)
        .then(function (r) {
          var h = compactHistory(r.body).slice(-400);
          var exp = Date.parse(r.headers.get('expires') || '');
          lsPut(key, { exp: isFinite(exp) ? exp : Date.now() + 3600000, h: h });
          return h;
        });
    });
  }

  function historyAt(h, type, opt) { return history(GLOBAL[type] || h.region, type, opt); }
  function regionOf(h, type) { return GLOBAL[type] || h.region; }

  return {
    HUBS: HUBS, hub: hub, globalRegion: globalRegion, historyAt: historyAt, getJson: getJson, limiter: limiter,
    orders: orders, book: book, hubBook: hubBook, confidence: confidence, hubTrade: hubTrade, regionOf: regionOf,
    FEE: FEE, FEE_DEFAULT: FEE_DEFAULT, salesTax: salesTax, brokerFee: brokerFee, structureFee: structureFee, fees: fees, margin: margin,
    parseAggregates: parseAggregates, stationPrices: stationPrices,
    compactHistory: compactHistory, summary: summary, history: history
  };
});
