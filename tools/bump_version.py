#!/usr/bin/env python3
"""Set Cat's Eye's version in every place that carries it.

    python3 tools/bump_version.py 3.8.2       # a version
    python3 tools/bump_version.py patch       # 3.8.1 -> 3.8.2 (or minor for 3.9.0)
    python3 tools/bump_version.py major --approved-major 4.0.0  # only after owner approval
    python3 tools/bump_version.py --check     # only report whether the three agree

Files
  app/version.js                 header chip and window title (web and desktop)
  desktop-map/package.json       "version"
  desktop-map/package-lock.json  "version" and packages[""].version

A new version in desktop-map/package.json makes .github/workflows/build.yml publish a GitHub Release once it
reaches main, so bump on a branch and merge only when the release should go out. tests/version.test.js checks
that the three agree.
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / 'app' / 'version.js'
PKG = ROOT / 'desktop-map' / 'package.json'
LOCK = ROOT / 'desktop-map' / 'package-lock.json'
SEMVER = re.compile(r'^(\d+)\.(\d+)\.(\d+)$')
WEB_RE = re.compile(r"\}\)\('(\d+\.\d+\.\d+)'\);")


def current():
    web = WEB_RE.search(WEB.read_text(encoding='utf-8'))
    pkg = json.loads(PKG.read_text(encoding='utf-8'))
    lock = json.loads(LOCK.read_text(encoding='utf-8'))
    return {'app/version.js': web.group(1) if web else None, 'package.json': pkg.get('version'),
            'package-lock.json': lock.get('version'), 'package-lock.json packages[""]': lock['packages'][''].get('version')}


def next_version(now, how):
    if SEMVER.match(how):
        return how
    m = SEMVER.match(now or '')
    if not m:
        sys.exit(f'current version {now!r} is not x.y.z; give the new version in full')
    major, minor, patch = map(int, m.groups())
    if how == 'major':
        return f'{major + 1}.0.0'
    if how == 'minor':
        return f'{major}.{minor + 1}.0'
    if how == 'patch':
        return f'{major}.{minor}.{patch + 1}'
    sys.exit(f'{how!r}: give x.y.z, major, minor or patch')


def set_json_version(path, version, lock=False):
    """Change only the version lines, so the rest of the file (and its diff) stays as it is."""
    text = path.read_text(encoding='utf-8')
    # the first "version" is the top-level one in both files; in the lock file the second is packages[""]
    count = 2 if lock else 1
    text, n = re.subn(r'("version":\s*")\d+\.\d+\.\d+(")', lambda m: m.group(1) + version + m.group(2), text, count=count)
    if n != count:
        sys.exit(f'{path.relative_to(ROOT)}: expected {count} version line(s), found {n}')
    path.write_text(text, encoding='utf-8')


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('version', nargs='?', help='x.y.z, or major / minor / patch')
    ap.add_argument('--check', action='store_true', help='only check that the files agree')
    ap.add_argument('--approved-major', metavar='X.Y.Z', help='record the exact major version approved by the owner')
    args = ap.parse_args()
    now = current()
    if args.check or not args.version:
        for k, v in now.items():
            print(f'{k:32} {v}')
        same = len(set(now.values())) == 1
        print('same everywhere' if same else 'NOT the same')
        sys.exit(0 if same else 1)
    base = now['package.json']
    if set(now.values()) != {base} or not SEMVER.fullmatch(base or ''):
        ap.error('fix inconsistent version files before bumping')
    new = next_version(base, args.version)
    if new == next_version(base, 'major'):
        if args.approved_major != new:
            ap.error(f'ask the owner first, then use --approved-major {new}')
        print(f'Include this trailer on the version commit: Owner-Approved-Major: {new}')
    elif new not in (next_version(base, 'patch'), next_version(base, 'minor')):
        ap.error(f'expected a single patch, minor or approved major step from {base}')
    text = WEB.read_text(encoding='utf-8')
    text, n = WEB_RE.subn(f"}})('{new}');", text)
    if n != 1:
        sys.exit('app/version.js: version line not found')
    WEB.write_text(text, encoding='utf-8')
    set_json_version(PKG, new)
    set_json_version(LOCK, new, lock=True)
    after = current()
    if set(after.values()) != {new}:
        sys.exit(f'not all files changed: {after}')
    print(f'{base} -> {new} in app/version.js, desktop-map/package.json and package-lock.json')
    print('Merging this to main publishes a desktop Release (build.yml).')


if __name__ == '__main__':
    main()
