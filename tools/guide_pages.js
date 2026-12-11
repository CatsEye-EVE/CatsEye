// Guide text per language as HTML parts for the web build's static pages (pages.yml writes guide-<lang>.html).
// Prints JSON {lang: {title, sub, open, tocH, langL, toc, doc}}; toc and doc are the markup app/guide.js renders.
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const LANGS = ['en', 'ko', 'ru', 'ja', 'de', 'es', 'fr'];
global.window = {};
for (const l of LANGS) require(path.join(ROOT, 'app', `guide-${l}.js`));
require(path.join(ROOT, 'app', 'guide.js'));
const V = window.WCGuideView, out = {};
for (const l of LANGS) {
  const G = window.WCGuide[l];
  out[l] = { title: G.title, sub: G.sub, open: G.open, tocH: G.toc, langL: G.lang, toc: V.toc(G, l), doc: V.doc(G, l) };
}
process.stdout.write(JSON.stringify(out));
