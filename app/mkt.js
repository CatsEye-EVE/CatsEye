/* Market data for the price tab: five hubs, ESI orders and history, Fuzzwork summaries for long lists.
   window.WCMkt in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCMkt = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ESI = 'https://esi.evetech.net';
  var DS = 'compatibility_date=2026-11-19';   // ESI answers as on this date (same as app/live.js)
  var FUZZ = 'https://market.fuzzwork.co.uk/aggregates/';
  // hubs: system, station, region; corp and faction own the station (broker fee standings; ids for ESI standings), names from the SDE
  var FACTION = {
    caldari: ['칼다리 연합', 'Caldari State', 'Государство Калдари', 'カルダリ連合', 'Caldari State', 'Estado Caldari', 'État caldari'],
    amarr: ['아마르 제국', 'Amarr Empire', 'Амаррская Империя', 'アマー帝国', 'Amarr Empire', 'Imperio Amarr', 'Empire amarr'],
    gallente: ['갈란테 연방', 'Gallente Federation', 'Галлентская Федерация', 'ガレンテ連邦', 'Gallente Federation', 'Federación Gallente', 'Fédération gallente'],
    minmatar: ['민마타 공화국', 'Minmatar Republic', 'Республика Минматар', 'ミンマター共和国', 'Minmatar Republic', 'República Minmatar', 'République minmatar']
  };
  var HUBS = [
    { key: 'jita', system: 30000142, station: 60003760, region: 10000002, corpId: 1000035, facId: 500001,
      corp: ['칼다리 해군', 'Caldari Navy', 'Caldari Navy', 'カルダリ海軍', 'Caldari Navy', 'Armada Caldari', 'Caldari Navy'], faction: FACTION.caldari },
    { key: 'amarr', system: 30002187, station: 60008494, region: 10000043, corpId: 1000086, facId: 500003,
      corp: ['황실', 'Emperor Family', 'Emperor Family', '皇族', 'Emperor Family', 'Familia Imperial', 'Emperor Family'], faction: FACTION.amarr },
    { key: 'dodixie', system: 30002659, station: 60011866, region: 10000032, corpId: 1000120, facId: 500004,
      corp: ['연방 해군', 'Federation Navy', 'Federation Navy', '連邦海軍', 'Federation Navy', 'Armada de la Federación', 'Federation Navy'], faction: FACTION.gallente },
    { key: 'rens', system: 30002510, station: 60004588, region: 10000030, corpId: 1000049, facId: 500002,
      corp: ['브루터 부족', 'Brutor Tribe', 'Brutor Tribe', 'ブルートー部族', 'Brutor Tribe', 'Tribu Brutor', 'Brutor Tribe'], faction: FACTION.minmatar },
    { key: 'hek', system: 30002053, station: 60005686, region: 10000042, corpId: 1000057, facId: 500002,
      corp: ['바운들리스 크리에이션', 'Boundless Creation', 'Boundless Creation', 'バウンドレスクリエーション', 'Boundless Creation', 'Boundless Creation', 'Boundless Creation'], faction: FACTION.minmatar }
  ];
  var TIMEOUT_MS = 30000;
  // PLEX trades on one cluster-wide market (ESI region 19000001)
  var GLOBAL = { 44992: 19000001 };
  function globalRegion(type) { return GLOBAL[type] || null; }

  function hub(key) { return HUBS.filter(function (h) { return h.key === key; })[0] || HUBS[0]; }

  // Per route family: a history cooldown does not block orders or Fuzzwork.
  var holds = Object.create(null);
  function cooldown(kind) { return Math.max(0, (holds[kind] || 0) - Date.now()); }   // ms until a held family asks again
  function getJson(url, opt) {
    var f = (opt && opt.fetch) || fetch;
    var bucket = url.indexOf(ESI + '/') === 0 ? (url.indexOf('/history/') >= 0 ? 'history' : 'orders') : 'summary';
    if (Date.now() < holds[bucket]) return Promise.reject(new Error('HTTP 429 (cooldown)'));
    var ac = typeof AbortController === 'function' ? new AbortController() : null, timer;
    var work = Promise.resolve().then(function () { return f(url, ac ? { signal: ac.signal } : {}); }).then(function (r) {
      if (r.status === 420 || r.status === 429) {
        var h = r.headers && r.headers.get ? r.headers.get('retry-after') : null;
        var wait = h && /^[0-9]+$/.test(h) ? Number(h) * 1000 : Date.parse(h || '') - Date.now();
        holds[bucket] = Math.max(holds[bucket] || 0, Date.now() + (wait > 0 ? wait : 60000));
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var received = Date.now();
      return r.json().then(function (body) { return { body: body, headers: r.headers, received: received }; });
    });
    var timeout = new Promise(function (_, no) {
      timer = setTimeout(function () { no(new Error('timeout')); if (ac) ac.abort(); }, TIMEOUT_MS);
    });
    return Promise.race([work, timeout]).finally(function () { clearTimeout(timer); });
  }

  // A provider may shorten the fallback lifetime. Never reuse a response marked
  // for revalidation without another request, even when it came from a later page.
  function deadline(r, fallback) {
    var get = function (k) { return r.headers && r.headers.get ? r.headers.get(k) : null; };
    var cc = get('cache-control') || '';
    if (/(?:^|,)\s*(?:no-cache|no-store)\b/i.test(cc)) return 0;
    var ma = /(?:^|,)\s*max-age\s*=\s*"?(\d+)/i.exec(cc);
    var age = Math.max(0, Number(get('age')) || 0) * 1000;
    if (ma) return r.received + Math.max(0, Number(ma[1]) * 1000 - age);
    var exp = Date.parse(get('expires') || '');
    if (!isFinite(exp)) return r.received + fallback;
    var date = Date.parse(get('date') || '');
    return isFinite(date) ? r.received + Math.max(0, exp - date - age) : exp;
  }

  // Pending requests are shared independently of the bounded result cache.
  var mem = new Map(), pending = new Map();
  function cached(key, ttl, make) {
    if (pending.has(key)) return pending.get(key);
    var hit = mem.get(key);
    if (hit && hit.until > Date.now()) return hit.p;
    mem.delete(key);
    var until = Infinity;
    var p = make(function (exp) { until = Math.min(until, exp); }).then(function (value) {
      pending.delete(key);
      var now = Date.now();
      until = Math.min(until, now + ttl);
      if (until > now) {
        if (mem.size >= 512) {
          mem.forEach(function (entry, k) { if (entry.until <= now) mem.delete(k); });
          if (mem.size >= 512) mem.delete(mem.keys().next().value);
        }
        mem.set(key, { p: p, until: until });
      }
      return value;
    }, function (e) { pending.delete(key); throw e; });
    pending.set(key, p);
    return p;
  }

  // at most n requests at once; urgent ones first, a queued background one can be promoted
  function limiter(n) {
    var active = 0, hi = [], lo = [], byKey = {};
    function next() {
      while (active < n && (hi.length || lo.length)) {
        let job = hi.length ? hi.shift() : lo.shift();
        if (job.key) delete byKey[job.key];
        active++;
        Promise.resolve().then(job.fn).then(function (v) { active--; job.ok(v); next(); }, function (e) { active--; job.no(e); next(); });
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
  // all orders of a type in a region, cached 5 min like ESI; opt.background for list rows, behind what is on screen
  function orders(region, type, opt) {
    var qk = 'o' + region + ':' + type, urgent = !(opt && opt.background);
    if (urgent) esiQueue.promote(qk);
    return cached(qk, 5 * 60000, function (limit) {
      var url = ESI + '/markets/' + region + '/orders/?' + DS + '&order_type=all&type_id=' + type;
      return esiQueue(function () { return getJson(url + '&page=1', opt); }, urgent, qk).then(function (first) {
        var n = Math.min(+(first.headers.get('x-pages') || 1) || 1, 20), more = [];
        for (var p = 2; p <= n; p++) more.push(esiQueue(getJson.bind(null, url + '&page=' + p, opt), urgent));
        // when ESI made this copy of the book (Last-Modified), kept on the rows for the age line; not enumerable
        var at = Date.parse(first.headers.get('last-modified') || '');
        return Promise.all(more).then(function (rest) {
          [first].concat(rest).forEach(function (r) { limit(deadline(r, 300000)); });
          var all = rest.reduce(function (a, r) { return a.concat(r.body); }, Array.isArray(first.body) ? first.body.slice() : first.body);
          if (Array.isArray(all)) Object.defineProperty(all, 'at', { value: isFinite(at) ? at : Date.now(), configurable: true });
          return all;
        });
      });
    });
  }
  // book at a station (whole region if station is null), sellers cheapest first
  // order = {id, p, q, loc, sys, range, min, exp}
  function book(rows, station) {
    var sells = [], buys = [];
    (rows || []).forEach(function (o) {
      if (station != null && o.location_id !== station) return;
      var x = { id: o.order_id, p: o.price, q: o.volume_remain, loc: o.location_id, sys: o.system_id, range: o.range || '', min: o.min_volume || 1,
        exp: Date.parse(o.issued || '') + (o.duration || 0) * 864e5 };
      (o.is_buy_order ? buys : sells).push(x);
    });
    sells.sort(function (a, b) { return a.p - b.p; });
    buys.sort(function (a, b) { return b.p - a.p; });
    // depth only counts orders within 10% of the best price (0.01 ISK bids would add billions)
    var near = function (l, ok) { return l.reduce(function (s, x) { return ok(x.p) ? s + x.q : s; }, 0); };
    var bs = sells.length ? sells[0].p : null, bb = buys.length ? buys[0].p : null;
    return {
      sell: bs, buy: bb,
      sellVol: near(sells, function (p) { return p <= bs * 1.1; }), buyVol: near(buys, function (p) { return p >= bb * 0.9; }),
      sellN: sells.length, buyN: buys.length, sells: sells, buys: buys
    };
  }
  // Price for a meaningful quantity: walk the book (best first) for q units. A lone small order at the top
  // (one unit at 299 when everyone else bids 260) no longer sets the price.
  function vwap(rows, q) {
    var left = q, isk = 0, got = 0;
    for (var k = 0; k < rows.length && left > 0; k++) {
      var take = Math.min(left, rows[k].q);
      isk += take * rows[k].p; got += take; left -= take;
    }
    return got ? isk / got : null;
  }
  // reference trade size: 2% of a day's units (30-day mean), at least one
  function refQty(s) { return s && s.vol30 > 0 ? Math.max(1, Math.round(s.vol30 * 0.02)) : 1; }
  // {sell, buy} for q units, plus the raw top orders and whether they were thinner than q (price moved > 1%)
  function deep(b, q) {
    if (!b) return null;
    var out = { q: q, sell: b.sell, buy: b.buy, top: { sell: b.sell, buy: b.buy, sellQ: b.sells && b.sells[0] ? b.sells[0].q : 0, buyQ: b.buys && b.buys[0] ? b.buys[0].q : 0 }, thinSell: false, thinBuy: false };
    // within 1% the in-game top price stays (it is what players see); beyond that the volume price replaces it
    var vs = b.sells && b.sells.length && q > 1 ? vwap(b.sells, q) : null, vb = b.buys && b.buys.length && q > 1 ? vwap(b.buys, q) : null;
    if (vs != null && vs > b.sell * 1.01) { out.sell = vs; out.thinSell = true; }
    if (vb != null && vb < b.buy * 0.99) { out.buy = vb; out.thinBuy = true; }
    return out;
  }
  // A hub's prices and confidence, the same on item pages and in lists: prices for refQty units (deep), stock counted
  // within 10% of those prices, so one cheap unit on top moves neither. b = book(), s = summary() (null: no history yet
  // or none at all; the caller knows which). Returns {d: deep(), sellVol, buyVol, cf: confidence()}
  function quote(b, s) {
    if (!b) return null;
    var d = deep(b, refQty(s)), near = function (l, ok) { return (l || []).reduce(function (a, x) { return ok(x.p) ? a + x.q : a; }, 0); };
    var sellVol = d.sell != null ? near(b.sells, function (p) { return p <= d.sell * 1.1; }) : 0;
    var buyVol = d.buy != null ? near(b.buys, function (p) { return p >= d.buy * 0.9; }) : 0;
    return { d: d, sellVol: sellVol, buyVol: buyVol, cf: confidence({ sell: d.sell, buy: d.buy, sellVol: sellVol, buyVol: buyVol, sellN: b.sellN, buyN: b.buyN,
      thinSell: d.thinSell, thinBuy: d.thinBuy }, s) };
  }
  // One load hauled from hub A to hub B: buy A's sell orders cheapest first while each unit still earns at B.
  // opt.mode 'buy' = into B's buy orders, best first, after sales tax; 'sell' = as a sell order at opt.price
  // after broker fee and tax, at most opt.daily units. opt.cap = units the cargo holds.
  // Returns {q, cost, revenue, profit}; q is 0 when nothing pays.
  function haul(a, b, fb, opt) {
    var sells = (a && a.sells) || [], cap = Math.max(0, Math.floor(opt.cap)), q = 0, cost = 0, rev = 0, k, t;
    fb = fb || { tax: 0, broker: 0 };
    if (opt.mode === 'sell') {
      if (opt.price == null) return { q: 0, cost: 0, revenue: 0, profit: 0 };
      var net = opt.price * (1 - fb.broker - fb.tax), lim = Math.min(cap, Math.max(0, Math.floor(opt.daily || 0)));
      for (k = 0; k < sells.length && q < lim && sells[k].p < net; k++) {
        t = Math.min(sells[k].q, lim - q);
        q += t; cost += t * sells[k].p; rev += t * net;
      }
    } else {
      var buys = (b && b.buys) || [], j = 0, leftA = sells.length ? sells[0].q : 0, leftB = buys.length ? buys[0].q : 0;
      // Look ahead only to the minimum. As bids get cheaper, a discarded ask cannot qualify again.
      var end = 0, supply = 0;
      k = 0;
      while (q < cap && k < sells.length && j < buys.length) {
        var pa = sells[k].p, pb = buys[j].p * (1 - fb.tax);
        if (pb <= pa) break;
        if (leftB === buys[j].q && buys[j].min > 1) {
          var need = Math.min(leftB, buys[j].min);
          if (need > leftA && need <= cap - q) {
            if (end <= k) { end = k + 1; supply = q + leftA; }
            while (end > k && sells[end - 1].p >= pb) supply -= sells[--end].q;
            while (supply - q < need && end < sells.length && sells[end].p < pb) supply += sells[end++].q;
          }
          if (need > cap - q || (need > leftA && need > supply - q)) {
            j++; leftB = j < buys.length ? buys[j].q : 0;
            continue;
          }
        }
        t = Math.min(leftA, leftB, cap - q);
        q += t; cost += t * pa; rev += t * pb; leftA -= t; leftB -= t;
        if (!leftA) { k++; leftA = k < sells.length ? sells[k].q : 0; }
        if (!leftB) { j++; leftB = j < buys.length ? buys[j].q : 0; }
      }
    }
    return { q: q, cost: cost, revenue: rev, profit: rev - cost };
  }
  // {st: hub station book, all: region book}; PLEX gets one cluster book
  function hubBook(h, type, opt) {
    var g = GLOBAL[type];
    return orders(g || h.region, type, opt).then(function (rows) {
      var st = book(rows, g ? null : h.station);
      return { st: st, all: g ? st : book(rows, null), at: (rows && rows.at) || Date.now() };
    });
  }

  // how far to trust a hub's prices: trade days, ISK volume, stock near the best price, price vs 30-day average
  // b = book or Fuzzwork summary, s = summary(history); reasons come back as [text key, value]
  function confidence(b, s) {
    if (!b || (b.sell == null && b.buy == null)) return { level: 'low', score: 0, why: [['cf.noOrders']] };
    if (!s) return { level: 'low', score: 10, why: [['cf.noHistory']] };
    var score = 100, why = [], price = s.avg30 || s.avg, iskDay = s.vol30 * price;
    if (s.days30 < 10) { score -= 40; why.push(['cf.rare', s.days30]); }
    else if (s.days30 < 20) { score -= 20; why.push(['cf.some', s.days30]); }
    // the last trade is a week or more old: what it paid is no longer a price
    if (s.idle >= 7) { score -= 20; why.push(['cf.stale', s.idle]); }
    if (iskDay < 5e6) { score -= 35; why.push(['cf.thin', iskDay]); }
    else if (iskDay < 5e7) { score -= 15; why.push(['cf.small', iskDay]); }
    if (b.sell != null && price) {
      var dev = b.sell / price - 1;
      if (Math.abs(dev) > 0.25) { score -= 30; why.push(['cf.far', dev]); }
      else if (Math.abs(dev) > 0.1) { score -= 10; why.push(['cf.off', dev]); }
    }
    // a buy price far under recent trades can't be counted on
    if (b.buy != null && price) {
      var devB = b.buy / price - 1;
      if (devB < -0.3) { score -= 35; why.push(['cf.buyFar', devB]); }
      else if (devB < -0.15) { score -= 10; why.push(['cf.buyOff', devB]); }
    }
    if (s.vol30 > 0 && b.sellVol != null && b.sellVol < s.vol30 * 0.2) { score -= 15; why.push(['cf.shallow', b.sellVol / s.vol30]); }
    if (b.sellN != null && b.sellN + (b.buyN || 0) < 5) { score -= 10; why.push(['cf.few', b.sellN + (b.buyN || 0)]); }
    if (b.thinSell || b.thinBuy) why.push(['cf.thinTop']);
    score = Math.max(0, score);
    return { level: score >= 70 ? 'high' : score >= 40 ? 'mid' : 'low', score: score, why: why };
  }
  // ---------- fees ----------
  // in-game skill text (ESI type descriptions) and EVE University "Trading". Sales tax 7.5% less 11% per Accounting
  // level. NPC broker fee 3% less 0.3% per Broker Relations level, 0.03% per faction and 0.02% per corp standing point
  // (base standings). Structures charge SCC 0.5% + owner rate, no skills or standings. Relist fees and the 100 ISK minimum are left out.
  var FEE = { tax: 0.075, perAcc: 0.11, broker: 0.03, perBr: 0.003, perFaction: 0.0003, perCorp: 0.0002, scc: 0.005 };
  var FEE_DEFAULT = { on: true, acc: 5, br: 5, hubs: {} };
  function level(x) { x = Math.round(+x || 0); return x < 0 ? 0 : x > 5 ? 5 : x; }
  function standing(x) { x = +x || 0; return x < -10 ? -10 : x > 10 ? 10 : x; }
  function salesTax(acc) { return FEE.tax * (1 - FEE.perAcc * level(acc)); }
  function brokerFee(br, faction, corp) {
    return Math.max(0, FEE.broker - FEE.perBr * level(br) - FEE.perFaction * standing(faction) - FEE.perCorp * standing(corp));
  }
  function structureFee(ownerPct) { return FEE.scc + Math.max(0, +ownerPct || 0) / 100; }
  // cfg = {on, acc, br, hubs: {key: {fs, cs, st, own}}}, all zero when off
  function fees(cfg, key) {
    cfg = cfg || FEE_DEFAULT;
    if (cfg.on === false) return { tax: 0, broker: 0, off: true };
    var h = (cfg.hubs || {})[key] || {};
    return { tax: salesTax(cfg.acc), broker: h.st ? structureFee(h.own) : brokerFee(cfg.br, h.fs, h.cs), structure: !!h.st };
  }
  // station trading margin (buy order in, sell order out) as a share of the sell price
  function margin(sell, buy, f) {
    if (!sell || !buy) return null;
    f = f || { tax: 0, broker: 0 };
    return (sell * (1 - f.broker - f.tax) - buy * (1 + f.broker)) / sell;
  }
  // buy from A's sell orders (no fee), sell at B as a sell order (broker + tax) or into buy orders (tax only)
  // fb = fees at B; without it, before fees
  function hubTrade(a, b, fb) {
    if (!a || a.sell == null || !b) return null;
    fb = fb || { tax: 0, broker: 0 };
    return { buyAt: a.sell, viaSell: b.sell != null ? b.sell * (1 - fb.broker - fb.tax) / a.sell - 1 : null,
      viaBuy: b.buy != null ? b.buy * (1 - fb.tax) / a.sell - 1 : null };
  }

  // ---------- Fuzzwork station summaries (about 30 min old) ----------
  function parseAggregates(body) {
    var out = {};
    Object.keys(body || {}).forEach(function (id) {
      var x = body[id] || {}, s = x.sell || {}, b = x.buy || {};
      out[id] = {
        sell: +s.orderCount > 0 ? +s.min : null, buy: +b.orderCount > 0 ? +b.max : null,
        sellVol: +s.volume || 0, buyVol: +b.volume || 0, sellN: +s.orderCount || 0, buyN: +b.orderCount || 0,
        // the mean price of the best 5% of the units on each side
        sell5: +s.orderCount > 0 && +s.percentile > 0 ? +s.percentile : null, buy5: +b.orderCount > 0 && +b.percentile > 0 ? +b.percentile : null
      };
    });
    return out;
  }
  function stationPrices(station, types, opt) {
    var chunks = [];
    types = Array.from(new Set(types)).sort(function (a, b) { return a - b; });
    for (var k = 0; k < types.length; k += 200) chunks.push(types.slice(k, k + 200));
    return Promise.all(chunks.map(function (ids) {
      var key = 'f' + station + ':' + ids.join(',');
      return cached(key, 5 * 60000, function (limit) {
        return getJson(FUZZ + '?station=' + station + '&types=' + ids.join(','), opt).then(function (r) {
          limit(deadline(r, 300000));
          var o = parseAggregates(r.body);
          Object.defineProperty(o, 'at', { value: Date.now(), configurable: true });   // when it came; not enumerable, so never a type
          return o;
        });
      });
    })).then(function (parts) {
      var out = Object.assign.apply(null, [{}].concat(parts));
      Object.defineProperty(out, 'at', { value: parts.length ? Math.min.apply(null, parts.map(function (x) { return x.at || Date.now(); })) : Date.now() });
      return out;
    });
  }

  // ---------- daily history ----------
  // ESI rows -> [[day number, avg, high, low, volume, orders]], oldest first
  function compactHistory(rows) {
    return (rows || []).map(function (r) {
      return [Math.round(Date.parse(r.date + 'T00:00:00Z') / 864e5), r.average, r.highest, r.lowest, r.volume, r.order_count];
    }).filter(function (r) { return isFinite(r[0]); }).sort(function (a, b) { return a[0] - b[0]; });
  }
  function median(xs) {
    if (!xs.length) return null;
    var v = xs.slice().sort(function (a, b) { return a - b; }), m = v.length >> 1;
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  }
  // Quotes far outside the last week's trades, per side: 'high' / 'low', or null.
  // buy 'high' = above the 7-day average and 10% over the usual low (a small order bidding up);
  // buy 'low' = under half the average (troll bids only); sell mirrors it ('low' under the average and 10% under
  // the usual high, 'high' over twice the average).
  function odd(x, s) {
    var out = { buy: null, sell: null };
    if (!x || !s || s.avg7 == null) return out;
    if (x.buy != null) {
      if (s.lo7 != null && x.buy > s.avg7 && x.buy > s.lo7 * 1.1) out.buy = 'high';
      else if (x.buy < s.avg7 * 0.5) out.buy = 'low';
    }
    if (x.sell != null) {
      if (s.hi7 != null && x.sell < s.avg7 && x.sell < s.hi7 * 0.9) out.sell = 'low';
      else if (x.sell > s.avg7 * 2) out.sell = 'high';
    }
    return out;
  }
  // a margin built on a quote far from real trades means nothing
  function oddMargin(o) { return o.buy === 'low' || o.sell === 'high'; }
  // The newest day ESI history can hold: the day before, once ESI's update at 11:05 UTC is out, else the day before that.
  var HIST_UTC = (11 * 60 + 5) * 60000;
  function histDay(now) { return Math.floor(((now == null ? Date.now() : now) - HIST_UTC) / 864e5) - 1; }
  // Allow a day for a late update, even on a quiet market.
  function historyEnd(h, now) { return Math.max(h[h.length - 1][0], histDay(now) - 1); }
  // list row numbers: latest average, 7/30-day change, mean daily volume (empty days count as 0), 30-day trend.
  // ESI history has no rows for days without trades, so the windows end at the newest day ESI can hold (one day
  // earlier, for a late update), not at the item's last trade: an item that stopped trading months ago counts no
  // trades now. idle = days from its last trade to that newest day. A change needs a trade inside its window and one
  // in the window before it, else it is null (a change against a trade 59 days back is not a 7-day change).
  function summary(h, now) {
    if (!h || !h.length) return null;
    var i = h.length - 1;
    while (i >= 0 && !(h[i][4] > 0)) i--;
    if (i < 0) return null;
    var last = h[i], top = histDay(now), day = historyEnd(h, now);
    function avgAt(d) {
      for (var k = i; k >= 0; k--) { if (h[k][0] <= day - 2 * d) return null; if (h[k][0] <= day - d && h[k][4] > 0) return h[k][1]; }
      return null;
    }
    function chg(d) { var a = last[0] > day - d ? avgAt(d) : null; return a ? last[1] / a - 1 : null; }
    function volOver(n) { var s = 0; for (var k = h.length - 1; k >= 0 && h[k][0] > day - n; k--) s += h[k][4]; return s / n; }
    var isk = 0, units = 0, days = 0, isk7 = 0, units7 = 0, trades = 0, lows = [], highs = [], avgs = [];
    for (var k = h.length - 1; k >= 0 && h[k][0] > day - 30; k--) {
      isk += h[k][1] * h[k][4]; units += h[k][4]; if (h[k][4] > 0) { days++; avgs.push(h[k][1]); trades += h[k][5] || 0; }
      if (h[k][0] > day - 7 && h[k][4] > 0) { isk7 += h[k][1] * h[k][4]; units7 += h[k][4]; lows.push(h[k][3]); highs.push(h[k][2]); }
    }
    return {
      day: day, last: last[0], idle: Math.max(0, top - last[0]), avg: last[1], chg7: chg(7), chg30: chg(30),
      vol7: volOver(7), vol30: volOver(30), avg30: units ? isk / units : null, days30: days,
      mid30: median(avgs), trades30: trades / 30,   // the middle of the daily averages: one odd sale does not move it
      avg7: units7 ? isk7 / units7 : null, lo7: median(lows), hi7: median(highs),
      spark: h.filter(function (r) { return r[0] > day - 30 && r[4] > 0; }).map(function (r) { return [r[0], r[1]]; })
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
  // opt.background for list prefetch; items on screen ask urgently
  function history(region, type, opt) {
    var key = LS + region + ':' + type, qk = 'h' + region + ':' + type, urgent = !(opt && opt.background);
    if (urgent) esiQueue.promote(qk);
    return cached(qk, 30 * 60000, function (limit) {
      var c = lsGet(key);
      if (c && c.exp > Date.now() && Array.isArray(c.h)) { limit(c.exp); return Promise.resolve(c.h); }
      return esiQueue(function () { return getJson(ESI + '/markets/' + region + '/history/?' + DS + '&type_id=' + type, opt); }, urgent, qk)
        .then(function (r) {
          var h = compactHistory(r.body).slice(-400);
          var exp = deadline(r, 3600000);
          limit(exp);
          if (exp > Date.now()) lsPut(key, { exp: exp, h: h });
          return h;
        });
    });
  }

  function historyAt(h, type, opt) { return history(GLOBAL[type] || h.region, type, opt); }
  function regionOf(h, type) { return GLOBAL[type] || h.region; }

  return {
    HUBS: HUBS, hub: hub, globalRegion: globalRegion, historyAt: historyAt, getJson: getJson, limiter: limiter,
    orders: orders, book: book, hubBook: hubBook, confidence: confidence, hubTrade: hubTrade, regionOf: regionOf,
    vwap: vwap, refQty: refQty, deep: deep, quote: quote, odd: odd, oddMargin: oddMargin, haul: haul, cooldown: cooldown, histDay: histDay, historyEnd: historyEnd,
    FEE: FEE, FEE_DEFAULT: FEE_DEFAULT, salesTax: salesTax, brokerFee: brokerFee, structureFee: structureFee, fees: fees, margin: margin,
    parseAggregates: parseAggregates, stationPrices: stationPrices,
    compactHistory: compactHistory, summary: summary, history: history
  };
});
