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
  assert.ok(/배/.test(T['ch.shareTip'][0]) && /ship/.test(T['ch.shareTip'][1]));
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
