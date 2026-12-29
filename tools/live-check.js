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
const SITE = 'https://catseye-eve.github.io/CatsEye/';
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
      return { status: r.status, body, text, headers: r.headers };
    } catch (e) { last = e; await pause(5000 * (i + 1)); }
  }
  throw last;
}
function pause(ms) { return new Promise((ok) => setTimeout(ok, ms)); }
function need(cond, what) { if (!cond) throw new Error(what); }
function num(v) { return v !== null && v !== '' && isFinite(+v); }
function q(p) { return ESI + p + (p.includes('?') ? '&' : '?') + 'compatibility_date=' + DS; }

// every ESI route the app calls (tests/live-check.test.js compares this list with app/*.js). CCP drops routes by
// compatibility date: the static /universe ones went on 2026-11-19, and every read of them failed from then on.
const ROUTES = ['/status', '/alliances/{}', '/corporations/{}', '/characters/{}', '/characters/affiliation', '/characters/{}/assets', '/characters/{}/contracts',
  '/characters/{}/contracts/{}/items', '/characters/{}/corporationhistory', '/characters/{}/fatigue', '/characters/{}/killmails/recent', '/characters/{}/location', '/characters/{}/online',
  '/characters/{}/loyalty/points', '/characters/{}/orders', '/characters/{}/ship', '/characters/{}/skills', '/characters/{}/standings', '/characters/{}/wallet', '/characters/{}/wallet/journal',
  '/characters/{}/wallet/transactions', '/fw/leaderboards/corporations', '/fw/stats', '/fw/systems', '/incursions', '/killmails/{}/{}', '/loyalty/stores/{}/offers', '/markets/prices',
  '/markets/{}/history', '/markets/{}/orders', '/sovereignty/campaigns', '/sovereignty/systems', '/ui/autopilot/waypoint', '/universe/ids', '/universe/names',
  '/universe/structures/{}', '/universe/system_jumps', '/universe/system_kills'];
const SDE = 'https://sde.evetech.net/tranquility/latest/';
// a list whose rows carry these fields; min: fewest rows that are plausible (0 where an empty list is a normal answer)
function rows(url, fields, min, pick) {
  return async () => {
    const r = await get(url), list = pick ? r.body && pick(r.body) : r.body;
    need(r.status === 200 && Array.isArray(list), 'not a list (HTTP ' + r.status + ')');
    need(list.length >= min, 'only ' + list.length + ' rows');
    if (list.length) fields.forEach((k) => need(list.some((x) => k.split('.').reduce((v, p) => (v === undefined || v === null ? undefined : v[p]), x) !== undefined), k + ' missing'));
    if (/\/universe\/system_(kills|jumps)\?/.test(url)) {
      const now = new Date(Date.now()), modified = r.headers.get('last-modified');
      if (now.getUTCHours() !== 11 || now.getUTCMinutes() >= 30) {
        need(now - Date.parse(modified) <= 3 * 3600000, 'Last-Modified ' + modified);
      }
    }
    return list.length + ' rows';
  };
}

// each check: name, soft (warn only), run() -> short note or throws
const checks = [
  { name: 'ESI routes', run: async () => {
    const r = await get(ESI + '/meta/openapi.json?compatibility_date=' + DS);
    need(r.status === 200 && r.body && r.body.paths, 'no specification (HTTP ' + r.status + ')');
    const have = new Set(Object.keys(r.body.paths).map((p) => p.replace(/\{[^}]+\}/g, '{}')));
    const gone = ROUTES.filter((p) => !have.has(p));
    need(!gone.length, 'gone at ' + DS + ': ' + gone.join(', '));
    return ROUTES.length + ' routes at ' + DS;
  } },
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
  { name: 'ESI kills in the last hour', run: rows(q('/universe/system_kills'), ['system_id', 'ship_kills', 'pod_kills', 'npc_kills'], 100) },
  { name: 'ESI jumps in the last hour', run: rows(q('/universe/system_jumps'), ['system_id', 'ship_jumps'], 100) },
  { name: 'ESI sovereignty', run: rows(q('/sovereignty/systems'), ['solar_system_id', 'claim.alliance.alliance_id', 'claim.faction.faction_id'], 1000, (b) => b.solar_systems) },
  { name: 'ESI sovereignty campaigns', run: rows(q('/sovereignty/campaigns'), ['solar_system_id', 'event_type', 'start_time'], 0) },
  { name: 'ESI faction warfare systems', run: rows(q('/fw/systems'), ['solar_system_id', 'occupier_faction_id', 'owner_faction_id', 'contested'], 50) },
  { name: 'ESI faction warfare totals', run: rows(q('/fw/stats'), ['faction_id', 'systems_controlled', 'pilots', 'kills.yesterday', 'victory_points.yesterday'], 4) },
  { name: 'ESI incursions', run: rows(q('/incursions'), ['staging_solar_system_id', 'infested_solar_systems', 'state', 'influence', 'has_boss'], 0) },
  { name: 'CCP static data (one record)', run: async () => {
    const t = await get(SDE + 'types/670.json'), s = await get(SDE + 'mapSolarSystems/31002238.json');
    need(t.status === 200 && t.body && t.body.mass > 0, 'types: no mass (HTTP ' + t.status + ')');
    need(s.status === 200 && s.body && num(s.body.regionID) && Array.isArray(s.body.planetIDs) && s.body.name && s.body.name.en, 'mapSolarSystems: regionID / planetIDs / name missing (HTTP ' + s.status + ')');
    const g = await get(SDE + 'mapStargates/50001248.json');
    need(g.status === 200 && g.body && g.body.position && g.body.destination && num(g.body.destination.solarSystemID), 'mapStargates: position / destination missing (HTTP ' + g.status + ')');
    return 'ok';
  } },
  { name: 'Desktop catalogue', soft: true, run: async () => {
    const r = await get('https://developers.eveonline.com/static-data/tranquility/latest.jsonl');
    const latest = JSON.parse(r.text.split('\n')[0]).releaseDate.slice(0, 10);
    const items = require('./check-release').catalogueDate(root, 'items.js');
    need(r.status === 200 && Date.parse(latest) - Date.parse(items) <= 14 * DAY, 'catalogue ' + items + ', CCP ' + latest);
    return items;
  } },
  { name: 'Supporters on the site', run: async () => {
    const r = await get('https://raw.githubusercontent.com/CatsEye-EVE/notice/main/banners.json');
    need(r.status === 200 && r.body && Array.isArray(r.body.items), 'notice repository unavailable');
    if (!('unlimited' in r.body)) return 'no supporter list';
    const site = await get(SITE + 'data/banners.json');
    need(site.status === 200 && site.body && Array.isArray(site.body.unlimited) &&
      (!r.body.unlimited.length || site.body.unlimited.length), 'supporter list missing on site');
    return site.body.unlimited.length + ' entries';
  } },
  ...[['lpstore.js', 'WC_LP', 4], ['npc.js', 'WC_NPC', 16]].map(([file, key, days]) => ({
    name: file + ' on the site', run: async () => {
      const r = await get(SITE + 'data/' + file), prefix = 'window.' + key + '=';
      need(r.status === 200 && r.text.startsWith(prefix), 'missing ' + file);
      const d = JSON.parse(r.text.slice(prefix.length).trim().replace(/;$/, ''));
      const age = (Date.now() - d.at * 1000) / DAY;
      need(age <= days, file + ' is ' + age.toFixed(1) + ' days old');
      return age.toFixed(1) + ' days old';
    }
  })),
  { name: 'Market overview on the site', run: async () => {
    const r = await get(SITE + 'data/heat.json'), d = r.body;
    need(r.status === 200 && d && Array.isArray(d.t), 'no overview (HTTP ' + r.status + ')');
    need(d.t.length >= 300, 'only ' + d.t.length + ' items');
    ['mv', 'vs', 'vs7', 'mi', 'mn', 'k', 'mer', 'now', 'iv'].forEach((k) => need(d[k], k + ' missing'));
    const age = (Date.now() - Date.parse(d.date + 'T00:00:00Z')) / DAY, h = (Date.now() / 1000 - d.now.t) / 3600, iv = (Date.now() / 1000 - d.iv.t1) / 3600;
    need(age < 4, 'newest day ' + d.date + ' is ' + age.toFixed(1) + ' days old');
    const end = Date.parse(d.s0) + (d.mi.length - 1) * DAY;
    need(end === Date.parse(d.s1) && (Date.now() - end) / DAY < 4, 'mineral series ends ' + d.s1);
    need((Date.now() - Date.parse(d.mer.m + '-01T00:00:00Z')) / DAY < 100, 'monthly report of ' + d.mer.m);
    need(h < 14, 'Jita prices are ' + h.toFixed(1) + ' hours old');
    need(d.now.ref && d.now.mv, 'no prices from 24 hours before');
    need(iv < 14, 'intraday list is ' + iv.toFixed(1) + ' hours old');
    return 'days to ' + d.date + ', prices ' + h.toFixed(1) + ' h old';
  } },
  { name: 'LP ranking on the site', run: async () => {
    const r = await get(SITE + 'data/lprank.json'), d = r.body;
    need(r.status === 200 && d && Array.isArray(d.o) && Array.isArray(d.s) && d.h, 'no ranking data (HTTP ' + r.status + ')');
    const age = (Date.now() - Date.parse(d.day + 'T00:00:00Z')) / DAY, n = Object.keys(d.h.jita || {}).length;
    need(d.s.length >= 40 && d.o.length >= 1000 && n >= 500, d.s.length + ' stores, ' + d.o.length + ' offers, ' + n + ' items at Jita');
    need(age < 5, 'newest trades ' + d.day + ' are ' + age.toFixed(1) + ' days old');
    return 'trades to ' + d.day + ', ' + d.s.length + ' stores';
  } },
  { name: 'PLEX and Omega sales on the site', run: async () => {
    const r = await get(SITE + 'data/sales.json'), d = r.body;
    need(r.status === 200 && d && Array.isArray(d.days) && Array.isArray(d.sales) && d.list, 'no sales data (HTTP ' + r.status + ')');
    const last = d.days[d.days.length - 1], age = (Date.now() - Date.parse(last[0] + 'T00:00:00Z')) / DAY, none = d.cur.filter((c, i) => !(last[i + 2] > 0));
    need(d.days.length >= 250 && d.sales.length >= 90, d.days.length + ' days, ' + d.sales.length + ' sales');
    need(age < 5, 'newest PLEX price ' + last[0] + ' is ' + age.toFixed(1) + ' days old');
    need(!none.length, 'no exchange rate for ' + none.join(', '));
    need(d.shop && (Date.now() - Date.parse(d.shop.at + 'Z')) / DAY < 2, 'the store was not read for two days: ' + (d.shop && d.shop.at));
    const stale = ['USD', ...d.cur.filter((c) => c !== 'CNY')].filter((c) => {
      const at = d.steam && (d.steam.times ? d.steam.times[c] : d.steam.at);
      return !at || !((Date.now() - Date.parse(at + 'Z')) / DAY < 2);
    });
    need(!stale.length, 'Steam was not read for two days: ' + stale.join(', '));
    return 'prices to ' + last[0] + ', EVE Store read ' + d.shop.at + ', Steam ' + d.steam.at;
  } },
  { name: 'Group files on the site', run: async () => {   // analysis of a corporation or alliance, and the region detail
    const r = await get(SITE + 'grp/index.json'), g = await get(SITE + 'grp/regions.json'), d = r.body, v = g.body;
    need(r.status === 200 && d && d.a && d.c, 'no list of groups (HTTP ' + r.status + ')');
    need(d.a.length > 150 && d.c.length > 400, 'only ' + d.a.length + ' alliances and ' + d.c.length + ' corporations');
    const age = (Date.now() - d.to) / DAY;
    need(age < 4, 'last killmail day ended ' + age.toFixed(1) + ' days ago');
    need(g.status === 200 && v && v.r && Object.keys(v.r).length > 40, 'no regions (HTTP ' + g.status + ')');
    need(v.to === d.to, 'the regions are of another day');
    const one = await get(SITE + 'grp/a' + d.a[0] + '.json');
    need(one.status === 200 && one.body && one.body.x, 'group file without the facts for members (HTTP ' + one.status + ')');
    return d.a.length + ' alliances, ' + d.c.length + ' corporations, ' + Object.keys(v.r).length + ' regions';
  } },
  { name: 'ET activity on the site', run: async () => {
    const r = await get(SITE + 'data/et-hours.json'), d = r.body, now = Date.now() / 3600000;
    need(r.status === 200 && d && d.v === 1 && d.days === 28, 'missing ET history (HTTP ' + r.status + ')');
    need(d.n.length === 24 && d.n.every(n => Number.isInteger(n) && n > 0 && n <= d.days), 'missing hour');
    need(d.latest.length === 24 && d.latest.every((h, i) => h % 24 === i && now >= h && now - h < 7 * 24), 'stale ET hour');
    need(now - Math.max(...d.latest) < 8, 'ET data has stopped refreshing');
    need(d.kmDays >= 7 && Date.now() - Date.parse(d.kmEnd + 'T00:00:00Z') < 5 * DAY, 'old killmail days');
    const systems = Object.values(d.s);
    need(systems.length > 4500 && systems.every(row => Array.isArray(row) && row.length === 120 &&
      row.every(x => Number.isSafeInteger(x) && x >= 0)), 'invalid ET systems');
    return systems.length + ' systems, ' + Math.min(...d.n) + '–' + Math.max(...d.n) + ' hours sampled per slot';
  } },
  { name: 'Sector activity on the site', run: async () => {
    const r = await get(SITE + 'data/activity.json'), y = await get(SITE + 'data/activity-year.json'), d = r.body, K = ['high', 'low', 'null', 'wh', 'pochven'];
    need(r.status === 200 && d && d.sec, 'no board (HTTP ' + r.status + ')');
    need(K.every((k) => Array.isArray(d.sec[k]) && d.sec[k][0] > 0 && d.sec[k][4].length === 30), 'a sector is missing or 0');
    const age = (Date.now() - Date.parse(d.d + 'T00:00:00Z')) / DAY - 1;   // since the end of the last day counted
    need(age < 3, 'last day ' + d.d + ' ended ' + age.toFixed(1) + ' days ago');
    need(y.status === 200 && y.body && y.body.d === d.d && y.body.reg.length > 30 && y.body.mer, 'detail page: another day, or no regions / monthly report');
    const F = ['caldari', 'amarr', 'gallente', 'minmatar'], H = ['jita', 'amarr', 'dodixie', 'rens'], h = d.hub;
    need(d.fac && F.every((k) => d.fac[k] && d.fac[k][0] > 0), 'an empire is missing or 0');
    need(h && H.every((k) => h[k] && h[k][0] > 0 && h[k][4] > 0), 'a trade hub is missing or 0');
    const hage = (Date.now() - Date.parse(h.d + 'T00:00:00Z')) / DAY - 1;   // the archive has a day of trade about 13 to 24 hours after it ended
    need(hage < 4, 'last day of trade ' + h.d + ' ended ' + hage.toFixed(1) + ' days ago');
    const m = (Date.now() - Date.parse(y.body.mer.m + '-01T00:00:00Z')) / DAY;
    need(m < 100, 'monthly report of ' + y.body.mer.m);
    return 'days to ' + d.d + ', trade to ' + h.d + ', report ' + y.body.mer.m;
  } },
  { name: 'Coalition list', run: async () => {
    const r = await get('https://raw.githubusercontent.com/CatsEye-EVE/CatsEye/main/data/coalitions.json');
    need(r.status === 200 && r.body && Array.isArray(r.body.coalitions) && r.body.coalitions.length, 'no coalitions (HTTP ' + r.status + ')');
    need(r.body.updated, 'updated missing');
    return r.body.coalitions.length + ' on ' + r.body.updated;
  } },
  { name: 'Pirate insurgencies (eveonline.com)', soft: true, run: async () => {
    const r = await get('https://www.eveonline.com/api/warzone/insurgency', 1);
    need(r.status === 200 && Array.isArray(r.body), 'not a list (HTTP ' + r.status + ')');
    if (r.body.length) ['pirateFactionId', 'state', 'originSolarSystem', 'insurgencies'].forEach((k) => need(r.body.some((x) => x[k] !== undefined), k + ' missing'));
    return r.body.length + ' campaigns';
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
module.exports = { checks, ROUTES };
