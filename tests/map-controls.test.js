'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read} = require('./helpers');
const src = read('app/map.js');
function part(start, end) {
  const a = src.indexOf(start), b = src.indexOf(end, a + 1);
  assert.ok(a >= 0 && b > a, start);
  return src.slice(a, b);
}

test('role presets round trip through stored controls, preserving route and the last visible mode', () => {
  const settings = {}, noop = () => {};
  const ctx = {mapSettings:require('../app/map-settings'),state: {mode:'sov', layers:{}, route:[1,2]}, save:(k,v)=>{settings[k]=v;},
    applyUi:noop, setLayer:(l,on)=>{ctx.state.layers[l]=on;}, setMode:m=>{ctx.state.mode=m;},
    gcRun:noop, alertCheck:noop, renderInfo:noop, lightRefresh:noop, renderLookPop:noop};
  vm.runInNewContext(part('  var UI_LAYERS =', '  // Folding') + part('  function firstMode()', '  function applyUi()') +
    part('  function uiPreset()', '  function uiHtml()'), ctx);
  for (const role of ['haul','pvp','wormhole','capital','industry','trade','simple','all']) {
    ctx.setPreset(role);
    ctx.uiOff = ctx.mapSettings.restore((k,d)=>settings[k] ?? d, []).off;
    assert.equal(ctx.uiPreset(), role);
    assert.ok(!ctx.uiOff.has('mode:' + ctx.state.mode));
    assert.ok(!ctx.uiOff.has('card:measure'));
    assert.equal(!!ctx.state.layers.gatecamp, role !== 'simple');
    assert.deepEqual(ctx.state.route,[1,2]);
  }
  assert.equal(ctx.uiOff.size,0);
});

test('map limiter coalesces draws, pauses in other tabs and redraws on resume', () => {
  for (const limit of [0,15,30,99]) {
    let now=0, timer, resume, pending=0, painted=0;
    const ctx = {load:()=>limit, performance:{now:()=>now}, raf:0, curView:'map', camSoon(){},
      document:{hidden:false,addEventListener:(name,cb)=>{resume=cb;}},
      requestAnimationFrame:()=>++pending,
      setTimeout:(cb,ms)=>{timer={cb,ms};return 1;},
      paint:()=>{ctx.raf=0;ctx.lastPaint=now;pending--;painted++;}};
    vm.runInNewContext(part('  var fpsLimit =','  function paint()'),ctx);
    ctx.draw();ctx.draw();assert.equal(pending,1);
    ctx.paint();ctx.draw();ctx.draw();
    if (limit===15 || limit===30) {
      assert.equal(pending,0);
      assert.equal(timer.ms,Math.ceil(1000/limit));
      now+=timer.ms;timer.cb();
    }
    assert.equal(pending,1);
    ctx.paint();ctx.document.hidden=true;ctx.draw();assert.equal(pending,0);
    ctx.document.hidden=false;ctx.curView='mkt';resume();assert.equal(pending,0);
    ctx.curView='map';now+=100;resume();assert.equal(pending,1);
    assert.equal(painted,2);
  }
});

test('clearing a webhook discards unsent messages and removes the saved URL', () => {
  const handlers={}, store={}, elements={dcHook:{},dcClear:{},dcTest:{},dcMsg:{}};
  for(const el of Object.values(elements)) el.addEventListener=(key,cb)=>{handlers[Object.keys(elements).find(k=>elements[k]===el)+key]=cb;};
  const ctx={$:id=>elements[id], t:k=>k, load:k=>JSON.parse(store['wcmap:'+k]||'null'),
    localStorage:{getItem:k=>store[k] || null,setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}}};
  vm.runInNewContext(part('  var dcQueue =','  function liveInit()'),ctx);
  ctx.dcInit();
  elements.dcHook.value='https://discord.com/api/webhooks/123/test';
  handlers.dcHookchange();
  assert.equal(ctx.dcHook(),elements.dcHook.value);
  ctx.dcBusy=true;
  ctx.dcSend('Test','Unsent');
  assert.equal(ctx.dcQueue.length,1);
  handlers.dcClearclick();
  assert.equal(ctx.dcQueue.length,0);
  assert.equal(ctx.dcHook(),'');
  assert.equal(elements.dcHook.value,'');
  assert.deepEqual(store,{});
});
