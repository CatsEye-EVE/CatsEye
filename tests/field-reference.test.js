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
  ref.mount(host,{lang:()=>lang,t,openPage:(...args)=>opened.push(args)});
  const [heading,intro,filters,path,empty,result]=host.firstElementChild.children;
  const search=filters.firstElementChild;
  const children=()=>result.children.flatMap(s=>s.children);
  const entries=()=>children().filter(e=>e.tag==='details');
  const tables=()=>children().filter(e=>e.tag==='button');
  return {heading,intro,path,empty,result,opened,entries,tables,ref,search:s=>{search.value=s;search.events.input();}};
}

test('wiki searches Korean and English terms together and restores an open article',()=>{
  const f=fixture('ko');
  assert.equal(f.entries().length,20);
  f.search('프로브 d-scan 14.3'); assert.equal(f.entries().length,1);
  assert.match(f.entries()[0].querySelector('summary').textContent,/D-스캔/);
  assert.ok(f.entries()[0].open);
  f.ref.select('assets'); assert.equal(f.entries().length,1);
  f.search('not-a-topic'); assert.equal(f.entries().length,0); assert.equal(f.empty.hidden,false);
  f.search('점프클론'); assert.equal(f.entries().length,1);
  assert.match(f.entries()[0].querySelector('summary').textContent,/점프 클론/);
  f.search(''); assert.equal(f.entries().length,1);
  assert.match(f.entries()[0].querySelector('summary').textContent,/자산/);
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

test('all seven trees have 24 unique linked articles and four interactive wormhole pages',()=>{
  for (const lang of languages) {
    const f=fixture(lang), groups=f.ref.menu();
    const expected={
      wh:['st','list','fx','jump','k162','polar'],
      safety:['security','crimewatch','logoff'],
      travel:['travel','clones','fatigue'],
      scan:['scanning','overview'],
      pve:['abyss','missions'],
      stations:['assets','tether'],
      faq:['rescue','sleepers','pinpoint','cloak','perch','dock'],
      combat:['fw'],
      industry:['fees','courier','planetary']
    };
    assert.deepEqual(Array.from(groups,g=>g.id),Object.keys(expected));
    for(const group of groups) assert.deepEqual(Array.from(group.items,i=>i.id||i.tab),expected[group.id]);
    assert.deepEqual(Array.from(groups.filter(g=>g.external),g=>g.id),['combat','industry']);
    const items=Array.from(groups).flatMap(g=>g.items);
    assert.ok(items.every(i=>i.title && i.title.trim()));
    const ids=items.filter(i=>i.id).map(i=>i.id);
    assert.equal(ids.length,24);
    assert.equal(new Set(ids).size,24);
    assert.deepEqual(items.filter(i=>i.tab).map(i=>i.tab),['st','list','fx','jump']);
    assert.equal(f.tables().length,4);
    for (const id of ids) {
      f.ref.select(id);
      assert.equal(f.entries().length,1,id);
      const entry=f.entries()[0];
      assert.equal(entry.dataset.article,id);
      assert.equal(entry.open,true);
      assert.match(entry.querySelector('a').href,/^https:/);
      assert.equal(entry.querySelector('div').lang,lang==='ko'?'ko':'en');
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

test('the question tree and topical links lead to the same article',()=>{
  const f=fixture('ko');
  assert.equal(f.ref.menu().find(g=>g.id==='faq').title,'자주 묻는 질문');
  f.ref.select('k162');
  const related=f.entries()[0].children.at(-1).children.at(-1);
  related.querySelector('button').events.click();
  assert.deepEqual(f.opened,[['field','rescue']]);
  assert.equal(translations['util.gank'][0],'퍽치기 위험도 계산기');
  assert.equal(translations['util.field'][0],'EVE 위키');
});

test('combat and industry own their articles without hiding them from global search',()=>{
  const f=fixture('ko');
  assert.ok(f.entries().every(e=>!['fw','fees','courier','planetary'].includes(e.dataset.article)));
  for (const [q,id,group] of [
    ['팩션 워페어','fw','전투·인텔'],
    ['마켓 수수료','fees','산업'],
    ['운송 계약','courier','산업'],
    ['PI 라우팅','planetary','산업']
  ]) {
    f.search(q);
    const hit=f.result.children.find(s=>s.children.some(e=>e.dataset.article===id));
    assert.equal(hit.querySelector('h4').textContent,'유틸리티 / '+group);
    f.ref.select(id);
    assert.equal(f.heading.textContent,group);
    assert.equal(f.path.querySelector('h3').textContent,'유틸리티 / '+group);
    assert.equal(f.ref.current(),id);
  }
});

test('clear from global search restores the original FAQ article, not a second copy',()=>{
  const f=fixture('ko');
  f.ref.select('rescue');
  f.search('운송 계약');
  assert.equal(f.ref.current(),'');
  assert.ok(f.entries().some(e=>e.dataset.article==='courier'));
  f.search('');
  assert.deepEqual(f.entries().map(e=>e.dataset.article),['rescue']);
  assert.equal(f.ref.current(),'rescue');
  assert.equal(f.path.querySelector('h3').textContent,'자주 묻는 질문');
});
