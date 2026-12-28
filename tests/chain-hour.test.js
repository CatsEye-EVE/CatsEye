'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

function chain() {
  const src = read('app/chain.js');
  const c = { ESI: '', DS: '', fetch() {}, clock: 1e9, now: () => c.clock, KILLS_MS: 600000,
    kills: { at: 0 }, killReq: null, calls: 0, shown: true, drag: false, box: null, pan: null, ch: { l: [] },
    WCNet: { fetch: async url => {
      c.calls++;
      return { ok: true, json: async () => url.includes('kills') ? c.k : c.j };
    } },
    k: [{ system_id: 1, ship_kills: 2 }], j: [{ system_id: 1, ship_jumps: 4 }],
    document: { hidden: false, addEventListener(name, f) { c.wake = f; } },
    setInterval(f) { c.tick = f; }, expire() {}, renderOld() {}, poll() {}, render() {} };
  c.window = c.root = c;
  vm.runInNewContext(src.slice(src.indexOf('  function loadKills()'), src.indexOf('  // ---------- drawing ----------')) +
    src.match(/document.addEventListener\('visibilitychange'.*$/m)[0] +
    src.slice(src.indexOf('    tickTimer = setInterval'), src.indexOf('  function hide() { shown = false;')).trim().slice(0, -1), c);
  return c;
}

test('idle chain checks its hour on visible ticks and on return without tracking', async () => {
  const c = chain();
  c.tick(); await c.killReq;
  assert.equal(c.calls, 2);
  c.tick(); assert.equal(c.calls, 2);
  c.clock += c.KILLS_MS;
  c.document.hidden = true; c.tick(); assert.equal(c.calls, 2);
  c.document.hidden = false; c.wake(); await c.killReq;
  assert.equal(c.calls, 4);
  c.shown = false; c.clock += c.KILLS_MS; c.wake(); assert.equal(c.calls, 4);
});

test('malformed kills or jumps keep the pair and release the request for a minute retry', async () => {
  const c = chain();
  c.loadKills(); await c.killReq;
  for (const [key, bad] of [['k', { error: 'busy' }], ['j', null], ['k', [null]], ['j', [{ system_id: 1, ship_jumps: -1 }]]]) {
    const good = c[key], calls = c.calls;
    c.clock += c.KILLS_MS; c[key] = bad;
    c.loadKills(); await c.killReq;
    assert.equal(c.killReq, null);
    assert.equal(c.kills.k[1][0], 2);
    assert.equal(c.kills.j[1], 4);
    c[key] = good; c.clock += 59999; c.loadKills(); assert.equal(c.calls, calls + 2);
    c.clock++; c.loadKills(); await c.killReq; assert.equal(c.calls, calls + 4);
  }
});
