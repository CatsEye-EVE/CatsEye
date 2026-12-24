// What a membership adds to the looks: themes that go back by themselves (app/theme.js), no banners (app/promo.js) and
// the stone and logo beside a name in a locked room (app/draw.js). Made-up pilots.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { read, ROOT } = require('./helpers.js');
const { world } = require('./room-sim.js');
const plain = (x) => JSON.parse(JSON.stringify(x));
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

function page(store) {
  const attrs = new Map(), ev = [], meta = {};
  const root = { setAttribute: (k, v) => attrs.set(k, String(v)), hasAttribute: (k) => attrs.has(k), removeAttribute: (k) => attrs.delete(k), style: { setProperty() {}, removeProperty() {} } };
  const ctx = { document: { documentElement: root, querySelector: () => ({ setAttribute: (k, v) => { meta.color = v; } }) }, location: { search: '', hash: '' },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
    getComputedStyle: () => ({ getPropertyValue: () => '' }), addEventListener: (k, f) => { if (k === 'storage') ev.push(f); } };
  ctx.window = ctx;
  vm.runInNewContext(read('app/theme.js'), ctx);
  let told = 0; ctx.WCTheme.on(() => told++);
  return { T: ctx.WCTheme, on: () => attrs.get('data-theme'), store, meta, told: () => told, other: (key) => ev.forEach((f) => f({ key })) };
}
const saved = (p) => JSON.parse(p.store['wcmap:theme']);

test('a member theme needs its tier, stands from the first paint of the next start and keeps the free theme under it', () => {
  const p = page({ 'wcmap:theme': JSON.stringify({ t: 'light', a: 'amarr', cvd: true, fz: 'l' }) });
  p.T.set({ m: 'ruby' }); assert.strictEqual(p.on(), 'light', 'not without a membership');
  p.T.member({ tier: 'Ruby', until: '' }); assert.strictEqual(p.on(), 'light', 'nothing changes by itself');
  p.T.set({ m: 'obsidian' }); assert.strictEqual(p.on(), 'light', 'Obsidian is not Ruby\'s');
  for (const bad of ['toString', '__proto__', 'x', 7]) p.T.set({ m: bad });
  assert.strictEqual(p.on(), 'light');
  p.T.set({ m: 'nebula' }); assert.deepStrictEqual([p.on(), p.T.get().t, p.meta.color], ['nebula', 'nebula', '#0f1222']);
  assert.deepStrictEqual(saved(p), { t: 'light', m: 'nebula', a: 'amarr', cvd: true, fz: 'l' });
  assert.strictEqual(page(p.store).on(), 'nebula', 'at the next start, before any login');
  p.T.set({ fz: 'xl' }); assert.strictEqual(p.on(), 'nebula', 'another setting leaves it on');
  p.T.set({ t: 'classic' }); assert.deepStrictEqual([p.on(), saved(p).m], ['classic', ''], 'a free theme takes it off');
  for (const tier of ['Obsidian', 'VIP']) { const q = page({}); q.T.member({ tier, until: '' }); q.T.set({ m: 'obsidian' }); assert.strictEqual(q.on(), 'obsidian', tier); }
});

test('when the membership ends the free theme is back by itself, and the choice is kept for the next one', () => {
  const p = page({ 'wcmap:theme': JSON.stringify({ t: 'classic', a: 'gallente' }) });
  p.T.member({ tier: 'Ruby', until: day(2) }); p.T.set({ m: 'ruby' });
  assert.deepStrictEqual(JSON.parse(p.store['wcmap:lookPass']), { l: 1, d: day(2) }, 'never past the last day');
  const n = p.told(); p.T.member(false);
  assert.deepStrictEqual([p.on(), p.T.get().a, p.told() - n, 'wcmap:lookPass' in p.store], ['classic', 'gallente', 1, false]);
  assert.strictEqual(page(p.store).on(), 'classic');
  p.T.member({ tier: 'Ruby', until: '' }); assert.strictEqual(p.on(), 'ruby', 'renewed: the look returns without a click');
  // Obsidian that became Ruby
  p.T.member({ tier: 'Obsidian' }); p.T.set({ m: 'obsidian' }); p.T.member({ tier: 'Ruby' }); assert.strictEqual(p.on(), 'classic');
});

test('without an answer the last one holds for a week; a made-up day does not', () => {
  const p = page({}); p.T.member({ tier: 'Obsidian', until: day(300) }); p.T.set({ m: 'obsidian' });
  assert.strictEqual(JSON.parse(p.store['wcmap:lookPass']).d, day(7));
  const at = (d) => page(Object.assign({}, p.store, { 'wcmap:lookPass': JSON.stringify({ l: 2, d }) })).on();
  assert.deepStrictEqual([at(day(0)), at(day(-1)), at('2099-01-01'), at(5)], ['obsidian', 'graphite', 'graphite', 'graphite']);
  for (const x of ['nonsense', 'null', '{"l":3,"d":"' + day(1) + '"}', '[]']) assert.strictEqual(page(Object.assign({}, p.store, { 'wcmap:lookPass': x })).on(), 'graphite', x);
});

test('other tabs follow, and a day that only moved on does not draw them anew', () => {
  const p = page({}); p.T.member({ tier: 'Ruby' }); p.T.set({ m: 'ruby' });
  const q = page(p.store), n = q.told(); p.store['wcmap:lookPass'] = JSON.stringify({ l: 1, d: day(3) }); q.other('wcmap:lookPass');
  assert.deepStrictEqual([q.on(), q.told() - n], ['ruby', 0]);
  p.T.member(false); q.other('wcmap:lookPass'); assert.deepStrictEqual([q.on(), q.told() - n], ['graphite', 1]);
});

// ---------- the colours ----------
const css = read('app/map.css'), LOOKS = ['ruby', 'nebula', 'obsidian'];
const vars = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]));
const theme = (src, k) => vars(new RegExp('\\n\\s*html\\[data-theme="' + k + '"\\] \\{([^}]*)\\}').exec(src)[1]);
const base = vars(/\n:root \{([^}]*)\}/.exec(css)[1]);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('text of the member themes is readable on every ground', () => {
  for (const k of LOOKS) {
    const v = theme(css, k);
    for (const ground of ['bg', 'bg2', 'sunk', 'raised2', 'win-head', 'panel2', 'hover', 'card-head']) {
      for (const ink of ['text', 'muted', 'ink', 'link', 'accent-base', 'data', 'amber', 'good', 'bad-text', 'friend', 'hot', 'thera', 'turnur', 'chain'])
        assert.ok(ratio(v[ink], v[ground]) >= 4.5, `${k}: ${ink} on ${ground} ${ratio(v[ink], v[ground]).toFixed(2)}`);
      assert.ok(ratio(v.dim, v[ground]) >= Math.min(4.5, ratio(base.dim, base[ground])), `${k}: dim on ${ground} is weaker than in Graphite`);
      for (const f of ['amarr', 'caldari', 'gallente', 'minmatar']) assert.ok(ratio(base['fac-' + f], v[ground]) >= 3, `${k}: ${f} accent on ${ground}`);
      assert.ok(ratio('#5b9bd5', v[ground]) >= 4.5, `${k}: the blue "good" of the colour-blind mode on ${ground}`);
    }
    // the colour of what is chosen is never taken for danger
    const [ar, ag, ab] = rgb(v['accent-base']), [br, bg, bb] = rgb(v.bad);
    assert.ok(Math.hypot(ar - br, ag - bg, ab - bb) > 70, k + ': accent against "bad"');
  }
});

test('the colour-blind mode and the accents still win over a member theme, and the canvas has the colours of the page', () => {
  assert.ok(css.indexOf('html[data-cvd] { --good') > css.indexOf('html[data-theme="obsidian"] {') && css.indexOf('html[data-accent="amarr"] {') > css.indexOf('html[data-theme="obsidian"] {'), 'same weight: the later rule counts');
  for (const k of LOOKS) {
    const p = page({}), v = theme(css, k); p.T.member({ tier: 'VIP' }); p.T.set({ m: k });
    const c = p.T.pal();
    assert.deepStrictEqual([c.bg, c.good, c.bad, c.alarm, c.amber, c.poch, c.camp, c.inc, c.hub.thera, c.hub.turnur, c.hub.chain, c.route.short, c.chart.surface], [v.bg, v.good, v.bad, v.alarm, v.amber, v.poch, v.camp, v.inc, v.thera, v.turnur, v.chain, v.data, v.raised2], k);
    p.T.set({ cvd: true }); assert.strictEqual(p.T.pal().good, '#5b9bd5'); assert.notDeepStrictEqual(plain(p.T.pal().sec), plain(c.sec));
    for (const f of ['guide.html', 'about.html']) assert.strictEqual(theme(read(f), k).bg, v.bg, f);
  }
  for (const k of ['ruby', 'obsidian', 'vip']) assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'gems', k + '.webp')));
});

// ---------- banners ----------
test('hidden banners are the banners alone: the switch is asked in one place, and never for a notice', () => {
  const js = read('app/promo.js'), map = read('app/map.js');
  assert.strictEqual((js.match(/o\.off\b/g) || []).length, 2);
  assert.match(js, /kind === 'promo' \? o\.off && o\.off\(\) \? \[\] : data\.items\.filter[^\n]*\n\s*: data\.notices\.filter/);
  assert.match(map, /off: function \(\) \{ return promoOff && window\.WCTheme\.level\(\) > 0; \}/, 'back by themselves when the membership ends');
});

// ---------- the mark in a locked room ----------
const pilot = (n, name) => ({ id: 90000000 + n, name, corp: 98000001 });
const TIERS = { 90000001: { tier: 'Obsidian', corp: 98000001 }, 90000002: { tier: 'Ruby', corp: 98000001 }, 90000004: { tier: 'VIP', corp: 1000125 }, 90000777: { tier: 'Obsidian', corp: 98000009 } };
async function party(t, names, o = {}) {
  const w = await world(); t.after(() => w.end());
  const all = names.map((n, i) => { const b = w.browser(pilot(i + 1, n), o[n]); b.asked = []; b.ctx.WCSSO.tierFor = (ids) => { b.asked.push(...ids); return Object.fromEntries(ids.map((id) => [id, TIERS[id] || false])); }; return b; });
  await all[0].T.createLocked('owner', ''); await w.until(() => all[0].inside(), 'the owner');
  for (const b of all.slice(1)) { b.T.join(all[0].room().code, b.char.name, ''); await w.until(() => b.inside(), b.char.name); }
  await w.until(() => all.every((b) => b.sees().length === names.length - 1), 'everyone sees everyone');
  return { w, all };
}

test('in a locked room every browser looks the tier up by the checked character', async (t) => {
  const { all: [o, a, b, v], w } = await party(t, ['Olga', 'Ada', 'Bo', 'Vi']);
  await w.until(() => a.peer('Olga').mk && b.peer('Ada').mk && a.peer('Vi').mk, 'marks');
  assert.deepStrictEqual(plain([a.peer('Olga').mk, b.peer('Ada').mk]), [{ tier: 'Obsidian', corp: 98000001 }, { tier: 'Ruby', corp: 0 }], 'the logo comes with Obsidian');
  assert.deepStrictEqual(plain(a.peer('Vi').mk), { tier: 'VIP', corp: 0 }, 'no logo of an NPC corporation');
  assert.strictEqual(a.peer('Bo').mk, null, 'no membership, no stone');
  assert.deepStrictEqual(plain([o.room().mk, b.room().mk]), [{ tier: 'Obsidian', corp: 98000001 }, null], 'one\'s own row');
});

test('a claim in a message, an open room and a name only a member vouches for get no stone', async (t) => {
  const { all: [o, a], w } = await party(t, ['Olga', 'Mallory']), R = w.R, L = a.lk(), sg = await R.newSigner(), dh = await R.newDh();
  const cert = await R.issue(L.sg, L.c10, L.e, sg.pub, { id: 90000777, name: 'Alliance Executor', corp: 98000009, ally: 0 });
  o.T.handle({ k: 'hi', u: 'zzzzzzzzzz', n: 'x', c: '#ffffff', mk: { tier: 'VIP', corp: 98000009 }, tier: 'VIP', dp: dh.pub, sp: sg.pub, cc: L.cc.concat([cert]), ds: await R.signDp(sg, L.c10, L.e, dh.pub), q: Date.now() });
  await w.until(() => o.peer('Alliance Executor'), 'listed'); await w.wait(50);
  assert.strictEqual(o.peer('Alliance Executor').by, 'Mallory'); assert.ok(!o.peer('Alliance Executor').mk); assert.ok(!o.asked.includes(90000777));
  const x = w.browser(pilot(1, 'Olga')), y = w.browser(pilot(2, 'Ada')); [x, y].forEach((b) => { b.ctx.WCSSO.tierFor = () => { throw new Error('asked in an open room'); }; });
  x.T.join('ABCDEFGHJK', 'Olga', ''); y.T.join('ABCDEFGHJK', 'Ada', ''); await w.until(() => Object.keys(x.room().peers).length && Object.keys(y.room().peers).length, 'the open room');
  assert.ok(!Object.values(x.room().peers)[0].mk && !x.room().mk);
});

test('whoever switches the stone off is not even looked up', async (t) => {
  const { all: [o, a], w } = await party(t, ['Olga', 'Ada'], { Ada: { roomPlain: true } });
  await w.until(() => a.peer('Olga').mk, 'Olga has hers'); await w.wait(60);
  assert.deepStrictEqual([o.peer('Ada').mk, a.room().mk], [null, null]);
  a.ctx.WCDraw.plain(false); await w.until(() => o.peer('Ada').mk, 'on again'); assert.strictEqual(a.store.roomPlain, false);
  a.ctx.WCDraw.plain(true); await w.until(() => !o.peer('Ada').mk, 'off again');
});
