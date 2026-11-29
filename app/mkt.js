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
  var HUBS = [
    { key: 'jita', system: 30000142, station: 60003760, region: 10000002 },
    { key: 'amarr', system: 30002187, station: 60008494, region: 10000043 },
    { key: 'dodixie', system: 30002659, station: 60011866, region: 10000032 },
    { key: 'rens', system: 30002510, station: 60004588, region: 10000030 },
    { key: 'hek', system: 30002053, station: 60005686, region: 10000042 }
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

  // At most n requests at a time; the rest wait their turn.
  function limiter(n) {
    var active = 0, queue = [];
    function next() {
      while (active < n && queue.length) {
        var job = queue.shift();
        active++;
        job.fn().then(function (v) { active--; job.ok(v); next(); }, function (e) { active--; job.no(e); next(); });
      }
    }
    return function (fn) { return new Promise(function (ok, no) { queue.push({ fn: fn, ok: ok, no: no }); next(); }); };
  }
  var esiQueue = limiter(4);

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
  // Best prices at one station from a region's orders: lowest sell, highest buy, what is on offer.
  function book(rows, station) {
    var sells = [], buys = [];
    (rows || []).forEach(function (o) {
      if (station == null || o.location_id === station) (o.is_buy_order ? buys : sells).push([o.price, o.volume_remain]);
    });
    sells.sort(function (a, b) { return a[0] - b[0]; });
    buys.sort(function (a, b) { return b[0] - a[0]; });
    // what is on offer near the best price (within 10%): far-off orders, like 0.01 ISK buy orders, are left out
    var near = function (l, ok) { return l.reduce(function (s, x) { return ok(x[0]) ? s + x[1] : s; }, 0); };
    var bs = sells.length ? sells[0][0] : null, bb = buys.length ? buys[0][0] : null;
    return {
      sell: bs, buy: bb,
      sellVol: near(sells, function (p) { return p <= bs * 1.1; }), buyVol: near(buys, function (p) { return p >= bb * 0.9; }),
      sellN: sells.length, buyN: buys.length,
      sells: sells.slice(0, 6), buys: buys.slice(0, 6)
    };
  }
  function hubBook(h, type, opt) {
    var g = GLOBAL[type];
    return orders(g || h.region, type, opt).then(function (rows) { return book(rows, g ? null : h.station); });
  }

  // ---------- station summaries (Fuzzwork) ----------
  // Lowest sell and highest buy at a station for many types at once; refreshed there about every 30 minutes.
  function parseAggregates(body) {
    var out = {};
    Object.keys(body || {}).forEach(function (id) {
      var x = body[id] || {}, s = x.sell || {}, b = x.buy || {};
      out[id] = {
        sell: +s.orderCount > 0 ? +s.min : null, buy: +b.orderCount > 0 ? +b.max : null,
        sellVol: +s.volume || 0, buyVol: +b.volume || 0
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
    var a7 = avgAt(7), a30 = avgAt(30);
    return {
      day: day, avg: last[1], chg7: a7 ? last[1] / a7 - 1 : null, chg30: a30 ? last[1] / a30 - 1 : null,
      vol7: volOver(7), vol30: volOver(30),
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
  function history(region, type, opt) {
    var key = LS + region + ':' + type;
    return cached('h' + region + ':' + type, 30 * 60000, function () {
      var c = lsGet(key);
      if (c && c.exp > Date.now() && Array.isArray(c.h)) return Promise.resolve(c.h);
      return esiQueue(function () { return getJson(ESI + '/markets/' + region + '/history/?' + DS + '&type_id=' + type, opt); })
        .then(function (r) {
          var h = compactHistory(r.body).slice(-400);
          var exp = Date.parse(r.headers.get('expires') || '');
          lsPut(key, { exp: isFinite(exp) ? exp : Date.now() + 3600000, h: h });
          return h;
        });
    });
  }

  function historyAt(h, type, opt) { return history(GLOBAL[type] || h.region, type, opt); }

  return {
    HUBS: HUBS, hub: hub, globalRegion: globalRegion, historyAt: historyAt, getJson: getJson, limiter: limiter,
    orders: orders, book: book, hubBook: hubBook,
    parseAggregates: parseAggregates, stationPrices: stationPrices,
    compactHistory: compactHistory, summary: summary, history: history
  };
});
