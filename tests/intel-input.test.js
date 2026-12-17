'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const U = require('../app/util.js');
const hulls = name => ({ Rifter: 587, Hurricane: 24702, Venture: 32880 })[name] || 0;
const model = (kind, confidence = 1) => ({predict: () => ({kind, confidence})});
const classify = (s, prediction = model('lc')) => U.detectIntel(s, hulls, prediction);
const scan = '587\tScout\tRifter\t45 km';

test('scan formats override model decisions; unknown objects remain in scan results', () => {
  for (const row of [
    scan, '587  Scout  Rifter  1,2 AU', '587 Scout Rifter 42 km',
    '587\tScout\tРифтер\t230 км', '999\tObject\tObject\t-',
    '[ 12:13:14 ] Echo Pilot > ' + scan, 'Hurricane 2 AE', '12 km\tProbe\tVenture',
  ]) {
    assert.equal(classify(row).kind, 'ds', row);
    assert.deepEqual(classify(row).names, []);
  }
});

test('timestamped chat contributes distinct pilots only, not message content or EVE System', () => {
  const text = [
    '[ 2026.12.17 11:33:12 ] Nova Pilot > warp now',
    '[ 11:33:14 ] EVE System > channel changed',
    '[ 11:33:16 ] nova pilot > private words',
    '[11:33:17] Echo Pilot > o7',
  ].join('\r\n');
  const r = classify(text, model('unsure'));
  assert.equal(r.kind, 'lc');
  assert.deepEqual(r.names, ['Nova Pilot', 'Echo Pilot']);
});

test('plain local list needs positive model evidence and strict structural gates', () => {
  const pilots = 'Nova-17\nEcho Pilot\nNova-17';
  assert.deepEqual(classify(pilots).names, ['Nova-17', 'Echo Pilot']);
  assert.equal(classify(pilots).kind, 'lc');
  assert.equal(classify(pilots, model('lc', .6)).kind, 'unsure');
  assert.equal(classify(pilots, model('unsure')).kind, 'unsure');
  assert.equal(classify(pilots, model('ds')).kind, 'unsure');
  // Even a falsely confident classifier cannot authorize a lookup here.
  for (const input of ['', 'Nova Pilot', 'Nova Pilot\nNova Pilot', 'Rifter\nVenture',
    'Pear\nOrange', 'Blue Cedar\nRed Maple', 'Summer Rain\nWinter Snow\nAutumn Wind',
    '22235\tGreen\tParts\t5\n24422\tRed\tParts\t8', 'random prose\nnot a pilot', 'Pilot One\nhttps://example.invalid', '12345\n67483',
    'Nova Pilot\n4 AU', 'Nova Pilot\n900 m', 'Echo Pilot\n[ 11:22:33 ] Nova Pilot > o7',
    scan + '\nEcho Pilot', 'Rifter 2 km\nNova Pilot', 'Nova Pilot\nEcho Pilot\nother@invalid',
    Array.from({length: 2001}, (_, i) => 'Pilot' + i).join('\n'),
  ]) assert.equal(classify(input).kind, 'unsure', input.slice(0, 60));
  assert.equal(classify('Nova Pilot').suggest, 'lc');
  assert.equal(classify('Nova Pilot\nEcho Pilot').suggest, 'lc');
  assert.equal(classify('[ 12:13:14 ] Echo Pilot: status?').kind, 'unsure');
  assert.equal(U.parse('22235\tGreen\tParts\t5').length, 1, 'manual parser remains permissive');
  assert.deepEqual(classify(scan + '\nEcho Pilot').names, ['Echo Pilot']);
});

test('model script loads before utility and ships with the desktop page', () => {
  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  assert.match(read('map.html'), /src="app\/intelmodel\.js"[\s\S]*src="app\/util\.js"/);
  assert.match(read('desktop-map/scripts/prepare-web.js'), /'app\/intelmodel\.js'/);
  assert.match(read('.github/workflows/build.yml'), /'app\/intelmodel\.js'/);
});
