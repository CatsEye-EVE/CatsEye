#!/usr/bin/env python3
"""Seed the Pages builders from the last checked build and the published site."""
import datetime as dt
import json
import os
import sys
from pathlib import Path

from pull_notice import ROOT, get, pictures, valid

CACHE = ROOT / 'last-data'
FILES = ('heat.json', 'activity.json', 'activity-days.json', 'activity-year.json',
         'banners.json', 'lpstore.js', 'npc.js', 'lprank.json')
JS = {'lpstore.js': 'window.WC_LP=', 'npc.js': 'window.WC_NPC='}


def site():
    owner, name = os.environ.get('GITHUB_REPOSITORY', 'CatsEye-EVE/CatsEye').split('/')
    return f'https://{owner.lower()}.github.io/{name}/'


def stamp(name, d):
    """Use the last counted day, not the time the runner copied the file."""
    if name == 'banners.json':
        if valid(d):
            return int(d.get('at', 0))
    elif name in JS:
        if (name == 'npc.js' and isinstance(d['p'], dict) and d['p'] or
                name == 'lpstore.js' and all(isinstance(d[k], list) and d[k] for k in ('co', 'g'))
                and isinstance(d['bp'], dict)):
            return int(d['at'])
    elif name == 'heat.json':
        if (isinstance(d['mv'], dict) and isinstance(d['mer'], dict) and
                all(isinstance(d[k], list) and d[k] for k in ('t', 'mi', 'mn', 'k'))):
            dt.date.fromisoformat(d['s0'])
            return dt.date.fromisoformat(d['date']), int(d.get('now', {}).get('t', 0))
    elif name == 'lprank.json':
        if isinstance(d['h'], dict) and all(isinstance(d[k], list) and d[k] for k in ('o', 's')):
            return dt.date.fromisoformat(d['day']), -int(d.get('missing', 0))
    elif name == 'activity-days.json':
        ages = d['age']
        if (isinstance(ages, list) and isinstance(d['reg'], dict) and
                all(isinstance(v, list) and len(v) == len(ages) for v in d['reg'].values()) and
                all(len(d['sec'][k]) == len(ages) for k in ('high', 'low', 'null', 'wh', 'pochven'))):
            end = max(i for i, a in enumerate(ages) if isinstance(a, int))
            return dt.date.fromisoformat(d['s0']) + dt.timedelta(end), len(ages) - ages.count(None)
    elif isinstance(d['fac'], dict) and isinstance(d['reg'], list):
        row = list if name == 'activity.json' else dict
        if all(isinstance(d['sec'][k], row) for k in ('high', 'low', 'null', 'wh', 'pochven')):
            return dt.date.fromisoformat(d['d'])
    raise ValueError('unexpected shape')


def parse(name, raw):
    text = raw.decode('utf-8').strip()
    if name in JS:
        if not text.startswith(JS[name]):
            raise ValueError('unexpected script')
        text = text[len(JS[name]):].rstrip(';')
    return json.loads(text)


def read(source, rel):
    if isinstance(source, str):
        return get(source + rel)
    return (source / rel).read_bytes()


def restore(name, sources, export=False):
    path = ROOT / 'data' / name
    best, repo = None, {}
    try:
        repo = parse(name, path.read_bytes())
        best = stamp(name, repo)
    except Exception as e:
        print(name, e)
        if not repo and not name.startswith('activity'):
            return  # no reference format number
    selected = None
    for source in sources:
        try:
            raw = read(source, name if export else 'data/' + name)
            doc = parse(name, raw)
            if doc.get('v') != repo.get('v'):
                continue
            when = stamp(name, doc)
            if best is not None and when < best:
                continue
            if name == 'banners.json':
                for img in pictures(doc):
                    dest = ROOT / img
                    if not dest.is_file():
                        body = read(source, img)
                        if not body:
                            raise ValueError('empty picture')
                        dest.parent.mkdir(parents=True, exist_ok=True)
                        dest.write_bytes(body)
            path.write_bytes(raw)
            best = when
            selected = source
        except Exception as e:  # an unavailable source leaves the other copies in play
            print(source, name, e)
    return selected


def save():
    for name in FILES:
        rel = 'data/' + name
        try:
            doc = parse(name, (ROOT / rel).read_bytes())
            stamp(name, doc)
            # the pictures first: a copy that names a picture it lacks is refused later
            for file in (pictures(doc) if name == 'banners.json' else []) + [rel]:
                dest = CACHE / file
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes((ROOT / file).read_bytes())
        except Exception as e:  # one odd file keeps its earlier copy and must not stop the site
            print('not kept:', name, repr(e))


if __name__ == '__main__':
    if sys.argv[1:] == ['restore']:
        for name in FILES:
            restore(name, [CACHE, site()])
    elif sys.argv[1:] == ['save']:
        save()
    elif sys.argv[1:] in (['export', 'npc', 'npc.js'], ['export', 'lp', 'lpstore.js']):
        folder = ROOT / sys.argv[2]
        if not restore(sys.argv[3], [folder], export=True) and sys.argv[2] == 'lp':
            # A stale offer list must not replace the ranking behind a newer store.
            (folder / 'offers.json').unlink(missing_ok=True)
    elif sys.argv[1:] == ['site']:
        print(site())
    else:
        sys.exit('use restore, save or site')
