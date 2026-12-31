'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {read} = require('./helpers');

function page(width = 390) {
  const src = read('app/map.js');
  const part = (a,b) => src.slice(src.indexOf(a), src.indexOf(b,src.indexOf(a)));
  let time = 0, counter = 0, click;
  const timers = new Map();
  const box = {style:{},setAttribute(){},addEventListener(_,fn){click=fn;}};
  const ctx = {
    Date:{now:()=>time}, window:{innerWidth:width}, $:id=>id==='alertBox' && box.id ? box : null,
    document:{createElement:()=>box,body:{appendChild(){}},querySelector:()=>null},
    setTimeout(fn,ms) { timers.set(++counter,{fn,at:time+ms}); return counter; },
    clearTimeout:id=>timers.delete(id),
    t:(k,n)=>k+' '+n, esc:String, fightWhen:String
  };
  vm.runInNewContext(part('  var alertOn =','  function alertWatch(') +
    part('  var ORDER_HISTORY_MAX','  function setAlert(') + part('  var delivery;', '  // which kinds of alert'),ctx);
  function tick(ms) {
    const target = time+ms;
    while (timers.size) {
      const [id,next] = [...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if (next.at>target) break;
      timers.delete(id); time=next.at; next.fn();
    }
    time=target;
  }
  const order=(id,side='s')=>ctx.notify({orderType:id,key:'ord:'+id+':1:'+side,title:'Item '+id,body:'Price',place:'Jita',quiet:true});
  const count=()=>box.innerHTML.match(/class="alert-item/g)?.length||0;
  return {box,ctx,order,tick,count,
    dismiss:key=>click({target:{closest:s=>s==='[data-al-x]'?{dataset:{alX:key}}:null}}),
    closeAll:()=>click({target:{closest:s=>s==='[data-order-close]'?{}:null}})};
}

test('mobile order cards expire independently after five seconds and leave a history',()=>{
  const {ctx,order,tick,count,box}=page();
  order(34); tick(700); order(34); order(35); tick(4299);
  assert.equal(count(),2);
  tick(1); assert.equal(count(),1); assert.match(box.innerHTML,/Item 35/);
  tick(700); assert.equal(box.hidden,true);
  assert.equal(ctx.orderHistory.length,2);
  assert.match(ctx.orderRows(),/Item 35.*Item 34/);
});

test('a burst groups on narrow screens and closing it cannot reveal a backlog',()=>{
  const {ctx,order,tick,count,box,closeAll}=page(1200);
  for(let i=1;i<=4;i++) order(i);
  tick(50); assert.equal(count(),4);
  ctx.window.innerWidth=860; ctx.renderAlerts();
  assert.equal(count(),1); assert.match(box.innerHTML,/mine.more 3/);
  for(let i=5;i<=13;i++) order(i);
  tick(50); assert.match(box.innerHTML,/mine.more 12/);
  closeAll(); tick(5001);
  assert.equal(count(),0); assert.equal(ctx.orderHistory.length,13);
});

test('order history distinguishes sides, respects its bound and clears on pilot change',()=>{
  const {ctx,order,tick,count}=page();
  order(1); order(1,'b'); tick(50);
  assert.equal(count(),1); assert.equal(ctx.orderHistory.length,2);
  ctx.notify({key:'bm:1',title:'Camp',quiet:true});
  for(let i=2;i<=130;i++) order(i);
  tick(50); assert.equal(count(),2);
  assert.equal(ctx.orderHistory.length,100);
  assert.equal(ctx.orderHistory.at(-1).orderType,31);
  ctx.clearOrderHistory();
  assert.equal(ctx.orderHistory.length,0); assert.equal(count(),1);
  tick(6000); assert.equal(ctx.alertLog[0].key,'bm:1');
});

test('individual dismissal leaves the other order and its original deadline intact',()=>{
  const {ctx,order,tick,box,count,dismiss}=page();
  order(34); tick(1000); order(35); tick(50);
  dismiss('ord:35:1:s');
  assert.equal(count(),1); assert.match(box.innerHTML,/Item 34/);
  tick(3950); assert.equal(count(),0);
  assert.equal(ctx.orderHistory.length,2);
});

test('an order burst never displaces active warnings or changes their timeout',()=>{
  const {ctx,order,tick,count,box}=page();
  ctx.notify({key:'bm:1',title:'Camp',quiet:true});
  ctx.notify({key:'srv:1',title:'Server',ttl:60000,quiet:true});
  for(let i=1;i<=13;i++) order(i);
  tick(50); assert.equal(count(),2);
  assert.match(box.innerHTML,/Server.*Camp/);
  tick(4950); assert.equal(count(),2); assert.equal(ctx.orderCards.length,0);
  tick(55000); assert.equal(count(),1); assert.match(box.innerHTML,/Camp/);
});

// Exercise the real market monitor, translations and dialog without a login or live orders.
const fs = require('node:fs');
const chrome = ['/usr/bin/google-chrome','/opt/google/chrome/chrome'].find(p=>fs.existsSync(p));
function phone() {
  const save=(k,v)=>localStorage.setItem('wcmap:'+k,JSON.stringify(v));
  save('lang','ko'); save('view','mkt'); save('mkt',{page:{board:'mine'}});
  save('mktMine',Array.from({length:13},(_,i)=>({type:34+i,hub:'jita',price:1200000000,side:'s'})));
  window.fetch=async()=>{throw new TypeError('offline');};
  window.addEventListener('load',()=>{
    const q=s=>document.querySelector(s);
    const result=document.createElement('output');
    result.id='orders-result'; document.body.prepend(result);
    const poll=setInterval(()=>{
      const badge=q('#alertBox .al-more');
      if (!badge) return;
      clearInterval(poll);
      result.textContent='group '+badge.textContent;
      if (badge.textContent!=='외 12건' || document.querySelectorAll('#alertBox .alert-item').length!==1) return;
      if (badge.getBoundingClientRect().right>innerWidth || !badge.offsetWidth) return;
      setTimeout(()=>{
        result.textContent='expiry';
        if (!q('#alertBox').hidden) return;
        result.textContent='history';
        q('[data-act="mineHistory"]').click();
        if (!q('#orderHistory[open]') || document.querySelectorAll('#orderHistory li').length!==13) return;
        q('#orderHistory button').click();
        if (!q('#orderHistory[open]')) result.textContent='PASS';
      },5100);
    },50);
  });
}

test('Chrome shows one summary for thirteen undercuts and reopens them from My orders', {
  skip: !chrome && !process.env.GITHUB_ACTIONS, timeout:60000
},async t=>{
  const {start}=require('./asset-page');
  const js=body=>({type:'application/javascript; charset=utf-8',body});
  const server=await start({
    'mock-assets.js':js('('+phone.toString()+')()'),
    'app/mkt.js':js(read('app/mkt.js')+'\nwindow.WCMkt.orders=async()=>[{location_id:60003760,price:1188000000,system_id:30000142}];')
  });
  t.after(()=>server.close());
  const dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'order-alerts-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const exec=require('node:util').promisify(require('node:child_process').execFile);
  const {stdout}=await exec(chrome,['--headless','--disable-background-networking','--no-first-run','--user-data-dir='+dir,
    '--window-size=390,844','--virtual-time-budget=30000','--dump-dom','http://127.0.0.1:'+server.address().port+'/map.html'],
    {timeout:50000,maxBuffer:8000000});
  assert.equal((/<output id="orders-result">([^<]*)/.exec(stdout)||[])[1],'PASS');
});
