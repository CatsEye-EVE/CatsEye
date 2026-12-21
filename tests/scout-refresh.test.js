'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read} = require('./helpers');

function live() {
  let now = Date.UTC(2026,11,21);
  class Clock extends Date { static now() { return now; } }
  const ctx = {Date:Clock,setTimeout,clearTimeout};
  vm.runInNewContext(read('app/live.js'), ctx);
  return {api:ctx.WCLive,advance:ms=>{now+=ms;},now};
}
function reply(body,headers={},status=200) {
  return {ok:status===200,status,headers:{get:k=>headers[k] || null},json:async()=>body};
}
test('Scout outage, invalid data and hidden layer keep the previous observation without a live badge',async()=>{
  const {api,advance}=live();
  const map={s:[[30000142]]}, skip={fw:true,coal:true,inc:true};
  let scout=reply([{signature_type:'wormhole',out_system_name:'Thera',in_system_id:30000142,
    in_system_name:'Jita',expires_at:'2026-12-21T01:00:00Z'}]);
  const fetch=async url=>url.includes('eve-scout') ? scout : reply([]);
  const initial=await api.buildLive(map,{}, {fetch,skip});
  assert.equal(initial.wh.list.length,1);
  assert.equal(initial.wh.live,true);
  for (const invalid of [reply([],{},503),reply({}),reply([null]),reply([{bad:true}]),null]) {
    advance(60000);
    scout=invalid;
    const next=await api.buildLive(map,initial,{fetch,skip:{...skip,scout:!scout}});
    assert.equal(next.wh.live,false);
    assert.equal(next.wh.at,initial.wh.at);
    assert.deepEqual(next.wh.list,initial.wh.list);
  }
  scout=reply([]);
  const recovered=await api.buildLive(map,initial,{fetch,skip});
  assert.equal(recovered.wh.live,true);
  assert.notEqual(recovered.wh.at,initial.wh.at);
  assert.equal(recovered.wh.list.length,0);
});

test('public feed cooldown honors seconds or HTTP dates and leaves other URLs usable',async()=>{
  for (const status of [420,429,503]) {
    const {api,advance,now}=live();
    let calls=0;
    const fetch=async()=>++calls===1 ? reply(null,{'retry-after':status===503 ? new Date(now+5000).toUTCString() : '5'},status) : reply([]);
    await assert.rejects(api.getJson('a',{fetch}),new RegExp(String(status)));
    await api.getJson('b',{fetch});
    advance(4999);
    await assert.rejects(api.getJson('a',{fetch}),/cooldown/);
    assert.equal(calls,2);
    advance(1);
    await api.getJson('a',{fetch});
    assert.equal(calls,3);
  }
});

test('no-store drops validators and remaining freshness subtracts upstream Age',async()=>{
  const {api,advance,now}=live();
  const calls=[];
  const fetch=async(url,init)=>{
    calls.push(init.headers);
    if (calls.length===1) return reply([],{etag:'discard','cache-control':'no-store'});
    return reply([],{date:new Date(now).toUTCString(),expires:new Date(now+10000).toUTCString(),age:'8'});
  };
  const get=()=>api.getJson('data',{fetch,revalidate:true});
  await get(); await get();
  assert.equal(calls[1]['If-None-Match'],undefined);
  advance(1999); await get();
  assert.equal(calls.length,2);
  advance(1); await get();
  assert.equal(calls.length,3);
});

test('expiring the final Thera exit removes both directions and invalidates haul results',()=>{
  const src=read('app/map.js');
  let now=1000,delay,fire,recomputed=0;
  const ctx={wh:{list:[{i:0,hub:'thera',exp:new Date(4000).toISOString(),size:1}]},
    Date:{now:()=>now,parse:Date.parse}, S:[{}],THERA:1, state:{layers:{thera:true},whSize:1},
    setTimeout:(fn,ms)=>{fire=fn;delay=ms;},clearTimeout:()=>{},document:{hidden:false},
    haulCache:new Map(),renderWh:()=>{},renderInfo:()=>{},recompute:()=>recomputed++,
    hoursLeft:iso=>(Date.parse(iso)-now)/3600000};
  vm.runInNewContext(src.slice(src.indexOf('  function openWh()'),src.indexOf('  // k-space systems joined')),ctx);
  ctx.buildWhAdj();
  assert.equal(delay,3001);
  assert.equal(ctx.whAdj[0][0].to,1);
  assert.equal(ctx.whAdj[1][0].to,0);
  ctx.haulCache.set('test',1);
  now+=delay; fire();
  assert.equal(ctx.whAdj.flat().length,0);
  assert.equal(ctx.haulCache.size,0);
  assert.equal(recomputed,1);
  assert.equal(ctx.whDue,Infinity);
});
