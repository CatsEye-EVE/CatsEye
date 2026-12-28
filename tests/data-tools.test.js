// Offline builds with small ESI, map and static data samples.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function py(code) {
  const r = spawnSync('python3', ['-B', '-c', `
import json, os, sys, tempfile
from pathlib import Path
tools = Path('tools').resolve()
sys.path.insert(0, str(tools))
tmp = tempfile.TemporaryDirectory()
root = Path(tmp.name)
os.chdir(root)
` + code], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
}

const npc = `
import build_npc as n
n.regions = lambda: [1]
n.MIN_TYPES = 1
sys.argv = ['build_npc', '--out', 'npc.js']
out = Path('npc.js')
out.write_text('old')
def order(price, units, buy=False, days=365):
    return dict(type_id=34, duration=days, price=price, volume_remain=units, is_buy_order=buy)
`;

test('NPC prices exclude player orders and weight the best 5% of units across pages', () => py(npc + `
pages = [[order(1, 500, days=90), order(20, 98), order(9, 1, True)],
         [order(10, 2), order(4, 99, True)]]
n.get = lambda path: (pages[int(path.split('page=')[1])-1], 2)
n.main()
assert json.loads(out.read_text().split('=', 1)[1].strip()[:-1])['p'] == {'34': [10, 9, 16, 5]}
`));

test('a market with no NPC orders keeps the price file', () => py(npc + `
n.get = lambda path: ([order(2, 1, days=90)], 1)
try:
    n.main()
except SystemExit as e:
    assert e.code
assert out.read_text() == 'old'
`));

const map = `
import coal_verite as c
base = {'coalitions': [{'key': 'red', 'members': ['A']}]}
`;

test('map votes need three systems and only a changed roster on a new map publishes', () => py(map + `
held = dict(enumerate('AAAAABBBCC'))
c.sample = lambda img, x, z: (200, 50, 50)
out, _ = c.match(base, c.SIZE, held, {s: (s, 0) for s in held}, 'today')
assert out['coalitions'][0]['members'] == ['A', 'B']
assert c.publish(base, out) is out
assert c.publish(dict(base, auto={'map': 'today'}), out) is None
assert c.publish(dict(out, auto={'map': 'yesterday'}), out) is None
`));

test('a broken map leaves the coalition list alone', () => py(map + `
c.fetch = lambda: (b'error', 'today')
out, report = c.run(base, {}, {})
assert out is base and report and c.publish(base, out) is None
`));

const notice = `
import pull_notice as p
p.ROOT = root
sys.argv = ['pull_notice', 'owner/notice']
Path('data').mkdir()
out = Path('data/banners.json')
out.write_text('old')
pic = 'assets/banners/a.png'
doc = {'items': [{'img': pic}], 'notices': [{'id': 'Patch-1'}, {'id': 'event', 'img': pic}]}
`;

test('notice pulls keep operational notices, drop releases and fetch a shared picture once', () => py(notice + `
calls = []
def get(url):
    calls.append(url)
    return json.dumps(doc).encode() if url.endswith('banners.json') else b'image'
p.get = get
assert p.main() == 0
saved = json.loads(out.read_text())
assert saved.pop('at') > 0 and saved == dict(doc, notices=doc['notices'][1:])
assert Path(pic).read_bytes() == b'image' and len(calls) == 2
`));

test('a malformed list or empty picture cannot replace the notices', () => py(notice + `
for body in [b'{}', json.dumps(doc).encode()]:
    p.get = lambda url: body if url.endswith('banners.json') else b''
    assert p.main() == 1
    assert out.read_text() == 'old' and not Path(pic).exists()
`));

const sde = `
import runpy, shutil, zipfile
def archive(groups, types, dogma=(), **extra):
    with zipfile.ZipFile('sde.zip', 'w') as z:
        for name, rows in dict(groups=groups, types=types, typeDogma=dogma, **extra).items():
            z.writestr(name + '.jsonl', '\\n'.join(map(json.dumps, rows)))

def generate(script, target, var, broken=False):
    Path('tools').mkdir()
    Path('app').mkdir()
    src = shutil.copy(tools / script, 'tools')
    dest = Path('app') / target
    prefix = 'before\\n  var ' + var + ' = '
    suffix = ';\\nafter'
    old = prefix + '[42]' + suffix
    dest.write_text(old)
    sys.argv = [src, 'sde.zip']
    try:
        runpy.run_path(src)
    except AssertionError:
        assert broken and dest.read_text() == old
        return
    text = dest.read_text()
    assert not broken and text.startswith(prefix) and text.endswith(suffix)
    return json.loads(text[len(prefix):-len(suffix)])
`;

const grades = sde + `
types = [dict(_key=i, groupID=g, metaGroupID=m, published=i != 3)
         for i, g, m in [(1, 10, 1), (2, 11, 1), (3, 10, 1), (14484, 11, 5), (60479, 11, 15)]]
`;

test('item grades keep published Tech I ships and special items', () => py(grades + `
archive([dict(_key=10, categoryID=6), dict(_key=11, categoryID=7)], types)
assert generate('build_item_grades.py', 'util.js', 'SPECIAL') == {'1':[1], '5':[14484], '15':[60479]}
`));

test('missing ship groups leave the existing item grades intact', () => py(grades + `
archive([], types)
generate('build_item_grades.py', 'util.js', 'SPECIAL', broken=True)
`));

const weapons = sde + `
groups = [dict(_key=386, categoryID=8, name={'en': 'Missile'})]
types = [dict(_key=i, groupID=g, published=True) for i, g in
         [(3520, 53), (3090, 55), (209, 386), (31866, 100), (60479, 506), (1, 386), (2, 386)]]
`;

test('replay guns use half falloff and launchers use the median missile range', () => py(weapons + `
def row(i, *attrs):
    return dict(_key=i, dogmaAttributes=[dict(attributeID=k, value=v) for k, v in attrs])
archive(groups, types, [row(3520, (54, 8000), (158, 4000)), row(3090, (54, 5000)), row(31866),
                        row(209, (37, 2000), (281, 6000)), row(1, (37, 1000), (281, 30000)),
                        row(2, (37, 1000), (281, 4000))])
rows = generate('build_replay_weapons.py', 'pvp3d.js', 'WEAPON_ROWS')
assert ['laser', 10, [3520]] in rows and ['turret', 5, [3090]] in rows
assert ['missile', 12, [209, 60479]] in rows and ['drone', 30, [31866]] in rows
`));

test('an empty replay index leaves the old weapon rows intact', () => py(weapons + `
archive(groups, [])
generate('build_replay_weapons.py', 'pvp3d.js', 'WEAPON_ROWS', broken=True)
`));

test('the ore builder rounds mineral yields without clamping half and double grades', () => py(sde + `
import build_reproc as r
r.jumps = lambda: {}
groups = [dict(_key=1, categoryID=25, name={'en':'Veldspar'})]
types = [dict(_key=i, groupID=1, published=True, marketGroupID=1, name={'en':name})
         for i, name in enumerate(['0-Grade', 'plain', 'rich', 'double'], 1)]
materials = [dict(_key=i, materials=[dict(materialTypeID=34, quantity=q)])
             for i, q in enumerate([50, 100, 116, 200], 1)]
archive(groups, types, typeMaterials=materials, compressibleTypes=[dict(compressedTypeID=i) for i in range(1, 5)])
with zipfile.ZipFile('sde.zip') as z:
    assert [o[2] for o in r.build(z)['o']] == [-50, 0, 15, 100]
`));

test('Pages restores only compatible data and keeps supporter pictures through an outage', () => {
  py(`
import last_data as L, pull_notice as N, shutil
L.ROOT = N.ROOT = root
L.CACHE = root / 'cache'
data = root / 'data'
data.mkdir()
for name in L.FILES:
    shutil.copy(tools.parent / 'data' / name, data)
b = data / 'banners.json'
original = b.read_bytes()
web = 'https://example.org/'
pic = 'assets/banners/new.webp'
doc = {'v': 1, 'items': [{'img': pic}], 'notices': [], 'unlimited': [{'id': 1}]}
remote = {web + 'data/banners.json': json.dumps(doc).encode(), web + pic: b'image'}
L.get = remote.__getitem__
L.restore(b.name, [L.CACHE, web])
assert (root / pic).read_bytes() == b'image'
sys.argv = ['notice', 'example/notice']
N.get = lambda url: remote[web + 'data/banners.json']
assert N.main() == 0 and json.loads(b.read_bytes())['at'] > 0
L.save()
assert set(p.name for p in (L.CACHE / 'data').iterdir()) == set(L.FILES)
b.write_bytes(original)
(root / pic).unlink()
remote.clear()
L.restore(b.name, [L.CACHE, web])
def down(url): raise OSError()
N.get = down
assert N.main() == 1 and json.loads(b.read_bytes())['unlimited'] == doc['unlimited']
assert (root / pic).read_bytes() == b'image'
h = data / 'heat.json'
heat = json.loads(h.read_bytes())
def dated(day, v=1):
    return json.dumps(dict(heat, date=day, v=v)).encode()
(L.CACHE / 'data' / h.name).write_bytes(dated('2027-01-03'))
for live in (dated('2027-01-02'), dated('2027-01-04', 2), b'{"date":"2027-01-04","v":1}'):
    remote[web+'data/'+h.name] = live
    L.restore(h.name, [L.CACHE, web])
    assert h.read_bytes() == dated('2027-01-03')
remote[web+'data/'+h.name] = dated('2027-01-05')
L.restore(h.name, [L.CACHE, web])
assert h.read_bytes() == dated('2027-01-05')
h.write_bytes(b'{}')
L.save()
assert (L.CACHE / 'data' / h.name).read_bytes() == dated('2027-01-03'), 'an odd file keeps its earlier copy'
os.environ['GITHUB_REPOSITORY'] = 'Fork/Map'
assert L.site() == 'https://fork.github.io/Map/'
`);
});

const pages = require('./helpers').read('.github/workflows/pages.yml');
test('Pages seeds before the map and saves only after checking the site', () => {
  const positions = ['actions/cache/restore@', 'tools/last_data.py restore', 'tools/build_map.py --sde',
    'tools/check_site.py _site', 'tools/last_data.py save', 'path: last-data'].map((s, i) => i === 5 ? pages.lastIndexOf(s) : pages.indexOf(s));
  assert.ok(positions.every((p, i) => p >= 0 && (!i || p > positions[i - 1])));
});

test('group cache includes the generated map and system classifications', () => {
  const key = pages.split('\n').find(s => s.includes('key: grp-'));
  for (const f of ['data/map.js', 'app/dscan-fight.js']) assert.ok(key.includes("'" + f + "'"));
  assert.ok(pages.indexOf(key) > pages.indexOf('tools/build_map.py --sde'));
});

test('LP days and NPC weeks renew per build and only successful reads enter the cache', () => {
  assert.match(pages, /690 minutes ago.*%F/);
  assert.match(pages, /week=.*%G-%V/);
  for (const [dir, prefix, period] of [['lp', 'lp3', 'day'], ['npc', 'npc', 'week']]) {
    const key = prefix + '-${{ steps.sde.outputs.build }}-';
    assert.ok(pages.includes('key: ' + key + '${{ steps.period.outputs.' + period + ' }}'));
    assert.ok(pages.includes('restore-keys: ' + key + '\n'));
    assert.ok(pages.includes('if: steps.' + dir + "cache.outputs.cache-hit != 'true'"));
    assert.ok(pages.includes('if: steps.' + dir + "read.outputs.made == 'yes'\n        uses: actions/cache/save@"));
  }
});
