'use strict';
const {read} = require('./helpers');
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const H=3600000;
function fixtures() {
  const data=new Map(), calls=[];
  let now=Date.parse('2026-12-30T11:00:00Z');
  const idb={open() {
    const open={result:{transaction() {
      const tx={objectStore:()=>({
        get(key) { const req={result:structuredClone(data.get(key))}; queueMicrotask(()=>{req.onsuccess();tx.oncomplete?.();});return req; },
        put(value,key){data.set(key,structuredClone(value));}
      })};
      return tx;
    }}};
    queueMicrotask(()=>open.onsuccess());
    return open;
  }};
  const start=(cc='max-age=60', indexedDB=idb)=>{
    const c={setTimeout,clearTimeout,AbortController,indexedDB,Date:class extends Date {static now(){return now;}},
      fetch:async url=>{
        calls.push(url);
        const value=url.includes('sovereignty/systems')?{solar_systems:[]}:url.startsWith('data/')||url.endsWith('custom')?{t:[1]}:[];
        return Response.json(value,{headers:{'last-modified':new Date(now).toUTCString(),'cache-control':cc}});
      }};
    c.window=c.self=c;
    for(const k of ['net','live']) vm.runInNewContext(read('app/'+k+'.js'),c);
    return c;
  };
  return {start,data,calls,advance(ms){now+=ms;}};
}
const settle=()=>new Promise(r=>setImmediate(r));
const build=(ctx, opt={}, prev={})=>ctx.WCLive.buildLive({s:[[1]]},prev,{skip:{scout:true,coal:true,fw:true,inc:true},...opt});
test('five public ESI layers survive reopening without renewing Age or the source times',async()=>{
  const f=fixtures(), start=()=>f.start('max-age=60');
  const prev=await build(start());
  await settle();assert.equal(f.data.size,5);assert.equal(f.calls.length,5);
  f.advance(59000);
  const page=start(), restored=await build(page,{},prev);
  assert.equal(restored.hAt,prev.hAt);assert.equal(f.calls.length,5);
  f.advance(1001);await build(page);assert.equal(f.calls.length,10);
});
test('a newer bundled layer and custom headers never reuse the old public row',async()=>{
  const f=fixtures();await build(f.start());await settle();
  f.advance(1000);await build(f.start(),{},{hAt:'2026-12-30T11:00:01Z'});
  assert.equal(f.calls.length,6);
  await build(f.start(),{headers:{'Accept-Language':'fr'}});assert.equal(f.calls.length,11);
  await settle();assert.equal(f.data.size,5);
});
test('only the three public reports persist and their expiry never slides forward',async()=>{
  const f=fixtures();
  const read=(k,url='data/'+k+'.json')=>f.start().WCNet.report(k,url,x=>Array.isArray(x.t));
  for (const k of ['heat','lprank','et-hours']) await read(k);
  await settle();assert.equal(f.calls.length,3);
  f.advance(H-100);
  for (const k of ['heat','lprank','et-hours']) await read(k);
  assert.equal(f.calls.length,3);
  f.advance(101);
  for (const k of ['heat','lprank','et-hours']) await read(k);
  assert.equal(f.calls.length,5);
  await read('heat','https://example.org/custom');await read('wallet');await settle();
  assert.equal(f.calls.length,7);assert.equal(f.data.size,3);
  f.advance(5*H);await read('lprank');assert.equal(f.calls.length,8);
});
test('unavailable storage, private, no-store, no-cache and malformed responses do not leave rows', async()=>{
  for(const cc of ['private, max-age=60','no-store','no-cache','denied']) {
    const f=fixtures(), c=cc==='denied'?f.start('max-age=60',{open(){throw Error('denied');}}):f.start(cc);
    await build(c);await c.WCNet.report('heat','data/heat.json',()=>true);
    await settle();assert.equal(f.data.size,0);
  }
  const f=fixtures();
  await assert.rejects(f.start().WCNet.report('heat','data/heat.json',()=>false));
  await settle();assert.equal(f.data.size,0);
});
test('a replacement data provider cannot consume or overwrite a normal report', async()=>{
  const f=fixtures(), url='data/heat.json', valid=d=>Array.isArray(d.t);
  const page=f.start(), read=()=>page.WCNet.report('heat',url,valid);
  await read();await settle();
  page.WCNet.fetch=async()=>Response.json({t:[2]});
  assert.equal((await read()).body.t[0],2);await settle();
  assert.equal(f.data.get('heat').body.t[0],1);
});
