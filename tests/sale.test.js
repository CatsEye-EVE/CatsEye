// PLEX, Omega and Skill Extractor sales (app/sale.js): what a sale came to with the PLEX price and the exchange rate of its day, which sales
// may be compared, and the file behind it (data/sales.json, tools/build_sales.py, the list kept by hand in tools/sales.json).
// Owner, 2026-12-26: the sales with the PLEX price of the time and the exchange rate, "general first, then each language's".
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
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
  near(S.money(a, 'KRW'), 8000); near(S.money(b, 'KRW'), 13000); near(S.money(b, 'EUR'), 10, 'the store asks as many euros as dollars, whatever the rate');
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
  // the store is read once a day: a sale of the list that ended or began since counts all the same
  const over = make([s('2024-03-10', 25, { e: '2024-03-19' })], { shop: { at: '2024-03-19T11:30', plex: { 1000: [40, 30] }, oc: {} } });
  near(S.today(over, 'plex', 1000, '2024-03-19').off, 25); near(S.today(over, 'plex', 1000, '2024-03-20').off, 0, 'over since midnight');
  const fresh = make([s('2024-03-20', 20, { e: '2024-03-25' })], { shop: { at: '2024-03-19T11:30', plex: { 1000: [40, 40] }, oc: {} } });
  near(S.today(fresh, 'plex', 1000, '2024-03-20').off, 20, 'began after the reading');
});

test('months, axis and settings', () => {
  const D = make([{ k: 'plex', s: '2024-02-01', e: '', p: { 1000: 20, 500: 30 }, n: '' }, { k: 'plex', s: '2024-02-20', e: '', p: { 1000: 25 }, n: '' }, { k: 'op', s: '2024-01-01', e: '', p: { 12: 2700 }, n: '' }]);
  // the cheapest sale of a month with the pack that is chosen, in money: percents of two packs cannot be compared
  const C = S.calendar(D, ['plex'], 1000, 'KRW'); assert.deepEqual(Object.keys(C), ['2024']); assert.deepEqual(C[2024].map((r) => r && r.d), [null, '2024-02-01', ...Array(10).fill(null)]);
  near(S.money(C[2024][1], 'KRW'), 13000); assert.deepEqual(S.calendar(D, ['plex'], 3000, 'KRW'), {}); assert.equal(S.calendar(D, ['oc', 'op'], 12, 'USD')[2024][0].off, 25);
  const two = make([{ k: 'plex', s: '2024-01-01', e: '', p: { 1000: 90 }, n: '', u: 1 }, { k: 'plex', s: '2024-01-05', e: '', p: { 1000: 10 }, n: '' }]);
  assert.equal(S.calendar(two, ['plex'], 1000, 'USD')[2024][0].d, '2024-01-05', 'a confirmed one goes first');
  assert.deepEqual(S.ticks(5.1, 11.8, 5), [4, 6, 8, 10, 12]);
  for (const [lo, hi] of [[7000, 16200], [3.9, 12], [430, 1180]]) { const k = S.ticks(lo, hi, 5); assert.ok(k[0] <= lo && k[k.length - 1] >= hi && k.length <= 8, k.join()); }
  const plain = { view: 'plex', pack: 1000, mon: 12, ext: 10, ahead: false, hide: [], span: 0, stock: 1000, cur: '' };
  assert.deepEqual(S.readCfg(null), plain); assert.deepEqual(S.readCfg({ view: 'x', pack: 7, mon: '<b>', cur: '<i>', hide: 'v', span: 9, stock: '1' }), plain);
  assert.deepEqual(S.readCfg({ hide: ['fx', 'x', 'v'], span: 2 }).hide, ['v', 'fx']); assert.equal(S.readCfg({ hide: ['v', 'isk', 'fx'] }).hide.length, 2, 'a line is left');
  assert.deepEqual([[1, 3], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5]].map(([n, of]) => S.level({ n, of })), ['', 'lo', 'mid', 'mid', 'hi', 'hi']);
});

// owner, 2026-12-26: "스팀에서 구매할때와 공홈에서 구매할때가 또 다르거든?"
test('every place that sells it now, the cheapest first', () => {
  const steam = (ask, at) => ({ at: (at || '2024-03-20') + 'T11:30', log: [['2024-03-10', { KRW: { plex: { 1000: [39000, 39000] }, oc: {} } }], ['2024-03-20', { KRW: { plex: { 1000: [39000, ask] }, oc: { 12: [140000, 140000] } } }]] });
  const sale = { k: 'plex', s: '2024-03-18', e: '2024-03-25', p: { 1000: 20 }, n: 'x' }, nes = { k: 'op', s: '2024-03-18', e: '2024-03-25', p: { 12: 2700 }, n: 'x' };
  const at = (D, view, n, cur, d) => S.offers(D, view, n, cur, d || '2024-03-20');
  let D = make([sale, nes], { steam: steam(31200) }), l = at(D, 'plex', 1000, 'KRW');
  assert.deepEqual(l.map((o) => [o.at, o.ask, o.cur, Math.round(o.v), Math.round(o.off)]), [['steam', 31200, 'KRW', 6240, 20], ['eve', 32, 'USD', 6400, 20]], 'no exchange rate for Steam');
  assert.equal(l[1].sale, sale); assert.equal(l[0].sale, null, 'nobody knows when it ends there');
  l = at(D, 'omega', 12, 'KRW');
  assert.deepEqual(l.map((o) => [o.at, Math.round(o.v)]), [['nes', Math.round(2700 * 31.2 / 12)], ['steam', 11667], ['eve', 12000]]); assert.equal(l[0].via, 'steam', 'its PLEX from where they are cheapest'); near(l[0].bill, 225 * 5e6);
  assert.deepEqual(at(D, 'plex', 1000, 'EUR').map((o) => o.at), ['eve'], 'Steam has no price in that currency'); assert.deepEqual(at(D, 'plex', 1000, 'JPY'), []);
  assert.equal(at(D, 'omega', 12, 'EUR')[0].via, 'eve');
  assert.equal(at(D, 'plex', 1000, 'KRW', '2024-03-23').length, 1, 'a reading of three days ago is too old');
  D = make([Object.assign({}, sale, { e: '2024-03-20' })], { steam: steam(31200) }); near(S.steam(D, 'plex', 1000, 'KRW', '2024-03-21')[1], 39000, 'over with the sale');
  near(S.steamThen(D, sale, 1000, 'KRW'), 31200); assert.equal(S.steamThen(D, Object.assign({}, sale, { s: '2024-01-01', e: '2024-01-05' }), 1000, 'KRW'), null, 'nobody noted it'); assert.equal(S.steamThen(make([]), sale, 1000, 'KRW'), null);
});

// owner, 2026-12-26: "언제 플렉스를 현금으로 사서 몇달 뒤에 하는 NES 이벤트때 오메가 결제했으면 제일 효율이 좋았다"
test('PLEX bought in a sale and spent on Omega in a later one', () => {
  const plex = (d, p, more) => Object.assign({ k: 'plex', s: d, e: d, p: { 1000: p }, n: 'x' }, more), nes = { k: 'op', s: '2024-03-18', e: '2024-03-20', p: { 12: 2700 }, n: 'x' };
  const run = (l, cur) => S.ahead(make([nes, ...l]), 12, 1000, cur || 'KRW');
  // 50 dollars less 20% at 1,300 won in February, 40 dollars less 10% at 1,000 won on the day, 50 less 30% at 1,000 in January
  let [x] = run([plex('2024-02-01', 20), plex('2024-03-18', 10)]);
  assert.deepEqual([x.buy.s, x.lag, x.off], ['2024-03-18', 0, 10]); near(x.v, 2700 * 36 / 12); near(x.then, x.v);
  [x] = run([plex('2024-02-01', 20), plex('2024-01-01', 30)]); assert.deepEqual([x.buy.s, x.lag], ['2024-01-01', 77]); near(x.v, 2700 * 35 / 12); near(x.then, 2700 * 40 / 12, 'without a sale on the day');
  assert.equal(run([plex('2024-01-01', 90, { u: 1 })]).length, 0, 'only what a notice confirms'); assert.equal(run([plex('2024-03-21', 90)]).length, 0, 'not after the Omega sale');
  [x] = run([plex('2024-01-01', 30), plex('2024-03-18', 50, { u: 1 })]); assert.equal(x.then, null, 'the price of that day is not known');
  assert.equal(run([plex('2024-01-01', 30)], 'JPY').length, 0);
  // the numbers given to the owner: PLEX of 27 November 2026, Omega of 24 December, a month for 10,137 won
  const best = S.ahead(S.unpack(RAW), 12, 1000, 'KRW').filter((r) => r.sale.s <= '2026-12-24').sort((a, b) => a.v - b.v)[0];
  assert.deepEqual([best.buy.s, best.sale.s, Math.round(best.v / 10)], ['2026-11-27', '2026-12-24', 1014]);
});

// owner, 2027-01-02: "그 주사기 할인도 환산체감가 넣었으면하는데", "nes할인도 잊지말고"
test('Skill Extractors: money for one in either store, and what it is against Jita', () => {
  const list = Object.assign({}, LIST, { xc: [['2024-01-01', { 1: 4, 10: 35 }]], xp: [['2024-01-01', { 10: 1200 }]] }), ext = [4e8, 4e8, 5e8, 5e8];
  const two = { k: 'xc', s: '2024-02-01', e: '2024-02-05', p: { 1: 50, 10: 50 }, n: 'x' }, nes = { k: 'xp', s: '2024-03-18', e: '2024-03-25', p: { 10: 600 }, n: 'x' }, plex = { k: 'plex', s: '2024-03-18', e: '2024-03-25', p: { 1000: 20 }, n: 'x' };
  const D = make([two, nes], { list, ext });
  let r = S.worth(D, two, 10); near(r.usd, 1.75); near(S.money(r, 'KRW'), 2275); near(r.off, 50); assert.equal(r.ext, 4e8); near(S.sold(r.usd, r.ext), 4.375, 'money for 1B ISK once they are sold');
  r = S.worth(D, nes, 10); near(r.usd, 60 * .05 * .8, '60 PLEX each, at the list price of March'); near(r.off, 50); near(r.bill, 60 * 5e6);
  near(S.worth(make([nes, plex], { list, ext }), nes, 10).usd, 60 * .032, 'PLEX on sale that day');
  assert.equal(S.worth(D, nes, 1), null, 'a pack the New Eden Store does not have'); assert.equal(S.sold(2, 0), null);
  // today: 60 PLEX at 4 cents, 35 dollars for 10, and 500M ISK in Jita, which is 100 PLEX
  let l = S.offers(D, 'ext', 10, 'KRW', '2024-03-20'); assert.deepEqual(l.map((o) => [o.at, Math.round(o.v), o.cur, o.ask]), [['nes', 2400, 'PLEX', 600], ['eve', 3500, 'USD', 35], ['jita', 4000, 'ISK', 5e8]]);
  assert.deepEqual(S.offers(D, 'ext', 1, 'KRW', '2024-03-20').map((o) => o.at), ['eve', 'jita'], 'singles are not in the New Eden Store');
  const c = S.calendar(D, ['xc', 'xp'], 10, 'USD')[2024]; near(c[1].usd, 1.75); near(c[2].usd, 2.4);
  // a file from before the extractors: nothing to show, nothing that breaks
  const old = make([plex]); assert.deepEqual(S.offers(old, 'ext', 10, 'KRW', '2024-03-20'), []); assert.deepEqual(S.worths(old, ['xc', 'xp'], 10), []); assert.equal(S.offers(old, 'plex', 1000, 'KRW', '2024-03-20').length, 1);
  assert.equal(S.readCfg({ view: 'ext', ext: 50 }).view, 'ext'); assert.equal(S.readCfg({ view: 'toString', ext: 7 }).view, 'plex'); assert.equal(S.readCfg({ ext: 7 }).ext, 10);
});

test('the list kept by hand: dates, packs and notices make sense', () => {
  const D = S.unpack(RAW), one = {};
  assert.ok(HAND.length >= 110);
  for (const s of HAND) {
    const id = s.k + ' ' + s.s;
    assert.ok(['plex', 'oc', 'op', 'xc', 'xp'].includes(s.k) && /^\d{4}-\d\d-\d\d$/.test(s.s) && (!s.e || s.e >= s.s), id); assert.ok(!one[id], id + ' twice'); one[id] = 1;
    assert.ok(s.s >= '2022-05-17', id + ' is older than the first price list');
    assert.ok(!s.e || Date.parse(s.e) - Date.parse(s.s) < 45 * 864e5, id + ' is too long');
    assert.ok(s.n ? /^[a-z0-9-]+$/.test(s.n) : s.u, id + ' without a notice has to say so');
    for (const n of Object.keys(s.p)) {
      const off = S.off(D, s, n);
      assert.ok((s.k === 'plex' ? S.PACKS : s.k[0] === 'x' ? S.EXTS : S.MONTHS).includes(+n) && off >= 0 && off <= 50, id + ' ' + n + ': ' + off); assert.ok(off > 0 || s.b, id + ' gives nothing');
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
  assert.equal(RAW.ext.length, RAW.days.length); for (const r of D.days) assert.ok(r.ext > 2e8 && r.ext < 1.2e9, r.d + ' ' + r.ext);
  // 2025-04-17: 20% off 44.99 dollars, 6,612,000 ISK for a PLEX, 1,416.4 won for a dollar
  const r = S.worth(D, D.sales.find((s) => s.k === 'plex' && s.s === '2025-04-17'), 1000);
  assert.equal(r.pay, 35.99); assert.equal(r.isk, 6612000); assert.equal(Math.round(S.money(r, 'KRW') / 10), 771);
  assert.ok(read('data/sales.json').length < 90000, 'small enough for a phone');
  const [d, now] = RAW.steam.log[RAW.steam.log.length - 1]; assert.ok(d >= '2026-12-26' && Object.keys(now).every((c) => D.cur.includes(c)) && ['USD', ...new Set(Object.values(S.OWN))].every((c) => now[c]), 'Steam in the currency of every language');
  for (const c of Object.keys(now)) for (const n of S.PACKS) assert.ok(now[c].plex[n][1] > 0 && now[c].plex[n][1] <= now[c].plex[n][0], c + ' ' + n);
});

const py = (code) => {
  const r = spawnSync('python3', ['-c', 'import json, sys, datetime as dt\nsys.path.insert(0, ' + JSON.stringify(path.join(__dirname, '..', 'tools')) + ')\nimport build_sales as B\nD = dt.date.fromisoformat\n' + code], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};

test('the builder: what it reads from the store, the Bank of Russia and the market', () => {
  const card = (title, ask, was) => `<div class="x_title">${title}</div><div class="x_price"><sup>$</sup><data class="u" value="${ask}">${ask}</data>${was ? `<span class="x_strikeThrough">$${was}</span>` : ''}</div></div></a>`;
  const page = card('20,000 PLEX + 12 Ghost&#x27;s SKINs', '520.00', '650') + card('1 Skill Extractor', '4.00') + card('10x Skill Extractors', '28.00', '35.00') + card('50x Skill Extractors', '165.00') + card('10 Daily Alpha Injectors', '7.00') + card('1,000 PLEX', '45.00') + card('12 Months Omega', '9.00', '12') + card('1 Month Omega + Bonus Items', '20.00') + card('Weekend Fleet Pack', '3.75', '4.98') + card('777 PLEX', '1.00', '9');
  assert.deepEqual(py('print(json.dumps(B.shop(' + JSON.stringify(page) + ')))'), { plex: { 20000: [650, 520], 1000: [45, 45] }, oc: { 12: [144, 108], 1: [20, 20] }, xc: { 1: [4, 4], 10: [35, 28], 50: [165, 165] } }, 'Omega is priced by the month there; packs nobody asked about are left out');
  // 2 for 1: the price stays, the title says how many one gets (the store's page in such a sale: 1+1, 10+10 and 100)
  assert.deepEqual(py('print(json.dumps(B.shop(' + JSON.stringify(card('1+1 Skill Extractors', '4.00') + card('10+10 Skill Extractors', '35.00') + card('100 Skill Extractors', '165.00')) + ')))').xc, { 1: [4, 2], 10: [35, 17.5], 50: [165, 82.5] });
  assert.deepEqual(py(`print(json.dumps(B.roubles('<Record Date="26.12.2026" Id="R01235"><Nominal>1</Nominal><Value>81,9040</Value></Record><Record Date="09.01.2026" Id="R"><Nominal>10</Nominal><Value>1 081,50</Value></Record>')))`), { '2026-12-26': 81.904, '2026-01-09': 108.15 });
  assert.equal(py('print(json.dumps(B.traded([(5, 9e6), (900, 5.4e6 + .4), (0, 1e6)])))'), 5400000, 'the market that traded more');
  assert.deepEqual(py("print(json.dumps([B.rate({'2026-01-02': 7}, D(d)) for d in ('2026-01-02', '2026-01-12', '2026-01-13', '2026-01-01')]))"), [7, 7, null, null]);
  const w = py("print(json.dumps([str(d) for d in B.wanted([{'s': '2022-06-02'}, {'s': '2030-01-01'}], D('2022-06-08'))]))");
  assert.deepEqual(w, ['2022-05-17', '2022-05-23', '2022-05-30', '2022-06-02', '2022-06-06', '2022-06-08']);
});

test('the builder: both stores once a day after downtime, and what Steam says', () => {
  const at = (was, now) => py(`print(json.dumps(B.due('${was}', dt.datetime.fromisoformat('${now}+00:00'))))`);
  assert.equal(at('', '2027-01-05T03:00'), true); assert.equal(at('2027-01-05T11:20', '2027-01-05T12:20'), false, 'read today'); assert.equal(at('2027-01-05T11:20', '2027-01-06T11:10'), false, 'the servers are still down');
  assert.equal(at('2027-01-05T11:20', '2027-01-06T11:20'), true); assert.equal(at('2027-01-05T10:00', '2027-01-05T11:20'), true, 'read before the downtime of today'); assert.equal(at('2027-01-03T23:00', '2027-01-05T09:00'), true, 'yesterday was missed');
  const x = (name, currency, initial, final) => ({ name: 'EVE Online: ' + name, price_overview: { currency, initial, final } });
  const dlc = JSON.stringify({ dlc: [x('1000 PLEX', 'KRW', 5895000, 4716000), x('12 Months Omega Time', 'KRW', 18864000, 18864000), x('1 Month Omega Time', 'KRW', 2620000, 2620000), x('7 Days Omega time', 'KRW', 917000, 917000), x('777 PLEX', 'KRW', 100, 100), x('500 PLEX', 'USD', 2500, 2500), { name: 'EVE Online: 3000 PLEX' }, x('Starter pack', 'KRW', 655000, 655000)] });
  assert.deepEqual(py(`print(json.dumps(B.steam(${JSON.stringify(dlc)}, 'KRW')))`), { plex: { 1000: [58950, 47160] }, oc: { 12: [188640, 188640], 1: [26200, 26200] } });
  assert.deepEqual(py("print(json.dumps(B.steam('{}', 'KRW')))"), { plex: {}, oc: {} });
  const note = (log, got, d) => py(`print(json.dumps(B.noted(${JSON.stringify(log)}, ${JSON.stringify(got)}, D('${d}'))))`), one = [['2027-01-01', { KRW: 1, USD: 2 }]];
  assert.deepEqual(note([], { KRW: 1 }, '2027-01-01'), [['2027-01-01', { KRW: 1 }]]); assert.deepEqual(note(one, { KRW: 1 }, '2027-01-02'), one, 'nothing changed');
  assert.deepEqual(note(one, { KRW: 3 }, '2027-01-02'), [...one, ['2027-01-02', { KRW: 3, USD: 2 }]], 'a currency that did not answer keeps its price'); assert.deepEqual(note(one, { KRW: 3 }, '2027-01-01'), [['2027-01-01', { KRW: 3, USD: 2 }]], 'one line a day');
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
  for (const k of Object.keys(T).filter((x) => /^sale\./.test(x))) assert.ok(keys.has(k) || ['sale.lo', 'sale.mid', 'sale.hi'].includes(k), k + ' is used nowhere');
  // owner, 2026-12-26: "10억 이란 표현 안써.. M B T 단위로 맞춰줘"
  for (const k of Object.keys(T).filter((x) => /^sale\./.test(x))) for (const s of T[k]) assert.doesNotMatch(s, /억|億|[mb]illi|иллиард|млрд|Mrd|\bMd\b|millones/, k);
  // owner, 2026-12-26: "게임 안 상점 이라는 표현보다는 뉴에덴스토어 NES New Eden Store 이쪽이 낫겠는데"
  assert.equal(T['sale.op'][0], '뉴 에덴 스토어(NES)'); assert.ok(T['sale.op'].slice(1).every((s) => s === 'New Eden Store (NES)'));
  for (const k of Object.keys(T).filter((x) => /^sale\./.test(x))) assert.doesNotMatch(T[k].join(), /게임 안 상점|in-game store/i, k);
  for (const k of Object.keys(T)) assert.doesNotMatch(JSON.stringify(T[k][0]) || '', /\d(?:천만|백만|억)/, k);
  assert.doesNotMatch(read('app/guide-ko.js'), /\d(?:천만|백만|억)/); assert.doesNotMatch(read('app/map.js'), /'억'/);
  assert.match(read('map.html'), /<template id="saleSource"><script src="app\/sale\.js/);
  for (const f of ['.github/workflows/build.yml', 'desktop-map/scripts/prepare-web.js']) assert.ok(read(f).includes('app/sale.js'), f);
  assert.match(read('.github/workflows/pages.yml'), /python3 tools\/build_sales\.py --live "\$SALES_LIVE" --cache sales-cache\.json; then/); assert.match(read('app/map.js'), /saleSrc: siteData\('sales'\)/);
});

test('current Omega uses the live PLEX quote, historical Omega keeps the listed sale', () => {
  const D = S.unpack({ ...RAW, steam: null, shop: { at: '2026-12-27T12:00', plex: { 1000: [45, 45] }, oc: {} } });
  near(S.offers(D, 'omega', 12, 'USD', '2026-12-27').find(o => o.at === 'nes').v, 10.125);
  near(S.worth(D, D.sales.find(s => s.k === 'op' && s.s === '2026-12-24'), 12).usd, 8.1);
});

test('old market numbers do not bring back expired PLEX sales', () => {
  const offers = S.offers(S.unpack(RAW), 'omega', 12, 'USD', '2027-01-05');
  assert.deepEqual(offers.map(o => [o.at, o.v]), [['eve', 12], ['nes', 13.5]]);
});

test('Steam counts a discount already running, only on observed days and in a fresh currency', () => {
  const sale = { k: 'plex', s: '2027-01-03', e: '2027-01-05' }, at = '2027-01-09T12:00';
  const steam = { at, times: { KRW: '2027-01-05T12:00', USD: at }, seen: { KRW: ['2027-01-01', '2027-01-05'] },
    log: [['2027-01-01', { KRW: { plex: { 1000: [100, 80] } } }]] };
  const D = make([], { steam });
  assert.equal(S.steamThen(D, sale, 1000, 'KRW'), 80);
  assert.equal(S.steamThen(D, { ...sale, e: '2027-01-04' }, 1000, 'KRW'), null);
  assert.equal(S.steam(D, 'plex', 1000, 'KRW', '2027-01-09'), null);
  steam.log.push(['2027-01-04', { KRW: { plex: { 1000: [100, 70] } } }]);
  assert.equal(S.steamThen(D, sale, 1000, 'KRW'), 70);
});

// Run consecutive Pages builds in memory. All outside sources are offline unless supplied below.
const builds = code => py(`
import tempfile
from pathlib import Path
tmp = tempfile.TemporaryDirectory()
cache = Path(tmp.name) / 'sales.json'
sys.argv = ['sales', '--cache', str(cache)]
repo = B.load(B.ROOT / 'data/sales.json')
cache.write_text(json.dumps(repo))
def offline(*args):
    raise OSError('offline')
B.fetch = B.ecb = B.cbr = B.everef = offline
B.store = lambda path, doc: cache.write_text(json.dumps(doc))
class Clock(dt.datetime):
    @classmethod
    def now(cls, zone):
        return cls.fromisoformat(date + 'T14:00+00:00')
dt.datetime = Clock
def build(d):
    global date
    date = d
    B.esi = lambda *args: {(D(d) - B.DAY).isoformat(): 500000000 if args else 5000000}
    B.main()
    return B.load(cache)
` + code);

test('Pages keeps cached changes and automatic sales through an outage and a shorter live copy', () => {
  const flow = read('.github/workflows/pages.yml');
  for (const action of ['restore', 'save']) assert.ok(flow.includes('actions/cache/' + action + '@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 # v6\n        with:\n          path: sales-cache.json'));
  assert.deepEqual(builds(`
repo['steam']['log'].append(['2026-12-27', {'KRW': {'plex': {'1000': [100, 75]}, 'oc': {}}}])
repo['steam']['at'] = '2026-12-27T13:00'
repo['sales'].append(dict(k='oc', s='2026-12-27', t='2026-12-27', e='', a=1, p={'1': 5}))
cache.write_text(json.dumps(repo))
a = build('2026-12-27')
short = B.load(B.ROOT / 'data/sales.json')
short['at'] = '2026-12-28T13:00'
B.fetch = lambda url, *args: json.dumps(short).encode() if url == B.LIVE else offline()
b = build('2026-12-28')
print(json.dumps([[len(x['steam']['log']), x['steam']['at'], sum(s.get('a', 0) for s in x['sales'])] for x in (a, b)]))
`), Array(2).fill([2, '2026-12-27T13:00', 1]));
});

test('a failed sales build leaves the last history on the site, and keeps no copy of its own', () => {
  const flow = read('.github/workflows/pages.yml'), step = flow.slice(flow.indexOf('        id: sales\n'), flow.indexOf('      - name: Keep the sales history'));
  const run = step.slice(step.indexOf('run: |') + 6).replace(/^ {10}/gm, ''), os = require('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ce-sales-'));
  try {
    fs.writeFileSync(path.join(dir, 'python3'), '#!/bin/sh\ncase "$1" in *last_data*) echo https://example.org/;; *) exit 3;; esac\n', { mode: 0o755 });
    fs.writeFileSync(path.join(dir, 'curl'), '#!/bin/sh\nexit 22\n', { mode: 0o755 });
    const r = spawnSync('bash', ['-e', '-c', run], { cwd: dir, env: { PATH: dir + ':' + process.env.PATH, GITHUB_OUTPUT: path.join(dir, 'out') } });
    assert.equal(r.status, 3, r.stderr.toString());
    assert.ok(!fs.existsSync(path.join(dir, 'out')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  assert.deepEqual(builds(`
import urllib.error
out = cache.with_name('out.json')
B.store = lambda path, doc: out.write_text(json.dumps(doc))
sys.argv += ['--fallback']
B.main()
assert B.load(out) == repo
out.unlink()
cache.write_text('{"v":1}')
for fallback in (True, False):
    try:
        build('2026-12-27')
        assert False
    except SystemExit as e:
        assert e.code == 3 and not out.exists()
    if fallback:
        sys.argv.pop()
def missing(url, *args):
    raise urllib.error.HTTPError(url, 404, 'missing', {}, None)
B.fetch = missing
build('2026-12-27')
print(json.dumps(B.load(out)['v']))
`), 1);
  assert.match(flow, /if: steps\.sales\.outputs\.made == 'yes'/);
  assert.deepEqual(py(`
import contextlib, io, tempfile
from pathlib import Path
f = Path(tempfile.mkdtemp()) / 'x.json'
f.write_text('{"v": 1, "da')
with contextlib.redirect_stderr(io.StringIO()):
    print(json.dumps([B.saved(str(f)), B.saved(None), B.saved('/nowhere')]))
`), [{}, {}, {}]);
});

test('a failed Steam currency retries alone before the next downtime', () => {
  assert.deepEqual(builds(`
calls = []
B.fetch = lambda url, *args: offline() if url in (B.SHOP, B.LIVE) else url
def steam(text, c):
    calls.append(c)
    return offline() if c == 'KRW' else repo['steam']['log'][-1][1][c]
B.steam = steam
a = build('2026-12-27')
calls.clear()
b = build('2026-12-27')
print(json.dumps([calls, b['steam']['times']['KRW'], b['steam']['times']['USD'], len(b['steam']['log'])]))
`), [['KRW'], RAW.steam.at, '2026-12-27T14:00', 1]);
});

test('a carried rate expires ten days after the observation across daily builds', () => {
  assert.deepEqual(builds(`
rows = [build((D('2026-12-26') + i * B.DAY).isoformat())['days'][-1] for i in range(1, 15)]
print(json.dumps([rows[i][2] for i in (9, 10, 13)]))
`), [1334.75, null, null]);
});

test('manual entries replace automatic ones even before downtime or when the store fails', () => {
  assert.deepEqual(builds(`
repo['sales'].append(dict(k='plex', s='2026-12-23', t='2026-12-26', e='', a=1, p={'1000': 20}))
cache.write_text(json.dumps(repo))
print(json.dumps([sum(s.get('a', 0) for s in build(d)['sales']) for d in ['2026-12-26', '2026-12-27']]))
`), [0, 0]);
});

test('a missing live history is distinguished from an unreadable one', () => {
  assert.deepEqual(py(`
import contextlib, io, urllib.error
def fail(url):
    raise urllib.error.HTTPError(url, status, 'failed', {}, None)
B.fetch = fail
out = []
for status in (404, 503):
    with contextlib.redirect_stderr(io.StringIO()) as messages:
        assert B.live(B.LIVE) == ({} if status == 404 else None)
    out.append('first sales build' in messages.getvalue())
print(json.dumps(out))
`), [true, false]);
});

test('a January sale valued with December prices opens the new calendar year', () => {
  const D = make([{ k: 'plex', s: '2027-01-01', e: '', p: { 1000: 20 }, n: '' }], { days: [day('2026-12-31', 5e6, 1000, .9)] });
  const C = S.calendar(D, ['plex'], 1000, 'USD');
  assert.deepEqual(Object.keys(C), ['2026', '2027']);
  assert.equal(C[2027][0].d, '2027-01-01');
});
