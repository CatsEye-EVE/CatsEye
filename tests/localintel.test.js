// local lists on the D-scan page (app/localintel.js; owner, 2026-12-21: local runs in the dedicated window, not only d-scans)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../app/localintel.js');
const T = require('../app/i18n.js');
const { read } = require('./helpers');

const reply = (d, status) => Promise.resolve({ ok: !status || status < 400, status: status || 200, json: () => Promise.resolve(d) });
const t = (k, ...a) => String(T[k] ? T[k][1] : k).replace(/\{(\d)\}/g, (_, n) => (a[n] == null ? '' : a[n]));
const NAMES = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 98000001: 'Alpha Corp', 98000002: 'Beta <b>Corp</b>', 900: 'Big Alliance' };
function net(over) {
  const asked = [];
  return { asked, fetch: (u, o) => {
    asked.push(u);
    const r = over && over(u, o); if (r) return r;
    if (/universe\/ids/.test(u)) return reply({ characters: JSON.parse(o.body).map((n) => [1, 2, 3, 4].find((i) => NAMES[i] === n)).filter(Boolean).map((id) => ({ id, name: NAMES[id] })) });
    if (/affiliation/.test(u)) return reply([{ character_id: 1, corporation_id: 98000001, alliance_id: 900 }, { character_id: 2, corporation_id: 98000001, alliance_id: 900 }, { character_id: 3, corporation_id: 98000002 }, { character_id: 4, corporation_id: 1000002 }]);
    if (/universe\/names/.test(u)) return reply(JSON.parse(o.body).filter((i) => NAMES[i]).map((id) => ({ id, name: NAMES[id] })));
    if (/stats\/(alliance|corporation)ID/.test(u)) return reply({ topLists: [{ type: 'solarSystem', values: [{ solarSystemID: 30002537, solarSystemName: 'Amamake' }, { solarSystemID: 30004600, solarSystemName: 'C-N4OD' }] }] });
    if (/stats\/characterID\/1\//.test(u)) return reply({ groups: { 902: { shipsDestroyed: 3 } }, topAllTime: [{ type: 'ship', data: [{ shipTypeID: 587 }] }] });
    if (/stats\/characterID\/2\//.test(u)) return reply({ topLists: [{ type: 'shipType', values: [{ shipTypeID: 77283 }] }] });
    if (/kills\/characterID/.test(u)) return reply([{ killmail_id: 11 }, { killmail_id: 12 }]);
    return reply({ error: 'none' }, 404);
  } };
}
// just enough of an element for the view
function box() {
  const el = { innerHTML: '', on: null, addEventListener: (_, f) => { el.on = f; }, querySelectorAll: () => [], press: () => el.on({ target: { closest: (s) => (s === '[data-lc-risk]' ? {} : null) } }) };
  return el;
}
const wait = (f, ms) => new Promise((ok, no) => { const end = Date.now() + (ms || 9000); (function go() { if (f()) ok(); else if (Date.now() > end) no(new Error('timeout')); else setTimeout(go, 10); })(); });
const api = (lang) => ({ t, num: String, lang: () => lang || 'en', nameLang: () => '', when: () => '12/20 18:05', ago: () => '3 h ago', loadScript: (f) => {
  if (f !== 'data/map.js') return Promise.reject(new Error('no table'));
  globalThis.WC_MAP = { s: [[30002537, '아마마케', 'Amamake', 59.6, -12.3, -13.1, 4.6, 0.6, 0.4, 336, 20, 'Amamake', 'アマメイク', 'Amamake', 'Amamake', 'Amamake']] };
  return Promise.resolve();
} });

test('names to groups: alliances first, corporations without one, NPC corporations together', async () => {
  const r = await L.lookup(net(), ['One', 'Two', 'Three', 'Four', 'Nobody Here']);
  assert.deepStrictEqual([r.asked, r.found, r.allies, r.corps], [5, 4, 1, 3]);
  assert.deepStrictEqual(r.groups.map((g) => [g.kind, g.id, g.chars.length]).sort(), [['alliance', 900, 2], ['corporation', 98000002, 1], ['npc', 0, 1]]);
  assert.strictEqual(r.groups[0].id, 900, 'the largest first');
});

test('one retry after a server error, none after a refusal; group names are optional', async () => {
  let n = 0;
  const again = net((u) => (/universe\/ids/.test(u) && !n++ ? reply({}, 503) : null));
  assert.strictEqual((await L.lookup(again, ['One'])).found, 1);
  await assert.rejects(L.lookup(net((u) => (/universe\/ids/.test(u) ? reply({}, 420) : null)), ['One']), /ESI 420/);
  let fails = 1;   // a request that fails once
  assert.strictEqual((await L.lookup(net((u) => (/universe\/names/.test(u) && fails-- > 0 ? Promise.reject(new TypeError('Failed to fetch')) : null)), ['One'])).nameOf[900], 'Big Alliance');
  // one id ESI does not know: the other groups keep their names
  const part = await L.lookup(net((u, o) => (/universe\/names/.test(u) && JSON.parse(o.body).includes(98000002) ? reply({}, 404) : null)), ['One', 'Two', 'Three', 'Four']);
  assert.strictEqual(part.nameOf[900], 'Big Alliance');
  assert.strictEqual(part.nameOf[98000002], undefined);
  const bare = await L.lookup(net((u) => (/universe\/names/.test(u) ? reply({}, 404) : null)), ['One']);
  assert.strictEqual(bare.groups[0].name, '900');
});

test('zKillboard is asked one at a time, a missing record does not stop it, a refusal does', async () => {
  let now = 0, most = 0; const seen = [];
  const q = L.zkQueue((u) => { seen.push(u); most = Math.max(most, ++now); return new Promise((ok) => setTimeout(() => { now--; ok({ ok: !/bad|none/.test(u), status: /bad/.test(u) ? 429 : /none/.test(u) ? 404 : 200, json: () => u.length }); }, 5)); }, 1);
  const r = await Promise.allSettled([q('a/'), q('none/'), q('b/'), q('a/'), q('bad/'), q('c/')]);
  assert.deepStrictEqual(r.map((x) => x.status), ['fulfilled', 'rejected', 'fulfilled', 'fulfilled', 'rejected', 'rejected']);
  assert.strictEqual(most, 1);
  assert.strictEqual(seen.length, 4, 'the same page once, and nothing after the refusal');
});

test('a dropped connection or a server error is tried once more; twice in a row stops the queue', async () => {
  const q = (answers) => { const seen = []; return [seen, L.zkQueue((u) => { seen.push(u); const a = answers.shift(); return a === 'drop' ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve({ ok: a < 400, status: a, json: () => 'x' }); }, 1)]; };
  let [seen, ask] = q(['drop', 200, 502, 200]);
  assert.deepStrictEqual([await ask('a/'), await ask('b/'), seen.length], ['x', 'x', 4]);
  [seen, ask] = q(['drop', 'drop', 200]);
  await assert.rejects(ask('a/'), /Failed to fetch/); await assert.rejects(ask('b/'), /waiting/); assert.strictEqual(seen.length, 2);
});

test('the page is told who is in a list once it is looked up, and offers the analysis of each group', async () => {
  const got = [], a = Object.assign(api('en'), { localDone: (r) => got.push(r) }), v = L.view(a, net(), 'https://catseye-eve.github.io/CatsEye/'), el = box();
  v.mount(el); v.run(['One', 'Two'], 0); await wait(() => got.some(Boolean));
  assert.strictEqual(got[0], null, 'the last list is dropped while a new one is read');
  const r = got.filter(Boolean)[0]; assert.strictEqual(r.people.length, 2); assert.ok(r.people.every((p) => p.id && p.name && p.corp && 'ally' in p));
  assert.ok(!/data-opi=/.test(el.innerHTML), 'not before the analysis is there');
  a.analyse = () => {}; v.render(); assert.match(el.innerHTML, /data-opi="alliance:\d+"/);
  v.clear(); assert.strictEqual(got[got.length - 1], null);
});

test('the page shows the list itself: groups, where they kill, the pilot check, all without the full app', async () => {
  const v = L.view(api('ja'), net(), 'https://catseye-eve.github.io/CatsEye/'), el = box();
  v.mount(el); v.run(['One', 'Two', 'Three', 'Four', 'Nobody Here'], 1797745260000);
  assert.ok(v.busy());
  await wait(() => /アマメイク/.test(el.innerHTML));
  assert.ok(!v.busy() && el.innerHTML.includes('Big Alliance') && el.innerHTML.includes('Beta &lt;b&gt;Corp') && el.innerHTML.includes('4 characters'));
  assert.ok(el.innerHTML.includes('12/20 18:05'), 'a shared list says when it was made');
  assert.ok(el.innerHTML.includes('C-N4OD') && el.innerHTML.includes('/CatsEye/#sys=30002537'), 'a system opens on the map');
  el.press();
  await wait(() => /4 checked · 1 found/.test(el.innerHTML), 20000);
  assert.ok(el.innerHTML.includes('Jump freighters killed: 3') && el.innerHTML.includes('zkillboard.com/kill/12/'));
  v.clear();
  assert.strictEqual(el.innerHTML, '');
});

test('what groups and pilots mostly do stands beside them once the list is there; a click on the rest reads on', async () => {
  const n = net((u) => (/stats\/allianceID\/900/.test(u) ? reply({ recentLabels: { pvp: { shipsDestroyed: 90, shipsLost: 4 }, 'loc:w-space': { shipsDestroyed: 80 } }, topLists: [{ type: 'solarSystem', values: [{ solarSystemID: 31000005, solarSystemName: 'Thera' }] }] }) : null));
  const v = L.view(Object.assign(api('en'), { loadScript: (f) => { if (f === 'app/localact.js') { globalThis.WCLocalAct = require('../app/localact.js'); return Promise.resolve(); } return Promise.reject(new Error('no table')); }, mine: () => ['Three'] }), n, 'https://catseye-eve.github.io/CatsEye/'), el = box();
  try {
    v.mount(el); v.run(['One', 'Two', 'Three', 'Four'], 0);
    await wait(() => /3 of 3 checked/.test(el.innerHTML), 15000);
    assert.match(el.innerHTML, /Mostly wormholes[\s\S]*Thera/);
    assert.ok(/Leaves out 1 /.test(el.innerHTML) && !n.asked.some((u) => /characterID\/3\//.test(u)), 'the user\'s own character is not looked up');
    assert.strictEqual(n.asked.filter((u) => /allianceID\/900/.test(u)).length, 1, 'systems and activity from one answer');
    v.clear(); assert.strictEqual(el.innerHTML, '');
  } finally { delete globalThis.WCLocalAct; }
});

test('recent Lancer kills count in both local checks, a zero row does not', () => {
  const src = read('app/map.js');
  const risk = require('node:vm').runInNewContext(src.slice(src.indexOf('  function riskOf(d)'), src.indexOf('  function riskRun()')) + 'riskOf',
    { window: { WC_SHIPS: { g: [[4594]] } }, shipN: { 77283: ['Bane', 0] } });
  for (const kills of [12, 0]) {
    const d = { recentShips: [{ shipTypeID: 77283, kills }] };
    assert.strictEqual(L.riskOf(d, () => 4594).lz, kills > 0);
    assert.strictEqual(risk(d).lz, kills > 0);
  }
});

test('a Lancer among the ships they kill with, or one lost', () => {
  const g = (ty) => (ty === 77283 ? 4594 : 25);
  assert.deepStrictEqual(L.riskOf({ topLists: [{ values: [{ shipTypeID: 77283 }] }] }, g), { lz: true, jf: 0 });
  assert.deepStrictEqual(L.riskOf({ groups: { 4594: { shipsLost: 1 }, 902: { shipsDestroyed: 2 } } }, g), { lz: true, jf: 2 });
  assert.deepStrictEqual(L.riskOf({}, g), { lz: false, jf: 0 });
});

test('every text of the module is in the site\'s seven languages', () => {
  const keys = [...read('app/localintel.js').matchAll(/\bt\('([a-zA-Z.]+)'/g)].map((m) => m[1]);
  assert.ok(keys.length > 12);
  keys.forEach((k) => assert.ok(T[k] && T[k].length === 7 && T[k].every(Boolean), k));
});
