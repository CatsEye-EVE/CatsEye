#!/usr/bin/env python3
"""Loyalty point stores for the LP page and for the links of an item: data/lpstore.js.

    python3 tools/build_lp.py --sde SDE.zip [--out data/lpstore.js] [--offers offers.json]

From CCP's static data (JSONL zip), data/items.js, data/reproc.js and one ESI read per NPC corporation (about 280, half a minute):
WC_LP {v, sde, at: unix seconds,
  fa: [[factionId, names]]   names: ko, en, ru, ja, de, es, fr, as in data/sysinfo.js,
  co: [[corporationId, faction index or -1, store index, names]]   the corporations that have a store,
  g: [[typeId, ...]]   per store what it gives for points and the market knows, the product in place of a blueprint; ascending,
     each id less the one before it,
  bp: {blueprint typeId: [product typeId, units per run, material, quantity, ...]}   blueprints the stores hand out,
  re: [market group ids]   groups of which every item can be reprocessed,
  ore: [typeIds]   what comes out of compressed ore}
Offers and their prices are not kept: the page reads the store it shows from ESI. --offers keeps the ESI rows for
tools/build_lprank.py, which makes the ranking's data from them.
"""
import argparse
import concurrent.futures as cf
import json
import pathlib
import sys
import time
import zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build_npc import get            # noqa: E402  ESI with retries
from build_reproc import jl          # noqa: E402  one file of the static data

ROOT = pathlib.Path(__file__).resolve().parent.parent
LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr']
MIN_STORES = 100   # far fewer than usual: a read that went wrong
MANUFACTURING = 'manufacturing'


def js(name):
    text = (ROOT / 'data' / name).read_text(encoding='utf-8')
    return json.loads(text[text.index('=') + 1:].rstrip().rstrip(';'))


def names(row):
    n = row.get('name') or {}
    return [n.get(l) or n.get('en') or '' for l in LANGS]


def stores():
    """{corporationId: offers} of every NPC corporation that has any"""
    known = {c[0] for c in js('lpstore.js')['co']}
    ids = get('/corporations/npccorps')[0]
    def one(c):
        url = '/loyalty/stores/%d/offers' % c
        offers = get(url)[0]
        if not offers and c in known:
            offers = get(url)[0]
        return offers
    with cf.ThreadPoolExecutor(6) as ex:
        rows = list(ex.map(one, ids))
    out = {c: r for c, r in zip(ids, rows) if r}
    missing = known.difference(out)
    if missing:
        raise SystemExit('missing LP stores: ' + str(sorted(missing)))
    return out


def blueprints(zf, wanted):
    out = {}
    for row in jl(zf, 'blueprints.jsonl'):
        a = (row.get('activities') or {}).get(MANUFACTURING) or {}
        if row['_key'] not in wanted or not a.get('products'):
            continue
        p = a['products'][0]
        out[row['_key']] = [p['typeID'], p['quantity']] + [v for m in a.get('materials') or [] for v in (m['typeID'], m['quantity'])]
    return out


def groups(d, ok):
    """ids of the market groups of which every item passes; an item names its group by the row in d['g']"""
    by = {}
    for t in d['t']:
        by.setdefault(d['g'][t[1]][0], []).append(ok(t[0]))
    return sorted(g for g, l in by.items() if all(l))


def build(zf, offers):
    items, rep = js('items.js'), js('reproc.js')
    known = {t[0] for t in items['t']}
    bp = blueprints(zf, {o['type_id'] for l in offers.values() for o in l})
    lists, co, fa = [], [], []
    fac = {f['_key']: f for f in jl(zf, 'factions.jsonl')}
    corps = {c['_key']: c for c in jl(zf, 'npcCorporations.jsonl')}
    for c in sorted(offers):
        types = {bp[o['type_id']][0] if o['type_id'] in bp else o['type_id'] for o in offers[c] if o['lp_cost'] > 0 and not o.get('ak_cost')}
        l = sorted(types & known)
        if c not in corps or not l:
            continue
        if l not in lists:
            lists.append(l)
        f = corps[c].get('factionID') or 0
        if f and f not in fa:
            fa.append(f)
        co.append([c, fa.index(f) if f else -1, lists.index(l)] + names(corps[c]))
    from_ore = {m for o in rep['o'] for m in rep['m'][str(o[0])][2::2]}
    return {'fa': [[f] + names(fac.get(f, {})) for f in fa], 'co': co,
            'g': [[x - (l[i - 1] if i else 0) for i, x in enumerate(l)] for l in lists], 'bp': bp,
            're': groups(items, lambda t: str(t) in rep['m']), 'ore': sorted(from_ore & known)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sde', required=True)
    ap.add_argument('--out', default=str(ROOT / 'data' / 'lpstore.js'))
    ap.add_argument('--offers')
    a = ap.parse_args()
    offers = stores()
    if len(offers) < MIN_STORES:
        raise SystemExit('only %d stores' % len(offers))
    with zipfile.ZipFile(a.sde) as zf:
        sde = jl(zf, '_sde.jsonl')[0]
        d = build(zf, offers)
    if a.offers:
        pathlib.Path(a.offers).write_text(json.dumps(offers), encoding='utf-8')
    head = {'v': 1, 'sde': str(sde.get('releaseDate') or sde.get('buildNumber') or '')[:10], 'at': int(time.time())}
    pathlib.Path(a.out).write_text('window.WC_LP=' + json.dumps({**head, **d}, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    print('%d corporations, %d stores, %d blueprints, %d groups to reprocess, %d ore products' % (len(d['co']), len(d['g']), len(d['bp']), len(d['re']), len(d['ore'])))


if __name__ == '__main__':
    main()
