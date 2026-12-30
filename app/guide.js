/* Guide page (guide.html): loads app/guide-<lang>.js and renders it. Text per language:
   {title, sub, open, toc, ex, tip, lang, see, all, prev, next, find, none, every, tool, sections: [{id, h, s: summary,
   p: [..], steps: [..], list: [..], img: [key, ..], ex, tip, qa: [[q, a], ..], see: [id, ..]}]}.
   Pictures: assets/guide/<key>-<lang>.webp.
   One topic at a time: the page opens with the list of topics and a search; #<id> shows that topic alone, #all all of
   them. The markup holds every topic, so search engines, pages without scripts and printing (#all) get the whole text.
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
    var src = 'assets/guide/' + key + '-' + lang + '.webp', wh = PIC_SIZE[key] || PIC_DEF;
    return '<a class="g-pic" href="' + src + '" target="_blank" rel="noopener"><img src="' + src + '" alt="' + alt + '" width="' + wh[0] + '" height="' + wh[1] + '" loading="lazy" decoding="async"></a>';
  }
  // what the address shows: 'index' (the topics), 'one' (its topic) or 'all'. guide.html does the same with :target
  // until this has run.
  var listAt = 0, shown = null, pageTitle = '';   // where the list of topics was left, what is on the page, and its title
  // the name search results show: it says which game the guide is for
  function docTitle(G, lang, name) { return (name || G.page || G.title) + (lang === 'ko' ? ' | 이브 온라인 (EVE Online)' : ' | EVE Online'); }
  function hashId() { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ''; } }
  function view(redrawing) {
    var wrap = document.querySelector('.g-wrap'), id = hashId(), sec = id && document.getElementById(id), was = shown;
    if (sec && !sec.classList.contains('g-sec')) sec = null;
    if (was === 'index' && !redrawing) listAt = window.scrollY;
    shown = sec ? id : id === 'all' ? 'all' : 'index';
    document.querySelectorAll('.g-sec.g-on').forEach(function (el) { el.classList.remove('g-on'); });
    document.querySelectorAll('#gToc a').forEach(function (a) { if (sec && a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (sec) sec.classList.add('g-on');
    wrap.setAttribute('data-view', sec ? 'one' : shown);
    var h = sec && sec.querySelector('h2');
    document.title = h ? h.textContent + ' | ' + $('gTitle').textContent : pageTitle;
    if (was !== null || shown !== 'index') window.scrollTo({ top: shown === 'index' ? listAt : 0, behavior: 'instant' });
    if (!sec) return;
    if (was !== null) h.focus({ preventScroll: true });
    var toc = document.querySelector('.g-toc'), cur = toc.querySelector('[aria-current]');   // the current topic in sight in the contents
    if (cur && toc.scrollHeight > toc.clientHeight) toc.scrollTop = cur.offsetTop - toc.clientHeight / 2;
  }
  function norm(x) { return x.normalize('NFKC').toLowerCase(); }
  // search: topics that hold every word, with the place where the first one stands
  function find() {
    var words = norm($('gFind').value).split(/\s+/).filter(Boolean), hits = 0, cards = document.querySelectorAll('.g-card');
    document.querySelector('.g-index').classList.toggle('g-hits', words.length > 0);
    cards.forEach(function (a) {
      var id = a.getAttribute('href').slice(1), sum = a.querySelector('span'), text = '';
      if (a._sum == null) a._sum = sum.textContent;
      if (a._text == null) {
        document.getElementById(id).querySelectorAll('h2, .g-lead, .g-body p, .g-body li, .g-body dt, .g-body dd').forEach(function (el) { a._text = (a._text || '') + el.textContent + ' \n'; });
        a._norm = norm(a._text);
      }
      var hit = words.every(function (w) { return a._norm.indexOf(w) >= 0; });
      a.parentNode.hidden = !hit;
      if (hit) hits++;
      sum.textContent = a._sum;
      if (!hit || !words.length || words.every(function (w) { return norm(a.textContent).indexOf(w) >= 0; })) return;
      var lines = a._text.split('\n');
      for (var i = 0; i < lines.length; i++) if (norm(lines[i]).indexOf(words[0]) >= 0) { text = lines[i].trim(); break; }
      var at = norm(text).indexOf(words[0]), from = at > 40 ? text.indexOf(' ', at - 40) + 1 : 0;
      if (from > at) from = at - 20;
      sum.textContent = (from ? '…' : '') + text.slice(from, from + 130) + (text.length > from + 130 ? '…' : '');
    });
    document.querySelectorAll('.g-index .g-part').forEach(function (p) { p.hidden = !p.nextElementSibling.querySelector('li:not([hidden])'); });
    $('gNone').hidden = hits > 0;
  }
  function wire(redrawing) {   // the topics are on the page
    if (location.protocol === 'file:') document.querySelectorAll('.g-go').forEach(function (a) { a.setAttribute('href', a.getAttribute('href').replace('./', 'map.html')); });
    var f = $('gFind');
    f.addEventListener('input', find);
    f.addEventListener('keydown', function (e) {
      var a = e.key === 'Enter' && !e.isComposing && f.value.trim() && document.querySelector('.g-index li:not([hidden]) .g-card');
      if (a) location.hash = a.getAttribute('href');
    });
    view(redrawing);
  }
  // the tool a topic is about, as an address of the map (applyShare in app/map.js)
  var OPEN = {
    gank: '#utab-gank', jump: '#tool-jump', jumpx: '#tool-jump', agents: '#tool-agents',
    chain: '#chain', chainsig: '#chain', chainedit: '#chain', whref: '#utab-wh',
    live: '#tool-live', fights: '#tool-live', act: '#utab-act', track: '#tool-follow',
    intel: '#utab-dscan', threat: '#utab-dscan', dscan: '#utab-dscan', opi: '#utab-opi', opirole: '#utab-opi', opgrp: '#utab-opi',
    member: '#utab-opi', opshare: '#utab-opi', pvp: '#utab-pvp', report: '#utab-pvp',
    market: '#mkt', ap: '#utab-ap', refine: '#utab-re', lp: '#utab-lp', pi: '#utab-pi', haul: '#utab-haul'
  };
  function section(s, G, lang, g, prev, next, by) {
    var back = '<a class="g-back" href="#">‹ ' + G.all + '</a>';
    var h = '<section class="g-sec g-c-' + g.key + '" id="' + s.id + '"><p class="g-top">' + back + '<span>' + g.name + '</span></p><h2 tabindex="-1">' + s.h + '</h2>';
    if (s.s) h += '<p class="g-lead">' + s.s + '</p>';
    h += '<div class="g-body">';
    (s.p || []).forEach(function (x) { h += '<p>' + x + '</p>'; });
    if (s.steps) h += '<ol class="g-steps">' + s.steps.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>';
    if (s.list) h += '<ul class="g-list">' + s.list.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    if (s.ex) h += '<div class="g-box g-ex"><b>' + G.ex + '</b><p>' + s.ex + '</p></div>';
    if (s.img) h += '<div class="g-pics">' + s.img.map(function (k) { return pic(k, lang, s.h); }).join('') + '</div>';
    if (s.tip) h += '<div class="g-box g-tip"><b>' + G.tip + '</b><p>' + s.tip + '</p></div>';
    if (s.qa) h += '<dl class="g-qa">' + s.qa.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>';
    h += '</div>';
    if (OPEN[s.id]) h += '<p><a class="g-open g-go" href="./' + OPEN[s.id] + '">' + G.tool + '</a></p>';
    var see = (s.see || []).filter(function (id) { return by[id]; });
    if (see.length) h += '<nav class="g-see" aria-label="' + G.see + '"><b>' + G.see + '</b>' + see.map(function (id) { return '<a href="#' + id + '">' + by[id].h + '</a>'; }).join('') + '</nav>';
    h += '<nav class="g-turn">' + (prev ? '<a href="#' + prev.id + '"><span>‹ ' + G.prev + '</span>' + prev.h + '</a>' : '') + (next ? '<a class="g-nx" href="#' + next.id + '"><span>' + G.next + ' ›</span>' + next.h + '</a>' : '') + '</nav>';
    return h + '<p class="g-end2">' + back + '</p></section>';
  }
  // sections by topic, in this order in the contents and the page; a section not listed joins the last group
  var GROUPS = [
    ['basics', ['start', 'screen', 'system', 'modes', 'settings', 'login', 'perms', 'sync', 'save'], ['시작하기', 'Getting started', 'Начало', 'はじめに', 'Erste Schritte', 'Primeros pasos', 'Premiers pas']],
    ['routes', ['route', 'routex', 'camps', 'gank', 'jump', 'jumpx', 'agents'], ['길 찾기', 'Routes', 'Маршруты', 'ルート', 'Routen', 'Rutas', 'Itinéraires']],
    ['holes', ['chain', 'chainsig', 'chainedit', 'whref'], ['웜홀', 'Wormholes', 'Червоточины', 'ワームホール', 'Wurmlöcher', 'Agujeros de gusano', 'Trous de ver']],
    ['intel', ['live', 'fights', 'alerts', 'act', 'track', 'discord'], ['실시간과 알림', 'Live and alerts', 'Сейчас и оповещения', 'ライブと通知', 'Live und Benachrichtigungen', 'En vivo y avisos', 'Direct et alertes']],
    ['scout', ['intel', 'threat', 'dscan', 'opi', 'opirole', 'opgrp', 'member', 'opshare', 'pvp', 'report'], ['인텔과 분석', 'Intel and analysis', 'Разведка и анализ', 'インテルと分析', 'Intel und Analyse', 'Intel y análisis', 'Intel et analyse']],
    ['market', ['market', 'ap', 'refine', 'lp', 'pi', 'haul', 'trip', 'assets', 'ledger'], ['시세, 산업, 자산', 'Market, industry, assets', 'Рынок, производство, имущество', '相場・生産・資産', 'Markt, Industrie, Assets', 'Mercado, industria, activos', 'Marché, industrie, biens']],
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
  function indexHtml(G, lang) {
    return '<div class="g-index"><div class="g-find"><input type="search" id="gFind" placeholder="' + G.find + '" aria-label="' + G.find + '" autocomplete="off" spellcheck="false" enterkeyhint="search"><p id="gNone" role="status" hidden>' + G.none + '</p></div>' +
      grouped(G, lang).map(function (g) {
        return '<h2 class="g-part g-c-' + g.key + '">' + g.name + '</h2><ul class="g-cards g-c-' + g.key + '">' + g.secs.map(function (s) { return '<li><a class="g-card" href="#' + s.id + '"><b>' + s.h + '</b> <span>' + (s.s || '') + '</span></a></li>'; }).join('') + '</ul>';
      }).join('') + '<p class="g-every"><a href="#all">' + G.every + '</a></p></div>';
  }
  function docHtml(G, lang) {
    var groups = grouped(G, lang), by = {}, all = [], n = 0;
    groups.forEach(function (g) { g.secs.forEach(function (s) { by[s.id] = s; all.push(s); }); });
    return indexHtml(G, lang) + '<div class="g-topics" id="all"><p class="g-allback"><a class="g-back" href="#">‹ ' + G.all + '</a></p>' + groups.map(function (g) {
      return '<p class="g-part g-c-' + g.key + '" id="part-' + g.key + '">' + g.name + '</p>' + g.secs.map(function (s) { n++; return section(s, G, lang, g, all[n - 2], all[n], by); }).join('');
    }).join('') + '</div>';
  }
  function render(lang) {
    var G = window.WCGuide[lang];
    if (shown === 'index') listAt = window.scrollY;
    document.documentElement.lang = lang;
    pageTitle = docTitle(G, lang);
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
    wire(true);
  }
  var showing = 0, asked = '';   // asked: the language the page on the screen was asked for. It is in English when that one did not load
  function show(lang, want) {
    var version = ++showing; want = want || lang;
    var path = 'app/guide-' + lang + '.js', h = window.WC_HASH && window.WC_HASH[path];
    script(path + (h ? '?v=' + h : '')).then(function () { if (version === showing) { asked = want; render(lang); } }, function () { if (version === showing && lang !== 'en') show('en', want); });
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
    document.querySelectorAll('.g-bar a').forEach(function (a) { a.href = map; });
    try { history.scrollRestoration = 'manual'; } catch (e) { /* old browsers */ }   // view() keeps the places itself
    function restore() {
      var l = pickLang();
      if (sel.value !== l) {
        sel.value = l;
        show(l);
      } else if ((asked || document.documentElement.lang) === l && shown !== (hashId() || 'index')) view();
    }
    addEventListener('popstate', restore);
    addEventListener('hashchange', restore);
    pageTitle = document.title;
    if (staticLang()) wire(); else show(lang);
  }
  window.WCGuide = window.WCGuide || {};
  window.WCGuideView = { title: docTitle, toc: tocHtml, doc: docHtml, groups: GROUPS, picSize: PIC_SIZE, picDef: PIC_DEF };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
