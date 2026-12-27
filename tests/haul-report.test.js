// app/haul-report.js: routes, signs, hours, load and earnings of one trip, and what is withheld when something is missing
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const H = require('../app/haul-report.js');

const NOW = Date.UTC(2026, 11, 21, 12);
const FEED = { on: true, err: null, stale: false, syncing: false, checkedAt: NOW, cover: 60 };
const sys = (id, sec, more) => Object.assign({ id, sec, camp: null, gank: null, h: null, hour: null }, more);
const route = (list, more) => Object.assign({ jumps: list.length - 1, wh: 0, key: list.map((s) => s.id).join(','), systems: list }, more);
const VALUE = { ship: 2e8, cargo: 1e9, complete: true, failed: false, unpriced: [], unknown: [] };
const input = (more) => Object.assign({ now: NOW, cap: 60000, feed: FEED, cargo: [{ type: 34, n: 1000 }], vol: () => 0.01, value: VALUE,
  routes: { short: route([sys(1, 0.9), sys(2, 0.5), sys(3, 0.8)]), safe: route([sys(1, 0.9), sys(4, 0.7), sys(5, 0.7), sys(3, 0.8)]), jump: null },
  rating: (sec) => (sec < 0.6 ? 'yes' : 'no'), earn: 'none', trade: null, reward: 0, collateral: 0 }, more);
const missing = (r) => r.missing.map((x) => x.key);

test('two routes: length, difference, security mix and the lowest highsec system each is rated at', () => {
  const r = H.build(input());
  assert.equal(r.extra, 1);
  assert.equal(r.same, false);
  assert.deepEqual([r.routes.short.high, r.routes.short.low, r.routes.short.nul], [3, 0, 0]);
  assert.equal(r.routes.short.lowestHigh, 0.5);
  assert.deepEqual([r.rating.short, r.rating.safe], ['yes', 'no']);
  assert.equal(r.routes.jump, null);
  assert.equal(r.rating.jump, null);
  const low = H.build(input({ routes: { short: route([sys(1, 0.4), sys(2, -0.3)]), safe: null, jump: null } }));
  assert.equal(low.rating.short, null, 'no CONCORD below highsec, so no gank verdict');
  assert.equal(low.extra, null);
  assert.equal(H.build(input({ routes: { short: route([sys(1, 1)]), safe: route([sys(1, 1)]) } })).same, true);
});

test('a route is called quiet only while the kill feed can say so', () => {
  assert.equal(H.build(input()).routes.short.state, 'quiet');
  for (const bad of [{ on: false }, { err: 'x' }, { stale: true }, { syncing: true }, { checkedAt: 0 }, { cover: 29 }]) {
    const r = H.build(input({ feed: Object.assign({}, FEED, bad) }));
    assert.equal(r.routes.short.state, 'unknown', JSON.stringify(bad));
    assert.ok(missing(r).includes('feed'));
  }
  assert.equal(H.build(input({ feed: null })).routes.short.state, 'unknown');
  // a kill already seen counts whatever the feed does now
  const camp = { status: 'camp', gates: [{ last: NOW - 6e4 }] };
  assert.equal(H.build(input({ feed: null, routes: { short: route([sys(1, 0.4, { camp })]) } })).routes.short.state, 'danger');
});

test('signs: hot first, newest first, and a system crossed twice counts once', () => {
  const camp = { status: 'camp', gates: [{ last: NOW - 9e5 }, { last: NOW - 6e5 }], bubble: true };
  const gate = { status: 'kills', gates: [{ last: NOW - 1e5 }] };
  const list = [sys(1, 0.3, { camp: gate }), sys(2, 0.2, { camp }), sys(1, 0.3, { camp: gate }), sys(3, 0.6, { gank: { status: 'seen', list: [{ t: NOW - 5e4 }] } })];
  const s = H.signs(list);
  assert.deepEqual(s.map((x) => x.id), [2, 3, 1]);
  assert.deepEqual(s[0].kinds, ['camp', 'bubble']);
  assert.equal(s[0].at, NOW - 6e5);
  assert.deepEqual(s.map((x) => x.hot), [true, false, false]);
  const r = H.build(input({ routes: { short: route(list.map((x) => Object.assign(x, { h: [2, 1, 40] }))) } }));
  assert.equal(r.routes.short.lost, 9, 'ships and pods of three systems, NPC kills left out');
  assert.equal(r.routes.short.high + r.routes.short.low, 3);
});

test('regions on the way: those losing clearly more than before, and nothing while there is too little to compare', () => {
  const reg = (name, dir) => ({ name, dir, n: 30, base: 10, seen: 5 });
  const on = (regions) => H.build(input({ routes: { short: route([sys(1, 0.9)], { regions }) } })).routes.short.rising;
  assert.deepEqual(on([reg('A', 'up'), reg('B', 'same'), reg('C', 'few')]).map((x) => x.name), ['A']);
  assert.deepEqual(on([reg('B', 'down')]), []);
  assert.equal(on([reg('A', 'few'), reg('B', 'old')]), null);
  assert.equal(on(undefined), null);
});

const grid = (f) => Array.from({ length: 168 }, (_, n) => f(n % 24));
test('hours: the calmest and busiest three hours, across midnight too', () => {
  const busy = grid((h) => (h === 23 || h < 2 ? 10 : h >= 8 && h < 11 ? 0 : 2));
  const x = H.hours([sys(1, 0.4, { hour: { grid: busy, perDay: 12, at: 5 } }), sys(2, 0.4, { hour: { grid: busy, perDay: 24, at: 3 } })]);
  assert.equal(x.ok, true);
  assert.deepEqual([x.busy.from, x.quiet.from, x.flat, x.oldest], [23, 8, false, 3]);
  assert.ok(Math.abs(x.by.reduce((a, b) => a + b, 0) - 36) < 1e-9, 'adds up to the daily kills of both systems');
});

test('hours: too few known systems withhold the comparison, equal hours name no better time', () => {
  const known = { hour: { grid: grid(() => 1), perDay: 5, at: 1 } };
  const few = H.hours([sys(1, 0.4, known), sys(2, 0.4), sys(3, 0.4)]);
  assert.deepEqual([few.ok, few.known, few.total], [false, 1, 3]);
  assert.equal(few.busy, undefined);
  assert.equal(H.hours([sys(1, 0.4, known)]).flat, true);
  assert.equal(H.hours([sys(1, 0.4, { hour: { grid: grid(() => 0), perDay: 0, at: 1 } })]).flat, true, 'no kills at all');
  assert.equal(H.hours([]).ok, false);
  assert.equal(H.hours([sys(1, 0.4, { hour: { grid: [1, 2], perDay: 5 } })]).known, 0, 'a broken grid is not read');
});

test('load: trips from the hold, and none claimed while a volume is unknown', () => {
  assert.deepEqual(H.load([{ type: 1, n: 10 }], 100, () => 10), { m3: 100, cap: 100, unknown: [], trips: 1 });
  assert.equal(H.load([{ type: 1, n: 11 }], 100, () => 10).trips, 2);
  const x = H.load([{ type: 1, n: 1 }, { type: 2, n: 1 }, { type: 2, n: 1 }], 100, (id) => (id === 1 ? 5 : null));
  assert.deepEqual([x.unknown, x.trips, x.m3], [[2], null, 5]);
  assert.ok(missing(H.build(input({ vol: () => null }))).includes('volume'));
});

test('trade: fees, lines without a price at one end, thin orders and mutated items', () => {
  const fee = { tax: 0.04, broker: 0.015 }, from = { 1: { sell: 100, sellVol: 5 }, 2: { sell: 50, sellVol: 99 } }, to = { 1: { buy: 150, sell: 200, buyVol: 99 } };
  const cargo = [{ type: 1, n: 4 }, { type: 1, n: 6 }, { type: 2, n: 1 }, { type: 9, n: 1, aby: 47408 }];
  const quick = H.trade(cargo, from, to, fee, 'buy');
  assert.deepEqual([quick.cost, quick.revenue, quick.lines], [1000, 1440, 1]);
  assert.deepEqual([quick.missing.sort((a, b) => a - b), quick.thin], [[2, 47408], [1]]);
  assert.ok(Math.abs(H.trade(cargo, from, to, fee, 'sell').revenue - 2000 * 0.945) < 1e-9);
  const r = H.build(input({ earn: 'trade', trade: H.trade([{ type: 2, n: 1 }], from, to, fee, 'buy') }));
  assert.equal(r.profit, null, 'nothing priced at both ends: no profit, not zero');
  assert.ok(missing(r).includes('market'));
  assert.ok(missing(H.build(input({ earn: 'trade', tradeWhy: 'marketFail' }))).includes('marketFail'));
});

test('contract: a package goes whole, profit per jump, ISK at stake and the break-even loss rate', () => {
  const r = H.build(input({ earn: 'contract', reward: 6e7, collateral: 3e9, cargo: [{ type: 1, n: 3 }], vol: () => 20000, cap: 60000 }));
  assert.equal(r.load.trips, 1);
  assert.equal(r.per.short, 6e7 / 2);
  assert.equal(r.per.safe, 6e7 / 3);
  assert.equal(r.stake, 2e8 + 3e9, 'the whole collateral');
  assert.ok(Math.abs(r.even - 6e7 / (6e7 + 3.2e9)) < 1e-12);
  // the same three do not fit together: the game does not let a hauler split them
  const big = H.build(input({ earn: 'contract', reward: 6e7, collateral: 3e9, cargo: [{ type: 1, n: 3 }], vol: () => 20000, cap: 50000 }));
  assert.deepEqual([big.load.oversize, big.load.trips, big.profit, big.stake, big.per.short], [{ v: 60000 }, null, null, null, null]);
  assert.ok(missing(big).includes('oversize'));
  assert.equal(H.build(input({ earn: 'trade', cargo: [{ type: 1, n: 3 }], vol: () => 20000, cap: 50000 })).load.trips, 2, 'own cargo can be split');
  assert.equal(H.build(input({ earn: 'contract', reward: 1, collateral: 5e8 })).stake, 7e8, 'the collateral is what the hauler pays, not the cargo');
  const none = H.build(input({ earn: 'contract' }));
  assert.equal(none.profit, null);
  assert.ok(missing(none).includes('reward'));
});

test('missing prices, names or a ship withhold the loss and the verdict instead of filling them in', () => {
  const part = (v) => H.build(input({ value: Object.assign({}, VALUE, { complete: false }, v) }));
  assert.equal(part({ unpriced: [5] }).stake, null);
  assert.deepEqual(missing(part({ unpriced: [5] })), ['price']);
  assert.deepEqual(missing(part({ unpriced: [5], failed: true })), ['priceFail']);
  assert.deepEqual(missing(part({ unknown: ['No Such Module'] })), ['names']);
  const bare = H.build(input({ rating: null }));
  assert.deepEqual([bare.rating, bare.stake, missing(bare)], [null, null, ['noShip']]);
});

test('saved trips: broken rows dropped, newest first, at most 100, totals skip trips without a profit', () => {
  const good = (at, more) => Object.assign({ at, a: 1, b: 2, jumps: 5, profit: 10, value: 1 }, more);
  assert.deepEqual(H.trips([good(1), null, { at: 3 }, good(2), good(4, { profit: 'x' }), good(5, { jumps: -1 })]).map((x) => x.at), [2, 1]);
  assert.deepEqual(H.trips('nope'), []);
  assert.equal(H.trips(Array.from({ length: 130 }, (_, n) => good(n + 1))).length, 100);
  assert.deepEqual(H.totals([good(1), good(2, { profit: null })]), { n: 2, jumps: 10, profit: 10, paid: 5 });
});

test('every text the report asks for exists in seven languages with the same placeholders', () => {
  const T = require('../app/i18n.js'), src = read('app/haul-report.js');
  const used = new Set([...src.matchAll(/['"]((?:trip|haul|gr|gc|gk|mkt|route|tag|util)\.[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)?)['"]/g)].map((m) => m[1]));
  ['volume', 'cap', 'price', 'priceFail', 'names', 'noShip', 'reward', 'hub', 'noCargo', 'marketFail', 'market', 'thin'].forEach((k) => used.add('trip.miss.' + k));
  ['danger', 'watch', 'quiet', 'unknown'].forEach((k) => used.add('trip.state.' + k));
  ['trade', 'contract', 'none'].forEach((k) => used.add('trip.earn.' + k));
  assert.ok(used.size > 70, String(used.size));
  const slots = (s) => [...new Set(s.match(/\{\d\}/g) || [])].sort().join('');
  for (const k of used) {
    assert.equal((T[k] || []).length, 7, k);
    T[k].forEach((s, n) => { assert.ok(s, k); assert.equal(slots(s), slots(T[k][1]), k + ' language ' + n); });
  }
  const own = Object.keys(T).filter((k) => k.startsWith('trip.') && !used.has(k));
  assert.deepEqual(own.filter((k) => k !== 'trip.loadError'), [], 'no unused text');
});

test('the report is offered beside the gank check, loads on demand and is part of the backup', () => {
  const util = read('app/util.js'), map = read('app/map.js');
  assert.match(util, /haul: \{ src: 'haulSource', mod: 'WCHaulReport', err: 'trip\.loadError' \}/);
  assert.match(map, /#utab-\(dscan\|opi\|ap\|gank\|haul\|/, 'its shortcut link opens it');
  assert.match(read('map.html'), /<template id="haulSource"><script src="app\/haul-report\.js"><\/script><\/template>/);
  const local = require('../app/ledger').LOCAL;
  assert.ok(local.lists.includes('haulTrips'));
  assert.ok(local.sets.includes('haulTrip'));
});

test('a hold nobody entered leaves the number of trips open and says so', () => {
  const r = H.build(input({ cap: 0 })), known = H.build(input());
  assert.equal(r.load.trips, null);
  assert.ok(r.missing.some((x) => x.key === 'cap') && !known.missing.some((x) => x.key === 'cap'));
  assert.ok(!H.build(input({ cap: 0, cargo: [] })).missing.some((x) => x.key === 'cap'), 'nothing to carry: no question');
});

test('holds carry whole units, including mixed stacks and oversized ships', () => {
  const load = (n, cap, vol) => H.load([{ type: 1, n }], cap, () => vol);
  assert.equal(load(3, 4000, 2500).trips, 3);
  assert.equal(load(1e9, 4, 2.5).trips, 1e9);
  assert.equal(H.load([{ type: 6, n: 3 }, { type: 7, n: 2 }], 10, (id) => id).trips, 5);
  assert.equal(H.load([{ type: 4, n: 2 }, { type: 6, n: 3 }], 10, (id) => id).trips, 3);
  const r = H.build(input({ cargo: [{ type: 1, n: 1 }], cap: 10000, vol: () => 15000, earn: 'contract', reward: 6e7 }));
  assert.equal(r.load.trips, null);
  assert.ok(missing(r).includes('oversize'));
  assert.equal(r.per.short, null);
  assert.equal(r.stake, null);
});
