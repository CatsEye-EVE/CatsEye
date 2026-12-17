"""Regenerate the local replay index from CCP's JSONL SDE zip, no player data."""
import collections
import json
import pathlib
import sys
import zipfile

# Launcher families use a representative unbonused flight distance when
# the killmail omits the charge. Drone placement is a formation convention.
launchers = {506: 386, 507: 387, 508: 89, 509: 384, 510: 385, 511: 384,
             524: 476, 771: 772, 1245: 385, 1673: 89, 1674: 1019}
flight = collections.defaultdict(list)
rows = collections.defaultdict(list)
with zipfile.ZipFile(sys.argv[1]) as z:
    groups = {r['_key']: r['name']['en'] for r in map(json.loads, z.open('groups.jsonl'))
              if r.get('categoryID') == 8 and 'en' in r.get('name', {})}
    types = {r['_key']: r['groupID'] for r in map(json.loads, z.open('types.jsonl')) if r.get('published')}
    for r in map(json.loads, z.open('typeDogma.jsonl')):
        i = r['_key']
        g = types.get(i)
        d = {a['attributeID']: a['value'] for a in r.get('dogmaAttributes', [])}
        if g in (53, 55, 74) and d.get(54):
            km = (d[54] + .5 * d.get(158, 0)) / 1000
            kind = 'laser' if g == 53 else 'turret'
        elif g in (100, 1652, 1653):
            kind, km = 'drone', 30
        elif g in groups and d.get(37) and d.get(281) and any(w in groups[g] for w in ('Missile', 'Rocket', 'Torpedo')):
            kind, km = 'missile', d[37] * d[281] / 1e6
            flight[g].append(km)
        else:
            continue
        rows[kind, max(1, round(km))].append(i)
for i, g in types.items():
    if g in launchers:
        distances = sorted(flight[launchers[g]])
        rows['missile', round(distances[len(distances) // 2])].append(i)
assert all(any(i in ids for ids in rows.values()) for i in (3520, 3090, 209, 31866, 60479))
path = pathlib.Path(__file__).resolve().parents[1] / 'app/pvp3d.js'
src = path.read_text()
a = src.index('  var WEAPON_ROWS = ')
b = src.index(';', a)
data = [[k, km, sorted(ids)] for (k, km), ids in sorted(rows.items())]
path.write_text(src[:a] + '  var WEAPON_ROWS = ' + json.dumps(data, separators=(',', ':')) + src[b:])
