/* My assets and wallet over every logged-in character, read from ESI with the scopes in SCOPES (asked once from the
   Market tab, then on every later login). window.WCAssets; used by the map's asset layer and the Market tab.
   Assets: every page of /characters/{id}/assets/; an item inside a container or ship counts at the place of the
   outermost one. Places: NPC stations (api.stations), structures (/universe/structures/{id}/, needs docking access
   and the structures scope; kept in wcmap:structs for 7 days, a refusal for a day), solar systems (items in space),
   Asset Safety (location 2004, or an outermost item flagged AssetSafety; ESI gives no origin or deadline).
   A structure's owner corporation comes with its name; its ticker, and its alliance's, from the public
   /corporations/{id}/ and /alliances/{id}/ (wcmap:owners, 3 days). Wormhole systems are not in the map data, so
   their region comes from CCP's static data (mapSolarSystems, mapRegions) once (wcmap:whreg, kept).
   What was read is kept per character (reads, and on the device through WCSSO.keep until that character signs out). load()
   hands it to its caller first (step), reads only the characters whose copy at ESI has run out, and hands over the list
   again as they come in; the names of new structures come last.
   Value: CCP's average price from /markets/prices/ (else the adjusted price); blueprint copies count 0.
   Wallet: balance and the market transactions ESI keeps (/wallet/transactions/, about 30 days), and the sales tax and
   broker fees the journal shows for the same days (/wallet/journal/, same scope; the wallet comes without them when it fails).
   app/ledger.js keeps both on the device past ESI's 30 days.
   Contracts: /characters/{id}/contracts/ (CON_SCOPE, asked on its own from the contracts page): the ones a character
   issued, was assigned or accepted in the last 30 days, one row per contract over every character; what one holds is
   read when it is opened (/contracts/{id}/items/).
   Requests go to esi.evetech.net, and to sde.evetech.net for the wormhole regions (no login data there). */
(function (root) {
  'use strict';
  var SCOPES = ['esi-assets.read_assets.v1', 'esi-wallet.read_character_wallet.v1', 'esi-universe.read_structures.v1'];
  var ORD_SCOPE = 'esi-markets.read_character_orders.v1';   // granted in My orders
  var CON_SCOPE = 'esi-contracts.read_character_contracts.v1';
  var ESI = 'https://esi.evetech.net', DS = 'compatibility_date=2026-11-19';   // same date as app/sso.js
  var TTL = 5 * 60e3, PRICE_TTL = 3600e3, ST_KEY = 'wcmap:structs', ST_OK = 7 * 864e5, ST_BAD = 864e5, ST_MAX = 60, ST_KEEP = 400;
  var PAGES_MAX = 200, PAR = 3, CHARS = 4, STEP_MS = 800, SAFE_LOC = 2004, SAFE_FLAG = 'AssetSafety', PAGE_MS = 120000, RETRY = [2000, 5000, 10000, 20000, 30000], WAIT_MAX = 65000;
  var RETRY_LATE = [10000, 30000, 60000], LATE_GAP = 5000;
  var api = null, subs = [], last = null, run = null, runKey = '', wal = null, walRun = null, walKey = '';
  var prices = null, pricesAt = 0, priceReq = null, nameOf = {}, nameReq = null, con = null, conRun = null, conKey = '', conItems = {};
  var reads = {}, steps = [];   // character id -> what was read last (readOne); who wants the list while it fills
  var prog = {};   // job ('assets', 'contracts') -> {total, done, retry, late, since, why, hold}: pages read so far, ESI's last
                   // refusal and until when ESI asked us to wait, for the loading line

  function sso() { return api && api.sso ? api.sso() : null; }
  function emit() { subs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } }); }
  function byValue(a, b) { return b.value - a.value; }

  // runs promise-returning jobs n at a time; a failed job leaves {err} in its slot
  function pool(jobs, n) {
    var i = 0, out = new Array(jobs.length);
    function next() {
      if (i >= jobs.length) return Promise.resolve();
      var k = i++;
      return Promise.resolve().then(jobs[k]).then(function (v) { out[k] = v; }, function (e) { out[k] = { err: e }; }).then(next);
    }
    var w = [];
    for (var j = 0; j < Math.min(n, jobs.length); j++) w.push(next());
    return Promise.all(w).then(function () { return out; });
  }
  function progNew(job) { prog[job] = { total: 0, done: 0, retry: 0, late: 0, since: Date.now(), why: '', hold: 0 }; }
  function pause(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  // ESI's rate limit (429, or 420 from the older error limit): the route's bucket for this character is empty, and asking
  // again before ESI's Retry-After only gets more refusals. Every read of that list waits until then (hold), the wait
  // does not use up a try, and the loading line counts it down. When the wait is not readable: 1, 2, 4... minutes
  var HOLD_MIN = 60e3, HOLD_MAX = 16 * 60e3, HELD_MAX = 20 * 60e3, LEFT_LOW = 30, RETRY_401 = 2;
  var hold = {};   // 'character id + path' -> time before which no read of that list goes out
  function holdKey(id, path) { return id + ' ' + String(path).split('?')[0]; }
  function gate(key) { var w = (hold[key] || 0) - Date.now(); return w > 0 ? pause(w).then(function () { return gate(key); }) : Promise.resolve(); }
  // one ESI read, tried again after a server error, a timeout or a lost connection. ESI builds a large asset list
  // slowly, so a page may take up to PAGE_MS and is tried five more times over about a minute. ESI also refuses a
  // good token now and then on some pages of a large list (401 even with a token just renewed); each refusal costs
  // 5 of the bucket's tokens, so a 401 is tried twice more only (once on the late try), and not at all once the
  // bucket runs low. late: the second try of a page that failed all that, with longer waits
  function again(A, path, id, job, late) {
    var k = 0, k401 = 0, k403 = 0, n429 = 0, held = 0, R = late ? RETRY_LATE : RETRY, key = holdKey(id, path);
    function note(f) { if (job && prog[job]) f(prog[job]); }
    function go() {
      return gate(key).then(function () { return A.esi(path, { char: id, timeout: PAGE_MS }); }).catch(function (e) {
        var st = e && e.status;
        if (e && e.message === 'login') throw e;
        note(function (P) { P.why = why(e); });
        if (st === 429 || st === 420) {
          var w = Math.min(HOLD_MAX, (+e.wait || 0) > 0 ? +e.wait + 1000 : HOLD_MIN * Math.pow(2, n429));
          n429++;
          if (held + w > HELD_MAX) throw e;
          held += w;
          var until = Date.now() + w;
          if (!(hold[key] > until)) hold[key] = until;
          note(function (P) { P.retry++; if (!(P.hold > hold[key])) P.hold = hold[key]; });
          return go();
        }
        // a 403 for a token that carries the scope: one more try with a brand-new token (one issued before the scopes
        // were given, in another tab or before a refresh, can be refused this way), then ESI's answer stands
        if (st === 403 && !k403 && A.renew) {
          k403++;
          note(function (P) { P.retry++; });
          return A.renew(id).catch(function () { /* the read below reports it */ }).then(go);
        }
        var soft = !st || st >= 500 || st === 401;
        if (!soft || k >= R.length) throw e;
        if (st === 401 && (k401 >= (late ? 1 : RETRY_401) || (e.left != null && e.left < LEFT_LOW))) throw e;
        if (st === 401) k401++;
        note(function (P) { P.retry++; });
        return pause(Math.min(WAIT_MAX, Math.max(R[k++], +(e && e.wait) || 0))).then(go);
      });
    }
    return go();
  }
  // every page of a list (the first page must come). The pages are read PAR at a time; those that still fail are
  // read again one by one after a pause, since a long list often fails only while ESI is busy with the rest of it.
  // All pages must come from one copy of the list, and each copy has its own Expires: when the list changed during
  // the read (another Expires, or a page past the new end) the read starts over, once. A page that never comes is
  // left out and counted in .missed, with ESI's last answer in .why; so are pages past PAGES_MAX
  function pages(A, path, id, job, redo) {
    var P = job && prog[job];
    return again(A, path, id, job).then(function (r) {
      var all = +r.pages || 1, n = Math.min(all, PAGES_MAX), got = [r.body], bad = [], moved = false, torn = false, last = null, mine = 1, refused = false;
      if (P) { P.total += n; P.done++; }
      function read(p, late) {
        return function () {
          return again(A, path + '?page=' + p, id, job, late).then(function (x) {
            if ((+x.pages || 1) !== all) moved = torn = true;   // rows moved between the pages: some may be missing
            if (x.expires && r.expires && Math.abs(x.expires - r.expires) > 60e3) moved = true;
            got[p - 1] = x.body; mine++;
            if (P) P.done++;
          }, function (e) {
            if (e && e.message === 'login') throw e;
            if (e && e.status === 404) moved = true;   // the list got shorter
            if (e && e.status === 401) refused = true;
            last = e; bad.push(p);
          }).then(function () { if (late && P) P.late--; });
        };
      }
      function login(out) { out.forEach(function (o) { if (o && o.err) throw o.err; }); }
      var first = [];
      for (var p = 2; p <= n; p++) first.push(read(p, false));
      return pool(first, PAR).then(function (out) {
        login(out);
        if (!bad.length || (moved && !redo)) return;
        var late = bad.splice(0).sort(function (a, b) { return a - b; });
        if (P) P.late += late.length;
        // pages ESI refused (401) are read again with a brand-new token, whatever the one in hand says of itself
        var fresh = refused && A.renew ? A.renew(id).catch(function () { /* the reads below report it */ }) : null;
        return Promise.all([pause(LATE_GAP), fresh]).then(function () { return pool(late.map(function (p) { return read(p, true); }), 1); }).then(login);
      }).then(function () {
        if (moved && !redo) {
          if (P) { P.total -= n; P.done -= mine; }
          return pages(A, path, id, job, true);
        }
        var rows = [];
        got.forEach(function (b) { if (Array.isArray(b)) rows = rows.concat(b); });
        rows.expires = r.expires;   // ESI gives the same list until then
        rows.missed = bad.length + all - n || (torn ? 1 : 0);
        rows.pages = all;
        rows.why = bad.length ? why(last) : all > n ? 'max' : '';
        rows.detail = bad.length && last && last.detail || '';
        return rows;
      });
    });
  }
  // what went wrong, short: "ESI 503", "timeout"
  function why(e) { return e && e.status ? 'ESI ' + e.status : String((e && e.message) || e || '').slice(0, 40); }
  // A read that failed for a character whose token carries the scope. A 403 here is not a missing scope (charState
  // checks that before any read, and a token older than the scopes on file is renewed first): calling it "needs access"
  // sent people to log in again and again for nothing, so it is an error with ESI's own words
  function failState(e) { return e && e.message === 'login' ? 'bad' : 'err'; }
  function failWhy(e) { return e && e.status === 403 && e.detail ? why(e) + ': ' + String(e.detail).slice(0, 60) : why(e); }

  // prices: a day's averages, so the kept ones stand in until today's are here
  // ESI normally has over 16,000 priced types. Older clients could keep an empty table.
  function usablePrices(m) {
    if (!m || Array.isArray(m)) return false;
    var ids = Object.keys(m);
    return ids.length >= 1000 && ids.every(function (id) { return +id > 0 && Number.isInteger(+id) && Number.isFinite(m[id]) && m[id] > 0; });
  }
  function keptPrices() {
    var K = keep();
    if (prices || !K) return Promise.resolve();
    return keptAny(K, 'prices').then(function (x) { if (!prices && x && usablePrices(x.m) && x.at > Date.now() - 7 * 864e5) { prices = x.m; pricesAt = +x.at || 0; } });
  }
  function loadPrices() {
    if (prices && Date.now() - pricesAt < PRICE_TTL) return Promise.resolve(prices);
    if (!priceReq) {
      priceReq = window.WCNet.fetch(ESI + '/markets/prices/?' + DS).then(function (r) { if (!r.ok) throw new Error('ESI ' + r.status); return r.json(); })
        .then(function (list) {
          var m = {};
          if (!Array.isArray(list)) throw new Error('prices');
          list.forEach(function (x) {
            var v = x.average_price || x.adjusted_price;
            if (Number.isInteger(x.type_id) && x.type_id > 0 && Number.isFinite(v) && v > 0) m[x.type_id] = v;
          });
          if (!usablePrices(m)) throw new Error('prices');
          prices = m; pricesAt = Date.now(); priceReq = null;
          var K = keep(), A = sso(), c = K && A.chars()[0];
          if (c) K.put('prices', c.id, { at: pricesAt, m: m });
          return m;
        }).catch(function (e) { priceReq = null; if (prices) return prices; throw e; });
    }
    return priceReq;
  }

  function stRead() { try { var v = JSON.parse(localStorage.getItem(ST_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } }
  function stWrite(c) {
    var ids = Object.keys(c).sort(function (a, b) { return (c[b].at || 0) - (c[a].at || 0); }).slice(0, ST_KEEP), v = {};
    ids.forEach(function (id) { v[id] = c[id]; });
    try { localStorage.setItem(ST_KEY, JSON.stringify(v)); } catch (e) { /* storage off */ }
  }
  // need: structure id -> character id that has something there; resolves the cache {id: {n, s, at} | {bad, at}}
  function unnamed(A, need) {
    var c = stRead(), now = Date.now();
    return Object.keys(need).filter(function (id) {
      var x = c[id];
      // entries from before the owner was kept are read again once
      return (!x || (!x.bad && x.o == null) || now - (+x.at || 0) > (x.bad ? ST_BAD : ST_OK)) && A.has(SCOPES[2], need[id]);
    }).slice(0, ST_MAX);
  }
  function structures(A, need) {
    var c = stRead(), todo = unnamed(A, need);
    if (!todo.length) return Promise.resolve(c);
    return pool(todo.map(function (id) {
      return function () {
        return A.esi('/universe/structures/' + id + '/', { char: need[id] }).then(function (r) {
          var b = r.body || {};
          c[id] = { n: String(b.name || '').slice(0, 120), s: +b.solar_system_id || 0, o: +b.owner_id || 0, at: Date.now() };
        }, function (e) { if (e && (e.status === 403 || e.status === 404)) c[id] = { bad: 1, at: Date.now() }; });
      };
    }), CHARS).then(function () { stWrite(c); return c; });
  }
  // ---------- owners of structures, regions of wormhole systems: public ESI, kept on this device ----------
  var OW_KEY = 'wcmap:owners', OW_TTL = 3 * 864e5, OW_MAX = 30, WR_KEY = 'wcmap:whreg', WR_MAX = 20;
  function jRead(k) { try { var v = JSON.parse(localStorage.getItem(k) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } }
  function jWrite(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full or blocked */ } }
  function pub(path) {
    return root.WCNet.fetch(ESI + path + '?' + DS).then(function (r) {
      if (!r.ok) { var e = new Error('ESI ' + r.status); e.status = r.status; throw e; }
      return r.json();
    });
  }
  function owRead() { var o = jRead(OW_KEY); if (!o.c || typeof o.c !== 'object') o.c = {}; if (!o.a || typeof o.a !== 'object') o.a = {}; return o; }
  function isWh(sys) { return sys >= 31000000 && sys < 32000000; }
  // owner corporation id -> {k: 'a' alliance or 'c' corporation, id, t: ticker}, from what is kept
  function ownerFrom(o, corp) {
    var c = corp && o.c[corp];
    if (!c) return null;
    var a = c[1] && o.a[c[1]];
    if (a && a[0]) return { k: 'a', id: +c[1], t: String(a[0]) };
    return c[0] && !c[1] ? { k: 'c', id: +corp, t: String(c[0]) } : null;
  }
  function owner(corp) { return ownerFrom(owRead(), +corp); }
  function whRegion(sys) { return isWh(+sys) ? String(jRead(WR_KEY)[sys] || '') : ''; }
  function dress(sum) {
    var o = owRead(), wr = jRead(WR_KEY);
    sum.places.forEach(function (p) {
      p.own = p.oc ? ownerFrom(o, p.oc) : null;
      p.reg = isWh(p.sys) ? String(wr[p.sys] || '') : '';
    });
    return sum;
  }
  // fills in the owners and wormhole regions a list still lacks; resolves true when anything new came in
  var decoRun = null;
  function decorate(sum) {
    if (!sum || !root.WCNet) return Promise.resolve(false);
    if (decoRun) return decoRun.then(function () { return decorate(sum); });
    var o = owRead(), wr = jRead(WR_KEY), now = Date.now(), got = false;
    var old = function (x, i) { return !x || now - (+x[i] || 0) > OW_TTL; };
    var corps = {}, whs = {};
    sum.places.forEach(function (p) { if (p.oc) corps[p.oc] = 1; if (isWh(p.sys) && !wr[p.sys]) whs[p.sys] = 1; });
    var cTodo = Object.keys(corps).filter(function (id) { return old(o.c[id], 2); }).slice(0, OW_MAX);
    var my = decoRun = pool(cTodo.map(function (id) {
      return function () {
        return pub('/corporations/' + id + '/').then(function (b) { o.c[id] = [String(b.ticker || '').slice(0, 8), +b.alliance_id || 0, Date.now()]; got = true; },
          function (e) { if (e && e.status === 404) o.c[id] = ['', 0, Date.now()]; });
      };
    }), 2).then(function () {
      var al = {};
      Object.keys(corps).forEach(function (id) { var c = o.c[id]; if (c && c[1] && old(o.a[c[1]], 1)) al[c[1]] = 1; });
      return pool(Object.keys(al).slice(0, OW_MAX).map(function (id) {
        return function () {
          return pub('/alliances/' + id + '/').then(function (b) { o.a[id] = [String(b.ticker || '').slice(0, 8), Date.now()]; got = true; }, function () { /* next time */ });
        };
      }), 2);
    }).then(function () {
      jWrite(OW_KEY, o);
      var regs = wr._r && typeof wr._r === 'object' ? wr._r : (wr._r = {});
      return pool(Object.keys(whs).slice(0, WR_MAX).map(function (sys) {
        return function () {
          return root.WCNet.sde('mapSolarSystems', sys).then(function (s) {
            var rid = +s.regionID || 0;
            if (!rid) return;
            return (regs[rid] ? Promise.resolve(regs[rid]) : root.WCNet.sde('mapRegions', rid).then(function (r) {
              regs[rid] = String(r.name && r.name.en || '').slice(0, 40); return regs[rid];
            })).then(function (name) { if (name) { wr[sys] = name; got = true; } });
          }).then(null, function () { /* next time */ });
        };
      }), 2).then(function () { jWrite(WR_KEY, wr); });
    }).then(function () { if (decoRun === my) decoRun = null; dress(sum); return got; },
      function () { if (decoRun === my) decoRun = null; return false; });
    return my;
  }
  function structName(id) { var x = stRead()[id]; return x && !x.bad ? { sys: x.s, name: x.n } : null; }

  function placeKind(loc) {
    if (loc >= 60000000 && loc < 64000000) return 'st';
    if (loc >= 30000000 && loc < 33000000) return 'sys';
    if (loc > 1e12) return 'str';
    return 'other';
  }
  // res: [{c: {id, name}, state, rows}], pr: type id -> price; the places are filled in by finish()
  function gather(res, pr) {
    var places = {}, need = {}, out = { at: Date.now(), chars: [], places: [], bySys: {}, total: 0, escrow: 0, priced: !!pr, priceAt: pr ? pricesAt : 0 };
    pr = pr || {};
    res.forEach(function (r) {
      var ch = { id: r.c.id, name: r.c.name, state: r.state, value: 0, items: 0, escrow: 0, why: r.why || '', missed: r.rows ? r.rows.missed || 0 : 0, missWhy: r.rows ? r.rows.why || '' : '', missDetail: r.rows ? r.rows.detail || '' : '', pages: r.rows ? r.rows.pages || 1 : 0 };
      if (r.ordersMissing) ch.ordersMissing = true;
      out.chars.push(ch);
      if (r.state !== 'ok') return;
      var byItem = {};
      r.rows.forEach(function (x) { byItem[x.item_id] = x; });
      r.rows.forEach(function (x) {
        var top = x, loc = x.location_id, n = 0;
        while (byItem[loc] && n++ < 12) { top = byItem[loc]; loc = top.location_id; }
        var kind = +loc === SAFE_LOC || top.location_flag === SAFE_FLAG ? 'safe' : placeKind(loc), key = kind + ':' + loc;
        if (kind === 'str' && !need[loc]) need[loc] = r.c.id;
        var p = places[key] || (places[key] = { key: key, kind: kind, loc: loc, sys: 0, name: '', value: 0, count: 0, types: {} });
        var bpc = !!x.is_blueprint_copy, q = +x.quantity || 0, v = bpc ? 0 : (pr[x.type_id] || 0) * q, tk = x.type_id + (bpc ? 'c' : '');
        var it = p.types[tk] || (p.types[tk] = { type: x.type_id, bpc: bpc, qty: 0, value: 0, chars: {} });
        it.qty += q; it.value += v; it.chars[r.c.id] = (it.chars[r.c.id] || 0) + q;
        p.value += v; p.count++; ch.value += v; ch.items++;
      });
      (r.orders || []).forEach(function (o) {
        if (o.is_buy_order) { var e = +o.escrow || 0; ch.escrow += e; out.escrow += e; return; }
        var loc = o.location_id, kind = placeKind(loc), key = kind + ':' + loc;
        if (kind === 'str' && !need[loc]) need[loc] = r.c.id;
        var p = places[key] || (places[key] = { key: key, kind: kind, loc: loc, sys: 0, name: '', value: 0, count: 0, types: {} });
        var q = +o.volume_remain || 0, v = (pr[o.type_id] || 0) * q, tk = o.type_id + 's';
        var it = p.types[tk] || (p.types[tk] = { type: o.type_id, bpc: false, sell: true, qty: 0, value: 0, chars: {} });
        it.qty += q; it.value += v; it.chars[r.c.id] = (it.chars[r.c.id] || 0) + q;
        p.value += v; p.count++; ch.value += v; ch.items++;
      });
    });
    return { out: out, places: places, need: need };
  }
  function finish(g, stSys, sc) {
    var out = g.out;
    Object.keys(g.places).forEach(function (k) {
      var p = g.places[k];
      if (p.kind === 'st') { var s = stSys(p.loc); if (s) { p.sys = s.sys; p.name = s.name; } }
      else if (p.kind === 'sys') p.sys = p.loc;
      else if (p.kind === 'str') { var x = sc[p.loc]; if (x && !x.bad) { p.sys = x.s; p.name = x.n; if (x.o) p.oc = x.o; } }
      else if (p.kind === 'safe') { var b = placeKind(p.loc), y = b === 'st' && stSys(p.loc); if (y) p.sys = y.sys; else if (b === 'sys') p.sys = p.loc; }
      p.items = Object.keys(p.types).map(function (t) { return p.types[t]; }).sort(byValue);
      delete p.types;
      out.places.push(p);
      out.total += p.value;
      if (p.sys) out.bySys[p.sys] = (out.bySys[p.sys] || 0) + p.value;
    });
    // Asset Safety first: it waits for the owner to move it out
    out.places.sort(function (a, b) { return (b.kind === 'safe') - (a.kind === 'safe') || byValue(a, b); });
    out.chars.sort(byValue);
    return dress(out);
  }
  // one character's part of a list over all of them (finish, or a copy of it valued another way): what it owns of every
  // item at the same unit price, its places and totals. Nothing is read; a new list comes back, the one given stays as it is
  function only(sum, id) {
    var out = Object.assign({}, sum, { chars: sum.chars.filter(function (c) { return c.id === +id; }), places: [], bySys: {}, total: 0, escrow: 0, kept: 0 });
    out.chars.forEach(function (c) { out.escrow += c.escrow || 0; });
    sum.places.forEach(function (p) {
      var q = Object.assign({}, p, { items: [], value: 0, count: 0 });
      p.items.forEach(function (x) {
        if (!(id in x.chars)) return;
        var n = x.chars[id], y = Object.assign({}, x, { qty: n, value: x.qty ? x.value * n / x.qty : 0, chars: {} });
        y.chars[id] = n;
        q.items.push(y); q.value += y.value; q.count++;
        if (x.kept) out.kept++;
      });
      if (!q.items.length) return;
      q.items.sort(byValue);
      out.places.push(q); out.total += q.value;
      if (q.sys) out.bySys[q.sys] = (out.bySys[q.sys] || 0) + q.value;
    });
    out.places.sort(function (a, b) { return (b.kind === 'safe') - (a.kind === 'safe') || byValue(a, b); });
    return out;
  }

  function charState(A, c, scope) {
    if (c.bad) return 'bad';
    return A.has(scope, c.id) ? 'ok' : 'scope';
  }
  // the logged-in characters a result was read for and the scopes each one granted; a login (also the same
  // character again with more scopes), a logout or an expiry makes it stale
  function idsKey(A) {
    return A.chars().map(function (c) {
      return c.id + (c.bad ? 'b' : '') + [SCOPES[0], SCOPES[1], SCOPES[2], ORD_SCOPE, CON_SCOPE].map(function (s, i) { return A.has(s, c.id) ? 'awsoc'[i] : ''; }).join('');
    }).sort().join();
  }
  // until: the asset list's own end, when ESI has a newer copy to give; the others go by TTL
  function fresh(x) { var A = sso(); return !!x && !!A && Date.now() <= (x.until || x.at + TTL) && idsKey(A) === x.ids; }

  // ---------- one character's list, in memory and kept on the device ----------
  function keep() { var A = sso(); return A && A.keep || null; }
  // a list every character can stand in for (prices): the first one that has it
  function keptAny(K, kind) {
    var A = sso(), ids = A ? A.chars().map(function (c) { return c.id; }) : [];
    return ids.reduce(function (p, id) { return p.then(function (x) { return x || K.get(kind, id); }); }, Promise.resolve(null));
  }
  // rows as numbers, ROW a row: a list of thousands of items is copied and kept in one piece
  var ROW = 5, BPC = 1, SAFE = 2;
  function pack(rows) {
    var f = new Float64Array(rows.length * ROW);
    rows.forEach(function (x, i) {
      f.set([+x.item_id || 0, +x.location_id || 0, +x.type_id || 0, +x.quantity || 0, (x.is_blueprint_copy ? BPC : 0) + (x.location_flag === SAFE_FLAG ? SAFE : 0)], i * ROW);
    });
    return f;
  }
  function unpack(x) {
    var f = x.f, rows = new Array(Math.floor(f.length / ROW));
    for (var i = 0, k = 0; i < rows.length; i++, k += ROW) {
      rows[i] = { item_id: f[k], location_id: f[k + 1], type_id: f[k + 2], quantity: f[k + 3], is_blueprint_copy: !!(f[k + 4] & BPC), location_flag: f[k + 4] & SAFE ? SAFE_FLAG : '' };
    }
    rows.missed = x.missed; rows.pages = x.pages; rows.why = x.why; rows.detail = x.detail;
    return rows;
  }
  function keptReads(A) {
    var K = keep(), todo = K ? A.chars().filter(function (c) { return !reads[c.id] && charState(A, c, SCOPES[0]) === 'ok'; }) : [];
    return Promise.all(todo.map(function (c) {
      return K.get('assets', c.id).then(function (x) {
        if (!A.chars().some(function (y) { return y.id === c.id; })) return;
        if (x && x.v === 1 && x.at > 0 && x.f && x.f.length % ROW === 0 && Array.isArray(x.orders) && !reads[c.id]) reads[c.id] = x;
      });
    }));
  }
  // until when a read stands: ESI gives the same list until its Expires; one with pages missing is worth another try
  function until(x) { return x.missed ? x.at + TTL : Math.max(x.next || 0, x.at + TTL); }
  // Infinity in a kept list means the character had no orders permission when it was read.
  function ordersDue(x) { return !Number.isFinite(x.ordNext) || Date.now() > x.ordNext; }
  // reads a character's list, or only the open orders when the list still stands; the answer goes into reads[id]
  function readOne(A, c, force) {
    var had = reads[c.id], now = Date.now(), all = force || !had || now > until(had);
    var ord = !A.has(ORD_SCOPE, c.id) ? Promise.resolve({ rows: [], at: Infinity }) : !all && !ordersDue(had) ? Promise.resolve(null) : A.esi('/characters/' + c.id + '/orders/', { char: c.id })
      .then(function (r) {
        // One unusable row makes the whole valuation incomplete. Keep the previous orders for display.
        if (!Array.isArray(r.body) || r.body.some(function (o) {
          if (!o || (o.is_buy_order != null && typeof o.is_buy_order !== 'boolean')) return true;
          if (o.is_buy_order) return !Number.isFinite(o.escrow) || o.escrow < 0;
          return !Number.isSafeInteger(o.location_id) || o.location_id <= 0 || !Number.isSafeInteger(o.type_id) || o.type_id <= 0 ||
            !Number.isSafeInteger(o.volume_remain) || o.volume_remain < 0;
        })) return { failed: true };
        return { at: Math.max(r.expires || 0, Date.now() + TTL), rows: r.body.map(function (o) {
          return o.is_buy_order ? { is_buy_order: true, escrow: o.escrow } : { location_id: o.location_id, type_id: o.type_id, volume_remain: o.volume_remain };
        }) };
      }, function () { return { failed: true }; });
    return Promise.all([all ? pages(A, '/characters/' + c.id + '/assets/', c.id, 'assets') : null, ord]).then(function (r) {
      var rows = r[0], o = r[1], x = Object.assign({ orders: [], ordNext: 0 }, had);
      if (rows) Object.assign(x, { v: 1, at: Date.now(), next: rows.expires || 0, pages: rows.pages, missed: rows.missed, why: rows.why, detail: rows.detail, f: pack(rows) });
      if (o && o.failed) { x.ordersMissing = true; x.ordNext = 0; }
      else if (o) { x.orders = o.rows; x.ordNext = o.at; delete x.ordersMissing; }
      // signed out meanwhile: not kept, in memory or on the device
      if (!A.chars().some(function (y) { return y.id === c.id; })) throw new Error('login');
      reads[c.id] = x;
      var K = keep();
      // A complete item list is still useful when orders fail. ordNext = 0 retries them on reopening.
      if (K && !x.missed) K.put('assets', c.id, x);
      return x;
    });
  }

  // every logged-in character's assets; resolves null when nobody is logged in. step(sum) gets the list as far as it
  // is known while the rest is read (sum.part): what this device kept, then each character as it comes in ('wait' is
  // the state of one with nothing yet), then everything but the names of new structures
  function load(force, step) {
    var A = sso();
    if (!A || !A.chars().length) return Promise.resolve(null);
    var key = idsKey(A);
    if (!force && fresh(last)) return Promise.resolve(last);
    if (run && runKey === key) {   // a read started before a login is not this one
      if (step) { steps.push(step); if (steps.part) step(steps.part); }
      return run;
    }
    var my, mine = steps = step ? [step] : [], chars = A.chars(), res = {}, stSys = null, shownAt = 0;
    runKey = key;
    progNew('assets');
    function list() {
      return chars.map(function (c) {
        var x = res[c.id], stt = charState(A, c, SCOPES[0]), got = reads[c.id];
        if (stt !== 'ok') return { c: c, state: stt };
        if (x && x.err) return { c: c, state: failState(x.err), why: failWhy(x.err) };
        var orders = A.has(ORD_SCOPE, c.id);
        return got ? { c: c, state: 'ok', rows: unpack(got), orders: orders ? got.orders : [], ordersMissing: orders && got.ordersMissing } : { c: c, state: 'wait' };
      });
    }
    function sumOf(sc) {
      var g = gather(list(), prices), sum = finish(g, stSys, sc), at = 0, next = 0, end = Infinity;
      sum.chars.forEach(function (c) {
        var x = c.state === 'ok' && reads[c.id];
        if (!x) { if (c.state === 'err') end = Math.min(end, Date.now() + TTL); return; }
        at = at ? Math.min(at, x.at) : x.at; next = Math.max(next, x.next || 0); end = Math.min(end, until(x), Math.max(x.ordNext, Date.now() + TTL));
      });
      if (at) sum.at = at;
      sum.next = next; sum.ids = key;
      sum.until = end < Infinity ? end : 0;
      return sum;
    }
    function show(now) {
      if (run !== my || !mine.length || (!now && Date.now() - shownAt < STEP_MS) || !chars.some(function (c) { return reads[c.id] && charState(A, c, SCOPES[0]) === 'ok'; })) return;
      shownAt = Date.now();
      var sum = sumOf(stRead());
      sum.part = true; mine.part = sum;
      mine.forEach(function (f) { try { f(sum); } catch (e) { /* listener */ } });
    }
    my = run = Promise.all([api.stations(), keptReads(A), keptPrices()]).then(function (pre) {
      stSys = pre[0];
      var due = chars.filter(function (c) {
        var x = reads[c.id];
        return charState(A, c, SCOPES[0]) === 'ok' && (force || !x || Date.now() > until(x) || (A.has(ORD_SCOPE, c.id) && ordersDue(x)));
      });
      if (due.length || !prices || Date.now() - pricesAt >= PRICE_TTL) show(true);
      // lists that came in before the prices are shown again with them
      var had = !!prices;
      return Promise.all([loadPrices().catch(function () { return null; }).then(function () { if (!had && prices) show(true); }), pool(due.map(function (c) {
        return function () {
          return readOne(A, c, force).then(function () { res[c.id] = {}; }, function (e) { res[c.id] = { err: e }; }).then(function () { show(); });
        };
      }), CHARS)]);
    }).then(function () {
      var need = gather(list(), null).need;
      if (unnamed(A, need).length) show(true);
      return structures(A, need);
    }).then(function (sc) {
      var sum = sumOf(sc);
      if (run === my) run = null;
      if (key !== idsKey(A)) return null;   // somebody signed in or out meanwhile
      last = sum; emit();
      return sum;
    }, function (e) { if (run === my) run = null; throw e; });
    return my;
  }

  // sales tax and broker fees paid, from wallet journal rows: [{id, at, kind: 'tax' | 'broker', v: ISK paid}], null without a journal
  var FEE_REF = { transaction_tax: 'tax', brokers_fee: 'broker' };
  function feeRows(rows) {
    if (!Array.isArray(rows)) return null;
    var out = [];
    rows.forEach(function (x) {
      var kind = x && FEE_REF[x.ref_type];
      if (kind) out.push({ id: +x.id || 0, at: Date.parse(x.date) || 0, kind: kind, v: -(+x.amount || 0) });
    });
    return out;
  }
  // balances and market transactions of every logged-in character, newest first, with the fees their journals show
  function wallet(force) {
    var A = sso();
    if (!A || !A.chars().length) return Promise.resolve(null);
    var key = idsKey(A);
    if (!force && fresh(wal)) return Promise.resolve(wal);
    if (walRun && walKey === key) return walRun;
    var my;
    walKey = key;
    my = walRun = pool(A.chars().map(function (c) {
      return function () {
        var ch = { id: c.id, name: c.name, state: charState(A, c, SCOPES[1]), balance: null };
        if (ch.state !== 'ok') return ch;
        // Keep partial rows, but only a whole journal can extend the ledger's fee coverage.
        var journal = pages(A, '/characters/' + c.id + '/wallet/journal/', c.id).catch(function (e) { if (e && e.message === 'login') throw e; return null; });
        return Promise.all([again(A, '/characters/' + c.id + '/wallet/', c.id), again(A, '/characters/' + c.id + '/wallet/transactions/', c.id), journal])
          .then(function (r) { ch.balance = +r[0].body || 0; ch.tx = Array.isArray(r[1].body) ? r[1].body : []; ch.activity = (r[2] || []).filter(function (x) {
            return ['bounty_prizes','bounty_prize','agent_mission_reward','agent_mission_time_bonus_reward'].includes(x.ref_type);
          }).map(function (x) { return { id:x.id, char:c.id, kind:x.ref_type, at:Date.parse(x.date), v:+x.amount }; });
          ch.fees = feeRows(r[2]); ch.whole = r[2] && !r[2].missed; return ch; },
            function (e) { ch.state = failState(e); ch.why = failWhy(e); return ch; });
      };
    }), CHARS).then(function (chars) {
      var tx = [], fees = [], feeOk = {};
      chars.forEach(function (c) {
        if (c.whole && c.fees) feeOk[c.id] = 1;
        if (c.fees) c.fees.forEach(function (f) { f.char = c.id; fees.push(f); });
        delete c.whole;
        delete c.fees;
        (c.tx || []).forEach(function (x) {
          tx.push({ id: x.transaction_id, char: c.id, at: Date.parse(x.date) || 0, type: x.type_id, qty: +x.quantity || 0, price: +x.unit_price || 0,
            buy: !!x.is_buy, loc: x.location_id, client: x.client_id, personal: !!x.is_personal });
        });
        delete c.tx;
      });
      tx.sort(function (a, b) { return b.at - a.at || b.id - a.id; });
      var w = { at: Date.now(), ids: key, chars: chars, tx: tx, fees: fees, activity: chars.reduce(function (a,c) { return a.concat(c.activity || []); }, []), feeOk: feeOk };
      if (walRun === my) walRun = null;
      if (key !== idsKey(A)) return null;   // somebody signed in or out meanwhile
      wal = w; emit();
      return w;
    }, function (e) { if (walRun === my) walRun = null; throw e; });
    return my;
  }

  // contracts of every logged-in character, newest first; one shared by two of them is one row (mine: both ids)
  function cRow(x) {
    var d = function (v) { return Date.parse(v) || 0; };
    return { id: +x.contract_id, type: String(x.type || 'unknown'), status: String(x.status || ''), title: String(x.title || '').slice(0, 200),
      issuer: +x.issuer_id || 0, issuerCorp: +x.issuer_corporation_id || 0, assignee: +x.assignee_id || 0, acceptor: +x.acceptor_id || 0,
      avail: String(x.availability || ''), corp: !!x.for_corporation, price: +x.price || 0, reward: +x.reward || 0, collateral: +x.collateral || 0,
      buyout: +x.buyout || 0, volume: +x.volume || 0, issued: d(x.date_issued), expires: d(x.date_expired), accepted: d(x.date_accepted),
      done: d(x.date_completed), days: +x.days_to_complete || 0, from: +x.start_location_id || 0, to: +x.end_location_id || 0, mine: [] };
  }
  function contracts(force) {
    var A = sso();
    if (!A || !A.chars().length) return Promise.resolve(null);
    var key = idsKey(A);
    if (!force && fresh(con)) return Promise.resolve(con);
    if (conRun && conKey === key) return conRun;
    var my;
    conKey = key;
    progNew('contracts');
    my = conRun = pool(A.chars().map(function (c) {
      return function () {
        var ch = { id: c.id, name: c.name, state: charState(A, c, CON_SCOPE), n: 0 };
        if (ch.state !== 'ok') return ch;
        return pages(A, '/characters/' + c.id + '/contracts/', c.id, 'contracts').then(function (rows) { ch.rows = rows; ch.missed = rows.missed; ch.missWhy = rows.why; ch.missDetail = rows.detail; ch.pages = rows.pages; return ch; },
          function (e) { ch.state = failState(e); ch.why = failWhy(e); return ch; });
      };
    }), CHARS).then(function (chars) {
      var by = {}, list = [], need = {};
      chars.forEach(function (c) {
        (c.rows || []).forEach(function (x) {
          var o = by[x.contract_id];
          if (!o) { o = by[x.contract_id] = cRow(x); list.push(o); }
          if (o.mine.indexOf(c.id) < 0) o.mine.push(c.id);
          [o.from, o.to].forEach(function (loc) { if (placeKind(loc) === 'str' && !need[loc]) need[loc] = c.id; });
        });
        c.n = (c.rows || []).length;
        delete c.rows;
      });
      list.sort(function (a, b) { return b.issued - a.issued || b.id - a.id; });
      // names of the structures they start or end in, where docking access allows
      return structures(A, need).catch(function () { return null; }).then(function () {
        var out = { at: Date.now(), ids: key, chars: chars, list: list };
        if (conRun === my) conRun = null;
        if (key !== idsKey(A)) return null;
        con = out; emit();
        return out;
      });
    }, function (e) { if (conRun === my) conRun = null; throw e; });
    return my;
  }
  // what one contract holds, read by one of the characters it belongs to; kept while the page is open.
  // inc: false for what the issuer asks in return; bpc: a blueprint copy (raw quantity -2)
  function contractItems(charId, id) {
    if (conItems[id]) return conItems[id];
    var A = sso();
    if (!A) return Promise.reject(new Error('unavailable'));
    var p = conItems[id] = again(A, '/characters/' + charId + '/contracts/' + id + '/items/', charId).then(function (r) {
      return (Array.isArray(r.body) ? r.body : []).map(function (x) {
        return { type: +x.type_id || 0, qty: +x.quantity || 0, inc: x.is_included !== false, bpc: +x.raw_quantity === -2 };
      });
    }, function (e) { delete conItems[id]; throw e; });
    return p;
  }

  // English names of types the item data does not have (/universe/names/, 1000 ids a call)
  function names(ids) {
    var todo = ids.filter(function (id) { return id > 0 && nameOf[id] == null; }).slice(0, 1000);
    if (!todo.length) return Promise.resolve(nameOf);
    if (nameReq) return nameReq.then(function () { return names(ids); });
    nameReq = window.WCNet.fetch(ESI + '/universe/names/?' + DS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(todo) })
      .then(function (r) { if (!r.ok) throw new Error('ESI ' + r.status); return r.json(); })
      .then(function (list) { (list || []).forEach(function (x) { nameOf[x.id] = String(x.name || ''); }); }, function () { todo.forEach(function (id) { if (nameOf[id] == null) nameOf[id] = ''; }); })
      .then(function () { nameReq = null; return nameOf; });
    return nameReq;
  }

  // whether any logged-in character still has to log in again with SCOPES
  function missing() {
    var A = sso();
    return !!A && A.chars().some(function (c) { return !c.bad && !A.has(SCOPES[0], c.id); });
  }
  // id: the character the login is for (checked against the one CCP's page hands back: WCSSO.lastLogin())
  // ISK that others sent this character on purpose, from the journal's 30 days (ESI refreshes it once an hour):
  // {state: 'ok' | 'none' (not logged in here) | 'scope' | 'bad' | ..., list: [{ref, at, v, note, from: character or corporation}]}
  var GIFT_REF = { player_donation: 1, corporation_account_withdrawal: 1 };
  function giftRows(rows, me) {
    return (Array.isArray(rows) ? rows : []).filter(function (x) { return x && GIFT_REF[x.ref_type] && +x.amount > 0; }).map(function (x) {
      return { ref: +x.id || 0, at: Date.parse(x.date) || 0, v: +x.amount, note: String(x.reason || '').slice(0, 200), from: +(+x.first_party_id === me ? x.second_party_id : x.first_party_id) || 0 };
    }).filter(function (x) { return x.from && x.ref; }).sort(function (a, b) { return b.at - a.at; });
  }
  function gifts(id) {
    var A = sso(), c = A && A.chars().filter(function (x) { return x.id === id; })[0], state = c ? charState(A, c, SCOPES[1]) : 'none';
    if (state !== 'ok') return Promise.resolve({ state: state, list: [] });
    return pages(A, '/characters/' + id + '/wallet/journal/', id).then(function (l) { return { state: 'ok', part: !!l.missed, list: giftRows(l, id) }; }, function (e) { return { state: failState(e), list: [] }; });
  }

  function grant(id) { var A = sso(); return A ? A.login(SCOPES, false, id) : Promise.reject(new Error('unavailable')); }
  function grantContracts(id) { var A = sso(); return A ? A.login([CON_SCOPE], false, id) : Promise.reject(new Error('unavailable')); }

  // opt: {sso: () => WCSSO or null, stations: () => Promise of (station id) => {sys, name} or null}
  function init(opt) {
    api = opt;
    var current = sso(), key = current ? idsKey(current) : '';
    if (root.WCSSO && root.WCSSO.on) root.WCSSO.on(function () {
      var A = sso(), here = {}, next = A ? idsKey(A) : '';
      if (key !== next) {
        key = next; conItems = {};
        if (runKey !== key) run = null;
        if (walKey !== key) walRun = null;
        if (conKey !== key) conRun = null;
      }
      if (A) A.chars().forEach(function (c) { here[c.id] = 1; });
      Object.keys(reads).forEach(function (id) { if (!here[id]) delete reads[id]; });   // signed out
      if (last && !fresh(last)) last = null; if (wal && !fresh(wal)) wal = null; if (con && !fresh(con)) con = null; emit();
    });
  }

  root.WCAssets = {
    SCOPES: SCOPES, CON_SCOPE: CON_SCOPE, PAGES_MAX: PAGES_MAX, init: init, load: load, key: function () { var A = sso(); return A ? idsKey(A) : ''; }, wallet: wallet, names: names, missing: missing, grant: grant,
    gifts: gifts, giftRows: giftRows, contracts: contracts, contractItems: contractItems, grantContracts: grantContracts,
    progress: function (job) {
      var p = prog[job];
      return p ? { total: p.total, done: p.done, retry: p.retry, late: p.late, ms: Date.now() - p.since, why: p.why || '', wait: Math.max(0, (p.hold || 0) - Date.now()) } : null;
    },
    last: function () { return fresh(last) ? last : null; }, structName: structName,
    decorate: decorate, owner: owner, whRegion: whRegion,
    on: function (f) { subs.push(f); },
    gather: gather, finish: finish, only: only, placeKind: placeKind
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCAssets;
})(typeof window !== 'undefined' ? window : globalThis);
