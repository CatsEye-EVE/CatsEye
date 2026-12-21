'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read} = require('./helpers');

function room(auth) {
  const sent = [], timers = new Set();
  let live = true, accept = false, onRoom, incoming, changed;
  const ctx = {
    document: {addEventListener() {}},
    WC_WH: {s:[], w:[]},
    confirm: () => accept,
    setTimeout: fn => {timers.add(fn); return fn;}, clearTimeout: fn => timers.delete(fn),
    setInterval: fn => {timers.add(fn); return fn;}, clearInterval: fn => timers.delete(fn),
    WCSSO: {on: f => {changed=f;}},
    WCDraw: {roomLive:()=>live, inRoom:()=>live, onRoom:f=>{onRoom=f;},
      onRoomMsg:f=>{incoming=f;}, roomSend:msg=>sent.push(msg)}
  };
  ctx.window=ctx;
  const src=read('app/chain.js').replace('root.WCChain = {','root.WCChain = { toggleShare, shareNow,');
  vm.runInNewContext(src,ctx);
  const chain=ctx.WCChain;
  chain.init({sso:()=>auth, t:k=>k, load:(k,d)=>k==='chainShare'?'on':d});
  return {sent, chain, timers, room:v=>{live=v; onRoom();}, accept:()=>{accept=true;},
    receive:()=>incoming({v:1,q:1,w:[]},'Other','other'), changed:()=>changed()};
}

test('joining, old preferences, incoming requests and declined prompts never start chain sharing', () => {
  const f=room(null);
  f.room(true);
  f.receive();
  f.chain.toggleShare();
  f.chain.shareNow();
  assert.equal(f.sent.length,0);
  f.accept();
  f.chain.toggleShare();
  assert.equal(f.sent.length,1);
  f.receive();
  f.room(false);
  f.room(true);
  f.receive();
  for (const fn of [...f.timers]) fn();
  f.chain.shareNow();
  assert.equal(f.sent.length,1);
  f.chain.toggleShare();
  assert.equal(f.sent.length,2);
  f.chain.toggleShare();
  f.chain.shareNow();
  assert.equal(f.sent.length,2);
});

test('a delayed online response cannot restart a signed-out pilot’s location reads', async () => {
  let resolve, active = true;
  const calls=[];
  const f=room({chars:()=>active?[{id:5,name:'Pilot'}]:[],enabled:k=>k==='loc',
    esi:path=>{calls.push(path);return new Promise(r=>{resolve=r;});}});
  active=false;
  f.changed();
  resolve({body:{online:true}});
  await new Promise(r=>setImmediate(r));
  f.accept();
  f.chain.toggleShare();
  assert.deepEqual(calls,['/characters/5/online/']);
  assert.equal(f.sent[0].w.length,0);
});
