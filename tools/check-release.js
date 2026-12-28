// Check the release against tags before either the site or the desktop app ships.
// Compare the whole change since the tag, including on scheduled Pages rebuilds.
'use strict';
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

function catalogueDate(root, file) {
  const source = path.join(root, 'data', file);
  if (!fs.existsSync(source)) return;
  const text = fs.readFileSync(source, 'utf8');
  return (text.match(/"sde"\s*:\s*"(\d{4}-\d{2}-\d{2})"/) || [])[1];
}

function warnCatalogue(root) {
  const items = catalogueDate(root, 'items.js');
  const latest = ['lpstore.js', 'reproc.js'].map(file => catalogueDate(root, file)).filter(Boolean).sort().pop();
  if (items < latest) console.warn('Desktop catalogue uses SDE ' + items + '. Refresh data/items.js for SDE ' + latest + ' before release.');
}

function checkRelease(root, version, history) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const tag = git('tag', '--sort=-version:refname', '--list', 'v*').split('\n')
    .find(t => /^v\d+\.\d+\.\d+$/.test(t));
  if (!tag) throw new Error('No release tag found. Fetch the release tags before checking.');
  const base = tag.slice(1);
  if (history[0]?.v !== version) throw new Error('Add the current version to data/patches.json.');
  if (version === base) {
    // The guide, About page, notices and scheduled data refreshes ship independently.
    const changed = git('diff', '--name-only', '--no-renames', tag, 'HEAD', '--',
      'map.html', 'app/', 'desktop-map/', 'data/*.js', 'assets/fonts/', 'assets/icon-192.png',
      'assets/favicon-32.png', ':(exclude)app/guide*.js', ':(exclude)app/about.js');
    if (changed) throw new Error(`App changes still use ${tag}. Bump the version and add patch notes.\n${changed}`);
    return;
  }

  const [major, minor, patch] = base.split('.').map(Number);
  const nextMajor = `${major + 1}.0.0`;
  if (version === nextMajor) {
    const approval = git('log', '-1', '--format=%(trailers:key=Owner-Approved-Major,valueonly)',
      tag + '..HEAD', '--', 'app/version.js');
    if (approval !== version) throw new Error(`Get owner approval for ${version} and record it on the version commit.`);
  } else if (version !== `${major}.${minor + 1}.0` && version !== `${major}.${minor}.${patch + 1}`) {
    throw new Error(`Invalid release step from ${tag} to ${version}. Use tools/bump_version.py.`);
  }
  if (history[1]?.v !== base) throw new Error(`Keep the previous ${tag} entry directly after the new patch notes.`);
}

if (require.main === module) {
  warnCatalogue(path.resolve(__dirname, '..'));
  const version = require('../app/version.js');
  checkRelease(path.resolve(__dirname, '..'), version, require('../data/patches.json').patches);
  console.log('Release check passed for ' + version);
}
module.exports = { checkRelease, catalogueDate, warnCatalogue };
