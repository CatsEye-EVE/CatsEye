// the two combat analyses on the D-scan page (app/dscan-fight.js; owner, 2026-12-22) and the login that comes back there
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { read } = require('./helpers');

const tick = (ms) => new Promise((ok) => setTimeout(ok, ms || 0));
const box = { window: {} }; vm.runInNewContext(read('data/map.js'), box);
const MAP = box.window.WC_MAP, JITA = 30000142, AMAMAKE = 30002537;

function load() {
  const ctx = { document: { getElementById: () => null, querySelector: () => null }, Intl, URL, setTimeout, clearTimeout, Promise, WCText: require('../app/i18n.js') };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(read('app/dscan-fight.js'), ctx); return ctx;
}

test('systems by name, region, kind of space and distance, as the full app gives them', () => {
  const F = load().WCDscanFight; let l = 'en'; const s = F.systems(MAP, () => l);
  assert.deepStrictEqual([s.name(JITA), s.regionName(s.region(JITA)), s.space(JITA), s.space(AMAMAKE)], ['Jita', 'The Forge', 'h', 'l']);
  assert.strictEqual(s.space(MAP.s.find((r) => r[8] <= 0)[0]), 'n');
  assert.ok(Math.abs(s.ly(JITA, JITA)) < 1e-9 && s.ly(JITA, AMAMAKE) > 5 && s.ly(JITA, 1) === null);
  assert.deepStrictEqual([s.find('jita'), s.find('지타'), s.find('amama'), s.find(''), s.find('no such system')], [JITA, JITA, AMAMAKE, 0, 0]);
  l = 'ko'; assert.strictEqual(s.name(JITA), '지타'); l = 'ja'; assert.notStrictEqual(s.name(JITA), 'Jita');
  assert.deepStrictEqual([s.name(5), s.region(5), s.space(5)], ['', 0, '']);
});

test('the analyses get everything they ask of the full app, and the systems are loaded with the ships', async () => {
  const ctx = load(), files = [], api = { t: (k) => k, lang: () => 'en', nameLang: () => 'en', num: String, when: String, ago: String, tzOff: () => 0, esiGet() {},
    loadScript: (f) => { files.push(f); if (f === 'data/map.js') ctx.WC_MAP = MAP; return Promise.resolve(); },
    fit: () => ({ t: api.t, lang: api.lang, nameLang: api.nameLang, load() {}, save() {}, loadScript: api.loadScript, mine: () => [], zk() {}, esiPost() {}, typeName() {}, typeSlots() {} }) };
  const c = ctx.WCDscanFight.context(api, {}, 'https://catseye-eve.github.io/CatsEye/', { chars: () => [{ id: 1, name: 'Reader' }], current: () => null });
  const optional = ['debug', 'notable', 'portrait', 'coalOf', 'hull'];   // each is tested for before it is used
  const used = new Set(); ['opintel', 'oplocal', 'opfit'].forEach((f) => { for (const m of read(`app/${f}.js`).matchAll(/(?<![\w.$])(?:S\.c|c)\.([a-zA-Z]+)\(/g)) used.add(m[1]); });
  const full = /function opiCtx\(\) \{([^]*?)\n {2}\}\n/.exec(read('app/map.js'))[1], given = [...used].filter((k) => new RegExp(`\\b${k}: `).test(full));
  assert.ok(given.length > 15, given.join()); assert.deepStrictEqual(given.filter((k) => !optional.includes(k) && typeof c[k] !== 'function'), []);
  assert.strictEqual(c.sysLink(JITA), '', 'before the systems are there: nothing, not a broken link');
  await c.loadShips(); await c.loadShips(); assert.deepStrictEqual(files, ['data/ships.js', 'data/map.js']);
  assert.match(c.sysLink(JITA), /href="https:\/\/catseye-eve\.github\.io\/CatsEye\/#sys=30000142"[^>]*>Jita</);
  assert.strictEqual(c.isk(2.94e12), '2.9T'); assert.strictEqual(c.sizeName(2), 'Battleship'); assert.strictEqual(c.mine()[0], 'Reader');
});

test('the login works on /d/ and nowhere else outside the app, asks EVE for the app\'s address and is marked for the way back', async () => {
  const make = (href) => {
    const m = new Map(), st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }, went = [];
    const u = new URL(href), ctx = { addEventListener() {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: st, URLSearchParams, URL, TextEncoder, TextDecoder, btoa, atob, crypto: globalThis.crypto,
      setTimeout, clearTimeout, AbortController, history: { state: null, replaceState(_s, _t, x) { ctx.location.shown = x; } }, location: { href, search: u.search, hash: u.hash, pathname: u.pathname, assign: (x) => went.push(x) } };
    ctx.window = ctx; vm.runInNewContext(read('app/sso.js'), ctx); return { S: ctx.WCSSO, ctx, m, went };
  };
  const O = 'https://catseye-eve.github.io';
  assert.deepStrictEqual(['/d/', '/d/#lc=zabcd', '/d/?code=1&state=2', '/CatsEye/', '/d/x.html', '/other/'].map((p) => make(O + p).S.available()), [true, true, true, true, false, false]);
  assert.strictEqual(make('https://example.com/d/').S.available(), false);
  const sent = async (href) => { const x = make(href); x.S.login().catch(() => {}); for (let i = 0; i < 40 && !x.went.length; i++) await tick(5); return { ...x, url: new URL(x.went[0]), all: JSON.parse(x.m.get('wcmap:ssoPending')) }; };
  const d = await sent(O + '/d/#lc=zabcd'), a = await sent(O + '/CatsEye/');
  assert.strictEqual(d.url.searchParams.get('redirect_uri'), O + '/CatsEye/');
  const p = d.all[d.url.searchParams.get('state')]; assert.deepStrictEqual([p.to, p.h], ['d', '#lc=zabcd']);
  assert.strictEqual(a.all[a.url.searchParams.get('state')].to, undefined);
  d.ctx.location.search = '?error=access_denied&state=' + d.url.searchParams.get('state'); d.ctx.location.href = O + '/d/' + d.ctx.location.search;
  await assert.rejects(d.S.resume(), /access_denied/); assert.strictEqual(d.ctx.location.shown, '/d/#lc=zabcd', 'the list the login left from is in the address again');
});

test('the page reads them with the first use of either, or when a login comes back', () => {
  const src = read('app/dscan-page.js'), util = read('app/util.js');
  assert.match(src, /opi: function \(el\) \{ return fights\(\)/); assert.match(src, /threat: function \(\) \{ return fights\(\)/);
  assert.match(src, /if \(from\) window\.WCUtil\.go\('opi'\); else fights\(\)/, 'a login goes back to the tab it was asked for on');
  assert.strictEqual((src.match(/fights\(\)/g) || []).length, 4, 'and nothing else starts them');
  assert.match(src, /if \(location\.hash === '#opi'\) \{ window\.WCUtil\.go\('opi'\); return; \}/);
  assert.match(src, /loadScript\('app\/sso\.js'\)/); assert.match(src, /loadScript\('app\/dscan-fight\.js'\)/);
  assert.ok(util.indexOf('id="oplBox"') > util.indexOf('function dscanCard') && util.indexOf('id="oplBox"') < util.indexOf('function opiCard'), 'the check of a local stands under the local list');
});
