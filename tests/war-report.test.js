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

test('the fight in the live list and on the map has a report button that opens it with no logs (no 3D button there)', () => {
  assert.match(js, /'<div class="war-acts">' \+ warRepBtns\(b\) \+ ext\(relatedUrl\(b\), t\('war\.related'\)\)/);
  assert.match(js, /scoreHtml\(f\) \+ \(warRepOk\(\) \? '<div class="war-acts">' \+ warRepBtns\(f\)/);
  assert.match(js, /data-war-rep="' \+ k \+ '">' \+ esc\(t\('war\.rep'\)\)/);
  assert.ok(!/data-war-3d/.test(js), 'the 3D replay opens from the report\'s own green button');
  assert.match(js, /if \(warRepClick\(e\)\) return;/);
  assert.match(js, /if \(warRepClick\(e\)\) \{ popSys = -1; renderLivePop\(\); return; \}/);
  const fn = /\n  function repWar\(b\) \{[\s\S]*?\n  \}/.exec(js)[0];
  assert.match(fn, /usIds: \(b\.sides\[0\]\.chars \|\| \[\]\)\.slice\(\)/);
  assert.match(fn, /themIds: \(b\.sides\[1\]\.chars \|\| \[\]\)\.slice\(\), shared: true, war: true/);
  assert.match(js, /them: pick\(o\.them\)\.concat\(o\.themIds \|\| \[\]\)/);
  assert.ok(!/want3d/.test(js));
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
  ['war.rep', 'rp.warHead', 'rp.warNote', 'rp.noLog'].forEach((k) => {
    const m = new RegExp("'" + k.replace('.', '\\.') + "': \\[('(?:[^'\\\\]|\\\\.)*',? ?){7}\\]").exec(i18n);
    assert.ok(m, k);
  });
});

// ---- who did the damage: each killmail's attacker list (zKillboard's "involved") ----
const D3 = require('../app/pvp3d.js');
const ESI = {
  killmail_id: 7, killmail_time: '2026-12-09T15:03:00Z', solar_system_id: 30003195,
  victim: { character_id: 21, corporation_id: 20, alliance_id: 2, ship_type_id: 24690, damage_taken: 1000, position: { x: 0, y: 0, z: 0 } },
  attackers: [
    { character_id: 11, corporation_id: 10, alliance_id: 1, ship_type_id: 17738, weapon_type_id: 2929, damage_done: 600, final_blow: false },
    { character_id: 12, corporation_id: 10, alliance_id: 1, ship_type_id: 17738, weapon_type_id: 2488, damage_done: 300, final_blow: true },
    { character_id: 13, corporation_id: 10, alliance_id: 1, ship_type_id: 11987, weapon_type_id: 11987, damage_done: 100 },
  ],
};

test('a killmail keeps each attacker\'s damage and the damage the victim took', () => {
  const k = R.norm(ESI, { totalValue: 2e8 });
  assert.strictEqual(k.v.dt, 1000);
  assert.deepStrictEqual(k.a.map((x) => [x.c, x.d, x.w]), [[11, 600, 2929], [12, 300, 2488], [13, 100, 11987]]);
});

test('the report ranks each side\'s pilots by the damage on the killmails, with kills, final blows, ship and weapon', () => {
  const k1 = R.norm(ESI, { totalValue: 2e8 });
  const k2 = R.norm(Object.assign({}, ESI, { killmail_id: 8, killmail_time: '2026-12-09T15:04:00Z',
    victim: Object.assign({}, ESI.victim, { character_id: 22, damage_taken: 500 }),
    attackers: [{ character_id: 12, corporation_id: 10, alliance_id: 1, ship_type_id: 17738, weapon_type_id: 2488, damage_done: 500, final_blow: true }] }), {});
  const r = R.build([k1, k2], { us: [11], them: [21] });
  assert.ok(r.hasDmg);
  const d = r.dealers[0];
  assert.deepStrictEqual(d.map((x) => [x.c, x.dmg, x.kills, x.fb]), [[12, 800, 2, 2], [11, 600, 1, 0], [13, 100, 1, 0]]);
  assert.strictEqual(d[0].ship, 17738);
  assert.strictEqual(d[0].w, 2488);
  assert.strictEqual(d[2].w, 0, 'a drone-less ship whose "weapon" is itself has no weapon');
  assert.strictEqual(r.dealt[0], 1500);
  assert.ok(Math.abs(d[0].share - 800 / 1500) < 1e-9);
  assert.deepStrictEqual(r.dealers[1], []);
});

test('the damage scene shows the dealers, each loss\'s top hitters, and that ships that lived are not counted', () => {
  const api = { t: (k, ...v) => k + (v.length ? '(' + v.join(',') + ')' : ''), esc: String, num: String, isk: String, name: (c) => 'P' + c,
    group: () => 'g', ship: (id) => 'T' + id, clock: String, when: String, dur: String, km: (id, h) => h };
  const r = R.build([R.norm(ESI, { totalValue: 2e8 })], { us: [11], them: [21] });
  const h = R.damage(api, r);
  assert.match(h, /rp\.dmg\.h[\s\S]*rp\.dmg\.note/);
  assert.match(h, /<ol class="rp-dl">[\s\S]*P11[\s\S]*P12[\s\S]*P13/);
  assert.match(h, /rp-kl[\s\S]*<b>P11<\/b> 60%[\s\S]*<b>P12<\/b> 30%[\s\S]*<b>P13<\/b> 10%[\s\S]*rp\.dmg\.inv\(3\)/);
  assert.match(R.report(api, r, { start: T0, secs: 60, noLog: true }), /rp-dmg[\s\S]*rp-nolog/);
  // killmails with no damage figures (an old cache) draw no damage scene
  const bare = R.build([{ id: 1, t: T0, isk: 1, v: { c: 21, co: 20, al: 2, ship: 24690 }, a: [{ c: 11, co: 10, al: 1, ship: 17738 }] }], null);
  assert.strictEqual(R.damage(api, bare), '');
});

test('the 3D replay fires the killmail\'s heaviest hitters most, with the weapon each one used', () => {
  const k = Object.assign(R.norm(ESI, {}), { s: 1 });
  const names = { 2929: 'Mega Pulse Laser II', 2488: 'Warrior II', 11987: 'Guardian' };
  const sc = D3.scene({ start: 0, end: k.t + 60000, kms: [k], anchors: [], wname: (id) => names[id] || '',
    pilots: [{ c: 11, side: 0, ship: 17738 }, { c: 12, side: 0, ship: 17738 }, { c: 13, side: 0, ship: 11987 }] });
  const by = (c) => sc.shots.filter((x) => x.from.c === c);
  assert.ok(by(11).length > by(12).length && by(12).length > by(13).length, 'more volleys for more damage');
  assert.ok(by(11).every((x) => x.kind === 'laser'));
  assert.ok(by(12).every((x) => x.kind === 'drone'));
  assert.ok(sc.shots.every((x) => x.to.c === 21 && x.t < k.t));
});

test('the damage words are in all 7 languages, and the 3D gets the weapon names', () => {
  ['rp.dmg.h', 'rp.dmg.note', 'rp.dmg.total', 'rp.dmg.none', 'rp.dmg.line', 'rp.dmg.fb', 'rp.dmg.byKill', 'rp.dmg.inv', 'rp.n.dmg'].forEach((k) => {
    const m = new RegExp("'" + k.replace(/\./g, '\\.') + "': \\[('(?:[^'\\\\]|\\\\.)*',? ?){7}\\]").exec(i18n);
    assert.ok(m, k);
  });
  assert.match(js, /hull: repHull, wname: typeName \}\);/);
});

test('copying a report link copies the address alone', () => {
  assert.match(js, /var url = repLink\(st\);[^\n]*\n[\s\S]{0,200}navigator\.clipboard\.writeText\(url\)/);
});

test('a report being read shows a big moving box: which fight, the step and how many killmails so far', () => {
  assert.match(js, /if \(st\.busy\) return repLoadBox\(st\);/);
  assert.match(js, /class="rp-load" role="status" aria-live="polite" data-rp-load=/);
  assert.match(js, /rp-load-ring/);
  assert.match(js, /rp-load-bar/);
  assert.match(js, /pvpWhere\(o\.sys\) \+ ' · ' \+ fightWhen\(o\.start\)/);
  // each step of the read, and the killmails counted as they come in, without redrawing the whole tab
  ['names', 'where', 'read', 'build'].forEach((k) => assert.match(js, new RegExp("repProg\\(st, '" + k + "'\\)")));
  assert.match(js, /st\.prog\.read\+\+/);
  assert.match(js, /st\.prog\.listed\+\+/);
  assert.match(js, /\.rp-load-step'\);/);
  assert.match(js, /repChars\(mine, w, now, zk, body\)/);
  assert.match(js, /repFindSys\(hint, w, now, mine, zk, body\)/);
  const css = read('app/map.css');
  assert.match(css, /\.rp-load \{[^}]*min-height: 240px/);
  assert.match(css, /@keyframes rp-load-slide/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.rp-load-ring/);
  ['rp.loading', 'rp.st.names', 'rp.st.where', 'rp.st.read', 'rp.st.build', 'rp.readOf', 'rp.readN', 'rp.loadNote'].forEach((k) => {
    const m = new RegExp("'" + k.replace(/\./g, '\\.') + "': \\[('(?:[^'\\\\]|\\\\.)*',? ?){7}\\]").exec(i18n);
    assert.ok(m, k + ' in 7 languages');
  });
  assert.doesNotMatch(i18n, /'rp\.loading': \['킬메일을 읽는 중/);
});
