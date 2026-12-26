#!/usr/bin/env python3
"""Ship tank and turret data for the gank check (utility tab, app/gank.js), from CCP's static data (SDE).

    python3 tools/build_tank.py --sde SDE.zip [--out data/tank.js]

Reads types.jsonl, groups.jsonl, typeDogma.jsonl, dogmaEffects.jsonl, dogmaAttributes.jsonl and
dynamicItemAttributes.jsonl and keeps only
what moves hit points, resistances, turret damage and align time (mass, agility): the attributes those numbers come from (followed back
through every modifier that changes them), the effects that carry such modifiers, and the types that have them.
app/gank.js applies the modifiers the way the game does (skills at V, stacking penalties), so a balance patch
reaches the page with the next build of this file, without code changes.

WC_TANK  {v, sde,
          a: [[attributeId, stackable 0|1, default value]],
          e: [[effectId, category, [[domain, func, modifiedAttr, modifyingAttr, operation, skill or group id|0], ...]]],
          t: [[typeId, groupId, categoryId, [effect index into e, ...], [attributeId, value, attributeId, value, ...]]],
          m: [[shipId, defense mode, propulsion mode]],
          x: [[abyssal typeId, [name in ko, en, ru, ja, de, es, fr], [Tech II], [faction], [officer], 1 without Tech II]]}
         category: 0 passive, 1 active, 4 online (overload, target and area effects are left out)
         domain: 0 itemID, 1 shipID, 2 charID;  func: 0 ItemModifier, 1 LocationModifier, 2 LocationGroupModifier,
         3 LocationRequiredSkillModifier, 4 OwnerRequiredSkillModifier
         operation (dogma): -1 PreAssign, 0 PreMul, 1 PreDiv, 2 ModAdd, 3 ModSub, 4 PostMul, 5 PostDiv,
         6 PostPercent, 7 PostAssign
Types: published ships, implants, local repair modules, modules, subsystems and skills with such effects, turrets, and turret charges.
The modes of the tactical destroyers are unpublished types (group 1306) that only their English names tie to a hull; the
sharpshooter mode changes nothing kept here and is left out.

x lists every abyssal (mutated) module and drone with the types a mutaplasmid makes it from, in three grades: Tech II (the
plain module where there is none), faction with deadspace (storyline where there is neither), officer. Only types with a
market group, since the grade stands for a price.

The reactive armor and shield hardeners have no modifiers in the SDE (the game runs them in code); they get the
PreMul modifiers of their 15 % starting split here, which is what they give before they adapt.
"""
import argparse
import io
import json
import sys
import zipfile

SHIP, MODULE, CHARGE, SKILL, IMPLANT, SUBSYSTEM = 6, 7, 8, 16, 20, 32
TURRET_GROUPS = {53, 55, 74}                         # energy, projectile, hybrid weapons
CHARGE_GROUPS = {83, 85, 86, 372, 373, 374, 375, 376, 377}   # projectile, hybrid, frequency crystals (T1/T2)
LANGS = ('ko', 'en', 'ru', 'ja', 'de', 'es', 'fr')
TECH2, STORYLINE, FACTION, OFFICER, DEADSPACE = 2, 3, 4, 5, 6   # metaGroupID; Tech I is 1 or left out
MODE_GROUP, MODES = 1306, (' Defense Mode', ' Propulsion Mode')
DOMAINS = {'itemID': 0, 'shipID': 1, 'charID': 2}
FUNCS = {'ItemModifier': 0, 'LocationModifier': 1, 'LocationGroupModifier': 2, 'LocationRequiredSkillModifier': 3,
         'OwnerRequiredSkillModifier': 4}
CATEGORIES = {'passive': 0, 'active': 1, 'target': 2, 'area': 3, 'online': 4, 'overload': 5, 'dungeon': 6, 'system': 7}
KEEP_CATEGORIES = {0, 1, 4}
SEED = ['duration', 'structureDamageAmount', 'armorDamageAmount', 'shieldBonus', 'hp', 'armorHP', 'shieldCapacity',
        'shieldEmDamageResonance', 'shieldExplosiveDamageResonance', 'shieldKineticDamageResonance', 'shieldThermalDamageResonance',
        'armorEmDamageResonance', 'armorExplosiveDamageResonance', 'armorKineticDamageResonance', 'armorThermalDamageResonance',
        'emDamageResonance', 'explosiveDamageResonance', 'kineticDamageResonance', 'thermalDamageResonance',
        'damageMultiplier', 'speed', 'emDamage', 'explosiveDamage', 'kineticDamage', 'thermalDamage',
        'mass', 'agility',
        'skillLevel', 'requiredSkill1', 'requiredSkill2', 'requiredSkill3', 'requiredSkill4', 'requiredSkill5', 'requiredSkill6']
# effects the game runs in code: reactive hardeners start with an even split
REACTIVE = {'adaptiveArmorHardener': 'armor', 'adaptiveShieldHardener': 'shield'}


def jl(zf, name):
    with zf.open(name) as f:
        for line in io.TextIOWrapper(f, encoding='utf-8'):
            if line.strip():
                yield json.loads(line)


def category_of(e):
    c = e.get('effectCategoryID', e.get('effectCategory', 0))
    return CATEGORIES.get(c, -1) if isinstance(c, str) else int(c or 0)


def build(zf):
    attrs = {o['_key']: o for o in jl(zf, 'dogmaAttributes.jsonl')}
    aid = {o.get('name') or o.get('attributeName'): k for k, o in attrs.items()}
    missing = [n for n in SEED if n not in aid]
    if missing:
        raise SystemExit('dogmaAttributes.jsonl has no ' + ', '.join(missing))
    groups = {o['_key']: o.get('categoryID') for o in jl(zf, 'groups.jsonl')}
    types = {o['_key']: o for o in jl(zf, 'types.jsonl')}
    dogma = {o['_key']: o for o in jl(zf, 'typeDogma.jsonl')}

    effects = {}   # id -> (category, [modifier rows with attribute ids]) for kept categories
    for o in jl(zf, 'dogmaEffects.jsonl'):
        cat = category_of(o)
        if cat not in KEEP_CATEGORIES:
            continue
        name = o.get('name') or o.get('effectName') or ''
        mods = []
        if name in REACTIVE:
            layer = REACTIVE[name]
            for dmg in ('Em', 'Explosive', 'Kinetic', 'Thermal'):
                a = aid[layer + dmg + 'DamageResonance']
                mods.append((1, 0, a, a, 0, 0))
        for m in o.get('modifierInfo') or []:
            dom, fn = DOMAINS.get(m.get('domain')), FUNCS.get(m.get('func'))
            if dom is None or fn is None or m.get('modifiedAttributeID') is None or m.get('modifyingAttributeID') is None:
                continue
            mods.append((dom, fn, m['modifiedAttributeID'], m['modifyingAttributeID'], int(m.get('operation', 0)),
                         m.get('skillTypeID') or m.get('groupID') or 0))
        if mods:
            effects[o['_key']] = (cat, mods)

    # attributes that matter: the seed, and every attribute that modifies one of them (until nothing new)
    rel = {aid[n] for n in SEED}
    while True:
        more = {m[3] for _, mods in effects.values() for m in mods if m[2] in rel} - rel
        if not more:
            break
        rel |= more

    def cat_of(t):
        return groups.get(types[t].get('groupID'))

    ships = {o['name']['en']: t for t, o in types.items() if o.get('published') and cat_of(t) == SHIP}
    modes = {}   # ship -> [defense mode, propulsion mode]
    for t, o in types.items():
        if o.get('groupID') != MODE_GROUP or t not in dogma:
            continue
        for i, end in enumerate(MODES):
            name = o['name']['en']
            if name.endswith(end) and name[:-len(end)] in ships:
                modes.setdefault(ships[name[:-len(end)]], [0, 0])[i] = t
    modes = {s: m for s, m in modes.items() if all(m)}
    kept_modes = {t for m in modes.values() for t in m}

    out_e, e_idx, out_t = [], {}, []
    for t in sorted(dogma):
        o = types.get(t)
        if not o or not (o.get('published') or t in kept_modes):
            continue
        cat, grp = cat_of(t), o.get('groupID')
        if cat not in (SHIP, MODULE, CHARGE, SKILL, IMPLANT, SUBSYSTEM):
            continue
        d = dogma[t]
        effs = []
        for de in d.get('dogmaEffects') or []:
            e = effects.get(de['effectID'])
            if e and any(m[2] in rel for m in e[1]):
                effs.append(de['effectID'])
        keep = (cat in (SHIP, IMPLANT) or effs or (cat == MODULE and grp in TURRET_GROUPS | {40, 62, 63}) or (cat == CHARGE and grp in CHARGE_GROUPS))
        if not keep:
            continue
        idx = []
        for eid in effs:
            if eid not in e_idx:
                cat_e, mods = effects[eid]
                e_idx[eid] = len(out_e)
                out_e.append([eid, cat_e, [list(m) for m in mods if m[2] in rel]])
            idx.append(e_idx[eid])
        flat = []
        own = list(d.get('dogmaAttributes') or [])
        # a hull's mass is a field of types.jsonl, not a dogma attribute (ESI lists it as one): without it the page has
        # no align time
        if cat == SHIP and o.get('mass') and all(x['attributeID'] != aid['mass'] for x in own):
            own.append({'attributeID': aid['mass'], 'value': o['mass']})
        for x in sorted(own, key=lambda x: x['attributeID']):
            if x['attributeID'] in rel:
                v = x['value']
                flat += [x['attributeID'], int(v) if float(v).is_integer() else round(v, 6)]
        out_t.append([t, grp, cat, idx, flat])

    made = {}   # abyssal type -> the types it is made from
    for o in jl(zf, 'dynamicItemAttributes.jsonl'):
        for m in o['inputOutputMapping']:
            made.setdefault(m['resultingType'], set()).update(m['applicableTypes'])
    out_x = []
    for t in sorted(made):
        src = sorted(s for s in made[t] if s in types and types[s].get('published') and types[s].get('marketGroupID'))
        by = lambda *g: [s for s in src if types[s].get('metaGroupID', 1) in g]
        plain = not by(TECH2)
        name = types[t]['name']
        row = [t, [name.get(l) or name['en'] for l in LANGS], by(TECH2) or by(1), by(FACTION, DEADSPACE) or by(STORYLINE), by(OFFICER)]
        if any(row[2:]):
            out_x.append(row + ([1] if plain else []))

    used = sorted({a for row in out_t for a in row[4][0::2]} | {a for e in out_e for m in e[2] for a in (m[2], m[3])} | {aid[n] for n in SEED})
    out_a = []
    for a in used:
        o = attrs.get(a, {})
        dv = o.get('defaultValue', 0) or 0
        out_a.append([a, 1 if o.get('stackable', True) else 0, int(dv) if float(dv).is_integer() else dv])
    sde = '%04d-%02d-%02d' % zf.getinfo('types.jsonl').date_time[:3]
    return {'v': 1, 'sde': sde, 'a': out_a, 'e': out_e, 't': out_t, 'm': [[s] + modes[s] for s in sorted(modes)], 'x': out_x}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('--sde', required=True, help='CCP static data, JSONL zip')
    p.add_argument('--out', default='data/tank.js')
    a = p.parse_args(argv)
    with zipfile.ZipFile(a.sde) as zf:
        data = build(zf)
    with open(a.out, 'w', encoding='utf-8') as f:
        f.write('window.WC_TANK=' + json.dumps(data, separators=(',', ':')) + ';\n')
    print(f"{a.out}: {len(data['t'])} types, {len(data['e'])} effects, {len(data['a'])} attributes, {len(data['x'])} abyssal", file=sys.stderr)


if __name__ == '__main__':
    main()
