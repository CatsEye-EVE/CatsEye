// desktop-map/killers.js: the killer counts are kept next to the day files and used again while the day files, the
// systems and the Lancer types are the same, so a refresh or a start on the same day does not read 90 days again.
// Also: the desktop app keeps only the Chromium languages the page has, so the portable exe unpacks less at start.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const K = require('../desktop-map/killers.js');
const { read } = require('./helpers');

const DAY = 86400000;
const BZIP2 = path.join(__dirname, '..', 'app', 'bzip2.js');
const SYSTEMS = { 30000001: [20000001, 10000001], 30000002: [20000001, 10000001], 30000142: [20000020, 10000002] };

function dayIso(back) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - back * DAY).toISOString().slice(0, 10);
}
// a few days of killmails in the compact form fetchDay keeps
function writeDay(dir, back, rows) {
  fs.writeFileSync(path.join(dir, `km-${dayIso(back)}.json.gz`), zlib.gzipSync(JSON.stringify(rows)));
}
function sample(dir) {
  writeDay(dir, 1, [
    [1, 'x', 30000001, [5, 50, 500, 600], [[1, 10, 100, 600], [2, 10, 100, 77]]],
    [2, 'x', 30000142, [6, 60, 0, 60244], [[1, 10, 100, 600], [3, 30, 300, 600]]]
  ]);
  writeDay(dir, 3, [[3, 'x', 30000002, [7, 70, 700, 600], [[4, 40, 400, 600]]]]);
  writeDay(dir, 20, [[4, 'x', 30000001, [8, 80, 800, 77], [[2, 10, 100, 600], [9, 90, 900, 600]]]]);
}
const opts = (dir, extra) => Object.assign({ dir, days: 90, systems: SYSTEMS, lancers: [77], bzip2: BZIP2, headers: {},
  fetch: async () => ({ status: 404, ok: false }) }, extra || {});
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-km-'));
// counts how often day files are read
function countReads(fn) {
  const real = fs.readFileSync;
  let n = 0;
  fs.readFileSync = function (f) { if (/km-\d{4}-\d{2}-\d{2}\.json\.gz$/.test(String(f))) n++; return real.apply(fs, arguments); };
  return Promise.resolve().then(fn).then((r) => ({ r, n }), (e) => { throw e; }).finally(() => { fs.readFileSync = real; });
}

test('killers: the same day files give the kept counts without reading them again', async () => {
  const dir = tmp();
  sample(dir);
  const first = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(first.n, 3);
  assert.ok(fs.existsSync(path.join(dir, 'counts.json.gz')));
  assert.deepStrictEqual(first.r.k['30000001'], [2, 3]);
  assert.deepStrictEqual(first.r.lz['30000001'], [2, 1, 1, dayIso(1)]);
  const again = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(again.n, 0);
  assert.deepStrictEqual(again.r, first.r);
});

test('killers: a new day, other systems or other Lancer types count again', async () => {
  const dir = tmp();
  sample(dir);
  const base = await K.update(opts(dir), () => {});
  writeDay(dir, 2, [[5, 'x', 30000002, [7, 70, 700, 600], [[11, 10, 100, 600]]]]);
  const newDay = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(newDay.n, 4);
  assert.notDeepStrictEqual(newDay.r.k, base.k);
  const sys = await countReads(() => K.update(opts(dir, { systems: { 30000001: SYSTEMS[30000001] } }), () => {}));
  assert.strictEqual(sys.n, 4);
  assert.deepStrictEqual(Object.keys(sys.r.k), ['30000001']);
  const lan = await countReads(() => K.update(opts(dir, { lancers: [] }), () => {}));
  assert.strictEqual(lan.n, 4);
  assert.strictEqual(lan.r.lzd, null);
});

test('killers: a broken kept file is counted again and replaced', async () => {
  const dir = tmp();
  sample(dir);
  const good = await K.update(opts(dir), () => {});
  fs.writeFileSync(path.join(dir, 'counts.json.gz'), 'not gzip');
  const r = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(r.n, 3);
  assert.deepStrictEqual(r.r, good);
  const kept = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(kept.n, 0);
});

test('killers: the kept counts file is not taken for a day file and survives the old-day cleanup', async () => {
  const dir = tmp();
  sample(dir);
  writeDay(dir, 200, []);   // older than days + 10: removed by update
  await K.update(opts(dir), () => {});
  assert.ok(!fs.existsSync(path.join(dir, `km-${dayIso(200)}.json.gz`)));
  assert.ok(fs.existsSync(path.join(dir, 'counts.json.gz')));
});

test('desktop app: the Chromium languages kept cover every page language', () => {
  const keep = JSON.parse(read('desktop-map/package.json')).build.electronLanguages;
  const langs = JSON.parse(/var LANGS = (\[[^\]]+\])/.exec(read('app/map.js'))[1].replace(/'/g, '"'));
  assert.deepStrictEqual([...keep].sort(), [...langs].sort());
});
