'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {create} = require('../app/update-controller');
const full = {latest:'5.0.1',newer:true,pack:false};
const pack = {...full,pack:true};
function fixture(checks, installs=[], applies=[]) {
  const actions=[], stages=[];
  function take(arr) {
    if (!arr.length) throw Error('unexpected operation');
    const value=arr.shift();
    if(value instanceof Error) throw value;
    return value;
  }
  const flow=create({
    check(){ actions.push('check'); return take(checks); },
    install(o){ actions.push(o.packOnly?'pack':'full'); return take(installs); },
    apply(){ actions.push('apply'); return take(applies); }
  },{render(s){stages.push(s.st);},openRelease(){actions.push('page');}});
  return {flow,actions,stages,state:flow.state};
}
test('manual and periodic checks share one result and a failed check is retryable',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let done;
  const {flow,actions,state}=fixture([new Promise(resolve=>{done=resolve;}),new Error('offline'),full]);
  const first=flow.check(false);
  assert.equal(flow.check(true),first);
  assert.equal(flow.check(true),first);
  assert.equal(state.st,'checking');
  done({error:'check'});await first;
  assert.equal(state.st,'checkErr');
  await flow.check(true);
  assert.equal(state.st,'checkErr');
  await flow.check(true);
  t.mock.timers.tick(6000);
  assert.equal(state.st,null);
  assert.equal(state.info.latest,full.latest);
  assert.deepEqual(actions,['check','check','check']);
});
test('retry after a missing asset reads the release again before downloading',async()=>{
  const {flow,state,actions}=fixture([full,full],[{error:'notyet'},{how:'opened',kind:'zip',file:'latest.zip'}]);
  await flow.check(true);await flow.install();
  assert.equal(state.st,'err');
  assert.deepEqual(state.note,['upd.errNotYet']);
  await flow.install();
  assert.deepEqual(actions,['check','full','check','full']);
  assert.deepEqual(state.note,['upd.howZip','latest.zip']);
  flow.dismiss();
  assert.equal(state.note,null);
});
test('a changed release or full-app fallback waits for another click',async()=>{
  for(const next of [full,{...pack,latest:'5.0.2'}]){
    const {flow,actions,state}=fixture([pack,next],[{error:'disk'},{how:'restart'}]);
    await flow.check(false);
    assert.equal(state.st,null);
    await flow.install();
    assert.deepEqual(actions,['check','pack','check']);
    assert.equal(state.info,next);
    if(!next.pack) {
      await flow.install();
      assert.deepEqual(actions,['check','pack','check','full']);
    }
  }
});
test('failed pack apply and an interrupted recheck can recover with a single explicit apply',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const ready={how:'ready',version:'5.0.1'};
  const {flow,actions,state}=fixture([pack,{error:'check'},pack],[ready,ready],[new Error('ipc'),{version:'5.0.1'}]);
  await flow.check(false);
  assert.equal(state.st,'ready');
  await flow.install();
  assert.equal(state.st,'err');
  assert.equal(state.ready,null);
  await flow.install();
  assert.equal(state.st,'checkErr');
  t.mock.timers.tick(5000);
  await flow.install();
  assert.equal(state.st,'applying');
  await flow.install();await flow.check(true);
  assert.deepEqual(actions,['check','pack','apply','check','check','pack','apply']);
});
test('a failed manual download does not trigger background installation or repeated release windows',async()=>{
  const {flow,state,actions}=fixture([full,full],[{error:'sign'},{error:'disk'}]);
  await flow.check(false);await flow.install();
  assert.deepEqual(state.note,['upd.errSign']);
  flow.dismiss();await flow.install();
  assert.deepEqual(state.note,['upd.errDisk']);
  assert.deepEqual(actions,['check','full','page','check','full']);
});
test('a new version that could not be started says so, and the next click tries again',async()=>{
  const {flow,state,actions}=fixture([full,full],[{error:'launch'},{how:'restart'}]);
  await flow.check(false);await flow.install();
  assert.equal(state.st,'err');assert.deepEqual(state.note,['upd.errLaunch']);
  await flow.install();
  assert.equal(state.st,'restart');assert.deepEqual(actions,['check','full','check','full']);
});
test('concurrent clicks do not repeat downloads, invalid and late progress are ignored',async()=>{
  let done;
  const {flow,actions,state}=fixture([full],[new Promise(resolve=>{done=resolve;})]);
  await flow.check(false);
  const task=flow.install();flow.install();flow.check(true);
  for (const pct of [10,'bad',0,NaN,Infinity,8]) flow.progress({stage:'dl',pct});
  assert.equal(state.pct,10);
  flow.progress({stage:'dl',pct:150});
  assert.equal(state.pct,100);
  done({how:'restart'});await task;
  flow.progress({stage:'dl',pct:123});flow.install();
  assert.equal(state.st,'restart');
  assert.deepEqual(actions,['check','full']);
});
test('an invalid reply cannot advance to ready or start a fallback download',async()=>{
  const {flow,state,actions}=fixture([{newer:true,latest:'bad',pack:true},full],[{}]);
  await flow.check(false);
  assert.equal(state.info,null);
  await flow.check(false);await flow.install();
  assert.equal(state.st,'err');
  assert.deepEqual(actions,['check','check','full']);
});
