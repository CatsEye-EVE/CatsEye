"""Inspect Abyssal NPC combat attributes in CCP's public JSONL static data."""
import json
import re


def catalogue(zf, jl):
    types = {r['_key']: r.get('name', {}).get('en', '') for r in jl(zf, 'types.jsonl')}
    attrs = {r['_key']: r['name'] for r in jl(zf, 'dogmaAttributes.jsonl')}
    selected = {i for i, n in types.items() if re.search(
        r' (?:Tessella|Tessera|Abyssal Overmind|Disparu Troop)$|^(?:Lucifer|Devoted|Lucid|Ephialtes|Vila Swarmer)\b|(?:Scylla|Karybdis) Tyrannos$|'
        r'^(?:Anchoring|Tangling|Renewing|Starving|Ghosting|Blinding|Harrowing|Shining|Striking|Warding|Vila) (?:Vila )?(?:Damavik|Vedmak|Drekavac|Kikimora|Rodiva|Leshak)$', n)}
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
