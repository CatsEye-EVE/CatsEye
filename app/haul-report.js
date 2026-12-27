/* Hauling report (utility tab): one trip on one page. Routes and their difference, kill signs on each, the hours
   that usually see kills, what the load is worth, how a gank on it adds up, and what the trip earns per jump.
   build() is plain arithmetic on what the page hands it, so tests run it without a browser. Anything missing is
   listed with its reason, and the figure that needed it is withheld instead of being filled in.
   Inputs and saved trips stay on this device. window.WCHaulReport in a page, module.exports in Node. */
(function (root) {
  'use strict';
  var MIN_COVER = 30;        // minutes of unbroken kill feed before "nothing seen" may be said, as in app/route-view.js
  var MIN_HOURS = 0.5;       // share of a route's systems whose hourly kills must be known before hours are compared
  var HOURS_MAX = 60;        // systems asked of zKillboard for one report, 4 s apart
  var TRIPS_MAX = 100, FIT_MAX = 20000;
  // cargo m3, EVE-Scout hole size and jump range, the same ships as the market tab's hauling table
  var SHIPS = [{ id: 'br', cargo: 10000, size: 1 }, { id: 'dst', cargo: 60000, size: 1 },
    { id: 'fr', cargo: 1000000, size: 3 }, { id: 'jf', cargo: 340000, size: 3, ly: 10 }];
  var GROUP = { 1202: 'br', 380: 'dst', 513: 'fr', 902: 'jf' };   // hull group of a pasted fit -> ship above
  var KEYS = ['short', 'safe', 'jump'], EARN = ['trade', 'contract', 'none'];

  function shipOf(id) { return SHIPS.filter(function (s) { return s.id === id; })[0] || SHIPS[1]; }
  function finite(v) { return typeof v === 'number' && isFinite(v); }

  // ---------- one route ----------
  // The feed can only clear a route when it is running, up to date and has read far enough back.
  function feedReady(f) { return !!f && !!f.on && !f.err && !f.stale && !f.syncing && !!f.checkedAt && (f.cover || 0) >= MIN_COVER; }
  // systems: [{id, sec, camp, gank, h}] in travel order; a system crossed twice counts once
  function signs(systems) {
    var out = [], seen = {};
    systems.forEach(function (s) {
      if (seen[s.id]) return;
      seen[s.id] = 1;
      var c = s.camp, g = s.gank, kinds = [], hot = false, at = 0;
      if (c && c.status) {
        hot = c.status === 'camp';
        kinds.push(hot ? 'camp' : 'gate');
        c.gates.forEach(function (x) { at = Math.max(at, x.last || 0); });
      }
      if (c && c.sb) { kinds.push('sb'); hot = true; at = Math.max(at, c.sb); }
      if (c && c.bubble) kinds.push('bubble');
      if (g && g.status) {
        hot = hot || g.status === 'gank';
        kinds.push('gank');
        at = Math.max(at, g.list && g.list[0] ? g.list[0].t : 0);
      }
      if (kinds.length) out.push({ id: s.id, kinds: kinds, hot: hot, at: at });
    });
    return out.sort(function (a, b) { return (b.hot - a.hot) || b.at - a.at; });
  }
  function unique(systems) {
    var seen = {};
    return systems.filter(function (s) { if (seen[s.id]) return false; seen[s.id] = 1; return true; });
  }
  function routeOf(r, feed) {
    if (!r) return null;
    var list = unique(r.systems), found = signs(list), out = { jumps: r.jumps, wh: r.wh || 0, jf: r.jf || 0, key: r.key,
      high: 0, low: 0, nul: 0, lowestHigh: null, signs: found, lost: null, busiest: [],
      // regions losing clearly more ships than before; null while there is nothing to compare with
      rising: (r.regions || []).some(function (x) { return x.dir === 'up' || x.dir === 'down' || x.dir === 'same'; }) ? r.regions.filter(function (x) { return x.dir === 'up'; }) : null };
    list.forEach(function (s, n) {
      if (s.sec >= 0.5) {
        out.high++;
        if (out.lowestHigh == null || s.sec < out.lowestHigh) out.lowestHigh = s.sec;
      } else if (s.sec > 0) out.low++; else out.nul++;
      if (s.h) {   // ESI, last full hour: ships and capsules lost
        var k = (s.h[0] || 0) + (s.h[1] || 0);
        out.lost = (out.lost || 0) + k;
        if (k) out.busiest.push({ id: s.id, n: k, k: n });
      }
    });
    out.busiest.sort(function (a, b) { return b.n - a.n || a.k - b.k; });
    out.state = found.some(function (x) { return x.hot; }) ? 'danger' : found.length ? 'watch' : feedReady(feed) ? 'quiet' : 'unknown';
    return out;
  }

  // ---------- hours ----------
  // systems: [{id, hour: {grid: 168 counts by UTC weekday and hour, perDay, at}}] -> usual kills per hour of the day,
  // summed over the systems that are known. Too few known: no comparison.
  function hours(systems) {
    var list = unique(systems), by = [], known = 0, oldest = 0, h;
    for (h = 0; h < 24; h++) by.push(0);
    list.forEach(function (s) {
      var x = s.hour;
      if (!x || !Array.isArray(x.grid) || x.grid.length !== 168 || !finite(x.perDay)) return;
      known++;
      if (x.at) oldest = oldest ? Math.min(oldest, x.at) : x.at;
      var total = x.grid.reduce(function (a, b) { return a + b; }, 0);
      if (!total) return;
      x.grid.forEach(function (v, n) { by[n % 24] += x.perDay * v / total; });
    });
    var out = { total: list.length, known: known, oldest: oldest, by: by, ok: list.length > 0 && known / list.length >= MIN_HOURS };
    if (!out.ok) return out;
    var win = function (sign) {   // the three hours in a row with the most or fewest kills
      var best = null;
      for (var a = 0; a < 24; a++) {
        var v = by[a] + by[(a + 1) % 24] + by[(a + 2) % 24];
        if (!best || sign * v > sign * best.v + 1e-9) best = { from: a, v: v };
      }
      return best;
    };
    out.busy = win(1); out.quiet = win(-1);
    // Every hour alike (or no kills at all) names no better time.
    out.flat = out.busy.v - out.quiet.v < 0.05;
    return out;
  }

  // ---------- load ----------
  // cargo: [{type, n, aby: its own type when it is an abyssal module, without a market price}], vol(type) -> m3 or null
  function load(cargo, cap, vol) {
    var m3 = 0, unknown = [], items = [], bins = [], count = 0;
    cargo.forEach(function (c) {
      var v = vol(c.type);
      if (!finite(v) || v <= 0) { if (unknown.indexOf(c.type) < 0) unknown.push(c.type); return; }
      m3 += v * c.n;
      items.push({ type: c.type, v: v, n: c.n });
    });
    var out = { m3: m3, cap: cap, unknown: unknown, trips: null };
    if (!(cap > 0)) return out;
    items.sort(function (a, b) { return b.v - a.v; });
    if (items.length && items[0].v > cap) { out.oversize = items[0]; return out; }
    if (unknown.length) return out;
    // First fit, largest first. Group equal holds so even bulk ore needs no loop per trip.
    items.forEach(function (c) {
      var n = c.n, next = [];
      function fill(space, holds) {
        var room = Math.floor(space / c.v + 1e-9);
        var full = room ? Math.min(holds, Math.floor(n / room)) : 0;
        if (full) {
          next.push({ space: space - room * c.v, n: full });
          n -= full * room; holds -= full;
        }
        if (holds && room && n) {
          next.push({ space: space - n * c.v, n: 1 });
          n = 0; holds--;
        }
        if (holds) next.push({ space: space, n: holds });
      }
      bins.forEach(function (bin) { fill(bin.space, bin.n); });
      if (n) {
        var trips = Math.ceil(n / Math.floor(cap / c.v + 1e-9));
        count += trips;
        fill(cap, trips);
      }
      bins = next;
    });
    out.trips = Math.max(1, count);
    return out;
  }
  // Buy at one hub, sell at the other. from/to: {type: {sell, buy, sellVol, buyVol}} (app/mkt.js stationPrices).
  // A line missing a price at either end is left out of both sums, so the difference stays a real one.
  function trade(cargo, from, to, fee, mode) {
    var need = {}, out = { cost: 0, revenue: 0, profit: 0, lines: 0, missing: [], thin: [] };
    cargo.forEach(function (c) { if (!c.aby) need[c.type] = (need[c.type] || 0) + c.n; else if (out.missing.indexOf(c.aby) < 0) out.missing.push(c.aby); });
    Object.keys(need).forEach(function (id) {
      var n = need[id], a = from[id], b = to[id], net = mode === 'sell' ? 1 - fee.tax - fee.broker : 1 - fee.tax;
      var buyAt = a && a.sell, sellAt = b && (mode === 'sell' ? b.sell : b.buy);
      if (!(buyAt > 0) || !(sellAt > 0)) { out.missing.push(+id); return; }
      if (a.sellVol < n || (mode !== 'sell' && b.buyVol < n)) out.thin.push(+id);
      out.lines++; out.cost += buyAt * n; out.revenue += sellAt * net * n;
    });
    out.profit = out.revenue - out.cost;
    return out;
  }
  // profit over every trip the load takes; the way back is not counted
  function perJump(profit, jumps, trips) { return finite(profit) && jumps > 0 ? profit / (jumps * (trips || 1)) : null; }

  // input: {now, ship, cap, routes: {short, safe, jump}, feed, cargo, vol, value: {ship, cargo, complete}, rating, earn, trade, reward, collateral}
  function build(input) {
    var r = { at: input.now, routes: {}, missing: [] }, miss = function (key, list) { r.missing.push({ key: key, list: list || [] }); };
    KEYS.forEach(function (k) { r.routes[k] = routeOf(input.routes[k], input.feed); });
    var sh = r.routes.short, sf = r.routes.safe;
    r.same = !!(sh && sf && sh.key === sf.key);
    r.extra = sh && sf ? sf.jumps - sh.jumps : null;
    r.feedOk = feedReady(input.feed);
    if (!r.feedOk) miss('feed');
    r.hours = {};
    KEYS.forEach(function (k) { if (input.routes[k]) r.hours[k] = hours(input.routes[k].systems); });
    r.load = load(input.cargo, input.cap, input.vol);
    // a courier package is carried whole: what does not fit in one go cannot be carried in this hold
    if (input.earn === 'contract' && r.load.trips) { if (r.load.m3 > r.load.cap + 1e-6) { r.load.oversize = { v: r.load.m3 }; r.load.trips = null; } else r.load.trips = 1; }
    if (r.load.oversize) miss('oversize');
    if (r.load.unknown.length) miss('volume', r.load.unknown);
    if (!(input.cap > 0) && input.cargo.length) miss('cap');

    // ISK at stake on one trip: the ship with its fit, and the cargo, or on a contract the collateral paid in its place
    var v = input.value || {}, held = input.earn === 'contract' && input.collateral > 0 ? input.collateral : v.cargo || 0;
    r.cargo = v.cargo || 0; r.ship = v.ship || 0;
    r.stake = !r.load.oversize && v.complete && input.rating ? r.ship + held / (r.load.trips || 1) : null;
    if (v.failed) miss('priceFail'); else if (v.unpriced && v.unpriced.length) miss('price', v.unpriced);
    if (v.unknown && v.unknown.length) miss('names', v.unknown);
    r.rating = null;
    if (!input.rating) miss('noShip');
    else {
      // CONCORD answers in highsec only: the verdict of the lowest highsec system passed, none for lowsec and below
      r.rating = {};
      KEYS.forEach(function (k) {
        var x = r.routes[k];
        r.rating[k] = x && x.lowestHigh != null ? input.rating(x.lowestHigh) : null;
      });
    }

    r.earn = input.earn; r.profit = null; r.trade = null;
    if (input.earn === 'contract') {
      if (input.reward > 0) r.profit = input.reward; else miss('reward');
    } else if (input.earn === 'trade') {
      if (!input.trade) miss(input.tradeWhy || 'hub');
      else {
        r.trade = input.trade;
        if (input.trade.missing.length) miss('market', input.trade.missing);
        if (input.trade.thin.length) miss('thin', input.trade.thin);
        if (input.trade.lines) r.profit = input.trade.profit;
      }
    }
    if (r.load.oversize) r.profit = null;
    r.per = {};
    KEYS.forEach(function (k) { r.per[k] = r.routes[k] ? perJump(r.profit, r.routes[k].jumps, r.load.trips) : null; });
    // the share of trips that may end in a loss before the profit is gone
    var gain = r.profit > 0 ? r.profit / (r.load.trips || 1) : 0;
    r.even = gain > 0 && r.stake > 0 ? gain / (gain + r.stake) : null;
    return r;
  }

  // ---------- saved trips ----------
  function goodTrip(x) {
    return !!x && typeof x === 'object' && x.at > 0 && x.a > 0 && x.b > 0 && x.jumps >= 0 && (x.profit == null || finite(x.profit)) && (x.value == null || finite(x.value));
  }
  function trips(list) { return (Array.isArray(list) ? list : []).filter(goodTrip).sort(function (a, b) { return b.at - a.at; }).slice(0, TRIPS_MAX); }
  function totals(list) {
    return list.reduce(function (s, x) {
      s.jumps += x.jumps;
      if (x.profit != null) { s.profit += x.profit; s.paid += x.jumps; }
      return s;
    }, { n: list.length, jumps: 0, profit: 0, paid: 0 });
  }

  // ---------- page ----------
  var api = null, el = null, last = null, job = 0, cfg = null, ends = { a: 0, b: 0 }, note = '';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function t() { return api.t.apply(null, arguments); }
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
  function nf(v, d) { return new Intl.NumberFormat(LOCALE[api.lang()] || 'en-US', { maximumFractionDigits: d || 0 }).format(v); }
  function isk(v) {
    if (!finite(v)) return '–';
    var a = Math.abs(v), s = a >= 1e12 ? [1e12, 'T', 2] : a >= 1e9 ? [1e9, 'B', 2] : a >= 1e6 ? [1e6, 'M', 1] : a >= 1e3 ? [1e3, 'K', 0] : [1, '', 0];
    return nf(v / s[0], s[2]) + s[1] + ' ISK';
  }
  function hour(h) { return ('0' + h % 24).slice(-2) + ':00'; }
  function span(w) { return hour(w.from) + '–' + hour(w.from + 3); }
  function sys(id) { return api.trip.sys(id); }
  function names(list) {
    var text = list.slice(0, 5).map(function (x) { return typeof x === 'number' ? root.WCGank.typeName(x) : x; }).join(', ');
    return list.length > 5 ? text + ' ' + t('gc.more', list.length - 5) : text;
  }

  function loadCfg() {
    var c = api.load('haulTrip', null);
    c = c && typeof c === 'object' ? c : {};
    var str = function (v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; };
    cfg = { ship: SHIPS.some(function (s) { return s.id === c.ship; }) ? c.ship : 'dst', cap: c.cap > 0 && c.cap < 1e9 ? c.cap : 0,
      fit: str(c.fit, FIT_MAX), value: str(c.value, 40), earn: EARN.indexOf(c.earn) >= 0 ? c.earn : 'trade',
      sell: c.sell === 'sell' ? 'sell' : 'buy', reward: str(c.reward, 40), collateral: str(c.collateral, 40), a: +c.a || 0, b: +c.b || 0 };
    ends = { a: sys(cfg.a) ? cfg.a : 0, b: sys(cfg.b) ? cfg.b : 0 };
  }
  var typed = null;   // the pasted fit, while a load handed over from the market stands in its place
  function keep() { cfg.a = ends.a; cfg.b = ends.b; api.save('haulTrip', typed == null ? cfg : Object.assign({}, cfg, { fit: typed })); }
  function amount(text) {   // '' -> 0, unreadable -> null
    var s = String(text || '').trim();
    if (!s || /^0+(?:[.,]0+)?(?:\s*ISK)?$/i.test(s)) return 0;
    var v = root.WCGank.parseIsk(s);
    return v > 0 && isFinite(v) ? v : null;
  }

  function markup() {
    var box = function (id, label) {
      return '<label class="ht-f" for="' + id + '"><span data-ht="' + label + '"></span></label><div class="end-box"><input id="' + id + '" class="end-in" type="text" autocomplete="off" spellcheck="false"><ul class="suggest" role="listbox" hidden></ul></div>';
    };
    var sel = function (id, label, keys) {
      return '<label class="gk-cargo"><span data-ht="' + label + '"></span><select id="' + id + '">' + keys.map(function (k) { return '<option value="' + k[0] + '" data-ht="' + k[1] + '"></option>'; }).join('') + '</select></label>';
    };
    var num = function (id, label, cls) { return '<label class="gk-cargo' + (cls || '') + '"><span data-ht="' + label + '"></span><input id="' + id + '" type="text" inputmode="decimal" autocomplete="off"></label>'; };
    return '<div class="card util-own"><h2 class="util-h" data-ht="util.haul"></h2><div class="ds-wrap gk-wrap"><div class="ds-inp ht-inp">' +
      box('htFrom', 'tag.start') + box('htTo', 'tag.goal') +
      '<div class="actions"><button type="button" id="htMap" data-ht="trip.fromMap"></button><button type="button" id="htSwap" data-ht="swap"></button></div>' +
      sel('htShip', 'haul.ship', SHIPS.map(function (s) { return [s.id, 'haul.' + s.id]; })) + num('htCap', 'trip.cap') +
      '<label class="ht-f" for="htFit"><span data-ht="trip.fit"></span></label><textarea id="htFit" class="intel-in" rows="5" spellcheck="false" autocomplete="off" maxlength="' + FIT_MAX + '"></textarea>' +
      num('htValue', 'gr.cargo') +
      sel('htEarn', 'trip.earn', EARN.map(function (k) { return [k, 'trip.earn.' + k]; })) +
      '<div data-for="trade">' + sel('htSell', 'trip.sell', [['buy', 'mkt.viaBuy'], ['sell', 'mkt.viaSell']]) + '</div>' +
      '<div data-for="contract">' + num('htReward', 'trip.reward') + num('htColl', 'trip.coll') + '</div>' +
      '<div class="actions intel-btns"><button type="button" class="mbtn btn-do" id="htRun" data-ht="trip.run"></button></div>' +
      '<p class="note" data-ht="trip.local"></p></div>' +
      '<div><div id="htOut" class="ds-out" aria-live="polite"></div><div id="htLog"></div></div></div></div>';
  }
  function texts() {
    el.querySelectorAll('[data-ht]').forEach(function (n) { n.textContent = t(n.dataset.ht); });
    ['htFrom', 'htTo'].forEach(function (id) { $(id).placeholder = t('endPh'); });
    $('htFit').placeholder = t('gr.ph');
    fill();
  }
  function fill() {
    $('htFrom').value = ends.a ? sys(ends.a).name : ''; $('htTo').value = ends.b ? sys(ends.b).name : '';
    $('htShip').value = cfg.ship; $('htCap').value = cfg.cap ? String(cfg.cap) : ''; $('htCap').placeholder = nf(shipOf(cfg.ship).cargo);
    $('htEarn').value = cfg.earn; $('htSell').value = cfg.sell;
    el.querySelectorAll('[data-for]').forEach(function (n) { n.hidden = n.dataset.for !== cfg.earn; });
  }
  function bind() {
    [['htFrom', 'a'], ['htTo', 'b']].forEach(function (x) {
      api.trip.picker($(x[0]), function () { return ends[x[1]] ? sys(ends[x[1]]).name : ''; }, function (id) { ends[x[1]] = id; keep(); });
    });
    $('htFit').value = cfg.fit; $('htValue').value = cfg.value; $('htReward').value = cfg.reward; $('htColl').value = cfg.collateral;
    [['htShip', 'ship'], ['htEarn', 'earn'], ['htSell', 'sell']].forEach(function (x) {
      $(x[0]).addEventListener('change', function () {
        cfg[x[1]] = this.value;
        if (x[1] === 'ship') cfg.cap = 0;   // another ship, another hold
        keep(); fill();
      });
    });
    [['htFit', 'fit'], ['htValue', 'value'], ['htReward', 'reward'], ['htColl', 'collateral']].forEach(function (x) {
      $(x[0]).addEventListener('input', function () { cfg[x[1]] = this.value; if (x[1] === 'fit') typed = null; keep(); });
    });
    $('htCap').addEventListener('input', function () { var v = +this.value.replace(/[^\d]/g, ''); cfg.cap = v > 0 && v < 1e9 ? v : 0; keep(); });
    $('htMap').addEventListener('click', function () { var m = api.trip.ends(); if (m.a && m.b) { ends = m; keep(); fill(); run(); } else say('trip.noMap'); });
    $('htSwap').addEventListener('click', function () { ends = { a: ends.b, b: ends.a }; keep(); fill(); });
    $('htRun').addEventListener('click', run);
    $('htOut').addEventListener('click', function (e) {
      var b = e.target.closest('[data-hta]'), go = e.target.closest('[data-sys]');
      if (go) { api.trip.go(+go.dataset.sys); return; }
      if (!b || !last) return;
      if (b.dataset.hta === 'copy') api.trip.copy(b, text(last));
      if (b.dataset.hta === 'save') { saveTrip(last); b.disabled = true; b.textContent = t('trip.saved'); }
      if (b.dataset.hta === 'map') api.trip.show(last.a, last.b);
      if (b.dataset.hta === 'hours') readHours();
    });
    $('htLog').addEventListener('click', function (e) {
      var d = e.target.closest('[data-htdel]'), o = e.target.closest('[data-htopen]'), list = trips(api.load('haulTrips', []));
      if (d) { api.save('haulTrips', d.dataset.htdel === 'all' ? [] : list.filter(function (x) { return String(x.at) !== d.dataset.htdel; })); drawLog(); }
      if (o) { ends = { a: +o.dataset.htopen.split('-')[0], b: +o.dataset.htopen.split('-')[1] }; keep(); fill(); $('htFrom').focus(); }
    });
  }
  function say(key) { last = null; $('htOut').innerHTML = '<p class="note" role="alert">' + esc(t(key)) + '</p>'; }

  // every read a report needs; each may fail alone and is then listed as missing
  function run() {
    if (!ends.a || !ends.b) { say('trip.noEnds'); return; }
    var id = ++job, a = ends.a, b = ends.b, extra = amount(cfg.value), reward = amount(cfg.reward), coll = amount(cfg.collateral);
    if (extra == null || cfg.earn === 'contract' && (reward == null || coll == null)) { say('gr.badCargo'); return; }
    if (a === b) { say('trip.sameEnds'); return; }
    $('htOut').innerHTML = '<p class="note" role="status">' + esc(t('gr.loading')) + '</p>';
    root.WCGank.evaluate(cfg.fit, extra).then(function (g) {
      if (id !== job) return null;
      var kind = g.ship && GROUP[g.group];
      if (kind && kind !== cfg.ship) { cfg.ship = kind; cfg.cap = 0; keep(); fill(); }
      var Mkt = root.WCMkt, hubs = [a, b].map(function (s) { return Mkt && Mkt.HUBS.filter(function (h) { return h.system === s; })[0]; });
      var types = Array.from(new Set(g.parsed.cargo.map(function (c) { return c.type; })));
      var want = cfg.earn === 'trade' && hubs[0] && hubs[1] && types.length;
      var market = want ? Promise.all(hubs.map(function (h) { return Mkt.stationPrices(h.station, types); })).then(function (p) {
        return { sums: trade(g.parsed.cargo, p[0], p[1], Mkt.fees(api.load('mktFees', null), hubs[1].key), cfg.sell), at: Math.min(p[0].at, p[1].at) };
      }, function () { return { why: 'marketFail' }; }) : Promise.resolve({ why: hubs[0] && hubs[1] ? 'noCargo' : 'hub' });
      return market.then(function (m) {
        if (id !== job) return;
        // a pasted hull outside the four classes has its own name and a hold only the pilot can tell
        var hull = g.ship && !kind ? g.ship : 0;
        last = { a: a, b: b, gank: g, market: m, extra: extra, reward: reward, coll: coll, cap: cfg.cap || (hull ? 0 : shipOf(cfg.ship).cargo), ship: cfg.ship, hull: hull, earn: cfg.earn, sell: cfg.sell };
        note = '';
        paint();
      });
    }).catch(function () { if (id === job) say('gr.fail'); });
  }
  function report(x) {
    var s = shipOf(x.ship), g = x.gank;
    x.routes = api.trip.routes(x.a, x.b, s.size, s.ly || 0);
    x.feed = api.trip.feed();
    return build({ now: Date.now(), routes: x.routes, feed: x.feed, cargo: g.parsed.cargo, cap: x.cap, vol: root.WCGank.volume,
      value: { ship: g.shipValue, cargo: g.cargoValue, complete: g.complete, failed: g.failed, unpriced: g.unpriced, unknown: g.parsed.unknown },
      rating: g.rate, earn: x.earn, trade: x.market.sums, tradeWhy: x.market.why, reward: x.reward, collateral: x.coll });
  }
  function readHours() {
    var ids = [], seen = {}, r = last && last.routes;
    if (!r) return;
    // lowsec and null first: that is where the hour matters most
    KEYS.forEach(function (k) { if (r[k]) r[k].systems.forEach(function (s) { if (!seen[s.id]) { seen[s.id] = 1; ids.push(s); } }); });
    ids.sort(function (a, b) { return (a.sec >= 0.5) - (b.sec >= 0.5); });
    var who = last;
    api.trip.hours(ids.slice(0, HOURS_MAX).map(function (s) { return s.id; }), function (state) {
      if (last !== who || !$('htOut')) return;
      note = state.left ? t('trip.hoursLeft', state.left) : state.failed ? t('trip.hoursFail', state.failed) : '';
      paint();
    });
  }

  function missText(x, r) {
    var m = r.feedText;
    if (x.key === 'feed') return m;
    if (x.key === 'oversize') {
      var item = r.load.oversize;
      return t('trip.hold') + ' · ' + (item.type ? names([item.type]) : t('trip.package')) + ' · ' + t('trip.space') + ' ' + nf(item.v) + ' m³ > ' + nf(r.load.cap) + ' m³';
    }
    return t('trip.miss.' + x.key, x.list.length, names(x.list));
  }
  function signText(s) {
    return s.kinds.map(function (k) { return t({ camp: 'gc.camp', gate: 'trip.gateKill', sb: 'gc.sb', bubble: 'gc.bubble', gank: 'gk.tag' }[k]); }).join(', ') + (s.at ? ' · ' + api.ago(s.at) : '');
  }
  function routeName(k) { return t(k === 'jump' ? 'trip.jumpDrive' : 'route.' + k); }
  function model() {
    var r = report(last), f = last.feed;
    r.feedText = f.text || t('gc.reading', f.cover || 0);
    r.keys = KEYS.filter(function (k) { return r.routes[k] && !(k === 'safe' && r.same); });
    return r;
  }
  function shipName(x) { return x.hull ? root.WCGank.typeName(x.hull) : t('haul.' + x.ship); }
  function secText(x) { return t('trip.sec', x.high, x.low, x.nul); }
  function verdict(v) { return v ? '<span class="gk-v gk-' + root.WCGank.tone(v) + ' gk-' + v + '">' + esc(t('gr.v.' + v)) + '</span>' : esc(t('trip.hold')); }
  function verdictFor(r, k) {   // no highsec on the way: there is no CONCORD to rate against
    if (!r.rating) return esc(t('trip.hold'));
    return r.routes[k].lowestHigh == null ? '–' : verdict(r.rating[k]);
  }
  function paint() {
    var r = model(), box = $('htOut'), sysLink = function (id) { return '<button type="button" class="link" data-sys="' + (+id) + '">' + esc(sys(id).name) + '</button>'; };
    var head = '<div class="gk-head"><div><b class="gk-name">' + esc(sys(last.a).name + ' → ' + sys(last.b).name) + '</b><span class="gk-val">' + esc(shipName(last) + ' · ' + t('trip.made', api.when(r.at))) + '</span></div></div>';
    if (!r.keys.length) { box.innerHTML = head + '<p class="note" role="alert">' + esc(t('noRoute')) + '</p>'; return; }
    var h = head, row = function (label, cell) { return '<tr><th scope="row">' + esc(label) + '</th>' + r.keys.map(function (k) { return '<td>' + cell(k, r.routes[k]) + '</td>'; }).join('') + '</tr>'; };
    h += '<div class="ht-scroll"><table class="ds-t gk-t ht-t"><thead><tr><th></th>' + r.keys.map(function (k) { return '<th scope="col">' + esc(routeName(k)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      row(t('haul.jumps'), function (k, x) {
        return '<b>' + nf(x.jumps) + '</b>' + (k === 'safe' && r.extra ? ' <span class="note">' + esc(t('trip.extra', r.extra)) + '</span>' : '') +
          (x.jf ? ' <span class="note">' + esc(t('trip.jf', x.jf)) + '</span>' : '') + (x.wh ? ' <span class="note">' + esc(t('whN', x.wh)) + '</span>' : '');
      }) +
      row(t('gr.sec'), function (k, x) { return esc(secText(x)); }) +
      row(t('trip.signs'), function (k, x) {
        return '<span class="ht-s ht-' + x.state + '">' + esc(t('trip.state.' + x.state)) + '</span>' + x.signs.slice(0, 6).map(function (s) {
          return '<div>' + sysLink(s.id) + ' <span class="note">' + esc(signText(s)) + '</span></div>';
        }).join('') + (x.signs.length > 6 ? '<div class="note">' + esc(t('gc.more', x.signs.length - 6)) + '</div>' : '');
      }) +
      row(t('trip.lost'), function (k, x) {
        return x.lost == null ? esc(t('trip.hold')) : '<b>' + nf(x.lost) + '</b>' + (x.busiest.length ? ' <span class="note">' + x.busiest.slice(0, 3).map(function (s) { return esc(sys(s.id).name + ' ' + nf(s.n)); }).join(', ') + '</span>' : '');
      }) +
      row(t('rk.row'), function (k, x) { return risingText(x) === '' ? esc(t('trip.hold')) : (x.rising.length ? '<span class="rk-up">' : '<span>') + esc(risingText(x)) + '</span>'; }) +
      row(t('trip.gank'), function (k, x) { return verdictFor(r, k) + (r.rating && x.lowestHigh != null ? ' <span class="note">' + esc(t('trip.at', x.lowestHigh.toFixed(1))) + '</span>' : ''); }) +
      (r.earn === 'none' ? '' : row(t('haul.perJump'), function (k) { return r.per[k] == null ? esc(t('trip.hold')) : '<b class="' + (r.per[k] > 0 ? 'gain' : 'loss') + '">' + esc(isk(r.per[k])) + '</b>'; })) +
      '</tbody></table></div>';
    h += '<p class="note">' + esc(t('trip.lostNote', api.trip.hourAt())) + '</p>';
    h += hoursHtml(r);
    h += '<h3 class="gk-h">' + esc(t('trip.load')) + '</h3><dl class="ht-dl">' + facts(r).map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>';
    if (instaText()) h += '<p class="gk-say gk-mid gk-insta">' + esc(instaText()) + '</p>';
    if (r.missing.length) h += '<h3 class="gk-h">' + esc(t('trip.missing')) + '</h3><ul class="ht-miss">' + r.missing.map(function (x) { return '<li>' + esc(missText(x, r)) + '</li>'; }).join('') + '</ul>';
    h += '<p class="note">' + esc(checkedText(r)) + '</p><p class="note">' + esc(t('trip.note')) + '</p>';
    h += '<div class="actions"><button type="button" data-hta="copy">' + esc(t('trip.copy')) + '</button><button type="button" data-hta="save"' + (r.load.oversize ? ' disabled' : '') + '>' + esc(t('trip.save')) + '</button><button type="button" data-hta="map">' + esc(t('trip.toMap')) + '</button></div>';
    box.innerHTML = h;
  }
  // [label, value] rows shared by the page and the copied text
  function facts(r) {
    var g = last.gank, out = [];
    out.push([t('trip.space'), nf(r.load.m3, r.load.m3 < 100 ? 2 : 0) + (r.load.cap > 0 ? ' / ' + nf(r.load.cap) : '') + ' m³' + (r.load.trips > 1 ? ' · ' + t('trip.trips', r.load.trips) : '')]);
    if (g.ship) out.push([t('trip.shipValue'), root.WCGank.typeName(g.ship) + ' · ' + isk(r.ship) + (g.align ? ' · ' + t('gr.align', nf(g.align.secs, 2), g.align.ticks) : '')]);
    out.push([t('trip.cargoValue'), isk(r.cargo)]);
    out.push([t('trip.stake'), r.stake == null ? t('trip.hold') : isk(r.stake)]);
    if (r.trade && r.trade.lines) {
      out.push([t('trip.buyCost'), isk(r.trade.cost)]);
      out.push([t('trip.revenue'), isk(r.trade.revenue)]);
    }
    if (r.earn !== 'none') out.push([t('trip.profit'), r.profit == null ? t('trip.hold') : isk(r.profit)]);
    if (r.even != null) out.push([t('trip.even'), nf(r.even * 100, 2) + '%']);
    return out;
  }
  // the gank check's own caveat: a ship that insta-warps is rated on tank and drop alone
  function instaText() { var a = last.gank.align; return a && a.insta ? t('gr.insta', nf(a.secs, 2)) : ''; }
  function checkedText(r) {
    var x = [t('trip.chkFeed', last.feed.checkedAt ? api.when(last.feed.checkedAt) : '–')], at = [last.gank.priceAt, last.market.at].filter(Boolean);
    x.push(t('trip.chkPrice', at.length ? api.when(Math.min.apply(null, at)) : '–'));
    return x.join(' · ');
  }
  function hoursText(x) {
    if (!x.ok) return t('trip.hoursFew', x.known, x.total);
    var s = x.flat ? t('trip.hoursFlat') : t('trip.hoursSay', span(x.quiet), nf(x.quiet.v, 1), span(x.busy), nf(x.busy.v, 1));
    return s + ' · ' + t('trip.hoursKnown', x.known, x.total, api.when(x.oldest));
  }
  function hoursHtml(r) {
    var now = new Date(r.at).getUTCHours();
    var h = '<h3 class="gk-h">' + esc(t('trip.hours')) + '</h3>' + r.keys.map(function (k) {
      var x = r.hours[k], top = Math.max.apply(null, x.by);
      return '<div class="ht-h"><span class="ht-hn">' + esc(routeName(k)) + '</span>' + (x.ok ? '<div class="ht-bars" role="img" aria-label="' + esc(routeName(k) + ': ' + hoursText(x)) + '">' + x.by.map(function (v, n) {
        return '<i class="' + (n === now ? 'now' : '') + '" style="--v:' + (top > 0 ? Math.max(3, Math.round(v / top * 100)) : 3) + '%" title="' + esc('EVE ' + hour(n) + ' · ' + nf(v, 2)) + '"></i>';
      }).join('') + '</div>' : '') + '<span class="note">' + esc(hoursText(x)) + '</span></div>';
    }).join('');
    var short = r.keys.some(function (k) { return r.hours[k].known < Math.min(r.hours[k].total, HOURS_MAX); });
    return h + '<p class="note">' + esc(t('trip.hoursNote')) + '</p>' + (note ? '<p class="note" role="status">' + esc(note) + '</p>' : '') +
      (short ? '<div class="actions"><button type="button" data-hta="hours">' + esc(t('trip.hoursRead')) + '</button></div>' : '');
  }
  function risingText(x) {
    return !x.rising ? '' : !x.rising.length ? t('rk.noneOn') : t('rk.up') + ': ' + x.rising.map(function (r) { return r.name + ' ' + nf(r.n) + ' (' + t('rk.base', nf(Math.round(r.base * 10) / 10)) + ')'; }).join(', ');
  }
  // the whole report as plain text, with the same holds and reasons as the page
  function text() {
    var r = model(), out = ["Cat's Eye · " + t('util.haul'), sys(last.a).name + ' → ' + sys(last.b).name + ' · ' + shipName(last) + ' · ' + api.when(r.at) + ' (' + t('tz') + ')'];
    r.keys.forEach(function (k) {
      var x = r.routes[k], v = r.rating && r.rating[k];
      out.push('', routeName(k) + ': ' + t('jumps', x.jumps) + (k === 'safe' && r.extra ? ' (' + t('trip.extra', r.extra) + ')' : '') + ' · ' + secText(x));
      out.push(t('trip.signs') + ': ' + t('trip.state.' + x.state) + (x.signs.length ? ' · ' + x.signs.map(function (s) { return sys(s.id).name + ' (' + signText(s) + ')'; }).join(', ') : ''));
      out.push(t('rk.row') + ': ' + (risingText(x) || t('trip.hold')));
      out.push(t('trip.gank') + ': ' + (r.rating && x.lowestHigh == null ? '–' : v ? t('gr.v.' + v) + ' (' + t('trip.at', x.lowestHigh.toFixed(1)) + ')' : t('trip.hold')));
      out.push(t('trip.hours') + ': ' + hoursText(r.hours[k]));
      if (r.earn !== 'none') out.push(t('haul.perJump') + ': ' + (r.per[k] == null ? t('trip.hold') : isk(r.per[k])));
    });
    out.push('');
    facts(r).forEach(function (x) { out.push(x[0] + ': ' + x[1]); });
    if (instaText()) out.push(instaText());
    if (r.missing.length) { out.push('', t('trip.missing')); r.missing.forEach(function (x) { out.push('- ' + missText(x, r)); }); }
    out.push('', checkedText(r), t('trip.note'));
    return out.join('\n');
  }

  function saveTrip(x) {
    var r = report(x), k = r.routes.safe && !r.routes.short ? 'safe' : 'short', list = trips(api.load('haulTrips', []));
    var route = r.routes[k] || r.routes.jump;
    if (!route || r.load.oversize) return;
    list.unshift({ at: Date.now(), a: x.a, b: x.b, ship: x.ship, jumps: route.jumps * (r.load.trips || 1), value: r.stake, profit: r.profit });
    api.save('haulTrips', trips(list));
    drawLog();
  }
  function drawLog() {
    var list = trips(api.load('haulTrips', [])).filter(function (x) { return sys(x.a) && sys(x.b); }), s = totals(list);
    $('htLog').innerHTML = !list.length ? '' : '<details class="ht-log"' + (list.length < 6 ? ' open' : '') + '><summary>' + esc(t('trip.log', s.n)) + '</summary><p class="note">' +
      esc(t('trip.logSum', nf(s.jumps), isk(s.profit), s.paid ? isk(s.profit / s.paid) : '–')) + '</p><ul class="saved-list">' + list.map(function (x) {
        return '<li><button type="button" class="link" data-htopen="' + (+x.a) + '-' + (+x.b) + '">' + esc(sys(x.a).name + ' → ' + sys(x.b).name) + '</button> <span class="note">' +
          esc(api.when(x.at) + ' · ' + t('jumps', x.jumps) + (x.profit == null ? '' : ' · ' + isk(x.profit))) + '</span><button type="button" class="bm-x" data-htdel="' + (+x.at) + '" aria-label="' + esc(t('trip.del')) + '">×</button></li>';
      }).join('') + '</ul><div class="actions"><button type="button" data-htdel="all">' + esc(t('trip.delAll')) + '</button></div></details>';
  }

  function init(opt, section) {
    api = opt; el = section;
    loadCfg();
    el.innerHTML = markup();
    texts(); bind(); drawLog();
  }
  // a load from an item's market page: {a, b: systems, text: name and units, ship, sell}. The pasted fit stays saved
  function put(x) {
    if (!sys(x.a) || !sys(x.b)) return;
    if (typed == null) typed = cfg.fit;
    ends = { a: x.a, b: x.b }; cfg.fit = x.text; cfg.earn = 'trade'; cfg.sell = x.sell === 'sell' ? 'sell' : 'buy'; cfg.value = '';
    if (SHIPS.some(function (s) { return s.id === x.ship; }) && cfg.ship !== x.ship) { cfg.ship = x.ship; cfg.cap = 0; }
    $('htFit').value = cfg.fit; $('htValue').value = '';
    keep(); fill(); run();
  }
  function setLang() { if (!el) return; texts(); drawLog(); if (last) paint(); }
  function show() {
    if (!el) return;
    if (!ends.a && !ends.b) { var m = api.trip.ends(); if (m.a && m.b) { ends = m; keep(); fill(); } }
    if (last) paint();   // kills and the feed moved on while another page was open
  }

  var pub = { build: build, hours: hours, trade: trade, load: load, signs: signs, feedReady: feedReady, perJump: perJump, trips: trips, totals: totals,
    SHIPS: SHIPS, init: init, show: show, put: put, setLang: setLang };
  if (typeof module !== 'undefined' && module.exports) module.exports = pub;
  root.WCHaulReport = pub;
}(typeof window !== 'undefined' ? window : globalThis));
