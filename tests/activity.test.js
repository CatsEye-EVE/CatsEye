// sector activity: tools/build_activity.py counts and keeps the days, app/activity.js draws the line, the board and the page
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const FACS = ['caldari', 'amarr', 'gallente', 'minmatar'], HUBS = ['jita', 'amarr', 'dodixie', 'rens'];
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
function py(code) {
  const r = spawnSync('python3', ['-c', 'import json, sys, datetime as D\nsys.path.insert(0, ' + JSON.stringify(path.join(root, 'tools')) + ')\nimport build_activity as A\n' + code], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('the index is 100 on an average week, whatever the day of the week', () => {
  // twice as many losses on Sundays, all year long; then a week with half of them
  const out = py(`first = D.date(2025, 12, 16)
v = [200 if (first + n * A.DAY).weekday() == 6 else 100 for n in range(A.KEEP)]
avg, week, idx = A.series(v, first)
w = v[:-7] + [x // 2 for x in v[-7:]]
_, _, half = A.series(w, first)
gap = list(v); gap[-3] = None
_, _, g = A.series(gap, first)
print(json.dumps([avg, week, idx[0], idx[-1], len(idx), half[-1], half[-8], g[-1]]))`);
  assert.ok(Math.abs(out[0] - 114.2) < 0.3); assert.deepStrictEqual(out[1], [100, 100, 100, 100, 100, 100, 200]);
  assert.deepStrictEqual([out[2], out[3], out[4]].map(Math.round), [100, 100, 366]);
  assert.ok(out[5] > 50 && out[5] < 52, 'half the losses: about 50'); assert.strictEqual(Math.round(out[6]), 101); assert.strictEqual(Math.round(out[7]), 100, 'a day that is not known does not count as quiet');
});

test('a day is read again at 2, 3 and 7 days, missing ones are filled a few at a time, and nothing is asked for twice', () => {
  const out = py(`now = D.datetime(2026, 12, 23, 13, tzinfo=D.timezone.utc)
full = {(now.date() - n * A.DAY).isoformat(): {'a': n, 's': {}, 'r': {}} for n in range(1, 400)}
one = dict(full); one.pop('2026-06-01')
f = lambda l: [x.isoformat() for x in l]
print(json.dumps([f(A.due(full, now)), f(A.due(full, now + D.timedelta(hours=14))), f(A.due(full, now + D.timedelta(days=1))), f(A.due(one, now)), len(A.due({}, now))]))`);
  assert.deepStrictEqual(out[0], [], 'the next builds of the day read nothing');
  assert.deepStrictEqual(out[1], ['2026-12-22', '2026-12-21', '2026-12-17'], 'before 06:00 UTC yesterday is not asked for yet');
  assert.deepStrictEqual(out[2], ['2026-12-23', '2026-12-22', '2026-12-21', '2026-12-17']);
  assert.deepStrictEqual(out[3], ['2026-06-01']); assert.strictEqual(out[4], 12);
});

test('the copy that read a day later wins, and the file keeps 372 days', () => {
  const out = py(`day = lambda a, n: {'a': a, 's': dict.fromkeys(A.SECTORS, n), 'r': {'10000002': n}}
m = A.merge({'2026-12-20': day(2, 5), '2026-12-21': day(1, 6)}, {'2026-12-20': day(3, 7), '2025-01-01': day(9, 9)})
p = A.pack(m, D.date(2026, 12, 21), {'2026-11': {}})
u = A.unpack(json.loads(json.dumps(p)))
print(json.dumps([m['2026-12-20']['s']['wh'], len(p['age']), p['s0'], sorted(u), u['2026-12-21']['r'], A.unpack({})]))`);
  assert.deepStrictEqual(out, [7, 372, '2025-12-15', ['2026-12-20', '2026-12-21'], { 10000002: 6 }, {}]);
});

test('systems and regions get their sector from the map data', () => {
  const out = py(`s, r, k = A.world()
print(json.dumps([s(30000142), s(30002813), s(30004759), s(31000005), s(30045328) , s(32000001), r(30000142), k[10000002], k[10000070], k[10000060]]))`);
  assert.deepStrictEqual(out.slice(0, 4), ['high', 'low', 'null', 'wh']); assert.strictEqual(out[5], null, 'abyssal space belongs to no sector');
  assert.deepStrictEqual(out.slice(6), [10000002, 'high', 'pochven', 'null']);
});

test('the committed files fit together, and what the map loads stays small', () => {
  const small = JSON.parse(read('data/activity.json')), big = JSON.parse(read('data/activity-year.json')), days = JSON.parse(read('data/activity-days.json'));
  assert.strictEqual(small.d, big.d); assert.strictEqual(days.age.length, 372); assert.ok(days.age.filter((x) => x !== null).length > 360);
  for (const k of ['high', 'low', 'null', 'wh', 'pochven']) { assert.strictEqual(small.sec[k][0], big.sec[k].i.at(-1)); assert.strictEqual(small.sec[k][1], big.sec[k].i.at(-8)); assert.strictEqual(small.sec[k][4].length, 30); assert.strictEqual(big.sec[k].i.length, 366); assert.strictEqual(big.mer.sec[k].length, 4); }
  assert.ok(read('data/activity.json').length < 1500, 'the line and the board'); assert.ok(read('data/activity-year.json').length < 21000, 'the detail page');
  for (const [g, keys] of [['fac', FACS], ['hub', HUBS]]) for (const k of keys) { assert.strictEqual(small[g][k][0], big[g][k].i.at(-1), g + k); assert.strictEqual(small[g][k][1], big[g][k].i.at(-8)); assert.strictEqual(big[g][k].i.length, 366); assert.ok(small[g][k][0] > 20 && small[g][k][0] < 400); }
  assert.strictEqual(small.hub.d, big.hub.d); assert.strictEqual(days.trade.age.length, 372);
  assert.ok(small.hub.jita[4] > 3 * small.hub.amarr[4] && small.hub.amarr[4] > small.hub.rens[4], 'The Forge trades most by far');
  small.reg.forEach((r) => assert.ok(r[3] >= 0 && r[3] < 5, 'every region in the bottom line has the colour of its sector'));
});

test('the empires are made of their own regions, and no region belongs to two', () => {
  const out = py(`s, r, k = A.world()
own = [x for v in A.EMPIRES.values() for x in v]
print(json.dumps([len(own), len(set(own)), sorted({k[x] for x in own}), [A.HUBS[h] in A.EMPIRES[e] for h, e in zip(A.HUBS, A.EMPIRES)], list(A.HUBS), list(A.EMPIRES)]))`);
  assert.strictEqual(out[0], out[1]); assert.deepStrictEqual(out[2], ['high', 'low']); assert.deepStrictEqual(out[3], [true, true, true, true], 'each hub stands below its own empire');
  assert.deepStrictEqual(out[4], HUBS); assert.deepStrictEqual(out[5], FACS);
});

test('trade: a day is summed by hub region, survives the file, and half a file is not taken for a whole day', () => {
  const out = py(`import bz2
head = 'average,date,highest,lowest,order_count,volume,http_last_modified,region_id,type_id\\n'
rows = ['2,x,2,2,5,1000,x,10000002,34', '1e6,x,1,1,1,2000,x,10000002,587', '3,x,3,3,1,900,x,10000001,34', '5,x,5,5,1,400,x,10000043,999999']
n, h = A.count_trade(bz2.compress((head + '\\n'.join(rows)).encode()), {34: .01, 587: 2500})
t = {(D.date(2026, 12, 1) + i * A.DAY).isoformat(): {'a': 3, 'n': 50000 + i, 'h': h} for i in range(20)}
back = A.unpack_trade(json.loads(json.dumps({'trade': A.pack_trade(t)})))
now = D.datetime(2026, 12, 21, 14, tzinfo=D.timezone.utc)
full = {k: dict(v, a=(now.date() - D.date.fromisoformat(k)).days) for k, v in t.items()}
new = [d.isoformat() for d in A.due(full, now + A.DAY, A.TRADE_REREAD, A.TRADE_HOUR)][:3]
early = [d.isoformat() for d in A.due(full, now + A.DAY - D.timedelta(hours=2), A.TRADE_REREAD, A.TRADE_HOUR)][:2]
print(json.dumps([n, h['jita'], h['amarr'], h['rens'], back == t, A.unpack_trade({}), A.rows_usual(t, D.date(2026, 12, 21)), new, early, A.hub_boards(t)]))`);
  assert.deepStrictEqual(out.slice(0, 4), [4, [2, 5000], [0, 0], [0, 0]], 'ISK in billions, thousand m3; an item without a known volume adds none');
  assert.strictEqual(out[4], true); assert.deepStrictEqual(out[5], {}); assert.ok(out[6] >= 50000);
  assert.deepStrictEqual(out[7], ['2026-12-21', '2026-12-20', '2026-12-19']); assert.deepStrictEqual(out[8], ['2026-12-20', '2026-12-19'], 'before 13:00 UTC yesterday is not asked for');
  assert.strictEqual(out[9], null, 'no index from 20 days');
  assert.match(read('tools/build_activity.py'), /got\[0\] < rows_usual\(trade, d\) \* WHOLE_ROWS/);
});

const A = require('../app/activity.js'), j = (x) => JSON.parse(JSON.stringify(x));
const TXT = { 'act.vs': 'vs last week', 'act.same': 'no change' };
function start(over) {
  A.init(Object.assign({ t: (k, a, b) => (TXT[k] || k) + (a == null ? '' : ' ' + a) + (b == null ? '' : ' ' + b), num: (n) => String(n), locale: () => 'en-US', region: (id) => 'R' + id, system: (id) => 'S' + id, players: () => Promise.resolve(23937), open() {}, hideLine() {},
    site: (p) => Promise.resolve(JSON.parse(read(p))) }, over));
}
const el = () => ({ innerHTML: '', listeners: {}, isConnected: true, classList: { add() {} }, addEventListener(k, f) { this.listeners[k] = f; }, get firstChild() { return this.innerHTML ? {} : null; }, querySelector: () => null });

test('110 and more is called busy, 90 and less quiet, and a change is told in points', () => {
  assert.deepStrictEqual([109, 110, 254, 91, 90, 0].map(A.tone), ['mid', 'up', 'up', 'mid', 'down', 'down']);
  start(); assert.deepStrictEqual([A.diff(103, 101), A.diff(71, 76), A.diff(80, 80)], ['▲ 2', '▼ 5', 'no change']);
  assert.strictEqual((A.led(1234).match(/<circle/g) || []).length, (A.led(999).match(/<circle/g) || []).length, 'never more than three digits');
});

test('the line and the board show the same numbers; the year is not read for them', async () => {
  const asked = []; start({ site: (p) => { asked.push(p); return Promise.resolve(JSON.parse(read(p))); } });
  const line = el(), board = el(), d = JSON.parse(read('data/activity.json')).sec; await A.line(line); await A.board(board);
  for (const k of Object.keys(d)) { assert.ok(line.innerHTML.includes('act.s.' + k + '<b>' + d[k][0] + '</b>'), k); assert.ok(board.innerHTML.includes('data-ax="' + k + '"')); assert.ok(board.innerHTML.includes('<span class="sr">' + d[k][0] + '</span>')); }
  FACS.forEach((k) => assert.ok(board.innerHTML.includes('class="ax-c2 f-' + k + '" data-ax="f.' + k + '"'), k)); HUBS.forEach((k) => assert.ok(board.innerHTML.includes('class="ax-c2 h-' + k + '" data-ax="h.' + k + '"'), k));
  assert.deepStrictEqual(asked, ['data/activity.json'], 'one small file for both');
  assert.match(line.innerHTML, /data-ax-off/); assert.ok(!/aria-pressed/.test(board.innerHTML), 'on the first page a sector leads to its page');
});

test('each sector, empire and hub has its colour in both themes, and hubs wear that of their empire', () => {
  const css = read('app/activity.css'), dark = /^\.ax, html \.ax-board \{(.*)\}$/m.exec(css)[1], light = /^html\[data-theme="light"\] \.ax \{(.*)\}$/m.exec(css)[1];
  [dark, light].forEach((t) => { const c = [...t.matchAll(/--([a-z]+): (#[0-9a-f]{6})/g)]; assert.deepStrictEqual(c.map((m) => m[1]), ['high', 'low', 'null', 'wh', 'pochven', ...FACS]); assert.strictEqual(new Set(c.slice(0, 5).map((m) => m[2])).size, 5); });
  ['high', 'low', 'null', 'wh', 'pochven'].forEach((k) => assert.ok(css.includes('.ax .s-' + k + ' { --c: var(--' + k + '); }')));
  FACS.forEach((k, i) => assert.ok(css.includes('.ax .f-' + k + ', .ax .h-' + HUBS[i] + ' { --c: var(--' + k + '); }')));
});

test('without trade data the sectors and the empires still stand', async () => {
  const fresh = path.join(root, 'app/activity.js'); delete require.cache[fresh]; const B = require(fresh), old = JSON.parse(read('data/activity.json'));
  delete old.hub;
  B.init({ t: (k) => k, num: String, locale: () => 'en-US', region: String, system: String, site: () => Promise.resolve(old), players: () => Promise.resolve(null) });
  const box = el(); await B.board(box); assert.ok(box.innerHTML.includes('data-ax="wh"')); assert.ok(box.innerHTML.includes('data-ax="f.amarr"')); assert.ok(!/h-jita|undefined/.test(box.innerHTML));
});

// ---------- a region in detail, for members ----------
const REG = { v: 1, from: Date.UTC(2026, 10, 22), to: Date.UTC(2026, 11, 22), r: { 1: { n: 10, g: [], s: [[31000005, 4]] }, 10000002: { n: 200, g: [[99000007, 60, 30, 41, 20800], [-98000500, 5, 45, 12, 20799, 46]], s: [[30000142, 120], [30000144, 30]] } } };
function page() {   // the page with a place for the card, as a browser would have it
  const here = { innerHTML: '', isConnected: true }, e = { innerHTML: '', on: {}, isConnected: true, classList: { add() {} }, addEventListener(k, f) { this.on[k] = f; }, get firstChild() { return this.innerHTML ? {} : null; }, querySelector: (q) => (q === '.ax-here' ? here : { clientWidth: 900, innerHTML: '', isConnected: true, addEventListener() {}, querySelector: () => null }), querySelectorAll: () => [] };
  return { e, here, press: (key, val) => e.on.click({ target: { closest: () => ({ dataset: { [key]: val }, hasAttribute: (a) => a === 'data-ax-' + key.slice(2).toLowerCase() }) } }) };
}
async function region(level, regs) {
  const fresh = path.join(root, 'app/activity.js'); delete require.cache[fresh]; const B = require(fresh), asked = [], done = [], p = page();
  B.init({ t: (k, a, b) => k + (a == null ? '' : ' ' + a) + (b == null ? '' : ' ' + b), num: String, locale: () => 'en-US', region: (id) => 'R' + id, system: (id) => 'S' + id, players: () => Promise.resolve(null), open() {}, level: () => level, sysLink: (id) => (id < 31e6 ? '<a>S' + id + '</a>' : ''),
    names: (ids) => { asked.push('names ' + ids.join()); return Promise.resolve(Object.fromEntries(ids.map((id) => [id, id === 98000500 ? '<b>Harrow</b>' : 'Name ' + id]))); }, tiers: () => done.push('tiers'), analyse: (w) => done.push(w),
    site: (f) => { asked.push(f); return f === 'grp/regions.json' ? (regs ? regs() : Promise.resolve(REG)) : Promise.resolve(JSON.parse(read(f))); } });
  await B.page(p.e); await new Promise((ok) => setTimeout(ok, 5)); return { ...p, asked, done, B, wait: () => new Promise((ok) => setTimeout(ok, 5)) };
}

test('a region in detail: Silver sees a covered card and reads nothing more, a member the groups and systems', async () => {
  const s = await region(0); assert.match(s.here.innerHTML, /ax-shut/); assert.match(s.here.innerHTML, /data-ax-tiers/); assert.ok(!/Name|99000007|zkillboard/.test(s.here.innerHTML)); assert.ok(!s.asked.includes('grp/regions.json'));
  assert.match(s.e.innerHTML, /class="ax-go" data-ax-reg=/, 'the regions are there for everybody, as before'); s.press('axTiers', ''); assert.deepStrictEqual(s.done, ['tiers']);
  const m = await region(1); m.press('axReg', '10000002'); await m.wait(); const h = m.here.innerHTML;
  assert.match(h, /<b>23%<\/b><\/td><td>5<\/td><td>45</);
  assert.match(h, /Name 99000007/); assert.match(h, /<b>45%<\/b><\/td><td>60<\/td><td>30</); assert.match(h, /zkillboard\.com\/corporation\/98000500/); assert.ok(!/<b>Harrow/.test(h) && /&lt;b&gt;Harrow/.test(h), 'a name is text');
  assert.match(h, /<a>S30000142<\/a>[^]*?width:100%[^]*?120[^]*?width:25%/); assert.strictEqual(m.asked.filter((x) => x === 'grp/regions.json').length, 1, 'one file for all regions');
  m.press('axWho', 'corporation:98000500'); assert.deepStrictEqual(j(m.done), [{ kind: 'corporation', id: 98000500, name: '<b>Harrow</b>' }]);
  m.press('axReg', '10000099'); await m.wait(); assert.match(m.here.innerHTML, /act\.reg0/, 'a region without a record says so');
});

test('a region in detail without its file: the card says so and the rest of the page stands', async () => {
  const m = await region(2, () => Promise.reject(new Error('HTTP 404'))); await m.wait(); assert.match(m.here.innerHTML, /role="alert">act\.regFail/); assert.match(m.e.innerHTML, /data-ax="wh"/);
});

test('without its data nothing is drawn and the caller is told', async () => {
  const fresh = path.join(root, 'app/activity.js'); delete require.cache[fresh]; const B = require(fresh);
  B.init({ t: (k) => k, site: () => Promise.reject(new Error('HTTP 404')), players: () => Promise.resolve(null) });
  const box = el(); await assert.rejects(B.board(box), /404/); assert.strictEqual(box.innerHTML, '');
});

test('it is loaded after the map, on wide screens only, can be switched off, and has its own page in Utilities', () => {
  const map = read('app/map.js'), util = read('app/util.js'), css = read('app/map.css');
  assert.ok(!/activity\.(js|css)/.test(read('map.html')), 'not with the page'); assert.match(read('map.html'), /class="app act-on" id="app"/, 'its place is free from the first paint'); assert.match(map, /activity: canRefresh\(\) && !soloTool \? activity : null/); assert.match(map, /function actWide\(\) \{ return tabMode\(\)/); assert.match(map, /if \(!actUp \|\| !actOn\(\) \|\| !actWide\(\) \|\| document\.hidden/);
  assert.match(map, /id="lookAct"/); assert.match(map, /save\('actLine', !!on\)/); assert.match(map, /#utab-\(dscan\|opi\|ap\|gank\|haul\|pi\|pvp\|act\|/);
  assert.match(util, /if \(!api\.activity \|\| \$\('util'\)\.hidden\) return;/, 'a phone that opens the map loads nothing of it'); assert.match(css, /@media \(min-width: 861px\) \{ html:not\(\[data-start\]\) \.app\.act-on:not\(\.v-page\) > \.bar/);
  assert.match(read('app/activity.css'), /prefers-reduced-motion: reduce/);
  ['.github/workflows/build.yml', '.github/workflows/pages.yml', 'desktop-map/scripts/prepare-web.js'].forEach((f) => ['app/activity.js', 'app/activity.css'].forEach((x) => assert.ok(read(f).includes(x), f + ' lacks ' + x)));
  assert.match(read('.github/workflows/pages.yml'), /python3 tools\/build_activity\.py --live "" \|\| echo/); assert.match(read('tools/live-check.js'), /Sector activity on the site/);
});

test('every text of it is there in seven languages', () => {
  const I = read('app/i18n.js'), used = new Set([...read('app/activity.js').matchAll(/'(act\.[a-zA-Z0-9.]+)'/g)].map((m) => m[1]).filter((k) => !/\.$/.test(k)));
  ['high', 'low', 'null', 'wh', 'pochven'].forEach((k) => used.add('act.s.' + k)); FACS.forEach((k) => used.add('act.f.' + k)); ['act.fail', 'look.act', 'util.act'].forEach((k) => used.add(k));
  used.forEach((k) => { const m = new RegExp("^    '" + k.replace(/\./g, '\\.') + "': (\\[.*\\]),$", 'm').exec(I); assert.ok(m, k); assert.strictEqual(Function('return ' + m[1])().filter(Boolean).length, 7, k); });
  assert.ok(used.size > 25);
});

test('a short year saves newly counted days while the public board stays put', () => {
  assert.equal(py(`
import tempfile
with tempfile.TemporaryDirectory() as folder:
    A.ROOT = A.Path(folder)
    out = A.ROOT / 'data'
    out.mkdir()
    sys.argv = ['activity', '--out', str(out), '--live', '']
    A.store(out / 'activity-days.json', {})
    A.store(out / 'activity.json', {'d': '2026-12-22'})
    A.world = lambda: ({}, {}, {})
    A.volumes = lambda: {}
    A.reports = lambda *args: {}
    A.count_day = lambda *args: ({'high': 10}, {'1': 10})
    A.read_trade = lambda *args: None
    for i in range(2):
        try: A.main()
        except SystemExit as e: assert 'only' in str(e)
    assert A.load(out / 'activity.json')['d'] == '2026-12-22'
    print(len(A.unpack(A.load(out / 'activity-days.json'))))
`), 24);
});

test('the visible Tools page renews on its timer and when the tab returns', async () => {
  const vm = require('node:vm'), map = read('app/map.js'), util = read('app/util.js'), calls = [];
  const ctx = { ACT_MS: 600000, curView: 'util', page: '', actPlace() {}, requestIdleCallback() {},
    setInterval(f) { ctx.tick = f; }, document: { hidden: true, addEventListener(k, f) { ctx[k] = f; } },
    $: () => ({ innerHTML: 'loaded' }), api: { activity: async () => ({
      board: (box, renew) => calls.push(['board', renew]), page: (box, renew) => calls.push(['page', renew])
    }) } };
  ctx.window = ctx;
  vm.runInNewContext(util.slice(util.indexOf('  function showActivity('), util.indexOf('  function showOpi(')) +
    map.slice(map.indexOf('  function initActivity()'), map.indexOf('  function initUtil()')), ctx);
  ctx.WCUtil = { renewActivity: () => ctx.showActivity(true) };
  ctx.initActivity(); ctx.tick();
  ctx.document.hidden = false; ctx.tick(); await Promise.resolve();
  ctx.page = 'act'; ctx.visibilitychange(); await Promise.resolve();
  ctx.page = 'wh'; ctx.tick(); await Promise.resolve();
  assert.deepStrictEqual(calls, [['board', true], ['page', true]]);
});

test('activity waits for the board day, renews the year on the same day and leaves unchanged charts alone', async t => {
  const fresh = require.resolve('../app/activity.js'); delete require.cache[fresh];
  const B = require(fresh), p = page(), calls = [];
  let clock = Date.now(), date = '2026-12-22', month = '2026-10', writes = 0, html = '';
  t.mock.method(Date, 'now', () => clock);
  Object.defineProperty(p.e, 'innerHTML', { get: () => html, set: v => { html = v; writes++; } });
  B.init({ t: (k, a) => k + ' ' + a, locale: () => 'en-US', num: String, system: String, region: String,
    players: async () => null, site: async path => {
      const d = JSON.parse(read(path)); d.d = date;
      if (path.includes('year')) { calls.push('year'); d.mer = { m: month, sec: {} }; }
      else { await Promise.resolve(); calls.push('board'); }
      return d;
    } });
  B.pick('low');
  await B.page(p.e);
  await B.page(p.e, true);
  assert.equal(writes, 1);
  const scroll = { scrollTop: 300 }, active = { tagName: 'BUTTON', dataset: { ax: 'low' } };
  let focused = false;
  p.e.ownerDocument = { activeElement: active, getElementById: () => scroll };
  p.e.closest = () => null;
  p.e.contains = () => true;
  p.e.querySelectorAll = () => [{ ...active, matches: () => false, focus() { focused = true; scroll.scrollTop = 0; } }];
  clock += 3600000; date = '2026-12-23';
  await B.page(p.e, true);
  assert.deepStrictEqual(calls, ['board', 'year', 'board', 'year']);
  assert.equal(focused, true);
  assert.equal(scroll.scrollTop, 300);
  clock += 3600000; month = '2026-11';
  await B.page(p.e, true);
  assert.match(html, /November 2026/);
  assert.match(html, /data-ax="low"[^>]*aria-pressed="true"/);
  clock += 3600000;
  await B.page(p.e, true);
  assert.equal(writes, 3);
});

test('two files of different days are shown together and the older one is asked for again at the next look', async t => {
  const fresh = require.resolve('../app/activity.js'); delete require.cache[fresh];
  const B = require(fresh), p = page(), calls = [];
  let year = '2026-12-22';
  B.init({ t: (k, a) => k + ' ' + a, locale: () => 'en-US', num: String, system: String, region: String,
    players: async () => null, site: async path => {
      const d = JSON.parse(read(path)); calls.push(path); d.d = path.includes('year') ? year : '2026-12-23'; return d;
    } });
  await B.page(p.e);
  assert.match(p.e.innerHTML, /ax-board/);
  year = '2026-12-23';
  await B.page(p.e);
  assert.equal(calls.filter(x => x.includes('year')).length, 2);
  await B.page(p.e);
  assert.equal(calls.length, 3);
});
