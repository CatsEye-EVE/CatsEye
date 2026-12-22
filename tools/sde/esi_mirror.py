#!/usr/bin/env python3
# Mirror the parts of CCP's SDE that tools/build_tank.py reads, from ESI (official), into an SDE-shaped JSONL zip.
import json, sys, zipfile, time, urllib.request, concurrent.futures as cf
B = 'https://esi.evetech.net/latest'
def get(path, tries=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(B + path + ('&' if '?' in path else '?') + 'datasource=tranquility', timeout=30) as r:
                return json.load(r)
        except Exception as e:
            err = e; time.sleep(1 + i * 2)
    raise SystemExit('failed ' + path + ' ' + str(err))
def pmap(f, xs, n=24):
    with cf.ThreadPoolExecutor(n) as ex: return list(ex.map(f, xs))
CATS = [6, 7, 8, 16, 20, 32]
groups = {}
for c in CATS:
    for g in get('/universe/categories/%d/' % c)['groups']: groups[g] = c
gi = dict(zip(groups, pmap(lambda g: get('/universe/groups/%d/' % g), list(groups))))
tids = sorted({t for g in gi.values() for t in g.get('types', [])})
print('types', len(tids), file=sys.stderr)
types = dict(zip(tids, pmap(lambda t: get('/universe/types/%d/' % t), tids)))
eids = sorted({e['effect_id'] for t in types.values() for e in t.get('dogma_effects', [])})
print('effects', len(eids), file=sys.stderr)
effs = dict(zip(eids, pmap(lambda e: get('/dogma/effects/%d/' % e), eids)))
aids = {a['attribute_id'] for t in types.values() for a in t.get('dogma_attributes', [])}
for e in effs.values():
    for m in e.get('modifiers', []):
        for k in ('modified_attribute_id', 'modifying_attribute_id'):
            if m.get(k) is not None: aids.add(m[k])
aids = sorted(aids)
print('attributes', len(aids), file=sys.stderr)
attrs = dict(zip(aids, pmap(lambda a: get('/dogma/attributes/%d/' % a), aids)))
def jl(rows): return ''.join(json.dumps(r) + '\n' for r in rows)
with zipfile.ZipFile(sys.argv[1], 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('dogmaAttributes.jsonl', jl({'_key': k, 'name': v.get('name'), 'stackable': v.get('stackable', True), 'defaultValue': v.get('default_value', 0)} for k, v in attrs.items()))
    z.writestr('groups.jsonl', jl({'_key': g, 'categoryID': c} for g, c in groups.items()))
    z.writestr('types.jsonl', jl({'_key': k, 'groupID': v.get('group_id'), 'published': v.get('published', False)} for k, v in types.items()))
    z.writestr('typeDogma.jsonl', jl({'_key': k, 'dogmaAttributes': [{'attributeID': a['attribute_id'], 'value': a['value']} for a in v.get('dogma_attributes', [])],
        'dogmaEffects': [{'effectID': e['effect_id'], 'isDefault': e.get('is_default', False)} for e in v.get('dogma_effects', [])]} for k, v in types.items() if v.get('dogma_attributes') or v.get('dogma_effects')))
    def mod(m):
        o = {'domain': m.get('domain'), 'func': m.get('func'), 'modifiedAttributeID': m.get('modified_attribute_id'), 'modifyingAttributeID': m.get('modifying_attribute_id'), 'operation': m.get('operator', 0)}
        if m.get('skill_id'): o['skillTypeID'] = m['skill_id']
        if m.get('group_id'): o['groupID'] = m['group_id']
        return o
    z.writestr('dogmaEffects.jsonl', jl({'_key': k, 'name': v.get('name'), 'effectCategoryID': v.get('effect_category', 0), 'modifierInfo': [mod(m) for m in v.get('modifiers', [])]} for k, v in effs.items()))
