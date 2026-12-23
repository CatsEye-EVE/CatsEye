// app/chain.js in a shared room: what a member removes can be brought back, and so can the chain from before sharing
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { read } = require('./helpers.js');

const A = 31000001, MIN = 60000, copy = (v) => JSON.parse(JSON.stringify(v));
function page(n) {
  let clock = 1.8e12;
  const said = [], asked = [], sent = [], el = () => ({ innerHTML: '', textContent: '', className: '', style: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
  const root = { confirm: (q) => { asked.push(q); return root.yes; }, yes: true };
  const ctx = { window: root, document: { getElementById: el, createElement: el, hidden: false, addEventListener() {} }, console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {} };
  root.WCDraw = { roomState: () => ({ live: true }), roomSend: (m) => { sent.push(copy(m)); return true; } };
  const src = read('app/chain.js'), end = src.lastIndexOf('  root.WCChain = {');
  assert.ok(end > 0);
  const code = src.slice(0, end) + `  root.T = { takeIn: takeIn, startShare: startShare, stopShare: stopShare, undo: undo, trimUndos: trimUndos,
    get ch() { return ch; }, get undos() { return undos; }, get share() { return share; },
    init: function (a, c, clock) { api = a; ch = c; now = clock; store(true); render = renderBar = placeFresh = function () {}; say = a.say; } };\n` + src.slice(end);
  vm.runInNewContext(code, ctx);
  const s = Array.from({ length: n }, (_, i) => ({ s: A + i, x: i * 180, y: 0, t: clock - 6e5, u: clock - 6e5 }));
  const chain = root.WCChain.clean({ v: 1, n: s, l: s.slice(1).map((x, i) => ({ id: 'l' + i, a: A + i, b: A + i + 1, t: clock - 6e5, u: clock - 6e5, p: [] })), g: { [A]: [{ i: 'ABC-123', k: 'wh', n: '' }] } });
  const T = root.T;
  T.init({ load: (_k, d) => d, save() {}, t: (k, ...x) => [k, ...x].join('|'), say: (m, u) => said.push([m, !!u]) }, chain, () => clock);
  return { T, root, said, asked, sent, pass: (ms) => { clock += ms; }, at: () => clock, ids: () => Array.from(T.ch.n, (x) => x.s - A).sort((a, b) => a - b),
    cut: (list, who = 'Mallory', u = 'mmmmmmmmmm', more = []) => { const d = {}; list.forEach((i) => { d['n' + (A + i)] = clock; }); return T.takeIn(root.WCChain.fromRoom({ v: 1, n: more, l: [], g: {}, gt: {}, d }, clock), who, u); } };
}

test('three or more systems removed by a member: a notice with one step back, and nothing newer is lost', () => {
  const p = page(6), news = { s: A + 50, x: 0, y: 0, t: p.at(), u: p.at() };
  p.T.startShare(); p.pass(MIN);
  p.cut([0, 1, 2, 3, 4, 5], 'Mallory', 'mmmmmmmmmm', [news]);
  assert.deepStrictEqual(p.ids(), [50]);
  assert.deepStrictEqual(p.said.at(-1), ['ch.cutBy|Mallory|6', true]);
  p.pass(MIN); p.T.undo();
  assert.deepStrictEqual(p.ids(), [0, 1, 2, 3, 4, 5, 50], 'back, and the new system stays');
  assert.strictEqual(p.T.ch.l.length, 5); assert.strictEqual(p.T.ch.g[A].length, 1, 'with links and signatures');
  // the marks of removal the others still hold do not remove them again
  const old = {}; for (let i = 0; i < 6; i++) old['n' + (A + i)] = p.at() - MIN;
  p.T.takeIn(p.root.WCChain.fromRoom({ v: 1, n: [], l: [], g: {}, gt: {}, d: old }, p.at()), 'Ada', 'aaaaaaaaaa');
  assert.strictEqual(p.ids().length, 7);
});

test('one or two systems are everyday work; one at a time adds up within ten minutes, per member', () => {
  const p = page(8); p.T.startShare(); const steps = p.T.undos.length; p.pass(MIN);
  p.cut([0]); p.pass(MIN); p.cut([1]);
  assert.strictEqual(p.T.undos.length, steps); assert.ok(!p.said.at(-1)[1]);
  p.cut([2], 'Ada', 'aaaaaaaaaa'); assert.strictEqual(p.T.undos.length, steps, 'another member counts on its own');
  p.pass(MIN); p.cut([3]);
  assert.deepStrictEqual(p.said.at(-1), ['ch.cutBy|Mallory|3', true]);
  p.T.undo(); assert.deepStrictEqual(p.ids(), [0, 1, 2, 3, 4, 5, 6, 7], 'from before the first of them');
  p.pass(11 * MIN); p.cut([0, 1]); assert.ok(!p.said.at(-1)[1], 'counted anew');
  // many members cannot push the user's own steps out of the list
  for (let k = 0; k < 9; k++) { p.pass(MIN); p.cut([2, 3, 4, 5], 'M' + k, 'mmmmmmmmm' + k, [2, 3, 4, 5].map((i) => ({ s: A + i, x: 0, y: 0, t: p.at(), u: p.at() + 1 }))); }
  assert.ok(p.T.undos.filter((x) => x.m).length <= 3);
});

test('the chain from before sharing comes back whole, after a question, and the others are not told to remove anything', () => {
  const p = page(4), before = copy(p.T.ch.n.map((x) => x.s)); p.T.startShare(); p.pass(MIN);
  p.cut([0, 1, 2, 3], 'Mallory', 'mmmmmmmmmm', Array.from({ length: 300 }, (_, i) => ({ s: A + 100 + i, x: 0, y: 0, t: p.at(), u: p.at() })));
  assert.ok(p.ids().length >= 200);
  p.T.undo();   // what the member removed; with the chain full there is no room for it
  p.root.yes = false; p.T.undo(); assert.deepStrictEqual(p.asked, ['ch.shareBack']); assert.ok(p.T.share.on, 'said no: nothing changes'); assert.ok(p.T.undos.length);
  p.root.yes = true; const told = p.sent.length; p.T.undo();
  assert.deepStrictEqual(copy(p.T.ch.n.map((x) => x.s)), before); assert.strictEqual(p.T.ch.l.length, 3);
  assert.strictEqual(p.T.share.on, false); assert.deepStrictEqual(copy(p.T.ch.d), {});
  assert.ok(p.sent.slice(told).every((m) => !m.d && !m.c), 'nothing about the chain is sent');
});

test('a kept step keeps its kind over a restart, and an empty chain keeps none', () => {
  const p = page(3); p.T.startShare(); p.pass(MIN); p.cut([0, 1, 2]);
  const back = p.T.trimUndos(copy(p.T.undos), p.at());
  assert.deepStrictEqual(Array.from(back, (x) => [x.b || 0, x.m || 0]), [[1, 0], [0, 1]]);
  const q = page(0); q.T.startShare(); assert.strictEqual(q.T.undos.length, 0);
});
