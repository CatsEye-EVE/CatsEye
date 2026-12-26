// app/route.js: the gate route search, on a small made-up map and on the real one
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const R = require('../app/route.js');
const { mapGraph, read } = require('./helpers');

// 0 high - 1 low - 2 high      shortest 0→2 goes through lowsec (2 jumps)
// 0 high - 3 high - 4 high - 2  safer 0→2 stays in highsec (3 jumps)
function small() {
  const S = [0.9, 0.3, 0.8, 0.7, 0.6].map((ds, i) => ({ i, id: 100 + i, ds, poch: false, noRoute: false }));
  const edges = [[0, 1], [1, 2], [0, 3], [3, 4], [4, 2]];
  const adj = S.map(() => []);
  edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
  const whAdj = Array.from({ length: S.length + 1 }, () => []);
  return { S, adj, whAdj, thera: S.length };
}

test('heap pops in order', () => {
  const h = [];
  [5, 1, 4, 2, 3, 0].forEach((v) => R.heapPush(h, [v, v]));
  const out = [];
  while (h.length) out.push(R.heapPop(h)[0]);
  assert.deepStrictEqual(out, [0, 1, 2, 3, 4, 5]);
});

test('highsec check: 0.5 and up, never Pochven', () => {
  const S = [{ ds: 0.5 }, { ds: 0.4 }, { ds: 1, poch: true }];
  assert.deepStrictEqual([0, 1, 2, 3].map((i) => R.isHigh(S, i)), [true, false, false, false]);
});

test('shortest route takes the lowsec gate, safer route goes around', () => {
  const g = small();
  const short = R.findRoute(g, 0, 2, false);
  assert.deepStrictEqual(short.path, [0, 1, 2]);
  assert.strictEqual(short.jumps, 2);
  assert.strictEqual(short.risky, 1);
  const safe = R.findRoute(g, 0, 2, true);
  assert.deepStrictEqual(safe.path, [0, 3, 4, 2]);
  assert.strictEqual(safe.risky, 0);
});

test('avoided systems are skipped, unless they are the destination', () => {
  const g = small();
  assert.deepStrictEqual(R.findRoute(g, 0, 2, false, null, new Set([101])).path, [0, 3, 4, 2]);
  assert.deepStrictEqual(R.findRoute(g, 0, 1, false, null, new Set([101])).path, [0, 1]);
});

test('no route: unknown system or cut off', () => {
  const g = small();
  assert.strictEqual(R.findRoute(g, -1, 2, false), null);
  const cut = { ...g, adj: g.S.map(() => []) };
  assert.strictEqual(R.findRoute(cut, 0, 2, false), null);
});

test('Thera links count as wormhole jumps', () => {
  const g = small();
  // cut the highsec detour and join 0 and 2 through Thera
  g.adj = g.S.map(() => []);
  const T = g.thera;
  [0, 2].forEach((i) => { g.whAdj[T].push({ to: i, hub: 'thera' }); g.whAdj[i].push({ to: T, hub: 'thera' }); });
  assert.strictEqual(R.findRoute(g, 0, 2, false, false), null);
  const r = R.findRoute(g, 0, 2, false, true);
  assert.deepStrictEqual(r.path, [0, T, 2]);
  assert.strictEqual(r.whJumps, 2);
  assert.deepStrictEqual(r.legs.map((l) => l.hub), ['thera']);
  assert.ok(R.findRoute(g, 0, 2, false, 'thera'));
  assert.strictEqual(R.findRoute(g, 0, T, false, 'thera').whJumps, 1);
  assert.strictEqual(R.findRoute(g, T, 2, false, true).whJumps, 1);
});

test('real map: Jita to Amarr', () => {
  const g = mapGraph();
  const jita = g.byName('Jita'), amarr = g.byName('Amarr');
  assert.ok(jita >= 0 && amarr >= 0);
  const short = R.findRoute(g, jita, amarr, false);
  const safe = R.findRoute(g, jita, amarr, true);
  assert.ok(short && safe);
  assert.ok(safe.jumps >= short.jumps);
  assert.strictEqual(safe.risky, 0, 'the safer route stays in highsec');
  // every step is a real gate
  for (let k = 1; k < short.path.length; k++) assert.ok(g.adj[short.path[k - 1]].includes(short.path[k]));
});

test('real map: Zarzakh is never passed through', () => {
  const g = mapGraph();
  const z = g.byName('Zarzakh');
  assert.ok(z >= 0);
  for (const n of g.adj[z]) for (const m of g.adj[z]) {
    if (n === m) continue;
    const r = R.findRoute(g, n, m, false);
    if (r) assert.ok(!r.path.includes(z));
  }
});

test('a shared route avoids the same areas until cleared, without saving them', () => {
  const g = mapGraph(), src = read('app/map.js');
  const part = (a, b) => src.slice(src.indexOf('  function ' + a + '('), src.indexOf('  function ' + b + '('));
  const state = { start: g.byName('Jita'), goal: g.byName('Amarr'), stops: [], whRoute: false,
    ship: '', jdc: 0, avoid: new Set(), avoidLink: new Set(), avoidArea: ['low'] };
  const noop = () => {};
  const ctx = { S: g.S, byId: Object.fromEntries(g.S.map(s => [s.id, s.i])), state, regions: [], cons: [{ id: 42 }],
    pageBase: () => '', utilOn: false, chainOn: false, curView: 'map', $: () => ({}), MAX_STOPS: 10,
    save: noop, saveVia: noop, saveEnds: noop, stopIds: () => [], recompute: noop, phoneSheet: noop,
    fitRoute: noop, openCard: noop, setEnd: noop, t: k => k, esc: String };
  require('node:vm').runInNewContext(part('shareUrl', 'copyLink') + part('applyShare', 'clearHash') +
    part('avoided', 'toggleArea') + part('avoidLinkHtml', 'routeCopy') + part('clearRoute', 'clearBtn'), ctx);
  ctx.areaRebuild();
  const url = ctx.shareUrl('route');
  state.avoidArea = [];
  ctx.areaRebuild();
  const jumps = () => R.findRoute(g, state.start, state.goal, false, state.whRoute, ctx.avoidAll()).jumps;
  assert.strictEqual(jumps(), 11);
  ctx.applyShare(url);
  assert.strictEqual(jumps(), 34);
  assert.match(ctx.avoidLinkHtml(), /area.low/);
  assert.strictEqual(ctx.shareUrl('route'), url);
  assert.strictEqual(state.avoidArea.length, 0);
  state.avoidArea = ['null'];
  ctx.applyShare(url + '.low.x42.c99.c42');
  assert.match(ctx.shareUrl('route'), /&area=null\.low\.c42$/);
  ctx.applyShare(url.split('&area=')[0]);
  assert.strictEqual(ctx.avoidLinkHtml(), '');
  ctx.applyShare(url);
  ctx.clearRoute();
  assert.strictEqual(ctx.avoidLinkHtml(), '');
  assert.strictEqual(state.avoidArea.join(), 'null');
  assert.ok(!g.S.some(s => s.ds > 0 && s.ds < 0.5 && ctx.avoided(s.id)));
});
