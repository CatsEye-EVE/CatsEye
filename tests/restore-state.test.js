// the app opens as it was left: the desktop window's size and place (app/winstate.js, started by app/live.js in the
// main process so it comes with a web pack) and the map's zoom and position (app/map.js, wcmap:cam)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const EventEmitter = require('events');
const path = require('path');
const { read } = require('./helpers');
const W = require('../app/winstate.js');

const MAIN = { x: 0, y: 0, width: 1920, height: 1040 };       // main screen work area (taskbar at the bottom)
const RIGHT = { x: 1920, y: 0, width: 2560, height: 1400 };    // a second screen to the right

test('a place on a screen that is still there is kept', () => {
  assert.deepStrictEqual(W.fit({ x: 2100, y: 80, width: 1600, height: 1000 }, [MAIN, RIGHT]), { x: 2100, y: 80, width: 1600, height: 1000 });
  assert.deepStrictEqual(W.fit({ x: 40, y: 30, width: 1200, height: 800 }, [MAIN]), { x: 40, y: 30, width: 1200, height: 800 });
});

test('a window whose screen is gone goes to the middle of the main screen, keeping its size', () => {
  assert.deepStrictEqual(W.fit({ x: 2100, y: 80, width: 1600, height: 1000 }, [MAIN]), { x: 160, y: 20, width: 1600, height: 1000 });
});

test('a title bar off every screen does not count as on screen', () => {
  // only the lower part would show: the window could not be dragged back
  assert.deepStrictEqual(W.fit({ x: 100, y: -700, width: 1200, height: 800 }, [MAIN]), { x: 360, y: 120, width: 1200, height: 800 });
});

test('the window is fitted to the screen it is on, and never under the minimum size', () => {
  assert.deepStrictEqual(W.fit({ x: 2000, y: 10, width: 4000, height: 3000 }, [MAIN, RIGHT]), { x: 1920, y: 0, width: 2560, height: 1400 });
  assert.deepStrictEqual(W.fit({ x: 1500, y: 600, width: 1000, height: 700 }, [MAIN]), { x: 920, y: 340, width: 1000, height: 700 });
  assert.deepStrictEqual(W.fit({ x: 10, y: 10, width: 300, height: 200 }, [MAIN]), { x: 10, y: 10, width: 960, height: 600 });
});

test('nothing usable saved keeps the default window', () => {
  for (const bad of [null, {}, { x: 0, y: 0, width: 0, height: 500 }, { x: 'a', y: 0, width: 900, height: 700 }, { x: NaN, y: 0, width: 900, height: 700 }]) {
    assert.strictEqual(W.fit(bad, [MAIN]), null);
  }
  assert.strictEqual(W.fit({ x: 0, y: 0, width: 1000, height: 700 }, []), null);
});

// ---- the window wiring, with stand-ins for Electron ----
class FakeWin extends EventEmitter {
  constructor(parent) { super(); this.parent = parent || null; this.bounds = { x: 100, y: 100, width: 1440, height: 900 }; this.max = false; this.full = false; this.gone = false; this.maxCalls = 0; }
  getParentWindow() { return this.parent; }
  isDestroyed() { return this.gone; }
  setBounds(b) { this.bounds = Object.assign({}, b); }
  getNormalBounds() { return Object.assign({}, this.bounds); }
  isMaximized() { return this.max; }
  isFullScreen() { return this.full; }
  maximize() { this.max = true; this.maxCalls++; }
}
function fakeElectron(wins) {
  const app = new EventEmitter();
  app.getPath = () => '/user';
  const screen = { getPrimaryDisplay: () => ({ workArea: MAIN }), getAllDisplays: () => [{ workArea: MAIN }, { workArea: RIGHT }] };
  return { app, screen, BrowserWindow: { getAllWindows: () => wins } };
}
function fakeFs(files) {
  return {
    files,
    readFileSync: (f) => { if (!(f in files)) throw new Error('ENOENT'); return files[f]; },
    writeFileSync: (f, d) => { files[f] = d; },
    renameSync: (a, b) => { files[b] = files[a]; delete files[a]; }
  };
}
const FILE = path.join('/user', W.FILE);
const create = (e, w) => { e.app.emit('browser-window-created', {}, w); return w; };

test('the window takes back its saved place when it is made, and is maximized as it is shown', () => {
  const e = fakeElectron([]), fs = fakeFs({ [FILE]: JSON.stringify({ v: 1, x: 2200, y: 50, width: 1700, height: 1100, maximized: true }) });
  W.install(e, fs, path, false);
  const w = create(e, new FakeWin());
  assert.deepStrictEqual(w.bounds, { x: 2200, y: 50, width: 1700, height: 1100 });
  assert.strictEqual(w.max, false, 'not before it is shown');
  w.emit('ready-to-show');
  assert.strictEqual(w.maxCalls, 1);
});

test('the CI starts keep the window hidden: no maximize', () => {
  const e = fakeElectron([]), fs = fakeFs({ [FILE]: JSON.stringify({ v: 1, x: 10, y: 10, width: 1000, height: 700, maximized: true }) });
  W.install(e, fs, path, true);
  const w = create(e, new FakeWin());
  w.emit('ready-to-show');
  assert.strictEqual(w.maxCalls, 0);
  assert.deepStrictEqual(w.bounds, { x: 10, y: 10, width: 1000, height: 700 });
});

test('moving, maximizing and closing save the normal-state place', async () => {
  const e = fakeElectron([]), fs = fakeFs({});
  W.install(e, fs, path, false);
  const w = create(e, new FakeWin());
  assert.ok(!(FILE in fs.files), 'nothing saved yet: no file meant the default window');
  w.bounds = { x: 300, y: 200, width: 1200, height: 800 };
  w.emit('move');
  await new Promise((r) => setTimeout(r, 650));
  assert.deepStrictEqual(JSON.parse(fs.files[FILE]), { v: 1, x: 300, y: 200, width: 1200, height: 800, maximized: false });
  w.max = true; w.emit('maximize');
  assert.strictEqual(JSON.parse(fs.files[FILE]).maximized, true);
  w.max = false; w.full = true; w.emit('close');
  assert.strictEqual(JSON.parse(fs.files[FILE]).maximized, true, 'full screen comes back maximized');
});

test('the EVE login window (it has a parent) is left alone', () => {
  const e = fakeElectron([]), fs = fakeFs({ [FILE]: JSON.stringify({ v: 1, x: 10, y: 10, width: 1000, height: 700 }) });
  W.install(e, fs, path, false);
  const main = create(e, new FakeWin());
  const login = create(e, new FakeWin(main));
  assert.deepStrictEqual(login.bounds, { x: 100, y: 100, width: 1440, height: 900 });
  login.bounds = { x: 5, y: 5, width: 520, height: 780 };
  login.emit('close');
  assert.ok(!(FILE in fs.files) || JSON.parse(fs.files[FILE]).width !== 520);
});

test('a page loaded while the app runs takes the window over without moving it', () => {
  const w = new FakeWin(), e = fakeElectron([w]), fs = fakeFs({ [FILE]: JSON.stringify({ v: 1, x: 10, y: 10, width: 1000, height: 700 }) });
  const first = W.install(e, fs, path, false);
  assert.deepStrictEqual(w.bounds, { x: 100, y: 100, width: 1440, height: 900 }, 'an open window keeps its place');
  first.detach();
  assert.strictEqual(w.listenerCount('close'), 0, 'the old page lets go');
  assert.strictEqual(e.app.listenerCount('browser-window-created'), 0);
  W.install(e, fs, path, false);
  assert.strictEqual(w.listenerCount('close'), 1, 'one page saves, not two');
  w.emit('close');
  assert.strictEqual(JSON.parse(fs.files[FILE]).width, 1440);
});

test('live.js starts the window state only in the desktop main process, and the desktop page carries it', () => {
  const live = read('app/live.js');
  assert.match(live, /if \(typeof process === 'object' && process\.type === 'browser'\) \{\s*try \{ require\('\.\/winstate\.js'\)\.start\(\); \} catch \(e\)/);
  assert.match(read('desktop-map/scripts/prepare-web.js'), /'app\/live\.js', 'app\/winstate\.js'/);
  // the shell is unchanged: the window state reaches 4.6.0 apps in the web pack
  assert.ok(!/winstate/.test(read('desktop-map/main.js')));
  assert.match(read('CONTRIBUTING.md'), /app\/winstate\.js/);
});

test('the map opens at its saved zoom and position, saved shortly after it stops moving and on leaving', () => {
  const js = read('app/map.js');
  assert.match(js, /if \(fresh \|\| stillPlaced\(\)\) place\(\); else draw\(\);/);
  assert.match(js, /if \(W && camBack\(\)\) draw\(\); else fit\(\);/);
  assert.match(js, /function camBack\(\) \{\s*var c = load\('cam', null\);/);
  assert.match(js, /c\[2\] < 0\.3 \|\| c\[2\] > 60\) return false;/);
  assert.match(js, /function draw\(\) \{\s*camSoon\(\);[\s\S]*?raf = requestAnimationFrame\(paint\);/);
  assert.match(js, /window\.addEventListener\('pagehide', function \(\) \{ camSave\(\); snapSave\(\); \}\);/);
  // the first size comes before share links are read, so a link still moves the map
  assert.ok(js.indexOf("    resize();\n") < js.indexOf('if (applyShare(location.hash) || adminHash()) clearHash();'));
});
