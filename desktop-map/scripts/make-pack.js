// The web pack for this version, from web/ as prepare-web left it: release/CatsEye-<v>-web.pack and
// release/CatsEye-<v>-web.json (pack.js has the format). build.yml signs the .json with tools/sign-sums.js and puts
// all three files on the Release. node scripts/make-pack.js [output folder]
'use strict';
const fs = require('fs');
const path = require('path');
const Pack = require('../pack');

const dir = path.resolve(__dirname, '..');
const web = path.join(dir, 'web');
const out = process.argv[2] ? path.resolve(process.argv[2]) : path.join(dir, 'release');
const version = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;
const shell = JSON.parse(fs.readFileSync(path.join(dir, 'shell.json'), 'utf8')).api;
if (require(path.join(web, 'app', 'version.js')) !== version) { console.error(`web/app/version.js is not ${version}: run prepare-web first`); process.exit(1); }

const { manifest, pack } = Pack.buildPack(web, { version, shell }, fs);
const n = Pack.packFiles(version);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, n.pack), pack);
fs.writeFileSync(path.join(out, n.manifest), manifest);
const m = JSON.parse(manifest);
console.log(`${n.pack}: ${m.files.length} files, ${(pack.length / 1048576).toFixed(1)} MB, shell api ${shell}`);
