'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { setup } = require('./reports-setup');
const U = require('../app/util.js'), T = require('../app/i18n.js');
const t = (k, ...args) => T[k][1].replace(/\{(\d+)\}/g, (_, i) => args[i]);
const now = Date.UTC(2026, 11, 27);
const sample = (kind, hash = '') => ({kind, lang:'en', title:'Example', summary:'Jita & Amarr', rows:['A → B'], hash, at:now, make:'Make your own', more:'Details'});
const get = (x, c, at = now) => x.P.handle(new Request('https://store.example/s/'+c), x.env, at, x.get);

test('six public result types open directly, with previews and fixed links, without SSO', async () => {
  const x = await setup(now);
  const targets = {ds:'/d/', ap:'/CatsEye/appraisal.html', route:'/CatsEye/#tool-measure', ch:'/CatsEye/#chain', rp:'/CatsEye/#utab-pvp', lp:'/CatsEye/#utab-lp'};
  for (const [kind, path] of Object.entries(targets)) {
    const hash = kind === 'route' ? '#route=30000142-30002187' : kind === 'rp' ? '#rp=30000142-1798329600-1798329660' : '';
    const r = await x.call('/s', null, sample(kind, hash));
    assert.equal(r.status, 200);
    assert.match(r.j.c, /^[\w]{6}$/);
    const view = await get(x,r.j.c), h = await view.text();
    assert.equal(view.status,200);
    assert.match(view.headers.get('content-type'), /text\/html/);
    assert.match(view.headers.get('x-robots-tag'), /noindex/);
    assert.equal(view.headers.get('referrer-policy'), 'no-referrer');
    assert.match(h, /og:title[^>]+Example/);
    assert.match(h, /og:description[^>]+Jita &amp; Amarr/);
    const img = /og:image" content="https:\/\/catseye-eve.github.io\/CatsEye\/([^"]+)"/.exec(h);
    assert.ok(img && fs.existsSync(img[1]));
    assert.ok(h.includes('href="https://catseye-eve.github.io'+path+'"'));
    if (hash) assert.ok(h.includes('href="https://catseye-eve.github.io/CatsEye/'+hash+'"'));
    assert.ok(h.includes('A → B') && h.includes('CCP hf.'));
    assert.equal((await x.call('/l/'+r.j.c)).status,404);
    assert.equal((await get(x,r.j.c,now+366*86400000)).status,404);
  }
  assert.deepEqual(x.asked, []);
});

test('hostile card text stays text in metadata, body and links, and oversized fields are refused', async () => {
  const x = await setup(now), evil = '"><img src=x onerror="alert(1)"> & </title>';
  const r = await x.call('/s',null,{...sample('ch'), title:evil, summary:evil, rows:[evil], make:evil, ignored:'private'});
  assert.equal(r.status,200);
  const v = await get(x,r.j.c), h = await v.text();
  assert.match(h,/&lt;img/);
  assert.doesNotMatch(h,/<img src=x|<script|private/);
  assert.match(v.headers.get('content-security-policy'),/default-src 'none'/);
  assert.doesNotMatch(x.env.DB.db.prepare('SELECT token FROM links').get().token,/private/);
  for (const bad of [{kind:'toString'}, {hash:'javascript:alert(1)'}, {hash:'#chain'}, {kind:'rp', hash:'#rp=1" onclick="'}, {lang:'../../en'}, {rows:[null]}, {rows:Array(101).fill('a')}, {summary:'a'.repeat(241)}, {rows:['<'.repeat(501)]}, {rows:Array(100).fill('힣'.repeat(100))}]) {
    assert.ok([400,413].includes((await x.call('/s',null,{...sample('ch'),...bad})).status));
  }
  const old = await x.call('/l',null,{t:'j'+'a'.repeat(24)});
  assert.equal((await get(x,old.j.c)).status,404);
});

test('scan and chain cards exclude private labels, pilots, signatures and room data', () => {
  const rows = [{type:1,typeName:'private',name:'private',km:0},{type:0,name:'private',typeName:'private'}];
  const scan = U.scanCard(rows, id => id ? {g:1} : null, () => 'Rifter', t, now);
  const chain = require('../app/chain.js').chainCard([{a:1,b:2,sa:'private',p:['private'],w:'private'}], id => ['','Jita','Amarr'][id], t);
  assert.doesNotMatch(JSON.stringify([scan,chain]),/private/);
  assert.match(scan.rows.join(' '),/Rifter/);
  assert.deepEqual(chain.rows,['Jita ↔ Amarr']);
});

test('the shared text fits chat, cannot ping users and uses only the returned short code', () => {
  const c = U.resultCard(t,'en',{...sample('ap'),summary:'@everyone <@123>\n'+'*'.repeat(1000),rows:Array(200).fill('a'.repeat(300)),note:'private'});
  assert.ok(c.summary.length<=240 && c.rows.length<=100);
  assert.doesNotMatch(JSON.stringify(c), /private/);
  const s = U.cardMessage(c,'aaaaaa');
  assert.doesNotMatch(s, /@|<|\*/);
  assert.match(s,/\nhttps:\/\/catseye-reports\.evecatseye\.workers\.dev\/s\/aaaaaa$/);
  assert.ok(s.length < 1000);
  assert.throws(()=>U.cardMessage(c,'../xyz'));
});

const vm = require('node:vm');
function build(file, name, env, ...args) {
  const src = fs.readFileSync('app/'+file+'.js','utf8');
  const start = src.indexOf('  function '+name+'(');
  assert.ok(start>=0,name);
  return vm.runInNewContext('('+src.slice(start,src.indexOf('\n  }',start)+4)+')',{t,...env})(...args);
}
test('route snapshot keeps the itinerary and travel counts, excluding saved preferences and signatures',()=>{
  const state={start:0,goal:1,ship:'private',avoid:[77],routes:{short:{key:'k',path:[0,1],jumps:1,legs:[{sig:'private'}]}}};
  const c=build('map','routeCard',{state,S:[{id:30000142},{id:30002187}],stopIds:()=>[],nodeName:i=>['Jita','Amarr'][i]});
  assert.equal(c.hash,'#route=30000142-30002187');
  assert.match(c.rows.join(' '),/Jita → Amarr/);
  assert.doesNotMatch(JSON.stringify(c),/private|77/);
});
test('fight preview includes no log, user side or pilot IDs',()=>{
  const P=require('../app/pvpreport.js');
  const st={o:{sysId:30000142,sys:'private',start:now-120000,end:now,secs:120,hold:['private']},r:{sides:[{groups:[],isk:123},{groups:[],isk:0}],ships:1,isk:123},hint:{us:[12345678]}};
  const a={t,num:String,isk:String,when:()=> 'UTC'};
  const c=build('map','fightCard',{byId:{30000142:0},S:['Jita'],nm:String,repApi:()=>a},st,P);
  assert.match(c.hash,/^#rp=30000142-\d+-\d+$/);
  assert.doesNotMatch(JSON.stringify(c),/private|12345678/);
  assert.match(c.summary,/Jita/);
});
test('appraisal snapshot uses priced rows only, with no pasted lines or memo',()=>{
  const A=require('../app/appraisal.js');
  const c={at:now,hub:'jita',side:'buy',pct:90,note:'private',fails:['private'],rows:[{type:34,n:2}],quotes:{34:{buy:5}}};
  const card=build('appraisal','appraisalCard',{rowsOf:x=>x.rows,totals:A.totals,unit:A.unit,volume:()=>1,marketName:String,sideName:x=>x.side,isk:String,nf:String,few:String,typeName:()=> 'Tritanium'},c);
  assert.match(card.summary,/9 ISK/);
  assert.match(card.rows.join(' '),/Tritanium/);
  assert.doesNotMatch(JSON.stringify(card),/private/);
});
test('LP snapshot uses the selected budget and market, never wallet or character data',()=>{
  const u={whole:String,marketName:()=> 'Jita',corpName:()=> 'Navy',per:String,divisions:()=>[]};
  const c=build('lprank','rankingCard',{u,f:()=>({lp:5000}),cfg:()=>({side:'sell',have:'private'}),way:String,pricedAt:now, D:{},S:{historyNote:()=>''}},[{corps:[{co:123}],plan:{per:24,isk:120000}}]);
  assert.match(c.summary,/Jita.*5000/);
  assert.match(c.rows.join(' '),/Navy.*24/);
  assert.doesNotMatch(JSON.stringify(c),/private/);
});

test('standalone appraisal hands only priced item data to the full app for sharing', async () => {
  const A=require('../app/appraisal.js');
  const c={at:now,hub:'jita',side:'buy',pct:90,note:'private',fails:['private'],rows:[{type:34,n:2}],quotes:{34:{buy:5}}};
  const p=build('appraisal','cardPayload',{payload:A.payload,rowsOf:x=>x.rows},c);
  assert.doesNotMatch(JSON.stringify(p),/private/);
  assert.equal(A.fromPayload(await U.unpack(await U.pack(p))).quotes[34].buy,5);
  assert.match(fs.readFileSync('app/dscan-page.js','utf8'),/openCardApp:.*BASE \+ '#ap='/);
});

test('preview is local until copy, reuses its code and offers a script-free embed and manual clipboard fallback', async () => {
  const buttons = [{},{},{},{}], el = {}, calls = [], clips = [];
  const dialog = {
    setAttribute(){}, querySelectorAll:()=>buttons, querySelector:k=>el[k]||(el[k]={select(){}}),
    showModal(){this.open=true;},close(){this.open=false;this.onclose();},remove(){}
  };
  const w={navigator:{clipboard:{writeText:async s=>{clips.push(s);if(clips.length===3)throw Error('blocked');}}},
    fetch:async (url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>({c:'aaaaaa'})};}};
  const document={createElement:()=>dialog,body:{appendChild(){}}};
  vm.runInNewContext(fs.readFileSync('app/util.js','utf8'),{window:w,document,TextEncoder});
  const evil='"><script>@everyone</script>', at=Date.parse('2026-12-28T11:21:22.799Z');
  w.WCUtil.shareCard(t,'en',{...sample('ap'),at,title:evil,rows:[evil],unknown:'private'});
  assert.equal(calls.length,0);
  assert.ok(dialog.open && !dialog.innerHTML.includes(evil));
  assert.equal(el.pre.textContent.split('\n')[0],'2026-12-28 11:21 UTC');
  assert.ok(el.pre.textContent.includes(evil));
  for(const b of buttons.slice(1)) { b.onclick(); await new Promise(setImmediate); }
  assert.equal(calls.length,1);
  assert.equal(calls[0].opts.credentials,'omit');
  assert.equal(JSON.parse(calls[0].opts.body).at,at);
  assert.doesNotMatch(calls[0].opts.body,/private/);
  assert.match(clips[0],/^https:\/\/[^\s]+\/s\/aaaaaa$/);
  assert.ok(clips[1].endsWith('\n'+clips[0]));
  assert.ok(clips[1].endsWith(' · 2026-12-28 11:21 UTC\n'+clips[0]));
  assert.match(clips[2],/^<iframe [^>]+><\/iframe>$/);
  assert.ok(clips[2].includes(clips[0]));
  assert.doesNotMatch(clips[2],/script|@everyone/);
  assert.equal(el.textarea.value,clips[2]);
  assert.equal(el['[role=status]'].textContent,t('opi.sh.fail'));
});

test('previews identify the exact result, use the matching image language and keep the EVE notice',async()=>{
  const x=await setup(now);
  for(const [i,lang] of ['ko','en','ru','ja','de','es','fr'].entries()){
    const c=U.resultCard(k=>T[k][i],lang,{...sample('route'),title:T['nav.measure'][i]});
    const {j}=await x.call('/s',null,c);
    const r=await get(x,j.c), h=await r.text();
    assert.ok(h.includes('<meta property="og:url" content="https://catseye-reports.evecatseye.workers.dev/s/'+j.c+'">'));
    assert.ok(h.includes('share-route-'+(lang==='ko'?'ko':'en')+'.jpg'));
    assert.ok(h.includes(require('../app/legal.js').EVE));
    assert.ok(h.includes(T['card.make'][i]));
  }
});

test('a chunked card request is bounded in bytes before JSON parsing',async()=>{
  const x=await setup(now);
  const padded=JSON.stringify({...sample('ds'),ignored:'ㅁ'.repeat(6000)});
  assert.equal((await x.call('/s',null,padded)).status,413);
});

test('time-sensitive snapshots carry the time, grid counts and marked wormhole risks',()=>{
  const scan=U.scanCard([{type:1,km:3},{type:1,km:20000}],()=>({g:1}),()=> 'Rifter',t,now);
  assert.match(scan.rows[0],/2 × Rifter.*On grid.*1/);
  assert.match(U.cardMessage(U.resultCard(t,'en',scan),'aaaaaa'),/2026-12-27 00:00 UTC/);
  const c=require('../app/chain').chainCard([{a:1,b:2,m:2,e:now,el:1,sa:'private'}],String,t);
  assert.match(c.rows[0],/Critical.*EOL/);
  assert.doesNotMatch(c.rows[0],/private/);
});

test('a public route distinguishes wormhole shortcuts from gates without naming private systems', () => {
  const path = [0, 1, 2, 3, 4, 5], legs = [
    {a:0,b:1,hub:'chain',t:{n:3,via:['private'],pts:['private'],m:2,e:1}},
    {a:1,b:2,hub:'turnur',sig:'private'}, {a:2,b:3}, {a:3,b:5,hub:'thera'}
  ];
  const state = {start:0, goal:5, routes:{short:{key:'route',path,legs,jumps:7}}};
  const names = ['Jita','Turnur','Amarr','Tama','Thera','Rens'];
  const card = build('map','routeCard',{state, S:names.map((_,i)=>({id:30000010+i})), stopIds:()=>[30000013], nodeName:i=>names[i]});
  const text = card.rows.join(' ');
  assert.match(text,/3 wormhole jumps/);
  assert.match(text,/Critical.*EOL/);
  assert.match(text,/Turnur link/);
  assert.match(text,/Tama → Thera → Rens/);
  assert.doesNotMatch(text,/private|undefined/);
  assert.equal(card.hash,'#route=30000010-30000015&v=30000013');
  assert.equal(U.resultCard(t,'en',card).more,t('ap.recount'));
});

const A = require('../app/appraisal.js');
const appraisalEnv = {
  rowsOf:c=>c.rows, totals:A.totals, unit:A.unit, volume:()=>1, marketName:String, sideName:c=>c.side,
  isk:String, nf:String, few:String, typeName:()=> 'Tritanium', esc:String, merge:A.merge, api:{when:String},
  sideSum:()=>'', dl:()=>'', busy:'', linkNote:'', payload:A.payload
};
const appraisal = {
  at:now, pricedAt:now-600000, hub:'jita', kind:'wts', side:'sell', pct:100, way:'top',
  rows:[{type:34,n:1000000}], quotes:{34:{sell5:4.123}}, note:'private', fails:['private']
};
test('only finished appraisals offer a public card and existing copy actions remain available',()=>{
  const head = c=>build('appraisal','head',appraisalEnv,c);
  for(const c of [{...appraisal,pricedAt:0},{...appraisal,books:{done:0,all:1}},{...appraisal,books:{done:1,all:1,failed:1}}]){
    const h=head(c);
    assert.match(h,/data-apdo="link"/);
    assert.match(h,/data-apdo="text"/);
    assert.doesNotMatch(h,/data-apdo="card"/);
  }
  assert.match(head({...appraisal,books:{done:1,all:1,failed:0}}),/data-apdo="card"/);
});

test('appraisal cards preserve price age, trade direction and the count of unrecognised lines',async()=>{
  const p=build('appraisal','cardPayload',appraisalEnv,appraisal);
  assert.doesNotMatch(JSON.stringify(p),/private/);
  const copy=A.fromPayload(await U.unpack(await U.pack(p)));
  for(const c of [appraisal, copy]){
    const card=build('appraisal','appraisalCard',appraisalEnv,c);
    assert.equal(card.at,appraisal.pricedAt);
    assert.match(card.title,/WTS/);
    assert.match(card.summary,/4123000 ISK.*1 line/);
    assert.doesNotMatch(JSON.stringify(card),/private/);
  }
  assert.match(build('appraisal','head',appraisalEnv,copy),/1 line/);
  assert.equal(A.payload(appraisal).i[0][5],4.12);
});

test('a public snapshot stays on one line in chat and in preview metadata',async()=>{
  const x=await setup(now);
  for(const separator of ['\u2028','\u2029','\u0085']){
    const raw={...sample('ap'),summary:'A'+separator+'B'};
    const c=U.resultCard(t,'en',raw);
    assert.match(U.cardMessage(c,'aaaaaa','text'),/A B/);
    assert.equal((await x.call('/s',null,raw)).status,400);
    assert.equal((await x.call('/s',null,c)).status,200);
  }
});

test('the privacy page explains public copies in the local storage section in seven languages',()=>{
  const legal=require('../app/legal');
  for(const [i,lang] of ['ko','en','ru','ja','de','es','fr'].entries()){
    const el={}, tr=(k,...args)=>T[k][i].replace(/\{(\d+)\}/g,(_,n)=>args[n]);
    legal.init('priv',{lang:()=>lang,t:tr},el);
    const first=el.innerHTML.split('</section>')[0];
    assert.ok(first.includes(tr('card.open')) && first.includes(tr('sso.sync')),lang);
    assert.ok(el.innerHTML.includes(tr('card.notice')),lang);
  }
});

test('a refused preview can fall back to text copy without leaving a pending clipboard error',async()=>{
  const w={ClipboardItem:class {}, navigator:{clipboard:{write:async()=>{throw Error('denied');}}}};
  await assert.rejects(U.copyLater(Promise.reject(Error('store')),w),/store/);
  await new Promise(setImmediate);
});

test('an ordinary appraisal link keeps the source price time when copied again as text or a public preview', async () => {
  const copy = A.fromPayload(await U.unpack(await U.pack(A.payload(appraisal))));
  assert.equal(build('appraisal', 'appraisalCard', appraisalEnv, copy).at, appraisal.pricedAt);
  assert.match(build('appraisal', 'head', appraisalEnv, copy), new RegExp(String(appraisal.pricedAt)));
  assert.match(build('appraisal', 'copyText', {...appraisalEnv, cur: appraisal}), new RegExp(String(appraisal.pricedAt)));
});

test('ordinary links keep at most 20 unread examples but retain the full count through both sharing paths', async () => {
  const source = {...appraisal, fails: Array.from({length: 37}, (_, i) => 'private ' + i)};
  const copy = A.fromPayload(await U.unpack(await U.pack(A.payload(source))));
  assert.equal(copy.fails.length, 20);
  assert.match(build('appraisal', 'head', appraisalEnv, copy), /37 lines/);
  const handoff = build('appraisal', 'cardPayload', appraisalEnv, copy);
  assert.doesNotMatch(JSON.stringify(handoff), /private/);
  for (const c of [copy, A.fromPayload(handoff), A.fromPayload(A.payload(copy))]) {
    assert.match(build('appraisal', 'appraisalCard', appraisalEnv, c).summary, /37 lines/);
  }
});

test('copying an unfinished appraisal link cannot turn it into a checked public result', () => {
  for (const c of [{...appraisal, pricedAt: 0}, {...appraisal, books: {all: 2, done: 1}},
                   {...appraisal, books: {all: 2, done: 2, failed: 1}}]) {
    const copy = A.fromPayload(A.payload(c));
    for (const shared of [copy, A.fromPayload(A.payload(copy))]) {
      const h = build('appraisal', 'head', appraisalEnv, shared);
      assert.doesNotMatch(h, /data-apdo="card"/);
      assert.match(h, /data-apdo="fork"/);
      assert.match(h, /data-apdo="link"/);
      assert.ok(h.includes(t('ap.partial')));
    }
  }
  const old = {k:'ap', v:1, t:now / 1000, i:[[34,1,4,5,4,5]], u:['old']};
  assert.match(build('appraisal', 'head', appraisalEnv, A.fromPayload(old)), /data-apdo="card"/);
});
