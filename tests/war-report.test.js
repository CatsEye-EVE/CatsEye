// A fight report and the 3D replay straight from a fight in the live kills, with no game logs:
// the pilots on each team, the buttons, the hint that keeps Team A as side 0, and the "no log" note.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');
const W = require('../app/livewar.js');
const R = require('../app/pvpreport.js');

const js = read('app/map.js');
const i18n = read('app/i18n.js');
const T0 = Date.UTC(2026, 11, 14, 1, 0, 0);
// row: [seq, killmail, t, system, ship, isk, [victim char, corp, alliance], attackers, [[char, corp, alliance, ship]], [[group, n]], flags]
function row(n, v, by) {
  return [n, 100 + n, T0 + n * 60000, 30000142, 24690, 50e6, v, by.length, by, [[by[0][2], by.length]], 0];
}
const A = (c) => [c, 10, 1, 17738];   // alliance 1
const B = (c) => [c, 20, 2, 24690];   // alliance 2
const ROWS = [
  row(1, [21, 20, 2], [A(11), A(12)]), row(2, [22, 20, 2], [A(11), A(13)]), row(3, [23, 20, 2], [A(12)]),
  row(4, [24, 20, 2], [A(14)]), row(5, [25, 20, 2], [A(11)]), row(6, [13, 10, 1], [B(21), B(26)]),
];

test('each team keeps the pilots it had on the killmails, for the report to start from', () => {
  const b = W.battles(ROWS, T0 + 7 * 60000)[0];
  assert.ok(b, 'one fight');
  // the bigger team (alliance 2, six pilots) is Team A here; each team's pilots go with it
  assert.strictEqual(b.sides[0].groups[0].id, 2);
  const a = b.sides[0].chars.slice().sort((x, y) => x - y), z = b.sides[1].chars.slice().sort((x, y) => x - y);
  assert.deepStrictEqual(a, [21, 22, 23, 24, 25, 26]);
  assert.deepStrictEqual(z, [11, 12, 13, 14]);
  assert.ok(!a.some((c) => z.includes(c)), 'no pilot on both teams here');
});

test('the report from those pilots puts Team A on side 0', () => {
  const k = (id, v, a) => ({ id, t: T0 + id * 1000, sys: 30000142, isk: 1e6, v, a });
  const p = (c, al) => ({ c, co: al * 10, al, ship: 24690 });
  const kms = [k(1, p(21, 2), [p(11, 1)]), k(2, p(13, 1), [p(21, 2)])];
  const r = R.build(kms, { us: [11, 12], them: [21] });
  assert.strictEqual(r.sides[0].groups[0].al, 1);
  const flip = R.build(kms, { us: [21], them: [11] });
  assert.strictEqual(flip.sides[0].groups[0].al, 2, 'the hint, not the killmail order, picks side 0');
});

test('the fight in the live list and on the map has report and 3D buttons that open it with no logs', () => {
  assert.match(js, /'<div class="war-acts">' \+ warRepBtns\(b\) \+ ext\(relatedUrl\(b\), t\('war\.related'\)\)/);
  assert.match(js, /scoreHtml\(f\) \+ \(warRepOk\(\) \? '<div class="war-acts">' \+ warRepBtns\(f\)/);
  assert.match(js, /data-war-rep="' \+ k \+ '">' \+ esc\(t\('war\.rep'\)\)/);
  assert.match(js, /data-war-3d="' \+ k \+ '">' \+ esc\(t\('war\.r3'\)\)/);
  assert.match(js, /if \(warRepClick\(e\)\) return;/);
  assert.match(js, /if \(warRepClick\(e\)\) \{ popSys = -1; renderLivePop\(\); return; \}/);
  const fn = /\n  function repWar\(b, want3d\) \{[\s\S]*?\n  \}/.exec(js)[0];
  assert.match(fn, /usIds: \(b\.sides\[0\]\.chars \|\| \[\]\)\.slice\(\)/);
  assert.match(fn, /themIds: \(b\.sides\[1\]\.chars \|\| \[\]\)\.slice\(\), shared: true, war: true/);
  assert.match(fn, /if \(want3d\) st\.want3d = true;/);
  assert.match(js, /them: pick\(o\.them\)\.concat\(o\.themIds \|\| \[\]\)/);
  assert.match(js, /if \(st\.want3d\) \{ st\.want3d = false; if \(st\.r && st\.r\.kms\.length\) repScene\(key\); \}/);
  assert.match(js, /noLog: !!o\.war/);
});

test('a report with no logs says what only the logs could add', () => {
  const api = { t: (k) => k, esc: String, num: String, isk: String, name: String, group: () => 'g', ship: String, clock: String, when: String, dur: String, km: (id, h) => h };
  const kms = [{ id: 1, t: T0, sys: 30000142, isk: 1e6, v: { c: 21, co: 20, al: 2, ship: 24690 }, a: [{ c: 11, co: 10, al: 1, ship: 17738, fb: true }] }];
  const r = R.build(kms, null);
  assert.match(R.report(api, r, { start: T0, secs: 60, noLog: true }), /rp-nolog[\s\S]*rp\.noLog/);
  assert.ok(!/rp\.noLog/.test(R.report(api, r, { start: T0, secs: 60 })), 'a report from logs has no such note');
});

test('the new words are in all 7 languages', () => {
  ['war.rep', 'war.r3', 'rp.warHead', 'rp.warNote', 'rp.noLog'].forEach((k) => {
    const m = new RegExp("'" + k.replace('.', '\\.') + "': \\[('(?:[^'\\\\]|\\\\.)*',? ?){7}\\]").exec(i18n);
    assert.ok(m, k);
  });
});
