"""Build the data behind map.html (Cat's Eye).

    python3 tools/build_map.py --sde SDE.zip [--killers CACHE_DIR] [--bundle]

Output
  data/map.js       WC_MAP, static: regions, constellations, systems, gates (CCP SDE)
  data/map_live.js  WC_LIVE, snapshot: sovereignty and hub ADM/timers, FW (ESI), distinct killers over 7 and
                    90 days (tools/killers.py cache), co-attacks, coalition list, default bookmarks
  data/et-hours.json  28 days of system activity by EVE hour (with --killers)
  data/items.js     WC_ITEMS, every market item for the price tab; data/items_<lang>.js hold the other languages' names
  data/sysinfo.js   WC_SYS, planets, moons, belts and NPC stations for the system card
  data/gates.js     WC_GATES, stargates of low/null systems for gate camps: {v, u: metres per unit, g: [id step,
                    destination systemId - 30000000, x, y, z (in u), ...]} flat, ids ascending (first step = the id)
  data/ships.js     WC_SHIPS, published ships and capsules for killmail rows: {v, sde, g: [[groupId, names]],
                    t: [[typeId, group index, names]]}, a type name equal to the English one is 0
  data/entities.js  WC_ENTITIES, the NPCs a d-scan can show: {v, sde, g: [[groupId, names]], t: [type id step, group index, ...]}
                    flat, ids ascending (first step = the id); a group name equal to the English one is 0. No type names
                    (1 MB): a scan brings its own, a link gets them from ESI
  data/wh.js        WC_WH, wormhole space for the chain tab: {v, sde, s: [[systemId - 31000000, name or names,
                    class, effect index or -1, static codes]], e: [[effect typeId, names]], w: [[code, target class, lifetime h,
                    total mass, jump mass, mass regeneration (kg), typeId]]}, lifetime to the half hour; class 1-6 C1-C6, 7 high, 8 low, 9 null,
                    12 Thera, 13 C13, 14-18 Drifter systems, 25 Pochven, -1 Drifter wormholes into k-space; K162 has
                    no numbers. Statics come from anoik.is (tools/wh_statics.py) and are kept from the previous data/wh.js
                    x: per effect, [[label index, [percent for C1..C6]]], xl: the labels (effect beacons, SDE dogma)
  dist/map/        with --bundle: the claude.ai artifact (index.html with CSS/JS inline, map-static.json,
                    map-live.json, sysinfo.json)

Scope: k-space reachable from Jita by gates, plus Pochven (above Exordium on CCP's 2D map). No J-space, no
closed Jove regions. Zarzakh is drawn but never routed through.

Names are one per LANGS entry, [ko, en, ru, ja, de, es, fr] ("names", lang_names()), unless a row says otherwise; a missing translation
is the English name.

WC_MAP
  r   [[regionId, names]]
  c   [[constellationId, ko, en, regionIdx, ru, ja, de, es, fr]]
  s   [[systemId, ko, en, x2d, y2d, X, Y, Z, trueSec, constellationIdx, npcStations, ru, ja, de, es, fr]]
      x2d/y2d: 2D map position / 1e15 (y north); X/Y/Z: 3D position in light years
  g   [i, j, ...] stargate pairs (system indices, each once)
  p   [[pochvenIdx, [candidateIdx, ...]]] C729 candidates per Pochven system; ps = 'manual' (Electus Matari
      entry manual) or 'estimate' (nearest k-space systems in 3D, POCH_JUMPS around them)
  pc  [[systemIdx, chance]] chance that a C729 is open there now
  lt  [typeId] Lancer Dreadnought hulls

WC_LIVE
  a   [[allianceId, name]];  an: kills per alliance (90 days);  co: [[i, j, shared kills, kills on each other]]
  cl  data/coalitions.json with core alliances matched to the verite.space coalition map (tools/coal_verite.py)
  sov {systemId: [allianceIdx|-1, factionId|0, adm, vulnStartUTC, vulnEndUTC]}
  dev {systemId: [military, industry, strategic (0-5), claimed since YYYY-MM-DD, alliance capital 0|1]}
  fw  {systemId: occupier};  fwx: {systemId: [occupier, owner, 0 uncontested|1 contested|2 vulnerable|3 captured, VP %,
       VP in 0.01 %]};  fwAt: time of that ESI snapshot (it changes every 30 min)
  fws {at, f: {factionId: [systems, pilots, kills yesterday, kills last week, VP yesterday, VP last week]}} (ESI, daily)
  fwlb {at, c: [[corporationId, name, enlisted factionId|0]], ky / kw / vy / vw: [[cIdx, amount]]} top 10 corporations
       by kills / victory points, yesterday / last week (ESI, daily)
  ins {at, list: [[campaignId, pirateFactionId, state 0 active|1 pirates won|2 anti-pirates won|3 no winner|-1,
       start, end|'', origin systemId (pirate FOB), corruption threshold, suppression threshold,
       [[systemId, corruption %, corruption stage, suppression %, suppression stage], ...]]]} (CCP Frontlines)
  f   {factionId: names}
  k / kc / kr / ka  {systemId / constellationId / regionId / allianceIdx: [killers7, killers90]}
  lz  {systemId: [killmails with a Lancer, Lancer attacking, Lancer lost, last day]} over lzd = [first day, last day]
  cb  {systemId: [CRAB beacons lost 7 days, 90 days, last day, owner allianceId|0, owner corporationId]} (CONCORD
       Rogue Analysis Beacon killmails; owner = the corporation that lost the most there in 90 days)
  bm  [[systemId, colour, note]] default bookmarks
  camp [[systemId, eventType, defenderIdx|-1, startUTC, defenderScore, attackersScore]]
  h   {systemId: [shipKills, podKills, npcKills, jumps]} last hour (ESI), hAt: its time
  wh  {at, list: [[hub 'thera'|'turnur', exitSystemId|0, exitName, exitClass, size, expiresAt, type,
       signature in the exit system, signature in Thera/Turnur]]}

WC_ITEMS  {v, sde, g: [[marketGroupId, parentIdx|-1, names]] (parents first),
           t: [[typeId, groupIdx, m3, blueprint 0|1]], n: [English names in t order]}
          WC_ITEMS_N.<lang> for every LANGS entry but en: names in t order, 0 = same as English

WC_SYS    {v, pt: [[planetTypeId, names]], sv: [[serviceId, names]], op: [[names, serviceMask]],
           co: [[names, faIdx|-1, LP store 0|1, corporationId]], fa: [[factionId, names]],
           dv: [names] (agent divisions),
           s: {systemId: [[ptIdx, count, ...], moons, belts, [station rows]]}}
          station row: [stationId, planet, moon|0, coIdx, opIdx, useOpName 0|1, refine %, security agents per
          level as 5 digits ('' if none), distribution levels | mining levels << 5,
          agents as flat [coIdx, division 0|1|2 (dv order), level, count, ...] ([] if none)]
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
sys.path.insert(0, str(ROOT / 'tools'))
from killers import read_url  # noqa: E402
import coal_verite  # noqa: E402

LY = 9.4607e15
ESI = 'https://esi.evetech.net'
# ESI answers as it did on this date; move it forward only after reading https://esi.evetech.net/meta/changelog
ESI_Q = '?compatibility_date=2026-11-19'
# per-system development indices; the route needs this compatibility date or later

# blocs estimated from 90 days of co-attacks (2026-08-30..11-27), not an official blue list
COALITIONS = ROOT / 'data' / 'coalitions.json'
CRAB = 60244   # CONCORD Rogue Analysis Beacon

# Default bookmarks: the four empires' trade hubs. The page keeps each viewer's own list.
BOOKMARKS = [
    ('Jita', '#4aa8ff', '칼다리 허브'),
    ('Amarr', '#f2c14e', '아마르 허브'),
    ('Dodixie', '#3ecf8e', '갈란테 허브'),
    ('Hek', '#ff6b6b', '민마타 허브'),
]
POCHVEN = 10000070
POCH_NEAR = 2      # nearest k-space systems = old gate neighbours
POCH_JUMPS = 3     # C729 opens within 3 jumps of the old location
# Electus Matari Pochven entry manual (2021): C729 candidates and odds per k-space system; fallback is the estimate
POCH_URL = 'https://pochven.electusmatari.com/relevant_systems.json'
EVESCOUT = 'https://api.eve-scout.com/v2/public/signatures'
# pirate insurgencies, the data behind CCP's Frontlines pages
INSURGENCY = 'https://www.eveonline.com/api/warzone/insurgency'
INS_STATE = {'ACTIVE': 0, 'PIRATE_VICTORY': 1, 'ANTI_PIRATE_VICTORY': 2, 'NO_WINNER': 3}


def jl(zf, name):
    with zf.open(name) as f:
        for line in io.TextIOWrapper(f, encoding='utf-8'):
            if line.strip():
                yield json.loads(line)


def get_json(url, data=None, with_time=False):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None,
                                 headers={'Content-Type': 'application/json', 'User-Agent': 'cats-eye/1.0'})
    raw, headers = read_url(req, 60)
    body = json.loads(raw)
    if with_time:
        lm = headers.get('Last-Modified')
        t = dt.datetime.strptime(lm, '%a, %d %b %Y %H:%M:%S GMT').strftime('%Y-%m-%dT%H:%M:%SZ') if lm else ''
        return body, t
    return body


# player spellings that differ from the Korean client
KO_NAMES = {'Pochven': '포치벤', 'Turnur': '터너'}


LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr']   # name columns, in this order in every row


def lang_names(n):
    """one name per LANGS entry; a missing translation falls back to English"""
    en = n.get('en', '')
    out = [n.get(lang) or en for lang in LANGS]
    out[0] = KO_NAMES.get(en) or out[0]
    return out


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
        nm = lang_names(o['name'])
        out_s.append([i, nm[0], nm[1],
                      round(p2['x'] / 1e15, 1), round(p2['y'] / 1e15, 1),
                      round(p['x'] / LY, 3), round(p['y'] / LY, 3), round(p['z'] / LY, 3),
                      round(o['securityStatus'], 3), ci[o['constellationID']], stations.get(i, 0)] + nm[2:])
    gates = []
    for i in keep:
        for j in adj[i]:
            if i < j and j in si:
                gates += [si[i], si[j]]
    # Pochven exits: nearest k-space systems in 3D, then POCH_JUMPS around them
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
        manual_chance = {}
        for key, v in manual.items():
            k = int(key)
            if k not in si:
                continue
            if not v.get('destinations'):
                continue
            for p in v['destinations']:
                cand[p].append(si[k])
            num, sep, den = str(v['candidacy_chances']['1plus']).partition('/')
            prob = int(num) / (int(den) if sep else 1)
            if not 0 < prob <= 1:
                raise ValueError('invalid Pochven probability')
            manual_chance[si[k]] = prob
        if set(cand) == set(poch):
            chance = manual_chance
            out_p = [[si[p], sorted(cand[p])] for p in sorted(cand)]
            poch_src = 'manual'
    except Exception as e:  # keep the estimate
        print('Pochven manual not reachable:', e)
    return {
        'v': 2,
        'r': [[r] + lang_names(regions[r]['name']) for r in reg_ids],
        'c': [[c] + lang_names(cons[c]['name'])[:2] + [ri[cons[c]['regionID']]] + lang_names(cons[c]['name'])[2:] for c in con_ids],
        's': out_s,
        'g': gates,
        'p': out_p,
        'pc': [[k, round(c, 4)] for k, c in sorted(chance.items()) if c > 0],
        'ps': poch_src,
        'lt': sorted(o['_key'] for o in jl(zf, 'types.jsonl') if o.get('groupID') == LANCER_GROUP and o.get('published')),
    }, systems, {o['_key']: lang_names(o['name']) for o in jl(zf, 'factions.jsonl')}


LANCER_GROUP = 4594   # Lancer Dreadnought (SDE groups)


def fw_stats():
    """/fw/stats per faction: [systems, pilots, kills yesterday, kills last week, VP yesterday, VP last week]"""
    body, at = get_json(f'{ESI}/fw/stats{ESI_Q}', with_time=True)
    f = {}
    for o in body:
        k, v = o.get('kills') or {}, o.get('victory_points') or {}
        f[o['faction_id']] = [o.get('systems_controlled', 0), o.get('pilots', 0), k.get('yesterday', 0), k.get('last_week', 0),
                              v.get('yesterday', 0), v.get('last_week', 0)]
    return {'at': at, 'f': f}


def fw_board():
    """top 10 corporations by kills and victory points, yesterday and last week, with names and enlisted factions"""
    body, at = get_json(f'{ESI}/fw/leaderboards/corporations{ESI_Q}', with_time=True)
    vp = body.get('victory_points') or {}
    lists = {'ky': body['kills'].get('yesterday') or [], 'kw': body['kills'].get('last_week') or [],
             'vy': vp.get('yesterday') or [], 'vw': vp.get('last_week') or []}
    ids = sorted({x['corporation_id'] for v in lists.values() for x in v if x.get('corporation_id')})
    corps = []
    for cid in ids:
        try:
            c = get_json(f'{ESI}/corporations/{cid}{ESI_Q}')
            corps.append([cid, c.get('name') or str(cid), c.get('enlisted_faction_id') or c.get('faction_id') or 0])
        except Exception:
            corps.append([cid, str(cid), 0])
    ci = {c[0]: n for n, c in enumerate(corps)}
    out = {'at': at, 'c': corps}
    for k, v in lists.items():
        out[k] = [[ci[x['corporation_id']], x.get('amount', 0)] for x in v if x.get('corporation_id') in ci][:10]
    return out


def insurgencies(now):
    """pirate insurgency campaigns, format in the module notes (WC_LIVE ins)"""
    def iso(s):
        s = str(s or '')
        return s[:19] + 'Z' if re.match(r'^\d{4}-\d\d-\d\dT\d\d:\d\d', s) else ''
    body = get_json(INSURGENCY)
    out = []
    for c in body if isinstance(body, list) else []:
        if not isinstance(c, dict) or not isinstance(c.get('insurgencies'), list):
            continue
        rows = []
        for x in c['insurgencies']:
            sid = int(((x or {}).get('solarSystem') or {}).get('id') or 0)
            if sid:
                rows.append([sid, round(float(x.get('corruptionPercentage') or 0), 1), int(x.get('corruptionState') or 0),
                             round(float(x.get('suppressionPercentage') or 0), 1), int(x.get('suppressionState') or 0)])
        out.append([int(c.get('campaignId') or 0), int(c.get('pirateFactionId') or 0), INS_STATE.get(c.get('state'), -1),
                    iso(c.get('startDateTime')), iso(c.get('endDateTime')), int((c.get('originSolarSystem') or {}).get('id') or 0),
                    int(c.get('corruptionThresHold') or 0), int(c.get('suppressionThresHold') or 0), rows])
    return {'at': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'list': out}


def build_live(static, systems, faction_ko, killer_cache, verite=True):
    now = dt.datetime.now(dt.timezone.utc)
    # claim per system: {alliance: {alliance_id, claimed_since, sovereignty_hub: {id, vulnerability_window},
    # is_capital_system, development: {activity_defense_multiplier, military_level, ...}}} | {faction: {faction_id}}
    claims_response, sov_at = get_json(f'{ESI}/sovereignty/systems{ESI_Q}', with_time=True)
    claims = claims_response['solar_systems']
    fw, fw_at = get_json(f'{ESI}/fw/systems{ESI_Q}', with_time=True)
    campaigns, camp_at = get_json(f'{ESI}/sovereignty/campaigns{ESI_Q}', with_time=True)
    try:   # the map works without incursions
        incursions, inc_at = get_json(f'{ESI}/incursions{ESI_Q}', with_time=True)
    except Exception as e:
        print('incursions:', e)
        incursions, inc_at = None, ''
    kills_h, kills_at = get_json(f'{ESI}/universe/system_kills{ESI_Q}', with_time=True)
    jumps_h, jumps_at = get_json(f'{ESI}/universe/system_jumps{ESI_Q}', with_time=True)
    kept = {s[0] for s in static['s']}
    if killer_cache:
        try:
            import build_hours
            from last_data import site
            build_hours.build(ROOT, killer_cache, kept, (kills_h, kills_at), (jumps_h, jumps_at),
                              CRAB, dt.datetime.now(dt.timezone.utc), site())
        except Exception as e:  # a missing archive must not stop the rest of the map
            print('::warning::ET activity refresh failed:', repr(e)[:200])
    hour = {}
    for o in kills_h:
        if o['system_id'] in kept:
            hour[o['system_id']] = [o.get('ship_kills', 0), o.get('pod_kills', 0), o.get('npc_kills', 0), 0]
    for o in jumps_h:
        if o['system_id'] in kept:
            hour.setdefault(o['system_id'], [0, 0, 0, 0])[3] = o.get('ship_jumps', 0)
    ally_ids = sorted({o['claim']['alliance']['alliance_id'] for o in claims
                       if (o.get('claim') or {}).get('alliance') and o['solar_system_id'] in kept}
                      | {c['defender_id'] for c in campaigns if c.get('defender_id')})

    k = kc = kr = ka_raw = {}
    co_raw = {'n': {}, 'p': []}
    meta_k = None
    lz, meta_lz = {}, None
    cb = {}
    if killer_cache:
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
        # killmails with a Lancer Dreadnought on either side, last 30 days: [all, attacking, lost, last day]
        lancers = set(static.get('lt') or [])
        d30 = [d for d in days if d > last - dt.timedelta(days=30)]
        for km in killers.load(killer_cache, d30) if lancers else []:
            att, vic = any(x[3] in lancers for x in km[4]), km[3][3] in lancers
            if (att or vic) and km[2] in systems:
                r = lz.setdefault(km[2], [0, 0, 0, ''])
                r[0] += 1; r[1] += att; r[2] += vic; r[3] = max(r[3], km[1][:10])
        meta_lz = [str(d30[0]), str(last)] if lancers else None
        # CRAB beacons: the owner usually destroys its beacon when the run ends, so a beacon killmail marks a run
        own = {}
        for km in killers.load(killer_cache, d90):
            if km[3][3] == CRAB and km[2] in systems:
                r = cb.setdefault(km[2], [0, 0, '', 0, 0])
                r[1] += 1; r[0] += km[1][:10] >= str(d7[0]); r[2] = max(r[2], km[1][:10])
                o = own.setdefault(km[2], {})
                key = (km[3][2] or 0, km[3][1] or 0)
                o[key] = o.get(key, 0) + 1
        for sid, o in own.items():
            cb[sid][3], cb[sid][4] = max(o, key=o.get)
        co_raw = killers.coattack(killers.load(killer_cache, d90), min_pair=15, min_share=0.15)
        in_pairs = {x for p in co_raw['p'] for x in p[:2]}
        ally_ids = sorted(set(ally_ids) | {a for a, v in ka_raw.items() if v[1] >= 50} | in_pairs)

    names = {}
    for n in range(0, len(ally_ids), 900):
        for x in get_json(f'{ESI}/universe/names{ESI_Q}', ally_ids[n:n + 900]):
            names[x['id']] = x['name']
    alliances = [[a, names.get(a, str(a))] for a in ally_ids]
    ai = {a[0]: n for n, a in enumerate(alliances)}
    co = [[ai[a], ai[b], c, sh] for a, b, c, sh in co_raw['p'] if a in ai and b in ai]
    used = {x for p in co for x in p[:2]}
    an = [co_raw['n'].get(a[0], 0) if n in used else 0 for n, a in enumerate(alliances)]

    def minutes(iso):
        t = dt.datetime.fromisoformat(iso.replace('Z', '+00:00'))
        return t.hour * 60 + t.minute

    sov, dev = {}, {}
    for o in claims:
        s, c = o.get('solar_system_id'), o.get('claim') or {}
        al, fa = c.get('alliance'), c.get('faction')
        if s not in kept or not (al or fa):
            continue
        al = al or {}
        hub, d = al.get('sovereignty_hub') or {}, al.get('development') or {}
        w = hub.get('vulnerability_window') or {}
        timed = w.get('start') and w.get('end')  # a fresh hub has no window yet
        sov[s] = [ai.get(al.get('alliance_id'), -1), (fa or {}).get('faction_id') or 0,
                  d.get('activity_defense_multiplier') or 0 if hub else 0,
                  minutes(w['start']) if timed else -1,
                  minutes(w['end']) if timed else -1]
        if d:
            dev[s] = [d.get('military_level', 0), d.get('industrial_level', 0), d.get('strategic_level', 0),
                      (al.get('claimed_since') or '')[:10], 1 if al.get('is_capital_system') else 0]
    name_to_id = {s[2]: s[0] for s in static['s']}
    whs = []
    try:
        for w in get_json(EVESCOUT):
            if w.get('signature_type') != 'wormhole' or w.get('out_system_name') not in ('Thera', 'Turnur'):
                continue
            exit_id = w.get('in_system_id') if w.get('in_system_id') in kept else 0
            whs.append(['thera' if w['out_system_name'] == 'Thera' else 'turnur', exit_id, w.get('in_system_name', ''),
                        w.get('in_system_class') or '', w.get('max_ship_size') or 'medium', w.get('expires_at', ''),
                        w.get('wh_type') or '', w.get('in_signature') or '', w.get('out_signature') or ''])
    except Exception as e:  # the map still works without wormholes
        print('EVE-Scout failed:', e)
    extra = {}
    for key, fn in (('fws', fw_stats), ('fwlb', fw_board), ('ins', lambda: insurgencies(now))):
        try:
            extra[key] = fn()
        except Exception as e:  # the FW mode still works without these
            print(key, 'failed:', e)
    used_factions = ({v[1] for v in sov.values() if v[1]} | {o['occupier_faction_id'] for o in fw}
                     | {c[1] for c in (extra.get('ins') or {}).get('list', []) if c[1]})
    cl = json.loads(COALITIONS.read_text(encoding='utf-8'))
    if verite:   # core alliances follow the day's verite.space coalition map; the list file stays the base
        held = {o['solar_system_id']: names[a] for o in claims
                for a in [((o.get('claim') or {}).get('alliance') or {}).get('alliance_id')]
                if a in names and o['solar_system_id'] in systems}
        pos = {s: (systems[s]['position']['x'] / LY, systems[s]['position']['z'] / LY) for s in held}
        cl, notes = coal_verite.run(cl, held, pos, now.strftime('%Y-%m-%d %H:%M'))
        print('coalitions:', '; '.join(notes) or 'list matches the verite map')
    return {
        'v': 1,
        'generated': now.strftime('%Y-%m-%dT%H:%MZ'),
        'kills': meta_k,
        'a': alliances,
        'an': an,
        'co': co,
        'cl': cl,
        'f': {fid: faction_ko.get(fid) for fid in sorted(used_factions)},
        'sov': sov, 'sovAt': sov_at, 'campAt': camp_at,
        'dev': dev,
        'fw': {o['solar_system_id']: o['occupier_faction_id'] for o in fw if o['solar_system_id'] in kept},
        'fwx': {o['solar_system_id']: [o['occupier_faction_id'], o['owner_faction_id'],
                                       {'uncontested': 0, 'contested': 1, 'vulnerable': 2, 'captured': 3}.get(o.get('contested'), 0),
                                       round(100 * (o.get('victory_points') or 0) / o['victory_points_threshold'])
                                       if o.get('victory_points_threshold') else 0,
                                       round(10000 * (o.get('victory_points') or 0) / o['victory_points_threshold'])
                                       if o.get('victory_points_threshold') else 0]
                for o in fw if o['solar_system_id'] in kept},
        'fwAt': fw_at,
        'fws': extra.get('fws'),
        'fwlb': extra.get('fwlb'),
        'ins': extra.get('ins'),
        'k': k, 'kc': kc, 'kr': kr,
        'lz': lz, 'lzd': meta_lz,
        'cb': cb,
        'ka': {ai[a]: v for a, v in ka_raw.items() if a in ai},
        'bm': [[name_to_id[n], color, note] for n, color, note in BOOKMARKS if n in name_to_id],
        'camp': [[c['solar_system_id'], c.get('event_type', ''), ai.get(c.get('defender_id'), -1), c.get('start_time', ''),
                  c.get('defender_score', 0), c.get('attackers_score', 0)] for c in campaigns if c['solar_system_id'] in kept],
        'h': {k: v for k, v in hour.items() if any(v)},
        'hAt': kills_at, 'jumpAt': jumps_at,
        'wh': {'at': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'list': whs},
        'inc': None if incursions is None else {
            'at': inc_at or now.strftime('%Y-%m-%dT%H:%M:%SZ'),
            'list': [[c['staging_solar_system_id'], [i for i in c.get('infested_solar_systems') or [] if i in kept], c.get('state', ''),
                      round(float(c.get('influence') or 0), 3), 1 if c.get('has_boss') else 0, c.get('faction_id') or 0,
                      c.get('constellation_id') or 0] for c in incursions if c.get('staging_solar_system_id') in kept]},
    }


def build_items(zf):
    """Published types with a market group (what the in-game market lists), names in four languages."""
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
    groups = [[g, gi.get(mgs[g].get('parentGroupID'), -1)] + lang_names(mgs[g]['name']) for g in order]
    types.sort(key=lambda o: (gi[o['marketGroupID']], o['name'].get('en', '')))

    def m3(o):
        v = o.get('packagedVolume') or o.get('volume') or 0
        return float(f'{v:.4g}') if v else 0

    t = [[o['_key'], gi[o['marketGroupID']], m3(o), 1 if category.get(o['groupID']) == 9 else 0] for o in types]
    en = [o['name'].get('en', '') for o in types]
    other = {}
    for k, lang in ((k, lang) for k, lang in enumerate(LANGS) if lang != 'en'):
        col = []
        for o, e in zip(types, en):
            x = lang_names(o['name'])[k]
            col.append(0 if x == e else x)
        other[lang] = col
    sde = '%04d-%02d-%02d' % zf.getinfo('types.jsonl').date_time[:3]
    return {'v': 1, 'sde': sde, 'g': groups, 't': t, 'n': en}, other


# station services shown, in order (docking, storage and the like are everywhere)
SERVICES = [13, 17, 10, 24, 5, 7, 14, 15, 21, 25, 27, 26]   # repair, fitting, cloning, jump clone, reprocessing,
                                                            # market, factory, laboratory, insurance, LP store,
                                                            # security office, navy offices


AGENT_DIVS = [24, 22, 23]   # Security, Distribution, Mining
KO_DIVS = {24: '시큐리티'}   # the client says 보안; players say 시큐리티


def build_sysinfo(zf, system_ids):
    """WC_SYS for the kept systems (row format in the module docstring).

    Agents: agentTypeID 2 (BasicAgent) only; storyline, epic arc, FW and event agents are left out."""
    keep = set(system_ids)
    agents = collections.defaultdict(lambda: [[0] * 5, 0, 0])
    detail = collections.defaultdict(collections.Counter)   # stationId -> (corpId, division, level) -> agents
    for o in jl(zf, 'npcCharacters.jsonl'):
        a = o.get('agent')
        if not a or a.get('agentTypeID') != 2 or a.get('divisionID') not in AGENT_DIVS:
            continue
        lv = a.get('level') or 0
        if not 1 <= lv <= 5:
            continue
        rec = agents[o.get('locationID')]
        detail[o.get('locationID')][(o.get('corporationID'), AGENT_DIVS.index(a['divisionID']), lv)] += 1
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
        for x in lang_names(n):
            m = re.search(r'[(（]([^)）]+)[)）]\s*$', x or '')
            out.append(m.group(1).strip() if m else x)
        return out

    pts = sorted({t for rec in planets.values() for t in rec[0]})
    pt_idx = {t: k for k, t in enumerate(pts)}
    services = {o['_key']: o['serviceName'] for o in jl(zf, 'stationServices.jsonl')}
    sv_bit = {sid: k for k, sid in enumerate(SERVICES)}
    ops_raw = {o['_key']: o for o in jl(zf, 'stationOperations.jsonl')}
    corps_full = {o['_key']: o for o in jl(zf, 'npcCorporations.jsonl')}
    factions_raw = {o['_key']: o.get('name', {}) for o in jl(zf, 'factions.jsonl')}
    ops, op_idx, cos, co_idx, fas, fa_idx = [], {}, [], {}, [], {}

    def corp(co_id):
        if co_id not in co_idx:
            c = corps_full.get(co_id, {})
            fid = c.get('factionID')
            if fid and fid not in fa_idx:
                fa_idx[fid] = len(fas)
                fas.append([fid] + lang_names(factions_raw.get(fid, {'en': str(fid)})))
            co_idx[co_id] = len(cos)
            cos.append(lang_names(c.get('name', {'en': str(co_id)})) + [fa_idx[fid] if fid else -1, 1 if c.get('lpOfferTables') else 0, co_id])
        return co_idx[co_id]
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
            ops.append(lang_names(op.get('operationName', {})) + [mask])
        owner = corp(co_id)
        refine = round((o.get('reprocessingEfficiency') or 0) * 100)
        ag = agents.get(o['_key'])
        sec = ''.join(str(min(9, n)) for n in ag[0]) if ag and any(ag[0]) else ''
        flat = []
        for (c, dv, lv), n in sorted(detail.get(o['_key'], {}).items(), key=lambda x: (x[0][1], x[0][2], x[0][0] or 0)):
            flat += [corp(c), dv, lv, n]
        stations[sys_id].append([o['_key'], o.get('celestialIndex') or 0, o.get('orbitIndex') or 0, owner, op_idx[op_id],
                                 1 if o.get('useOperationName') else 0, refine, sec, (ag[1] | ag[2] << 5) if ag else 0, flat])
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
            'sv': [[sid] + lang_names(services.get(sid, {'en': str(sid)})) for sid in SERVICES],
            'op': ops, 'co': cos, 'fa': fas, 'dv': [[KO_DIVS.get(d, n[0])] + n[1:] for d, n in ((d, lang_names(divs.get(d, {'en': str(d)}))) for d in AGENT_DIVS)], 's': out}


def build_gates(zf, static):
    pochven = {static['s'][p[0]][0] for p in static['p']}
    keep = {r[0] for r in static['s'] if r[8] < 0.5 and r[0] not in pochven}
    rows = sorted((g['_key'], g['destination']['solarSystemID'], g['position']) for g in jl(zf, 'mapStargates.jsonl')
                  if g['solarSystemID'] in keep)
    flat, prev = [], 0
    for key, dest, p in rows:
        flat += [key - prev, dest - 30000000, round(p['x'] / 1e4), round(p['y'] / 1e4), round(p['z'] / 1e4)]
        prev = key
    return {'v': 1, 'u': 10000, 'g': flat}


META_TAGS = (2, 3, 4, 5, 6, 14, 15)   # Tech II, Storyline, Faction, Officer, Deadspace, Tech III, Abyssal


def build_ships(zf):
    """Published ships and capsules (category 6) for killmail rows, names in LANGS order.
    g: [[groupId, names...]]; t: [[typeId, group index, names...]], a name equal to the English one is 0;
    m: {metaGroupId: [typeIds]} for the hulls the game marks in a corner of their icon (Tech II, Storyline,
    Faction, Officer, Deadspace, Tech III), so a Drake, a Drake Navy Issue and a Nighthawk tell apart."""
    groups = {g['_key']: g for g in jl(zf, 'groups.jsonl') if g.get('categoryID') == 6}
    types = sorted((o for o in jl(zf, 'types.jsonl') if o.get('published') and o.get('groupID') in groups),
                   key=lambda o: o['_key'])
    used = sorted({o['groupID'] for o in types}, key=lambda g: groups[g]['name'].get('en', ''))
    gi = {g: k for k, g in enumerate(used)}
    en_k = LANGS.index('en')
    meta = {}
    for o in types:
        if o.get('metaGroupID') in META_TAGS:
            meta.setdefault(str(o['metaGroupID']), []).append(o['_key'])

    def row(names):
        return [x if k == en_k or x != names[en_k] else 0 for k, x in enumerate(names)]

    return {'v': 1, 'sde': '%04d-%02d-%02d' % zf.getinfo('types.jsonl').date_time[:3],
            'g': [[g] + lang_names(groups[g]['name']) for g in used],
            't': [[o['_key'], gi[o['groupID']]] + row(lang_names(o['name'])) for o in types],
            'm': meta}


ENTITY_CATEGORY = 11
# groups of that category which are no ship or drone: wrecks and cans, buildings, guns, capture points and effects
ENTITY_THINGS = re.compile(r'Billboard|Capture Point|Control Point|Container|Structure|Sentry|Belongings|Precursor Cache'
                           r'|Temporary Cloud|Infrastructure Hub|Large Collidable|Irregular - Unidentified')


def build_entities(zf):
    """NPC ships and drones (category 11, hardly any of them published) for the d-scan page."""
    groups = {g['_key']: lang_names(g['name']) for g in jl(zf, 'groups.jsonl') if g.get('categoryID') == ENTITY_CATEGORY}
    en_k = LANGS.index('en')
    groups = {k: n for k, n in groups.items() if not ENTITY_THINGS.search(n[en_k])}
    types = sorted((o['_key'], o['groupID']) for o in jl(zf, 'types.jsonl') if o.get('groupID') in groups)
    used = sorted({g for _, g in types})
    gi = {g: k for k, g in enumerate(used)}
    flat, last = [], 0
    for t, g in types:
        flat += [t - last, gi[g]]
        last = t
    return {'v': 1, 'sde': '%04d-%02d-%02d' % zf.getinfo('types.jsonl').date_time[:3],
            'g': [[g] + [x if k == en_k or x != groups[g][en_k] else 0 for k, x in enumerate(groups[g])] for g in used],
            't': flat}


WH_GROUP = 988   # Wormhole
WH_ATTR = {1381: 'cls', 1382: 'life', 1383: 'mass', 1384: 'regen', 1385: 'jump'}


BEACON_GROUP = 920   # Effect Beacon: "Class N <effect> Effects" carries the system effect of a class
# client strings for the rows that join four resistances, and for an attribute without a display name
FX_LABELS = {
    'armor': {'ko': '장갑 피해 저항력', 'en': 'Armor Damage Resistance', 'ru': 'Сопротивляемость брони', 'ja': 'アーマーダメージレジスタンス',
              'de': 'Schadensresistenz von Panzerungen', 'es': 'Resistencia a daños en el blindaje', 'fr': 'Résistance aux dégâts du blindage'},
    'shield': {'ko': '실드 저항력', 'en': 'Shield Resistance', 'ru': 'Сопротивление щитов', 'ja': 'シールドレジスタンス',
               'de': 'Schildresistenz', 'es': 'Resistencia de escudo', 'fr': 'Résistance des boucliers'},
    1840: {'ko': '에너지 전송 총량', 'en': 'Energy Transfer Amount', 'ru': 'Объём переданной энергии', 'ja': 'エネルギー転送量',
           'de': 'Energietransfermenge', 'es': 'Cantidad de transferencia energética', 'fr': "Quantité d'énergie transférée"},
}
FX_JOIN = {1465: 'armor', 1466: 'armor', 1467: 'armor', 1468: 'armor', 1489: 'shield', 1490: 'shield', 1491: 'shield', 1492: 'shield'}


def build_fx(zf, eff_ids, eff_names):
    """per system effect, its attribute changes for classes 1-6 in percent: resistance bonuses raise the
    resonance, so they show as a loss of resistance"""
    key = lambda n: re.sub(r'[^a-z]', '', n.lower().replace('star', ''))
    star = {key(eff_names[e][1]): e for e in eff_ids if e in eff_names}
    beacons = {}
    for t in jl(zf, 'types.jsonl'):
        m = re.fullmatch(r'Class ([1-6]) (.+) Effects', t['name'].get('en', '')) if t.get('groupID') == BEACON_GROUP else None
        if m and key(m.group(2)) in star:
            beacons[t['_key']] = (star[key(m.group(2))], int(m.group(1)))
    attrs = {a['_key']: a for a in jl(zf, 'dogmaAttributes.jsonl')}
    table = {}   # effect -> row key -> [label, [c1..c6]]
    for d in jl(zf, 'typeDogma.jsonl'):
        if d['_key'] not in beacons:
            continue
        eff, cls = beacons[d['_key']]
        for x in sorted(d.get('dogmaAttributes', []), key=lambda x: x['attributeID']):
            aid, v = x['attributeID'], x['value']
            a = attrs.get(aid, {})
            rk = FX_JOIN.get(aid, aid)
            label = FX_LABELS.get(rk) or (a.get('displayName') if isinstance(a.get('displayName'), dict) else None)
            if not label:
                continue
            pct = -v if a.get('unitID') in (105, 124) else (v - 1) * 100
            row = table.setdefault(eff, {}).setdefault(rk, [lang_names(label), [None] * 6])
            row[1][cls - 1] = int(round(pct))
    labels, out = [], []
    for e in eff_ids:
        rows = []
        for rk, (names, vals) in table.get(e, {}).items():
            if names not in labels:
                labels.append(names)
            rows.append([labels.index(names), vals])
        out.append(rows)
    return out, labels


def build_wh(zf):
    """J-space systems with their class and system effect, and the wormhole types (SDE dogma)"""
    regions = {r['_key']: r.get('wormholeClassID') for r in jl(zf, 'mapRegions.jsonl')}
    cons = {c['_key']: c.get('wormholeClassID') for c in jl(zf, 'mapConstellations.jsonl')}
    effects = {}
    for x in jl(zf, 'mapSecondarySuns.jsonl'):
        effects[x['solarSystemID']] = x['typeID']
    systems = []
    for s in jl(zf, 'mapSolarSystems.jsonl'):
        if not 31000000 <= s['_key'] < 32000000:
            continue
        cls = s.get('wormholeClassID') or cons.get(s['constellationID']) or regions.get(s['regionID']) or 0
        names = lang_names(s['name'])
        systems.append([s['_key'], names, cls, effects.get(s['_key'], 0)])
    eff_ids = sorted({x[3] for x in systems if x[3]})
    dogma = {}
    for d in jl(zf, 'typeDogma.jsonl'):
        a = {x['attributeID']: x['value'] for x in d.get('dogmaAttributes', []) if x['attributeID'] in WH_ATTR}
        if a:
            dogma[d['_key']] = a
    eff_names, holes = {}, {}
    for t in jl(zf, 'types.jsonl'):
        if t['_key'] in eff_ids:
            eff_names[t['_key']] = lang_names(t['name'])
        if t.get('groupID') != WH_GROUP:
            continue
        m = re.fullmatch(r'Wormhole ([A-Z]\d{3})', t['name'].get('en', ''))
        if not m or m.group(1) in holes:
            continue
        a = dogma.get(t['_key'], {})
        num = lambda k, f=1: int(round(a[k] / f)) if k in a else None
        # lifetime in hours to the half hour (frigate holes live 4.5 h; round() alone made that 4)
        life = round(a[1382] / 30) / 2 if 1382 in a else None
        life = int(life) if life is not None and life == int(life) else life
        holes[m.group(1)] = [m.group(1), num(1381), life, num(1383), num(1385), num(1384), t['_key']]
    eidx = {e: i for i, e in enumerate(eff_ids)}
    rows = []
    for sid, names, cls, eff in sorted(systems):
        name = names[1] if len(set(names)) == 1 else names
        rows.append([sid - 31000000, name, cls, eidx.get(eff, -1)])
    sde = '%04d-%02d-%02d' % zf.getinfo('types.jsonl').date_time[:3]
    fx, fl = build_fx(zf, eff_ids, eff_names)
    return {'v': 1, 'sde': sde, 's': rows, 'e': [[e] + eff_names.get(e, [str(e)] * len(LANGS)) for e in eff_ids],
            'w': [holes[k] for k in sorted(holes)], 'x': fx, 'xl': fl}


def write_js(path, var, obj):
    path.write_text(f'window.{var}=' + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')


# the artifact has no font files beside it; Google Fonts is the stylesheet host artifacts allow
GOOGLE_FONTS = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700'
                '&family=IBM+Plex+Sans+KR:wght@400;500;600;700'
                '&family=Saira+Semi+Condensed:wght@400;500;600;700&display=swap">\n')


def bundle(static, live):
    """dist/map/: the page as an artifact fragment (no <html>/<head>/<body>), data beside it."""
    page = (ROOT / 'map.html').read_text(encoding='utf-8')
    body = page.split('<!-- body -->')[1].split('<!-- /body -->')[0]
    head = page.split('<!-- head -->')[1].split('<!-- /head -->')[0] + GOOGLE_FONTS
    css = (ROOT / 'app' / 'map.css').read_text(encoding='utf-8')
    js = '\n'.join((ROOT / 'app' / f).read_text(encoding='utf-8') for f in ('version.js', 'net.js', 'theme.js', 'i18n.js', 'coal.js', 'draw.js', 'pvplog.js', 'route.js', 'map.js'))
    out = ROOT / 'dist' / 'map'
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    mark = 'data:image/png;base64,' + base64.b64encode((ROOT / 'app' / 'mark.png').read_bytes()).decode()
    body = body.replace('src="app/mark.png"', f'src="{mark}"')
    face = 'data:image/webp;base64,' + base64.b64encode((ROOT / 'app' / 'enso.webp').read_bytes()).decode()
    body = body.replace('src="app/enso.webp"', f'src="{face}"')
    (out / 'index.html').write_text(f'{head.strip()}\n<style>\n{css}</style>\n{body.strip()}\n<script>\n{js}</script>\n',
                                    encoding='utf-8')
    shutil.copyfile(ROOT / 'assets' / 'thumb.jpg', out / 'thumb.jpg')
    (out / 'map-static.json').write_text(json.dumps(static, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (out / 'map-live.json').write_text(json.dumps(live, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    info = ROOT / 'data' / 'sysinfo.js'
    if info.exists():   # plain JSON copy for the artifact
        text = info.read_text(encoding='utf-8')
        (out / 'sysinfo.json').write_text(text[text.index('=') + 1:].rstrip().rstrip(';'), encoding='utf-8')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sde', required=True, help="CCP SDE zip (JSONL), see tools/build_sde.py for the URL")
    ap.add_argument('--killers', help='tools/killers.py cache dir (7/90-day killer counts)')
    ap.add_argument('--bundle', action='store_true', help='also write dist/map/ for publishing')
    ap.add_argument('--no-verite', action='store_true', help='keep data/coalitions.json as it is (no verite.space map)')
    ap.add_argument('--publish-coalitions', action='store_true',
                    help='write the matched list to data/coalitions.json for the apps (site build only)')
    args = ap.parse_args()
    with zipfile.ZipFile(args.sde) as zf:
        import build_factory
        build_factory.write(ROOT, zf, jl)
        static, systems, faction_ko = build_static(zf)
        items, item_names = build_items(zf)
        ships = build_ships(zf)
        entities = build_entities(zf)
        sysinfo = build_sysinfo(zf, [r[0] for r in static['s']])
        gates = build_gates(zf, static)
        wh = build_wh(zf)
    write_js(ROOT / 'data' / 'ships.js', 'WC_SHIPS', ships)
    print('ships', len(ships['t']), 'groups', len(ships['g']))
    write_js(ROOT / 'data' / 'entities.js', 'WC_ENTITIES', entities)
    print('entities', len(entities['t']) // 2, 'groups', len(entities['g']))
    write_js(ROOT / 'data' / 'sysinfo.js', 'WC_SYS', sysinfo)
    write_js(ROOT / 'data' / 'gates.js', 'WC_GATES', gates)
    try:
        old = {r[0]: r[4] for r in json.loads((ROOT / 'data' / 'wh.js').read_text(encoding='utf-8').split('=', 1)[1].rstrip().rstrip(';'))['s'] if len(r) > 4}
    except (OSError, ValueError, KeyError, IndexError):
        old = {}
    for r in wh['s']:
        r.append(old.get(r[0], []))
    write_js(ROOT / 'data' / 'wh.js', 'WC_WH', wh)
    print('wormhole space', len(wh['s']), 'systems,', len(wh['w']), 'wormhole types')
    print('stargates (low/null)', len(gates['g']) // 5)
    print('system info', len(sysinfo['s']), 'systems,', sum(len(v[3]) for v in sysinfo['s'].values()), 'stations')
    write_js(ROOT / 'data' / 'items.js', 'WC_ITEMS', items)
    for lang, col in item_names.items():
        (ROOT / 'data' / f'items_{lang}.js').write_text(
            '(window.WC_ITEMS_N = window.WC_ITEMS_N || {}).' + lang + '=' +
            json.dumps(col, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    print('market items', len(items['t']), 'groups', len(items['g']), 'sde', items['sde'])
    live = build_live(static, systems, faction_ko, args.killers, verite=not args.no_verite)
    write_js(ROOT / 'data' / 'map.js', 'WC_MAP', static)
    write_js(ROOT / 'data' / 'map_live.js', 'WC_LIVE', live)
    if args.publish_coalitions:
        pub = coal_verite.publish(json.loads(COALITIONS.read_text(encoding='utf-8')), live['cl'])
        if pub:
            COALITIONS.write_text(json.dumps(pub, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print('coalition list:', 'written for the apps' if pub else 'unchanged')
    print('systems', len(static['s']), 'gates', len(static['g']) // 2, 'pochven', len(static['p']), 'sov', len(live['sov']),
          'alliances', len(live['a']), 'wormholes', len(live['wh']['list']), 'kills', live['kills'])
    if args.bundle:
        print('bundle', bundle(static, live))


if __name__ == '__main__':
    main()
