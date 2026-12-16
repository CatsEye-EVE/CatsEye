'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const build = require('../tools/release-notice');
const {releaseNotice, mergeNotices} = require('../app/promo');
const rows = require('../data/patches.json').patches;
const history = {patches: rows.slice(rows.findIndex(x => x.v === '4.0.2'))};
const [current, previous, major] = history.patches;
const meta = p => ({tag_name:'v'+p.v, html_url:p.url, published_at:p.date, draft:false, prerelease:false});
const ops = {id:'ops', langs:['ko'], text:{ko:'점검'}};
const banners = {items:[{img:'assets/banners/a.png'}],report:{key:'test'},notices:[ops,{id:'patch-4.0.0'}, {id:'patch-5.0.0'}]};

test('Pages and raw runtime notices agree and keep operational data', () => {
  const out = build(history,banners,meta(current));
  const n = releaseNotice(out.history);
  assert.deepEqual(out.banners, {...banners,notices:[n,ops]});
  assert.deepEqual(mergeNotices(banners.notices,n),out.banners.notices);
  assert.deepEqual(mergeNotices(out.banners.notices,n),out.banners.notices);
  assert.deepEqual(mergeNotices(banners.notices,null),[ops]);
  assert.equal(n.id,'patch-4.0.2');
  for (const l of ['ko','en','ru','ja','de','es','fr']) {
    assert.equal(n.title[l],"Cat's Eye 4.0.2 · "+current.title[l]);
    assert.equal(n.text[l],current.text[l]);
  }
});
test('pending history is hidden until GitHub publishes the release', () => {
  const out = build(history,banners,meta(previous));
  assert.equal(out.banners.notices[0].id,'patch-4.0.1');
  assert.ok(!out.history.patches.includes(current));
  assert.throws(()=>releaseNotice(history));
  assert.throws(()=>releaseNotice({published:previous.v, patches:[previous,current]}));
  assert.throws(()=>releaseNotice({published:current.v, patches:[{...current,text:'one language'}]}));
  assert.throws(()=>releaseNotice({...history,published:previous.v}));
  for (const invalid of [{draft:true},{prerelease:true},{published_at:null},{tag_name:'v9.0.0'},{html_url:'https://example.org'}])
    assert.throws(()=>build(history,banners,{...meta(current),...invalid}));
});
test('major preview uses distinct previous-cycle titles in seven languages', () => {
  const recap = ['3.15.6','3.13.0','3.12.0','3.11.0'];
  const preview = (p,versions) => build({patches:[{...p,recap:versions},...history.patches.slice(3)]},banners,meta(p)).banners.notices[0];
  const n = preview(major,recap);
  for (const lang of Object.keys(n.text)) {
    assert.ok(n.text[lang].startsWith(major.text[lang]+'\n\n'));
    for (const v of recap) assert.ok(n.text[lang].includes(rows.find(x=>x.v===v).title[lang]));
  }
  for (const bad of [recap.slice(0,2), [...recap, ...recap], [...recap,'3.0.0'], [...recap,'2.16.1'], [...recap,recap[0]]])
    assert.throws(()=>preview(major,bad));
  assert.throws(()=>preview(current,recap));
  assert.throws(()=>preview({...major,title:{...major.title,fr:''}},recap));
});

test('offline major preview cross-checks stable GitHub receipts and never changes live notices',()=>{
  const preview = require('../tools/preview-recap');
  const versions = ['3.15.6','3.13.0','3.12.0','3.11.0'];
  const receipts = versions.map(v=>meta(rows.find(r=>r.v===v)));
  const h = {patches:rows}, before = JSON.stringify(h);
  const out = preview(h,receipts,'4.0.0');
  assert.ok(out.previewOnly);
  assert.equal(out.recap.length,4);
  assert.deepEqual(preview(h,receipts.slice().reverse().concat(receipts),'4.0.0'),out);
  assert.equal(JSON.stringify(h),before);
  assert.equal(Object.keys(out.text).length,7);
  for (const bad of [{draft:true},{prerelease:true},{published_at:'bad'},{html_url:'https://example.com/v3.15.6'}]) {
    const altered = [{...receipts[0],...bad},...receipts.slice(1)];
    assert.throws(()=>preview(h,altered,'4.0.0',versions),/Unverified/);
  }
  assert.throws(()=>preview(h,receipts,'4.0.3'));
  assert.throws(()=>preview(h,receipts.slice(0,2),'4.0.0'));
  assert.throws(()=>preview(h,receipts,'4.0.0',[...versions,versions[0]]),/Duplicate/);
  const duplicate=structuredClone(h);
  const p=duplicate.patches.find(r=>r.v===versions[0]);
  p.title.ko='  '+duplicate.patches.find(r=>r.v===versions[1]).title.ko+'! ';
  assert.throws(()=>preview(duplicate,receipts,'4.0.0',versions),/Duplicate/);
  assert.equal(preview(duplicate,receipts,'4.0.0').recap.length,3);
});
