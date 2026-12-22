#!/usr/bin/env python3
# Add the mass/agility chain (built by tools/build_tank.py from the ESI mirror) to the committed data/tank.js.
# ESI effect modifiers carry no group or skill ids: the few filtered ones are filled here from the groups that
# hold their target attribute (see AI_HANDOFF.md 4.7.7). Unknown ones are left out.
import json, sys
GRP = {12275: 329, 12579: 329, 11417: 329, 5201: 329, 11390: 329, 11992: 329, 12926: 329, 8474: 329,
       4211: 957, 4212: 957, 4213: 957, 4214: 957, 3496: 300, 5482: 1730}
def load(p):
    s = open(p, encoding='utf-8').read(); return json.loads(s[s.index('=') + 1:s.rindex(';')])
R, O, N = load(sys.argv[1]), load(sys.argv[2]), load(sys.argv[3])
old_a = {r[0] for r in O['a']}
new_a = [r for r in N['a'] if r[0] not in old_a and r[0] not in {x[0] for x in R['a']}]
chain = {r[0] for r in new_a}
R['a'] = sorted(R['a'] + new_a)
ne = {e[0]: e for e in N['e']}
r_eidx = {e[0]: i for i, e in enumerate(R['e'])}
added_e = skipped = 0
def chain_mods(eid):
    global skipped
    out = []
    for m in ne[eid][2]:
        if m[2] not in chain: continue
        m = list(m)
        if m[1] in (2, 3, 4):
            if eid in GRP and m[1] == 2: m[5] = GRP[eid]
            else: skipped += 1; continue
        out.append(m)
    return out
chain_e = {eid for eid in ne if chain_mods(eid)}
skipped = 0
for eid in sorted(chain_e):
    mods = chain_mods(eid)
    if eid in r_eidx: R['e'][r_eidx[eid]][2] += mods
    else:
        r_eidx[eid] = len(R['e']); R['e'].append([eid, ne[eid][1], mods]); added_e += 1
rt = {r[0]: r for r in R['t']}
added_t = 0
for row in N['t']:
    tid = row[0]
    vals = [(row[4][i], row[4][i + 1]) for i in range(0, len(row[4]), 2) if row[4][i] in chain]
    effs = [N['e'][i][0] for i in row[3] if N['e'][i][0] in chain_e]
    if not vals and not effs: continue
    r = rt.get(tid)
    if r is None:
        r = [tid, row[1], row[2], [], []]; R['t'].append(r); rt[tid] = r; added_t += 1
    for eid in effs:
        if r_eidx[eid] not in r[3]: r[3].append(r_eidx[eid])
    pairs = [(r[4][i], r[4][i + 1]) for i in range(0, len(r[4]), 2)] + vals
    r[4] = [x for p in sorted(pairs) for x in p]
R['t'].sort(key=lambda r: r[0])
open(sys.argv[4], 'w', encoding='utf-8').write('window.WC_TANK=' + json.dumps(R, separators=(',', ':')) + ';\n')
print('attrs +%d, effects +%d (chain %d), types +%d, filtered modifiers left out %d' % (len(new_a), added_e, len(chain_e), added_t, skipped), file=sys.stderr)
