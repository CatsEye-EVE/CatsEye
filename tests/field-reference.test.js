'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {read}=require('./helpers');

class Element {
  constructor(tag) {this.tag=tag; this.children=[]; this.value=''; this.events={}; this.dataset={}; this.isConnected=true;}
  appendChild(e) {this.children.push(e); return e;}
  append(...es) {es.forEach(e=>this.appendChild(e));}
  replaceChildren(...es) {this.children=es;}
  addEventListener(k,f) {this.events[k]=f;}
  setAttribute(k,v) {(this.attrs??={})[k]=v;}
  get firstElementChild() {return this.children[0];}
  querySelector(tag) {return this.children.find(e=>e.tag===tag) ?? this.children.map(e=>e.querySelector(tag)).find(Boolean);}
  createTHead() {return this.appendChild(new Element('thead'));}
  createTBody() {return this.appendChild(new Element('tbody'));}
  insertRow() {return this.appendChild(new Element('tr'));}
  insertCell() {return this.appendChild(new Element('td'));}
}
const languages=['ko','en','ru','ja','de','es','fr'];
const translations=require('../app/i18n.js');
function fixture(lang) {
  const document={createElement:tag=>new Element(tag)}, window={WCWhRef:require('../app/whref')};
  vm.runInNewContext(read('app/fieldref.js'),{window,document});
  const host=new Element('section'), opened=[], ref=window.WCFieldRef;
  const t=key=>translations[key][languages.indexOf(lang)];
  const searchHost=new Element('div');
  ref.mount(host,{searchHost,lang:()=>lang,t,openPage:(...args)=>opened.push(args)});
  const [heading,intro,empty,result]=host.firstElementChild.children;
  const search=searchHost.firstElementChild.firstElementChild;
  assert.equal(search.attrs['aria-label'],t('util.wikiSearch'));
  const children=()=>result.children;
  const entries=()=>children().filter(e=>e.tag==='details');
  const tables=()=>children().filter(e=>e.dataset.whTab);
  return {heading,intro,empty,result,opened,entries,tables,ref,search:s=>{search.value=s;search.events.input();}};
}

test('wiki searches Korean and English terms together and restores an open article',()=>{
  const f=fixture('ko');
  assert.equal(f.entries().length,24);
  f.search('프로브 d-scan 14.3'); assert.equal(f.entries().length,1);
  assert.match(f.entries()[0].querySelector('summary').textContent,/D-스캔/);
  assert.equal(f.entries()[0].open,false);
  f.ref.select('assets'); assert.equal(f.entries().length,24);
  f.search('not-a-topic'); assert.equal(f.entries().length,0); assert.equal(f.empty.hidden,false);
  f.search('점프클론'); assert.equal(f.entries().length,1);
  assert.match(f.entries()[0].querySelector('summary').textContent,/점프 클론/);
  f.search(''); assert.equal(f.entries().length,24);
  assert.match(f.entries().find(e=>e.open).querySelector('summary').textContent,/자산/);
  assert.equal(f.ref.current(),'assets');
});

test('latest CCP T0 rules and no-suspect cutoffs are displayed',()=>{
  const f=fixture('en');
  f.search('T4');
  const entry=f.entries()[0], table=entry.querySelector('table');
  const cells=table.querySelector('tbody').children.map(r=>r.children.map(c=>c.textContent));
  assert.deepEqual(cells,[['1.0','T0','—'],['0.9','T0','—'],['0.8','T0–T3','T4–T6'],['0.7','T0–T4','T5–T6'],['0.6','T0–T5','T6'],['0.5','T0–T6','—']]);
  assert.match(entry.querySelector('a').href,/support\.eveonline\.com/);
});

test('keeps non-Korean/English fallback explicit and can open an existing tool locally',()=>{
  const f=fixture('de');
  assert.match(f.intro.textContent,/Artikel auf Englisch/);
  f.search('Sonden');
  const entry=f.entries()[0];
  assert.match(entry.querySelector('summary').textContent,/Sonden/);
  assert.equal(entry.querySelector('ul').children.length,3);
  entry.querySelector('button').events.click();
  assert.deepEqual(f.opened,[['dscan',undefined]]);
});

test('one FAQ, stable direct links, four separate wormhole tables in all seven languages',()=>{
  for (const lang of languages) {
    const f=fixture(lang);
    assert.deepEqual(Array.from(f.ref.tables(),t=>t.tab),['st','list','fx','jump']);
    assert.equal(f.tables().length,0);
    assert.equal(f.entries().length,24);
    const ids=new Set(f.entries().map(e=>e.dataset.article));
    assert.equal(ids.size,24);
    for(const id of ids) {
      f.ref.select(id);
      const open=f.entries().filter(e=>e.open);
      assert.equal(open.length,1);
      assert.equal(open[0].dataset.article,id);
      assert.match(open[0].querySelector('a').href,/^https:/);
      assert.equal(open[0].querySelector('div').lang,lang==='ko'?'ko':'en');
    }
  }
});

test('the wiki index sends an exact wormhole code to the original interactive type list',()=>{
  const f=fixture('ko');
  f.search(' b274 ');
  assert.equal(f.tables().length,1);
  f.tables()[0].events.click();
  assert.deepEqual(f.opened,[['wh','list','B274']]);
  f.search('T4'); assert.equal(f.tables().length,0);
  f.search('K162'); assert.equal(f.entries()[0].dataset.article,'k162');
  f.search('분극화'); assert.equal(f.entries()[0].dataset.article,'polar');
  f.search('웜홀 갇혔'); assert.equal(f.entries()[0].dataset.article,'rescue');
});

test('cross-links between FAQ answers preserve the destination ID',()=>{
  const f=fixture('ko');
  assert.equal(f.heading.textContent,'자주 묻는 질문');
  f.ref.select('k162');
  const related=f.entries().find(e=>e.open).children.at(-1).children.at(-1);
  related.querySelector('button').events.click();
  assert.deepEqual(f.opened,[['field','rescue']]);
  assert.equal(translations['util.gank'][0],'퍽치기 위험도 계산기');
  assert.equal(translations['util.field'][0],'EVE 위키');
});

test('search finds former standalone topics, calculator and bilingual questions',()=>{
  const f=fixture('ko');
  for(const [q,id] of [['팩션 워페어','fw'],['마켓 수수료','fees'],['운송 계약','courier'],['PI 라우팅','planetary'],['accepting a courier contract','courier']]){
    f.search(q);
    assert.ok(f.entries().some(e=>e.dataset.article===id),q);
  }
  f.search('퍽치기');
  f.result.children.find(e=>e.dataset.tool==='gank').events.click();
  assert.deepEqual(f.opened,[['gank']]);
});

test('clear from global search restores the original FAQ article, not a second copy',()=>{
  const f=fixture('ko');
  f.ref.select('rescue');
  f.search('운송 계약');
  assert.equal(f.ref.current(),'');
  assert.ok(f.entries().some(e=>e.dataset.article==='courier'));
  f.search('');
  assert.deepEqual(f.entries().filter(e=>e.open).map(e=>e.dataset.article),['rescue']);
  assert.equal(f.ref.current(),'rescue');
  assert.equal(f.entries().length,24);
});

test('Abyss opens from the FAQ and checks high-sec cutoffs, ships and every filament against SDE',()=>{
  const {WC_ITEMS:I}=new Function('window',read('data/items.js')+'; return window;')({});
  const byId=new Map(I.t.map((r,i)=>[r[0],I.n[i]]));
  for(const lang of languages) {
    const f=fixture(lang), box=new Element('section'), opened=[];
    f.search('Starving');
    const entry=f.entries().find(e=>e.dataset.article==='abyss');
    entry.querySelector('button').events.click();
    assert.deepEqual(f.opened,[['abyss',undefined]]);
    const t=(k,...a)=>translations[k][languages.indexOf(lang)].replace(/\{(\d)\}/g,(_,i)=>a[i]);
    f.ref.mountAbyss(box,{lang:()=>lang,t,openItem:id=>opened.push(id)});
    f.ref.showAbyss();
    const [title,,controls,status,,,heading,roll,rows]=box.firstElementChild.children;
    assert.equal(title.textContent,t('util.abyss'));
    assert.equal(heading.textContent,t('ab.weather'));
    function set(i,v) {
      const sel=controls.children[i].querySelector('select');
      sel.value=String(v); sel.events.change();
    }
    for(let tier=0;tier<7;tier++) {
      set(0,tier);
      assert.match(roll.textContent,tier<4?/30%.*50%/:/50%.*70%/);
      for(let sec=0;sec<6;sec++) {
        set(1,sec);
        assert.equal(status.dataset.state,sec<2 && tier>0?'blocked':tier>[0,0,3,4,5,6][sec]?'suspect':'clear');
      }
      const tierName=['Tranquil','Calm','Agitated','Fierce','Raging','Chaotic','Cataclysmic'][tier];
      for(const row of rows.children.slice(1)) {
        row.querySelector('button').events.click();
        assert.equal(byId.get(opened.at(-1)),tierName+' '+row.querySelector('b').textContent+' Filament');
      }
    }
    assert.equal(new Set(opened).size,35);
    for(let hull=0;hull<3;hull++) {
      set(2,hull);
      assert.equal(status.querySelector('b').textContent,t('ab.count',hull+1));
    }
  }
});

test('Abyss room guide uses Abyss type IDs, distinguishes alternatives and updates raw DPS and GJ/s',()=>{
  const f=fixture('ko'), box=new Element('section');
  const t=(k,...a)=>translations[k][0].replace(/\{(\d)\}/g,(_,i)=>a[i]);
  f.ref.mountAbyss(box,{lang:()=>'ko',t,openItem:()=>{}});
  f.ref.showAbyss();
  const card=box.firstElementChild, tier=card.children[2].querySelector('select');
  const panel=card.children.find(e=>e.id==='ab-rooms');
  const [book,tools,variants,none,guide]=panel.children[1].children, [pick,search]=tools.children;
  const part=cls=>guide.children.find(e=>e.className===cls);
  const totals=()=>part('ab-totals').children.map(e=>e.children[1].textContent);
  const options=()=>pick.children.flatMap(g=>g.children);
  const choose=(el,value)=>{el.value=String(value);el.events.change();};
  const filter=s=>{search.value=s;search.events.input();};
  const rows=()=>part('ab-roster').children;
  const rat=id=>rows().find(e=>e.dataset.type===String(id));
  let count=0;
  for(let i=0;i<=6;i++) {
    choose(tier,i);
    const names=new Set();
    for(const option of options()) {
      choose(pick,option.value);
      names.add(option.textContent);
      assert.doesNotMatch(option.textContent,/×| · /);
      for(const v of variants.children) {
        choose(variants,v.value);
        assert.ok(rows().length);
        assert.ok(totals().every(v=>v==='—'||!isNaN(Number(v.split(' → ')[0]))));
        count++;
      }
    }
    assert.equal(names.size,options().length,'distinct T'+i+' choices');
  }
  assert.equal(count,109);
  choose(tier,5); choose(pick,'deep');
  assert.equal(rat(48252).querySelector('input').value,'3');
  assert.equal(rat(48241).querySelector('input').value,'0');
  assert.match(rat(48252).children[0].children[1].textContent,/본대/);
  assert.match(rat(48241).children[0].children[1].textContent,/0-1/);
  filter('트리글방');
  assert.equal(options().length,4);
  filter('Starving Vedmak');
  assert.equal(options().length,1);
  assert.deepEqual(totals(),['7','571.2 → 1428','73.5']);
  assert.ok(rat(48087)&&rat(48090)&&rat(48088)&&rat(48091)&&!rat(52205));
  rat(48087).children[1].children[0].events.click();
  assert.deepEqual(totals(),['6','412.8 → 1032','55.5']);
  choose(rat(48090).querySelector('input'),-2);
  assert.deepEqual(totals(),['3','340.8 → 852','18']);
  choose(part('ab-add'),48125);
  assert.deepEqual(totals(),['4','439.4 → 1098.4','43']);
  part('ab-scenario').querySelector('button').events.click();
  assert.deepEqual(totals(),['7','571.2 → 1428','73.5']);
  filter('마샬');
  assert.deepEqual([totals()[0],totals()[2]],['8','16.7']);
  filter('오버마인드');assert.ok(rat(47880));assert.equal(totals()[0],'14');
  filter('not an npc');assert.ok(!none.hidden && guide.hidden);
  filter('Angel');assert.deepEqual(totals(),['0','—','—']);
  rat(56295).children[1].children[2].events.click();
  assert.deepEqual(totals(),['1','70.7','7']);
  book.open=true; book.events.toggle();
  const [,bar,index]=book.children;
  assert.equal(index.children.length,109);
  const [query,sort]=bar.children;
  choose(sort,1);
  const speeds=index.children.slice(1).map(r=>+r.firstElementChild.children[1].textContent);
  assert.ok(speeds.every((v,i)=>!i||v<=speeds[i-1]));
  query.value='48087';query.events.input();
  assert.equal(index.children.length,2);
  const r=index.children[1];
  assert.deepEqual(r.firstElementChild.children.slice(1,5).map(e=>e.textContent),['1800','900','660','12000']);
  r.open=true; r.events.toggle();
  assert.deepEqual(r.children[1].children[1].children.slice(12,18).map(e=>e.textContent),['장갑','7000','60%','48%','53%','36%']);
  assert.deepEqual(totals(),['1','70.7','7']);

});
