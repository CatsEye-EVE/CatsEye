'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

async function feed(bad, response) {
  const db = {}, events = {}, timers = new Map(), requests = [];
  let key = 0;
  const ctx = { module:{exports:{}}, window:{addEventListener:(name,f)=>events[name]=f},
    setTimeout:(fn,delay)=>{timers.set(++key,{fn,delay});return key;},
    clearTimeout:k=>timers.delete(k), setInterval:()=>1, clearInterval:()=>{} };
  vm.runInNewContext(read('app/killfeed.js'), ctx);
  const f = ctx.module.exports, now = Date.now();
  f.init({now:()=>now, get:k=>db[k], set:(k,v)=>{db[k]=structuredClone(v);},
    keep:()=>false,fetch:async u=>{
      requests.push(u);
      if (response && !u.endsWith("sequence.json")) return response;
      const body = u.endsWith('sequence.json') ? {sequence:9} :
        {sequence_id:bad?7:10,killmail_id:800,uploaded_at:now/1000,esi:{killmail_time:new Date(now).toISOString()}};
      return {ok:true,status:200,json:async()=>body};
    }});
  f.start();
  const boot = timers.values().next().value;
  boot.fn();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests.length,2);
  assert.equal(db.kf,undefined);
  return {f,db,events,requests,now};
}
test('page hide and stop preserve completed ranges before the two-second debounce', async()=>{
  for (const stop of [true,false]) {
    const {f,db,events}=await feed(false);
    if (stop) f.stop(); else events.pagehide();
    assert.equal(db.kf.done[0][0],10);
    f.stop();assert.equal(db.kfLease.until,0);
  }
});
test('wrong sequence cannot advance the checkpoint or overwrite a newer lease',async()=>{
  const {f,db}=await feed(true);
  f.stop();assert.equal(db.kf.done.length,0);
  const next=await feed(false);
  next.db.kfLease={id:'another',until:Date.now()+5000};
  next.f.stop();assert.equal(next.db.kfLease.id,'another');assert.equal(next.db.kf,undefined);
});

test('refresh respects head misses and Retry-After, including HTTP dates',async()=>{
  const miss=await feed(false,{status:404});
  miss.f.poke();miss.f.poke();miss.f.stop();
  assert.equal(miss.db.kf.headRetry,miss.now+6000);
  assert.equal(miss.requests.length,2);
  for (const wait of ['7200',new Date(Date.now()+7200000).toUTCString()]) {
    const {f,db,requests,now}=await feed(false,{status:429,headers:{get:()=>wait}});
    f.poke();f.stop();
    assert.equal(requests.length,2);assert.equal(db.kf.err,'busy');
    assert.ok(db.kf.until-now>7100000);
  }
});
