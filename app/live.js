/* Rebuilds WC_LIVE (format in tools/build_map.py) from ESI, EVE-Scout and the public coalition list, no Python needed.
   Killer counts come from the caller (the Windows app) or stay as they were.
   window.WCLive in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCLive = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ESI = 'https://esi.evetech.net/latest';
  var DS = '/?datasource=tranquility';
  var EVESCOUT = 'https://api.eve-scout.com/v2/public/signatures';
  // per-system development indices; the route needs this compatibility date or later (a query, so no preflight)
  var SOV_SYSTEMS = 'https://esi.evetech.net/sovereignty/systems?compatibility_date=2026-05-19';
  // public repo with data/coalitions.json, set by tools/export_public.py
  var REPO = 'CatsEye-EVE/CatsEye';
  var COALITIONS = 'https://raw.githubusercontent.com/' + REPO + '/main/data/coalitions.json';

  function isoOf(header) {
    if (!header) return '';
    var t = Date.parse(header);
    return isNaN(t) ? '' : new Date(t).toISOString().replace(/\.\d+Z$/, 'Z');
  }

  // A request that hangs fails after this long instead of keeping the refresh busy forever.
  var TIMEOUT_MS = 60000;
  function withTimeout(promise, ms, what) {
    var timer;
    return Promise.race([
      promise,
      new Promise(function (_, reject) { timer = setTimeout(function () { reject(new Error(what + ' timeout')); }, ms); })
    ]).finally(function () { clearTimeout(timer); });
  }

  /* Responses are kept per URL while they are fresh by the server's headers (RFC 9111: Cache-Control
     max-age minus Age, else Expires minus Date), so a refresh inside that window sends nothing.
     After it, opt.revalidate (Node) asks with If-None-Match / If-Modified-Since and keeps the copy
     on 304. Pages leave revalidation to the browser cache: those headers would need a CORS preflight.
     Date is hidden from cross-origin pages, so there the local clock stands in for it. */
  var memo = {}, MAX_FRESH = 3600000;
  function freshFor(h, now) {
    var cc = (h('cache-control') || '').toLowerCase(), ms = 0;
    if (/no-store|no-cache/.test(cc)) return 0;
    var ma = /max-age=(\d+)/.exec(cc);
    if (ma) ms = (+ma[1] - (parseInt(h('age'), 10) || 0)) * 1000;
    else {
      var date = Date.parse(h('date') || ''), ex = Date.parse(h('expires') || '');
      if (!isNaN(ex)) ms = ex - (isNaN(date) ? now : date);
    }
    return Math.max(0, Math.min(MAX_FRESH, ms));
  }
  var KEEP = ['cache-control', 'expires', 'date', 'age'];
  function answer(e, opt) { return opt.withTime ? { body: e.body, at: e.at, got: e.got } : e.body; }

  // Node sends a User-Agent; pages send no headers so GETs skip the CORS preflight
  // opt.fetch = Electron net.fetch in the app (system proxy and certificates)
  async function getJson(url, opt) {
    opt = opt || {};
    var what = url.replace(/\/?\?.*$/, '').replace(/^https:\/\//, '');
    var post = opt.body !== undefined, now = Date.now(), e = post ? null : memo[url];
    if (e && now < e.until) return answer(e, opt);
    var init = { headers: Object.assign({}, opt.headers || {}) };
    if (post) {
      init.method = 'POST';
      init.body = JSON.stringify(opt.body);
      init.headers['Content-Type'] = 'application/json';
    } else if (e && opt.revalidate) {
      if (e.etag) init.headers['If-None-Match'] = e.etag;
      else if (e.lm) init.headers['If-Modified-Since'] = e.lm;
    }
    var r = await withTimeout((opt.fetch || fetch)(url, init), TIMEOUT_MS, what);
    var hdr = function (k) { return r.headers.get(k); };
    if (r.status === 304 && e) {
      KEEP.forEach(function (k) { var v = hdr(k); if (v) e.h[k] = v; });
      if (hdr('etag')) e.etag = hdr('etag');
      e.got = now;
      e.until = now + freshFor(function (k) { return e.h[k]; }, now);
      return answer(e, opt);
    }
    if (!r.ok) throw new Error(what + ' ' + r.status);
    var body = await withTimeout(r.json(), TIMEOUT_MS, what);
    if (post) return body;
    e = memo[url] = { body: body, at: isoOf(hdr('last-modified')), etag: hdr('etag'), lm: hdr('last-modified'), h: {}, got: now, until: now };
    KEEP.forEach(function (k) { var v = hdr(k); if (v) e.h[k] = v; });
    e.until = now + freshFor(hdr, now);
    return answer(e, opt);
  }
  function clearCache() { memo = {}; }

  function minutesUTC(iso) {
    var t = new Date(iso);
    return t.getUTCHours() * 60 + t.getUTCMinutes();
  }

  /* M = WC_MAP, prev = the WC_LIVE being replaced.
     opts: headers, fetch, revalidate, killers ({k, kc, kr, ka, co, meta} or null), onStep('esi' | 'names'). */
  async function buildLive(M, prev, opts) {
    opts = opts || {};
    prev = prev || {};
    var hdr = opts.headers || {}, step = opts.onStep || function () {};
    var get = function (url, o) { o = o || {}; o.headers = hdr; o.fetch = opts.fetch; o.revalidate = !!opts.revalidate; return getJson(url, o); };
    var kept = {};
    M.s.forEach(function (s) { kept[s[0]] = true; });

    step('esi');
    var res = await Promise.all([
      get(ESI + '/sovereignty/map' + DS),
      get(ESI + '/sovereignty/structures' + DS),
      get(ESI + '/fw/systems' + DS),
      get(ESI + '/sovereignty/campaigns' + DS),
      get(ESI + '/universe/system_kills' + DS, { withTime: true }),
      get(ESI + '/universe/system_jumps' + DS, { withTime: true }),
      get(EVESCOUT, { withTime: true }).catch(function () { return null; }),  // the map works without it
      get(COALITIONS).catch(function () { return null; }),
      get(SOV_SYSTEMS).catch(function () { return null; })
    ]);
    var sovmap = res[0], fw = res[2], campaigns = res[3], kills = res[4], jumps = res[5], scoutR = res[6], scout = scoutR && scoutR.body;
    var cl = prev.cl || null, newCl = res[7], sovSys = res[8];
    if (newCl && Array.isArray(newCl.coalitions) && (!cl || String(newCl.updated || '') >= String(cl.updated || ''))) cl = newCl;
    var hubs = {};
    res[1].forEach(function (h) { hubs[h.solar_system_id] = h; });

    var hour = {};
    kills.body.forEach(function (o) {
      if (kept[o.system_id]) hour[o.system_id] = [o.ship_kills || 0, o.pod_kills || 0, o.npc_kills || 0, 0];
    });
    jumps.body.forEach(function (o) {
      if (!kept[o.system_id]) return;
      (hour[o.system_id] = hour[o.system_id] || [0, 0, 0, 0])[3] = o.ship_jumps || 0;
    });

    // killers: fresh from the caller, or the previous snapshot's (re-keyed by alliance id)
    var K = opts.killers;
    var prevKa = {};
    if (!K && prev.ka && prev.a) Object.keys(prev.ka).forEach(function (idx) { var a = prev.a[idx]; if (a) prevKa[a[0]] = prev.ka[idx]; });
    var kaById = K ? K.ka : prevKa;
    // who fights alongside whom: fresh from the caller, or the previous snapshot's (by alliance id)
    var coN = {}, coP = [];
    if (K && K.co) { coN = K.co.n || {}; coP = K.co.p || []; }
    else if (prev.co && prev.a) {
      (prev.an || []).forEach(function (v, i) { if (v && prev.a[i]) coN[prev.a[i][0]] = v; });
      coP = prev.co.filter(function (p) { return prev.a[p[0]] && prev.a[p[1]]; })
        .map(function (p) { return [prev.a[p[0]][0], prev.a[p[1]][0], p[2], p[3]]; });
    }

    var ids = {};
    sovmap.forEach(function (o) { if (o.alliance_id && kept[o.system_id]) ids[o.alliance_id] = true; });
    campaigns.forEach(function (c) { if (c.defender_id) ids[c.defender_id] = true; });
    Object.keys(kaById).forEach(function (a) { if (kaById[a][1] >= 50) ids[a] = true; });
    coP.forEach(function (p) { ids[p[0]] = true; ids[p[1]] = true; });
    var allyIds = Object.keys(ids).map(Number).sort(function (a, b) { return a - b; });

    step('names');
    var names = {};
    (prev.a || []).forEach(function (a) { names[a[0]] = a[1]; });
    var unknown = allyIds.filter(function (a) { return !names[a]; });
    for (var n = 0; n < unknown.length; n += 900) {
      var got = await get(ESI + '/universe/names' + DS, { body: unknown.slice(n, n + 900) });
      got.forEach(function (x) { names[x.id] = x.name; });
    }
    var alliances = allyIds.map(function (a) { return [a, names[a] || String(a)]; });
    var ai = {};
    alliances.forEach(function (a, i) { ai[a[0]] = i; });
    var an = alliances.map(function (a) { return coN[a[0]] || 0; });
    var co = coP.filter(function (p) { return ai[p[0]] != null && ai[p[1]] != null; })
      .map(function (p) { return [ai[p[0]], ai[p[1]], p[2], p[3]]; });

    var sov = {};
    sovmap.forEach(function (o) {
      var s = o.system_id;
      if (!kept[s] || !(o.alliance_id || o.faction_id)) return;
      var h = hubs[s] || {};
      var timed = h.vulnerable_start_time && h.vulnerable_end_time;  // a fresh hub has no window yet
      sov[s] = [o.alliance_id != null && ai[o.alliance_id] != null ? ai[o.alliance_id] : -1, o.faction_id || 0,
        h.vulnerability_occupancy_level || 0,
        timed ? minutesUTC(h.vulnerable_start_time) : -1, timed ? minutesUTC(h.vulnerable_end_time) : -1];
    });

    var dev = prev.dev || {};
    if (sovSys) {
      dev = {};
      ((sovSys && sovSys.solar_systems) || []).forEach(function (o) {
        var al = (o.claim && o.claim.alliance) || {}, d = al.development;
        if (d && kept[o.solar_system_id]) dev[o.solar_system_id] = [d.military_level || 0, d.industrial_level || 0, d.strategic_level || 0,
          String(al.claimed_since || '').slice(0, 10), al.is_capital_system ? 1 : 0];
      });
    }
    var whs = prev.wh && !scout ? prev.wh.list : [];
    if (scout) {
      whs = [];
      scout.forEach(function (w) {
        if (w.signature_type !== 'wormhole' || (w.out_system_name !== 'Thera' && w.out_system_name !== 'Turnur')) return;
        whs.push([w.out_system_name === 'Thera' ? 'thera' : 'turnur', kept[w.in_system_id] ? w.in_system_id : 0, w.in_system_name || '',
          w.in_system_class || '', w.max_ship_size || 'medium', w.expires_at || '', w.wh_type || '', w.in_signature || '', w.out_signature || '']);
      });
    }

    var ka = {};
    Object.keys(kaById).forEach(function (a) { if (ai[a] != null) ka[ai[a]] = kaById[a]; });
    var fwOut = {}, fwx = {}, CONTEST = { uncontested: 0, contested: 1, vulnerable: 2, captured: 3 };
    fw.forEach(function (o) {
      if (!kept[o.solar_system_id]) return;
      fwOut[o.solar_system_id] = o.occupier_faction_id;
      var th = o.victory_points_threshold || 0;
      fwx[o.solar_system_id] = [o.occupier_faction_id, o.owner_faction_id, CONTEST[o.contested] || 0, th ? Math.round(100 * (o.victory_points || 0) / th) : 0];
    });
    var hOut = {};
    Object.keys(hour).forEach(function (s) { var v = hour[s]; if (v[0] || v[1] || v[2] || v[3]) hOut[s] = v; });
    var now = new Date().toISOString();

    return {
      v: 1,
      generated: now.slice(0, 16) + 'Z',
      kills: K ? K.meta : prev.kills || null,
      a: alliances,
      an: an,
      co: co,
      cl: cl,
      f: prev.f || {},
      sov: sov,
      dev: dev,
      fw: fwOut,
      fwx: fwx,
      k: K ? K.k : prev.k || {},
      lz: K ? K.lz || {} : prev.lz || {},
      lzd: K ? K.lzd || null : prev.lzd || null,
      kc: K ? K.kc : prev.kc || {},
      kr: K ? K.kr : prev.kr || {},
      ka: ka,
      bm: prev.bm || [],
      wh: { at: scout ? new Date(scoutR.got).toISOString().replace(/\.\d+Z$/, 'Z') : (prev.wh && prev.wh.at) || '', list: whs },
      camp: campaigns.filter(function (c) { return kept[c.solar_system_id]; }).map(function (c) {
        return [c.solar_system_id, c.event_type || '', c.defender_id != null && ai[c.defender_id] != null ? ai[c.defender_id] : -1,
          c.start_time || '', c.defender_score || 0, c.attackers_score || 0];
      }),
      h: hOut,
      hAt: kills.at
    };
  }

  return { buildLive: buildLive, getJson: getJson, clearCache: clearCache, REPO: REPO };
});
