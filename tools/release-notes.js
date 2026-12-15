// Render the GitHub release highlights from the same source as in-app patch history.
'use strict';

const fs = require('node:fs');
const history = require('../data/patches.json');

function highlights(version, patches = history.patches) {
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error('Expected a release version in x.y.z form');
  }
  const [entry, duplicate] = patches.filter(patch => patch.v === version);
  if (!entry || duplicate) throw new Error('Expected exactly one patch entry for ' + version);
  const sections = [['ko', '변경 사항'], ['en', "What's new"]].map(([lang, heading]) => {
    const title = entry.title?.[lang]?.trim();
    const lines = entry.text?.[lang]?.trim().split(/\r?\n/).map(line =>
      line.trim().replace(/^(?:[·•*-])\s*/, '').trim()).filter(Boolean);
    if (!title || !lines?.length) throw new Error('Missing ' + lang + ' patch notes for ' + version);
    return ['## ' + heading, '', '### ' + title, '', ...lines.map(line => '- ' + line)].join('\n');
  });
  return '<!-- catseye-patch-notes:v' + version + ' -->\n\n' + sections.join('\n\n') + '\n\n';
}

function backfill(version, release, patches = history.patches) {
  const { body, tagName, isDraft, isPrerelease } = release;
  if (tagName !== 'v' + version || isDraft !== false || isPrerelease !== false) return '';
  // Touch only the known install-only generated template; never overwrite hand-written notes.
  const expectedOpening = 'Windows 10/11, 64-bit. Download `CatsEye-' + version + '.exe` and run it, nothing to install.';
  if (typeof body !== 'string' || !body.startsWith(expectedOpening) ||
      /<!-- catseye-patch-notes:|^#{1,6}\s/m.test(body)) return '';
  return highlights(version, patches) + '---\n\n' + body;
}

module.exports = { highlights, backfill };

if (require.main === module) {
  const [version, existingRelease] = process.argv.slice(2);
  process.stdout.write(existingRelease
    ? backfill(version, JSON.parse(fs.readFileSync(existingRelease, 'utf8')))
    : highlights(version) + '---\n\n');
}
