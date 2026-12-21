// Local map only, real time. Each pair uses a fresh Chrome profile then the same profile's HTTP cache.
// No production telemetry, live ESI, signed-in browser, or wall-clock performance gates.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {ROOT,read}=require('./helpers');
const chrome=['/usr/bin/google-chrome','/opt/google/chrome/chrome'].find(name=>fs.existsSync(name));

function sample() {
  localStorage.setItem('wcmap:lang','"ko"');
  localStorage.setItem('wcmap:noCount','true');
  const painted=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  const el=id=>document.getElementById(id);
  addEventListener('load',async()=>{
    const params=new URLSearchParams(location.search);
    const warm=params.has('warm');
    const result={warm};
    try {
      await painted();
      result.map=performance.now();
      if(!el('brandSub').textContent || !el('map').width) throw Error('map missing');
      if(el('routeWh').checked) el('routeWh').click();
      function choose(id,name) {
        const box=el(id);
        box.value=name;
        box.dispatchEvent(new Event('input',{bubbles:true}));
        box.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
      }
      choose('startIn','Jita');
      await painted();
      const start=performance.now();
      choose('goalIn','Amarr');
      await painted();
      result.route=performance.now()-start;
      const text=el('measureNums').textContent;
      if(!text.includes('11') || !text.includes('34')) throw Error('route missing');
      result.cached=performance.getEntriesByType('resource').some(e=>e.name.endsWith('/app/map.js') && !e.transferSize);
    } catch(e) { result.error=e.message; }
    await fetch('/timing?'+new URLSearchParams(result),{method:'POST'});
    if(!warm && !result.error) location.replace('/map.html?bench=1&warm=1');
  });
}

function summary(values) {
  const sorted=values.slice().sort((a,b)=>a-b), n=values.length;
  return {n,medianMs:+((sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2).toFixed(1),
    p95Ms:+sorted[Math.ceil(n*0.95)-1].toFixed(1)};
}

test('measure cold and cached map loads and Jita to Amarr through two render frames', {
  skip:!chrome?'requires Chrome':false,timeout:150000
},async t=>{
  let rows=[],complete;
  const page=read('map.html').replace(/connect-src [^;]+;/,"connect-src 'self';")
    .replace("img-src 'self' data: blob: https:","img-src 'self' data: blob:")
    .replace('<script src="app/theme.js">','<script src="timing.js"></script><script src="app/theme.js">');
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1'),name=url.pathname.slice(1);
    function reply(type,content,cache=false) {
      res.writeHead(200,{'Content-Type':type,'Cache-Control':cache?'public,max-age=3600':'no-store'});
      res.end(content);
    }
    if(name==='timing' && req.method==='POST') {
      const row=Object.fromEntries(url.searchParams);
      rows.push(row);
      reply('text/plain','ok');
      if(row.error || row.warm==='true') complete();
      return;
    }
    if(name==='map.html') return reply('text/html; charset=utf-8',page);
    if(name==='timing.js') return reply('application/javascript','('+sample.toString()+')()');
    const asset=/^(?:app|data|assets\/fonts)\/[\w.-]+\.(js|css|woff2)$/.exec(name);
    if(asset && fs.existsSync(path.join(ROOT,name))) return reply(
      {js:'application/javascript; charset=utf-8',css:'text/css',woff2:'font/woff2'}[asset[1]],fs.readFileSync(path.join(ROOT,name)),true);
    res.writeHead(404);res.end();
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const profiles=fs.mkdtempSync(path.join(os.tmpdir(),'ce-latency-'));
  t.after(async()=>{
    // Chrome's helper processes can finish writing their profile just after exit.
    await new Promise(resolve=>setTimeout(resolve,600));
    await fs.promises.rm(profiles,{recursive:true,force:true,maxRetries:8,retryDelay:200});
  });
  for(let pair=0;pair<10;pair++) {
    const dir=fs.mkdtempSync(path.join(profiles,'profile-'));
    const done=new Promise(resolve=>{complete=resolve;});
    const child=spawn(chrome,['--headless','--no-first-run','--disable-background-networking','--disable-component-update',
      '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding',
      '--window-size=1440,900','--user-data-dir='+dir,'http://127.0.0.1:'+server.address().port+'/map.html?bench=1'],{stdio:'ignore'});
    const exit=once(child,'exit');
    let timer;
    try {
      await Promise.race([done,exit,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Chrome load timeout at pair '+(pair+1)+' after '+rows.length+' samples')),25000);})]);
      assert.ok(!rows.at(-1)?.error,rows.at(-1)?.error);
      assert.equal(rows.length,(pair+1)*2);
    } finally {
      clearTimeout(timer);
      child.kill();
      await exit;
    }
  }
  const cold=rows.filter(r=>r.warm==='false'),warm=rows.filter(r=>r.warm==='true');
  assert.equal(warm.filter(r=>r.cached==='true').length,10);
  assert.equal(cold.filter(r=>r.cached==='true').length,0);
  for(const row of rows) assert.ok(+row.map>0 && +row.route>0);
  console.log('Map timings '+JSON.stringify({cold:summary(cold.map(r=>+r.map)),warm:summary(warm.map(r=>+r.map)),route:summary(rows.map(r=>+r.route))}));
});
