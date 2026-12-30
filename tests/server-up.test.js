// "The server is up" (app/server-up.js): when it is told and when not, with the answers of ESI /status played back
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const U = require('../app/server-up'), T = require('../app/i18n.js');

const MIN = 60000, DT = Date.parse('2026-12-30T11:00:00Z'), at = (s) => Date.parse('2026-12-30T' + s + 'Z');
const YESTERDAY = Date.parse('2026-12-29T11:03:10Z');
const up = (start) => ({ up: true, start, players: 1500 }), err = { err: true }, vip = { vip: true }, none = {};
// a page open from..to, asking whenever it wants to (the timer runs every tick ms); server(now) is what ESI would say
function run(from, to, server, o = {}) {
  const w = U.watch(from, 0), told = []; let asked = 0;
  for (let now = from; now <= to; now += o.tick || 10000) {
    if (o.asleep && now > o.asleep[0] && now < o.asleep[1]) continue;
    if (now < w.next(now)) continue;
    asked++;
    const news = w.see(server(now), now);
    if (news) told.push([new Date(now).toISOString().slice(11, 19), new Date(news.start).toISOString().slice(11, 19)]);
  }
  return { told, asked };
}
const day = (open, start = open) => (now) => (now < DT ? up(YESTERDAY) : now < open ? err : up(start));

test('an ordinary downtime is told once, within half a minute, and costs few requests', () => {
  const r = run(at('08:00:00'), at('23:00:00'), day(at('11:04:00'), at('11:03:17')));
  assert.deepEqual(r.told, [['11:04:00', '11:03:17']]);
  assert.ok(r.asked < 20, String(r.asked));
});
test('a page left open for days tells every day, and asks nothing outside of downtime', () => {
  const D = 1440 * MIN, server = (now) => { const dt = U.downtime(now), s = dt + 4 * MIN; return now < s ? err : up(s); };
  const r = run(DT - 3 * D + 60 * MIN, DT + 60 * MIN, server);
  assert.equal(r.told.length, 3);
  assert.ok(r.asked < 60, String(r.asked));
  const w = U.watch(at('15:00:00'), 0); w.see(up(at('11:03:17')), at('15:00:00'));
  assert.equal(w.next(at('15:00:10')), DT + D + MIN);
});
test('a long downtime is waited out, more slowly after an hour', () => {
  const r = run(at('08:00:00'), at('23:00:00'), day(at('16:30:00')));
  assert.equal(r.told.length, 1);
  assert.match(r.told[0][0], /^16:30:/);
  assert.ok(r.asked < 460, String(r.asked));
});
test('CCP getting in first is not an opening; the moment it opens to all is, even with an old start', () => {
  const r = run(at('10:30:00'), at('14:00:00'), (now) => (now < DT ? up(YESTERDAY) : now < at('11:10:00') ? err : now < at('12:20:00') ? vip : up(at('11:09:00'))));
  assert.equal(r.told.length, 1);
  assert.match(r.told[0][0], /^12:20:/);
});
test('late copies of the old answer during downtime are not an opening', () => {
  const r = run(at('10:30:00'), at('14:00:00'), (now) => (now < DT ? up(YESTERDAY) : now < at('11:20:00') ? (now / 10000 % 3 ? err : up(YESTERDAY)) : up(at('11:19:30'))));
  assert.equal(r.told.length, 1);
  assert.equal(r.told[0][1], '11:19:30');
  // the same for a page opened in the middle of it, also between CCP's own time and the opening
  const s = run(at('11:05:00'), at('14:00:00'), (now) => (now < at('11:20:00') ? (now / 10000 % 3 ? vip : up(YESTERDAY)) : up(at('11:06:00'))));
  assert.deepEqual(s.told.map((x) => x[1]), ['11:06:00']);
});
test('down again right after the opening: the second opening is told too, a blip with the same start is not', () => {
  const twice = run(at('10:30:00'), at('14:00:00'), (now) => (now < DT ? up(YESTERDAY) : now < at('11:04:00') ? err : now < at('11:08:00') ? up(at('11:03:30')) : now < at('11:40:00') ? err : up(at('11:39:30'))));
  assert.deepEqual(twice.told.map((x) => x[1]), ['11:03:30', '11:39:30']);
  const blip = run(at('10:30:00'), at('14:00:00'), (now) => (now < DT ? up(YESTERDAY) : now < at('11:04:00') || (now > at('11:08:00') && now < at('11:12:00')) ? err : up(at('11:03:30'))));
  assert.equal(blip.told.length, 1);
});
test('opened after downtime: silent, also when the first answers fail', () => {
  assert.deepEqual(run(at('11:10:00'), at('23:00:00'), day(at('11:04:00'))).told, []);
  assert.deepEqual(run(at('15:00:00'), at('23:00:00'), (now) => (now < at('15:03:00') ? err : up(at('11:04:00')))).told, []);
  assert.deepEqual(run(at('15:00:00'), at('23:00:00'), (now) => (now < at('15:03:00') ? none : up(at('11:04:00')))).told, []);
});
test('opened during downtime: told, whether ESI refuses or cannot be reached', () => {
  for (const x of [err, none, vip]) assert.equal(run(at('11:02:00'), at('14:00:00'), (now) => (now < at('11:06:00') ? x : up(at('11:05:40')))).told.length, 1);
});
test('a day without downtime says nothing and comes to rest', () => {
  const r = run(at('08:00:00'), at('23:00:00'), () => up(YESTERDAY));
  assert.deepEqual(r.told, []);
  assert.ok(r.asked < 200, String(r.asked));
});
test('asleep through the opening: news for half an hour, not after that', () => {
  const s = day(at('11:04:00'));
  assert.equal(run(at('08:00:00'), at('23:00:00'), s, { asleep: [at('10:00:00'), at('11:20:00')] }).told.length, 1);
  assert.equal(run(at('08:00:00'), at('23:00:00'), s, { asleep: [at('10:00:00'), at('13:00:00')] }).told.length, 0);
});
test('a hidden tab whose timer runs once a minute is at most a minute late', () => {
  assert.deepEqual(run(at('08:00:00'), at('23:00:00'), day(at('11:04:10'), at('11:03:17')), { tick: MIN }).told, [['11:05:00', '11:03:17']]);
});
test('what ESI says is read with care', () => {
  assert.deepEqual(U.read({ start_time: '2026-12-30T11:03:17Z', players: 18821, vip: false }), { up: true, start: at('11:03:17'), players: 18821 });
  assert.deepEqual(U.read({ start_time: '2026-12-30T11:03:17Z', players: 3, vip: true }), { vip: true });
  for (const x of [null, {}, { error: 'Timeout contacting tranquility' }, { start_time: 'soon' }]) assert.deepEqual(U.read(x), {});
});
test('switched off nothing is asked; a second window shows it without a second notification', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: at('11:02:00') });
  let on = false, told = 0, asked = 0; const out = [];
  const api = { on: () => on, get: async () => { asked++; if (Date.now() < at('11:05:00')) throw new Error('ESI 502'); return { start_time: '2026-12-30T11:04:30Z', players: 9, vip: false }; }, told: () => told, tell: (x, again) => { out.push(again); told = x.start; } };
  const pages = [U.start(api), U.start(api)];
  const pass = async (ms) => { for (let i = 0; i < ms; i += 10000) { t.mock.timers.tick(10000); await new Promise((r) => setImmediate(r)); } };
  await pass(MIN);
  assert.equal(asked, 0);
  on = true; await pass(5 * MIN);
  assert.deepEqual(out, [false, true]);
  const before = asked; on = false; await pass(1440 * MIN);
  assert.equal(asked, before);
  pages.forEach((p) => p.stop());
});
test('the switch is in the settings, off at first, moves between devices, and the texts name it as it is', () => {
  const map = read('app/map.js');
  assert.match(map, /load\('srvAlert', false\) === true/);
  assert.equal(map.match(/srvStart\(\);/g).length, 1);
  assert.match(read('app/sync.js'), /'srvAlert'/); assert.match(read('app/ledger.js'), /'srvAlert'/);
  ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'].forEach((l, i) => {
    const g = read(`app/guide-${l}.js`);
    assert.ok(g.includes('<b>' + T['srv.toggle'][i] + '</b>'), l);
    assert.ok(g.includes('<b>' + T['aw.srv'][i] + '</b>'), l);
  });
});
