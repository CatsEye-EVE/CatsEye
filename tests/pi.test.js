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
  const cfg = Object.assign({}, pi.DEF, { zone: 'pc', owner: 10, sell: 'sell', mats: 'buy', nFac: 10, ic: 5 });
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
  // own inputs: no price, customs out of the planet they came from and into this one
  const own = pi.row(out, prices, Object.assign({}, cfg, { mats: 'own' }), fee);
  near(own.cost, 0);
  near(own.tax, 3600 + 2 * 40 * 400 * 0.1 * 1.5);
  // selling into buy orders: no broker fee
  near(pi.row(out, prices, Object.assign({}, cfg, { sell: 'buy' }), fee).revenue, 9000 * 5 * 0.95);
  // a missing price is flagged and sorted last
  delete prices[out];
  assert.strictEqual(pi.row(out, prices, cfg, fee).missing, true);
  const list = pi.rows(2, prices, cfg, fee);
  assert.strictEqual(list[list.length - 1].missing, true);
});

test('skills from the ESI answer', () => {
  const body = { skills: [{ skill_id: 2505, active_skill_level: 4, trained_skill_level: 5 }, { skill_id: 2495, active_skill_level: 3 }, { skill_id: 16622, trained_skill_level: 2 }] };
  assert.deepStrictEqual(pi.skillLevels(body), { cc: 4, ic: 3, cce: 0, acc: 2, br: 0 });
  assert.deepStrictEqual(pi.skillLevels(null), { cc: 0, ic: 0, cce: 0, acc: 0, br: 0 });
});

test('saved settings are checked', () => {
  const c = pi.readCfg({ zone: 'moon', tier: 9, owner: 500, cc: 7, pads: -1, p0: 'a', sell: 'buy', char: 'x' });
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
  (src.match(/'pi\.(sellS|sellB|matsB|matsO|matsOwn|zoneHs|zonePc|zoneNpc|skillsOk|skillsBad|skillsWait)'/g) || []).forEach((m) => keys.add(m.slice(1, -1)));
  Object.keys(pi.PLANETS).forEach((p) => keys.add('pi.pl.' + p));
  assert.ok(keys.size > 30);
  keys.delete('pi.pl.');   // t('pi.pl.' + planet), added above
  const missing = [...keys].filter((k) => !Array.isArray(T[k]));
  assert.deepStrictEqual(missing, []);
});
