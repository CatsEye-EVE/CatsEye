'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {read} = require('./helpers');
const {createStore} = require('../desktop-map/credentials');

const pilot = JSON.stringify({cur:51,chars:[{id:51,rt:'test-refresh',name:'Test'}]});
const hook = JSON.stringify('https://discord.com/api/webhooks/123/fixture-only');
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'ce-store-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const entries=new Map();
  const safeStorage={
    getSelectedStorageBackend:()=> 'gnome_libsecret',
    isAsyncEncryptionAvailable:async()=>true,
    encryptStringAsync:async raw=>{
      const label=String(entries.size);
      entries.set(label,raw);
      return Buffer.from(label);
    },
    decryptStringAsync:async bytes=>({result:entries.get(bytes.toString())})
  };
  const start=()=>createStore({safeStorage,dir,platform:'linux',timeout:60});
  const file=slot=>path.join(dir,slot+'.bin');
  return {dir,start,safeStorage,file};
}
function bridge(store,legacy) {
  const ctx={localStorage:{
    getItem:k=>legacy.get(k) || null,
    removeItem:k=>legacy.delete(k)
  },require:()=>({
    contextBridge:{exposeInMainWorld:(key,value)=>{ctx[key]=value;}},
    ipcRenderer:{invoke:async(channel,...args)=>{
      if(channel==='live:get') return null;
      if(channel==='private:open') return store.open(...args);
      if(channel==='private:save') return store.save(...args);
      throw Error('unknown');
    }}
  })};
  vm.runInNewContext(read('desktop-map/preload.js'),ctx);
  return ctx.wcDesktop;
}

test('desktop migration clears plaintext and restores all three records after restart',async t=>{
  const {start,dir,file}=setup(t);
  const legacy=new Map([['wcmap:sso',pilot],['wcmap:ssoRoom',pilot],['wcmap:dcHook',hook],
    ['wcmap:ssoPending','pending'],['wcmap:ssoLast','last'],['wcmap:routes','[1]']]);
  const desktop=bridge(start(),legacy);
  await desktop.getLive();
  assert.equal(desktop.credentials.status().mode,'protected');
  assert.deepEqual([...legacy.keys()],['wcmap:routes']);
  assert.equal(fs.readdirSync(dir).length,3);
  for(const slot of ['sso','ssoRoom','dcHook']) assert.doesNotMatch(fs.readFileSync(file(slot),'utf8'),/test-refresh|fixture-only/);
  const restored=bridge(start(),legacy);
  await restored.getLive();
  const vault=restored.credentials;
  assert.equal(vault.getItem('wcmap:sso'),pilot);
  assert.equal(vault.getItem('wcmap:ssoRoom'),pilot);
  assert.equal(vault.getItem('wcmap:dcHook'),hook);
  vault.removeItem('wcmap:dcHook');
  await vault.flushed();
  assert.equal(fs.existsSync(file('dcHook')),false);
  assert.ok(fs.existsSync(file('sso')));
  assert.throws(()=>vault.setItem('wcmap:routes',pilot),/storage/);
});

test('desktop logout clears both logins across restart and leaves webhook and routes alone',async t=>{
  const {start}=setup(t);
  const legacy=new Map([['wcmap:sso',pilot],['wcmap:ssoRoom',pilot],['wcmap:dcHook',hook],['wcmap:routes','[1]']]);
  const desktop=bridge(start(),legacy);
  await desktop.getLive();
  const ctx={wcDesktop:desktop,addEventListener(){},fetch:async()=>{throw Error('offline');},
    localStorage:{removeItem:k=>legacy.delete(k)},URLSearchParams,setTimeout,clearTimeout,AbortController};
  ctx.window=ctx;
  vm.runInNewContext(read('app/sso.js'),ctx);
  assert.equal(ctx.WCSSO.current().id,51);
  ctx.WCSSO.logoutAll();
  await desktop.credentials.flushed();
  assert.deepEqual((await start().open()).values,{dcHook:hook});
  assert.equal(legacy.get('wcmap:routes'),'[1]');
});

test('Linux fallback, blocked keyring and timeouts keep data in process memory only',async t=>{
  for(const scenario of ['basic_text','unknown','unavailable','timeout','interrupt']) {
    const {start,dir,safeStorage}=setup(t);
    if(scenario==='unavailable') safeStorage.isAsyncEncryptionAvailable=async()=>false;
    else if(scenario==='timeout') safeStorage.isAsyncEncryptionAvailable=()=>new Promise(()=>{});
    else if(scenario==='interrupt') safeStorage.encryptStringAsync=async()=>{throw Error('denied');};
    else safeStorage.getSelectedStorageBackend=()=>scenario;
    const store=start(), legacy=new Map([['wcmap:sso',pilot]]);
    const desktop=bridge(store,legacy);
    await desktop.getLive();
    assert.equal(desktop.credentials.status().mode,'memory');
    assert.equal(legacy.size,0);
    assert.equal(desktop.credentials.getItem('wcmap:sso'),pilot);
    desktop.credentials.setItem('wcmap:dcHook',hook);
    await desktop.credentials.flushed();
    assert.deepEqual(fs.readdirSync(dir),[]);
    assert.deepEqual((await start().open()).values,{});
  }
});

test('locked files survive a failed read and are removable without unlocking',async t=>{
  const {start,safeStorage,file}=setup(t);
  await start().open({sso:pilot});
  const before=fs.readFileSync(file('sso'));
  safeStorage.decryptStringAsync=async()=>{throw Error('temporarily unavailable');};
  const store=start();
  assert.deepEqual((await store.open()).locked,['sso']);
  await store.save('sso',pilot.replace('Test','Next'));
  assert.deepEqual(fs.readFileSync(file('sso')),before);
  await store.save('sso',null);
  assert.ok(!fs.existsSync(file('sso')));
});

test('a delayed save cannot undo logout, and arbitrary records are rejected',async t=>{
  const {start,safeStorage,dir}=setup(t);
  const store=start();
  await store.open();
  for(const [k,v] of [['../other',pilot],['sso',hook],['ssoRoom','x'.repeat(600000)],['dcHook','"bad"']]) {
    assert.equal((await store.save(k,v)).mode,'error');
  }
  const encrypt=safeStorage.encryptStringAsync;
  safeStorage.encryptStringAsync=async raw=>{await new Promise(r=>setTimeout(r,5));return encrypt(raw);};
  const save=store.save('sso',pilot);
  const clear=store.save('sso',null);
  assert.equal(store.busy(),true);
  await Promise.all([save,clear,store.idle()]);
  assert.equal(store.busy(),false);
  assert.deepEqual(fs.readdirSync(dir),[]);
  assert.deepEqual((await start().open()).values,{});
});

test('only the local map main frame in the application window can request credentials',()=>{
  const src=read('desktop-map/main.js');
  const win={webContents:{}},WEB=path.join(os.tmpdir(),'ce-web');
  const {fileURLToPath,pathToFileURL}=require('node:url');
  const ctx={win,WEB,path,fileURLToPath,process};
  const part=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
  vm.runInNewContext(part('function inWeb(', 'const ALLOWED_PERMISSIONS')+part('function fromPage(', 'const credentials =')+part('function fromMap(', "ipcMain.handle('private:open'"),ctx);
  const page=pathToFileURL(path.join(WEB,'map.html')).href;
  const allowed=(url,sender=win.webContents,parent=null)=>ctx.fromMap({sender,senderFrame:{parent,url}});
  assert.equal(allowed(page+'#map'),true);
  for(const url of ['https://example.org/map.html',page.replace('map.html','other.html'),page.replace('/map.html','/../map.html')]) assert.equal(allowed(url),false);
  assert.equal(allowed(page,{}),false);
  assert.equal(allowed(page,win.webContents,{}),false);
  assert.ok(require('../desktop-map/package.json').build.files.includes('credentials.js'));
  assert.ok(require('../desktop-map/scripts/shell-sum').FILES.includes('credentials.js'));
});

test('expired 4.7.3 connections are cleared after migration and before the first private read',async t=>{
  const {start}=setup(t);
  const legacy=new Map([['wcmap:sso',pilot],['wcmap:ssoRoom',pilot],['wcmap:dcHook',hook],
    ['wcmap:routes','[1]'],['wcmap:ssoIdle',JSON.stringify({days:30,at:Date.now()-31*86400000})]]);
  const desktop=bridge(start(),legacy);
  const urls=[];
  const ctx={wcDesktop:desktop,addEventListener(){},fetch:async url=>{urls.push(url);throw Error('offline');},
    localStorage:{getItem:k=>legacy.get(k)||null,setItem:(k,v)=>legacy.set(k,v),removeItem:k=>legacy.delete(k)},
    URLSearchParams,setTimeout,clearTimeout,AbortController};
  ctx.window=ctx;
  vm.runInNewContext(read('app/sso.js'),ctx);
  await desktop.getLive();
  assert.equal(desktop.credentials.getItem('wcmap:sso'),pilot);
  ctx.WCSSO.idle.start();
  await desktop.credentials.flushed();
  assert.equal(ctx.WCSSO.current(),null);
  assert.equal(ctx.WCSSO.pass.current(),null);
  assert.deepEqual((await start().open()).values,{dcHook:hook});
  assert.equal(legacy.get('wcmap:routes'),'[1]');
  assert.equal(urls.length,2);
  assert.ok(urls.every(url=>url.endsWith('/revoke')));
});

const pair=JSON.stringify({cur:51,chars:[{id:51},{id:52}]});

test('failed encryption and writes keep saved logins and a later save retries',async t=>{
  const {start,safeStorage,file}=setup(t);
  await start().open({sso:pilot});
  const desktop=bridge(start(),new Map());
  await desktop.getLive();
  const vault=desktop.credentials, encrypt=safeStorage.encryptStringAsync;
  safeStorage.encryptStringAsync=async()=>{throw Error('denied');};
  vault.setItem('wcmap:sso',pair);
  assert.equal((await vault.flushed()).mode,'memory');
  assert.equal((await start().open()).values.sso,pilot);
  safeStorage.encryptStringAsync=encrypt;
  // A failed addition never increased the number on disk.
  fs.writeFileSync(file('sso')+'.'+process.pid+'.tmp','busy');
  const next=pilot.replace('Test','Next');
  vault.setItem('wcmap:sso',next);
  assert.equal((await vault.flushed()).mode,'memory');
  assert.equal((await start().open()).values.sso,pilot);
  vault.setItem('wcmap:sso',next);
  assert.equal((await vault.flushed()).mode,'protected');
  assert.equal((await start().open()).values.sso,next);
});

test('failed partial logout discards the stale list only, and empty lists still delete',async t=>{
  const {start,safeStorage}=setup(t);
  await start().open({ssoRoom:pair,sso:pilot,dcHook:hook});
  const store=start();
  await store.open();
  safeStorage.encryptStringAsync=async()=>{throw Error('denied');};
  assert.equal((await store.save('ssoRoom',pilot)).mode,'memory');
  assert.equal((await store.open()).values.ssoRoom,pilot);
  await store.save('dcHook',hook);
  assert.deepEqual((await start().open()).values,{sso:pilot,dcHook:hook});
  await store.save('sso','{"chars":[]}');
  assert.deepEqual((await start().open()).values,{dcHook:hook});
});

test('a list of the same length without a signed-out character does not leave that one on disk',async t=>{
  const {start,safeStorage}=setup(t);
  await start().open({ssoRoom:pair});
  const store=start();
  await store.open();
  safeStorage.encryptStringAsync=async()=>{throw Error('denied');};
  assert.equal((await store.save('ssoRoom',JSON.stringify({cur:51,chars:[{id:51},{id:53}]}))).mode,'memory');
  assert.equal((await start().open()).values.ssoRoom,undefined);
});

function launch(lock,argv=[]) {
  const events=[], app=new (require('node:events').EventEmitter)();
  app.requestSingleInstanceLock=()=>{events.push('lock');return lock;};
  app.releaseSingleInstanceLock=()=>events.push('release');
  app.quit=()=>events.push('quit');
  app.getPath=()=>os.tmpdir();
  app.getVersion=()=>'5.19.3';
  app.whenReady=()=>{events.push('ready');return new Promise(()=>{});};
  const ipcMain={handle(){},on(){},once(){}};
  const ctx={__dirname:os.tmpdir(),process:{argv,env:{},platform:'linux'},setTimeout(){},require:name=>{
    if(name==='electron') return {app,ipcMain};
    if(name==='child_process') return {spawn:()=>events.push('spawn')};
    if(name==='./updater') return {makeUpdater:d=>d};
    if(name==='./credentials') return {createStore:()=>({idle:async()=>{await Promise.resolve();events.push('idle');}})};
    if(name.endsWith('live.js')) events.push('web');
    return name==='path' ? path : {};
  }};
  vm.runInNewContext('(function(){'+read('desktop-map/main.js')+'\nthis.window=w=>{win=w;};this.update=getUpdater;this.restarting=()=>restarting;}).call(this)',ctx);
  return {app,events,ctx};
}

test('a second launch quits before loading the map and restores the first window',()=>{
  assert.deepEqual(launch(false).events,['lock','quit']);
  const {app,events,ctx}=launch(true);
  assert.deepEqual(events,['lock','web','ready']);
  ctx.window({isDestroyed:()=>false,isMinimized:()=>true,restore:()=>events.push('restore'),
    show:()=>events.push('show'),focus:()=>events.push('focus')});
  app.emit('second-instance');
  assert.deepEqual(events.slice(-3),['restore','show','focus']);
  for(const flag of ['--smoke-test','--start-test']) assert.deepEqual(launch(false,[flag]).events,['web','ready']);
});

test('restart finishes pending credential writes and releases the profile before spawn',async()=>{
  const {ctx,events}=launch(true);
  const update=ctx.update();
  await update.beforeSpawn();
  update.spawn();
  assert.deepEqual(events.slice(-3),['idle','release','spawn']);
});

test('a failed restart takes the profile lock back and allows credential writes',async()=>{
  const {ctx,events}=launch(true);
  const update=ctx.update();
  await update.beforeSpawn();
  assert.equal(ctx.restarting(),true);
  update.spawnFailed();
  assert.deepEqual(events.slice(-3),['idle','release','lock']);
  assert.equal(ctx.restarting(),false);
});
