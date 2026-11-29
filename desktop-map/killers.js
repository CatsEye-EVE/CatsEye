// Distinct killer characters over the last 7 and 90 days, from EVE Ref's daily killmail archives
// (https://data.everef.net/killmails/YYYY/killmails-YYYY-MM-DD.tar.bz2). Each day is downloaded once,
// reduced to a compact file in the cache folder, and old days are deleted.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BASE = 'https://data.everef.net/killmails';
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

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

/**
 * opts: {dir, days, systems: {systemId: [constellationId, regionId]}, bzip2: path to app/bzip2.js, headers,
 *        fetch (optional; default the global fetch)}
 * onProgress({done, total}); total 0 = counting.
 * Returns {k, kc, kr, ka (by alliance id): [killers7, killers90], meta: [firstDay, lastDay, first7Day]}.
 */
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
  const in7 = new Set(have.filter((d) => Date.parse(d) > Date.parse(last) - 7 * DAY));
  const in90 = have.filter((d) => Date.parse(d) > Date.parse(last) - 90 * DAY);
  onProgress({ done: 0, total: 0 });
  const m7 = { k: new Map(), kc: new Map(), kr: new Map(), ka: new Map() };
  const m90 = { k: new Map(), kc: new Map(), kr: new Map(), ka: new Map() };
  for (const d of in90) {
    const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, `km-${d}.json.gz`))).toString('utf8'));
    const week = in7.has(d);
    for (const km of rows) {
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
  return { k: pack('k'), kc: pack('kc'), kr: pack('kr'), ka: pack('ka'), meta: [in90[0], last, [...in7].sort()[0]] };
}

module.exports = { update, compact };
