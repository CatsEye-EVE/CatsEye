'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {read}=require('./helpers');
const live=require('../app/live');
const map={s:[[1],[2],[3]]};
const oldTime='2026-12-21T01:00:00Z', newTime=new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const previous={
  a:[[400,'Former'],[700,'Defender']],sov:{1:[0,0,5,23,42]},dev:{1:[1,2,3,'start',1]},
  camp:[[2,'ihub',1,'start',0.3,0.7]],fw:{2:5},fwx:{2:[5,6,1,25,2500]},fwAt:oldTime,
  h:{1:[1,2,3,4],2:[5,6,7,8]},hAt:oldTime
};
const fresh={
  'sovereignty/systems':{solar_systems:[{solar_system_id:2,claim:{alliance:{alliance_id:100}}}]},
  'sovereignty/campaigns':[{solar_system_id:1,defender_id:200}],
  'fw/systems':[{solar_system_id:1,occupier_faction_id:3}],
  'universe/system_kills':[{system_id:2,ship_kills:11,pod_kills:12,npc_kills:13}],
  'universe/system_jumps':[{system_id:3,ship_jumps:20}],
  'universe/names':[{id:100,name:'New owner'},{id:200,name:'New defender'}]
};
async function refresh(overrides={},prev=previous,times={},ins) {
  live.clearCache();
  const inputs={...fresh,...overrides};
  return live.buildLive(map,prev,{skip:{ins,fw:!inputs['fw/leaderboards/corporations'],coal:true,scout:true,inc:true},fetch:async url=>{
    const key=new URL(url).pathname.slice(1), value=inputs[key];
    if (value===null) throw Error('offline');
    assert.ok(value,key);
    return {ok:true,status:200,headers:{get:k=>k==='last-modified'?times[key] || newTime:null},json:async()=>value};
  }});
}
test('owners and defenders keep stable IDs across independent layer failures',async()=>{
  const a=await refresh({'sovereignty/systems':null,'fw/systems':[null]});
  assert.deepEqual(a.partial,['sov','fw']);
  assert.equal(a.a[a.sov[1][0]][0],400);
  assert.equal(a.a[a.camp[0][2]][0],200);
  assert.deepEqual(a.dev[1],previous.dev[1]);
  assert.equal(a.fwAt,oldTime);
  assert.deepEqual(a.fwx,previous.fwx);
  assert.equal(previous.sov[1][0],0);
  const b=await refresh({'sovereignty/campaigns':null});
  assert.equal(b.a[b.camp[0][2]][0],700);
  assert.equal(b.a[b.sov[2][0]][0],100);
  assert.equal(b.fwAt,newTime);
  assert.equal(b.fw[1],3);
});
test('hourly kills and jumps update independently, including cleared systems',async()=>{
  const a=await refresh({'universe/system_kills':null});
  assert.deepEqual(a.h,{1:[1,2,3,0],2:[5,6,7,0],3:[0,0,0,20]});
  assert.equal(a.hAt,oldTime);
  assert.equal(a.jumpAt,newTime);
  const b=await refresh({'universe/system_jumps':[{system_id:1,ship_jumps:-1}]});
  assert.deepEqual(b.h,{1:[0,0,0,4],2:[11,12,13,8]});
  assert.equal(b.jumpAt,oldTime);
  assert.equal(b.hAt,newTime);
  const c=await refresh({'universe/system_kills':[],'universe/system_jumps':[]},b);
  assert.deepEqual(c.h,{});
  assert.deepEqual(c.partial,[]);
});
test('name failures show IDs temporarily and recover at the next refresh',async()=>{
  const a=await refresh({'universe/names':null});
  assert.deepEqual(a.partial,['names']);
  assert.equal(a.a[0][1],'100');
  const b=await refresh({},a);
  assert.equal(b.a[0][1],'New owner');
  assert.deepEqual(b.partial,[]);
});
test('a saved FW corporation ID is retried even on the same board',async()=>{
  const board={'fw/stats':[],'fw/leaderboards/corporations':{kills:{yesterday:[{corporation_id:42,amount:3},{corporation_id:43,amount:2}]}},
    'corporations/42':null,'corporations/43':{name:'Known'}};
  const first=await refresh(board);
  assert.deepEqual(first.fwlb.c,[[42,'42',0],[43,'Known',0]]);
  board['corporations/42']={name:'Recovered',enlisted_faction_id:5};
  board['corporations/43']=null;
  const saved=JSON.parse(JSON.stringify(first));
  for (const at of [oldTime,newTime]) {
    saved.fwlb.at=at;
    assert.deepEqual((await refresh(board,saved)).fwlb.c,[[42,'Recovered',5],[43,'Known',0]]);
  }
});
test('all required sources down is a failed refresh',async()=>{
  await assert.rejects(refresh(Object.fromEntries(Object.keys(fresh).map(k=>[k,null]))),/offline/);
});
test('partial observations do not show LIVE and explain the affected layers',()=>{
  const src=read('app/map.js');
  const els={fresh:{},refreshBox:{},refreshStatus:{},freshPop:{hidden:true}};
  const ctx={L:{partial:['jumps','fw'],generated:new Date().toISOString()},
    rfMsg:null,t:(k,v)=>v?k+' '+v:k,canRefresh:()=>true,renderBrandSub:()=>{},$:id=>els[id]};
  vm.runInNewContext(src.slice(src.indexOf('  function partialSources()'),src.indexOf('  function eveClock(sec)')),ctx);
  ctx.showRefreshState();
  assert.equal(els.fresh.textContent,'fr.partial');
  assert.match(els.refreshStatus.textContent,/hour.jump, mode.fw/);
  ctx.L.partial=[];
  ctx.showRefreshState();
  assert.equal(els.fresh.textContent,'fresh.live');
  assert.equal(els.refreshStatus.textContent,'');
});
test('frozen hourly sources remain readable and mark only the overdue source partial',async()=>{
  const frozen=new Date(Date.now()-4*3600000).toISOString();
  for(const key of ['kills','jumps']){
    const a=await refresh({}, {}, {['universe/system_'+key]:frozen});
    assert.deepEqual(a.partial,[key]);
    assert.deepEqual(a.h,{2:[11,12,13,0],3:[0,0,0,20]});
  }
});
test('hidden FW still reads Frontlines for saved or shared bubble avoidance',async()=>{
  const src=read('app/map.js'), ctx={mapSettings:require('../app/map-settings'),uiOff:new Set(['mode:fw']),state:{avoidArea:[]},areaLink:[]};
  vm.runInNewContext(src.match(/function liveSkip\(\).*$/m)[0],ctx);
  const inputs={'api/warzone/insurgency':[]}, prev={ins:{list:[[1]]}};
  for(const list of [ctx.state.avoidArea,ctx.areaLink]){
    list.push('ins');
    const skip=ctx.liveSkip();
    assert.equal(skip.fw,true);
    assert.equal(skip.ins,false);
    assert.deepEqual((await refresh(inputs,prev,{},skip.ins)).ins.list,[]);
    list.pop();
  }
  assert.equal(ctx.liveSkip().ins,true);
  assert.deepEqual((await refresh(inputs,prev,{},true)).ins,prev.ins);
  assert.deepEqual((await refresh(inputs,prev)).ins.list,[]);
  ctx.isDesktop=true;
  ctx.window={wcDesktop:{refresh:s=>s}};
  vm.runInNewContext(src.slice(src.indexOf('  async function fetchRefresh'),src.indexOf('  function refreshSchedule')),ctx);
  assert.equal((await ctx.fetchRefresh(true,{fw:true,ins:false})).fw,false);
});
test('freshness panel keeps sovereignty and campaign clocks independent on partial refresh',async()=>{
  const a=await refresh({},previous,{'sovereignty/systems':oldTime,'sovereignty/campaigns':newTime});
  assert.equal(a.sovAt,oldTime);
  assert.equal(a.campAt,newTime);
  const b=await refresh({'sovereignty/systems':null},a,{'sovereignty/campaigns':oldTime});
  assert.equal(b.sovAt,oldTime);
  assert.equal(b.campAt,oldTime);
  const c=await refresh({'sovereignty/campaigns':null},b);
  assert.equal(c.sovAt,newTime);
  assert.equal(c.campAt,oldTime);
});
