#!/usr/bin/env python3
"""Build the data behind map.html (Cat's Eye), the 2D map of New Eden.

    python3 tools/build_map.py --sde SDE.zip [--killers CACHE_DIR] [--bundle]

Writes
  data/map.js       window.WC_MAP  — static: regions, constellations, systems, gates (from CCP's SDE)
  data/map_live.js  window.WC_LIVE — snapshot: sovereignty + hub ADM/timers, FW occupiers (ESI),
                    distinct killer characters over 7 and 90 days (tools/killers.py cache),
                    alliance blocs (estimated), our pins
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
  WC_LIVE.a = [[allianceId, name, blocKey]]; WC_LIVE.b = {blocKey: [label, color]}
  WC_LIVE.sov = {systemId: [allianceIdx|-1, factionId|0, adm, vulnStartUTC, vulnEndUTC]}
  WC_LIVE.fw = {systemId: occupierFactionId}; WC_LIVE.f = {factionId: [ko, en, ru, ja]}
  WC_LIVE.k / kc / kr / ka = {systemId / constellationId / regionId / allianceIdx: [killers7, killers90]}
  WC_LIVE.bm = [[systemId, colour, note]] default bookmarks (the page keeps the viewer's own list)
  WC_LIVE.bn = {allianceName: blocKey} — the bloc lists, so app/live.js can rebuild WC_LIVE without Python
  WC_LIVE.camp = [[systemId, eventType, defenderAllianceIdx|-1, startUTC, defenderScore, attackersScore]]
  WC_LIVE.h = {systemId: [shipKills, podKills, npcKills, jumps]} — ESI's last hour; WC_LIVE.hAt = its time
  WC_LIVE.wh = {at, list: [[hub 'thera'|'turnur', exitSystemId|0, exitName, exitClass, size, expiresAt, type]]}
"""
import argparse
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
BLOCS = {
    'gsf': ['군스 쪽', '#e0b24a', ['Goonswarm Federation', 'SONS of BANE', 'Scumlords', 'Out of the Blue.',
                                   'Invidia Gloriae Comes', 'Fanatic Legion.', 'Sigma Grindset', 'Brave Collective']],
    'frat': ['FRT·북부', '#5f9bff', ['Fraternity.', 'Blades of Grass', 'Northern Coalition.', 'Pandemic Legion',
                                    'Banderlogs Alliance', 'Solyaris Chtonium', 'Synergy of Steel',
                                    'Test Alliance Please Ignore']],
    'init': ['Init', '#e46a6a', ['The Initiative.', 'Hashashin Cartel', 'Escalate.']],
    'drac': ['드라카리스', '#c97be0', ['Dracarys.', 'Vanguard.', 'Paws n Claws Collective']],
    'cva': ['CVA (프로비)', '#59c9b0', ['Curatores Veritatis Alliance', 'The Curatores Veritatis Auxiliary',
                                       'Star Fleet Union', 'Outsmarted', 'Kinetic Diplomacy', 'Absolute Will',
                                       'Reeloaded.']],
    'womp': ['WOMP 쪽', '#f08a3c', ['Weapons Of Mass Production.', 'Wreckflix and chill',
                                   'Ministry of Inappropriate Footwork', 'OnlyFleets.']],
    'wings': ['윙스·촹스', '#ef7fb0', ['Wings Freedom.', 'ChuangShi Federation']],
    'ru': ['러시아 쪽', '#9fd65a', ['HOLD MY PROBS', 'STAKAN UNIVERSE', 'Legion of xXDEATHXx', 'Sportmodel']],
    'siege': ['Siege Green.', '#1f9d55', ['Siege Green.', 'Siberian Squads']],
}
INDIE = ['독립', '#d9dde8']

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


def names4(n):
    en = n.get('en', '')
    return [n.get('ko') or en, en, n.get('ru') or en, n.get('ja') or en]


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
        ally_ids = sorted(set(ally_ids) | {a for a, v in ka_raw.items() if v[1] >= 50})

    names = {}
    for n in range(0, len(ally_ids), 900):
        for x in get_json(f'{ESI}/universe/names/?datasource=tranquility', ally_ids[n:n + 900]):
            names[x['id']] = x['name']
    bloc_of = {nm: key for key, (_, _, members) in BLOCS.items() for nm in members}
    alliances = [[a, names.get(a, str(a)), bloc_of.get(names.get(a), 'indie')] for a in ally_ids]
    ai = {a[0]: n for n, a in enumerate(alliances)}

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
    blocs = {key: [label, color] for key, (label, color, _) in BLOCS.items()}
    blocs['indie'] = INDIE
    used_factions = {v[1] for v in sov.values() if v[1]} | {o['occupier_faction_id'] for o in fw}
    return {
        'v': 1,
        'generated': now.strftime('%Y-%m-%dT%H:%MZ'),
        'kills': meta_k,
        'a': alliances,
        'b': blocs,
        'f': {fid: faction_ko.get(fid) for fid in sorted(used_factions)},
        'sov': sov,
        'fw': {o['solar_system_id']: o['occupier_faction_id'] for o in fw if o['solar_system_id'] in kept},
        'k': k, 'kc': kc, 'kr': kr,
        'ka': {ai[a]: v for a, v in ka_raw.items() if a in ai},
        'bm': [[name_to_id[n], color, note] for n, color, note in BOOKMARKS if n in name_to_id],
        'bn': bloc_of,
        'camp': [[c['solar_system_id'], c.get('event_type', ''), ai.get(c.get('defender_id'), -1), c.get('start_time', ''),
                  c.get('defender_score', 0), c.get('attackers_score', 0)] for c in campaigns if c['solar_system_id'] in kept],
        'h': {k: v for k, v in hour.items() if any(v)},
        'hAt': kills_at,
        'wh': {'at': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'list': whs},
    }


def write_js(path, var, obj):
    path.write_text(f'window.{var}=' + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')


def bundle(static, live):
    """dist/map/: the page as an artifact fragment (no <html>/<head>/<body>), data beside it."""
    page = (ROOT / 'map.html').read_text(encoding='utf-8')
    body = page.split('<!-- body -->')[1].split('<!-- /body -->')[0]
    head = page.split('<!-- head -->')[1].split('<!-- /head -->')[0]
    css = (ROOT / 'app' / 'map.css').read_text(encoding='utf-8')
    js = (ROOT / 'app' / 'i18n.js').read_text(encoding='utf-8') + '\n' + (ROOT / 'app' / 'map.js').read_text(encoding='utf-8')
    out = ROOT / 'dist' / 'map'
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    (out / 'index.html').write_text(f'{head.strip()}\n<style>\n{css}</style>\n{body.strip()}\n<script>\n{js}</script>\n',
                                    encoding='utf-8')
    (out / 'map-static.json').write_text(json.dumps(static, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (out / 'map-live.json').write_text(json.dumps(live, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sde', required=True, help="CCP SDE zip (JSONL), see tools/build_sde.py for the URL")
    ap.add_argument('--killers', help='tools/killers.py cache dir (7/90-day killer counts)')
    ap.add_argument('--bundle', action='store_true', help='also write dist/map/ for publishing')
    args = ap.parse_args()
    with zipfile.ZipFile(args.sde) as zf:
        static, systems, faction_ko = build_static(zf)
    live = build_live(static, systems, faction_ko, args.killers)
    write_js(ROOT / 'data' / 'map.js', 'WC_MAP', static)
    write_js(ROOT / 'data' / 'map_live.js', 'WC_LIVE', live)
    print('systems', len(static['s']), 'gates', len(static['g']) // 2, 'pochven', len(static['p']), 'sov', len(live['sov']),
          'alliances', len(live['a']), 'wormholes', len(live['wh']['list']), 'kills', live['kills'])
    if args.bundle:
        print('bundle', bundle(static, live))


if __name__ == '__main__':
    main()
