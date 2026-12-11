/* Utility tab: d-scan reading plus the local intel and fight analysis windows, one page at a time (wcmap:utilPage).
   The two windows keep their own code in app/map.js; init() moves their cards into the tab.
   D-scan: the lines copied from the game's directional scanner (type id, name, type, distance, tab separated);
   ships by hull group (data/ships.js), on grid within GRID_KM, groups to watch for, and other objects by type.
   Nothing leaves this device. window.WCUtil. */
(function (root) {
  'use strict';
  var GRID_KM = 10000;
  // hull groups worth a warning: capitals, warp disruption, cyno and covert ships
  var WATCH = { 30: 'cap', 485: 'cap', 547: 'cap', 659: 'cap', 1538: 'cap', 4594: 'cap', 5120: 'cap', 883: 'cap', 541: 'bubble', 894: 'bubble', 833: 'cyno', 898: 'cyno', 834: 'cov', 830: 'cov' };
  var PAGES = ['dscan', 'intel', 'pvp'];
  var api = null, built = false, page = 'dscan', ships = null, shipsReq = null, lastText = '', timer = 0;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }

  // "1,234 km", "1.234 km", "850 m", "4.2 AU", "4,2 AU", "-" -> km, or null when unknown
  function distKm(s) {
    var m = /^([\d.,']+)(.*)$/.exec(String(s || '').replace(/[\s\u00a0\u202f]/g, ''));
    if (!m) return null;
    var raw = m[1], unit = m[2].toLowerCase(), digits = raw.replace(/[^\d]/g, '');
    if (unit === 'km' || unit === 'км') return +digits;
    if (unit === 'm' || unit === 'м') return digits / 1000;
    if (!/au|а\.?е|天文/.test(unit)) return null;
    // astronomical units: a separator with one or two digits after it is the decimal mark
    var last = Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(','));
    var v = last >= 0 && raw.length - last <= 3 ? +(raw.slice(0, last).replace(/[^\d]/g, '') + '.' + raw.slice(last + 1)) : +digits;
    return isFinite(v) ? v * 149597871 : null;
  }

  // text -> [{type, name, typeName, km}]; lines without a numeric type id are skipped
  function parse(text) {
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var c = line.split('\t');
      if (c.length < 3 || !/^\d+$/.test(c[0].trim())) return;
      out.push({ type: +c[0], name: c[1].trim(), typeName: c[2].trim(), km: distKm(c[3]) });
    });
    return out;
  }

  // rows + ship table {type id: [group id, names...]} -> summary
  function summarize(rows, shipOf) {
    var r = { total: rows.length, ships: 0, grid: 0, groups: {}, other: {}, watch: {} };
    rows.forEach(function (x) {
      var s = shipOf(x.type), near = x.km != null && x.km <= GRID_KM;
      if (!s) {
        var o = r.other[x.typeName] || (r.other[x.typeName] = { name: x.typeName, n: 0, grid: 0 });
        o.n++; if (near) o.grid++;
        return;
      }
      r.ships++; if (near) r.grid++;
      var g = r.groups[s.g] || (r.groups[s.g] = { g: s.g, n: 0, grid: 0, types: {} });
      g.n++; if (near) g.grid++;
      var ty = g.types[x.type] || (g.types[x.type] = { type: x.type, name: x.typeName, n: 0, grid: 0 });
      ty.n++; if (near) ty.grid++;
      if (WATCH[s.g]) r.watch[WATCH[s.g]] = (r.watch[WATCH[s.g]] || 0) + 1;
    });
    var byN = function (a, b) { return b.n - a.n || (a.name || '').localeCompare(b.name || ''); };
    r.groups = Object.keys(r.groups).map(function (k) {
      var g = r.groups[k]; g.types = Object.keys(g.types).map(function (t) { return g.types[t]; }).sort(byN); return g;
    }).sort(function (a, b) { return b.n - a.n; });
    r.other = Object.keys(r.other).map(function (k) { return r.other[k]; }).sort(byN);
    return r;
  }

  function loadShips() {
    if (ships) return Promise.resolve(ships);
    if (!shipsReq) {
      shipsReq = (root.WC_SHIPS ? Promise.resolve() : api.loadScript('data/ships.js')).then(function () {
        var D = root.WC_SHIPS, t = {};
        if (D) D.t.forEach(function (r) { t[r[0]] = r; });
        ships = { D: D, t: t };
        return ships;
      }, function (e) { shipsReq = null; throw e; });
    }
    return shipsReq;
  }
  var LI = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };
  function shipOf(type) {
    var r = ships && ships.t[type];
    return r ? { g: ships.D.g[r[1]][0], gi: r[1] } : null;
  }
  function groupName(gid) {
    var D = ships && ships.D, row = D && D.g.filter(function (g) { return g[0] === gid; })[0];
    return row ? row[1 + LI[api.lang()]] || row[2] : String(gid);
  }
  function typeName(type, pasted) {
    var r = ships && ships.t[type];
    return r ? r[2 + LI[api.lang()]] || r[3] : pasted;
  }

  function renderScan() {
    var out = $('dsOut');
    if (!out) return;
    var rows = parse(lastText), t = api.t;
    if (!lastText.trim()) { out.innerHTML = ''; return; }
    if (!rows.length) { out.innerHTML = '<p class="note">' + esc(t('ds.none')) + '</p>'; return; }
    loadShips().then(function () {
      var r = summarize(rows, shipOf), h = '<p class="ds-sum">' + esc(t('ds.sum', r.ships, r.grid, r.total - r.ships)) + '</p>';
      var w = ['cap', 'bubble', 'cyno', 'cov'].filter(function (k) { return r.watch[k]; });
      if (w.length) h += '<div class="ds-watch">' + w.map(function (k) { return '<span class="ds-w ds-' + k + '">' + esc(t('ds.w.' + k, r.watch[k])) + '</span>'; }).join('') + '</div>';
      if (r.groups.length) {
        h += '<table class="ds-t"><thead><tr><th>' + esc(t('ds.hull')) + '</th><th class="num">' + esc(t('ds.all')) + '</th><th class="num">' + esc(t('ds.grid')) + '</th></tr></thead>' +
          r.groups.map(function (g) {
            return '<tbody class="ds-g' + (WATCH[g.g] ? ' ds-hot' : '') + '"><tr class="ds-gh"><th>' + esc(groupName(g.g)) + '</th><td class="num">' + g.n + '</td><td class="num">' + (g.grid || '') + '</td></tr>' +
              g.types.map(function (x) { return '<tr class="ds-ty"><td>' + esc(typeName(x.type, x.name)) + '</td><td class="num">' + x.n + '</td><td class="num">' + (x.grid || '') + '</td></tr>'; }).join('') + '</tbody>';
          }).join('') + '</table>';
      }
      if (r.other.length) {
        h += '<details class="ds-other"><summary>' + esc(t('ds.other', r.total - r.ships)) + '</summary><ul>' +
          r.other.slice(0, 40).map(function (o) { return '<li><span>' + esc(o.name) + '</span><b>' + o.n + '</b></li>'; }).join('') + '</ul></details>';
      }
      out.innerHTML = h + '<p class="note">' + esc(t('ds.note', api.num(GRID_KM))) + '</p>';
    }, function () { out.innerHTML = '<p class="note">' + esc(t('ds.fail')) + '</p>'; });
  }

  function build() {
    var el = $('util'), t = api.t;
    el.innerHTML = '<nav class="util-nav" id="utilNav" role="tablist"></nav><div class="util-main" id="utilMain">' +
      '<section class="util-page" data-page="dscan"><div class="card util-own"><h2 class="util-h" id="dsH"></h2>' +
      '<textarea id="dsIn" class="intel-in" rows="6" spellcheck="false" autocomplete="off"></textarea>' +
      '<div class="actions intel-btns"><button type="button" id="dsClear"></button></div><div id="dsOut" class="ds-out"></div></div></section>' +
      '<section class="util-page" data-page="intel"></section><section class="util-page" data-page="pvp"></section></div>';
    api.cards.forEach(function (c) {
      var box = el.querySelector('.util-page[data-page="' + c.page + '"]');
      if (box && c.el) { box.appendChild(c.el); c.el.open = true; c.el.classList.add('util-card'); }
    });
    var inp = $('dsIn');
    inp.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { lastText = inp.value; renderScan(); }, 150); });
    $('dsClear').addEventListener('click', function () { inp.value = lastText = ''; renderScan(); inp.focus(); });
    $('utilNav').addEventListener('click', function (e) { var b = e.target.closest('[data-upage]'); if (b) go(b.dataset.upage); });
    // the moved windows stay open: their summary line is the page title here
    el.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('util-card') && !e.target.open) e.target.open = true; }, true);
    built = true;
    setLang();
  }
  function go(p) {
    page = PAGES.indexOf(p) >= 0 && pageOk(p) ? p : 'dscan';
    api.save('utilPage', page);
    document.querySelectorAll('#util .util-page').forEach(function (s) { s.hidden = s.dataset.page !== page; });
    document.querySelectorAll('#utilNav [data-upage]').forEach(function (b) { var on = b.dataset.upage === page; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    if (page === 'dscan' && $('dsIn') && !matchMedia('(pointer: coarse)').matches) $('dsIn').focus({ preventScroll: true });
    if (api.onPage) api.onPage(page);
    if (api.nav) api.nav();
  }
  function pageOk(p) {
    if (p === 'dscan') return true;
    var c = api.cards.filter(function (x) { return x.page === p; })[0];
    return !!(c && c.el && !c.el.hidden);
  }
  function setLang() {
    if (!built) return;
    var t = api.t;
    $('utilNav').innerHTML = PAGES.map(function (p) {
      return '<button type="button" class="mnav-btn" role="tab" data-upage="' + p + '"' + (pageOk(p) ? '' : ' disabled') + '>' + esc(t('util.' + p)) + '</button>';
    }).join('');
    $('dsH').textContent = t('util.dscan');
    $('dsIn').placeholder = t('ds.ph');
    $('dsIn').setAttribute('aria-label', t('util.dscan'));
    $('dsClear').textContent = t('intel.clear');
    renderScan();
    go(page);
  }
  // opt: {t, lang: () => code, num, load, save, loadScript, nav, onPage: (page) => void, cards: [{page, el}]}
  function init(opt) {
    api = opt;
    page = String(api.load('utilPage', 'dscan'));
    build();
  }
  function show() { if (built) go(page); }
  function pageKey() { return page; }

  root.WCUtil = { init: init, show: show, setLang: setLang, go: go, pageKey: pageKey, parse: parse, summarize: summarize, distKm: distKm };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCUtil;
})(typeof window !== 'undefined' ? window : globalThis);
