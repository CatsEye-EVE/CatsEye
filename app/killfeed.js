/* Live killmails from zKillboard's R2Z2 feed (r2z2.zkillboard.com/ephemeral/<sequence>.json), kept as gate kills
   of the last hour in the systems the caller accepts. Feed rules: walk forward until a 404, then wait at least
   6 s; at most 15 requests a second per IP. Here: at most 2 a second (a PC, the app and a phone can share one IP),
   the past hour filled newest first, and one tab at a time (a lease in localStorage; other tabs read the shared copy).
   Any error stops all requests until the wait is over; repeated network errors (a block without CORS headers looks
   like one) double the wait up to 15 min. Waits get up to 40% random extra and the first start up to 1.5 s, so pages
   behind one IP (home Wi-Fi, carrier NAT) do not retry together; each 429 within 15 min halves the pace again.
   Row: [sequence, killmail id, time ms, system id, stargate id, x, y, z (m, null when unknown),
         attacker character ids (up to 40), flags (1 = an interdictor or heavy interdictor attacked, 2 = pod,
         4 = an attacker's weapon was a smartbomb)].
   Highsec row (keepHs systems, any location): [sequence, killmail id, time ms, system id, location id,
         victim ship type id, total value ISK, character ids (up to 40), flags (1 = zKillboard 'ganked' label,
         4 = a CONCORD kill: the ids are the victim's)]; ganks() picks the ganks out of them.
   Militia row (keepFw systems, any location): [sequence, killmail id, time ms, system id, victim's militia factionId|0,
         attackers' militia factionIds (sorted), victim ship type id, total value ISK]; a player on either side
         enlisted with an empire or pirate militia (killmail faction_id).
   Kill row (every player kill, any system, newest AK_MAX; the last hour plus older kills chained into it, see keepRows): [sequence, killmail id, time ms, system id,
         victim ship type id, total value ISK, victim [character, corporation, alliance] (0 when none),
         player attackers (count), attackers [[character, corporation, alliance, ship type], ...] (final blow first,
         then by damage, up to ATT_MAX), groups [[alliance or corporation id, attackers], ...] (largest first,
         up to GRP_MAX), flags (1 = zKillboard 'solo', 2 = pod, 4 = CONCORD on the killmail),
         killmail hash ('' in rows kept before 3.15.10), dropped value ISK, zKillboard location id]. With the hash a fight
         report reads each killmail from ESI and asks zKillboard nothing.
   Follow hit (opt.watch() ids, kept FOLLOW_MS; every attacker is checked, not only the kept ones):
         [killmail id, time ms, system id, watched id, role (1 = attacker, 2 = victim), how many of the watched
         id's pilots on the killmail, victim ship type id, total value ISK].
   A hidden tab stops reading unless opt.background() is true (bookmark alerts); browsers then slow its timers.
   The caller can lengthen the head wait (opt.wait) and stop the feed while nobody is using the page.
   Stored as wcmap:kf {v, rows, gk, fw, ak, fh, done: [[from, to, uploaded ms of from], ...], at, headAt, checkedAt, checkedSeq, syncing, err, until};
   lease wcmap:kfLease {id, until, headRetry, retry, err}. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCFeed = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var BASE = 'https://r2z2.zkillboard.com/ephemeral/';
  var KEEP_MS = 3600000;        // kills kept
  var FILL_MS = KEEP_MS + 300000;  // the past is filled back to this upload age
  var STEP = 500;               // ms between request starts: 2 a second
  var PAR = 2;                  // requests in flight
  var WAIT = 8000;              // after a 404 at the head (feed rule: at least 6 s)
  var RETRY = 30000;            // after a network error, doubled per error in a row
  var BLOCKED = 3600000;        // after a 403 (the feed bans an address for an hour)
  var SLOW = 120000;            // after a 429 without Retry-After, doubled per 429 in a row
  var SLOW_MAX = 1800000;
  var EASY_MS = 900000;         // after a 429 the reading runs at a third of the pace this long, half that again per 429 in it
  var EASY_SLOW_MAX = 12;       // slowest pace after 429s: one request every 12 steps
  var JITTER = 0.4;             // waits after an error are stretched by up to this share, so pages behind one IP do not retry together
  var START_SPREAD = 1500;      // first start delayed by up to this, for pages opened at the same moment behind one IP
  var BACK_MAX = 2500;          // files filled into the past per start
  var MISS_MAX = 25;            // 404s in a row going back = files already expired
  var LEASE_MS = 15000;
  var SAVE_MS = 30000;          // the shared copy (wcmap:kf) is written at most this often while reading
  var RESUME_MS = 180000;       // hidden longer than this: start again from the newest
  var BUBBLERS = { 22456: 1, 22464: 1, 22452: 1, 22460: 1, 12013: 1, 11995: 1, 12017: 1, 12021: 1 };
  var PODS = { 670: 1, 33328: 1 };
  // every type in the Smart Bomb group (72), from ESI /universe/groups/72/ (2026-12-20); a gate kill by one of these
  // is a smartbomb camp, which kills pods and shuttles before they can warp
  var SMARTBOMBS = {};
  [1547,1549,1551,1553,1557,1559,1563,1565,3897,3899,3901,3903,3907,3909,3913,3915,3937,3939,3941,3943,3947,3949,3953,3955,3977,3979,3981,3983,3987,3989,3993,3995,9668,9670,9678,9680,9702,9706,9728,9734,9744,9750,9762,9772,9784,9790,9800,9808,14188,14190,14192,14194,14196,14198,14200,14202,14204,14206,14208,14210,14212,14214,14218,14220,14222,14224,14226,14228,14544,14546,14548,14550,14692,14694,14696,14698,14784,14786,14788,14790,14792,14794,14796,14798,15152,15154,15156,15158,15405,15925,15927,15929,15931,15933,15935,15937,15939,15941,15943,15945,15947,15949,15951,15953,15955,15957,15959,15961,15963,21532,21534,21536,21538,23864,23866,23868,28545,28550,28557,84434,84435,84436,84437,84438,84439,84440,84441,84442,84443,84444,84445,84495,84496,84497,84498,84499,84500,84740].forEach(function (id) { SMARTBOMBS[id] = 1; });
  var CONCORD = 1000125;        // corporation id
  var GANK_PAIR_MS = 300000;    // a CONCORD kill this close to a kill in the same system pairs with it
  var MILITIA = { 500001: 1, 500002: 1, 500003: 1, 500004: 1, 500010: 1, 500011: 1 };   // four empires, Guristas, Angel Cartel
  var STORE_V = 2;
  var ATT_MAX = 8, GRP_MAX = 10, AK_MAX = 3000;
  var FOLLOW_MS = 24 * 3600000;
  var CHAIN_GAP = 10 * 60000;   // kills this close in one system make one fight (WCWar GAP)
  var HOLD_MS = 6 * 3600000;    // a fight still going on keeps its kills back to this age

  // one R2Z2 file to a row, or null when it is not a player kill at a stargate in a kept system
  function row(d, keep) {
    var e = d && d.esi, z = d && d.zkb;
    if (!e || !z || z.npc) return null;
    var loc = z.locationID;
    if (!(loc >= 50000000 && loc < 60000000) || !keep(e.solar_system_id)) return null;
    var v = e.victim || {}, p = v.position, att = [], fl = 0;
    (e.attackers || []).forEach(function (a) {
      if (a.character_id && att.length < 40) att.push(a.character_id);
      if (BUBBLERS[a.ship_type_id]) fl |= 1;
      if (SMARTBOMBS[a.weapon_type_id]) fl |= 4;
    });
    if (PODS[v.ship_type_id]) fl |= 2;
    return [d.sequence_id, d.killmail_id, Date.parse(e.killmail_time) || 0, e.solar_system_id, loc,
      p ? Math.round(p.x) : null, p ? Math.round(p.y) : null, p ? Math.round(p.z) : null, att, fl];
  }

  // one R2Z2 file to a highsec row, or null
  function hsRow(d, keepHs) {
    var e = d && d.esi, z = d && d.zkb;
    if (!e || !z || z.npc || !keepHs || !keepHs(e.solar_system_id)) return null;
    var v = e.victim || {}, ids = [], fl = (z.labels || []).indexOf('ganked') >= 0 ? 1 : 0;
    (e.attackers || []).forEach(function (a) {
      if (a.corporation_id === CONCORD) fl |= 4;
      if (a.character_id && ids.length < 40) ids.push(a.character_id);
    });
    if (fl & 4) { if (!v.character_id) return null; ids = [v.character_id]; }
    return [d.sequence_id, d.killmail_id, Date.parse(e.killmail_time) || 0, e.solar_system_id, z.locationID || 0,
      v.ship_type_id || 0, Math.round(+z.totalValue || 0), ids, fl];
  }
  // one R2Z2 file to a militia row, or null
  function fwRow(d, keepFw) {
    var e = d && d.esi, z = d && d.zkb;
    if (!e || !z || z.npc || !keepFw || !keepFw(e.solar_system_id)) return null;
    var v = e.victim || {}, vf = v.character_id && MILITIA[v.faction_id] ? v.faction_id : 0, af = [];
    (e.attackers || []).forEach(function (a) { if (a.character_id && MILITIA[a.faction_id] && af.indexOf(a.faction_id) < 0) af.push(a.faction_id); });
    if (!vf && !af.length) return null;
    return [d.sequence_id, d.killmail_id, Date.parse(e.killmail_time) || 0, e.solar_system_id, vf, af.sort(), v.ship_type_id || 0,
      Math.round(+z.totalValue || 0)];
  }
  function rank(e) {   // player attackers, final blow first, then by damage
    return (e.attackers || []).filter(function (a) { return a.character_id; })
      .sort(function (a, b) { return (b.final_blow ? 1 : 0) - (a.final_blow ? 1 : 0) || (b.damage_done || 0) - (a.damage_done || 0); });
  }
  // one R2Z2 file to a kill row, or null for NPC kills
  function akRow(d) {
    var e = d && d.esi, z = d && d.zkb;
    if (!e || !z || z.npc || !e.solar_system_id) return null;
    var v = e.victim || {}, pl = rank(e), grp = {}, labels = z.labels || [];
    var cc = (e.attackers || []).some(function (a) { return a.corporation_id === CONCORD; });
    pl.forEach(function (a) { var g = a.alliance_id || a.corporation_id || 0; if (g) grp[g] = (grp[g] || 0) + 1; });
    var groups = Object.keys(grp).map(function (g) { return [+g, grp[g]]; }).sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    return [d.sequence_id, d.killmail_id, Date.parse(e.killmail_time) || 0, e.solar_system_id, v.ship_type_id || 0,
      Math.round(+z.totalValue || 0), [v.character_id || 0, v.corporation_id || 0, v.alliance_id || 0], pl.length,
      pl.slice(0, ATT_MAX).map(function (a) { return [a.character_id, a.corporation_id || 0, a.alliance_id || 0, a.ship_type_id || 0]; }),
      groups.slice(0, GRP_MAX), (z.solo || labels.indexOf('solo') >= 0 ? 1 : 0) | (PODS[v.ship_type_id] ? 2 : 0) | (cc ? 4 : 0),
      String(z.hash || d.hash || ''), Math.round(+z.droppedValue || 0), +z.locationID || 0];
  }
  // follow hits of one R2Z2 file: watched = {id: 1} (characters, corporations, alliances)
  function followHits(d, watched) {
    var e = d && d.esi, z = d && d.zkb, out = [];
    if (!e || !z || z.npc || !watched) return out;
    var v = e.victim || {}, t = Date.parse(e.killmail_time) || 0, att = {}, vic = {};
    [v.character_id, v.corporation_id, v.alliance_id].forEach(function (id) { if (id && watched[id]) vic[id] = 1; });
    (e.attackers || []).forEach(function (a) {
      if (!a.character_id) return;
      [a.character_id, a.corporation_id, a.alliance_id].forEach(function (id) { if (id && watched[id]) att[id] = (att[id] || 0) + 1; });
    });
    var base = function (id, role, n) { return [d.killmail_id, t, e.solar_system_id, id, role, n, v.ship_type_id || 0, Math.round(+z.totalValue || 0)]; };
    Object.keys(vic).forEach(function (id) { out.push(base(+id, 2, 1)); });
    Object.keys(att).forEach(function (id) { out.push(base(+id, 1, att[id])); });
    return out;
  }
  /* ganks among highsec rows: zKillboard's label, or an attacker CONCORD killed in the same system within
     GANK_PAIR_MS (the label can come after the feed file) */
  function gankRows(gk) {
    var lost = {};
    gk.forEach(function (r) { if (r[8] & 4) (lost[r[7][0]] = lost[r[7][0]] || []).push(r); });
    return gk.filter(function (r) {
      if (r[8] & 4) return false;
      if (r[8] & 1) return true;
      return r[7].some(function (c) {
        return (lost[c] || []).some(function (x) { return x[3] === r[3] && Math.abs(x[2] - r[2]) <= GANK_PAIR_MS; });
      });
    });
  }

  // processed sequences as merged ranges [from, to, uploaded ms of from], highest first
  function addDone(done, seq, at) {
    var i, r;
    for (i = 0; i < done.length; i++) {
      r = done[i];
      if (seq >= r[0] && seq <= r[1]) return done;
      if (seq === r[1] + 1) { r[1] = seq; break; }
      if (seq === r[0] - 1) { r[0] = seq; r[2] = at; break; }
    }
    if (i === done.length) done.push([seq, seq, at]);
    done.sort(function (a, b) { return b[1] - a[1]; });
    for (i = 0; i + 1 < done.length; i++) {   // merge neighbours
      var hi = done[i], lo = done[i + 1];
      if (lo[1] >= hi[0] - 1) { hi[0] = Math.min(hi[0], lo[0]); if (lo[0] <= hi[0]) hi[2] = lo[2]; done.splice(i + 1, 1); i--; }
    }
    if (done.length > 6) done.length = 6;
    return done;
  }
  // what is still missing below top, newest first: [{hi, lo, until}]
  function gapsBelow(done, top, floorAt) {
    var out = [], cur = top;
    for (var i = 0; i < done.length; i++) {
      var r = done[i];
      if (r[1] < cur) out.push({ hi: cur, lo: r[1] + 1, until: 0 });
      cur = Math.min(cur, r[0] - 1);
      if (r[2] && r[2] < floorAt) return out;
    }
    out.push({ hi: cur, lo: 1, until: floorAt });
    return out;
  }

  var o = null, st = null, me = Math.random().toString(36).slice(2, 12);
  var generation = 0, suspended = false, pending = new Set(), claiming = false;
  var on = false, leader = false, inflight = 0, lastStart = 0, timer = 0, leaseTimer = 0, saveTimer = 0, bootTimer = 0;
  var fwd = 0, fwdBusy = false, fwdAt = 0, gaps = [], backCount = 0, misses = 0, pausedAt = 0, booting = false, fails = 0, busyN = 0, easyUntil = 0, easySlow = 3;

  function now() { return o && o.now ? o.now() : Date.now(); }
  function hidden() { return typeof document !== 'undefined' && document.hidden; }
  function paused() { return hidden() && !(o && o.background && o.background()); }
  function blank() { return { rows: [], ids: {}, gk: [], gids: {}, fw: [], fids: {}, ak: [], aids: {}, fh: [], hids: {}, done: [], at: 0, headAt: 0, checkedAt: 0, checkedSeq: 0, syncing: true, err: '', until: 0 }; }
  function hitKey(h) { return h[0] + ':' + h[3]; }
  function index(s) {
    s.ids = {}; s.rows.forEach(function (r) { s.ids[r[1]] = 1; });
    s.gids = {}; s.gk.forEach(function (r) { s.gids[r[1]] = 1; });
    s.fids = {}; s.fw.forEach(function (r) { s.fids[r[1]] = 1; });
    s.aids = {}; s.ak.forEach(function (r) { s.aids[r[1]] = 1; });
    s.hids = {}; s.fh.forEach(function (h) { s.hids[hitKey(h)] = 1; });
  }
  function fromStore() {
    var c = o.get('kf'), s = blank();
    if (!c || c.v !== STORE_V || !Array.isArray(c.rows) || !Array.isArray(c.done)) return s;
    s.rows = c.rows.filter(function (r) { return Array.isArray(r) && r.length === 10 && Array.isArray(r[8]); });
    s.rows.forEach(function (r) { s.ids[r[1]] = 1; });
    s.gk = (Array.isArray(c.gk) ? c.gk : []).filter(function (r) { return Array.isArray(r) && r.length === 9 && Array.isArray(r[7]); });
    s.gk.forEach(function (r) { s.gids[r[1]] = 1; });
    s.fw = (Array.isArray(c.fw) ? c.fw : []).filter(function (r) { return Array.isArray(r) && r.length === 8 && Array.isArray(r[5]); });
    s.fw.forEach(function (r) { s.fids[r[1]] = 1; });
    // 11 columns before killmail hashes, then hash, dropped value and location.
    // Reject malformed nested rows before passing them to battle analysis.
    s.ak = (Array.isArray(c.ak) ? c.ak : []).filter(function (r) {
      return Array.isArray(r) && r.length >= 11 && r.length <= 14 && Array.isArray(r[6]) &&
        Array.isArray(r[8]) && r[8].every(Array.isArray) && Array.isArray(r[9]) && r[9].every(Array.isArray);
    });
    s.ak.forEach(function (r) { s.aids[r[1]] = 1; });
    s.fh = (Array.isArray(c.fh) ? c.fh : []).filter(function (h) { return Array.isArray(h) && h.length === 8; });
    s.fh.forEach(function (h) { s.hids[hitKey(h)] = 1; });
    s.done = c.done.filter(function (r) { return Array.isArray(r) && r.length === 3; });
    s.headRetry = +c.headRetry || 0; s.at = +c.at || 0; s.headAt = +c.headAt || 0;
    // A legacy snapshot has no proof that the reader reached the head.
    if (Number.isSafeInteger(c.checkedSeq) && c.checkedSeq > 0 && c.checkedAt > 0 && c.checkedAt <= s.at) {
      s.checkedAt = +c.checkedAt; s.checkedSeq = c.checkedSeq; s.syncing = !!c.syncing;
    }
    s.filling = !!c.filling;
    s.err = typeof c.err === 'string' ? c.err : ''; s.until = +c.until || 0;
    return s;
  }
  function flush() {
    if (!saveTimer) return;
    clearTimeout(saveTimer); saveTimer = 0;
    var lease = o.get('kfLease');
    if (leader && lease && lease.id === me) o.set('kf', { v: STORE_V, filling: gaps.length > 0 || booting, rows: st.rows, gk: st.gk, fw: st.fw, ak: st.ak, fh: st.fh, done: st.done, headRetry: st.headRetry || 0, at: st.at, headAt: st.headAt, checkedAt: st.checkedAt, checkedSeq: st.checkedSeq, syncing: st.syncing, err: st.err, until: st.until });
  }
  // wcmap:kf grows to about 1 MB with an hour of kills, and writing it every 2 s came to about 15 MB a minute on disk;
  // other tabs read it through storage events, and the page writes it at once when it is hidden or closed
  function store() {
    if (!saveTimer) saveTimer = setTimeout(flush, SAVE_MS);
  }
  // The small lease also carries mandatory waits if a tab disappears before
  // the next large snapshot. Re-read it before issuing or accepting requests.
  function leaseValue(until) {
    return { id: me, until: until, headRetry: st.headRetry || 0, retry: st.until || 0, err: st.err || '' };
  }
  function current(turn) {
    if (!leader || turn !== generation) return false;
    var l = o.get('kfLease');
    if (!l || l.id === me) return true;   // storage may be unavailable
    release();
    return false;
  }
  function release() {
    if (!leader) return;
    flush();
    var lease = o.get('kfLease');
    leader = false; generation++;
    clearTimeout(timer); clearTimeout(bootTimer); timer = bootTimer = 0;
    fwd = inflight = 0; booting = fwdBusy = false; gaps = [];
    pending.forEach(function (cancel) { cancel(); });
    pending.clear();
    if (lease && lease.id === me) o.set('kfLease', leaseValue(0));
  }
  /* kill rows to keep: the last hour, plus older kills chained to it in their system with no lull over CHAIN_GAP,
     so a fight longer than an hour keeps its start; nothing older than HOLD_MS */
  function keepRows(list, cut, t) {
    var out = [], old = [], edge = {};
    list.forEach(function (r) {
      if (r[2] >= cut) { out.push(r); if (!(edge[r[3]] <= r[2])) edge[r[3]] = r[2]; }
      else if (r[2] >= t - HOLD_MS) old.push(r);
    });
    old.sort(function (a, b) { return b[2] - a[2]; }).forEach(function (r) {
      var e = edge[r[3]];
      if (e != null && e - r[2] <= CHAIN_GAP) { out.push(r); edge[r[3]] = r[2]; }
    });
    return out;
  }
  function oldest(list, k) { var m = Infinity; for (var i = 0; i < list.length; i++) if (list[i][k] < m) m = list[i][k]; return m; }
  function freshRows() {
    if (st && !(now() <= st.pruneAt)) prune();
  }
  function prune() {
    var t = now(), cut = t - KEEP_MS, n = st.rows.length, g = st.gk.length, f = st.fw.length, a = st.ak.length, h = st.fh.length;
    st.rows = st.rows.filter(function (r) { return r[2] >= cut; });
    if (st.rows.length !== n) { st.ids = {}; st.rows.forEach(function (r) { st.ids[r[1]] = 1; }); }
    st.gk = st.gk.filter(function (r) { return r[2] >= cut - GANK_PAIR_MS; });
    if (st.gk.length !== g) { st.gids = {}; st.gk.forEach(function (r) { st.gids[r[1]] = 1; }); }
    st.fw = st.fw.filter(function (r) { return r[2] >= cut; });
    if (st.fw.length !== f) { st.fids = {}; st.fw.forEach(function (r) { st.fids[r[1]] = 1; }); }
    if (a > AK_MAX || (a && oldest(st.ak, 2) < cut)) {
      st.ak = keepRows(st.ak, cut, t);
      if (st.ak.length > AK_MAX) st.ak = st.ak.sort(function (p, q) { return q[2] - p[2]; }).slice(0, AK_MAX);
      if (st.ak.length !== a) { st.aids = {}; st.ak.forEach(function (r) { st.aids[r[1]] = 1; }); }
    }
    var fcut = t - FOLLOW_MS;
    if (h && oldest(st.fh, 1) < fcut) { st.fh = st.fh.filter(function (x) { return x[1] >= fcut; }); st.hids = {}; st.fh.forEach(function (x) { st.hids[hitKey(x)] = 1; }); }
    // An older chain can change when another kill crosses the hour or its oldest hits six hours.
    st.pruneAt = Math.min(oldest(st.rows, 2) + KEEP_MS, oldest(st.gk, 2) + KEEP_MS + GANK_PAIR_MS,
      oldest(st.fw, 2) + KEEP_MS, oldest(st.fh, 1) + FOLLOW_MS);
    st.ak.forEach(function (r) { st.pruneAt = Math.min(st.pruneAt, r[2] + (r[2] >= cut ? KEEP_MS : HOLD_MS)); });
    if (st.ak.length !== a || st.fh.length !== h) st.trails = null;
    return st.rows.length !== n || st.gk.length !== g || st.fw.length !== f || st.ak.length !== a || st.fh.length !== h;
  }
  function changed() { prune(); store(); if (o.onChange) o.onChange(); }

  function take(seq, d) {
    var up = (+d.uploaded_at || 0) * 1000, r = row(d, o.keep), h = hsRow(d, o.keepHs), m = fwRow(d, o.keepFw), cut = now() - KEEP_MS, hit = false;
    addDone(st.done, seq, up);
    st.headAt = Math.max(st.headAt, up);
    if (r && !st.ids[r[1]] && r[2] >= cut) { st.ids[r[1]] = 1; st.rows.push(r); hit = true; }
    if (h && !st.gids[h[1]] && h[2] >= cut - GANK_PAIR_MS) { st.gids[h[1]] = 1; st.gk.push(h); hit = true; }
    if (m && !st.fids[m[1]] && m[2] >= cut) { st.fids[m[1]] = 1; st.fw.push(m); hit = true; }
    var k = o.all && o.all() ? akRow(d) : null;
    if (k && !st.aids[k[1]] && k[2] >= now() - HOLD_MS) { st.aids[k[1]] = 1; st.ak.push(k); st.trails = null; hit = true; }
    var w = o.watch ? o.watch() : null;
    if (w) followHits(d, w).forEach(function (x) {
      if (st.hids[hitKey(x)] || x[1] < now() - FOLLOW_MS) return;
      st.hids[hitKey(x)] = 1; st.fh.push(x); st.trails = null; hit = true;
    });
    return hit;
  }

  function retryAfter(r) {   // Retry-After in ms, 0 when absent
    var v = r.headers && r.headers.get && r.headers.get('Retry-After');
    if (!v) return 0;
    var ms = /^\d+$/.test(v) ? Number(v) * 1000 : Date.parse(v) - now();
    return isFinite(ms) && ms > 0 ? ms : 0;
  }
  function spread(ms) { return Math.round(ms * (1 + Math.random() * JITTER)); }
  // a 429: wait as told, else SLOW doubled per 429 in a row; read slower for EASY_MS afterwards.
  // Requests still in flight when the first 429 arrives count as the same one.
  function busy(after) {
    if (st.err === 'busy' && st.until > now()) {
      if (after && now() + after > st.until) halt(after, 'busy');
      return;
    }
    busyN++;
    easySlow = now() < easyUntil ? Math.min(EASY_SLOW_MAX, easySlow * 2) : 3;
    easyUntil = now() + EASY_MS;
    halt(spread(after || Math.min(SLOW_MAX, SLOW * Math.pow(2, busyN - 1))), 'busy');
  }
  // Keep the timeout running while JSON is being read. A stalled body used to
  // hold booting or a forward slot indefinitely, even after the tab reopened.
  function readFile(name) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, timer;
    var cancel;
    var deadline = new Promise(function (_, reject) {
      cancel = function () {
        clearTimeout(timer);
        reject(new Error('feed stopped or timed out'));
        if (ctl) ctl.abort();
      };
      pending.add(cancel);
      timer = setTimeout(cancel, 20000);
    });
    var read = Promise.resolve().then(function () {
      if (!pending.has(cancel)) throw new Error('feed stopped');
      return (o.fetch || fetch)(BASE + name + '.json', ctl ? { signal: ctl.signal } : {});
    }).then(function (r) {
      if (!r.ok) return { status: r.status || 502, after: retryAfter(r) };
      return r.json().then(function (d) { return { d: d }; });
    });
    return Promise.race([read, deadline]).finally(function () { pending.delete(cancel); clearTimeout(timer); });
  }
  function get(seq) {
    return readFile(seq).then(function (res) {
      if (res.status === 404) return { miss: true };
      if (res.status) return res;
      var d = res.d, e = d && d.esi;
      if (!e || +d.sequence_id !== seq || !(d.killmail_id > 0) || !(d.uploaded_at > 0) ||
          !isFinite(Date.parse(e.killmail_time)) || (e.attackers != null &&
          (!Array.isArray(e.attackers) || e.attackers.some(function (a) { return !a || typeof a !== 'object'; })))) return { status: 502 };
      return res;
    });
  }
  function handleError(res) {
    if (res.status === 403) halt(BLOCKED, 'blocked');
    else if (res.status === 429 || (res.status === 503 && res.after)) busy(res.after);
    else fail();
  }
  // no requests until now + ms, then start again from the newest (boot)
  function halt(ms, err) {
    var t = now();
    if (st.until > t + ms) return;
    st.syncing = true; st.err = err; st.until = t + ms;
    o.set('kfLease', leaseValue(t + LEASE_MS));
    fwd = 0; fwdAt = st.until; gaps = [];
    clearTimeout(bootTimer); bootTimer = setTimeout(boot, Math.min(ms + 50, 2147483647));
    store();   // the lease already carries the wait; keep the large snapshot batched
    if (o.onChange) o.onChange();
  }
  function fail() {
    if (st.until > now()) return;   // already waiting
    fails++;
    halt(spread(Math.min(BLOCKED, RETRY * Math.pow(2, fails - 1))), 'offline');
  }
  function nextJob() {
    if (st.until > now()) return null;
    if (!fwdBusy && now() >= fwdAt && fwd) { fwdBusy = true; return { seq: fwd, up: true }; }
    while (gaps.length) {
      var g = gaps[0];
      if (g.next == null) g.next = g.hi;
      if (g.next < g.lo || backCount >= BACK_MAX) { gaps.shift(); continue; }
      backCount++;
      return { seq: g.next--, g: g };
    }
    return null;
  }
  function headWait() { var w = typeof o.wait === 'function' ? o.wait() : o.wait; return w || WAIT; }
  function pump() {
    clearTimeout(timer); timer = 0;
    if (!on || !leader || paused() || suspended) return;
    while (inflight < PAR) {
      var wait = lastStart + (o.step || STEP) * (now() < easyUntil ? easySlow : 1) - now();
      if (wait > 0) { timer = setTimeout(pump, wait); return; }
      if (!current(generation)) return;
      var job = nextJob();
      if (!job) {
        if (!fwdBusy && fwdAt > now()) timer = setTimeout(pump, Math.min(fwdAt - now() + 5, 2147483647));
        return;
      }
      lastStart = now(); inflight++;
      run(job);
    }
  }
  function run(job) {
    var snapshot = st, turn = generation;
    get(job.seq).then(function (res) {
      if (!current(turn) || snapshot !== st) return;
      if (res.status) return handleError(res);
      st.at = now();
      // An older file finishing after a halt must not certify recovery.
      if (job.up && fwd && !(st.until > st.at)) { st.err = ''; st.until = 0; fails = 0; busyN = 0; }
      if (job.up) {
        if (res.miss) {
          var resumed = st.syncing;
          if (fwd) {
            st.checkedAt = st.at; st.checkedSeq = job.seq - 1; st.syncing = false;
          }
          st.headRetry = now() + 6000;
          o.set('kfLease', leaseValue(now() + LEASE_MS));
          fwdAt = Math.max(st.headRetry, now() + headWait());
          store();
          if (resumed && !st.syncing && o.onChange) o.onChange();
          return;
        }
        st.headRetry = 0;
        if (fwd) fwd = job.seq + 1;   // 0 after a halt: boot sets it again
        if (take(job.seq, res.d)) changed(); else store();
        return;
      }
      if (res.miss) {
        if (++misses >= MISS_MAX && job.g) job.g.next = job.g.lo - 1;
        return;
      }
      misses = 0;
      var hit = take(job.seq, res.d);
      if (job.g.until && (+res.d.uploaded_at || 0) * 1000 < job.g.until) job.g.next = job.g.lo - 1;   // far enough back
      if (hit) changed(); else store();
    }).catch(function () { if (current(turn) && snapshot === st) fail(); }).finally(function () {
      if (turn !== generation) return;
      inflight--;
      if (job.up) fwdBusy = false;
      pump();
    });
  }

  // newest known sequence, then forward from there and back to the start of the hour
  function boot() {
    if (booting || paused() || suspended || !current(generation)) return;
    clearTimeout(bootTimer); bootTimer = 0;
    var wait = st.until - now();   // a wait set by this tab or, through storage, by another one
    if (wait > 0) { bootTimer = setTimeout(boot, Math.min(wait + 50, 2147483647)); return; }
    var snapshot = st, turn = generation;
    booting = true; st.syncing = true;
    readFile('sequence').then(function (res) {
      if (!current(turn) || snapshot !== st) return;
      if (res.status) return handleError(res);
      var top = res.d && +res.d.sequence;
      if (!Number.isSafeInteger(top) || top < 1) { fail(); return; }
      var t = now();
      var recent = st.done.length && t - st.at < KEEP_MS && top - st.done[0][1] <= BACK_MAX;
      if (!recent) {
        var old = st; st = blank(); st.headRetry = old.headRetry; st.rows = old.rows; st.gk = old.gk; st.fw = old.fw; st.ak = old.ak; st.fh = old.fh; index(st); prune();
      }
      var head = Math.max(top, st.done.length ? st.done[0][1] : 0);
      fwd = head + 1; fwdAt = st.headRetry || 0; backCount = 0; misses = 0;
      gaps = gapsBelow(st.done, top, t - FILL_MS);
      st.until = 0;   // err and fails clear on the first file read
    }).catch(function () { if (current(turn) && snapshot === st) fail(); }).finally(function () {
      if (turn !== generation) return;
      booting = false;
      if (leader && snapshot !== st && !fwd) { boot(); return; }
      pump();
    });
  }

  function inheritWait(l) {
    if (!l) return;
    if (l.retry > st.until && l.retry > now()) { st.until = l.retry; st.err = l.err; }
    if (l.headRetry > (st.headRetry || 0)) st.headRetry = l.headRetry;
  }
  function restore(l) {
    var previous = st, cached = fromStore();
    if (!previous || cached.at >= previous.at) st = cached;
    // A first request may have failed before any response was saved. Even
    // without storage, stopping or restoring this page must retain the wait.
    if (previous) inheritWait({ retry: previous.until, err: previous.err, headRetry: previous.headRetry });
    inheritWait(l);
  }
  function claim() {
    if (!on || suspended || paused() || leader) return;
    var l = o.get('kfLease'), t = now();
    if (l && l.id !== me && l.until > t) return;
    restore(l);
    o.set('kfLease', leaseValue(t + LEASE_MS));
    var check = o.get('kfLease');
    if (check && check.id !== me) return;
    leader = true; st.syncing = true; generation++; fwd = 0; gaps = [];
    clearTimeout(bootTimer); bootTimer = setTimeout(boot, Math.floor(Math.random() * START_SPREAD));
    if (o.onChange) o.onChange();
  }
  function leaseTick() {
    if (!on || suspended) return;
    if (paused()) { release(); return; }
    var l = o.get('kfLease'), t = now();
    if (l && l.id !== me) {
      release();
      if (l.until > t) { inheritWait(l); return; }
    }
    if (leader) { o.set('kfLease', leaseValue(t + LEASE_MS)); return; }
    if (claiming) return;
    // Serialize just the read/check/write, never hold a browser lock during I/O.
    function acquire() { claiming = false; claim(); }
    try {
      var locks = typeof navigator !== 'undefined' && navigator.locks;
      if (locks && locks.request) {
        claiming = true;
        locks.request('wcmap:kfLease', acquire).catch(function () { if (claiming) acquire(); });
        return;
      }
    } catch (e) { /* locked-down browser, use the storage lease */ }
    acquire();
  }
  function onStorage(e) {
    if (!on || suspended || !e) return;
    if (e.key === 'wcmap:kfLease') {
      var l = o.get('kfLease');
      if (leader && l && l.id !== me) release();
      if (!leader && l && l.retry > now() && l.retry > st.until) {
        inheritWait(l);
        if (o.onChange) o.onChange();
      }
      if (!leader && (!l || l.until <= now())) leaseTick();
      return;
    }
    if (leader || e.key !== 'wcmap:kf') return;
    restore(o.get('kfLease'));
    if (o.onChange) o.onChange();
  }
  function onPageHide() {
    suspended = true;
    release();
  }
  function onPageShow() {
    if (!suspended) return;
    suspended = false;
    if (!on) return;
    restore(o.get('kfLease'));
    leaseTick();
    if (!leader && o.onChange) o.onChange();
  }
  function onVisible() {
    if (!on) return;
    if (paused()) { pausedAt = now(); release(); clearTimeout(timer); timer = 0; return; }
    if (hidden()) { flush(); return; }   // kept reading in the background; the store is current for other tabs
    var long = pausedAt && now() - pausedAt > RESUME_MS;
    pausedAt = 0;
    leaseTick();
    if (leader && long) boot(); else pump();
  }

  /* opt: keep(systemId) -> bool (gate kills), keepHs(systemId) -> bool (ganks), keepFw(systemId) -> bool (militia kills),
     all() -> bool (kill rows for every system), watch() -> {id: 1} | null (follow hits),
     onChange(), get(key) / set(key, value) (wcmap: storage),
     background() -> bool (read while hidden), wait (ms or a function returning ms; 0 = the default wait at the head);
     fetch, now, step for tests */
  function init(opt) {
    o = opt;
    st = fromStore();
    inheritWait(o.get('kfLease'));
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('storage', onStorage);
      window.addEventListener('pagehide', onPageHide);
      window.addEventListener('pageshow', onPageShow);
    }
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onVisible);
  }
  function start() {
    if (!o || on) return;
    on = true;
    leaseTick();
    leaseTimer = setInterval(leaseTick, 5000);
    if (!leader && o.onChange) o.onChange();
  }
  function stop() {
    if (!on) return;
    on = false;
    clearInterval(leaseTimer); clearTimeout(timer); clearTimeout(bootTimer); timer = 0; bootTimer = 0;
    release();
  }
  // the refresh button: ask for new kills now instead of after the wait
  function poke() {
    if (!on) return;
    if (!leader) { leaseTick(); return; }
    if (!fwd) { boot(); return; }   // boot waits out an error first
    if (!fwdBusy) fwdAt = st.headRetry || 0;
    pump();
  }
  function rows() { freshRows(); return st ? st.rows : []; }
  function fwRows() { freshRows(); return st ? st.fw : []; }
  function kills() { freshRows(); return st ? st.ak : []; }
  function hits() { freshRows(); return st ? st.fh : []; }
  // The snapshot itself identifies this revision, including a reload from another tab.
  function trailSnapshot() {
    if (!st) return { hits: [], kills: [] };
    freshRows();
    return st.trails || (st.trails = { hits: st.fh, kills: st.ak });
  }
  // ganks of the last hour, oldest first
  function currentGanks() {
    var cut = now() - KEEP_MS;
    return gankRows(st.gk).filter(function (r) { return r[2] >= cut; }).sort(function (a, b) { return a[2] - b[2]; });
  }
  function ganks() {
    if (!st) return [];
    freshRows();
    return currentGanks();
  }
  // All four layers use the same feed revision, pruning its lists only once.
  function snapshot() {
    if (!st) return { rows: [], ganks: [], fw: [], kills: [] };
    freshRows();
    return { rows: st.rows, ganks: currentGanks(), fw: st.fw, kills: st.ak };
  }
  // A backward read can extend the history, never its end. Only a forward
  // 404 confirms that the feed has been read through checkedSeq. A missing
  // sequence at the top invalidates coverage even after backfill gives up.
  function status() {
    var t = now(), s = st || blank(), top = s.done[0];
    var since = top && top[0] <= s.checkedSeq && top[1] >= s.checkedSeq ? top[2] : 0;
    var cover = since > 0 ? Math.max(0, Math.min(60, Math.floor((s.checkedAt - since) / 60000))) : 0;
    // Allow a 30 s idle head check, a 30 s shared snapshot and the read timeout.
    var stale = !!s.checkedAt && (t < s.checkedAt || t - s.checkedAt > 90000);
    return { at: s.at, since: since, newest: s.headAt, checkedAt: s.checkedAt, cover: cover, stale: stale,
      syncing: s.syncing || !s.checkedAt || !since, filling: leader ? gaps.length > 0 || booting : !!s.filling,
      err: s.err, until: s.until > t ? s.until : 0, on: on, leader: leader };
  }

  return { init: init, snapshot: snapshot, trailSnapshot: trailSnapshot, start: start, stop: stop, poke: poke, rows: rows, ganks: ganks, fwRows: fwRows, kills: kills, hits: hits, status: status,
    row: row, hsRow: hsRow, fwRow: fwRow, akRow: akRow, followHits: followHits, gankRows: gankRows, addDone: addDone, gapsBelow: gapsBelow,
    keepRows: keepRows, KEEP_MS: KEEP_MS, FOLLOW_MS: FOLLOW_MS, CHAIN_GAP: CHAIN_GAP, HOLD_MS: HOLD_MS };
});
