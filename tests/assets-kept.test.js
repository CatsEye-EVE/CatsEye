// "My assets" opens with what this device kept and reads only what ESI has a newer copy of (app/assets.js, WCSSO.keep):
// each character's list is handed over as it comes in, a kept one at once, and signing a character out erases its list.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers.js');

const HOUR = 3600e3, ORD = 'esi-markets.read_character_orders.v1';
// one device: kept lists and the clock outlive a page
function device() {
  const d = { now: 1.7e12, kept: new Map(), signedIn: [1, 2], log: [], hold: {}, bad: {} };
  d.page = (opt) => {
    const o = opt || {}, on = [];
    class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(d.now); } static now() { return d.now; } }
    const A = {
      chars: () => d.signedIn.map((id) => ({ id, name: 'Pilot ' + id, bad: false })),
      has: (scope) => scope !== ORD || !!o.orders,
      renew: () => Promise.resolve('t'),
      esi: async (path) => {
        const id = +/characters\/(\d+)/.exec(path)?.[1], what = /assets/.test(path) ? 'assets' : /orders/.test(path) ? 'orders' : 'structure';
        d.log.push(what + ' ' + (id || /(\d+)\/$/.exec(path)[1]));
        if (d.hold[what + id]) await d.hold[what + id];
        if (what === 'structure') { if (d.hold.structure) await d.hold.structure; return { body: { name: 'Keepstar', solar_system_id: 30000142, owner_id: 9 }, expires: d.now + HOUR, pages: 1 }; }
        if (what === 'orders' && d.badOrders === id) throw new Error('offline');
        if (what === 'orders' && d.orderReply) return d.orderReply;
        if (what === 'orders') return { body: [{ is_buy_order: true, escrow: 500, location_id: 60003760, type_id: 34, volume_remain: 1 }], expires: d.now + HOUR / 3, pages: 1 };
        if (d.bad[id]) throw Object.assign(new Error('ESI 404'), { status: 404 });
        const row = (n, more) => Object.assign({ item_id: id * 100 + n, type_id: 34, quantity: 10, location_id: 60003760, location_flag: 'Hangar' }, more);
        const rows = [row(0), row(1, { is_blueprint_copy: true }), row(2, { location_id: 2004, location_flag: 'AssetSafety' })];
        if (o.structure) rows.push(row(3, { location_id: 1e12 + 1 }));
        return { body: rows, expires: d.now + HOUR, pages: 1 };
      },
      keep: {
        get: async (kind, id) => (d.signedIn.includes(id) && d.kept.get(id + ':' + kind)) || null,
        put: async (kind, id, v) => { d.kept.set(id + ':' + kind, structuredClone(v)); return true; }
      }
    };
    const ls = new Map();
    const ctx = {
      setTimeout: (f, ms) => { d.now += ms || 0; setImmediate(f); return 0; }, clearTimeout() {}, Promise, JSON, Date: FakeDate, Math, structuredClone,
      localStorage: { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) },
      WCSSO: { on: (f) => on.push(f) },
      WCNet: { fetch: async () => { d.log.push('prices'); return { ok: true, json: async () => d.prices || Array.from({ length: 1000 }, (_, i) => ({ type_id: i + 1, average_price: 5 })) }; } }
    };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext(read('app/assets.js'), ctx);
    ctx.WCAssets.init({ sso: () => A, stations: async () => (loc) => (loc === 60003760 ? { sys: 30000142, name: 'Jita 4-4' } : null) });
    return { W: ctx.WCAssets, change: () => on.forEach((f) => f()) };
  };
  return d;
}
const gate = () => { let open; const p = new Promise((ok) => { open = ok; }); return { p, open }; };
const states = (sum) => sum.chars.map((c) => c.id + ' ' + c.state).sort().join(', ');

test('a character shows as soon as its list is in; one still being read says so', async () => {
  const d = device(), g = gate(), { W } = d.page(), parts = [];
  d.hold.assets2 = g.p;
  const run = W.load(false, (s) => { parts.push(s); if (parts.length === 1) g.open(); });
  const sum = await run;
  assert.equal(states(parts[0]), '1 ok, 2 wait');
  assert.equal(parts[0].part, true);
  assert.equal(states(sum), '1 ok, 2 ok');
  assert.ok(!sum.part);
  assert.equal(sum.total, 200);   // 10 + 10 in Asset Safety at 5 each, copies 0, two characters
  assert.equal(sum.places[0].kind, 'safe');
});

test('the next visit shows the kept list at once and asks ESI nothing while its copy stands', async () => {
  const d = device();
  await d.page().W.load(false);
  d.log.length = 0; d.now += 40 * 60e3;
  const first = await d.page().W.load(false);
  assert.deepEqual(d.log, []);
  assert.equal(first.total, 200);
  assert.equal(first.at, 1.7e12);   // the time it was read, not now
  // past ESI's hour: the kept list first, then both characters again
  d.now += HOUR;
  const parts = [], sum = await d.page().W.load(false, (s) => parts.push(s));
  assert.equal(parts[0].total, 200);
  assert.equal(parts[0].at, 1.7e12);
  assert.deepEqual(d.log.filter((x) => /assets/.test(x)).sort(), ['assets 1', 'assets 2']);
  assert.equal(sum.at, d.now);
});

test('a character added later is the only one read, and the refresh button reads everyone', async () => {
  const d = device(), { W, change } = d.page();
  d.signedIn = [1];
  await W.load(false);
  d.signedIn = [1, 2]; change(); d.log.length = 0;
  const sum = await W.load(false);
  assert.deepEqual(d.log, ['assets 2']);
  assert.equal(states(sum), '1 ok, 2 ok');
  d.log.length = 0;
  await W.load(true);
  assert.deepEqual(d.log.sort(), ['assets 1', 'assets 2']);
});

test('open orders have their own, shorter time: only they are read when the list still stands', async () => {
  const d = device();
  assert.equal((await d.page({ orders: true }).W.load(false)).escrow, 1000);
  d.log.length = 0; d.now += 30 * 60e3;
  const sum = await d.page({ orders: true }).W.load(false);
  assert.deepEqual(d.log, ['orders 1', 'orders 2']);
  assert.equal(sum.escrow, 1000);
});

test('the list does not wait for the names of structures', async () => {
  const d = device(), g = gate(), { W } = d.page({ structure: true });
  d.hold.structure = g.p;
  let all = null;
  const sum = await W.load(false, (s) => { if (states(s) === '1 ok, 2 ok') { all = s; g.open(); } });
  assert.equal(all.places.find((p) => p.kind === 'str').name, '');
  assert.equal(sum.places.find((p) => p.kind === 'str').name, 'Keepstar');
});

test('a read that failed is not kept and is tried again after five minutes', async () => {
  const d = device();
  d.bad[2] = true;
  const { W } = d.page(), sum = await W.load(false);
  assert.equal(states(sum), '1 ok, 2 err');
  assert.deepEqual([...d.kept.keys()].filter((k) => /assets/.test(k)), ['1:assets']);
  assert.equal(await W.load(false), sum);
  d.now += 6 * 60e3; d.log.length = 0; d.bad = {};
  assert.equal(states(await W.load(false)), '1 ok, 2 ok');
  assert.deepEqual(d.log, ['assets 2']);
});

test('signing a character out drops its list, also one whose read comes in afterwards', async () => {
  const d = device(), { W, change } = d.page(), g = gate();
  await W.load(false);
  d.signedIn = [1]; change();
  assert.equal(W.last(), null);
  assert.equal(states(await W.load(false)), '1 ok');
  const e = device(), late = e.page();
  e.hold.assets2 = g.p;
  const run = late.W.load(false);
  await new Promise((ok) => setTimeout(ok, 20));
  e.signedIn = [1]; late.change(); g.open();
  assert.equal(await run, null);
  assert.ok(!e.kept.has('2:assets'));
});

test('the page keeps a whole list up while it is read again, and records no day from half a list', () => {
  const mv = read('app/mktview.js'), map = read('app/map.js');
  assert.match(mv, /if \(tok !== st\.token \|\| \(asSum && !asSum\.part\)\) return;/);
  assert.match(mv, /if \(!sum \|\| !sum\.priced \|\| sum\.part\) return;/);
  assert.match(mv, /if \(full\.priced && !full\.part && full\.chars\.some\(isOk\)\) \{ seenLoad\(\); asJitaLoad\(full\); \}/);
  assert.match(map, /if \(state\.layers\.assets && \(!asSum \|\| asSum\.part\)\) asTake\(part\);/);
});

test('a read overtaken by a forced one still answers with its list, for the map layer that waits for it', async () => {
  const d = device(), { W } = d.page(), g = gate();
  d.hold.assets2 = g.p;
  const first = W.load(false);
  await new Promise((ok) => setTimeout(ok, 20));
  const second = W.load(true);
  g.open();
  assert.equal(states(await first), '1 ok, 2 ok');
  assert.equal(states(await second), '1 ok, 2 ok');
});

test('granting orders after an assets-only read picks up escrow before assets expire', async () => {
  const d = device();
  await d.page().W.load();
  d.log.length = 0;
  const sum = await d.page({ orders: true }).W.load();
  assert.equal(sum.escrow, 1000);
  assert.deepEqual(d.log.sort(), ['orders 1', 'orders 2']);
});

test('a cached order is excluded when the character no longer grants order access', async () => {
  const d = device(), options = { orders: true }, { W, change } = d.page(options);
  assert.equal((await W.load()).escrow, 1000);
  options.orders = false;
  change();
  assert.equal((await W.load()).escrow, 0);
});

test('an order failure keeps the item list usable but incomplete until orders can be read', async () => {
  const d = device(), { W } = d.page({ orders: true });
  d.badOrders = 1;
  const sum = await W.load();
  assert.equal(sum.total, 200);
  assert.ok(sum.chars.find(c => c.id === 1).ordersMissing);
  assert.ok(!sum.chars.find(c => c.id === 2).ordersMissing);
  // Keep the complete item list, never a successful empty order read.
  const kept = d.kept.get('1:assets');
  assert.equal(kept.ordersMissing, true);
  assert.equal(kept.ordNext, 0);
  assert.deepEqual(kept.orders, []);
  d.now += 6 * 60e3;
  d.badOrders = 0;
  d.log.length = 0;
  const next = await W.load();
  assert.deepEqual(d.log, ['orders 1']);
  assert.equal(next.escrow, 1000);
  assert.ok(next.chars.every(c => !c.ordersMissing));
  assert.ok(!d.kept.get('1:assets').ordersMissing);
});

test('reopening after an order failure keeps the successful item read and retries only orders', async () => {
  const d = device();
  d.badOrders = 1;
  await d.page({ orders: true }).W.load();
  d.log.length = 0;
  const parts = [];
  const sum = await d.page({ orders: true }).W.load(false, part => parts.push(part));
  assert.equal(parts[0].total, 200);
  assert.ok(parts[0].chars.find(c => c.id === 1).ordersMissing);
  assert.ok(sum.chars.find(c => c.id === 1).ordersMissing);
  assert.deepEqual(d.log, ['orders 1']);
});

test('an unreadable order response keeps the last escrow marked until a valid empty list arrives', async () => {
  const d = device(), { W } = d.page({ orders: true });
  d.signedIn = [1];
  assert.equal((await W.load()).escrow, 500);
  for (const body of [null, [null]]) {
    d.orderReply = { body };
    const sum = await W.load(true);
    assert.equal(sum.total, 100);
    assert.equal(sum.escrow, 500);
    assert.ok(sum.chars[0].ordersMissing);
  }
  d.orderReply = { body: [] };
  const empty = await W.load(true);
  assert.equal(empty.escrow, 0);
  assert.ok(!empty.chars[0].ordersMissing);
});

test('a malformed order among valid rows does not replace a complete asset valuation', async () => {
  const d = device(), { W } = d.page({ orders: true });
  d.signedIn = [1];
  const sell = {location_id: 60003760, type_id: 34, volume_remain: 3};
  assert.equal((await W.load()).escrow, 500);
  for (const row of [{}, [], {...sell, volume_remain: 'bad'}, {is_buy_order: true, escrow: 'bad'}]) {
    d.orderReply = {body: [sell, row]};
    const sum = await W.load(true);
    assert.ok(sum.chars[0].ordersMissing);
    assert.equal(sum.escrow, 500);
    assert.equal(sum.total, 100);
  }
  d.orderReply = {body: [sell, {is_buy_order: true, escrow: 0}]};
  const sum = await W.load(true);
  assert.ok(!sum.chars[0].ordersMissing);
  assert.equal(sum.escrow, 0);
  assert.equal(sum.total, 115);
});

test('invalid item and location identifiers cannot erase a kept order valuation', async () => {
  const d = device(), { W } = d.page({orders: true});
  d.signedIn = [1];
  assert.equal((await W.load()).escrow, 500);
  const sell = {location_id: 60003760, type_id: 34, volume_remain: 3};
  for (const row of [{...sell, type_id: true}, {...sell, location_id: 1.5}]) {
    d.orderReply = {body: [row]};
    const sum = await W.load(true);
    assert.ok(sum.chars[0].ordersMissing);
    assert.equal(sum.escrow, 500);
  }
});

test('empty or implausible price tables cannot qualify a day or replace a good valuation', async () => {
  const d = device(), { W } = d.page();
  d.kept.set('1:prices', { at: d.now, m: {} });
  for (const reply of [[], {}, Array(1000).fill({ type_id: 34, average_price: 1 }),
    Array.from({ length: 999 }, (_, i) => ({ type_id: i + 1, adjusted_price: 1 }))]) {
    d.prices = reply;
    assert.equal((await W.load(true)).priced, false);
  }
  d.prices = null;
  const good = await W.load(true);
  assert.equal(good.total, 200);
  d.now += 2 * HOUR;
  d.prices = [];
  const kept = await W.load(true);
  assert.equal(kept.total, 200);
  assert.equal(kept.priceAt, good.priceAt);
  assert.equal(d.kept.get('1:prices').at, good.priceAt);
});
