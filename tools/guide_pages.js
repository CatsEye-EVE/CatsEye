// Guide text per language as HTML parts for the web build's static pages (pages.yml writes guide-<lang>.html).
// Prints JSON {lang: {title, page, desc, sub, open, tocH, langL, toc, doc}}; toc and doc are the markup app/guide.js
// renders, page and desc the title and the description search results show.
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const LANGS = ['en', 'ko', 'ru', 'ja', 'de', 'es', 'fr'];
global.window = {};
for (const l of LANGS) require(path.join(ROOT, 'app', `guide-${l}.js`));
require(path.join(ROOT, 'app', 'guide.js'));
const V = window.WCGuideView, out = {};
// the topics people look for, as many as fit into the 160 characters a search result shows
const MAIN = ['route', 'camps', 'jump', 'chain', 'opi', 'dscan', 'intel', 'lp', 'pi', 'ap', 'refine', 'gank', 'market', 'assets', 'live', 'sync'];
function desc(G, l) {
  const plain = (x) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'), sep = l === 'ja' ? '、' : ', ';
  let text = V.title(G, l, G.title).replace(' | ', l === 'ja' ? '、' : ', ') + (l === 'ja' ? '：' : ': '), first = true;
  for (const id of MAIN) {
    const h = plain(G.sections.find((s) => s.id === id).h), next = text + (first ? '' : sep) + h;
    if ([...next].length > 159) continue;
    text = next; first = false;
  }
  return text;
}
for (const l of LANGS) {
  const G = window.WCGuide[l];
  out[l] = { title: G.title, page: V.title(G, l), desc: desc(G, l), sub: G.sub, open: G.open, tocH: G.toc, langL: G.lang, toc: V.toc(G, l), doc: V.doc(G, l) };
}
process.stdout.write(JSON.stringify(out));
