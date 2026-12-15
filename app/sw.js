/* Cat's Eye web build, served as /sw.js. Keeps every file whose address carries a content tag (?v=<10 hex>,
   added by pages.yml) and answers later requests for that address from the cache: a tagged address never
   changes content, so the cached copy is always right. The pages and untagged files of this site go to the
   network first, so a new build still shows up on the next visit; the last copy answers when the network
   does not, or does not answer within NET_WAIT (the map then opens with the data of its last visit and the
   late answer still updates the copy). One copy per path. */
'use strict';
var CACHE = 'catseye-files-v1';
var TAGGED = /[?&]v=[0-9a-f]{10}$/;
var NET_WAIT = 4000;   // ms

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
function keep(cache, req, res) {   // store, dropping older tags of the same path
  var path = new URL(req.url).pathname;
  return cache.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return new URL(k.url).pathname === path && k.url !== req.url; })
      .map(function (k) { return cache.delete(k); }));
  }).then(function () { return cache.put(req, res); });
}

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n !== CACHE && /^catseye-files-v[0-9]+$/.test(n); }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (!own(e.request) || /\/sw\.js$/.test(new URL(e.request.url).pathname)) return;
  if (!tagged(e.request)) {
    var key = plainKey(e.request);
    var stored = caches.open(CACHE).then(function (c) { return c.match(key); }).catch(function () { return null; });
    var net = fetch(e.request);
    e.waitUntil(net.then(function (res) {
      if (!res.ok || res.type !== 'basic') return null;
      var copy = res.clone();
      return caches.open(CACHE).then(function (c) { return c.put(key, copy); });
    }).catch(function () { return null; }));
    e.respondWith(new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        stored.then(function (hit) { if (hit && !done) { done = true; resolve(hit); } });
      }, NET_WAIT);
      net.then(function (res) {
        clearTimeout(timer);
        if (!done) { done = true; resolve(res); }
      }, function (err) {
        clearTimeout(timer);
        stored.then(function (hit) { if (done) return; done = true; if (hit) resolve(hit); else reject(err); });
      });
    }));
    return;
  }
  var cache;
  e.respondWith(caches.open(CACHE).then(function (c) {
    cache = c;
    return c.match(e.request);
  }).catch(function () { return null; }).then(function (hit) {
    if (hit) return hit;
    return fetch(e.request).then(function (res) {
      if (cache && res.ok && res.type === 'basic') e.waitUntil(keep(cache, e.request, res.clone()).catch(function () {}));
      return res;
    });
  }));
});
// what the page loaded before this worker took over: its tagged files (from the browser cache) and the page
// itself, so the first visit already opens offline
// bookmark alerts shown through the worker (phones): a tap brings the open page forward
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) { if (cs.length) return cs[0].focus(); }));
});
self.addEventListener('message', function (e) {
  var urls = (e.data && Array.isArray(e.data.warm)) ? e.data.warm : [];
  var page = e.data && typeof e.data.page === 'string' ? e.data.page : '';
  urls = Array.from(new Set(urls));
  e.waitUntil(caches.open(CACHE).then(function (cache) {
    var jobs = [];
    if (page) {
      var preq;
      try { preq = new Request(page); } catch (err) { preq = null; }
      if (preq && own(preq) && !tagged(preq)) jobs.push(cache.match(plainKey(preq)).then(function (hit) {
        return hit || fetch(preq).then(function (res) { return res.ok && res.type === 'basic' ? cache.put(plainKey(preq), res) : null; }, function () { return null; });
      }));
    }
    return Promise.all(jobs.concat(urls.map(function (u) {
      var req;
      try { req = new Request(u); } catch (err) { return null; }
      if (!tagged(req)) return null;
      return cache.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) { return res.ok ? keep(cache, req, res) : null; }, function () { return null; });
      });
    })));
  }));
});
