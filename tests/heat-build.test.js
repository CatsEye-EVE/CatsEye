// tools/build_heat.py: what counts as a trade between two order books, the list kept between builds, and the movers of
// the last 24 hours. Owner, 2026-12-23: a rig put up again after downtime was listed with 2.06T ISK, 23,029 times usual.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const TOOLS = path.join(__dirname, '..', 'tools');
function py(code) {
  const r = spawnSync('python3', ['-c', 'import json, sys\nsys.path.insert(0, ' + JSON.stringify(TOOLS) + ')\nimport build_heat as H\n' + code], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
// [type, 1 for buy, price, units left, expiry, at Jita, place, units when placed]
const PRE = `
END = 10**10
def o(t, buy, price, left, place=60003760, total=None): return [t, buy, price, left, END, 1, place, total or left]
def units(prev, cur, day=100): return {t: r[3] for t, r in H.filled(prev, cur, 1000, lambda t: day).items()}
`;

test('units an order lost and a best order that is gone count as traded', () => {
  assert.deepEqual(py(PRE + 'print(json.dumps(units({1: o(5, 0, 10, 50), 2: o(5, 0, 10.05, 20), 3: o(5, 0, 12, 30)}, {1: o(5, 0, 10, 40, total=50), 3: o(5, 0, 12, 30)})))'), { 5: 10 }, 'order 1 is still there and better than 2');
  assert.deepEqual(py(PRE + 'print(json.dumps(units({1: o(5, 0, 10, 50), 2: o(5, 0, 10.05, 20)}, {2: o(5, 0, 10.05, 15, total=20)})))'), { 5: 55 });
  assert.deepEqual(py(PRE + 'print(json.dumps(units({1: o(5, 1, 10, 50), 2: o(5, 1, 9, 20)}, {2: o(5, 1, 9, 20)})))'), { 5: 50 }, 'buy orders: the highest is the best');
});

test('orders put up again, or larger than a usual day, are no trades', () => {
  // the rig of 2026-12-23: thirteen stations, every order gone and back at 11:08 with a new number
  assert.deepEqual(py(PRE + 'A = {n: o(96, 0, 25e6, 6944, 60004400 + n) for n in range(13)}\nB = {n + 100: o(96, 0, 25e6, 6944, 60004400 + n) for n in range(13)}\nprint(json.dumps(units(A, B, 47)))'), {});
  assert.deepEqual(py(PRE + 'print(json.dumps(units({1: o(5, 0, 10, 80)}, {9: o(5, 0, 9.9, 80)})))'), {}, 'a lower price is the same order again');
  assert.deepEqual(py(PRE + 'print(json.dumps(units({1: o(5, 0, 10, 80)}, {9: o(5, 0, 9.9, 80, 60008494)})))'), { 5: 80 }, 'in another station it is not');
  assert.deepEqual(py(PRE + 'print(json.dumps(units({1: o(5, 0, 10, 101)}, {})))'), {});
});

test('a build within the hour shows the last list again, an old one is dropped', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heat-'));
  const run = `
from pathlib import Path
c = Path(${JSON.stringify(dir)})
sec, days = {5: 4}, {d: {5: (1e7, 240, 50, 9e6, 11e6)} for d in range(8)}
A = {n: o(5, 0, 1e7 + n, 40) for n in range(10)}
B = {n: o(5, 0, 1e7 + n, 1, total=40) for n in range(10)}
T = 1_800_000_000
out = [H.intraday(days, sec, c, A, T), H.intraday(days, sec, c, B, T + 7200), H.intraday(days, sec, c, B, T + 7200 + 900)]
kept = json.loads((c / H.IV_LAST.format(r=H.REGION)).read_text())
kept['t1'] = T - 40 * 3600
(c / H.IV_LAST.format(r=H.REGION)).write_text(json.dumps(kept))
out.append(H.intraday(days, sec, c, B, T + 7200 + 1800))
print(json.dumps(out))`;
  const [first, list, again, old] = py(PRE + run);
  fs.rmSync(dir, { recursive: true });
  assert.deepEqual(first, {}, 'nothing to compare yet');
  assert.equal(list.r.length, 1);
  assert.equal(list.r[0][4], 390);
  assert.deepEqual(again, list);
  assert.deepEqual(old, {});
});

test('a price nobody paid 24 hours ago makes no mover', () => {
  const d = 'days = {0: {5: (13.8e6, 100, 50, 13.7e6, 13.9e6)}, 1: {5: (13.5e6, 100, 50, 13.4e6, 13.8e6)}}\n';
  assert.equal(py(d + 'print(json.dumps(H.real_move(days, 5, 27.4e6, 20.1e6)))'), false, 'asked 27.4M, traded at 13.8M: 20.1M is no crash');
  assert.equal(py(d + 'print(json.dumps(H.real_move(days, 5, 13.8e6, 10e6)))'), true);
  assert.equal(py(d + 'print(json.dumps(H.real_move(days, 5, 13.8e6, 20e6)))'), true);
  assert.equal(py(d + 'print(json.dumps(H.real_move(days, 6, 1, 2)))'), false, 'nothing known about its trades');
});
