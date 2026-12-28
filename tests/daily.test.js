// Users per day: the device's side (app/daily.js), the store's (server/reports/worker.js) and what the owner's tab makes of it
// (app/admin-days.js). No public traffic: the store runs over a database in memory
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');
const { sqlite, setup, load } = require('./reports-setup');
const D = require('../app/daily.js'), A = require('../app/admin-days.js');

const at = (s) => Date.parse(s + '+09:00'), NOON = at('2026-12-25T12:00:00');   // a Friday in Korea
// one device: its clock, its storage and what it sends. o.answer: the store's status, o.online: the counter's number
function device(o = {}) {
  let time = o.now || NOON; const timers = [], on = {}, sent = [], kept = o.kept || {}, doc = { hidden: false, addEventListener: (k, f) => { on[k] = f; }, removeEventListener() {} };
  const win = { document: doc, navigator: { locks: o.locks, webdriver: !!o.robot }, location: { protocol: 'https:', hostname: o.host || 'catseye-eve.github.io' }, addEventListener: (k, f) => { on[k] = f; }, removeEventListener() {},
    fetch: (u, x) => { sent.push([u, x]); if (o.reply) return o.reply(JSON.parse(x.body)); const s = d.answer; return s ? Promise.resolve({ ok: s < 300, status: s }) : Promise.reject(new Error('offline')); } };
  win.self = win; class Clock extends Date { static now() { return time; } }
  vm.runInNewContext(read('app/daily.js'), Object.assign(win, { Date: Clock, setInterval: (f, ms) => timers.push([f, ms]), clearInterval() {} }));
  const api = { load: (k, v) => (k in kept ? JSON.parse(kept[k]) : v), save: (k, v) => { if (!o.locked) kept[k] = JSON.stringify(v); }, stat: () => o.stat || 'ko 5.14.0 web', online: () => d.online, fresh: !!o.fresh };
  const d = { sent, kept, on, doc, answer: o.answer === undefined ? 200 : o.answer, online: o.online === undefined ? 22 : o.online, body: () => JSON.parse(sent.at(-1)[1].body),
    async run(s) { for (let i = 0; i < s; i += 5) { time += 5000; timers.forEach(([f]) => f()); await new Promise((r) => setImmediate(r)); } }, sleep(ms) { time += ms; }, hide(v) { doc.hidden = v; on.visibilitychange({}); }, started: win.WCDaily.start(api) };
  return d;
}

test('a device is counted once a day, after 20 seconds on the screen, and sends no id', async () => {
  const d = device(); await d.run(15); assert.equal(d.sent.length, 0); await d.run(5); assert.equal(d.sent.length, 1);
  assert.equal(d.sent[0][0], D.store + '/day'); assert.deepEqual(d.body(), { d: D.dayOf(NOON), a: 'web', l: 'ko', v: '5.14.0', f: 3, n: 22 }); assert.equal(d.sent[0][1].credentials, 'omit'); assert.ok(!d.sent[0][1].headers, 'a plain request, so the browser asks nothing first');
  await d.run(3600); assert.equal(d.sent.length, 1, 'open all day');
  const again = device({ kept: d.kept, now: NOON + 36e5 }); await again.run(60); assert.equal(again.sent.length, 0, 'opened again on the same day');
  assert.deepEqual(JSON.parse(d.kept.daily), { d: D.dayOf(NOON) });
});

test('the day turns at midnight in Korea, also for a page left open', async () => {
  const d = device({ now: at('2026-12-25T23:58:00') }); await d.run(30); assert.equal(d.sent.length, 1); await d.run(60); assert.equal(d.sent.length, 1);
  await d.run(80); assert.equal(d.sent.length, 2); assert.equal(d.body().f, 0, 'neither a new week nor a new month');
  assert.equal(D.dayOf(at('2026-12-25T23:59:59')) + 1, D.dayOf(at('2026-12-26T00:00:00')));
});

test('first time this week, this month, ever', async () => {
  const day = (s) => D.dayOf(at(s + 'T12:00:00')), f = (last, d, n) => D.first(last && day(last), day(d), n);
  assert.equal(f(0, '2026-12-25', true), 7); assert.equal(f(0, '2026-12-25', false), 3); assert.equal(f('2026-12-24', '2026-12-25'), 0);
  assert.equal(f('2026-12-27', '2026-12-28'), 1, 'from Sunday to Monday'); assert.equal(f('2026-12-31', '2027-01-01'), 2, 'a new month within the week'); assert.equal(f('2026-11-30', '2026-12-25'), 3);
  // somebody who left at once on the first visit is still new on the second, a device with settings of the app is not
  const d = device({ fresh: true }); await d.run(10); assert.equal(d.sent.length, 0); const e = device({ kept: d.kept, now: NOON + 864e5 }); await e.run(20); assert.equal(e.body().f, 7);
  const n = device({ kept: e.kept, now: NOON + 2 * 864e5 }); await n.run(20); assert.equal(n.body().f, 0, 'new only once');
});

test('nothing is sent when the counter is off, by robots, from a local copy or where nothing can be kept', async () => {
  const off = device({ kept: { noCount: 'true' } }); await off.run(300); assert.equal(off.sent.length, 0); assert.equal(off.kept.daily, undefined);
  off.kept.noCount = 'false'; await off.run(5); assert.equal(off.sent.length, 1, 'switched on again');
  assert.equal(device({ robot: true }).started, null); assert.equal(device({ host: 'localhost' }).started, null); assert.equal(device({ host: '127.0.0.1' }).started, null);
  const locked = device({ locked: true }); await locked.run(300); assert.equal(locked.sent.length, 0);
});

test('only time on the screen counts, and leaving after 20 seconds still does', async () => {
  const d = device({ online: null }); await d.run(10); d.hide(true); await d.run(600); assert.equal(d.sent.length, 0, 'behind another window'); d.hide(false); await d.run(5); assert.equal(d.sent.length, 0); await d.run(5);
  assert.equal(d.sent.length, 0, 'waits for the online counter'); d.hide(true); assert.equal(d.sent.length, 1); assert.equal(d.body().n, 0);
  const slow = device({ online: null }); await slow.run(70); assert.equal(slow.sent.length, 0); await slow.run(5); assert.equal(slow.sent.length, 1, 'no counter at all');
  const close = device({ online: null }); await close.run(20); close.on.pagehide({}); assert.equal(close.sent.length, 1);
  const nap = device(); await nap.run(5); nap.sleep(36e5); await nap.run(5); assert.equal(nap.sent.length, 0, 'an hour asleep is no hour on the screen');
});

test('without an answer it tries again after half an hour; refused for good, not today', async () => {
  for (const s of [0, 401, 503]) {
    const d = device({ answer: s, fresh: true }); await d.run(30); assert.equal(d.sent.length, 1); assert.equal(D.dayOf(NOON) === (JSON.parse(d.kept.daily) || {}).d, false, 'not taken for counted');
    await d.run(1700); assert.equal(d.sent.length, 1); d.answer = 200; await d.run(120); assert.equal(d.sent.length, 2); assert.equal(d.body().f, 7, 'still new');
  }
  for (const s of [400, 429]) { const d = device({ answer: s }); await d.run(7200); assert.equal(d.sent.length, 1, String(s)); }
});

// ---------- the store ----------
const VISIT = { a: 'web', l: 'ko', v: '5.14.0', f: 0, n: 22 };
async function store() {
  const x = await setup(NOON);
  const say = async (path, o, now = NOON, ip = '203.0.113.7', ua = 'Mozilla/5.0', cf) => { const q = new Request('https://store.example' + path, { method: 'POST', headers: { 'CF-Connecting-IP': ip, 'User-Agent': ua }, body: JSON.stringify(o) }); if (cf) q.cf = cf; const r = await x.P.handle(q, x.env, now, x.get); return { status: r.status, j: await r.json() }; };
  const all = (q) => x.env.DB.db.prepare(q).all().map((r) => ({ ...r })), day = x.P.homeDay(NOON);
  return Object.assign(x, { say, all, day });
}

test('store: sums and nothing else, on the owner\'s day', { skip: !sqlite }, async () => {
  const x = await store();
  assert.deepEqual(await x.say('/day', VISIT), { status: 200, j: { ok: 1 } }); await x.say('/day', VISIT, NOON, '203.0.113.8'); await x.say('/day', Object.assign({}, VISIT, { a: 'app', f: 7, n: 0 }), at('2026-12-26T00:00:01'));
  assert.deepEqual(x.all('SELECT * FROM days ORDER BY day'), [{ day: x.day, app: 'web', lang: 'ko', ver: '5.14.0', first: 0, n: 2 }, { day: x.day + 1, app: 'app', lang: 'ko', ver: '5.14.0', first: 7, n: 1 }]);
  assert.deepEqual(x.all('SELECT * FROM hours'), [{ day: x.day, hour: 12, seen: 22, n: 2 }]); assert.equal(x.asked.length, 0);
  assert.equal(x.day, D.dayOf(NOON), 'the page and the store agree on the day'); assert.equal((await x.call('/status')).j.days, 1);
  for (const o of [{ a: 'tv' }, { l: 'xx' }, { v: '5.14' }, { v: '<b>' }, { f: 8 }, { f: 1.5 }, { f: '1' }]) assert.equal((await x.say('/day', Object.assign({}, VISIT, o))).status, 400, JSON.stringify(o));
  x.env.DAYS = '0'; assert.equal((await x.say('/day', VISIT)).status, 403, 'a switch at Cloudflare');
});

test('store: one address adds twenty at most, robots and the builds on GitHub nothing', { skip: !sqlite }, async () => {
  const x = await store(), n = () => x.all('SELECT SUM(n) AS n FROM days')[0].n; let last;
  for (let i = 0; i < 60; i++) last = await x.say('/day', VISIT); assert.equal(last.status, 429); assert.equal(n(), x.P.USE.one); assert.deepEqual(x.all('SELECT * FROM stops'), [{ day: x.day, n: 1 }], 'noted once');
  for (let i = 0; i < 60; i++) await x.say('/day', VISIT, NOON, '2001:db8:1:2:' + i.toString(16) + '::1'); assert.equal(n(), 2 * x.P.USE.one, 'a home network of IPv6 is one address');
  assert.equal(x.P.near('2001:db8::1'), x.P.near('2001:db8::2')); assert.notEqual(x.P.near('2001:db8:1:2::1'), x.P.near('2001:db8:1:3::1'));
  const was = n(); for (const ua of ['Mozilla/5.0 (compatible; Googlebot/2.1)', 'HeadlessChrome/140']) assert.equal((await x.say('/day', VISIT, NOON, '198.51.100.1', ua)).status, 200);
  await x.say('/day', VISIT, NOON, '198.51.100.1', 'CatsEye Electron', { asn: 8075 }); assert.equal(n(), was);
  await x.say('/day', VISIT, NOON, '198.51.100.1', 'Mozilla/5.0 (Linux; Android 14; CUBOT KINGKONG)'); assert.equal(n(), was + 1, 'a phone by that name is no robot');
  assert.equal((await x.say('/day', VISIT, NOON + 864e5)).status, 200, 'a new day');
  x.env.DB.db.prepare('UPDATE days SET n = ? WHERE day = ?').run(x.P.USE.all, x.day + 1); assert.equal((await x.say('/day', VISIT, NOON + 864e5, '198.51.100.9')).j.error, 'all');
});

test('store: made-up versions cannot fill the table', { skip: !sqlite }, async () => {
  const x = await store(); for (let i = 0; i < x.P.USE.rows + 50; i++) await x.say('/day', Object.assign({}, VISIT, { v: '9.9.' + i }), NOON, '10.0.' + (i >> 8) + '.' + (i & 255));
  assert.equal(x.all('SELECT COUNT(*) AS n FROM days')[0].n, x.P.USE.rows + 1); assert.equal(x.all("SELECT n FROM days WHERE ver = ''")[0].n, 50);
});

test('store: the owner alone reads the sums, later with a key that opens nothing else', { skip: !sqlite }, async () => {
  const x = await store(); await x.say('/day', VISIT);
  assert.equal((await x.call('/owner/days', await x.token(95000001), {})).status, 403); assert.equal((await x.call('/owner/days', await x.token(x.P.OWNER), {})).status, 403, 'the login a room sees is not enough'); assert.equal((await x.say('/days', {})).status, 401);
  const a = (await x.call('/owner/days', await x.boss(), { days: 7 })).j; assert.match(a.k, /^[0-9a-f]{64}$/); assert.ok(!x.all('SELECT k FROM keys').some((r) => r.k === a.k), 'only its hash is kept');
  const b = await x.say('/days', { k: a.k, days: 7 }); assert.equal(b.status, 200); assert.equal(b.j.k, undefined); assert.deepEqual(b.j.daily, [{ day: x.day, n: 1, week: 0, month: 0, fresh: 0 }]); assert.equal(b.j.from, x.day - 6);
  assert.equal((await x.call('/owner/list', a.k, {})).status, 401, 'no way to the reports'); assert.equal((await x.say('/days', { k: '0'.repeat(64) })).j.error, 'key');
  const DAY = 864e5; assert.equal((await x.say('/days', { k: a.k }, NOON + 80 * DAY)).status, 200); assert.equal((await x.say('/days', { k: a.k }, NOON + 160 * DAY)).status, 200, 'used now and then it stays'); assert.equal((await x.say('/days', { k: a.k }, NOON + 260 * DAY)).status, 401, 'forgotten after 90 days');
  for (let i = 0; i < 15; i++) await x.call('/owner/days', await x.boss(), {}); assert.equal(x.all('SELECT COUNT(*) AS n FROM keys')[0].n, x.P.USE.keys);
});

test('from devices to the tab: days, weeks, months, the busiest hour', { skip: !sqlite }, async () => {
  const x = await store(), DAY = 864e5, put = (now, ip, o) => x.say('/day', Object.assign({}, VISIT, o), now, ip);
  // two devices, one on every day since November 20, one on Christmas only
  for (let i = 35, last = 0; i >= 0; i--) { const now = NOON - i * DAY, d = D.dayOf(now); await put(now, '10.1.1.1', { f: D.first(last, d, !last) }); last = d; }
  await put(at('2026-12-25T21:10:00'), '10.1.1.2', { a: 'app', l: 'en', v: '5.13.0', f: 7, n: 41 }); for (const n of [30, 34, 35, 5000]) await put(at('2026-12-25T21:30:00'), '10.1.1.' + n % 250, { n });
  const r = A.read((await x.call('/owner/days', await x.boss(), { days: 30 })).j);
  assert.equal(r.days.length, 30); assert.deepEqual(r.days.at(-1), { day: x.day, n: 6, fresh: 1, top: { day: x.day, hour: 21, mid: 35, total: 5 } }, 'one made-up 5,000 moves nothing');
  assert.equal(r.now.n, 6); assert.equal(r.yday.n, 1); assert.equal(r.week, 2); assert.equal(r.lweek, 1); assert.equal(r.month, 2); assert.equal(r.lmonth, null, 'November was not counted whole');
  assert.equal(r.hours[12], 22); assert.equal(r.hours[21], 35); assert.equal(r.hours[3], null); assert.equal(r.days[0].top, null, 'one number is too few for a peak');
  assert.deepEqual(r.parts.app, [['web', 34], ['app', 1]]); assert.equal(r.parts.lang[0][0], 'ko'); assert.equal(r.since, x.day - 35);
  const none = A.read({ today: 100, from: 71, since: 98, daily: [{ day: 98, n: 3, week: 3, month: 3, fresh: 0 }, { day: 100, n: 1, week: 0, month: 0, fresh: 0 }], parts: [], hours: [], stops: [] });
  assert.deepEqual(none.days.map((d) => d.n), [3, 0, 1], 'from the first day on, a day without anybody is 0');
  for (const [m, t] of [[0, 2], [3, 4], [5, 6], [21, 30], [45, 50], [60, 60], [61, 80], [101, 200], [412, 500], [901, 1000]]) assert.equal(A.top(m), t, String(m));
});

test('both sides of the owner window know the same words, and the desktop app takes both files along', async () => {
  const shape = (o) => JSON.stringify(o, (k, v) => (typeof v === 'string' ? (v.match(/\{\d\}/g) || []).sort().join() : v)); assert.equal(shape(A.S.ko), shape(A.S.en));
  assert.equal(A.store, D.store); assert.equal(A.store, require('../app/optell.js').store); assert.equal((await load()).parts.USE.key, 90); for (const s of [A.S.ko, A.S.en]) assert.match(s.login, /90/);
  const map = read('app/map.js'); assert.match(map, /WCDaily\.start\(\{[^}]*stat: statLine/); assert.match(read('app/i18n.js'), /'online\.note':/);
});

test('a fast clock cannot count December twice or reserve January early', async () => {
  const now = at('2027-01-01T00:00:00'), jan = D.dayOf(now), dec = jan - 1;
  let server = dec;
  const reply = async (b) => b.d === server ? { ok: true } : { status: 409, json: async () => ({ d: server }) };
  const d = device({ now, kept: { daily: JSON.stringify({ d: dec }) }, reply });
  await d.run(20);
  assert.equal(d.sent.length, 1); assert.equal(JSON.parse(d.kept.daily).d, dec);
  await d.run(600); assert.equal(d.sent.length, 1, 'a clock that is hours ahead does not ask every minute');
  server = jan; await d.run(D.AGAIN / 1000);
  assert.equal(d.sent.length, 2); assert.equal(d.body().d, jan); assert.equal(d.body().f, 2);
  server = dec;
  const e = device({ now, kept: { daily: JSON.stringify({ d: dec - 1 }) }, reply });
  await e.run(20); assert.equal(e.sent.length, 2); assert.equal(e.body().d, dec); assert.equal(e.body().f, 0);
  assert.equal(JSON.parse(e.kept.daily).d, dec);
  const f = device({ now, reply: async () => ({ status: 409, json: async () => ({ d: dec }) }) });
  await f.run(20); assert.equal(f.sent.length, 2); assert.equal(JSON.parse(f.kept.daily).d, undefined);
});

test('the store refuses a different day without counting a visit or online sample', { skip: !sqlite }, async () => {
  const x = await store();
  assert.deepEqual(await x.say('/day', { ...VISIT, d: x.day + 1 }), { status: 409, j: { d: x.day } });
  assert.equal((await x.say('/day', { ...VISIT, d: x.day })).status, 200);
  assert.deepEqual(x.all('SELECT n FROM days'), [{ n: 1 }]); assert.deepEqual(x.all('SELECT n FROM hours'), [{ n: 1 }]);
});

test('two tabs reaching the threshold together check the marker inside the same lock', async () => {
  const queue = [], kept = {}, locks = { request(name, f) { queue.push([name, f]); return Promise.resolve(); } };
  const a = device({ kept, locks, fresh: true }), b = device({ kept, locks, fresh: true });
  await Promise.all([a.run(20), b.run(20)]);
  assert.equal(queue.length, 2); assert.equal(queue[0][0], queue[1][0]);
  assert.equal(a.sent.length + b.sent.length, 0);
  for (const [, f] of queue) await f();
  assert.equal(a.sent.length + b.sent.length, 1); assert.equal((a.sent.length ? a : b).body().f, 7);
  // a page that closes before the counter's number is there cannot wait for the lock
  const c = device({ locks: { request() { return new Promise(() => {}); } }, online: null }); await c.run(20); assert.equal(c.sent.length, 0);
  c.on.pagehide({}); assert.equal(c.sent.length, 1);
});

async function usageWithPatches(releases) {
  const today = D.dayOf(NOON), calls = [], box = { isConnected: true, addEventListener(k, f) { this[k] = f; } };
  const patches = [
    { v: '5.2.0', date: '2026-12-24', title: { en: 'Earlier' } },
    { v: '5.2.1', date: '2026-12-24', title: { en: 'Later' } },
    { v: '5.1.0', date: '2026-12-25', title: { en: 'Date only' } }
  ];
  const win = { document: {}, fetch: async (url, opts) => {
    if (url.endsWith('/days')) return { ok: true, json: async () => ({ today, from: today - 1, since: today - 1,
      daily: [], hours: [{ day: today, hour: 8, total: 5, mid: 42 }], stops: [], parts: [] }) };
    calls.push({ url, opts });
    if (url.endsWith('data/patches.json')) return { ok: true, json: async () => ({ patches }) };
    return releases();
  } };
  vm.runInNewContext(read('app/admin-days.js'), { window: win });
  await win.WCAdminDays.mount(box, { lang: () => 'en', esc: String, load: () => 'private-key' });
  await new Promise(setImmediate);
  return { calls, box, line: () => box.innerHTML.match(/<p class="add-say"[^>]*>(.*?)<\/p>/)[1].replace(/<[^>]+>/g, ' ') };
}

test('Usage assigns published releases to Korean days and compares local release and peak times', async () => {
  const early = '2026-12-24T15:00:00Z', late = '2026-12-24T23:30:00Z';
  const { box, line, calls } = await usageWithPatches(() => ({ ok: true, json: async () => [
    { tag_name: 'v5.2.0', published_at: early }, { tag_name: 'v5.2.1', published_at: late },
    { tag_name: 'v5.1.0', published_at: '2026-12-24' }
  ] }));
  assert.match(line(), /5\.2\.1.*Later.*5\.2\.0.*Earlier/);
  for (const stamp of [early, late, '2026-12-24T23:00:00Z']) assert.ok(line().includes(new Date(stamp).toTimeString().slice(0, 5)), line());
  assert.match(line(), /5\.1\.0[^:]*Date only/);
  assert.equal(calls.length, 2);
  assert.ok(calls.some(c => /^https:\/\/api\.github\.com\/repos\/CatsEye-EVE\/CatsEye\/releases\?/.test(c.url)));
  assert.doesNotMatch(JSON.stringify(calls), /private-key/);
  box.click({ target: { closest: () => ({ dataset: { add: 'day', i: '0' } }) } });
  assert.doesNotMatch(line(), /Earlier|Later|Date only/);
});

test('Usage keeps history dates without inventing a release time on rate limits or network failure', async () => {
  for (const fail of [() => ({ ok: false, status: 429 }), () => { throw Error('offline'); }]) {
    const { box, line } = await usageWithPatches(fail);
    assert.match(line(), /5\.1\.0.*Date only/);
    assert.doesNotMatch(line(), /Earlier|Later/);
    box.click({ target: { closest: () => ({ dataset: { add: 'day', i: '0' } }) } });
    assert.match(line(), /Earlier/); assert.match(line(), /Later/);
    assert.doesNotMatch(line(), /\d+:\d+/);
    assert.doesNotMatch(box.innerHTML, /role="status"/);
  }
});

test('Usage can refresh after broken JSON and after an incomplete answer', async () => {
  const bodies = ['{', '{}', JSON.stringify({ today: 20000, from: 19999, since: null, daily: [], hours: [], stops: [], parts: [] })];
  const win = { document: {}, fetch: async () => ({ ok: true, json: async () => JSON.parse(bodies.shift()) }) };
  vm.runInNewContext(read('app/admin-days.js'), { window: win });
  const box = { isConnected: true, addEventListener(k, f) { this[k] = f; } };
  await win.WCAdminDays.mount(box, { lang: () => 'en', esc: String, load: () => 'key' });
  for (let i = 0; i < 2; i++) {
    assert.match(box.innerHTML, /role="status"/); assert.match(box.innerHTML, /data-add="again"/);
    box.click({ target: { closest: () => ({ dataset: { add: 'again' } }) } });
    await new Promise(setImmediate);
  }
  assert.equal(bodies.length, 0); assert.doesNotMatch(box.innerHTML, /role="status"/);
});
