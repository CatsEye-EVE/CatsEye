// NPCs on the d-scan (owner, 2027-01-02: 66 Drifter battleships stood under "objects other than ships"): their table
// (data/entities.js, tools/build_map.py), the count of their own (summarize), links, the card and the client's star
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { read, webFiles } = require('./helpers');
const util = require('../app/util.js'), TX = require('../app/i18n.js');

const box = {}; box.window = box;
['data/entities.js', 'data/ships.js'].forEach((f) => vm.runInNewContext(read(f), box));
const E = box.WC_ENTITIES, LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
const group = {}; for (let i = 0, id = 0; i < E.t.length; i += 2) { id += E.t[i]; group[id] = E.g[E.t[i + 1]]; }
const SHIP = {}; box.WC_SHIPS.t.forEach((r) => { SHIP[r[0]] = box.WC_SHIPS.g[r[1]][0]; });
const shipOf = (t) => (SHIP[t] ? { g: SHIP[t] } : null), npcOf = (t) => (group[t] ? { g: group[t][0] } : null);
const copy = (x) => JSON.parse(JSON.stringify(x));
const DRIFTER = 86498, LOKI = 29990, CAN = 23, PASTE = Array(66).fill(DRIFTER + '\t드리프터 리콘 배틀쉽*\t드리프터 리콘 배틀쉽*\t-').join('\n');

test('the table holds NPC ships and drones, no wrecks, buildings, guns or player ships', () => {
  assert.strictEqual(group[DRIFTER][2], 'Drifter Response Battleship'); assert.strictEqual(group[DRIFTER][1], '드리프터 대응함');
  assert.ok(Object.keys(group).length > 5000);
  assert.deepStrictEqual(copy(E.g.filter((g) => /Container|Structure|Sentry|Billboard|Capture Point|Collidable|Cloud/.test(g[2]))), []);
  assert.deepStrictEqual(Object.keys(group).filter((t) => SHIP[t]), []);
  E.g.forEach((g) => assert.ok(g.length === 8 && g[2], String(g[0])));
  assert.ok(webFiles().includes('data/entities.js'), 'the desktop app has it too');
});

test('66 Drifters are 66 NPCs, not objects, and no ships either', () => {
  const r = util.summarize(util.parse(PASTE), shipOf, npcOf);
  assert.deepStrictEqual([r.total, r.ships, r.npc.ships, r.npc.grid, r.others, r.other.length], [66, 0, 66, 0, 0, 0]);
  assert.deepStrictEqual(copy(r.npc.groups), [{ g: 1530, n: 66, grid: 0, types: [{ type: DRIFTER, name: '드리프터 리콘 배틀쉽', n: 66, grid: 0 }] }]);
  assert.deepStrictEqual(r.npc.bands.map((b) => [b.key, b.n]), [['unk', 66]]);
  // without the table they stay where they were
  const old = util.summarize(util.parse(PASTE), shipOf); assert.deepStrictEqual([old.others, old.npc.ships, old.other[0].name], [66, 0, '드리프터 리콘 배틀쉽']);
});

test('NPCs add nothing to the ships, their bands or the warnings', () => {
  const titan = +Object.keys(group).find((t) => /Titan/.test(group[t][2])), ships = [LOKI + '\tx\tLoki\t30 km'], rest = [DRIFTER + '\ta\tb\t20 km', titan + '\ta\tc\t3 AU', CAN + '\tcan\tCargo Container\t1 km'];
  const a = util.summarize(util.parse(ships.join('\n')), shipOf, npcOf), b = util.summarize(util.parse(ships.concat(rest).join('\n')), shipOf, npcOf);
  ['ships', 'grid', 'groups', 'bands', 'watch'].forEach((k) => assert.deepStrictEqual(copy(b[k]), copy(a[k]), k));
  assert.deepStrictEqual([b.npc.ships, b.npc.grid, b.others, b.other[0].name], [2, 1, 1, 'Cargo Container']);
  assert.deepStrictEqual(b.npc.bands.map((x) => x.key), ['near', 'au5']);
});

test('a link keeps the distance of NPCs, and a page from before still counts every one of them', async () => {
  const rows = util.parse([DRIFTER + '\tBora Kim\tDrifter\t20 km', DRIFTER + '\ta\tDrifter\t3 AU', LOKI + '\tx\tLoki\t30 km', CAN + '\tcan\tCargo Container\t1 km'].join('\n'));
  const p = util.linkData({ kind: 'ds', rows, t: 1797745260000, view: 'dist' }, shipOf, npcOf);
  assert.deepStrictEqual(copy(p.s).sort(), [[LOKI, 0, 1], [DRIFTER, 0, 1], [DRIFTER, 3, 1]].sort()); assert.deepStrictEqual(copy(p.o), [[CAN, 1, 1]]);
  for (const tok of [await util.pack(p), util.packScan(p)]) {
    const back = util.linkRead(await util.unpack(tok)).rows, r = util.summarize(back, shipOf, npcOf);
    assert.deepStrictEqual([r.ships, r.npc.ships, r.npc.grid, r.others], [1, 2, 1, 1]); assert.deepStrictEqual(r.npc.bands.map((b) => b.key), ['near', 'au5']);
    const old = util.summarize(back, shipOf); assert.deepStrictEqual([old.ships, old.others], [1, 3]);
    assert.ok(old.other.every((o) => o.name), 'no line without a name before ESI answers');
  }
  // and a link from before, with the NPCs among the objects
  const was = util.summarize(util.scanRows({ k: 'ds', s: [], o: [[DRIFTER, 66, 2]] }), shipOf, npcOf); assert.deepStrictEqual([was.npc.ships, was.npc.grid, was.others], [66, 2, 0]);
});

test("the client's star behind a translated name is dropped, a pilot's own star is kept", () => {
  const one = (s) => copy(util.parse(s, (n) => (n === '로키' ? LOKI : 0))[0]);
  assert.deepStrictEqual(one(LOKI + '\t로키*\t로키*\t-'), { type: LOKI, name: '로키', typeName: '로키', km: null });
  assert.deepStrictEqual(one(LOKI + '\tstar*\t로키*\t30 km'), { type: LOKI, name: 'star*', typeName: '로키', km: 30 });
  assert.strictEqual(one(LOKI + '  로키*  로키*  -').typeName, '로키'); assert.strictEqual(one(LOKI + ' 로키* 30 km').typeName, '로키');
});

test('the card names the NPCs as such', () => {
  for (const [i, l] of LANGS.entries()) {
    const t = (k, ...a) => String(TX[k][i]).replace(/\{(\d)\}/g, (_, n) => a[n]);
    const c = util.scanCard(util.parse(PASTE + '\n' + LOKI + '\tx\tLoki\t30 km'), shipOf, (id, n) => n, t, 1, npcOf);
    assert.match(c.summary, /66/, l); assert.ok(!/[{}]|undefined/.test(c.summary + c.rows.join()), l);
    assert.strictEqual(c.rows.length, 2); assert.ok(c.rows[1].startsWith(l === 'fr' ? 'PNJ' : 'NPC'), l); assert.ok(!/NPC|PNJ/.test(c.rows[0]), l);
    assert.ok(!/NPC|PNJ/.test(util.scanCard(util.parse(LOKI + '\tx\tLoki\t30 km'), shipOf, (id, n) => n, t, 1, npcOf).summary), 'no NPCs, no word about them');
    ['ds.sumNpc', 'ds.npc', 'ds.npcs', 'ds.npcTag'].forEach((k) => assert.strictEqual(TX[k].length, 7, k));
  }
});
