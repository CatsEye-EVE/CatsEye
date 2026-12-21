// opponent analysis (app/opintel.js): the report built from zKillboard stats and killmails, the skill estimate,
// the hours moved to the page's time zone, the name search, the once-a-day gate, the drawing and the wiring
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read, webFiles } = require('./helpers');

function load() {
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opintel.js'), ctx);
  return ctx.WCOpIntel;
}
const O = load();
const j = (x) => JSON.parse(JSON.stringify(x));   // arrays made in the vm context are of another realm
const deq = (a, b, m) => assert.deepStrictEqual(j(a), j(b), m);
const NOW = Date.UTC(2026, 11, 20, 8, 0);
// a few ship types: Malediction (interceptor 831), Astarte (command ship 540), Retribution (assault frigate 324)
const GROUP = { 11186: 831, 22466: 540, 11393: 324, 670: 29 };
const ships = { group: (ty) => GROUP[ty] || 0 };

const ME = 1001;
function km(id, t, victim, attackers, extra) {
  return Object.assign({ killmail_id: id, killmail_time: t, solar_system_id: 30000142, victim, attackers, zkb: { totalValue: 1e8, npc: false } }, extra || {});
}
const KMS = [
  km(1, '2026-12-19T20:00:00Z', { character_id: 5, corporation_id: 50, ship_type_id: 11393 },
    [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 22466 }, { character_id: 2, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 }]),
  km(2, '2026-12-19T21:00:00Z', { character_id: 6, corporation_id: 60, ship_type_id: 11393 },
    [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 22466 }, { character_id: 2, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 },
      { character_id: 3, corporation_id: 30, ship_type_id: 11393 }, { ship_type_id: 0, corporation_id: 1000125 }]),
  km(3, '2026-12-18T10:00:00Z', { character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 11186 },
    [{ character_id: 7, corporation_id: 70, ship_type_id: 11393 }]),
  km(4, '2026-12-17T10:00:00Z', { character_id: 8, corporation_id: 80, ship_type_id: 11393 }, [{ character_id: 9, corporation_id: 90 }], { zkb: { npc: true } })
];
const STATS = {
  shipsDestroyed: 600, shipsLost: 100, iskDestroyed: 9e11, iskLost: 1e11, soloKills: 120, soloLosses: 30, dangerRatio: 88, avgGangSize: 4.2,
  info: { name: 'Test Pilot', corporationID: 10, allianceID: 100, secStatus: -2.3, birthday: '2016-12-20T00:00:00Z' },
  labels: { '#:1': { shipsDestroyed: 120, shipsLost: 30 }, '#:2+': { shipsDestroyed: 300, shipsLost: 40 }, '#:5+': { shipsDestroyed: 150, shipsLost: 20 },
    '#:10+': { shipsDestroyed: 30, shipsLost: 10 }, 'loc:lowsec': { shipsDestroyed: 500 }, 'loc:nullsec': { shipsDestroyed: 100 }, 'tz:eu': { shipsDestroyed: 400, shipsLost: 50 } },
  activity: { 0: { 20: 10, 21: 30, 22: 20 }, 3: { 1: 5 } },
  months: { 202607: { shipsDestroyed: 1, shipsLost: 0 }, 202608: { shipsDestroyed: 2 }, 202609: { shipsDestroyed: 3 }, 202610: { shipsDestroyed: 4 }, 202611: { shipsDestroyed: 5 }, 202612: { shipsDestroyed: 6, shipsLost: 1 }, 202606: { shipsDestroyed: 9 } },
  topAllTime: [{ type: 'ship', data: [{ shipTypeID: 22466, kills: 300 }] }],
  activepvp: { kills: { count: 12 }, ships: { count: 3 }, systems: { count: 4 } }
};

test('a pilot report: kills and losses, own ships and roles, companions, fleets and the latest killmails', () => {
  const r = O.analyze('character', ME, STATS, KMS, NOW, ships, 540);
  assert.strictEqual(r.n, 3, 'NPC killmails are left out');
  deq([r.kills, r.losses], [2, 1]);
  deq(r.flown, [[22466, 2]]);
  deq(r.roles, [['command', 2]]);
  assert.strictEqual(r.fc, false, 'too few kills to call anyone an FC');
  deq(r.withC, [[2, 2], [3, 1]], 'companions without the pilot and without NPCs');
  deq(r.withG, [['a100', 2], ['c30', 1]]);
  deq(r.lost, [[11186, 1]]);
  deq([r.fleet.med, r.fleet.max, r.fleet.pilots], [3, 3, 5]);
  deq(r.events.map((e) => [e.km, e.loss, e.ship, e.vs]), [[2, false, 22466, 11393], [1, false, 22466, 11393], [3, true, 11186, 0]]);
  assert.strictEqual(r.to, Date.parse('2026-12-19T21:00:00Z'));
  deq(r.months.map((m) => m[0]), ['202607', '202608', '202609', '202610', '202611', '202612'], 'the last six months');
  deq(r.allTime, [[22466, 300]]);
  deq(r.week, { kills: 12, ships: 3, systems: 4 });
  deq([r.name, r.corp, r.ally], ['Test Pilot', 10, 100]);
  // names to ask ESI for: companions, groups, corporation and alliance, ships data/ships.js lacks
  const ids = O.wanted(r, (ty) => ty in GROUP, () => true);
  deq(ids.sort((a, b) => a - b), [2, 3, 10, 30, 100]);
  // systems the map does not know (wormhole space) are named too, so they read as J-codes, not numbers
  const off = O.wanted(r, (ty) => ty in GROUP, (id) => id !== 30000142);
  deq(off.sort((a, b) => a - b), [2, 3, 10, 30, 100, 30000142]);
  const t = (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : '');
  r.names[30000142] = 'J123456';
  const html = O.render(r, { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' });
  assert.ok(html.includes('href="https://zkillboard.com/system/30000142/"') && html.includes('>J123456</a>') && !html.includes('#30000142'), 'named and linked to zKillboard');
});

test('own ships are counted apart by fight size: a big fleet\'s handed-out hull is not the pilot\'s main ship', () => {
  const fleet = (n, t) => km(100 + n, t, { character_id: 6, corporation_id: 60, ship_type_id: 11393 },
    [{ character_id: ME, corporation_id: 10, alliance_id: 100, ship_type_id: 17738 }].concat(Array.from({ length: 40 }, (_, i) => ({ character_id: 500 + i, corporation_id: 50, ship_type_id: 17738 }))));
  const r = O.analyze('character', ME, STATS, KMS.concat([fleet(1, '2026-12-16T10:00:00Z'), fleet(2, '2026-12-15T10:00:00Z'), fleet(3, '2026-12-14T10:00:00Z')]), NOW, ships, 0);
  deq(r.flown, [[22466, 2]], 'fights of 9 or fewer only');
  deq(r.fleetFlown, [[17738, 3]], 'the fleet hull on its own line');
  const t = (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : '');
  const html = O.render(r, { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' });
  assert.ok(html.indexOf('opi.flown') < html.indexOf('opi.fleetFlown'), 'small fights first, then fleets');
  delete r.fleetFlown;
  assert.ok(!O.render(r, { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' }).includes('opi.fleetFlown'), 'a report saved before the split still shows');
});

test('a group report counts its members, and outside groups only', () => {
  const r = O.analyze('alliance', 100, STATS, KMS, NOW, ships, 0);
  deq(r.withC, [[1001, 2], [2, 2]], 'members on the kills');
  deq(r.withG, [['c30', 1]], 'outside groups');
  deq(r.flown, [[11186, 2], [22466, 2]]);
});

test('skill: small-gang kill/loss, ISK, solo, record and age, with a grade only on enough data', () => {
  const s = O.skill(STATS, 'character', NOW);
  deq(s.f.map((x) => x.k), ['sg', 'isk', 'solo', 'exp', 'age']);
  deq(s.f.map((x) => x.m), [35, 25, 15, 15, 10]);
  deq(s.f[0].v, ['5.9', 420, 70], 'small-gang kill/loss with its counts');
  assert.ok(s.score >= 60 && s.tier >= 4, 'a 6:1 small-gang pilot is skilled or better: ' + s.score);
  const rookie = O.skill({ shipsDestroyed: 12, shipsLost: 40, iskDestroyed: 1e8, iskLost: 9e8, labels: { '#:1': { shipsLost: 10 }, '#:2+': { shipsDestroyed: 3, shipsLost: 20 } }, info: { birthday: '2026-10-01T00:00:00Z' } }, 'character', NOW);
  assert.strictEqual(rookie.tier, 1, 'rookie: ' + rookie.score);
  assert.strictEqual(O.skill({ shipsDestroyed: 5, shipsLost: 3 }, 'character', NOW).tier, 0, 'too little data: no grade');
  const corp = O.skill(STATS, 'corporation', NOW);
  assert.ok(!corp.f.some((x) => x.k === 'age'), 'a group has no character age');
  assert.ok(corp.score >= 0 && corp.score <= 100);
});

test('active hours move to the page time zone; the busiest three hours and days', () => {
  const h = O.hours(STATS.activity, 540);   // KST
  // Sunday 20-22 UTC is Monday 05-07 KST; Wednesday 01 UTC is Wednesday 10 KST
  deq([h.grid[1][5], h.grid[1][6], h.grid[1][7], h.grid[3][10]], [10, 30, 20, 5]);
  assert.strictEqual(h.peak, 5);
  assert.strictEqual(Math.round(h.share * 100), 92);
  deq(Array.from(h.top), [1, 3]);
  assert.strictEqual(O.hours({}, 0), null);
  const back = O.hours({ 0: { 2: 4 } }, -300);   // UTC-5: Sunday 02 UTC is Saturday 21
  assert.strictEqual(back.grid[6][21], 4);
});

test('fighting style tags come from the share of kills by gang size and place', () => {
  const st = O.styles(STATS).map((x) => x[0]);
  deq(st, ['solo', 'small']);
  const blob = O.styles({ shipsDestroyed: 100, labels: { '#:50+': { shipsDestroyed: 60 }, '#:10+': { shipsDestroyed: 40 }, capinv: { shipsDestroyed: 30 } } }).map((x) => x[0]);
  deq(blob, ['blob', 'cap']);
  deq(O.styles({}), []);
});

test('names: exact ESI names, tickers from zKillboard search, groups first for a capitalised ticker', () => {
  assert.strictEqual(O.clean('  [GORYN] '), 'GORYN');
  assert.strictEqual(O.clean('<FRT>'), 'FRT');
  const auto = [{ id: 98567606, name: 'Goryn Clade [GORYN]', type: 'corporation' }, { id: 98627541, name: 'Gorynych Corporation', type: 'corporation' },
    { id: 30000142, name: 'Jita (The Forge)', type: 'system' }];
  deq(O.candidates('goryn', {}, auto), [{ kind: 'corporation', id: 98567606, name: 'Goryn Clade [GORYN]' }]);
  const both = O.candidates('GORYN', { characters: [{ id: 2114028869, name: 'Goryn' }], corporations: [{ id: 98567606, name: 'Goryn Clade' }] }, auto);
  deq(both.map((x) => x.kind), ['corporation', 'character'], 'ticker typed in capitals: the group first');
  deq(O.candidates('Goryn', { characters: [{ id: 2114028869, name: 'Goryn' }] }, []).map((x) => x.kind), ['character']);
  assert.strictEqual(O.candidates('gory', {}, auto.slice(0, 2)).length, 2, 'no exact match: the search list to pick from');
  assert.strictEqual(O.candidates('jita', {}, auto.slice(2)).length, 0, 'systems are not targets');
});

test('once per character between two downtimes (11:00 EVE time), with no exceptions', () => {
  const store = {};
  const c = (who) => ({ sso: { current: () => who }, load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); } });
  const a = { id: 1, name: 'A' }, b = { id: 2, name: 'B' };
  assert.strictEqual(O.day(Date.UTC(2026, 11, 20, 10, 59)), '2026-12-19', 'before downtime: still the day before');
  assert.strictEqual(O.day(Date.UTC(2026, 11, 20, 11, 0)), '2026-12-20', 'the day turns at downtime');
  deq(O.gate(c(null), NOW), { ok: false, why: 'login' });
  assert.strictEqual(O.gate(c(a), NOW).ok, true);
  O.spend(c(a), a, NOW);   // 08:00 EVE time
  assert.strictEqual(O.gate(c(a), NOW).why, 'used');
  assert.strictEqual(O.gate(c(a), Date.UTC(2026, 11, 20, 10, 59)).why, 'used', 'still used just before downtime');
  assert.strictEqual(O.gate(c(b), NOW).ok, true, 'another character has its own');
  const after = Date.UTC(2026, 11, 20, 11, 1);
  assert.strictEqual(O.gate(c(a), after).ok, true, 'open again after downtime');
  O.spend(c(b), b, after);
  deq(JSON.parse(store.opiUsed), { 2: '2026-12-20' }, 'old days are dropped');
  assert.strictEqual(O.untilReset(Date.UTC(2026, 11, 20, 10, 30)), 30 * 60000);
  assert.strictEqual(O.untilReset(Date.UTC(2026, 11, 20, 11, 30)), 23.5 * 3600000);
  assert.ok(!/admin/i.test(read('app/opintel.js').replace(/the\s+admin included/, '')), 'no admin exemption');
});

test('the report draws every section and escapes names from the records', () => {
  const r = O.analyze('character', ME, Object.assign({}, STATS, { info: Object.assign({}, STATS.info, { name: '<img src=x onerror=alert(1)>' }) }), KMS, NOW, ships, 540);
  r.names[2] = '<b>evil</b>';
  const text = JSON.parse(read('app/i18n.js').match(/'opi\.title': (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  assert.strictEqual(text.length, 7);
  const c = { t: (k) => k, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' };
  const html = O.render(r, c);
  ['skill', 'hours', 'style', 'ships', 'with', 'fleet', 'recent', 'known'].forEach((s) => assert.ok(html.includes('opi-s-' + s), s));
  assert.ok(!html.includes('<img src=x') && html.includes('&lt;img src=x'), 'pilot name escaped');
  assert.ok(!html.includes('<b>evil') && html.includes('&lt;b&gt;evil'), 'companion name escaped');
  assert.ok(html.includes('https://zkillboard.com/kill/2/'), 'killmail links');
  assert.ok(/class="opi-grade opi-t[0-5]"><b>opi\.tier[0-5]<\/b>/.test(html), 'the grade');
});

test('every analysis text is in all seven languages with the same placeholders', () => {
  const src = read('app/i18n.js'), js = read('app/opintel.js') + read('app/map.js');
  const rows = {};
  const twice = [];
  for (const m of src.matchAll(/^ {4}'(opi\.[^']+)': \[(.*)\],$/gm)) { if (rows[m[1]]) twice.push(m[1]); rows[m[1]] = m[2]; }
  deq(twice, [], 'no key is defined twice (the later row would win)');
  const prefixes = ['opi.s.', 'opi.r.', 'opi.k.', 'opi.v.', 'opi.sp.', 'opi.kind.', 'opi.st.', 'opi.f.', 'opi.fr.', 'opi.tier', 'opi.rw.', 'opi.rel.', 'opi.rb', 'opi.slot.', 'opi.tank.', 'opi.fl.', 'opi.relL.'];
  const used = [...js.matchAll(/'(opi\.[A-Za-z0-9.-]+)'/g)].map((m) => m[1]).filter((k) => !prefixes.includes(k));
  deq([...new Set(used)].filter((k) => !rows[k]), [], 'every key used is defined');
  const dyn = { 'opi.s.': ['skill', 'risk', 'hours', 'style', 'ships', 'with', 'alts', 'fight', 'next', 'cap', 'fits', 'fleet', 'group', 'rel', 'holes', 'recent', 'known'],
    'opi.relL.': ['f', 'e', 'm'],
    'opi.slot.': ['high', 'mid', 'low', 'rig'], 'opi.tank.': ['shield', 'armor', 'mixed', 'none'],
    'opi.fl.': ['point', 'scram', 'web', 'neut', 'smartbomb', 'ecm', 'damp', 'disruptor', 'painter', 'cloak', 'covertCloak', 'cyno', 'bubble', 'links', 'mjd', 'mjfg', 'nullifier', 'remoteRep', 'stab', 'drones', 'fighters'], 'opi.tier': ['0', '1', '2', '3', '4', '5'],
    'opi.fr.': ['cyno', 'normal', 'covert', 'industrial', 'drop-normal', 'drop-covert', 'tackle'],
    'opi.f.': ['sg', 'isk', 'solo', 'exp', 'age'], 'opi.v.': ['sg', 'isk', 'solo', 'exp', 'age'], 'opi.kind.': ['character', 'corporation', 'alliance', 'ai', 'est', 'rec'],
    'opi.st.': ['solo', 'small', 'mid', 'blob', 'cap', 'gank', 'wh', 'fw', 'aby', 'awox'], 'opi.sp.': ['highsec', 'lowsec', 'nullsec', 'w-space', 'pochven', 'abyssal'],
    'opi.r.': ['dps', 'tackle', 'logi', 'command', 'ewar', 'bomber', 'capital', 'covert', 'cyno', 'other'],
    'opi.rw.': ['sgShare', 'allKD'], 'opi.rel.': ['high', 'med', 'low'], 'opi.rb': ['1', '2', '3', '4', '5'] };
  Object.keys(dyn).forEach((p) => dyn[p].forEach((k) => assert.ok(rows[p + k], p + k)));
  for (const [k, row] of Object.entries(rows)) {
    const cells = [...row.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]);
    assert.strictEqual(cells.length, 7, k);
    assert.ok(cells.every(Boolean), k + ' has an empty language');
    const ph = (s) => [...s.matchAll(/\{\d\}/g)].map((m) => m[0]).sort().join();
    assert.ok(cells.every((s) => ph(s) === ph(cells[0])), k + ' placeholders differ');
  }
});

test('wired into the d-scan & local intel card of the full app only, and shipped with it', () => {
  const util = read('app/util.js'), map = read('app/map.js');
  assert.match(util, /<div class="opi" id="opi" hidden><\/div>/);
  assert.match(util, /if \(api\.opi\) api\.opi\(\$\('opi'\)\);/);
  assert.match(map, /opi: function \(el\) \{/);
  assert.match(map, /loadScript\('app\/opintel\.js'\)/);
  assert.match(map, /data-opi="' \+ g\.kind \+ ':' \+ g\.id \+ '"/, 'an Analyze button on local intel groups');
  assert.ok(!/\bopi\b/.test(read('app/dscan-page.js')), 'the D-scan page (no zKillboard, no login) offers none');
  assert.ok(webFiles().includes('app/opintel.js'), 'on the desktop list');
  assert.match(read('.github/workflows/build.yml'), /- 'app\/opintel\.js'/);
  assert.match(read('.github/workflows/pages.yml'), /'app\/opintel\.js'[,)]/, 'lazy content tag on the web');
});

test('same-owner signs: ESI birth and corp history and the portrait for the candidates; a look-alike name past the top four is read too', async () => {
  const ctx = { console };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opmbx.js'), ctx);
  vm.runInContext(read('app/opintel.js'), ctx);
  const OI = ctx.WCOpIntel, asked = [];
  const c = {
    esiGet: (p) => { asked.push(p); if (p.includes('/11/')) return Promise.reject(new Error('down'));
      return Promise.resolve(/corporationhistory/.test(p) ? [{ corporation_id: 98000001 + 1, start_date: '2021-03-04T05:06:07Z' }] : { birthday: '2020-01-01T00:00:00Z' }); },
    portrait: (id) => Promise.resolve(id === 12 ? null : { ph: '00ff00ff00ff00ff', bg: 'ab'.repeat(36) })
  };
  const out = await OI.owners(c, [10, 11, 12]);
  deq(out[10], { born: 1577836800, joins: [[98000002, 1614834367]], ph: '00ff00ff00ff00ff', bg: 'ab'.repeat(36) });
  assert.ok(!out[11] || !out[11].born, 'a failed call is no data, not an error');
  deq(out[12], { born: 1577836800, joins: [[98000002, 1614834367]] }, 'a blank portrait gives no portrait sign');
  assert.ok(asked.includes('/characters/10/') && asked.includes('/characters/10/corporationhistory/'));
  assert.strictEqual(await OI.owners({}, [10]), null, 'no ESI route: no signs');
  // companions: the first four by kills together, plus a fifth whose name looks made with the pilot's
  const r = { kind: 'character', id: 500, name: 'Test Pilot', names: { 6: 'Test Pilot II', 7: 'Someone Else' },
    withC: [[1, 9], [2, 8], [3, 7], [4, 6], [5, 5], [6, 4], [7, 4]] };
  const pages = [];
  await OI.companions({ zk: (u) => { pages.push(u); return Promise.resolve([]); } }, r, []);
  deq(pages.filter((u) => /\/api\/characterID\//.test(u)).map((u) => +/(\d+)\/$/.exec(u)[1]), [1, 2, 3, 4, 6]);
});

test('multibox and fight roles: co-attackers\' pages and loss pages, high groups only, roles from the pilot\'s own kills, coalition in the header', async () => {
  const ctx = { console };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opmbx.js'), ctx);
  vm.runInContext(read('app/opintel.js'), ctx);
  const OI = ctx.WCOpIntel, MB = ctx.WCMbx;
  // pilot ME flies with 2 and 3 on every kill of 12 days, dies with them, and their ids sit next to each other
  const A = 2123400000, B = A + 3, C2 = A + 6, list = [];
  for (let d = 0; d < 12; d++) for (let e = 0; e < 2; e++) {
    list.push(km(100 + d * 2 + e, new Date(Date.UTC(2026, 10, 1 + d, 18, e * 20)).toISOString(), { character_id: 9000 + d * 2 + e, corporation_id: 90, ship_type_id: 11393 },
      [A, B, C2].map((c) => ({ character_id: c, corporation_id: 10, alliance_id: 100, ship_type_id: 11393, weapon_type_id: 3001, damage_done: 1000 })), { solar_system_id: 30000100 + (d % 3) }));
  }
  for (let d = 0; d < 7; d++) for (const c of [A, B]) list.push(km(400 + d * 2 + (c === A ? 0 : 1), new Date(Date.UTC(2026, 10, 1 + d, 22, 0, c === A ? 0 : 30)).toISOString(),
    { character_id: c, corporation_id: 10, alliance_id: 100, ship_type_id: 11393, items: c === A && d === 0 ? [{ item_type_id: 21096, flag: 27 }] : [] },
    [{ character_id: 7, corporation_id: 70, ship_type_id: 11393 }], { solar_system_id: 30000300 }));
  const r = OI.analyze('character', A, STATS, list, NOW, ships, 0);
  const asked = [];
  const c = { zk: (u) => {
    asked.push(u);
    const m = /\/api\/losses\/characterID\/(\d+)\/$/.exec(u);
    return Promise.resolve(m ? list.filter((k) => k.victim.character_id === +m[1]) : list);
  } };
  const got = await OI.companions(c, r, list);
  const comp = asked.filter((u) => /\/api\/characterID\/\d+\/$/.test(u)), loss = asked.filter((u) => /\/api\/losses\/characterID\/\d+\/$/.test(u));
  assert.ok(comp.length >= 1 && comp.length <= 4, 'at most 4 companion pages');
  assert.strictEqual(loss.length, Math.min(comp.length, 2) + 1, 'the loss pages of the pilot and of the first two companions');
  assert.ok(loss[0].endsWith('/characterID/' + A + '/') && loss.slice(1).every((u, i) => comp[i].replace('/api/', '/api/losses/') === u));
  assert.strictEqual(comp.length + loss.length, asked.length);
  assert.strictEqual(got.all.length, list.length * (comp.length + 1));
  assert.strictEqual(got.losses.length, 14, '7 losses each');
  const all = got.all;
  OI.estimate(MB, r, all, list, { group: ships.group, names: {}, lossOnly: got.losses });
  assert.strictEqual(r.mbx.pages, asked.length);
  assert.ok(r.mbx.player, 'a high group');
  assert.deepStrictEqual(j(r.mbx.player.chars).sort(), [A, B, C2].sort());
  assert.ok(r.mbx.player.proofKm > 0 && r.mbx.player.proven === 3);
  assert.deepStrictEqual(j(r.fight.roles.map((x) => x.role)), ['cyno'], 'a fitted cyno on a loss');
  assert.strictEqual(r.fight.losses, 7, 'the pilot\'s loss page counted once with the kills page');
  const t = (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : '');
  const cx = { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '', coalOf: (id) => id === 100 ? { key: 'imperium', name: 'Imperium', color: '#e3b341' } : null };
  const html = OI.render(r, cx);
  assert.ok(html.includes('opi-s-alts') && html.includes('opi-s-fight'));
  const head = html.slice(0, html.indexOf('</header>'));
  assert.ok(head.includes('opi.altHead') && head.includes('/character/' + B + '/') && head.includes('/character/' + C2 + '/'), 'the likely alts named at the top');
  assert.ok(!head.includes('opi.altMore'), 'two alts fit');
  assert.ok(html.includes('opi.alts(3)') && html.includes('opi.altsProven(3)') && html.includes('opi.est'));
  assert.ok(html.includes('opi.fr.cyno(opi.fr.normal,1)') && html.includes('opi.fact'));
  assert.ok(html.includes('opi.coal(Imperium)') && html.includes('--coal:#e3b341'), 'coalition from the map');
  // two old, unrelated characters who always fly together look the same as a 2-box: not shown
  const X = 91000001, Y = 95000002, duo = [];
  for (let d = 0; d < 4; d++) for (let e = 0; e < 2; e++) duo.push(km(700 + d * 2 + e, new Date(Date.UTC(2026, 10, 1 + d, 19, e * 20)).toISOString(), { character_id: 9500 + d * 2 + e, corporation_id: 90, ship_type_id: 11393 },
    [X, Y].map((c) => ({ character_id: c, corporation_id: c === X ? 11 : 12, ship_type_id: 11393, damage_done: 1000 }))));
  const r2 = OI.analyze('character', X, STATS, duo, NOW, ships, 0);
  OI.estimate(MB, r2, duo, duo, { group: ships.group, names: {} });
  assert.strictEqual(r2.mbx.player, null);
  assert.ok(OI.render(r2, cx).includes('opi.alts0'));
  // a report saved before these sections existed still draws
  const old = OI.analyze('character', ME, STATS, KMS, NOW, ships, 0);
  assert.ok(!OI.render(old, cx).includes('opi-s-alts'));
  assert.ok(!OI.render(old, cx).includes('opi-risk'));
});

test('risk: the estimate from app/oprisk.js on the skill card, with its reliability and tested error; optional', () => {
  const ctx = { console };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/opintel.js'), ctx);
  const OI = ctx.WCOpIntel;
  assert.strictEqual(OI.risk(ME, KMS, [], STATS, { group: ships.group }), null, 'without the module the analysis goes on');
  vm.runInContext(read('app/oprisk.js'), ctx);
  // 12 small-fight kills and 2 losses in the last days
  const list = [];
  for (let i = 0; i < 14; i++) {
    const t = new Date(Date.UTC(2026, 11, 19 - (i % 5), 20, i)).toISOString(), lost = i >= 12;
    list.push(km(900 + i, t, lost ? { character_id: ME, ship_type_id: 11393 } : { character_id: 5000 + i, ship_type_id: 11393 },
      lost ? [{ character_id: 7, ship_type_id: 11393 }] : [{ character_id: ME, ship_type_id: 11393, damage_done: 100 }]));
  }
  const r = OI.analyze('character', ME, STATS, list, NOW, ships, 0);
  r.risk = OI.risk(ME, list, [], STATS, { group: ships.group });
  assert.ok(r.risk && r.risk.estimate);
  assert.deepStrictEqual([r.risk.sk, r.risk.sl, r.risk.n, r.risk.rel], [12, 2, 14, 'med']);
  const t = (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : '');
  const cx = { t, num: String, lang: () => 'en', ago: () => 'now', sysLink: () => '' };
  const html = OI.render(r, cx);
  assert.ok(r.risk.level >= 1 && r.risk.level <= 10 && r.risk.band === Math.ceil(r.risk.level / 2));
  assert.ok(html.includes('opi-risk opi-rb' + r.risk.band) && html.includes('opi-s-risk') && !html.includes('opi-s-skill'), 'the risk card replaces the skill card');
  assert.ok(html.includes('opi.risk(' + r.risk.level + ',opi.rb' + r.risk.band + ')') && html.includes('opi.rel(opi.rel.med)'));
  assert.strictEqual((html.match(/<i class="on"><\/i>/g) || []).length, r.risk.level, 'one lit step per level');
  const head = html.slice(0, html.indexOf('</header>'));
  assert.ok(head.includes('opi-grade opi-rb' + r.risk.band) && head.includes('<b>' + r.risk.level + '<small>/10</small></b>') && !head.includes('opi.tier'), 'the header shows the risk level, not the old grade');
  assert.ok(html.includes('opi.evid') && html.includes('opi-ev opi-ev2') && !/<span class="num">\d+\/\d+<\/span>/.test(html), 'the record stays, without the old points');
  assert.ok(html.includes('opi.riskP(' + Math.round(r.risk.p * 100) + '%,' + (100 - Math.round(r.risk.p * 100)) + '%)'), 'chance to win and to lose');
  assert.ok(html.includes('opi.riskRec(12,2)') && html.includes('opi.riskNote(' + Math.round(r.risk.err * 100) + ')'));
  assert.ok(html.indexOf('opi-risk') < html.indexOf('opi-ev'), 'above the record');
  const noRisk = OI.analyze('character', ME, STATS, list, NOW, ships, 0), plain = OI.render(noRisk, cx);
  assert.ok(plain.includes('opi-s-skill') && plain.includes('opi.tier') && !plain.includes('opi-s-risk'), 'without an estimate the old grade stays');
  assert.ok(!html.includes('opi.hoursFew'), '14 killmails read');
  const few = OI.analyze('character', ME, STATS, list.slice(0, 5), NOW, ships, 0);
  assert.ok(OI.render(few, cx).includes('opi.hoursFew(5)'), 'peak hours from under 10 killmails carry a caution');
});

