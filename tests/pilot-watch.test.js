'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');
const watch = require('../app/pilot-watch');
const intel = require('../app/live-intel');
const source = read('app/map.js');
const minute = 60000;

function fixture() {
  const calls = [], notices = [], starts = [], timers = new Map();
  let seq = 0;
  const c = {
    document:{hidden:false}, state:{layers:{},start:0}, canRefresh:()=>true, curView:'mkt',
    window:{WCPilotWatch:watch,WCLiveIntel:intel,WCWar:{},WCFeed:{start:()=>starts.push(true),stop:()=>starts.push(false)}},
    uiOff:new Set(['card:live']), fightAlert:false, followAlert:false, follows:[], war:{gangs:[]},
    alertWatch:()=>false, fwWatch:()=>false, crabOn:()=>false, followTrail:()=>[], loadGates(){}, hourRun(){},
    routeSet:()=>new Set(), askNotify(){}, save(){}, renderSso(){}, renderMeUi(){}, renderKm(){}, draw(){},
    kmLoad(){}, meSlow(){}, meGo(){}, KM_SCOPE:'km', meLinked:false, feedReady:true,
    ssoFail:e=>e.message, notify:x=>notices.push(x), nm:s=>s.id, t:(key,...args)=>[key,...args].join(' '), gangLabel:()=> 'gang',
    byId:{100:0,101:1}, S:[{id:100},{id:101}], adj:[[1],[0]], campOf:()=>null,
    ME_LOC_MS:10000, ME_SLOW_MS:5*minute, ME_NEAR_MS:30*minute, NEAR_JUMPS:3,
    setTimeout(fn,ms){timers.set(++seq,{fn,ms});return seq;},clearTimeout(id){timers.delete(id);},
    calls, notices, starts, timers
  };
  vm.runInNewContext(read('app/pilot-watch.js'),c);
  const status = c.status = {};
  c.$=()=>status; c.hhmmLocal=()=> '12:30'; c.jumps=3; c.nearJumps=()=>c.jumps; c.renderPerks=()=>{};
  c.renderMeUi=()=>c.renderNear();
  c.api = c.window.WCSSO = {
    available:()=>true, current:()=>c.character, enabled:k=>k==='loc', has:()=>false,
    esi:async(path,opt)=>{ calls.push([path,opt.char]);return {body:{online:true,solar_system_id:101},expires:Date.now()}; }
  };
  const part = (start,end) => source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)+1));
  vm.runInNewContext([
    part('  var me = { id:', '  // skills and fatigue'),
    part('  function meSet(', '  // a jump-capable'),
    part('  function nearCenter()', '  // ---- header button'),
    part('  function liveOn()', '  function liveBackground()'),
    part('  function liveBackground()', '\n'),
    part('  var lastInput =','  function gcCount()')
  ].join('\n'),c);
  c.feedReady=true; c.initPilotWatch();
  return c;
}

test('nearby alerts alone run the background feed with the live layer closed and market open',()=>{
  const c=fixture();
  c.setNear(true);
  assert.deepEqual(c.starts,[true]);
  assert.ok(c.liveRows() && c.liveBackground() && c.liveFeed());
  c.document.hidden=true;
  c.campOf=i=>i===1 ? {status:'camp'} : null;
  c.meNearCheck(); c.meNearCheck();
  assert.deepEqual(c.notices.map(n=>n.key),['near:camp:101']);
  c.setNear(false);
  assert.deepEqual(c.starts,[true,false]);
  assert.ok(!c.liveBackground() && !c.liveRows());
  c.state.start=-1;
  c.setNear(true);
  assert.equal(c.starts.at(-1),false);
});

test('offline and failed reads clear both map and Home location, with no silent route substitution',async()=>{
  const c=fixture();
  c.character={id:7}; c.meChanged(); await c.mePoll();
  c.setNear(true);
  assert.equal(c.nearCenter(),1);
  assert.equal(c.me.sid,101);
  assert.equal(c.status.textContent,'near.pilot 101 12:30');
  const read=c.api.esi;
  c.api.esi=async()=>({body:{online:false},expires:Date.now()+20000});
  await c.mePoll();
  assert.equal(c.meSys(),-1);
  assert.equal(c.status.textContent,'near.noPilot');
  assert.equal(c.me.sid,0);
  assert.equal(c.nearWatch(),false);
  assert.equal(c.starts.at(-1),false);
  assert.equal(c.timers.size,1);
  assert.ok([...c.timers.values()][0].ms>=19000);
  c.api.esi=read; await c.mePoll();
  assert.equal(c.nearCenter(),1);
  assert.equal(c.starts.at(-1),true);
  c.api.esi=async()=>{throw Error('offline');};
  await c.mePoll();
  assert.equal(c.me.sid,0);
  assert.equal(c.nearWatch(),false);
  assert.equal(c.meErr,'offline');
  assert.equal([...c.timers.values()][0].ms,60000);
  c.character=null; c.meChanged();
  assert.equal(c.nearCenter(),0);
  assert.equal(c.meErr,'');
  assert.equal(c.status.textContent,'near.start 100');
  assert.equal(c.timers.size,0);
});

test('a location read from the old character cannot change the new pilot or arm a second timer',async()=>{
  const c=fixture();
  const read=c.api.esi;
  let resolve;
  c.api.esi=(path,opt)=>opt.char===4 && path.endsWith('location/') ?
    new Promise(done=>{resolve=done;}) : read(path,opt);
  c.character={id:4}; c.meChanged();
  const old=c.mePoll(); await new Promise(setImmediate);
  assert.equal(typeof resolve,'function');
  c.character={id:5}; c.meChanged(); await c.mePoll();
  resolve({body:{solar_system_id:100},expires:Date.now()}); await old;
  assert.equal(c.me.id,5);
  assert.equal(c.me.sid,101);
  assert.equal(c.timers.size,1);
  assert.deepEqual(c.calls.map(x=>x[1]),[4,5,5]);
});

test('revoked location permission invalidates a pending read even when the character ID stays the same',async()=>{
  const c=fixture();
  let resolve;
  c.api.esi=()=>new Promise(done=>{resolve=done;});
  c.character={id:6}; c.meChanged();
  const flight=c.mePoll();
  c.api.enabled=()=>false; c.meChanged();
  resolve({body:{online:true}}); await flight;
  assert.equal(c.me.sid,0);
  assert.equal(c.me.online,null);
  assert.equal(c.timers.size,0);
  assert.equal(c.nearCenter(),0);
});

test('an unavailable ship does not hide a good location, and hidden pages do not start new reads',async()=>{
  const c=fixture(), read=c.api.esi;
  c.api.enabled=k=>['loc','ship'].includes(k);
  c.api.esi=(path,opt)=>path.endsWith('ship/') ? Promise.reject(Error('ship')) : read(path,opt);
  c.document.hidden=true; c.character={id:1}; c.meChanged();
  assert.equal(c.calls.length,0);
  c.document.hidden=false;
  await Promise.all([c.mePoll(), c.mePoll(), c.mePoll()]);
  assert.equal(c.meSys(),1);
  assert.equal(c.meErr,'ship');
  assert.equal(c.calls.length,2);
  assert.equal(c.timers.size,1);
});

test('a single distance search serves fresh scans, with three jumps inclusive and per-pilot cooldown',()=>{
  let scans=0;
  const radar=watch.createRadar((...args)=>{scans++;return intel.distances(...args);},3,30*minute);
  const x={now:60*minute,from:0,adj:[[1],[0,2],[1,3],[2,4],[3]],byId:{102:2,103:3,104:4},
    systems:[100,101,102,103,104].map(id=>({id})),campOf:i=>i>=3?{status:'camp'}:null,
    gangs:[{id:4,last:40*minute,path:[{sys:102}]}],follows:[{id:10}],followTrail:()=>[{sys:104,t:60*minute}]};
  assert.deepEqual(radar.scan(x).map(h=>[h.key,h.distance]),[['camp:103',3]]);
  x.gangs[0].last++;
  assert.deepEqual(radar.scan(x).map(h=>h.key),['gang:4']);
  assert.deepEqual(radar.scan(x),[]);
  assert.equal(scans,1);
  x.from=1;
  assert.deepEqual(radar.scan(x).map(h=>h.key),['camp:104','fo:10:104']);
  assert.equal(scans,2);
  x.now+=30*minute;
  assert.deepEqual(radar.scan(x).map(h=>h.key),['camp:103','camp:104']);
  radar.reset();
  assert.equal(radar.scan(x).length,2);
});
