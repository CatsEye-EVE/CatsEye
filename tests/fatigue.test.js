// app/fatigue.js: the waits and the fatigue along a jump route, and docking for ships that need a Keepstar
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../app/fatigue.js');
const { read } = require('./helpers');
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, (m || '') + ' ' + a + ' is not ' + b);

test('one carrier jump of 5 light years: an hour of fatigue and six minutes until the next', () => {
  const p = F.plan([5], {});
  assert.equal(p.wait, 0, 'the first jump does not wait');
  near(p.fat, 60); near(p.next, 6);
});

test('a chain of jumps: each waits for the one before, and both timers stop at their limits', () => {
  const p = F.plan([5, 5, 5, 5], {});
  near(p.steps[1].wait, 6); near(p.steps[1].fat, 300, 'five hours at most');
  near(p.steps[1].next, 6);
  near(p.steps[2].wait, 6); near(p.steps[2].next, 29.4);
  near(p.steps[3].wait, 29.4);
  near(p.wait, 41.4); near(p.fat, 300);
  assert.ok(F.plan(Array(12).fill(7), {}).steps.every((x) => x.next <= F.WAIT_MAX && x.fat <= F.FAT_MAX));
});

test('a jump freighter counts a tenth of the way, black ops a quarter', () => {
  const jf = F.plan([10, 10, 10], { mult: 0.1 });
  near(jf.steps[0].fat, 20); near(jf.steps[0].next, 2);
  near(jf.steps[1].fat, 36); near(jf.steps[1].next, 2);
  near(jf.wait, 4);
  near(F.plan([8], { mult: 0.25 }).fat, 30);
});

test('what is left at the start counts: fatigue makes the next wait longer, a running wait comes first', () => {
  const p = F.plan([5, 5], { fat: 200, wait: 12 });
  near(p.steps[0].wait, 12); near(p.steps[0].next, 18.8); near(p.steps[0].fat, 300);
  near(p.wait, 30.8);
  const bad = F.plan([NaN, 3], { fat: 'x', wait: -4, mult: 0 });
  assert.ok(isFinite(bad.fat) && isFinite(bad.wait) && bad.steps.length === 2);
  assert.deepEqual(F.plan([], {}).steps, []);
});

test('the wait left after the last jump, from what ESI tells', () => {
  const now = Date.UTC(2026, 11, 22, 12), min = 60000;
  near(F.waitLeft(now - 2 * min, now + 58 * min, now), 4, 'an hour of fatigue from a jump two minutes ago');
  near(F.waitLeft(now - 1 * min, now + 299 * min, now), 29, 'never over half an hour');
  assert.equal(F.waitLeft(now - 60 * min, now + 100 * min, now), 0);
  assert.equal(F.waitLeft(0, now, now), 0);
  assert.equal(F.waitLeft(now, now - min, now), 0);
  assert.deepEqual([F.hm(0), F.hm(5.2), F.hm(60), F.hm(299.5)], ['0:00', '0:06', '1:00', '5:00']);
});

test('ships that dock only at a Keepstar do not count stations or sovereignty', () => {
  const src = read('app/map.js'), cut = src.slice(src.indexOf('  function supers()'), src.indexOf('  function dockText('));
  const run = (ship) => {
    const state = { ship, dock: new Set([3, 4]), dockCoal: 'c' };
    const kind = new Function('state', cut + 'return { kind: dockKind, mark: canMarkDock };')(state);
    const sov = { a: { coal: { key: 'c' } } };
    return [{ id: 1, st: 2, canJump: true }, { id: 2, st: 0, sov, canJump: true }, { id: 3, st: 0, canJump: true }, { id: 4, st: 1, canJump: true }, { id: 5, st: 0, canJump: false }]
      .map((s) => [kind.kind(s), kind.mark(s)]);
  };
  assert.deepEqual(run('cap'), [['npc', false], ['coal', true], ['mine', true], ['npc', true], ['', false]]);
  assert.deepEqual(run('super'), [['', true], ['', true], ['mine', true], ['mine', true], ['', false]]);
});

test('jump freighters and Black Ops jump out of highsec, other capitals do not', () => {
  const src = read('app/map.js'), cut = src.slice(src.indexOf('  function canLaunch('), src.indexOf('  // busy = 100+'));
  const S = [{ canJump: true }, { canJump: false }, { canJump: false, noRoute: true }];
  const of = (ship) => new Function('S', 'state', 'isHigh', cut + 'return [0, 1, 2].map(canLaunch);')(S, { ship }, () => true);
  for (const ship of ['jf', 'blops']) assert.deepEqual(of(ship), [true, true, false], ship);
  for (const ship of ['cap', 'super', 'rorq']) assert.deepEqual(of(ship), [true, false, false], ship);
  // a tick box on the page only shows and hides: the way there, with its gates, stays the one worked out
  assert.match(src, /save\('show', state\.show\); renderMeasure\(state\.cp\)/);
});

test('the highsec launch instructions include the Black Ops option from the jump planner', () => {
  const ships = require('../app/i18n.js').ships;
  ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'].forEach((lang, i) => {
    const w = {};
    new Function('window', read('app/guide-' + lang + '.js'))(w);
    const steps = w.WCGuide[lang].sections.find(s => s.id === 'jump').steps;
    assert.ok(steps[2].includes(ships.blops[i]), lang);
  });
});
