// CCP's static data API (sde.evetech.net) in place of the static /universe routes ESI dropped at compatibility date
// 2026-11-19: hull mass for the chain, wormhole regions for My assets, and the places a 3D replay is drawn around.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { read } = require('./helpers.js');

function net(answers) {
  const calls = [];
  const ctx = { URL, Map, Date, Math, Number, Promise, Error, AbortController, setTimeout, clearTimeout,
    fetch: async (url) => {
      calls.push(url);
      const b = answers[url.replace('https://sde.evetech.net/tranquility/latest/', '')];
      return { ok: b !== undefined, status: b === undefined ? 404 : 200, headers: { get: () => null }, json: async () => b };
    } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/net.js'), ctx);
  return { net: ctx.WCNet, calls };
}

test('no page asks ESI for a static route that is gone at the date the app asks with', () => {
  const date = read('app/live.js').match(/compatibility_date=(\d{4}-\d{2}-\d{2})/)[1];
  assert.ok(date >= '2026-11-19');
  const gone = /['"`]\/universe\/(?!ids|names|structures|system_jumps|system_kills)[a-z_]*/g;
  const dir = path.join(__dirname, '..', 'app');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    assert.deepStrictEqual(fs.readFileSync(path.join(dir, f), 'utf8').match(gone), null, f);
  }
  // nor with one put together at run time
  assert.ok(!/'\/universe\/' ?\+/.test(read('app/map.js')));
});

test('one record is one plain GET, asked once at a time, and a wrong table, id or host is refused', async () => {
  const { net: N, calls } = net({ 'types/587.json': { typeID: 587, mass: 1067000 } });
  const [a, b] = await Promise.all([N.sde('types', 587), N.sde('types', '587')]);
  assert.strictEqual(a.mass, 1067000);
  assert.strictEqual(b.mass, 1067000);
  assert.deepStrictEqual(calls, ['https://sde.evetech.net/tranquility/latest/types/587.json']);
  await assert.rejects(N.sde('types', 1), /404/);
  for (const [t, id] of [['../x', 1], ['types', 0], ['types', 'x'], ['types', -1], ['', 5]]) await assert.rejects(N.sde(t, id), /unexpected record/);
  await assert.rejects(N.publicJson('https://sde.evetech.net.example.com/tranquility/latest/types/587.json'), /unexpected origin/);
  await assert.rejects(N.publicJson('http://sde.evetech.net/tranquility/latest/types/587.json'), /unexpected origin/);
  assert.strictEqual(calls.length, 2);
});

test('the chain takes a hull mass from the static data once and keeps it', async () => {
  const src = read('app/chain.js'), at = src.indexOf('  function massOf(id) {'), end = src.indexOf('  function charsAt(id)', at);
  assert.ok(at > 0 && end > at);
  const asked = [], saved = [];
  const ctx = { Promise, shipKg: {}, kgReq: {}, api: { save: (k, v) => saved.push([k, Object.assign({}, v)]) },
    root: { fetch: () => { throw new Error('direct fetch'); }, WCNet: { sde: (t, id) => { asked.push(t + '/' + id); return id === 670 ? Promise.resolve({ mass: 32000 }) : Promise.reject(new Error('ESI 404')); } } } };
  vm.createContext(ctx);
  vm.runInContext(src.slice(at, end) + '\nthis.massOf = massOf;', ctx);
  assert.strictEqual(await ctx.massOf(670), 32000);
  assert.strictEqual(await ctx.massOf(670), 32000);
  assert.deepStrictEqual(asked, ['types/670']);
  assert.deepStrictEqual(saved, [['shipKg', { 670: 32000 }]]);
  // a failed read is not kept: the next one asks again
  assert.strictEqual(await ctx.massOf(1), 0);
  assert.strictEqual(await ctx.massOf(1), 0);
  assert.strictEqual(asked.length, 3);
});

function anchors(answers, opt) {
  const src = read('app/map.js'), at = src.indexOf('  function repAnchors(sid, kms) {'), end = src.indexOf('  // who shot whom, when and with what', at);
  const ro = src.indexOf('  function roman(n) {'), roEnd = src.indexOf('  // x = [stationId, planet', ro);
  assert.ok(at > 0 && end > at && ro > 0 && roEnd > ro);
  const asked = [], sysInfo = { s: { 30000142: [0, 0, 0, [[60003760, 4, 4], [60003469, 4, 0]]] } };
  const ctx = Object.assign({ Promise, String, r3Where: {}, S: [{ nm: ['지타', 'Jita'] }, { nm: ['페리미터', 'Perimeter'] }], byId: { 30000142: 0, 30000144: 1 }, sysInfo,
    loadSysInfo: () => Promise.resolve(sysInfo),
    esiPost: (p, ids) => { asked.push(p + ' ' + ids); return Promise.resolve([{ id: ids[0], name: 'Jita IV - Moon 4 - Caldari Navy Assembly Plant' }]); },
    window: { WCNet: { sde: (t, id) => { const k = t + '/' + id; asked.push(k); return answers[k] ? Promise.resolve(answers[k]) : Promise.reject(new Error('ESI 404')); } } } }, opt || {});
  vm.createContext(ctx);
  vm.runInContext(src.slice(ro, roEnd) + src.slice(at, end) + '\nthis.repAnchors = repAnchors;', ctx);
  return { get: async (sid, kms) => JSON.parse(JSON.stringify(await ctx.repAnchors(sid, kms))), asked };
}
const pos = { x: 1, y: 2, z: 3 }, km = (loc) => [{ loc, v: { pos: [0, 0, 0] } }];
const JITA = { solarSystemID: 30000142, name: { en: 'Jita', ko: '지타' }, planetIDs: [40009077, 40009082], starID: 40009076, stargateIDs: [50001248, 50001249] };

test('a replay is named after the place zKillboard gives, with the names ESI used', async () => {
  const data = { 'mapSolarSystems/30000142': JITA,
    'mapPlanets/40009082': { celestialIndex: 4, position: pos }, 'mapMoons/40009087': { celestialIndex: 4, orbitIndex: 4, position: pos },
    'mapAsteroidBelts/40009079': { celestialIndex: 2, orbitIndex: 1, position: pos },
    'mapStargates/50001248': { destination: { solarSystemID: 30000144 }, position: pos }, 'npcStations/60003760': { position: pos } };
  const name = async (loc) => (await anchors(data).get(30000142, km(loc))).map((x) => [x.kind, x.name, x.pos.join()]);
  assert.deepStrictEqual(await name(40009082), [['planets', 'Jita IV', '1,2,3']]);
  assert.deepStrictEqual(await name(40009087), [['moons', 'Jita IV - Moon 4', '1,2,3']]);
  assert.deepStrictEqual(await name(40009079), [['asteroid_belts', 'Jita II - Asteroid Belt 1', '1,2,3']]);
  assert.deepStrictEqual(await name(50001248), [['stargates', 'Stargate (Perimeter)', '1,2,3']]);
  assert.deepStrictEqual(await name(60003760), [['stations', 'Jita IV - Moon 4 - Caldari Navy Assembly Plant', '1,2,3']]);
  // a planet with its own name keeps it
  assert.deepStrictEqual(await (async () => (await anchors(Object.assign({}, data, { 'mapPlanets/40009082': { celestialIndex: 1, uniqueName: { en: 'New Caldari I (Matigu)' }, position: pos } }))
    .get(30000142, km(40009082))).map((x) => x.name))(), ['New Caldari I (Matigu)']);
});

test('without a place it takes the gates and stations of the system, and a failure is asked again next time', async () => {
  const all = { 'mapSolarSystems/30000142': JITA, 'mapStargates/50001248': { destination: { solarSystemID: 30000144 }, position: pos },
    'npcStations/60003760': { position: pos } };
  const a = anchors(all);
  assert.deepStrictEqual((await a.get(30000142, km(0))).map((x) => x.id), [50001248, 60003760]);   // the two missing records are left out
  const n = a.asked.length;
  await a.get(30000142, km(0));
  assert.strictEqual(a.asked.length, n);   // kept
  const b = anchors({});
  assert.deepStrictEqual(await b.get(30000142, km(0)), []);
  await b.get(30000142, km(0));
  assert.deepStrictEqual(b.asked, ['mapSolarSystems/30000142', 'mapSolarSystems/30000142']);
  // no coordinates on the killmails: nothing to ask for
  const c = anchors(all);
  assert.deepStrictEqual(await c.get(30000142, [{ loc: 1, v: {} }]), []);
  assert.deepStrictEqual(c.asked, []);
});

test('a wormhole system outside the map keeps its name from the record', async () => {
  const a = anchors({ 'mapSolarSystems/31002238': { solarSystemID: 31002238, name: { en: 'J123456' }, planetIDs: [40400001] },
    'mapPlanets/40400001': { celestialIndex: 9, position: pos } });
  assert.deepStrictEqual((await a.get(31002238, km(40400001))).map((x) => x.name), ['J123456 IX']);
});

test('the ship data tool takes a hull mass from types.jsonl, and every hull in the shipped file has one', () => {
  const T = vm.runInNewContext('(function(){var window={};' + read('data/tank.js') + ';return window.WC_TANK})()');
  const hulls = T.t.filter((r) => r[2] === 6);
  assert.ok(hulls.length > 400);
  const has = (r, a) => r[4].some((x, i) => i % 2 === 0 && x === a && r[4][i + 1] > 0);
  assert.deepStrictEqual(Array.from(hulls.filter((r) => !has(r, 4) || !has(r, 70)), (r) => r[0]), []);
  assert.match(read('tools/build_tank.py'), /cat == SHIP and o\.get\('mass'\)/);
});
