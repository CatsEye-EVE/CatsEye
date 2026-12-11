#!/usr/bin/env python3
"""Core alliances of each coalition, matched to the coalition influence map on verite.space.

verite.space draws one PNG a day (curated by StarFleetCommander) where every coalition has its own colour and
neutral holders are grey. This reads the colour under each sov-held system and moves an alliance into the
coalition whose colour covers most of its systems, and lists grey (neutral) ones so the app does not attach
them by killmails. Names, colours and keys stay as in data/coalitions.json;
alliances without enough held systems keep their place. A coloured area that matches no listed coalition
becomes a new one, named after its biggest alliance. Standard library only (runs in the site build).

  python3 tools/coal_verite.py [map.png]   # dry run against data/coalitions.json, data/map.js and live sov
"""
import datetime as dt
import email.utils
import json
import struct
import sys
import urllib.request
import zlib

URL = 'https://www.verite.space/maps/coalition/coalitioninfluence.png'
SIZE = (1856, 2048)
SCALE, CX, CY = 19.8, 1135.73, 1023.64   # pixel = SCALE * light years (x, -z) + offset
RING = [(dx, dy) for r in (6, 8) for dx, dy in ((r, 0), (-r, 0), (0, r), (0, -r), (r, r), (-r, r), (r, -r), (-r, -r))]
MIN_SYS = 3       # held systems needed before an alliance is moved
MIN_SHARE = 0.6   # share of its coloured systems one coalition needs
NEAR = 0.07       # chromaticity distance to a coalition colour
NEW_MIN = 10      # systems a new coloured area needs to become a coalition


def png_rgb(data):
    """8-bit RGB or RGBA, not interlaced -> (width, height, bytes per pixel, rows)."""
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('not a PNG')
    pos, idat, head = 8, [], None
    while pos < len(data):
        n, kind = struct.unpack('>I4s', data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + n]
        if kind == b'IHDR':
            head = struct.unpack('>IIBBBBB', body)
        elif kind == b'IDAT':
            idat.append(body)
        elif kind == b'IEND':
            break
        pos += 12 + n
    w, h, depth, ctype, _, _, inter = head
    if depth != 8 or ctype not in (2, 6) or inter:
        raise ValueError('unsupported PNG')
    bpp = 3 if ctype == 2 else 4
    raw, stride = zlib.decompress(b''.join(idat)), w * bpp
    rows, prev = [], bytearray(stride)
    for y in range(h):
        at = y * (stride + 1)
        f, line = raw[at], bytearray(raw[at + 1:at + 1 + stride])
        if f == 1:
            for i in range(bpp, stride):
                line[i] = (line[i] + line[i - bpp]) & 255
        elif f == 2:
            line = bytearray((a + b) & 255 for a, b in zip(line, prev))
        elif f == 3:
            for i in range(stride):
                line[i] = (line[i] + ((line[i - bpp] if i >= bpp else 0) + prev[i]) // 2) & 255
        elif f == 4:
            for i in range(stride):
                a = line[i - bpp] if i >= bpp else 0
                b, c = prev[i], prev[i - bpp] if i >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line)
        prev = line
    return w, h, bpp, rows


def fetch(url=URL, timeout=60):
    """-> (png bytes, 'YYYY-MM-DD HH:MM' UTC from Last-Modified or now)."""
    req = urllib.request.Request(url, headers={'User-Agent': 'CatsEye map builder'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data, lm = r.read(), r.headers.get('Last-Modified')
    when = email.utils.parsedate_to_datetime(lm) if lm else dt.datetime.now(dt.timezone.utc)
    return data, when.astimezone(dt.timezone.utc).strftime('%Y-%m-%d %H:%M')


def classify(rgb):
    """'dark', 'grey' or a chromaticity triple."""
    r, g, b = rgb
    hi, lo = max(rgb), min(rgb)
    if hi < 45:
        return 'dark'
    if hi - lo < 0.14 * hi:
        return 'grey'
    s = r + g + b
    return (r / s, g / s, b / s)


def dist(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b)) ** 0.5


def median3(cs):
    return tuple(sorted(c[i] for c in cs)[len(cs) // 2] for i in range(3))


def sample(img, x, z):
    """Colour around a system (median of a ring, so the system dot and gate lines drop out)."""
    w, h, bpp, rows = img
    u, v = SCALE * x + CX, -SCALE * z + CY
    px = []
    for dx, dy in RING:
        i, j = int(round(u + dx)), int(round(v + dy))
        if 0 <= i < w and 0 <= j < h:
            row = rows[j]
            px.append((row[i * bpp], row[i * bpp + 1], row[i * bpp + 2]))
    if not px:
        return None
    return tuple(sorted(p[k] for p in px)[len(px) // 2] for k in range(3))


def match(base, img, held, pos, when, stamp=None):
    """base: coalitions.json dict; held: {system id: alliance name}; pos: {system id: (x, z) in light years}.
    when: the map's time; stamp: the list's new 'updated' (build time, so it stays newer than the base file).
    Returns (new list dict, report lines). The list comes back unchanged when the picture does not line up."""
    report = []
    if (img[0], img[1]) != SIZE:
        return base, ['verite map size changed: %dx%d, list kept' % (img[0], img[1])]
    col, hex_of = {}, {}
    for s, a in held.items():
        if s in pos:
            rgb = sample(img, *pos[s])
            if rgb:
                col[s] = classify(rgb)
                hex_of[s] = rgb
    lit = sum(1 for c in col.values() if c != 'dark')
    if not col or lit < 0.8 * len(col):
        return base, ['only %d of %d held systems sit on a coloured area, list kept' % (lit, len(col))]
    by_al = {}
    for s, a in held.items():
        if s in col:
            by_al.setdefault(a, []).append(s)
    # each listed coalition's colour, from the systems its members hold now
    ref = {}
    for c in base['coalitions']:
        cs = [col[s] for m in c['members'] for s in by_al.get(m, []) if isinstance(col[s], tuple)]
        if len(cs) >= 5:
            m = median3(cs)
            if sum(1 for x in cs if dist(x, m) < NEAR) >= 0.6 * len(cs):
                ref[c['key']] = m
    with_sov = [c['key'] for c in base['coalitions'] if any(by_al.get(m) for m in c['members'])]
    if len(ref) < max(1, len(with_sov) // 2):
        return base, ['colours found for %d of %d coalitions, list kept' % (len(ref), len(with_sov))]

    def cls(c):
        if not isinstance(c, tuple):
            return c
        k = min(ref, key=lambda k: dist(c, ref[k]))
        return k if dist(c, ref[k]) < NEAR else c

    # where each alliance with enough systems belongs
    verdict, new_areas = {}, {}
    for a, ss in by_al.items():
        votes = {}
        for s in ss:
            k = cls(col[s])
            if k == 'dark':
                continue
            if isinstance(k, tuple):
                k = 'new:' + '%.2f,%.2f,%.2f' % k
            votes[k] = votes.get(k, 0) + 1
        n = sum(votes.values())
        if n < MIN_SYS:
            continue
        # unlisted colours are grouped loosely before the vote
        merged = {}
        for k, v in votes.items():
            if k.startswith('new:'):
                c = tuple(float(x) for x in k[4:].split(','))
                k = next((q for q in merged if q.startswith('new:') and dist(c, tuple(float(x) for x in q[4:].split(','))) < NEAR), k)
            merged[k] = merged.get(k, 0) + v
        k, v = max(merged.items(), key=lambda kv: kv[1])
        if v >= MIN_SHARE * n and v >= MIN_SYS:
            verdict[a] = k
            if k.startswith('new:'):
                new_areas.setdefault(k, []).append(a)

    out = json.loads(json.dumps(base))
    keys = {c['key']: c for c in out['coalitions']}
    for c in out['coalitions']:
        keep = []
        for m in c['members']:
            v = verdict.get(m)
            if v is None or v == c['key']:
                keep.append(m)
            else:
                report.append('%s: %s leaves (%s)' % (c['key'], m, 'neutral' if v == 'grey' else v if v in keys else 'other area'))
        c['members'] = keep
    have = {m for c in out['coalitions'] for m in c['members']}
    for a in sorted(verdict, key=lambda a: -len(by_al[a])):
        k = verdict[a]
        if k in keys and a not in keys[k]['members']:
            keys[k]['members'].append(a)
            report.append('%s: %s joins (%d systems)' % (k, a, len(by_al[a])))
            have.add(a)
    # merge unlisted colours that are close, then keep the big ones
    groups = []
    for k, als in new_areas.items():
        c = tuple(float(x) for x in k[4:].split(','))
        g = next((g for g in groups if dist(g['c'], c) < NEAR), None)
        if g:
            g['al'] += als
        else:
            groups.append({'c': c, 'al': list(als)})
    for g in groups:
        als = sorted((a for a in g['al'] if a not in have), key=lambda a: -len(by_al[a]))
        size = sum(len(by_al[a]) for a in als)
        if not als or size < NEW_MIN:
            continue
        rgb = median3([hex_of[s] for a in als for s in by_al[a] if s in hex_of])
        hx = '#%02x%02x%02x' % rgb
        key = 'v' + hx[1:]
        if key in keys:
            continue
        name = als[0] + (' +%d' % (len(als) - 1) if len(als) > 1 else '')
        out['coalitions'].append({'key': key, 'name': name, 'color': hx, 'members': als})
        report.append('%s: new coalition %s (%d systems)' % (key, name, size))
    # neutral on the map: kept out of listed coalitions when the app places alliances by killmails
    out['neutral'] = sorted(a for a, k in verdict.items() if k == 'grey')
    out['updated'] = stamp or when
    out['basis'] = ('Coalition names after the null-sec coalition influence map on verite.space (curated by '
                    'StarFleetCommander); core alliances matched to its map of %s UTC. Other alliances are placed '
                    'automatically from killmails.' % when)
    out['auto'] = {'map': when, 'changes': len(report)}
    return out, report


def run(base, held, pos, stamp=None):
    """Fetch the map and match; any failure keeps the list as it is."""
    try:
        data, when = fetch()
        return match(base, png_rgb(data), held, pos, when, stamp)
    except Exception as e:  # network, format: the curated list still works
        return base, ['verite map not used: %s' % e]


def roster(cl):
    return ({c['key']: sorted(c.get('members') or []) for c in cl.get('coalitions') or []},
            sorted(cl.get('neutral') or []))


def publish(base, out):
    """The matched list for data/coalitions.json, which the apps fetch: at most once per verite map,
    and only when coalitions, core alliances or neutral holders differ from the file."""
    if out is base or not out.get('auto'):
        return None
    if (base.get('auto') or {}).get('map') == out['auto']['map']:
        return None
    return None if roster(base) == roster(out) else out


if __name__ == '__main__':
    import pathlib
    root = pathlib.Path(__file__).resolve().parent.parent
    base = json.loads((root / 'data' / 'coalitions.json').read_text(encoding='utf-8'))
    s = (root / 'data' / 'map.js').read_text(encoding='utf-8')
    m = json.loads(s[s.index('{'):s.rstrip().rstrip(';').rindex('}') + 1])
    pos = {r[0]: (r[5], r[7]) for r in m['s']}
    ua = {'User-Agent': 'CatsEye map builder', 'Content-Type': 'application/json'}
    get = lambda u, d=None: json.load(urllib.request.urlopen(urllib.request.Request(u, data=d, headers=ua), timeout=60))
    sov = get('https://esi.evetech.net/latest/sovereignty/map/?datasource=tranquility')
    ids = sorted({o['alliance_id'] for o in sov if o.get('alliance_id')})
    names = {}
    for n in range(0, len(ids), 900):
        for x in get('https://esi.evetech.net/latest/universe/names/?datasource=tranquility', json.dumps(ids[n:n + 900]).encode()):
            names[x['id']] = x['name']
    held = {o['system_id']: names[o['alliance_id']] for o in sov if o.get('alliance_id')}
    if len(sys.argv) > 1:
        img = png_rgb(pathlib.Path(sys.argv[1]).read_bytes())
        out, rep = match(base, img, held, pos, 'file')
    else:
        out, rep = run(base, held, pos)
    print('\n'.join(rep) or 'no changes')
    for c in out['coalitions']:
        print(c['key'], c['name'], c['members'])
