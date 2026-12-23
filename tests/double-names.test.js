// two functions of one name in the same scope: the later one silently replaces the first. A fight's EVE time showed the present
// time that way (eveClock in app/map.js, until 5.2.0)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const APP = path.join(__dirname, '..', 'app');

test('no app file declares two functions of one name at its top level', () => {
  for (const f of fs.readdirSync(APP).filter((x) => x.endsWith('.js'))) {
    const names = [...fs.readFileSync(path.join(APP, f), 'utf8').matchAll(/^  function ([\w$]+)/gm)].map((m) => m[1]);
    assert.deepStrictEqual(names.filter((n, i) => names.indexOf(n) !== i), [], f);
  }
});

test('the legend of a fight keeps the colours of tackle, jams and neuts', () => {
  const css = fs.readFileSync(path.join(APP, 'map.css'), 'utf8');
  assert.ok(css.includes('.pv-key i.fx-scram'));
  assert.ok(css.includes('.pv-key i[class^="pv"]:not(.pv-sq)'), 'the pilot colours leave the squares alone');
});
