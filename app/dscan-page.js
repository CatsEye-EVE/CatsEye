/* Cat's Eye D-scan page: catseye-eve.github.io/d/, for players who only need the d-scan and local reader and keep it
   as a bookmark. The root site's d/index.html loads net.js, intelmodel.js, util.js and this file from /CatsEye/app/
   (d/boot.js there; it opens the full app instead when this page cannot start). The page is the d-scan card of
   the utilities page (WCUtil.initDscan) with a header and the fan notice. A copied d-scan link is
   catseye-eve.github.io/d/#<token>, a local list /d/#lc=<token>. Local lists are looked up on this page too
   (app/localintel.js, loaded with the first list; owner, 2026-12-21: no jump to the full app for local), and the two
   combat analyses run here too, with the EVE login (app/dscan-fight.js; owner, 2026-12-22).
   Settings live in the same localStorage (wcmap:*) as the full app: one origin, so the language, the
   auto-read box and the d-scan view are shared.
   appraisal.html, gank.html, wormholes.html and pi.html beside map.html are the same kind of page for one tool each:
   their <div id="dp" data-tool="ap|gank|wh|pi"> names the tool, and this file starts it by itself. */
(function () {
  'use strict';
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'], LI = {};
  LANGS.forEach(function (l, i) { LI[l] = i; });
  var TZ_OFF = { ko: 540, ja: 540 };   // KST and JST; EVE time (UTC) for the rest, as app/map.js
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
  var ESI = 'https://esi.evetech.net', ESI_DATE = '?compatibility_date=2026-11-19';   // as app/map.js
  // the app's folder (/CatsEye/ on the site), from this script's own address
  var me = document.currentScript && document.currentScript.src || '';
  var BASE = new URL(me ? me.replace(/app\/dscan-page\.js(\?.*)?$/, '') : '/CatsEye/', location.href).href;
  var PAGE = location.origin + location.pathname;
  // the text this page adds, in English, for the minutes a cached i18n file may be older than this script
  var OWN = { 'dp.name': 'D-scan & local', 'dp.full': "Open full Cat's Eye",
    'util.ap': 'Appraisal', 'util.gank': 'Gank risk calculator', 'util.whReference': 'Wormhole reference', 'util.pi': 'PI profit' };
  // what each page runs: its name, how the card is made, and the module whose texts change with the language
  var TOOLS = {
    ds: { name: 'dp.name', mod: 'WCUtil', guide: 'dscan', make: function (box) { window.WCUtil.initDscan(api, box); } },
    ap: { name: 'util.ap', mod: 'WCAppraisal', guide: 'item-appraisal', make: function (box) { window.WCAppraisal.init(api, box); window.WCAppraisal.show(); } },
    gank: { name: 'util.gank', mod: 'WCGank', guide: 'gank-calculator', make: function (box) { window.WCGank.mount(box, api); window.WCGank.show(); } },
    wh: { name: 'util.whReference', mod: 'WCWhRef', guide: 'wormhole-sites', make: function (box) { window.WCWhRef.mount(box, api); window.WCWhRef.show(); } },
    pi: { name: 'util.pi', mod: 'WCPI', guide: 'pi-calculator', make: function (box) { window.WCPI.init(api, box); window.WCPI.show(); } }
  }, tool = TOOLS.ds;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(key, def) { try { var v = localStorage.getItem('wcmap:' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function save(key, v) { try { localStorage.setItem('wcmap:' + key, JSON.stringify(v)); } catch (e) { /* storage may be blocked */ } }

  // saved pick, else the browser's language if we have it, else English (as map.html)
  function firstLang() {
    var s = load('lang', null), b = (navigator.language || 'en').toLowerCase().slice(0, 2);
    return LI[s] != null ? s : LI[b] != null ? b : 'en';
  }
  var lang = firstLang(), nameLang = load('nameLang', '');   // '' follows the page's language, as map.js nl()
  if (LI[nameLang] == null) nameLang = '';

  function TX() { return window.WCText || {}; }
  function t(key) {
    var T = TX(), row = arguments[1] === 1 && T[key + '1'] || T[key];   // "<key>1" is the singular form where a language has one
    var s = row ? (row[LI[lang]] || row[1] || row[0]) : OWN[key] || key;
    var args = arguments;
    return String(s).replace(/\{(\d)\}/g, function (_, n) { var v = args[+n + 1]; return v == null ? '' : v; });
  }
  var NUMF = {};
  function num(n) { var l = LOCALE[lang] || 'en-US'; return (NUMF[l] || (NUMF[l] = new Intl.NumberFormat(l))).format(Number(n)); }
  function when(ms) {   // "11/29 18:41" in the language's time zone
    var d = new Date(+ms + (TZ_OFF[lang] || 0) * 60000);
    if (isNaN(d)) return '';
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  }
  function ago(ms) {
    var m = Math.max(0, Math.floor(Date.now() / 60000) - Math.floor(ms / 60000));
    return m < 1 ? t('gc.now') : m < 60 ? t('ago.m', m) : t('ago.h', Math.floor(m / 60));
  }
  var loading = {};   // one load per file, whoever asks
  function loadScript(src) {
    if (!loading[src]) { loading[src] = fetchScript(src); loading[src].catch(function () { delete loading[src]; }); }
    return loading[src];
  }
  function fetchScript(src) {
    return new Promise(function (ok, no) {
      var el = document.createElement('script');
      var v = window.WC_HASH && window.WC_HASH[src];   // the web build's content tag (pages.yml)
      el.src = /^(https?:)?\//.test(src) ? src : BASE + src + (v ? '?v=' + v : '');
      el.onload = function () { ok(); }; el.onerror = function () { no(new Error(src)); };
      document.head.appendChild(el);
    });
  }
  function copyLink(btn, url) {
    if (!url) return;
    var label = t('linkCopy');
    var done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = label; }, 1500); };
    var fallback = function () { window.prompt(label, url); };
    try { navigator.clipboard.writeText(url).then(done, fallback); } catch (e) { fallback(); }
  }
  // English names of type ids for short d-scan links, as app/map.js (POST /universe/names, one retry after a 5xx)
  function typeNames(ids, again) {
    return window.WCNet.fetch(ESI + '/universe/names' + ESI_DATE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ids) })
      .then(function (r) {
        if (r.status >= 500 && !again) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return typeNames(ids, true); });
        if (!r.ok) throw new Error('ESI ' + r.status);
        return r.json();
      }).then(function (r) {
        var o = {};
        (Array.isArray(r) ? r : []).forEach(function (x) { if (x && x.category === 'inventory_type') o[x.id] = x.name; });
        return o;
      });
  }

  // the text of a language: the site's one-language file (tools/split_i18n.js), else the whole app/i18n.js
  function hasLang(l) { var r = TX()['util.dscan']; return !!(r && r[LI[l]]); }
  function textFor(l) {
    if (hasLang(l)) return Promise.resolve();
    return loadScript('app/i18n-' + l + '.js').then(function () { if (!hasLang(l)) throw new Error('i18n ' + l); })
      .catch(function () { return loadScript('app/i18n.js'); });
  }

  // a local list, looked up and shown here; the module comes with the first list
  var local = null, lcJob = 0, lcWait = false;
  function lcOut() {
    var el = $('dsLocal');
    if (el && !$('dsLocalOut')) el.innerHTML = '<div id="dsLocalOut"></div>';
    return $('dsLocalOut');
  }
  function runLocal(names, from) {
    var job = ++lcJob;
    if (local) { local.run(names, from); return; }
    lcWait = true;
    lcOut().innerHTML = '<p class="note">' + esc(t('loadingShort')) + '</p>';
    (window.WCLocalIntel ? Promise.resolve() : loadScript('app/localintel.js')).then(function () {
      lcWait = false;
      if (!local) { local = window.WCLocalIntel.view(api, window.WCNet, BASE); local.mount(lcOut()); }
      if (job === lcJob) local.run(names, from);
    }, function () { lcWait = false; if (job === lcJob) lcOut().innerHTML = '<p class="note">' + esc(t('intel.err', 'localintel.js')) + '</p>'; });
  }
  // the logged-in characters of the full app, which keeps them in this same browser (app/sso.js): names only
  function mine() { if (window.WCSSO) return window.WCSSO.chars().map(function (c) { return c.name; }); var v = load('sso', null); return ((v && v.chars) || []).map(function (c) { return String((c && c.name) || ''); }).filter(Boolean); }
  // zKillboard: one queue for everything on the page. stop false: that one record is not there, the rest go on (as zkApi in app/map.js)
  function queue() { return zkq || (zkq = window.WCLocalIntel.zkQueue(window.WCNet.fetch, 1000)); }
  // what app/opfit.js and the analyses ask for: zKillboard and public ESI
  var zkq = null, ESI_TYPE = 'https://esi.evetech.net/latest/universe/types/';
  function fitApi() {
    var type = function (id, q) { return window.WCNet.publicJson(ESI_TYPE + (+id) + '/?datasource=tranquility' + q); };
    return { t: t, lang: api.lang, nameLang: api.nameLang, load: load, save: save, loadScript: loadScript, mine: mine,
      zk: function (url) {
        return (window.WCLocalIntel ? Promise.resolve() : loadScript('app/localintel.js')).then(function () {
          return queue()(url.replace('https://zkillboard.com/api/', ''));
        }).catch(function (e) { if (e && e.none) e.stop = false; throw e; });
      },
      esiPost: function (path, body) {
        return window.WCNet.fetch(ESI + path + ESI_DATE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) { var e = new Error('ESI ' + r.status); e.status = r.status; throw e; } return r.json(); });
      },
      typeName: function (id, l) { return type(id, '&language=' + l).then(function (x) { return x && x.name; }); },
      typeSlots: function (id) { return type(id, '').then(window.WCFit.slotsOf); } };
  }
  function clearLocal() { lcJob++; if (local) local.clear(); else if ($('dsLocalOut')) $('dsLocalOut').innerHTML = ''; }

  // the two analyses (app/dscan-fight.js) with the EVE login: read with the first use of either, and when a login comes back
  var fight = null, fightJob = null;
  function fights() {
    if (!fightJob) fightJob = (window.WCSSO ? Promise.resolve() : loadScript('app/sso.js')).then(function () { return window.WCDscanFight || loadScript('app/dscan-fight.js'); }).then(function () {
      return window.WCDscanFight.start(api, window.WCNet, BASE);
    }).then(function (f) {
      fight = f; f.setLang();
      if (f.back) { openHash(); window.WCUtil.putBack(); }   // the link the login left from is in the address again
      return f;
    });
    fightJob.catch(function () { fightJob = null; });
    return fightJob;
  }

  var api = {
    t: t, lang: function () { return lang; }, nameLang: function () { return nameLang || lang; },   // as in the full app: '' follows the page's language
    num: num, load: load, save: save, loadScript: loadScript,
    typeNames: typeNames, canLocal: function () { return true; }, runLocal: runLocal, clearLocal: clearLocal, localBusy: function () { return lcWait || !!(local && local.busy()); },
    fit: fitApi, queue: queue, mine: mine,
    esiGet: function (path, fresh) { return window.WCNet.publicJson(ESI + path + ESI_DATE, fresh); },
    opi: function (el) { return fights().then(function (f) { return f.opi(el); }); }, threat: function () { return fights().then(function (f) { return f.ctx; }); }, analyse: function (g) { window.WCUtil.analyse(g); },
    localDone: function (r) { window.WCUtil.localReady(r); },   // app/localintel.js: a list has been looked up (null: cleared, or a new one asked for)
    openCardApp: function (tok) { location.href = BASE + '#ap=' + tok; },
    itemUrl: function (type) { return BASE + '#mkt=' + (+type); },   // an item's page in the full app's market
    shareBase: function () { return PAGE; }, copyLink: copyLink, when: when, ago: ago, cards: [],
    // a page's own links open here again as the bare token, a local list on the d-scan page as #lc=; the rest in the full app
    linkFor: function (kind, tok) { return TOOLS[kind] === tool ? PAGE + '#' + tok : (kind === 'lc' && tool === TOOLS.ds ? PAGE : BASE) + '#' + kind + '=' + tok; }
  };

  function chrome() {
    var root = $('dp');
    root.innerHTML = '<header class="dp-bar"><a class="dp-brand" id="dpBrand" href="' + esc(BASE) + '"><img class="brand-mark" src="' + esc(BASE + 'app/mark.png') + '" alt="" width="38" height="26">' +
      '<span class="brand-name">Cat\'s Eye</span></a><h1 class="dp-sub" id="dpSub"></h1>' +
      '<div class="dp-end"><a class="mbtn" id="dpFull" href="' + esc(BASE) + '"></a><div class="lang-box"><label class="lang-pick" for="dpLang">' +
      '<svg class="lang-ico" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M1.5 8h13M8 1.5c2 2 2.8 4.2 2.8 6.5S10 12.5 8 14.5M8 1.5C6 3.5 5.2 5.7 5.2 8s.8 4.5 2.8 6.5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>' +
      '<span class="sr">Language</span></label><select id="dpLang" class="lang"></select></div></div></header>' +
      '<main class="dp-main"><div id="dpCard"></div></main>' +
      '<footer class="dp-foot"><p><a id="dpGuide" target="_blank" rel="noopener"></a></p><p><span id="dpFan"></span> <a id="dpAbout" href="' + esc(BASE + 'about.html') + '"></a></p>' +
      '<p>EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide. All other trademarks are the property of their respective owners. ' +
      'EVE Online, the EVE logo, EVE and all associated logos and designs are the intellectual property of CCP hf.</p></footer>';
    var sel = $('dpLang'), names = TX().langName || [];
    sel.innerHTML = LANGS.map(function (l, i) { return '<option value="' + l + '">' + esc(names[i] || l) + '</option>'; }).join('');
    sel.addEventListener('change', function () {
      var l = sel.value;
      textFor(l).then(function () {
        if (sel.value !== l) return;
        lang = l; save('lang', l); setLang();
      }, function () { if (sel.value === l) sel.value = lang; });
    });
  }
  function setLang() {
    document.documentElement.lang = lang;
    // the name a bookmark and a search result get: the page's own, not the full app's, and the game it is for
    document.title = t(tool.name) + (lang === 'ko' ? ' | 이브 온라인' : ' | EVE Online') + " · Cat's Eye";
    $('dpLang').value = lang;
    $('dpSub').textContent = t(tool.name);
    $('dpFull').textContent = t('dp.full');
    $('dpFan').textContent = t('fan');
    $('dpGuide').href = BASE + 'tools/' + tool.guide + '/' + (lang === 'en' ? '' : lang + '/');
    $('dpGuide').textContent = t((TX()['site.guide'] || [])[LI[lang]] ? 'site.guide' : 'help.guide');
    $('dpAbout').textContent = t('aboutLink');
    if (local) local.render();
    if (fight) fight.setLang();
    window[tool.mod].setLang();
  }

  // #<token> (this page's links), #ds=<token> or #lc=<token> (the full app's), #op=<token> a shared analysis
  function openHash() {
    if (tool === TOOLS.ap) {
      var a = /^#(?:ap=)?([zj][A-Za-z0-9_-]{4,})$/.exec(location.hash);
      if (a) window.WCAppraisal.open(a[1]);
      return;
    }
    if (tool !== TOOLS.ds) return;
    if (location.hash === '#opi') { window.WCUtil.go('opi'); return; }
    var m = /^#(?:(ds|lc|op)=)?([zjb][A-Za-z0-9_-]{4,})$/.exec(location.hash), o = m ? null : window.WCUtil.findLink('/d/' + location.hash);
    if (o) window.WCUtil.openLink(o.kind, o.token);   // six characters: an analysis kept on the server
    if (m) window.WCUtil.openLink(m[1] || 'ds', m[2]);
  }

  function start() {
    chrome();
    tool.make($('dpCard'));
    setLang();
    openHash();
    window.addEventListener('hashchange', openHash);
    var box = $('dpCard').querySelector('textarea');
    if (!location.hash && box) box.focus({ preventScroll: true });
    if (tool === TOOLS.ds && /[?&]state=/.test(location.search)) {   // back from the EVE login, to the tab it was asked for on
      var from = ''; try { from = sessionStorage.getItem('wcmap:opiBack'); } catch (e) { /* storage off */ }
      if (from) window.WCUtil.go('opi'); else fights().catch(function () { /* the button is still there */ });
    }
  }

  window.WCDscanPage = { start: function (kind) { tool = TOOLS[kind] || TOOLS.ds; return textFor(lang).catch(function () { lang = 'en'; return textFor('en'); }).then(start); }, api: api };
  var host = document.getElementById && $('dp');
  // a page that names its tool starts by itself; when it cannot, the full app opens with the same link
  if (host && host.dataset.tool) window.WCDscanPage.start(host.dataset.tool).catch(function () {
    location.replace(BASE + (host.dataset.tool === 'ap' && location.hash ? '#ap=' + location.hash.replace(/^#(ap=)?/, '') : '#utab-' + host.dataset.tool));
  });
})();
