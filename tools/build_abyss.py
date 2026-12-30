"""Inspect Abyssal NPC combat attributes in CCP's public JSONL static data."""
import json
import re


def catalogue(zf, jl):
    entries = {r['_key']: r for r in jl(zf, 'types.jsonl') if 47000 <= r['_key'] < 57000}
    types = {i: r.get('name', {}).get('en', '') for i, r in entries.items()}
    attrs = {r['_key']: r['name'] for r in jl(zf, 'dogmaAttributes.jsonl')}
    groups = {entries[i]['groupID'] for i in (48087, 56150, 56295, 48234, 47880)}
    print('Abyss groups', json.dumps({i:n for i,n in types.items() if entries[i]['groupID'] in groups}))
    selected = {i for i, n in types.items() if re.search('Tyrannos|Scylla|Karybdis|Lucifer|Entanglement|Nullcharge|Nullwarp|Drifter', n)}
    used = set()
    for _ in range(2):
        missiles = set()
        for r in jl(zf, 'typeDogma.jsonl'):
            i = r['_key']
            if i not in selected:
                continue
            row = {a['attributeID']: a['value'] for a in r.get('dogmaAttributes', [])}
            used.update(row)
            print('Abyss NPC', json.dumps([i, types.get(i), row], separators=(',', ':')))
            missiles.update(int(v) for k, v in row.items() if attrs.get(k, '').lower().endswith('missiletypeid'))
        selected = missiles
    print('Abyss attributes', json.dumps({k: attrs.get(k) for k in sorted(used)}))
