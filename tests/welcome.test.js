const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

const page = read('map.html'), inline = /<script>([^]*?)<\/script>/.exec(page)[1];
function visit(opts = {}, keys = [], desktop = false, blocked = false, tab = {}) {
  const location = { protocol: 'https:', pathname: '/CatsEye/', replace(path) { this.destination = path; }, ...opts };
  const document = { wrote: '', write(s) { this.wrote += s; } };
  const localStorage = { length: keys.length, key: i => keys[i], setItem(k, v) {
    if (blocked) throw new Error('blocked');
    keys.push(k);
    this[k] = v;
  }, getItem(k) { return this[k]; } };
  const sessionStorage = { getItem: k => tab[k] || null };
  vm.runInNewContext(inline, { location, localStorage, sessionStorage, document, window: { wcDesktop: desktop } });
  // leaving for About stops the page there and then, staying never does
  assert.equal(/^<plaintext /.test(document.wrote), !!location.destination);
  return location.destination;
}
test('the choice comes before anything the map asks for, and the policy lets it run', () => {
  assert.ok(page.indexOf(inline) < page.search(/<link|<script [^>]*src=/));
  const hash = require('node:crypto').createHash('sha256').update(inline).digest('base64');
  assert.ok(page.includes("script-src 'self' 'sha256-" + hash + "';"));
  assert.equal(page.match(/<script>/g).length, 1);
});
test('first bare Pages visit opens About exactly once', () => {
  const keys = [];
  assert.equal(visit({}, keys), 'about.html');
  assert.equal(visit({}, keys), undefined);
  assert.equal(visit({ pathname: '/CatsEye/index.html' }), 'about.html');
  assert.match(read('app/about.js'), /setItem\('wcmap:welcome'/);
});
test('existing users, direct links, login, desktop and blocked storage stay on the map', () => {
  for (const opts of [{ pathname: '/CatsEye/map.html' }, { protocol: 'file:' }, { hash: '#rp=123' }, { search: '?code=123' }])
    assert.equal(visit(opts), undefined);
  assert.equal(visit({}, ['wcmap:lang']), undefined);
  assert.equal(visit({}, [], true), undefined);
  assert.equal(visit({}, [], false, true), undefined);
});

test('a login that began on the D-scan page goes on to it, any other stays', () => {
  const search = '?code=c0de&state=ab_C-1', at = to => ({ 'wcmap:ssoPending': JSON.stringify({ 'ab_C-1': { v: 'v', to } }) });
  assert.equal(visit({ search }, [], false, false, at('d')), '/d/' + search);
  assert.equal(visit({ search: '?error=access_denied&state=ab_C-1' }, [], false, false, at('d')), '/d/?error=access_denied&state=ab_C-1', 'a cancelled one too');
  assert.equal(visit({ search }, [], false, false, at(undefined)), undefined);
  assert.equal(visit({ search }, [], false, false, at('//example.com')), undefined, 'one place only');
  assert.equal(visit({ search: '?code=c0de&state=other' }, [], false, false, at('d')), undefined);
  assert.equal(visit({ search }, [], true, false, at('d')), undefined, 'the desktop app has its own login');
});

test('all seven start guides follow language changes without overwriting map choices',()=>{
  const {T,LANGS}=require('../app/about');
  const html=read('about.html');
  // each line opens the tool itself (an address the map page knows) and has its part of the guide beside it
  const rows=Array.from(html.matchAll(/<p><a href="\.\/(#[^"]+)" data-t="(start\w+)">[^<]+<\/a><a class="g" href="guide\.html#(\w+)" data-guide="\3" data-t="guide">/g));
  assert.deepEqual(rows.map(m=>m[1]),['#route=30000142-30002187','#utab-haul','#tool-jump','#utab-dscan','#utab-opi']);
  const ids=new Set(Array.from(read('app/guide-en.js').matchAll(/\{ id: '(\w+)'/g),m=>m[1]));
  for(const m of rows)assert.ok(ids.has(m[3]),m[3]);
  const map=read('app/map.js'), known=[/\^#tool-\(([^)]+)\)/,/\^#utab-\(([^)]+)\)/].map(r=>r.exec(map)[1].split('|'));
  for(const m of rows){const h=/^#(tool|utab)-(\w+)$/.exec(m[1]);if(h)assert.ok(known[h[1]==='tool'?0:1].includes(h[2]),m[1]);}
  const links=rows.map(m=>[m[0],m[3],m[2]]);
  assert.ok(html.indexOf('href="./" data-t="open"') < html.indexOf('data-t="startH"'));
  const saved={'wcmap:mode':'"sec"','wcmap:ends2':'[11,22]','wcmap:hideUi':'["layer:camp"]','wcmap:lang':'"ko"'};
  const initial={...saved};
  const sel={appendChild(){},addEventListener(_,fn){this.change=fn;}};
  const nodes=links.map(([,guide,key])=>({getAttribute:k=>k==='data-guide'?guide:key}));   // one node stands for the pair
  const document={documentElement:{},getElementById:id=>id==='aLang'?sel:null,
    createElement:()=>({}),querySelectorAll:q=>['[data-t]','a[data-guide]'].includes(q)?nodes:[]};
  vm.runInNewContext(read('app/about.js'),{window:{},document,location:{search:''},
    localStorage:{setItem:(k,v)=>{saved[k]=v;},getItem:k=>saved[k]}});
  assert.equal(sel.value,'ko');
  assert.equal(LANGS.length,7);
  for(const lang of LANGS){
    sel.value=lang;sel.change();
    assert.ok(T[lang].startH);
    nodes.forEach((n,i)=>{
      assert.ok(n.textContent);
      assert.equal(n.textContent,T[lang][links[i][2]]);
      assert.equal(n.href,'guide.html?lang='+lang+'#'+links[i][1]);
    });
    assert.deepEqual(saved,{...initial,'wcmap:welcome':'1','wcmap:lang':JSON.stringify(lang)});
  }
});
