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
function fresh() { L.use(L.memStore(), () => T0); return L.ready(); }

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
  // Only complete journals get the coverage flag.
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'assets.js'), 'utf8');
  assert.match(src, /if \(c\.whole && c\.fees\) feeOk\[c\.id\] = 1/);
  assert.match(src, /out\.push\(\{ id: \+x\.id \|\| 0, at:/);
});

test('net worth days: this device wins a day it has, the other side fills characters it lacks', async () => {
  const m = L.mergeNw([{ d: 10, c: { 1: [5, 1] } }], [{ d: 10, c: { 1: [9, 9], 2: [3, 0] } }, { d: 9, c: { 1: [4, 0] } }, { d: 0, c: {} }, null]);
  assert.deepEqual(m, [{ d: 9, c: { 1: [4, 0] } }, { d: 10, c: { 1: [5, 1], 2: [3, 0] } }]);
  await fresh();
  const got = await L.adoptNw([{ d: 20261217, c: { 1: [1, 0] } }, { d: 20261218, c: { 1: [2, 0] } }]);
  assert.equal(got.length, 2);
  assert.equal(L.nw().length, 2);
  // three years of days are kept, not 120: 4000 days up to T0 leave the last three years
  const ymd = (ms) => { const d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const long = Array.from({ length: 4000 }, (_, i) => ({ d: ymd(T0 - (3999 - i) * DAY), c: { 1: [i, 0] } }));
  await L.putNw(long);
  assert.equal(L.KEEP_DAYS, 1096);
  assert.equal(L.nw().length, L.KEEP_DAYS);
  assert.equal(L.nw()[0].d, ymd(T0 - (L.KEEP_DAYS - 1) * DAY));
  assert.equal(L.nw()[L.nw().length - 1].d, ymd(T0));
  // with days missing, the date decides: nothing older than three years stays
  await L.putNw(long.filter((_, i) => i % 2 === 0));
  assert.ok(L.nw()[0].d >= ymd(T0 - L.KEEP_DAYS * DAY));
});

test('trades, fees and covered spans older than three years are dropped on the next read', async () => {
  await fresh();
  const old = T0 - 1200 * DAY, edge = T0 - 1000 * DAY;
  await L.restore({ kind: L.KIND, v: 1, ledger: { chars: { 7: { tx: [tx(1, old), tx(2, edge)], fees: [{ id: 3, at: old, kind: 'tax', v: 1 }, { id: 4, at: edge, kind: 'tax', v: 2 }],
    cover: [[old - L.SPAN, old], [edge - L.SPAN, edge]], fcover: [[old - L.SPAN, old]] } } } }, () => undefined);
  const w = await L.mergeWallet(read(T0, [tx(5, T0 - DAY)], { fees: [{ id: 6, char: 7, at: T0 - DAY, kind: 'broker', v: 3 }], feeOk: { 7: 1 } }));
  assert.deepEqual(w.tx.map((x) => x.id), [5, 2]);
  assert.deepEqual(w.fees.map((x) => x.id).sort(), [4, 6]);
  const from = T0 - L.KEEP_DAYS * DAY;
  assert.ok(w.chars[7].cover.every((x) => x[0] >= from), JSON.stringify(w.chars[7].cover));
  assert.ok(w.chars[7].fcover.every((x) => x[0] >= from));
  assert.equal((await L.stats()).keepDays, 1096);
  // pure helpers
  assert.deepEqual(L.cutRows([{ at: from - 1 }, { at: from }], T0), [{ at: from }]);
  assert.deepEqual(L.cutSpans([[from - 10, from - 5], [from - 10, from + 5]], T0), [[from, from + 5]]);
});

test('the browser is asked once a visit to keep the records, only once something is kept', async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let asked = 0;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { storage: { persisted: () => Promise.resolve(false), persist: () => { asked++; return Promise.resolve(true); } } } });
  try {
    await fresh();                         // memory only: nothing to protect
    assert.equal(await L.protect(), null);
    assert.equal(asked, 0);
    const kept = Object.assign(L.memStore(), { kept: true });
    L.use(kept, () => T0); await L.ready();
    await L.mergeWallet(read(T0, [tx(1, T0 - DAY)]));
    assert.equal(await L.protect(), true);
    await L.protect();
    assert.equal(asked, 1);
    assert.equal((await L.stats()).safe, true);
  } finally {
    if (had) Object.defineProperty(globalThis, 'navigator', had); else delete globalThis.navigator;
  }
});

test('a backup restores on another device: rows, days and lists merge, settings fill only what is missing', async () => {
  await fresh();
  await L.mergeWallet(read(T0, [tx(1, T0 - DAY), tx(2, T0 - 2 * DAY)], { fees: [{ id: 5, char: 7, at: T0, kind: 'broker', v: 3 }], feeOk: { 7: 1 } }));
  await L.putNw([{ d: 20261218, c: { 7: [10, 2] } }]);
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
  assert.deepEqual(got, { tx: 1, fees: 1, days: 1, local: 2 });   // row 1, the broker fee, one day, watch 34 and routes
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
  const got = await L.restore({ kind: L.KIND, v: 1, ledger: { chars: { 7: { tx: [{ id: -1, at: 1, type: 1 }, { id: 4, at: T0 - DAY, type: 34 }], fees: [{ id: 1, at: 1, kind: 'gift' }] } } } }, () => undefined);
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
  assert.match(fs.readFileSync(path.join(root, 'map.html'), 'utf8'), /<script defer src="app\/assets\.js"><\/script>\s*<script defer src="app\/ledger\.js"><\/script>/);
  assert.match(fs.readFileSync(path.join(root, 'desktop-map', 'scripts', 'prepare-web.js'), 'utf8'), /'app\/ledger\.js'/);
  assert.match(fs.readFileSync(path.join(root, '.github', 'workflows', 'build.yml'), 'utf8'), /'app\/ledger\.js'/);
});

test('backup and restore never transfer sign-in, Discord or room credentials',async()=>{
  await fresh();
  const blocked=['sso','ssoRoom','ssoLast','ssoPending','ssoIdle','dcHook','roomLocks'];
  const seen=[];
  const doc=await L.backup(k=>{
    seen.push(k);
    if(blocked.includes(k)) return 'private-fixture';
    if(k==='routes') return [{a:1,b:2}];
  },'5.0.0');
  assert.ok(!seen.some(k=>blocked.includes(k)));
  assert.ok(!JSON.stringify(doc).includes('private-fixture'));
  for(const k of blocked) doc.local[k]='private-fixture';
  const written={};
  await L.restore(doc,(k,v)=>{if(v!==undefined) written[k]=v; return written[k];});
  assert.deepEqual(written,{routes:[{a:1,b:2}]});
});

test('a backup carries bookmarks and avoided systems, and restoring keeps this device\'s own', async () => {
  await fresh();
  const there = { bm: { items: { 30000142: { c: '#d94840', n: 'hub', t: 5, d: 0 }, 60003760: { c: '#5fae7b', n: '', t: 6, d: 0, y: 30000142 } }, avoid: [30002813], area: ['r10000002', 'low'] }, bmAlert: true, nearAlert: true };
  const doc = JSON.parse(JSON.stringify(await L.backup((k) => there[k], '5.0.0')));
  assert.deepEqual(doc.local, there);
  await fresh();
  const here = { bm: { items: { 30000142: { c: '#ffffff', n: 'mine', t: 1, d: 0 } }, avoid: [30002813, 30002187], area: [] }, nearAlert: false };
  const local = (k, v) => { if (v !== undefined) here[k] = v; return here[k]; };
  const got = await L.restore(doc, local);
  assert.equal(here.bm.items[30000142].n, 'mine');
  assert.equal(here.bm.items[60003760].y, 30000142);
  assert.deepEqual(here.bm.avoid, [30002813, 30002187]);
  assert.deepEqual(here.bm.area, ['r10000002', 'low']);
  assert.deepEqual([here.bmAlert, here.nearAlert, got.local], [true, false, 4]);
  assert.equal((await L.restore(doc, local)).local, 0, 'a second time adds nothing');
});

test('bookmarks from a damaged or edited backup are cleaned', () => {
  const r = L.mergeMarks(null, { items: { 30000142: { c: '"><img src=x>', n: 'x'.repeat(999), t: 'soon' }, '<b>': { c: '#ffffff' }, 30000144: 7, __proto__: null }, avoid: ['1', -1, 30000144, null], area: ['<i>', 'c20000020', 5] });
  assert.deepEqual(Object.keys(r.v.items), ['30000142']);
  assert.match(r.v.items[30000142].c, /^#[0-9a-f]{6}$/);
  assert.equal(r.v.items[30000142].n.length, 200);
  assert.deepEqual([r.v.avoid, r.v.area, r.add], [[30000144], ['c20000020'], 3]);
  for (const bad of [null, [], 'x', { items: [] }]) assert.equal(L.mergeMarks({ items: {}, avoid: [], area: [] }, bad).add, 0);
});

test('every setting the app saves is either in the backup or named here as left out', () => {
  // how the screen looks, what was open last, short-lived or shared state, and anything that signs in or posts
  // A current vault quantity belongs only to this device. Historical valuations remain in the daily totals.
  const LEFT_OUT = ('econActive plexBid plexVault: regHist actLine adOn admin adminBox agentFind asHist asVal cam capVia cfTab chain chainAuto chainLook chainTab chainUndo chainZoom colorHide secOff ratOnly compact compactKey cyno daily daysKey dense ' +
    'draw drawBroker drawColor drawLockMake drawName drawOpen dsView ends2 et fatigueEnd fwPer fwSnap fwView gankBoost gankConcord gankMode hideUi highlightConstellation hour infoFold intelAuto intelMe lang ' +
    'lastRoom layers legendFold liveTab lpOff mapFps mapSub meFollow menuFold mineOpen mkt mktHeat mode nameLang names noCount noLancer noticeClosed noticeOpen open opiCorp opiLast opiUsed oplLast oplUsed promoOff promoPass reportLog roomLocks seen ' +
    'sheetFold show snap srvTold stOnly stops sync syncDoc syncUndo tool view whRoute whSize whrefPick whrefTab zHour zoomInv').split(' ');
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '..', 'app');
  const used = new Set();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js')))
    for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/\bsave\('([\w:]+)'/g)) used.add(m[1]);
  const kept = [...L.LOCAL.lists, ...L.LOCAL.sets, L.LOCAL.marks];
  assert.deepEqual([...used].filter((k) => !kept.includes(k) && !LEFT_OUT.includes(k)), [], 'decide whether these belong in the backup');
  assert.deepEqual(LEFT_OUT.filter((k) => kept.includes(k)), []);
  assert.ok(kept.every((k) => used.has(k)), 'kept but never saved: ' + kept.filter((k) => !used.has(k)));
});

test('a failed wallet write stays in the session and backup until a later read saves it', async () => {
  const store = L.memStore(), put = store.put;
  store.kept = true;
  L.use(store, () => T0);
  store.put = async () => { throw new Error('quota'); };
  const fee = { id: 4, char: 7, at: T0, kind: 'tax', v: 8 };
  const w = await L.mergeWallet(read(T0, [tx(1, T0)], { fees: [fee], feeOk: { 7: true } }));
  assert.equal(w.kept, false);
  assert.equal((await L.stats()).kept, false);
  assert.equal(L.kept(), false);
  const again = await L.mergeWallet(read(T0, []));
  assert.equal(again.tx[0].id, 1);
  assert.equal(again.fees[0].id, 4);
  const file = await L.backup(() => null);
  assert.equal(file.ledger.chars[7].tx.length, 1);
  assert.equal(file.ledger.chars[7].fees.length, 1);
  store.put = put;
  assert.equal((await L.mergeWallet(read(T0, [tx(2, T0)]))).kept, true);
  assert.equal((await L.stats()).kept, true);
  assert.equal((await store.get('tx:7')).length, 2);
  assert.equal((await store.get('fee:7')).length, 1);
});

test('two open ledgers merge a wallet and an import without losing rows or indexed characters', async () => {
  const store = L.memStore(), other = {};
  require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname, '../app/ledger.js'), 'utf8'), other);
  const B = other.WCLedger;
  for (const tab of [L, B]) { tab.use(store, () => T0); await tab.ready(); }
  await L.mergeWallet(read(T0, [], { chars: [{ id: 8, state: 'ok' }] }));
  const fee = { id: 1, at: T0, char: 7, kind: 'tax', v: 10 };
  await Promise.all([
    L.mergeWallet(read(T0, [tx(1, T0)], { fees: [fee], feeOk: { 7: true } })),
    B.restore({ kind: L.KIND, v: 1, ledger: { chars: {
      7: { tx: [tx(2, T0)], fees: [{ ...fee, id: 2 }] }, 9: { tx: [], fees: [] }
    } } }, () => null)
  ]);
  assert.deepEqual(Object.keys((await store.get('meta')).chars), ['7', '8', '9']);
  assert.equal((await store.get('tx:7')).length, 2);
  assert.equal((await store.get('fee:7')).length, 2);
  await L.mergeWallet(read(T0, []));
  assert.equal((await L.stats()).chars, 3);
});

test('IndexedDB reads and writes each merge in one transaction and reports a commit abort', async () => {
  const log = [], data = {};
  let abort = false;
  const db = {
    transaction(name, mode) {
      const entry = { mode, reads: [], writes: [] }, changes = {};
      log.push(entry);
      const tr = { objectStore: () => ({
        get(k) {
          entry.reads.push(k);
          const r = { result: structuredClone(data[k]) };
          queueMicrotask(() => { if (r.onsuccess) r.onsuccess(); });
          return r;
        },
        put(v, k) { entry.writes.push(k); changes[k] = structuredClone(v); }
      }) };
      setImmediate(() => {
        if (abort && mode === 'readwrite') tr.onabort();
        else { Object.assign(data, changes); tr.oncomplete(); }
      });
      return tr;
    }
  };
  const page = { indexedDB: { open() {
    const r = { result: db };
    queueMicrotask(() => r.onsuccess());
    return r;
  } } };
  require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname, '../app/ledger.js'), 'utf8'), page);
  const tab = page.WCLedger;
  await tab.ready();
  const check = (...keys) => {
    assert.equal(log.length, 1);
    assert.equal(log[0].mode, 'readwrite');
    assert.deepEqual(log[0].reads.sort(), keys.sort());
    assert.deepEqual(log[0].writes.sort(), keys);
    log.length = 0;
  };
  log.length = 0;
  abort = true;
  const now = Date.now(), w = await tab.mergeWallet(read(now, [tx(1, now)]));
  check('meta', 'tx:7', 'fee:7');
  assert.equal(w.kept, false);
  assert.equal(data.meta, undefined);
  abort = false;
  await tab.restore({ kind: L.KIND, v: 1, ledger: { chars: { 7: { tx: [tx(2, now)], fees: [] } } } }, () => null);
  check('meta', 'tx:7', 'fee:7', 'nw');
  assert.equal(data['tx:7'].length, 2);
  assert.equal(tab.kept(), true);
  await tab.putNw([]);
  check('nw');
});

test('a net worth day is there at once for the trend that is drawn next', async () => {
  L.use(L.memStore(), () => T0);
  await L.ready();
  const saved = L.putNw((old) => old.concat({ d: 20260101, c: { 7: [100, 5] } }));
  assert.deepEqual(L.nw(), [{ d: 20260101, c: { 7: [100, 5] } }]);
  await saved;
  assert.deepEqual(L.nw(), [{ d: 20260101, c: { 7: [100, 5] } }]);
});

test('an open ledger exports another tab’s restore together with pending rows', async () => {
  const store = L.memStore(), other = {};
  require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname, '../app/ledger.js'), 'utf8'), other);
  const B = other.WCLedger;
  for (const tab of [L, B]) { tab.use(store, () => T0); await tab.ready(); }
  const put = store.put;
  store.put = async () => { throw Error('quota'); };
  await L.mergeWallet(read(T0, [tx(1, T0)]));
  store.put = put;
  await B.restore({ kind: L.KIND, v: 1, ledger: { chars: {
    7: { tx: [tx(2, T0)], fees: [] }, 9: { tx: [tx(3, T0)], fees: [] }
  } }, nw: [{ d: 20261217, c: { 9: [30, 2] } }] }, () => null);
  const file = await L.backup(() => null);
  assert.equal(file.ledger.chars[9].tx[0].id, 3);
  assert.equal(file.ledger.chars[7].tx.length, 2);
  assert.equal(file.nw[0].d, 20261217);
});

test('restore counts only local entries that fit and flags a partial restore', async () => {
  await fresh();
  const saved = {}, api = { load: k => saved[k], save(k, v) {
    if (k !== 'routes') return false;
    saved[k] = v; return true;
  } };
  const view = fs.readFileSync(path.join(__dirname, '../app/mktview.js'), 'utf8');
  const io = require('node:vm').runInNewContext('(' + view.match(/function recLocal\(.*$/m)[0] + ')', { api });
  const got = await L.restore({ kind: L.KIND, v: 1, ledger: { chars: {} }, local: {
    routes: [{ id: 1 }], mktWatch: [34, 35], mktFees: { tax: 1 }, bm: { items: { 1: { n: 'home' } } }
  } }, io);
  assert.equal(got.local, 1);
  assert.equal(got.partial, true);
  assert.equal(saved.routes.length, 1);
  assert.match(view, /got\.partial.*rec\.partial/);
});

test('a backup has the net worth of the page when it could not be written, and the written one otherwise', async () => {
  const store = L.memStore(), put = store.put, day = (v) => [{ d: 20261227, c: { 7: [v, 1] } }], of = async () => (await L.backup(() => null)).nw[0].c[7][0];
  store.kept = true; L.use(store, () => T0);
  await L.putNw(day(10));
  store.put = async () => { throw new Error('quota'); };
  await L.putNw(day(20)); assert.equal(L.nw()[0].c[7][0], 20); assert.equal(await of(), 20);
  store.put = put; await L.putNw(day(30)); assert.equal(await of(), 30);
  await store.put('nw', day(40)); assert.equal(await of(), 40, 'another tab wrote later');
});
