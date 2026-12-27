// Desktop updates from the newest GitHub Release.
// When the Release has a web pack (pack.js) made for this app's shell, only that is downloaded (a few MB): it is
// unpacked into the profile folder and the window reloads into it, or the next start uses it. The exe stays as it is.
// Otherwise (a release that changes the shell itself, or no usable pack) the file for this copy of the app is
// downloaded and checked against the SHA256 list on the same Release. The Windows portable exe and the Linux AppImage
// are swapped in and restarted; the zip, the macOS dmg and the .deb are saved to Downloads and opened, because
// replacing them needs the user (an unpacked folder, Applications, apt). Without an Apple Developer ID the app is not
// signed, and macOS only lets a signed app replace itself.
// The SHA256 lists and the pack manifest are signed (Ed25519) by build.yml with the key in the UPDATE_SIGNING_KEY
// secret, and they are used only when their .sig matches PUBKEY below, so a Release made with a stolen GitHub login or
// token cannot swap in its own files: without the signing key there is no valid .sig, and the app opens the Release
// page instead. tools/make-update-key.js makes a new pair and writes the public half here.
// No Electron here: main.js passes in fetch, fs, spawn and the shell calls, so tests/updater.test.js runs it in Node.
'use strict';
const path = require('path');
const crypto = require('crypto');
const Pack = require('./pack');

const REPO = 'CatsEye-EVE/CatsEye';
const API = `https://api.github.com/repos/${REPO}/releases/latest`;
const DL = `https://github.com/${REPO}/releases/download/`;
const PAGE = `https://github.com/${REPO}/releases/latest`;
const MAX_BYTES = 600 * 1024 * 1024;
// Ed25519 public key (SPKI DER, base64) that the SHA256 lists must be signed with; empty = nothing is installed
const PUBKEY = 'MCowBQYDK2VwAyEA+wxkbro8w90CUdWQbHuHR0Ye5HnGJ1kKcJMf3FgzE4Y=';
const AUTO = new Set(['portable', 'appimage']);   // replaced in place and restarted

const cmpVer = Pack.cmpVer;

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
  return Pack.verifySig(text, sig, pub === undefined ? PUBKEY : pub);
}

function fail(code, detail) { const e = new Error(detail || code); e.code = code; return e; }

function makeUpdater(d) {
  // d: { pubkey (tests only; default PUBKEY), fetch, headers, version (string, or a function for the version in use),
  //      platform, arch, packaged, env, downloads, fs, spawn, beforeSpawn, spawnFailed, openPath, showItem, quit,
  //      pack: { dir, api } to take web packs (main.js leaves it out when running from source) }
  const kind = kindOf(d);
  const pub = d.pubkey === undefined ? PUBKEY : d.pubkey;
  const ver = () => (typeof d.version === 'function' ? d.version() : d.version);
  let last = null;    // the Release seen by the last check
  let lastPack = null, packOf = null;   // its usable pack (or null), and the version that was looked at

  async function getRelease() {
    let r;
    try { r = await d.fetch(API, { headers: Object.assign({ Accept: 'application/vnd.github+json' }, d.headers) }); } catch (e) { throw fail('check', e.message); }
    if (!r.ok) throw fail('check', 'HTTP ' + r.status);
    const rel = parseRelease(await r.json());
    if (!rel) throw fail('check', 'no release');
    return rel;
  }

  // the Release's web pack when this app can take it: signed with our key, the same version as the tag, made for
  // this shell, not marked bad here before; null means the full download
  async function packFor(rel) {
    if (packOf === rel.version) return lastPack;
    let found;
    try { found = await findPack(rel); } catch (e) { return null; }   // a network error: look again next time
    packOf = rel.version; lastPack = found;
    return found;
  }
  async function findPack(rel) {
    if (!d.pack) return null;
    const n = Pack.packFiles(rel.version);
    const man = rel.assets[n.manifest], sig = rel.assets[n.sig], file = rel.assets[n.pack];
    if (!man || !sig || !file) return null;
    if (Pack.isBad({ dir: d.pack.dir, fs: d.fs }, rel.version)) return null;
    const [text, sigText] = await Promise.all([fetchText(man.url), fetchText(sig.url)]);
    const m = Pack.openManifest(text, sigText, pub);
    if (!m || m.version !== rel.version || m.shell !== d.pack.api) return null;
    return { man: m, text, sig: sigText, url: file.url, size: m.pack.size, file: n.pack };
  }

  async function check() {
    const rel = last = await getRelease();
    const cur = ver(), newer = cmpVer(rel.version, cur) > 0;
    const pk = newer ? await packFor(rel) : null;
    if (pk) return { current: cur, latest: rel.version, newer, kind, pack: true, size: pk.size, auto: true, ready: true, signed: true, page: PAGE };
    const f = filesFor(kind, rel.version);
    return {
      current: cur, latest: rel.version, newer, kind, pack: false, auto: AUTO.has(kind),
      ready: !!(f && rel.assets[f.file] && rel.assets[f.sums]), signed: !!(f && rel.assets[f.sums + '.sig']), page: PAGE
    };
  }

  // download the pack, check it and unpack it next to the others; main.js loads it (apply) or the next start does
  async function installPack(rel, pk, progress) {
    const fs = d.fs;
    fs.mkdirSync(d.pack.dir, { recursive: true });
    const tmp = path.join(d.pack.dir, '.dl-' + rel.version + '-' + crypto.randomBytes(4).toString('hex'));
    let got, buf;
    try {
      got = await download(pk.url, tmp, pk.size, progress);
      if (got === pk.man.pack.sha256) buf = fs.readFileSync(tmp);
    } catch (e) {
      throw e.code ? e : fail('net', e.message);
    } finally {
      try { fs.unlinkSync(tmp); } catch (_) { /* never written */ }
    }
    if (!buf) throw fail('hash');
    let dir;
    try { dir = Pack.install(buf, pk.text, pk.sig, { dir: d.pack.dir, pub, fs }); } catch (e) { throw e.code ? e : fail('disk', e.message); }
    progress({ stage: 'ready', pct: 100 });
    return { how: 'ready', kind: 'pack', file: pk.file, version: rel.version, dir };
  }

  async function fetchText(url) {
    const r = await d.fetch(url, { headers: d.headers });
    if (!r.ok) throw fail('net', 'HTTP ' + r.status);
    return r.text();
  }

  // what goes wrong with the file itself is told apart from the network: a full or protected disk
  function onDisk(f) { try { return f(); } catch (e) { throw fail('disk', e.message); } }

  // stream to tmp and hash the saved bytes; the caller renames it once the hash matches
  async function download(url, tmp, size, progress) {
    const r = await d.fetch(url, { headers: d.headers });
    if (!r.ok || !r.body) throw fail('net', 'HTTP ' + r.status);
    const total = Number(r.headers.get('content-length')) || size || 0;
    if (total > MAX_BYTES) throw fail('net', 'too large');
    const fd = onDisk(() => d.fs.openSync(tmp, 'w'));
    let done = 0, shown = -1;
    try {
      const reader = r.body.getReader();
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        const buf = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
        done += buf.length;
        if (done > MAX_BYTES) throw fail('net', 'too large');
        for (let off = 0; off < buf.length;) {
          const n = onDisk(() => d.fs.writeSync(fd, buf, off, buf.length - off));
          if (!(n > 0)) throw fail('disk', 'nothing written');
          off += n;
        }
        const pct = total ? Math.min(99, Math.floor(done * 100 / total)) : 0;
        if (pct !== shown) { shown = pct; progress({ stage: 'dl', done, total, pct }); }
      }
    } finally {
      d.fs.closeSync(fd);
    }
    return fileHash(tmp);
  }

  function fileHash(p) {
    let fd;
    try { fd = d.fs.openSync(p, 'r'); } catch (e) { return null; }
    try {
      const hash = crypto.createHash('sha256'), buf = Buffer.allocUnsafe(256 * 1024);
      let n;
      while ((n = d.fs.readSync(fd, buf, 0, buf.length, null))) hash.update(buf.subarray(0, n));
      return hash.digest('hex');
    } catch (e) { return null; } finally {
      d.fs.closeSync(fd);
    }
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

  // opts.packOnly: the download the page starts by itself; it never fetches, swaps or restarts the full app
  async function install(progress, opts) {
    progress = progress || (() => {});
    const packOnly = !!(opts && opts.packOnly);
    if ((kind === 'dev' || kind === 'none') && !d.pack) throw fail(kind);
    const rel = last || (await check(), last);
    if (cmpVer(rel.version, ver()) <= 0) throw fail('latest');
    const pk = await packFor(rel);
    if (pk) return installPack(rel, pk, progress);
    if (packOnly) throw fail('nopack');
    if (kind === 'dev' || kind === 'none') throw fail(kind);   // no build of the full app for this device
    const f = filesFor(kind, rel.version);
    const asset = rel.assets[f.file], sums = rel.assets[f.sums], sig = rel.assets[f.sums + '.sig'];
    if (!asset || !sums) throw fail('notyet');   // macOS and Linux files come a few minutes after Windows
    if (!sig) throw fail('sign');                // unsigned list: install by hand from the Release page
    let text, sigText;
    try { [text, sigText] = await Promise.all([fetchText(sums.url), fetchText(sig.url)]); } catch (e) { throw fail('net', e.message); }
    if (!verifySums(text, sigText, pub)) throw fail('sign');
    const want = hashFor(text, f.file);
    if (!want) throw fail('notyet');

    const t = target(f.file);
    let backup;
    onDisk(() => d.fs.mkdirSync(path.dirname(t.dest), { recursive: true }));
    if (fileHash(t.dest) !== want) {   // already there from an earlier click: not downloaded again
      const tmp = t.dest + '.part';
      try {
        const got = await download(asset.url, tmp, asset.size, progress);
        if (got !== want) throw fail('hash');
        onDisk(() => {
          if (kind === 'appimage') d.fs.chmodSync(tmp, 0o755);
          if (kind === 'appimage' && t.how === 'restart') {
            const old = t.dest + '.before-update';   // a name of our own: CatsEye.AppImage.old may be a copy the user keeps
            try { d.fs.unlinkSync(old); } catch (_) { /* none left from an earlier try */ }
            // keep the running file until the new one has started. A disk without hard links (exFAT) updates as before
            try { d.fs.linkSync(t.dest, old); backup = old; } catch (_) { /* no copy to go back to */ }
          }
          d.fs.renameSync(tmp, t.dest);
        });
      } catch (e) {
        try { d.fs.unlinkSync(tmp); } catch (_) { /* never written */ }
        throw e.code ? e : fail('net', e.message);
      }
    } else if (kind === 'appimage') onDisk(() => d.fs.chmodSync(t.dest, 0o755));

    const file = path.basename(t.dest);
    if (t.how === 'restart') {
      let child;
      try {
        if (d.beforeSpawn) await d.beforeSpawn();
        child = d.spawn(t.dest, [], { detached: true, stdio: 'ignore', env: launchEnv(), cwd: path.dirname(t.dest) });
        await new Promise((resolve, reject) => {
          child.once('error', reject);
          child.once('spawn', resolve);
        });
      } catch (e) {
        if (d.spawnFailed) d.spawnFailed();
        if (backup) onDisk(() => d.fs.renameSync(backup, t.dest));
        throw fail('launch', e.message);   // blocked by an antivirus, for example: the app stays open
      }
      if (backup) {
        try { d.fs.unlinkSync(backup); } catch (_) { /* retry on the next update */ }
      }
      child.unref();
      setTimeout(() => d.quit(), 600);
    } else if (kind === 'dmg') {
      const error = await d.openPath(t.dest);   // Electron returns an error string on failure
      if (error) throw fail('launch', error);
    } else {
      d.showItem(t.dest);
    }
    progress({ stage: t.how, pct: 100 });
    return { how: t.how, kind, file, version: rel.version };
  }

  // the version a pack check last settled on; main.js forgets it after loading a pack so the next check looks again
  function forget() { last = null; packOf = null; lastPack = null; }

  return { kind, check, install, forget };
}

module.exports = { makeUpdater, kindOf, filesFor, parseRelease, hashFor, verifySums, cmpVer, REPO, PAGE, PUBKEY };
