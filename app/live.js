/* Rebuilds WC_LIVE (format in tools/build_map.py) from ESI, EVE-Scout and the public coalition list, no Python needed.
   Killer counts come from the caller (the Windows app) or stay as they were.
   window.WCLive in a page, module.exports in Node.
   The desktop app's main process loads this file from the page folder (the built-in one or a web pack), so it also
   starts app/winstate.js there: the window's size and place come with the page and update with it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
    if (typeof process === 'object' && process.type === 'browser') {
      try { require('./winstate.js').start(); } catch (e) { console.error('window state: ' + e.message); }
    }
  } else root.WCLive = factory(root.WCNet);
})(typeof self !== 'undefined' ? self : this, function (net) {
  'use strict';

  var ESI = 'https://esi.evetech.net';
  // ESI answers as it did on this date (a query, so no preflight); same date as tools/build_map.py
  var Q = '?compatibility_date=2026-11-19';
  var EVESCOUT = 'https://api.eve-scout.com/v2/public/signatures';
  // public repo with data/coalitions.json, set by tools/export_public.py
  var REPO = 'CatsEye-EVE/CatsEye';
  var COALITIONS = 'https://raw.githubusercontent.com/' + REPO + '/main/data/coalitions.json';
  // notices and banners, edited from the admin window (app/admin.js)
  var NOTICE = REPO.split('/')[0] + '/notice';
  // pirate insurgencies (CCP's Frontlines pages); no CORS headers, so only the app and the site build read it
  var INSURGENCY = 'https://www.eveonline.com/api/warzone/insurgency';
  var INS_STATE = { ACTIVE: 0, PIRATE_VICTORY: 1, ANTI_PIRATE_VICTORY: 2, NO_WINNER: 3 };

  function isoOf(header) {
    if (!header) return '';
    var t = Date.parse(header);
    return isNaN(t) ? '' : new Date(t).toISOString().replace(/\.\d+Z$/, 'Z');
  }

  // A request that hangs fails after this long instead of keeping the refresh busy forever.
  var TIMEOUT_MS = 60000;
  function withTimeout(promise, ms, what, ctl) {
    var timer;
    return Promise.race([
      promise,
      new Promise(function (_, reject) { timer = setTimeout(function () { reject(new Error(what + ' timeout')); if (ctl) ctl.abort(); }, ms); })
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
    var ma = /(?:^|,)\s*max-age\s*=\s*"?(\d+)/.exec(cc);
    if (ma) ms = (+ma[1] - (parseInt(h('age'), 10) || 0)) * 1000;
    else {
      var date = Date.parse(h('date') || ''), ex = Date.parse(h('expires') || '');
      if (!isNaN(ex)) ms = ex - (isNaN(date) ? now : date + (parseInt(h('age'), 10) || 0) * 1000);
    }
    return Math.max(0, Math.min(MAX_FRESH, ms));
  }
  var KEEP = ['cache-control', 'expires', 'date', 'age'];
  function answer(e, opt) { return opt.withTime ? { body: e.body, at: e.at, got: e.got } : e.body; }

  // Node sends a User-Agent; pages send no headers so GETs skip the CORS preflight
  // opt.fetch = Electron net.fetch in the app (system proxy and certificates)
  var requests = new Map(), retryAt = new Map();
  // Coalesce public GETs only. Keep caller-specific metadata and isolate injected transports.
  async function getJson(url, opt) {
    opt = opt || {};
    if (opt.body !== undefined) return readJson(url, opt, memo);
    var key = JSON.stringify([url, opt.headers || {}, !!opt.revalidate]);
    var flight = requests.get(key);
    if (!flight || flight.transport !== opt.fetch) {
      flight = { transport: opt.fetch, promise: readJson(url, opt, memo) };
      requests.set(key, flight);
    }
    try { return answer(await flight.promise, opt); }
    finally { if (requests.get(key) === flight) requests.delete(key); }
  }
  async function readJson(url, opt, entries) {
    opt = opt || {};
    var what = url.replace(/\/?\?.*$/, '').replace(/^https:\/\//, '');
    var variant = JSON.stringify([url, opt.headers || {}]);
    var post = opt.body !== undefined, now = Date.now(), e = post ? null : entries[variant];
    if (e && now < e.until) return e;
    if (!post && retryAt.has(variant)) {
      if (retryAt.get(variant) > now) throw new Error(what + ' cooldown');
      retryAt.delete(variant);
    }
    var init = { headers: Object.assign({}, opt.headers || {}) };
    if (post) {
      init.method = 'POST';
      init.body = JSON.stringify(opt.body);
      init.headers['Content-Type'] = 'application/json';
    } else if (e && opt.revalidate) {
      if (e.etag) init.headers['If-None-Match'] = e.etag;
      else if (e.lm) init.headers['If-Modified-Since'] = e.lm;
    }
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    if (ctl) init.signal = ctl.signal;
    var r = await withTimeout((opt.fetch || fetch)(url, init), TIMEOUT_MS, what, ctl);
    var hdr = function (k) { return r.headers.get(k); };
    if (!post && (r.status === 420 || r.status === 429 || r.status === 503)) {
      var wait = hdr('retry-after'), until = /^\d+$/.test(wait || '') ? Date.now() + Number(wait) * 1000 : Date.parse(wait || '');
      if (isFinite(until) && until > Date.now()) retryAt.set(variant, until);
      else if (!wait && r.status !== 503) retryAt.set(variant, Date.now() + 60000);
    }
    if (r.status === 304 && e) {
      delete e.h.age;
      KEEP.forEach(function (k) { var v = hdr(k); if (v) e.h[k] = v; });
      if (hdr('etag')) e.etag = hdr('etag');
      e.got = now;
      e.until = now + freshFor(function (k) { return e.h[k]; }, now);
      if (/no-store/i.test(e.h['cache-control'] || '')) delete entries[variant];
      return e;
    }
    if (!r.ok) throw new Error(what + ' ' + r.status);
    var body = await withTimeout(r.json(), TIMEOUT_MS, what, ctl);
    if (post) return body;
    e = entries[variant] = { body: body, at: isoOf(hdr('last-modified')), etag: hdr('etag'), lm: hdr('last-modified'), h: {}, got: now, until: now };
    KEEP.forEach(function (k) { var v = hdr(k); if (v) e.h[k] = v; });
    e.until = now + freshFor(hdr, now);
    if (/no-store/i.test(hdr('cache-control') || '')) delete entries[variant];
    return e;
  }
  function clearCache() { memo = {}; requests.clear(); retryAt.clear(); }

  function minutesUTC(iso) {
    var t = new Date(iso);
    return t.getUTCHours() * 60 + t.getUTCMinutes();
  }

  /* What the services answer goes into the page's markup and its lists. Names are escaped where they are drawn; what
     should be a number or one of a service's fixed words is made one here, so an answer that was tampered with cannot
     bring markup in through a field nobody expects text in. */
  function numOf(v) { v = +v; return isFinite(v) ? v : 0; }
  function wordOf(v) { return typeof v === 'string' && /^[a-z_]{1,40}$/.test(v) ? v : ''; }
  function stampOf(v) { return typeof v === 'string' && /^\d{4}-\d\d-\d\d[T ][\d:.]{4,18}(?:Z|\+00:?00)?$/.test(v) ? v : ''; }

  // /fw/stats -> {at, f: {factionId: [systems, pilots, kills yesterday, kills last week, VP yesterday, VP last week]}}
  function fwStatsOf(r) {
    if (!r || !Array.isArray(r.body)) return null;
    var f = {};
    r.body.forEach(function (o) {
      var k = o.kills || {}, v = o.victory_points || {};
      if (+o.faction_id > 0) f[+o.faction_id] = [o.systems_controlled, o.pilots, k.yesterday, k.last_week, v.yesterday, v.last_week].map(numOf);
    });
    return { at: r.at || '', f: f };
  }

  /* /fw/leaderboards/corporations -> {at, c: [[corporationId, name, factionId|0]], ky / kw / vy / vw: [[cIdx, amount]]}
     (kills and victory points, yesterday and last week, top 10 each); names and factions from /corporations/{id},
     kept from the previous snapshot for corporations already known */
  async function fwBoard(r, prev, get) {
    if (!r || !r.body || !r.body.kills) return null;
    var known = {}, unresolved = false;
    ((prev && prev.c) || []).forEach(function (c) {
      if (c[1] === String(c[0])) unresolved = true;
      else known[c[0]] = c;
    });
    if (!unresolved && prev && prev.at && prev.at === r.at) return prev;
    var lists = { ky: r.body.kills.yesterday, kw: r.body.kills.last_week, vy: (r.body.victory_points || {}).yesterday, vw: (r.body.victory_points || {}).last_week };
    var ids = {};
    Object.keys(lists).forEach(function (k) { (lists[k] || []).forEach(function (x) { if (x && +x.corporation_id > 0) ids[+x.corporation_id] = 1; }); });
    var all = Object.keys(ids).map(Number);
    await Promise.all(all.filter(function (id) { return !known[id]; }).map(function (id) {
      return get(ESI + '/corporations/' + id + Q).then(function (c) { known[id] = [id, String(c.name || id), numOf(c.enlisted_faction_id || c.faction_id)]; },
        function () { known[id] = [id, String(id), 0]; });
    }));
    var c = all.map(function (id) { return known[id]; }), ci = {};
    c.forEach(function (x, i) { ci[x[0]] = i; });
    var out = { at: r.at || '', c: c };
    Object.keys(lists).forEach(function (k) {
      out[k] = (lists[k] || []).filter(function (x) { return x && ci[x.corporation_id] != null; }).slice(0, 10)
        .map(function (x) { return [ci[x.corporation_id], numOf(x.amount)]; });
    });
    return out;
  }

  /* insurgency campaigns -> {at, list: [[campaignId, pirateFactionId, state (INS_STATE, -1 unknown), start, end|'',
     origin systemId (the pirate FOB), corruption threshold, suppression threshold,
     [[systemId, corruption %, corruption stage 0-5, suppression %, suppression stage 0-5], ...]]]} */
  function insOf(r) {
    if (!r || !Array.isArray(r.body)) return null;
    var iso = function (s) { s = String(s || ''); return /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s) ? s.slice(0, 19) + 'Z' : ''; };
    var list = r.body.filter(function (c) { return c && Array.isArray(c.insurgencies); }).map(function (c) {
      return [+c.campaignId || 0, +c.pirateFactionId || 0, INS_STATE[c.state] != null ? INS_STATE[c.state] : -1, iso(c.startDateTime), iso(c.endDateTime),
        (c.originSolarSystem && +c.originSolarSystem.id) || 0, +c.corruptionThresHold || 0, +c.suppressionThresHold || 0,
        c.insurgencies.filter(function (x) { return x && x.solarSystem && +x.solarSystem.id; }).map(function (x) {
          return [+x.solarSystem.id, Math.round(10 * (+x.corruptionPercentage || 0)) / 10, +x.corruptionState || 0,
            Math.round(10 * (+x.suppressionPercentage || 0)) / 10, +x.suppressionState || 0];
        })];
    });
    return { at: new Date(r.got || Date.now()).toISOString().replace(/\.\d+Z$/, 'Z'), list: list };
  }

  /* M = WC_MAP, prev = the WC_LIVE being replaced.
     opts: headers, fetch, revalidate, killers ({k, kc, kr, ka, co, meta} or null), onStep('esi' | 'names'),
     skip {fw, scout, coal, inc}: parts the viewer has hidden; their previous values are kept and nothing is requested. */
  // Sansha incursions (ESI /incursions): [staging, [infested systems], state, influence 0..1, boss 0|1, faction, constellation]
  function incOf(r, kept) {
    if (!r || !Array.isArray(r.body)) return null;
    return {
      at: r.at || new Date(r.got || Date.now()).toISOString().replace(/\.\d+Z$/, 'Z'),
      list: r.body.filter(function (c) { return c && kept[c.staging_solar_system_id]; }).map(function (c) {
        return [c.staging_solar_system_id, (c.infested_solar_systems || []).filter(function (i) { return kept[i]; }).map(Number), wordOf(c.state),
          Math.round((+c.influence || 0) * 1000) / 1000, c.has_boss ? 1 : 0, numOf(c.faction_id), numOf(c.constellation_id)];
      })
    };
  }

  async function buildLive(M, prev, opts) {
    opts = opts || {};
    prev = prev || {};
    var hdr = opts.headers || {}, step = opts.onStep || function () {}, skip = opts.skip || {};
    var get = function (url, o) { o = o || {}; o.headers = hdr; o.fetch = opts.fetch; o.revalidate = !!opts.revalidate; return getJson(url, o); };
    var kept = {};
    M.s.forEach(function (s) { kept[s[0]] = true; });

    // Keep each independent observation when a sibling endpoint is unavailable.
    // A successful empty list clears the layer. A missing or malformed one does not.
    var errors = {};
    function core(key, path, id, valid) {
      var url = ESI + path + Q;
      var disk = net && net.recent && !opts.fetch && !Object.keys(hdr).length;
      var slot = JSON.stringify([url, hdr]);
      async function load() {
        if (disk && !memo[slot] && !retryAt.has(slot)) {
          var saved = await net.recent(key, MAX_FRESH);
          var before = prev[{sov:'sovAt', camp:'campAt', fw:'fwAt', kills:'hAt', jumps:'jumpAt'}[key]];
          if (saved && saved.source === url && (!before || Date.parse(saved.at) >= Date.parse(before))) {
            // Never displace a request completed while IndexedDB was reading.
            if (!memo[slot]) memo[slot] = Object.assign({}, saved, {saved:true, h:{}});
          }
        }
        return get(url, { withTime: true });
      }
      return load().then(function (r) {
        var rows = key === 'sov' ? r.body && r.body.solar_systems : r.body;
        if (!Array.isArray(rows) || !rows.every(function (x) {
          return x && Number.isSafeInteger(x[id]) && x[id] > 0 && (!valid || valid(x));
        })) throw new Error('Invalid ESI response for ' + path);
        if ((key === 'kills' || key === 'jumps') && Date.now() - Date.parse(r.at) > 3 * 3600000) {
          errors[key] = true;   // keep the counts, but do not call a frozen hour live
          var before = key === 'kills' || prev.jumpAt == null ? prev.hAt : prev.jumpAt;
          if (Date.parse(before) > Date.parse(r.at)) return null;
        }
        // Persist only validated public responses within the provider's original expiry.
        var entry = disk && memo[slot];
        if (!errors[key] && entry && entry.body === r.body && entry.until > Date.now() &&
            !entry.saved && !/private/i.test(entry.h['cache-control'] || '')) {
          entry.saved = true;
          net.saveReport(key, {body:r.body, got:r.got, until:entry.until, at:r.at, source:url});
        }
        return { body: rows, at: r.at };
      }).catch(function (e) { errors[key] = e; return null; });
    }
    function count(n) { return Number.isSafeInteger(n) && n >= 0; }
    step('esi');
    var res = await Promise.all([
      core('sov', '/sovereignty/systems', 'solar_system_id'),
      core('fw', '/fw/systems', 'solar_system_id', function (x) { return x.occupier_faction_id > 0; }),
      core('camp', '/sovereignty/campaigns', 'solar_system_id'),
      core('kills', '/universe/system_kills', 'system_id', function (x) {
        return [x.ship_kills, x.pod_kills, x.npc_kills].some(count) &&
          [x.ship_kills, x.pod_kills, x.npc_kills].every(function (v) { return v === undefined || count(v); });
      }),
      core('jumps', '/universe/system_jumps', 'system_id', function (x) { return count(x.ship_jumps); }),
      skip.scout ? null : get(EVESCOUT, { withTime: true }).catch(function () { return null; }),  // the map works without it
      skip.coal ? null : get(COALITIONS).catch(function () { return null; }),
      skip.fw ? null : get(ESI + '/fw/stats' + Q, { withTime: true }).catch(function () { return null; }),
      skip.fw ? null : get(ESI + '/fw/leaderboards/corporations' + Q, { withTime: true }).catch(function () { return null; }),
      // Older pages and shells omit ins. Hidden FW alone cannot rule out route avoidance.
      opts.fetch && !skip.ins ? get(INSURGENCY, { withTime: true }).catch(function () { return null; }) : null,
      skip.inc ? null : get(ESI + '/incursions' + Q, { withTime: true }).catch(function () { return null; })
    ]);
    // claim per system: {alliance: {alliance_id, sovereignty_hub, development, ...}} | {faction: {faction_id}} (format in build_map.py)
    if (res.slice(0, 5).every(function (x) { return !x; })) throw errors.sov;
    var claims = res[0] ? res[0].body : [], fw = res[1] ? res[1].body : [];
    var campaigns = res[2] ? res[2].body : [], kills = res[3], jumps = res[4];
    var scoutR = res[5], scout = scoutR && Array.isArray(scoutR.body) &&
      scoutR.body.every(function (w) { return w && typeof w.signature_type === 'string'; }) ? scoutR.body : null;
    var fwStats = fwStatsOf(res[7]) || prev.fws || null;
    var fwLb = (await fwBoard(res[8], prev.fwlb, get)) || prev.fwlb || null;
    var ins = insOf(res[9]) || prev.ins || null;
    var inc = incOf(res[10], kept) || prev.inc || null;
    var cl = prev.cl || null, newCl = res[6];
    if (newCl && Array.isArray(newCl.coalitions) && (!cl || String(newCl.updated || '') >= String(cl.updated || ''))) cl = newCl;

    var hour = {};
    if (kills) kills.body.forEach(function (o) {
      if (kept[o.system_id]) hour[o.system_id] = [o.ship_kills || 0, o.pod_kills || 0, o.npc_kills || 0, 0];
    });
    if (jumps) jumps.body.forEach(function (o) {
      if (!kept[o.system_id]) return;
      (hour[o.system_id] = hour[o.system_id] || [0, 0, 0, 0])[3] = o.ship_jumps || 0;
    });

    if (!kills || !jumps) Object.keys(prev.h || {}).forEach(function (id) {
      if (!kept[id]) return;
      var old = prev.h[id], row = hour[id] = hour[id] || [0, 0, 0, 0];
      if (!kills) { row[0] = old[0]; row[1] = old[1]; row[2] = old[2]; }
      if (!jumps) row[3] = old[3];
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
    // Alliance positions are local to each snapshot. Resolve retained owners and
    // defenders to stable IDs before sorting the new list, then re-index below.
    function oldAlliance(i) {
      var a = prev.a && prev.a[i];
      if (a) ids[a[0]] = true;
      return a && a[0];
    }
    var retained = [];
    if (!res[0]) Object.keys(prev.sov || {}).forEach(function (id) {
      if (kept[id]) retained.push([id, oldAlliance(prev.sov[id][0])]);
    });
    if (!res[2]) campaigns = (prev.camp || []).map(function (c) {
      return { solar_system_id: c[0], event_type: c[1], defender_id: oldAlliance(c[2]),
        start_time: c[3], defender_score: c[4], attackers_score: c[5] };
    });
    claims.forEach(function (o) { var al = o.claim && o.claim.alliance; if (al && +al.alliance_id > 0 && kept[o.solar_system_id]) ids[+al.alliance_id] = true; });
    campaigns.forEach(function (c) { if (+c.defender_id > 0) ids[+c.defender_id] = true; });
    Object.keys(kaById).forEach(function (a) { if (kaById[a][1] >= 50) ids[a] = true; });
    coP.forEach(function (p) { ids[p[0]] = true; ids[p[1]] = true; });
    var allyIds = Object.keys(ids).map(Number).sort(function (a, b) { return a - b; });

    step('names');
    var names = {};
    (prev.a || []).forEach(function (a) { if (a[1] !== String(a[0])) names[a[0]] = a[1]; });
    var unknown = allyIds.filter(function (a) { return !names[a]; });
    for (var n = 0; n < unknown.length; n += 900) {
      var got = await get(ESI + '/universe/names' + Q, { body: unknown.slice(n, n + 900) }).catch(function () { return null; });
      if (Array.isArray(got)) got.forEach(function (x) { if (x && x.name) names[x.id] = String(x.name); });
    }
    if (unknown.some(function (id) { return !names[id]; })) errors.names = true;
    var alliances = allyIds.map(function (a) { return [a, names[a] || String(a)]; });
    var ai = {};
    alliances.forEach(function (a, i) { ai[a[0]] = i; });
    var an = alliances.map(function (a) { return coN[a[0]] || 0; });
    var co = coP.filter(function (p) { return ai[p[0]] != null && ai[p[1]] != null; })
      .map(function (p) { return [ai[p[0]], ai[p[1]], p[2], p[3]]; });

    var sov = {}, dev = {};
    retained.forEach(function (pair) {
      var id = pair[0], owner = pair[1];
      sov[id] = prev.sov[id].slice();
      sov[id][0] = owner != null && ai[owner] != null ? ai[owner] : -1;
      if (prev.dev && prev.dev[id]) dev[id] = prev.dev[id];
    });
    claims.forEach(function (o) {
      var s = o.solar_system_id, c = o.claim || {}, fa = c.faction;
      if (!kept[s] || !(c.alliance || fa)) return;
      var al = c.alliance || {}, hub = al.sovereignty_hub, d = al.development, w = (hub && hub.vulnerability_window) || {};
      var timed = w.start && w.end;  // a fresh hub has no window yet
      sov[s] = [al.alliance_id != null && ai[al.alliance_id] != null ? ai[al.alliance_id] : -1, numOf(fa && fa.faction_id),
        hub && d ? numOf(d.activity_defense_multiplier) : 0,
        timed ? minutesUTC(w.start) : -1, timed ? minutesUTC(w.end) : -1];
      if (d) dev[s] = [numOf(d.military_level), numOf(d.industrial_level), numOf(d.strategic_level),
        String(al.claimed_since || '').slice(0, 10), al.is_capital_system ? 1 : 0];
    });
    var whs = prev.wh && !scout ? prev.wh.list : [];
    if (scout) {
      whs = [];
      scout.forEach(function (w) {
        if (w.signature_type !== 'wormhole' || (w.out_system_name !== 'Thera' && w.out_system_name !== 'Turnur')) return;
        whs.push([w.out_system_name === 'Thera' ? 'thera' : 'turnur', kept[w.in_system_id] ? +w.in_system_id : 0, String(w.in_system_name || ''),
          String(w.in_system_class || ''), wordOf(w.max_ship_size) || 'medium', stampOf(w.expires_at), String(w.wh_type || ''), String(w.in_signature || ''), String(w.out_signature || '')]);
      });
    }

    var ka = {};
    Object.keys(kaById).forEach(function (a) { if (ai[a] != null) ka[ai[a]] = kaById[a]; });
    var fwOut = {}, fwx = {}, CONTEST = { uncontested: 0, contested: 1, vulnerable: 2, captured: 3 };
    fw.forEach(function (o) {
      if (!kept[o.solar_system_id]) return;
      fwOut[o.solar_system_id] = +o.occupier_faction_id;
      var th = numOf(o.victory_points_threshold);
      fwx[o.solar_system_id] = [+o.occupier_faction_id, numOf(o.owner_faction_id), CONTEST[o.contested] || 0,
        th ? Math.round(100 * numOf(o.victory_points) / th) : 0, th ? Math.round(10000 * numOf(o.victory_points) / th) : 0];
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
      sovAt: res[0] ? res[0].at || '' : prev.sovAt || '',
      campAt: res[2] ? res[2].at || '' : prev.campAt || '',
      sov: sov,
      dev: dev,
      partial: ['sov', 'fw', 'camp', 'kills', 'jumps', 'names'].filter(function (k) { return !!errors[k]; }),
      fw: res[1] ? fwOut : prev.fw || {},
      fwx: res[1] ? fwx : prev.fwx || {},
      fwAt: res[1] ? res[1].at || '' : prev.fwAt || '',
      fws: fwStats,
      fwlb: fwLb,
      ins: ins,
      inc: inc,
      k: K ? K.k : prev.k || {},
      lz: K ? K.lz || {} : prev.lz || {},
      lzd: K ? K.lzd || null : prev.lzd || null,
      cb: K && K.cb ? K.cb : prev.cb || {},
      kc: K ? K.kc : prev.kc || {},
      kr: K ? K.kr : prev.kr || {},
      ka: ka,
      bm: prev.bm || [],
      wh: { live: !!scout, at: scout ? new Date(scoutR.got).toISOString().replace(/\.\d+Z$/, 'Z') : (prev.wh && prev.wh.at) || '', list: whs },
      camp: campaigns.filter(function (c) { return kept[c.solar_system_id]; }).map(function (c) {
        return [c.solar_system_id, wordOf(c.event_type), c.defender_id != null && ai[c.defender_id] != null ? ai[c.defender_id] : -1,
          stampOf(c.start_time), numOf(c.defender_score), numOf(c.attackers_score)];
      }),
      h: hOut,
      hAt: kills ? kills.at : prev.hAt || '',
      jumpAt: jumps ? jumps.at : prev.jumpAt != null ? prev.jumpAt : prev.hAt || ''
    };
  }

  return { buildLive: buildLive, incOf: incOf, getJson: getJson, clearCache: clearCache, REPO: REPO, NOTICE: NOTICE };
});
