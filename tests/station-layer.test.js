// The NPC stations layer of the map: which systems stay lit, what the pilot picked stays too, and on the actual map in
// Chrome the button, the drawing, the legend and a reload.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { read, ROOT } = require('./helpers');
const settings = require('../app/map-settings');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));
const src = read('app/map.js');
const part = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i + 1); assert.ok(i >= 0 && j > i, a); return src.slice(i, j); };

const world = { window: {} };
vm.runInNewContext(read('data/map.js') + read('data/sysinfo.js'), world);
const systems = world.window.WC_MAP.s, withOne = systems.filter((r) => r[10] > 0).length;

test('the station count the map has at once matches the station lists', () => {
  const lists = world.window.WC_SYS.s;
  assert.ok(withOne > 1000 && withOne < systems.length / 2);
  for (const r of systems) assert.equal(r[10], ((lists[r[0]] || [])[3] || []).length, r[2]);
});

test('systems without a station go dark, except the open one, the route ends and stops, and bookmarks in their mode', () => {
  const ctx = { state: { mode: 'sov', sel: -1, start: -1, goal: -1, stops: [], layers: { station: true } }, bm: { items: { 7: { c: '#fff' } } },
    NPC: 'npc', EMPIRE: 'empire', OFF: 'off', NEUTRAL: 'neutral', P: { ink: 'ink' } };
  vm.runInNewContext(part('  function noStation(s)', '  // ---------- drawing') + part('  function routeEnd(i)', '  var placed;'), ctx);
  const bare = { i: 3, id: 7, st: 0 };
  assert.equal(ctx.noStation({ i: 1, id: 1, st: 2 }), false);
  assert.equal(ctx.noStation(bare), true);
  for (const [k, v] of [['sel', 3], ['start', 3], ['goal', 3], ['stops', [3]], ['mode', 'bm']]) {
    const was = ctx.state[k];
    ctx.state[k] = v; assert.equal(ctx.noStation(bare), false, k);
    ctx.state[k] = was; assert.equal(ctx.noStation(bare), true, k);
  }
  assert.deepEqual(['npc', 'empire', 'off', '#123456'].map(ctx.litColor), ['ink', 'neutral', 'neutral', '#123456']);
  ctx.state.layers.station = false;
  assert.deepEqual(['npc', 'empire', 'off'].map(ctx.litColor), ['npc', 'empire', 'off']);
});

test('the layer is off until it is pressed, is kept, and can be hidden like the others', () => {
  const restore = (v) => settings.restore((k, d) => (k in v ? v[k] : d), [{ id: 'cap' }]).map.layers.station;
  assert.equal(restore({}), false);
  assert.equal(restore({ layers: { station: true } }), true);
  assert.equal(restore({ layers: { station: true }, hideUi: ['layer:station'] }), false);
  assert.ok(settings.preset('simple').includes('layer:station'));
});

function parentPage() {
  const frame = document.querySelector('iframe'), out = document.getElementById('result'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const check = (ok, what) => { if (!ok) throw Error(what); };
  const load = async () => {
    await new Promise((r) => { frame.onload = r; frame.src = '/map.html?' + Math.random(); });
    for (let i = 0; i < 100 && !frame.contentWindow.fills.length; i++) await wait(50);
    await wait(300);
  };
  (async () => {
    localStorage.setItem('wcmap:lang', '"ko"');
    localStorage.setItem('wcmap:hideUi', '[]');
    await load();
    let w = frame.contentWindow, d = frame.contentDocument;
    const btn = () => d.querySelector('.layer[data-layer="station"]');
    // dots of the dark systems in the last picture drawn
    const dark = async () => { w.fills.length = 0; d.getElementById('zfit').click(); await wait(400); check(w.fills.length > 1000, 'nothing drawn'); return w.fills.slice(w.fills.lastIndexOf(-1) + 1).filter((a) => a === 0.5).length; };
    const swatch = () => [...d.querySelectorAll('[data-hide="x:emp"] .sw')].map((x) => x.style.background).join();
    d.querySelectorAll('dialog[open]').forEach((x) => x.close());
    check(btn().textContent === 'NPC 정거장' && btn().title && btn().getAttribute('aria-pressed') === 'false', 'the button');
    check(await dark() === 0, 'dark dots before');
    const grey = swatch();
    btn().click(); await wait(200);
    check(btn().getAttribute('aria-pressed') === 'true' && swatch() !== grey, 'pressed, legend ' + grey);
    for (const mode of ['sov', 'coal', 'sec', 'k7', 'fw', 'bm']) {
      d.querySelector('.mode[data-mode="' + mode + '"]').click(); await wait(100);
      const n = await dark();
      check(n === window.expected, mode + ': ' + n + ' dark, not ' + window.expected);
    }
    await load(); w = frame.contentWindow; d = frame.contentDocument;
    check(btn().getAttribute('aria-pressed') === 'true' && await dark() === window.expected, 'after a reload');
    btn().click(); await wait(100);
    check(await dark() === 0 && JSON.parse(localStorage.getItem('wcmap:layers')).station === false, 'switched off again');
    check(!w.failed.length, w.failed.join());
    out.textContent = 'STATION_RESULT PASS';
  })().catch((e) => { out.textContent = 'STATION_RESULT FAIL ' + e.message; });
}
// keeps the alpha of every shape filled on the map (counted, not painted), -1 for each new picture
function record() {
  window.fills = []; window.failed = [];
  window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 50);   // a page only dumped gets no frames of its own
  addEventListener('error', (e) => window.failed.push(e.message));
  const p = CanvasRenderingContext2D.prototype, fill = p.fill, clear = p.clearRect;
  p.fill = function () { if (this.canvas.id !== 'map') return fill.apply(this, arguments); window.fills.push(this.globalAlpha); };
  p.clearRect = function () { if (this.canvas.id === 'map') window.fills.push(-1); return clear.apply(this, arguments); };
}

for (const [width, height] of [[1440, 900], [390, 844]]) test('the layer on the map in Chrome, ' + width + ' wide', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 60000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'all') return send('text/html; charset=utf-8', '<!doctype html><output id="result"></output><iframe width="' + width + '" height="' + height + '" style="border:0"></iframe><script>window.expected=' +
      (systems.length - withOne) + ';(' + parentPage.toString() + ')()</script>');
    if (file === 'record.js') return send('application/javascript', '(' + record.toString() + ')()');
    if (file === 'map.html') return send('text/html; charset=utf-8', read('map.html')
      .replace(/connect-src [^;]+;/, "connect-src 'self';").replace("img-src 'self' data: blob: https:", "img-src 'self' data: blob:")
      .replace('<script src="app/theme.js">', '<script src="record.js"></script><script src="app/theme.js">'));
    if (/^(app|data)\/[\w.-]+\.(js|css)$/.test(file) && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT, file)))
      return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css', read(file));
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-station-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1500,1000', '--virtual-time-budget=20000', '--dump-dom',
    'http://127.0.0.1:' + server.address().port + '/all'], { timeout: 50000, maxBuffer: 4000000 });
  const result = stdout.match(/STATION_RESULT ([^<]+)/);
  assert.ok(result, 'missing test result ' + stdout.slice(-260));
  assert.equal(result[1], 'PASS');
});
