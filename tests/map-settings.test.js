'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const settings = require('../app/map-settings');
const {read} = require('./helpers');
const restore = values => settings.restore((k,d)=>Object.hasOwn(values,k)?values[k]:d,[{id:'cap'},{id:'jf'}]);

test('restores valid legacy map choices without changing the source or unrelated settings',()=>{
  const values={dense:true,mode:'h',hour:'crab',ship:'jf',jdc:0,whRoute:false,whSize:4,
    hideUi:['card:jump','layer:kills','card:jump','missing'],layers:{turnur:false,assets:true,kills:true},
    show:{safe:false},dock:[7,7,10],dockCoal:'cats',sso:{cur:1},routes:[2,3]};
  const before=structuredClone(values), out=restore(values);
  assert.deepEqual(values,before);
  assert.deepEqual([...out.off],['card:jump','layer:kills']);
  assert.equal(out.folded,true);
  assert.equal(restore({...values,menuFold:false}).folded,false);
  for(const k of ['mode','hour','ship','jdc','whRoute','whSize','dockCoal']) assert.equal(out.map[k],values[k]);
  assert.deepEqual([...out.map.dock],[7,10]);
  assert.deepEqual(out.map.show,{safe:false,short:true});
  assert.equal(out.map.layers.turnur,false);
  assert.equal(out.map.layers.assets,true);
  assert.equal(out.map.layers.kills,false);
  assert.equal(out.map.layers.thera,true);
  assert.equal('sso' in out.map,false);
  assert.equal('routes' in out.map,false);
});
test('bad data is isolated to its field and cannot activate hidden modes, layers or asset requests',()=>{
  const out=restore({mode:'broken',hour:'x',jdc:-1,ship:'new',whSize:99,dock:{},whRoute:'false',
    hideUi:['mode:sov','layer:gatecamp'],show:{safe:'false',short:false},
    layers:JSON.parse('{"__proto__":{"inc":true},"gatecamp":true,"assets":"false","kills":false,"unknown":true}')});
  assert.equal(out.map.mode,'sec');
  assert.equal(out.map.hour,'ship');
  assert.equal(out.map.jdc,5);
  assert.equal(out.map.whSize,0);
  assert.equal(out.map.ship,'cap');
  assert.equal(out.map.whRoute,true);
  assert.deepEqual(out.map.show,{safe:true,short:false});
  assert.deepEqual(out.map.layers,{...settings.defaults,gatecamp:false,kills:false});
  assert.equal(out.map.dock.size,0);
  assert.deepEqual([...restore({dock:[1,null,-2,'5',4.5,8]}).map.dock],[1,8]);
});
test('the last mode stays visible and unknown controls or presets are ignored',()=>{
  const out=restore({hideUi:settings.modes.map(m=>'mode:'+m)});
  assert.equal(out.map.mode,'sov');
  assert.equal(settings.toggle(out.off,'mode:sov',false),false);
  assert.equal(settings.toggle(out.off,'mode:sec',true),true);
  assert.equal(settings.toggle(out.off,'mode:sov',false),true);
  assert.equal(settings.firstMode(out.off),'sec');
  assert.equal(settings.toggle(out.off,'layer:unknown',false),false);
  assert.equal(settings.preset('__proto__'),null);
});
test('hidden wormhole layers do not cut off an enabled route or fetch unused data',()=>{
  const off=new Set(settings.preset('simple'));
  assert.equal(settings.skip(off,true).scout,false);
  assert.equal(settings.skip(off,false).scout,true);
  settings.toggle(off,'card:measure',false);
  assert.equal(settings.skip(off,true).scout,true);
  settings.toggle(off,'layer:thera',true);
  assert.equal(settings.skip(off,false).scout,false);
});
test('storage failures remain visible until each failed preference is saved',()=>{
  const src=read('app/map.js'), warning={}, denied=new Set(['wcmap:hideUi','wcmap:mapFps']);
  const ctx={$:()=>warning,localStorage:{setItem(k){if(denied.has(k))throw Error('quota');}}};
  vm.runInNewContext(src.slice(src.indexOf('  var unsavedDisplay'),src.indexOf('  function t(key)')),ctx);
  ctx.save('mapFps',15);ctx.save('hideUi',[]);ctx.save('mode','sec');
  assert.equal(warning.hidden,false);
  denied.clear();ctx.save('mapFps',30);
  assert.equal(warning.hidden,false);
  ctx.save('hideUi',[]);
  assert.equal(warning.hidden,true);
});
