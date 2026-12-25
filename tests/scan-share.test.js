// A d-scan or local result as six characters (owner, 2026-12-25: "디스캔인텔 로컬인텔 이거 이대로 보여주고싶은데 ... 그대로 짧은링크로
// 공유할수있게"): what the link holds and leaves out (linkData, linkRead of app/util.js) and long lists in parts (app/opshare.js),
// against the store's own code. The buttons and both pages: scan-share-browser.test.js. Made-up pilots
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { read } = require('./helpers');
const { sqlite, setup } = require('./reports-setup');
const util = require('../app/util.js'), TX = require('../app/i18n.js');

const LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'], T0 = 1797745260000, copy = (x) => JSON.parse(JSON.stringify(x));
const SHIP = { 22456: 541, 29990: 963, 29986: 963, 11987: 832, 670: 29 }, shipOf = (t) => (SHIP[t] ? { g: SHIP[t] } : null);
const row = (type, name, typeName, km) => ({ type, name, typeName, km });
const ROWS = [row(22456, "Bora Kim's bubble", '세이버', 32), row(29990, 'secret plan', '로키', 45), row(29990, 'dan oh', '로키', 4000), row(29990, '로키', '로키', null), row(29986, 'x', '레기온', 2e6),
  row(11987, 'rep', '가디언', 80), row(670, 'Aron Vex', '캡슐', 90), row(33474, 'hidden stash', '이동식 저장고', 30), row(33474, 'y', '이동식 저장고', null), row(0, 'z', 'Thing', null)];
const NAMES = ['Aron Vex', 'Bora Kim', 'Dan Oh', 'Edd'], NOW = Date.UTC(2026, 11, 25, 12);
const seen = (rows) => { const r = util.summarize(rows, shipOf); return copy({ total: r.total, ships: r.ships, grid: r.grid, watch: r.watch, groups: r.groups.map((g) => [g.g, g.n, g.grid, g.types.map((x) => [x.type, x.n, x.grid]).sort()]).sort(), bands: r.bands.map((b) => [b.key, b.n, b.groups.map((g) => [g.g, g.n]).sort()]) }); };

test('a scan reads back as the same result, sorted the way it was sent, with its time', async () => {
  for (const view of ['dist', 'hull']) {
    const p = util.linkData({ kind: 'ds', rows: ROWS, names: [], t: T0, u: 5, view }, shipOf), x = util.linkRead(await util.unpack(await util.pack(p)));
    assert.deepStrictEqual(seen(x.rows), seen(ROWS)); assert.deepStrictEqual([x.kind, x.t, x.view, x.names], ['ds', T0, view, []]);
    assert.ok(p.n === undefined && p.m === undefined && p.u === undefined);
  }
});

test('no name given to a ship leaves the page; one that holds a name of the local list leaves as that pilot and the type', () => {
  const alone = JSON.stringify(util.linkData({ kind: 'ds', rows: ROWS, t: T0, view: 'dist' }, shipOf)), p = util.linkData({ kind: 'lc', rows: ROWS, names: NAMES, t: T0, u: T0 - 6e4, view: 'dist' }, shipOf), both = JSON.stringify(p);
  for (const s of ['bubble', 'secret', 'stash', '"x"', 'rep']) assert.ok(!alone.includes(s) && !both.includes(s), s);
  assert.ok(!/bora|dan oh|aron/i.test(alone), 'without a local list no pilot either');
  assert.deepStrictEqual(copy(p.m).sort(), [[22456, 1], [29990, 2], [670, 0]], 'by type and place in the list');
});

test('a scan and a local list that were matched travel together and match the same way', () => {
  const p = util.linkData({ kind: 'lc', rows: ROWS, names: NAMES, t: T0, u: T0 - 6e4, view: 'hull' }, shipOf), x = util.linkRead(copy(p));
  assert.deepStrictEqual([x.kind, x.t, x.u, x.view, x.names], ['lc', T0, T0 - 6e4, 'hull', NAMES]); assert.deepStrictEqual(seen(x.rows), seen(ROWS));
  const who = (rows) => util.pairShips(rows, shipOf).map((s) => [s.type, s.n, NAMES.filter((n) => n.length >= 3 && s.names.some((y) => y.toLowerCase().includes(n.toLowerCase())))]).sort((a, b) => a[0] - b[0]);
  assert.deepStrictEqual(who(x.rows), who(ROWS)); assert.deepStrictEqual(who(ROWS)[3], [29990, 3, ['Dan Oh']]);
  // whoever got it sends the same on
  assert.deepStrictEqual(copy(util.linkData(x, shipOf)), copy(p));
  // two pilots in the names of one type
  const two = util.linkRead(copy(util.linkData({ kind: 'ds', rows: [row(29990, 'Dan Oh', '로키', 1), row(29990, 'Bora Kim', '로키', 1)], names: NAMES, t: T0, u: T0, view: 'dist' }, shipOf)));
  assert.deepStrictEqual(who(two.rows), [[29990, 2, ['Bora Kim', 'Dan Oh']]]);
});

test('links from before still open, and what is no result is refused', async () => {
  const old = util.linkRead(await util.unpack(util.packScan({ t: T0 / 1000, s: [[22456, 0, 1]], o: [] }))); assert.deepStrictEqual([old.kind, old.rows.length, old.t, old.view], ['ds', 1, T0, '']);
  const lc = util.linkRead({ k: 'lc', v: 1, t: 1, n: ['Bora Kim', 'Bora Kim'] }); assert.deepStrictEqual([lc.kind, lc.names, lc.rows], ['lc', ['Bora Kim'], []]);
  for (const p of [null, [], {}, { k: 'op' }, { k: 'ds', s: [] }, { k: 'ds', n: NAMES }, { k: 'lc' }, { k: 'lc', n: [] }, { k: 'lc', n: 'Bora Kim' }, { k: 'lc', n: ['<img src=x>'] }, { k: 'ds', s: [[22456, 0, 1]], n: [7] }, { k: 'lc', n: Array(2001).fill('Bora Kim') }]) assert.throws(() => util.linkRead(p), undefined, JSON.stringify(p));
  const odd = util.linkRead({ k: 'ds', t: 'x', s: [[22456, 0, 1]], n: NAMES, m: [7, [22456], [22456, 99, -1, 'length'], [5, 1]] }); assert.ok(Math.abs(odd.t - Date.now()) < 5000); assert.strictEqual(odd.rows[0].name, '');
});

function share(net) { const ctx = { console, setTimeout, clearTimeout, URL, atob, btoa, fetch: net }; ctx.globalThis = ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('app/opshare.js'), ctx); return ctx.WCOpShare; }
test('a list of 1,500 pilots goes in parts and comes back whole behind one address', { skip: !sqlite }, async () => {
  const x = await setup(), hits = []; let one = 0; const net = async (u, o) => { hits.push((o && o.method) || 'GET'); return x.P.handle(new Request(u, Object.assign({}, o, { headers: { 'CF-Connecting-IP': '203.0.113.' + (one += 1) % 200 } })), x.env, NOW, x.get); };
  const list = Array.from({ length: 1500 }, (_, i) => { let h = i * 2654435761 % 4294967296, s = ''; for (let k = 0; k < 11; k++) { h = (h * 1103515245 + 12345) % 2147483648; s += String.fromCharCode(97 + (h >> 8) % 26); } return 'P' + s.slice(0, 5) + ' ' + s.slice(5); });
  const p = util.linkData({ kind: 'lc', names: list, rows: [], t: T0 }, shipOf), tok = await util.pack(p), X = share(net); assert.ok(tok.length > x.P.LIMIT.token, String(tok.length));
  const c = await X.save(tok), n = Math.ceil(tok.length / (x.P.LIMIT.token - 1)); assert.match(c, X.CODE); assert.strictEqual(hits.length, n + 1); assert.ok(n > 2 && n <= 9, 'parts ' + n);
  assert.strictEqual(await share(net).load(c), tok); assert.deepStrictEqual(util.linkRead(await util.unpack(await share(net).load(c))).names, list);
  assert.strictEqual(await X.save(tok), c); // asked twice, the same code
  // just over and just under one text, to the letter
  for (const len of [20, x.P.LIMIT.token - 1, x.P.LIMIT.token, x.P.LIMIT.token + 1, 2 * x.P.LIMIT.token - 1]) { const s = 'z' + 'aB3-_'.repeat(2000).slice(0, len - 1); assert.strictEqual(await share(net).load(await X.save(s)), s, String(len)); }
  const before = hits.length; await assert.rejects(X.save('z' + 'a'.repeat(30000)), /size/); assert.strictEqual(hits.length, before, 'too long: nothing is sent');
  // one part gone: the link is gone, not half a list
  const head = x.env.DB.db.prepare('SELECT token FROM links WHERE code = ?').get(c).token, part = JSON.parse(Buffer.from(head.slice(1), 'base64url')).c[1]; x.env.DB.db.prepare('DELETE FROM links WHERE code = ?').run(part);
  await assert.rejects(share(net).load(c), (e) => e.status === 404);
  // a list of parts that somebody made up is a text like any other
  for (const bad of [{ k: 'pt', c: ['aaaaaa'] }, { k: 'pt', c: ['aaaaaa', '../owner'] }, { k: 'pt', c: Array(40).fill('aaaaaa') }]) { const s = 'j' + Buffer.from(JSON.stringify(bad)).toString('base64url'), code = await X.save(s); assert.strictEqual(await share(net).load(code), s); }
});

test('the texts say what a link keeps, and the guides name the button as it is written', () => {
  const legal = read('app/legal.js');
  assert.strictEqual(legal.split('{share.go}').length - 1, 7, 'the privacy page, once in every language');
  LANGS.forEach((l, i) => {
    ['share.go', 'share.note', 'share.make', 'share.short', 'share.far', 'opi.sh.load', 'opi.sh.off'].forEach((k) => assert.ok(TX[k][i], l + ' ' + k));
    assert.strictEqual(read('app/guide-' + l + '.js').split('<b>' + TX['share.go'][i] + '</b>').length - 1, 2, l + ': the d-scan and the local part of the guide');
    assert.ok(read('README' + (l === 'en' ? '' : '.' + l) + '.md').includes(TX['share.go'][i]), l);
  });
});
