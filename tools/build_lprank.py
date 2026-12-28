#!/usr/bin/env python3
"""What the ranking of the LP stores stands on: data/lprank.json.

    python3 tools/build_lprank.py [--out data/lprank.json] [--offers offers.json] [--cache DIR]

--offers is what tools/build_lp.py --offers kept ({corporationId: ESI rows}); without it the stores are read from ESI.
Trades: EVE Ref's daily market history of the last DAYS complete days, in --cache with the files of tools/build_heat.py.
{v, day: newest day "YYYY-MM-DD", days: DAYS, missing: days without a source file, key: what the file was made from,
 o: [[typeId, units, LP, ISK, asked typeId, units, ...], ...]   every different offer that costs LP and no analysis kredits,
 s: [[[corporationId, ...], [offer index, less the one before it, ...]], ...]   stores with the very same offers are one row,
 h: {hub: {typeId: [units a day, trades a day, days with trades, middle of the daily average prices]}}}
A product is in h where it really sells (MIN_DAYS, MIN_TRADES), an item the offers or blueprints ask for from LOW_DAYS on.
Prices are not kept: the page asks for them, and reads the order books of what it shows (app/lpstore.js).
"""
import argparse
import datetime as dt
import hashlib
import json
import statistics
import sys
from concurrent.futures import ProcessPoolExecutor
from itertools import repeat
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
from build_heat import COMPLETE, history_file, history_rows   # noqa: E402  the same files
from build_lp import js, stores        # noqa: E402
from killers import read_url           # noqa: E402

HUBS = {'10000002': 'jita', '10000043': 'amarr', '10000032': 'dodixie', '10000030': 'rens', '10000042': 'hek'}   # regions of app/mkt.js HUBS
DAYS = 28
MIN_DAYS, MIN_TRADES = 20, 3   # a product counts when it sold on this many of the days, and this often a day (app/lpstore.js TRUST)
LOW_DAYS = 5
MISSING = 3                    # days EVE Ref may lack, counted as days without a trade; with more the last ranking stays
UA = {'User-Agent': 'market-prices'}


def fetch(day, cache, fresh):
    def parse(raw):
        result = rows(raw)
        if not fresh and not all(result[0].values()):
            raise ValueError('missing hub for ' + str(day))
        return result
    return history_file(day, cache, fresh, parse, read_url, UA)


def past(day, cache):
    """an earlier day; one whose file is damaged or lacks a hub counts as missing"""
    try:
        return fetch(day, cache, False)
    except (ValueError, EOFError) as e:
        print('%s: %s' % (day, e), file=sys.stderr)


def rows(raw):
    """Count distinct items per hub, since an export can be missing just one region."""
    out = {}
    counts = dict.fromkeys(HUBS.values(), 0)
    for r in history_rows(raw):
        if r['region_id'] in HUBS:
            h = HUBS[r['region_id']]
            key = h, int(r['type_id'])
            if key not in out:
                counts[h] += 1
            out[key] = (float(r['average']), int(float(r['volume'])), int(r['order_count']))
    if not out:
        raise ValueError('no hub market history')
    return counts, out, hashlib.sha256(raw).hexdigest()


def complete(a, b):
    return a and b and all(b[0][h] and a[0][h] >= COMPLETE * b[0][h] for h in HUBS.values())


def newest(cache, today, recent=None):
    """the last day whose file is complete: EVE Ref fills it in steps during the next day"""
    if recent is None:
        recent = {}
    for back in range(1, 6):
        day = today - dt.timedelta(back)
        prev = day - dt.timedelta(1)
        for d in (day, prev):
            if d not in recent:
                recent[d] = fetch(d, cache, (today - d).days <= 2)
        if complete(recent[day], recent[prev]):
            # Yesterday can be whole while the day before it is still partial.
            if back == 1:
                before = prev - dt.timedelta(1)
                recent[before] = fetch(before, cache, False)
                if not complete(recent[prev], recent[before]):
                    continue
            return day
        if cache and recent[day] and recent[prev] and all(recent[prev][0].values()):
            (cache / f'market-history-{day}.csv.bz2').unlink(missing_ok=True)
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


def window(files):
    """the trades of all DAYS days: a day without a file has none, so a gap can only make an item look slower than it is"""
    days = [r[1] if r else {} for r in files]
    gone = sum(not r for r in files)
    if len(days) != DAYS or gone > MISSING:
        raise SystemExit('%d of %d days of trades are missing' % (gone + DAYS - len(days), DAYS))
    return days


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
            out[h][t] = [round(sum(r[1] for r in l) / len(days), 3), short(n, 3), len(l), short(statistics.median(r[0] for r in l), 4)]
    return out


def last_good(kept, out):
    """the ranking of the last build before anything can fail: the copy in the repository is older"""
    try:
        text = kept.read_text(encoding='utf-8')
        doc = json.loads(text)
        if doc.get('v') == 1 and (not out.exists() or doc['day'] > json.loads(out.read_text(encoding='utf-8'))['day']):
            out.write_text(text, encoding='utf-8')
    except (OSError, ValueError, KeyError, TypeError):
        pass


def main():
    ap = argparse.ArgumentParser(description='offers and trades for the ranking of the LP stores')
    ap.add_argument('--out', default=str(ROOT / 'data' / 'lprank.json'))
    ap.add_argument('--offers')
    ap.add_argument('--cache')
    a = ap.parse_args()
    cache = Path(a.cache) if a.cache else None
    if cache:
        cache.mkdir(parents=True, exist_ok=True)
        last_good(cache / 'lprank.json', Path(a.out))
    offers = json.loads(Path(a.offers).read_text(encoding='utf-8')) if a.offers else {str(c): l for c, l in stores().items()}
    L = js('lpstore.js')
    o, s, gives, needs = table(offers, L['bp'], {c[0] for c in L['co']})
    if len(s) < 40:
        raise SystemExit('only %d different stores' % len(s))
    today = dt.datetime.now(dt.timezone.utc).date()
    recent = {}
    day = newest(cache, today, recent)
    span = [day - dt.timedelta(n) for n in range(DAYS)]
    kept = cache / 'lprank.json' if cache else None
    out = Path(a.out)
    previous = json.loads(out.read_bytes()) if out.exists() else {}

    def digest(d):
        if d in recent:
            return recent[d][2] if recent[d] else None
        try:
            return hashlib.sha256((cache / f'market-history-{d}.csv.bz2').read_bytes()).hexdigest()
        except OSError:
            return None

    def key():
        sources = [digest(d) for d in span]
        return hashlib.sha256(json.dumps([str(day), sources, DAYS, MIN_DAYS, MIN_TRADES, LOW_DAYS, o, s, sorted(gives), sorted(needs)]).encode()).hexdigest()[:16]

    # Hash compressed files without parsing the older days on a hit.
    if cache and previous.get('missing') == 0 and previous.get('key') == key():
        print('LP ranking data of', day, 'still stand')
        return
    older = [d for d in span if d not in recent]
    with ProcessPoolExecutor(4) as ex:
        recent.update(zip(older, ex.map(past, older, repeat(cache))))
    files = [recent[d] for d in span]
    days = window(files)
    missing = sum(not r for r in files)
    if kept and kept.exists() and previous.get('day') == str(day) and missing > previous.get('missing', DAYS):
        print('Keeping LP ranking data of', day, 'with fewer missing days')
        return
    h = trades(days, gives, needs)
    doc = {'v': 1, 'day': str(day), 'days': DAYS, 'missing': missing, 'key': key(), 'o': o, 's': s, 'h': h}
    text = json.dumps(doc, separators=(',', ':'))
    Path(a.out).write_text(text, encoding='utf-8')
    if kept:
        kept.write_text(text, encoding='utf-8')
    print('%d offers, %d different stores, trades to %s: %s' % (len(o), len(s), day, ', '.join('%s %d' % (k, len(v)) for k, v in h.items())))


if __name__ == '__main__':
    main()
