'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

test('hidden feed updates check alerts and compact mode, then show cards immediately on return', () => {
  const map = read('app/map.js'), part = (a, b) => map.slice(map.indexOf(a), map.indexOf(b, map.indexOf(a)));
  const calls = [], mark = name => () => calls.push(name);
  let timer;
  const c = {
    document: { hidden: true }, gcTimer: 0, gcHidden: false, clearTimeout() {}, setTimeout(fn) { timer = fn; },
    liveOn: () => true, warLast: 0, war: { fights: [] }, plates: {}, follows: [], feedState: () => ({}),
    window: { WCFeed: { kills: () => [] }, WCWar: { battles: () => [], gangs: () => [] } },
    intelAlerts: { arrivals: () => new Set() }, keepFolded() {}, draw() {}, needNames() {}, $: () => null,
    alertCheck: mark('bookmarks'), meNearCheck: mark('near'), fightAlerts: mark('fight'), followAlerts: mark('follow'),
    compactDraw: mark('compact'), renderLive: mark('live'), renderFollow: mark('list'), renderLivePop: mark('pop')
  };
  vm.runInNewContext(part('  function gcShown()', '  // ---------- bookmark alerts') +
    part('  function warUpdate()', '  // ---- map ----'), c);
  c.gcChanged(-1);
  timer();
  assert.deepEqual(calls, ['bookmarks', 'near', 'fight', 'follow', 'compact']);
  calls.length = 0;
  c.document.hidden = false;
  c.gcShown();
  assert.deepEqual(calls, ['live', 'list', 'pop']);
});
