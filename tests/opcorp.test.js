// what a membership adds about corporations and alliances (app/opcorp.js): the changes of the last 30 days (Ruby), the record
// of the own corporation against the one looked up and the report on the own corporation (Obsidian). Lower tiers keep all
// they had and see only how much there is. Every group and pilot here is made up
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read, webFiles } = require('./helpers');

const K = require('../app/opcorp.js'), TX = require('../app/i18n.js');
const t = (k, ...a) => String((TX[k] || [k, k])[1]).replace(/\{(\d)\}/g, (_, n) => (a[+n] == null ? '' : a[+n]));
const tick = (ms) => new Promise((ok) => setTimeout(ok, ms || 0)), j = (x) => JSON.parse(JSON.stringify(x)), deq = (a, b, m) => assert.deepStrictEqual(j(a), j(b), m);
const box = {}; box.window = box; vm.runInNewContext(read('data/ships.js'), box);
const HOUR = 36e5, DAY = 24 * HOUR, TO = Math.floor(Date.now() / DAY) * DAY, FORGE = 10000002, DELVE = 10000060, SYS = { 30000142: FORGE, 30004759: DELVE };
const OWN = 98000500, OWN_A = 99000500, FOE = 99000007, FOE_C = 98000070, CERB = 11993, RAVEN = 638, RIFTER = 587;
const region = (id) => SYS[id] || 0, day = (ms) => Math.floor(ms / DAY);
let next = 1;
const man = (c, corp, ally, ship) => ({ character_id: c, corporation_id: corp, alliance_id: ally || undefined, ship_type_id: ship || RIFTER });
const kill = (at, sys, victim, attackers, zkb) => ({ killmail_id: next++, killmail_time: new Date(at).toISOString(), solar_system_id: sys, victim, attackers, zkb: zkb || { totalValue: 1e8, labels: [] } });
const us = (c, ship) => man(c, OWN, OWN_A, ship), foe = (c, ship) => man(c, FOE_C, FOE, ship);

test('the facts of a group: two periods, regions, hours, and the record against each group', () => {
  const mine = (p) => p.corporation_id === OWN, l = [
    kill(TO - 40 * DAY + 5 * HOUR, 30000142, foe(1), [us(11), us(12)]),
    kill(TO - 10 * DAY + 20 * HOUR, 30004759, foe(2), [us(11)]),
    kill(TO - 9 * DAY + 20 * HOUR, 30004759, us(11, RAVEN), [foe(1), foe(2), man(3, OWN + 1, OWN_A)]),   // a corporation of the own alliance is no opponent
    kill(TO - 8 * DAY + 20 * HOUR, 31000005, us(12, 670), [foe(1)]),
    kill(TO - 5 * DAY, 30000142, us(13), [], { npc: true }), kill(TO - 120 * DAY, 30000142, foe(1), [us(11)]), kill(TO - 5 * DAY, 30000142, foe(1), [foe(2)])];
  const x = K.facts(l.concat(l[0]), mine, TO, region, TO - 90 * DAY);
  deq([x.n, x.d], [[1, 3], 60], 'NPC losses, older ones and killmails of others are out; each counts once');
  deq(x.r.slice().sort((a, b) => a[0] - b[0]), [[K.HOLES, 0, 1], [FORGE, 1, 0], [DELVE, 0, 2]].sort((a, b) => a[0] - b[0]));
  deq([x.h[5], x.h[20], x.l[20]], [2, 3, 1], 'pilots seen in each hour; a capsule is no lost ship');
  deq(x.f, [[FOE, 2, 2, day(TO - 8 * DAY), 30004759]]); deq(x.c, [[-FOE_C, 2, 2, day(TO - 8 * DAY), 30004759]]);
  assert.ok(!/ame/.test(JSON.stringify(x)), 'ids only');
});

const flat = (f) => Array.from({ length: 24 }, (_, i) => f(i));
// owner, 2026-12-26: "A콥이 꼭 A콥 혼자만 다니는게 아니다보니, 동맹 콥이랑 교전을 거의 같이 자주하는경우 ... 이런것도 보정해서 정보를 제공해주면 좋을듯?"
const HOLE = 31000777, PAL = 98000801, PAL_A = 99000801, NOW_AND_THEN = 98000802, SHIPS = { 1: 25, 2: 485, 3: 832, 4: 29 }, grpOf = (ty) => SHIPS[ty] || 0;
test('who fights beside them: the groups of the same side, how often, what they bring, and the size of the whole side', () => {
  const mine = (p) => p.corporation_id === OWN, l = [];
  for (let d = 1; d <= 20; d++) {
    const at = TO - d * DAY + 12 * HOUR, all = [us(11, 1), us(12, 1)];
    if (d % 4) all.push(man(21, PAL, PAL_A, 1), man(22, PAL + 5, PAL_A, d % 8 === 1 ? 2 : 3), man(23, PAL, PAL_A, 1), man(24, PAL, PAL_A, 4));   // 15 of 20 fights
    if (d % 5 < 2) all.push(man(31, NOW_AND_THEN, 0, 1));                 // 8 of 20
    if (d <= 4) all.push(man(41, 98000803, 0, 1));                        // too few
    if (d <= 10) all.push(man(51, 98000804, 0, 1));                       // shot at, and lost ships to them in the same fights
    all.push(man(61, 1000125, 0, 1), { faction_id: 500021, ship_type_id: 1 });
    l.push(kill(at, d % 2 ? HOLE : 30000142, man(700 + d, 98000900), all)); if (d <= 10) l.push(kill(at + 6e4, d % 2 ? HOLE : 30000142, man(51, 98000804), [us(11, 1)]));
  }
  l.push(kill(TO - 3 * DAY, 30000142, us(11), [man(21, PAL, PAL_A)]), kill(TO - 100 * DAY, 30000142, foe(1), [us(11), man(21, PAL, PAL_A)]), kill(TO - 2 * DAY, 30000142, foe(1), [man(21, PAL, PAL_A)]));
  const m = K.mates(l.concat(l[0]), mine, TO, grpOf); assert.strictEqual(m.n, 20, 'losses, older killmails and killmails without them are no fights'); assert.ok(l.every((k) => k.zkb));
  deq(m.l.map((x) => [x[0], x[1], x[2], x[3]]), [['a' + PAL_A, 15, 15, 4], ['c' + NOW_AND_THEN, 8, 8, 1]], 'the alliance as one, a corporation without one by itself; NPCs, the shot and the seldom are out');
  deq([m.own, m.alone, m.cap], [[2, 2], 0, [0, 3]]); assert.ok(m.all[0] >= 6 && m.all[1] >= 7); assert.strictEqual(m.logi[0], 0); assert.strictEqual(m.logi[1], 12);
  const [p, q] = m.l; deq(p[5].map((x) => x[0]), [1, 3, 2], 'their ships, no capsules'); deq([p[6], p[7], p[8]], [3, 12, [HOLE, 10]], 'in how many fights with capitals and logistics, and the wormhole they meet in'); deq(p[9], 0); assert.strictEqual(q[8][0], HOLE);
  assert.strictEqual(K.mates(l.slice(0, 5), mine, TO, grpOf), null, 'too few fights to say anything');
  assert.strictEqual(K.matesFor(m, 0), null); const r = K.matesFor(m, 1); deq(r.l.map((x) => [x[0], x[1], x[5], x[6], x[7], x[8]]), m.l.map((x) => [x[0], x[1], [], 0, 0, 0])); assert.ok(!('cap' in r) && !('logi' in r)); deq(r.all, m.all); assert.strictEqual(K.matesFor(m, 2), m);
  const many = Object.assign({}, m, { l: Array.from({ length: 8 }, () => p) }); assert.strictEqual(K.matesFor(many, 1).l.length, 3);
});
test('an Osprey or an Exequror beside them is logistics as well, though its group says cruiser', () => {
  const l = [], g = (ty) => (ty === 620 || ty === 621 ? 26 : grpOf(ty)); for (let d = 1; d <= 12; d++) l.push(kill(TO - d * DAY, 30000142, foe(1), [us(11, 1), man(21, PAL, PAL_A, d % 3 ? 620 : 621)]));
  const run = () => K.mates(l, (p) => p.corporation_id === OWN, TO, g), old = globalThis.WCRisk;
  try { globalThis.WCRisk = require('../app/oprisk.js'); const m = run(); deq([m.l[0][7], m.logi], [8, [0, 8]]); delete globalThis.WCRisk; deq(run().logi, [0, 0], 'without the table the groups alone, and no error'); } finally { if (old) globalThis.WCRisk = old; else delete globalThis.WCRisk; }
});
test('the own alliance of a corporation is named as such and is never taken for the shot side', () => {
  const l = []; for (let d = 1; d <= 12; d++) l.push(kill(TO - d * DAY, 30000142, foe(1), [us(11), man(21, OWN + 1, OWN_A, 1)]), kill(TO - d * DAY + 6e4, 30000142, man(9, OWN + 2, OWN_A), [us(11), man(21, OWN + 1, OWN_A, 1)]));
  const m = K.mates(l, (p) => p.corporation_id === OWN, TO, grpOf); deq(m.l.map((x) => [x[0], x[1], x[9]]), [['a' + OWN_A, 12, 1]]); deq([m.own[0], m.all[0], m.alone], [1, 2, 0]);
});

test('a main region has moved only in a large group and by enough; thin hours go over midnight', () => {
  const x = (a, b, r) => ({ n: [a, b], d: 60, r, h: flat(() => 0), l: flat(() => 0), f: [], c: [] });
  const moved = K.change(x(800, 400, [[FORGE, 600, 80], [DELVE, 80, 280]]), null);
  deq([moved.reg.moved, moved.reg.main, moved.day.map(Math.round)], [[FORGE, DELVE], DELVE, [13, 13]]); assert.strictEqual(K.news(moved), 1);
  assert.strictEqual(K.change(x(80, 40, [[FORGE, 60, 8], [DELVE, 8, 28]]), null).reg.moved, null, 'too few killmails to say so');
  assert.strictEqual(K.change(x(800, 400, [[FORGE, 400, 190], [DELVE, 390, 200]]), null).reg.moved, null, 'nearly even before and after');
  assert.strictEqual(K.change(x(800, 20, [[FORGE, 600, 20]]), null), null, 'a period without enough of them');
  const turn = { med: [10, 20], add: [{ main: CERB }], drop: [{ main: RAVEN }] }; assert.strictEqual(K.news(K.change(null, turn)), 2);
  assert.strictEqual(K.news(K.change(null, { med: [1, 1], add: [], drop: [] })), 0, 'nothing new: no covered card');
  deq(K.span(flat((i) => (i >= 22 || i < 4 ? 1 : 10)), 6), [22, 6 / 186]); deq(K.span(flat((i) => (i === 3 ? 9 : 1)), 3, true).slice(0, 1), [1]);
});

test('head to head: the own list first, else theirs turned round; no hours from a handful of pilots', () => {
  const busy = (at) => flat((i) => ((i - at + 24) % 24 < 6 ? 40 : 2)), own = { key: 'c' + OWN, ally: 'a' + OWN_A }, they = { key: 'a' + FOE };
  const ours = { f: [[FOE, 30, 10, 20000, 30000142]], c: [], h: busy(0) }, theirs = { f: [[OWN_A, 25, 60, 20001, 30004759]], c: [[-OWN, 9, 28, 20002, 30004759]], h: busy(2) };
  const v = K.versus(own, ours, theirs, they); deq([v.rec.k, v.rec.l, v.all.k, v.all.l], [30, 10, 60, 25]); assert.strictEqual(v.both[0] >= 2 && v.both[0] <= 3, true); assert.ok(v.quiet[1] < 0.1);
  deq([K.versus(own, null, theirs, they).rec.k, K.versus(own, null, theirs, they).rec.l], [28, 9], 'from their side'); assert.strictEqual(K.versus(own, null, theirs, they).h, null);
  assert.strictEqual(K.versus(own, { f: [], c: [], h: flat(() => 1) }, theirs, they).h, null);
});

// ---------- the report on the page ----------
// the group looked up fought in The Forge until a month ago and in Delve since, in Cerberuses then and in Ravens now
const T0 = Date.now() - HOUR, line = (n, from, corp, ally, ship) => Array.from({ length: n }, (_, i) => man(from + i, corp, ally, ship));
const theirs = []; for (let d = 1; d <= 80; d++) for (let q = 0; q < 2; q++) {
  const now = d <= 28, at = T0 - d * DAY - q * 6e4; if (d >= 29 && d <= 31) continue;
  theirs.push(kill(at, now ? 30004759 : 30000142, d % 8 ? man(7000 + d, 98000900, 0) : us(11 + q), line(12, 100, FOE_C, FOE, now ? RAVEN : CERB)));
}
const ourPages = []; for (let d = 1; d <= 80; d++) ourPages.push(kill(T0 - d * DAY - 3 * HOUR, 30000142, d % 4 ? man(7100 + d, 98000901, 0) : us(11, CERB), d % 4 ? line(5, 11, OWN, OWN_A) : [foe(100)]));
const NAMES = { [OWN]: 'Harrow Compact', [OWN_A]: 'Harrow League', [FOE]: 'Salt Road', [FOE_C]: 'Salt Road Corps' };
function panel(o) {
  const ctx = { console, setTimeout, clearTimeout, URL, document: { activeElement: null }, WC_SHIPS: box.WC_SHIPS }, on = {}, asked = [], loaded = [], store = o.store || {};
  ctx.globalThis = ctx.self = ctx.window = ctx; vm.createContext(ctx); ['app/oprisk.js', 'app/opmbx.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  const el = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener: (k, f) => { (on[k] = on[k] || []).push(f); } };
  const page = (p) => (new RegExp('^allianceID/' + FOE + '/$').test(p) ? o.pages || theirs : new RegExp('^corporationID/' + OWN + '/$').test(p) ? o.ownPages || ourPages : []);
  ctx.WCOpIntel.mount(el, { t, num: String, lang: () => 'en', ago: () => 'now', when: String, sysLink: () => 'x', sysRegion: region, regionName: (id) => ({ [FORGE]: 'The Forge', [DELVE]: 'Delve' })[id], portrait: () => Promise.resolve(null), loadShips: () => Promise.resolve(),
    loadScript: (f) => { loaded.push(f); vm.runInContext(read(f), ctx); return Promise.resolve(); }, fileWait: 200, site: () => Promise.reject(new Error('HTTP 404')),
    sso: { current: () => ({ id: 900, name: 'Reader' }), member: () => (o.tier ? { until: '', tier: o.tier } : false), onMember() {} },
    load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); }, esiGet: () => Promise.resolve({ ticker: 'TICK' }),
    esiPost: (p, ids) => Promise.resolve(/affiliation/.test(p) ? [Object.assign({ character_id: 900 }, o.own || { corporation_id: OWN, alliance_id: OWN_A })] : ids.map((id) => ({ id, name: NAMES[id] || 'Pilot ' + id }))),
    zk: (u) => { const p = u.replace('https://zkillboard.com/api/', ''); asked.push(p); return Promise.resolve(/^stats/.test(p) ? { info: { name: NAMES[/\d+/.exec(p)[0]], memberCount: 40, allianceID: o.ally } } : page(p)); } });
  const press = (sel) => on.click.forEach((f) => f({ target: { closest: (s) => (s === sel ? { dataset: {} } : null) } }));
  return { el, asked, loaded, store, press, foe: () => ctx.WCOpIntel.open({ kind: 'alliance', id: FOE, name: 'Salt Road' }), own: () => ctx.WCOpIntel.open({ kind: 'corporation', id: OWN, name: 'Harrow Compact' }), kept: () => JSON.parse(store.opiLast)[0].r };
}
const cards = (h) => [...h.matchAll(/<section class="opi-sec opi-s-([a-z]+)/g)].map((m) => m[1]), NEW = ['chg', 'vs', 'self', 'atk'];
const card = (h, key) => (new RegExp(`<section class="opi-sec opi-s-${key}[ "][^]*?</section>`).exec(h) || [''])[0];

test('Ruby reads what changed, Obsidian and VIP the record too; Silver keeps every card and learns only how much there is', async () => {
  const s = panel({}), r = panel({ tier: 'Ruby' }), o = panel({ tier: 'Obsidian' }), v = panel({ tier: 'VIP' }); for (const p of [s, r, o, v]) await p.foe();
  const [hs, hr, ho, hv] = [s, r, o, v].map((p) => p.el.innerHTML), has = (h) => NEW.filter((k) => cards(h).includes(k));
  deq([hs, hr, ho, hv].map(has), [[], ['chg'], ['chg', 'vs'], ['chg', 'vs']]);
  for (const k of ['gsum', 'gdoc', 'skill', 'hours', 'ships', 'with', 'recent']) assert.ok(hs.includes('opi-s-' + k), k + ' is still there for Silver'); assert.ok(!/opi-s-\w+ opi-cover/.test(hs), 'no card of the old ones is covered'); assert.ok(cards(ho).length > cards(hs).length);
  assert.match(card(hr, 'chg'), /gem gem-ruby/); assert.match(card(hr, 'chg'), /Main region: Delve/); assert.match(card(hr, 'chg'), /The Forge[^]*?Delve|Delve[^]*?The Forge/); assert.match(card(hr, 'chg'), /New doctrines[^]*Raven[^]*Doctrines not flown lately[^]*Cerberus/);
  assert.match(card(ho, 'vs'), /gem gem-obsidian/); assert.match(card(ho, 'vs'), /\[TICK\] Harrow Compact/); assert.match(card(ho, 'vs'), /not a forecast|A record/);
  // covered: kinds and numbers in the box of the first page, nothing that says what or who
  const C = s.kept().cover; deq([C.chg, s.kept().more], [{ n: 2 }, {}]); assert.ok(C.vs.n > 0); deq(Object.keys(r.kept().cover), ['vs']); deq(o.kept().cover, {});
  const more = card(hs, 'more') || hs.slice(hs.indexOf('opi-more')); assert.match(more, /Changes in the last 30 days/); assert.match(more, /Head to head/);
  assert.ok(!/Harrow|TICK/.test(hs) && !/Delve[^<]*→/.test(hs)); for (const p of [s, r, o, v]) assert.ok(!('facts' in p.kept()) && !('turn' in (p.kept().grp || {})), 'the figures behind it are not kept');
  assert.ok(s.asked.every((x) => !x.includes('corporationID/' + OWN)) && r.asked.every((x) => !x.includes('corporationID/' + OWN)), 'the own corporation is read for Obsidian only');
  assert.ok(o.loaded.includes('app/opcorp.js') && !read('map.html').includes('opcorp.js'), 'loaded with the first analysis of a group, not with the page');
});

test('who fights beside them, on the page: Silver learns how many, Ruby the names and the size, Obsidian what each brings', async () => {
  const pal = (n) => Array.from({ length: n }, (_, i) => man(800 + i, PAL, PAL_A, i ? RAVEN : 19720)), pages = theirs.map((k) => ({ ...k, attackers: k.attackers.concat(pal(6), k.killmail_id % 3 ? [man(900, NOW_AND_THEN, 0, RIFTER)] : []) }));
  NAMES[PAL_A] = 'Quiet Harbour'; NAMES[NOW_AND_THEN] = 'Lamp Oil Traders';
  const s = panel({ pages }), r = panel({ pages, tier: 'Ruby' }), o = panel({ pages, tier: 'Obsidian' }); for (const p of [s, r, o]) await p.foe(); const [hs, hr, ho] = [s, r, o].map((p) => p.el.innerHTML);
  assert.ok(!cards(hs).includes('pal')); deq([s.kept().cover.pal, s.kept().cover.palx], [{ n: 2 }, { n: 2 }]); assert.match(hs, /Who fights beside them[^]*What each ally brings/); assert.ok(!/Size with allies/.test(hs)); assert.ok(!('mates' in s.kept()), 'what lies behind it is not kept');
  assert.match(card(hr, 'pal'), /gem gem-ruby[^]*Usually <b>12<\/b> of their own in a fight, <b>19<\/b> with everyone beside them/); assert.match(card(hr, 'pal'), /Quiet Harbour[^]*nearly always[^]*Lamp Oil Traders/); assert.ok(!/opc-pal-h|ights with capitals/.test(hr)); deq([r.kept().cover.pal, r.kept().cover.palx], [undefined, { n: 2 }]);
  assert.match(hr, /Size with allies[^]*usually 19[^]*own pilots usually 12/); assert.match(card(ho, 'pal'), /Fights with capitals<\/span><span>0% → <b>100%<\/b>/); assert.match(card(ho, 'pal'), /opc-pal-h[^]*Raven/); assert.match(card(ho, 'pal'), /fights with capitals: \d+/);
  assert.match(card(ho, 'pal'), /4,?048 corporations and alliances/); const lone = panel({ tier: 'Ruby' }); await lone.foe(); assert.match(card(lone.el.innerHTML, 'pal'), /No group fights beside them regularly/); assert.ok(!/Size with allies/.test(lone.el.innerHTML));
  const S = {}; vm.runInNewContext(read('app/opshare.js'), Object.assign(S, { window: S })); assert.ok(!/Harbour|Lamp/.test(JSON.stringify(S.WCOpShare.pack(o.kept(), { tier: 'Obsidian', alts: 5 }))), 'a link to share holds none of it');
});

test('the own corporation is read once a day', async () => {
  const store = {}, a = panel({ tier: 'Obsidian', store }), n = (p) => p.asked.filter((x) => x === 'corporationID/' + OWN + '/').length;
  await a.foe(); assert.strictEqual(n(a), 1); const kept = JSON.parse(store.opiCorp); assert.strictEqual(kept.k, 'c' + OWN); assert.ok(JSON.stringify(kept).length < 6000);
  const b = panel({ tier: 'Obsidian', store }); await b.foe(); assert.strictEqual(n(b), 0);
});

test('the report on the own corporation, with one button; lower tiers are told of it, a pilot of an NPC corporation is told why not', async () => {
  const o = panel({ tier: 'Obsidian' }); assert.match(o.el.innerHTML, /data-opi-own/); o.press('[data-opi-own]'); for (let i = 0; i < 100 && !/opi-s-self/.test(o.el.innerHTML); i++) await tick(5);
  const h = o.el.innerHTML; assert.match(card(h, 'self'), /Thin hours/); assert.match(card(h, 'self'), /Active pilots[^]*Ships lost/); assert.match(card(h, 'atk'), /Salt Road/); assert.ok(!cards(h).includes('vs'), 'no record against oneself');
  const r = panel({ tier: 'Ruby' }), before = r.asked.length; r.press('[data-opi-own]'); await tick(20); assert.match(r.el.innerHTML, /id="opiTiers" open/); assert.strictEqual(r.asked.length, before, 'nothing is read or counted');
  await r.own(); assert.ok(!cards(r.el.innerHTML).includes('self')); deq(r.kept().cover.self, 1); assert.match(r.el.innerHTML, /Report on your corporation/);
  const n = panel({ tier: 'Obsidian', own: { corporation_id: 1000009 } }); n.press('[data-opi-own]'); await tick(20); assert.match(n.el.innerHTML, /NPC corporation/);
});

test('what a kept report shows again is what its tier read; a link to share holds none of it', async () => {
  const store = {}, o = panel({ tier: 'Obsidian', store }); await o.foe();
  const again = panel({ tier: 'Obsidian', store }); for (let i = 0; i < 100 && !/opi-s-vs/.test(again.el.innerHTML); i++) await tick(5); assert.ok(cards(again.el.innerHTML).includes('chg')); assert.strictEqual(again.asked.length, 0);
  const S = {}; vm.runInNewContext(read('app/opshare.js'), Object.assign(S, { window: S })); const packed = JSON.stringify(S.WCOpShare.pack(o.kept(), { tier: 'Obsidian', alts: 5 }));
  assert.ok(!/Harrow|TICK/.test(packed) && !packed.includes(String(OWN)), packed);
});

test('the texts stand in seven languages, every build carries the file, and the figures told are those measured', () => {
  const src = read('app/opcorp.js') + read('app/opintel.js') + read('app/opgroup.js'), used = new Set([...src.matchAll(/'(opc\.[a-zA-Z0-9]+)'/g)].map((m) => m[1])); NEW.forEach((k) => { used.add('opi.s.' + k); used.add('opi.q.' + k); });
  assert.ok(used.size > 25); used.forEach((k) => assert.strictEqual((TX[k] || []).filter(Boolean).length, 7, k)); Object.keys(TX).filter((k) => /^opc\./.test(k)).forEach((k) => assert.ok(used.has(k), k + ' is not used'));
  assert.ok(webFiles().includes('app/opcorp.js')); ['.github/workflows/pages.yml', '.github/workflows/build.yml'].forEach((f) => assert.ok(read(f).includes('app/opcorp.js'), f));
  deq(K.MATES_TEST, { groups: 4048, size: [0.16, 0.8], again: [0.68, 0.94] });
  deq(K.TEST, { moved: [0.34, 0.09], add: 0.47, drop: 0.29, stay: 0.54, quiet: [0.08, 0.13] });
});

test('who fights where: the groups and systems of each region in the last 30 days, all wormholes as one', () => {
  const B = require('../tools/build_groups.js'), end = 20800, buf = [], start = [], row = (back, sys, vic, atk) => { start.push(buf.length); buf.push(start.length, (end - back) * 86400 + 60, sys, ...vic, atk.length, 0); atk.forEach((p) => buf.push(...p)); };
  const p = (c, corp, ally) => [c, corp, ally || 0, RIFTER];
  for (let i = 1; i <= 5; i++) row(i, 30000142, p(1, OWN), [p(2, FOE_C, FOE), p(3, FOE_C, FOE), p(4, 1000009)]);
  row(2, 30004759, p(2, FOE_C, FOE), [p(1, OWN)]); row(3, 31000005, p(9, OWN), [p(2, FOE_C, FOE)]); row(4, 31000006, p(9, OWN), [p(2, FOE_C, FOE)]); row(5, 31000006, p(9, OWN), [p(2, FOE_C, FOE)]); row(40, 30000142, p(1, OWN), [p(2, FOE_C, FOE)]);
  for (let i = 1; i <= 3; i++) row(i, 30004759, p(1, PAL, PAL_A), [p(2, PAL, PAL_A), p(3, PAL, PAL_A)]);
  row(1, 30004759, p(2, FOE_C, FOE), [p(4, FOE_C, FOE)]);
  const r = B.regionsOf({ buf, start, to: end * DAY }, region, K.HOLES);
  deq(r[FORGE], { n: 5, g: [[-OWN, 0, 5, 1, end - 1, 5], [FOE, 5, 0, 2, end - 1, 5]], s: [[30000142, 5]] }, 'a group counts once on a killmail; a corporation of NPCs is nobody; a month is a month');
  deq(r[DELVE], { n: 5, g: [[PAL_A, 3, 3, 3, end - 1, 3]], s: [[30004759, 5]] }, 'both sides count once for participation and the three-mail cutoff'); deq([r[K.HOLES].n, r[K.HOLES].s], [3, [[31000006, 2], [31000005, 1]]]);
});

test('a former alliance on both sides is exempt only during membership', () => {
  const l = [];
  for (let d = 1; d <= 10; d++) l.push(kill(TO - d * DAY, HOLE, man(3, PAL, OWN_A), [man(1, OWN, d > 5 ? OWN_A : 0), man(2, PAL, OWN_A)]));
  const m = K.mates(l, (p) => p.corporation_id === OWN, TO, grpOf);
  deq([m.alone, m.l[0][1], m.l[0][9]], [5, 5, 0]);
});

test('the badge follows current corporation information even before the next fight', async () => {
  const ownPages = ourPages.map((k) => ({ ...k, attackers: k.attackers.concat(man(800, PAL, PAL_A)) }));
  const p = panel({ tier: 'Ruby', ownPages, ally: PAL_A });
  await p.own();
  assert.match(card(p.el.innerHTML, 'pal'), /their own alliance/);
});

test('reshipping retains roles and allied hulls without counting pilots twice', () => {
  const l = [], old = globalThis.WCRisk;
  for (let d = 1; d <= 10; d++) [2, 625, 1, 1].forEach((ty, i) => l.push(kill(TO - d * DAY + i * 60000, HOLE, foe(3), [us(1, ty), man(2, PAL, PAL_A, ty)])));
  try {
    globalThis.WCRisk = require('../app/oprisk.js');
    const m = K.mates(l, (p) => p.corporation_id === OWN, TO, (ty) => ty === 625 ? 26 : grpOf(ty));
    deq([m.own, m.all, m.cap, m.logi], [[1, 1], [2, 2], [10, 10], [10, 10]]);
    deq(m.l[0].slice(5, 8), [[[1, 10], [2, 10], [625, 10]], 10, 10]);
  } finally { if (old) globalThis.WCRisk = old; else delete globalThis.WCRisk; }
});

test('a player in an NPC corporation counts on the side without naming the corporation', () => {
  const l = [];
  for (let d = 1; d <= 10; d++) l.push(kill(TO - d * DAY, HOLE, man(3, 1000009), [us(1, 1), man(2, 1000009, 0, 3), { corporation_id: 1000009 }]));
  const m = K.mates(l, (p) => p.corporation_id === OWN, TO, grpOf);
  deq([m.alone, m.all, m.logi, m.l], [0, [2, 2], [0, 10], []]);
});
