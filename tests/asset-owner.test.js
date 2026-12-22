// "My assets" by place: the alliance (or corporation) ticker of a structure's owner and the region of wormhole
// systems, from public ESI once and then from what app/assets.js keeps on the device.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers.js');

function page(answers) {
  const store = new Map(), calls = [];
  const ctx = {
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    setTimeout, clearTimeout, Promise, JSON, Date, Math
  };
  ctx.window = ctx;
  ctx.WCNet = {
    fetch: (url) => {
      const path = url.replace('https://esi.evetech.net', '').split('?')[0];
      calls.push(path);
      const b = answers[path];
      return Promise.resolve(b === undefined ? { ok: false, status: 404, json: () => Promise.resolve({}) } : { ok: true, status: 200, json: () => Promise.resolve(b) });
    },
    // CCP's static data, one record at a time (app/net.js)
    sde: (table, id) => {
      const k = table + '/' + id;
      calls.push(k);
      return answers[k] === undefined ? Promise.reject(new Error('ESI 404')) : Promise.resolve(answers[k]);
    }
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/assets.js'), ctx);
  return { A: ctx.WCAssets, calls, store };
}
const ANSWERS = {
  '/corporations/98000001/': { ticker: 'CATS', alliance_id: 99000001 },
  '/alliances/99000001/': { ticker: 'MEOW' },
  '/corporations/98000002/': { ticker: 'SOLO' },
  'mapSolarSystems/31002238': { solarSystemID: 31002238, regionID: 11000028 },
  'mapSolarSystems/31002239': { solarSystemID: 31002239, regionID: 11000028 },
  'mapRegions/11000028': { regionID: 11000028, name: { en: 'E-R00028', ko: 'E-R00028' } }
};
function sum() {
  return { places: [
    { key: 'str:1', kind: 'str', loc: 1e12 + 1, sys: 31002238, oc: 98000001, items: [] },
    { key: 'str:2', kind: 'str', loc: 1e12 + 2, sys: 30000142, oc: 98000002, items: [] },
    { key: 'st:3', kind: 'st', loc: 60003760, sys: 30000142, items: [] }
  ] };
}

test('a structure shows its alliance ticker, or its corporation ticker without one, and a wormhole its region', async () => {
  const { A } = page(ANSWERS);
  const s = sum();
  assert.strictEqual(await A.decorate(s), true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s.places[0].own)), { k: 'a', id: 99000001, t: 'MEOW' });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s.places[1].own)), { k: 'c', id: 98000002, t: 'SOLO' });
  assert.strictEqual(s.places[2].own, null);   // NPC station: its name already names the corporation
  assert.strictEqual(s.places[0].reg, 'E-R00028');
  assert.strictEqual(s.places[1].reg, '');      // known space: the map gives the region
  assert.strictEqual(A.whRegion(31002238), 'E-R00028');
});

test('what was read once is not asked again', async () => {
  const { A, calls } = page(ANSWERS);
  await A.decorate(sum());
  const n = calls.length;
  const s = sum();
  assert.strictEqual(await A.decorate(s), false);
  assert.strictEqual(calls.length, n);
  assert.strictEqual(s.places[0].own.t, 'MEOW');
  // a region already known needs no second read
  const more = sum();
  more.places[0].sys = 31002239;
  await A.decorate(more);
  assert.strictEqual(more.places[0].reg, 'E-R00028');
  assert.strictEqual(calls.filter((c) => c.startsWith('mapRegions/')).length, 1);
});

test('finish keeps the owner corporation of a structure and dresses the list from what is kept', async () => {
  const { A } = page(ANSWERS);
  await A.decorate(sum());
  const g = { out: { at: 0, chars: [], places: [], bySys: {}, total: 0, escrow: 0 },
    places: { 'str:9': { key: 'str:9', kind: 'str', loc: 1e12 + 9, sys: 0, name: '', value: 5, count: 1, types: {} } } };
  const out = A.finish(g, () => null, { [1e12 + 9]: { n: 'Feed Cat', s: 31002238, o: 98000001 } });
  assert.strictEqual(out.places[0].oc, 98000001);
  assert.strictEqual(out.places[0].own.t, 'MEOW');
  assert.strictEqual(out.places[0].reg, 'E-R00028');
});

test('a failed owner read leaves the tag out and the list stays', async () => {
  const { A } = page({});
  const s = sum();
  assert.strictEqual(await A.decorate(s), false);
  assert.strictEqual(s.places[0].own, null);
  assert.strictEqual(s.places[0].reg, '');
});

test('the place table has a region column and the tag, and the structures cache keeps the owner', () => {
  const mv = read('app/mktview.js'), as = read('app/assets.js'), map = read('app/map.js');
  assert.match(mv, /t\('as\.region'\)/);
  assert.match(mv, /asOwnTag\(p\)/);
  assert.match(as, /o: \+b\.owner_id \|\| 0/);
  assert.match(as, /!x\.bad && x\.o == null/);   // kept before the owner was: read again once
  assert.match(map, /sysRegion: function/);
});
