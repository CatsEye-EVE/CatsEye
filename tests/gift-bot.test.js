// whom a gift is for (app/admin.js, judge) and the program that registers gifts by itself (tools/gift-bot.js)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');
const A = require('../app/admin.js');
const B = require('../tools/gift-bot.js');

const { plan: P, client: CLIENT } = B.appSide(require('path').join(__dirname, '..'));
const pilot = { kind: 'character', id: 90000001, name: 'Test Pilot' };
const OWN = { kind: 'corporation', id: 98000001, name: 'Lantern for You', ticker: 'LAN4U' }, FAR = { kind: 'corporation', id: 98000002, name: 'Iron Harvest Collective', ticker: 'IHC' };
const TOWN = [OWN, FAR, { kind: 'corporation', id: 98000003, name: 'Quiet Harbor Inc.', ticker: 'QHBR' }, { kind: 'corporation', id: 98000004, name: 'Lantern for You', ticker: 'GONE', members: 0 }, { kind: 'corporation', id: 98000005, name: 'Harbor', ticker: 'THX' }];
const SIDES = [{ id: 99000001, name: 'Lamplight Union', ticker: 'LAMP' }, { id: 99000002, name: 'Quiet Harbor', ticker: 'QUIET' }];
const low = (s) => s.toLowerCase();
const look = {
  names: async (l) => SIDES.filter((c) => l.some((x) => low(x) === low(c.name) || low(x) === low(c.ticker))).map((c) => ({ id: c.id, name: c.name, kind: 'alliance' })).concat(TOWN.filter((c) => l.some((x) => low(x) === low(c.name) || low(x) === low(c.ticker))).map((c) => ({ id: c.id, name: c.name }))),
  search: async (q) => TOWN.filter((c) => low(c.name).startsWith(low(q))).map((c) => ({ id: c.id, name: c.name, ticker: '' })),
  corp: async (id) => Object.assign({ members: 10 }, TOWN.find((c) => c.id === id))
};
const say = async (note, v = 3e9, corporation = OWN, character = pilot, alliance = null) => { const r = await A.judge({ v, note, who: { character, corporation, alliance } }, P, look); return r.hold || [r.tier, r.who.name, r.months].join(' '); };

test('without a reason, or below the price of Obsidian, a gift is Ruby for the sender', async () => {
  assert.strictEqual(await say('', 1e8), 'Ruby Test Pilot 1');
  assert.strictEqual(await say('', 3e9), 'Ruby Test Pilot 30');
  assert.strictEqual(await say('Lan4u 입니다', 1.5e9), 'Ruby Test Pilot 15', 'too little for a corporation');
  assert.strictEqual(await say('루비 30개월 Lan4u', 3e9), 'Ruby Test Pilot 30');
  assert.strictEqual(await say('', 5e7), 'low');
  assert.strictEqual(await say('', 5e8, FAR, null), 'corp', 'a corporation cannot have Ruby');
  assert.strictEqual(await say('', 6e9, FAR, null), 'Obsidian Iron Harvest Collective 2', 'ISK out of a corporation wallet');
});

test('the corporation in the reason is found by name, ticker, spelling mistakes and Hangul', async () => {
  for (const n of ['Lan4u 입니다', 'Lantern for you 입니다.', 'LAN4U', 'lan 4 u', 'lantren for you', 'Lantern 4 U!!', '[LAN4U] thanks', 'DESC: Lan4u', 'for the corp lantern for you please, thx', '랜턴 포 유', '랜포유 콥입니다', '랜턴포유로 부탁드려요', '저희 콥이름은 LAN4U입니다 감사합니다', 'LFY', 'lantern', 'for my corp', '우리 콥이요', '옵시디언 1개월 부탁드립니다'])
    assert.strictEqual(await say(n), 'Obsidian Lantern for You 1', n);
  for (const n of ['Iron Harvest Collective', 'IHC 콥', 'for iron harvest collective, thanks!', '[ihc]']) assert.strictEqual(await say(n), 'Obsidian Iron Harvest Collective 1', n);
  assert.strictEqual(await say('Quiet Harbor 콥'), 'Obsidian Quiet Harbor Inc. 1', 'without its “Inc.”');
  assert.strictEqual(await say('LAN4U', 3e9, FAR), 'Obsidian Lantern for You 1', 'an alt outside may pay for it');
  assert.strictEqual(await say('Lantern for you 입니다', 3e9, { kind: 'corporation', id: 1000001, name: 'Lantern School' }), 'Obsidian Lantern for You 1', 'closed corporations and the game’s own do not count');
});

test('what the reason does not settle is left for the owner', async () => {
  for (const n of ['thanks', '감사합니다', '3 months', 'Harbor', 'Somebody Else Entirely', '캣츠아이 잘 쓰고 있습니다', "Cat's Eye rocks"]) assert.strictEqual(await say(n, 3e9, FAR), 'unsure', n);
});

test('a whole alliance is never registered by a guess: the owner arranges it', async () => {
  const lamp = { kind: 'alliance', id: 99000001, name: 'Lamplight Union' };
  for (const n of ['my whole alliance', '얼라이언스 전체요', '우리 얼라 단위로 부탁드립니다', 'Lan4u 얼라 전체', 'Lamplight Union', 'LAMP', 'Quiet Harbor']) assert.strictEqual(await say(n, 9e9, FAR), 'ally', n);
  assert.strictEqual(await say('Lamplight Union 입니다', 3e9, OWN, pilot, lamp), 'ally', 'the alliance of the sender');
  assert.strictEqual(await say('Lan4u 콥, Lamplight Union 얼라', 3e9, OWN, pilot, lamp), 'Obsidian Lantern for You 1', 'the corporation is named as well');
  assert.strictEqual(await say('Lan4u', 3e9, OWN, pilot, lamp), 'Obsidian Lantern for You 1');
  assert.strictEqual(await say('', 1e8, OWN, pilot, lamp), 'Ruby Test Pilot 1');
});

// ---- the program, against made-up services ----
const NOW = Date.UTC(2026, 11, 23, 12), at = (h) => new Date(NOW - h * 36e5).toISOString();
const b64 = (x) => Buffer.from(x).toString('base64');
function world(o = {}) {
  const files = Object.assign({ 'banners.json': { v: 1, items: [], notices: [] } }, o.files), log = [], asked = [], sha = {}, W = { files, log, asked, writes: [] };
  const jwt = (id, scp) => 'x.' + Buffer.from(JSON.stringify({ sub: 'CHARACTER:EVE:' + id, name: 'n', scp })).toString('base64url') + '.x';
  const res = (body, status = 200, headers = {}) => ({ ok: status < 400, status, headers: { get: (k) => headers[k] || null }, json: async () => body });
  W.fetch = async (url, opt) => {
    const u = new URL(url), body = opt.body; asked.push((opt.method || 'GET') + ' ' + u.host + u.pathname);
    if (u.host === 'login.eveonline.com') {
      const f = new URLSearchParams(body); assert.strictEqual(f.get('client_id'), CLIENT);
      if (o.down) return res({}, 503);
      if (!(o.good || ['key-1']).includes(f.get('refresh_token'))) return res({ error: 'invalid_grant' }, 400);
      return res({ access_token: jwt(o.id || P.to.id, o.scp || 'esi-wallet.read_character_wallet.v1'), refresh_token: o.next || f.get('refresh_token') });
    }
    if (u.host === 'api.github.com') {
      const name = u.pathname.split('/contents/')[1];
      if (opt.method === 'PUT') {
        const b = JSON.parse(body); if (o.busy && name === 'banners.json') { o.busy--; files[name].items.push('from the owner window'); sha[name] = (sha[name] || 0) + 1; return res({}, 409); }
        assert.strictEqual(b.sha, files[name] ? 's' + (sha[name] || 0) : undefined); assert.strictEqual(b.branch, 'main');
        files[name] = JSON.parse(Buffer.from(b.content, 'base64').toString()); sha[name] = (sha[name] || 0) + 1; W.writes.push([name, b.message]); return res({});
      }
      return files[name] ? res({ content: b64(JSON.stringify(files[name])), sha: 's' + (sha[name] || 0) }) : res({}, 404);
    }
    if (u.pathname.includes('/wallet/journal')) return res(o.journal || []);
    if (u.pathname === '/universe/names') return res(JSON.parse(body).map((id) => ({ id, name: (o.names || {})[id] || 'Pilot ' + id, category: id >= 98e6 && id < 99e6 ? 'corporation' : 'character' })));
    if (u.pathname === '/characters/affiliation') return res(JSON.parse(body).map((id) => Object.assign({ character_id: id, corporation_id: OWN.id }, (o.side || {})[id])));
    if (u.pathname === '/universe/ids') { const l = await look.names(JSON.parse(body)); return res({ corporations: l.filter((x) => !x.kind), alliances: l.filter((x) => x.kind).map((x) => ({ id: x.id, name: x.name })) }); }
    if (u.host === 'zkillboard.com') return res([]);
    const m = /^\/corporations\/(\d+)$/.exec(u.pathname); if (m) { const c = TOWN.find((x) => x.id === +m[1]); return c ? res({ name: c.name, ticker: c.ticker, member_count: 10, alliance_id: (o.corpAlly || {})[c.id] }) : res({}, 404); }
    throw new Error('unexpected ' + url);
  };
  W.run = (env) => B.run(Object.assign({ EVE_WALLET: 'key-1', GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'X/notice' }, env), { fetch: W.fetch, now: NOW, log: (s) => log.push(s) });
  return W;
}
const gift = (id, from, amount, hours, reason) => ({ id, ref_type: 'player_donation', amount, first_party_id: from, second_party_id: P.to.id, date: at(hours), reason });
const state = (x) => ({ 'gifts.json': Object.assign({ v: 1, since: at(100), held: [], alive: '2026-12-20' }, x) });

test('the first run only marks its beginning; gifts from before are left to the owner', async () => {
  const w = world({ journal: [gift(1, 90000001, 1e8, 5)] }); await w.run();
  assert.deepStrictEqual(w.files['gifts.json'], { v: 1, since: at(0), held: [], alive: '2026-12-23' }); assert.ok(!w.files['banners.json'].unlimited);
  const off = world(); assert.strictEqual((await off.run({ EVE_WALLET: '' })).state, 'off'); assert.strictEqual(off.asked.length, 0);
});

test('new gifts go to the list once, oldest first, in one commit; nothing changes when there is nothing new', async () => {
  const w = world({ files: state(), busy: 1, journal: [gift(4, 90000003, 3e9, 1, 'who knows'), gift(3, 90000002, 3e9, 2, 'Lan4u 입니다'), gift(2, 90000001, 2e8, 3, ''), gift(1, 90000001, 1e8, 4, '')] });
  const r = await w.run(); assert.deepStrictEqual([r.added, r.held], [3, [4]]);
  assert.deepStrictEqual(w.files['banners.json'].unlimited, [
    { kind: 'character', id: 90000001, name: 'Pilot 90000001', tier: 'Ruby', from: '2026-12-23', until: '2027-03-22', pay: [1, 2] },
    { kind: 'corporation', id: OWN.id, name: OWN.name, tier: 'Obsidian', from: '2026-12-23', until: '2027-01-22', pay: [3] }]);
  assert.deepStrictEqual(w.files['banners.json'].items, ['from the owner window'], 'what was saved meanwhile stays');
  assert.deepStrictEqual(w.writes, [['banners.json', 'Supporters: 3 gifts'], ['gifts.json', 'Gifts: for the owner to decide']]);
  const before = JSON.stringify(w.files); w.writes.length = 0; await w.run(); assert.strictEqual(JSON.stringify(w.files), before); assert.deepStrictEqual(w.writes, []);
  assert.ok(!/Pilot|Lantern|Lan4u|key-1|000000/.test(w.log.join('\n')), 'the public log names nobody and no amount');
});

test('the owner’s own characters stay off the public list', async () => {
  const CATS = 99012067, row = (o) => Object.assign({ kind: 'alliance', id: CATS, name: 'United Cats', tier: 'Obsidian', from: '2026-12-23', until: '2036-12-22' }, o);
  const go = (list) => { const w = world({ files: Object.assign({ 'banners.json': { v: 1, items: [], notices: [], unlimited: list } }, state()), names: { 90000005: 'Second Self' }, side: { 90000004: { alliance_id: CATS } }, journal: [gift(1, 90000004, 1e9, 2, ''), gift(2, 90000005, 1e9, 1, '')] }); return w.run({ EVE_SKIP: 'Somebody\nsecond self' }).then((r) => [r.added, r.held, w.files['banners.json'].unlimited.length]); };
  assert.deepStrictEqual(await go([row()]), [0, [1, 2], 1], 'their alliance has the highest tier already');
  for (const l of [[], [row({ until: '2026-12-22' })], [row({ from: '2026-12-24' })], [row({ tier: 'Ruby' })], [row({ id: 99000001 })], [row({ kind: 'corporation' })]]) assert.deepStrictEqual(await go(l), [1, [2], l.length + 1], JSON.stringify(l));
});

test('a corporation of such an alliance is not registered again: ship replacement out of its wallet is no gift', async () => {
  const go = async (list, corpAlly) => { const w = world({ corpAlly, files: Object.assign({ 'banners.json': { v: 1, items: [], notices: [], unlimited: list } }, state()), journal: [gift(1, OWN.id, 4e9, 2, '')] }); const r = await w.run(); return [r.added, r.held, w.files['banners.json'].unlimited.slice(list.length)]; };
  const row = { kind: 'alliance', id: 99012067, name: 'United Cats', tier: 'Obsidian', from: '2026-12-23', until: '2036-12-22' };
  assert.deepStrictEqual(await go([row], { [OWN.id]: 99012067 }), [0, [1], []]);
  assert.deepStrictEqual(await go([row], { [OWN.id]: 99000001 }), [1, [], [{ kind: 'corporation', id: OWN.id, name: OWN.name, tier: 'Obsidian', from: '2026-12-23', until: '2027-01-22', pay: [1] }]], 'one of another alliance is, without a field for the alliance');
});

test('a refused login fails once a day, a silent service not at all, and a renewed login is kept sealed', async () => {
  const bad = world({ files: state(), good: [] }); await assert.rejects(bad.run(), /EVE refused the login/); assert.match(bad.files['gifts.json'].bad, /^[0-9a-f]{16} 2026-12-23$/);
  bad.asked.length = 0; assert.strictEqual((await bad.run()).state, 'bad'); assert.ok(!bad.asked.some((x) => /login/.test(x)));
  const other = world({ files: state(), id: 90000001 }); await assert.rejects(other.run(), /EVE refused/, 'the login of another character');
  const down = world({ files: state(), down: true }); await assert.rejects(down.run(), (e) => e instanceof B.Down); assert.deepStrictEqual(down.writes, []);
  const w = world({ files: state(), good: ['key-1'], next: 'key-2' }); await w.run();
  const kept = w.files['gifts.json'].next; assert.ok(kept && !/key/.test(kept)); assert.strictEqual(B.unseal(kept, 'key-1'), 'key-2'); assert.strictEqual(B.unseal(kept, 'key-3'), '');
  const on = world({ files: state({ next: kept }), good: ['key-2'] }); assert.strictEqual((await on.run()).state, 'ok', 'and used from then on');
});

test('the owner window makes the login with the wallet scope alone and stores it nowhere', () => {
  const s = read('app/sso.js'), a = read('app/admin.js');
  assert.match(s, /KEY_SCOPE = 'esi-wallet\.read_character_wallet\.v1'/); assert.match(s, /pass === KEY_PASS \? \[KEY_SCOPE\]/);
  assert.ok(s.indexOf('if (pass === KEY_PASS)') < s.indexOf('if (pass) { var pc'), 'handed over before anything is kept');
  assert.match(a, /SECRET = 'EVE_WALLET', SKIP = 'EVE_SKIP'/); assert.match(read('tools/gift-bot.js'), /env\.EVE_WALLET[\s\S]*env\.EVE_SKIP/);
});

test('a deleted membership stays deleted while its donation is in the journal', async () => {
  const files = Object.assign(state(), { 'banners.json': { v: 1, items: [], notices: [], unlimited: [], paid: [71] } });
  const w = world({ files, journal: [gift(71, 90000001, 1e8, 1, '')] });
  assert.strictEqual((await w.run()).added, 0);
  assert.deepStrictEqual(w.files['banners.json'].unlimited, []);
});
