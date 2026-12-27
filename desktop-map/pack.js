// Web packs: the page and its data (everything in desktop-map/web) as one signed download, so a release that only
// changes those files reaches the desktop app as a few MB instead of a new exe, dmg, AppImage or .deb.
// A pack is two files on the Release: CatsEye-<v>-web.pack, the files of web/ joined end to end and gzipped, and
// CatsEye-<v>-web.json, one line of JSON naming each file with its size and SHA256 and the pack's own SHA256. The
// .json is signed (.json.sig) with the same Ed25519 key as the SHA256 lists (tools/sign-sums.js), so only a build of
// this repository can make a pack the app takes.
// Installed packs live in <userData>/pack/<version>/: web/ (the files) plus pack.json and pack.sig. At every start
// the app checks the signature and every file's SHA256 again and uses the newest pack that is newer than the web/
// built into the app and made for this app's shell (desktop-map/shell.json "api"); otherwise the built-in web/.
// A pack that twice in a row starts without the page reporting ready, or fails while loading, is marked bad and not
// used again: the app then offers that version as a full download instead.
// No Electron here: the callers pass fs in, so tests/pack.test.js runs it in Node.
'use strict';
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const KIND = 'CatsEye web pack';
const MAX_FILES = 4000;
const MAX_TOTAL = 256 * 1024 * 1024;    // the files unpacked
const MAX_PACK = 128 * 1024 * 1024;     // the download
const NEED = ['map.html', 'app/version.js', 'app/live.js'];   // the page, its version, and what the shell runs from it
const SAFE = /^(?:[A-Za-z0-9_-][A-Za-z0-9_.-]{0,99}\/){0,8}[A-Za-z0-9_-][A-Za-z0-9_.-]{0,99}$/;   // no '..', no dot files, no '\'
const VER = /^\d+\.\d+\.\d+$/;
const TRIES = 2;   // starts without the page reporting ready before a pack counts as bad

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
function fail(code, detail) { const e = new Error(detail || code); e.code = code; return e; }

function cmpVer(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}

// base64 Ed25519 signature of the exact text, checked against a public key (SPKI DER, base64)
function verifySig(text, sig, pub) {
  if (!pub || typeof sig !== 'string' || !/^[A-Za-z0-9+/=\s]+$/.test(sig)) return false;
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(pub, 'base64'), format: 'der', type: 'spki' });
    const raw = Buffer.from(sig.trim(), 'base64');
    return raw.length === 64 && crypto.verify(null, Buffer.from(String(text), 'utf8'), key, raw);
  } catch (e) { return false; }
}

// every file under dir, as sorted '/' paths
function listFiles(dir, fs) {
  const out = [];
  (function walk(rel) {
    for (const ent of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? rel + '/' + ent.name : ent.name;
      if (ent.isDirectory()) walk(r);
      else if (ent.isFile()) out.push(r);
    }
  })('');
  return out.sort();
}

// the pack and its manifest from a web/ folder (desktop-map/scripts/make-pack.js)
function buildPack(dir, meta, fs) {
  const files = [], parts = [];
  for (const rel of listFiles(dir, fs)) {
    if (!SAFE.test(rel)) throw new Error('file name not allowed in a pack: ' + rel);
    const buf = fs.readFileSync(path.join(dir, rel));
    files.push([rel, buf.length, sha(buf)]);
    parts.push(buf);
  }
  const pack = zlib.gzipSync(Buffer.concat(parts), { level: 9 });
  const manifest = JSON.stringify({ kind: KIND, v: 1, version: meta.version, shell: meta.shell, pack: { size: pack.length, sha256: sha(pack) }, files });
  if (!parseManifest(manifest)) throw new Error('the pack does not pass its own checks');
  return { manifest, pack };
}

// the manifest, kept to what we trust; null for anything else
function parseManifest(text) {
  let j;
  try { j = JSON.parse(String(text)); } catch (e) { return null; }
  if (!j || typeof j !== 'object' || j.kind !== KIND || j.v !== 1) return null;
  if (typeof j.version !== 'string' || !VER.test(j.version) || !Number.isInteger(j.shell) || j.shell < 1) return null;
  const p = j.pack;
  if (!p || !Number.isInteger(p.size) || p.size < 1 || p.size > MAX_PACK || typeof p.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(p.sha256)) return null;
  if (!Array.isArray(j.files) || !j.files.length || j.files.length > MAX_FILES) return null;
  const seen = new Set(), files = [];
  let total = 0;
  for (const f of j.files) {
    if (!Array.isArray(f) || f.length !== 3) return null;
    const [rel, size, hash] = f;
    if (typeof rel !== 'string' || !SAFE.test(rel) || !Number.isInteger(size) || size < 0 || typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) return null;
    const key = rel.toLowerCase();   // one file on Windows and macOS
    if (seen.has(key)) return null;
    seen.add(key);
    total += size;
    if (total > MAX_TOTAL) return null;
    files.push({ path: rel, size, sha256: hash });
  }
  for (const f of files) {   // a file may not also be a folder of another one
    const parts = f.path.toLowerCase().split('/');
    for (let i = 1; i < parts.length; i++) if (seen.has(parts.slice(0, i).join('/'))) return null;
  }
  for (const n of NEED) if (!seen.has(n)) return null;
  return { version: j.version, shell: j.shell, pack: { size: p.size, sha256: p.sha256 }, files, total };
}

// the manifest only when its signature matches the key
function openManifest(text, sig, pub) {
  return verifySig(text, sig, pub) ? parseManifest(text) : null;
}

// the files out of a downloaded pack, each checked against the manifest
function unpack(buf, man) {
  if (!Buffer.isBuffer(buf) || buf.length !== man.pack.size || sha(buf) !== man.pack.sha256) throw fail('hash', 'pack');
  let raw;
  try { raw = zlib.gunzipSync(buf, { maxOutputLength: Math.max(1, man.total) }); } catch (e) { throw fail('hash', 'unpack: ' + e.message); }
  if (raw.length !== man.total) throw fail('hash', 'length');
  const out = [];
  let at = 0;
  for (const f of man.files) {
    const b = raw.subarray(at, at + f.size);
    at += f.size;
    if (sha(b) !== f.sha256) throw fail('hash', f.path);
    out.push({ path: f.path, buf: b });
  }
  return out;
}

// an installed pack's manifest when its signature and every file still check out, else null
function checkDir(vdir, o, version = path.basename(vdir)) {
  let text, sig;
  try { text = o.fs.readFileSync(path.join(vdir, 'pack.json'), 'utf8'); sig = o.fs.readFileSync(path.join(vdir, 'pack.sig'), 'utf8'); } catch (e) { return null; }
  const man = openManifest(text, sig, o.pub);
  if (!man || version !== man.version) return null;
  for (const f of man.files) {
    let b;
    try { b = o.fs.readFileSync(path.join(vdir, 'web', ...f.path.split('/'))); } catch (e) { return null; }
    if (b.length !== f.size || sha(b) !== f.sha256) return null;
  }
  // nothing that could run lies beside them (other files, such as a thumbnail list of the system's, do no harm)
  const known = new Set(man.files.map((f) => f.path));
  try { if (listFiles(path.join(vdir, 'web'), o.fs).some((f) => /\.(?:[cm]?js|html?|svg|wasm|css)$/i.test(f) && !known.has(f))) return null; } catch (e) { return null; }
  return man;
}

function rmrf(fs, p) { try { fs.rmSync(p, { recursive: true, force: true }); } catch (e) { /* in use or gone */ } }

// writes a downloaded pack into <dir>/<version>, through a temporary folder so a half-written pack is never used;
// returns that folder. Codes: sign (manifest not signed by the key), hash (pack or a file does not match).
function install(buf, text, sig, o) {
  const man = openManifest(text, sig, o.pub);
  if (!man) throw fail('sign');
  const files = unpack(buf, man);
  const fs = o.fs;
  const final = path.join(o.dir, man.version);
  if (checkDir(final, o)) return final;   // already there
  fs.mkdirSync(o.dir, { recursive: true });
  const tmp = path.join(o.dir, '.tmp-' + man.version + '-' + crypto.randomBytes(4).toString('hex'));
  try {
    for (const f of files) {
      const to = path.join(tmp, 'web', ...f.path.split('/'));
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, f.buf);
    }
    fs.writeFileSync(path.join(tmp, 'pack.json'), text);
    fs.writeFileSync(path.join(tmp, 'pack.sig'), sig);
    if (!checkDir(tmp, o, man.version)) throw fail('hash');
    rmrf(fs, final);   // a broken copy from before
    try { fs.renameSync(tmp, final); } catch (e) {
      if (!checkDir(final, o)) throw e;   // another window of the app put the same pack there first
      rmrf(fs, tmp);
    }
  } catch (e) {
    rmrf(fs, tmp);
    throw e.code ? e : fail('disk', e.message);
  }
  return final;
}

// <dir>/state.json: versions marked bad, and starts not yet confirmed by the page
function loadState(dir, fs) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
    return {
      bad: Array.isArray(j.bad) ? j.bad.filter((v) => typeof v === 'string' && VER.test(v)) : [],
      tries: j.tries && typeof j.tries === 'object' ? Object.fromEntries(Object.entries(j.tries).filter(([v, n]) => VER.test(v) && Number.isInteger(n))) : {}
    };
  } catch (e) { return { bad: [], tries: {} }; }
}
function saveState(dir, st, fs) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, 'state.json');
    fs.writeFileSync(f + '.tmp', JSON.stringify(st));
    fs.renameSync(f + '.tmp', f);
  } catch (e) { /* read-only profile: failed versions stay excluded for this run */ }
}

// State may be read-only. Remember failures across fresh options for the same profile.
const failed = new Set();

// the newest installed pack worth using: newer than the built-in web/, made for this shell, not marked bad, intact
function choose(o, st) {
  st = st || loadState(o.dir, o.fs);
  let names;
  try { names = o.fs.readdirSync(o.dir).filter((n) => VER.test(n)); } catch (e) { return null; }
  names.sort((a, b) => cmpVer(b, a));
  for (const v of names) {
    if (cmpVer(v, o.builtin) <= 0) break;
    if (st.bad.includes(v) || failed.has(path.join(o.dir, v))) continue;
    const vdir = path.join(o.dir, v);
    const man = checkDir(vdir, o);
    if (!man || man.shell !== o.api) continue;
    return { version: v, root: path.join(vdir, 'web'), dir: vdir };
  }
  return null;
}

// a start with a pack: counted until the page reports ready (good); a pack that got TRIES starts without that is
// marked bad here and the next one is tried
function startPick(o) {
  const st = loadState(o.dir, o.fs);
  for (;;) {
    const pick = choose(o, st);
    if (!pick) { saveState(o.dir, st, o.fs); return null; }
    const n = st.tries[pick.version] || 0;
    if (n >= TRIES) { markBadIn(o, st, pick.version); continue; }
    st.tries[pick.version] = n + 1;
    saveState(o.dir, st, o.fs);
    return pick;
  }
}
function tryStart(o, v) { const st = loadState(o.dir, o.fs); st.tries[v] = (st.tries[v] || 0) + 1; saveState(o.dir, st, o.fs); }
function markGood(o, v) { const st = loadState(o.dir, o.fs); if (v in st.tries) { delete st.tries[v]; saveState(o.dir, st, o.fs); } }
function markBadIn(o, st, v) {
  failed.add(path.join(o.dir, v));
  if (!st.bad.includes(v)) st.bad.push(v);
  delete st.tries[v];
}
function markBad(o, v) { const st = loadState(o.dir, o.fs); markBadIn(o, st, v); saveState(o.dir, st, o.fs); }
function isBad(o, v) { return failed.has(path.join(o.dir, v)) || loadState(o.dir, o.fs).bad.includes(v); }

// removes leftovers: unfinished folders and downloads (an hour old, so one still running is left alone), packs not
// newer than the built-in web/, bad ones, and all but the one in use and the newest; forgets marks for versions the
// app already contains
const STALE_MS = 3600 * 1000;
function cleanup(o, active) {
  const fs = o.fs, st = loadState(o.dir, fs);
  let names;
  try { names = fs.readdirSync(o.dir); } catch (e) { return; }
  const vers = names.filter((n) => VER.test(n)).sort((a, b) => cmpVer(b, a));
  const newest = vers.find((v) => cmpVer(v, o.builtin) > 0 && !st.bad.includes(v));
  for (const n of names) {
    const p = path.join(o.dir, n);
    if (/^\.(tmp|dl)-/.test(n)) {
      let age = 0;
      try { age = (o.now || Date.now()) - fs.statSync(p).mtimeMs; } catch (e) { continue; }
      if (age > STALE_MS) rmrf(fs, p);
    }
    else if (VER.test(n) && n !== active && n !== newest) rmrf(fs, p);
  }
  const before = JSON.stringify(st);
  st.bad = st.bad.filter((v) => cmpVer(v, o.builtin) > 0);
  for (const v of Object.keys(st.tries)) if (cmpVer(v, o.builtin) <= 0 || !vers.includes(v)) delete st.tries[v];
  if (JSON.stringify(st) !== before) saveState(o.dir, st, fs);
}

// names on the Release (build.yml)
function packFiles(v) { return { manifest: `CatsEye-${v}-web.json`, sig: `CatsEye-${v}-web.json.sig`, pack: `CatsEye-${v}-web.pack` }; }

module.exports = {
  KIND, NEED, TRIES, cmpVer, verifySig, listFiles, buildPack, parseManifest, openManifest, unpack, checkDir, install,
  loadState, saveState, choose, startPick, tryStart, markGood, markBad, isBad, cleanup, packFiles
};
