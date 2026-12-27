// app/gank.js: fit text, the dogma engine against hand-worked numbers, gank math and the verdict
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');
const G = require('../app/gank.js');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(read('data/tank.js'), ctx);
vm.runInContext(read('data/items.js'), ctx);
const T = ctx.window.WC_TANK, I = ctx.window.WC_ITEMS;
const names = {};
I.n.forEach((n, k) => { names[String(n).toLowerCase()] = I.t[k][0]; });
const lookup = (n) => names[String(n).trim().toLowerCase()] || 0;
const close = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), a + ' vs ' + b);
const tankOf = (fit) => G.calc(T, G.parseFit(fit, lookup)).tank;

test('tank data has the ships and modules the presets need', () => {
  assert.strictEqual(T.v, 1);
  for (const n of ['Catalyst', 'Tornado', 'Talos', 'Thrasher', 'Obelisk', 'Light Neutron Blaster II', 'Void S', 'Damage Control II']) {
    assert.ok(T.t.some((r) => r[0] === lookup(n)), n);
  }
});

test('EFT fit: header, charges, offline, empty slots, cargo, unknown lines', () => {
  const p = G.parseFit('[Catalyst, test]\nDamage Control II\n[Empty Low slot]\nLight Neutron Blaster II, Void S\n' +
    'Reinforced Bulkheads II /offline\n\nHobgoblin II x5\nTritanium x1,000\nNo Such Module\n', lookup);
  assert.strictEqual(p.ship, lookup('Catalyst'));
  assert.strictEqual(p.mods.length, 3);
  assert.strictEqual(p.mods[1].charge, lookup('Void S'));
  assert.strictEqual(p.mods[2].off, true);
  assert.deepStrictEqual(p.cargo.map((c) => c.n), [5, 1000]);
  assert.deepStrictEqual(p.unknown, ['No Such Module']);
});

test('inventory copy (name, tab, quantity) counts as cargo', () => {
  const p = G.parseFit('[Obelisk, x]\nTritanium\t2,500\tMineral\n', lookup);
  assert.deepStrictEqual(p.cargo, [{ type: lookup('Tritanium'), n: 2500 }]);
});

test('ISK amounts', () => {
  assert.strictEqual(G.parseIsk('2.5b'), 2.5e9);
  assert.strictEqual(G.parseIsk('800m'), 8e8);
  assert.strictEqual(G.parseIsk('1,200,000,000'), 1.2e9);
  assert.strictEqual(G.parseIsk('30억'), 3e9);
  assert.strictEqual(G.parseIsk('3000만'), 3e7);
  // amounts as the game and the languages write them
  for (const [s, v] of [['1.000.000,00 ISK', 1e6], ['1,000,000.00 ISK', 1e6], ['1.000.000', 1e6], ['1\u202f234\u202f567,89', 1234567.89], ["1'000'000", 1e6], ['1.000', 1000], ['99,999.99', 99999.99],
    ['1.234b', 1.234e9], ['2,5b', 2.5e9], ['0,500b', 5e8], ['1234.567', 1234.567]]) assert.strictEqual(G.parseIsk(s), v, s);
  assert.strictEqual(G.parseIsk(''), 0);
  assert.strictEqual(G.parseIsk('lots'), 0);
});

test('skills at V: Obelisk layers get +25 % each', () => {
  const t = tankOf('[Obelisk, bare]');
  close(t.s.hp, 21000); close(t.a.hp, 60000); close(t.h.hp, 165000);
});

test('hull HP modules stack without penalty, a damage control is not penalized', () => {
  close(tankOf('[Obelisk, x]\nReinforced Bulkheads II\nReinforced Bulkheads II\nReinforced Bulkheads II').h.hp, 165000 * 1.25 ** 3);
  const d = tankOf('[Obelisk, x]\nDamage Control II');
  close(d.h.res[0], 0.67 * 0.6);
  close(d.a.res[0], 0.5 * 0.85);
});

test('resistance modules are stacking penalized', () => {
  const one = tankOf('[Catalyst, x]\nMultispectrum Energized Membrane II').a.res[0];
  const three = tankOf('[Catalyst, x]\nMultispectrum Energized Membrane II\nMultispectrum Energized Membrane II\nMultispectrum Energized Membrane II').a.res[0];
  const b = 1 - one / 0.5, pen = (i) => Math.exp(-((i / 2.67) ** 2));
  close(three, 0.5 * (1 - b) * (1 - b * pen(1)) * (1 - b * pen(2)));
});

test('offline modules and the assault damage control burst are left out', () => {
  close(tankOf('[Iteron Mark V, x]\nReactive Armor Hardener /offline').a.res[0], 0.5);
  close(tankOf('[Iteron Mark V, x]\nReactive Armor Hardener').a.res[0], 0.5 * 0.85);
  assert.ok(tankOf('[Catalyst, x]\nAssault Damage Control II').h.res[0] > 0.4);
});

test('gank presets: a T2 blaster Catalyst lands near the known 680 DPS', () => {
  const cat = G.gankerOf(T, G.PRESETS[0], lookup);
  assert.ok(cat.gun.dps > 620 && cat.gun.dps < 720, cat.gun.dps);
  for (const p of G.PRESETS) assert.ok(G.gankerOf(T, p, lookup), p.key);
});

test('ships needed before CONCORD, and the verdict', () => {
  const gun = { cycle: 2000 };
  assert.strictEqual(G.shipsNeeded(10, gun, 19), 1);   // 1 + 9 volleys each
  assert.strictEqual(G.shipsNeeded(25, gun, 19), 3);
  assert.strictEqual(G.shipsNeeded(25, gun, 6), 7);    // 4 volleys each
  // seven steps by drop / cost
  // nine steps: drop over cost
  assert.strictEqual(G.verdict(100e6, 400e6), 'v9');   // 4x: juicy prey
  assert.strictEqual(G.verdict(100e6, 300e6), 'v9');
  assert.strictEqual(G.verdict(100e6, 250e6), 'v8');
  assert.strictEqual(G.verdict(100e6, 150e6), 'v7');
  assert.strictEqual(G.verdict(100e6, 80e6), 'v6');
  assert.strictEqual(G.verdict(400e6, 250e6), 'v5');
  assert.strictEqual(G.verdict(100e6, 35e6), 'v4');
  assert.strictEqual(G.verdict(100e6, 20e6), 'v3');
  assert.strictEqual(G.verdict(400e6, 30e6), 'v2');
  assert.strictEqual(G.verdict(400e6, 10e6), 'v1');   // 0.025: minimal incentive
  assert.strictEqual(G.verdict(30e6, 1e6), 'v5');     // a cheap gank is never below caution
  assert.strictEqual(G.verdict(30e6, 70e6), 'v8');
  assert.strictEqual(G.verdict(null, 1), null);
  assert.deepStrictEqual(G.VERDICTS.map(G.tone), ['low', 'low', 'low', 'low', 'mid', 'mid', 'high', 'high', 'high']);
  // every step has its text in seven languages and its own colour
  const T7 = require('../app/i18n.js');
  const css = read('app/map.css');
  G.VERDICTS.forEach((v) => {
    const row = T7['gr.v.' + v];
    assert.ok(Array.isArray(row) && row.length === 7 && row.every(Boolean), v);
    assert.match(css, new RegExp('\\.gk-v\\.gk-' + v + ' \\{'));
  });
  assert.strictEqual(T7['gr.v.v1'][0], '수익 유인 최소');
  assert.strictEqual(T7['gr.v.v9'][0], '맛좋은 먹잇감');
  // the explanation is folded under "?"
  assert.match(read('app/gank.js'), /<details class="tip gk-why" id="gkWhy"/);
});

test('wrecking shots: the chance that one ship fewer is enough', () => {
  const gun = { cycle: 2000, turrets: 8 };
  assert.strictEqual(G.luck(25, gun, 19, 1), 0);
  // 3 ships needed, 2 fire 20 volleys: 5 volleys short needs 20 wrecking shots out of 160, next to impossible
  assert.ok(G.luck(25, gun, 19, 3) < 1e-6);
  // 20.1 volleys: 0.1 short is one wrecking shot out of 160 shots, 1 - 0.99^160 = 80 %
  const one = G.luck(20.1, gun, 19, 3);
  assert.ok(Math.abs(one - (1 - Math.pow(0.99, 160))) < 1e-9, one);
  // 20.3 volleys: two wrecking shots, P(X >= 2)
  const two = G.luck(20.3, gun, 19, 3), p0 = Math.pow(0.99, 160), p1 = 160 * 0.01 * Math.pow(0.99, 159);
  assert.ok(Math.abs(two - (1 - p0 - p1)) < 1e-9, two);
});

test('overheat, implants and booster raise the ganker damage and can cut the ships needed', () => {
  const blast = { volley: [0, 0, 100, 100], cycle: 2000, turrets: 8 };
  const h = G.pumped(blast, 'dmg', 'full');
  assert.ok(Math.abs(h.alpha - 200 * 1.15 * 1.06 * 1.06 * 1.07) < 1e-9);
  assert.strictEqual(h.cycle, 2000);
  assert.strictEqual(h.turrets, 8);
  const art = G.pumped(blast, 'rof', 'none');
  assert.strictEqual(art.alpha, 200);
  assert.ok(Math.abs(art.cycle - 1700) < 1e-9);
  const gk = G.PRESETS.map((p) => G.gankerOf(T, p, lookup)).filter(Boolean);
  assert.strictEqual(gk.find((g) => g.key === 'tor').heat, 'rof');
  assert.strictEqual(gk.find((g) => g.key === 'cat').heat, 'dmg');
  const p = G.parseFit('[Obelisk, x]\nReinforced Bulkheads II\nReinforced Bulkheads II', lookup);
  const r = G.assess(T, p, gk.map((g) => Object.assign(g, { cost: 20e6 })), () => 1e6, 3e9, null, 'full');
  r.bands.forEach((b) => b.opts.forEach((o) => assert.ok(o.n <= o.n0, o.key)));
  assert.ok(r.bands.some((b) => b.opts.some((o) => o.n < o.n0)));
});

test('a freighter with 5B in the hold is a target in 0.5', () => {
  const gk = G.PRESETS.map((p) => G.gankerOf(T, p, lookup));
  gk.forEach((g) => { g.cost = 20e6; });
  const p = G.parseFit('[Obelisk, x]\nReinforced Bulkheads II\nReinforced Bulkheads II\nReinforced Bulkheads II', lookup);
  const r = G.assess(T, p, gk, () => 1e6, 5e9);
  assert.strictEqual(r.target, true);
  assert.strictEqual(G.tone(r.bands[0].verdict), 'high');
  assert.ok(r.bands[0].best.n < r.bands[4].best.n);
  const empty = G.assess(T, p, gk, () => 1e6, 0);
  assert.strictEqual(empty.bands[0].verdict, 'v1');
});

const aby = (n) => { const x = T.x.find((r) => r[1].some((y) => y.toLowerCase() === String(n).trim().toLowerCase())); return x ? x[0] : lookup(n); };
const parse = (fit) => G.parseFit(fit, aby, null, T);

test('abyssal modules are known by every name in every language and count as the T2 module of their kind until graded', () => {
  const p = parse('[Vargur, my ship]\nAbyssal Damage Control\nAbyssal Gyrostabilizer [1]\n50MN Abyssal Microwarpdrive\n어비설 자이로 안정기\n' + T.x.find((r) => r[0] === 47702)[1][3] + '\nAbyssal Nonsense\n\nLight Mutated Drone x5\n\n' +
    '[1] Gyrostabilizer II\n  Unstable Gyrostabilizer Mutaplasmid\n  damageMultiplier 1.13, speed 0.89\n');
  assert.deepStrictEqual(p.mods.map((m) => [m.type, m.aby]), [[lookup('Damage Control II'), 52227], [lookup('Gyrostabilizer II'), 49730], [lookup('50MN Microwarpdrive II'), 47408], [lookup('Gyrostabilizer II'), 49730], [lookup('Stasis Webifier II'), 47702]]);
  assert.strictEqual(p.title, 'my ship');
  assert.deepStrictEqual(p.unknown, ['Abyssal Nonsense']);
  assert.deepStrictEqual(G.abyKinds(p).slice(0, 3), [{ id: 52227, n: 1 }, { id: 49730, n: 2 }, { id: 47408, n: 1 }]);
  assert.deepStrictEqual(G.abyKinds(p).pop(), { id: 60478, n: 5 });
  const w = G.worth(p, () => 1e6, T, I);
  assert.deepStrictEqual([w.mods, w.cargo, w.aby, w.unpriced], [0, 0, p.mods.length + 5, 0], 'no value before somebody says how good they are');
  close(G.calc(T, parse('[Obelisk, x]\nAbyssal Damage Control\n')).tank.h.res[0], 0.402);
  assert.strictEqual(G.assess(T, parse('[Obelisk, x]\nAbyssal Damage Control\n'), GANKERS(), () => 1e6, 5e9).bands[0].verdict, null);
});
const GANKERS = () => G.PRESETS.map((p) => G.gankerOf(T, p, lookup)).map((g) => { g.cost = 20e6; return g; });

test('a chosen grade counts with the price and the stats of the module in the middle of it', () => {
  const off = T.x.find((r) => r[0] === 52227)[4], price = (id) => (off.includes(id) ? (off.indexOf(id) + 1) * 1e9 : 1e6);   // eight officer damage controls
  assert.deepStrictEqual(G.middle([5, 6, 7, 8], (id) => (id === 8 ? null : id * 10)), [6, 60]);
  assert.deepStrictEqual(G.middle([5, 6, 7, 8], (id) => id * 10), [6, 60], 'of two in the middle the cheaper one');
  assert.strictEqual(G.middle([5, 6], () => null), null);
  const p = G.graded(T, parse('[Obelisk, x]\nAbyssal Damage Control\n\nAbyssal Damage Control x2\n'), { 52227: 'off' }, price);
  assert.strictEqual(p.mods[0].type, off[3]);
  const w = G.worth(p, price, T, I);
  assert.deepStrictEqual([w.mods, w.cargo, w.aby, w.unpriced], [4e9, 8e9, 0, 0]);
  assert.ok(G.calc(T, p).tank.h.res[0] < 0.402, 'an officer damage control holds more than a T2 one');
  const r = G.assess(T, p, GANKERS(), price, 0);
  assert.ok(r.bands[0].verdict); assert.strictEqual(r.loot, 6e9);
  // back to open, and to another grade
  assert.deepStrictEqual([G.graded(T, p, {}, price).mods[0].type, G.worth(p, price, T, I).aby], [lookup('Damage Control II'), 3]);
  assert.strictEqual(G.worth(G.graded(T, p, { 52227: 't2' }, price), price, T, I).mods, 1e6);
  // none of the grade on sale: said as a missing price, not as nothing
  assert.deepStrictEqual([G.worth(G.graded(T, p, { 52227: 'off' }, () => null), () => null, T, I)].map((x) => [x.aby, x.mods, x.unpriced > 0]), [[0, 0, true]]);
});

test('a buy order alone cannot price an abyssal grade in a fit or cargo', () => {
  const p = parse('[Mastodon, x]\nAbyssal Damage Control\n\nAbyssal Damage Control x2\n');
  const price = (id) => id === 41203 ? 500e6 : 1e6;
  G.graded(T, p, { 52227: 'off' }, () => null);
  const r = G.assess(T, p, GANKERS(), price, 0);
  assert.deepStrictEqual([r.worth.unpriced, r.worth.mods, r.worth.cargo], [2, 0, 0]);
  assert.ok(r.bands.every((b) => b.verdict === null));
  G.graded(T, p, { 52227: 'off' }, price);
  assert.strictEqual(G.worth(p, price, T, I).unpriced, 0);
});

test('kinds with fewer grades: one for all takes the next below, a single grade needs no choice', () => {
  const row = (id) => T.x.find((r) => r[0] === id);
  assert.deepStrictEqual(G.gradesOf(row(47732)), ['t2', 'fac'], 'no officer warp scrambler');
  assert.deepStrictEqual(['t2', 'fac', 'off'].map((g) => G.nearest(row(47732), g)), ['t2', 'fac', 'fac']);
  assert.deepStrictEqual(['t2', 'fac', 'off'].map((g) => G.nearest(row(56313), g)), ['t2', 't2', 'off'], 'no faction siege module');
  assert.deepStrictEqual(G.graded(T, parse('[Hulk, x]\nAbyssal Modulated Strip Miner\n'), {}, () => 1e6).mods.map((m) => m.grade), ['t2']);
});

test('the abyssal table: seven names, only things with a market price, no name that stands for something else', () => {
  assert.ok(T.x.length >= 97);
  const known = new Set(I.t.map((r) => r[0]));
  T.x.forEach((r) => {
    assert.strictEqual(r[1].length, 7); assert.ok(r[1].every(Boolean)); assert.ok(G.gradesOf(r).length, String(r[0]));
    r.slice(2, 5).forEach((l) => l.forEach((id) => assert.ok(known.has(id), r[0] + ' ' + id)));
    r[1].forEach((n) => assert.ok(!lookup(n), n));
  });
  const all = T.x.find((r) => r[0] === 49730);   // gyrostabilizer
  assert.deepStrictEqual(Array.from(all[2]), [lookup('Gyrostabilizer II')]);
  assert.ok(all[3].includes(lookup('Republic Fleet Gyrostabilizer')) && all[4].includes(lookup("Tobias' Modified Gyrostabilizer")));
});

test('security status: loss per attack and the tags that win it back', () => {
  close(G.secLoss(0, 1.0), 0.25);
  close(G.secLoss(0, 0.5), 0.125);
  close(G.secLoss(-5, 0.5), 0.0625);
  close(G.secCost(0, 0.5, 30e6), 7.5e6);
  assert.strictEqual(G.secCost(0, 0.5, null), null);
  assert.deepStrictEqual(G.TAGS.map((x) => x.type), [lookup('Clone Soldier Negotiator Tag'), lookup('Clone Soldier Transporter Tag'),
    lookup('Clone Soldier Recruiter Tag'), lookup('Clone Soldier Trainer Tag')]);
});

test('security repair is added to every band and can make a gank not pay', () => {
  const p = G.parseFit('[Obelisk, x]\nReinforced Bulkheads II\n', lookup), price = (x) => 1e6;
  const g = G.PRESETS.map((pr) => G.gankerOf(T, pr, lookup)).filter(Boolean).map((x) => Object.assign(x, { cost: 10e6 }));
  const plain = G.assess(T, p, g, price, 300e6, null), sec = G.assess(T, p, g, price, 300e6, { start: 0, tagPrice: 30e6 });
  sec.bands.forEach((b, i) => {
    const o = b.best;
    close(o.cost, o.ships + o.sec);
    close(o.sec, o.n * G.secCost(0, +b.k, 30e6));
    assert.ok(o.cost >= plain.bands[i].best.cost);
  });
  const none = G.assess(T, p, g, price, 300e6, { start: 0, tagPrice: null });
  assert.strictEqual(none.bands[0].best.cost, null);
});

test('gank ships: artillery picks the ammo for the weakest resist, Coercer shoots EM and thermal', () => {
  const gk = G.PRESETS.map((p) => G.gankerOf(T, p, lookup)).filter(Boolean);
  assert.deepStrictEqual(gk.map((g) => g.key), ['cat', 'thr', 'tor', 'coe', 'tal']);
  const tor = gk.find((g) => g.key === 'tor'), coe = gk.find((g) => g.key === 'coe');
  assert.strictEqual(tor.variants.length, 4);
  assert.ok(coe.gun.volley[0] > 0 && coe.gun.volley[1] > 0 && coe.gun.volley[2] === 0 && coe.gun.volley[3] === 0);
  // a hull tank with a thermal hole: every pick must kill in no more volleys than the first ammo would
  const p = G.parseFit('[Bustard, x]\nLarge Shield Extender II\nLarge Shield Extender II\nEM Shield Hardener II\nThermal Shield Hardener II\nDamage Control II', lookup);
  const r = G.assess(T, p, gk, () => 1e6, 0, null);
  const rt = r.gankers.find((g) => g.key === 'tor');
  assert.ok(rt.kill <= G.volleysToKill(G.calc(T, p).tank, tor.variants[0].gun.volley) + 1e-9);
  assert.notStrictEqual(rt.ammo, lookup('Republic Fleet EMP L'));
  assert.strictEqual(r.gankers.find((g) => g.key === 'cat').ammo, lookup('Void S'));
});

test('Pyfa Effect6658 on Marauders: all resonances, repair amount and cycle', () => {
  for (const [ship, mod] of [['Paladin', 'Large Armor Repairer II'], ['Golem', 'X-Large Shield Booster II']]) {
    const fit = (suffix) => G.calc(T, G.parseFit('[' + ship + ', test]\n' + mod + '\n' + suffix, lookup));
    const off = fit('Bastion Module I /offline'), on = fit('Bastion Module I');
    for (const l of ['s','a','h']) off.tank[l].res.forEach((v, i) => close(on.tank[l].res[i], v * 0.7));
    const a = on.repairs[0], b = off.repairs[0];
    close(a.hp, b.hp * 1.6);
    close(a.cycle, b.cycle * 0.8);
    close(a.hp / a.cycle, b.hp / b.cycle * 2);
    assert.deepEqual(fit('').tank, off.tank);
    assert.deepEqual(fit('Bastion Module I\nBastion Module I').tank, on.tank);
  }
  assert.deepEqual(tankOf('[Catalyst, fit]\nBastion Module I'), tankOf('[Catalyst, fit]'));
});
test('installed implants stay out of loot while packaged implants are cargo', () => {
  const imp = 20358;
  assert.equal(T.t.find(r => r[0] === imp)[2], 20);
  const p = { ship: lookup('Paladin'), mods: [{type:imp}], cargo: [{type:imp, n:2}] };
  const w = G.worth(p, () => 100, T);
  assert.equal(w.mods,0);
  assert.equal(w.cargo,200);
});
test('local cycles affect later volleys only and cannot overheal', () => {
  const layer = hp => ({hp, res:[1,1,1,1]});
  const c = { tank:{s:layer(10), a:layer(80), h:layer(10)}, repairs:[{layer:'a',hp:80,cycle:1000}] };
  const gun = {cycle:1000,volley:[50,0,0,0]};
  assert.equal(G.withRepairs(c,2,gun,1),2);
  c.repairs[0].cycle = 1100;
  assert.equal(G.withRepairs(c,2,gun,1),1);
  assert.equal(G.withRepairs(c,2,gun,0),2);
});

test('all five published Bastion types apply their own dogma to a Marauder', () => {
  const variants = [
    [33400,'Bastion Module I',.7,1.6,.8,1.6,.8],
    [93999,'Imperial Navy Bastion Module',.8,1.75,.7,1.6,.8],
    [94010,'Caldari Navy Bastion Module',.8,1.6,.8,1.7,.75],
    [94009,'Federation Navy Bastion Module',.7,1.55,.85,1.55,.85],
    [94008,'Republic Fleet Bastion Module',.6,1.5,.9,1.5,.9]
  ];
  const fit = name => G.calc(T,G.parseFit('[Paladin, test]\nImperial Navy Large Armor Repairer\nCaldari Navy X-Large Shield Booster\n'+name,lookup));
  const base = fit('');
  for (const [id,name,res,armor,ac,shield,sc] of variants) {
    assert.equal(lookup(name),id);
    const active = fit(name);
    assert.deepEqual(fit(name+' /offline').tank,base.tank);
    assert.deepEqual(fit(name+'\nBastion Module I').repairs,active.repairs);
    for (const l of ['s','a','h']) base.tank[l].res.forEach((v,i)=>close(active.tank[l].res[i],v*(l==='h'?.7:res)));
    for (const [i,hp,cycle] of [[0,armor,ac],[1,shield,sc]]) {
      close(active.repairs[i].hp,base.repairs[i].hp*hp);
      close(active.repairs[i].cycle,base.repairs[i].cycle*cycle);
      close(active.repairs[i].ehps,base.repairs[i].ehps*hp/cycle/res);
    }
  }
});
test('local repairs and membranes preserve faction and deadspace attributes', () => {
  const fit = mod => G.calc(T,G.parseFit('[Paladin, test]\n'+mod,lookup));
  for (const [mod,hp,ms] of [['Large Armor Repairer II',920,15000],['Imperial Navy Large Armor Repairer',1035,15000],['Core X-Type Large Armor Repairer',1288,15000],['X-Large Shield Booster II',690,5000],['Caldari Navy X-Large Shield Booster',630,4000],['Pith X-Type X-Large Shield Booster',924,4000]]) {
    const r=fit(mod).repairs[0];
    close(r.hp,hp*(r.layer==='a'?1.375:1));
    close(r.cycle,ms*(r.layer==='a'?.75:1));
  }
  assert.ok(fit('Imperial Navy Multispectrum Energized Membrane').tank.a.res[0] < fit('Multispectrum Energized Membrane II').tank.a.res[0]);
});

test('SDE group 63 uses structureDamageAmount, repair skills and Bastion duration only', () => {
  const calc = mod => G.calc(T, G.parseFit('[Paladin, test]\n' + mod,lookup));
  const base = calc('Small Hull Repairer I').repairs[0];
  assert.equal(base.type,524); assert.equal(base.layer,'h');
  close(base.hp,25); close(base.cycle,30000*.75);
  const b = calc('Small Hull Repairer I\nBastion Module I').repairs[0];
  close(b.hp,25); close(b.cycle,18000); close(b.ehps,base.ehps/.8/.7);
  assert.equal(calc('Small Hull Repairer II').repairs[0].hp,30);
  assert.equal(calc('Small Hull Repairer II /offline').repairs.length,0);
  assert.equal(T.t.filter(x=>x[1]===63).length,25);
});
test('floating point rounding does not delay a repair completed exactly on a volley',()=>{
  const layer = hp=>({hp,res:[1,1,1,1]});
  const c = {tank:{s:layer(10),a:layer(80),h:layer(10)},repairs:[{layer:'a',hp:80,cycle:18000.000000000004}]};
  assert.equal(G.withRepairs(c,2,{cycle:18000,volley:[50,0,0,0]},18),2);
});

test('incomplete victim or attacker prices and unsupported fits cannot produce a low-risk badge', () => {
  const gk = G.PRESETS.map(p => Object.assign(G.gankerOf(T, p, lookup), { cost: 20e6 }));
  const fit = line => G.parseFit('[Obelisk, x]\n' + line, lookup);
  const p = fit('Reinforced Bulkheads II');
  const noRating = r => assert.ok(r.bands.every(b => b.verdict === null));
  for (const missing of [null, 0, NaN, -1, Infinity]) {
    const result = G.assess(T, p, gk, id => id === p.ship ? 1e6 : missing, 1e9);
    noRating(result);
    assert.equal(result.loot, null);
  }
  noRating(G.assess(T, fit('Unknown module'), gk, () => 1e6, 0));
  noRating(G.assess(T, fit('Abyssal Damage Control'), gk, () => 1e6, 0));
  gk[0].cost = null;
  noRating(G.assess(T, p, gk, () => 1e6, 0));
});

test('normal fit is rated, unavailable cargo prices or quantities never imply free cargo', () => {
  const gk = G.PRESETS.map(p => Object.assign(G.gankerOf(T, p, lookup), {cost:20e6}));
  const parse = cargo => G.parseFit('[Obelisk, example]\nReinforced Bulkheads II\n\n'+cargo, lookup);
  const p = parse('Tritanium x1,000');
  const rated = G.assess(T,p,gk,()=>1000,0);
  assert.equal(rated.cargo,1e6);
  assert.ok(rated.bands.every(b=>b.verdict));
  for (const missing of [null,0,NaN,Infinity,-1]) {
    const result=G.assess(T,p,gk,id=>id===lookup('Tritanium')?missing:1000,2e9);
    assert.equal(result.loot,null);
    assert.ok(result.bands.every(b=>b.verdict===null));
  }
  for(const line of ['Abyssal Damage Control x1','Tritanium x0','Tritanium x99999999999999999999']) {
    const result=G.assess(T,parse(line),gk,()=>1000,0);
    assert.equal(result.loot,null,line);
    assert.ok(result.bands.every(b=>b.verdict===null),line);
  }
  for(const amount of [-1,NaN,Infinity]) assert.equal(G.assess(T,p,gk,()=>1000,amount).loot,null);
});

test('fitted rigs count toward the fit but never toward the expected drop', () => {
  const rig = G.rigTest(I);
  for (const n of ['Large Trimark Armor Pump I', 'Medium Core Defense Field Extender II', 'Small Hybrid Collision Accelerator I', 'Large Cargohold Optimization I']) {
    assert.ok(lookup(n), n);
    assert.strictEqual(rig(lookup(n)), true, n);
  }
  for (const n of ['Damage Control II', 'Reinforced Bulkheads II', 'Large Shield Extender II', 'Void S', 'Tritanium']) assert.strictEqual(rig(lookup(n)), false, n);
  const p = G.parseFit('[Obelisk, x]\nReinforced Bulkheads II\nReinforced Bulkheads II\nLarge Cargohold Optimization I\nLarge Cargohold Optimization I\nLarge Cargohold Optimization I\n', lookup);
  const w = G.worth(p, () => 1e6, T, I);
  assert.strictEqual(w.mods, 5e6);
  assert.strictEqual(w.rigs, 3e6);
  const gk = G.PRESETS.map((pr) => G.gankerOf(T, pr, lookup)).filter(Boolean).map((x) => Object.assign(x, { cost: 10e6 }));
  const r = G.assess(T, p, gk, () => 1e6, 100e6, null, 'mid', { items: I });
  // two bulkheads and the 100M cargo, halved; the three rigs are gone with the ship
  close(r.loot, (2e6 + 100e6) / 2);
  // with no item data nothing is taken for a rig (the old count)
  close(G.assess(T, p, gk, () => 1e6, 100e6, null, 'mid').loot, (5e6 + 100e6) / 2);
});

test('CONCORD can be counted 1 or 2 s before the wiki time, and the bands use it', () => {
  assert.deepStrictEqual(G.EARLY, [0, 1, 2, -5]);
  assert.strictEqual(G.concordSecs(19, 0), 19);
  assert.strictEqual(G.concordSecs(19, 2), 17);
  assert.strictEqual(G.concordSecs(6, '1'), 5);
  assert.strictEqual(G.concordSecs(6, 5), 6);
  assert.strictEqual(G.concordSecs(6), 6);
  const gk = G.PRESETS.map((pr) => G.gankerOf(T, pr, lookup)).filter(Boolean).map((x) => Object.assign(x, { cost: 10e6 }));
  const p = G.parseFit('[Obelisk, x]\nReinforced Bulkheads II\nReinforced Bulkheads II\nReinforced Bulkheads II', lookup);
  const wiki = G.assess(T, p, gk, () => 1e6, 1e9, null, 'mid', { items: I });
  const two = G.assess(T, p, gk, () => 1e6, 1e9, null, 'mid', { items: I, early: 2 });
  assert.deepStrictEqual(wiki.bands.map((b) => b.t), [19, 14, 10, 7, 6]);
  assert.deepStrictEqual(two.bands.map((b) => b.t), [17, 12, 8, 5, 4]);
  // less time before CONCORD lands never takes fewer ships
  two.bands.forEach((b, i) => assert.ok(b.best.n >= wiki.bands[i].best.n, b.k));
  assert.ok(two.bands.some((b, i) => b.best.n > wiki.bands[i].best.n));
});

test('gank page: the CONCORD arrival choice has its words in every language', () => {
  const src = read('app/i18n.js');
  for (const k of ['gr.concordL', 'gr.concordO.0', 'gr.concordO.1', 'gr.concordO.2', 'gr.concordO.pull']) {
    const m = new RegExp("'" + k.replace(/\./g, '\\.') + "': \\[([^\\]]*)\\]").exec(src);
    assert.ok(m, k);
    assert.strictEqual(m[1].split(/',\s*'/).length, 7, k);
  }
  const g = read('app/gank.js');
  assert.ok(g.includes("api.save('gankConcord'") && g.includes("api.load('gankConcord'"));
});

test('CONCORD pulled away first: about 5 s later in every band, never fewer ships', () => {
  assert.strictEqual(G.concordSecs(19, -5), 24);
  assert.strictEqual(G.concordSecs(6, '-5'), 11);
  assert.strictEqual(G.concordSecs(6, -3), 6);
  const gk = G.PRESETS.map((pr) => G.gankerOf(T, pr, lookup)).filter(Boolean).map((x) => Object.assign(x, { cost: 10e6 }));
  const p = G.parseFit('[Obelisk, x]\nReinforced Bulkheads II\nReinforced Bulkheads II\nReinforced Bulkheads II', lookup);
  const wiki = G.assess(T, p, gk, () => 1e6, 1e9, null, 'mid', { items: I });
  const pull = G.assess(T, p, gk, () => 1e6, 1e9, null, 'mid', { items: I, early: -5 });
  assert.deepStrictEqual(pull.bands.map((b) => b.t), [24, 19, 15, 12, 11]);   // 24, 19 and 11 are the wiki's own figures
  pull.bands.forEach((b, i) => assert.ok(b.best.n <= wiki.bands[i].best.n, b.k));
  assert.ok(pull.bands.some((b, i) => b.best.n < wiki.bands[i].best.n));
  const g = read('app/gank.js');
  assert.ok(g.includes("'gr.concordO.' + earlyKey(k)"));
});

test('security bands stop at 0.9: no 1.0 row, since nobody can gank in 1.0', () => {
  assert.deepStrictEqual(G.SECS.map((s) => s.k), ['0.5', '0.6', '0.7', '0.8', '0.9']);
  const b = (...k) => k.map((x) => ({ k: x }));
  assert.strictEqual(G.span(b('0.9')), '0.9');
  assert.strictEqual(G.span(b('0.7', '0.8', '0.9')), '0.7~0.9');
  assert.strictEqual(G.span(b('0.5')), '0.5');
  const g = read('app/gank.js');
  assert.ok(!g.includes("'0.9 · 1.0'") && !g.includes("'1.0'"));
});

test('align time: ln 4 x mass x agility with skills V, nanofibers and rigs; prop modules off; insta-warp at 2 s', () => {
  const al = (fit) => G.alignOf(T, G.parseFit(fit, lookup));
  // Atron: 1,050,000 kg, agility 2.8 x 0.75 (Evasive Maneuvering V) x 0.9 (Spaceship Command V)
  const bare = al('[Atron, x]');
  close(bare.secs, Math.log(4) * 1050000 * 2.8 * 0.75 * 0.9 / 1e6);
  assert.strictEqual(bare.ticks, 3);
  assert.strictEqual(bare.insta, false);
  const fast = al('[Atron, x]\nNanofiber Internal Structure II\nNanofiber Internal Structure II\nInertial Stabilizers II\n' +
    'Small Low Friction Nozzle Joints I\nSmall Low Friction Nozzle Joints I\nSmall Low Friction Nozzle Joints I');
  assert.ok(fast.secs < bare.secs && fast.secs <= 2);
  assert.strictEqual(fast.insta, true);
  assert.strictEqual(fast.ticks, Math.ceil(fast.secs));
  // a plate adds mass, a microwarpdrive does not count (it is off while aligning)
  assert.ok(al('[Rifter, x]\n200mm Steel Plates II').secs > al('[Rifter, x]').secs);
  close(al('[Atron, x]\n5MN Microwarpdrive II').secs, bare.secs);
  // freighters stay far from insta-warp
  assert.ok(al('[Obelisk, x]').secs > 20);
  // no mass or agility in the data: no align line
  assert.strictEqual(G.alignOf({ a: [], e: [], t: [[608, 324, 6, [], []]] }, { ship: 608, mods: [] }), null);
  // the verdict does not move with align: an insta-warp Atron with a fat hold still reads by tank and drop
  const gk = G.PRESETS.map((pr) => G.gankerOf(T, pr, lookup)).filter(Boolean).map((x) => Object.assign(x, { cost: 10e6 }));
  const p = G.parseFit('[Atron, x]\nNanofiber Internal Structure II\nNanofiber Internal Structure II\nInertial Stabilizers II\n' +
    'Small Low Friction Nozzle Joints I\nSmall Low Friction Nozzle Joints I\nSmall Low Friction Nozzle Joints I', lookup);
  const r = G.assess(T, p, gk, () => 1e6, 96e6, null, 'mid', { items: I });
  assert.strictEqual(r.align.insta, true);
  assert.strictEqual(G.tone(r.bands[0].verdict), 'high');
});

test('gank page: the align line and the insta-warp warning have their words in every language', () => {
  const src = read('app/i18n.js');
  for (const k of ['gr.align', 'gr.insta']) {
    const m = new RegExp("'" + k.replace(/\./g, '\\.') + "': \\[([^\\]]*)\\]").exec(src);
    assert.ok(m, k);
    assert.strictEqual(m[1].split(/',\s*'/).length, 7, k);
  }
  assert.ok(read('tools/build_tank.py').includes("'mass', 'agility'"));
});

test('tactical destroyers: the defense mode cuts the damage taken by a third, the propulsion mode the align time', () => {
  const HULLS = { Confessor: ['a'], Svipul: ['s', 'a'], Jackdaw: ['s'], Hecate: ['a', 'h'], Skua: ['s'] };
  assert.strictEqual(T.m.length, 5);
  for (const [n, layers] of Object.entries(HULLS)) {
    const p = G.parseFit('[' + n + ', x]\nDamage Control II\nMultispectrum Energized Membrane II\nMultispectrum Shield Hardener II', lookup), M = G.modesOf(T, p.ship);
    assert.ok(M && M.d && M.p && M.s === 0, n);
    const plain = G.calc(T, p).tank, def = G.calc(T, Object.assign({ mode: M.d }, p)).tank, run = G.calc(T, Object.assign({ mode: M.p }, p)).tank;
    for (const L of ['s', 'a', 'h']) {
      assert.strictEqual(def[L].hp, plain[L].hp);
      def[L].res.forEach((x, i) => close(x, plain[L].res[i] / (layers.includes(L) ? 1.5 : 1)));   // not stacking-penalized against hardeners
      run[L].res.forEach((x, i) => close(x, plain[L].res[i]));
    }
    const align = (mode) => G.alignOf(T, Object.assign({}, p, { mode })).secs;
    close(align(M.d), align(0));
    close(align(M.p), align(0) / (n === 'Confessor' || n === 'Svipul' ? 1.5 : 3));
  }
  // the Hecate's armor repairers also cycle faster in defense mode
  const h = G.parseFit('[Hecate, x]\nSmall Armor Repairer II', lookup), cycle = (mode) => G.calc(T, Object.assign({}, h, { mode })).repairs[0].cycle;
  close(cycle(G.modesOf(T, h.ship).d), cycle(0) / 1.5);
  // other hulls have no modes, nor does a data file from before them
  assert.strictEqual(G.modesOf(T, lookup('Catalyst')), null);
  assert.strictEqual(G.modesOf(T, lookup('Tengu')), null);
  assert.strictEqual(G.modesOf({ a: [], e: [], t: [] }, lookup('Hecate')), null);
});

test('tactical destroyers: more gank ships in defense mode, and the mode never counts as an unpriced item', () => {
  const p = G.parseFit('[Svipul, x]\nDamage Control II\nGyrostabilizer II\nGyrostabilizer II\nMedium Shield Extender II\nMedium Shield Extender II\nMultispectrum Shield Hardener II', lookup);
  const gk = G.PRESETS.map((pr) => G.gankerOf(T, pr, lookup)).filter(Boolean).map((x) => Object.assign(x, { cost: 10e6 }));
  const go = (mode) => G.assess(T, Object.assign({}, p, { mode }), gk, () => 1e6, 0, null, 'none', { items: I });
  const a = go(0), b = go(G.modesOf(T, p.ship).d), n = (r) => r.bands[0].opts.reduce((s, o) => s + o.n, 0);
  assert.ok(b.ehp > a.ehp * 1.4 && n(b) > n(a));
  assert.strictEqual(b.worth.unpriced, 0);
  assert.strictEqual(b.worth.mods, a.worth.mods);
  for (const k of ['gr.mode', 'gr.mode.d', 'gr.mode.s', 'gr.mode.p', 'gr.modeNote']) assert.strictEqual(require('../app/i18n.js')[k].length, 7, k);
});
