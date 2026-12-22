// The small route window (app/compact.js): what it says about the route, its saved place, and the desktop rule for it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const C = require('../app/compact');

const sys = {}; for (let i = 0; i < 20; i++) sys[i] = { name: 'S' + i, sec: 0.5, camp: null, gank: null, lost: 0 };
const make = (o) => C.model({ path: [0, 1, 2, 3, 4], here: 0, last: 0, info: (i) => sys[i] || null, feed: { ready: true, text: '' }, ...o });

test('jumps left follow the character along the route', () => {
  assert.deepEqual([make().state, make().left, make().next.length], ['on', 4, 5]);
  const m = make({ here: 2 });
  assert.deepEqual([m.state, m.left, m.next[0].name, m.next[0].d], ['on', 2, 'S2', 0]);
  assert.deepEqual([make({ here: 4 }).state, make({ here: 4 }).left], ['there', 0]);
  assert.deepEqual([make({ here: 9 }).state, make({ here: 9 }).left], ['off', 4]);
  assert.deepEqual([make({ here: -1 }).state, make({ here: -1 }).left], ['plan', 4]);
  assert.equal(make({ path: [] }).state, 'none');
});

test('a route that passes a system twice counts from the pass already reached', () => {
  const path = [0, 1, 2, 1, 3];
  assert.equal(C.place(path, 1, 0), 1);
  assert.equal(C.place(path, 1, 2), 3);
  assert.equal(C.place(path, 0, 3), 0, 'went back');
  assert.equal(make({ path, here: 1, last: 2 }).left, 1);
});

test('the nearest danger ahead is named, and dangers already passed are not', () => {
  const info = (i) => ({ ...sys[i], camp: i === 1 || i === 3 ? { status: 'camp', bubble: true } : null, gank: i === 4 ? { status: 'gank' } : null });
  assert.deepEqual([make({ info }).danger.name, make({ info }).danger.d], ['S1', 1]);
  const m = make({ info, here: 2 });
  assert.deepEqual([m.danger.name, m.danger.d, m.danger.kinds], ['S3', 1, ['camp', 'bubble']]);
  assert.equal(m.calm, false);
});

test('gate kills short of a camp are shown but not called a camp', () => {
  const m = make({ info: (i) => ({ ...sys[i], camp: i === 2 ? { status: 'kills' } : null }) });
  assert.equal(m.danger, null);
  assert.deepEqual([m.watch.name, m.watch.kinds, m.calm], ['S2', ['gate'], false]);
});

test('no all-clear from a feed that is off, late or still filling', () => {
  assert.equal(make().calm, true);
  assert.equal(make({ feed: { ready: false, text: 'off' } }).calm, false);
  assert.equal(make({ feed: null }).calm, false);
});

test('stops off the map are skipped and a long route is cut with the rest counted', () => {
  assert.deepEqual(make({ path: [0, 99, 2] }).next.map((x) => x.d), [0, 2]);
  const m = make({ path: Array.from({ length: 20 }, (_, i) => i) });
  assert.deepEqual([m.next.length, m.more], [C.AHEAD, 20 - C.AHEAD]);
});

test('a saved place is read back within limits, and a broken one falls back', () => {
  assert.equal(C.features({ x: -1200, y: 40, w: 400, h: 600 }).text, 'popup=1,width=400,height=600,left=-1200,top=40');
  for (const bad of [null, 'x', { w: 'a', h: NaN, x: '1', y: 2 }]) assert.equal(C.features(bad).text, 'popup=1,width=340,height=520');
  assert.deepEqual([C.features({ w: 5, h: 99999 }).w, C.features({ w: 5, h: 99999 }).h], [260, 1400]);
});

function desktop(areas) {
  const src = read('desktop-map/main.js');
  const from = src.indexOf("const ROUTE_WIN = '"), to = src.indexOf("app.on('web-contents-created'");
  assert.ok(from > 0 && to > from);
  const opened = [], main = { getURL: () => 'file:///app/web/map.html' };
  const screen = {
    getPrimaryDisplay: () => ({ workArea: areas[0] }),
    getDisplayMatching: (r) => ({ workArea: areas.find((a) => r.x < a.x + a.width && r.x + r.width > a.x && r.y < a.y + a.height && r.y + r.height > a.y) || areas[0] })
  };
  // eslint-disable-next-line no-new-func
  const f = new Function('screen', 'path', '__dirname', 'openOutside', 'inWeb', 'win', src.slice(from, to) + '\nreturn { openWindow, routeWindow, ROUTE_WIN };')(
    screen, require('node:path'), '/app', (u) => opened.push(u), (u) => u.startsWith('file:///app/web/'), { webContents: main });
  return { ...f, main, opened };
}
const one = [{ x: 0, y: 0, width: 1920, height: 1040 }], two = [...one, { x: 1920, y: 0, width: 2560, height: 1400 }];

test('the desktop app opens only this window, empty and from its own page', () => {
  const d = desktop(one);
  assert.equal(d.ROUTE_WIN, C.NAME);
  const ok = d.openWindow(d.main, { url: 'about:blank', frameName: C.NAME, features: '' });
  assert.equal(ok.action, 'allow');
  assert.equal(ok.overrideBrowserWindowOptions.alwaysOnTop, true);
  for (const [wc, o] of [
    [d.main, { url: 'https://example.com/', frameName: C.NAME }], [d.main, { url: 'about:blank', frameName: 'other' }],
    [d.main, { url: 'file:///app/web/map.html', frameName: C.NAME }], [{ getURL: () => 'file:///app/web/map.html' }, { url: 'about:blank', frameName: C.NAME }],
    [Object.assign(d.main, { getURL: () => 'https://example.com/' }), { url: 'about:blank', frameName: C.NAME }]
  ]) assert.equal(d.openWindow(wc, o).action, 'deny');
  assert.equal(d.opened[0], 'https://example.com/');
});

test('a place saved on a second monitor is kept while it is there and moved back when it is not', () => {
  const at = C.features({ x: 2500, y: 200, w: 400, h: 600 }).text;
  const kept = desktop(two).routeWindow(at), moved = desktop(one).routeWindow(at);
  assert.deepEqual([kept.x, kept.y, kept.width, kept.height], [2500, 200, 400, 600]);
  assert.deepEqual([moved.x, moved.y], [1920 - 400, 200]);
  const left = desktop([...one, { x: -1920, y: 0, width: 1920, height: 1080 }]).routeWindow('width=300,height=400,left=-1900,top=10');
  assert.deepEqual([left.x, left.y], [-1900, 10]);
  const small = desktop([{ x: 0, y: 0, width: 320, height: 300 }]).routeWindow('width=900,height=1400,left=0,top=0');
  assert.deepEqual([small.width, small.height, small.x, small.y], [320, 300, 0, 0]);
  assert.equal('x' in desktop(one).routeWindow(''), false);
});
