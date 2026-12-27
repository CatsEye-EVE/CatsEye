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

test('tech 1 logistics and jammers of a fleet are shown as such, though their ship group says cruiser', () => {
  const OSPREY = 620, BLACKBIRD = 632, CARACAL = 621, g26 = (ty) => ([OSPREY, BLACKBIRD, CARACAL].includes(ty) ? 26 : group(ty));
  const t1 = (ago) => kill(NOW - ago * DAY, 30000004, line(12, CARACAL).concat(line(2, OSPREY, 40), line(1, BLACKBIRD, 60)));
  const g = G.read([1, 3, 6, 9].map(t1), mine, g26, NOW);
  deq(g.docs.map((d) => [d.main, d.roles]), [[CARACAL, { dps: 0.8, logi: 0.133, ewar: 0.067 }]]);
  deq(g.roles.logi.map((x) => [x[0], x[1]]), [[140, 4], [141, 4]]); deq(g.roles.ewar.map((x) => [x[0], x[1]]), [[160, 4]]);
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
  const gone = G.read([200, 204, 208, 212].map((d) => cerbs(d, 904)), mine, group, NOW); deq(gone.fcs.map((x) => [x.id, x.days, x.level]), [[904, 4, 0]], 'half a year without it says little about today');
  // a doctrine whose damage is a command ship: its pilots are DPS
  const same = G.read([1, 2, 3, 4].map((d) => kill(NOW - d * DAY, 5, line(12, CLAYMORE))), mine, group, NOW);
  deq(same.fcs, []); assert.ok(!same.roles.command);
  deq(same.docs[0].roles, { dps: 1 });
});

const STATS = { info: { name: 'Test Alliance', memberCount: 300 }, shipsDestroyed: 900, shipsLost: 300, labels: {}, activity: {} };
// first: the newest page and the older ones as zKillboard would give them; site: the files of the web build
const asked = (kms, fail, first, site) => {
  const urls = [], loaded = [];
  return { urls, loaded, c: { t: (k, ...a) => k + (a.length ? '(' + a.join('|') + ')' : ''), lang: () => 'en', load: () => null, save: () => {},
    zk: (u) => { urls.push(u.replace('https://zkillboard.com/api/', '')); return /stats/.test(u) ? Promise.resolve(STATS) : fail && fail.test(u) ? Promise.reject(new Error('busy')) : Promise.resolve(first && !/iskValue|groupID|shipTypeID/.test(u) ? first((/page\/(\d)/.exec(u) || [0, 1])[1] - 1) : /iskValue/.test(u) ? kms : /shipTypeID/.test(u) ? kms.slice(0, 1) : kms); },
    site: site && ((p) => { urls.push(p); return site(p); }),
    esiPost: (p, l) => Promise.resolve(l.map((id) => (/affiliation/.test(p) ? { character_id: id, corporation_id: CORP, alliance_id: US } : { id, name: 'Name <' + id + '>' }))), loadScript: (f) => { loaded.push(f); return Promise.resolve(); } } };
};

test('the top tier: the report of an alliance reads four other lists, and goes on without the ones that do not come', async () => {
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

test('whoever has left the group is no longer named: neither as a likely FC nor as a regular, and the next one takes the place', async () => {
  const now = Date.now(), ago = (d, fc) => kill(now - d * DAY, 30000001, line(12, CERB).concat(fc ? [man(fc, MONITOR)] : []));
  const kms = [1, 3, 6].map((d) => ago(d, 901)).concat([2, 4].map((d) => ago(d, 902)), [700, 701, 705].map((d) => ago(d, 903)));
  const at = (gone, moved) => (p, l) => (/affiliation/.test(p) ? Promise.resolve(l.map((id) => (gone.includes(id) ? { character_id: id, corporation_id: 98000077, alliance_id: 99000777 } : { character_id: id, corporation_id: moved || CORP, alliance_id: US }))) : Promise.resolve(l.map((id) => ({ id, name: 'N' + id }))));
  const run = async (post, level, kind) => { const a = asked(kms); a.c.zk = ((zk) => (u) => (/shipTypeID/.test(u) ? Promise.resolve(kms) : zk(u)))(a.c.zk); a.c.esiPost = post; return O.fetchReport(a.c, { kind: kind || 'alliance', id: kind ? CORP : US }, null, level); };
  const fcs = (r) => r.grp.fcs.map((x) => x.id).sort();
  deq(fcs(await run(at([]), 2)), [901, 902, 903]);
  const r = await run(at([903, 101]), 2); deq(fcs(r), [901, 902]); assert.ok(!r.grp.core.some((x) => x.id === 101) && r.grp.core.length === 8, 'the regular who left makes room for another');
  deq(fcs(await run(at([903, 901]), 1, 'corporation')), [902]);
  assert.strictEqual((await run(at([903]), 0)).found.fcs, 2, 'nor counted for the free tier');
  deq((await run(at([], 98000055), 2)).grp.fcs.map((x) => x.corp), [98000055, 98000055, 98000055], 'the corporation of today, inside the alliance');
  deq(fcs(await run((p, l) => (/affiliation/.test(p) ? Promise.reject(new Error('down')) : at([])(p, l)), 2)), [901, 902], 'without ESI only those seen lately');
  const many = G.read(Array.from({ length: 9 }, (_, i) => cerbs(i + 1, 920 + i)), mine, group, NOW, { pool: true }); assert.strictEqual(many.fcs.length, 9); deq(G.trim(many, (id) => id > 922).fcs.map((x) => x.id), [923, 924, 925, 926, 927, 928]);
});

test('the doctrines named are two, four and six; the middle tier has doctrines and commanders, and neither fits nor regulars, not even in its data', async () => {
  const kms = [1, 3, 6, 9].map((d) => cerbs(d, 901)).concat([2, 5].map((d) => ravens(d))), a = asked(kms), r = await O.fetchReport(a.c, { kind: 'alliance', id: US }, null, 1), h = O.render(r, a.c);
  assert.strictEqual(r.model, 'Ruby'); deq([r.grp.docs.length, r.grp.core, r.grp.roles, !!r.grp.deep], [2, [], {}, false]); assert.ok(r.found.steady > 0);
  ['opi.s.gsum', 'opi.s.gdoc', 'opi.s.gfc'].forEach((k) => assert.ok(h.includes(k), k)); assert.ok(!/opi-s-gcore|data-fly|opi\.r\.logi<\/div>/.test(h));
  const said = /<div class="opi-cvs">([^]*?<\/ul><\/div>)<\/div>/.exec(h)[1]; assert.match(said, /^<div class="opi-cv-obsidian"><p><svg[^]*<\/svg><b>opi\.s\.gcore<\/b><span class="num">\d+<\/span><\/p><ul class="opi-cv" aria-hidden="true">/); assert.ok(!/zkillboard|images\.evetech/.test(said), 'how many regulars, and nobody by name');
  const free = await O.fetchReport(asked(kms).c, { kind: 'alliance', id: US }); assert.strictEqual(free.model, 'Silver'); deq([free.grp.docs.length, free.grp.fcs, free.grp.core, free.grp.roles, !!free.grp.deep], [2, [], [], {}, false]); deq(free.found, r.found); deq(G.DOCS, [2, 4, 6]);
  const f = O.render(free, a.c), first = f.slice(0, f.indexOf('opi-s-gdoc')); assert.ok(f.includes('opi.s.gdoc') && !/opi-s-gfc|opi-s-gcore/.test(f)); assert.match(first, /opi\.sh\.fcs\(1\)/); assert.match(first, /tier-ruby">opi\.sh\.from</); assert.ok(!f.includes('/901/'), 'how many commanders, and nobody by name');
});

test('without a file a busy group\'s older pages of each path are read for the top tier, each only when the one before was full; a quiet one needs them no more', async () => {
  const kms = [cerbs(1, 901)], fill = (n, step) => (i) => Array.from({ length: n }, (_, k) => kill(Date.now() - (i * n + k) * step, 30000001, line(3, CERB))), run = async (level, step) => {
    const a = asked(kms, null, fill(200, step)), zk = a.c.zk; a.c.zk = (u) => (/groupID\/540\/(page\/2\/)?$/.test(u) ? zk(u).then(() => fill(200, step)(0)) : zk(u));
    await O.fetchReport(a.c, { kind: 'alliance', id: US }, null, level); return a.urls.filter((u) => /D\/\d+\/page\/[2-9]\/$/.test(u) && /(group|Type)ID/.test(u)); };
  deq(await run(2, 60000), ['allianceID/99000100/groupID/540/page/2/', 'allianceID/99000100/groupID/540/page/3/']); deq(await run(1, 60000), []); deq(await run(2, 0.15 * DAY), []); deq(G.DEEP.length, G.paths('x/').length);
});

test('the site\'s file: what pack() writes comes back the same, and later killmails count besides it', () => {
  const old = [10, 12, 15, 20, 26].map((d) => cerbs(d, 901)).concat([11, 14].map((d) => ravens(d)), [kill(NOW - 13 * DAY, 9, line(2, SABRE))]), to = NOW - 5 * DAY, from = NOW - 90 * DAY;
  const F = G.fights(old, mine, group), corp = {}; old.forEach((k) => k.attackers.forEach((a) => { corp[a.character_id] = a.corporation_id; }));
  const file = j(Object.assign({ v: 1, id: US, from, to, n: old.length, fights: F.length }, G.pack(F, corp, group))), back = G.unpack(file);
  assert.strictEqual(back.F.length, 7, 'a pair in two interdictors is not worth its place');
  deq(back.F.map((f) => [f.sys, f.start, f.n, f.flag, f.pilots]), F.filter((f) => f.n > 2).sort((a, b) => a.start - b.start).map((f) => [f.sys, Math.round(f.start / 60000) * 60000, f.n, f.flag, f.pilots]));
  const cut = G.read(old, mine, group, NOW), all = G.read([old[0], cerbs(2, 902), cerbs(3, 901)], mine, group, NOW, { file, more: [cerbs(100, 903), cerbs(101, 903), cerbs(12, 904)] });
  deq([cut.fleets, all.fleets, all.n, all.fights], [7, 9, old.length + 2, F.length + 2], 'a killmail from the time of the file is in it already');
  deq(all.docs.map((d) => [d.main, d.fleets]), [[CERB, 7], [RAVEN, 2]]);
  deq(all.fcs.map((x) => [x.id, x.n, x.corp]).sort((a, b) => a[0] - b[0]), [[901, 6, CORP], [902, 1, CORP], [903, 2, CORP]], 'who commanded before the file; what is missing in its time never was');
  assert.strictEqual(all.from, from);
  const one = G.read(old, mine, group, NOW, { docs: 1 }); deq([one.docs.length, one.named], [1, 2], 'how many there are is said, whatever is shown');
});

test('hundreds of fleets: some are put together, the others go to the doctrine they are most like', () => {
  const list = []; for (let i = 0; i < 700; i++) list.push(i % 7 === 6 ? kill(NOW - (i % 80 + i / 1000) * DAY, 40000000 + i, line(12, SABRE).concat(line(3 + i % 5, CLAYMORE, 30))) : (i % 2 ? cerbs : ravens)(i % 80 + i / 1000, 0, 40000000 + i));
  const g = G.read(list, mine, group, NOW, { docs: 12 });
  assert.strictEqual(g.fleets, 700); deq(g.docs.map((d) => [d.main, d.fleets]), [[RAVEN, 300], [CERB, 300], [SABRE, 100]].sort((a, b) => b[1] - a[1] || g.docs.findIndex((d) => d.main === a[0]) - g.docs.findIndex((d) => d.main === b[0])));
});

const report = (a, level, kind) => O.fetchReport(Object.assign(a.c, { fileWait: 200 }), { kind: kind || 'alliance', id: kind ? CORP : US }, null, level);
test('a large group is read from the site\'s file with one other list, for every tier; without the file, or with an old one, page by page', async () => {
  const at = Date.now(), ago = (d) => (NOW - at) / DAY + d, old = [4, 5, 7, 9, 10, 11, 12, 13].map((d) => cerbs(ago(d), 901)).concat([6, 8].map((d) => ravens(ago(d)))), T = require('../tools/build_groups.js').tools();
  const day = at - at % DAY, file = j(T.O && require('../tools/build_groups.js').fileOf(Object.assign({}, T, { G, O, ships: O.shipTable(), group }), 'a', US, old, day - 90 * DAY, day - DAY));
  file.w.styles.push(['awox', 0.1]); delete file.w.fits;   // old files had no fitting data
  const site = (age) => (p) => (p === 'grp/index.json' ? Promise.resolve({ v: 1, to: file.to, a: [US], c: [] }) : p.startsWith('grp/a' + US + '.json?v=') ? Promise.resolve(Object.assign({}, file, { to: file.to - age * DAY })) : Promise.reject(new Error(p)));
  const fresh = [cerbs(ago(0), 902)], few = (n) => (n ? [] : fresh);
  for (const level of [0, 1, 2]) {
    const a = asked([cerbs(ago(200), 903)], null, few, site(0)), r = await report(a, level);
    deq(a.urls.filter((u) => /page|iskValue/.test(u)), level === 2 ? ['kills/allianceID/99000100/iskValue/1000000000/'] : []); assert.ok(a.urls.includes('allianceID/99000100/shipTypeID/45534/'));
    deq([r.wide.n, r.wide.from, r.fights.wide], [11, file.from, 10]); deq(r.fleetFlown.filter((x) => x[0] === CERB || x[0] === RAVEN), [[CERB, 8], [RAVEN, 2]], 'the lists are of 90 days'); deq(r.gang, [0, 0, 0, 10, 0, 0, 0]); deq(r.styles, [['mid', 1]]); deq(r.space.filter((x) => x[1]), []);
    if (level < 2) deq(r.found, { docs: 2, fcs: 3, steady: r.found.steady });
    deq([r.grp.src, r.grp.docs.map((d) => [d.main, d.fleets]), r.grp.fcs.map((x) => x.id).sort()], ['file', [[CERB, 9], [RAVEN, 2]], level ? [901, 902, 903] : []]);
    const h = O.render(r, a.c); assert.ok(h.includes('opg.all(') && !h.includes('opg.bias(')); assert.ok(h.includes('opi.src(11|'), 'the source line has the real number');
  }
  const full = (n) => (n < 4 ? Array.from({ length: 200 }, (_, i) => (i % 40 ? kill(at - (n * 30 + i / 8) * DAY, 30000009, line(3, CERB)) : cerbs(ago(n * 30 + i / 8)))) : [cerbs(ago(150))]);
  const b = asked([cerbs(ago(170), 901)], null, full, site(20)), r = await report(b, 1);
  deq(b.urls.filter((u) => /page/.test(u)).map((u) => u.slice(-7)), ['page/2/', 'page/3/', 'page/4/', 'page/5/']); assert.ok(!b.urls.some((u) => /iskValue|groupID/.test(u)));
  deq([r.grp.src, r.wide.n, r.grp.fcs[0].id], ['pages', 801, 901]);
  const c = asked([cerbs(ago(170), 901)], null, (n) => Array.from({ length: 200 }, (_, i) => kill(at - (n * 200 + i) * 60000, 30000009, line(3, CERB))), () => new Promise(() => {})), r3 = await report(c, 1);
  assert.strictEqual(r3.grp.src, 'few', 'a busy group whose file does not come: dear and big fights as well'); assert.ok(c.urls.some((u) => /iskValue/.test(u)));
});

test('the build: a file for every group with enough killmails, NPC kills left out, the kind of space told; too few days, nothing written', () => {
  const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os'), { execFileSync } = require('child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grp-')), km = path.join(dir, 'km'), out = path.join(dir, 'out'), run = () => execFileSync(process.execPath, [path.join(__dirname, '../tools/build_groups.js'), km, out, '--min', '50'], { encoding: 'utf8', stdio: 'pipe' });
  const p = (id, ty, us) => (us ? [id, CORP, US, ty] : [id, 98000099, null, ty]), day0 = Date.UTC(2026, 8, 20), write = (n) => { for (let d = 0; d < n; d++) {
    const t = new Date(day0 + d * DAY), rows = [[1e8 + d, t.toISOString().replace('T00:00', 'T20:00'), d % 2 ? 30000142 : 31000005, p(7000 + d, 587), Array.from({ length: 12 }, (_, i) => p(100 + i, CERB, 1))], [3e8 + d, t.toISOString().replace('T00:00', 'T20:10'), d % 2 ? 30000142 : 31000005, p(7100 + d, 587), [p(100, CERB, 1)]], [2e8 + d, t.toISOString(), 30000142, p(100, 587, 1), []]];
    fs.writeFileSync(path.join(km, 'km-' + t.toISOString().slice(0, 10) + '.jsonl.gz'), zlib.gzipSync(rows.map((x) => JSON.stringify(x)).join('\n') + '\n')); } };
  try {
    fs.mkdirSync(km); write(30); assert.throws(run, /only 30 days/); assert.ok(!fs.existsSync(out));
    write(64); run(); const read = (f) => JSON.parse(fs.readFileSync(path.join(out, f))), x = read('index.json'), a = read('a' + US + '.json');
    deq([x.v, x.a, x.c.sort(), x.from, x.to], [1, [US], [98000010, 98000099], day0, day0 + 64 * DAY]); deq(fs.readdirSync(out).sort(), ['a' + US + '.json', 'c98000010.json', 'c98000099.json', 'holes.json', 'index.json', 'regions.json']);
    deq([a.n, a.fights, a.kf, a.w.gang, a.w.space.filter((s) => s[1])], [128, 64, 64, [0, 0, 0, 64, 0, 0, 0], [['highsec', 32], ['w-space', 32]]]);
    assert.strictEqual(G.unpack(a).F.length, 64); assert.ok(!JSON.stringify(a).includes('ame'), 'ids only');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('who lives in a wormhole: the group there most days and seldom elsewhere, a corporation inside an alliance too, or nobody', () => {
  const B = require('../tools/build_groups.js'), end = 20800, rows = [], CAT = [98000001, 99000001], DOG = [98000002, 99000002], OWL = [98000003, 0], ROAM = [98000004, 99000004];
  const at = (sys, back, atk, vic, ty) => rows.push([(end - back) * 86400 + 60, sys, vic || [98001000 + rows.length, 0], ty || 587, atk]), days = (sys, n, who, from) => { for (let i = 0; i < n; i++) at(sys, (from || 1) + i, [who]); };
  days(31000100, 16, CAT); days(31000101, 7, CAT);                                   // home, and half as often next door
  days(31000102, 6, DOG); days(31000103, 5, [98000022, 99000002]);                    // two corporations of one alliance, each with a hole of its own
  days(31000104, 6, OWL, 31); days(31000105, 4, OWL);                                 // gone for a month; too few days
  [106, 107, 108].forEach((x) => days(31000000 + x, 9, ROAM));                        // everywhere alike: a roaming fleet
  days(31000109, 20, [98000005, 0]); at(31000109, 3, [[98000006, 0]], [98000005, 0], 35832); at(31000109, 2, [[98000006, 0]], [98000007, 0], 2233);
  days(31000110, 12, [98000008, 0]); days(31000110, 8, [98000009, 99000009]); days(31000005, 30, [98000010, 0]); days(30000142, 30, [98000010, 0]);
  const buf = [], start = []; rows.sort((a, b) => a[0] - b[0]).forEach((k, i) => { start.push(buf.length); buf.push(i + 1, k[0], k[1], 0, k[2][0], k[2][1], k[3], k[4].length, 0); k[4].forEach((p) => buf.push(77, p[0], p[1], 587)); });
  const h = B.holesOf({ buf, start, to: end * DAY }, O.HOLD), day = (n) => end - n;
  deq(h[100].l, ['a99000001', 16, 7, day(1)]); assert.ok(!h[101].l); deq(h[101].m, [['a99000001', 7, day(1)]], 'nobody named: who was seen most');
  deq([h[102].l, h[103].l], [['c98000002', 6, 0, day(1), 'a99000002'], ['c98000022', 5, 0, day(1), 'a99000002']]);
  assert.ok(!h[104].l && !h[105].l && !h[106].l && !h[107].l); deq(h[109].o, ['c98000005', day(3), 1], 'the station counts, not the later customs office of somebody else');
  deq([h[110].l[0], h[110].w[0]], ['c98000008', 'a99000009'], 'two who live there together'); assert.ok(!h[5], 'Thera is nobody\'s'); assert.ok(!h[102].w);
});

test('the comparison table says what the test of the doctrines found and what members get on the map', () => {
  const P = require('../app/intel-alerts.js').PERKS;
  const K = require('../app/opcorp.js');
  deq(O.WORTH, { groups: G.TEST.groups, fleets: G.TEST.fleets, named: G.TEST.read.map((x) => x.named), other: G.TEST.read.map((x) => x.other), docs: G.DOCS, mates: K.MATES, near: P.map((x) => x.near), track: P.map((x) => x.follow) });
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

// The site's killmail folder is a cache that never drops a day; the group files grew with it (owner's release 5.5.0, 2026-12-23)
test('the group files read the last 90 days of the folder, however many it holds', () => {
  const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os'), { load } = require('../tools/build_groups.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'km-')), end = Date.parse('2026-12-21T00:00:00Z');
  try {
    for (let d = 0; d < 114; d++) {
      const day = new Date(end - d * 864e5).toISOString().slice(0, 10);
      fs.writeFileSync(path.join(dir, 'km-' + day + '.jsonl.gz'), zlib.gzipSync(JSON.stringify([1000 + d, day + 'T12:00:00Z', 30000142, [1, 98000001, 0, 587], [[2, 98000002, 0, 587]]]) + '\n'));
    }
    const D = load(dir);
    assert.equal(D.days, 90); assert.equal(D.n, 90);
    assert.equal((D.to - D.from) / 864e5, 90); assert.equal(new Date(D.to).toISOString().slice(0, 10), '2026-12-22');
    fs.readdirSync(dir).sort().slice(-30, -10).forEach((f) => fs.rmSync(path.join(dir, f)));   // days that are missing are not made up with older ones
    assert.equal(load(dir).days, 70);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the archive keeps second gaps and excludes empty friendly ships', async () => {
  const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os'), { execFileSync } = require('child_process'), { Worker } = require('worker_threads');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'grp-')), builder = require.resolve('../tools/build_groups.js');
  try {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      killmail_id: 100 + i, killmail_time: new Date(NOW + (i >> 1) * 72e5 + (i % 2 ? 1859000 : 1000)).toISOString(), solar_system_id: 31000005,
      victim: { character_id: 700 + i, corporation_id: CORP + 1, alliance_id: US, ship_type_id: 587, items: i ? [] : [{ flag: 11 }] },
      attackers: [1, 2, 3].map((id) => ({ character_id: 100 + id + 3 * (i % 2), corporation_id: CORP, alliance_id: US, ship_type_id: CERB }))
    }));
    const fd = fs.openSync(path.join(out, 'rows'), 'w');
    try {
      execFileSync('python3', ['-B', '-c', 'import json, sys, tools.killers as k\nfor row in json.loads(sys.argv[1]): print(json.dumps(k.compact(row)))', JSON.stringify(rows)], { cwd: path.join(__dirname, '..'), stdio: ['ignore', fd, 'inherit'] });
    } finally { fs.closeSync(fd); }
    fs.writeFileSync(path.join(out, 'km-2026-12-20.jsonl.gz'), zlib.gzipSync(fs.readFileSync(path.join(out, 'rows'))));
    const { buf, start, from, to } = require(builder).load(out);
    await new Promise((ok, no) => {
      const w = new Worker(builder, { workerData: { buf, start, from, to, out, groups: ['c' + CORP] } });
      w.on('error', no); w.on('exit', ok);
    });
    const file = JSON.parse(fs.readFileSync(path.join(out, 'c' + CORP + '.json')));
    deq([file.fights, G.unpack(file).F.length], [10, 0], '30 minutes and 58 seconds apart');
    deq(file.w.styles.filter((x) => x[0] === 'awox'), [['awox', 0.1]], 'only the fitted victim');
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test('recovering or updating an interior archive changes the group cache key', () => {
  const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'km-'));
  const digest = () => execFileSync(process.execPath, [path.join(__dirname, '../tools/build_groups.js'), '--digest', dir], { encoding: 'utf8' });
  const put = (day, data) => fs.writeFileSync(path.join(dir, 'km-' + day + '.jsonl.gz'), data);
  try {
    assert.match(read('.github/workflows/pages.yml'), /key: grp-\$\{\{ steps\.km\.outputs\.digest \}\}/);
    put('2026-12-18', 'a'); put('2026-12-20', 'c');
    const gap = digest();
    put('2026-12-19', 'b');
    const full = digest();
    assert.notEqual(full, gap);
    put('2026-08-19', 'outside'); fs.writeFileSync(path.join(dir, 'km-2026-12-19.jsonl.gz.age'), '3');
    assert.equal(digest(), full);
    put('2026-12-19', 'late');
    assert.notEqual(digest(), full);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
