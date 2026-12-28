'use strict';
// Builds the public site the way .github/workflows/pages.yml does (its own Python step, run on the files here) and
// lets tools/check_site.py look at it: a broken link or heading would otherwise stop the deploy of a release.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..'), BASE = 'https://catseye-eve.github.io/CatsEye/';
const PY = ['python3', 'python'].find((p) => spawnSync(p, ['-c', 'import sys; sys.exit(sys.version_info < (3, 9))']).status === 0);

test('the site builds as the workflow builds it and passes its checks', { skip: !PY && 'needs Python' }, () => {
  const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8').replace(/\r\n/g, '\n');
  const start = '          python3 - "$base" <<\'PY\'\n', at = yml.indexOf(start), end = yml.indexOf('\n          PY\n', at);
  assert.ok(at > 0 && end > at, 'the Python step of pages.yml');
  const code = yml.slice(at + start.length, end).split('\n').map((l) => l.slice(10)).join('\n');
  const files = /cp -r (.+) _site\/\n/.exec(yml)[1].split(' ');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cats-eye-site-')), site = path.join(tmp, '_site');
  const run = (cmd, args, input) => {
    const r = spawnSync(cmd, args, { cwd: ROOT, input, encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, PYTHONUTF8: '1' } });
    assert.equal(r.status, 0, [cmd, ...args].join(' ') + '\n' + r.stdout + r.stderr);
    return r.stdout;
  };
  try {
    fs.mkdirSync(site);
    for (const f of files) fs.cpSync(path.join(ROOT, f), path.join(site, f), { recursive: true });
    fs.writeFileSync(path.join(site, 'assets/brand/cats-eye-streamer-kit.zip'), '');   // zipped by the step before
    run(process.execPath, ['tools/split_i18n.js', site]);
    assert.ok(code.includes("Path('_site')"));
    run(PY, ['-', BASE], code.replace("Path('_site')", 'Path(' + JSON.stringify(site) + ')'));
    for (const lang of ['', '-ko', '-en', '-ru', '-ja', '-de', '-es', '-fr']) {
      const file = 'guide' + lang + '.html';
      const html = fs.readFileSync(path.join(site, file), 'utf8');
      const policy = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
      assert.match(policy, /img-src 'self';/, file);
      assert.match(policy, /connect-src 'none';/, file);
    }
    const read = f => fs.readFileSync(path.join(site, f), 'utf8');
    const map = read('index.html'), about = read('about.html');
    assert.equal(map, read('map.html'));
    const fallback = map.match(/<noscript>([^]*?)<\/noscript>/);
    assert.ok(fallback && fallback[1].includes('overflow:auto'), 'scrollable map fallback');
    assert.ok(read('guide.html').includes('id="route"'), 'guide alias works without scripting');
    const alias = read('guide.html');
    assert.ok(!alias.includes('data-guide="en"'), 'the generic guide still uses the saved language');
    assert.ok(alias.includes('rel="canonical" href="' + BASE + 'guide-en.html"'));
    const toc = h => h.match(/<nav class="g-toc"[^>]*>([^]*?)<\/nav>/)[1];
    assert.ok(toc(alias).includes('href="#route"'), 'the script-free contents link to the route section');
    assert.equal(toc(alias), toc(read('guide-en.html')));
    const sitemap = read('sitemap.xml');
    for (const [i, lang] of ['ko','en','ru','ja','de','es','fr'].entries()) {
      const suffix = lang === 'en' ? '' : lang + '/';
      const guide = read('guide-' + lang + '.html');
      assert.ok(guide.includes('href="' + BASE + 'tools/' + suffix + '"'));
      for (const home of [map, about]) {
        const nav = home.match(new RegExp('<nav class="site-home" lang="' + lang + '">([^]*?)</nav>'));
        assert.ok(nav && nav[1].includes(require('../app/i18n')['site.home'][i]), lang);
        for (const group of ['start','routes','wormholes','trade','intel','industry']) {
          const url = BASE + 'tools/' + group + '/' + suffix;
          assert.ok(nav[1].includes('href="' + url + '"'), url);
          assert.ok(sitemap.includes('<loc>' + url + '</loc>'), url);
          if (lang === 'en') assert.ok(fallback[1].includes('href="' + url + '"'), url);
        }
      }
    }
    assert.ok(!sitemap.includes('<loc>'+BASE+'guide.html</loc>'));
    assert.ok(!sitemap.includes('<loc>'+BASE+'map.html</loc>'));
    assert.match(run(PY, ['tools/check_site.py', site, BASE]), /^Validated \d+ sitemap entries/);
    // Reuse the generated pages. Only the live map changes, first its extraction time, then its content.
    run(PY, ['-', site, BASE], `
from pathlib import Path
import json, sys
from tools import site_sitemap as sm
site = Path(sys.argv[1])
state = site.parent / 'site-dates.json'
sm.changed = lambda *paths: '2026-09-01'
live = site / 'data/map_live.js'
for snapshot, value, expected in [('12', 1, '12'), ('13', 1, '12'), ('14', 2, '14')]:
    live.write_text('window.WC_LIVE={"generated":"2026-09-' + snapshot + 'T09:00Z","v":' + str(value) + '};')
    sm.write_sitemap(site, sys.argv[2], [], {'files': []})
    assert json.loads(state.read_text())['']['date'] == '2026-09-' + expected
`);
    // A new map snapshot alone must not redate the route pages. Gate positions and the
    // localized graph used by the check can change without a change to the instructions.
    run(PY, ['-', site, BASE], `
from pathlib import Path
import json, sys
from tools import site_sitemap as sm
site = Path(sys.argv[1])
sm.changed = lambda *paths: '2026-09-12'
route, ko, jump = 'tools/route-planner/', 'tools/route-planner/ko/', 'tools/capital-jump-planner/'
features = {'files': [route, ko, jump], 'checks': {'route-planner': 'route', 'capital-jump-planner': 'jump'}, 'groups': []}
def dates(day):
    (site / 'data/map_live.js').write_text('window.WC_LIVE={"generated":"2026-09-' + day + 'T09:00Z"};')
    sm.write_sitemap(site, sys.argv[2], ['ko'], features)
    state = json.loads((site.parent / 'site-dates.json').read_text())
    return [state[key]['date'][-2:] for key in (route, ko, jump)]
assert dates('12') == ['12', '12', '12']
assert dates('13') == ['12', '12', '12']
(site / 'tools/route-data-ko.js').write_text('window.WC_ROUTES={"n":["지타"]};')
assert dates('14') == ['12', '14', '12']
(site / 'data/gates.js').write_text('window.WC_GATES={"g":[]};')
assert dates('15') == ['15', '15', '12']
assert dates('16') == ['15', '15', '12']
(site / 'data/map.js').write_text('window.WC_MAP={"g":[]};')
assert dates('17') == ['15', '15', '12']
assert json.loads((site.parent / 'site-dates.json').read_text())['']['date'] == '2026-09-17'
`);
    fs.writeFileSync(path.join(site, 'sitemap.xml'), sitemap);
    const homePath = path.join(site, 'index.html');
    for (const duplicate of ['<title>Second title</title>', '<meta name="description" content="Second description">']) {
      fs.writeFileSync(homePath, map.replace('</head>', duplicate + '</head>'));
      const bad = spawnSync(PY, ['tools/check_site.py', site, BASE], {cwd:ROOT, encoding:'utf8'});
      assert.notEqual(bad.status, 0);
      assert.match(bad.stderr, /Expected one title and one description/);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('unchanged content retains its date across builds and LP data can advance it independently', { skip: !PY && 'needs Python' }, () => {
  const r = spawnSync(PY, ['-c', `
from tools.site_sitemap import page_date
row = None
for text, source, data, expected in [
    ('initial', '2026-09-12', '', '2026-09-12'),
    ('initial', '2026-09-15', '', '2026-09-12'),
    ('new words', '2026-09-17', '', '2026-09-17'),
    ('regional volume', '2026-09-17', '2026-09-18', '2026-09-18'),
    ('regional volume', '2026-09-19', '2026-09-18', '2026-09-18')]:
    row = page_date(text.encode(), row, source, data)
    assert row['date'] == expected, row
try:
    page_date(b'no history', None, '', '')
    raise AssertionError('invented modification date')
except ValueError:
    pass
`], {cwd: ROOT, encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
});
