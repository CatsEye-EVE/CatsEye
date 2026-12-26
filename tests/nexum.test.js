'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const nx = require('../app/nexum'), chain = require('../app/chain'), route = require('../app/route');
const { mapGraph, read } = require('./helpers');
const fixture = require('./nexum-fixture');
const g = mapGraph(), ids = Object.fromEntries(g.S.map(s => [s.id,s.i]));
const wh = require('node:vm').runInNewContext(read('data/wh.js'), {window:{}});
const now = Date.UTC(2026,11,17);
function parse(f) { return nx.parse(JSON.stringify(f), g.S, wh, chain, now); }

test('Nexum backup shape, date, identifier and size validation', () => {
  for (const change of [{version:1},{format:'other'},{connections:[]},{systems:[{}]},
    {exportedAt:'2026-02-31T00:00:00Z'},{systems:Array(501).fill({})}]) {
    assert.throws(() => parse({...fixture(now),...change}));
  }
  const f = fixture(now);
  f.connections[1].id = f.connections[0].id;
  assert.throws(() => parse(f));
  assert.throws(() => nx.parse('{',g.S,wh,chain,now));
});
test('unsafe, unknown and mismatched links cannot participate', () => {
  for (const [fields,why] of [
    [{timeStatus:'eol'},'eol'],[{timeStatus:'expired'},'closed'],[{broken:true},'closed'],
    [{massStatus:'odd'},'unknown'],[{type:'K162'},'type'],[{type:null},'type'],[{size:'tiny'},'unknown'],
    [{massStatus:'critical'},'mass'],[{massStatus:'destabilized'},'mass'],[{massUsed:2e9},'mass'],
    [{sourceId:'missing'},'mapping'],[{timeStatus:'lessThan4h'},'eol'],[{createdAt:null},'unknown'],
    [{connectionType:'gate'},'gate'],[{connectionType:'other'},'unknown'],[{timeStatus:undefined},'unknown'],[{massUsed:-1},'unknown'],[{sourceSignatureId:'missing'},'unknown']
  ]) {
    const f = fixture(now); Object.assign(f.connections[0],fields);
    assert.equal(parse(f).links[0].reason,why,JSON.stringify(fields));
  }
  const f = fixture(now); f.systems[1].name = 'Jita';
  assert.ok(parse(f).links.every(l => l.reason === 'mapping'));
});
test('local selection changes actual Jita to Amarr route only until cutoff, leaving public edges alone', () => {
  const links = parse(fixture(now)).links;
  assert.ok(!JSON.stringify(links).includes('private-test-marker'));
  const a = ids[30000142], b = ids[30002187], base = g.whAdj.map(row => row.slice());
  base[a].push({to:g.thera,hub:'thera'},{to:g.byName('Turnur'),hub:'turnur'});
  const before = JSON.stringify(base);
  function jumps(selected,size=0,at=now) {
    const wa = nx.candidate(base,selected,size,at,ids,chain);
    assert.deepEqual(wa[a].slice(0,2),base[a]);
    return route.findRoute(g,a,b,false,true,null,wa).jumps;
  }
  const ordinary = jumps([]);
  assert.ok(ordinary > 2);
  assert.equal(jumps(links.slice(0,1)),ordinary);
  assert.equal(jumps(links,2),2);
  assert.equal(jumps(links,3),ordinary);
  assert.equal(jumps(links,0,now+14400000),ordinary);
  assert.equal(jumps([]),ordinary);
  assert.equal(JSON.stringify(base),before);
});

test('signature warnings, mass limit, ship size and four-hour lifetime margin', () => {
  const f = fixture(now), e = f.connections[0];
  e.sourceSignatureId = 'scan';
  f.signatures.push({id:'scan',systemId:e.sourceId,sigType:'wormhole',timeStatus:'eol'});
  assert.equal(parse(f).links[0].reason,'eol');
  f.signatures[0].timeStatus = 'fresh';
  e.size = 'small';
  e.lifetimeExpiresAt = new Date(now + 14401000).toISOString();
  const link = parse(f).links[0];
  assert.equal(nx.reason(link,0,now),'');
  assert.equal(nx.reason(link,1,now),'size');
  assert.equal(nx.reason(link,0,now+1000),'closed');
  assert.equal(parse(fixture(now-14400001)).links.some(l=>!nx.reason(l,0,now)),false);
  e.massUsed = 4.5e8;
  assert.equal(parse(f).links[0].reason,'mass');
});

test('the candidate can traverse a public Thera exit without altering the base graph', () => {
  const links = parse(fixture(now)).links, a = g.byName('Jita'), b = g.byName('Amarr');
  const start = g.byName('Rens'), base = g.whAdj.map(row => row.slice());
  base[start].push({to:g.thera,hub:'thera'});
  base[g.thera].push({to:a,hub:'thera'});
  const wa = nx.candidate(base,links,0,now,ids,chain);
  const r = route.findRoute(g,start,b,false,true,null,wa);
  assert.equal(r.jumps,4);
  assert.deepEqual(r.legs.map(l=>l.hub),['thera','chain']);
  assert.equal(base[a].length,0);
});

// What a chain really holds in Nexum: blank mass and time ("nothing noted"), no lifetime
// override (Nexum counts it from createdAt and the type), K162 on the far side, untyped holes.
test('a real export with blank states and automatic lifetimes keeps its typed links usable', () => {
  const f = fixture(now);
  for (const c of f.connections) Object.assign(c, {massStatus:null, timeStatus:null, lifetimeExpiresAt:null, createdAt:new Date(now - 3600000).toISOString()});
  f.connections.push({...f.connections[1], id:'c2', type:'K162'}, {...f.connections[1], id:'c3', type:null});
  const links = parse(f).links;
  assert.deepEqual(links.map(l => l.reason), ['', '', 'type', 'type']);
  // X702 lives 24 h: an hour old, so usable until four hours after the export
  assert.equal(links[0].until, now + 4 * 3600000);
  f.connections[0].createdAt = new Date(now - 21 * 3600000).toISOString();
  assert.equal(parse(f).links[0].reason, 'eol');
  f.connections[0].createdAt = new Date(now - 30 * 3600000).toISOString();
  assert.equal(parse(f).links[0].reason, 'closed');
});

test('a Nexum backup becomes a chain file the Chain tab can show', () => {
  const f = fixture(now);
  for (const c of f.connections) Object.assign(c, {massStatus:null, timeStatus:null, lifetimeExpiresAt:null, createdAt:new Date(now - 3600000).toISOString()});
  f.systems[1].isHome = true; f.systems[1].alias = 'Home hole';
  f.systems.push({id:'s3', eveSystemId:null, name:'Unknown'}, {id:'s4', eveSystemId:30000144, name:'Perimeter'});
  f.connections.push({...f.connections[0], id:'c2', type:'K162', sourceId:'s1', targetId:'s4', massStatus:'critical', sourceSignatureId:'g1'},
    {...f.connections[0], id:'c3', sourceId:'s0', targetId:'s4', connectionType:'gate'},
    {...f.connections[0], id:'c4', sourceId:'s1', targetId:'s3'},
    {...f.connections[0], id:'c5', sourceId:'s0', targetId:'s2', broken:true});
  f.signatures.push({id:'g1', systemId:'s1', sigId:'ABC-123', sigType:'wormhole', name:'', massStatus:'', timeStatus:''});
  const known = id => id === 31001333 || ids[id] != null, life = code => code === 'X702' || code === 'D845' ? 24 : 0;
  const r = nx.toChain(JSON.stringify(f), known, life, now);
  const c = chain.clean(r.chain);
  assert.deepEqual(c.n.map(n => n.s), [30000142, 31001333, 30002187, 30000144]);
  assert.equal(c.n[1].h, 1); assert.equal(c.n[1].k, 'Home hole');
  assert.deepEqual(c.l.map(l => [l.a, l.b, l.w, l.m]), [[30000142,31001333,'X702',0],[31001333,30002187,'D845',0],[31001333,30000144,'K162',2]]);
  assert.equal(c.l[2].sa, 'ABC-123');
  assert.deepEqual(c.g[31001333].map(s => [s.i, s.k]), [['ABC-123','wh']]);
  assert.deepEqual(r.skipped, {systems:1, links:3});
  assert.ok(!JSON.stringify(c).includes('private-test-marker'));
  // a link close to its end comes in marked EOL, one past it stays out
  f.connections[0].createdAt = new Date(now - 22 * 3600000).toISOString();
  f.connections[1].createdAt = new Date(now - 25 * 3600000).toISOString();
  const d = chain.clean(nx.toChain(JSON.stringify(f), known, life, now).chain);
  assert.equal(d.l[0].el, 1); assert.equal(d.l[0].e, now - 2 * 3600000);
  assert.ok(!d.l.some(l => l.w === 'D845'));
  // one link per pair in the chain: a typed hole wins over a K162 between the same two systems
  const k = fixture(now);
  for (const c of k.connections) Object.assign(c, {massStatus:null, timeStatus:null, lifetimeExpiresAt:null, createdAt:new Date(now - 3600000).toISOString()});
  k.connections.splice(1, 0, {...k.connections[1], id:'k0', type:'K162'});
  const e = chain.clean(nx.toChain(JSON.stringify(k), known, life, now).chain);
  assert.deepEqual(e.l.map(l => l.w), ['X702', 'D845']);
  assert.throws(() => nx.toChain('{"format":"other"}', known, life, now));
});

test('an explicit six-hour K162 expiry survives file, room and undo until a new lifetime report', () => {
  const t = Date.now(), H = 3600000, end = t + 6 * H, f = fixture(t);
  f.connections.length = 1;
  Object.assign(f.connections[0], {type:'K162', timeStatus:null, createdAt:new Date(t).toISOString(),
    lifetimeExpiresAt:new Date(end).toISOString()});
  const raw = nx.toChain(JSON.stringify(f), () => true, () => 0, t).chain;
  const c = chain.fromFile(JSON.parse(JSON.stringify({...raw, l:chain.unnamed(raw.l)})));
  const room = chain.clean({v:1, n:[], l:[]});
  chain.mergeChain(room, chain.fromRoom({v:1, ...c}, t));
  const l = room.l[0];
  assert.equal(l.e, 0);
  assert.equal(chain.closesAt(l, 0), end);
  assert.equal(chain.closesAt(l, 4), t + 4 * H);
  const src = read('app/chain.js');
  const setEol = require('node:vm').runInNewContext('(' + src.match(/function setEol\(l, v\) \{[^]*?\n  \}/)[0] + ')', {now:() => t + 5 * H});
  setEol(l, 1);
  assert.equal(chain.closesAt(l, 0), t + 9 * H);
  assert.equal(chain.closesAt(chain.undoInto(room, c).l[0], 0), end);
  [l.a, l.b] = [l.b, l.a];
  l.u = t + 5 * H;
  chain.mergeChain(c, room);
  assert.equal(chain.closesAt(c.l[0], 0), t + 9 * H);
});
