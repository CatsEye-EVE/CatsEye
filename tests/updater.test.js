// desktop-map/updater.js: which Release file each install type gets, the SHA256 check, and what happens after
// (restart in place, or save to Downloads and open), with a fake GitHub and a temp folder
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const U = require('../desktop-map/updater.js');
const { read } = require('./helpers');

const DL = 'https://github.com/CatsEye-EVE/CatsEye/releases/download/';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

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
    fetch: gh.fetch, headers: { 'User-Agent': 'test' }, version: '3.12.0', platform, arch: 'x64', packaged: kind !== 'dev', env, downloads, fs,
    spawn: (p, args, o) => { did.spawned.push({ p, o }); return { unref() {} }; },
    openPath: async (p) => { did.opened.push(p); return ''; }, showItem: (p) => did.shown.push(p), quit: () => { did.quit++; }
  });
  return { up, dir, downloads, env, did, gh };
}
function winFiles(v, exe) {
  const zip = Buffer.from('zip ' + v);
  return { [`CatsEye-${v}.exe`]: exe, [`CatsEye-${v}-win.zip`]: zip, 'SHA256SUMS.txt': `${sha(exe)}  CatsEye-${v}.exe\n${sha(zip)}  CatsEye-${v}-win.zip\n` };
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
  assert.strictEqual(did.spawned[0].o.env.PORTABLE_EXECUTABLE_FILE, undefined);
  assert.ok(steps.some((s) => s.stage === 'dl') && steps[steps.length - 1].stage === 'restart');
  t.mock.timers.tick(1000);
  assert.strictEqual(did.quit, 1);
});

test('AppImage: replaced in place, executable, restarted', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const img = Buffer.from('new appimage');
  const files = { 'CatsEye-3.13.0-linux-x86_64.AppImage': img, 'SHA256SUMS-linux.txt': `${sha(img)}  CatsEye-3.13.0-linux-x86_64.AppImage\n` };
  const { up, env, did } = setup('appimage', '3.13.0', files);
  const r = await up.install();
  assert.strictEqual(r.how, 'restart');
  assert.ok(fs.readFileSync(env.APPIMAGE).equals(img));
  if (process.platform !== 'win32') assert.ok(fs.statSync(env.APPIMAGE).mode & 0o100);
  assert.strictEqual(did.spawned[0].p, env.APPIMAGE);
  assert.strictEqual(did.spawned[0].o.env.APPIMAGE, undefined);
});

test('dmg, zip and deb: saved to Downloads and opened or shown, no restart', async () => {
  const dmg = Buffer.from('dmg');
  const mac = setup('dmg', '3.13.0', { 'CatsEye-3.13.0-mac.dmg': dmg, 'SHA256SUMS-mac.txt': `${sha(dmg)}  CatsEye-3.13.0-mac.dmg\n` });
  const r = await mac.up.install();
  assert.deepStrictEqual([r.how, r.kind], ['opened', 'dmg']);
  assert.deepStrictEqual(mac.did.opened, [path.join(mac.downloads, 'CatsEye-3.13.0-mac.dmg')]);
  assert.strictEqual(mac.did.spawned.length + mac.did.quit, 0);

  const zip = setup('zip', '3.13.0', winFiles('3.13.0', Buffer.from('e')));
  assert.strictEqual((await zip.up.install()).file, 'CatsEye-3.13.0-win.zip');
  assert.deepStrictEqual(zip.did.shown, [path.join(zip.downloads, 'CatsEye-3.13.0-win.zip')]);

  const deb = Buffer.from('deb');
  const lin = setup('deb', '3.13.0', { 'CatsEye-3.13.0-linux-amd64.deb': deb, 'SHA256SUMS-linux.txt': `${sha(deb)}  CatsEye-3.13.0-linux-amd64.deb\n` });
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

test('the desktop app ships updater.js and the page has the Update button', () => {
  const pkg = JSON.parse(read('desktop-map/package.json'));
  assert.ok(pkg.build.files.includes('updater.js'));
  assert.match(read('desktop-map/preload.js'), /update:check/);
  assert.match(read('map.html'), /id="brandUpd"/);
});
