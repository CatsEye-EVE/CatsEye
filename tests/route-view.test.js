'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const view = require('../app/route-view');
const layers = require('../app/route-layers');
const {findRoute} = require('../app/route');
const {mapGraph} = require('./helpers');

const S = [0.8,0.3,0.2,0.7].map((ds,i) => ({i,ds,id:10+i}));
const HUB = {thera:{color:'purple'},chain:{color:'blue'},turnur:{color:'orange'}};
const ROUTE = {short:'white',safe:'green'};
const t = (k,...args) => [k,...args].join(' ');
const empty = () => '';
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
function route(path,hubs = {}) {
  const legs = [];
  for (let n=1;n<path.length;n++) {
    if (path[n]===S.length) continue;
    const thera = path[n-1]===S.length;
    legs.push({a:path[thera && n>1 ? n-2 : n-1],b:path[n],hub:thera?'thera':hubs[n]||null});
  }
  return {path,legs,key:path.join(','),jumps:path.length-1,stops:[]};
}
const state = (short,safe=null) => ({routes:{short,safe},show:{short:true,safe:true},layers:{gatecamp:true}});
const camp = {status:'camp',gates:[{sg:42,hot:true,bubbleLast:100}],sb:95,bubble:true};
function panel(overrides={}) {
  return view.create({S,HUB,ROUTE,t,esc,sgInfo:{42:[13]},rsysOpen:{},nm:s=>'sys'+s.i,
    link:i=>'link'+i,secColor:empty,secBadge:empty,wpBtn:empty,legHtml:l=>l.hub,
    campOf:i=>i===1?camp:null,gankOf:()=>null,campWords:empty,campable:s=>s.ds<0.5,
    gankable:s=>s.ds>=0.5,canRefresh:()=>true,liveOn:()=>false,routeGangs:empty,
    feedState:()=>({at:1}),feedCover:()=>60,feedErr:f=>f.err,hhmmLocal:String,agoText:String,
    usualLine:empty,...overrides});
}
test('a gate used on the second visit is marked once, including entry and exit directions',()=>{
  for (const path of [[0,1,2,1,3],[0,1,2,3,1],[3,1,0],[1,3]]) {
    const html = panel().rows(state(route(path)));
    assert.equal((html.match(/gc-yours/g)||[]).length,1);
    assert.match(html,/gc.route 1/);
    assert.match(html,/gc.sbRoute.*95/);
    assert.match(html,/gc.bubbleRoute.*100/);
  }
  assert.doesNotMatch(panel({sgInfo:{}}).rows(state(route([1,3]))),/gc-yours/);
  const partial = {...camp,gates:[{hot:false,sg:42},{hot:true,sg:12,bubbleLast:101}]};
  assert.doesNotMatch(panel({campOf:()=>partial}).rows(state(route([1,3]))),/gc-yours/);
});
test('Thera, Turnur and chain connections keep the system warning without claiming its gate',()=>{
  for (const r of [route([1,4,3]),route([1,3],{1:'chain'}),route([3,1],{1:'turnur'}),route([1,4]),route([4,1])]) {
    const html=panel().rows(state(r));
    assert.match(html,/gc.route 1/);
    assert.doesNotMatch(html,/gc-yours/);
    assert.equal((html.match(/rsys-zk/g)||[]).length,r.path.filter(i=>i<4).length);
  }
});
test('folded Thera legs from the real router align with the following gate',()=>{
  const graph={S,thera:4,adj:[[],[3],[],[1]],whAdj:[[{to:4,hub:'thera'}],[],[],[],[{to:1,hub:'thera'}]]};
  const r=findRoute(graph,0,3,false,true);
  assert.deepEqual(r.path,[0,4,1,3]);
  const html=panel().rows(state(r));
  assert.match(html,/gc-yours/);
  assert.match(html,/class="rs camp via" data-go="1"/);
  assert.doesNotMatch(html,/via" data-go="3"/);
});
test('a repeated stop has the wormhole bar only on the actual arrival, and reads fresh risks each render',()=>{
  const r=route([0,1,2,1,3],{3:'chain'});
  r.stops=[3];
  let active=true, camps=0, ganks=0;
  const ui=panel({campOf:i=>{camps++;return active&&i===1?camp:null;},gankOf:()=>{ganks++;return null;}});
  const st=state(r,route([0,3]));
  const html=ui.rows(st);
  assert.match(html,/class="rs camp" data-go="1"/);
  assert.match(html,/class="rs camp via stop" data-go="1"/);
  assert.equal((html.match(/class="rs camp via/g)||[]).length,1);
  assert.deepEqual([camps,ganks],[4,4]);
  active=false;
  assert.doesNotMatch(ui.rows(st),/gc-yours|gc.sbRoute|rs camp/);
  assert.deepEqual([camps,ganks],[8,8]);
});
test('hiding shortest leaves the identical safer route usable, including open details and escaped text',()=>{
  const r=route([0,1,3]),st=state(r,r);
  const ui=panel({nm:()=>'<a"b>',rsysOpen:{safe:true}});
  assert.equal((ui.rows(st).match(/class="rstrip"/g)||[]).length,1);
  st.show.short=false;
  const html=ui.rows(st);
  assert.match(html,/data-rsys="safe" open/);
  assert.match(html,/&lt;a&quot;b>/);
  assert.doesNotMatch(html,/data-rsys="short"|<a"b>/);
  st.show.safe=false;
  assert.doesNotMatch(ui.rows(st),/gc-yours|class="rstrip"/);
});
test('feed errors cannot produce a clear result, and gank reports survive a partial feed',()=>{
  const st=state(route([0,3]));
  const feedState=()=>({at:1,err:'<waiting>'});
  const html=panel({feedState}).rows(st);
  assert.match(html,/&lt;waiting>/);
  assert.doesNotMatch(html,/gc-sum ok/);
  const alert=panel({feedState,gankOf:i=>i===3?{status:'gank',list:[{}]}:null}).rows(st);
  assert.match(alert,/gk.row.*gk.n 1/);
  assert.match(alert,/&lt;waiting>/);
});
test('Jita to Amarr keeps the original route and gate neighbours for each visit',()=>{
  const g=mapGraph();
  for (const safe of [false,true]) {
    const r=findRoute(g,g.byName('Jita'),g.byName('Amarr'),safe,false);
    const before=JSON.stringify(r);
    const m=view.describe(r,g.S,()=>({}));
    assert.equal(m.visits.length,safe?35:12);
    for (const [n,v] of m.visits.entries()) {
      const expected=[r.path[n-1],r.path[n+1]].filter(i=>i!=null).map(i=>g.S[i].id);
      assert.deepEqual([...v.system.gates],expected);
    }
    assert.equal(JSON.stringify(r),before);
  }
});
function canvas() {
  const ops=[];
  const ctx=new Proxy({stroke(){ops.push(this.strokeStyle);},setLineDash(a){ops.push(a);}},
    {get:(obj,key)=>obj[key]||empty});
  const reads=[];
  const api=layers.create({ctx,S,HUB,ROUTE,sectorOff:()=>false,sx:s=>s.i,sy:s=>s.i,alpha:c=>c+'-alpha',uiFont:empty,t,
    campOf:i=>{reads.push(i);return camp;},gankOf:i=>{reads.push(i);return {status:'gank'};}});
  return {api,ops,reads};
}
test('route layer draws safer first, skips duplicate paths, and uses hub colours',()=>{
  const {api,ops}=canvas();
  const r=route([0,1,3],{2:'turnur'});
  api.drawRoutes(state(r,route([0,3])));
  assert.deepEqual(ops,['green-alpha','green',[7,5],'white-alpha','white',[7,5],'orange']);
  ops.length=0;
  api.drawRoutes(state(r,r));
  assert.deepEqual(ops,['green-alpha','green',[7,5],'orange']);
});
test('offscreen markers cost no risk lookups, while visible alerts follow route visibility',()=>{
  const {api,reads}=canvas();
  const st=state(route([0,1,4,3]));
  const draw=()=>api.drawAlerts(st,{1:1,2:1},{0:1,3:1},s=>s.i===1||s.i===3,3,1,{});
  assert.deepEqual([...api.routeSet(st)],[0,1,3]);
  assert.deepEqual(draw().map(x=>x[1]),['gc.camp · gc.sb','gk.tag']);
  assert.deepEqual(reads,[1,3]);
  st.show.short=false;
  assert.deepEqual(draw(),[]);
});

test('a clear route requires a recent confirmed head and 30 contiguous minutes, not a successful history read',()=>{
  const st=state(route([0,3]));
  function summary(fields={},cover=30) {
    return panel({feedState:()=>({on:true,checkedAt:500,at:999,...fields}),feedCover:()=>cover}).rows(st);
  }
  for (const x of [{on:false},{syncing:true},{stale:true},{checkedAt:0}]) assert.doesNotMatch(summary(x),/gc-sum ok/);
  assert.doesNotMatch(summary({},29),/gc-sum ok/);
  assert.match(summary(),/gc-sum ok[^>]*>gk.clear 500/);
  assert.doesNotMatch(summary(),/gk.clear 999/);
});

test('copied risk and on-screen warnings agree in all seven languages, including stale observations',async()=>{
  const vm=require('node:vm'), src=require('./helpers').read('app/map.js'), TX=require('../app/i18n');
  const part=(start,end)=>src.slice(src.indexOf('  function '+start+'('),src.indexOf('  function '+end+'('));
  const at=Date.UTC(2026,11,22,1,23);
  const active={...camp,sb:0,gates:[{sg:42,hot:true,bubbleLast:at,last:at+60000},
    {hot:false,bubbleLast:at+120000},{hot:true}]};
  const r=route([0,1,2,1,3]), f={on:true,at,stale:true,checkedAt:at,cover:40};
  for(const [index,lang] of ['ko','en','ru','ja','de','es','fr'].entries()) {
    let copied;
    const ctx={TX,lang,LI:{[lang]:index},S,window:{WCRouteView:view},nm:s=>'sys'+s.i,
      state:{...state(r,r),start:0,goal:3},campOf:i=>i===1?active:null,gankOf:()=>null,
      feedState:()=>f,hhmmLocal:()=> '01:23',when:()=> 'now',stopList:()=>[],
      shareUrl:empty,bothEnds:()=>true,endNode:k=>k==='start'?0:3,nodeName:i=>'sys'+i,THERA:S.length,theraEntrance:()=>-1,theraExit:()=>-1,$:()=>({}),setTimeout(){},
      navigator:{clipboard:{writeText:async text=>{copied=text;}}}};
    vm.runInNewContext(part('t','tr')+part('feedErr','feedEmpty')+part('campWords','usualLine')+
      part('routeText','avoidLinkHtml')+src.slice(src.indexOf('  function routeCopy()'),src.indexOf('  // keyboard and mouse list')),ctx);
    ctx.routeCopy();
    const html=panel({...ctx,agoText:ms=>'seen-'+ms,feedCover:()=>40}).rows(ctx.state);
    for(const msg of [ctx.t('gc.bubbleRoute'),ctx.t('gc.bubbleNote'),ctx.t('fr.feedStale','01:23')]){
      assert.ok(copied.includes(msg),lang+' copy '+msg);
      assert.ok(html.includes(esc(msg)),lang+' screen '+msg);
      assert.equal(copied.split(msg).length,2);
    }
    assert.ok(html.includes('seen-'+at));
    assert.ok(copied.includes(ctx.t('brandClock','2026-12-22 01:23')));
    assert.doesNotMatch(copied,/01:24|01:25|undefined|NaN|\{\d\}/);
    ctx.campOf=()=>({...active,status:'cold',sb:at,bubble:false});
    ctx.feedState=()=>({on:false});
    const off=ctx.routeText();
    assert.ok(off.includes(ctx.t('fr.feedOff')) && off.includes(ctx.t('gc.sbNote')));
    assert.ok(!off.includes('['+ctx.t('gc.camp')+':') && !off.includes(ctx.t('gc.bubbleNote')));
    // a capital that is there after the last gate has no jump and no fatigue to copy
    Object.assign(ctx,{shipName:()=>'Archon',lyTxt:String,range:()=>7,capFatigue:()=>null,fatTotal:f=>f.max,capRoute:()=>'',dockText:()=>'',hopWait:()=>'',fmt:String,ly:()=>1});
    ctx.state.cp={path:[3],gate:{gates:2,path:[1,2,3]}};
    assert.ok(ctx.routeText().includes(ctx.t('capGateN',2)+': sys1 → sys2 → sys3'));
  }
});

test('the summary never labels a wormhole trip highsec only', () => {
  const graph = { S, thera: 4, adj: [[], [], [], []], whAdj: [[{to:4,hub:'thera'}],[],[],[],[{to:3,hub:'thera'}, {to:1,hub:'thera'}]] };
  for (const [a,b] of [[0,3],[0,4],[4,3],[0,1]]) {
    const r = findRoute(graph,a,b,false,true);
    const html = panel().rows(state(r));
    assert.doesNotMatch(html, /highOnly/);
    assert.match(html, new RegExp('whN ' + r.whJumps));
    if (b === 1) assert.match(html,/risky 1/);
    else assert.doesNotMatch(html,/risky/);
  }
  assert.match(panel().rows(state(route([0,3]))), /highOnly/);
});

test('a gate route starting in lowsec does not advertise highsec only', () => {
  const r = findRoute({ S, thera: 4, adj: [[], [3], [], [1]] }, 1, 3, false);
  assert.doesNotMatch(panel().rows(state(r)), /highOnly/);
});
