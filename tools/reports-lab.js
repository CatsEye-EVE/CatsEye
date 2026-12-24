'use strict';
/* Learning from what players reported (server/reports, app/optell.js): which general signs do alts have that the estimate
   does not see, and is a changed estimate really better? It works on the file from the owner window ("learning file"), which
   does not say who reported, and reads the public records of every pilot in it anew: what a reporter's browser said about the
   records is not used. It prints numbers for all pairs together, never a name or an id, and changes nothing by itself.

     node tools/reports-lab.js signs   FILE [--cache DIR]
     node tools/reports-lab.js marks   FILE --kind fc|tackle|haul|... [--cache DIR]
     node tools/reports-lab.js compare FILE --with OTHER/opmbx.js [--cache DIR]

   signs: how often each sign stands on pairs that surely are one player, on reported pairs that nothing proves yet, and on
     others who fly with the same pilots. A sign is judged only on pairs proven without it. AUC: the chance that a proven pair
     shows more of it than another pair (0.5 says nothing). A sign worth building stands high in the first column, low in the
     last, and is then measured on all public killmails, as the notes in app/opmbx.js say.
   marks: the same for "is an FC, a logi FC, ...": pilots whose report the records or the owner confirm against others in the
     same fleets; what is on hold is left out on both sides, and a logi FC or a hole roller always needs the owner's word. A commander can sit in any
     hull (players say so, and that it is hardly ever logi), so the table looks at what somebody does in fleets as well.
   compare: the estimate of this repository against another version of app/opmbx.js on the same records. "Better" is said only
     when it names more of the proven alts in the half of the pilots kept aside (sign test, 5%), and no more of the others.

   FILE and the cache hold ids of players: keep them out of the repository (the tool refuses to write there). Portraits need a
   browser, so that sign is missing here. zKillboard is asked once a second. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const T = require('../app/optell.js');
const PAGE = 200, OTHERS = 4, MIN = 20, DATE = 'compatibility_date=2026-11-19', UA = 'catseye-reports-lab';

// ---------- the pairs of the file ----------
/* One row for each two characters, whoever reported them and however often: one person can have many characters, so numbers
   of reporters say nothing. own: the owner's word. Entries of reporters who are not trusted, and invalid ones, stay out */
function pairsOf(file) {
  const by = new Map();
  for (const e of file.entries || []) {
    if (e.kind !== 'alt' || !(e.who > 0) || !(e.cand > 0) || e.who === e.cand) continue;
    if (!e.use && e.own !== 'bad') continue;
    const k = Math.min(e.who, e.cand) + ':' + Math.max(e.who, e.cand), p = by.get(k) || { a: e.who, b: e.cand, own: '', self: 0 };
    p.own = e.own || p.own; if (e.self) p.self = 1; by.set(k, p);
  }
  return [...by.values()];
}

// ---------- the records ----------
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
function net(dir) {
  fs.mkdirSync(dir, { recursive: true });
  let line = Promise.resolve();
  const read = async (u) => {
    for (let n = 0; n < 4; n++) {
      try { const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch (e) { /* again */ }
      await wait(4000 * (n + 1));
    }
    return undefined;   // no answer: the pair is left out
  };
  return (key, u) => {
    const f = path.join(dir, key.replace(/[^\w-]/g, '_') + '.json');
    if (fs.existsSync(f)) return Promise.resolve(JSON.parse(fs.readFileSync(f, 'utf8')));
    const go = /zkillboard/.test(u) ? (line = line.then(() => wait(1000)).then(() => read(u))) : read(u);
    return go.then((j) => { if (j !== undefined) fs.writeFileSync(f, JSON.stringify(j)); return j; });
  };
}
const kmsOf = (get, id) => get('km-' + id, 'https://zkillboard.com/api/characterID/' + id + '/').then((l) => (Array.isArray(l) ? l : l === null ? [] : undefined));
const lostOf = (get, id) => get('lost-' + id, 'https://zkillboard.com/api/losses/characterID/' + id + '/').then((l) => (Array.isArray(l) ? l : []));
async function factsOf(M, get, id) {
  const [c, h] = await Promise.all([get('char-' + id, 'https://esi.evetech.net/characters/' + id + '?' + DATE), get('corp-' + id, 'https://esi.evetech.net/characters/' + id + '/corporationhistory?' + DATE)]), o = { name: (c && c.name) || '' };
  if (c && Date.parse(c.birthday)) o.born = Date.parse(c.birthday) / 1000;
  if (Array.isArray(h)) o.joins = h.map((x) => [x.corporation_id, Date.parse(x.start_date) / 1000]).filter((x) => x[0] && x[1]);
  if (c) { o.bio = M.bioKey(c.description); const s = M.saidIn(c.description, id); if (s.length) o.said = s; }
  return o;
}
const on = (k, id) => (k.attackers || []).some((a) => a.character_id === id);
// who else is on the pilot's killmails most often, without the reported ones: people who fly together, whoever they are
function othersOf(kms, id, skip) {
  const n = new Map();
  kms.forEach((k) => { const l = new Set((k.attackers || []).map((a) => a.character_id).filter(Boolean)); if (l.size <= 30 && l.has(id)) l.forEach((x) => { if (x !== id && !skip.has(x)) n.set(x, (n.get(x) || 0) + 1); }); });
  return [...n].filter((x) => x[1] >= 3).sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, OTHERS).map((x) => x[0]);
}

// ---------- signs the estimate has, and some it does not ----------
const sec = (k) => Date.parse(k.killmail_time) / 1000, dayN = (t) => Math.floor((t - 39600) / 86400);
const mine = (kms, id) => kms.filter((k) => on(k, id) || (k.victim || {}).character_id === id).map((k) => { const a = (k.attackers || []).find((x) => x.character_id === id) || k.victim; return { t: sec(k), s: k.solar_system_id, ship: a.ship_type_id }; }).sort((x, y) => x.t - y.t);
function cosine(x, y) { let d = 0, a = 0, b = 0; new Set([...Object.keys(x), ...Object.keys(y)]).forEach((k) => { const p = x[k] || 0, q = y[k] || 0; d += p * q; a += p * p; b += q * q; }); return a && b ? d / Math.sqrt(a * b) : 0; }
const count = (l, f) => l.reduce((o, r) => { const k = f(r); o[k] = (o[k] || 0) + 1; return o; }, {});
const NEW = {
  hours: (A, B) => cosine(count(A, (r) => Math.floor(r.t / 3600) % 24), count(B, (r) => Math.floor(r.t / 3600) % 24)),   // the same hours of the day
  systems: (A, B) => cosine(count(A, (r) => r.s), count(B, (r) => r.s)),
  ships: (A, B) => cosine(count(A, (r) => r.ship), count(B, (r) => r.ship)),
  // one logs off and the other logs on: within 20 minutes the last record of one and the first of the other, on a share of the
  // days both are seen. Two characters of one account can do no other
  swap: (A, B) => {
    const d = (l) => { const m = new Map(); l.forEach((r) => { const x = m.get(dayN(r.t)) || [r.t, r.t]; m.set(dayN(r.t), [Math.min(x[0], r.t), Math.max(x[1], r.t)]); }); return m; }, X = d(A), Y = d(B); let n = 0, s = 0;
    X.forEach((p, k) => { const q = Y.get(k); if (!q) return; n++; if ((q[0] > p[1] && q[0] - p[1] <= 1200) || (p[0] > q[1] && p[0] - q[1] <= 1200)) s++; }); return n ? s / n : 0;
  },
  corps: (A, B, a, b) => { const S = (o) => new Set((o.joins || []).map((x) => x[0]).filter((x) => x >= 98e6)), x = S(a), y = S(b); let n = 0; x.forEach((c) => { if (y.has(c)) n++; }); return x.size && y.size ? n / Math.min(x.size, y.size) : 0; }
};
const SURE = { said: 2, joins: 2 };   // enough alone (app/opmbx.js); every other sign counts one
function proven(signs, own, without) {
  if (own === 'valid') return true;
  const l = signs.filter((s) => s !== without && !(without === 'join' && s === 'joins') && !(without === 'joins' && s === 'join') && s !== 'via' && s !== 'fit' && s !== 'day');
  const like = l.includes('name') || l.includes('kin'), hard = l.filter((s) => s !== 'name' && s !== 'kin');
  return hard.reduce((n, s) => n + (SURE[s] || 1), 0) >= 2 || (hard.length > 0 && like);
}
function auc(a, b) {   // the chance that one of a is above one of b
  if (!a.length || !b.length) return null;
  const l = a.map((v) => [v, 1]).concat(b.map((v) => [v, 0])).sort((x, y) => x[0] - y[0]); let r = 0;
  for (let i = 0; i < l.length;) { let j = i; while (j < l.length && l[j][0] === l[i][0]) j++; for (let k = i; k < j; k++) if (l[k][1]) r += (i + j + 1) / 2; i = j; }
  return (r - a.length * (a.length + 1) / 2) / (a.length * b.length);
}

/* rows: {set: 'in' (reported) | 'other', own, signs: [..], val: {hours..}} */
function signTable(rows) {
  const names = [...new Set(rows.flatMap((r) => r.signs))].filter((s) => s !== 'via').sort(), out = [], share = (l, s) => (l.length ? l.filter((r) => r.signs.includes(s)).length / l.length : null);
  const other = rows.filter((r) => r.set === 'other' && !proven(r.signs, '')), rep = rows.filter((r) => r.set === 'in' && r.own !== 'bad');
  for (const s of names) { const sure = rep.filter((r) => proven(r.signs, r.own, s)), open = rep.filter((r) => !proven(r.signs, r.own)); out.push({ sign: s, sure: share(sure, s), n: sure.length, open: share(open, s), m: open.length, other: share(other, s), o: other.length }); }
  const sure = rep.filter((r) => proven(r.signs, r.own)), open = rep.filter((r) => !proven(r.signs, r.own));
  for (const k of Object.keys(NEW)) { const v = (l) => l.map((r) => r.val[k]); out.push({ sign: k + ' *', auc: auc(v(sure), v(other)), n: sure.length, aucOpen: auc(v(open), v(other)), m: open.length, o: other.length }); }
  return out;
}
// ---------- what sets a commander apart from the others in the fleet ----------
const LOGI = new Set([832, 1527, 1538]), LINKS = new Set([540, 1534, 1972]), EWAR = new Set([833, 906, 893]), TACKLE = new Set([831, 541, 894]), FLEET = 10;
function fleetFacts(kms, id, group) {   // null: hardly seen in fleets
  const l = kms.filter((k) => on(k, id) && (k.attackers || []).filter((a) => a.character_id).length >= FLEET);
  if (l.length < 10) return null;
  const me = l.map((k) => k.attackers.find((a) => a.character_id === id)), g = (S) => me.filter((a) => S.has(group(a.ship_type_id))).length / me.length, seen = new Map();
  l.forEach((k) => new Set(k.attackers.map((a) => a.character_id)).forEach((x) => { if (x && x !== id) seen.set(x, (seen.get(x) || 0) + 1); }));
  const with10 = [...seen.values()].sort((a, b) => b - a).slice(0, 10);
  return { fleets: l.length / kms.length, logi: g(LOGI), links: g(LINKS), ewar: g(EWAR), tackle: g(TACKLE), hulls: new Set(me.map((a) => a.ship_type_id)).size / Math.sqrt(me.length),
    tags: me.filter((a, i) => (a.damage_done || 0) < 0.1 * (l[i].victim.damage_taken || 1) / l[i].attackers.length).length / me.length,   // on the mail with next to no damage
    followed: with10.reduce((n, v) => n + v, 0) / (10 * l.length) };   // the same ten people around, fleet after fleet
}
// who is taken for one: what the records or the owner say, never a report alone. The unproven are no "others" either
function markIds(entries, kind) {
  const l = entries.filter((e) => e.kind === kind && (e.own || e.state) !== 'bad'), ids = l.filter((e) => (e.own ? e.own === 'valid' : e.use && e.state === 'valid')).map((e) => e.who);
  return { ids: [...new Set(ids)], known: new Set(l.map((e) => e.who)) };
}
async function markRows(entries, kind, get, group) {
  const { ids, known } = markIds(entries, kind), rows = [];
  for (const id of ids) {
    const kms = await kmsOf(get, id); if (!kms) continue;
    const f = fleetFacts(kms, id, group); if (f) rows.push({ set: 'in', val: f });
    for (const x of othersOf(kms, id, known)) { const k = await kmsOf(get, x), o = k && fleetFacts(k, x, group); if (o) rows.push({ set: 'other', val: o }); }
  }
  return rows;
}
function markTable(rows) {
  const mid = (l) => { const x = l.slice().sort((a, b) => a - b); return x.length ? x[x.length >> 1] : null; }, of = (s, k) => rows.filter((r) => r.set === s).map((r) => r.val[k]);
  return Object.keys((rows[0] || { val: {} }).val).map((k) => ({ sign: k, in: mid(of('in', k)), other: mid(of('other', k)), auc: auc(of('in', k), of('other', k)), n: of('in', k).length, o: of('other', k).length }));
}

/* done: {a, b, old, now} for every proven pair, others: {old, now} for everybody else beside the pilots; old and now: was it
   named. Judged on the half that was kept aside: pilots with an odd id. up, down: pairs named by one version only */
function tail(n, k) { let p = 0, c = 1; for (let i = 0; i <= n; i++) { if (i >= k) p += c; c = c * (n - i) / (i + 1); } return p / Math.pow(2, n); }
function verdict(done, others) {
  const half = (l, h) => l.filter((x) => (x.a % 2) === h), sum = (l) => ({ n: l.length, old: l.filter((x) => x.old).length, now: l.filter((x) => x.now).length, up: l.filter((x) => x.now && !x.old).length, down: l.filter((x) => x.old && !x.now).length });
  const D = [0, 1].map((h) => sum(half(done, h))), O = [0, 1].map((h) => sum(half(others, h))), d = D[1], o = O[1];
  const say = d.n < MIN || o.n < MIN ? 'too few' : d.up <= d.down ? 'not better' : tail(d.up + d.down, d.up) > 0.05 ? 'not sure' : o.now > o.old ? 'more false alarms' : 'better';
  return { look: { proven: D[0], others: O[0] }, kept: { proven: d, others: o }, say };
}

// ---------- the two jobs ----------
async function gather(M, pairs, get, group) {
  const facts = new Map(), fact = (id) => { if (!facts.has(id)) facts.set(id, factsOf(M, get, id)); return facts.get(id); }, by = new Map(), sets = [];
  pairs.forEach((p) => { if (!by.has(p.a)) by.set(p.a, []); by.get(p.a).push(p); });
  for (const [id, l] of by) {
    const kms = await kmsOf(get, id); if (!kms) continue;
    const known = new Set(l.map((p) => p.b)), side = othersOf(kms, id, known), S = { id, kms: { [id]: kms }, own: {}, list: [], lost: await lostOf(get, id) };
    S.own[id] = await fact(id);
    for (const [x, p] of l.map((q) => [q.b, q]).concat(side.map((y) => [y, null]))) { const k = await kmsOf(get, x); if (!k) continue; S.kms[x] = k; S.own[x] = await fact(x); S.list.push({ id: x, p }); }
    sets.push(S);
  }
  return sets.map((S) => Object.assign(S, { names: Object.fromEntries(Object.entries(S.own).map(([k, o]) => [k, o.name])), group }));
}
function replay(M, S) {   // what this version of the estimate says about one pilot, from the same records
  const full = {}, ids = Object.keys(S.kms).map(Number); ids.forEach((x) => { const l = S.kms[x]; full[x] = l.length < PAGE ? 0 : Math.min(...l.map(sec)); });
  const rep = M.report([].concat(...ids.map((x) => S.kms[x])), { names: S.names, owners: S.own, full, lossOnly: S.lost, group: S.group });
  return new Map(M.altsOf(rep, S.id).map((x) => [x.id, x]));
}
function rowsOf(M, sets) {
  return sets.flatMap((S) => { const got = replay(M, S); return S.list.map((x) => {
    const signs = [...new Set(T.ownSigns(M, S.id, x.id, S.own[S.id], S.own[x.id], S.names[S.id], S.names[x.id]).concat((got.get(x.id) || {}).why || []))], A = mine(S.kms[S.id], S.id), B = mine(S.kms[x.id], x.id), val = {};
    for (const k of Object.keys(NEW)) val[k] = NEW[k](A, B, S.own[S.id], S.own[x.id]);
    return { a: S.id, b: x.id, set: x.p ? 'in' : 'other', own: x.p ? x.p.own : '', signs, val };
  }); });
}
function compareOf(M, N, sets) {
  const done = [], others = [], rows = new Map(rowsOf(M, sets).map((r) => [r.a + ':' + r.b, r]));
  sets.forEach((S) => { const old = replay(M, S), now = replay(N, S); S.list.forEach((x) => {
    const r = rows.get(S.id + ':' + x.id), y = { a: S.id, old: old.has(x.id), now: now.has(x.id) }, two = proven(T.ownSigns(M, S.id, x.id, S.own[S.id], S.own[x.id], S.names[S.id], S.names[x.id]), r.own);
    // proven by what stands outside the killmails, or by the owner: a version cannot prove itself right
    if (two && r.own !== 'bad') done.push(y); else if (r.set === 'other' || r.own === 'bad') others.push(y);
  }); });
  return verdict(done, others);
}

function groups() { const box = {}; box.window = box; require('node:vm').runInNewContext(fs.readFileSync(path.join(ROOT, 'data/ships.js'), 'utf8'), box); const D = box.WC_SHIPS, m = new Map(D.t.map((r) => [r[0], D.g[r[1]][0]])); return (t) => m.get(t) || 0; }
const pc = (v) => (v == null ? '   –' : String(Math.round(v * 100)).padStart(3) + '%'), dec = (v) => (v == null ? '   –' : v.toFixed(2));
async function main(argv) {
  const [job, file] = argv, opt = (k) => (argv.indexOf('--' + k) > 0 ? argv[argv.indexOf('--' + k) + 1] : ''), dir = path.resolve(opt('cache') || path.join(os.tmpdir(), 'catseye-reports-lab'));
  if (!['signs', 'marks', 'compare'].includes(job) || !file || (job === 'marks' && !T.KINDS.includes(opt('kind'))) || (job === 'compare' && !opt('with'))) { console.error('node tools/reports-lab.js signs FILE | marks FILE --kind ' + T.KINDS.join('|') + ' | compare FILE --with OTHER/opmbx.js [--cache DIR]'); return 2; }
  if (!path.relative(ROOT, dir).startsWith('..')) { console.error('The cache holds ids of players: give a folder outside the repository.'); return 2; }
  const M = require('../app/opmbx.js'), data = JSON.parse(fs.readFileSync(file, 'utf8')), pairs = pairsOf(data);
  if (job === 'marks') {
    const l = markTable(await markRows(data.entries || [], opt('kind'), net(dir), groups()));
    console.log('sign       reported (middle)  others (middle)   AUC   (0.5 says nothing; under it the sign points the other way)');
    l.forEach((r) => console.log(r.sign.padEnd(10), dec(r.in).padStart(8), String(r.n).padStart(6), dec(r.other).padStart(12), String(r.o).padStart(6), dec(r.auc).padStart(8), r.n < MIN ? ' too few to say' : ''));
    if (!l.length) console.log('nobody to look at');
    return 0;
  }
  console.log(pairs.length + ' reported pairs count');
  if (!pairs.length) return 0;
  const sets = await gather(M, pairs, net(dir), groups());
  if (job === 'signs') {
    console.log('sign        proven      open        others     (* not in the estimate yet: AUC)');
    signTable(rowsOf(M, sets)).forEach((r) => console.log(r.sign.padEnd(10), r.auc !== undefined ? dec(r.auc) + ' ' + String(r.n).padStart(5) + '  ' + dec(r.aucOpen) + ' ' + String(r.m).padStart(5) + '        ' + String(r.o).padStart(5) :
      pc(r.sure) + ' ' + String(r.n).padStart(5) + '  ' + pc(r.open) + ' ' + String(r.m).padStart(5) + '  ' + pc(r.other) + ' ' + String(r.o).padStart(5), r.n < MIN ? ' too few to say' : ''));
  } else {
    const v = compareOf(M, require(path.resolve(opt('with'))), sets), l = (n, x) => console.log(n.padEnd(22), 'pairs', String(x.n).padStart(5), ' named before', String(x.old).padStart(5), ' now', String(x.now).padStart(5), ' only now', x.up, ' only before', x.down);
    l('proven alts, looked at', v.look.proven); l('others, looked at', v.look.others); l('proven alts, kept aside', v.kept.proven); l('others, kept aside', v.kept.others); console.log('Result: ' + v.say);
  }
  return 0;
}
if (require.main === module) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e.message); process.exitCode = 1; });
module.exports = { pairsOf, othersOf, proven, auc, signTable, verdict, tail, fleetFacts, markIds, markTable, gather, rowsOf, compareOf, NEW, main };
