"""Market overview data for the market tab: heatmap, top movers, minerals, key prices, ISK supply.

    python3 tools/build_heat.py [--out data/heat.json] [--cache DIR] [--top 500]

Sources
  EVE Ref daily history, the last 8 days of
  https://data.everef.net/market-history/YYYY/market-history-YYYY-MM-DD.csv.bz2 (each about 200 KB).
  EVE Ref publishes a day about two hours after ESI's 11:05 UTC update, so the newest file is
  yesterday's from about 13:30 UTC. data/items.js (market groups, from tools/build_map.py).
  ESI market history (SERIES days) for the minerals and KEY items.
  CCP's Monthly Economic Report zip (about 70 MB, out around the 9th of the next month): only
  data/money_supply.csv and data/sinks_and_faucets_history.csv are read, through HTTP range requests.
  A source that fails keeps its part from the previous --out file.

Output
  {"v": 1, "date": "YYYY-MM-DD" (newest day), "region": 10000002,
   "t": [[typeId, sector market group id, ISK traded a day (7-day mean), average price on date,
          change vs the day before (%), change vs 7 days before (%), units on date], ...],
   "mv": {"1": {"u": [row, ...], "d": [...]}, "7": {...}}   top movers over 1 and 7 days, up and down,
          row = [typeId, average price on date, change (%), median ISK traded a day];
          only items traded on all 8 days with a median of at least MOVER_ISK a day
   "vs": [[typeId, average price on date, units on date, units / median units of the 7 days before,
           change vs the day before (%)], ...]   volume spikes, largest ratio first (at least SPIKE_MIN);
          only items traded on each of the 7 days before with a median of at least MOVER_ISK a day there
   "s0": "YYYY-MM-DD"   first day of the SERIES-day price series below (the last one is "date")
   "mi": [mineral index, ...]   ISK value of a fixed basket (mean daily units over the window), first day = 100
   "mn": [[typeId, [average price, ...]], ...]   MINERALS in The Forge
   "k":  [[typeId, regionId, [average price, ...]], ...]   KEY items
   "mer": {"m": "YYYY-MM" (report month), "s0": "YYYY-MM-DD", "isk": [total ISK in billions, a day, ...],
           "in": ISK from faucets in the report month, "out": ISK into sinks, "in0"/"out0": the month before}}
  "t" is sorted by ISK traded, largest first; a change is null when one of its days had no trades.
  Sector: the top-level market group, or the second level under Manufacture & Research.
  Blueprints, apparel, SKINs, personalization and special edition items are left out, and so are items
  whose average price did not move on any traded day of the week (loot sold into fixed NPC buy orders).
  A missing price in a series repeats the day before.
"""
import argparse
import bz2
import csv
import datetime as dt
import io
import json
import statistics
import sys
import zipfile
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
from killers import read_url  # noqa: E402

REGION = '10000002'
URL = 'https://data.everef.net/market-history/{y}/market-history-{d}.csv.bz2'
SKIP_TOP = {2, 1396, 1659, 1954, 3628}   # blueprints, apparel, special edition, SKINs, personalization
SPLIT_TOP = {475}                        # Manufacture & Research: components, materials, research equipment
UA = 'CatsEye-heatmap (github.com/CatsEye-EVE/CatsEye)'
MOVER_ISK = 1e9
MOVERS = 8
SPIKE_MIN = 2
SERIES = 90
MINERALS = [34, 35, 36, 37, 38, 39, 40, 11399]
KEY = [(44992, 19000001), (40520, 10000002), (40519, 10000002)]   # PLEX (global market), Large Skill Injector, Skill Extractor
ESI_HISTORY = 'https://esi.evetech.net/latest/markets/{r}/history/?type_id={t}'
MER = 'https://monthly-economic-report.s3.eu-west-1.amazonaws.com/EVEOnline_MER_{m}.zip'
MER_DAYS = 365


def fetch(day, cache):
    """the day's rows for REGION as {typeId: (average, volume)}, or None when the file is not out yet"""
    name = f'market-history-{day}.csv.bz2'
    path = cache / name if cache else None
    if path and path.exists():
        raw = path.read_bytes()
    else:
        req = urllib.request.Request(URL.format(y=day[:4], d=day), headers={'User-Agent': UA})
        try:
            raw, _ = read_url(req, 120)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            raise
        if path:
            path.write_bytes(raw)
    out = {}
    for row in csv.DictReader(io.TextIOWrapper(io.BytesIO(bz2.decompress(raw)), encoding='utf-8')):
        if row['region_id'] == REGION:
            out[int(row['type_id'])] = (float(row['average']), int(float(row['volume'])))
    return out


def sectors():
    """typeId -> sector group id, from data/items.js"""
    text = (ROOT / 'data' / 'items.js').read_text(encoding='utf-8')
    items = json.loads(text[text.index('=') + 1:].rstrip().rstrip(';'))
    groups = items['g']
    def chain(gi):
        path = []
        while gi >= 0:
            path.append(gi)
            gi = groups[gi][1]
        return path[::-1]
    out = {}
    for t in items['t']:
        path = chain(t[1])
        top = groups[path[0]][0]
        if top in SKIP_TOP:
            continue
        out[t[0]] = groups[path[1]][0] if top in SPLIT_TOP and len(path) > 1 else top
    return out


def pct(a, b):
    return round((a / b - 1) * 100, 2) if a and b else None


def movers(days, sec):
    out = {}
    rows = []
    for tid, (avg, _) in days[0].items():
        if tid not in sec or not all(tid in days[b] for b in range(8)):
            continue
        med = statistics.median(days[b][tid][0] * days[b][tid][1] for b in range(7))
        if med >= MOVER_ISK:
            rows.append((tid, avg, pct(avg, days[1][tid][0]), pct(avg, days[7][tid][0]), med))
    for span, i in (('1', 2), ('7', 3)):
        ranked = sorted((r for r in rows if r[i] is not None), key=lambda r: r[i])
        pick = lambda rs: [[r[0], round(r[1], 2), r[i], round(r[4])] for r in rs[:MOVERS]]
        out[span] = {'u': pick([r for r in ranked[::-1] if r[i] > 0]), 'd': pick([r for r in ranked if r[i] < 0])}
    return out


def spikes(days, sec):
    rows = []
    for tid, (avg, units) in days[0].items():
        if tid not in sec or not all(tid in days[b] for b in range(1, 8)):
            continue
        if statistics.median(days[b][tid][0] * days[b][tid][1] for b in range(1, 8)) < MOVER_ISK:
            continue
        usual = statistics.median(days[b][tid][1] for b in range(1, 8))
        if usual and units / usual >= SPIKE_MIN:
            rows.append([tid, round(avg, 2), units, round(units / usual, 2), pct(avg, days[1][tid][0])])
    return sorted(rows, key=lambda r: -r[3])[:MOVERS]


def esi_series(region, tid, first, last):
    """average price a day from first to last, from ESI market history"""
    req = urllib.request.Request(ESI_HISTORY.format(r=region, t=tid), headers={'User-Agent': UA})
    raw, _ = read_url(req, 60)
    by = {r['date']: r for r in json.loads(raw)}
    prices, units, prev = [], [], None
    for n in range((last - first).days + 1):
        r = by.get((first + dt.timedelta(days=n)).isoformat())
        prev = round(r['average'], 2) if r else prev
        prices.append(prev)
        units.append(r['volume'] if r else 0)
    if prices[0] is None:
        prices = [next(p for p in prices if p is not None) if p is None else p for p in prices]
    return prices, units


def series(newest):
    first = newest - dt.timedelta(days=SERIES - 1)
    mn, vols = [], []
    for tid in MINERALS:
        p, u = esi_series(10000002, tid, first, newest)
        mn.append([tid, p])
        vols.append(sum(u) / len(u))
    basket = [sum(q * m[1][d] for q, m in zip(vols, mn)) for d in range(SERIES)]
    key = [[tid, region, esi_series(region, tid, first, newest)[0]] for tid, region in KEY]
    return {'s0': first.isoformat(), 'mi': [round(b / basket[0] * 100, 2) for b in basket], 'mn': mn, 'k': key}


class RangeFile(io.RawIOBase):
    """a remote file read through HTTP range requests, enough for zipfile to pick single members"""
    def __init__(self, url):
        super().__init__()
        self.url, self.pos = url, 0
        _, head = read_url(urllib.request.Request(url, method='HEAD', headers={'User-Agent': UA}), 60)
        self.size = int(head['Content-Length'])

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos

    def readinto(self, b):
        n = min(len(b), self.size - self.pos)
        if n <= 0:
            return 0
        req = urllib.request.Request(self.url, headers={'User-Agent': UA, 'Range': f'bytes={self.pos}-{self.pos + n - 1}'})
        data, _ = read_url(req, 120)
        b[:len(data)] = data
        self.pos += len(data)
        return len(data)


def mer_month(today):
    """(YYYYMM, url) of the newest Monthly Economic Report out by today"""
    y, m = today.year, today.month
    for _ in range(4):
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
        url = MER.format(m=f'{y}{m:02d}')
        try:
            read_url(urllib.request.Request(url, method='HEAD', headers={'User-Agent': UA}), 60)
            return f'{y}-{m:02d}', url
        except urllib.error.HTTPError as e:
            if e.code not in (403, 404):
                raise
    raise SystemExit('no Monthly Economic Report in the last 4 months')


def mer(today):
    month, url = mer_month(today)
    with zipfile.ZipFile(io.BufferedReader(RangeFile(url), buffer_size=1 << 20)) as z:
        money = list(csv.DictReader(io.TextIOWrapper(z.open('data/money_supply.csv'), encoding='utf-8')))
        flows = list(csv.DictReader(io.TextIOWrapper(z.open('data/sinks_and_faucets_history.csv'), encoding='utf-8')))
    by = {r['history_date']: float(r['total_isk']) for r in money}
    end = dt.date.fromisoformat(max(by))
    first, isk, prev = end - dt.timedelta(days=MER_DAYS - 1), [], None
    for n in range(MER_DAYS):   # one value a calendar day; a missing day repeats the day before
        prev = by.get((first + dt.timedelta(days=n)).isoformat(), prev)
        isk.append(round(prev / 1e9) if prev is not None else None)
    isk = [next(v for v in isk if v is not None) if v is None else v for v in isk]
    prev = (dt.date.fromisoformat(month + '-01') - dt.timedelta(days=1)).isoformat()[:7]
    tot = {month: [0.0, 0.0], prev: [0.0, 0.0]}
    for r in flows:
        t = tot.get(r['history_date'][:7])
        if t:
            t[0] += float(r['entry_faucet_value'])
            t[1] -= float(r['entry_sink_value'])
    return {'m': month, 's0': first.isoformat(), 'isk': isk,
            'in': round(tot[month][0]), 'out': round(tot[month][1]), 'in0': round(tot[prev][0]), 'out0': round(tot[prev][1])}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(ROOT / 'data' / 'heat.json'))
    ap.add_argument('--cache', help='keep the downloaded days here')
    ap.add_argument('--top', type=int, default=500)
    args = ap.parse_args()
    cache = Path(args.cache) if args.cache else None
    if cache:
        cache.mkdir(parents=True, exist_ok=True)
    today = dt.datetime.now(dt.timezone.utc).date()
    newest = None
    for back in range(1, 5):   # yesterday's file appears in the afternoon (UTC)
        day = (today - dt.timedelta(days=back)).isoformat()
        rows = fetch(day, cache)
        if rows:
            newest = dt.date.fromisoformat(day)
            break
    if not newest:
        raise SystemExit('no market history from EVE Ref in the last 4 days')
    days = {0: rows}
    for back in range(1, 8):
        days[back] = fetch((newest - dt.timedelta(days=back)).isoformat(), cache) or {}
    sec = sectors()
    out = []
    for tid, (avg, vol) in days[0].items():
        if tid not in sec or avg <= 0:
            continue
        seen = {days[b][tid][0] for b in range(8) if tid in days[b]}
        if len(seen) == 1 and sum(tid in days[b] for b in range(8)) >= 3:
            continue
        isk = sum(days[b][tid][0] * days[b][tid][1] for b in range(7) if tid in days[b]) / 7
        prev = days[1].get(tid, (0, 0))[0]
        week = days[7].get(tid, (0, 0))[0]
        out.append([tid, sec[tid], round(isk), round(avg, 2), pct(avg, prev), pct(avg, week), vol])
    out.sort(key=lambda r: -r[2])
    out = out[:args.top]
    doc = {'v': 1, 'date': newest.isoformat(), 'region': int(REGION), 't': out, 'mv': movers(days, sec), 'vs': spikes(days, sec)}
    try:
        old = json.loads(Path(args.out).read_text(encoding='utf-8'))
    except (OSError, ValueError):
        old = {}
    for part, keys in ((lambda: series(newest), ('s0', 'mi', 'mn', 'k')), (lambda: {'mer': mer(today)}, ('mer',))):
        try:
            doc.update(part())
        except Exception as e:   # one source down keeps the last good copy of its part
            print('kept from the previous file:', ', '.join(keys), '-', e)
            doc.update({k: old[k] for k in keys if k in old})
    Path(args.out).write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('heatmap', newest.isoformat(), len(out), 'types, ISK a day', f'{sum(r[2] for r in out) / 1e12:.2f}T;',
          'minerals', doc.get('mi', ['-'])[-1], '; MER', doc.get('mer', {}).get('m', '-'))


if __name__ == '__main__':
    main()
