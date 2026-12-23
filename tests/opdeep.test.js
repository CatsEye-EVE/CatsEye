// what Ruby and Obsidian add to a pilot's report (app/opintel.js): the groups fought most, reinforcements, the likely alts in
// detail. Lower tiers keep everything they had, see covered cards and get counts without a name; made-up pilots throughout
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');

const TX = require('../app/i18n.js'), tick = (ms) => new Promise((ok) => setTimeout(ok, ms || 0));
const t = (k, ...a) => String((TX[k] || [k, k])[1]).replace(/\{(\d)\}/g, (_, n) => (a[+n] == null ? '' : a[+n]));
const j = (x) => JSON.parse(JSON.stringify(x)), deq = (a, b, m) => assert.deepStrictEqual(j(a), j(b), m);
const box = {}; box.window = box; vm.runInNewContext(read('data/ships.js'), box);
const DAY = 864e5, ME = 1001, ALT = 2002, MATE = 3003, FOE = 99000007, OTHER = 99000008, US = 99000100, HULL = 33697, MATE_SHIP = 11987, FOE_SHIP = 24702;
const who = (c, ally, ship) => ({ character_id: c, corporation_id: 98000000 + c, alliance_id: ally, ship_type_id: ship });
const km = (id, ms, victim, attackers) => ({ killmail_id: id, killmail_time: new Date(ms).toISOString(), solar_system_id: 30000142, victim, attackers, zkb: { totalValue: 1e8 } });
// twelve days: the pilot and the alt begin a fight with a kill, the mate and two more are on the kill three minutes later.
// Ten of the fights are against one alliance, two against another; the pilot and the alt also die together on eight days
const T0 = Date.now() - 36e5, fights = [];
for (let d = 1; d <= 12; d++) {
  const at = T0 - d * DAY, foe = d <= 10 ? FOE : OTHER;
  fights.push(km(1000 + d, at, who(50 + d, foe, FOE_SHIP), [who(ME, US, HULL), who(ALT, 0, 587)]),
    km(1100 + d, at + 18e4, who(70 + d, foe, FOE_SHIP), [who(ME, US, HULL), who(ALT, 0, 587), who(MATE, US, MATE_SHIP), who(4000 + d, US, 587), who(4100 + d, US, 587)]));
}
const losses = (c, n) => Array.from({ length: 8 }, (_, i) => km(n + i, T0 - (i + 1) * DAY + 6e5 + n / 100 * 1000, who(c, c === ME ? US : 0, HULL), [who(900 + i, FOE, FOE_SHIP)]));
const PAGES = { [`characterID/${ME}/`]: fights, [`characterID/${ALT}/`]: fights, [`losses/characterID/${ME}/`]: losses(ME, 300), [`losses/characterID/${ALT}/`]: losses(ALT, 400) };
const NAMES = { [ALT]: 'Quiet One', [MATE]: 'Late Friend', [FOE]: 'Red Alliance', [OTHER]: 'Blue Alliance', [US]: 'Own Alliance' };
const DEEP_ONLY = [String(FOE), String(OTHER), 'Red Alliance', 'Blue Alliance'];

function panel(tier, store, more) {
  const ctx = { console, setTimeout, clearTimeout, URL, document: { activeElement: null }, WC_SHIPS: box.WC_SHIPS }, on = {}, asked = []; store = store || {};
  ctx.globalThis = ctx.self = ctx.window = ctx; vm.createContext(ctx);
  ['app/oprisk.js', 'app/opmbx.js'].concat(more || [], 'app/opintel.js').forEach((f) => vm.runInContext(read(f), ctx));
  const el = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener: (k, f) => { (on[k] = on[k] || []).push(f); } }, now = { tier };
  ctx.WCOpIntel.mount(el, { t, num: String, lang: () => 'en', ago: () => 'now', when: String, sysLink: () => 'x', portrait: () => Promise.resolve(null), loadShips: () => Promise.resolve(),
    sso: { current: () => ({ id: 900, name: 'Reader' }), member: () => (now.tier ? { until: '', tier: now.tier } : false), onMember() {} },
    load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); },
    esiPost: (_p, ids) => Promise.resolve(ids.map((id) => ({ id, name: NAMES[id] || 'Pilot ' + id }))),
    zk: (u) => { const p = u.replace('https://zkillboard.com/api/', ''); asked.push(p); return Promise.resolve(/^stats/.test(p) ? { shipsDestroyed: 24, shipsLost: 8, iskDestroyed: 3e9, iskLost: 1e9, info: { name: 'Pilot ' + ME, corporationID: 98001001, allianceID: US } } : PAGES[p] || []); } });
  const press = (sel) => on.click.forEach((f) => f({ target: { closest: (s) => (s === sel ? { dataset: {} } : null) } }));
  return { O: ctx.WCOpIntel, el, asked, store, press, now, go: () => ctx.WCOpIntel.open({ kind: 'character', id: ME, name: 'Pilot ' + ME }), kept: () => JSON.parse(store.opiLast)[0].r };
}
const card = (h, key) => (new RegExp(`<section class="opi-sec opi-s-${key}[ "][^]*?</section>`).exec(h) || [''])[0];
const cards = (h) => [...h.matchAll(/<section class="opi-sec opi-s-([a-z]+)/g)].map((m) => m[1]);

test('Silver keeps every card it had and sees the three new ones covered: counts, and nothing that says who', async () => {
  const p = panel(null); await p.go(); const h = p.el.innerHTML, r = p.kept();
  for (const k of ['risk', 'hours', 'style', 'ships', 'with', 'alts', 'fight', 'recent']) assert.ok(cards(h).includes(k), k + ' is still there');
  assert.match(card(h, 'alts'), /Quiet One/, 'the likely alts stay free');
  deq(r.deep, {}); deq(r.cover, { foes: { n: 12, rows: [10, 2] }, help: { n: 12, grew: 12, rows: [12] }, alts: [[ALT, 12]] });
  const foes = card(h, 'foes'), help = card(h, 'help'), alts = card(h, 'altd');
  assert.match(foes, /opi-cover opi-cv-ruby/); assert.match(help, /opi-cover opi-cv-obsidian/); assert.match(alts, /opi-cover opi-cv-obsidian/);
  assert.match(foes, /2 groups found · 12 fights/); assert.match(help, /Reinforced in 12 of 12 fights that began small/); assert.match(alts, /Quiet One/);
  for (const c of [foes, help]) assert.ok(!/Late Friend|Red Alliance|Blue Alliance|zkillboard|images\.evetech|\b3003\b|9900000\d/.test(c), c);
  assert.match(foes, /<ul class="opi-cv" aria-hidden="true">/); assert.match(foes, /data-opi-tiers/);
  // the names of these groups are not kept either, unless another card of every tier gives them
  const free = JSON.stringify(Object.assign({}, r, { deep: 0, cover: 0 })), cover = JSON.stringify(r.cover);
  DEEP_ONLY.forEach((x) => assert.ok(!cover.includes(x), x)); assert.ok(!/"hulls"|"foes":\{"n":12,"list"/.test(free));
  assert.match(h, /class="opi-peek">.*Also found: <b>Groups they fight most<\/b> · <b>Reinforcements<\/b> · <b>Likely alts in detail<\/b>/);
});

test('Ruby shows the groups fought most and leaves two cards covered; Obsidian shows all three', async () => {
  const p = panel('Ruby'); await p.go(); let h = p.el.innerHTML, r = p.kept();
  deq(r.deep.foes.list.map((x) => [x.g, x.n, x.k, x.l]), [['a' + FOE, 10, 20, 8], ['a' + OTHER, 2, 4, 0]]); assert.ok(!('help' in r.deep) && !('alts' in r.deep) && !r.cover.foes);
  assert.match(card(h, 'foes'), /Red Alliance[^]*fights: 10|Red Alliance[^]*10/); assert.ok(!/opi-cover/.test(card(h, 'foes'))); assert.match(card(h, 'foes'), /gem gem-ruby/);
  assert.match(card(h, 'help'), /opi-cover/); assert.ok(!/Late Friend/.test(card(h, 'help'))); assert.match(card(h, 'altd'), /opi-cover/);
  const q = panel('Obsidian'); await q.go(); h = q.el.innerHTML; r = q.kept();
  deq(r.cover, {}); deq([r.deep.help.n, r.deep.help.grew, r.deep.help.min, r.deep.help.more], [12, 12, 3, 3]);
  deq(r.deep.help.list.map((x) => [x.id, x.n, x.min, x.hulls]), [[MATE, 12, 3, [MATE_SHIP]]]); assert.match(card(h, 'help'), /Late Friend/); assert.match(card(h, 'help'), /joined 12×/);
  assert.match(card(h, 'altd'), /Quiet One/); assert.match(card(h, 'altd'), /Red Alliance/); assert.match(card(h, 'altd'), /Late Friend/); assert.ok(!/opi-cover|opi-peek/.test(h));
  const asked = panel(null); await asked.go(); deq(asked.asked, q.asked, 'every tier reads the same; nothing more is asked of zKillboard');
});

test('somebody who became a member sees a button on the covered card, and reading again uncovers it', async () => {
  const p = panel(null); await p.go(); assert.ok(!/data-opi-full/.test(p.el.innerHTML));
  p.now.tier = 'Ruby'; p.O.setLang(); assert.match(card(p.el.innerHTML, 'foes'), /data-opi-full/); assert.match(card(p.el.innerHTML, 'help'), /data-opi-tiers/);
  p.press('[data-opi-full]'); for (let i = 0; i < 60 && /opi-cover/.test(card(p.el.innerHTML, 'foes')); i++) await tick(5);
  assert.match(card(p.el.innerHTML, 'foes'), /Red Alliance/);
});

test('covered cards are in no picture, saved page or shared link', () => {
  const src = read('app/opintel.js');
  assert.match(src, /function shotPages\(\)[^]{0,300}data-cover/); assert.match(src, /reportHtml\(r, true\)/);
  const O = panel(null).O, r = { v: 1, kind: 'character', id: ME, name: 'x' };
  assert.ok(O.shared && O.render, 'both are there to be used'); assert.ok(!/r\.(deep|cover)/.test(/function shared\([^]*?\n {2}\}/.exec(src)[0]), JSON.stringify(r));
});

// owner, 2026-12-23: "예상 함선 피팅을 ... 차등두면 좋을듯?"; three were free before, and nothing free is taken away
test('likely ships with a fit: three for Silver, four for Ruby, five for Obsidian, the rest covered without a name', () => {
  const { O } = panel(null, null, ['app/opfit.js']), HULLS = [587, 24702, 11987, 33697, 17703], P = [0.5, 0.2, 0.12, 0.07, 0.05];
  const r = (tier, n) => ({ kind: 'character', id: ME, name: 'P', corp: 98001001, ally: US, at: Date.now(), n: 20, from: T0, to: T0, tier, systems: [], names: {}, duet: { lost: [], docs: [], next: { hull: { top: HULLS.slice(0, n).map((x, i) => ({ key: String(x), p: P[i] })), chance: 0.5 } } } });
  deq(O.FLY, [3, 4, 5]);
  const s = O.likely(r('Silver', 5)), all = (t0, n) => [O.likely(r(t0, n)).length, O.flyMore(r(t0, n)).length];
  deq(s.map((x) => x[0]), HULLS.slice(0, 3)); deq([all('Silver', 5), all('Ruby', 5), all('Obsidian', 5), all('Silver', 4), all('Silver', 2), all(undefined, 5)], [[3, 2], [4, 1], [5, 0], [3, 1], [2, 0], [3, 2]]);
  const c = O.flyCover(r('Silver', 5)), u = O.flyCover(r('Ruby', 5));
  assert.match(c, /opi-s-fly opi-cover opi-cv-ruby/); assert.match(c, /2 more likely ships found/); assert.match(c, /gem-ruby[^]*7% chance next time[^]*gem-obsidian[^]*5% chance/); assert.ok(!/33697|17703|data-fly/.test(c));
  assert.match(u, /opi-cv-obsidian/); assert.strictEqual(O.flyCover(r('Obsidian', 5)), ''); assert.strictEqual(O.flyCover(r('Silver', 3)), '');
});

test('too little to say: no covered card, and a member reads why', () => {
  const O = panel(null).O, one = O.pilotFights(fights.slice(0, 2), ME, Date.now());
  deq(O.foesOf(one, ['a' + US]).list, [], 'one fight against a group is no habit'); assert.strictEqual(O.helpOf(one, ME), null);
  // a pilot on the first killmail did not come later, and the pilot looked at is never their own reinforcement
  const F = O.pilotFights(fights, ME, Date.now()); assert.ok(!O.helpOf(F, ME).list.some((x) => x.id === ME || x.id === ALT)); assert.ok(!O.helpOf(F, ALT).list.some((x) => x.id === ALT));
  assert.strictEqual(O.pilotFights(fights, ME, Date.now() + 400 * DAY).length, 0, 'nothing older than a year');
  const pod = fights.map((k) => ({ ...k, attackers: k.attackers.map((a) => (a.character_id === MATE ? { ...a, ship_type_id: 670 } : a)) }));
  deq(O.helpOf(O.pilotFights(pod, ME, Date.now()), ME).list[0].hulls, [], 'a capsule is no ship to come in');
});
