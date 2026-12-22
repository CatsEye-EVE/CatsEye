// The desktop shell: the files that reach players only inside a new exe, dmg, AppImage or .deb (Electron, the main
// process, preload, updater, packs, killmail worker and the build settings). Everything in web/ reaches them as a
// web pack (pack.js) as well.
// desktop-map/shell.json keeps "api", the shell generation that web packs are made for, and "sum", a SHA256 over
// the shell files as they were when api was last raised or confirmed. tests/pack.test.js fails when they differ.
//   node desktop-map/scripts/shell-sum.js           shows the sum and whether shell.json matches
//   node desktop-map/scripts/shell-sum.js --bump    raises api and records the sum: the usual answer to a shell change.
//                                                   The next release then goes out as a full download for everyone,
//                                                   since apps with the older shell no longer take its pack.
//   node desktop-map/scripts/shell-sum.js --write   records the sum and keeps api: only for a change that makes no
//                                                   difference to a running app (a comment, a test-only line)
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = path.resolve(__dirname, '..');
const FILES = ['main.js', 'preload.js', 'credentials.js', 'updater.js', 'pack.js', 'killers.js', 'killers-worker.js', 'package.json'];
const JSON_FILE = path.join(DIR, 'shell.json');

function sum(dir) {
  dir = dir || DIR;
  const h = crypto.createHash('sha256');
  for (const f of FILES) {
    let text = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n');   // a Windows checkout has CRLF
    if (f === 'package.json') { const j = JSON.parse(text); delete j.version; text = JSON.stringify(j); }   // the version moves every release
    h.update(f + '\0' + text + '\0');
  }
  return h.digest('hex');
}

if (require.main === module) {
  const cur = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8'));
  const now = sum();
  const arg = process.argv[2];
  if (arg === '--bump' || arg === '--write') {
    const next = { api: arg === '--bump' ? cur.api + 1 : cur.api, sum: now };
    fs.writeFileSync(JSON_FILE, JSON.stringify(next, null, 2) + '\n');
    console.log(`shell.json: api ${next.api}, sum ${now}`);
  } else {
    console.log(`api ${cur.api}\nrecorded ${cur.sum}\ncurrent  ${now}\n${cur.sum === now ? 'matches' : 'differs: run with --bump (or --write, see the top of this file)'}`);
    process.exit(cur.sum === now ? 0 : 1);
  }
}

module.exports = { sum, FILES };
