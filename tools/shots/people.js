// The invented players of the pictures: two pilots, an alliance and its fleet fights, a logged-in character with assets,
// and a game log. Every id is nobody's; EVE's login, ESI and zKillboard are answered here for these ids only.
'use strict';
const DAY = 86400000, HOUR = 3600000;
const T = { Ishtar: 12005, Guardian: 11987, Onyx: 11995, Sabre: 22456, Damnation: 22474, Monitor: 45534, Drake: 24698, Basilisk: 11985, Arazu: 11969, Vulture: 22446, Loki: 29990, Stiletto: 11198,
  Falcon: 11957, Vagabond: 11999, Cynabal: 17720, Hecate: 35683, Kikimora: 49710, Retribution: 11393, Hurricane: 24702, Caracal: 621, Thrasher: 16242, Orthrus: 33818, Omen: 17709, Vexor: 17843, Svipul: 34562, Brutix: 16229, Myrmidon: 24700 };
const SYS = { Amamake: 30002537, Auga: 30002542, Huola: 30003067, Tama: 30002813, Siseide: 30002539, Vard: 30002538, Kamela: 30003069, Kourmonen: 30003068 };
const ALLY = 99999901, CORP = 98999901, CORP2 = 98999902, FOE = 98999911, FOE2 = 98999912, HOME = 98999920;
const GROUPS = { [ALLY]: ['Harrow Compact', 'HRWC'], [CORP]: ['Ember Watch', 'VDTC'], [CORP2]: ['Lantern Row', 'LNRW'], [FOE]: ['Rust Parish', 'RPSH'], [FOE2]: ['Ninth Ledger', 'NLDG'], [HOME]: ['Quiet Harbour', 'QHBR'] };
const NAMES = ['Mira Talvek', 'Talvek Cinder', 'Corvin Hale', 'Sela Marsh', 'Rook Halden', 'Tamsin Vole', 'Ysolde Kerr', 'Dorian Pike', 'Anselm Roe', 'Petra Lunde', 'Joss Varley', 'Nadia Orlo', 'Emeric Stahl', 'Wren Osk',
  'Bram Tiller', 'Ilse Caro', 'Marek Dune', 'Oda Fenn', 'Lucan Reth', 'Vera Sollis', 'Tobin Ash', 'Hanne Brask', 'Cato Merrin', 'Liv Arden', 'Osric Bell', 'Junia Thorn', 'Pavel Rusk', 'Signe Holt', 'Edda Crane', 'Milo Quist'];
for (const a of ['Arlo', 'Beata', 'Cyrus', 'Delia', 'Ewan', 'Freya', 'Gideon', 'Helga']) for (const b of ['Marsden', 'Okoro', 'Pell', 'Ravn', 'Stroud', 'Tamm', 'Ulrik', 'Vance']) NAMES.push(a + ' ' + b);
const FOES = ['Garrick Sloane', 'Nell Hathor', 'Ivo Brandt', 'Sunniva Lark', 'Colm Dray', 'Yara Voss', 'Teague Moor', 'Britta Kahl', 'Aldo Finch', 'Runa Selk', 'Piers Gant', 'Kaia Wolde'];
const ID0 = 2190000001, FOE0 = 2190000201, DEMO = 2190000900;
const NAME = {};
NAMES.forEach((n, i) => { NAME[ID0 + i] = n; });
FOES.forEach((n, i) => { NAME[FOE0 + i] = n; });
NAME[DEMO] = 'Demo Pilot';
Object.keys(GROUPS).forEach((g) => { NAME[g] = GROUPS[g][0]; });
const MIRA = ID0, CINDER = ID0 + 1, HALE = ID0 + 2, MARSH = ID0 + 3, HUB = 60003760;

// the same numbers every time: a picture taken again changes only where the app did
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = (l) => l[Math.floor(rnd() * l.length)];

const FIT = {   // [flag, type]
  Ishtar: [[11, 2048], [12, 20353], [13, 11269], [14, 11269], [15, 4405], [19, 35660], [20, 1952], [21, 24438], [22, 24438], [27, 24427], [28, 12259], [92, 31059], [93, 31059], [87, 28209, 5], [87, 2446, 5]],
  Drake: [[11, 2048], [12, 22291], [13, 22291], [14, 22291], [19, 3841], [20, 3841], [21, 2281], [22, 2281], [23, 35660], [24, 3244], [27, 2410], [28, 2410], [29, 2410], [30, 2410], [31, 2410], [32, 2410], [92, 31796], [93, 31796], [94, 31796]],
  Sabre: [[11, 2048], [12, 11640], [19, 35658], [20, 3831], [21, 3831], [22, 448], [27, 22782], [28, 2881], [29, 2881], [30, 2881], [31, 2881], [92, 31794], [93, 31794]],
  Loki: [[11, 2048], [12, 20353], [13, 11269], [14, 11269], [19, 35660], [20, 527], [21, 527], [22, 448], [27, 25715], [28, 25715], [29, 25715], [30, 25715], [92, 31059], [93, 31059], [94, 31059]],
  Stiletto: [[11, 2048], [19, 35658], [20, 3831], [21, 3244], [22, 448], [27, 2881], [28, 2881], [92, 31794], [93, 31794]]
};
let mails = null;
function killmails() {
  if (mails) return mails;
  mails = [];
  const today = Math.floor(Date.now() / DAY) * DAY;
  let id = 190000000;
  const one = (t, sys, victim, attackers, isk) => {
    attackers.forEach((a, i) => { a.final_blow = !i; });
    mails.push({ killmail_id: id++, killmail_time: new Date(t).toISOString().replace('.000', ''), solar_system_id: SYS[sys], victim, attackers,
      zkb: { locationID: 40000000, hash: 'f'.repeat(40), fittedValue: isk, droppedValue: isk * 0.3, destroyedValue: isk * 0.7, totalValue: isk, points: 10, npc: false, solo: attackers.length === 1, awox: false, labels: ['pvp', 'tz:eu', 'cat:6', 'loc:lowsec'] } });
  };
  const own = (i, ship, dmg) => ({ character_id: i, corporation_id: i <= ID0 + 14 ? CORP : CORP2, alliance_id: ALLY, ship_type_id: T[ship], weapon_type_id: T[ship], damage_done: dmg, security_status: -4.2 });
  const foe = (n, ship) => ({ character_id: FOE0 + n, corporation_id: n < 6 ? FOE : FOE2, ship_type_id: T[ship], damage_taken: 24000, items: [] });
  const foeShips = ['Hurricane', 'Caracal', 'Thrasher', 'Orthrus', 'Omen', 'Vexor', 'Svipul', 'Brutix', 'Myrmidon', 'Hecate', 'Kikimora'];
  const loss = (t, sys, who, ship, isk, n) => {
    const v = own(who, ship, 0); delete v.damage_done; delete v.weapon_type_id; delete v.security_status;
    v.damage_taken = 61000; v.items = (FIT[ship] || []).map(([flag, type, q], i) => ({ flag, item_type_id: type, singleton: 0, [i % 3 ? 'quantity_destroyed' : 'quantity_dropped']: q || 1 }));
    one(t, sys, v, Array.from({ length: n }, (_, i) => { const f = foe(i, foeShips[(i * 5 + n) % 11]); delete f.items; delete f.damage_taken; return Object.assign(f, { weapon_type_id: f.ship_type_id, damage_done: 9000 - i * 400, security_status: -1.5 }); }), isk);
  };
  // the alliance's fleets: [hull, how many, the others]
  const fleet = (name, n, rest, days, places, hour, late) => days.forEach((d, x) => {
    const t0 = today - d * DAY + (hour + x % 3) * HOUR + (x * 17 % 50) * 60000, sys = places[x % places.length], line = [];
    if (t0 > Date.now() - 3 * HOUR) return;
    const crew = NAMES.map((_, i) => ID0 + i).slice(8).sort(() => rnd() - 0.5);   // others each time: pilots always seen together would pass for one player's
    for (let i = 0; i < n - x % 2; i++) line.push([crew.pop(), name]);
    rest.forEach((s) => line.push([s === 'Monitor' ? (x % 3 === 2 ? MARSH : HALE) : crew.pop(), s]));
    for (let k = 0; k < 6; k++) one(t0 + k * 70000, sys, foe((k + x) % 12, foeShips[(k * 3 + x) % 11]), line.filter(() => rnd() < 0.93).map(([i, s]) => own(i, s, s === name ? 1200 + Math.round(rnd() * 900) : s === 'Monitor' || /Guardian|Basilisk/.test(s) ? 0 : 150)), 9e7 + rnd() * 2e8);
    if (x % late === 0) loss(t0 + 200000, sys, line[2][0], name, name === 'Ishtar' ? 3.6e8 : 1.1e8, 9);
  });
  fleet('Ishtar', 12, ['Guardian', 'Guardian', 'Onyx', 'Sabre', 'Damnation', 'Monitor'], [2, 5, 7, 11, 14, 17, 20, 23, 27, 30, 34, 38, 42, 47, 52], ['Amamake', 'Tama', 'Huola'], 18, 3);
  fleet('Drake', 12, ['Basilisk', 'Basilisk', 'Arazu', 'Vulture', 'Sabre', 'Monitor'], [4, 9, 16, 21, 28, 33, 40, 45, 50], ['Auga', 'Amamake', 'Tama'], 18, 3);
  // the pilot's own small fights, most of them with the second pilot
  for (let x = 0; x < 58; x++) {
    const t = today - (1 + x) * DAY + (17 + Math.floor(rnd() * 5)) * HOUR + Math.floor(rnd() * 55) * 60000, sys = pick(['Amamake', 'Amamake', 'Amamake', 'Auga', 'Siseide', 'Vard', 'Kourmonen']);
    const ship = pick(['Sabre', 'Sabre', 'Sabre', 'Loki', 'Loki', 'Stiletto']), gang = [[MIRA, ship]];
    if (rnd() < 0.7) gang.push([CINDER, rnd() < 0.72 ? 'Guardian' : 'Falcon']);
    if (rnd() < 0.5) gang.push([ID0 + 8 + Math.floor(rnd() * 80), pick(['Vagabond', 'Cynabal', 'Retribution'])]);
    if (rnd() < 0.25) gang.push([ID0 + 8 + Math.floor(rnd() * 80), 'Hecate']);
    for (let k = 0; k < 1 + x % 3; k++) one(t + k * 160000, sys, foe((x + k * 5) % 12, foeShips[(x * 7 + k) % 11]), gang.map(([i, s], n) => own(i, s, /Guardian|Falcon/.test(s) ? 0 : 5200 - n * 900)), 3e7 + rnd() * 2.4e8);
    if (x % 8 === 3) loss(t + 600000, sys, MIRA, ship, ship === 'Loki' ? 6.4e8 : ship === 'Sabre' ? 9.8e7 : 4.1e7, 5);
  }
  // and what their friends do without them
  for (let x = 0; x < 130; x++) {
    const t = today - (1 + x % 59) * DAY + (12 + Math.floor(rnd() * 11)) * HOUR + Math.floor(rnd() * 59) * 60000, a = ID0 + 4 + x % 13, gang = [[a, pick(['Vagabond', 'Cynabal', 'Hecate', 'Kikimora'])]];
    if (x % 3) gang.push([ID0 + 17 + Math.floor(rnd() * 70), pick(['Vagabond', 'Svipul', 'Retribution'])]);
    one(t, pick(Object.keys(SYS)), foe(x % 12, foeShips[x % 11]), gang.map(([i, s]) => own(i, s, 4100)), 3e7 + rnd() * 9e7);
  }
  mails.sort((a, b) => b.killmail_time < a.killmail_time ? -1 : 1);
  return mails;
}
const about = (kind, id) => killmails().filter((k) => [k.victim].concat(k.attackers).some((p) => p[kind] === id));

const born = (id) => id === MIRA ? '2014-06-21T17:05:00Z' : id === CINDER ? '2018-02-11T19:40:00Z' : new Date(Date.UTC(2009 + id * 7 % 14, id * 5 % 12, 1 + id * 11 % 27, id * 13 % 24, id * 17 % 60)).toISOString();
function stats(kind, id) {
  const l = about(kind, id), lab = (n, a, b) => ({ [n]: { shipsDestroyed: a, shipsLost: b } });
  const big = id === ALLY, d = big ? 8420 : id === MIRA ? 876 : 212, x = big ? 3110 : id === MIRA ? 124 : 31, months = {};
  for (let i = 5; i >= 0; i--) { const t = new Date(); t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() - i); months[t.toISOString().slice(0, 7).replace('-', '')] = { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, shipsDestroyed: Math.round(d / 40 * (1 + i % 3 / 4)), shipsLost: Math.round(x / 40 * (1 + i % 2)) }; }
  const activity = { max: 60 };
  for (let w = 0; w < 7; w++) { activity[w] = {}; for (let h = 16; h < 24; h++) activity[w][h] = [6, 14, 38, 52, 60, 31, 12, 5][h - 16] + w; }
  return { type: kind.replace('_id', 'ID'), id, shipsDestroyed: d, shipsLost: x, iskDestroyed: big ? 2.9e12 : id === MIRA ? 9.4e10 : 2.1e10, iskLost: big ? 8.1e11 : id === MIRA ? 7.1e9 : 3.3e9, soloKills: big ? 402 : 71, soloLosses: big ? 288 : 22,
    dangerRatio: 86, gangRatio: 78, avgGangSize: big ? 14.2 : 4.1, months, activity, groups: {}, topAllTime: [{ type: 'ship', data: [{ kills: 301, shipTypeID: T.Sabre }, { kills: 214, shipTypeID: T.Loki }, { kills: 118, shipTypeID: T.Stiletto }] }],
    labels: Object.assign(lab('tz:eu', d * 0.86, x * 0.8), lab('tz:use', d * 0.14, x * 0.2), lab('loc:lowsec', d * 0.92, x * 0.9), lab('loc:nullsec', d * 0.08, x * 0.1), lab('solo', d * 0.08, x * 0.2), lab('#:2+', d * 0.5, x * 0.3), lab('#:5+', d * 0.3, x * 0.3), lab('#:10+', d * 0.12, x * 0.2)),
    activepvp: { kills: { type: 'Total Kills', count: l.filter((k) => Date.now() - Date.parse(k.killmail_time) < 7 * DAY).length } },
    info: big ? { type: 'allianceID', id, name: NAME[ALLY], ticker: 'HRWC', memberCount: 412, corpCount: 6, date_founded: '2019-04-02T18:20:00Z' }
      : { type: 'characterID', id, name: NAME[id], corporationID: id <= ID0 + 14 ? CORP : CORP2, allianceID: ALLY, secStatus: -4.2, birthday: born(id) } };
}

const ASSETS = [[44992, 120], [40520, 1], [638, 2], [22544, 1], [20187, 0], [62576, 9000], [9848, 1200], [33474, 6], [2048, 40], [20353, 12], [34, 2100000], [17738, 1, 60008494], [22456, 1, 60008494], [209, 9000, 60008494], [12005, 1, 60011866], [16673, 21000, 60011866], [3841, 14, 60004588], [24702, 2, 60004588]]
  .filter((r) => r[1]).map(([type_id, quantity, location_id], i) => ({ item_id: 5000000 + i, type_id, quantity, location_id: location_id || HUB, location_type: 'station', location_flag: 'Hangar', is_singleton: false }));
const SCOPES = ['publicData', 'esi-assets.read_assets.v1', 'esi-wallet.read_character_wallet.v1', 'esi-universe.read_structures.v1', 'esi-markets.read_character_orders.v1'];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
// a face by its id: background, light, head and hair all differ, or the analysis would take two pilots for one player's
const face = (id) => {
  const n = (k, m) => (id * k + (id % 7) * 13) % m, hue = n(67, 360), x = 24 + n(5, 17), y = 20 + n(11, 9), r = 9 + n(3, 5), dark = n(29, 26);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" gradientTransform="rotate(${n(41, 360)} .5 .5)"><stop stop-color="hsl(${hue} 26% ${12 + dark}%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 20% ${40 - dark}%)"/></linearGradient></defs>`
    + `<rect width="64" height="64" fill="url(#g)"/><path d="M${x - 22} 64c0-${12 + n(7, 8)} 10-${22 + n(7, 6)} 22-${22 + n(7, 6)}s22 8 22 ${24 + n(7, 6)}z" fill="hsl(${(hue + 160) % 360} 18% ${26 + n(17, 30)}%)"/><circle cx="${x}" cy="${y}" r="${r}" fill="hsl(${hue} 24% ${46 + n(19, 24)}%)"/>`
    + `<path d="M${x - r - 1} ${y + n(23, 14) - 2}c0-${r + 10} ${2 * r + 2}-${r + 10} ${2 * r + 2} 0c-${n(31, 9) + 2}-${r} -${r}-${r - 2} -${2 * r + 2} 0z" fill="hsl(${(hue + 200) % 360} 22% ${14 + n(37, 34)}%)"/></svg>`;
};
const sign = (hue) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="hsl(${hue} 20% 16%)"/><path d="M32 8l6 17 18 1-14 11 5 18-15-10-15 10 5-18L8 26l18-1z" fill="hsl(${hue} 34% 62%)"/></svg>`;

const keep = () => ({ sso: { cur: DEMO, chars: [{ id: DEMO, name: NAME[DEMO], rt: 'x', scp: SCOPES }], extra: SCOPES.slice(1) } });
// the character's worth on the last thirty days, for the line on the assets page
const worth = () => Array.from({ length: 31 }, (_, i) => {
  const d = new Date(Date.now() - (31 - i) * DAY), v = 2.05e9 + 1.15e9 * (1 - Math.cos(i / 31 * Math.PI)) / 2 + 9e7 * Math.sin(i / 2.7);
  return { d: d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), c: { [DEMO]: [Math.round(v), Math.round(2.4e8 + 2.3e6 * i)] } };
});
const tier = (level) => [{ kind: 'character', id: DEMO, name: 'Demo', tier: level, from: '2020-01-01' }];

async function route(ctx, clientId) {
  const json = (r, body, more) => r.fulfill({ status: 200, contentType: 'application/json', headers: Object.assign({ 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', expires: new Date(Date.now() + HOUR).toUTCString(), 'x-pages': '1' }, more), body: JSON.stringify(body) });
  const mine = (id) => !!NAME[id];
  await ctx.route(/login\.eveonline\.com\/v2\/oauth\/token/, (r) => json(r, { access_token: 'h.' + b64({ sub: 'CHARACTER:EVE:' + DEMO, name: NAME[DEMO], aud: [clientId, 'EVE Online'], iss: 'https://login.eveonline.com', exp: Date.now() / 1000 + 1200, scp: SCOPES }) + '.s', refresh_token: 'x', expires_in: 1199 }));
  await ctx.route(/images\.evetech\.net\/(characters|corporations|alliances)\/\d+/, (r) => {
    const m = /(characters|corporations|alliances)\/(\d+)/.exec(r.request().url()), hue = (+m[2] * 67) % 360;
    return mine(m[2]) ? r.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: m[1] === 'characters' ? face(+m[2] - ID0 + 1) : sign(hue) }) : r.continue();
  });
  await ctx.route(/^https:\/\/zkillboard\.com\/(api|autocomplete)\//, (r) => {
    const u = r.request().url(), m = /(characterID|corporationID|allianceID)\/(\d+)\//.exec(u);
    if (!m) return /autocomplete/.test(u) ? json(r, []) : r.continue();
    if (!mine(m[2])) return r.continue();
    const kind = m[1].replace('ID', '_id'), id = +m[2];
    if (/\/stats\//.test(u)) return json(r, stats(kind, id));
    const page = +(/page\/(\d+)/.exec(u) || [0, 1])[1], ship = +(/shipTypeID\/(\d+)/.exec(u) || [])[1];
    let l = about(kind, id);
    if (/losses/.test(u)) l = l.filter((k) => k.victim[kind] === id);
    if (ship) l = l.filter((k) => [k.victim].concat(k.attackers).some((p) => p[kind] === id && p.ship_type_id === ship));
    return json(r, l.slice((page - 1) * 200, page * 200));
  });
  await ctx.route(/^https:\/\/esi\.evetech\.net\//, async (r) => {
    const q = r.request(), u = new URL(q.url()), at = u.pathname.replace(/^\/(latest|v\d+)/, '').replace(/\/$/, ''), m = /^\/(characters|corporations|alliances)\/(\d+)(?:\/(.*))?$/.exec(at);
    if (q.method() === 'OPTIONS') return r.continue();
    if (at === '/universe/ids') {
      const hit = JSON.parse(q.postData()).map((n) => Object.keys(NAME).find((k) => NAME[k].toLowerCase() === String(n).toLowerCase())).filter(Boolean).map((k) => ({ id: +k, name: NAME[k] }));
      return hit.length ? json(r, { characters: hit.filter((x) => x.id > 1e9), corporations: hit.filter((x) => x.id < 99e6), alliances: hit.filter((x) => x.id >= 99e6 && x.id < 1e8) }) : r.continue();
    }
    if (at === '/universe/names') {
      const ids = JSON.parse(q.postData()), rest = ids.filter((i) => !mine(i)), got = ids.filter(mine).map((i) => ({ id: i, name: NAME[i], category: i > 1e9 ? 'character' : i >= 99e6 ? 'alliance' : 'corporation' }));
      if (got.length && rest.length) { const x = await r.fetch({ postData: JSON.stringify(rest) }).then((y) => y.json()).catch(() => []); got.push(...(Array.isArray(x) ? x : [])); }
      return got.length ? json(r, got) : r.continue();
    }
    if (at === '/characters/affiliation') return json(r, JSON.parse(q.postData()).filter(mine).map((i) => (i === DEMO ? { character_id: i, corporation_id: HOME } : { character_id: i, corporation_id: CORP, alliance_id: ALLY })));
    if (!m || !mine(m[2])) return r.continue();
    const id = +m[2], x = m[3];
    if (m[1] === 'alliances') return json(r, { name: NAME[id], ticker: GROUPS[id][1], date_founded: '2019-04-02T18:20:00Z', executor_corporation_id: CORP, creator_id: HALE, creator_corporation_id: CORP });
    if (m[1] === 'corporations') return json(r, { name: NAME[id], ticker: GROUPS[id][1], member_count: 74, alliance_id: id < 98999910 ? ALLY : undefined, ceo_id: HALE, creator_id: HALE, tax_rate: 0.1 });
    if (x === 'corporationhistory') return json(r, [{ corporation_id: CORP, record_id: 2, start_date: id === MIRA || id === CINDER ? '2022-03-05T18:12:00Z' : new Date(Date.UTC(2020 + id % 5, id * 7 % 12, 1 + id * 11 % 27, id * 5 % 24, id * 29 % 60)).toISOString() }, { corporation_id: 1000168, record_id: 1, start_date: born(id) }]);
    if (x === 'assets') return json(r, ASSETS);
    if (x === 'wallet') return json(r, 312450000);
    if (x) return json(r, []);
    return json(r, { name: NAME[id], corporation_id: id === DEMO ? HOME : id >= FOE0 ? (id < FOE0 + 6 ? FOE : FOE2) : id <= ID0 + 14 ? CORP : CORP2, alliance_id: id < FOE0 ? ALLY : undefined, birthday: born(id), security_status: -4.2, bloodline_id: 1, race_id: 1, gender: 'female' });
  });
}

// a game log of a small fight in Tama two days ago, as the client writes it
function gamelog() {
  seed = 11;
  const base = Math.floor(Date.now() / DAY) * DAY - 5 * DAY + 19.7 * HOUR, lines = [];
  const at = (s) => { const d = new Date(base + s * 1000).toISOString(); return `[ ${d.slice(0, 10).replace(/-/g, '.')} ${d.slice(11, 19)} ]`; };
  const hit = (s, n, dir, who, w) => lines.push([s, `${at(s)} (combat) <color=${dir === 'to' ? '0xff00ffff' : '0xffcc0000'}><b>${n}</b> <color=0x77ffffff><font size=10>${dir}</font> <b><color=0xffffffff>${who}</b><font size=10><color=0x77ffffff> - ${w} - ${pick(['Hits', 'Hits', 'Penetrates', 'Smashes', 'Grazes'])}`]);
  const WHO = ['Garrick Sloane[RPSH](Vagabond)', 'Nell Hathor[RPSH](Sabre)', 'Ivo Brandt[RPSH](Cynabal)'];
  for (let s = 0; s < 168; s += 4) {
    const wave = 1 + Math.sin(s / 11) * 0.45;
    hit(s, Math.round((560 + rnd() * 420) * wave), 'to', WHO[s < 62 ? 0 : s < 104 ? 1 : 2], '425mm AutoCannon II');
    if (s % 8 === 0) hit(s + 1, Math.round((380 + rnd() * 260) * (1.6 - wave * 0.4)), 'from', WHO[0], '220mm Vulcan AutoCannon II');
    if (s > 20) hit(s + 2, Math.round(220 + rnd() * 330), 'from', WHO[s % 12 === 0 ? 1 : 2], s % 12 === 0 ? '150mm Light AutoCannon II' : 'Dual 180mm AutoCannon II');
    if (s > 24 && s % 6 < 3) lines.push([s + 3, `${at(s + 3)} (combat) <color=0xffccff66><b>${Math.round(330 + rnd() * 50)}</b><color=0x77ffffff><font size=10> remote armor repaired by </font><b><color=0xffffffff>Talvek Cinder[VDTC](Guardian)</b><color=0x77ffffff><font size=10> - Medium Remote Armor Repairer II</font>`]);
  }
  for (const s of [2, 14, 26, 38]) lines.push([s, `${at(s)} (combat) Warp scramble attempt from ${WHO[1]} to you!`]);
  for (const s of [50, 62, 74, 86, 98]) lines.push([s, `${at(s)} (combat) Warp disruption attempt from you to ${WHO[2]}!`]);
  lines.sort((a, b) => a[0] - b[0]);
  const day = new Date(base).toISOString().slice(0, 10);
  return { name: day.replace(/-/g, '') + '_190000_' + MIRA + '.txt', mimeType: 'text/plain', buffer: Buffer.from(['-'.repeat(60), '  Gamelog', '  Listener: Mira Talvek', `  Session Started: ${day.replace(/-/g, '.')} 19:00:00`, '-'.repeat(60),
    `${at(-40)} (None) Jumping from Nourvukaiken to Tama`].concat(lines.map((l) => l[1])).join('\r\n')) };
}
module.exports = { route, keep, tier, worth, gamelog, killmails, PILOT: NAMES[0], GROUP: GROUPS[ALLY][0], CHAR: DEMO };
