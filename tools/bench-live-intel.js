// Count reads of gate neighbour lists on the shipped graph, not CPU time or FPS.
'use strict';
const assert=require('node:assert/strict');
const {mapGraph}=require('../tests/helpers');
const intel=require('../app/live-intel');
const {S,adj}=mapGraph(), byId=Object.fromEntries(S.map(s=>[s.id,s.i]));
const now=Date.UTC(2026,11,21), max=3;

// Original map search: one breadth-first search per recent gang.
function original(gangs,path,graph) {
  const out=[], goal=new Set(path);
  for(const g of gangs) {
    if(now-g.last>20*60000) continue;
    const i=byId[g.path[g.path.length-1].sys], seen=new Set([i]);
    let q=[i];
    search: for(let d=0;d<=max && q.length;d++) {
      const next=[];
      for(const x of q) {
        if(goal.has(x)) {out.push({g,i,d});break search;}
        for(const j of graph[x]) if(!seen.has(j)) {seen.add(j);next.push(j);}
      }
      q=next;
    }
  }
  return out.sort((a,b)=>a.d-b.d || b.g.last-a.g.last);
}
function observed(inc) {
  return new Proxy(adj,{get(list,k) {
    if(typeof k==='string' && /^\d+$/.test(k)) inc();
    return list[k];
  }});
}
let readsBefore=0, readsAfter=0, heads=0, matches=0;
const before=observed(()=>readsBefore++), after=observed(()=>readsAfter++);
for(let i=0;i<500;i++) {
  const path=Array.from({length:1+i%50},(_,j)=>(i*701+j*751)%S.length);
  const groups=Array.from({length:1+i%80},(_,n)=>({
    path:[{sys:S[(n*791+i*53)%S.length].id}],last:now-(i+n)%24*60000
  }));
  const actual=intel.nearby(groups,path,byId,after,max,now);
  assert.deepEqual(actual,original(groups,path,before));
  heads+=groups.length;
  matches+=actual.length;
}
console.log(JSON.stringify({cases:500,heads,matches,readsBefore,readsAfter}));
