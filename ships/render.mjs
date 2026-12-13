// Draws each ship from fixed directions into one sprite sheet (runs in headless Chrome during the build).
// Sheet: COLS yaw steps across, one row per pitch, and a last row with the top and bottom views.
import { fetchShipIndex, readHologram } from '/dist/ships.js';
import { loadFiles } from '/dist/load.js';
import { createScene } from '/dist/scene.js';
import { loadIdlePose, loadSkin, skinSource } from '/dist/skin.js';

globalThis.__bareHull = true;
const S = 128, SS = 2, COLS = 24, PITCH = [-60, -30, 0, 30, 60];
const ROWS = PITCH.length + 1, DIST = 3;
const BASE = '/out/';
const rad = (d) => d * Math.PI / 180;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const comb = (pairs) => [0, 1, 2].map((i) => pairs.reduce((s, [k, v]) => s + k * v[i], 0));

let ships = null;
const skins = skinSource(BASE);
async function shipSet() { return ships ??= readHologram(await fetchShipIndex(BASE), { baseUrl: BASE }); }

// The nose: from the engines' middle through the hull's centre, snapped to the nearest axis.
function noseOf(engines, centre) {
  if (!engines.length) return { nose: null };
  const m = [0, 1, 2].map((i) => engines.reduce((s, e) => s + e[i], 0) / engines.length);
  const v = [0, 1, 2].map((i) => centre[i] - m[i]);
  const ax = [0, 1, 2].reduce((b, i) => (Math.abs(v[i]) > Math.abs(v[b]) ? i : b), 0);
  const n = [0, 0, 0]; n[ax] = Math.sign(v[ax]) || 1;
  return { nose: n, raw: v };
}

function eyeFor(E, up, d) {
  const back = E, right = cross(up, back);
  return { position: back.map((v) => v * d), view: [0, 1, 2].flatMap((a) => [right[a], up[a], -back[a]]) };
}

async function one(typeId, defaultNose) {
  const set = await shipSet();
  const signal = new AbortController().signal;
  const files = await loadFiles(set, typeId, signal);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S * SS;
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, depth: false, antialias: false, preserveDrawingBuffer: true });
  const scene = createScene(gl, files);
  for (const b of [...files.normalMaps, ...files.nebula, files.grid]) b.close();
  const idle = await loadIdlePose(skins, typeId).catch(() => null);
  let reach = files.hull.radius / files.hull.size;
  if (idle) reach = Math.max(reach, scene.setPose(idle));
  const skin = await loadSkin(skins, typeId, files.hull.parts.length, signal);
  if (!skin) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return { typeId, skipped: 'no skin' }; }
  reach = Math.max(reach, scene.setSkin(skin, false));
  scene.setFill(1);
  const found = noseOf(skin.engines || [], files.hull.centre);
  const N = found.nose || defaultNose, U = [0, 1, 0], R = cross(N, U);
  const sheet = document.createElement('canvas');
  sheet.width = S * COLS; sheet.height = S * ROWS;
  const g = sheet.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const d = DIST * reach;
  const shot = (E, up, col, row) => {
    scene.draw(eyeFor(E, up, d), 10);
    g.drawImage(canvas, col * S, row * S, S, S);
  };
  PITCH.forEach((p, row) => {
    for (let c = 0; c < COLS; c++) {
      const th = rad(c * 360 / COLS), ph = rad(p);
      const E = comb([[Math.cos(ph) * Math.cos(th), N], [Math.cos(ph) * Math.sin(th), R], [Math.sin(ph), U]]);
      shot(E, unit(comb([[1, U], [-dot(U, E), E]])), c, row);
    }
  });
  shot(U, N, 0, PITCH.length);                 // from above, nose up
  shot(U.map((v) => -v), N, 1, PITCH.length);  // from below, nose up
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  // checks printed by the build: how much of each view is ship, how wide the side and head-on views are
  const stats = (col, row) => {
    const px = g.getImageData(col * S, row * S, S, S).data;
    let n = 0, lum = 0, x0 = S, x1 = -1, y0 = S, y1 = -1;
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 24) {
      const k = i / 4, x = k % S, y = (k / S) | 0;
      n++; lum += px[i] + px[i + 1] + px[i + 2];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { cover: n / (S * S), lum: n ? lum / n / 3 : 0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  };
  const row0 = PITCH.indexOf(0);
  const check = { front: stats(0, row0), side: stats(COLS / 4, row0), back: stats(COLS / 2, row0), top: stats(0, PITCH.length) };
  const blob = await new Promise((res) => sheet.toBlob(res, 'image/webp', 0.82));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return { typeId, webp: btoa(bin), reach, radius: files.hull.radius, nose: found.nose, noseRaw: found.raw, check };
}

window.renderShips = async (ids, defaultNose) => {
  const out = [];
  for (const id of ids) {
    const t0 = performance.now();
    try { const r = await one(id, defaultNose); r.ms = performance.now() - t0; await window.saveShip(r); out.push({ typeId: id, ok: !r.skipped }); }
    catch (e) { out.push({ typeId: id, error: String(e && e.message || e) }); }
  }
  return out;
};
window.shipIds = async () => Object.keys((await fetchShipIndex(BASE)).types).map(Number);
window.ready = true;
