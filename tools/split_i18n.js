'use strict';
/* The web build's UI text, one file per language. app/i18n.js holds every text in all seven languages (about
   270 KB gzipped); a visitor needs one. The Pages build writes app/i18n-<lang>.js beside it and puts a small loader
   in map.html where app/i18n.js was, which picks the file the same way the page picks its language (saved choice,
   else the browser's, else English). Switching language loads the next file (app/map.js langReady). The desktop
   app keeps app/i18n.js whole.

   Each file adds its language to window.WCText, so the table keeps the shape app/i18n.js gives it:
     s  key -> the text (or, for sizes, the list) in this language          T[key][lang]
     o  table -> key -> text (ships, bmNotes)                               T[table][key][lang]
     w  table -> one text per row (traits)                                  T[table][row][lang]
     f  keys kept in all languages: the language menu and the wormhole class names the search matches in any language

   node tools/split_i18n.js <site folder>   (writes <site>/app/i18n-<lang>.js and rewrites <site>/map.html) */
const fs = require('node:fs');
const path = require('node:path');

const LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
const FULL = (k) => k === 'langName' || /^ch\.cls\./.test(k);
const TABLES = new Set(['ships', 'bmNotes']);
const ROWS = new Set(['traits']);
const N = LANGS.length;

const isRow = (v) => Array.isArray(v) && v.length === N;

// the data of one language: throws on a shape it does not know, so a new kind of entry stops the build
function part(T, i) {
  const d = { s: {}, o: {}, w: {}, f: {} };
  for (const [k, v] of Object.entries(T)) {
    if (FULL(k)) { if (!isRow(v)) throw Error('i18n ' + k + ': not one entry per language'); d.f[k] = v; }
    else if (TABLES.has(k)) {
      d.o[k] = {};
      for (const [j, row] of Object.entries(v)) { if (!isRow(row)) throw Error('i18n ' + k + '.' + j); d.o[k][j] = row[i]; }
    } else if (ROWS.has(k)) {
      if (!Array.isArray(v) || !v.every(isRow)) throw Error('i18n ' + k + ': rows of one entry per language');
      d.w[k] = v.map((row) => row[i]);
    } else if (isRow(v)) d.s[k] = v[i];
    else throw Error('i18n ' + k + ': unknown shape');
  }
  return d;
}

// the merge each file runs in the page (kept short; terser minifies the file with the rest of app/)
const MERGE = 'function row(t,k){return t[k]||(t[k]=[])}' +
  'Object.keys(d.s).forEach(function(k){row(T,k)[i]=d.s[k]});' +
  'Object.keys(d.f).forEach(function(k){T[k]=d.f[k]});' +
  'Object.keys(d.o).forEach(function(k){var t=T[k]||(T[k]={});Object.keys(d.o[k]).forEach(function(j){row(t,j)[i]=d.o[k][j]})});' +
  'Object.keys(d.w).forEach(function(k){var t=T[k]||(T[k]=[]);d.w[k].forEach(function(v,j){row(t,j)[i]=v})});';

function file(T, l) {
  const i = LANGS.indexOf(l);
  if (i < 0) throw Error('unknown language ' + l);
  const d = JSON.stringify(part(T, i)).replace(/</g, '\\u003c');
  return "/* Cat's Eye UI text in " + l + ' only, made from app/i18n.js by tools/split_i18n.js for the web build */\n' +
    '(function(r){"use strict";var T=r.WCText||(r.WCText={}),i=' + i + ',d=' + d + ';\n' +
    MERGE + '})(typeof self!=="undefined"?self:this);\n';
}

/* replaces map.html's app/i18n.js tag with a loader for the visitor's language: the same
   choice as app/page-text.js after it and app/map.js (saved, else the browser's, else English). document.write
   puts it where the tag was, so it runs in its place among the deferred scripts and the ones after it find
   window.WCText. The content tag comes from window.WC_HASH, which pages.yml puts in the head. */
const LOADER = '<script>\n/* UI text for this visitor\'s language only (tools/split_i18n.js) */\n(function () {\n' +
  "  var saved = null, L = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];\n" +
  "  try { saved = JSON.parse(localStorage.getItem('wcmap:lang')); } catch (e) { /* storage blocked */ }\n" +
  "  var b = (navigator.language || 'en').toLowerCase().slice(0, 2), l = L.indexOf(saved) >= 0 ? saved : L.indexOf(b) >= 0 ? b : 'en';\n" +
  "  var f = 'app/i18n-' + l + '.js', v = window.WC_HASH && window.WC_HASH[f];\n" +
  "  document.write('<script defer src=\"' + f + (v ? '?v=' + v : '') + '\"><\\/script>');\n" +
  '})();\n</script>';
const TAG = '<script defer src="app/i18n.js"></script>';

function page(html) {
  if (html.split(TAG).length !== 2) throw Error('map.html: expected one ' + TAG);
  return html.replace(TAG, LOADER);
}

module.exports = { LANGS, part, file, page, LOADER };

if (require.main === module) {
  const site = process.argv[2];
  if (!site) throw Error('usage: node tools/split_i18n.js <site folder>');
  const T = require(path.resolve(site, 'app', 'i18n.js'));
  let all = 0;
  for (const l of LANGS) {
    const out = file(T, l);
    fs.writeFileSync(path.join(site, 'app', 'i18n-' + l + '.js'), out);
    all += out.length;
  }
  const mp = path.join(site, 'map.html');
  fs.writeFileSync(mp, page(fs.readFileSync(mp, 'utf8')));
  console.log('UI text split into ' + LANGS.length + ' files (' + Math.round(all / LANGS.length / 1024) + ' KB each on average)');
}
