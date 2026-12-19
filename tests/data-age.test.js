'use strict';
// How old the market numbers are (app/mkt.js, app/mktview.js): Fuzzwork summaries keep when they came, ESI order
// books keep ESI's Last-Modified, both as a property no list of type ids ever sees; the board and the item page
// show one line under the title with those times and the newest day of ESI history read.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const mkt = require('../app/mkt.js');
const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'mktview.js'), 'utf8');
const T = require('../app/i18n.js');

function fake(body, headers) {
  return () => Promise.resolve({ status: 200, ok: true, headers: new Headers(headers || {}), json: () => Promise.resolve(body) });
}
function fn(name) {
  const at = src.indexOf('  function ' + name + '(');
  assert.ok(at >= 0, name);
  return src.slice(at, src.indexOf('\n  }\n', at) + 4);
}

test('Fuzzwork prices say when they came, without adding a key', async () => {
  const before = Date.now();
  const p = await mkt.stationPrices(60008494, [34, 35], { fetch: fake({ 34: { sell: { min: '4', orderCount: '3' }, buy: { max: '3.9', orderCount: '2' } } }) });
  assert.ok(p.at >= before && p.at <= Date.now());
  assert.deepEqual(Object.keys(p), ['34']);
  assert.equal(JSON.stringify(p).includes('"at"'), false);
  for (const k in p) assert.notEqual(k, 'at');
});

test('an ESI order book carries its Last-Modified, or the time it came when ESI sends none', async () => {
  const hub = { key: 'test', region: 10000099, station: 60000001 };
  const rows = [{ order_id: 1, type_id: 9, price: 5, volume_remain: 10, location_id: 60000001, system_id: 1, is_buy_order: false, issued: '2026-12-01T00:00:00Z', duration: 90 }];
  const lm = 'Sat, 19 Dec 2026 02:34:00 GMT';
  const b = await mkt.hubBook(hub, 9, { fetch: fake(rows, { 'last-modified': lm, 'x-pages': '1' }) });
  assert.equal(b.at, Date.parse(lm));
  assert.equal(b.st.sell, 5);
  const before = Date.now();
  const c = await mkt.hubBook(hub, 10, { fetch: fake(rows, { 'x-pages': '1' }) });
  assert.ok(c.at >= before);
});

test('the line names each source and its time, and only what is loaded', () => {
  const box = { t: (k, a, b) => T[k][1].replace('{0}', a).replace('{1}', b), asTime: (ms) => new Date(ms).toISOString().slice(11, 16), locale: () => 'en-US' };
  vm.runInNewContext(fn('atText') + fn('atSeen') + 'this.f = { atText, atSeen };', box);
  const H = (h, m) => Date.UTC(2026, 11, 19, h, m);
  assert.equal(box.f.atText({ fz: 0, bk: [0, 0], day: 0 }), '');
  const a = { fz: H(2, 39), bk: [0, 0], day: 0 };
  box.f.atSeen(a, { at: H(2, 37) }, { last: 20440 });
  box.f.atSeen(a, { at: H(2, 34) }, { last: 20439 });
  box.f.atSeen(a, null, null);
  assert.deepEqual([a.bk[0], a.bk[1], a.day], [H(2, 34), H(2, 37), 20440]);
  const txt = box.f.atText(a);
  assert.match(txt, /^Data as of · prices 02:39 \(Fuzzwork, summarized about every 30 min\) · order books 02:34–02:37 \(ESI\) · daily history to Dec \d+ \(ESI, updated daily at 11:05\)$/);
  // one book, or books a few seconds apart, read as one time
  assert.match(box.f.atText({ fz: 0, bk: [H(2, 34), H(2, 34) + 30000], day: 0 }), /order books 02:34 \(ESI\)$/);
});

test('the board and the item page carry the line and fill it as data comes', () => {
  assert.match(fn('renderBoard'), /atSlot\('board'\)/);
  assert.match(fn('renderBoard'), /fzAt\[hx\.key\] = p\.at \|\| Date\.now\(\);/);
  assert.match(fn('renderItem'), /atSlot\('item'\)/);
  for (const f of ['boardHist', 'boardBook', 'itemBook', 'itemHist']) assert.match(fn(f), /atSoon\(\)/, f);
  assert.match(fn('paintAt'), /el\.hidden = !txt/);
  for (const k of ['mkt.at', 'mkt.atFz', 'mkt.atBook', 'mkt.atHist']) {
    assert.ok(Array.isArray(T[k]) && T[k].length === 7 && T[k].every(Boolean), k);
  }
});
