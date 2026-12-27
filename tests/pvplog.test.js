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
  assert.ok(!/data-pvfoe/.test(h), 'no buttons where nobody can be analysed');
  const rat = log('Ann', [jump(-30, 'Tama'), out(0, 300, 'Bob"y[BAD](Rifter)', 'Gun'), out(1, 200, 'Guristas Scout', 'Gun')]), hf = V.fight(Object.assign({ foe: true }, api), fightsOf(rat)[0]);
  assert.match(hf, /data-pvfoe="Bob&quot;y"/); assert.ok(!/data-pvfoe="Guristas/.test(hf), 'an NPC is no pilot');
  const b = P.fleet(fa.concat(fd))[0];
  const hb = V.battle(api, b);
  assert.match(hb, /pvp\.focus/);
  assert.match(hb, /pv-heat/);
  assert.match(V.spark(fa[0].bins, (x) => [x[0], x[1]]), /polyline/);
});

// Korean client, newer name style: "(Ship)▶Name CORP[ALLIANCE]" in coloured pieces (made-up pilots)
const nm = (ship, name, corp, alli) => `<font size=14><color=0xFF40FF40>(<b><localized hint="${ship}">${ship}*</b>)</color></font>▶<font size=14><color=0xFFFF4040><b>${name}</b></color></font> <color=0xFF409FFF> ${corp}</color>` +
  (alli ? `<color=0xFFFFFF40>[${alli}]</color>` : '');
const koScramX = (s, a, b) => `${stamp(s)} (combat) <color=0xffffffff><b>워프 스크램블 시도</b> <color=0x77ffffff><font size=10>시전자 - </font> <color=0xffffffff><b>${a}</b> <color=0x77ffffff><font size=10>, 대상 - <b><color=0xffffffff></font>${b}`;
const koPointX = (s, a, b) => `${stamp(s)} (combat) <color=0xffffffff><b>워프 디스럽트 시도:</b> <color=0x77ffffff><font size=10>시전자 - </font> <color=0xffffffff><b>${a}</b> <color=0x77ffffff><font size=10> 대상 - <b><color=0xffffffff></font>${b}`;
const koRepTo = (s, n, b) => `${stamp(s)} (combat) <color=0xffccff66><b>${n}</b><color=0x77ffffff><font size=10>: 원격 장갑 수리 -</font><b><color=0xffffffff> ${b}</b><color=0x77ffffff><font size=10> - <localized hint="Medium Remote Armor Repairer II">중형 원격 장갑수리 장치 II*</font>`;
const koNos0 = (s, b) => `${stamp(s)} (combat) <color=0xff7fffff><b>+0 GJ</b><color=0x77ffffff><font size=10>: 에너지 흡수 -</font><b><color=0xffffffff> ${b}</b><color=0x77ffffff><font size=10> - <localized hint="Small Energy Nosferatu II">소형 에너지 노스페라투 II*</font>`;
const koOut = (s, n, who, ship) => `${stamp(s)} (combat) <color=0xff00ffff><b>${n}</b> <color=0x77ffffff><font size=10>의 피해를</font> <b><color=0xffffffff>${who}(<localized hint="${ship}">${ship}*)</b><font size=10><color=0x77ffffff>에게 입힘 - <localized hint="Gun">메가 펄스 레이저 II*</localized> - 스침`;

test('Korean newer name style: repairs, third-party tackle, empty nosferatu', () => {
  const rep = P.parseLine(koRepTo(0, 256, nm('오멘', 'Bea Ro', 'NIDU.', 'NIS')));
  assert.deepStrictEqual([rep.k, rep.dir, rep.n, rep.who, rep.w], ['rep', 'out', 256, 'Bea Ro[NIDU.](오멘)', '중형 원격 장갑수리 장치 II']);
  assert.deepStrictEqual(P.who(rep.who), { name: 'Bea Ro', tick: 'NIDU.', ship: '오멘', player: true });
  const x = P.parseLine(koScramX(1, nm('나이트호크', 'Rex Vo', 'DKVC', 'SINK'), nm('엑제큐러', 'Han Su', 'CAT4U', 'CAT')));
  assert.deepStrictEqual([x.k, x.dir, x.fx, x.from, x.to], ['ewar', 'x', 'scram', 'Rex Vo[DKVC](나이트호크)', 'Han Su[CAT4U](엑제큐러)']);
  const pt = P.parseLine(koPointX(2, nm('스틸레토', 'Sed Io', 'DKVC', 'SINK'), nm('세노타프', 'Pun Ga', 'XX')));
  assert.deepStrictEqual([pt.dir, pt.fx, pt.to], ['x', 'point', 'Pun Ga[XX](세노타프)']);
  assert.strictEqual(P.parseLine(koNos0(3, nm('호크', 'Baby F', 'DKVC', 'SINK'))), null, 'a +0 GJ line is noise');
  const d = P.parseLine(koOut(4, 253, 'Gui Gh[DKVC]', '바실리스크'));
  assert.strictEqual(d.who, 'Gui Gh[DKVC](바실리스크)', 'the * after a localized name goes');
  assert.deepStrictEqual(P.who('[니엄마] )x([AB](Rifter)'), { name: '[니엄마] )x(', tick: 'AB', ship: 'Rifter', player: true });
});

const enScramX = (s, a, b) => `${stamp(s)} (combat) <color=0xffffffff><b>Warp scramble attempt</b> <color=0x77ffffff><font size=10>from </font> <color=0xffffffff><b>${a}</b> <color=0x77ffffff><font size=10> to <b><color=0xffffffff></font>${b}`;
test('battle: tackle from every log, sides by who we fought and repaired', () => {
  const foe = 'Rex Vo[DKVC](Nighthawk)';
  const a = log('Ann', [jump(-30, 'Tama'), out(0, 300, foe, 'Gun'), inc(2, 200, foe, 'Missile'), scram(3, foe),
    enScramX(5, nm('Nighthawk', 'Rex Vo', 'DKVC', 'SINK'), nm('Exequror', 'Han Su', 'CAT4U', 'CAT')),
    enScramX(6, nm('Broadsword', 'Odd One', 'ZZZ'), nm('Rifter', 'Who Else', 'YYY'))]);
  const d = log('Dan', [jump(-30, 'Tama'), out(1, 500, foe, 'Missile'), repTo(4, 100, 'Han Su[CAT4U](Exequror)'),
    enScramX(5, nm('Nighthawk', 'Rex Vo', 'DKVC', 'SINK'), nm('Exequror', 'Han Su', 'CAT4U', 'CAT'))]);
  const b = P.fleet(fightsOf(a).concat(fightsOf(d)))[0];
  assert.ok(b, 'one battle');
  const rex = b.tackle.find((r) => r.name === 'Rex Vo');
  assert.strictEqual(rex.side, 'them');
  assert.deepStrictEqual(rex.on.sort(), ['Ann', 'Han Su']);
  assert.strictEqual(rex.n, 2, 'the same line in two logs counts once');
  assert.ok(!b.tackle.some((r) => r.name === 'Odd One'), 'tackle between strangers is left out');
  assert.strictEqual(b.held.Ann, P.parseLine(scram(3, foe)).t);
  const api = { t: (k, ...x) => k + (x.length ? '(' + x.join(',') + ')' : ''), esc: (s) => String(s).replace(/</g, '&lt;'), num: String, w: 1100,
    kNum: (v) => String(Math.round(v)), pct: (x) => Math.round(x * 100) + '%', dur: (s) => s + 's', quality: () => ['a', 'b', 'c', 'd', 'e', 'f'], clock: () => '' };
  const h = V.battle(api, b);
  assert.match(h, /pvp\.tackleThem/);
  assert.match(h, /pv-held/);
  assert.match(h, /viewBox="0 0 1100 /);
});

// rogue drone sites: newer logs can write NPCs as "(Ship)▶Name" too, with or without a ticker (made-up lines)
test('NPCs written like pilots are not players', () => {
  const npc = `<font size=14><color=0xFF40FF40>(<b>Rampant Alvatis</b>)</color></font>▶<font size=14><color=0xFFFF4040><b>Rampant Alvatis</b></color></font>`;
  const x = P.parseLine(koScramX(0, npc, nm('엑제큐러', 'Han Su', 'CAT4U', 'CAT')));
  assert.strictEqual(x.from, 'Rampant Alvatis[](Rampant Alvatis)');
  assert.strictEqual(P.who(x.from).player, false, 'no corp ticker');
  assert.strictEqual(P.who('Rampant Alvatis[RD](Rampant Alvatis)').player, false, 'name is the ship (drones, rogue drones)');
  assert.strictEqual(P.who('Infesting Alvior[X](Alvior)').player, false, 'known rogue drone name');
  assert.strictEqual(P.who('램펀트 알바티스[X](알바)').player, false, 'Korean client');
  assert.strictEqual(P.who('Hobgoblin II*[CORP](Hobgoblin II)').player, false, 'a pilot\'s drone is not a pilot');
  assert.strictEqual(P.who('Rex Vo[DKVC](Nighthawk)').player, true);
  assert.strictEqual(P.who('Angel Hive[X](Rifter)').player, true, 'words inside a pilot\'s name are fine');
});

test('names ESI does not know as characters become NPCs, players are counted again', () => {
  const l = log('Ann', [out(0, 300, 'Swarm Overseer[RD](Overseer Hull)', 'Gun'), inc(2, 200, 'Swarm Overseer[RD](Overseer Hull)', 'Missile'),
    out(4, 300, 'Rex Vo[DKVC](Nighthawk)', 'Gun')]);
  const fs = P.fights(l);
  assert.strictEqual(fs[0].players, 2, 'before the check both look like pilots');
  const names = P.playerNames(fs, []);
  assert.deepStrictEqual(names.sort(), ['Rex Vo', 'Swarm Overseer']);
  P.demote(fs, [], { 'rex vo': 1 }, names);
  assert.strictEqual(fs[0].players, 1);
  assert.strictEqual(fs[0].foes.find((x) => x.name === 'Swarm Overseer').player, false);
  P.demote(fs, [], {}, []);
  assert.strictEqual(fs[0].players, 1, 'names that were never asked about stay as they are');
});

test('fleet: logs with no system join on time and shared opponents, and carry the log characters', () => {
  const foes = (s) => [out(s, 100, 'Bob[BAD](Rifter)', 'Gun'), out(s + 1, 100, 'Eve[BAD](Slasher)', 'Gun'), out(s + 2, 100, 'Cat[BAD](Atron)', 'Gun')];
  const a = log('Ann', foes(0).concat([out(3, 40, 'Dan[GOOD](Hurricane)', 'Smartbomb')]));
  const d = log('Dan', foes(1).concat([out(4, 40, 'Ann[GOOD](Hurricane)', 'Smartbomb')]));
  const bs = P.fleet(fightsOf(a).concat(fightsOf(d)));
  assert.strictEqual(bs.length, 1, 'a smartbomb on a corp mate does not split the fleet');
  assert.strictEqual(bs[0].sys, '');
  assert.deepStrictEqual(bs[0].charIds, [3], 'one id per character');
  const f = fightsOf(a)[0];
  assert.strictEqual(f.charId, 3, 'the character id comes from the log file name');
  const x = log('Xia', foes(0).concat([out(3, 40, 'Yun[RED](Rifter)', 'Smartbomb')]));
  const y = log('Yun', foes(1).concat([out(4, 40, 'Xia[BLU](Rifter)', 'Smartbomb')]));
  assert.strictEqual(P.fleet(fightsOf(x).concat(fightsOf(y))).length, 1, 'three shared opponents outweigh a stray hit');
});

test('shipsOf: the ship each pilot flew, from the log lines', () => {
  const a = log('Ann', [out(0, 100, 'Bob[BAD](Rifter)', 'Gun'), repBy(2, 50, 'Lou[GOOD](Guardian)'), inc(3, 10, 'Bob[BAD](Slasher)', 'Gun')]);
  const m = P.shipsOf(fightsOf(a));
  assert.strictEqual(m.Bob, 'Rifter', 'the first ship seen');
  assert.strictEqual(m.Lou, 'Guardian');
});

// 3.15.1 feedback: neuts and ewar, who fired what, when each ship came and went
const neutIn = (s, n, who) => `${stamp(s)} (combat) <color=0xffe57f7f><b>${n} GJ</b><color=0x77ffffff><font size=10> energy neutralized </font><b><color=0xffffffff>${who}</b><color=0x77ffffff><font size=10> - Heavy Energy Neutralizer II</font>`;
test('fight detail: ewar and neuts, weapons per pilot, arrival by gate and the estimate for others', () => {
  const l = log('Ann', [jump(-30, 'Tama'),
    out(0, 300, 'Bob[BAD](Rifter)', '200mm AutoCannon II'), inc(1, 80, 'Bob[BAD](Rifter)', '200mm AutoCannon II'),
    inc(3, 120, 'Cat[BAD](Caracal)', 'Scourge Heavy Missile'), scram(1, 'Bob[BAD](Rifter)'), scram(10, 'Bob[BAD](Rifter)'),
    neutIn(5, 200, 'Dan[BAD](Curse)'), neutIn(17, 200, 'Dan[BAD](Curse)'),
    `${stamp(20)} (combat) Your 200mm AutoCannon II misses Cat[BAD](Caracal) completely - 200mm AutoCannon II`, jump(200, 'Away')]);
  const fs = fightsOf(l);
  assert.deepStrictEqual(fs[0].arrive, { t: BASE - 30000, how: 'jump', from: 'Somewhere', sys: 'Tama' });
  assert.strictEqual(fs[0].leave.sys, 'Away');
  const d = P.detail(fs);
  assert.deepStrictEqual(d.ewar.map((r) => [r.fx, r.from, r.to, r.n, r.gj, r.fromSide]), [['scram', 'Bob', 'Ann', 2, 0, 'them'], ['neut', 'Dan', 'Ann', 2, 400, 'them']]);
  const g = Object.fromEntries(d.guns.map((x) => [x.name, x]));
  assert.deepStrictEqual(g.Ann.w.map((w) => [w.name, w.dmg, w.hits, w.miss]), [['200mm AutoCannon II', 300, 1, 1]]);
  assert.strictEqual(g.Cat.w[0].name, 'Scourge Heavy Missile', 'a missile names its ammo');
  assert.strictEqual(d.guns[0].name, 'Ann', 'our side first');
  const t = Object.fromEntries(d.times.map((x) => [x.name, x]));
  assert.ok(t.Ann.logged && t.Ann.arrive.how === 'jump');
  assert.ok(!t.Dan.logged && t.Dan.first === BASE + 5000 && t.Dan.last === BASE + 17000);
});

test('a gate closes combat in the old system and records both ends of the jump', () => {
  const hit = (s, n) => inc(s, n, 'Bob[A-B](Rifter)', 'Gun');
  const l = log('Ann', [jump(-5, 'Perimeter'), hit(0, 25), jump(30, 'Jita'), hit(40, 50)]);
  const fs = fightsOf(l);
  assert.deepStrictEqual(fs.map((f) => [f.sys, f.in.dmg]), [['Jita', 50], ['Perimeter', 25]]);
  assert.strictEqual(fs[1].arrive.sys, 'Perimeter');
  assert.strictEqual(fs[1].leave.t, fs[0].arrive.t);
  assert.strictEqual(fs[0].arrive.sys, 'Jita');
  assert.ok(!fs[0].leave);
  for (const move of [{ how: 'jump', sys: '' }, { how: 'jump', sys: 'Perimeter' }, { how: 'undock', sys: 'Jita' }]) {
    Object.assign(l.events[2], move);
    assert.strictEqual(fightsOf(l).length, 1);
  }
});

test('equal drone hits survive overlapping full and cut logs in either order', () => {
  const hit = out(0, 25, 'Bob[A-B](Rifter)', 'Hobgoblin II');
  const full = fightsOf(log('Ann', [hit, hit])), cut = fightsOf(log('Ann', [hit]));
  for (const fs of [full, cut.concat(full, full), full.concat(cut)]) {
    const w = P.detail(fs).guns[0].w[0];
    assert.deepStrictEqual([w.dmg, w.hits], [50, 2]);
  }
});

test('fleet contributions and bins exclude friendly hits in both directions', () => {
  const foe = out(0, 25, 'Bob[A-B](Rifter)', 'Gun');
  const ann = log('Ann', [foe, out(1, 50, 'Cal[CO](Rifter)', 'Smartbomb')]);
  const cal = log('Cal', [foe, inc(1, 50, 'Ann[CO](Rifter)', 'Smartbomb')]);
  const b = P.fleet(fightsOf(ann).concat(fightsOf(cal)))[0];
  assert.deepStrictEqual([b.out.dmg, b.in.dmg], [50, 0]);
  assert.deepStrictEqual(b.pilots.map((p) => [p.dealt, p.hits, p.taken]), [[25, 1, 0], [25, 1, 0]]);
  assert.deepStrictEqual(b.bins[0].slice(1), [[25, 25], [0, 0]]);
});

test('direct and witnessed tackle agree and a simultaneous point is separate', () => {
  const bob = 'Bob[A-B](Rifter)', line = scram(0, bob);
  const ann = log('Ann', [line, line.replace('scramble', 'disruption')]);
  const cal = log('Cal', [out(0, 25, bob, 'Gun'), enScramX(0, bob, 'Ann[CO](Rifter)')]);
  const d = P.detail(fightsOf(ann).concat(fightsOf(cal)));
  assert.deepStrictEqual(d.ewar.map((x) => [x.fx, x.n]).sort(), [['point', 1], ['scram', 1]]);
});

test('French and Russian misses preserve the ticker before an optional suffix', () => {
  const bob = 'Bob[A-B](Rifter)';
  for (const msg of ['Votre Canon a complètement manqué ', 'Ваше орудие Canon промахнулось мимо ']) {
    for (const tail of ['.', '. - Canon']) {
      const e = P.parseLine(stamp(0) + ' (combat) ' + msg + bob + tail);
      assert.strictEqual(e.who, bob);
      assert.strictEqual(P.who(e.who).player, true);
    }
  }
});

// Exercise the map's import and report paths with local names and stored killmails.
function imports() {
  const vm = require('vm'), js = require('./helpers').read('app/map.js');
  const noop = () => {};
  const ctx = vm.createContext({
    window: { WCPvp: { ...P, decode: (x) => x, parse: (l, file) => ({ ...l, file }) },
      WCPvpReport: require('../app/pvpreport.js') },
    PVP_MAX: 1000, pvpGeneration: 0, guessRun: 0, pvp: { logs: [], fights: [] }, rep: {},
    renderPvp: noop, pvpCheckNames: noop, pvpGuessSys: noop, repProg: noop, pvpSysFound: noop,
    S: [{ id: 42 }], sysOf: () => 0, loadShips: async () => {}, repNames: noop, repTicks: noop,
    esiPost: async (_, names) => ({ characters: names.map((name, i) => ({ name, id: i + 1 })) }),
    repExtra: (o, by) => o.us.map((name) => ({ c: by[name.toLowerCase()], co: 1, ship: 587 })),
    zkUntil: 0, t: String
  });
  for (const fn of ['addPvpLog', 'parsePvpFiles', 'uniqNames', 'battleRep', 'fightRep', 'repChars', 'repFindSys', 'repRun', 'refreshPvpReports', 'clearPvpLogs']) {
    const start = js.indexOf('  function ' + fn + '(');
    if (start < 0) continue;
    let i = js.indexOf('{', start), depth = 0;
    for (; i < js.length; i++) {
      if (js[i] === '{') depth++;
      else if (js[i] === '}' && --depth === 0) break;
    }
    vm.runInContext(js.slice(start, i + 1), ctx);
  }
  ctx.add = (...logs) => ctx.parsePvpFiles(logs.map((l) => ({ name: l.file, arrayBuffer: async () => l })));
  return ctx;
}
function session(name, n = 25) {
  return log(name, [jump(-1, 'Jita'), out(0, n, 'Bob[A-B](Rifter)', 'Gun')]);
}

test('renaming a session cannot multiply damage through a second pilot', async () => {
  const c = imports(), ann = session('Ann');
  await c.add(ann, { ...ann, file: 'copy.txt' }, { ...session('Cal'), file: 'cal.txt' });
  assert.strictEqual(c.pvp.battles[0].out.dmg, 50);
  assert.strictEqual(c.pvp.fights.length, 2);
});

test('a log that has grown, or another part of it, adds only what is new', async () => {
  const c = imports(), bob = 'Bob[A-B](Rifter)', lines = [jump(-1, 'Jita'), out(0, 25, bob, 'Gun'), out(1, 25, bob, 'Gun')], later = [out(2000, 40, bob, 'Gun'), out(2001, 40, bob, 'Gun')];
  const sum = () => c.pvp.fights.map((f) => f.out.dmg).sort((a, b) => a - b);
  await c.add(log('Ann', lines)); assert.deepStrictEqual(sum(), [50]);
  const first = c.pvp.fights[0], read = c.fightRep(first);
  // the player goes on, and adds the same file again under any name
  await c.add({ ...log('Ann', lines.concat(later)), file: 'again.txt' });
  assert.strictEqual(c.pvp.logs.length, 1); assert.deepStrictEqual(sum(), [50, 80]);
  assert.ok(c.pvp.fights.includes(first)); assert.strictEqual(c.fightRep(first), read, 'the report of the old fight stays');
  await c.add(log('Ann', lines)); assert.deepStrictEqual(sum(), [50, 80], 'the short one again');
  // pieces somebody cut out of one log
  const d = imports(); await d.add(log('Ann', later), { ...log('Ann', lines), file: 'part.txt' });
  assert.deepStrictEqual(d.pvp.fights.map((f) => f.out.dmg), [80, 50]);
  // a file without a head says nothing about its session: its name does
  const e = imports(), bare = { ...log('Ann', lines), listener: '', started: null };
  await e.add(bare, { ...bare, file: 'other.txt' }, bare); assert.strictEqual(e.pvp.logs.length, 2);
});

test('two neutralizers that take the same in one second count twice, seen from both ends once', () => {
  const neut = (dir, who) => ({ k: 'cap', fx: 'neut', dir, t: BASE, who, n: 100, w: 'Neutralizer' });
  const ann = log('Ann', [out(0, 25, 'Bob[A-B](Rifter)', 'Gun')]), bob = log('Bob', [inc(0, 25, 'Ann[CO](Rifter)', 'Gun')]);
  ann.events.push(neut('out', 'Bob[A-B](Rifter)'), neut('out', 'Bob[A-B](Rifter)')); bob.events.push(neut('in', 'Ann[CO](Rifter)'), neut('in', 'Ann[CO](Rifter)'));
  const of = (fs) => P.detail(fs).ewar.filter((x) => x.fx === 'neut').map((x) => [x.n, x.gj]);
  assert.deepStrictEqual(of(fightsOf(ann)), [[2, 200]]);
  assert.deepStrictEqual(of(fightsOf(ann).concat(fightsOf(bob))), [[2, 200]]);
});

test('a third log refreshes the read report from stored kills and clear detaches pending reports', async () => {
  const c = imports();
  await c.add(session('Ann'), { ...session('Cal'), file: 'cal.txt' });
  const old = c.battleRep(c.pvp.battles[0]);
  old.o.sysId = 42;
  old.got = { kms: [] };
  old.win = { from: 0, to: Infinity };
  old.r = { kms: [] };
  old.logFor = old.r;
  await c.add({ ...session('Eve'), file: 'eve.txt' });
  await new Promise(setImmediate);
  const st = c.battleRep(c.pvp.battles[0]);
  assert.strictEqual(st.o.fights.length, 3);
  assert.strictEqual(st.got, old.got);
  assert.strictEqual(st.r.sides[0].pilots + st.r.sides[1].pilots, 3);
  assert.strictEqual(st.byName.eve, 3);
  assert.ok(!st.kept, 'used once: a system typed later is read');
  // a fight that now goes on for longer than what was read is read again
  c.zkUrls = []; c.window.WCPvpReport = { ...c.window.WCPvpReport, zkUrl: () => 'page', collect: async () => { c.zkUrls.push(1); return { kms: [], capped: false, failed: 0 }; } };
  c.repFeed = () => null; st.win = { from: st.o.start, to: st.o.start + 1 };
  await c.add({ ...session('Fay'), file: 'fay.txt' }); await new Promise(setImmediate);
  assert.strictEqual(c.zkUrls.length, 1); assert.strictEqual(c.battleRep(c.pvp.battles[0]).o.fights.length, 4);
  c.fightRep(c.pvp.fights[0]);
  c.rep.shared = {};
  const pending = c.add(session('Max'));
  c.clearPvpLogs();
  await pending;
  assert.deepStrictEqual(Object.keys(c.rep), ['shared']);
  assert.strictEqual(c.pvp.logs.length, 0);
});

test('an old log just after New Year finds kills on both sides of midnight UTC', async () => {
  const c = imports(), midnight = Date.UTC(2026, 0, 1), now = midnight + 10 * 864e5;
  const w = c.window.WCPvpReport.range(midnight + 30000, midnight + 60000);
  const kills = [{ id: 1, t: midnight - 1000, sys: 41 }, { id: 2, t: midnight, sys: 42 }];
  const pages = [], zk = async url => {
    pages.push(url);
    if (!url.endsWith('/page/1/')) return [];
    if (url.includes('/year/2025/month/12/')) return [{ killmail_id: 1 }];
    if (url.includes('/year/2026/month/1/')) return [{ killmail_id: 2 }];
    return [];
  };
  const body = async e => kills[e.killmail_id - 1];
  const got = await c.repChars([123], w, now, zk, body);
  assert.deepStrictEqual(got.kms, kills);
  assert.equal(got.listed, 2);
  assert.equal(got.capped, false);
  c.km = { list: [] };
  assert.equal(await c.repFindSys({ us: [123], them: [] }, w, now, [], zk, body), 42);
  pages.length = 0;
  await c.repChars([123], w, midnight + 3600000, zk, body);
  assert.equal(pages.length, 1);
  assert.match(pages[0], /pastSeconds/);
});
