'use strict';
// The in-app patch notice follows the site's data/patches.json, which pages.yml cuts at the latest published
// release. The release is made by build.yml after the push build of the site has usually finished, so build.yml
// has to rebuild the site once the release exists, and check that the notice moved.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// the lines of one top-level job in a workflow file
function job(yml, name) {
  const lines = yml.split('\n'), at = lines.indexOf('  ' + name + ':');
  assert.ok(at >= 0, 'job ' + name);
  const end = lines.findIndex((l, i) => i > at && /^  [\w-]+:\s*$/.test(l));
  return lines.slice(at, end < 0 ? undefined : end).join('\n');
}

test('manual desktop builds can only release from main', () => {
  const build = read('.github/workflows/build.yml');
  assert.match(job(build, 'windows'), /^    if: github\.ref == 'refs\/heads\/main'$/m);
});

test('a new release rebuilds the site and waits for its notice', () => {
  const build = read('.github/workflows/build.yml'), site = job(build, 'site-notice');
  assert.match(site, /needs: windows/);
  assert.match(site, /if: needs\.windows\.outputs\.published == 'true'/);
  assert.match(site, /actions: write/);
  assert.match(site, /TAG: \$\{\{ needs\.windows\.outputs\.tag \}\}/);
  assert.match(site, /gh workflow run pages\.yml --ref main/);
  // it reads the field release-notice.js writes and compares it with this release's version
  assert.match(site, /data\/patches\.json/);
  assert.match(site, /\.published/);
  assert.match(site, /want="\$\{TAG#v\}"/);
  assert.match(site, /exit 1/);
  // the release step that sets the outputs is still there
  assert.match(job(build, 'windows'), /echo "published=true" >> "\$GITHUB_OUTPUT"/);
});

test('the site can be dispatched and stamps the published version', () => {
  const pages = read('.github/workflows/pages.yml');
  assert.match(pages, /^  workflow_dispatch:/m);
  assert.match(pages, /releases\/latest/);
  assert.match(pages, /node tools\/release-notice\.js _site\/data/);
  const build = require('../tools/release-notice');
  const rows = require('../data/patches.json').patches, p = rows[0];
  const out = build({ patches: rows }, { notices: [] },
    { tag_name: 'v' + p.v, html_url: p.url, published_at: p.date, draft: false, prerelease: false });
  assert.equal(out.history.published, p.v);
  assert.equal(out.banners.notices[0].id, 'patch-' + p.v);
});
