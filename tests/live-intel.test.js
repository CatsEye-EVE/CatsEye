'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const intel=require('../app/live-intel');
const {mapGraph}=require('./helpers');
const byId={100:0,101:1};
test('gate grouping retains coordinates, attackers and all flags, without joining separate gates',()=>{
  const rows=[[1,77,41,100,501,0,1,2,[7],7],[2,78,42,100,502,null,null,null,[8],0],
    [3,79,43,100,501,5,0,0,[6],1],[4,80,44,999,501,0,0,0,[5],0]];
  const snapshot=structuredClone(rows);
  const x=intel.gates(rows,byId);
  assert.deepEqual(Object.keys(x),['0']);
  assert.deepEqual(x[0].map(g=>[g.sg,g.list.length]),[[501,2],[502,1]]);
  assert.deepEqual(x[0][0].list[0],{t:41,p:[0,1,2],att:[7],bubble:true,pod:true,sb:true});
  assert.equal(x[0][1].list[0].p,null);
  assert.notEqual(x[0],intel.gates(rows,byId)[0]);
  assert.deepEqual(rows,snapshot);
});
test('militia, highsec and beacon layers respect system ids, time ranges and event order',()=>{
  const militia=intel.militia([[1,2,5,100,9,[8],11,7],[2,3,6,100,9,[7,8],12,8]],byId)[0];
  assert.deepEqual(militia.kills.map(k=>k.id),[3,2]);
  assert.deepEqual(militia.sides,{7:1,8:1,9:1});
  assert.deepEqual([militia.n,militia.last,militia.isk,militia.lost[9]],[2,6,15,2]);
  assert.deepEqual(intel.ganks([[1,2,3,101,4,5,6,[7,8],0]],byId),{1:[{id:2,t:3,ship:5,isk:6,att:2}]});
  const beacon=[1,2,30,100,60244];
  assert.deepEqual(intel.beacons([beacon,[2,3,29,100,60244],[3,4,40,100,321]],byId,60244,3600030),{0:[beacon]});
});
test('nearby gangs retain the shortest gate distance and freshest-first ordering',()=>{
  const adj=[[1],[0,2],[1,3],[2,4],[3],[]],ids={10:0,11:1,12:2,13:3,14:4,15:5};
  const gang=(sys,age)=>({path:[{sys}],last:2000000-age});
  const gangs=[gang(11,100),gang(13,80),gang(12,60),gang(14,50),gang(15,40),gang(10,1200001),gang(99,0)];
  assert.deepEqual(intel.nearby(gangs,[0,4],ids,adj,1,2000000).map(x=>[x.i,x.d]),[[4,0],[3,1],[1,1]]);
  assert.deepEqual(intel.distances([0],adj,3),{0:0,1:1,2:2,3:3});
});
test('compare both gang-search strategies with one search per head on the shipped gate graph',()=>{
  const {S,adj}=mapGraph(),ids=Object.fromEntries(S.map(s=>[s.id,s.i]));
  for(const [len,count] of [[2,40],[45,9],[12,12]]) {
    const path=Array.from({length:len},(_,i)=>(i*583)%S.length);
    const gangs=Array.from({length:count},(_,n)=>({last:n,path:[{sys:S[(n*191)%S.length].id}]}));
    const expected=[];
    for(const g of gangs){
      const head=ids[g.path[0].sys],seen=new Set([head]);
      let queue=[head];
      for(let d=0;d<=3;d++){
        if(queue.some(i=>path.includes(i))) {expected.push({g,i:head,d});break;}
        queue=queue.flatMap(i=>adj[i]).filter(i=>!seen.has(i)&&seen.add(i));
      }
    }
    expected.sort((a,b)=>a.d-b.d||b.g.last-a.g.last);
    assert.deepEqual(intel.nearby(gangs,path,ids,adj,3,100),expected);
  }
});
