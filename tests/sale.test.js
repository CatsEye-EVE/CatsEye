// PLEX and Omega sales (app/sale.js): what a sale came to with the PLEX price and the exchange rate of its day, which sales
// may be compared, and the file behind it (data/sales.json, tools/build_sales.py, the list kept by hand in tools/sales.json).
// Owner, 2026-12-26: the sales with the PLEX price of the time and the exchange rate, "general first, then each language's".
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { read } = require('./helpers');
const S = require('../app/sale.js'), T = require('../app/i18n.js');

const RAW = JSON.parse(read('data/sales.json')), HAND = JSON.parse(read('tools/sales.json')).sales;
const LIST = { plex: [['2024-01-01', { 1000: 50 }], ['2024-03-01', { 1000: 40 }]], oc: [['2024-01-01', { 1: 20, 12: 144 }]], op: [['2024-01-01', { 1: 500, 12: 3600 }]] };
const day = (d, isk, won, euro) => [d, isk, won, euro];
const make = (sales, more) => S.unpack(Object.assign({ at: '2024-03-20T00:00', cur: ['KRW', 'EUR'], list: LIST, sales, days: [day('2024-01-01', 5e6, 1000, 0.9), day('2024-02-01', 4e6, 1300, 0.9), day('2024-03-01', 5e6, 1000, 0.9), day('2024-03-18', 5e6, 1000, 0.9)] }, more));
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), (what || '') + ' ' + a + ' is not ' + b);

test('the same discount is worth another amount on another day', () => {
  const sale = (s, p) => ({ k: 'plex', s, e: s, p: { 1000: p }, n: 'x' }), D = make([sale('2024-02-01', 20), sale('2024-01-01', 20)]);
  const [b, a] = S.worths(D, ['plex'], 1000);
  near(a.usd, 40 / 1000 / 5e6 * 1e9); near(b.usd, 40 / 1000 / 4e6 * 1e9);   // 8 and 10 dollars for a billion ISK
  near(S.money(a, 'KRW'), 8000); near(S.money(b, 'KRW'), 13000); near(S.money(b, 'EUR'), 9);
  assert.equal(S.money(a, 'JPY'), null, 'no rate, no amount');
  assert.equal(S.worth(D, sale('2024-01-01', 20), 500), null, 'a pack the sale does not have');
});

test('a day takes its own numbers or the last ones of ten days before', () => {
  const D = make([]);
  assert.equal(S.dayOf(D, '2024-02-01').d, '2024-02-01'); assert.equal(S.dayOf(D, '2024-02-11').d, '2024-02-01');
  assert.equal(S.dayOf(D, '2024-02-12'), null); assert.equal(S.dayOf(D, '2023-12-31'), null);
  assert.equal(S.full(D, 'plex', 1000, '2024-02-29'), 50); assert.equal(S.full(D, 'plex', 1000, '2024-03-01'), 40, 'the new price list');
});

test('Omega for PLEX counts at the pack price of the day, PLEX that came with it are taken off', () => {
  const plex = { k: 'plex', s: '2024-02-01', e: '2024-02-05', p: { 1000: 20 }, n: 'x' };
  const op = { k: 'op', s: '2024-02-01', e: '2024-02-03', p: { 12: 2700 }, n: 'x' }, oc = { k: 'oc', s: '2024-02-01', e: '2024-02-03', p: { 12: 25 }, n: 'x', b: { 12: 1000 } };
  const at = (l, s) => S.worth(make(l), s, 12);
  near(at([op], op).usd, 2700 * 0.05 / 12); near(at([op, plex], op).usd, 2700 * 0.04 / 12, 'the PLEX sale of that day');
  near(at([op, Object.assign({ u: 1 }, plex)], op).usd, 2700 * 0.05 / 12, 'a sale nobody could confirm does not count');
  near(at([op], op).off, 25); near(at([op], op).bill, 2700 / 12 * 4e6, 'ISK for a month'); assert.equal(at([op], op).plex, 225);
  near(at([oc], oc).usd, (108 - 50) / 12); assert.equal(at([oc], oc).bonus, 1000);
  near(S.worth(make([oc]), Object.assign({}, oc, { p: { 1: 25 } }), 1).usd, 15, 'a term nothing came with');
});

test('only confirmed sales of the past are compared with now', () => {
  const s = (d, p, more) => Object.assign({ k: 'plex', s: d, e: d, p: { 1000: p }, n: 'x' }, more);
  const now = s('2024-03-15', 10, { e: '2024-03-25' }), D = make([now, s('2024-03-01', 50, { u: 1 }), s('2024-02-01', 20), s('2024-01-01', 40)]);
  const t = S.today(D, 'plex', 1000, '2024-03-20'), rows = S.worths(D, ['plex'], 1000);
  assert.equal(t.sale, now); near(t.off, 10); near(t.row.usd, 36 / 1000 / 5e6 * 1e9); assert.equal(t.day, '2024-03-18');
  const b = S.standing(rows, S.money(t.row, 'USD'), 'USD', t.sale);
  assert.deepEqual([b.n, b.of, b.best.d], [1, 2, '2024-01-01'], 'neither the running one nor the one without a price');
  // the store's page goes before the list while it is fresh
  const shop = make([now], { shop: { at: '2024-03-19T10:00', plex: { 1000: [40, 30] }, oc: {} } });
  near(S.today(shop, 'plex', 1000, '2024-03-20').off, 25); near(S.today(shop, 'plex', 1000, '2024-03-24').off, 10, 'four days old');
  assert.equal(S.today(make([]), 'plex', 1000, '2024-06-01').day, '2024-03-18', 'old files still show their last day');
});

test('months, axis and settings', () => {
  const D = make([{ k: 'plex', s: '2024-02-01', e: '', p: { 1000: 20, 500: 30 }, n: '' }, { k: 'plex', s: '2024-02-20', e: '', p: { 1000: 25 }, n: '' }, { k: 'op', s: '2024-01-01', e: '', p: { 12: 2700 }, n: '' }]);
  assert.deepEqual(S.calendar(D, ['plex']), { 2024: [0, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }); near(S.calendar(D, ['oc', 'op'])[2024][0], 25);
  assert.deepEqual(S.ticks(5.1, 11.8, 5), [4, 6, 8, 10, 12]);
  for (const [lo, hi] of [[7000, 16200], [3.9, 12], [430, 1180]]) { const k = S.ticks(lo, hi, 5); assert.ok(k[0] <= lo && k[k.length - 1] >= hi && k.length <= 8, k.join()); }
  assert.deepEqual(S.readCfg(null), { view: 'plex', pack: 1000, mon: 12, cur: '' });
  assert.deepEqual(S.readCfg({ view: 'x', pack: 7, mon: '<b>', cur: '<i>' }), { view: 'plex', pack: 1000, mon: 12, cur: '' });
});

test('the list kept by hand: dates, packs and notices make sense', () => {
  const D = S.unpack(RAW), one = {};
  assert.ok(HAND.length >= 95);
  for (const s of HAND) {
    const id = s.k + ' ' + s.s;
    assert.ok(['plex', 'oc', 'op'].includes(s.k) && /^\d{4}-\d\d-\d\d$/.test(s.s) && (!s.e || s.e >= s.s), id); assert.ok(!one[id], id + ' twice'); one[id] = 1;
    assert.ok(s.s >= '2022-05-17', id + ' is older than the first price list');
    assert.ok(!s.e || Date.parse(s.e) - Date.parse(s.s) < 45 * 864e5, id + ' is too long');
    assert.ok(s.n ? /^[a-z0-9-]+$/.test(s.n) : s.u, id + ' without a notice has to say so');
    for (const n of Object.keys(s.p)) {
      const off = S.off(D, s, n);
      assert.ok((s.k === 'plex' ? S.PACKS : S.MONTHS).includes(+n) && off >= 0 && off <= 50, id + ' ' + n + ': ' + off); assert.ok(off > 0 || s.b, id + ' gives nothing');
    }
  }
});

test('data/sales.json: every sale can be counted in every currency, and the numbers of known days', () => {
  const D = S.unpack(RAW);
  assert.deepEqual(RAW.sales.filter((s) => !s.a).map((s) => s.k + s.s).sort(), HAND.map((s) => s.k + s.s).sort(), 'built from the list as it is');
  assert.deepEqual(RAW.days.map((r) => r[0]), RAW.days.map((r) => r[0]).slice().sort()); assert.equal(new Set(RAW.days.map((r) => r[0])).size, RAW.days.length);
  for (const r of D.days) assert.ok(r.isk > 2e6 && r.isk < 2e7, r.d + ' ' + r.isk);
  for (const s of D.sales) for (const n of Object.keys(s.p)) for (const c of D.cur) assert.ok(S.money(S.worth(D, s, n), c) > 0, s.k + s.s + ' ' + n + ' ' + c);
  for (const c of Object.values(S.OWN)) assert.ok(D.cur.includes(c), c);
  // 2025-04-17: 20% off 44.99 dollars, 6,612,000 ISK for a PLEX, 1,416.4 won for a dollar
  const r = S.worth(D, D.sales.find((s) => s.k === 'plex' && s.s === '2025-04-17'), 1000);
  assert.equal(r.pay, 35.99); assert.equal(r.isk, 6612000); assert.equal(Math.round(S.money(r, 'KRW') / 10), 771);
  assert.ok(read('data/sales.json').length < 90000, 'small enough for a phone');
});

const py = (code) => {
  const r = spawnSync('python3', ['-c', 'import json, sys, datetime as dt\nsys.path.insert(0, ' + JSON.stringify(path.join(__dirname, '..', 'tools')) + ')\nimport build_sales as B\nD = dt.date.fromisoformat\n' + code], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};

test('the builder: what it reads from the store, the Bank of Russia and the market', () => {
  const card = (title, ask, was) => `<div class="x_title">${title}</div><div class="x_price"><sup>$</sup><data class="u" value="${ask}">${ask}</data>${was ? `<span class="x_strikeThrough">$${was}</span>` : ''}</div></div></a>`;
  const page = card('20,000 PLEX + 12 Ghost&#x27;s SKINs', '520.00', '650') + card('1,000 PLEX', '45.00') + card('12 Months Omega', '9.00', '12') + card('1 Month Omega + Bonus Items', '20.00') + card('Weekend Fleet Pack', '3.75', '4.98') + card('777 PLEX', '1.00', '9');
  assert.deepEqual(py('print(json.dumps(B.shop(' + JSON.stringify(page) + ')))'), { plex: { 20000: [650, 520], 1000: [45, 45] }, oc: { 12: [144, 108], 1: [20, 20] } }, 'Omega is priced by the month there; packs nobody asked about are left out');
  assert.deepEqual(py(`print(json.dumps(B.roubles('<Record Date="26.12.2026" Id="R01235"><Nominal>1</Nominal><Value>81,9040</Value></Record><Record Date="09.01.2026" Id="R"><Nominal>10</Nominal><Value>1 081,50</Value></Record>')))`), { '2026-12-26': 81.904, '2026-01-09': 108.15 });
  assert.equal(py('print(json.dumps(B.traded([(5, 9e6), (900, 5.4e6 + .4), (0, 1e6)])))'), 5400000, 'the market that traded more');
  assert.deepEqual(py("print(json.dumps([B.rate({'2026-01-02': 7}, D(d)) for d in ('2026-01-02', '2026-01-12', '2026-01-13', '2026-01-01')]))"), [7, 7, null, null]);
  const w = py("print(json.dumps([str(d) for d in B.wanted([{'s': '2022-06-02'}, {'s': '2030-01-01'}], D('2022-06-08'))]))");
  assert.deepEqual(w, ['2022-05-17', '2022-05-23', '2022-05-30', '2022-06-02', '2022-06-06', '2022-06-08']);
});

test('the builder: a sale only the store shows is added, carried on, and left to the list once that has it', () => {
  const found = { plex: { 1000: [45, 36], 500: [25, 25] }, oc: { 1: [20, 20] } };
  const run = (auto, sales, d, f) => py(`print(json.dumps(B.spotted(json.loads(${JSON.stringify(JSON.stringify(auto))}), json.loads(${JSON.stringify(JSON.stringify(f || found))}), json.loads(${JSON.stringify(JSON.stringify(sales))}), D('${d}'))))`);
  const first = { k: 'plex', s: '2027-02-01', e: '', p: { 1000: 20 }, n: '', a: 1, t: '2027-02-01' };
  assert.deepEqual(run([], [], '2027-02-01'), [first]);
  assert.deepEqual(run([first], [], '2027-02-02'), [Object.assign({}, first, { t: '2027-02-02' })], 'the same one a day later');
  assert.deepEqual(run([first], [], '2027-02-09', { plex: {}, oc: {} }), [first], 'over: it keeps the last day it was seen');
  assert.equal(run([first], [], '2027-02-09').length, 2, 'the same discount again a week later is another sale');
  const hand = { k: 'plex', s: '2027-01-31', e: '2027-02-05', p: { 1000: 20 }, n: 'x' };
  assert.deepEqual(run([first], [hand], '2027-02-02'), []); assert.deepEqual(run([], [Object.assign({}, hand, { k: 'op' })], '2027-02-01'), [first], 'another kind is another sale');
});

test('texts in seven languages, and the page is built and packed with the others', () => {
  const src = read('app/sale.js'), keys = new Set([...src.matchAll(/'((?:sale|util)\.[\w.]+)'/g)].map((m) => m[1]));
  for (const k of [...keys, 'util.home.sale']) assert.ok(T[k] && T[k].length === 7 && T[k].every(Boolean), k);
  for (const k of Object.keys(T).filter((x) => /^sale\./.test(x))) assert.ok(keys.has(k), k + ' is used nowhere');
  // owner, 2026-12-26: "10억 이란 표현 안써.. M B T 단위로 맞춰줘"
  for (const k of Object.keys(T).filter((x) => /^sale\./.test(x))) for (const s of T[k]) assert.doesNotMatch(s, /억|億|[mb]illi|иллиард|млрд|Mrd|\bMd\b|millones/, k);
  for (const k of Object.keys(T)) assert.doesNotMatch(JSON.stringify(T[k][0]) || '', /\d(?:천만|백만|억)/, k);
  assert.doesNotMatch(read('app/guide-ko.js'), /\d(?:천만|백만|억)/); assert.doesNotMatch(read('app/map.js'), /'억'/);
  assert.match(read('map.html'), /<template id="saleSource"><script src="app\/sale\.js/);
  for (const f of ['.github/workflows/build.yml', 'desktop-map/scripts/prepare-web.js']) assert.ok(read(f).includes('app/sale.js'), f);
  assert.match(read('.github/workflows/pages.yml'), /python3 tools\/build_sales\.py \|\| echo/); assert.match(read('app/map.js'), /saleSrc: siteData\('sales'\)/);
});
