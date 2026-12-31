/* The store for "the same settings on every device" (app/sync.js). One file without packages, so it can be pasted into
   Cloudflare's editor as it is; it needs a D1 database bound as DB and makes its own tables.

   What is kept: one locked parcel per player (doc), which only the player's own devices can open: it is encrypted there with
   a key made from the code the player types once on each device, and neither the code nor the key ever comes here. Beside it
   the character ids that lead to the parcel, a hash of CCP's owner value for each, a hash of each device's key, and dates.
   No names, no EVE tokens, no addresses.

   Who may ask. The first time on a device: a character signed in with EVE. The page sends a short-lived EVE access token with
   publicData and waypoint permission to rule out room passes, and never uses it to set a waypoint.
   We check CCP's signature and forget the token. From then on the device shows a key of its own that opens only this parcel.
   A sold character: CCP changes the owner value in the login. The buyer's login does not match what is kept, so the character
   leaves the old bundle and opens nothing.

   Membership: one character of the bundle has to be on the list of members (the notice repository's banners.json), read here
   and not taken from the page. When it ends, saving and reading stop, the parcel waits KEEP.lapse days, then it goes. */

const CLIENT = 'ba0bf39e7e7245c2a1ebd19695489560';         // the app's public client id (app/sso.js)
const JWKS = 'https://login.eveonline.com/oauth/jwks';
const LISTS = ['https://raw.githubusercontent.com/CatsEye-EVE/notice/main/banners.json', 'https://catseye-eve.github.io/CatsEye/data/banners.json'];
const AFFIL = 'https://esi.evetech.net/characters/affiliation?compatibility_date=2026-11-19';
const PLAIN = 'publicData', MINE = 'esi-ui.write_waypoint.v1';
// doc: characters of the locked parcel (base64). saves: a day for one bundle. The rest: at most in one bundle
const LIMIT = { doc: 524288, saves: 200, chars: 20, devices: 10, add: 20 };
const DAY = 86400000, KEEP = { lapse: 90, idle: 365 };     // days: after a membership ended, and without any device coming by
const LIST_MS = 300000, CORP_MS = 1800000;

class Refuse extends Error { constructor(status, code, more) { super(code); this.status = status; this.more = more; } }
const enc = new TextEncoder(), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const hash = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const dayOf = (now) => Math.floor(now / DAY);

// ---------- CCP's word for who is asking (as in server/reports/worker.js) ----------
function b64(s) { s = String(s || '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); }
let keys = { at: 0, list: [] };
async function ccpKeys(kid, now, get) {
  const have = () => keys.list.find((k) => k.kid === kid);
  if (now - keys.at > 3600000 || (!have() && now - keys.at > 60000)) {
    const r = await get(JWKS), j = r.ok ? await r.json() : null;
    if (j && Array.isArray(j.keys)) keys = { at: now, list: j.keys }; else if (!have()) throw new Refuse(503, 'keys');
  }
  return have();
}
async function pilot(token, now, get) {
  if (!/^[\w-]{10,2000}\.[\w-]{10,6000}\.[\w-]{10,2000}$/.test(token || '')) throw new Refuse(401, 'login');
  const p = token.split('.'); let head, c;
  try { head = JSON.parse(new TextDecoder().decode(b64(p[0]))); c = JSON.parse(new TextDecoder().decode(b64(p[1]))); } catch (e) { throw new Refuse(401, 'login'); }
  const alg = head.alg === 'RS256' ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } : head.alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256' } : null;
  const aud = [].concat(c.aud || []), id = /^CHARACTER:EVE:(\d+)$/.exec(String(c.sub || '')), scp = [].concat(c.scp || []);
  if (!alg || !id || !/^(https:\/\/)?login\.eveonline\.com\/?$/.test(String(c.iss || '')) || !aud.includes(CLIENT) || !aud.includes('EVE Online')) throw new Refuse(401, 'login');
  if (!(c.exp * 1000 > now)) throw new Refuse(401, 'old');
  if (scp.length !== 2 || !scp.includes(PLAIN) || !scp.includes(MINE)) throw new Refuse(403, 'scope');
  if (typeof c.owner !== 'string' || c.owner.length < 8) throw new Refuse(403, 'owner');   // without it a sold character could not be told
  const k = await ccpKeys(head.kid, now, get);
  if (!k || (k.alg && k.alg !== head.alg)) throw new Refuse(401, 'login');
  const jwk = { kty: '' }; for (const f of ['kty', 'n', 'e', 'crv', 'x', 'y']) if (k[f] != null) jwk[f] = k[f];
  const key = await crypto.subtle.importKey('jwk', jwk, alg, false, ['verify']);
  if (!await crypto.subtle.verify(alg.name === 'ECDSA' ? { name: 'ECDSA', hash: 'SHA-256' } : alg, key, b64(p[2]), enc.encode(p[0] + '.' + p[1]))) throw new Refuse(401, 'login');
  return { id: +id[1], own: await hash('owner:' + id[1] + ':' + c.owner) };
}

// ---------- membership ----------
let list = { at: 0, rows: null }, corps = new Map();
async function members(now, get) {
  if (list.rows && now - list.at < LIST_MS) return list.rows;
  for (const u of LISTS) {
    try {
      const r = await get(u), d = r.ok ? await r.json() : null;
      if (d && Array.isArray(d.items)) return (list = { at: now, rows: Array.isArray(d.unlimited) ? d.unlimited : [] }).rows;
    } catch (e) { /* the next one */ }
  }
  return list.rows;   // the last one read, or null: not known
}
async function affiliations(ids, now, get) {
  const due = ids.filter((id) => !(corps.get(id) && now - corps.get(id).at < CORP_MS));
  if (due.length) {
    const r = await get(AFFIL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(due) }), l = r.ok ? await r.json() : null;
    if (!Array.isArray(l)) throw new Error('esi');
    if (corps.size > 5000) corps = new Map();
    l.forEach((a) => corps.set(a.character_id, { at: now, corporation: a.corporation_id || 0, alliance: a.alliance_id || 0 }));
  }
}
// true, false, or null when the list or ESI cannot be read. The same rule as openFor() in app/sso.js
async function paid(ids, now, get) {
  if (!ids.length) return false;
  const rows = await members(now, get), day = new Date(now).toISOString().slice(0, 10);
  if (!rows) return null;
  const live = rows.filter((x) => x && x.id && !(x.from && x.from > day) && !(x.until && x.until < day));
  if (live.some((x) => x.kind === 'character' && ids.includes(x.id))) return true;
  if (!live.some((x) => x.kind === 'corporation' || x.kind === 'alliance')) return false;
  try { await affiliations(ids, now, get); } catch (e) { if (!ids.every((id) => corps.has(id))) return null; }
  return live.some((x) => ids.some((id) => corps.get(id) && x.kind !== 'character' && corps.get(id)[x.kind] === x.id));
}

// ---------- the store ----------
const TABLES = [
  `CREATE TABLE IF NOT EXISTS bundles (id TEXT PRIMARY KEY, rev INTEGER NOT NULL, doc TEXT NOT NULL, at INTEGER NOT NULL, seen INTEGER NOT NULL, lapse INTEGER NOT NULL DEFAULT 0,
    day INTEGER NOT NULL DEFAULT 0, saves INTEGER NOT NULL DEFAULT 0, adds INTEGER NOT NULL DEFAULT 0)`,
  'CREATE TABLE IF NOT EXISTS chars (id INTEGER PRIMARY KEY, own TEXT NOT NULL, bundle TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS chars_bundle ON chars (bundle)',
  'CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, key TEXT NOT NULL, bundle TEXT NOT NULL, seen INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS devices_bundle ON devices (bundle)',
  'CREATE TABLE IF NOT EXISTS swept (id INTEGER PRIMARY KEY, day INTEGER NOT NULL)', 'INSERT OR IGNORE INTO swept (id, day) VALUES (1, 0)'
];
const made = new WeakSet();
async function tables(db) { if (!made.has(db)) { await db.batch(TABLES.map((q) => db.prepare(q))); made.add(db); } }
const drop = (db, id) => db.batch(['DELETE FROM chars WHERE bundle = ?', 'DELETE FROM devices WHERE bundle = ?', 'DELETE FROM bundles WHERE id = ?'].map((q) => db.prepare(q).bind(id)));
const charsOf = async (db, id) => (await db.prepare('SELECT id FROM chars WHERE bundle = ? ORDER BY id').bind(id).all()).results.map((r) => r.id);
const bundle = (db, id) => db.prepare('SELECT * FROM bundles WHERE id = ?').bind(id).first();

let swept = 0;
async function sweep(db, now) {   // once a day in all: what nobody came back for
  const day = dayOf(now);
  if (swept === day) return;
  swept = day;
  if (!(await db.prepare('UPDATE swept SET day = ?1 WHERE id = 1 AND day < ?1').bind(day).run()).meta.changes) return;
  await db.batch([
    db.prepare('DELETE FROM bundles WHERE (lapse > 0 AND lapse < ?) OR seen < ?').bind(now - KEEP.lapse * DAY, now - KEEP.idle * DAY),
    db.prepare('DELETE FROM chars WHERE bundle NOT IN (SELECT id FROM bundles)'), db.prepare('DELETE FROM devices WHERE bundle NOT IN (SELECT id FROM bundles)')
  ]);
}
// the bundle a signed-in character leads to, or null. Another owner than the one kept: the character was sold
async function led(db, me) {
  const c = await db.prepare('SELECT own, bundle FROM chars WHERE id = ?').bind(me.id).first();
  if (!c) return null;
  if (c.own !== me.own) { await db.prepare('DELETE FROM chars WHERE id = ? AND own <> ?').bind(me.id, me.own).run(); return null; }
  return bundle(db, c.bundle);
}
// refuses when no character of the bundle is a member, and notes the day it was first seen; with a member again it goes on
async function open(db, b, ids, now, get) {
  const ok = await paid(ids, now, get);
  if (ok === false || (ok === null && b.lapse)) {
    if (!b.lapse) { b.lapse = now; await db.prepare('UPDATE bundles SET lapse = ? WHERE id = ?').bind(now, b.id).run(); }
    throw new Refuse(403, 'tier', { until: b.lapse + KEEP.lapse * DAY, chars: ids });
  }
  if (ok && b.lapse) await db.prepare('UPDATE bundles SET lapse = 0 WHERE id = ?').bind(b.id).run();
}
async function about(db, b, now) {
  const [c, d] = await Promise.all([charsOf(db, b.id), db.prepare('SELECT COUNT(*) AS n FROM devices WHERE bundle = ?').bind(b.id).first()]);
  return { rev: b.rev, chars: c, devices: d.n, now };
}
const isDoc = (s) => typeof s === 'string' && s.length >= 40 && s.length <= LIMIT.doc && /^[A-Za-z0-9+/]+=*$/.test(s);

async function device(db, id, now) {   // a new key for this device; the one not seen for longest makes room
  const dev = rand(8), key = rand(32), old = (await db.prepare('SELECT id FROM devices WHERE bundle = ? ORDER BY seen DESC').bind(id).all()).results.slice(LIMIT.devices - 1);
  await db.batch([db.prepare('INSERT INTO devices (id, key, bundle, seen) VALUES (?, ?, ?, ?)').bind(dev, await hash(key), id, now)].concat(old.map((x) => db.prepare('DELETE FROM devices WHERE id = ?').bind(x.id))));
  return { dev, key };
}

// ---------- with an EVE login ----------
async function withLogin(db, path, me, b, now, get) {
  let x = await led(db, me);
  if (path === 'peek') {   // the parcel, so the page can try the code before the device joins
    if (!x) { if (await paid([me.id], now, get) === false) throw new Refuse(403, 'tier'); throw new Refuse(404, 'none'); }
    await open(db, x, await charsOf(db, x.id), now, get);
    return Object.assign(await about(db, x, now), { doc: x.doc });
  }
  if (path === 'join') {
    if (!x) {
      if (!b.new) throw new Refuse(404, 'none');
      if (!isDoc(b.doc)) throw new Refuse(400, 'form');
      const ok = await paid([me.id], now, get);
      if (!ok) throw ok === null ? new Refuse(503, 'list') : new Refuse(403, 'tier');
      const id = rand(16);
      // two devices at the same moment: the character can only be put in once, and the whole batch fails with it
      await db.batch([db.prepare('INSERT INTO chars (id, own, bundle) VALUES (?, ?, ?)').bind(me.id, me.own, id), db.prepare('INSERT INTO bundles (id, rev, doc, at, seen) VALUES (?, 1, ?, ?, ?)').bind(id, b.doc, now, now)]);
      x = await bundle(db, id);
    } else {
      if (b.new) throw new Refuse(409, 'have');
      await open(db, x, await charsOf(db, x.id), now, get);
    }
    const d = await device(db, x.id, now);
    return Object.assign(await about(db, x, now), d);
  }
  if (path === 'reset') {   // the code is lost and no device has it any more
    if (x) await drop(db, x.id);
    return { ok: 1 };
  }
  throw new Refuse(404, 'path');
}

// ---------- with the key of a device ----------
async function withDevice(db, path, auth, b, now, get, off) {
  const m = /^([0-9a-f]{16})\.([0-9a-f]{64})$/.exec(auth), d = m && await db.prepare('SELECT * FROM devices WHERE id = ?').bind(m[1]).first();
  if (!d || d.key !== await hash(m[2])) throw new Refuse(401, 'device');   // switched off elsewhere, or everything was deleted
  const x = await bundle(db, d.bundle);
  if (!x) throw new Refuse(401, 'device');
  // these work without a membership too: whoever wants out gets out
  if (path === 'leave') { await db.prepare('DELETE FROM devices WHERE id = ?').bind(d.id).run(); return { ok: 1 }; }
  if (path === 'wipe') { await drop(db, x.id); return { ok: 1 }; }
  if (path === 'others') { await db.prepare('DELETE FROM devices WHERE bundle = ? AND id <> ?').bind(x.id, d.id).run(); return about(db, x, now); }
  if (path === 'remove') {
    // Check inside the delete so two devices cannot remove both ways in.
    const r = await db.prepare('DELETE FROM chars WHERE id = ?1 AND bundle = ?2 AND EXISTS (SELECT 1 FROM chars WHERE bundle = ?2 AND id <> ?1)').bind(Math.floor(+b.char) || 0, x.id).run();
    if (!r.meta.changes && (await charsOf(db, x.id)).length < 2) throw new Refuse(409, 'last');
    return about(db, x, now);
  }
  if (off) throw new Refuse(503, 'closed');
  if (path === 'add') {   // the device shows the one character's bundle, the login the other character: both are proven
    const me = await pilot(b.token, now, get), had = await led(db, me), day = dayOf(now);
    if (had && had.id === x.id) return about(db, x, now);
    if (had && !b.move) throw new Refuse(409, 'taken');
    if ((await charsOf(db, x.id)).length >= LIMIT.chars) throw new Refuse(403, 'many');
    if (x.day === day && x.adds >= LIMIT.add) throw new Refuse(429, 'day');
    if (had && (await charsOf(db, had.id)).length === 1) await drop(db, had.id);   // its only way in
    await db.batch([
      db.prepare('INSERT INTO chars (id, own, bundle) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET own = excluded.own, bundle = excluded.bundle').bind(me.id, me.own, x.id),
      db.prepare('UPDATE bundles SET adds = CASE day WHEN ?1 THEN adds + 1 ELSE 1 END, saves = CASE day WHEN ?1 THEN saves ELSE 0 END, day = ?1 WHERE id = ?2').bind(day, x.id)
    ]);
    return about(db, x, now);
  }
  if (path !== 'load' && path !== 'save') throw new Refuse(404, 'path');
  await open(db, x, await charsOf(db, x.id), now, get);
  if (path === 'load') {
    if (dayOf(d.seen) !== dayOf(now)) {   // one line a day says that somebody still uses it; without it nothing else is worse
      try { await db.batch([db.prepare('UPDATE devices SET seen = ? WHERE id = ?').bind(now, d.id), db.prepare('UPDATE bundles SET seen = ? WHERE id = ?').bind(now, x.id)]); } catch (e) { /* tomorrow */ }
    }
    return Object.assign(await about(db, x, now), x.rev === b.rev ? {} : { doc: x.doc });
  }
  if (!isDoc(b.doc)) throw new Refuse(typeof b.doc === 'string' && b.doc.length > LIMIT.doc ? 413 : 400, 'form');
  const day = dayOf(now);
  // number and daily count stand inside the statement: of two devices saving the same moment, one is told to merge first
  const r = await db.prepare(`UPDATE bundles SET doc = ?1, rev = rev + 1, at = ?2, seen = ?2, saves = CASE day WHEN ?3 THEN saves + 1 ELSE 1 END, adds = CASE day WHEN ?3 THEN adds ELSE 0 END, day = ?3
    WHERE id = ?4 AND rev = ?5 AND (day <> ?3 OR saves < ${LIMIT.saves})`).bind(b.doc, now, day, x.id, Math.floor(+b.rev) || 0).run();
  if (!r.meta.changes) {
    const y = await bundle(db, x.id);
    if (!y) throw new Refuse(401, 'device');
    if (y.rev === b.rev) throw new Refuse(429, 'day');
    throw new Refuse(409, 'newer', { rev: y.rev, doc: y.doc, now });
  }
  return { rev: b.rev + 1, now };
}

// Shared industry records have their own access check on every request. A sync device
// credential and a previous membership result never grant access to these tables.
async function economy(env, me, b, now, get) {
  if (!me || env.ECONOMY === '0') throw new Refuse(403,'login');
  const db=env.DB;
  const res=await get(AFFIL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify([me.id])});
  if(!res.ok)throw new Refuse(503,'affiliation');
  const affiliation=(await res.json()).find(x=>x.character_id===me.id);
  const corp=affiliation?.corporation_id;
  if(!Number.isSafeInteger(corp)||corp<98000000||(b.corp&&b.corp!==corp))throw new Refuse(403,'corp');
  const day=new Date(now).toISOString().slice(0,10);
  const m=await get(LISTS[0],{cf:{cacheTtl:0}});
  if(!m.ok)throw new Refuse(503,'list');
  const rows=(await m.json()).unlimited;
  if(!Array.isArray(rows)||!rows.some(r=>r&&['Obsidian','VIP'].includes(r.tier)&&
    (r.kind==='corporation'&&r.id===corp||r.kind==='alliance'&&r.id>0&&r.id===affiliation.alliance_id)&&
    (!r.from||r.from<=day)&&(!r.until||r.until>=day)))throw new Refuse(403,'tier');
  const corpInfo=await get('https://esi.evetech.net/corporations/'+corp+'/?compatibility_date=2026-11-19',{cf:{cacheTtl:0}});
  if(!corpInfo.ok)throw new Refuse(503,'corp');
  const ceo=(await corpInfo.json()).ceo_id===me.id;
  // Optional per-corporation delegates configured by the service operator.
  const staff=JSON.parse(env.ECONOMY_ROLES||'{}')[corp]||{};
  const roles={review:ceo||!!staff.review?.includes(me.id),pay:ceo||!!staff.pay?.includes(me.id)};
  await db.prepare('CREATE TABLE IF NOT EXISTS economy (corp INTEGER, id TEXT, rev INTEGER, updated INTEGER, doc TEXT, PRIMARY KEY(corp,id))').run();
  await db.prepare('DELETE FROM economy WHERE updated<?').bind(now-90*DAY).run();
  const act=b.action, id=act==='create'?b.row?.id:b.id;
  if(act){
    if(b.corp!==corp||typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw new Refuse(400,'form');
    const old=await db.prepare('SELECT rev,doc FROM economy WHERE corp=? AND id=?').bind(corp,id).first();
    if(act==='create'){
      const x=b.row;
      if(old)throw new Refuse(409,'revision');
      if(!['buyback','purchase','project','doctrine','SRP','pi','report'].includes(x.kind)||
        !['jita','amarr','dodixie','rens','hek'].includes(x.hub)||!['ask','bid'].includes(x.mode)||
        !Number.isSafeInteger(x.qty)||x.qty<1||x.qty>1e10||!Number.isSafeInteger(x.type)||x.type<0||
        (x.kind==='buyback'&&(!x.type||!x.price))||
        !Number.isFinite(x.price)||x.price<0||x.price*x.qty>Number.MAX_SAFE_INTEGER||
        !Number.isFinite(x.percent)||x.percent<0||x.percent>100||!Number.isSafeInteger(x.at)||Math.abs(x.at-now)>3600000||
        typeof x.note!=='string'||!x.note.trim()||x.note.length>100)throw new Refuse(400,'form');
      const r={author:me.id,kind:x.kind,note:x.note,hub:x.hub,mode:x.mode,price:x.price,percent:x.percent,
        at:x.at,type:x.type,qty:x.qty,total:Math.round(x.price*x.qty*x.percent)/100,secured:0,reserved:0,
        state:'pending',audit:[{actor:me.id,state:'pending',at:now}]};
      const add=await db.prepare('INSERT OR IGNORE INTO economy SELECT ?,?,1,?,? WHERE (SELECT count(*) FROM economy WHERE corp=?)<500')
        .bind(corp,id,now,JSON.stringify(r),corp).run();
      if(!add.meta.changes)throw new Refuse(409,'limit');
    }else{
      if(!old||old.rev!==b.rev)throw new Refuse(409,'revision');
      const r=JSON.parse(old.doc),mine=r.author===me.id;
      if(act==='progress'&&roles.review&&r.state==='approved'&&['project','purchase','doctrine'].includes(r.kind)){
        if(![b.secured,b.reserved].every(x=>Number.isSafeInteger(x)&&x>=0)||b.secured+b.reserved>r.qty)throw new Refuse(400,'quantity');
        r.secured=b.secured;r.reserved=b.reserved;
      }else if(act==='withdrawn'&&mine&&r.state==='pending'){
        r.state=act;r.note='';r.qty=r.price=r.total=r.type=0;
      }else if(!mine&&(roles.review&&r.state==='pending'&&['approved','rejected'].includes(act)||
                roles.pay&&r.state==='approved'&&act==='paid'))r.state=act;
      else throw new Refuse(403,'role');
      r.audit.push({actor:me.id,state:act,at:now,secured:r.secured,reserved:r.reserved});
      if(r.audit.length>150)throw new Refuse(409,'limit');
      const write=await db.prepare('UPDATE economy SET doc=?,rev=rev+1,updated=? WHERE corp=? AND id=? AND rev=?')
        .bind(JSON.stringify(r),now,corp,id,b.rev).run();
      if(!write.meta.changes)throw new Refuse(409,'revision');
    }
  }
  const result=await db.prepare('SELECT id,rev,doc FROM economy WHERE corp=? ORDER BY updated DESC').bind(corp).all();
  return {corp,roles,rows:result.results.map(x=>({...JSON.parse(x.doc),id:x.id,rev:x.rev}))};
}

// ---------- the door ----------
// Any page may ask: who somebody is comes from the header alone, never from a cookie, so there is nothing another site could use
const HEAD = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '86400', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const say = (status, j) => new Response(JSON.stringify(j), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, HEAD) });
async function handle(req, env, now, get) {
  const path = new URL(req.url).pathname.slice(1);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD });
  try {
    const off = String(env.OPEN || '1') === '0';   // the variable OPEN = 0 stops it everywhere without a release; leaving and deleting still work
    if (path === 'status') return say(200, { open: !off });
    if (req.method !== 'POST') throw new Refuse(404, 'path');
    const max = LIMIT.doc + 8192;
    if (+req.headers.get('Content-Length') > max) throw new Refuse(413, 'form');
    const auth = /^(Bearer|Device) (\S+)$/.exec(req.headers.get('Authorization') || '');
    if (!auth) throw new Refuse(401, 'login');
    const text = await req.text(); let b;
    if (text.length > max) throw new Refuse(413, 'form');
    try { b = JSON.parse(text || '{}'); } catch (e) { throw new Refuse(400, 'form'); }
    if (!b || typeof b !== 'object') throw new Refuse(400, 'form');
    if (auth[1] === 'Bearer' && off && path !== 'reset') throw new Refuse(503, 'closed');
    const me = auth[1] === 'Bearer' && await pilot(auth[2], now, get);
    if(path==='economy')return say(200,await economy(env,me,b,now,get));
    await tables(env.DB);
    try { await sweep(env.DB, now); } catch (e) { /* tomorrow */ }
    return say(200, me ? await withLogin(env.DB, path, me, b, now, get) : await withDevice(env.DB, path, auth[2], b, now, get, off));
  } catch (e) {
    if (e instanceof Refuse) return say(e.status, Object.assign({ error: e.message }, e.more));
    return say(503, { error: 'store' });   // the daily limit of the free plan among them: the page tries again later
  }
}
const worker = { fetch: (req, env) => handle(req, env, Date.now(), (u, o) => fetch(u, o || { cf: { cacheTtl: 300 } })) };
// for the tests. Not listed among what the Worker offers, so that Cloudflare sees fetch and nothing else
Object.defineProperty(worker, 'parts', { value: { handle, paid, LIMIT, KEEP, CLIENT, DAY, reset() { keys = { at: 0, list: [] }; list = { at: 0, rows: null }; corps = new Map(); swept = 0; } } });
export default worker;
