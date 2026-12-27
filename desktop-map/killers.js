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
// The UTC dates actually on disk are the checkpoint. A last-login timestamp alone
// would skip late publications and failed downloads. Invalidate changed files too.
const CACHE_V = 3;
const CACHE = 'counts.json.gz';
function fingerprint(value) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}
function readCache(file, key) {
  try {
    const c = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
    return c && c.key === key && c.result && typeof c.result === 'object' ? c.result : null;
  } catch (e) { return null; }
}
function writeCache(file, key, result) {
  try {
    fs.writeFileSync(file + '.tmp', zlib.gzipSync(JSON.stringify({ key, result }), { level: 1 }));
    fs.renameSync(file + '.tmp', file);
  } catch (e) { /* a missing summary is rebuilt on the next cache miss */ }
}
function stamp(dir, day) {
  const st = fs.statSync(path.join(dir, `km-${day}.json.gz`));
  return [day, st.size, st.mtimeMs, st.ctimeMs];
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
  if ([403, 429, 503].includes(r.status)) {
    const retry = r.retryAfter || r.headers?.get?.('retry-after') || '';
    const delay = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now();
    const until = Date.now() + Math.max(60000, Number.isFinite(delay) ? delay : 0);
    throw Object.assign(new Error(`killmails ${day}: HTTP ${r.status}`), { until });
  }
  if (!r.ok) throw new Error(`killmails ${day}: HTTP ${r.status}`);
  const files = U.untar(U.bunzip2(new Uint8Array(await r.arrayBuffer())));
  const dec = new TextDecoder();
  const rows = [];
  for (const f of files) if (f.name.endsWith('.json')) {
    const km = JSON.parse(dec.decode(f.data));
    if (!(Number.isSafeInteger(km.killmail_id) && km.killmail_id > 0 && km.solar_system_id > 0 &&
        Number.isFinite(Date.parse(km.killmail_time)) && iso(Date.parse(km.killmail_time)) === day)) {
      throw new Error(`killmails ${day}: invalid entry`);
    }
    rows.push(compact(km));
  }
  if (!rows.length) throw new Error(`killmails ${day}: empty archive`);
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
  const now = new Date(opts.now ?? Date.now());
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const want = [];
  for (let i = 1; i <= days + 1; i++) want.push(iso(today - i * DAY));
  const has = (d) => fs.existsSync(path.join(dir, `km-${d}.json.gz`));
  let done = want.filter(has).length;
  onProgress({ done, total: want.length });
  // Re-opened desktop workers must honor the previous server cooldown too.
  const cooldown = path.join(dir, 'retry-at');
  let lastErr = null;
  if (fs.existsSync(cooldown) && Number(fs.readFileSync(cooldown, 'utf8')) > Date.now()) {
    lastErr = new Error('killmails: retry later');
  }
  const cooling = !!lastErr;
  for (const d of want) {
    if (cooling) break;
    if (has(d)) continue;
    try { await fetchDay(d, dir, U, headers, get); } catch (e) {
      lastErr = e;
      if (e.until) {
        fs.writeFileSync(cooldown, String(e.until));
        break;
      }
    }
    done++;
    onProgress({ done, total: want.length });
  }
  if (!lastErr && want.some(has)) for (const f of fs.readdirSync(dir)) {
    const m = /^(?:km|summary)-(\d{4}-\d{2}-\d{2})\.json\.gz$/.exec(f);
    if (m && Date.parse(m[1]) < today - (Math.max(days, 90) + 10) * DAY) fs.unlinkSync(path.join(dir, f));
  }
  const have = want.filter(has).sort();
  if (!have.length) throw lastErr || new Error('no killmail days available');
  const last = have[have.length - 1];
  // Yesterday may be unpublished. The extra day can shift the window, never fill a gap.
  if (opts.requireComplete && have[have.length - days] !== iso(Date.parse(last) - (days - 1) * DAY)) {
    throw lastErr || new Error('incomplete killmail archive');
  }
  onProgress({ done: 0, total: 0 });
  const config = fingerprint([CACHE_V, systems, [...(opts.lancers || [])].sort((a, b) => a - b)]);
  const files = have.filter(d => Date.parse(d) > Date.parse(last) - 90 * DAY).map(d => stamp(dir, d));
  const key = fingerprint([config, files]);
  const cache = path.join(dir, CACHE);
  const kept = readCache(cache, key);
  if (kept) return kept;
  const result = count(dir, files, config, last, opts.lancers, systems);
  writeCache(cache, key, result);
  return result;
}

// Store distinct pilots and unthresholded co-attack counts. Adding daily totals
// would double-count pilots and lose pairs that only cross a threshold over time.
function summarize(rows, lancers) {
  const bySystem = new Map(), byAlliance = new Map(), coN = new Map(), coPair = new Map(), coShot = new Map();
  const lz = {}, beacons = [];
  const bump = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  const seen = new Set();
  for (const km of rows) {
    // Rebuild older summaries without rewriting the raw day.
    if (km[0] > 0 && seen.has(km[0])) continue;
    if (km[0] > 0) seen.add(km[0]);
    const sid = km[2], victim = km[3][2];
    const la = km[4].some(a => lancers.has(a[3])), lv = lancers.has(km[3][3]);
    if (la || lv) {
      const r = lz[sid] || (lz[sid] = [0, 0, 0]);
      r[0]++; if (la) r[1]++; if (lv) r[2]++;
    }
    if (km[3][3] === CRAB) beacons.push([sid, victim || 0, km[3][1] || 0]);
    const att = [...new Set(km[4].map(a => a[2]).filter(Boolean))].sort((a, b) => a - b);
    for (let x = 0; x < att.length; x++) {
      bump(coN, att[x]);
      for (let y = x + 1; y < att.length; y++) bump(coPair, att[x] + ',' + att[y]);
    }
    if (victim && !att.includes(victim)) for (const a of att) bump(coShot, a < victim ? a + ',' + victim : victim + ',' + a);
    for (const [ch, , al] of km[4]) {
      add(bySystem, sid, ch);
      if (al) add(byAlliance, al, ch);
    }
  }
  const pack = map => Array.from(map, ([id, chars]) => [id, [...chars]]);
  return { bySystem: pack(bySystem), byAlliance: pack(byAlliance), coN: [...coN], coPair: [...coPair], coShot: [...coShot], lz, beacons };
}

function daySummary(dir, file, config, lancers) {
  const day = file[0], src = path.join(dir, `km-${day}.json.gz`);
  const dest = path.join(dir, `summary-${day}.json.gz`), key = fingerprint([config, file]);
  const kept = readCache(dest, key);
  if (kept && Array.isArray(kept.bySystem) && Array.isArray(kept.byAlliance)) return kept;
  let rows;
  try {
    rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(src)));
    if (!Array.isArray(rows) || rows.some(k => !Array.isArray(k?.[3]) || !Array.isArray(k?.[4]))) throw Error('invalid day');
  } catch (e) {
    // Never publish an incomplete replacement for a previously cached day.
    if (e instanceof SyntaxError || e.code === 'Z_DATA_ERROR' || e.code === 'Z_BUF_ERROR' || e.message === 'invalid day') {
      fs.renameSync(src, src + '.bad');
    }
    throw e;
  }
  const summary = summarize(rows, lancers);
  writeCache(dest, key, summary);
  return summary;
}

function count(dir, files, config, last, lancerIds, systems) {
  const in90 = files.map(f => f[0]);
  const in7 = new Set(in90.filter(d => Date.parse(d) > Date.parse(last) - 7 * DAY));
  const m7 = { k: new Map(), kc: new Map(), kr: new Map(), ka: new Map() };
  const m90 = { k: new Map(), kc: new Map(), kr: new Map(), ka: new Map() };
  const coN = new Map(), coPair = new Map(), coShot = new Map();
  const lancers = new Set(lancerIds || []);
  const in30 = new Set(in90.filter((d) => Date.parse(d) > Date.parse(last) - 30 * DAY));
  const lz = {};   // systemId -> [killmails with a Lancer Dreadnought, attacking, lost, last day], 30 days
  const cb = {}, cbOwn = {};   // systemId -> [CRAB beacons lost in 7 days, 90 days, last day, owner alliance, owner corporation]
  const merge = (map, entries) => {
    for (const [key, value] of entries) map.set(key, (map.get(key) || 0) + value);
  };
  for (const file of files) {
    const d = file[0], week = in7.has(d);
    const day = daySummary(dir, file, config, lancers);
    merge(coN, day.coN); merge(coPair, day.coPair); merge(coShot, day.coShot);
    if (in30.has(d)) for (const [sid, counts] of Object.entries(day.lz)) {
      if (!systems[sid]) continue;
      const r = lz[sid] || (lz[sid] = [0, 0, 0, '']);
      for (let i = 0; i < 3; i++) r[i] += counts[i];
      r[3] = d;
    }
    for (const [sid, al, corp] of day.beacons) {
      if (!systems[sid]) continue;
      const r = cb[sid] || (cb[sid] = [0, 0, '', 0, 0]);
      r[1]++; if (week) r[0]++; r[2] = d;
      const owners = cbOwn[sid] || (cbOwn[sid] = new Map()), key = al + ',' + corp;
      owners.set(key, (owners.get(key) || 0) + 1);
    }
    for (const [sid, chars] of day.bySystem) {
      const info = systems[sid];
      if (!info) continue;
      for (const ch of chars) {
        add(m90.k, sid, ch); add(m90.kc, info[0], ch); add(m90.kr, info[1], ch);
        if (week) { add(m7.k, sid, ch); add(m7.kc, info[0], ch); add(m7.kr, info[1], ch); }
      }
    }
    for (const [al, chars] of day.byAlliance) for (const ch of chars) {
      add(m90.ka, al, ch);
      if (week) add(m7.ka, al, ch);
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
