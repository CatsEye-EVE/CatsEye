// the fleets of a corporation or alliance (app/opgroup.js): fights put together into doctrines, the pilots in the
// commander's cruiser, the regulars, the pages asked for, the drawing and the texts. Every pilot here is made up
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read, webFiles } = require('./helpers');

const ctx = { console, setTimeout };
ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx);
['app/oprisk.js', 'app/opgroup.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
const G = ctx.WCGroup, O = ctx.WCOpIntel;
const j = (x) => JSON.parse(JSON.stringify(x)), deq = (a, b, m) => assert.deepStrictEqual(j(a), j(b), m);
const DAY = 864e5, NOW = Date.UTC(2026, 11, 20, 12, 0), US = 99000100, CORP = 98000010;
const CERB = 11993, RAVEN = 638, BASI = 11985, MONITOR = 45534, CLAYMORE = 22468, SABRE = 22456, POD = 670;
const GROUP = { [CERB]: 358, [RAVEN]: 27, [BASI]: 832, [MONITOR]: 1972, [CLAYMORE]: 540, [SABRE]: 541, [POD]: 29 };
const group = (ty) => GROUP[ty] || 0, ships = { group, rows: {}, name: (ty) => 'hull ' + ty, groupName: (g) => 'class ' + g };
// the ship table the report reads (data/ships.js), with these hulls only
ctx.WC_SHIPS = { g: Object.values(GROUP).map((g) => [g, 'class ' + g, 'class ' + g]), t: Object.keys(GROUP).map((ty, i) => [+ty, i, 'hull ' + ty, 'hull ' + ty]) };
const mine = (p) => !!p && p.alliance_id === US;
let next = 1;
const man = (id, ty) => ({ character_id: id, corporation_id: CORP, alliance_id: US, ship_type_id: ty, damage_done: 10 });
const kill = (t, sys, who, more) => Object.assign({ killmail_id: next++, killmail_time: new Date(t).toISOString().replace('.000', ''), solar_system_id: sys,
  victim: { character_id: 5000 + next, corporation_id: 98000099, ship_type_id: 587 }, attackers: who, zkb: { totalValue: 1e8, npc: false } }, more || {});
// n pilots from `from` on in one hull
const line = (n, ty, from = 1) => Array.from({ length: n }, (_, i) => man(100 + from + i, ty));
const cerbs = (ago, fc, sys = 30000001) => kill(NOW - ago * DAY, sys, line(12, CERB).concat(line(2, BASI, 40), line(1, CLAYMORE, 60), fc ? [man(fc, MONITOR)] : []));
const ravens = (ago, sys = 30000002) => kill(NOW - ago * DAY, sys, line(14, RAVEN).concat(line(1, SABRE, 50)));

test('a fight is one system without a break of half an hour; pods and NPC-only killmails do not count', () => {
  const a = kill(NOW, 1, line(3, CERB)), b = kill(NOW + 20 * 60000, 1, line(5, CERB)), c = kill(NOW + 60 * 60000, 1, line(2, CERB)), d = kill(NOW, 2, line(2, POD)), e = kill(NOW, 3, line(9, CERB), { zkb: { npc: true } });
  const F = G.fights([c, a, b, a, d, e], mine, group);
  deq(F.map((f) => [f.sys, f.n, f.kills]), [[1, 5, 2], [2, 0, 1], [1, 2, 1]]);
  const lost = kill(NOW, 4, [{ character_id: 9, corporation_id: 98000099, ship_type_id: CERB }], { victim: man(777, RAVEN) });
  deq(G.fights([lost], mine, group).map((f) => [f.n, f.lost, f.pilots]), [[1, 1, { 777: RAVEN }]], 'a loss shows its pilot too');
});

test('fleets of the same ships on several days are a doctrine, with its usual make-up; a composition of one day is not', () => {
  const kms = [2, 5, 9, 12].map((d) => cerbs(d)).concat([3, 6].map((d) => ravens(d)), [kill(NOW - 4 * DAY, 30000003, line(11, SABRE))]);
  const g = G.read(kms, mine, group, NOW);
  assert.strictEqual(g.fleets, 7);
  deq(g.docs.map((d) => [d.main, d.fleets, d.days, d.med]), [[CERB, 4, 4, 15], [RAVEN, 2, 2, 15]]);
  assert.strictEqual(g.rare, 1, 'the fleet of one day');
  deq(g.docs[0].hulls.map((x) => x[0]), [CERB, BASI, CLAYMORE]);
  deq(g.docs[0].roles, { dps: 0.8, logi: 0.133, command: 0.067 });
  deq(g.docs.map((d) => d.level), [1, 0], 'how often it was seen says how sure it is');
  assert.strictEqual(G.level(8, 3), 2);
  assert.strictEqual(G.level(20, 2), 0, 'many fights of one weekend are still few signs');
  assert.ok(g.docs[0].ev.length === 3 && g.docs[0].ev[0].t > g.docs[0].ev[1].t, 'the latest fights as evidence');
});

test('small groups: five pilots make a fleet when there are few of ten', () => {
  const g = G.read([1, 3, 8].map((d) => kill(NOW - d * DAY, 7, line(6, CERB))), mine, group, NOW);
  deq([g.min, g.fleets, g.docs.length], [5, 3, 1]);
});

test('likely commanders: who flew the flag cruiser, on how many days and how lately; a command ship is a task, not a sign of an FC', () => {
  const kms = [1, 3, 6, 9].map((d) => cerbs(d, 901)).concat([2].map((d) => cerbs(d, 902)), [40, 44, 48, 52].map((d) => cerbs(d, 903)));
  const g = G.read(kms, mine, group, NOW);
  deq(g.fcs.map((x) => [x.id, x.n, x.days, x.level, x.corp]), [[901, 4, 4, 2, CORP], [903, 4, 4, 1, CORP], [902, 1, 1, 0, CORP]]);
  deq(g.fcs[0].led, [[0, 4]], 'the doctrine they were seen with');
  deq(g.roles.command.map((x) => [x[0], x[1]]), [[160, 9]]);
  assert.ok(!('cmd' in g) && !g.fcs.some((x) => x.id === 160));
  deq(g.roles.logi.map((x) => x[1]), [9, 9]);
  // a doctrine whose damage is a command ship: its pilots are DPS
  const same = G.read([1, 2, 3, 4].map((d) => kill(NOW - d * DAY, 5, line(12, CLAYMORE))), mine, group, NOW);
  deq(same.fcs, []); assert.ok(!same.roles.command);
  deq(same.docs[0].roles, { dps: 1 });
});

const STATS = { info: { name: 'Test Alliance', memberCount: 300 }, shipsDestroyed: 900, shipsLost: 300, labels: {}, activity: {} };
const asked = (kms, fail) => {
  const urls = [], loaded = [];
  return { urls, loaded, c: { t: (k, ...a) => k + (a.length ? '(' + a.join('|') + ')' : ''), lang: () => 'en', load: () => null, save: () => {},
    zk: (u) => { urls.push(u.replace('https://zkillboard.com/api/', '')); return /stats/.test(u) ? Promise.resolve(STATS) : fail && fail.test(u) ? Promise.reject(new Error('busy')) : Promise.resolve(/iskValue/.test(u) ? kms : [kms[0]]); },
    esiPost: (p, l) => Promise.resolve(l.map((id) => ({ id, name: 'Name <' + id + '>' }))), loadScript: (f) => { loaded.push(f); return Promise.resolve(); } } };
};

test('the top tier: the report of an alliance reads four more pages, and goes on without the ones that do not come', async () => {
  const kms = [1, 3, 6, 9].map((d) => cerbs(d, 901)).concat([2, 5].map((d) => ravens(d)));
  const a = asked(kms), r = await O.fetchReport(a.c, { kind: 'alliance', id: US, name: 'Test Alliance' }, null, 2);
  assert.strictEqual(r.model, 'Obsidian'); deq(a.urls.slice(0, 6), ['stats/allianceID/99000100/kills/', 'allianceID/99000100/', 'kills/allianceID/99000100/iskValue/1000000000/', 'allianceID/99000100/groupID/540/', 'allianceID/99000100/groupID/1534/', 'allianceID/99000100/shipTypeID/45534/']);
  deq(r.grp.docs.map((d) => d.main), [CERB, RAVEN]);
  assert.ok(r.names[901], 'the commander has a name');
  const h = O.render(r, a.c);
  ['opi.s.gsum', 'opi.s.gdoc', 'opi.s.gfc', 'opi.s.gcore'].forEach((k) => assert.ok(h.includes(k), k));
  assert.ok(h.includes('Name &lt;901&gt;') && !h.includes('Name <901>'), 'names are escaped');
  assert.match(h, /https:\/\/zkillboard\.com\/related\/30000001\/20261219\d\d00\//, 'evidence can be opened');
  assert.strictEqual((h.match(/opi-s-gdoc/g) || []).length, 2, 'a card for each doctrine');
  const b = asked(kms, /groupID|shipTypeID/), r2 = await O.fetchReport(b.c, { kind: 'alliance', id: US }, null, 2);
  assert.strictEqual(r2.grp.docs.length, 2);
  assert.strictEqual(r2.miss, 3, 'and the report says that something is missing');
  const c = asked(kms), r3 = await O.fetchReport(c.c, { kind: 'corporation', id: CORP }, null, 2);
  assert.strictEqual(r3.grp.fcs[0].id, 901);
  assert.ok(c.urls[2].startsWith('kills/corporationID/98000010/'));
});

test('the middle tier has doctrines and commanders, and neither fits nor regulars, not even in its data', async () => {
  const kms = [1, 3, 6, 9].map((d) => cerbs(d, 901)).concat([2, 5].map((d) => ravens(d))), a = asked(kms), r = await O.fetchReport(a.c, { kind: 'alliance', id: US }, null, 1), h = O.render(r, a.c);
  assert.strictEqual(r.model, 'Ruby'); deq([r.grp.docs.length, r.grp.core, r.grp.roles, !!r.grp.deep], [2, [], {}, false]); assert.ok(r.found.steady > 0);
  ['opi.s.gsum', 'opi.s.gdoc', 'opi.s.gfc'].forEach((k) => assert.ok(h.includes(k), k)); assert.ok(!/opi\.s\.gcore|data-fly|opi\.r\.logi<\/div>/.test(h));
  const free = await O.fetchReport(asked(kms).c, { kind: 'alliance', id: US }); assert.strictEqual(free.model, 'Silver'); assert.ok(!free.grp); deq(free.found, r.found);
});

test('the top tier reads the older pages of each path, each only when the one before was full', async () => {
  const kms = [cerbs(1, 901)], fill = (n) => Array.from({ length: n }, (_, i) => kill(NOW - (40 + i / 100) * 864e5, 30000001, line(3, CERB))), run = async (level) => {
    const a = asked(kms), zk = a.c.zk; a.c.zk = (u) => (/groupID\/540\/(page\/2\/)?$/.test(u) ? zk(u).then(() => fill(200)) : zk(u)); await O.fetchReport(a.c, { kind: 'alliance', id: US }, null, level); return a.urls.filter((u) => /page\//.test(u)); };
  deq(await run(2), ['allianceID/99000100/groupID/540/page/2/', 'allianceID/99000100/groupID/540/page/3/']); deq(await run(1), []); deq(G.DEEP.length, G.paths('x/').length);
});

test('the comparison table says what the test of the doctrines found', () => {
  deq(O.WORTH, { groups: G.TEST.groups, fleets: G.TEST.fleets, named: G.TEST.read.map((x) => x.named), mean: G.TEST.read.map((x) => x.mean) });
});

test('a pilot report asks for none of it', async () => {
  const kms = [cerbs(1)], a = asked(kms), r = await O.fetchReport(a.c, { kind: 'character', id: 101 });
  assert.ok(!r.grp && !a.urls.some((u) => /iskValue|groupID/.test(u)) && !a.loaded.includes('app/opgroup.js'));
});

test('the clock of a group is zKillboard\'s own count when there is enough of it, not the few hours of the newest page', () => {
  const kms = Array.from({ length: 30 }, (_, i) => kill(NOW - i * 45 * 60000, 30000001 + i, line(3, CERB)));
  const act = { 1: { 3: 400, 4: 300 } }, st = Object.assign({}, STATS, { activity: act });
  assert.strictEqual(O.analyze('alliance', US, st, kms, NOW, ships, 0).fights.hours, false);
  assert.strictEqual(O.analyze('alliance', US, STATS, kms, NOW, ships, 0).fights.hours, true);
  assert.strictEqual(O.analyze('character', 101, st, kms, NOW, ships, 0).fights.hours, true);
});

test('texts in seven languages with the same placeholders, no pilot in the code, and shipped', () => {
  const src = read('app/i18n.js'), js = read('app/opgroup.js'), rows = {};
  for (const m of src.matchAll(/^ {4}'(op[gi]\.[^']+)': \[(.*)\],$/gm)) { assert.ok(!rows[m[1]], m[1] + ' twice'); rows[m[1]] = m[2]; }
  const used = [...(js + read('app/opintel.js')).matchAll(/'(opg\.[A-Za-z0-9]+)'/g)].map((m) => m[1]).concat(['lv0', 'lv1', 'lv2'].map((k) => 'opg.' + k), ['gsum', 'gdoc', 'gfc', 'gcore'].flatMap((k) => ['opi.s.' + k, 'opi.q.' + k]));
  deq([...new Set(used)].filter((k) => !rows[k]), []);
  deq(Object.keys(rows).filter((k) => k.startsWith('opg.') && !used.includes(k)), [], 'and every text is used');
  used.forEach((k) => {
    const cells = [...rows[k].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]), ph = (s) => [...new Set([...s.matchAll(/\{\d\}/g)].map((m) => m[0]))].sort().join();
    assert.strictEqual(cells.length, 7, k); assert.ok(cells.every((s) => s && ph(s) === ph(cells[0])), k);
  });
  assert.ok(!/\b(9\d{7}|(?!1000000000)\d{10})\b/.test(js), 'rules only');
  assert.ok(webFiles().includes('app/opgroup.js'));
  assert.match(read('.github/workflows/build.yml'), /- 'app\/opgroup\.js'/);
  assert.match(read('.github/workflows/pages.yml'), /'app\/opgroup\.js',/);
});

test('who flies the titans, other capitals and force auxiliaries, and who hauls', () => {
  const TITAN = 11567, DREAD = 19720, FAX = 37604, BADGER = 648, own = { [TITAN]: 30, [DREAD]: 485, [FAX]: 1538, [BADGER]: 28 }, g = (ty) => own[ty] || group(ty);
  const lost = (ago, id, ty) => kill(NOW - ago * DAY, 30000009, [{ character_id: 9001, corporation_id: 98000099, ship_type_id: 587, damage_done: 1 }], { victim: man(id, ty) });
  const kms = [cerbs(1), cerbs(3), kill(NOW - 2 * DAY, 30000005, [man(701, TITAN), man(702, DREAD), man(703, FAX)]), kill(NOW - 6 * DAY, 30000006, [man(702, DREAD)]), lost(4, 704, BADGER), lost(8, 704, BADGER), lost(9, 705, BADGER)];
  const r = j(G.read(kms, mine, g, NOW)).roles;
  assert.deepStrictEqual([r.titan, r.capital, r.fax, r.hauler], [[[701, 1]], [[702, 2]], [[703, 1]], [[704, 2]]], 'one lost hauler makes no hauler');
  assert.ok(!r.logi || !r.logi.some((x) => x[0] === 703));
  ['titan', 'capital', 'fax', 'hauler'].forEach((k) => assert.ok(new RegExp(`'opi\\.r\\.${k}': `).test(read('app/i18n.js')) && new RegExp(`'opi\\.nb\\.${k}': `).test(read('app/i18n.js')) && read('app/map.css').includes('.opi-n-' + k + ' '), k));
  assert.match(read('app/i18n.js'), /'opi\.nb\.hauler': \['운송', 'Hauler', /);   // owner, 2026-12-23
});
