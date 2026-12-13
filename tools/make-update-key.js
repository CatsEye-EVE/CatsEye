// Makes the key pair for signed desktop updates: node tools/make-update-key.js
// (no Node? open tools/make-update-key.html in Chrome or Edge instead)
// The public half goes into desktop-map/updater.js (PUBKEY). The private half is saved OUTSIDE the repository, in
// your home folder as catseye-update-signing-key.txt: paste its whole text into the GitHub secret
// UPDATE_SIGNING_KEY (Settings > Secrets and variables > Actions), then delete the file. Never commit it.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const upd = path.join(__dirname, '..', 'desktop-map', 'updater.js');
const out = path.join(os.homedir(), 'catseye-update-signing-key.txt');
if (fs.existsSync(out)) { console.error(out + ' already exists. Move or delete it first.'); process.exit(1); }
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
fs.writeFileSync(out, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
const src = fs.readFileSync(upd, 'utf8');
const next = src.replace(/^const PUBKEY = '[^']*';/m, `const PUBKEY = '${pub}';`);
if (next === src) { console.error('PUBKEY line not found in ' + upd); process.exit(1); }
fs.writeFileSync(upd, next);
console.log('Public key written to desktop-map/updater.js: ' + pub);
console.log('Private key saved to ' + out + ' . Put its whole text in the GitHub secret UPDATE_SIGNING_KEY, then delete the file.');
