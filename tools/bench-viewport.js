// Count work against the old loops using the shipped universe. No GPU or wall-clock estimates.
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');

class Lines {
  constructor() { this.coords = []; }
  moveTo(x, y) { this.coords.push(x, y); }
  lineTo(x, y) { this.coords.push(x, y); }
}

function universe() {
  const context = {window: {}, Path2D: Lines};
  vm.runInNewContext(read('data/map.js'), context);
  vm.runInNewContext(read('app/viewport.js'), context);
  const {s, g} = context.window.WC_MAP;
  const systems = Array.from(s, (r, i) => ({i, id: r[0], x: r[3], y: -r[4]}));
  const jita = systems.find(s => s.id === 30000142);
  return {systems, gates: Array.from(g), api: context.window.WCViewport,
    camera: k => ({k, ox: 720 - jita.x * k, oy: 450 - jita.y * k})};
}

function reference(systems, gates, view, width, height) {
  const x = s => s.x * view.k + view.ox, y = s => s.y * view.k + view.oy;
  const vis = s => x(s) > -40 && x(s) < width + 40 && y(s) > -40 && y(s) < height + 40;
  const lines = new Lines();
  for (let i = 0; i < gates.length; i += 2) {
    const a = systems[gates[i]], b = systems[gates[i + 1]];
    if (!vis(a) && !vis(b)) continue;
    lines.moveTo(x(a), y(a));
    lines.lineTo(x(b), y(b));
  }
  return {visible: systems.filter(vis), coords: lines.coords};
}

function pick(systems, view, px, py) {
  let best = -1, bd = 256;
  for (const s of systems) {
    const dx = s.x * view.k + view.ox - px, dy = s.y * view.k + view.oy - py;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = s.i; }
  }
  return best;
}

function benchmark() {
  const {systems, gates, api, camera} = universe();
  for (const view of [{k: 0.3, ox: 720, oy: 450}, camera(6)]) {
    let reads = 0, strokes = 0;
    const observed = systems.map(s => ({i: s.i, get x() { reads++; return s.x; }, y: s.y}));
    const viewport = api.create(observed, gates);
    const paths = new Set(), frames = 120, clicks = 1000;
    let original;
    for (let i = 0; i < frames; i++) {
      original = reference(systems, gates, view, 1440, 900);
      const frame = viewport.project(view, 1440, 900);
      frame.strokeGates({stroke(p) {
        strokes++;
        paths.add(p);
        assert.deepEqual(p.coords, original.coords);
      }});
    }
    assert.equal(paths.size, 1);
    assert.equal(strokes, frames);
    reads = 0;
    for (let i = 0; i < clicks; i++) {
      const px = i * 587 % 1440, py = i * 239 % 900;
      assert.equal(viewport.pick(view, px, py), pick(systems, view, px, py));
    }
    console.log(JSON.stringify({zoom: view.k, systems: systems.length, gates: gates.length / 2,
      visible: original.visible.length, segments: original.coords.length / 4, strokes,
      pathsBefore: frames, pathsAfter: paths.size, clicks, xReadsBefore: systems.length * clicks, xReadsAfter: reads}));
  }
}
if (require.main === module) benchmark();
module.exports = {universe, reference, pick};
