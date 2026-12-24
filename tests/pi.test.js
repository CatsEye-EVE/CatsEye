// app/pi.js: PI profit page (customs, factories per planet, one product's hourly profit, ESI skills, recipe data)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const pi = require('../app/pi.js');
const T = require('../app/i18n.js');

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b);

test('customs rate by office', () => {
  near(pi.taxRate('hs', 5, 0), 0.15);
  near(pi.taxRate('hs', 5, 5), 0.10);
  near(pi.taxRate('hs', 0, 5), 0.05);
  near(pi.taxRate('pc', 10, 5), 0.10);   // skills do nothing outside high-sec
  near(pi.taxRate('npc', 0, 0), 0.17);
  near(pi.taxRate('hs', 'x', 9), 0.05);   // bad input stays in range
});

test('planets and factories per planet', () => {
  assert.strictEqual(pi.planets(0), 1);
  assert.strictEqual(pi.planets(5), 6);
  assert.strictEqual(pi.planets(9), 6);
  assert.strictEqual(pi.factories(2, 0, 1), 0);   // a bare command center holds no launchpad and factory
  assert.ok(pi.factories(2, 5, 1) > pi.factories(2, 4, 1));
  assert.ok(pi.factories(2, 5, 1) > pi.factories(2, 5, 2));
  assert.ok(pi.factories(1, 5, 1) > pi.factories(4, 5, 1));
  assert.strictEqual(pi.perPlanet(2, Object.assign({}, pi.DEF, { nFac: 7 })), 7);
  assert.strictEqual(pi.perPlanet(1, Object.assign({}, pi.DEF, { p0: 12000 })), 2);
});

test('one P2 product: revenue, inputs, customs', () => {
  const r2 = pi.RECIPES.filter((r) => pi.ITEMS.find((i) => i[0] === r[0])[1] === 2)[0];
  const [out, qty, cycle, inputs] = r2;
  assert.strictEqual(qty, 5); assert.strictEqual(cycle, 3600); assert.strictEqual(inputs.length, 2);
  const prices = { [out]: { sell: 10000, buy: 9000 } };
  inputs.forEach(([id]) => { prices[id] = { sell: 500, buy: 450 }; });
  const cfg = Object.assign({}, pi.DEF, { zone: 'pc', owner: 10, sell: 'sell', mats: 'buy', nFac: 10, ic: 5, from: 1 });
  const fee = { tax: 0.05, broker: 0.02 };
  const r = pi.row(out, prices, cfg, fee);
  near(r.revenue, 10000 * 5 * 0.93);
  near(r.cost, 2 * 40 * 500);
  near(r.tax, 5 * 7200 * 0.1 + 2 * 40 * 400 * 0.1 * 0.5);
  near(r.profit, 1300);
  near(r.unit, 260);
  near(r.margin, 1300 / 50000);
  near(r.perDay, 1300 * 10 * 6 * 24);
  assert.strictEqual(r.missing, false);
  near(r.units, 5 * 10 * 6 * 24);
  // made from mined P0: no input price, the P1 pays customs out of its planet and into this one
  const own = pi.row(out, prices, Object.assign({}, cfg, { from: 0 }), fee);
  assert.strictEqual(own.from, 0);
  near(own.cost, 0);
  near(own.tax, 3600 + 2 * 40 * 400 * 0.1 * 1.5);
  // the planets also run the P1 step, so fewer P2 a day
  const p1h = inputs.reduce((h, [id, q]) => {
    const rr = pi.RECIPES.find((x) => x[0] === id);
    return h + rr[3].reduce((a, x) => a + x[1], 0) * (q / 5) / rr[1] / cfg.p0;
  }, 0);
  near(pi.planetHours(out, 1, Object.assign({}, cfg, { from: 0 })), 1 / 5 / 10 + p1h);
  near(own.units, 6 * 24 / (1 / 5 / 10 + p1h));
  near(own.perDay, own.unit * own.units);
  // selling into buy orders: no broker fee
  near(pi.row(out, prices, Object.assign({}, cfg, { sell: 'buy' }), fee).revenue, 9000 * 5 * 0.95);
  // a missing price is flagged and sorted last
  delete prices[out];
  assert.strictEqual(pi.row(out, prices, cfg, fee).missing, true);
  const list = pi.rows(2, prices, cfg, fee);
  assert.strictEqual(list[list.length - 1].missing, true);
});

test('starting tier is kept below the product', () => {
  const p1 = pi.ITEMS.find((i) => i[1] === 1)[0], p4 = pi.ITEMS.find((i) => i[1] === 4)[0];
  assert.strictEqual(pi.fromFor(p1, { from: 3 }), 0);
  assert.strictEqual(pi.fromFor(p4, { from: 3 }), 3);
  assert.strictEqual(pi.fromFor(p4, { from: 9 }), 3);
  assert.strictEqual(pi.fromFor(p4, { from: -2 }), 0);
});

test('material list down to P0, with volumes', () => {
  const p4 = pi.RECIPES.find((r) => pi.ITEMS.find((i) => i[0] === r[0])[1] === 4)[0];
  const root = pi.tree(p4, 1, 0);
  assert.strictEqual(root.how, 'make');
  near(root.vol, pi.VOL[4]);
  const sums = pi.totals(root);
  assert.deepStrictEqual(Object.keys(sums).sort(), ['0', '1', '2', '3']);
  Object.keys(sums).forEach((k) => near(sums[k].vol, sums[k].qty * pi.VOL[k]));
  let leaves = 0;
  (function walk(n) { if (!n.kids.length && n !== root) { leaves++; assert.ok(n.how === 'mine' || n.tier === 0 && false || n.how === 'buy'); } n.kids.forEach(walk); })(root);
  assert.ok(leaves > 0);
  // buying the P3: the list stops there
  const bought = pi.tree(p4, 1, 3);
  bought.kids.forEach((k) => { assert.strictEqual(k.kids.length, 0); if (k.tier === 3) assert.strictEqual(k.how, 'buy'); });
  assert.ok(!pi.totals(bought)[0] || bought.kids.some((k) => k.tier === 1));
  // the amounts the list is shown for
  const cfg = Object.assign({}, pi.DEF, { tb: 'one' });
  assert.strictEqual(pi.treeQty(p4, cfg), 1);
  near(pi.treeQty(p4, Object.assign({}, cfg, { tb: 'day' })), pi.unitsPerDay(p4, cfg));
});

// the planets of systems, from the app's own file
const SYS = (() => { const x = fs.readFileSync(path.join(__dirname, '..', 'data', 'sysinfo.js'), 'utf8'); return JSON.parse(x.slice(x.indexOf('=') + 1).trim().replace(/;$/, '')); })();
const planetsOf = (...ids) => pi.addPlanets(ids.map((id) => pi.planetCount(SYS.s[id][0], SYS.pt)));
const itemId = (name) => pi.ITEMS.find((i) => i[3] === name)[0], names = (ids) => ids.map((id) => pi.ITEMS.find((i) => i[0] === id)[3]);
const mined = Object.assign({}, pi.DEF, { from: 0, ic: 5 }), RAKAPAS = 30045349, IWISODA = 30045351;

test('planets of a system by type; shattered and scorched ones take no colony', () => {
  assert.deepStrictEqual(planetsOf(RAKAPAS), { gas: 2, oceanic: 1, barren: 3 });
  assert.deepStrictEqual(planetsOf(RAKAPAS, IWISODA), { gas: 4, oceanic: 2, barren: 4, ice: 1, lava: 1, plasma: 2 });
  assert.deepStrictEqual(pi.planetCount([0, 2, 1, 1, 2, 1], [[2016], [30889], [73911]]), { barren: 2 });
  // every planet type of the data is known, or one of those two
  SYS.pt.forEach((t) => assert.ok(pi.PTYPE[t[0]] || t[0] === 30889 || t[0] === 73911, 'planet type ' + t[0]));
  Object.values(pi.PTYPE).forEach((k) => assert.ok(pi.PLANETS[k], k));
});

test('only what the planets of the chosen systems can make stays', () => {
  const one = planetsOf(RAKAPAS), two = planetsOf(RAKAPAS, IWISODA), count = (av, cfg) => [1, 2, 3, 4].map((t) => pi.makeable(t, cfg, av).length);
  assert.deepStrictEqual(count(one, mined), [10, 13, 5, 0]);
  assert.deepStrictEqual(count(two, mined), [14, 21, 15, 4]);
  assert.deepStrictEqual(count(null, mined), [15, 24, 21, 8]);   // no system: everything
  assert.deepStrictEqual(count({}, mined), [0, 0, 0, 0]);   // no planet that takes a colony
  // against the P0 lists: a P1 stays when a planet has its P0, a P2 when both its P1 do
  const has = new Set(Object.keys(one).flatMap((k) => pi.PLANETS[k])), p1 = pi.RECIPES.filter((r) => pi.ITEMS.find((i) => i[0] === r[0])[1] === 1 && has.has(r[3][0][0])).map((r) => r[0]);
  assert.deepStrictEqual(pi.makeable(1, mined, one), p1);
  assert.deepStrictEqual(pi.makeable(2, mined, one), pi.RECIPES.filter((r) => pi.ITEMS.find((i) => i[0] === r[0])[1] === 2 && r[3].every((x) => p1.includes(x[0]))).map((r) => r[0]));
  // bought inputs need no P0, but a P4 factory still needs a barren or temperate planet
  const buy = Object.assign({}, mined, { from: 1 });
  assert.deepStrictEqual(count({ gas: 1 }, buy), [5, 24, 21, 0]);
  assert.deepStrictEqual(count({ gas: 1, temperate: 1 }, buy)[3], 8);
  // P0 enough for a P4 and nowhere to put the factory
  const all = Object.fromEntries(Object.keys(pi.PLANETS).map((k) => [k, 1]));
  assert.strictEqual(pi.canMake(itemId('Nano-Factory'), mined, all), true);
  assert.ok(names(pi.makeable(4, mined, Object.assign({}, all, { barren: 0, temperate: 0 }))).length === 0);
});

test('the day stops at the planets there are', () => {
  const plenty = Object.fromEntries(Object.keys(pi.PLANETS).map((k) => [k, 9]));
  pi.RECIPES.forEach(([id]) => near(pi.unitsPerDay(id, mined, plenty), pi.unitsPerDay(id, mined)));   // enough of each: no change
  // water alone, on two planets that have it and six colonies: 12000 P0 an hour each
  const water = itemId('Water');
  near(pi.unitsPerDay(water, mined, { ice: 2, lava: 5 }), 2 * 24 * 12000 / 3000 * 20);
  near(pi.unitsPerDay(water, mined, { ice: 9 }), 6 * 24 * 12000 / 3000 * 20);
  // both P0 of this one come from the single oceanic planet of Rakapas: 16 P1, 2400 P0, a fifth of an hour each
  near(pi.unitsPerDay(itemId('Genetically Enhanced Livestock'), mined, planetsOf(RAKAPAS)), 120);
  // P4 from bought P3: only the barren planet counts
  const p4 = itemId('Broadcast Node'), buy = Object.assign({}, mined, { from: 3 });
  near(pi.unitsPerDay(p4, buy, { gas: 5, barren: 1 }) * 6, pi.unitsPerDay(p4, buy));
  assert.strictEqual(pi.unitsPerDay(p4, buy, { gas: 5 }), 0);
  // the row and the material list go by it too
  const prices = Object.fromEntries(pi.allTypes().map((id) => [id, { sell: 1000, buy: 900 }])), fee = { tax: 0, broker: 0 }, av = planetsOf(RAKAPAS);
  const list = pi.rows(2, prices, mined, fee, av);
  assert.strictEqual(list.length, 13);
  list.forEach((r, i) => { near(r.units, pi.unitsPerDay(r.id, mined, av)); near(r.perDay, r.unit * r.units); if (i) assert.ok(list[i - 1].perDay >= r.perDay); });
  near(pi.treeQty(list[0].id, Object.assign({}, mined, { tb: 'day' }), av), list[0].units);
});

test('the chosen systems are saved with the other settings', () => {
  assert.deepStrictEqual(pi.readCfg({}).sys, []);   // settings from before
  assert.deepStrictEqual(pi.readCfg({ sys: 'x' }).sys, []);
  assert.deepStrictEqual(pi.readCfg({ sys: [RAKAPAS, '30045351', RAKAPAS, 5, null, 'a', 31000021, 1e12, 30000001.5] }).sys, [RAKAPAS, IWISODA, 31000021]);
  assert.strictEqual(pi.readCfg({ sys: Array.from({ length: 50 }, (_, i) => 30000001 + i) }).sys.length, 20);
  const a = pi.readCfg({}); a.sys.push(1);
  assert.deepStrictEqual(pi.DEF.sys, []);
});

test('hauling: the product to the hub, bought inputs to the planets', () => {
  const coolant = itemId('Coolant'), prices = Object.fromEntries(pi.allTypes().map((id) => [id, { sell: 1000, buy: 900 }])), fee = { tax: 0.03, broker: 0.01 };
  const at = (more) => pi.row(coolant, prices, Object.assign({}, mined, more), fee);
  near(at({}).haul, 0);
  near(at({ haul: 800 }).haul, 5 * 0.75 * 800);   // mined: only the product travels
  near(at({ haul: 800, from: 1 }).haul, 5 * 0.75 * 800 + 80 * 0.19 * 800);   // the P1 comes from the hub
  near(at({}).profit - at({ haul: 800 }).profit, at({ haul: 800 }).haul);
  assert.strictEqual(pi.readCfg({ haul: 'x' }).haul, 0); assert.strictEqual(pi.readCfg({ haul: -5 }).haul, 0); assert.strictEqual(pi.readCfg({ haul: 750.5 }).haul, 750.5);
});

test('fees come from the market tab once it has some, or from the skills on the page', () => {
  const M = require('../app/mkt.js'), own = Object.assign({}, pi.DEF, { acc: 3, br: 2 });
  const saved = { v: 2, on: false, acc: 5, br: 4, hubs: { jita: { fs: 6, cs: 8 }, amarr: { st: true, own: 1 } } };
  assert.deepStrictEqual(pi.feesFor(own, null, M), { tax: M.salesTax(3), broker: M.brokerFee(2, 0, 0) });
  // the market's: standings, a structure of one's own, and also when the tab leaves fees out of its margins
  assert.deepStrictEqual(pi.feesFor(own, saved, M), { tax: M.salesTax(5), broker: M.brokerFee(4, 6, 8) });
  assert.deepStrictEqual(pi.feesFor(Object.assign({}, own, { hub: 'amarr' }), saved, M).broker, M.structureFee(1));
  assert.deepStrictEqual(pi.feesFor(Object.assign({}, own, { fee: 'own' }), saved, M), { tax: M.salesTax(3), broker: M.brokerFee(2, 0, 0) });
  assert.deepStrictEqual(pi.feesFor(Object.assign({}, own, { fee: 'mkt' }), null, M), { tax: M.salesTax(5), broker: M.brokerFee(5, 0, 0) });
  assert.strictEqual(pi.readCfg({ fee: 'x' }).fee, '');
});

test('the board: what a product takes and what it goes into', () => {
  const id = itemId, c = pi.chainOf(id('Coolant'), 0);
  assert.deepStrictEqual(c.need, { [id('Coolant')]: 1, [id('Electrolytes')]: 8, [id('Water')]: 8, [id('Ionic Solutions')]: 1200, [id('Aqueous Liquids')]: 1200 });
  assert.ok(c.used[id('Condensates')] && c.used[id('Supercomputers')] && c.used[id('Wetware Mainframe')] && !c.used[id('Broadcast Node')]);
  assert.deepStrictEqual(Object.keys(pi.chainOf(id('Coolant'), 1).need).length, 3);   // P1 bought: no P0
  // the same raw material on several branches is one amount, as in the material list
  pi.RECIPES.forEach(([x]) => { const sums = pi.totals(pi.tree(x, 1, 0)), need = pi.chainOf(x, 0).need; Object.values(sums).forEach((g) => Object.keys(g.items).forEach((k) => near(need[k], g.items[k]))); });
  assert.deepStrictEqual(pi.chainOf(id('Nano-Factory'), 0).used, {});
  assert.deepStrictEqual(Object.keys(pi.chainOf(id('Noble Gas'), 0).need), [String(id('Noble Gas'))]);
  assert.strictEqual(pi.readCfg({ view: 'x' }).view, 'table');
});

test('the board: which material goes into what, in branches', () => {
  const id = itemId, L = pi.links(id('Sterile Conduits'), 0);
  assert.deepStrictEqual(names(L.inputs), ['Smartfab Units', 'Vaccines', 'Water']);
  assert.deepStrictEqual(L.of[id('Viral Agent')], [1]); assert.deepStrictEqual(L.of[id('Aqueous Liquids')], [2]);
  assert.ok(L.edges.some((e) => e[0] === id('Water') && e[1] === id('Sterile Conduits') && e[2].join() === '2'));
  // shared by two branches: both on the box and on its line
  const D = pi.links(id('Integrity Response Drones'), 0);
  assert.deepStrictEqual(D.of[id('Oxygen')], [0, 2]);
  assert.deepStrictEqual(D.edges.find((e) => e[0] === id('Noble Gas'))[2], [0, 2]);
  assert.strictEqual(D.edges.filter((e) => e[0] === id('Oxygen')).length, 2);   // into two products, one branch each
  pi.RECIPES.forEach(([x]) => {
    const G = pi.links(x, 0), need = pi.chainOf(x, 0).need, rank = pi.rankOf(G, x);
    assert.ok(G.inputs.length <= 3, 'three branch colours are enough');
    // the lit boxes and the lines are the recipes', each once
    assert.deepStrictEqual(Object.keys(G.of).sort(), Object.keys(need).filter((k) => +k !== x).sort());
    assert.strictEqual(new Set(G.edges.map((e) => e[0] + '>' + e[1])).size, G.edges.length);
    G.edges.forEach(([a, z, br]) => { assert.ok(pi.RECIPES.find((r) => r[0] === z)[3].some((i) => i[0] === a)); br.forEach((b) => assert.ok(G.of[a].includes(b))); });
    Object.keys(need).forEach((k) => assert.ok(rank[k] >= 0 && rank[k] < 1, 'a place for ' + k));
  });
  // bought from P2 on: nothing below
  assert.deepStrictEqual(Object.keys(pi.links(id('Vaccines'), 2).of).length, 2);
  assert.deepStrictEqual(pi.links(id('Noble Gas'), 0).edges, []);
  // one input followed: what it takes and what it ends up in
  assert.deepStrictEqual(names(Object.keys(pi.trace(L, id('Viral Agent'))).map(Number)).sort(), ['Bacteria', 'Biomass', 'Microorganisms', 'Planktic Colonies', 'Sterile Conduits', 'Vaccines', 'Viral Agent']);
});

test('skills from the ESI answer', () => {
  const body = { skills: [{ skill_id: 2505, active_skill_level: 4, trained_skill_level: 5 }, { skill_id: 2495, active_skill_level: 3 }, { skill_id: 16622, trained_skill_level: 2 }] };
  assert.deepStrictEqual(pi.skillLevels(body), { cc: 4, ic: 3, cce: 0, acc: 2, br: 0 });
  assert.deepStrictEqual(pi.skillLevels(null), { cc: 0, ic: 0, cce: 0, acc: 0, br: 0 });
});

test('saved settings are checked', () => {
  const c = pi.readCfg({ zone: 'moon', tier: 9, owner: 500, cc: 7, pads: -1, p0: 'a', sell: 'buy', char: 'x', mats: 'own', from: 7 });
  assert.strictEqual(c.mats, 'buy'); assert.strictEqual(c.from, 3);
  assert.strictEqual(pi.readCfg({}).from, 0);
  assert.strictEqual(c.zone, 'hs'); assert.strictEqual(c.tier, pi.DEF.tier); assert.strictEqual(c.owner, 100);
  assert.strictEqual(c.cc, 5); assert.strictEqual(c.pads, 0); assert.strictEqual(c.p0, pi.DEF.p0);
  assert.strictEqual(c.sell, 'buy'); assert.strictEqual(c.char, 0);
});

test('recipe data holds together', () => {
  const tier = {};
  pi.ITEMS.forEach((i) => { tier[i[0]] = i[1]; assert.strictEqual(i.length, 9); i.slice(2).forEach((n) => assert.ok(n)); });
  const counts = [0, 0, 0, 0, 0];
  pi.ITEMS.forEach((i) => counts[i[1]]++);
  assert.deepStrictEqual(counts, [15, 15, 24, 21, 8]);
  assert.strictEqual(pi.RECIPES.length, 68);
  pi.RECIPES.forEach(([out, , , inputs]) => {
    assert.ok(tier[out] >= 1, 'output ' + out);
    inputs.forEach(([id]) => assert.ok(tier[id] != null && tier[id] < tier[out], out + ' <- ' + id));
  });
  Object.values(pi.PLANETS).flat().forEach((id) => assert.strictEqual(tier[id], 0));
  // every P0 is found on some planet
  pi.ITEMS.filter((i) => i[1] === 0).forEach((i) => assert.ok(Object.values(pi.PLANETS).some((l) => l.includes(i[0])), 'P0 ' + i[0]));
  assert.strictEqual(new Set(pi.allTypes()).size, 83);
});

test('every text the page uses is in app/i18n.js', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'pi.js'), 'utf8');
  const keys = new Set((src.match(/t\('(pi\.[\w.]+|util\.pi)'/g) || []).map((m) => m.slice(3, -1)));
  (src.match(/'pi\.(sellS|sellB|matsB|matsO|tagMine|tagBuy|zoneHs|zonePc|zoneNpc|skillsBad|skillsWait|skEdit|skLv|sysLow|sysHigh|sysCap|sysNote|viewTable|viewBoard|traceTip|traceTap)'/g) || []).forEach((m) => keys.add(m.slice(1, -1)));
  Object.keys(pi.PLANETS).forEach((p) => keys.add('pi.pl.' + p));
  assert.ok(keys.size > 30);
  keys.delete('pi.pl.');   // t('pi.pl.' + planet), added above
  const missing = [...keys].filter((k) => !Array.isArray(T[k]));
  assert.deepStrictEqual(missing, []);
});

test('the character comes first and its skills fold into one line once they are applied', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'pi.js'), 'utf8');
  const form = src.slice(src.indexOf('  function form()'), src.indexOf('  function skillMsg()'));
  assert.ok(form.indexOf('data-pi="char"') < form.indexOf('id="piSkd"'));
  assert.match(form, /<details class="pi-skd" id="piSkd"' \+ \(skOpenNow\(\) \? ' open' : ''\)/);
  // folded while a character's skills are in; open with no character or when they could not be read; a hand toggle is kept
  assert.match(src, /function skOpenNow\(\) \{ return skOpen != null \? skOpen : !cfg\.char \|\| skillState === 'bad'; \}/);
  assert.match(src, /addEventListener\('toggle'[^\n]*skOpen = e\.target\.open/);
  // the line says applied, or changed by hand with a way back to the character's levels
  const msg = src.slice(src.indexOf('  function skillMsg()'), src.indexOf('  function loadSkills()'));
  assert.match(msg, /t\('pi\.skAuto'\)/);
  assert.match(msg, /t\('pi\.skChanged'\)/);
  assert.match(msg, /data-pireset/);
  assert.match(msg, /t\('pi\.skPick'\)/);
  assert.match(src, /if \(skillGot\) SK\.forEach\(function \(k\) \{ cfg\[k\] = skillGot\[k\]; \}\);/);
  const css = fs.readFileSync(path.join(__dirname, '..', 'app', 'map.css'), 'utf8');
  for (const k of ['.pi-who', '.pi-char', '.pi-skl', '.pi-skd']) assert.ok(css.includes(k + ' '), k);
});
