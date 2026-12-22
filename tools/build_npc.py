#!/usr/bin/env python3
"""NPC market prices for the appraisal tool: data/npc.js.

    python3 tools/build_npc.py [--out data/npc.js]

Orders of NPC corporations run 365 days; a player's run 90 at most. Every region's public orders are read from ESI
(about 1,650 pages, one to two minutes), the NPC ones kept, and per type the best sell and buy price anywhere saved
with the mean over the best 5% of the units on offer:
WC_NPC {v, at: unix seconds, p: {typeId: [sell, buy, sell 5%, buy 5%]}}, 0 where nobody sells or buys.
NPC prices rarely change, so the committed file serves whenever a build cannot read the market.
"""
import argparse
import concurrent.futures as cf
import json
import pathlib
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
ESI = 'https://esi.evetech.net'
HEAD = {'X-Compatibility-Date': '2026-11-19', 'User-Agent': 'market-prices'}   # the date app/live.js uses
PLAYER_DAYS = 90
MIN_TYPES = 2000   # far fewer than usual: a read that went wrong


def get(path):
    wait = 2
    for left in range(4, -1, -1):
        try:
            with urllib.request.urlopen(urllib.request.Request(ESI + path, headers=HEAD), timeout=30) as r:
                return json.load(r), int(r.headers.get('x-pages') or 1)
        except urllib.error.HTTPError as e:
            if e.code == 404 or not left:
                raise
            wait = max(wait, min(60, int(e.headers.get('retry-after') or 0)))
        except (OSError, ValueError):
            if not left:
                raise
        time.sleep(wait)
        wait *= 2


def regions():
    text = (ROOT / 'data' / 'map.js').read_text(encoding='utf-8')
    data = json.loads(text[text.index('=') + 1:].rstrip().rstrip(';'))
    return sorted({r[0] for r in data['r'] if r[0] < 11000000})


def orders(keep):
    """every public order for which keep(order) is true"""
    page = lambda r, n: get('/markets/%d/orders?order_type=all&page=%d' % (r, n))
    out = []
    with cf.ThreadPoolExecutor(12) as ex:
        ids = regions()
        first = list(ex.map(lambda r: page(r, 1), ids))
        rest = [(r, n) for r, (_, pages) in zip(ids, first) for n in range(2, pages + 1)]
        for rows, _ in first:
            out += [o for o in rows if keep(o)]
        for rows, _ in ex.map(lambda x: page(*x), rest):
            out += [o for o in rows if keep(o)]
    return out


def best5(rows, buy):
    """mean price of the best 5% of the units, as Fuzzwork's percentile"""
    rows = sorted(rows, key=lambda x: -x[0] if buy else x[0])
    left = need = max(1, sum(q for _, q in rows) * 0.05)
    isk = 0
    for p, q in rows:
        take = min(left, q)
        isk += take * p
        left -= take
        if left <= 0:
            break
    return isk / (need - max(0, left))


def prices(rows):
    by = {}
    for o in rows:
        by.setdefault(o['type_id'], ([], []))[1 if o['is_buy_order'] else 0].append((o['price'], o['volume_remain']))
    num = lambda v: int(v) if v == int(v) else round(v, 2)
    out = {}
    for t in sorted(by):
        s, b = by[t]
        out[t] = [num(min(p for p, _ in s)) if s else 0, num(max(p for p, _ in b)) if b else 0,
                  num(best5(s, False)) if s else 0, num(best5(b, True)) if b else 0]
    return out


def main():
    ap = argparse.ArgumentParser(description='NPC market prices for the appraisal tool')
    ap.add_argument('--out', default=str(ROOT / 'data' / 'npc.js'))
    a = ap.parse_args()
    p = prices(orders(lambda o: o['duration'] > PLAYER_DAYS))
    if len(p) < MIN_TYPES:
        raise SystemExit('only %d types, file left as it is' % len(p))
    pathlib.Path(a.out).write_text('window.WC_NPC=' + json.dumps({'v': 1, 'at': int(time.time()), 'p': p}, separators=(',', ':')) + ';\n', encoding='utf-8')
    print('%s: %d types' % (a.out, len(p)))


if __name__ == '__main__':
    main()
