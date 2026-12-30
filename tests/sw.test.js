'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers.js');

const base = 'https://example.org/CatsEye/';
const common = 'app/map.css?v=0123456789';
function build(tag) {
  const files = [common, 'data/map_live.js?v=' + tag, 'app/map.js?v=' + tag, 'app/pi.js?v=' + tag];
  return { files, html: '<link href="' + common + '"><script src="' + files[1] + '"></script>' +
    '<script src="' + files[2] + '"></script><template><script src="' + files[3] + '"></script></template>' };
}
const old = build('aaaaaaaaaa'), next = build('bbbbbbbbbb');

function worker(seed = true, latest = next.html) {
  const events = {}, entries = new Map(), calls = [];
  const key = req => req.url || req;
  function response(body, ok = true) {
    return { ok, type: 'basic', text: async () => body, clone: () => response(body, ok) };
  }
  if (seed) {
    entries.set(base, response(old.html));
    for (const path of old.files) entries.set(base + path, response(path));
  }
  const cache = {
    match: async req => entries.get(key(req)),
    put: async (req, res) => { entries.set(key(req), res); },
    keys: async () => Array.from(entries.keys(), url => new Request(url)),
    delete: async req => entries.delete(key(req))
  };
  const state = { entries, calls, offline: false, asset: path => response(path) };
  vm.runInNewContext(read('app/sw.js'), {
    self: { location: new URL('sw.js', base), addEventListener(name, fn) { events[name] = fn; } },
    URL, Request, setTimeout, clearTimeout,
    caches: { open: async name => { assert.equal(name, 'catseye-files-v1'); return cache; } },
    fetch: async req => {
      if (state.offline) throw Error('offline');
      const path = req.url.slice(base.length);
      calls.push(path);
      return path.includes('?v=') ? state.asset(path, response) : state.page ? state.page(response) : response(latest);
    }
  });
  state.visit = async (path = '', options = {}) => {
    const jobs = [];
    let reply;
    events.fetch({ request: { method: 'GET', url: base + path, mode: 'navigate', ...options },
      waitUntil: job => jobs.push(job), respondWith: job => { reply = job; } });
    const body = await (await reply).text();
    return { body, done: Promise.all(jobs) };
  };
  state.warm = (extra = []) => {
    let done;
    events.message({ data: { page: base, warm: next.files.concat(extra).map(path => base + path) }, waitUntil: job => { done = job; } });
    return done;
  };
  state.start = async expected => {
    state.offline = true;
    assert.equal((await state.visit('index.html')).body, expected.html);
    for (const path of expected.files) assert.equal((await state.visit(path)).body, path);
    state.offline = false;
  };
  return state;
}

test('a background build check sees the new HTML without changing the offline map', async () => {
  const w = worker();
  const probe = await w.visit('map.html', { mode: 'cors', cache: 'no-store' });
  assert.equal(probe.body, next.html);
  await probe.done;
  assert.deepEqual(w.calls, ['map.html']);
  await w.start(old);
});

test('a partial update and a failed file preserve the previous map until a complete visit', async () => {
  const w = worker();
  const blocked = Promise.withResolvers();
  w.asset = (path, response) => path === next.files[2] ? blocked.promise : response(path);
  const visit = await w.visit('map.html');
  assert.equal(visit.body, next.html);
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(w.entries.has(base + next.files[1]));
  await w.start(old);
  blocked.reject(Error('disconnected'));
  await visit.done;
  await w.start(old);

  w.asset = (path, response) => response(path, path !== next.files[3]);
  await (await w.visit()).done;
  await w.start(old);

  w.asset = (path, response) => response(path);
  await (await w.visit()).done;
  await w.start(next);
  for (const path of old.files.slice(1)) assert.ok(!w.entries.has(base + path));
  assert.equal(w.calls.filter(path => path === common).length, 0);
  assert.equal(w.calls.filter(path => path === next.files[1]).length, 1);
});

test('first-visit warming retries missing files before publishing HTML', async () => {
  const w = worker(false);
  w.asset = (path, response) => response(path, path !== next.files[2]);
  await w.warm();
  assert.ok(!w.entries.has(base));
  w.asset = (path, response) => response(path);
  await w.warm();
  await w.start(next);
  assert.equal(w.calls.filter(path => path === common).length, 1);
});

test('a live data refresh alone keeps the tag used by the offline map', async () => {
  const w = worker();
  await (await w.visit(next.files[1], { mode: 'cors' })).done;
  await w.start(old);
});

test('a neighboring index page still updates independently of the map', async () => {
  const w = worker();
  await (await w.visit('d/index.html')).done;
  w.offline = true;
  assert.equal((await w.visit('d/')).body, next.html);
  await w.start(old);
});

// the texts of a language are not in a src: the page loads them by the tags of WC_HASH (pages.yml, tools/split_i18n.js)
test('the new map waits for the texts of the languages in use, and older copies do not pile up', async () => {
  const texts = (tag) => ['ko', 'fr'].map((l) => 'app/i18n-' + l + '.js?v=' + tag);
  const page = (b, tag) => '<script>window.WC_HASH = {"app/i18n-ko.js":"' + tag + '","app/i18n-fr.js":"' + tag + '","data/items.js":"' + tag + '"};</script>' + b.html;
  const before = { files: old.files.concat(texts('aaaaaaaaaa')[0]), html: page(old, 'aaaaaaaaaa') }, after = { files: next.files.concat(texts('bbbbbbbbbb')[0]), html: page(next, 'bbbbbbbbbb') };
  const w = worker(false, after.html);
  const put = (url, body) => w.entries.set(url, { ok: true, type: 'basic', text: async () => body, clone() { return this; } });
  put(base, before.html); before.files.forEach((f) => put(base + f, f));
  w.asset = (path, response) => response(path, !/i18n-ko/.test(path));
  await (await w.visit()).done;
  await w.start(before);
  w.asset = (path, response) => response(path);
  await (await w.visit()).done;
  await w.start(after);
  assert.ok(!w.calls.some((path) => /i18n-fr/.test(path)), 'a language nobody uses is not read');
  // a file loaded later and renewed while the page is open: the newest copy stays, and what the page names
  for (const tag of ['bbbbbbbbbb', 'cccccccccc', 'dddddddddd', 'eeeeeeeeee']) await (await w.visit('data/items.js?v=' + tag, { mode: 'no-cors' })).done;
  assert.deepEqual([...w.entries.keys()].filter((u) => /items/.test(u)).map((u) => u.slice(-1)), ['b', 'e']);
  await w.start(after);
});

test('first warming must save the requested language before publishing the map', async () => {
  const lang = 'app/i18n-ko.js?v=bbbbbbbbbb';
  const html = '<script>window.WC_HASH = {"app/i18n-ko.js":"bbbbbbbbbb"};</script>' + next.html;
  const w = worker(false, html);
  w.asset = (path, response) => response(path, path !== lang);
  await w.warm([lang]);
  assert.ok(!w.entries.has(base));
  w.asset = (path, response) => response(path);
  await w.warm([lang]);
  assert.ok(w.entries.has(base + lang));
  assert.equal(await w.entries.get(base).text(), html);
});

test('no-store goes to the network even for tagged files and only navigation may use offline HTML', async () => {
  const w = worker(), opt = { cache: 'no-store', mode: 'cors' };
  await w.visit(common, opt);
  assert.deepEqual(w.calls, [common]);
  w.offline = true;
  await assert.rejects(w.visit('map.html', opt), /offline/);
  assert.equal((await w.visit('', { cache: 'no-store' })).body, old.html);
  assert.equal((await w.visit(common, opt)).body, common);
});

test('a compatible pack cannot move snapshot time backwards after a local merge', async () => {
  const src = read('app/map.js'), file = 'data/map_live.js', snapshot = { generated: '2026-12-28T12:00Z' };
  const ctx = { location: { pathname: '/' }, document: { scripts: [] }, L: { generated: '2026-12-28T15:00Z' },
    WC_HASH: { [file]: 'aaaaaaaaaa' }, WC_LIVE: snapshot, WCNet: { fetch: async () => ({ ok: true, text: async () => JSON.stringify({ [file]: 'bbbbbbbbbb' }) }) },
    loadScript: async () => { ctx.WC_LIVE = { sov: {}, generated: ctx.time }; } };
  ctx.window = ctx;
  vm.runInNewContext(src.slice(src.indexOf('  var buildStale'), src.indexOf('  async function fetchRefresh')), ctx);
  ctx.time = '2026-12-28T11:00Z';
  assert.equal(await ctx.newPack(), undefined);
  assert.equal(ctx.WC_LIVE, snapshot);
  ctx.time = '2026-12-28T13:00Z';
  assert.equal((await ctx.newPack()).hash, 'bbbbbbbbbb');
});

test('a normal return opens the local map before the server answers and stages only changed files', async () => {
  const w = worker(), pending = Promise.withResolvers();
  w.entries.get(base).headers = new Headers({date:new Date().toUTCString()});
  w.page = response => pending.promise.then(() => response(next.html));
  const visit = await w.visit('map.html', {cache:'default'});
  assert.equal(visit.body, old.html);
  assert.deepEqual(w.calls, ['map.html']);
  pending.resolve();
  await visit.done;
  assert.equal(await w.entries.get(base).text(), next.html);
  assert.deepEqual(w.calls, ['map.html', ...next.files.slice(1)]);
});
test('explicit reloads and expired pages still use the network, a 503 keeps the complete map', async () => {
  for (const cache of ['reload','no-cache','default']) {
    const w = worker();
    w.entries.get(base).headers = new Headers({date:new Date(Date.now() - (cache === 'default' ? 3600000 : 0)).toUTCString()});
    const visit = await w.visit('', {cache});
    assert.equal(visit.body,next.html);
    await visit.done;
  }
  const w = worker();
  w.page = response => Object.assign(response('unavailable',false), {status:503});
  const visit = await w.visit('index.html',{cache:'default'});
  assert.equal(visit.body,old.html);
  await visit.done;
  await w.start(old);
});
