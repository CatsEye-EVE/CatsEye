// Fight analysis: reading game logs (app/pvplog.js), joining several characters into a fleet battle, and the chart helpers (app/pvpview.js).
const test = require('node:test');
const assert = require('node:assert');
const P = require('../app/pvplog.js');
const V = require('../app/pvpview.js');

const BASE = Date.UTC(2026, 11, 11, 21, 58, 0);
function stamp(sec) {
  const d = new Date(BASE + sec * 1000), p = (v) => String(v).padStart(2, '0');
  return `[ ${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} ]`;
}
const out = (s, n, who, w, q = 'Hits') => `${stamp(s)} (combat) <color=0xff00ffff><b>${n}</b> <color=0x77ffffff><font size=10>to</font> <b><color=0xffffffff>${who}</b><font size=10><color=0x77ffffff> - ${w} - ${q}`;
const inc = (s, n, who, w, q = 'Hits') => `${stamp(s)} (combat) <color=0xffcc0000><b>${n}</b> <color=0x77ffffff><font size=10>from</font> <b><color=0xffffffff>${who}</b><font size=10><color=0x77ffffff> - ${w} - ${q}`;
const scram = (s, who) => `${stamp(s)} (combat) Warp scramble attempt from ${who} to you!`;
const repBy = (s, n, who) => `${stamp(s)} (combat) <color=0xffccff66><b>${n}</b><color=0x77ffffff><font size=10> remote armor repaired by </font><b><color=0xffffffff>${who}</b><color=0x77ffffff><font size=10> - Large Remote Armor Repairer II</font>`;
const repTo = (s, n, who) => `${stamp(s)} (combat) <color=0xffccff66><b>${n}</b><color=0x77ffffff><font size=10> remote armor repaired to </font><b><color=0xffffffff>${who}</b><color=0x77ffffff><font size=10> - Large Remote Armor Repairer II</font>`;
const jump = (s, sys) => `${stamp(s)} (None) Jumping from Somewhere to ${sys}`;
function log(listener, lines) {
  const text = ['------------------------------------------------------------', '  Gamelog', `  Listener: ${listener}`,
    '  Session Started: 2026.12.11 21:50:00', '------------------------------------------------------------'].concat(lines).join('\n');
  return P.parse(text, '20261211_215000_' + listener.length + '.txt');
}
const fightsOf = (l) => P.fights(l);

test('one fight: totals, hit quality counts, bins and tackle marks', () => {
  const l = log('Ann', [jump(-30, 'Tama'),
    out(0, 300, 'Bob[BAD](Rifter)', '200mm AutoCannon II', 'Smashes'), out(2, 100, 'Bob[BAD](Rifter)', '200mm AutoCannon II', 'Grazes'),
    inc(1, 80, 'Bob[BAD](Rifter)', '200mm AutoCannon II'),
    scram(1, 'Bob[BAD](Rifter)'), scram(10, 'Bob[BAD](Rifter)'), scram(90, 'Bob[BAD](Rifter)'),
    repBy(6, 50, 'Cid[GOOD](Guardian)')]);
  const f = fightsOf(l)[0];
  assert.strictEqual(f.sys, 'Tama');
  assert.strictEqual(f.out.dmg, 400);
  assert.strictEqual(f.in.dmg, 80);
  assert.deepStrictEqual(f.out.q, [0, 1, 0, 0, 0, 1]);
  assert.strictEqual(f.bins[0].length, 4);
  assert.strictEqual(f.bins[0][0], 400);
  assert.strictEqual(f.bins[1][2], 50, 'repairs on me go in the third slot');
  const scrams = f.marks.filter((m) => m.fx === 'scram' && m.dir === 'in');
  assert.strictEqual(scrams.length, 2, 'scrams 9 s apart join; one 80 s later starts a new mark');
  assert.ok(f.mates.includes('Cid'));
});

test('fleet: shared opponent joins two characters into one battle', () => {
  const a = log('Ann', [jump(-30, 'Tama'), out(0, 300, 'Bob[BAD](Rifter)', 'Gun'), out(10, 200, 'Eve[BAD](Slasher)', 'Gun'), inc(5, 100, 'Bob[BAD](Rifter)', 'Gun')]);
  const d = log('Dan', [jump(-30, 'Tama'), out(3, 600, 'Bob[BAD](Rifter)', 'Missile'), inc(8, 40, 'Eve[BAD](Slasher)', 'Gun')]);
  const all = fightsOf(a).concat(fightsOf(d));
  const bs = P.fleet(all);
  assert.strictEqual(bs.length, 1);
  const b = bs[0];
  assert.deepStrictEqual(b.pilots.map((p) => p.name), ['Dan', 'Ann'], 'sorted by damage dealt');
  assert.strictEqual(b.out.dmg, 1100);
  assert.strictEqual(b.in.dmg, 140);
  const bob = b.targets.find((x) => x.name === 'Bob');
  assert.strictEqual(bob.n, 900);
  assert.strictEqual(bob.count, 2, 'both pilots shot Bob');
  assert.deepStrictEqual(bob.by, [600, 300]);
  assert.strictEqual(b.bins[0][1].length, 2);
});

test('fleet: other system, shooting each other or the same character stay apart', () => {
  const a = log('Ann', [jump(-30, 'Tama'), out(0, 300, 'Bob[BAD](Rifter)', 'Gun')]);
  const far = log('Dan', [jump(-30, 'Amamake'), out(3, 500, 'Bob[BAD](Rifter)', 'Gun')]);
  assert.strictEqual(P.fleet(fightsOf(a).concat(fightsOf(far))).length, 0, 'different system');
  const duel1 = log('Ann', [jump(-30, 'Tama'), out(0, 300, 'Dan[X](Rifter)', 'Gun'), out(1, 300, 'Bob[BAD](Rifter)', 'Gun')]);
  const duel2 = log('Dan', [jump(-30, 'Tama'), out(0, 300, 'Ann[Y](Rifter)', 'Gun'), out(1, 300, 'Bob[BAD](Rifter)', 'Gun')]);
  assert.strictEqual(P.fleet(fightsOf(duel1).concat(fightsOf(duel2))).length, 0, 'they shot each other');
  const same = log('Ann', [jump(-30, 'Tama'), out(0, 300, 'Bob[BAD](Rifter)', 'Gun')]);
  assert.strictEqual(P.fleet(fightsOf(a).concat(fightsOf(same))).length, 0, 'one character twice');
  const later = log('Dan', [jump(-30, 'Tama'), out(600, 500, 'Bob[BAD](Rifter)', 'Gun')]);
  assert.strictEqual(P.fleet(fightsOf(a).concat(fightsOf(later))).length, 0, 'ten minutes later');
});

test('fleet: remote repairs join a logi pilot who shot nobody', () => {
  const a = log('Ann', [jump(-30, 'Tama'), out(0, 300, 'Bob[BAD](Rifter)', 'Gun'), repBy(4, 200, 'Lou[GOOD](Guardian)')]);
  const lou = log('Lou', [jump(-30, 'Tama'), repTo(4, 200, 'Ann[GOOD](Hurricane)'), inc(6, 90, 'Bob[BAD](Rifter)', 'Gun')]);
  const bs = P.fleet(fightsOf(a).concat(fightsOf(lou)));
  assert.strictEqual(bs.length, 1);
  const p = bs[0].pilots.find((x) => x.name === 'Lou');
  assert.strictEqual(p.repOut, 200);
  assert.ok(!bs[0].targets.some((x) => x.name === 'Ann'), 'a fleet mate is not an opponent');
});

test('chart helpers: nice scales and time ticks', () => {
  assert.strictEqual(V.niceMax(382), 400);
  assert.strictEqual(V.niceMax(0), 1);
  assert.strictEqual(V.timeStep(40), 10);
  assert.strictEqual(V.timeStep(600), 120);
  assert.strictEqual(V.mmss(75), '1:15');
});

test('views render a fight and a battle without throwing, text escaped', () => {
  const api = { t: (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : ''), esc: (s) => String(s).replace(/</g, '&lt;'), num: String,
    kNum: (v) => String(Math.round(v)), pct: (x) => Math.round(x * 100) + '%', dur: (s) => s + 's', quality: () => ['a', 'b', 'c', 'd', 'e', 'f'], clock: () => 'EVE 00:00:00' };
  const a = log('Ann', [jump(-30, 'Tama'), out(0, 300, 'Bob<x>[BAD](Rifter)', 'Gun', 'Wrecks'), scram(1, 'Bob<x>[BAD](Rifter)'), inc(5, 100, 'Bob<x>[BAD](Rifter)', 'Gun')]);
  const d = log('Dan', [jump(-30, 'Tama'), out(3, 500, 'Bob<x>[BAD](Rifter)', 'Missile')]);
  const fa = fightsOf(a), fd = fightsOf(d);
  const h = V.fight(api, fa[0]);
  assert.match(h, /pv-chart/);
  assert.match(h, /pv-mark fx-scram/);
  assert.ok(!/Bob<x>/.test(h), 'names are escaped');
  const b = P.fleet(fa.concat(fd))[0];
  const hb = V.battle(api, b);
  assert.match(hb, /pvp\.focus/);
  assert.match(hb, /pv-heat/);
  assert.match(V.spark(fa[0].bins, (x) => [x[0], x[1]]), /polyline/);
});
