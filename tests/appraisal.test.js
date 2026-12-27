// the appraisal (app/appraisal.js): reading lists, prices, reprocessing, buying compressed ore, links. The sums are
// checked against figures worked out by hand from CCP's static data.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const A = require('../app/appraisal.js');
const Mkt = require('../app/mkt.js');
const util = require('../app/util.js');

const load = (f, key) => { const w = {}; new Function('window', read(f))(w); return w[key]; };
const I = load('data/items.js', 'WC_ITEMS'), D = load('data/reproc.js', 'WC_REPROC'), NPC = load('data/npc.js', 'WC_NPC');
const id = {}, vol = {}, name = {};
I.n.forEach((n, k) => { id[n.toLowerCase()] = I.t[k][0]; vol[I.t[k][0]] = I.t[k][2]; name[I.t[k][0]] = n; });
const lookup = (s) => id[String(s).trim().toLowerCase()] || 0;
const volume = (t) => vol[t];
const named = (rows) => rows.map((r) => [name[r.type], r.n]);
const SAMPLE = 'Tritanium 22222\nPyerite 8000\nVeldspar 1000\n5 x Rifter\nDamage Control II\t2\nNotAnItem 3';

test('one line in each way the game and players write it', () => {
  const one = (line) => { const p = A.parse(line, lookup); assert.deepEqual(p.fails, [], line); return named(p.rows); };
  for (const line of ['Tritanium 22222', 'Tritanium x22222', 'Tritanium x 22,222', '22222 Tritanium', '22222x Tritanium', '22 222 x Tritanium', 'Tritanium\t22.222', 'Tritanium\t22\u00a0222\tMineral\t\t\t222.22 m3\t1 ISK',
    '22222\tTritanium', 'Tritanium (22222 Units)', "Tritanium 22'222", 'tritanium   22222'])
    assert.deepEqual(one(line), [['Tritanium', 22222]], line);
  assert.deepEqual(one('Rifter'), [['Rifter', 1]]);
  assert.deepEqual(one('Rifter\t\tFrigate\tShip'), [['Rifter', 1]], 'an assembled ship has no count');
  assert.deepEqual(one('[Rifter, my fit]'), [['Rifter', 1]]);
  assert.deepEqual(one('200mm AutoCannon II, Republic Fleet EMP S'), [['200mm AutoCannon II', 1], ['Republic Fleet EMP S', 1]]);
  assert.deepEqual(one('Damage Control II /offline'), [['Damage Control II', 1]]);
  assert.deepEqual(one('Pilot has looted 5 x Damage Control II'), [['Damage Control II', 5]]);
  assert.deepEqual(one('Tritanium*\t5'), [['Tritanium', 5]]);
  assert.deepEqual(one('[Empty High slot]'), []);
  // names that begin or end in a number keep it
  assert.deepEqual(one('1600mm Steel Plates II 3'), [['1600mm Steel Plates II', 3]]);
  assert.deepEqual(one('Hornet EC-300 x5'), [['Hornet EC-300', 5]]);
  assert.deepEqual(one("10MN Afterburner II"), [['10MN Afterburner II', 1]]);
});

test('a line that is not understood is reported, never dropped or guessed', () => {
  const p = A.parse(SAMPLE + '\n\nTritanium -5\n0 Tritanium', lookup);
  assert.deepEqual(p.fails, ['NotAnItem 3', 'Tritanium -5', '0 Tritanium']);
  assert.deepEqual(named(p.rows), [['Tritanium', 22222], ['Pyerite', 8000], ['Veldspar', 1000], ['Rifter', 5], ['Damage Control II', 2]]);
  assert.equal(A.count('99999999999999999999'), 0, 'more than the game can hold');
  assert.deepEqual(A.parse('Tritanium\t0\nTritanium\t-5\tMineral\nRifter\tFrigate', lookup), { rows: [{ type: 587, n: 1 }], fails: ['Tritanium\t0', 'Tritanium\t-5\tMineral'] });
});

test('the same item on several lines is one line only when merged', () => {
  const p = A.parse('Tritanium 5\nPyerite 1\nTritanium 7', lookup);
  assert.equal(p.rows.length, 3);
  assert.deepEqual(named(A.merge(p.rows)), [['Tritanium', 12], ['Pyerite', 1]]);
  assert.equal(p.rows[0].n, 5, 'the list itself is unchanged');
});

test('totals: every side, percent basis and volume; an item without a price is named, not counted as 0', () => {
  const rows = [{ type: 34, n: 100 }, { type: 35, n: 10 }], q = { 34: { buy: 4, sell: 6, buy5: 3, sell5: 7 }, 35: { buy: null, sell: 20, buy5: null, sell5: 22 } };
  const now = A.totals(rows, q, 'now', volume), top = A.totals(rows, q, 'top', volume);
  assert.deepEqual([now.buy, now.split, now.sell], [{ isk: 400, missing: [35] }, { isk: 500, missing: [35] }, { isk: 800, missing: [] }]);
  assert.deepEqual([top.buy.isk, top.split.isk, top.sell.isk], [300, 500, 920]);
  assert.equal(now.m3.toFixed(2), '1.10');
  const s = A.parse(SAMPLE, lookup);
  assert.equal(A.totals(s.rows, {}, 'now', volume).m3.toFixed(2), '12912.22');
  assert.equal(A.totals(s.rows, {}, 'now', volume).sell.missing.length, 5);
});

test('buy orders placed elsewhere count when their range reaches the hub', () => {
  const hub = { station: 60003760, system: 30000142 }, jumps = D.j[30000142];
  const o = (range, system, location) => ({ is_buy_order: true, price: 10, volume_remain: 5, range, system_id: system, location_id: location || 1 });
  const P = 30000144;   // Perimeter, one jump from Jita
  assert.equal(jumps[P], 1);
  assert.ok(A.reaches(o('station', 30000142, 60003760), hub, jumps));
  assert.ok(!A.reaches(o('station', 30000142), hub, jumps), 'another station in Jita');
  assert.ok(A.reaches(o('solarsystem', 30000142), hub, jumps));
  assert.ok(!A.reaches(o('solarsystem', P), hub, jumps));
  assert.ok(A.reaches(o('1', P), hub, jumps) && A.reaches(o('region', 999), hub, jumps));
  assert.ok(!A.reaches(o('5', 999), hub, jumps), 'a system not on the list is out of reach');
  const far = Object.keys(jumps).find((s) => jumps[s] === 6);
  assert.ok(!A.reaches(o('5', +far), hub, jumps) && A.reaches(o('10', +far), hub, jumps));
  const b = A.bookOf([o('1', P), Object.assign(o('station', 30000142, 60003760), { price: 9 }), { is_buy_order: false, price: 12, volume_remain: 3, location_id: 60003760 },
    { is_buy_order: false, price: 1, volume_remain: 3, location_id: 7 }, { is_buy_order: false, price: 2, volume_remain: 0, location_id: 60003760 }], hub, jumps);
  assert.deepEqual([b.buy, b.sell, b.sells], [10, 12, [{ p: 12, q: 3 }]], 'sell orders only from the station');
});

test('the best 5% average and the cost of a quantity follow the order book', () => {
  assert.equal(A.best5([{ p: 10, q: 5 }, { p: 20, q: 95 }]), 10, 'exactly the first 5 of 100');
  assert.equal(A.best5([{ p: 10, q: 2 }, { p: 20, q: 98 }]), 16, '2 at 10 and 3 at 20');
  assert.equal(A.best5([]), null);
  assert.deepEqual(A.fill([{ p: 1, q: 5 }, { p: 3, q: 5 }], 7), { isk: 11, short: 0 });
  assert.deepEqual(A.fill([{ p: 1, q: 5 }], 7), { isk: 5, short: 2 });
  const one = Mkt.parseAggregates({ 34: { buy: { max: '4', percentile: '3.9', orderCount: '2', volume: '1' }, sell: { min: '5', percentile: '5.1', orderCount: '0', volume: '0' } } }, [34])[34];
  assert.equal(one.buy5, 3.9);
  assert.equal(one.sell5, null, 'no orders, no average');
});

test('the 30-day change compares the last traded day with the median, and says nothing on thin data', () => {
  const now = Date.UTC(2026, 11, 22), day = now / 864e5, rows = (list) => list.map((p, i) => [day - list.length + i, p, p, p, 10, 1]);
  assert.equal(A.trend(rows([100, 100, 100, 100, 110]), now).toFixed(2), '0.10');
  assert.equal(A.trend(rows([100, 110]), now), null);
  assert.equal(A.trend(rows([100, 100, 100, 100, 110]).map((r) => [r[0] - 60].concat(r.slice(1))), now), null, 'old trades');
  assert.equal(A.trend(null, now), null);
});

test('reprocessing: whole batches, each item rounded down, leftovers and unreprocessable items kept', () => {
  const p = A.parse(SAMPLE, lookup), r = A.reprocess(p.rows, D, { ore: 0.9063, gas: 0.95, scrap: 0.55 });
  assert.deepEqual(named(r.rows), [['Tritanium', 63680], ['Pyerite', 17167], ['Mexallon', 3723], ['Mechanical Parts', 5], ['Construction Blocks', 3], ['Morphite', 1], ['Quantum Microprocessor', 1],
    ['Fernite Carbide Composite Armor Plate', 1], ['Oscillator Capacitor Unit', 1], ['Plasma Pulse Generator', 1]]);
  assert.deepEqual(r.kept.map((t) => name[t]), ['Tritanium', 'Pyerite']);
  const odd = A.reprocess([{ type: lookup('Veldspar'), n: 150 }], D, { ore: 1, gas: 1, scrap: 1 });
  assert.deepEqual(named(odd.rows), [['Tritanium', D.m[1230][3]], ['Veldspar', 50]], 'half a batch stays ore');
  const gas = lookup('Compressed Fullerite-C50');
  assert.equal(D.m[gas][1], 2, 'compressed gas has its own yield');
  assert.deepEqual(named(A.reprocess([{ type: gas, n: 100 }], D, { ore: 0.5, gas: 0.95, scrap: 0.5 }).rows), [['Fullerite-C50', 95]]);
});

// brute force over whole batches, for small cases
function best(need, ores) {
  let low = Infinity;
  const go = (i, left, isk) => {
    if (isk >= low) return;
    if (left.every((x) => x <= 1e-9)) { low = isk; return; }
    if (i === ores.length) return;
    const most = Math.max(0, ...left.map((x, k) => (ores[i].give[k] ? Math.ceil(x / ores[i].give[k] - 1e-9) : 0)));
    for (let n = 0; n <= most; n++) go(i + 1, left.map((x, k) => x - n * ores[i].give[k]), isk + n * ores[i].isk);
  };
  go(0, need, 0);
  return low;
}
test('the least-cost mix matches a full search within the cost of rounding up', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let k = 0; k < 60; k++) {
    const need = [40 + rnd(60), 20 + rnd(40)], ores = [0, 1, 2, 3].map(() => ({ give: [rnd(9), rnd(6)], isk: 1 + rnd(20) })).filter((o) => o.give[0] + o.give[1]);
    if (!need.every((_, i) => ores.some((o) => o.give[i]))) continue;
    const x = A.cheapest(need.map((_, i) => ores.map((o) => o.give[i])), need, ores.map((o) => o.isk));
    const isk = x.reduce((s, n, j) => s + n * ores[j].isk, 0), whole = best(need, ores);
    need.forEach((n, i) => assert.ok(x.reduce((s, v, j) => s + v * ores[j].give[i], 0) >= n - 1e-6, 'covers ' + i));
    assert.ok(isk <= whole + 1e-6, 'never dearer than whole batches');
    assert.ok(whole <= isk + 2 * Math.max(...ores.map((o) => o.isk)) + 1e-6);
  }
  assert.equal(A.cheapest([[0]], [1], [1]), null, 'no ore gives it');
});

test('a cheaper half or double yield ore only wins under its own grade', () => {
  for (const [cls, mineral, usual, cheap, grade, other] of [
    ['high', 34, 62516, 92372, 0, -50], ['r4', 35, 62455, 62456, 15, 100]
  ]) {
    const buy = (g) => A.plan([{ type: mineral, n: 400 }], D, {
      classes: [A.CLASSES.indexOf(cls)], grades: [g], eff: 1, ship: 0, coll: 0, vol: volume,
      cost: (t) => t === cheap ? 1 : t === usual ? 100 : null
    }).buy.map((x) => x.type);
    assert.deepEqual(buy(grade), [usual]);
    assert.deepEqual(buy(other), [cheap]);
  }
  assert.deepEqual(A.GRADES, [-50, 0, 5, 10, 15, 100]);
  assert.equal(D.o.filter((o) => o[2] === 100).length, 20);
  assert.equal(D.o.find((o) => o[0] === 92374)[2], -50);
});

test('buying compressed ore: enough minerals, no spare batch, the choices are kept', () => {
  const rows = A.parse(SAMPLE, lookup).rows, price = {};
  D.o.forEach((o) => { price[o[0]] = 1 + (o[0] % 97) + D.m[o[0]].slice(3).filter((_, i) => i % 2 === 0).reduce((s, n) => s + n, 0) / D.m[o[0]][0] * 3; });
  const opt = (x) => Object.assign({ eff: 0.9063, classes: A.CLASSES.map((_, i) => i), grades: [0, 5, 10, 15], minerals: false, cost: (t) => price[t] || null, vol: volume, ship: 0, coll: 0 }, x);
  const give = (buy) => { const g = {}; buy.forEach((x) => { const m = D.m[x.type]; for (let k = 2; k < m.length; k += 2) g[m[k]] = (g[m[k]] || 0) + x.n / m[0] * m[k + 1] * 0.9063; }); return g; };
  const p = A.plan(rows, D, opt());
  assert.ok(p.buy.length && !p.unmet.length);
  p.buy.forEach((x) => assert.equal(x.n % D.m[x.type][0], 0, 'whole batches'));
  assert.ok(give(p.buy)[34] >= 22222 && give(p.buy)[35] >= 8000);
  p.buy.forEach((x) => { const less = give(p.buy.map((y) => (y === x ? { type: y.type, n: y.n - D.m[y.type][0] } : y))); assert.ok((less[34] || 0) < 22222 || (less[35] || 0) < 8000, 'one batch less is too little'); });
  assert.deepEqual(named(p.ignored), [['Veldspar', 1000], ['Rifter', 5], ['Damage Control II', 2]]);
  p.over.forEach((x) => assert.equal(x.n, Math.floor(give(p.buy)[x.type] + 1e-6) - ({ 34: 22222, 35: 8000 }[x.type] || 0)));

  const high = A.plan(rows, D, opt({ classes: [A.CLASSES.indexOf('high')], grades: [0] }));
  high.buy.forEach((x) => { const o = D.o.find((y) => y[0] === x.type); assert.deepEqual([A.CLASSES[o[1]], o[2]], ['high', 0]); });
  assert.deepEqual(A.plan([{ type: lookup('Morphite'), n: 5 }], D, opt({ classes: [2] })).unmet, [lookup('Morphite')], 'high-sec ore has no Morphite');
  assert.deepEqual(A.plan(rows, D, opt({ classes: [] })).unmet, [34, 35]);
  price[34] = 1e-4; price[35] = 1e-4;
  assert.deepEqual(named(A.plan(rows, D, opt({ minerals: true })).buy), [['Tritanium', 22222], ['Pyerite', 8000]], 'the minerals themselves when they are cheaper');
  const far = A.plan(rows, D, opt({ ship: 1e6 })), m3 = (q) => q.buy.reduce((s, x) => s + x.n * vol[x.type], 0);
  assert.ok(m3(far) <= m3(p) + 1e-9, 'dear shipping never buys more volume');
});

test('a link carries the list, its prices and the lines not read, and junk is refused', async () => {
  const c = { at: 1797745260000, hub: 'amarr', kind: 'wts', side: 'sell', way: 'top', pct: 90, note: '<b>pick up</b>', rows: [{ type: 34, n: 5 }, { type: 587, n: 1 }], fails: ['x<y'], quotes: { 34: { buy: 4.123, sell: 5, buy5: 4, sell5: null } } };
  const tok = await util.pack(A.payload(c)), o = A.fromPayload(await util.unpack(tok));
  assert.deepEqual([o.at, o.hub, o.kind, o.side, o.way, o.pct, o.note, o.rows, o.fails, o.shared], [c.at, 'amarr', 'wts', 'sell', 'top', 90, '<b>pick up</b>', c.rows, ['x<y'], true]);
  assert.deepEqual(o.quotes, { 34: { buy: 4.12, sell: 5, buy5: 4, sell5: null }, 587: { buy: null, sell: null, buy5: null, sell5: null } });
  assert.deepEqual(util.findLink('see https://catseye-eve.github.io/CatsEye/appraisal.html#' + tok), { kind: 'ap', token: tok });
  assert.deepEqual(util.findLink('https://catseye-eve.github.io/CatsEye/#ap=' + tok), { kind: 'ap', token: tok });
  const ok = A.payload(c);
  for (const bad of [null, {}, { ...ok, k: 'ds' }, { ...ok, i: [] }, { ...ok, i: [['<img>', 1]] }, { ...ok, i: [[34, -1]] }, { ...ok, i: [[34, 1.5]] }, { ...ok, i: Array(3001).fill([34, 1]) }])
    assert.throws(() => A.fromPayload(bad));
  const odd = A.fromPayload({ ...ok, h: '<x>', d: 5, b: null, p: 1e9, c: { a: 1 }, u: [5, 'a'.repeat(999)], i: [[34, 1, '9', -4, Infinity, 3]] });
  assert.deepEqual([odd.hub, odd.kind, odd.side, odd.pct, odd.note, odd.fails.length, odd.fails[0].length], ['jita', 'ap', 'buy', 100, '', 1, 120]);
  assert.deepEqual(odd.quotes[34], { buy: null, sell: null, buy5: null, sell5: 3 });
});

test('the data files hold what the tool reads', () => {
  assert.ok(Object.keys(D.m).length > 5000 && D.o.length > 150);
  D.o.forEach((o) => { assert.ok(D.m[o[0]] && D.m[o[0]][1] === 1 && A.CLASSES[o[1]] && A.GRADES.includes(o[2]), 'ore ' + o[0]); assert.match(name[o[0]] || '', /^Compressed /); });
  const cls = (n) => { const o = D.o.find((x) => x[0] === lookup('Compressed ' + n)); return [A.CLASSES[o[1]], o[2]]; };
  assert.deepEqual([cls('Pyroxeres'), cls('Omber IV-Grade'), cls('Arkonor II-Grade'), cls('Bitumens'), cls('Shining Monazite'), cls('Talassonite'), cls('Blue Ice')],
    [['high', 0], ['low', 15], ['null', 5], ['r4', 0], ['r64', 100], ['trig', 0], ['ice', 0]]);
  assert.deepEqual(Object.keys(D.j).map(Number).sort(), Mkt.HUBS.map((h) => h.system).sort());
  Mkt.HUBS.forEach((h) => assert.equal(D.j[h.system][h.system], 0));
  assert.ok(Object.keys(NPC.p).length > 2000 && NPC.at > 1.7e9);
  Object.values(NPC.p).forEach((p) => assert.ok(p.length === 4 && p.every((v) => v >= 0) && (p[0] || p[1])));
  assert.match(read('tools/build_reproc.py'), /CLASSES = \['null', 'low', 'high', 'trig', 'r4', 'r8', 'r16', 'r32', 'r64', 'ice', 'other'\]/);
  assert.deepEqual(A.CLASSES, ['null', 'low', 'high', 'trig', 'r4', 'r8', 'r16', 'r32', 'r64', 'ice', 'other']);
});

test('tools with a window of their own: light pages for four, the app alone for the fight analysis', () => {
  const map = read('app/map.js'), page = read('app/dscan-page.js'), pages = read('.github/workflows/pages.yml');
  assert.match(map, /return TOOL_PAGE\[p\] \? at\.replace\(\/\[\^\/\]\*\$\/, TOOL_PAGE\[p\]\) : p === 'pvp' \? at \+ '\?tool=pvp' : ''/);
  const own = [['appraisal.html', 'ap'], ['gank.html', 'gank'], ['wormholes.html', 'wh'], ['pi.html', 'pi']];
  assert.deepEqual(JSON.parse(/TOOL_PAGE = (\{[^}]+\})/.exec(map)[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"')), Object.fromEntries(own.map(([f, k]) => [k, f])));
  assert.match(map, /if \(!soloTool\) save\('view', /, 'the other window keeps its own view');
  for (const [file, tool] of own) {
    const html = read(file);
    assert.ok(html.includes('id="dp" data-tool="' + tool + '"') && html.includes('<!-- head -->'), file);
    assert.match(html, tool === 'wh' ? /script-src 'self';.*connect-src 'self';/ : /script-src 'self';.*connect-src 'self' https:\/\/esi\.evetech\.net https:\/\/market\.fuzzwork\.co\.uk;/);
    assert.ok(!/<script>/.test(html), 'no inline script in the source page');
    [...html.matchAll(/(?:src|href)="((?:app|assets)\/[^"]+)"/g)].forEach((m) => assert.ok(read(m[1]) != null, m[1]));
    assert.ok(pages.includes("- '" + file + "'") && new RegExp('cp -r map\\.html .*\\b' + file.replace('.', '\\.')).test(pages), file + ' is published');
  }
  assert.match(page, /ap: \{ name: 'util\.ap', mod: 'WCAppraisal'/);
  assert.match(page, /gank: \{ name: 'util\.gank', mod: 'WCGank'/);
  assert.match(page, /wh: \{ name: 'util\.whReference', mod: 'WCWhRef'/);
  assert.match(page, /pi: \{ name: 'util\.pi', mod: 'WCPI'/);
});

test('every text the tool asks for exists in seven languages', () => {
  const T = require('../app/i18n.js'), src = read('app/appraisal.js');
  const used = new Set([...src.matchAll(/\b(?:t|say)\('([a-zA-Z.0-9]+)'/g)].map((m) => m[1]).filter((k) => !k.endsWith('.')));
  [...src.matchAll(/data-ap="([a-zA-Z.0-9]+)"/g)].forEach((m) => used.add(m[1]));
  [['kind', ['ap', 'wtb', 'wts']], ['side', ['buy', 'split', 'sell']], ['way', ['now', 'top']], ['tab', ['list', 're', 'ore']], ['ore', ['buy', 'over', 'ignored']], ['cls', ['null', 'low', 'high', 'trig', 'ice', 'other', 'min']]]
    .forEach(([g, list]) => list.forEach((k) => used.add('ap.' + g + '.' + k)));
  ['dp.own', 'dp.ownTip', 'util.ap', 'ap.fails1', 'ap.missing1'].forEach((k) => used.add(k));
  for (const k of used) assert.ok(Array.isArray(T[k]) && T[k].length === 7 && T[k].every((s) => typeof s === 'string' && s.trim()), k);
});

test('submitting an empty appraisal during item loading clears the pending result', async () => {
  const fields = {};
  const element = () => ({ querySelectorAll: () => [], setAttribute() {}, addEventListener() {} });
  const win = { addEventListener() {} };
  const document = { getElementById: id => fields[id] ||= element() };
  new Function('window', 'document', read('app/appraisal.js'))(win, document);
  let finish;
  const app = win.WCAppraisal;
  app.init({ t: k => k, lang: () => 'en', load: () => null,
    loadScript: () => new Promise(resolve => { finish = resolve; }) }, element());
  const first = app.put('Tritanium 2');
  assert.match(fields.apOut.innerHTML, /loadingShort/);
  await app.put('  ');
  win.WC_ITEMS = { n: ['Tritanium'], t: [[34]] };
  finish();
  await first;
  assert.equal(fields.apSay.textContent, 'ap.empty');
  assert.equal(fields.apOut.innerHTML, '');
});

test('the appraisal uses the same 30 days as market history for its median and minimum sample', () => {
  const now = Date.UTC(2026, 11, 22, 13), end = Mkt.histDay(now);
  const history = [30, 14, 6, 1, 0].map(d => [end - d, 100, 100, 100, 1, 1]);
  assert.equal(A.trend(history, now), null, 'the fifth sale is outside the window');
  history.splice(1, 0, [end - 29, 80, 80, 80, 1, 1]);
  history[0][1] = 900;
  history[2][1] = 90;
  history[3][1] = 110;
  history[5][1] = 120;
  assert.equal(A.trend(history, now), 120 / Mkt.summary(history, now).mid30 - 1);
});

test('the appraisal compares the last real sale even when a newer day has no volume', () => {
  const now = Date.UTC(2026, 11, 22, 13), end = Mkt.histDay(now);
  const h = [80, 90, 100, 110, 110, 0].map((p, i) => [end - 5 + i, p, p, p, +!!p, +!!p]);
  h.unshift([end - 30, 900, 900, 900, 1, 1]);
  assert.equal(A.trend(h, now), 110 / 100 - 1);
});

test('appraisal and reprocessing keep the age of cached quotes and order books', async () => {
  for (const [station, book] of [[1000, 2000], [2000, 1000]]) {
    const w = { WC_REPROC: D, WCMkt: {
      hub: () => ({ system: 30000142, station: 60003760 }), globalRegion: () => null,
      stationPrices: async () => Object.defineProperty({ 34: { sell: 4 } }, 'at', { value: station }),
      orders: async () => Object.defineProperty([{ location_id: 60003760, price: 4, volume_remain: 10 }], 'at', { value: book })
    } };
    new Function('window', read('app/appraisal.js'))(w);
    const into = { quotes: {} };
    await w.WCAppraisal.price('jita', [{ type: 34, n: 10 }], into, () => true, () => {});
    assert.equal(into.pricedAt, 1000);
  }
});
