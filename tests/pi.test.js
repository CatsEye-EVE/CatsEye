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
  (src.match(/'pi\.(sellS|sellB|matsB|matsO|tagMine|tagBuy|zoneHs|zonePc|zoneNpc|skillsBad|skillsWait|skEdit|skLv)'/g) || []).forEach((m) => keys.add(m.slice(1, -1)));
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
