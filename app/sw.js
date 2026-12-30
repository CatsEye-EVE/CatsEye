/* Cat's Eye web build, served as /sw.js. Keeps every file whose address carries a content tag (?v=<10 hex>,
   added by pages.yml) and answers later requests for that address from the cache: a tagged address never
   changes content, so the cached copy is always right. A normal return can use a recent complete map while a new build
   is staged in the background. Reloads and other pages still go to the network first; the last copy answers when the network
   does not, or does not answer within NET_WAIT (the map then opens with the data of its last visit and the
   late answer still updates the copy). Keep the previous map until its replacement is complete. */
'use strict';
var CACHE = 'catseye-files-v1';
var TAGGED = /[?&]v=[0-9a-f]{10}$/;
var NET_WAIT = 4000;   // ms
var RECENT = 30 * 60000;  // do not keep returning an old build on a fast connection
function recentMap(hit) {
  if (!hit || !hit.headers || /no-store|no-cache|private/i.test(hit.headers.get('cache-control') || '')) return false;
  var age = Date.now() - Date.parse(hit.headers.get('date') || '');
  return age >= 0 && age < RECENT;
}

function own(req) { return req.method === 'GET' && new URL(req.url).origin === self.location.origin; }
// untagged copies are kept under the path alone; index.html and map.html are the same page
function plainKey(req) {
  var u = new URL(req.url);
  return u.origin + u.pathname.replace(/\/(index\.html|map\.html)?$/, '/');
}
function tagged(req) {
  var u = new URL(req.url);
  return req.method === 'GET' && u.origin === self.location.origin && TAGGED.test(u.search);
}
function mapPage(key) { return key === new URL('./', self.location.href).href; }

// what a map page names: the files it starts with, and the tags of those it loads later (WC_HASH, pages.yml)
function names(html, key) {
  var re = /(?:src|href)="((?:app|data)\/[^"?]+\?v=[0-9a-f]{10})"/g, out = { start: [], later: [] }, m;
  while ((m = re.exec(html))) out.start.push(new URL(m[1], key).href);
  m = /window\.WC_HASH = (\{[^<]*?\});/.exec(html);
  var hash = m ? JSON.parse(m[1]) : {};
  Object.keys(hash).forEach(function (f) { out.later.push(new URL(f + '?v=' + hash[f], key).href); });
  return out;
}
function pathOf(url) { return new URL(url).pathname; }

// An older copy of a file goes when a newer one is stored, but never one that the stored map page names: that page
// is what opens offline until a whole new build has taken its place.
var named = null;   // the addresses the stored map page names
function tidy(cache) {
  var key = new URL('./', self.location.href).href;
  var page = named ? Promise.resolve(named) : cache.match(key).then(function (hit) { return hit ? hit.text() : ''; }).then(function (html) {
    var n = names(html, key);
    return (named = new Set(n.start.concat(n.later)));
  });
  return page.then(function (keep) {
    return cache.keys().then(function (keys) {
      var last = new Map();   // keys come in the order they were stored
      keys = keys.filter(tagged);
      keys.forEach(function (k) { last.set(pathOf(k.url), k.url); });
      return Promise.all(keys.filter(function (k) { return last.get(pathOf(k.url)) !== k.url && !keep.has(k.url); })
        .map(function (k) { return cache.delete(k); }));
    });
  });
}

// The page and offline warming can ask for the same file while it is still downloading.
var loading = new Map();
function file(cache, req) {
  if (loading.has(req.url)) return loading.get(req.url);
  var job = cache.match(req).catch(function () { return null; }).then(function (hit) {
    if (hit) return { response: hit, saved: true };
    return fetch(req).then(function (res) {
      var saved = res.ok && res.type === 'basic' && cache.put(req, res.clone()).then(function () {
        return tidy(cache).then(function () { return true; }, function () { return true; });
      }, function () { return false; });
      return { response: res, saved: saved };
    });
  });
  loading.set(req.url, job);
  function done() { loading.delete(req.url); }
  job.then(function (item) { return item.saved; }).then(done, done);
  return job;
}

// Serialize promotions so one visit cannot retire files another is about to publish.
var updating = Promise.resolve();
function stage(cache, key, page, warming) {
  updating = updating.then(async function () {
    var n = names(await page.clone().text(), key);
    if (!n.start.some(function (u) { return pathOf(u) === new URL('app/map.js', key).pathname; })) return;   // not the map (a hotspot's login page)
    // the texts of a language are named only in WC_HASH, and nothing starts without them: those of the languages in use
    var keys = (await cache.keys()).filter(tagged);
    var present = new Set(keys.map(function (k) { return k.url; }));
    var have = new Set(keys.map(function (k) { return pathOf(k.url); }));
    if (warming) warming.forEach(function (p) { have.add(p); });
    var need = new Set(n.start.concat(n.later.filter(function (u) { return /\/app\/i18n-[a-z]{2}\.js$/.test(pathOf(u)) && have.has(pathOf(u)); })));
    for (var u of need) {
      if (present.has(u)) continue;
      var item = await file(cache, new Request(u));
      if (!(await item.saved)) return;
    }
    await cache.put(key, page);
    named = null;
    await tidy(cache);
  }).catch(function () { /* retry on the next visit */ });
  return updating;
}

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n !== CACHE && /^catseye-files-v[0-9]+$/.test(n); }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (!own(e.request) || /\/sw\.js$/.test(new URL(e.request.url).pathname)) return;
  // The report reader owns validation and expiry for these three datasets on web and desktop.
  // Do not put a second copy here or let an offline response acquire a fresh timestamp.
  if (/\/data\/(?:et-hours|heat|lprank)\.json$/.test(new URL(e.request.url).pathname)) return;
  if (e.request.cache === 'no-store') {
    var offlineKey = tagged(e.request) ? e.request : plainKey(e.request);
    // A build probe must fail offline. A navigation can still start the stored map.
    var probe = e.request.mode !== 'navigate' && mapPage(plainKey(e.request));
    e.respondWith(fetch(e.request).catch(async function (err) {
      if (!probe) {
        var hit = await (await caches.open(CACHE)).match(offlineKey);
        if (hit) return hit;
      }
      throw err;
    }));
    return;
  }
  if (!tagged(e.request)) {
    var key = plainKey(e.request);
    var stored = caches.open(CACHE).then(function (c) { return c.match(key); }).catch(function () { return null; });
    // Only stage() publishes the root page, after all startup files are on disk.
    // A reload, a build probe, or a stale header must not pin a visitor to an old release.
    var quick = mapPage(key) && e.request.mode === 'navigate' && e.request.cache === 'default';
    var net = fetch(e.request);
    e.waitUntil(net.then(function (res) {
      if (!res.ok || res.type !== 'basic') return null;
      var map = mapPage(key);
      // The open map probes for builds without navigating to them.
      if (map && e.request.mode !== 'navigate') return;
      var copy = res.clone();
      return caches.open(CACHE).then(function (c) { return map ? stage(c, key, copy) : c.put(key, copy); });
    }).catch(function () { return null; }));
    e.respondWith(new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        stored.then(function (hit) { if (hit && !done) { done = true; resolve(hit); } });
      }, quick ? 350 : NET_WAIT);
      if (quick) stored.then(function (hit) {
        if (!done && recentMap(hit)) { clearTimeout(timer); done = true; resolve(hit); }
      });
      net.then(function (res) {
        clearTimeout(timer);
        if (!done && quick && res.status >= 500) {
          stored.then(function (hit) { if (!done) { done = true; resolve(hit || res); } });
        } else if (!done) { done = true; resolve(res); }
      }, function (err) {
        clearTimeout(timer);
        stored.then(function (hit) { if (done) return; done = true; if (hit) resolve(hit); else reject(err); });
      });
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(e.request).catch(function () { return null; }).then(function (hit) {
      if (hit) return hit;   // as it is, not a copy: the browser keeps its compiled form with it
      var job = file(cache, e.request);
      e.waitUntil(job.then(function (item) { return item.saved; }).catch(function () {}));
      return job.then(function (item) { return item.response.clone(); });
    });
  }, function () { return fetch(e.request); }));
});
// bookmark alerts shown through the worker (phones): a tap brings the open page forward
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) { if (cs.length) return cs[0].focus(); }));
});
// Cover the first visit, before the worker controlled the page.
self.addEventListener('message', function (e) {
  var urls = (e.data && Array.isArray(e.data.warm)) ? e.data.warm : [];
  var page = e.data && typeof e.data.page === 'string' ? e.data.page : '';
  var warming = new Set();
  urls = Array.from(new Set(urls));
  e.waitUntil(caches.open(CACHE).then(async function (cache) {
    var present = new Set((await cache.keys()).filter(tagged).map(function (k) { return k.url; }));
    // the files first, the page after them
    return Promise.all(urls.map(function (u) {
      var req;
      try { req = new Request(u); } catch (err) { return null; }
      if (!tagged(req)) return null;
      warming.add(pathOf(req.url));
      if (present.has(req.url)) return true;
      return file(cache, req).then(function (item) { return item.saved; }).catch(function () { return null; });
    })).then(function () {
      var preq;
      try { preq = page ? new Request(page) : null; } catch (err) { preq = null; }
      if (!preq || !own(preq) || tagged(preq)) return null;
      var key = plainKey(preq);
      return cache.match(key).then(function (hit) {
        return hit || fetch(preq).then(function (res) {
          if (!res.ok || res.type !== 'basic') return null;
          return mapPage(key) ? stage(cache, key, res, warming) : cache.put(key, res);
        }, function () { return null; });
      });
    });
  }));
});
