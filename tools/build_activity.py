#!/usr/bin/env python3
"""Activity board (app/activity.js): ships lost in each sector and in the space of the four empires, and the goods traded
in the regions of the four trade hubs, each now against its average of a year.

    python3 tools/build_activity.py [--out data] [--live https://catseye-eve.github.io/CatsEye/data/]

Index: losses of the last 7 days / the losses the same weekdays had on average over 365 days x 100. Weekdays matter:
wormholes have 1.7 times as many losses on Sundays as on Wednesdays.

Empires: the losses of their regions (EMPIRES, from mapRegions of CCP's static data; the Khanid Kingdom and the Ammatar
Mandate count for Amarr, Exordium for none). Hubs: m3 of everything that changed hands in the hub's region, structures
included. Volume moves less from one odd trade than ISK does: over the year to 2026-12-21 the 7 days of The Forge were
between 88 and 115 in m3 and between 85 and 125 in ISK, those of Sinq Laison 84 to 140 and 73 to 231.

Sources
- https://data.everef.net/killmails/YYYY/killmails-YYYY-MM-DD.tar.bz2: every public killmail of a day (~2.5 MB). Late
  reports are added to it for days, so a day is read again when it is 2, 3 and 7 days old: four files a day in all,
  whatever the number of builds.
- https://data.everef.net/market-history/YYYY/market-history-YYYY-MM-DD.csv.bz2: every item traded in every region
  (~0.6 MB a day). The file of a day fills up during the next one; it is taken once it has WHOLE_ROWS of the usual rows
  and read again at 2 and 3 days.
- CCP's Monthly Economic Report (kill_dump.csv and mining_history_by_security_band.csv, through range requests as in
  build_heat.py), read once when a new month is out.

Files
- activity-days.json: losses per day of 372 days, by sector and region, and the trade of the hubs. The build starts from the copy that is live on
  the site and the one in the repository, whichever has read a day later, so nothing has to be kept elsewhere. Days
  missing from both are read again, FILL at a time. The app never loads it.
- activity.json: the board and the line over the map.
- activity-year.json: the chart of a year, the regions and the monthly report; loaded with the detail page.
A source that does not answer leaves its last numbers with their date.
"""
import argparse
import bz2
import csv
import datetime as dt
import io
import json
import os
import re
import sys
import tarfile
import urllib.error
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from killers import day_url, read_url  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LIVE = 'https://catseye-eve.github.io/CatsEye/data/'
UA = 'CatsEye-activity/1.0'
SECTORS = ('high', 'low', 'null', 'wh', 'pochven')
EMPIRES = {
    'caldari': (10000002, 10000016, 10000033, 10000069),                       # The Forge, Lonetrek, The Citadel, Black Rise
    'amarr': (10000043, 10000020, 10000036, 10000038, 10000052, 10000054, 10000065, 10000067,
              10000049, 10000001),                                             # Domain ... Genesis; Khanid, Derelik
    'gallente': (10000032, 10000037, 10000044, 10000048, 10000064, 10000068),  # Sinq Laison ... Verge Vendor
    'minmatar': (10000030, 10000042, 10000028),                                # Heimatar, Metropolis, Molden Heath
}
HUBS = {'jita': 10000002, 'amarr': 10000043, 'dodixie': 10000032, 'rens': 10000030}
TRADE = 'https://data.everef.net/market-history/{y}/market-history-{d}.csv.bz2'
BASE, WEEK, KEEP = 365, 7, 372
REREAD = (1, 2, 3, 7)   # a day is read again at these ages, in days
FILL = 12               # days read in one build, at most
FROM_HOUR = 6           # yesterday is not asked for earlier than this (UTC)
TRADE_REREAD, TRADE_HOUR = (1, 2, 3), 13
WHOLE_ROWS = 0.85       # share of the usual rows a day of trade must have
WHOLE = 0.5             # a new day with less than this share of the usual losses is not complete yet
LEAST = 20              # regions with fewer losses a day on average are left out
DAY = dt.timedelta(days=1)


def world(path=None):
    """(sector of a system, region of a system, sector of a region) from data/map.js"""
    text = Path(path or ROOT / 'data' / 'map.js').read_text(encoding='utf-8')
    m = json.JSONDecoder().raw_decode(text[text.index('{'):])[0]
    con = [c[3] for c in m['c']]
    reg = {s[0]: m['r'][con[s[9]]][0] for s in m['s']}
    sec, by = {}, {}
    for s in m['s']:
        sec[s[0]] = 'pochven' if reg[s[0]] == 10000070 else 'high' if s[8] >= .45 else 'low' if s[8] > 0 else 'null'
        by.setdefault(reg[s[0]], []).append(sec[s[0]])
    # a region counts as the sector most of its systems are in; low-sec regions often have a few high-sec systems
    kind = {r: max(('high', 'low', 'null', 'pochven'), key=v.count) for r, v in by.items()}
    return (lambda i: 'wh' if 31000000 <= i < 32000000 else sec.get(i)), reg.get, kind


def count_day(day, sector, region):
    """losses of one day from the archive: {sector: n}, {region id: n}; None when the file is not out yet"""
    try:
        data, _ = read_url(urllib.request.Request(day_url(day), headers={'User-Agent': UA}), 120)
    except urllib.error.HTTPError as e:
        if e.code in (403, 404):
            return None
        raise
    s, r = dict.fromkeys(SECTORS, 0), {}
    with tarfile.open(fileobj=io.BytesIO(data), mode='r|bz2') as tar:
        for m in tar:
            if not m.isfile() or not m.name.endswith('.json'):
                continue
            i = json.load(tar.extractfile(m))['solar_system_id']
            if sector(i):
                s[sector(i)] += 1
            if region(i):
                r[str(region(i))] = r.get(str(region(i)), 0) + 1
    return s, r


def volumes(path=None):
    """m3 of one unit of each item (packaged, for ships) from data/items.js"""
    text = Path(path or ROOT / 'data' / 'items.js').read_text(encoding='utf-8')
    return {t[0]: t[2] or 0 for t in json.JSONDecoder().raw_decode(text[text.index('{'):])[0]['t']}


def count_trade(data, vol):
    """one day's file -> rows in it, {hub: [ISK in billions, thousand m3]}"""
    by, n = {v: [0.0, 0.0] for v in HUBS.values()}, 0
    for r in csv.DictReader(io.TextIOWrapper(io.BytesIO(bz2.decompress(data)), encoding='utf-8')):
        n += 1
        x = by.get(int(r['region_id']))
        if x:
            q = float(r['volume'])
            x[0] += float(r['average']) * q
            x[1] += vol.get(int(r['type_id']), 0) * q
    return n, {k: [round(by[v][0] / 1e9), round(by[v][1] / 1e3)] for k, v in HUBS.items()}


def read_trade(day, vol):
    try:
        url = TRADE.format(y=day.year, d=day.isoformat())
        return count_trade(read_url(urllib.request.Request(url, headers={'User-Agent': UA}), 120)[0], vol)
    except urllib.error.HTTPError as e:
        if e.code in (403, 404):
            return None
        raise


def rows_usual(trade, d):
    x = sorted(v['n'] for k, v in trade.items() if 0 < (d - dt.date.fromisoformat(k)).days <= 14)
    return x[len(x) // 2] if x else 0


def unpack_trade(doc):
    """{'2026-12-21': {'a': age when read, 'n': rows, 'h': {hub: [ISK, m3]}}}"""
    t = doc.get('trade') if isinstance(doc, dict) else None
    if not t:
        return {}
    first = dt.date.fromisoformat(t['s0'])
    return {(first + i * DAY).isoformat(): {'a': a, 'n': t['n'][i], 'h': {k: [t[k][0][i], t[k][1][i]] for k in HUBS}}
            for i, a in enumerate(t['age']) if a is not None}


def pack_trade(trade):
    end = dt.date.fromisoformat(max(trade))
    ds = [(end - n * DAY).isoformat() for n in range(KEEP - 1, -1, -1)]
    get = lambda d, f: f(trade[d]) if d in trade else None
    return dict({'s0': ds[0], 'age': [get(d, lambda x: x['a']) for d in ds], 'n': [get(d, lambda x: x['n']) for d in ds]},
                **{k: [[get(d, lambda x: x['h'][k][i]) for d in ds] for i in (0, 1)] for k in HUBS})


# ---------- the days: {'2026-12-22': {'a': age when read, 's': {...}, 'r': {...}}} ----------
def unpack(doc):
    out = {}
    if not isinstance(doc, dict) or 's0' not in doc:
        return out
    first = dt.date.fromisoformat(doc['s0'])
    for n, age in enumerate(doc['age']):
        if age is not None:
            out[(first + n * DAY).isoformat()] = {'a': age, 's': {k: doc['sec'][k][n] for k in SECTORS},
                                                  'r': {k: v[n] for k, v in doc['reg'].items() if v[n]}}
    return out


def pack(days, end, mer, trade=None):
    ds = [(end - n * DAY).isoformat() for n in range(KEEP - 1, -1, -1)]
    regs = sorted({r for d in ds if d in days for r in days[d]['r']}, key=int)
    get = lambda d, f: f(days[d]) if d in days else None
    return {'s0': ds[0], 'age': [get(d, lambda x: x['a']) for d in ds],
            'sec': {k: [get(d, lambda x: x['s'].get(k, 0)) for d in ds] for k in SECTORS},
            'reg': {r: [get(d, lambda x: x['r'].get(r, 0)) for d in ds] for r in regs}, 'mer': mer,
            **({'trade': pack_trade(trade)} if trade else {})}


def merge(*sets):
    out = {}
    for days in sets:
        for d, x in days.items():
            if d not in out or x['a'] > out[d]['a']:
                out[d] = x
    return out


def due(days, now, reread=REREAD, hour=FROM_HOUR):
    """days to read now, the newest first"""
    last = now.date() - DAY * (1 if now.hour >= hour else 2)
    out = []
    for n in range(KEEP):
        d = last - n * DAY
        age, had = (now.date() - d).days, days.get(d.isoformat(), {}).get('a', 0)
        if not had or any(had < t <= age for t in reread):
            out.append(d)
    return out[:FILL]


def usual(days, d):
    """losses of the same weekday over the past weeks, on average"""
    x = [sum(days[k]['s'].values()) for k in ((d - n * WEEK * DAY).isoformat() for n in range(1, 9)) if k in days]
    return sum(x) / len(x) if x else 0


# ---------- the index ----------
def series(vals, first):
    """vals: losses a day (None = not known), the last KEEP days from `first` on.
    -> average a day, average per weekday (Monday first), index of the 7 days up to each day"""
    known = [(n, v) for n, v in enumerate(vals) if v is not None and n >= len(vals) - BASE]
    wd = lambda n: (first + n * DAY).weekday()
    week = []
    for w in range(7):
        x = [v for n, v in known if wd(n) == w]
        week.append(sum(x) / len(x) if x else 0)
    idx = []
    for n in range(WEEK - 1, len(vals)):
        g = [i for i in range(n - WEEK + 1, n + 1) if vals[i] is not None]
        want = sum(week[wd(i)] for i in g)
        idx.append(100 * sum(vals[i] for i in g) / want if len(g) >= 4 and want else None)
    for n, v in enumerate(idx):   # a gap keeps the value before it
        if v is None:
            idx[n] = idx[n - 1] if n else 100
    return sum(v for _, v in known) / max(1, len(known)), week, idx


def mean(v):
    x = [i for i in v if i is not None]
    return round(sum(x) / max(1, len(x)))


def row(v, first, end):
    """[now, a week before, the last day alone, its number, the index of the last 30 days], and the same for the chart of a year"""
    avg, week, idx = series(v, first)
    w = week[end.weekday()]
    return ([round(idx[-1]), round(idx[-8]), round(100 * v[-1] / w) if w else 0, v[-1], [round(x) for x in idx[-30:]]],
            {'avg': round(avg), 'wd': [round(x) for x in week], 'i': [round(x) for x in idx]})


def hub_boards(trade):
    """the hubs, with their own last day: EVE Ref has a day of trade later than one of killmails. None below 300 days"""
    if not trade:
        return None
    end = dt.date.fromisoformat(max(trade))
    first = end - (KEEP - 1) * DAY
    ds = [(first + n * DAY).isoformat() for n in range(KEEP)]
    if sum(d in trade for d in ds[-BASE:]) < 300:
        return None
    small, big = {'d': end.isoformat()}, {'d': end.isoformat()}
    for k in HUBS:
        isk, m3 = ([trade[d]['h'][k][i] if d in trade else None for d in ds] for i in (0, 1))
        s, b = row(m3, first, end)
        # m3 in millions: the last day, a day on average of the week; ISK in billions a day on average of the week
        small[k] = s[:3] + [round(s[3] / 1e3, 1), round(mean(m3[-WEEK:]) / 1e3, 1), mean(isk[-WEEK:])]
        big[k] = {'avg': round(b['avg'] / 1e3, 1), 'wd': [round(x / 1e3, 1) for x in b['wd']], 'i': b['i'], 'isk': mean(isk[-BASE:])}
    return small, big


def boards(days, kind, mer, trade=None):
    end = dt.date.fromisoformat(max(days))
    first = end - (KEEP - 1) * DAY
    ds = [(first + n * DAY).isoformat() for n in range(KEEP)]
    have = sum(d in days for d in ds[-BASE:])
    if have < 300:
        raise SystemExit(f'only {have} days of the last {BASE}')
    small = {'d': end.isoformat(), 'sec': {}, 'fac': {}, 'reg': []}
    big = {'d': end.isoformat(), 'sec': {}, 'fac': {}, 'reg': []}
    for k in SECTORS:
        small['sec'][k], big['sec'][k] = row([days[d]['s'].get(k, 0) if d in days else None for d in ds], first, end)
    for k, own in EMPIRES.items():
        v = [sum(days[d]['r'].get(str(r), 0) for r in own) if d in days else None for d in ds]
        s, big['fac'][k] = row(v, first, end)
        small['fac'][k] = s[:3] + [mean(v[-WEEK:])]   # a day on average of the week; the 30 days are in the year file
    hubs = hub_boards(trade)
    if hubs:
        small['hub'], big['hub'] = hubs
    regs = []
    for r in sorted({r for d in ds if d in days for r in days[d]['r']}, key=int):
        avg, _, idx = series([days[d]['r'].get(r, 0) if d in days else None for d in ds], first)
        if avg >= LEAST and int(r) in kind:
            regs.append([int(r), SECTORS.index(kind[int(r)]), round(idx[-1]), round(idx[-8]), round(avg)])
    big['reg'] = sorted(regs, key=lambda x: -x[2])
    small['reg'] = [x[:1] + x[2:4] + x[1:2] for x in sorted(regs, key=lambda x: -abs(x[2] - x[3]))[:20]]
    months = sorted(mer)
    if months:
        a, b = mer[months[-1]], mer.get(before(months[-1]), {})
        big['mer'] = {'m': months[-1], 'sec': {k: a[k] + b.get(k, [None, None]) for k in SECTORS if k in a}}
    return small, big


# ---------- monthly report ----------
def before(month):
    return (dt.date.fromisoformat(month + '-01') - DAY).isoformat()[:7]


def read_report(z, sector):
    """{sector: [ISK lost, m3 mined]} from the report's zip"""
    out = {k: [0.0, 0.0] for k in SECTORS}
    rows = lambda name: csv.DictReader(io.TextIOWrapper(z.open('data/' + name), encoding='utf-8', errors='replace'))
    band = {'High Sec': 'high', 'Low Sec': 'low', 'Null Sec': 'null', 'Wormhole': 'wh', 'Pochven': 'pochven'}
    month = None
    for r in rows('kill_dump.csv'):
        month = month or r['kill_datetime'][:7]
        k = sector(int(r['kill_solarsystem_id']))
        if k:
            out[k][0] += float(r['zkb_isk_lost'] or 0)   # the value closest to CCP's own totals by region (72 T; the others 34 to 50 T)
    for r in rows('mining_history_by_security_band.csv'):
        if r['history_date'][:7] == month and r['security_band'] in band:
            out[band[r['security_band']]][1] += sum(float(r[x + '_volume_mined'] or 0) for x in ('asteroid', 'gas', 'ice', 'moon'))
    if not all(v[0] > 0 for v in out.values()):
        raise ValueError('a sector without losses: ' + str(out))
    # ISK in units of 10 billion, volume in million m3
    return {k: [round(v[0] / 1e10), round(v[1] / 1e6)] for k, v in out.items()}


def reports(mer, now, sector):
    from build_heat import MER, RangeFile, mer_month
    newest = mer_month(now.date())[0]
    for m in (newest, before(newest)):
        if m not in mer:
            with zipfile.ZipFile(io.BufferedReader(RangeFile(MER.format(m=m.replace('-', ''))), buffer_size=1 << 20)) as z:
                mer[m] = read_report(z, sector)
            print('monthly report', m)
    return {m: mer[m] for m in sorted(mer)[-3:]}


# ---------- files ----------
def load(src):
    """a file or an address; {} when it cannot be read"""
    try:
        if re.match(r'https?:', str(src)):
            return json.loads(read_url(urllib.request.Request(str(src), headers={'User-Agent': UA}), 60)[0])
        return json.loads(Path(src).read_text(encoding='utf-8'))
    except (OSError, ValueError) as e:
        print(f'{src}: {e}', file=sys.stderr)
        return {}


def store(path, doc):
    tmp = Path(str(path) + '.tmp')
    tmp.write_text(json.dumps(doc, separators=(',', ':')), encoding='utf-8')
    os.replace(tmp, path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(ROOT / 'data'))
    ap.add_argument('--live', default=LIVE, help='address or folder of the files that are live; "" for none')
    args = ap.parse_args()
    out, now = Path(args.out), dt.datetime.now(dt.timezone.utc)
    sector, region, kind = world()
    docs = [load(ROOT / 'data' / 'activity-days.json')] + ([load(args.live.rstrip('/') + '/activity-days.json')] if args.live else [])
    days, trade, mer = merge(*map(unpack, docs)), merge(*map(unpack_trade, docs)), {}
    for d in docs:
        mer.update(d.get('mer') or {})

    def one(d):
        try:
            return d, count_day(d, sector, region)
        except Exception as e:   # noqa: BLE001 - one day less, the others stand
            print(f'{d}: {e!r}', file=sys.stderr)
            return d, None
    with ThreadPoolExecutor(3) as pool:
        for d, got in pool.map(one, due(days, now)):
            if not got:
                continue
            n, u, old = sum(got[0].values()), usual(days, d), days.get(d.isoformat())
            if n < u * WHOLE or (old and n < sum(old['s'].values()) * .9):
                print(f'{d}: {n} losses, {u:.0f} are usual; not taken', file=sys.stderr)
                continue
            days[d.isoformat()] = {'a': (now.date() - d).days, 's': got[0], 'r': got[1]}
            print(d, n)
    vol = volumes()

    def deals(d):
        try:
            return d, read_trade(d, vol)
        except Exception as e:   # noqa: BLE001 - one day less, the others stand
            print(f'trade {d}: {e!r}', file=sys.stderr)
            return d, None
    with ThreadPoolExecutor(3) as pool:
        for d, got in pool.map(deals, sorted(due(trade, now, TRADE_REREAD, TRADE_HOUR))):
            if not got or not all(v[1] for v in got[1].values()):
                continue
            if got[0] < rows_usual(trade, d) * WHOLE_ROWS or got[0] < trade.get(d.isoformat(), {}).get('n', 0):
                print(f'trade {d}: {got[0]} rows, {rows_usual(trade, d)} are usual; not taken', file=sys.stderr)
                continue
            trade[d.isoformat()] = {'a': (now.date() - d).days, 'n': got[0], 'h': got[1]}
            print('trade', d, got[0])
    try:
        mer = reports(mer, now, sector)
    except (Exception, SystemExit) as e:   # noqa: BLE001 - the last report stays
        print(f'monthly report: {e!r}', file=sys.stderr)
    # A long gap can take several builds to fill before the board has 300 days.
    if days:
        store(out / 'activity-days.json', pack(days, dt.date.fromisoformat(max(days)), mer, trade))
    small, big = boards(days, kind, mer, trade)
    if small['d'] < load(out / 'activity.json').get('d', ''):
        return
    store(out / 'activity.json', small)
    store(out / 'activity-year.json', big)
    print('activity', small['d'], {k: v[0] for g in ('sec', 'fac') for k, v in small[g].items()}, 'hubs', {k: v[0] for k, v in small.get('hub', {}).items() if k != 'd'}, 'regions', len(big['reg']), 'report', big.get('mer', {}).get('m', '-'))


if __name__ == '__main__':
    main()
