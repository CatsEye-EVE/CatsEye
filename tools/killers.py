#!/usr/bin/env python3
"""Distinct killer characters over the last 7 and 90 days, from EVE Ref's daily killmail archives
(https://data.everef.net/killmails/YYYY/killmails-YYYY-MM-DD.tar.bz2, ESI killmail JSON, ~2.4 MB a day).

    python3 tools/killers.py fetch CACHE_DIR [DAYS]
        Download the last DAYS (default 90) complete days that are not cached
        yet and keep a compact copy per day: CACHE_DIR/km-YYYY-MM-DD.jsonl.gz,
        one killmail per line:
        [id, "time", systemId, [victimChar, victimCorp, victimAlliance, victimShip, fitted],
         [[char, corp, alliance, ship], ...attackers that are players]]
        The archive itself is never written to disk. Refresh at ages 3 and 7 for late reports.

    python3 -c "import tools.killers as k; ..."   (see summarize() below)

Untrusted input: the archives are parsed as JSON only; nothing in them is run.
"""
import bz2
import concurrent.futures
import datetime as dt
import gzip
import http.client
import io
import json
import os
import sys
import tarfile
import time
import urllib.error
import urllib.request

BASE = 'https://data.everef.net/killmails'


def read_url(req, timeout, tries=3):
    """(body, headers) of a request; network errors, 429 and 5xx are retried after 8 s and 24 s"""
    for n in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read(), r.headers
        except urllib.error.HTTPError as e:
            if n + 1 == tries or not (e.code == 429 or e.code >= 500):
                raise
        except (OSError, http.client.HTTPException):
            if n + 1 == tries:
                raise
        time.sleep(8 * 3 ** n)


def day_url(day):
    return f'{BASE}/{day.year}/killmails-{day.isoformat()}.tar.bz2'


def compact(km):
    v = km.get('victim', {})
    items = v.get('items')
    fitted = any(11 <= i.get('flag', 0) <= 34 for i in items) if isinstance(items, list) else None
    att = [[a.get('character_id'), a.get('corporation_id'), a.get('alliance_id'), a.get('ship_type_id')]
           for a in km.get('attackers', []) if a.get('character_id')]
    return [km['killmail_id'], km['killmail_time'], km['solar_system_id'],
            [v.get('character_id'), v.get('corporation_id'), v.get('alliance_id'), v.get('ship_type_id'), fitted], att]


def due(stamp, age, steps):
    """a kept file is read again at each of these ages (days). stamp: the file with its age when it was read"""
    try:
        with open(stamp) as f:
            had = int(f.read())
    except (OSError, ValueError):
        had = 2   # kept before the age was
    return any(had < n <= age for n in steps)


def fetch_day(day, cache):
    out = os.path.join(cache, f'km-{day.isoformat()}.jsonl.gz')
    age = (dt.datetime.now(dt.timezone.utc).date() - day).days
    stamp = out + '.age'
    if os.path.exists(out):
        if not due(stamp, age, (3, 7)):
            return day, 'cached', 0
    req = urllib.request.Request(day_url(day), headers={'User-Agent': 'killmail-activity-script/1.0'})
    data, _ = read_url(req, 120)
    n = 0
    tmp = out + '.tmp'
    try:
        # tar can stop at the last member before checking the bzip2 trailer.
        with tarfile.open(fileobj=io.BytesIO(bz2.decompress(data)), mode='r:') as tar, gzip.open(tmp, 'wt', encoding='utf-8') as w:
            for m in tar:
                if not m.isfile() or not m.name.endswith('.json'):
                    continue
                km = json.load(tar.extractfile(m))
                w.write(json.dumps(compact(km), separators=(',', ':')) + '\n')
                n += 1
        if not n:
            raise ValueError('empty killmail archive')
        os.replace(tmp, out)
        with open(stamp, 'w') as f:
            f.write(str(age))
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
    return day, 'ok', n


def last_days(days, today=None):
    """The last `days` complete UTC days (EVE Ref publishes a day after it ends)."""
    today = today or dt.datetime.now(dt.timezone.utc).date()
    end = today - dt.timedelta(days=2)  # yesterday's file is often not out yet
    return [end - dt.timedelta(days=i) for i in range(days)]


def load(cache, days):
    """Yield compact killmails for the given days (missing days are skipped)."""
    for day in days:
        p = os.path.join(cache, f'km-{day.isoformat()}.jsonl.gz')
        if not os.path.exists(p):
            continue
        with gzip.open(p, 'rt', encoding='utf-8') as f:
            for line in f:
                yield json.loads(line)


def summarize(kms, key):
    """Distinct killer characters and kills per bucket; key(km, attacker) -> bucket id or None.

    e.g. lambda km, a: system_to_region[km[2]], or lambda km, a: a[2] for alliances.
    """
    return summarize_many(kms, {'x': key})['x']


def summarize_many(kms, keys):
    """summarize() for several {name: key} at once, in one pass over the killmails."""
    chars = {n: {} for n in keys}
    kills = {n: {} for n in keys}
    for km in kms:
        for n, key in keys.items():
            seen = set()
            ch, ki = chars[n], kills[n]
            for a in km[4]:
                b = key(km, a)
                if b is None:
                    continue
                ch.setdefault(b, set()).add(a[0])
                if b not in seen:
                    ki[b] = ki.get(b, 0) + 1
                    seen.add(b)
    return {n: {b: (len(c), kills[n].get(b, 0)) for b, c in chars[n].items()} for n in keys}


def coattack(kms, min_kills=30, min_pair=10, min_share=0.05):
    """Co-attacks between alliances, for grouping them into coalitions.

    Returns {'n': {allianceId: kills}, 'p': [[a, b, shared kills, kills on each other], ...]}, limited to
    alliances with min_kills kills and pairs (a < b) with min_pair shared kills and min_share of the smaller side.
    """
    n, co, sh = {}, {}, {}
    for km in kms:
        att = sorted({a[2] for a in km[4] if a[2]})
        if not att:
            continue
        for a in att:
            n[a] = n.get(a, 0) + 1
        for i in range(len(att)):
            for j in range(i + 1, len(att)):
                k = (att[i], att[j])
                co[k] = co.get(k, 0) + 1
        v = km[3][2]
        if v and v not in att:
            for a in att:
                k = (a, v) if a < v else (v, a)
                sh[k] = sh.get(k, 0) + 1
    keep = {a for a, c in n.items() if c >= min_kills}
    pairs = [[a, b, c, sh.get((a, b), 0)] for (a, b), c in co.items()
             if a in keep and b in keep and c >= min_pair and c >= min_share * min(n[a], n[b])]
    pairs.sort()
    return {'n': {a: n[a] for a in sorted(keep)}, 'p': pairs}


def main(argv):
    if len(argv) < 3 or argv[1] != 'fetch':
        print(__doc__)
        return 2
    cache = argv[2]
    days = int(argv[3]) if len(argv) > 3 else 90
    os.makedirs(cache, exist_ok=True)
    todo = last_days(days)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for fut in concurrent.futures.as_completed([ex.submit(fetch_day, d, cache) for d in todo]):
            try:
                day, state, n = fut.result()
                print(day, state, n, flush=True)
            except Exception as e:  # one missing day should not stop the rest
                print('error', e, flush=True)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
