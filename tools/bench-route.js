// Measure gate search only, excluding renderer, live feeds and optional wormholes.
// Run this same script with the same map data before and after a routing change.
'use strict';
const { performance } = require('node:perf_hooks');
const assert = require('node:assert/strict');
const { findRoute } = require('../app/route');
const { mapGraph } = require('../tests/helpers');
const graph = mapGraph();
const results = [];
const samples = 100;
for (const [origin,destination] of [['Jita','Amarr'],['Jita','Dodixie'],['Amarr','Hek'],['Rens','Jita']]) {
  const from = graph.byName(origin), to = graph.byName(destination);
  assert.ok(from>=0 && to>=0);
  for (const safe of [false,true]) {
    const search = () => findRoute(graph,from,to,safe,false);
    const reference = search();
    assert.ok(reference && reference.path[0]===from && reference.path.at(-1)===to);
    for (let i=0; i<10; i++) search();
    const ms = [];
    for (let i=0; i<samples; i++) {
      const start=performance.now();
      const result=search();
      ms.push(performance.now()-start);
      assert.deepEqual(result.path,reference.path);
    }
    ms.sort((a,b)=>a-b);
    results.push({origin,destination,safe,jumps:reference.jumps,
      medianMs:+((ms[samples/2-1]+ms[samples/2])/2).toFixed(3),
      p95Ms:+ms[Math.ceil(samples*0.95)-1].toFixed(3)});
  }
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,
  systems:graph.S.length,samples,results},null,2));
