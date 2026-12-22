// app/chain.js: what a room member or a file may do to a chain. Nothing dated ahead, no endless lists, no pilot names in
// a file that is passed on, and no text of theirs read as markup
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const chain = require('../app/chain.js');
const { read } = require('./helpers.js');

const NOW = Date.now(), A = 31000001, B = 31000002, YEARS = NOW + 5 * 365 * 86400000;
const raw = (more) => Object.assign({ v: 1, n: [{ s: A, x: 0, y: 0, t: NOW - 6e5, u: NOW - 6e5, h: 1 }, { s: B, x: 180, y: 0, t: NOW - 6e5, u: NOW - 6e5 }],
  l: [{ id: 'ab', a: A, b: B, t: NOW - 6e5, u: NOW - 6e5, p: [] }] }, more || {});
const copy = (v) => JSON.parse(JSON.stringify(v));
const pass = (sec, n, more) => Object.assign({ t: NOW - sec * 1000, f: A, s: 587, k: 1e6, n }, more || {});

test('edits and removals a member dated years ahead do not win for good', () => {
  const evil = raw({ d: { ['n' + B]: YEARS } });
  evil.n[0].st = 'gone'; evil.n[0].u = YEARS; evil.n[0].f = { st: YEARS };
  evil.l[0].m = 2; evil.l[0].u = YEARS; evil.l[0].f = { m: YEARS };
  evil.l[0].p = [pass(-9e7, 'ahead'), pass(60, 'real')];
  const top = NOW + chain.SKEW_MS, got = chain.fromRoom(copy(evil), NOW);
  assert.ok(got.d['n' + B] <= top);
  got.n.concat(got.l).forEach((x) => { assert.ok(x.u <= top); Object.values(x.f || {}).forEach((t) => assert.ok(t <= top)); });
  assert.deepStrictEqual(got.l[0].p.map((x) => x.n), ['real']);
  // once the clocks' leeway is over, my edit counts again
  const mine = chain.clean(raw());
  chain.mergeChain(mine, got);
  const x = mine.n.find((n) => n.s === A), was = { k: x.k + '', st: 'gone', h: '1', lk: '0', c: '0' };
  x.st = 'mine'; chain.touch(x, chain.NODE_G, was, top + 1000);
  chain.mergeChain(mine, got);
  assert.strictEqual(mine.n.find((n) => n.s === A).st, 'mine');
  assert.strictEqual(chain.fromRoom({ v: 2 }, NOW), null);
  assert.strictEqual(chain.fromRoom(null, NOW), null);
});

test('a member or a file cannot fill the chain with links or removal marks', () => {
  const n = Array.from({ length: 200 }, (_, i) => ({ s: 31000001 + i, x: 0, y: 0, t: NOW, u: NOW })), l = [];
  for (let i = 0; i < 200; i++) for (let j = i + 1; j < 200; j++) l.push({ id: i + '-' + j, a: 31000001 + i, b: 31000001 + j, t: NOW, u: NOW });
  assert.strictEqual(chain.clean({ v: 1, n, l }).l.length, chain.MAX_LINKS);
  assert.strictEqual(chain.fromFile({ v: 1, n, l }).l.length, chain.MAX_LINKS);
  const c = chain.clean({ v: 1, n, l: [] });
  chain.mergeChain(c, chain.clean({ v: 1, n, l: l.slice(0, 700) }));
  chain.mergeChain(c, chain.clean({ v: 1, n, l: l.slice(700, 1500) }));
  assert.strictEqual(c.l.length, chain.MAX_LINKS);
  const marks = (from) => Object.fromEntries(Array.from({ length: 3000 }, (_, i) => ['n' + (from + i), NOW]));
  for (let k = 0; k < 4; k++) chain.mergeChain(c, chain.clean({ v: 1, n: [], l: [], d: marks(1e6 * (k + 1)) }));
  assert.strictEqual(Object.keys(c.d).length, chain.TOMB_MAX);
});

test('an exported chain has no pilot names, and reading it back does not count a jump twice', () => {
  const mine = chain.clean(raw());
  mine.l[0].p = [pass(300, 'Capsuleer One'), pass(300, 'Capsuleer Two'), pass(200, 'Capsuleer One', { s: 17740, k: 1e8 }), pass(100, 'Capsuleer Two')];
  const file = copy({ kind: 'catseye-chain', v: 1, n: mine.n, l: chain.unnamed(mine.l), g: {}, gt: {} });
  assert.ok(!/Capsuleer/.test(JSON.stringify(file)));
  assert.deepStrictEqual(file.l[0].p.map((x) => x.n), ['#1', '#2', '#1', '#2'], 'the same pilot keeps one number');
  assert.strictEqual(mine.l[0].p[0].n, 'Capsuleer One', 'my own chain keeps the names');
  const kg = (c) => c.l[0].p.reduce((a, x) => a + x.k, 0), full = kg(mine);
  chain.mergeFile(mine, chain.fromFile(copy(file)), NOW, 0);
  assert.deepStrictEqual([mine.l[0].p.length, kg(mine)], [4, full]);
  // into an empty chain all four count, and the names someone else has for them later change nothing
  const other = chain.fromFile(copy(file));
  assert.strictEqual(kg(other), full);
  assert.strictEqual(chain.addPasses(other.l[0], copy(mine.l[0].p)), false);
  assert.strictEqual(kg(other), full);
  // a jump the file does not have is new, and so is another pilot in the same ship at the same second
  assert.strictEqual(chain.addPasses(other.l[0], [pass(50, 'Capsuleer One')]), true);
  assert.strictEqual(chain.addPasses(mine.l[0], [pass(100, 'Capsuleer Three')]), true);
  assert.strictEqual(mine.l[0].p.length, 5);
  // exported again, a new pilot does not take a number already in use
  other.l[0].p.push(pass(20, 'Capsuleer Four'));
  const again = chain.unnamed(other.l)[0].p.map((x) => x.n);
  assert.ok(!again.some((x) => /Caps/.test(x)) && again[again.length - 1] !== '#1' && again[again.length - 1] !== '#2');
  assert.match(read('app/chain.js'), /l: unnamed\(ch\.l\), g: ch\.g/);
});
