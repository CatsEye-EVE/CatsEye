// Desktop updates from the newest GitHub Release. The file for this copy of the app is downloaded and checked
// against the SHA256 list on the same Release. The Windows portable exe and the Linux AppImage are swapped in and
// restarted; the zip, the macOS dmg and the .deb are saved to Downloads and opened, because replacing them needs
// the user (an unpacked folder, Applications, apt). Without an Apple Developer ID the app is not signed, and
// macOS only lets a signed app replace itself.
// The SHA256 list itself is signed (Ed25519) by build.yml with the key in the UPDATE_SIGNING_KEY secret, and the
// list is used only when its .sig matches PUBKEY below, so a Release made with a stolen GitHub login or token cannot
// swap in its own files: without the signing key there is no valid .sig, and the app opens the Release page instead.
// tools/make-update-key.js makes a new pair and writes the public half here.
// No Electron here: main.js passes in fetch, fs, spawn and the shell calls, so tests/updater.test.js runs it in Node.
'use strict';
const path = require('path');
const crypto = require('crypto');

const REPO = 'CatsEye-EVE/CatsEye';
const API = `https://api.github.com/repos/${REPO}/releases/latest`;
const DL = `https://github.com/${REPO}/releases/download/`;
const PAGE = `https://github.com/${REPO}/releases/latest`;
const MAX_BYTES = 600 * 1024 * 1024;
// Ed25519 public key (SPKI DER, base64) that the SHA256 lists must be signed with; empty = nothing is installed
const PUBKEY = 'MCowBQYDK2VwAyEA+wxkbro8w90CUdWQbHuHR0Ye5HnGJ1kKcJMf3FgzE4Y=';
const AUTO = new Set(['portable', 'appimage']);   // replaced in place and restarted

function cmpVer(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}

// how this copy was installed: portable exe, unzipped folder, dmg, AppImage, .deb, run from source, or no build
function kindOf({ platform, arch, packaged, env }) {
  if (!packaged) return 'dev';
  if (platform === 'win32') return env.PORTABLE_EXECUTABLE_FILE ? 'portable' : 'zip';
  if (platform === 'darwin') return 'dmg';
  if (platform === 'linux' && arch === 'x64') return env.APPIMAGE ? 'appimage' : 'deb';
  return 'none';   // Linux arm64 and others: no build is published
}

// the Release file and its SHA256 list (names as build.yml publishes them)
function filesFor(kind, v) {
  switch (kind) {
    case 'portable': return { file: `CatsEye-${v}.exe`, sums: 'SHA256SUMS.txt' };
    case 'zip': return { file: `CatsEye-${v}-win.zip`, sums: 'SHA256SUMS.txt' };
    case 'dmg': return { file: `CatsEye-${v}-mac.dmg`, sums: 'SHA256SUMS-mac.txt' };
    case 'appimage': return { file: `CatsEye-${v}-linux-x86_64.AppImage`, sums: 'SHA256SUMS-linux.txt' };
    case 'deb': return { file: `CatsEye-${v}-linux-amd64.deb`, sums: 'SHA256SUMS-linux.txt' };
    default: return null;
  }
}

// the API answer, kept to what we trust: an x.y.z tag and download addresses of this repository's Release
function parseRelease(j) {
  if (!j || typeof j.tag_name !== 'string' || j.draft || j.prerelease) return null;
  const version = j.tag_name.replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) return null;
  const prefix = (DL + 'v' + version + '/').toLowerCase();
  const assets = {};
  for (const a of Array.isArray(j.assets) ? j.assets : []) {
    const url = String((a && a.browser_download_url) || '');
    const name = String((a && a.name) || '');
    if (/^[\w.-]+$/.test(name) && url.toLowerCase() === prefix + name.toLowerCase()) assets[name] = { url, size: Number(a.size) || 0 };
  }
  return { version, assets };
}

// "hash  name" or "hash *name" lines (sha256sum, shasum -a 256)
function hashFor(text, name) {
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^([0-9a-fA-F]{64})\s+\*?(\S+)\s*$/.exec(line.trim());
    if (m && m[2] === name) return m[1].toLowerCase();
  }
  return null;
}

// the SHA256 list's .sig (base64 Ed25519 signature) checked against the app's public key
function verifySums(text, sig, pub) {
  pub = pub === undefined ? PUBKEY : pub;
  if (!pub || typeof sig !== 'string' || !/^[A-Za-z0-9+/=\s]+$/.test(sig)) return false;
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(pub, 'base64'), format: 'der', type: 'spki' });
    const raw = Buffer.from(sig.trim(), 'base64');
    return raw.length === 64 && crypto.verify(null, Buffer.from(String(text), 'utf8'), key, raw);
  } catch (e) { return false; }
}

function fail(code, detail) { const e = new Error(detail || code); e.code = code; return e; }

function makeUpdater(d) {
  // d: { pubkey (tests only; default PUBKEY), fetch, headers, version, platform, arch, packaged, env, downloads, fs, spawn, openPath, showItem, quit }
  const kind = kindOf(d);
  let last = null;   // the Release seen by the last check

  async function getRelease() {
    let r;
    try { r = await d.fetch(API, { headers: Object.assign({ Accept: 'application/vnd.github+json' }, d.headers) }); } catch (e) { throw fail('check', e.message); }
    if (!r.ok) throw fail('check', 'HTTP ' + r.status);
    const rel = parseRelease(await r.json());
    if (!rel) throw fail('check', 'no release');
    return rel;
  }

  async function check() {
    const rel = last = await getRelease();
    const f = filesFor(kind, rel.version);
    return {
      current: d.version, latest: rel.version, newer: cmpVer(rel.version, d.version) > 0, kind, auto: AUTO.has(kind),
      ready: !!(f && rel.assets[f.file] && rel.assets[f.sums]), signed: !!(f && rel.assets[f.sums + '.sig']), page: PAGE
    };
  }

  async function fetchText(url) {
    const r = await d.fetch(url, { headers: d.headers });
    if (!r.ok) throw fail('net', 'HTTP ' + r.status);
    return r.text();
  }

  // stream to tmp while hashing; the caller renames it once the hash matches
  async function download(url, tmp, size, progress) {
    const r = await d.fetch(url, { headers: d.headers });
    if (!r.ok || !r.body) throw fail('net', 'HTTP ' + r.status);
    const total = Number(r.headers.get('content-length')) || size || 0;
    if (total > MAX_BYTES) throw fail('net', 'too large');
    const hash = crypto.createHash('sha256');
    const fd = d.fs.openSync(tmp, 'w');
    let done = 0, shown = -1;
    try {
      const reader = r.body.getReader();
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        const buf = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
        done += buf.length;
        if (done > MAX_BYTES) throw fail('net', 'too large');
        hash.update(buf);
        d.fs.writeSync(fd, buf);
        const pct = total ? Math.min(99, Math.floor(done * 100 / total)) : 0;
        if (pct !== shown) { shown = pct; progress({ stage: 'dl', done, total, pct }); }
      }
    } finally {
      d.fs.closeSync(fd);
    }
    return hash.digest('hex');
  }

  function fileHash(p) {
    try { return crypto.createHash('sha256').update(d.fs.readFileSync(p)).digest('hex'); } catch (e) { return null; }
  }

  function writable(dir) {
    try { d.fs.accessSync(dir, d.fs.constants.W_OK); return true; } catch (e) { return false; }
  }

  // where the new file goes: next to the running exe or over the AppImage, else Downloads
  function target(name) {
    if (kind === 'portable') {
      const dir = path.dirname(d.env.PORTABLE_EXECUTABLE_FILE);
      if (writable(dir)) return { dest: path.join(dir, name), how: 'restart' };
    }
    if (kind === 'appimage') {
      const cur = d.env.APPIMAGE;
      if (writable(path.dirname(cur))) return { dest: cur, how: 'restart' };
    }
    return { dest: path.join(d.downloads, name), how: AUTO.has(kind) ? 'saved' : 'opened' };
  }

  function launchEnv() {
    const env = Object.assign({}, d.env);
    for (const k of ['PORTABLE_EXECUTABLE_FILE', 'PORTABLE_EXECUTABLE_DIR', 'PORTABLE_EXECUTABLE_APP_FILENAME', 'APPIMAGE', 'APPDIR', 'ARGV0', 'OWD']) delete env[k];
    return env;
  }

  async function install(progress) {
    progress = progress || (() => {});
    if (kind === 'dev' || kind === 'none') throw fail(kind);
    const rel = last || (await check(), last);
    if (cmpVer(rel.version, d.version) <= 0) throw fail('latest');
    const f = filesFor(kind, rel.version);
    const asset = rel.assets[f.file], sums = rel.assets[f.sums], sig = rel.assets[f.sums + '.sig'];
    if (!asset || !sums) throw fail('notyet');   // macOS and Linux files come a few minutes after Windows
    if (!sig) throw fail('sign');                // unsigned list: install by hand from the Release page
    let text, sigText;
    try { [text, sigText] = await Promise.all([fetchText(sums.url), fetchText(sig.url)]); } catch (e) { throw fail('net', e.message); }
    if (!verifySums(text, sigText, d.pubkey)) throw fail('sign');
    const want = hashFor(text, f.file);
    if (!want) throw fail('notyet');

    const t = target(f.file);
    d.fs.mkdirSync(path.dirname(t.dest), { recursive: true });
    if (fileHash(t.dest) !== want) {   // already there from an earlier click: not downloaded again
      const tmp = t.dest + '.part';
      let got;
      try { got = await download(asset.url, tmp, asset.size, progress); } catch (e) {
        try { d.fs.unlinkSync(tmp); } catch (_) { /* never written */ }
        throw e.code ? e : fail('net', e.message);
      }
      if (got !== want) { try { d.fs.unlinkSync(tmp); } catch (_) { /* gone */ } throw fail('hash'); }
      if (kind === 'appimage') d.fs.chmodSync(tmp, 0o755);
      d.fs.renameSync(tmp, t.dest);   // over the running AppImage: Linux keeps the old one open until we exit
    } else if (kind === 'appimage') d.fs.chmodSync(t.dest, 0o755);

    const file = path.basename(t.dest);
    progress({ stage: t.how, pct: 100 });
    if (t.how === 'restart') {
      const child = d.spawn(t.dest, [], { detached: true, stdio: 'ignore', env: launchEnv(), cwd: path.dirname(t.dest) });
      if (child && child.unref) child.unref();
      setTimeout(() => d.quit(), 600);
    } else if (kind === 'dmg') {
      await d.openPath(t.dest);   // mounts it and shows the window with CatsEye and Applications
    } else {
      d.showItem(t.dest);
    }
    return { how: t.how, kind, file, version: rel.version };
  }

  return { kind, check, install };
}

module.exports = { makeUpdater, kindOf, filesFor, parseRelease, hashFor, verifySums, cmpVer, REPO, PAGE, PUBKEY };
