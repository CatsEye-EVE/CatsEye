// risk estimate (app/oprisk.js) on synthetic killmails only: made-up ids, no real pilots.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read, webFiles } = require('./helpers');

function load() {
  const ctx = { console };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/oprisk.js'), ctx);
  return ctx.WCRisk;
}
const R = load();
const GROUP = { 11393: 324, 587: 25, 670: 29, 648: 28, 17480: 463, 11176: 831 };   // assault frigate, frigate, capsule, hauler, barge, interceptor
const group = (t) => GROUP[t] || 0;
const NOW = Date.parse('2026-12-01T12:00:00Z'), ME = 2123000001;
let kid = 1;
function km(daysAgo, attackers, victim, zkb) {
  return { killmail_id: kid++, killmail_time: new Date(NOW - daysAgo * 864e5).toISOString(), solar_system_id: 30000142,
    attackers, victim, zkb: Object.assign({ labels: ['loc:lowsec'] }, zkb || {}) };
}
const me = (ship, extra) => Object.assign({ character_id: ME, ship_type_id: ship, damage_done: 600, final_blow: false }, extra || {});
const other = (i, dmg) => ({ character_id: 2123000100 + i, ship_type_id: 587, damage_done: dmg || 200 });

test('signs: kills and losses, small fights, solo, blobs, damage share, hunters, what they lose, idle days', () => {
  const kms = [
    km(1, [me(11176, { final_blow: true, damage_done: 1000 })], { character_id: 9001, ship_type_id: 587 }, { solo: true }),
    km(2, [me(11176, { damage_done: 500 }), other(1, 500)], { character_id: 9002, ship_type_id: 587 }),
    km(3, [me(587)].concat(Array.from({ length: 29 }, (_, i) => other(i))), { character_id: 9003, ship_type_id: 587 }, { labels: ['loc:nullsec'] }),
    km(4, [other(1, 1000)], { character_id: ME, ship_type_id: 670 }),
    km(5, [other(2, 1000)], { character_id: ME, ship_type_id: 648 }, { solo: true }),
    km(5, [other(3, 1000)], { character_id: 9004, ship_type_id: 587 }, { npc: true })   // NPC killmails never count
  ];
  const older = km(40, [other(4, 1000)], { character_id: ME, ship_type_id: 17480 });
  const st = { months: { 202610: { shipsDestroyed: 30, shipsLost: 10, iskDestroyed: 3e9, iskLost: 1e9 }, 202611: { shipsDestroyed: 5, shipsLost: 5, iskDestroyed: 1e9, iskLost: 1e9 } },
    info: { birthday: '2016-12-01T12:00:00Z' } };
  const f = R.signs(ME, kms, [kms[3], older], st, NOW, { group });
  assert.deepStrictEqual([f.n, f.k, f.l, f.sk, f.sl, f.solo, f.soloL], [5, 3, 2, 2, 2, 1, 1]);
  assert.strictEqual(f.days, 5);
  assert.strictEqual(f.idle, 1);
  assert.ok(Math.abs(f.blob - 1 / 3) < 1e-9, 'one kill of three with 25+ attackers');
  assert.ok(Math.abs(f.fb - 1 / 3) < 1e-9);
  assert.ok(Math.abs(f.hunt - 2 / 3) < 1e-9, 'two kills in an interceptor');
  assert.ok(Math.abs(f.gang - 11) < 1e-9, "1, 2 and 30 attackers");
  assert.strictEqual(f.lossN, 3, 'losses from the page and the older loss page, each once');
  assert.ok(Math.abs(f.pod - 1 / 3) < 1e-9 && Math.abs(f.pve - 2 / 3) < 1e-9, 'a pod, a hauler and a mining barge');
  assert.ok(Math.abs(f.lo - 4 / 5) < 1e-9 && Math.abs(f.ns - 1 / 5) < 1e-9);
  assert.deepStrictEqual([f.kd, f.kl], [35, 15], 'every month in the app');
  assert.ok(Math.abs(f.iskEff - 4 / 6) < 1e-9);
  assert.ok(Math.abs(f.age - 10) < 0.01);
  const cut = R.signs(ME, kms, [], st, NOW, { group, before: '202611' });
  assert.deepStrictEqual([cut.kd, cut.kl], [30, 10], 'only months before the cutoff in the research');
});

test('signs keep the newest 200 killmails; every input is a finite number, also with no data', () => {
  const many = Array.from({ length: 260 }, (_, i) => km(i / 10, [me(587)], { character_id: 9100 + i, ship_type_id: 587 }));
  const f = R.signs(ME, many.slice().reverse(), [], {}, NOW, { group });
  assert.strictEqual(f.n, 200);
  assert.strictEqual(f.idle, 0);
  const empty = R.signs(ME, [], [], {}, NOW, { group });
  assert.strictEqual(empty.n, 0);
  for (const k of Object.keys(R.FEATS)) {
    assert.ok(Number.isFinite(R.FEATS[k](f)), k + ' with data');
    assert.ok(Number.isFinite(R.FEATS[k](empty)), k + ' with no data');
  }
});

test('predict: standardised inputs into log-odds', () => {
  const model = { names: ['kShare'], mu: [0], sd: [1], b: [0, 1] };
  const even = R.signs(ME, [], [], {}, NOW, { group });
  assert.ok(Math.abs(R.predict(even, model) - 0.5) < 1e-9, 'no kills, no losses: even odds');
  const f = Object.assign({}, even, { k: 8, l: 0 });
  assert.ok(Math.abs(R.predict(f, model) - 0.9) < 1e-9, '(8+1)/(8+0+2) = 0.9');
});

test('fights: records of one side in one system under 30 minutes apart; trades and pods', () => {
  const at = (min, sys, attackers, victim) => ({ killmail_id: kid++, killmail_time: new Date(NOW - 864e5 + min * 6e4).toISOString(), solar_system_id: sys, attackers, victim, zkb: {} });
  const foe = { character_id: 9001, ship_type_id: 587 };
  const kms = [
    at(0, 1, [me(587)], foe), at(20, 1, [me(587)], foe), at(45, 1, [other(1)], { character_id: ME, ship_type_id: 587 }),   // one fight: two kills, then the ship is lost
    at(46, 1, [other(1)], { character_id: ME, ship_type_id: 670 }),      // and the pod
    at(50, 2, [me(587)], foe),                                          // another system
    at(120, 1, [me(587)], foe),                                         // over 30 minutes later
    at(300, 1, [other(1)], { character_id: ME, ship_type_id: 670 }),     // a pod alone
    at(400, 1, [other(1)], { character_id: ME, ship_type_id: 587 })      // a loss
  ];
  const side = (k) => (k.victim.character_id === ME ? -1 : 1), F = R.fights(kms, side);
  assert.deepStrictEqual(Array.from(F, (f) => [f.sys, f.kills.length, f.losses.length]), [[1, 2, 2], [2, 1, 0], [1, 1, 0], [1, 0, 1], [1, 0, 1]]);
  const f = R.signs(ME, kms, [], {}, NOW, { group });
  assert.deepStrictEqual([f.fw, f.fx, f.fl], [2, 1, 1], 'won, traded, lost; a pod alone is no fight');
  // 80 killmails of one small brawl are one fight, so a long brawl does not decide the estimate
  const brawl = Array.from({ length: 80 }, (_, i) => at(i / 4, 3, [me(587), other(1)], foe));
  assert.strictEqual(R.signs(ME, brawl, [], {}, NOW, { group }).fw, 1);
});

test('kills against losses count the last six months only', () => {
  const st = { months: { 202501: { shipsDestroyed: 9000, shipsLost: 1 }, 202606: { shipsDestroyed: 50 }, 202607: { shipsDestroyed: 7, shipsLost: 3 }, 202612: { shipsDestroyed: 1, shipsLost: 1 } } };
  const f = R.signs(ME, [], [], st, NOW, { group });
  assert.deepStrictEqual([f.hk, f.hl], [8, 4], 'July to December');
});

// a pilot with `w` small fights won and `l` lost, an hour or more apart, the newest `ago` days back, and kd/kl this year
function pilot(w, l, ago, kd, kl) {
  const kms = [];
  for (let i = 0; i < w; i++) kms.push(km(ago + i / 10, [me(587), other(1)], { character_id: 9200 + i, ship_type_id: 587 }));
  for (let i = 0; i < l; i++) kms.push(km(ago + (w + i) / 10, [other(2), other(3)], { character_id: ME, ship_type_id: 587 }));
  return { kms, st: { months: { 202611: { shipsDestroyed: kd, shipsLost: kl } } } };
}

test('assess with the shipped model: levels follow the small-fight record, reliability follows data and idle days', () => {
  assert.ok(R.MODEL && R.MODEL.names.every((k) => typeof R.FEATS[k] === 'function'), 'model inputs exist');
  assert.strictEqual(R.MODEL.b.length, R.MODEL.names.length + 1);
  const few = pilot(4, 1, 1, 10, 2);
  assert.deepStrictEqual(Array.from(R.LEVELS), [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95], 'ten levels, finer at the top');
  const ace = pilot(140, 10, 1, 3000, 300), A = R.assess(ME, ace.kms, [], ace.st, NOW, { group });
  assert.ok(A.p >= 0.85 && A.p < 1);
  assert.ok(A.level >= 8, 'a pilot who wins 14 of 15 small fights is near the top');
  assert.strictEqual(A.band, Math.ceil(A.level / 2));
  assert.strictEqual(A.rel, 'high');
  assert.strictEqual(A.err, R.ERR.high);
  assert.deepStrictEqual([A.n, A.w, A.x, A.lo], [150, 140, 0, 10]);
  assert.ok(A.estimate);
  assert.ok(A.why.length && A.why[0].k === 'sgFight' && A.why[0].up, 'the small-fight record moved it most');
  const prey = pilot(3, 27, 2, 40, 400), B = R.assess(ME, prey.kms, [], prey.st, NOW, { group });
  assert.ok(B.level <= 2 && B.band === 1, 'a pilot who loses most small fights is at the bottom');
  assert.strictEqual(B.rel, 'med', '30 small fights');
  assert.ok(B.why.every((x) => !x.up));
  const mid = pilot(12, 8, 3, 500, 400), M = R.assess(ME, mid.kms, [], mid.st, NOW, { group });
  assert.ok(M.level >= 4 && M.level <= 7, 'a middling record lands in the middle');
  assert.ok(B.p < M.p && M.p < A.p && B.level < M.level && M.level < A.level);
  // the level follows the percent shown: every cut point maps to the level above it
  const lv = (p) => { const m = { names: ['kShare'], mu: [0], sd: [1], b: [Math.log(p / (1 - p)), 0] }; return R.assess(ME, few.kms, [], few.st, NOW, { group, model: m }); };
  R.LEVELS.forEach((c, i) => { assert.strictEqual(lv(c).level, i + 2, c + ' starts level ' + (i + 2)); assert.strictEqual(lv(c - 0.006).level, i + 1, 'one percent below stays under'); });
  const away = pilot(140, 10, 45, 3000, 300);
  assert.strictEqual(R.assess(ME, away.kms, [], away.st, NOW, { group }).rel, 'low', 'idle over 30 days');
  assert.strictEqual(R.assess(ME, few.kms, [], few.st, NOW, { group }).rel, 'low', 'under 10 small fights');
  assert.strictEqual(R.assess(ME, [], [], {}, NOW, { group }), null, 'no killmails, no estimate');
});

test('assess counts only fights of 9 attackers or fewer as small, and the loss page adds no fights', () => {
  const blob = Array.from({ length: 30 }, (_, i) => km(1 + i / 10, [me(587)].concat(Array.from({ length: 29 }, (_, j) => other(j))), { character_id: 9300 + i, ship_type_id: 587 }));
  const f = R.signs(ME, blob, [], {}, NOW, { group });
  assert.deepStrictEqual([f.k, f.sk, f.fw], [30, 0, 0], 'blob kills are not small fights');
  assert.strictEqual(R.reliability(f), 'low', '30 killmails of big battles say little about small fights');
  const lone = pilot(0, 0, 1, 0, 0), lossPage = pilot(0, 20, 1, 0, 0).kms;
  const g = R.signs(ME, lone.kms.concat(blob.slice(0, 5)), lossPage, {}, NOW, { group });
  assert.deepStrictEqual([g.n, g.l, g.lossN], [5, 0, 20], 'loss page feeds what they lose, not the record');
});

test('rules only: no character names or id lists in the module, and it ships with the analysis', () => {
  const src = read('app/oprisk.js');
  assert.ok(!/\b9\d{7}\b|\b21\d{8}\b/.test(src), 'no character ids');
  assert.ok(webFiles().includes('app/oprisk.js'), 'on the desktop list');
  assert.match(read('.github/workflows/build.yml'), /- 'app\/oprisk\.js'/);
  assert.match(read('.github/workflows/pages.yml'), /'app\/oprisk\.js'/, 'lazy content tag on the web');
  assert.match(read('app/map.js'), /loadScript\('app\/oprisk\.js'\)/);
});
