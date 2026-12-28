'use strict';
const {test, after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {build, LANGS, rel} = require('../tools/feature_pages');
const base = 'https://catseye-eve.github.io/CatsEye/';
const out = fs.mkdtempSync(path.join(os.tmpdir(),'cat-site-'));
after(()=>fs.rmSync(out,{recursive:true,force:true}));
const files = build(base,out);
const read = r => fs.readFileSync(path.join(out,r,'index.html'),'utf8');
const groups = ['start','routes','wormholes','trade','intel','industry'];
const decode = s => s.replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"');
const graph = h => JSON.parse(h.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1])['@graph'];
const links = html => Array.from(html.matchAll(/<a [^>]*href="([^"]+)"/g), m=>m[1]);

test('all original tool addresses have one primary group and a short path from the directory',()=>{
  const old = 'route-planner capital-jump-planner gate-camp-checker thera-turnur market-hauling item-appraisal hauling-report gank-calculator wormhole-mapper wormhole-sites dscan local-intel opponent-analysis combat-log-analyzer asset-manager agent-finder sovereignty-map lp-store-calculator pi-calculator reprocessing-calculator battle-report'.split(' ');
  for (const l of LANGS) {
    const directory = read(rel('',l));
    const children = [];
    for (const g of groups) {
      const r = rel(g,l);
      assert.ok(files.includes(r) && links(directory).includes(base+r),r);
      const page = read(r), cards = page.match(/<article class="card">.*?<\/article>/g);
      assert.ok(cards && cards.length,r);
      children.push(...links(cards.join('')));
      if (g==='start') for (const id of ['start','screen','login','faq'])
        assert.ok(links(page).includes(base+'guide-'+l+'.html#'+id));
    }
    assert.deepEqual(children.sort(),old.map(s=>base+rel(s,l)).sort());
  }
});

test('every breadcrumb, structured name and description comes from the visible, script-free page',()=>{
  for (const r of files) {
    const h = read(r), [crumbs, page] = graph(h);
    const body = h.split('<body>')[1].replace(/<script[^]*?<\/script>/g,'');
    const nav = body.match(/<nav class="crumbs"[^>]*>(.*?)<\/nav>/);
    assert.ok(nav,r);
    const trail = [...nav[1].matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(m=>[m[1],decode(m[2])]);
    assert.deepEqual(trail,crumbs.itemListElement.map(c=>[c.item,c.name]),r);
    assert.equal(page.name,decode(body.match(/<h1>(.*?)<\/h1>/)[1]),r);
    assert.equal(trail.at(-1)[1],page.name);
    assert.ok(decode(body.replace(/<[^>]+>/g,'')).includes(page.description),r);
    if (page['@type']==='CollectionPage') {
      assert.deepEqual(page.mainEntity.itemListElement.map(x=>x.url),links(body.match(/<article class="card">.*?<\/article>/g).join('')),r);
    } else assert.equal(page['@type'],body.includes('id="rc"')?'WebApplication':'WebPage',r);
  }
});

test('related links follow the task in the current language, including cross-group next steps',()=>{
  for (const l of LANGS) for (const [from,to] of [['pi-calculator','market-hauling'],['wormhole-mapper','dscan'],['agent-finder','lp-store-calculator'],['gate-camp-checker','route-planner'],['combat-log-analyzer','battle-report']]) {
    const r = rel(from,l), h = read(r);
    const related = links(h.match(/<section class="related">(.*?)<\/section>/)[1]);
    assert.ok(related.length>=2 && related.length<=6,r);
    assert.ok(related.includes(base+rel(to,l)) && !related.includes(base+r),r);
    assert.equal(new Set(related).size,related.length);
  }
});

test('how-to pages lead to the corresponding standalone tools and have a distinct search intent',()=>{
  for (const l of LANGS) for (const [slug,app] of Object.entries({'wormhole-sites':'wormholes.html','pi-calculator':'pi.html','item-appraisal':'appraisal.html','gank-calculator':'gank.html',dscan:'../d/','local-intel':'../d/'})) {
    const h=read(rel(slug,l));
    assert.ok(h.includes('class="cta" href="'+new URL(app,base).href+'"'),slug);
    assert.ok(h.includes(require('../app/i18n')['site.guide'][['ko','en','ru','ja','de','es','fr'].indexOf(l)]),slug);
    assert.equal(graph(h)[1]['@type'],'WebPage');
    assert.ok(!h.match(/<meta name="description" content="([^"]*)"/)[1].includes('…'),slug+' '+l);
  }
});

test('narrow pages wrap long words, stack cards and leave the route instructions usable without scripts',()=>{
  for (const r of files) {
    const h=read(r);
    assert.ok(h.includes('width=device-width') && h.includes('overflow-wrap:anywhere'),r);
    assert.match(h,/@media\(max-width:560px\)[^\n]*\.cards\{grid-template-columns:1fr\}/,r);
    if (h.includes('id="rc"')) {
      assert.ok(h.includes('<noscript><style>.rc form,.rc-try{display:none}</style>'),r);
      assert.ok(h.includes('<p class="rc-msg">'),r);
    }
  }
});

test('instruction titles describe the specific task and direct app links open a matching tool',()=>{
  const instructions = ['item-appraisal','dscan','gank-calculator','local-intel','pi-calculator'];
  const intents = ['How to value a cargo list','How to read a D-scan','How to estimate gank risk','How to check pilots in local','How to compare PI profits'];
  for (const [i,slug] of instructions.entries())
    assert.ok(read(rel(slug,'en')).includes('<h1>EVE Online · '+intents[i]+'</h1>'),slug);
  const destinations = {'wormhole-mapper':'#chain','hauling-report':'#utab-haul','opponent-analysis':'#utab-opi',
    'combat-log-analyzer':'#utab-pvp','battle-report':'#utab-pvp','agent-finder':'#tool-agents',
    'lp-store-calculator':'#utab-lp','reprocessing-calculator':'#utab-re'};
  for (const l of LANGS) for (const [slug,hash] of Object.entries(destinations))
    assert.ok(read(rel(slug,l)).includes('class="cta" href="'+base+hash+'"'),slug);
});

test('English articles keep their chosen social previews independently of the inline illustration', () => {
  for (const slug of require('../tools/feature_pages').PILOTS) {
    const original = fs.readFileSync(path.join(__dirname, '../tools', slug, 'index.html'), 'utf8');
    const preview = h => h.match(/<meta property="og:image" content="([^"]+)"/)[1];
    const image = preview(original);
    assert.ok(fs.existsSync(path.join(__dirname, '..', image.slice(base.length))));
    assert.equal(preview(read(rel(slug, 'en'))), image, slug);
  }
});
