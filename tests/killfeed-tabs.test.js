// Separate feed instances share only serialized storage and dispatch browser-style events.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read} = require('./helpers');
const source = read('app/killfeed.js');
const start = Date.UTC(2026,11,21);

function reply(status, data, after) {
  return {status,ok:status===200,json:async()=>data,headers:{get:()=>after}};
}
function kill(n) {
  return {sequence_id:n,killmail_id:100+n,uploaded_at:start/1000,
    zkb:{locationID:50000001,hash:'public-hash',droppedValue:9000},
    esi:{solar_system_id:30000142,killmail_time:new Date(start).toISOString(),
      victim:{ship_type_id:670},attackers:[{character_id:42,ship_type_id:22456}]}};
}
function standard(name) {
  if (name==='sequence') return reply(200,{sequence:1});
  return name==='1'?reply(200,kill(1)):reply(404);
}
function fixture(send=standard) {
  let now=start,serial=0;
  const tabs=[], data={}, timers=new Map(), requests=[];
  const add=(fn,ms,repeat=0)=>{timers.set(++serial,{at:now+ms,fn,repeat});return serial;};
  const clear=id=>timers.delete(id);
  async function tick(ms) {
    const end=now+ms;
    for(let i=0;i<1000;i++) {
      await new Promise(resolve=>setImmediate(resolve));
      const job=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if(!job || job[1].at>end) { now=end;return; }
      const [id,item]=job;
      now=item.at;
      if(item.repeat) item.at+=item.repeat; else clear(id);
      item.fn();
    }
    throw Error('storage event loop');
  }
  function open(opts={}) {
    const n=tabs.length,events={};
    const listen=(key,fn)=>{events[key]=fn;};
    const document={hidden:false,addEventListener:listen};
    const ctx={window:{addEventListener:listen},document,AbortController,
      Math:Object.assign(Object.create(Math),{random:()=>0.001*(n+1)}),
      setTimeout:add,setInterval:(fn,ms)=>add(fn,ms,ms),clearTimeout:clear,clearInterval:clear};
    if(opts.locks) ctx.navigator={locks:opts.locks};
    vm.runInNewContext(source,ctx);
    const api=ctx.WCFeed,tab={api,events,document};
    tabs.push(tab);
    api.init({now:()=>now,keep:()=>true,all:()=>true,background:()=>!!opts.background,
      get:k=>opts.blocked?null:structuredClone(data[k]),
      set(k,v) {
        if(opts.blocked) return;
        data[k]=structuredClone(v);
        for(const other of tabs) if(other!==tab) add(()=>other.events.storage({key:'wcmap:'+k}),0);
      },
      fetch(url,{signal}) {
        const name=url.split('/').pop().slice(0,-5);
        requests.push({n,name,at:now,signal});
        return send(name,n);
      }});
    api.start();
    return tab;
  }
  return {open,data,requests,tick};
}

test('closing the active tab hands over current combat rows and the mandatory head wait',async()=>{
  const f=fixture(),a=f.open(),b=f.open();
  await f.tick(1100);
  assert.equal(a.api.status().leader,true);
  assert.equal(b.api.status().leader,false);
  assert.equal(a.api.kills().length,1);
  assert.ok(f.requests.every(r=>r.n===0));
  a.events.pagehide();
  await f.tick(30);
  assert.equal(b.api.status().leader,true);
  assert.deepEqual(Array.from(b.api.snapshot().kills[0].slice(11)),['public-hash',9000,50000001]);
  assert.equal(b.api.snapshot().rows.length,1);
  assert.equal(f.requests.filter(r=>r.name==='1').length,1);
  b.api.poke();
  await f.tick(4800);
  assert.equal(f.requests.filter(r=>r.name==='2').length,1);
  a.events.pageshow();
  await f.tick(1000);
  assert.equal(a.api.status().leader,false);
  assert.equal(a.api.kills().length,1);
  const heads=f.requests.filter(r=>r.name==='2');
  assert.equal(heads.length,2);
  assert.ok(heads[1].at-heads[0].at>=6000);
});
test('hidden tab releases unless it has a background alert, and visibility does not steal ownership',async()=>{
  const f=fixture(),a=f.open(),b=f.open({background:true});
  a.document.hidden=true;a.events.visibilitychange();
  await f.tick(20);
  assert.equal(b.api.status().leader,true);
  b.document.hidden=true;b.events.visibilitychange();
  a.document.hidden=false;a.events.visibilitychange();
  await f.tick(5100);
  assert.equal(b.api.status().leader,true);
  assert.equal(a.api.status().leader,false);
  assert.ok(f.requests.every(r=>r.n===1));
});
test('stalled boot is cancelled on handover and cannot overwrite a new session',async()=>{
  let finish;
  const f=fixture((name,n)=>n===0?new Promise(resolve=>{finish=resolve;}):standard(name));
  const a=f.open(),b=f.open();
  await f.tick(50);
  a.events.pagehide();
  assert.equal(f.requests[0].signal.aborted,true);
  await f.tick(1100);
  finish(reply(200,{sequence:99}));
  await f.tick(50);
  assert.equal(b.api.kills().length,1);
  assert.ok(!f.requests.some(r=>r.name==='100'));
});
test('replacement owner observes Retry-After across a crash before a snapshot is available',async()=>{
  const f=fixture((name,n)=>!n?reply(429,null,'40'):standard(name));
  const a=f.open(),b=f.open();
  await f.tick(60);
  const until=a.api.status().until;
  assert.ok(until>=start+40000);
  assert.equal(f.data.kf,undefined);
  assert.equal(b.api.status().until,until);
  // Simulate losing the active tab without a final storage write.
  f.data.kfLease.until=start;
  b.events.storage({key:'wcmap:kfLease'});
  await f.tick(100);
  b.api.poke();
  assert.equal(b.api.status().until,until);
  await f.tick(39000);
  assert.equal(f.requests.length,1);
  await f.tick(3000);
  assert.ok(f.requests[1].at>=until);
});
test('competing owner before the storage event prevents a delayed request or stale write',async()=>{
  const f=fixture(),a=f.open();
  f.data.kfLease={id:'another',until:start+15000};
  await f.tick(100);
  assert.equal(f.requests.length,0);
  assert.equal(a.api.status().leader,false);
  assert.equal(f.data.kfLease.id,'another');
  assert.equal(f.data.kf,undefined);
});
test('legacy 11 through 14 field records survive, malformed rows do not break the new snapshot',()=>{
  const f=fixture(),api=require('../app/killfeed');
  const rows=[11,12,13,14].map(n=>api.akRow(kill(n)).slice(0,n));
  const broken=api.akRow(kill(5));broken[8]=[null];
  f.data.kf={v:2,rows:[Array(10).fill(null)],done:[],ak:[...rows,broken,null]};
  const snapshot=f.open().api.snapshot();
  assert.deepEqual(Array.from(snapshot.kills,k=>k.length),[11,12,13,14]);
  assert.equal(snapshot.rows.length,0);
});
test('blocked storage still allows one tab to read, stop and resume',async()=>{
  const f=fixture(),a=f.open({blocked:true});
  await f.tick(1100);
  a.api.stop();a.api.start();
  await f.tick(1100);
  assert.equal(a.api.kills().length,1);
  assert.equal(f.requests.filter(r=>r.name==='1').length,1);
});
test('disabled Web Locks fall back to the storage lease and a queued claim respects stop',async()=>{
  for(const request of [()=>{throw Error('blocked');},()=>Promise.reject(Error('denied'))]) {
    const f=fixture(),a=f.open({locks:{request}}),b=f.open({locks:{request}});
    await f.tick(1100);
    assert.equal([a,b].filter(t=>t.api.status().leader).length,1);
    assert.equal(f.requests.filter(r=>r.name==='sequence').length,1);
  }
  let acquire;
  const f=fixture(),t=f.open({locks:{request:(key,fn)=>{acquire=fn;return Promise.resolve();}}});
  t.api.stop();acquire();
  await f.tick(5000);
  assert.equal(f.requests.length,0);
});
test('a blocked store cannot erase a pending first-request cooldown on restart',async()=>{
  const f=fixture(()=>reply(429,null,'40')),a=f.open({blocked:true});
  await f.tick(100);
  const until=a.api.status().until;
  a.api.stop();a.api.start();
  await f.tick(1000);
  a.events.pagehide();a.events.pageshow();
  await f.tick(1000);
  assert.equal(f.requests.length,1);
  assert.equal(a.api.status().until,until);
});
test('a new follower learns the active cooldown before the large snapshot is saved', async()=>{
  const f=fixture(()=>reply(503,null,'20')),a=f.open();
  await f.tick(100);
  const b=f.open();
  assert.equal(b.api.status().until,a.api.status().until);
  assert.equal(b.api.status().err,'busy');
});

test('a frame of 200 follows prunes only at expiry and matches individual scans through a long fight',()=>{
  let now=start;
  const minute=60000, hour=60*minute, c={prunes:0,reads:0};
  const ak=Array.from({length:361},(_,i)=>[i,i+1,start-i*minute,100,42,i,[1+i%200,202,203],0,
    [[1+(i+1)%200,204,205],[1+(i+1)%200,206,207]],[],0]);
  const fh=[[2,start-minute,100,3,1,4,77,800],[999,start-24*hour,101,1,2,1,99,0]];
  vm.runInNewContext(source.replace('function prune() {','function prune() { prunes++;'),c);
  const feed=c.WCFeed;
  feed.init({now:()=>now,get:k=>k==='kf'?{v:2,rows:[],done:[],ak,fh}:null});
  c.window={WCFeed:feed};
  const map=read('app/map.js');
  vm.runInNewContext(map.slice(map.indexOf('  function followTrail('),map.indexOf('  function renderFollow('))
    .replace(/function readTrail\([^)]+\) {/,'$& reads++;'),c);
  function frame() {
    const snapshot=feed.trailSnapshot && feed.trailSnapshot();
    return Array.from({length:200},(_,i)=>c.followTrail(i+1,snapshot));
  }
  function scan(id) {
    const out={};
    for(const [km,t,sys,x,role,n,ship,isk] of fh)
      if(x===id && t>=now-24*hour && !out[km]) out[km]={km,t,sys,role,n,ship,isk};
    for(const [,km,t,sys,ship,isk,v,,a] of ak) {
      if(out[km] || t<now-6*hour || now>start+hour) continue;
      const lost=v.includes(id), n=lost?1:a.filter(row=>row.slice(0,3).includes(id)).length;
      if(n) out[km]={km,t,sys,role:lost?2:1,n,ship,isk};
    }
    return Object.values(out).sort((a,b)=>a.t-b.t);
  }
  const compare=()=>assert.deepEqual(JSON.parse(JSON.stringify(frame())),Array.from({length:200},(_,i)=>scan(i+1)));
  compare();
  assert.equal(c.prunes,1);
  now++;
  compare();
  assert.equal(c.prunes,2);
  now+=100;
  frame();
  assert.equal(c.prunes,2);
  assert.equal(c.reads,400);
  now=start+hour+1;
  compare();
  assert.equal(c.prunes,3);
});
