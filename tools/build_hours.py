"""Rolling EVE-time activity on the public map, built by the hourly Pages job.

Only whole, paired kills/jumps snapshots contribute. A missing system in those
lists means zero. A missing snapshot does not. Killmail days have a separate
denominator. No pilot IDs, names or killmails are published here.
"""
import bz2
import concurrent.futures
import datetime as dt
import gzip
import zlib
import json
import re
import time
import urllib.error
import urllib.request

import killers

UTC = dt.timezone.utc
DAYS = 28
HOURS = DAYS * 24
VERSION = 1
FILE = 'et-hours.json'
FIELDS = {'kills': ('ship_kills', 'pod_kills', 'npc_kills'), 'jumps': ('ship_jumps',)}
HOST = 'https://data.everef.net'
MAX_PAIRS = 72  # fill up to 72 slots per run
MIN_ROWS = 100  # reject empty and implausibly short New Eden responses


def slot(end):
    """Assign the trailing hour to the ET hour containing its midpoint."""
    return int((end.timestamp() - 1800) // 3600)


def valid_int(n):
    return type(n) is int and 0 <= n < 2**31


def counts(kind, rows):
    fields = FIELDS[kind]
    totals = {}
    if not isinstance(rows, list) or len(rows) < MIN_ROWS:
        raise ValueError('short system list')
    for row in rows:
        sid = row['system_id']
        values = [row.get(k, 0) for k in fields]
        if (not valid_int(sid) or not sid or sid in totals or not any(k in row for k in fields)
                or not all(map(valid_int, values))):
            raise ValueError('invalid system counts')
        totals[sid] = values
    if not all(any(v[i] for v in totals.values()) for i in range(len(fields)) if fields[i] != 'pod_kills'):
        raise ValueError('missing metric')
    return totals


def pair(kills, jumps):
    k, j = counts('kills', kills), counts('jumps', jumps)
    return [[sid, ship + pod, npc, j.pop(sid, [0])[0]] for sid, (ship, pod, npc) in k.items()] + [
        [sid, 0, 0, n] for sid, (n,) in j.items()]


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': "Cat's Eye (+https://github.com/CatsEye-EVE/CatsEye)"})
    with urllib.request.urlopen(req, timeout=10) as response:
        raw = response.read(4_000_001)
    if len(raw) > 4_000_000:
        raise ValueError('oversized response')
    if url.endswith('.bz2'):
        stream = bz2.BZ2Decompressor()
        raw = stream.decompress(raw, max_length=2_000_000)
        if not stream.eof or stream.unused_data:
            raise ValueError('invalid archive')
    return json.loads(raw)


def index(day, kind):
    # EVE Ref records scrape time, not Last-Modified. Approximate the same
    # midpoint rule. Never follow URLs or paths supplied in a remote index.
    base = f'{HOST}/system-{kind}/history/{day.year}/{day}/'
    result = {}
    for entry in get(base + 'index.json')['files']:
        name = entry['name']
        if not re.fullmatch(rf'system-{kind}-{day}_\d\d-\d\d-\d\d\.json\.bz2', name):
            continue
        end = dt.datetime.strptime(name, f'system-{kind}-%Y-%m-%d_%H-%M-%S.json.bz2').replace(tzinfo=UTC)
        result[slot(end)] = base + name
    return result


def store(path, rows):
    tmp = path.with_suffix('.tmp')
    tmp.write_bytes(gzip.compress(json.dumps(rows, separators=(',', ':')).encode(), compresslevel=1))
    tmp.replace(path)


def backfill(cache, missing, now):
    """Two transfers at a time. Prefer a first sample in every slot to repeats."""
    until = time.monotonic() + 75
    todo = set(missing)
    if not todo:
        return
    days = sorted({dt.datetime.fromtimestamp((h + d) * 3600, UTC).date()
                   for h in todo for d in (0, 1)}, reverse=True)
    coverage = [DAYS] * 24
    for h in todo:
        coverage[h % 24] -= 1
    candidates, by_day = {}, {}
    errors = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        for day in days:
            if errors >= 3 or time.monotonic() >= until - 45:
                break
            checked = cache / f'{day}.checked'
            if checked.exists() and checked.read_text() == str(now.date()):
                continue
            midnight = int(dt.datetime.combine(day, dt.time(), UTC).timestamp() // 3600)
            if not todo.intersection(range(midnight - 1, midnight + 24)):
                continue
            try:
                a, b = [pool.submit(index, day, k) for k in FIELDS]
                ka, ja = a.result(), b.result()
                matched = todo.intersection(ka, ja)
                by_day[checked] = matched
                for h in matched:
                    if h not in candidates:
                        candidates[h] = (ka[h], ja[h], coverage[h % 24])
                        coverage[h % 24] += 1
                if len(candidates) >= MAX_PAIRS and min(coverage) >= 2:
                    break
            except Exception as e:
                print('ET index', day, str(e)[:160])
                errors += 1
                if isinstance(e, urllib.error.HTTPError) and e.code in (420, 429):
                    return
        # Newest first within each coverage level. An archive gap at one
        # recurring hour should not leave that hour blank on the first build.
        order = sorted(candidates, key=lambda h: (candidates[h][2], -h))
        for h in order[:MAX_PAIRS]:
            if errors >= 3 or time.monotonic() >= until:
                break
            try:
                k, j, _ = candidates[h]
                x, y = pool.submit(get, k), pool.submit(get, j)
                store(cache / f'{h}.gz', pair(x.result(), y.result()))
                todo.remove(h)
            except Exception as e:
                print('ET archive', h, str(e)[:160])
                errors += 1
                if isinstance(e, urllib.error.HTTPError) and e.code in (420, 429):
                    return
        for checked, slots in by_day.items():
            if not todo.intersection(slots) and (now.date() - dt.date.fromisoformat(checked.stem)).days >= 2:
                checked.write_text(str(now.date()))


def aggregate(cache, km, ids, end, today, crab_type):
    # Each system has 24 groups of [ship + pod, NPC, jumps, PvP days, CRAB losses].
    # Stable IDs keep older desktop maps usable after an SDE refresh.
    systems = {sid: [0] * 120 for sid in ids}
    n, latest = [0] * 24, [0] * 24
    for h in range(end - HOURS + 1, end + 1):
        path = cache / f'{h}.gz'
        if not path.exists():
            continue
        try:
            rows = json.loads(gzip.decompress(path.read_bytes()))
            if len(rows) < MIN_ROWS or not all(len(row) == 4 and all(map(valid_int, row)) for row in rows):
                raise ValueError('bad rows')
        except (ValueError, TypeError, EOFError, OSError, zlib.error):
            path.unlink()
            continue
        hour = h % 24
        n[hour] += 1
        latest[hour] = h
        i = hour * 5
        for sid, lost, npc, jump in rows:
            if sid in systems:
                r = systems[sid]
                r[i] += lost
                r[i + 1] += npc
                r[i + 2] += jump

    days = []
    for day in killers.last_days(DAYS, today):
        pvp, beacons = set(), {}
        for kill_id, stamp, sid, victim, attackers in killers.load(km, [day]):
            if sid not in systems or stamp[:10] != str(day):
                continue
            hour = int(stamp[11:13])
            if not 0 <= hour < 24:
                continue
            if victim[3] == crab_type:
                beacons[kill_id] = (sid, hour)
            elif victim[0] and any(a[0] and a[0] != victim[0] for a in attackers):
                pvp.add((sid, hour))
        if not pvp:  # missing, empty or unusable day
            continue
        days.append(day)
        for sid, hour in pvp:
            systems[sid][hour * 5 + 3] += 1
        for sid, hour in beacons.values():
            systems[sid][hour * 5 + 4] += 1
    if not days or not any(n):
        raise ValueError('no paired samples or killmail days')
    return dict(v=VERSION, days=DAYS, n=n, latest=latest, kmDays=len(days), kmEnd=str(max(days)), s=systems)


def previous(cache, site):
    try:
        path = cache / FILE
        doc = json.loads(path.read_bytes()) if path.exists() else get(site + 'data/' + FILE)
        if (doc['v'] == VERSION and doc['days'] == DAYS and len(doc['s']) >= MIN_ROWS
                and len(doc['n']) == len(doc['latest']) == 24 and all(valid_int(n) and n <= DAYS for n in doc['n'])
                and all(map(valid_int, doc['latest'])) and 0 < doc['kmDays'] <= DAYS
                and all(len(r) == 120 and all(map(valid_int, r)) for r in doc['s'].values())):
            dt.date.fromisoformat(doc['kmEnd'])
            return doc
    except Exception as e:
        print('ET history not restored:', str(e)[:160])


def build(root, km, ids, kills, jumps, crab_type, now, site):
    cache = root / 'last-data' / 'et-v1'
    cache.mkdir(parents=True, exist_ok=True)
    out = root / 'data' / FILE
    old = previous(cache, site)
    if old:
        out.write_text(json.dumps(old, separators=(',', ':')))
    end = slot(now)
    first = end - HOURS + 1
    for path in cache.glob('*.gz'):
        if not first <= int(path.stem) <= end:
            path.unlink()
    for path in cache.glob('*.checked'):
        if path.read_text() != str(now.date()):
            path.unlink()
    try:
        a, b = (dt.datetime.fromisoformat(x[1].replace('Z', '+00:00')) for x in (kills, jumps))
        if slot(a) == slot(b) and first <= slot(a) <= end and max(a, b) <= now + dt.timedelta(minutes=2):
            store(cache / f'{slot(a)}.gz', pair(kills[0], jumps[0]))
    except (ValueError, TypeError, KeyError) as e:
        print('ET live hour skipped:', e)
    missing = [h for h in range(first, end + 1) if not (cache / f'{h}.gz').exists()]
    backfill(cache, missing, now)
    report = aggregate(cache, km, ids, end, now.date(), crab_type)
    if old and (max(old['latest']) > max(report['latest']) or
                (max(old['latest']) >= end - 48 and (sum(report['n']) < sum(old['n']) * .8
                 or report['kmDays'] < old['kmDays'] * .8))):
        print('ET cache rebuilding, keeping previous coverage')
        return
    body = json.dumps(report, separators=(',', ':'))
    tmp = cache / 'report.tmp'
    tmp.write_text(body)
    tmp.replace(cache / FILE)
    out.write_text(body)
    print('ET hours:', sum(report['n']), 'of', HOURS, 'snapshots,', report['kmDays'], 'killmail days')
    print('ET observations per slot:', report['n'], 'ages (h):',
          [end - h if h else None for h in report['latest']])
