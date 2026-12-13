// 3D fight replay (app/pvp3d.js): which weapon draws as what, where ships stand, distances from the anchor.
const test = require('node:test');
const assert = require('node:assert');
const D = require('../app/pvp3d.js');

test('weapon names from logs in several languages pick the right effect', () => {
  assert.strictEqual(D.weaponKind('Scourge Rage Heavy Assault Missile'), 'missile');
  assert.strictEqual(D.weaponKind('스커지 레이지 헤비 어썰트 미사일'), 'missile');
  assert.strictEqual(D.weaponKind('중형 침투 포드 런처'), 'missile');
  assert.strictEqual(D.weaponKind('메가 펄스 레이저 II'), 'laser');
  assert.strictEqual(D.weaponKind('Mega Pulse Laser II*'), 'laser');
  assert.strictEqual(D.weaponKind('제국 해군 프라이토르'), 'drone');
  assert.strictEqual(D.weaponKind('Warrior II'), 'drone');
  assert.strictEqual(D.weaponKind('소형 플라즈마 스마트폭탄 II'), 'bomb');
  assert.strictEqual(D.weaponKind('425mm Railgun II'), 'turret');
  assert.strictEqual(D.weaponKind(''), 'turret');
});

const gate = { id: 50000001, name: 'Stargate (Jita)', kind: 'stargates', pos: [1e9, 0, 0] };
const far = { id: 50000002, name: 'Stargate (Perimeter)', kind: 'stargates', pos: [-5e10, 0, 0] };
const km = (id, t, s, c, ship, pos, a) => ({ id, t, s, isk: 1e8, v: { c, ship, pos }, a: a || [] });

test('wrecks stand at killmail coordinates, measured from the nearest anchor', () => {
  const sc = D.scene({ start: 0, end: 60000, anchors: [far, gate],
    kms: [km(1, 10000, 1, 11, 587, [1e9 + 11000, 0, 0]), km(2, 20000, 0, 12, 24690, [1e9, 0, 5000]), km(3, 21000, 0, 12, 670, [1e9, 0, 5000])],
    pilots: [{ c: 13, side: 0, ship: 24690 }, { c: 14, side: 1, ship: 0, shipName: 'Rifter' }] });
  assert.strictEqual(sc.anchor.name, 'Stargate (Jita)');
  const real = sc.actors.filter((x) => x.real);
  assert.strictEqual(real.length, 2);   // the pod is no ship of its own
  assert.deepStrictEqual(sc.actors.find((x) => x.c === 11).p, [11, 0, -0]);
  const k1 = sc.kills.find((k) => k.id === 1), k2 = sc.kills.find((k) => k.id === 2), pod = sc.kills.find((k) => k.id === 3);
  assert.ok(Math.abs(k1.km - 11) < 1e-9 && Math.abs(k2.km - 5) < 1e-9);
  assert.ok(pod.pod && pod.actor && pod.actor.c === 12);
  assert.strictEqual(sc.staged, 2);
  const s13 = sc.actors.find((x) => x.c === 13);
  assert.ok(!s13.real && s13.p.every(isFinite));
});

test('log fire becomes one volley per shooter, target, weapon and second; misses kept as misses', () => {
  const sc = D.scene({ start: 0, end: 60000, anchors: [gate],
    kms: [km(1, 30000, 1, 21, 587, [1e9 + 3000, 0, 0])], pilots: [{ c: 20, side: 0, ship: 24690 }],
    fire: [{ t: 1000, from: 20, to: 21, w: 'Mega Pulse Laser II' }, { t: 1400, from: 20, to: 21, w: 'Mega Pulse Laser II' },
      { t: 2500, from: 20, to: 21, w: 'Warrior II', hit: false }, { t: 3000, from: 99, to: 21, w: 'x' }] });
  assert.strictEqual(sc.shots.length, 2);
  assert.strictEqual(sc.shots[0].kind, 'laser');
  assert.strictEqual(sc.shots[0].n, 2);
  assert.strictEqual(sc.shots[1].kind, 'drone');
  assert.strictEqual(sc.shots[1].hit, false);
});

test('a kill no log saw still gets its attackers shooting before it', () => {
  const sc = D.scene({ start: 0, end: 60000, anchors: [],
    kms: [km(1, 30000, 1, 31, 587, [0, 0, 0], [{ c: 30, ship: 24690 }])], pilots: [{ c: 30, side: 0, ship: 24690 }] });
  assert.ok(sc.shots.length >= 1);
  assert.ok(sc.shots.every((x) => x.from.c === 30 && x.to.c === 31 && x.t < 30000));
  assert.strictEqual(sc.anchor, null);
});

test('no positions at all: both sides staged apart, nothing breaks', () => {
  const sc = D.scene({ start: 0, end: 1000, kms: [km(1, 500, 1, 41, 587, null)], pilots: [{ c: 40, side: 0, ship: 1 }] });
  assert.strictEqual(sc.staged, 2);
  const a = sc.actors.find((x) => x.c === 40).p, b = sc.actors.find((x) => x.c === 41).p;
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 5);
  assert.strictEqual(sc.kills[0].km, null);
});
