'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {LANGS,TOPICS,CHECK,rel,build,loadGuides}=require('../tools/feature_pages.js');
const ROOT=path.resolve(__dirname,'..');
const BASE='https://catseye-eve.github.io/CatsEye/';
const GUIDE_DATA=loadGuides();
test('localized feature pages are complete, crawlable and linked',()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'cats-eye-seo-'));
 try{
  const guides=GUIDE_DATA, files=build(BASE,out,guides);
  assert.equal(files.length,LANGS.length*(TOPICS.length+1));
  assert.equal(new Set(files).size,files.length);
  const pages=new Set(files);
  for(const l of LANGS){
   assert.ok(guides[l]);
   for(const slug of ['',...TOPICS.map(t=>t[0])]){
    const r=rel(slug,l),h=fs.readFileSync(path.join(out,r,'index.html'),'utf8');
    assert.ok(h.includes('<html lang="'+l+'"'),r);
    assert.equal((h.match(/<h1>/g)||[]).length,1,r);
    assert.equal((h.match(/rel="canonical"/g)||[]).length,1,r);
    assert.ok(h.includes('rel="canonical" href="'+BASE+r+'"'),r);
    assert.ok(h.includes('<meta name="description" content="'),r);
    assert.equal((h.match(/rel="alternate" hreflang=/g)||[]).length,8,r);
    for(const lang of LANGS) assert.ok(h.includes('rel="alternate" hreflang="'+lang+'" href="'+BASE+rel(slug,lang)+'"'),r);
    assert.ok(h.includes('hreflang="x-default" href="'+BASE+rel(slug,'en')+'"'),r);
    assert.ok(h.includes('https://discord.gg/vTZBW32BdU'),r);
    assert.ok(h.includes('https://github.com/CatsEye-EVE/CatsEye/releases/latest'),r);
    // one script, and the facts for search engines, a data block that the page's policy never has to run
    const blocks=h.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi), data=blocks.filter(x=>x.startsWith('<script type="application/ld+json">'));
    const own=blocks.filter(x=>!data.includes(x)), tag=/^<script defer src="([^"]+)\?v=[0-9a-f]{10}"><\/script>$/.exec(own[1]||'');
    assert.equal(own[0],'<script src="'+BASE+'tools/feature-theme.js"></script>',r);
    assert.equal(own.length,CHECK[slug]?2:1,r);
    // the pages with the route check on them: its script, its form, and only they may reach zKillboard's feed
    if(CHECK[slug])assert.ok(tag&&tag[1]===BASE+'tools/route-check.js'&&h.includes('id="rcFrom"')&&h.includes('id="rcTo"'),r);
    assert.equal(/connect-src ([^;"]+)/.exec(h)?.[1],CHECK[slug]==='route'?'https://r2z2.zkillboard.com':undefined,r);
    assert.equal(data.length,1,r);
    const graph=JSON.parse(data[0].replace(/<[^>]*>/g,''))['@graph'], crumbs=graph[0].itemListElement;
    assert.deepEqual(crumbs.map(c=>c.position),slug?[1,2,3]:[1,2],r);
    assert.equal(crumbs.at(-1).item,BASE+r,r);
    if(slug)assert.ok(graph[1].url===BASE+r&&graph[1].inLanguage===l&&graph[1].image.startsWith(BASE),r);
    // a description that fits a search result and ends with a sentence or a whole word
    const desc=/<meta name="description" content="([^"]*)">/.exec(h)[1].replace(/&amp;/g,'&');
    assert.ok([...desc].length>=50&&[...desc].length<=160,r+' '+[...desc].length);
    assert.ok(/[.!?。…]$/.test(desc),r+' '+desc);
    assert.ok(h.includes('href="'+BASE+'app/fonts.css"'),r);
    assert.ok(h.includes('src="'+BASE+'app/mark.png"'),r);
    assert.ok(h.includes('html[data-theme="graphite"]')&&h.includes('html[data-theme="classic"]')&&h.includes('color-scheme:light'),r);
    assert.ok(h.includes('class="language-bar"'),r);
    const footer=h.match(/<footer>[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer,r);
    for(const dest of [BASE+'about.html?lang='+l,BASE+'guide-'+l+'.html','https://github.com/CatsEye-EVE/CatsEye','https://discord.gg/vTZBW32BdU','mailto:evecatseye@gmail.com'])assert.ok(footer.includes('href="'+dest+'"'),r+' '+dest);
    assert.ok(footer.includes('Enso Mighty')&&footer.includes('CCP hf.')&&footer.includes('Fenris Creations'),r);
    const heading=h.match(/<h1>(.*?)<\/h1>/)?.[1], title=h.match(/<title>(.*?)<\/title>/)?.[1];
    assert.ok(heading&&title,r);
    // Bing calls short titles out; Korean and Japanese letters are about twice as wide. Long ones get cut off.
    const letters=[...title.replace(/&amp;/g,'&').replace(/&#39;/g,"'")].length, wide=l==='ko'||l==='ja';
    assert.ok(letters>=(wide?35:50)&&letters<=(wide?48:80),r+' '+letters+' '+title);
    assert.ok(heading.includes(l==='ko'?'이브 온라인':'EVE Online'),r);
    assert.ok(title.includes(l==='ko'?'이브 온라인':'EVE Online'),r);
    if(l==='ko') assert.ok(h.includes('이브 온라인 (EVE Online)'),r);
    if(l==='ja') assert.ok(h.includes('イブオンライン'),r);
    if(l==='ru') assert.ok(h.includes('Ева онлайн'),r);
    for(const m of h.matchAll(/href="([^"]+)"/g)){
     const href=m[1];
     if(href.startsWith(BASE+'tools/')) assert.ok(pages.has(href.slice(BASE.length)),href);
     if(href.startsWith(BASE+'guide-')){
      const x=/guide-([a-z]{2})\.html(?:#([^"]+))?/.exec(href);
      assert.ok(x&&guides[x[1]],href);
      if(x[2])assert.ok(guides[x[1]].sections.some(s=>s.id===x[2]),href);
     }
    }
    for(const m of h.matchAll(/<img src="([^"]+)"/g)){
     const src=m[1].replace(BASE,'').replace(/^\.\.\/\.\.\//,'');
     assert.ok(fs.existsSync(path.join(ROOT,src)),src);
    }
   }
  }
 }finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('feature theme respects saved Cat’s Eye settings without writing them',()=>{
 const vm=require('node:vm'),out=fs.mkdtempSync(path.join(os.tmpdir(),'cats-eye-theme-'));
 try{
  build(BASE,out,GUIDE_DATA);
  const js=fs.readFileSync(path.join(out,'tools','feature-theme.js'),'utf8');
  for(const [stored,expected] of [[null,{'data-theme':'light'}],[JSON.stringify({t:'graphite',a:'caldari',fz:'xl'}),{'data-theme':'graphite','data-accent':'caldari','data-fs':'xl'}],[JSON.stringify({t:'classic'}),{'data-theme':'classic'}],['broken',{'data-theme':'light'}]]){
   const attrs={};let onStorage;
   vm.runInNewContext(js,{document:{documentElement:{setAttribute:(k,v)=>attrs[k]=v,removeAttribute:k=>delete attrs[k]}},localStorage:{getItem:()=>stored,setItem:()=>assert.fail('must not write app settings')},window:{addEventListener:(k,f)=>{if(k==='storage')onStorage=f;}}});
   assert.deepEqual(attrs,expected);
   assert.equal(typeof onStorage,'function');
  }
 }finally{fs.rmSync(out,{recursive:true,force:true});}
});
