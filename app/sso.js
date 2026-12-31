/* Optional EVE Online login: OAuth 2 authorization code with PKCE (no client secret; proof(), mine() and who() are for servers of ours).
   New web logins use sessionStorage. Existing persistent logins remain until sign-out. Access tokens stay in memory. Requests go
   from this device to login.eveonline.com and esi.evetech.net only. window.WCSSO.
   Web: the page goes to the login page and comes back to CALLBACK with ?code&state (resume()).
   Desktop app: wcDesktop.login(url) opens the login page in its own window and returns the callback URL.
   Scopes in EXTRA are asked only when a feature needs them (login(more)); retain prior grants only for the intended character.
   Stored: { cur: character id, chars: [{ id, name, rt, bad, scp }], extra: [scope] } (bad: the refresh token was refused).
   Kept lists (WCSSO.keep): the last private list a page read for a character, on this device (IndexedDB 'catseye-kept'),
   so the next visit can show it at once while ESI is read again. Only a logged-in character's list is handed out, and
   signing that character out, or everyone, erases it.
   Room pass (WCSSO.pass): a second, separate login with the scope publicData only, kept in wcmap:ssoRoom. Its fresh
   access token proves who you are to a member of a locked room (app/roomlock.js); it reads nothing private, so handing
   it to that member gives them nothing but your character's name.
   Wallet key (WCSSO.key): a login of the owner's own character for reading its wallet and nothing else. Its refresh token is
   handed to the owner window once (app/admin.js, for tools/gift-bot.js) and never stored here.
   Proof (WCSSO.proof): an access token that says who somebody is and opens nothing else, for the store of player reports
   (app/optell.js, server/reports). The token of a login with other permissions is never sent there.
   Sync (WCSSO.who): waypoint permission rules out room passes and is never used to set a waypoint. The access token
   is handed to that window and the refresh token is dropped, never revoked (why: next note), so the room pass and the logins stay as they were.
   Owner's list (WCSSO.mine): a login of the owner's own character for reading those reports. Only its access token is kept,
   in the memory of the page. The refresh token is dropped and not revoked: a revoke seems to end every login the character has
   with this app (2026-12-26: the owner's own login and the wallet key of tools/gift-bot.js went with it). */
(function () {
  'use strict';
  var CLIENT_ID = 'ba0bf39e7e7245c2a1ebd19695489560';
  var CALLBACK = 'https://catseye-eve.github.io/CatsEye/';
  var LOGIN = 'https://login.eveonline.com/v2/oauth/';
  var ESI = 'https://esi.evetech.net', DS = 'compatibility_date=2026-11-19';   // same date as app/live.js
  // Identity-only login unless the pilot explicitly selects a feature.
  var SCOPES = ['publicData'];
  var FEATURES = {
    loc: ['esi-location.read_location.v1', 'esi-location.read_online.v1'],
    ship: ['esi-location.read_ship_type.v1'],
    skill: ['esi-skills.read_skills.v1'],
    fat: ['esi-characters.read_fatigue.v1'],
    wp: ['esi-ui.write_waypoint.v1']
  };
  function featureScopes(keys) {
    return keys.reduce(function (all, k) {
      return Object.prototype.hasOwnProperty.call(FEATURES, k) ? all.concat(FEATURES[k]) : all;
    }, []);
  }
  function enabled(k, id) {
    return Object.prototype.hasOwnProperty.call(FEATURES, k) && FEATURES[k].every(function (scope) { return has(scope, id); });
  }
  var EXTRA = featureScopes(Object.keys(FEATURES)).concat(['esi-killmails.read_killmails.v1', 'esi-markets.read_character_orders.v1',
    'esi-characters.read_standings.v1', 'esi-assets.read_assets.v1', 'esi-wallet.read_character_wallet.v1',
    'esi-universe.read_structures.v1', 'esi-contracts.read_character_contracts.v1', 'esi-characters.read_loyalty.v1']);
  var KEY = 'wcmap:sso', PENDING = 'wcmap:ssoPending', PASS = 'wcmap:ssoRoom', PASS_SCOPE = 'publicData', KEY_PASS = 2, KEY_SCOPE = 'esi-wallet.read_character_wallet.v1',
    WHO_PASS = 4, MINE_PASS = 3, MINE_SCOPE = 'esi-ui.write_waypoint.v1';   // a scope no room pass has: see server/reports/worker.js
  var LAST = 'wcmap:ssoLast', LAST_MS = 30 * 60e3;   // the last login made for one character: who was meant, who came back
  var TIMEOUT_MS = 20000;
  var FRESH_MS = 5 * 60e3;   // a token is renewed this long before it runs out: a slow ESI page can take minutes

  var tok = {}, refreshing = {}, cache = {}, subs = [];
  var desktop = !!(window.wcDesktop && window.wcDesktop.login);

  // Keep an upgrade's active logins and in-flight redirects together until sign-out.
  // A blocked tab store must never silently switch new credentials to persistent storage.
  var SIGNED_OUT = 'wcmap:ssoEnd', tabOnly = !desktop && !hasLegacyLogin();
  // A shell without the protected bridge cannot persist new credentials.
  var volatileData = new Map();
  var device = desktop && (window.wcDesktop.credentials || {
    getItem: function (k) { return volatileData.get(k) || null; },
    setItem: function (k,v) { volatileData.set(k,v); },
    removeItem: function (k) { volatileData.delete(k); }
  });
  function authStore() { return desktop ? device : tabOnly ? sessionStorage : localStorage; }
  function hasLegacyLogin() {
    try {
      return [KEY, PASS].some(function (key) {
        var value = JSON.parse(localStorage.getItem(key) || 'null');
        return value && Array.isArray(value.chars) && value.chars.length;
      }) || Object.values(JSON.parse(localStorage.getItem(PENDING) || '{}')).some(function (p) {
        return p && p.v && Date.now() >= p.t && Date.now() - p.t < 1800000;
      });
    } catch (e) { return false; }
  }
  function clearCredentials(store) {
    [KEY, PASS, PENDING, LAST].forEach(function (key) { try { store.removeItem(key); } catch (e) { /* blocked */ } });
  }
  function syncSignOut() {
    if (desktop) return;
    try {
      var end = localStorage.getItem(SIGNED_OUT);
      if (end && sessionStorage.getItem(SIGNED_OUT) !== end) {
        clearCredentials(sessionStorage);
        sessionStorage.setItem(SIGNED_OUT, end);
      }
    } catch (e) { /* sign-in will report unavailable storage */ }
  }
  syncSignOut();

  // One opt-in inactivity window per browser profile / desktop profile. Never
  // extend it on token refresh, page load, timers or background notifications.
  var IDLE = 'wcmap:ssoIdle', DAY = 86400000, IDLE_OPTIONS = [0, 30, 60, 90];
  var idleStarted = false, idleDays = 0, idleAt = 0, idleTimer = 0, expiring = false;
  function readIdle() {
    try {
      var v = JSON.parse(localStorage.getItem(IDLE) || 'null');
      idleDays = v && IDLE_OPTIONS.indexOf(v.days) >= 0 ? v.days : 0;
      idleAt = idleDays && Number.isFinite(v.at) && v.at > 0 ? v.at : 0;
    } catch (e) { /* retain the active policy while storage is unavailable */ }
  }
  function storeIdle(days, at) {
    try {
      if (days) localStorage.setItem(IDLE, JSON.stringify({ days: days, at: at }));
      else localStorage.removeItem(IDLE);
    } catch (e) { return false; }
    idleDays = days; idleAt = at;
    return true;
  }
  function scheduleIdle() {
    clearTimeout(idleTimer);
    if (!idleDays || !idleAt) return;
    var delay = Math.min(DAY, Math.max(1, idleAt + idleDays * DAY - Date.now()));
    idleTimer = setTimeout(function () { checkIdle(); scheduleIdle(); }, delay);
  }
  function checkIdle() {
    if (expiring || !idleAt || Date.now() < idleAt + idleDays * DAY) return;
    // Another tab may have recorded activity while this page was suspended.
    readIdle();
    if (!idleAt || Date.now() < idleAt + idleDays * DAY) return;
    expiring = true;
    try {
      idleAt = 0;
      clearTimeout(idleTimer);
      logoutAll();
      storeIdle(idleDays, 0);
    } finally { expiring = false; }
  }
  function recordInput(e) {
    if (!idleDays || !e.isTrusted || (idleAt && Date.now() >= idleAt && Date.now() - idleAt < 60000)) return;
    checkIdle();
    if (idleDays && storeIdle(idleDays, Date.now())) scheduleIdle();
  }
  function startIdle() {
    if (idleStarted) return;
    idleStarted = true;
    // Called after desktop migration, before any pilot-dependent view starts.
    readIdle(); checkIdle(); scheduleIdle();
    ['pointerdown', 'keydown', 'wheel'].forEach(function (name) {
      window.addEventListener(name, recordInput, { capture: true, passive: true });
    });
    window.addEventListener('focus', checkIdle);
  }
  function setIdle(days) {
    if (IDLE_OPTIONS.indexOf(days) < 0) return false;
    checkIdle();
    if (!storeIdle(days, days ? Date.now() : 0)) return false;
    scheduleIdle();
    return true;
  }

  function read() {
    checkIdle();
    try { var v = JSON.parse(authStore().getItem(KEY) || 'null'); if (v && Array.isArray(v.chars)) { v.chars = v.chars.filter(function (c) { return c && c.id > 0; }); return v; } } catch (e) { /* none */ }
    return { cur: 0, chars: [], extra: [] };
  }
  function extras(list) { return [].concat(list || []).filter(function (s, i, a) { return EXTRA.indexOf(s) >= 0 && a.indexOf(s) === i; }); }
  function write(v) {
    try { authStore().setItem(KEY, JSON.stringify(v)); }
    catch (e) { if (v.chars.length) throw new Error('storage'); }
  }
  function emit() { subs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } }); }
  // the logins of earlier starts came late: the system had asked for its key first (desktop-map/credentials.js)
  if (desktop && device.onLate) device.onLate(emit);
  function charOf(id) { return read().chars.filter(function (c) { return c.id === id; })[0] || null; }

  function b64url(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function rand(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a); }
  function challenge(v) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)).then(function (d) { return b64url(new Uint8Array(d)); });
  }
  // claims of an access token straight from the token endpoint (TLS); the audience must be this app
  function claims(jwt) {
    var p = String(jwt).split('.')[1] || '';
    p = p.replace(/-/g, '+').replace(/_/g, '/');
    while (p.length % 4) p += '=';
    var bin = atob(p), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var c = JSON.parse(new TextDecoder().decode(bytes));
    var aud = [].concat(c.aud || []), id = +String(c.sub || '').split(':')[2];
    if (aud.indexOf(CLIENT_ID) < 0 || !/login\.eveonline\.com$/.test(String(c.iss || '')) || !id) throw new Error('token');
    return { id: id, name: String(c.name || id), scp: [].concat(c.scp || []), exp: (+c.exp || 0) * 1000 };
  }

  // ac: an AbortController for the request, stopped when time runs out so a dropped request does not stay open
  function timed(p, ms, ac) {
    var timer;
    return Promise.race([p, new Promise(function (_, no) {
      timer = setTimeout(function () { no(new Error('timeout')); if (ac) { try { ac.abort(); } catch (e) { /* done */ } } }, ms || TIMEOUT_MS);
    })]).then(function (v) { clearTimeout(timer); return v; }, function (e) { clearTimeout(timer); throw e; });
  }
  function post(path, form, late) {
    var body = Object.keys(form).map(function (k) { return k + '=' + encodeURIComponent(form[k]); }).join('&');
    var answer = fetch(LOGIN + path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .then(function (r) {
        if (path === 'revoke') return null;
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.access_token) { var e = new Error(j.error || 'HTTP ' + r.status); e.status = r.status; throw e; }
          return j;
        });
      });
    // Stop waiting, but let a rotated refresh token reach the same login even after timeout.
    return timed(answer).catch(function (e) {
      if (late && e.message === 'timeout') answer.then(late).catch(function () {});
      throw e;
    });
  }
  // keeps a token answer: access token in memory, refresh token stored
  function take(j, pick) {
    var c = claims(j.access_token), v = read();
    if (pick) discardReads(c.id);
    tok[c.id] = { at: j.access_token, exp: Math.min(c.exp || Infinity, Date.now() + (+j.expires_in || 1199) * 1000), scp: c.scp, got: Date.now() };
    var row = { id: c.id, name: c.name, rt: j.refresh_token || (charOf(c.id) || {}).rt, scp: c.scp };
    var at = v.chars.findIndex(function (x) { return x.id === c.id; });   // a renewed login keeps its place in the list
    if (at < 0) v.chars.push(row); else v.chars[at] = row;
    if (pick || !v.cur) v.cur = c.id;
    write(v);
    told([c.id], function () { proven[c.id] = true; });
    return c;
  }

  function available() {
    if (!window.crypto || !crypto.subtle || !window.TextEncoder) return false;
    return desktop || String(location.href).indexOf(CALLBACK) === 0 || onDscan();
  }
  // the D-scan page, on the same host as the app (catseye-eve.github.io/d/). EVE knows one address to come back to, the
  // app's; a login that began here is marked (to: 'd') and the script at the head of map.html hands its answer on to /d/
  function onDscan() { return !desktop && String(location.href).split(/[?#]/)[0] === new URL('/d/', CALLBACK).href; }
  // Pending logins use the same store as their eventual tokens. Old requests expire.
  var loginEpoch = 0;
  var PEND_MS = 30 * 60 * 1000, PEND_MAX = 5, busy = null;
  function pendings() {
    try { var v = JSON.parse(authStore().getItem(PENDING) || '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch (e) { /* none */ }
    return {};
  }
  function keepPending(all) {
    var now = Date.now(), keys = Object.keys(all).filter(function (k) { return all[k] && now - all[k].t < PEND_MS; })
      .sort(function (a, b) { return all[b].t - all[a].t; }).slice(0, PEND_MAX), out = {};
    keys.forEach(function (k) { out[k] = all[k]; });
    authStore().setItem(PENDING, JSON.stringify(out));
  }
  // the last login made for one character (want), when it was in the last LAST_MS: { want, wantName, got, gotName, scp, at }
  function lastLogin() {
    try { var x = JSON.parse(authStore().getItem(LAST) || 'null'); if (x && x.want && Date.now() - x.at < LAST_MS) return x; } catch (e) { /* none */ }
    return null;
  }
  // more: scopes from EXTRA to ask for this time (never inherit another character’s grants)
  // pass: the room pass login (scope publicData only, stored apart), KEY_PASS, MINE_PASS or WHO_PASS
  // want: the character this login is for. CCP's login page cannot be told which character to pick, so the one that
  // comes back is checked against it (lastLogin()). In the desktop app, a second try after the wrong character came
  // back starts from a signed-out login page, where another EVE account can be entered
  function login(more, pass, want) {
    checkIdle();
    if (!available()) return Promise.reject(new Error('unavailable'));
    if (busy) return busy;
    want = +want || 0;
    var epoch = loginEpoch, prior = want && charOf(want);
    var before = lastLogin(), fresh = !!(want && before && before.want === want && before.got !== want);
    var v = rand(32), state = rand(16), add = extras(more), ask = pass === KEY_PASS ? [KEY_SCOPE] : pass === MINE_PASS || pass === WHO_PASS ? [PASS_SCOPE, MINE_SCOPE] : pass ? [PASS_SCOPE] : extras(extras(prior && prior.scp || []).concat(add));
    if (!ask.length) ask = SCOPES;
    busy = challenge(v).then(function (c) {
      if (epoch !== loginEpoch) throw new Error('state');
      var url = LOGIN + 'authorize?response_type=code&redirect_uri=' + encodeURIComponent(CALLBACK) + '&client_id=' + CLIENT_ID +
        '&scope=' + encodeURIComponent(ask.join(' ')) + '&code_challenge=' + c + '&code_challenge_method=S256&state=' + state;
      if (desktop) {
        return window.wcDesktop.login(url, { fresh: fresh }).then(function (back) { return back && epoch === loginEpoch ? finish(back, state, v, pass, want) : null; });
      }
      try { var all = pendings(); all[state] = { v: v, h: location.hash, t: Date.now(), pass: +pass || 0, want: want }; if (onDscan()) all[state].to = 'd'; keepPending(all); } catch (e) { throw new Error('storage'); }
      location.assign(url);
      // the page normally leaves; if the browser stays (blocked, Esc), the button works again after a while
      return new Promise(function (_, no) { setTimeout(function () { no(new Error('stay')); }, 15000); });
    });
    busy.then(function () { busy = null; }, function () { busy = null; });
    return busy;
  }
  function finish(back, state, v, pass, want) {
    var epoch = loginEpoch;
    var u = new URL(back), code = u.searchParams.get('code');
    if (u.searchParams.get('state') !== state || !code) return Promise.reject(new Error(u.searchParams.get('error') || 'state'));
    return post('token', { grant_type: 'authorization_code', code: code, client_id: CLIENT_ID, code_verifier: v })
      .then(function (j) {
        checkIdle();
        if (epoch !== loginEpoch) throw new Error('state');
        if (pass === KEY_PASS) { var kc = claims(j.access_token); return { id: kc.id, name: kc.name, pass: true, key: kc.id === PLAN.to.id && covers(kc.scp, KEY_SCOPE) ? j.refresh_token || '' : '' }; }
        if (pass === MINE_PASS || pass === WHO_PASS) {
          var mc = claims(j.access_token);
          // no revoke here: see the note at the top
          if (pass === WHO_PASS) {
            if (mc.scp.length !== 2 || !covers(mc.scp, [PASS_SCOPE, MINE_SCOPE])) throw new Error('state');
            return { id: mc.id, name: mc.name, pass: true, who: j.access_token };
          }
          return { id: mc.id, name: mc.name, pass: true, mine: mc.id === PLAN.to.id ? j.access_token : '', exp: mc.exp || Date.now() + 1199e3 };
        }
        if (idleDays && storeIdle(idleDays, Date.now())) scheduleIdle();
        if (pass) { var pc = passTake(j); emit(); return { id: pc.id, name: pc.name, pass: true }; }
        var meant = want ? charOf(want) : null, c = take(j, true), x = read();
        x.extra = extras(extras(x.extra).concat(c.scp));
        write(x);
        if (want) {
          try { authStore().setItem(LAST, JSON.stringify({ want: want, wantName: meant ? meant.name : String(want), got: c.id, gotName: c.name, scp: c.scp, at: Date.now() })); } catch (e) { /* storage off */ }
        }
        emit(); return c;
      });
  }
  // web: on load, a ?code&state from the login page is exchanged and taken out of the address bar
  function resume() {
    checkIdle();
    var q = new URLSearchParams(location.search), state = q.get('state');
    if (!state || (!q.has('code') && !q.has('error'))) return Promise.resolve(null);
    var all = pendings(), p = Object.prototype.hasOwnProperty.call(all, state) ? all[state] : null;
    delete all[state];
    try { keepPending(all); } catch (e) { /* storage off */ }
    try {
      if (!p && !tabOnly) {
        var old = JSON.parse(sessionStorage.getItem(PENDING) || 'null');
        if (old && old.s === state) { p = old; sessionStorage.removeItem(PENDING); }
      }
    } catch (e) { /* none */ }
    var here = location.href;
    try { history.replaceState(history.state, '', location.pathname + ((p && p.h) || '')); } catch (e) { /* file */ }
    if (!p || !p.v || !(Date.now() - p.t >= 0 && Date.now() - p.t < PEND_MS)) return Promise.reject(new Error('state'));
    return finish(here, state, p.v, +p.pass || 0, +p.want || 0);
  }

  function refresh(id) {
    if (refreshing[id]) return refreshing[id];
    var c = charOf(id);
    if (!c || !c.rt || c.bad) return Promise.reject(new Error('login'));
    var used = c.rt, gen = generations[id] || 0;
    var p = refreshing[id] = post('token', { grant_type: 'refresh_token', refresh_token: used, client_id: CLIENT_ID }, function (j) {
      var current = charOf(id);
      if (current && current.rt === used && (generations[id] || 0) === gen && j.refresh_token &&
          j.refresh_token !== used && claims(j.access_token).id === id && covers(scopesOf(j), current.scp)) take(j);
    })
      .then(function (j) {
        // a login in another tab (or window) while this refresh ran gave the character more scopes: the answer to the
        // old refresh token must not overwrite it. Refresh again with the newer one
        var now = charOf(id);
        if (!now || (generations[id] || 0) !== gen) throw new Error('login');
        if (now.rt && now.rt !== used && !covers(scopesOf(j), now.scp)) { delete refreshing[id]; return refresh(id); }
        take(j); return tok[id].at;
      }, function (e) {
        var now = charOf(id);
        if (!now || (generations[id] || 0) !== gen) throw new Error('login');
        if (now.rt && now.rt !== used) { delete refreshing[id]; return token(id); }   // another tab, or the late answer of a refresh that ran out of time, was first
        if (e.status === 400 || e.status === 401) {
          var v = read();
          v.chars.forEach(function (x) { if (x.id === id) x.bad = true; });
          write(v); emit();
        }
        throw e;
      });
    function clear() { if (refreshing[id] === p) delete refreshing[id]; }
    p.then(clear, clear);
    return p;
  }
  // a new access token now, even if the one in hand still looks good (used when ESI keeps refusing it)
  function renew(id) {
    checkIdle();
    var x = tok[id];
    if (x && Date.now() - (x.got || 0) < 5e3) return Promise.resolve(x.at);   // just got one
    delete tok[id];
    return refresh(id);
  }
  // scopes of a token answer, [] when it cannot be read
  function scopesOf(j) { try { return claims(j.access_token).scp; } catch (e) { return []; } }
  function covers(have, want) { return [].concat(want || []).every(function (s) { return (have || []).indexOf(s) >= 0; }); }
  // the access token in memory came before a login that granted more scopes (another tab logged in again, or a
  // refresh there kept them): it cannot read what the new scopes allow, so it is dropped and a new one asked for
  function stale(id) {
    var x = tok[id], c = charOf(id);
    if (x && c && !c.bad && !covers(x.scp, c.scp)) { delete tok[id]; return true; }
    return false;
  }
  function token(id) {
    stale(id);
    var x = tok[id];
    if (x && x.exp - FRESH_MS > Date.now()) return Promise.resolve(x.at);
    return refresh(id);
  }

  /* Authorized ESI call for a character (default: the current one). GET answers are kept until their Expires
     time and revalidated with ETag afterwards. Resolves { body, expires, pages } (expires in ms since epoch, pages from
     X-Pages for paged lists). */
  // Never merge across characters, timeouts or login sessions.
  var pendingReads = new Map(), generations = Object.create(null);
  function discardReads(id) {
    generations[id] = (generations[id] || 0) + 1;
    delete refreshing[id]; delete proven[id]; delete proofAt[id];
    Object.keys(cache).forEach(function (k) { if (k.indexOf(id + ' ') === 0) delete cache[k]; });
  }
  // ---------- lists kept between visits, one per character and kind ----------
  // A list is written only while its character is logged in, sign-out drops it before anything else can read it, and
  // one nobody came back for in KEPT_MS goes too. Without IndexedDB (some private windows) nothing is kept.
  var KEPT_DB = 'catseye-kept', KEPT_MS = 30 * 864e5, keptP = null;
  function keptOpen() {
    if (keptP) return keptP;
    keptP = new Promise(function (ok, no) {
      var idb = window.indexedDB;
      if (!idb) { no(new Error('off')); return; }
      var r = idb.open(KEPT_DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv').createIndex('at', 'at'); };
      r.onsuccess = function () {
        var db = r.result;
        db.onversionchange = function () { db.close(); keptP = null; };
        ok(db);
        try {
          db.transaction('kv', 'readwrite').objectStore('kv').index('at').openKeyCursor(IDBKeyRange.upperBound(Date.now() - KEPT_MS)).onsuccess = function (e) {
            var c = e.target.result;
            if (c) { c.source.objectStore.delete(c.primaryKey); c.continue(); }
          };
        } catch (e) { /* the next visit tries again */ }
      };
      r.onerror = r.onblocked = function () { no(r.error || new Error('blocked')); };
    });
    keptP.catch(function () { /* nothing is kept */ });
    return keptP;
  }
  function kept(mode, fn) {
    return keptOpen().then(function (db) {
      return new Promise(function (ok, no) {
        var tr = db.transaction('kv', mode), out = fn(tr.objectStore('kv'));
        tr.oncomplete = function () { ok(out ? out.result : undefined); };
        tr.onerror = tr.onabort = function () { no(tr.error || new Error('idb')); };
      });
    });
  }
  function keptGet(kind, id) {
    var gen = generations[id] || 0;
    if (!charOf(id)) return Promise.resolve(null);
    return kept('readonly', function (s) { return s.get(id + ':' + kind); }).then(function (x) {
      return x && gen === (generations[id] || 0) && charOf(id) ? x.v : null;
    }).catch(function () { return null; });
  }
  function keptPut(kind, id, v) {
    if (!charOf(id)) return Promise.resolve(false);
    return kept('readwrite', function (s) { if (charOf(id)) s.put({ at: Date.now(), v: v }, id + ':' + kind); }).then(function () { return true; }, function () { return false; });
  }
  // no id: every character's
  function keptDrop(id) {
    return kept('readwrite', function (s) { if (id) s.delete(IDBKeyRange.bound(id + ':', id + ':\uffff')); else s.clear(); }).catch(function () { /* nothing was kept */ });
  }

  function esi(path, opt) {
    checkIdle();
    opt = opt || {};
    var id = opt.char || read().cur, method = opt.method || 'GET';
    if (!id) return Promise.reject(new Error('login'));
    var url = ESI + path + (path.indexOf('?') >= 0 ? '&' : '?') + DS, key = id + ' ' + url, hit = method === 'GET' ? cache[key] : null;
    if (hit && hit.expires > Date.now()) return Promise.resolve({ body: hit.body, expires: hit.expires, pages: hit.pages });
    var gen = generations[id] || 0;
    var flight = JSON.stringify([id, gen, path, opt.timeout || 0]);
    if (method === 'GET' && pendingReads.has(flight)) return pendingReads.get(flight);
    var used = '';
    var go = function (again) {
      // A large body gets a fresh, longer deadline after the headers arrive.
      var ac, bodyWait = 3 * (opt.timeout || TIMEOUT_MS);
      return token(id).then(function (at) {
        checkIdle();
        if (gen !== (generations[id] || 0)) throw new Error('login');
        var h = { Authorization: 'Bearer ' + at };
        used = at;
        if (hit && hit.etag) h['If-None-Match'] = hit.etag;
        // no-store: the answer is the character's own data, and this file keeps its own copy and ETag (above). The
        // browser's cache (the desktop app keeps one on disk) must never answer for ESI: an answer stored there, a
        // refusal (401) included, would come back for that page on every later try, through a new token or login
        ac = typeof AbortController === 'function' ? new AbortController() : null;
        var o = { method: method, headers: h, cache: 'no-store' };
        if (ac) o.signal = ac.signal;
        return timed(fetch(url, o), opt.timeout, ac);
      }).then(function (r) {
        checkIdle();
        if (gen !== (generations[id] || 0)) throw new Error('login');
        // a refused token is renewed and the read tried once more, unless a read running alongside has already renewed
        // it. One renewed in the last minute is not renewed again: ESI refused something else, and the caller decides
        if (r.status === 401 && !again) {
          var x = tok[id];
          if (x && x.at === used && Date.now() - (x.got || 0) > 60e3) delete tok[id];
          if (!tok[id] || tok[id].at !== used) return go(true);
        }
        var exp = Date.parse(r.headers.get('expires') || '') || Date.now() + 30000, pages = +r.headers.get('x-pages') || 1;
        // ESI's rate limit: tokens left in this route's 15-minute bucket (a refusal costs 5, an answer 2); null when not shown
        var lh = r.headers.get('x-ratelimit-remaining'), left = lh == null || lh === '' ? null : +lh;
        if (r.status === 304 && hit) { hit.expires = exp; return { body: hit.body, expires: exp, pages: hit.pages, left: left }; }
        if (!r.ok) {
          var e = new Error('ESI ' + r.status); e.status = r.status; e.left = left;
          // how long ESI asks us to hold off (Retry-After, or the error limit's reset when few errors are left)
          var ra = +r.headers.get('retry-after') || 0, errs = r.headers.get('x-esi-error-limit-remain'), reset = +r.headers.get('x-esi-error-limit-reset') || 0;
          e.wait = Math.max(ra, errs != null && +errs < 20 ? reset : 0) * 1000;
          // ESI's own words ({"error": "..."}), short, for a tooltip
          return timed(r.text(), bodyWait, ac).then(function (x) { try { x = JSON.parse(x).error || x; } catch (er) { /* plain text */ } e.detail = String(x || '').slice(0, 120); },
            function () { /* no body, or one that never ends: the status says enough */ }).then(function () { throw e; });
        }
        if (r.status === 204) return { body: null, expires: exp, pages: 1, left: left };
        return timed(r.json(), bodyWait, ac).then(function (body) {
          checkIdle();
          if (gen !== (generations[id] || 0)) throw new Error('login');
          if (method === 'GET') cache[key] = { body: body, etag: r.headers.get('etag'), expires: exp, pages: pages };
          return { body: body, expires: exp, pages: pages, left: left };
        });
      });
    };
    if (method !== 'GET') return go(false);
    var request = go(false).finally(function () { pendingReads.delete(flight); });
    pendingReads.set(flight, request);
    return request;
  }

  // ---------- room pass ----------
  function passRead() {
    checkIdle();
    try { var v = JSON.parse(authStore().getItem(PASS) || 'null'); if (v && Array.isArray(v.chars)) { v.chars = v.chars.filter(function (c) { return c && c.id > 0; }); return v; } } catch (e) { /* none */ }
    return { cur: 0, chars: [] };
  }
  function passWrite(v) {
    try { authStore().setItem(PASS, JSON.stringify(v)); }
    catch (e) { if (v.chars.length) throw new Error('storage'); }
  }
  function passTake(j, expected) {
    var c = claims(j.access_token), v = passRead();
    if ((expected && c.id !== expected) || c.scp.some(function (scope) { return scope !== PASS_SCOPE; })) throw new Error('token');
    v.chars = v.chars.filter(function (x) { return x.id !== c.id; }).concat([{ id: c.id, name: c.name, rt: j.refresh_token || '' }]);
    v.cur = c.id;
    passWrite(v);
    return c;
  }
  var passBusy = null;
  // a newly issued access token for the room pass character: a member only takes one issued minutes ago
  function passToken() {
    checkIdle();
    if (passBusy) return passBusy;
    var v = passRead(), c = v.chars.filter(function (x) { return x.id === v.cur; })[0];
    if (!c || !c.rt) return Promise.reject(new Error('login'));
    function accept(j) {
      var active = passRead();
      if (active.cur !== c.id || !active.chars.some(function (x) { return x.id === c.id && x.rt === c.rt; })) throw new Error('login');
      passTake(j, c.id); return j.access_token;
    }
    passBusy = post('token', { grant_type: 'refresh_token', refresh_token: c.rt, client_id: CLIENT_ID }, accept).then(accept, function (e) {
      if (e.status === 400 || e.status === 401) { var x = passRead();
        if (!x.chars.some(function (y) { return y.id === c.id && y.rt === c.rt; })) throw e;
        x.chars = x.chars.filter(function (y) { return y.id !== c.id; }); if (x.cur === c.id) x.cur = 0; passWrite(x); emit(); }
      throw e;
    });
    var job = passBusy;
    function done() { if (passBusy === job) passBusy = null; }
    job.then(done, done);
    return passBusy;
  }
  function passLogout(silent) {
    passBusy = null;
    var v = passRead();
    v.chars.forEach(function (c) { if (c.rt) post('revoke', { token_type_hint: 'refresh_token', token: c.rt, client_id: CLIENT_ID }).catch(function () { /* best effort */ }); });
    passWrite({ cur: 0, chars: [] }); if (!silent) { if (!desktop && !hasLegacyLogin()) tabOnly = true; emit(); }
  }

  // ---------- proof of who somebody is, for the store of player reports ----------
  // The current character when its login has the scope publicData alone, else the character of the room pass, which never
  // has another one. null: neither, so a login for the name is needed first (pass.login)
  function plain() {
    var v = read(), c = charOf(v.cur), p = passRead(), q = p.chars.filter(function (x) { return x.id === p.cur && x.rt; })[0];
    if (c && !c.bad && c.rt && (c.scp || []).length === 1 && c.scp[0] === PASS_SCOPE) return { id: c.id, name: c.name, pass: false };
    return q ? { id: q.id, name: q.name, pass: true } : null;
  }
  function proof() {
    var w = plain();
    if (!w) return Promise.reject(new Error('pass'));
    return (w.pass ? passToken() : token(w.id)).then(function (at) {
      var c = claims(at);
      if (c.id !== w.id || c.scp.length !== 1 || c.scp[0] !== PASS_SCOPE) throw new Error('pass');   // never a token that opens more
      return at;
    });
  }

  var outSubs = [];   // onOut(f): everybody is being signed out of this device
  // Drop local credentials immediately. Remote revocation is best-effort, including when offline.
  function logoutAll() {
    outSubs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } });
    loginEpoch++;
    var chars = read().chars;
    chars.forEach(function (c) {
      discardReads(c.id);
      if (c.rt) post('revoke', { token_type_hint: 'refresh_token', token: c.rt, client_id: CLIENT_ID }).catch(function () {});
    });
    tok = {};
    cache = {};
    keptDrop();
    passLogout(true);
    if (desktop) clearCredentials(device);
    try { clearCredentials(localStorage); } catch (e) { /* storage off */ }
    try { clearCredentials(sessionStorage); } catch (e) { /* storage off */ }
    if (!desktop) {
      tabOnly = true;
      try { localStorage.setItem(SIGNED_OUT, Date.now() + '-' + Math.random()); } catch (e) { /* storage off */ }
      syncSignOut();
    }
    emit();
  }
  function logout(id) {
    var c = charOf(id);
    if (c && c.rt) post('revoke', { token_type_hint: 'refresh_token', token: c.rt, client_id: CLIENT_ID }).catch(function () { /* best effort */ });
    delete tok[id];
    discardReads(id);
    keptDrop(id);
    var v = read();
    v.chars = v.chars.filter(function (x) { return x.id !== id; });
    if (v.cur === id) v.cur = v.chars.length ? v.chars[0].id : 0;
    write(v);
    if (!desktop && !hasLegacyLogin()) tabOnly = true;
    emit();
  }
  // whether a character's token carries a scope (known after a login or a token refresh)
  // The stored scopes come first: a login in another tab writes them there, and the token in memory is renewed with
  // them on its next use (stale())
  function has(scope, id) {
    id = id || read().cur;
    var x = tok[id], c = charOf(id), l = (c && c.scp) || (x && x.scp);
    return !!(l && l.indexOf(scope) >= 0);
  }
  // The supporters' tiers: the pilots, corporations and alliances on the owner's list ("unlimited" in the notice repository's
  // banners.json: [{kind, id, name, tier, from, until}], days in EVE time, both included). United Cats, the owner's alliance, is
  // a row like any other: Obsidian for 120 months (owner, 2026-12-23: "얘만 영구무제한 이런식으로 두지말고"). Asked of that list
  // and of ESI's public affiliation, once an hour; until both have answered, or when they cannot, the daily count applies.
  // member() -> false or {until: 'YYYY-MM-DD' | '', tier} for the current character; tiers() -> the same for each of them, by id.
  // onMember(f): called when the answers change, or are known at last. recheck(): the owner window has saved the list
  var ALLY_MS = 3600000, ally = {}, allySubs = [];
  // An open page shows a change within 15 minutes: the list is asked for every 9, GitHub's copy of it is up to 5 old, and
  // follow() looks once a minute
  var OPEN_MS = 9 * 60000, openTo = { at: 0, known: false, list: [], n: 0 }, said = 'false';
  // the owner window has just saved the list: for that time the repository itself is asked, not the copy (this tab only)
  var SAVED = 'wcmap:listSaved', COPY_MS = 6 * 60000;
  function openSrcs(now) {
    var repo = (window.WCLive && window.WCLive.NOTICE) || 'catseye-eve/notice', at = 0;
    var l = ['https://raw.githubusercontent.com/' + repo + '/main/banners.json', CALLBACK + 'data/banners.json'];
    try { at = +sessionStorage.getItem(SAVED) || 0; } catch (e) { /* storage off */ }
    if (at && now - at < COPY_MS) l.unshift('https://api.github.com/repos/' + repo + '/contents/banners.json?ref=main');
    return l;
  }
  // VIP: put on the list by the owner, without ISK; everything Obsidian has (app/opintel.js), so it goes before the others
  var RANK = { Ruby: 1, Obsidian: 2, VIP: 3 };
  function tierName(x) { return RANK[x.tier] ? x.tier : 'Ruby'; }
  // the entry that covers this pilot on this day: the highest tier, then the one that lasts longest. ids: {character, corporation, alliance}
  function openFor(list, ids, day) {
    return (Array.isArray(list) ? list : []).filter(function (x) {
      return x && x.id && ids[x.kind] === x.id && !(x.from && x.from > day) && !(x.until && x.until < day);
    }).sort(function (a, b) { return RANK[tierName(b)] - RANK[tierName(a)] || (!a.until ? -1 : !b.until ? 1 : a.until < b.until ? 1 : -1); })[0] || null;
  }
  // The stored list of characters is only text in this browser, and any id can be typed into it (reported 2026-12-23). So a
  // tier needs EVE's own word for the character: its answer to a login or a renewed one on this page (take()) sets proven[id]
  var proven = {}, proofAt = {};
  function prove(id, now) {
    if (proven[id] || now - (proofAt[id] || 0) < 60000) return;
    proofAt[id] = now;
    token(id).catch(function () { /* no answer or not this character: the count applies; asked again in a minute */ });
  }
  function freeOf(id, now) {
    if (!proven[id]) return false;
    var x = ally[id] || {}, o = openFor(openTo.list, { character: id, corporation: x.corp || 0, alliance: x.ally || 0 }, new Date(now).toISOString().slice(0, 10));
    return o ? { until: o.until || '', tier: tierName(o) } : false;
  }
  // EVE, ESI and the list have all answered for this character: only then does "no tier" mean that there is none
  function settled(id) { return !!(proven[id] && ally[id] && ally[id].known && openTo.known); }
  function told(ids, change) {   // change what is known of these characters, and say so when it changes an answer
    var answers = function () { return JSON.stringify(ids.map(function (id) { return [freeOf(id, Date.now()), settled(id)]; })); }, was = answers();
    change();
    if (answers() !== was) tell();
  }
  function tell() {
    said = JSON.stringify(freeOf(read().cur, Date.now()));
    allySubs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } });
  }
  function askOpen(now) {
    if (now - openTo.at < (openTo.known ? OPEN_MS : 60000)) return;
    openTo.at = now;
    var n = ++openTo.n, l = openSrcs(now), step = function (i) {
      return timed(fetch(l[i], /^https:\/\/api\./.test(l[i]) ? { cache: 'no-cache', headers: { Accept: 'application/vnd.github.raw+json' } } : { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })).then(function (d) {
        if (!d || !Array.isArray(d.items)) throw new Error('list');
        return Array.isArray(d.unlimited) ? d.unlimited : [];
      }).catch(function (e) { if (i + 1 < l.length) return step(i + 1); throw e; });
    };
    step(0).then(function (list) { if (n === openTo.n) told(read().chars.map(function (c) { return c.id; }), function () { openTo.known = true; openTo.list = list; }); }).catch(function () { /* asked again in a minute */ });
  }
  // Who gets the ISK that pays for the supporters' tiers (owner, 2026-12-23: "Enso Mighty 가 후원금을 받게되겠지"), whom a tier
  // covers and how much a month is. Ruby is for one character, Obsidian for a whole corporation (owner: "옵시디언은 코퍼레이션
  // 단위", "콥원 전체가 쓸수있게"), so an amount never means two things: 1.5B from a pilot is 15 months of Ruby. 5B was
  // too much for the owner ("3B 정도로 하자"). Every page and the admin window read the amounts from here.
  // CCP's Developer License Agreement, 4.4: access may depend on ISK paid to the developer, never on money
  var PLAN = { to: { id: 2115848793, name: 'Enso Mighty' }, tiers: { Ruby: { kind: 'character', isk: 1e8 }, Obsidian: { kind: 'corporation', isk: 3e9 } } };
  function askTiers(ids) {
    var now = Date.now(), due = ids.filter(function (id) { var x = ally[id]; return !x || now - x.at >= (x.known ? ALLY_MS : 60000); });
    if (due.length) {
      due.forEach(function (id) { var x = ally[id]; ally[id] = { at: now, known: !!(x && x.known), corp: (x && x.corp) || 0, ally: (x && x.ally) || 0 }; });
      timed(fetch(ESI + '/characters/affiliation?' + DS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(due) }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })).then(function (l) {
        told(due, function () {
          (Array.isArray(l) ? l : []).forEach(function (a) {
            var x = a && due.indexOf(a.character_id) >= 0 && ally[a.character_id];
            if (x) { x.known = true; x.corp = a.corporation_id || 0; x.ally = a.alliance_id || 0; }
          });
        });
      }).catch(function () { /* asked again in a minute */ });
    }
    askOpen(now);
    ids.forEach(function (id) { prove(id, now); });
  }
  function member() {
    var id = read().cur;
    if (!charOf(id)) return false;
    askTiers([id]);
    return freeOf(id, Date.now());
  }
  // Nobody may ask for hours on a page that only stays open: after a change of the list it kept the old tier until the window
  // of the characters was opened (owner, 2026-12-23). Also says when a tier ends or begins with the day
  function follow() {
    var c = charOf(read().cur);
    if (!openTo.at || document.hidden || !c || c.bad) return;
    if (JSON.stringify(member()) !== said) tell();
  }
  function recheck() {
    try { sessionStorage.setItem(SAVED, String(Date.now())); } catch (e) { /* storage off */ }
    openTo.at = 0;
    member();
  }
  if (typeof document !== 'undefined' && typeof setInterval === 'function') setInterval(follow, 60000);
  function tiers() {
    var ids = read().chars.filter(function (c) { return !c.bad; }).map(function (c) { return c.id; }), out = {};
    if (ids.length) askTiers(ids);
    ids.forEach(function (id) { out[id] = freeOf(id, Date.now()); });
    return out;
  }
  // the highest tier among the characters logged in here: {tier, until}, false when none has one, null while that is not
  // known (nobody logged in, no network, a login to renew). wide: ask for all of them, not for the current one alone
  function best(wide) {
    var ids = read().chars.filter(function (c) { return !c.bad; }).map(function (c) { return c.id; }), cur = member(), now = Date.now();
    if (cur) return cur;
    if (wide && ids.length > 1) askTiers(ids);
    var top = ids.map(function (id) { return freeOf(id, now); }).filter(Boolean).sort(function (a, b) { return RANK[b.tier] - RANK[a.tier]; })[0];
    return top || (read().chars.length && ids.length === read().chars.length && ids.every(settled) ? false : null);
  }
  function use(id) { var v = read(); if (v.chars.some(function (x) { return x.id === id; })) { v.cur = id; write(v); emit(); } }

  // The back/forward cache can resume a page that missed another tab's logout.
  // Discard its replies, access tokens and cached private data before notifying the UI.
  function resumeAuth(reset) {
    loginEpoch++;
    var ids = new Set(read().chars.map(function (c) { return String(c.id); })
      .concat(Object.keys(tok), Object.keys(refreshing), Object.keys(generations)));
    ids.forEach(discardReads);
    tok = {}; cache = {}; passBusy = null; busy = null;
    if (reset) {
      try { clearCredentials(sessionStorage); } catch (err) { /* storage off */ }
    }
    syncSignOut();
    tabOnly = !hasLegacyLogin();
    emit();
  }
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    // A suspended tab may have missed a policy change. Expire first, before
    // resumeAuth notifies observers that can start private ESI reads.
    if (idleStarted) { readIdle(); checkIdle(); scheduleIdle(); }
    if (!desktop) resumeAuth(false);
  });
  window.addEventListener('storage', function (e) {
    if (idleStarted && (e.key === IDLE || e.key === null)) {
      readIdle(); checkIdle(); scheduleIdle();
      if (e.key === IDLE) return;
    }
    if (!desktop && (e.key === SIGNED_OUT || e.key === null)) {
      // Ignore a delayed event already handled during page restoration.
      if (e.key === SIGNED_OUT && e.newValue) {
        try { if (sessionStorage.getItem(SIGNED_OUT) === e.newValue) return; } catch (err) { /* blocked */ }
      }
      resumeAuth(true); return;
    }
    if (desktop || tabOnly) return;
    if (e.key === KEY || e.key === null) {
      if (!read().chars.length) loginEpoch++;
      var live = read().chars.map(function (c) { return String(c.id); });
      var known = new Set(Object.keys(tok).concat(Object.keys(refreshing), Object.keys(cache).map(function (k) { return k.split(' ')[0]; })));
      known.forEach(function (id) { if (live.indexOf(id) < 0) { delete tok[id]; discardReads(id); } });
    }
    if (e.key === KEY || e.key === PASS || e.key === null) emit();
  });   // another tab logged in or out

  window.WCSSO = {
    idle: { start: startIdle, days: function () { return idleDays; }, options: IDLE_OPTIONS.slice(), set: setIdle },
    sessionOnly: function () { return tabOnly; },
    featureScopes: featureScopes,
    enabled: enabled,
    SCOPES: SCOPES,
    EXTRA: EXTRA,
    has: has,
    available: available,
    login: login,
    lastLogin: lastLogin,
    resume: resume,
    logout: logout,
    logoutAll: logoutAll,
    use: use,
    esi: esi,
    keep: { get: keptGet, put: keptPut },
    renew: renew,
    chars: function () { return read().chars.map(function (c) { return { id: c.id, name: c.name, bad: !!c.bad }; }); },
    current: function () { var v = read(), c = v.chars.filter(function (x) { return x.id === v.cur; })[0]; return c ? { id: c.id, name: c.name, bad: !!c.bad } : null; },
    on: function (f) { subs.push(f); },
    member: member, tiers: tiers, best: best, recheck: recheck,
    PLAN: PLAN,
    key: function () { return login(null, KEY_PASS); },
    mine: function () { return login(null, MINE_PASS); },
    who: function () { return login(null, WHO_PASS); },
    onOut: function (f) { outSubs.push(f); },
    plain: plain, proof: proof,
    openFor: openFor,
    membershipKnown: settled,
    onMember: function (f) { allySubs.push(f); },
    CLIENT_ID: CLIENT_ID,
    pass: {
      login: function () { return login(null, true); },
      token: passToken,
      logout: passLogout,
      current: function () { var v = passRead(), c = v.chars.filter(function (x) { return x.id === v.cur; })[0]; return c ? { id: c.id, name: c.name } : null; }
    }
  };
  // one line typed into the console no longer gives a tier. It is a hurdle, not a lock: whoever runs a page can change all of it
  Object.defineProperty(window.WCSSO, 'member', { value: member, enumerable: true, writable: false, configurable: false });
  Object.defineProperty(window, 'WCSSO', { value: window.WCSSO, enumerable: true, writable: false, configurable: false });
})();
