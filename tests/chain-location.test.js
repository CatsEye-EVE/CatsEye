// Exercise only the automatic chain tracker, independent of the active pilot on the map.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {read}=require('./helpers');
const src=read('app/chain.js');
function fixture() {
  const flush=()=>new Promise(setImmediate);
  const env={chars:{},autoOn:true,pollTimer:0,POLL_MS:10000,shown:true,share:{on:true},lastWhere:'',
    HERE_MAX:20, sent:[], moves:[], permitted:[7,8], renderBar(){}, render(){}, expire:()=>false,
    clearTimeout(){},setTimeout(){},now:()=>123,roomLive:()=>true,
    roomApi:()=>({roomSend:msg=>env.sent.push(Array.from(msg.w,x=>x.i))}),
    moved:(prev,cur)=>env.moves.push([prev && prev.sys,cur.sys]),
    sso:()=>({chars:()=>[7,8].map(id=>({id,name:'P'+id})),
      enabled:(k,id)=>k==='loc' && env.permitted.includes(id),
      esi:(path,{char})=>env.read(path,char)}),
    read:async(path,char)=>({body:{online:true,solar_system_id:30000000+char}})};
  const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
  vm.runInNewContext(part('  var pollRound =','  function moved(')+part('  function myWhere()', '  // ---------- kills and jumps'),env);
  env.tick=async()=>{env.poll();await flush();};
  return env;
}
test('tracking off or last location scope removed clears the shared list once', async()=>{
  for(const stop of [c=>{c.autoOn=false;},c=>{c.permitted=[];}]){
    const c=fixture();
    await c.tick(); stop(c); await c.tick(); await c.tick();
    assert.deepEqual(c.sent,[[7,8],[]]);
    assert.equal(c.myWhere().length,0);
  }
});
test('failed position is not shared as current or used for a wormhole crossing on recovery', async()=>{
  const c=fixture(), read=c.read;
  await c.tick();
  c.read=(path,id)=>id===7 && path.endsWith('location/')?Promise.reject(Error('outage')):read(path,id);
  await c.tick();
  assert.deepEqual(c.sent.at(-1),[8]);
  c.read=async(path,id)=>id===7?{body:{online:true,solar_system_id:31000007}}:read(path,id);
  await c.tick();
  assert.deepEqual(c.moves.find(m=>m[1]===31000007),[null,31000007]);
  assert.deepEqual(c.sent.at(-1),[7,8]);
});
test('late rejection from the previous poll cannot erase a fresh position, with sharing disabled', async()=>{
  const c=fixture(), read=c.read;
  c.share.on=false;
  let reject;
  c.read=(path,id)=>id===7?new Promise((_,no)=>{reject=no;}):read(path,id);
  await c.tick(); c.read=read; await c.tick();
  reject(Error('late')); await new Promise(setImmediate);
  assert.equal(c.myWhere().length,2);
  assert.equal(c.sent.length,0);
});
test('scope removal takes effect before a different pilot finishes loading', async()=>{
  const c=fixture();
  await c.tick();
  c.permitted=[8];
  let complete;
  c.read=()=>new Promise(resolve=>{complete=resolve;});
  c.poll();
  assert.deepEqual(c.sent.at(-1),[8]);
  complete({body:{online:false}});
  await new Promise(setImmediate);
  assert.deepEqual(c.sent.at(-1),[]);
});
