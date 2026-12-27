// what players report about a pilot (app/optell.js): the look at the public records behind each entry, and the form under the
// report, sent to the store's own code. Made-up pilots throughout
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const { read } = require('./helpers');
const { sqlite, setup } = require('./reports-setup');
const M = require('../app/opmbx.js'), CB = require('../app/opcombat.js'), X = require('../app/optell.js'), TX = require('../app/i18n.js');

const DAY = 864e5, T0 = Date.UTC(2026, 11, 20, 18), ME = 2100000001, ALT = 2100000900, FOE = 2100005000, HULL = 587, TITAN = 11567;
const who = (c, ship, dmg) => ({ character_id: c, corporation_id: 98000000 + c % 1000, ship_type_id: ship || HULL, damage_done: dmg == null ? 100 : dmg });
const km = (id, ms, sys, victim, attackers) => ({ killmail_id: id, killmail_time: new Date(ms).toISOString(), solar_system_id: sys, victim, attackers });
const group = (t) => ({ [TITAN]: 30, 11987: 832, 45534: 1972 }[t] || 25);

test('the records: days they fight each other, and two places at once', () => {
  const l = [km(1, T0, 1, who(ME), [who(FOE)]), km(2, T0 + 6e4, 1, who(FOE), [who(ME)]), km(3, T0 + 2 * DAY, 1, who(FOE), [who(ME), who(ALT)]), km(4, T0, 1, who(9), [who(ME), who(FOE)])];
  assert.equal(X.foeDays(l, ME, FOE), 2, 'two killmails of one evening are one day'); assert.equal(X.foeDays(l, ME, ALT), 0);
  const A = [km(5, T0, 1, who(9), [who(ME)]), km(6, T0 + DAY, 1, who(9), [who(ME)]), km(7, T0 + 2 * DAY, 1, who(9), [who(ME, HULL, 0)])], B = [km(8, T0 + 6e4, 2, who(8), [who(ALT)]), km(9, T0 + DAY + 6e4, 1, who(8), [who(ALT)]), km(10, T0 + 2 * DAY, 2, who(8), [who(ALT)])];
  assert.equal(X.splits(A, B, ME, ALT), 1, 'the same system, or no damage, is no split');
});

test('an alt that never fights beside the main is still seen by birthday, corporations, bio and name', () => {
  const at = T0 / 1000, own = { [ME]: { born: at, joins: [[98000001, at + 1e6], [98000002, at + 9e6]] }, [ALT]: { born: at + 300, joins: [[98000001, at + 1e6 + 40], [98000002, at + 9e6 + 60]] }, [FOE]: { born: at + 5e7, joins: [[98000009, at + 6e7]] } }, names = { [ME]: 'Harrow Vex', [ALT]: 'Harrow Vex II', [FOE]: 'Someone Else' };
  const a = X.altLook(M, ME, ALT, [], [], own, names, group); assert.deepEqual(a.s, ['made', 'joins', 'name']); assert.equal(a.lv, ''); assert.equal(a.foe, 0);
  assert.deepEqual(X.altLook(M, ME, FOE, [], [], own, names, group).s, []);
  // what the report found from many more killmails is not lost
  const b = X.altLook(M, ME, FOE, [], [], own, names, group, { level: 'high', why: ['died', 'via'], days: 12, shared: 40 }); assert.deepEqual([b.lv, b.d, b.n, b.s], ['high', 12, 40, ['died', 'via']]);
  assert.deepEqual(X.ownSigns(M, ME, ALT, { said: [{ id: ALT, as: 'alt' }] }, {}, 'A', 'B'), ['said']);
  // neighbours in one corporation who joined on one day: a small sign; in the same minutes: made together
  const n = (d) => X.ownSigns(M, ME, ME + 9, { joins: [[98000001, at]] }, { joins: [[98000001, at + d]] }, 'A', 'B'); assert.deepEqual(n(3600), ['day']); assert.deepEqual(n(30), ['join', 'made']);
});

test('marks: Monitor, capitals of any year, a channel in the bio, logi in fleets', () => {
  const crowd = Array.from({ length: 12 }, (_, i) => who(7000 + i)), fleet = [1, 2, 3, 4].map((d) => km(20 + d, T0 - d * DAY, 1, who(9), crowd.concat(who(ME, 11987)))).concat(km(30, T0, 1, who(9), [who(ME, 11987)]));
  const o = X.markLook(CB, ME, fleet, [km(40, T0, 1, who(9), [who(ME, 45534)]), km(41, T0, 1, who(ME, 45534), crowd)], { groups: { 30: { shipsLost: 1 }, 25: { shipsLost: 50 } } }, { media: 1 }, [], group);
  assert.deepEqual([o.fl, o.lg, o.kl, o.lo, o.cp, o.bio], [4, 4, 1, 1, 1, 1]);
  const old = globalThis.WCRisk; globalThis.WCRisk = require('../app/oprisk.js');
  try { assert.equal(X.markLook(CB, ME, [1, 2].map((d) => km(50 + d, T0 - d * DAY, 1, who(9), crowd.concat(who(ME, 634)))), [], null, null, [], group).lg, 2, 'an Exequror is logistics too'); } finally { if (old) globalThis.WCRisk = old; else delete globalThis.WCRisk; }
  assert.deepEqual(X.markOf('lc', o), { fl: 4, a: 5, lg: 4 }); assert.deepEqual(X.markOf('fc', o), { fl: 4, a: 5, kl: 1, lo: 1 }); assert.deepEqual(X.markOf('media', o), { fl: 4, a: 5, bio: 1 }); assert.deepEqual(X.markOf('cap', o), { fl: 4, a: 5, cp: 1 });
  assert.deepEqual(X.markOf('fc', X.markLook(CB, ME, [], [], null, null, ['fc', 'tube'], group)), { fl: 0, a: 0, known: 1 }); assert.deepEqual(X.markOf('media', X.markLook(CB, ME, [], [], null, null, ['fc', 'tube'], group)), { fl: 0, a: 0, known: 1 });
});

test('names from the box: one a line or with commas, each once, no tags of the game', () => {
  assert.deepEqual(X.names(' Harrow Vex \n\nharrow vex, Other One;<url=showinfo:1373//1>Third  Pilot</url>'), ['Harrow Vex', 'Other One', 'Third Pilot']);
});

const t = (k, ...a) => String((TX[k] || [k, k])[1]).replace(/\{(\d)\}/g, (_, n) => (a[+n] == null ? '' : a[+n]));
async function form(over = {}) {
  const store = await setup(Date.now()), ctx = { console, setTimeout, clearTimeout, URL, sessionStorage: { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; }, removeItem(k) { delete this.d[k]; } } }, sent = [];
  ctx.globalThis = ctx.self = ctx.window = ctx; vm.createContext(ctx);
  ctx.fetch = async (u, o) => { if (over.old && /status$/.test(u)) return { ok: true, status: 200, json: async () => ({ open: true, day: 10 }) }; const path = u.replace('https://store.example', ''), r = await store.call(path, o.headers && o.headers.Authorization.slice(7), o.body); if (o.body) sent.push(JSON.parse(o.body)); return { ok: r.status === 200, status: r.status, json: async () => r.j }; };
  ['app/opmbx.js', 'app/opcombat.js', 'app/oprisk.js', 'app/opintel.js', 'app/opknown.js', 'app/optell.js'].forEach((f) => vm.runInContext(read(f), ctx));
  const T = ctx.WCTell, rep = { kind: 'character', id: ME, name: 'Harrow Vex', marks: ['capital'], names: {}, mbx: { alts: [] } }; T.store = 'https://store.example'; if (over.kept) ctx.sessionStorage.d['wcmap:opiTell'] = over.kept;
  let plain = over.plain === undefined ? { id: 95000001, name: 'Reader' } : over.plain, logins = 0;
  const sso = { plain: () => plain, proof: async () => store.token(plain.id), pass: { login: async () => { logins++; if (over.leaves) return new Promise(() => {}); plain = { id: 95000001, name: 'Reader' }; return { pass: true }; } } };
  const C = { t, sso, loadScript: async () => {}, esiPost: async (p, l) => ({ characters: l.filter((n) => /^harrow vex( ii)?$|^stranger$/i.test(n)).map((n) => ({ id: /ii$/i.test(n) ? ALT : /^str/i.test(n) ? FOE : ME, name: n })) }),
    esiGet: async (p) => (/corporationhistory/.test(p) ? [] : { birthday: '2026-01-0' + (p.includes(ALT) || p.includes(ME) ? 1 : 5) + 'T00:00:00Z', description: '' }), portrait: async () => null,
    zk: async (u) => (/stats/.test(u) ? { groups: {} } : u.includes(FOE) ? [1, 2, 3, 4].map((d) => km(50 + d, T0 - d * DAY, 1, who(FOE), [who(ME)])) : []) };
  T.init(C, { esc: (s) => String(s).replace(/</g, '&lt;'), face: () => '', link: (id, n) => n, rep: () => rep }, () => {});
  await new Promise((ok) => setTimeout(ok, 5)); T.html(rep);
  const press = (a) => T.click({ target: { closest: () => ({ dataset: { tell: a } }) } }), type = (s) => T.input({ target: { id: 'opiTellA', value: s } }), tick = (k, on = true) => T.input({ target: { dataset: { tellK: k }, checked: on } });
  return { T, C, rep, sent, store, press, type, tick, html: () => T.html(rep), logins: () => logins, ctx, set: (p) => { plain = p; } };
}

test('the form: closed at first, sends alts and marks with what the records say, and tells no verdict', { skip: !sqlite }, async () => {
  const f = await form(); assert.match(f.html(), /data-tell="open"/); assert.ok(!/textarea/.test(f.html()));
  f.press('open'); assert.match(f.html(), /Reporting as Reader/); assert.match(f.html(), /data-tell-k="lc"/); assert.ok(!/data-tell-k="cap"/.test(f.html()), 'a mark the report shows already is not asked for');
  await f.T.send(); assert.match(f.html(), /Write the name of an alt/);
  f.type('Nobody Here'); await f.T.send(); assert.match(f.html(), /Nobody Here: no character/); assert.match(f.html(), />Nobody Here<\/textarea>/, 'what was typed stays');
  f.type('Harrow Vex'); await f.T.send(); assert.match(f.html(), /cannot be their own alt/);
  f.type('Harrow Vex II\nStranger'); f.tick('fc'); f.tick('lc'); f.tick('lc', false); await f.T.send();
  assert.deepEqual(f.sent[0].items.map((x) => [x.kind, x.cand]), [['alt', ALT], ['alt', FOE], ['fc', undefined]]); assert.equal(f.sent[0].who, ME); assert.deepEqual(f.sent[0].items[0].ev.s, ['made', 'name']); assert.equal(f.sent[0].items[1].ev.foe, 4);
  const h = f.html(); assert.match(h, /Report received/); assert.match(h, /Harrow Vex II.*some signs.*made together · names made alike/); assert.match(h, /7 more today/);
  assert.match(h, /Stranger<\/span><span class="opi-tag ">nothing found in the public records/, 'nothing about the fights between the two'); assert.ok(!/fought|foe|trust|invalid|bad/i.test(h));
  assert.deepEqual(f.store.env.DB.db.prepare('SELECT state FROM entries ORDER BY id').all().map((x) => x.state), ['valid', 'bad', 'hold']);
  f.press('again'); assert.match(f.html(), /<textarea/); f.rep.id = FOE; assert.match(f.html(), /data-tell="open"/, 'another pilot, an empty form');
});

test('a login with other permissions is never used: one for the name alone comes first, and the form is there afterwards', { skip: !sqlite }, async () => {
  let f = await form({ plain: null }); f.press('open'); assert.match(f.html(), /Log in with EVE and send/); f.tick('lc'); await f.T.send(); assert.equal(f.logins(), 1); assert.match(f.html(), /Report received/, 'the desktop app goes on by itself');
  f = await form({ plain: null, leaves: true }); f.press('open'); f.type('Stranger'); f.tick('fc'); f.T.send(); const kept = f.ctx.sessionStorage.d['wcmap:opiTell']; assert.match(kept, /Stranger/);
  const g = await form({ kept }); assert.match(g.html(), />Stranger<\/textarea>/); assert.match(g.html(), /data-tell-k="fc" checked/); assert.ok(!g.ctx.sessionStorage.d['wcmap:opiTell']);
});

test('no form without a store, for a group, or while the store is closed', { skip: !sqlite }, async () => {
  const f = await form(); f.T.store = ''; assert.equal(f.html(), ''); f.T.store = 'https://store.example'; f.rep.kind = 'alliance'; assert.equal(f.html(), '');
  const g = await form(); g.press('open'); g.store.env.OPEN = '0'; g.tick('fc'); await g.T.send(); assert.match(g.html(), /closed at the moment/); assert.match(g.html(), /data-tell-k="fc" checked/);
});

test('the look at a role: days in the hull, kills of small groups, ships ever lost, and what is not known says so', () => {
  const crowd = Array.from({ length: 12 }, (_, i) => who(7000 + i)), kms = [1, 2, 3, 4].map((d) => km(60 + d, T0 - d * DAY, 1, who(9), [who(ME, 22456)])).concat(Array.from({ length: 10 }, (_, d) => km(70 + d, T0 - d * DAY, 1, who(9), crowd.slice(0, d < 9 ? 5 : 12).concat(who(ME)))));
  const g = (t) => ({ 22456: 541 }[t] || 25), o = X.markLook(CB, ME, kms, [], { groups: { 902: { shipsLost: 1 }, 28: { shipsLost: 3 } } }, null, [], g, { group: g, gate: (k) => k.killmail_id < 73 }, T0 / 1000 + 60);
  assert.deepEqual(X.markOf('dic', o), { fl: 1, a: 14, rd: 4, al: 10 }); assert.deepEqual(X.markOf('skirm', o), { fl: 1, a: 14, rd: 9, al: 14 }); assert.deepEqual(X.markOf('jf', o), { fl: 1, a: 14, ls: 1 }); assert.deepEqual(X.markOf('haul', o), { fl: 1, a: 14, ls: 4 });
  assert.deepEqual(X.markOf('camp', o), { fl: 1, a: 14, rd: 7, al: 14 }); assert.deepEqual(X.markOf('mine', o), { fl: 1, a: 14 }); assert.deepEqual(X.markOf('roll', o), { fl: 1, a: 14 }); assert.deepEqual(X.markOf('fc', o), { fl: 1, a: 14 });
  o.part = 1; assert.equal(X.markOf('mine', o).miss, 1, 'without the module table'); assert.equal(X.markOf('fc', o).miss, undefined);
});

test('the roles in the form: only what the store takes, five at most, and an estimate can still be confirmed', async () => {
  const f = await form(); f.press('open'); X.KINDS.forEach((k) => assert.equal(f.html().includes('data-tell-k="' + k + '"'), k !== 'cap', k)); assert.match(f.html(), /0 of 5 picked/);
  f.rep.marks = ['tackle', 'dic', 'super']; assert.ok(f.html().includes('data-tell-k="tackle"') && !f.html().includes('data-tell-k="dic"') && !f.html().includes('data-tell-k="cap"')); f.rep.marks = [];
  ['tackle', 'dic', 'haul', 'jf', 'roll'].forEach((k) => f.tick(k)); assert.match(f.html(), /5 of 5 picked/); assert.match(f.html(), /data-tell-k="fc" disabled/); assert.match(f.html(), /data-tell-k="roll" checked>/);
  const one = { target: { dataset: { tellK: 'fc' }, checked: true } }; f.T.input(one); assert.equal(one.target.checked, false, 'a sixth is not taken');
  await f.T.send(); assert.deepEqual(f.sent[0].items.map((x) => x.kind), ['tackle', 'dic', 'haul', 'jf', 'roll']); assert.match(f.html(), /Hole roller<\/b><\/span><span class="opi-tag ">killmails cannot tell/); assert.match(f.html(), /9/);
  // a store that still runs the version before: its four kinds, and nothing it would refuse
  const old = await form({ old: true }); old.press('open'); assert.deepEqual([...old.html().matchAll(/data-tell-k="(\w+)"/g)].map((m) => m[1]), ['fc', 'lc', 'media']);
});

test('every text of the form and of the owner\'s list exists', () => {
  const used = new Set([...read('app/optell.js').matchAll(/'(opt\.[A-Za-z.]+[A-Za-z])'/g)].map((m) => m[1]).concat(X.KINDS.map((k) => 'opt.k.' + k), ['lead', 'fight', 'move', 'other'].map((k) => 'opt.g.' + k))); used.delete('opt.g'); used.delete('opt.k');
  assert.deepEqual([...used].filter((k) => !TX[k]), []); assert.deepEqual(Object.keys(TX).filter((k) => /^opt\./.test(k) && !used.has(k)), []);
  const box = { window: null }; box.window = box; vm.runInNewContext(read('app/admin-reports.js'), box); const S = box.WCAdminReports.S, keys = (o) => Object.keys(o).flatMap((k) => (typeof o[k] === 'object' ? keys(o[k]).map((y) => k + '.' + y) : k)).sort();
  assert.deepEqual(keys(S.ko), keys(S.en)); assert.deepEqual(Object.keys(S.ko.k).sort(), ['alt'].concat(X.KINDS).sort(), 'the owner\'s list names every kind');
});

test('the token sent to the store is of a login that opens nothing else', async () => {
  const mk = (scp) => 'x.' + Buffer.from(JSON.stringify({ sub: 'CHARACTER:EVE:95000001', aud: ['ba0bf39e7e7245c2a1ebd19695489560', 'EVE Online'], iss: 'login.eveonline.com', exp: Date.now() / 1000 + 900, name: 'Reader', scp })).toString('base64url') + '.y';
  const start = (keep, scp) => {
    const st = { d: keep, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; }, removeItem(k) { delete this.d[k]; } }, W = { atob, btoa, TextDecoder, TextEncoder, URL, URLSearchParams, setTimeout, clearTimeout, setInterval() {}, crypto, addEventListener() {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: st, location: { href: 'https://catseye-eve.github.io/CatsEye/', search: '' } };
    W.window = W; W.fetch = async () => ({ ok: true, status: 200, json: async () => ({ access_token: mk(scp), refresh_token: 'r2', expires_in: 1199 }) }); vm.runInNewContext(read('app/sso.js'), W); return W.WCSSO;
  };
  const row = (scp) => JSON.stringify({ cur: 95000001, chars: [{ id: 95000001, name: 'Reader', rt: 'r', scp }], extra: [] });
  let S = start({ 'wcmap:sso': row(['publicData']) }, 'publicData'); assert.equal(S.plain().name, 'Reader'); assert.ok(await S.proof());
  S = start({ 'wcmap:sso': row(['esi-skills.read_skills.v1']) }, 'esi-skills.read_skills.v1'); assert.equal(S.plain(), null); await assert.rejects(S.proof(), /pass/);
  S = start({ 'wcmap:sso': row(['publicData']) }, ['publicData', 'esi-skills.read_skills.v1']); await assert.rejects(S.proof(), /pass/, 'more came back than was asked for');
  S = start({ 'wcmap:sso': row(['esi-skills.read_skills.v1']), 'wcmap:ssoRoom': JSON.stringify({ cur: 95000001, chars: [{ id: 95000001, name: 'Reader', rt: 'p' }] }) }, 'publicData'); assert.equal(S.plain().pass, true); assert.ok(await S.proof());
});

test('owner login still works when it expires during the second lookup', async () => {
  let me = { mine: 'owner', exp: Date.now() + 60000 }, button, login = 0;
  const calls = [], events = {}, settle = () => new Promise(resolve => setImmediate(resolve));
  const el = {
    isConnected: true, addEventListener(k, fn) { events[k] = fn; },
    set innerHTML(s) { button = { login: s.includes('data-rp="login"'), disabled: false }; },
    querySelectorAll: () => [button]
  };
  const box = { WCTell: {
    store: true,
    async ask(path) {
      calls.push(path);
      return { list: path === '/owner/due' ? [{ id: 1 }, { id: 2 }] : [], sum: [] };
    },
    async check(ctx, x) { if (x.id === 2) me = null; return {}; }
  } };
  vm.runInNewContext(read('app/admin-reports.js'), box);
  box.WCAdminReports.mount(el, { lang: () => 'en', esc: String, reports: {
    who: () => me, ctx: () => ({}), async login() { login++; me = { mine: 'new', exp: Date.now() + 60000 }; return true; }
  } });
  const click = rp => events.click({ target: { closest: () => ({ dataset: { rp } }) } });
  await settle(); click('due'); await settle();
  assert.deepEqual(calls, ['/owner/list', '/owner/due', '/owner/check']);
  assert.deepEqual(button, { login: true, disabled: false });
  click('login'); await settle(); assert.equal(login, 1); assert.equal(calls.at(-1), '/owner/list');
});
