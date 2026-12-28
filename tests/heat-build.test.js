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

test('both market readers reject truncated downloads and repair corrupt cache entries once', () => {
  assert.equal(py(`
import build_lprank as L, bz2, tempfile
header = 'region_id,type_id,average,volume,order_count,lowest,highest\\n'
good = bz2.compress((header + ''.join(h + ',34,5,100,10,4,6\\n' for h in L.HUBS)).encode())
with tempfile.TemporaryDirectory() as d:
    path = H.Path(d) / 'market-history-2026-12-20.csv.bz2'
    for builder in (H, L):
        def fetch():
            return builder.fetch('2026-12-20', path.parent, False)
        builder.read_url = lambda *_: (good[:-3], {})
        try:
            fetch()
        except (EOFError, ValueError):
            pass
        assert not path.exists()
        for bad in (good[:-3], bz2.compress(b'bad CSV'), bz2.compress(header.encode())):
            path.write_bytes(bad)
            calls = []
            builder.read_url = lambda *_: (good, calls.append(1))
            assert fetch() and fetch() and calls == [1] and path.read_bytes() == good
        path.unlink()
print('true')
`), true);
});

test('a kept market day is read again at three, five and ten days, and a failed reading keeps it', () => {
  assert.deepEqual(py(`
import build_lprank as L, bz2, tempfile
header = 'region_id,type_id,average,volume,order_count,lowest,highest\\n'
full = lambda n: bz2.compress((header + ''.join(h + ',34,5,%d,10,4,6\\n' % n for h in L.HUBS)).encode())
today = H.dt.datetime.now(H.dt.timezone.utc).date()
read, seen = [], []
with tempfile.TemporaryDirectory() as d:
    tmp = H.Path(d)
    def at(age, body, builder=H):
        day = str(today - H.dt.timedelta(age))
        for f in list(tmp.iterdir()):   # the same file, some days later
            f.rename(tmp / ('market-history-' + day + ('.csv.age' if f.name.endswith('.age') else '.csv.bz2')))
        def get(*_):
            read.append(age)
            if isinstance(body, Exception): raise body
            return body, {}
        builder.read_url = get
        got = builder.fetch(day, tmp, False)
        seen.append(got[34][1] if builder is H else got[1]['jita', 34][1])
    at(3, full(1)); at(3, full(2)); at(4, full(2), L)
    at(5, full(3)); at(5, full(4), L)
    at(10, H.urllib.error.URLError('down')); at(10, full(5)[:-4], L); at(11, full(6), L); at(20, full(7))
    (tmp / ('market-history-' + str(today - H.dt.timedelta(20)) + '.csv.age')).unlink()   # kept by an earlier version
    at(20, full(8)); at(20, full(9))
print(json.dumps([read, seen]))
`), [[3, 5, 10, 10, 11, 20], [1, 1, 1, 3, 3, 3, 3, 6, 6, 8, 8]]);
});

test('a liquid item history must cover each extra heatmap date, even when all ESI requests succeed', () => {
  assert.deepEqual(py(`
import tempfile
today = H.dt.datetime.now(H.dt.timezone.utc).date()
def date(n): return (today - H.dt.timedelta(n)).isoformat()
H.sectors = lambda: dict.fromkeys(range(10), 1)
H.fetch = lambda day, *a, **kw: None if day > date(3) else dict.fromkeys(range(10), (1e9 + int(day[-2:]), 100, 10, 1, 2))
H.checked_movers = lambda *_: ({}, 0)
H.spikes = H.spikes_week = lambda *_: []
H.series = H.mer = lambda *_: {}
def history(t):
    return [dict(date=date(n), average=2e9, volume=100, order_count=10, lowest=1, highest=2)
            for n in (2, 1) if t == 34 or t < counts[n]]
H.esi_history = history
result = []
with tempfile.TemporaryDirectory() as d:
    path = H.Path(d) / 'heat.json'
    sys.argv = ['heat', '--out', str(path)]
    for counts in ({2:10, 1:1}, {2:0, 1:10}, {2:8, 1:8}):
        H.main()
        result.append(json.loads(path.read_text())['date'] == date(1))
print(json.dumps(result))
`), [false, false, true]);
});

test('killmails refresh once at ages three and seven and a bad refresh keeps the good archive', () => {
  assert.equal(py(`
import killers as K, tempfile, io, tarfile, datetime
day = datetime.date(2026, 12, 20)
class Clock(datetime.datetime):
    @classmethod
    def now(cls, tz): return cls.combine(day + datetime.timedelta(age), datetime.time())
K.dt.datetime = Clock
def archive(n):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w:bz2') as tar:
        for i in range(n):
            data = json.dumps(dict(killmail_id=i+1, killmail_time=str(day)+'T12:00:00Z', solar_system_id=1)).encode()
            m = tarfile.TarInfo(str(i)+'.json')
            m.size = len(data)
            tar.addfile(m, io.BytesIO(data))
    return buf.getvalue()
with tempfile.TemporaryDirectory() as d:
    for age, n, expected in [(2,1,'ok'), (2,2,'cached'), (3,2,'ok'), (4,3,'cached'), (7,0,'error'), (7,3,'ok'), (8,4,'cached')]:
        K.read_url = lambda *_: (archive(n), {})
        try:
            state = K.fetch_day(day, d)[1]
        except ValueError:
            state = 'error'
        assert state == expected, (age, state)
        assert len(list(K.load(d, [day]))) == (1 if age == 2 else 2 if age < 7 or not n else 3)
print('true')
`), true);
});

test('bad Pochven manual data leaves both estimated destinations and probabilities intact', () => {
  assert.equal(py(`
import build_map as M
def system(i, name, r):
    pos = dict(x=i, y=0, z=0)
    return dict(_key=i, name=dict(en=name), regionID=r, constellationID=r, position=pos, position2D=pos, securityStatus=0)
systems = [system(1,'Jita',1), system(2,'A',1), system(3,'B',M.POCHVEN), system(4,'C',M.POCHVEN)]
regions = [dict(_key=r, name=dict(en=str(r)), regionID=r) for r in (1, M.POCHVEN)]
M.jl = lambda z, f: {'mapSolarSystems.jsonl':systems, 'mapRegions.jsonl':regions, 'mapConstellations.jsonl':regions,
                    'mapStargates.jsonl':[dict(solarSystemID=1,destination=dict(solarSystemID=2))]}.get(f, [])
def build(data):
    M.get_json = lambda *_: data
    d = M.build_static(None)[0]
    return d['ps'], d['p'], d['pc']
def entry(p, chance): return dict(destinations=[p], candidacy_chances={'1plus':chance})
base = build(None)
assert base[2]
for data in ({}, {'1':entry(3,'1/5')}, {'1':entry(3,'1/5'),'2':entry(4,'bad')}, {'1':entry(3,'1/5'),'2':entry(2,'1/2')}):
    assert build(data) == base
assert build({'1':entry(3,'1/5'),'2':entry(4,'1/2')}) == ('manual', [[2,[0]],[3,[1]]], [[0,.2],[1,.5]])
print('true')
`), true);
});

test('a known LP store retries empty offers and a second empty result stops publication', () => {
  assert.equal(py(`
import build_lp as B
B.js = lambda _: {'co': [[1000125]]}
for retry in ([1], []):
    replies = iter([[], retry])
    B.get = lambda url: ([1000125, 2] if 'npccorps' in url else next(replies) if '1000125' in url else [], {})
    try:
        got = B.stores()
        assert retry and got == {1000125: retry}
    except SystemExit:
        assert not retry
print('true')
`), true);
});

test('a new day that has no row of the region yet, or is cut off, is not out yet; an older one is an error', () => {
  assert.equal(py(`
import build_heat as H, build_lprank as L, bz2, tempfile
from pathlib import Path
head = 'region_id,type_id,average,volume,order_count,lowest,highest\\n'
with tempfile.TemporaryDirectory() as tmp:
    for raw in (bz2.compress(head.encode()), bz2.compress((head + '10000001,34,1,1,1,1,1\\n').encode()), bz2.compress(head.encode() * 50)[:-9]):
        H.read_url = L.read_url = lambda *_: (raw, {})
        for m in (H, L):
            assert m.fetch('2026-12-26', Path(tmp), True) is None
            try:
                m.fetch('2026-12-20', Path(tmp), False)
                raise SystemExit('kept')
            except ValueError:
                pass
    assert not list(Path(tmp).iterdir())
print('true')
`), true);
});

const LP = `
import build_lprank as L, tempfile, bz2, urllib.error
from concurrent.futures import ThreadPoolExecutor
L.ProcessPoolExecutor = ThreadPoolExecutor
L.js = lambda _: {'co': [], 'bp': {}}
L.stores = lambda: {}
L.table = lambda *_: ([], [1]*40, {34}, set())
today = L.dt.datetime.now(L.dt.timezone.utc).date()
def date(age): return str(today - L.dt.timedelta(age))
def csv(count=10, volume=5):
    text = 'region_id,type_id,average,volume,order_count,lowest,highest\\n'
    for region, hub in L.HUBS.items():
        for i in range(count if hub == 'amarr' else 10):
            text += f'{region},{34+i},100,{volume},3,90,110\\n'
    return bz2.compress(text.encode())
normal = csv()
files = {}
def download(req, timeout):
    data = files.get(req.full_url.split('history-')[-1][:10], normal)
    if data is None:
        raise urllib.error.HTTPError(req.full_url, 404, 'missing', {}, None)
    return data, {}
L.read_url = download
tmp = tempfile.TemporaryDirectory()
out = L.Path(tmp.name) / 'result.json'
sys.argv = ['rank', '--cache', tmp.name, '--out', str(out)]
def build():
    L.main()
    return json.loads(out.read_text())
`;

test('days without LP trades count as such, too many of them keep the last ranking', () => {
  assert.equal(py(LP + `
L.MIN_TRADES = 2
def fresh():
    for f in L.Path(tmp.name).glob('*.bz2'):
        f.unlink()
whole = build()
n = whole['h']['amarr']['34'][0]
assert whole['days'] == 28 and n == 5
fresh(); (L.Path(tmp.name) / 'lprank.json').unlink()
files[date(12)] = None
files[date(14)] = b'BZh9 damaged'
got = build()
assert got['days'] == 28 and got['h']['amarr']['34'][:3] == [round(n * 26 / 28, 3), 2.79, 26]
for k in (16, 18):
    files[date(k)] = None
fresh()
L.table = lambda *_: ([1], [1]*40, {34}, set())
out.write_text('{"day": "2020-01-01"}')
try:
    build()
    assert False
except SystemExit:
    pass
assert json.loads(out.read_text()) == got, 'the last build, not the copy in the repository'
files.clear()
assert build()['h'] == whole['h']
print('true')
`), true);
});

test('the LP ranking checks each hub and rereads changed data for the same date without rounding daily units', () => {
  assert.equal(py(LP + `
for count in (0, 7):
    files[date(1)] = csv(count, 1234567)
    assert build()['day'] == date(2)
files.clear()
files[date(2)] = csv(7)
assert build()['day'] == date(3)
files.clear()
files[date(1)] = csv(8)
a = build()
assert a['day'] == date(1) and a['h']['amarr']['34'][0] == 5
files[date(1)] = csv(10, 25)
b = build()
assert b['key'] != a['key'] and b['h']['amarr']['34'][0] == round(160/28, 3)
print('true')
`), true);
});

test('LP history records missing files separately and tries the same window again', () => {
  assert.deepEqual(py(LP + `
L.MIN_TRADES = 2
files[date(12)] = None
files[date(14)] = b'BZh9 damaged'
partial = build()
files.clear()
fixed = build()
print(json.dumps([[r.get('missing'), r['h']['amarr']['34'][0]] for r in (partial, fixed)]))
`), [[2, 4.643], [0, 5]]);
});

test('retrying an incomplete LP window cannot replace it with a bigger gap', () => {
  assert.deepEqual(py(LP + `
L.MIN_TRADES = 2
files[date(12)] = None
partial = build()
for f in L.Path(tmp.name).glob('*.bz2'):
    f.unlink()
files[date(14)] = None
retry = build()
print(json.dumps([r.get('missing') for r in (partial, retry, json.loads((L.Path(tmp.name) / 'lprank.json').read_text()))]))
`), [1, 1, 1]);
});

test('a failed reading keeps the actual series end and the latest MER month', () => {
  assert.deepEqual(py(`
old = {'s0': '2026-12-01', 'mi': [100, 99], 'k': [[1]], 'mer': {'m': '2026-11'}}
def fail(day): raise OSError()
H.series = fail
H.mer = lambda day: {'m': '2026-10'}
d = {'date': '2026-12-27'}
H.sections(d, old, None, None)
print(json.dumps([d['s1'], d['k'], d['mer']['m']]))
`), ['2026-12-02', [[1]], '2026-11']);
});

test('LP ranking notices a corrected tenth day and skips older parsing on a hit', () => {
  assert.equal(py(LP + `
a = build()
(L.Path(tmp.name) / ('market-history-' + date(10) + '.csv.bz2')).write_bytes(csv(10, 33))
b = build()
assert a['key'] != b['key'] and b['h']['amarr']['34'][0] == 6
def unexpected(*args): raise AssertionError()
L.past = unexpected
assert build() == b
print('true')
`), true);
});
