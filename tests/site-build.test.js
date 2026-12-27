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
    assert.match(run(PY, ['tools/check_site.py', site, BASE]), /^Validated \d+ sitemap entries/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
