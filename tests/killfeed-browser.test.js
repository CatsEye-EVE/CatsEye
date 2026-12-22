'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {read}=require('./helpers');
const chrome=['/usr/bin/google-chrome','/opt/google/chrome/chrome'].find(f=>fs.existsSync(f));

// Same-origin frames have distinct Window objects and native storage events.
// No public feed traffic, accounts or notifications.
function reader() {
  window.delivery = WCAlertDelivery.create(window, ()=>'fixture', title=>parent.alerts.push(title), ()=>{});
  WCFeed.init({
    keep:()=>true,all:()=>true,background:()=>true,
    get:k=>JSON.parse(localStorage.getItem('wcmap:'+k)),
    set:(k,v)=>localStorage.setItem('wcmap:'+k,JSON.stringify(v)),
    fetch:async url=>{
      const key=url.split('/').pop().split('.')[0];
      parent.requests.push([window.name,key]);
      if(key==='sequence') return new Response('{"sequence":1}');
      if(key!=='1') return new Response(null,{status:404});
      return new Response(JSON.stringify({sequence_id:1,killmail_id:151,uploaded_at:Date.now()/1000,
        zkb:{hash:'test',locationID:50000001,droppedValue:456},
        esi:{killmail_time:new Date().toISOString(),solar_system_id:30000142,victim:{},attackers:[{character_id:88}]}}));
    }
  });
}
async function exercise() {
  const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
  async function until(check,msg) {
    for (let n=0;n<250;n++) { if(check()) return; await pause(); }
    throw Error(msg);
  }
  const report=msg=>fetch('/result?msg='+encodeURIComponent(msg),{method:'POST'});
  try {
    if(!navigator.locks) throw Error('native locks missing');
    window.requests=[]; window.alerts=[];
    const frames=Array.from(document.querySelectorAll('iframe'));
    const feeds=frames.map(el=>el.contentWindow.WCFeed);
    feeds.forEach(f=>f.start());
    await until(()=>feeds.some(f=>f.kills().length),'first batch missing');
    const owner=feeds.findIndex(f=>f.status().leader);
    if(owner<0 || feeds.filter(f=>f.status().leader).length!==1) throw Error('expected one owner');
    if(requests.some(r=>r[0]!==frames[owner].name)) throw Error('concurrent readers');
    const next=feeds[1-owner];
    const senders=frames.map(el=>el.contentWindow.delivery);
    const event={key:'bm:151', eventId:'camp', title:'same event'};
    await Promise.all(senders.map(s=>s.send(event)));
    if(alerts.length!==1) throw Error('duplicate notification');
    frames[owner].remove();
    await senders[1-owner].send(event);
    await senders[1-owner].send({...event,eventId:'fight'});
    if(alerts.length!==2) throw Error('missing or repeated alert after close');
    await until(()=>next.status().leader && next.kills().length===1,'handoff missing');
    await until(()=>requests.filter(r=>r[1]==='sequence').length===2,'reader stalled');
    const row=next.kills()[0];
    if(row[1]!==151||row[11]!=='test'||row[12]!==456||row[13]!==50000001) throw Error('lost combat data');
    if(requests.filter(r=>r[1]==='1').length!==1) throw Error('duplicate kill download');
    next.stop();
    await report('ok');
  } catch(e) { await report(e.message); }
}

test('Chrome hands off a shared kill feed when its owning frame closes',{skip:!chrome?'requires Chrome':false,timeout:35000},async t=>{
  let finish;
  const done=new Promise(resolve=>{finish=resolve;});
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1');
    if(url.pathname==='/result' && req.method==='POST') { res.end('ok');finish(url.searchParams.get('msg'));return; }
    if(url.pathname==='/alert-delivery.js') { res.setHeader('Content-Type','application/javascript');res.end(read('app/alert-delivery.js'));return; }
    if(url.pathname==='/killfeed.js') { res.setHeader('Content-Type','application/javascript');res.end(read('app/killfeed.js'));return; }
    res.setHeader('Content-Type','text/html; charset=utf-8');
    if(url.pathname==='/frame') return res.end('<script src="/killfeed.js"></script><script src="/alert-delivery.js"></script><script>('+reader.toString()+')()</script>');
    if(url.pathname==='/') return res.end('<iframe name="one" src="/frame"></iframe><iframe name="two" src="/frame"></iframe><script>onload='+exercise.toString()+'</script>');
    res.writeHead(404);res.end();
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ce-feed-'));
  const child=spawn(chrome,['--headless','--no-first-run','--disable-background-networking','--user-data-dir='+dir,'http://127.0.0.1:'+server.address().port+'/'],{stdio:'ignore'});
  const exit=once(child,'exit');
  let timer;
  try {
    const result=await Promise.race([done,exit,new Promise(resolve=>{timer=setTimeout(()=>resolve('timeout'),25000);})]);
    assert.equal(result,'ok');
  } finally {
    clearTimeout(timer);child.kill();await exit;
    await new Promise(resolve=>setTimeout(resolve,400));
    await fs.promises.rm(dir,{recursive:true,force:true,maxRetries:6,retryDelay:150});
  }
});
