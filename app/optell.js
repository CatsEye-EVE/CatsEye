/* What players know and killmails do not show: "B-1 is an alt of B", "B is an FC, a tackler, a hauler, a streamer" and the
   other roles in GROUPS. The form under a pilot's report (app/opintel.js loads this file with the first one), the look at the public
   records that goes with each entry, and the way to the store (server/reports, a Cloudflare Worker).
   An entry changes nothing in the report and is shown to nobody but the owner: it is a hint where to look. What the records
   say about it is told to the one who sent it, "nothing found" included; how the store sorted it is not.
   Sent: an EVE token that says who somebody is and opens nothing else (WCSSO.proof), the pilot, the characters or marks,
   and the numbers of the check. The same check runs in the owner window (app/admin-reports.js), whose numbers the store
   believes, and which tools/reports-lab.js works out anew. window.WCTell in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.WCTell = factory(root);
})(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';
  // The address of the store. Empty: the form does not show. The D-scan page (catseye-eve.github.io/d/)
  // lists the addresses it may ask in its own policy, so the store's has to be added there too
  var STORE = 'https://catseye-reports.evecatseye.workers.dev';
  var ZK = 'https://zkillboard.com/api', MANY = 10, ROLES = 5, PAGE = 200, FLEET = 10, NEAR_S = 90, MONITOR = 45534;
  // the roles as the form shows them. A store of before 2026-12-25 takes OLD alone and does not say so
  var GROUPS = [['lead', ['fc', 'lc']], ['fight', ['tackle', 'dic', 'skirm', 'boost', 'logi', 'ewar', 'bomber', 'blops', 'cap']], ['move', ['cyno', 'scout', 'haul', 'jf', 'roll']], ['other', ['camp', 'gank', 'rat', 'mine', 'media']]];
  var KINDS = GROUPS.reduce(function (l, g) { return l.concat(g[1]); }, []), OLD = ['fc', 'lc', 'media', 'cap'], BLIND = ['lc', 'roll'];
  // when the records show a role: the store's own table (server/reports/worker.js says what the numbers are; a test compares them)
  var ROLE = { tackle: [3, 0.33], dic: [3, 0.1], skirm: [10, 0.6], boost: [2, 0.05], logi: [3, 0.15], ewar: [3, 0.2], bomber: [3, 0.1], blops: [3, 0.05], cyno: [2, 0], scout: [3, 0.15], haul: [2, 0], jf: [1, 0], camp: [10, 0.4], gank: [3, 0], rat: [3, 0], mine: [3, 0] };
  function shows(k, ev) { var R = ROLE[k], n = ev.rd || 0; return !!R && ((n >= R[0] && n >= R[1] * (ev.al || 0)) || (ev.ls || 0) >= R[0]); }
  var LOGI = { 832: 1, 1527: 1, 1538: 1 }, SHOWN = ['said', 'made', 'joins', 'join', 'bio', 'face', 'died', 'box', 'sync', 'twin', 'name', 'kin', 'fit'];

  // ---------- the look at the records ----------
  function eveDay(t) { return Math.floor((t - 39600) / 86400); }   // the day turns at downtime
  function time(k) { return Date.parse(k.killmail_time) / 1000; }
  function merge(a, b) { var seen = {}; return a.concat(b).filter(function (k) { return k && k.killmail_id && !seen[k.killmail_id] && (seen[k.killmail_id] = 1); }); }
  function on(k, id) { return (k.attackers || []).filter(function (a) { return a.character_id === id; })[0]; }
  // the days on which one of the two is on the killmail of the other's loss
  function foeDays(kms, a, b) {
    var d = {};
    kms.forEach(function (k) { var v = (k.victim || {}).character_id; if ((v === a && on(k, b)) || (v === b && on(k, a))) d[eveDay(time(k))] = 1; });
    return Object.keys(d).length;
  }
  // how often both did damage in two systems within NEAR_S seconds: two people (a scout may sit elsewhere, a gun may not)
  function splits(A, B, a, b) {
    var hits = function (l, id) { return l.filter(function (k) { var x = on(k, id); return x && x.damage_done > 0; }).map(function (k) { return [time(k), k.solar_system_id]; }).sort(function (x, y) { return x[0] - y[0]; }); };
    var X = hits(A, a), Y = hits(B, b), n = 0, j = 0;
    X.forEach(function (x) {
      while (j < Y.length && Y[j][0] < x[0] - NEAR_S) j++;
      for (var i = j; i < Y.length && Y[i][0] <= x[0] + NEAR_S; i++) if (Y[i][1] !== x[1]) { n++; break; }
    });
    return n;
  }
  // the signs of one owner that need no killmail together: an alt that never fights beside the main has only these
  function ownSigns(M, a, b, oa, ob, na, nb) {
    var s = [], add = function (x) { if (s.indexOf(x) < 0) s.push(x); }; oa = oa || {}; ob = ob || {};
    if (M.said(oa, b) || M.said(ob, a)) add('said');
    if (oa.born && ob.born && Math.abs(oa.born - ob.born) <= M.OWNER.born) add('made');
    var n = M.joinTimes(oa.joins, ob.joins); if (n) add(n > 1 ? 'joins' : 'join');
    if (oa.bio && oa.bio === ob.bio) add('bio');
    if (M.sameFace(oa, ob)) add('face');
    // neighbouring ids in one corporation now: made in one sitting when they also joined together, else a small sign
    var corp = function (o) { return ((o.joins || []).slice().sort(function (x, y) { return y[1] - x[1]; })[0] || [0])[0]; };
    if (Math.abs(a - b) <= M.NEAR.ids && corp(oa) >= 98e6 && corp(oa) === corp(ob)) { var w = M.nearSign(oa.joins, ob.joins); if (w === 'day') add('day'); else if (w) add('made'); }
    if (M.similarNames(na, nb) || M.nameInside(na, nb)) add('name'); else if (M.nameKin(na, nb)) add('kin');
    return s;
  }
  /* The numbers for "x is an alt of id". A, B: the newest page of each; own: the facts of both (WCOpIntel.owners); had: what the
     report itself found about x, from many more killmails ({level, why, days, shared}) */
  function altLook(M, id, x, A, B, own, names, group, had) {
    var all = merge(A, B), since = function (l) { return l.length < PAGE ? 0 : l.reduce(function (t, k) { return Math.min(t, time(k)); }, Infinity); }, full = {};
    full[id] = since(A); full[x] = since(B);
    var rep = M.report(all, { names: names, owners: own, full: full, group: group }), it = M.altsOf(rep, id).filter(function (y) { return y.id === x; })[0] || {};
    var p = rep.pairs.filter(function (q) { return (q.a === id && q.b === x) || (q.a === x && q.b === id); })[0] || {}, s = ownSigns(M, id, x, own[id], own[x], names[id], names[x]);
    (it.why || []).concat((had && had.why) || []).forEach(function (w) { if (s.indexOf(w) < 0) s.push(w); });
    if (s.indexOf('joins') >= 0) s = s.filter(function (w) { return w !== 'join'; });
    var lv = [it.level, had && had.level];
    return { s: s, lv: lv.indexOf('high') >= 0 ? 'high' : lv.indexOf('maybe') >= 0 ? 'maybe' : '', d: Math.max(p.days || 0, (had && had.days) || 0), n: Math.max(p.shared || 0, (had && had.shared) || 0),
      foe: foeDays(all, id, x), split: splits(A, B, id, x), a: A.length, b: B.length };
  }
  // rd of al: days, kills or losses that show the role (traces() in app/opcombat.js); ls: ships of its class ever lost
  var HULLS = { haul: [28, 380, 1202, 513, 902], jf: [902] };
  function roleLook(CB, id, kms, st, types, now) {
    var T = CB.traces(kms, id, types), K = T.k, G = (st && st.groups) || {}, pv = CB.pve(kms, id, types, now), out = {};
    var set = function (k, n, of) { out[k] = { rd: n || 0, al: n ? of || 0 : 0 }; };
    ['tackle', 'dic', 'boost', 'logi', 'ewar', 'bomber', 'blops', 'cyno', 'scout', 'haul', 'jf', 'gank'].forEach(function (k) { set(k, T[k], T.all); });
    set('skirm', K.small, K.n); set('camp', K.gate, K.ks); set('rat', pv.rat && pv.rat.n); set('mine', pv.mine && pv.mine.n);
    Object.keys(HULLS).forEach(function (k) { out[k].ls = HULLS[k].reduce(function (n, g) { return n + ((G[g] && G[g].shipsLost) || 0); }, 0); });
    return out;
  }
  /* The numbers for the roles. kms: the newest page, mon: every killmail in or with a Monitor, st: the
     all-time totals, own: the facts of the character, known: the marks of the list (WCKnown) */
  function markLook(CB, id, kms, mon, st, own, known, group, types, now) {
    var o = { fl: 0, lg: 0 }, fleet = {}, logi = {}, G = (st && st.groups) || {}, cap;
    kms.forEach(function (k) {
      var v = k.victim || {}, me = v.character_id === id ? v : on(k, id), n = (k.attackers || []).filter(function (a) { return a.character_id; }).length;
      if (!me || n < FLEET) return;
      var d = eveDay(time(k)); fleet[d] = 1; if (LOGI[group(me.ship_type_id)] || (root.WCRisk && root.WCRisk.roleOf && root.WCRisk.roleOf(me.ship_type_id) === 'logi')) logi[d] = 1;
    });
    o.fl = Object.keys(fleet).length; o.lg = Object.keys(logi).length; o.a = kms.length;
    (mon || []).forEach(function (k) { var v = k.victim || {}; if (v.character_id === id && v.ship_type_id === MONITOR) o.lo = (o.lo || 0) + 1; else if ((on(k, id) || {}).ship_type_id === MONITOR) o.kl = (o.kl || 0) + 1; });
    cap = CB ? CB.capitalProfile(kms, id, { group: group }) : {};
    o.cp = cap.fights || 0;
    if (CB) Object.keys(G).forEach(function (g) { if (CB.isCapital(+g) && G[g].shipsLost) o.cp += G[g].shipsLost; });   // lost one years ago: still theirs
    if (CB) o.role = roleLook(CB, id, kms, st, types || { group: group }, now || Date.now() / 1000);
    if (own && own.media) o.bio = 1;
    o.known = { fc: known.indexOf('fc') >= 0 ? 1 : 0, media: known.indexOf('media') >= 0 || known.indexOf('tube') >= 0 ? 1 : 0 };
    return o;
  }
  function markOf(k, o) {   // of those numbers, the ones that speak about one mark
    var out = { fl: o.fl, a: o.a }, put = { fc: ['kl', 'lo'], lc: ['lg'], media: ['bio'], cap: ['cp'] }[k] || [], R = o.role && o.role[k];
    put.forEach(function (x) { if (o[x]) out[x] = o[x]; });
    if (R) ['rd', 'al', 'ls'].forEach(function (x) { if (R[x]) out[x] = R[x]; });
    if (o.known && o.known[k]) out.known = 1;
    if (o.miss || (o.part && R)) out.miss = 1;
    return out;
  }
  // c: the context of the analysis (zk, esiPost, esiGet, loadShips, loadScript). Each reads two or three small answers
  function tools(c) {
    var get = function (have, f, may) { return root[have] ? null : may ? Promise.resolve(c.loadScript(f)).catch(function () { /* that role is not looked at, then */ }) : c.loadScript(f); };
    return Promise.all([get('WCMbx', 'app/opmbx.js'), get('WCCombat', 'app/opcombat.js'), get('WCOpIntel', 'app/opintel.js'), c.loadShips && c.loadShips(), get('WC_COMBAT', 'data/combat.js', 1), get('WC_GATES', 'data/gates.js', 1)]).then(function () {
      return get('WCKnown', 'app/opknown.js');
    }).then(function () { return root.WCKnown && root.WCKnown.load && root.WCKnown.load(c.loadScript); }).catch(function () { /* the check says less */ });
  }
  // groups of ships and, from the research pack, of modules; the gates of the map for kills made at one
  function typesOf(S) {
    var P = root.WC_COMBAT, items = (P && P.items) || {}, t = { group: function (ty) { return S.group(ty) || (items[ty] ? items[ty][0] : 0); }, cat: function (ty) { return items[ty] ? items[ty][1] : S.group(ty) ? 6 : 0; } };
    if (root.WC_GATES && root.WCCombat) t.gate = root.WCCombat.gateTest(root.WC_GATES);
    return t;
  }
  function page(c, path, bad) { return Promise.resolve(c.zk(ZK + path)).then(function (l) { return l; }, function () { bad.n++; return null; }); }
  function list(l) { return Array.isArray(l) ? l : []; }
  function checkAlt(c, id, x, names, had) {
    var bad = { n: 0 };
    return tools(c).then(function () { return Promise.all([page(c, '/characterID/' + id + '/', bad), page(c, '/characterID/' + x + '/', bad), root.WCOpIntel.owners(c, [id, x])]); }).then(function (g) {
      var S = root.WCOpIntel.shipTable(), o = altLook(root.WCMbx, id, x, list(g[0]), list(g[1]), g[2] || {}, names, S.group, had);
      if (bad.n || !g[2] || !g[2][id] || !g[2][x]) o.miss = 1;
      return o;
    }).catch(function () { return { s: (had && had.why) || [], lv: (had && had.level) || '', miss: 1 }; });
  }
  function checkMarks(c, id) {
    var bad = { n: 0 };
    return tools(c).then(function () {
      return Promise.all([page(c, '/characterID/' + id + '/', bad), page(c, '/characterID/' + id + '/shipTypeID/' + MONITOR + '/', bad), page(c, '/stats/characterID/' + id + '/kills/', bad), root.WCOpIntel.owners(c, [id])]);
    }).then(function (g) {
      var S = root.WCOpIntel.shipTable(), o = markLook(root.WCCombat, id, list(g[0]), list(g[1]), g[2], (g[3] || {})[id], root.WCKnown ? root.WCKnown.marks(id) : [], S.group, typesOf(S));
      if (bad.n) o.miss = 1;
      if (!root.WC_COMBAT || !root.WC_GATES) o.part = 1;   // modules or gates unknown: the roles are looked at in part
      return o;
    }).catch(function () { return { miss: 1 }; });
  }
  function check(c, e, names) { return e.kind === 'alt' ? checkAlt(c, e.who, e.cand, names || {}) : checkMarks(c, e.who).then(function (o) { return markOf(e.kind, o); }); }

  // ---------- the store ----------
  function ask(path, token, body) {
    var F = (root.WCNet && root.WCNet.fetch) || root.fetch, o = body ? { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    return F(X.store.replace(/\/$/, '') + path, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'HTTP ' + r.status); e.status = r.status; throw e; } return j; });
    });
  }

  // ---------- the form ----------
  // F: what stands in the form of the pilot shown. It is drawn again and again, so nothing lives in the page alone
  var C = null, U = null, redraw = null, open = null, F = blank(0), KEEP = 'wcmap:opiTell', KEEP_MS = 30 * 60000;
  function blank(id) { return { id: id, on: false, alts: '', marks: {}, busy: '', err: '', res: null, left: null }; }
  function T() { return C.t.apply(null, arguments); }
  function names(text) {
    var seen = {};
    return String(text || '').split(/[\n,;]+/).map(function (s) { return s.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(); }).filter(function (s) { var k = s.toLowerCase(); return s && s.length < 60 && !seen[k] && (seen[k] = 1); });
  }
  function keep(on) {   // the login leaves the page; this tab, half an hour
    try { if (on) sessionStorage.setItem(KEEP, JSON.stringify({ at: Date.now(), id: F.id, alts: F.alts, marks: F.marks })); else sessionStorage.removeItem(KEEP); } catch (e) { /* typed again, then */ }
  }
  function kept(id) {
    try { var x = JSON.parse(sessionStorage.getItem(KEEP) || 'null'); if (x && x.id === id && Date.now() - x.at < KEEP_MS) { keep(false); return x; } } catch (e) { /* nothing kept */ }
    return null;
  }
  var pending = false, nextStatus = 0;
  function init(c, u, draw) {
    C = c; U = u; redraw = draw;
    if (!X.store || pending || Date.now() < nextStatus) return;
    pending = true;
    ask('/status').then(function (j) {
      if (!j || typeof j.open !== 'boolean') throw new Error('status');
      // The older store counts every role as one report.
      open = { yes: j.open, day: +j.day || MANY, kinds: Array.isArray(j.kinds) ? j.kinds : OLD, roles: +j.roles || ROLES, each: !j.kinds };
      nextStatus = Date.now() + 36e5; pending = false; redraw();
    }).catch(function () { pending = false; nextStatus = Date.now() + 60000; });   // asked again later; a form that stands stays
  }
  // what the report shows from the records already needs no report; what it only estimates does
  var GUESS = { tackle: 1, logi: 1, ewar: 1, camp: 1, rat: 1, skirm: 1 }, SAME = { haul: 'hauler' };
  function has(r, k) { var m = r.marks || []; return k in GUESS ? false : k === 'media' ? m.indexOf('media') >= 0 || m.indexOf('tube') >= 0 : k === 'cap' ? ['capital', 'titan', 'super', 'lancer', 'fax'].some(function (x) { return m.indexOf(x) >= 0; }) : m.indexOf(SAME[k] || k) >= 0; }
  function markList(r) { return KINDS.filter(function (k) { return open.kinds.indexOf(k) >= 0 && !has(r, k); }); }
  function picked(r) { return markList(r).filter(function (k) { return F.marks[k]; }); }
  function html(r) {
    if (!X.store || !open || !open.yes || !r || r.kind !== 'character' || r.part) return '';
    var esc = U.esc, S = C.sso, who = S && S.plain && S.plain(), h;
    if (F.id !== r.id) { F = blank(r.id); var k = kept(r.id); if (k) { F.on = true; F.alts = String(k.alts || ''); F.marks = k.marks || {}; } }
    h = '<section class="opi-tell" id="opiTell"><h4>' + esc(T('opt.head')) + '</h4>';
    if (!F.on) return h + '<p class="note">' + esc(T('opt.lead')) + '</p><button type="button" class="mbtn" data-tell="open">' + esc(T('opt.open')) + '</button></section>';
    if (F.res) {
      return h + '<p class="tell-ok" role="status">' + esc(T('opt.sent')) + '</p><ul class="tell-res">' + F.res.map(function (x) {
        return '<li><span class="tell-w">' + (x.kind === 'alt' ? U.face(x.cand) + U.link(x.cand, x.name) : '<b>' + esc(T('opt.k.' + x.kind)) + '</b>') + '</span>' + said(x) + '</li>';
      }).join('') + '</ul><p class="note">' + (F.left != null ? esc(T(F.left ? 'opt.left' : 'opt.full', F.left)) : '') + '</p>' + (F.left === 0 ? '' : '<button type="button" class="mbtn" data-tell="again">' + esc(T('opt.again')) + '</button>') + '</section>';
    }
    var dis = F.busy ? ' disabled' : '';
    return h + '<label class="tell-l" for="opiTellA">' + esc(T('opt.alts')) + '</label><textarea id="opiTellA" rows="' + Math.min(6, Math.max(2, F.alts.split('\n').length)) + '" autocomplete="off" spellcheck="false" maxlength="600" placeholder="' + esc(T('opt.altsPh')) + '"' + dis + '>' + esc(F.alts) + '</textarea>' +
      rolesHtml(r, dis) +
      '<div class="tell-go"><button type="button" class="mbtn tell-send" data-tell="send"' + dis + '>' + esc(T(who ? 'opt.send' : 'opt.login')) + '</button><button type="button" class="link" data-tell="close"' + dis + '>' + esc(T('opt.cancel')) + '</button><span class="note' + (F.err && !F.busy ? ' opi-err' : '') + '" role="status">' + esc(F.busy || F.err || (who ? T('opt.by', who.name) : T('opt.why'))) + '</span></div>' +
      '<p class="note">' + esc(T('opt.note', open.day)) + '</p></section>';
  }
  function rolesHtml(r, dis) {
    var esc = U.esc, l = markList(r), n = picked(r).length, full = n >= open.roles;
    if (!l.length) return '';
    return '<fieldset class="tell-k"><legend>' + esc(T('opt.is')) + ' <span class="note num">' + esc(T('opt.isN', n, open.roles)) + '</span></legend>' + GROUPS.map(function (g) {
      var ks = g[1].filter(function (k) { return l.indexOf(k) >= 0; });
      return !ks.length ? '' : '<div class="tell-g" role="group" aria-label="' + esc(T('opt.g.' + g[0])) + '"><span class="tell-gn">' + esc(T('opt.g.' + g[0])) + '</span><span class="tell-gl">' + ks.map(function (k) {
        var on = !!F.marks[k];
        return '<label class="tell-c' + (on ? ' on' : '') + '"><input type="checkbox" data-tell-k="' + k + '"' + (on ? ' checked' : '') + (dis || (full && !on ? ' disabled' : '')) + '><span>' + esc(T('opt.k.' + k)) + '</span></label>';
      }).join('') + '</span></div>';
    }).join('') + '</fieldset>';
  }
  // what the public records say about one entry. Whether the two fight each other is not told: "nothing found" is all of it
  function said(x) {
    var esc = U.esc, ev = x.ev || {}, tag = function (c, k) { return '<span class="opi-tag ' + c + '">' + esc(T(k)) + '</span>'; };
    if (!x.kept) return tag('', 'opt.r.full');
    if (x.kind === 'alt') {
      var why = SHOWN.filter(function (w) { return (ev.s || []).indexOf(w) >= 0; }).map(function (w) { return T('opi.why.' + w); });
      if (ev.lv || why.length) { if (ev.d) why.push(T('opi.why.n', ev.d)); return tag('opi-alv-' + (ev.lv || 'maybe'), ev.lv ? 'opi.alv.' + ev.lv : 'opt.r.some') + '<span class="note">' + esc(why.join(' · ')) + '</span>'; }
    } else if (ev.known || ev.lo || ev.kl >= 3 || ev.bio || ev.cp || shows(x.kind, ev)) return tag('opi-alv-high', 'opt.r.found');
    else if (ev.rd || ev.ls) return tag('opi-alv-maybe', 'opt.r.some');
    return tag('', ev.miss ? 'opt.r.miss' : BLIND.indexOf(x.kind) >= 0 ? 'opt.r.lc' : 'opt.r.none');
  }
  function paint() {   // the form alone: the report above it stays as it is
    var el = root.document && root.document.getElementById('opiTell'), r = U && U.rep(), h;
    if (!el || !r) return redraw && redraw();
    h = html(r); if (h) el.outerHTML = h; else el.remove();
  }
  function fail(e) {
    F.busy = ''; F.err = typeof e === 'string' ? e : e && e.message === 'closed' ? T('opt.closed') : T('opt.fail');
    paint();
  }
  function send() {
    var r = U.rep(), S = C.sso, want = names(F.alts), marks = picked(r), mine = F, now = function () { return F === mine; };
    if (F.busy) return Promise.resolve();
    F.err = '';
    if (!want.length && !marks.length) { fail(T('opt.empty')); return Promise.resolve(); }
    if (want.length + (open.each ? marks.length : marks.length ? 1 : 0) > MANY) { fail(T('opt.many', MANY)); return Promise.resolve(); }
    if (!S.plain()) {   // a login that says who somebody is and nothing else; on the web the page leaves and comes back with the form filled in
      keep(true);
      F.busy = T('opt.wait'); paint();
      return S.pass.login().then(function (w) { F.busy = ''; keep(false); return w ? send() : paint(); }, function () { F.busy = ''; paint(); });
    }
    F.busy = T('opt.checking'); paint();
    return Promise.resolve(want.length ? C.esiPost('/universe/ids', want) : {}).then(function (got) {
      var by = {}; ((got && got.characters) || []).forEach(function (x) { by[x.name.toLowerCase()] = x; });
      var none = want.filter(function (n) { return !by[n.toLowerCase()]; });
      if (none.length) throw T('opt.noName', none.join(', '));
      if (want.some(function (n) { return by[n.toLowerCase()].id === r.id; })) throw T('opt.self');
      var N = {}; N[r.id] = r.name;
      // one after the other: zKillboard is asked through one line anyway
      return want.reduce(function (p, n) {
        return p.then(function (l) {
          var x = by[n.toLowerCase()], had = ((r.mbx && r.mbx.alts) || []).filter(function (y) { return y.id === x.id; })[0]; N[x.id] = x.name;
          if (want.length > 1 && now()) { F.busy = T('opt.checkN', l.length + 1, want.length); paint(); }
          return checkAlt(C, r.id, x.id, N, had).then(function (ev) { return l.concat({ kind: 'alt', cand: x.id, name: x.name, ev: ev }); });
        });
      }, Promise.resolve([])).then(function (l) {
        return !marks.length ? l : checkMarks(C, r.id).then(function (o) { return l.concat(marks.map(function (k) { return { kind: k, ev: markOf(k, o) }; })); });
      });
    }).then(function (l) {
      return S.proof().then(function (tok) {
        return ask('/report', tok, { who: r.id, items: l.map(function (x) { var o = { kind: x.kind, ev: x.ev }; if (x.cand) o.cand = x.cand; return o; }) });
      }).then(function (j) {
        if (!now()) return;
        F.busy = ''; F.res = l.map(function (x, i) { return Object.assign({ kept: !!(j.kept && j.kept[i]) }, x); }); F.left = j.left; paint();
      });
    }).catch(function (e) { if (now()) fail(e); });
  }
  // a press only changes the classes and the count, so the page keeps its place and the focus
  function tick(b) {
    var box = b.closest && b.closest('.tell-k'), r = U.rep(), n, k = b.dataset.tellK;
    if (b.checked && !F.marks[k] && picked(r).length >= open.roles) { b.checked = false; return; }
    F.marks[k] = b.checked; n = picked(r).length;
    if (!box) return;
    box.querySelectorAll('[data-tell-k]').forEach(function (i) { i.disabled = n >= open.roles && !i.checked; i.closest('label').classList.toggle('on', i.checked); });
    box.querySelector('legend .num').textContent = T('opt.isN', n, open.roles);
  }
  function click(e) {   // true when the press was for the form
    var b = e.target.closest('[data-tell]'), a = b && b.dataset.tell, t;
    if (!b) return false;
    if (a === 'open') { F.on = true; paint(); t = root.document && root.document.getElementById('opiTellA'); if (t) t.focus(); }
    else if (a === 'close') { keep(false); F = blank(F.id); paint(); }
    else if (a === 'again') { var left = F.left; F = blank(F.id); F.on = true; F.left = left; paint(); }
    else if (a === 'send') send();
    return true;
  }
  function input(e) {
    if (e.target.id === 'opiTellA') { F.alts = e.target.value; e.target.rows = Math.min(6, Math.max(2, F.alts.split('\n').length)); return true; }
    if (e.target.dataset && e.target.dataset.tellK) { tick(e.target); return true; }
    return false;
  }

  var X = { store: STORE, KINDS: KINDS, BLIND: BLIND, ROLE: ROLE, roleLook: roleLook, init: init, html: html, click: click, input: input, send: send, ask: ask, check: check, checkAlt: checkAlt, checkMarks: checkMarks,
    altLook: altLook, markLook: markLook, markOf: markOf, ownSigns: ownSigns, foeDays: foeDays, splits: splits, names: names };
  return X;
});
