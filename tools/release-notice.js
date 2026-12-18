'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {releaseNotice, mergeNotices} = require('../app/promo.js');

function build(history, banners, latest) {
  if (!latest || latest.draft !== false || latest.prerelease !== false || !latest.published_at ||
      !/^v\d+\.\d+\.\d+$/.test(latest.tag_name)) throw Error('No stable release');
  const published = latest.tag_name.slice(1);
  const start = history.patches.findIndex(p => p.v === published);
  if (start < 0) throw Error('Missing release in patch history');
  const patches = history.patches.slice(start);
  const doc = {...history, published, patches};
  const notice = releaseNotice(doc);
  if (notice.url !== latest.html_url) throw Error('Unexpected release URL');
  // what the app needs for the notice alone (app/promo.js reads it at start and every 15 minutes): the published
  // row and, for a major release, the rows its recap names; the full history is read only when the log opens
  const recap = patches[0].recap || [];
  const release = {...history, published, patches: [patches[0], ...patches.filter(p => recap.includes(p.v))]};
  if (JSON.stringify(releaseNotice(release)) !== JSON.stringify(notice)) throw Error('Release file differs from the history');
  return {history: doc, release, banners: {...banners, notices: mergeNotices(banners.notices, notice)}};
}
module.exports = build;

if (require.main === module) {
  const [dir, release] = process.argv.slice(2);
  const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
  const h = path.join(dir, 'patches.json'), b = path.join(dir, 'banners.json');
  const result = build(read(h), read(b), read(release));
  for (const [file, json] of [[h,result.history],[b,result.banners]]) fs.writeFileSync(file, JSON.stringify(json, null, 1) + '\n');
  fs.writeFileSync(path.join(dir, 'release.json'), JSON.stringify(result.release) + '\n');
  console.log('Published notice', result.history.published);
}
