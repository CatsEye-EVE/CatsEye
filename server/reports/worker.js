/* The store for what players report in the pilot analysis: "B-1 is an alt of B", "B is an FC, a tackler, a hauler, a
   streamer" and the other roles in KINDS. One file without packages, so it can be pasted into Cloudflare's editor as it is; it needs a D1
   database bound as DB and makes its own tables.

   Who reports: a character signed in with EVE. The page sends a short-lived EVE access token that carries the scope
   publicData and nothing else (app/sso.js proof()); CCP's signature on it is checked here with CCP's public keys, then the
   token is forgotten. A token that could read anything private is refused, so nobody can hand one over by mistake.
   What is kept: the reporter's character id, who and what was reported, the day, and the numbers the check found. No
   name, no address, no token. Only the owner can read it; a reporter hears whether it was kept and how many are left today.

   Nothing here is shown to other players, and nothing here is proof. The numbers come from the reporter's browser, which
   can be made to say anything, so they only sort (sort()): the owner's page checks again by itself (/owner/check), and
   tools/reports-lab.js reads the public records anew before it counts an entry.

   The second thing here: the short links of an analysis (link()). The page hands over the packed first page of a result, the
   same text a long link carries in its address (app/opshare.js), and gets six characters for it. Nobody signs in for that,
   and nothing about who asked is kept: the address counts in memory only, for the limit of one day. Whoever has the six
   characters can read the text; it is no more than what the long link shows. After LIMIT.keep days a link is deleted.

   The third: how many use the app each day (come()). A device says once a day "one more" (app/daily.js) with the day, web or app, the
   page language, the version, whether it is its first time ever, this month or this week, and the number the online counter
   shows. Only sums for each day are kept; nothing says which device it was, so nobody can be followed from day to day. The
   address counts in memory only, for the limit of one day. The owner alone reads the sums (app/admin-days.js). */

const OWNER = 2115848793;                                  // Enso Mighty (public: app/sso.js PLAN)
const CLIENT = 'ba0bf39e7e7245c2a1ebd19695489560';         // the app's public client id (app/sso.js)
const JWKS = 'https://login.eveonline.com/oauth/jwks';
const KNOWN = 'https://catseye-eve.github.io/CatsEye/data/known.js';
const PLAIN = 'publicData';                                // the only scope a reporter's token may have
// The owner's own login for this list asks for one harmless scope more. A plain token is also what a member of a locked room
// is shown (app/roomlock.js), so a plain token of the owner's must not open the list to that member
const MINE = 'esi-ui.write_waypoint.v1';

const KINDS = ['alt', 'fc', 'lc', 'media', 'cap', 'tackle', 'dic', 'skirm', 'boost', 'logi', 'ewar', 'bomber', 'blops', 'cyno', 'scout', 'haul', 'jf', 'roll', 'camp', 'gank', 'rat', 'mine'];
const BLIND = ['lc', 'roll'];                              // no killmail can show these: only the owner's word settles them
/* When the killmails show a role: [on how many (rd: days, kills or losses), out of all (al), the least share]. The same table
   stands in app/optell.js, for what the reporter reads. How many of 1,999 random pilots pass each: server/reports/README.md */
const ROLE = { tackle: [3, 0.33], dic: [3, 0.1], skirm: [10, 0.6], boost: [2, 0.05], logi: [3, 0.15], ewar: [3, 0.2], bomber: [3, 0.1], blops: [3, 0.05], cyno: [2, 0], scout: [3, 0.15], haul: [2, 0], jf: [1, 0], camp: [10, 0.4], gank: [3, 0], rat: [3, 0], mine: [3, 0] };
// day: for one character. An alt is one, and so are all the roles of one pilot together (roles: how many at most)
// links, linksOne: new short links a day, in all and from one address. token: characters of one. keep: days
const LIMIT = { day: 10, all: 1000, items: 15, roles: 5, body: 16384, page: 100, export: 5000, links: 1000, linksOne: 40, token: 2400, keep: 365 };
const DAY = 86400000, TURN = 11 * 3600000;                 // the day turns at downtime, as everywhere in the analysis

// ---------- sorting: valid, hold or bad ----------
// signs of one owner, as app/opmbx.js names them. twice: enough by itself there as well
const HARD = ['said', 'made', 'join', 'joins', 'bio', 'face', 'died', 'follow', 'sync', 'twin', 'box'], SOFT = ['name', 'kin', 'fit', 'day', 'via'];
const TWICE = ['said', 'joins'];
// foe: days on which one shot the other. split: times both did damage in two systems within 90 seconds. Measured on 45 days
// of all public killmails (2026-12-24): of 500 pairs who fought each other on 3+ days 19 carry a sure owner sign (joined
// corporations in the same two minutes on two dates, born within ten minutes, named in a bio), which keeps them out of "bad".
// Fewer days say nothing: 18 of 121 pairs of one owner had shot each other at least once. Of pairs often on one killmail
// 3 of 111 with 3+ splits carry such a sign, 118 of 589 of the others.
const CLASH = { foe: 3, split: 3 };
const NUM = { d: 4000, n: 100000, foe: 4000, split: 1000, a: 1000, b: 1000, kl: 100000, lo: 10000, fl: 4000, lg: 4000, cp: 100000, rd: 100000, al: 100000, ls: 100000 };
const FLAG = ['bio', 'known', 'miss'];

function clean(kind, ev) {   // the numbers of the check, nothing else gets in
  const o = {}, x = ev && typeof ev === 'object' ? ev : {};
  for (const k of Object.keys(NUM)) { const v = Math.floor(+x[k]); if (v > 0) o[k] = Math.min(v, NUM[k]); }
  for (const k of FLAG) if (x[k]) o[k] = 1;
  if (kind === 'alt') {
    o.s = (Array.isArray(x.s) ? x.s : []).filter((s, i, l) => (HARD.includes(s) || SOFT.includes(s)) && l.indexOf(s) === i);
    if (x.lv === 'high' || x.lv === 'maybe') o.lv = x.lv;
  }
  return o;
}
/* What the numbers say. An alt that nothing points to is no nonsense: the alts the estimate misses are what this store is
   for, so those wait ("hold") and are looked at again. Only two characters who plainly are two people are "bad": they fight
   each other on several days, or are in two places at once again and again, and no sign says otherwise. A commander can sit
   in any hull and a logi FC leaves no trace that says so, so nothing about a role is ever "bad". */
function sort(kind, ev) {
  if (kind === 'alt') {
    const hard = ev.s.filter((s) => HARD.includes(s)), like = ev.s.includes('name') || ev.s.includes('kin');
    const n = hard.length + (hard.some((s) => TWICE.includes(s)) ? 1 : 0), strong = ev.lv === 'high' || n >= 2 || (n && like);
    const clash = (ev.foe || 0) >= CLASH.foe ? 'foe' : (ev.split || 0) >= CLASH.split ? 'split' : '';
    if (clash) return strong ? ['hold', 'mixed'] : n || ev.lv ? ['hold', 'mixed'] : ['bad', clash];
    if (strong) return ['valid', 'signs'];
    return ['hold', n || like || ev.lv || ev.s.length ? 'some' : 'none'];
  }
  if (kind === 'fc') return ev.known || ev.lo || (ev.kl || 0) >= 3 ? ['valid', 'signs'] : ['hold', ev.kl ? 'some' : 'none'];
  if (kind === 'media') return ev.known || ev.bio ? ['valid', 'signs'] : ['hold', 'none'];
  if (kind === 'cap') return ev.cp ? ['valid', 'signs'] : ['hold', 'none'];
  const R = ROLE[kind], n = ev.rd || 0;
  if (R) {   // ls: ships of that class ever lost, which zKillboard counts further back than the killmails read
    if ((n >= R[0] && n >= R[1] * (ev.al || 0)) || (ev.ls || 0) >= R[0]) return ['valid', 'signs'];
    return ['hold', n || ev.ls ? 'some' : 'none'];
  }
  return ['hold', (ev.lg || 0) >= 3 ? 'some' : 'none'];    // lc: flying logi is no proof of leading it
}

// ---------- how far a reporter can be trusted ----------
/* From all of a reporter's own entries, worked out anew each time: 50 to begin with. Up with entries that hold, down with
   two people who fight each other, well-known pilots named here and there, one character named as the alt of many, and
   many at once about different pilots. "Nothing found" alone costs nothing. One mistake never brings anyone under MUTED;
   under it none of their entries counts for the learning, and nobody tells them. Two friends taken for one player (split) is
   an honest mistake: the entry is out, the trust stays. A role the owner calls wrong costs half of a wrong alt: whoever met
   a pilot once may take them for a tackler. rows: {kind, who, cand, state, why, at, fame} */
const TRUST = { start: 50, valid: 8, up: 40, bad: 20, role: 10, fame: 12, wide: 15, burst: 25 }, MUTED = 30, WIDE = 3, BURST = { ms: 600000, n: 8, who: 3 };
// one thing said about a pilot: an alt each, and all roles of the pilot together, so ticking five boxes weighs like one
const unit = (r) => (r.kind === 'alt' ? 'a' + r.who + ':' + r.cand : 'r' + r.who), units = (l) => new Set(l.map(unit)).size;
function trust(rows) {
  const flags = {}, wrong = rows.filter((r) => r.state === 'bad' && r.why === 'foe'), off = new Set(wrong.map(unit)), bad = off.size, got = units(rows.filter((r) => r.state === 'valid' && !off.has(unit(r))));
  const empty = rows.filter((r) => r.state !== 'valid' && r.why !== 'some' && r.why !== 'mixed');
  let t = TRUST.start + Math.min(TRUST.up, got * TRUST.valid) - [...off].reduce((n, u) => n + (u[0] === 'a' ? TRUST.bad : TRUST.role), 0);
  if (bad) flags.foe = bad;
  const alts = empty.filter((r) => r.kind === 'alt'), fame = new Set(alts.filter((r) => r.fame).map((r) => r.cand + ':' + r.who)).size;
  if (fame > 1) { t -= (fame - 1) * TRUST.fame; flags.fame = fame; }   // the first may be meant
  const by = {}; alts.forEach((r) => { (by[r.cand] = by[r.cand] || new Set()).add(r.who); });
  const wide = Object.values(by).filter((s) => s.size >= WIDE).length;
  if (wide) { t -= wide * TRUST.wide; flags.wide = wide; }
  const once = new Set(), at = empty.slice().sort((a, b) => a.at - b.at).filter((r) => !once.has(unit(r)) && once.add(unit(r))); let burst = 0;
  for (let i = 0; i + BURST.n <= at.length;) {
    const l = at.slice(i, i + BURST.n);
    if (l[BURST.n - 1].at - l[0].at <= BURST.ms && new Set(l.map((r) => r.who)).size >= BURST.who) { burst++; i += BURST.n; } else i++;
  }
  if (burst) { t -= burst * TRUST.burst; flags.burst = burst; }
  return { t: Math.max(0, Math.min(100, t)), flags };
}
// does an entry count for the learning? Agreement of several reporters is never asked: one person has many characters
function counts(state, own, t) { return own ? own === 'valid' : state !== 'bad' && t >= MUTED; }

// ---------- CCP's word for who is asking ----------
function b64(s) { s = String(s || '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); }
class Refuse extends Error { constructor(status, code) { super(code); this.status = status; } }
let keys = { at: 0, list: [] };
async function ccpKeys(kid, now, get) {
  const have = () => keys.list.find((k) => k.kid === kid);
  // asked again after an hour, or for a key nobody has seen, at most once a minute
  if (now - keys.at > 3600000 || (!have() && now - keys.at > 60000)) {
    const r = await get(JWKS), j = r.ok ? await r.json() : null;
    if (j && Array.isArray(j.keys)) keys = { at: now, list: j.keys }; else if (!have()) throw new Refuse(503, 'keys');
  }
  return have();
}
async function pilot(req, now, get) {
  const m = /^Bearer ([\w-]{10,2000}\.[\w-]{10,6000}\.[\w-]{10,2000})$/.exec(req.headers.get('Authorization') || '');
  if (!m) throw new Refuse(401, 'login');
  const p = m[1].split('.'); let head, c;
  try { head = JSON.parse(new TextDecoder().decode(b64(p[0]))); c = JSON.parse(new TextDecoder().decode(b64(p[1]))); } catch (e) { throw new Refuse(401, 'login'); }
  const alg = head.alg === 'RS256' ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } : head.alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256' } : null;
  // what is said in the token first: it costs nothing, and an old or foreign token needs no key
  const aud = [].concat(c.aud || []), id = /^CHARACTER:EVE:(\d+)$/.exec(String(c.sub || '')), scp = [].concat(c.scp || []);
  if (!alg || !id || !/^(https:\/\/)?login\.eveonline\.com\/?$/.test(String(c.iss || '')) || !aud.includes(CLIENT) || !aud.includes('EVE Online')) throw new Refuse(401, 'login');
  if (!(c.exp * 1000 > now)) throw new Refuse(401, 'old');
  if (!scp.length || scp.some((s) => s !== PLAIN && s !== MINE)) throw new Refuse(403, 'scope');
  const k = await ccpKeys(head.kid, now, get);
  if (!k || (k.alg && k.alg !== head.alg)) throw new Refuse(401, 'login');
  const jwk = { kty: '' }; for (const f of ['kty', 'n', 'e', 'crv', 'x', 'y']) if (k[f] != null) jwk[f] = k[f];
  const key = await crypto.subtle.importKey('jwk', jwk, alg, false, ['verify']);
  if (!await crypto.subtle.verify(alg.name === 'ECDSA' ? { name: 'ECDSA', hash: 'SHA-256' } : alg, key, b64(p[2]), new TextEncoder().encode(p[0] + '.' + p[1]))) throw new Refuse(401, 'login');
  return { id: +id[1], owner: +id[1] === OWNER && scp.includes(MINE) };
}

// ---------- well-known pilots: the app's own public list of FCs and streamers ----------
let fame = { at: 0, set: new Set() };
async function famous(now, get) {
  if (now - fame.at < DAY) return fame.set;
  try {
    const t = await (await get(KNOWN)).text(), m = /WC_KNOWN\s*=\s*(\{[\s\S]*\})/.exec(t), k = m && JSON.parse(m[1]);
    if (k) fame = { at: now, set: new Set((k.fc || []).concat(Object.keys(k.media || {})).map(Number)) };
  } catch (e) { fame.at = now - DAY + 600000; }   // without the list nobody is well known; asked again in ten minutes
  return fame.set;
}

// ---------- the store ----------
const TABLES = [
  `CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, day INTEGER NOT NULL, by INTEGER NOT NULL, kind TEXT NOT NULL,
    who INTEGER NOT NULL, cand INTEGER NOT NULL, ev TEXT NOT NULL, state TEXT NOT NULL, why TEXT NOT NULL, fame INTEGER NOT NULL DEFAULT 0,
    ck TEXT, ckat INTEGER NOT NULL DEFAULT 0, own TEXT NOT NULL DEFAULT '', UNIQUE (by, kind, who, cand))`,
  'CREATE TABLE IF NOT EXISTS retries (id INTEGER PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE, at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS entries_day ON entries (day, by)',
  'CREATE INDEX IF NOT EXISTS entries_state ON entries (state, id)',
  'CREATE TABLE IF NOT EXISTS people (id INTEGER PRIMARY KEY, trust INTEGER NOT NULL, flags TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS links (code TEXT PRIMARY KEY, token TEXT NOT NULL, at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS links_at ON links (at)',
  'CREATE TABLE IF NOT EXISTS days (day INTEGER, app TEXT, lang TEXT, ver TEXT, first INTEGER, n INTEGER NOT NULL, PRIMARY KEY (day, app, lang, ver, first)) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS hours (day INTEGER, hour INTEGER, seen INTEGER, n INTEGER NOT NULL, PRIMARY KEY (day, hour, seen)) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS stops (day INTEGER PRIMARY KEY, n INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS keys (k TEXT PRIMARY KEY, at INTEGER NOT NULL)'
];
const made = new WeakSet();
async function tables(db) { if (!made.has(db)) { await db.batch(TABLES.map((q) => db.prepare(q))); made.add(db); } }
const dayOf = (now) => Math.floor((now - TURN) / DAY);
const isPilot = (v) => Number.isInteger(v) && v >= 90000000 && v < 4000000000 && !(v >= 98000000 && v < 100000000);   // no corporation or alliance

async function rate(db, by) {
  const rows = (await db.prepare("SELECT kind, who, cand, CASE own WHEN '' THEN state ELSE own END AS state, CASE own WHEN 'bad' THEN 'foe' ELSE why END AS why, at, fame FROM entries WHERE by = ? ORDER BY id DESC LIMIT 500").bind(by).all()).results;
  if (!rows.length) { await db.prepare('DELETE FROM people WHERE id = ?').bind(by).run(); return; }
  const x = trust(rows);
  await db.prepare('INSERT INTO people (id, trust, flags) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET trust = excluded.trust, flags = excluded.flags').bind(by, x.t, JSON.stringify(x.flags)).run();
}
// what counts as one for the day: an alt, or the roles of one pilot (unit() above, for the database)
const UNIT = "CASE kind WHEN 'alt' THEN who || ':' || cand ELSE who || '' END";
async function used(db, by, day) { return (await db.prepare(`SELECT COUNT(DISTINCT ${UNIT}) AS n FROM entries WHERE day = ? AND by = ?`).bind(day, by).first()).n; }

async function report(db, me, b, now, get) {
  const who = b && b.who, items = b && Array.isArray(b.items) ? b.items : [];
  if (!isPilot(who) || !items.length || items.length > LIMIT.items) throw new Refuse(400, 'form');
  const list = items.map((x) => {
    const kind = x && x.kind, cand = kind === 'alt' ? x.cand : 0;
    if (!KINDS.includes(kind) || (kind === 'alt' && (!isPilot(cand) || cand === who))) throw new Refuse(400, 'form');
    const ev = clean(kind, x.ev); return { kind, cand, ev, sorted: sort(kind, ev) };
  });
  if (new Set(list.filter((x) => x.kind !== 'alt').map((x) => x.kind)).size > LIMIT.roles) throw new Refuse(400, 'form');
  const day = dayOf(now), stars = list.some((x) => x.kind === 'alt') ? await famous(now, get) : new Set();
  // the caps stand inside the statement, so ten requests at once cannot slip past them. The same entry again only brings
  // newer numbers: none when the records did not come (miss), and none once the owner's page has checked it
  const put = db.prepare(`INSERT INTO entries (at, day, by, kind, who, cand, ev, state, why, fame)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10 WHERE EXISTS (SELECT 1 FROM entries WHERE by = ?3 AND kind = ?4 AND who = ?5 AND cand = ?6)
      OR ((SELECT COUNT(DISTINCT ${UNIT}) FROM entries WHERE day = ?2 AND by = ?3 AND ${UNIT} <> ?12) < ${LIMIT.day} AND (SELECT COUNT(*) FROM entries WHERE day = ?2) < ${LIMIT.all}
        AND (?4 = 'alt' OR (SELECT COUNT(*) FROM entries WHERE by = ?3 AND who = ?5 AND kind <> 'alt') < ${LIMIT.roles}))
    ON CONFLICT (by, kind, who, cand) DO UPDATE SET ev = IIF(ckat + ?11, ev, excluded.ev), state = IIF(ckat + ?11, state, excluded.state), why = IIF(ckat + ?11, why, excluded.why)`);
  const done = await db.batch(list.map((x) => put.bind(now, day, me.id, x.kind, who, x.cand, JSON.stringify(x.ev), x.sorted[0], x.sorted[1], stars.has(x.cand) ? 1 : 0, x.ev.miss || 0, x.kind === 'alt' ? who + ':' + x.cand : String(who))));
  const kept = done.map((r) => (r.meta.changes ? 1 : 0));
  if (kept.some(Boolean)) await rate(db, me.id);
  // no word about how an entry was sorted, nor about trust: whoever plays the system would come back with a new character
  return { kept, left: Math.max(0, LIMIT.day - await used(db, me.id, day)) };
}

const row = (r) => ({ id: r.id, at: r.at, by: r.by, kind: r.kind, who: r.who, cand: r.cand, ev: JSON.parse(r.ev), state: r.state, why: r.why, own: r.own, ck: r.ck ? JSON.parse(r.ck) : null, ckat: r.ckat,
  self: r.by === r.who || r.by === r.cand ? 1 : 0, trust: r.trust, flags: r.flags ? JSON.parse(r.flags) : {}, use: counts(r.state, r.own, r.trust) ? 1 : 0 });
const ROWS = 'SELECT e.*, COALESCE(p.trust, 50) AS trust, p.flags FROM entries e LEFT JOIN people p ON p.id = e.by';

async function owner(db, path, b, now) {
  const id = Math.floor(+b.id) || 0, one = async () => { const r = await db.prepare(ROWS + ' WHERE e.id = ?').bind(id).first(); if (!r) throw new Refuse(404, 'gone'); return r; };
  if (path === 'list') {
    const st = ['valid', 'hold', 'bad'].includes(b.state) ? b.state : '', kind = KINDS.includes(b.kind) ? b.kind : '', before = Math.floor(+b.before) || Number.MAX_SAFE_INTEGER;
    const l = (await db.prepare(ROWS + " WHERE e.id < ?1 AND (?2 = '' OR CASE e.own WHEN '' THEN e.state ELSE e.own END = ?2) AND (?3 = '' OR e.kind = ?3) ORDER BY e.id DESC LIMIT " + (LIMIT.page + 1)).bind(before, st, kind).all()).results;
    const sum = (await db.prepare(`SELECT kind, CASE own WHEN '' THEN state ELSE own END AS state, COUNT(*) AS n FROM entries GROUP BY 1, 2`).all()).results;
    const quiet = (await db.prepare(`SELECT COUNT(*) AS n FROM people WHERE trust < ${MUTED}`).first()).n;
    return { list: l.slice(0, LIMIT.page).map(row), more: l.length > LIMIT.page, sum, quiet, muted: MUTED };
  }
  if (path === 'due') {   // waiting for the owner's page to look at them: never checked first, then those checked longest ago
    // Older workers also stamped checks that missed. Give other entries a turn before retrying.
    const l = (await db.prepare(ROWS + ` LEFT JOIN retries r ON r.id = e.id
      WHERE e.own = '' AND e.kind NOT IN ('${BLIND.join("', '")}')
      AND (e.ckat = 0 OR (e.state = 'hold' AND e.ckat < ?) OR json_extract(e.ck, '$.miss') = 1)
      AND (r.at IS NULL OR r.at <= ?) ORDER BY COALESCE(r.at, e.ckat), e.id LIMIT 20`).bind(now - 14 * DAY, now - DAY).all()).results;
    return { list: l.map(row) };
  }
  if (path === 'check') {
    const r = await one(), ev = clean(r.kind, b.ev);
    if (ev.miss) {
      await db.prepare('INSERT OR REPLACE INTO retries (id, at) VALUES (?, ?)').bind(id, now).run();
      return { entry: row(r) };
    }
    const s = sort(r.kind, ev);
    await db.batch([
      db.prepare('UPDATE entries SET ck = ?, ckat = ?, state = ?, why = ? WHERE id = ?').bind(JSON.stringify(ev), now, s[0], s[1], id),
      db.prepare('DELETE FROM retries WHERE id = ?').bind(id)
    ]);
    await rate(db, r.by); return { entry: row(await one()) };
  }
  if (path === 'set') {   // the owner's own word goes before every estimate; '' takes it back
    const r = await one(); if (!['', 'valid', 'bad'].includes(b.own)) throw new Refuse(400, 'form');
    await db.prepare('UPDATE entries SET own = ? WHERE id = ?').bind(b.own, id).run();
    await rate(db, r.by); return { entry: row(await one()) };
  }
  if (path === 'drop') {   // one entry, or everything a reporter ever sent
    const by = Math.floor(+b.by) || 0;
    if (by) { await db.batch([db.prepare('DELETE FROM entries WHERE by = ?').bind(by), db.prepare('DELETE FROM people WHERE id = ?').bind(by)]); return { ok: 1 }; }
    const r = await one(); await db.prepare('DELETE FROM entries WHERE id = ?').bind(id).run(); await rate(db, r.by); return { ok: 1 };
  }
  if (path === 'export') {   // for tools/reports-lab.js: who reported is replaced by a number that means nothing outside this file
    const l = (await db.prepare(ROWS + ' ORDER BY e.id DESC LIMIT ' + LIMIT.export).all()).results.map(row), n = new Map();
    return { v: 1, at: now, muted: MUTED, entries: l.map((x) => { if (!n.has(x.by)) n.set(x.by, n.size + 1); return { r: n.get(x.by), t: x.trust, at: dayOf(x.at), kind: x.kind, who: x.who, cand: x.cand, state: x.state, why: x.why, own: x.own, self: x.self, use: x.use, ck: x.ck ? 1 : 0 }; }) };
  }
  throw new Refuse(404, 'path');
}

// ---------- short links ----------
// Six characters without those that look alike (0 O, 1 l I) and without b, j and z, with which the long links begin
const SIGNS = 'acdefghikmnopqrstuvwxyABCDEFGHJKLMNPQRSTUVWXYZ23456789', CODE = /^[ac-ikm-yA-HJ-NP-Z2-9]{6}$/, PAGE = 'https://catseye-eve.github.io/d/#';
let from = { day: 0, n: new Map() };
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (v) => SIGNS[v % SIGNS.length]).join('');
async function link(db, b, ip, now, snapshot) {
  const t = snapshot ? JSON.stringify(card(b)) : b.t, day = dayOf(now);
  if (snapshot) {
    if (new TextEncoder().encode(t).length > 12000) throw new Refuse(413, 'form');
  } else if (typeof t !== 'string' || t.length < 20 || t.length > LIMIT.token || !/^[zj][\w-]+$/.test(t)) throw new Refuse(400, 'form');
  if (from.day !== day) from = { day, n: new Map() };
  const n = from.n.get(ip) || 0; if (n >= LIMIT.linksOne) throw new Refuse(429, 'day');
  if ((await db.prepare('SELECT COUNT(*) AS n FROM links WHERE at >= ?').bind(day * DAY + TURN).first()).n >= LIMIT.links) throw new Refuse(429, 'all');
  from.n.set(ip, n + 1);
  await db.prepare('DELETE FROM links WHERE at < ?').bind(now - LIMIT.keep * DAY).run();
  for (let i = 0; i < 5; i++) {   // a code that is taken already changes nothing, and another one is tried
    const c = newCode(); if ((await db.prepare('INSERT INTO links (code, token, at) VALUES (?, ?, ?) ON CONFLICT (code) DO NOTHING').bind(c, t, now).run()).meta.changes) return { c };
  }
  throw new Refuse(503, 'store');
}
// A public snapshot is deliberately separate from the opaque /l tokens. Only
// /s renders HTML. Never use a supplied URL for a link, an image or a redirect.
const SITE = 'https://catseye-eve.github.io/CatsEye/';
const CARDS = {
  ds: ['https://catseye-eve.github.io/d/', 'app'], ap: [SITE + 'appraisal.html', 'market'],
  route: [SITE + '#tool-measure', 'route'], ch: [SITE + '#chain', 'draw'],
  rp: [SITE + '#utab-pvp', 'kills'], lp: [SITE + '#utab-lp', 'market']
};
function card(b) {
  const bad = () => { throw new Refuse(400, 'form'); };
  const line = (s, n) => {
    if (typeof s !== 'string' || !s.trim() || s.length > n || /[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/.test(s)) bad();
    return s;
  };
  const { kind, lang, hash, at } = b;
  if (typeof kind !== 'string' || !Object.hasOwn(CARDS, kind) || !['ko','en','ru','ja','de','es','fr'].includes(lang) ||
      !Number.isSafeInteger(at) || at < 0 || at > 8640000000000000 || !Array.isArray(b.rows) || b.rows.length > 100) bad();
  if (typeof hash !== 'string' || (hash && !(kind === 'route' && /^#route=3\d{7}-3\d{7}(?:&v=3\d{7}(?:\.3\d{7}){0,49})?$/.test(hash)) &&
      !(kind === 'rp' && /^#rp=3\d{7}-\d{10}-\d{10}$/.test(hash)))) bad();
  return { kind, lang, at, hash, title: line(b.title, 80), summary: line(b.summary, 240), rows: b.rows.map(s => line(s, 500)),
    more: line(b.more, 80), make: line(b.make, 80) };
}
// Enforce the byte limit even if there is no Content-Length.
async function cardBody(req) {
  if (!req.body) throw new Refuse(400, 'form');
  const reader = req.body.getReader(), data = new Uint8Array(LIMIT.body);
  let n = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return new TextDecoder().decode(data.subarray(0, n));
    if (n + value.length > data.length) {
      reader.cancel().catch(() => {});
      throw new Refuse(413, 'form');
    }
    data.set(value, n);
    n += value.length;
  }
}
function cardPage(b, code) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const [tool, pic] = CARDS[b.kind], title = esc(b.title) + " · Cat’s Eye", time = new Date(b.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  const image = SITE + 'assets/brand/share/share-' + pic + '-' + (b.lang === 'ko' ? 'ko' : 'en') + '.jpg';
  const anchor = (href, label) => '<a target="_blank" rel="noopener noreferrer" href="' + esc(href) + '">' + esc(label) + '</a>';
  const html = `<!doctype html><html lang="${b.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta property="og:title" content="${title}"><meta property="og:site_name" content="Cat’s Eye">
<meta property="og:type" content="website"><meta property="og:url" content="https://catseye-reports.evecatseye.workers.dev/s/${code}">
<meta property="og:description" content="${esc(b.summary)} · ${time}"><meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<style>body{color-scheme:light dark;font:1rem/1.5 system-ui;max-width:42rem;margin:auto;padding:1rem;overflow-wrap:anywhere}h1{font-size:1.2rem;margin:0}li{padding:.3rem 0;border-bottom:1px solid #8886}ul{list-style:none;padding:0}footer{font-size:.75rem;margin-top:1.5rem}a{color:inherit}</style>
<h1>${title}</h1><small>${time}</small><p>${esc(b.summary)}</p>
<ul>${b.rows.map(s => '<li>' + esc(s) + '</li>').join('')}</ul>
${b.hash ? anchor(SITE + b.hash, b.more) + ' · ' : ''}${anchor(tool, b.make)}
<footer>EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide. All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all associated logos and designs are the intellectual property of CCP hf.</footer></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" } });
}
async function linked(db, c, now, snapshot = false) {
  const r = await db.prepare('SELECT token, at FROM links WHERE code = ?').bind(c).first();
  if (!r || r.at < now - LIMIT.keep * DAY || snapshot !== r.token.startsWith('{')) throw new Refuse(404, 'link');
  return snapshot ? cardPage(card(JSON.parse(r.token)), c) : { t: r.token };
}

// ---------- how many use the app each day ----------
/* The day is the owner's: it turns at midnight in Korea. one: from one address (or one home network of IPv6), so somebody
   who sends the same thing again and again adds no more than that; a dormitory or a phone network behind one address may lose a
   few. all: a day in all. rows: kinds of visitors a day, past which the version is no longer told apart. seen: the
   highest number of the online counter that is believed. key: days without a look after which a device logs in again */
const USE = { one: 20, all: 20000, rows: 300, seen: 5000, key: 90, keys: 10, span: 400 }, KST = 9 * 3600000;
const LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'], ROBOT = /(?<!cu)bot\b|crawl|spider|headless|lighthouse|preview/i;
const BUILDS = 8075;                                       // Microsoft's network: GitHub starts the app there to test each build
const homeDay = (now) => Math.floor((now + KST) / DAY);
const near = (ip) => (ip.includes(':') ? ip.split('::')[0].split(':').concat('0', '0', '0', '0').slice(0, 4).join(':') : ip);
let came = { day: 0, n: new Map() };
async function come(db, b, req, now) {
  const f = b.f, seen = b.n;
  if (!['web', 'app'].includes(b.a) || !LANGS.includes(b.l) || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(b.v) || !Number.isInteger(f) || f < 0 || f > 7) throw new Refuse(400, 'form');
  if (ROBOT.test(req.headers.get('User-Agent') || '') || (req.cf && req.cf.asn === BUILDS)) return { ok: 1 };
  const day = homeDay(now), ip = near(req.headers.get('CF-Connecting-IP') || ''); if (came.day !== day) came = { day, n: new Map() };
  const n = (came.n.get(ip) || 0) + 1; came.n.set(ip, n);
  if (n > USE.one) {   // noted once for each address, so a flood writes nothing
    if (n === USE.one + 1) await db.prepare('INSERT INTO stops (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1').bind(day).run();
    throw new Refuse(429, 'day');
  }
  const had = await db.prepare('SELECT COALESCE(SUM(n), 0) AS n, COUNT(*) AS kinds FROM days WHERE day = ?').bind(day).first();
  if (had.n >= USE.all) throw new Refuse(429, 'all');
  const put = [db.prepare('INSERT INTO days (day, app, lang, ver, first, n) VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT (day, app, lang, ver, first) DO UPDATE SET n = n + 1').bind(day, b.a, b.l, had.kinds < USE.rows ? b.v : '', f)];
  if (Number.isInteger(seen) && seen > 0 && seen <= USE.seen) put.push(db.prepare('INSERT INTO hours (day, hour, seen, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, hour, seen) DO UPDATE SET n = n + 1').bind(day, Math.floor((now + KST) % DAY / 3600000), seen));
  await db.batch(put); return { ok: 1 };
}
/* A key for the owner's device, so that a look at the sums needs no login each time. It opens the sums and nothing else;
   only its hash is kept here */
const hash = async (k) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k))), (x) => x.toString(16).padStart(2, '0')).join('');
async function newKey(db, now) {
  const k = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, '0')).join('');
  await db.batch([db.prepare('DELETE FROM keys WHERE at < ?').bind(now - USE.key * DAY), db.prepare('INSERT INTO keys (k, at) VALUES (?, ?)').bind(await hash(k), now),
    db.prepare('DELETE FROM keys WHERE k NOT IN (SELECT k FROM keys ORDER BY at DESC, k LIMIT ' + USE.keys + ')')]);
  return k;
}
async function hasKey(db, k, now) {
  const h = typeof k === 'string' && /^[0-9a-f]{64}$/.test(k) ? await hash(k) : '', r = h && await db.prepare('SELECT at FROM keys WHERE k = ?').bind(h).first();
  if (!r || r.at < now - USE.key * DAY) throw new Refuse(401, 'key');
  if (r.at < now - DAY) await db.prepare('UPDATE keys SET at = ? WHERE k = ?').bind(now, h).run();
}
/* The sums of the last b.days days; daily goes back two months at least, for this week and month and those before. first is
   1 (first time this week) + 2 (this month) + 4 (ever), so the first times of a week add up to its visitors. hours: the middle
   one of all numbers the counters showed in that hour, which one visitor who makes a number up does not move */
async function sums(db, b, now) {
  const today = homeDay(now), from = today - Math.max(1, Math.min(USE.span, Math.floor(+b.days) || 30)) + 1, q = async (s, ...v) => (await db.prepare(s).bind(...v).all()).results;
  const part = (k) => `SELECT '${k}' AS k, ${k} AS v, SUM(n) AS n FROM days WHERE day >= ?1 GROUP BY ${k}`;
  const [daily, parts, hours, stops, since] = await Promise.all([
    q('SELECT day, SUM(n) AS n, SUM(IIF(first & 1, n, 0)) AS week, SUM(IIF(first & 2, n, 0)) AS month, SUM(IIF(first & 4, n, 0)) AS fresh FROM days WHERE day >= ? GROUP BY day ORDER BY day', Math.min(from, today - 62)),
    q([part('app'), part('lang'), part('ver')].join(' UNION ALL '), from),
    q(`SELECT day, hour, MIN(seen) AS mid, total FROM (SELECT day, hour, seen, SUM(n) OVER (PARTITION BY day, hour ORDER BY seen) AS upto, SUM(n) OVER (PARTITION BY day, hour) AS total FROM hours WHERE day >= ?)
      WHERE upto * 2 >= total GROUP BY day, hour ORDER BY day, hour`, from),
    q('SELECT day, n FROM stops WHERE day >= ? ORDER BY day', from), q('SELECT MIN(day) AS day FROM days')]);
  return { today, from, since: since[0].day, daily, parts, hours, stops };
}

// ---------- the door ----------
// Any page may ask: who somebody is comes from the token alone, never from a cookie, so there is nothing another site could use
const HEAD = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '86400', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const say = (status, j) => new Response(JSON.stringify(j), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, HEAD) });
async function handle(req, env, now, get) {
  const path = new URL(req.url).pathname;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD });
  try {
    const open = String(env.OPEN || '1') !== '0';   // the variable OPEN = 0 closes the form everywhere without a release
    if (path === '/status') return say(200, { open, day: LIMIT.day, kinds: KINDS, roles: LIMIT.roles, links: 1, days: 1 });   // the form offers what this version takes
    if (req.method === 'GET' && path.startsWith('/l/') && CODE.test(path.slice(3))) { await tables(env.DB); return say(200, await linked(env.DB, path.slice(3), now)); }
    if (req.method === 'GET' && path.startsWith('/s/') && CODE.test(path.slice(3))) { await tables(env.DB); return await linked(env.DB, path.slice(3), now, true); }
    // the code alone, for a short domain of our own in front of this Worker: on to the page that reads it
    if (req.method === 'GET' && CODE.test(path.slice(1))) return new Response(null, { status: 302, headers: { Location: PAGE + path.slice(1) } });
    if (req.method !== 'POST') throw new Refuse(404, 'path');
    if (+req.headers.get('Content-Length') > LIMIT.body) throw new Refuse(413, 'form');
    const me = ['/l', '/s', '/day', '/days'].includes(path) ? null : await pilot(req, now, get), text = path === '/s' ? await cardBody(req) : await req.text(); let b;
    if (text.length > LIMIT.body) throw new Refuse(413, 'form');
    try { b = JSON.parse(text || '{}'); } catch (e) { throw new Refuse(400, 'form'); }
    if (!b || typeof b !== 'object') throw new Refuse(400, 'form');
    if (path === '/l' || path === '/s') { await tables(env.DB); return say(200, await link(env.DB, b, req.headers.get('CF-Connecting-IP') || '', now, path === '/s')); }
    if (path === '/day') {
      if (String(env.DAYS || '1') === '0') throw new Refuse(403, 'closed');
      if (b.d !== undefined && b.d !== homeDay(now)) return say(409, { d: homeDay(now) });
      await tables(env.DB); return say(200, await come(env.DB, b, req, now));
    }
    if (path === '/days') { await tables(env.DB); await hasKey(env.DB, b.k, now); return say(200, await sums(env.DB, b, now)); }
    if (path === '/owner/days') { if (!me.owner) throw new Refuse(403, 'owner'); await tables(env.DB); return say(200, Object.assign(await sums(env.DB, b, now), { k: await newKey(env.DB, now) })); }
    if (path === '/report') { if (!open) throw new Refuse(403, 'closed'); await tables(env.DB); return say(200, await report(env.DB, me, b, now, get)); }
    if (path.startsWith('/owner/')) { if (!me.owner) throw new Refuse(403, 'owner'); await tables(env.DB); return say(200, await owner(env.DB, path.slice(7), b, now)); }
    throw new Refuse(404, 'path');
  } catch (e) {
    if (e instanceof Refuse) return say(e.status, { error: e.message });
    return say(503, { error: 'store' });   // the daily limit of the free plan among them: the page says to try again later
  }
}
const worker = {
  fetch: (req, env) => handle(req, env, Date.now(), (u) => fetch(u, { cf: { cacheTtl: 3600 } }))
};
// for the tests. Not listed among what the Worker offers, so that Cloudflare sees fetch and nothing else
Object.defineProperty(worker, 'parts', { value: { handle, sort, clean, trust, counts, MUTED, LIMIT, CLASH, KINDS, BLIND, ROLE, OWNER, MINE, PLAIN, CLIENT, dayOf, CODE, SIGNS, newCode, USE, homeDay, near, reset() { keys = { at: 0, list: [] }; fame = { at: 0, set: new Set() }; from = { day: 0, n: new Map() }; came = { day: 0, n: new Map() }; } } });
export default worker;
