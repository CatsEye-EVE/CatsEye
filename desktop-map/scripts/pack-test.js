// Sets up a web pack for a start check from source (test.yml): builds a pack from web/ one patch version above the
// app, signs it with a throwaway key, installs it in the profile folder the app uses when run from source, and prints
// that key. Then: CATSEYE_PACK_TEST_KEY=<key> npx electron . --start-test   (says "from pack").
//   node scripts/pack-test.js           a working pack
//   node scripts/pack-test.js --broken  a pack whose page never starts: with CATSEYE_PACK_READY_MS=5000 the app
//                                       marks it bad and loads the built-in page ("from built-in")
//   node scripts/pack-test.js --state   prints the pack folder's state.json
//   node scripts/pack-test.js --clean   removes the test packs
// A packaged app ignores CATSEYE_PACK_TEST_KEY and CATSEYE_PACK_READY_MS (main.js).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const Pack = require('../pack');

const dir = path.resolve(__dirname, '..');
const web = path.join(dir, 'web');
const name = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).productName;
// Electron's userData for this app name: %APPDATA%, ~/Library/Application Support or $XDG_CONFIG_HOME (~/.config)
function userData() {
  const home = os.homedir();
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), name);
  if (process.platform === 'darwin') return path.join(home, 'Library', 'Application Support', name);
  return path.join(process.env.XDG_CONFIG_HOME || path.join(home, '.config'), name);
}
const packs = path.join(userData(), 'pack');
const arg = process.argv[2] || '';

if (arg === '--clean') { fs.rmSync(packs, { recursive: true, force: true }); process.exit(0); }
if (arg === '--state') { console.log(JSON.stringify(Pack.loadState(packs, fs))); process.exit(0); }

const appVersion = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;
const v = appVersion.split('.').map(Number);
const version = `${v[0]}.${v[1]}.${v[2] + 1}`;
const shell = JSON.parse(fs.readFileSync(path.join(dir, 'shell.json'), 'utf8')).api;

let src = web;
if (arg === '--broken') {
  src = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-broken-'));
  fs.cpSync(web, src, { recursive: true });
  fs.writeFileSync(path.join(src, 'app', 'map.js'), "throw new Error('pack test: this page never starts');\n");
}
const { manifest, pack } = Pack.buildPack(src, { version, shell }, fs);
if (src !== web) fs.rmSync(src, { recursive: true, force: true });
const keys = crypto.generateKeyPairSync('ed25519');
const sig = crypto.sign(null, Buffer.from(manifest), keys.privateKey).toString('base64') + '\n';
const pub = keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
fs.rmSync(packs, { recursive: true, force: true });
Pack.install(pack, manifest, sig, { dir: packs, pub, fs });
console.error(`installed ${arg === '--broken' ? 'a broken' : 'a'} test pack ${version} in ${packs}`);
console.log(pub);
