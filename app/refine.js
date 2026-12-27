/* Industry tab, two pages: Reprocessing (is each item worth more sold as it is, or reprocessed?) and Compressed ore (how much
   cheaper the minerals wanted are when bought as ore). Names, prices and the search for the cheapest ore come from
   app/appraisal.js; both pages share the place, the tax and the skills set here.
   Yields (game data of 2026-12-24, ESI dogma; formula as on EVE University "Reprocessing"):
   - ore and ice: base x security x structure x (1 + 3% Reprocessing) x (1 + 2% Reprocessing Efficiency) x (1 + 2% the ore's own
     skill) x (1 + implant). Base 50%, with a T1 rig 51%, T2 53%; the rig counts 1.06 times in low-sec, 1.12 times in null-sec and
     wormholes; Athanor 1.02, Tatara 1.055. NPC stations: 50%, no rig, no structure bonus
   - modules, ships and the like: 50% x (1 + 2% Scrapmetal Processing), the same everywhere
   - compressed gas: 80%, Athanor +4, Tatara +10, +1 per level of Gas Decompression Efficiency; not at NPC stations
   Tax: the owner's rate on the materials that come out, at the game's adjusted prices (ESI /markets/prices). NPC stations take 5%,
   nothing from a standing of 6.67.
   Settings: 'refine' (goes with the sync). The pasted list 'reIn' and the amounts 'oreNeed' stay on this device.
   window.WCRefine in a page, module.exports in Node (the pure parts, for the tests). */
(function (root) {
  'use strict';
  var PLACES = ['tatara', 'athanor', 'other', 'npc', 'own'], SECS = ['null', 'low', 'high'], RIGS = [2, 1, 0], IMPS = [0, 1, 2, 4], SIDES = ['buy', 'sell'];
  var SEC = { 'null': 1.12, low: 1.06, high: 1 }, RIG = [0.5, 0.51, 0.53], STRUCT = { athanor: 1.02, tatara: 1.055 }, GAS = { athanor: 0.04, tatara: 0.1 };
  var S_RE = 3385, S_EFF = 3389, S_SCRAP = 12196, S_GAS = 62452;
  var ORES = [60377, 60378, 60379, 60380, 60381, 12189, 18025, 46152, 46153, 46154, 46155, 46156], SKILLS = [S_RE, S_EFF].concat(ORES, S_SCRAP, S_GAS);
  var NAMED = { tatara: 35836, athanor: 35835 };            // structures whose names the item list has
  var MINERALS = [34, 35, 36, 37, 38, 39, 40, 11399], N_MAX = 1e12, NEED_MAX = 60, TEXT_KEEP = 20000;
  var ESI = 'https://esi.evetech.net/latest/markets/prices/?datasource=tranquility', ADJ_TTL = 3600000;
  var ICON = 'https://images.evetech.net/types/';

  // ---------- yields ----------
  function lv(sk, id) { var v = sk ? sk[id] : 0; return v >= 0 && v <= 5 ? Math.floor(v) : 0; }
  // F: {place, rig 0-2, sec, imp, sk: {skill: level}, own: {ore, gas, scrap}}; skill: the ore's own processing skill
  function oreYield(F, skill) {
    if (F.place === 'own') return F.own.ore;
    var up = F.place === 'npc' ? 0.5 : RIG[F.rig] * (F.rig ? SEC[F.sec] : 1) * (STRUCT[F.place] || 1);
    return up * (1 + 0.03 * lv(F.sk, S_RE)) * (1 + 0.02 * lv(F.sk, S_EFF)) * (1 + 0.02 * lv(F.sk, skill)) * (1 + F.imp / 100);
  }
  function scrapYield(F) { return F.place === 'own' ? F.own.scrap : 0.5 * (1 + 0.02 * lv(F.sk, S_SCRAP)); }
  function gasYield(F) { return F.place === 'own' ? F.own.gas : F.place === 'npc' ? 0 : 0.8 + (GAS[F.place] || 0) + 0.01 * lv(F.sk, S_GAS); }
  // D: data/reproc.js -> of(type, kind), kinds as there: 0 scrap, 1 ore and ice, 2 gas
  function yields(F, D) {
    var by = {};
    Object.keys(D.s || {}).forEach(function (s) { D.s[s].forEach(function (x) { by[x] = +s; }); });
    return function (type, kind) { return kind === 1 ? oreYield(F, by[type]) : kind === 2 ? gasYield(F) : scrapYield(F); };
  }
  // lowest and highest ore yield over the ore skills
  function oreRange(F) { var l = ORES.map(function (s) { return oreYield(F, s); }); return [Math.min.apply(null, l), Math.max.apply(null, l)]; }

  // ---------- reprocess or sell ----------
  // A: app/appraisal.js; rows [{type, n}]; quotes {type: {buy, sell}}; adj {type: adjusted price}; tax: share; side 'buy' | 'sell'
  // -> {rows: [{type, n, asIs, re, tax, diff, pick: 're' | 'sell' | 'no' (cannot be reprocessed) | 'none' (no price), out, lot, y}],
  //     asIs, all (everything reprocessed that can be), best, missing: [type], noAdj: [type]}
  function compare(A, rows, quotes, adj, D, of, tax, side) {
    var miss = {}, bare = {}, sum = { asIs: 0, all: 0, best: 0 };
    var worth = function (type, n) { var u = A.unit(quotes[type], side, 'now'); if (u == null) { miss[type] = 1; return null; } return u * n; };
    var list = A.merge(rows).map(function (r) {
      var m = D.m[r.type], y = m ? of(r.type, m[1]) : 0, x = { type: r.type, n: r.n, asIs: worth(r.type, r.n), re: null, tax: 0, diff: null, pick: 'no', out: [], lot: m ? m[0] : 0, y: y };
      if (m && y > 0 && r.n >= m[0]) {
        x.out = A.reprocess([r], D, { of: of }).rows;
        var isk = 0;
        x.out.forEach(function (o) {
          var v = worth(o.type, o.n);
          if (v == null || isk == null) isk = null; else isk += v;
          if (o.type === r.type || !(tax > 0)) return;       // units short of a batch are not reprocessed
          var a = adj && adj[o.type] > 0 ? adj[o.type] : A.unit(quotes[o.type], 'sell', 'now') || A.unit(quotes[o.type], 'buy', 'now');
          if (!(adj && adj[o.type] > 0)) bare[o.type] = 1;
          x.tax += (a || 0) * o.n * tax;
        });
        x.re = isk == null ? null : isk - x.tax;
        x.diff = x.re == null || x.asIs == null ? null : x.re - x.asIs;
        x.pick = x.diff == null ? 'none' : x.diff > 0 ? 're' : 'sell';
      } else if (x.asIs == null) x.pick = 'none';
      sum.asIs += x.asIs || 0;
      sum.all += x.re != null ? x.re : x.asIs || 0;
      sum.best += x.pick === 're' ? x.re : x.asIs != null ? x.asIs : x.re || 0;
      return x;
    });
    return { rows: list, asIs: sum.asIs, all: sum.all, best: sum.best, missing: Object.keys(miss).map(Number), noAdj: Object.keys(bare).map(Number) };
  }
  // what the chosen rows give together
  function gives(rows) {
    var at = {}, out = [];
    rows.forEach(function (r) { r.out.forEach(function (o) { if (at[o.type]) at[o.type].n += o.n; else out.push(at[o.type] = { type: o.type, n: o.n }); }); });
    return out;
  }
  // Use a continuous cost for the ore search. Bill whole outputs per stack as in reprocess().
  function lotTax(D, of, adj, quotes, tax) {
    return function (type, lots) {
      var m = D.m[type], y, s = 0;
      if (!m || !(tax > 0)) return 0;
      y = of(type, m[1]);
      for (var k = 2; k < m.length; k += 2) {
        var amount = lots == null ? m[k + 1] * y : Math.floor(lots * m[k + 1] * y + 1e-6);
        var price = adj && adj[m[k]] || quotes && quotes[m[k]] || 0;
        if (lots != null && amount && !price) return null;
        s += amount * price;
      }
      return s * tax;
    };
  }

  // ---------- settings ----------
  function num(v, lo, hi, def) { return typeof v === 'number' && isFinite(v) && v >= lo && v <= hi ? v : def; }
  // s: what was saved, a: the appraisal's own settings (its first start here takes them over)
  function readCfg(s, a, C) {
    var first = !s || typeof s !== 'object', q = first ? {} : s, old = first && a && typeof a === 'object' ? a : {}, own = q.own && typeof q.own === 'object' ? q.own : {}, sk = {};
    var pick = function (v, list, def) { return list.indexOf(v) >= 0 ? v : def; };
    var nums = function (v, all) { return Array.isArray(v) ? v.filter(function (x, i) { return all.indexOf(x) >= 0 && v.indexOf(x) === i; }) : all.slice(); };
    SKILLS.forEach(function (id) { var v = q.sk && q.sk[id]; sk[id] = v >= 0 && v <= 5 ? Math.floor(v) : 5; });
    // a yield typed in the appraisal stays what it was
    var typed = C.oreYield(num(old.ore, 0.01, 1, 0)), mine = typed && Object.keys(C.YIELD).every(function (k) { return C.YIELD[k] !== typed; });
    return {
      hub: pick(q.hub || old.hub, C.HUBS, 'jita'), side: pick(q.side, SIDES, 'buy'),
      place: pick(q.place, PLACES, mine ? 'own' : 'tatara'), rig: pick(q.rig, RIGS, 2), sec: pick(q.sec, SECS, 'null'), imp: pick(q.imp, IMPS, 0),
      tax: num(q.tax, 0, 100, 0), taxNpc: num(q.taxNpc, 0, 100, 5),
      own: { ore: num(own.ore, 0, 1, typed || Math.round(C.YIELD['null'] * 1e4) / 1e4), gas: num(own.gas, 0, 1, num(old.gas, 0.01, 1, 0.95)), scrap: num(own.scrap, 0, 1, num(old.scrap, 0.01, 1, 0.55)) },
      char: q.char === 0 || q.char > 0 ? q.char : null, sk: sk,        // char null: the character logged in, 0: set by hand
      pay: pick(q.pay || old.pay, C.PAY, 'fill'), ship: num(first ? old.ship : q.ship, 0, 1e9, 0), coll: num(first ? old.coll : q.coll, 0, 100, 0),
      cls: nums(first ? old.cls : q.cls, C.CLASSES.map(function (_, i) { return i; })), grd: C.gradesOf(first ? old : q), six: 1, min: (first ? old.min : q.min) === true
    };
  }
  function readNeed(v) {
    var seen = {};
    return (Array.isArray(v) ? v : []).filter(function (x) {
      return Array.isArray(x) && x[0] > 0 && Number.isSafeInteger(x[0]) && Number.isSafeInteger(x[1]) && x[1] > 0 && x[1] <= N_MAX && !seen[x[0]] && (seen[x[0]] = 1);
    }).slice(0, NEED_MAX).map(function (x) { return { type: x[0], n: x[1] }; });
  }

  // ---------- pages ----------
  var api = null, cfg = null, D = null, adj = null, adjAt = 0, adjReq = null, adjBad = false;
  var P = { re: null, ore: null };                          // the two boxes, once open
  var re = { job: 0, rows: null, fails: [], quotes: {}, busy: '', say: '', books: null, at: 0 }, open = {}, filter = '', sort = { k: 'diff', dir: -1 };
  var ore = { job: 0, busy: false, say: '', x: null }, need = [], fails = [];
  var skState = '', skChar = 0, skGot = null, fold = {}, held = false, timer = {};
  function A() { return root.WCAppraisal; }
  function t() { return api.t.apply(null, arguments); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function sso() { return api.sso || root.WCSSO || null; }
  function whole(v) { return A().nf(Math.round(v), 0); }
  function share(v) { return A().nf(v * 100, 2) + '%'; }
  function name(type) { return A().typeName(type); }
  function names(l) { return l.slice(0, 5).map(name).join(', ') + (l.length > 5 ? ' ' + t('ap.andMore', A().nf(l.length - 5, 0)) : ''); }
  function few(n) { return n === 1 ? 1 : A().nf(n, 0); }
  function store() { api.save('refine', cfg); }
  function taxNow() { return (cfg.place === 'npc' ? cfg.taxNpc : cfg.tax) / 100; }
  function decimal(s) { var v = parseFloat(String(s).replace(/\s/g, '').replace(',', '.')); return isFinite(v) ? v : NaN; }
  function pic(type, px) { return '<img src="' + ICON + (+type) + '/icon?size=' + (px > 32 ? 64 : 32) + '" alt="" width="' + px + '" height="' + px + '" loading="lazy">'; }
  function item(type) {
    var x = pic(type, 24) + '<span>' + esc(name(type)) + '</span>';
    return api.openItem ? '<button type="button" class="link icl" data-rfitem="' + (+type) + '" title="' + esc(t('ap.openItem')) + '">' + x + '</button>' : '<span class="icl">' + x + '</span>';
  }

  // the game's own prices, which the tax is taken on
  function loadAdj() {
    if (adj && Date.now() - adjAt < ADJ_TTL) return Promise.resolve();
    if (!adjReq) {
      adjReq = root.WCNet.fetch(ESI).then(function (r) { if (!r.ok) throw new Error('ESI ' + r.status); return r.json(); }).then(function (l) {
        var m = {};
        (Array.isArray(l) ? l : []).forEach(function (x) { if (x.adjusted_price > 0) m[x.type_id] = x.adjusted_price; });
        adj = m; adjAt = Date.now(); adjReq = null; adjBad = false;
      }).catch(function () { adjReq = null; adjBad = true; });      // the hub's prices stand in, and the page says so
    }
    return adjReq;
  }
  function taxNote(key) {
    return t(key) + (adjBad && adj && key !== 'rfn.taxNone' ? ' ' + t('rfn.taxOld', api.when(adjAt)) : '');
  }
  function needAdj() { return taxNow() > 0 ? loadAdj() : Promise.resolve(); }

  // ---------- the character's skills ----------
  function who() {
    var s = sso(), l = s && s.chars ? s.chars() : [], cur = s && s.current ? s.current() : null;
    if (cfg.char) return l.some(function (c) { return c.id === cfg.char; }) ? cfg.char : 0;
    return cfg.char === null && cur && s.enabled('skill', cur.id) ? cur.id : 0;
  }
  function skillLevels(body) {
    var by = {}, out = {};
    ((body && body.skills) || []).forEach(function (s) { by[s.skill_id] = s.active_skill_level != null ? s.active_skill_level : s.trained_skill_level; });
    SKILLS.forEach(function (id) { out[id] = lv(by, id); });
    return out;
  }
  function loadSkills() {
    var s = sso(), id = who();
    if (!id) { skState = ''; skGot = null; skChar = 0; return; }
    if (skChar === id && skState !== 'bad' || !s.enabled('skill', id)) return;
    skState = 'wait'; skChar = id; skGot = null;
    s.esi('/characters/' + id + '/skills/', { char: id }).then(function (r) {
      if (who() !== id) return;
      skGot = skillLevels(r.body); skState = 'ok'; cfg.sk = Object.assign({}, skGot);
      forms(); changed();   // not saved: with the sync on, devices with different characters would overwrite each other for ever
    }, function () { if (who() === id) { skState = 'bad'; forms(); } });
  }

  // ---------- the form both pages have ----------
  function opts(list, cur) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function sel(k, list, label, now) { return '<label class="pi-f"><span>' + esc(label) + '</span><select data-rf="' + k + '">' + opts(list, now === undefined ? cfg[k] : now) + '</select></label>'; }
  function inp(k, label, v) { return '<label class="pi-f"><span>' + esc(label) + '</span><input type="text" inputmode="decimal" autocomplete="off" data-rf="' + k + '" value="' + esc(v) + '"></label>'; }
  function plain(v) { return String(Math.round(v * 1e4) / 1e4); }
  function placeName(p) { return NAMED[p] ? name(NAMED[p]) : t('rfn.place.' + p); }
  function secName(k) { return t(k === 'null' ? 'rfn.nullwh' : 'ap.cls.' + k); }
  function hubSel() { return sel('hub', A().HUBS.map(function (k) { return [k, A().marketName(k)]; }), t('mkt.hub')); }
  function placeLine() {
    var p = cfg.place;
    return [placeName(p)].concat(p === 'npc' || p === 'own' ? [] : [t(cfg.rig ? 'rfn.rigT' : 'rfn.rig0', cfg.rig)], p !== 'npc' && p !== 'own' && cfg.rig ? [secName(cfg.sec)] : [], [t('rfn.taxAt', A().nf(taxNow() * 100, 2) + '%')]).join(' · ');
  }
  function yieldLine(k) {
    var r = oreRange(cfg), g = gasYield(cfg), o = r[1] - r[0] < 5e-5 ? share(r[1]) : share(r[0]) + '–' + share(r[1]);
    return k === 'ore' ? t('rfn.at', o) : t('rfn.yield', o, share(scrapYield(cfg)), g ? share(g) : '–');
  }
  function placeForm() {
    var p = cfg.place, up = p !== 'npc' && p !== 'own', rig = function (n) { return [n, n ? 'T' + n : t('rfn.none')]; };
    return '<details class="pi-skd rf-fold" data-rffold="place"' + (isOpen('place') ? ' open' : '') + '><summary><b>' + esc(t('rfn.where')) + '</b> <span class="rf-sum">' + esc(placeLine()) + '</span></summary><div class="pi-set">' +
      sel('place', PLACES.map(function (k) { return [k, placeName(k)]; }), t('rfn.place')) +
      (up ? sel('rig', RIGS.map(rig), t('rfn.rig')) + (cfg.rig ? sel('sec', SECS.map(function (k) { return [k, secName(k)]; }), t('ap.where')) : '') : '') +
      (p === 'own' ? inp('ownOre', t('rfn.ownOre'), plain(cfg.own.ore * 100)) + inp('ownScrap', t('rfn.ownScrap'), plain(cfg.own.scrap * 100)) + inp('ownGas', t('rfn.ownGas'), plain(cfg.own.gas * 100)) :
        sel('imp', IMPS.map(function (n) { return [n, n ? '+' + n + '%' : t('rfn.none')]; }), t('rfn.imp'))) +
      inp('tax', t('rfn.tax'), plain(taxNow() * 100)) + '</div><p class="note">' + esc(t(p === 'npc' ? 'rfn.taxNpc' : 'rfn.taxTip')) + '</p></details>';
  }
  function skillForm() {
    if (cfg.place === 'own') return '';
    var s = sso(), chars = s && s.chars ? s.chars() : [], id = who(), h = '';
    var off = skGot && skState === 'ok' && SKILLS.some(function (k) { return cfg.sk[k] !== skGot[k]; });
    if (!id) h = s && s.available && s.available() ? '<span class="pi-skh">' + esc(t(chars.length ? 'pi.skPick' : 'pi.loginTip')) + '</span>' : '';
    else if (!s.enabled('skill', id)) h = '<button type="button" class="link" data-rfgrant>' + esc(t('sso.skillGrant')) + '</button>';
    else if (skState === 'ok') h = off ? '<span class="pi-skh pi-skc">✎ ' + esc(t('pi.skChanged')) + '</span><button type="button" class="link" data-rfreset>' + esc(t('pi.skReset')) + '</button>' : '<span class="pi-skh pi-sko">✓ ' + esc(t('pi.skAuto')) + '</span>';
    else h = '<span class="pi-skh' + (skState === 'bad' ? ' pi-skb' : '') + '">' + esc(t(skState === 'bad' ? 'pi.skillsBad' : 'pi.skillsWait')) + '</span>';
    return '<div class="rf-who">' + (chars.length ? sel('char', [[0, t('pi.manual')]].concat(chars.map(function (c) { return [c.id, c.name]; })), t('pi.char'), id) : '') + '<p class="pi-skl" aria-live="polite">' + h + '</p></div>' +
      '<details class="pi-skd rf-fold" data-rffold="sk"' + (isOpen('sk') ? ' open' : '') + '><summary>' + esc(t(id ? 'pi.skEdit' : 'pi.skLv')) + '</summary><div class="pi-set">' +
      SKILLS.map(function (k) { return '<label class="pi-f"><span>' + esc(name(k)) + '</span><select data-rfsk="' + k + '">' + opts([0, 1, 2, 3, 4, 5].map(function (n) { return [n, n]; }), cfg.sk[k]) + '</select></label>'; }).join('') + '</div></details>';
  }
  function wide() { return !!(root.matchMedia && root.matchMedia('(min-width: 1100px)').matches); }
  function isOpen(k) { return fold[k] != null ? fold[k] : k === 'place' && wide(); }
  function common(k) { return placeForm() + skillForm() + '<p class="note rf-yield">' + esc(yieldLine(k)) + '</p>'; }
  // what finds the focused control again after its part of the page is written anew
  function spot(box) {
    var n = document.activeElement;
    if (!n || !box || !box.contains(n)) return null;
    if (n.tagName === 'SUMMARY') return '[data-rffold="' + n.parentNode.dataset.rffold + '"] > summary';
    var a = Array.prototype.filter.call(n.attributes, function (x) { return /^data-rf/.test(x.name); })[0];
    return n.id ? '#' + n.id : a ? '[' + a.name + '="' + a.value + '"]' : null;
  }
  function write(el, html) {
    var s = spot(el), n;
    el.innerHTML = html;
    if (s && (n = el.querySelector(s))) n.focus({ preventScroll: true });
  }
  function forms() { ['re', 'ore'].forEach(function (k) { if (P[k] && P[k].ready) write(P[k].querySelector('.rf-common'), common(k)); }); }
  // a setting both pages count with
  function changed() {
    needAdj().then(function () { paint('re'); });
    paint('re');
    if (ore.x || ore.busy) later('find');
  }
  // one column (phones): the answer comes up under the button that asked for it
  function reveal(id) {
    var n = $(id), r = n.getBoundingClientRect();
    if (n.firstChild && r.top > root.innerHeight * 0.6) n.scrollIntoView({ block: 'start', behavior: root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function later(k) {
    if (timer[k]) { if (k !== 'find') return; clearTimeout(timer[k]); }
    timer[k] = setTimeout(function () {
      timer[k] = 0;
      if (held) later(k); else if (k === 'find') find(); else paint(k);
    }, k === 'find' ? 400 : 150);
  }

  // ---------- reprocessing ----------
  function reMarkup() {
    return '<div class="card util-own rf"><h2 class="util-h" id="reH"></h2><p class="note" id="reWhat"></p><div class="ds-wrap gk-wrap ap-wrap rf-wrap"><div class="ds-inp ap-inp rf-in">' +
      '<textarea id="reIn" class="intel-in" rows="7" spellcheck="false" autocomplete="off" maxlength="200000"></textarea>' +
      '<div class="actions intel-btns"><button type="button" class="mbtn btn-do" id="reRun"></button><button type="button" id="reClear"></button></div><p class="note" id="reSay" role="status"></p>' +
      '</div><div class="ds-out" id="reOut"></div><div class="rf-set"><div class="pi-set" id="reTop"></div><div class="rf-common"></div></div></div></div>';
  }
  function reTexts() {
    $('reH').textContent = t('ap.tab.re'); $('reWhat').textContent = t('rfn.re.what');
    $('reIn').placeholder = t('ap.ph'); $('reIn').setAttribute('aria-label', t('ap.tab.re'));
    $('reRun').textContent = t('rfn.re.run'); $('reClear').textContent = t('intel.clear');
    $('reSay').textContent = re.say ? t(re.say) : '';
    write($('reTop'), hubSel() + sel('side', [['buy', t('pi.sellB')], ['sell', t('pi.sellS')]], t('pi.sell')));
  }
  function reSay(k) { re.say = k; if ($('reSay')) $('reSay').textContent = k ? t(k) : ''; }
  function runRe(asked) {
    var id = ++re.job, text = $('reIn').value, alive = function () { return id === re.job; };
    reSay(''); re.rows = null; re.fails = []; re.quotes = {}; re.books = null; open = {}; filter = '';
    if (!text.trim()) { re.busy = ''; reSay('ap.empty'); paint('re'); return Promise.resolve(); }
    re.busy = 'run'; paint('re');
    return A().items().then(A().materials).then(function (d) {
      if (!alive()) return null;
      D = d;
      var p = A().parse(text, A().lookup);
      if (!p.rows.length) { re.busy = ''; reSay('ap.none'); paint('re'); return null; }
      var rows = A().merge(p.rows), all = rows.slice();
      // every material that could come out, whatever the yields are set to later
      rows.forEach(function (r) { var m = D.m[r.type]; if (m) for (var k = 2; k < m.length; k += 2) all.push({ type: m[k], n: Math.max(1, Math.floor(r.n / m[0]) * m[k + 1]) }); });
      re.rows = rows; re.fails = p.fails; re.busy = 'price';
      return needAdj().then(function () {
        return A().price(cfg.hub, all, re, alive, function () { var first = re.busy; re.busy = ''; re.at = re.pricedAt; if (first && asked === true) { paint('re'); reveal('reOut'); } else later('re'); });
      }).then(function () { if (alive()) { re.busy = ''; paint('re'); } });
    }).catch(function () { if (alive()) { re.busy = ''; re.rows = null; reSay('ap.failed'); paint('re'); } });
  }
  function card(label, v, sub, on) {
    return '<div class="rf-card' + (on ? ' on' : '') + '"><span>' + esc(label) + '</span><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }
  function plus(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + whole(Math.abs(v)); }
  var BADGE = { re: 'ap.tab.re', sell: 'rfn.asIs', no: 'rfn.cannot', none: 'rfn.noPrice' };
  function th(k, label, cls) {
    var on = sort.k === k;
    return '<th' + (cls ? ' class="' + cls + '"' : '') + (on ? ' aria-sort="' + (sort.dir > 0 ? 'ascending' : 'descending') + '"' : '') + '><button type="button" class="sortbtn' + (on ? ' on' : '') + '" data-rfsort="' + k + '">' + esc(label) + (on ? (sort.dir > 0 ? ' ▲' : ' ▼') : '') + '</button></th>';
  }
  function reRow(r) {
    var o = !!open[r.type], cell = function (l, html, cls) { return '<td class="cnum' + (cls || '') + '" data-l="' + esc(l) + '">' + html + '</td>'; };
    var why = r.pick !== 'no' || !r.lot ? '' : r.y > 0 ? t('rfn.lot', few(r.lot)) : t('rfn.gasNpc');
    var h = '<tr class="rf-' + r.pick + '"><td class="cname"><div class="rf-n"><button type="button" class="pi-more" data-rfmore="' + r.type + '" aria-expanded="' + o + '" aria-label="' + esc(t('rfn.more')) + '" title="' + esc(t('rfn.more')) + '"' + (r.out.length ? '' : ' disabled') + '>' + (o ? '−' : '+') + '</button>' +
      '<div><div class="rf-i">' + item(r.type) + '<span class="rf-x">×' + A().nf(r.n, 0) + '</span></div>' + (why ? '<small class="rf-why">' + esc(why) + '</small>' : '') + '</div></div></td>' +
      '<td class="rf-v"><span class="rf-badge">' + esc(t(BADGE[r.pick])) + '</span></td>' +
      cell(t('rfn.asIs'), r.asIs == null ? '–' : whole(r.asIs), r.pick === 'sell' ? ' rf-hi' : '') + cell(t('ap.tab.re'), r.re == null ? '–' : whole(r.re), r.pick === 're' ? ' rf-hi' : '') +
      cell(t('ap.diff'), r.diff == null ? '–' : plus(r.diff) + (r.asIs > 0 ? '<small>' + esc(A().pct(r.diff / r.asIs)) + '</small>' : ''), r.diff > 0 ? ' up' : r.diff < 0 ? ' down' : '') + '</tr>';
    if (!o) return h;
    return h + '<tr class="rf-sub"><td colspan="5"><p class="note">' + esc(t('rfn.at', share(r.y)) + (r.tax > 0 ? ' · ' + t('rfn.taxIsk') + ' ' + whole(r.tax) + ' ISK' : '')) + '</p><ul class="rf-out">' + r.out.map(function (x) {
      var u = A().unit(re.quotes[x.type], cfg.side, 'now');
      return '<li>' + item(x.type) + '<span>×' + A().nf(x.n, 0) + '</span><span class="rf-isk">' + (u == null ? '–' : whole(u * x.n)) + '</span></li>';
    }).join('') + '</ul></td></tr>';
  }
  function state() {
    var b = re.books, m = A().marketName(cfg.hub);
    return m + ' · ' + (b && b.done < b.all ? t('ap.checking', A().nf(b.done, 0), A().nf(b.all, 0)) : b ? t('ap.checked', api.when(re.at)) + (b.of > b.all ? ' ' + t('ap.checkedTop', A().nf(b.all, 0)) : '') + (b.failed ? ' ' + t('ap.checkFail', A().nf(b.failed, 0)) : '') : t('loadingShort'));
  }
  function result() { return compare(A(), re.rows, re.quotes, adj, D, yields(cfg, D), taxNow(), cfg.side); }
  function reHtml() {
    if (re.busy === 'run' || re.busy === 'price') return '<p class="note" role="status">' + esc(t('loadingShort')) + '</p>';
    if (!re.rows) return '';
    var x = result(), by = { re: 0, sell: 0, no: 0, none: 0 }, h;
    x.rows.forEach(function (r) { by[r.pick]++; });
    var gain = x.best - x.asIs, lose = x.best - x.all, complete = !x.missing.length;
    var priced = function (v, ok) { return ok ? whole(v) + ' <i>ISK</i>' : '–'; };
    h = '<p class="rf-say" role="status">' + esc(t('rfn.re.head', few(by.re), few(by.sell))) + '</p><div class="rf-cards">' +
      card(t('rfn.re.best'), priced(x.best, complete), !complete ? '' : gain >= 0.5 ? esc(t('rfn.re.gain', whole(gain))) : lose >= 0.5 ? esc(t('rfn.re.gainRe', whole(lose))) : '', complete) +
      card(t('rfn.re.asis'), priced(x.asIs, x.rows.every(function (r) { return r.asIs != null; }))) +
      card(t('rfn.re.all'), priced(x.all, x.rows.every(function (r) { return r.re != null || r.pick === 'no'; }))) + '</div>';
    if (re.fails.length) h += '<div class="ap-warn" role="alert"><b>' + esc(t('ap.fails', few(re.fails.length))) + '</b><ul>' + re.fails.slice(0, 20).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>';
    if (x.missing.length) h += '<p class="note ap-miss">' + esc(t('ap.missing', few(x.missing.length), names(x.missing))) + '</p>';
    var tabs = [['', x.rows.length, t('rfn.allRows')], ['re', by.re, t('ap.tab.re')], ['sell', by.sell, t('rfn.asIs')]];
    h += '<div class="ap-bar"><div class="ch-seg ap-seg" role="group" aria-label="' + esc(t('ap.show')) + '">' + tabs.map(function (k) { return '<button type="button" data-rffilter="' + k[0] + '" aria-pressed="' + (filter === k[0]) + '">' + esc(k[2]) + ' ' + A().nf(k[1], 0) + '</button>'; }).join('') + '</div><div class="rf-copy">' +
      (by.re ? '<button type="button" class="mbtn" data-rfcopy="re">' + esc(t('rfn.copyRe')) + '</button>' : '') + (by.sell + by.no ? '<button type="button" class="mbtn" data-rfcopy="sell">' + esc(t('rfn.copySell')) + '</button>' : '') + '</div></div>';
    var val = { item: function (r) { return name(r.type).toLowerCase(); }, asIs: function (r) { return r.asIs == null ? -1 : r.asIs; }, re: function (r) { return r.re == null ? -1 : r.re; }, diff: function (r) { return r.diff == null ? -Infinity : r.diff; } }[sort.k];
    var rows = x.rows.filter(function (r) { return !filter || r.pick === filter; }).sort(function (a, b) { var p = val(a), q = val(b); return (p < q ? -1 : p > q ? 1 : 0) * sort.dir; });
    h += rows.length ? '<div class="mscroll"><table class="mtable mc ap-t rf-t"><thead><tr>' + th('item', t('ap.item')) + '<th>' + esc(t('rfn.better')) + '</th>' + th('asIs', t('rfn.asIs'), 'cnum') + th('re', t('ap.tab.re'), 'cnum') + th('diff', t('ap.diff'), 'cnum') + '</tr></thead><tbody>' + rows.map(reRow).join('') + '</tbody></table></div>' : '<p class="note">–</p>';
    var out = gives(x.rows.filter(function (r) { return r.pick === 're'; }));
    if (out.length) {
      h += '<details class="pi-skd rf-fold rf-mats" data-rffold="mats"' + (isOpen('mats') ? ' open' : '') + '><summary>' + esc(t('rfn.mats')) + '</summary><ul class="rf-out">' + out.map(function (o) { return '<li>' + item(o.type) + '<span>×' + A().nf(o.n, 0) + '</span></li>'; }).join('') + '</ul>' +
        '<button type="button" class="mbtn" data-rfcopy="mats">' + esc(t('ap.copyList')) + '</button></details>';
    }
    return h + '<p class="note">' + esc(state()) + '</p><p class="note">' + esc(t('rfn.re.note') + (taxNow() > 0 ? ' ' + taxNote(x.noAdj.length ? 'rfn.taxHub' : 'rfn.taxHow') : '')) + '</p>';
  }

  // ---------- compressed ore ----------
  function oreMarkup() {
    return '<div class="card util-own rf"><h2 class="util-h" id="orH"></h2><p class="note" id="orWhat"></p><div class="ds-wrap gk-wrap ap-wrap rf-wrap"><div class="ds-inp ap-inp rf-in">' +
      '<fieldset class="rf-need"><legend id="orNeedH"></legend><div class="rf-mins" id="orMins"></div></fieldset>' +
      '<details class="pi-skd rf-fold" data-rffold="paste"><summary id="orPasteH"></summary><textarea id="orIn" class="intel-in" rows="4" spellcheck="false" autocomplete="off" maxlength="200000"></textarea><div class="actions intel-btns"><button type="button" id="orPut"></button></div><p class="note" id="orPasteTip"></p></details>' +
      '<div id="orFails"></div><div class="actions intel-btns"><button type="button" class="mbtn btn-do" id="orRun"></button><button type="button" id="orClear"></button></div><p class="note" id="orSay" role="status"></p>' +
      '</div><div class="ds-out" id="orOut"></div><div class="rf-set"><div class="pi-set" id="orTop"></div><div class="rf-common"></div><div id="orOpts"></div></div></div></div>';
  }
  function wants(type) { return need.filter(function (r) { return r.type === type; })[0]; }
  function mins() {
    var more = need.filter(function (r) { return MINERALS.indexOf(r.type) < 0; }).map(function (r) { return r.type; });
    write($('orMins'), MINERALS.concat(more).map(function (type) {
      var r = wants(type);
      return '<label class="rf-min">' + pic(type, 24) + '<span>' + esc(name(type)) + '</span><input type="text" inputmode="numeric" autocomplete="off" placeholder="0" data-rfneed="' + type + '" value="' + (r ? esc(A().nf(r.n, 0)) : '') + '"></label>';
    }).join(''));
  }
  function failsOut() {
    $('orFails').innerHTML = fails.length ? '<div class="ap-warn" role="alert"><b>' + esc(t('ap.fails', few(fails.length))) + '</b><ul>' + fails.slice(0, 20).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>' : '';
  }
  function box(kind, v, on, label) { return '<label class="check"><input type="checkbox" data-rf' + kind + '="' + v + '"' + (on ? ' checked' : '') + '> <span>' + esc(label) + '</span></label>'; }
  function oreOpts() {
    var C = A();
    return '<details class="pi-skd rf-fold" data-rffold="opts"' + (isOpen('opts') ? ' open' : '') + '><summary><b>' + esc(t('rfn.ore.opts')) + '</b></summary><div class="pi-set">' +
      sel('pay', C.PAY.map(function (k) { return [k, t(k === 'fill' ? 'ap.pay.fill' : 'ap.side.' + k)]; }), t('ap.pay')) + inp('ship', t('ap.ship'), plain(cfg.ship)) + inp('coll', t('ap.coll'), plain(cfg.coll)) + '</div>' +
      '<fieldset class="ap-set"><legend>' + esc(t('ap.include')) + '</legend>' + C.CLASSES.map(function (k, i) { return box('cls', i, cfg.cls.indexOf(i) >= 0, /^r\d/.test(k) ? k.toUpperCase() : t('ap.cls.' + k)); }).join('') + box('min', 1, cfg.min, t('ap.cls.min')) + '</fieldset>' +
      '<fieldset class="ap-set"><legend>' + esc(t('ap.grades')) + '</legend>' + C.GRADES.map(function (g) { return box('grd', g, cfg.grd.indexOf(g) >= 0, (g < 0 ? '' : '+') + g + '%'); }).join('') + '</fieldset></details>';
  }
  function oreTexts() {
    $('orH').textContent = t('ap.tab.ore'); $('orWhat').textContent = t('rfn.ore.what'); $('orNeedH').textContent = t('rfn.ore.need');
    $('orPasteH').textContent = t('rfn.ore.paste'); $('orPut').textContent = t('rfn.ore.put'); $('orPasteTip').textContent = t('rfn.ore.pasteTip');
    $('orIn').placeholder = 'Tritanium 1000000\nPyerite 250000'; $('orIn').setAttribute('aria-label', t('rfn.ore.paste'));
    $('orRun').textContent = t('ap.oreRun'); $('orClear').textContent = t('intel.clear');
    oreSay(ore.say); mins(); failsOut();
    write($('orTop'), hubSel()); write($('orOpts'), oreOpts());
  }
  function oreSay(k) { ore.say = k; if ($('orSay')) $('orSay').textContent = k ? t(k) : ''; }
  function keepNeed() { api.save('oreNeed', need.map(function (r) { return [r.type, r.n]; })); }
  // the amounts of a pasted list; whatever stood in the boxes goes
  function paste() {
    var text = $('orIn').value, id = ++ore.job;
    ore.busy = false;
    if (!text.trim()) { oreSay('ap.empty'); return; }
    A().items().then(A().materials).then(function (d) {
      if (id !== ore.job) return;
      D = d;
      var p = A().parse(text, A().lookup);
      fails = p.fails;
      if (!p.rows.length) { oreSay('ap.none'); failsOut(); return; }
      need = readNeed(A().merge(p.rows).map(function (r) { return [r.type, r.n]; }));
      keepNeed(); mins(); failsOut(); find(true);
    }).catch(function () { if (id === ore.job) oreSay('ap.failed'); });
  }
  function find(asked) {
    var id = ++ore.job, alive = function () { return id === ore.job; };
    clearTimeout(timer.find); timer.find = 0;
    if (!need.length) { ore.busy = false; ore.x = null; oreSay('rfn.ore.none'); paint('ore'); return; }
    oreSay(''); ore.busy = true; paint('ore');
    A().items().then(A().materials).then(function (d) {
      D = d;
      return needAdj();
    }).then(function () {
      if (!alive()) return null;
      var of = yields(cfg, D), tax = taxNow();
      return A().findOre(need, cfg.hub, { eff: function (type) { return of(type, 1); }, fee: tax > 0 ? lotTax(D, of, adj, null, tax) : null, classes: cfg.cls, grades: cfg.grd, minerals: cfg.min, pay: cfg.pay, ship: cfg.ship, coll: cfg.coll }, alive);
    }).then(function (x) {
      if (!alive()) return;
      ore.busy = false; ore.x = x; if (x) x.taxed = taxNow() > 0 && x.buy.some(function (r) { return D.m[r.type]; });
      paint('ore');
      if (asked === true) reveal('orOut');
    }).catch(function () { if (alive()) { ore.busy = false; ore.x = null; oreSay('ap.failed'); paint('ore'); } });
  }
  function oreHtml() {
    var x = ore.x, h = '';
    if (!x) return ore.busy ? '<p class="note" role="status">' + esc(t('loadingShort')) + '</p>' : '';
    var only = x.buy.length && x.buy.every(function (r) { return !D.m[r.type]; });
    if (x.buy.length) {
      var d = x.direct, thin = d && d.short.length, less = d ? d.all - x.all : 0;
      var comparable = d && !thin && !x.short.length && !x.unmet.length && !x.failed && !x.noTax;
      h += '<p class="rf-say' + (comparable && less < -0.5 ? ' rf-warn' : '') + '" role="status">' + esc(!comparable ? t('rfn.ore.noDirect') : Math.abs(less) < 0.5 ? t('rfn.ore.same') : t(less > 0 ? 'rfn.ore.less' : 'rfn.ore.more', whole(Math.abs(less)), share(Math.abs(less) / d.all))) + '</p>' +
        '<div class="rf-cards rf-two">' + card(t('rfn.ore.byOre'), whole(x.all) + ' <i>ISK</i>', esc(A().nf(x.m3, 0) + ' m³'), comparable && less >= 0) +
        card(t('ap.oreDirect'), d ? whole(d.all) + ' <i>ISK</i>' : '–', d ? esc(A().nf(d.m3, 0) + ' m³') : '', comparable && less < 0) + '</div>';
      if (x.failed) h += '<p class="note ap-miss" role="alert">' + esc(t('ap.checkFail', few(x.failed))) + '</p>';
      if (thin) h += '<p class="note">' + esc(t('rfn.ore.thinMin', names(d.short))) + '</p>';
    }
    if (x.unmet.length) h += '<p class="note ap-miss" role="alert">' + esc(t('ap.unmet', names(x.unmet))) + '</p>';
    if (x.short.length) h += '<p class="note ap-miss" role="alert">' + esc(t('ap.thin', names(x.short))) + '</p>';
    if (x.ignored.length) h += '<p class="note">' + esc(t('ap.oreIgnored') + ': ' + names(x.ignored.map(function (r) { return r.type; }))) + '</p>';
    if (!x.buy.length) return h + '<p class="note">' + esc(t('ap.oreNone')) + '</p>';
    h += '<div class="ap-bar"><h3 class="gk-h">' + esc(t('ap.ore.buy')) + '</h3><button type="button" class="mbtn" data-rfcopy="buy">' + esc(t('rfn.copyBuy')) + '</button></div><ul class="rf-out rf-buy">' + x.buy.map(function (r) {
      var v = A().volume(r.type);
      return '<li>' + item(r.type) + '<span>×' + A().nf(r.n, 0) + '</span><span class="rf-isk">' + (v ? A().nf(v * r.n, 0) + ' m³' : '–') + '</span></li>';
    }).join('') + '</ul><p class="note">' + esc(t('rfn.ore.multi')) + '</p>';
    var line = function (k, v) { return '<dt>' + esc(k) + '</dt><dd>' + esc(whole(v)) + ' ISK</dd>'; };
    if (x.ship || x.coll || x.tax) h += '<dl class="ht-dl">' + line(t('ap.oreCost'), x.isk) + (x.ship ? line(t('ap.oreShip'), x.ship) : '') + (x.coll ? line(t('ap.coll'), x.coll) : '') + (x.tax ? line(t('rfn.taxIsk'), x.tax) : '') + line(t('ap.oreTotal'), x.all) + '</dl>';
    if (x.over.length) {
      var worth = A().totals(x.over, x.quotes, 'now', A().volume).sell.isk;
      h += '<details class="pi-skd rf-fold" data-rffold="over"' + (isOpen('over') ? ' open' : '') + '><summary>' + esc(t('ap.ore.over') + ' · ' + whole(worth) + ' ISK') + '</summary><ul class="rf-out">' + x.over.map(function (r) { return '<li>' + item(r.type) + '<span>×' + A().nf(r.n, 0) + '</span></li>'; }).join('') + '</ul></details>';
    }
    return h + '<p class="note">' + esc(A().marketName(x.market) + ' · ' + api.when(x.at) + (only ? '' : ' · ' + yieldLine('ore'))) + '</p>' + (x.taxed ? '<p class="note">' + esc(taxNote(x.noTax ? 'rfn.taxNone' : 'rfn.taxHow')) + '</p>' : '');
  }

  function paint(k) {
    if (!P[k] || !P[k].ready) return;
    var out = $(k === 're' ? 'reOut' : 'orOut');
    if (k === 'ore') out.classList.toggle('rf-busy', ore.busy && !!ore.x);
    write(out, k === 're' ? reHtml() : oreHtml());
  }
  // name and count, a tab between, as the game's multibuy and spreadsheets take them
  function copyRows(which) {
    var rows = which === 'buy' ? ore.x.buy : which === 'mats' ? gives(result().rows.filter(function (r) { return r.pick === 're'; })) : result().rows.filter(function (r) { return which === 're' ? r.pick === 're' : r.pick === 'sell' || r.pick === 'no'; });
    return rows.map(function (r) { return name(r.type) + '\t' + r.n; }).join('\n');
  }
  function copy(btn, text) {
    var was = btn.textContent, done = function () { btn.textContent = t('copied'); setTimeout(function () { btn.textContent = was; }, 1500); }, hand = function () { root.prompt(was, text); };
    try { root.navigator.clipboard.writeText(text).then(done, hand); } catch (e) { hand(); }
  }

  function onClick(e) {
    var b = e.target.closest('button'), d = b && b.dataset;
    if (!b) return;
    if (b.id === 'reRun') runRe(true);
    else if (b.id === 'reClear') { re.job++; re.busy = ''; re.rows = null; $('reIn').value = ''; api.save('reIn', ''); reSay(''); paint('re'); $('reIn').focus(); }
    else if (b.id === 'orRun') find(true);
    else if (b.id === 'orPut') paste();
    else if (b.id === 'orClear') { ore.job++; ore.busy = false; ore.x = null; need = []; fails = []; $('orIn').value = ''; keepNeed(); oreSay(''); mins(); failsOut(); paint('ore'); $('orMins').querySelector('input').focus(); }
    else if (d.rfitem) api.openItem(+d.rfitem);
    else if (d.rfmore) { open[d.rfmore] = !open[d.rfmore]; paint('re'); }
    else if (d.rfsort) { sort = { k: d.rfsort, dir: sort.k === d.rfsort ? -sort.dir : d.rfsort === 'item' ? 1 : -1 }; paint('re'); }
    else if (d.rffilter != null) { filter = d.rffilter; paint('re'); }
    else if (d.rfcopy) copy(b, copyRows(d.rfcopy));
    else if (d.rfreset != null) { cfg.sk = Object.assign({}, skGot); store(); forms(); changed(); }
    else if (d.rfgrant != null) {
      var s = sso(), id = who();
      if (s && id) s.login(s.featureScopes(['skill']), false, id).then(function () { skChar = 0; loadSkills(); forms(); }, function () { /* the button stays */ });
    }
  }
  function onChange(e) {
    var n = e.target, d = n.dataset, k = d.rf, v = n.value, x = decimal(v), next = Object.assign({}, cfg, { own: Object.assign({}, cfg.own), sk: Object.assign({}, cfg.sk) });
    var flip = function (list, y) { return n.checked ? list.concat(y) : list.filter(function (z) { return z !== y; }); };
    if (d.rfneed) {
      var type = +d.rfneed, c = A().count(v), r = wants(type);
      if (r) { if (c) r.n = c; else need.splice(need.indexOf(r), 1); } else if (c) need.push({ type: type, n: c });
      n.value = c ? A().nf(c, 0) : ''; keepNeed();
      if (ore.x) later('find');
      return;
    }
    if (d.rfsk) next.sk[d.rfsk] = +v;
    else if (d.rfcls) next.cls = flip(cfg.cls, +d.rfcls);
    else if (d.rfgrd) next.grd = flip(cfg.grd, +d.rfgrd);
    else if (d.rfmin) next.min = n.checked;
    else if (!k) return;
    else if (k === 'tax') next[cfg.place === 'npc' ? 'taxNpc' : 'tax'] = x;
    else if (k === 'ownOre' || k === 'ownGas' || k === 'ownScrap') { x = x / 100; if (x >= 0 && x <= 1) next.own[k.slice(3).toLowerCase()] = x; }
    else if (['rig', 'imp', 'char', 'ship', 'coll'].indexOf(k) >= 0) next[k] = x;
    else next[k] = v;
    ['tax', 'taxNpc', 'ship', 'coll'].forEach(function (q) { if (!(next[q] >= 0)) next[q] = cfg[q]; });
    cfg = readCfg(next, null, A()); store();
    if (k === 'char') { skState = ''; skGot = null; skChar = 0; loadSkills(); }
    if (k === 'hub') { tops(); if (re.rows) runRe(); if (ore.x) find(); return; }
    if (k === 'side') { tops(); paint('re'); return; }
    if (['pay', 'ship', 'coll'].indexOf(k) >= 0 || d.rfcls || d.rfgrd || d.rfmin) { if (P.ore && P.ore.ready) write($('orOpts'), oreOpts()); if (ore.x) later('find'); return; }
    forms(); changed();
  }
  function tops() { if (P.re && P.re.ready) reTexts(); if (P.ore && P.ore.ready) write($('orTop'), hubSel()); }

  // k: 're' or 'ore'; a: the utility tab's api; el: the page's section
  function init(k, a, el) {
    if (!api) {
      api = a; A().use(a);
      cfg = readCfg(api.load('refine', null), api.load('apCfg', null), A());
      need = readNeed(api.load('oreNeed', null));
      ['pointerup', 'pointercancel', 'blur'].forEach(function (x) { root.addEventListener(x, function () { held = false; }); });
      var s = sso();
      if (s && s.on) s.on(function () { loadSkills(); forms(); });
    }
    P[k] = el;
    el.innerHTML = k === 're' ? reMarkup() : oreMarkup();
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('pointerdown', function (e) { if (e.target.closest('.ds-out')) held = true; });
    el.addEventListener('toggle', function (e) { var f = e.target.dataset && e.target.dataset.rffold; if (f) fold[f] = e.target.open; }, true);
    if (k === 're') {
      var wait = 0;
      $('reIn').value = String(api.load('reIn', '') || '');
      $('reIn').addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(function () { api.save('reIn', $('reIn').value.slice(0, TEXT_KEEP)); }, 400); });
      $('reIn').addEventListener('paste', function () { setTimeout(function () { runRe(true); }, 0); });
    } else {
      $('orIn').addEventListener('paste', function () { setTimeout(paste, 0); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.rfneed) { e.target.blur(); find(); } });
    }
  }
  // names of ores, skills and structures come from the item list, so a page is drawn once that is in
  function draw(k) {
    var box = P[k];
    return A().items().then(function () {
      if (P[k] !== box) return;
      box.ready = true;
      if (k === 're') reTexts(); else oreTexts();
      forms(); paint(k);
    });
  }
  function show(k) {
    if (!P[k]) return;
    if (P[k].ready) { forms(); if (k === 're') reTexts(); else write($('orTop'), hubSel()); paint(k); } else draw(k).catch(function () { P[k].querySelector('.ds-out').innerHTML = '<p class="note" role="alert">' + esc(t('ap.failed')) + '</p>'; });
    loadSkills();
  }
  // an item from another page: one lot of it to weigh, or the mineral to ask for. Not saved, so a typed list comes back later
  function put(k, type) {
    A().items().then(A().materials).then(function (d) {
      D = d;
      if (k === 're') { $('reIn').value = A().typeName(type) + '\t' + (D.m[type] ? D.m[type][0] : 1); runRe(true); return; }
      if (!wants(type) && MINERALS.indexOf(type) < 0) need.push({ type: type, n: 1000 });
      draw('ore').then(function () { var n = P.ore.querySelector('[data-rfneed="' + type + '"]'); if (n) { n.focus(); n.select(); } });
    }).catch(function () { /* the page says so itself */ });
  }
  function setLang() { ['re', 'ore'].forEach(function (k) { if (P[k] && P[k].ready) draw(k).catch(function () { /* the old names stay */ }); }); }
  function reload() {   // the sync wrote the settings
    if (!api) return;
    cfg = readCfg(api.load('refine', null), null, A()); skChar = 0; skGot = null; skState = '';
    loadSkills(); setLang(); changed();
  }

  var pub = { SKILLS: SKILLS, ORES: ORES, PLACES: PLACES, oreYield: oreYield, scrapYield: scrapYield, gasYield: gasYield, yields: yields, oreRange: oreRange, compare: compare, gives: gives, lotTax: lotTax,
    readCfg: readCfg, readNeed: readNeed, skillLevels: skillLevels, init: init, show: show, put: put, setLang: setLang, reload: reload };
  if (typeof module !== 'undefined' && module.exports) module.exports = pub;
  root.WCRefine = pub;
}(typeof window !== 'undefined' ? window : globalThis));
