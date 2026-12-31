'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../app/economy'),M=require('../app/mkt');
const a={sells:[{p:1000,q:100}]}, b={buys:[{p:1200,q:100,min:20}],sell:1250};
const config={budget:102000,space:100,shipping:20,fee:{tax:.05,broker:.01},mode:'buy',min:10,days:3,share:10};
const row={id:34,a,b,vol:1,daily:500};
test('Use the single-item order book, including bid minimum and fees',()=>{
 const one=M.haul(a,b,config.fee,{cap:100,mode:'buy'});
 assert.equal(one.profit,14000);
 const r=E.trade(row,config);
 assert.equal(r.profit,12000);assert.equal(r.roi,12);
 assert.equal(r.q,100);assert.equal(E.trade(row,{...config,space:19}),null);
 assert.equal(E.trade(row,{...config,budget:102000-1}).q,99);
 assert.equal(E.trade({...row,b:{buys:[]}},config),null);
 assert.equal(E.trade({...row,daily:0},{...config,mode:'sell'}),null);
 assert.equal(E.trade(row,{...config,mode:'sell',days:1}).q,50);
});

test('silver sees a consistent prefix; no duplicated cargo',()=>{
 const batch=Array.from({length:8},(_,i)=>({...row,id:34+i}));
 const paid=E.scan(batch.concat(batch),config,true),free=E.scan(batch,config,false);
 assert.equal(paid.rank.length,8);assert.deepEqual(paid.rank.slice(0,5),free.rank);
 assert.ok(paid.space>=0&&paid.budget>=0);assert.equal(paid.load.length,1);
 assert.deepEqual([null,false,{tier:'Ruby'},{tier:'Obsidian'},{tier:'VIP'}].map(t=>E.rights(t).rules),[3,3,50,200,200]);
 for(const size of [100,500,1000])assert.equal(E.scan(Array.from({length:size},(_,id)=>({...row,id})),config,true).rank.length,size);
});
test('one notification per fresh crossing, no notification on missing or first quote',()=>{
 const rule={test:'lte',target:100,cool:1};
 assert.deepEqual([110,99,98,null,105,99].map((v,i)=>E.crossing(rule,v,(i+1)*60000)),[false,true,false,false,false,true]);
});
test('3M LP, no double counting a shared product, respect cash',()=>{
 const R=require('../app/lprank');
 const offers=[1,2].map(offer_id=>({offer_id,type_id:42,lp_cost:1000,quantity:1,isk_cost:10}));
 const W={hist:{42:[1000,50,28,100]},bp:{},side:'buy',tax:0,broker:0,horizon:1,bids:()=>[{p:100,q:5000}],asks:()=>[]};
 for(const budget of [0,500,20000]){
  const r=R.plan({...W,budget},offers,3000000);
  assert.ok(r.spent<=budget);
  assert.equal(r.rows.reduce((s,x)=>s+x.k,0),Math.min(budget/10,200));
  assert.equal(r.left+r.rows.reduce((s,x)=>s+x.o.lp_cost*x.k,0),3000000);
 }
});
test('PI 16 + 9 pilots with six planets, whichever group holds them',()=>{
 const p={rate:10,vol:1,at:1,capacity:200,stock:180,end:86400001,price:100,fee:0,cost:10,ship:1,tax:1,base:400};
 const l=Array.from({length:150},(_,i)=>({...p,group:i<96?'A':'B'}));
 assert.deepEqual([l.filter(x=>x.group==='A').length,l.filter(x=>x.group==='B').length],[96,54]);
 l.slice(0,6).forEach(x=>x.group='B');
 assert.equal(l.reduce((s,x)=>s+E.planet(x,1).profit,0),150*20*85);
 assert.equal(E.planet(p,1).due,7200001);assert.equal(E.planet(p,7200001).profit,0);
});
test('12h slot, missing data, reserved stock and maximum runs',()=>{
 const c={runs:1,me:0,te:0,time:0,mat:0,index:0,discount:0,facility:0,scc:0,freight:0,fee:{tax:0,broker:0}};
 const rec=[22,1,43200,[[34,10000000]]],prices={22:{sell:38000000},34:{sell:1}};
 const r=E.recipe(1,rec,c,prices,{34:1});assert.equal(r.day,56000000);
 assert.equal(E.recipe(1,rec,c,prices,{}),null);
 assert.equal(E.allocate(r.needs,{34:8000000},{34:1000000}).outlay,3000000);
 assert.equal(E.maxRuns(rec[3],c,{34:20000000}),2);
 assert.equal(E.stock({chars:[{id:1,state:'ok',missed:1}]},1,3),null);
});
test('overlap, unsold loot, unknown cost and wallet deduplication',()=>{
 const s={start:1,end:7200001,income:200000000,cost:0,unsold:10};
 assert.equal(E.report([s,s,s]).rate,300000000);
 const lot={char:1,id:1,type:3,at:1,qty:5,buy:true,price:5};
 const sell={...lot,id:2,at:2,qty:10,buy:false,price:10};
 const r=E.trades({tx:[lot,sell,sell,{...sell,id:3,client:2}],fees:[{char:1,at:2,id:1,v:3}]},[1,2],1,3);
 assert.equal(r.profit,22);assert.equal(r.unknown,5);assert.equal(r.cash,72);
});
test('all workspace labels ship in seven languages',()=>{
 const w={};require('vm').runInNewContext(require('./helpers').read('app/economy-text.js'),{window:w});
 for(const [k,v] of Object.entries(w.WCEconomyText))assert.equal(v.split('|').filter(Boolean).length,7,k);
});
