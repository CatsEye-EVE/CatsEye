// Character reads and nearby danger signals. No DOM, credentials or delivery state.
(function (root) {
  'use strict';

  // Each reset invalidates pending reads, including when the same character logs back in.
  // A foreground resume while a read is pending must not create a second polling loop.
  function createPoller({ current, visible, slow, update, failure, repeat, fastMs, slowMs }) {
    var timer, pending;
    function reset() {
      clearTimeout(timer);
      pending = null;
    }
    function poll(A, owner) {
      clearTimeout(timer);
      if (!owner || !A || !visible() || !current(owner)) return;
      if (pending && pending.owner === owner) return pending.promise;
      var task = pending = { owner: owner };
      var id = owner.id, base = '/characters/' + id + '/', opt = { char: id };
      function active() { return pending === task && current(owner); }
      function next(ms) {
        if (!active()) return;
        pending = null;
        if (ms && visible()) timer = setTimeout(repeat, ms);
      }
      function delay(expires) { return Math.max(fastMs, (expires || 0) - Date.now() + 500); }
      async function read() {
        if (!owner.slowAt || Date.now() - owner.slowAt >= slowMs) {
          owner.slowAt = Date.now();
          slow(A, base);
        }
        var loc = A.enabled('loc', id), ship = A.enabled('ship', id);
        if (!loc && !ship) {
          next(A.enabled('skill', id) || A.enabled('fat', id) ? slowMs + 1 : 0);
          return;
        }
        if (loc) {
          var online = await A.esi(base + 'online/', opt);
          if (!active()) return;
          if (!online.body || !online.body.online) {
            update(false, {}, {});
            next(delay(online.expires));
            return;
          }
          if (!visible()) { next(0); return; }
        }
        var empty = { body: {}, expires: Infinity };
        // A ship lookup failure must not discard a valid location.
        var shipError;
        var responses = await Promise.all([loc ? A.esi(base + 'location/', opt) : empty,
          ship ? A.esi(base + 'ship/', opt).catch(function (e) { shipError = e; return empty; }) : empty]);
        if (!active()) return;
        update(loc ? true : null, responses[0].body || {}, responses[1].body || {}, shipError);
        next(shipError ? 60000 : delay(Math.min(responses[0].expires, responses[1].expires)));
      }
      task.promise = read().catch(function (e) {
        if (!active()) return;
        failure(e);
        next(60000);
      });
      return task.promise;
    }
    return { reset, poll };
  }

  // Gate topology is fixed for the lifetime of a loaded map. Cache only distances,
  // never observations. Re-evaluate timestamps and threats on every feed change.
  // jumps: a number, or a function that gives the range now
  function createRadar(distances, jumps, cooldown) {
    var seen = new Map(), center, graph, near, reach;
    function scan({ now, from, adj, byId, systems, campOf, gangs, follows, followTrail }) {
      if (from == null || from < 0 || !adj[from]) return [];
      var range = typeof jumps === 'function' ? jumps() : jumps;
      if (from !== center || graph !== adj || range !== reach) {
        near = distances([from], adj, range);
        reach = range;
        center = from;
        graph = adj;
      }
      seen.forEach(function (at, key) { if (now - at >= cooldown) seen.delete(key); });
      var hits = [];
      function add(key, i, kind, item) {
        if (near[i] == null || seen.has(key)) return;
        seen.set(key, now);
        hits.push({ key, i, kind, item, distance: near[i] });
      }
      function recent(t) { return t <= now && now - t < 20 * 60000; }
      Object.keys(near).forEach(function (k) {
        var i = +k, camp = campOf(i);
        if (camp && camp.status === 'camp') add('camp:' + systems[i].id, i, 'camp');
      });
      gangs.forEach(function (g) {
        if (!recent(g.last) || !g.path.length) return;
        add('gang:' + g.id, byId[g.path[g.path.length - 1].sys], 'gang', g);
      });
      follows.forEach(function (f) {
        var tr = followTrail(f.id), h = tr[tr.length - 1];
        if (h && recent(h.t)) add('fo:' + f.id + ':' + h.sys, byId[h.sys], 'fo', f);
      });
      return hits;
    }
    return { scan, reset: function () { seen.clear(); } };
  }
  var api = { createPoller, createRadar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCPilotWatch = api;
}(typeof window !== 'undefined' ? window : this));
