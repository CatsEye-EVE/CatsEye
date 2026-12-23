/* The two combat analyses on the D-scan page (catseye-eve.github.io/d/; owner, 2026-12-22: "why are the analysers not
   in this window?"): the pilot and corporation analysis (app/opintel.js, a tab of its own) and how dangerous a whole local is
   (app/oplocal.js, under the local list), the same files as in the full app. app/dscan-page.js loads this file with
   app/sso.js when one of them is first used, so the reader never waits for it. What the full app has and this page does not is made here: the systems of data/map.js (names,
   regions, kind of space, light years) and the EVE login. The daily counts and today's reports are the full app's own
   (localStorage, one origin). Not here: the coalition of an alliance and the reader's own system.
   Login: EVE sends every login back to /CatsEye/, the one registered address; the script at the head of map.html passes
   one that began here on to /d/ in the same tab, and WCSSO.resume() finishes it. window.WCDscanFight. */
(function () {
  'use strict';
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* the systems a report names. M: data/map.js, r [id, ko, en, ru, ja, de, es, fr], c [id, ko, en, region, …],
     s [id, ko, en, x, y, X, Y, Z (light years), security, constellation, station, ru, ja, de, es, fr] */
  function systems(M, lang) {
    var by = {}, find = null;
    M.s.forEach(function (r) { by[r[0]] = r; });
    var name = function (row, from) { var i = LANGS.indexOf(lang()); return (i < 2 ? row[1 + Math.max(0, i)] : row[from + i - 2]) || row[2]; };
    var region = function (r) { return M.r[M.c[r[9]][3]]; };
    return {
      name: function (id) { return by[id] ? name(by[id], 11) : ''; },
      region: function (id) { return by[id] ? region(by[id])[0] : 0; },
      regionName: function (id) { var r = M.r.filter(function (x) { return x[0] === id; })[0]; return r ? name(r, 3) : String(id); },
      space: function (id) {   // h, l or n by the security status as the game shows it, as app/map.js
        var v = by[id] && by[id][8], ds = v > 0 && v < 0.05 ? 0.1 : Math.round(v * 10) / 10;
        return !by[id] ? '' : ds >= 0.5 ? 'h' : ds > 0 ? 'l' : 'n';
      },
      ly: function (a, b) { a = by[a]; b = by[b]; return a && b ? Math.sqrt(Math.pow(a[5] - b[5], 2) + Math.pow(a[6] - b[6], 2) + Math.pow(a[7] - b[7], 2)) : null; },
      find: function (q) {   // a name in any language, else the shortest that begins with it
        q = String(q || '').trim().toLowerCase();
        if (!q) return 0;
        if (!find) { find = []; M.s.forEach(function (r) { [1, 2, 11, 12, 13, 14, 15].forEach(function (k) { if (r[k]) find.push([String(r[k]).toLowerCase(), r[0]]); }); }); }
        var hit = find.filter(function (x) { return x[0] === q; })[0] || (q.length > 1 && find.filter(function (x) { return x[0].indexOf(q) === 0; }).sort(function (x, y) { return x[0].length - y[0].length; })[0]);
        return hit ? hit[1] : 0;
      }
    };
  }

  /* what both analyses get, as opiCtx and fitCtx in app/map.js. api: app/dscan-page.js, net: app/net.js, base: the app's address */
  function context(api, net, base, sso) {
    var T = null, ready = null, sys = function () { return T || (T = window.WC_MAP ? systems(window.WC_MAP, api.nameLang) : null); }, ask = function (f, no) { return function (a, b) { var s = sys(); return s ? s[f](a, b) : no; }; };
    var LOC = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
    return Object.assign({}, api.fit(), {
      num: api.num, when: api.when, ago: api.ago, sso: sso,
      isk: function (v) {
        var f = new Intl.NumberFormat(LOC[api.lang()] || 'en-US', { maximumFractionDigits: 1 });
        return v >= 1e12 ? f.format(v / 1e12) + 'T' : v >= 1e9 ? f.format(v / 1e9) + 'B' : v >= 1e6 ? f.format(v / 1e6) + 'M' : api.num(Math.round(v / 1e3)) + 'K';
      },
      esiGet: api.esiGet,
      site: function (path) { return net.fetch(base + path).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); },   // as in app/map.js
      // the ship table, and the systems with it: every analysis waits for this first, and a saved report before it is drawn
      loadShips: function () {
        if (!ready) ready = Promise.all([window.WC_SHIPS ? null : api.loadScript('data/ships.js'), window.WC_MAP ? null : api.loadScript('data/map.js').catch(function () { /* systems stay links to zKillboard */ })]);
        ready.catch(function () { ready = null; });
        return ready;
      },
      sysLink: function (id) { var n = sys() && sys().name(id); return n ? '<a class="link" href="' + esc(base + '#sys=' + (+id)) + '" target="_blank" rel="noopener">' + esc(n) + '</a>' : ''; },
      sysName: ask('name', ''), sysRegion: ask('region', 0), sysSpace: ask('space', ''), sysLy: ask('ly', null), findSys: ask('find', 0), regionName: ask('regionName', ''),
      hereSys: function () { return 0; },
      sizeName: function (n) { var s = window.WCText.sizes; return (s[LANGS.indexOf(api.lang())] || s[1])[n] || s[1][n]; },
      mine: function () { return sso.chars().map(function (c) { return c.name; }); },
      analyse: function (id, name) { window.WCUtil.analyse({ kind: 'character', id: id, name: name }); }
    });
  }

  function start(api, net, base) {
    var A = window.WCSSO, t = api.t, me = document.createElement('span'), msg = document.createElement('p');
    me.className = 'dp-me'; me.hidden = true;
    msg.className = 'note opi-err'; msg.setAttribute('role', 'alert'); msg.hidden = true;
    var end = document.querySelector('.dp-end'), tabs = $('dsTabs');
    if (end) end.insertBefore(me, end.firstChild);
    if (tabs) tabs.parentNode.insertBefore(msg, tabs.nextSibling);   // seen on either tab

    function said(e) {
      var m = String((e && e.message) || e || '');
      return m === 'stay' ? '' : m === 'storage' ? t('dc.storeFail') : m === 'state' ? t('sso.eState') : m === 'timeout' ? t('sso.eTime') : m === 'access_denied' ? t('sso.eDeny') :
        (e && e.name === 'TypeError') || /failed to fetch|networkerror|load failed/i.test(m) ? t('sso.eNet') : t('sso.fail', m);
    }
    function say(s) { msg.textContent = s; msg.hidden = !s; }
    var sso = Object.create(A);
    sso.login = function () { say(''); window.WCUtil.keepText(); return A.login().catch(function (e) { say(said(e)); throw e; }); };
    var c = context(api, net, base, sso);

    function who() {
      var cur = A.current(), all = A.chars();
      me.hidden = !cur;
      me.innerHTML = !cur ? '' : (all.length > 1 ? '<select class="lang" aria-label="EVE">' + all.map(function (x) { return '<option value="' + (+x.id) + '"' + (x.id === cur.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>' :
        '<span class="dp-who">' + esc(cur.name) + '</span>') + '<button type="button" class="mbtn" data-dp-out>' + esc(t('sso.out')) + '</button>';
    }
    me.addEventListener('change', function (e) { A.use(+e.target.value); });
    me.addEventListener('click', function (e) { if (e.target.closest('[data-dp-out]') && A.current()) A.logout(A.current().id); });
    A.on(who);

    if (A.idle) A.idle.start();
    var back = /[?&]state=/.test(location.search);
    function opi(el) {
      var get = function (have, file) { return window[have] ? null : api.loadScript(file).catch(function () { /* that part is left out */ }); };
      return Promise.all([get('WCMbx', 'app/opmbx.js'), get('WCRisk', 'app/oprisk.js'), get('WCCombat', 'app/opcombat.js'), get('WCInsight', 'app/opinsight.js'), get('WCFit', 'app/opfit.js'), window.WCOpIntel ? null : api.loadScript('app/opintel.js')]).then(function () {
        window.WCOpIntel.mount(el, Object.assign({}, c, { asked: window.WCUtil.askKind, toIntel: window.WCUtil.openText, back: function () { window.WCUtil.go('dscan'); }, show: function () { window.WCUtil.go('opi'); } }));
      });
    }
    return A.resume().catch(function (e) { say(said(e)); }).then(function () { who(); return { back: back, setLang: who, ctx: c, opi: opi }; });
  }

  window.WCDscanFight = { start: start, systems: systems, context: context };
})();
