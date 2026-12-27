/* Registers supporters by themselves: reads the ISK sent to the owner's character (its own wallet journal, scope
   esi-wallet.read_character_wallet.v1 only) and adds the giver, or the corporation named in the reason, to the public list
   "unlimited" of banners.json in the notice repository. Run once an hour by .github/workflows/gifts.yml there; EVE itself
   refreshes the journal once an hour too, so a gift shows up within one to two hours. The rules are those of the owner window
   (app/admin.js, judge): what they cannot tell apart is held for the owner, who sees it there.
   Environment: EVE_WALLET   the login the owner window makes for this (a refresh token of the wallet scope alone)
                EVE_SKIP     optional: names of characters or corporations never to register, one per line (the owner's own)
                GITHUB_TOKEN, GITHUB_REPOSITORY   from the workflow
   State: gifts.json beside banners.json: { v, since: gifts before this are left alone, held: [journal numbers], alive: day of
   the last sign of life, bad: mark and day of a refused login, next: a renewed login, sealed with the one in EVE_WALLET }.
   The log is public: it says how many, never who, how much or what for.
   Try without writing: EVE_WALLET=… GITHUB_REPOSITORY=… node tools/gift-bot.js --dry */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const A = require('../app/admin.js');

const API = 'https://api.github.com/repos/', LOGIN = 'https://login.eveonline.com/v2/oauth/token';
const ESI = 'https://esi.evetech.net', DS = 'compatibility_date=2026-11-19';
const SCOPE = 'esi-wallet.read_character_wallet.v1', LIST = 'banners.json', STATE = 'gifts.json';
const ALIVE = 30, HELD = 200;
const DAY = 864e5, day = (ms) => new Date(ms).toISOString().slice(0, 10);

// who receives and the prices, from the app itself
function appSide(root) {
  const store = { getItem: () => null, setItem() {}, removeItem() {} }, read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const W = { addEventListener() {}, localStorage: store, sessionStorage: store, URLSearchParams, setTimeout, clearTimeout }; W.window = W;
  const src = read('app/sso.js'); vm.runInNewContext(src, W);
  const G = { setTimeout, console }; G.window = G; vm.runInNewContext(read('app/assets.js'), G);
  const plan = JSON.parse(JSON.stringify(W.WCSSO.PLAN)), pick = (re) => { const m = re.exec(src); if (!m) throw new Error('app/sso.js changed: ' + re); return m[1]; };
  return { plan, client: pick(/CLIENT_ID = '([0-9a-f]{32})'/), rows: (l, me) => JSON.parse(JSON.stringify(G.WCAssets.giftRows(l, me))) };
}

// an alliance with Obsidian on the list today, such as the owner's own
const covered = (list, ally, today) => !!ally && (list || []).some((x) => x.kind === 'alliance' && x.id === ally && x.tier === 'Obsidian' && !(x.from > today) && !(x.until && x.until < today));

const hash = (s) => crypto.createHash('sha256').update('gift-bot:' + s).digest();
const mark = (s) => hash('mark:' + s).toString('hex').slice(0, 16);
function seal(text, secret) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', hash(secret), iv), d = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64');
}
function unseal(b64, secret) {
  try {
    const b = Buffer.from(String(b64), 'base64'), c = crypto.createDecipheriv('aes-256-gcm', hash(secret), b.subarray(0, 12)); c.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([c.update(b.subarray(28)), c.final()]).toString('utf8');
  } catch (e) { return ''; }   // sealed with an earlier login
}

class Down extends Error {}      // a service did not answer: the next run tries again
class Refused extends Error {}   // the login is not valid any more

async function run(env, opt = {}) {
  const ask = opt.fetch || fetch, now = opt.now || Date.now(), say = opt.log || console.log, dry = !!opt.dry;
  const app = appSide(path.join(__dirname, '..')), plan = app.plan, me = plan.to.id, secret = String(env.EVE_WALLET || '').trim();
  if (!secret) { say('Not set up: the secret EVE_WALLET is missing.'); return { state: 'off' }; }
  const repo = env.GITHUB_REPOSITORY; if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) throw new Error('GITHUB_REPOSITORY is missing');

  async function http(url, o = {}) {
    let r;
    try { r = await ask(url, Object.assign({ signal: AbortSignal.timeout(20000) }, o, { headers: Object.assign({ 'user-agent': 'CatsEye', accept: 'application/json' }, o.headers) })); } catch (e) { throw new Down(new URL(url).host); }
    if (r.status >= 500 || r.status === 420 || r.status === 429) throw new Down(new URL(url).host + ' ' + r.status);
    return r;
  }
  async function json(url, o) { const r = await http(url, o); if (!r.ok) throw Object.assign(new Error(new URL(url).host + ' ' + r.status), { status: r.status }); return r.json(); }
  const post = (url, body) => json(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const gh = (p, o = {}) => http(API + repo + p, Object.assign({}, o, { headers: Object.assign({ accept: 'application/vnd.github+json' }, env.GITHUB_TOKEN ? { authorization: 'Bearer ' + env.GITHUB_TOKEN } : {}) }));
  async function file(name) {
    const r = await gh('/contents/' + name + '?ref=main'); if (r.status === 404) return { doc: null };
    if (!r.ok) throw new Down('GitHub ' + r.status);
    const j = await r.json(); return { doc: JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')), sha: j.sha };
  }
  async function save(name, doc, sha, message) {   // false: somebody else wrote it meanwhile
    if (dry) { say('Dry run: ' + name + ' stays as it is.'); return true; }
    const r = await gh('/contents/' + name, { method: 'PUT', body: JSON.stringify({ message, branch: 'main', sha, content: Buffer.from(A.serialize(doc)).toString('base64') }) });
    if (r.status === 409 || r.status === 422) return false;
    if (!r.ok) throw new Error('GitHub ' + r.status + ' while writing ' + name);
    return true;
  }

  const kept = await file(STATE), old = kept.doc || {}, st = { v: 1, since: old.since || new Date(now).toISOString(), held: Array.isArray(old.held) ? old.held.slice() : [], alive: old.alive || '' };
  if (old.next && unseal(old.next, secret)) st.next = old.next;
  const keep = async (message) => { const cur = JSON.stringify(st); if (cur === JSON.stringify(old)) return; if (!(await save(STATE, st, kept.sha, message))) throw new Down('GitHub, ' + STATE); };
  const refused = mark(secret) + ' ' + day(now);   // tried once a day: GitHub mails the owner when the run fails
  if (old.bad === refused) { say('The login was refused today. Waiting for a new one in EVE_WALLET.'); return { state: 'bad' }; }

  // the login: a renewed one is kept sealed, since the secret cannot be changed from here
  let token;
  try {
    const renew = async (rt) => {
      const r = await http(LOGIN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: rt, client_id: app.client }).toString() });
      const j = await r.json().catch(() => ({})); if ((r.status === 400 || r.status === 401) && j.error) throw new Refused(); if (!r.ok || !j.access_token) throw new Down('EVE login ' + r.status);
      if (j.refresh_token && j.refresh_token !== rt) st.next = j.refresh_token === secret ? undefined : seal(j.refresh_token, secret);
      return j.access_token;
    };
    const last = st.next && unseal(st.next, secret);
    token = await (last ? renew(last).catch((e) => { if (e instanceof Refused) return renew(secret); throw e; }) : renew(secret));
    const c = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    if (+String(c.sub).split(':').pop() !== me || ![].concat(c.scp || []).includes(SCOPE)) throw new Refused();
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    st.bad = refused; delete st.next; await keep('Gifts: the login was refused');
    throw new Error('EVE refused the login. Make a new one in the owner window and put it into the secret EVE_WALLET.');
  }

  const auth = { headers: { authorization: 'Bearer ' + token } }, first = await http(ESI + '/characters/' + me + '/wallet/journal/?' + DS, auth); if (!first.ok) throw new Down('ESI ' + first.status);
  let rows = await first.json();
  for (let p = 2; p <= Math.min(+first.headers.get('x-pages') || 1, 20); p++) rows = rows.concat(await json(ESI + '/characters/' + me + '/wallet/journal/?' + DS + '&page=' + p, auth));
  const since = Date.parse(st.since), fresh = app.rows(rows, me).filter((g) => g.at >= since && !st.held.includes(g.ref)).reverse();

  let list = await file(LIST); if (!list.doc) throw new Error(LIST + ' is missing');
  const todo = fresh.filter((g) => !A.giftDone(list.doc.unlimited, g.ref, list.doc.paid)), picks = [], look = A.finder((u) => json(u).catch((e) => { if (e.status === 404) return null; throw e; }), post);
  if (todo.length) {
    const ids = [...new Set(todo.map((g) => g.from))], names = {}, side = {}, name = async (l) => { if (l.length) (await post(ESI + '/universe/names?' + DS, l)).forEach((x) => { names[x.id] = x; }); };
    await name(ids);
    const pilots = ids.filter((id) => (names[id] || {}).category === 'character');
    if (pilots.length) (await post(ESI + '/characters/affiliation?' + DS, pilots)).forEach((x) => { side[x.character_id] = x; });
    await name([...new Set(Object.values(side).map((x) => x.alliance_id).filter(Boolean))]);
    const skip = String(env.EVE_SKIP || '').split(/[\n,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
    for (const g of todo) {
      const giver = names[g.from], isCorp = giver && giver.category === 'corporation', a = side[g.from] || {}, corp = isCorp ? g.from : a.corporation_id;
      if (!giver) continue;   // the next run may know them
      g.who = { character: isCorp ? null : { kind: 'character', id: g.from, name: giver.name }, corporation: corp ? await look.corp(corp) : null, alliance: names[a.alliance_id] ? { kind: 'alliance', id: a.alliance_id, name: names[a.alliance_id].name } : null };
      if (skip.includes(giver.name.toLowerCase())) { st.held.push(g.ref); continue; }
      const y = await A.judge(g, plan, look);
      if (y.who && skip.includes(y.who.name.toLowerCase())) y.hold = 'skip';
      const under = !y.who || y.hold ? 0 : y.who.kind === 'character' ? a.alliance_id : ((await look.corp(y.who.id)) || {}).ally;
      if (covered(list.doc.unlimited, under, day(now))) y.hold = 'covered';   // they have the highest tier anyway, and the list is public
      if (y.hold) st.held.push(g.ref); else picks.push([g, y]);
    }
    st.held = st.held.slice(-HELD);
  }
  let added = 0;
  if (picks.length) {
    for (let again = 0; ; again++) {
      const doc = JSON.parse(JSON.stringify(list.doc)); added = 0; let last;
      for (const [g, y] of picks) if (!A.giftDone(doc.unlimited, g.ref, doc.paid)) { const r = A.gifted(doc.unlimited, y.who, y.months, g.ref, now, y.tier); doc.unlimited = r.list; last = r.entry; added++; }
      if (!added) break;
      const message = added === 1 ? 'Supporter (' + last.tier + '): ' + last.name + (last.until ? ' until ' + last.until : '') : 'Supporters: ' + added + ' gifts';
      if (await save(LIST, doc, list.sha, message)) break;
      if (again > 3) throw new Down('GitHub, ' + LIST);
      list = await file(LIST);
    }
  }
  if (!st.alive || now - Date.parse(st.alive) >= ALIVE * DAY) st.alive = day(now);   // GitHub stops the timer of a repository that is quiet for 60 days
  await keep(st.held.length !== (old.held || []).length ? 'Gifts: for the owner to decide' : 'Gifts: still running');
  say('Checked. New: ' + todo.length + ', registered: ' + added + ', left for the owner: ' + (st.held.length - (old.held || []).length) + '.');
  return { state: 'ok', added, held: st.held };
}

module.exports = { run, seal, unseal, mark, appSide, Down };
if (require.main === module) {
  run(process.env, { dry: process.argv.includes('--dry') }).catch((e) => {
    if (e instanceof Down) { console.log('No answer (' + e.message + '). The next run tries again.'); return; }
    console.error(e.message); process.exitCode = 1;
  });
}
