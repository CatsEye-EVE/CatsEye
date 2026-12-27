// Rooms with several browsers at once (tests/room-sim.js): what one member, a former owner or the relay may do to the others
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { world } = require('./room-sim.js');

const pilot = (n, name) => ({ id: 90000000 + n, name, corp: 98000001 });
const inWorld = (f) => async (t) => { const w = await world(); t.after(() => w.end()); await f(w); };
// the first one makes a locked room, the others knock and are let in
async function party(w, ...names) {
  const all = [w.browser(pilot(1, names[0]))];
  await all[0].T.createLocked('owner', '');
  await w.until(() => all[0].inside(), 'the owner is inside');
  for (let i = 1; i < names.length; i++) {
    const b = w.browser(pilot(i + 1, names[i]));
    b.T.join(all[0].room().code, names[i], '');
    await w.until(() => b.inside(), names[i] + ' is inside');
    all.push(b);
  }
  await w.until(() => all.every((b) => b.sees().length === names.length - 1), 'everyone sees everyone');
  return all;
}

test('a handover keeps everyone in: the new owner signs the list again, and the room gets a new key', inWorld(async (w) => {
  const [o, a, b] = await party(w, 'Owner', 'Ada', 'Bo'), e = o.lk().e;
  o.T.give(o.room(), o.peer('Ada').u);
  await w.until(() => a.lk().e > e && [o, a, b].every((x) => x.inside() && x.lk().e === a.lk().e), 'all three under the new owner', 12000);
  for (const x of [o, a, b]) assert.strictEqual(x.lk().owner, a.lk().sg.pub);
  assert.ok(await w.R.checkList(a.lk().c10, a.lk().sg.pub, a.lk().s), 'the list checks under the new owner');
}));

test('a former owner cannot take the room back with the shorter record', inWorld(async (w) => {
  const [o, a, b] = await party(w, 'Owner', 'Ada', 'Bo'), R = w.R, L = o.lk(), sg = L.sg, c10 = L.c10, old = JSON.parse(JSON.stringify({ ch: L.ch, s: L.s })), e0 = L.e;
  o.T.give(o.room(), o.peer('Ada').u);
  // until the new key is with everyone: a member may be outside for the few seconds in between
  await w.until(() => a.lk().e > e0 && b.lk().owner === a.lk().sg.pub && b.inside() && b.lk().e === a.lk().e, 'Bo follows Ada', 12000);
  const rk = R.newRoomKey(), rid = await R.keyId(rk), e = 50, es = { e, rid, sig: await R.sign(sg, { room: c10, e, rid }) };
  const cert = await R.issue(sg, c10, e, b.lk().sg.pub, { id: 90000003, name: 'Bo', corp: 98000001, ally: 0 });
  o.T.sendLobby({ k: 'rk', to: b.room().me.u, dp: o.lk().dh.pub, box: await R.box(o.lk().dh, b.lk().dh.pub, { rk, e, es, ch: old.ch, s: old.s, cc: [cert] }) });
  const own = await R.issue(sg, c10, e, sg.pub, { id: 90000001, name: 'Owner', corp: 98000001, ally: 0 });
  o.T.sendLobby({ k: 'lk', dp: o.lk().dh.pub, ch: old.ch, es, sp: sg.pub, cc: [own], ds: await R.signDp(sg, c10, e, o.lk().dh.pub) });
  await w.wait(300);
  for (const x of [a, b]) { assert.strictEqual(x.lk().owner, a.lk().sg.pub); assert.ok(x.inside() && x.lk().e < e); }
}));

test('a pilot only a member vouches for is shown with that member\'s name, and the owner does not sign for it', inWorld(async (w) => {
  const [o, a] = await party(w, 'Owner', 'Mallory'), R = w.R, L = a.lk(), sg = await R.newSigner(), dh = await R.newDh();
  const cert = await R.issue(L.sg, L.c10, L.e, sg.pub, { id: 90000777, name: 'Alliance Executor', corp: 98000001, ally: 0 });
  o.T.handle({ k: 'hi', u: 'zzzzzzzzzz', n: 'x', c: '#ffffff', dp: dh.pub, sp: sg.pub, cc: L.cc.concat([cert]), ds: await R.signDp(sg, L.c10, L.e, dh.pub), q: Date.now() });
  await w.until(() => o.peer('Alliance Executor'), 'listed');
  assert.strictEqual(o.peer('Alliance Executor').by, 'Mallory');
  assert.strictEqual(o.peer('Mallory').by, '', 'Mallory was let in by the owner');
  await o.T.audit(o.room(), true);
  await w.until(() => a.inside() && a.lk().e === o.lk().e, 'Mallory keeps the room');
  assert.ok(!Object.values(o.room().peers).some((x) => x.sp === sg.pub));
  // a member cannot hide its word behind an empty name: such a certificate counts for nothing
  const c10 = L.c10, root = await R.issue(o.lk().sg, c10, 7, L.sg.pub, { id: 90000002, name: 'Mallory', corp: 1, ally: 0 });
  const nameless = await R.issue(L.sg, c10, 7, sg.pub, { id: 90000778, name: '<>', corp: 1, ally: 0 });
  assert.strictEqual((await R.checkCerts(c10, o.lk().owner, 7, [root])).by, '');
  assert.strictEqual(await R.checkCerts(c10, o.lk().owner, 7, [root, nameless]), null);
}));

test('let in while the owner was away, a member shows the owner its login by itself and stays through a key change', inWorld(async (w) => {
  const [o, a] = await party(w, 'Owner', 'Ada'), code = o.room().code, kept = o.store;
  o.T.leave();
  const b = w.browser(pilot(3, 'Bo'));
  b.T.join(code, 'Bo', '');
  await w.until(() => b.inside() && a.peer('Bo'), 'Ada lets Bo in');
  assert.strictEqual(a.peer('Bo').by, 'Ada');
  const back = w.browser(pilot(1, 'Owner'), kept);
  back.T.join(code, 'Owner', '');
  await w.until(() => back.inside() && b.lk().by === '' && back.peer('Bo') && back.peer('Bo').by === '', 'the owner vouches for Bo', 12000);
  await back.T.audit(back.room(), true);
  await w.until(() => [a, b].every((x) => x.inside() && x.lk().e === back.lk().e), 'both stay', 12000);
}));

test('let in by a member while the owner is there and busy, a pilot still gets the owner\'s own word', inWorld(async (w) => {
  const [o, a] = await party(w, 'Owner', 'Ada'), b = w.browser(pilot(3, 'Bo'));
  b.T.join(o.room().code, 'Bo', '');
  // the owner's browser leaves Bo's knocks unanswered until somebody else has opened
  Object.defineProperty(o.lk().knocks, b.room().me.u, { get: () => (b.inside() ? 0 : Date.now() + 1e9), set() {} });
  await w.until(() => b.inside() && a.peer('Bo'), 'Ada lets Bo in', 20000);
  assert.strictEqual(a.peer('Bo').by, 'Ada');
  await w.until(() => b.lk().by === '' && o.peer('Bo') && o.peer('Bo').by === '', 'the owner vouches for Bo', 20000);
}));

test('recorded messages sent again bring nobody back; members on an older version still count', inWorld(async (w) => {
  const o = w.browser(null), a = w.browser(null);
  o.T.join('ABCDEFGHJK', 'one', ''); a.T.join('ABCDEFGHJK', 'two', '');
  await w.until(() => Object.keys(o.room().peers).length === 1, 'they see each other');
  const rec = w.log.slice(), topic = a.room().topic;
  a.T.leave();
  await w.until(() => !Object.keys(o.room().peers).length, 'gone');
  rec.forEach((x) => w.relay(null, topic, x.bytes));
  await w.wait(200);
  assert.deepStrictEqual(Object.keys(o.room().peers), []);
  o.T.handle({ k: 'hi', u: 'olderapp5x', n: '5.1.0', c: '#ffffff' });
  assert.strictEqual(o.room().peers.olderapp5x.n, '5.1.0');
  // out of order is fine, twice is not, and nothing dated days off is taken
  const add = (q, id) => o.T.handle({ k: 'add', u: 'newerapp5x', q, s: { id, t: 'line', c: '#ffffff', a: [1, 1], b: [2, 2] } }), now = Date.now();
  add(now + 5, 'a1'); add(now + 2, 'a2'); add(now + 5, 'a3'); add(now + 3 * 864e5, 'a4'); add('9', 'a5');
  assert.deepStrictEqual(Array.from(o.room().shapes, (s) => s.id), ['a1', 'a2']);
}));

test('a member list filled with made-up members does not shut out what real ones draw', inWorld(async (w) => {
  const o = w.browser(null), a = w.browser(null);
  o.T.join('ABCDEFGHJK', 'one', '');
  await w.until(() => o.live(), 'live');
  for (let i = 0; i < 90; i++) o.T.handle({ k: 'hi', u: 'fake' + String(i).padStart(6, '0'), n: 'f', c: '#ffffff', q: Date.now() + i });
  assert.strictEqual(Object.keys(o.room().peers).length, 64);
  a.T.join('ABCDEFGHJK', 'two', '');
  await w.until(() => a.live(), 'live');
  a.T.addShape({ id: 's1', t: 'line', c: '#ffffff', a: [1, 1], b: [2, 2] }, false);
  await w.until(() => o.room().shapes.length === 1, 'the drawing arrives');
}));

test('undo tracks only my surviving shapes after eviction, erasure and room deletes', inWorld(async (w) => {
  const { T } = w.browser(null);
  T.join('ABCDEFGHJK', 'one', '');
  const dot = (i) => ({ id: 's' + i, t: 'pen', c: '#ffffff', p: [[i * 10, 0]] });
  for (let i = 0; i < 10000; i++) T.addShape(dot(i));
  assert.equal(T.mine().length, 600);
  assert.equal(T.mine()[0], 's9400');
  T.eraseAt({ x: 99970, y: 0 });
  assert.ok(!T.mine().includes('s9997'));
  T.handle({ u: 'otherpilot', k: 'del', id: 's9999' });
  assert.ok(!T.mine().includes('s9999'));
  T.addShape(dot(9999), true);
  T.undo();
  assert.deepEqual(Array.from(T.room().shapes.slice(-2), s => s.id), ['s9996', 's9999']);
  assert.equal(T.mine().length, 597);
  T.leave(true);
}));
