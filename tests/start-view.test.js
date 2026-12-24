// The first moments of the map page: the map as it was left stands in its place until the real one is drawn
// (app/theme.js, wcmap:snap from app/map.js), and a reopened map does not wander off.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { read } = require('./helpers.js');

const SNAP = { vw: 390, vh: 844, r: [0, 171, 390, 621], t: 'graphite', d: 'data:image/webp;base64,AAAA' };
function page(store, opt) {
  const o = Object.assign({ search: '', hash: '', w: 390, h: 844, attr: true }, opt);
  const attrs = new Map(o.attr ? [['data-start', '']] : []), css = new Map(), ev = {}, asked = [], timers = [];
  const root = { setAttribute: (k, v) => attrs.set(k, String(v)), getAttribute: (k) => attrs.get(k) ?? null, hasAttribute: (k) => attrs.has(k), removeAttribute: (k) => attrs.delete(k),
    dataset: {}, style: { setProperty: (k, v) => css.set(k, v), removeProperty: (k) => css.delete(k) }, classList: { toggle() {} } };
  const ctx = { document: { documentElement: root, querySelector: () => null }, location: { search: o.search, hash: o.hash }, innerWidth: o.w, innerHeight: o.h,
    localStorage: { getItem: (k) => (k in store ? JSON.stringify(store[k]) : null), setItem() {} }, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    Image: function () { asked.push(this); }, setTimeout: (f) => timers.push(f), isFinite, addEventListener: (k, f) => { (ev[k] = ev[k] || []).push(f); } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/theme.js'), ctx);
  return { css, asked, ev, timers, T: ctx.WCTheme, state: () => attrs.get('data-start') };
}

test('the map as it was left stands where the real one will be', () => {
  const p = page({ 'wcmap:snap': SNAP });
  assert.equal(p.state(), 'map');
  assert.equal(p.css.get('--s-img'), 'url("' + SNAP.d + '")');
  assert.deepEqual(['x', 'y', 'w', 'h', 'size'].map((k) => p.css.get('--s-' + k)), ['0px', '171px', '390px', '621px', '390px 621px']);
  assert.equal(p.asked.length, 0);
  // the address bar is out: the place is lower by as much, the picture keeps its size and stays in the middle
  const q = page({ 'wcmap:snap': SNAP }, { h: 784 });
  assert.deepEqual([q.css.get('--s-h'), q.css.get('--s-size')], ['561px', '390px 621px']);
  p.T.started();
  assert.equal(p.state(), undefined);
  assert.deepEqual([...p.css.keys()].filter((k) => /^--s-/.test(k)), []);
});

test('without a picture that fits, the plain systems are shown and asked for ahead of the scripts', () => {
  for (const s of [null, Object.assign({}, SNAP, { vw: 800 }), Object.assign({}, SNAP, { t: 'light' }), Object.assign({}, SNAP, { d: 'data:image/webp;base64,x"); }' }), { vw: 390, vh: 844 }]) {
    const p = page(s ? { 'wcmap:snap': s } : {});
    assert.equal(p.state(), 'map');
    assert.match(p.css.get('--s-img'), /assets\/map-start\.webp/);
    assert.equal(p.asked[0].fetchPriority, 'high');
  }
  assert.ok(fs.statSync(path.join(__dirname, '..', 'assets', 'map-start.webp')).size < 25000);
});

test('a page that opens on something else shows no map', () => {
  for (const [store, o] of [[{ 'wcmap:view': 'mkt' }, {}], [{}, { hash: '#ds=abc' }], [{}, { search: '?tool=pvp' }]]) {
    const p = page(Object.assign({ 'wcmap:snap': SNAP }, store), o);
    assert.equal(p.state(), 'page');
    assert.equal(p.css.get('--s-img'), undefined);
    assert.equal(p.asked.length, 0);
  }
  assert.equal(page({ 'wcmap:snap': SNAP }, { attr: false }).css.get('--s-x'), undefined);   // the guide and the other pages
});

test('a script that does not come leaves the page with its buttons', () => {
  const p = page({});
  p.ev.error[0]({ target: { tagName: 'IMG' } });
  assert.equal(p.state(), 'map');
  p.ev.error[0]({ target: { tagName: 'SCRIPT' } });
  assert.equal(p.state(), undefined);
  const q = page({});
  q.ev.load.forEach((f) => f()); q.timers.forEach((f) => f());
  assert.equal(q.state(), undefined);
});

const src = read('app/map.js');
const fn = (name) => { const a = src.indexOf('  function ' + name + '('), one = src.slice(a, src.indexOf('\n', a)); return /\}\s*$/.test(one) ? one + '\n' : src.slice(a, src.indexOf('\n  }\n', a) + 5); };

test('the kept picture holds systems and gates, nothing of a login, a chain or a route', () => {
  const saved = {}, dots = [];
  const c = { fillRect() {}, setTransform() {}, beginPath() {}, arc: (x, y) => dots.push([x, y, c.fillStyle]), fill() {} };
  const box = { width: 0, height: 0, getContext: () => c, toDataURL: () => 'data:image/webp;base64,AAAA' };
  const ctx = { curView: 'map', soloTool: '', ctx: {}, W: 390, H: 621, dpr: 3, lastPaint: 5, snapAt: -1, view: { k: 1, ox: 0, oy: 0 }, innerWidth: 390, innerHeight: 844,
    P: { bg: '#000', gate: '1, 2, 3', gateA: [0.4, 0.2] }, canvas: { getBoundingClientRect: () => ({ left: 0, top: 71 }) }, document: { createElement: () => box }, $: () => null,
    getComputedStyle: () => ({ getPropertyValue: () => '' }), viewport: { project: () => ({ visible: [{ x: 3, y: 4 }], strokeGates: () => dots.push('gates') }) },
    nodeColor: () => '#123456', sx: (s) => s.x, sy: (s) => s.y, phoneSheet: () => true, save: (k, v) => { saved[k] = v; }, window: { scrollY: 100, WCTheme: { get: () => ({ t: 'graphite' }) } } };
  vm.runInNewContext(fn('snapSave') + 'snapSave();', ctx);   // any other name of the map would throw here
  assert.deepEqual(dots, ['gates', [3, 4, '#123456']]);
  assert.deepEqual(JSON.parse(JSON.stringify(saved.snap)), SNAP);
  assert.ok(box.width <= 1500);
  saved.snap = null;
  vm.runInNewContext(fn('snapSave') + 'snapSave();', Object.assign(ctx, { snapAt: 5 }));
  assert.equal(saved.snap, null);   // nothing drawn since: nothing to keep
});

test('a reopened map stays where it was left while the header settles, until it is moved', () => {
  const store = { cam: [10, 20, 2] }, ctx = { W: 390, H: 664, view: { k: 1, ox: 0, oy: 0 }, camAt: null, camT: 0, placedAt: null, load: (k) => store[k], save: (k, v) => { store[k] = v; }, clearTimeout() {}, draw() {}, fit() { throw new Error('fit'); } };
  vm.runInNewContext(fn('camBack') + fn('camSave') + fn('place') + fn('stillPlaced') +
    'place(); H = 621; var follows = stillPlaced(); place(); camSave(); var mid = (H / 2 - view.oy) / view.k; view.ox += 5; var moved = stillPlaced();', ctx);
  assert.deepEqual([ctx.follows, ctx.mid, ctx.moved], [true, 20, false]);
  assert.deepEqual([...store.cam], [10, 20, 2]);
  assert.match(fn('resize'), /if \(fresh \|\| stillPlaced\(\)\) place\(\); else draw\(\);/);
});

test('the start state is only on the map page and ends before the layout is measured', () => {
  assert.match(read('map.html'), /<html lang="en" data-start>/);
  for (const f of ['guide.html', 'about.html', 'appraisal.html', 'gank.html', 'wormholes.html', 'pi.html']) assert.doesNotMatch(read(f), /data-start/);
  assert.match(fn('start'), /^  function start\(m, l\) \{\n    if \(window\.WCTheme && window\.WCTheme\.started\) window\.WCTheme\.started\(\);/);
});

test('the utility pages nobody opened yet are filled after the start, or when the tab opens', () => {
  const u = read('app/util.js');
  const build = u.slice(u.indexOf('  function build() {'), u.indexOf('  function mountRest() {')), rest = u.slice(u.indexOf('  function mountRest() {'), u.indexOf('  function navMarkup() {'));
  assert.doesNotMatch(build, /\.mount\(/);
  assert.equal((rest.match(/\.mount\(/g) || []).length, 2);
  // the questions (their text is 20 KB on the wire) are read when somebody opens them
  assert.match(read('map.html'), /<template id="fieldSource"><script src="app\/fieldref\.js"><\/script><\/template>/);
  assert.match(u, /field: \{ src: 'fieldSource', mod: 'WCFieldRef', err: 'util\.faqError', init: mountFaq, show: showFaq \}/);
  assert.match(build, /requestIdleCallback\(mountRest, \{ timeout: 6000 \}\)/);
  assert.match(u, /function show\(p\) \{ if \(built\) \{ mountRest\(\); go\(came \? page : p \|\| ''\); came = false; \} \}/);
  assert.match(u, /if \(p\) mountRest\(\);/);
});
