#!/usr/bin/env node
// Daily check of the live data Cat's Eye reads (.github/workflows/live-check.yml): each source answers, and its answer
// still has the fields the app reads. A source that changed its format shows up here before players report it.
//
//   node tools/live-check.js [--json out.json]
//
// Exit 1 when a required check fails; a "soft" one (a host that may refuse automated requests from the runner's
// address) only warns. The ESI compatibility date is read from app/live.js, so the check asks ESI the same way the
// app does. Requests: one or two per source, a few seconds apart; nothing is sent but GET requests.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const DS = (fs.readFileSync(path.join(root, 'app', 'live.js'), 'utf8').match(/compatibility_date=(\d{4}-\d{2}-\d{2})/) || [])[1];
const ESI = 'https://esi.evetech.net';
const UA = "Cat's Eye live check (+https://github.com/CatsEye-EVE/CatsEye)";
const DAY = 864e5;

async function get(url, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
      if (r.status >= 500 || r.status === 429) { last = new Error('HTTP ' + r.status); await pause(5000 * (i + 1)); continue; }
      const text = await r.text();
      let body = null;
      try { body = JSON.parse(text); } catch (e) { /* checked below */ }
      return { status: r.status, body, headers: r.headers };
    } catch (e) { last = e; await pause(5000 * (i + 1)); }
  }
  throw last;
}
function pause(ms) { return new Promise((ok) => setTimeout(ok, ms)); }
function need(cond, what) { if (!cond) throw new Error(what); }
function num(v) { return v !== null && v !== '' && isFinite(+v); }
function q(p) { return ESI + p + (p.includes('?') ? '&' : '?') + 'compatibility_date=' + DS; }

// each check: name, soft (warn only), run() -> short note or throws
const checks = [
  { name: 'ESI status', run: async () => {
    const r = await get(q('/status/'));
    need(r.status === 200, 'HTTP ' + r.status);
    need(r.body && num(r.body.players) && r.body.server_version, 'players / server_version missing');
    return r.body.players + ' online';
  } },
  { name: 'ESI market prices (net worth)', run: async () => {
    const r = await get(q('/markets/prices/'));
    need(r.status === 200 && Array.isArray(r.body), 'not a list (HTTP ' + r.status + ')');
    need(r.body.length > 10000, 'only ' + r.body.length + ' types');
    const plex = r.body.find((x) => x.type_id === 44992);
    need(plex && (num(plex.average_price) || num(plex.adjusted_price)), 'PLEX has no average_price / adjusted_price');
    return r.body.length + ' types';
  } },
  { name: 'ESI market history (Jita, Tritanium)', run: async () => {
    const r = await get(q('/markets/10000002/history/?type_id=34'));
    need(r.status === 200 && Array.isArray(r.body) && r.body.length, 'no rows (HTTP ' + r.status + ')');
    const last = r.body[r.body.length - 1];
    ['date', 'average', 'highest', 'lowest', 'volume', 'order_count'].forEach((k) => need(last[k] !== undefined, k + ' missing'));
    const age = (Date.now() - Date.parse(last.date + 'T00:00:00Z')) / DAY;
    need(age < 3.5, 'newest day ' + last.date + ' is ' + age.toFixed(1) + ' days old');
    return 'newest ' + last.date;
  } },
  { name: 'ESI market orders (Jita, Tritanium)', run: async () => {
    const r = await get(q('/markets/10000002/orders/?type_id=34&order_type=all'));
    need(r.status === 200 && Array.isArray(r.body) && r.body.length, 'no orders (HTTP ' + r.status + ')');
    ['order_id', 'price', 'volume_remain', 'location_id', 'is_buy_order'].forEach((k) => need(r.body[0][k] !== undefined, k + ' missing'));
    need(r.headers.get('x-pages') !== null, 'X-Pages header missing');
    return r.body.length + ' orders';
  } },
  { name: 'Fuzzwork hub summaries', run: async () => {
    const r = await get('https://market.fuzzwork.co.uk/aggregates/?station=60003760&types=34,44992');
    need(r.status === 200 && r.body && r.body['34'], 'no row for 34 (HTTP ' + r.status + ')');
    const x = r.body['34'];
    ['sell', 'buy'].forEach((s) => ['min', 'max', 'volume', 'orderCount'].forEach((k) => need(x[s] && num(x[s][k]), s + '.' + k + ' missing')));
    need(+x.sell.orderCount > 0 && +x.buy.orderCount > 0, 'Tritanium has no orders in Jita');
    return 'Tritanium ' + (+x.sell.min) + ' / ' + (+x.buy.max);
  } },
  { name: 'zKillboard R2Z2 feed', run: async () => {
    const s = await get('https://r2z2.zkillboard.com/ephemeral/sequence.json');
    need(s.status === 200 && s.body && num(s.body.sequence), 'sequence.json has no sequence (HTTP ' + s.status + ')');
    // a file a little behind the head: it exists by now (the head may still be in the making)
    await pause(7000);
    const k = await get('https://r2z2.zkillboard.com/ephemeral/' + (s.body.sequence - 20) + '.json');
    need(k.status === 200 && k.body, 'killmail file HTTP ' + k.status);
    need(k.body.killmail_id && k.body.zkb && k.body.esi && k.body.esi.killmail_time && k.body.esi.solar_system_id, 'killmail_id / zkb / esi fields missing');
    return 'sequence ' + s.body.sequence;
  } },
  { name: 'zKillboard API (system stats)', soft: true, run: async () => {
    const r = await get('https://zkillboard.com/api/stats/solarSystemID/30000142/kills/', 1);
    need(r.status === 200 && r.body && r.body.id === 30000142, 'HTTP ' + r.status);
    return 'ok';
  } },
  { name: 'EVE-Scout Thera and Turnur', run: async () => {
    const r = await get('https://api.eve-scout.com/v2/public/signatures');
    need(r.status === 200 && Array.isArray(r.body), 'not a list (HTTP ' + r.status + ')');
    need(r.body.length > 0, 'no signatures');
    ['out_system_name', 'in_system_id', 'in_system_name', 'max_ship_size', 'expires_at'].forEach((k) => need(r.body.some((x) => x[k] !== undefined), k + ' missing'));
    return r.body.length + ' signatures';
  } }
];

async function main() {
  const out = [];
  need(DS, 'no compatibility date in app/live.js');
  for (const c of checks) {
    const t0 = Date.now();
    try {
      const note = await c.run();
      out.push({ name: c.name, ok: true, soft: !!c.soft, note, ms: Date.now() - t0 });
    } catch (e) {
      out.push({ name: c.name, ok: false, soft: !!c.soft, note: String(e && e.message || e).slice(0, 200), ms: Date.now() - t0 });
    }
    await pause(1500);
  }
  out.forEach((r) => console.log((r.ok ? 'ok   ' : r.soft ? 'warn ' : 'FAIL ') + r.name + ' — ' + r.note));
  const i = process.argv.indexOf('--json');
  if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify({ at: new Date().toISOString(), date: DS, checks: out }, null, 1));
  const bad = out.filter((r) => !r.ok && !r.soft);
  process.exitCode = bad.length ? 1 : 0;
}
if (require.main === module) main().catch((e) => { console.error(e); process.exitCode = 1; });
module.exports = { checks };
