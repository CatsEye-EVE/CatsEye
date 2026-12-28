// "My assets" said "needs access" for a character that had just given it. app/sso.js must take the scopes on file
// over an older token in memory (a login in another tab), and a refresh that was already running must not overwrite
// that login. app/assets.js must not call an ESI 403 "needs access" for a character whose token has the scope.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers.js');

const CLIENT_ID = /CLIENT_ID = '([0-9a-f]+)'/.exec(read('app/sso.js'))[1];
const ASSETS = 'esi-assets.read_assets.v1', WALLET = 'esi-wallet.read_character_wallet.v1';
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (id, scp, n) => b64url({ alg: 'none' }) + '.' + b64url({
  aud: [CLIENT_ID, 'EVE Online'], iss: 'https://login.eveonline.com', sub: 'CHARACTER:EVE:' + id, name: 'Pilot ' + id,
  scp, exp: Math.floor(Date.now() / 1000) + 1200, n
}) + '.sig';
function fakeResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, headers: { get: () => null },
    json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) };
}
// app/sso.js with character 5 on file; the token endpoint answers each refresh token with the scopes in grants[rt]
function loadSso(grants, opt) {
  opt = opt || {};
  const store = new Map([['wcmap:sso', JSON.stringify({ cur: 5, chars: [{ id: 5, name: 'Pilot 5', rt: 'old', scp: [ASSETS] }], extra: [] })]]);
  const calls = { tokens: [], esi: [] };
  const fetch = (url, o) => {
    if (url.startsWith('https://login.eveonline.com/')) {
      const rt = decodeURIComponent(/refresh_token=([^&]*)/.exec(o.body)[1]);
      calls.tokens.push(rt);
      const answer = () => fakeResponse(200, { access_token: jwt(5, grants[rt], calls.tokens.length), refresh_token: rt, expires_in: 1199 });
      return opt.slow && rt === 'old' ? new Promise((ok) => { opt.slow(); ok(answer()); }) : Promise.resolve(answer());
    }
    calls.esi.push(o.headers.Authorization);
    return Promise.resolve(fakeResponse(200, []));
  };
  const ctx = {
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    addEventListener() {}, location: { href: 'https://catseye-eve.github.io/CatsEye/' },
    crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, URL, URLSearchParams, setTimeout, clearTimeout, Promise, JSON, fetch
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/sso.js'), ctx);
  // another tab logs character 5 in again with asset and wallet access
  const otherTab = () => store.set('wcmap:sso', JSON.stringify({ cur: 5, chars: [{ id: 5, name: 'Pilot 5', rt: 'new', scp: [ASSETS, WALLET] }], extra: [ASSETS, WALLET] }));
  return { ctx, S: ctx.WCSSO, calls, otherTab, stored: () => JSON.parse(store.get('wcmap:sso')).chars[0] };
}

test('a login in another tab counts at once, and the older token in memory is replaced on its next use', async () => {
  const t = loadSso({ old: [ASSETS], new: [ASSETS, WALLET] });
  await t.S.esi('/characters/5/assets/');
  assert.strictEqual(t.S.has(WALLET, 5), false);
  t.otherTab();
  assert.strictEqual(t.S.has(WALLET, 5), true);
  await t.S.esi('/characters/5/wallet/');
  assert.deepStrictEqual(t.calls.tokens, ['old', 'new']);
  assert.notStrictEqual(t.calls.esi[0], t.calls.esi[1]);
  // and once renewed, the token is kept (no new refresh on every read)
  await t.S.esi('/characters/5/wallet/transactions/');
  assert.strictEqual(t.calls.tokens.length, 2);
});

test('a refresh that was running when the other tab logged in does not overwrite that login', async () => {
  let t;
  t = loadSso({ old: [ASSETS], new: [ASSETS, WALLET] }, { slow: () => t.otherTab() });
  await t.S.esi('/characters/5/assets/');
  assert.deepStrictEqual(t.calls.tokens, ['old', 'new']);
  assert.strictEqual(t.stored().rt, 'new');
  assert.deepStrictEqual(Array.from(t.stored().scp), [ASSETS, WALLET]);
  assert.strictEqual(t.S.has(WALLET, 5), true);
});

// app/assets.js with one character whose token has every scope, and ESI answering 403 for its assets and wallet
function loadAssets() {
  const A = {
    chars: () => [{ id: 7, name: 'Hauler', bad: false }],
    has: () => true,
    renew: () => Promise.resolve('t'),
    esi: (path) => {
      if (/orders/.test(path)) return Promise.resolve({ body: [] });
      return Promise.reject(Object.assign(new Error('ESI 403'), { status: 403, detail: 'Forbidden for this character' }));
    }
  };
  const ctx = {
    setTimeout: (f) => { setImmediate(f); return 0; }, clearTimeout() {}, setInterval() { return 0; },
    Promise, JSON, Date, Math, localStorage: { getItem: () => null, setItem() {} },
    WCNet: { fetch: () => Promise.reject(new Error('offline')) }, module: { exports: {} }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/assets.js'), ctx);
  const W = ctx.module.exports;
  W.init({ sso: () => A, stations: () => Promise.resolve(() => null) });
  return W;
}

test('an ESI 403 for a character that has the scope is a read error with ESI\'s words, not "needs access"', async () => {
  const W = loadAssets();
  const sum = await W.load(true);
  assert.strictEqual(sum.chars[0].state, 'err');
  assert.match(sum.chars[0].why, /^ESI 403: Forbidden for this character/);
  const w = await W.wallet(true);
  assert.strictEqual(w.chars[0].state, 'err');
  assert.match(w.chars[0].why, /^ESI 403/);
});

test('a character whose token lacks the scope still asks for it', async () => {
  const W = loadAssets();
  const A = { chars: () => [{ id: 7, name: 'Hauler', bad: false }], has: () => false, esi: () => Promise.reject(new Error('no read')) };
  W.init({ sso: () => A, stations: () => Promise.resolve(() => null) });
  const sum = await W.load(true);
  assert.strictEqual(sum.chars[0].state, 'scope');
});

// app/sso.js as the desktop app (wcDesktop.login) or the web page, where the EVE login page hands back character `got`
function loadLogin(got, opt) {
  opt = opt || {};
  const store = new Map([['wcmap:sso', JSON.stringify({ cur: 5, chars: [{ id: 5, name: 'Main 5', rt: 'old', scp: [] }], extra: [] })]]);
  const seen = { desk: [], assigned: [] };
  const fetch = () => Promise.resolve(fakeResponse(200, { access_token: jwt(got(), [ASSETS, WALLET], 1), refresh_token: 'r', expires_in: 1199 }));
  const ctx = {
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    sessionStorage: { getItem: () => null, removeItem() {} },
    addEventListener() {}, history: { state: null, replaceState() {} },
    location: { href: 'https://catseye-eve.github.io/CatsEye/', search: '', pathname: '/CatsEye/', hash: '#mkt', assign: (u) => seen.assigned.push(u) },
    crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, URL, URLSearchParams, setTimeout, clearTimeout, Promise, JSON, fetch
  };
  if (opt.desktop) {
    ctx.wcDesktop = { credentials: ctx.localStorage, login: (url, o) => { seen.desk.push(o); const st = new URL(url).searchParams.get('state'); return Promise.resolve('https://catseye-eve.github.io/CatsEye/?code=c&state=' + st); } };
  }
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/sso.js'), ctx);
  return { S: ctx.WCSSO, ctx, seen };
}

test('desktop: the wrong character coming back is noted, and the next try starts signed out', async () => {
  let who = 9;
  const t = loadLogin(() => who, { desktop: true });
  await t.S.login([ASSETS], false, 5);
  const L = t.S.lastLogin();
  assert.strictEqual(L.want, 5);
  assert.strictEqual(L.got, 9);
  assert.strictEqual(L.wantName, 'Main 5');
  assert.strictEqual(L.gotName, 'Pilot 9');
  assert.strictEqual(t.seen.desk[0].fresh, false);
  who = 5;
  await t.S.login([ASSETS], false, 5);
  assert.strictEqual(t.seen.desk[1].fresh, true);
  assert.strictEqual(t.S.lastLogin().got, 5);
  assert.strictEqual(t.S.has(WALLET, 5), true);
  // a plain login (no character meant) neither checks nor starts signed out
  await t.S.login([]);
  assert.strictEqual(t.seen.desk[2].fresh, false);
});

test('web: the character a login was for survives the trip to the EVE login page', async () => {
  const t = loadLogin(() => 9);
  t.S.login([ASSETS], false, 5).catch(() => {});
  await new Promise((ok) => setTimeout(ok, 50));
  const state = new URL(t.seen.assigned[0]).searchParams.get('state');
  t.ctx.location.search = '?code=c&state=' + state;
  t.ctx.location.href = 'https://catseye-eve.github.io/CatsEye/?code=c&state=' + state;
  await t.S.resume();
  const L = t.S.lastLogin();
  assert.strictEqual(L.want, 5);
  assert.strictEqual(L.got, 9);
});

test('a 403 is read once more with a brand-new token before it counts', async () => {
  let n = 0, renewed = 0;
  const A = {
    chars: () => [{ id: 7, name: 'Hauler', bad: false }], has: () => true,
    renew: () => { renewed++; return Promise.resolve('t'); },
    esi: (path) => {
      if (/orders/.test(path)) return Promise.resolve({ body: [] });
      if (n++ === 0) return Promise.reject(Object.assign(new Error('ESI 403'), { status: 403 }));
      return Promise.resolve({ body: [], expires: 1e13, pages: 1 });
    }
  };
  const W = loadAssets();
  W.init({ sso: () => A, stations: () => Promise.resolve(() => null) });
  const sum = await W.load(true);
  assert.strictEqual(renewed, 1);
  assert.strictEqual(sum.chars[0].state, 'ok');
});

test('desktop app: a fresh login clears the EVE sign-in of the login window first', () => {
  const main = read('desktop-map/main.js'), pre = read('desktop-map/preload.js');
  assert.match(main, /ipcMain\.handle\('sso:login', async \(e, url, fresh\)/);
  assert.match(main, /if \(fresh === true\) \{ try \{ await ses\.clearStorageData\(\)/);
  assert.match(pre, /invoke\('sso:login', url, !!\(opt && opt\.fresh\)\)/);
});

test('adding a pilot never requests another pilot’s extra grants', async () => {
  const {ctx, S} = loadLogin(() => 5, {desktop: true});
  const asked = [];
  ctx.wcDesktop.login = async url => { asked.push(new URL(url).searchParams.get('scope').split(' ')); };
  ctx.localStorage.setItem('wcmap:sso', JSON.stringify({cur: 5, chars: [{id: 5, scp: [WALLET]}], extra: [WALLET]}));
  await S.login();
  await S.login([ASSETS], false, 5);
  assert.ok(!asked[0].includes(WALLET));
  assert.ok(asked[1].includes(ASSETS) && asked[1].includes(WALLET));
});

test('sign out all clears pending and room logins without deleting routes, even offline', async () => {
  const {ctx, S} = loadLogin(() => 5, {desktop: true});
  const ls = ctx.localStorage;
  ls.setItem('wcmap:ssoRoom', JSON.stringify({cur: 5, chars: [{id: 5, rt: 'room'}]}));
  ls.setItem('wcmap:ssoPending', '{}');
  ls.setItem('wcmap:ssoLast', '{}');
  ls.setItem('wcmap:routes', '[1]');
  let resolve;
  ctx.fetch = url => url.endsWith('/revoke') ? Promise.reject(Error('offline')) : new Promise(r => { resolve = r; });
  const refresh = S.pass.token();
  S.logoutAll();
  resolve(fakeResponse(200, {access_token: jwt(5, [], 1), refresh_token: 'new'}));
  await assert.rejects(refresh, /login/);
  assert.equal(S.pass.current(), null);
  assert.equal(S.current(), null);
  assert.equal(S.chars().length, 0);
  assert.equal(ls.getItem('wcmap:ssoPending'), null);
  assert.equal(ls.getItem('wcmap:ssoLast'), null);
  assert.equal(ls.getItem('wcmap:routes'), '[1]');
});

test('a new login omits killmails and orders, then requests only the selected feature', async () => {
  const {ctx, S} = loadLogin(() => 5, {desktop: true});
  const requests = [];
  const kills = 'esi-killmails.read_killmails.v1', orders = 'esi-markets.read_character_orders.v1';
  ctx.wcDesktop.login = async url => { requests.push(new URL(url).searchParams.get('scope').split(' ')); };
  await S.login();
  await S.login([kills], false, 5);
  await S.login([orders], false, 5);
  assert.deepEqual(requests, [['publicData'],[kills],[orders]]);
});

test('feature grants are explicit and scoped to the selected pilot', async () => {
  const {ctx, S} = loadLogin(() => 5, {desktop:true});
  const requests = [];
  ctx.wcDesktop.login = async url => { requests.push(new URL(url).searchParams.get('scope').split(' ')); };
  const loc = 'esi-location.read_location.v1', online = 'esi-location.read_online.v1';
  const ship = 'esi-location.read_ship_type.v1', wp = 'esi-ui.write_waypoint.v1';
  ctx.localStorage.setItem('wcmap:sso',JSON.stringify({cur:5,chars:[{id:5,scp:[loc,online,wp]},{id:7,scp:[loc]}]}));
  assert.ok(S.enabled('loc',5) && S.enabled('wp',5));
  assert.ok(!S.enabled('loc',7) && !S.enabled('wp',7) && !S.enabled('constructor',5));
  await S.login(S.featureScopes(['loc','ship','loc','constructor','unknown']));
  await S.login(S.featureScopes(['ship']),false,7);
  await S.login(S.featureScopes(['ship']),false,5);
  assert.deepEqual(requests[0],[loc,online,ship]);
  assert.deepEqual(requests[1],[loc,ship]);
  assert.deepEqual(requests[2],[loc,online,wp,ship]);
});

test('expired login state is rejected before exchanging a code', async () => {
  const {ctx,S} = loadLogin(() => 5);
  ctx.localStorage.setItem('wcmap:ssoPending',JSON.stringify({expired:{v:'verifier',t:Date.now()-3600000}}));
  ctx.location.search = '?code=c&state=expired';
  ctx.location.href += ctx.location.search;
  await assert.rejects(S.resume(),/state/);
  assert.equal(ctx.localStorage.getItem('wcmap:ssoPending'),'{}');
});

function tabStore() {
  const data = new Map();
  return {getItem:k=>data.get(k) || null, setItem:(k,v)=>data.set(k,String(v)), removeItem:k=>data.delete(k)};
}
function tabLogin(localStorage, sessionStorage, search='', scopes=['publicData']) {
  const events = {};
  const ctx = {localStorage,sessionStorage,addEventListener:(k,f)=>{events[k]=f;},history:{replaceState(){}},
    location:{search, href:'https://catseye-eve.github.io/CatsEye/'+search, pathname:'/CatsEye/', hash:'', assign:u=>{ctx.redirect=u;}},
    crypto:globalThis.crypto, TextEncoder,TextDecoder,atob,btoa,URL,URLSearchParams,Promise,JSON,
    setTimeout:(fn,ms)=>ms===15000?0:setTimeout(fn,ms),clearTimeout,
    fetch:async()=>fakeResponse(200,{access_token:jwt(5,scopes,1),refresh_token:'tab-secret'})};
  ctx.window=ctx;
  vm.runInNewContext(read('app/sso.js'),ctx);
  return {S:ctx.WCSSO,ctx,events};
}

test('new web redirects and refresh tokens stay in one tab, including reload and room pass', async () => {
  const local=tabStore(), tab=tabStore(), key='wcmap:sso';
  const start=tabLogin(local,tab);
  assert.equal(start.S.sessionOnly(),true);
  start.S.login();
  for(let i=0;i<50 && !start.ctx.redirect;i++) await new Promise(r=>setTimeout(r,5));
  const state=new URL(start.ctx.redirect).searchParams.get('state');
  assert.equal(local.getItem(key+'Pending'),null);
  const query='?code=fake&state='+state;
  await assert.rejects(tabLogin(local,tabStore(),query).S.resume(),/state/);
  const back=tabLogin(local,tab,query);
  await back.S.resume();
  assert.equal(tabLogin(local,tab).S.current().id,5);
  assert.equal(tabLogin(local,tabStore()).S.current(),null);
  assert.equal(local.getItem(key),null);
  assert.equal(JSON.parse(tab.getItem(key)).chars[0].rt,'tab-secret');
  tab.setItem(key+'Pending',JSON.stringify({p:{v:'test',t:Date.now(),pass:1}}));
  await tabLogin(local,tab,'?code=fake&state=p').S.resume();
  assert.equal(back.S.pass.current().id,5);
  assert.equal(local.getItem(key+'Room'),null);
  const suspended=tabStore();
  suspended.setItem(key,tab.getItem(key));
  tabLogin(local,tabStore()).S.logoutAll();
  back.events.storage({key:key+'End',storageArea:local});
  assert.equal(back.S.current(),null);
  assert.equal(back.S.pass.current(),null);
  assert.equal(tabLogin(local,suspended).S.current(),null);
});

test('upgrade preserves existing pilots until logout and blocked tab storage never persists login', async () => {
  const local=tabStore(),tab=tabStore();
  local.setItem('wcmap:sso',JSON.stringify({cur:5,chars:[{id:5,name:'Old',scp:[WALLET]}]}));
  const {S}=tabLogin(local,tab);
  assert.equal(S.sessionOnly(),false);
  assert.ok(S.has(WALLET,5));
  S.logoutAll();
  assert.equal(S.sessionOnly(),true);
  assert.equal(local.getItem('wcmap:sso'),null);
  tab.setItem=()=>{throw Error('blocked');};
  await assert.rejects(S.login(), /storage/);
  assert.equal(local.getItem('wcmap:ssoPending'),null);
});

test('a room pass never forwards an access token for private scopes or another pilot',async()=>{
  for(const [id,scopes] of [[5,[WALLET]],[6,['publicData']]]) {
    const tab=tabStore();
    tab.setItem('wcmap:ssoRoom',JSON.stringify({cur:id,chars:[{id,rt:'original'}]}));
    const {S}=tabLogin(tabStore(),tab,'',scopes);
    await assert.rejects(S.pass.token(),/token/);
    assert.equal(JSON.parse(tab.getItem('wcmap:ssoRoom')).chars[0].rt,'original');
  }
});

// EVE as it seems to behave (2026-12-26): a revoke ends every login the character has with the app, not only the one named
for(const [what,pass,got] of [['the owner\'s list',3,'mine'],['the sync',4,'who']]) test('the login for '+what+' leaves the character\'s own login and the wallet key alone',async()=>{
  const tab=tabStore(), owner=tabLogin(tabStore(),tabStore()).S.PLAN.to.id, live=new Set(['own-login']), revoked=[];
  tab.setItem('wcmap:sso',JSON.stringify({cur:owner,chars:[{id:owner,name:'Owner',rt:'own-login',scp:[ASSETS]}],extra:[]}));
  tab.setItem('wcmap:ssoPending',JSON.stringify({p:{v:'test',t:Date.now(),pass}}));
  const {S,ctx}=tabLogin(tabStore(),tab,'?code=fake&state=p');
  ctx.fetch=async(url,o)=>{
    const form=new URLSearchParams(o.body);
    if(url.endsWith('/revoke')) { revoked.push(form.get('token')); live.clear(); return fakeResponse(200,{}); }
    if(form.get('grant_type')==='authorization_code') { live.add('list-login'); return fakeResponse(200,{access_token:jwt(owner,['publicData','esi-ui.write_waypoint.v1'],1),refresh_token:'list-login'}); }
    const rt=form.get('refresh_token');
    return live.has(rt) ? fakeResponse(200,{access_token:jwt(owner,[ASSETS],2),refresh_token:rt}) : fakeResponse(400,{error:'invalid_grant'});
  };
  const back=await S.resume();
  assert.ok(back[got]);
  await S.renew(owner);
  assert.equal(S.current().bad,false);
  assert.deepEqual(revoked,[]);
  // the login for the list is kept nowhere
  const kept=tab.getItem('wcmap:sso')+tab.getItem('wcmap:ssoRoom')+tab.getItem('wcmap:ssoPending');
  assert.ok(!kept.includes('list-login'));
  assert.equal(JSON.parse(tab.getItem('wcmap:sso')).chars[0].rt,'own-login');
});

test('restoring a suspended page drops old access and pending reads after logout elsewhere', async()=>{
  const local=tabStore(),tab=tabStore();
  const key='wcmap:sso';
  tab.setItem(key,JSON.stringify({cur:5,chars:[{id:5,name:'Test',rt:'old',scp:[WALLET]}]}));
  const {S,ctx,events}=tabLogin(local,tab,'',[WALLET]);
  await S.renew(5);
  let finish;
  ctx.fetch=async()=>new Promise(resolve=>{finish=resolve;});
  const read=S.esi('/characters/5/wallet/',{char:5});
  await new Promise(resolve=>setImmediate(resolve));
  tabLogin(local,tabStore()).S.logoutAll();
  events.pageshow({persisted:true});
  finish(fakeResponse(200,{value:1}));
  await assert.rejects(read,/login/);
  assert.equal(S.current(),null);
  assert.ok(!S.has(WALLET,5));
  await assert.rejects(S.esi('/characters/5/wallet/',{char:5}),/login/);
  // A storage event queued before pageshow must not erase a new login.
  tab.setItem(key,JSON.stringify({cur:7,chars:[{id:7,name:'New'}]}));
  events.storage({key:key+'End',newValue:local.getItem(key+'End')});
  assert.equal(S.current().id,7);
});

const dayMs=86400000;
function idleTab(local=tabStore(),tab=tabStore(),now=Date.now()){
  const x=tabLogin(local,tab);
  const timers=new Map();
  let seq=0;
  x.ctx.Date=class extends Date { static now(){return now;} };
  x.ctx.setTimeout=(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;};
  x.ctx.clearTimeout=id=>timers.delete(id);
  return {...x,local,tab,advance:ms=>{now+=ms;},timers,
    active:()=>JSON.parse(local.getItem('wcmap:ssoIdle')||'null')};
}

test('idle expiry is opt-in, survives reload and leaves routes and webhooks alone offline',async()=>{
  const local=tabStore(), tab=tabStore(), now=Date.now();
  const pilot=JSON.stringify({cur:5,chars:[{id:5,name:'Old',rt:'fixture'}]});
  for(const key of ['sso','ssoRoom']) local.setItem('wcmap:'+key,pilot);
  local.setItem('wcmap:routes','[1]');
  local.setItem('wcmap:dcHook','fixture');
  const first=idleTab(local,tab,now);
  first.S.idle.start();
  assert.equal(first.S.idle.days(),0);
  assert.equal(first.timers.size,0);
  assert.equal(first.S.idle.set(1),false);
  assert.equal(first.S.idle.set(30),true);
  const next=idleTab(local,tab,now+30*dayMs);
  const calls=[];
  next.ctx.fetch=async url=>{calls.push(url);throw Error('offline');};
  next.S.idle.start();
  assert.equal(next.S.current(),null);
  assert.equal(next.S.pass.current(),null);
  assert.ok(next.S.sessionOnly());
  assert.equal(local.getItem('wcmap:sso'),null);
  assert.equal(local.getItem('wcmap:ssoRoom'),null);
  assert.equal(local.getItem('wcmap:routes'),'[1]');
  assert.equal(local.getItem('wcmap:dcHook'),'fixture');
  assert.equal(next.active().days,30);
  assert.equal(next.active().at,0);
  await assert.rejects(next.S.esi('/private',{char:5}),/login/);
  assert.equal(calls.length,2);
  assert.ok(calls.every(url=>url.endsWith('/revoke')));
});

test('refresh and synthetic events do not reset inactivity, trusted input does',async()=>{
  const x=idleTab();
  x.tab.setItem('wcmap:sso',JSON.stringify({cur:5,chars:[{id:5,rt:'fixture'}]}));
  x.S.idle.start(); x.S.idle.set(60);
  const before=x.active().at;
  x.advance(59*dayMs);
  await x.S.renew(5);
  x.events.keydown({isTrusted:false});
  assert.equal(x.active().at,before);
  x.events.pointerdown({isTrusted:true});
  assert.equal(x.active().at,before+59*dayMs);
  x.advance(dayMs);
  assert.equal(x.S.current().id,5);
  assert.ok([...x.timers.values()].every(t=>t.ms<=dayMs));
  assert.equal(x.S.idle.set(0),true);
  x.advance(100*dayMs);
  assert.equal(x.S.current().id,5);
  assert.equal(x.active(),null);
  assert.equal(x.timers.size,0);
});

test('a suspended tab respects more recent activity elsewhere, then expires before first input',()=>{
  const x=idleTab();
  x.tab.setItem('wcmap:sso',JSON.stringify({cur:5,chars:[{id:5}]}));
  x.S.idle.start(); x.S.idle.set(90);
  const other=idleTab(x.local,tabStore(),x.active().at+80*dayMs);
  other.S.idle.start();
  other.events.wheel({isTrusted:true});
  x.advance(91*dayMs);
  x.events.focus();
  assert.equal(x.S.current().id,5);
  x.advance(80*dayMs);
  x.events.pointerdown({isTrusted:true});
  assert.equal(x.S.current(),null);
});

test('a late token reply cannot revive an expired pilot or room pass',async()=>{
  for (const room of [false,true]) {
    const x=idleTab();
    const key=room?'wcmap:ssoRoom':'wcmap:sso';
    x.tab.setItem(key,JSON.stringify({cur:5,chars:[{id:5,rt:'fixture'}]}));
    x.S.idle.start(); x.S.idle.set(30);
    let ready;
    x.ctx.fetch=url=>url.endsWith('/revoke') ? Promise.resolve(fakeResponse(200,{})) :
      new Promise(resolve=>{ready=resolve;});
    const pending=room?x.S.pass.token():x.S.renew(5);
    x.advance(31*dayMs);
    ready(fakeResponse(200,{access_token:jwt(5,['publicData'],1),refresh_token:'too-late'}));
    await assert.rejects(pending,/login/);
    assert.equal(x.tab.getItem(key),null);
  }
});

test('blocked inactivity storage reports failure and keeps the previous choice',()=>{
  const x=idleTab();
  x.S.idle.start(); x.S.idle.set(30);
  x.local.setItem=()=>{throw Error('quota');};
  assert.equal(x.S.idle.set(60),false);
  assert.equal(x.S.idle.days(),30);
});

test('restored pages check a changed policy before notifying any pilot observers',()=>{
  const x=idleTab();
  x.tab.setItem('wcmap:sso',JSON.stringify({cur:5,chars:[{id:5,name:'Pilot'}]}));
  x.S.idle.start();
  const seen=[];
  x.S.on(()=>seen.push(x.S.current()?.id || 0));
  x.local.setItem('wcmap:ssoIdle',JSON.stringify({days:30,at:Date.now()-31*dayMs}));
  x.events.pageshow({persisted:true});
  assert.ok(seen.length>0);
  assert.ok(seen.every(id=>id===0));
});

test('a stalled token body releases the poll and late rotation respects the current login', async () => {
  for (const other of [false, true]) {
    const t = loadSso({ old: [ASSETS], new: [ASSETS, WALLET] });
    const timers = new Set(), fetch = t.ctx.fetch;
    t.ctx.setTimeout = f => { timers.add(f); return f; };
    t.ctx.clearTimeout = f => timers.delete(f);
    let finish;
    t.ctx.fetch = async () => ({ ok: true, json: () => new Promise(ok => { finish = ok; }) });
    const waiting = t.S.renew(5);
    await new Promise(setImmediate);
    assert.equal(timers.size, 1);
    [...timers][0]();
    await assert.rejects(waiting, /timeout/);
    t.ctx.fetch = fetch;
    if (other) {
      t.otherTab();
      await t.S.renew(5);
      assert.deepStrictEqual(t.calls.tokens, ['new']);
    }
    finish({ access_token: jwt(5, [ASSETS], 1), refresh_token: 'rotated' });
    await new Promise(setImmediate);
    assert.equal(t.stored().rt, other ? 'new' : 'rotated');
  }
});
