// distinct killer characters over 7 and 90 days from EVE Ref daily killmail archives;
// each day is fetched once and kept as a compact file in the cache folder
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const BASE = 'https://data.everef.net/killmails';
// co-attack thresholds (see tools/killers.py)
const CO_MIN_KILLS = 30, CO_MIN_PAIR = 15, CO_MIN_SHARE = 0.15;
const DAY = 86400000;
const CRAB = 60244;   // CONCORD Rogue Analysis Beacon
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
// The counts depend only on which day files there are, the systems and the Lancer types: a day file is written once
// and never changed. So the last result is kept next to the day files and used again while those are the same
// (every refresh between two EVE Ref days, and every start of the app on the same day), instead of reading
// 90 days of killmails again. Bump CACHE_V when the counting below changes.
const CACHE_V = 1;
const CACHE = 'counts.json.gz';
function cacheKey(have, opts) {
  const h = crypto.createHash('sha256');
  h.update(JSON.stringify([CACHE_V, opts.days, have, opts.systems, [...(opts.lancers || [])].sort((a, b) => a - b)]));
  return h.digest('hex');
}
function readCache(dir, key) {
  try {
    const c = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, CACHE))).toString('utf8'));
    return c && c.key === key && c.result && typeof c.result === 'object' ? c.result : null;
  } catch (e) { return null; }   // none yet, or a broken file: count again
}
function writeCache(dir, key, result) {
  const file = path.join(dir, CACHE);
  try {
    fs.writeFileSync(file + '.tmp', zlib.gzipSync(JSON.stringify({ key, result })));
    fs.renameSync(file + '.tmp', file);
  } catch (e) { /* counted again next time */ }
}

function compact(km) {
  const v = km.victim || {};
  const att = [];
  for (const a of km.attackers || []) if (a.character_id) att.push([a.character_id, a.corporation_id || 0, a.alliance_id || 0, a.ship_type_id || 0]);
  return [km.killmail_id, km.killmail_time, km.solar_system_id, [v.character_id || 0, v.corporation_id || 0, v.alliance_id || 0, v.ship_type_id || 0], att];
}

async function fetchDay(day, dir, U, headers, get) {
  const file = path.join(dir, `km-${day}.json.gz`);
  if (fs.existsSync(file)) return true;
  const r = await get(`${BASE}/${day.slice(0, 4)}/killmails-${day}.tar.bz2`, { headers });
  if (r.status === 404) return false;            // not published yet
  if (!r.ok) throw new Error(`killmails ${day}: HTTP ${r.status}`);
  const files = U.untar(U.bunzip2(new Uint8Array(await r.arrayBuffer())));
  const dec = new TextDecoder();
  const rows = [];
  for (const f of files) if (f.name.endsWith('.json')) rows.push(compact(JSON.parse(dec.decode(f.data))));
  fs.writeFileSync(file + '.tmp', zlib.gzipSync(JSON.stringify(rows)));
  fs.renameSync(file + '.tmp', file);
  return true;
}

function add(map, key, ch) {
  let s = map.get(key);
  if (!s) map.set(key, (s = new Set()));
  s.add(ch);
}

/* opts: {dir, days, systems, lancers (Lancer Dreadnought type ids), bzip2, headers, fetch}; onProgress({done, total})
   returns {k, kc, kr, ka, co, meta, lz, lzd} */
async function update(opts, onProgress) {
  const { dir, days, systems, headers } = opts;
  const get = opts.fetch || fetch;
  const U = require(opts.bzip2);
  fs.mkdirSync(dir, { recursive: true });
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const want = [];
  for (let i = 1; i <= days + 1; i++) want.push(iso(today - i * DAY));
  const has = (d) => fs.existsSync(path.join(dir, `km-${d}.json.gz`));
  let done = want.filter(has).length;
  onProgress({ done, total: want.length });
  let lastErr = null;
  for (const d of want) {
    if (has(d)) continue;
    try { await fetchDay(d, dir, U, headers, get); } catch (e) { lastErr = e; }
    done++;
    onProgress({ done, total: want.length });
  }
  for (const f of fs.readdirSync(dir)) {
    const m = /^km-(\d{4}-\d{2}-\d{2})\.json\.gz$/.exec(f);
    if (m && Date.parse(m[1]) < today - (days + 10) * DAY) fs.unlinkSync(path.join(dir, f));
  }
  const have = want.filter(has).sort();
  if (!have.length) throw lastErr || new Error('no killmail days available');
  const last = have[have.length - 1];
  onProgress({ done: 0, total: 0 });
  const key = cacheKey(have, opts);
  const kept = readCache(dir, key);
  if (kept) return kept;
  const result = count(dir, have, last, systems, opts.lancers);
  writeCache(dir, key, result);
  return result;
}

function count(dir, have, last, systems, lancerIds) {
  const in7 = new Set(have.filter((d) => Date.parse(d) > Date.parse(last) - 7 * DAY));
  const in90 = have.filter((d) => Date.parse(d) > Date.parse(last) - 90 * DAY);
  const m7 = { k: new Map(), kc: new Map(), kr: new Map(), ka: new Map() };
  const m90 = { k: new Map(), kc: new Map(), kr: new Map(), ka: new Map() };
  const coN = new Map(), coPair = new Map(), coShot = new Map();
  const lancers = new Set(lancerIds || []);
  const in30 = new Set(have.filter((d) => Date.parse(d) > Date.parse(last) - 30 * DAY));
  const lz = {};   // systemId -> [killmails with a Lancer Dreadnought, attacking, lost, last day], 30 days
  const cb = {}, cbOwn = {};   // systemId -> [CRAB beacons lost in 7 days, 90 days, last day, owner alliance, owner corporation]
  const bump = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  for (const d of in90) {
    const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, `km-${d}.json.gz`))).toString('utf8'));
    const week = in7.has(d), month = lancers.size > 0 && in30.has(d);
    for (const km of rows) {
      if (month && systems[km[2]]) {
        const la = km[4].some((a) => lancers.has(a[3])), lv = lancers.has(km[3][3]);
        if (la || lv) { const r = lz[km[2]] || (lz[km[2]] = [0, 0, 0, '']); r[0]++; if (la) r[1]++; if (lv) r[2]++; if (d > r[3]) r[3] = d; }
      }
      if (km[3][3] === CRAB && systems[km[2]]) {
        const r = cb[km[2]] || (cb[km[2]] = [0, 0, '', 0, 0]);
        r[1]++; if (week) r[0]++; if (d > r[2]) r[2] = d;
        const o = cbOwn[km[2]] || (cbOwn[km[2]] = new Map()), key = (km[3][2] || 0) + ',' + (km[3][1] || 0);
        o.set(key, (o.get(key) || 0) + 1);
      }
      const att = [...new Set(km[4].map((a) => a[2]).filter(Boolean))].sort((a, b) => a - b);
      for (let x = 0; x < att.length; x++) {
        bump(coN, att[x]);
        for (let y = x + 1; y < att.length; y++) bump(coPair, att[x] + ',' + att[y]);
      }
      const victim = km[3][2];
      if (victim && att.length && !att.includes(victim)) for (const a of att) bump(coShot, a < victim ? a + ',' + victim : victim + ',' + a);
      const info = systems[km[2]];
      for (const a of km[4]) {
        const ch = a[0];
        if (info) {
          add(m90.k, km[2], ch); add(m90.kc, info[0], ch); add(m90.kr, info[1], ch);
          if (week) { add(m7.k, km[2], ch); add(m7.kc, info[0], ch); add(m7.kr, info[1], ch); }
        }
        if (a[2]) { add(m90.ka, a[2], ch); if (week) add(m7.ka, a[2], ch); }
      }
    }
  }
  const pack = (name) => {
    const out = {};
    for (const [key, set] of m90[name]) { const w = m7[name].get(key); out[key] = [w ? w.size : 0, set.size]; }
    return out;
  };
  for (const sid of Object.keys(cbOwn)) {
    let best = null, n = 0;
    for (const [key, c] of cbOwn[sid]) if (c > n) { best = key; n = c; }
    const [al, corp] = best.split(',').map(Number);
    cb[sid][3] = al; cb[sid][4] = corp;
  }
  const co = { n: {}, p: [] };
  for (const [key, shared] of coPair) {
    const [a, b] = key.split(',').map(Number);
    const na = coN.get(a), nb = coN.get(b);
    if (na < CO_MIN_KILLS || nb < CO_MIN_KILLS || shared < CO_MIN_PAIR || shared < CO_MIN_SHARE * Math.min(na, nb)) continue;
    co.p.push([a, b, shared, coShot.get(key) || 0]);
    co.n[a] = na; co.n[b] = nb;
  }
  return { k: pack('k'), kc: pack('kc'), kr: pack('kr'), ka: pack('ka'), co, meta: [in90[0], last, [...in7].sort()[0]],
    lz, lzd: lancers.size ? [[...in30].sort()[0], last] : null, cb };
}

module.exports = { update, compact };
