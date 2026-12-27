// Two copies of the board, with storage events delivered separately from writes.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');
const map = read('app/map.js'), chain = read('app/chain.js'), key = 'wcmap:chain';
const A = 30000142, B = 30002187;
function device(raw) {
  const data = new Map(raw == null ? [] : [[key, raw]]);
  return { data, writes: 0, clock: 1.8e12, getItem(k) { return data.get(k) ?? null; },
    setItem(k, v) { if (this.full) throw Error('full'); this.writes++; data.set(k, v); },
    ids() { return JSON.parse(data.get(key)).n.map(x => x.s).sort(); } };
}
function page(storage) {
  const warning = {}, timers = [], root = {}, document = { getElementById: id => id === 'chSaveWarn' ? warning : null };
  const ctx = { window: root, document, localStorage: storage, Date: { now: () => storage.clock }, setTimeout: f => timers.push(f), clearTimeout() {} };
  vm.runInNewContext(map.slice(map.indexOf('  function load(key,'), map.indexOf('  function t(key)')), ctx);
  vm.runInNewContext(chain.replace('  root.WCChain = {', `
    root.T = { del(id, sig) {
      sel = { k: 'n', id };
      var x = { dataset: { delsig: sig } };
      ${chain.slice(chain.indexOf('      if (x.dataset.delsig'), chain.indexOf('      var l = sel', chain.indexOf('      if (x.dataset.delsig')))}
    }, store, undo, keepUndo, addNode, share, get ch() { return ch; },
      drag(v) { drag = v; }, start(a) { api = a; ch = load(); last = sigsOf(ch); built = true; render = say = function () {}; } };
    root.WCChain = {`), ctx);
  const p = root.T;
  p.start({ load: ctx.load, save: ctx.save, t: k => k });
  p.add = s => { p.addNode(s, 0); p.store(); };
  root.addEventListener = (type, fn) => { if (type === 'storage') p.event = () => fn({ key }); };
  vm.runInNewContext(map.slice(map.indexOf('    window.WCChain.on(chainChanged);'), map.indexOf('    window.WCChain.init(')),
    { window: root, chainChanged: () => p.updates++ });
  p.updates = 0;
  return Object.assign(p, { warning, document, flush: () => timers.splice(0).forEach(f => f()), save: ctx.save });
}

test('failed chain save stays visible until the chain saves again', () => {
  const d = device(), p = page(d);
  d.full = true;
  p.add(A);
  assert.equal(p.warning.textContent, 'ch.saveFail');
  assert.equal(p.save('chainAuto', true), false);
  d.full = false;
  assert.equal(p.save('chainAuto', true), true);
  assert.equal(p.warning.textContent, 'ch.saveFail');
  p.store();
  assert.equal(p.warning.textContent, '');
  assert.deepEqual(d.ids(), [A]);
});

test('a stale writer merges additions and removals before the event, undo keeps other edits', () => {
  const d = device(), a = page(d), b = page(d);
  a.add(A); b.add(B);
  assert.deepEqual(d.ids(), [A, B]);
  a.event();
  assert.notEqual(a.ch.n[0].y, a.ch.n[1].y);
  d.clock++;
  a.keepUndo('remove');
  a.ch.n = a.ch.n.filter(n => n.s !== A);
  a.store();
  b.ch.n.find(n => n.s === B).k = 'Amarr';
  b.ch.n.find(n => n.s === A).k = 'stale';
  b.store();
  assert.deepEqual(d.ids(), [B]);
  a.event();
  d.clock++;
  a.undo();
  b.event();
  assert.equal(b.ch.n.length, 2);
  assert.deepEqual(d.ids(), [A, B]);
  assert.equal(a.ch.n.find(n => n.s === B).k, 'Amarr');
});

test('undo before the storage event restores a deletion and keeps the other tab’s addition', () => {
  const d = device(), a = page(d);
  a.add(A);
  d.clock++;
  a.keepUndo('remove');
  a.ch.n = [];
  a.store();
  const b = page(d);
  b.add(B);
  d.clock++;
  a.undo();
  assert.deepEqual(d.ids(), [A, B]);
});

test('storage waits for drags and edits, updates subscribers without echo and skips sharing', () => {
  const d = device(), a = page(d), b = page(d);
  a.add(A);
  const writes = d.writes;
  b.drag({}); b.event();
  assert.equal(b.ch.n.length, 0);
  b.drag(null); b.document.activeElement = { id: 'chNick' }; b.flush();
  assert.equal(b.ch.n.length, 0);
  b.document.activeElement = null; b.flush();
  assert.equal(b.ch.n[0].s, A);
  assert.equal(d.writes, writes);
  assert.equal(b.updates, 1);
  b.share.on = true;
  a.add(B); b.event();
  assert.equal(b.ch.n.length, 1);
});

test('damaged fields leave good nodes, links, passes and signatures usable', () => {
  const bad = { toString: null }, raw = JSON.stringify({ v: 1,
    n: [{ s: A, x: 0, y: 0, k: bad, st: bad, h: bad, f: { k: bad } }, { s: B, x: 2, y: 0, k: 'ok', u: 9e12 }, { s: 3, x: bad, y: 0 }],
    l: [{ id: 'l', a: A, b: B, w: bad, e: bad, p: [{ t: 2, f: A, n: bad, k: bad }] }, { id: 'x', a: bad, b: B }],
    g: { [A]: [{ i: bad }, { i: 'ABC-123', n: bad, t: bad }] }, gt: { [A]: bad }, d: { n3: bad } });
  const c = page(device(raw)).ch;
  assert.equal(c.n.length, 2);
  assert.equal(c.n[0].k, '');
  assert.equal(c.n[0].h, 0);
  assert.equal(c.n[1].k, 'ok');
  assert.equal(c.n[1].u, 1.8e12);
  assert.equal(c.l[0].p[0].n, '');
  assert.equal(c.g[A][0].i, 'ABC-123');
});

test('unreadable records are backed up verbatim once before replacement', () => {
  for (const raw of ['{broken', '{"v":1}', 'null', '']) {
    const d = device(raw), p = page(d);
    assert.equal(d.getItem(key), raw);
    assert.equal(d.getItem(key + 'Bad'), raw);
    p.add(A);
    assert.deepEqual(d.ids(), [A]);
    d.data.set(key, 'broken again'); page(d);
    assert.equal(d.getItem(key + 'Bad'), raw);
  }
});

test('a failed backup leaves the original intact until a retry succeeds', () => {
  const d = device('{bad');
  d.full = true;
  const p = page(d);
  p.add(A);
  assert.equal(d.getItem(key), '{bad');
  assert.equal(p.warning.textContent, 'ch.saveFail');
  d.full = false;
  p.store();
  assert.equal(d.getItem(key + 'Bad'), '{bad');
  assert.deepEqual(d.ids(), [A]);
});

test('deleting a signature before a deferred refresh keeps the other deletion', () => {
  const d = device(), a = page(d);
  a.add(A);
  a.ch.g[A] = ['ABC-123', 'DEF-456'].map(i => ({ i, t: d.clock }));
  a.store();
  const b = page(d);
  b.document.activeElement = { id: 'chNick' };
  d.clock++; a.del(A, 'ABC-123'); b.event();
  assert.equal(b.ch.g[A].length, 2);
  d.clock++; b.del(A, 'DEF-456');
  assert.deepEqual(JSON.parse(d.getItem(key)).g[A], []);
});
