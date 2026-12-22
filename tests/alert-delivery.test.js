'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const {read} = require('./helpers');
const delivery = require('../app/alert-delivery');
const event = {key:'bm:30000142',eventId:'camp',title:'Test Pilot',tag:'title tag',body:'Private alert',url:'secret'};
function setup() {
  let data='', hook='test-hook', queue=Promise.resolve();
  const calls=[];
  const storage={getItem:()=>data,setItem:(key,value)=>{data=value;}};
  const locks={request:(name,fn)=>queue=queue.then(fn)};
  const env={
    crypto:webcrypto, localStorage:storage, navigator:{locks},
    wcDesktop:{window:action=>calls.push(action)},
    Notification:class { constructor(title,opt){calls.push({title,opt,n:this});} close(){calls.push('close');} }
  };
  env.Notification.permission='granted';
  const create=()=>delivery.create(env,()=>hook,(...args)=>calls.push(args),a=>calls.push(a.key));
  return {calls,env,storage,create,setHook:h=>{hook=h;},read:()=>data};
}
test('concurrent pages share each external channel but preserve the click action and distinct warnings',async()=>{
  const s=setup(), a=s.create(), b=s.create();
  await Promise.all([a.send(event),b.send({...event,title:'localized elsewhere'})]);
  assert.equal(s.calls.length,3);
  assert.equal(s.calls[0][2],'secret');
  assert.equal(s.calls[1],'flash');
  assert.equal(s.calls[2].opt.body,event.body);
  s.calls[2].n.onclick();
  assert.deepEqual(s.calls.slice(3),['focus',event.key,'close']);
  assert.match(s.read(),/^\[\["[a-f0-9]{64}",\d+,7\]\]$/);
  await s.create().send(event);
  await b.send({...event,eventId:'fight'});
  assert.equal(s.calls.length,9);
});
test('suppression expires, corrupt or future rows are ignored and quiet events leave no receipt',async()=>{
  const s=setup(), a=s.create();
  await a.send({...event,quiet:true});
  assert.equal(s.read(),'');
  s.storage.setItem('', 'broken');
  await a.send(event);
  const row=JSON.parse(s.read())[0];
  for (const at of [Date.now()+100000, Date.now()-90000]) {
    s.storage.setItem('',JSON.stringify([[row[0],at,7],['text',Date.now(),1]]));
    await s.create().send(event);
    assert.equal(JSON.parse(s.read()).length,1);
  }
  assert.equal(s.calls.length,9);
});
test('rotated webhook is not used for a pending event and an unsent channel stays available',async()=>{
  const s=setup(), a=s.create();
  const pending=a.send(event);
  s.setHook('different-hook');
  await pending;
  assert.equal(s.calls.length,2);
  await a.send(event);
  assert.deepEqual(s.calls[2],[event.title+' · '+event.tag,event.body,event.url]);
});
test('blocked locks, unavailable storage or missing crypto still allow a local warning',async()=>{
  for(const mode of ['quota','storage','crypto']) {
    const s=setup(), a=s.create();
    s.env.navigator.locks.request=async()=>{throw Error('blocked');};
    if(mode==='crypto') delete s.env.crypto;
    else if(mode==='storage') delete s.env.localStorage;
    else s.storage.setItem=()=>{throw Error('quota');};
    await a.send(event);
    await a.send(event);
    assert.equal(s.calls.length,3);
    assert.equal(s.read(),'');
  }
});
test('phone worker fallback is triggered once and denied notifications do not block other channels',async()=>{
  const s=setup();
  s.env.Notification=class { constructor(){throw Error('mobile');} };
  s.env.Notification.permission='denied';
  await s.create().send(event);
  assert.equal(s.calls.length,2);
  s.env.Notification.permission='granted';
  s.env.navigator.serviceWorker={getRegistration:async()=>({showNotification:title=>s.calls.push(title)})};
  await s.create().send(event);
  await s.create().send(event);
  assert.equal(s.calls.length,3);
  assert.equal(s.calls[2],event.title+' · '+event.tag);
});
test('each map keeps its own history even when a dispatch is suppressed',async()=>{
  const src=read('app/map.js'), s=setup(), jobs=[];
  const page=()=>{
    const ctx={window:{WCAlertDelivery:{create:()=>{const a=s.create();return {send:x=>jobs.push(a.send(x))};}}},
      dcHook:null,dcSend:null,goAlert:null,alertLog:[],renderAlerts(){}};
    vm.runInNewContext(src.slice(src.indexOf('  var delivery;'),src.indexOf('  // an alert opens')),ctx);
    ctx.notify({...event});
    ctx.notify({key:'km:1',quiet:true});
    return ctx;
  };
  const a=page(), b=page();
  await Promise.all(jobs);
  assert.equal(jobs.length,2);
  assert.equal(s.calls.length,3);
  for(const ctx of [a,b]) assert.deepEqual(Array.from(ctx.alertLog,x=>x.key),['km:1',event.key]);
});
test('a kind switched off for one channel still goes out on the other, and nothing is lost when it is switched on',async()=>{
  const s=setup();
  let off={os:false};
  const a=delivery.create(s.env,()=>'test-hook',(...x)=>s.calls.push(x),()=>{},(x,way)=>x.key.startsWith('bm:')?off[way]!==false:true);
  await a.send(event);
  assert.equal(s.calls.length,1);
  assert.equal(s.calls[0][2],'secret');
  off={dc:false};
  await a.send(event);
  assert.deepEqual([s.calls.length,s.calls[1]],[3,'flash']);
  await a.send({...event,eventId:'later'});
  assert.equal(s.calls.length,5,'Discord off');
  await a.send({...event,key:'fight:1'});
  assert.equal(s.calls.length,8,'another kind is untouched');
});
test('the settings list decides per kind and an unknown or damaged setting sends as before',()=>{
  const src=read('app/map.js'), at=src.indexOf('  var ALERT_KINDS'), end=src.indexOf('  function alertWaysHtml()');
  const make=(saved)=>new Function('load','save',src.slice(at,end)+src.slice(src.indexOf('  function setAlertWay('),src.indexOf('  // an alert opens'))+'\nreturn {alertAllowed,setAlertWay};')(()=>saved.v,(k,v)=>{saved.v=v;});
  const saved={v:{}}, f=make(saved);
  f.setAlertWay('near-dc',false);
  assert.deepEqual(saved.v,{near:{dc:false}});
  assert.equal(f.alertAllowed({key:'near:1:camp'},'dc'),false);
  assert.equal(f.alertAllowed({key:'near:1:camp'},'os'),true);
  assert.equal(f.alertAllowed({key:'bm:1'},'dc'),true);
  f.setAlertWay('near-dc',true);
  assert.equal(f.alertAllowed({key:'near:1'},'dc'),true);
  f.setAlertWay('other-dc',false); f.setAlertWay('near-mail',false);
  assert.deepEqual(saved.v,{near:{}});
  for(const v of [null,[],'x',{near:null}]) assert.equal(make({v}).alertAllowed({key:'near:1'},'os'),true);
  for(const kind of ['bm','near','fo','fight']) assert.ok(src.includes("key: '"+kind+":'"),kind);
});
