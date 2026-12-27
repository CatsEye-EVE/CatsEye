/* The route check on the tool pages (gate camp check, route planner, capital jumps): type a start and a destination and
   see the gate kills, likely camps and highsec ganks of the last hour on the way, without opening the map.
   Made of the map's own parts, so both say the same: app/route.js (route search), app/gate-risk.js (the camp and gank
   rules) and app/killfeed.js (zKillboard's live feed). tools/feature_pages.js writes the form into the page and the
   system list (tools/route-data.js); the page has the addresses and the texts in data-files and data-t.
   Nothing is loaded and no request is made before the visitor touches the form or opens a link with a route in it.
   The feed shares the map's stored copy and its lease (wcmap:kf, wcmap:kfLease) with the same filters, so one browser
   reads it once and a map opened from here goes on where this page stopped. */
(function (root) {
  'use strict';
  var HOUR = 3600000, IDLE_SLOW = 15 * 60000;
  // Reading the past hour: 4 files a second (the map reads 2). The feed allows 15 a second per address, and the map or
  // the desktop app may be reading beside this page.
  var STEP = 250;

  // ---------- plain functions (tests/route-check.test.js) ----------
  // D = window.WC_ROUTES: r region names, s [id - 30000000, name, security x 10, region, flags (1 Pochven, 2 militia)], g gate pairs, n local names
  function graph(D) {
    var names = Object.create(null), byId = {}, S = D.s.map(function (r, i) {
      var f = r[4] || 0, s = { i: i, id: r[0] + 30000000, en: r[1], ds: r[2] / 10, region: D.r[r[3]], poch: !!(f & 1), fw: !!(f & 2), noRoute: r[1] === 'Zarzakh' };
      s.nm = (D.n && D.n[i]) || s.en;
      s.find = [s.en.toLowerCase()];
      if (s.nm !== s.en) s.find.push(s.nm.toLowerCase());
      names[s.nm] = (names[s.nm] || 0) + 1;
      byId[s.id] = i;
      return s;
    });
    S.forEach(function (s) {
      if (names[s.nm] > 1) {
        s.label = s.nm + ' (' + s.en + ')';
        s.find[1] = clean(s.label);   // the bare name needs a choice
      }
    });
    var adj = S.map(function () { return []; });
    for (var k = 0; k < D.g.length; k += 2) { adj[D.g[k]].push(D.g[k + 1]); adj[D.g[k + 1]].push(D.g[k]); }
    return { S: S, adj: adj, byId: byId, whAdj: [], thera: S.length };
  }
  function clean(q) { return String(q || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function exact(g, q) {
    q = clean(q);
    for (var i = 0; q && i < g.S.length; i++) if (g.S[i].find.indexOf(q) >= 0) return i;
    return -1;
  }
  // names that start with the text first, then names that hold it
  function suggest(g, q, max) {
    q = clean(q);
    if (!q) return [];
    var a = [], b = [];
    g.S.forEach(function (s) {
      var at = Math.min.apply(null, s.find.map(function (x) { var k = x.indexOf(q); return k < 0 ? 99 : k; }));
      if (at === 0) a.push(s.i); else if (at < 99) b.push(s.i);
    });
    var by = function (x, y) { return g.S[x].en.length - g.S[y].en.length || (g.S[x].en < g.S[y].en ? -1 : 1); };
    return a.sort(by).concat(b.sort(by)).slice(0, max || 8);
  }
  // what was typed as a system: its name, or the only one that starts that way
  function pick(g, q) {
    var i = exact(g, q);
    if (i >= 0) return i;
    q = clean(q);
    if (q.length < 3) return -1;
    var hit = g.S.filter(function (s) { return s.find.some(function (x) { return x.indexOf(q) === 0; }); });
    return hit.length === 1 ? hit[0].i : -1;
  }
  // "#route=<id>-<id>" as the map writes it, "#sys=<id>" for one system; x: avoided systems, p=safe: prefer highsec
  function readHash(h) {
    var p = String(h || '').replace(/^#/, '').split('&'), m = /^(?:route=(\d+)-(\d+)|sys=(\d+))$/.exec(p[0]), o = { avoid: [], safe: false };
    if (!m) return null;
    o.from = +(m[1] || m[3]); o.to = m[2] ? +m[2] : 0;
    p.slice(1).forEach(function (x) {
      if (/^x=[\d.]+$/.test(x)) o.avoid = x.slice(2).split('.').map(Number).filter(Boolean);
      if (x === 'p=safe') o.safe = true;
    });
    return o;
  }
  function writeHash(o) {
    return (o.to ? '#route=' + o.from + '-' + o.to : '#sys=' + o.from) + (o.avoid.length ? '&x=' + o.avoid.join('.') : '') + (o.safe ? '&p=safe' : '');
  }
  // feed rows by system: gates with their kills, and ganks
  function group(feed, byId) {
    var gates = {}, ganks = {};
    feed.rows.forEach(function (r) {
      var i = byId[r[3]], c;
      if (i == null) return;
      c = gates[i] = gates[i] || {};
      (c[r[4]] = c[r[4]] || []).push({ id: r[1], t: r[2], p: r[5] != null ? [r[5], r[6], r[7]] : null, att: r[8], bubble: !!(r[9] & 1), pod: !!(r[9] & 2), sb: !!(r[9] & 4) });
    });
    Object.keys(gates).forEach(function (i) { gates[i] = Object.keys(gates[i]).map(function (sg) { return { sg: +sg, list: gates[i][sg] }; }); });
    feed.ganks.forEach(function (r) { var i = byId[r[3]]; if (i != null) (ganks[i] = ganks[i] || []).push({ id: r[1], t: r[2], att: r[7].length }); });
    return { gates: gates, ganks: ganks };
  }
  function campable(s) { return s.ds < 0.5 && !s.poch; }
  function gankable(s) { return s.ds >= 0.5 && !s.poch; }
  /* one entry per system of the path: {i, state: 'hot' | 'warm' | '', gates: [{... gate-risk's summary, to (system index
     or -1), way: 'land' | 'leave' | 'off', ids: [[kill id, time]]}], ganks: [{id, t, att}]} */
  function judge(g, path, by, risk, info, now) {
    return path.map(function (i, n) {
      var s = g.S[i], out = { i: i, state: '', gates: [], ganks: [] };
      if (campable(s) && by.gates[i]) {
        var c = risk.camps(by.gates[i], now);
        out.state = c.status === 'camp' ? 'hot' : c.status ? 'warm' : '';
        out.gates = c.gates.map(function (x) {
          var d = info[x.sg] ? g.byId[info[x.sg][0]] : null, raw = by.gates[i].filter(function (y) { return y.sg === x.sg; })[0].list;
          return Object.assign({}, x, { to: d == null ? -1 : d,
            way: path.length < 2 || d == null ? '' : d === path[n + 1] ? 'leave' : d === path[n - 1] ? 'land' : 'off',
            ids: raw.filter(function (k) { return now - k.t < HOUR && near(k.p, info[x.sg]); }).sort(function (a, b) { return b.t - a.t; }).map(function (k) { return [k.id, k.t]; }) });
        }).sort(function (a, b) { return b.hot - a.hot || b.last - a.last; });
      } else if (gankable(s) && by.ganks[i]) {
        var k = risk.ganks(by.ganks[i], now);
        out.state = k.status === 'gank' ? 'hot' : k.status ? 'warm' : '';
        out.ganks = k.list;
      }
      return out;
    });
  }
  function near(p, at) {   // the kills gate-risk counts: within 300 km of the gate, or no position known
    return !p || !at || at[1] == null || Math.hypot(p[0] - at[1], p[1] - at[2], p[2] - at[3]) <= 300000;
  }
  function gateInfo(G) {   // data/gates.js: gate id -> [system behind it, x, y, z]
    var out = {}, g = G.g, u = G.u || 10000, id = 0;
    for (var n = 0; n + 4 < g.length; n += 5) { id += g[n]; out[id] = [30000000 + g[n + 1], g[n + 2] * u, g[n + 3] * u, g[n + 4] * u]; }
    return out;
  }
  var api = { graph: graph, exact: exact, suggest: suggest, pick: pick, readHash: readHash, writeHash: writeHash, group: group, judge: judge, gateInfo: gateInfo };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------- the page ----------
  var box = document.getElementById('rc');
  if (!box) return;
  var TX = JSON.parse(box.dataset.t), FILES = JSON.parse(box.dataset.files), BASE = box.dataset.base, jump = box.dataset.kind === 'jump';
  var form = box.querySelector('form'), from = document.getElementById('rcFrom'), to = document.getElementById('rcTo'), out = document.getElementById('rcOut'), msg = document.getElementById('rcMsg');
  var g = null, info = null, risk = null, route = null, avoid = [], coreP = null, feedP = null, drawT = 0, lastInput = Date.now(), pausedFeed = false;

  function t(k) { var a = arguments; return String(TX[k]).replace(/\{(\d)\}/g, function (_, n) { return a[+n + 1]; }); }
  function tn(k, n) { return n === 1 && TX[k + '1'] ? t(k + '1') : t(k, n); }
  function esc(x) { return String(x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k, d) { try { var v = localStorage.getItem('wcmap:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('wcmap:' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function script(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = function () { s.remove(); no(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function core() {   // the system list and the route search
    if (!coreP) coreP = Promise.all([script(FILES.data), jump ? null : script(FILES.route)]).then(function () { g = graph(root.WC_ROUTES); return g; }, function (e) { coreP = null; throw e; });
    return coreP;
  }
  function feedStart() {   // the kill feed, the rules and the gate positions
    if (jump) return Promise.resolve();
    if (!feedP) feedP = core().then(function () { return Promise.all([script(FILES.feed), script(FILES.risk), script(FILES.gates)]); }).then(function () {
      info = gateInfo(root.WC_GATES);
      risk = root.WCGateRisk.create(info);
      var at = function (id) { var i = g.byId[id]; return i == null ? null : g.S[i]; }, saved, watch = null;
      // Check at each kill, including the first after taking the lease. Parse only on change.
      function follows() {
        var raw, fl;
        try {
          raw = localStorage.getItem('wcmap:follows');
          if (raw === saved) return watch;
          fl = JSON.parse(raw);
        } catch (e) { return null; }
        saved = raw; watch = null;
        (Array.isArray(fl) ? fl : []).forEach(function (f) { if (f && f.id > 0) (watch = watch || {})[+f.id] = 1; });
        return watch;
      }
      root.WCFeed.init({
        keep: function (id) { var s = at(id); return !!s && campable(s); }, keepHs: function (id) { var s = at(id); return !!s && gankable(s); },
        keepFw: function (id) { var s = at(id); return !!s && s.fw; }, all: function () { return true; }, watch: follows,
        wait: function () { return Date.now() - lastInput > IDLE_SLOW ? 30000 : 0; }, step: STEP, onChange: soon, get: function (k) { return load(k, null); }, set: save
      });
      root.WCFeed.start();
      setInterval(tick, 10000);
      soon();
    }, function (e) { feedP = null; throw e; });
    return feedP;
  }
  function wake() {
    lastInput = Date.now();
    if (pausedFeed) { pausedFeed = false; root.WCFeed.start(); soon(); }
  }
  function tick() {   // kills age out of their windows without a new one; nobody there for an hour: stop reading
    if (!pausedFeed && Date.now() - lastInput > HOUR) { pausedFeed = true; root.WCFeed.stop(); }
    if (!document.hidden) draw();
  }
  function soon() { if (!drawT) drawT = setTimeout(function () { drawT = 0; draw(); }, 400); }

  function clock(ms) { var d = new Date(ms); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function ago(ms) { var m = Math.max(0, Math.floor(Date.now() / 60000) - Math.floor(ms / 60000)); return m < 1 ? t('now') : t('ago', m); }
  function sec(s) { return '<b class="rc-sec s' + Math.max(0, Math.min(10, Math.round(s.ds * 10))) + '">' + s.ds.toFixed(1) + '</b>'; }
  function say(text) { msg.textContent = text || ''; msg.hidden = !text; }

  // ---------- typing ----------
  function choose(input, s) {
    input.value = s ? s.label || s.nm : '';
    input.dataset.sys = s ? s.id : '';
  }
  // the system chosen, as long as its name still stands in the field: a browser can fill in another one without a word
  function selected(input) {
    var i = input.dataset.sys ? g.byId[input.dataset.sys] : null, s = i == null ? null : g.S[i];
    return s && clean(input.value) === clean(s.label || s.nm) ? i : pick(g, input.value);
  }
  function field(input, list) {
    var rows = [], on = -1;
    function close() { list.hidden = true; list.innerHTML = ''; rows = []; on = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    function mark() {
      [].forEach.call(list.children, function (li, n) { li.setAttribute('aria-selected', n === on ? 'true' : 'false'); });
      if (on >= 0) { input.setAttribute('aria-activedescendant', list.children[on].id); list.children[on].scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
    }
    function show() {
      if (!g || document.activeElement !== input) return;
      rows = suggest(g, input.value, 7);
      if (!rows.length || (rows.length === 1 && exact(g, input.value) === rows[0])) { close(); return; }
      on = -1;
      list.innerHTML = rows.map(function (i, n) {
        var s = g.S[i];
        return '<li role="option" id="' + list.id + n + '" data-n="' + n + '" aria-selected="false">' + sec(s) + '<span>' + esc(s.label || s.nm) + (!s.label && s.nm !== s.en ? ' <small>' + esc(s.en) + '</small>' : '') + '</span><small>' + esc(s.region) + '</small></li>';
      }).join('');
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
    }
    function take(n) { choose(input, g.S[rows[n]]); close(); say(''); if (input === from && !to.value) to.focus(); }
    input.addEventListener('input', function () { input.dataset.sys = ''; say(''); if (g) show(); else core().then(show, function () { say(t('loadErr')); }); });
    input.addEventListener('keydown', function (e) {
      if (e.isComposing || list.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); on = (on + (e.key === 'ArrowDown' ? 1 : rows.length + (on < 0 ? 0 : -1))) % rows.length; mark(); }
      else if (e.key === 'Enter' && on >= 0) { e.preventDefault(); take(on); }
      else if (e.key === 'Tab' && on >= 0) take(on);
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    input.addEventListener('blur', close);
    list.addEventListener('pointerdown', function (e) { e.preventDefault(); });   // keeps the field in focus until the click
    list.addEventListener('click', function (e) { var li = e.target.closest('li'); if (li) take(+li.dataset.n); });
    return { close: close };
  }
  var lists = [field(from, document.getElementById('rcFromL')), field(to, document.getElementById('rcToL'))];

  // ---------- the check ----------
  function mode() { var r = form.querySelector('[name="rcPref"]:checked'); return r ? r.value === 'safe' : false; }
  function read() {   // the two fields as system indexes, or null with the reason said
    var a = selected(from), b = clean(to.value) ? selected(to) : -2, bad = a < 0 ? from : b === -1 || (jump && b === -2) ? to : null;
    if (bad) {
      bad.focus();
      if (suggest(g, bad.value, 1).length) bad.dispatchEvent(new Event('input'));   // several fit: show them
      else say(clean(bad.value) ? t('unknown', bad.value.trim()) : t(jump ? 'need2' : 'need'));
      return null;
    }
    choose(from, g.S[a]); choose(to, g.S[b]);
    return { a: a, b: b < 0 || b === a ? -1 : b };
  }
  function run(keep) {
    lists.forEach(function (l) { l.close(); });
    say('');
    return core().then(function () {
      var e = read();
      if (!e) return;
      if (jump) {
        location.href = BASE + '#route=' + g.S[e.a].id + '-' + g.S[e.b < 0 ? e.a : e.b].id + '&s=' + document.getElementById('rcShip').value + '&j=' + document.getElementById('rcJdc').value + '&t=jump';
        return;
      }
      if (!keep) avoid = [];
      find(e);
      feedStart().catch(function () { say(t('loadErr')); });
      if (!keep && window.innerWidth < 700) { document.activeElement.blur(); out.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    }, function () { say(t('loadErr')); });
  }
  function find(e) {
    var r = e.b < 0 ? { path: [e.a], jumps: 0, risky: 0 } : root.WCRoute.findRoute(g, e.a, e.b, mode(), false, new Set(avoid.map(function (i) { return g.S[i].id; })));
    route = { a: e.a, b: e.b, path: r ? r.path : null, jumps: r ? r.jumps : 0, risky: r ? r.risky : 0 };
    try { history.replaceState(history.state, '', hash()); } catch (x) { /* sandboxed frame */ }
    draw();
  }
  function hash() { return writeHash({ from: g.S[route.a].id, to: route.b >= 0 ? g.S[route.b].id : 0, avoid: avoid.map(function (i) { return g.S[i].id; }), safe: mode() }); }
  function feedLine(f) {
    if (pausedFeed || (f && !f.on)) return ['stop', t('paused')];
    if (f && f.err) return ['stop', t(f.err === 'blocked' ? 'blocked' : f.err === 'busy' ? 'busy' : 'offline', clock(f.until || Date.now()))];
    if (!f || !risk || f.syncing || f.stale) return ['wait', t('connecting')];
    if (f.cover < 58) return ['wait', t('reading', f.cover)];
    return ['ok', t('live')];
  }
  function gateHtml(x) {
    var bits = [tn('kills', x.n), ago(x.last), tn('pilots', x.att)];
    if (x.sb) bits.push('<b>' + esc(t('sb')) + '</b>');
    if (x.bubble) bits.push('<b>' + esc(t('bubble')) + '</b>');
    if (x.pods) bits.push(esc(tn('pods', x.pods)));
    return '<div class="rc-ev"><p><b class="rc-tag ' + (x.hot ? 'hot' : 'warm') + '">' + esc(t(x.hot ? 'camp' : 'gateKill')) + '</b> ' + esc(x.to >= 0 ? t('gate', g.S[x.to].nm) : t('someGate')) +
      (x.way ? ' <span class="rc-way ' + x.way + '">' + esc(t(x.way)) + '</span>' : '') + '</p><p>' + bits.map(function (b, n) { return n < 3 ? esc(b) : b; }).join(' · ') + '</p>' + kmHtml(x.ids) + '</div>';
  }
  function kmHtml(ids) {
    return '<p class="rc-km">' + esc(t('kms')) + ' ' + ids.slice(0, 4).map(function (k) { return '<a href="https://zkillboard.com/kill/' + (+k[0]) + '/" target="_blank" rel="noopener">' + clock(k[1]) + '</a>'; }).join(' ') + (ids.length > 4 ? ' ' + esc(t('more', ids.length - 4)) : '') + '</p>';
  }
  function gankHtml(list, hot) {
    return '<div class="rc-ev"><p><b class="rc-tag ' + (hot ? 'hot' : 'warm') + '">' + esc(t(hot ? 'gank' : 'gankOld')) + '</b></p><p>' + esc([tn('kills', list.length), ago(list[0].t), tn('pilots', list[0].att)].join(' · ')) + '</p>' + kmHtml(list.map(function (x) { return [x.id, x.t]; })) + '</div>';
  }
  var drawn = '';
  function draw() {
    if (!route) return;
    if (!route.path) { put('<p class="rc-head">' + esc(t('noRoute')) + '</p>' + avoidHtml()); return; }
    var f = root.WCFeed && risk ? root.WCFeed.status() : null, line = feedLine(f), now = Date.now();
    var rows = f ? judge(g, route.path, group(root.WCFeed.snapshot(), g.byId), risk, info, now) : route.path.map(function (i) { return { i: i, state: '', gates: [], ganks: [] }; });
    var hot = rows.filter(function (r) { return r.state === 'hot'; }), warm = rows.filter(function (r) { return r.state === 'warm'; }), top = hot.length ? hot : warm, one = route.path.length === 1;
    var cover = f && line[0] !== 'stop' && !f.syncing && !f.stale ? f.cover : 0;
    var names = top.slice(0, 3).map(function (r) { return g.S[r.i].nm; }).join(', ') + (top.length > 3 ? ' ' + t('more', top.length - 3) : '');
    var head = hot.length ? t('hot', names) : warm.length ? t('warm', names) : cover ? t(one ? 'clear1' : 'clear', cover) : line[0] === 'stop' ? line[1] : t('connecting');
    var h = '<div class="rc-sum ' + (hot.length ? 'hot' : warm.length ? 'warm' : cover ? 'clear' : '') + '"><p class="rc-head">' + esc(head) + '</p>' +
      (!top.length && cover ? '<p>' + esc(t('notSafe')) + '</p>' : '') +
      (one ? '' : '<p class="rc-meta">' + esc(g.S[route.a].nm + ' → ' + g.S[route.b].nm + ' · ' + tn('jumps', route.jumps) + (route.risky ? ' · ' + t('risky', route.risky) : '')) + '</p>' +
        '<div class="rc-strip" aria-hidden="true">' + rows.map(function (r) { var s = g.S[r.i]; return '<i class="s' + Math.max(0, Math.min(10, Math.round(s.ds * 10))) + ' ' + r.state + '" title="' + esc(s.nm + ' ' + s.ds.toFixed(1)) + '"></i>'; }).join('') + '</div>') +
      (head === line[1] ? '' : '<p class="rc-feed ' + line[0] + '">' + esc(line[1]) + '</p>') + (line[0] === 'wait' ? '<progress max="60" value="' + cover + '"></progress>' : '') + '</div>' + avoidHtml();
    h += '<ol class="rc-list">' + rows.map(function (r, n) {
      var s = g.S[r.i], mid = n > 0 && n < rows.length - 1;
      return '<li class="' + r.state + '"><div class="rc-sys">' + sec(s) + '<a href="https://zkillboard.com/system/' + s.id + '/" target="_blank" rel="noopener">' + esc(s.nm) + '</a><small>' + esc(s.region) + '</small>' +
        (r.state && mid ? '<button type="button" data-avoid="' + r.i + '" aria-label="' + esc(t('avoid') + ' ' + s.nm) + '">' + esc(t('avoid')) + '</button>' : '') + '</div>' +
        r.gates.map(gateHtml).join('') + (r.ganks.length ? gankHtml(r.ganks, r.state === 'hot') : '') + '</li>';
    }).join('') + '</ol>';
    h += '<div class="rc-foot"><a class="cta" href="' + esc(BASE + (one ? '#sys=' + g.S[route.a].id : '#route=' + g.S[route.a].id + '-' + g.S[route.b].id + (avoid.length ? '&x=' + avoid.map(function (i) { return g.S[i].id; }).join('.') : ''))) + '">' + esc(t('open')) + '</a> <button type="button" data-copy>' + esc(t('link')) + '</button><p>' + esc(t('openNote')) + ' ' + esc(t('source')) + '</p></div>';
    put(h);
  }
  function avoidHtml() {
    return avoid.length ? '<p class="rc-avoid">' + esc(t('avoided')) + ' ' + avoid.map(function (i) { return '<button type="button" data-again="' + i + '" aria-label="' + esc(t('again', g.S[i].nm)) + '">' + esc(g.S[i].nm) + ' ×</button>'; }).join(' ') + '</p>' : '';
  }
  function put(h) {   // only when something changed: a link under the pointer or in focus stays
    if (h === drawn) return;
    var el = document.activeElement, key = el && out.contains(el) ? (el.getAttribute('href') || el.getAttribute('data-again') || (el.hasAttribute('data-copy') ? 'copy' : '')) : '';
    drawn = h; out.innerHTML = h; out.hidden = false;
    var hd = out.querySelector('.rc-head').textContent, live = document.getElementById('rcSay');
    if (live.textContent !== hd) live.textContent = hd;
    if (key) [].some.call(out.querySelectorAll('a,button'), function (x) { if ((x.getAttribute('href') || x.getAttribute('data-again') || (x.hasAttribute('data-copy') ? 'copy' : '')) === key) { x.focus({ preventScroll: true }); return true; } });
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
  box.addEventListener('focusin', function (e) { if (e.target.closest('form')) { core().catch(function () {}); if (!jump) feedStart().catch(function () {}); } });
  document.getElementById('rcSwap').addEventListener('click', function () {
    var v = from.value, id = from.dataset.sys;
    from.value = to.value; from.dataset.sys = to.dataset.sys || '';
    to.value = v; to.dataset.sys = id || '';
    if (route && from.value) run(true);
  });
  form.addEventListener('change', function (e) { if (e.target.name === 'rcPref' && route) run(true); });
  box.addEventListener('click', function (e) {
    var x = e.target.closest('[data-from]'), a = e.target.closest('[data-avoid]'), b = e.target.closest('[data-again]'), c = e.target.closest('[data-copy]');
    if (x) core().then(function () { choose(from, g.S[g.byId[x.dataset.from]]); choose(to, g.S[g.byId[x.dataset.to]]); run(); }, function () { say(t('loadErr')); });
    if (a) { avoid.push(+a.dataset.avoid); find(route); }
    if (b) { avoid = avoid.filter(function (i) { return i !== +b.dataset.again; }); find(route); }
    if (c) {
      var done = function () { c.textContent = t('copied'); setTimeout(function () { c.textContent = t('link'); }, 1500); };
      try { navigator.clipboard.writeText(location.href).then(done, function () { window.prompt(t('link'), location.href); }); } catch (err) { window.prompt(t('link'), location.href); }
    }
  });
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (n) { window.addEventListener(n, wake, { passive: true, capture: true }); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) draw(); });
  function fromHash() {   // a link with a route in it
    var h = jump ? null : readHash(location.hash);
    if (!h || (route && location.hash === hash())) return;
    core().then(function () {
      var a = g.byId[h.from], b = h.to ? g.byId[h.to] : -1;
      if (a == null || b == null) return;
      choose(from, g.S[a]); choose(to, g.S[b]);
      avoid = h.avoid.map(function (id) { return g.byId[id]; }).filter(function (i) { return i != null && i !== a && i !== b; }).slice(0, 50);
      form.querySelector('[value="' + (h.safe ? 'safe' : 'short') + '"]').checked = true;
      run(true);
    }, function () { say(t('loadErr')); });
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();
}(typeof window !== 'undefined' ? window : this));
