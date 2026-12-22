// the place of the next fight in the pilot analysis (app/opplace.js, data/place.js); synthetic pilots only
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(read('app/opplace.js'), ctx); vm.runInContext(read('data/place.js'), ctx);
const P = ctx.WCPlace, D = ctx.WC_PLACE, j = (x) => JSON.parse(JSON.stringify(x));
// Sleipnir and Kikimora are close in the history; Megathron and Naglfar are the big ones
const SLEIP = 22444, KIKI = 49710, MEGA = 641, NAG = 19722, G = { [SLEIP]: 540, [KIKI]: 420, [MEGA]: 27, [NAG]: 485 }, group = (t) => G[t] || 26;
const now = 1.79e9, day = 86400;
const so = (d, hull, sp, c, e, sys) => [hull, now - d * day, now - d * day + 600, 2, 0, 1, sys || 31000100, sp, c || 0, e == null ? -1 : e];
const place = (o) => Object.assign({ sp: 'w', c: 5, e: -1, sys: 0, hole: null }, o);

test('hull size against the hole: a rule, not an estimate', () => {
  assert.deepStrictEqual([P.sizeOf(420), P.sizeOf(541), P.sizeOf(540), P.sizeOf(27), P.sizeOf(898), P.sizeOf(485), P.sizeOf(30)], [0, 0, 1, 2, 2, 4, 4]);
  assert.deepStrictEqual([P.sizeOf(941, 28606), P.sizeOf(941, 42244)], [2, 1], 'the Porpoise fits where the Orca does not');
  assert.deepStrictEqual([13, 1, 2, 3, 4, 5, 6, 12].map(P.holeOf), [0, 1, 2, 2, 2, 4, 4, null]);
  const h = []; for (let d = 1; d <= 24; d++) h.push(so(d, [SLEIP, MEGA, NAG, KIKI][d % 4], 'w', 5));
  const keys = (hole) => j(P.next(h, now, place({ hole }), D, group)).top.map((x) => +x.key).sort();
  assert.deepStrictEqual(keys(null), [SLEIP, KIKI, MEGA, NAG].sort());
  assert.deepStrictEqual(keys(2), [SLEIP, KIKI, MEGA].sort(), 'no capital through a large hole');
  assert.deepStrictEqual(keys(1), [SLEIP, KIKI].sort(), 'no battleship through a medium hole');
  assert.deepStrictEqual(keys(0), [KIKI]);
  const only = j(P.next(h.filter((s) => s[0] === NAG), now, place({ hole: 1 }), D, group));
  assert.deepStrictEqual([only.top, only.cut], [[], 1], 'nothing they fly fits');
});

test('the effect and the kind of space move the forecast', () => {
  const h = []; for (let d = 1; d <= 20; d++) h.push(so(d, d % 2 ? SLEIP : KIKI, 'w', 4));
  const p = (o) => { const n = j(P.next(h, now, place(Object.assign({ c: 4 }, o)), D, group)); assert.ok(Math.abs(n.top.reduce((s, x) => s + x.p, 0) - 1) < 1e-9); return n.top.find((x) => +x.key === SLEIP).p; };
  assert.ok(p({ e: 3 }) > p({}) && p({}) > p({ e: 4 }), 'a shield battlecruiser rises in a Pulsar and falls in a Wolf-Rayet');
  // flown in wormholes against flown in null: the same pilot at the two places
  const m = []; for (let d = 1; d <= 20; d++) m.push(d % 2 ? so(d, SLEIP, 'w', 4) : so(d, KIKI, 'n', 0, -1, 30000100));
  assert.strictEqual(+j(P.next(m, now, place({ c: 4 }), D, group)).top[0].key, SLEIP);
  assert.strictEqual(+j(P.next(m, now, { sp: 'n', c: 0, e: -1, sys: 0, hole: null }, D, group)).top[0].key, KIKI);
  assert.strictEqual(P.next(m.slice(0, 4), now, place({}), D, group), null, 'too little history');
});

test('capitals and black ops: the group\'s own rate times the distance, known systems in low and null only', () => {
  const fake = { reach: Object.assign({}, D.reach, { g: { a1: [200, 10, 30000001, 20, 30000002] } }) }, at = { sp: 'n', c: 0, e: -1, sys: 30000003 };
  const r = (cap, bl) => j(P.reach(fake, 'a1', at, (b) => b === 30000001 ? cap : bl));
  assert.ok(r(5, 5).cap.p > 0.09 && r(5, 5).cap.avg === 0.05 && r(5, 5).blops.p > r(5, 25).blops.p);
  assert.ok(r(30, 5).cap.p < 0.03, 'far away: less than half');
  assert.strictEqual(P.reach(fake, 'a2', at, () => 1), null);
  // a group that nearly always brings them: near its base never below its usual rate, far away below it
  fake.reach.g.a3 = [100, 90, 30000001, 62, 30000002]; fake.reach.g.a4 = [100, 40, 30000001, 98, 30000002];
  const q = (g, d) => j(P.reach(fake, g, at, () => d));
  assert.ok(q('a3', 3).blops.p > 0.62 && q('a3', 3).blops.p < 1 && q('a3', 30).blops.p < 0.62);
  assert.ok(q('a3', 3).cap.p === 0.9 && q('a4', 3).cap.p === 0.5 && q('a4', 3).blops.p < 1);
  assert.strictEqual(P.reach(fake, 'a1', { sp: 'w', sys: 31000001 }, () => 1), null);
  assert.strictEqual(P.reach(fake, 'a1', { sp: 'n', sys: 0 }, () => 1), null, 'no system, no distance');
  assert.strictEqual(P.reach(fake, 'a1', at, () => null), null);
});

test('data/place.js: groups only, no characters; both models complete', () => {
  assert.ok(Object.keys(D.reach.g).length > 100 && Object.keys(D.reach.g).every((g) => /^[ac]\d{4,10}$/.test(g)));
  Object.values(j(D.reach.g)).forEach((x) => { assert.strictEqual(x.length, 5); [2, 4].forEach((i) => assert.ok(x[i] === 0 || (x[i] >= 3e7 && x[i] < 31e6), 'a k-space system')); });
  ['k', 'w'].forEach((m) => { const x = D.model[m]; assert.ok(x.mu.length === 16 && x.sd.length === 16 && x.b.length === 16 && x.sd.every((v) => v > 0) && x.calib.length >= 8); });
  ['cap', 'blops'].forEach((k) => assert.strictEqual(D.reach[k].to.length, D.reach[k].x.length));
  // what players know: a Pulsar brings shield battleships and halves armour, a Wolf-Rayet brings small armour ships
  const t = (e, s, k) => (j(D.tank)[e].find((x) => x[0] === s && x[1] === k) || [0, 0, 1])[2];
  assert.ok(t(3, 2, 's') > 1.5 && t(3, 2, 'a') < 0.7 && t(4, 0, 'a') > 1.3 && t(4, 2, 's') < 0.5);
});
