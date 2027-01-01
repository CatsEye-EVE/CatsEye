// the opponent analysis as a panel: three pilots and one group a day, today's reports, no limit for the owner's alliance
// (WCSSO.member), pages zKillboard did not hand over, and ship names in a report opened again
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');

const TX = require('../app/i18n.js'), tick = (ms) => new Promise((ok) => setTimeout(ok, ms || 0));
const t = (k, ...a) => String((TX[k] || [k, k])[1]).replace(/\{(\d)\}/g, (_, n) => (a[+n] == null ? '' : a[+n]));
const DAY = 864e5, WHO = { id: 900, name: 'Reader' }, A = 1001, B = 2002;
const box = {}; box.window = box; vm.runInNewContext(read('data/ships.js'), box);
const SHIPS = box.WC_SHIPS, HULL = 33697;   // a Prospect
const at = (d, s) => new Date(Date.now() - d * DAY - 36e5 + (s || 0) * 1000).toISOString();
const km = (id, time, victim, att) => ({ killmail_id: id, killmail_time: time, solar_system_id: 30000142, victim, attackers: att.map((c) => ({ character_id: c, corporation_id: c, ship_type_id: c === B ? 587 : HULL, damage_done: 5 })), zkb: { totalValue: 1e8 } });
const lost = (c) => ({ character_id: c, corporation_id: c, ship_type_id: HULL });
// A and B fly together on ten days, in unlike ships, and die together on eight, in other corporations and with unlike names:
// only the losses tell
const kills = Array.from({ length: 10 }, (_, i) => km(100 + i, at(i + 1), lost(50 + i), [A, B, 60 + i]));
const losses = (c, n) => Array.from({ length: 8 }, (_, i) => km(n + i, at(i + 1, 600 + n / 100), lost(c), [70 + i]));
const PAGES = { [`characterID/${A}/`]: kills, [`characterID/${B}/`]: kills, [`losses/characterID/${A}/`]: losses(A, 300), [`losses/characterID/${B}/`]: losses(B, 400) };

function panel(o) {
  const ctx = { console, setTimeout, clearTimeout, URL, document: { activeElement: null } }, asked = [], on = {}, store = o.store || {}, input = { value: '' };
  ctx.globalThis = ctx.self = ctx.window = ctx;
  vm.createContext(ctx);
  ['app/oprisk.js', 'app/opmbx.js', 'app/opintel.js'].forEach((f) => vm.runInContext(read(f), ctx));
  if (o.ships !== false) ctx.WC_SHIPS = SHIPS;
  Object.assign(ctx, o.also);
  const el = { innerHTML: '', querySelector: (s) => (s === '#opiQ' ? input : null), querySelectorAll: () => [], addEventListener: (k, f) => { (on[k] = on[k] || []).push(f); } };
  const c = Object.assign({ t, num: String, lang: () => 'en', ago: () => 'now', when: String, sysLink: () => 'x', sso: { current: () => WHO },
    load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); },
    loadShips: () => tick(5).then(() => { ctx.WC_SHIPS = SHIPS; }), esiPost: (_p, ids) => Promise.resolve(ids.map((id) => ({ id, name: id === B ? 'Quiet One' : 'Pilot ' + id }))), portrait: () => Promise.resolve(null),
    zk: (u) => { const p = u.replace('https://zkillboard.com/api/', ''); asked.push(p); if (o.refuse && o.refuse(p)) return Promise.reject(new Error('HTTP 429')); return Promise.resolve(/^stats/.test(p) ? { info: { name: 'Pilot ' + /\d+/.exec(p)[0] } } : PAGES[p] || []); } }, o.c);
  ctx.WCOpIntel.mount(el, c);
  const press = (sel, data) => on.click.forEach((f) => f({ target: { closest: (s) => (s === sel ? { dataset: data || {} } : null) } }));
  return { ctx, O: ctx.WCOpIntel, el, asked, store, press, input, go: (id) => ctx.WCOpIntel.open({ kind: 'character', id, name: 'Pilot ' + id }) };
}

test('three pilots a day; their reports stay for the day, and looking at them again reads and counts nothing', async () => {
  const p = panel({});
  assert.match(p.el.innerHTML, /left today on this device: pilots 3, corps &amp; alliances 1</);
  await p.go(3004); assert.match(p.el.innerHTML, /left today on this device: pilots 2, corps &amp; alliances 1</);
  await p.go(A); assert.match(p.el.innerHTML, /left today on this device: pilots 1, corps &amp; alliances 1</);
  await p.go(B); assert.match(p.el.innerHTML, /left today on this device: pilots 0, corps &amp; alliances 1 · resets in \d+/);
  const n = p.asked.length;
  assert.strictEqual(await p.go(3003), null); assert.strictEqual(p.asked.length, n, 'nothing is asked for a fourth pilot');
  assert.match(p.el.innerHTML, new RegExp(`data-opi-old="character${A}"`)); p.press('[data-opi-old]', { opiOld: 'character' + A }); await tick();
  assert.match(p.el.innerHTML, new RegExp(`data-opi-old="character${B}"`), 'the other one is offered now');
  p.input.value = 'pilot ' + B; p.press('#opiGo'); await tick(); assert.match(p.el.innerHTML, new RegExp(`data-opi-old="character${A}"`), 'typed again: the saved one');
  assert.strictEqual(p.asked.length, n);
  const again = panel({ store: p.store }); await tick(10); assert.match(again.el.innerHTML, /opi-rep/); assert.strictEqual(again.asked.length, 0, 'after a reload too');
  const other = panel({ store: p.store, c: { sso: { current: () => ({ id: 901, name: 'Other' }) } } }); await tick(10); assert.ok(!/opi-rep|data-opi-old/.test(other.el.innerHTML), 'not to another character');
});

// an alliance whose twelve pilots flew the same fleet on three days, once with a Monitor
const US = 99000001, FLEET = Array.from({ length: 12 }, (_, i) => 5000 + i), MON = 45534;
const fleetKm = (d) => ({ killmail_id: 900 + d, killmail_time: at(d), solar_system_id: 30000142, victim: { character_id: 1, corporation_id: 2, ship_type_id: 587 }, zkb: { totalValue: 1e8 },
  attackers: FLEET.map((c, i) => ({ character_id: c, corporation_id: 98000001, alliance_id: US, ship_type_id: i ? 12005 : MON, damage_done: 5 })) });
const groupPanel = (free, store, kms) => { require('../app/opgroup.js'); const page = kms || [1, 2, 3].map(fleetKm);
  return panel({ store, also: {}, c: { sso: { current: () => WHO, member: () => free.on, PLAN: { to: { id: 1, name: 'The Owner' }, tiers: { Ruby: { kind: 'character', isk: 1e8 }, Obsidian: { kind: 'corporation', isk: 3e9 } } } },
    loadScript: (f) => { if (/opgroup/.test(f)) groupPanel.ctx.WCGroup = require('../app/opgroup.js'); return Promise.resolve(); },
    zk: (u) => Promise.resolve(/\/stats\//.test(u) ? { info: { name: 'Test Alliance', memberCount: 12 } } : /allianceID\/99000001\/$/.test(u) ? page : []) } }); };
const openGroup = (p) => { groupPanel.ctx = p.ctx; return p.O.open({ kind: 'alliance', id: US, name: 'Test Alliance' }); };

test('a corporation or alliance: one a day, with the two main doctrines and how many FCs were found; Ruby names those, Obsidian who comes too', async () => {
  const free = { on: false }, store = {}, p = groupPanel(free, store);
  await openGroup(p); let h = p.el.innerHTML;
  assert.match(h, /left today on this device: pilots 3, corps &amp; alliances 0 · resets in/);
  assert.match(h, /gem-mark" title="Silver"/);
  assert.match(h, /doctrines 1 · likely FCs 1 · fleet regulars 12/);
  assert.match(h, /Ruby: one character · 100000000 ISK per month<br>Obsidian: the whole corporation · 3000000000 ISK per month/); assert.match(h, /<b>The Owner<\/b>.*1500000000 = Ruby for 15 months/);
  const kept = JSON.parse(store.opiLast)[0].r;
  assert.match(h, /opi-s-gdoc/); assert.ok(!/opi-s-gfc|opi-s-gcore/.test(h), 'no FC or regular is drawn'); assert.match(h, /1 found/); assert.ok(!/Pilot 5\d\d\d/.test(h.split('opi-s-gdoc')[0]), 'nor named on the first page');
  assert.deepStrictEqual([kept.grp.docs.length, kept.grp.fcs, kept.grp.core, kept.grp.roles], [1, [], [], {}], 'nor kept on the device'); assert.deepStrictEqual(Object.keys(kept.found).sort(), ['docs', 'fcs', 'steady']);
  assert.strictEqual(await p.O.open({ kind: 'corporation', id: 98000002, name: 'Other' }), null); assert.match(p.el.innerHTML, /Today’s cor/);
  free.on = { until: '', tier: 'Ruby' }; await openGroup(p); h = p.el.innerHTML;
  assert.match(h, /gem-mark" title="Ruby"/); assert.match(h, /opi-s-gdoc/); assert.match(h, /opi-s-gfc/); assert.ok(!/opi-s-gcore/.test(h)); assert.match(h, /In Obsidian</); assert.ok(!/>Ruby<\/b> main/.test(h), 'what they have is not offered again');
  free.on = { until: '', tier: 'Obsidian' }; await openGroup(p); h = p.el.innerHTML;
  assert.match(h, /gem-mark" title="Obsidian"/); assert.match(h, /opi-s-gcore/); assert.ok(!/opi-more/.test(h));
});

test('somebody who became a supporter reads the same group again with one button; a group with nothing to find is told so', async () => {
  const free = { on: false }, p = groupPanel(free, {});
  await openGroup(p); assert.ok(!/data-opi-full/.test(p.el.innerHTML));
  free.on = { until: '', tier: 'Obsidian' }; p.press('nothing'); p.O.redraw && p.O.redraw(); const q = groupPanel(free, p.store); await tick(10);
  assert.match(q.el.innerHTML, /data-opi-full/); groupPanel.ctx = q.ctx; q.press('[data-opi-full]'); for (let i = 0; i < 80 && !/opi-s-gdoc/.test(q.el.innerHTML); i++) await tick(5);
  assert.match(q.el.innerHTML, /opi-s-gdoc/);
  const none = groupPanel({ on: false }, {}, [fleetKm(1)].map((k) => Object.assign({}, k, { attackers: k.attackers.slice(1, 4) }))); await openGroup(none);
  assert.match(none.el.innerHTML, /Public killmails show no doctrine and no FC/); assert.ok(!/The Owner/.test(none.el.innerHTML.split('id="opiTiers"')[0]) && !/opi-more.*The Owner/.test(none.el.innerHTML), 'nobody is asked for ISK for an empty page');
});

test('the comparison table: a line for each thing, the reader\'s own tier marked, open when asked for', async () => {
  const free = { on: false }, p = groupPanel(free, {}), cells = (k) => [...new RegExp('<th scope="row">' + t(k).replace(/[&;()]/g, '.') + '</th>(.*?)</tr>').exec(p.el.innerHTML.replace(/&amp;/g, '&').replace(/&#39;/g, "'"))[1].matchAll(/<td( class="on")?>(.*?)<\/td>/g)].map((m) => (m[1] ? '*' : '') + (/opi-y/.test(m[2]) ? 'yes' : /opi-x/.test(m[2]) ? 'no' : m[2]));
  assert.deepStrictEqual(['opi.tb.docs', 'opi.tb.fcs', 'opi.tb.fits', 'opi.tb.core'].map(cells), [['*up to 2', 'up to 4', 'up to 6'], ['*no', 'yes', 'yes'], ['*no', 'no', 'up to 6'], ['*no', 'no', 'yes']]);
  // the price first, then how often, then what every tier has on one line, then the ring (owner, 2026-12-24: "응 좋아")
  const rows = [...p.el.innerHTML.split('class="opi-tt"')[1].matchAll(/<tr(?: class="([\w-]+)")?><th[^>]*>(?:<span class="opi-y"[^>]*>✓<\/span> )?([^<]*)/g)].map((m) => m[2]);
  assert.deepStrictEqual(rows.slice(0, 8).map((x) => x.replace('&amp;', '&')), ['opi.tb.cost', 'opi.tb.whom', 'opi.tb.gUse', 'opi.tb.gPilot', 'opi.tb.gGroup', 'opl.title', 'opi.tb.all', 'opi.tb.gLook'].map((k) => t(k)));
  const both = /<tr class="opi-tt-a">(.*?)<\/tr>/.exec(p.el.innerHTML)[1].replace(/&amp;/g, '&');
  assert.match(both, /^<th colspan="4" scope="row">/); for (const k of ['opi.tb.pilot', 'opi.tb.base', 'opi.tb.count', 'opi.tb.span']) assert.ok(both.includes(t(k)), k + ' is still named'); assert.ok(both.includes('all of 90 days'));
  assert.deepStrictEqual([cells('opi.tb.cost'), cells('opi.tb.whom')], [['*free', '100000000', '3000000000'], ['*everybody', 'one character', 'whole corporation']]); assert.ok(!/id="opiTiers" open/.test(p.el.innerHTML));
  assert.strictEqual((p.el.innerHTML.match(/aria-label="not included"/g) || []).length, 5 + 5 + 3 + 6 + 2 + 1 + 3 + 1, 'a cross is read out: 5 for the cards about pilots, 3 for the map, 6 for what 5.5.0 added, 2 for the looks, 1 for the sync, 3 for who fights beside them, 1 for Cat\'s Eye Preview');
  // the ring as it turns, on the reader's own portrait (owner, 2026-12-24: "테두리 효과를 등급비교표에 넣어주면 좋을거같고")
  assert.deepStrictEqual(cells('opi.tb.promo'), ['*no', 'yes', 'yes']); const rings = cells('opi.tb.ring');
  assert.deepStrictEqual(rings.map((x) => /class="(tier-[^"]+)"/.exec(x)[1]), ['tier-none', 'tier-ring tier-ruby', 'tier-ring tier-obsidian']);
  assert.ok(rings.every((x) => x.includes('characters/' + WHO.id + '/portrait')) && rings[0][0] === '*' && /aria-label="not included"/.test(rings[0]) && /aria-label="included"/.test(rings[1]));
  const css = read('app/map.css'), still = /@media \(prefers-reduced-motion: reduce\) \{ [^}]*\.opi-tt \.tier-ring::before \{ animation: none; \} \}/.exec(css);
  assert.ok(still && still.index > css.indexOf('.opi-tt .tier-ring::before { animation: tier-turn'), 'it stands still for those who ask for less motion');
  // the measured rate stands under the table with what it means, beside the control (owner: "독트린 적중률이 형편없는데"), not left out
  assert.match(p.el.innerHTML, /126 groups against 5,?433 fleets of the next two weeks\. 22% matched the list in Silver, 33% the list in Ruby and 39% the list in Obsidian; with another group’s list it was 2%, 4% and 7%/);
  assert.deepStrictEqual(cells('opi.tb.fly'), ['*up to 3', 'up to 4', 'up to 5'], 'nobody has fewer than before');
  assert.deepStrictEqual(['opi.tb.chg', 'opi.tb.vs', 'opi.tb.self', 'opi.tb.reg'].map(cells), [['*no', 'yes', 'yes'], ['*no', 'no', 'yes'], ['*no', 'no', 'yes'], ['*no', 'yes', 'yes']]);
  assert.deepStrictEqual(['opi.tb.pal', 'opi.tb.palX'].map(cells), [['*no', 'up to 3', 'up to 8'], ['*no', 'no', 'yes']]);
  assert.deepStrictEqual(['opi.tb.foes', 'opi.tb.help', 'opi.tb.altd', 'opi.tb.far', 'opi.tb.many'].map(cells), [['*no', 'yes', 'yes'], ['*no', 'no', 'yes'], ['*no', 'no', 'yes'], ['*no', 'yes', 'yes'], ['*no', 'no', 'yes']]);
  assert.deepStrictEqual(['opi.tb.track', 'opi.tb.near'].map(cells), [['*up to 50', 'up to 100', 'up to 200'], ['*' + t('jumps', 3), 'up to 10 jumps', 'up to 20 jumps']]);
  // Cat's Eye Preview, a program of its own, is part of both (owner, 2027-01-01), with the way to it beside it
  const prev = /<tr><th scope="row">([^<]*) <a href="([^"]+)" target="_blank" rel="noopener">[^<]+<\/a><\/th>(.*?)<\/tr>/.exec(p.el.innerHTML); assert.ok(prev && prev[1] === t('opi.tb.prev') && /releases\/tag\/catseye-preview$/.test(prev[2]));
  assert.deepStrictEqual([...prev[3].matchAll(/opi-([yx])"/g)].map((m) => m[1]).join(''), 'xyy'); assert.ok(read('app/map.js').includes("return '" + prev[2] + "'"), 'the same address as in the Tools tab');
  const q = groupPanel({ on: { until: '', tier: 'Obsidian' } }, {}); assert.match(q.el.innerHTML, /<th scope="col" class="on"><svg class="gem gem-obsidian"[^]*?<\/svg>Obsidian<small>yours/);
  p.press('[data-opi-tiers]'); assert.match(p.el.innerHTML, /id="opiTiers" open/);
});

// a second table of the same name had taken the number's place, and a member's reports of a day were all kept
test('of a member\'s day the newest six reports stay on the device', async () => {
  const p = panel({ c: { sso: { current: () => WHO, member: () => ({ until: '', tier: 'Obsidian' }) } } }), ids = [3001, 3002, 3003, 3004, 3005, 3006, 3007, 3008]; for (const id of ids) await p.go(id);
  const l = JSON.parse(p.store.opiLast); assert.deepStrictEqual(l.map((x) => x.r.id), ids.slice(2)); assert.ok(l.every((x) => x.who === l[0].who));
});

// owner, 2026-12-23: "내가 지정할 수 있게 VIP 로 해서 황금색으로", then "VIP는 옵시디언/루비 모든 기능을 다 해제해야지"
test('VIP: golden, no daily count, and everything Obsidian shows', async () => {
  const store = {}, p = groupPanel({ on: { until: '2027-03-01', tier: 'VIP' } }, store); await openGroup(p); const h = p.el.innerHTML;
  assert.match(h, /gem-mark" title="VIP">/); assert.match(h, /Reader · no daily limit until 2027-03-01/); assert.ok(!store.opiUsed, 'not counted');
  for (const k of ['gdoc', 'gfc', 'gcore']) assert.match(h, new RegExp('opi-s-' + k), k); assert.ok(!/opi-more|opi-cover|From Ruby/.test(h), 'nothing is covered or offered');
  assert.match(h, /VIP: everything in Obsidian · no daily limit/); assert.ok(!/<th scope="col" class="on">/.test(h)); assert.ok(!/<th scope="col"[^>]*>(?:(?!<\/th>).)*VIP/.test(h), 'no tier to donate for');
  const as = async (tier) => { const q = panel({ c: { sso: { current: () => WHO, member: () => tier && { until: '', tier } } } }); for (const id of [B, 3003, 3004, A]) await q.go(id); return q; };
  const [v, o] = [await as('VIP'), await as('Obsidian')], cards = (q) => [...q.el.innerHTML.matchAll(/class="opi-sec opi-s-(\w+)( opi-cover)?/g)].map((m) => m[1] + (m[2] || ''));
  assert.match(v.el.innerHTML, /gem-mark" title="VIP"/); assert.ok(!v.store.opiUsed); assert.ok(cards(o).length > 5); assert.deepStrictEqual(cards(v), cards(o), 'a pilot\u2019s report has the same cards'); assert.ok(!cards(v).some((x) => /cover/.test(x)));
  const css = read('app/map.css'); assert.match(css, /\.tier-vip \{ --t1: #dca21f;/);
});

test('whoever it was opened to for a time is not counted', async () => {
  let open = false; const subs = [], p = panel({ c: { sso: { current: () => WHO, member: () => open, onMember: (f) => subs.push(f) } } });
  await p.go(A); await p.go(B); await p.go(3003); assert.match(p.el.innerHTML, /left today on this device: pilots 0, corps &amp; alliances 1 · resets in \d+/);
  open = { until: '2027-01-22' }; subs.forEach((f) => f()); assert.match(p.el.innerHTML, /Reader · no daily limit until 2027-01-22 \(EVE time\)/);
  open = { until: '' }; subs.forEach((f) => f()); assert.match(p.el.innerHTML, /Reader · no daily limit</);
  assert.ok(await p.go(3004)); assert.strictEqual(JSON.parse(p.store.opiUsed)[900].l.length, 3);
});

test('an alt whose losses zKillboard did not hand over is said to be unchecked, never "none"; reading on is free and finds it', async () => {
  let down = true; const p = panel({ refuse: (u) => down && u === `losses/characterID/${B}/` });
  await p.go(A);
  assert.match(p.el.innerHTML, /did not hand over 1 pages/); assert.match(p.el.innerHTML, /alts could not be checked/); assert.ok(!p.el.innerHTML.includes(t('opi.altsC0')));
  assert.match(p.el.innerHTML, /left today on this device: pilots 2, corps &amp; alliances 1</);
  down = false; p.press('[data-opi-more]'); for (let i = 0; i < 50 && /opi-miss/.test(p.el.innerHTML); i++) await tick(5);
  assert.ok(!/opi-miss|could not be checked/.test(p.el.innerHTML)); assert.match(p.el.innerHTML, /opi-alv-high/); assert.match(p.el.innerHTML, /left today on this device: pilots 2, corps &amp; alliances 1</);
  const clean = panel({}); await clean.go(3003); assert.ok(!/opi-miss/.test(clean.el.innerHTML)); assert.ok(clean.el.innerHTML.includes(t('opi.altsC0')), 'everything read and nobody found: said so');
});

test('the losses of the closest companions are asked for before the pages of the companions', async () => {
  const p = panel({}); await p.go(A);
  const i = (u) => p.asked.indexOf(u); assert.ok(i(`losses/characterID/${B}/`) > 0 && i(`losses/characterID/${B}/`) < i(`characterID/${B}/`), p.asked.join(' '));
});

test('a report opened again after a reload names its ships', async () => {
  const p = panel({}); await p.go(A); assert.match(p.el.innerHTML, /Prospect/);
  const q = panel({ store: p.store, ships: false }); await tick(30);
  assert.match(q.el.innerHTML, /Prospect/); assert.ok(!q.el.innerHTML.includes('#' + HULL), 'no type number');
});

// WCSSO.member(): the affiliation from ESI and the list the owner keeps in the notice repository
const CLIENT = /CLIENT_ID = '([0-9a-f]{32})'/.exec(read('app/sso.js'))[1];
const jwt = (id) => 'h.' + Buffer.from(JSON.stringify({ sub: 'CHARACTER:EVE:' + id, name: 'P', aud: [CLIENT, 'EVE Online'], iss: 'https://login.eveonline.com', exp: Date.now() / 1000 + 1200, scp: [] })).toString('base64url') + '.s';
// eve: the character EVE names when the login is renewed; 0: it refuses the login
const asPilot = (answer, open, eve = 51, more = {}) => {
  const m = new Map([['wcmap:sso', JSON.stringify({ cur: 51, chars: [{ id: 51, name: 'P', rt: 'x' }], extra: [] })]]), asked = [];
  const st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  const ctx = { addEventListener() {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: st, URLSearchParams, setTimeout, clearTimeout, AbortController, atob, btoa, TextDecoder,
    fetch: async (u, o) => { if (/^https:\/\/login\.eveonline/.test(u)) return eve ? { ok: true, json: async () => ({ access_token: jwt(eve), refresh_token: 'x', expires_in: 1199 }) } : { ok: false, status: 400, json: async () => ({ error: 'invalid_grant' }) }; asked.push([u, o.body]); return /esi\.evetech/.test(u) ? answer() : open ? open(u) : { ok: false, status: 404 }; } };
  Object.assign(ctx, more); ctx.window = ctx; vm.runInNewContext(read('app/sso.js'), ctx); return { S: ctx.WCSSO, asked, ctx, m };
};
const from = (corp, ally) => () => ({ ok: true, json: async () => [{ character_id: 51, corporation_id: corp, alliance_id: ally }] });
const plain = (x) => JSON.parse(JSON.stringify(x));
const CATS = 99012067, cats = () => ({ ok: true, json: async () => ({ items: [], unlimited: [{ kind: 'alliance', id: CATS, name: 'United Cats', tier: 'Obsidian', from: '2020-01-01', until: '2099-12-22' }] }) });
const ask = async (a, open, eve) => { const x = asPilot(a, open, eve); let n = 0; x.S.onMember(() => n++); const first = x.S.member(); await tick(5); return { first, now: plain(x.S.member()), told: n, esi: x.asked.filter((y) => /esi\./.test(y[0])), lists: x.asked.filter((y) => !/esi\./.test(y[0])).map((y) => y[0]) }; };

test('the corporation and alliance come from ESI, no alliance has a tier without a row on the list, and an unanswered question means no', async () => {
  assert.strictEqual((await ask(from(1, CATS))).now, false, 'United Cats is a row like any other (owner, 2026-12-23)');
  const cat = await ask(from(1, CATS), cats); assert.deepStrictEqual([cat.first, cat.now, cat.told, cat.esi.length], [false, { until: '2099-12-22', tier: 'Obsidian' }, 1, 1]);
  assert.match(cat.esi[0][0], /^https:\/\/esi\.evetech\.net\/characters\/affiliation\?/); assert.strictEqual(cat.esi[0][1], '[51]');
  assert.deepStrictEqual([(await ask(from(1, 99000001))).now, (await ask(from(1))).now, (await ask(() => { throw new Error('offline'); })).now, (await ask(() => ({ ok: false, status: 502 }))).now], [false, false, false, false]);
});

test('the owner opens the analyses to a pilot, a corporation or an alliance for a time', async () => {
  const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10), list = (unlimited) => () => ({ ok: true, json: async () => ({ v: 1, items: [], notices: [], unlimited }) });
  const now = async (unlimited) => (await ask(from(98000007, 99000008), list(unlimited))).now;
  const till = day(30), row = (kind, id, o) => Object.assign({ kind, id, name: 'x', from: day(-1), until: till }, o);
  assert.deepStrictEqual([await now([row('character', 51)]), await now([row('corporation', 98000007)]), await now([row('alliance', 99000008)])], Array(3).fill({ until: till, tier: 'Ruby' }), 'a row without a tier is the lower one');
  assert.deepStrictEqual(await now([row('corporation', 98000007, { until: undefined })]), { until: '', tier: 'Ruby' }, 'no last day');
  assert.deepStrictEqual(await now([row('character', 51, { until: day(0) })]), { until: day(0), tier: 'Ruby' }, 'the last day counts');
  assert.deepStrictEqual([await now([row('character', 51, { until: day(-1) })]), await now([row('character', 51, { from: day(1) })]), await now([row('character', 52), row('corporation', 51), row('alliance', 99000009)]), await now(undefined)], [false, false, false, false]);
  assert.deepStrictEqual(await now([row('character', 51, { until: day(3) }), row('alliance', 99000008)]), { until: till, tier: 'Ruby' }, 'the one that lasts longest');
  assert.deepStrictEqual(await now([row('alliance', 99000008), row('character', 51, { until: day(3), tier: 'Obsidian' })]), { until: day(3), tier: 'Obsidian' }, 'the higher tier while it lasts');
  assert.deepStrictEqual(await now([row('character', 51, { tier: 'VIP' })]), { until: till, tier: 'VIP' });
  assert.deepStrictEqual(await now([row('character', 51, { tier: 'VIP', until: '' }), row('corporation', 98000007)]), { until: '', tier: 'VIP' }, 'VIP goes before the others: it has everything');
  assert.strictEqual((await now([row('character', 51, { tier: 'VIP' }), row('corporation', 98000007, { tier: 'Obsidian', until: '' })])).tier, 'VIP');
  // the repository first, the copy on the site when it does not answer
  const x = await ask(from(98000007, 0), (u) => (/raw\.githubusercontent\.com/.test(u) ? { ok: false, status: 503 } : list([row('corporation', 98000007)])()));
  assert.deepStrictEqual([x.now, x.told], [{ until: till, tier: 'Ruby' }, 1]); assert.deepStrictEqual(x.lists, ['https://raw.githubusercontent.com/catseye-eve/notice/main/banners.json', 'https://catseye-eve.github.io/CatsEye/data/banners.json']);
});

// reported 2026-12-23: a tier for whoever types another character's id, or an own list, into the browser's storage
test('a tier needs EVE\'s own word for the character, and only the real list counts', async () => {
  const home = from(1, CATS);
  assert.deepStrictEqual((await ask(home, cats)).now, { until: '2099-12-22', tier: 'Obsidian' });
  assert.strictEqual((await ask(home, cats, 0)).now, false, 'a made-up login: EVE refuses it');
  assert.strictEqual((await ask(home, cats, 52)).now, false, 'another id over an own login: EVE names the real character');
  const mine = [{ kind: 'character', id: 51, name: 'x', from: '2020-01-01' }], x = asPilot(from(1, 2), (u) => ({ ok: true, json: async () => ({ items: [], unlimited: /evil/.test(u) ? mine : [] }) }));
  x.ctx.localStorage = { getItem: (k) => (k === 'wcmap:bannerSrc' ? '"https://evil.example/b.json"' : null), setItem() {}, removeItem() {} };
  x.S.member(); await tick(5); assert.strictEqual(x.S.member(), false); assert.ok(!x.asked.some((y) => /evil/.test(y[0])));
  for (const f of ['app/sso.js', 'app/map.js']) assert.ok(!read(f).includes('bannerSrc'), f);
  try { x.S.member = () => ({ until: '', tier: 'Obsidian' }); } catch (e) { /* strict mode says so */ }
  try { x.ctx.WCSSO = { member: () => ({ until: '', tier: 'Obsidian' }) }; } catch (e) { /* the same */ }
  assert.strictEqual(x.ctx.WCSSO.member(), false, 'neither the function nor the object can be put in its place');
});

// owner, 2026-12-23: he changed his alliance's row, and his own open page kept the old tier
test('a page that stays open follows the list by itself, and a save in the owner window counts at once', async () => {
  let tier = 'Obsidian', gone = 0, minute = null; const RAW = /^https:\/\/raw\./, API = /^https:\/\/api\.github\.com\/repos\/catseye-eve\/notice\/contents\/banners\.json\?ref=main$/;
  const list = () => ({ ok: true, json: async () => ({ items: [], unlimited: [{ kind: 'alliance', id: CATS, name: 'x', tier, from: '2020-01-01' }] }) });
  const Clock = class extends Date { constructor(...a) { super(...(a.length ? a : [Date.now() + gone])); } static now() { return Date.now() + gone; } };
  const document = { hidden: false }, x = asPilot(from(1, CATS), list, 51, { document, Date: Clock, setInterval: (f, ms) => { if (ms === 60000) minute = f; } });
  const lists = (re) => x.asked.filter((y) => re.test(y[0])).length, pass = async (n) => { for (let i = 0; i < n; i++) { gone += 60000; minute(); await tick(3); } };
  let told = 0; x.S.onMember(() => told++);
  minute(); await tick(3); assert.strictEqual(x.asked.length, 0, 'a page that never needed a tier asks nothing');
  x.S.member(); await tick(5); assert.deepStrictEqual([x.S.member().tier, told, lists(RAW)], ['Obsidian', 1, 1]);
  tier = 'VIP'; await pass(8); assert.deepStrictEqual([told, lists(RAW)], [1, 1]);
  document.hidden = true; await pass(5); assert.strictEqual(lists(RAW), 1, 'nothing while nobody looks'); document.hidden = false;
  await pass(1); assert.deepStrictEqual([x.S.member().tier, told, lists(RAW)], ['VIP', 2, 2]); await pass(5); assert.strictEqual(told, 2, 'told once');
  assert.strictEqual(lists(API), 0); tier = 'Ruby'; x.S.recheck(); await tick(5);
  assert.deepStrictEqual([x.S.member().tier, told, lists(API), lists(RAW)], ['Ruby', 3, 1, 2], 'not the copy, which may be five minutes old');
  await pass(20); assert.strictEqual(lists(API), 1, 'after that the copy again'); assert.ok(lists(RAW) >= 3);
  assert.match(read('app/admin.js'), /if \(tiers && root\.WCSSO && root\.WCSSO\.recheck\) root\.WCSSO\.recheck\(\);/);
});
test('a tier that ends with the day goes from an open page', async () => {
  let gone = 0, minute = null, told = 0; const today = new Date().toISOString().slice(0, 10);
  const Clock = class extends Date { constructor(...a) { super(...(a.length ? a : [Date.now() + gone])); } static now() { return Date.now() + gone; } };
  const x = asPilot(from(1, CATS), () => ({ ok: true, json: async () => ({ items: [], unlimited: [{ kind: 'character', id: 51, name: 'x', tier: 'Ruby', until: today }] }) }), 51, { document: { hidden: false }, Date: Clock, setInterval: (f, ms) => { if (ms === 60000) minute = f; } });
  x.S.onMember(() => told++); x.S.member(); await tick(5); assert.strictEqual(told, 1); minute(); assert.strictEqual(told, 1);
  gone = DAY; minute(); await tick(3); assert.deepStrictEqual([x.S.member(), told], [false, 2]);
});

// what the hidden banners go by (app/map.js promoTier()): "no" only when everybody has answered
test('best() tells a pilot without a tier from one nobody could ask about', async () => {
  const go = async (a, open, eve, more) => { const x = asPilot(a, open, eve); if (more) x.m.set('wcmap:sso', JSON.stringify(more)); x.S.best(true); await tick(8); return plain(x.S.best(true)); };
  const none = () => ({ ok: true, json: async () => ({ items: [], unlimited: [] }) }), off = () => { throw new Error('offline'); };
  assert.deepStrictEqual(await go(from(1, CATS), cats), { until: '2099-12-22', tier: 'Obsidian' });
  assert.deepStrictEqual([await go(from(1, 2), none), await go(off, none), await go(from(1, 2), off), await go(from(1, 2), none, 0), await go(from(1, 2), none, 51, { cur: 0, chars: [] })], [false, null, null, null, null]);
  // another character of this device has the tier
  const two = () => ({ ok: true, json: async () => [{ character_id: 51, corporation_id: 1 }, { character_id: 52, corporation_id: 2, alliance_id: CATS }] });
  const y = asPilot(two, cats, 52); y.m.set('wcmap:sso', JSON.stringify({ cur: 51, chars: [{ id: 51, name: 'P', rt: 'x' }, { id: 52, name: 'Q', rt: 'y' }], extra: [] }));
  y.S.best(true); await tick(8); assert.strictEqual(y.S.member(), false); assert.strictEqual(plain(y.S.best(true)).tier, 'Obsidian');
});

// the ring round the portraits and the last day in the character window (owner, 2026-12-23)
test('the window asks once for all characters, and a character without EVE’s own word shows no tier', async () => {
  const two = () => ({ ok: true, json: async () => [{ character_id: 51, corporation_id: 1, alliance_id: CATS }, { character_id: 52, corporation_id: 2, alliance_id: CATS }] });
  const x = asPilot(two, cats); x.m.set('wcmap:sso', JSON.stringify({ cur: 51, chars: [{ id: 51, name: 'P', rt: 'x' }, { id: 52, name: 'Q', rt: 'y' }, { id: 53, name: 'R', rt: 'z', bad: true }], extra: [] }));
  let n = 0; x.S.onMember(() => n++); assert.deepStrictEqual(plain(x.S.tiers()), { 51: false, 52: false }); await tick(20);
  // the login of 52 answers with the name of 51: no tier for 52, though the alliance is right
  assert.deepStrictEqual(plain(x.S.tiers()), { 51: { until: '2099-12-22', tier: 'Obsidian' }, 52: false }); assert.ok(n >= 1);
  const esi = x.asked.filter((y) => /esi\./.test(y[0])); assert.deepStrictEqual(esi.map((y) => y[1]), ['[51,52]']);
  x.S.member(); x.S.tiers(); await tick(5); assert.strictEqual(x.asked.filter((y) => /esi\./.test(y[0])).length, 1, 'known for an hour');
});
test('the portrait of a supporter has a ring, everybody else’s is as before', () => {
  const src = read('app/map.js'), i = src.indexOf('  function tierTill('), ctx = { esc: String, locale: () => 'ko-KR', t: (k, a) => (k === 'sso.till' ? a + '까지' : k), Date }; assert.ok(i > 0);
  vm.runInNewContext(src.slice(i, src.indexOf('  function closeSso(', i)) + '\nthis.f = pilotFace; this.till = tierTill;', ctx);
  assert.match(ctx.f(7, 20, { tier: 'Obsidian' }), /^<span class="tier-ring tier-obsidian"><img src="https:\/\/images\.evetech\.net\/characters\/7\/portrait\?size=64" width="20"/);
  assert.match(ctx.f(7, 32, { tier: 'VIP' }), /^<span class="tier-ring tier-vip"/); assert.match(ctx.f(7, 32, { tier: 'Ruby' }), /tier-ruby" style="--at:-\d+ms">/); assert.match(ctx.f(7, 32, false), /^<img /);
  assert.deepStrictEqual([ctx.till({ until: '2036-12-22' }), ctx.till({ until: '' })], ['2036년 12월 22일까지', 'sso.noEnd']);
  const css = read('app/map.css'); assert.match(css, /prefers-reduced-motion: reduce\) \{ \.tier-ring::before/); assert.match(css, /@keyframes tier-turn \{ to \{ transform: rotate\(360deg\); \} \}/);
});

// owner, 2026-12-23: whoever never opens the table does not learn how to get more than three a day
test('the count line names the membership and opens its table; a member does not see the button', async () => {
  let open = false; const subs = [], p = panel({ c: { sso: { current: () => WHO, member: () => open, onMember: (f) => subs.push(f) } } });
  const line = () => /<div class="opi-limit">(.*?)<\/div>/.exec(p.el.innerHTML)[1];
  assert.match(line(), /<button type="button" class="mbr" data-opi-tiers>Membership: no daily limit</); assert.ok(!/id="opiTiers" open/.test(p.el.innerHTML));
  p.press('[data-opi-tiers]'); assert.match(p.el.innerHTML, /id="opiTiers" open/); assert.match(p.el.innerHTML, /Group data is renewed every day, and we keep working on the accuracy/);
  open = { until: '2027-01-22', tier: 'Ruby' }; subs.forEach((f) => f()); assert.ok(!/class="mbr"/.test(line()));
  for (const [f, re] of [['app/oplocal.js', /c\.tiers && !g\.free \?/], ['app/util.js', /analyse: analyse, tiers: tiers/], ['app/map.js', /data-sso="tiers"/]]) assert.match(read(f), re, f);
});

const plainGem = () => { const src = read('app/opintel.js'), i = src.indexOf('  var gem = (function'); return new Function(src.slice(i, src.indexOf('\n  })();', i) + 9) + '\nreturn gem;')(); };
// owner, 2026-12-23: a stone at the right end of a result, and "유나이티드캣츠는 왜 실버로 뜨냐": a pilot's result said Silver to everybody.
// Then: "영어로 이름을 적지는 말고 그냥 저 보석만 아주 작게": the stone alone, 16 pixels
test('a result shows the small stone of the reader’s own tier, without its name, a pilot’s too', async () => {
  for (const [open, tier] of [[false, 'Silver'], [{ until: '2027-01-22', tier: 'Ruby' }, 'Ruby'], [{ until: '2036-12-22', tier: 'Obsidian' }, 'Obsidian']]) {
    const p = panel({ c: { sso: { current: () => WHO, member: () => open, onMember() {} } } }); await p.go(A);
    const head = /<header class="opi-top">.*?<\/header>/.exec(p.el.innerHTML)[0];
    assert.match(head, new RegExp('<span class="gem-mark" title="' + tier + '"><svg class="gem gem-' + tier.toLowerCase() + '"[^>]*width="16"[^]*?</svg></span><div class="opi-duels">'), tier);
    assert.ok(!new RegExp('>[^<]*(Tier: |Eye )' + tier).test(p.el.innerHTML), 'the name is written nowhere in the result');
  }
  const gem = plainGem(); assert.strictEqual(gem('Gold', 40), ''); assert.ok(!/id=|url\(/.test(gem('Ruby', 40)), 'nothing that could clash between two of them');
  // owner, 2026-12-23: "좀더.. 진짜 보석처럼": pictures from tools/gems/make.py, inside the code so that a saved page has them too
  const pics = ['Silver', 'Ruby', 'Obsidian', 'VIP'].map((x) => Buffer.from(/href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/.exec(gem(x, 36))[1], 'base64'));
  for (const b of pics) { assert.strictEqual(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP'); assert.strictEqual(b.readUInt32LE(4) + 8, b.length, 'whole'); assert.ok(b.length < 4500, 'small'); }
  assert.strictEqual(new Set(pics.map(String)).size, 4);
});

// ---- the box takes one name; what belongs to the d-scan and local page goes there ----
const util = require('../app/util.js');
test('the box tells a name, a local list and a d-scan apart', () => {
  const ask = util.askKind, scan = '33697\tMy ship\tProspect\t12 km\n587\tOther\tRifter\t1,204 km\n';
  assert.deepStrictEqual(ask('Pilot One').kind, 'one');
  assert.deepStrictEqual(ask('Pilot One\nPilot Two\n'), { kind: 'list', names: ['Pilot One', 'Pilot Two'] });
  assert.strictEqual(ask(scan).kind, 'scan');
});

test('a pasted local or d-scan goes to the page that reads those, and the way back from a pilot of a local list', async () => {
  const sent = []; let back = 0;
  const p = panel({ c: { asked: util.askKind, toIntel: (s, k) => sent.push([k, s]), back: () => back++ } });
  p.input.value = 'Pilot One\nPilot Two'; p.press('#opiGo'); await tick(5);
  p.input.value = '33697\tMy ship\tProspect\t12 km\n587\tOther\tRifter\t1,204 km'; p.press('#opiGo'); await tick(5);
  assert.deepStrictEqual(sent.map((x) => x[0]), ['list', 'scan']); assert.strictEqual(sent[0][1], 'Pilot One\nPilot Two'); assert.strictEqual(p.asked.length, 0);
  assert.ok(!/id="opiBack"/.test(p.el.innerHTML));
  await p.O.open({ kind: 'character', id: A, name: 'Pilot ' + A, from: 'local' }); assert.match(p.el.innerHTML, /id="opiBack">← Back to the local list</);
  p.press('#opiBack'); assert.strictEqual(back, 1); assert.ok(!/id="opiBack"/.test(p.el.innerHTML)); assert.match(p.el.innerHTML, /opi-rep/, 'the report stays');
});

test('zKillboard not answering: the message says when to try again, not "timeout"', async () => {
  const held = (why) => () => { const e = new Error('timeout'); e.until = Date.now() + 150000; e.why = why; return Promise.reject(e); };
  const a = panel({ c: { zk: held('busy') } }); await a.go(A);
  assert.match(a.el.innerHTML, /isn’t answering right now\. Try again in about 3 min\. Today’s analysis was not used\./); assert.ok(!/timeout/.test(a.el.innerHTML)); assert.strictEqual(a.store.opiUsed, undefined);
  const b = panel({ c: { zk: held('limit') } }); await b.go(A); assert.match(b.el.innerHTML, /paused us for asking too often\. Try again in 3 min/);
});
