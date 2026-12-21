'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read} = require('./helpers');
const schedule = require('../app/refresh-schedule');
function setup(t,initial={}) {
  let now=50000;
  t.mock.method(Date,'now',()=>now);
  const state={online:true,hidden:false,settings:{fw:true},...initial};
  const requests=[], applied=[], finished=[], actions=[];
  const tasks=schedule.create({
    desktop:state.desktop,lightMs:5000,fullMs:30000,settings:()=>state.settings,
    online:()=>state.online,hidden:()=>state.hidden,begin:manual=>actions.push(manual),
    fetch:(full,settings,build)=>{requests.push({full,settings,build});return state.fetch?state.fetch():requests.length;},
    apply:result=>applied.push(result),finish:(...args)=>finished.push(args)
  });
  return {state,requests,applied,finished,actions,advance:ms=>{now+=ms;},run:tasks.request};
}
test('offline desktop restart defers a single full refresh until online and visible',async t=>{
  const s=setup(t,{desktop:true,online:false});
  await s.run('wake');
  s.state.hidden=true;
  s.state.online=true;
  await s.run('online');
  assert.equal(s.requests.length,0);
  s.state.hidden=false;
  await Promise.all([s.run('wake'),s.run('online'),s.run('wake')]);
  assert.deepEqual(s.applied,[1]);
  s.advance(5000);await s.run('wake');
  s.advance(25000);await s.run('wake');
  assert.deepEqual(s.requests.map(r=>[r.full,r.build]),[[true,false],[false,false],[true,false]]);
  assert.deepEqual(s.actions,[false,false]);
});
test('connection loss invalidates a late reply and connection recovery runs once',async t=>{
  let release;
  const s=setup(t,{fetch:()=>new Promise(resolve=>{release=resolve;})});
  const job=s.run('wake');
  s.state.online=false;s.run('offline');
  s.state.online=true;s.state.fetch=null;
  s.run('online');s.run('online');
  release('old data');
  await job;
  assert.deepEqual(s.applied,[2]);
  assert.deepEqual(s.finished,[[true,null,true],[true,null,false]]);
});
test('build and light timers share one request, with at most one follow-up for changed settings and manual retry',async t=>{
  const s=setup(t);
  await s.run('wake');
  s.advance(30000);
  let release;
  s.state.fetch=()=>new Promise(resolve=>{release=resolve;});
  const job=s.run('wake');
  s.run('wake');s.run('settings');
  s.state.settings={fw:false};s.run('settings');
  s.state.settings={fw:false,scout:true};s.run('settings');
  s.run('manual');s.run('manual');
  assert.equal(s.requests.length,2);
  s.state.fetch=null;release('pack');
  await job;
  assert.deepEqual(s.applied,[1,'pack',3]);
  assert.deepEqual(s.requests[1],{full:false,settings:{fw:true},build:true});
  assert.deepEqual(s.requests[2],{full:true,settings:s.state.settings,build:false});
  assert.deepEqual(s.actions,[false,true]);
});
test('failure preserves old data and throttles automatic retries but accepts explicit retry',async t=>{
  const s=setup(t,{fetch:()=>{throw Error('service down');}});
  await s.run('wake');
  s.advance(4900);
  await s.run('wake');
  assert.equal(s.requests.length,1);
  assert.deepEqual(s.applied,[]);
  assert.deepEqual(s.finished,[[true,['rf.fail','service down'],false]]);
  s.state.fetch=null;
  await s.run('manual');
  assert.deepEqual(s.applied,[2]);
  assert.deepEqual(s.actions,[false,true]);
});
test('recent cached data cannot show LIVE before an online refresh succeeds',()=>{
  const src=read('app/map.js'), el={},ctx={navigator:{onLine:false},refreshPending:true,
    L:{generated:new Date().toISOString()},t:k=>k,renderBrandSub(){},$:id=>id==='fresh'?el:{hidden:true}};
  vm.runInNewContext(src.slice(src.indexOf('  function partialSources()'),src.indexOf('  function eveClock(sec)')),ctx);
  ctx.renderFresh();
  assert.equal(el.textContent,'fr.offline');
  ctx.navigator.onLine=true;ctx.renderFresh();
  assert.equal(el.textContent,'fr.cached');
  ctx.refreshPending=false;ctx.renderFresh();
  assert.equal(el.textContent,'fresh.live');
});
test('a failed pack load or merge can retry the same tag, and an incompatible program skips the pack',async()=>{
  const src=read('app/map.js'), key='data/map_live.js', old={sov:{}}, pack={sov:{},new:true};
  let attempt=0,html='"data/map_live.js":"1111111111"';
  const win={WC_HASH:{[key]:'0000000000'},WC_LIVE:old,WCRefreshSchedule:schedule,
    WCNet:{fetch:async()=>({ok:true,text:async()=>html})},
    WCLive:{buildLive:async(m,live)=>{if(attempt===2)throw Error('down');return live;}}};
  const ctx={window:win,document:{scripts:[{src:'app/map.js?v=old'}]},location:{pathname:'/'},navigator:{onLine:true},
    M:{},L:old,isDesktop:false,LIGHT_MS:5000,AUTO_REFRESH_MS:30000,liveSkip:()=>({}),
    applyLive:live=>{ctx.L=live;},showRefreshState(){},loadScript:async(file,ver)=>{
      assert.equal(file,key);assert.equal(ver,'1111111111');
      if(++attempt===1)throw Error('offline');
      win.WC_LIVE=pack;
    }};
  vm.runInNewContext(src.slice(src.indexOf('  var buildStale ='),src.indexOf('  function lightRefresh()')),ctx);
  const one=await ctx.fetchRefresh(false,{},true);
  assert.equal(one.live,old);
  await assert.rejects(ctx.fetchRefresh(false,{},true),/down/);
  assert.equal(win.WC_HASH[key],'0000000000');
  assert.equal(win.WC_LIVE,old);
  const three=await ctx.fetchRefresh(false,{},true);
  assert.equal(three.live,pack);
  assert.equal(three.pack.hash,'1111111111');
  html+=' src="app/map.js?v=new"';
  assert.equal((await ctx.fetchRefresh(false,{},true)).live,old);
  assert.equal(attempt,3);
});
