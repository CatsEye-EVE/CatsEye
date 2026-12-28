'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const pages = require('../tools/feature_pages');
const guides=pages.loadGuides();
const base='https://catseye-eve.github.io/CatsEye/';
const patches=require('../data/patches.json').patches;
test('all seven patch feeds have stable links, escaped text and valid dates',()=>{
  const p = {...patches[0],title:{en:'</title><script> & "hi"'},text:{en:'x\u0001 & <b>'}};
  const xml = pages.patchFeed(base,'en',[p]);
  assert.match(xml,/&lt;script&gt; &amp;/);
  assert.doesNotMatch(xml,/<script>|\u0001|<b>/);
  assert.ok(xml.includes(p.url) && xml.includes(p.date+'T00:00:00Z'));
  assert.throws(()=>pages.patchFeed(base,'en',[{...p,url:'javascript:bad'}]));
});
test('the published tool pages expose localized feeds and LP trade data from the build',()=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'ce-pages-'));
  try {
    pages.build(base,dir,guides);
    for (const l of pages.LANGS) {
      const feed = 'patches-'+l+'.atom', h = fs.readFileSync(path.join(dir,pages.rel('lp-store-calculator',l),'index.html'),'utf8');
      assert.ok(h.includes('application/atom+xml') && h.includes(base+feed));
      const xml=fs.readFileSync(path.join(dir,feed),'utf8');
      assert.ok(xml.includes(base+feed) && xml.includes(patches[0].url));
      assert.equal((xml.match(/<entry>/g)||[]).length,patches.length);
      assert.ok(h.includes(require('../data/lprank.json').day));
      assert.match(h,/#mkt=\d+/);
    }
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('LP pages filter out materials and thin markets, show missing days and escape names',()=>{
  const D={o:[[1],[2],[3]],day:'2026-12-24',days:28,missing:1,h:{jita:{1:[100,4,25],2:[101,1,26],3:[102,5,25],4:[999,6,28]}}};
  const h=pages.lpVolumes(base,'en',D,[[10000002,'','The Forge']],new Map([[1,'<test>'],[2,'thin'],[3,'first'],[4,'input']]));
  assert.match(h,/Missing data for 1 of 28/);
  assert.ok(h.indexOf('first') < h.indexOf('&lt;test&gt;'));
  assert.doesNotMatch(h,/<test>|thin|input/);
  assert.match(h,/The Forge/);
});

test('the feed follows the published history on Pages even when a newer version is staged',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ce-published-'));
  try {
    fs.mkdirSync(path.join(dir,'data'));
    fs.writeFileSync(path.join(dir,'data/patches.json'),JSON.stringify({published:patches[1].v,patches:patches.slice(1)}));
    pages.build(base,dir,guides);
    const xml=fs.readFileSync(path.join(dir,'patches-en.atom'),'utf8');
    assert.ok(!xml.includes('<id>'+base+'#patch-'+patches[0].v+'</id>'));
    assert.ok(xml.includes('<id>'+base+'#patch-'+patches[1].v+'</id>'));
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('the opened patch history links to the matching feed',()=>{
  const src=fs.readFileSync('app/promo.js','utf8');
  const paint=src.slice(src.indexOf('    function paintLog('),src.indexOf('    function paintRep('));
  const box={querySelectorAll:()=>[]};
  const env={s:{log:{lastChild:box}},o:{lang:()=> 'ja',t:k=>require('../app/i18n')[k][3]},patches:[patches[0]],
    patchOk:()=>true, noticeLang:()=> 'ja', textIn:(v,l)=>v[l], esc:String, siteBase:()=>base};
  require('node:vm').runInNewContext(paint+';paintLog()',env);
  assert.ok(box.innerHTML.includes(base+'patches-ja.atom'));
});
