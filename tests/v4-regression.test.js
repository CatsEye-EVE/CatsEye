'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const read = name => fs.readFileSync(require.resolve('../app/' + name), 'utf8');
const L = require('../app/live'), M = require('../app/mkt'), D = require('../app/pvp3d');
const ok = n => new Response(JSON.stringify({ n }), { headers: { 'Cache-Control': 'max-age=60' } });
const busy = () => new Response('busy', { status: 429, headers: { 'Retry-After': '60' } });
const repeat = (n, fn) => Array.from({ length:n }, (_, i) => fn(i));

test('one public GET still serves per-reader metadata, isolates variants and excludes writes', async () => {
  let count = 0;
  const fetch = async () => ok(++count), url = 'https://example.org/fixture';
  const results = await Promise.all(repeat(12, i => L.getJson(url, { fetch, withTime: !!i })));
  assert.equal(count, 1);
  assert.deepEqual(results[0], results[1].body);
  assert.equal((await L.getJson(url, { fetch, headers: { 'Accept-Language': 'ko' } })).n, 2);
  await Promise.all(repeat(2, () => L.getJson(url, { fetch, body:[1] })));
  assert.equal(count, 4);
});

test('market queue recovers from synchronous exceptions, preserves ordering and respects Retry-After', { timeout:3000 }, async () => {
  const q = M.limiter(1);
  await assert.rejects(q(() => { throw Error('sync'); }), /sync/);
  assert.equal(await q(() => Promise.resolve(1)), 1);
  const limited = M.limiter(6), seq = repeat(120, i => i);
  assert.deepEqual(await Promise.all(seq.map(i => limited(() => new Promise(done => setTimeout(() => done(i), i%5))))), seq);
  let sent = 0;
  const res = await Promise.allSettled(repeat(25, i => M.orders(102, 103+i, { fetch:async () => { sent++; return busy(); } })));
  assert.equal(sent, 6);
  assert.ok(res.every(x => x.status === 'rejected'));
});

test('map public reads cap at four, share in-flight work and allow immediate recovery', async () => {
  let active = 0, peak = 0, count = 0;
  const context = { AbortController, setTimeout, clearTimeout, URL, fetch:async () => {
    count++;
    peak = Math.max(++active, peak);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return ok(count);
  } };
  vm.runInNewContext(read('net'), context);
  const get = context.WCNet.publicJson, base = 'https://esi.evetech.net/killmails/';
  await Promise.all(repeat(32, i => get(base + i%8)));
  assert.equal(count, 8);
  assert.equal(peak, 4);
  context.fetch = async () => { throw Error('offline'); };
  await assert.rejects(get(base + 1), /offline/);
  context.fetch = async () => ok(11);
  assert.equal((await get(base + 1)).n, 11);
  context.fetch = async () => busy();
  await assert.rejects(get(base + 2), /429/);
  await assert.rejects(get(base + 3), /cooldown/);
  context.fetch = async () => ok(12);
  assert.equal((await get('https://esi.evetech.net/characters/1/')).n, 12);
});

test('a fresh public read checks the copy the browser kept and does not share a plain one', async () => {
  const sent = [];
  const context = { AbortController, setTimeout, clearTimeout, URL, fetch:async (url, o) => { sent.push(o.cache); return ok(sent.length); } };
  vm.runInNewContext(read('net'), context);
  const get = context.WCNet.publicJson, url = 'https://esi.evetech.net/characters/1/';
  await Promise.all([get(url), get(url), get(url, true), get(url, true)]);
  assert.deepEqual(sent, [undefined, 'no-cache']);
});

test('affiliation outage does not fan out into hundreds of character lookups', async () => {
  const code = read('map').match(/function affiliation\(ids, job\)[\s\S]*?\n  \}/)[0];
  let status, gets = 0;
  const request = vm.runInNewContext('(' + code + ')', {
    chunks: ids => [ids], esiPost:async () => { throw Object.assign(Error('bulk'), { status }); },
    ESI_INTEL:'', ESI_DATE:'', window:{ WCNet:{ publicJson:async () => { gets++; return { corporation_id:1 }; } } }
  });
  for (status of [undefined, 420, 429, 500, 503]) await assert.rejects(request(repeat(300, i => i+1)), /bulk/);
  assert.equal(gets, 0);
  status = 422;
  assert.equal((await request([1, 2])).length, 2);
});

test('SSO shares only same-session reads and rejects late replies after logout', async () => {
  let calls = 0;
  const window = { addEventListener() {} };
  const ctx = { window, setTimeout, clearTimeout, AbortController, localStorage:{ getItem:() => null, setItem() {} },
    fetch:async () => ok(++calls) };
  vm.runInNewContext(read('sso').replace('window.WCSSO = {', 'window.mock = tok; window.WCSSO = {'), ctx);
  for (const id of [1, 2]) window.mock[id] = { at:'fixture', exp: Date.now()+3600000 };
  const get = (char, method) => window.WCSSO.esi('/test/', { char, method });
  await Promise.all([get(1), get(1), get(2), get(1, 'POST'), get(1, 'POST')]);
  assert.equal(calls, 4);
  let resolve;
  ctx.fetch = () => new Promise(done => { resolve = done; });
  const pending = window.WCSSO.esi('/late/', { char:1 });
  await new Promise(done => setImmediate(done));
  window.WCSSO.logout(1);
  resolve(ok(1));
  await assert.rejects(pending, /login/);
  await assert.rejects(get(1), /login/);
});

test('worker keeps neighboring caches and can fetch tagged resources without storage', async () => {
  const events = {}, deleted = [], origin = 'https://example.org';
  vm.runInNewContext(read('sw'), {
    self:{ location:{ origin }, clients:{ claim() {} }, addEventListener:(name, f) => { events[name]=f; } },
    URL, Request, caches:{ keys:async () => ['catseye-files-v0','catseye-files-v1','another-project'],
      delete:async key => deleted.push(key), open:async () => { throw Error('unavailable'); } }, fetch:async () => ok(7)
  });
  let p;
  events.activate({ waitUntil: job => { p=job; } });
  await p;
  assert.deepEqual(deleted, ['catseye-files-v0']);
  events.fetch({ request:new Request(origin + '/app/map.js?v=0123456789'), respondWith: job => { p=job; } });
  assert.equal((await (await p).json()).n, 7);
});

test('killmail type IDs map to SDE names independently of price and inferred class', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve('../data/ships.js'), 'utf8'), context);
  const types = new Map(context.window.WC_SHIPS.t.map(row => [row[0], row[3]]));
  const ships = [22470, 11985, 23913, 19722, 11567];
  const kms = ships.map((ship, i) => ({ id: i + 1, t: 5000 + i * 1000, s: i % 2, v: { c: i + 1, ship }, isk: 1e11 }));
  const scene = D.scene({ kms, start: 1, end: 30000 });
  assert.ok(scene.actors.every(x => x.h === 'titan'));
  assert.deepEqual(scene.actors.map(x => types.get(x.ship)), ['Nighthawk', 'Basilisk', 'Nyx', 'Naglfar', 'Avatar']);
});
