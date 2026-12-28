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
          row = [typeId, average price on date, change (%), median ISK traded a day]; a move is listed only when
          real trades carry it (see checked_movers): traded on all 8 days with a median of at least MOVER_ISK
          a day, at least MIN_TRADES trades on the days compared, the move also against the median of the
          week (not one odd day), and the Jita 4-4 order book at build time on the same side of that level
   "vs": [[typeId, average price on date, units on date, units / median units of the 7 days before,
           change vs the day before (%)], ...]   volume spikes, largest ratio first (at least SPIKE_MIN);
          only items traded on each of the 7 days before with a median of at least MOVER_ISK a day there,
          with at least MIN_TRADES trades that day and SPIKE_MIN times the usual number of trades
   "vs7": [[typeId, average price on date, units of the last 7 days, units / median of the 3 weeks before,
           change vs 7 days before (%)], ...]   the same for weeks (at least SPIKE_MIN_W), from the last 28 days
   "iv": {"t0": epoch s, "t1": epoch s, "h": hours, "min": IV_MIN, "r": [[typeId, filled ISK / usual ISK for that many hours,
          ISK filled, share of it on sell orders, units filled], ...]}   intraday: REGION's order book from ESI against
          the one the previous build kept in --cache (what counts as filled: see filled()); items trading at least
          IV_BASE a day with IV_ISK filled over at least IV_ORDERS orders and at least IV_MIN times the usual share,
          largest ratio first. A build less than an hour after the last book shows the last list again (kept in --cache).
          Left out without --cache or a usable window
   "now": {"t": epoch s of the order book, "k": [[typeId, sell price now, change vs "ref" (%) or null], ...] KEY items,
           "ref": epoch s of the comparison snapshot, "mv": {"u": [...], "d": [...]} rows [typeId, sell price now,
           change (%), ISK traded a day (7-day mean)] for items trading at least MOVER_ISK a day,
           "p": [[typeId, change (%)], ...] for the items of "t"}   Jita 4-4 sell prices (see quotes; PLEX from the
          global PLEX market) against the --cache snapshot nearest 24 hours back (NOW_REF); "ref", "mv" and "p"
          only when such a snapshot exists. A move is listed only when it holds from a price that was really traded
          then (see real_move). Left out without --cache
   "chk": {"mv": true when the order book check ran, "day": rows of REGION in the newest file}
   "s0": "YYYY-MM-DD"   first day of the SERIES-day price series below (the last one is "s1")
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
  EVE Ref fills a day's file in steps during the next day: a file with fewer than COMPLETE times the rows of
  the day before is taken as not out yet, and files of the last two days are never kept in --cache.
  Days that ESI market history already has (out about 11:05 UTC for the day before) and EVE Ref does not yet
  are read from ESI, one request per item, for the items with a median of at least FILL_ISK a day over the
  last complete EVE Ref week; "chk" then carries "src": "esi" and the first of those days as "esi".
"""
import argparse
import bz2
import csv
import datetime as dt
import email.utils
import gzip
import http.client
import io
import json
import statistics
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
from killers import due, read_url  # noqa: E402

REGION = '10000002'
URL = 'https://data.everef.net/market-history/{y}/market-history-{d}.csv.bz2'
SKIP_TOP = {2, 1396, 1659, 1954, 3628}   # blueprints, apparel, special edition, SKINs, personalization
SPLIT_TOP = {475}                        # Manufacture & Research: components, materials, research equipment
UA = 'CatsEye-heatmap (github.com/CatsEye-EVE/CatsEye)'
MOVER_ISK = 5e9
MOVERS = 8
SPIKE_MIN = 2
SPIKE_MIN_W = 1.5
WEEKS = 4
MIN_TRADES = 10
COMPLETE = 0.8
JITA = 60003760
ESI_ORDERS = 'https://esi.evetech.net/markets/{r}/orders?compatibility_date=2026-11-19&type_id={t}&order_type=all&page={p}'
SERIES = 90
MINERALS = [34, 35, 36, 37, 38, 39, 40, 11399]
KEY = [(44992, 19000001), (40520, 10000002), (40519, 10000002)]   # PLEX (global market), Large Skill Injector, Skill Extractor
ESI_HISTORY = 'https://esi.evetech.net/markets/{r}/history?compatibility_date=2026-11-19&type_id={t}'
MER = 'https://monthly-economic-report.s3.eu-west-1.amazonaws.com/EVEOnline_MER_{m}.zip'
MER_DAYS = 365
FILL_ISK = 2e8
FILL_FAIL = 0.05
ESI_BOOK = 'https://esi.evetech.net/markets/{r}/orders?compatibility_date=2026-11-19&order_type=all&page={p}'
BOOK = 'orders-{r}.json.gz'
IV_MIN = 5
IV_ISK = 2e9
IV_BASE = 1e9
IV_ORDERS = 5
IV_HOURS = (1, 12)   # windows shorter than this keep the older book; longer ones give no list
IV_ROWS = 10
IV_LAST = 'intraday-{r}.json'
QUOTES = 'quotes-{r}.json.gz'
NOW_KEEP = 50 * 3600    # quote snapshots kept in --cache
NOW_GAP = 1800          # at most one snapshot per half hour
NOW_REF = (20, 28)      # hours back for the comparison snapshot, the one nearest 24 h
NOW_DEPTH = 0.002       # the sell price is where this share of a usual day's units could be bought
NOW_MIN_ISK = 5e7       # prices are kept for items trading at least this much a day


REREAD = (3, 5, 10)
DAMAGED = (EOFError, ValueError, KeyError, TypeError, OverflowError, csv.Error)


def history_file(day, cache, fresh, parse, download, headers):
    """Both builders share these files. Only keep a day after reading the whole stream and its rows.
    A day goes on filling for some days (item by item), so a kept one is read again at the ages of REREAD."""
    path = cache / f'market-history-{day}.csv.bz2' if cache else None
    stamp = path.with_suffix('.age') if path else None
    age, kept = (dt.datetime.now(dt.timezone.utc).date() - dt.date.fromisoformat(str(day))).days, None
    if path and path.exists() and not fresh:
        try:
            kept = parse(path.read_bytes())
        except (OSError, *DAMAGED):
            path.unlink(missing_ok=True)
        if kept is not None and not due(stamp, age, REREAD):
            return kept
    req = urllib.request.Request(URL.format(y=str(day)[:4], d=day), headers=headers)
    try:
        raw, _ = download(req, 120)
        result = parse(raw)
    except (OSError, http.client.HTTPException, *DAMAGED) as e:
        if kept is not None:
            print(f'{day}: {e}; the copy at hand stays')
            return kept
        if isinstance(e, urllib.error.HTTPError) and e.code == 404:
            return None
        if fresh and isinstance(e, DAMAGED):
            print(f'{day}: {e}; taken as not out yet')   # EVE Ref fills a new day region by region
            return None
        raise
    if path and not fresh:
        tmp = path.with_suffix('.tmp')
        tmp.write_bytes(raw)
        tmp.replace(path)
        stamp.write_text(str(age))
    return result


def history_rows(raw):
    stream = bz2.BZ2Decompressor()
    try:
        data = stream.decompress(raw)
    except OSError as e:
        raise ValueError('damaged market history: %s' % e) from e
    if not stream.eof or stream.unused_data:
        raise ValueError('incomplete or unexpected market history stream')
    for row in csv.DictReader(io.TextIOWrapper(io.BytesIO(data), encoding='utf-8'), strict=True):
        if None in row or None in row.values():
            raise ValueError('incomplete market history row')
        yield row


def fetch(day, cache, fresh=False):
    """the day's rows for REGION as {typeId: (average, volume, trades, lowest, highest)}, or None when the file is not out yet"""
    def parse(raw):
        out = {}
        for row in history_rows(raw):
            if row['region_id'] == REGION:
                out[int(row['type_id'])] = (float(row['average']), int(float(row['volume'])), int(row['order_count']),
                                            float(row['lowest']), float(row['highest']))
        if not out:
            raise ValueError('no market history for ' + REGION)
        return out
    return history_file(day, cache, fresh, parse, read_url, {'User-Agent': UA})


def esi_history(tid):
    """ESI market history of one item in REGION, oldest day first"""
    req = urllib.request.Request(ESI_HISTORY.format(r=REGION, t=tid), headers={'User-Agent': UA, 'Accept-Encoding': 'gzip'})
    raw, head = read_url(req, 60)
    return json.loads(gzip.decompress(raw) if head.get('Content-Encoding') == 'gzip' else raw)


def region_book():
    """REGION's whole order book from ESI as ({orderId: [typeId, 1 for buy, price, units left, expiry epoch s, 1 at Jita 4-4,
    place id, units when it was placed]}, epoch s of the data); every page has to come from the same ESI update, or orders that moved between pages would look gone"""
    def page(n):
        req = urllib.request.Request(ESI_BOOK.format(r=REGION, p=n), headers={'User-Agent': UA, 'Accept-Encoding': 'gzip'})
        raw, head = read_url(req, 60)
        return json.loads(gzip.decompress(raw) if head.get('Content-Encoding') == 'gzip' else raw), head
    for _ in range(3):
        first, head = page(1)
        mod = head.get('Last-Modified')
        with ThreadPoolExecutor(16) as ex:
            rest = list(ex.map(page, range(2, int(head.get('X-Pages', 1)) + 1)))
        if all(h.get('Last-Modified') == mod for _, h in rest):
            break
    else:
        raise RuntimeError('order book pages from different ESI updates')
    book = {}
    for rows in [first] + [r for r, _ in rest]:
        for o in rows:
            exp = dt.datetime.fromisoformat(o['issued'].replace('Z', '+00:00')).timestamp() + o['duration'] * 86400
            book[o['order_id']] = [o['type_id'], int(o['is_buy_order']), o['price'], o['volume_remain'], round(exp), int(o['location_id'] == JITA),
                                   o['location_id'], o['volume_total']]
    return book, round(email.utils.parsedate_to_datetime(mod).timestamp())


def filled(prev, cur, now, day_units):
    """{typeId: [ISK filled on sell orders, on buy orders, orders, units]} between two books.

    Units an order lost were traded. An order that is gone before it expired and sat within 1% of the best price of its
    side was either filled or taken off, which the book does not say. It counts as filled unless something speaks for the
    second: a better order of the same place is still there (trades take the best first), the same place has a new order of
    the same kind and size (put up again, as whole price lists are after downtime), or it held more than a usual day's
    trade (day_units(typeId)). Measured on the hourly books of 2026-12-22 against the units really traded that day: this
    finds 83% of them in the median (92% without the three conditions), and no listed item had more units than its day."""
    best, stayed, new = {}, {}, {}
    def better(k, p, seen):
        return k not in seen or (p > seen[k] if k[1] else p < seen[k])
    for oid, r in prev.items():
        t, b, p = r[0], r[1], r[2]
        if better((t, b), p, best):
            best[(t, b)] = p
        n = cur.get(oid)
        if n and n[2] == p and better((t, b, r[6]), p, stayed):
            stayed[(t, b, r[6])] = p
    for oid, r in cur.items():
        if oid not in prev:
            new.setdefault((r[0], r[1], r[6]), []).append(r)
    out = {}
    for oid, r in prev.items():
        t, b, p, left, exp, _, place, total = r[:8]
        n = cur.get(oid)
        if n:
            d = left - n[3]
        elif exp > now and (p >= best[(t, b)] * 0.99 if b else p <= best[(t, b)] * 1.01):
            k = (t, b, place)
            if k in stayed and (stayed[k] > p if b else stayed[k] < p):
                continue
            if any(x[3] >= left / 2 and x[7] <= total * 2 for x in new.get(k, ())):
                continue
            if left > max(1, day_units(t)):
                continue
            d = left
        else:
            continue
        if d > 0:
            r = out.setdefault(t, [0.0, 0.0, 0, 0])
            r[b] += d * p
            r[2] += 1
            r[3] += d
    return out


def intraday(days, sec, cache, book, at):
    """the "iv" part, or {} to leave it out"""
    path, kept = cache / BOOK.format(r=REGION), cache / IV_LAST.format(r=REGION)
    try:
        old = json.loads(gzip.decompress(path.read_bytes()))
    except (OSError, ValueError):
        old = None
    hours = (at - old['at']) / 3600 if old else 0
    if old and hours < IV_HOURS[0]:   # too short to compare: the last list, unless it has grown old
        try:
            last = json.loads(kept.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            return {}
        return last if at - last['t1'] <= IV_HOURS[1] * 3600 else {}
    path.write_bytes(gzip.compress(json.dumps({'at': at, 'o': [[k] + v for k, v in book.items()]}, separators=(',', ':')).encode()))
    # a book without the place and size of its orders is from before 5.4.0
    if not old or hours > IV_HOURS[1] or len(book) < 0.9 * len(old['o']) or len(old['o'][0]) < 9:
        return {}
    rows = []
    units = lambda t: sum(days[d][t][1] for d in range(7) if t in days[d]) / 7
    for t, (s, b, n, sold) in filled({r[0]: r[1:] for r in old['o']}, book, at, units).items():
        usual = usual_isk(days, t)
        if t not in sec or usual < IV_BASE or s + b < IV_ISK or n < IV_ORDERS:
            continue
        x = (s + b) / (usual * hours / 24)
        if x >= IV_MIN:
            rows.append([t, round(x, 1), round(s + b), round(s / (s + b), 2), sold])
    rows.sort(key=lambda r: -r[1])
    print('intraday', round(hours, 2), 'h,', len(book), 'orders,', len(rows), 'items')
    out = {'t0': old['at'], 't1': at, 'h': round(hours, 2), 'min': IV_MIN, 'r': rows[:IV_ROWS]}
    kept.write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
    return out


def usual_isk(days, tid):
    return sum(days[d][tid][0] * days[d][tid][1] for d in range(7) if tid in days[d]) / 7


def quotes(book, days, sec):
    """{typeId: Jita 4-4 sell price} for items trading at least NOW_MIN_ISK a day; the price is where NOW_DEPTH of a usual
    day's units could be bought, so one cheap order does not set it. Buy orders are left out: many sit in other stations
    with a range, and whether they reach Jita 4-4 depends on jumps the book does not give"""
    want = {}
    for t in sec:
        if usual_isk(days, t) >= NOW_MIN_ISK:
            want[t] = max(1.0, sum(days[d][t][1] for d in range(7) if t in days[d]) / 7 * NOW_DEPTH)
    side = {}
    for r in book.values():
        if len(r) > 5 and r[5] and not r[1] and r[0] in want:
            side.setdefault(r[0], []).append((r[2], r[3]))
    out = {}
    for t, rows in side.items():
        n = 0
        for p, left in sorted(rows):
            n += left
            if n >= want[t]:
                out[t] = round(p, 2)
                break
    return out


def plex_ask():
    """the lowest PLEX sell order in the global PLEX market"""
    best, page, pages = None, 1, 1
    while page <= pages:
        raw, head = read_url(urllib.request.Request(ESI_ORDERS.format(r=KEY[0][1], t=KEY[0][0], p=page), headers={'User-Agent': UA}), 60)
        pages = int(head.get('X-Pages') or 1)
        for o in json.loads(raw):
            if not o['is_buy_order'] and (best is None or o['price'] < best):
                best = o['price']
        page += 1
    return best


def real_move(days, tid, was, price):
    """Whether a price change since 24 hours ago also holds from a price that was really traded: a sell price nobody paid
    (the last cheap order gone for some hours) counts as the nearest price traded on the last two days known, and at
    least a third of the move has to be left. Otherwise its return to normal reads as a crash."""
    seen = [days[d][tid] for d in (0, 1) if tid in days[d]]
    if not seen:
        return False
    base = min(max(was, min(x[3] for x in seen)), max(x[4] for x in seen))
    c, left = price / was - 1, price / base - 1
    return c * left > 0 and abs(left) >= abs(c) / 3


def now_part(cache, at, cur, days, top):
    """the "now" part: Jita 4-4 sell prices at this build against the snapshot nearest 24 hours back (see Output)"""
    try:
        cur[KEY[0][0]] = plex_ask()
    except Exception as e:
        print('PLEX price skipped -', e)
    path = cache / QUOTES.format(r=REGION)
    try:
        snaps = json.loads(gzip.decompress(path.read_bytes()))
    except (OSError, ValueError):
        snaps = []
    snaps = [x for x in snaps if 0 < at - x['at'] <= NOW_KEEP]
    if not snaps or at - snaps[-1]['at'] >= NOW_GAP:
        snaps.append({'at': at, 'q': {str(t): v for t, v in cur.items() if v}})
    path.write_bytes(gzip.compress(json.dumps(snaps, separators=(',', ':')).encode()))
    back = [x for x in snaps if NOW_REF[0] * 3600 <= at - x['at'] <= NOW_REF[1] * 3600]
    pick = min(back, key=lambda x: abs(at - x['at'] - 86400)) if back else None
    ref = pick['q'] if pick else {}
    chg = {t: round((v / ref[str(t)] - 1) * 100, 2) for t, v in cur.items() if v and ref.get(str(t))}
    out = {'t': at, 'k': [[t, cur[t], chg.get(t)] for t, _ in KEY if cur.get(t)]}
    if not ref:
        return out
    rows = [[t, cur[t], c, round(usual_isk(days, t))] for t, c in chg.items()
            if usual_isk(days, t) >= MOVER_ISK and real_move(days, t, ref[str(t)], cur[t])]
    rows.sort(key=lambda r: r[2])
    out.update({'ref': pick['at'],
                'mv': {'u': [r for r in rows[::-1] if r[2] > 0][:MOVERS], 'd': [r for r in rows if r[2] < 0][:MOVERS]},
                'p': [[t, chg[t]] for t in top if t in chg]})
    return out


def esi_days(types, first, last):
    """{date: {typeId: (average, volume, trades, lowest, highest)}} for first..last (ISO dates) from ESI market history;
    None when more than FILL_FAIL of the requests fail"""
    out, failed = {}, 0
    def one(tid):
        try:
            return esi_history(tid)
        except (OSError, ValueError):
            return None
    with ThreadPoolExecutor(16) as ex:
        for tid, hist in zip(types, ex.map(one, types)):
            if hist is None:
                failed += 1
                continue
            for r in hist:
                if first <= r['date'] <= last:
                    out.setdefault(r['date'], {})[tid] = (float(r['average']), int(r['volume']), int(r['order_count']),
                                                          float(r['lowest']), float(r['highest']))
    if failed > FILL_FAIL * len(types):
        print('ESI history:', failed, 'of', len(types), 'requests failed')
        return None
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


def jita_mid(tid):
    """(best buy + best sell) / 2 at Jita 4-4 now, or None when a side is empty"""
    buy, sell, page, pages = None, None, 1, 1
    while page <= pages:
        raw, head = read_url(urllib.request.Request(ESI_ORDERS.format(r=REGION, t=tid, p=page), headers={'User-Agent': UA}), 60)
        pages = int(head.get('X-Pages') or 1)
        for o in json.loads(raw):
            if o['location_id'] != JITA:
                continue
            if o['is_buy_order']:
                buy = o['price'] if buy is None else max(buy, o['price'])
            else:
                sell = o['price'] if sell is None else min(sell, o['price'])
        page += 1
    return (buy + sell) / 2 if buy and sell else None


def checked_movers(days, sec, book=jita_mid):
    """movers that real trades carry; returns (lists, whether the order book was read)"""
    med = lambda xs: statistics.median(xs)
    cand = {'1': [], '7': []}
    for tid, (avg, _, trades, *_) in days[0].items():
        if tid not in sec or not all(tid in days[b] for b in range(8)):
            continue
        if med(days[b][tid][0] * days[b][tid][1] for b in range(7)) < MOVER_ISK:
            continue
        p = [days[b][tid][0] for b in range(8)]
        n = [days[b][tid][2] for b in range(8)]
        week = med(p[1:8])
        # 1 day: against the day before, carried by trades on both days and by the week's median as well
        if min(n[0], n[1]) >= MIN_TRADES:
            c, base = p[0] / p[1] - 1, p[0] / week - 1
            if c * base > 0 and abs(base) >= abs(c) / 3:
                cand['1'].append([tid, avg, c, week])
        # 7 days: the last three days against the three a week back, each side with enough trades
        old, new = med(p[5:8]), med(p[0:3])
        if min(n[0], n[7]) >= MIN_TRADES and med(n) >= MIN_TRADES:
            c, base = p[0] / p[7] - 1, new / old - 1
            if c * base > 0 and abs(base) >= abs(c) / 3:
                cand['7'].append([tid, avg, c, old])
    picks, mids, ok = {}, {}, True
    for span, rows in cand.items():
        rows.sort(key=lambda r: r[2])
        picks[span] = {'u': [r for r in rows[::-1] if r[2] > 0][:MOVERS * 3], 'd': [r for r in rows if r[2] < 0][:MOVERS * 3]}
    want = sorted({r[0] for sp in picks.values() for side in sp.values() for r in side})
    try:
        with ThreadPoolExecutor(8) as ex:
            mids = dict(zip(want, ex.map(book, want)))
    except Exception as e:   # ESI down: the trade checks above still apply
        print('order book check skipped:', e)
        ok = False
    out = {}
    for span, sides in picks.items():
        out[span] = {}
        for side, rows in sides.items():
            keep = []
            for tid, avg, c, level in rows:
                if ok:
                    m = mids.get(tid)
                    # the book now sits on the same side of the old level, by at least a third of the move
                    if not m or (m / level - 1) * c <= 0 or abs(m / level - 1) < max(0.02, abs(c) / 3):
                        continue
                keep.append([tid, round(avg, 2), round(c * 100, 2), None])
            out[span][side] = keep[:MOVERS]
    isk = {tid: round(statistics.median(days[b][tid][0] * days[b][tid][1] for b in range(7))) for tid in want}
    for sides in out.values():
        for rows in sides.values():
            for r in rows:
                r[3] = isk[r[0]]
    return out, ok


def spikes(days, sec):
    rows = []
    for tid, (avg, units, trades, *_) in days[0].items():
        if tid not in sec or not all(tid in days[b] for b in range(1, 8)):
            continue
        if trades < MIN_TRADES or trades < SPIKE_MIN * statistics.median(days[b][tid][2] for b in range(1, 8)):
            continue
        if statistics.median(days[b][tid][0] * days[b][tid][1] for b in range(1, 8)) < MOVER_ISK:
            continue
        usual = statistics.median(days[b][tid][1] for b in range(1, 8))
        if usual and units / usual >= SPIKE_MIN:
            rows.append([tid, round(avg, 2), units, round(units / usual, 2), pct(avg, days[1][tid][0])])
    return sorted(rows, key=lambda r: -r[3])[:MOVERS]


def spikes_week(days, sec):
    """weekly spikes: the last 7 days against each of the WEEKS - 1 weeks before; days missing from the cache or
    from EVE Ref count as no trades, and an item needs trades on at least 5 days of every week"""
    weeks = [[days.get(w * 7 + b) or {} for b in range(7)] for w in range(WEEKS)]
    if any(not any(d) for d in weeks[-1]):
        return []
    rows = []
    for tid, (avg, *_) in days[0].items():
        if tid not in sec or any(sum(tid in d for d in wk) < 5 for wk in weeks):
            continue
        units = [sum(d[tid][1] for d in wk if tid in d) for wk in weeks]
        trades = [sum(d[tid][2] for d in wk if tid in d) for wk in weeks]
        isk = [sum(d[tid][0] * d[tid][1] for d in wk if tid in d) for wk in weeks]
        usual, usual_n = statistics.median(units[1:]), statistics.median(trades[1:])
        if statistics.median(isk[1:]) < 7 * MOVER_ISK or trades[0] < 7 * MIN_TRADES or trades[0] < SPIKE_MIN_W * usual_n:
            continue
        if usual and units[0] / usual >= SPIKE_MIN_W:
            week = days[7].get(tid, (0, 0))[0]
            rows.append([tid, round(avg, 2), units[0], round(units[0] / usual, 2), pct(avg, week)])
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
    return {'s0': first.isoformat(), 's1': newest.isoformat(), 'mi': [round(b / basket[0] * 100, 2) for b in basket], 'mn': mn, 'k': key}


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
    for back in range(1, 5):   # yesterday's file fills up during the day (UTC)
        day = today - dt.timedelta(days=back)
        rows = fetch(day.isoformat(), cache, fresh=back <= 2)
        prev = fetch((day - dt.timedelta(days=1)).isoformat(), cache, fresh=back <= 1)
        if rows and prev and len(rows) >= COMPLETE * len(prev):
            newest = day
            break
        print(day.isoformat(), 'not complete yet:', len(rows or {}), 'rows against', len(prev or {}))
    if not newest:
        raise SystemExit('no complete market history from EVE Ref in the last 4 days')
    ref = {0: rows}   # EVE Ref days back from its newest complete one
    for back in range(1, 8):
        ref[back] = fetch((newest - dt.timedelta(days=back)).isoformat(), cache) or {}
    sec = sectors()
    chk, base = {}, newest
    try:
        esi_last = dt.date.fromisoformat(esi_history(34)[-1]['date'])   # Tritanium trades every day
    except (OSError, ValueError, IndexError, KeyError) as e:
        esi_last = base
        print('ESI history check failed:', e)
    if esi_last > base:
        types = [tid for tid in ref[0] if tid in sec and statistics.median(
            ref[b][tid][0] * ref[b][tid][1] if tid in ref[b] else 0 for b in range(7)) >= FILL_ISK]
        fill = esi_days(types, (base + dt.timedelta(days=1)).isoformat(), esi_last.isoformat())
        # A successful history can still end yesterday. Check every day we would add.
        if fill and types and all(len(fill.get((base + dt.timedelta(n)).isoformat(), {})) >= COMPLETE * len(types)
                                  for n in range(1, (esi_last - base).days + 1)):
            print('days after', base.isoformat(), 'from ESI history:', ', '.join(sorted(fill)), '-', len(types), 'items')
            newest = esi_last
            chk = {'src': 'esi', 'esi': (base + dt.timedelta(days=1)).isoformat()}
    gap = (newest - base).days
    days = {back: fill.get((newest - dt.timedelta(days=back)).isoformat(), {}) for back in range(gap)} if gap else {}
    days.update({back + gap: ref[back] for back in range(8) if back + gap < WEEKS * 7})
    older = [b for b in range(WEEKS * 7) if b not in days]
    with ThreadPoolExecutor(4) as ex:   # older weeks, for weekly spikes; the cache keeps them between builds
        for back, got in zip(older, ex.map(lambda b: fetch((newest - dt.timedelta(days=b)).isoformat(), cache), older)):
            days[back] = got or {}
    out = []
    for tid, (avg, vol, *_) in days[0].items():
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
    mv, booked = checked_movers(days, sec)
    doc = {'v': 1, 'date': newest.isoformat(), 'region': int(REGION), 't': out, 'mv': mv, 'vs': spikes(days, sec),
           'vs7': spikes_week(days, sec), 'chk': dict({'mv': booked, 'day': len(days[0])}, **chk)}
    try:
        old = json.loads(Path(args.out).read_text(encoding='utf-8'))
    except (OSError, ValueError):
        old = {}
    if doc['date'] < old.get('date', ''):
        raise SystemExit('keeping newer market overview')
    if cache:
        try:
            book, at = region_book()
        except Exception as e:
            print('order book not read -', e)
            book = None
        iv = None
        if book:
            try:
                iv = intraday(days, sec, cache, book, at)
            except Exception as e:
                print('intraday left out -', e)
            try:
                doc['now'] = now_part(cache, at, quotes(book, days, sec), days, [r[0] for r in out])
                print('now: quotes', len(doc['now'].get('p', [])), 'heatmap items vs', doc['now'].get('ref'))
            except Exception as e:
                print('now part left out -', e)
        if iv:
            doc['iv'] = iv
        for key, clock in (('now', 't'), ('iv', 't1')):
            if old.get(key, {}).get(clock, 0) > doc.get(key, {}).get(clock, 0):
                doc[key] = old[key]
    sections(doc, old, newest, today)
    Path(args.out).write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('heatmap', newest.isoformat(), len(out), 'types, ISK a day', f'{sum(r[2] for r in out) / 1e12:.2f}T;',
          'minerals', doc.get('mi', ['-'])[-1], '; MER', doc.get('mer', {}).get('m', '-'))


def sections(doc, old, newest, today):
    if 's1' not in old and old.get('mi'):
        old['s1'] = (dt.date.fromisoformat(old['s0']) + dt.timedelta(len(old['mi']) - 1)).isoformat()
    for part, keys in ((lambda: series(newest), ('s0', 's1', 'mi', 'mn', 'k')), (lambda: {'mer': mer(today)}, ('mer',))):
        try:
            fresh = part()
            if ('mer' in fresh and fresh['mer']['m'] < old.get('mer', {}).get('m', '') or
                    's1' in fresh and fresh['s1'] < old.get('s1', '')):
                raise ValueError('older reading')
            doc.update(fresh)
        except (Exception, SystemExit) as e:   # one source down keeps the last good copy of its part
            print('kept from the previous file:', ', '.join(keys), '-', e)
            doc.update({k: old[k] for k in keys if k in old})


if __name__ == '__main__':
    main()
