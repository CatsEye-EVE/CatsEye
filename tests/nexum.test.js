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
    [{massStatus:null},'unknown'],[{type:'K162'},'unknown'],[{size:'tiny'},'unknown'],
    [{massStatus:'critical'},'mass'],[{massStatus:'destabilized'},'mass'],[{massUsed:2e9},'mass'],
    [{sourceId:'missing'},'mapping'],[{timeStatus:'lessThan4h'},'eol'],[{lifetimeExpiresAt:null},'unknown'],
    [{connectionType:'gate'},'unknown'],[{massUsed:-1},'unknown'],[{sourceSignatureId:'missing'},'unknown']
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
