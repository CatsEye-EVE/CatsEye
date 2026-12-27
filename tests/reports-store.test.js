// the store for what players report (server/reports/worker.js): who may write and read, how entries are sorted, how far a
// reporter is trusted. The Worker's own code against a database in memory; tokens signed with a key made here
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const { sqlite, setup, load, b64, FAMOUS: [FAMOUS, FAMOUS2, FAMOUS3] } = require('./reports-setup');

const A = 2100000001, B = 2100000002, C = 2100000003, ME = 95000001, OTHER = 95000002, NOW = Date.UTC(2026, 11, 24, 12);
const alt = (cand, ev) => ({ kind: 'alt', cand, ev: ev || {} });

test('sorting: signs make an entry valid, two people who fight each other make it bad, finding nothing only makes it wait', async () => {
  const { sort, clean } = (await load()).parts, s = (kind, ev) => sort(kind, clean(kind, ev)).join(' ');
  assert.equal(s('alt', { s: ['said'] }), 'valid signs'); assert.equal(s('alt', { s: ['joins'] }), 'valid signs'); assert.equal(s('alt', { s: ['join', 'name'] }), 'valid signs'); assert.equal(s('alt', { lv: 'high' }), 'valid signs');
  assert.equal(s('alt', { s: ['join'] }), 'hold some'); assert.equal(s('alt', { s: ['name'] }), 'hold some');
  assert.equal(s('alt', {}), 'hold none', 'the alts nobody can see are what the store is for');
  assert.equal(s('alt', { foe: 2 }), 'hold none', 'one or two fights say nothing'); assert.equal(s('alt', { foe: 3 }), 'bad foe'); assert.equal(s('alt', { split: 3 }), 'bad split');
  assert.equal(s('alt', { foe: 9, s: ['joins'] }), 'hold mixed', 'some players shoot their own alts'); assert.equal(s('alt', { foe: 3, s: ['join'] }), 'hold mixed');
  // nothing about a mark is ever nonsense: a commander sits in any hull, a logi FC leaves no trace
  for (const k of ['fc', 'lc', 'media', 'cap']) assert.equal(s(k, { foe: 9, split: 9 }), 'hold none', k);
  assert.equal(s('fc', { kl: 3 }), 'valid signs'); assert.equal(s('fc', { lo: 1 }), 'valid signs'); assert.equal(s('fc', { kl: 1 }), 'hold some'); assert.equal(s('fc', { known: 1 }), 'valid signs');
  assert.equal(s('lc', { lg: 40 }), 'hold some', 'flying logi is no proof of leading it'); assert.equal(s('media', { bio: 1 }), 'valid signs'); assert.equal(s('cap', { cp: 2 }), 'valid signs');
  // only known numbers and signs get in
  assert.deepEqual(clean('alt', { s: ['said', 'said', '<b>', 7], lv: 'sure', foe: -3, d: '12', x: 'y', n: 1e12, miss: true }), { d: 12, n: 100000, miss: 1, s: ['said'] });
  assert.deepEqual(clean('fc', null), {});
});

test('trust: one mistake mutes nobody, "nothing found" costs nothing, nonsense does', async () => {
  const { trust, MUTED } = (await load()).parts;
  const e = (o) => Object.assign({ kind: 'alt', who: A, cand: B, state: 'hold', why: 'none', at: NOW, fame: 0 }, o), many = (n, f) => Array.from({ length: n }, (_, i) => e(f(i)));
  assert.equal(trust(many(300, (i) => ({ who: A + i, cand: 5e8 + i, at: NOW + i * 36e5 }))).t, 50, 'hundreds of honest guesses');
  assert.ok(trust([e({ state: 'bad', why: 'foe' })]).t >= MUTED, 'one mistake'); assert.ok(trust(many(2, (i) => ({ who: A + i, state: 'bad', why: 'foe' }))).t < MUTED, 'two');
  assert.equal(trust(many(4, (i) => ({ who: A + i, cand: 5e8 + i, state: 'bad', why: 'split' }))).t, 50, 'friends taken for one player: an honest mistake');
  assert.ok(trust([e({ state: 'bad', why: 'foe' }), e({ state: 'bad', why: 'foe', who: C })].concat(many(4, (i) => ({ who: 6e8 + i, state: 'valid', why: 'signs' })))).t >= MUTED, 'good entries make up for them');
  assert.equal(trust([e({ fame: 1 })]).t, 50, 'one well-known pilot may be meant'); assert.ok(trust(many(3, (i) => ({ who: A + i, cand: FAMOUS + i, fame: 1 }))).t < MUTED, 'three here and there');
  assert.equal(trust(many(3, (i) => ({ who: A + i, cand: FAMOUS + i, fame: 1, state: 'valid', why: 'signs' }))).flags.fame, undefined, 'unless the records agree');
  assert.deepEqual(trust(many(3, (i) => ({ who: A + i }))).flags, { wide: 1 }, 'one character as the alt of three');
  assert.deepEqual(trust(many(8, (i) => ({ who: A + i % 4, cand: 7e8 + i, at: NOW + i * 1000 }))).flags, { burst: 1 }, 'eight in ten minutes about four pilots');
  assert.deepEqual(trust(many(8, (i) => ({ cand: 7e8 + i, at: NOW + i * 1000 }))).flags, {}, 'eight alts of one pilot at once are fine');
});

test('roles: shown by the records from a number of days and a share, never bad, and the page judges by the same table', async () => {
  const P = (await load()).parts, X = require('../app/optell.js'), s = (kind, ev) => P.sort(kind, P.clean(kind, ev)).join(' ');
  assert.deepEqual(P.KINDS.slice(1).sort(), X.KINDS.slice().sort()); assert.deepEqual(P.BLIND, X.BLIND); assert.deepEqual(P.ROLE, X.ROLE);
  assert.deepEqual(P.KINDS.filter((k) => !P.ROLE[k] && !P.BLIND.includes(k)), ['alt', 'fc', 'media', 'cap']);
  for (const [k, [n, of]] of Object.entries(P.ROLE)) {
    assert.equal(s(k, { rd: n, al: of ? Math.floor(n / of) : 900 }), 'valid signs', k); assert.equal(s(k, {}), 'hold none', k); assert.equal(s(k, { foe: 9, split: 9 }), 'hold none', k);
    if (n > 1) assert.equal(s(k, { rd: n - 1, al: n }), 'hold some', k); if (of) assert.equal(s(k, { rd: n, al: Math.ceil(n / of) + 1 }), 'hold some', k + ' now and then');
  }
  assert.equal(s('jf', { ls: 1 }), 'valid signs', 'lost one years ago'); assert.equal(s('haul', { ls: 1 }), 'hold some'); assert.equal(s('roll', { rd: 50 }), 'hold none', 'no killmail shows who rolls holes');
});

test('trust and the day count what is said about a pilot, not the boxes ticked', { skip: !sqlite }, async () => {
  const { trust, MUTED } = (await load()).parts, five = (who, o) => ['tackle', 'dic', 'haul', 'jf', 'mine'].map((kind, i) => Object.assign({ kind, who, cand: 0, state: 'hold', why: 'none', at: NOW + i, fame: 0 }, o));
  assert.equal(trust(five(A, { state: 'valid', why: 'signs' })).t, 58, 'five roles the records show are one good report'); assert.equal(trust(five(A).concat(five(B), five(C))).t, 50, 'three pilots with five roles each are no burst');
  assert.equal(trust(five(A, { state: 'bad', why: 'foe' })).t, 40); assert.ok(trust(five(A, { state: 'bad', why: 'foe' }).concat(five(B, { state: 'bad', why: 'foe' }))).t >= MUTED, 'two pilots taken for something they are not'); assert.ok(trust([A, B, C].flatMap((w) => five(w, { state: 'bad', why: 'foe' }))).t < MUTED);
  const x = await setup(), t = await x.token(ME), say = (who, ...k) => x.call('/report', t, { who, items: k.map((kind) => ({ kind, ev: {} })) }).then((r) => r.j);
  assert.deepEqual(await say(A, 'tackle', 'dic', 'skirm'), { kept: [1, 1, 1], left: 9 }); assert.deepEqual(await say(A, 'haul', 'jf', 'mine'), { kept: [1, 1, 0], left: 9 }, 'five roles of one pilot, whenever they are sent'); assert.deepEqual(await say(A, 'dic', 'jf'), { kept: [1, 1], left: 9 }, 'the same again only brings newer numbers');
  assert.deepEqual(await say(B, 'mine'), { kept: [1], left: 8 });
  // a report the version before kept is read, counted and judged as it was
  const at = x.P.dayOf(NOW); x.env.DB.db.prepare("INSERT INTO entries (at, day, by, kind, who, cand, ev, state, why) VALUES (?, ?, ?, 'cap', ?, 0, '{\"cp\":2,\"fl\":3}', 'valid', 'signs')").run(NOW, at, ME, C);
  const l = (await x.call('/owner/list', await x.boss(), {})).j; assert.equal(l.list.length, 7); assert.deepEqual(l.list[0].ev, { cp: 2, fl: 3 }); assert.equal((await say(B, 'rat')).left, 7);
  const due = (await x.call('/owner/due', await x.boss(), {})).j.list.map((e) => e.kind); assert.ok(due.includes('haul')); await say(B, 'roll', 'lc'); assert.ok(!(await x.call('/owner/due', await x.boss(), {})).j.list.some((e) => e.kind === 'roll' || e.kind === 'lc'));
});

test('only CCP\'s word for a character lets anyone in, and only a token that opens nothing else', { skip: !sqlite }, async () => {
  const x = await setup(), body = { who: A, items: [alt(B)] }, st = async (t) => { const r = await x.call('/report', t, body); return r.status + ' ' + (r.j.error || 'ok'); };
  assert.equal(await st(''), '401 login'); assert.equal(await st('a.b.c'), '401 login');
  assert.equal(await st(await x.token(ME, { aud: ['somebody else', 'EVE Online'] })), '401 login'); assert.equal(await st(await x.token(ME, { iss: 'https://login.example' })), '401 login'); assert.equal(await st(await x.token(ME, { sub: 'CORP:EVE:1' })), '401 login');
  assert.equal(await st(await x.token(ME, { exp: NOW / 1000 - 1 })), '401 old');
  assert.equal(await st(await x.token(ME, { scp: ['publicData', 'esi-assets.read_assets.v1'] })), '403 scope', 'a token that opens more is not wanted');
  assert.equal(await st(await x.token(ME, { scp: undefined })), '403 scope');
  assert.deepEqual(x.asked, [], 'none of these needed a key');
  const fake = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  assert.equal(await st(await x.token(ME, {}, fake.privateKey)), '401 login', 'signed by somebody else');
  const t = (await x.token(ME)).split('.'); t[1] = b64(JSON.stringify(Object.assign(JSON.parse(Buffer.from(t[1], 'base64url')), { sub: 'CHARACTER:EVE:' + OTHER }))); assert.equal(await st(t.join('.')), '401 login', 'changed on the way');
  assert.equal(await st(await x.token(ME)), '200 ok');
});

test('a report is kept once, says nothing about how it was sorted, and stops at the daily limit', { skip: !sqlite }, async () => {
  const x = await setup(), t = await x.token(ME);
  let r = await x.call('/report', t, { who: A, items: [alt(B, { s: ['joins'], d: 5 }), alt(C, { foe: 5 }), { kind: 'fc', ev: {} }, { kind: 'lc', ev: {} }] });
  assert.deepEqual(r.j, { kept: [1, 1, 1, 1], left: 7 }, 'two alts, and the roles of a pilot as one'); assert.equal(r.head.get('access-control-allow-origin'), '*');
  assert.deepEqual(x.env.DB.db.prepare('SELECT kind, cand, state, why FROM entries ORDER BY id').all().map((e) => ({ ...e })), [{ kind: 'alt', cand: B, state: 'valid', why: 'signs' }, { kind: 'alt', cand: C, state: 'bad', why: 'foe' }, { kind: 'fc', cand: 0, state: 'hold', why: 'none' }, { kind: 'lc', cand: 0, state: 'hold', why: 'none' }]);
  r = await x.call('/report', t, { who: A, items: [alt(B)] }); assert.deepEqual(r.j, { kept: [1], left: 7 }, 'the same again is no second one');
  const ev = () => x.env.DB.db.prepare('SELECT state FROM entries WHERE cand = ?').get(B).state; assert.equal(ev(), 'hold'); await x.call('/report', t, { who: A, items: [alt(B, { s: ['said'] })] }); await x.call('/report', t, { who: A, items: [alt(B, { miss: 1 })] }); assert.equal(ev(), 'valid', 'records that did not come take nothing back');
  r = await x.call('/report', t, { who: B, items: Array.from({ length: 8 }, (_, i) => alt(6e8 + i)) }); assert.deepEqual(r.j, { kept: [1, 1, 1, 1, 1, 1, 1, 0], left: 0 });
  assert.deepEqual((await x.call('/report', t, { who: A, items: [{ kind: 'dic', ev: {} }] })).j, { kept: [1], left: 0 }, 'one more role of a pilot already counted today'); assert.deepEqual((await x.call('/report', t, { who: C, items: [{ kind: 'dic', ev: {} }] })).j, { kept: [0], left: 0 });
  const later = (h) => x.token(ME, { exp: NOW / 1000 + h * 3600 + 900 }).then((k) => x.call('/report', k, { who: C, items: [alt(6e8)] }, NOW + h * 36e5));
  assert.deepEqual((await later(22)).j, { kept: [0], left: 0 }, 'after midnight it is still the same day'); assert.deepEqual((await later(23)).j, { kept: [1], left: 9 }, 'the day turns at downtime');
  for (const bad of [{ who: 98000001, items: [alt(B)] }, { who: A, items: [alt(A)] }, { who: A, items: [] }, { who: A, items: [{ kind: 'ceo' }] }, { who: '1', items: [alt(B)] }, { who: A, items: Array(16).fill(alt(B)) }, { who: A, items: ['fc', 'lc', 'dic', 'haul', 'jf', 'mine'].map((kind) => ({ kind })) }, [], 'no json', 'null']) assert.equal((await x.call('/report', t, bad)).status, 400, JSON.stringify(bad));
  assert.equal((await x.call('/report', t, 'x'.repeat(20000))).status, 413);
  x.env.OPEN = '0'; assert.equal((await x.call('/report', t, { who: A, items: [alt(B)] })).j.error, 'closed'); assert.deepEqual((await x.call('/status')).j, { open: false, day: 10, kinds: x.P.KINDS, roles: 5, links: 1, days: 1 });
  const cols = x.env.DB.db.prepare("SELECT name FROM pragma_table_info('entries')").all().map((c) => c.name); assert.ok(!cols.some((c) => /name|token|addr|ip/.test(c)), cols.join());
});

test('the list is for the owner alone, with a login made for it', { skip: !sqlite }, async () => {
  const x = await setup(), t = await x.token(ME), boss = await x.boss();
  await x.call('/report', t, { who: A, items: [alt(B, { foe: 5 }), { kind: 'fc', ev: {} }] }); await x.call('/report', await x.token(OTHER), { who: OTHER, items: [alt(B)] });
  assert.equal((await x.call('/owner/list', t, {})).j.error, 'owner');
  assert.equal((await x.call('/owner/list', await x.token(ME, { scp: ['publicData', x.P.MINE] }), {})).j.error, 'owner');
  assert.equal((await x.call('/owner/list', await x.token(x.P.OWNER), {})).j.error, 'owner', 'the plain token a member of a locked room is shown does not open it');
  let r = (await x.call('/owner/list', boss, {})).j; assert.equal(r.list.length, 3); assert.deepEqual(r.list.map((e) => [e.by, e.self, e.trust]), [[OTHER, 1, 50], [ME, 0, 30], [ME, 0, 30]]);
  assert.deepEqual((await x.call('/owner/list', boss, { state: 'bad' })).j.list.map((e) => e.cand), [B]); assert.deepEqual((await x.call('/owner/list', boss, { kind: 'fc' })).j.list.map((e) => e.kind), ['fc']);
  // what the owner's page finds replaces what the reporter's browser said, and stays
  const id = r.list.find((e) => e.state === 'bad').id; assert.ok((await x.call('/owner/due', boss, {})).j.list.some((e) => e.id === id));
  r = (await x.call('/owner/check', boss, { id, ev: { s: ['joins'] } })).j.entry; assert.equal(r.state, 'valid'); assert.equal(r.trust, 58);
  await x.call('/report', t, { who: A, items: [alt(B, { foe: 9 })] }); assert.equal((await x.call('/owner/list', boss, { state: 'valid' })).j.list[0].state, 'valid');
  assert.equal((await x.call('/owner/check', boss, { id, ev: { miss: 1 } })).j.entry.state, 'valid', 'a check without the records decides nothing');
  assert.ok(!(await x.call('/owner/due', boss, {})).j.list.some((e) => e.id === id));
  r = (await x.call('/owner/set', boss, { id, own: 'bad' })).j.entry; assert.deepEqual([r.own, r.use, r.trust], ['bad', 0, 30]); r = (await x.call('/owner/set', boss, { id, own: '' })).j.entry; assert.equal(r.trust, 58);
  // the file for the learning does not say who reported
  r = (await x.call('/owner/export', boss, {})).j; assert.equal(r.entries.length, 3); assert.ok(!JSON.stringify(r).includes(String(ME))); assert.deepEqual([...new Set(r.entries.map((e) => e.r))], [1, 2]);
  await x.call('/owner/drop', boss, { by: ME }); assert.equal((await x.call('/owner/list', boss, {})).j.list.length, 1); assert.equal((await x.call('/owner/drop', boss, { id: 999 })).status, 404);
});

test('entries of a reporter who is not trusted stay out of the learning, whoever else says the same', { skip: !sqlite }, async () => {
  const x = await setup(), t = await x.token(ME), boss = await x.boss();
  await x.call('/report', t, { who: A, items: [alt(B, { foe: 5 }), alt(C)] }); await x.call('/report', t, { who: C, items: [alt(B, { foe: 5 })] });
  const l = (await x.call('/owner/list', boss, {})).j; assert.equal(l.quiet, 1); assert.deepEqual(l.list.map((e) => e.use), [0, 0, 0]);
  const again = await x.call('/report', t, { who: A, items: [alt(6e8)] }); assert.deepEqual(again.j, { kept: [1], left: 6 }, 'and nothing tells them');
  // well-known pilots named here and there: the store looks at the app's own list, not at what the browser says
  const o = await x.token(OTHER); for (const [who, f] of [[A, FAMOUS], [B, FAMOUS2], [C, FAMOUS3]]) await x.call('/report', o, { who, items: [alt(f)] });
  const e = (await x.call('/owner/list', boss, {})).j.list.find((y) => y.by === OTHER); assert.deepEqual([e.trust, e.flags.fame], [26, 3]);
});

test('the file can be pasted as it is, and names the same owner and app as the app does', () => {
  const w = read('server/reports/worker.js'), s = read('app/sso.js');
  assert.ok(!/^\s*import\s/m.test(w)); assert.ok(s.includes("CLIENT_ID = '" + /CLIENT = '(\w+)'/.exec(w)[1] + "'")); assert.ok(s.includes('to: { id: ' + /OWNER = (\d+)/.exec(w)[1])); assert.ok(s.includes("MINE_SCOPE = '" + /MINE = '([\w.-]+)'/.exec(w)[1] + "'"));
});

test('short links: six characters for a packed first page, without a login, a trace of who asked or a way in for anything else', { skip: !sqlite }, async () => {
  const x = await setup(), T = 'z' + 'aB3-_'.repeat(100), DAY = 864e5, seen = new Set();
  const say = async (path, o, now = NOW, ip = '203.0.113.7') => { const r = await x.P.handle(new Request('https://store.example' + path, o && { method: 'POST', headers: { 'CF-Connecting-IP': ip }, body: JSON.stringify(o) }), x.env, now, x.get); return { status: r.status, j: r.status === 302 ? r.headers.get('Location') : await r.json() }; };
  const a = await say('/l', { t: T }); assert.equal(a.status, 200); assert.match(a.j.c, x.P.CODE); assert.equal(x.asked.length, 0, 'no login is looked at');
  assert.deepEqual(await say('/l/' + a.j.c), { status: 200, j: { t: T } }); assert.deepEqual(await say('/' + a.j.c), { status: 302, j: 'https://catseye-eve.github.io/d/#' + a.j.c });
  assert.deepEqual(x.env.DB.db.prepare('SELECT * FROM links').all().map((r) => ({ ...r })), [{ code: a.j.c, token: T, at: NOW }]);
  for (const t of [undefined, 7, '', 'zAAAA', 'x' + T, 'b' + T, T + '<', T + '\n', 'z' + 'A'.repeat(x.P.LIMIT.token)]) assert.deepEqual(await say('/l', { t }), { status: 400, j: { error: 'form' } }, String(t).slice(0, 9));
  assert.deepEqual(await say('/l/aaaaaa'), { status: 404, j: { error: 'link' } }); for (const c of ['aaaaa', 'aaaaaaa', "a'--aa", 'aaaaa0', '']) assert.deepEqual(await say('/l/' + c), { status: 404, j: { error: 'path' } }, c);
  assert.equal((await say('/report', { who: A, items: [] })).status, 401, 'a report still needs its login'); assert.equal((await say('/owner/list', {})).status, 401);
  // the alphabet: nothing that looks alike, nothing a long link begins with
  assert.equal(new Set(x.P.SIGNS).size, x.P.SIGNS.length); assert.ok(!/[0O1lIbjz]/.test(x.P.SIGNS)); for (let i = 0; i < 2000; i++) { const c = x.P.newCode(); assert.match(c, x.P.CODE); seen.add(c); } assert.ok(seen.size > 1990);
  const S = require('../app/opshare.js') && globalThis.WCOpShare; assert.equal(String(S.CODE), String(x.P.CODE)); assert.equal(S.store, require('../app/optell.js').store);
  for (const f of ['app/util.js']) assert.ok(read(f).includes(String(x.P.CODE).slice(2, -2)), f);
  // limits: one address, then everybody; a new day opens again, after a year a link is gone
  for (let i = 1; i < x.P.LIMIT.linksOne; i++) assert.equal((await say('/l', { t: T })).status, 200); assert.deepEqual(await say('/l', { t: T }), { status: 429, j: { error: 'day' } }); assert.equal((await say('/l', { t: T }, NOW, '203.0.113.8')).status, 200);
  const put = x.env.DB.db.prepare('INSERT INTO links VALUES (?, ?, ?)'); for (let i = 0; i < x.P.LIMIT.links; i++) put.run('n' + i, T, NOW);
  assert.deepEqual(await say('/l', { t: T }, NOW, '203.0.113.9'), { status: 429, j: { error: 'all' } }); assert.equal((await say('/l', { t: T }, NOW + DAY)).status, 200);
  assert.equal((await say('/l/' + a.j.c, null, NOW + 365 * DAY)).status, 200); assert.equal((await say('/l/' + a.j.c, null, NOW + 366 * DAY)).status, 404);
  await say('/l', { t: T }, NOW + 400 * DAY); assert.equal(x.env.DB.db.prepare('SELECT COUNT(*) AS n FROM links').get().n, 1, 'deleted, not only hidden');
});

test('a missed owner check waits a day, leaves evidence open and gives other reports a turn', { skip: !sqlite }, async () => {
  const x = await setup(NOW), t = await x.token(ME), day = 86400000;
  const boss = await x.token(x.P.OWNER, { scp: ['publicData', x.P.MINE], exp: NOW / 1000 + 3 * 86400 });
  const due = async (now) => (await x.call('/owner/due', boss, {}, now)).j.list;
  const check = async (id, ev, now) => (await x.call('/owner/check', boss, { id, ev }, now)).j.entry;
  await x.call('/report', t, { who: A, items: [alt(B, { foe: 5 }), alt(C, { s: ['said'] })] });
  const [bad, good] = await due(NOW);
  const miss = await check(bad.id, { miss: 1 }, NOW);
  assert.equal(miss.state, 'bad'); assert.equal(miss.ckat, 0); assert.equal(miss.ck, null);
  await x.call('/report', t, { who: A, items: [alt(B, { s: ['said'] })] });
  assert.deepEqual((await due(NOW + 3600000)).map(e => e.id), [good.id]);
  const later = await due(NOW + day);
  assert.deepEqual(later.map(e => e.id), [good.id, bad.id]); assert.equal(later[1].state, 'valid');
  await check(bad.id, { foe: 4 }, NOW + day);
  const again = await check(bad.id, { miss: 1 }, NOW + day + 1);
  assert.equal(again.ckat, NOW + day); assert.equal(again.ck.foe, 4);
  assert.deepEqual((await due(NOW + 2 * day)).map(e => e.id), [good.id]);
  // Old Workers stored the miss as a completed check.
  x.env.DB.db.prepare('UPDATE entries SET ck = ?, ckat = ? WHERE id = ?').run('{"miss":1}', NOW, good.id);
  assert.deepEqual((await due(NOW + 2 * day)).map(e => e.id), [good.id]);
});
