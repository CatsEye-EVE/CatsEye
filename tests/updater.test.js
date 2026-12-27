// desktop-map/updater.js: which Release file each install type gets, the SHA256 check, and what happens after
// (restart in place, or save to Downloads and open), with a fake GitHub and a temp folder
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { EventEmitter } = require('node:events');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const U = require('../desktop-map/updater.js');
const { read } = require('./helpers');

const DL = 'https://github.com/CatsEye-EVE/CatsEye/releases/download/';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
// a throwaway key pair standing in for the release key; files lists get a .sig made with it
const KEYS = crypto.generateKeyPairSync('ed25519');
const PUB = KEYS.publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
const signed = (text, key) => crypto.sign(null, Buffer.from(text), key || KEYS.privateKey).toString('base64') + '\n';
const withSig = (files) => { for (const n of Object.keys(files)) if (/^SHA256SUMS.*\.txt$/.test(n)) files[n + '.sig'] = signed(files[n]); return files; };

function release(v, files) {
  return {
    tag_name: 'v' + v, draft: false, prerelease: false,
    assets: Object.keys(files).map((name) => ({ name, size: files[name].length, browser_download_url: DL + 'v' + v + '/' + name }))
  };
}
// a fake GitHub: the API answer plus each file of the Release
function github(v, files, opts) {
  opts = opts || {};
  const calls = [];
  const fetch = async (url) => {
    calls.push(url);
    if (opts.offline) throw new Error('offline');
    if (url.endsWith('/releases/latest')) return new Response(JSON.stringify(release(v, opts.listed || files)), { status: 200 });
    const name = url.split('/').pop();
    if (!files[name]) return new Response('', { status: 404 });
    return new Response(files[name], { status: 200, headers: { 'content-length': String(files[name].length) } });
  };
  return { fetch, calls };
}
function setup(kind, v, files, opts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-upd-'));
  const downloads = path.join(dir, 'Downloads');
  const env = {};
  let platform = 'linux';
  if (kind === 'portable') { platform = 'win32'; env.PORTABLE_EXECUTABLE_FILE = path.join(dir, 'CatsEye-3.12.0.exe'); fs.writeFileSync(env.PORTABLE_EXECUTABLE_FILE, 'old'); }
  if (kind === 'zip') platform = 'win32';
  if (kind === 'dmg') platform = 'darwin';
  if (kind === 'appimage') { env.APPIMAGE = path.join(dir, 'CatsEye-3.12.0-linux-x86_64.AppImage'); fs.writeFileSync(env.APPIMAGE, 'old'); }
  const gh = github(v, files, opts);
  const did = { spawned: [], opened: [], shown: [], quit: 0 };
  const up = U.makeUpdater({
    pubkey: opts && 'pubkey' in opts ? opts.pubkey : PUB, fetch: gh.fetch, headers: { 'User-Agent': 'test' }, version: '3.12.0', platform, arch: 'x64', packaged: kind !== 'dev', env, downloads, fs: opts && opts.fs || fs,
    spawn: (p, args, o) => {
      did.spawned.push({ p, o });
      const child = new EventEmitter();
      child.unref = () => { did.unref = true; };
      setImmediate(() => {
        if (opts && opts.launchError) child.emit('error', opts.launchError);
        else child.emit('spawn');
      });
      return child;
    },
    spawnFailed: () => { did.recovered = true; },
    openPath: async (p) => { did.opened.push(p); return opts && opts.openError || ''; }, showItem: (p) => did.shown.push(p), quit: () => { did.quit++; }
  });
  return { up, dir, downloads, env, did, gh };
}
function winFiles(v, exe) {
  const zip = Buffer.from('zip ' + v);
  const sums = `${sha(exe)}  CatsEye-${v}.exe\n${sha(zip)}  CatsEye-${v}-win.zip\n`;
  return { [`CatsEye-${v}.exe`]: exe, [`CatsEye-${v}-win.zip`]: zip, 'SHA256SUMS.txt': sums, 'SHA256SUMS.txt.sig': signed(sums) };
}

test('install type from platform, packaging and the portable / AppImage variables', () => {
  const k = (platform, env, packaged, arch) => U.kindOf({ platform, env: env || {}, packaged: packaged !== false, arch: arch || 'x64' });
  assert.strictEqual(k('win32', { PORTABLE_EXECUTABLE_FILE: 'C:\\a\\CatsEye-3.12.0.exe' }), 'portable');
  assert.strictEqual(k('win32'), 'zip');
  assert.strictEqual(k('darwin', {}, true, 'arm64'), 'dmg');
  assert.strictEqual(k('linux', { APPIMAGE: '/x.AppImage' }), 'appimage');
  assert.strictEqual(k('linux'), 'deb');
  assert.strictEqual(k('linux', {}, true, 'arm64'), 'none');
  assert.strictEqual(k('win32', {}, false), 'dev');
});

test('file names match what build.yml publishes', () => {
  const yml = read('.github/workflows/build.yml');
  for (const kind of ['portable', 'zip', 'dmg', 'appimage', 'deb']) {
    const f = U.filesFor(kind, '$VERSION');
    assert.ok(yml.includes(`"${f.file}"`), kind + ': ' + f.file);
    assert.ok(yml.includes(f.sums), kind + ': ' + f.sums);
  }
  assert.strictEqual(U.filesFor('none', '1.0.0'), null);
});

test('only this repository\'s download addresses for the tag are kept', () => {
  const r = U.parseRelease({
    tag_name: 'v3.13.0',
    assets: [
      { name: 'CatsEye-3.13.0.exe', browser_download_url: DL + 'v3.13.0/CatsEye-3.13.0.exe', size: 5 },
      { name: 'evil.exe', browser_download_url: 'https://example.com/evil.exe' },
      { name: 'CatsEye-3.13.0-win.zip', browser_download_url: DL + 'v3.12.0/CatsEye-3.13.0-win.zip' },
      { name: '../x', browser_download_url: DL + 'v3.13.0/../x' }
    ]
  });
  assert.deepStrictEqual(Object.keys(r.assets), ['CatsEye-3.13.0.exe']);
  assert.strictEqual(U.parseRelease({ tag_name: 'nightly' }), null);
  assert.strictEqual(U.parseRelease({ tag_name: 'v4.0.0', prerelease: true }), null);
});

test('SHA256 lines from sha256sum and shasum', () => {
  const h = 'a'.repeat(64);
  assert.strictEqual(U.hashFor(`${h}  CatsEye-1.0.0.exe\r\n`, 'CatsEye-1.0.0.exe'), h);
  assert.strictEqual(U.hashFor(`${h.toUpperCase()} *CatsEye-1.0.0-mac.dmg`, 'CatsEye-1.0.0-mac.dmg'), h);
  assert.strictEqual(U.hashFor(`${h}  CatsEye-1.0.0.exe.bak`, 'CatsEye-1.0.0.exe'), null);
});

test('check says whether a newer version is out and its file is there', async () => {
  const { up } = setup('portable', '3.13.0', winFiles('3.13.0', Buffer.from('new exe')));
  const r = await up.check();
  assert.deepStrictEqual([r.latest, r.newer, r.kind, r.auto, r.ready], ['3.13.0', true, 'portable', true, true]);
  const same = await setup('zip', '3.12.0', winFiles('3.12.0', Buffer.from('x'))).up.check();
  assert.strictEqual(same.newer, false);
  await assert.rejects(setup('zip', '3.13.0', {}, { offline: true }).up.check(), { code: 'check' });
});

test('portable exe: new exe next to the old one, started, app quits', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const exe = Buffer.alloc(300000, 7);
  const { up, dir, did, env } = setup('portable', '3.13.0', winFiles('3.13.0', exe));
  const steps = [];
  const r = await up.install((p) => steps.push(p));
  const dest = path.join(dir, 'CatsEye-3.13.0.exe');
  assert.deepStrictEqual(r, { how: 'restart', kind: 'portable', file: 'CatsEye-3.13.0.exe', version: '3.13.0' });
  assert.ok(fs.readFileSync(dest).equals(exe));
  assert.strictEqual(fs.readFileSync(env.PORTABLE_EXECUTABLE_FILE, 'utf8'), 'old');
  assert.ok(!fs.existsSync(dest + '.part'));
  assert.strictEqual(did.spawned[0].p, dest);
  assert.strictEqual(did.unref, true);
  assert.strictEqual(did.spawned[0].o.env.PORTABLE_EXECUTABLE_FILE, undefined);
  assert.ok(steps.some((s) => s.stage === 'dl') && steps[steps.length - 1].stage === 'restart');
  t.mock.timers.tick(1000);
  assert.strictEqual(did.quit, 1);
});

test('a refused launch reports failure and leaves the app running', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const launchError = Object.assign(new Error('blocked'), { code: 'EACCES' });
  const { up, did } = setup('portable', '3.13.0', winFiles('3.13.0', Buffer.from('exe')), { launchError });
  const steps = [];
  await assert.rejects(up.install((p) => steps.push(p.stage)), { code: 'launch' });
  t.mock.timers.tick(1000);
  assert.strictEqual(did.recovered, true);
  assert.strictEqual(did.quit, 0);
  assert.ok(!did.unref && !steps.includes('restart'));
});

test('AppImage: finish short writes, reject stalled writes and check the saved bytes', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const img = Buffer.from('new appimage');
  const files = withSig({ 'CatsEye-3.13.0-linux-x86_64.AppImage': img, 'SHA256SUMS-linux.txt': `${sha(img)}  CatsEye-3.13.0-linux-x86_64.AppImage\n` });
  for (const mode of ['short', 'stall', 'corrupt']) {
    const disk = Object.create(fs);
    disk.writeSync = (fd, buf, off = 0, len = buf.length) => {
      if (mode === 'corrupt') return fs.writeSync(fd, Buffer.alloc(len));
      if (mode === 'stall' && off) return 0;
      return fs.writeSync(fd, buf, off, Math.min(len, 5));
    };
    const { up, env, did } = setup('appimage', '3.13.0', files, { fs: disk });
    if (mode === 'short') {
      await up.install();
      assert.ok(fs.readFileSync(env.APPIMAGE).equals(img));
    } else {
      await assert.rejects(up.install(), { code: mode === 'stall' ? 'disk' : 'hash' });
      assert.strictEqual(fs.readFileSync(env.APPIMAGE, 'utf8'), 'old');
      assert.strictEqual(did.spawned.length + did.quit, 0);
    }
    assert.ok(!fs.existsSync(env.APPIMAGE + '.part'));
  }
});

test('AppImage: replaced in place, executable, restarted', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const img = Buffer.from('new appimage');
  const files = withSig({ 'CatsEye-3.13.0-linux-x86_64.AppImage': img, 'SHA256SUMS-linux.txt': `${sha(img)}  CatsEye-3.13.0-linux-x86_64.AppImage\n` });
  const { up, env, did } = setup('appimage', '3.13.0', files);
  const r = await up.install();
  assert.strictEqual(r.how, 'restart');
  assert.ok(fs.readFileSync(env.APPIMAGE).equals(img));
  assert.ok(!fs.existsSync(env.APPIMAGE + '.before-update'));
  if (process.platform !== 'win32') assert.ok(fs.statSync(env.APPIMAGE).mode & 0o100);
  assert.strictEqual(did.spawned[0].p, env.APPIMAGE);
  assert.strictEqual(did.spawned[0].o.env.APPIMAGE, undefined);
});

test('a dmg that macOS could not open is not reported as opened', async () => {
  const dmg = Buffer.from('dmg');
  const files = withSig({ 'CatsEye-3.13.0-mac.dmg': dmg, 'SHA256SUMS-mac.txt': `${sha(dmg)}  CatsEye-3.13.0-mac.dmg\n` });
  const { up, did } = setup('dmg', '3.13.0', files, { openError: 'blocked' });
  await assert.rejects(up.install(), { code: 'launch' });
  assert.strictEqual(did.quit, 0);
});

test('a full disk is told as such, and the old AppImage stays', async () => {
  const img = Buffer.from('new appimage');
  const files = withSig({ 'CatsEye-3.13.0-linux-x86_64.AppImage': img, 'SHA256SUMS-linux.txt': `${sha(img)}  CatsEye-3.13.0-linux-x86_64.AppImage\n` });
  const disk = Object.create(fs);
  disk.writeSync = () => { throw Object.assign(new Error('no space left on device'), { code: 'ENOSPC' }); };
  const { up, env, did } = setup('appimage', '3.13.0', files, { fs: disk });
  await assert.rejects(up.install(), { code: 'disk' });
  assert.strictEqual(fs.readFileSync(env.APPIMAGE, 'utf8'), 'old');
  assert.ok(!fs.existsSync(env.APPIMAGE + '.part'));
  assert.strictEqual(did.spawned.length + did.quit, 0);
});

test('dmg, zip and deb: saved to Downloads and opened or shown, no restart', async () => {
  const dmg = Buffer.from('dmg');
  const mac = setup('dmg', '3.13.0', withSig({ 'CatsEye-3.13.0-mac.dmg': dmg, 'SHA256SUMS-mac.txt': `${sha(dmg)}  CatsEye-3.13.0-mac.dmg\n` }));
  const r = await mac.up.install();
  assert.deepStrictEqual([r.how, r.kind], ['opened', 'dmg']);
  assert.deepStrictEqual(mac.did.opened, [path.join(mac.downloads, 'CatsEye-3.13.0-mac.dmg')]);
  assert.strictEqual(mac.did.spawned.length + mac.did.quit, 0);

  const zip = setup('zip', '3.13.0', winFiles('3.13.0', Buffer.from('e')));
  assert.strictEqual((await zip.up.install()).file, 'CatsEye-3.13.0-win.zip');
  assert.deepStrictEqual(zip.did.shown, [path.join(zip.downloads, 'CatsEye-3.13.0-win.zip')]);

  const deb = Buffer.from('deb');
  const lin = setup('deb', '3.13.0', withSig({ 'CatsEye-3.13.0-linux-amd64.deb': deb, 'SHA256SUMS-linux.txt': `${sha(deb)}  CatsEye-3.13.0-linux-amd64.deb\n` }));
  assert.strictEqual((await lin.up.install()).kind, 'deb');
  assert.ok(fs.existsSync(path.join(lin.downloads, 'CatsEye-3.13.0-linux-amd64.deb')));
});

test('a second click does not download a file that is already there', async () => {
  const s = setup('zip', '3.13.0', winFiles('3.13.0', Buffer.from('e')));
  await s.up.install();
  const n = s.gh.calls.filter((u) => u.endsWith('-win.zip')).length;
  await s.up.install();
  assert.strictEqual(s.gh.calls.filter((u) => u.endsWith('-win.zip')).length, n);
  assert.strictEqual(s.did.shown.length, 2);
});

test('a file that does not match its SHA256 is deleted and nothing starts', async () => {
  const files = winFiles('3.13.0', Buffer.from('good'));
  files['CatsEye-3.13.0.exe'] = Buffer.from('tampered');
  const { up, dir, did } = setup('portable', '3.13.0', files);
  await assert.rejects(up.install(), { code: 'hash' });
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['CatsEye-3.12.0.exe']);
  assert.strictEqual(did.spawned.length + did.quit, 0);
});

test('macOS or Linux files not on the Release yet, dev runs and the newest version say so', async () => {
  const exe = Buffer.from('x');
  await assert.rejects(setup('dmg', '3.13.0', winFiles('3.13.0', exe)).up.install(), { code: 'notyet' });
  await assert.rejects(setup('dev', '3.13.0', winFiles('3.13.0', exe)).up.install(), { code: 'dev' });
  await assert.rejects(setup('zip', '3.12.0', winFiles('3.12.0', exe)).up.install(), { code: 'latest' });
  const files = winFiles('3.13.0', exe);
  const gone = setup('zip', '3.13.0', { 'SHA256SUMS.txt': files['SHA256SUMS.txt'] }, { listed: files });
  await assert.rejects(gone.up.install(), { code: 'net' });
  assert.deepStrictEqual(fs.existsSync(gone.downloads) ? fs.readdirSync(gone.downloads) : [], []);
});

test('an unsigned, wrongly signed or unknown-key SHA256 list installs nothing', async () => {
  const good = winFiles('3.13.0', Buffer.from('new'));
  const unsigned = Object.assign({}, good); delete unsigned['SHA256SUMS.txt.sig'];
  const other = crypto.generateKeyPairSync('ed25519').privateKey;
  const forged = Object.assign({}, good, { 'SHA256SUMS.txt.sig': signed(good['SHA256SUMS.txt'], other) });
  const swapped = winFiles('3.13.0', Buffer.from('evil'));
  swapped['SHA256SUMS.txt.sig'] = good['SHA256SUMS.txt.sig'];   // someone else's files under the real signature
  for (const [files, opts] of [[unsigned], [forged], [swapped], [good, { pubkey: '' }]]) {
    const { up, dir, did } = setup('portable', '3.13.0', files, opts);
    await assert.rejects(up.install(), { code: 'sign' });
    assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['CatsEye-3.12.0.exe']);
    assert.strictEqual(did.spawned.length + did.quit, 0);
  }
  assert.strictEqual((await setup('zip', '3.13.0', unsigned).up.check()).signed, false);
  assert.strictEqual((await setup('zip', '3.13.0', good).up.check()).signed, true);
});

test('verifySums takes only a 64-byte signature of the exact text', () => {
  const t = 'abc  CatsEye-3.13.0.exe\n';
  assert.ok(U.verifySums(t, signed(t), PUB));
  assert.ok(!U.verifySums(t + ' ', signed(t), PUB));
  assert.ok(!U.verifySums(t, 'not base64!', PUB));
  assert.ok(!U.verifySums(t, '', PUB));
  assert.ok(!U.verifySums(t, signed(t), ''));
});

test('tools/sign-sums.js signs with the secret and refuses a key that does not match the app', async (t) => {
  const { execFileSync } = require('child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-sign-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  // a copy of the repository files the script needs, with the test key as the app's public key
  fs.mkdirSync(path.join(dir, 'tools')); fs.mkdirSync(path.join(dir, 'desktop-map'));
  fs.copyFileSync(path.join(__dirname, '..', 'tools', 'sign-sums.js'), path.join(dir, 'tools', 'sign-sums.js'));
  fs.copyFileSync(path.join(__dirname, '..', 'desktop-map', 'pack.js'), path.join(dir, 'desktop-map', 'pack.js'));
  fs.writeFileSync(path.join(dir, 'desktop-map', 'updater.js'),
    read('desktop-map/updater.js').replace(/^const PUBKEY = '[^']*';/m, `const PUBKEY = '${PUB}';`));
  const list = path.join(dir, 'SHA256SUMS.txt');
  fs.writeFileSync(list, 'abc  CatsEye-3.13.0.exe\n');
  const run = (key) => execFileSync(process.execPath, [path.join(dir, 'tools', 'sign-sums.js'), list],
    { env: Object.assign({}, process.env, { UPDATE_SIGNING_KEY: key }), stdio: 'pipe' }).toString();
  assert.match(run(''), /not set/);
  assert.ok(!fs.existsSync(list + '.sig'));
  run(KEYS.privateKey.export({ type: 'pkcs8', format: 'pem' }));
  assert.ok(U.verifySums(fs.readFileSync(list, 'utf8'), fs.readFileSync(list + '.sig', 'utf8'), PUB));
  fs.unlinkSync(list + '.sig');
  const wrong = crypto.generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'pem' });
  assert.throws(() => run(wrong));
  assert.ok(!fs.existsSync(list + '.sig'));
});

test('build.yml signs every SHA256 list and uploads the .sig files', () => {
  const y = read('.github/workflows/build.yml');
  for (const f of ['SHA256SUMS.txt', 'SHA256SUMS-linux.txt', 'SHA256SUMS-mac.txt']) {
    assert.ok(y.includes('node ../tools/sign-sums.js release/' + f), f);
    assert.ok(y.includes(f + '.sig'), f + '.sig');
  }
  assert.strictEqual((y.match(/secrets\.UPDATE_SIGNING_KEY/g) || []).length, 3);
});

test('the desktop app ships updater.js and the page has the Update button', () => {
  const pkg = JSON.parse(read('desktop-map/package.json'));
  assert.ok(pkg.build.files.includes('updater.js'));
  assert.match(read('desktop-map/preload.js'), /update:check/);
  assert.match(read('map.html'), /id="brandUpd"/);
});

// reported 2026-12-23: a tab open for days showed the words of 5.1 while 5.3 was out, and nothing on the page said so
test('an open web page says when a newer version is out, and a click loads it', () => {
  const src = read('app/map.js'), cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
  const page = (o) => { const el = { classList: { on: {}, toggle(k, v) { this.on[k] = v; } }, removeAttribute() { delete this.href; }, on: {}, addEventListener(k, f) { this.on[k] = f; } }, loaded = [];
    const ctx = Object.assign({ isDesktop: false, onClaude: false, newer: null, window: { WC_VERSION: '5.3.2', WCLive: { REPO: 'o/r' } }, $: () => el, t: (k, v) => k + ':' + v, updApi: () => null, renderUpd() {}, location: { reload: () => loaded.push(1) } }, o);
    vm.runInNewContext(cut('  function renderVersion(', '  function checkUpdate(') + cut('  function initUpd(', '  function renderAll(') + '\nrenderVersion(); initUpd(); this.say = pageOld;', ctx); return { el, ctx, loaded }; };
  const p = page(), click = (e) => p.el.on.click(Object.assign({ preventDefault() { this.no = 1; } }, e));
  for (const v of ['5.3.2', '5.3.1', '', 'x', '6']) { p.ctx.say(v); assert.equal(p.el.textContent, 'v5.3.2', v); } click({}); assert.equal(p.loaded.length, 0, 'the release page, as before');
  p.ctx.say('5.3.10'); assert.equal(p.el.textContent, 'v5.3.2 → 5.3.10'); assert.equal(p.el.title, 'ver.reload:5.3.10'); assert.ok(p.el.classList.on.new); click({}); assert.equal(p.loaded.length, 1);
  const d = page({ isDesktop: true }); d.ctx.say('5.3.10'); assert.equal(d.el.textContent, 'v5.3.2', 'the app has its own updater');
  assert.match(src, /onVersion: pageOld/); assert.match(read('app/promo.js'), /if \(relV && o && o\.onVersion\) o\.onVersion\(relV\);/);
});

test('AppImage launch rejection puts back the old executable despite a stale backup', async () => {
  const img = Buffer.from('new appimage');
  const files = withSig({ 'CatsEye-3.13.0-linux-x86_64.AppImage': img, 'SHA256SUMS-linux.txt': `${sha(img)}  CatsEye-3.13.0-linux-x86_64.AppImage\n` });
  const { up, env, did } = setup('appimage', '3.13.0', files, { launchError: Error('blocked') });
  fs.writeFileSync(env.APPIMAGE + '.before-update', 'stale');
  fs.writeFileSync(env.APPIMAGE + '.old', 'a copy the user keeps');
  await assert.rejects(up.install(), { code: 'launch' });
  assert.equal(fs.readFileSync(env.APPIMAGE, 'utf8'), 'old');
  assert.equal(fs.readFileSync(env.APPIMAGE + '.old', 'utf8'), 'a copy the user keeps');
  assert.equal(did.recovered, true);
  assert.equal(did.quit, 0);
});

test('an AppImage on a disk without hard links still updates', async () => {
  const img = Buffer.from('new appimage');
  const files = withSig({ 'CatsEye-3.13.0-linux-x86_64.AppImage': img, 'SHA256SUMS-linux.txt': `${sha(img)}  CatsEye-3.13.0-linux-x86_64.AppImage\n` });
  const { up, env } = setup('appimage', '3.13.0', files, { fs: Object.assign({}, fs, { linkSync() { throw Object.assign(Error('not supported'), { code: 'EPERM' }); } }) });
  await up.install();
  assert.equal(fs.readFileSync(env.APPIMAGE, 'utf8'), 'new appimage');
  assert.ok(!fs.existsSync(env.APPIMAGE + '.before-update'));
});
