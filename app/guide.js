/* Guide page (guide.html): loads app/guide-<lang>.js and renders it. Text per language:
   {title, sub, open, toc, ex, tip, lang, sections: [{id, h, p: [..], steps: [..], list: [..], img: [key, ..],
   ex, tip, qa: [[q, a], ..]}]}. Pictures: assets/guide/<key>-ko.webp for Korean, -en.webp for the rest.
   The web build writes guide-<lang>.html with the text already in place (<html data-guide="<lang>">,
   tools/guide_pages.js); those pages skip the load and switch language by address. */
(function () {
  'use strict';
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
  var NAMES = { ko: '한국어', en: 'English', ru: 'Русский', ja: '日本語', de: 'Deutsch', es: 'Español', fr: 'Français' };
  var loading = {};

  function $(id) { return document.getElementById(id); }
  function load(key, def) { try { var v = localStorage.getItem('wcmap:' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function save(key, v) { try { localStorage.setItem('wcmap:' + key, JSON.stringify(v)); } catch (e) { /* storage may be blocked */ } }
  function staticLang() { var l = document.documentElement.getAttribute('data-guide'); return LANGS.indexOf(l) >= 0 ? l : ''; }
  function pickLang() {
    if (staticLang()) return staticLang();
    var q = /[?&]lang=([a-z]{2})/.exec(location.search), l = q && q[1];
    if (LANGS.indexOf(l) >= 0) return l;
    l = load('lang', null);
    if (LANGS.indexOf(l) >= 0) return l;
    l = (navigator.language || 'en').toLowerCase().slice(0, 2);
    return LANGS.indexOf(l) >= 0 ? l : 'en';
  }
  function script(src) {
    return loading[src] = loading[src] || new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = function () { no(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  // shown size of each picture (natural size, phone shots scaled to the 700 px max-height) so the page keeps its
  // layout while pictures load; test/guide.test.js checks it against the files
  var PIC_SIZE = { kills: [380, 589], route: [380, 700], system: [380, 589], phone: [315, 700], compact: [315, 700] }, PIC_DEF = [1280, 720];
  function pic(key, lang, alt) {
    var src = 'assets/guide/' + key + '-' + (lang === 'ko' ? 'ko' : 'en') + '.webp', wh = PIC_SIZE[key] || PIC_DEF;
    return '<a class="g-pic" href="' + src + '" target="_blank" rel="noopener"><img src="' + src + '" alt="' + alt + '" width="' + wh[0] + '" height="' + wh[1] + '" loading="lazy" decoding="async"></a>';
  }
  // jump to the address's section; once more after the page has loaded unless the reader has scrolled meanwhile
  var moved = false;
  function toHash() {
    var t = location.hash && document.getElementById(location.hash.slice(1));
    if (t && !moved) t.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  function watchHash() {
    ['wheel', 'touchmove', 'keydown', 'mousedown'].forEach(function (k) { addEventListener(k, function () { moved = true; }, { once: true, passive: true }); });
    addEventListener('hashchange', function () { moved = false; });
    // a contents link scrolls past sections that have no layout yet (guide.html, content-visibility), and their real
    // heights would move its target on the way: lay the whole guide out first, and set the last few pixels right once
    // the letters of a section shown for the first time are in
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'), to = a && document.getElementById(a.getAttribute('href').slice(1));
      if (!to) return;
      $('gDoc').classList.add('g-all');
      var left = false, go = function () { left = true; };
      ['wheel', 'touchmove', 'keydown'].forEach(function (k) { addEventListener(k, go, { once: true, passive: true }); });
      addEventListener('scrollend', function () { if (!left) to.scrollIntoView({ behavior: 'instant', block: 'start' }); }, { once: true });
    }, true);
    if (document.readyState === 'complete') setTimeout(toHash, 0); else addEventListener('load', function () { toHash(); });
  }
  function section(s, G, lang) {
    var h = '<section class="g-sec" id="' + s.id + '"><h2>' + s.h + '</h2>';
    (s.p || []).forEach(function (x) { h += '<p>' + x + '</p>'; });
    if (s.steps) h += '<ol class="g-steps">' + s.steps.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>';
    if (s.list) h += '<ul class="g-list">' + s.list.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    if (s.ex) h += '<div class="g-box g-ex"><b>' + G.ex + '</b><p>' + s.ex + '</p></div>';
    if (s.img) h += '<div class="g-pics">' + s.img.map(function (k) { return pic(k, lang, s.h); }).join('') + '</div>';
    if (s.tip) h += '<div class="g-box g-tip"><b>' + G.tip + '</b><p>' + s.tip + '</p></div>';
    if (s.qa) h += '<dl class="g-qa">' + s.qa.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>';
    return h + '</section>';
  }
  // sections by topic, in this order in the contents and the page; a section not listed joins the last group
  var GROUPS = [
    ['basics', ['start', 'modes', 'system', 'login', 'save'], ['시작하기', 'Getting started', 'Начало', 'はじめに', 'Erste Schritte', 'Primeros pasos', 'Premiers pas']],
    ['routes', ['route', 'camps', 'jump', 'agents', 'chain', 'whref'], ['길 찾기', 'Routes', 'Маршруты', 'ルート', 'Routen', 'Rutas', 'Itinéraires']],
    ['intel', ['live', 'act', 'track', 'discord', 'intel', 'opi', 'dscan', 'pvp'], ['인텔과 전투', 'Intel and fights', 'Разведка и бои', 'インテルと戦闘', 'Intel und Kämpfe', 'Intel y combates', 'Intel et combats']],
    ['market', ['market', 'ap', 'haul', 'trip', 'assets'], ['시세와 자산', 'Market and assets', 'Рынок и имущество', '相場と資産', 'Markt und Assets', 'Mercado y activos', 'Marché et biens']],
    ['more', ['draw', 'faq'], ['함께 쓰기와 도움말', 'Sharing and help', 'Совместная работа и помощь', '共有とヘルプ', 'Teilen und Hilfe', 'Compartir y ayuda', 'Partage et aide']]
  ];
  function grouped(G, lang) {
    var li = Math.max(0, LANGS.indexOf(lang)), out = GROUPS.map(function (g) { return { key: g[0], name: g[2][li], secs: [] }; });
    var at = {}, rest = [];   // rest apart: pushed into the last group, the listed ones would take its places
    GROUPS.forEach(function (g, i) { g[1].forEach(function (id, k) { at[id] = [i, k]; }); });
    G.sections.forEach(function (s) { var p = at[s.id]; if (p) out[p[0]].secs[p[1]] = s; else rest.push(s); });
    out[out.length - 1].secs = out[out.length - 1].secs.concat(rest);
    return out.map(function (g) { g.secs = g.secs.filter(Boolean); return g; }).filter(function (g) { return g.secs.length; });
  }
  function tocHtml(G, lang) {
    return grouped(G, lang).map(function (g) {
      return '<li class="g-grp g-c-' + g.key + '"><span>' + g.name + '</span><ol>' + g.secs.map(function (s) { return '<li><a href="#' + s.id + '">' + s.h + '</a></li>'; }).join('') + '</ol></li>';
    }).join('');
  }
  function docHtml(G, lang) {
    return grouped(G, lang).map(function (g) {
      return '<p class="g-part g-c-' + g.key + '" id="part-' + g.key + '">' + g.name + '</p>' + g.secs.map(function (s) { return section(s, G, lang); }).join('');
    }).join('');
  }
  function render(lang) {
    var G = window.WCGuide[lang];
    document.documentElement.lang = lang;
    document.title = G.title;
    if (/^https?:$/.test(location.protocol)) {   // web: the canonical address is this language's static page
      var canon = document.querySelector('link[rel="canonical"]');
      if (!canon) { canon = document.createElement('link'); canon.rel = 'canonical'; document.head.appendChild(canon); }
      canon.href = location.origin + location.pathname.replace(/[^/]*$/, '') + 'guide-' + lang + '.html';
    }
    $('gTitle').textContent = G.title;
    $('gSub').textContent = G.sub;
    $('gOpen').textContent = G.open;
    $('gTocH').textContent = G.toc;
    $('gLangL').textContent = G.lang;
    $('gToc').innerHTML = tocHtml(G, lang);
    $('gDoc').innerHTML = docHtml(G, lang);
    toHash();
  }
  var showing = 0;
  function show(lang) {
    var version = ++showing;
    var path = 'app/guide-' + lang + '.js', h = window.WC_HASH && window.WC_HASH[path];
    script(path + (h ? '?v=' + h : '')).then(function () { if (version === showing) render(lang); }, function () { if (version === showing && lang !== 'en') show('en'); });
  }
  function init() {
    var lang = pickLang(), sel = $('gLang');
    sel.innerHTML = LANGS.map(function (l) { return '<option value="' + l + '">' + NAMES[l] + '</option>'; }).join('');
    sel.value = lang;
    sel.addEventListener('change', function () {
      var l = sel.value;
      save('lang', l);
      if (staticLang()) { location.href = 'guide-' + l + '.html' + location.hash; return; }
      try { history.replaceState(null, '', '?lang=' + l + location.hash); } catch (e) { /* file pages */ }
      show(l);
    });
    var ver = window.WC_VERSION, map = location.protocol === 'file:' ? 'map.html' : './';
    if (ver) $('gVer').textContent = 'v' + ver;
    document.querySelectorAll('.g-brand, .g-open').forEach(function (a) { a.href = map; });
    watchHash();
    if (!staticLang()) show(lang);
  }
  window.WCGuide = window.WCGuide || {};
  window.WCGuideView = { toc: tocHtml, doc: docHtml, groups: GROUPS, picSize: PIC_SIZE, picDef: PIC_DEF };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
