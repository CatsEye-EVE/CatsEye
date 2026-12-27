#!/usr/bin/env python3
"""Wormhole site guide for the wormhole reference (utility tab, app/whref.js), from a public Google sheet.

    python3 tools/build_whsites.py [--fetch] [--raw tools/whsites/raw] [--out data/whsites.js]

Source: "Wormhole Site Guide" (Google sheet), original guide by Rykki Atruin, modified by Karr, kept up to date by
Grubu Niminenson (EVE Online characters). The sheet is published at SHEET below. Each tab is kept as it came in
tools/whsites/raw/<tab>.csv (the raw data, all 17 tabs, the hidden calculation tabs included); --fetch downloads
them again first. Only what the sheet shows a player is turned into data/whsites.js:

WC_WHSITES {v, src: {url, at}, notes: {class: [text]},
            npc: {name: [size, scram, web, neut, rrep, sig, speed, orbit, velocity, dps, alpha, ehp]},
            sites: [{c, n, k, loot, ie, val, waves: [[label, [[qty, npc name, tag], ...], [scram, web, neut, rrep, dps, alpha, ehp]]],
                     res: [[name, units, m3, isk]], note}],
            caps: [{n, loot, npc: [qty, scram, web, neut, rrep, sig, speed, orbit, velocity, dps], hp: [[layer, hp, [em, exp, kin, therm]]], ehp: [min, max], kind}]}
  c: 1-6 wormhole class, 'gas' or 'ore';  k: anom, relic, data, gas, ore;  size: F frigate, C cruiser, B battleship, T tower
  loot: blue loot ISK of the whole site; ie: ISK per EHP; val: gas or ore value (ISK) at the sheet's prices
  tag: '' | trig (kill it to bring the next wave) | first (the first one killed brings it) | atk (attacking it brings it)
       | dta (C5/C6: the ship that brings the Decloaked Transmission Array) | opt (may not spawn)
Each wave keeps the sheet's own totals; they can differ a little from the NPC rows summed, which are rounded, and some
leave out an NPC tagged opt.
"""
import argparse
import csv
import io
import json
import os
import re
import sys
import urllib.request

SHEET = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSaCHnBRDw8Ki6nuamMzQv3InN978Zh7F6RcwlYdJHnlQkDrrdz5zrG3Of_8eoyxeqJimMHt9-7GjLn'
TABS = [('0', 'C1'), ('152271063', 'C2'), ('1157002677', 'C3'), ('2012494173', 'C4'), ('124062662', 'C5'), ('1314849064', 'C6'),
        ('141191379', 'Gas'), ('1259304327', 'Ore'), ('1813193533', 'Drifter'), ('1160985461', 'Avenger'),
        ('360740101', 'Calculations'), ('590981029', 'SleeperData'), ('345568467', 'MissileData'), ('421910724', 'MarketData'),
        ('16967167', 'GasOreData'), ('716251505', 'RefineData'), ('349639088', 'Update')]
KINDS = {'Anomaly': 'anom', 'Relic Signature': 'relic', 'Data Signature': 'data', 'Gas Signature': 'gas', 'Ore Signature': 'ore'}
TAGS = {'': '', 'Trigger': 'trig', '1st Death Trigger': 'first', 'Trigger on Attack': 'atk', 'DTA': 'dta', 'Opt': 'opt', 'Opt?': 'opt'}
WAVE = re.compile(r'^(Wave \d+|Defenders)$')


def num(s):
    s = (s or '').replace('$', '').replace(',', '').replace('%', '').replace('\u200e', '').strip()
    if s in ('', '-'):
        return 0
    try:
        v = float(s)
    except ValueError:
        return None
    return int(v) if v == int(v) else v


def fetch(raw):
    tabs = {}
    for gid, name in TABS:
        url = SHEET + '/pub?gid=' + gid + '&single=true&output=csv'
        with urllib.request.urlopen(url, timeout=60) as r:
            body = r.read()
        if not body.strip():
            raise SystemExit('empty tab ' + name)
        tabs[name] = body
    # A published sheet can return an error page with status 200. Check the entire set first.
    data = build(tabs)
    os.makedirs(raw, exist_ok=True)
    for name, body in tabs.items():
        with open(os.path.join(raw, name + '.csv'), 'wb') as f:
            f.write(body)
    return data


def rows_of(raw, name):
    if isinstance(raw, dict):
        f = io.StringIO(raw[name].decode('utf-8-sig'), newline='')
    else:
        f = open(os.path.join(raw, name + '.csv'), encoding='utf-8-sig', newline='')
    with f:
        return [r + [''] * (20 - len(r)) for r in csv.reader(f, strict=True)]


def npc_stats(r):
    # Qty, Sleeper, Class, Scram, Web, Neut, RRep, Sig, Speed, Distance, Velocity, DPS, Alpha, EHP  (columns 2..15)
    return [r[4].strip()] + [num(r[i]) for i in range(5, 16)]


def sites_of(raw, name, cls, npc, notes):
    rows, out, site, wave = rows_of(raw, name), [], None, None
    title = 'Class %d' % cls if isinstance(cls, int) else name + ' Signatures'
    if len(rows) < 2 or rows[1][1].strip() != title:
        raise SystemExit('invalid tab ' + name)
    for i, r in enumerate(rows):
        a = r[1].strip()
        nxt = rows[i + 1][1].strip() if i + 1 < len(rows) else ''
        if a and nxt in KINDS and not r[2].strip():          # a site's name, its kind on the next row
            site = {'c': cls, 'n': a, 'k': KINDS[nxt], 'loot': 0, 'ie': 0, 'waves': []}
            out.append(site)
            wave = None
            continue
        if site is None:
            note = r[3].strip()
            if note.startswith('\n') or note.startswith('DTA'):
                notes.setdefault(str(cls), []).append(' '.join(note.split()))
            continue
        if a in KINDS and r[17].strip() == 'Blue Loot':
            site['loot'] = num(r[18]) or 0
            continue
        if r[2].strip() == 'Qty' and r[17].strip() == 'ISK/EHP':
            site['ie'] = num(r[18]) or 0
            continue
        if WAVE.match(a):
            # the sheet's own totals for the wave: scram, web, neut, remote repair, DPS, alpha, EHP
            wave = [a, [], [num(r[i]) for i in (5, 6, 7, 8, 13, 14, 15)]]
            site['waves'].append(wave)
            continue
        if wave is not None and r[3].strip() and num(r[2]):
            tag = TAGS.get(a)
            if tag is None:
                raise SystemExit('%s row %d: unknown tag %r' % (name, i + 1, a))
            nm = r[3].strip()
            st = npc_stats(r)
            if nm in npc and npc[nm] != st:
                raise SystemExit('%s row %d: %s differs from an earlier row' % (name, i + 1, nm))
            npc[nm] = st
            wave[1].append([num(r[2]), nm, tag])
            if r[17].strip() in ('Gas Value', 'Ore Value'):
                site['val'] = num(r[18]) or 0
            if r[17].strip() == 'Note:' and r[18].strip():
                site['note'] = r[18].strip()
            continue
        if a in ('Gas', 'Ore'):
            site['res'] = []
            continue
        if 'res' in site and not a and r[3].strip() and r[4].strip() and r[17] == '':
            units, m3, isk = num(r[4]), num(r[5]), num(r[7])
            if units:
                site['res'].append([r[3].strip(), units, m3, isk])
    return out


def caps_of(raw, name, kind):
    rows, out, cur = rows_of(raw, name), [], None
    for r in rows:
        a = r[1].strip()
        if a and r[2].strip() and r[3].strip() in ('B',):       # Drifter Response Battleship,1,B,20,1,-200,,25000,3500,,40000,,400,1600
            cur = {'n': a, 'kind': kind, 'npc': [num(r[2]), num(r[4]), num(r[5]), num(r[6]), num(r[7]), num(r[8]), num(r[9]), num(r[11]), num(r[13]), num(r[14])],
                   'loot': 0, 'hp': [], 'ehp': [0, 0]}
            out.append(cur)
            continue
        if cur is None:
            continue
        if r[16].strip() == 'Blue Loot':
            cur['loot'] = num(r[17]) or 0
        if a in ('Shield', 'Armor', 'Structure'):
            cur['hp'].append([a.lower(), num(r[2]), [num(r[4]), num(r[5]), num(r[6]), num(r[7])]])
        if not a and r[8].strip() and r[10].strip() and not r[2].strip():
            cur['ehp'] = [num(r[8]), num(r[10])]
    # the loot cell sits on the row above the name in these tabs
    for r in rows:
        if r[16].strip() == 'Blue Loot':
            pass
    return out


def build(raw):
    first = rows_of(raw, 'C1')[0][0]
    m = re.search(r'Updated at: \w+ (\w+ \d+ \d{4})', first)
    at = ''
    if m:
        import datetime
        at = datetime.datetime.strptime(m.group(1), '%b %d %Y').strftime('%Y-%m-%d')
    npc, notes, sites = {}, {}, []
    for c in (1, 2, 3, 4, 5, 6, 'gas', 'ore'):
        name = 'C%d' % c if isinstance(c, int) else c.title()
        found = sites_of(raw, name, c, npc, notes)
        minimum = {'gas': 9, 'ore': 12}.get(c, 8)
        if len({s['n'] for s in found}) < minimum:
            raise SystemExit('incomplete tab ' + name)
        sites += found
    caps = caps_of(raw, 'Drifter', 'drifter') + caps_of(raw, 'Avenger', 'avenger')
    # blue loot of the capital escalation NPCs: the cell after "Blue Loot" on the header row above each one
    for name, kind in (('Drifter', 'drifter'), ('Avenger', 'avenger')):
        rows = rows_of(raw, name)
        title = 'Drifter Response Battleship' if kind == 'drifter' else 'Upgraded Avenger'
        if len(rows) < 2 or rows[1][1].strip() != title:
            raise SystemExit('invalid tab ' + name)
        loots = [num(r[17]) for r in rows if r[16].strip() == 'Blue Loot']
        mine = [x for x in caps if x['kind'] == kind]
        if len({x['n'] for x in mine}) < (2 if kind == 'drifter' else 1) or len(loots) != len(mine) or not all(loots):
            raise SystemExit('incomplete tab ' + name)
        for x, v in zip(mine, loots):
            x['loot'] = v or 0
    # These source tabs are archived too, though the guide reads the calculated results.
    for name, marker in {'Calculations': 'Turret Damage', 'SleeperData': 'Sleepless Patroller',
                         'MissileData': 'Phantasmata Missile', 'MarketData': 'Average Price',
                         'GasOreData': 'ISK/m3', 'RefineData': 'Refine Quantity', 'Update': 'Last Automatic Update'}.items():
        rows = rows_of(raw, name)
        if len(rows) < 3 or marker not in rows[0] or not any(rows[1]) or not any(rows[2]):
            raise SystemExit('invalid tab ' + name)
    for s in sites:
        if not s['waves'] or not all(w[1] for w in s['waves']):
            raise SystemExit('no sleepers read for ' + s['n'])
    return {'v': 1, 'src': {'url': SHEET + '/pubhtml', 'at': at}, 'notes': notes, 'npc': npc, 'sites': sites, 'caps': caps}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--fetch', action='store_true', help='download every tab again into --raw first')
    ap.add_argument('--raw', default='tools/whsites/raw')
    ap.add_argument('--out', default='data/whsites.js')
    a = ap.parse_args()
    d = fetch(a.raw) if a.fetch else build(a.raw)
    body = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    with open(a.out, 'w', encoding='utf-8') as f:
        f.write('/* Wormhole site guide from the public "Wormhole Site Guide" Google sheet (Rykki Atruin, Karr, Grubu Niminenson);\n'
                '   built by tools/build_whsites.py from tools/whsites/raw. */\nwindow.WC_WHSITES=' + body + ';\n')
    n = {}
    for s in d['sites']:
        n[s['c']] = n.get(s['c'], 0) + 1
    print('%s: %d sites %s, %d sleepers, %d capital escalations, %d bytes, sheet %s' %
          (a.out, len(d['sites']), n, len(d['npc']), len(d['caps']), len(body), d['src']['at']), file=sys.stderr)


if __name__ == '__main__':
    main()
