'use strict';
// app/oplocal.js: a whole local list, one zKillboard page a pilot. Made-up pilots only.
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function load(files) { const ctx = { Date, Math, JSON, Promise, console, Intl, URL, setTimeout, clearTimeout }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx); files.forEach((f) => vm.runInContext(read(f), ctx, { filename: f })); return ctx; }
const j = (x) => JSON.parse(JSON.stringify(x));
const FILES = ['app/i18n.js', 'app/opmbx.js', 'app/oprisk.js', 'app/opcombat.js', 'app/oplocal.js'], ctx = load(FILES), A = ctx.WCOpLocal, TX = ctx.WCText;
const NOW = Date.now() / 1000, H = 3600, D = 86400, CORP = 98e6 + 1, types = { group: () => 26, cat: () => 6 }, h = { R: ctx.WCRisk, C: ctx.WCCombat, types };
let id = 5000;
const km = (ago, att, vic, o) => Object.assign({ killmail_id: ++id, killmail_time: new Date((NOW - ago) * 1000).toISOString(), solar_system_id: 31000001, zkb: {},
  victim: { character_id: vic || 9999, ship_type_id: 600 }, attackers: att.map((c) => ({ character_id: c, ship_type_id: 500 + (c % 7), damage_done: 10 })) }, o);
const who = (n, corp, ally) => ({ id: n, name: 'Pilot ' + 'abcdefghijklmnopqrstuvwxyz'[n % 26].repeat(4), corp: corp || 1000001, ally: ally || 0 });
const sets = (S) => j(A.gangs(S, A.ties(S, NOW))).map((l) => l.sort((a, b) => a - b)).filter((l) => l.length > 1);

test('pilots who fought side by side are one gang whatever their corporation; an NPC corporation is none', () => {
  const S = A.start([who(1, CORP), who(2, CORP + 1), who(3), who(4), who(5)]);
  A.add(S, 1, [km(2 * D, [1, 2]), km(40 * D, [1, 3])]);
  assert.deepStrictEqual(sets(S), [[1, 2]], 'a fight 40 days ago ties nobody, and 3, 4 and 5 share only a starter corporation');
  assert.deepStrictEqual(sets(A.start([who(1, CORP, 77), who(2, CORP + 1, 77), who(3, CORP)])), [[1, 2]], 'one alliance; the same corporation id without it is another group');
});

test('a friend of a friend does not join two gangs, and enemies stay apart', () => {
  const S = A.start([1, 2, 3, 11, 12, 13].map((n) => who(n)));
  A.add(S, 1, [km(D, [1, 2, 3]), km(3 * D, [1, 2, 3])]); A.add(S, 11, [km(D, [11, 12, 13], 0, { solar_system_id: 31000002 }), km(2 * D, [11, 12, 13], 0, { solar_system_id: 31000002 })]); A.add(S, 3, [km(20 * D, [3, 11])]);
  assert.deepStrictEqual(sets(S).sort(), [[1, 2, 3], [11, 12, 13]], 'one shared fight of nine pairs');
  const E = A.start([who(21), who(22)]);
  A.add(E, 21, [km(5 * D, [21, 22]), km(D, [21], 22), km(2 * D, [22], 21)]);
  assert.deepStrictEqual(sets(E), [], 'shot at each other more often than they fought together');
});

test('the pilot nobody has mentioned yet is read next, from the largest group first', () => {
  const S = A.start([who(1), who(2, CORP), who(3, CORP), who(4, CORP), who(5, CORP + 1)]);
  assert.strictEqual(A.next(S, NOW), 2);
  A.add(S, 2, [km(D, [2, 3, 1])]);
  assert.strictEqual(A.next(S, NOW), 5, '1 and 3 are known from the first page, 4 has a friend read');
  A.add(S, 5, []); assert.strictEqual(A.next(S, NOW), 4);
  A.add(S, 4, []); A.add(S, 1, []); A.add(S, 3, []); assert.strictEqual(A.next(S, NOW), 0);
});

test('bands: ten small-fight kills in 30 days with a fight this week is dangerous; old, none and not read are told apart', () => {
  const S = A.start([1, 2, 3, 4, 5, 6].map((n) => who(n))), many = (n, c, from) => Array.from({ length: n }, (_, i) => km(from + i * 5 * H, [c]));
  A.add(S, 1, many(12, 1, D)); A.add(S, 2, many(2, 2, D)); A.add(S, 3, many(12, 3, 60 * D)); A.add(S, 4, []);
  A.add(S, 6, Array.from({ length: 12 }, (_, i) => km(D + i * H, [6].concat(Array.from({ length: 30 }, (_x, q) => 700 + q)))));
  const R = A.result(S, NOW, h), b = (n) => R.by[n].band;
  assert.deepStrictEqual([1, 2, 3, 4, 5].map(b), ['hot', 'warn', 'calm', 'none', 'ask']);
  assert.notStrictEqual(b(6), 'hot', 'tags in a big fleet are no small-fight kills'); assert.strictEqual(R.by[6].kills, 0);
  assert.strictEqual(R.pilots[0].id, 1); assert.deepStrictEqual(j(R.n).hot, 1);
  assert.ok(R.by[1].risk.level >= 7); assert.strictEqual(R.by[5].risk, null);
});

test('a pilot seen only on a friend\'s page has dates and kills but no chance to win', () => {
  const S = A.start([who(1), who(2)]);
  A.add(S, 1, [km(D, [1, 2]), km(2 * D, [1, 2])]);
  const x = A.result(S, NOW, h).by[2];
  assert.strictEqual(x.read, false); assert.strictEqual(x.kills, 2); assert.strictEqual(x.risk, null); assert.strictEqual(x.band, 'warn');
  const Q = A.start([who(1), who(2)]); A.add(Q, 1, [km(20 * D, [1, 2])]);
  const R = A.result(Q, NOW, h); assert.strictEqual(R.by[1].band, 'calm'); assert.strictEqual(R.by[2].band, 'ask', 'nobody is called quiet before their own page is read');
});

test('a gang says how large it fights, when it last did, and whom it fought', () => {
  const S = A.start([who(1, CORP), who(2, CORP), who(3, CORP + 1), who(8), who(9)]);
  A.add(S, 1, [km(5 * H, [1, 2, 3, 801, 802], 8), km(30 * H, [1, 2, 803]), km(60 * H, [1, 3, 804, 805, 806])]); A.add(S, 8, [km(4 * H, [8, 9])]);
  const R = A.result(S, NOW, h), g = R.gangs.filter((x) => x.n === 3)[0], o = R.gangs.filter((x) => x.n === 2)[0];
  assert.strictEqual(g.size, 5); assert.strictEqual(g.fights, 3); assert.ok(Math.abs(NOW - g.last - 5 * H) < 2);
  assert.deepStrictEqual(j(g.groups), [['c' + CORP, 2], ['c' + (CORP + 1), 1]]);
  assert.strictEqual(R.gangs[g.foes[0] - 1], o); assert.strictEqual(R.gangs[o.foes[0] - 1], g);
});

test('numbered names count as one person', () => {
  const S = A.start([1, 2, 3].map((n) => ({ id: 2.1e9 + n, name: 'Test Miner ' + n, corp: CORP, ally: 0 })).concat([who(4)]));
  assert.deepStrictEqual(j(A.players(S, ctx.WCMbx, types.group)).map((l) => l.length), [3]);
  assert.deepStrictEqual(j(A.players(S, null, types.group)), [], 'works without the multibox module');
});

// ---- the screen ----
function panel(o) {
  const V = load(FILES).WCOpLocal, store = o.store || {};   // its own page: nothing remembered from the test before
  const el = { html: '', hidden: true, on: {}, addEventListener(k, f) { this.on[k] = f; }, set innerHTML(v) { this.html = v; }, get innerHTML() { return this.html; } }, asked = [];
  const t = (k, ...a) => { const r = TX[k]; assert.ok(r, k); return r[1].replace(/\{(\d)\}/g, (_, i) => a[i]); };
  const c = Object.assign({ t, lang: () => 'en', nameLang: () => 'en', num: String, ago: () => 'now', load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); }, loadShips: () => Promise.resolve(), loadScript: () => Promise.reject(new Error('offline')),
    zk: (u) => { asked.push(+u.match(/characterID\/(\d+)/)[1]); return Promise.resolve((o.pages || {})[asked[asked.length - 1]] || []); }, sso: { current: () => ({ id: 900, name: 'Me' }) }, mine: () => ['Me'] }, o.c);
  const v = V.view(c); v.mount(el);
  return { el, v, asked, store, V, c, press: (k) => el.on.click({ target: { closest: (q) => (q === '[data-opl]' ? { dataset: { opl: k } } : null) } }) };
}
const local = (people) => ({ people, nameOf: { [CORP]: 'Corp <One>' } });

test('nothing is read before the button, own group and characters never are, and names are escaped', async () => {
  const p = panel({ pages: { 1: [km(H, [1, 2])] } });
  p.v.set(local([{ id: 900, name: 'Me', corp: CORP + 5, ally: 0 }, { id: 901, name: 'Mate', corp: CORP + 5, ally: 0 }, { id: 1, name: 'A <b>', corp: CORP, ally: 0 }, { id: 2, name: 'Two', corp: CORP, ally: 0 }]));
  assert.strictEqual(p.asked.length, 0); assert.match(p.el.html, /Analyze 2 pilots/);
  await p.v.run();
  assert.deepStrictEqual(p.asked.slice().sort(), [1, 2]); assert.ok(!p.el.html.includes('A <b>') && p.el.html.includes('A &lt;b&gt;') && p.el.html.includes('Corp &lt;One&gt;'));
  assert.match(p.el.html, /2 of your own characters and group/);
});

test('without a login only the login line is shown', async () => {
  const p = panel({ c: { sso: { current: () => null, available: () => true } } }); p.v.set(local([who(1)])); await p.v.run();
  p.press('run'); await p.v.run();
  assert.strictEqual(p.asked.length, 0); assert.match(p.el.html, /Log in with EVE to use it: 3 local lists a day/); assert.ok(!p.el.html.includes('data-opl="run"')); assert.deepStrictEqual(p.store, {});
  let asked = 0; const q = panel({ c: { sso: { current: () => null, available: () => true, login: () => { asked++; return Promise.resolve(); } } } }); q.v.set(local([who(1)]));
  assert.match(q.el.html, /data-opl="login">Log in with EVE</, 'the way in stands beside it'); q.press('login'); assert.strictEqual(asked, 1);
});

test('forty pilots at most in one go, then the rest on request; a refusal keeps what was read', async () => {
  const many = Array.from({ length: 50 }, (_, i) => who(i + 1)), p = panel({}); p.v.set(local(many)); await p.v.run();
  assert.strictEqual(p.asked.length, 40); assert.match(p.el.html, /Read 10 more/); await p.v.run(); assert.strictEqual(new Set(p.asked).size, 50);
  let n = 0; const q = panel({ c: { zk: () => (++n > 3 ? Promise.reject(new Error('HTTP 429')) : Promise.resolve([])) } }); q.v.set(local(many)); await q.v.run();
  assert.strictEqual(n, 4); assert.match(q.el.html, /stopped answering after 3 pilots/); assert.match(q.el.html, /Read 40 more/);
});

// ---- the owner's rule: logged in only, three lists a day, the day turns at downtime ----
const used = (p) => (p.store.oplUsed ? JSON.parse(p.store.oplUsed)[900].l.length : 0);
const T = (s) => Date.parse(s), who1 = { id: 900, name: 'Me' }, box = (w) => { const m = {}; return { m, sso: { current: () => w.now }, load: (k, d) => (k in m ? JSON.parse(m[k]) : d), save: (k, v) => { m[k] = JSON.stringify(v); } }; };
test('three lists a day per device, back at 11:00 EVE time and not a second sooner', () => {
  const G = load(FILES).WCOpLocal, w = { now: null }, c = box(w), t = T('2026-12-22T12:00:00Z'), g = (k, at) => { const x = G.gate(c, k, at); return [x.ok, x.why, x.left]; };
  assert.strictEqual(G.LIMIT, 3);
  assert.deepStrictEqual(g('a', t), [false, 'login', 0]); assert.strictEqual(G.spend(c, 'a', t), false); assert.deepStrictEqual(c.m, {}, 'nothing without a login');
  w.now = who1;
  assert.deepStrictEqual(g('a', t), [true, '', 3]); assert.ok(G.spend(c, 'a', t)); assert.ok(G.spend(c, 'a', t));
  assert.deepStrictEqual(g('b', t), [true, '', 2], 'the same list counts once'); assert.ok(G.spend(c, 'b', t)); assert.ok(G.spend(c, 'b2', t));
  assert.deepStrictEqual(g('c', t), [false, 'used', 0]); assert.strictEqual(G.spend(c, 'c', t), false); assert.deepStrictEqual(g('a', t), [true, '', 0], 'reading on in a counted list');
  assert.deepStrictEqual(g('c', T('2026-12-23T00:00:01Z')), [false, 'used', 0], 'midnight is no reset');
  assert.deepStrictEqual(g('c', T('2026-12-23T10:59:59.999Z')), [false, 'used', 0]); assert.deepStrictEqual(g('c', T('2026-12-23T11:00:00Z')), [true, '', 3]);
  assert.strictEqual(G.untilReset(T('2026-12-23T10:59:00Z')), 60000); assert.strictEqual(G.untilReset(T('2026-12-23T11:00:00Z')), 864e5);
  w.now = { id: 901, name: 'Other' }; assert.deepStrictEqual(g('c', t), [false, 'used', 0], 'another character on the device has no count of its own'); assert.deepStrictEqual(g('a', t), [true, '', 0]);
  G.spend(c, 'd', T('2026-12-23T12:00:00Z')); assert.deepStrictEqual(Object.keys(JSON.parse(c.m.oplUsed)), ['901'], 'old days are dropped');
});

test('a browser that keeps nothing still counts, and clearing the storage does not give an analysis back', () => {
  const G = load(FILES).WCOpLocal, c = { sso: { current: () => who1 }, load: (_k, d) => d, save() {} }, t = T('2026-12-22T12:00:00Z');
  assert.ok(G.spend(c, 'a', t) && G.spend(c, 'b', t) && G.spend(c, 'b2', t)); assert.strictEqual(G.gate(c, 'c', t).why, 'used');
});

test('the fourth list is not read; the first ones, in any order of names, are still there', async () => {
  const store = {}, L1 = [who(1), who(2)], L2 = [who(3)], p = panel({ store });
  p.v.set(local(L1)); assert.strictEqual(used(p), 0); await p.v.run(); assert.strictEqual(used(p), 1);
  p.v.set(local(L2)); await p.v.run(); p.v.set(local([who(5)])); await p.v.run(); assert.strictEqual(p.asked.length, 4); assert.strictEqual(used(p), 3);
  p.v.set(local([who(4)])); assert.match(p.el.html, /all 3 analyses of today are used/); assert.ok(!p.el.html.includes('data-opl="run"'));
  p.press('run'); await p.v.run(); assert.strictEqual(p.asked.length, 4, 'no request for a fourth list');
  const real = Date.now, said = (ms) => { Date.now = () => Math.floor(real() / 864e5) * 864e5 + 11 * 36e5 - ms; try { const w = panel({ store: { oplUsed: JSON.stringify({ 900: { d: new Date(Date.now() - 11 * 36e5).toISOString().slice(0, 10), l: ['x', 'y', 'z'] } }) } }); w.v.set(local(L1)); return w.el.html.match(/next one opens in ([^.]*)\./)[1]; } finally { Date.now = real; } };
  assert.deepStrictEqual([said(20 * 36e5 - 1), said(3 * 36e5 + 1), said(59.5 * 6e4)], ['20 h 0 min', '3 h 1 min', '1 h 0 min'], 'never 60 minutes');
  const q = panel({ store }); q.v.set(local(L1.slice().reverse())); await new Promise((ok) => setTimeout(ok, 20));   // the page opened again
  assert.strictEqual(q.asked.length, 0); assert.match(q.el.html, /Today’s result again/); assert.match(q.el.html, /opl-tile/); assert.ok(!q.el.html.includes('data-opl="run"'));
  const o = panel({ store, c: { sso: { current: () => null } } }); o.v.set(local(L1)); await new Promise((ok) => setTimeout(ok, 20)); assert.ok(!o.el.html.includes('opl-tile'), 'no saved result without a login');
});

test('more of the same list is one analysis; no answer from zKillboard uses none; another tab cannot get a fourth', async () => {
  const many = Array.from({ length: 50 }, (_, i) => who(i + 1)), p = panel({}); p.v.set(local(many)); await p.v.run(); await p.v.run();
  assert.strictEqual(p.asked.length, 50); assert.strictEqual(used(p), 1);
  const down = panel({ c: { zk: () => Promise.reject(new Error('HTTP 503')) } }); down.v.set(local(many)); await down.v.run(); assert.strictEqual(used(down), 0);
  const store = {}, a = panel({ store }), b = panel({ store }), d = panel({ store }), X = [who(1), who(2)], W = panel({ store }); W.v.set(local([who(9)])); await W.v.run();
  const Y = [who(3), who(4)], Z = [who(5), who(6)];
  a.v.set(local(X)); b.v.set(local(Y)); d.v.set(local(Z)); await Promise.all([a.v.run(), b.v.run(), d.v.run()]);
  assert.strictEqual(JSON.parse(store.oplUsed)[900].l.length, 3); assert.strictEqual([a, b, d].filter((x) => x.el.html.includes('opl-tile')).length, 2, 'the last tab stops at its first page');
});

test('signing out while it reads ends the reading', async () => {
  const w = { now: who1 }; let n = 0; const p = panel({ c: { sso: { current: () => w.now }, zk: () => { if (++n === 2) w.now = null; return Promise.resolve([]); } } });
  p.v.set(local([who(1), who(2), who(3), who(4)])); await p.v.run(); assert.strictEqual(n, 2); assert.ok(!p.el.html.includes('opl-tile'));
});

test('a new list ends the reading of the old one', async () => {
  let go; const seen = [], p = panel({ c: { zk: (u) => { seen.push(u); return new Promise((ok) => { go = ok; }); } } });
  p.v.set(local([who(1), who(2)])); const run = p.v.run(); while (!go) await new Promise((ok) => setTimeout(ok, 1));
  p.v.set(local([who(3)])); go([]); await run;
  assert.strictEqual(seen.length, 1); assert.match(p.el.html, /Analyze 1 pilots/); assert.strictEqual(p.v.state().got, 0);
});

test('every opl.* text exists in seven languages with the same placeholders, and the file is deployed and packed', () => {
  const used = new Set(['hot', 'warn', 'calm', 'none', 'ask'].map((k) => 'opl.' + k).concat(['tip.opl', 'opi.part']));
  for (const m of read('app/oplocal.js').matchAll(/'((?:opl|opi|tip|intel)\.[a-zA-Z.]+)'/g)) used.add(m[1]);
  used.forEach((k) => { if (k === 'opi.nb.') return; const row = TX[k]; assert.ok(row && row.length === 7 && row.every(Boolean), k); const ph = row.map((x) => (x.match(/\{\d\}/g) || []).sort().join()); assert.ok(ph.every((x) => x === ph[0]), k + ': ' + ph.join(' | ')); });
  Object.keys(TX).filter((k) => /^opl\./.test(k)).forEach((k) => assert.ok(used.has(k), k + ' is not used'));
  ['.github/workflows/build.yml', '.github/workflows/pages.yml', 'desktop-map/scripts/prepare-web.js'].forEach((f) => assert.ok(read(f).includes('app/oplocal.js'), f));
});

test('members of the owner\'s alliance read any number of lists, and none is counted', async () => {
  const store = {}, p = panel({ store, c: { sso: { current: () => who1, member: () => true, onMember() {} } } });
  for (const l of [[who(1)], [who(2)], [who(3)]]) { p.v.set(local(l)); await p.v.run(); }
  assert.strictEqual(p.asked.length, 3); assert.strictEqual(store.oplUsed, undefined);
});

test('a known commander is marked before and without a page of their own', () => {
  const c2 = load(FILES.concat('app/opknown.js')); c2.WC_KNOWN = { v: 1, to: '2026-12-23', tours: 5, fc: [1], media: { 2: [['y', 'https://forums.eveonline.com/t/1/2']] }, at: {} };
  const L = c2.WCOpLocal, S = L.start([who(1), who(2), who(3)]);
  L.add(S, 3, [km(D, [2, 3])]);
  const R = j(L.result(S, NOW, { known: c2.WCKnown, R: c2.WCRisk, C: c2.WCCombat, types })), of = (n) => R.pilots.find((x) => x.id === n);
  assert.deepStrictEqual([of(1).marks, of(2).marks, of(3).marks], [['fc'], ['tube'], []]);
  assert.strictEqual(of(1).band, 'ask', 'the mark says nothing about how dangerous they are now');
});

test('two NPC losses mark an Abyss runner without adding any PvP activity', () => {
  const S = A.start([who(1)]), O = load(['app/opintel.js']).WCOpIntel;
  const losses = [D, 100 * D].map((ago) => km(ago, [], 1, { solar_system_id: 32000001, zkb: { npc: true } }));
  A.add(S, 1, losses.concat(losses));
  const x = A.result(S, NOW, { ...h, marks: (id, list, roles, pv) => {
    assert.strictEqual(list.length, 0);
    assert.strictEqual(pv.aby.n, 2);
    return O.marksOf(h.C, id, list, [], roles, types, { own: {}, id: 0 }, pv);
  } }).by[1];
  assert.deepStrictEqual(j(x.marks), ['aby']);
  assert.deepStrictEqual(j([S.ev, x.last, x.kills, x.risk, x.hulls]), [[], 0, 0, null, []]);
});
