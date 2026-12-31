/* Lazy market workspace. The active character owns the local plan. Nothing is shared automatically. */
(function(w){
  'use strict';
  const E=w.WCEconomy,M=w.WCMkt, labels=w.WCEconomyText;
  const tabs=['scan','alerts','lp','pi','build','stock','report','corp'];
  let api,view,host,tab='scan',epoch=0,account,db,worker,corpAuth,editing,selected,runToken=0;
  const langs=['ko','en','ru','ja','de','es','fr'];
  const S=()=>api.sso?.(),who=()=>S()?.current(), owner=()=>who()?.bad?0:(who()?.id||0);
  const chars=()=>S()?.chars().filter(c=>!c.bad)||[];
  function rights(){return E.rights(S()?.member()||false);}
  const index=()=>Math.max(0,langs.indexOf(api.lang()));
  const T=k=>labels[k]?.split('|')[index()]||k;
  const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fmt=x=>Number.isFinite(x)?x.toLocaleString(api.lang(),{maximumFractionDigits:2}):'—';
  const date=x=>Number.isFinite(x)?new Date(x).toLocaleString(api.lang()):'—';
  const stamp=x=>new Date(x-new Date(x).getTimezoneOffset()*60000).toISOString().slice(0,16);
  const uuid=()=>crypto.randomUUID();
  const tier=()=>rights().corp?'Obsidian':rights().pro?'Ruby':'Silver';
  const fail=k=>{throw new Error(T(k));};
  const name=id=>view.name(+id);
  const fees=h=>M.fees(api.load('mktFees',null),h);
  const hubOpts=()=>M.HUBS.map(x=>[x.key,view.hubName(x)]);
  const current=()=>host?.isConnected&&owner()===account;
  const box=id=>host.querySelector('#ce-'+id);
  const txt=t=>'<p class="ec-note">'+esc(t)+'</p>';
  const info=(label,value)=>'<div class="ec-stat"><small>'+esc(T(label))+'</small><b>'+esc(value)+'</b></div>';
  const stats=(...args)=>'<div class="ec-grid">'+args.map(x=>info(...x)).join('')+'</div>';
  const btn=(k,act=k,v='',primary=false)=>'<button type="button" data-ec="'+esc(act)+'" data-value="'+esc(v)+'" class="mbtn'+(primary?' ec-go':'')+'">'+esc(T(k))+'</button>';
  const opt=(v,t,cur)=>'<option value="'+esc(v)+'"'+(String(cur)===String(v)?' selected':'')+'>'+esc(t)+'</option>';
  const field=(k,h,l=k)=>'<label><span>'+esc(T(l))+'</span>'+h+'</label>';
  const sel=(k,opts,cur,l=k)=>field(k,'<select name="'+k+'">'+opts.map(x=>Array.isArray(x)?opt(x[0],x[1],cur):opt(x,T(x),cur)).join('')+'</select>',l);
  const input=(k,v,l=k,type='text',extra='')=>field(k,'<input required name="'+k+'" type="'+type+'" value="'+esc(v)+'" '+extra+'>',l);
  const num=(k,v,unit='',max=1e16,min=0,step='any')=>input(k,v,T(k)+' '+unit,'number','min="'+min+'" max="'+max+'" step="'+step+'"');
  const check=(k,on,l=k)=>'<label class="ec-tick"><input name="'+k+'" type="checkbox" '+(on?'checked':'')+'>'+esc(T(l))+'</label>';
  const area=(v='')=>field('items','<textarea name="items" rows="4" maxlength="80000">'+esc(v)+'</textarea>');
  const form=(content,action='run')=>'<form id="ce-form"><div class="ec-fields">'+content+'</div><div class="ec-row"><button class="mbtn ec-go" type="submit">'+esc(T(action))+'</button>'+btn('stop')+'</div></form>';
  const table=(cols,rows)=>rows.length?'<div class="ec-table"><table><thead><tr>'+cols.map(k=>'<th>'+esc(T(k))+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+(typeof c==='object'&&c?.html!=null?c.html:esc(c))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':txt(T('empty'));
  const actions=(...a)=>({html:a.join(' ')});
  const copy=s=>s?'<div class="ec-copy"><textarea readonly rows="3">'+esc(s)+'</textarea>'+btn('copy')+'</div>':'';
  function rowsText(rows){return rows.filter(r=>r[1]>0).map(([id,q])=>name(id)+'\t'+q).join('\n');}
  const channels=()=>check('device',true)+check('dc',false,'Discord');
  const channelsOf=f=>({os:!!f.device,dc:!!f.dc});
  const hubs=(two=false)=>two?sel('from',hubOpts(),'jita')+sel('to',hubOpts(),'amarr'):sel('hub',hubOpts(),'jita');
  function issue(e){return txt(Object.values(labels).some(v=>v.split('|').includes(e.message))?e.message:T('error'));}
  function load(path,global){return w[global]?Promise.resolve():api.loadScript(path,w.WC_HASH?.[path]||w.WC_VERSION);}
  function calculate(kind,args){
    if(!w.Worker||location.protocol==='file:')return Promise.resolve(kind==='build'?args[0].map(([id,r])=>E.recipe(id,r,...args.slice(1))).filter(Boolean).sort((a,b)=>b.day-a.day):E[kind](...args));
    return new Promise((resolve,reject)=>{
      const wk=worker=new Worker('app/economy-worker.js?v='+encodeURIComponent(w.WC_VERSION));
      wk.onmessage=e=>{wk.terminate();if(worker===wk)worker=null;resolve(e.data);};
      wk.onerror=e=>{wk.terminate();reject(e);};wk.postMessage({kind,args});
    });
  }
  function blank(){return {rules:[],planets:[],sessions:[],holds:[],presets:[]};}
  async function database(){
    if(!db)db=await new Promise((resolve,reject)=>{
      const q=indexedDB.open('catseye-economy',1);
      q.onupgradeneeded=()=>q.result.createObjectStore('plans');
      q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
    });
    return db;
  }
  async function data(change,id=owner()){
    const store=await database();
    return new Promise((resolve,reject)=>{
      const tx=store.transaction('plans',change?'readwrite':'readonly'),o=tx.objectStore('plans'),q=o.get(id);
      let state;
      q.onsuccess=()=>{
        state=q.result||blank();
        try{if(change){change(state);o.put(state,id);}}catch(e){tx.abort();reject(e);}
      };
      tx.oncomplete=()=>{if(change&&(state.rules.length||state.planets.length))api.save('econActive',true);resolve(state);};
      tx.onabort=()=>reject(tx.error||new Error());
    });
  }
  function readForm(f){
    const obj=Object.fromEntries(new FormData(f));
    for(const el of f.querySelectorAll('input[type=number]'))obj[el.name]=el.valueAsNumber;
    return obj;
  }
  function ids(f){
    const I=view.catalog(),map=new Map(),list=new Set(f.watch?view.watch().map(Number):[]),miss=[];
    I.t.forEach(([id],i)=>{for(const key of [String(id),I.n[i],name(id)])map.set(key.trim().toLowerCase(),id);});
    for(const line of (f.items||'').split(/\r?\n/)){
      const val=line.trim().split('\t')[0].toLowerCase();if(!val)continue;
      const id=map.get(val);if(!id)miss.push(line);else list.add(id);
    }
    const rows=I.t.filter(x=>list.has(x[0]));
    if(!rows.length||rows.length>1000)fail('error');
    return {rows,miss};
  }
  function cancel(){epoch++;worker?.terminate();worker=null;}
  function valid(n){return n===epoch&&current();}
  async function prices(h,types,n){
    const unique=Array.from(new Set(types)),out={};
    for(let i=0;i<unique.length;i+=200){
      if(n!=null&&!valid(n))throw new Error();
      const p=await M.stationPrices(M.hub(h).station,unique.slice(i,i+200));
      Object.assign(out,p);out.at=Math.min(out.at||Infinity,p.at||Date.now());
    }
    return out;
  }
  async function pool(list,fn,n){
    let cursor=0;
    await Promise.all(Array.from({length:3},async()=>{
      while(cursor<list.length&&valid(n))await fn(list[cursor++]);
    }));
  }
  function scanner(){
    return txt(T('est'))+form(hubs(true)+num('budget',3000000000,'ISK',1e16,1)+num('space',60000,'m³',1e12,.01)+
      num('shipping',0,'ISK/m³')+num('margin',10,'%',1e6)+sel('mode',['buy','sell'])+num('days',3,'',90,1,1)+
      num('share',10,'%',100,.01)+area()+check('watch',true));
  }
  async function scan(f,n){
    if(f.from===f.to)fail('error');
    const {rows,miss}=ids(f), types=rows.filter(r=>r[2]>0&&!M.globalRegion(r[0])).map(x=>x[0]);
    const [a,b]=await Promise.all([prices(f.from,types,n),prices(f.to,types,n)]);
    const c={...f,min:f.margin,fee:fees(f.to)},checked=[];
    const candidates=rows.filter(([id,,vol])=>types.includes(id)&&a[id]?.sell>0&&b[id]?.[f.mode]>a[id].sell+vol*f.shipping);
    let i=0,failed=0;
    await pool(candidates,async([id,,vol])=>{
      try{
        const dest=M.hub(f.to);
        const [src,dst,hist]=await Promise.all([M.hubBook(M.hub(f.from),id,{background:true}),M.hubBook(dest,id,{background:true}),
          f.mode==='sell'?M.historyAt(dest,id,{background:true}):null]);
        const s=M.summary(hist,Date.now());
        if(f.mode==='sell'&&!(s?.hi7>0&&s.vol7>0))throw new Error();
        checked.push({id,vol,a:src.st,b:dst.st,daily:s?.vol7,ceiling:s?.hi7,at:Math.min(src.at,dst.at)});
      }catch(e){failed++;}
      if(valid(n))box('out').textContent=++i+' / '+candidates.length;
    },n);
    if(!valid(n))return '';
    const res=await calculate('scan',[checked,c,rights().pro]);
    const lines=res.rank.map(r=>[actions('<details><summary>'+esc(name(r.id))+'</summary>'+esc(T('cost')+' '+fmt(r.cost)+' · '+T('shipping')+' '+fmt(r.freight)+' · '+date(r.at))+'</details>'),fmt(r.q),fmt(r.profit),fmt(r.roi)+'%',fmt(r.volume),r.days?fmt(r.days):'—']);
    return stats(['scan',checked.length+' / '+rows.length],['partial',miss.length+rows.length-candidates.length+failed],['fees',fmt(100*(c.fee.tax+(c.mode==='sell'?c.fee.broker:0)))+'%'])+
      txt(date(Math.min(a.at,b.at))+' · '+miss.slice(0,5).join(', '))+
      table(['','qty','profit','margin','m³','days'],lines)+(res.load.length?'<h3>'+esc(T('mix'))+'</h3>'+stats(['cost',fmt(c.budget-res.budget)],['space',fmt(c.space-res.space)],['profit',fmt(res.load.reduce((x,y)=>x+y.profit,0))])+copy(rowsText(res.load.map(r=>[r.id,r.q]))):'');
  }
  function alertPage(d){
    return txt(T('monitor'))+form(area()+hubs(true)+sel('mode',['ask','bid','margin'])+sel('test',[['lte','≤'],['gte','≥']],null,'rule')+
      num('price',0,'ISK / %',1e16,-100)+num('cool',60,'',10080)+channels(),'add')+
      txt(T('enable')+' '+d.rules.filter(r=>r.enabled).length+' / '+rights().rules)+
      table(['','rule','price','enable',''],d.rules.map(r=>[name(r.type),r.from+(r.mode==='margin'?' → '+r.to:'')+' · '+T(r.mode)+(r.test==='lte'?' ≤ ':' ≥ ')+fmt(r.target),fmt(r.value),
        actions(btn(r.enabled?'enable':'pause','toggle',r.id)),actions(btn('remove','remove',r.id))]));
  }
  async function addRules(f){
    const {rows,miss}=ids(f);
    if(miss.length||f.mode==='margin'&&f.to===f.from)fail('error');
    await data(d=>{
      if(d.rules.filter(x=>x.enabled).length+rows.length>rights().rules)fail('error');
      for(const [type] of rows)d.rules.push({type,id:uuid(),from:f.from,to:f.to,test:f.test,mode:f.mode,target:f.price,cool:f.cool,channels:channelsOf(f),enabled:true});
    });
    tick(true);
  }
  let ticking=false,next=0;
  function pilots(d){
    const available=new Set(chars().map(c=>c.id));
    return d.planets.filter(p=>available.has(p.pilot)&&(rights().pro||p.pilot===owner()));
  }
  async function tick(force){
    if(ticking)return;
    const id=owner(),key=runToken;
    ticking=true;
    try{
      const snap=await data(null,id),now=Date.now(),due=force||now>=next;
      const all=snap.rules.filter(r=>r.enabled).slice(0,rights().rules);
      const q={},notices=[];
      if(due){
        next=now+300000;
        for(const h of M.HUBS){
          const types=all.filter(r=>r.from===h.key||r.mode==='margin'&&r.to===h.key).map(r=>r.type);
          if(types.length)try{q[h.key]=await prices(h.key,types);}catch(e){ /* no crossing on a missing quote */ }
        }
      }
      if(id!==owner()||key!==runToken)return;
      if(!snap.rules.length&&!snap.planets.length)return;
      await data(d=>{
        if(id!==owner()||key!==runToken)return;
        let slots=rights().rules;
        for(const r of d.rules){
          if(!r.enabled)continue;
          if(slots--<=0){r.enabled=false;continue;}
          if(!due)continue;
          const a=q[r.from]?.[r.type],b=q[r.to]?.[r.type];
          const value=r.mode==='margin'?(a?.sell&&b?.buy?100*M.hubTrade(a,b,fees(r.to)).viaBuy:null):a?.[r.mode==='ask'?'sell':'buy'];
          if(E.crossing(r,value,now))notices.push({key:'econ:'+r.id,eventId:now,title:name(r.type),body:r.from+' · '+T(r.mode)+' '+fmt(value),channels:r.channels});
        }
        for(const p of pilots(d)){
          const time=E.planet(p,now).due;
          if(time<=now&&!p.sent){p.sent=true;notices.push({key:'ecpi:'+p.id,eventId:time,title:'PI · '+p.group,body:p.planet+' · '+date(time),channels:p.channels});}
        }
      },id);
      if(id===owner()&&key===runToken)notices.forEach(a=>api.notify(a));
    }catch(e){ /* keeping manual calculators available without storage */ }finally{ticking=false;}
  }
  async function lpPage(){
    await api.links();
    const co=w.WC_LP.co.map(r=>[r[0],r[index()+3]||r[4]]).sort((a,b)=>a[1].localeCompare(b[1]));
    return txt(T('est'))+form(sel('co',co,api.load('lpCfg',{}).co,'corp')+num('LP',3000000,'',1e9,1,1)+hubs()+
      sel('mode',['buy','sell'])+num('budget',1000000000,'ISK')+sel('days',[[1,1],[7,7],[0,T('profit')],['cheap',T('cheap')]],7)+num('minlp',100000,'',1e9,1,1));
  }
  async function lp(f,n){
    await load('app/lpstore.js','WCLpStore');await load('app/lprank.js','WCLpRank');
    const S=w.WCLpStore,R=w.WCLpRank,doc=await w.WCNet.report('lprank',api.lpRankSrc,d=>d?.h&&d.s&&d.o);
    const D=R.unpack(doc.body),store=D.stores.find(s=>s.corps.includes(+f.co)),hist=D.h[f.hub],bp=w.WC_LP.bp;
    if(!store||!hist)fail('empty');
    const types=new Set();
    const offers=store.offers.filter(o=>{
      const g=S.gives(o,bp);if(!S.sure(hist[g.type]))return false;
      types.add(g.type);S.needs(o,bp).forEach(x=>types.add(x.type));return true;
    });
    const quotes=await prices(f.hub,[...types],n),books={};
    const W={...fees(f.hub),bp,hist,budget:f.budget,side:f.mode,horizon:+f.days||0,cheap:f.days==='cheap',minimum:f.minlp,
      bids:id=>books[id]?.buys||(quotes[id]?.buy?[{q:quotes[id].buyVol,p:quotes[id].buy5||quotes[id].buy}]:[]),
      asks:id=>books[id]?.sells||(quotes[id]?.sell?[{q:quotes[id].sellVol,p:quotes[id].sell5||quotes[id].sell}]:[]),
      ask:id=>books[id]?books[id].sell:quotes[id]?.sell5||quotes[id]?.sell};
    const first=R.plan(W,offers,f.LP);
    if(!first.rows.length)fail('empty');
    await pool(first.types,async id=>{books[id]=(await M.hubBook(M.hub(f.hub),id,{background:true})).st;},n);
    const res=R.plan(W,offers.filter(o=>books[S.gives(o,bp).type]&&S.needs(o,bp).every(x=>books[x.type])),f.LP);
    if(!res.rows.length)fail('empty');
    const buy=new Map();
    res.rows.forEach(r=>S.needs(r.o,bp).forEach(x=>buy.set(x.type,(buy.get(x.type)||0)+r.k*x.n)));
    return stats(['profit',fmt(res.isk)],['cost',fmt(res.spent)],['left',fmt(res.left)+' LP'])+
      (W.cheap&&f.LP-res.left<f.minlp?txt(T('partial')+' · '+T('minlp')):'')+
      txt(f.hub+' · '+date(quotes.at)+' · '+T('est'))+
      table(['','count','qty','LP','profit'],res.rows.map(r=>[name(r.o.type_id),r.k,fmt(r.n),fmt(r.o.lp_cost*r.k),fmt(r.isk)]))+
      copy(rowsText(res.rows.map(r=>[r.o.type_id,r.k])))+txt(T('need'))+copy(rowsText([...buy]));
  }
  const pilotMenu=(cur,all=false)=>sel('pilot',chars().filter(c=>rights().pro||owner()===c.id).map(c=>[c.id,c.name]).concat(all?[[0,T('net')]]:[]),cur||owner());
  function ops(d,list){
    return actions(btn('edit','edit',d.id),btn('remove','remove',d.id));
  }
  function overview(d){
    const groups=new Map(),ps=pilots(d).map(p=>({...p,...E.planet(p,Date.now())})).sort((a,b)=>a.due-b.due);
    for(const p of ps){
      const g=groups.get(p.group)||{n:0,v:0,isk:0,ids:new Set()};
      g.n++;g.v+=p.volume;g.isk+=p.profit;g.ids.add(p.pilot);groups.set(p.group,g);
    }
    return stats(['planet',ps.length],['24 h · m³',fmt(ps.reduce((t,p)=>t+p.volume,0))],['24 h · ISK',fmt(ps.reduce((t,p)=>t+p.profit,0))])+
      table(['group','pilot','planet','m³','ISK'],[...groups].map(([key,g])=>[key,g.ids.size,g.n,fmt(g.v),fmt(g.isk)]))+
      table(['due','planet','pilot','group','24 h · ISK',''],ps.map(p=>[date(p.due),p.planet+' · '+name(p.product),chars().find(c=>c.id===p.pilot)?.name,p.group,fmt(p.profit),ops(p)]));
  }
  async function piPage(d){
    if(!owner())return txt(T('login'));
    await load('app/pi.js','WCPI');
    const p=editing||{},list=w.WCPI.ITEMS.filter(r=>r[1]>0).map(r=>[r[0],'P'+r[1]+' · '+name(r[0])]);
    return txt(T('input')+' · '+T('est'))+form(pilotMenu(p.pilot)+input('group',p.group||'A')+input('planet',p.planet||'')+
      sel('product',list,p.product||44,'PI')+input('end',stamp(p.end||Date.now()+86400000),'end','datetime-local')+
      num('rate',p.rate??5)+num('stocked',p.stock??0,'m³')+num('capacity',p.capacity??10000,'m³')+num('tax',p.tax??0,'%',100)+
      num('cost',p.cost??0,'ISK/u')+num('shipping',p.ship??0,'ISK/m³')+num('price',p.price??0,'ISK · 0 = '+T('ask'))+
      sel('hub',hubOpts(),p.hub)+check('device',p.channels?.os??true)+check('dc',p.channels?.dc,'Discord'),'save')+overview(d);
  }
  async function addPlanet(f,n){
    const type=+f.product,level=w.WCPI.ITEMS.find(x=>x[0]===type)?.[1],vol=view.catalog().t.find(x=>x[0]===type)?.[2];
    const price=f.price||(await prices(f.hub,[type],n))[type]?.sell;
    if(!valid(n)||!price||!vol||!level||f.stocked>f.capacity||!f.planet.trim())fail('error');
    const fee=fees(f.hub),p={pilot:+f.pilot,group:f.group.trim(),planet:f.planet.trim(),product:type,vol,rate:f.rate,hub:f.hub,
      base:w.WCPI.BASE[level],price,cost:f.cost,stock:f.stocked,capacity:f.capacity,tax:f.tax,ship:f.shipping,fee:fee.tax+fee.broker,
      end:Date.parse(f.end),at:Date.now(),channels:channelsOf(f),id:editing?.id||uuid()};
    await data(d=>{
      if(!chars().some(c=>c.id===p.pilot)||!rights().pro&&p.pilot!==owner())fail('login');
      const other=d.planets.filter(x=>x.id!==p.id&&x.pilot===p.pilot);
      if(other.length>=6||other.some(x=>x.planet.toLowerCase()===p.planet.toLowerCase()))fail('error');
      d.planets=d.planets.filter(x=>x.id!==p.id).concat(p);
    });
  }
  function buildPage(d){
    const s=d.presets[0]||{};
    return txt('T1 · '+T('est'))+form(hubs()+num('count',s.runs||1,'',100000,1,1)+num('ME',s.me??10,'%',10,0,1)+num('TE',s.te??20,'%',20,0,1)+
      num('mat',s.mat||0,'%',50)+num('time',s.time||0,'%',90)+num('discount',s.discount||0,'%',100)+
      num('index',s.index??'','% · '+T('input'),100)+num('facility',s.facility||0,'%',100)+num('SCC',s.scc??'','%',100)+num('shipping',s.freight||0,'ISK')+
      area()+check('watch',true)+(rights().pro?check('save',false):''));
  }
  let factoryRows,basePrices,blueprints;
  async function build(f,n){
    const {rows,miss}=ids(f),wanted=new Set(rows.map(x=>x[0]));
    await load('data/factory.js','WC_FACTORY');
    const recipes=Object.entries(w.WC_FACTORY.recipes).filter(([bp,r])=>wanted.has(r[0])||wanted.has(+bp));
    if(!recipes.length)fail('empty');
    const need=recipes.flatMap(([,r])=>[r[0],...r[3].map(a=>a[0])]);
    const [pr,adj]=await Promise.all([prices(f.hub,need,n),adjusted()]);
    const c={runs:f.count,mat:f.mat,me:f.ME,te:f.TE,time:f.time,discount:f.discount,index:f.index,facility:f.facility,scc:f.SCC,freight:f.shipping,fee:fees(f.hub)};
    if(!valid(n))return '';
    const all=await calculate('build',[recipes,c,pr,adj]);
    if(!valid(n))return '';
    const rank=all.slice(0,rights().limit);
    if(f.save&&rights().pro)await data(d=>{d.presets=[c];});
    factoryRows={rank,c,hub:f.hub,at:pr.at};selected=null;
    const daily=new Map();
    await pool(rank.slice(0,20),async row=>{
      try{const h=await M.historyAt(M.hub(f.hub),row.product,{background:true});
        daily.set(row.product,M.summary(h,Date.now())?.vol7);}catch(e){/* unknown volume */}
    },n);
    return txt('SDE '+w.WC_FACTORY.build+' · '+date(pr.at)+' · '+T('partial')+' '+(miss.length+rows.length-all.length))+
      table(['','day','profit','margin','job','cost','h','7d / d',''],rank.map(r=>[name(r.product),fmt(r.day),fmt(r.profit),fmt(r.roi)+'%',fmt(r.job),fmt(r.cost),fmt(r.hours),fmt(daily.get(r.product)),
        rights().pro?actions(btn('stock','select',r.id)):'Ruby']));
  }
  async function adjusted(){
    if(basePrices&&Date.now()<basePrices.exp)return basePrices.v;
    const res=await w.WCNet.fetch('https://esi.evetech.net/markets/prices/?compatibility_date=2026-11-19');
    if(!res.ok)fail('error');
    const v=Object.fromEntries((await res.json()).map(r=>[r.type_id,r.adjusted_price]));
    basePrices={v,exp:Date.parse(res.headers.get('expires'))||Date.now()+600000};return v;
  }
  let inventory,proposal;
  function reservations(d,who,loc){
    const used={};
    for(const h of d.holds)if(h.pilot===who&&h.loc===loc)for(const r of h.items)used[r.type]=(used[r.type]||0)+r.use;
    return used;
  }
  async function stockPage(d,n){
    const saved=table(['reserve','pilot','site',''],d.holds.map(h=>[name(h.product),h.pilot,h.loc,actions(btn('remove','remove',h.id))]));
    if(!selected)return txt(T('build')+' → '+T('stock'))+btn('build','tab','build')+saved;
    if(!owner())return txt(T('login'))+saved;
    const got=await w.WCAssets.load(false);
    if(!valid(n))return '';
    inventory=got;
    const sites=got?.places.filter(p=>p.kind==='st'||p.kind==='str'&&p.sys).map(p=>[p.loc,p.name||p.loc]);
    if(!sites?.length)return txt(T('login'))+saved;
    return txt(name(selected.product)+' × '+selected.units+' · '+date(got.at))+
      form(pilotMenu()+sel('site',sites))+saved;
  }
  async function reconcile(f,n){
    const p=+f.pilot,loc=+f.site,have=E.stock(inventory,p,loc);
    if(!have)fail('gap');
    const d=await data();
    if(!valid(n))return '';
    const r=E.allocate(selected.needs,have,reservations(d,p,loc)),mats=w.WC_FACTORY.recipes[selected.id][3];
    const max=E.maxRuns(mats,factoryRows.c,Object.fromEntries(r.items.map(x=>[x.type,x.free])));
    proposal={pilot:p,loc,items:r.items,id:uuid(),product:selected.product};
    return stats(['need',fmt(r.outlay)],['cost',fmt(r.cost)],['runs',max])+
      table(['','required','free','need'],r.items.map(x=>[name(x.type),fmt(x.qty),fmt(x.free),fmt(x.buy)]))+
      btn('reserve')+copy(rowsText(r.items.map(x=>[x.type,x.buy])));
  }
  function reportPage(d){
    const r=editing||{},rpt=E.report(d.sessions);
    return stats(['real',fmt(rpt.total)],['ISK/h',fmt(rpt.rate)],['unsold',fmt(rpt.estimated)])+
      txt(T('input')+' · '+T('unsold')+' ≠ '+T('real'))+
      form(input('note',r.note||'', 'note','text','maxlength="80"')+input('start',stamp(r.start||Date.now()-3600000),'start','datetime-local')+
        input('end',stamp(r.end||Date.now()),'end','datetime-local')+
        num('income',r.income||0,'ISK')+num('cost',r.cost||0,'ISK')+num('unsold',r.unsold||0,'ISK'),'save')+
      table(['note','start','end','real','ISK/h',''],d.sessions.slice().reverse().map(s=>[s.note,date(s.start),date(s.end),fmt(s.income-s.cost),fmt(E.report([s]).rate),ops(s)]))+
      (rights().pro?'<h3>FIFO · '+esc(T('real'))+'</h3><div class="ec-fields">'+pilotMenu(null,true)+sel('period',[[1,'24 h'],[7,'7 d'],[30,'30 d']])+'</div>'+btn('load','wallet'):txt('Ruby · FIFO'));
  }
  async function wallet(n){
    const pilot=+host.querySelector('[name=pilot]').value,days=+host.querySelector('[name=period]').value;
    const ids=pilot?[pilot]:chars().map(x=>x.id),wlt=await view.wallet(false);
    if(!wlt||!ids.length||!valid(n)||!rights().pro)fail('login');
    const start=wlt.at-days*86400000,ok=ids.every(id=>['cover','fcover'].every(k=>wlt.led?.chars[id]?.[k]?.some(s=>s[0]<=start&&s[1]>=wlt.at)));
    const r=await calculate('trades',[{tx:wlt.tx,fees:wlt.fees},ids,start,wlt.at+1]);
    const journal=(wlt.activity||[]).filter(x=>ids.includes(x.char)&&x.at>=start);
    const extras=journal.reduce((t,x)=>t+x.v,0);
    return (ok&&!r.unknown?'':txt(T('gap')))+stats(['cash',fmt(r.cash+extras)],['real',fmt(r.profit+extras)],['fees',fmt(r.fees)],['unknown',fmt(r.unknown)])+
      txt('FIFO · '+date(wlt.at))+
      table(['','qty','profit','h'],r.items.map(x=>[name(x.type),fmt(x.qty),fmt(x.profit),fmt(x.age/x.qty/3600000)]))+
      table(['','income'],[...new Set(journal.map(x=>x.kind))].map(k=>[k,fmt(journal.filter(x=>x.kind===k).reduce((s,x)=>s+x.v,0))]));
  }
  const endpoint='https://catseye-sync.evecatseye.workers.dev/economy';
  let shared,draft;
  async function request(body,n){
    if(!corpAuth||corpAuth.id!==owner()||!rights().corp)fail('login');
    const result=await w.WCNet.fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+corpAuth.who,'Content-Type':'application/json'},
      body:JSON.stringify({...body,corp:shared?.corp||0}),cache:'no-store',redirect:'error'});
    if(!valid(n))return;
    if(!result.ok){if(result.status===401)corpAuth=null;fail(result.status===403?'login':'offline');}
    shared=await result.json();draft=null;
    if(valid(n))await redraw();
  }
  function corpPage(){
    if(!shared)return txt(T('preview'))+btn('login','connect');
    const rows=shared.rows.map(r=>{
      const a=[],can=shared.roles;
      if(r.state==='pending'){
        if(r.author===owner())a.push(btn('withdrawn','withdrawn',r.id));
        if(can.review&&r.author!==owner())a.push(btn('approved','approved',r.id),btn('rejected','rejected',r.id));
      }
      if(r.state==='approved'&&can.pay&&r.author!==owner())a.push(btn('paid','paid',r.id));
      if(r.state==='approved'&&['project','purchase','doctrine'].includes(r.kind)&&can.review)a.push(btn('stock','progress',r.id));
      return [T(r.kind),r.author,r.note,r.type?name(r.type):'—',fmt(r.qty),fmt(r.secured)+' / '+fmt(r.reserved),fmt(r.total),
        actions('<details><summary>'+esc(T(r.state))+'</summary>'+esc((r.audit||[]).map(x=>T(x.state)+' · '+x.actor+' · '+date(x.at)).join(' / '))+'</details>'),actions(...a)];
    });
    return txt('#'+shared.corp+' · '+T('preview'))+btn('load','refresh')+
      form(sel('kind',['buyback','purchase','project','doctrine','SRP','pi','report'],null,'corp')+
        input('note','','note','text','maxlength="100"')+hubs()+sel('mode',['bid','ask'])+
        input('product','','PI / ID','text','maxlength="120"')+num('qty',1,'',1e10,1,1)+num('share',90,'%',100)+num('income',0,'ISK'),'preview')+
      table(['corp','pilot','note','','qty',T('stocked')+' / '+T('reserve'),'ISK','',''],rows);
  }
  async function preview(f,n){
    const raw=f.product.trim(),type=!raw||raw==='-'?0:ids({items:raw}).rows[0][0];
    let price=f.income,at=Date.now();
    if(f.kind==='buyback'){
      if(!type)fail('error');
      const p=await prices(f.hub,[type],n);at=p.at;price=p[type]?.[f.mode==='bid'?'buy':'sell'];
      if(!(price>0))fail('empty');
    }
    if(!valid(n))return '';
    const percent=f.kind==='buyback'?f.share:100;
    draft={id:uuid(),type,note:f.note,kind:f.kind,qty:f.qty,price,percent,at,hub:f.hub,mode:f.mode};
    return txt(T('preview'))+stats(['note',f.note],['corp',T(f.kind)],['pilot',owner()],['',type?name(type):'—'],['qty',f.qty],['hub',f.hub+' · '+T(f.mode)],['price',fmt(price)+' × '+percent+'%'],['net',fmt(f.qty*price*percent/100)],['',date(at)])+btn('shareNow');
  }
  function collection(){return ({pi:'planets',alerts:'rules',report:'sessions',stock:'holds'})[tab];}
  function allowed(){return (!['stock','lp'].includes(tab)||rights().pro)&&(tab!=='corp'||rights().corp);}
  async function redraw(){
    cancel();const n=epoch;
    if(!current())return;
    const main=host;
    main.innerHTML='<div class="ec-head"><h2 class="mtitle">'+esc(view.title())+'</h2><b>'+esc(tier())+'</b></div>'+
      '<nav>'+tabs.map(k=>btn(k,'tab',k,k===tab)).join('')+'</nav><div id="ce-view">…</div><div id="ce-out" role="status" aria-live="polite"></div>'+
      '<div class="ec-row ec-foot">'+btn('backup')+btn('restore')+'<input type="file" id="ce-file" accept=".json" hidden></div>';
    try{
      if(!allowed()){box('view').innerHTML=txt((tab==='corp'?'Obsidian':'Ruby')+' · '+T(tab));return;}
      const d=await data();if(!valid(n))return;
      const page=await ({scan:scanner,alerts:alertPage,lp:lpPage,pi:piPage,build:buildPage,stock:stockPage,report:reportPage,corp:corpPage})[tab](d,n);
      if(!valid(n))return;
      box('view').innerHTML=(!rights().pro&&['scan','build'].includes(tab)?txt(T('silver')):'')+page;
      options();
    }catch(e){if(valid(n))box('view').innerHTML=issue(e);}
  }
  function options(){
    const f=box('form');if(!f)return;
    const hide=(k,on)=>{const el=f.elements.namedItem(k);if(el){el.parentElement.hidden=on;el.disabled=on;}};
    if(tab==='scan')for(const k of ['share','days'])hide(k,f.elements.mode.value==='buy');
    if(tab==='lp')hide('minlp',f.elements.days.value!=='cheap');
    if(tab==='alerts')hide('to',f.elements.mode.value!=='margin');
    if(tab==='corp'){
      const back=f.elements.kind.value==='buyback';
      for(const k of ['hub','mode','share'])hide(k,!back);
      hide('income',back);
      f.elements.product.required=back;
      f.elements.product.placeholder='ID';
    }
  }
  async function submit(f,n){
    if(!allowed())fail('login');
    if(tab==='alerts')await addRules(f);
    else if(tab==='pi')await addPlanet(f,n);
    else if(tab==='report'){
      const r={id:editing?.id||uuid(),note:f.note,start:Date.parse(f.start),end:Date.parse(f.end),income:f.income,cost:f.cost,unsold:f.unsold};
      if(!(r.end>r.start))fail('error');
      await data(d=>{d.sessions=d.sessions.filter(x=>x.id!==r.id).concat(r);});
    }else return ({scan,build,stock:reconcile,lp,corp:preview})[tab](f,n);
    if(valid(n)){editing=null;await redraw();}
  }
  function download(d){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({v:1,owner:owner(),records:d})],{type:'application/json'}));
    a.download='cats-eye-economy-'+owner()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  async function restore(file,n){
    if(!file||file.size>5000000)fail('error');
    const b=JSON.parse(await file.text());
    if(!valid(n)||b.v!==1||b.owner!==owner()||!b.records)fail('error');
    await data(d=>{
      for(const key of ['rules','planets','holds','sessions']){
        const list=b.records[key];if(!Array.isArray(list)||list.length>5000)fail('error');
        const known=new Set(d[key].map(x=>x.id));
        for(const row of list){
          if(!row||typeof row.id!=='string'||!/^[-a-f0-9]{36}$/.test(row.id))fail('error');
          if(known.has(row.id))continue;
          if(key==='rules'){
            if(!M.HUBS.some(x=>x.key===row.from)||!['margin','ask','bid'].includes(row.mode)||!Number.isSafeInteger(row.type))fail('error');
            row.enabled=false;delete row.on;
          }
          if(key==='holds'&&(!Array.isArray(row.items)||!row.items.every(x=>x&&Number.isSafeInteger(x.type)&&x.use>=0)))fail('error');
          if(key==='sessions'&&!(row.start<row.end&&[row.start,row.end,row.income,row.cost,row.unsold].every(Number.isFinite)))fail('error');
          if(key==='planets'&&(!Number.isFinite(E.planet(row,Date.now()).profit)||typeof row.planet!=='string'))fail('error');
          if(key==='planets'||key==='rules')row.channels={os:false,dc:false};
          d[key].push(row);known.add(row.id);
        }
      }
      if(!d.presets.length&&Array.isArray(b.records.presets))d.presets=b.records.presets.slice(0,1);
    });
    if(valid(n))await redraw();
  }
  async function action(k,v,n,el){
    if(k==='tab'){editing=null;proposal=null;draft=null;tab=v;return redraw();}
    if(k==='stop'){editing=null;draft=null;return redraw();}
    if(k==='copy'){
      const field=el.parentNode.querySelector('textarea');field.select();
      await navigator.clipboard.writeText(field.value);el.textContent='✓';return;
    }
    if(k==='restore'){box('file').click();return;}
    if(k==='backup'){const d=await data();if(valid(n))download(d);return;}
    if(!allowed())fail('login');
    if(k==='edit'){
      const d=await data();if(!valid(n))return;
      editing=d[collection()].find(x=>x.id===v);await redraw();if(current())host.scrollIntoView({block:'start'});return;
    }
    if(k==='wallet')return wallet(n);
    if(k==='select'){selected=factoryRows.rank.find(r=>r.id===v);tab='stock';return redraw();}
    if(k==='connect'){
      const c=await S().who();if(!valid(n)||c?.id!==owner()||!c.who)fail('login');
      corpAuth=c;shared=null;return request({},n);
    }
    if(k==='refresh')return request({},n);
    if(k==='shareNow'&&draft)return request({action:'create',row:draft},n);
    if(['approved','paid','rejected','withdrawn','progress'].includes(k)){
      const r=shared.rows.find(x=>x.id===v),body={action:k,id:v,rev:r.rev};
      if(k==='progress'){
        const a=w.prompt(T('stocked'),r.secured),b=w.prompt(T('reserve'),r.reserved);if(a===null||b===null)return;
        body.secured=+a;body.reserved=+b;
      }
      return request(body,n);
    }
    const list=collection();
    await data(d=>{
      if(k==='remove')d[list]=d[list].filter(x=>x.id!==v);
      if(k==='toggle'){
        const r=d.rules.find(x=>x.id===v);
        if(!r.enabled&&d.rules.filter(x=>x.enabled).length>=rights().rules)fail('error');
        r.enabled=!r.enabled;delete r.on;
      }
      if(k==='reserve'&&proposal){
        const p=proposal,have=E.stock(inventory,p.pilot,p.loc),held=reservations(d,p.pilot,p.loc);
        if(!have||d.holds.some(h=>h.id===p.id)||p.items.some(x=>x.use+(held[x.type]||0)>(have[x.type]||0)))fail('gap');
        d.holds.push(p);
      }
    });
    if(valid(n)){editing=null;proposal=null;await redraw();}
  }
  async function run(fn,busy){
    cancel();const n=epoch;
    if(busy)box('out').textContent='…';
    try{const result=await fn(n);if(valid(n)&&typeof result==='string')box('out').innerHTML=result;}
    catch(e){if(valid(n))box('out').innerHTML=issue(e);}
  }
  function reset(){
    runToken++;next=0;cancel();
    draft=editing=shared=corpAuth=selected=proposal=inventory=factoryRows=null;
    account=owner();if(host?.isConnected)redraw();
  }
  function init(a,v){
    api=a;view=v;account=owner();
    S()?.on?.(reset);S()?.onOut?.(reset);S()?.onMember?.(reset);
    setInterval(()=>tick(false),60000);tick(false);
  }
  function show(main,production){
    if(production)tab='build';else if(tab==='build')tab='scan';
    main.innerHTML='<div class="ec-work"></div>';host=main.firstChild;
    host.addEventListener('change',e=>{
      if(e.target.id==='ce-file')run(n=>restore(e.target.files[0],n));
      else options();
    });
    host.addEventListener('submit',e=>{e.preventDefault();run(n=>submit(readForm(e.target),n),true);});
    host.addEventListener('click',e=>{
      const el=e.target.closest('[data-ec]');if(!el)return;
      e.preventDefault();run(n=>action(el.dataset.ec,el.dataset.value,n,el),['wallet','connect','refresh'].includes(el.dataset.ec));
    });
    return redraw();
  }
  w.WCEconomyView={init,show};
})(window);
