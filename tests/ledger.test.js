'use strict';
// The trade ledger (app/ledger.js): wallet reads kept past ESI's 30 days, the days each read covers and the holes
// between them, net worth days kept for years, the backup file (checked whole before anything is merged) and CSV.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../app/ledger.js');

const DAY = 864e5;
const T0 = Date.UTC(2026, 11, 19, 12);
function tx(id, at, more) { return Object.assign({ id, char: 7, at, type: 34, qty: 10, price: 5, buy: false, loc: 60003760, client: 1, personal: false }, more); }
function read(at, rows, extra) {
  return Object.assign({ at, chars: [{ id: 7, name: 'Pilot', state: 'ok' }], tx: rows, fees: [], feeOk: {} }, extra);
}
function fresh() { L.use(L.memStore()); return L.ready(); }

test('a second read adds only new rows, keeps old ones and sees the hole between reads', async () => {
  await fresh();
  const a = await L.mergeWallet(read(T0 - 60 * DAY, [tx(1, T0 - 70 * DAY), tx(2, T0 - 65 * DAY)]));
  assert.equal(a.tx.length, 2);
  assert.equal(a.kept, false);                       // memory only: the panel warns
  assert.deepEqual(a.chars[7].gaps, []);
  // 60 days later: ESI no longer has rows 1 and 2, the ledger does; row 2 again (corrected) does not double
  const b = await L.mergeWallet(read(T0, [tx(3, T0 - DAY), tx(2, T0 - 65 * DAY, { price: 6 })]));
  assert.deepEqual(b.tx.map((x) => x.id), [3, 2, 1]);
  assert.equal(b.tx.find((x) => x.id === 2).price, 6);
  assert.equal(b.tx[0].char, 7);
  assert.equal(b.chars[7].first, T0 - 60 * DAY - L.SPAN);
  assert.deepEqual(b.chars[7].gaps, [[T0 - 60 * DAY, T0 - L.SPAN]]);
  const s = await L.stats();
  assert.equal(s.tx, 3);
  assert.equal(s.chars, 1);
});

test('a full page of 2500 rows covers only back to its oldest row', () => {
  const rows = [{ at: T0 - 3 * DAY }, { at: T0 - DAY }];
  assert.deepEqual(L.spanOf(T0, rows, false), [T0 - L.SPAN, T0]);
  assert.deepEqual(L.spanOf(T0, rows, true), [T0 - 3 * DAY, T0]);
  assert.deepEqual(L.joinSpans([[5, 9], [1, 4], [20, 30], [8, 12]]), [[1, 12], [20, 30]]);
  assert.deepEqual(L.holes([[20, 30], [1, 4]]), [[4, 20]]);
});

test('fees count as covered only for characters whose journal came whole', async () => {
  await fresh();
  const fee = { id: 9, char: 7, at: T0 - DAY, kind: 'tax', v: 100 };
  let w = await L.mergeWallet(read(T0, [tx(1, T0 - DAY)], { fees: [fee], feeOk: {} }));
  assert.equal(w.fees.length, 0);
  assert.deepEqual(w.chars[7].fcover, []);
  w = await L.mergeWallet(read(T0, [tx(1, T0 - DAY)], { fees: [fee, { id: 0, char: 7, at: T0, kind: 'tax', v: 1 }], feeOk: { 7: 1 } }));
  assert.equal(w.fees.length, 1);
  assert.deepEqual(w.chars[7].fcover, [[T0 - L.SPAN, T0]]);
  // assets.js leaves fees out (null) when a journal page could not be read
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'assets.js'), 'utf8');
  assert.match(src, /ch\.fees = r\[2\] && r\[2\]\.missed \? null : feeRows\(r\[2\]\)/);
  assert.match(src, /out\.push\(\{ id: \+x\.id \|\| 0, at:/);
});

test('net worth days: this device wins a day it has, the other side fills characters it lacks', async () => {
  const m = L.mergeNw([{ d: 10, c: { 1: [5, 1] } }], [{ d: 10, c: { 1: [9, 9], 2: [3, 0] } }, { d: 9, c: { 1: [4, 0] } }, { d: 0, c: {} }, null]);
  assert.deepEqual(m, [{ d: 9, c: { 1: [4, 0] } }, { d: 10, c: { 1: [5, 1], 2: [3, 0] } }]);
  await fresh();
  const got = await L.adoptNw([{ d: 1, c: { 1: [1, 0] } }, { d: 2, c: { 1: [2, 0] } }]);
  assert.equal(got.length, 2);
  assert.equal(L.nw().length, 2);
  // years of days are kept, not 120
  const long = Array.from({ length: 4000 }, (_, i) => ({ d: i + 1, c: { 1: [i, 0] } }));
  await L.putNw(long);
  assert.equal(L.nw().length, L.NW_KEEP);
  assert.equal(L.nw()[0].d, 4000 - L.NW_KEEP + 1);
});

test('a backup restores on another device: rows, days and lists merge, settings fill only what is missing', async () => {
  await fresh();
  await L.mergeWallet(read(T0, [tx(1, T0 - DAY), tx(2, T0 - 2 * DAY)], { fees: [{ id: 5, char: 7, at: T0, kind: 'broker', v: 3 }], feeOk: { 7: 1 } }));
  await L.putNw([{ d: 100, c: { 7: [10, 2] } }]);
  const here = { mktWatch: [34, 35], mktFees: { tax: 3.6 }, routes: [{ a: 1 }] };
  const doc = await L.backup((k) => here[k], '4.5.0');
  assert.equal(doc.kind, L.KIND);
  assert.equal(doc.app, '4.5.0');
  assert.equal(doc.ledger.chars[7].tx.length, 2);
  assert.equal(doc.ledger.chars[7].fees.length, 1);
  assert.deepEqual(Object.keys(doc.local).sort(), ['mktFees', 'mktWatch', 'routes']);
  // survives JSON, as the file does
  const file = JSON.parse(JSON.stringify(doc));

  await fresh();
  await L.mergeWallet(read(T0, [tx(2, T0 - 2 * DAY), tx(3, T0 - 3 * DAY)]));
  const there = { mktWatch: [35, 36], mktFees: { tax: 1 } };
  const io = function (k, v) { if (arguments.length > 1) there[k] = v; return there[k]; };
  const got = await L.restore(file, io);
  assert.deepEqual(got, { tx: 1, fees: 1, days: 1, local: 2 });   // row 1, the broker fee, day 100, watch 34 and routes
  assert.deepEqual(there.mktWatch, [35, 36, 34]);
  assert.deepEqual(there.mktFees, { tax: 1 });                     // this device's setting stays
  assert.deepEqual(there.routes, [{ a: 1 }]);
  const s = await L.stats();
  assert.equal(s.tx, 3);
  assert.equal(s.days, 1);
  // restoring the same file twice adds nothing
  const again = await L.restore(file, io);
  assert.deepEqual(again, { tx: 0, fees: 0, days: 0, local: 0 });
});

test('a wrong file is refused whole before anything changes', async () => {
  assert.equal(L.check(null), 'kind');
  assert.equal(L.check({ kind: 'other' }), 'kind');
  assert.equal(L.check({ kind: L.KIND, v: 2, ledger: { chars: {} } }), 'version');
  assert.equal(L.check({ kind: L.KIND, v: 1 }), 'shape');
  assert.equal(L.check({ kind: L.KIND, v: 1, ledger: { chars: { abc: { tx: [], fees: [] } } } }), 'shape');
  assert.equal(L.check({ kind: L.KIND, v: 1, ledger: { chars: { 7: { tx: {}, fees: [] } } } }), 'shape');
  assert.equal(L.check({ kind: L.KIND, v: 1, ledger: { chars: {} }, nw: {} }), 'shape');
  assert.equal(L.check({ kind: L.KIND, v: 1, ledger: { chars: {} }, local: [] }), 'shape');
  assert.equal(L.check({ kind: L.KIND, v: 1, ledger: { chars: { 7: { tx: [], fees: [] } } }, nw: [], local: {} }), '');
  await fresh();
  await assert.rejects(L.restore({ kind: 'x' }, () => undefined), /kind/);
  assert.equal((await L.stats()).tx, 0);
  // bad rows inside a good file are skipped, not stored
  const got = await L.restore({ kind: L.KIND, v: 1, ledger: { chars: { 7: { tx: [{ id: -1, at: 1, type: 1 }, { id: 4, at: 5, type: 34 }], fees: [{ id: 1, at: 1, kind: 'gift' }] } } } }, () => undefined);
  assert.equal(got.tx, 1);
  assert.equal(got.fees, 0);
});

test('CSV opens in a spreadsheet as text: a BOM, quotes where needed, no formulas', () => {
  assert.equal(L.csvCell('a,b'), '"a,b"');
  assert.equal(L.csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(L.csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(L.csvCell('@SUM'), "'@SUM");
  assert.equal(L.csvCell(-1.5), '-1.5');           // a negative number stays a number
  assert.equal(L.csvCell(null), '');
  const out = L.csv(['a', 'b'], [[1, 'x']]);
  assert.ok(out.startsWith('\ufeffa,b\r\n1,x'));
});

test('the ledger is loaded by the page, the desktop build and the Pages build', () => {
  const root = path.join(__dirname, '..');
  assert.match(fs.readFileSync(path.join(root, 'map.html'), 'utf8'), /<script src="app\/assets\.js"><\/script>\s*<script src="app\/ledger\.js"><\/script>/);
  assert.match(fs.readFileSync(path.join(root, 'desktop-map', 'scripts', 'prepare-web.js'), 'utf8'), /'app\/ledger\.js'/);
  assert.match(fs.readFileSync(path.join(root, '.github', 'workflows', 'build.yml'), 'utf8'), /'app\/ledger\.js'/);
});
