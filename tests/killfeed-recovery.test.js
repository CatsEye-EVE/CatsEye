'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {read}=require('./helpers');

const start=Date.UTC(2026,11,21);
function response(body,status=200,after='') {
  return {status,ok:status===200,headers:{get:k=>k==='Retry-After'?after:null},json:async()=>body};
}
function kill(seq,id) {
  return response({sequence_id:seq,killmail_id:id,uploaded_at:start/1000,
    zkb:{locationID:50000001},esi:{solar_system_id:30000142,killmail_time:new Date(start).toISOString(),
    victim:{},attackers:[{character_id:99}]}});
}
// Deterministic timers. Drain promises after each task, as the browser event loop does.
function feed(send) {
  let time=start,next=0;
  const timers=new Map(),store={},requests=[],updates=[];
  function add(fn,delay,interval) {
    timers.set(++next,{fn,t:time+delay,interval});
    return next;
  }
  function remove(id) { timers.delete(id); }
  async function advance(ms) {
    const end=time+ms;
    await new Promise(resolve=>setImmediate(resolve));
    for(let n=0;n<2000;n++){
      const job=[...timers].sort((a,b)=>a[1].t-b[1].t)[0];
      if (!job || job[1].t>end) { time=end; return; }
      const [id,x]=job;
      time=x.t;
      if (x.interval) x.t+=x.interval;
      else timers.delete(id);
      x.fn();
      await new Promise(resolve=>setImmediate(resolve));
    }
    throw Error('unbounded retries');
  }
  const ctx={AbortController,Math:Object.assign(Object.create(Math),{random:()=>0.001}),
    setTimeout:(fn,ms)=>add(fn,ms),setInterval:(fn,ms)=>add(fn,ms,ms),
    clearTimeout:remove,clearInterval:remove};
  vm.runInNewContext(read('app/killfeed.js'),ctx);
  const api=ctx.WCFeed;
  api.init({keep:()=>true,now:()=>time,get:k=>store[k],set:(k,v)=>store[k]=structuredClone(v),
    onChange:()=>updates.push(Array.from(api.rows(),r=>r[1])),
    fetch:(url,opt)=>{
      const name=url.split('/').pop().replace('.json','');
      requests.push({name,at:time,signal:opt.signal});
      return Promise.resolve(send(name));
    }});
  api.start();
  return {api,requests,updates,advance};
}

test('stalled sequence body times out, releases boot and recovers without replaying a kill twice',async()=>{
  let boots=0;
  const x=feed(name=>{
    if(name==='sequence') return ++boots===1 ? response(new Promise(()=>{})) : response({sequence:2});
    return name==='3'?response(null,404):kill(+name,123);
  });
  await x.advance(20100);
  assert.equal(x.api.status().err,'offline');
  assert.equal(x.requests[0].signal.aborted,true);
  x.api.poke(); await x.advance(29000);
  assert.equal(boots,1);
  await x.advance(4000);
  assert.equal(boots,2);
  assert.equal(x.api.status().err,'');
  assert.deepEqual(Array.from(x.api.rows(),r=>r[1]),[123]);
  assert.equal(x.updates.filter(a=>a.includes(123)).length,1);
  x.api.stop();
});
test('service Retry-After blocks manual probes and reconnect backfills a missing sequence',async()=>{
  let boots=0;
  const x=feed(name=>{
    if (name==='sequence') return response({sequence:++boots===1?1:3});
    if (name==='2' && boots===1) return response(null,503,'10');
    return +name>3?response(null,404):kill(+name,100+Number(name));
  });
  await x.advance(1000);
  assert.equal(x.api.status().err,'busy');
  x.api.poke();
  await x.advance(8900);
  assert.equal(boots,1);
  await x.advance(8200);
  assert.equal(boots,2);
  assert.deepEqual(Array.from(x.api.rows(),r=>r[1]).sort(),[101,102,103]);
  x.api.stop();
});
test('old forward response cannot publish after stop and restart',async()=>{
  let finish,boots=0;
  const x=feed(name=>{
    if (name==='sequence') return response({sequence:++boots});
    if (name==='2' && boots===1) return new Promise(resolve=>{finish=resolve;});
    return +name>2?response(null,404):kill(+name,+name+100);
  });
  await x.advance(1100);
  x.api.stop(); x.api.start();
  await x.advance(50);
  finish(kill(2,999));
  await x.advance(3000);
  assert.deepEqual(Array.from(x.api.rows(),r=>r[1]).sort(),[101,102]);
  assert.equal(x.updates.some(a=>a.includes(999)),false);
  x.api.stop();
});
test('malformed attackers do not leave the forward reader locked',async()=>{
  let boots=0;
  const x=feed(name=>{
    if(name==='sequence') return response({sequence:++boots});
    if(name==='2' && boots===1) return response({sequence_id:2,killmail_id:9,uploaded_at:1,
      zkb:{locationID:50000001},esi:{killmail_time:new Date(start).toISOString(),attackers:[null]}});
    return +name>2?response(null,404):kill(+name,+name);
  });
  await x.advance(1000);
  assert.equal(x.api.status().err,'offline');
  await x.advance(33000);
  assert.equal(boots,2);
  assert.equal(x.api.status().err,'');
  assert.equal(x.api.rows().length,2);
  x.api.stop();
});

test('a 50-minute outage cannot turn ten minutes of coverage into a complete hour',async()=>{
  let headReads=0;
  const x=feed(name=>{
    if(name==='sequence') return response({sequence:1});
    if(name==='2') return ++headReads===1?response(null,404):response(null,503,'3600');
    return response({sequence_id:1,killmail_id:111,uploaded_at:start/1000-600,
      esi:{killmail_time:new Date(start-600000).toISOString(),solar_system_id:30000142}});
  });
  await x.advance(1000);
  const before=x.api.status();
  assert.equal(before.cover,10);
  assert.ok(before.at>before.checkedAt);
  assert.equal(before.stale,false);
  await x.advance(50*60000);
  const after=x.api.status();
  assert.equal(after.err,'busy');
  assert.equal(after.cover,10);
  assert.equal(after.checkedAt,before.checkedAt);
  assert.equal(after.stale,true);
  assert.equal(headReads,2);
  x.api.stop();
});

test('forward confirmation expires independently of historical responses and survives a tab restart',async()=>{
  const x=feed(name=>name==='sequence'?response({sequence:1}):name==='2'?response(null,404):kill(1,42));
  await x.advance(601);
  const stamp=x.api.status().checkedAt;
  x.api.stop();
  await x.advance(90001-(start+601-stamp));
  assert.equal(x.api.status().stale,true);
  x.api.start();
  assert.equal(x.api.status().checkedAt,stamp);
  assert.equal(x.api.status().syncing,true);
  await x.advance(600);
  assert.ok(x.api.status().checkedAt>stamp);
  assert.equal(x.api.status().stale,false);
  assert.equal(x.api.status().syncing,false);
  x.api.stop();
});

test('missing top file never certifies older ranges as current even after filling ends',async()=>{
  const x=feed(name=>name==='sequence'?response({sequence:3}):+name>=3?response(null,404):kill(+name,+name));
  await x.advance(3500);
  const f=x.api.status();
  assert.ok(f.checkedAt);
  assert.equal(f.filling,false);
  assert.equal(f.cover,0);
  assert.equal(f.syncing,true);
  x.api.stop();
});

test('before initialization the feed reports an unconfirmed position without reading the clock adapter',()=>{
  const f=require('../app/killfeed').status();
  assert.equal(f.checkedAt,0);
  assert.equal(f.on,false);
  assert.equal(f.cover,0);
});
