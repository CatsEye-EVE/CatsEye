'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const {read}=require('./helpers');
const layers=require('../app/map-layers');

function fixture(){
  const ops=[], stack=[], S=[0,1,2].map(i=>({i,x:i*10,y:i+4,pochFrom:[]}));
  const ctx={save(){stack.push(1);},restore(){assert.equal(stack.pop(),1);}};
  for(const op of ['arc','stroke','beginPath','closePath','moveTo','lineTo','fill','setLineDash','rect'])
    ctx[op]=(...args)=>ops.push([op,...args]);
  const hub=color=>({color});
  const opts={ctx,S,byId:{100:0,101:1,102:2},HUB:{turnur:hub('t'),thera:hub('w'),chain:hub('c')},
    sx:s=>s.x,sy:s=>s.y,alpha:c=>c,colorHidden:s=>s.hidden,iskTier:()=>'',};
  return {api:layers.create(opts),ops,stack,S,ctx,vis:s=>s.i<2};
}

test('coalitions, Pochven, staging systems and sovereignty fights retain independent visibility',()=>{
  const {api,S,ops,stack,vis,ctx}=fixture();
  const state={mode:'coal',layers:{camp:true,inc:true,poch:true}};
  S[0].sov=S[1].sov={a:{}};
  S[1].hidden=true;
  api.land(state,{land:[1,0.5],neutral:'blue'},S,2);
  assert.equal(ctx.fillStyle,'blue');
  S[0].pochChance=2;
  S[1].pochFrom=[0];
  api.activity(state,{},S,vis,S[1],3,2,[{i:1},{i:2}],[{i:0,sys:[1,2]}]);
  assert.deepEqual(ops.filter(x=>x[0]==='arc').map(x=>x.slice(1,4)),
    [[0,4,12],[0,4,10],[10,5,7],[10,5,7],[0,4,9]]);
  assert.equal(ops.filter(x=>x[0]==='closePath').length,1);
  assert.equal(stack.length,0);
});

test('wormhole links and chain rings follow their layer, while jump routes draw the chosen path last',()=>{
  const {api,vis,ops,stack}=fixture();
  const links=[{hub:'turnur',i:1},{hub:'thera',i:2},{hub:'thera',i:null}];
  for(const chain of [false,true]){
    ops.length=0;
    api.wormholes({layers:{chain}},vis,3,links,0,[0,2],[{a:100,b:102}]);
    assert.deepEqual(ops.filter(x=>x[0]==='arc').map(x=>x[3]),chain?[7,10,13]:[7]);
    assert.equal(ops.filter(x=>x[0]==='lineTo').length,chain?2:1);
  }
  ops.length=0;
  api.jumps({hopsAlt:[2,1],cp:{gate:{path:[0,2]}},hops:[1,0]},{amber:'gold'});
  assert.deepEqual(ops.filter(x=>x[0]==='lineTo').map(x=>x[1]),[10,20,0]);
  assert.equal(ops.filter(x=>x[0]==='arc').length,2);
  assert.equal(stack.length,0);
});

test('asset labels and pilot markers use the current viewport, pilot and palette',()=>{
  const {api,vis,ops,stack,S}=fixture(), spots=[{i:0,v:500},{i:2,v:1}], tags=[];
  assert.deepEqual(api.assets({layers:{}},{},vis,2,spots),[]);
  assert.deepEqual(api.assets({layers:{assets:true}},{},vis,2,spots),[spots[0]]);
  api.pilot({},2,vis,tags,-1,'offline');
  api.pilot({},2,vis,tags,2,'hidden');
  api.pilot({accent:'cyan'},2,vis,tags,0,'here');
  assert.deepEqual(tags,[[S[0],'here','cyan',-18]]);
  assert.equal(ops.filter(x=>x[0]==='closePath').length,2);
  assert.equal(stack.length,0);
});

test('map paints jump routes and the current pilot between the correct overlays',()=>{
  const src=read('app/map.js'), paint=src.slice(src.indexOf('  function paint()'),src.indexOf('  function ring('));
  let last=-1;
  for(const call of ['mapLayers.land','drawConstellation','frame.strokeGates','mapLayers.activity',
    'mapLayers.assets','mapLayers.wormholes','routeLayers.drawRoutes','mapLayers.jumps','fwOverlay(',
    'liveOverlay(','mapLayers.pilot','routeLayers.drawAlerts']){
    const at=paint.indexOf(call);
    assert.ok(at>last,call); last=at;
  }
});
