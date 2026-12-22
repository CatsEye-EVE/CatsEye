'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read} = require('./helpers');

function market() {
  let now = Date.UTC(2026,11,21,1);
  class Clock extends Date { static now() { return now; } }
  const data = new Map(), calls = [];
  const ctx = {Date:Clock, setTimeout, clearTimeout,
    localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
  vm.runInNewContext(read('app/mkt.js'),ctx);
  function opt(reply) {
    return {fetch:async url=>{
      calls.push(url);
      const headers = await reply(url);
      return {ok:true,headers:{get:k=>headers[k] || null},json:async()=>[]};
    }};
  }
  return {m:ctx.WCMkt, data, calls, opt, now, advance:ms=>{now+=ms;}};
}

test('a restored price history expires in memory at the original server deadline',async()=>{
  const {m,data,calls,opt,now,advance} = market();
  const key='wcmap:mh:1:34';
  data.set(key,JSON.stringify({exp:now+1000,h:[[42]]}));
  const readHistory=()=>m.history(1,34,opt(()=>({expires:new Date(now+4000).toUTCString()})));
  assert.equal((await readHistory())[0][0],42);
  assert.equal(calls.length,0);
  advance(1000);
  assert.equal((await readHistory()).length,0);
  assert.equal(JSON.parse(data.get(key)).exp,now+4000);
  advance(2999); await readHistory();
  assert.equal(calls.length,1);
  advance(1); await readHistory();
  assert.equal(calls.length,2);
});

test('no-store and no-cache share only pending work and write no history',async()=>{
  for (const cc of ['private, NO-STORE','max-age=300, no-cache']) {
    const {m,data,calls,opt}=market();
    const get=()=>m.history(1,34,opt(()=>({'cache-control':cc})));
    await Promise.all([get(),get()]);
    assert.equal(calls.length,1);
    await get();
    assert.equal(calls.length,2);
    assert.equal(data.size,0);
  }
});

test('earliest order page expiry accounts for Age and coalesces fresh reads',async()=>{
  const {m,calls,opt,advance}=market();
  const get=()=>m.orders(1,34,opt(url=>url.endsWith('page=1') ?
    {'x-pages':'2','cache-control':'max-age=100'} :
    {'cache-control':'s-maxage=90, max-age="10"', age:'8'}));
  await Promise.all([get(),get()]);
  advance(1999); await get();
  assert.equal(calls.length,2);
  advance(1); await get();
  assert.equal(calls.length,4);
});

test('station prices deduplicate type sets, forget failed reads and keep input unchanged',async()=>{
  const {m,calls,opt,advance}=market();
  const input=[35,34,35];
  const get=ids=>m.stationPrices(7,ids,opt(()=>{
    if (calls.length===1) throw Error('offline');
    return {'cache-control':'max-age=1'};
  }));
  await assert.rejects(get(input),/offline/);
  await Promise.all([get(input),get([34,35])]);
  assert.deepEqual(input,[35,34,35]);
  assert.equal(calls.length,2);
  assert.ok(calls[1].endsWith('types=34,35'));
  advance(1000); await get(input);
  assert.equal(calls.length,3);
});

test('queued requests survive cache eviction and the result store is bounded',async()=>{
  const {m,calls,opt}=market();
  let release;
  const get=id=>m.stationPrices(1,[id],opt(()=>id===1 ? new Promise(resolve=>{release=resolve;}) : {}));
  const first=get(1);
  for (let id=2;id<=514;id++) await get(id);
  const again=get(1);
  release({});
  await Promise.all([first,again]);
  assert.equal(calls.length,514);
  await get(2);
  assert.equal(calls.length,515);
});
