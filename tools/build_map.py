#!/usr/bin/env python3
"""Build the data behind map.html (Cat's Eye), the 2D map of New Eden.

    python3 tools/build_map.py --sde SDE.zip [--killers CACHE_DIR] [--bundle]

Writes
  data/map.js       window.WC_MAP  — static: regions, constellations, systems, gates (from CCP's SDE)
  data/map_live.js  window.WC_LIVE — snapshot: sovereignty + hub ADM/timers, FW occupiers (ESI),
                    distinct killer characters over 7 and 90 days (tools/killers.py cache),
                    who fights alongside whom, the coalition list, default bookmarks
  dist/map/         with --bundle: index.html (page fragment for a claude.ai artifact, CSS/JS inline)
                    + map-static.json + map-live.json fetched by the page

Kept: the k-space reachable from Jita by stargates, plus Pochven (27 systems joined only by their
own gates; CCP's 2D map puts them above Exordium). No wormhole space, no closed Jove regions.
Zarzakh is kept on the map but routes avoid it.

Formats (indices refer to the arrays in WC_MAP):
  WC_MAP.r = [[regionId, ko, en, ru, ja]]
  WC_MAP.c = [[constellationId, ko, en, regionIdx, ru, ja]]
  WC_MAP.s = [[systemId, ko, en, x2d, y2d, X, Y, Z, trueSec, constellationIdx, npcStations, ru, ja]]
             (names as CCP's clients show them in Korean, English, Russian and Japanese)
             x2d/y2d: CCP's 2D map position / 1e15 (y grows north); X/Y/Z: 3D position in light years
  WC_MAP.g = [i, j, i, j, ...] stargate links between system indices (each pair once)
  WC_MAP.p = [[pochvenIdx, [candidateIdx...]]] — where a Pochven system's k-space wormhole (C729) may
             open, from the Pochven entry manual (WC_MAP.ps = 'manual'); if that is unreachable, estimated:
             old location = nearest k-space systems in 3D (Niarja→Madirmilire, Sakenta→Ikuchi, ...),
             area = within POCH_JUMPS gate jumps of them (WC_MAP.ps = 'estimate')
  WC_MAP.pc = [[systemIdx, chance]] — chance that a C729 is open there now (the manual's "1 or more")
  WC_LIVE.a = [[allianceId, name]]; WC_LIVE.an = kills per alliance (90 days, attacker side);
  WC_LIVE.co = [[allyIdx, allyIdx, shared kills, kills where one shot the other]] (who fights alongside whom);
  WC_LIVE.cl = data/coalitions.json (coalition names and core alliances; app/coal.js places the rest)
  WC_LIVE.sov = {systemId: [allianceIdx|-1, factionId|0, adm, vulnStartUTC, vulnEndUTC]}
  WC_LIVE.fw = {systemId: occupierFactionId}; WC_LIVE.f = {factionId: [ko, en, ru, ja]}
  WC_LIVE.fwx = {systemId: [occupier, owner, 0 uncontested|1 contested|2 vulnerable|3 captured, victory points % of threshold]}
  WC_LIVE.k / kc / kr / ka = {systemId / constellationId / regionId / allianceIdx: [killers7, killers90]}
  WC_LIVE.bm = [[systemId, colour, note]] default bookmarks (the page keeps the viewer's own list)
  WC_LIVE.camp = [[systemId, eventType, defenderAllianceIdx|-1, startUTC, defenderScore, attackersScore]]
  WC_LIVE.h = {systemId: [shipKills, podKills, npcKills, jumps]} — ESI's last hour; WC_LIVE.hAt = its time
  WC_LIVE.wh = {at, list: [[hub 'thera'|'turnur', exitSystemId|0, exitName, exitClass, size, expiresAt, type]]}
  data/items.js     window.WC_ITEMS — everything on the regional market, for the price tab (app/mkt.js):
                    {v, sde, g: [[marketGroupId, parentIdx|-1, ko, en, ru, ja]] (parents first),
                     t: [[typeId, groupIdx, m3, blueprint 0|1]], n: [English names, same order as t]}
  data/items_ko.js / _ru.js / _ja.js  WC_ITEMS_N.ko / .ru / .ja = [names in t's order, 0 = same as English]
  data/sysinfo.js   window.WC_SYS — what is in each system, for the system card (loaded when first needed):
                    {v, pt: [[planetTypeId, ko, en, ru, ja]], sv: [[serviceId, ko, en, ru, ja]] (shown services, in order),
                     op: [[ko, en, ru, ja, serviceMask over sv]], co: [[ko, en, ru, ja]] (station owners),
                     s: {systemId: [[ptIdx, count, ...], moons, belts, [[stationId, planet, moon|0, coIdx, opIdx, useOpName 0|1, refine %]]]}}
"""
import argparse
import re
import base64
import collections
import datetime as dt
import io
import json
import os
import shutil
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LY = 9.4607e15
ESI = 'https://esi.evetech.net/latest'

# Blocs estimated from 90 days of killmails (2026-08-30..11-27): alliances that share killmails
# often and rarely shoot each other. Not an official blue list — re-check before relying on it.
COALITIONS = ROOT / 'data' / 'coalitions.json'

# Default bookmarks: the four empires' trade hubs. The page keeps each viewer's own list.
BOOKMARKS = [
    ('Jita', '#4aa8ff', '칼다리 허브'),
    ('Amarr', '#f2c14e', '아마르 허브'),
    ('Dodixie', '#3ecf8e', '갈란테 허브'),
    ('Hek', '#ff6b6b', '민마타 허브'),
]
POCHVEN = 10000070
POCH_NEAR = 2      # nearest k-space systems taken as the old gate neighbours
POCH_JUMPS = 3     # C729 opens within 3 jumps of the pre-Pochven location (Pochven entry manual)
# Electus Matari's Pochven entry manual (2021): every k-space system that can hold a C729, the Pochven
# systems it can lead to and the chance one is open there. Used when reachable; else the estimate above.
POCH_URL = 'https://pochven.electusmatari.com/relevant_systems.json'
EVESCOUT = 'https://api.eve-scout.com/v2/public/signatures'


def jl(zf, name):
    with zf.open(name) as f:
        for line in io.TextIOWrapper(f, encoding='utf-8'):
            if line.strip():
                yield json.loads(line)


def get_json(url, data=None, with_time=False):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None,
                                 headers={'Content-Type': 'application/json', 'User-Agent': 'cats-eye/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        body = json.load(r)
        if with_time:
            lm = r.headers.get('Last-Modified')
            t = dt.datetime.strptime(lm, '%a, %d %b %Y %H:%M:%S GMT').strftime('%Y-%m-%dT%H:%M:%SZ') if lm else ''
            return body, t
        return body


# Korean names as players say them, where that differs from the Korean client (user, 2026-11-29).
KO_NAMES = {'Pochven': '포치벤', 'Turnur': '터너'}


def names4(n):
    en = n.get('en', '')
    return [KO_NAMES.get(en) or n.get('ko') or en, en, n.get('ru') or en, n.get('ja') or en]


def build_static(zf):
    systems = {o['_key']: o for o in jl(zf, 'mapSolarSystems.jsonl')}
    regions = {o['_key']: o for o in jl(zf, 'mapRegions.jsonl')}
    cons = {o['_key']: o for o in jl(zf, 'mapConstellations.jsonl')}
    adj = collections.defaultdict(set)
    for g in jl(zf, 'mapStargates.jsonl'):
        adj[g['solarSystemID']].add(g['destination']['solarSystemID'])
    stations = collections.Counter(o['solarSystemID'] for o in jl(zf, 'npcStations.jsonl'))
    jita = next(k for k, o in systems.items() if o['name']['en'] == 'Jita')
    seen = {jita}
    todo = [jita]
    while todo:
        u = todo.pop()
        for v in adj[u]:
            if v not in seen:
                seen.add(v)
                todo.append(v)
    kspace = set(seen)
    poch = [k for k, o in systems.items() if o['regionID'] == POCHVEN]
    seen |= set(poch)
    keep = sorted(seen)
    reg_ids = sorted({systems[i]['regionID'] for i in keep})
    con_ids = sorted({systems[i]['constellationID'] for i in keep})
    ri = {r: n for n, r in enumerate(reg_ids)}
    ci = {c: n for n, c in enumerate(con_ids)}
    si = {s: n for n, s in enumerate(keep)}
    out_s = []
    for i in keep:
        o = systems[i]
        p, p2 = o['position'], o['position2D']
        nm = names4(o['name'])
        out_s.append([i, nm[0], nm[1],
                      round(p2['x'] / 1e15, 1), round(p2['y'] / 1e15, 1),
                      round(p['x'] / LY, 3), round(p['y'] / LY, 3), round(p['z'] / LY, 3),
                      round(o['securityStatus'], 3), ci[o['constellationID']], stations.get(i, 0), nm[2], nm[3]])
    gates = []
    for i in keep:
        for j in adj[i]:
            if i < j and j in si:
                gates += [si[i], si[j]]
    # Pochven exits: old neighbours = nearest k-space systems in 3D; area = within POCH_JUMPS jumps of them
    def dist(a, b):
        p, q = systems[a]['position'], systems[b]['position']
        return ((p['x'] - q['x']) ** 2 + (p['y'] - q['y']) ** 2 + (p['z'] - q['z']) ** 2) ** 0.5 / LY
    kspace.discard(next((k for k, o in systems.items() if o['name']['en'] == 'Zarzakh'), None))
    out_p = []
    for pi in sorted(poch):
        near = sorted(kspace, key=lambda k: dist(pi, k))[:POCH_NEAR]
        area = {n: 1 for n in near}
        frontier = list(near)
        for depth in range(2, POCH_JUMPS + 1):
            nxt = []
            for u in frontier:
                for v in adj[u]:
                    if v in kspace and v not in area:
                        area[v] = depth
                        nxt.append(v)
            frontier = nxt
        out_p.append([si[pi], sorted(si[a] for a in area)])
    chance = {}
    for p, cands in out_p:
        for c in cands:
            chance[c] = 1 - (1 - chance.get(c, 0)) * (1 - 1 / len(cands))
    poch_src = 'estimate'
    try:
        manual = get_json(POCH_URL)
        cand = collections.defaultdict(list)
        chance = {}
        for key, v in manual.items():
            k = int(key)
            if k not in si:
                continue
            for p in v.get('destinations', []):
                if p in si:
                    cand[p].append(si[k])
            num, _, den = str(v.get('candidacy_chances', {}).get('1plus', '0')).partition('/')
            chance[si[k]] = int(num) / int(den or 1)
        if len(cand) == len(poch):
            out_p = [[si[p], sorted(cand[p])] for p in sorted(cand)]
            poch_src = 'manual'
    except Exception as e:  # keep the estimate
        print('Pochven manual not reachable:', e)
    return {
        'v': 2,
        'r': [[r] + names4(regions[r]['name']) for r in reg_ids],
        'c': [[c] + names4(cons[c]['name'])[:2] + [ri[cons[c]['regionID']]] + names4(cons[c]['name'])[2:] for c in con_ids],
        's': out_s,
        'g': gates,
        'p': out_p,
        'pc': [[k, round(c, 4)] for k, c in sorted(chance.items()) if c > 0],
        'ps': poch_src,
    }, systems, {o['_key']: names4(o['name']) for o in jl(zf, 'factions.jsonl')}


def build_live(static, systems, faction_ko, killer_cache):
    now = dt.datetime.now(dt.timezone.utc)
    sovmap = get_json(f'{ESI}/sovereignty/map/?datasource=tranquility')
    hubs = {h['solar_system_id']: h for h in get_json(f'{ESI}/sovereignty/structures/?datasource=tranquility')}
    fw = get_json(f'{ESI}/fw/systems/?datasource=tranquility')
    campaigns = get_json(f'{ESI}/sovereignty/campaigns/?datasource=tranquility')
    kills_h, kills_at = get_json(f'{ESI}/universe/system_kills/?datasource=tranquility', with_time=True)
    jumps_h, _ = get_json(f'{ESI}/universe/system_jumps/?datasource=tranquility', with_time=True)
    kept = {s[0] for s in static['s']}
    hour = {}
    for o in kills_h:
        if o['system_id'] in kept:
            hour[o['system_id']] = [o.get('ship_kills', 0), o.get('pod_kills', 0), o.get('npc_kills', 0), 0]
    for o in jumps_h:
        if o['system_id'] in kept:
            hour.setdefault(o['system_id'], [0, 0, 0, 0])[3] = o.get('ship_jumps', 0)
    ally_ids = sorted({o['alliance_id'] for o in sovmap if o.get('alliance_id') and o['system_id'] in kept}
                      | {c['defender_id'] for c in campaigns if c.get('defender_id')})

    k = kc = kr = ka_raw = {}
    co_raw = {'n': {}, 'p': []}
    meta_k = None
    if killer_cache:
        sys.path.insert(0, str(ROOT / 'tools'))
        import killers
        days = sorted(dt.date.fromisoformat(f[3:13]) for f in os.listdir(killer_cache) if f.endswith('.jsonl.gz'))
        last = days[-1]
        d7 = [d for d in days if d > last - dt.timedelta(days=7)]
        d90 = [d for d in days if d > last - dt.timedelta(days=90)]
        keys = {
            'k': lambda km, a: km[2] if km[2] in systems else None,
            'kc': lambda km, a: systems[km[2]]['constellationID'] if km[2] in systems else None,
            'kr': lambda km, a: systems[km[2]]['regionID'] if km[2] in systems else None,
            'ka': lambda km, a: a[2],
        }
        w7 = killers.summarize_many(killers.load(killer_cache, d7), keys)
        w90 = killers.summarize_many(killers.load(killer_cache, d90), keys)
        pack = lambda n: {b: [w7[n].get(b, (0, 0))[0], v[0]] for b, v in w90[n].items() if b is not None}
        k, kc, kr, ka_raw = pack('k'), pack('kc'), pack('kr'), pack('ka')
        meta_k = [str(d90[0]), str(last), str(d7[0])]
        co_raw = killers.coattack(killers.load(killer_cache, d90), min_pair=15, min_share=0.15)
        in_pairs = {x for p in co_raw['p'] for x in p[:2]}
        ally_ids = sorted(set(ally_ids) | {a for a, v in ka_raw.items() if v[1] >= 50} | in_pairs)

    names = {}
    for n in range(0, len(ally_ids), 900):
        for x in get_json(f'{ESI}/universe/names/?datasource=tranquility', ally_ids[n:n + 900]):
            names[x['id']] = x['name']
    alliances = [[a, names.get(a, str(a))] for a in ally_ids]
    ai = {a[0]: n for n, a in enumerate(alliances)}
    co = [[ai[a], ai[b], c, sh] for a, b, c, sh in co_raw['p'] if a in ai and b in ai]
    used = {x for p in co for x in p[:2]}
    an = [co_raw['n'].get(a[0], 0) if n in used else 0 for n, a in enumerate(alliances)]

    def minutes(iso):
        t = dt.datetime.fromisoformat(iso.replace('Z', '+00:00'))
        return t.hour * 60 + t.minute

    sov = {}
    for o in sovmap:
        s = o['system_id']
        if s not in kept or not (o.get('alliance_id') or o.get('faction_id')):
            continue
        h = hubs.get(s) or {}
        timed = h.get('vulnerable_start_time') and h.get('vulnerable_end_time')  # a fresh hub has no window yet
        sov[s] = [ai.get(o.get('alliance_id'), -1), o.get('faction_id') or 0,
                  h.get('vulnerability_occupancy_level') or 0,
                  minutes(h['vulnerable_start_time']) if timed else -1,
                  minutes(h['vulnerable_end_time']) if timed else -1]
    name_to_id = {s[2]: s[0] for s in static['s']}
    whs = []
    try:
        for w in get_json(EVESCOUT):
            if w.get('signature_type') != 'wormhole' or w.get('out_system_name') not in ('Thera', 'Turnur'):
                continue
            exit_id = w.get('in_system_id') if w.get('in_system_id') in kept else 0
            whs.append(['thera' if w['out_system_name'] == 'Thera' else 'turnur', exit_id, w.get('in_system_name', ''),
                        w.get('in_system_class') or '', w.get('max_ship_size') or 'medium', w.get('expires_at', ''),
                        w.get('wh_type') or ''])
    except Exception as e:  # the map still works without wormholes
        print('EVE-Scout failed:', e)
    used_factions = {v[1] for v in sov.values() if v[1]} | {o['occupier_faction_id'] for o in fw}
    return {
        'v': 1,
        'generated': now.strftime('%Y-%m-%dT%H:%MZ'),
        'kills': meta_k,
        'a': alliances,
        'an': an,
        'co': co,
        'cl': json.loads(COALITIONS.read_text(encoding='utf-8')),
        'f': {fid: faction_ko.get(fid) for fid in sorted(used_factions)},
        'sov': sov,
        'fw': {o['solar_system_id']: o['occupier_faction_id'] for o in fw if o['solar_system_id'] in kept},
        'fwx': {o['solar_system_id']: [o['occupier_faction_id'], o['owner_faction_id'],
                                       {'uncontested': 0, 'contested': 1, 'vulnerable': 2, 'captured': 3}.get(o.get('contested'), 0),
                                       round(100 * (o.get('victory_points') or 0) / o['victory_points_threshold'])
                                       if o.get('victory_points_threshold') else 0]
                for o in fw if o['solar_system_id'] in kept},
        'k': k, 'kc': kc, 'kr': kr,
        'ka': {ai[a]: v for a, v in ka_raw.items() if a in ai},
        'bm': [[name_to_id[n], color, note] for n, color, note in BOOKMARKS if n in name_to_id],
        'camp': [[c['solar_system_id'], c.get('event_type', ''), ai.get(c.get('defender_id'), -1), c.get('start_time', ''),
                  c.get('defender_score', 0), c.get('attackers_score', 0)] for c in campaigns if c['solar_system_id'] in kept],
        'h': {k: v for k, v in hour.items() if any(v)},
        'hAt': kills_at,
        'wh': {'at': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'list': whs},
    }


def build_items(zf):
    """Published types with a market group: what the in-game market lists. Names in four languages."""
    category = {g['_key']: g.get('categoryID') for g in jl(zf, 'groups.jsonl')}
    mgs = {m['_key']: m for m in jl(zf, 'marketGroups.jsonl')}
    types = [o for o in jl(zf, 'types.jsonl') if o.get('published') and o.get('marketGroupID') in mgs]
    used = set()
    for o in types:
        g = o['marketGroupID']
        while g is not None and g not in used:
            used.add(g)
            g = mgs[g].get('parentGroupID')
    kids = collections.defaultdict(list)
    for g in used:
        kids[mgs[g].get('parentGroupID')].append(g)
    order, queue = [], [None]
    while queue:                                   # parents before children, siblings by English name
        p = queue.pop(0)
        for g in sorted(kids.get(p, []), key=lambda g: mgs[g]['name'].get('en', '')):
            order.append(g)
            queue.append(g)
    gi = {g: k for k, g in enumerate(order)}
    groups = [[g, gi.get(mgs[g].get('parentGroupID'), -1)] + names4(mgs[g]['name']) for g in order]
    types.sort(key=lambda o: (gi[o['marketGroupID']], o['name'].get('en', '')))

    def m3(o):
        v = o.get('packagedVolume') or o.get('volume') or 0
        return float(f'{v:.4g}') if v else 0

    t = [[o['_key'], gi[o['marketGroupID']], m3(o), 1 if category.get(o['groupID']) == 9 else 0] for o in types]
    en = [o['name'].get('en', '') for o in types]
    other = {}
    for k, lang in ((0, 'ko'), (2, 'ru'), (3, 'ja')):
        col = []
        for o, e in zip(types, en):
            x = names4(o['name'])[k]
            col.append(0 if x == e else x)
        other[lang] = col
    sde = '%04d-%02d-%02d' % zf.getinfo('types.jsonl').date_time[:3]
    return {'v': 1, 'sde': sde, 'g': groups, 't': t, 'n': en}, other


# Station services worth showing, in this order (the rest, like Docking, Storage or News, are everywhere).
SERVICES = [13, 17, 10, 24, 5, 7, 14, 15, 21, 25, 27, 26]   # repair, fitting, cloning, jump clone, reprocessing,
                                                            # market, factory, laboratory, insurance, LP store,
                                                            # security office, navy offices


AGENT_DIVS = [24, 22, 23]   # mission agents shown per station: Security, Distribution, Mining (SDE npcCorporationDivisions)


def build_sysinfo(zf, system_ids):
    """Planets by type, moons, belts and NPC stations (owner, operation, services, mission agents) per kept system.

    A station row is [stationId, planet, moon, owner corp index, operation index, use operation name, refine %,
    security agents per level L1..L5 as a 5-digit string ('' if none), distribution levels | mining levels << 5].
    Only plain mission agents (agentTypeID 2 = BasicAgent) count: no storyline, epic arc, FW or event agents."""
    keep = set(system_ids)
    agents = collections.defaultdict(lambda: [[0] * 5, 0, 0])
    for o in jl(zf, 'npcCharacters.jsonl'):
        a = o.get('agent')
        if not a or a.get('agentTypeID') != 2 or a.get('divisionID') not in AGENT_DIVS:
            continue
        lv = a.get('level') or 0
        if not 1 <= lv <= 5:
            continue
        rec = agents[o.get('locationID')]
        if a['divisionID'] == 24:
            rec[0][lv - 1] += 1
        else:
            rec[1 if a['divisionID'] == 22 else 2] |= 1 << (lv - 1)
    divs = {o['_key']: o.get('name', {}) for o in jl(zf, 'npcCorporationDivisions.jsonl')}
    names = {o['_key']: o.get('name', {}) for o in jl(zf, 'types.jsonl') if o.get('groupID') == 7}   # group 7 = Planet
    planets = collections.defaultdict(lambda: [collections.Counter(), 0, 0])
    for o in jl(zf, 'mapPlanets.jsonl'):
        if o['solarSystemID'] not in keep:
            continue
        rec = planets[o['solarSystemID']]
        rec[0][o['typeID']] += 1
        rec[1] += len(o.get('moonIDs') or [])
        rec[2] += len(o.get('asteroidBeltIDs') or [])

    def short(n):   # "Planet (Temperate)" -> "Temperate"
        out = []
        for x in names4(n):
            m = re.search(r'[(（]([^)）]+)[)）]\s*$', x or '')
            out.append(m.group(1).strip() if m else x)
        return out

    pts = sorted({t for rec in planets.values() for t in rec[0]})
    pt_idx = {t: k for k, t in enumerate(pts)}
    services = {o['_key']: o['serviceName'] for o in jl(zf, 'stationServices.jsonl')}
    sv_bit = {sid: k for k, sid in enumerate(SERVICES)}
    ops_raw = {o['_key']: o for o in jl(zf, 'stationOperations.jsonl')}
    corps_raw = {o['_key']: o.get('name', {}) for o in jl(zf, 'npcCorporations.jsonl')}
    ops, op_idx, cos, co_idx = [], {}, [], {}
    stations = collections.defaultdict(list)
    for o in jl(zf, 'npcStations.jsonl'):
        sys_id = o['solarSystemID']
        if sys_id not in keep:
            continue
        op_id, co_id = o['operationID'], o['ownerID']
        if op_id not in op_idx:
            op = ops_raw.get(op_id, {})
            mask = 0
            for sid in op.get('services') or []:
                if sid in sv_bit:
                    mask |= 1 << sv_bit[sid]
            op_idx[op_id] = len(ops)
            ops.append(names4(op.get('operationName', {})) + [mask])
        if co_id not in co_idx:
            co_idx[co_id] = len(cos)
            cos.append(names4(corps_raw.get(co_id, {'en': str(co_id)})))
        refine = round((o.get('reprocessingEfficiency') or 0) * 100)
        ag = agents.get(o['_key'])
        sec = ''.join(str(min(9, n)) for n in ag[0]) if ag and any(ag[0]) else ''
        stations[sys_id].append([o['_key'], o.get('celestialIndex') or 0, o.get('orbitIndex') or 0, co_idx[co_id], op_idx[op_id],
                                 1 if o.get('useOperationName') else 0, refine, sec, (ag[1] | ag[2] << 5) if ag else 0])
    out = {}
    for sys_id in system_ids:
        rec = planets.get(sys_id)
        st = sorted(stations.get(sys_id, []), key=lambda x: (x[1], x[2]))
        if not rec and not st:
            continue
        pc = []
        if rec:
            for t, n in sorted(rec[0].items(), key=lambda x: pt_idx[x[0]]):
                pc += [pt_idx[t], n]
        out[str(sys_id)] = [pc, rec[1] if rec else 0, rec[2] if rec else 0, st]
    return {'v': 1, 'pt': [[t] + short(names.get(t, {'en': str(t)})) for t in pts],
            'sv': [[sid] + names4(services.get(sid, {'en': str(sid)})) for sid in SERVICES],
            'op': ops, 'co': cos, 'dv': [names4(divs.get(d, {'en': str(d)})) for d in AGENT_DIVS], 's': out}


def write_js(path, var, obj):
    path.write_text(f'window.{var}=' + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')


def bundle(static, live):
    """dist/map/: the page as an artifact fragment (no <html>/<head>/<body>), data beside it."""
    page = (ROOT / 'map.html').read_text(encoding='utf-8')
    body = page.split('<!-- body -->')[1].split('<!-- /body -->')[0]
    head = page.split('<!-- head -->')[1].split('<!-- /head -->')[0]
    css = (ROOT / 'app' / 'map.css').read_text(encoding='utf-8')
    js = '\n'.join((ROOT / 'app' / f).read_text(encoding='utf-8') for f in ('version.js', 'i18n.js', 'coal.js', 'draw.js', 'map.js'))
    out = ROOT / 'dist' / 'map'
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    mark = 'data:image/png;base64,' + base64.b64encode((ROOT / 'app' / 'mark.png').read_bytes()).decode()
    body = body.replace('src="app/mark.png"', f'src="{mark}"')
    (out / 'index.html').write_text(f'{head.strip()}\n<style>\n{css}</style>\n{body.strip()}\n<script>\n{js}</script>\n',
                                    encoding='utf-8')
    shutil.copyfile(ROOT / 'assets' / 'thumb.jpg', out / 'thumb.jpg')
    (out / 'map-static.json').write_text(json.dumps(static, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (out / 'map-live.json').write_text(json.dumps(live, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    info = ROOT / 'data' / 'sysinfo.js'
    if info.exists():   # window.WC_SYS={...}; -> plain JSON, fetched by the page when a system card opens
        text = info.read_text(encoding='utf-8')
        (out / 'sysinfo.json').write_text(text[text.index('=') + 1:].rstrip().rstrip(';'), encoding='utf-8')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sde', required=True, help="CCP SDE zip (JSONL), see tools/build_sde.py for the URL")
    ap.add_argument('--killers', help='tools/killers.py cache dir (7/90-day killer counts)')
    ap.add_argument('--bundle', action='store_true', help='also write dist/map/ for publishing')
    args = ap.parse_args()
    with zipfile.ZipFile(args.sde) as zf:
        static, systems, faction_ko = build_static(zf)
        items, item_names = build_items(zf)
        sysinfo = build_sysinfo(zf, [r[0] for r in static['s']])
    write_js(ROOT / 'data' / 'sysinfo.js', 'WC_SYS', sysinfo)
    print('system info', len(sysinfo['s']), 'systems,', sum(len(v[3]) for v in sysinfo['s'].values()), 'stations')
    write_js(ROOT / 'data' / 'items.js', 'WC_ITEMS', items)
    for lang, col in item_names.items():
        (ROOT / 'data' / f'items_{lang}.js').write_text(
            '(window.WC_ITEMS_N = window.WC_ITEMS_N || {}).' + lang + '=' +
            json.dumps(col, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    print('market items', len(items['t']), 'groups', len(items['g']), 'sde', items['sde'])
    live = build_live(static, systems, faction_ko, args.killers)
    write_js(ROOT / 'data' / 'map.js', 'WC_MAP', static)
    write_js(ROOT / 'data' / 'map_live.js', 'WC_LIVE', live)
    print('systems', len(static['s']), 'gates', len(static['g']) // 2, 'pochven', len(static['p']), 'sov', len(live['sov']),
          'alliances', len(live['a']), 'wormholes', len(live['wh']['list']), 'kills', live['kills'])
    if args.bundle:
        print('bundle', bundle(static, live))


if __name__ == '__main__':
    main()
