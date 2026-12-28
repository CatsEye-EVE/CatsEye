"""Sitemap for the Pages artifact. Dates come from the inputs, never the build clock."""
from datetime import date
from functools import cache
import hashlib
import json
from pathlib import Path
import re
import subprocess
from xml.sax.saxutils import escape


@cache
def changed(*paths):
    return subprocess.run(['git', 'log', '-1', '--format=%cs', '--', *paths],
                          capture_output=True, text=True, check=True).stdout.strip()


def page_date(content, previous, source, data=''):
    digest = hashlib.sha256(content).hexdigest()
    # A guide or translation edit can affect just one page of hundreds made by the same files.
    if previous and previous['hash'] == digest:
        return previous
    day = max(source, data)
    return {'hash': digest, 'date': date.fromisoformat(day).isoformat()}


def write_sitemap(site, base, langs, features):
    state = site.parent / 'site-dates.json'
    prior = json.loads(state.read_text()) if state.exists() else {}
    pages = {}

    def add(rel, paths, data='', scripts=()):
        if rel in pages:
            raise ValueError('Duplicate sitemap entry ' + rel)
        file = site / rel
        content = (file / 'index.html' if file.is_dir() else file).read_bytes()
        # The app embeds a table of lazy file hashes for *all* languages and tools.
        # Count the actual script of this tool, not unrelated hash and CSP updates.
        content = re.sub(rb'<script>window\.WC_HASH = .*?</script>|sha256-[^\']+|\?v=[a-f0-9]{10}', b'', content)
        for script in scripts:
            code = (site / script).read_bytes()
            if script == 'data/map_live.js':
                # A new extraction time by itself does not change the map.
                code = re.sub(rb'"generated":"[^"]+"', b'', code, count=1)
            content += code
        pages[rel] = page_date(content, prior.get(rel), changed(*paths, *scripts), data)

    with (site / 'data/map_live.js').open(encoding='utf-8') as f:
        snapshot = re.search(r'"generated":"(\d{4}-\d\d-\d\d)T', f.read(256))[1]
    ranking = json.loads((site / 'data/lprank.json').read_text(encoding='utf-8'))['day']
    generator = 'tools/feature_pages.js'
    shared = [generator, 'app/i18n.js']
    add('', ['map.html', *shared], snapshot, ['data/map.js', 'data/map_live.js', 'app/map.js'])
    add('about.html', ['about.html', 'assets/brand', *shared], scripts=['app/about.js'])
    for name, tool in [('appraisal', 'appraisal'), ('gank', 'gank'), ('wormholes', 'whref'), ('pi', 'pi')]:
        add(name + '.html', [name + '.html'], scripts=['app/dscan-page.js', 'app/' + tool + '.js'])
    for lang in langs:
        add(f'guide-{lang}.html', ['guide.html', 'tools/guide_pages.js', f'app/guide-{lang}.js',
                                    'assets/guide', generator], scripts=['app/guide.js'])
    for rel in features['files']:
        assert re.fullmatch(r'tools/(?:[a-z-]+/)*', rel), rel
        parts = rel.rstrip('/').split('/')
        lang = parts[-1] if parts[-1] in langs else 'en'
        slug = parts[1] if len(parts) > 1 and parts[1] not in langs else ''
        paths = shared.copy()
        pilot = Path('tools') / slug / 'index.html'
        if lang == 'en' and pilot.is_file():
            paths.append(str(pilot))
        elif slug == 'start' or (slug and slug not in features['groups']):
            paths.append(f'app/guide-{lang}.js')
        scripts = []
        data = ranking if slug == 'lp-store-calculator' else ''
        if slug in features['checks']:
            paths.extend(['tools/route-check-text.js', 'tools/route-check.css'])
            # The map build supplies the system graph and gate positions. Their version
            # tags are stripped from the HTML above, so include the files this check reads.
            suffix = '-' + lang if lang in ('ko', 'ja') else ''
            scripts = ['tools/route-check.js', f'tools/route-data{suffix}.js']
            data = snapshot
            if features['checks'][slug] == 'route':
                scripts.extend(['app/route.js', 'app/gate-risk.js', 'app/killfeed.js', 'data/gates.js'])
        add(rel, paths, data, scripts)
    rows = (f'  <url><loc>{escape(base + rel)}</loc><lastmod>{row["date"]}</lastmod></url>\n'
            for rel, row in pages.items())
    (site / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                                      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                                      ''.join(rows) + '</urlset>\n', encoding='utf-8')
    state.write_text(json.dumps(pages))
