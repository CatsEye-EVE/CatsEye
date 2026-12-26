/* The first page of an analysis as a link (owner, 2026-12-23: "사람들이 대부분 디코로 분석결과를 빠르게 공유하고싶을건데").
   A Discord message holds 2,000 characters, so the link carries numbers and ids in a fixed order, without key names, packed
   by pack() of app/util.js: about 500 characters for a pilot, 200 for a corporation or alliance. Ship, system and region names
   come from the reader's own app, in the reader's language. Read only when a link is made or opened. window.WCOpShare.

   - A corporation or alliance: only how many doctrines and likely FCs were found, never which. The first page of Ruby and
     Obsidian names them, and a link must not carry that to everybody.
   - Anybody can change what a link holds. unpack() takes numbers as numbers, words from the lists below by their place in
     them, and names as short plain text; the page escapes them as it does names from ESI. It throws when there is no result
     in it.
   - Three links hold this: the long one in the text for Discord (pack), six characters whose text waits on the server
     (save and load; owner, 2026-12-25: "엄청 짧게 10자 이내로 안돼? 내용은 리디렉션 하라고해 들어와서 읽으라고"), and, when
     the server does not answer, a short one that needs none (short and open).
   - The lists only grow at their end: a word's place in them is what is in the links people have shared. */
(function (root) {
  'use strict';
  var VERSION = 1, KIND = ['character', 'corporation', 'alliance'], TIER = ['Silver', 'Ruby', 'Obsidian', 'VIP'], LEVEL = ['maybe', 'likely', 'high'];
  var MARK = ['main', 'fc', 'media', 'tube', 'capital', 'titan', 'fax', 'hauler', 'cyno', 'tackle', 'logi', 'command', 'ewar', 'bomber', 'covert', 'dps', 'rat', 'mine', 'super', 'lancer', 'dic', 'blops', 'jf', 'gank', 'smart', 'solo', 'skirm', 'fleet', 'camp', 'at', 'ded', 'mis', 'aby', 'explo'];
  var ROLE = ['dps', 'tackle', 'logi', 'command', 'ewar', 'bomber', 'capital', 'titan', 'fax', 'hauler', 'covert', 'cyno'];
  var CAP = ['titan', 'super', 'carrier', 'dread', 'fax', 'lancer', 'blops'];
  var TRAIT = ['win', 'solo', 'gang', 'blob', 'grow', 'final', 'dmg', 'dic', 'inty', 'ewar', 'logi', 'boost', 'bomber', 'blops', 't3c', 'cap', 'frig', 'up', 'ind', 'pcap', 'struct', 'pod', 'capup', 'blopsup', 'busy', 'home', 'hulls', 'clock'];
  var MIN = 6e4, DAY = 864e5, FIRST = Date.UTC(2026, 11, 1) / MIN, SIZES = 5, PREY = 7;

  // ---------- writing ----------
  function share(x) { return Math.round((+x || 0) * 1e4); }              // 0.6932 -> 6932
  function money(x) { return +(+x || 0).toPrecision(4) / 1e4; }           // four digits are more than the page shows
  function flat(l, f) { return l.reduce(function (o, x) { return o.concat(f(x)); }, []); }
  function places(list, l) { return (l || []).map(function (x) { return list.indexOf(x); }).filter(function (i) { return i >= 0; }); }
  function region(k) { var m = /^wh(\d+)$/.exec(k); return m ? -m[1] : +k || 0; }   // a wormhole class is below zero
  function next(m, key) { return m && m.top.length ? [share(m.chance)].concat(m.top.slice(0, 3).map(function (x) { return key(x.key); })) : 0; }
  // the alts of the first page: those the header names and those who may come along, in the order of the report
  function altsOf(r, max) {
    var l = (r.mbx && r.mbx.alts) || [], main = r.mbx && r.mbx.main;
    var by = l.slice().sort(function (a, b) { return (b.id === main ? 1 : 0) - (a.id === main ? 1 : 0) || ((b.comes && b.comes.p) || 0) - ((a.comes && a.comes.p) || 0); }).slice(0, max);
    return l.filter(function (x) { return by.indexOf(x) >= 0; });
  }
  /* o: {tier: the tier it was made with, alts: how many of them at most, main: id of the likely main, come: the chance from
     which a companion is shown with ship and share} */
  function pack(r, o) {
    var at = Math.round(r.at / MIN), nm = r.names || {}, tk = r.tk || {}, T = r.totals || {}, one = r.kind === 'character';
    var head = [VERSION, KIND.indexOf(r.kind), at, r.id, r.name, r.to ? Math.max(0, Math.round(at - r.to / MIN)) : -1, r.lastSys || 0, T.kd || 0, T.kl || 0, money(T.iskD), money(T.iskL),
      Math.round(Date.parse(r.born) / DAY) || 0, TIER.indexOf(o.tier), flat((r.systems || []).slice(0, one ? 2 : 3), function (x) { return [x[0], x[1]]; }), r.risk ? [r.risk.level, r.risk.band] : r.skill ? [r.skill.score || 0, r.skill.tier || 0] : 0, r.risk ? 1 : 0];
    if (!one) {
      var g = r.grp, f = r.found || {}, H = r.hours;
      return head.concat([r.ticker || '', r.members || 0, r.corps || 0, H ? [H.peak, share(H.share)] : 0,
        g ? [f.docs || g.docs.length, f.fcs || g.fcs.length, g.steady || 0, g.pilots || 0, g.med || 0, g.max || 0] : [f.docs || 0, f.fcs || 0, 0, 0, 0, 0]]);
    }
    var d = r.duet || {}, N = d.next, x = r.ins, nx = x && x.next, tr = x && x.traits, w = r.week || {}, so = d.sortie && d.sortie.hulls.length ? d.sortie : null, pv = d.pve || {};
    var lost = (r.events || []).filter(function (e) { return e.loss; })[0], sg = ((r.skill && r.skill.f) || []).filter(function (y) { return y.k === 'sg'; })[0], all = (r.roles || []).reduce(function (n, y) { return n + y[1]; }, 0);
    var roles = d.roles && d.roles.shares.length ? d.roles.shares.map(function (y) { return [y.role, y.share]; }) : (r.roles || []).map(function (y) { return [y[0], y[1] / all]; });
    var A = altsOf(r, o.alts);
    return head.concat([
      [r.corp || 0, nm[r.corp] || '', tk['c' + r.corp] || '', r.ally || 0, nm[r.ally] || '', tk['a' + r.ally] || ''], r.sec == null ? null : Math.round(r.sec * 10), places(MARK, r.marks), r.hours ? r.hours.top.slice(0, 2) : [],
      so ? [so.n].concat(flat(so.hulls.slice().sort(function (p, q) { return q.sorties - p.sorties; }).slice(0, 3), function (h) { return [h.hull, h.sorties]; })) : 0,
      so ? 0 : (r.flown || []).slice(0, 3).map(function (y) { return y[0]; }),
      lost ? [lost.km, Math.max(0, Math.round(at - lost.t / MIN)), lost.ship, money(lost.isk)] : 0,
      flat(roles.filter(function (y) { return ROLE.indexOf(y[0]) >= 0 && y[1] >= 0.05; }).slice(0, 3), function (y) { return [ROLE.indexOf(y[0]), share(y[1])]; }),
      d.cap && d.cap.capital ? [d.cap.score100, CAP.indexOf(d.cap.mainKind)] : 0, w.kills ? (w.split ? [w.split[0], w.split[1]] : w.kills) : 0, sg ? +sg.v[0] || 0 : -1,
      r.crew ? [r.crew.n, r.crew.w, r.crew.alts, r.crew.people] : 0,
      N ? [next(N.hull, Number), next(N.block, Number), next(N.region, region)] : 0,
      nx ? [nx.size.map(share), nx.grow ? share(nx.grow[1]) : -1, share(nx.cap[1]), share(nx.blops[1]), nx.prey.map(share)] : 0,
      x ? [x.h3 == null ? -1 : share(x.h3), x.h24 == null ? -1 : share(x.h24)] : 0,
      ['rat', 'mine'].map(function (k) { return pv[k] && pv[k].n >= 2 ? [pv[k].n, share(pv[k].p)] : 0; }),
      tr ? [tr.n || 0].concat(tr.list.filter(function (y) { return TRAIT.indexOf(y.k) >= 0; }).map(function (y) { return [TRAIT.indexOf(y.k), y.top, share(y.v), share(y.avg), y.x == null ? 0 : y.x]; })) : 0,
      o.main || 0, ((r.mbx && r.mbx.alts) || []).length - A.length,
      A.map(function (a) {
        var c = a.comes, near = c && c.p >= o.come, H = near ? c.hulls.slice(0, 3) : ((a.fly && a.fly.hulls) || []).slice(0, 2);
        return [a.id, nm[a.id] || '', LEVEL.indexOf(a.level), places(MARK, a.marks), c ? [c.fights, c.came, share(c.p)] : 0, flat(H, function (h) { return near ? [h[0], share(h[1])] : [h[0], 0]; })];
      })
    ]);
  }

  // ---------- reading: nothing in it is trusted ----------
  function num(x, max) { x = typeof x === 'number' && isFinite(x) ? x : 0; return Math.max(0, Math.min(max || 1e15, x)); }
  function int(x, max) { return Math.round(num(x, max)); }
  function part(x) { return num(x, 1e4) / 1e4; }
  function isk(x) { return num(x) * 1e4; }
  // control characters and marks that turn the direction of writing are no part of a name
  function text(x, n) { return typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').slice(0, n) : ''; }
  function list(x, n) { return Array.isArray(x) ? x.slice(0, n) : []; }
  function word(l, i) { return typeof i === 'number' && i >= 0 && i < l.length && i % 1 === 0 ? l[i] : ''; }
  function words(l, a) { return list(a, l.length).map(function (i) { return word(l, i); }).filter(Boolean); }
  function pairs(a, n) { var o = []; a = list(a, n * 2); for (var i = 0; i + 1 < a.length; i += 2) o.push([int(a[i]), a[i + 1]]); return o; }
  function regionKey(n) { return typeof n === 'number' && n < 0 ? 'wh' + int(-n, 99) : String(int(n)); }
  function plain(n) { return String(int(n)); }
  function top(m, key) { m = list(m, 4); return { chance: part(m[0]), top: m.slice(1).map(function (k) { return { key: key(k) }; }) }; }
  function two(v) { return [1 - part(v), part(v)]; }
  function parts(a, n) { a = list(a, n); while (a.length < n) a.push(0); return a.map(part); }

  function unpack(a) {
    if (!Array.isArray(a) || a[0] !== VERSION) throw new Error('version');
    var kind = word(KIND, a[1]), id = int(a[3]), name = text(a[4], 60).trim(), now = Math.ceil(Date.now() / MIN), at = int(a[2]);
    if (!kind || !id || !name || at < FIRST || at > now + 1440) throw new Error('no result');
    at = Math.min(at, now) * MIN;
    var r = { shared: true, kind: kind, id: id, name: name, at: at, off: 0, tier: word(TIER, a[12]) || TIER[0], to: a[5] >= 0 ? at - int(a[5]) * MIN : 0, lastSys: int(a[6]),
      totals: { kd: int(a[7]), kl: int(a[8]), iskD: isk(a[9]), iskL: isk(a[10]) }, born: a[11] ? new Date(int(a[11], 3e4) * DAY).toISOString() : '',
      systems: pairs(a[13], 3).map(function (x) { return [x[0], int(x[1])]; }), names: {}, tk: {}, events: [], skill: { score: 0, tier: 0, f: [] }, hours: null, week: {}, marks: [], roles: [], flown: [], gone: 0, mbx: null };
    var g = list(a[14], 2), b = a.slice(16);
    if (a[15]) r.risk = { level: int(g[0], 10), band: Math.max(1, int(g[1], 5)), why: [] };
    else r.skill = { score: int(g[0], 100), tier: int(g[1], 5), f: [] };
    if (kind !== 'character') {
      r.ticker = text(b[0], 8); r.members = int(b[1]); r.corps = int(b[2]);
      if (b[3]) { g = list(b[3], 2); r.hours = { peak: int(g[0], 23), share: part(g[1]), top: [] }; }
      g = list(b[4], 6).map(function (x) { return int(x, 1e6); });
      r.sum = { docs: g[0] || 0, fcs: g[1] || 0, steady: g[2] || 0, pilots: g[3] || 0, med: g[4] || 0, max: g[5] || 0 };
      return r;
    }
    var c = list(b[0], 6), d = r.duet = {}, x = null;
    r.corp = int(c[0]); r.ally = int(c[3]);
    if (r.corp) { r.names[r.corp] = text(c[1], 60); if (c[2]) r.tk['c' + r.corp] = text(c[2], 8); }
    if (r.ally) { r.names[r.ally] = text(c[4], 60); if (c[5]) r.tk['a' + r.ally] = text(c[5], 8); }
    if (typeof b[1] === 'number') r.sec = Math.max(-100, Math.min(100, b[1])) / 10;
    r.marks = words(MARK, b[2]); r.hours = { top: list(b[3], 2).map(function (v) { return int(v, 6); }) };
    if (b[4]) d.sortie = { n: Math.max(1, int(b[4][0])), hulls: pairs(list(b[4], 7).slice(1), 3).map(function (h) { return { hull: h[0], sorties: int(h[1]) }; }) };
    r.flown = list(b[5], 3).map(function (v) { return [int(v)]; });
    if (b[6]) { g = list(b[6], 4); r.events = [{ loss: true, km: int(g[0]), t: at - int(g[1]) * MIN, ship: int(g[2]), isk: isk(g[3]) }]; }
    d.roles = { shares: pairs(b[7], 3).map(function (y) { return { role: word(ROLE, y[0]), share: part(y[1]) }; }).filter(function (y) { return y.role; }) };
    if (b[8]) { g = list(b[8], 2); if (word(CAP, g[1])) d.cap = { capital: true, score100: int(g[0], 100), mainKind: word(CAP, g[1]) }; }
    r.week = Array.isArray(b[9]) ? { kills: 1, split: [int(b[9][0]), int(b[9][1])] } : { kills: int(b[9]) };
    if (b[10] >= 0) r.skill.f = [{ k: 'sg', v: [num(b[10])] }];
    if (b[11]) { g = list(b[11], 4).map(function (v) { return int(v, 1e5); }); r.crew = { n: g[0] || 0, w: g[1] || 0, alts: g[2] || 0, people: g[3] || 0 }; }
    if (b[12]) { g = list(b[12], 3); d.next = { hull: top(g[0], plain), block: top(g[1], function (k) { return String(int(k, 7)); }), region: top(g[2], regionKey) }; }
    if (b[13] || b[14] || b[16]) x = r.ins = {};
    if (b[13]) { g = list(b[13], 5); x.next = { size: parts(g[0], SIZES), grow: g[1] >= 0 ? two(g[1]) : null, cap: two(g[2]), blops: two(g[3]), prey: parts(g[4], PREY) }; }
    if (b[14]) { g = list(b[14], 2); x.h3 = g[0] >= 0 ? part(g[0]) : null; x.h24 = g[1] >= 0 ? part(g[1]) : null; }
    g = list(b[15], 2); d.pve = {}; ['rat', 'mine'].forEach(function (k, i) { if (g[i]) d.pve[k] = { n: int(g[i][0], 1e4), p: part(g[i][1]) }; });
    if (b[16]) x.traits = { n: int(b[16][0]), list: list(b[16], 7).slice(1).map(function (y) { y = list(y, 5); return { k: word(TRAIT, y[0]), top: int(y[1], 100), v: num(y[2]) / 1e4, avg: num(y[3]) / 1e4, x: int(y[4]) }; }).filter(function (y) { return y.k; }) };
    r.gone = int(b[18], 1e4);
    r.mbx = { main: int(b[17]), alts: list(b[19], 20).map(function (y) {
      y = list(y, 6); var i = int(y[0]), H = pairs(y[5], 3).map(function (h) { return [h[0], part(h[1])]; }), m = list(y[4], 3); r.names[i] = text(y[1], 60);
      return { id: i, level: word(LEVEL, y[2]) || LEVEL[0], marks: words(MARK, y[3]), why: [], comes: y[4] ? { fights: int(m[0]), came: int(m[1]), p: part(m[2]), hulls: H } : null, fly: { n: 1, hulls: H } };
    }).filter(function (y) { return y.id; }) };
    return r;
  }
  // ---------- the short link (owner, 2026-12-25: "그냥 일반 링크로도 짧게 못만드나?") ----------
  /* About 45 characters for a pilot without alts, 75 with three, 32 for a corporation or alliance: what the text for Discord
     says, no names. The reader's app asks for those and for the all-time totals (fill() of app/opintel.js). As the short
     d-scan links of app/util.js: 'b' + base64url of unsigned base-128 varints, chances in thousandths:
       SHORT, kind + 4 * tier + 16 when there is a risk level, id, minutes since FIRST, level or score, band or tier;
       pilot: next ship, chance, hours + 1, chance, region (place()), chance, marks (one bit each), main (0 nobody, 1 the
         pilot, from 2 the alts), alts left out, n, then [id, level + 4 * (chance to come along + 1), ship];
       group: doctrines, likely FCs, regulars, pilots, fleet size (median, largest), busiest hours + 1, their share;
     and a check sum, for links get cut. */
  var SHORT = 2, SHORT_ALTS = 3;
  function place(k) { return k < 0 ? -2 * k - 1 : k > 1e7 ? 2 * (k - 1e7) : 0; }
  function placeOf(n) { return n % 2 ? -(n + 1) / 2 : 1e7 + n / 2; }
  function check(b) { return b.reduce(function (n, x) { return (n * 31 + x) % 127; }, SHORT); }
  function short(r, o) {
    var out = [], one = r.kind === 'character', put = function (n) { n = Math.max(0, Math.round(+n || 0)); while (n >= 128) { out.push(n % 128 + 128); n = Math.floor(n / 128); } out.push(n); };
    var k = r.risk ? [r.risk.level, r.risk.band] : r.skill ? [r.skill.score, r.skill.tier] : [0, 0], m = function (x) { return Math.round((+x || 0) * 1e3); };
    [SHORT, KIND.indexOf(r.kind) + 4 * Math.max(0, TIER.indexOf(o.tier)) + (r.risk ? 16 : 0), r.id, Math.round(r.at / MIN) - FIRST, k[0], k[1]].forEach(put);
    if (one) {
      var N = (r.duet && r.duet.next) || {}, A = altsOf(r, SHORT_ALTS), all = (r.mbx && r.mbx.alts) || [];
      var next = function (x, f) { var y = x && x.top.length ? f(x.top[0].key) : 0; put(y); put(y ? m(x.chance) : 0); };
      next(N.hull, Number); next(N.block, function (y) { return +y + 1; }); next(N.region, function (y) { return place(region(y)); });
      put(places(MARK, r.marks).reduce(function (n, i) { return n + Math.pow(2, i); }, 0));
      put(!o.main ? 0 : o.main === r.id ? 1 : A.map(function (x) { return x.id; }).indexOf(o.main) + 2); put(all.length - A.length); put(A.length);
      A.forEach(function (x) { var H = ((x.comes && x.comes.hulls) || (x.fly && x.fly.hulls) || [])[0]; put(x.id); put(Math.max(0, LEVEL.indexOf(x.level)) + (x.comes ? 4 * (m(x.comes.p) + 1) : 0)); put(H ? H[0] : 0); });
    } else {
      var g = r.grp || {}, f = r.found || {}, H = r.hours;
      [f.docs || (g.docs || []).length, f.fcs || (g.fcs || []).length, g.steady, g.pilots, g.med, g.max, H ? H.peak + 1 : 0, H ? m(H.share) : 0].forEach(put);
    }
    out.push(check(out));
    return 'b' + btoa(String.fromCharCode.apply(null, out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  // -> what unpack() gives, with the id for a name (brief: names and totals are still to be asked for)
  function open(tok) {
    if (!/^b[\w-]{8,300}$/.test(tok)) throw new Error('token');
    var b = atob(tok.slice(1).replace(/-/g, '+').replace(/_/g, '/')).split('').map(function (c) { return c.charCodeAt(0); }), sum = b.pop(), at = 0;
    var num = function () { for (var n = 0, f = 1, i = 0; i < 7; i++, f *= 128) { if (at >= b.length) break; var c = b[at++]; n += c % 128 * f; if (c < 128) return n; } throw new Error('number'); };
    if (num() !== SHORT || check(b) !== sum) throw new Error('no result');
    var h = num(), id = num(), a = [VERSION, h % 4, num() + FIRST, id, String(id), -1, 0, 0, 0, 0, 0, 0, Math.floor(h / 4) % 4, [], [num(), num()], h >= 16 ? 1 : 0], list = [], i, n;
    if (h % 4) { for (i = 0; i < 8; i++) list.push(num()); a = a.concat(['', 0, 0, list[6] ? [list[6] - 1, list[7] * 10] : 0, list.slice(0, 6)]); }
    else {
      var next = function (f) { var y = num(), c = num(); return y ? [c * 10, f(y)] : 0; }, N = [next(Number), next(function (y) { return y - 1; }), next(placeOf)], bits = num(), marks = [];
      for (i = 0; i < MARK.length; i++) if (Math.floor(bits / Math.pow(2, i)) % 2) marks.push(i);
      var main = num(), gone = num();
      for (i = 0, n = Math.min(num(), SHORT_ALTS); i < n; i++) { var who = num(), l = num(), ship = num(), c = Math.floor(l / 4); list.push([who, '', l % 4, [], c ? [0, 0, (c - 1) * 10] : 0, ship ? [ship, 0] : []]); }
      a = a.concat([[], null, marks, [], 0, [], 0, [], 0, 0, -1, 0, N, 0, 0, [0, 0], 0, main === 1 ? id : main ? (list[main - 2] || [0])[0] : 0, gone, list]);
    }
    if (at !== b.length) throw new Error('size');
    var r = unpack(a); r.brief = true;
    return r;
  }
  // ---------- six characters, the text on the server (server/reports/worker.js, link()) ----------
  var STORE = 'https://catseye-reports.evecatseye.workers.dev', CODE = /^[ac-ikm-yA-HJ-NP-Z2-9]{6}$/, codes = {}, PAGE = 'https://catseye-eve.github.io/d/#';
  function ask(path, o) {
    return Promise.resolve().then(function () { return ((root.WCNet && root.WCNet.fetch) || root.fetch)(STORE + path, o, 6000); }).then(function (r) {
      if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
      return r.json();
    });
  }
  // The server takes 2,400 characters at once: about 200 names of a local list. A longer text goes in parts, and a list of
  // their codes stands for it: {k: 'pt', c: [codes]}
  var ROOM = 2400, PARTS = 9;
  function put(tok) {
    return ask('/l', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: tok }) }).then(function (j) {
      if (!CODE.test(j.c)) throw new Error('code');
      return j.c;
    });
  }
  function save(tok) {   // the same result asked for twice keeps its code
    if (codes[tok]) return Promise.resolve(codes[tok]);
    var n = Math.ceil(tok.length / (ROOM - 1)), each = Math.ceil(tok.length / n), list = [], i, job;
    if (tok.length <= ROOM) job = put(tok);
    else if (n > PARTS) return Promise.reject(new Error('size'));
    else for (i = 0; i < n; i++) list.push(put('z' + tok.slice(i * each, (i + 1) * each)));
    return (job || Promise.all(list).then(function (c) { return put('j' + btoa(JSON.stringify({ k: 'pt', c: c })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')); })).then(function (c) { return (codes[tok] = c); });
  }
  function partsOf(t) {
    var p = null;
    try { p = t[0] === 'j' && JSON.parse(atob(t.slice(1).replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { /* a text of its own */ }
    return p && p.k === 'pt' && Array.isArray(p.c) && p.c.length > 1 && p.c.length <= PARTS && p.c.every(function (c) { return CODE.test(c); }) ? p.c : null;
  }
  function get(code) { return ask('/l/' + code).then(function (j) { return String(j.t || ''); }); }
  function load(code) {
    return get(code).then(function (t) {
      var c = partsOf(t);
      return c ? Promise.all(c.map(get)).then(function (l) { return l.map(function (x) { return x.slice(1); }).join(''); }) : t;
    });
  }
  root.WCOpShare = { PAGE: PAGE, save: save, load: load, CODE: CODE, store: STORE, pack: pack, unpack: unpack, short: short, open: open, lists: { mark: MARK, role: ROLE, cap: CAP, trait: TRAIT, sizes: SIZES, prey: PREY } };
})(typeof window !== 'undefined' ? window : globalThis);
