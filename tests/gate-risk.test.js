'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const risk = require('../app/gate-risk');
const now = 1850000000000, min = 60000;
const kill = (minutes, att=[1], extra={}) => ({t:now-minutes*min, att, ...extra});
const rows = (...list) => [{sg:42,list}];

test('old kills and attackers do not turn a new solo kill into a current camp',()=>{
  const r=risk.create({});
  for(const list of [[kill(35),kill(3)],[kill(55,[2,3,4]),kill(3)],[kill(30),kill(1)]]) {
    const result=r.camps(rows(...list),now);
    assert.equal(result.status,'recent');
    assert.equal(result.gates[0].n,2);
  }
  assert.equal(r.camps(rows(kill(29),kill(3)),now).status,'camp');
  assert.equal(r.camps([{sg:1,list:[kill(2)]},{sg:2,list:[kill(3)]}],now).status,'recent');
});
test('one kill needs four distinct attackers in the last 15 minutes',()=>{
  const r=risk.create({});
  assert.equal(r.camps(rows(kill(1,[1,2,3,3])),now).status,'recent');
  assert.equal(r.camps(rows(kill(1,[1,2,3,4])),now).status,'camp');
  assert.equal(r.camps(rows(kill(15,[1,2,3,4])),now).status,'recent');
});
test('cached camp, smartbomb and HIC labels expire on the correct boundaries without another feed',()=>{
  const r=risk.create({}), batch=rows(kill(0,[1,2,3,4],{bubble:true}),kill(20,[1],{sb:true}));
  const first=r.camps(batch,now);
  assert.strictEqual(r.camps(batch,now+10*min-1),first);
  assert.equal(r.camps(batch,now+10*min).status,'camp');
  assert.equal(r.camps(batch,now+15*min).status,'recent');
  assert.equal(r.camps(batch,now+15*min).sb,now-20*min);
  assert.equal(r.camps(batch,now+40*min).sb,0);
  assert.equal(r.camps(batch,now+60*min).status,'');
  assert.equal(r.camps(batch,now+60*min).bubble,false);
  assert.equal(r.camps(batch,now).status,'camp');
});
test('positions arriving later can discard distant kills, keeping the 300 km boundary',()=>{
  const info={}, batch=rows(kill(1,[1],{p:[300010,0,0]}),kill(1,[1],{p:[300011,0,0]}));
  assert.equal(risk.create(info).camps(batch,now).status,'camp');
  info[42]=[13,10,0,0];
  const result=risk.create(info).camps(batch,now);
  assert.equal(result.gates[0].n,1);
  assert.equal(result.status,'recent');
});
test('ganks sort without mutating the feed and expire at 15, 30 and 60 minutes',()=>{
  const r=risk.create({}), batch=[kill(10),kill(0)];
  const first=r.ganks(batch,now);
  assert.equal(first.list[0],batch[1]);
  assert.strictEqual(r.ganks(batch,now+1000),first);
  assert.equal(r.ganks(batch,now+15*min).status,'gank');
  assert.equal(r.ganks(batch,now+20*min).status,'recent');
  assert.equal(r.ganks(batch,now+50*min).list.length,1);
  assert.equal(r.ganks(batch,now+60*min).status,'');
  assert.equal(r.ganks([kill(15)],now).status,'recent');
  assert.equal(r.ganks([kill(14)],now).status,'gank');
});
test('a replacement batch invalidates cached danger immediately and invalid times are ignored',()=>{
  const r=risk.create({});
  assert.equal(r.camps(rows(kill(0,[1],{sb:true})),now).status,'camp');
  assert.equal(r.camps(rows(kill(0)),now).status,'recent');
  assert.equal(r.camps(rows(kill(60),kill(NaN)),now).status,'');
  assert.equal(r.ganks([kill(NaN),kill(61)],now).status,'');
});
