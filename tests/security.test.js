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
  s = put(s, '  window.WCDraw = {', '  window.T = { okU: okU, handle: handle, goOn: goOn, lockState: lockState, invited: invited, lastRoom: lastRoom, pending: function () { return [pendingCode, pendingRelay]; }, setApi: function (a) { api = a; }, setRoom: function (r) { room = r; } };\n  window.WCDraw = {');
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

test('the last room is offered again on this device only as a code, and an invitation comes before it', () => {
  const x = rooms('#room=ABCDE-FGHJK&relay=wss%3A%2F%2Frelay.example%2Fmqtt'), kept = (v) => { x.T.setApi({ load: (k, d) => (k === 'lastRoom' ? v : d), save() {}, redraw() {}, canNet: true, t: (k) => k }); const r = x.T.lastRoom(); return r && [r.c, r.r]; };
  assert.equal(x.T.invited(), true); assert.deepEqual(Array.from(x.T.pending()), ['ABCDE-FGHJK', 'wss://relay.example/mqtt']); assert.equal(x.asked.length, 0, 'joining stays a press of the button');
  assert.deepEqual(kept({ c: 'ABCDEFGHJK' }), ['ABCDEFGHJK', '']); assert.deepEqual(kept({ c: 'ABCDEFGHJK', r: 'wss://relay.example/mqtt' }), ['ABCDEFGHJK', 'wss://relay.example/mqtt']);
  for (const v of [null, 5, 'x', [], {}, { c: '"><b>' }, { c: 'ABC' }, { c: null }]) assert.equal(kept(v), null, JSON.stringify(v));
  assert.deepEqual(kept({ c: 'ABCDEFGHJK', r: 'javascript:1' }), ['ABCDEFGHJK', '']);
  const d = read('app/draw.js'), m = read('app/map.js');
  assert.match(d, /if \(api\.show\) api\.show\(\);/); assert.match(m, /window\.WCDraw\.invited\(\) \? 'map'/, 'the window is on the map tab, whichever tab was open last');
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

// a function out of a page script, with what it needs around it
const part = (file, name, env) => { const s = read(file), i = s.indexOf('  function ' + name + '('), j = s.indexOf('\n  }\n', i), one = s.slice(i, s.indexOf('\n', i)); assert.ok(i > 0, name);
  return vm.runInNewContext((/\}\s*(\/\/.*)?$/.test(one) ? one : s.slice(i, j + 4)) + '\n' + name, env || {}); };

test('numbers, words and times from other services stay numbers, words and times', () => {
  const html = '"><img src=x onerror=alert(1)>', num = part('app/live.js', 'numOf', { isFinite }), word = part('app/live.js', 'wordOf'), stamp = part('app/live.js', 'stampOf');
  assert.deepEqual([num('12'), num(1.5), num(html), num(NaN), num(undefined), num(Infinity), num({})], [12, 1.5, 0, 0, 0, 0, 0]);
  assert.deepEqual([word('ihub_defense'), word('TCU'), word(html), word('__proto__ x'), word(5), word(null)], ['ihub_defense', '', '', '', '', '']);
  assert.deepEqual([stamp('2026-12-23T10:00:00Z'), stamp('2026-12-23T10:00:00.000Z'), stamp(html), stamp('2026-12-23T10:00:00Z' + html), stamp(1)], ['2026-12-23T10:00:00Z', '2026-12-23T10:00:00.000Z', '', '', '']);
  assert.match(read('app/live.js'), /wordOf\(\w+\.event_type\)/);
  const esc = (x) => String(x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'), zk = part('app/map.js', 'zk', { esc }), fold = part('app/map.js', 'foldHtml', { esc, whOpen: {} });
  assert.equal(zk('character', html, 'Pilot One'), 'Pilot One', 'no link for what is no id');
  assert.match(zk('character', '90000001', html), /^<a class="zk" href="https:\/\/zkillboard\.com\/character\/90000001\/"[^<>]*>[^<>]*<\/a>$/);
  assert.ok(!/<img/.test(fold(html, 'head', 'body')));
});

test('a damaged backup or setting leaves the map working', () => {
  const odd = [null, undefined, 5, 'x', {}, [null], [{}], [{ id: 1 }], { length: 3 }, [[[]]]], good = { id: 'r1', a: 30000142, b: 30002187, stops: [30000144], via: [] };
  for (const v of odd) assert.deepEqual(Array.from(part('app/map.js', 'savedList', { load: () => v })()), [], JSON.stringify(v));
  const list = part('app/map.js', 'savedList', { load: () => [null, good, { id: 2, a: 1, b: 2, stops: 'x', via: 7 }, 'y'] })();
  assert.equal(list.length, 2); assert.equal(list[0], good); assert.deepEqual([list[1].stops.length, list[1].via.length], [0, 0]);
  for (const v of odd) { const state = {}; part('app/map.js', 'bmAvoid', { state })({ avoid: v, area: v }); assert.equal(state.avoid.size, 0); assert.ok(state.avoidArea.every((k) => typeof k === 'string')); }
  const state = {}; part('app/map.js', 'bmAvoid', { state })({ avoid: [30000142, null, 'x'], area: ['low', null, 5] });
  assert.deepEqual([Array.from(state.avoid), Array.from(state.avoidArea)], [[30000142], ['low']]);
  const kept = new Map([['catseye.sso.v1', '{"cur":1,"chars":[null,{"id":0},{"id":1,"name":"Pilot One"},5]}']]);
  const chars = part('app/sso.js', 'read', { checkIdle() {}, KEY: 'catseye.sso.v1', authStore: () => ({ getItem: (k) => kept.get(k) || null }) })().chars;
  assert.deepEqual(Array.from(chars, (c) => c.id), [1]);
});

test('the desktop page reads no file outside its own folder', () => {
  const m = read('desktop-map/main.js'), nodePath = require('node:path'), url = require('node:url');
  assert.equal(m.match(/onBeforeRequest\(/g).length, 1, 'a second one would take the place of this one');
  const rule = /ses\.webRequest\.onBeforeRequest\((\(d, done\) => .+)\);\n/.exec(m), inWeb = /function inWeb\(u\) \{[\s\S]+?\n\}/.exec(m); assert.ok(rule && inWeb);
  for (const [plat, p, web, own, foreign] of [
    ['linux', nodePath.posix, '/opt/app/web', ['file:///opt/app/web/map.html', 'file:///opt/app/web/app/map.js?v=1#x'], ['file:///etc/passwd', 'file:///opt/app/web/../x.js', 'file:///opt/app/web/%2e%2e/x.js', 'file:///opt/app/webx/a.js', 'FILE:///tmp/x.js']],
    ['win32', nodePath.win32, 'C:\\App\\web', ['file:///C:/App/web/map.html', 'file:///c:/app/web/app/map.js'], ['file://server/share/x.js', 'file://server/share/x.png', 'file:///C:/Windows/win.ini', 'file:////server/share/x.js']]]) {
    const f = vm.runInNewContext(`var WEB = ${JSON.stringify(web)};${inWeb[0]};${rule[1]}`, { path: p, process: { platform: plat }, fileURLToPath: (u) => url.fileURLToPath(u, { windows: plat === 'win32' }) });
    const stopped = (u) => { let r; f({ url: u }, (x) => { r = x.cancel; }); return r; };
    own.forEach((u) => assert.equal(stopped(u), false, u)); foreign.forEach((u) => assert.equal(stopped(u), true, u));
    ['https://esi.evetech.net/latest/', 'blob:file:///x', 'data:image/png;base64,AA'].forEach((u) => assert.equal(stopped(u), false, u));
  }
});

test('in the build of the site only small jobs may write, and they run nothing from outside', () => {
  const y = read('.github/workflows/pages.yml'), jobs = y.slice(y.indexOf('\njobs:\n')).split(/\n  (?=[a-z-]+:\n)/).slice(1);
  assert.ok(jobs.length >= 5);
  for (const j of jobs.filter((x) => /contents: write/.test(x))) assert.ok(!/npm |npx |pip|setup-node|setup-python|tools\/[a-z_-]+\.(js|py)/.test(j), j.split('\n')[0]);
  const build = jobs.find((j) => j.startsWith('build:\n')); assert.match(build, /permissions:\n      contents: read\n/); assert.match(build, /persist-credentials: false/); assert.ok(!/git push/.test(build));
  for (const f of fs.readdirSync(path.join(ROOT, '.github', 'workflows'))) for (const m of read('.github/workflows/' + f).matchAll(/\bnpm (?:i|install) [^\n]*/g)) assert.match(m[0], /@\d+\.\d+\.\d+(\s|$)/, f + ': an exact version, ' + m[0]);
});
