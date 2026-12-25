#!/usr/bin/env python3
"""What the ranking of the LP stores stands on: data/lprank.json.

    python3 tools/build_lprank.py [--out data/lprank.json] [--offers offers.json] [--cache DIR]

--offers is what tools/build_lp.py --offers kept ({corporationId: ESI rows}); without it the stores are read from ESI.
Trades: EVE Ref's daily market history of the last DAYS complete days, in --cache with the files of tools/build_heat.py.
{v, day: newest day "YYYY-MM-DD", days: DAYS, key: what the file was made from,
 o: [[typeId, units, LP, ISK, asked typeId, units, ...], ...]   every different offer that costs LP and no analysis kredits,
 s: [[[corporationId, ...], [offer index, less the one before it, ...]], ...]   stores with the very same offers are one row,
 h: {hub: {typeId: [units a day, trades a day, days with trades, middle of the daily average prices]}}}
A product is in h where it really sells (MIN_DAYS, MIN_TRADES), an item the offers or blueprints ask for from LOW_DAYS on.
Prices are not kept: the page asks for them, and reads the order books of what it shows (app/lpstore.js).
"""
import argparse
import bz2
import csv
import datetime as dt
import hashlib
import io
import json
import statistics
import sys
import urllib.error
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
from build_heat import COMPLETE, URL   # noqa: E402  the same files
from build_lp import js, stores        # noqa: E402
from killers import read_url           # noqa: E402

HUBS = {'10000002': 'jita', '10000043': 'amarr', '10000032': 'dodixie', '10000030': 'rens', '10000042': 'hek'}   # regions of app/mkt.js HUBS
DAYS = 28
MIN_DAYS, MIN_TRADES = 20, 3   # a product counts when it sold on this many of the days, and this often a day (app/lpstore.js TRUST)
LOW_DAYS = 5
MIN_FILES = 21                 # fewer days than this: a source that is down
UA = {'User-Agent': 'market-prices'}


def fetch(day, cache, fresh):
    """the file of a day as it comes, or None when it is not out yet; a fresh one may still grow and is not kept"""
    name = 'market-history-%s.csv.bz2' % day
    path = cache / name if cache else None
    if path and path.exists():
        return path.read_bytes()
    try:
        raw, _ = read_url(urllib.request.Request(URL.format(y=str(day)[:4], d=day), headers=UA), 120)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    if path and not fresh:
        path.write_bytes(raw)
    return raw


def rows(raw):
    """(rows in the file, {(hub, typeId): (average, units, trades)})"""
    n, out = 0, {}
    for r in csv.DictReader(io.TextIOWrapper(io.BytesIO(bz2.decompress(raw)), encoding='utf-8')):
        n += 1
        if r['region_id'] in HUBS:
            out[HUBS[r['region_id']], int(r['type_id'])] = (float(r['average']), int(float(r['volume'])), int(r['order_count']))
    return n, out


def newest(cache, today):
    """the last day whose file is complete: EVE Ref fills it in steps during the next day"""
    for back in range(1, 6):
        day = today - dt.timedelta(back)
        a, b = fetch(day, cache, back <= 2), fetch(day - dt.timedelta(1), cache, back <= 1)
        if a and b and len(a) >= COMPLETE * len(b):
            return day
    raise SystemExit('no complete market history in the last days')


def short(v, digits):
    v = float('%.*g' % (digits, v))
    return int(v) if v == int(v) else v


def table(offers, bp, co):
    """the different offers, the stores as lists of them, the products, and what is asked for. co: the corporations of
    data/lpstore.js; ESI gives offers for others too, such as Paragon, whose prices are EverMarks and not LP"""
    of, lists = {}, {}
    for c in sorted(offers, key=int):
        if int(c) not in co:
            continue
        l = set()
        for o in offers[c]:
            if o['lp_cost'] > 0 and not o.get('ak_cost') and o['quantity'] > 0:
                need = sorted((r['type_id'], r['quantity']) for r in o['required_items'])
                l.add((o['type_id'], o['quantity'], o['lp_cost'], o['isk_cost'], *(x for r in need for x in r)))
        if l:
            lists.setdefault(tuple(sorted(l)), []).append(int(c))
    for l in lists:
        for o in l:
            of.setdefault(o, 0)
    for n, o in enumerate(sorted(of)):
        of[o] = n
    s = []
    for l, corps in lists.items():
        ids = sorted(of[o] for o in l)
        s.append([corps, [x - (ids[i - 1] if i else 0) for i, x in enumerate(ids)]])
    made = {o[0]: bp[str(o[0])] for o in of if str(o[0]) in bp}
    gives = {made[o[0]][0] if o[0] in made else o[0] for o in of}
    needs = {t for o in of for t in o[4::2]} | {t for b in made.values() for t in b[2::2]}
    return [list(o) for o in sorted(of)], s, gives, needs


def trades(days, gives, needs):
    by = {}
    for d in days:
        for k, r in d.items():
            if r[1] > 0 and (k[1] in gives or k[1] in needs):
                by.setdefault(k, []).append(r)
    out = {h: {} for h in HUBS.values()}
    for (h, t), l in sorted(by.items()):
        n = sum(r[2] for r in l) / len(days)
        if t in gives and len(l) >= MIN_DAYS and n >= MIN_TRADES or t in needs and len(l) >= LOW_DAYS:
            out[h][t] = [short(sum(r[1] for r in l) / len(days), 3), short(n, 3), len(l), short(statistics.median(r[0] for r in l), 4)]
    return out


def main():
    ap = argparse.ArgumentParser(description='offers and trades for the ranking of the LP stores')
    ap.add_argument('--out', default=str(ROOT / 'data' / 'lprank.json'))
    ap.add_argument('--offers')
    ap.add_argument('--cache')
    a = ap.parse_args()
    cache = Path(a.cache) if a.cache else None
    if cache:
        cache.mkdir(parents=True, exist_ok=True)
    offers = json.loads(Path(a.offers).read_text(encoding='utf-8')) if a.offers else {str(c): l for c, l in stores().items()}
    L = js('lpstore.js')
    o, s, gives, needs = table(offers, L['bp'], {c[0] for c in L['co']})
    if len(s) < 40:
        raise SystemExit('only %d different stores' % len(s))
    day = newest(cache, dt.datetime.now(dt.timezone.utc).date())
    key = hashlib.sha256(json.dumps([str(day), DAYS, MIN_DAYS, MIN_TRADES, LOW_DAYS, o, s, sorted(gives), sorted(needs)]).encode()).hexdigest()[:16]
    kept = cache / 'lprank.json' if cache else None
    if kept and kept.exists() and json.loads(kept.read_text(encoding='utf-8')).get('key') == key:   # one day's trades are read once
        Path(a.out).write_bytes(kept.read_bytes())
        print('LP ranking data of', day, 'still stand')
        return
    today = dt.datetime.now(dt.timezone.utc).date()
    span = [day - dt.timedelta(n) for n in range(DAYS)]
    with ThreadPoolExecutor(4) as ex:
        raw = [r for r in ex.map(lambda d: fetch(d, cache, (today - d).days <= 2), span) if r]
    if len(raw) < MIN_FILES:
        raise SystemExit('only %d days of trades' % len(raw))
    with ProcessPoolExecutor() as ex:
        days = [d for _, d in ex.map(rows, raw)]
    h = trades(days, gives, needs)
    doc = {'v': 1, 'day': str(day), 'days': len(days), 'key': key, 'o': o, 's': s, 'h': h}
    text = json.dumps(doc, separators=(',', ':'))
    Path(a.out).write_text(text, encoding='utf-8')
    if kept:
        kept.write_text(text, encoding='utf-8')
    print('%d offers, %d different stores, trades to %s: %s' % (len(o), len(s), day, ', '.join('%s %d' % (k, len(v)) for k, v in h.items())))


if __name__ == '__main__':
    main()
