'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read}=require('./helpers');
const alerts=require('../app/intel-alerts');
const t=Date.UTC(2026,11,22), m=60000;

test('recent high-value arrivals are eligible once during recovery, without replaying initial history',()=>{
  const a=alerts.create(), feed={filling:true}, old=[0,70,t-m], recent=[1,71,t+m];
  assert.deepEqual([...a.arrivals([old],t,feed)],[]);
  assert.deepEqual([...a.arrivals([recent,old],t+m,feed)],[71]);
  a.arrivals([],t+2*m,feed);
  assert.deepEqual([...a.arrivals([recent],t+3*m,{})],[]);
  assert.deepEqual([...a.arrivals([[1,72,t],[2,73,t+6*m]],t+5*m,{})],[]);
});

test('tracking remembers a kill through a partial snapshot beyond the notification cooldown',()=>{
  const a=alerts.create(), follows=[{id:2}];
  const scan=(at,records)=>a.sightings(follows,()=>records,at,true,5*m);
  const first={km:1,t};
  scan(t,[]);
  assert.equal(scan(t,[first]).length,1);
  scan(t+m,[]);
  assert.equal(scan(t+6*m,[first]).length,0);
  const latest={km:3,t:t+6*m};
  const list=scan(t+6*m,[first,{km:2,t:t+5*m},latest]);
  assert.equal(list.length,1);
  assert.equal(list[0].count,2);
  assert.equal(list[0].last,latest);
  a.resetTracking();
  assert.equal(scan(t+7*m,[latest]).length,0);
  assert.equal(scan(t+15*m,[{km:4,t}]).length,0);
});

test('an incomplete feed does not re-arm the same bookmark and a confirmed quiet period does',()=>{
  const a=alerts.create();
  const hot={id:8,c:{status:'camp',gates:[{hot:true,last:t}]},f:{status:'hot',last:t}};
  const scan=(e,at,partial)=>a.bookmarks([e],at,partial).map(x=>x.kind);
  assert.deepEqual(scan(hot,t,false),['camp','fight']);
  scan({id:8},t+m,true);
  assert.deepEqual(scan(hot,t+2*m,false),[]);
  scan({id:8},t+3*m,false);
  assert.deepEqual(scan(hot,t+4*m,false),['camp','fight']);
  assert.deepEqual(scan({...hot,vulnerable:true},t+5*m,true),['vuln']);
});

test('a pending fight message is cancelled on opt-out, re-enable, or expiry',()=>{
  const src=read('app/map.js'), pending=[];
  const b={active:true,last:t,sys:3,ships:40,sides:[{groups:[{}]}]};
  let now=t;
  const c={intelAlerts:alerts.create(),war:{fights:[b]},fightAlert:true,fightMin:{s:30,i:1e9},Date:{now:()=>now},
    sideTick:()=>false,setTimeout:fn=>pending.push(fn)};
  vm.runInNewContext(src.slice(src.indexOf('  function fightAlerts('),src.indexOf('  function bigKillNote(')),c);
  c.fightAlerts(t);
  c.fightAlerts(t);
  assert.equal(pending.length,1);
  c.fightAlert=false; pending.shift()();
  assert.equal(pending.length,0);
  c.fightAlert=true; c.fightEpoch++;
  c.fightNotify(b,1,0);
  now+=15*m;
  c.fightNotify(b,1,c.fightEpoch);
  assert.equal(pending.length,0);
});

test('feed status follows the reader even with camps hidden and never claims a full check on stale evidence',()=>{
  const src=read('app/map.js');
  const f={on:true,checkedAt:12,at:34,cover:10,stale:true};
  const env={t:(k,...args)=>[k,...args].join(' '),feedState:()=>f,hm:String,hhmmLocal:String};
  vm.runInNewContext(src.slice(src.indexOf('  function feedCover('),src.indexOf('  function crabFeed(')),env);
  assert.equal(env.feedSummary(f),'fr.feedStale 12');
  assert.equal(env.feedEmpty('gc'),'fr.feedStale 12');
  f.stale=false;
  assert.equal(env.feedSummary(f),'fr.feedVal 12 10');
  assert.equal(env.feedEmpty('gk'),'gk.noneSoFar 10');
  f.on=false;
  assert.equal(env.feedSummary(f),'fr.feedOff');
  assert.equal(env.feedEmpty('fw'),'fr.feedOff');
});
