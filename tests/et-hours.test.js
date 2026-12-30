'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read, mapGraph} = require('./helpers');
const et = require('../app/et-hours');
const settings = require('../app/map-settings');
const H = 3600000, now = Date.UTC(2026,11,30,12), a = {id:1}, b = {id:2}, c = {id:3};
function fixture() {
  return {v:1, days:28, kmDays:26, kmEnd:'2026-12-28',
    n:Array(24).fill(20), latest:Array.from({length:24},(_,h)=>now/H-12+h-(h>12?24:0)),
    s:{1:Array(120).fill(0),2:Array(120).fill(0)}};
}
function set(d,s,h,values) { d.s[s.id].splice(h*5,5,...values); }

test('ET midnight overlap is proportional and half-open, including new and missing hubs',()=>{
  const sov={vs:1415,ve:45};
  assert.deepEqual([22,23,0,1].map(h=>et.overlap(sov,h)),[0,25,45,0]);
  assert.equal(et.overlap({vs:600,ve:660},10),60);
  assert.equal(et.overlap({vs:600,ve:660},11),0);
  for(const x of [null,{vs:30,ve:30},{vs:-1,ve:-1},{vs:120},{vs:1500,ve:30}]) assert.equal(et.overlap(x,1),0);
});

test('hourly scores are independent of other hours and systems, capped at 100 with all six signals',()=>{
  const d=fixture();
  assert.ok(et.valid(d,now));
  assert.equal(Object.values(et.weights).reduce((a,b)=>a+b),100);
  assert.equal(et.measure(d,a,23).score,0);
  const max=[80,8000,2400,13,8];
  for(let i=0;i<5;i++){
    set(d,a,23,max.map((n,j)=>i===j?n:0));
    assert.equal(et.measure(d,a,23).score,[20,25,20,20,5][i]);
  }
  set(d,a,23,max);
  assert.equal(et.measure(d,a,23).score,90);
  assert.equal(et.measure(d,{...a,sov:{vs:1380,ve:0}},23).score,100);
  assert.equal(et.measure(d,a,0).score,0);
  assert.equal(et.measure(d,c,23),null);
  assert.equal(et.project(d,[a,b,c],23,now).max,90);
  assert.equal(et.project(d,[a,b,c],23,now).values[2].score,0);
  assert.equal(et.project(d,[a,b,c],23,now).values[3],undefined);
});
test('only measured activity earns points and the projection never proposes destinations',()=>{
  const d=fixture(), hub={...a,sov:{vs:0,ve:60}};
  assert.equal(et.measure(d,hub,0).score,0);
  assert.equal(et.measure(d,hub,0).minutes,60);
  set(d,b,0,[1,0,0,10,0]);
  set(d,a,0,[0,120,45,0,0]);
  const view=et.project(d,[a,b,c],0,now);
  assert.deepEqual(Object.keys(view).sort(),['max','values']);
  assert.ok(view.values[a.id].score>0 && view.values[b.id].score>0);
  assert.equal(et.measure(d,hub,0).score,view.values[a.id].score+10);
  d.n[0]=0; d.latest[0]=0; assert.ok(et.valid(d,now)); assert.equal(et.project(d,[a,b,c],0,now),null);
});
test('stale and malformed observations never count as measured zeros',()=>{
  const d=fixture();
  assert.equal(et.project(d,[a],1,now+72*H),null);
  const gap=fixture();
  gap.latest[6]-=4*24;
  assert.ok(et.usable(gap,6,now));
  gap.latest[6]-=3*24;
  assert.equal(et.usable(gap,6,now),false);
  for(const bad of [{v:2},{n:[28]},{latest:[1]},{s:{1:[1]}},{kmEnd:'later'},{kmDays:0},{kmDays:29}]){
    assert.equal(et.valid({...d,...bad},now),false);
  }
  d.s[1][3]=27; assert.equal(et.valid(d,now),false);
  d.s[1][3]=-1; assert.equal(et.valid(d,now),false);
  d.s[1][3]=0;d.latest[4]+=1; assert.equal(et.valid(d,now),false);
});
test('one request serves all hours, retains good data on failure, retries and rejects a rollback',async()=>{
  let hits=0, response=fixture();
  const cache=et.create(async signal=>{hits++;assert.ok(signal);return response;});
  const p=cache.refresh(now);assert.equal(p,cache.refresh(now));
  await p;const original=cache.data();assert.ok(original);
  assert.equal(cache.refresh(now+H-1),null);assert.equal(hits,1);
  response={};await cache.refresh(now+H);assert.ok(cache.failed());assert.equal(cache.data(),original);
  response=fixture();response.latest=response.latest.map(n=>n-24);
  await cache.refresh(now+H+300000);assert.equal(cache.data(),original);
  response=fixture();response.latest[13]+=24;
  await cache.refresh(now+H+600000);assert.equal(cache.data(),response);assert.ok(!cache.failed());
});
test('the selected UTC hour persists independently from Last hour and display language',()=>{
  const restore=o=>settings.restore((k,d)=>o[k]??d,[]).map;
  for(const h of [0,12,23]) {
    const state=restore({mode:'et',et:h,hour:'crab'});
    assert.deepEqual([state.mode,state.et,state.hour],['et',h,'crab']);
  }
  for(const h of [-1,24,'9',1.5]) assert.ok(Number.isInteger(restore({et:h}).et)&&restore({et:h}).et<24);
  for(const role of ['pvp','industry']) assert.ok(!settings.preset(role).includes('mode:et'));
});
test('all map systems project by ID independently of SDE order, including last-hour zeros',()=>{
  const d=fixture(), {S}=mapGraph();
  d.s=Object.fromEntries(S.map(s=>[s.id,Array(120).fill(0)]));
  const hot=S.at(-1);
  set(d,hot,12,[80,8000,2400,13,8]);
  assert.ok(et.valid(d,now));
  const out=et.project(d,S,12,now);
  assert.equal(Object.keys(out.values).length,S.length);
  assert.equal(out.max,out.values[hot.id].score);
  assert.equal(out.values[hot.id].score>=90,true);
});
test('rendering from the actual page uses 24 buttons, changes ET hour and distinguishes missing data',async()=>{
  const js=read('app/map.js'), d=fixture(), T=require('../app/i18n');
  const part=(start,end)=>js.slice(js.indexOf(start),js.indexOf(end,js.indexOf(start)+1));
  const state={mode:'et',et:23}, S=[a,b,c], els={info:{},etSel:{options:[],add(o){this.options.push(o);}}};
  for(const el of Object.values(els))el.addEventListener=(e,f)=>{el[e]=f;};
  let reads=0;
  const env={state,S,lang:'ko',TX:T,LI:{ko:0},$:k=>els[k],window:{WCEtHours:et,addEventListener(){},
    WCNet:{report:async(key,url,check)=>{reads++;assert.equal(key,"et-hours");assert.ok(check(d));return {body:d,until:now+H};}}},siteData:()=>'',curView:'map',
    num:String,save(){},renderLegend(){},renderInfo(){},draw(){},document:{addEventListener(){}},setInterval(){},
    Option:function(text,value){return {text,value};},Date:class extends Date {static now(){return now;}}};
  vm.runInNewContext(part('  function esc(s)','  // nothing of the map')+part('  function t(key)','  function tr(row)')+
    part('  function hhmm(min)','\n')+part('  function lerpColor','  function alpha(')+
    part('  // ---------- ET activity','  // ---------- colours'),env);
  env.etInit(); assert.equal(reads,0);assert.equal(els.etSel.options.length,24);
  assert.equal(els.etSel.options.at(-1).text,'23:00–00:00 ET');
  set(d,a,23,[80,8000,2400,13,8]);
  env.etRefresh();await env.etPending;
  assert.equal(env.etValue(a),90);assert.equal(env.etValue(b),0);assert.equal(env.etValue(c),null);
  const info=env.etInfo(a);
  assert.equal((info.match(/data-et-hour=/g)||[]).length,24);assert.match(info,/90 \/ 100/);
  assert.match(env.etInfo(c),/최근 관측 자료 없음/);
  els.etSel.value='0';els.etSel.change();assert.equal(env.etValue(a),0);assert.equal(reads,1);
  assert.match(env.etInfo(a),/00:00–01:00 ET/);
});
