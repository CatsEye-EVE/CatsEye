// Colours that say where you are (AI_HANDOFF.md): each group of the left menu and each top tab has its colour in every theme,
// and what is written in those colours can be read.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');

const css = read('app/map.css'), util = read('app/util.js');
const part = (from) => css.slice(css.indexOf(from), css.indexOf('}', css.indexOf(from)));
const THEMES = { graphite: part(':root {'), classic: part('html[data-theme="classic"] {'), light: part('html[data-theme="light"] {') };
const value = (theme, name) => (new RegExp('--' + name + ':\\s*(#[0-9a-f]{6})').exec(THEMES[theme]) || [])[1];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, share, b) => a.map((x, i) => x * share + b[i] * (1 - share));
const lum = (c) => c.map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const COLOUR = { move: 'data', who: 'bad-text', trade: 'amber', know: 'thera', make: 'make' };
// help and the legal pages are no tools: their group stays grey
const GREY = { info: 'muted' };
// a program of ours to install has no topic in the guide; it shares the teal of Industry
const MENU = { prog: 'make' };

test('every group of the menu has a colour of its kind', () => {
  const rail = util.slice(util.indexOf('var RAIL = {'), util.indexOf('var KIND = {')), kind = /var KIND = \{([^}]+)\}/.exec(util)[1];
  const heads = [...rail.matchAll(/\['((?:ind|util)\.[\w.]+)', \[/g)].map((m) => m[1]);
  assert.ok(heads.length >= 6, String(heads));
  for (const h of heads) {
    const k = (new RegExp("'" + h.replace(/\./g, '\\.') + "': '(\\w+)'").exec(kind) || [])[1];
    assert.ok(k, h + ' has no colour: add it to KIND in app/util.js');
    assert.match(css, new RegExp('\\.g-' + k + '[ ,][^{]*\\{ --g: var\\(--' + (COLOUR[k] || GREY[k] || MENU[k]) + '\\); \\}'), k);
  }
});

test('the four top tabs have four colours, and the player\'s own selection colour wins', () => {
  const used = ['map', 'mkt', 'ind', 'util'].map((tab) => {
    const m = new RegExp('html:not\\(\\[data-accent\\]\\) \\.app\\[data-tab="' + tab + '"\\] \\{ --sel: var\\(--([\\w-]+)\\); \\}').exec(css);
    assert.ok(m, tab);
    return m[1];
  });
  assert.equal(new Set(used).size, 4);
  assert.match(css, /:root, \.app \{ --sel: var\(--accent\);/);
  assert.match(read('app/map.js'), /\$\('app'\)\.dataset\.tab = tab;/);
});

test('titles of the groups and the main button can be read in every theme', () => {
  for (const theme of Object.keys(THEMES)) {
    const ink = rgb(value(theme, 'ink')), raised = rgb(value(theme, 'raised'));
    for (const name of Object.values(COLOUR).concat(Object.values(GREY))) {
      const c = value(theme, name);
      assert.ok(c, theme + ' --' + name);
      const title = contrast(mix(rgb(c), 0.78, ink), raised), button = contrast(ink, mix(rgb(c), 0.36, raised)), line = contrast(rgb(c), raised);
      assert.ok(title >= 4.5, theme + ' title ' + name + ' ' + title.toFixed(2));
      assert.ok(button >= 4.5, theme + ' button ' + name + ' ' + button.toFixed(2));
      assert.ok(line >= 3, theme + ' line ' + name + ' ' + line.toFixed(2));
    }
  }
});

test('what goes into the planet page stands in a box of its own, apart from the results', () => {
  const pi = read('app/pi.js'), from = pi.indexOf('<div class="pi-cfg">'), to = pi.indexOf('id="piSysMsg"');
  assert.ok(from > 0 && from < pi.indexOf('id="piSkd"') && to > from);
  assert.match(pi.slice(to, to + 80), /<\/p><\/div><\/div>/);
  assert.match(pi, /r\.perDay > 0 \? ' pi-pos' : cls\(r\.perDay\)/);
});

test('guide topic colours follow the menu in all themes', () => {
  const guide = read('guide.html');
  for (const [kind, name] of Object.entries(COLOUR)) {
    const token = kind === 'who' ? 'intel' : kind;
    const values = [...guide.matchAll(new RegExp('--c-' + token + ': (#[0-9a-f]{6})', 'g'))].map(m => m[1]);
    assert.deepEqual(values, Object.keys(THEMES).map(t => value(t, name)), token);
  }
  assert.ok(guide.includes('.g-c-scout { --g: var(--c-intel); }'));
  assert.ok(guide.includes('.g-sec:is(#pi, #refine) { --g: var(--c-make); }'));
  assert.ok(guide.includes('.g-sec#whref { --g: var(--c-know); }'));
});
