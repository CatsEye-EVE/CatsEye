/* Price tab: search in four languages, five hubs side by side, history chart, common lists, watchlist, market tree.
   Needs app/mkt.js and data/items*.js (loaded when the tab opens). map.js calls init(api), then show() / setLang(). */
(function () {
  'use strict';
  var Mkt = window.WCMkt;
  var api = null, I = null, byType = {}, gOf = {}, searchIdx = null, itemsLoad = null, langLoad = {};
  var st = { hub: 'jita', range: 90, page: null, sort: null, dir: -1, back: null, token: 0 };
  var rowData = {};   // hub key -> item index -> {sell, buy, chg7, vol, spark}
  var feeCfg = null;  // saved as wcmap:mktFees
  // same order as the name columns in the data (tools/build_map.py LANGS)
  var LIDX = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
  function langSrc(l) { return LIDX[l] != null && l !== 'en' ? 'data/items_' + l + '.js' : null; }
  var HISTORY_ROWS = 100;
  var ICON = 'https://images.evetech.net/types/';
  var C = {};   // chart colours of the current theme (app/theme.js), set by applyTheme()
  // Common lists: market groups (all items below them when deep) or fixed types. The materials are in the menu of the
  // Industry tab (app/util.js RAIL); the last two open from a saved page.
  var QUICK = [
    { key: 'min', mg: [1857] },                 // Minerals
    { key: 'ice', mg: [1033] },                 // Ice Products
    { key: 'moon', mg: [501] },                 // Raw Moon Materials
    { key: 'fuel', mg: [1870] },                // Fuel Blocks
    { key: 'pi', mg: [1332], deep: true },      // Planetary Materials, P0 to P4
    { key: 'gas', mg: [1859, 983], label: 'mkt.b.gas' },   // Fullerenes, Booster Gas Clouds
    { key: 'salv', mg: [1863] },                // Salvaged Materials
    { key: 'plex', types: [44992, 40520, 45635, 40519], label: 'mkt.b.plex' }   // PLEX, skill injectors, extractor
  ];

  var PI_GROUP = 1332, P0_GROUP = 1333;   // Planetary Materials, and what is only mined
  // The top market groups in the order players look for them, by group id (owner, 2026-12-25); one that is not here yet comes last.
  var FIRST = [4, 9, 11, 157, 955, 24, 475, 2, 150, 19, 477, 2202, 2203, 1320, 1922, 1954, 1396, 3628, 1659];

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function t() { return api.t.apply(null, arguments); }
  function lang() { return api.lang(); }
  function nlang() { return api.nameLang ? api.nameLang() : lang(); }
  function locale() { return LOCALE[lang()] || 'en-US'; }
  function hub() { return Mkt.hub(st.hub); }
  function hubName(h) { return api.sysName(h.system); }
  function placeName(h) { return h.station ? hubName(h) : t('mkt.global'); }
  function itemHub() { return item && item.hubs[0].key === 'global' ? item.hubs[0] : hub(); }

  // ---------- numbers ----------
  // formatters are cached: toLocaleString with options builds a new one on every call (~40x slower)
  var FMT = {};
  function nf(v, d) {
    var l = locale(), k = 'n' + l + d;
    return (FMT[k] || (FMT[k] = new Intl.NumberFormat(l, { minimumFractionDigits: d, maximumFractionDigits: d }))).format(Number(v));
  }
  function isk(v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v);
    if (a >= 1e12) return nf(v / 1e12, a >= 1e14 ? 1 : 2) + 'T';
    if (a >= 1e9) return nf(v / 1e9, 2) + 'B';
    if (a >= 1e6) return nf(v / 1e6, 2) + 'M';
    if (a >= 1000) return nf(v, 0);
    return nf(v, 2);
  }
  function fullIsk(v) { return v == null || !isFinite(v) ? '–' : nf(v, Math.abs(v) >= 100000 ? 0 : 2); }
  function qty(v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v);
    if (a >= 1e9) return nf(v / 1e9, 1) + 'B';
    if (a >= 1e6) return nf(v / 1e6, 1) + 'M';
    if (a >= 1e4) return nf(v / 1e3, 1) + 'K';
    return nf(v, a > 0 && a < 0.1 ? 2 : a < 10 && a % 1 ? 1 : 0);
  }
  function pctTxt(x) { return x == null || !isFinite(x) ? '–' : nf(x * 100, 1) + '%'; }
  function chgHtml(x) {
    if (x == null || !isFinite(x)) return '<span class="mdim">–</span>';
    var up = x > 0.0005, down = x < -0.0005;
    return '<span class="chg"><span class="chg-mark ' + (up ? 'up' : down ? 'down' : 'flat') + '" aria-hidden="true">' + (up ? '▲' : down ? '▼' : '–') + '</span>' +
      (up ? '+' : '') + esc(nf(x * 100, 1)) + '%</span>';
  }
  function day(d, opt) {   // opt always names a date field, so this matches toLocaleDateString
    var l = locale(), k = 'd' + l + JSON.stringify(opt);
    return (FMT[k] || (FMT[k] = new Intl.DateTimeFormat(l, Object.assign({ timeZone: 'UTC' }, opt)))).format(new Date(d * 864e5));
  }

  // ---------- data ----------
  var shipsLoad = null;
  function ensureData() {
    if (!itemsLoad) itemsLoad = (window.WC_ITEMS ? Promise.resolve() : api.loadScript('data/items.js')).then(prep).catch(function (e) { itemsLoad = null; throw e; });
    var N = window.WC_ITEMS_N || {};
    var names = [lang(), nlang()].map(function (l) {
      var src = langSrc(l);
      if (!src || N[l]) return Promise.resolve();
      if (!langLoad[l]) langLoad[l] = api.loadScript(src).catch(function (e) { delete langLoad[l]; throw e; });
      return langLoad[l];
    });
    // ships.js tells which ships carry a Tech II / faction mark; the market still opens if it fails
    if (!shipsLoad) shipsLoad = window.WC_SHIPS ? Promise.resolve() : api.loadScript('data/ships.js').catch(function () { shipsLoad = null; });
    return Promise.all([itemsLoad, shipsLoad].concat(names)).then(function () { searchIdx = null; });
  }
  function prep() {
    I = window.WC_ITEMS;
    I.kids = I.g.map(function () { return []; });
    I.direct = I.g.map(function () { return []; });
    I.tops = [];
    I.g.forEach(function (g, k) { gOf[g[0]] = k; if (g[1] >= 0) I.kids[g[1]].push(k); else I.tops.push(k); });
    I.t.forEach(function (r, k) { byType[r[0]] = k; I.direct[r[1]].push(k); });
    var place = function (g) { var n = FIRST.indexOf(I.g[g][0]); return n < 0 ? FIRST.length : n; };
    I.tops.sort(function (a, b) { return place(a) - place(b); });
    I.count = I.direct.map(function (d) { return d.length; });
    for (var k = I.g.length - 1; k >= 0; k--) if (I.g[k][1] >= 0) I.count[I.g[k][1]] += I.count[k];   // parents come first
  }
  function itemName(k) { var N = window.WC_ITEMS_N, l = nlang(), x = N && N[l] && N[l][k]; return x || I.n[k]; }
  function groupName(g) { var r = I.g[g], k = LIDX[lang()]; return (k != null && r[2 + k]) || r[3]; }
  function groupPath(g) { var p = []; while (g >= 0) { p.unshift(groupName(g)); g = I.g[g][1]; } return p.join(' › '); }
  var MISS_ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="6.5" y="6.5" width="19" height="19" rx="2" fill="none" stroke="#7d8a99" stroke-width="1.5" stroke-dasharray="3 2.5"/></svg>');
  function icon(k, size) {
    var r = I.t[k];
    var im = '<img class="micon" src="' + ICON + r[0] + '/' + (r[3] ? 'bp' : 'icon') + '?size=' + (size > 32 ? 64 : 32) + '" width="' + size + '" height="' + size +
      '" alt="" loading="lazy">';
    // ships get the game's Tech II / faction corner mark (not on blueprints, which have their own look)
    return !r[3] && window.WCUtil && window.WCUtil.metaWrap ? window.WCUtil.metaWrap(im, r[0], size) : im;
  }
  function watch() { var w = api.load('mktWatch', []); return Array.isArray(w) ? w : []; }
  function setWatch(w) { api.save('mktWatch', w); markNav(); }
  function isWatched(k) { return watch().indexOf(I.t[k][0]) >= 0; }
  function toggleWatch(k) {
    var id = I.t[k][0], w = watch(), at = w.indexOf(id);
    if (at >= 0) w.splice(at, 1); else w.push(id);
    setWatch(w);
  }
  function persist() {
    var p = st.page;
    api.save('mkt', { hub: st.hub, range: st.range, cmp: st.cmp || '', tab: st.tab || 'orders', scope: st.scope || 'hub',
      page: p && p.item != null && I ? { type: I.t[p.item][0] } : p && p.board ? { board: p.board } : null });
  }
  function restorePage(saved) {
    if (!saved) return { board: 'heat' };
    if (saved.type != null && byType[saved.type] != null) return { item: byType[saved.type] };
    if (saved.board && (saved.board === 'prod' || saved.board === 'econ' || saved.board === 'heat' || saved.board === 'watch' || saved.board === 'mine' || (saved.board === 'ap' && api.appraisal) || ((saved.board === 'assets' || saved.board === 'wallet' || saved.board === 'contracts') && asOk()) || saved.board.indexOf('q:') === 0 || gOf[+saved.board.slice(2)] != null)) return { board: saved.board };
    return { board: 'heat' };
  }

  // ---------- fees (sales tax, broker fee) ----------
  function langIdx() { var k = LIDX[lang()]; return k == null ? 1 : k; }
  function loadFees() {
    var f = api.load('mktFees', null), d = Mkt.FEE_DEFAULT;
    f = f && typeof f === 'object' ? f : {};
    var lvl = function (v, def) { return v == null || (f.v !== 2 && v === 4) ? def : v; };   // v1 saved the old default 4 with every change
    return { v: 2, on: f.on !== false, acc: lvl(f.acc, d.acc), br: lvl(f.br, d.br),
      hubs: f.hubs && typeof f.hubs === 'object' ? f.hubs : {}, sk: f.sk > 0 ? f.sk : 0, man: !!f.man, ss: f.ss > 0 ? f.ss : 0, stMan: !!f.stMan };
  }
  var feeDocBound = false;
  function saveFees() { api.save('mktFees', feeCfg); }
  function resetFees() { feeCfg = { v: 2, on: true, acc: Mkt.FEE_DEFAULT.acc, br: Mkt.FEE_DEFAULT.br, hubs: {}, sk: 0, man: false, ss: 0, stMan: false }; saveFees(); renderFeePanel(); refreshNumbers(); feeSkills(); }
  // skill levels from the logged-in character (esi-skills.read_skills): sk = the character they came from,
  // man = levels picked by hand since, which stops the automatic reading until "Load my skills" is pressed
  var SK_ACC = 16622, SK_BR = 3446, feeSkState = '';
  // A switch also invalidates the first read when the pilot switches back.
  var feePilot = 0, feeGen = 0, feeHand = { man: 0, stMan: 0 };   // feeHand: levels and standings typed so far. An answer asked for before that comes too late
  function feeRead(s) {
    var id = s ? s.c.id : 0;
    if (feePilot !== id) {
      feePilot = id; feeGen++;
      feeSkState = feeStState = '';
    }
    var gen = feeGen;
    return function () {
      var now = mineSso();
      return gen === feeGen && now && now.c.id === id;
    };
  }
  function feeSkills(force) {
    var s = mineSso(), current = feeRead(s);
    if (!s || feeSkState === 'busy' || (!force && feeCfg.man)) return;
    if (!s.A.enabled('skill', s.c.id)) {
      if (force) s.A.login(s.A.featureScopes(['skill']), false, s.c.id).catch(function () { if (!current()) return; feeSkState = 'fail'; renderFeeSk(); });
      else feeStandings();
      return;
    }
    feeSkState = 'busy'; renderFeeSk();
    var hand = feeHand.man;
    s.A.esi('/characters/' + s.c.id + '/skills/').then(function (r) {
      if (!current()) return;
      if (hand !== feeHand.man) { feeSkState = ''; renderFeeSk(); feeStandings(); return; }
      var all = (r.body && r.body.skills) || [];
      var lv = function (id) { var x = all.filter(function (k) { return k.skill_id === id; })[0]; return x ? Math.max(0, Math.min(5, x.active_skill_level | 0)) : 0; };
      var acc = lv(SK_ACC), br = lv(SK_BR), same = acc === feeCfg.acc && br === feeCfg.br && feeCfg.sk === s.c.id && !feeCfg.man;
      feeSkState = '';
      if (same) renderFeeSk();
      else { feeCfg.acc = acc; feeCfg.br = br; feeCfg.sk = s.c.id; feeCfg.man = false; saveFees(); renderFeePanel(); refreshNumbers(); }
      feeStandings();
    }, function () { if (!current()) return; feeSkState = 'fail'; renderFeeSk(); });
  }
  // base standings toward each hub's owner corporation and faction (esi-characters.read_standings, an extra scope asked
  // only from this button): ss = the character they came from, stMan = typed by hand since
  var ST_SCOPE = 'esi-characters.read_standings.v1', feeStState = '';
  function stGranted(s) { return !!(s && s.A.has && s.A.has(ST_SCOPE)); }
  function feeStandings(force) {
    var s = mineSso(), current = feeRead(s);
    if (!stGranted(s) || feeStState === 'busy' || (!force && feeCfg.stMan)) return;
    feeStState = 'busy'; renderFeeSk();
    var hand = feeHand.stMan;
    s.A.esi('/characters/' + s.c.id + '/standings/').then(function (r) {
      if (!current()) return;
      if (hand !== feeHand.stMan) { feeStState = ''; return renderFeeSk(); }
      var by = {}, same = feeCfg.ss === s.c.id && !feeCfg.stMan;
      (Array.isArray(r.body) ? r.body : []).forEach(function (x) {
        if (x && (x.from_type === 'faction' || x.from_type === 'npc_corp')) by[x.from_id] = Math.round((+x.standing || 0) * 100) / 100;
      });
      Mkt.HUBS.forEach(function (h) {
        var c = feeCfg.hubs[h.key] = feeCfg.hubs[h.key] || {}, fs = by[h.facId] || 0, cs = by[h.corpId] || 0;
        if (c.fs !== fs || c.cs !== cs) same = false;
        c.fs = fs; c.cs = cs;
      });
      feeStState = '';
      if (same) return renderFeeSk();
      feeCfg.ss = s.c.id; feeCfg.stMan = false;
      saveFees(); renderFeePanel(); refreshNumbers();
    }, function () { if (!current()) return; feeStState = 'fail'; renderFeeSk(); });
  }
  // the standings button: read them, or first ask CCP for the extra scope (the web page leaves for the login page)
  function feeStandingsBtn() {
    var s = mineSso(), current = feeRead(s);
    if (!s) return;
    if (stGranted(s)) { feeStandings(true); return; }
    s.A.login([ST_SCOPE], false, s.c.id).then(function () { if (current()) feeStandings(true); }, function () { if (!current()) return; feeStState = 'fail'; renderFeeSk(); });
  }
  function renderFeeSk() {
    var el = $('feeSk');
    if (!el || !feeCfg) return;
    var s = mineSso();
    if (!s) { el.innerHTML = '<span class="note">' + esc(t('fee.skNoLogin')) + '</span>'; return; }
    var msg = feeSkState === 'busy' ? t('fee.skBusy') : feeSkState === 'fail' ? t('fee.skFail') :
      feeCfg.man || feeCfg.sk !== s.c.id ? t('fee.skMan') : t('fee.skFrom', s.c.name);
    var ok = stGranted(s), stMsg = !ok ? (feeStState === 'fail' ? t('fee.stFail') : t('fee.stAsk')) : feeStState === 'busy' ? t('fee.skBusy') :
      feeStState === 'fail' ? t('fee.stFail') : feeCfg.stMan || feeCfg.ss !== s.c.id ? t('fee.skMan') : t('fee.stFrom', s.c.name);
    // updated in place: a click that blurs a standing field (change event) must still reach the button
    if (!el.querySelector('[data-fee="standings"]')) {
      el.innerHTML = '<span class="fee-sk-i"><button type="button" class="mbtn" data-fee="skills">' + esc(t('fee.skLoad')) + '</button><span class="note"></span></span>' +
        '<span class="fee-sk-i"><button type="button" class="mbtn" data-fee="standings">' + esc(t('fee.stLoad')) + '</button><span class="note"></span></span>';
    }
    var bt = el.querySelectorAll('button'), nt = el.querySelectorAll('.note');
    bt[0].disabled = feeSkState === 'busy'; nt[0].textContent = msg; nt[0].classList.toggle('mfail', feeSkState === 'fail');
    bt[1].disabled = feeStState === 'busy'; nt[1].textContent = stMsg; nt[1].classList.toggle('mfail', feeStState === 'fail');
  }
  function feeAt(key) { return Mkt.fees(feeCfg, key); }
  // Hauling for the hub-to-hub table: ship (cargo m3, EVE-Scout hole size, jump range), route kind, how to sell.
  var HAULERS = [
    { id: 'br', cargo: 10000, size: 1 }, { id: 'dst', cargo: 60000, size: 1 },
    { id: 'fr', cargo: 1000000, size: 3 }, { id: 'jf', cargo: 340000, size: 3, ly: 10 }
  ];
  var HAUL_ROUTES = ['short', 'safe', 'wh', 'jf'];
  var haulCfg = null;
  function loadHaul() {
    var c = api.load('mktHaul', {}) || {};
    haulCfg = { ship: HAULERS.some(function (h) { return h.id === c.ship; }) ? c.ship : 'dst',
      route: HAUL_ROUTES.indexOf(c.route) >= 0 ? c.route : 'short', sell: c.sell === 'sell' ? 'sell' : 'buy' };
  }
  function hauler() { return HAULERS.filter(function (h) { return h.id === haulCfg.ship; })[0]; }
  function haulKind() { return haulCfg.route === 'jf' && haulCfg.ship !== 'jf' ? 'short' : haulCfg.route; }
  function renderHaulCtl() {
    var box = $('mhaul');
    if (!box) return;
    var sel = function (key, opts) {
      return '<select data-haul="' + key + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (haulCfg[key] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    };
    box.innerHTML = '<label>' + esc(t('haul.ship')) + ' ' + sel('ship', HAULERS.map(function (h) { return [h.id, t('haul.' + h.id) + ' · ' + nf(h.cargo, 0) + ' m³']; })) + '</label>' +
      '<label>' + esc(t('haul.route')) + ' ' + sel('route', HAUL_ROUTES.filter(function (r) { return r !== 'jf' || haulCfg.ship === 'jf'; }).map(function (r) { return [r, t('haul.r.' + r)]; })) + '</label>' +
      '<span class="mseg" role="group">' + ['buy', 'sell'].map(function (m) {
        return '<button type="button" class="mode" data-haul-sell="' + m + '" aria-pressed="' + (haulCfg.sell === m) + '">' + esc(t(m === 'buy' ? 'mkt.viaBuy' : 'mkt.viaSell')) + '</button>';
      }).join('') + '</span>';
  }
  function onHaul(e) {
    var s = e.target.closest && e.target.closest('[data-haul]'), b = e.target.closest && e.target.closest('[data-haul-sell]');
    if (s) haulCfg[s.dataset.haul] = s.value;
    else if (b) haulCfg.sell = b.dataset.haulSell;
    else return;
    if (haulCfg.route === 'jf' && haulCfg.ship !== 'jf') haulCfg.route = 'short';
    api.save('mktHaul', haulCfg);
    renderHaulCtl(); renderTrade();
  }
  function pct2(x) { return nf(x * 100, 2) + '%'; }
  function renderFeeSum() {
    var s = $('mfeeSum');
    if (!s || !feeCfg) return;
    var f = feeAt(st.hub);
    s.textContent = t('fee.btn') + ' · ' + (feeCfg.on ? t('fee.sum', pct2(f.tax), pct2(f.broker)) : t('fee.offShort'));
  }
  function lvlOpts(v) { var o = ''; for (var i = 0; i <= 5; i++) o += '<option value="' + i + '"' + (i === +v ? ' selected' : '') + '>' + i + '</option>'; return o; }
  var FEE_LABEL = { fs: 'fee.fs', cs: 'fee.cs', own: 'fee.own' };
  function feeNum(key, k, v, min, max, step, off) {
    return '<td class="cnum" data-l="' + esc(t(FEE_LABEL[k])) + '"><input type="number" inputmode="decimal" data-fee-hub="' + key + '" data-k="' + k + '" min="' + min + '" max="' + max +
      '" step="' + step + '" value="' + (v != null && v !== '' ? esc(String(v)) : '') + '" placeholder="0"' + (off ? ' disabled' : '') + '></td>';
  }
  function renderFeePanel() {
    var box = $('mfeeBox');
    if (!box || !feeCfg) return;
    var L = langIdx();
    box.innerHTML = '<div class="mfee-head"><span>' + esc(t('fee.btn')) + '</span><button type="button" class="mfee-x" data-fee="close" aria-label="' + esc(t('close')) + '" title="' + esc(t('close')) + '">×</button></div>' +
      '<label class="chk fee-on"><input type="checkbox" data-fee="on"' + (feeCfg.on ? ' checked' : '') + '> ' + esc(t('fee.on')) + '</label>' +
      '<div class="fee-skills"><label>' + esc(t('fee.acc')) + ' <select data-fee="acc">' + lvlOpts(feeCfg.acc) + '</select></label><span class="fee-res" id="feeTax"></span>' +
      '<label>' + esc(t('fee.br')) + ' <select data-fee="br">' + lvlOpts(feeCfg.br) + '</select></label><span class="fee-res" id="feeBr"></span></div>' +
      '<div class="fee-sk" id="feeSk"></div>' +
      '<div class="mscroll"><table class="mtable fee-t"><thead><tr><th class="cname">' + esc(t('mkt.hub')) + '</th><th>' + esc(t('fee.where')) + '</th>' +
      '<th class="cnum">' + esc(t('fee.fs')) + '</th><th class="cnum">' + esc(t('fee.cs')) + '</th><th class="cnum">' + esc(t('fee.own')) + '</th>' +
      '<th class="cnum">' + esc(t('fee.broker')) + '</th></tr></thead><tbody>' +
      Mkt.HUBS.map(function (h) {
        var c = feeCfg.hubs[h.key] || {}, sv = !!c.st;
        return '<tr><td class="cname"><span class="fee-hub">' + esc(hubName(h)) + '</span><span class="fee-own">' + esc(h.corp[L] + ' · ' + h.faction[L]) + '</span></td>' +
          '<td class="fee-where" data-l="' + esc(t('fee.where')) + '"><select data-fee-hub="' + h.key + '" data-k="st"><option value="0"' + (sv ? '' : ' selected') + '>' + esc(t('fee.npc')) + '</option>' +
          '<option value="1"' + (sv ? ' selected' : '') + '>' + esc(t('fee.struct')) + '</option></select></td>' +
          feeNum(h.key, 'fs', c.fs, -10, 10, 0.01, sv) + feeNum(h.key, 'cs', c.cs, -10, 10, 0.01, sv) + feeNum(h.key, 'own', c.own, 0, 100, 0.1, !sv) +
          '<td class="cnum fee-out" id="feeHub_' + h.key + '"></td></tr>';
      }).join('') + '</tbody></table></div>' +
      qTip(t('fee.note'), t('q.fee')) +
      '<div class="mfee-foot"><button type="button" class="mbtn" data-fee="reset">' + esc(t('fee.reset')) + '</button>' +
      '<button type="button" class="mbtn" data-fee="close">' + esc(t('close')) + '</button></div>';
    renderFeeNums(); renderFeeSk();
  }
  function renderFeeNums() {
    var tx = $('feeTax'), br = $('feeBr'), on = Object.assign({}, feeCfg, { on: true });
    if (tx) tx.textContent = '→ ' + t('fee.tax') + ' ' + pct2(Mkt.salesTax(feeCfg.acc));
    if (br) br.textContent = '→ ' + t('fee.broker') + ' ' + pct2(Mkt.brokerFee(feeCfg.br, 0, 0)) + ' (' + t('fee.npc') + ')';
    Mkt.HUBS.forEach(function (h) { var c = $('feeHub_' + h.key); if (c) c.textContent = pct2(Mkt.fees(on, h.key).broker); });
    renderFeeSum();
  }
  function onFeeInput(e) {
    var el = e.target, k = el.dataset.fee, hk = el.dataset.feeHub;
    if (!k && !hk) return;
    if (k === 'on') feeCfg.on = el.checked;
    else if (k === 'acc' || k === 'br') { feeCfg[k] = +el.value; feeCfg.man = true; feeHand.man++; renderFeeSk(); }
    else if (hk) {
      var c = feeCfg.hubs[hk] = feeCfg.hubs[hk] || {}, f = el.dataset.k;
      if (f === 'st') { c.st = el.value === '1'; saveFees(); renderFeePanel(); refreshNumbers(); return; }
      var v = el.value === '' ? null : +el.value;
      c[f] = v == null || !isFinite(v) ? null : v;
      if (f === 'fs' || f === 'cs') { feeCfg.stMan = true; feeHand.stMan++; renderFeeSk(); }
    } else return;
    saveFees(); renderFeeNums(); refreshNumbers();
  }
  // what the margin numbers on the page mean (definition + whether fees are in)
  function feeNote(trade) {
    if (trade) return t(feeCfg.on ? 'mkt.tradeNoteFee' : 'mkt.tradeNote');
    return t('mkt.marginNote') + ' ' + t(feeCfg.on ? 'fee.inMargin' : 'fee.notInMargin');
  }
  function refreshNumbers() {
    if (st.page && st.page.item != null && item) { renderHubRows(); renderTrade(); }
    else if (board) renderBoardRows();
    var a = $('mfeeNote'), b = $('mfeeNote2');
    if (a) a.textContent = feeNote(a.dataset.trade === '1');
    if (b) b.textContent = feeNote(true);
  }

  // ---------- search ----------
  function buildSearch() {
    var A = window.WC_ITEMS_N || {}, N = A[lang()], M = nlang() !== lang() ? A[nlang()] : null;
    searchIdx = I.n.map(function (en, k) {
      var loc = N && N[k], alt = M && M[k];
      return (loc ? String(loc).toLowerCase() + '\u0001' : '') + (alt ? String(alt).toLowerCase() + '\u0001' : '') + en.toLowerCase();
    });
  }
  // what players type for items whose client name has no Korean
  var ALIAS = { '플렉스': 44992, '플렉': 44992 };
  // Korean initial consonants: 플렉스 -> ㅍㄹㅅ, so "ㅍㄹㅅ" finds it
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', choIdx = null;
  function cho(str) {
    return str.replace(/[\uac00-\ud7a3]/g, function (ch) { return CHO.charAt(Math.floor((ch.charCodeAt(0) - 0xac00) / 588)); });
  }
  function search(q) {
    q = q.trim().toLowerCase();
    if (!q || !I) return [];
    if (!searchIdx) { buildSearch(); choIdx = null; }
    var idx = searchIdx;
    if (/[\u3131-\u314e]/.test(q)) { q = cho(q); idx = choIdx = choIdx || searchIdx.map(cho); }
    var a = [], b = [], c = [];
    Object.keys(ALIAS).forEach(function (w) { if (w.indexOf(q) === 0 && byType[ALIAS[w]] != null && a.indexOf(byType[ALIAS[w]]) < 0) a.push(byType[ALIAS[w]]); });
    for (var k = 0; k < idx.length; k++) {
      var s = idx[k], x = s.indexOf(q);
      if (x < 0) continue;
      var before = x ? s.charAt(x - 1) : '';
      if (!x || before === '\u0001') a.push(k);
      else if (a.length < 30) {
        if (/[\s\-(']/.test(before)) b.push(k);
        else if (a.length + b.length < 30) c.push(k);
      }
    }
    // within each match class: items traded in The Forge first (heat.json, ISK a day), collectibles and blueprints last
    var rank = searchRank(), order = function (p, r) {
      return (rank[I.t[p][0]] || 0) - (rank[I.t[r][0]] || 0) || I.n[p].length - I.n[r].length || p - r;
    };
    // A common first letter can match most of the catalogue. Rank only classes that reach the list.
    var out = a.sort(order).slice(0, 30);
    if (out.length < 30) out = out.concat(b.sort(order).slice(0, 30 - out.length));
    if (out.length < 30) out = out.concat(c.sort(order).slice(0, 30 - out.length));
    return out;
  }
  // market groups sorted after everything else: blueprints, apparel, special edition assets, personalization, ship SKINs
  var SEARCH_LAST = { 2: 1, 1396: 1, 1659: 1, 3628: 1, 1954: 1 }, rankMap = null, rankHeat = null;
  function searchRank() {
    if (rankMap && rankHeat === heat) return rankMap;
    var m = {}, topOf = I.g.map(function (g) { return g; });
    for (var k = 0; k < I.g.length; k++) if (I.g[k][1] >= 0) topOf[k] = topOf[I.g[k][1]];   // parents come first
    I.t.forEach(function (r) { if (SEARCH_LAST[topOf[r[1]][0]]) m[r[0]] = 1e6; });
    if (heat) heat.t.forEach(function (r, n) { m[r[0]] = n - 1e4; });
    rankHeat = heat; rankMap = m;
    return m;
  }
  // sPick: the item last opened from the list, marked again when the list comes back for the same words
  var sugg = [], sIdx = 0, sPick = -1;
  function showSuggest() {
    var ul = $('msug');
    if (!sugg.length) { ul.hidden = true; ul.innerHTML = ''; return; }
    ul.innerHTML = sugg.map(function (k, n) {
      // long names (Standup L-Set ... I / II) are cut to the box: the whole name and group show on hover
      var name = itemName(k), group = groupName(I.t[k][1]);
      return '<li role="option" data-k="' + k + '" class="' + (n === sIdx ? 'on' : '') + '" title="' + esc(name + '\n' + group) + '">' + icon(k, 24) +
        '<span class="sname">' + esc(name) + '</span><span class="smeta">' + esc(group) + '</span></li>';
    }).join('');
    ul.hidden = false;
    var on = ul.querySelector('li.on');
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  }

  // ---------- skeleton ----------
  function skeleton() {
    var root = $('mkt');
    root.innerHTML =
      '<div class="mkt-top">' +
      '<div class="search mkt-search"><label class="sr" for="mq"></label><input id="mq" type="search" autocomplete="off" spellcheck="false">' +
      '<ul class="suggest" id="msug" role="listbox" hidden></ul></div>' +
      '<div class="modes mkt-hubs" id="mhubs" role="radiogroup"></div>' +
      '<details class="mfee" id="mfee"><summary id="mfeeSum"></summary><div class="mfee-panel" id="mfeeBox"></div></details></div>' +
      '<nav class="mkt-nav" id="mnav"></nav>' +
      '<div class="mkt-main" id="mmain" tabindex="-1"></div><div class="mkt-main" id="mktAp" hidden></div>';
    var q = $('mq');
    // the list comes back for the words still in the box: on a click or focus, or the down arrow
    var reopen = function () {
      if (sugg.length) return false;
      sugg = search(q.value);
      var at = sugg.indexOf(sPick);
      sIdx = at >= 0 ? at : 0;
      showSuggest();
      return sugg.length > 0;
    };
    q.addEventListener('input', function () { sIdx = 0; sugg = search(q.value); showSuggest(); });
    q.addEventListener('focus', reopen);
    q.addEventListener('click', reopen);
    q.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && !sugg.length) { if (reopen()) e.preventDefault(); }
      else if (e.key === 'ArrowDown' && sugg.length) { sIdx = (sIdx + 1) % sugg.length; showSuggest(); e.preventDefault(); }
      else if (e.key === 'ArrowUp' && sugg.length) { sIdx = (sIdx + sugg.length - 1) % sugg.length; showSuggest(); e.preventDefault(); }
      else if (e.key === 'Enter' && sugg.length) { openItem(sugg[sIdx], true); e.preventDefault(); }
      else if (e.key === 'Escape') { sugg = []; showSuggest(); }
    });
    q.addEventListener('blur', function () { setTimeout(function () { sugg = []; showSuggest(); }, 150); });
    $('msug').addEventListener('mousedown', function (e) {
      var li = e.target.closest('li[data-k]');
      if (li) { e.preventDefault(); openItem(+li.dataset.k, true); }
    });
    root.addEventListener('click', onClick);
    // toggle does not bubble: caught on the way down, so a fold (character list, day table) stays as left over repaints
    root.addEventListener('toggle', function (e) { var k = e.target.dataset && e.target.dataset.keep; if (k) keepOpen[k] = e.target.open; }, true);
    // chart columns and points are SVG groups, not buttons: Enter and Space press them too
    root.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('g[data-act]')) { e.preventDefault(); onClick(e); }
    });
    root.addEventListener('pointermove', function (e) { if (st.page && st.page.board === 'heat' && heat) heatTip(e); });
    root.addEventListener('pointerleave', function () { var tip = $('hmTip'); if (tip) tip.hidden = true; });
    root.addEventListener('change', function (e) { if (e.target.closest('[data-haul]')) onHaul(e); });
    root.addEventListener('click', function (e) { if (e.target.closest('[data-haul-sell]')) onHaul(e); });
    var fee = $('mfee');
    fee.addEventListener('change', onFeeInput);
    fee.addEventListener('input', function (e) { if (e.target.type === 'number') onFeeInput(e); });
    fee.addEventListener('click', function (e) {
      if (e.target.closest('[data-fee="reset"]')) resetFees();
      else if (e.target.closest('[data-fee="skills"]')) feeSkills(true);
      else if (e.target.closest('[data-fee="standings"]')) feeStandingsBtn();
      else if (e.target.closest('[data-fee="close"]')) fee.open = false;
    });
    fee.addEventListener('toggle', function () { if (fee.open) { renderFeePanel(); feeSkills(); } });
    if (!feeDocBound) {   // the panel covers the summary on phones: close on a tap outside and on Escape
      feeDocBound = true;
      document.addEventListener('click', function (e) { var f = $('mfee'); if (f && f.open && e.target.isConnected && !f.contains(e.target)) f.open = false; });
      document.addEventListener('keydown', function (e) { var f = $('mfee'); if (e.key === 'Escape' && f && f.open) f.open = false; });
    }
  }
  function onClick(e) {
    var cat = e.target.closest('[data-cat]');
    if (cat) { openCat(+cat.dataset.cat); return; }
    var el = e.target.closest('[data-hub],[data-board],[data-item],[data-g],[data-sort],[data-range],[data-act],[data-tab],[data-scope],[data-sys]');
    if (!el) return;
    if (el.dataset.sys) { if (api.goSys) api.goSys(+el.dataset.sys); return; }
    if (el.dataset.act && asAct(el.dataset.act, el)) return;
    if (el.dataset.tab) { if (item) { item.tab = st.tab = el.dataset.tab; persist(); renderTab(); } }
    else if (el.dataset.scope) { if (item) { item.scope = st.scope = el.dataset.scope; persist(); renderTab(); } }
    else if (el.dataset.hub) {
      st.hub = el.dataset.hub; if (st.cmp === st.hub) st.cmp = ''; persist(); renderHubs();
      if (item && st.page && st.page.item != null) { renderHubRows(); renderTrade(); renderTab(); } else renderPage();
      var ma = document.querySelector('.mine-add .note'); if (ma) ma.textContent = t('mine.addAt', hubName(itemHub()));
    }
    else if (el.dataset.board) { if (el.dataset.board === 'assets') { asF.sys = 0; if (api.askLogin) api.askLogin(); } openBoard(el.dataset.board); }
    else if (el.dataset.g) { toggleGroup(el); }
    else if (el.dataset.sort) { var k = el.dataset.sort; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = k === 'name' ? 1 : -1; } renderBoardRows(); }
    else if (el.dataset.range) { st.range = +el.dataset.range; persist(); renderItemChart(); }
    else if (el.dataset.act === 'moreB' || el.dataset.act === 'moreS') { if (item) { item[el.dataset.act === 'moreB' ? 'nB' : 'nS'] += 20; renderTab(); } }
    else if (el.dataset.act === 'bkrow') { el.classList.toggle('open'); }
    else if (el.dataset.act === 'star') { e.stopPropagation(); toggleWatch(+el.dataset.k); el.classList.toggle('on', isWatched(+el.dataset.k)); el.textContent = isWatched(+el.dataset.k) ? '★' : '☆'; if (st.page && st.page.board === 'watch') renderPage(); }
    else if (el.dataset.act === 'watch') { toggleWatch(st.page.item); el.textContent = t(isWatched(st.page.item) ? 'mkt.watchDel' : 'mkt.watchAdd'); el.classList.toggle('on', isWatched(st.page.item)); }
    else if (el.dataset.act === 'copy') { copyName(el); }
    else if (el.dataset.act === 'page') { api.toPage(el.dataset.page, { type: item.id }); }
    else if (el.dataset.act === 'haulrep') { api.toPage('haul', { a: itemHub().system, b: Mkt.hub(el.dataset.to).system, text: I.n[item.k] + '\t' + el.dataset.q, ship: haulCfg.ship, sell: haulCfg.sell }); }
    else if (el.dataset.act === 'mineGrant') {
      var pilot = mineSso();
      if (pilot) pilot.A.login([ORD_SCOPE], false, pilot.c.id).catch(function () { el.textContent = t('sso.eDeny') + ' · ' + t('mine.grant'); });
    }
    else if (el.dataset.act === 'mineRetry') { mineFailed = false; mineGame = null; renderMine(); }
    else if (el.dataset.act === 'mineAdd') { mineAdd(); }
    else if (el.dataset.act === 'mineDel') { mineDel(+el.dataset.n); }
    else if (el.dataset.act === 'mineHistory') api.showOrderHistory();
    else if (el.dataset.act === 'mineAlert') { api.save('mineAlert', !mineAlertOn()); renderMine(); }
    else if (el.dataset.act === 'mineG') { mineToggle(el.dataset.mg); }
    else if (el.dataset.act === 'back') { if (st.back) { st.page = st.back; st.back = null; persist(); markNav(); renderPage(); if (api.nav) api.nav(); } }
    else if (el.dataset.act === 'hspan') { heatSpan = +el.dataset.d; api.save('mktHeat', { span: heatSpan }); renderHeat(); }
    else if (el.dataset.act === 'htable') { heatTable = !heatTable; renderHeat(); }
    else if (el.dataset.item) { openItem(+el.dataset.item); }
  }
  function copyName(btn) {
    var name = itemName(st.page.item), done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = t('copy'); }, 1500); };
    try { navigator.clipboard.writeText(name).then(done, function () {}); } catch (e) { /* no clipboard */ }
  }

  // ---------- header: hubs ----------
  function renderHubs() {
    $('mhubs').innerHTML = Mkt.HUBS.map(function (h) {
      return '<button type="button" class="mode" role="radio" data-hub="' + h.key + '" aria-checked="' + (h.key === st.hub) + '">' + esc(hubName(h)) + '</button>';
    }).join('');
    renderFeeSum();
  }

  // ---------- left: lists and the market tree ----------
  function quickName(q) { return q.label ? t(q.label) : q.mg && gOf[q.mg[0]] != null ? groupName(gOf[q.mg[0]]) : q.key; }
  function renderNav() {
    if (!I) return;
    var cur = st.page && st.page.board;
    var nb = function (key, label, ct) {
      return '<button type="button" class="mnav-btn' + (cur === key ? ' on' : '') + '" data-board="' + key + '">' + esc(label) + (ct != null ? ' <span class="ct">' + ct + '</span>' : '') + '</button>';
    };
    var ap = api.appraisal ? nb('ap', '≡ ' + t('util.ap')) : '';
    if (ap && api.appraisalPage) {
      ap = '<div class="unav-row mnav-ap">' + ap + '<a class="unav-ext" href="' + esc(api.appraisalPage) +
        '" target="_blank" rel="noopener noreferrer" title="' + esc(t('dp.ownTip')) + '" aria-label="' + esc(t('util.ap') + ' · ' + t('dp.own')) + '">↗</a></div>';
    }
    // market pages first, then what belongs to the logged-in characters
    var h = '<div class="mnav-chips"><div class="mnav-list mnav-top">' + nb('heat', '▦ ' + t('mkt.ov')) + nb('econ', '◫ ' + econName()) + nb('watch', '★ ' + t('mkt.watch'), watch().length) + ap + '</div>' +
      '<div class="mnav-h">' + esc(t('mkt.my')) + '</div><div class="mnav-list">' + nb('mine', '◆ ' + t('mine.title'), mineCount()) +
      (asOk() ? nb('assets', '◈ ' + t('as.title')) + nb('contracts', '▤ ' + t('ct.title')) + nb('wallet', '⇄ ' + t('wl.title')) : '') + '</div></div>' +
      // open from the start on wide screens; phones have the groups as buttons on the first page
      '<details class="mnav-tree" id="mtreeBox"' + ((st.treeOpen == null ? !narrow() : st.treeOpen) ? ' open' : '') + '><summary class="mnav-h">' + esc(t('mkt.tree')) + '</summary><div class="tree" id="mtree">' +
      I.tops.map(treeNode).join('') + '</div></details>';
    $('mnav').innerHTML = h;
    $('mtreeBox').addEventListener('toggle', function () { st.treeOpen = this.open; });
    markNav();
  }
  function narrow() { return !!window.matchMedia && window.matchMedia('(max-width: 860px)').matches; }
  // a group button of the first page (phones): the tree opens at that group
  function openCat(g) {
    var btn = $('mtree').querySelector('.tbtn[data-g="' + g + '"]');
    if (!btn) return;
    $('mtreeBox').open = true;
    if (btn.getAttribute('aria-expanded') !== 'true') toggleGroup(btn);
    btn.scrollIntoView({ block: 'start' });
    btn.focus({ preventScroll: true });
  }
  // update selection and counts in place so open tree branches stay open
  function markNav() {
    if (!I || !$('mtree')) return;
    var cur = st.page && st.page.board;
    document.querySelectorAll('#mnav [data-board]').forEach(function (b) { b.classList.toggle('on', b.dataset.board === cur); });
    document.querySelectorAll('#mtree .tbtn').forEach(function (b) { b.classList.toggle('on', cur === 'g:' + I.g[+b.dataset.g][0]); });
    var ct = document.querySelector('#mnav [data-board="watch"] .ct'), cm = document.querySelector('#mnav [data-board="mine"] .ct');
    if (ct) ct.textContent = watch().length;
    if (cm) cm.textContent = mineCount();
  }
  function treeNode(g) {
    var hasKids = I.kids[g].length > 0;
    return '<div class="tnode"><button type="button" class="tbtn" data-g="' + g + '" aria-expanded="false">' +
      '<span class="tarrow" aria-hidden="true">' + (hasKids ? '▸' : '·') + '</span><span class="tname">' + esc(groupName(g)) + '</span><span class="ct">' + I.count[g] + '</span></button>' +
      (hasKids ? '<div class="tkids" hidden></div>' : '') + '</div>';
  }
  function toggleGroup(btn) {
    var g = +btn.dataset.g, box = btn.nextElementSibling;
    if (I.direct[g].length) openBoard('g:' + I.g[g][0]);
    if (!box) return;
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    btn.querySelector('.tarrow').textContent = open ? '▾' : '▸';
    if (open && !box.childElementCount) box.innerHTML = I.kids[g].map(treeNode).join('');
    box.hidden = !open;
  }

  // ---------- my orders: game orders (optional login, esi-markets.read_character_orders) and prices typed by hand ----------
  // each row is held against the best other order at the same place: a sell order against cheaper sellers, a buy order
  // against higher bids (buy ranges are not counted). Checked every MINE_MS while the page is open; a new undercut alerts once.
  // Orders of one item, side and place make one group: one row when alone, else a folding header row (the best of
  // my prices against the best other order) with the orders under it; the undercut alert is per group.
  var ORD_SCOPE = 'esi-markets.read_character_orders.v1', mineFailed = false;
  function ordersGranted(s) { return !!s && s.A.has(ORD_SCOPE, s.c.id); }
  var MINE_MS = 300000, MINE_MAX = 50, mineGame = null, mineOf = 0, mineSeen = {}, mineRes = {}, mineOpen = null;
  var mineTable = 0, mineRead = 0, mineLoading = false, minePendingAlerts = new Set();
  function mineAlertOn() { return api.load('mineAlert', true) !== false; }   // wcmap:mineAlert, off: the table still updates
  function mineManual() {
    var m = api.load('mktMine', []);
    return Array.isArray(m) ? m.filter(function (x) { return x && x.type > 0 && x.price > 0 && Mkt.HUBS.some(function (h) { return h.key === x.hub; }); }) : [];
  }
  function mineSso() { var A = api.sso && api.sso(), c = A && A.current(); return c && !c.bad ? { A: A, c: c } : null; }
  function mineRows() {
    var out = (mineGame || []).map(function (o) {
      return { key: 'o' + o.order_id, id: o.order_id, type: o.type_id, region: o.region_id, loc: o.location_id, buy: !!o.is_buy_order, price: o.price, game: true };
    });
    mineManual().forEach(function (x, n) {
      var h = Mkt.hub(x.hub);
      out.push({ key: 'm' + x.type + x.hub + x.side + x.price, n: n, type: x.type, region: h.region, loc: h.station, buy: x.side === 'b', price: x.price, game: false });
    });
    return out;
  }
  function mineCount() { return mineRows().length; }
  function mineGroups(rows) {
    var by = {}, out = [];
    rows.forEach(function (r) {
      var k = r.type + ':' + r.loc + ':' + (r.buy ? 'b' : 's'), g = by[k];
      if (!g) { g = by[k] = { key: k, rows: [], buy: r.buy }; out.push(g); }
      g.rows.push(r);
    });
    out.forEach(function (g) { g.rows.sort(function (a, b) { return g.buy ? b.price - a.price : a.price - b.price; }); });
    return out;
  }
  function mineIsOpen(k) { if (!mineOpen) mineOpen = api.load('mineOpen', {}) || {}; return !!mineOpen[k]; }
  function mineToggle(k) {
    mineIsOpen(k);
    if (mineOpen[k]) delete mineOpen[k]; else mineOpen[k] = 1;
    var all = mineGroups(mineRows()), keep = {};
    all.forEach(function (x) { if (mineOpen[x.key]) keep[x.key] = 1; });
    mineOpen = keep; api.save('mineOpen', mineOpen);
    var tb = document.querySelector('#mmain tbody[data-mine-g="' + k + '"]'), g = all.filter(function (x) { return x.key === k; })[0];
    if (tb && g) tb.outerHTML = mineGroupHtml(g);
  }
  function mineFetch() {
    var s = mineSso(), id = ordersGranted(s) ? s.c.id : 0, read = ++mineRead;
    if (mineOf !== id) {
      minePendingAlerts.clear(); mineRes = {};
      if (api.clearOrderHistory) api.clearOrderHistory();
    }
    if (!id || mineOf !== id) { mineFailed = false; mineGame = null; mineOf = id; }
    mineLoading = !!id;
    if (!id) return Promise.resolve(true);
    // A late list for the same character must not restart checks for orders already filled.
    return s.A.esi('/characters/' + id + '/orders/').then(function (r) {
      if (read !== mineRead) return false;
      mineLoading = false;
      mineFailed = !r || !Array.isArray(r.body) || !r.body.every(function (o) {
        return o && [o.order_id, o.type_id, o.region_id, o.location_id].every(function (v) { return Number.isSafeInteger(v) && v > 0; }) &&
          Number.isFinite(o.price) && o.price > 0 && (o.is_buy_order == null || typeof o.is_buy_order === 'boolean');
      });
      mineGame = mineFailed ? [] : r.body;
      // A modified order can keep its ID. Its last comparison was for the previous price.
      mineGame.forEach(function (o) {
        var k = 'o' + o.order_id;
        if (mineRes[k] && mineRes[k].price !== o.price) delete mineRes[k];
      });
      return true;
    }, function () {
      if (read !== mineRead) return false;
      mineLoading = false; mineFailed = true; mineGame = [];
      return true;
    });
  }
  // The order book and My orders can open while the same list is on its way.
  function mineInitial() {
    if (mineLoading) return;
    mineFetch().then(function (current) {
      if (!current) return;
      if (!mineFailed) markNav();
      if (st.page && st.page.board === 'mine') renderMine();
      else if (item && item.tab === 'orders') renderTab();
    });
  }
  function mineChanged(previous) {
    if (previous === mineGame) return false;
    if (!previous || !mineGame || previous.length !== mineGame.length) return true;
    return mineGame.some(function (o, i) { return o.order_id !== previous[i].order_id || o.price !== previous[i].price; });
  }
  // Orders at the same station on the same side share one competing price.
  function mineCheck(g, own) {
    var r = g.rows[0];
    return Mkt.orders(r.region, r.type).then(function (rows) {
      var best = null, sys = null;
      rows.forEach(function (o) {
        if (o.location_id !== r.loc) return;
        sys = sys || o.system_id;
        if (own[o.order_id] || !!o.is_buy_order !== r.buy) return;
        if (best == null || (r.buy ? o.price > best : o.price < best)) best = o.price;
      });
      return { best: best, sys: sys };
    });
  }
  function mineName(type) { var k = I ? byType[type] : null; return k != null ? itemName(k) : '#' + type; }
  function checkMineGroups(groups) {
    var own = {}, table = mineTable, who = mineOf, names;
    (mineGame || []).forEach(function (o) { own[o.order_id] = 1; });
    groups.forEach(function (g) {
      mineCheck(g, own).then(function (quote) {
        if (who !== mineOf || table !== mineTable) return;
        var best = quote.best;
        g.rows.forEach(function (y) {
          mineRes[y.key] = { price: y.price, at: Date.now(), failures: 0, best: best, sys: quote.sys, under: best != null && (y.buy ? best > y.price : best < y.price) };
        });
        if (shown && st.page && st.page.board === 'mine') updateMine(g);
        if (!minePendingAlerts.has(g.key)) return;
        var r = g.rows[0], x = mineRes[r.key];
        // Both the page and external delivery deduplicate alerts. Manual orders follow the device.
        var key = 'ord:' + (r.game ? who + ':' : '') + g.key;
        if (!x.under || mineSeen[g.key] === key || !api.notify || !mineAlertOn()) {
          mineSeen[g.key] = x.under ? key : null;
          minePendingAlerts.delete(g.key);
          return;
        }
        // The monitor needs names only for alerts. The item language can change while Market is closed.
        if (!names) {
          var l = nlang(), ready = I && (!langSrc(l) || (window.WC_ITEMS_N || {})[l]);
          names = ready ? Promise.resolve() : ensureData().catch(function () {});
        }
        names.then(function () {
          if (who !== mineOf || table !== mineTable) return;
          minePendingAlerts.delete(g.key);
          mineSeen[g.key] = key;
          if (mineAlertOn()) api.notify({ key: key, eventId: [x.best, r.price], orderType: r.type, place: minePlace(r),
            title: t('mine.alertT', mineName(r.type)), body: t(r.buy ? 'mine.alertB' : 'mine.alertS', fullIsk(x.best), fullIsk(r.price)) });
        });
      }, function () {
        if (who !== mineOf || table !== mineTable) return;
        minePendingAlerts.delete(g.key);   // retry on the next tick
        g.rows.forEach(function (y) {
          var x = mineRes[y.key];
          if (!x) x = mineRes[y.key] = { price: y.price, failures: 0 };
          x.failures++;
        });
        if (shown && st.page && st.page.board === 'mine') updateMine(g);
      });
    });
  }
  function mineTick() {
    var failed = mineFailed, previous = mineGame;
    mineFetch().then(function (current) {
      if (!current) return;
      var groups = mineGroups(mineRows());
      // A new table takes over unfinished alerts from this poll, using its own prices.
      minePendingAlerts = new Set(groups.map(function (g) { return g.key; }));
      if (!mineFailed) Object.keys(mineSeen).forEach(function (k) { if (!minePendingAlerts.has(k)) delete mineSeen[k]; });
      markNav();
      // Updating a group's tbody alone cannot add a new group or remove the last order.
      if (shown && st.page && (failed !== mineFailed || mineChanged(previous))) {
        if (st.page.board === 'mine') return renderMine();
        if (st.page.item != null && item && item.tab === 'orders') renderTab();
      }
      mineTable++;
      if (groups.length) checkMineGroups(groups);
    });
  }
  function minePlace(r) {
    var h = Mkt.HUBS.filter(function (x) { return x.station === r.loc; })[0], x = mineRes[r.key];
    return h ? hubName(h) : api.locName ? api.locName(r.loc, x && x.sys) : String(r.loc);
  }
  function mineStatus(r) {
    var x = mineRes[r.key];
    if (x && (x.failures >= 2 || (x.failures && x.at != null && Date.now() - x.at > 15 * 60000))) return '<span class="mfail">' + esc(t('mine.stale')) + '</span>';
    if (!x || x.at == null) return '<span class="mnote-i">…</span>';
    if (x.best == null) return esc(t('mine.alone'));
    return x.under ? '<b class="mine-under">' + esc(t('mine.under', fullIsk(Math.abs(x.best - r.price)))) + '</b>' : '<span class="mine-top">' + esc(t('mine.top')) + '</span>';
  }
  function mineItemCell(type) {
    var k = byType[type];
    return k != null ? '<button type="button" class="link icl" data-item="' + k + '">' + icon(k, 32) + '<span class="icl-t">' + esc(itemName(k)) + '</span></button>' : esc('#' + type);
  }
  function mineRowHtml(r, sub, hidden) {
    var x = mineRes[r.key];
    return '<tr data-mine="' + esc(r.key) + '"' + (sub ? ' class="mine-sub"' : '') + (hidden ? ' hidden' : '') + '><td class="cname">' + (sub ? '' : mineItemCell(r.type)) + '</td>' +
      '<td class="mine-place">' + esc(minePlace(r)) + '</td><td class="mine-sd">' + esc(t(r.buy ? 'mine.buy' : 'mine.sell')) + (r.game ? '' : ' <span class="note">' + esc(t('mine.hand')) + '</span>') + '</td>' +
      '<td class="cnum mine-my" data-l="' + esc(t('mine.mine')) + '">' + fullIsk(r.price) + '</td><td class="cnum mine-best" data-l="' + esc(t('mine.best')) + '">' + (x && x.best != null ? fullIsk(x.best) : '–') +
      '</td><td class="mine-st">' + mineStatus(r) + '</td>' +
      '<td class="mine-x">' + (r.game ? '' : '<button type="button" class="bm-x" data-act="mineDel" data-n="' + r.n + '" aria-label="' + esc(t('mine.del')) + '">×</button>') + '</td></tr>';
  }
  function mineGroupHtml(g) {
    var r = g.rows[0];
    if (g.rows.length === 1) return '<tbody data-mine-g="' + esc(g.key) + '">' + mineRowHtml(r) + '</tbody>';
    var open = mineIsOpen(g.key), x = mineRes[r.key], hand = g.rows.every(function (y) { return !y.game; });
    return '<tbody data-mine-g="' + esc(g.key) + '" class="mine-grp' + (open ? ' open' : '') + '"><tr class="mine-gh"><td class="cname"><span class="mine-gn">' +
      '<button type="button" class="mine-tg" data-act="mineG" data-mg="' + esc(g.key) + '" aria-expanded="' + open + '" title="' + esc(t(open ? 'mine.fold' : 'mine.unfold')) + '">' +
      '<span class="tarrow">' + (open ? '▾' : '▸') + '</span>' + esc(t('mine.n', g.rows.length)) + '</button>' + mineItemCell(r.type) + '</span></td>' +
      '<td class="mine-place">' + esc(minePlace(r)) + '</td><td class="mine-sd">' + esc(t(r.buy ? 'mine.buy' : 'mine.sell')) + (hand ? ' <span class="note">' + esc(t('mine.hand')) + '</span>' : '') + '</td>' +
      '<td class="cnum mine-my" data-l="' + esc(t('mine.mine')) + '">' + fullIsk(r.price) + '</td><td class="cnum mine-best" data-l="' + esc(t('mine.best')) + '">' + (x && x.best != null ? fullIsk(x.best) : '–') +
      '</td><td class="mine-st">' + mineStatus(r) + '</td><td class="mine-x"></td></tr>' +
      g.rows.map(function (y) { return mineRowHtml(y, true, !open); }).join('') + '</tbody>';
  }
  function updateMine(g) {
    var tb = document.querySelector('#mmain tbody[data-mine-g="' + g.key + '"]');
    if (tb) tb.outerHTML = mineGroupHtml(g);
  }
  function renderMine() {
    var main = $('mmain'), rows = mineRows(), s = mineSso(), groups = rows.length ? mineGroups(rows) : [];
    mineTable++;   // a reply for the previous table must not put a removed order back
    if (!groups.length) minePendingAlerts.clear();
    var al = mineAlertOn(), allowed = ordersGranted(s);
    main.innerHTML = '<div class="mhead"><div class="mhead-txt"><h2 class="mtitle">' + esc(t('mine.title')) + '</h2><div class="msub">' +
      (s && !allowed ? '<button type="button" class="mbtn" data-act="mineGrant">' + esc(t('mine.grant')) + '</button>' :
        mineFailed ? esc(t('as.retry')) + ' <button type="button" class="mbtn" data-act="mineRetry">' + esc(t('refresh')) + '</button>' :
        esc(s ? t('mine.who', s.c.name) : t('mine.noLogin'))) + '</div>' +
      '<div class="mactions"><button type="button" class="mbtn' + (al ? ' on' : '') + '" data-act="mineAlert" aria-pressed="' + al + '">' + esc(t(al ? 'mine.alertOn' : 'mine.alertOff')) + '</button>' +
      '<button type="button" class="mbtn" data-act="mineHistory" aria-haspopup="dialog">' + esc(t('mine.history')) + '</button></div></div></div>' +
      (rows.length ? '<div class="mscroll"><table class="mtable mine-t mc"><thead><tr><th class="cname">' + esc(t('mine.item')) + '</th><th>' + esc(t('mine.place')) + '</th><th></th>' +
        '<th class="cnum">' + esc(t('mine.mine')) + '</th><th class="cnum">' + esc(t('mine.best')) + '</th><th>' + esc(t('mine.state')) + '</th><th></th></tr></thead>' +
        groups.map(mineGroupHtml).join('') + '</table></div>' : '<p class="mnote">' + (mineFailed || (s && !allowed) ? '' : esc(t(s ? 'mine.emptyIn' : 'mine.empty'))) + '</p>') +
      qTip(t('mine.note'), t('q.how'));
    if (groups.length) checkMineGroups(groups);
    if (allowed && mineGame == null) mineInitial();
  }
  function mineAdd() {
    var k = st.page && st.page.item, h = itemHub(), side = $('mineSide'), inp = $('minePrice');
    if (k == null || !h.station || !inp) return;
    var price = +String(inp.value).replace(/[\s,]/g, '');
    if (!(price > 0)) { inp.focus(); return; }
    var list = mineManual().filter(function (x) { return !(x.type === I.t[k][0] && x.hub === h.key && x.side === side.value); });
    list.unshift({ type: I.t[k][0], hub: h.key, side: side.value === 'b' ? 'b' : 's', price: price });
    api.save('mktMine', list.slice(0, MINE_MAX));
    inp.value = ''; markNav(); flash(t('mine.added', hubName(h)));
    mineTick();
  }
  function mineForm() {
    var h = itemHub();
    if (!h.station) return '';
    return '<div class="mine-add"><span class="note">' + esc(t('mine.addAt', hubName(h))) + '</span><select id="mineSide" aria-label="' + esc(t('mine.side')) + '">' +
      '<option value="s">' + esc(t('mine.sell')) + '</option><option value="b">' + esc(t('mine.buy')) + '</option></select>' +
      '<input id="minePrice" type="text" inputmode="decimal" autocomplete="off" placeholder="' + esc(t('mine.mine')) + '">' +
      '<button type="button" class="mbtn" data-act="mineAdd">' + esc(t('mine.add')) + '</button></div>';
  }
  function mineDel(n) { var list = mineManual(); list.splice(n, 1); api.save('mktMine', list); markNav(); renderMine(); }

  // ---------- my assets and market transactions over every logged-in character (app/assets.js) ----------
  var asF = { char: 0, q: '', sys: 0, safe: false, tab: 'hold', by: 'cat', days: 30, pt: 0, val: 'avg' }, asOpen = {}, asIds = '', asSum = null, asWalErr = false, wlSum = null, wlF = { side: '', char: 0, days: 30, tab: 'item', day: 0, from: '', to: '', type: 0, limit: 300 }, xName = {}, AS_ROWS = 200, WL_ROWS = 300, AS_KEEP = 120, AS_SLICES = 8;
  function asOk() { return !!(window.WCAssets && api && api.sso && api.sso()); }
  function asChars() { var A = api.sso(); return A ? A.chars() : []; }
  function asKey() {
    return (window.WCAssets && window.WCAssets.key && window.WCAssets.key()) ||
      asChars().map(function (c) { return c.id + (c.bad ? 'b' : ''); }).sort().join();
  }
  function asTime(ms) { var d = new Date(ms); return d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }); }
  // the time a list was read, with the date when that was another day (one kept from the last visit)
  function asWhen(ms) { return new Date(ms).toDateString() === new Date().toDateString() ? asTime(ms) : new Date(ms).toLocaleDateString(locale(), { month: 'short', day: 'numeric' }) + ' ' + asTime(ms); }
  function asHead(title, sub, acts) {
    return '<div class="mhead"><div class="mhead-txt"><h2 class="mtitle">' + esc(title) + '</h2>' + (sub ? '<div class="msub">' + esc(sub) + '</div>' : '') +
      (acts ? '<div class="mactions">' + acts + '</div>' : '') + '</div></div>';
  }
  // Characters that must log in again (no scope, or a refused login), each with its own button. CCP's login page
  // cannot be told which character to pick, so the one that came back is checked: picked another character (or it is
  // on another EVE account), or came back without the scopes, is said right here, with nobody to explain it
  function grantHtml(chars, needKey, act) {
    var need = chars.filter(function (c) { return c.state === 'scope' || c.state === 'bad'; });
    if (!need.length) return '';
    var A = api.sso(), L = A && A.lastLogin ? A.lastLogin() : null, msg = '';
    if (L && need.some(function (c) { return c.id === L.want; })) {
      msg = L.got !== L.want ? t(window.wcDesktop && window.wcDesktop.login ? 'as.wrongD' : 'as.wrong', L.gotName, L.wantName) : t('as.noScp', L.gotName);
    }
    return '<div class="as-need"><p>' + esc(t(needKey, need.map(function (c) { return c.name; }).join(', '))) + '</p>' +
      (msg ? '<p class="as-wrong">' + esc(msg) + '</p>' : '') + '<div class="as-grants">' + need.map(function (c) {
        return '<button type="button" class="mbtn on" data-act="' + act + '" data-id="' + (+c.id) + '">' + esc(t('as.grantOne', c.name)) + '</button>';
      }).join('') + '</div></div>';
  }
  function asGrantHtml(chars) { return grantHtml(chars, 'as.need', 'asGrant'); }
  function asChip(c, val) {
    // a failure says what ESI answered, and a list read in part says so, with ESI's own words (no tooltip on a phone)
    return '<span class="as-chip' + (c.state === 'ok' ? '' : ' off') + '"' + asChipTip(c) + '><b>' + esc(c.name) + '</b> ' + asChipVal(c, val) + '</span>';
  }
  function asChipTip(c) { return c.missed ? ' title="' + esc(t('as.partTip', c.missed, c.pages) + (c.missDetail ? '\n' + c.missWhy + ': ' + c.missDetail : '')) + '"' : ''; }
  function asChipVal(c, val) {
    if (c.state === 'wait') return esc(t('mkt.loading'));
    if (c.state !== 'ok') return esc(t('as.st.' + c.state) + (c.state === 'err' && c.why ? ' (' + c.why + ')' : ''));
    var text = val(c);
    if (c.ordersMissing) text += ' · ' + t('as.ordersMissing');
    if (c.missed) {
      text += ' · ' + t('as.part', c.missed);
      if (c.missWhy) text += ' (' + (c.missWhy === 'max' ? t('as.cap', window.WCAssets.PAGES_MAX) : c.missWhy + (c.missDetail ? ': ' + c.missDetail.slice(0, 60) : '')) + ')';
    }
    return esc(text);
  }
  /* one chip per character; past AS_CHIPS characters the ones read in full fold into one list, largest first (num),
     and the ones that need a look (not read, read in part) stay in view above it. The fold stays as it was left. */
  var AS_CHIPS = 8, keepOpen = {};   // details[data-keep] the viewer opened (see the toggle listener in init)
  // pick: rows of the folded list open that character's assets
  function asChips(chars, val, num, pick) {
    if (chars.length <= AS_CHIPS) return '<div class="as-chars">' + chars.map(function (c) { return asChip(c, val); }).join('') + '</div>';
    var calm = function (c) { return !c.ordersMissing && (c.state === 'wait' || (c.state === 'ok' && !c.missed)); }, look = chars.filter(function (c) { return !calm(c); }), fine = chars.filter(calm);
    fine = fine.slice().sort(function (a, b) { return (num ? (num(b) || 0) - (num(a) || 0) : 0) || String(a.name).localeCompare(String(b.name)); });
    return (look.length ? '<div class="as-chars">' + look.map(function (c) { return asChip(c, val); }).join('') + '</div>' : '') +
      '<details class="as-chars-fold" data-keep="chars"' + (keepOpen.chars ? ' open' : '') + '><summary>' + esc(t('as.nChars', nf(chars.length, 0))) +
      (look.length ? ' <span class="as-chars-look">' + esc(t('as.nLook', nf(look.length, 0))) + '</span>' : '') + '</summary>' +
      '<ul class="as-clist">' + fine.map(function (c) {
        return '<li>' + (pick ? '<button type="button" class="link as-cn" data-act="asChar" data-id="' + (+c.id) + '"' : '<span class="as-cn"') + ' title="' + esc(c.name) + '">' + esc(c.name) + (pick ? '</button>' : '</span>') + '<span class="as-cv">' + esc(c.state === 'wait' ? t('mkt.loading') : val(c)) + '</span></li>';
      }).join('') + '</ul></details>';
  }
  /* My assets of one character: a tab each beside "All characters", in the order they logged in, with the value or what
     went wrong. Past AS_CHIPS characters the largest AS_PICKS get a tab, the chosen one always, and a list holds them all. */
  var AS_PICKS = 5;
  function asCharOf(sum) {   // the chosen character, 0 for all; one that signed out is let go
    if (asF.char && !(sum.chars.length > 1 && sum.chars.some(function (c) { return c.id === asF.char; }))) asF.char = 0;
    return asF.char;
  }
  function asTabsHtml(sum, val, num) {
    var cur = asF.char, order = asChars().map(function (c) { return c.id; }), at = function (c) { var i = order.indexOf(c.id); return i < 0 ? 1e9 : i; };
    var all = sum.chars.slice().sort(function (a, b) { return at(a) - at(b); }), list = all, many = all.length > AS_CHIPS;
    if (many) {
      var top = (sum.part ? all : all.slice().sort(function (a, b) { return num(b) - num(a) || at(a) - at(b); })).slice(0, AS_PICKS);
      list = top.concat(all.filter(function (c) { return c.id === cur && top.indexOf(c) < 0; }));
    }
    var tab = function (id, body, off, tip) {
      return '<button type="button" role="tab" class="as-tab' + (off ? ' off' : '') + '" data-act="asChar" data-id="' + (+id) + '" aria-selected="' + (cur === id) + '"' + (tip || '') + '>' + body + '</button>';
    };
    return '<div class="as-tabs"><div class="as-tabl" role="tablist" aria-label="' + esc(t('as.who')) + '">' + tab(0, '<span class="as-tabt"><b>' + esc(t('wl.allChars')) + '</b><span>' + esc(isk(all.reduce(function (a, c) { return a + (c.state === 'ok' ? num(c) : 0); }, 0))) + '</span></span>') + list.map(function (c) {
      return tab(c.id, '<img src="https://images.evetech.net/characters/' + (+c.id) + '/portrait?size=64" width="26" height="26" alt="" loading="lazy"><span class="as-tabt"><b>' + esc(c.name) + '</b><span>' + asChipVal(c, val) + '</span></span>', c.state !== 'ok', asChipTip(c));
    }).join('') + '</div>' + (many ? '<select id="asChar" aria-label="' + esc(t('as.who')) + '"><option value="0">' + esc(t('as.nChars', nf(all.length, 0))) + '</option>' +
      all.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).map(function (c) {
        return '<option value="' + (+c.id) + '"' + (c.id === cur ? ' selected' : '') + '>' + esc(c.name) + ' · ' + asChipVal(c, val) + '</option>';
      }).join('') + '</select>' : '') + '</div>';
  }
  function asCharGo(id) {
    if (asF.char === id) return;
    asF.char = id; asF.pt = 0; paintAssets();
    var b = document.querySelector('.as-tab[aria-selected="true"]');
    if (b) b.focus({ preventScroll: true });
  }
  function typeLabel(type) {
    var k = byType[type];
    return k != null ? itemName(k) : xName[type] || '#' + type;
  }
  function typeCell(type, extra) {
    var k = byType[type];
    return k != null ? '<button type="button" class="link icl" data-item="' + k + '">' + icon(k, 32) + '<span class="icl-t">' + esc(itemName(k)) + '</span>' + extra + '</button>'
      : '<span class="as-plain">' + esc(typeLabel(type)) + extra + '</span>';
  }
  // English names of types outside the item data, then paint again
  function asNames(types, again) {
    var miss = types.filter(function (x) { return byType[x] == null && xName[x] == null; });
    if (!miss.length) return;
    var token = st.token;
    window.WCAssets.names(miss).then(function (m) { miss.forEach(function (x) { xName[x] = m[x] || ''; }); if (token === st.token) again(); });
  }
  // why a page is empty: nothing matched, ESI failed, or nobody has given the scopes
  function asWhyEmpty(chars, ok, none) {
    if (ok) return none;
    if (chars.length && chars.every(function (c) { return c.state === 'wait'; })) return 'mkt.loading';
    return chars.some(function (c) { return c.state === 'err'; }) ? 'as.retry' : chars.some(function (c) { return c.state === 'scope'; }) ? 'as.none' : 'as.relog';
  }
  // the note under an empty page; none when the band above already asks for the access (it said it three times: UI review 3.14.0)
  function asEmptyHtml(chars, ok, none) {
    var k = asWhyEmpty(chars, ok, none);
    return k === 'as.none' ? '' : '<p class="mnote">' + esc(t(k)) + '</p>';
  }
  function asSysCell(id) { return id ? '<button type="button" class="link" data-sys="' + (+id) + '">' + esc(api.sysName(id)) + '</button>' : '–'; }
  // region of a place: the map's own for known space, ESI's (kept by app/assets.js) for wormhole space
  function asRegion(p) { return p.reg || (p.sys && api.sysRegion ? api.sysRegion(p.sys) : '') || ''; }
  // a structure's owner: its alliance's ticker and logo, or its corporation's when it has no alliance.
  // NPC stations get none: their name already names the corporation that runs them
  function asOwnTag(p) {
    var o = p.own;
    if (!o || !o.t) return '';
    return ' <span class="as-own" title="' + esc(t(o.k === 'a' ? 'as.ownA' : 'as.ownC', o.t)) + '"><img src="https://images.evetech.net/' + (o.k === 'a' ? 'alliances/' : 'corporations/') +
      (+o.id) + '/logo?size=32" width="16" height="16" alt="" loading="lazy">' + esc(o.t) + '</span>';
  }
  function asPlaceName(p) {
    if (p.name) return p.name;
    return t(p.kind === 'safe' ? 'as.safe' : p.kind === 'str' ? 'as.struct' : p.kind === 'sys' ? 'as.space' : 'as.other');
  }
  function openAssets(sysId) { asF.sys = +sysId || 0; asF.char = 0; asF.q = ''; asF.safe = false; if (pageKey() === 'b:assets') renderPage(); else goPage('b:assets'); }

  // while a list loads: the pages read so far, and once it runs long or ESI had to be asked again, a note that we keep waiting
  var asWaitT = 0;
  function asClock(ms) { var s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function asLoadingHtml(title) { return asHead(title, t('mkt.loading')) + '<p class="mnote" id="asSlow" hidden>' + esc(t('as.slow')) + '</p><span id="asLoading" hidden></span>'; }
  function asProg(p) {
    return t('mkt.loading') + (p && p.total > 1 ? ' · ' + t('as.prog', Math.min(p.done, p.total), p.total) : '') + (p && p.late > 0 ? ' · ' + t('as.late', p.late) : '') +
      // why it is taking long: ESI asked us to wait (counted down), or ESI's last refusal
      (p && p.wait > 0 ? ' · ' + t('as.hold', asClock(p.wait)) : p && p.why ? ' · ' + t('as.why', p.why) : '');
  }
  function asProgress(job) { return window.WCAssets.progress ? window.WCAssets.progress(job) : null; }
  function asSlow(p) { return !!p && (p.retry > 0 || p.ms > 15000); }
  function asWait(job) {
    clearInterval(asWaitT);
    var tok = st.token;
    asWaitT = setInterval(function () {
      // a list already on the page has its own line (asBusyHtml); an empty page says it under the title
      var p = asProgress(job), sub = $('asBusy') || ($('asLoading') && document.querySelector('#mmain .msub')), n = $('asSlow');
      if (tok !== st.token || !p || !sub) { clearInterval(asWaitT); return; }
      sub.textContent = asProg(p);
      if (n) n.hidden = !asSlow(p);
    }, 1000);
  }
  // over a list that is being read again: how far the reading is
  function asBusyHtml() {
    if (!asBusy) return '';
    var p = asProgress('assets');
    return '<p class="mnote" id="asBusy" role="status">' + esc(asProg(p)) + '</p><p class="mnote" id="asSlow"' + (asSlow(p) ? '' : ' hidden') + '>' + esc(t('as.slow')) + '</p>';
  }
  var asPressed = 0, asBusy = false;
  // what came in while the page is up: the search box keeps its text cursor
  function asRepaint() {
    if (!$('asQ')) return;
    paintAssets();
  }
  // PLEX Vault is shared across an account. ESI gives no account ID or vault balance.
  // Attribute the quantity to one pilot the owner picks, separately from hangar items and wallet ISK.
  var vaultQuote = null, vaultLoading = false, vaultFailed = false, vaultNext = 0, vaultDialog = null;
  function vaultQty(id) {
    var n = api.load('plexVault:' + id, 0);
    return Number.isSafeInteger(n) && n > 0 && n <= 999999999 ? n : 0;
  }
  function vaultValue(n) { return n ? (vaultQuote ? n * vaultQuote.price : null) : 0; }
  function vaultTotal(chars) {
    var count = chars.reduce(function (n, c) { return n + (c.state === 'ok' ? vaultQty(c.id) : 0); }, 0);
    return { count: count, value: vaultValue(count) };
  }
  function vaultAmount(raw, unit, price) {
    raw = raw.trim();
    if (!/^(?:\d+|\d{1,3}([, .\u00a0\u202f])\d{3}(?:\1\d{3})*)$/.test(raw)) return null;
    var amount = Number(raw.replace(/\D/g, ''));
    if (!Number.isSafeInteger(amount)) return null;
    if (unit === 'isk' && !(price > 0)) return null;
    var count = unit === 'isk' ? Math.floor(amount / price) : amount;
    if (count > 999999999 || (amount && !count)) return null;
    return { count: count, remainder: unit === 'isk' ? amount - count * price : 0 };
  }
  function vaultRate() {
    if (!vaultQuote) return t(vaultFailed ? 'vault.unpriced' : 'mkt.loading');
    return (vaultFailed ? t('vault.last') + ' · ' : '') + t('vault.bid', nf(vaultQuote.price, 0), asWhen(vaultQuote.at));
  }
  function vaultActive() { return shown && st.page && st.page.board === 'assets' && asSum; }
  function vaultTick(force) {
    if (!vaultActive() || document.hidden || vaultLoading || (!force && Date.now() < vaultNext)) return;
    if (!vaultDialog && !vaultTotal(asSum.chars).count) return;
    vaultLoading = true;
    // hubBook routes 44992 to the global order book and honours the ESI cache.
    Mkt.hubBook(hub(), 44992).then(function (book) {
      var price = book.st.buy;
      if (!Number.isFinite(price) || price <= 0) throw Error('No PLEX bid');
      vaultQuote = { price: price, at: book.at || Date.now() };
      api.save('plexBid', vaultQuote);
      vaultFailed = false;
    }).catch(function () { vaultFailed = true; }).then(function () {
      vaultLoading = false;
      vaultNext = vaultFailed ? Date.now() + 60000 : Math.max(Date.now() + 60000, vaultQuote.at + 300000);
      if (vaultDialog && vaultDialog.open) vaultDialog.preview();
      if (vaultActive()) { asRecord(); asRepaint(); }
    });
  }
  function vaultHtml(v) {
    return '<button type="button" class="as-vault" data-act="asVault" aria-haspopup="dialog">' +
      '<img width="32" height="32" alt="" src="' + ICON + '44992/icon?size=64">' +
      '<span><span>' + esc(t('vault.title')) + '</span><b>' + nf(v.count, 0) + ' PLEX</b></span>' +
      '<span class="vault-worth"><b title="' + esc(fullIsk(v.value)) + '">' + isk(v.value) + ' ISK</b>' +
      '<small>' + esc(t('vault.manage')) + ' ›</small></span></button>' +
      (v.count ? '<span class="vault-rate">' + esc(vaultRate()) + '</span>' : '');
  }
  // The editor lives outside the repainting asset list so refreshes cannot interrupt a draft.
  function vaultOpen() {
    if (!asSum || vaultDialog) return;
    var chars = asSum.chars.filter(function (c) { return c.state === 'ok'; });
    if (!chars.length) return;
    // Keep existing vaults at the top, independent of a pilot's market valuation.
    var counts = {};
    chars.forEach(function (c) { counts[c.id] = vaultQty(c.id); });
    chars.sort(function (a, b) { return Number(!!counts[b.id]) - Number(!!counts[a.id]) || a.name.localeCompare(b.name, locale()); });
    var dlg = document.createElement('dialog');
    dlg.id = 'vaultDialog'; dlg.setAttribute('aria-labelledby', 'vaultTitle');
    dlg.innerHTML = '<form><h2 id="vaultTitle">' + esc(t('vault.title')) + '</h2><p>' + esc(t('vault.help')) + '</p>' +
      '<label>' + esc(t('as.who')) + '<select id="vaultPilot">' + chars.map(function (c) {
        return '<option value="' + (+c.id) + '">' + esc(c.name) + ' · ' + nf(counts[c.id], 0) + ' PLEX</option>';
      }).join('') + '</select></label>' +
      '<div class="vault-field"><input id="vaultInput" inputmode="numeric" maxlength="22" autocomplete="off" aria-label="' + esc(t('as.qty')) + '">' +
      '<select id="vaultUnit" aria-label="' + esc(t('vault.unit')) + '"><option value="plex">PLEX</option><option value="isk">ISK</option></select></div>' +
      '<div class="vault-preview"><output id="vaultPreview" aria-live="polite"></output><small id="vaultRate"></small></div>' +
      '<p id="vaultError" role="alert" hidden></p><div class="vault-actions"><button type="button" class="mbtn" id="vaultRetry">' + esc(t('as.refresh')) +
      '</button><button type="button" class="mbtn" id="vaultCancel">' + esc(t('opt.cancel')) +
      '</button><button type="submit" class="mbtn on" id="vaultSave">' + esc(t('vault.save')) + '</button></div></form>';
    vaultDialog = dlg;
    document.body.appendChild(dlg);
    var pilot = $('vaultPilot'), input = $('vaultInput'), unit = $('vaultUnit'), error = $('vaultError'), original;
    pilot.value = String(asCharOf(asSum) || chars[0].id);
    function preview() {
      var price = vaultQuote && !vaultFailed && vaultQuote.price;
      var result = vaultAmount(input.value, unit.value, price);
      $('vaultRate').textContent = vaultRate();
      $('vaultRetry').disabled = vaultLoading;
      $('vaultSave').disabled = !result || (unit.value === 'isk' && vaultLoading);
      $('vaultPreview').textContent = result ? nf(result.count, 0) + ' PLEX ≈ ' + fullIsk(vaultValue(result.count)) + ' ISK' +
        (result.remainder ? ' · ' + t('vault.left', fullIsk(result.remainder)) : '') :
        unit.value === 'isk' && !price ? t('vault.needPrice') : t('vault.invalid');
      return result;
    }
    function reset() {
      original = vaultQty(pilot.value);
      input.value = String(original); unit.value = 'plex'; error.hidden = true; preview();
    }
    dlg.preview = preview;
    pilot.onchange = reset;
    unit.onchange = function () {
      var old = vaultAmount(input.value, unit.value === 'isk' ? 'plex' : 'isk', vaultQuote && vaultQuote.price);
      if (old && (unit.value === 'plex' || vaultQuote)) input.value = String(unit.value === 'plex' ? old.count : Math.round(vaultValue(old.count)));
      else input.value = '';
      preview(); input.focus(); input.select();
    };
    input.oninput = preview;
    input.onfocus = function () { input.select(); };
    $('vaultRetry').onclick = function () { vaultTick(true); preview(); };
    $('vaultCancel').onclick = function () { dlg.close(); };
    dlg.onclose = function () {
      vaultDialog = null; dlg.remove();
      var trigger = document.querySelector('[data-act="asVault"]');
      if (trigger) trigger.focus({ preventScroll: true });
    };
    dlg.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var result = preview(), id = +pilot.value;
      if (!result || $('vaultSave').disabled || !vaultActive() || !asSum.chars.some(function (c) { return c.id === id && c.state === 'ok'; })) return;
      if (vaultQty(id) !== original) { error.hidden = false; error.textContent = t('vault.changed'); return; }
      if (api.save('plexVault:' + id, result.count) === false) { error.hidden = false; error.textContent = t('vault.error'); return; }
      dlg.close(); asRecord(); asRepaint();
    };
    vaultTick(vaultFailed); reset(); dlg.showModal();
  }

  function renderAssets(force) {
    var main = $('mmain'), tok = st.token;
    if (!asOk() || !asChars().length) { main.innerHTML = asHead(t('as.title'), t('as.noLogin')) + qTip(t('as.note')); return; }
    asBusy = !!force || !window.WCAssets.last();
    if (asSum) paintAssets(); else main.innerHTML = asLoadingHtml(t('as.title'));
    asWait('assets');
    asWalErr = false;
    // the list as far as it is known stands in until the whole one is here; a whole one read before stays up instead
    window.WCAssets.load(force, function (part) {
      if (tok !== st.token || (asSum && !asSum.part)) return;
      asSum = part;
      if (!$('asQ')) paintAssets(); else if (document.activeElement !== $('asQ')) asRepaint();
    }).then(function (sum) { if (tok !== st.token) return; asBusy = false; asSum = sum; vaultTick(force); asRecord(); if ($('asQ')) asRepaint(); else paintAssets(); },
      function (e) { if (tok !== st.token) return; asBusy = false; main.innerHTML = asHead(t('as.title')) + '<p class="mnote mfail">' + esc(t('as.fail', e && e.message || e)) + '</p>'; });
    // wallet balances join the total once they are in
    wlLoad(force).then(function (w) { if (tok !== st.token) return; wlSum = w; asRecord(); asRepaint(); },
      function () { if (tok !== st.token) return; asWalErr = true; asRepaint(); });
  }
  function asMatch(p) {
    var q = asF.q.trim().toLowerCase();
    if (asF.sys && p.sys !== asF.sys) return null;
    if (asF.safe && p.kind !== 'safe') return null;
    if (!q) return p.items;
    if (asPlaceName(p).toLowerCase().indexOf(q) >= 0 || (p.sys && api.sysName(p.sys).toLowerCase().indexOf(q) >= 0) ||
      asRegion(p).toLowerCase().indexOf(q) >= 0 || (p.own && p.own.t.toLowerCase() === q)) return p.items;
    var hit = p.items.filter(function (x) {
      var k = byType[x.type];
      return typeLabel(x.type).toLowerCase().indexOf(q) >= 0 || (k != null && String(I.n[k]).toLowerCase().indexOf(q) >= 0);
    });
    return hit.length ? hit : null;
  }
  // balances read for the same characters as the asset list
  function asWal() { var w = wlSum; return w && asSum && w.ids === asSum.ids ? w : null; }
  function asBal(w) {
    var b = {};
    if (w) w.chars.forEach(function (c) { if (c.state === 'ok') b[c.id] = +c.balance || 0; });
    return b;
  }
  // the balances of the last day on record, until the wallets are read: the total starts where it was left
  function asBalLast(chars) {
    var h = asHist(), b = {};
    chars.forEach(function (c) { for (var i = h.length - 1; i >= 0; i--) { var x = h[i].c[c.id]; if (x) { if (+x[1] > 0) b[c.id] = +x[1]; break; } } });
    return b;
  }
  // one total a local day per character, kept on this device only, for the trend line: by app/ledger.js once it is
  // open (nwOk), with the last AS_KEEP days also in wcmap:asHist as before
  function asDay(ms) { var d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function asDayMs(n) { return new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100).getTime(); }
  function asDate(n) { return new Date(asDayMs(n)).toLocaleDateString(locale(), { month: 'short', day: 'numeric' }); }
  function asHist() {
    var h = nwOk ? Led.nw() : api.load('asHist', []);
    return Array.isArray(h) ? h.filter(function (e) { return e && e.d > 0 && e.c && typeof e.c === 'object'; }) : [];
  }
  function asRecord() {
    var sum = asSum, w = asWal();
    if (!sum || !sum.priced || sum.part) return;   // a list still being read is no day's total
    var d = asDay(sum.at), assets = {};
    sum.chars.forEach(function (c) {
      if (c.state !== 'ok' || c.missed || c.ordersMissing) return;
      var n = vaultQty(c.id), v = vaultValue(n);
      // A failed price read must not create a fictitious loss in the history.
      if (n && (v == null || vaultFailed || d !== asDay(Date.now()))) return;
      assets[c.id] = Math.round(c.value + (c.escrow || 0) + v);
    });
    // Apply just this read to the latest day, including balances another tab may have read.
    function record(h) {
      var e = h.filter(function (x) { return x.d === d; })[0] || { d: d, c: {} };
      Object.keys(assets).forEach(function (id) { e.c[id] = [assets[id], (e.c[id] || [])[1] || 0]; });
      if (w) w.chars.forEach(function (c) { if (c.state === 'ok' && e.c[c.id]) e.c[c.id][1] = Math.round(+c.balance || 0); });
      if (Object.keys(e.c).length && h.indexOf(e) < 0) { h.push(e); h.sort(function (a, b) { return a.d - b.d; }); }
      return h;
    }
    function save(h) { api.save('asHist', h.slice(-AS_KEEP)); }
    if (!nwOk) save(record(asHist()));
    if (Led) Led.putNw(record).then(save);
    seenPut(function (cur) {
      cur.v = assets;
      if (w) { cur.b = {}; w.chars.forEach(function (c) { if (c.state === 'ok') cur.b[c.id] = Math.round(+c.balance || 0); }); }
    });
  }
  // ---------- since the last visit: what changed while the page was closed ----------
  // wcmap:seen keeps one snapshot per visit (s: when the visit began, at: its last update): each character's items +
  // escrow (v) and wallet (b), the Jita sell of watched items (w), and per character the killmails already known (k).
  // The baseline is the last earlier visit that ended an hour or more ago, else the last earlier one. Trades come from
  // the kept ledger, contracts from their own read (only with that scope); kills and watched prices are read once a
  // visit, in the background, after the asset list.
  var SEEN_MAX = 8, SEEN_S = Date.now(), SEEN_KM = 20, KM_SCOPE = 'esi-killmails.read_killmails.v1', JITA = 60003760;
  var seenX = {};
  function seenList() { var l = api.load('seen', []); return Array.isArray(l) ? l.filter(function (x) { return x && x.s > 0 && x.at > 0; }) : []; }
  function seenBase() {
    var prev = seenList().filter(function (x) { return x.s < SEEN_S; }), old = prev.filter(function (x) { return x.at <= Date.now() - 3600e3; });
    return (old.length ? old : prev).sort(function (a, b) { return a.at - b.at; }).pop() || null;
  }
  function seenPut(fn) {
    var l = seenList(), cur = l.filter(function (x) { return x.s === SEEN_S; })[0];
    if (!cur) { cur = { s: SEEN_S, at: Date.now() }; l.push(cur); }
    fn(cur); cur.at = Date.now();
    l.sort(function (a, b) { return a.s - b.s; });
    api.save('seen', l.slice(-SEEN_MAX));
  }
  // the background reads, once a visit each; every one paints the page again when it is in
  function seenLoad() {
    var visit = seenX, A = api.sso && api.sso(), again = function () { if (shown && st.page && st.page.board === 'assets' && asSum) paintAssets(); };
    if (!A || !asSum) return;
    var ok = asSum.chars.filter(function (c) { return c.state === 'ok'; });
    var ids = watch().slice(0, 200);
    if (!seenX.wRun && ids.length) {
      seenX.wRun = true;
      Mkt.stationPrices(JITA, ids, { background: true }).then(function (p) {
        if (visit !== seenX) return;
        var w = {};
        ids.forEach(function (id) { var x = p[id]; if (x && x.sell != null) w[id] = x.sell; });
        seenX.w = w; seenPut(function (c) { c.w = w; }); again();
      }, function () { /* no watch line */ });
    }
    if (!seenX.ctRun && !ctSum && A.has && ok.some(function (c) { return A.has(window.WCAssets.CON_SCOPE, c.id); })) {
      seenX.ctRun = true;
      window.WCAssets.contracts().then(function (c) { if (visit !== seenX) return; if (!ctSum) ctSum = c; again(); }, function () { /* no contracts line */ });
    }
    var kc = ok.filter(function (c) { return A.has && A.has(KM_SCOPE, c.id); });
    if (!seenX.kmRun && kc.length && A.esi) {
      seenX.kmRun = true;
      var base = seenBase(), known = base && base.k || null, got = {}, fresh = [];
      Promise.all(kc.map(function (c) {
        return A.esi('/characters/' + c.id + '/killmails/recent/', { char: c.id }).then(function (r) {
          var list = (Array.isArray(r.body) ? r.body : []).slice(0, 50);
          got[c.id] = list.map(function (x) { return +x.killmail_id; });
          if (known && known[c.id]) list.forEach(function (x) { if (known[c.id].indexOf(+x.killmail_id) < 0) fresh.push({ id: +x.killmail_id, h: x.killmail_hash, c: c.id }); });
        }, function () { /* that character's line is left out */ });
      })).then(function () {
        if (visit !== seenX) return;
        seenPut(function (c) { c.k = got; });
        // only the new ones are read, at most SEEN_KM: when and whose loss
        return Promise.all(fresh.slice(0, SEEN_KM).map(function (x) {
          return window.WCNet.publicJson('https://esi.evetech.net/killmails/' + x.id + '/' + encodeURIComponent(x.h) + '/?compatibility_date=2026-11-19').then(function (k) {
            return { c: x.c, at: Date.parse(k.killmail_time) || 0, loss: !!(k.victim && k.victim.character_id === x.c) };
          }, function () { return null; });
        }));
      }).then(function (list) {
        if (visit !== seenX) return;
        seenX.km = { all: !!known, list: (list || []).filter(Boolean), more: Math.max(0, fresh.length - SEEN_KM) }; again();
      }, function () { /* no kills line */ });
    }
  }
  // char: one character's changes; the watched prices are nobody's in particular and stay on the page of all
  function seenHtml(ok, bal, part, char) {
    var base = seenBase(), now = Date.now();
    if (!base) return '<p class="as-since as-since0">' + esc(t('as.sinceFirst')) + '</p>';
    var rows = [], busy = !!part;
    // net worth: the characters in both, items + escrow, and the wallet where both visits had it
    if (base.v && !part) {
      var d = 0, from = 0, n = 0;
      ok.forEach(function (c) {
        if (c.missed || c.ordersMissing || base.v[c.id] == null) return;
        var amount = vaultValue(vaultQty(c.id));
        if (amount == null) return;
        var v = c.value + (c.escrow || 0) + amount; d += v - base.v[c.id]; from += base.v[c.id]; n++;
        if (base.b && base.b[c.id] != null && bal[c.id] != null) { d += bal[c.id] - base.b[c.id]; from += base.b[c.id]; }
      });
      if (n) rows.push('<li><span>' + esc(t('as.total')) + '</span><b class="' + wlTone(d).trim() + '">' + esc(wlSigned(d) + (from > 0 ? ' (' + asPctChg(d, from) + ')' : '')) + '</b></li>');
    }
    var w = asWal();
    if (w) {
      var s = 0, b = 0, ns = 0, nb = 0;
      w.tx.forEach(function (x) { if (x.at > base.at && (!char || x.char === char)) { if (x.buy) { b += x.qty * x.price; nb++; } else { s += x.qty * x.price; ns++; } } });
      if (ns || nb) rows.push('<li><span>' + esc(t('wl.title')) + '</span><b>' + esc(t('as.sinceTx', nf(ns, 0), isk(s), nf(nb, 0), isk(b))) + '</b></li>');
    } else busy = true;
    if (ctSum) {
      var mine = {}, cd = 0, cn = 0, cx = 0;
      ctSum.chars.forEach(function (c) { mine[c.id] = 1; });
      ctSum.list.forEach(function (c) {
        if (char && c.mine.indexOf(char) < 0) return;
        if (/^finished/.test(c.status) && c.done > base.at) cd++;
        else if (c.issued > base.at && !mine[c.issuer] && ctLive(ctState(c, now))) cn++;
        else if (c.status === 'outstanding' && (char ? c.issuer === char : mine[c.issuer]) && c.expires > base.at && c.expires <= now) cx++;
      });
      if (cd || cn || cx) rows.push('<li><span>' + esc(t('ct.title')) + '</span><b>' + esc(t('as.sinceCt', nf(cd, 0), nf(cn, 0), nf(cx, 0))) + '</b></li>');
    } else if (seenX.ctRun) busy = true;
    if (seenX.km && seenX.km.all) {
      var kk = 0, kl = 0;
      seenX.km.list.forEach(function (x) {
        if (x.at <= base.at || (char && x.c !== char) || !ok.some(function (c) { return c.id === x.c; })) return;
        if (x.loss) kl++; else kk++;
      });
      if (kk || kl) rows.push('<li><span>' + esc(t('km.kill') + ' · ' + t('km.loss')) + '</span><b>' + esc(t('as.sinceKm', nf(kk, 0), nf(kl, 0)) + (seenX.km.more ? ' +' : '')) + '</b></li>');
    } else if (seenX.kmRun) busy = true;
    if (char) { /* no prices */ } else if (seenX.w && base.w) {
      var mv = Object.keys(seenX.w).filter(function (id) { return base.w[id] > 0; }).map(function (id) { return { id: +id, c: seenX.w[id] / base.w[id] - 1 }; })
        .filter(function (x) { return Math.abs(x.c) >= 0.03; }).sort(function (a, b) { return Math.abs(b.c) - Math.abs(a.c); });
      if (mv.length) rows.push('<li><span>' + esc(t('mkt.watch')) + '</span><b>' + mv.slice(0, 3).map(function (x) {
        return esc(typeLabel(x.id)) + ' <span class="' + wlTone(x.c).trim() + '">' + esc((x.c > 0 ? '+' : '−') + nf(Math.abs(x.c) * 100, 1) + '%') + '</span>';
      }).join(', ') + (mv.length > 3 ? ' +' + (mv.length - 3) : '') + '</b></li>');
    } else if (seenX.wRun) busy = true;
    var when = new Date(base.at).toLocaleString(locale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    return '<section class="as-since" aria-label="' + esc(t('as.since', when)) + '"><h3>' + esc(t('as.since', when)) + (busy ? ' <span class="note">…</span>' : '') + '</h3>' +
      (rows.length ? '<ul>' + rows.join('') + '</ul>' : '<p class="note">' + esc(busy ? t('mkt.loading') : t('as.sinceNone')) + '</p>') + '</section>';
  }

  // daily totals of the characters read now, on the days that have all of them
  function asSeries(ids, days) {
    var from = days ? asDay(Date.now() - (days - 1) * 864e5) : 0;
    return asHist().filter(function (e) { return e.d >= from && ids.every(function (id) { return e.c[id]; }); }).map(function (e) {
      return { d: e.d, v: ids.reduce(function (a, id) { return a + (+e.c[id][0] || 0) + (+e.c[id][1] || 0); }, 0) };
    });
  }
  // A character added lately has no earlier days, and asking for days with everyone would drop the whole past. The latest
  // starters are left out of the trend while that at least doubles its days; the page names them ({left: [id]}).
  function asTrend(ids, days) {
    var first = {}, keep = ids.slice(), left = [];
    asHist().forEach(function (e) { ids.forEach(function (id) { if (e.c[id] && !first[id]) first[id] = e.d; }); });
    keep.sort(function (a, b) { return (first[a] || Infinity) - (first[b] || Infinity) || a - b; });
    var pts = asSeries(keep, days);
    for (var n = keep.length - 1; n > 0; n--) {
      var some = keep.slice(0, n), p = asSeries(some, days);
      if (p.length >= 2 && p.length >= pts.length * 2) { pts = p; left = keep.slice(n); }
    }
    return { pts: pts, left: left };
  }
  // the value axis steps come from niceStep (with the item chart's code below): 1, 2 or 5 times a power of ten
  // an axis tick in the unit of the axis top (T, B, M), with only the decimals its step needs
  function iskTick(v, step, top) {
    var a = Math.abs(top), u = a >= 1e12 ? 1e12 : a >= 1e9 ? 1e9 : a >= 1e6 ? 1e6 : 1, r = step / u;
    return nf(v / u, r >= 1 ? 0 : r >= 0.1 ? 1 : r >= 0.01 ? 2 : 3) + (u === 1e12 ? 'T' : u === 1e9 ? 'B' : u === 1e6 ? 'M' : '');
  }
  // a change against a base in percent, with the decimals a small move needs (−13M of 481B is −0.003%, not −0.00%)
  function asPctChg(chg, base) {
    if (!(base > 0) || !isFinite(chg)) return '';
    var p = Math.abs(chg / base * 100), s = chg > 0 ? '+' : chg < 0 ? '−' : '';
    if (!p) return '0%';
    if (p < 0.001) return s + '<' + nf(0.001, 3) + '%';
    return s + nf(p, p >= 0.01 ? 2 : 3) + '%';
  }
  function asShort(n) { return new Date(asDayMs(n)).toLocaleDateString(locale(), { month: 'numeric', day: 'numeric' }); }
  /* The trend: net worth on each recorded day against a value axis, and under it the change from the day before
     as bars above or below a centre line. Both share the days. Pointing at a day (or tapping, focusing) shows its
     total and change in a tooltip; a tap pins it (asF.pt). The plot heights match their viewBox, so y is in pixels,
     and dots are round caps of zero-length strokes, which stay round while x stretches with the width. */
  var AS_PH = 132, AS_BH = 40, AS_PAD = 8, AS_IN = 24, AS_DOTS = 16, AS_TABS = 120, asPlot = null;
  function asChart(pts, pick) {
    var n = pts.length, t0 = asDayMs(pts[0].d), span = Math.max(asDayMs(pts[n - 1].d) - t0, 1), lo = Infinity, hi = -Infinity;
    pts.forEach(function (p) { lo = Math.min(lo, p.v); hi = Math.max(hi, p.v); });
    var step = niceStep(hi - lo || Math.abs(hi) * 0.02 || 1, 4), y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step;
    if (y1 <= y0) y1 = y0 + step;
    var X = pts.map(function (p) { return AS_IN + (asDayMs(p.d) - t0) / span * (1000 - 2 * AS_IN); });   // inset: end dots and bars stay inside
    var Y = function (v) { return AS_PAD + (y1 - v) / (y1 - y0) * (AS_PH - 2 * AS_PAD); };
    var f1 = function (v) { return v.toFixed(1); }, grid = '', ylab = '';
    for (var i = 0; y0 + i * step <= y1 + step / 2; i++) {
      var gv = y0 + i * step, gy = f1(Y(gv));
      grid += '<line class="as-grid" x1="0" x2="1000" y1="' + gy + '" y2="' + gy + '"></line>';
      ylab += '<span style="top:' + gy + 'px">' + esc(iskTick(gv, step, y1)) + '</span>';
    }
    var line = pts.map(function (p, k) { return (k ? 'L' : 'M') + f1(X[k]) + ' ' + f1(Y(p.v)); }).join('');
    var dot = function (k, cls) { var d = 'M' + f1(X[k]) + ' ' + f1(Y(pts[k].v)) + 'h0'; return '<path class="as-dot-r" d="' + d + '"></path><path class="' + cls + '" d="' + d + '"></path>'; };
    var dots = '', hit = '';
    pts.forEach(function (p, k) { if (n <= AS_DOTS || k === n - 1) dots += dot(k, 'as-dot'); });
    // the change from the day before (the day recorded before it), one bar per day after the first
    var chg = pts.map(function (p, k) { return k ? p.v - pts[k - 1].v : 0; }), dmax = 0, gap = 1000, bars = '', mid = AS_BH / 2;
    chg.forEach(function (c, k) { dmax = Math.max(dmax, Math.abs(c)); if (k) gap = Math.min(gap, X[k] - X[k - 1]); });
    var bw = Math.min(gap * 0.62, 2 * AS_IN - 4);
    chg.forEach(function (c, k) {
      if (!k || !c) return;
      var h = Math.max(Math.abs(c) / dmax * (mid - 2), 1.5);
      bars += '<rect class="' + (c > 0 ? 'as-up' : 'as-dn') + '" x="' + f1(X[k] - bw / 2) + '" y="' + f1(c > 0 ? mid - h : mid) + '" width="' + f1(bw) + '" height="' + f1(h) + '"></rect>';
    });
    pts.forEach(function (p, k) {
      var a = k ? (X[k - 1] + X[k]) / 2 : -20, b = k < n - 1 ? (X[k] + X[k + 1]) / 2 : 1020, on = p.d === pick;
      hit += '<g class="as-pt' + (on ? ' on' : '') + '" data-act="asPt" data-v="' + p.d + '" data-k="' + k + '" role="button" tabindex="' + (n <= AS_TABS || on || k === n - 1 ? 0 : -1) + '" aria-pressed="' + on + '" aria-label="' + esc(asTipText(pts, k)) + '">' +
        '<rect class="as-hit" x="' + f1(a) + '" y="0" width="' + f1(b - a) + '" height="' + AS_PH + '"></rect></g>';
    });
    // dates under the plot: every day when they fit, else about five spread over the time, never crowding
    var marks = [], want = n <= 8 ? n : 5;
    if (n <= 8) marks = pts.map(function (p, k) { return k; });
    else for (var j = 0; j < want; j++) {
      var tx = AS_IN + j / (want - 1) * (1000 - 2 * AS_IN), best = 0;
      X.forEach(function (x, k) { if (Math.abs(x - tx) < Math.abs(X[best] - tx)) best = k; });
      if (marks.indexOf(best) < 0 && (!marks.length || X[best] - X[marks[marks.length - 1]] >= 140)) marks.push(best);
    }
    if (n > 8 && marks[marks.length - 1] !== n - 1) { if (X[n - 1] - X[marks[marks.length - 1]] < 140) marks.pop(); marks.push(n - 1); }
    var xlab = marks.map(function (k, j) {
      var edge = j === 0 && X[k] < 80 ? ' class="l"' : j === marks.length - 1 && X[k] > 920 ? ' class="r"' : '';
      return '<span' + edge + ' style="left:' + (X[k] / 10).toFixed(2) + '%">' + esc(asShort(pts[k].d)) + '</span>';
    }).join('');
    asPlot = { pts: pts, X: X, Y: pts.map(function (p) { return Y(p.v); }), chg: chg, pick: pick };
    var bl = dmax ? isk(dmax) : '';
    return '<div class="as-plot">' +
      '<div class="as-yax" style="height:' + AS_PH + 'px" aria-hidden="true">' + ylab + '</div>' +
      '<div class="as-pw"><svg class="as-svg" viewBox="0 0 1000 ' + AS_PH + '" preserveAspectRatio="none" role="group" aria-label="' + esc(t('as.trend')) + '">' +
        grid + '<path class="as-area" d="' + line + 'L' + f1(X[n - 1]) + ' ' + AS_PH + 'L0 ' + AS_PH + 'Z"></path><path class="as-line" d="' + line + '"></path>' +
        '<line class="as-xh" x1="0" x2="0" y1="0" y2="' + AS_PH + '" visibility="hidden"></line>' + dots +
        '<path class="as-dot-r as-hd" d="M0 0h0" visibility="hidden"></path><path class="as-dot as-hd" d="M0 0h0" visibility="hidden"></path>' + hit + '</svg></div>' +
      '<span></span><div class="as-xax" aria-hidden="true">' + xlab + '</div>' +
      '<div class="as-yax as-bl" style="height:' + AS_BH + 'px" aria-hidden="true"><span style="top:2px">' + esc(bl && '+' + bl) + '</span><span style="top:' + (AS_BH - 2) + 'px">' + esc(bl && '−' + bl) + '</span></div>' +
      '<div class="as-pw"><svg class="as-bars" viewBox="0 0 1000 ' + AS_BH + '" preserveAspectRatio="none" aria-hidden="true">' +
        '<line class="as-mid" x1="0" x2="1000" y1="' + mid + '" y2="' + mid + '"></line>' + bars +
        '<line class="as-xh" x1="0" x2="0" y1="0" y2="' + AS_BH + '" visibility="hidden"></line></svg></div>' +
      '<span></span><div class="as-bcap" aria-hidden="true">' + esc(t('as.daily')) + '</div>' +
      '<div class="as-tip" role="status" hidden></div></div>';
  }
  // every day of the chart in a table, newest first: the values without pointing at the chart
  function asDayTable(pts) {
    var rows = '';
    for (var k = pts.length - 1; k >= 0; k--) {
      var p = pts[k], q = k ? pts[k - 1] : null, c = q ? p.v - q.v : 0;
      rows += '<tr><td>' + esc(asDate(p.d)) + '</td><td class="cnum">' + esc(isk(p.v)) + '</td><td class="cnum' + (q ? wlTone(c) : '') + '">' +
        (q ? esc(wlSigned(c)) + ' <small>' + esc(asPctChg(c, q.v)) + '</small>' : '–') + '</td></tr>';
    }
    return '<details class="as-days" data-keep="asDays"' + (keepOpen.asDays ? ' open' : '') + '><summary>' + esc(t('mkt.table')) + '</summary>' +
      '<div class="mscroll"><table class="mtable as-dt"><thead><tr><th>' + esc(t('mkt.date')) + '</th><th class="cnum">' + esc(t('as.net')) + '</th><th class="cnum">' +
      esc(t('as.chgCol')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div></details>';
  }
  // what the tooltip and a point's label say: the day, its total, and the change from the day recorded before it
  function asTipText(pts, k) {
    var p = pts[k], q = k ? pts[k - 1] : null;
    return asDate(p.d) + ' · ' + isk(p.v) + ' ISK' + (q ? ' · ' + wlSigned(p.v - q.v) + ' (' + asPctChg(p.v - q.v, q.v) + ') ' + t('as.chg', asDate(q.d)) : '');
  }
  function asTipHtml(pts, k) {
    var p = pts[k], q = k ? pts[k - 1] : null, c = q ? p.v - q.v : 0;
    return '<b class="as-tip-d">' + esc(asDate(p.d)) + '</b><span class="as-tip-v">' + esc(isk(p.v)) + ' <small>ISK</small></span>' +
      (q ? '<span class="as-tip-c' + wlTone(c) + '">' + esc(wlSigned(c) + ' (' + asPctChg(c, q.v) + ')') + ' <small>' + esc(t('as.chg', asDate(q.d))) + '</small></span>' : '');
  }
  // the hover layer: the crosshair follows the nearest day in both plots, the tooltip sits beside it
  function asChartBind() {
    var box = document.querySelector('#mmain .as-plot'), P = asPlot;
    if (!box || !P) return;
    var svg = box.querySelector('.as-svg'), tip = box.querySelector('.as-tip'), xh = box.querySelectorAll('.as-xh'), hd = box.querySelectorAll('.as-hd');
    var show = function (k) {
      if (k == null || !P.pts[k]) {
        tip.hidden = true;
        [].forEach.call(xh, function (l) { l.setAttribute('visibility', 'hidden'); });
        [].forEach.call(hd, function (d) { d.setAttribute('visibility', 'hidden'); });
        return;
      }
      var x = P.X[k].toFixed(1), d = 'M' + x + ' ' + P.Y[k].toFixed(1) + 'h0';
      [].forEach.call(xh, function (l) { l.setAttribute('x1', x); l.setAttribute('x2', x); l.setAttribute('visibility', 'visible'); });
      [].forEach.call(hd, function (e) { e.setAttribute('d', d); e.setAttribute('visibility', 'visible'); });
      tip.innerHTML = asTipHtml(P.pts, k); tip.hidden = false;
      var r = svg.getBoundingClientRect(), br = box.getBoundingClientRect(), px = r.left - br.left + P.X[k] / 1000 * r.width, w = tip.offsetWidth;
      var left = px + 12 + w <= br.width ? px + 12 : px - 12 - w;
      tip.style.left = Math.max(0, left) + 'px';
      tip.style.top = (r.top - br.top + (P.Y[k] < AS_PH / 2 ? AS_PH - tip.offsetHeight - 4 : 4)) + 'px';
    };
    var near = function (e) {
      var r = svg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width * 1000, best = 0;
      P.X.forEach(function (x, k) { if (Math.abs(x - fx) < Math.abs(P.X[best] - fx)) best = k; });
      return best;
    };
    var pinned = function () { var k = -1; P.pts.forEach(function (p, i) { if (p.d === P.pick) k = i; }); return k >= 0 ? k : null; };
    box.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') show(near(e)); });
    box.addEventListener('pointerleave', function () { show(pinned()); });
    box.addEventListener('focusin', function (e) { var g = e.target.closest && e.target.closest('g[data-k]'); if (g) show(+g.dataset.k); });
    box.addEventListener('focusout', function () { show(pinned()); });
    show(pinned());
  }
  // top market group of every market group
  var asTop = null;
  function asTops() {
    if (asTop) return asTop;
    asTop = I.g.map(function (g, k) { return k; });
    for (var k = 0; k < I.g.length; k++) if (I.g[k][1] >= 0) asTop[k] = asTop[I.g[k][1]];   // parents come first
    return asTop;
  }
  function asPlaceLabel(p) { return asPlaceName(p) + (p.kind === 'sys' && p.sys ? ' · ' + api.sysName(p.sys) : ''); }
  // slices of the whole: market group, location or character; at most eight (the validated hues), the rest folded into
  // Other, whose parts come along (.parts, largest first) for the list under the legend
  function asAlloc(sum, bal, by, plex) {
    var m = {}, add = function (k, name, v) { if (v > 0) { var s = m[k] || (m[k] = { name: name, v: 0 }); s.v += v; } };
    if (by === 'char') sum.chars.forEach(function (c) { if (c.state === 'ok') add('c' + c.id, c.name, c.value + (c.escrow || 0) + (bal[c.id] || 0) + (vaultValue(vaultQty(c.id)) || 0)); });
    else {
      var top = asTops();
      sum.places.forEach(function (p) {
        if (by === 'place') { add(p.key, asPlaceLabel(p), p.value); return; }
        p.items.forEach(function (x) {
          var k = byType[x.type], g = k != null ? top[I.t[k][1]] : -1;
          add(g >= 0 ? 'g' + g : 'x', g >= 0 ? groupName(g) : '', x.value);
        });
      });
      add('isk', t('as.isk'), Object.keys(bal).reduce(function (a, id) { return a + bal[id]; }, 0));
      add('esc', t('as.escrow'), sum.escrow || 0);
      add('plex', t('vault.title'), plex);
    }
    var other = m.x ? m.x.v : 0, parts = m.x ? [{ name: t('as.noGroup'), v: m.x.v }] : [];
    var list = Object.keys(m).filter(function (k) { return k !== 'x'; }).map(function (k) { return m[k]; }).sort(function (a, b) { return b.v - a.v; });
    if (list.length + (other ? 1 : 0) > AS_SLICES) {
      parts = parts.concat(list.slice(AS_SLICES - 1));
      other += list.slice(AS_SLICES - 1).reduce(function (a, s) { return a + s.v; }, 0);
      list = list.slice(0, AS_SLICES - 1);
    }
    if (other > 0) list.push({ name: t('as.rest'), v: other, rest: true, parts: parts.sort(function (a, b) { return b.v - a.v; }) });
    return list;
  }
  function asPct(v, total) { var p = total > 0 ? v / total * 100 : 0; return p > 0 && p < 0.1 ? '<' + nf(0.1, 1) + '%' : nf(p, 1) + '%'; }
  function asAllocHtml(list) {
    var total = list.reduce(function (a, s) { return a + s.v; }, 0);
    if (!(total > 0)) return '<p class="mnote">' + esc(t('as.empty')) + '</p>';
    var cls = function (s, i) { return s.rest ? 'as-c0' : 'as-c' + (i + 1); };
    return '<div class="as-bar" role="img" aria-label="' + esc(t('as.alloc')) + '">' + list.map(function (s, i) {
      return '<span class="' + cls(s, i) + '" style="width:' + (s.v / total * 100).toFixed(3) + '%" title="' + esc(s.name + ' · ' + asPct(s.v, total)) + '"></span>';
    }).join('') + '</div><ul class="as-leg">' + list.map(function (s, i) {
      return '<li><i class="as-sw ' + cls(s, i) + '"></i><span class="as-ln">' + esc(s.name) + '</span><span class="as-lp">' + esc(asPct(s.v, total)) +
        '</span><span class="as-lv">' + esc(isk(s.v)) + '</span></li>';
    }).join('') + '</ul>' + asRestHtml(list[list.length - 1], total);
  }
  // what Other holds, one row each under the legend: no hue of its own (a 9th colour is not told apart), its share of
  // the whole and its value. Beside the trend card it fills the height left and scrolls past it (map.css .as-more)
  function asRestHtml(rest, total) {
    if (!rest || !rest.rest || !rest.parts || !rest.parts.length) return '';
    return '<div class="as-more"><div class="as-more-h">' + esc(t('as.restIn', nf(rest.parts.length, 0))) + '</div><ul class="as-leg">' + rest.parts.map(function (s) {
      return '<li title="' + esc(s.name) + '"><i class="as-sw as-sw-o"></i><span class="as-ln">' + esc(s.name) + '</span><span class="as-lp">' + esc(asPct(s.v, total)) +
        '</span><span class="as-lv">' + esc(isk(s.v)) + '</span></li>';
    }).join('') + '</ul></div>';
  }
  // every item type over the matching places, largest first
  // a copy or an item on a sell order says so after its name
  // ---------- what the net worth is valued at ----------
  // avg: CCP's average price (ESI /markets/prices/; the history is kept in it); buy: Jita's best buy (selling all of it
  // now, before fees); sell: Jita's lowest sell. Jita prices are Fuzzwork's summaries for every type held, read once
  // per asset list in the background. A type without a Jita price on the chosen side keeps its average price (kept).
  // A type is flagged (asFar) when it is worth AS_FAR_MIN or more at its average and the average is AS_FAR_X times
  // Jita's best buy or more, or Jita has no buy order for it: what it would sell for can be far below its average.
  var asJita = null, asJitaRun = null, asViewGot = null, asFarGot = null, AS_FAR_MIN = 1e7, AS_FAR_X = 2;
  function asJitaLoad(sum) {
    if (!sum || (asJita && asJita.for === sum) || asJitaRun === sum) return;
    asJitaRun = sum;
    var types = {};
    sum.places.forEach(function (p) { p.items.forEach(function (x) { if (!x.bpc) types[x.type] = 1; }); });
    Mkt.stationPrices(JITA, Object.keys(types).map(Number), { background: true }).then(function (p) {
      if (asJitaRun !== sum) return;
      asJita = { for: sum, p: p, at: Date.now() }; asJitaRun = null;
      if (shown && st.page && st.page.board === 'assets' && asSum === sum) paintAssets();
    }, function () { if (asJitaRun === sum) { asJitaRun = null; asJita = { for: sum, p: null, at: Date.now() }; } });
  }
  // type -> how many times Jita's best buy its average is (Infinity: no buy order in Jita), for the flagged types
  function asFarOf(sum) {
    if (!asJita || asJita.for !== sum || !asJita.p) return {};
    if (asFarGot && asFarGot.for === sum && asFarGot.at === asJita.at) return asFarGot.m;
    var q = {}, v = {}, m = {};
    sum.places.forEach(function (p) { p.items.forEach(function (x) { if (!x.bpc) { q[x.type] = (q[x.type] || 0) + x.qty; v[x.type] = (v[x.type] || 0) + x.value; } }); });
    Object.keys(q).forEach(function (k) {
      if (v[k] < AS_FAR_MIN || !q[k]) return;
      var j = asJita.p[k], unit = v[k] / q[k];
      if (!j || j.buy == null) m[k] = { x: Infinity, v: v[k] };
      else if (unit >= j.buy * AS_FAR_X) m[k] = { x: unit / j.buy, v: v[k] };
    });
    asFarGot = { for: sum, at: asJita.at, m: m };
    return m;
  }
  // the asset list valued on the chosen side: a copy with every item, place and character total worked out again
  function asView(sum) {
    var mode = asF.val;
    if (mode !== 'buy' && mode !== 'sell') return sum;
    if (!asJita || asJita.for !== sum || !asJita.p) return sum;
    if (asViewGot && asViewGot.for === sum && asViewGot.mode === mode && asViewGot.at === asJita.at) return asViewGot.sum;
    var P = asJita.p, chars = {}, out = Object.assign({}, sum, { places: [], chars: [], total: 0, bySys: {}, kept: 0, mode: mode });
    sum.chars.forEach(function (c) { chars[c.id] = Object.assign({}, c, { value: 0 }); });
    sum.places.forEach(function (p) {
      var q = Object.assign({}, p, { items: [], value: 0 });
      p.items.forEach(function (x) {
        var j = P[x.type], u = j ? j[mode] : null, unit = x.bpc ? 0 : u != null ? u : x.qty ? x.value / x.qty : 0;
        if (!x.bpc && u == null) out.kept++;
        var y = Object.assign({}, x, { value: unit * x.qty, kept: !x.bpc && u == null });
        Object.keys(x.chars).forEach(function (id) { if (chars[id]) chars[id].value += unit * x.chars[id]; });
        q.items.push(y); q.value += y.value;
      });
      q.items.sort(function (a, b) { return b.value - a.value; });
      out.places.push(q); out.total += q.value;
      if (q.sys) out.bySys[q.sys] = (out.bySys[q.sys] || 0) + q.value;
    });
    out.places.sort(function (a, b) { return (b.kind === 'safe') - (a.kind === 'safe') || b.value - a.value; });
    out.chars = sum.chars.map(function (c) { return chars[c.id]; }).sort(function (a, b) { return b.value - a.value; });
    asViewGot = { for: sum, mode: mode, at: asJita.at, sum: out };
    return out;
  }
  // the flagged types a character holds, with its own share of the value
  function asFarHere(far, sum) {
    var v = {}, m = {};
    sum.places.forEach(function (p) { p.items.forEach(function (x) { if (!x.bpc && far[x.type]) v[x.type] = (v[x.type] || 0) + x.value; }); });
    Object.keys(v).forEach(function (k) { if (v[k] >= AS_FAR_MIN) m[k] = { x: far[k].x, v: v[k] }; });
    return m;
  }
  function asFarLine(far, valued, sum) {
    var ks = Object.keys(far), v = ks.reduce(function (a, k) { return a + far[k].v; }, 0);
    var kept = valued && sum.kept ? '<p class="as-farl">' + esc(t('as.valKept', nf(sum.kept, 0))) + '</p>' : '';
    if (!ks.length || valued) return kept;
    return '<p class="as-farl">' + esc(t('as.farLine', nf(ks.length, 0), isk(v))) + ' <button type="button" class="link" data-act="asVal" data-v="buy">' + esc(t('as.farSee')) + '</button></p>';
  }
  // where the numbers come from and how old they are
  function asSrcLine(sum) {
    var parts = [t('as.srcEsi', asWhen(sum.at))];
    if (sum.priceAt) parts.push(t('as.srcAvg', asWhen(sum.priceAt)));
    if (asJita && asJita.for === sum) parts.push(asJita.p ? t('as.srcJita', asTime(asJita.at)) : t('as.srcJitaNo'));
    return parts.join(' · ');
  }
  function asFarTag(f) {
    if (!f) return '';
    var tip = f.x === Infinity ? t('as.farNone') : t('as.farTip', nf(f.x, 1));
    return ' <span class="as-far" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + esc(t('as.far')) + '</span>';
  }

  function asTag(x) { return x.bpc || x.sell ? ' <span class="note">' + esc(t(x.bpc ? 'as.bpc' : 'as.onSale')) + '</span>' : ''; }
  function asHoldings(sum) {
    var m = {}, list = [];
    sum.places.forEach(function (p) {
      var items = asMatch(p);
      if (!items) return;
      items.forEach(function (x) {
        var key = x.type + (x.bpc ? 'c' : '') + (x.sell ? 's' : ''), h = m[key];
        if (!h) { h = m[key] = { key: key, type: x.type, bpc: x.bpc, sell: x.sell, qty: 0, value: 0, at: [] }; list.push(h); }
        h.qty += x.qty; h.value += x.value; h.at.push({ p: p, qty: x.qty, value: x.value });
      });
    });
    return list.sort(function (a, b) { return b.value - a.value || b.qty - a.qty; });
  }
  function asHoldHtml(list, total, names, far) {
    var max = list.length ? list[0].value : 0, rows = '';
    list.slice(0, AS_ROWS).forEach(function (h) {
      names[h.type] = 1;
      var open = asOpen['t:' + h.key], w = max > 0 ? Math.max(h.value / max * 100, h.value > 0 ? 2 : 0) : 0;
      rows += '<tbody class="as-place' + (open ? ' open' : '') + '"><tr><td class="cname as-n">' + typeCell(h.type, asTag(h) + (h.bpc ? '' : asFarTag(far && far[h.type]))) +
        '</td><td class="cnum as-q" data-l="' + esc(t('as.qty')) + '">' + nf(h.qty, 0) + '</td><td class="cnum as-unit">' + (h.bpc ? '–' : isk(h.value / h.qty)) + '</td><td class="cnum as-v">' + (h.bpc ? '–' : isk(h.value)) +
        '</td><td class="cnum as-share" data-l="' + esc(t('as.share')) + '"><span class="as-sh"><span>' + esc(asPct(h.value, total)) + '</span><span class="as-meter"><i style="width:' + w.toFixed(1) + '%"></i></span></span></td>' +
        '<td class="cnum as-pl"><button type="button" class="link as-at" data-act="asHold" data-k="' + esc(h.key) + '" aria-expanded="' + !!open + '">' +
        esc(t('as.nPlaces', nf(h.at.length, 0))) + ' ' + (open ? '▾' : '▸') + '</button></td></tr>';
      if (open) h.at.slice().sort(function (a, b) { return b.value - a.value || b.qty - a.qty; }).forEach(function (a) {
        var rg = asRegion(a.p);
        rows += '<tr class="as-it"><td class="cname as-n">' + esc(asPlaceName(a.p)) + asOwnTag(a.p) + '</td><td class="cnum as-q" data-l="' + esc(t('as.qty')) + '">' + nf(a.qty, 0) +
          '</td><td class="as-unit"></td><td class="cnum as-v">' + (h.bpc ? '–' : isk(a.value)) + '</td><td class="as-where" colspan="2">' + asSysCell(a.p.sys) + (rg ? ' <span class="as-reg">' + esc(rg) + '</span>' : '') + '</td></tr>';
      });
      rows += '</tbody>';
    });
    return '<div class="mscroll"><table class="mtable as-t as-ht mc"><thead><tr><th class="cname">' + esc(t('mine.item')) + '</th><th class="cnum">' + esc(t('as.qty')) +
      '</th><th class="cnum as-unit">' + esc(t('wl.price')) + '</th><th class="cnum">' + esc(t('as.value')) + '</th><th class="cnum as-share">' + esc(t('as.share')) +
      '</th><th class="cnum">' + esc(t('mine.place')) + '</th></tr></thead>' + rows + '</table></div>' +
      (list.length > AS_ROWS ? '<p class="mnote">' + esc(t('as.more', list.length - AS_ROWS)) + '</p>' : '');
  }
  // while a search or filter is on, every matching place opens; one closed by hand stays closed until the filter changes
  var asShut = { f: '', m: {} }, asLimit = AS_ROWS, asLimitFor = '';
  function asFilt() { return asF.q.trim() || asF.sys || asF.safe ? asF.q.trim().toLowerCase() + '|' + asF.sys + '|' + asF.safe : ''; }
  function asPlaceHtml(sum, names) {
    var rows = '', shown = 0, filt = asFilt(), count = 0;
    if (asLimitFor !== filt) { asLimitFor = filt; asLimit = AS_ROWS; }
    sum.places.forEach(function (p) {
      var items = asMatch(p);
      if (!items) return;
      var open = filt ? !(asShut.f === filt && asShut.m[p.key]) : asOpen[p.key], v = items === p.items ? p.value : items.reduce(function (a, x) { return a + x.value; }, 0);
      rows += '<tbody class="as-place' + (open ? ' open' : '') + '"><tr class="as-ph" data-act="asPlace" data-k="' + esc(p.key) + '" aria-expanded="' + !!open + '"><td class="cname as-n"><span class="tarrow">' + (open ? '▾' : '▸') + '</span>' +
        esc(asPlaceName(p)) + asOwnTag(p) + '</td><td class="as-reg">' + esc(asRegion(p)) + '</td><td class="as-sysc">' + asSysCell(p.sys) + '</td><td class="cnum as-kn" data-l="' + esc(t('as.kinds')) + '">' + nf(items.length, 0) +
        '</td><td class="cnum as-v">' + isk(v) + '</td></tr>';
      if (open) {
        // A filter opens every match, so share one allowance across locations.
        var limit = filt ? Math.max(0, asLimit - count) : AS_ROWS;
        count += items.length;
        items.slice(0, limit).forEach(function (x) {
          names[x.type] = 1;
          var who = Object.keys(x.chars);
          rows += '<tr class="as-it"><td class="cname as-n">' + typeCell(x.type, asTag(x)) + '</td><td class="as-who" colspan="2">' +
            esc(sum.chars.length > 1 ? who.map(function (id) { var c = sum.chars.filter(function (y) { return y.id === +id; })[0]; return c ? c.name : id; }).join(', ') : '') +
            '</td><td class="cnum as-q" data-l="' + esc(t('as.qty')) + '">' + nf(x.qty, 0) + '</td><td class="cnum as-v">' + (x.bpc ? '–' : isk(x.value)) + '</td></tr>';
        });
        if (!filt && items.length > AS_ROWS) rows += '<tr class="as-it"><td colspan="5" class="note">' + esc(t('as.more', items.length - AS_ROWS)) + '</td></tr>';
      }
      rows += '</tbody>';
      shown++;
    });
    return shown ? '<div class="mscroll"><table class="mtable as-t as-pt mc"><thead><tr><th class="cname">' + esc(t('mine.place')) + '</th><th class="as-reg">' + esc(t('as.region')) + '</th><th class="as-sysc">' + esc(t('as.sys')) + '</th><th class="cnum">' + esc(t('as.kinds')) +
      '</th><th class="cnum">' + esc(t('as.value')) + '</th></tr></thead>' + rows + '</table></div>' +
      (filt && count > asLimit ? '<button type="button" class="mbtn" data-act="asMore">' + esc(t('wl.next')) + ' · ' + asLimit + '/' + count + '</button>' : '') : '';
  }
  // items waiting in Asset Safety: types, value and the characters they belong to, with a filter
  function asSafeHtml(sum) {
    var safe = sum.places.filter(function (p) { return p.kind === 'safe'; });
    if (!safe.length) return '';
    var v = 0, types = {}, who = {};
    safe.forEach(function (p) {
      v += p.value;
      p.items.forEach(function (x) { types[x.type + (x.bpc ? 'c' : '')] = 1; Object.keys(x.chars).forEach(function (id) { who[id] = 1; }); });
    });
    var names = sum.chars.length > 1 ? sum.chars.filter(function (c) { return who[c.id]; }).map(function (c) { return c.name; }).join(', ') : '';
    return '<div class="as-safe" role="status"><p><b>' + esc(t('as.safe')) + '</b> · ' + esc(t('as.safeLine', nf(Object.keys(types).length, 0), isk(v)) + (names ? ' · ' + names : '')) +
      ' <button type="button" class="mbtn' + (asF.safe ? ' on' : '') + '" data-act="asSafe" aria-pressed="' + asF.safe + '">' + esc(t('as.safeOnly')) + '</button></p>' +
      '<p class="note">' + esc(t('as.safeNote')) + '</p></div>';
  }
  function asSeg(act, cur, opts) {
    return '<span class="as-seg">' + opts.map(function (o) {
      var on = String(cur) === String(o[0]);
      return '<button type="button" class="mbtn' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + on + '">' + esc(o[1]) + '</button>';
    }).join('') + '</span>';
  }
  function paintAssets() {
    var main = $('mmain'), full = asSum, old = $('asQ');
    if (old && old.composing) { old.refresh = true; return; }
    var focused = old && document.activeElement === old, start = focused && old.selectionStart, end = focused && old.selectionEnd;
    if (!full) { main.innerHTML = asHead(t('as.title'), t('as.noLogin')); return; }
    // cur: the character whose tab is open; the prices belong to the whole list, so they are put on before its part is taken
    var cur = asCharOf(full), whole = asView(full), valued = whole !== full, far = asFarOf(full), base = full, sum = whole;
    if (cur) { base = window.WCAssets.only(full, cur); sum = valued ? window.WCAssets.only(whole, cur) : base; far = asFarHere(far, base); }
    var isOk = function (c) { return c.state === 'ok'; }, ok = sum.chars.filter(isOk), w = asWal(), balAll = w || asWalErr ? asBal(w) : asBalLast(whole.chars.filter(isOk)), bal = balAll;
    if (cur) { bal = {}; if (balAll[cur] != null) bal[cur] = balAll[cur]; }
    var vault = vaultTotal(ok), plex = vault.value || 0;
    var wv = Object.keys(bal).reduce(function (a, id) { return a + bal[id]; }, 0), net = sum.total + (sum.escrow || 0) + wv + plex, netAvg = base.total + (base.escrow || 0) + wv + plex;
    var top = '';
    if (ok.length) {
      var ids = ok.map(function (c) { return c.id; }), today = asDay(sum.at), prev = null;
      if (vault.value != null && !base.part && !ok.some(function (c) { return c.missed || c.ordersMissing; })) asSeries(ids, 0).forEach(function (p) { if (p.d < today) prev = p; });
      var chg = prev ? netAvg - prev.v : 0, tr = asTrend(ids, asF.days), pts = tr.pts;
      var hero = '<div class="as-hero"><span class="as-hero-l">' + esc(t('as.total')) + '</span>' +
        '<span class="as-hero-v" title="' + esc(fullIsk(net) + ' ISK') + '">' + esc(isk(net)) + ' <small>ISK</small></span>' +
        (valued ? '<span class="as-hero-d"><span>' + esc(t('as.valAvgIs', isk(netAvg))) + '</span></span>' :
          prev ? '<span class="as-hero-d' + wlTone(chg) + '">' + esc(wlSigned(chg) + (prev.v > 0 ? ' (' + asPctChg(chg, prev.v) + ')' : '')) +
          ' <span>' + esc(t('as.chg', asDate(prev.d))) + '</span></span>' : '') +
        '<span class="as-hero-split"><span>' + esc(t('as.items')) + ' <b>' + esc(isk(sum.total)) + '</b></span><span>' + esc(t('wl.bal')) + ' <b>' +
        esc(w && !(cur && bal[cur] == null) ? isk(wv) : asWalErr || w ? '–' : wv > 0 ? isk(wv) + ' …' : '…') + '</b></span>' + (sum.escrow > 0 ? '<span>' + esc(t('as.escrow')) + ' <b>' + esc(isk(sum.escrow)) + '</b></span>' : '') + '</span>' +
        vaultHtml(vault) +
        '<div class="as-val"><span>' + esc(t('as.val')) + '</span>' + asSeg('asVal', asF.val, [['avg', t('as.valAvg')], ['buy', t('as.valBuy')], ['sell', t('as.valSell')]]) + '</div>' +
        asFarLine(far, valued, sum) + '<p class="as-src">' + esc(asSrcLine(full)) + '</p></div>';
      var rng = pts.length >= 2 ? pts[pts.length - 1].v - pts[0].v : 0;
      var trend = '<figure class="wl-chart as-chart"><figcaption><span class="as-cap"><span>' + esc(t('as.trend')) + (valued ? ' <small>' + esc(t('as.trendAvg')) + '</small>' : '') + '</span>' +
        (pts.length >= 2 ? '<span class="as-rng' + wlTone(rng) + '">' + esc(wlSigned(rng) + ' (' + asPctChg(rng, pts[0].v) + ')') + ' <small>' + esc(t('as.chg', asDate(pts[0].d))) + '</small></span>' : '') + '</span>' +
        asSeg('asDays', asF.days, [[7, t('wl.d7')], [30, t('wl.d30')], [90, t('as.d90')], [365, t('as.d365')], [0, t('as.dAll')]]) + '</figcaption>' +
        (pts.length >= 2 ? asChart(pts, asF.pt) + (tr.left.length ? '<p class="note">' + esc(t('as.trendLeft', ok.filter(function (c) { return tr.left.indexOf(c.id) >= 0; }).map(function (c) { return c.name; }).join(', '))) + '</p>' : '') + asDayTable(pts) : '<p class="as-histnote">' + esc(t('as.histNote')) + '</p>') + '</figure>';
      var by = cur && asF.by === 'char' ? 'cat' : asF.by;
      var alloc = '<section class="as-card"><div class="as-cardh"><span>' + esc(t('as.alloc')) + '</span>' +
        asSeg('asBy', by, [['cat', t('as.byCat')], ['place', t('mine.place')]].concat(cur ? [] : [['char', t('as.who')]])) + '</div>' + asAllocHtml(asAlloc(sum, bal, by, plex)) + '</section>';
      top = '<div class="as-top"><section class="as-card">' + hero + trend + '</section>' + alloc + '</div>';
    }
    var tab = asF.tab === 'place' ? 'place' : 'hold';
    function results() {
      if ($('asQ') !== q) return;
      var body = '', names = {};
      if (ok.length) {
        if (tab === 'hold') { var hold = asHoldings(sum); body = hold.length ? asHoldHtml(hold, net, names, far) : ''; }
        else body = asPlaceHtml(sum, names);
      }
      $('asResults').innerHTML = body || asEmptyHtml(sum.chars, ok.length, cur && !asFilt() ? 'as.charNone' : 'as.empty');
      asNames(Object.keys(names).map(Number), results);
    }
    var acts = '<button type="button" class="mbtn" data-act="asRefresh">' + esc(t('as.refresh')) + '</button>';
    if (ok.length && !cur && api.openAssetMap && sum.bySys && Object.keys(sum.bySys).some(function (id) { return sum.bySys[id] > 0; })) {
      acts += '<button type="button" class="mbtn" data-act="asMap">' + esc(t('as.map')) + '</button>';
    }
    // a refresh inside the hour gets the same list back from ESI: say when the next one comes
    var same = !asBusy && asPressed && Date.now() - asPressed < 20000 && sum.next > Date.now();
    var chn = function (c) { return c.value + (c.escrow || 0) + (balAll[c.id] || 0) + (vaultValue(vaultQty(c.id)) || 0); }, chv = function (c) { return isk(chn(c)); };
    main.innerHTML = asHead(t('as.title'), ok.length ? t('as.sub', ok.length, asWhen(sum.at)) : '', acts) +
      asBusyHtml() + (same ? '<p class="mnote" role="status">' + esc(t('as.cached', asTime(sum.next))) + '</p>' : '') +
      (full.chars.length > 1 ? asTabsHtml(whole, chv, chn) : '') + asGrantHtml(sum.chars) +
      (full.chars.length < 2 || (!cur && full.chars.length > AS_CHIPS) ? asChips(sum.chars, chv, chn, true) : '') +
      (sum.priced ? '' : '<p class="mnote mfail">' + esc(t('as.noPrice')) + '</p>') + (ok.length ? asSafeHtml(sum) : '') + (ok.length && sum.priced ? seenHtml(base.chars.filter(function (c) { return c.state === 'ok'; }), bal, base.part, cur) : '') + top +
      (ok.length ? '<div class="mtabs" role="tablist">' + [['hold', t('as.tabHold')], ['place', t('as.tabPlace')]].map(function (o) {
        return '<button type="button" role="tab" data-act="asTab" data-v="' + o[0] + '" aria-selected="' + (tab === o[0]) + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div>' : '') +
      '<div class="as-filter"><input id="asQ" type="search" autocomplete="off" spellcheck="false" placeholder="' + esc(t('as.q')) + '" aria-label="' + esc(t('as.q')) + '" value="' + esc(asF.q) + '">' +
      (asF.sys ? '<button type="button" class="mbtn on" data-act="asSysOff">' + esc(t('as.sysOnly', api.sysName(asF.sys))) + ' ×</button>' : '') +
      (asF.safe ? '<button type="button" class="mbtn on" data-act="asSafe">' + esc(t('as.safe')) + ' ×</button>' : '') + '</div>' +
      '<div id="asResults"></div>' +
      (ok.length ? recHtml(false) : '') + qTip(t('as.note'));
    recBind();
    var q = $('asQ'), timer;
    function search() {
      asF.q = q.value;
      clearTimeout(timer);
      // a Korean syllable stays open until the next key: the list follows it, only the box itself is left alone
      timer = setTimeout(function () {
        if (q.refresh && !q.composing && $('asQ') === q) paintAssets(); else results();
      }, 150);
    }
    q.addEventListener('compositionstart', function () { q.composing = true; });
    q.addEventListener('compositionend', function () { q.composing = false; search(); });
    q.addEventListener('input', search);
    if (focused) { q.focus({ preventScroll: true }); q.setSelectionRange(start, end); }
    results();
    var pick = $('asChar');
    if (pick) pick.addEventListener('change', function () { asCharGo(+pick.value); });
    // the reads that go with a whole list wait for it
    if (!full.part) asDeco(full);
    if (full.priced && !full.part && full.chars.some(isOk)) { seenLoad(); asJitaLoad(full); }
    if (top && main.querySelector('.as-plot')) asChartBind(); else asPlot = null;
  }
  // owners and wormhole regions come in after the list: paint once more when anything new arrived
  var asDecoFor = null;
  function asDeco(sum) {
    if (!sum || asDecoFor === sum || !window.WCAssets.decorate) return;
    asDecoFor = sum;
    window.WCAssets.decorate(sum).then(function (got) { if (got && asSum === sum && $('asQ')) { asViewGot = null; paintAssets(); } }, function () { /* names stay as they are */ });
  }

  // ---------- records kept on this device past ESI's 30 days (app/ledger.js) ----------
  // the wallet as ESI sent it, with every trade and fee this device kept for the same characters added (w.led: per
  // character, the spans read whole and the gaps between them). The same read is merged once.
  var Led = window.WCLedger || null, nwOk = false, ledFor = null, ledGot = null, recStat = null, recAsk = null, recMsg = '';
  function wlLoad(force) {
    var visit = seenX;
    return window.WCAssets.wallet(force).then(function (w) {
      if (visit !== seenX) return null;
      if (!w || !Led) return w;
      if (ledFor === w && ledGot && ledGot.led.kept) return ledGot;
      return Led.mergeWallet(w).then(function (led) {
        if (visit !== seenX) return null;
        ledFor = w; recStat = null;
        return (ledGot = Object.assign({}, w, { tx: led.tx, fees: led.fees, led: led }));
      }, function () { return w; });
    });
  }
  // the first day kept for the characters of a wallet (yyyy-mm-dd), else ESI's 30 days
  function wlFirst(w, char) {
    var now = new Date(), esi = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime(), first = 0;
    if (w && w.led) Object.keys(w.led.chars).forEach(function (id) { if (!char || +id === char) { var f = w.led.chars[id].first; if (f && (!first || f < first)) first = f; } });
    return wlDate(new Date(first && first < esi ? first : esi));
  }
  // the spans no read covered inside [start, stop): ESI dropped them before the page was opened again
  function wlGaps(w, start, stop, char) {
    if (!w || !w.led) return [];
    var out = [];
    Object.keys(w.led.chars).forEach(function (id) {
      if (char && +id !== char) return;
      w.led.chars[id].gaps.forEach(function (g) { var a = Math.max(g[0], start), b = Math.min(g[1], stop); if (b > a) out.push([a, b]); });
    });
    return Led ? Led.joinSpans(out) : out;
  }
  function recLocal(k, v) { if (arguments.length > 1) return api.save(k, v); return api.load(k, null); }
  function recDay(ms) { return new Date(ms).toLocaleDateString(locale(), { year: 'numeric', month: 'short', day: 'numeric' }); }
  // what this device keeps, a backup to move it to another device, and (wallet page) the trades as CSV
  function recHtml(csv) {
    if (!Led) return '';
    var s = recStat;
    if (!s && !recAsk) recAsk = Led.stats().then(function (x) {
      recStat = x; recAsk = null;
      var box = $('recBox'); if (box) { box.outerHTML = recHtml(!!box.dataset.csv); recBind(); }
    }, function () { recAsk = null; });
    var line = !s ? t('mkt.loading') : t('rec.line', nf(s.tx, 0), s.first ? recDay(s.first) : '–', nf(s.days, 0));
    return '<details class="rec" id="recBox" data-keep="rec"' + (csv ? ' data-csv="1"' : '') + (keepOpen.rec ? ' open' : '') + '><summary><b>' + esc(t('rec.title')) + '</b> <span>' + esc(line) + '</span></summary>' +
      (s && !s.kept && !csv ? '<p class="mnote mfail">' + esc(t('rec.noKeep')) + '</p>' : '') +
      (s && s.kept ? '<p class="mnote' + (s.safe === false ? ' mfail' : '') + '">' + esc(t(s.safe === false ? 'rec.unsafe' : s.safe ? 'rec.safe' : 'rec.keep')) + '</p>' : '') +
      '<p class="note">' + esc(t('rec.note')) + '</p>' +
      '<div class="rec-acts"><button type="button" class="mbtn" data-act="recSave">' + esc(t('rec.save')) + '</button>' +
      '<button type="button" class="mbtn" data-act="recLoad">' + esc(t('rec.load')) + '</button><input type="file" id="recFile" accept="application/json,.json" hidden>' +
      (csv ? '<button type="button" class="mbtn" data-act="recCsv">' + esc(t('rec.csvTx')) + '</button><button type="button" class="mbtn" data-act="recCsvM">' + esc(t('rec.csvM')) + '</button>' : '') + '</div>' +
      (recMsg ? '<p class="mnote" role="status">' + esc(recMsg) + '</p>' : '') + '</details>';
  }
  function recFile(name, body, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: type }));
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function recStamp() { return wlDate(new Date()).replace(/-/g, ''); }
  function recRepaint() { var b = st.page && st.page.board; if (b === 'assets') paintAssets(); else if (b === 'wallet') paintWallet(); }
  function recSave() {
    Led.backup(recLocal, window.WC_VERSION || '').then(function (doc) {
      recFile('catseye-backup-' + recStamp() + '.json', JSON.stringify(doc), 'application/json');
      recMsg = t('rec.saved'); recRepaint();
    }, function (e) { recMsg = t('rec.fail', e && e.message || e); recRepaint(); });
  }
  function recLoad(file) {
    if (!file) return;
    if (file.size > Led.FILE_MAX) { recMsg = t('rec.bad'); recRepaint(); return; }
    file.text().then(function (txt) { return Led.restore(JSON.parse(txt), recLocal); }).then(function (got) {
      recMsg = (got.partial ? t('rec.partial') + ' ' : '') + t('rec.loaded', nf(got.tx, 0), nf(got.days, 0), nf(got.local, 0)) + (got.local ? ' ' + t('rec.reload') : ''); recStat = null;
      if (got.local && api.restored) api.restored(); ledFor = ledGot = null; nwOk = true;
      feeCfg = loadFees(); loadHaul();
      if (st.page && st.page.board === 'wallet') renderWallet(); else recRepaint();
    }, function () { recMsg = t('rec.bad'); recRepaint(); });
  }
  // the trades of the period on screen (with the character and type filters), and every month kept
  function recCsvTx(list, who) {
    var rows = list.map(function (x) {
      return [new Date(x.at).toISOString(), who[x.char] || x.char, typeLabel(x.type), x.type, x.buy ? 'buy' : 'sell', x.qty, x.price, x.qty * x.price, wlPlace(x.loc), x.id];
    });
    recFile('catseye-trades-' + recStamp() + '.csv', Led.csv(['time_utc', 'character', 'item', 'type_id', 'side', 'quantity', 'unit_price', 'total', 'place', 'transaction_id'], rows), 'text/csv');
  }
  function recCsvMonths(months) {
    var rows = months.map(function (m) { return [m.key, Math.round(m.s), Math.round(m.b), Math.round(m.s - m.b), m.fee ? Math.round(m.fee.tax) : '', m.fee ? Math.round(m.fee.broker) : '', Math.round(m.real), m.ns, m.nb]; });
    recFile('catseye-months-' + recStamp() + '.csv', Led.csv(['month', 'sold', 'bought', 'net', 'sales_tax', 'broker_fee', 'realized', 'sales', 'purchases'], rows), 'text/csv');
  }
  function recBind() {
    var f = $('recFile');
    if (f) f.addEventListener('change', function () { recLoad(f.files && f.files[0]); f.value = ''; });
  }

  function renderWallet(force) {
    var main = $('mmain'), tok = st.token;
    if (!asOk() || !asChars().length) { main.innerHTML = asHead(t('wl.title'), t('as.noLogin')) + qTip(t('wl.note')); return; }
    if (!wlSum || force) main.innerHTML = asHead(t('wl.title'), t('mkt.loading'));
    else paintWallet();
    wlLoad(force).then(function (w) {
      if (tok !== st.token) return;
      wlSum = w;
      api.stations().then(function (f) { wlSt = f; if (tok === st.token) paintWallet(); }, function () { if (tok === st.token) paintWallet(); });
    }, function (e) { if (tok === st.token) main.innerHTML = asHead(t('wl.title')) + '<p class="mnote mfail">' + esc(t('as.fail', e && e.message || e)) + '</p>'; });
  }
  var wlSt = null, wlView = null;
  function wlPlace(loc) {
    var s = wlSt && wlSt(loc);
    if (s) return s.name;
    var x = window.WCAssets.structName(loc);
    return x ? x.name : t('as.struct');
  }
  // transactions in the chosen period: totals, one bucket per local day, one row per item
  function wlDate(ms) {
    var d = new Date(ms);
    return [d.getFullYear(), ('0' + (d.getMonth() + 1)).slice(-2), ('0' + d.getDate()).slice(-2)].join('-');
  }
  function wlStats(tx, days, now, from, to) {
    var end = new Date(now), start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - days + 1).getTime();
    if (from && to && from <= to) {
      start = new Date(from + 'T00:00:00').getTime();
      end = new Date(to + 'T00:00:00');
      days = Math.round((end.getTime() - start) / 86400000) + 1;
    }
    var stop = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1).getTime();
    var day = [], idx = {}, items = {}, tot = { b: 0, s: 0, nb: 0, ns: 0 };
    for (var i = 0; i < days; i++) {
      var d = new Date(start); d.setDate(d.getDate() + i);
      idx[d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate()] = i;
      day.push({ at: d.getTime(), b: 0, s: 0, n: 0 });
    }
    var list = tx.filter(function (x) { return x.at >= start && x.at < stop; });
    list.forEach(function (x) {
      var v = x.qty * x.price, d = new Date(x.at), k = idx[d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate()];
      var it = items[x.type] || (items[x.type] = { type: x.type, bq: 0, bv: 0, sq: 0, sv: 0, n: 0, last: 0 });
      it.n++; if (x.at > it.last) it.last = x.at;
      if (x.buy) { tot.b += v; tot.nb++; it.bq += x.qty; it.bv += v; } else { tot.s += v; tot.ns++; it.sq += x.qty; it.sv += v; }
      if (k != null) { day[k][x.buy ? 'b' : 's'] += v; day[k].n++; }
    });
    var rows = Object.keys(items).map(function (k) {
      var it = items[k], m = Math.min(it.bq, it.sq);
      it.ab = it.bq ? it.bv / it.bq : null; it.as = it.sq ? it.sv / it.sq : null;
      it.real = m > 0 ? m * (it.as - it.ab) : null; it.vol = it.bv + it.sv;
      return it;
    }).sort(function (a, b) { return b.vol - a.vol; });
    return { list: list, day: day, items: rows, tot: tot, start: start, stop: stop };
  }
  // fees paid in a period (wallet journal), for one character or all: {tax, broker}, or null when a journal it needs is missing
  // with kept records (w.led), also null when the journal was read over less of the period than the trades were
  function wlFees(w, start, stop, char) {
    var ok = w.chars.filter(function (c) { return c.state === 'ok' && (!char || c.id === char); });
    if (!w.fees || !ok.length || ok.some(function (c) { return !(w.feeOk && w.feeOk[c.id]); })) return null;
    if (w.led && ok.some(function (c) { var l = w.led.chars[c.id]; return l && spanIn(l.fcover, start, stop) < spanIn(l.cover, start, stop) - 864e5; })) return null;
    var out = { tax: 0, broker: 0 };
    w.fees.forEach(function (f) { if ((!char || f.char === char) && f.at >= start && f.at < stop) out[f.kind] += f.v; });
    return out;
  }
  // realized after sales tax: the period's rate is the tax paid over the sales of every item (journal), else the
  // fee settings' rate; at most the base rate, as a journal can hold days the transaction list no longer has
  function wlReal(items, rate) {
    items.forEach(function (it) {
      var m = Math.min(it.bq, it.sq);
      it.real = m > 0 ? m * (it.as * (1 - rate) - it.ab) : null;
    });
  }
  // every month kept, newest first: sold, bought, the journal's fees when it covers the month as far as the trades
  // do, and realized after that month's tax rate (the fee settings' rate where the journal falls short)
  function spanIn(spans, a, b) { return (spans || []).reduce(function (n, x) { return n + Math.max(0, Math.min(x[1], b) - Math.max(x[0], a)); }, 0); }
  function wlMonths(w, list, char, type) {
    var by = {}, out = [], led = w.led ? w.led.chars : {}, at = w.at || Date.now();
    list.forEach(function (x) {
      var d = new Date(x.at), key = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
      var m = by[key] || (by[key] = { key: key, a: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), z: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(), sales: 0, s: 0, b: 0, ns: 0, nb: 0, it: {}, pilots: {} });
      m.pilots[x.char || char] = 1;
      if (!x.buy) m.sales += x.qty * x.price;
      if (type && x.type !== type) return;
      var v = x.qty * x.price, it = m.it[x.type] || (m.it[x.type] = { bq: 0, bv: 0, sq: 0, sv: 0 });
      if (x.buy) { m.b += v; m.nb++; it.bq += x.qty; it.bv += v; } else { m.s += v; m.ns++; it.sq += x.qty; it.sv += v; }
    });
    var ids = Object.keys(led).filter(function (id) { return !char || +id === char; });
    Object.keys(by).sort().reverse().forEach(function (k) {
      var m = by[k];
      if (!m.ns && !m.nb) return;
      var whole = ids.length > 0 && ids.every(function (id) {
        var c = led[id], trades = spanIn(c.cover, m.a, m.z), fees = spanIn(c.fcover, m.a, m.z);
        if (!trades && !m.pilots[id]) return true;
        if (m.a <= at && at < m.z && !(w.feeOk && w.feeOk[id])) return false;
        return fees > 0 && fees >= trades - 864e5;
      });
      if (whole) {
        m.fee = { tax: 0, broker: 0 };
        (w.fees || []).forEach(function (f) { if ((!char || f.char === char) && f.at >= m.a && f.at < m.z) m.fee[f.kind] += f.v; });
      }
      var rate = m.fee && m.sales > 0 ? Math.min(Mkt.FEE.tax, m.fee.tax / m.sales) : Mkt.fees(feeCfg, 'jita').tax;
      if (type) m.fee = null;
      var items = Object.keys(m.it).map(function (t) { var x = m.it[t]; x.ab = x.bq ? x.bv / x.bq : null; x.as = x.sq ? x.sv / x.sq : null; return x; });
      wlReal(items, rate);
      m.real = items.reduce(function (a, x) { return a + (x.real || 0); }, 0);
      delete m.it; delete m.pilots;
      out.push(m);
    });
    return out;
  }
  function wlMonthsHtml(months) {
    if (!months.length) return '';
    var rows = months.map(function (m) {
      var lab = new Date(m.a).toLocaleDateString(locale(), { year: 'numeric', month: 'long' });
      return '<tr><td>' + esc(lab) + '</td><td class="cnum wl-in" data-l="' + esc(t('wl.sell')) + '">' + isk(m.s) + ' <small>' + esc(t('wl.n', nf(m.ns, 0))) + '</small></td>' +
        '<td class="cnum wl-out" data-l="' + esc(t('wl.buy')) + '">' + isk(m.b) + ' <small>' + esc(t('wl.n', nf(m.nb, 0))) + '</small></td>' +
        '<td class="cnum' + wlTone(m.s - m.b) + '" data-l="' + esc(t('wl.net')) + '">' + wlSigned(m.s - m.b) + '</td>' +
        '<td class="cnum" data-l="' + esc(t('wl.fees')) + '"' + (m.fee ? '' : ' title="' + esc(t('wl.feesNone')) + '"') + '>' + (m.fee ? wlSigned(-(m.fee.tax + m.fee.broker)) : '–') + '</td>' +
        '<td class="cnum' + wlTone(m.real) + '" data-l="' + esc(t('wl.real')) + '">' + wlSigned(m.real) + '</td></tr>';
    }).join('');
    return '<div class="mscroll"><table class="mtable wl-t wl-mo mc"><thead><tr><th>' + esc(t('wl.month')) + '</th><th class="cnum">' + esc(t('wl.sell')) + '</th><th class="cnum">' +
      esc(t('wl.buy')) + '</th><th class="cnum">' + esc(t('wl.net')) + '</th><th class="cnum">' + esc(t('wl.fees')) + '</th><th class="cnum">' + esc(t('wl.real')) + '</th></tr></thead><tbody>' +
      rows + '</tbody></table></div><p class="mnote">' + esc(t('wl.monthNote')) + '</p>';
  }
  function wlSigned(v) { return v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + isk(Math.abs(v)); }
  function wlTone(v) { return v > 0 ? ' wl-in' : v < 0 ? ' wl-out' : ''; }
  // sold above the line, bought below, one column per day
  // sold above the line, bought below, one column per day; a tap on a column lists that day's trades under the chart
  function wlChart(day, pick) {
    var max = 0, n = day.length, W = 10;
    day.forEach(function (d) { max = Math.max(max, d.b, d.s); });
    var h = '';
    day.forEach(function (d, i) {
      var x = i * W + 1.5, hs = max ? d.s / max * 46 : 0, hb = max ? d.b / max * 46 : 0, on = d.at === pick;
      var tip = new Date(d.at).toLocaleDateString(locale(), { month: 'short', day: 'numeric', weekday: 'short' }) + ' · ' + t('wl.sell') + ' ' + isk(d.s) + ' · ' + t('wl.buy') + ' ' + isk(d.b);
      h += '<g class="wl-col' + (on ? ' on' : '') + '" data-act="wlDay" data-v="' + d.at + '" role="button" tabindex="0" aria-pressed="' + on + '" aria-label="' + esc(tip) + '">' +
        '<title>' + esc(tip) + '</title><rect class="wl-hit" x="' + (i * W) + '" y="0" width="' + W + '" height="100"></rect>' +
        (hs ? '<rect class="wl-bin" x="' + x + '" y="' + (50 - Math.max(hs, 0.8)) + '" width="7" height="' + Math.max(hs, 0.8) + '"></rect>' : '') +
        (hb ? '<rect class="wl-bout" x="' + x + '" y="50" width="7" height="' + Math.max(hb, 0.8) + '"></rect>' : '') + '</g>';
    });
    var lab = function (d) { return esc(new Date(d.at).toLocaleDateString(locale(), { month: 'short', day: 'numeric' })); };
    return '<figure class="wl-chart"><figcaption>' + esc(t('wl.daily')) + ' <span class="wl-tap">' + esc(t('wl.tapDay')) + '</span></figcaption>' +
      '<svg viewBox="0 0 ' + (n * W) + ' 100" preserveAspectRatio="none" role="group" aria-label="' + esc(t('wl.daily')) + '">' + h +
      '<line class="wl-axis" x1="0" y1="50" x2="' + (n * W) + '" y2="50"></line></svg>' +
      '<div class="wl-ends"><span>' + lab(day[0]) + '</span><span>' + lab(day[n - 1]) + '</span></div></figure>';
  }
  // the trades of the day picked on the chart: that day's totals, then every trade of it
  function wlOfDay(list, at) {
    var d0 = new Date(at);
    return list.filter(function (x) { var d = new Date(x.at); return d.getFullYear() === d0.getFullYear() && d.getMonth() === d0.getMonth() && d.getDate() === d0.getDate(); });
  }
  function wlDayHtml(day, at, who, many) {
    var d0 = new Date(at);
    var s = 0, b = 0, ns = 0, nb = 0;
    day.forEach(function (x) { var v = x.qty * x.price; if (x.buy) { b += v; nb++; } else { s += v; ns++; } });
    var head = '<div class="wl-dayp-h"><b>' + esc(d0.toLocaleDateString(locale(), { month: 'long', day: 'numeric', weekday: 'short' })) + '</b>' +
      '<button type="button" class="mbtn" data-act="wlDay" data-v="0">' + esc(t('wl.dayClose')) + '</button></div>';
    if (!day.length) return '<section class="wl-dayp" id="wlDayP">' + head + '<p class="mnote">' + esc(t('wl.dayNone')) + '</p></section>';
    return '<section class="wl-dayp" id="wlDayP">' + head +
      '<div class="wl-dayp-sum"><span>' + esc(t('wl.sell')) + ' <b class="wl-in">' + isk(s) + '</b> <small>' + esc(t('wl.n', nf(ns, 0))) + '</small></span>' +
      '<span>' + esc(t('wl.buy')) + ' <b class="wl-out">' + isk(b) + '</b> <small>' + esc(t('wl.n', nf(nb, 0))) + '</small></span>' +
      '<span>' + esc(t('wl.net')) + ' <b class="' + wlTone(s - b).trim() + '">' + wlSigned(s - b) + '</b></span></div>' +
      wlTrades(day, who, many, true) + '</section>';
  }
  function wlItems(rows) {
    if (!rows.length) return '';
    var cell = function (avg, q, l) {
      var a = ' data-l="' + esc(t(l)) + '"';
      return avg == null ? '<td class="cnum wl-none"' + a + '>–</td>' : '<td class="cnum"' + a + '>' + fullIsk(avg) + '<small>×' + nf(q, 0) + '</small></td>';
    };
    return '<div class="mscroll"><table class="mtable wl-t wl-it mc"><thead><tr><th class="cname">' + esc(t('mine.item')) + '</th><th class="cnum">' + esc(t('wl.avgBuy')) +
      '</th><th class="cnum">' + esc(t('wl.avgSell')) + '</th><th class="cnum">' + esc(t('wl.real')) + '</th><th class="cnum">' + esc(t('wl.vol')) + '</th></tr></thead><tbody>' +
      rows.slice(0, AS_ROWS).map(function (it) {
        var k = byType[it.type];
        return '<tr data-act="wlPick" data-v="' + (+it.type) + '"><td class="cname"><button type="button" class="link icl">' +
          (k != null ? icon(k, 32) : '') + '<span class="icl-t">' + esc(typeLabel(it.type)) + ' ›</span></button></td>' + cell(it.ab, it.bq, 'wl.avgBuy') + cell(it.as, it.sq, 'wl.avgSell') +
          '<td class="cnum' + wlTone(it.real) + '" data-l="' + esc(t('wl.real')) + '">' + wlSigned(it.real) + '</td><td class="cnum" data-l="' + esc(t('wl.vol')) + '">' + isk(it.vol) + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (rows.length > AS_ROWS ? '<p class="mnote">' + esc(t('as.more', rows.length - AS_ROWS)) + '</p>' : '');
  }
  // oneDay: the list under the chart, whose day and totals are already above it
  function wlTrades(list, who, many, oneDay, limit) {
    limit = limit || WL_ROWS;
    if (!list.length) return '';
    var cols = many ? 8 : 7, h = '', cur = oneDay ? new Date(list[0].at).toDateString() : '', shown = list.slice(0, limit), sums = {};
    list.forEach(function (x) {
      var k = new Date(x.at).toDateString(), s = sums[k] || (sums[k] = { b: 0, s: 0, n: 0 });
      s[x.buy ? 'b' : 's'] += x.qty * x.price; s.n++;
    });
    shown.forEach(function (x) {
      var d = new Date(x.at), k = d.toDateString();
      if (k !== cur) {
        cur = k; var s = sums[k];
        h += '<tr class="wl-day"><th colspan="' + cols + '"><span>' + esc(d.toLocaleDateString(locale(), { month: 'long', day: 'numeric', weekday: 'short' })) + '</span>' +
          '<span class="wl-dsum">' + esc(t('wl.sell')) + ' <b class="wl-in">' + isk(s.s) + '</b> · ' + esc(t('wl.buy')) + ' <b class="wl-out">' + isk(s.b) + '</b> · ' + esc(t('wl.n', nf(s.n, 0))) + '</span></th></tr>';
      }
      h += '<tr><td class="wl-time">' + esc(d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })) + '</td>' +
        (many ? '<td class="as-who">' + esc(who[x.char] || x.char) + '</td>' : '') +
        '<td class="wl-sd"><span class="wl-pill ' + (x.buy ? 'b' : 's') + '">' + esc(t(x.buy ? 'wl.buy' : 'wl.sell')) + '</span></td><td class="cname">' + typeCell(x.type, '') + '</td>' +
        '<td class="cnum wl-q" data-l="' + esc(t('as.qty')) + '">' + nf(x.qty, 0) + '</td><td class="cnum wl-p" data-l="' + esc(t('wl.price')) + '">' + fullIsk(x.price) + '</td>' +
        '<td class="cnum wl-tot' + (x.buy ? ' wl-out' : ' wl-in') + '">' + (x.buy ? '−' : '+') + isk(x.qty * x.price) + '</td>' +
        '<td class="wl-place">' + esc(wlPlace(x.loc)) + '</td></tr>';
    });
    return '<div class="mscroll"><table class="mtable wl-t wl-tt mc"><thead><tr><th>' + esc(t('wl.when')) + '</th>' + (many ? '<th>' + esc(t('as.who')) + '</th>' : '') +
      '<th></th><th class="cname">' + esc(t('mine.item')) + '</th><th class="cnum">' + esc(t('as.qty')) + '</th><th class="cnum">' + esc(t('wl.price')) + '</th><th class="cnum">' +
      esc(t('wl.total')) + '</th><th>' + esc(t('mine.place')) + '</th></tr></thead><tbody>' + h + '</tbody></table></div>' +
      (list.length > limit ? (oneDay ? '<p class="mnote">' + esc(t('wl.more', limit)) + '</p>' :
        '<button type="button" class="mbtn" data-act="wlMore">' + esc(t('wl.next')) + ' · ' + limit + '/' + list.length + '</button>') : '');
  }
  function paintWallet() {
    var main = $('mmain'), w = wlSum;
    if (!w) { main.innerHTML = asHead(t('wl.title'), t('as.noLogin')); return; }
    var ok = w.chars.filter(function (c) { return c.state === 'ok'; }), many = ok.length > 1, who = {};
    if (wlF.char && !ok.some(function (c) { return c.id === wlF.char; })) wlF.char = 0;
    w.chars.forEach(function (c) { who[c.id] = c.name; });
    var bal = ok.reduce(function (a, c) { return a + (!wlF.char || c.id === wlF.char ? c.balance : 0); }, 0);
    var mine = w.tx.filter(function (x) { return !wlF.char || x.char === wlF.char; });
    var now = new Date(), today = wlDate(now), earliest = wlFirst(w, wlF.char);
    if (wlF.from && (wlF.from < earliest || wlF.to > today)) wlF.from = wlF.to = '';
    var every = mine;
    if (wlF.type) mine = mine.filter(function (x) { return x.type === wlF.type; });
    var S = wlStats(mine, wlF.days, now, wlF.from, wlF.to), net = S.tot.s - S.tot.b;
    var fee = wlFees(w, S.start, S.stop, wlF.char), all = wlF.type ? wlStats(every, wlF.days, now, wlF.from, wlF.to) : S;
    var rate = fee && all.tot.s > 0 ? Math.min(Mkt.FEE.tax, fee.tax / all.tot.s) : Mkt.fees(feeCfg, 'jita').tax;
    wlReal(S.items, rate);
    if (wlF.day && !S.day.some(function (d) { return d.at === wlF.day; })) wlF.day = 0;
    var trades = S.list.filter(function (x) { return !wlF.side || (wlF.side === 'b') === x.buy; });
    var types = {};
    S.items.slice(0, AS_ROWS).forEach(function (it) { types[it.type] = 1; });
    trades.slice(0, wlF.limit).forEach(function (x) { types[x.type] = 1; });
    var dayL = wlF.day ? wlOfDay(S.list, wlF.day) : [], dayP = ok.length && S.list.length && wlF.day ? wlDayHtml(dayL, wlF.day, who, many) : '';
    dayL.slice(0, WL_ROWS).forEach(function (x) { types[x.type] = 1; });
    var sel = function (id, cur, opts) {
      return '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    };
    var seg = function (act, cur, opts) {
      return opts.map(function (o) { return '<button type="button" class="mbtn' + (String(cur) === String(o[0]) ? ' on' : '') + '" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + esc(o[1]) + '</button>'; }).join('');
    };
    var tile = function (label, val, tone, note) {
      return '<div class="mtile"><span class="mtile-l">' + esc(label) + '</span><span class="mtile-v' + tone + '">' + val + '</span>' + (note ? '<span class="mtile-n">' + esc(note) + '</span>' : '') + '</div>';
    };
    var tab = wlF.tab === 'trade' || wlF.tab === 'month' ? wlF.tab : 'item', body, months = ok.length ? wlMonths(w, every, wlF.char, wlF.type) : [];
    var gaps = wlGaps(w, S.start, S.stop, wlF.char);
    if (tab === 'month' && months.length) body = wlMonthsHtml(months);
    else if (!ok.length || !S.list.length) body = asEmptyHtml(w.chars, ok.length, 'wl.empty');
    else if (tab === 'item') body = wlItems(S.items) + '<p class="mnote">' + esc(t('wl.realNote')) + '</p>';
    else body = '<div class="as-filter">' + sel('wlSide', wlF.side, [['', t('wl.all')], ['b', t('wl.buy')], ['s', t('wl.sell')]]) + '</div>' +
      (trades.length ? wlTrades(trades, who, many, false, wlF.limit) : '<p class="mnote">' + esc(t('wl.empty')) + '</p>');
    main.innerHTML = asHead(t('wl.title'), ok.length ? t('wl.sub', isk(bal), asTime(w.at)) : '', '<button type="button" class="mbtn" data-act="wlRefresh">' + esc(t('as.refresh')) + '</button>') +
      asGrantHtml(w.chars) + asChips(w.chars, function (c) { return isk(c.balance) + ' ISK'; }, function (c) { return +c.balance || 0; }) +
      '<div class="as-filter wl-bar">' + seg('wlDays', wlF.from ? 0 : wlF.days, [[7, t('wl.d7')], [30, t('wl.d30')], [90, t('as.d90')], [365, t('as.d365')], [1096, t('as.d3y')]]) +
      '<label>' + esc(t('wl.from')) + ' <input id="wlFrom" type="date" min="' + earliest + '" max="' + today + '" value="' + wlDate(S.day[0].at) + '"></label>' +
      '<label>' + esc(t('wl.to')) + ' <input id="wlTo" type="date" min="' + earliest + '" max="' + today + '" value="' + wlDate(S.day[S.day.length - 1].at) + '"></label>' +
      (wlF.type ? '<button type="button" class="mbtn on" data-act="wlClear">' + esc(typeLabel(wlF.type)) + ' ×</button>' : '') +
      (many ? sel('wlChar', wlF.char, [[0, t('wl.allChars')]].concat(ok.map(function (c) { return [c.id, c.name]; }))) : '') + '</div>' +
      (ok.length ? '<div class="mtiles wl-tiles">' +
        tile(t('wl.sell'), isk(S.tot.s), ' wl-in', t('wl.n', nf(S.tot.ns, 0))) +
        tile(t('wl.buy'), isk(S.tot.b), ' wl-out', t('wl.n', nf(S.tot.nb, 0))) +
        tile(t('wl.net'), wlSigned(net), wlTone(net), '') +
        (wlF.type ? '' : tile(t('wl.fees'), fee ? wlSigned(-(fee.tax + fee.broker)) : '–', fee && fee.tax + fee.broker > 0 ? ' wl-out' : '',
          fee ? t('wl.feesNote', isk(fee.tax), isk(fee.broker)) : t('wl.feesNone'))) +
        tile(t('wl.bal'), isk(bal), '', '') + '</div>' +
        (gaps.length ? '<p class="mnote mfail" role="note">' + esc(t('rec.gap', gaps.map(function (g) { return recDay(g[0]) + ' – ' + recDay(g[1]); }).join(', '))) + '</p>' : '') +
        (S.list.length ? wlChart(S.day, wlF.day) + dayP : '') +
        '<div class="mtabs" role="tablist">' + [['item', t('wl.tabItem')], ['trade', t('wl.tabTrade')], ['month', t('wl.tabMonth')]].map(function (o) {
          return '<button type="button" role="tab" data-act="wlTab" data-v="' + o[0] + '" aria-selected="' + (tab === o[0]) + '">' + esc(o[1]) + '</button>';
        }).join('') + '</div>' : '') +
      (Led && !Led.kept() ? '<p class="mnote mfail">' + esc(t('rec.noKeep')) + '</p>' : '') + body + recHtml(true) + qTip(t('wl.note'));
    recBind();
    wlView = { list: trades, who: who, months: months };
    function dates(e) {
      var from = $('wlFrom'), to = $('wlTo');
      if (!from.value || !to.value || !from.validity.valid || !to.validity.valid) { paintWallet(); return; }
      if (from.value > to.value) {
        if (e.target === from) to.value = from.value; else from.value = to.value;
      }
      wlF.from = from.value; wlF.to = to.value;
      wlF.day = 0; wlF.limit = WL_ROWS; paintWallet();
    }
    $('wlFrom').addEventListener('change', dates);
    $('wlTo').addEventListener('change', dates);
    var ss = $('wlSide'), sc = $('wlChar');
    if (ss) ss.addEventListener('change', function () { wlF.side = ss.value; paintWallet(); });
    if (sc) sc.addEventListener('change', function () { wlF.char = +sc.value; paintWallet(); });
    asNames(Object.keys(types).map(Number), paintWallet);
  }

  // ---------- contracts over every logged-in character (app/assets.js; their own scope, asked from this page) ----------
  // a row opens to what the contract holds, read once when first opened
  var ctSum = null, ctF = { tab: 'live', type: '', char: 0 }, ctOpen = {}, ctItems = {}, CT_ROWS = 200, CT_TYPES = ['item_exchange', 'auction', 'courier'];
  function renderContracts(force) {
    var main = $('mmain'), tok = st.token;
    if (!asOk() || !asChars().length) { main.innerHTML = asHead(t('ct.title'), t('as.noLogin')) + qTip(t('ct.note')); return; }
    if (!ctSum || force) { main.innerHTML = asLoadingHtml(t('ct.title')); asWait('contracts'); }
    else paintContracts();
    if (force) { ctItems = {}; }
    window.WCAssets.contracts(force).then(function (c) {
      if (tok !== st.token) return;
      ctSum = c;
      api.stations().then(function (f) { wlSt = f; if (tok === st.token) paintContracts(); }, function () { if (tok === st.token) paintContracts(); });
    }, function (e) { if (tok === st.token) main.innerHTML = asHead(t('ct.title')) + '<p class="mnote mfail">' + esc(t('as.fail', e && e.message || e)) + '</p>'; });
  }
  // where a contract stands: open (waiting), going (a courier under way), done, or over without a deal
  function ctState(c, now) {
    if (c.status === 'outstanding') return c.expires && c.expires < now ? 'expired' : 'open';
    if (c.status === 'in_progress') return 'going';
    if (/^finished/.test(c.status)) return 'done';
    return ['cancelled', 'rejected', 'failed', 'deleted', 'reversed'].indexOf(c.status) >= 0 ? c.status : 'other';
  }
  function ctLive(s) { return s === 'open' || s === 'going'; }
  // my side of it: I put it up, it was made out to me, or I took it
  function ctSide(c, mine) { return mine[c.issuer] ? 'out' : mine[c.acceptor] ? 'took' : 'in'; }
  function ctOther(c, side) { return side === 'out' ? c.acceptor || c.assignee : c.issuer; }
  function ctLeft(ms) {
    var h = Math.max(0, ms) / 3600000;
    return h >= 48 ? t('ct.leftD', Math.floor(h / 24)) : h >= 1 ? t('ct.leftH', Math.floor(h)) : t('ct.leftM', Math.max(1, Math.round(h * 60)));
  }
  function ctDay(ms) { return ms ? new Date(ms).toLocaleDateString(locale(), { month: 'short', day: 'numeric' }) + ' ' + asTime(ms) : '–'; }
  function ctPlace(loc) { return loc ? wlPlace(loc) : '–'; }
  // the deadline of a courier under way, else when it expires
  function ctDue(c) { return c.status === 'in_progress' && c.accepted && c.days ? c.accepted + c.days * 864e5 : c.expires; }
  function ctMoney(c) {
    if (c.type === 'courier') return isk(c.reward) + (c.collateral ? '<small>' + esc(t('ct.coll', isk(c.collateral))) + '</small>' : '');
    if (c.type === 'auction') return isk(c.price) + (c.buyout ? '<small>' + esc(t('ct.buyout', isk(c.buyout))) + '</small>' : '');
    return isk(c.price) + (c.reward ? '<small>' + esc(t('ct.reward', isk(c.reward))) + '</small>' : '');
  }
  function ctItemsHtml(c) {
    var got = ctItems[c.id];
    if (got === undefined) {
      ctItems[c.id] = null;
      var tok = st.token, items = ctItems;
      window.WCAssets.contractItems(c.mine[0], c.id).then(function (list) { items[c.id] = list; if (tok === st.token) paintContracts(); },
        function (e) { items[c.id] = { err: e && e.status ? 'ESI ' + e.status : String(e && e.message || e) }; if (tok === st.token) paintContracts(); });
    }
    if (!got) return '<tr class="as-it"><td colspan="7" class="note">' + esc(t('mkt.loading')) + '</td></tr>';
    if (got.err) return '<tr class="as-it"><td colspan="7" class="note">' + esc(t('as.fail', got.err)) + '</td></tr>';
    var part = function (inc, label) {
      var l = got.filter(function (x) { return x.inc === inc; });
      if (!l.length) return '';
      return '<tr class="as-it ct-part"><td colspan="7">' + esc(label) + '</td></tr>' + l.slice(0, AS_ROWS).map(function (x) {
        return '<tr class="as-it"><td class="cname" colspan="7">' + typeCell(x.type, ' <span class="ct-qty">×' + nf(x.qty, 0) + '</span>' + asTag(x)) + '</td></tr>';
      }).join('');
    };
    var h = part(true, t(c.type === 'courier' ? 'ct.cargo' : 'ct.give')) + part(false, t('ct.ask'));
    return h || '<tr class="as-it"><td colspan="7" class="note">' + esc(t('ct.noItems')) + '</td></tr>';
  }
  function paintContracts() {
    var main = $('mmain'), w = ctSum;
    if (!w) { main.innerHTML = asHead(t('ct.title'), t('as.noLogin')); return; }
    var now = Date.now(), ok = w.chars.filter(function (c) { return c.state === 'ok'; }), many = ok.length > 1, mine = {}, who = {};
    if (ctF.char && !ok.some(function (c) { return c.id === ctF.char; })) ctF.char = 0;
    w.chars.forEach(function (c) { mine[c.id] = 1; who[c.id] = c.name; });
    var all = w.list.filter(function (c) { return !ctF.char || c.mine.indexOf(ctF.char) >= 0; });
    all.forEach(function (c) { c.st = ctState(c, now); });
    var live = all.filter(function (c) { return ctLive(c.st); }), gone = all.filter(function (c) { return !ctLive(c.st); });
    var list = (ctF.tab === 'live' ? live : gone).filter(function (c) { return !ctF.type || c.type === ctF.type; });
    var ids = {}, types = {};
    list.slice(0, CT_ROWS).forEach(function (c) { [c.issuer, c.assignee, c.acceptor].forEach(function (id) { if (id && !mine[id]) ids[id] = 1; }); });
    // what is waiting: ISK asked on my open item exchanges and auctions, collateral on couriers under way
    var ask = 0, nAsk = 0, coll = 0, nGo = 0;
    live.forEach(function (c) {
      if (c.st === 'open' && mine[c.issuer] && c.type !== 'courier') { ask += c.price; nAsk++; }
      if (c.st === 'going' && c.type === 'courier') { coll += c.collateral; nGo++; }
    });
    var sel = function (id, cur, opts) {
      return '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    };
    var tile = function (label, val, note) {
      return '<div class="mtile"><span class="mtile-l">' + esc(label) + '</span><span class="mtile-v">' + val + '</span>' + (note ? '<span class="mtile-n">' + esc(note) + '</span>' : '') + '</div>';
    };
    var rows = '';
    list.slice(0, CT_ROWS).forEach(function (c) {
      var side = ctSide(c, mine), other = ctOther(c, side), open = !!ctOpen[c.id], due = ctDue(c);
      var name = other ? (mine[other] ? who[other] : xName[other] || '#' + other) : t('ct.public');
      var what = c.title || (c.type === 'courier' ? t('ct.vol', nf(c.volume, 0)) : '');
      rows += '<tbody class="as-place' + (open ? ' open' : '') + '"><tr class="as-ph ct-row" data-act="ctOpen" data-k="' + (+c.id) + '">' +
        '<td class="ct-k"><span class="tarrow">' + (open ? '▾' : '▸') + '</span><span class="ct-type">' + esc(t('ct.type.' + (CT_TYPES.indexOf(c.type) >= 0 || c.type === 'loan' ? c.type : 'unknown'))) + '</span></td>' +
        '<td class="cname ct-what">' + esc(what || '–') + (many ? '<small>' + esc(c.mine.map(function (id) { return who[id]; }).join(', ')) + '</small>' : '') + '</td>' +
        '<td class="ct-s"><span class="ct-st s-' + c.st + '">' + esc(t('ct.st.' + c.st)) + '</span></td>' +
        '<td class="cnum ct-m">' + ctMoney(c) + '</td>' +
        '<td class="ct-who"><span class="ct-side">' + esc(t('ct.side.' + side)) + '</span> ' + esc(name) + '</td>' +
        '<td class="wl-place">' + esc(ctPlace(c.from)) + (c.type === 'courier' && c.to ? ' → ' + esc(ctPlace(c.to)) : '') + '</td>' +
        '<td class="wl-time">' + esc(ctLive(c.st) ? (due ? ctLeft(due - now) : '–') : ctDay(c.done || c.expires)) + '</td></tr>';
      if (open) {
        rows += '<tr class="as-it ct-info"><td colspan="7">' + esc([t('ct.issued', ctDay(c.issued)), c.accepted ? t('ct.accepted', ctDay(c.accepted)) : '',
          c.type === 'courier' ? t('ct.vol', nf(c.volume, 0)) : '', c.type === 'courier' && c.days ? t('ct.days', c.days) : '',
          t('ct.av.' + (['public', 'personal', 'corporation', 'alliance'].indexOf(c.avail) >= 0 ? c.avail : 'personal'))].filter(Boolean).join(' · ')) + '</td></tr>' + ctItemsHtml(c);
      }
      rows += '</tbody>';
    });
    var body;
    if (!ok.length || !all.length) body = asEmptyHtml(w.chars, ok.length, 'ct.empty');
    else if (!list.length) body = '<p class="mnote">' + esc(t('ct.empty')) + '</p>';
    else body = '<div class="mscroll"><table class="mtable as-t ct-t mc"><thead><tr><th>' + esc(t('ct.kind')) + '</th><th class="cname">' + esc(t('ct.what')) + '</th><th>' +
      esc(t('ct.state')) + '</th><th class="cnum">' + esc(t('ct.isk')) + '</th><th>' + esc(t('ct.who')) + '</th><th>' + esc(t('mine.place')) + '</th><th>' +
      esc(t(ctF.tab === 'live' ? 'ct.due' : 'ct.ended')) + '</th></tr></thead>' + rows + '</table></div>' +
      (list.length > CT_ROWS ? '<p class="mnote">' + esc(t('wl.more', CT_ROWS)) + '</p>' : '');
    main.innerHTML = asHead(t('ct.title'), ok.length ? t('ct.sub', nf(all.length, 0), asTime(w.at)) : '', '<button type="button" class="mbtn" data-act="ctRefresh">' + esc(t('as.refresh')) + '</button>') +
      grantHtml(w.chars, 'ct.need', 'ctGrant') +
      asChips(w.chars, function (c) { return t('wl.n', nf(c.n, 0)); }, function (c) { return +c.n || 0; }) +
      (ok.length ? '<div class="mtiles wl-tiles">' + tile(t('ct.live'), nf(live.length, 0), '') + tile(t('ct.asking'), isk(ask), t('wl.n', nf(nAsk, 0))) +
        tile(t('ct.going'), isk(coll), t('ct.nGo', nf(nGo, 0))) + tile(t('ct.over'), nf(gone.length, 0), '') + '</div>' +
        '<div class="mtabs" role="tablist">' + [['live', t('ct.live'), live.length], ['gone', t('ct.over'), gone.length]].map(function (o) {
          return '<button type="button" role="tab" data-act="ctTab" data-v="' + o[0] + '" aria-selected="' + (ctF.tab === o[0]) + '">' + esc(o[1]) + ' <span class="ct">' + o[2] + '</span></button>';
        }).join('') + '</div>' +
        '<div class="as-filter">' + sel('ctType', ctF.type, [['', t('wl.all')]].concat(CT_TYPES.map(function (k) { return [k, t('ct.type.' + k)]; }))) +
        (many ? sel('ctChar', ctF.char, [[0, t('wl.allChars')]].concat(ok.map(function (c) { return [c.id, c.name]; }))) : '') + '</div>' : '') +
      body + qTip(t('ct.note'));
    var sT = $('ctType'), sC = $('ctChar');
    if (sT) sT.addEventListener('change', function () { ctF.type = sT.value; paintContracts(); });
    if (sC) sC.addEventListener('change', function () { ctF.char = +sC.value; paintContracts(); });
    list.slice(0, CT_ROWS).forEach(function (c) { var g = ctItems[c.id]; if (ctOpen[c.id] && Array.isArray(g)) g.forEach(function (x) { types[x.type] = 1; }); });
    // people and types apart: one id ESI does not know fails the whole call
    asNames(Object.keys(ids).map(Number), paintContracts);
    asNames(Object.keys(types).map(Number), paintContracts);
  }
  function asAct(a, el) {
    if (a === 'ctGrant') { window.WCAssets.grantContracts(+el.dataset.id).then(function () { ctSum = null; renderPage(); }, function () { /* the login page said no */ }); return true; }
    if (a === 'ctRefresh') { renderContracts(true); return true; }
    if (a === 'ctTab') { ctF.tab = el.dataset.v === 'gone' ? 'gone' : 'live'; paintContracts(); return true; }
    if (a === 'ctOpen') { var ck = +el.dataset.k; ctOpen[ck] = !ctOpen[ck]; paintContracts(); return true; }
    if (a === 'asGrant') { window.WCAssets.grant(+el.dataset.id).then(function () { asSum = wlSum = null; renderPage(); }, function () { /* the login page said no */ }); return true; }
    if (a === 'asMap' && api.openAssetMap) { api.openAssetMap(asF.sys); return true; }
    if (a === 'asVault') { vaultOpen(); return true; }
    if (a === 'asRefresh') { asPressed = Date.now(); renderAssets(true); return true; }
    if (a === 'wlRefresh') { renderWallet(true); return true; }
    if (a === 'wlPick' || a === 'wlClear') {
      wlF.type = a === 'wlPick' ? +el.dataset.v : 0;
      wlF.tab = wlF.type ? 'trade' : 'item'; wlF.day = 0; wlF.side = ''; wlF.limit = WL_ROWS;
      paintWallet();
      var panel = document.querySelector('.wl-bar');
      if (panel) panel.scrollIntoView({ block: 'nearest' });
      return true;
    }
    if (a === 'wlMore') { wlF.limit += WL_ROWS; paintWallet(); return true; }
    if (a === 'wlDays') { wlF.from = wlF.to = ''; wlF.limit = WL_ROWS; wlF.days = [7, 90, 365, 1096].indexOf(+el.dataset.v) >= 0 ? +el.dataset.v : 30; wlF.day = 0; paintWallet(); return true; }
    if (a === 'recSave') { recSave(); return true; }
    if (a === 'recLoad') { var rf = $('recFile'); if (rf) rf.click(); return true; }
    if (a === 'recCsv') { if (wlView) recCsvTx(wlView.list, wlView.who); return true; }
    if (a === 'recCsvM') { if (wlView) recCsvMonths(wlView.months); return true; }
    if (a === 'wlDay') {
      var at = +el.dataset.v || 0;
      wlF.day = at && at !== wlF.day ? at : 0;
      paintWallet();
      var dp = $('wlDayP');
      if (dp && dp.scrollIntoView) dp.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return true;
    }
    if (a === 'wlTab') { if (el.dataset.v === 'item') wlF.type = 0; wlF.tab = el.dataset.v === 'trade' || el.dataset.v === 'month' ? el.dataset.v : 'item'; paintWallet(); return true; }
    if (a === 'asChar') { asCharGo(+el.dataset.id || 0); return true; }
    if (a === 'asSysOff') { asF.sys = 0; paintAssets(); return true; }
    if (a === 'asSafe') { asF.safe = !asF.safe; if (asF.safe) asF.tab = 'place'; paintAssets(); return true; }
    if (a === 'asMore') { asLimit += AS_ROWS; paintAssets(); return true; }
    if (a === 'asPlace') {
      var k = el.dataset.k, f = asFilt();
      if (f) { if (asShut.f !== f) asShut = { f: f, m: {} }; asShut.m[k] = !asShut.m[k]; } else asOpen[k] = !asOpen[k];
      paintAssets(); return true;
    }
    if (a === 'asHold') { var h = 't:' + el.dataset.k; asOpen[h] = !asOpen[h]; paintAssets(); return true; }
    if (a === 'asTab') { asF.tab = el.dataset.v === 'place' ? 'place' : 'hold'; paintAssets(); return true; }
    if (a === 'asBy') { asF.by = ['cat', 'place', 'char'].indexOf(el.dataset.v) >= 0 ? el.dataset.v : 'cat'; paintAssets(); return true; }
    if (a === 'asPt') { var pd = +el.dataset.v || 0; asF.pt = pd === asF.pt ? 0 : pd; paintAssets(); return true; }
    if (a === 'asVal') { asF.val = el.dataset.v === 'buy' || el.dataset.v === 'sell' ? el.dataset.v : 'avg'; api.save('asVal', asF.val); paintAssets(); return true; }
    if (a === 'asDays') { asF.days = [7, 30, 90, 365, 0].indexOf(+el.dataset.v) >= 0 ? +el.dataset.v : 30; paintAssets(); return true; }
    return false;
  }

  // ---------- pages ----------
  function openBoard(key) { st.page = { board: key }; st.back = null; st.sort = null; persist(); markNav(); renderPage(); if (api.nav) api.nav(); }
  // fromList: picked in the search list. The words stay in the box, so the next of several similar items
  // (Standup L-Set ... I, II, M-Set ...) is one click on the box away.
  function openItem(k, fromList) {
    sugg = []; showSuggest();
    if (fromList) sPick = k;
    if (st.page && st.page.board) st.back = st.page;
    st.page = { item: k }; persist(); renderPage();
    $('mmain').scrollTop = 0;
    if (api.nav) api.nav();
  }
  // page key for the browser history: 'i:<type id>' or 'b:<board>'; before the data is in, the page that will open
  function pageKey() {
    var p = st.page, s = st.saved;
    if (p) return p.item != null ? 'i:' + I.t[p.item][0] : 'b:' + p.board;
    return s && s.type != null ? 'i:' + s.type : 'b:' + (s && s.board || 'heat');
  }
  // opens the page of a history entry without adding an entry
  function goPage(key) {
    if (!key || key === pageKey()) return;
    var saved = key.charAt(0) === 'i' ? { type: +key.slice(2) } : { board: key.slice(2) };
    if (!st.page) { st.saved = saved; return; }   // show() opens it once the data is in
    var p = restorePage(saved);
    if (p.item != null) {
      if (st.page.board) st.back = st.page;
      st.page = p; persist(); renderPage();
      $('mmain').scrollTop = 0;
    } else { st.page = p; st.back = null; st.sort = null; persist(); markNav(); renderPage(); }
  }
  function renderPage() {
    if (vaultDialog) vaultDialog.close();
    st.token++;
    var main = $('mmain');
    if (!I) { main.innerHTML = '<p class="mnote">' + esc(t('mkt.loading')) + '</p>'; return; }
    var ap = !!st.page && st.page.board === 'ap';   // the appraisal keeps its own box, so a list in it stays while other pages open
    main.hidden = ap; $('mktAp').hidden = !ap;
    $('mkt').classList.toggle('m-ap', ap);
    if (api.onPage) api.onPage();
    if (ap) { main.innerHTML = ''; api.appraisal($('mktAp')); return; }
    if (st.page && st.page.item != null && I.t[st.page.item]) return renderItem(st.page.item);
    if (st.page && st.page.board) return renderBoard(st.page.board);
    main.innerHTML = '<p class="mnote">' + esc(t('mkt.pick')) + '</p>' + srcNote();
  }
  // explanatory text folded behind a "?" toggle (click or tap)
  function qTip(text, label) {
    return '<details class="tip mqtip"><summary>' + esc(label || t('q.how')) + '</summary><p class="mkt-src">' + esc(text) + '</p></details>';
  }
  function srcNote() { return qTip(t('mkt.src'), t('q.src')); }

  // ---------- heatmap: items traded in The Forge by sector; area = ISK traded a day, colour = price change ----------
  // data/heat.json from tools/build_heat.py; colours checked with the dataviz validator on #0d1115 (dark): equal
  // lightness steps per arm, green leaned toward teal for deuteranopes, the signed change printed on every tile
  var heat = null, heatP = null, heatSpan = 1, heatTable = false, heatW = 0, heatMainH = 0, heatFontWait = false;
  var HEAT_UP, HEAT_DOWN, HEAT_MID, HEAT_NONE, HEAT_BINS = { 1: [0.5, 2, 5, 10], 7: [1, 4, 10, 20] };
  function applyTheme() {
    var p = window.WCTheme.pal();
    C = p.chart; HEAT_UP = p.heatUp; HEAT_DOWN = p.heatDown; HEAT_MID = p.heatMid; HEAT_NONE = p.heatNone;
  }
  applyTheme();
  // read again after HEAT_TTL (the site rebuilds it about every hour); the last copy stays when that fails
  var HEAT_TTL = 60 * 60000, heatAt = 0;
  function loadHeat() {
    if (heat && Date.now() - heatAt < HEAT_TTL) return Promise.resolve(heat);
    if (!heatP) heatP = window.WCNet.report('heat', api.heatSrc, function (d) { return d && Array.isArray(d.t); })
      .then(function (row) { heat = row.body; heatAt = row.got; return heat; })
      .catch(function (e) { if (heat) return heat; throw e; })
      .finally(function () { heatP = null; });
    return heatP;
  }
  function heatColor(v) {
    if (v == null) return HEAT_NONE;
    var b = HEAT_BINS[heatSpan], a = Math.abs(v), n = 0;
    while (n < 4 && a >= b[n]) n++;
    return n ? (v > 0 ? HEAT_UP : HEAT_DOWN)[n - 1] : HEAT_MID;
  }
  function signPct(v) { return v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + nf(Math.abs(v), Math.abs(v) >= 10 ? 1 : 2) + '%'; }
  // squarified treemap: items {v} largest first, laid in rows along the shorter side
  function squarify(items, x, y, w, h) {
    var out = [], total = 0;
    items.forEach(function (it) { total += it.v; });
    if (!total || w <= 1 || h <= 1) return out;
    var scale = w * h / total, i = 0;
    while (i < items.length) {
      var side = Math.min(w, h), row = [], sum = 0, lo = Infinity, hi = 0, best = Infinity;
      for (var j = i; j < items.length; j++) {
        var a = items[j].v * scale, s2 = sum + a, l2 = Math.min(lo, a), h2 = Math.max(hi, a);
        var worst = Math.max(side * side * h2 / (s2 * s2), s2 * s2 / (side * side * l2));
        if (row.length && worst > best) break;
        row.push(items[j]); sum = s2; lo = l2; hi = h2; best = worst;
      }
      i += row.length;
      var thick = sum / side, off = 0;
      row.forEach(function (r) {
        var len = r.v * scale / thick;
        out.push(w >= h ? { it: r, x: x, y: y + off, w: thick, h: len } : { it: r, x: x + off, y: y, w: len, h: thick });
        off += len;
      });
      if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
    }
    return out;
  }
  function heatRows() {
    var n = nowRef(), h24 = {};
    if (n && n.p) n.p.forEach(function (x) { h24[x[0]] = x[1]; });
    return heat.t.map(function (r) {
      var k = byType[r[0]];
      return k == null ? null : { k: k, sec: r[1], v: r[2], p: r[3], d1: r[4], d7: r[5], u: r[6], h24: n ? (r[0] in h24 ? h24[r[0]] : null) : undefined };
    }).filter(Boolean);
  }
  // "now" in heat.json: Jita 4-4 sell prices at the last web build against 24 hours before; with it, 1 day means those 24 hours
  var NOW_OLD = 12 * 3600;
  function hnow() { var n = heat && heat.now; return n && n.t && Date.now() / 1000 - n.t <= NOW_OLD ? n : null; }
  function nowRef() { var n = hnow(); return n && n.ref && n.p ? n : null; }
  function h24Of(tid) { var v = null; nowRef().p.some(function (x) { if (x[0] === tid) { v = x[1]; return true; } return false; }); return v; }
  function d1Label() { return t(nowRef() ? 'mkt.h24' : 'mkt.heatD1'); }
  function heatChg(r) { return heatSpan === 7 ? r.d7 : r.h24 !== undefined ? r.h24 : r.d1; }
  function ovWhen(sec) {   // date and HH:MM in KST/JST for ko/ja, EVE time otherwise
    var off = (lang() === 'ko' || lang() === 'ja') ? 32400 : 0;
    return day(Math.floor((sec + off) / 86400), { month: 'short', day: 'numeric' }) + ' ' + ovClock(sec) + ' ' + t('tz');
  }
  function ovSubText() {
    var n = hnow(), date = day(ovDay(heat.date), { month: 'short', day: 'numeric' }), region = api.regionName(heat.region);
    return n ? t('mkt.ovSubNow', ovWhen(n.t), date, region) : t('mkt.ovSub', date, region);
  }
  function heatSecName(gid) { return gOf[gid] != null ? groupName(gOf[gid]) : String(gid); }
  // market overview: minerals and ISK supply, movers and key prices, the heatmap and volume spikes; the table view lists all 500
  function renderHeat() {
    var main = $('mmain'), tok = st.token;
    heatW = 0;
    main.innerHTML = '<div class="mhead"><div class="mhead-txt"><h2 class="mtitle">' + esc(t('mkt.ov')) + '</h2><div class="msub" id="hmSub"></div></div></div>' +
      '<div class="mcats"><h3>' + esc(t('mkt.cats')) + '</h3>' + I.tops.map(function (g) {
        return '<button type="button" data-cat="' + g + '"><span>' + esc(groupName(g)) + '</span><span class="ct">' + I.count[g] + '</span></button>';
      }).join('') + '</div>' +
      '<div class="hm-bar"><div class="modes hm-span" role="radiogroup">' + [1, 7].map(function (d) {
        return '<button type="button" class="mode" role="radio" data-act="hspan" data-d="' + d + '" aria-checked="' + (heatSpan === d) + '">' + esc(t('mkt.heatD' + d)) + '</button>';
      }).join('') + '</div><button type="button" class="mbtn" data-act="htable">' + esc(t(heatTable ? 'mkt.heatMap' : 'mkt.heatTable')) + '</button></div>' +
      '<div class="ovw" id="ovw">' + (heatTable ? '<div class="hm-table" id="hm"></div>' : '<p class="mnote">' + esc(t('mkt.loading')) + '</p>') + '</div>' +
      qTip(t('mkt.heatNote') + ' ' + t('mkt.ovNote'), t('q.heat'));
    loadHeat().then(function () {
      if (tok === st.token) paintHeat();
    }, function (e) {
      if (tok === st.token) $('ovw').innerHTML = '<p class="mnote mfail">' + esc(t('mkt.fail', e.message)) + '</p>';
    });
  }
  function paintHeat() {
    $('hmSub').textContent = ovSubText();
    var b1 = $('mmain').querySelector('[data-act="hspan"][data-d="1"]');
    if (b1) b1.textContent = d1Label();
    if (!heatTable) $('ovw').innerHTML = ovCols();
    drawHeat();
  }
  // the overview left open reads the file again when its hour is over, and is drawn again only when there is a newer one
  function heatTick() {
    if (!shown || document.hidden || !heat || !st.page || st.page.board !== 'heat' || Date.now() - heatAt < HEAT_TTL) return;
    var tok = st.token, was = heat, key = function (d) { return [d.date, d.now && d.now.t, d.iv && d.iv.t1].join(); };
    loadHeat().then(function (d) { if (d !== was && key(d) !== key(was) && tok === st.token && shown) paintHeat(); }, function () { /* the last one stays */ });
  }
  function heatLegend() {
    var b = HEAT_BINS[heatSpan], cells = [];
    for (var n = 3; n >= 0; n--) cells.push([HEAT_DOWN[n], '−' + nf(b[n], b[n] % 1 ? 1 : 0) + '%']);
    cells.push([HEAT_MID, '0']);
    for (n = 0; n < 4; n++) cells.push([HEAT_UP[n], '+' + nf(b[n], b[n] % 1 ? 1 : 0) + '%']);
    return cells.map(function (c) { return '<span class="hm-lg"><i style="background:' + c[0] + '"></i>' + esc(c[1]) + '</span>'; }).join('');
  }
  // only the largest items: the next one joins while its tile would still be at least HEAT_MIN_AREA px, or 1/HEAT_TILES of a
  // wide map (about 40 tiles across the full width); tile area follows ISK traded to the power HEAT_POW, so a few giants cannot fill it
  var HEAT_MIN_AREA = 2600, HEAT_TILES = 60, HEAT_MIN_N = 12, HEAT_POW = 0.5;
  function heatPick(rows, area) {
    var sum = 0, n = 0, min = Math.max(HEAT_MIN_AREA, area / HEAT_TILES);
    for (; n < rows.length; n++) {
      sum += rows[n].v;
      if (n >= HEAT_MIN_N && rows[n].v / sum * area < min) break;
    }
    return rows.slice(0, n);
  }
  function drawHeat() {
    var box = $('hm');
    if (!box || !heat) return;
    var all = heatRows();
    if (heatTable) {
      $('hmSub').textContent = ovSubText() + ' · ' + t('mkt.heatTop', all.length);
      box.innerHTML = '<table class="mtable"><thead><tr><th class="cname">' + esc(t('mkt.item')) + '</th><th>' + esc(t('mkt.heatSec')) + '</th><th class="num">' +
        esc(t('mkt.heatPrice')) + '</th><th class="num">' + esc(d1Label()) + '</th><th class="num">' + esc(t('mkt.heatD7')) + '</th><th class="num">' + esc(t('mkt.heatIsk')) + '</th></tr></thead><tbody>' +
        all.map(function (r) {
          return '<tr data-item="' + (+r.k) + '"><td class="cname">' + esc(itemName(r.k)) + '</td><td>' + esc(heatSecName(r.sec)) + '</td><td class="num">' + fullIsk(r.p) +
            '</td><td class="num">' + esc(signPct(r.h24 !== undefined ? r.h24 : r.d1)) + '</td><td class="num">' + esc(signPct(r.d7)) + '</td><td class="num">' + isk(r.v) + '</td></tr>';
        }).join('') + '</tbody></table>';
      return;
    }
    // the key-price card already holds the largest items (skill injectors)
    var key = {};
    (heat.k || []).forEach(function (r) { key[r[0]] = 1; });
    all = all.filter(function (r) { return !key[I.t[r.k][0]]; }).map(function (r) {
      return { k: r.k, sec: r.sec, d1: r.d1, d7: r.d7, h24: r.h24, v: Math.pow(r.v, HEAT_POW) };
    });
    var main = $('mmain'), W = box.clientWidth, H = Math.round(Math.max(260, Math.min(W * 0.75, 480)));
    var rows = heatPick(all, W * H * 0.8);
    $('hmTop').textContent = t('mkt.heatTop', rows.length) + (heatSpan === 1 && nowRef() ? ' · ' + t('mkt.heatNow') : '');
    $('hmLegend').innerHTML = heatLegend();
    heatW = W; heatMainH = main.clientHeight;
    var secs = {};
    rows.forEach(function (r) { var s = secs[r.sec] = secs[r.sec] || { sec: r.sec, v: 0, rows: [] }; s.rows.push(r); s.v += r.v; });
    var list = Object.keys(secs).map(function (k) { return secs[k]; }).sort(function (a, b) { return b.v - a.v; });
    // sectors are framed boxes with a dark channel of 2 * G between them, wider than the 2 px between tiles
    var px = function (v) { return Math.round(v * 10) / 10 + 'px'; }, html = '', G = 2;
    squarify(list, 0, 0, W, H).forEach(function (S) {
      var x = S.x + G, y = S.y + G, w = Math.max(0, S.w - 2 * G), h = Math.max(0, S.h - 2 * G);
      var head = h > 40 && w > 56 ? 18 : 0;
      html += '<div class="hm-sec" style="left:' + px(x) + ';top:' + px(y) + ';width:' + px(w) + ';height:' + px(h) + '">' +
        (head ? '<div class="hm-sh">' + esc(heatSecName(S.it.sec)) + '</div>' : '') + '</div>';
      squarify(S.it.rows, x + 1, y + head + 1, w - 2, h - head - 2).forEach(function (R) {
        // the name where it fits, the change only where room is left; a tile too small for both stays plain
        var r = R.it, c = heatChg(r), name = itemName(r.k), area = R.w * R.h;
        var fs = Math.max(9.5, Math.min(22, Math.sqrt(area) / 6.5)), lh = fs * 1.15;
        var showName = R.w >= 44 && R.h >= lh + 6, showPct = showName && R.w >= 64 && R.h >= lh * 2.9 + 6;
        var lines = showName ? Math.max(1, Math.min(3, Math.floor((R.h - 6 - (showPct ? lh : 0)) / lh))) : 0;
        html += '<button type="button" class="hm-t" data-item="' + (+r.k) + '" aria-label="' + esc(name + ' ' + signPct(c)) + '" style="left:' + px(R.x) + ';top:' + px(R.y) +
          ';width:' + px(R.w) + ';height:' + px(R.h) + ';background:' + heatColor(c) + ';font-size:' + px(fs) + ';--l:' + lines + '">' +
          (showName ? '<span class="hm-n">' + esc(name) + '</span>' : '') + (showPct ? '<span class="hm-p">' + esc(signPct(c)) + '</span>' : '') + '</button>';
      });
    });
    box.style.height = H + 'px';
    box.innerHTML = html + '<div class="mtip hm-tip" id="hmTip" hidden></div>';
    fitHeat(box);
    if (document.fonts && document.fonts.status === 'loading' && !heatFontWait) {   // widths change once the web fonts arrive
      heatFontWait = true;
      document.fonts.ready.then(function () { heatFontWait = false; if (heat && !heatTable && $('hm') && st.page && st.page.board === 'heat') drawHeat(); });
    }
  }
  // names never break inside a word: a word wider than its tile shrinks the font, down to HEAT_MIN_FS, else the tile stays plain
  var HEAT_MIN_FS = 9.5;
  function fitHeat(box) {
    var over = [];
    box.querySelectorAll('.hm-n').forEach(function (n) { if (n.scrollWidth > n.clientWidth + 0.5) over.push([n, n.clientWidth / n.scrollWidth]); });
    over.forEach(function (o) {
      var b = o[0].parentNode, fs = parseFloat(b.style.fontSize) * o[1] * 0.97;
      if (fs >= HEAT_MIN_FS) { b.style.fontSize = Math.floor(fs * 10) / 10 + 'px'; return; }
      var p = b.querySelector('.hm-p');
      if (p) p.remove();
      o[0].remove();
    });
  }

  // ---------- overview cards beside the heatmap: movers, key prices, minerals, ISK supply ----------
  // data/heat.json keys mv, iv, s0, mi, mn, k, mer (tools/build_heat.py); a card without its data is left out
  // columns by the overview width: today's moves on top, the slow indicators below, the heatmap last across the full width;
  // the groups keep the columns about the same height (movers ~580 px, minerals ~420, spikes and ISK ~300, intraday ~200, key prices ~160)
  var OV_COLS = { 3: [['mv'], ['iv', 'spike', 'key'], ['min', 'isk']], 2: [['mv', 'iv', 'isk'], ['spike', 'key', 'min']], 1: [['iv', 'spike', 'mv', 'key', 'min', 'isk']] };
  var ovCount = 0;
  function ovN(w) { return w >= 1100 ? 3 : w >= 760 ? 2 : 1; }
  function ovCols() {
    var card = { mv: ovMovers, iv: ovIntraday, spike: ovSpikes, key: ovKey, min: ovMinerals, isk: ovIsk };
    ovCount = ovN($('ovw').clientWidth);
    return '<div class="ov">' + OV_COLS[ovCount].map(function (col) {
      return '<div class="ov-col">' + col.map(function (k) { return card[k](); }).join('') + '</div>';
    }).join('') + '</div>' + ovCard(t('mkt.heat'), '', '<div class="hm" id="hm"></div><div class="hm-legend" id="hmLegend"></div>', 'hmTop', 'ov-heat');
  }
  function ovCard(title, sub, body, subId, cls) {
    return '<section class="ov-card' + (cls ? ' ' + cls : '') + '"><div class="ov-hd"><h3 class="ov-h">' + esc(title) + '</h3>' +
      (sub || subId ? '<span class="ov-sub"' + (subId ? ' id="' + subId + '"' : '') + '>' + esc(sub) + '</span>' : '') + '</div>' + body + '</section>';
  }
  function ovSpikes() {   // the day against the week before, or the week against the three before (vs7, newer files only)
    var wk = heatSpan === 7 && !!heat.vs7, list = wk ? heat.vs7 : heat.vs;
    if (!list || !list.length) return '';
    return ovCard(t('mkt.ovSpike'), wk ? t('mkt.ovSpikeSub7') : t('mkt.ovSpikeSub', day(ovDay(heat.date), { month: 'short', day: 'numeric' })), ovTable([t('mkt.item'), t(wk ? 'mkt.ovUnits7' : 'mkt.ovUnits'), t('mkt.ovUsual'), t(wk ? 'mkt.heatD7' : 'mkt.heatD1')], list.map(function (r) {
      var k = byType[r[0]];
      return k == null ? '' : '<tr data-item="' + k + '">' + ovName(k) + '<td class="cnum">' + esc(qty(r[2])) + '</td><td class="cnum ov-x">×' + esc(nf(r[3], 1)) +
        '</td><td class="cnum">' + chgHtml(r[4] == null ? null : r[4] / 100) + '</td></tr>';
    })), '', 'ov-spike');
  }
  // filled on The Forge order book between two web builds; a list older than IV_OLD seconds is left out
  var IV_OLD = 12 * 3600;
  function ovClock(sec) {   // HH:MM in KST/JST for ko/ja, EVE time otherwise
    var d = new Date(sec * 1000 + ((lang() === 'ko' || lang() === 'ja') ? 540 : 0) * 60000);
    return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2);
  }
  function ovIntraday() {
    var v = heat.iv;
    if (!v || !v.r || Date.now() / 1000 - v.t1 > IV_OLD) return '';
    var side = function (s) { return t(s >= 0.65 ? 'mkt.ovSideS' : s <= 0.35 ? 'mkt.ovSideB' : 'mkt.ovSideBoth'); };
    var rows = v.r.length ? v.r.map(function (r) {
      var k = byType[r[0]];
      return k == null ? '' : '<tr data-item="' + k + '">' + ovName(k) + '<td class="cnum">' + esc(isk(r[2])) + '</td><td class="cnum ov-x">×' + esc(nf(r[1], 1)) +
        '</td><td class="cnum">' + esc(side(r[3])) + '</td></tr>';
    }) : ['<tr><td class="mdim" colspan="4">' + esc(t('mkt.ovNone')) + '</td></tr>'];
    return ovCard(t('mkt.ovIv'), t('mkt.ovIvSub', ovClock(v.t0), ovClock(v.t1), t('tz'), v.min || 5),
      ovTable([t('mkt.item'), t('mkt.ovFilled'), t('mkt.ovUsual'), t('mkt.ovSide')], rows), '', 'ov-iv');
  }
  function ovBack(a, n) { var i = a.length - 1 - n; return i >= 0 && a[i] ? a[a.length - 1] / a[i] - 1 : null; }
  function ovPts(a) { return a.map(function (v, i) { return [i, v]; }); }
  function ovDay(iso, n) { return Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5) + (n || 0); }
  function ovName(k) { return '<td class="cname"><span class="iname">' + icon(k, 20) + '<span>' + esc(itemName(k)) + '</span></span></td>'; }
  function ovTable(head, rows, sp) {   // sp: the last column holds sparklines
    return '<table class="mtable ov-t"><thead><tr>' + head.map(function (h, i) {
      return '<th class="' + (!i ? 'cname' : sp && i === head.length - 1 ? 'ov-sp' : 'cnum') + '">' + esc(h) + '</th>';
    }).join('') +
      '</tr></thead><tbody>' + rows.join('') + '</tbody></table>';
  }
  // a wide line for an index: the series stretched to the card width
  function ovTrend(a) {
    if (!a || a.length < 2) return '';
    var W = 300, H = 56, lo = Math.min.apply(null, a), hi = Math.max.apply(null, a), span = hi - lo || hi * 0.01 || 1;
    var xy = a.map(function (v, i) { return (i / (a.length - 1) * W).toFixed(1) + ',' + (4 + (1 - (v - lo) / span) * (H - 8)).toFixed(1); }).join(' ');
    return '<svg class="ov-trend" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><polygon fill="' + C.band + '" points="0,' + H + ' ' + xy + ' ' + W + ',' + H + '"/>' +
      '<polyline fill="none" stroke="' + C.line + '" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" points="' + xy + '"/></svg>';
  }
  function ovStat(value, unit, chgs) {
    return '<div class="ov-stat"><b class="ov-big">' + esc(value) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</b>' + chgs.map(function (c) {
      return '<span class="ov-chg"><span class="mdim">' + esc(c[0]) + '</span> ' + chgHtml(c[1]) + '</span>';
    }).join('') + '</div>';
  }
  function ovMovers() {
    var n = heatSpan === 1 && nowRef() && hnow().mv, mv = n || (heat.mv && heat.mv[String(heatSpan)]);
    if (!mv) return '';
    var rows = function (list) {
      if (!list.length) return ['<tr><td class="mdim" colspan="3">' + esc(t('mkt.ovNone')) + '</td></tr>'];
      return list.map(function (r) { var k = byType[r[0]]; return k == null ? '' : '<tr data-item="' + k + '">' + ovName(k) + '<td class="cnum">' + esc(isk(r[1])) + '</td><td class="cnum">' + chgHtml(r[2] / 100) + '</td></tr>'; });
    };
    var head = function (label) { return [label, t(n ? 'mkt.sell' : 'mkt.price'), heatSpan === 7 ? t('mkt.heatD7') : d1Label()]; };
    return ovCard(t('mkt.ovMovers'), t(n ? 'mkt.ovMoversNow' : heat.chk && heat.chk.mv ? 'mkt.ovMoversChk' : 'mkt.ovMoversSub'), ovTable(head(t('mkt.ovUp')), rows(mv.u)) + ovTable(head(t('mkt.ovDown')), rows(mv.d)), '', 'ov-mv');
  }
  function ovKey() {
    if (!heat.k) return '';
    var n = hnow(), now = {}, h24 = n && n.k && n.k.some(function (x) { return x[2] != null; });
    if (n && n.k) n.k.forEach(function (x) { now[x[0]] = x; });
    var head = [t('mkt.item'), t(n ? 'mkt.sell' : 'mkt.price')].concat(h24 ? [t('mkt.h24')] : [], [t('mkt.heatD7'), t('mkt.ovD30'), t('d90')]);
    return ovCard(t('mkt.ovKey'), n ? ovWhen(n.t) : '', ovTable(head, heat.k.map(function (r) {
      var k = byType[r[0]], p = r[2], x = now[r[0]];
      return k == null ? '' : '<tr data-item="' + k + '">' + ovName(k) + '<td class="cnum">' + (n && !(x && x[1] > 0) ? '–' : esc(isk(n ? x[1] : p[p.length - 1]))) + '</td>' +
        (h24 ? '<td class="cnum">' + chgHtml(x && x[2] != null ? x[2] / 100 : null) + '</td>' : '') + '<td class="cnum">' + chgHtml(ovBack(p, 7)) +
        '</td><td class="cnum">' + chgHtml(ovBack(p, 30)) + '</td><td class="ov-sp">' + spark(ovPts(p)) + '</td></tr>';
    }), true), '', 'ov-key');
  }
  function ovMinerals() {
    if (!heat.mi || !heat.mn) return '';
    var ix = heat.mi;
    return ovCard(t('mkt.ovMin'), t('mkt.ovBase', day(ovDay(heat.s0), { month: 'short', day: 'numeric' })),
      ovStat(nf(ix[ix.length - 1], 1), '', [[t('mkt.heatD1'), ovBack(ix, 1)], [t('mkt.heatD7'), ovBack(ix, 7)], [t('mkt.ovD30'), ovBack(ix, 30)]]) + ovTrend(ix) +
      ovTable([t('mkt.item'), t('mkt.price'), t('mkt.heatD7'), t('mkt.ovD30'), t('d90')], heat.mn.map(function (r) {
        var k = byType[r[0]], p = r[1];
        return k == null ? '' : '<tr data-item="' + k + '">' + ovName(k) + '<td class="cnum">' + esc(isk(p[p.length - 1])) + '</td><td class="cnum">' + chgHtml(ovBack(p, 7)) +
          '</td><td class="cnum">' + chgHtml(ovBack(p, 30)) + '</td><td class="ov-sp">' + spark(ovPts(p)) + '</td></tr>';
      }), true), '', 'ov-min');
  }
  function ovIsk() {
    var m = heat.mer;
    if (!m || !m.isk || !m.isk.length) return '';
    var v = m.isk, last = ovDay(m.s0, v.length - 1), cur = ovDay(m.m + '-01'), prev = ovDay(m.m + '-01', -1);
    var mon = function (d) { return day(d, { month: 'short' }); };
    var row = function (label, a, b) { return '<tr><td class="cname">' + esc(label) + '</td><td class="cnum">' + esc(a) + '</td><td class="cnum">' + esc(b) + '</td></tr>'; };
    var net = function (i, o) { return (i - o > 0 ? '+' : '') + isk(i - o); };
    return ovCard(t('mkt.ovIsk'), t('mkt.ovAsOf', day(last, { year: 'numeric', month: 'short', day: 'numeric' })),
      ovStat(isk(v[v.length - 1] * 1e9), ' ISK', [[t('mkt.ovD30'), ovBack(v, 30)], [t('mkt.ovY1'), ovBack(v, v.length - 1)]]) + ovTrend(v) +
      (m.in ? '<table class="mtable ov-t"><thead><tr><th class="cname"></th><th class="cnum">' + esc(mon(prev)) + '</th><th class="cnum">' + esc(mon(cur)) + '</th></tr></thead><tbody>' +
        row(t('mkt.ovFaucet'), isk(m.in0), isk(m.in)) + row(t('mkt.ovSink'), isk(m.out0), isk(m.out)) + row(t('mkt.ovNet'), net(m.in0, m.out0), net(m.in, m.out)) + '</tbody></table>' : '') +
      '<p class="mkt-src">' + esc(t('mkt.ovMer', day(cur, { year: 'numeric', month: 'long' }))) + '</p>', '', 'ov-isk');
  }
  function heatTip(e) {
    var tip = $('hmTip'), b = e.target.closest && e.target.closest('.hm-t');
    if (!tip) return;
    if (!b || e.pointerType === 'touch') { tip.hidden = true; return; }
    var r = null, k = +b.dataset.item;
    heat.t.some(function (x) { if (byType[x[0]] === k) { r = x; return true; } return false; });
    if (!r) { tip.hidden = true; return; }
    tip.innerHTML = '<b>' + esc(itemName(k)) + '</b><span class="mdim">' + esc(heatSecName(r[1])) + '</span>' +
      '<span>' + esc(t('mkt.heatPrice')) + ' ' + fullIsk(r[3]) + '</span><span>' + esc(d1Label()) + ' ' + esc(signPct(nowRef() ? h24Of(r[0]) : r[4])) + ' · ' + esc(t('mkt.heatD7')) + ' ' + esc(signPct(r[5])) + '</span>' +
      '<span>' + esc(t('mkt.heatIsk')) + ' ' + isk(r[2]) + ' · ' + esc(t('mkt.heatUnits', qty(r[6]))) + '</span>';
    tip.hidden = false;
    var box = $('hm').getBoundingClientRect(), x = e.clientX - box.left + 14, y = e.clientY - box.top + 14;
    if (x + tip.offsetWidth > box.width) x = e.clientX - box.left - tip.offsetWidth - 10;
    if (y + tip.offsetHeight > box.height) y = e.clientY - box.top - tip.offsetHeight - 10;
    tip.style.left = Math.max(0, x) + 'px'; tip.style.top = Math.max(0, y) + 'px';
  }

  // ---------- board: a list of items with prices at the chosen hub ----------
  function collect(g, deep, out, sections) {
    if (I.direct[g].length) { if (sections) sections.push([out.length, g]); I.direct[g].forEach(function (k) { out.push(k); }); }
    if (deep) I.kids[g].forEach(function (c) { collect(c, true, out, sections); });
  }
  function resolve(key) {
    var rows = [], sections = [], title = '', sub = '';
    if (key === 'watch') {
      rows = watch().map(function (id) { return byType[id]; }).filter(function (k) { return k != null; });
      title = t('mkt.watch');
    } else if (key.indexOf('q:') === 0) {
      var q = QUICK.filter(function (x) { return 'q:' + x.key === key; })[0];
      if (q) {
        title = quickName(q);
        (q.mg || []).forEach(function (id) { if (gOf[id] != null) collect(gOf[id], !!q.deep, rows, q.deep ? sections : null); });
        (q.types || []).forEach(function (id) { if (byType[id] != null) rows.push(byType[id]); });
        if (q.mg && q.mg.length === 1 && gOf[q.mg[0]] != null) sub = groupPath(I.g[gOf[q.mg[0]]][1] >= 0 ? I.g[gOf[q.mg[0]]][1] : gOf[q.mg[0]]);
      }
    } else if (key.indexOf('g:') === 0) {
      var g = gOf[+key.slice(2)];
      if (g != null) { title = groupName(g); sub = I.g[g][1] >= 0 ? groupPath(I.g[g][1]) : ''; collect(g, true, rows, I.kids[g].length ? sections : null); }
    }
    return { rows: rows, sections: sections.length > 1 ? sections : [], title: title, sub: sub };
  }
  var board = null;
  // A list at the chosen hub; with a compare hub, what buying here and selling there earns.
  function econName() {
    return ['수익 관리','Profit tools','Доходы','収益管理','Erträge','Beneficios','Rentabilité'][langIdx()];
  }
  var econReady;
  function economy(open) {
    var main = $('mmain'), tok = st.token;
    if (open) main.innerHTML = '<p class="mnote">' + esc(t('mkt.loading')) + '</p>';
    if (!econReady) econReady = ['economy','economy-text','economy-view'].reduce(function (p,n) {
      return p.then(function () { return api.loadScript('app/' + n + '.js', window.WC_VERSION); });
    }, Promise.resolve()).then(function () {
      window.WCEconomyView.init(api, {
        watch: watch, wallet: wlLoad, name: function (id) { return I && byType[id] != null ? itemName(byType[id]) : '#' + id; },
        catalog: function () { return I; }, hubName: hubName, title: econName
      });
    }).catch(function (err) { econReady = null; throw err; });
    return econReady.then(function () {
      if (open && st.token === tok) return window.WCEconomyView.show(main, st.page.board === 'prod');
    }).catch(function () { if (open && st.token === tok) main.textContent = t('mkt.fail', econName()); });
  }
  function renderBoard(key) {
    if (key === 'econ' || key === 'prod') return economy(true);
    if (key === 'heat') return renderHeat();
    if (key === 'mine') return renderMine();
    if (key === 'assets') return renderAssets();
    if (key === 'wallet') return renderWallet();
    if (key === 'contracts') return renderContracts();
    var b = board = resolve(key), main = $('mmain'), h = hub(), tok = st.token, cmp = st.cmp && st.cmp !== st.hub ? Mkt.hub(st.cmp) : null;
    main.innerHTML = '<div class="mhead"><div><h2 class="mtitle">' + esc(b.title) + '</h2><div class="msub">' +
      esc([b.sub, t('mkt.items', b.rows.length), hubName(h)].filter(Boolean).join(' · ')) + '</div>' + atSlot('board') + '</div>' +
      '<label class="mcmp"><span>' + esc(t('mkt.cmp')) + '</span><select id="mcmpSel"><option value="">' + esc(t('mkt.cmpNone')) + '</option>' +
      Mkt.HUBS.filter(function (x) { return x.key !== st.hub; }).map(function (x) {
        return '<option value="' + x.key + '"' + (cmp && cmp.key === x.key ? ' selected' : '') + '>' + esc(hubName(x)) + '</option>';
      }).join('') + '</select></label></div>' +
      (b.rows.length ? '<div class="mscroll"><table class="mtable"><thead><tr></tr></thead><tbody id="mrows"></tbody></table></div>' +
        '<p class="mkt-src" id="mfeeNote" data-trade="' + (cmp ? 1 : 0) + '">' + esc(feeNote(!!cmp)) + '</p>' +
        (cmp ? '' : qTip(t('cf.note'), t('q.cf'))) +
        (b.rows.length > HISTORY_ROWS ? '<p class="mnote">' + esc(t('mkt.more', HISTORY_ROWS)) + '</p>' : '')
        : '<p class="mnote">' + esc(key === 'watch' ? t('mkt.watchEmpty') : t('mkt.noHistory')) + '</p>') + srcNote();
    $('mcmpSel').addEventListener('change', function () { st.cmp = this.value; st.sort = null; persist(); renderPage(); });
    if (!b.rows.length) return;
    renderBoardRows();
    var ids = b.rows.map(function (k) { return I.t[k][0]; });
    [h].concat(cmp ? [cmp] : []).forEach(function (hx) {
      var data = rowData[hx.key] = rowData[hx.key] || {};
      Mkt.stationPrices(hx.station, ids).then(function (p) {
        if (tok !== st.token) return;
        b.rows.forEach(function (k) {
          var x = p[I.t[k][0]] || {}, d = data[k] = data[k] || {};
          d.fz = { sell: x.sell, buy: x.buy };
          rate(d);
        });
        fzAt[hx.key] = p.at || Date.now();
        renderBoardRows(); atSoon();
      }, function (e) { if (tok === st.token) flash(t('mkt.fail', e.message)); });
      // the first rows get history and the ESI order book, and are priced and rated as on the item page
      sortedRows().slice(0, HISTORY_ROWS).forEach(function (k) { boardHist(hx, k, tok, 0); boardBook(hx, k, tok, 0); });
    });
  }
  // a failed request asks again once its route family is free (Mkt.cooldown), at most LOAD_TRIES more times, while the
  // same page is open; until then the row or hub says it failed instead of showing an empty history. One rate limit
  // fails every queued row at once, so the tries are spread over a few seconds rather than sent together
  var LOAD_TRIES = 3, LOAD_WAIT = 15000, LOAD_SPREAD = 8000;
  function later(kind, n, tok, fn) {
    if (n >= LOAD_TRIES) return;
    setTimeout(function () { if (tok === st.token) fn(n + 1); }, Math.max(Mkt.cooldown(kind), LOAD_WAIT * (n + 1)) + Math.random() * LOAD_SPREAD);
  }
  /* How old the numbers on screen are, as one line under the title of a board or an item page: when Fuzzwork's
     summaries came (they are already about 30 minutes old there), the oldest and newest ESI order book (ESI's
     Last-Modified) and the newest day in the ESI history read (ESI adds the day before at 11:05 UTC). It is worked
     out from what is loaded, so a board drawn again from memory still says how old its numbers are. */
  var fzAt = {}, atTimer = 0;
  function atSlot(kind) { return '<div class="msub mat" id="mAt" data-for="' + kind + '" hidden></div>'; }
  function atSoon() { if (!atTimer) atTimer = setTimeout(function () { atTimer = 0; paintAt(); }, 150); }
  function atText(a) {
    var parts = [], n = new Date();
    if (a.fz) parts.push(t('mkt.atFz', asTime(a.fz)));
    if (a.bk[0]) parts.push(t('mkt.atBook', asTime(a.bk[0]) + (a.bk[1] - a.bk[0] >= 60000 ? '–' + asTime(a.bk[1]) : '')));
    if (a.day) parts.push(t('mkt.atHist', new Date(a.day * 864e5).toLocaleDateString(locale(), { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      asTime(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate(), 11, 5))));
    return parts.length ? t('mkt.at') + ' · ' + parts.join(' · ') : '';
  }
  function atSeen(a, bk, sm) {
    if (bk && bk.at) { a.bk[0] = a.bk[0] ? Math.min(a.bk[0], bk.at) : bk.at; a.bk[1] = Math.max(a.bk[1], bk.at); }
    if (sm && sm.last > a.day) a.day = sm.last;
  }
  function paintAt() {
    var el = $('mAt');
    if (!el) return;
    var a = { fz: 0, bk: [0, 0], day: 0 };
    if (el.dataset.for === 'board' && board) {
      var keys = [st.hub].concat(st.cmp && st.cmp !== st.hub ? [st.cmp] : []);
      keys.forEach(function (hk) {
        if (fzAt[hk]) a.fz = a.fz ? Math.min(a.fz, fzAt[hk]) : fzAt[hk];
        var data = rowData[hk] || {};
        board.rows.forEach(function (k) { var d = data[k]; if (d) atSeen(a, d.bk, d.sum); });
      });
    } else if (el.dataset.for === 'item' && item) item.hubs.forEach(function (h) { atSeen(a, bookOf(h.key), sumOf(h.key)); });
    var txt = atText(a);
    el.textContent = txt; el.hidden = !txt;
  }
  function boardRow(hx, k) { var data = rowData[hx.key] = rowData[hx.key] || {}; return data[k] = data[k] || {}; }
  function boardHist(hx, k, tok, n) {
    var d = boardRow(hx, k);
    if (d.hist && !d.herr) return;
    Mkt.historyAt(hx, I.t[k][0], { background: true }).then(function (hist) {
      if (tok !== st.token) return;
      var sm = Mkt.summary(hist);
      d.hist = true; d.herr = null; d.sum = sm; d.chg7 = sm ? sm.chg7 : null; d.vol = sm ? sm.vol30 : 0; d.spark = sm ? sm.spark : [];
      rate(d); updateRow(k); atSoon();
    }, function (e) {
      if (tok !== st.token) return;
      d.hist = true; d.herr = (e && e.message) || 'error'; d.sum = null; d.chg7 = null; d.vol = null; d.spark = [];
      rate(d); updateRow(k);
      later('history', n, tok, function (m) { boardHist(hx, k, tok, m); });
    });
  }
  function boardBook(hx, k, tok, n) {
    var d = boardRow(hx, k);
    Mkt.hubBook(hx, I.t[k][0], { background: true }).then(function (bk) {
      if (tok !== st.token) return;
      d.bk = bk; d.berr = null; rate(d); updateRow(k); atSoon();
    }, function (e) {
      if (tok !== st.token) return;
      d.berr = (e && e.message) || 'error'; rate(d); updateRow(k);
      later('orders', n, tok, function (m) { boardBook(hx, k, tok, m); });
    });
  }
  // a row's prices: the item page's (Mkt.quote on the ESI book) once the book is in, Fuzzwork's top orders until then.
  // Confidence comes only from the ESI book with history, as on the item page; a failed request says so
  function rate(d) {
    var q = d.bk ? Mkt.quote(d.bk.st, d.sum) : null, f = d.fz || {};
    d.esi = !!q; d.sell = q ? q.d.sell : f.sell; d.buy = q ? q.d.buy : f.buy;
    d.cf = d.herr ? { err: d.herr } : q && d.hist ? q.cf : d.berr && d.hist ? { err: d.berr } : null;
    d.cfs = d.cf && !d.cf.err ? d.cf.score : null;
  }
  function boardHeads() {
    var cmp = st.cmp && st.cmp !== st.hub ? Mkt.hub(st.cmp) : null, a = hubName(hub());
    var star = '<th class="cstar" aria-label="' + esc(t('mkt.watch')) + '"></th>' + th('name', 'mkt.item', 'cname');
    if (!cmp) return star + th('sell', 'mkt.sell') + th('buy', 'mkt.buy') + th('margin', 'mkt.margin') + '<th class="cspark">' + esc(t('mkt.trend')) + '</th>' +
      th('chg7', 'mkt.chg7') + th('vol', 'mkt.vol') + th('cfs', 'cf.title');
    var bn = hubName(cmp);
    return star + th('sell', null, null, t('mkt.sellAt', a)) + th('bsell', null, null, t('mkt.sellAt', bn)) + th('viaSell', 'mkt.viaSell') +
      th('bbuy', null, null, t('mkt.buyAt', bn)) + th('viaBuy', 'mkt.viaBuy') + th('bvol', null, null, t('mkt.volAt', bn)) + th('bcfs', 'cf.title');
  }
  function th(key, label, cls, text) {
    var on = st.sort === key;
    return '<th class="' + (cls || 'cnum') + '"><button type="button" class="sortbtn' + (on ? ' on' : '') + '" data-sort="' + key + '">' + esc(text || t(label)) +
      (on ? (st.dir > 0 ? ' ↑' : ' ↓') : '') + '</button></th>';
  }
  // the numbers a row shows, in one place so sorting and drawing agree
  function rowVals(k) {
    var d = (rowData[st.hub] || {})[k] || {}, cmp = st.cmp && st.cmp !== st.hub ? st.cmp : null, e = cmp ? ((rowData[cmp] || {})[k] || {}) : {};
    var tr = cmp ? Mkt.hubTrade({ sell: d.sell }, { sell: e.sell, buy: e.buy }, feeAt(cmp)) : null;
    var m = Mkt.oddMargin(Mkt.odd(d, d.sum)) ? null : Mkt.margin(d.sell, d.buy, feeAt(st.hub));
    return { d: d, e: e, name: itemName(k), sell: d.sell, buy: d.buy, margin: m, chg7: d.chg7, vol: d.vol, cfs: d.cfs,
      bsell: e.sell, bbuy: e.buy, bvol: e.vol, bcfs: e.cfs, viaSell: tr ? tr.viaSell : null, viaBuy: tr ? tr.viaBuy : null };
  }
  function sortedRows() {
    if (!board) return [];
    var rows = board.rows.slice(), key = st.sort, dir = st.dir;
    if (!key) return rows;
    return rows.sort(function (a, b) {
      var x = rowVals(a)[key], y = rowVals(b)[key];
      if (key === 'name') return dir * String(x).localeCompare(String(y), locale());
      var nx = x == null || !isFinite(x), ny = y == null || !isFinite(y);
      if (nx || ny) return nx - ny;
      return dir * (x - y);
    });
  }
  function renderBoardRows() {
    var body = $('mrows');
    if (!body || !board) return;
    var head = document.querySelector('#mmain thead tr');
    if (head) head.innerHTML = boardHeads();
    var rows = sortedRows(), secAt = {};
    if (!st.sort) board.sections.forEach(function (x) { secAt[x[0]] = x[1]; });
    body.innerHTML = rows.map(function (k, n) {
      return (secAt[n] != null ? '<tr class="msec"><td colspan="9">' + esc(groupName(secAt[n])) + '</td></tr>' : '') + rowHtml(k);
    }).join('');
  }
  function cfBadge(cf) {
    if (!cf) return '<span class="mdim">…</span>';
    if (cf.err) return '<span class="cf cf-err" title="' + esc(t('mkt.fail', cf.err) + ' ' + t('cf.retry')) + '">' + esc(t('cf.err')) + '</span>';
    var why = cf.why.map(cfWhy).join(' · ');
    return '<span class="cf cf-' + cf.level + '" title="' + esc(why || t('cf.ok')) + '">' + esc(t('cf.' + cf.level)) + '</span>';
  }
  function cfWhy(w) {
    var v = w[1];
    if (w[0] === 'cf.thin' || w[0] === 'cf.small') v = isk(v) + ' ISK';
    else if (w[0] === 'cf.far' || w[0] === 'cf.off' || w[0] === 'cf.buyFar' || w[0] === 'cf.buyOff') v = (v > 0 ? '+' : '') + nf(v * 100, 0) + '%';
    else if (w[0] === 'cf.shallow') v = nf(v * 100, 0) + '%';
    else if (w[0] === 'cf.stale') v = nf(v, 0);
    return t(w[0], v);
  }
  // "!" next to a quote far outside the last week's trades (Mkt.odd); the 7-day average is in the tooltip
  var ODD_TEXT = { buy: { high: 'mkt.oddBuy', low: 'mkt.farBuy' }, sell: { low: 'mkt.oddSell', high: 'mkt.farSell' } };
  function oddMark(x, s, side) {
    var o = Mkt.odd(x, s)[side];
    return o ? '<span class="modd" title="' + esc(t(ODD_TEXT[side][o], fullIsk(s.avg7))) + '">!</span> ' : '';
  }
  // Fuzzwork's top order carries a tooltip saying so, until the row's ESI book prices it like the item page
  function listPrice(v, d) {
    return d && !d.esi && v != null ? '<span class="mquick" title="' + esc(t('mkt.listTip')) + '">' + esc(isk(v)) + '</span>' : esc(isk(v));
  }
  function failDash(msg) { return '<span class="mdim" title="' + esc(t('mkt.fail', msg)) + '">–</span>'; }
  function volCell(d, v) { return d.herr ? failDash(d.herr) : esc(d.hist ? qty(v) : '…'); }
  function rowHtml(k) {
    var v = rowVals(k), on = isWatched(k), cmp = st.cmp && st.cmp !== st.hub;
    var cells = cmp
      ? '<td class="cnum">' + oddMark(v.d, v.d.sum, 'sell') + listPrice(v.sell, v.d) + '</td><td class="cnum">' + oddMark(v.e, v.e.sum, 'sell') + listPrice(v.bsell, v.e) + '</td><td class="cnum">' + gainHtml(v.viaSell) + '</td>' +
        '<td class="cnum">' + oddMark(v.e, v.e.sum, 'buy') + listPrice(v.bbuy, v.e) + '</td><td class="cnum">' + gainHtml(v.viaBuy) + '</td><td class="cnum">' + volCell(v.e, v.bvol) + '</td>' +
        '<td class="cnum">' + cfBadge(v.e.cf) + '</td>'
      : '<td class="cnum">' + oddMark(v.d, v.d.sum, 'sell') + listPrice(v.sell, v.d) + '</td><td class="cnum">' + oddMark(v.d, v.d.sum, 'buy') + listPrice(v.buy, v.d) + '</td><td class="cnum">' + esc(pctTxt(v.margin)) + '</td>' +
        '<td class="cspark">' + spark(v.d.spark) + '</td><td class="cnum">' + chgHtml(v.chg7) + '</td><td class="cnum">' + volCell(v.d, v.vol) + '</td>' +
        '<td class="cnum">' + cfBadge(v.d.cf) + '</td>';
    return '<tr data-item="' + k + '" id="mr' + k + '"><td class="cstar"><button type="button" class="star' + (on ? ' on' : '') + '" data-act="star" data-k="' + k + '" aria-label="' + esc(t('mkt.watch')) + '">' + (on ? '★' : '☆') + '</button></td>' +
      '<td class="cname"><span class="iname">' + icon(k, 24) + '<span>' + esc(itemName(k)) + '</span></span></td>' + cells + '</tr>';
  }
  function gainHtml(x) {
    if (x == null || !isFinite(x)) return '<span class="mdim">–</span>';
    return '<span class="' + (x > 0 ? 'gain' : 'loss') + '">' + (x > 0 ? '+' : '') + esc(nf(x * 100, 1)) + '%</span>';
  }
  function updateRow(k) {
    var tr = $('mr' + k);
    if (!tr) return;
    var tmp = document.createElement('tbody');
    tmp.innerHTML = rowHtml(k);
    tr.replaceWith(tmp.firstChild);
  }
  function spark(pts) {
    if (!pts || pts.length < 2) return '';
    var W = 72, H = 20, lo = Infinity, hi = -Infinity, d0 = pts[0][0], d1 = pts[pts.length - 1][0];
    pts.forEach(function (p) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
    var span = hi - lo || hi * 0.01 || 1;
    var xy = pts.map(function (p) { return [2 + (p[0] - d0) / Math.max(1, d1 - d0) * (W - 6), 3 + (1 - (p[1] - lo) / span) * (H - 6)]; });
    var last = xy[xy.length - 1];
    return '<svg class="spark" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
      '<polyline fill="none" stroke="' + C.line + '" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" points="' +
      xy.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.5" fill="' + C.line + '"/></svg>';
  }
  function flash(msg) {
    var main = $('mmain'), p = document.createElement('p');
    p.className = 'mnote mfail'; p.textContent = msg;
    main.insertBefore(p, main.firstChild);
  }

  // ---------- item page ----------
  // hubs side by side, hub-to-hub trade, then orders or price history
  var item = null;
  function renderItem(k) {
    var r = I.t[k], main = $('mmain'), tok = st.token, en = I.n[k], name = itemName(k), on = isWatched(k);
    var gReg = Mkt.globalRegion(r[0]);
    item = { k: k, id: r[0], hubs: gReg ? [{ key: 'global', region: gReg, station: null, system: 30000142 }] : Mkt.HUBS,
      books: {}, hists: {}, tab: st.tab === 'history' ? 'history' : 'orders', scope: st.scope === 'all' ? 'all' : 'hub', nB: BOOK_ROWS, nS: BOOK_ROWS };
    main.innerHTML =
      (st.back ? '<button type="button" class="link mback" data-act="back">' + esc(t('mkt.back')) + '</button>' : '') +
      '<div class="mhead mitem">' + icon(k, 64) + '<div class="mhead-txt"><h2 class="mtitle">' + esc(name) + '</h2><div class="msub">' +
      esc([en !== name ? en : '', groupPath(r[1]), r[2] ? (r[2] < 1 ? String(+r[2].toPrecision(2)) : nf(r[2], r[2] % 1 ? 2 : 0)) + ' m³' : ''].filter(Boolean).join(' · ')) + '</div>' + atSlot('item') +
      '<div class="mactions"><button type="button" class="mbtn' + (on ? ' on' : '') + '" data-act="watch">' + esc(t(on ? 'mkt.watchDel' : 'mkt.watchAdd')) + '</button>' +
      '<button type="button" class="mbtn" data-act="copy">' + esc(t('copy')) + '</button></div><div class="mlinks" id="mlinks"></div>' + mineForm() + '</div></div>' +
      '<div class="mscroll"><table class="mtable mhubs-t mc"><thead><tr><th class="cname">' + esc(t('mkt.hub')) + '</th>' +
      '<th class="cnum">' + esc(t('mkt.sell')) + '</th><th class="cnum">' + esc(t('mkt.buy')) + '</th><th class="cnum">' + esc(t('mkt.margin')) + '</th>' +
      '<th class="cnum">' + esc(t('mkt.avg7')) + '</th><th class="cnum">' + esc(t('mkt.vol30')) + '</th><th class="cnum">' + esc(t('mkt.sellVol')) + '</th><th class="cnum">' + esc(t('cf.title')) + '</th></tr></thead>' +
      '<tbody id="mhubrows"></tbody></table></div><p class="mcfwhy" id="mcfwhy"></p>' + qTip(t('mkt.deepNote'), t('q.deep')) +
      '<p class="mkt-src" id="mfeeNote" data-trade="0">' + esc(feeNote(false)) + '</p>' +
      (gReg ? '' : '<div class="msec-h" id="mtradeH"></div><div class="mhaul" id="mhaul"></div><div class="mscroll"><table class="mtable mtrade-t mc"><thead><tr><th class="cname">' + esc(t('mkt.sellTo')) + '</th>' +
        '<th class="cnum">' + esc(t('mkt.sell')) + '</th><th class="cnum">' + esc(t('mkt.viaSell')) + '</th><th class="cnum">' + esc(t('mkt.buy')) + '</th><th class="cnum">' + esc(t('mkt.viaBuy')) + '</th>' +
        '<th class="cnum">' + esc(t('haul.jumps')) + '</th><th class="cnum">' + esc(t('haul.perJump')) + '</th>' +
        '<th class="cnum">' + esc(t('mkt.vol30')) + '</th><th class="cnum">' + esc(t('cf.title')) + '</th></tr></thead><tbody id="mtrade"></tbody></table></div>' +
        '<p class="mkt-src" id="mfeeNote2">' + esc(feeNote(true)) + '</p>' + qTip(t('haul.note'), t('q.haul'))) +
      '<div class="mtabs" role="tablist"><button type="button" role="tab" data-tab="orders" aria-selected="' + (item.tab === 'orders') + '">' + esc(t('mkt.tabOrders')) + '</button>' +
      '<button type="button" role="tab" data-tab="history" aria-selected="' + (item.tab === 'history') + '">' + esc(t('mkt.tabHistory')) + '</button></div>' +
      '<div id="mtabbody" class="mtabbody"></div>' + srcNote();
    renderHubRows(); renderHaulCtl(); renderTrade(); renderTab(); renderLinks(k, tok);
    item.hubs.forEach(function (h) { itemBook(h, tok, 0); itemHist(h, tok, 0); });
  }
  // ---------- where an item leads: the pages of the other tabs that have something on it (data/lpstore.js) ----------
  function under(g, id) { for (; g >= 0; g = I.g[g][1]) if (I.g[g][0] === id) return true; return false; }
  // corporations whose loyalty store gives the item; a store's list holds each id less the one before it
  function lpCount(L, type) {
    var has = L.g.map(function (l) { var x = 0; return l.some(function (d) { x += d; return x === type; }); });
    return L.co.filter(function (c) { return has[c[2]]; }).length;
  }
  function renderLinks(k, tok) {
    if (!api.toPage || !api.links) return;
    api.links().then(function (L) {
      var box = $('mlinks'), type = I.t[k][0], g = I.t[k][1], l = [];
      if (tok !== st.token || !box) return;
      if (L.re.indexOf(I.g[g][0]) >= 0) l.push(['re', t('link.re')]);
      if (L.ore.indexOf(type) >= 0) l.push(['ore', t('link.ore')]);
      if (under(g, PI_GROUP) && !under(g, P0_GROUP)) l.push(['pi', t('link.pi')]);
      var n = lpCount(L, type);
      if (n) l.push(['lp', t('link.lp', n === 1 ? 1 : nf(n, 0))]);
      box.innerHTML = !l.length ? '' : '<span class="mlinks-h">' + esc(t('link.h')) + '</span>' + l.map(function (x) { return '<button type="button" class="link" data-act="page" data-page="' + x[0] + '">' + esc(x[1]) + '</button>'; }).join('');
    }).catch(function () { /* the item stands without them */ });
  }
  // a failure is kept only where nothing loaded before it, and asks again (later)
  function itemBook(h, tok, n) {
    Mkt.hubBook(h, item.id).then(function (bk) {
      if (tok !== st.token) return;
      item.books[h.key] = bk; renderHubRows(); renderTrade(); atSoon();
      if (h.key === itemHub().key && item.tab === 'orders') renderTab();
    }, function (e) {
      if (tok !== st.token) return;
      if (!bookOf(h.key)) { item.books[h.key] = e; renderHubRows(); renderTrade(); if (h.key === itemHub().key) renderTab(); }
      later('orders', n, tok, function (m) { itemBook(h, tok, m); });
    });
  }
  function itemHist(h, tok, n) {
    Mkt.historyAt(h, item.id).then(function (hist) {
      if (tok !== st.token) return;
      item.hists[h.key] = hist; renderHubRows(); renderTrade(); atSoon();
      if (h.key === itemHub().key && item.tab === 'history') renderTab();
    }, function (e) {
      if (tok !== st.token) return;
      if (!(item.hists[h.key] && !(item.hists[h.key] instanceof Error))) {
        item.hists[h.key] = e; renderHubRows(); renderTrade();
        if (h.key === itemHub().key && item.tab === 'history') renderTab();
      }
      later('history', n, tok, function (m) { itemHist(h, tok, m); });
    });
  }
  function bookOf(key) { var b = item && item.books[key]; return b && !(b instanceof Error) ? b : null; }
  function sumOf(key) { var h = item && item.hists[key]; return h && !(h instanceof Error) ? Mkt.summary(h) : null; }
  function histErr(key) { var h = item && item.hists[key]; return h instanceof Error ? h.message || 'error' : null; }
  // prices for a meaningful quantity (2% of a day's units, at least one; the raw top until history is in) and
  // confidence, through Mkt.quote as in the lists
  function quoteOf(key) { var b = bookOf(key); return b ? Mkt.quote(b.st, sumOf(key)) : null; }
  function deepOf(key) { var q = quoteOf(key); return q ? q.d : null; }
  function cfOf(key) {
    var q = quoteOf(key), h = item && item.hists[key];
    if (!q || !h) return null;
    return h instanceof Error ? { err: histErr(key) } : q.cf;
  }
  // a hub's 30-day volume: loading, failed (with the reason) or the figure (0 when ESI has no trades)
  function vol30Cell(key, sm) { return !item.hists[key] ? '…' : histErr(key) ? failDash(histErr(key)) : esc(qty(sm ? sm.vol30 : 0)); }
  function deepTag(d, side) {
    if (!d || !(side === 'sell' ? d.thinSell : d.thinBuy)) return '';
    var top = d.top[side], tq = d.top[side + 'Q'];
    return ' <span class="mdeep" title="' + esc(t('mkt.deepTip', nf(d.q, 0), fullIsk(top), nf(tq, 0))) + '">' + esc(t('mkt.deep')) + '</span>';
  }
  function avg7Cell(sm, loaded, err) {
    if (!loaded) return '<span class="mdim">…</span>';
    if (err) return failDash(err);
    if (!sm || sm.avg7 == null) return '<span class="mdim">–</span>';
    return '<span title="' + esc(t('mkt.avg7Tip', fullIsk(sm.avg7), fullIsk(sm.lo7), fullIsk(sm.hi7))) + '">' + esc(fullIsk(sm.avg7)) + '</span>';
  }
  function renderHubRows() {
    var body = $('mhubrows');
    if (!body || !item) return;
    var best = { sell: null, buy: null };
    item.hubs.forEach(function (h) {
      var d = deepOf(h.key);
      if (!d) return;
      if (d.sell != null && (best.sell == null || d.sell < best.sell)) best.sell = d.sell;
      if (d.buy != null && (best.buy == null || d.buy > best.buy)) best.buy = d.buy;
    });
    body.innerHTML = item.hubs.map(function (h) {
      var raw = item.books[h.key], b = bookOf(h.key), sm = sumOf(h.key), cur = h.key === itemHub().key, cells;
      if (!raw) cells = '<td class="cnum mdim" colspan="7">' + esc(t('mkt.loading')) + '</td>';
      else if (raw instanceof Error) cells = '<td class="cnum mfail" colspan="7">' + esc(t('mkt.fail', raw.message)) + '</td>';
      else {
        var d = deepOf(h.key), od = Mkt.odd(d, sm), margin = Mkt.oddMargin(od) ? null : Mkt.margin(d.sell, d.buy, feeAt(h.key));
        cells = '<td class="cnum">' + oddMark(d, sm, 'sell') + priceCell(d.sell, d.sell != null && d.sell === best.sell, 'mkt.lowest') + deepTag(d, 'sell') + '</td>' +
          '<td class="cnum">' + oddMark(d, sm, 'buy') + priceCell(d.buy, d.buy != null && d.buy === best.buy, 'mkt.highest') + deepTag(d, 'buy') + '</td>' +
          '<td class="cnum">' + esc(pctTxt(margin)) + '</td><td class="cnum">' + avg7Cell(sm, !!item.hists[h.key], histErr(h.key)) + '</td>' +
          '<td class="cnum">' + vol30Cell(h.key, sm) + '</td>' +
          '<td class="cnum">' + esc(qty(quoteOf(h.key).sellVol)) + '</td><td class="cnum">' + cfBadge(cfOf(h.key)) + '</td>';
      }
      return '<tr class="' + (cur ? 'cur' : '') + '"' + (h.station ? ' data-hub="' + h.key + '"' : '') + '><td class="cname"><span class="hubdot" aria-hidden="true"></span>' + esc(placeName(h)) + '</td>' + cells + '</tr>';
    }).join('');
    mcLabels(body);
    var cf = cfOf(itemHub().key), why = $('mcfwhy');
    if (why) why.textContent = !cf ? '' : cf.err ? t('mkt.fail', cf.err) + ' ' + t('cf.retry') :
      t('cf.line', placeName(itemHub()), t('cf.' + cf.level), cf.why.length ? cf.why.map(cfWhy).join(' · ') : t('cf.ok')) + ' ' + t('mkt.depth');
  }
  // buy at the chosen hub, sell at each other one
  function renderTrade() {
    var body = $('mtrade');
    if (!body || !item) return;
    var a = itemHub(), da = deepOf(a.key);
    $('mtradeH').textContent = t('mkt.tradeTitle', placeName(a), da && da.sell != null ? fullIsk(da.sell) : '…');
    body.innerHTML = item.hubs.filter(function (h) { return h.key !== a.key; }).map(function (h) {
      var db = deepOf(h.key), sm = sumOf(h.key), tr = da && db ? Mkt.hubTrade({ sell: da.sell }, { sell: db.sell, buy: db.buy }, feeAt(h.key)) : null;
      return '<tr><td class="cname">' + esc(placeName(h)) + '</td>' +
        '<td class="cnum">' + esc(db ? fullIsk(db.sell) : '…') + '</td><td class="cnum">' + gainHtml(tr && tr.viaSell) + '</td>' +
        '<td class="cnum">' + esc(db ? fullIsk(db.buy) : '…') + '</td><td class="cnum">' + gainHtml(tr && tr.viaBuy) + '</td>' +
        haulCells(a, h, db, sm) +
        '<td class="cnum">' + vol30Cell(h.key, sm) + '</td><td class="cnum">' + cfBadge(cfOf(h.key)) + '</td></tr>';
    }).join('');
    mcLabels(body);
  }
  // phones show a table with the class mc as cards: each figure carries its column's heading (data-l)
  function mcLabels(body) {
    var tb = body && body.closest('table'), hs = tb ? tb.querySelectorAll('thead th') : [];
    if (!hs.length) return;
    body.querySelectorAll('tr').forEach(function (tr) {
      var i = 0;
      Array.prototype.forEach.call(tr.children, function (td) {
        var th = hs[i];
        if (th && td.classList.contains('cnum') && !td.hasAttribute('colspan') && !td.dataset.l) td.dataset.l = th.textContent.trim();
        i += td.colSpan || 1;
      });
    });
  }
  // jumps for the chosen ship and route, and what one load earns per jump
  function haulCells(a, h, db, sm) {
    var ship = hauler(), rt = api.route ? api.route(a.system, h.system, haulKind(), ship.size, ship.ly || 0) : null;
    var jumps = rt ? '<span title="' + esc(t('haul.legs', rt.gates, rt.wh, rt.jf)) + '">' + esc(nf(rt.jumps, 0)) + '</span>' : '<span class="mdim">–</span>';
    var ab = bookOf(a.key), b = bookOf(h.key);
    if (!rt || !rt.jumps) return '<td class="cnum">' + jumps + '</td><td class="cnum"><span class="mdim">–</span></td>';
    if (!ab || !b || (haulCfg.sell === 'sell' && !item.hists[h.key])) return '<td class="cnum">' + jumps + '</td><td class="cnum"><span class="mdim">…</span></td>';
    // selling needs the day's volume: without history there is no load to price, not an unprofitable one
    if (haulCfg.sell === 'sell' && histErr(h.key)) return '<td class="cnum">' + jumps + '</td><td class="cnum">' + failDash(histErr(h.key)) + '</td>';
    var vol = +I.t[item.k][2] || 0, cap = vol > 0 ? Math.floor(ship.cargo / vol) : 1e12;
    // a sell order sells no higher than the usual daily high of the last week (a lone high ask is not a price)
    var price = db && db.sell != null ? (sm && sm.hi7 ? Math.min(db.sell, sm.hi7) : db.sell) : null;
    var hr = Mkt.haul(ab.st, b.st, feeAt(h.key), { cap: cap, mode: haulCfg.sell, price: price, daily: sm ? sm.vol30 : 0 });
    if (!hr.q) return '<td class="cnum">' + jumps + '</td><td class="cnum"><span class="mdim">' + esc(t('haul.none')) + '</span></td>';
    var used = vol > 0 ? hr.q * vol / ship.cargo * 100 : null, full = used == null ? null : used < 1 ? '<1' : Math.min(100, Math.round(used));
    return '<td class="cnum">' + jumps + '</td><td class="cnum"><b class="' + (hr.profit > 0 ? 'gain' : 'loss') + '">' + esc(isk(hr.profit / rt.jumps)) + '</b>' +
      '<div class="msub2">' + esc(t('haul.load', nf(hr.q, 0), isk(hr.profit), full == null ? '–' : full)) + '</div>' +
      (api.toPage ? '<button type="button" class="link" data-act="haulrep" data-to="' + h.key + '" data-q="' + hr.q + '">' + esc(t('util.haul')) + '</button>' : '') + '</td>';
  }
  function priceCell(v, best, label) {
    if (v == null) return '<span class="mdim">' + esc(t('mkt.noOrders')) + '</span>';
    return (best ? '<span class="mbest">' + esc(t(label)) + '</span> ' : '') + esc(fullIsk(v));
  }
  function tile(label, value, note) {
    return '<div class="mtile"><div class="mtile-l">' + esc(label) + '</div><div class="mtile-v">' + value + '</div>' + (note ? '<div class="mtile-n">' + esc(note) + '</div>' : '') + '</div>';
  }
  function renderTab() {
    var box = $('mtabbody');
    if (!box || !item) return;
    document.querySelectorAll('#mmain [data-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === item.tab)); });
    if (item.tab === 'history') {
      box.innerHTML = '<div class="mtiles" id="mtiles"></div>' +
        '<section class="mchart-box"><div class="mchart-head"><div class="mranges" role="group">' +
        [[30, 'mkt.range1m'], [90, 'mkt.range3m'], [365, 'mkt.range1y']].map(function (x) {
          return '<button type="button" class="mode" data-range="' + x[0] + '" aria-pressed="' + (st.range === x[0]) + '">' + esc(t(x[1])) + '</button>';
        }).join('') + '</div><span class="mchart-title" id="mctitle"></span></div>' +
        '<div class="mchart" id="mchart" tabindex="0"></div>' +
        '<details class="mdaily"><summary>' + esc(t('mkt.table')) + '</summary><div class="mscroll" id="mdaily"></div></details></section>';
      renderTiles(); renderItemChart();
      return;
    }
    renderOrders(box);
  }
  // Order book: buy orders on the left, sell orders on the right, best price on top of each side.
  // Bars: cumulative quantity from the best price, one scale for both sides. A row opens its details.
  var BOOK_ROWS = 10;
  function renderOrders(box) {
    var h = itemHub(), raw = item.books[h.key];
    var scope = '<div class="mscope" role="group">' + ['hub', 'all'].map(function (x) {
      return '<button type="button" class="mode" data-scope="' + x + '" aria-pressed="' + (item.scope === x) + '"' + (!h.station ? ' disabled' : '') + '>' + esc(t(x === 'hub' ? 'mkt.scopeHub' : 'mkt.scopeAll', placeName(h))) + '</button>';
    }).join('') + '</div>';
    if (!raw) { box.innerHTML = scope + '<p class="mnote">' + esc(t('mkt.loading')) + '</p>'; return; }
    if (raw instanceof Error) { box.innerHTML = scope + '<p class="mnote mfail">' + esc(t('mkt.fail', raw.message)) + '</p>'; return; }
    if (!sysReady) api.loadSysInfo().then(function () { sysReady = true; if (item && item.tab === 'orders') renderTab(); }, function () { sysReady = true; });
    var bk = item.scope === 'all' ? raw.all : raw.st, now = Date.now(), wide = item.scope === 'all' || !h.station;
    var exp = function (o) {
      var left = o.exp - now;
      if (!(left > 0)) return t('mkt.expired');
      var d = Math.floor(left / 864e5), hh = Math.floor(left % 864e5 / 36e5);
      return t('mkt.expIn', d, hh);
    };
    var where = function (o) { return api.locName(o.loc, o.sys); };
    var jumps = function (o) { var n = api.jumps(h.system, o.sys); return n == null ? '–' : n === 0 ? t('mkt.here') : String(n); };
    var range = function (o) {
      var r = o.range;
      return r === 'station' ? t('rg.station') : r === 'solarsystem' ? t('rg.system') : r === 'region' ? t('rg.region') : /^\d+$/.test(r) ? t('rg.jumps', r) : r;
    };
    var buys = bk.buys.slice(0, item.nB), sells = bk.sells.slice(0, item.nS), mine = {}, sso = mineSso();
    if (ordersGranted(sso) && mineGame == null) mineInitial();
    if (sso) (mineGame || []).forEach(function (o) { mine[o.order_id] = 1; });
    var cum = function (rows) { var c = 0; return rows.map(function (o) { c += o.q; return c; }); };
    var cb = cum(buys), cs = cum(sells), top = Math.max(cb[cb.length - 1] || 0, cs[cs.length - 1] || 0) || 1;
    var all = buys.concat(sells);
    var pw = Math.max(t('mkt.sell').length, t('mkt.buy').length, Math.max.apply(null, all.map(function (o) { return fullIsk(o.p).length; }).concat([1]))) + 1;
    var qw = Math.max(t('mkt.qty').length, Math.max.apply(null, all.map(function (o) { return nf(o.q, 0).length; }).concat([1]))) + 1;
    var side = function (rows, c, buy, total, shown) {
      var cls = buy ? 'bid' : 'ask', head = '<div class="mbook-h">' + esc(t(buy ? 'mkt.buyers' : 'mkt.sellers')) + ' <span>' + esc(t('mkt.nOrders', total)) + '</span></div>';
      if (!rows.length) return '<div class="mbook-side ' + cls + '">' + head + '<p class="mnote">' + esc(t('mkt.noOrders')) + '</p></div>';
      var cell = function (k, v) { return '<span class="bk-' + k + '">' + v + '</span>'; };
      var cols = function (loc, q, pr) { return buy ? loc + q + pr : pr + q + loc; };
      var lines = rows.map(function (o, i) {
        var own = !!mine[o.id], det = (own ? [t('mine.title')] : []).concat([where(o), t('mkt.jumps') + ' ' + jumps(o)]).concat(buy ? [t('mkt.range') + ' ' + range(o), t('mkt.minQty') + ' ' + nf(o.min, 0)] : []).concat([t('mkt.expires') + ' ' + exp(o)]);
        return '<div class="bk-row' + (own ? ' mine' : '') + '" data-act="bkrow" style="--w:' + (c[i] / top * 100).toFixed(1) + '%" title="' + esc(det.join(' · ')) + '">' +
          cols(cell('loc', mineLoc(own, wide ? esc(where(o)) : '', buy)), cell('qty', esc(nf(o.q, 0))), cell('price' + (i ? '' : ' best'), esc(fullIsk(o.p)))) +
          '<span class="bk-det">' + esc(det.join(' · ')) + '</span></div>';
      }).join('');
      var left = total - shown;
      return '<div class="mbook-side ' + cls + '">' + head +
        '<div class="bk-rows"><div class="bk-row bk-head">' + cols(cell('loc', wide ? esc(t('mkt.where')) : ''), cell('qty', esc(t('mkt.qty'))), cell('price', esc(t(buy ? 'mkt.buy' : 'mkt.sell')))) + '</div>' +
        lines + '</div>' +
        (left > 0 ? '<button type="button" class="link bk-more" data-act="' + (buy ? 'moreB' : 'moreS') + '">' + esc(t('mkt.moreN', nf(left, 0))) + '</button>' : '') + '</div>';
    };
    var spread = bk.sells.length && bk.buys.length ? bk.sells[0].p - bk.buys[0].p : null;
    box.innerHTML = scope +
      (spread != null ? '<div class="mbook-mid">' + esc(t('mkt.spread', fullIsk(spread), pctTxt(spread / bk.sells[0].p))) + '</div>' : '') +
      '<div class="mbook' + (wide ? ' wide' : '') + '" style="--pw:' + pw + 'ch;--qw:' + qw + 'ch">' +
      side(buys, cb, true, bk.buys.length, buys.length) + side(sells, cs, false, bk.sells.length, sells.length) + '</div>' +
      qTip(t('mkt.depthNote'), t('q.book'));
  }
  // the "mine" tag sits at the outer end of its side: left of the place on buys, right of it on sells
  function mineLoc(own, place, buy) {
    var tag = own ? '<b class="bk-mine">' + esc(t('mkt.mineTag')) + '</b>' : '';
    return buy ? tag + place : place + tag;
  }
  var sysReady = false;
  function renderTiles() {
    var box = $('mtiles');
    if (!box || !item) return;
    var h = itemHub(), d = deepOf(h.key), s = sumOf(h.key), err = histErr(h.key), hs = item.hists[h.key];
    var hv = function (f) { return err ? failDash(err) : s ? f(s) : hs ? '–' : '…'; };
    box.innerHTML =
      tile(t('mkt.sell') + ' · ' + placeName(h), d ? esc(fullIsk(d.sell)) + deepTag(d, 'sell') : '…') +
      tile(t('mkt.buy') + ' · ' + placeName(h), d ? esc(fullIsk(d.buy)) + deepTag(d, 'buy') : '…') +
      tile(t('mkt.avg30'), hv(function (x) { return esc(isk(x.avg30)); })) +
      tile(t('mkt.chg7'), hv(function (x) { return chgHtml(x.chg7); })) +
      tile(t('mkt.chg30'), hv(function (x) { return chgHtml(x.chg30); })) +
      tile(t('mkt.vol'), hv(function (x) { return esc(qty(x.vol30)); }), t('mkt.volNote30') + (s && s.idle >= 2 ? ' · ' + t('cf.stale', nf(s.idle, 0)) : ''));
  }
  function renderItemChart() {
    if (!item || !$('mchart')) return;
    document.querySelectorAll('#mmain [data-range]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.range === st.range)); });
    var h = itemHub(), hist = item.hists[h.key], box = $('mchart');
    $('mctitle').textContent = t('mkt.chartTitle', h.station ? api.regionName(h.region) : t('mkt.global'));
    if (!hist || hist instanceof Error) {
      $('mdaily').innerHTML = '';
      box.innerHTML = !hist ? '<p class="mnote">' + esc(t('mkt.loading')) + '</p>' : '<p class="mnote mfail">' + esc(t('mkt.fail', hist.message)) + '</p>';
      return;
    }
    var rows = rangeRows(hist), last = hist.length - 1;
    while (last >= 0 && !(hist[last][4] > 0)) last--;
    if (last >= 0) $('mctitle').textContent += ' · ' + t('mkt.traded', rows.length, st.range, day(hist[last][0], { year: 'numeric', month: 'short', day: 'numeric' }));
    chart(box, rows); renderDaily(rows.slice().reverse());
  }
  function rangeRows(hist) {
    if (!hist || !hist.length) return [];
    var end = Mkt.historyEnd(hist, Date.now());
    return hist.filter(function (r) { return r[0] > end - st.range && r[4] > 0; });
  }
  function renderDaily(rows) {
    var box = $('mdaily');
    if (!box || !item) return;
    if (!rows.length) { box.innerHTML = '<p class="mnote">' + esc(t('mkt.noHistory')) + '</p>'; return; }
    box.innerHTML = '<table class="mtable"><thead><tr><th class="cname">' + esc(t('mkt.date')) + '</th><th class="cnum">' + esc(t('mkt.avg')) + '</th><th class="cnum">' +
      esc(t('mkt.high')) + '</th><th class="cnum">' + esc(t('mkt.low')) + '</th><th class="cnum">' + esc(t('mkt.vol')) + '</th><th class="cnum">' + esc(t('mkt.orders')) + '</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td class="cname">' + esc(day(r[0], { year: 'numeric', month: 'short', day: 'numeric' })) + '</td><td class="cnum">' + esc(fullIsk(r[1])) + '</td><td class="cnum">' +
          esc(fullIsk(r[2])) + '</td><td class="cnum">' + esc(fullIsk(r[3])) + '</td><td class="cnum">' + esc(nf(r[4], 0)) + '</td><td class="cnum">' + esc(nf(r[5], 0)) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  // ---------- chart: daily average, high/low wash, volume below ----------
  function niceStep(span, n) {
    var raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m >= 5 ? 10 : m >= 2 ? 5 : m >= 1 ? 2 : 1) * p;
  }
  function ticks(lo, hi, n) {
    var s = niceStep(hi - lo, n), out = [];
    for (var v = Math.ceil(lo / s) * s; v <= hi + s * 1e-9; v += s) out.push(+v.toPrecision(12));
    return out;
  }
  var NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    Object.keys(attrs).forEach(function (a) { e.setAttribute(a, attrs[a]); });
    if (parent) parent.appendChild(e);
    return e;
  }
  function chart(box, rows) {
    box.innerHTML = '';
    if (!rows.length) { box.innerHTML = '<p class="mnote">' + esc(t('mkt.noHistory')) + '</p>'; return; }
    var W = Math.max(280, box.clientWidth || 600), PH = W < 520 ? 160 : 210, VH = 58, GAP = 18, ML = 60, MR = 14, MT = 10, MB = 24;
    var H = MT + PH + GAP + VH + MB, pw = W - ML - MR, n = rows.length, slot = pw / n;
    var avgs = rows.map(function (r) { return r[1]; });
    var aLo = Math.min.apply(null, avgs), aHi = Math.max.apply(null, avgs);
    // a stray trade far from the average would flatten the line: the band is clipped near the averages
    var clipLo = aLo / 1.6, clipHi = aHi * 1.6;
    var lo = Math.min.apply(null, rows.map(function (r) { return Math.max(clipLo, r[3]); }));
    var hi = Math.max.apply(null, rows.map(function (r) { return Math.min(clipHi, r[2]); }));
    if (!(hi > lo)) { hi = aHi * 1.01 + 1e-9; lo = aLo * 0.99; }
    var pad = (hi - lo) * 0.06; lo = Math.max(0, lo - pad); hi += pad;
    var yt = ticks(lo, hi, PH < 200 ? 3 : 4);
    lo = Math.min(lo, yt[0]); hi = Math.max(hi, yt[yt.length - 1]);
    var x = function (i) { return ML + slot * (i + 0.5); };
    var y = function (v) { return MT + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * PH; };
    var vMax = Math.max.apply(null, rows.map(function (r) { return r[4]; })) || 1;
    var vt = ticks(0, vMax, 2), vTop = Math.max(vMax, vt[vt.length - 1]);
    var VY0 = MT + PH + GAP, vy = function (v) { return VY0 + VH - v / vTop * VH; };

    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class: 'mchart-svg', role: 'img', 'aria-label': $('mctitle').textContent });
    // grid + y labels (price)
    yt.forEach(function (v) {
      el('line', { x1: ML, x2: W - MR, y1: y(v), y2: y(v), stroke: C.grid, 'stroke-width': 1 }, svg);
      var tx = el('text', { x: ML - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }, svg); tx.textContent = isk(v);
    });
    // volume grid: baseline + top tick
    el('line', { x1: ML, x2: W - MR, y1: VY0 + VH, y2: VY0 + VH, stroke: C.grid, 'stroke-width': 1 }, svg);
    var vTick = vt[vt.length - 1];
    if (vTick > 0) {
      el('line', { x1: ML, x2: W - MR, y1: vy(vTick), y2: vy(vTick), stroke: C.grid, 'stroke-width': 1 }, svg);
      var vtx = el('text', { x: ML - 8, y: vy(vTick) + 4, 'text-anchor': 'end', class: 'axis' }, svg); vtx.textContent = qty(vTick);
    }
    var vl = el('text', { x: ML, y: VY0 - 5, class: 'axis axis-title' }, svg); vl.textContent = t('mkt.volTitle');
    // high/low wash
    var top = rows.map(function (r, i) { return x(i).toFixed(1) + ',' + y(Math.min(clipHi, r[2])).toFixed(1); });
    var bot = rows.map(function (r, i) { return x(i).toFixed(1) + ',' + y(Math.max(clipLo, r[3])).toFixed(1); }).reverse();
    if (n > 1) el('polygon', { points: top.concat(bot).join(' '), fill: C.band, stroke: 'none' }, svg);
    // average line
    el('polyline', { points: rows.map(function (r, i) { return x(i).toFixed(1) + ',' + y(r[1]).toFixed(1); }).join(' '), fill: 'none', stroke: C.line,
      'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    var lastI = n - 1;
    el('circle', { cx: x(lastI), cy: y(rows[lastI][1]), r: 4, fill: C.line, stroke: C.surface, 'stroke-width': 2 }, svg);
    // volume columns: thin, 2px air between them while there is room
    var gap = slot >= 6 ? 2 : slot >= 3 ? 1 : 0, bw = Math.min(24, Math.max(1, slot - gap));
    var bars = rows.map(function (r, i) {
      var h = Math.max(r[4] > 0 ? 1 : 0, VY0 + VH - vy(r[4]));
      var rx = bw >= 8 ? 4 : 0, bx = x(i) - bw / 2, by = VY0 + VH - h;
      var d = rx && h > rx
        ? 'M' + bx + ',' + (VY0 + VH) + 'V' + (by + rx) + 'Q' + bx + ',' + by + ' ' + (bx + rx) + ',' + by + 'H' + (bx + bw - rx) + 'Q' + (bx + bw) + ',' + by + ' ' + (bx + bw) + ',' + (by + rx) + 'V' + (VY0 + VH) + 'Z'
        : 'M' + bx + ',' + (VY0 + VH) + 'V' + by + 'H' + (bx + bw) + 'V' + (VY0 + VH) + 'Z';
      return el('path', { d: d, fill: C.vol }, svg);
    });
    // x labels
    var want = Math.max(2, Math.min(6, Math.floor(pw / 90))), stepI = Math.max(1, Math.round((n - 1) / (want - 1)));
    for (var i = 0; i < n; i += stepI) {
      if (n - 1 - i < stepI / 2 && i !== n - 1) continue;
      var lx = el('text', { x: x(i), y: H - 6, 'text-anchor': 'middle', class: 'axis' }, svg);
      lx.textContent = day(rows[i][0], st.range > 120 ? { year: '2-digit', month: 'short' } : { month: 'short', day: 'numeric' });
    }
    if ((n - 1) % stepI) {
      var lz = el('text', { x: x(n - 1), y: H - 6, 'text-anchor': 'end', class: 'axis' }, svg);
      lz.textContent = day(rows[n - 1][0], { month: 'short', day: 'numeric' });
    }
    // hover: crosshair across both plots, a dot on the line, the day's numbers in a tooltip
    var cross = el('line', { x1: 0, x2: 0, y1: MT, y2: VY0 + VH, stroke: C.cross, 'stroke-width': 1, visibility: 'hidden' }, svg);
    var dot = el('circle', { r: 4, fill: C.line, stroke: C.surface, 'stroke-width': 2, visibility: 'hidden' }, svg);
    var hit = el('rect', { x: ML, y: MT, width: pw, height: VY0 + VH - MT, fill: 'transparent' }, svg);
    box.appendChild(svg);
    var tip = document.createElement('div');
    tip.className = 'mtip'; tip.hidden = true;
    box.appendChild(tip);
    var head = document.createElement('div');
    head.className = 'mchart-last';
    head.textContent = t('mkt.last', fullIsk(rows[lastI][1]));
    box.insertBefore(head, svg);
    var cur = -1;
    function show(i) {
      if (i < 0 || i >= n) return;
      if (cur >= 0 && bars[cur]) bars[cur].setAttribute('fill', C.vol);
      cur = i;
      var r = rows[i], cx = x(i);
      cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', cx); dot.setAttribute('cy', y(r[1])); dot.setAttribute('visibility', 'visible');
      bars[i].setAttribute('fill', C.volOn);
      tip.textContent = '';
      var line = function (value, label, cls) {
        var d = document.createElement('div'); d.className = 'mtip-row' + (cls ? ' ' + cls : '');
        var b = document.createElement('b'); b.textContent = value; d.appendChild(b);
        if (label) { var s = document.createElement('span'); s.textContent = label; d.appendChild(s); }
        tip.appendChild(d);
      };
      line(day(r[0], { year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' }), '', 'mtip-date');
      line(fullIsk(r[1]), t('mkt.avg'));
      line(fullIsk(r[2]) + ' / ' + fullIsk(r[3]), t('mkt.high') + ' / ' + t('mkt.low'));
      line(nf(r[4], 0), t('mkt.volTitle'));
      line(nf(r[5], 0), t('mkt.orders'));
      tip.hidden = false;
      var bw2 = box.clientWidth, tw = tip.offsetWidth, left = cx + 14;
      if (left + tw > bw2 - 4) left = cx - tw - 14;
      tip.style.left = Math.max(4, left) + 'px';
      tip.style.top = (svg.getBoundingClientRect().top - box.getBoundingClientRect().top + MT + 6) + 'px';
    }
    function hide() {
      if (cur >= 0 && bars[cur]) bars[cur].setAttribute('fill', C.vol);
      cur = -1; cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip.hidden = true;
    }
    function at(ev) {
      var rect = svg.getBoundingClientRect();
      return Math.max(0, Math.min(n - 1, Math.floor((ev.clientX - rect.left - ML) / slot)));
    }
    hit.addEventListener('pointermove', function (ev) { show(at(ev)); });
    hit.addEventListener('pointerdown', function (ev) { show(at(ev)); });
    hit.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') hide(); });
    box.onkeydown = function (ev) {
      if (ev.key === 'ArrowLeft') { show(cur < 0 ? n - 1 : Math.max(0, cur - 1)); ev.preventDefault(); }
      else if (ev.key === 'ArrowRight') { show(cur < 0 ? n - 1 : Math.min(n - 1, cur + 1)); ev.preventDefault(); }
      else if (ev.key === 'Escape') hide();
    };
    box.onblur = hide;
  }

  // ---------- public ----------
  var inited = false, shown = false, ro = null;
  function init(a) {
    api = a;
    var saved = api.load('mkt', {}) || {};
    if (saved.hub && Mkt.HUBS.some(function (h) { return h.key === saved.hub; })) st.hub = saved.hub;
    if ([30, 90, 365].indexOf(saved.range) >= 0) st.range = saved.range;
    st.cmp = Mkt.HUBS.some(function (h) { return h.key === saved.cmp; }) ? saved.cmp : '';
    st.tab = saved.tab === 'history' ? 'history' : 'orders';
    st.scope = saved.scope === 'all' ? 'all' : 'hub';
    st.saved = saved.page || null;
    feeCfg = loadFees();
    loadHaul();
    var quote = api.load('plexBid', null);
    if (quote && Number.isFinite(quote.price) && quote.price > 0 && Number.isFinite(quote.at) && quote.at > 0 && quote.at <= Date.now()) {
      vaultQuote = quote; vaultFailed = true;
    }
    setInterval(function () { vaultTick(false); }, 60000);
    document.addEventListener('visibilitychange', function () { vaultTick(false); });
    if (window.addEventListener) window.addEventListener('storage', function (e) {
      if (vaultActive() && e.key && e.key.indexOf('wcmap:plexVault:') === 0) { vaultTick(false); asRepaint(); }
    });
    var av = api.load('asVal', 'avg');
    asF.val = av === 'buy' || av === 'sell' ? av : 'avg';
    // net worth days move from wcmap:asHist (120 days) to the ledger, which keeps them for years
    if (Led) Led.ready().then(function () { return Led.adoptNw(api.load('asHist', [])); }).then(function () {
      nwOk = true;
      if (shown && st.page && st.page.board === 'assets' && asSum) paintAssets();
    }, function () { /* the 120 days of wcmap:asHist stay in use */ });
    setTimeout(mineTick, 5000);
    setInterval(mineTick, MINE_MS);
    if (api.sso) asIds = asKey();
    if (api.sso && window.WCSSO) window.WCSSO.on(function () {
      // Let mineFetch clear the old list so the order book can detect a loss of access.
      mineTick(); feeSkills(); renderFeeSk();
      if (shown && st.page && st.page.board === 'mine') renderMine();
      // characters and the scopes they granted: logging in again with the asset scopes counts as a change
      var ids = asKey();
      if (ids === asIds) return;   // a token refresh in another tab
      if (vaultDialog) vaultDialog.close();
      asIds = ids; asSum = wlSum = wlView = ctSum = ledFor = ledGot = null;
      asJita = asJitaRun = asViewGot = asFarGot = null;
      seenX = {}; ctItems = {}; ctOpen = {}; wlF.type = wlF.day = 0;
      if (st.page && (st.page.board === 'assets' || st.page.board === 'wallet' || st.page.board === 'contracts')) {
        if (!shown) { st.token++; if ($('mmain')) $('mmain').innerHTML = ''; }
        else if (asOk()) renderPage(); else openBoard('heat');
      }
      if (shown) renderNav();
    });
    setTimeout(feeSkills, 5000);
    var hs = api.load('mktHeat', null);
    heatSpan = hs && hs.span === 7 ? 7 : 1;
    setInterval(heatTick, 10 * 60000);
    document.addEventListener('visibilitychange', heatTick);
    // a missing item icon hides itself (no inline handler: the page's CSP allows no inline script)
    document.addEventListener('error', function (e) {
      var el = e.target;
      // SKINs and some other types have no icon: a plain box of the same size, so the rows stay lined up (UI review 3.14.0)
      if (el && el.tagName === 'IMG' && el.classList.contains('micon') && !el.classList.contains('miss')) { el.classList.add('miss'); el.src = MISS_ICON; }
    }, true);
  }
  function show() {
    shown = true;
    if (!inited) {
      inited = true; skeleton();
      if (window.ResizeObserver) {
        var lastW = 0;
        ro = new ResizeObserver(function () {
          var ow = $('ovw');
          if (shown && ow && heat && !heatTable && st.page && st.page.board === 'heat' && ow.firstChild && ow.firstChild.className === 'ov' &&
            ovN(ow.clientWidth) !== ovCount) { ow.innerHTML = ovCols(); drawHeat(); }
          var hb = $('hm');
          if (shown && hb && heat && !heatTable && st.page && st.page.board === 'heat' &&
            (Math.abs(hb.clientWidth - heatW) > 8 || Math.abs($('mmain').clientHeight - heatMainH) > 8)) drawHeat();
          var b = $('mchart'), hh = item && item.hists[itemHub().key]; if (!b || !hh || hh instanceof Error || !shown) return;
          if (Math.abs(b.clientWidth - lastW) > 8) { lastW = b.clientWidth; chart(b, rangeRows(hh)); }
        });
        ro.observe($('mkt'));
      }
    }
    applyText(); renderHubs();
    $('mmain').hidden = false; $('mktAp').hidden = true;
    $('mmain').innerHTML = '<p class="mnote">' + esc(t('mkt.loading')) + '</p>';
    return ensureData().then(function () {
      if (st.saved !== undefined) { st.page = restorePage(st.saved); delete st.saved; }
      renderNav(); renderPage();
    }, dataFailed);
  }
  function dataFailed(e) {
    var main = $('mmain');
    main.innerHTML = '<p class="mnote mfail" role="alert">' + esc(t('mkt.fail', e.message)) + '</p>' +
      '<button type="button" class="mbtn">' + esc(t('room.retry')) + '</button>';
    main.querySelector('button').addEventListener('click', show);
  }
  function hide() { shown = false; if (vaultDialog) vaultDialog.close(); }
  function applyText() {
    var q = $('mq');
    if (!q) return;
    q.placeholder = t('mkt.searchPh');
    q.previousElementSibling.textContent = t('mkt.searchPh');
    renderFeeSum();
    if ($('mfee') && $('mfee').open) renderFeePanel();
  }
  function setLang() {
    if (!inited) return;
    applyText();
    if (!shown) { searchIdx = null; return; }
    show();
  }
  function reload() { if (inited) { feeCfg = loadFees(); loadHaul(); markNav(); setLang(); } }   // the sync wrote fees, hauling or lists
  function setTheme() {
    applyTheme();
    if (inited && shown) show();
  }
  window.WCMktView = { economy: economy, vaultAt: function () { return vaultQuote && vaultQuote.at; }, init: init, show: show, hide: hide, setLang: setLang, setTheme: setTheme, pageKey: pageKey, goPage: goPage, openAssets: openAssets, reload: reload };
})();
