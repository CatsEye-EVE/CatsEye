// Signs SHA256 lists and web pack manifests for the desktop updater (desktop-map/updater.js, pack.js):
// node tools/sign-sums.js <file> [...]
// writes <list>.sig, the base64 Ed25519 signature made with the UPDATE_SIGNING_KEY secret (PKCS#8 PEM), and checks
// it against the public key built into the app, so a wrong secret stops the build instead of shipping bad .sig files.
// Without the secret it only warns: the Release then has no .sig and the app sends people to the Release page.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { verifySums, PUBKEY } = require(path.join(__dirname, '..', 'desktop-map', 'updater.js'));

const pem = process.env.UPDATE_SIGNING_KEY;
const files = process.argv.slice(2);
if (!files.length) { console.error('usage: node tools/sign-sums.js <SHA256SUMS file> [...]'); process.exit(2); }
if (!pem || !pem.trim()) {
  console.log('::warning::UPDATE_SIGNING_KEY is not set: the SHA256 lists are not signed, so the desktop app will not install this update by itself.');
  process.exit(0);
}
let key;
try { key = crypto.createPrivateKey(pem); } catch (e) { console.error('::error::UPDATE_SIGNING_KEY is not a valid private key.'); process.exit(1); }
if (key.asymmetricKeyType !== 'ed25519') { console.error('::error::UPDATE_SIGNING_KEY must be an Ed25519 key.'); process.exit(1); }
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  const sig = crypto.sign(null, Buffer.from(text, 'utf8'), key).toString('base64');
  if (!verifySums(text, sig, PUBKEY)) {
    console.error('::error::The signature does not match the public key in desktop-map/updater.js. Is UPDATE_SIGNING_KEY the key made with tools/make-update-key.js?');
    process.exit(1);
  }
  fs.writeFileSync(f + '.sig', sig + '\n');
  console.log('signed ' + f);
}
