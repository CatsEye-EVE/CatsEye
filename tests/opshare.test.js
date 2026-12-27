// app/opshare.js and the shared page of app/opintel.js: the first page of an analysis in a link (owner, 2026-12-23: "링크로
// 공유하는게 제일 편할거같긴한데"). Made-up pilots only.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read, webFiles } = require('./helpers');
const { sqlite, setup } = require('./reports-setup');
const TX = require('../app/i18n.js'), util = require('../app/util.js');

const LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'], tick = (ms) => new Promise((ok) => setTimeout(ok, ms || 0));
// waits for what a click leads to, however busy the machine is
const until = async (done) => { for (let i = 0; i < 1000 && !done(); i++) await tick(10); };
const say = (l) => (k, ...a) => String((TX[k] || [])[LANGS.indexOf(l)] || k).replace(/\{(\d)\}/g, (_, n) => (a[+n] == null ? '' : a[+n]));
const box = {}; box.window = box; vm.runInNewContext(read('data/ships.js'), box);
const ME = 2100000001, ALT = 2100000002, US = 99000001, NAMES = { [ME]: 'Made *Up*', [ALT]: 'Second One', 98000001: 'Corp [One]', [US]: 'Test Alliance' }, DAY = 864e5, WHO = { id: 900, name: 'Reader' };
const at = (d, h) => new Date(Date.now() - d * DAY - (h || 1) * 36e5).toISOString().slice(0, 19) + 'Z';
const att = (c, ship, corp) => ({ character_id: c, corporation_id: corp || 98000001, ship_type_id: ship, damage_done: 50, final_blow: c === ME });
let n = 1000;
const kill = (d, by) => ({ killmail_id: n++, killmail_time: at(d), solar_system_id: 30002537, victim: { character_id: 7000 + n, corporation_id: 98100000, ship_type_id: 587 }, attackers: by, zkb: { totalValue: 12345678 } });
const lossOf = (c, d) => ({ killmail_id: n++, killmail_time: at(d, 2), solar_system_id: 30002537, victim: { character_id: c, corporation_id: 98000001, ship_type_id: 22456, items: [] }, attackers: [att(8000 + n, 17715, 98200000)], zkb: { totalValue: 87654321 } });
const kills = Array.from({ length: 30 }, (_, i) => kill(i * 2 + 1, [att(ME, i % 3 ? 22456 : 29990), att(ALT, 11987)].concat(i % 2 ? [att(9001, 11999)] : []))), lost = [3, 9, 15].map((d) => lossOf(ME, d));
const FLEET = Array.from({ length: 12 }, (_, i) => 5000 + i), DOC = 12005, MONITOR = 45534;
// whether a link names one of them; the time it was made is left out, since 1798285500000 holds a 5000 as well
const names = (o) => { const s = JSON.stringify(Array.isArray(o) ? o.map((v, i) => (i === 2 ? 0 : v)) : { ...o, at: 0 }); return [DOC, MONITOR, ...FLEET].some((c) => s.includes(String(c))) || FLEET.some((c) => s.includes('Pilot ' + c)); };
const fleet = (d) => ({ killmail_id: n++, killmail_time: at(d), solar_system_id: 30002537, victim: { character_id: 1, corporation_id: 2, ship_type_id: 587 }, zkb: { totalValue: 1e8 }, attackers: FLEET.map((c, i) => ({ character_id: c, corporation_id: 98000001, alliance_id: US, ship_type_id: i ? DOC : MONITOR, damage_done: 5 })) });
const fleets = [1, 2, 3, 4].map(fleet);

function app(o) {
  o = o || {};
  const ctx = { console, setTimeout, clearTimeout, URL, Intl, atob, btoa, document: { activeElement: null } }, on = {}, asked = [], logins = [], msg = { textContent: '' }, input = { value: '' }, copied = [];
  ctx.globalThis = ctx.self = ctx.window = ctx; vm.createContext(ctx);
  ['app/oprisk.js', 'app/opmbx.js', 'app/opcombat.js', 'app/opinsight.js', 'app/opgroup.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  ctx.WC_SHIPS = box.WC_SHIPS; ctx.WCUtil = util; ctx.navigator = { clipboard: { writeText: (s) => { copied.push(s); return Promise.resolve(); } } };
  if (o.session) ctx.sessionStorage = { getItem: (k) => o.session[k] || null, setItem: (k, v) => { o.session[k] = v; }, removeItem: (k) => { delete o.session[k]; } };
  if (o.net) ctx.fetch = o.net;   // the server with the short links
  const el = { innerHTML: '', querySelector: (s) => (s === '#opiShotMsg' ? msg : s === '#opiQ' ? input : null), querySelectorAll: () => [], addEventListener: (k, f) => { (on[k] = on[k] || []).push(f); } }, store = {};
  const c = { t: say(o.lang || 'en'), num: String, lang: () => o.lang || 'en', isk: (v) => (v / 1e9).toPrecision(3) + 'B', ago: () => 'now', when: String, sysLink: (id) => 'S' + id, regionName: (id) => 'Region ' + id,
    sso: { current: () => o.who === undefined ? WHO : o.who, member: () => o.tier || false, available: () => true, login: () => { logins.push(1); return Promise.resolve(); } }, load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); },
    loadShips: () => Promise.resolve(), loadScript: (f) => { asked.push(f); if (/\/op(share|known)\.js|data\/combat\.js/.test(f)) vm.runInContext(read(f), ctx); if (/known\.js/.test(f)) ctx.WC_KNOWN = { v: 1, to: '2026-12-23', tours: 5, fc: [], media: {}, at: {} }; return Promise.resolve(); },
    esiPost: (_p, ids) => Promise.resolve(ids.map((id) => ({ id, name: NAMES[id] || 'Pilot ' + id }))), portrait: () => Promise.resolve(null),
    zk: (u) => { asked.push(u); return o.down ? Promise.reject(new Error('down')) : Promise.resolve(/\/stats\//.test(u) ? { info: { name: NAMES[/ID\/(\d+)/.exec(u)[1]], memberCount: 40, ticker: /allianceID/.test(u) ? 'T_T' : undefined, corporationID: 98000001, allianceID: US, secStatus: -4.4, birthday: '2014-03-11T18:20:00Z' }, shipsDestroyed: 1234, shipsLost: 56, iskDestroyed: 9.87654e11, iskLost: 1.23e10 } :
      /allianceID\/\d+\/$/.test(u) ? fleets : /losses\/characterID\/2100000001\/$/.test(u) ? lost : /characterID\/210000000\d\/$/.test(u) && !/losses/.test(u) ? kills : []); } };
  ctx.WCOpIntel.mount(el, c);
  const press = (sel, d) => on.click.forEach((f) => f({ target: { closest: (s) => (s === sel ? { dataset: d || {} } : null) } }));
  return { ctx, O: ctx.WCOpIntel, el, c, asked, logins, msg, copied, press, input };
}
const pilot = { kind: 'character', id: ME, name: NAMES[ME] }, alliance = { kind: 'alliance', id: US, name: NAMES[US] }, OBS = { until: '2036-12-22', tier: 'Obsidian' };
const text = (h) => h.replace(/<details[^]*?<\/details>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), token = (s) => /#op=([\w-]+)/.exec(s)[1];
// the sender's result and what the button copied
async function sent(what, o) { const p = app(o); await p.O.open(what); p.press('[data-opi-link]'); await until(() => p.msg.textContent); assert.strictEqual(p.copied.length, 1, p.msg.textContent); return Object.assign(p, { said: p.copied[0], tok: token(p.copied[0]) }); }
const head = (h) => text(/<header class="opi-top">[^]*?<\/header>/.exec(h)[0]), page1 = (h) => text((/data-slide="0">([^]*?)<\/div><div class="opi-slide"/.exec(h) || /<div class="opi-slide">([^]*?)<section class="opi-sec opi-sh"/.exec(h))[1].replace(/<div class="opi-place">[^]*?<\/select><\/label>(<\/div>)?/g, ''));

test('the button copies a short message whose link shows the same first page, without a login, a count or a request', async () => {
  const p = await sent(pilot, { tier: OBS });
  assert.match(p.said, /^\*\*Made \\\*Up\\\*\*\* · Cat’s Eye\n/, 'the name is no formatting'); assert.ok(!/Obsidian|Ruby|Silver/.test(p.said), 'no tier is named');
  assert.match(p.said, /\n\[Open the analysis\]\(<https:\/\/catseye-eve\.github\.io\/d\/#op=[zj][\w-]+>\)$/); assert.match(p.said, /\nRisk \d+\/10 · /);
  assert.ok(p.said.length < 1000 && p.tok.length < 800, p.said.length + ' / ' + p.tok.length); assert.match(p.msg.textContent, /^Copied\./);
  const q = app({ who: null }), before = q.asked.length;
  await q.O.shared(await util.unpack(p.tok));
  const h = q.el.innerHTML; assert.strictEqual(head(h), head(p.el.innerHTML)); assert.strictEqual(page1(h), page1(p.el.innerHTML));
  assert.match(h, /Second One/); assert.match(h, /data-opi-shfull/); assert.match(h, /Needs an EVE login/); assert.match(h, /gem-mark" title="Obsidian"/);
  assert.deepStrictEqual(q.asked.slice(before), ['app/opshare.js'], 'nothing is asked of zKillboard or ESI'); assert.ok(!/undefined|NaN|\[object/.test((h + p.said).split(p.tok).join('')));   // the token is any letters
});

test('the names around it follow the reader’s language, hours stay EVE time', async () => {
  const p = await sent(pilot, {}), a = await util.unpack(p.tok);
  for (const l of LANGS) { const q = app({ lang: l }); await q.O.shared(a); assert.ok(q.el.innerHTML.includes(TX['opi.sh.go'][LANGS.indexOf(l)]), l); assert.ok(!/opi\.sh\.|undefined|NaN/.test(q.el.innerHTML), l); }
  const k = await sent(pilot, { lang: 'ko' }); assert.match(k.said, /\(EVE 시간\)/); assert.match(k.said, /\[분석 보기\]/);
});

test('a link of a corporation or alliance holds how many doctrines and FCs were found, never which', async () => {
  const p = await sent(alliance, { tier: OBS }), raw = JSON.stringify(await util.unpack(p.tok));
  assert.match(p.el.innerHTML, /opi-s-gfc/, 'the sender sees them');
  assert.ok(!names(JSON.parse(raw)), raw); assert.ok(names([1, 0, 0, 0, 'x', DOC]) && names([1, 0, 0, 0, 'x', FLEET[3]]), 'it would be seen');
  assert.ok(!/Pilot 5\d\d\d/.test(p.said)); assert.match(p.said, /Main doctrine 1 found · Likely FC \d+ found/); assert.ok(p.tok.length < 300, p.tok.length);
  const q = app({}); await q.O.shared(JSON.parse(raw)); const h = q.el.innerHTML;
  assert.match(h, /tier-name tier-ruby">from Ruby</); assert.ok(!/Pilot 5\d\d\d/.test(h)); assert.match(h, /id="opiTiers"/, 'what the tiers show is one click away'); assert.match(h, /Uses 1 of the 1 corp/);
  const m = app({ tier: OBS }); await m.O.shared(JSON.parse(raw)); assert.ok(!/id="opiTiers"/.test(m.el.innerHTML)); assert.match(m.el.innerHTML, /No daily limit/);
  const css = read('app/map.css'); assert.match(css, /\.tier-name\.tier-ruby \{ --tier: #c8405a;/); assert.match(css, /nth-of-type\(2\) \{ --tier: #c8405a; \}/, 'the ruby of the table');
});

test('the full analysis runs in the reader’s own browser with their own tier and count; the login keeps the summary', async () => {
  const p = await sent(alliance, { tier: OBS }), a = await util.unpack(p.tok), q = app({});
  await q.O.shared(a); q.press('[data-opi-shfull]'); await until(() => /class="opi-nav"/.test(q.el.innerHTML) && !/role="status">(Still|Read)/.test(q.el.innerHTML) && /alliances 0/.test(q.el.innerHTML));
  assert.match(q.el.innerHTML, /class="opi-nav"/); assert.match(q.el.innerHTML, /gem-mark" title="Silver"/); assert.match(q.el.innerHTML, /opi-s-gdoc/); assert.ok(!/opi-s-gfc/.test(q.el.innerHTML)); assert.match(q.el.innerHTML, /corps &amp; alliances 0/);
  const session = {}, out = app({ who: null, session }); await out.O.shared(a); out.press('[data-opi-shfull]'); assert.strictEqual(out.logins.length, 1); assert.match(out.el.innerHTML, /data-opi-shfull/);
  const back = app({ session }); await until(() => /data-opi-shfull/.test(back.el.innerHTML)); assert.match(back.el.innerHTML, /Uses 1 of the 1 corp/, 'after the login the summary is back'); assert.ok(!Object.keys(session).length);
  back.press('#opiClose'); assert.match(back.el.innerHTML, /id="opiQ"/); assert.ok(!/opi-sh/.test(back.el.innerHTML));
  const paste = app({}); paste.input.value = p.said; paste.press('#opiGo'); await until(() => /data-opi-shfull/.test(paste.el.innerHTML)); assert.match(paste.el.innerHTML, /data-opi-shfull/, 'pasted into the box');
});

test('what somebody else wrote into a link is never markup, never a request and never breaks the page', async () => {
  const p = await sent(pilot, {}), good = await util.unpack(p.tok), q = app({}), X = async (a) => { await q.O.shared(a); return q.el.innerHTML; }, bad = TX['share.bad'][1].slice(0, 23);
  await X(good); const asked = q.asked.length;
  for (const junk of [null, 0, 'x', {}, [], [2], [1], [1, 0], [1, 9].concat(good.slice(2)), [1, 0, good[2], 0, 'No id'], [1, 0, good[2], ME, ''], [1, 0, good[2], ME, { a: 1 }], [1, 0, 1, ME, 'Too old'], [1, 0, 9e9, ME, 'Of a year to come']]) assert.ok((await X(junk)).includes(bad), JSON.stringify(junk));
  const evil = '"><img src=x onerror=alert(1)>', WRONG = [evil, -1, 1e300, null, [], {}, [[[]]], [evil, evil, evil, evil, evil, evil, evil], [-5, -5, -5, -5, -5], [{}, {}, {}], [null, null, null, null, null, null], [[evil, evil], [evil, evil], [evil, evil], [evil, evil], [evil, evil]], '__proto__', true];
  const clean = (h, k) => { assert.ok(!/<img src=x|onerror=alert\(1\)>|javascript:/.test(h), k + ' markup'); assert.ok(!/undefined|NaN|Infinity|\[object/.test(text(h)), k + ' ' + (/.{60}(undefined|NaN|Infinity|\[object).{40}/.exec(text(h)) || [''])[0]); };
  for (let i = 2; i < good.length; i++) for (const w of WRONG) { const a = JSON.parse(JSON.stringify(good)); a[i] = w; clean(await X(a), i + ' ' + JSON.stringify(w)); }
  // one level further down as well
  for (let i = 13; i < good.length; i++) if (Array.isArray(good[i])) for (let j = 0; j < good[i].length; j++) for (const w of WRONG) { const a = JSON.parse(JSON.stringify(good)); a[i][j] = w; clean(await X(a), i + '.' + j + ' ' + JSON.stringify(w)); }
  assert.strictEqual(q.asked.length, asked, 'nothing was asked'); assert.strictEqual({}.a, undefined);
  const a = JSON.parse(JSON.stringify(good)); a[4] = '<b>Bold</b>\u202e name'; const h = await X(a); assert.match(h, /&lt;b&gt;Bold&lt;\/b&gt; name/);
  await X(good); assert.ok(!q.el.innerHTML.includes(bad), 'and a good one still opens');
});

test('with many alts the message still fits into one Discord message', async () => {
  const p = await sent(pilot, {}), ctx = p.ctx, r = ctx.WCOpShare.unpack(await util.unpack(p.tok)), hex = (k) => require('crypto').createHash('md5').update('n' + k).digest('hex');
  r.mbx.alts = Array.from({ length: 20 }, (_, i) => { const id = 2100000100 + i * 7919; r.names[id] = hex(i) + ' ' + hex(i + 50).slice(0, 4); return { id, level: 'high', marks: ['dps'], comes: { fights: 100 + i, came: 60 + i, p: 0.61 - i / 100, hulls: [[11987 + i, 0.5], [22456 + i, 0.3]] } }; });
  const s = await p.O.shareMessage(r); assert.ok(s.length <= 2000, s.length); assert.ok(ctx.WCOpShare.unpack(await util.unpack(token(s))).mbx.alts.length < 20);
});

// owner, 2026-12-25: "그냥 일반 링크로도 짧게 못만드나?"
async function brief(what, o) { const p = app(o); await p.O.open(what); p.press('[data-opi-short]'); await until(() => p.msg.textContent); assert.strictEqual(p.copied.length, 1, p.msg.textContent); return Object.assign(p, { url: p.copied[0], tok: /#op=(b[\w-]+)$/.exec(p.copied[0])[1] }); }

test('the short link is a plain address; whoever opens it sees risk, next sortie and alts without a login', async () => {
  const p = await brief(pilot, { tier: OBS });
  assert.match(p.url, /^https:\/\/catseye-eve\.github\.io\/d\/#op=b[\w-]+$/); assert.ok(p.url.length <= 120, p.url.length); assert.match(p.msg.textContent, /^Link copied\./);
  assert.deepStrictEqual(util.findLink(p.url), { kind: 'op', token: p.tok });
  const q = app({ who: null }), before = q.asked.length; await q.O.shared(p.tok); await until(() => /Second One/.test(q.el.innerHTML));
  const h = q.el.innerHTML, from = p.el.innerHTML, risk = (x) => /<b>(\d+)<small>\/10/.exec(x)[1], tile = (x) => /opi-tn">Likely ship<[^]*?<\/b>|opi-tile[^]*?<\/b>/.exec(x)[0].replace(/<[^>]+>/g, '');
  assert.strictEqual(risk(h), risk(from)); assert.strictEqual(tile(h), tile(from)); assert.match(h, /Made \*Up\*/, 'the name is asked for'); assert.match(h, /Test Alliance/);
  assert.strictEqual(/<div class="opi-duels">[^]*?<\/header>/.exec(h)[0], /<div class="opi-duels">[^]*?<\/header>/.exec(from)[0], 'the all-time totals as well');
  assert.match(h, /data-opi-shfull/); assert.match(h, /Needs an EVE login/); assert.match(h, /gem-mark" title="Obsidian"/); assert.ok(!/undefined|NaN|\[object|with 0 of|>0%</.test(text(h)), text(h));
  assert.deepStrictEqual(q.asked.slice(before), ['app/opshare.js', `https://zkillboard.com/api/stats/characterID/${ME}/kills/`], 'one question, which the whole analysis asks as well');
  const paste = app({}); paste.input.value = 'see ' + p.url; paste.press('#opiGo'); await until(() => /data-opi-shfull/.test(paste.el.innerHTML)); assert.match(paste.el.innerHTML, /data-opi-shfull/, 'pasted into the box');
  for (const l of LANGS) { const x = app({ lang: l }); await x.O.shared(p.tok); assert.ok(x.el.innerHTML.includes(TX['opi.sh.go'][LANGS.indexOf(l)]) && !/opi\.sh\.|undefined|NaN/.test(x.el.innerHTML), l); }
});

test('a short link of an alliance counts doctrines and FCs and names none', async () => {
  const p = await brief(alliance, { tier: OBS }), q = app({}); assert.ok(p.url.length <= 80, p.url.length);
  const r = p.ctx.WCOpShare.open(p.tok); assert.ok(!names(r), JSON.stringify(r));
  await q.O.shared(p.tok); await until(() => /Test Alliance/.test(q.el.innerHTML)); const h = q.el.innerHTML;
  assert.match(text(h), /1 found/); assert.match(h, /tier-name tier-ruby">from Ruby</); assert.ok(!/Pilot 5\d\d\d/.test(h)); assert.match(h, /T_T/);
});

test('a cut or changed short link is refused; without an answer from zKillboard the page shows no zeros', async () => {
  const p = await brief(pilot, {}), q = app({}), bad = TX['share.bad'][1].slice(0, 23); let through = 0;
  for (const junk of ['b', 'bAAAAAAAAAAAA', 'b' + 'A'.repeat(400), 'b' + '_'.repeat(60), 'b<img>______', p.tok.slice(0, -3), p.tok.slice(0, 20), p.tok + 'AAAA']) { await q.O.shared(junk); assert.ok(q.el.innerHTML.includes(bad), junk); }
  for (let i = 1; i < p.tok.length; i++) for (const c of 'AQgw8_') { const t = p.tok.slice(0, i) + c + p.tok.slice(i + 1); if (t === p.tok) continue; await q.O.shared(t); if (!q.el.innerHTML.includes(bad)) { through++; assert.ok(!/undefined|NaN|Infinity|\[object/.test(text(q.el.innerHTML)), t); } }
  assert.ok(through < p.tok.length * 6 * 0.05, through + ' of ' + p.tok.length * 6 + ' changed links opened');
  const off = app({ down: true }); await off.O.shared(p.tok); await until(() => /Made \*Up\*/.test(off.el.innerHTML));
  assert.match(off.el.innerHTML, /<small>\/10/); assert.ok(!/opi-duels/.test(off.el.innerHTML)); assert.match(off.el.innerHTML, /Made \*Up\*/, 'the name comes from ESI');
});

// owner, 2026-12-25: "엄청 짧게 10자 이내로 안돼? 내용은 리디렉션 하라고해 들어와서 읽으라고". The Worker's own code answers here
async function server() {
  const x = await setup(), hits = []; x.now = Date.UTC(2026, 11, 24, 12);
  const net = (u, q) => { hits.push([(q && q.method) || 'GET', new URL(u).pathname]); return x.P.handle(new Request(u, q), x.env, x.now, x.get); };
  return { x, net, hits };
}
test('six characters behind the address open the same first page; pressed twice they stay the same', { skip: !sqlite }, async () => {
  const s = await server(), p = await sent(pilot, { tier: OBS, net: s.net }), long = app({}); await long.O.shared(await util.unpack(p.tok)); assert.strictEqual(s.hits.length, 0, 'the text for Discord asks nobody');
  const press = async () => { p.msg.textContent = ''; p.press('[data-opi-short]'); await until(() => p.msg.textContent); return p.copied[p.copied.length - 1]; }, url = await press();
  assert.match(url, /^https:\/\/catseye-eve\.github\.io\/d\/#[A-Za-z2-9]{6}$/); assert.strictEqual(url.length, 39); assert.strictEqual(await press(), url); assert.deepStrictEqual(s.hits, [['POST', '/l']]);
  const code = url.slice(-6); assert.deepStrictEqual(util.findLink('see ' + url + ' now'), { kind: 'op', token: code }); assert.strictEqual(util.findLink(url + 'x'), null); assert.strictEqual(util.findLink('https://example.com/#' + code), null);
  const q = app({ net: s.net, who: null }), n = q.asked.length; await q.O.shared(code);
  assert.strictEqual(head(q.el.innerHTML), head(long.el.innerHTML)); assert.strictEqual(page1(q.el.innerHTML), page1(long.el.innerHTML)); assert.match(q.el.innerHTML, /Needs an EVE login/); assert.ok(!q.asked.slice(n).some((u) => /zkillboard/.test(u)), 'no question to zKillboard');
  const paste = app({ net: s.net }); paste.input.value = url; paste.press('#opiGo'); await until(() => /data-opi-shfull/.test(paste.el.innerHTML)); assert.match(paste.el.innerHTML, /data-opi-shfull/, 'pasted into the box');
  const row = s.x.env.DB.db.prepare('SELECT * FROM links').all(); assert.strictEqual(row.length, 1); assert.deepStrictEqual(Object.keys(row[0]).sort(), ['at', 'code', 'token'], 'nothing about who made it');
});

test('without the server the button copies the link that needs none; a code nobody knows and a silent server are told apart', { skip: !sqlite }, async () => {
  for (const net of [undefined, () => Promise.reject(new Error('down')), () => Promise.resolve(new Response('{"error":"path"}', { status: 404 })), () => Promise.resolve(new Response('{"c":"<b>"}'))]) assert.match((await brief(pilot, { net })).url, /\/d\/#op=b[\w-]{40,}$/);
  const s = await server(), t = (k) => TX[k][1], see = async (net, code) => { const q = app({ net }); await q.O.shared(code); return q.el.innerHTML; };
  assert.ok((await see(s.net, 'aaaaaa')).includes(t('opi.sh.gone'))); assert.ok((await see(() => Promise.reject(new Error('down')), 'aaaaaa')).includes(t('opi.sh.off'))); assert.ok((await see(() => Promise.resolve(new Response('{"t":"zAAAA"}')), 'aaaaaa')).includes(t('share.bad').slice(0, 23)));
  // what was opened meanwhile stays
  let go; const slow = app({ net: () => new Promise((ok) => { go = ok; }) }), job = slow.O.shared('aaaaaa'); await until(() => go); assert.ok(slow.el.innerHTML.includes(t('opi.sh.load'))); await slow.O.open(pilot); const h = slow.el.innerHTML; go(new Response('{}', { status: 404 })); await job; assert.strictEqual(slow.el.innerHTML, h);
});

test('every word a result can hold is in the lists of the link', () => {
  const ctx = { console }; ctx.globalThis = ctx.window = ctx; vm.createContext(ctx); ['app/opinsight.js', 'app/opshare.js'].forEach((f) => vm.runInContext(read(f), ctx));
  const L = ctx.WCOpShare.lists, keys = (re) => Object.keys(TX).map((k) => re.exec(k)).filter(Boolean).map((m) => m[1]);
  keys(/^opi\.nb\.([a-z]+)$/).filter((k) => k !== 'alt').forEach((k) => assert.ok(L.mark.includes(k), 'mark ' + k));
  assert.deepStrictEqual([...L.trait].sort(), Object.keys(ctx.WCInsight.TRAITS).sort());
  assert.strictEqual(L.sizes, ctx.WCInsight.MIX.size.base.length); assert.strictEqual(L.prey, ctx.WCInsight.PREY.length);
  const roles = keys(/^opi\.role\.([a-z]+)$/); roles.filter((k) => k !== 'other').forEach((k) => assert.ok(L.role.includes(k), 'role ' + k));
  // the lists only grow at their end: these places are in links people have shared
  assert.strictEqual(L.mark.slice(0, 18).join(), 'main,fc,media,tube,capital,titan,fax,hauler,cyno,tackle,logi,command,ewar,bomber,covert,dps,rat,mine');
  assert.strictEqual(L.role.slice(0, 12).join(), 'dps,tackle,logi,command,ewar,bomber,capital,titan,fax,hauler,covert,cyno'); assert.strictEqual(L.cap.slice(0, 7).join(), 'titan,super,carrier,dread,fax,lancer,blops');
  assert.strictEqual(L.trait.slice(0, 28).join(), 'win,solo,gang,blob,grow,final,dmg,dic,inty,ewar,logi,boost,bomber,blops,t3c,cap,frig,up,ind,pcap,struct,pod,capup,blopsup,busy,home,hulls,clock');
});

test('both pages open the link, and every build carries the file', () => {
  const tok = 'zAbC-_123'; assert.deepStrictEqual(util.findLink('look [x](<https://catseye-eve.github.io/d/#op=' + tok + '>)'), { kind: 'op', token: tok });
  assert.match(read('app/map.js'), /\/\^#\(ds\|lc\|ap\|op\)=\//); assert.match(read('app/dscan-page.js'), /\(\?:\(ds\|lc\|op\)=\)\?/);
  assert.ok(webFiles().includes('app/opshare.js')); assert.ok(read('.github/workflows/build.yml').includes("- 'app/opshare.js'")); assert.match(read('.github/workflows/pages.yml'), /'app\/opshare\.js',/);
  assert.ok(!/<script[^>]+opshare/.test(read('map.html')), 'read only when a link is made or opened');
});

// owner, 2026-12-23: "이거 색상도 뒤에가 너무 퍼렇다.. 캣츠아이 매너앤톤에 맞췄으면"
test('the saved web page keeps the app’s own dark tone', () => {
  const css = read('app/map.css'), deck = css.slice(css.indexOf('/* Read-only web export'), css.indexOf('/* The first page of an analysis, opened from a link'));
  assert.ok(deck.length > 1000); assert.deepStrictEqual(deck.match(/#[0-9a-f]{3,8}\b/gi), null, 'no colours of its own'); assert.ok(!/gradient/.test(deck)); assert.match(deck, /background:var\(--bg\)/);
});
