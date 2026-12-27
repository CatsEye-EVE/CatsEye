// The pages Privacy and Licence (app/legal.js): the licence is LICENSE word for word, the seven languages say the same
// number of things, and the figures of the privacy page are those of the code.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const L = require('../app/legal.js'), T = require('../app/i18n.js');

const LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'], ALL = LANGS.map((l) => [l, JSON.stringify(L.TEXT[l])]);

test('the licence and the EVE notice are the ones the repository already has', () => {
  assert.equal(L.LICENSE, read('LICENSE').replace(/\r\n/g, '\n').trimEnd());
  assert.ok(read('map.html').includes(L.EVE));
  for (const p of L.PARTS) if (p[2]) assert.ok(read(p[2].split('/blob/main/')[1]).includes('SIL Open Font License'), p[0]);
});

test('every language has every sentence', () => {
  assert.deepEqual(Object.keys(L.TEXT), LANGS);
  const shape = (v) => (typeof v === 'string' ? (assert.ok(v.trim()), 1) : Array.isArray(v) ? v.map(shape) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])));
  for (const l of LANGS) assert.deepEqual(shape(L.TEXT[l]), shape(L.TEXT.en), l);
  for (const l of LANGS) { assert.equal(L.TEXT[l].lic.data[1].length, L.DATA.length, l); assert.equal(L.TEXT[l].lic.parts[1].length, 3, l); }
  const marks = (s) => [...s.matchAll(/\{([\w.]+)\}/g)].map((m) => m[1]).sort();
  for (const [l, s] of ALL) assert.deepEqual(marks(s), marks(JSON.stringify(L.TEXT.en)), l);
  for (const k of new Set(marks(ALL[0][1]))) if (!['mail', 'kit', 'wipe', '0'].includes(k)) assert.equal(T[k].length, 7, k);
  const w = new RegExp("wipe: \\['" + LANGS.map((l) => L.WIPE[l].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join("', '") + "'\\]");
  assert.match(read('app/syncwin.js'), w, 'the button as the sync window names it');
  for (const k of ['util.priv', 'util.lic', 'util.docError', 'util.home.guide', 'util.home.priv', 'util.home.lic', 'util.home.about']) assert.ok(T[k].length === 7 && T[k].every(Boolean), k);
});

test('the figures of the privacy page are those of the code', () => {
  const sync = read('server/sync/worker.js'), draw = read('app/draw.js'), sso = read('app/sso.js');
  assert.match(sync, /KEEP = \{ lapse: 90, idle: 365 \}/);
  assert.match(read('server/reports/worker.js'), /keep: 365 \}/, 'short links');
  assert.match(draw, /ONLINE_MS = 30000/); assert.match(draw, /STATS_MS = 180000/);
  assert.match(draw, /BROKERS = \['wss:\/\/broker\.emqx\.io[^']*', 'wss:\/\/broker\.hivemq\.com[^']*'\]/);
  assert.match(read('app/ledger.js'), /KEEP_DAYS = 1096/);
  assert.match(read('app/promo.js'), /api\.web3forms\.com/); assert.match(read('app/promo.js'), new RegExp("MAIL = '" + L.MAIL.replace(/\./g, '\\.') + "'"));
  for (const [l, s] of ALL) for (const n of ['90', '365', '30', '3', 'EMQX', 'HiveMQ', 'Web3Forms', 'Cloudflare', 'GitHub']) assert.ok(s.includes(n), l + ' ' + n);
  // never asked for: mail, contacts, anything of a corporation
  assert.doesNotMatch(sso, /'esi-(?:mail|corporations?)\.|contacts|_corporation_|read_corporation/);
  // nobody else is asked for anything: a new address in the page code has to go into the table first
  const known = /^(?:(?:www\.|r2z2\.)?zkillboard\.com|esi\.evetech\.net|images\.evetech\.net|sde\.evetech\.net|login\.eveonline\.com|(?:www|support|developers|store)\.eveonline\.com|mrd-e\.github\.io|store\.steampowered\.com|api\.eve-scout\.com|market\.fuzzwork\.co\.uk|(?:raw\.githubusercontent|api\.github|github)\.com|catseye-eve\.github\.io|catseye-(?:sync|reports)\.evecatseye\.workers\.dev|api\.web3forms\.com|broker\.emqx\.io|broker\.hivemq\.com|relay\.example\.com|(?:br\.evetools|evemaps\.dotlan|signalcartel)\.(?:org|net)|warbeacon\.net|evewho\.com|discord\.gg|discord(?:app)?\.com|wiki\.eveuniversity\.org|funzinnu\.com|www\.(?:twitch\.tv|youtube\.com))$/;   // the last two are a pilot's own channel: links, opened by a click only
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '../app');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js') && !/^(guide|i18n|about)/.test(x)))
    for (const m of read('app/' + f).matchAll(/(?:https|wss):\/\/([a-z0-9.-]+\.[a-z]{2,})/g)) assert.match(m[1], known, f);
});
