#!/usr/bin/env python3
"""Copy the notice repository (banners.json and its pictures) into data/ and assets/banners/.

    python3 tools/pull_notice.py [OWNER/NAME]

The admin window edits OWNER/notice; apps up to 3.3 read data/banners.json from the site, so the
site build copies it here. Without an argument the owner comes from REPO in app/live.js. The copy in
the repository stays when the download fails or the file does not look like a notice list.
"""
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PIC = re.compile(r'^assets/banners/[a-z0-9._-]+\.(png|jpe?g|webp|gif)$')
MAX = 2 * 1024 * 1024


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': "Cat's Eye site build"})
    with urllib.request.urlopen(req, timeout=30) as r:
        body = r.read(MAX + 1)
    if len(body) > MAX:
        raise ValueError('too large: ' + url)
    return body


def valid(doc):
    return (isinstance(doc, dict) and isinstance(doc.get('unlimited', []), list) and
            all(isinstance(doc.get(k), list) and all(isinstance(x, dict) for x in doc[k])
                for k in ('items', 'notices')))


def pictures(doc):
    out = []
    for x in doc.get('items', []) + doc.get('notices', []):
        img = x.get('img') if isinstance(x, dict) else None
        if isinstance(img, str) and PIC.match(img) and img not in out:
            out.append(img)
    return out


def main():
    repo = sys.argv[1] if len(sys.argv) > 1 else None
    if not repo:
        m = re.search(r"var REPO = '([^']+)';", (ROOT / 'app' / 'live.js').read_text(encoding='utf-8'))
        repo = m.group(1).split('/')[0] + '/notice'
    if not re.fullmatch(r'[A-Za-z0-9-]+/[A-Za-z0-9._-]+', repo):
        print('bad repository name', repo)
        return 2
    raw = f'https://raw.githubusercontent.com/{repo}/main/'
    try:
        text = get(raw + 'banners.json').decode('utf-8')
        doc = json.loads(text)
    except (OSError, ValueError) as e:
        print(f'{repo}: {e}; kept the previous copy')
        return 1
    if not valid(doc):
        print('banners.json has no items and notices; kept the previous copy')
        return 1
    if doc.get('v', 1) != 1:
        return 1
    # Pages adds the verified release notice after copying operational content.
    doc['at'] = int(time.time())
    doc['notices'] = [n for n in doc['notices'] if isinstance(n, dict) and not str(n.get('id', '')).lower().startswith('patch-')]
    text = json.dumps(doc, ensure_ascii=False, indent=1) + '\n'
    got = 0
    for img in pictures(doc):
        dest = ROOT / img
        if dest.is_file():
            continue
        try:
            body = get(raw + img)
            if not body:
                raise ValueError('empty picture')
        except (OSError, ValueError) as e:
            print(f'{img}: {e}; kept the previous copy')
            return 1
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(body)
        got += 1
    (ROOT / 'data' / 'banners.json').write_text(text, encoding='utf-8')
    print(f'banners.json from {repo}: {len(doc["items"])} banners, {len(doc["notices"])} notices, {got} new pictures')
    return 0


if __name__ == '__main__':
    sys.exit(main())
