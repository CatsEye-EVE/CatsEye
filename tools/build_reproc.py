#!/usr/bin/env python3
"""What items reprocess into, for the appraisal tool: data/reproc.js.

    python3 tools/build_reproc.py --sde SDE.zip

From CCP's static data (JSONL zip) and data/map.js:
WC_REPROC {v, sde,
  m: {typeId: [units per batch, kind, material, quantity, material, quantity, ...]}   kind 0 scrap, 1 ore, ice and moon
     ore, 2 compressed gas (a batch gives the gas itself),
  o: [[compressed ore typeId, class index, grade]]   class: CLASSES below; grade -50, 0, 5, 10, 15, 100: yield over the plain ore,
  s: {skill typeId: [ore typeIds]}   the processing skill that raises an ore's yield (dogma attribute 790),
  j: {hub systemId: {systemId: jumps}}   systems of the hub's own region, for the range of buy orders}
"""
import argparse
import collections
import json
import pathlib
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
HUBS = [30000142, 30002187, 30002659, 30002510, 30002053]   # as app/mkt.js HUBS
RANGE_MAX = 40   # the widest range a buy order can have short of its whole region
GRADES = (-50, 0, 5, 10, 15, 100)   # the filter in app/appraisal.js offers these: a new one belongs there too
CLASSES = ['null', 'low', 'high', 'trig', 'r4', 'r8', 'r16', 'r32', 'r64', 'ice', 'other']
# SDE group -> class; any other group (the empires' own ores, ores added later) counts as other
GROUPS = {**dict.fromkeys(['Arkonor', 'Bistot', 'Kernite', 'Spodumain', 'Mercoxit', 'Mordunium', 'Ytirium', 'Eifyrium', 'Ducinium', 'Kylixium',
                            'Nocxite', 'Ueganite', 'Hezorime', 'Griemeer'], 'null'),
          'Veldspar': 'high', 'Scordite': 'high', 'Pyroxeres': 'high', 'Plagioclase': 'high',
          'Omber': 'low', 'Jaspet': 'low', 'Hemorphite': 'low', 'Hedbergite': 'low', 'Crokite': 'low', 'Gneiss': 'low',
          'Dark Ochre': 'low',
          'Bezdnacine': 'trig', 'Rakovene': 'trig', 'Talassonite': 'trig',
          'Ubiquitous Moon Asteroids': 'r4', 'Common Moon Asteroids': 'r8', 'Uncommon Moon Asteroids': 'r16',
          'Rare Moon Asteroids': 'r32', 'Exceptional Moon Asteroids': 'r64', 'Ice': 'ice'}
ORE_SKILL = 790   # dogma attribute reprocessingSkillType
ASTEROID, GAS = 25, 4168   # category Asteroid, group Compressed Gas


def jl(zf, name):
    with zf.open(name) as f:
        return [json.loads(x) for x in f if x.strip()]


def jumps():
    text = (ROOT / 'data' / 'map.js').read_text(encoding='utf-8')
    d = json.loads(text[text.index('=') + 1:].rstrip().rstrip(';'))
    s = d['s']
    region = lambda i: d['c'][s[i][9]][3]   # through the constellation (WC_MAP, tools/build_map.py)
    near = collections.defaultdict(list)
    for a, b in zip(d['g'][::2], d['g'][1::2]):   # pairs of system indexes, one after another
        near[a].append(b)
        near[b].append(a)
    out = {}
    for hub in HUBS:
        at = next(i for i, x in enumerate(s) if x[0] == hub)
        seen, queue = {at: 0}, [at]
        for i in queue:
            for n in near[i]:
                if n not in seen and seen[i] < RANGE_MAX:
                    seen[n] = seen[i] + 1
                    queue.append(n)
        out[hub] = {s[i][0]: n for i, n in sorted(seen.items(), key=lambda x: s[x[0]][0]) if region(i) == region(at)}
    return out


def build(zf):
    types = {o['_key']: o for o in jl(zf, 'types.jsonl')}
    groups = {g['_key']: g for g in jl(zf, 'groups.jsonl')}
    grp = lambda t: groups[types[t]['groupID']]
    m = {}
    for row in jl(zf, 'typeMaterials.jsonl'):
        t = row['_key']
        o = types.get(t)
        if not o or not o.get('published') or not o.get('marketGroupID') or not row.get('materials'):
            continue
        kind = 1 if grp(t)['categoryID'] == ASTEROID else 2 if o['groupID'] == GAS else 0
        m[t] = [o.get('portionSize') or 1, kind] + [v for x in row['materials'] for v in (x['materialTypeID'], x['quantity'])]
    ores = sorted({c['compressedTypeID'] for c in jl(zf, 'compressibleTypes.jsonl')} & {t for t in m if m[t][1] == 1})
    total = lambda t: sum(m[t][3::2]) / m[t][0]
    # ores of one kind share a set of materials; the smallest yield among them is the plain ore
    kin = collections.defaultdict(list)
    for t in ores:
        kin[(types[t]['groupID'], tuple(sorted(m[t][2::2])))].append(t)
    o = []
    for (g, _), list_ in kin.items():
        base = min(total(t) for t in list_ if '0-Grade' not in types[t]['name']['en'])   # a poorer ore than the plain one
        for t in list_:
            more = (total(t) / base - 1) * 100
            cls = GROUPS.get(groups[g]['name']['en'], 'other')
            grade = 0 if cls == 'ice' else min(GRADES, key=lambda x: abs(x - more))   # whole mineral units round the yield slightly
            o.append([t, CLASSES.index(cls), grade])
    skill = collections.defaultdict(list)
    for d in jl(zf, 'typeDogma.jsonl'):
        if d['_key'] in m and m[d['_key']][1] == 1:
            for a in d.get('dogmaAttributes', []):
                if a['attributeID'] == ORE_SKILL:
                    skill[int(a['value'])].append(d['_key'])
    return {'v': 1, 'sde': '%04d-%02d-%02d' % zf.getinfo('types.jsonl').date_time[:3], 'm': m, 'o': sorted(o), 's': {k: sorted(v) for k, v in sorted(skill.items())}, 'j': jumps()}


def main():
    ap = argparse.ArgumentParser(description='Reprocessing data for the appraisal tool')
    ap.add_argument('--sde', required=True, help='CCP SDE zip (JSONL)')
    a = ap.parse_args()
    with zipfile.ZipFile(a.sde) as zf:
        d = build(zf)
    assert len(d['m']) > 5000 and len(d['o']) > 100 and len(d['s']) > 10 and all(len(x) > 50 for x in d['j'].values()), 'static data looks wrong'
    assert d['j'][30000142].get(30000144) == 1, 'jumps look wrong'   # Jita, Perimeter
    path = ROOT / 'data' / 'reproc.js'
    path.write_text('window.WC_REPROC=' + json.dumps(d, separators=(',', ':')) + ';\n', encoding='utf-8')
    print('%s: %d items, %d compressed ores, %d KB' % (path.name, len(d['m']), len(d['o']), path.stat().st_size // 1024))


if __name__ == '__main__':
    main()
