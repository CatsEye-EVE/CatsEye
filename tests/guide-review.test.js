'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {read} = require('./helpers');
const fs = require('node:fs');
const path = require('node:path');
const pages = JSON.parse(execFileSync(process.execPath,[path.join(__dirname,'../tools/guide_pages.js')]));
test('all guide builds explain permissions and include the new workflows and examples',()=>{
  const dirs = ['ko','en','ru','ja','de','es','fr'];
  for (const lang of dirs) {
    const {doc,sub} = pages[lang];
    assert.match(sub,/DEMO/);
    for (const phrase of ['EVE SSO','Bastion','EHP/s','−','+','⚙','☰','DEMO']) assert.ok(doc.includes(phrase),lang+' '+phrase);
    for (const img of ['phone','compact','assetmap','assetlist','screen']) {
      const file = 'assets/guide/'+img+'-'+(lang==='ko'?'ko':'en')+'.webp';
      assert.ok(doc.includes(file) && fs.existsSync(path.resolve(__dirname,'..',file)),file);
    }
  }
  assert.match(pages.ko.doc,/시작일과 종료일/);
  assert.match(pages.en.doc,/Show list/);
  assert.doesNotMatch(read('.github/workflows/build.yml')+pages.en.doc+pages.ko.doc,/every feature works without it|로그인하지 않아도 모든 기능/i);
});
