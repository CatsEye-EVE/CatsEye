'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {universe, reference, pick} = require('../tools/bench-viewport');
const viewport = require('../app/viewport');
const {systems, gates, api, camera} = universe();

test('camera mutations and canvas size changes preserve visible order and exact gate endpoints', () => {
  const map = api.create(systems, gates), view = camera(6);
  let prev;
  for (const [change, w, h] of [[{},1440,900],[{},390,900],[{},390,844],
    [{ox: 180},390,844],[{oy: 422},390,844],[{k: 0.3},390,844],[camera(6),1440,900]]) {
    Object.assign(view, change);
    const old = reference(systems, gates, view, w, h);
    const frame = map.project(view, w, h);
    assert.deepEqual(Array.from(frame.visible), old.visible);
    const set = new Set(old.visible);
    for (const s of systems) assert.equal(frame.vis(s), set.has(s));
    frame.strokeGates({stroke(p) {
      assert.notEqual(p, prev);
      assert.deepEqual(p.coords, old.coords);
      prev = p;
    }});
  }
});

test('unchanged projection reuses geometry while live system data and line styles change', () => {
  const s = {i:0, x:0, y:0}, map = api.create([s], []);
  const paths = new Set(), colors = [];
  for (let i = 0; i < 120; i++) {
    s.alert = i;
    const frame = map.project({k:1,ox:0,oy:0}, 1440, 900);
    assert.equal(frame.visible[0].alert, i);
    frame.strokeGates({strokeStyle:i, stroke(p) { paths.add(p); colors.push(this.strokeStyle); }});
  }
  assert.equal(paths.size, 1);
  assert.deepEqual(colors, Array.from({length:120}, (_,i) => i));
});

test('strict 40px margins and one-endpoint gate rule work without Path2D', () => {
  const stars = [[-40,0],[0,-40],[140,0],[0,140],[-39.99,139.99]].map(([x,y],i) => ({i,x,y}));
  const map = viewport.create(stars, [0,2,1,3,2,4]);
  const frame = map.project({k:1,ox:0,oy:0},100,100);
  assert.deepEqual(frame.visible,[stars[4]]);
  const ops = [];
  frame.strokeGates({beginPath(){ ops.push('begin'); }, moveTo(x,y){ ops.push(x,y); },
    lineTo(x,y){ ops.push(x,y); }, stroke(){ ops.push('stroke'); }});
  assert.deepEqual(ops,['begin',140,0,-39.99,139.99,'stroke']);
});

test('hit testing tracks the current camera before paint, strict radius and original tie order', () => {
  const view = {k:1,ox:0,oy:0};
  const tiny = viewport.create([{i:0,x:1,y:0},{i:1,x:-1,y:0}],[]);
  assert.equal(tiny.pick(view,0,0),0);
  assert.equal(tiny.pick(view,17,0),-1);
  assert.equal(tiny.pick(view,-17,0),-1);
  const map = viewport.create(systems,gates);
  map.project(view,1440,900);
  for (const k of [0.3,1.25,6,60,0,-1]) {
    Object.assign(view,camera(k));
    for (let n = 0; n < 400; n++) {
      const x = n * 881 % 1440, y = n * 313 % 900;
      assert.equal(map.pick(view,x,y),pick(systems,view,x,y));
    }
  }
});

test('labels, reserved boxes and plates retain order across strip edges and resets', () => {
  const labels = viewport.labels();
  labels.reserve([-2,-64,60,32]);
  assert.ok(labels.place([10,32,40,45]));
  assert.ok(!labels.place([10,31.999,40,130]));
  labels.reset();
  assert.ok(labels.place([10,31.999,40,130]));
  labels.reset();
  const placed = [];
  for (let n = 0; n < 5000; n++) {
    const x = n * 193 % 1550 - 100, y = n * 37 % 1200 - 100;
    const r = [x,y,x+25+n%113,y+12+n%53];
    if (n % 117 === 0) { labels.reserve(r); placed.push(r); continue; }
    const expected = !placed.some(p => r[0]<p[2] && r[2]>p[0] && r[1]<p[3] && r[3]>p[1]);
    assert.equal(labels.place(r), expected);
    if (expected) placed.push(r);
  }
});
