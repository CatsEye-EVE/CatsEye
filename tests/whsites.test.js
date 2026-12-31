// data/whsites.js and the sleeper sites tab of the wormhole reference (app/whref.js), from the Wormhole Site Guide sheet
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { read } = require('./helpers');

global.window = global.window || {};
require('../data/whsites.js');
const D = window.WC_WHSITES;
const T = require('../app/i18n.js');
const R = require('../app/whref.js');
const SRC = read('app/whref.js');

test('the data credits and links the sheet it came from', () => {
  assert.match(D.src.url, /^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/2PACX-1vSaCHnBRDw8Ki6nuamMzQv3InN978Zh7F6RcwlYdJHnlQkDrrdz5zrG3Of_8eoyxeqJimMHt9-7GjLn\//);
  assert.match(D.src.at, /^\d{4}-\d\d-\d\d$/);
  assert.match(read('data/whsites.js'), /Rykki Atruin.*Karr.*Grubu Niminenson/);
  const readme = read('tools/whsites/README.md');
  for (const who of ['Rykki Atruin', 'Karr', 'Grubu Niminenson']) assert.ok(readme.includes(who), who + ' credited in the README');
  for (const l of T['ws.src']) assert.match(l, /Rykki Atruin.*Karr.*Grubu Niminenson.*\{0\}/);
});

test('the raw tabs of the sheet are kept in the repository', () => {
  const raw = fs.readdirSync(path.join(__dirname, '..', 'tools/whsites/raw')).filter((f) => f.endsWith('.csv'));
  for (const tab of ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'Gas', 'Ore', 'Drifter', 'Avenger', 'SleeperData', 'Update']) assert.ok(raw.includes(tab + '.csv'), tab);
});

test('every class has its sites, and gas, ore and the capital escalations are there', () => {
  const by = {};
  for (const s of D.sites) by[s.c] = (by[s.c] || 0) + 1;
  for (const c of [1, 2, 3, 4, 5, 6]) assert.ok(by[c] >= 8, 'C' + c + ' has ' + by[c]);
  assert.ok(by.gas >= 9 && by.ore >= 12);
  assert.strictEqual(D.caps.length, 3);
  assert.ok(D.sites.some((s) => s.n === 'Perimeter Ambush Point' && s.c === 1 && s.k === 'anom'));
});

test('every site row is well formed and names sleepers the data knows', () => {
  const tags = new Set(['', 'trig', 'first', 'atk', 'dta', 'opt']);
  for (const s of D.sites) {
    assert.ok(['anom', 'relic', 'data', 'gas', 'ore'].includes(s.k), s.n);
    assert.ok(s.loot >= 0 && isFinite(s.ie), s.n);
    assert.ok(Array.isArray(s.waves) && s.waves.length, s.n + ' has waves');
    for (const w of s.waves) {
      assert.match(w[0], /^(Wave \d+|Defenders)$/);
      assert.strictEqual(w[2].length, 7, s.n + ' ' + w[0] + ' totals');
      for (const n of w[1]) {
        assert.ok(n[0] >= 1, s.n + ' quantity');
        assert.ok(D.npc[n[1]], n[1] + ' (' + s.n + ') in npc');
        assert.ok(tags.has(n[2]), n[2]);
      }
    }
    if (s.k === 'gas' || s.k === 'ore') assert.ok(Array.isArray(s.res) && s.val >= 0, s.n + ' resources');
  }
  // the sheet leaves the shattered ore fields empty; every other gas and ore site lists what it holds
  const res = D.sites.filter((s) => s.k === 'gas' || s.k === 'ore');
  assert.deepStrictEqual(res.filter((s) => !s.res.length).map((s) => s.n).filter((n) => !/^Shattered /.test(n)), []);
  assert.ok(res.filter((s) => s.val > 0).length >= 18);
  for (const [n, x] of Object.entries(D.npc)) {
    assert.ok(['F', 'C', 'B', 'T'].includes(x[0]), n + ' size');
    assert.strictEqual(x.length, 12, n);
  }
  for (const c of D.caps) assert.ok(c.loot > 0 && c.ehp[0] <= c.ehp[1] && c.hp.length >= 2 && c.npc.length === 10, c.n);
});

test('the reference has a sleeper sites tab, and a link that opens it', () => {
  assert.ok(R.TABS.includes('sites'));
  assert.match(read('app/map.js'), /#utab-\([^)]*\|wh\|[^)]*\)\(\?:-\([^)]*\|sites\|/);
  assert.match(SRC, /api\.loadScript\('data\/whsites\.js'\)/);
});

test('every text the sleeper tab shows is there in seven languages', () => {
  const keys = new Set(['wr.tab.sites']);
  for (const m of SRC.matchAll(/t\('(ws\.[\w.]*\w)'/g)) keys.add(m[1]);
  for (const k of ['gas', 'ore', 'cap', 'scram', 'web', 'neut', 'rr', 'cap.avenger', 'cap.recon', 'cap.response']) keys.add('ws.' + k);
  for (const k of ['anom', 'relic', 'data', 'gas', 'ore']) keys.add('ws.k.' + k);
  for (const k of ['trig', 'first', 'atk', 'dta', 'opt']) { keys.add('ws.t.' + k); keys.add('ws.tip.' + k); }
  for (const k of ['F', 'C', 'B', 'T']) keys.add('ws.sz.' + k);
  for (const k of keys) {
    assert.ok(T[k], k + ' missing');
    assert.strictEqual(T[k].length, 7, k);
    assert.ok(T[k].every((x) => typeof x === 'string' && x.trim()), k + ' has an empty language');
  }
});

test('the sleeper tab has its styles', () => {
  const css = read('app/map.css');
  for (const c of ['ws-src', 'ws-site', 'ws-kind', 'ws-loot', 'ws-tag-trig', 'ws-tag-dta', 'ws-tag-opt', 'ws-cap', 'ws-capd']) assert.ok(css.includes('.' + c), c);
});

let py = false;
try { execFileSync('python3', ['--version'], { stdio: 'ignore' }); py = true; } catch (e) { /* no python here */ }
test('the builder makes data/whsites.js again from the raw tabs', { skip: !py && 'python3 not found' }, () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'whs-')), 'whsites.js');
  const root = path.join(__dirname, '..');
  execFileSync('python3', ['tools/build_whsites.py', '--out', out], { cwd: root, stdio: 'ignore' });
  assert.strictEqual(fs.readFileSync(out, 'utf8'), read('data/whsites.js'));
});

test('a bad tab leaves every raw CSV and the guide untouched', { skip: !py && 'python3 not found' }, () => {
  execFileSync('python3', ['-B', '-c', `
import io, sys, tempfile
from pathlib import Path
from tools import build_whsites as w

source = Path('tools/whsites/raw')
tabs = {name: (source / (name + '.csv')).read_bytes() for _, name in w.TABS}
with tempfile.TemporaryDirectory() as tmp:
    raw = Path(tmp)
    out = raw / 'guide.js'
    sys.argv = ['build_whsites', '--fetch', '--raw', tmp, '--out', str(out)]
    for name in tabs:
        (raw / (name + '.csv')).write_bytes(b'old')
    out.write_bytes(b'guide')
    before = {f: f.read_bytes() for f in raw.iterdir()}
    for bad in [*tabs, 'short C5', None]:
        replies = dict(tabs)
        if bad == 'short C5':
            replies['C5'] = tabs['C5'][:500]
        elif bad:
            replies[bad] = b'<html>unavailable</html>'
        urls = {gid: replies[name] for gid, name in w.TABS}
        w.urllib.request.urlopen = lambda url, timeout: io.BytesIO(urls[url.split('gid=')[1].split('&')[0]])
        try:
            w.main()
        except SystemExit as e:
            assert bad and e.code
            assert {f: f.read_bytes() for f in raw.iterdir()} == before, bad
        else:
            assert not bad, bad
            assert out.read_text() == Path('data/whsites.js').read_text()
            assert all((raw / (n + '.csv')).read_bytes() == b for n, b in tabs.items())
`], { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'ignore', 'pipe'] });
});
