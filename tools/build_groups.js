#!/usr/bin/env node
/* Every killmail of the last 90 days of the large corporations and alliances, for the opponent analysis (app/opgroup.js).
   zKillboard gives 200 killmails a request, a few hours of a large alliance; the site build has the days that
   tools/killers.py keeps, so one file is written for each group with MIN killmails and more:

     node tools/build_groups.js KM_DIR OUT_DIR [--min 1000]

   OUT_DIR/index.json   {v, from, to, a: [alliance ids], c: [corporation ids]}
   OUT_DIR/a<id>.json   {v, from, to (ms), n: killmails, fights, kf, w: the lists of the report, x: WCCorp.facts, y: WCCorp.mates, f, p, c, co, h, s: WCGroup.pack}
   OUT_DIR/c<id>.json
   OUT_DIR/holes.json   {v, from, to, h: {system id - 31000000: {l, w, o, m}}}: who lives in a wormhole, see holesOf
   OUT_DIR/regions.json {v, from, to, r: {region: {n, g, s}}}: who fights where in the last 30 days, see regionsOf
   OUT_DIR is only replaced when all of it was written. Fights and lists come from the page's own code (WCGroup.fights,
   WCOpIntel.analyze), so a file says what the page would say had it read those killmails. Public killmails only. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const ROOT = path.join(__dirname, '..'), HEAD = 9, NPC_CORP = 98e6;   // a player corporation has an id from 98,000,000 on
const LISTS = ['withC', 'withG', 'systems', 'space', 'gang', 'styles', 'roles', 'flown', 'fleetFlown', 'lost', 'fleet', 'hours'];
const POCHVEN = 10000070, CAPITAL = { 485: 1, 4594: 1, 547: 1, 659: 1, 30: 1, 1538: 1, 5120: 1, 883: 1, 513: 1, 902: 1 };   // freighters too, as zKillboard has it

// all killmails in one array of numbers: [id, second, system, victim 4, attackers, fit (0 unknown, 1 bare, 2 fitted), then 4 each]; a million fit in 300 MB.
// The folder keeps older days (114 on 2026-12-23, one more every day): only the last 90 count, as the page says
const DAYS = 90, dayOf = (f) => Date.parse(f.slice(3, 13) + 'T00:00:00Z');
function archives(dir) {
  const all = fs.readdirSync(dir).filter((f) => /^km-\d{4}-\d\d-\d\d\.jsonl\.gz$/.test(f)).sort();
  return all.filter((f) => dayOf(f) > dayOf(all[all.length - 1]) - DAYS * 864e5);
}
function load(dir) {
  const files = archives(dir);
  let buf = new Uint32Array(new SharedArrayBuffer(1 << 28)), at = 0, n = 0;
  const count = { a: new Map(), c: new Map() }, start = [];
  const put = (p) => { buf[at++] = p[0] || 0; buf[at++] = p[1] || 0; buf[at++] = p[2] || 0; buf[at++] = p[3] || 0; };
  for (const f of files) {
    const rows = zlib.gunzipSync(fs.readFileSync(path.join(dir, f))).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    rows.sort((x, y) => (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : x[0] - y[0]));
    for (const k of rows) {
      if (!k[4].length) continue;   // lost to NPCs alone: the page leaves those out too
      const need = at + HEAD + k[4].length * 4;
      if (need > buf.length) { const b = new Uint32Array(new SharedArrayBuffer(Math.ceil(buf.length * 1.5) * 4)); b.set(buf); buf = b; }
      start.push(at); n++;
      buf[at++] = k[0]; buf[at++] = Math.floor(Date.parse(k[1]) / 1000); buf[at++] = k[2]; put(k[3]); buf[at++] = k[4].length; buf[at++] = k[3][4] == null ? 0 : k[3][4] ? 2 : 1;
      k[4].forEach(put);
      const A = new Set([k[3][2]]), C = new Set([k[3][1]]); k[4].forEach((p) => { A.add(p[2]); C.add(p[1]); });
      A.forEach((x) => { if (x) count.a.set(x, (count.a.get(x) || 0) + 1); }); C.forEach((x) => { if (x >= NPC_CORP) count.c.set(x, (count.c.get(x) || 0) + 1); });
    }
  }
  const S = new Uint32Array(new SharedArrayBuffer(n * 4)); S.set(start);
  return { buf, start: S, n, count, from: files.length ? dayOf(files[0]) : 0, to: files.length ? dayOf(files[files.length - 1]) + 864e5 : 0, days: files.length };
}
// Who lives in a wormhole, from the same killmails. A group is taken for its landlord (l) when it was there on `days` days and
// more, at least `times` as often as in any other wormhole, and not later than `quiet` days ago; alliances and single
// corporations are both looked at, for the corporations of one alliance can each have a hole of their own. w: a second group
// of which all this is true too, neither a member nor the alliance of the first. o: who last lost a structure there (upwell
// before a customs office). m: without a landlord, the groups seen most. How well it holds: WCOpIntel.HOLD.
// l, w: [group, days there, days in the wormhole it was seen in most after this one, last day, a corporation's alliance]; o: [group, day, 1 upwell |
// 2 customs office]; m: [[group, days, last day]]; a day is a number since 1970
const UPWELL = new Set([35832, 35833, 35834, 35825, 35826, 35827, 35835, 35836, 47512, 47513, 47514, 47515, 47516]), CUSTOMS = 2233, WH = 31e6, OPEN = 6;   // Thera and the drifter wormholes: nothing can be anchored
function holesOf(D, R) {
  const H = new Map(), G = new Map(), ally = new Map(), own = new Map(), { buf, start } = D, end = Math.floor(D.to / 864e5);
  for (let j = 0; j < start.length; j++) {
    const o = start[j], sys = buf[o + 2]; if (sys <= WH + OPEN || sys >= 32e6) continue;
    const day = Math.floor(buf[o + 1] / 86400), h = H.get(sys) || H.set(sys, new Map()).get(sys), seen = new Set();
    for (let q = -1; q < buf[o + 7]; q++) {
      const i = q < 0 ? o + 3 : o + HEAD + q * 4, c = buf[i + 1], a = buf[i + 2];
      if (a) seen.add('a' + a); if (c >= NPC_CORP) { seen.add('c' + c); ally.set('c' + c, a ? 'a' + a : ''); }
    }
    seen.forEach((g) => { let x = h.get(g); if (!x) { h.set(g, x = { n: 0, last: -1 }); (G.get(g) || G.set(g, []).get(g)).push([sys, x]); } if (x.last !== day) { x.n++; x.last = day; } });
    const ty = buf[o + 6], kind = UPWELL.has(ty) ? 1 : ty === CUSTOMS ? 2 : 0, v = buf[o + 5] ? 'a' + buf[o + 5] : buf[o + 4] >= NPC_CORP ? 'c' + buf[o + 4] : '';
    if (kind && v) { const p = own.get(sys); if (!p || kind <= p[2]) own.set(sys, [v, day, kind]); }
  }
  const out = {};
  H.forEach((h, sys) => {
    const live = [], x = {};
    h.forEach((y, g) => {
      if (y.n < R.days || end - y.last > R.quiet) return;
      const next = G.get(g).reduce((m, z) => (z[0] === sys ? m : Math.max(m, z[1].n)), 0);
      if (y.n >= R.times * next) live.push([g, y.n, next, y.last].concat(ally.get(g) || []));
    });
    live.sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1));   // an alliance before its corporation
    if (live.length) {
      x.l = live[0]; const w = live.find((y) => y !== x.l && ally.get(y[0]) !== x.l[0] && ally.get(x.l[0]) !== y[0] && y[1] * 2 >= x.l[1]); if (w) x.w = w;
    } else {
      const m = [...h].filter(([g, y]) => y.n >= 2 && !(g[0] === 'c' && ally.get(g))).sort((p, q) => q[1].n - p[1].n || q[1].last - p[1].last).slice(0, 2).map(([g, y]) => [g, y.n, y.last]); if (m.length) x.m = m;
    }
    if (own.has(sys)) x.o = own.get(sys);
    if (x.l || x.m || x.o) out[sys - WH] = x;
  });
  return out;
}
// The last 30 days of each region, for the activity board (app/activity.js): n killmails; g: the groups on most of them, [alliance,
// or minus a corporation without one, killmails won, lost, pilots, last day, distinct killmails]; s: [system, killmails]. All wormholes are one (WCCorp.HOLES).
// The five groups on most killmails of a region were on 38% of its killmails of the two weeks after (9% for another region's five)
const REGION = { days: 30, groups: 8, systems: 6, min: 3 };
function regionsOf(D, region, holes) {
  const R = new Map(), { buf, start } = D, from = (D.to - REGION.days * 864e5) / 1000, add = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (let j = 0; j < start.length; j++) {
    const o = start[j], sys = buf[o + 2]; if (buf[o + 1] < from) continue;
    const id = sys >= WH && sys < 32e6 ? holes : region(sys); if (!id) continue;
    const x = R.get(id) || R.set(id, { n: 0, g: new Map(), s: new Map() }).get(id), day = Math.floor(buf[o + 1] / 86400), seen = new Set(), victim = buf[o + 5] || -buf[o + 4]; x.n++; add(x.s, sys);
    for (let q = -1; q < buf[o + 7]; q++) {
      const i = q < 0 ? o + 3 : o + HEAD + q * 4, g = buf[i + 2] || (buf[i + 1] >= NPC_CORP ? -buf[i + 1] : 0); if (!g) continue;
      const y = x.g.get(g) || x.g.set(g, { k: 0, l: 0, n: 0, p: new Set(), d: 0 }).get(g); if (buf[i]) y.p.add(buf[i]); y.d = Math.max(y.d, day);
      if (q < 0) { y.l++; y.n++; }
      else if (!seen.has(g)) { seen.add(g); y.k++; if (g !== victim) y.n++; }
    }
  }
  const out = {};
  [...R].sort((a, b) => a[0] - b[0]).forEach(([id, x]) => {
    out[id] = { n: x.n, g: [...x.g].filter(([, y]) => y.n >= REGION.min).sort((a, b) => b[1].n - a[1].n || a[0] - b[0]).slice(0, REGION.groups).map(([g, y]) => [g, y.k, y.l, y.p.size, y.d, y.n]),
      s: [...x.s].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, REGION.systems) };
  });
  return out;
}
function tools() {
  global.window = globalThis;
  require(path.join(ROOT, 'data/ships.js')); globalThis.WCRisk = require(path.join(ROOT, 'app/oprisk.js'));   // puts killmails together into fights
  require(path.join(ROOT, 'app/opgroup.js')); require(path.join(ROOT, 'app/opcorp.js')); require(path.join(ROOT, 'app/opintel.js'));
  require(path.join(ROOT, 'data/map.js')); require(path.join(ROOT, 'app/dscan-fight.js'));
  const ships = globalThis.WCOpIntel.shipTable(), group = (ty) => ships.group(ty) || 0, sys = globalThis.WCDscanFight.systems(globalThis.WC_MAP, () => 'en');
  // the labels zKillboard gives a killmail, as far as they follow from it: the report reads those
  const loc = (id) => (id >= 32e6 ? 'abyssal' : id >= 31e6 ? 'w-space' : sys.region(id) === POCHVEN ? 'pochven' : { h: 'highsec', l: 'lowsec', n: 'nullsec' }[sys.space(id)]);
  const zkb = (k) => { const l = loc(k.solar_system_id); return { npc: false, labels: (l ? ['loc:' + l] : []).concat(k.attackers.concat(k.victim).some((p) => CAPITAL[group(p.ship_type_id)]) ? ['capinv'] : []) }; };
  return { G: globalThis.WCGroup, C: globalThis.WCCorp, O: globalThis.WCOpIntel, ships, group, zkb, region: (id) => sys.region(id) || 0 };
}
function fileOf(T, kind, id, kms, from, to) {
  kms.forEach((k) => { if (!k.zkb) k.zkb = T.zkb(k); });
  const mine = (p) => !!p && (kind === 'a' ? p.alliance_id : p.corporation_id) === id, corp = {};
  kms.forEach((k) => k.attackers.concat(k.victim).forEach((p) => { if (p.character_id && mine(p)) corp[p.character_id] = p.corporation_id; }));
  const F = T.G.fights(kms, mine, T.group), r = T.O.analyze(kind === 'a' ? 'alliance' : 'corporation', id, {}, kms, to, T.ships), w = {};
  LISTS.forEach((k) => { w[k] = r[k]; });
  // Older daily caches have no fitting data. Leave that tag to the live page until they roll out.
  w.fits = kms.every((k) => k.victim.bare != null || Array.isArray(k.victim.items));
  if (!w.fits) w.styles = w.styles.filter((x) => x[0] !== 'awox');
  return Object.assign({ v: 1, id, from, to, n: kms.length, fights: F.length, kf: r.fights.kf, w, x: T.C.facts(kms, mine, to, T.region, from), y: T.C.mates(kms, mine, to, T.group) }, T.G.pack(F, corp, T.group));
}
function work() {
  const { buf, start, groups, out, from, to } = workerData, T = tools();
  const party = (i, fit) => ({ bare: fit ? fit === 1 : undefined, character_id: buf[i], corporation_id: buf[i + 1], alliance_id: buf[i + 2], ship_type_id: buf[i + 3] });
  // the killmails of this worker's groups, in one pass
  const rows = new Map(groups.map((g) => [g, []])), has = (g, o) => { const l = rows.get(g); if (l && l[l.length - 1] !== o) l.push(o); };
  for (let j = 0; j < start.length; j++) {
    const o = start[j], n = buf[o + 7];
    for (let q = -1; q < n; q++) { const i = q < 0 ? o + 3 : o + HEAD + q * 4; if (buf[i + 2]) has('a' + buf[i + 2], o); if (buf[i + 1] >= NPC_CORP) has('c' + buf[i + 1], o); }
  }
  let bytes = 0;
  for (const g of groups) {
    const kms = rows.get(g).map((o) => ({ killmail_id: buf[o], killmail_time: new Date(buf[o + 1] * 1000).toISOString(), solar_system_id: buf[o + 2], victim: party(o + 3, buf[o + 8]), attackers: Array.from({ length: buf[o + 7] }, (_, q) => party(o + HEAD + q * 4)) }));
    rows.delete(g);
    const s = JSON.stringify(fileOf(T, g[0], +g.slice(1), kms, from, to)); bytes += s.length;
    fs.writeFileSync(path.join(out, g + '.json'), s);
  }
  parentPort.postMessage(bytes);
}
async function main() {
  const [dir, out] = process.argv.slice(2), at = process.argv.indexOf('--min'), min = at > 0 ? +process.argv[at + 1] : 1000, t0 = Date.now();
  if (!dir || !out) { console.error('usage: node tools/build_groups.js KM_DIR OUT_DIR [--min 1000]'); process.exit(2); }
  const D = load(dir); if (D.days < 60) throw new Error('only ' + D.days + ' days of killmails');
  const list = (k) => [...D.count[k]].filter((x) => x[1] >= min).sort((x, y) => y[1] - x[1]).map((x) => x[0]), A = list('a'), C = list('c');
  // the largest first, dealt out in turn, so the workers finish together
  const all = A.map((x) => ['a' + x, D.count.a.get(x)]).concat(C.map((x) => ['c' + x, D.count.c.get(x)])).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
  const tmp = out + '.new', N = Math.max(1, Math.min(4, os.cpus().length)); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const sum = await Promise.all(Array.from({ length: N }, (_, w) => new Promise((ok, no) => {
    const x = new Worker(__filename, { workerData: { buf: D.buf, start: D.start, groups: all.filter((g, i) => i % N === w), out: tmp, from: D.from, to: D.to } }); let b = 0;
    x.on('message', (m) => { b = m; }); x.on('error', no); x.on('exit', (c) => (c ? no(new Error('worker ' + c)) : ok(b)));
  })));
  const T = tools(), holes = holesOf(D, T.O.HOLD), named = Object.values(holes).filter((x) => x.l).length;
  fs.writeFileSync(path.join(tmp, 'holes.json'), JSON.stringify({ v: 1, from: D.from, to: D.to, h: holes }));
  fs.writeFileSync(path.join(tmp, 'regions.json'), JSON.stringify({ v: 1, from: D.to - REGION.days * 864e5, to: D.to, r: regionsOf(D, T.region, T.C.HOLES) }));
  fs.writeFileSync(path.join(tmp, 'index.json'), JSON.stringify({ v: 1, from: D.from, to: D.to, a: A, c: C }));
  fs.rmSync(out, { recursive: true, force: true }); fs.renameSync(tmp, out);
  console.log(D.n + ' killmails of ' + D.days + ' days, ' + A.length + ' alliances and ' + C.length + ' corporations, ' + named + ' wormholes with a landlord, ' + (sum.reduce((a, b) => a + b, 0) / 1e6).toFixed(1) + ' MB, ' + Math.round((Date.now() - t0) / 1000) + ' s');
}
if (!isMainThread && workerData && workerData.groups) work();
else if (require.main === module && process.argv[2] === '--digest') {
  const dir = process.argv[3], hash = require('crypto').createHash('sha256');
  for (const f of archives(dir)) hash.update(f).update(fs.readFileSync(path.join(dir, f)));
  console.log(hash.digest('hex'));
} else if (require.main === module) main().catch((e) => { console.error(e.stack || e); process.exit(1); });
module.exports = { load, fileOf, tools, holesOf, regionsOf };
