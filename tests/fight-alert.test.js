// big-fight alerts: tickers beside the title, a click that goes to the fight, plates named by tickers
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const js = read('app/map.js');
const css = read('app/map.css');
const fn = (name) => { const m = new RegExp('\\n  function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}|\\n  function ' + name + '\\([^)]*\\) \\{.*\\}').exec(js); assert.ok(m, name); return m[0]; };

function teams(lang, tickers, kinds) {
  const src = ['team', 'sideTick', 'teamTick', 'teamName', 'fightTag'].map(fn).join('\n');
  const T = { 'war.team': { ko: '{0}팀', en: 'Team {0}' }, 'war.vs': { ko: 'vs', en: 'vs' } };
  const t = (k, a) => T[k][lang].replace('{0}', a);
  const asked = [];
  // eslint-disable-next-line no-new-func
  const make = new Function('t', 'lang', 'kindOf', 'tickerOf', 'needNames', src + '\nreturn { teamTick: teamTick, fightTag: fightTag };');
  return { asked, f: make(t, lang, (id) => kinds[id] || '', (id) => tickers[id] || '', (ids) => asked.push(...ids)) };
}
const fight = { sides: [{ groups: [{ id: 1 }, { id: 3 }] }, { groups: [{ id: 2 }] }] };

test('the alert names each team by its biggest group: A팀[CONDI] vs B팀[FRT]', () => {
  const { f } = teams('ko', { 1: 'CONDI', 2: 'FRT', 3: 'XX' }, { 1: 'alliance', 2: 'alliance', 3: 'corporation' });
  assert.strictEqual(f.fightTag(fight), 'A팀[CONDI] vs B팀[FRT]');
  assert.strictEqual(f.teamTick(fight, 1), 'FRT');
  assert.strictEqual(teams('en', { 1: 'CONDI', 2: 'FRT' }, { 1: 'alliance', 2: 'alliance' }).f.fightTag(fight), 'Team A [CONDI] vs Team B [FRT]');
});

test('without a ticker, or with the same one on both sides, the teams stay A and B', () => {
  assert.strictEqual(teams('ko', {}, { 1: 'alliance', 2: 'alliance' }).f.fightTag(fight), 'A팀 vs B팀');
  assert.strictEqual(teams('ko', { 1: 'X', 2: 'X' }, { 1: 'alliance', 2: 'alliance' }).f.fightTag(fight), 'A팀 vs B팀');
  const r = teams('ko', { 1: 'CONDI' }, { 1: 'alliance' });
  assert.strictEqual(r.f.fightTag(fight), 'A팀[CONDI] vs B팀');
  assert.ok(r.asked.length && r.asked.every((id) => id === 2), 'an unknown group asks ESI what it is');
});

test('the alert shows the tag on the right of its title and drops the group names from the text', () => {
  assert.match(js, /<span class="al-head"><b>' \+ esc\(a\.title\) \+ '<\/b>' \+ \(a\.tag \? '<em class="al-tag">/);
  assert.match(fn('fightNotify'), /tag: fightTag\(b\),\s*body: warTag\(b\) \+ '\\n' \+ warSay\(b\)/);
  assert.ok(!/sideNames\(b\.sides\[0\], 1\)/.test(js));
  assert.match(css, /\.alert-go \.al-tag \{ margin-left: auto;/);
});

test('a click on the alert, or on the system notification, goes to that fight', async () => {
  assert.match(js, /if \(go\) goAlert\(alertLog\.filter/);
  const actions = [];
  let notification;
  const browser = {
    WCAlertDelivery: require('../app/alert-delivery'),
    focus: () => actions.push('focus'),
    Notification: class {
      static permission = 'granted';
      constructor() { notification = this; }
      close() { actions.push('close'); }
    }
  };
  const ctx = {
    window: browser, alertLog: [], renderAlerts() {}, dcHook: () => '', dcSend() {}, load: (k, d) => d,
    curView: 'mkt', setView: v => actions.push(v), setTimeout: fn => fn(),
    centerOn: (i, zoom) => actions.push(['center', i, zoom]), liveAt: () => ({fight: true}),
    select: i => actions.push(['select', i]), showLiveAt: i => actions.push(['fight', i])
  };
  require('node:vm').runInNewContext(js.slice(js.indexOf('  var delivery;'), js.indexOf('  function askNotify()')), ctx);
  ctx.notify({key:'fight:36', title:'Fight', i:36, fight:1});
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(notification);
  notification.onclick();
  assert.deepStrictEqual(actions, ['focus', 'map', ['center',36,6], ['select',36], ['fight',36], 'close']);
});

test('map fight plates use the tickers in place of A and B', () => {
  assert.match(fn('warRows'), /cells: \[teamTick\(b, n\) \? '\[' \+ teamTick\(b, n\) \+ '\]' : team\(n\)/);
});

test('folding a plate consumes the tap, leaving its body and the uncovered map selectable', () => {
  const events = {}, selected = [], fight = {};
  const canvas = {
    addEventListener(type, callback) { events[type] = callback; },
    setPointerCapture() {}, classList: { remove() {} }
  };
  const plates = [{ r: [10, 10, 190, 70], closeSize: 24, i: 36, fight }];
  const bind = new Function('canvas', 'plates', 'select', `
    const pointers = new Map(), local = e => e, pick = () => 37;
    const closeMenu = () => {}, setSheet = () => {}, openLivePop = () => {}, liveFightAt = () => false;
    let downAt, pressTimer, pinch, drawPtr, drawReady;
    function draw() { plates[0].r = plates[0].fight.folded ? [100,46,124,70] : [10,10,190,70]; }
    ${fn('plateAt')}
    ${fn('bindCanvas')}
    bindCanvas();
  `);
  bind(canvas, plates, i => selected.push(i));
  function tap(x, y, type = 'pointerup') {
    const e = { pointerId: 1, pointerType: 'touch', x, y };
    events.pointerdown(e);
    events[type]({ ...e, type });
  }
  tap(178, 22, 'pointercancel');
  tap(178, 52);
  assert.deepEqual(selected, [36]);
  tap(178, 22);
  assert.strictEqual(fight.folded, true);
  assert.deepEqual(selected, [36]);
  tap(60, 42);
  assert.deepEqual(selected, [36, 37]);
  tap(112, 58);
  assert.strictEqual(fight.folded, false);
  tap(60, 42);
  assert.deepEqual(selected, [36, 37, 36]);
});

test('folding follows a fight through backfill and fresh kills, then expires', () => {
  const keep = new Function(fn('keepFolded') + '\nreturn keepFolded;')();
  const fight = (...ids) => ({ sys: 36, ids, active: true });
  const previous = { ...fight(2, 3), folded: true };
  const refreshed = fight(1, 2, 3, 4), next = fight(5, 6);
  keep([previous], [refreshed, next]);
  assert.strictEqual(refreshed.folded, true);
  assert.ok(!next.folded);
  const ended = { ...fight(1, 2, 3, 4), active: false };
  keep([refreshed], [ended]);
  assert.ok(!ended.folded);
});

test('the visible toggle controls the refreshed fight before the next paint', () => {
  const keep = new Function(fn('keepFolded') + '\nreturn keepFolded;')();
  for (const folded of [true, false]) {
    const old = { active: true, ids: [1, 2], folded };
    const plate = { fight: old };
    const fresh = { active: true, ids: [1, 2, 3] };
    keep([old], [fresh], [plate]);
    assert.equal(plate.fight, fresh);
    plate.fight.folded = !plate.fight.folded;
    assert.equal(fresh.folded, !folded);
  }
});
