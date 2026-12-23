// app/opinsight.js: chances for the next fight, the chance of a fight soon, and what sets a pilot apart (synthetic data only)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');

function load(files) {
  const ctx = { console }; ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  files.forEach((f) => vm.runInContext(read(f), ctx));
  return ctx;
}
const I = load(['app/opinsight.js']).WCInsight, j = (x) => JSON.parse(JSON.stringify(x));
const GROUP = { 587: 25, 22456: 541, 670: 29, 19720: 485, 22428: 898, 17478: 463, 638: 27 }, group = (ty) => GROUP[ty] || 0;
const ME = 1, NOW = Date.parse('2026-12-20T12:00:00Z') / 1000, sum = (a) => a.reduce((s, x) => s + x, 0);
let id = 1;
const at = (d, h) => new Date((NOW - d * 86400 + (h || 0) * 3600) * 1000).toISOString();
const pilot = (c, ty, dmg, fb, corp) => ({ character_id: c, corporation_id: corp || 10, ship_type_id: ty, damage_done: dmg, final_blow: !!fb });
const crowd = (n, corp) => Array.from({ length: n }, (_, i) => pilot(100 + i, 587, 10, 0, corp));
const kill = (t, sys, hull, others, victim) => ({ killmail_id: id++, killmail_time: t, solar_system_id: sys, victim: { character_id: 9, corporation_id: 90, ship_type_id: victim || 587 }, attackers: [pilot(ME, hull, 50, 1)].concat(others || []), zkb: { npc: false } });
const loss = (t, sys, hull) => ({ killmail_id: id++, killmail_time: t, solar_system_id: sys, victim: { character_id: ME, corporation_id: 10, ship_type_id: hull }, attackers: [pilot(9, 587, 10, 1, 90)] });

test('fights, not killmails, and only the pilot\'s own side counts as capitals and black ops', () => {
  const kms = [kill(at(1), 5, 587, [pilot(20, 19720, 5)]), kill(at(1, 0.2), 5, 587, [pilot(21, 22428, 5, 0, 90)]), loss(at(1, 0.3), 5, 670), Object.assign(kill(at(2), 5, 587), { zkb: { npc: true } })];
  const rows = I.rowsOf(kms, ME, group), F = I.fights(rows, group);
  assert.strictEqual(rows.length, 3, 'NPC killmails are left out');
  assert.strictEqual(F.length, 1);
  assert.deepStrictEqual(j(rows.map((r) => [r[6], r[7]])), [[1, 0], [0, 0], [0, 0]], 'a black ops of another corporation is not on their side');
  assert.strictEqual(F[0].ship, 0, 'an own pod is no ship lost');
  assert.strictEqual(I.fights(I.rowsOf([loss(at(3), 6, 670)], ME, group), group).length, 0, 'an own pod alone is no fight');
});

test('chances: sums of one, pulled toward everyone when the record is short, following it when long', () => {
  const big = (n) => Array.from({ length: n }, (_, i) => kill(at(1 + i * 0.5), 5, 587, crowd(40)));
  assert.strictEqual(I.next(I.fights(I.rowsOf(big(4), ME, group), group), NOW, group), null, 'under five fights: nothing');
  const few = I.next(I.fights(I.rowsOf(big(5), ME, group), group), NOW, group), many = I.next(I.fights(I.rowsOf(big(60), ME, group), group), NOW, group);
  [few, many].forEach((x) => ['size', 'cap', 'blops', 'prey'].forEach((k) => assert.ok(Math.abs(sum(x[k]) - 1) < 1e-9, k)));
  assert.ok(few.size[4] > I.MIX.size.base[4] && few.size[4] < 0.75 && many.size[4] > 0.9, 'five big fights are not a certainty, sixty nearly are');
  assert.ok(few.size[0] > 0, 'nothing is impossible');
  assert.strictEqual(few.grow, undefined, 'no small starts, nothing said about growing');
});

test('the chance of a fight soon rises with lately and often, and falls with silence', () => {
  const F = (days) => I.fights(I.rowsOf(days.map((d) => kill(at(d, 1), 5, 587)), ME, group), group);
  const busy = F([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), rare = F([9, 14, 19, 24, 29]);
  [3, 24].forEach((h) => { const a = I.seen(busy, NOW, h), b = I.seen(rare, NOW, h); assert.ok(a > b && a < 1 && b > 0, h + ' h: ' + a + ' ' + b); });
  assert.ok(I.seen(busy, NOW, 24) > I.seen(busy, NOW, 3), 'a day holds more than three hours');
  assert.strictEqual(I.seen(F([40, 41, 42, 43, 44]), NOW, 24), null, 'a month of silence: no number');
});

test('traits: places among all pilots, at most five, one per habit', () => {
  const kms = Array.from({ length: 40 }, (_, i) => kill(at(1 + i * 2, i % 5), 30000142 + i, 22456, crowd(3), i % 2 ? 17478 : 638));
  const T = I.traits(I.fights(I.rowsOf(kms, ME, group), group), NOW, group);
  assert.ok(T.list.length && T.list.length <= 5);
  const dic = T.list.filter((x) => x.k === 'dic')[0];
  assert.ok(dic && dic.top === 1 && dic.v === 1 && dic.avg < 0.1, 'always in an interdictor');
  T.list.forEach((x, i) => { assert.ok(x.top <= 10 && x.keep >= 0.6); if (i) assert.ok(x.top >= T.list[i - 1].top, 'rarest first'); });
  assert.ok(!(T.list.some((x) => x.k === 'final') && T.list.some((x) => x.k === 'dmg')));
  assert.deepStrictEqual(j(I.traits(I.fights(I.rowsOf(kms.slice(0, 6), ME, group), group), NOW, group)), { n: 6, list: [] }, 'under ten fights: none');
  Object.values(I.TRAITS).forEach((t) => assert.ok(t[2] >= 0.6, 'only measures that last'));
});

test('the 30-day trend needs records that reach back far enough', () => {
  const kms = [1, 2, 3, 40, 50].map((d) => kill(at(d), 5, 587));
  assert.strictEqual(I.analyse(kms, ME, group, NOW, false).trend, null, 'the page may start in the middle');
  assert.deepStrictEqual(j(I.analyse(kms, ME, group, NOW, true).trend), { now: 3, was: 2 });
  assert.strictEqual(I.analyse([], ME, group, NOW, true), null);
});

test('the board: findings first, chances beside the average, notes behind a labelled "?", EVE time in every language', () => {
  const ctx = load(['app/i18n.js', 'app/oprisk.js', 'app/opinsight.js', 'app/opintel.js']), O = ctx.WCOpIntel, TX = ctx.WCText;
  const say = (n) => function (k) { const a = arguments; return String(TX[k] ? TX[k][n] : k).replace(/\{(\d)\}/g, (_, i) => (a[+i + 1] == null ? '' : a[+i + 1])); };
  const kms = Array.from({ length: 30 }, (_, i) => kill(at(1 + i), 30000142, 22456, crowd(3)));
  const ships = { group, rows: {}, name: () => '', groupName: () => '' };
  const r = O.analyze('character', ME, { info: { name: 'Pilot' } }, kms, NOW * 1000, ships);
  r.names = {}; r.ins = ctx.WCInsight.analyse(kms, ME, group, NOW, true);
  const page = (l, n) => O.render(r, { t: say(n), lang: () => l, num: String, ago: () => '', sysLink: () => 'Jita' });
  const ko = page('ko', 0), board = ko.slice(ko.indexOf('opi-s-insight'), ko.indexOf('opi-grid'));
  assert.ok(ko.indexOf('opi-s-insight') < ko.indexOf('opi-s-hours'), 'ahead of the records');
  assert.ok(board.includes('2~4명') && board.includes('인터딕터') && board.includes('상위 1%') && board.includes('24시간 내 교전') && /평균 \d+%/.test(board));
  assert.ok(board.includes('<details class="tip opi-help"><summary>예측 방법</summary>') && !/undefined|NaN|opi\./.test(board));
  // bars of one list share a scale: the lengths stand to each other as the numbers do
  board.split('<ul class="opi-odds">').slice(1).forEach((part) => {
    const b = [...part.split('</ul>')[0].matchAll(/<b>(\d+)%<\/b><span class="opi-odd"><i style="width:([\d.]+)%/g)].map((m) => [+m[1], +m[2]]).filter((x) => x[0] >= 5);
    b.forEach((x) => assert.ok(Math.abs(x[1] / b[0][1] - x[0] / b[0][0]) < 0.12, 'bar ' + x + ' beside ' + b[0]));
  });
  assert.ok(!/<summary>(도움말|설명)<\/summary>/.test(ko), 'every "?" says what it explains');
  // the hours of an analysis are EVE time whatever the language (owner, 2026-12-23); how a language writes them stays its own
  assert.ok(/11시~14시|10시~13시|12시~15시/.test(ko) && ko.includes(TX['opi.eve'][0]) && !/한국 시간|KST/.test(ko), 'EVE time in Korean');
  assert.ok(/1[0-3]–1[3-5] Uhr/.test(page('de', 4)) && /1[0-3]:00/.test(page('en', 1)) && !/JST|日本時間/.test(page('ja', 3)));
  assert.ok(page('ja', 3).includes('2026年12月') && page('fr', 6).includes('2026'));
  assert.ok(!O.render(Object.assign({}, r, { ins: null }), { t: say(0), lang: () => 'ko', num: String, ago: () => '', sysLink: () => '' }).includes('opi-s-insight'), 'a report saved before the board still shows');
});
