/* The price tab of Cat's Eye: every market item searchable in four languages, the five trade hubs side by
   side, daily history as a chart, lists of common goods, a watchlist and the whole market tree.
   Needs app/mkt.js (WCMkt) and data/items.js (+ data/items_<lang>.js), loaded when the tab first opens.
   app/map.js calls WCMktView.init(api) once, then show() / setLang(). Classic script. */
(function () {
  'use strict';
  var Mkt = window.WCMkt;
  var api = null, I = null, byType = {}, gOf = {}, searchIdx = null, itemsLoad = null, langLoad = {};
  var st = { hub: 'jita', range: 90, page: null, sort: null, dir: -1, back: null, token: 0 };
  var rowData = {};   // hub key -> item index -> {sell, buy, margin, chg7, vol, spark}
  var LANG_SRC = { ko: 'data/items_ko.js', ru: 'data/items_ru.js', ja: 'data/items_ja.js' };
  var GNAME = { ko: 2, en: 3, ru: 4, ja: 5 };
  var HISTORY_ROWS = 100;
  var ICON = 'https://images.evetech.net/types/';
  var C = { line: '#3fa9c6', band: 'rgba(63, 169, 198, 0.12)', vol: '#1f8ab3', volOn: '#4fb8d4', grid: '#1a232a', surface: '#0d1115' };
  // Common lists: market groups (all items below them when deep) or fixed types.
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

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function t() { return api.t.apply(null, arguments); }
  function lang() { return api.lang(); }
  function locale() { return lang() === 'ko' ? 'ko-KR' : lang() === 'ja' ? 'ja-JP' : lang() === 'ru' ? 'ru-RU' : 'en-US'; }
  function hub() { return Mkt.hub(st.hub); }
  function hubName(h) { return api.sysName(h.system); }
  function placeName(h) { return h.station ? hubName(h) : t('mkt.global'); }
  function itemHub() { return item && item.hubs[0].key === 'global' ? item.hubs[0] : hub(); }

  // ---------- numbers ----------
  function nf(v, d) { return Number(v).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function isk(v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v);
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
    return nf(v, a < 10 && a % 1 ? 1 : 0);
  }
  function pctTxt(x) { return x == null || !isFinite(x) ? '–' : nf(x * 100, 1) + '%'; }
  function chgHtml(x) {
    if (x == null || !isFinite(x)) return '<span class="mdim">–</span>';
    var up = x > 0.0005, down = x < -0.0005;
    return '<span class="chg"><span class="chg-mark ' + (up ? 'up' : down ? 'down' : 'flat') + '" aria-hidden="true">' + (up ? '▲' : down ? '▼' : '–') + '</span>' +
      (up ? '+' : '') + esc(nf(x * 100, 1)) + '%</span>';
  }
  function day(d, opt) { return new Date(d * 864e5).toLocaleDateString(locale(), Object.assign({ timeZone: 'UTC' }, opt)); }

  // ---------- data ----------
  function loadScript(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { ok(); }; s.onerror = function () { no(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function ensureData() {
    if (!itemsLoad) itemsLoad = (window.WC_ITEMS ? Promise.resolve() : loadScript('data/items.js')).then(prep);
    var l = lang(), N = window.WC_ITEMS_N || {};
    var names = LANG_SRC[l] && !N[l] ? (langLoad[l] = langLoad[l] || loadScript(LANG_SRC[l])) : Promise.resolve();
    return Promise.all([itemsLoad, names]).then(function () { searchIdx = null; });
  }
  function prep() {
    I = window.WC_ITEMS;
    I.kids = I.g.map(function () { return []; });
    I.direct = I.g.map(function () { return []; });
    I.tops = [];
    I.g.forEach(function (g, k) { gOf[g[0]] = k; if (g[1] >= 0) I.kids[g[1]].push(k); else I.tops.push(k); });
    I.t.forEach(function (r, k) { byType[r[0]] = k; I.direct[r[1]].push(k); });
    I.count = I.direct.map(function (d) { return d.length; });
    for (var k = I.g.length - 1; k >= 0; k--) if (I.g[k][1] >= 0) I.count[I.g[k][1]] += I.count[k];   // parents come first
  }
  function itemName(k) { var N = window.WC_ITEMS_N, l = lang(), x = N && N[l] && N[l][k]; return x || I.n[k]; }
  function groupName(g) { var r = I.g[g]; return r[GNAME[lang()]] || r[3]; }
  function groupPath(g) { var p = []; while (g >= 0) { p.unshift(groupName(g)); g = I.g[g][1]; } return p.join(' › '); }
  function icon(k, size) {
    var r = I.t[k];
    return '<img class="micon" src="' + ICON + r[0] + '/' + (r[3] ? 'bp' : 'icon') + '?size=' + (size > 32 ? 64 : 32) + '" width="' + size + '" height="' + size +
      '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">';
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
    api.save('mkt', { hub: st.hub, range: st.range, page: p && p.item != null && I ? { type: I.t[p.item][0] } : p && p.board ? { board: p.board } : null });
  }
  function restorePage(saved) {
    if (!saved) return null;
    if (saved.type != null && byType[saved.type] != null) return { item: byType[saved.type] };
    if (saved.board && (saved.board === 'watch' || saved.board.indexOf('q:') === 0 || gOf[+saved.board.slice(2)] != null)) return { board: saved.board };
    return null;
  }

  // ---------- search ----------
  function buildSearch() {
    var N = window.WC_ITEMS_N && window.WC_ITEMS_N[lang()];
    searchIdx = I.n.map(function (en, k) { var loc = N && N[k]; return (loc ? String(loc).toLowerCase() + '\u0001' : '') + en.toLowerCase(); });
  }
  // what players type for items whose client name has no Korean
  var ALIAS = { '플렉스': 44992, '플렉': 44992 };
  function search(q) {
    q = q.trim().toLowerCase();
    if (!q || !I) return [];
    if (!searchIdx) buildSearch();
    var a = [], b = [], c = [];
    Object.keys(ALIAS).forEach(function (w) { if (w.indexOf(q) === 0 && byType[ALIAS[w]] != null && a.indexOf(byType[ALIAS[w]]) < 0) a.push(byType[ALIAS[w]]); });
    for (var k = 0; k < searchIdx.length; k++) {
      var s = searchIdx[k], x = s.indexOf(q);
      if (x < 0) continue;
      var before = x ? s.charAt(x - 1) : '';
      if (!x || before === '\u0001') a.push(k); else if (/[\s\-(']/.test(before)) b.push(k); else c.push(k);
    }
    var shorter = function (p, r) { return I.n[p].length - I.n[r].length || p - r; };
    return a.sort(shorter).concat(b.sort(shorter), c.sort(shorter)).slice(0, 12);
  }
  var sugg = [], sIdx = 0;
  function showSuggest() {
    var ul = $('msug');
    if (!sugg.length) { ul.hidden = true; ul.innerHTML = ''; return; }
    ul.innerHTML = sugg.map(function (k, n) {
      return '<li role="option" data-k="' + k + '" class="' + (n === sIdx ? 'on' : '') + '">' + icon(k, 24) +
        '<span class="sname">' + esc(itemName(k)) + '</span><span class="smeta">' + esc(groupName(I.t[k][1])) + '</span></li>';
    }).join('');
    ul.hidden = false;
  }

  // ---------- skeleton ----------
  function skeleton() {
    var root = $('mkt');
    root.innerHTML =
      '<div class="mkt-top">' +
      '<div class="search mkt-search"><label class="sr" for="mq"></label><input id="mq" type="search" autocomplete="off" spellcheck="false">' +
      '<ul class="suggest" id="msug" role="listbox" hidden></ul></div>' +
      '<div class="modes mkt-hubs" id="mhubs" role="radiogroup"></div></div>' +
      '<nav class="mkt-nav" id="mnav"></nav>' +
      '<div class="mkt-main" id="mmain" tabindex="-1"></div>';
    var q = $('mq');
    q.addEventListener('input', function () { sIdx = 0; sugg = search(q.value); showSuggest(); });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && sugg.length) { sIdx = (sIdx + 1) % sugg.length; showSuggest(); e.preventDefault(); }
      else if (e.key === 'ArrowUp' && sugg.length) { sIdx = (sIdx + sugg.length - 1) % sugg.length; showSuggest(); e.preventDefault(); }
      else if (e.key === 'Enter' && sugg.length) { openItem(sugg[sIdx]); e.preventDefault(); }
      else if (e.key === 'Escape') { sugg = []; showSuggest(); }
    });
    q.addEventListener('blur', function () { setTimeout(function () { sugg = []; showSuggest(); }, 150); });
    $('msug').addEventListener('mousedown', function (e) {
      var li = e.target.closest('li[data-k]');
      if (li) { e.preventDefault(); openItem(+li.dataset.k); }
    });
    root.addEventListener('click', onClick);
  }
  function onClick(e) {
    var el = e.target.closest('[data-hub],[data-board],[data-item],[data-g],[data-sort],[data-range],[data-act]');
    if (!el) return;
    if (el.dataset.hub) { st.hub = el.dataset.hub; persist(); renderHubs(); renderPage(); }
    else if (el.dataset.board) { openBoard(el.dataset.board); }
    else if (el.dataset.g) { toggleGroup(el); }
    else if (el.dataset.sort) { var k = el.dataset.sort; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = k === 'name' ? 1 : -1; } renderBoardRows(); }
    else if (el.dataset.range) { st.range = +el.dataset.range; persist(); renderItemChart(); }
    else if (el.dataset.act === 'star') { e.stopPropagation(); toggleWatch(+el.dataset.k); el.classList.toggle('on', isWatched(+el.dataset.k)); el.textContent = isWatched(+el.dataset.k) ? '★' : '☆'; if (st.page && st.page.board === 'watch') renderPage(); }
    else if (el.dataset.act === 'watch') { toggleWatch(st.page.item); el.textContent = t(isWatched(st.page.item) ? 'mkt.watchDel' : 'mkt.watchAdd'); el.classList.toggle('on', isWatched(st.page.item)); }
    else if (el.dataset.act === 'copy') { copyName(el); }
    else if (el.dataset.act === 'back') { if (st.back) { st.page = st.back; st.back = null; persist(); markNav(); renderPage(); } }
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
  }

  // ---------- left: lists and the market tree ----------
  function quickName(q) { return q.label ? t(q.label) : q.mg && gOf[q.mg[0]] != null ? groupName(gOf[q.mg[0]]) : q.key; }
  function renderNav() {
    if (!I) return;
    var cur = st.page && st.page.board;
    var h = '<div class="mnav-chips"><div class="mnav-h">' + esc(t('mkt.quick')) + '</div><div class="mnav-list">' +
      QUICK.map(function (q) {
        return '<button type="button" class="mnav-btn' + (cur === 'q:' + q.key ? ' on' : '') + '" data-board="q:' + q.key + '">' + esc(quickName(q)) + '</button>';
      }).join('') + '</div>' +
      '<div class="mnav-h">' + esc(t('mkt.watch')) + '</div><div class="mnav-list">' +
      '<button type="button" class="mnav-btn' + (cur === 'watch' ? ' on' : '') + '" data-board="watch">★ ' + esc(t('mkt.watch')) + ' <span class="ct">' + watch().length + '</span></button></div></div>' +
      '<details class="mnav-tree" id="mtreeBox"' + (st.treeOpen ? ' open' : '') + '><summary class="mnav-h">' + esc(t('mkt.tree')) + '</summary><div class="tree" id="mtree">' +
      I.tops.map(treeNode).join('') + '</div></details>';
    $('mnav').innerHTML = h;
    $('mtreeBox').addEventListener('toggle', function () { st.treeOpen = this.open; });
    markNav();
  }
  // Selection and the watchlist count change without redrawing the list, so the open tree branches stay open.
  function markNav() {
    if (!I || !$('mtree')) return;
    var cur = st.page && st.page.board;
    document.querySelectorAll('#mnav [data-board]').forEach(function (b) { b.classList.toggle('on', b.dataset.board === cur); });
    document.querySelectorAll('#mtree .tbtn').forEach(function (b) { b.classList.toggle('on', cur === 'g:' + I.g[+b.dataset.g][0]); });
    var ct = document.querySelector('#mnav [data-board="watch"] .ct');
    if (ct) ct.textContent = watch().length;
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

  // ---------- pages ----------
  function openBoard(key) { st.page = { board: key }; st.back = null; st.sort = null; persist(); markNav(); renderPage(); }
  function openItem(k) {
    sugg = []; showSuggest(); $('mq').value = '';
    if (st.page && st.page.board) st.back = st.page;
    st.page = { item: k }; persist(); renderPage();
    $('mmain').scrollTop = 0;
  }
  function renderPage() {
    st.token++;
    var main = $('mmain');
    if (!I) { main.innerHTML = '<p class="mnote">' + esc(t('mkt.loading')) + '</p>'; return; }
    if (st.page && st.page.item != null && I.t[st.page.item]) return renderItem(st.page.item);
    if (st.page && st.page.board) return renderBoard(st.page.board);
    main.innerHTML = '<p class="mnote">' + esc(t('mkt.pick')) + '</p>' + srcNote();
  }
  function srcNote() { return '<p class="mkt-src">' + esc(t('mkt.src')) + '</p>'; }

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
  function renderBoard(key) {
    var b = board = resolve(key), main = $('mmain'), h = hub(), tok = st.token;
    var data = rowData[st.hub] = rowData[st.hub] || {};
    main.innerHTML = '<div class="mhead"><div><h2 class="mtitle">' + esc(b.title) + '</h2><div class="msub">' +
      esc([b.sub, t('mkt.items', b.rows.length), hubName(h)].filter(Boolean).join(' · ')) + '</div></div></div>' +
      (b.rows.length ? '<div class="mscroll"><table class="mtable"><thead><tr>' +
        '<th class="cstar" aria-label="' + esc(t('mkt.watch')) + '"></th>' +
        th('name', 'mkt.item', 'cname') + th('sell', 'mkt.sell') + th('buy', 'mkt.buy') + th('margin', 'mkt.margin') +
        '<th class="cspark">' + esc(t('mkt.trend')) + '</th>' + th('chg7', 'mkt.chg7') + th('vol', 'mkt.vol') +
        '</tr></thead><tbody id="mrows"></tbody></table></div>' +
        (b.rows.length > HISTORY_ROWS ? '<p class="mnote">' + esc(t('mkt.more', HISTORY_ROWS)) + '</p>' : '')
        : '<p class="mnote">' + esc(key === 'watch' ? t('mkt.watchEmpty') : t('mkt.noHistory')) + '</p>') + srcNote();
    if (!b.rows.length) return;
    renderBoardRows();
    var ids = b.rows.map(function (k) { return I.t[k][0]; });
    Mkt.stationPrices(h.station, ids).then(function (p) {
      if (tok !== st.token) return;
      b.rows.forEach(function (k) {
        var x = p[I.t[k][0]] || {}, d = data[k] = data[k] || {};
        d.sell = x.sell; d.buy = x.buy; d.margin = x.sell && x.buy ? (x.sell - x.buy) / x.sell : null;
      });
      renderBoardRows();
    }, function (e) { if (tok === st.token) flash(t('mkt.fail', e.message)); });
    var order = sortedRows().slice(0, HISTORY_ROWS), pending = 0;
    order.forEach(function (k) {
      if (data[k] && data[k].hist) return;
      pending++;
      Mkt.historyAt(h, I.t[k][0]).then(function (hist) {
        if (tok !== st.token) return;
        var s = Mkt.summary(hist), d = data[k] = data[k] || {};
        d.hist = true; d.chg7 = s ? s.chg7 : null; d.vol = s ? s.vol7 : 0; d.spark = s ? s.spark : [];
        updateRow(k);
      }, function () { if (tok !== st.token) return; var d = data[k] = data[k] || {}; d.hist = true; d.vol = null; updateRow(k); });
    });
  }
  function th(key, label, cls) {
    var on = st.sort === key;
    return '<th class="' + (cls || 'cnum') + '"><button type="button" class="sortbtn' + (on ? ' on' : '') + '" data-sort="' + key + '">' + esc(t(label)) +
      (on ? (st.dir > 0 ? ' ↑' : ' ↓') : '') + '</button></th>';
  }
  function sortedRows() {
    if (!board) return [];
    var rows = board.rows.slice(), data = rowData[st.hub] || {}, key = st.sort, dir = st.dir;
    if (!key) return rows;
    var val = function (k) {
      if (key === 'name') return itemName(k);
      var d = data[k]; return d ? d[key] : null;
    };
    return rows.sort(function (a, b) {
      var x = val(a), y = val(b);
      if (key === 'name') return dir * String(x).localeCompare(String(y), locale());
      var nx = x == null || !isFinite(x), ny = y == null || !isFinite(y);
      if (nx || ny) return nx - ny;
      return dir * (x - y);
    });
  }
  function renderBoardRows() {
    var body = $('mrows');
    if (!body || !board) return;
    var heads = document.querySelectorAll('#mmain thead th');
    if (heads.length) {
      var tr = heads[0].parentNode;
      tr.innerHTML = '<th class="cstar" aria-label="' + esc(t('mkt.watch')) + '"></th>' + th('name', 'mkt.item', 'cname') + th('sell', 'mkt.sell') + th('buy', 'mkt.buy') +
        th('margin', 'mkt.margin') + '<th class="cspark">' + esc(t('mkt.trend')) + '</th>' + th('chg7', 'mkt.chg7') + th('vol', 'mkt.vol');
    }
    var rows = sortedRows(), secAt = {};
    if (!st.sort) board.sections.forEach(function (s) { secAt[s[0]] = s[1]; });
    body.innerHTML = rows.map(function (k, n) {
      return (secAt[n] != null ? '<tr class="msec"><td colspan="8">' + esc(groupName(secAt[n])) + '</td></tr>' : '') + rowHtml(k);
    }).join('');
  }
  function rowHtml(k) {
    var d = (rowData[st.hub] || {})[k] || {}, on = isWatched(k);
    return '<tr data-item="' + k + '" id="mr' + k + '"><td class="cstar"><button type="button" class="star' + (on ? ' on' : '') + '" data-act="star" data-k="' + k + '" aria-label="' + esc(t('mkt.watch')) + '">' + (on ? '★' : '☆') + '</button></td>' +
      '<td class="cname"><span class="iname">' + icon(k, 24) + '<span>' + esc(itemName(k)) + '</span></span></td>' +
      '<td class="cnum">' + esc(isk(d.sell)) + '</td><td class="cnum">' + esc(isk(d.buy)) + '</td><td class="cnum">' + esc(pctTxt(d.margin)) + '</td>' +
      '<td class="cspark">' + spark(d.spark) + '</td><td class="cnum">' + chgHtml(d.chg7) + '</td><td class="cnum">' + esc(d.hist ? qty(d.vol) : '…') + '</td></tr>';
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

  // ---------- item: five hubs, chart, order book ----------
  var item = null;   // {k, books: {hubKey: book|Error}, hist}
  function renderItem(k) {
    var r = I.t[k], main = $('mmain'), tok = st.token, en = I.n[k], name = itemName(k), on = isWatched(k);
    var gReg = Mkt.globalRegion(r[0]);
    item = { k: k, books: {}, hist: null, hubs: gReg ? [{ key: 'global', region: gReg, station: null }] : Mkt.HUBS };
    main.innerHTML =
      (st.back ? '<button type="button" class="link mback" data-act="back">' + esc(t('mkt.back')) + '</button>' : '') +
      '<div class="mhead mitem">' + icon(k, 64) + '<div class="mhead-txt"><h2 class="mtitle">' + esc(name) + '</h2><div class="msub">' +
      esc([en !== name ? en : '', groupPath(r[1]), r[2] ? (r[2] < 1 ? String(+r[2].toPrecision(2)) : nf(r[2], r[2] % 1 ? 2 : 0)) + ' m³' : ''].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="mactions"><button type="button" class="mbtn' + (on ? ' on' : '') + '" data-act="watch">' + esc(t(on ? 'mkt.watchDel' : 'mkt.watchAdd')) + '</button>' +
      '<button type="button" class="mbtn" data-act="copy">' + esc(t('copy')) + '</button></div></div></div>' +
      '<div class="mscroll"><table class="mtable mhubs-t"><thead><tr><th class="cname">' + esc(t('mkt.hub')) + '</th>' +
      '<th class="cnum">' + esc(t('mkt.sell')) + '</th><th class="cnum">' + esc(t('mkt.buy')) + '</th><th class="cnum">' + esc(t('mkt.margin')) + '</th>' +
      '<th class="cnum">' + esc(t('mkt.sellVol')) + '</th><th class="cnum">' + esc(t('mkt.buyVol')) + '</th></tr></thead><tbody id="mhubrows"></tbody></table></div>' +
      '<p class="mkt-src">' + esc(t('mkt.depth')) + '</p>' +
      '<div class="mtiles" id="mtiles"></div>' +
      '<section class="mchart-box"><div class="mchart-head"><div class="mranges" role="group">' +
      [[30, 'mkt.range1m'], [90, 'mkt.range3m'], [365, 'mkt.range1y']].map(function (x) {
        return '<button type="button" class="mode" data-range="' + x[0] + '" aria-pressed="' + (st.range === x[0]) + '">' + esc(t(x[1])) + '</button>';
      }).join('') + '</div><span class="mchart-title" id="mctitle"></span></div>' +
      '<div class="mchart" id="mchart" tabindex="0"></div>' +
      '<details class="mdaily"><summary>' + esc(t('mkt.table')) + '</summary><div class="mscroll" id="mdaily"></div></details></section>' +
      '<div class="mbooks" id="mbooks"></div>' + srcNote();
    renderHubRows();
    item.hubs.forEach(function (h) {
      Mkt.hubBook(h, r[0]).then(function (b) { if (tok === st.token) { item.books[h.key] = b; renderHubRows(); renderTiles(); renderBooks(); } },
        function (e) { if (tok === st.token) { item.books[h.key] = e; renderHubRows(); renderBooks(); } });
    });
    renderTiles(); renderBooks();
    renderItemChart();
  }
  function renderHubRows() {
    var body = $('mhubrows');
    if (!body || !item) return;
    var best = { sell: null, buy: null };
    item.hubs.forEach(function (h) {
      var b = item.books[h.key];
      if (!b || b instanceof Error) return;
      if (b.sell != null && (best.sell == null || b.sell < best.sell)) best.sell = b.sell;
      if (b.buy != null && (best.buy == null || b.buy > best.buy)) best.buy = b.buy;
    });
    body.innerHTML = item.hubs.map(function (h) {
      var b = item.books[h.key], cur = h.key === itemHub().key;
      var cells;
      if (!b) cells = '<td class="cnum mdim" colspan="5">' + esc(t('mkt.loading')) + '</td>';
      else if (b instanceof Error) cells = '<td class="cnum mfail" colspan="5">' + esc(t('mkt.fail', b.message)) + '</td>';
      else {
        var margin = b.sell && b.buy ? (b.sell - b.buy) / b.sell : null;
        cells = '<td class="cnum">' + priceCell(b.sell, b.sell != null && b.sell === best.sell, 'mkt.lowest') + '</td>' +
          '<td class="cnum">' + priceCell(b.buy, b.buy != null && b.buy === best.buy, 'mkt.highest') + '</td>' +
          '<td class="cnum">' + esc(pctTxt(margin)) + '</td><td class="cnum">' + esc(qty(b.sellVol)) + '</td><td class="cnum">' + esc(qty(b.buyVol)) + '</td>';
      }
      return '<tr class="' + (cur ? 'cur' : '') + '"' + (h.station ? ' data-hub="' + h.key + '"' : '') + '><td class="cname"><span class="hubdot" aria-hidden="true"></span>' + esc(placeName(h)) + '</td>' + cells + '</tr>';
    }).join('');
  }
  function priceCell(v, best, label) {
    if (v == null) return '<span class="mdim">' + esc(t('mkt.noOrders')) + '</span>';
    return (best ? '<span class="mbest">' + esc(t(label)) + '</span> ' : '') + esc(fullIsk(v));
  }
  function tile(label, value, note) {
    return '<div class="mtile"><div class="mtile-l">' + esc(label) + '</div><div class="mtile-v">' + value + '</div>' + (note ? '<div class="mtile-n">' + esc(note) + '</div>' : '') + '</div>';
  }
  function renderTiles() {
    var box = $('mtiles');
    if (!box || !item) return;
    var h = itemHub(), b = item.books[h.key], s = item.hist ? Mkt.summary(item.hist) : null;
    var ok = b && !(b instanceof Error);
    var avg30 = null;
    if (item.hist && item.hist.length) {
      var last = item.hist[item.hist.length - 1][0], n = 0, sum = 0;
      item.hist.forEach(function (r) { if (r[0] > last - 30) { sum += r[1] * r[4]; n += r[4]; } });
      avg30 = n ? sum / n : null;
    }
    box.innerHTML =
      tile(t('mkt.sell') + ' · ' + placeName(h), esc(ok ? fullIsk(b.sell) : '…')) +
      tile(t('mkt.buy') + ' · ' + placeName(h), esc(ok ? fullIsk(b.buy) : '…')) +
      tile(t('mkt.avg30'), esc(isk(avg30))) +
      tile(t('mkt.chg7'), s ? chgHtml(s.chg7) : '…') +
      tile(t('mkt.chg30'), s ? chgHtml(s.chg30) : '…') +
      tile(t('mkt.vol'), esc(s ? qty(s.vol7) : '…'), t('mkt.volNote'));
  }
  function renderBooks() {
    var box = $('mbooks');
    if (!box || !item) return;
    var h = itemHub(), b = item.books[h.key];
    if (!b) { box.innerHTML = ''; return; }
    if (b instanceof Error) { box.innerHTML = '<p class="mnote mfail">' + esc(t('mkt.fail', b.message)) + '</p>'; return; }
    var table = function (title, rows) {
      return '<div class="mbook"><div class="mbook-h">' + esc(title) + ' · ' + esc(placeName(h)) + '</div>' +
        (rows.length ? '<table class="mtable"><thead><tr><th class="cnum">' + esc(t('mkt.price')) + '</th><th class="cnum">' + esc(t('mkt.qty')) + '</th></tr></thead><tbody>' +
          rows.map(function (o) { return '<tr><td class="cnum">' + esc(fullIsk(o[0])) + '</td><td class="cnum">' + esc(nf(o[1], 0)) + '</td></tr>'; }).join('') + '</tbody></table>'
          : '<p class="mnote">' + esc(t('mkt.noOrders')) + '</p>') + '</div>';
    };
    box.innerHTML = table(t('mkt.sellOrders'), b.sells) + table(t('mkt.buyOrders'), b.buys);
  }
  function renderItemChart() {
    if (!item) return;
    document.querySelectorAll('#mmain [data-range]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.range === st.range)); });
    var h = itemHub(), tok = st.token, k = item.k;
    $('mctitle').textContent = t('mkt.chartTitle', h.station ? api.regionName(h.region) : t('mkt.global'));
    var box = $('mchart');
    if (!item.hist || item.histHub !== h.key) {
      box.innerHTML = '<p class="mnote">' + esc(t('mkt.loading')) + '</p>';
      Mkt.historyAt(h, I.t[k][0]).then(function (hist) {
        if (tok !== st.token || !item || item.k !== k) return;
        item.hist = hist; item.histHub = h.key;
        chart(box, hist); renderTiles(); renderDaily();
      }, function (e) { if (tok === st.token) box.innerHTML = '<p class="mnote mfail">' + esc(t('mkt.fail', e.message)) + '</p>'; });
      return;
    }
    chart(box, item.hist); renderDaily();
  }
  function rangeRows(hist) {
    var today = Math.floor(Date.now() / 864e5);
    return (hist || []).filter(function (r) { return r[0] > today - st.range; });
  }
  function renderDaily() {
    var box = $('mdaily');
    if (!box || !item) return;
    var rows = rangeRows(item.hist).slice().reverse();
    if (!rows.length) { box.innerHTML = '<p class="mnote">' + esc(t('mkt.noHistory')) + '</p>'; return; }
    box.innerHTML = '<table class="mtable"><thead><tr><th class="cname">' + esc(t('mkt.date')) + '</th><th class="cnum">' + esc(t('mkt.avg')) + '</th><th class="cnum">' +
      esc(t('mkt.high')) + '</th><th class="cnum">' + esc(t('mkt.low')) + '</th><th class="cnum">' + esc(t('mkt.vol')) + '</th><th class="cnum">' + esc(t('mkt.orders')) + '</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td class="cname">' + esc(day(r[0], { year: 'numeric', month: 'short', day: 'numeric' })) + '</td><td class="cnum">' + esc(fullIsk(r[1])) + '</td><td class="cnum">' +
          esc(fullIsk(r[2])) + '</td><td class="cnum">' + esc(fullIsk(r[3])) + '</td><td class="cnum">' + esc(nf(r[4], 0)) + '</td><td class="cnum">' + esc(nf(r[5], 0)) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  // ---------- chart: daily average with the day's high/low as a wash, volume as its own plot below ----------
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
  function chart(box, hist) {
    var rows = rangeRows(hist);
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
    var cross = el('line', { x1: 0, x2: 0, y1: MT, y2: VY0 + VH, stroke: '#9aa8b1', 'stroke-width': 1, visibility: 'hidden' }, svg);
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
    st.saved = saved.page || null;
  }
  function show() {
    shown = true;
    if (!inited) {
      inited = true; skeleton();
      if (window.ResizeObserver) {
        var lastW = 0;
        ro = new ResizeObserver(function () {
          var b = $('mchart'); if (!b || !item || !item.hist || !shown) return;
          if (Math.abs(b.clientWidth - lastW) > 8) { lastW = b.clientWidth; chart(b, item.hist); }
        });
        ro.observe($('mkt'));
      }
    }
    applyText(); renderHubs();
    $('mmain').innerHTML = '<p class="mnote">' + esc(t('mkt.loading')) + '</p>';
    return ensureData().then(function () {
      if (st.saved !== undefined) { st.page = restorePage(st.saved); delete st.saved; }
      renderNav(); renderPage();
    }, function (e) {
      $('mmain').innerHTML = '<p class="mnote mfail">' + esc(t('mkt.fail', e.message)) + '</p>';
    });
  }
  function hide() { shown = false; }
  function applyText() {
    var q = $('mq');
    if (!q) return;
    q.placeholder = t('mkt.searchPh');
    q.previousElementSibling.textContent = t('mkt.searchPh');
  }
  function setLang() {
    if (!inited) return;
    applyText();
    if (!shown) { searchIdx = null; return; }
    ensureData().then(function () { renderHubs(); renderNav(); renderPage(); });
  }
  window.WCMktView = { init: init, show: show, hide: hide, setLang: setLang };
})();
