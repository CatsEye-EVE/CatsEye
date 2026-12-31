/* Pure market and production math. All ISK inputs are unrounded, times in ms except recipe seconds. */
(function(root, factory) {
  if(typeof module==='object' && module.exports) module.exports=factory(require('./mkt.js'));
  else root.WCEconomy=factory(root.WCMkt);
})(typeof self==='undefined'?this:self,function(M){
  'use strict';
  function rights(member){
    const tier=member && member.tier, elite=tier==='Obsidian'||tier==='VIP', pro=elite||tier==='Ruby';
    return {elite,pro,limit:pro?Infinity:5,rules:elite?200:pro?50:3,checking:member===null};
  }
  function trade(r,c){
    if(!(r.vol>0&&c.budget>0&&c.space>0&&c.shipping>=0&&r.a&&r.b))return null;
    const freight=r.vol*c.shipping, speed=r.daily*c.share/100;
    const cap=Math.floor(c.space/r.vol);
    const sell=c.mode==='sell', price=Math.min(r.b.sell||0,r.ceiling||Infinity);
    if(sell&&!(price>0&&speed>0))return null;
    // Limit the source book by cash BEFORE checking minimum fill sizes.
    let cash=c.budget, left=cap;
    const sells=[];
    for(const lot of r.a.sells){
      const per=lot.p+freight+(sell?price*c.fee.broker:0);
      const q=Math.min(lot.q,left,Math.floor(cash/per));
      if(q<1)break;
      sells.push({p:lot.p+freight,q});
      left-=q;cash-=q*per;
      if(q<lot.q||left===0)break;
    }
    const t=M.haul({sells},r.b,c.fee,{mode:c.mode,cap,price,daily:speed*c.days});
    if(!t.q)return null;
    const cost=t.cost-t.q*freight,roi=100*t.profit/cost;
    if(!Number.isFinite(roi)||roi<c.min||!(t.profit>0))return null;
    return {id:r.id,q:t.q,cost,freight:t.q*freight,outlay:t.cost+(sell?price*t.q*c.fee.broker:0),
      profit:t.profit,roi,volume:t.q*r.vol,days:sell?t.q/speed:0,at:r.at};
  }
  function scan(rows,c,pro){
    const rank=[],load=[],seen=new Map();
    for(const r of rows)if(!seen.has(r.id)){
      seen.set(r.id,r);
      const v=trade(r,c);if(v)rank.push(v);
    }
    rank.sort((a,b)=>b.profit-a.profit||a.id-b.id);
    let budget=c.budget,space=c.space;
    if(pro)for(const v of rank.slice().sort((a,b)=>b.profit/(b.outlay/c.budget+b.volume/c.space)-a.profit/(a.outlay/c.budget+a.volume/c.space))){
      const part=trade(seen.get(v.id),{...c,budget,space});
      if(part){budget-=part.outlay;space-=part.volume;load.push(part);}
    }
    return {rank:pro?rank:rank.slice(0,5),load,budget,space};
  }
  function crossing(rule,value,now){
    if(!Number.isFinite(value))return false;
    const on=rule.test==='lte'?value<=rule.target:value>=rule.target;
    const fire=on&&rule.on===false&&(!rule.sent||now-rule.sent>=rule.cool*60000);
    rule.on=on;rule.value=value;rule.at=now;if(fire)rule.sent=now;
    return fire;
  }
  function planet(p,now){
    const flow=p.rate*p.vol, hours=flow>0?(p.capacity-p.stock)/flow:Infinity;
    const full=p.at+Math.max(0,hours)*3600000;
    const run=Math.max(0,Math.min(24,(Math.min(full,p.end)-now)/3600000));
    const units=p.rate*run;
    return {due:Math.min(full,p.end),full,units,volume:units*p.vol,
      profit:units*(p.price*(1-p.fee)-p.cost-p.base*p.tax/100-p.vol*p.ship)};
  }
  function material(q,runs,c){
    return Math.max(runs,Math.ceil(Math.round(q*runs*(1-c.me/100)*(1-c.mat/100)*100)/100));
  }
  function recipe(id,recipe,c,prices,adjusted){
    const [product,n,seconds,mats]=recipe, units=n*c.runs;
    let eiv=0,inputs=0,unknown=false;
    const needs=mats.map(([type,q])=>{
      const qty=material(q,c.runs,c),p=prices[type]?.sell,base=adjusted[type];
      if(!(p>0&&base>0))unknown=true;
      eiv+=base*q*c.runs;inputs+=p*qty;return {type,qty,p};
    });
    const hours=seconds*c.runs*(1-c.te/100)*(1-c.time/100)/3600;
    const sell=prices[product]?.sell;
    if(unknown||!(sell>0&&hours>0))return null;
    const job=eiv*(c.index*(1-c.discount/100)+c.facility+c.scc)/100;
    const cost=inputs+job+c.freight, profit=units*sell*(1-c.fee.tax-c.fee.broker)-cost;
    if(!Number.isFinite(profit)||!(cost>0))return null;
    return {id,product,needs,units,hours,inputs,job,cost,profit,roi:100*profit/cost,day:24*profit/hours};
  }
  function stock(sum,who,loc){
    const available={},ch=sum.chars.find(c=>c.id===who);
    if(!ch||ch.state!=='ok'||ch.missed)return null;
    const p=sum.places.find(p=>p.loc===loc&&(p.kind==='st'||p.kind==='str'&&p.sys));
    if(!p)return null;
    for(const x of p.items)if(!x.sell&&!x.bpc)available[x.type]=(available[x.type]||0)+(x.chars[who]||0);
    return available;
  }
  function allocate(needs,have,reserved){
    let outlay=0,cost=0;
    const items=needs.map(x=>{
      const free=Math.max(0,(have[x.type]||0)-(reserved[x.type]||0));
      const use=Math.min(free,x.qty),buy=x.qty-use;
      outlay+=buy*x.p;cost+=x.qty*x.p;
      return {...x,free,use,buy};
    });
    return {items,outlay,cost};
  }
  function maxRuns(mats,c,free){
    let lo=0,hi=Math.min(...mats.map(([id])=>free[id]||0));
    while(lo<hi){
      const mid=Math.ceil((lo+hi)/2);
      if(mats.every(([id,q])=>material(q,mid,c)<=free[id]))lo=mid;else hi=mid-1;
    }
    return lo;
  }
  function report(rows){
    let end=0,ms=0,total=0,estimated=0;
    for(const r of rows.slice().sort((a,b)=>a.start-b.start)){
      if(!(r.end>r.start))continue;
      ms+=Math.max(0,r.end-Math.max(end,r.start));end=Math.max(end,r.end);
      total+=r.income-r.cost;estimated+=r.unsold;
    }
    return {total,estimated,ms,rate:ms?total*3600000/ms:null};
  }
  // FIFO for matched purchases only. Keep unknown quantities separate.
  function trades(wallet,ids,start,end){
    const unique=new Set(),queues=new Map(),items=new Map();
    let profit=0,cash=0,fees=0,unknown=0;
    for(const t of wallet.tx.slice().sort((a,b)=>a.at-b.at||a.id-b.id)){
      const key=t.char+'/'+t.id;
      if(t.at>=end||!ids.includes(t.char)||ids.includes(t.client)||unique.has(key))continue;
      unique.add(key);
      const k=t.char+'/'+t.type;
      if(!queues.has(k))queues.set(k,[]);
      const lots=queues.get(k),inside=t.at>=start;
      if(inside)cash+=t.qty*t.price*(t.buy?-1:1);
      if(t.buy){lots.push({...t});continue;}
      let n=t.qty;
      while(n>0&&lots.length){
        const lot=lots[0],q=Math.min(n,lot.qty);
        if(inside){
          const v=(t.price-lot.price)*q;profit+=v;
          const x=items.get(t.type)||{type:t.type,profit:0,qty:0,age:0};
          x.profit+=v;x.qty+=q;x.age+=q*(t.at-lot.at);items.set(t.type,x);
        }
        n-=q;lot.qty-=q;if(!lot.qty)lots.shift();
      }
      if(inside)unknown+=n;
    }
    const paid=new Set();
    for(const f of wallet.fees||[]){
      const k=f.char+'/'+f.id;
      if(ids.includes(f.char)&&f.at>=start&&f.at<end&&!paid.has(k)){fees+=f.v;paid.add(k);}
    }
    return {profit:profit-fees,cash:cash-fees,fees,unknown,items:Array.from(items.values()).sort((a,b)=>b.profit-a.profit)};
  }
  return Object.freeze({rights,trade,scan,crossing,planet,recipe,material,stock,allocate,maxRuns,report,trades});
});
