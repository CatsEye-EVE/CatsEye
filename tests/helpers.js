// shared helpers for the tests: paths, file lists and the map data loaded the way app/map.js reads it
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(ROOT, f));

function jsFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      const rel = path.posix.join(d, e.name);
      if (e.isDirectory()) { if (!['node_modules', 'web', 'dist'].includes(e.name)) walk(rel); }
      else if (e.name.endsWith('.js')) out.push(rel);
    }
  };
  walk(dir);
  return out;
}

// the file list in desktop-map/scripts/prepare-web.js (what the desktop app ships)
function webFiles() {
  const src = read('desktop-map/scripts/prepare-web.js');
  const m = /const files = \[([\s\S]*?)\];/.exec(src);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

// systems and gates from data/map.js, with the fields the route search needs
let graph = null;
function mapGraph() {
  if (graph) return graph;
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(read('data/map.js'), ctx);
  const M = ctx.window.WC_MAP;
  const dispSec = (v) => (v > 0 && v < 0.05 ? 0.1 : Math.round(v * 10) / 10);   // same as app/map.js
  const regions = M.r.map((r) => r[2]);
  const cons = M.c.map((c) => c[3]);
  const S = M.s.map((r, i) => ({ i, id: r[0], en: r[2], ds: dispSec(r[8]), poch: regions[cons[r[9]]] === 'Pochven', noRoute: r[2] === 'Zarzakh' }));
  const adj = S.map(() => []);
  for (let k = 0; k < M.g.length; k += 2) { adj[M.g[k]].push(M.g[k + 1]); adj[M.g[k + 1]].push(M.g[k]); }
  const whAdj = Array.from({ length: S.length + 1 }, () => []);
  graph = { S, adj, whAdj, thera: S.length, byName: (n) => S.findIndex((s) => s.en === n) };
  return graph;
}

module.exports = { ROOT, read, exists, jsFiles, webFiles, mapGraph };
