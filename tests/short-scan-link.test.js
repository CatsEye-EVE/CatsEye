// short d-scan links: type ids in a few bytes instead of deflated JSON with names
// (owner, 2026-12-20: a copied d-scan link of 378 characters was too long to paste around)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const util = require('../app/util.js');
const { read } = require('./helpers');

const BASE = 'https://catseye-eve.github.io/CatsEye/';
// the link the owner copied: 13 ship entries and 4 objects, names in Korean
const OLD = 'zZY7NSsNAFIVfJdyVhruYO5PpzORVhuzcuXBRcSNCoFmURhCELgRTskh1o9iaCgp9osnNO0j6YxfuDt_57uHewiWkcDEGhBtICeEaUjLOmERLaxDGkHpPxkmJAilDL51S5pBJCjrmxBkiFOgGTs4OPMnQK0X65JtEo95nctahQJmhHyn7R5VTgz2canuUnR4pOoxYEonZ8QzhangPuNp0D09cVhHXOS-Woa1jQIsiQw88a_pJHj7vudr0s-_ojH-2Xdl0L29RP3_nYh3a4jwGlLt1OLVcVv3jNKzy0H5FXD5z0URcz8N6xYtlDEj7_e5j271O-0n-r8zufgE';
const SHIPS = [[17922, 0, 1], [29337, 0, 1], [12017, 0, 1], [49711, 0, 9], [11987, 0, 4], [33157, 0, 1], [12745, 5, 1], [11989, 0, 2], [638, 5, 1], [11393, 0, 14], [585, 5, 1], [95631, 0, 1], [81047, 5, 1]];
const sortS = (s) => s.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const sortO = (o) => o.slice().sort((a, b) => String(a[0]).localeCompare(String(b[0])));

test('a link made before still opens: the owner\'s 4.6.1 link', async () => {
  const p = await util.unpack(OLD);
  assert.strictEqual(p.k, 'ds');
  assert.deepStrictEqual(sortS(p.s), sortS(SHIPS));
  const rows = util.scanRows(p);
  assert.strictEqual(rows.length, 38 + 12);
  assert.ok(rows.some((r) => r.type === 0 && r.typeName === '이동식 저장고*'));
});

test('the same scan as a short link is a third of the length and reads back the same', async () => {
  const p = { k: 'ds', v: 2, t: 1797745260, s: SHIPS, o: [[33474, 8, 0], [29624, 2, 1], [1529, 1, 0], [1932, 1, 0]] };
  const tok = util.packScan(p);
  assert.match(tok, /^b[A-Za-z0-9_-]+$/);
  const url = BASE + '#ds=' + tok;
  assert.ok(url.length <= 130, url.length + ' characters (the old link was 378)');
  const back = await util.unpack(tok);
  assert.strictEqual(back.k, 'ds');
  assert.strictEqual(back.t, p.t, 'the time keeps its minute');
  assert.deepStrictEqual(sortS(back.s), sortS(SHIPS));
  assert.deepStrictEqual(sortO(back.o), sortO(p.o));
  assert.deepStrictEqual(util.findLink('look ' + url + ' now'), { kind: 'ds', token: tok });
});

test('the time is kept to the minute', async () => {
  const back = await util.unpack(util.packScan({ t: 1797745287, s: [[587, 1, 1]], o: [] }));
  assert.strictEqual(back.t, 1797745260 + 60 * Math.round(27 / 60));
});

test('objects from an older link (names, no type id) still travel by name', async () => {
  const old = await util.unpack(OLD);
  const tok = util.packScan(old);
  const back = await util.unpack(tok);
  assert.deepStrictEqual(sortO(back.o), sortO(old.o));
});

test('the payload keys objects by type id, ships by type and distance band', () => {
  const rows = [
    { type: 587, name: 'a', typeName: 'Rifter', km: 50 },
    { type: 587, name: 'b', typeName: 'Rifter', km: 70 },
    { type: 33474, name: 'x', typeName: '이동식 저장고', km: 2000 },
    { type: 33474, name: 'y', typeName: '이동식 저장고', km: null },
    { type: 0, name: 'z', typeName: 'Thing', km: null }
  ];
  const p = util.scanPayload(rows, (t) => t === 587);
  assert.strictEqual(p.v, 2);
  assert.deepStrictEqual(p.s, [[587, 0, 2]]);
  assert.deepStrictEqual(sortO(p.o), sortO([[33474, 2, 1], ['Thing', 1, 0]]));
});

test('rows from a short link carry the type id and a placeholder name until ESI answers', async () => {
  const back = await util.unpack(util.packScan({ t: 1797745260, s: [[587, 1, 2]], o: [[33474, 3, 1]] }));
  const rows = util.scanRows(back);
  assert.strictEqual(rows.length, 5);
  const obj = rows.filter((r) => r.type === 33474);
  assert.strictEqual(obj.length, 3);
  assert.strictEqual(obj.filter((r) => r.km === 100).length, 1, 'one of them on grid');
  assert.ok(obj.every((r) => r.name === '' && /33474/.test(r.typeName)));
});

test('junk short links are refused', async () => {
  const good = util.packScan({ t: 1797745260, s: SHIPS, o: [[33474, 8, 0]] });
  await assert.rejects(util.unpack(good.slice(0, 12)), 'cut short');
  await assert.rejects(util.unpack('bAg'), 'wrong version');
  // 1, minute 0, then a list of 6000 ships
  const many = Buffer.from([1, 0, 0xf0, 0x2e]).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await assert.rejects(util.unpack('b' + many), 'too many entries');
  // a varint that never ends
  const endless = Buffer.from([1, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await assert.rejects(util.unpack('b' + endless));
});

test('without the server a scan alone still becomes a link in a few bytes', () => {   // six characters: scan-share.test.js
  const src = read('app/util.js');
  assert.match(src, /api\.linkFor\(p\.k, p\.k === 'ds' && !p\.n \? packScan\(p\) : tok\)/);
  assert.match(src, /\/\^\[zjb\]\[A-Za-z0-9_-\]\+\$\//, 'unpack accepts b tokens');
});

test('object names come from ESI /universe/names once the link is open, only where ESI is allowed', () => {
  const src = read('app/util.js'), map = read('app/map.js');
  assert.match(src, /if \(!ids\.length \|\| !api\.typeNames \|\| !api\.canLocal\(\)\) return;/);
  assert.match(src, /loadShips\(\)\.then\(function \(\) \{ if \(job === generation\) nameObjects\(x\.rows, job\); \}/);
  assert.match(map, /typeNames: function \(ids\) \{[\s\S]{0,120}esiPost\('\/universe\/names', ids\)/);
  assert.match(map, /x\.category === 'inventory_type'/);
});

test('the privacy note and the guides say object names come from ESI in English', () => {
  const i18n = read('app/i18n.js');
  const row = /'intel\.privacy': \[(.*)\],/.exec(i18n)[1];
  for (const word of ['ESI에서 영어로', 'in English', 'на английском', '英語で', 'auf Englisch', 'en inglés', 'en anglais']) assert.ok(row.includes(word), word);
  assert.match(i18n, /'ds\.obj': \['물체 #\{0\}', 'Object #\{0\}'/);
  for (const l of ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr']) assert.match(read('app/guide-' + l + '.js'), /ESI/, l);
});
