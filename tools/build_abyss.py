"""Refresh the offline Abyss NPC table with python3 tools/build_abyss.py sde.zip [--check].

Only refresh the reviewed Abyss IDs. Matching by English name alone would also
select unrelated invasion NPCs. Spawn samples and priorities are curated separately.
"""
import argparse
import json
from pathlib import Path
import re
import zipfile

FIELD = Path(__file__).resolve().parents[1] / 'app/fieldref.js'
BLOCK = r'  var abyssStats = (\{.*?\n  \});'
TAGS = {'behaviorWebifier': 'webTag', 'behaviorWarpScramble': 'scram',
        'behaviorRemoteArmorRepair': 'rr', 'behaviorRemoteShieldBoost': 'rr',
        'behaviorTargetPainter': 'tp', 'behaviorSensorDampener': 'damp',
        'npcGuidanceDisruptor': 'td', 'npcTrackingDisruptor': 'td'}


def volley(row):
    return sum(row.get(k + 'Damage', 0) for k in ('em', 'thermal', 'kinetic', 'explosive'))


def profile(row):
    """Base stats, without weather, initial damage or NPC movement effects.
    Unknown values stay null. Resistances are percentages in EM/TH/KI/EX order.
    """
    result = [row['maxVelocity'], row.get('entityCruiseSpeed'), row['signatureRadius']]
    for hp, prefix in [('shieldCapacity', 'shield'), ('armorHP', 'armor'), ('hp', '')]:
        layer = [row.get(hp)]
        for damage in ('Em', 'Thermal', 'Kinetic', 'Explosive'):
            key = (prefix + damage if prefix else damage.lower()) + 'DamageResonance'
            layer.append((1 - row[key]) * 100 if key in row and row.get(hp) else None)
        result.append(layer)
    return result


def stats(npc, data):
    name, row = data[npc]
    gun = missiles = 0
    if volley(row):
        gun = volley(row) * row['damageMultiplier'] * 1000 / row['speed']
    if row.get('entityMissileTypeID'):
        ammo = data[row['entityMissileTypeID']][1]
        assert volley(ammo), name
        missiles = volley(ammo) * row['missileDamageMultiplier'] * 1000 / row['missileLaunchDuration']
    tags = sorted({v for k, v in TAGS.items() if row.get(k + 'Duration')})
    if not (gun or missiles or 'rr' in tags):
        raise ValueError('Check weapon data for ' + name)
    neut = []
    if row.get('energyNeutralizerAmount') or row.get('behaviorEnergyNeutralizerDuration'):
        neut = [row['energyNeutralizerAmount'], row['behaviorEnergyNeutralizerDuration'] / 1000,
                row['behaviorEnergyNeutralizerRange'] / 1000, row.get('behaviorEnergyNeutralizerFalloff', 0) / 1000]
    return [name, gun + missiles, gun * (1 + row.get('damageMultiplierBonusMax', 0)) + missiles,
            neut, tags, row.get('behaviorWebifierRange', 0) / 1000, profile(row)]


def render(data, ids):
    def clean(x):
        if isinstance(x, list):
            return [clean(y) for y in x]
        if isinstance(x, float):
            return int(x) if x.is_integer() else round(x, 8)
        return x
    lines = [f'    "{i}": ' + json.dumps(clean(stats(i, data)), separators=(',', ':')) for i in sorted(ids)]
    return '{\n' + ',\n'.join(lines) + '\n  }'


def load(zf, ids):
    from build_map import jl
    attrs = {r['_key']: r['name'] for r in jl(zf, 'dogmaAttributes.jsonl')}
    names = {r['_key']: r['name']['en'] for r in jl(zf, 'types.jsonl') if r['_key'] in ids}
    data = {}
    for _ in range(2):
        missiles = set()
        for r in jl(zf, 'typeDogma.jsonl'):
            i = r['_key']
            if i not in ids:
                continue
            d = {attrs[a['attributeID']]: a['value'] for a in r.get('dogmaAttributes', [])}
            data[i] = names.get(i), d
            if d.get('entityMissileTypeID'):
                missiles.add(int(d['entityMissileTypeID']))
        ids = missiles
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sde')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    source = FIELD.read_text(encoding='utf-8')
    block = re.search(BLOCK, source, re.S)[1]
    ids = set(map(int, json.loads(block)))
    with zipfile.ZipFile(args.sde) as archive:
        generated = render(load(archive, ids), ids)
    if generated != block:
        if args.check:
            raise SystemExit('Abyss NPC stats changed. Run tools/build_abyss.py and review the diff.')
        FIELD.write_text(source.replace(block, generated), encoding='utf-8')
    print('Abyss NPCs:', len(ids))
