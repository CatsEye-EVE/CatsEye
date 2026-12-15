'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {LANGS,TOPICS,rel,build,loadGuides}=require('../tools/feature_pages.js');
const ROOT=path.resolve(__dirname,'..');
const BASE='https://catseye-eve.github.io/CatsEye/';
test('localized feature pages are complete, crawlable and linked',()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'cats-eye-seo-'));
 try{
  const guides=loadGuides(), files=build(BASE,out,guides);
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
    assert.ok(!/<script\b/i.test(h),r);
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
