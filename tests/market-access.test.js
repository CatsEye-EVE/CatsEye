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
  let calls=0, resets=0, granted=false, offline=true;
  const main={};
  const ctx={api:{clearOrderHistory(){ resets++; }},mineSso:()=>({c:{id:42,name:'Pilot'},A:{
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
  assert.equal(resets,1);
  granted=false;
  await ctx.mineFetch();
  assert.equal(resets,2);
  assert.equal(calls,2);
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

function lazyMarket() {
  let granted=false, starts=0, loads=0, opens=0, ready;
  const settings={mkt:{page:{type:34}}};
  const ctx={load:k=>settings[k], sso:()=>({current:()=>({id:7}), has:(scope,id)=>
    granted && scope==='esi-markets.read_character_orders.v1' && id===7}),
    featureScript:()=>{ loads++; return new Promise(resolve=>{ready=resolve;}); },
    $:()=>({}), t:k=>k, clearTimeout, placePromo:()=>{}, syncTabs:()=>{}, curView:'map'};
  vm.runInNewContext(part(read('app/map.js'),'  var marketApi,','  function initViews()'),ctx);
  ctx.marketApi={};
  return {ctx,settings,grant:()=>{granted=true;},counts:()=>[loads,starts,opens],
    async finish() {
      ready({init:()=>starts++,show:()=>opens++,openAssets:id=>{ctx.assets=id;},goPage:k=>{ctx.page=k;}});
      await ctx.marketLoading;
    }};
}
test('manual and authorized order monitors can start without opening Market', async()=>{
  for (const manual of [true,false]) {
    const m=lazyMarket();
    m.ctx.watchOrders();
    assert.deepEqual(m.counts(),[0,0,0]);
    if (manual) m.settings.mktMine=[{type:34,hub:'jita',price:3}];
    else m.grant();
    m.ctx.watchOrders(); m.ctx.watchOrders();
    await m.finish();
    assert.deepEqual(m.counts(),[1,1,0]);
  }
});
test('the last market destination wins while loading, including a filtered asset shortcut',async()=>{
  const m=lazyMarket();
  assert.equal(m.ctx.marketPage(),'i:34');
  m.ctx.curView='mkt';
  m.ctx.showMarket();
  m.ctx.showMarket({page:'b:assets',sys:30000142});
  assert.equal(m.ctx.marketPage(),'b:assets');
  await m.finish();
  assert.deepEqual(m.counts(),[1,1,1]);
  assert.equal(m.ctx.assets,30000142);
  assert.equal(m.ctx.page,undefined);
});
