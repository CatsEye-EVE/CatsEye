/* Local intel for the D-scan page (catseye-eve.github.io/d/, app/dscan-page.js): who is in a pasted local list, by
   alliance and corporation, where the largest groups kill most lately, what groups and pilots mostly do and fly
   (app/localact.js), and the optional Lancer and jump freighter check. It answers on that page itself; the full app keeps its own copy in app/map.js (intelRun, renderIntel),
   which adds the map, the camp feed and the pilot analysis. Affiliations come from public ESI, the rest from
   zKillboard, one request at a time. Nothing is stored. */
(function (root) {
  'use strict';
  var ESI = 'https://esi.evetech.net', ESI_DATE = '?compatibility_date=2026-11-19';   // as app/map.js
  var ZK = 'https://zkillboard.com/api/', ZK_GAP = 1000, ZK_WAIT = 120000, ZK_KEEP = 15 * 60000;
  var GROUPS = 15, WHERE = 3, WHERE_N = 5, RISK_MAX = 60, RISK_KM = 5, LANCER = 4594, JUMP_FREIGHTER = 902;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function chunks(a, n) { var out = []; for (var k = 0; k < a.length; k += n) out.push(a.slice(k, k + n)); return out; }
  function later(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  // zKillboard, one request at a time and ZK_GAP apart; after a refusal or an outage nothing more is asked for ZK_WAIT
  function zkQueue(fetcher, gap) {
    var last = Promise.resolve(), at = 0, until = 0, why = '', kept = {}, held = function (e) { e.until = until; e.why = why; return e; };   // the one who asked can say when to try again
    // a dropped connection or a server error is asked once more before everything stops (as zkPump in app/map.js)
    function ask(path, again) {
      var more = function () { return later(gap).then(function () { return ask(path, true); }); };
      at = Date.now();
      return fetcher(ZK + path).then(function (r) { return r.status >= 500 && !again ? more() : r; }, function (e) { if (again) throw e; return more(); });
    }
    return function (path) {
      if (kept[path] && Date.now() - kept[path].at < ZK_KEEP) return kept[path].p;
      var p = last.then(function () {
        if (Date.now() < until) throw held(new Error('zKillboard: waiting'));
        return later(Math.max(0, at + gap - Date.now()));
      }).then(function () { return ask(path); }).then(function (r) {
        if (r.ok) return r.json();
        var e = new Error('HTTP ' + r.status);
        e.none = r.status !== 429 && r.status !== 403 && r.status < 500;   // nothing on record for this one, the rest go on
        throw e;
      }).catch(function (e) { if (kept[path] && kept[path].p === p) delete kept[path]; if (!e.none && !/waiting/.test(e.message)) { until = Date.now() + ZK_WAIT; why = /HTTP (429|403)/.test(e.message) ? 'limit' : 'busy'; held(e); } throw e; });
      kept[path] = { p: p, at: Date.now() }; last = p.catch(function () {});
      return p;
    };
  }

  // one retry after a 5xx
  function post(net, path, body, again) {
    return net.fetch(ESI + path + ESI_DATE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) {
      if (r.status >= 500 && !again) return later(1500).then(function () { return post(net, path, body, true); });
      if (!r.ok) { var e = new Error('ESI ' + r.status); e.status = r.status; throw e; }
      return r.json();
    });
  }
  // names of ids: a failed request is sent once more (post does that for a 5xx), but not when ESI asks for a pause. One id
  // ESI does not know turns the whole list down (404), so halves until it is alone, at most left.n requests
  function named(net, ids, left, again) {
    if (left.n-- <= 0) return Promise.resolve([]);
    return post(net, '/universe/names', ids).catch(function (e) {
      if (!(e && e.status)) return again ? [] : later(1500).then(function () { return named(net, ids, left, true); });
      if (e.status !== 404 || ids.length < 2) return [];
      var h = Math.ceil(ids.length / 2);
      return named(net, ids.slice(0, h), left).then(function (a) { return named(net, ids.slice(h), left).then(function (b) { return a.concat(b); }); });
    });
  }
  // who the names are and which groups they belong to -> {asked, found, groups: [{kind, id, name, chars}], corps, allies, ids, nameOf}
  function lookup(net, names) {
    var chars = [], aff = {}, nameOf = {};
    return Promise.all(chunks(names, 500).map(function (c) { return post(net, '/universe/ids', c); })).then(function (rs) {
      rs.forEach(function (r) { ((r && r.characters) || []).forEach(function (c) { chars.push(c); nameOf[c.id] = c.name; }); });
      return Promise.all(chunks(chars.map(function (c) { return c.id; }), 1000).map(function (c) { return post(net, '/characters/affiliation', c); }));
    }).then(function (rs) {
      var ids = {};
      [].concat.apply([], rs).forEach(function (a) { aff[a.character_id] = a; ids[a.corporation_id] = 1; if (a.alliance_id) ids[a.alliance_id] = 1; });
      // names are optional: groups still show (as ids, linked to zKillboard) when this call fails
      return Promise.all(chunks(Object.keys(ids).map(Number), 1000).map(function (c) { return named(net, c, { n: 20 }); }));
    }).then(function (rs) {
      rs.forEach(function (r) { r.forEach(function (x) { nameOf[x.id] = x.name; }); });
      return groups(names.length, chars, aff, nameOf);
    });
  }
  function groups(asked, chars, aff, nameOf) {
    var by = {}, corps = {};
    chars.forEach(function (c) {
      var a = aff[c.id];
      if (!a) return;
      corps[a.corporation_id] = 1;
      var npc = !a.alliance_id && a.corporation_id < 2000000;   // NPC corporations: 1000000-1999999
      var kind = npc ? 'npc' : a.alliance_id ? 'alliance' : 'corporation', id = npc ? 0 : a.alliance_id || a.corporation_id;
      (by[kind + id] = by[kind + id] || { key: kind + id, kind: kind, id: id, chars: [] }).chars.push(c.id);
    });
    var list = Object.keys(by).map(function (k) { var g = by[k]; g.name = nameOf[g.id] || String(g.id); return g; })
      .sort(function (p, q) { return q.chars.length - p.chars.length || p.name.localeCompare(q.name); });
    return { asked: asked, found: chars.length, groups: list, corps: Object.keys(corps).length, nameOf: nameOf,
      allies: list.filter(function (g) { return g.kind === 'alliance'; }).length, ids: chars.map(function (c) { return c.id; }),
      people: chars.map(function (c) { var a = aff[c.id] || {}; return { id: c.id, name: c.name, corp: a.corporation_id || 0, ally: a.alliance_id || 0 }; }) };
  }
  // zKillboard stats of a group -> its top systems lately: [[id, English name]]
  function whereOf(d) {
    var top = ((d && d.topLists) || []).filter(function (x) { return x.type === 'solarSystem'; })[0];
    return ((top && top.values) || []).map(function (v) { return [+v.solarSystemID, String(v.solarSystemName || v.solarSystemID)]; }).filter(function (x) { return x[0]; }).slice(0, WHERE_N);
  }
  // a pilot's zKillboard stats -> {lz: a Lancer among the ships they kill with most, or one lost; jf: jump freighters killed}
  function riskOf(d, groupOf) {
    var g = (d && d.groups) || {}, lz = !!(g[LANCER] && g[LANCER].shipsLost);
    if (d && Array.isArray(d.recentShips)) d.recentShips.forEach(function (v) {
      if (v.kills > 0 && (+v.groupID || groupOf(v.shipTypeID)) === LANCER) lz = true;
    });
    ((d && d.topAllTime) || []).concat((d && d.topLists) || []).forEach(function (x) {
      (x.data || x.values || []).forEach(function (v) { if (v.shipTypeID && groupOf(v.shipTypeID) === LANCER) lz = true; });
    });
    return { lz: lz, jf: (g[JUMP_FREIGHTER] && g[JUMP_FREIGHTER].shipsDestroyed) || 0 };
  }

  // api: {t, num, lang(), nameLang(), when(ms), ago(ms), loadScript(src)}, net: app/net.js, app: the full app's address
  function view(api, net, app) {
    var t = api.t, box = null, job = null, zk = api.queue ? api.queue() : zkQueue(net.fetch, ZK_GAP), risk = {}, done = function (r) { if (api.localDone) api.localDone(r); }, names = null;
    var shipG = null;
    function ships() {   // type id -> group id, from the ship table the d-scan reader uses
      return (root.WC_SHIPS ? Promise.resolve() : api.loadScript('data/ships.js')).then(function () {
        var D = root.WC_SHIPS; shipG = {};
        D.t.forEach(function (r) { shipG[r[0]] = D.g[r[1]][0]; });
      }, function () { shipG = {}; });
    }
    // what they mostly do and fly (app/localact.js), read by itself once the list is there; without that file the list is as before
    var act = null;
    function acts(me) {
      (root.WCLocalAct ? Promise.resolve() : api.loadScript('app/localact.js')).then(function () {
        if (!act) act = root.WCLocalAct.view({ t: t, num: api.num, lang: api.lang, nameLang: api.nameLang, el: function () { return box; }, redraw: render, loadShips: ships,
          zk: function (url) { return zk(url.replace(ZK, '')).catch(function (e) { if (e && e.none) e.stop = false; throw e; }); },
          where: function (g) { if (job && !job.where[g.key]) where(job, g); },
          mine: function () { return (api.mine ? api.mine() : []).concat(api.load ? api.load('intelMe', []) : []); } });
        if (me === job) act.start(me.res);
      }).catch(function () { /* the list stands without it */ });
    }
    function clear() { job = null; if (act) act.stop(); if (box) box.innerHTML = ''; done(null); }
    function run(names, from) {
      if (job && job.busy && job.key === names.join('\n')) return;
      var me = job = { busy: true, key: names.join('\n'), from: from || 0, res: null, err: '', where: {}, risk: null };
      if (act) act.stop();
      render(); done(null);
      lookup(net, names).then(function (r) {
        me.res = r; me.busy = false;
        if (me !== job) return;
        r.groups.filter(function (g) { return g.kind !== 'npc'; }).slice(0, WHERE).forEach(function (g) { where(me, g); });
        render(); done(r); acts(me);
      }).catch(function (e) { me.busy = false; me.err = String((e && e.message) || e); if (me === job) render(); });
    }
    function where(me, g) {
      me.where[g.key] = { loading: true };
      zk('stats/' + g.kind + 'ID/' + g.id + '/kills/').then(whereOf, function () { return []; }).then(function (l) {
        me.where[g.key] = { list: l };
        if (me === job) render();
        l.forEach(function (x) { localName(x[0], x[1]); });
      });
    }
    // the client's own names of systems (Korean and Japanese clients translate them; codes like C-N4OD are the same in
    // every language), from the map's table: loaded only when such a name is on the list
    var COL = { ko: 1, ja: 12 };
    function localName(id, en) {
      var col = COL[api.nameLang() || api.lang()];
      if (!col || !/[a-z]/.test(en)) return;
      if (names === null) {
        names = {};
        (root.WC_MAP ? Promise.resolve() : api.loadScript('data/map.js')).then(function () { root.WC_MAP.s.forEach(function (r) { names[r[0]] = r; }); render(); }, function () {});
      }
    }
    function sysText(x) { var r = names && names[x[0]], col = COL[api.nameLang() || api.lang()]; return (r && col && r[col]) || x[1]; }
    function riskRun() {
      var me = job;
      if (!me || !me.res || me.risk) return;
      var R = me.risk = { ids: me.res.ids.slice(0, RISK_MAX), busy: true, err: '' }, todo = R.ids.filter(function (id) { return !risk[id]; });
      render();
      var next = function () {
        if (!todo.length || me !== job) return null;
        var id = todo.shift();
        return zk('stats/characterID/' + id + '/kills/').then(function (d) {
          var x = risk[id] = riskOf(d, function (ty) { return shipG[ty] || 0; });
          if (me === job) render();
          // the jump freighter killmails themselves, newest first, for links
          return x.jf && me === job ? zk('kills/characterID/' + id + '/groupID/' + JUMP_FREIGHTER + '/').then(function (l) {
            x.km = (Array.isArray(l) ? l : []).map(function (k) { return +k.killmail_id; }).filter(Boolean).sort(function (p, q) { return q - p; }).slice(0, RISK_KM);
          }) : null;
        }).catch(function (e) { if (!e.none) throw e; risk[id] = risk[id] || { lz: false, jf: 0 }; }).then(function () { if (me === job) render(); return next(); });
      };
      (shipG ? Promise.resolve() : ships()).then(next).catch(function (e) { R.err = String((e && e.message) || e); }).then(function () { R.busy = false; if (me === job) render(); });
    }

    function link(kind, id, text) { return '<a class="zk" href="https://zkillboard.com/' + kind + '/' + (+id) + '/" target="_blank" rel="noopener" title="zKillboard">' + esc(text) + '</a>'; }
    function tip(s) { return '<details class="tip"><summary>' + esc(t('tip.local')) + '</summary><p class="note">' + esc(s) + '</p></details>'; }
    function note(s) { return '<p class="note">' + esc(s) + '</p>'; }
    function whereHtml(w) {
      if (!w) return '';
      if (w.loading) return '<div class="intel-where note">' + esc(t('loadingShort')) + '</div>';
      if (!w.list.length) return '';
      return '<div class="intel-where"><span class="note">' + esc(t('intel.where')) + '</span> ' + w.list.map(function (x) {
        return '<a class="zk" href="' + esc(app + '#sys=' + x[0]) + '" target="_blank" rel="noopener">' + esc(sysText(x)) + '</a>';
      }).join(' · ') + '</div>';
    }
    function riskHtml(r) {
      var R = job.risk, h = '<div class="intel-risk"><div class="fac-sub">' + esc(t('risk.title')) + '</div>';
      if (!R) h += '<button type="button" class="link" data-lc-risk>' + esc(t('risk.run', Math.min(RISK_MAX, r.ids.length))) + '</button>';
      else {
        var done = R.ids.filter(function (id) { return risk[id]; }), hits = done.filter(function (id) { return risk[id].lz || risk[id].jf; })
          .sort(function (p, q) { return risk[q].lz - risk[p].lz || risk[q].jf - risk[p].jf; });
        h += note(R.busy ? t('risk.prog', done.length, R.ids.length) : t('risk.done', done.length, hits.length)) + hits.map(function (id) {
          var x = risk[id], tag = function (s) { return '<span class="lz-tag">' + esc(s) + '</span>'; };
          return '<div>' + link('character', id, r.nameOf[id] || id) + (x.lz ? ' ' + tag(t('risk.lz')) : '') + (x.jf ? ' ' + tag(t('risk.jf', api.num(x.jf))) : '') +
            (x.km && x.km.length ? ' <span class="risk-km note">' + esc(t('risk.km')) + ' ' + x.km.map(function (k, n) { return link('kill', k, String(n + 1)); }).join(' · ') + '</span>' : '') + '</div>';
        }).join('') + (R.err ? note(t('intel.err', R.err)) : '');
      }
      return h + '</div>';
    }
    function html() {
      if (!job) return '';
      if (job.busy) return note(t('loadingShort'));
      if (job.err) return note(t('intel.err', job.err));
      var r = job.res, max = r.groups.length ? r.groups[0].chars.length : 1;
      return (job.from ? '<p class="ds-from">' + esc(t('share.from', api.when(job.from), api.ago(job.from))) + '</p>' : '') +
        '<p class="intel-sum">' + esc(t('intel.sum', r.found, r.allies, r.corps)) + (r.asked > r.found ? ' · ' + esc(t('intel.miss', r.asked - r.found)) : '') + '</p>' +
        '<ul class="intel-list">' + r.groups.slice(0, GROUPS).map(function (g) {
          var logo = g.kind === 'npc' ? '<span class="intel-logo"></span>' : '<img class="intel-logo" src="https://images.evetech.net/' + g.kind + 's/' + (+g.id) + '/logo?size=32" width="20" height="20" alt="" loading="lazy">';
          return '<li><div class="intel-row"><span></span>' + logo + '<span class="intel-name">' + (g.kind === 'npc' ? esc(t('intel.npc')) : link(g.kind, g.id, g.name) + (api.analyse ? ' <button type="button" class="link opi-go" data-opi="' + esc(g.kind + ':' + g.id) + '" title="' + esc(t('opi.goTip')) + '">' + esc(t('opi.run')) + '</button>' : '')) + '</span>' +
            '<span class="intel-bar"><i style="width:' + Math.max(4, Math.round(g.chars.length / max * 100)) + '%"></i></span><span class="num">' + g.chars.length + '</span></div><div class="intel-more">' + (act ? act.groupHtml(g) : '') + whereHtml(job.where[g.key]) + '</div></li>';
        }).join('') + '</ul>' + (r.groups.length > GROUPS ? note(t('gc.more', r.groups.length - GROUPS)) : '') +
        (act ? act.pilotsHtml() : '') + (r.ids.length ? riskHtml(r) : '') + tip(t('intel.note') + ' ' + t('risk.note', RISK_MAX));
    }
    function render() {
      if (!box) return;
      var open = {}, name = function (d) { return d.dataset.k || d.querySelector('summary').textContent; };
      [].forEach.call(box.querySelectorAll('details'), function (d) { open[name(d)] = d.open; });
      box.innerHTML = '<div class="intel-out">' + html() + '</div>';
      [].forEach.call(box.querySelectorAll('details'), function (d) { if (open[name(d)] != null) d.open = open[name(d)]; });   // an answer that comes in does not fold an open note
    }
    return {
      mount: function (el) { box = el; box.addEventListener('click', function (e) {
        if (act && act.click(e.target)) return;
        var b = e.target.closest('[data-opi]'), g = b && job && job.res && job.res.groups.filter(function (x) { return x.kind + ':' + x.id === b.dataset.opi; })[0];
        if (e.target.closest('[data-lc-risk]')) riskRun(); else if (g && api.analyse) api.analyse({ kind: g.kind, id: g.id, name: g.name });
      }); },
      run: run, clear: clear, busy: function () { return !!(job && job.busy); }, render: render
    };
  }

  root.WCLocalIntel = { view: view, lookup: lookup, groups: groups, whereOf: whereOf, riskOf: riskOf, zkQueue: zkQueue };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCLocalIntel;
})(typeof window !== 'undefined' ? window : globalThis);
