#!/usr/bin/env python3
"""What PLEX, Omega and Skill Extractor sales were worth (app/sale.js): every sale with the PLEX price and the exchange rates of its day.

    python3 tools/build_sales.py [--out data/sales.json] [--live https://catseye-eve.github.io/CatsEye/data/sales.json]

tools/sales.json is the list kept by hand: sales checked against the official notices, and nothing worked out from them.
The page does the arithmetic: (dollars for a pack / PLEX in it) / (ISK a PLEX traded at that day) x 1,000,000,000.

Sources
- PLEX, average price of a day: ESI market history of the global PLEX market (13 months in one answer); older days from
  EVE Ref's daily files, FILL of them in one build at most. Before the global market The Forge had the trade: whichever
  of the two traded more that day counts.
- Skill Extractor, average price of a day in The Forge: the same two sources. It says what an extractor costs in Jita
  instead, and what the ones from a store bring when they are sold.
- Exchange rates against the dollar: European Central Bank through frankfurter.dev; the rouble, which the ECB stopped
  quoting in March 2022, from the Bank of Russia. A day without a rate takes the last one before it, GAP days back at most.
- The EVE Store's page: list price and price asked of every pack. A discount that no sale of the list covers is added by
  itself ("a": 1) and carried on in the live copy until the list has it. The New Eden Store has no page outside the game,
  so its sales come from the list only.
- Steam: the packs of EVE's page there, in the currencies Steam sells them in. Steam sets those prices itself, at a rate of
  its own, so they are what one pays and need no exchange rate. There is no public record of earlier ones: "steam" keeps a
  line for every day they changed, from 26 December 2026 on. "times" and "seen" keep the last reading and days
  observed per currency. "fxAt" gives the source dates of exchange rates borrowed from earlier days.

Both stores are asked once a day, by the first build after the daily downtime (11:00 UTC), when sales begin; a store that
did not answer is asked again by the next build.

Only days that are missing are asked for, so most builds send one request or none. A source that does not answer leaves
what the live copy or the one in the repository has.

Output
  {"v": 1, "at": "YYYY-MM-DDTHH:MM" of the build, "cur": [currency, ...],
   "list": {"plex": [["YYYY-MM-DD" (from this day), {pack: dollars}], ...], "oc": [[day, {months: dollars}], ...], "op": [[day, {months: PLEX}], ...],
            "xc": [[day, {extractors: dollars}], ...], "xp": [[day, {extractors: PLEX}], ...]},
   "sales": [as in tools/sales.json, newest first; one the store's page showed has "a": 1 and "t": the last day it was seen],
   "days": [["YYYY-MM-DD", ISK for a PLEX, units of cur[0] for a dollar, ...], ...]   oldest first: every Monday since the
           first price list, the first day of every sale and of every price list, and the newest day,
   "ext": [ISK for a Skill Extractor or 0, ...]   one for every line of "days",
   "shop": {"at": "YYYY-MM-DDTHH:MM", "plex": {pack: [list, asked]}, "oc": {months: [list, asked]}, "xc": {extractors: [list, asked]}},   dollars
   "steam": {"at": "YYYY-MM-DDTHH:MM", "log": [["YYYY-MM-DD", {currency: {"plex": {pack: [list, asked]}, "oc": {months: [list, asked]}}}], ...]}}
"""
import argparse
import bz2
import csv
import datetime as dt
import html
import io
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_activity import load, store  # noqa: E402
from killers import read_url  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LIVE = 'https://catseye-eve.github.io/CatsEye/data/sales.json'
UA = 'market-prices/1.0'
PLEX, EXTRACTOR, GLOBAL, FORGE = 44992, 40519, 19000001, 10000002
ESI = 'https://esi.evetech.net/latest/markets/{}/history/?type_id={}'
EVEREF = 'https://data.everef.net/market-history/{y}/market-history-{d}.csv.bz2'
ECB = 'https://api.frankfurter.dev/v1/{a}..{b}?base=USD&symbols={c}'
CBR = 'https://www.cbr.ru/scripts/XML_dynamic.asp?date_req1={a}&date_req2={b}&VAL_NM_RQ=R01235'
SHOP = 'https://store.eveonline.com/'
STEAM = 'https://store.steampowered.com/api/dlcforapp/?appid=8500&l=english&cc={}'   # 8500: EVE Online
LANDS = {'USD': 'us', 'KRW': 'kr', 'JPY': 'jp', 'EUR': 'de', 'RUB': 'ru', 'GBP': 'gb', 'AUD': 'au', 'CAD': 'ca'}   # not sold in China
CUR = ['KRW', 'JPY', 'EUR', 'RUB', 'GBP', 'AUD', 'CAD', 'CNY']
FILL, GAP = 20, 10
DOWNTIME = dt.timedelta(hours=11, minutes=15)   # EVE is down from 11:00 UTC; by then the day's changes are in
DAY = dt.timedelta(days=1)

# dollars and PLEX asked without a sale. 2022: eveonline.com/news/view/plex-and-omega-price-changes;
# 2025: eveonline.com/news/view/value-over-fomo-omega-you-and-store-clean-up
LIST = {
    'plex': [['2022-05-17', {'500': 24.99, '1000': 44.99, '1500': 64.99, '3000': 124.99, '6000': 239.99, '12000': 419.99, '20000': 649.99}],
             ['2025-07-25', {'500': 25, '1000': 45, '1500': 65, '3000': 125, '6000': 240, '12000': 420, '20000': 650}]],
    'oc': [['2022-05-17', {'1': 19.99, '3': 47.98, '6': 86.95, '12': 149.9, '24': 270.99}],
           ['2025-07-25', {'1': 20, '3': 48, '6': 84, '12': 144, '24': 264}]],
    'op': [['2022-05-17', {'1': 500, '3': 1200, '6': 2100, '12': 3600, '24': 6600}]],
    # Skill Extractors. No notice ever gave a price list. EVE Store: 10 for 45 dollars in May 2022 (forums.eveonline.com/t/364580);
    # 1, 10 and 50 at 3.99, 35 and 165 on the store's page during a 2 for 1 sale of 2024, 20 for 35 dollars in the one of
    # November 2024 (t/467043), and today. In November 2023 the store sold 100 as 2 for 1, for about 160 dollars (t/426952,
    # t/429717). New Eden Store: half off 10 was 700 PLEX in January 2023, the notice of July 2024 gives
    # 1,190 and 5,600 as the prices without a sale.
    'xc': [['2022-05-17', {'10': 44.99}], ['2023-11-09', {'1': 3.99, '10': 35, '50': 165}], ['2025-07-25', {'1': 4, '10': 35, '50': 165}]],
    'xp': [['2023-01-10', {'10': 1400}], ['2023-06-02', {'10': 1190, '50': 5600}]],
}


def fetch(url, timeout=60):
    return read_url(urllib.request.Request(url, headers={'User-Agent': UA}), timeout)[0]


def day(s):
    return dt.date.fromisoformat(s)


def wanted(sales, last):
    """the days the page needs, up to the newest one there is a price for"""
    first = day(LIST['plex'][0][0])
    out = {last} | {day(x[0]) for v in LIST.values() for x in v} | {day(s['s']) for s in sales}
    d = first + DAY * (-first.weekday() % 7)
    while d <= last:
        out.add(d)
        d += DAY * 7
    return sorted(d for d in out if first <= d <= last)


def traded(rows):
    """average price in the market that traded more that day; rows: [(units, average)]"""
    rows = [r for r in rows if r[0] > 0 and r[1] > 0]
    return round(max(rows)[1]) if rows else None


def esi(region=GLOBAL, item=PLEX):
    return {r['date']: round(r['average']) for r in json.loads(fetch(ESI.format(region, item))) if r.get('average', 0) > 0}


def everef(d):
    """[ISK for a PLEX, ISK for a Skill Extractor] of a day, None for what was not traded"""
    text = bz2.decompress(fetch(EVEREF.format(y=d.year, d=d))).decode('utf-8')
    rows = {(r['type_id'], r['region_id']): (int(r['volume']), float(r['average'])) for r in csv.DictReader(io.StringIO(text))
            if r['type_id'] in (str(PLEX), str(EXTRACTOR))}
    return [traded([rows[str(item), str(g)] for g in regions if (str(item), str(g)) in rows])
            for item, regions in ((PLEX, (GLOBAL, FORGE)), (EXTRACTOR, (FORGE,)))]


def ecb(a, b):
    """{currency: {day: rate}}"""
    out = {}
    for d, r in json.loads(fetch(ECB.format(a=a, b=b, c=','.join(c for c in CUR if c != 'RUB'))))['rates'].items():
        for c, v in r.items():
            if c in CUR and v > 0:
                out.setdefault(c, {})[d] = v
    return out


def cbr(a, b):
    """{day: roubles for a dollar} of the Bank of Russia's answer (windows-1251, decimal comma)"""
    return roubles(fetch(CBR.format(a=a.strftime('%d/%m/%Y'), b=b.strftime('%d/%m/%Y'))).decode('windows-1251'))


def roubles(text):
    out = {}
    for d, m, y, body in re.findall(r'<Record Date="(\d\d)\.(\d\d)\.(\d{4})"[^>]*>(.*?)</Record>', text, re.S):
        n, v = re.search(r'<Nominal>(\d+)<', body), re.search(r'<Value>([\d,.\s]+)<', body)
        if n and v:
            out[f'{y}-{m}-{d}'] = round(float(re.sub(r'\s', '', v.group(1)).replace(',', '.')) / int(n.group(1)), 4)
    return out


def rate(table, d, sources=None, cur=None):
    """the rate of a day, or the last one before it"""
    for k in range(GAP + 1):
        v = table.get((d - DAY * k).isoformat())
        if v:
            if k and sources is not None:
                sources.setdefault(d.isoformat(), {})[cur] = (d - DAY * k).isoformat()
            return v
    return None


def shop(text):
    """{'plex': {pack: [list, asked]}, 'oc': {months: [list, asked]}, 'xc': {extractors: [list, asked]}} from the store's front
    page. Omega is priced by the month there. In a 2 for 1 sale of extractors the price stays and the title changes: "10+10"
    for the pack of 10, "100" for the one of 50."""
    out = {'plex': {}, 'oc': {}, 'xc': {}}
    for title, body in re.findall(r'_title">([^<]{3,160})</div>(.{0,2400}?)</a>', text, re.S):
        title = html.unescape(title)
        p, o = re.match(r'([\d,]+) PLEX\b', title), re.match(r'(\d+) Months? Omega\b', title)
        x = re.match(r'(\d+)(?:\+(\d+))?x? Skill Extractors?$', title.strip())
        v, was = re.search(r'<data[^>]*\bvalue="([\d.]+)"', body), re.search(r'strikeThrough">\s*\$([\d,.]+)', body)
        if not v or not (p or o or x) or '$' not in body:
            continue
        ask = float(v.group(1))
        full = float(was.group(1).replace(',', '')) if was else ask
        if x:
            packs, n, free = LIST['xc'][-1][1], int(x.group(1)), int(x.group(2) or 0)
            if str(n) not in packs and not n % 2 and packs.get(str(n // 2)) == full:
                n = free = n // 2
            if str(n) in packs and 0 < ask <= full:
                out['xc'].setdefault(str(n), [full, round(ask * n / (n + free), 2)])
            continue
        n = p.group(1).replace(',', '') if p else o.group(1)
        k, times = ('plex', 1) if p else ('oc', int(n))
        if n in LIST[k][-1][1] and 0 < ask <= full:
            out[k].setdefault(n, [round(full * times, 2), round(ask * times, 2)])
    return out


def due(at, now):
    """whether a store read at this time ("YYYY-MM-DDTHH:MM", '' for never) is to be read again: once after every downtime"""
    t = now.replace(hour=0, minute=0, second=0, microsecond=0) + DOWNTIME
    return not at or dt.datetime.fromisoformat(at + '+00:00') < (t if now >= t else t - DAY)


def steam(text, cur):
    """the same as shop() from Steam's list of EVE's packs in one currency; Omega is priced by the term there"""
    out = {'plex': {}, 'oc': {}}
    for x in json.loads(text).get('dlc') or []:
        p, m = x.get('price_overview') or {}, re.fullmatch(r'EVE Online: ([\d,]+) (PLEX|Months? Omega Time)', x.get('name') or '')
        if not m or p.get('currency') != cur:
            continue
        k, n = 'plex' if m.group(2) == 'PLEX' else 'oc', m.group(1).replace(',', '')
        full, ask = p.get('initial', 0) / 100, p.get('final', 0) / 100
        if n in LIST[k][-1][1] and 0 < ask <= full:
            out[k][n] = [full, ask]
    return out


def noted(log, got, today):
    """the log with today's reading: a new line when a price changed. A currency that did not answer keeps what it had."""
    was = log[-1][1] if log else {}
    new = {**was, **got}
    if new == was:
        return log
    return [r for r in log if r[0] != today.isoformat()] + [[today.isoformat(), new]]


def spotted(auto, found, sales, today):
    """The sales only the store's page showed, with today's reading. auto: those of the last build, found: shop(), sales: the list."""
    out, t = [dict(s) for s in auto], today.isoformat()
    for k, packs in found.items():
        off = {n: round(100 * (1 - ask / full), 1) for n, (full, ask) in packs.items() if ask < full * .995}
        if not off:
            continue
        run = [s for s in out if s['k'] == k and s['p'] == off and day(s['t']) >= today - DAY * 2]
        if run:
            run[0]['t'] = t
        else:
            out.append({'k': k, 's': t, 'e': '', 'p': off, 'n': '', 'a': 1, 't': t})
    # the list has it now: the same kind, on a day both were on
    return [s for s in out if not any(x['k'] == s['k'] and x['s'] <= s['t'] and (x['e'] or x['s']) >= s['s'] for x in sales)]


def valid_history(doc):
    return (isinstance(doc, dict) and doc.get('v') == 1 and isinstance(doc.get('at'), str) and doc['at']
            and isinstance(doc.get('cur'), list) and isinstance(doc.get('days'), list) and doc['days']
            and all(isinstance(r, list) and len(r) >= 2 for r in doc['days']))


def live(src):
    if not re.match(r'https?:', src):
        return load(src) if src else {}
    try:
        doc = json.loads(fetch(src))
        if not valid_history(doc):
            raise ValueError('invalid sales history')
        return doc
    except urllib.error.HTTPError as e:
        if e.code == 404:
            print('first sales build: no live copy', file=sys.stderr)
            return {}
        print(f'live sales: {e}; using saved history', file=sys.stderr)
    except Exception as e:   # noqa: BLE001 - the cached copy stays
        print(f'live sales: {e}; using saved history', file=sys.stderr)
    return None


def saved(path):
    """the last history the site build kept; one that cannot be read must not stop the next"""
    try:
        doc = load(path) if path and Path(path).exists() else {}
        return doc if valid_history(doc) else {}
    except Exception as e:   # noqa: BLE001
        print(f'saved sales: {e}', file=sys.stderr)
        return {}


def history(olds):
    # Build times can advance without a reading. Keep earlier changes even from a longer, older copy.
    log, times, seen = {}, {}, {}
    for d in reversed(olds):
        pipe = d.get('steam')
        if not pipe or not pipe.get('log'):
            continue
        for c in pipe['log'][-1][1]:
            at = pipe.get('times', {}).get(c, pipe['at'])
            for date, prices in pipe['log']:
                row = log.setdefault(date, {})
                if c in prices and (c not in row or at >= times.get(c, '')):
                    row[c] = prices[c]
            times[c] = max(times.get(c, ''), at)
            days = seen.setdefault(c, set())
            if 'seen' in pipe:
                days.update(pipe['seen'].get(c, []))
            else:
                days.update(date for date, prices in pipe['log'] if c in prices)
                days.add(at[:10])
    rows, prices = [], {}
    for date in sorted(log):
        prices = {**prices, **log[date]}
        rows.append([date, prices])
    return {'at': max(times.values(), default=''), 'times': times, 'seen': {c: sorted(v) for c, v in seen.items()}, 'log': rows}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(ROOT / 'data' / 'sales.json'))
    ap.add_argument('--live', default=LIVE, help='address or file of the copy that is live; "" for none')
    ap.add_argument('--cache', help='last sales history saved by Pages')
    ap.add_argument('--fallback', action='store_true', help='keep the latest readable sales history')
    ap.add_argument('--fill', type=int, default=FILL, help='daily files of EVE Ref to read at most')
    args = ap.parse_args()
    published, cached = live(args.live), saved(args.cache)
    if published is None and not cached:
        print('Live sales history unavailable and no readable cache. Stop publication and retry next build.', file=sys.stderr)
        raise SystemExit(3)
    if args.fallback:
        last = max((published or {}, cached), key=lambda d: d.get('at', ''))
        if last:
            store(args.out, last)
        return
    now = dt.datetime.now(dt.timezone.utc)
    today, stamp = now.date(), now.strftime('%Y-%m-%dT%H:%M')
    sales = json.loads((ROOT / 'tools' / 'sales.json').read_text(encoding='utf-8'))['sales']
    olds = [d for d in (published or {}, cached,
                        load(ROOT / 'data' / 'sales.json')) if d.get('v') == 1 and d.get('days')]
    olds.sort(key=lambda d: d['at'], reverse=True)

    price, ext, fx, have = {}, {}, {c: {} for c in CUR}, set()
    for d in reversed(olds):
        ext.update({r[0]: v for r, v in zip(d['days'], d.get('ext') or []) if v})
        for r in d['days']:
            price[r[0]] = r[1]
            fxs = dict(zip(d['cur'], r[2:]))
            for c in CUR:
                if fxs.get(c):
                    have.add((r[0], c))
                    source = d.get('fxAt', {}).get(r[0], {}).get(c, r[0])
                    fx[c][source] = fxs[c]

    was = max((d['shop'] for d in olds if d.get('shop')), key=lambda x: x['at'], default=None)
    retained = {}
    for d in olds:
        for s in d['sales']:
            if s.get('a'):
                key = (s['k'], s['s'], tuple(sorted(s['p'].items())))
                if key not in retained or retained[key]['t'] < s['t']:
                    retained[key] = s
    found, reading = was, {}
    if due(was['at'] if was else '', now):
        try:
            got = shop(fetch(SHOP).decode('utf-8'))
            if len(got['plex']) < 5:
                raise ValueError(f'{len(got["plex"])} PLEX packs on the page')
            found, reading = {'at': stamp, **got}, got
            for k in ('plex', 'oc', 'xc'):
                for n, (full, _) in got[k].items():
                    if full != LIST[k][-1][1][n]:
                        print(f'store: {k} {n} is ${full} without a sale, the list says ${LIST[k][-1][1][n]}', file=sys.stderr)
        except Exception as e:   # noqa: BLE001 - the last reading stays
            print(f'store: {e!r}', file=sys.stderr)
    auto = spotted(retained.values(), reading, sales, today)
    pipe = history(olds)
    got = {}
    for c, land in LANDS.items():
        if due(pipe['times'].get(c), now):
            try:
                r = steam(fetch(STEAM.format(land), 30), c)
                if len(r['plex']) < 5 or len(r['oc']) < 4:
                    raise ValueError(f'{len(r["plex"])} PLEX packs and {len(r["oc"])} terms of Omega')
                got[c] = r
            except Exception as e:   # noqa: BLE001 - this currency keeps what it had
                print(f'Steam {c}: {e!r}', file=sys.stderr)
    if got:
        for c in got:
            pipe['times'][c] = stamp
            seen = pipe['seen'].setdefault(c, [])
            if not seen or seen[-1] != today.isoformat():
                seen.append(today.isoformat())
        pipe.update(at=stamp, log=noted(pipe['log'], got, today))
    every = sorted(sales + auto, key=lambda s: (s['s'], s['k']), reverse=True)

    # the day that ended is out about 11:05 UTC
    newest = today - DAY * (1 if now.hour >= 11 else 2)
    last = max((day(d) for d in price), default=newest)
    if last < newest or any(d.isoformat() not in price for d in wanted(every, last)):
        try:
            price.update(esi())
            last = max(day(d) for d in price)
        except Exception as e:   # noqa: BLE001
            print(f'ESI: {e!r}', file=sys.stderr)
    if any(d.isoformat() not in ext for d in wanted(every, last)):
        try:
            ext.update(esi(FORGE, EXTRACTOR))
        except Exception as e:   # noqa: BLE001
            print(f'ESI, Skill Extractor: {e!r}', file=sys.stderr)
    for d in [d for d in wanted(every, last) if d.isoformat() not in price or d.isoformat() not in ext][-args.fill:]:
        try:
            v, x = everef(d)
            if v:
                price.setdefault(d.isoformat(), v)
            if x:
                ext.setdefault(d.isoformat(), x)
        except Exception as e:   # noqa: BLE001 - one day less
            print(f'EVE Ref {d}: {e!r}', file=sys.stderr)
    days = [d for d in wanted(every, last) if d.isoformat() in price]

    for what, read, curs in (('ECB', ecb, [c for c in CUR if c != 'RUB']), ('Bank of Russia', lambda a, b: {'RUB': cbr(a, b)}, ['RUB'])):
        gone = [d for d in days if any((d.isoformat(), c) not in have for c in curs)]
        if gone:
            try:
                for c, t in read(gone[0] - DAY * GAP, today).items():
                    fx[c].update(t)
            except Exception as e:   # noqa: BLE001
                print(f'{what}: {e!r}', file=sys.stderr)

    sources = {}
    doc = {'fxAt': sources, 'v': 1, 'at': stamp, 'cur': CUR, 'list': LIST, 'sales': every,
           'days': [[d.isoformat(), price[d.isoformat()]] + [rate(fx[c], d, sources, c) for c in CUR] for d in days],
           'ext': [ext.get(d.isoformat(), 0) for d in days]}
    if found:
        doc['shop'] = found
    if pipe['log']:
        doc['steam'] = pipe
    store(args.out, doc)
    print('sales', len(sales), 'from the store', len(auto), 'days', len(days), doc['days'][-1], 'stores read', (found or {}).get('at'), pipe['at'])


if __name__ == '__main__':
    main()
