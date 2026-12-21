const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');

function visit(opts = {}, keys = [], desktop = false, blocked = false) {
  const location = { protocol: 'https:', pathname: '/CatsEye/', replace(path) { this.destination = path; }, ...opts };
  const localStorage = { length: keys.length, key: i => keys[i], setItem(k, v) {
    if (blocked) throw new Error('blocked');
    keys.push(k);
    this[k] = v;
  }, getItem(k) { return this[k]; } };
  vm.runInNewContext(read('app/map.js').split('  var TX =')[0] + '}());', { location, localStorage, window: { wcDesktop: desktop } });
  return location.destination;
}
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

test('all seven start guides follow language changes without overwriting map choices',()=>{
  const {T,LANGS}=require('../app/about');
  const html=read('about.html');
  const links=Array.from(html.matchAll(/href="guide.html#(\w+)" data-guide="\1" data-t="(start\w+)"/g));
  assert.deepEqual(links.map(m=>m[1]),['route','camps','jump']);
  assert.ok(html.indexOf('href="./" data-t="open"') < html.indexOf('data-t="startH"'));
  const saved={'wcmap:mode':'"sec"','wcmap:ends2':'[11,22]','wcmap:hideUi':'["layer:camp"]','wcmap:lang':'"ko"'};
  const initial={...saved};
  const sel={appendChild(){},addEventListener(_,fn){this.change=fn;}};
  const nodes=links.map(([,guide,key])=>({getAttribute:k=>k==='data-guide'?guide:key}));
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
