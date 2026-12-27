// A wormhole system of the chain as the start or goal of a route (app/route.js holeEnds, app/chain.js waysFrom)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const R = require('../app/route.js');
const chain = require('../app/chain.js');
const { mapGraph } = require('./helpers');

const J1 = 31000101, J2 = 31000102, J3 = 31000103, J9 = 31000109;
const M = mapGraph(), id = (n) => M.S[M.byName(n)].id, idx = (s) => M.S.findIndex((x) => x.id === s);
const A = M.thera + 1, B = M.thera + 2;
// J1 - J2 - Amarr, J1 - J3 - Perimeter (a frigate hole on the way), J2 - Rens; J9 on its own with Dodixie
const LINKS = [
  { a: J1, b: J2, z: 2, sa: 'AAA-111', sb: 'BBB-222' },
  { a: id('Amarr'), b: J2, z: 2, sa: 'DDD-444', sb: 'CCC-333', m: 2 },
  { a: J1, b: J3, z: 0, sa: 'EEE-555', sb: 'FFF-666' },
  { a: J3, b: id('Perimeter'), z: 2, sa: 'GGG-777', sb: 'HHH-888', e: 1, el: 2 },
  { a: J2, b: id('Rens'), z: -1, sa: '', sb: '' },
  { a: J9, b: id('Dodixie'), z: 3, sa: 'KKK-000', sb: 'LLL-000' }
];
const C = { l: LINKS, n: [...new Set(LINKS.flatMap((l) => [l.a, l.b]))].map((s) => ({ s })) };
const ways = (s, size) => chain.waysFrom(chain.linkMap(C, size), s);
function route(from, to, o = {}) {
  const size = o.size || 0, end = (s, node) => (s >= 31000000 ? { node, id: s, ways: ways(s, size) } : null);
  const g = { ...M, ends: R.holeEnds({ from: end(from, A), to: end(to, B), idx }), nodes: M.thera + 3 };
  if (o.tunnels) {
    g.whAdj = Array.from({ length: M.S.length + 1 }, () => []);
    chain.tunnelsOf(C, size).forEach((c) => { const a = idx(c.a), b = idx(c.b); g.whAdj[a].push({ to: b, hub: 'chain', c: c.n, t: c }); g.whAdj[b].push({ to: a, hub: 'chain', c: c.n, t: c }); });
  }
  return R.findRoute(g, end(from, A) ? A : idx(from), end(to, B) ? B : idx(to), !!o.safe, !!o.tunnels, o.avoid);
}
const gates = (a, b, safe) => R.findRoute(M, idx(a), idx(b), !!safe).jumps;

test('ways out of a wormhole system: fewest holes first, signatures for both directions, worst state, stops at k-space', () => {
  const w = ways(J1, 0), by = Object.fromEntries(w.map((x) => [x.b, x]));
  assert.deepStrictEqual(w.map((x) => x.n), [...w.map((x) => x.n)].sort());
  assert.deepStrictEqual(Object.keys(by).map(Number).sort(), [J2, J3, id('Amarr'), id('Perimeter'), id('Rens')].sort());
  const am = by[id('Amarr')];
  assert.deepStrictEqual([am.n, am.z, am.via, am.sa, am.sb, am.m, am.e], [2, 2, [J2], 'AAA-111', 'DDD-444', 2, 0]);
  assert.deepStrictEqual(am.pts, [[J1, '', 'AAA-111'], [J2, 'BBB-222', 'CCC-333'], [id('Amarr'), 'DDD-444', '']]);
  assert.deepStrictEqual([by[id('Perimeter')].z, by[id('Perimeter')].e, by[id('Rens')].z], [0, 2, -1]);
  assert.deepStrictEqual(ways(31000999, 0), []);
});

test('a wormhole as the start: the exit that makes the whole way shortest, the same as trying each by hand', () => {
  for (const goal of ['Jita', 'Rens', 'Hek', 'Dodixie', 'Amamake', '1DQ1-A']) {
    const r = route(J1, id(goal)), byHand = Math.min(...ways(J1, 0).filter((w) => w.b < 31000000).map((w) => w.n + gates(w.b, id(goal))));
    assert.strictEqual(r.jumps, byHand, goal);
    assert.strictEqual(r.at[r.at.length - 1], r.jumps, goal + ' jumps counted along the way');
    assert.strictEqual(r.legs.length, r.path.length - 1, goal);
  }
  const r = route(J1, id('Jita'));
  assert.deepStrictEqual([r.path[0], M.S[r.path[1]].en, r.jumps, r.whJumps], [A, 'Perimeter', 3, 2]);
  assert.deepStrictEqual([r.legs[0].hub, r.legs[0].t.dir, r.legs[0].t.pts.map((p) => p[0])], ['chain', 1, [J1, J3, id('Perimeter')]]);
});

test('a wormhole as the goal: the same length the other way round', () => {
  for (const from of ['Jita', 'Rens', 'Hek', '1DQ1-A']) {
    const r = route(id(from), J1);
    assert.strictEqual(r.jumps, route(J1, id(from)).jumps, from);
    assert.strictEqual(r.path[r.path.length - 1], B);
    assert.strictEqual(r.legs[r.legs.length - 1].t.dir, -1);
  }
});

test('wormhole to wormhole: inside one chain without New Eden, between chains through it', () => {
  const near = route(J1, J2);
  assert.deepStrictEqual([near.path, near.jumps, near.whJumps], [[A, B], 1, 1]);
  assert.strictEqual(route(J3, J2).jumps, 2);
  const far = route(J1, J9), byHand = Math.min(...ways(J1, 0).filter((w) => w.b < 31000000).map((w) => w.n + gates(w.b, id('Dodixie')) + 1));
  assert.strictEqual(far.jumps, byHand);
  assert.deepStrictEqual([far.legs[0].t.dir, far.legs[far.legs.length - 1].t.dir], [1, -1]);
});

test('ship size, avoided systems and the safer setting hold for the ends as for any route', () => {
  assert.strictEqual(M.S[route(J1, id('Jita'), { size: 1 }).path[1]].en, 'Amarr', 'the frigate hole and the one of unknown size are out');
  assert.strictEqual(route(J1, id('Jita'), { size: 3 }), null, 'nothing fits');
  const around = route(J1, id('Jita'), { avoid: new Set([id('Perimeter')]) });
  assert.notStrictEqual(M.S[around.path[1]].en, 'Perimeter');
  assert.ok(!around.path.includes(M.byName('Perimeter')));
  assert.strictEqual(M.S[route(J1, id('Perimeter'), { avoid: new Set([id('Perimeter')]) }).path[1]].en, 'Perimeter', 'an avoided goal is still reached');
  const safe = route(J1, id('Rens'), { safe: true }), short = route(J1, id('Rens'));
  assert.ok(safe.risky <= short.risky && safe.jumps >= short.jumps);
});

test('the ends work with wormholes in routes switched off, and nothing else goes through them', () => {
  assert.strictEqual(route(J1, id('Jita'), { tunnels: false }).whJumps, 2);
  // Amarr to Jita must not slip through the start's or goal's node
  const g = { ...M, ends: R.holeEnds({ from: { node: A, id: J1, ways: ways(J1, 0) }, to: { node: B, id: J9, ways: ways(J9, 0) }, idx }), nodes: M.thera + 3 };
  assert.strictEqual(R.findRoute(g, idx(id('Amarr')), idx(id('Jita')), false, false).jumps, gates(id('Amarr'), id('Jita')));
  assert.strictEqual(route(J9, id('Amarr'), { tunnels: true }).whJumps > 1, true, 'the other chain may be used on the way when they are on');
});

test('Thera as a system of the chain: its links there count beside the public ones', () => {
  const TH = 31000005, c = { l: [{ a: TH, b: id('Amarr'), z: 3, sa: 'A', sb: 'B' }], n: [{ s: TH }, { s: id('Amarr') }] };
  const w = chain.waysFrom(chain.linkMap(c, 0), TH), g = { ...M, ends: R.holeEnds({ from: { node: M.thera, id: TH, ways: w }, to: null, idx }), nodes: M.thera + 3 };
  const r = R.findRoute(g, M.thera, idx(id('Amarr')), false, 'thera');
  assert.deepStrictEqual([r.jumps, r.whJumps, r.legs.length, r.legs[0].hub], [1, 1, 1, 'chain']);
});

test('chain interiors and endpoints are wormholes, never low or null security systems', () => {
  for (const [a, b] of [[J1, J2], [J1, id('Jita')], [id('Jita'), J1]]) {
    const r = route(a, b);
    assert.ok(r.whJumps);
    assert.equal(r.risky, 0);
  }
});
