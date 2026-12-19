/* The desktop app's window keeps its size, place and maximized state from one start to the next.
   Runs in the Electron main process. app/live.js loads it there, so it comes with the page and a web pack updates
   it like any page file (the shell, desktop-map/main.js, stays as it is).
   Saved in <userData>/window-state.json: {"v": 1, "x", "y", "width", "height", "maximized"}, the normal-state
   rectangle in screen points. At the next start the window takes it back if it still sits on a screen that is
   there now (a monitor that was unplugged sends it to the main screen), fitted to that screen's work area. A page
   loaded while the app runs (Apply on a web pack) takes the window over from the one before, without moving it.
   The geometry (fit) is plain and exported for tests. */
'use strict';

var KEY = Symbol.for('catseye.winstate');
var FILE = 'window-state.json';
var MIN_W = 960, MIN_H = 600;   // the window's minimum size in desktop-map/main.js
var GRAB_W = 100, GRAB_H = 30;  // this much of the top edge (title bar) has to be on a screen to keep the place
var SAVE_MS = 500;

function num(v) { return typeof v === 'number' && isFinite(v); }
function overlap(a0, a1, b0, b1) { return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)); }

// saved: what was saved; areas: the work areas of the screens there are now, the main screen first.
// Returns {x, y, width, height} that fits on one of them, or null to keep the default.
function fit(saved, areas) {
  if (!saved || !num(saved.x) || !num(saved.y) || !num(saved.width) || !num(saved.height) || !areas || !areas.length) return null;
  if (saved.width <= 0 || saved.height <= 0) return null;
  var r = { x: Math.round(saved.x), y: Math.round(saved.y), width: Math.round(saved.width), height: Math.round(saved.height) };
  var best = null, most = 0;
  areas.forEach(function (a) {
    var top = overlap(r.x, r.x + r.width, a.x, a.x + a.width) >= GRAB_W && overlap(r.y, r.y + GRAB_H, a.y, a.y + a.height) >= GRAB_H;
    var area = overlap(r.x, r.x + r.width, a.x, a.x + a.width) * overlap(r.y, r.y + r.height, a.y, a.y + a.height);
    if (top && area > most) { best = a; most = area; }
  });
  var a = best || areas[0];
  var w = Math.min(Math.max(r.width, MIN_W), a.width), h = Math.min(Math.max(r.height, MIN_H), a.height);
  if (!best) return { x: Math.round(a.x + (a.width - w) / 2), y: Math.round(a.y + (a.height - h) / 2), width: w, height: h };
  return { x: Math.min(Math.max(r.x, a.x), a.x + a.width - w), y: Math.min(Math.max(r.y, a.y), a.y + a.height - h), width: w, height: h };
}

// the window as it should be saved: its normal-state rectangle and whether it is maximized (full screen counts)
function snapshot(win) {
  var b = win.getNormalBounds();
  return { v: 1, x: b.x, y: b.y, width: b.width, height: b.height, maximized: win.isMaximized() || win.isFullScreen() };
}

function read(fs, file) {
  try { var d = JSON.parse(fs.readFileSync(file, 'utf8')); return d && d.v === 1 ? d : null; } catch (e) { return null; }
}
function write(fs, file, d) {
  var tmp = file + '.tmp';
  try { fs.writeFileSync(tmp, JSON.stringify(d)); fs.renameSync(tmp, file); } catch (e) { /* the next save tries again */ }
}

// e: {app, screen, BrowserWindow}, fs, path; quiet: the CI starts (--smoke-test, --start-test), which keep the window hidden
function install(e, fs, path, quiet) {
  var app = e.app, file = path.join(app.getPath('userData'), FILE);
  var win = null, timer = 0, off = [];
  function on(target, ev, fn) { target.on(ev, fn); off.push(function () { target.removeListener(ev, fn); }); }
  function save() {
    clearTimeout(timer); timer = 0;
    if (win && !win.isDestroyed()) write(fs, file, snapshot(win));
  }
  function soon() { clearTimeout(timer); timer = setTimeout(save, SAVE_MS); }
  function restore(w) {
    var d = read(fs, file);
    if (!d) return;
    var areas = [e.screen.getPrimaryDisplay()].concat(e.screen.getAllDisplays()).map(function (s) { return s.workArea; });
    var r = fit(d, areas);
    if (r) w.setBounds(r);
    // maximize when the window is about to be shown: this runs before main.js shows it, and maximize() would show it
    // early on Windows. The CI starts never show the window.
    if (d.maximized && !quiet) w.once('ready-to-show', function () { if (!w.isDestroyed()) w.maximize(); });
  }
  function watch(w, fresh) {
    if (win === w) return;
    win = w;
    if (fresh) restore(w);
    ['resize', 'move'].forEach(function (ev) { on(w, ev, soon); });
    ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'].forEach(function (ev) { on(w, ev, save); });
    on(w, 'close', save);
    on(w, 'closed', function () { if (win === w) win = null; });
  }
  // the main window is the one without a parent (the EVE login window has the main window as its parent)
  function main(w) { return w && !w.isDestroyed() && !w.getParentWindow(); }
  on(app, 'browser-window-created', function (_ev, w) { if (!(win && !win.isDestroyed()) && main(w)) watch(w, true); });
  var now = e.BrowserWindow.getAllWindows().filter(main)[0];
  if (now) watch(now, false);
  return {
    file: file,
    detach: function () { clearTimeout(timer); off.forEach(function (f) { f(); }); off = []; win = null; }
  };
}

// called by app/live.js in the main process; a second page (a web pack applied while running) takes over
function start() {
  var electron = require('electron');
  if (!electron || !electron.app) return null;
  var old = global[KEY];
  if (old) old.detach();
  var quiet = process.argv.indexOf('--smoke-test') >= 0 || process.argv.indexOf('--start-test') >= 0;
  return (global[KEY] = install(electron, require('fs'), require('path'), quiet));
}

module.exports = { fit: fit, snapshot: snapshot, install: install, start: start, FILE: FILE };
