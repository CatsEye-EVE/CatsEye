"""Compact production recipes for marketable Tech I products. Public CCP JSONL only."""
import json
import pathlib


def catalog(zf, jl):
    sde = next(iter(jl(zf, '_sde.jsonl')))['buildNumber']
    types = {v['_key']: v for v in jl(zf, 'types.jsonl') if v.get('published') and v.get('marketGroupID')}
    out = {}
    for bp in jl(zf, 'blueprints.jsonl'):
        a = bp.get('activities', {}).get('manufacturing', {})
        if bp['_key'] not in types or len(a.get('products', [])) != 1 or not a.get('materials') or not a.get('time'):
            continue
        p = a['products'][0]
        t = types.get(p['typeID'])
        if not t or t.get('metaGroupID', 1) != 1 or not all(m['typeID'] in types for m in a['materials']):
            continue
        out[bp['_key']] = [p['typeID'], p['quantity'], a['time'], [[m['typeID'], m['quantity']] for m in a['materials']]]
    if len(out) < 100:
        raise ValueError('Incomplete manufacturing catalogue')
    return dict(build=sde, recipes=out)


def write(root, zf, jl):
    data = catalog(zf, jl)
    dest = pathlib.Path(root) / 'data/factory.js'
    payload = 'window.WC_FACTORY=' + json.dumps(data, sort_keys=True, separators=(',', ':')) + ';\n'
    dest.write_text(payload, encoding='utf-8')
    print('Manufacturing SDE', data['build'], len(data['recipes']), 'recipes')
    # Bootstrap an offline copy of this public catalogue for the desktop package.
    import base64, zlib
    packed = base64.b64encode(zlib.compress(payload.encode(), 9)).decode()
    for pos in range(0, len(packed), 900):
        print('FactorySnapshot', packed[pos:pos+900])
