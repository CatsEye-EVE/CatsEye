"""Market heatmap data for the market tab: The Forge's daily history from EVE Ref.

    python3 tools/build_heat.py [--out data/heat.json] [--cache DIR] [--top 500]

Reads data/items.js (market groups, from tools/build_map.py) and the last 8 days of
https://data.everef.net/market-history/YYYY/market-history-YYYY-MM-DD.csv.bz2 (each about 200 KB).
EVE Ref publishes a day about two hours after ESI's 11:05 UTC update, so the newest file is
yesterday's from about 13:30 UTC.

Output
  {"v": 1, "date": "YYYY-MM-DD" (newest day), "region": 10000002,
   "t": [[typeId, sector market group id, ISK traded a day (7-day mean), average price on date,
          change vs the day before (%), change vs 7 days before (%), units on date], ...]}
  sorted by ISK traded, largest first; a change is null when one of its days had no trades.
  Sector: the top-level market group, or the second level under Manufacture & Research.
  Blueprints, apparel, SKINs, personalization and special edition items are left out, and so are items
  whose average price did not move on any traded day of the week (loot sold into fixed NPC buy orders).
"""
import argparse
import bz2
import csv
import datetime as dt
import io
import json
import sys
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
    Path(args.out).write_text(json.dumps({'v': 1, 'date': newest.isoformat(), 'region': int(REGION), 't': out},
                                         separators=(',', ':')), encoding='utf-8')
    print('heatmap', newest.isoformat(), len(out), 'types, ISK a day', f'{sum(r[2] for r in out) / 1e12:.2f}T')


if __name__ == '__main__':
    main()
