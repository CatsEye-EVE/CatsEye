'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {ROOT, read} = require('./helpers');

function run(code) {
  execFileSync('python3', ['-B','-c', `
import bz2, datetime as dt, gzip, json, sys, tempfile
from pathlib import Path
sys.path.insert(0, 'tools')
import build_hours as et
tmp = tempfile.TemporaryDirectory()
root = Path(tmp.name)
km = root / 'km'
km.mkdir()
data = root / 'data'
data.mkdir()
cache = root / 'last-data' / 'et-v1'
cache.mkdir(parents=True)
now = dt.datetime(2026, 12, 29, 0, 20, tzinfo=et.UTC)
end = et.slot(now)
et.MIN_ROWS = 1
kills = [dict(system_id=1, ship_kills=1, pod_kills=2, npc_kills=10)]
jumps = [dict(system_id=2, ship_jumps=30)]
def record(d):
    stamp = str(d) + 'T23:59:00Z'
    hit = [10, stamp, 1, [7,0,0,12], [[42,0,0,13]]]
    crab = [11, stamp, 2, [None,0,0,60244], []]
    npc = [12, stamp, 2, [7,0,0,12], []]
    with gzip.open(km / f'km-{d}.jsonl.gz', 'wt') as f:
        for row in [hit,hit,crab,crab,npc]:
            print(json.dumps(row), file=f)
record(now.date() - dt.timedelta(days=2))
et.get = lambda url: {}
` + code], {cwd:ROOT, encoding:'utf8'});
}

test('ET bins follow the midpoint, including UTC midnight. A missing day never dilutes the rate',()=>run(`
assert end % 24 == 23 and et.slot(now + dt.timedelta(minutes=10)) % 24 == 0
assert et.pair(kills, jumps) == [[1, 3, 10, 0],[2,0,0,30]]
for age in [0,48,24*28]:
    et.store(cache / f'{end-age}.gz',et.pair(kills,jumps))
record(now.date() - dt.timedelta(days=30))
doc = et.aggregate(cache,km,[1,2,3],end,now.date(),60244)
assert doc['n'] == [0]*23+[2] and doc['latest'][23] == end
assert doc['kmDays'] == 1
assert doc['s'][1][-5:] == [6,20,0,1,0]
assert doc['s'][2][-5:] == [0,0,60,0,1]
assert not any(doc['s'][3])
`));

test('ET archive backfill accepts EVE Ref filenames only, caches a complete pair and repairs corrupt hours',()=>run(`
seen = []
def get(url):
    seen.append(url)
    kind = 'kills' if 'kills' in url else 'jumps'
    if url.endswith('index.json'):
        day = url.split('/')[-2]
        return {'files':[{'name':f'system-{kind}-{day}_23-44-05.json.bz2','url':'https://invalid.example/'},{'name':'../bad'}]}
    return kills if kind == 'kills' else jumps
et.get = get
et.backfill(cache,[end],now)
assert all(u.startswith(et.HOST + '/') for u in seen)
assert json.loads(gzip.decompress((cache/f'{end}.gz').read_bytes())) == et.pair(kills,jumps)
bad = cache / f'{end-1}.gz'
bad.write_bytes(b'broken')
old = cache / f'{end-et.HOURS}.gz'
old.write_bytes(b'old')
et.backfill = lambda *args: None
def build(stamp):
    et.build(root,km,[1,2],(kills,stamp),(jumps,now.isoformat()),60244,now,'https://example.org/')
build((now-dt.timedelta(hours=1)).isoformat())
assert not old.exists() and not bad.exists()
out = data / et.FILE
assert json.loads(out.read_text())['n'][-1] == 1
before = out.read_bytes()
build(now.isoformat())
assert out.read_bytes() == before
(cache / f'{end}.gz').unlink()
try:
    build('')
except ValueError:
    pass
assert out.read_bytes() == before
`));

test('cold start fills sparse ET slots before spending the backfill budget on repeats',()=>run(`
et.MAX_PAIRS = 24
def archive(day, kind):
    midnight = int(dt.datetime.combine(day, dt.time(), et.UTC).timestamp()//3600)
    return {midnight+h:kind for h in range(24) if h != 6 or (now.date() - day).days >= 5}
et.index = archive
et.get = lambda kind: kills if kind == 'kills' else jumps
missing = list(range(end-et.HOURS+1,end+1))
et.backfill(cache, missing, now)
got = {int(p.stem) for p in cache.glob('*.gz')}
assert len(got)==24 and {h%24 for h in got}==set(range(24))
assert end in got and end-17 not in got
et.backfill(cache, set(missing)-got, now)
assert len(list(cache.glob('*.gz')))==48
`));

test('ET snapshots reject malformed counts, repeated systems and empty lists',()=>run(`
for rows in [[], kills*2, [dict(system_id=1)], [dict(system_id=1,ship_kills=2,npc_kills=-1)], [dict(system_id=1,ship_kills=False,npc_kills=2)]]:
    try:
        et.counts('kills',rows)
        raise AssertionError(rows)
    except ValueError:
        pass
`));

test('scheduled Pages builds share the killmail and last-data caches with the ET map',()=>{
  assert.match(read('.github/workflows/pages.yml'), /tools\/build_map.py --sde sde.zip --killers km/);
  assert.match(read('tools/build_map.py'), /build_hours\.build\(ROOT, killer_cache/);
  assert.ok(require('../tools/live-check').checks.some(c => c.name.startsWith('ET activity')));
});
