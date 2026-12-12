// Minifies the page scripts the web build and the desktop app ship, in place: local names shortened, comments and
// white space removed, a copyright line on top. Only build copies go through it (_site/ on Pages, desktop-map/web/),
// never the files in the repository. Top-level names stay, since the scripts find each other through globals.
//   node tools/minify.js <file or folder> ...       (a folder: every .js file in it, not its subfolders)
'use strict';
const fs = require('fs');
const path = require('path');

// terser from tools/ (npm ci --prefix tools, the Pages build) or from desktop-map/ (its dev dependency)
function terser() {
  const where = [__dirname, path.join(__dirname, '..', 'desktop-map')];
  return require(require.resolve('terser', { paths: where }));
}

const PREAMBLE = "/* Cat's Eye (c) Enso Mighty. All rights reserved. https://catseye-eve.github.io/CatsEye/ */";
const OPTIONS = {
  compress: true,
  mangle: true,           // local names only: toplevel stays off
  format: { comments: false, preamble: PREAMBLE }
};

function listJs(target) {
  const st = fs.statSync(target);
  if (st.isFile()) return target.endsWith('.js') ? [target] : [];
  return fs.readdirSync(target).filter((f) => f.endsWith('.js')).map((f) => path.join(target, f))
    .filter((f) => fs.statSync(f).isFile());
}

async function minifyFiles(files) {
  const { minify } = terser();
  let before = 0, after = 0;
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    let out;
    try { out = await minify(src, OPTIONS); } catch (e) { throw new Error(`${f}: ${e.message}`); }
    if (!out.code) throw new Error(`${f}: no output`);
    fs.writeFileSync(f, out.code + '\n');
    before += Buffer.byteLength(src); after += Buffer.byteLength(out.code) + 1;
  }
  return { files: files.length, before, after };
}

async function minifyPaths(targets) {
  return minifyFiles([].concat(...targets.map(listJs)));
}

module.exports = { minifyFiles, minifyPaths };

if (require.main === module) {
  const targets = process.argv.slice(2);
  if (!targets.length) { console.error('usage: node tools/minify.js <file or folder> ...'); process.exit(2); }
  minifyPaths(targets).then((r) => {
    console.log(`minified ${r.files} scripts: ${(r.before / 1024).toFixed(0)} KB -> ${(r.after / 1024).toFixed(0)} KB`);
  }, (e) => { console.error('minify failed: ' + e.message); process.exit(1); });
}
