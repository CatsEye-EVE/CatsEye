'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read} = require('./helpers');
function part(src, start, end) {
  const a = src.indexOf(start), b = src.indexOf(end, a+1);
  assert.ok(a >= 0 && b > a, start);
  return src.slice(a,b);
}
test('My orders does not read without consent or keep retrying a failed read', async () => {
  const src = read('app/mktview.js');
  let calls=0, granted=false, offline=true;
  const main={};
  const ctx={mineSso:()=>({c:{id:42,name:'Pilot'},A:{
    has:(scope,id)=>granted && scope==='esi-markets.read_character_orders.v1' && id===42,
    esi:async()=>{ calls++; if(offline) throw Error('offline');return {body:[]}; }
  }}), mineRows:()=>[], mineAlertOn:()=>true, $:()=>main, t:k=>k, esc:x=>x, qTip:()=>'', st:{page:{board:'mine'}}};
  vm.runInNewContext(part(src,'  var ORD_SCOPE =','  function mineAlertOn')+
    part(src,'  function mineFetch()', '  function mineCheck(')+part(src,'  function renderMine()', '  function mineAdd()'),ctx);
  ctx.renderMine();
  await ctx.mineFetch();
  assert.equal(calls,0);
  assert.match(main.innerHTML,/mineGrant/);
  granted=true;
  ctx.renderMine();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,1);
  assert.match(main.innerHTML,/mineRetry/);
  ctx.renderMine();
  assert.equal(calls,1);
  offline=false;
  await ctx.mineFetch();
  ctx.renderMine();
  assert.equal(calls,2);
  assert.doesNotMatch(main.innerHTML,/mineRetry/);
});
test('overlapping gank calculations share pending prices and expire both hits and misses',async()=>{
  const src=read('app/gank.js');
  let now=1000, calls=0, ready;
  const ctx={priceMap:{},priceReq:{},JITA_STATION:1,Date:{now:()=>now},root:{WCMkt:{
    stationPrices:(station,ids)=>{calls++;assert.deepEqual(Array.from(ids),[1,2]);return new Promise(resolve=>{ready=resolve;});}
  }}};
  vm.runInNewContext(part(src,'  var priceUntil','  function fitTypes'),ctx);
  const a=ctx.fetchPrices([1,1,2]), b=ctx.fetchPrices([2]);
  assert.equal(calls,1);
  ready({1:{sell:50}});
  assert.deepEqual(await Promise.all([a,b]),[true,true]);
  assert.equal(ctx.price(1),50);
  assert.equal(ctx.price(2),null);
  assert.equal(await ctx.fetchPrices([1,2]),false);
  now+=300001;
  assert.equal(ctx.price(1),null);
  const next=ctx.fetchPrices([1,2]);
  ready({1:{sell:55},2:{buy:3}});
  await next;
  assert.equal(ctx.price(2),3);
  assert.equal(calls,2);
});
