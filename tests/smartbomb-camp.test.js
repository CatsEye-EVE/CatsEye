'use strict';
// Smartbomb camps: the gate feed flags a kill made with a smartbomb, one such kill makes a gate a camp for 30 minutes,
// and a route names smartbomb and bubble camps on its way.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

async function gateRows(attackers) {
  const db = {}, timers = new Map();
  let key = 0;
  const ctx = { module: { exports: {} }, window: { addEventListener: () => {} },
    setTimeout: (fn, delay) => { timers.set(++key, { fn, delay }); return key; }, clearTimeout: (k) => timers.delete(k),
    setInterval: () => 1, clearInterval: () => {} };
  vm.runInNewContext(read('app/killfeed.js'), ctx);
  const f = ctx.module.exports, now = Date.now();
  f.init({ now: () => now, get: (k) => db[k], set: (k, v) => { db[k] = structuredClone(v); }, keep: () => true,
    fetch: async (u) => {
      const body = u.endsWith('sequence.json') ? { sequence: 9 } : { sequence_id: 10, killmail_id: 800, uploaded_at: now / 1000,
        esi: { killmail_time: new Date(now).toISOString(), solar_system_id: 30005196,
          victim: { ship_type_id: 670, position: { x: 1, y: 2, z: 3 } }, attackers },
        zkb: { locationID: 50001248, npc: false } };
      return { ok: true, status: 200, json: async () => body };
    } });
  f.start();
  timers.values().next().value.fn();
  await new Promise((resolve) => setImmediate(resolve));
  const rows = JSON.parse(JSON.stringify(f.rows()));
  f.stop();
  return rows;
}

test('a gate kill by a smartbomb carries flag 4, a gun kill does not', async () => {
  const sb = await gateRows([{ character_id: 91, ship_type_id: 24692, weapon_type_id: 1547 }]);
  assert.equal(sb.length, 1);
  assert.equal(sb[0][9] & 4, 4);
  assert.equal(sb[0][9] & 2, 2);   // the victim was a pod
  const gun = await gateRows([{ character_id: 91, ship_type_id: 24692, weapon_type_id: 3001 }]);
  assert.equal(gun[0][9] & 4, 0);
});

function summary() {
  const src = read('app/map.js'), m = /  function gateSummary\(g\) \{[\s\S]*?\n  \}\n/.exec(src);
  const ctx = { sgInfo: {}, GATE_KM: 300, Date };
  vm.runInNewContext(m[0] + '; this.gateSummary = gateSummary;', ctx);
  return ctx.gateSummary;
}

test('one smartbomb kill makes a gate a camp for 30 minutes; a lone gun kill does not', () => {
  const gs = summary(), now = Date.now();
  const kill = (ago, sb) => ({ t: now - ago * 60000, p: null, att: [1], bubble: false, pod: true, sb });
  assert.equal(gs({ sg: 1, list: [kill(10, false)] }).hot, false);
  const one = gs({ sg: 1, list: [kill(10, true)] });
  assert.equal(one.hot, true);
  assert.equal(one.sb, 1);
  assert.equal(gs({ sg: 1, list: [kill(45, true)] }).hot, false);   // older than 30 min: amber, still listed for the route
  assert.ok(gs({ sg: 1, list: [kill(45, true)] }).sbLast > 0);
});

test('the route summary names smartbomb and bubble camps, with texts in every language', () => {
  const src = read('app/route-view.js'), i18n = read('app/i18n.js');
  const route = /function routeCamps\(r\) \{[\s\S]*?\n    \}\n/.exec(src)[0];
  assert.match(route, /t\('gc\.sbRoute'\)/);
  assert.match(route, /t\('gc\.sbNote'\)/);
  assert.match(route, /t\('gc\.bubbleRoute'\)/);
  assert.match(route, /campKinds\(h\[2\]\)/);
  for (const k of ['gc.sb', 'gc.sbRoute', 'gc.sbNote', 'gc.bubbleRoute', 'gc.bubbleNote']) {
    const row = new RegExp("'" + k.replace('.', '\\.') + "': \\[((?:'(?:[^'\\\\]|\\\\.)*',?\\s*){7})\\]").exec(i18n);
    assert.ok(row, k + ' has 7 languages');
  }
  for (const l of ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr']) assert.match(read('app/guide-' + l + '.js'), /HIC/, l + ' guide explains bubble camps');
});

test('a later unrelated kill must not change the last dictor sighting', () => {
  const now = Date.now();
  const gate = summary()({sg: 1, list: [
    {t: now, att: [11]}, {t: now - 120000, att: [12], bubble: true},
    {t: now - 180000, att: [13], bubble: true}
  ]});
  assert.equal(gate.last, now);
  assert.equal(gate.bubbleLast, now - 120000);
});
