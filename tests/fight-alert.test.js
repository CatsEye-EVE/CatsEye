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

test('a click on the alert, or on the system notification, goes to that fight', () => {
  assert.match(js, /if \(go\) goAlert\(alertLog\.filter/);
  assert.match(js, /n\.onclick = function \(\) \{[\s\S]*?goAlert\(a\);/);
  const g = fn('goAlert');
  assert.match(g, /setView\('map'\)/);
  assert.match(g, /centerOn\(i, 6\)/);
  assert.match(g, /a\.fight && liveAt\(i\)\.fight\) \{ select\(i\); showLiveAt\(i\); \}/);
});

test('map fight plates use the tickers in place of A and B', () => {
  assert.match(fn('warRows'), /cells: \[teamTick\(b, n\) \? '\[' \+ teamTick\(b, n\) \+ '\]' : team\(n\)/);
});
