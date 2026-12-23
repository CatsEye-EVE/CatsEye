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

test('ships move: a wreck ends exactly at its killmail spot, a staged ship orbits while it fights and holds still between, a late one warps in', () => {
  const sc = D.scene({ start: 0, end: 600000, anchors: [gate],
    kms: [km(1, 300000, 1, 51, 587, [1e9 + 8000, 0, 0])],
    pilots: [{ c: 50, side: 0, ship: 24690 }, { c: 52, side: 0, ship: 24690 }],
    fire: [{ t: 20000, from: 50, to: 51, w: 'Mega Pulse Laser II' }, { t: 290000, from: 50, to: 51, w: 'Mega Pulse Laser II' },
      { t: 280000, from: 52, to: 51, w: 'Scourge Heavy Missile' }],
    hull: (id) => (id === 24690 ? 'bs' : 'frig') });
  const v = sc.actors.find((x) => x.c === 51), s50 = sc.actors.find((x) => x.c === 50), s52 = sc.actors.find((x) => x.c === 52);
  assert.deepStrictEqual(D.posAt(sc, v, 300000), v.at);
  assert.deepStrictEqual(D.posAt(sc, v, 400000), v.at);
  const before = D.posAt(sc, v, 280000);
  assert.ok(before && Math.hypot(before[0] - v.at[0], before[1] - v.at[1], before[2] - v.at[2]) > 0.01);
  assert.strictEqual(s50.h, 'bs'); assert.strictEqual(v.h, 'frig');
  assert.strictEqual(s50.wk, 'laser'); assert.strictEqual(s52.wk, 'missile');
  const a1 = D.posAt(sc, s50, 100000), a2 = D.posAt(sc, s50, 160000);
  assert.ok(a1 && a2 && Math.hypot(a1[0] - a2[0], a1[1] - a2[1], a1[2] - a2[2]) < 1e-9);   // nothing fired between: it holds still
  const b1 = D.posAt(sc, s50, 276000), b2 = D.posAt(sc, s50, 299000);
  assert.ok(b1 && b2 && Math.hypot(b1[0] - b2[0], b1[1] - b2[1], b1[2] - b2[2]) > 0.3);   // firing again: it moves
  const d = Math.hypot(a1[0] - v.at[0], a1[1] - v.at[1], a1[2] - v.at[2]);
  assert.ok(Math.abs(d - s50.range) < 0.01);   // at its weapon range from the target
  assert.ok(s52.tIn > 0 && D.posAt(sc, s52, 0) === null && D.posAt(sc, s52, 285000));   // first seen late: warps in
});

test('tackle and neuts become tethers, one per pair and kind while they keep going', () => {
  const sc = D.scene({ start: 0, end: 60000, anchors: [],
    kms: [km(1, 50000, 1, 61, 587, null)], pilots: [{ c: 60, side: 0, ship: 1 }],
    ewar: [{ t: 1000, from: 60, to: 61, fx: 'scram' }, { t: 6000, from: 60, to: 61, fx: 'point' }, { t: 2000, from: 60, to: 61, fx: 'neut' },
      { t: 3000, from: 60, to: 61, fx: 'nos' }, { t: 9000, from: 99, to: 61, fx: 'jam' }] });
  assert.strictEqual(sc.ties.length, 2);
  assert.deepStrictEqual(sc.ties.map((x) => x.fx).sort(), ['neut', 'scram']);
  assert.strictEqual(sc.ties.find((x) => x.fx === 'scram').end, 6000);
});

test('hull classes from ship group names', () => {
  assert.strictEqual(D.hullClass('Heavy Assault Cruiser'), 'cruiser');
  assert.strictEqual(D.hullClass('Attack Battlecruiser'), 'bc');
  assert.strictEqual(D.hullClass('Interdictor'), 'dest');
  assert.strictEqual(D.hullClass('Heavy Interdiction Cruiser'), 'cruiser');
  assert.strictEqual(D.hullClass('Stealth Bomber'), 'frig');
  assert.strictEqual(D.hullClass('Lancer Dreadnought'), 'cap');
  assert.strictEqual(D.hullClass('Titan'), 'titan');
  assert.strictEqual(D.hullClass('Capsule'), 'pod');
});

test('the viewer keeps the camera: a top view button, no spin of its own, and a drag or wheel turns the auto camera off', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'pvp3d.js'), 'utf8');
  assert.match(src, /data-k="top"/);
  assert.match(src, /b\.dataset\.k === 'top'\) \{ cam\.top = !cam\.top; cam\.auto = false;/);
  assert.ok(!/yr = 0\.000/.test(src), 'the auto camera does not keep turning');
  assert.ok(!/cam\.yaw \+= dt \* 0\.00005/.test(src), 'a still camera does not drift');
  assert.match(src, /function hand\(\) \{ cam\.auto = false;/);
});

test('the label beside a ship that blows up carries what it cost', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'pvp3d.js'), 'utf8');
  assert.match(src, /\(k\.isk \? ' −' \+ a\.isk\(k\.isk\)\.replace\(\/ ISK\$\/, ''\) : ''\)/);
});

test('a real hull picks the sheet cell for the side the camera sees', () => {
  const ix = { yaw: 24, pitch: [-60, -30, 0, 30, 60] };
  const f = [1, 0, 0], u = [0, 1, 0], r = [0, 0, -1];   // r = u × f, as drawShip builds it
  assert.deepStrictEqual(D.sheetCell(ix, f, f, r, u), { col: 0, row: 2, up: 'u' });          // nose on
  assert.deepStrictEqual(D.sheetCell(ix, r, f, r, u), { col: 6, row: 2, up: 'u' });          // its right side
  assert.deepStrictEqual(D.sheetCell(ix, [-1, 0, 0], f, r, u), { col: 12, row: 2, up: 'u' }); // from behind
  assert.deepStrictEqual(D.sheetCell(ix, [0, 0, 1], f, r, u), { col: 18, row: 2, up: 'u' });  // its left side
  assert.deepStrictEqual(D.sheetCell(ix, u, f, r, u), { col: 0, row: 5, up: 'f' });           // straight down on it
  assert.deepStrictEqual(D.sheetCell(ix, [0, -1, 0], f, r, u), { col: 1, row: 5, up: 'f' });  // from below
  const a = 40 * Math.PI / 180;
  assert.deepStrictEqual(D.sheetCell(ix, [Math.cos(a), Math.sin(a), 0], f, r, u), { col: 0, row: 3, up: 'u' });   // 40° up: the 30° row
});

test('classic sheets stay opt-in and fall back to the official render', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'pvp3d.js'), 'utf8');
  assert.match(src, /'https:\/\/catseye-eve\.github\.io\/CatsEye\/ships\/'/);
  assert.match(src, /img\.crossOrigin = 'anonymous'/);
  assert.match(src, /if \(D >= 14\) \{/);
  assert.doesNotMatch(src, /tacticalHull|renderHull|DETAIL\.indy|arrowhead/);
  assert.match(src, /g\.drawImage\(pic, -d \/ 2, -d \/ 2, d, d\)/);
  assert.match(src, /if \(classic\) loadSheets/);
});

test('3.15.6 feedback: play again after moving the camera, quiet stretches go fast, Alpha shown, no explaining notes', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'pvp3d.js'), 'utf8');
  assert.match(src, /class="r3-resume" data-k="resume" hidden/);
  assert.match(src, /resumeBtn\.hidden = playing && \(teams \|\| cam\.auto \|\| cam\.top\)/);
  assert.match(src, /function quiet\(t\)/, 'idle time between events is sped up');
  assert.match(src, /class="tab-alpha" title="' \+ a\.esc\(a\.t\('r3\.alphaT'\)\)/);
  ['r3.posNote', 'r3.posAll', 'r3.hint', 'r3.staged', 'r3.real'].forEach((k) => assert.ok(!src.includes("'" + k + "'"), k));
  assert.match(src, /filter = 'brightness\(1\.55\) contrast\(1\.3\)/, 'hulls drawn brighter and with more contrast');
  assert.doesNotMatch(src, /metaCol\(|META_COL/, 'no painted grade triangles');
});


const Report = require('../app/pvpreport');
const turn = () => new Promise(resolve => setImmediate(resolve));

test('one exact CCP render per verified ship type, including large fleets and repeated deaths', async () => {
  const ids = [22470, 11985, 23913, 19722, 11567];
  const seen = [];
  const batch = D.loadRenders([...Array.from({ length: 500 }, (_, i) => ids[i % 5]),
    0, 1, -1, 2.5, NaN, null, '22470', 99999999], {
    isShip: id => ids.includes(id),
    loadImage: async path => { seen.push(path); return { path, naturalWidth: 256, naturalHeight: 256 }; }
  }, () => {});
  await turn();
  assert.deepStrictEqual(seen, ids.map(id => 'types/' + id + '/render?size=256'));
  for (const id of ids) assert.strictEqual(batch.images.get(id).path, 'types/' + id + '/render?size=256');
  batch.close();
  assert.strictEqual(batch.images.size, 0);
});

test('closing cancels the six active loads and the queue, failure retries on reopen', async () => {
  const pending = [];
  let wakes = 0;
  class Loader {
    set src(path) { this.path = path; pending.push(this); }
    removeAttribute(key) { if (key === 'src') this.path = null; }
  }
  const api = { isShip: () => true, loadImage: (path, _, signal) => Report.loadImage(path, Loader, signal) };
  const ids = [22470, 11985, 23913, 19722, 11567, 587, 588, 589, 590];
  const batch = D.loadRenders(ids, api, () => wakes++);
  assert.strictEqual(pending.length, 6);
  pending[0].onerror();
  pending[1].onload(); // invalid dimensions
  await turn();
  assert.strictEqual(batch.images.size, 0);
  assert.strictEqual(pending.length, 8);
  batch.close();
  await turn();
  assert.strictEqual(wakes, 0);
  assert.strictEqual(pending.length, 8);
  assert.ok(pending.slice(2).every(im => !im.path && !im.onload && !im.onerror));
  const fresh = D.loadRenders([22470], api, () => wakes++);
  const im = pending.at(-1);
  assert.strictEqual(im.path, 'https://images.evetech.net/types/22470/render?size=256');
  im.naturalWidth = im.naturalHeight = 256;
  im.onload();
  await turn();
  assert.strictEqual(fresh.images.get(22470), im);
  assert.strictEqual(wakes, 1);
  fresh.close();
});

test('teams keep separate corners and shapes on renders, fallback dots and dimmed wrecks', () => {
  for (const side of [0, 1]) for (const dead of [false,true]) for (const size of [12,22,36,76,256]) {
    const calls = [];
    const g = new Proxy({shadowBlur:0}, {get(obj,k) {
      return obj[k] ?? ((...args)=>calls.push([k,...args]));
    }});
    const fallback = size === 22;
    D.teamFrame(g,side,size,fallback,dead,size===12);
    assert.ok(calls.some(c=>c[0]===(fallback?'arc':'rect')));
    assert.equal(g.strokeStyle,D.SIDE[side]);
    assert.ok(g.lineWidth>=2);
    assert.equal(g.globalAlpha,dead ? 0.56 : 1);
    assert.equal(g.shadowBlur,dead || size === 12 ? 0 : 7);
    calls.length=0;
    D.teamBadge(g,side,size,dead);
    assert.ok(calls.some(c=>c[0]===(side?'rect':'arc')));
    assert.equal(calls.find(c=>c[0]==='fillText')[1],side?'B':'A');
    assert.equal(Math.sign(calls.find(c=>c[0]==='translate')[1]),side?1:-1);
    assert.equal(calls.at(-1)[0],'restore');
  }
});

// the A ↔ B battlefield: units of one side and one hull class, packed tight, in lines that face each other
const fleet = (counts) => {
  const BRK = { 17715: 'cruiser', 11987: 'cruiser', 22456: 'destroyer', 11198: 'frigate', 17738: 'battleship', 19722: 'dreadnought', 670: 'capsule' };
  const pilots = [];
  let c = 500;
  [0, 1].forEach((side) => Object.entries(counts).forEach(([ship, n]) => { for (let i = 0; i < n; i++) pilots.push({ c: c++, side, ship: +ship }); }));
  const sc = D.scene({ start: 0, end: 600000, anchors: [], kms: [], pilots });
  return { sc, brk: (id) => BRK[id] || '' };
};
test('battlefield packs each side into tight units by hull class, A on the left and B on the right', () => {
  const { sc, brk } = fleet({ 17715: 31, 11987: 6, 22456: 5, 11198: 7, 17738: 9, 19722: 2, 670: 3 });
  const fd = D.formation(sc, brk);
  assert.strictEqual(fd.units.reduce((n, u) => n + u.members.length, 0), sc.actors.length);
  const shipsOf = (u) => u.members.map((x) => x.f.home);
  for (const u of fd.units) {
    assert.ok(u.members.length <= 14, 'a unit stays small');
    assert.ok(u.members.every((x) => x.side === u.side && x.band === u.band && x.f.u === u));
    for (const h of shipsOf(u)) assert.ok(u.side ? h[0] > 0 : h[0] < 0, 'A left of the centre line, B right of it');
    // packed: every ship has a unit-mate within about one ship's room, and no two sit on top of each other
    if (u.members.length > 1) for (const h of shipsOf(u)) {
      const near = Math.min(...shipsOf(u).filter((o) => o !== h).map((o) => Math.hypot(o[0] - h[0], o[1] - h[1], o[2] - h[2])));
      assert.ok(near <= u.s * 1.6, 'tight: ' + u.band + ' ' + near);
      assert.ok(near >= u.s * 0.3, 'not stacked: ' + u.band + ' ' + near);
    }
  }
  // units of one side never share ground
  for (const p of fd.units) for (const q of fd.units) {
    if (p === q || p.side !== q.side) continue;
    const apartX = Math.abs(p.c[0] - q.c[0]) >= (p.dep + q.dep) / 2, apartZ = Math.abs(p.c[2] - q.c[2]) >= (p.w + q.w) / 2;
    assert.ok(apartX || apartZ, p.band + ' / ' + q.band);
  }
  for (const side of [0, 1]) {
    const mine = fd.units.filter((u) => u.side === side), at = (band) => mine.filter((u) => u.band === band);
    const front = Math.min(...mine.filter((u) => u.rank === 0).map((u) => Math.abs(u.c[0])));
    const line = Math.max(...mine.filter((u) => typeof u.rank === 'number' && u.rank <= 2).map((u) => Math.abs(u.c[2]) + u.w / 2));
    for (const u of at('dreadnought')) assert.ok(Math.abs(u.c[0]) > front, 'capitals stand behind the line');
    for (const u of at('capsule')) assert.ok(Math.abs(u.c[0]) > front, 'pods at the rear');
    for (const u of at('frigate').concat(at('destroyer'))) assert.ok(Math.abs(u.c[2]) - u.w / 2 > line, 'small hulls ride on the wings');
  }
  // the same report draws the same field; a phone gets a narrower one
  const again = D.formation(sc, brk);
  assert.deepStrictEqual(sc.actors.map((x) => x.f.home), again.units.flatMap((u) => u.members).sort((l, r) => sc.actors.indexOf(l) - sc.actors.indexOf(r)).map((x) => x.f.home));
  assert.ok(D.formation(sc, brk, true).ext.x < D.formation(sc, brk).ext.x);
});
test('a frigate gang makes its own line and a fleet seen in no log still has a front line', () => {
  const { sc, brk } = fleet({ 11198: 12, 17715: 0 });
  const fd = D.formation(sc, brk);
  assert.ok(fd.units.every((u) => u.rank === 0));
  const big = fleet({ 17715: 20 }), fd2 = D.formation(big.sc, big.brk);
  assert.ok(fd2.units.every((u) => u.rank === 0), 'pilots with no weapon seen fight in front');
});
test('units close in once their ships fight, wrecks stay where they died, late ships warp in from behind', () => {
  const at = [{ c: 41, ship: 17715, w: 2929, d: 900 }];
  const sc = D.scene({ start: 0, end: 600000, anchors: [], fire: [{ t: 200000, from: 41, to: 42, w: '720mm Howitzer Artillery II' }],
    pilots: [{ c: 41, side: 0, ship: 17715 }, { c: 43, side: 0, ship: 17715 }, { c: 44, side: 1, ship: 17738 }],
    kms: [km(9, 300000, 1, 42, 17715, [0, 0, 0], at)] });
  const fd = D.formation(sc, () => 'cruiser');
  const a = sc.actors.find((x) => x.c === 41), dead = sc.actors.find((x) => x.c === 42);
  const x0 = D.fieldPos(fd, sc, a, sc.t0)[0], x1 = D.fieldPos(fd, sc, a, 230000)[0];
  assert.ok(x0 < 0 && x1 > x0, 'A moves right, toward B');
  const d1 = D.fieldPos(fd, sc, dead, sc.t0)[0], d2 = D.fieldPos(fd, sc, dead, 300000), d3 = D.fieldPos(fd, sc, dead, sc.t1);
  assert.ok(d1 > 0 && d2[0] < d1, 'B moves left, toward A');
  assert.strictEqual(d3[0], d2[0]);
  assert.strictEqual(d3[2], d2[2]);
  assert.ok(d3[1] < d2[1], 'the wreck drifts down where it died');
  const late = sc.actors.find((x) => x.tIn);
  if (late) {
    assert.strictEqual(D.fieldPos(fd, sc, late, late.tIn - sc.warp - 1), null);
    const far = D.fieldPos(fd, sc, late, late.tIn - sc.warp / 2), there = D.fieldPos(fd, sc, late, late.tIn);
    assert.ok(Math.abs(far[0]) > Math.abs(there[0]), 'warps in from behind its own side');
  }
  assert.ok(D.fieldPos(fd, sc, a, 100000, 0).every(isFinite));
});
test('the battlefield view: its own camera, hulls without their black squares, unit banners', () => {
  const src = require('./helpers').read('app/pvp3d.js');
  assert.match(src, /function proj\(p\) \{ return teams \? slots\.get\(p\) : spot\.get\(p\) \|\| projC\(toCam\(p\)\); \}/);
  assert.match(src, /var q = x\._b && fproj\(x\._b\)/);
  assert.match(src, /g\.globalCompositeOperation = 'screen'/);
  // banners name the ship types with CCP's picture of each, not the hull class
  // a unit banner names its ships: "Ferox ×3" while all fly, "Ferox 1/3" once two are down
  // counted against the ships of that type that have shown up so far, so one not there yet is not taken for lost
  assert.match(src, /var c = fl\.by\[t\[0\]\] \|\| 0, m = fl\.seen\[t\[0\]\];/);
  assert.match(src, /var tail = m < 2 \? '' : c === m \? ' ×' \+ c : ' ' \+ c \+ '\/' \+ m;/);
  assert.match(src, /text: typeName\(t\[0\], u\) \+ tail/);
  assert.match(src, /pic = renders\.images\.get\(r\.id\)/);
  assert.doesNotMatch(src, /a\.t\('rp\.hc\.' \+ u\.band\)/);
  assert.match(src, /teamPip\(g, item\.x\.side === 1 \? 1 : 0/);
  // CCP's hull models (the site's sprite sheets) on the battlefield, most common types first, CCP's render otherwise
  assert.match(src, /loadSheets\(Object\.keys\(fieldCount\)[\s\S]{0,200}fieldSheets,[\s\S]{0,80}, 12\);/);
  assert.match(src, /var fs = \(classic && images\[x\.ship\]\) \|\| fieldSheets\[x\.ship\];\n\s*if \(fs && fs\.ok && x\._b\) \{/);
  assert.match(src, /drawSheet\(fs, cell, \{ x: 0, y: 0 \}/);
  assert.match(src, /releaseSheets\(fieldSheets\)/);
  assert.doesNotMatch(src, /r3\.estimated'\) \+ ' →'/, 'no range axis over the field');
  const calls = [];
  const g = new Proxy({}, { get(obj, k) { return k in obj ? obj[k] : (...args) => calls.push([k, ...args]); }, set(obj, k, v) { obj[k] = v; return true; } });
  D.teamPip(g, 0, 20, false); assert.ok(calls.some((c) => c[0] === 'arc'));
  calls.length = 0; D.teamPip(g, 1, 20, false); assert.ok(calls.some((c) => c[0] === 'rect'));
  calls.length = 0; D.teamPip(g, 1, 20, true); assert.strictEqual(calls.length, 0);
});

test('CCP weapon IDs drive the diagram even without translated item names', () => {
  const ids = [3520,3090,209,31866,60479,1877,3244];
  const at = ids.map((w,i)=>({c:100+i,ship:17715,w,d:500}));
  const sc = D.scene({ start:1, end:60000, anchors:[],
    pilots:at.map(x=>({c:x.c,side:0,ship:x.ship})),
    kms:[km(1,30000,1,31,587,[0,0,0],at)] });
  const attackers = at.map(a=>sc.actors.find(x=>x.c===a.c));
  assert.deepEqual(attackers.map(x=>x.role),['laser','turret','missile','drone','drone','missile','']);
  assert.ok(attackers[0].estimate < attackers[1].estimate);
  assert.ok(!sc.shots.some(x=>x.from.c===106));
  assert.ok(sc.shots.every(x=>x.kind===x.from.role));
});

// 4.3.0: CCP's hull meshes on the battlefield. A stand-in frigate (made-up geometry, not CCP's), packed by
// eve-ship-hologram's own packer (pipeline/lib/hologramHull.mjs at 07ce35c), the format the site serves under ships/3d/.
const STANDIN_HULL = 'H4sIAAAAAAACA+2STWsTURiFn+m004IWqatCVr5QyOIm3M5MxslAdu7EQtahi1CHcIskw8zowpJ/0L+gO6FbcSX+BF21LhV12a9Fhab1W1KmEEWLYBcV88C95+Xcy3s25wmwJitxN09jiVpaaaWXlWTmfizRopK0fdvczSQKq1ovun69rl2vVte6pqSXmo7pStSqeFVf/4CvKroaqMr14ao8TiTSVa2164ZhWPPc0K9p3w88T0nSy0xuet1MIs9Vci9Oc7MSZxLVAyVJO80ziVprkqem3e3cGT74YX+5D9gWF+o+YcqxJ53pCXt6xpqYmZq0zsuf32F7/SVb6ztsLy1xq7/H7lCThzzoJPQGHHKVTVZ5xOqIbnANwwABXgFPgRfA80KvADeAr8CXInsP2AX2i/nUfwu8Ad4V81n+ZeA9cABcGtl/BBwDA+BwxP8EfAY+Ah/+wP/2U8aYf4ubTZoLDs5Ck2apROlxoY2AwG7QKFNmDgebWewRnUWwKZ/0+TXwrOjx6Zkr+mz9Jvc8fOuM/3+DNa7Ff82vejXuxMXgO/2pWxAnCQAA';
test('a hull file in eve-ship-hologram\'s format reads as a centred mesh of reach 1', () => {
  const raw = require('node:zlib').gunzipSync(Buffer.from(STANDIN_HULL, 'base64'));
  const h = D.unpackHull(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  assert.strictEqual(h.pos.length, 96 * 3);
  assert.deepStrictEqual(Array.from(h.idx.slice(0, 12)), [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  // the same values eve-ship-hologram's own unpackHull gives, centred and divided by the radius
  [[-0.149971, 0.074994, -0.749883], [0.149965, 0.074994, -0.749883], [0.149965, -0.074988, -0.749883], [-0.124969, -0.024985, -0.624902]]
    .forEach((p, k) => p.forEach((v, a) => assert.ok(Math.abs(h.pos[[0, 1, 2, 50][k] * 3 + a] - v) < 1e-5)));
  let far = 0;
  for (let i = 0; i < h.pos.length; i += 3) {
    far = Math.max(far, Math.hypot(h.pos[i], h.pos[i + 1], h.pos[i + 2]));
    assert.ok(Math.abs(Math.hypot(h.nrm[i], h.nrm[i + 1], h.nrm[i + 2]) - 1) < 1e-6);
  }
  assert.ok(far <= 1 + 1e-6 && far > 0.99, 'reach 1');
  assert.ok(Math.max(...h.idx) < 96);
});
test('the WebGL layer draws through the same camera as the 2D layers, and steps aside without WebGL 2', () => {
  const cam = { c: [1, 2, -3], dist: 57, yaw: 0.3, pitch: 0.6, cy: 420 };
  for (let i = 0; i < 50; i++) {
    const p = [i * 1.3 - 30, (i % 7) - 2, 25 - i], q = D.camProject(cam, 1440, 900, p), m = D.camMatrix(cam, 1440, 900).m;
    const v = [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
    assert.ok(Math.abs((v[0] / v[3] + 1) / 2 * 1440 - q.x) < 1e-3 && Math.abs((1 - v[1] / v[3]) / 2 * 900 - q.y) < 1e-3);
    assert.ok(Math.abs(v[2] / v[3]) <= 1, 'inside the depth range');
  }
  assert.strictEqual(D.hullLayer({ getContext: () => null, addEventListener() {} }), null);
  const src = require('./helpers').read('app/pvp3d.js');
  assert.match(src, /var three = teams && !classic && hl && hl\.size\(\) > 0;/, 'the 3D layer only on the battlefield, once a hull has come, unless classic images are on');
  assert.match(src, /if \(teams && x\._3d\) \{ q\.badgeSize = q\.d;/, 'a hull drawn in 3D is not drawn again as a picture');
  assert.match(src, /sheetBase\(\) \+ '3d\/'/);
  assert.match(src, /hullStop\.abort\(\)/);
  assert.match(src, /hl\.close\(\)/);
});
test('the hull meshes go on the site from the Actions cache and are never committed', () => {
  const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
  const ships = fs.readFileSync(path.join(root, '.github/workflows/ships.yml'), 'utf8');
  const pages = fs.readFileSync(path.join(root, '.github/workflows/pages.yml'), 'utf8');
  assert.match(ships, /cp hulls\/ships\.json ship-3d\/ && cp -r hulls\/hulls ship-3d\//, 'the meshes only, no paint');
  assert.match(ships, /key: hull3d-\$\{\{ steps\.build\.outputs\.client \}\}-07ce35c/);
  assert.match(pages, /restore-keys: hull3d-/);
  assert.match(pages, /cp ship-3d\/ships\.json _site\/ships\/3d\/ && cp -r ship-3d\/hulls _site\/ships\/3d\//);
  // the one job of the site build that commits does so with the coalition list alone, and never sees a hull
  const i = pages.indexOf('\n  coalitions:\n'), j = pages.indexOf('\n  deploy:\n', i), coal = pages.slice(i, j);
  assert.ok(i > 0 && j > i);
  assert.match(coal, /commit -q -m '[^']+' -- data\/coalitions\.json\n/); assert.doesNotMatch(coal, /hull|ship-3d|ship-sheets|git add/);
  assert.doesNotMatch(ships + pages.slice(0, i) + pages.slice(j), /git (add|commit|push)/);
  const tracked = require('child_process').execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' });
  assert.doesNotMatch(tracked, /\.hull$/m, 'no hull file in the repository');
});

// 4.4.0: ship names on the battlefield, logos, the battlefield turns, spread-out ships in the spatial view
test('a unit flies one ship type where there are a few of it; the odd ones of a class share a unit', () => {
  const BRK = { 17715: 'cruiser', 11987: 'cruiser', 11993: 'cruiser', 12003: 'cruiser', 17738: 'battleship' };
  const pilots = [];
  let c = 900;
  const add = (side, ship, n) => { for (let i = 0; i < n; i++) pilots.push({ c: c++, side, ship }); };
  add(0, 17715, 18); add(0, 11987, 3); add(0, 11993, 1); add(0, 12003, 2); add(1, 17738, 4);
  const sc = D.scene({ start: 0, end: 600000, anchors: [], kms: [], pilots });
  const fd = D.formation(sc, (id) => BRK[id] || '');
  assert.strictEqual(fd.units.reduce((n, u) => n + u.members.length, 0), sc.actors.length);
  const mine = (ship) => fd.units.filter((u) => u.members.some((x) => x.ship === ship));
  assert.ok(mine(17715).length === 2 && mine(17715).every((u) => u.types.length === 1 && u.members.length <= 14), '18 of a type: two units of it alone');
  assert.ok(mine(11987).length === 1 && mine(11987)[0].types.length === 1, 'three of a type: a unit of its own');
  const odd = mine(11993)[0];
  assert.strictEqual(odd, mine(12003)[0], 'one and two of a type share a unit');
  assert.deepStrictEqual(odd.types, [[12003, 2], [11993, 1]], 'most first');
  assert.deepStrictEqual(D.typesOf([{ ship: 5 }, { ship: 7 }, { ship: 7 }, { ship: 0 }]), [[7, 2], [0, 1], [5, 1]]);
});

test('pilots carry their alliance, else their corporation, from the killmails', () => {
  const a = [{ c: 21, co: 98000001, al: 99000001, ship: 17715 }, { c: 22, co: 98000002, ship: 17738 }];
  const k = km(7, 30000, 1, 23, 587, null, a);
  k.v.co = 98000003; k.v.al = 99000003;
  const sc = D.scene({ start: 0, end: 60000, anchors: [], kms: [k],
    pilots: [{ c: 21, side: 0, ship: 17715 }, { c: 22, side: 0, ship: 17738 }, { c: 24, side: 0, ship: 17738 }] });
  const by = (c) => sc.actors.find((x) => x.c === c);
  assert.deepStrictEqual([by(21).al, by(21).co], [99000001, 0]);
  assert.deepStrictEqual([by(22).al, by(22).co], [0, 98000002]);
  assert.deepStrictEqual([by(23).al, by(23).co], [99000003, 0], 'the victim');
  assert.deepStrictEqual([by(24).al, by(24).co], [0, 0], 'a pilot on no killmail keeps the letter');
});

test('a ship badge shows its alliance logo in the side\'s circle or square, the letter until the logo comes', () => {
  for (const side of [0, 1]) {
    const calls = [];
    const g = new Proxy({}, { get(obj, k) { return k in obj ? obj[k] : (...args) => calls.push([k, ...args]); }, set(obj, k, v) { obj[k] = v; if (k === 'strokeStyle') calls.push(['stroke=', v]); return true; } });
    const logo = { naturalWidth: 64 };
    D.teamBadge(g, side, 40, false, logo);
    assert.ok(calls.some((c) => c[0] === 'drawImage' && c[1] === logo), 'the logo is drawn');
    assert.ok(calls.some((c) => c[0] === 'clip'), 'inside the badge shape');
    assert.ok(calls.some((c) => c[0] === (side ? 'rect' : 'arc')), 'A round, B square');
    assert.ok(calls.some((c) => c[0] === 'stroke=' && c[1] === D.SIDE[side]), 'ringed in its side colour');
    assert.ok(!calls.some((c) => c[0] === 'fillText'), 'no letter over the logo');
  }
  const src = require('./helpers').read('app/pvp3d.js');
  assert.match(src, /teamBadge\(g, item\.x\.side === 1 \? 1 : 0, q\.badgeSize, !alive\(item\.x\), logoOf\(item\.x\)\)/);
  assert.match(src, /a\.loadImage\(k \+ '\/logo\?size=64', null, logoStop && logoStop\.signal\)/);
  assert.match(src, /sideLogo\[sd\] = im\.src;/, 'the title and score swap A / B for the side\'s logo');
  assert.match(src, /if \(logoStop\) logoStop\.abort\(\);/);
  assert.match(require('./helpers').read('app/map.js'), /groups: \[0, 1\]\.map\(function \(k\) \{ return r\.sides\[k\]\.groups\[0\] \|\| null; \}\)/);
});

test('ships drawn on one another spread out: A left of the middle, B right, a locked ship stays put', () => {
  const pt = (x, y, side, key, keep) => ({ x, y, s: 30, side, key, keep: !!keep });
  const lone = D.spreadOut([pt(0, 0, 0, 'a'), pt(200, 0, 1, 'b')]);
  assert.deepStrictEqual(lone, [null, null], 'pictures apart stay where they are');
  const items = [pt(100, 100, 0, 'a1'), pt(101, 99, 1, 'b1'), pt(99, 101, 0, 'a2'), pt(100, 102, 1, 'b2'), pt(102, 100, 0, 'a3')];
  const out = D.spreadOut(items), at = items.map((p, i) => [p.x + out[i][0], p.y + out[i][1]]);
  items.forEach((p, i) => assert.ok(p.side ? at[i][0] > 100 : at[i][0] < 100, p.key + ' on its side'));
  for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) assert.ok(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]) >= 30, 'no picture covers another');
  assert.deepStrictEqual(D.spreadOut(items.slice().reverse()).reverse(), out, 'the same ships give the same picture');
  // two crowds near each other: spread, they would land on one another, so they become one picture
  const crowd = [];
  for (let i = 0; i < 9; i++) crowd.push(pt(100 + (i % 3), 100 + i, i % 2, 'l' + i), pt(175 + (i % 3), 100 + i, i % 2, 'r' + i));
  const co = D.spreadOut(crowd), cat = crowd.map((p, i) => [p.x + co[i][0], p.y + co[i][1], co[i][2]]);
  for (let i = 0; i < cat.length; i++) for (let j = i + 1; j < cat.length; j++) {
    assert.ok(Math.max(Math.abs(cat[i][0] - cat[j][0]), Math.abs(cat[i][1] - cat[j][1])) >= 0.8 * 30, 'crowds do not land on each other ' + i + '/' + j);
  }
  assert.ok(co.every((d) => d[2] <= 30), 'a spread picture is never drawn bigger');
  const locked = items.map((p, i) => i === 1 ? Object.assign({}, p, { keep: true }) : p), o2 = D.spreadOut(locked);
  assert.deepStrictEqual(o2[1], [0, 0], 'the locked ship stays');
  assert.ok(o2.every((d, i) => i === 1 || d[0] !== 0 || d[1] !== 0));
});

test('the battlefield turns and zooms under the mouse and stays the battlefield; classic images stay in the view', () => {
  const src = require('./helpers').read('app/pvp3d.js');
  assert.match(src, /if \(moved > 3 && teams\) fieldTurn\(dx, dy\);\n\s*else if \(moved > 3\) \{\n\s*hand\(\);/);
  assert.match(src, /if \(teams\) \{ fieldZoom\(e\.deltaY > 0 \? 1\.1 : 0\.9\); return; \}/);
  assert.match(src, /fcam\.yaw = fcam\.yaw0 \+ fcam\.uyaw \+/);
  assert.match(src, /fcam\.pitch = Math\.max\(PITCH\[0\], Math\.min\(PITCH\[1\], fcam\.pitch0 \+ fcam\.upitch\)\);/);
  assert.match(src, /data-k="view" hidden/);
  assert.match(src, /if \(b\.dataset\.k === 'view'\) \{ fieldReset\(\); return; \}/);
  assert.match(src, /if \(b\.dataset\.k === 'cam' \|\| b\.dataset\.k === 'top'\) \{/, 'classic images no longer leave the battlefield');
  assert.match(src, /x\._3d = !classic && !!\(hl && hl\.has\(x\.ship\)\);/);
  assert.match(src, /var c = teams \? camRot\(fcam, s\.d\) : rot\(s\.d\);/, 'the stars turn with the battlefield');
  assert.doesNotMatch(src, /#1e354b|#cfe6ff/, 'no blue sky');
  assert.strictEqual(require('../app/i18n.js')['r3.view'].length, 7, 'the reset label in seven languages');
});

test('kills on the time line: one mark a side and moment, capsules left out; before and after play from just ahead of a kill', () => {
  const k = (t, s, isk, pod) => ({ t, s, isk, pod: !!pod });
  const kills = [k(1000, 0, 5), k(50000, 1, 7), k(50100, 1, 3), k(50100, 0, 1), k(50200, 0, 9, true), k(100000, 1, 2)];
  assert.deepEqual(D.killMarks(kills, 0, 100000), [
    { at: 0.01, s: 0, n: 1, isk: 5 }, { at: 0.5, s: 0, n: 1, isk: 1 }, { at: 0.5, s: 1, n: 2, isk: 10 }, { at: 1, s: 1, n: 1, isk: 2 }]);
  assert.deepEqual(D.killMarks([], 0, 0), []);
  const go = (now, dir) => D.killStart(kills, 0, now, dir, 2000, 3000);
  assert.equal(go(0, 1), 48000, 'the first kill already starts at 0');
  assert.equal(go(48000, 1), 98000, 'kills of the same moment are one stop');
  assert.equal(go(98000, 1), null, 'none after the last');
  assert.equal(go(99000, -1), 48100, 'soon after its start: the one before');
  assert.equal(go(110000, -1), 98000, 'later: the start of this one');
  assert.equal(go(1000, -1), null);
  assert.equal(D.killStart([k(5000, 0, 1, true)], 0, 0, 1, 2000, 3000), 3000, 'only capsules: they count');
});

test('side colours live in one place and only the ships carry them, not the floor', () => {
  const read = (f) => require('fs').readFileSync(require('path').join(__dirname, '..', 'app', f), 'utf8');
  const css = read('map.css'), src = read('pvp3d.js');
  const vars = css.match(/\.r3 \{ --r3-s0: (#[0-9a-f]{6}); --r3-s1: (#[0-9a-f]{6});/);
  assert.ok(vars, 'map.css sets --r3-s0 and --r3-s1 on .r3');
  assert.deepEqual([vars[1], vars[2]], D.SIDE, 'map.css matches SIDE_RGB');
  assert.ok(!/#38edff|#ffb338|#02111d/i.test(src + css), 'the old sky-blue and yellow are gone');
  assert.ok(!/r3[^{]*\{[^}]*(#38edff|#ffb338)/i.test(css));
  // no tile under a unit and no coloured glow under a hull: a dark shadow instead
  assert.ok(!/SIDE_RGB\[u\.side\]/.test(src), 'no unit tile in its side colour');
  assert.equal((src.match(/g\.fillStyle = 'rgba\(0,0,0,0\.5\)';\s*g\.beginPath\(\); g\.ellipse/g) || []).length, 2, 'hull and render shadows are neutral');
  assert.match(src, /var TINT = SIDE_RGB\.map/);
});

test('only steady slowness swaps the 3D hulls for the pictures, never one long frame', () => {
  const P = D, slow = P.pacer(), feed = (gap, n) => Array.from({ length: n }, () => slow(gap));
  assert.ok(feed(33, 100).every((x) => !x), '30 frames a second');
  assert.ok(feed(67, 100).every((x) => !x), 'the 15 fps limit of the map settings is not slowness');
  assert.deepStrictEqual([slow(2500), slow(33)], [false, false], 'a hitch while a hull is read');
  assert.ok(feed(300, P.SLOW_RUN - 1).every((x) => !x));
  assert.strictEqual(slow(33), false);
  const run = feed(300, P.SLOW_RUN * 2);
  assert.deepStrictEqual(run.map((x, i) => (x ? i + 1 : 0)).filter(Boolean), [P.SLOW_RUN, P.SLOW_RUN * 2], 'once a run: fewer pixels, then the pictures');
  // two replays do not share the count
  const a = P.pacer(), b = P.pacer();
  for (let i = 0; i < P.SLOW_RUN - 1; i++) a(300);
  assert.strictEqual(b(300), false);
  assert.strictEqual(a(300), true);
  const src = require('./helpers').read('app/pvp3d.js');
  assert.match(src, /if \(b\.dataset\.k === 'hulls'\) \{ picked = true; setClassic\(!classic\); \}/, 'a choice made with the button stays');
});

test('no canvas filter or shadow runs for each ship in each frame: the pictures are prepared once', () => {
  const src = require('./helpers').read('app/pvp3d.js');
  assert.ok(!/\bg\.filter\s*=/.test(src), 'the frame canvas has no filter');
  const sheet = src.slice(src.indexOf('function drawSheet('), src.indexOf('function paintSheet('));
  assert.ok(/bake\(/.test(sheet) && !/filter|shadow/.test(sheet), 'a ship only copies its prepared picture');
  assert.match(src, /if \(baked\.size > BAKED_MAX\) baked\.delete/, 'the prepared pictures have a limit');
  assert.match(src, /fieldSheets = \{\}; baked\.clear\(\);/, 'and go when the replay closes');
});
