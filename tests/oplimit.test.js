// the opponent analysis as a panel: three targets a day and today's reports, no limit for the owner's alliance
// (WCSSO.member), pages zKillboard did not hand over, and ship names in a report opened again
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');

const TX = require('../app/i18n.js'), tick = (ms) => new Promise((ok) => setTimeout(ok, ms || 0));
const t = (k, ...a) => String((TX[k] || [k, k])[1]).replace(/\{(\d)\}/g, (_, n) => (a[+n] == null ? '' : a[+n]));
const DAY = 864e5, WHO = { id: 900, name: 'Reader' }, A = 1001, B = 2002;
const box = {}; box.window = box; vm.runInNewContext(read('data/ships.js'), box);
const SHIPS = box.WC_SHIPS, HULL = 33697;   // a Prospect
const at = (d, s) => new Date(Date.now() - d * DAY - 36e5 + (s || 0) * 1000).toISOString();
const km = (id, time, victim, att) => ({ killmail_id: id, killmail_time: time, solar_system_id: 30000142, victim, attackers: att.map((c) => ({ character_id: c, corporation_id: c, ship_type_id: HULL, damage_done: 5 })), zkb: { totalValue: 1e8 } });
const lost = (c) => ({ character_id: c, corporation_id: c, ship_type_id: HULL });
// A and B fly together on ten days and die together on eight, in other corporations and with unlike names
const kills = Array.from({ length: 10 }, (_, i) => km(100 + i, at(i + 1), lost(50 + i), [A, B, 60 + i]));
const losses = (c, n) => Array.from({ length: 8 }, (_, i) => km(n + i, at(i + 1, 600 + n / 100), lost(c), [70 + i]));
const PAGES = { [`characterID/${A}/`]: kills, [`characterID/${B}/`]: kills, [`losses/characterID/${A}/`]: losses(A, 300), [`losses/characterID/${B}/`]: losses(B, 400) };

function panel(o) {
  const ctx = { console, setTimeout, clearTimeout, URL, document: { activeElement: null } }, asked = [], on = {}, store = o.store || {}, input = { value: '' };
  ctx.globalThis = ctx.self = ctx.window = ctx;
  vm.createContext(ctx);
  ['app/oprisk.js', 'app/opmbx.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  if (o.ships !== false) ctx.WC_SHIPS = SHIPS;
  Object.assign(ctx, o.also);
  const el = { innerHTML: '', querySelector: (s) => (s === '#opiQ' ? input : null), querySelectorAll: () => [], addEventListener: (k, f) => { (on[k] = on[k] || []).push(f); } };
  const c = Object.assign({ t, num: String, lang: () => 'en', ago: () => 'now', when: String, sysLink: () => 'x', sso: { current: () => WHO },
    load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); },
    loadShips: () => tick(5).then(() => { ctx.WC_SHIPS = SHIPS; }), esiPost: (_p, ids) => Promise.resolve(ids.map((id) => ({ id, name: 'Pilot ' + id }))), portrait: () => Promise.resolve(null),
    zk: (u) => { const p = u.replace('https://zkillboard.com/api/', ''); asked.push(p); if (o.refuse && o.refuse(p)) return Promise.reject(new Error('HTTP 429')); return Promise.resolve(/^stats/.test(p) ? { info: { name: 'Pilot ' + /\d+/.exec(p)[0] } } : PAGES[p] || []); } }, o.c);
  ctx.WCOpIntel.mount(el, c, o.box);
  const press = (sel, data) => on.click.forEach((f) => f({ target: { closest: (s) => (s === sel ? { dataset: data || {} } : null) } }));
  return { O: ctx.WCOpIntel, el, asked, store, press, input, go: (id) => ctx.WCOpIntel.open({ kind: 'character', id, name: 'Pilot ' + id }) };
}

test('three pilots a day; their reports stay for the day, and looking at them again reads and counts nothing', async () => {
  const p = panel({});
  assert.match(p.el.innerHTML, /left today: targets 3, local lists 3</);
  await p.go(3004); assert.match(p.el.innerHTML, /left today: targets 2, local lists 3</);
  await p.go(A); assert.match(p.el.innerHTML, /left today: targets 1, local lists 3</);
  await p.go(B); assert.match(p.el.innerHTML, /left today: targets 0, local lists 3 · resets in \d+/);
  const n = p.asked.length;
  assert.strictEqual(await p.go(3003), null); assert.strictEqual(p.asked.length, n, 'nothing is asked for a fourth pilot');
  assert.match(p.el.innerHTML, new RegExp(`data-opi-old="character${A}"`)); p.press('[data-opi-old]', { opiOld: 'character' + A }); await tick();
  assert.match(p.el.innerHTML, new RegExp(`data-opi-old="character${B}"`), 'the other one is offered now');
  p.input.value = 'pilot ' + B; p.press('#opiGo'); await tick(); assert.match(p.el.innerHTML, new RegExp(`data-opi-old="character${A}"`), 'typed again: the saved one');
  assert.strictEqual(p.asked.length, n);
  const again = panel({ store: p.store }); await tick(10); assert.match(again.el.innerHTML, /opi-rep/); assert.strictEqual(again.asked.length, 0, 'after a reload too');
  const other = panel({ store: p.store, c: { sso: { current: () => ({ id: 901, name: 'Other' }) } } }); await tick(10); assert.ok(!/opi-rep|data-opi-old/.test(other.el.innerHTML), 'not to another character');
});

test('members of the alliance are not counted', async () => {
  let home = false; const subs = [], p = panel({ c: { sso: { current: () => WHO, member: () => home, onMember: (f) => subs.push(f) } } });
  await p.go(A); await p.go(B); await p.go(3003); assert.match(p.el.innerHTML, /left today: targets 0, local lists 3 · resets in \d+/);
  home = true; subs.forEach((f) => f()); assert.match(p.el.innerHTML, /no daily limit for United Cats/);
  assert.ok(await p.go(3004)); assert.strictEqual(JSON.parse(p.store.opiUsed)[900].l.length, 3);
});

test('an alt whose losses zKillboard did not hand over is said to be unchecked, never "none"; reading on is free and finds it', async () => {
  let down = true; const p = panel({ refuse: (u) => down && u === `losses/characterID/${B}/` });
  await p.go(A);
  assert.match(p.el.innerHTML, /did not hand over 1 pages/); assert.match(p.el.innerHTML, /alts could not be checked/); assert.ok(!p.el.innerHTML.includes(t('opi.altsC0')));
  assert.match(p.el.innerHTML, /left today: targets 2, local lists 3</);
  down = false; p.press('[data-opi-more]'); for (let i = 0; i < 50 && /opi-miss/.test(p.el.innerHTML); i++) await tick(5);
  assert.ok(!/opi-miss|could not be checked/.test(p.el.innerHTML)); assert.match(p.el.innerHTML, /opi-alv-high/); assert.match(p.el.innerHTML, /left today: targets 2, local lists 3</);
  const clean = panel({}); await clean.go(3003); assert.ok(!/opi-miss/.test(clean.el.innerHTML)); assert.ok(clean.el.innerHTML.includes(t('opi.altsC0')), 'everything read and nobody found: said so');
});

test('the losses of the closest companions are asked for before the pages of the companions', async () => {
  const p = panel({}); await p.go(A);
  const i = (u) => p.asked.indexOf(u); assert.ok(i(`losses/characterID/${B}/`) > 0 && i(`losses/characterID/${B}/`) < i(`characterID/${B}/`), p.asked.join(' '));
});

test('a report opened again after a reload names its ships', async () => {
  const p = panel({}); await p.go(A); assert.match(p.el.innerHTML, /Prospect/);
  const q = panel({ store: p.store, ships: false }); await tick(30);
  assert.match(q.el.innerHTML, /Prospect/); assert.ok(!q.el.innerHTML.includes('#' + HULL), 'no type number');
});

test('membership comes from the public affiliation of the current character, and an unanswered question means no', async () => {
  const make = (answer) => {
    const m = new Map([['wcmap:sso', JSON.stringify({ cur: 51, chars: [{ id: 51, name: 'P', rt: 'x' }], extra: [] })]]), asked = [];
    const st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
    const ctx = { addEventListener() {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: st, URLSearchParams, setTimeout, clearTimeout, AbortController,
      fetch: async (u, o) => { asked.push([u, o.body]); return answer(); } };
    ctx.window = ctx; vm.runInNewContext(read('app/sso.js'), ctx); return { S: ctx.WCSSO, asked };
  };
  const ok = (ally) => () => ({ ok: true, json: async () => [{ character_id: 51, corporation_id: 1, alliance_id: ally }] });
  const run = async (a) => { const x = make(a); let n = 0; x.S.onMember(() => n++); const first = x.S.member(); await tick(5); return { first, now: x.S.member(), told: n, asked: x.asked }; };
  const cat = await run(ok(99012067)); assert.deepStrictEqual([cat.first, cat.now, cat.told, cat.asked.length], [false, true, 1, 1]);
  assert.match(cat.asked[0][0], /^https:\/\/esi\.evetech\.net\/characters\/affiliation\?/); assert.strictEqual(cat.asked[0][1], '[51]');
  assert.deepStrictEqual([(await run(ok(99000001))).now, (await run(ok(undefined))).now, (await run(() => { throw new Error('offline'); })).now, (await run(() => ({ ok: false, status: 502 }))).now], [false, false, false, false]);
});

// ---- one box for a name and for a whole local (5.1.0) ----
const util = require('../app/util.js');
test('the box tells a name, a local list and a d-scan apart', () => {
  const ask = util.askKind, scan = '33697\tMy ship\tProspect\t12 km\n587\tOther\tRifter\t1,204 km\n';
  assert.deepStrictEqual(ask('Pilot One').kind, 'one');
  assert.deepStrictEqual(ask('Pilot One\nPilot Two\n'), { kind: 'list', names: ['Pilot One', 'Pilot Two'] });
  assert.strictEqual(ask(scan).kind, 'scan');
});

test('a pasted local goes to the analysis of the whole list, a d-scan to its reader, and nothing is asked without a login', async () => {
  const seen = [], scans = [], made = { set: (r) => seen.push(['set', r.people.length]), run: () => { seen.push(['run']); return Promise.resolve(); }, mount() {}, render() {}, state: () => null };
  const people = [{ id: 1, name: 'Pilot One' }, { id: 2, name: 'Pilot Two' }];
  let who = null;
  const p = panel({ box: {}, c: { asked: util.askKind, scan: (s) => scans.push(s), sso: { current: () => who }, loadScript: () => Promise.reject(new Error('not needed')) },
    also: { WCOpLocal: { view: () => made, gate: () => ({ left: 2 }) }, WCLocalIntel: { lookup: (_n, names) => { seen.push(['lookup', names]); return Promise.resolve({ people }); } } } });
  p.input.value = 'Pilot One\nPilot Two'; p.press('#opiGo'); await tick(5);
  assert.deepStrictEqual(seen, [], 'no login: not even the names are looked up'); assert.match(p.el.innerHTML, /opi-err" role="status">Log in with EVE/);
  who = WHO; p.press('#opiGo'); await tick(5);
  assert.deepStrictEqual(seen, [['lookup', ['Pilot One', 'Pilot Two']], ['set', 2], ['run']]);
  p.input.value = '33697\tMy ship\tProspect\t12 km\n587\tOther\tRifter\t1,204 km'; p.press('#opiGo'); await tick(5);
  assert.strictEqual(scans.length, 1); assert.strictEqual(seen.length, 3); assert.strictEqual(p.asked.length, 0);
  await p.O.local({ people }); assert.deepStrictEqual(seen.slice(3), [['set', 2], ['run']], 'a list the reader has looked up is not looked up again');
});

test('zKillboard not answering: the message says when to try again, not "timeout"', async () => {
  const held = (why) => () => { const e = new Error('timeout'); e.until = Date.now() + 150000; e.why = why; return Promise.reject(e); };
  const a = panel({ c: { zk: held('busy') } }); await a.go(A);
  assert.match(a.el.innerHTML, /isn’t answering right now\. Try again in about 3 min\. Today’s analysis was not used\./); assert.ok(!/timeout/.test(a.el.innerHTML)); assert.strictEqual(a.store.opiUsed, undefined);
  const b = panel({ c: { zk: held('limit') } }); await b.go(A); assert.match(b.el.innerHTML, /paused us for asking too often\. Try again in 3 min/);
});
