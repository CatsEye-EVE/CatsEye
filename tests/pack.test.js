// desktop-map/pack.js and the web pack path of updater.js: a release that changes only web/ reaches the desktop app
// as one signed download, checked file by file, installed beside the app and used at the next start or on Apply;
// a broken, tampered, foreign or unsigned pack is never used.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { EventEmitter } = require('node:events');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const P = require('../desktop-map/pack.js');
const U = require('../desktop-map/updater.js');
const { read } = require('./helpers');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const KEYS = crypto.generateKeyPairSync('ed25519');
const PUB = KEYS.publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
const sign = (text, key) => crypto.sign(null, Buffer.from(text), key || KEYS.privateKey).toString('base64') + '\n';
const DL = 'https://github.com/CatsEye-EVE/CatsEye/releases/download/';

function tmp(t, name) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-' + (name || 'pack') + '-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return d;
}
// a small web/ folder with the files a pack must have
function webDir(t, version, extra) {
  const d = tmp(t, 'web');
  const files = Object.assign({
    'map.html': '<!doctype html><title>map ' + version + '</title>',
    'app/version.js': `(function (v) { window.WC_VERSION = v; })('${version}');`,
    'app/live.js': 'module.exports = {};',
    'data/map.js': 'window.WC_MAP = {};',
    'assets/fonts/a.woff2': Buffer.from([0, 1, 2, 3, 255])
  }, extra || {});
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.join(d, path.dirname(rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), body);
  }
  return d;
}
function made(t, version, shell, extra) {
  const b = P.buildPack(webDir(t, version, extra), { version, shell: shell || 1 }, fs);
  return Object.assign(b, { sig: sign(b.manifest) });
}
const opts = (dir, o) => Object.assign({ dir, fs, pub: PUB, api: 1, builtin: '4.6.0' }, o || {});
function installed(t, dir, version, shell) {
  const b = made(t, version, shell);
  return P.install(b.pack, b.manifest, b.sig, { dir, pub: PUB, fs });
}

test('a pack holds every file of web/ and gives back the same bytes', (t) => {
  const b = made(t, '4.6.1');
  const man = P.parseManifest(b.manifest);
  assert.strictEqual(man.version, '4.6.1');
  assert.deepStrictEqual(man.files.map((f) => f.path), ['app/live.js', 'app/version.js', 'assets/fonts/a.woff2', 'data/map.js', 'map.html']);
  assert.strictEqual(man.pack.sha256, sha(b.pack));
  assert.ok(!/\n/.test(b.manifest), 'one line, so it can never read as a SHA256 list');
  const files = P.unpack(b.pack, man);
  assert.ok(files.find((f) => f.path === 'assets/fonts/a.woff2').buf.equals(Buffer.from([0, 1, 2, 3, 255])));
  assert.strictEqual(P.packFiles('4.6.1').pack, 'CatsEye-4.6.1-web.pack');
});

test('the manifest refuses unsafe or incomplete file lists', (t) => {
  const good = JSON.parse(made(t, '4.6.1').manifest);
  const bad = (change) => { const j = JSON.parse(JSON.stringify(good)); change(j); return P.parseManifest(JSON.stringify(j)); };
  assert.ok(P.parseManifest(JSON.stringify(good)));
  for (const p of ['../x.js', '/etc/passwd', 'a/../../x', '.hidden', 'app/.x', 'a\\b.js', 'C:/x', 'a//b', '']) {
    assert.strictEqual(bad((j) => { j.files[0][0] = p; }), null, p);
  }
  assert.strictEqual(bad((j) => { j.files.push(['MAP.HTML', 1, 'a'.repeat(64)]); }), null, 'same name in another case');
  assert.strictEqual(bad((j) => { j.files.push(['map.html/x', 1, 'a'.repeat(64)]); }), null, 'a file used as a folder');
  assert.strictEqual(bad((j) => { j.files = j.files.filter((f) => f[0] !== 'app/live.js'); }), null, 'no live.js');
  assert.strictEqual(bad((j) => { j.kind = 'something else'; }), null);
  assert.strictEqual(bad((j) => { j.version = '4.6'; }), null);
  assert.strictEqual(bad((j) => { j.shell = 0; }), null);
  assert.strictEqual(bad((j) => { j.files[0][1] = 300 * 1024 * 1024; }), null, 'too large');
  assert.strictEqual(P.parseManifest('not json'), null);
  assert.strictEqual(P.parseManifest('a'.repeat(64) + '  CatsEye-4.6.1.exe\n'), null, 'a SHA256 list is not a manifest');
});

test('install checks the signature and every byte, and leaves nothing behind when it refuses', (t) => {
  const dir = tmp(t);
  const b = made(t, '4.6.1');
  const other = crypto.generateKeyPairSync('ed25519').privateKey;
  const tampered = Buffer.from(b.pack); tampered[tampered.length - 5] ^= 1;
  const swapped = made(t, '4.6.1', 1, { 'map.html': '<!doctype html><title>evil</title>' });
  const cases = [
    [() => P.install(b.pack, b.manifest, sign(b.manifest, other), { dir, pub: PUB, fs }), 'sign'],
    [() => P.install(b.pack, b.manifest, '', { dir, pub: PUB, fs }), 'sign'],
    [() => P.install(b.pack, b.manifest, b.sig, { dir, pub: '', fs }), 'sign'],
    [() => P.install(swapped.pack, swapped.manifest, b.sig, { dir, pub: PUB, fs }), 'sign'],   // someone else's pack under the real signature
    [() => P.install(swapped.pack, b.manifest, b.sig, { dir, pub: PUB, fs }), 'hash'],         // signed list, other files
    [() => P.install(tampered, b.manifest, b.sig, { dir, pub: PUB, fs }), 'hash']
  ];
  for (const [fn, code] of cases) assert.throws(fn, { code });
  assert.deepStrictEqual(fs.existsSync(dir) ? fs.readdirSync(dir) : [], []);
  const at = P.install(b.pack, b.manifest, b.sig, { dir, pub: PUB, fs });
  assert.strictEqual(at, path.join(dir, '4.6.1'));
  assert.strictEqual(fs.readFileSync(path.join(at, 'web', 'map.html'), 'utf8'), '<!doctype html><title>map 4.6.1</title>');
  assert.strictEqual(P.install(b.pack, b.manifest, b.sig, { dir, pub: PUB, fs }), at, 'a second install keeps the first');
  assert.deepStrictEqual(fs.readdirSync(dir), ['4.6.1']);
});

test('a short write in the unpacked page is caught before the folder is installed', (t) => {
  const dir = tmp(t), b = made(t, '4.6.1');
  const disk = Object.create(fs);
  disk.writeFileSync = (p, data) => fs.writeFileSync(p, p.endsWith('map.html') ? data.slice(1) : data);
  assert.throws(() => P.install(b.pack, b.manifest, b.sig, opts(dir, { fs: disk })), { code: 'hash' });
  assert.deepStrictEqual(fs.readdirSync(dir), []);
});

test('the start uses the newest intact pack for this shell that is newer than the built-in page', (t) => {
  const dir = tmp(t);
  installed(t, dir, '4.6.1');
  installed(t, dir, '4.6.3');
  installed(t, dir, '4.7.0', 2);     // made for a newer shell
  installed(t, dir, '4.5.9');        // older than the app itself
  assert.strictEqual(P.choose(opts(dir)).version, '4.6.3');
  assert.strictEqual(P.choose(opts(dir, { api: 2 })).version, '4.7.0');
  assert.strictEqual(P.choose(opts(dir, { builtin: '4.6.3' })), null, 'not newer than the built-in page');
  assert.strictEqual(P.choose(opts(dir, { pub: crypto.generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'der' }).toString('base64') })), null);
  // one changed byte on disk and that pack is passed over
  fs.appendFileSync(path.join(dir, '4.6.3', 'web', 'app', 'live.js'), ' ');
  assert.strictEqual(P.choose(opts(dir)).version, '4.6.1');
  // a script, page or style that is not on the list, put beside them later: not used either; a thumbnail list does no harm
  for (const f of ['extra.js', 'app/extra.mjs', 'x.html', 'assets/x.svg']) {
    const x = path.join(dir, '4.6.1', 'web', ...f.split('/'));
    fs.writeFileSync(x, 'x'); assert.strictEqual(P.choose(opts(dir)), null, f); fs.unlinkSync(x);
  }
  fs.writeFileSync(path.join(dir, '4.6.1', 'web', 'Thumbs.db'), 'x'); assert.strictEqual(P.choose(opts(dir)).version, '4.6.1');
  fs.unlinkSync(path.join(dir, '4.6.1', 'web', 'map.html'));
  assert.strictEqual(P.choose(opts(dir)), null);
  assert.strictEqual(P.choose(opts(path.join(dir, 'nothing-here'))), null);
});

test('a pack that keeps failing to start is marked bad, and the one before it takes over', (t) => {
  const dir = tmp(t);
  installed(t, dir, '4.6.1');
  installed(t, dir, '4.6.2');
  const o = opts(dir);
  assert.strictEqual(P.startPick(o).version, '4.6.2');
  P.markGood(o, '4.6.2');
  assert.deepStrictEqual(P.loadState(dir, fs), { bad: [], tries: {} });
  for (let i = 0; i < P.TRIES; i++) assert.strictEqual(P.startPick(o).version, '4.6.2');   // starts that never said ready
  assert.strictEqual(P.startPick(o).version, '4.6.1');
  assert.deepStrictEqual(P.loadState(dir, fs).bad, ['4.6.2']);
  assert.ok(P.isBad(o, '4.6.2'));
  P.markBad(o, '4.6.1');
  assert.strictEqual(P.startPick(o), null);
  fs.writeFileSync(path.join(dir, 'state.json'), '{broken');
  assert.deepStrictEqual(P.loadState(dir, fs), { bad: [], tries: {} });
});

test('read-only state still rolls back through older packs to the built-in page', (t) => {
  const dir = tmp(t), disk = Object.create(fs);
  installed(t, dir, '4.6.1');
  installed(t, dir, '4.6.2');
  disk.writeFileSync = () => { throw new Error('read-only'); };
  const options = () => opts(dir, { fs: disk });
  assert.strictEqual(P.startPick(options()).version, '4.6.2');
  P.markBad(options(), '4.6.2');
  assert.strictEqual(P.choose(options()).version, '4.6.1');
  assert.ok(P.isBad(options(), '4.6.2'));
  assert.strictEqual(P.startPick(options()).version, '4.6.1');
  P.markBad(options(), '4.6.1');
  assert.strictEqual(P.choose(options()), null);
  assert.strictEqual(P.startPick(options()), null);
});

test('cleanup keeps the pack in use and the newest, and drops the rest', (t) => {
  const dir = tmp(t);
  for (const v of ['4.5.9', '4.6.1', '4.6.2', '4.6.3']) installed(t, dir, v);
  fs.mkdirSync(path.join(dir, '.tmp-4.6.4-abcd'));
  fs.writeFileSync(path.join(dir, '.dl-4.6.4-abcd'), 'x');
  P.markBad(opts(dir), '4.5.8');
  P.cleanup(opts(dir), '4.6.1');
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['.dl-4.6.4-abcd', '.tmp-4.6.4-abcd', '4.6.1', '4.6.3', 'state.json'], 'a download still running stays');
  P.cleanup(opts(dir, { now: Date.now() + 2 * 3600 * 1000 }), '4.6.1');
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['4.6.1', '4.6.3', 'state.json']);
  assert.deepStrictEqual(P.loadState(dir, fs).bad, [], 'marks for versions the app already contains are dropped');
  P.cleanup(opts(dir, { builtin: '4.6.3' }), null);
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['state.json']);
});

// the updater against a fake GitHub with a Release that carries a web pack
function release(v, files) {
  return { tag_name: 'v' + v, draft: false, prerelease: false, assets: Object.keys(files).map((name) => ({ name, size: files[name].length, browser_download_url: DL + 'v' + v + '/' + name })) };
}
function relFiles(t, v, shell, o) {
  o = o || {};
  const b = made(t, v, shell);
  const exe = Buffer.from('exe ' + v), zip = Buffer.from('zip ' + v);
  const sums = `${sha(exe)}  CatsEye-${v}.exe\n${sha(zip)}  CatsEye-${v}-win.zip\n`;
  const n = P.packFiles(v);
  const files = { [`CatsEye-${v}.exe`]: exe, [`CatsEye-${v}-win.zip`]: zip, 'SHA256SUMS.txt': sums, 'SHA256SUMS.txt.sig': sign(sums), [n.pack]: o.pack || b.pack, [n.manifest]: b.manifest, [n.sig]: o.sig || b.sig };
  if (o.noPack) { delete files[n.pack]; delete files[n.manifest]; delete files[n.sig]; }
  return files;
}
function updater(t, kind, v, files, packOpt) {
  const dir = tmp(t, 'upd');
  const env = {};
  let platform = 'win32';
  if (kind === 'portable') { env.PORTABLE_EXECUTABLE_FILE = path.join(dir, 'CatsEye-4.6.0.exe'); fs.writeFileSync(env.PORTABLE_EXECUTABLE_FILE, 'old'); }
  if (kind === 'dmg') platform = 'darwin';
  const calls = [], did = { spawned: 0, quit: 0, shown: 0, opened: 0 };
  const fetch = async (url) => {
    calls.push(url);
    if (url.endsWith('/releases/latest')) return new Response(JSON.stringify(release(v, files)), { status: 200 });
    const name = url.split('/').pop();
    if (!files[name]) return new Response('', { status: 404 });
    return new Response(files[name], { status: 200, headers: { 'content-length': String(files[name].length) } });
  };
  const packs = path.join(dir, 'profile', 'pack');
  let version = '4.6.0';
  const up = U.makeUpdater({
    pubkey: PUB, fetch, headers: {}, version: () => version, platform, arch: 'x64', packaged: kind !== 'dev', env, downloads: path.join(dir, 'Downloads'), fs,
    pack: packOpt === null ? null : Object.assign({ dir: packs, api: 1 }, packOpt),
    spawn: () => {
      did.spawned++;
      const child = new EventEmitter();
      child.unref = () => {};
      setImmediate(() => child.emit('spawn'));
      return child;
    },
    openPath: async () => { did.opened++; return ''; }, showItem: () => { did.shown++; }, quit: () => { did.quit++; }
  });
  return { up, dir, packs, calls, did, setVersion: (x) => { version = x; } };
}

test('a release with a pack for this shell: a few MB into the profile folder, no exe, no restart', async (t) => {
  const s = updater(t, 'portable', '4.6.1', relFiles(t, '4.6.1'));
  const c = await s.up.check();
  assert.deepStrictEqual([c.newer, c.pack, c.auto, c.kind], [true, true, true, 'portable']);
  const steps = [];
  const r = await s.up.install((p) => steps.push(p.stage));
  assert.deepStrictEqual([r.how, r.kind, r.version, r.file], ['ready', 'pack', '4.6.1', 'CatsEye-4.6.1-web.pack']);
  assert.ok(steps.includes('dl') && steps[steps.length - 1] === 'ready');
  assert.ok(!s.calls.some((u) => u.endsWith('.exe') || u.endsWith('.zip')), 'the exe is not downloaded');
  assert.deepStrictEqual(s.did, { spawned: 0, quit: 0, shown: 0, opened: 0 });
  assert.deepStrictEqual(fs.readdirSync(s.packs), ['4.6.1']);
  assert.strictEqual(P.choose({ dir: s.packs, fs, pub: PUB, api: 1, builtin: '4.6.0' }).version, '4.6.1');
  // once the window runs 4.6.1 the same release is not new any more
  s.setVersion('4.6.1'); s.up.forget();
  assert.strictEqual((await s.up.check()).newer, false);
  await assert.rejects(s.up.install(), { code: 'latest' });
});

test('macOS and Linux .deb take packs too, where the full app cannot replace itself', async (t) => {
  const s = updater(t, 'dmg', '4.6.1', relFiles(t, '4.6.1'));
  assert.strictEqual((await s.up.install()).how, 'ready');
  assert.strictEqual(s.did.opened, 0);
});

test('a release for a newer shell, without a pack, or with a bad one goes the full way', async (t) => {
  const newShell = updater(t, 'portable', '4.7.0', relFiles(t, '4.7.0', 2));
  const c = await newShell.up.check();
  assert.deepStrictEqual([c.newer, c.pack, c.auto], [true, false, true]);
  assert.strictEqual((await newShell.up.install()).how, 'restart');
  assert.strictEqual(newShell.did.spawned, 1);

  const none = updater(t, 'zip', '4.6.1', relFiles(t, '4.6.1', 1, { noPack: true }));
  assert.strictEqual((await none.up.check()).pack, false);
  await assert.rejects(none.up.install(null, { packOnly: true }), { code: 'nopack' });
  assert.ok(!none.calls.some((u) => u.endsWith('.zip')), 'packOnly never fetches the full app');
  assert.strictEqual((await none.up.install()).how, 'opened');

  const marked = updater(t, 'zip', '4.6.1', relFiles(t, '4.6.1'));
  P.markBad({ dir: marked.packs, fs }, '4.6.1');
  assert.strictEqual((await marked.up.check()).pack, false);

  const unsigned = updater(t, 'zip', '4.6.1', relFiles(t, '4.6.1', 1, { sig: sign('something else') }));
  assert.strictEqual((await unsigned.up.check()).pack, false);

  const off = updater(t, 'zip', '4.6.1', relFiles(t, '4.6.1'), null);   // run from source without a test key
  assert.strictEqual((await off.up.check()).pack, false);
});

test('a network error while looking at the pack is not remembered as "no pack"', async (t) => {
  let fail = true;
  const files = relFiles(t, '4.6.1');
  const dir = tmp(t, 'flaky');
  const up = U.makeUpdater({
    pubkey: PUB, headers: {}, version: '4.6.0', platform: 'win32', arch: 'x64', packaged: true, env: {}, downloads: dir, fs, pack: { dir: path.join(dir, 'pack'), api: 1 },
    fetch: async (url) => {
      if (url.endsWith('/releases/latest')) return new Response(JSON.stringify(release('4.6.1', files)), { status: 200 });
      if (url.endsWith('-web.json') && fail) { fail = false; throw new Error('offline for a moment'); }
      const f = files[url.split('/').pop()];
      return f ? new Response(f, { status: 200 }) : new Response('', { status: 404 });
    },
    spawn() {}, openPath() {}, showItem() {}, quit() {}
  });
  assert.strictEqual((await up.check()).pack, false);
  assert.strictEqual((await up.check()).pack, true);
});

test('a pack changed on the server after signing is refused and nothing is kept', async (t) => {
  const files = relFiles(t, '4.6.1');
  const n = P.packFiles('4.6.1');
  const bad = Buffer.from(files[n.pack]); bad[10] ^= 1;
  files[n.pack] = bad;
  const s = updater(t, 'portable', '4.6.1', files);
  assert.strictEqual((await s.up.check()).pack, true);
  await assert.rejects(s.up.install(), { code: 'hash' });
  assert.deepStrictEqual(fs.readdirSync(s.packs), []);
});

test('builds from source and Linux arm64 take packs, but never the full app', async (t) => {
  const dev = updater(t, 'dev', '4.6.1', relFiles(t, '4.6.1'));
  assert.strictEqual((await dev.up.install()).how, 'ready');
  const devNone = updater(t, 'dev', '4.7.0', relFiles(t, '4.7.0', 2));
  await assert.rejects(devNone.up.install(), { code: 'dev' });
});

test('shell.json matches the shell files: raise api when they change', () => {
  const S = require('../desktop-map/scripts/shell-sum.js');
  const j = JSON.parse(read('desktop-map/shell.json'));
  assert.ok(Number.isInteger(j.api) && j.api >= 1);
  assert.strictEqual(S.sum(), j.sum, 'The desktop shell changed (' + S.FILES.join(', ') + '). Run node desktop-map/scripts/shell-sum.js --bump, '
    + 'so apps with the older shell get this release as a full download instead of a pack they cannot run. See CONTRIBUTING.md.');
});

test('the app ships pack.js and shell.json, and main.js loads the page and live.js from the chosen folder', () => {
  const pkg = JSON.parse(read('desktop-map/package.json'));
  for (const f of ['pack.js', 'shell.json']) assert.ok(pkg.build.files.includes(f), f);
  const main = read('desktop-map/main.js');
  assert.match(main, /const PACK_PUB = app\.isPackaged \? PUBKEY : \(process\.env\.CATSEYE_PACK_TEST_KEY \|\| ''\);/, 'a packaged app takes only the release key');
  assert.match(main, /const READY_MS = \(!app\.isPackaged && \+process\.env\.CATSEYE_PACK_READY_MS\) \|\| 60000;/);
  assert.match(main, /require\(path\.join\(root, 'app', 'live\.js'\)\)/);
  assert.match(main, /const root = WEB \+ path\.sep;/, 'navigation and IPC stay inside the page in use');
  assert.match(main, /ipcMain\.handle\('update:apply'/);
  assert.match(read('desktop-map/preload.js'), /apply: \(\) => ipcRenderer\.invoke\('update:apply'\)/);
});

test('the page downloads packs by itself, never the full app, and Apply reloads', async () => {
  const {create} = require('../app/update-controller');
  assert.match(read('app/map.js'), /\$\('brandUpd'\)\.addEventListener\('click', updates\.install\)/);
  for (const pack of [true,false]) {
    const actions = [];
    const controller = create({
      check: async () => ({newer:true, latest:'5.0.1', pack}),
      install: async o => {
        actions.push(o.packOnly);
        return pack ? {how:'ready',version:'5.0.1'} : {how:'restart'};
      },
      apply: async () => { actions.push('apply'); return {version:'5.0.1'}; }
    }, {render() {}});
    await controller.check(false);
    assert.deepEqual(actions, pack ? [true] : []);
    await controller.install();
    assert.deepEqual(actions, pack ? [true,'apply'] : [false]);
  }
  const T = require('../app/i18n.js');
  for (const k of ['upd.goTipPack', 'upd.ready', 'upd.readyTip', 'upd.applying', 'upd.errDisk']) assert.ok(T[k] && T[k].length === 7 && T[k].every(Boolean), k);
});

test('build.yml makes, signs and publishes the pack; test.yml starts the app from one', () => {
  const y = read('.github/workflows/build.yml');
  assert.match(y, /run: node scripts\/make-pack\.js/);
  assert.match(y, /node \.\.\/tools\/sign-sums\.js release\/SHA256SUMS\.txt "release\/CatsEye-\$VERSION-web\.json"/);
  assert.match(y, /\[ -f "CatsEye-\$VERSION-web\.json\.sig" \] && pack="CatsEye-\$VERSION-web\.pack CatsEye-\$VERSION-web\.json CatsEye-\$VERSION-web\.json\.sig"/);
  assert.match(y, /SHA256SUMS\.txt \$sig \$pack/);
  for (const n of Object.values(P.packFiles('$VERSION'))) assert.ok(y.includes(n), n);
  const ty = read('.github/workflows/test.yml');
  assert.match(ty, /--expect-web=pack/);
  assert.match(ty, /CATSEYE_PACK_READY_MS=5000 run --expect-web=built-in/);
});
