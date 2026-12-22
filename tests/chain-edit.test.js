// app/chain.js: two members editing at once, taking a step back after others went on, reading a file into a chain that is
// already there, and what may be left of a hole
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const chain = require('../app/chain.js');
const { read } = require('./helpers.js');

const NOW = Date.now(), A = 31000001, B = 31000002, C = 31000003, JITA = 30000142;
const at = (min) => NOW - min * 60000;
const copy = (v) => JSON.parse(JSON.stringify(v));
const mk = (n, l, more) => chain.clean(Object.assign({ v: 1,
  n: n.map((x) => Object.assign({ x: 0, y: 0, t: at(600), u: at(600) }, x)),
  l: (l || []).map((x) => Object.assign({ id: 'L' + x.a + x.b, t: at(600), u: at(600) }, x)) }, copy(more || {})));
const G = { n: chain.NODE_G, l: chain.LINK_G };
const vals = (x, g) => Object.fromEntries(Object.keys(g).map((k) => [k, g[k].map((f) => x[f] || 0).join('|')]));
// what a click does: change the fields, then stamp the change
const edit = (c, kind, find, set, t) => {
  const x = c[kind].find(find), was = vals(x, G[kind]);
  Object.assign(x, set);
  chain.touch(x, G[kind], was, t);
};
const same = (c) => ({
  n: c.n.map((n) => [n.s, n.k, n.st, n.h, n.lk, n.c]).sort(),
  l: c.l.map((l) => (l.a < l.b ? [l.a, l.b, l.w, l.ws, l.z, l.m, !!l.e, l.el, l.sa, l.sb, l.ba, l.bb] : [l.b, l.a, l.w, l.ws === 'a' ? 'b' : 'a', l.z, l.m, !!l.e, l.el, l.sb, l.sa, l.bb, l.ba])).sort(),
  g: c.g
});
// both send what they have, twice, as a room does
const settle = (x, y) => { for (let i = 0; i < 2; i++) { chain.mergeChain(x, chain.clean(copy({ v: 1, ...y }))); chain.mergeChain(y, chain.clean(copy({ v: 1, ...x }))); } };

test('two members changing different things on one link both keep their change', () => {
  const base = mk([{ s: A }, { s: B }], [{ a: A, b: B, w: 'H296', z: 3 }]);
  const x = copy(base), y = copy(base);
  edit(x, 'l', () => true, { m: 2 }, at(5));
  edit(y, 'l', () => true, { e: at(4), el: 2 }, at(4));
  edit(x, 'n', (n) => n.s === A, { k: 'Home' }, at(3));
  edit(y, 'n', (n) => n.s === A, { c: 'r' }, at(2));
  settle(x, y);
  [x, y].forEach((c) => {
    assert.strictEqual(c.l[0].m, 2, 'the critical mark stays');
    assert.strictEqual(c.l[0].el, 2, 'the end-of-life mark stays');
    const n = c.n.find((o) => o.s === A);
    assert.deepStrictEqual([n.k, n.c], ['Home', 'r']);
  });
  assert.deepStrictEqual(same(x), same(y));
});

test('the same thing changed twice: the later change stays, and a tie ends the same on both', () => {
  const base = mk([{ s: A }, { s: B }], [{ a: A, b: B }]);
  let x = copy(base), y = copy(base);
  edit(x, 'l', () => true, { m: 2 }, at(5));
  edit(y, 'l', () => true, { m: 1 }, at(4));
  settle(x, y);
  assert.deepStrictEqual([x.l[0].m, y.l[0].m], [1, 1], 'a later correction downwards wins');
  x = copy(base); y = copy(base);
  edit(x, 'n', (n) => n.s === A, { k: 'Alpha' }, at(3));
  edit(y, 'n', (n) => n.s === A, { k: 'Beta' }, at(3));
  settle(x, y);
  assert.deepStrictEqual(same(x), same(y), 'changed in the same moment');
  assert.strictEqual(chain.mergeChain(x, copy(y)), false, 'and it is quiet afterwards');
});

test('a link seen from its other end merges the same way', () => {
  const x = mk([{ s: A }, { s: B }], [{ a: A, b: B }]), y = mk([{ s: A }, { s: B }], [{ a: B, b: A, id: 'other' }]);
  edit(x, 'l', () => true, { sa: 'ABC-123', sb: 'DEF-456' }, at(5));
  edit(y, 'l', () => true, { w: 'H296', ws: 'a', z: 3, ba: 1 }, at(4));   // on y, a is B
  settle(x, y);
  assert.deepStrictEqual(same(x), same(y));
  const l = x.l[0];
  assert.deepStrictEqual([l.a, l.w, l.ws, l.bb, l.ba, l.sa], [A, 'H296', 'b', 1, 0, 'ABC-123']);
});

test('a member on an older version, who sends no times per group, still counts as a whole', () => {
  const x = mk([{ s: A }, { s: B }], [{ a: A, b: B }]), old = mk([{ s: A }, { s: B }], [{ a: A, b: B, m: 1, w: 'H296', z: 3, u: at(5) }]);
  edit(x, 'l', () => true, { e: at(2), el: 1 }, at(2));
  chain.mergeChain(x, old);
  assert.deepStrictEqual([x.l[0].m, x.l[0].w, x.l[0].el], [1, 'H296', 1]);
});

test('two homes picked at once end as one, and removing wins over an edit of the same moment', () => {
  const x = mk([{ s: A }, { s: B }, { s: C }]), y = copy(x);
  edit(x, 'n', (n) => n.s === A, { h: 1 }, at(5));
  edit(y, 'n', (n) => n.s === B, { h: 1 }, at(4));
  settle(x, y);
  [x, y].forEach((c) => assert.deepStrictEqual(c.n.filter((n) => n.h).map((n) => n.s), [B]));
  assert.strictEqual(chain.mergeChain(x, copy(y)), false);
  x.d['n' + C] = at(3); x.n = x.n.filter((n) => n.s !== C);
  edit(y, 'n', (n) => n.s === C, { k: 'late' }, at(3));
  settle(x, y);
  assert.deepStrictEqual(same(x), same(y));
});

test('signatures: the newer list decides what is there, the other fills in what it did not know', () => {
  const sig = (i, k, n, p) => ({ i, k, n: n || '', p: p == null ? null : p, t: at(60) });
  const x = mk([{ s: A }], [], { g: { [A]: [sig('ABC-123', 'wh', 'Unstable Wormhole', 100), sig('OLD-111', 'gas')] }, gt: { [A]: at(10) } });
  const y = mk([{ s: A }], [], { g: { [A]: [sig('ABC-123', ''), sig('NEW-222', '')] }, gt: { [A]: at(5) } });
  settle(x, y);
  [x, y].forEach((c) => {
    assert.deepStrictEqual(c.g[A].map((s) => [s.i, s.k, s.p]), [['ABC-123', 'wh', 100], ['NEW-222', '', null]]);
  });
  assert.strictEqual(chain.mergeChain(x, copy(y)), false);
});

test('undo gives back what the step took and keeps what was done since', () => {
  const T = at(5);
  const before = mk([{ s: A, h: 1 }, { s: B, k: 'mine' }, { s: C }], [{ a: A, b: B, m: 1 }, { a: B, b: C }], { g: { [B]: [{ i: 'ABC-123', k: 'wh', n: '', p: 1, t: at(60) }] }, gt: { [B]: at(60) } });
  // B was removed with its links; then a jump added Jita and a link to it, and a member marked A
  const now = mk([{ s: A, h: 1 }, { s: C }, { s: JITA, t: at(2), u: at(2) }], [{ a: A, b: JITA, t: at(2), u: at(2), p: [{ t: at(2), f: A, s: 587, k: 1e6, n: 'x' }] }]);
  now.d = { ['n' + B]: T, ['l' + A + '-' + B]: T, ['l' + B + '-' + C]: T };
  edit(now, 'n', (n) => n.s === A, { c: 'g' }, at(1));
  const u = chain.undoInto(now, copy(before), T);
  assert.deepStrictEqual(u.n.map((n) => n.s).sort(), [JITA, A, B, C].sort());
  assert.strictEqual(u.n.find((n) => n.s === A).c, 'g', 'a later mark stays');
  assert.strictEqual(u.n.find((n) => n.s === B).k, 'mine');
  assert.deepStrictEqual(u.l.map((l) => [l.a, l.b, l.m]).sort(), [[A, B, 1], [A, JITA, 0], [B, C, 0]].sort());
  assert.strictEqual(u.g[B].length, 1);
  // C went away after the step for another reason: it is not brought back, nor a link to it
  const later = copy(now);
  later.n = later.n.filter((n) => n.s !== C); later.d['n' + C] = at(1);
  const v = chain.undoInto(later, copy(before), T);
  assert.deepStrictEqual(v.n.map((n) => n.s).sort(), [JITA, A, B].sort());
  assert.ok(!v.l.some((l) => l.b === C));
  // a step saved by an older version has no time: the chain as it was
  const w = chain.undoInto(now, copy(before), 0);
  assert.deepStrictEqual(w.n.map((n) => n.s).sort(), [A, B, C].sort());
});

test('undoing an import takes out what came in, but not a system that got a new link meanwhile', () => {
  const T = at(5), before = mk([{ s: A, h: 1, x: 200, y: 100 }], []);
  const now = mk([{ s: B, h: 1, u: T, t: T }, { s: C, u: T, t: T }, { s: JITA, u: at(1), t: at(1) }], [{ a: B, b: JITA, u: at(1), t: at(1) }]);
  now.d = { ['n' + A]: T };
  const u = chain.undoInto(now, copy(before), T, true);
  assert.deepStrictEqual(u.n.map((n) => n.s).sort(), [JITA, A, B].sort());
  assert.strictEqual(u.l.length, 1);
  assert.strictEqual(u.n.filter((n) => n.h).length, 1, 'one home');
});

test('merging a file adds what is missing, even something removed here, and keeps this chain’s home and newer edits', () => {
  const mine = mk([{ s: A, h: 1, k: 'Here', u: at(5) }], []);
  mine.d = { ['n' + B]: at(10) };
  const file = chain.fromFile({ v: 1, n: [{ s: A, x: 0, y: 0, t: at(900), u: at(900), k: 'Old name' }, { s: B, x: 0, y: 0, h: 1, t: at(900), u: at(900) }],
    l: [{ id: 'f', a: A, b: B, t: at(100), u: at(100), w: 'H296', z: 3 }] });
  assert.strictEqual(chain.mergeFile(mine, file, NOW, A), true);
  assert.deepStrictEqual(mine.n.map((n) => [n.s, n.h, n.k]), [[A, 1, 'Here'], [B, 0, '']]);
  assert.strictEqual(mine.l[0].w, 'H296');
  assert.ok(!mine.d['n' + B] && mine.n[1].u === NOW, 'the room gets it too');
});

test('a file from a clock that was ahead, too large or damaged does not harm the chain', () => {
  const ahead = NOW + 30 * 86400000;
  const f = chain.fromFile({ v: 1, n: [{ s: A, x: 0, y: 0, t: ahead, u: ahead }, { s: B, x: 0, y: 0 }], l: [{ id: 'f', a: A, b: B, t: ahead, u: ahead, e: ahead }],
    g: { [A]: [{ i: 'ABC-123', k: 'wh', t: ahead, x: ahead }] }, gt: { [A]: ahead }, d: { ['n' + C]: ahead } });
  const late = Date.now();
  assert.ok(f.n[0].u <= late && f.l[0].t <= late && f.l[0].e <= late && f.g[A][0].t <= late && f.gt[A] <= late && f.d['n' + C] <= late);
  const many = chain.fromFile({ v: 1, n: Array.from({ length: 700 }, (_, i) => ({ s: 31000000 + i + 1, x: 0, y: 0, h: i === 650 ? 1 : 0 })), l: [{ id: 'q', a: 31000001, b: 31000700 }] });
  assert.ok(many.over > 0 && many.n.length + many.over === 700 && many.n[0].h === 1, 'the home is among those kept');
  assert.strictEqual(many.l.length, 0, 'no link to a system left out');
  assert.strictEqual(chain.fromFile({ v: 1, n: 'x' }), null);
  assert.strictEqual(chain.fromFile({ v: 1, n: [{ s: 1.5, x: 0, y: 0 }, { s: -3, x: 0, y: 0 }], l: [] }).n.length, 0);
  // two links between the same systems become one that keeps the ships of both
  const two = chain.clean({ v: 1, n: [{ s: A, x: 0, y: 0 }, { s: B, x: 0, y: 0 }], l: [
    { id: 'one', a: A, b: B, p: [{ t: 1000, f: A, s: 1, k: 5 }] }, { id: 'two', a: B, b: A, p: [{ t: 2000, f: B, s: 1, k: 5 }] }] });
  assert.deepStrictEqual([two.l.length, two.l[0].p.length], [1, 2]);
  const src = read('app/chain.js');
  assert.match(src, /n: ch\.n, l: unnamed\(ch\.l\), g: ch\.g, gt: ch\.gt \}, null, 1\)/, 'the export keeps the time of each signature list');
  assert.match(src, /if \(file\.size > FILE_MAX\)/);
});

test('what may be left follows the ships recorded and the state seen in space', () => {
  const tp = { mass: 3e9, jump: 3.75e8, regen: 0 }, left = (m, kg) => chain.massLeft({ m, p: kg ? [{ t: 1, f: A, s: 1, k: kg }] : [] }, tp);
  assert.strictEqual(chain.massLeft({ m: 0, p: [] }, null), null);
  assert.strictEqual(chain.massLeft({ m: 0, p: [] }, { mass: 3e9, regen: 5e8 }), null);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1, a + ' ' + b);
  let v = left(0, 3e8);
  near(v.lo, 2.4e9); near(v.hi, 3e9); near(v.sure, 1.35e9);
  assert.strictEqual(v.unseen, false);
  v = left(2, 3e8);   // critical, but only 300,000 t recorded: someone else went through
  assert.strictEqual(v.unseen, true); near(v.hi, 3.3e8); near(v.lo, 0);
  v = left(1, 0);
  assert.strictEqual(v.unseen, true); near(v.hi, 1.65e9); near(v.lo, 2.7e8);
  const fit = (kg, m, was) => chain.shipFit(kg, tp, left(m, was));
  assert.strictEqual(fit(4e8, 0, 0), 'big', 'over the jump limit');
  assert.strictEqual(fit(1e8, 0, 0), 'ok');
  assert.strictEqual(fit(3.4e8, 2, 2.8e9), 'shut');
  assert.strictEqual(fit(1e6, 2, 2.8e9), 'may', 'a critical hole promises nothing');
  assert.strictEqual(fit(1e8, 1, 0), 'ok');
  assert.strictEqual(fit(2e8, 1, 0), 'back');
  assert.strictEqual(fit(3e8, 1, 0), 'may');
  assert.strictEqual(chain.shipFit(0, tp, left(0, 0)), '', 'mass not known: nothing said');
  assert.strictEqual(chain.shipFit(1e8, tp, null), '', 'hole not known: nothing said');
});

test('a way through the chain says the worst state of its links', () => {
  const c = mk([{ s: JITA }, { s: A }, { s: 30002187 }], [{ a: JITA, b: A, z: 3, m: 1 }, { a: A, b: 30002187, z: 3, m: 2, e: at(1), el: 2 }]);
  const t = chain.tunnelsOf(c, 0);
  assert.deepStrictEqual([t.length, t[0].m, t[0].e], [1, 2, 2]);
});

test('a room member whose clock is far off is told, not merged', () => {
  const src = read('app/chain.js');
  assert.match(src, /s\.at = now\(\);/);
  assert.match(src, /if \(r && Math\.abs\(off\) > SKEW_MS\) \{[^\n]*\n\s*r = null;/);
  assert.match(src, /return capTimes\(clean\(api\.load\('chain', null\)\) \|\| empty\(\), now\(\)\);/, 'times from this device’s own wrong clock are cut on load');
});
