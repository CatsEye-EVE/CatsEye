// Page-local decisions. Delivery and translated labels stay with the map.
// A temporarily incomplete snapshot is not evidence that a kill is new again.
(function (root) {
  'use strict';
  var MIN = 60000;
  function expire(map, now) {
    map.forEach(function (until, key) { if (until <= now) map.delete(key); });
  }
  function create() {
    var kills = new Map(), hits = new Map(), followUntil = new Map(), fights = new Map();
    var started = null, tracking = false, hot = new Map();
    function arrivals(rows, now, feed) {
      var first = started == null, fresh = new Set();
      if (first) started = now;
      expire(kills, now);
      rows.forEach(function (r) {
        var t = r[2], id = r[1];
        if (t > now || now - t >= 5 * MIN || kills.has(id)) return;
        // Prime with the existing snapshot. A live kill during a long fill is still new.
        if (!first && (t >= started || !feed.filling && !feed.syncing)) fresh.add(id);
        kills.set(id, t + 5 * MIN);
      });
      return fresh;
    }
    function prime(id, trail) {
      trail.forEach(function (h) { hits.set(h.km + ':' + id, h.t + 15 * MIN); });
    }
    function sightings(follows, trail, now, enabled, cool) {
      expire(hits, now);
      expire(followUntil, now);
      var notices = [];
      follows.forEach(function (fo) {
        var fresh = [];
        trail(fo.id).forEach(function (h) {
          var key = h.km + ':' + fo.id;
          if (h.t > now || now - h.t >= 15 * MIN || hits.has(key)) return;
          hits.set(key, h.t + 15 * MIN);
          fresh.push(h);
        });
        if (!enabled || !tracking || !fresh.length || followUntil.has(fo.id)) return;
        followUntil.set(fo.id, now + cool);
        notices.push({ fo: fo, last: fresh[fresh.length - 1], count: fresh.length });
      });
      tracking = enabled;
      return notices;
    }
    // A missing row during recovery must not re-arm a bookmark. Keep the
    // previous signal only for the lifetime of the underlying evidence.
    function bookmarks(entries, now, partial) {
      var next = new Map(), notices = [];
      entries.forEach(function (e) {
        var kinds = {}, c = e.c, g = e.g, f = e.f;
        if (c && c.status === 'camp') kinds.camp = Math.max.apply(null, c.gates.filter(x => x.hot).map(x => x.last)) + 30 * MIN;
        else if (g && g.status === 'gank') kinds.gank = g.list[0].t + 30 * MIN;
        if (f && f.status === 'hot') kinds.fight = f.last + 15 * MIN;
        if (e.vulnerable) kinds.vuln = Infinity;
        ['camp','gank','fight','vuln'].forEach(function (kind) {
          var k = e.id + ':' + kind;
          if (kinds[kind]) {
            if (!hot.has(k) && !next.has(k)) notices.push({ kind: kind, entry: e });
            next.set(k, kinds[kind]);
          } else if (kind !== 'vuln' && partial && hot.get(k) > now) next.set(k, hot.get(k));
        });
      });
      hot = next;
      return notices;
    }
    function qualifies(b, now, min) {
      return b.active && b.last <= now && now - b.last < 15 * MIN && (b.ships >= min.s || b.isk >= min.i);
    }
    function battles(list, now, min) {
      expire(fights, now);
      return list.filter(function (b) {
        if (!qualifies(b, now, min) || fights.has(b.sys)) return false;
        fights.set(b.sys, now + 60 * MIN);
        return true;
      });
    }
    return { arrivals, prime, sightings, bookmarks, battles, qualifies,
      resetBookmarks: function () { hot.clear(); },
      resetFights: function () { fights.clear(); },
      resetTracking: function () { tracking = false; hits.clear(); followUntil.clear(); } };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { create };
  else root.WCIntelAlerts = { create };
}(typeof window !== 'undefined' ? window : this));
