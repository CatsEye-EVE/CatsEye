// desktop-map/killers.js: the killer counts are kept next to the day files and used again while the day files, the
// systems and the Lancer types are the same, so a refresh or a start on the same day does not read 90 days again.
// Also: the desktop app keeps only the Chromium languages the page has, so the portable exe unpacks less at start.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const K = require('../desktop-map/killers.js');
const { read } = require('./helpers');

const DAY = 86400000;
const BZIP2 = path.join(__dirname, '..', 'app', 'bzip2.js');
const SYSTEMS = { 30000001: [20000001, 10000001], 30000002: [20000001, 10000001], 30000142: [20000020, 10000002] };

function dayIso(back) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - back * DAY).toISOString().slice(0, 10);
}
// a few days of killmails in the compact form fetchDay keeps
function writeDay(dir, back, rows) {
  fs.writeFileSync(path.join(dir, `km-${dayIso(back)}.json.gz`), zlib.gzipSync(JSON.stringify(rows)));
}
function sample(dir) {
  writeDay(dir, 1, [
    [1, 'x', 30000001, [5, 50, 500, 600], [[1, 10, 100, 600], [2, 10, 100, 77]]],
    [2, 'x', 30000142, [6, 60, 0, 60244], [[1, 10, 100, 600], [3, 30, 300, 600]]]
  ]);
  writeDay(dir, 3, [[3, 'x', 30000002, [7, 70, 700, 600], [[4, 40, 400, 600]]]]);
  writeDay(dir, 20, [[4, 'x', 30000001, [8, 80, 800, 77], [[2, 10, 100, 600], [9, 90, 900, 600]]]]);
}
const opts = (dir, extra) => Object.assign({ dir, days: 90, systems: SYSTEMS, lancers: [77], bzip2: BZIP2, headers: {},
  fetch: async () => ({ status: 404, ok: false }) }, extra || {});
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-km-'));
// counts how often day files are read
function countReads(fn) {
  const real = fs.readFileSync;
  let n = 0;
  fs.readFileSync = function (f) { if (/km-\d{4}-\d{2}-\d{2}\.json\.gz$/.test(String(f))) n++; return real.apply(fs, arguments); };
  return Promise.resolve().then(fn).then((r) => ({ r, n }), (e) => { throw e; }).finally(() => { fs.readFileSync = real; });
}

test('killers: the same day files give the kept counts without reading them again', async () => {
  const dir = tmp();
  sample(dir);
  const first = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(first.n, 3);
  assert.ok(fs.existsSync(path.join(dir, 'counts.json.gz')));
  assert.deepStrictEqual(first.r.k['30000001'], [2, 3]);
  assert.deepStrictEqual(first.r.lz['30000001'], [2, 1, 1, dayIso(1)]);
  const again = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(again.n, 0);
  assert.deepStrictEqual(again.r, first.r);
});

test('killers: a new day, other systems or other Lancer types count again', async () => {
  const dir = tmp();
  sample(dir);
  const base = await K.update(opts(dir), () => {});
  writeDay(dir, 2, [[5, 'x', 30000002, [7, 70, 700, 600], [[11, 10, 100, 600]]]]);
  const newDay = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(newDay.n, 1);
  assert.notDeepStrictEqual(newDay.r.k, base.k);
  const sys = await countReads(() => K.update(opts(dir, { systems: { 30000001: SYSTEMS[30000001] } }), () => {}));
  assert.strictEqual(sys.n, 4);
  assert.deepStrictEqual(Object.keys(sys.r.k), ['30000001']);
  const lan = await countReads(() => K.update(opts(dir, { lancers: [] }), () => {}));
  assert.strictEqual(lan.n, 4);
  assert.strictEqual(lan.r.lzd, null);
});

test('killers: a broken kept file is counted again and replaced', async () => {
  const dir = tmp();
  sample(dir);
  const good = await K.update(opts(dir), () => {});
  fs.writeFileSync(path.join(dir, 'counts.json.gz'), 'not gzip');
  const r = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(r.n, 0);
  assert.deepStrictEqual(r.r, good);
  const kept = await countReads(() => K.update(opts(dir), () => {}));
  assert.strictEqual(kept.n, 0);
});

test('killers: the kept counts file is not taken for a day file and survives the old-day cleanup', async () => {
  const dir = tmp();
  sample(dir);
  writeDay(dir, 200, []);   // older than days + 10: removed by update
  await K.update(opts(dir), () => {});
  assert.ok(!fs.existsSync(path.join(dir, `km-${dayIso(200)}.json.gz`)));
  assert.ok(fs.existsSync(path.join(dir, 'counts.json.gz')));
});

test('desktop app: the Chromium languages kept cover every page language', () => {
  const keep = JSON.parse(read('desktop-map/package.json')).build.electronLanguages;
  const langs = JSON.parse(/var LANGS = (\[[^\]]+\])/.exec(read('app/map.js'))[1].replace(/'/g, '"'));
  assert.deepStrictEqual([...keep].sort(), [...langs].sort());
});

// A fresh directory has no summaries. It must give exactly the same rolling result.
const row = (i, ch = i) => [i, 'x', 30000001, [22, 33, 44, 60244], [[ch, 1, 100, 77], [20, 2, 200, 1]]];
const run = (dir, extra) => K.update(opts(dir, extra), () => {});
test('an older missing day is retried even after a newer success', async () => {
  const dir = tmp(), asked = [];
  writeDay(dir, 1, [row(1)]); writeDay(dir, 3, [row(3)]);
  for (let i = 0; i < 2; i++) await run(dir, { days: 2, fetch: async u => { asked.push(u); throw Error('offline'); } });
  assert.equal(asked.length, 2);
  assert.ok(asked.every(u => u.endsWith(dayIso(2) + '.tar.bz2')));
  writeDay(dir, 2, [row(2)]);
  const { r, n } = await countReads(() => run(dir, { days: 2 }));
  assert.equal(n, 1); assert.deepEqual(r.k[30000001], [4,4]);
});
test('90 day rollover expires 7, 30 and 90 day entries without reading previous archives', async () => {
  const dir = tmp(), cold = tmp();
  for (const d of [1,7,30,90]) for (const base of [dir,cold]) writeDay(base, d, [row(d)]);
  await run(dir);
  for (const base of [dir,cold]) writeDay(base, 0, [row(99,1)]);
  const tomorrow = { now: Date.now()+DAY };
  const { r,n } = await countReads(() => run(dir,tomorrow));
  assert.equal(n,1); assert.deepEqual(r,await run(cold,tomorrow));
  assert.deepEqual(r.k[30000001],[2,4]); assert.equal(r.lz[30000001][0],3); assert.deepEqual(r.cb[30000001].slice(0,2),[2,4]);
});
test('a corrected archive invalidates only that day', async () => {
  const dir = tmp(); sample(dir); await run(dir);
  writeDay(dir, 3, [row(13), row(15)]);
  const { r,n } = await countReads(() => run(dir));
  assert.equal(n,1); assert.equal(r.cb[30000001][1],2);
});
test('one damaged daily summary is rebuilt on the next change', async () => {
  const dir = tmp(); sample(dir); await run(dir);
  fs.writeFileSync(path.join(dir,'summary-'+dayIso(3)+'.json.gz'),'broken');
  writeDay(dir, 2,[row(12)]);
  const { n } = await countReads(() => run(dir));
  assert.equal(n,2);
});
test('a damaged raw archive is quarantined and requested again', async () => {
  const dir = tmp(); sample(dir); await run(dir);
  const f=path.join(dir,'km-'+dayIso(3)+'.json.gz');
  fs.writeFileSync(f,'broken'); await assert.rejects(run(dir));
  assert.ok(fs.existsSync(f+'.bad'));
  const asked = [];
  await run(dir,{fetch:async u=>{asked.push(u);return {status:404};}});
  assert.ok(asked.some(u=>u.endsWith(dayIso(3)+'.tar.bz2')));
});
test('co-attack thresholds span days and repeated pilots count once', async () => {
  const dir=tmp();
  for (const d of [1,2,3]) writeDay(dir,d,Array.from({length:10},(_,i)=>row(10*d+i,1)));
  const r=await run(dir);
  assert.deepEqual(r.co.p,[[100,200,30,0]]);
  assert.deepEqual(r.ka[100],[1,1]);assert.deepEqual(r.k[30000001],[2,2]);
});
test('a missing day file cannot be covered by a stale summary',async()=>{
  const dir=tmp(); sample(dir); await run(dir);
  fs.unlinkSync(path.join(dir,'km-'+dayIso(3)+'.json.gz'));
  const r=await run(dir);
  assert.equal(r.k[30000002],undefined);
});
test('worker entry point uses cached days and retries unpublished dates', async()=>{
  const {Worker}=require('node:worker_threads'),dir=tmp();
  writeDay(dir,1,[row(1)]);
  const data=opts(dir,{days:1,viaMain:true});delete data.fetch;
  const requests=[];
  const worker=new Worker(require.resolve('../desktop-map/killers-worker.js'),{workerData:data});
  try {
    const result=await new Promise((resolve,reject)=>{
      worker.on('error',reject);
      worker.on('message',m=>{
        if(m.type==='fetch'){requests.push(m.url);worker.postMessage({type:'fetched',id:m.id,status:404});}
        if(m.type==='done')resolve(m.result);
        if(m.type==='error')reject(Error(m.message));
      });
    });
    assert.equal(requests.length,1);assert.ok(requests[0].endsWith(dayIso(2)+'.tar.bz2'));
    assert.deepEqual(result.k[30000001],[2,2]);
  } finally {await worker.terminate();}
});

test('duplicate IDs cannot double count CRAB and Lancer losses, raw days are unchanged', async () => {
  const dir = tmp();
  writeDay(dir, 1, [row(1), row(1)]); writeDay(dir, 60, [row(60)]);
  const file = path.join(dir, 'km-' + dayIso(1) + '.json.gz'), before = fs.readFileSync(file);
  const r = await run(dir, {days: 2});
  assert.equal(r.lz[30000001][0], 1);
  assert.equal(r.cb[30000001][0], 1);
  assert.deepEqual(fs.readFileSync(file), before);
  assert.ok(fs.existsSync(path.join(dir, 'km-' + dayIso(60) + '.json.gz')));
});
test('desktop publication waits for contiguous days after a 429, even with a spare day', async () => {
  const dir = tmp(), o = { days: 2, requireComplete: true };
  writeDay(dir, 1, [row(1)]);
  await assert.rejects(run(dir, { ...o, fetch: async () => ({ status: 429 }) }), /429/);
  fs.writeFileSync(path.join(dir, 'retry-at'), '0');
  writeDay(dir, 3, [row(3)]);
  await assert.rejects(run(dir, o), /incomplete/);
  writeDay(dir, 2, [row(2)]);
  assert.equal((await run(dir, o)).meta[1], dayIso(1));
  assert.equal((await run(dir, { ...o, now: Date.now() + DAY })).meta[1], dayIso(1));
});

test('429 pauses all missing days across refreshes, then resumes backfill', async () => {
  const dir = tmp(), calls = [];
  writeDay(dir, 2, [row(2)]);
  const fetch = async u => { calls.push(u); return {status:429,retryAfter:'120'}; };
  const a = await run(dir,{days:3,fetch}), b = await run(dir,{days:3,fetch});
  assert.deepEqual(a,b); assert.equal(calls.length,1);
  const f = path.join(dir,'retry-at');
  assert.ok(Number(fs.readFileSync(f,'utf8')) > Date.now()+110000);
  fs.writeFileSync(f,'0');
  await run(dir,{days:3,fetch:async u=>{calls.push(u);return {status:404};}});
  assert.equal(calls.length,4);
  assert.ok(calls.every(u=>!u.includes(dayIso(2))));
});

test('invalid archive is never committed, then backfill publishes one complete day', async()=>{
  const dir=tmp(), decoder=path.join(dir,'fixture.js');
  // Decode the JSON payload as a tar entry without a network dependency.
  fs.writeFileSync(decoder,"exports.bunzip2=x=>x;exports.untar=data=>[{name:'kill.json',data}];");
  writeDay(dir,2,[row(2)]);
  const file = path.join(dir,'km-'+dayIso(1)+'.json.gz');
  let payload = {killmail_id:7,solar_system_id:30000001,killmail_time:dayIso(2)+'T09:00:00Z'};
  let calls = 0;
  const o={days:1,bzip2:decoder,fetch:async()=>{
    calls++;
    return {ok:true,status:200,arrayBuffer:async()=>Buffer.from(JSON.stringify(payload))};
  }};
  await run(dir,o);assert.ok(!fs.existsSync(file));
  payload.killmail_time=dayIso(1)+'T09:00:00Z';
  await run(dir,o);await run(dir,o);
  assert.equal(calls,2);
  assert.equal(JSON.parse(zlib.gunzipSync(fs.readFileSync(file)))[0][0],7);
  assert.ok(!fs.existsSync(file+'.tmp'));
});
