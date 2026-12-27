// The route check on the tool pages (tools/route-check.js): the system list the generator writes, names, links and what
// a route shows for the kills of the last hour. The rules themselves are tested in gate-risk.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { read, ROOT, mapGraph } = require('./helpers');
const R = require('../tools/route-check.js');
const CT = require('../tools/route-check-text.js');
const FP = require('../tools/feature_pages.js');
const BASE = 'https://catseye-eve.github.io/CatsEye/';

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'cats-eye-check-'));
test.after(() => fs.rmSync(out, { recursive: true, force: true }));
FP.build(BASE, out);
const run = (code, win) => { const c = { window: win }; vm.createContext(c); vm.runInContext(code, c); return win; };
const data = (l) => run(fs.readFileSync(path.join(out, 'tools/route-data' + l + '.js'), 'utf8'), {}).WC_ROUTES;
const g = R.graph(data('')), at = (n) => R.exact(g, n);
const route = run(read('app/route.js'), {}).WCRoute;
const Risk = require('../app/gate-risk.js');
const gates = run(read('data/gates.js'), {}).WC_GATES;

test('the page has the systems and gates of the map', () => {
  const m = mapGraph();
  assert.equal(g.S.length, m.S.length);
  m.S.forEach((s, i) => {
    const x = g.S[i];
    assert.ok(x.id === s.id && x.en === s.en && x.poch === s.poch && x.noRoute === s.noRoute && Math.abs(x.ds - s.ds) < 1e-9, s.en + ' ' + x.ds + ' ' + s.ds);
  });
  assert.equal(JSON.stringify(g.adj), JSON.stringify(m.adj));
  const live = run(read('data/map_live.js'), {}).WC_LIVE;
  assert.equal(g.S.filter((s) => s.fw).length, g.S.filter((s) => live.fwx && live.fwx[s.id]).length);
  const size = require('node:zlib').gzipSync(fs.readFileSync(path.join(out, 'tools/route-data.js'))).length;
  assert.ok(size < 90000, 'the list is sent with ' + size + ' bytes');
});

test('systems are found by their names, in Korean and Japanese too', () => {
  assert.equal(g.S[at(' jITA ')].id, 30000142);
  assert.deepEqual(R.suggest(g, 'jit', 3).slice(0, 1).map((i) => g.S[i].en), ['Jita']);
  assert.equal(R.pick(g, 'amama'), at('Amamake'));   // the only one that starts so
  assert.equal(R.pick(g, 'tam'), -1);                // several do
  assert.equal(R.pick(g, 'nowhere'), -1);
  assert.equal(R.pick(g, ''), -1);
  const ko = R.graph(data('-ko')), ja = R.graph(data('-ja'));
  assert.equal(ko.S[R.exact(ko, '지타')].en, 'Jita');
  assert.equal(ko.S[R.exact(ko, 'jita')].nm, '지타');
  assert.equal(ja.S[R.exact(ja, 'ジタ')].en, 'Jita');
});

test('a link holds the route, and the map understands it', () => {
  const o = { from: 30000142, to: 30002659, avoid: [30002813, 30002809], safe: true };
  assert.deepEqual(R.readHash(R.writeHash(o)), o);
  assert.equal(R.writeHash({ from: 30000142, to: 0, avoid: [], safe: false }), '#sys=30000142');
  assert.deepEqual(R.readHash('#sys=30000142'), { from: 30000142, to: 0, avoid: [], safe: false });
  for (const bad of ['', '#tools', '#route=1', '#route=a-b']) assert.equal(R.readHash(bad), null, bad);
  const src = read('app/map.js');
  assert.ok(src.includes('/^#(sys|route)=(\\d+)(?:-(\\d+))?$/') && src.includes("(o.x || '').split('.')"), 'the share link of app/map.js');
});

test('a route shows the camp, the gate it is on and the way past it', () => {
  const now = Date.parse('2026-12-27T01:37:00Z'), info = R.gateInfo(gates), risk = Risk.create(info);
  const path1 = route.findRoute(g, at('Jita'), at('Dodixie'), false, false, new Set()).path;
  const suj = path1.indexOf(at('Sujarento'));
  assert.ok(suj > 0 && g.S[path1[suj - 1]].en === 'Tama');
  const gate = (dest) => +Object.keys(info).find((k) => info[k][0] === dest && by[k]);
  // gates of Sujarento by what is behind them: a gate and the one behind it lead to each other
  const by = {};
  Object.keys(info).forEach((k) => { if ([30002813, 30002810, 30002808].includes(info[k][0])) by[k] = 1; });
  const toTama = gate(30002813), p = info[toTama].slice(1);
  const row = (id, min, sg, n, off) => [id, id, now - min * 60000, 30002809, sg, p[0] + (off || 0), p[1], p[2], Array.from({ length: n }, (_, i) => 9000 + i), 1];
  const judge = (rows, ganks) => R.judge(g, path1, R.group({ rows, ganks: ganks || [] }, g.byId), risk, info, now);
  let r = judge([row(1, 3, toTama, 2), row(2, 9, toTama, 3)])[suj];
  assert.equal(r.state, 'hot');
  assert.ok(r.gates[0].hot && r.gates[0].n === 2 && r.gates[0].att === 3 && r.gates[0].bubble);
  assert.equal(g.S[r.gates[0].to].en, 'Tama');
  assert.equal(r.gates[0].way, 'land');
  assert.deepEqual(r.gates[0].ids.map((k) => k[0]), [1, 2]);
  assert.equal(judge([row(1, 40, toTama, 2)])[suj].state, 'warm');            // one kill this hour, no camp
  assert.equal(judge([row(1, 61, toTama, 9)])[suj].state, '');                // older than an hour
  assert.equal(judge([row(1, 3, toTama, 9, 400000)])[suj].state, '');         // 400 km off the gate
  // a kill far off the gate is neither counted nor linked
  assert.deepEqual(judge([row(1, 3, toTama, 2), row(2, 4, toTama, 2, 400000)])[suj].gates.map((x) => [x.n, x.ids.map((k) => k[0])]), [[1, [1]]]);
  // highsec: ganks only
  const jita = judge([], [[5, 5, now - 5 * 60000, 30000142, 0, 0, 0, [1, 2, 3], 1]])[0];
  assert.ok(jita.state === 'hot' && jita.ganks[0].att === 3);
  // Avoid: another way, without the system
  const round = route.findRoute(g, at('Jita'), at('Dodixie'), false, false, new Set([30002809])).path;
  assert.ok(!round.includes(at('Sujarento')) && round.length >= path1.length);
});

test('texts are complete, and the hulls are those of the map', () => {
  for (const [k, row] of Object.entries(CT.T)) {
    assert.equal(row.length, CT.LANGS.length, k);
    const holes = (x) => [...x.matchAll(/\{\d\}/g)].map((m) => m[0]).sort().join();
    row.forEach((x, i) => { assert.ok(x.trim(), k + ' ' + CT.LANGS[i]); assert.equal(holes(x), holes(row[0]), k + ' ' + CT.LANGS[i]); });
  }
  const src = fs.readFileSync(path.join(ROOT, 'tools/route-check.js'), 'utf8');
  for (const m of src.matchAll(/\btn?\('(\w+)'/g)) assert.ok(CT.T[m[1]], 'no text ' + m[1]);
  const ships = [...read('app/map.js').match(/var SHIPS = \[([\s\S]*?)\];/)[1].matchAll(/id: '(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(Object.keys(CT.SHIPS), ships);
  const names = read('app/i18n.js');
  for (const row of Object.values(CT.SHIPS)) for (const n of row) assert.ok(names.includes("'" + n + "'"), n);
});

test('nothing is asked of anyone before the visitor acts', () => {
  const h = fs.readFileSync(path.join(out, 'tools/gate-camp-checker/index.html'), 'utf8');
  assert.ok(!/<script[^>]+(killfeed|gates|route-data)/.test(h), 'loaded on demand only');
  const files = JSON.parse(/data-files="([^"]+)"/.exec(h)[1].replace(/&quot;/g, '"'));
  assert.deepEqual(Object.keys(files).sort(), ['data', 'feed', 'gates', 'risk', 'route']);
  for (const f of Object.values(files)) assert.match(f, /^https:\/\/catseye-eve\.github\.io\/CatsEye\/(tools|app|data)\/[\w-]+\.js\?v=[0-9a-f]{10}$/);
});

test('the capital page asks the map for the jumps, and the map opens that card', () => {
  const page = fs.readFileSync(path.join(ROOT, 'tools/route-check.js'), 'utf8'), map = fs.readFileSync(path.join(ROOT, 'app/map.js'), 'utf8');
  assert.match(page, /'&j=' \+ document\.getElementById\('rcJdc'\)\.value \+ '&t=jump'/);
  assert.match(map, /if \(o\.t === 'jump'\) bringCard\('jump'\); else openCard\('measure'\);/);
});

// Run the checker with its own form handlers, a clock and an empty feed.
async function checker() {
  const nodes = {}, state = { on: true, cover: 60 }, storage = {};
  let now = 0, tick, opts, hash;
  function node(id) {
    return nodes[id] ||= { id, value: '', dataset: {}, addEventListener(k, f) { this[k] = f; }, focus() {}, setAttribute() {}, removeAttribute() {},
      querySelector: node, contains: () => false };
  }
  node('rc').dataset = { t: JSON.stringify({ paused: 'paused', clear1: 'clear {0}' }), files: '{}' };
  const win = { location: { hash: '#sys=30001666' }, history: { replaceState(a, b, h) { hash = h; } }, innerWidth: 900,
    document: { getElementById: node, createElement: node, head: { appendChild(s) { s.onload(); } }, addEventListener() {} },
    localStorage: { getItem: (k) => storage[k] || null }, Date: class extends Date { static now() { return now; } },
    addEventListener() {}, setTimeout() {}, setInterval(f) { tick = f; }, WC_ROUTES: data('-ko'), WC_GATES: { g: [] },
    WCGateRisk: { create: () => ({}) }, WCFeed: { init(o) { opts = o; }, start() {}, stop() {}, status: () => state, snapshot: () => ({ rows: [], ganks: [] }) } };
  win.window = win;
  vm.runInNewContext(read('tools/route-check.js'), win);
  await new Promise(setImmediate);
  return { node, win, state, storage, opts, hash: () => hash, draw(ms = 0) { now += ms; tick(); return node('rcOut').innerHTML; } };
}

test('a shared or selected Pera stays Pera until edited', async () => {
  const p = await checker(), field = p.node('rcFrom'), list = p.node('rcFromL');
  assert.equal(p.hash(), '#sys=30001666');
  assert.equal(field.value, '페라 (Pera)');
  p.win.document.activeElement = field;
  field.value = '페라'; field.input();
  assert.match(list.innerHTML, /페라 \(Fera\)/); assert.match(list.innerHTML, /페라 \(Pera\)/);
  list.click({ target: { closest: () => ({ dataset: { n: 1 } }) } });
  const submit = async () => { p.node('form').submit({ preventDefault() {} }); await new Promise(setImmediate); };
  await submit(); assert.equal(p.hash(), '#sys=30001666');
  field.value = 'Fera'; field.input(); await submit(); assert.equal(p.hash(), '#sys=30000050');
  field.value = 'Pera'; await submit(); assert.equal(p.hash(), '#sys=30001666', 'filled in without an input event');
  for (const lang of ['-ja', '-ko']) {
    const local = R.graph(data(lang));
    const duplicates = local.S.filter((s) => s.label);
    assert.ok(duplicates.length);
    for (const s of duplicates) { assert.equal(R.pick(local, s.nm), -1); assert.equal(R.pick(local, s.label), s.i); }
  }
});

test('only a live feed can call an empty hour clear', async () => {
  const p = await checker();
  assert.match(p.draw(), /clear 60/);
  for (const change of [{ on: false }, { err: 'busy' }, { stale: true }, { syncing: true }]) {
    Object.assign(p.state, change); assert.doesNotMatch(p.draw(), /clear 60/);
    Object.assign(p.state, { on: true, err: '', stale: false, syncing: false });
  }
  assert.match(p.draw(7200000), /rc-head">paused/);
});

test('the feed checks the latest follows even after time away', async () => {
  const p = await checker();
  assert.equal(p.opts.watch(), null);
  p.storage['wcmap:follows'] = '[{"id":42}]';
  assert.equal(p.opts.watch()[42], 1);
  delete p.storage['wcmap:follows']; assert.equal(p.opts.watch(), null);
});
