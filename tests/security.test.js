// What an attacker tried against the rooms, the links and the build, kept as tests (2026-12-23). A change that opens one of
// these again fails here, before it is released.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { read, ROOT } = require('./helpers');

// app/draw.js with a stand-in page; join, createLocked and knock only note that they were asked
function rooms(hash, o = {}) {
  const kept = new Map(Object.entries(o.kept || {})), noted = [], saved = {};
  const store = { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
  const location = { hash, pathname: '/CatsEye/map.html', search: '' };
  const ctx = { document: { getElementById: () => null, hidden: false }, location, sessionStorage: store, crypto: globalThis.crypto, TextEncoder, TextDecoder, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, noted,
    history: { state: null, replaceState: (_s, _t, u) => { location.hash = u.includes('#') ? u.slice(u.indexOf('#')) : ''; } },
    WCRoomLock: {}, WCSSO: { available: () => true, pass: { current: () => (o.pass === false ? null : { id: 1, name: 'Pilot One' }) } } };
  ctx.window = ctx;
  const src = read('app/draw.js');
  const put = (s, a, b) => { assert.ok(s.includes(a), a); return s.replace(a, b); };
  let s = put(src, '  function join(code, name, relay) {\n', '  function join(code, name, relay) {\n    noted.push(["join", code, relay]); return;\n');
  s = put(s, '  function createLocked(', '  function createLocked() { noted.push(["make"]); return Promise.resolve(); }\n  function createLockedReal(');
  s = put(s, '  window.WCDraw = {', '  window.T = { okU: okU, handle: handle, goOn: goOn, lockState: lockState, setApi: function (a) { api = a; }, setRoom: function (r) { room = r; } };\n  window.WCDraw = {');
  vm.runInNewContext(s, ctx);
  ctx.T.setApi({ load: (_k, d) => d, save: (k, v) => { saved[k] = v; }, redraw() {}, canNet: true, t: (k) => k });
  return { T: ctx.T, asked: noted, location, kept, ctx, saved };
}

test('a room member cannot change the page through the id it sends', () => {
  const { T, ctx } = rooms(''), me = { me: { u: 'mmmmmmmmmm' } };
  for (const u of ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', 'valueOf', '', 'a', 'ABCDEFGHJK', 'aaaaaaaaaaa', '<b>aaaaaa>', 5, null, {}, ['aaaaaaaaaa'], 'mmmmmmmmmm']) assert.equal(T.okU({ u }, me), false, String(u));
  assert.equal(T.okU({ u: 'abcdefgh23' }, me), true, 'the ids the app makes');
  assert.equal(T.okU(null, me), false);
  const r = { me: me.me, peers: vm.runInContext('Object.create(null)', ctx), waiting: {}, shapes: [] }; T.setRoom(r);
  for (const k of ['hi', 'cur', 'add', 'ch', 'st', 'bye', 'x']) T.handle({ k, u: '__proto__', n: 'x', c: '#ffffff', x: 1, y: 1 });
  assert.deepEqual(vm.runInContext('(function () { var l = []; for (var k in {}) l.push(k); return l.join(); })()', ctx), '', 'nothing on every object of the page');
  assert.equal(Object.keys(r.peers).length, 0);
  const L = T.lockState('LABCDEFGHJK');
  for (const k of ['beacons', 'tried', 'seen', 'knocks']) assert.equal(Object.getPrototypeOf(L[k]), null, k);
  assert.match(read('app/draw.js'), /room = \{ code: code, me: me, peers: Object\.create\(null\)/);
  assert.ok(!/\b(others|share\.(seen|skew|wait)) = \{\}/.test(read('app/chain.js')), 'the chain keeps them the same way');
});

test('a link alone neither joins a room nor makes one, only the way back from the own login does', () => {
  const go = '#room=L-ABCDE-FGHJK&relay=wss%3A%2F%2Fevil.example%2Fmqtt&go=1', mark = (h, age = 0) => ({ 'wcmap:roomGo': JSON.stringify({ h, t: Date.now() - age }) });
  for (const h of [go, '#newlock=1']) {
    let x = rooms(h); x.T.goOn(); assert.deepEqual(x.asked, [], h); assert.ok(!/go=1|newlock=1/.test(x.location.hash), 'taken out of the address');
    x = rooms(h, { kept: mark('#room=L-22222-22222&go=1') }); x.T.goOn(); assert.deepEqual(x.asked, [], 'the mark of another room');
    x = rooms(h, { kept: mark(h, 31 * 60e3) }); x.T.goOn(); assert.deepEqual(x.asked, [], 'an old mark');
    x = rooms(h, { kept: mark(h), pass: false }); x.T.goOn(); assert.deepEqual(x.asked, []); assert.ok(x.kept.has('wcmap:roomGo'), 'still waiting for the login');
    x = rooms(h, { kept: mark(h) }); x.T.goOn(); assert.equal(x.asked.length, 1, h); assert.ok(!x.kept.has('wcmap:roomGo'), 'counts once');
    x.location.hash = h; x.T.goOn(); assert.equal(x.asked.length, 1, 'not a second time');
  }
  assert.match(read('app/draw.js'), /if \(relay !== pendingRelay\) api\.save\('drawBroker', relay\)/, 'the relay of a link is not kept for later rooms');
});

test('a name out of a paste, a link or a log cannot change the page either', async () => {
  const util = require('../app/util.js'), P = require('../app/pvplog.js'), before = Object.getOwnPropertyNames(Object.prototype).length;
  const words = ['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty'];
  const r = util.summarize(words.concat(words).map((w) => ({ type: 0, name: w, typeName: w, km: 100 })), () => null);
  assert.deepEqual(r.other.map((x) => [x.name, x.n]).sort(), words.map((w) => [w, 2]).sort(), 'each shows with its number');
  const at = (n) => `[ 2026.12.20 19:42:${String(n).padStart(2, '0')} ] (combat) `, log = ['------', '  Gamelog', '  Listener: Pilot One', '  Session Started: 2026.12.20 19:40:00', '------'];
  words.forEach((w, i) => { for (const k of [0, 1]) log.push(at(i * 4 + k) + `<color=0xff00ffff><b>100</b> <color=0x77ffffff><font size=10>to</font> <b><color=0xffffffff>${w}[ABC](Loki)</b><font size=10><color=0x77ffffff> - 425mm AutoCannon II - Hits`); });
  const f = P.fights(P.parse(log.join('\r\n')));
  assert.equal(f.length, 1); assert.deepEqual(f[0].foes.map((x) => [x.name, x.dealt]).sort(), words.map((w) => [w, 200]).sort());
  P.detail(f); P.shipsOf(f); P.playerNames(f, []);
  assert.equal(Object.getOwnPropertyNames(Object.prototype).length, before, 'nothing on every object');
  // and whatever is overlooked: the first script of every page seals the base object
  const seal = /\n  (Object\.preventExtensions\(Object\.prototype\);)/.exec(read('app/theme.js'));
  assert.ok(seal); assert.equal(vm.runInNewContext(seal[1] + ' var o = {}; o["__proto__"].n = 1; [({}).n, Object.isExtensible({})].join()', {}), ',true');
  for (const h of fs.readdirSync(ROOT).filter((x) => x.endsWith('.html'))) assert.equal((/<script src="([^"?]+)/.exec(read(h)) || [])[1], 'app/theme.js', h + ' loads it first');
});

test('a link or a relay cannot fill the memory', async () => {
  const zlib = require('node:zlib'), util = require('../app/util.js');
  const tok = (o) => 'z' + zlib.deflateRawSync(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const big = tok('[' + '0'.repeat(40e6));
  assert.ok(big.length < 60000, 'fits into a link'); await assert.rejects(util.unpack(big), /size/);
  assert.deepEqual(await util.unpack(tok({ k: 'lc', n: ['a'] })), { k: 'lc', n: ['a'] });
  const long = { n: Array.from({ length: 3000 }, (_, i) => 'Pilot ' + i) }; assert.deepEqual(await util.unpack(tok(long)), long, 'more than one piece');
  await assert.rejects(util.unpack('zAAAA'));
  // the relay client itself, with a relay that announces more than it may
  const src = read('app/draw.js'), cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
  let ws; const states = [], got = [];
  const ctx = { WebSocket: function () { ws = this; this.readyState = 1; this.sent = []; this.send = (x) => this.sent.push(x); this.close = () => { this.readyState = 3; this.onclose(); }; }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, TextEncoder };
  vm.runInNewContext(cut('  function utf8(', '  var PACKET_MAX') + cut('  var PACKET_MAX', '  // ---------- room: session') + 'this.mqtt = mqtt;', ctx);
  ctx.mqtt('wss://x', 'c', 'topic', (b) => got.push(b.length), (s) => states.push(s));
  const feed = (...b) => ws.onmessage({ data: new Uint8Array(b).buffer });
  ws.onopen(); feed(0x20, 2, 0, 0); feed(0x90, 3, 0, 1, 0); feed(0x30, 5, 0, 1, 65, 7, 7);
  assert.deepEqual(states, ['live']); assert.deepEqual(got, [2]);
  feed(0x30, 0xff, 0xff, 0xff, 0x7f, 1);
  assert.equal(ws.readyState, 3); assert.deepEqual(states, ['live', 'lost']);
});

test('every page forbids scripts from elsewhere and scripts written into the page', () => {
  const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
  assert.ok(pages.length >= 5);
  for (const f of pages) {
    const s = read(f), csp = (/http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(s) || [])[1] || '';
    const src = (/script-src ([^;]+)/.exec(csp) || [])[1];
    assert.ok(src, f + ' has a content policy');
    src.split(' ').forEach((x) => assert.match(x, /^'self'$|^'sha256-[A-Za-z0-9+/=]+'$/, f + ': ' + x));
    assert.match(csp, /object-src 'none'/, f); assert.match(csp, /base-uri 'none'/, f);
    assert.ok(!/<[a-z][^>]*\son[a-z]+=/i.test(s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, '')), f + ': a handler in the markup');
  }
  for (const f of fs.readdirSync(path.join(ROOT, 'app')).filter((x) => x.endsWith('.js'))) assert.ok(!/\beval\(|new Function\(|document\.write\(/.test(read('app/' + f)), f);
});

test('the build takes nothing from strangers', () => {
  const dir = path.join(ROOT, '.github', 'workflows');
  for (const f of fs.readdirSync(dir)) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.ok(!/pull_request_target|issue_comment:/.test(s), f + ': runs with our rights on a stranger\'s word');
    assert.ok(!/\$\{\{[^}]*github\.(event\.(issue|pull_request|comment|review|discussion|head_commit|commits)|head_ref)/.test(s), f + ': a stranger\'s text in a script');
    assert.match(s, /permissions:/, f);
    if (/\n  pull_request:/.test(s)) assert.ok(!/secrets\.|: write/.test(s), f + ': pull requests get no secret and no right to write');
    for (const m of s.matchAll(/uses:\s*([^\s#]+)/g)) {   // GitHub's own actions and our files; anybody else's only by its commit
      const u = m[1]; assert.ok(/^(actions\/|\.\/)/.test(u) || /@[0-9a-f]{40}$/.test(u), f + ': ' + u);
    }
  }
});

test('the desktop app keeps pages away from the computer, and installs only signed updates', () => {
  const m = read('desktop-map/main.js'), up = read('desktop-map/updater.js'), fuses = JSON.parse(read('desktop-map/package.json')).build.electronFuses;
  assert.ok(!/nodeIntegration: true|contextIsolation: false|sandbox: false|webSecurity: false|webviewTag: true/.test(m));
  assert.deepEqual([fuses.runAsNode, fuses.enableNodeOptionsEnvironmentVariable, fuses.enableNodeCliInspectArguments, fuses.onlyLoadAppFromAsar], [false, false, false, true]);
  assert.match(up, /if \(!verifySums\(text, sigText, pub\)\) throw fail\('sign'\)/);
});
