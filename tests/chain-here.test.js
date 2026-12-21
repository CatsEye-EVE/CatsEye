// app/chain.js: who is in a system, mine and the room's, with their ships; the system panel in two tabs
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const chain = require('../app/chain.js');
const T = require('../app/i18n.js');
const { read } = require('./helpers.js');

test('a room member\'s characters are checked and capped', () => {
  assert.strictEqual(chain.cleanWhere(null), null);
  assert.strictEqual(chain.cleanWhere({}), null);
  const w = chain.cleanWhere([
    { i: 90000001, n: 'Pilot\u0007 One', s: 31000123, t: 11176 },
    { i: 90000001, n: 'twice', s: 31000123, t: 0 },        // the same character again
    { i: 'x', n: 'bad id', s: 31000123 },
    { i: 90000002, n: 'no system' },
    { i: 90000003, n: 'A'.repeat(80), s: 30000142, t: -5 },
    null
  ]);
  assert.deepStrictEqual(w.map((c) => c.i), [90000001, 90000003]);
  assert.strictEqual(w[0].n, 'Pilot One');
  assert.strictEqual(w[0].t, 11176);
  assert.strictEqual(w[1].n.length, 40);
  assert.strictEqual(w[1].t, 0);
  const many = Array.from({ length: 100 }, (_, k) => ({ i: 90000100 + k, n: 'p' + k, s: 30000142, t: 0 }));
  assert.strictEqual(chain.cleanWhere(many).length, chain.HERE_MAX);
});

test('a system lists my characters first, then the room\'s, each once, and forgets old room news', () => {
  const at = 1e12;
  const mine = [
    { id: 1, name: 'Meowing', sys: 31000123, ship: 670, online: true },
    { id: 2, name: 'Alt', sys: 31000123, ship: 0, online: false },        // logged off
    { id: 3, name: 'Far', sys: 30000142, ship: 587, online: true }
  ];
  const room = {
    u1: { who: 'Kim', at: at - 10000, w: [{ i: 7, n: 'Corp Mate', s: 31000123, t: 11176 }, { i: 1, n: 'Meowing', s: 31000123, t: 670 }] },
    u2: { who: 'Lee', at: at - chain.HERE_MS - 1, w: [{ i: 8, n: 'Gone', s: 31000123, t: 0 }] }
  };
  const here = chain.hereList(mine, room, 31000123, at);
  assert.deepStrictEqual(here.map((c) => [c.id, c.mine, c.ship, c.who]), [[1, true, 670, ''], [7, false, 11176, 'Kim']]);
  assert.deepStrictEqual(chain.hereList(mine, room, 30002187, at), []);
});

test('the panel texts say "in this system", not "my characters", in every language', () => {
  ['ch.chars', 'ch.tabBase', 'ch.tabNow', 'ch.noOne', 'ch.hereHint', 'ch.fromRoom'].forEach((k) => {
    assert.ok(Array.isArray(T[k]) && T[k].length === 7 && T[k].every(Boolean), k);
  });
  assert.strictEqual(T['ch.chars'][0], '이 성계에 있는 캐릭터');
  assert.ok(!/내 캐릭터/.test(T['ch.chars'][0]));
  assert.ok(T['ch.fromRoom'].every((s) => s.includes('{0}')));
  // the share tip and the guide say that characters and ships go to the room too
  assert.match(T['ch.shareTip'][0], /이름.*ID.*위치.*함선/);
  assert.match(T['ch.shareTip'][1], /names.*IDs.*locations.*ships/);
  assert.ok(/현재 상황/.test(read('app/guide-ko.js')) && /Right now/.test(read('app/guide-en.js')));
});

test('the system panel has a basics tab and a right-now tab, and the room gets where my characters are', () => {
  const src = read('app/chain.js');
  assert.ok(/data-tab="base"/.test(src) && /data-tab="now"/.test(src));
  assert.ok(/api\.save\('chainTab'/.test(src) && /api\.load\('chainTab'/.test(src));
  assert.ok(/s\.w = myWhere\(\)/.test(src), 'the chain message carries the characters');
  assert.ok(/roomSend\(\{ v: 1, w: /.test(src), 'a move goes out on its own');
  assert.ok(/images\.evetech\.net\/types\/' \+ \(\+id\) \+ '\/render/.test(src), 'ship picture');
  assert.ok(/typeName: function \(id\) \{ loadShips\(\); return typeName\(id\); \}/.test(read('app/map.js')));
});

test('100 % on the zoom label is the size that used to read 68 %', () => {
  assert.strictEqual(chain.Z_BASE, 0.68);
  assert.strictEqual(chain.zoomPct(0.68), 100);
  assert.strictEqual(chain.zoomPct(1), 147);          // a zoom saved before keeps its look and gets the new number
  assert.ok(chain.Z_MIN < chain.Z_BASE && chain.Z_BASE < chain.Z_MAX);
  assert.ok(/narrow\(\) \? 0\.8 : Z_BASE/.test(read('app/chain.js')), 'a new desktop starts at the new 100 %');
});

test('the zoom buttons step to 125 % and 150 % and on up, and back down', () => {
  assert.strictEqual(chain.zoomStep(100, 1), 110);
  assert.strictEqual(chain.zoomStep(110, 1), 125);
  assert.strictEqual(chain.zoomStep(125, 1), 150);
  assert.strictEqual(chain.zoomStep(150, -1), 125);
  assert.strictEqual(chain.zoomStep(137, -1), 125);     // after a wheel zoom the next press lands on a round step
  assert.strictEqual(chain.zoomStep(250, 1), 250);
  assert.strictEqual(chain.zoomStep(60, -1), 60);
  chain.Z_STEPS.forEach((p) => {
    const z = p * chain.Z_BASE / 100;
    assert.ok(z >= chain.Z_MIN - 0.01 && z <= chain.Z_MAX + 1e-9, p + ' % fits the zoom range');
    assert.strictEqual(chain.zoomPct(Math.round(z * 1000) / 1000), p, p + ' % reads back as ' + p);
  });
});

test('the board can hide its grid dots and take another background, in every language', () => {
  ['ch.grid', 'ch.gridTip', 'ch.bg'].concat(Object.keys(chain.BGS).map((k) => 'ch.bg.' + (k || 'theme'))).forEach((k) => {
    assert.ok(Array.isArray(T[k]) && T[k].length === 7 && T[k].every(Boolean), k);
  });
  assert.ok(chain.BGS.gray && chain.BGS[''] === null);
  const css = read('app/map.css'), src = read('app/chain.js');
  assert.ok(/\.ch-board\.nogrid \{ background-image: none; \}/.test(css));
  assert.ok(/background-color: var\(--chbg, var\(--bg\)\)/.test(css));
  assert.ok(/api\.save\('chainLook'/.test(src) && /api\.load\('chainLook'/.test(src));
});
