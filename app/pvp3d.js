/* Cat's Eye — 3D fight replay (loaded on the first click of "3D replay", nothing before that).
   scene(input) turns a fight report into actors, kills and shots on a time line (plain data, tested in Node);
   open(doc, a, sc, o) plays it on a canvas: no 3D library, a small perspective projection of our own.
   Ships that died sit where their killmail says (metres in the system, ESI victim.position); every other ship
   is placed near its side for the picture, and the screen says so. Distances in labels are the real ones.
   window.WCPvp3D in a page, module.exports in Node. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WCPvp3D = api;
})(typeof window !== 'undefined' ? window : this, function (root) {
  'use strict';

  var PODS = [670, 33328];
  /* a weapon or drone name as the game log writes it, in any client language -> what the replay draws */
  var KIND_RE = [
    ['bomb', /smart ?bomb|스마트 ?폭탄|스마트밤|умная бомба|スマートボム|smartbombe|bomba inteligente|bombe intelligente/i],
    ['missile', /missile|rocket|torpedo|launcher|미사일|로켓|어뢰|런처|ракет|торпед|пусков|ミサイル|ロケット|魚雷|ランチャー|rakete|werfer|misil|cohete|torpedo|lanzador|roquette|lanceur/i],
    ['drone', /drone|fighter|드론|파이터|дрон|истребител|ドローン|ファイター|drohne|jäger|dron|caza|chasseur|hobgoblin|hammerhead|ogre|warrior|valkyrie|berserker|acolyte|infiltrator|praetor|hornet|vespa|wasp|curator|bouncer|garde|warden|gecko|templar|dragonfly|firbolg|einherji|홉고블린|해머헤드|오우거|워리어|발키리|버서커|아콜라이트|인필트레이터|프라이토르|호넷|베스파|와스프|큐레이터|바운서|가드|워든|게코/i],
    ['laser', /laser|beam|pulse|레이저|빔|펄스|лазер|レーザー|láser|faisceau/i]
  ];
  function weaponKind(w) {
    var s = String(w || '');
    for (var i = 0; i < KIND_RE.length; i++) if (KIND_RE[i][1].test(s)) return KIND_RE[i][0];
    return 'turret';
  }
  function hash(n) { var x = Math.sin((+n || 1) * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function len(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  function unit(a) { var l = len(a); return l ? mul(a, 1 / l) : [1, 0, 0]; }
  function median(list) { var s = list.slice().sort(function (a, b) { return a - b; }); return s.length ? s[Math.floor(s.length / 2)] : 0; }

  /* input: {start, end, kms: [{id, t, s (side), isk, v: {c, ship, pos: [x, y, z] metres}, a: [{c, ship, fb, w: weapon type, d: damage}]}],
       wname(type id) -> weapon name (optional: what each killmail attacker shot with),
       pilots: [{c, side, ship, shipName}] (the report's ship tiles), anchors: [{id, name, pos: [metres]}],
       fire: [{t, from: character id, to: character id, w: weapon name, hit}] (game log lines)}
     -> {anchor, actors: [{key, c, side, ship, shipName, real, at (km, real), p (km, drawn), dies, km, isk}],
         kills: [{t, actor, km (distance from the anchor), pod}], shots: [{t, from, to, kind, n}], t0, t1, R, staged} */
  function scene(inp) {
    var kms = (inp.kms || []).filter(function (k) { return k && k.v; }).slice().sort(function (a, b) { return a.t - b.t || a.id - b.id; });
    var placed = kms.filter(function (k) { return k.v.pos; });
    var mid = placed.length ? [0, 1, 2].map(function (i) { return median(placed.map(function (k) { return k.v.pos[i]; })); }) : null;
    var anchor = null;
    if (mid) (inp.anchors || []).forEach(function (x) {
      if (!x || !x.pos) return;
      var d = len(sub(x.pos, mid));
      if (!anchor || d < anchor.d) anchor = { id: x.id, name: x.name, kind: x.kind || '', pos: x.pos, d: d };
    });
    var origin = anchor ? anchor.pos : mid || [0, 0, 0];
    var km = function (pos) { var r = mul(sub(pos, origin), 0.001); return [r[0], r[1], -r[2]]; };   // EVE's z points away; flip so the picture isn't mirrored
    var actors = [], byC = {}, kills = [];
    function actor(o) { actors.push(o); (byC[o.c] = byC[o.c] || []).push(o); return o; }
    kms.forEach(function (k) {
      var pod = PODS.indexOf(k.v.ship) >= 0;
      var at = k.v.pos ? km(k.v.pos) : null;
      var x = null;
      if (pod) {   // a pod dies where its ship did: no actor of its own, a small pop
        x = (byC[k.v.c] || []).filter(function (y) { return y.dies && y.dies <= k.t; }).pop() || null;
        kills.push({ t: k.t, actor: x, at: at, km: at ? len(at) : null, pod: true, id: k.id, c: k.v.c, ship: k.v.ship, isk: k.isk, drop: k.drop || 0, s: k.s });
        return;
      }
      x = actor({ key: 'k' + k.id, c: k.v.c, side: k.s, ship: k.v.ship, real: !!at, at: at, dies: k.t, km: k.id, isk: k.isk });
      kills.push({ t: k.t, actor: x, at: at, km: at ? len(at) : null, pod: false, id: k.id, c: k.v.c, ship: k.v.ship, isk: k.isk, drop: k.drop || 0, s: k.s, by: (k.a || []).map(function (y) { return y.c; }).filter(Boolean) });
    });
    (inp.pilots || []).forEach(function (p) {
      if (!p || !p.c || byC[p.c]) return;
      actor({ key: 'p' + p.c, c: p.c, side: p.side, ship: p.ship || 0, shipName: p.shipName || '', real: false, at: null, dies: 0 });
    });
    // where each side was: the middle of its own wrecks; a side with none faces the other one
    var cen = [0, 1].map(function (s) {
      var r = actors.filter(function (x) { return x.side === s && x.at; });
      if (!r.length) return null;
      return mul(r.reduce(function (a, x) { return add(a, x.at); }, [0, 0, 0]), 1 / r.length);
    });
    [0, 1].forEach(function (s) {
      if (cen[s]) return;
      var o = cen[1 - s];
      if (!o) { cen[s] = [s ? 15 : -15, 0, 0]; return; }
      var away = len(o) > 1 ? mul(unit(o), -1) : [s ? 1 : -1, 0, 0];
      cen[s] = add(o, mul(away, Math.min(30, len(o) * 0.5 + 12)));
    });
    var spread = Math.max(4, Math.min(20, len(sub(cen[0], cen[1])) * 0.35));
    var staged = 0;
    actors.forEach(function (x) {
      if (x.at) { x.p = x.at; return; }
      staged++;
      var u = hash(x.c || x.key.length), v = hash((x.c || 3) * 7 + 1), w = hash((x.c || 5) * 13 + 2);
      var th = u * Math.PI * 2, ph = (v - 0.5) * 0.9, r = spread * (0.35 + 0.65 * Math.sqrt(w));
      x.p = add(cen[x.side === 1 ? 1 : 0], [Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r * 0.5, Math.sin(th) * Math.cos(ph) * r]);
    });
    // a fight spread over thousands of km would leave the grid a dot: squeeze the far ones, labels keep real km
    var rs = actors.map(function (x) { return len(x.p); }), m = Math.max(1, median(rs)), far = Math.max.apply(null, rs.concat([1]));
    if (far > m * 8) {
      var knee = m * 3;
      actors.forEach(function (x) {
        var r = len(x.p);
        if (r > knee) {
          x.p = mul(unit(x.p), knee + Math.sqrt((r - knee) * knee));
          // Keep the motion endpoint in display space. Distance labels still use k.at in real km.
          if (x.at) x.at = x.p;
        }
      });
    }
    kills.forEach(function (k) { if (k.pod) k.p = k.actor ? k.actor.p : k.at ? k.at : null; else k.p = k.actor.p; });
    var R = Math.max(8, Math.max.apply(null, actors.map(function (x) { return len(x.p); }).concat([0])) * 1.08);
    // shots: one per shooter, target, kind and second (a group of guns is one volley)
    var pick = function (c, t) {
      var l = byC[c];
      if (!l) return null;
      for (var i = 0; i < l.length; i++) if (!l[i].dies || l[i].dies >= t - 1000) return l[i];
      return null;
    };
    var seen = {}, shots = [];
    (inp.fire || []).forEach(function (f) {
      if (!f || !f.from || !f.to || f.from === f.to) return;
      var a = pick(f.from, f.t), b = pick(f.to, f.t);
      if (!a || !b) return;
      var kind = weaponKind(f.w), key = a.key + '>' + b.key + ':' + kind + ':' + Math.floor(f.t / 1000);
      if (seen[key]) { seen[key].n++; return; }
      shots.push(seen[key] = { t: f.t, from: a, to: b, kind: kind, n: 1, hit: f.hit !== false });
    });
    // a kill no log saw: its attackers' last volleys, so every wreck has someone shooting at it
    var shotAt = {};
    shots.forEach(function (x) { shotAt[x.to.key] = 1; });
    kms.forEach(function (k) {
      if (PODS.indexOf(k.v.ship) >= 0) return;
      var v = (byC[k.v.c] || []).filter(function (y) { return y.km === k.id; })[0];
      if (!v || shotAt[v.key]) return;
      // the killmail's own attacker list: the heaviest hitters first, more volleys for a bigger share of the
      // damage, each with the weapon it names (a turret when the name says nothing)
      var at = (k.a || []).filter(function (a) { return a.c; }), tot = at.reduce(function (n, a) { return n + (a.d || 0); }, 0);
      at.slice().sort(function (p, q) { return (q.d || 0) - (p.d || 0) || (q.fb ? 1 : 0) - (p.fb ? 1 : 0); }).slice(0, 10).forEach(function (a, i) {
        var x = pick(a.c, k.t);
        if (!x || x === v) return;
        var kind = a.w && inp.wname ? weaponKind(inp.wname(a.w)) : 'turret';
        var n = tot ? Math.max(1, Math.min(6, Math.round((a.d || 0) / tot * 12))) : 3;
        for (var j = 0; j < n; j++) shots.push({ t: k.t - 6000 + j * (5000 / n) + i * 140, from: x, to: v, kind: kind, n: 1, hit: true });
      });
    });
    shots.sort(function (a, b) { return a.t - b.t; });
    if (shots.length > 6000) shots = shots.filter(function (_, i) { return i % Math.ceil(shots.length / 6000) === 0; });
    // tackle and capacitor warfare from the logs: one tether per pilot pair and kind while it keeps going
    var ties = [], tieBy = {};
    (inp.ewar || []).forEach(function (e) {
      if (!e || !e.from || !e.to || e.from === e.to) return;
      var a = pick(e.from, e.t), b = pick(e.to, e.t);
      if (!a || !b) return;
      var fx = e.fx === 'nos' ? 'neut' : e.fx === 'point' ? 'scram' : e.fx, key = a.key + '>' + b.key + ':' + fx, prev = tieBy[key];
      if (prev && e.t - prev.end <= 30000) { prev.end = Math.max(prev.end, e.t); prev.n++; return; }
      ties.push(tieBy[key] = { t: e.t, end: e.t, from: a, to: b, fx: fx, n: 1 });
    });
    ties.sort(function (a, b) { return a.t - b.t; });
    if (ties.length > 1500) ties = ties.slice(0, 1500);
    var t0 = Math.min(inp.start || Infinity, kms.length ? kms[0].t : Infinity, shots.length ? shots[0].t : Infinity);
    var t1 = Math.max(inp.end || 0, kms.length ? kms[kms.length - 1].t : 0, shots.length ? shots[shots.length - 1].t : 0);
    if (!isFinite(t0)) t0 = t1 - 60000;
    var sc = { anchor: anchor ? { name: anchor.name, kind: anchor.kind, p: [0, 0, 0] } : null, actors: actors, kills: kills, shots: shots, ties: ties,
      t0: t0 - 3000, t1: t1 + 4000, R: R, staged: staged, cen: cen };
    sc.play = Math.max(20000, Math.min(90000, (sc.t1 - sc.t0) / 8));   // wall ms the whole fight takes at 1×
    motion(sc, inp.hull);
    return sc;
  }

  /* how each ship moves (km, game time). Nothing in the killmails or logs says where a ship flew, so the
     motion is drawn from who fought whom: a ship closes on its main targets and orbits them at its weapons'
     range; a ship that died spirals in to the exact spot its killmail gives, at the exact time; a ship first
     seen well after the start warps in, one last seen long before the end (and alive) warps out. */
  var SPEED = { pod: 1.2, frig: 1.1, dest: 0.85, cruiser: 0.55, bc: 0.4, bs: 0.25, indy: 0.3, cap: 0.1, super: 0.07, titan: 0.06 };   // km/s
  var RANGE = { turret: 7, laser: 14, missile: 30, drone: 18, bomb: 3 };   // km, a typical engagement range per weapon
  /* a ship type's group name (English) -> a hull class for its look, speed and size */
  // the corner mark colours, as in map.css .mt-* (Tech II, Tech III, faction, storyline, officer, deadspace)
  var META_COL = { 2: '#d9821c', 14: '#a77b26', 4: '#3e9a3a', 3: '#2a6a3a', 5: '#8c46c2', 6: '#2f7fc4' };
  function hullClass(group) {
    var g = String(group || '');
    if (/Capsule/.test(g)) return 'pod';
    if (/Titan/.test(g)) return 'titan';
    if (/Supercarrier/.test(g)) return 'super';
    if (/Carrier|Dreadnought|Force Auxiliary|Capital|Freighter|Rorqual/.test(g)) return 'cap';
    if (/Industrial|Hauler|Transport|Blockade|Barge|Exhumer|Yacht/.test(g)) return 'indy';
    if (/Battlecruiser|Command Ship/.test(g)) return 'bc';
    if (/Battleship|Black Ops|Marauder/.test(g)) return 'bs';
    if (/Destroyer|Interdictor$/.test(g)) return 'dest';
    if (/Cruiser|Recon|Logistics$|Strategic|Expedition Command/.test(g)) return 'cruiser';
    if (/Frigate|Interceptor|Covert|Electronic Attack|Bomber|Shuttle|Corvette|Prototype/.test(g)) return 'frig';
    return '';
  }
  function circ(r, ang, tilt) { var c = Math.cos(ang) * r, s = Math.sin(ang) * r; return [c, s * Math.sin(tilt), s * Math.cos(tilt)]; }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function motion(sc, hullOf) {
    var k = (sc.t1 - sc.t0) / sc.play, WARP = Math.max(1500, 1400 * k), BLEND = Math.max(6000, 2500 * k);
    sc.warp = WARP;
    var ev = {}, busy = {}, PAD = Math.max(4000, 2500 * k);
    function seen(x, t, t2) {
      var o = ev[x.key] || (ev[x.key] = { a: t, b: t }); o.a = Math.min(o.a, t); o.b = Math.max(o.b, t2 || t);
      (busy[x.key] = busy[x.key] || []).push([t - PAD, (t2 || t) + PAD]);
    }
    var outgoing = new Map(), incoming = new Map(), firstTie = new Map();
    sc.shots.forEach(function (s) {
      seen(s.from, s.t); seen(s.to, s.t);
      if (!outgoing.has(s.from)) outgoing.set(s.from, []);
      outgoing.get(s.from).push(s);
      if (!incoming.has(s.to)) incoming.set(s.to, s);
    });
    sc.ties.forEach(function (s) {
      seen(s.from, s.t, s.end); seen(s.to, s.t, s.end);
      if (!firstTie.has(s.from)) firstTie.set(s.from, s);
      if (!firstTie.has(s.to)) firstTie.set(s.to, s);
    });
    sc.kills.forEach(function (q) { if (q.actor) seen(q.actor, q.t); });
    var span = Math.max(1, sc.t1 - sc.t0);
    sc.actors.forEach(function (x) {
      var n = x.c || x.key.length;
      x.h = (hullOf && x.ship && hullOf(x.ship)) || (PODS.indexOf(x.ship) >= 0 ? 'pod' : x.isk > 6e10 ? 'titan' : x.isk > 2e10 ? 'super' : x.isk > 3e9 ? 'cap' : 'cruiser');
      x.v = SPEED[x.h] || 0.5;
      // the weapon it used most and the targets it shot, in order
      var kinds = {}, seq = [];
      (outgoing.get(x) || []).forEach(function (s) {
        kinds[s.kind] = (kinds[s.kind] || 0) + s.n;
        var last = seq[seq.length - 1];
        if (!last || (last.x !== s.to && s.t - last.t > BLEND)) seq.push({ t: s.t, x: s.to });
      });
      var first = incoming.get(x) || firstTie.get(x);
      if (!seq.length && first) seq.push({ t: first.t, x: first.from === x ? first.to : first.from });
      x.wk = Object.keys(kinds).sort(function (a, b) { return kinds[b] - kinds[a]; })[0] || 'turret';
      x.range = Math.max(1, Math.min(RANGE[x.wk] || 8, sc.R * 0.45));
      x.seq = seq.slice(0, 40).map(function (q) { return { t: q.t, c: q.x.p }; });
      x.ph = hash(n * 3 + 1) * Math.PI * 2;
      x.tilt = (hash(n * 5 + 2) - 0.5) * 0.9;
      x.dir = hash(n * 7 + 3) < 0.5 ? -1 : 1;
      x.orb = Math.min(x.range, Math.max(1.5, sc.R * 0.08));
      var e = ev[x.key];
      x.eng = e ? e.a : sc.t0;
      x.tIn = e && e.a - sc.t0 > Math.max(45000, span * 0.12) ? e.a - WARP * 2 : 0;
      x.tOut = e && !x.dies && sc.t1 - e.b > Math.max(90000, span * 0.2) ? e.b + WARP * 3 : 0;
      // warps come from behind its own side and leave away from the other one
      var other = sc.cen[x.side === 1 ? 0 : 1], away = unit(sub(x.p, other));
      x.wd = unit([away[0], 0.25 + hash(n * 11) * 0.3, away[2]]);
      x.wD = sc.R * 3;
      x.T = sc.t0;
      // the times it shot, was shot or held a point or a neut, merged: it only moves inside these
      var iv = (busy[x.key] || []).sort(function (p, q) { return p[0] - q[0]; }), m = [];
      iv.forEach(function (r) { var l = m[m.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else m.push(r.slice()); });
      var acc = 0;
      x.busy = m.map(function (r) { var o = { a: r[0], b: r[1], c: acc }; acc += r[1] - r[0]; return o; });
    });
  }
  /* ms of game time up to t that actor x spent fighting: its orbit only turns by these, so an idle ship holds still */
  function actT(x, t) {
    var b = x.busy, lo = 0, hi = b ? b.length - 1 : -1;
    if (hi < 0 || t <= b[0].a) return 0;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (b[m].a <= t) lo = m; else hi = m - 1; }
    return b[lo].c + Math.min(t, b[lo].b) - b[lo].a;
  }
  /* where actor x is at game time t (km), null while it isn't on grid */
  function posAt(sc, x, t) {
    if (x.tIn && t < x.tIn - sc.warp) return null;
    if (x.tOut && t > x.tOut + sc.warp) return null;
    var p;
    if (x.at) {
      if (t >= x.dies) return x.at;
      var left = x.dies - t, r = x.orb * smooth(left / 50000 + 0.15);
      p = add(x.at, circ(r, x.ph - x.dir * (actT(x, x.dies) - actT(x, t)) / 1000 * x.v / Math.max(1, r), x.tilt));
    } else {
      var seq = x.seq, c = x.p, i = 0;
      if (seq.length) {
        while (i + 1 < seq.length && seq[i + 1].t <= t) i++;
        c = seq[i].c;
        if (i > 0 && t - seq[i].t < sc.warp * 4) c = lerp(seq[i - 1].c, c, smooth((t - seq[i].t) / (sc.warp * 4)));
      }
      var orbit = seq.length ? add(c, circ(x.range, x.ph + x.dir * actT(x, t) / 1000 * x.v / x.range, x.tilt)) : x.p;
      p = lerp(x.p, orbit, smooth((t - (x.eng - 40000)) / 40000));
    }
    if (x.tIn && t < x.tIn) { var a = (x.tIn - t) / sc.warp; p = add(p, mul(x.wd, x.wD * a * a * a)); }
    if (x.tOut && t > x.tOut) { var b = (t - x.tOut) / sc.warp; p = add(p, mul(x.wd, -x.wD * b * b * b)); }
    return p;
  }
  /* is x warping at t: -1 in, 1 out, 0 no */
  function warping(sc, x, t) {
    if (x.tIn && t < x.tIn && t >= x.tIn - sc.warp) return -1;
    if (x.tOut && t > x.tOut && t <= x.tOut + sc.warp) return 1;
    return 0;
  }

  // ---------------------------------------------------------------- view
  var COL = { bg0: '#02050a', bg1: '#0a1622', grid: '47,211,176', s0: '#6ea8dc', s1: '#e0675c', text: '#e4e2de', muted: '#8f9aa3',
    laser: '#ffd34d', turret: '#ffb26b', missile: '#ff7a45', drone: '#7fd6ff', bomb: '#c69bff', neut: '#8fdcff', scram: '#c69bff', jam: '#7cf29a', lock: '#ff5a4f' };
  var SIDE_RGB = [[110, 168, 220], [224, 103, 92]];
  var IMPACT = { laser:.05, turret:.67, missile:.88, drone:.48, bomb:.55 };
  var LIFE = { laser: 280, turret: 420, missile: 1100, drone: 760, bomb: 650 };
  var RINGS = [1, 2.5, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
  var KINDS = ['laser', 'turret', 'missile', 'drone', 'bomb', 'neut', 'scram', 'jam'];

  // Original tactical silhouettes, in ship space (fore, up, starboard). Each station is
  // [fore, half-beam, half-height, rise, offset]. Chamfered sections form closed solids.
  // Palette slots: alloy, identification band, engine, graphite, canopy, ceramic, running light.
  var SCALES = { pod: .32, frig: .7, dest: .85, cruiser: 1, bc: 1.25, bs: 1.6, indy: 1.3, cap: 2.6, super: 3.1, titan: 3.8 };
  function tacticalHull(kind, fine) {
    var v = [], f = [], engines = [];
    function skin(rows, mat, exhaust) {
      var corners = fine ? [[-.64,1],[.64,1],[1,.52],[1,-.55],[.65,-1],[-.65,-1],[-1,-.55],[-1,.52]]
        : [[-.65,1],[.65,1],[1,-.7],[-1,-.7]];
      var n = corners.length, start = v.length;
      rows.forEach(function (p, i) {
        var at = v.length;
        corners.forEach(function (q) { v.push([p[0], (p[3] || 0) + p[2] * q[1], (p[4] || 0) + p[1] * q[0]]); });
        if (i) for (var j = 0; j < n; j++) {
          var a = at + j, b = at + (j + 1) % n;
          var c = Array.isArray(mat) ? mat[i - 1] : mat;
          f.push([a - n, b - n, b, c], [a - n, b, a, c]);
        }
      });
      var tail = v.length - n;
      for (var j = 1; j < n - 1; j++) {
        f.push([start, start + j, start + j + 1, 3], [tail, tail + j + 1, tail + j, exhaust ? 2 : 3]);
      }
      var end = rows[rows.length - 1];
      if (exhaust) engines.push([end[0], end[3] || 0, end[4] || 0, Math.min(end[1], end[2])]);
    }
    function rail(a, b, y, z, w, h, material) {
      skin([[a,w*.73,h*.5,y,z],[a-(a-b)*.17,w,h,y,z],[b,w,h*.91,y,z]],material);
    }
    function pair(fn) { fn(-1); fn(1); }
    function drive(x, y, z, w) {
      skin([[x+.72,w*.65,w*.7,y+.05,z],[x+.32,w,w,y,z],[x+.12,w*.91,w*.9,y,z],[x,w*.67,w*.65,y,z]],[0,3,1],true);
    }
    if (kind === 'pod') {
      skin([[.94,.08,.08],[.3,.49,.51],[-.1,.52,.54],[-.65,.39,.38],[-.9,.2,.2]],[4,5,0,1],true);
    } else if (kind === 'frig') {
      skin([[1.68,.032,.044],[.58,.22,.14],[-.12,.3,.23],[-.94,.17,.12]],[5,0,3],true);
      pair(function (d) {
        skin([[.76,.065,.03,0,.16*d],[-.49,.29,.105,0,.49*d],[-1.32,.085,.09,.26,1.06*d]],[0,1],true);
      });
    } else if (kind === 'dest') {
      skin([[1.22,.13,.08],[.4,.29,.15],[-.67,.36,.24],[-1.52,.19,.115]],[1,0,3],true);
      pair(function (d) {
        skin([[1.98,.04,.049,.02,.37*d],[1.38,.105,.08,0,.4*d],[-.54,.18,.145,0,.42*d],[-1.13,.1,.095,.11,.52*d]],[5,0,1],true);
      });
    } else if (kind === 'indy') {
      rail(1.73,-1.46,0,0,.24,.24,3);
      for (var i = 0; i < 5; i++) rail(1.14-i*.49,.69-i*.49,-.025,0,.52,.45,i === 1 ? 1 : 0);
      rail(1.66,1.07,.24,0,.44,.2,5);
      pair(function (d) { drive(-1.79,.04,.26*d,.23); });
    } else if (kind === 'cap') {
      skin([[2.3,.29,.12],[1.48,.44,.34],[.32,.5,.38],[-1.92,.44,.35]],[5,0,3]);
      pair(function (d) {
        skin([[1.78,.09,.1,.07,.76*d],[1.12,.22,.23,.05,.67*d],[-1.46,.35,.35,0,.67*d],[-2.05,.23,.27,.08,.71*d]],[1,0,3],true);
        drive(-2.27,-.08,.26*d,.24);
      });
      rail(.05,-.81,.55,-.12,.23,.34,0);
      rail(-.34,-.87,.91,-.12,.18,.13,1);
    } else if (kind === 'super') {
      skin([[1.39,.22,.17],[.51,.85,.21],[-1.43,.91,.25],[-2.03,.64,.15]],[1,3,0],true);
      pair(function (d) {
        skin([[2.39,.12,.065,.16,.68*d],[1.57,.28,.17,.09,.72*d],[-.46,.52,.32,0,1.09*d],[-1.8,.29,.2,.11,1.36*d]],[5,0,1],true);
        rail(1.3,-1.49,.22,.5*d,.13,.085,3);
      });
    } else if (kind === 'titan') {
      skin([[2.95,.07,.085],[2.24,.51,.42],[.82,.34,.37],[-1.03,.55,.49],[-2.3,.68,.48],[-2.78,.37,.31]],[5,1,3,0,3],true);
      pair(function (d) {
        skin([[2.48,.09,.08,0,1.07*d],[2.14,.22,.27,0,.8*d],[1.59,.19,.26,0,.37*d]],[1,5]);
        skin([[.77,.08,.08,.12,.36*d],[-1.12,.27,.35,.07,.61*d],[-2.54,.2,.24,.12,.75*d]],[0,1],true);
      });
      for (var k = 0; k < 4; k++) rail(1.3-k*.53,.99-k*.53,0,0,.49+k*.046,.49+k*.036,k === 0 ? 1 : 0);
    } else {
      var heavy = kind === 'bs', command = kind === 'bc';
      var w = heavy ? .68 : command ? .53 : .39;
      skin([[2.05,.09,.08,.1],[1.59,w*.57,.19,.08],[.53,w,.29],[.12,w*.81,.25],[-1.18,w,.32],[-1.73,w*.67,.22]],[5,0,1,0,3],true);
      pair(function (d) {
        var z = d * w;
        if (heavy) skin([[1.66,.092,.16,.03,z*.63],[.86,.28,.33,0,z],[-.92,.38,.37,0,z],[-1.74,.21,.22,-.1,z*.92]],[5,0,3],true);
        else if (command) skin([[1.05,.05,.11,.03,z],[.47,.19,.2,.1,z],[-.84,.29,.21,.19,z*1.64],[-1.52,.12,.14,.3,z*1.8]],[5,1,0],true);
        else skin([[1.06,.061,.054,.01,z*.69],[.01,.2,.16,-.04,z*1.28],[-1.32,.15,.14,.02,z*1.68]],[1,0],true);
        if (fine) {
          drive(-1.91,-.015,z*.54,.14);
          rail(1.41,-.7,.21,z*.65,.067,.052,5);
          rail(-.21,-1.21,-.21,z*.67,.083,.08,3);
        }
      });
    }
    if (fine && kind !== 'pod') {
      // Split the silhouette with radiators, lift booms, cargo trusses and recessed hangar decks.
      if (kind === 'cap' || kind === 'bs' || kind === 'super') pair(function (d) {
        var s = kind === 'super' ? 1.04 : .68;
        var h = kind === 'super' ? .29 : .35;
        rail(.85,-1.42,h,s*d,.126,.04,3);
        rail(.71,-1.35,h+.041,(s-.104)*d,.018,.014,1);
        for (var j=0;j<6;j++) {
          rail(-.21-j*.164,-.33-j*.164,h+.048,(s+.046)*d,.085,.038,j===1?1:0);
          rail(.56-j*.093,.51-j*.093,h+.046,s*d,.036,.008,6);
        }
        if (kind==='bs') {
          rail(.97,-.7,.06,1.008*d,.092,.092,3);
          skin([[.59,.055,.08,.12,1.06*d],[-.21,.09,.19,.24,1.15*d],[-.66,.052,.085,.52,1.26*d]],[0,1]);
        } else if (kind==='cap') {
          rail(1.29,.41,.405,.27*d,.085,.09,5);
          rail(-.19,-.52,.81,-.08+d*.115,.045,.15,3);
        } else {
          rail(1.84,-.55,.25,.73*d,.11,.067,5);
          rail(.81,-.89,.32,1.26*d,.04,.019,1);
        }
      });
      if (kind==='indy') pair(function (d) {
        rail(1.15,-1.4,.26,.52*d,.06,.05,3);
        rail(1.15,-1.4,-.18,.52*d,.06,.047,5);
      });
      if (kind==='titan') pair(function (d) {
        skin([[1.61,.06,.035,.21,.17*d],[.71,.16,.12,.38,.44*d],[-1.36,.17,.2,.57,.63*d],[-2.32,.071,.115,.84,.84*d]],[5,3,1],true);
        rail(-.22,-2.2,.36,.81*d,.088,.04,0);
        for (var j=0;j<5;j++) rail(-.82-j*.24,-.98-j*.24,.39,.81*d,.05,.022,6);
      });
      if (kind==='cruiser') {
        rail(.05,-.62,.16,.54,.12,.12,3);
        rail(-.11,-.53,.34,.54,.07,.11,5);
      }
      if (kind==='bc') pair(function (d) {
        rail(1.02,-.34,.24,.56*d,.082,.056,3);
        rail(.59,-.46,.29,.56*d,.036,.027,5);
      });
      var y = kind === 'frig' ? .18 : kind === 'dest' ? .16 : kind === 'indy' ? .43 : kind === 'titan' ? .59 : kind === 'cap' ? .34 : .28;
      var beam = kind === 'frig' || kind === 'dest' ? .12 : .22;
      rail(.53,-.92,y,0,beam,.09,3);
      skin([[.32,.048,.024,y+.1],[-.05,beam*.72,.085,y+.135],[-.42,beam*.8,.087,y+.137],[-.68,beam*.76,.028,y+.07]],[4,4,5]);
      for (var j = 0; j < 5; j++) rail(-.74-j*.095,-.8-j*.095,y+.039,0,beam*(1-j*.08),.061, j === 0 ? 1 : 0);
      pair(function (d) {
        rail(.39,-.48,y+.076,d*beam*.92,.014,.024,1);
        for (var j = 0; j < 4; j++) rail(.12-j*.13,.05-j*.13,y+.127,d*beam*.78,.012,.012,6);
      });
    }
    return { v:v, f:f, s:SCALES[kind], engines:engines };
  }
  var MESH = {}, DETAIL = {};
  Object.keys(SCALES).forEach(function (k) { MESH[k] = tacticalHull(k, false); DETAIL[k] = tacticalHull(k, true); });
  /* real hulls: a sprite sheet per ship type, drawn when the web site is built from CCP's own ship models
     (tools/ships). The sheets are served by the web site only, never kept in the repository. A sheet holds
     the ship seen from 24 sides (every 15°) at 5 heights (−60° to 60°), plus straight down and straight up;
     until a sheet arrives, or for a type without one, the drawn hull stands in. */
  var SHEETS = { base: null, index: null };
  function sheetBase() {
    var l = root.location;
    return l && /^https?:$/.test(l.protocol) && /(^|\.)github\.io$/.test(l.hostname) ? 'ships/' : 'https://catseye-eve.github.io/CatsEye/ships/';
  }
  function loadSheets(types, wake, images, active) {
    if (!root.fetch || typeof root.Image !== 'function') return;
    var base = SHEETS.base || (SHEETS.base = sheetBase());
    SHEETS.index = SHEETS.index || (root.WCNet ? root.WCNet.fetch(base + 'index.json') : root.fetch(base + 'index.json')).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    SHEETS.index.then(function (ix) {
      if (!ix || !ix.types) { SHEETS.index = null; return; }
      var ids = Array.from(new Set(types)).filter(function (id) { return id && ix.types[id]; }).slice(0, 8);
      function next() {
        if (!active() || !ids.length) return;
        var id = ids.shift(), img = new root.Image(), it = { img: img, ok: false, ix: ix };
        images[id] = it;
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = function () { it.ok = img.naturalWidth >= ix.size * ix.yaw; if (active()) { wake(); next(); } };
        img.onerror = function () { delete images[id]; next(); };
        img.src = base + id + '.webp?v=' + encodeURIComponent(ix.build || '1');
      }
      next(); next();
    });
  }
  /* the cell to use for a ship seen from e (unit vector from the ship to the eye) with forward f, right r, up u,
     and the turn that brings the cell's "up" onto the screen: {col, row, up: 'u' | 'f'} */
  function sheetCell(ix, e, f, r, u) {
    var pitch = Math.asin(Math.max(-1, Math.min(1, dot(e, u)))) * 180 / Math.PI, P = ix.pitch;
    if (pitch > (P[P.length - 1] + 90) / 2) return { col: 0, row: P.length, up: 'f' };
    if (pitch < (P[0] - 90) / 2) return { col: 1, row: P.length, up: 'f' };
    var yaw = Math.atan2(dot(e, r), dot(e, f)) * 180 / Math.PI, row = 0;
    P.forEach(function (p, i) { if (Math.abs(p - pitch) < Math.abs(P[row] - pitch)) row = i; });
    return { col: ((Math.round(yaw / (360 / ix.yaw)) % ix.yaw) + ix.yaw) % ix.yaw, row: row, up: 'u' };
  }
  // a stargate's ring and a station's block for the anchor
  var GATE = (function () {
    var v = [], f = [], N = 18;
    for (var i = 0; i < N; i++) {
      var a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      v.push([0.14, c, s], [0.14, c * 0.72, s * 0.72], [-0.14, c * 0.72, s * 0.72], [-0.14, c, s]);
    }
    for (var j = 0; j < N; j++) {
      var p = j * 4, q = ((j + 1) % N) * 4;
      f.push([p, q, q + 1, 0], [p, q + 1, p + 1, 0], [p + 3, q + 3, q + 2, 0], [p + 3, q + 2, p + 2, 0], [p, q, q + 3, j % 3 ? 0 : 1], [p, q + 3, p + 3, j % 3 ? 0 : 1]);
    }
    return { v: v, f: f, s: 1 };
  })();
  var STATION = DETAIL.indy;
  var LIGHT = unit([-0.45, 0.75, -0.5]);
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  /* a: {t, esc, name(c), ship(type id), isk(v), clock(ms), dur(s)}; o: {where, start, secs, sides: [name, name]} */
  // Local depth buffer per visible hull. Costs scale with projected pixels, independent of screen size.
  // Geometry and lighting rotate continuously, including when looking straight down the longitudinal axis.
  function plate(ctx, model, side, dead, forward, up, right, eye, scale, tile) {
    var n = tile.width, pixels = tile.data, zbuf = tile.depth;
    pixels.fill(0); zbuf.fill(0);
    var team = SIDE_RGB[side], tint = [[155,174,191],team,[144,227,255],[54,73,92],[39,146,183],[221,226,223],[255,189,86]];
    var vertices = model.v.map(function (v) {
      var p = add(eye, add(mul(forward,v[0]), add(mul(up,v[1]),mul(right,v[2]))));
      var inv = 1 / Math.max(.01,p[2]);
      return { p:p, x:n*.5 + (p[0]*inv-eye[0]/eye[2])*scale, y:n*.5 - (p[1]*inv-eye[1]/eye[2])*scale, iz:inv };
    });
    model.f.forEach(function (tri) {
      var A=vertices[tri[0]], B=vertices[tri[1]], C=vertices[tri[2]], material=tri[3];
      var ax=A.x, ay=A.y, bx=B.x, by=B.y, cx=C.x, cy=C.y;
      var area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if (Math.abs(area)<.02 || Math.min(A.p[2],B.p[2],C.p[2])<=.01) return;
      var x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))), x1=Math.min(n-1,Math.ceil(Math.max(ax,bx,cx)));
      var y0=Math.max(0,Math.floor(Math.min(ay,by,cy))), y1=Math.min(n-1,Math.ceil(Math.max(ay,by,cy)));
      var N=unit(cross(sub(B.p,A.p),sub(C.p,A.p)));
      if (dot(N,A.p)>0) N=mul(N,-1);
      var key=Math.max(0,dot(N,LIGHT)), rim=Math.pow(1-Math.abs(N[2]),3);
      var glint=Math.pow(Math.max(0,dot(N,[-.25,.41,-.877])),18);
      var glow = !dead && (material===2 || material===6);
      var shade=dead ? .18+.21*key : glow ? 1.28 : .28+.73*key+.26*rim;
      var shine=dead ? 0 : 58*glint + (material===4 ? 65 : 29)*rim;
      var base=dead ? tint[0] : tint[material];
      var R=base[0]*shade+shine, G=base[1]*shade+shine, Bc=base[2]*shade+shine+9;
      var du=(by-cy)/area, dv=(cy-ay)/area;
      for (var y=y0;y<=y1;y++) {
        var u=du*(x0+.5-cx)+(cx-bx)*(y+.5-cy)/area;
        var v=dv*(x0+.5-cx)+(ax-cx)*(y+.5-cy)/area;
        for (var x=x0, i=y*n+x0;x<=x1;x++,i++,u+=du,v+=dv) {
          var w=1-u-v;
          if (u<-.0001 || v<-.0001 || w<-.0001) continue;
          var iz=u*A.iz+v*B.iz+w*C.iz;
          if (iz<=zbuf[i]) continue;
          zbuf[i]=iz;
          var br=0;
          if (n>=128 && !glow && material!==4) {
            var sx=model.v[tri[0]][0]*u + model.v[tri[1]][0]*v + model.v[tri[2]][0]*w;
            var seam=(sx+4)*4.5;
            if (seam-Math.floor(seam)<.036) br=-22;
          }
          if (material===2 && !dead) {
            br=8;
          }
          pixels[i*4]=R+br; pixels[i*4+1]=G+br; pixels[i*4+2]=Bc+br; pixels[i*4+3]=255;
        }
      }
    });
    ctx.putImageData(tile,0,0);
  }

  function open(doc, a, sc, o) {
    var win = doc.defaultView || root, back = doc.activeElement;
    var still = win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sides = o.sides || ['', ''];
    var box = doc.createElement('div');
    box.className = 'r3';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', a.t('r3.title'));
    var speeds = [0.5, 1, 2, 4];
    var vs = sides[0] || sides[1] ? '<span class="s0">' + a.esc(sides[0] || '?') + '</span> <i>vs</i> <span class="s1">' + a.esc(sides[1] || '?') + '</span>' : '';
    var when = a.esc(a.clock(o.start) + ' · ' + a.dur(o.secs)) + (sc.anchor ? ' · ' + a.esc(a.t('r3.near', sc.anchor.name)) : '');
    box.innerHTML = '<canvas class="r3-c"></canvas>' +
      '<div class="r3-head"><span class="r3-kick">COMBAT REPLAY · 3D <span class="tab-alpha" title="' + a.esc(a.t('r3.alphaT')) + '">' + a.esc(a.t('r3.alpha')) + '</span></span><b class="r3-where">' + a.esc(o.where || '') + '</b>' +
      (vs ? '<span class="r3-vs">' + vs + '</span>' : '') + '<span class="r3-when">' + when + '</span></div>' +
      (still ? '' : '<div class="r3-intro" aria-hidden="true"><span class="r3-kick">COMBAT REPLAY · ' + a.esc(o.where || '') + '</span>' +
        '<b>' + (vs || a.esc(o.where || '')) + '</b><span>' + when + '</span></div>') +
      '<div class="r3-side"><div class="r3-score"></div><ul class="r3-feed" aria-live="polite"></ul></div>' +
      '<div class="r3-card" hidden></div>' +
      '<div class="r3-big"><b></b><span>' + a.esc(a.t('r3.isk')) + '</span></div>' +
      '<div class="r3-tip" hidden></div>' +
      '<button type="button" class="r3-resume" data-k="resume" hidden>' + a.esc(a.t('r3.resume')) + '</button>' +
      '<div class="r3-foot"><p class="r3-say"></p>' +
      '<div class="r3-bar"><button type="button" class="rp-btn" data-k="play"></button>' +
      '<button type="button" class="rp-btn" data-k="again" aria-label="' + a.esc(a.t('r3.again')) + '">↺</button>' +
      '<input type="range" class="r3-seek" min="0" max="1000" value="0" aria-label="' + a.esc(a.t('r3.seek')) + '">' +
      '<span class="r3-clock"></span>' +
      '<select class="r3-speed" aria-label="' + a.esc(a.t('r3.speed')) + '">' + speeds.map(function (s) { return '<option value="' + s + '"' + (s === 1 ? ' selected' : '') + '>' + s + '×</option>'; }).join('') + '</select>' +
      '<button type="button" class="rp-btn" data-k="hulls" aria-pressed="false">' + a.esc(a.t('r3.classic')) + '</button>' +
      '<button type="button" class="rp-btn" data-k="cam" aria-pressed="' + (still ? 'false' : 'true') + '">' + a.esc(a.t('r3.cam')) + '</button>' +
      '<button type="button" class="rp-btn" data-k="top" aria-pressed="false">' + a.esc(a.t('r3.top')) + '</button>' +
      '<button type="button" class="rp-btn" data-k="close">' + a.esc(a.t('rp.close')) + '</button></div>' +
      '<p class="r3-note">' + KINDS.map(function (k) { return '<i style="background:' + COL[k] + '"></i>' + a.esc(a.t('r3.w.' + k)); }).join(' ') +
      ' · ' + a.esc(a.t('r3.inspect')) + ' · ' + a.esc(a.t('r3.ccp')) + '</p></div>';
    doc.body.appendChild(box);
    var images = {}, classic = false, track = null, closed = false, tiles = {}, renderBudget = 0;
    var cv = box.querySelector('canvas'), g = cv.getContext('2d'), seek = box.querySelector('.r3-seek'), clockEl = box.querySelector('.r3-clock');
    var sayEl = box.querySelector('.r3-say'), feed = box.querySelector('.r3-feed'), score = box.querySelector('.r3-score'), tip = box.querySelector('.r3-tip');
    var card = box.querySelector('.r3-card'), big = box.querySelector('.r3-big b');
    var playBtn = box.querySelector('[data-k="play"]'), camBtn = box.querySelector('[data-k="cam"]'), topBtn = box.querySelector('[data-k="top"]'), speedSel = box.querySelector('.r3-speed');
    var foot = box.querySelector('.r3-foot'), bigBox = box.querySelector('.r3-big'), resumeBtn = box.querySelector('[data-k="resume"]');
    var W = 0, H = 0, dpr = 1;
    function size() {
      dpr = Math.min(2, win.devicePixelRatio || 1);
      W = box.clientWidth; H = box.clientHeight;
      if (raf !== undefined) wake();
      sky = null;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      if (foot) { var fb = (foot.offsetHeight || 120) + 12 + 'px'; card.style.bottom = fb; bigBox.style.bottom = fb; resumeBtn.style.bottom = fb; }   // above the caption, however tall the bar wraps
    }
    size();
    var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    sc.actors.forEach(function (x) { for (var i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], x.p[i]); hi[i] = Math.max(hi[i], x.p[i]); } });
    if (!sc.actors.length) { lo = [-10, -10, -10]; hi = [10, 10, 10]; }
    var span = Math.max(10, len(sub(hi, lo)) * 0.62);
    var mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    // the camera: auto follows the fight (wide shots, then in close on each kill), a drag hands it to the viewer
    var cam = { c: mid.slice(), dist: span * 3.4, yaw: -0.6, pitch: 0.55, auto: !still, top: false, touched: 0 };
    var TOP = 1.52;   // looking straight down (a hair short of it, so the turn stays defined)
    var shipSize = span * 0.014;
    var stars = [], sky = null;
    for (var i = 0; i < 420; i++) {
      var u = hash(i + 1) * 2 - 1, th = hash(i * 3 + 7) * Math.PI * 2, rr = Math.sqrt(1 - u * u);
      stars.push({ d: [rr * Math.cos(th), u, rr * Math.sin(th)], b: 0.2 + hash(i * 5 + 3) * 0.8, s: hash(i * 11 + 1) < 0.07 ? 1.7 : 0.9 });
    }
    function rot(p) {   // world -> camera (no perspective)
      var x = p[0], y = p[1], z = p[2];
      var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      var x1 = x * cy - z * sy, z1 = x * sy + z * cy;
      return [x1, y * cp + z1 * sp, z1 * cp - y * sp];
    }
    function toCam(p) { var c = rot(sub(p, cam.c)); c[2] += cam.dist; return c; }
    function projC(c) {
      if (c[2] < cam.dist * 0.04) return null;
      var f = Math.min(W, H) * 0.95;
      return { x: W / 2 + c[0] * f / c[2], y: H * 0.47 - c[1] * f / c[2], k: f / c[2], z: c[2] };
    }
    function proj(p) { return projC(toCam(p)); }
    // time: the whole fight in sc.play ms at 1×, slowed down around each kill
    var T0 = sc.t0, T1 = sc.t1, gameLen = Math.max(1, T1 - T0), playLen = sc.play || 40000, gk = gameLen / playLen;
    var now = T0, speed = 1, playing = !still, raf = 0, last = 0, nextShot = 0, nextKill = 0;
    var fx = [], booms = [], sparks = [], pods = [], labels = [], lost = [0, 0], iskLost = [0, 0], cardUntil = 0, focus = null, focusSince = 0;
    function reset(t) {
      cardUntil = 0; focus = null;
      sc.actors.forEach(function (x) { x._f = null; });
      now = t; fx = []; booms = []; sparks = []; pods = []; labels = [];
      nextShot = 0; while (nextShot < sc.shots.length && sc.shots[nextShot].t < t) nextShot++;
      nextKill = 0; lost = [0, 0]; iskLost = [0, 0];
      feed.innerHTML = ''; card.hidden = true;
      while (nextKill < sc.kills.length && sc.kills[nextKill].t < t) { count(sc.kills[nextKill]); nextKill++; }
      drawScore();
    }
    function count(k) { var s = k.s === 1 ? 1 : 0; if (!k.pod) lost[s]++; iskLost[s] += k.isk || 0; }
    function drawScore() {
      score.innerHTML = [0, 1].map(function (s) {
        return '<span class="s' + s + '">' + (sides[s] ? a.esc(sides[s]) + ' · ' : '') + a.esc(a.t('r3.lost', lost[s], a.isk(iskLost[s]))) + '</span>';
      }).join('');
      big.textContent = a.isk(iskLost[0] + iskLost[1]);
    }
    function fmtKm(v) { return v >= 100 ? Math.round(v).toLocaleString() : v >= 10 ? v.toFixed(0) : v.toFixed(1); }
    function killText(k) {
      var who = a.name(k.c) || '?', ship = a.ship(k.ship);
      return k.km != null && sc.anchor ? a.t('r3.kill', who, ship, sc.anchor.name, fmtKm(k.km)) : a.t('r3.killNo', who, ship);
    }
    function onKill(k, wall) {
      count(k); drawScore();
      var p = k.p || (k.actor && live(k.actor));
      if (!p) return;
      booms.push({ p: p, born: wall, big: !k.pod, s: k.s, h: k.actor ? k.actor.h : 'pod' });
      var n = k.pod ? 6 : 18;
      for (var j = 0; j < n && sparks.length < 500; j++) {
        var d = unit([hash(k.id * 3 + j) - 0.5, (hash(k.id * 5 + j) - 0.5) * 0.7, hash(k.id * 7 + j) - 0.5]);
        sparks.push({ p: p, d: d, v: span * (0.0002 + hash(k.id + j * 13) * 0.0005), born: wall, life: 900 + hash(j * 17 + k.id) * 900 });
      }
      if (k.pod) return;
      if (pods.length < 30) pods.push({ p: p, d: unit([hash(k.id) - 0.5, 0.4, hash(k.id * 2) - 0.5]), born: wall });
      labels.push({ p: p, text: (a.name(k.c) || '?') + ' · ' + a.ship(k.ship) + (k.isk ? ' −' + a.isk(k.isk).replace(/ ISK$/, '') : '') +
        (k.km != null && sc.anchor ? ' · ' + fmtKm(k.km) + ' km' : ''), born: wall, s: k.s, m: metaCol(k.ship) });
      sayEl.textContent = a.clock(k.t) + ' · ' + killText(k) + (k.isk ? ' · ' + a.isk(k.isk) : '');
      var li = doc.createElement('li');
      li.className = k.s === 1 ? 's1' : 's0';
      li.textContent = a.clock(k.t) + ' ' + (a.name(k.c) || '?') + ' · ' + a.ship(k.ship);
      feed.insertBefore(li, feed.firstChild);
      while (feed.children.length > 8) feed.removeChild(feed.lastChild);
      // the kill card: the ship's render, who flew it, what it cost and what fell out of it
      card.className = 'r3-card s' + (k.s === 1 ? 1 : 0);
      var pic = k.ship ? '<img src="https://images.evetech.net/types/' + (+k.ship) + '/render?size=128" alt="" width="96" height="96" decoding="async">' : '';
      var mt = k.ship && a.metaTag ? a.metaTag(k.ship, 96) : '';
      card.innerHTML = (mt ? '<span class="mt-w">' + pic + mt + '</span>' : pic) +
        '<div><span class="r3-card-k">' + a.esc(a.t('r3.down')) + ' · ' + a.esc(a.clock(k.t)) + '</span>' +
        '<b>' + a.esc(a.ship(k.ship)) + '</b><span>' + a.esc(a.name(k.c) || '?') + '</span>' +
        (k.isk ? '<span class="r3-card-isk">' + a.esc(a.isk(k.isk)) + (k.drop ? ' · ' + a.esc(a.t('rp.dropped', a.isk(k.drop))) : '') + '</span>' : '') +
        (k.km != null && sc.anchor ? '<span>' + a.esc(a.t('r3.from', sc.anchor.name, fmtKm(k.km))) + '</span>' : '') + '</div>';
      var im = card.querySelector('img');
      if (im) im.onerror = function () { im.remove(); };
      card.hidden = false; cardUntil = wall + 4800;
    }
    function spawn(s, t) {
      if (fx.length > 420) return;
      var n = Math.min(3, s.n);
      for (var j = 0; j < n; j++) fx.push({ s: s, born: t + j * 70, seed: hash(s.t + j + s.from.key.length) });
    }
    // the next kill worth a close-up, or the one that just happened
    function findFocus() {
      var look = 3400 * gk, hold = 1900 * gk, best = null;
      var low = 0, high = sc.kills.length;
      while (low < high) { var m = (low + high) >>> 1; if (sc.kills[m].t < now - hold) low = m + 1; else high = m; }
      for (var i = low; i < sc.kills.length; i++) {
        var k = sc.kills[i];
        if (k.pod || k.t < now - hold) continue;
        if (k.t > now + look) break;
        if (!best || (best.t < now && k.t >= now) || (k.isk || 0) > (best.isk || 0) * 3) best = k;
      }
      return best;
    }
    // when something happens, in game time: shots, tackle, kills, warps in and out
    var busy = [];
    sc.shots.forEach(function (x) { busy.push(x.t); });
    sc.kills.forEach(function (x) { busy.push(x.t); });
    sc.ties.forEach(function (x) { busy.push(x.t, x.end); });
    sc.actors.forEach(function (x) { if (x.tIn) busy.push(x.tIn); if (x.tOut) busy.push(x.tOut); });
    busy.push(T1);
    busy.sort(function (u, v) { return u - v; });
    var bi = 0, LEAD = 900 * gk, TAIL = 1400 * gk;
    function quiet(t) {   // nothing happened just now and nothing will for a while: skip through it
      while (bi > 0 && busy[bi - 1] > t) bi--;
      while (bi < busy.length && busy[bi] <= t) bi++;
      var prev = bi ? busy[bi - 1] : -Infinity, next = bi < busy.length ? busy[bi] : Infinity;
      return t - prev > TAIL && next - t > LEAD;
    }
    var fast = false;
    function step(dt, wall) {
      if (!playing) return;
      var f = findFocus(), slow = f && Math.abs(f.t - now) < 1300 * gk ? 0.42 : 1;
      fast = slow === 1 && quiet(now);
      var to = Math.min(T1, now + dt * speed * slow * gk * (fast ? 10 : 1)), born = 0;
      if (fast) { var nx = bi < busy.length ? busy[bi] - LEAD * 0.8 : T1; if (to > nx && nx > now) to = nx; }
      while (nextShot < sc.shots.length && sc.shots[nextShot].t <= to) {
        var s = sc.shots[nextShot++];
        if (born++ < 60) spawn(s, wall);
      }
      now = to;
      while (nextKill < sc.kills.length && sc.kills[nextKill].t <= to) onKill(sc.kills[nextKill++], wall);
      if (now >= T1) { playing = false; label(); }
    }
    function alive(x) { return !x.dies || x.dies > now; }
    function live(x) { return x._w; }
    function facing(x) {
      if (x.dies && now >= x.dies && x._f) return x._f;
      var d = 500 * gk, p1 = posAt(sc, x, now - d), p2 = posAt(sc, x, now + d);
      var v = p1 && p2 ? sub(p2, p1) : null;
      var f = v && len(v) > 0.02 ? unit(v) : unit(sub(sc.cen[x.side === 1 ? 0 : 1], x._w || x.p));
      x._f = f;
      return f;
    }
    // ---- drawing ----
    function ringAt(c0, r, alpha, width) {
      var pts = [], n = 72;
      for (var k = 0; k <= n; k++) { var th = k / n * Math.PI * 2, q = proj(add(c0, [Math.cos(th) * r, 0, Math.sin(th) * r])); if (q) pts.push(q); }
      if (pts.length < 2) return null;
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
      for (var j = 1; j < pts.length; j++) g.lineTo(pts[j].x, pts[j].y);
      g.lineWidth = width || 1; g.strokeStyle = 'rgba(' + COL.grid + ',' + alpha + ')'; g.stroke();
      return pts.reduce(function (b, q) { return !b || q.y > b.y ? q : b; }, null);
    }
    function drawGrid() {
      var shown = RINGS.filter(function (r) { return r <= sc.R * 1.15 && r >= sc.R * 0.08; }).slice(-4);
      if (!shown.length) shown = [sc.R];
      g.save();
      g.setLineDash([2, 6]); ringAt([0, 0, 0], sc.R * 1.25, 0.1);
      shown.forEach(function (r, i) {
        var outer = i === shown.length - 1;
        g.setLineDash(outer ? [] : [6, 5]);
        var f = ringAt([0, 0, 0], r, outer ? 0.4 : 0.22, outer ? 1.4 : 1);
        if (f) {
          g.setLineDash([]); g.fillStyle = 'rgba(' + COL.grid + ',0.75)'; g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center';
          g.fillText(r.toLocaleString() + ' km', f.x, f.y + 14);
        }
      });
      g.setLineDash([]);
      var c = proj([0, 0, 0]);
      if (c) {
        var gl = Math.max(20, c.k * span * 0.06);
        var glow = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, gl);
        glow.addColorStop(0, 'rgba(' + COL.grid + ',0.45)'); glow.addColorStop(1, 'rgba(' + COL.grid + ',0)');
        g.fillStyle = glow; g.beginPath(); g.arc(c.x, c.y, gl, 0, Math.PI * 2); g.fill();
        var kind = sc.anchor ? sc.anchor.kind : '';
        if (kind === 'stargates') mesh(GATE, [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], span * 0.05, null, false);
        else if (kind === 'stations') mesh(STATION, [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], span * 0.04, null, false);
        else if (sc.anchor) {
          var pr = Math.max(6, c.k * span * 0.03), pg = g.createRadialGradient(c.x - pr * 0.35, c.y - pr * 0.35, pr * 0.1, c.x, c.y, pr);
          pg.addColorStop(0, '#e9eef3'); pg.addColorStop(1, '#3b4652');
          g.fillStyle = pg; g.beginPath(); g.arc(c.x, c.y, pr, 0, Math.PI * 2); g.fill();
        }
        if (sc.anchor) { g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'left'; tag(c.x + 16, c.y - 22, sc.anchor.name, 'rgba(' + COL.grid + ',0.9)'); }
      }
      g.restore();
    }
    function metaCol(ship) { var m = ship && a.metaOf ? a.metaOf(ship) : 0; return META_COL[m] || ''; }
    function tag(x, y, text, line, meta) {
      var w = g.measureText(text).width + 12, i = text.indexOf(' −'), j = i < 0 ? -1 : text.indexOf(' · ', i);
      g.fillStyle = 'rgba(5,10,16,0.82)'; g.fillRect(x - 6, y - 13, w, 19);
      g.strokeStyle = line; g.lineWidth = 1; g.strokeRect(x - 6 + 0.5, y - 13 + 0.5, w - 1, 18);
      if (meta) {   // the game's Tech II / faction mark, in the tag's top-left corner
        g.fillStyle = meta; g.beginPath(); g.moveTo(x - 6, y - 13); g.lineTo(x + 3, y - 13); g.lineTo(x - 6, y - 4); g.closePath(); g.fill();
      }
      g.fillStyle = COL.text;
      if (i < 0) { g.fillText(text, x, y); return; }
      var head = text.slice(0, i), loss = j < 0 ? text.slice(i) : text.slice(i, j), rest = j < 0 ? '' : text.slice(j), hw = g.measureText(head).width, lw = g.measureText(loss).width;
      g.fillText(head, x, y);
      g.fillStyle = '#ffd34d'; g.fillText(loss, x + hw, y);   // the loss in the kill card's gold
      if (rest) { g.fillStyle = COL.text; g.fillText(rest, x + hw + lw, y); }
    }
    function drawStars() {
      var f = Math.min(W, H) * 0.95;
      stars.forEach(function (s) {
        var c = rot(s.d);
        if (c[2] <= 0.05) return;
        var x = W / 2 + c[0] * f / c[2] * 0.6, y = H * 0.47 - c[1] * f / c[2] * 0.6;
        if (x < 0 || y < 0 || x > W || y > H) return;
        g.globalAlpha = s.b * 0.7; g.fillStyle = '#cfe6ff'; g.fillRect(x, y, s.s, s.s);
      });
      g.globalAlpha = 1;
    }
    /* a shaded mesh: panels lit from the upper left, painted back to front. side: 0, 1 or null (anchor) */
    function mesh(m, P, f, u, r, sz, side, dead) {
      var cs = m.v.map(function (v) { return toCam(add(P, add(add(mul(f, v[0] * sz), mul(u, v[1] * sz)), mul(r, v[2] * sz)))); });
      var ps = cs.map(projC);
      if (ps.some(function (p) { return !p; })) return;
      var acc = side == null ? [47, 211, 176] : SIDE_RGB[side], tris = [];
      m.f.forEach(function (t) {
        var A = cs[t[0]], B = cs[t[1]], C = cs[t[2]], n = cross(sub(B, A), sub(C, A)), l = len(n);
        if (l < 1e-12) return;
        n = mul(n, 1 / l);
        if (dot(n, A) > 0) n = mul(n, -1);   // face the camera (the eye sits at the camera's origin)
        var lam = Math.max(0, dot(n, LIGHT)), rim = Math.pow(1 - Math.abs(n[2]), 3) * 0.35, sh = 0.22 + 0.7 * lam + rim, col;
        if (dead) col = [70 * sh + 20, 72 * sh + 20, 76 * sh + 22];
        else if (t[3] === 2) col = [150 + 90 * sh, 215 + 40 * sh, 255];
        else if (t[3] === 1) col = [acc[0] * (0.45 + 0.6 * sh), acc[1] * (0.45 + 0.6 * sh), acc[2] * (0.45 + 0.6 * sh)];
        else col = [(222 * 0.55 + acc[0] * 0.45) * sh + 18, (228 * 0.55 + acc[1] * 0.45) * sh + 18, (236 * 0.55 + acc[2] * 0.45) * sh + 18];   // the hull in its side's colour
        tris.push({ a: ps[t[0]], b: ps[t[1]], c: ps[t[2]], z: A[2] + B[2] + C[2], col: 'rgb(' + Math.min(255, col[0] | 0) + ',' + Math.min(255, col[1] | 0) + ',' + Math.min(255, col[2] | 0) + ')' });
      });
      tris.sort(function (p, q) { return q.z - p.z; });
      g.lineWidth = 0.6; g.lineJoin = 'round';
      tris.forEach(function (t) {
        g.beginPath(); g.moveTo(t.a.x, t.a.y); g.lineTo(t.b.x, t.b.y); g.lineTo(t.c.x, t.c.y); g.closePath();
        g.fillStyle = t.col; g.fill(); g.strokeStyle = t.col; g.stroke();
      });
    }
    function hullSize(x) { var m = MESH[x.h] || MESH.cruiser; return shipSize * m.s; }
    // the costliest losses stand out a little: up to 12% bigger from 300M ISK to 30B
    function weight(x) { return x.isk > 3e8 ? 1 + 0.12 * Math.min(1, Math.log(x.isk / 3e8) / Math.log(100)) : 1; }
    var tmp = doc.createElement('canvas'), tg = tmp.getContext('2d');
    /* one cell of a ship's sprite sheet: lightly tinted in its side's colour with a glow of it around the hull,
       or dark grey once it is a wreck */
    function drawSheet(it, cell, q, D, ang, side, dead) {
      var S = it.ix.size;
      if (tmp.width !== S) { tmp.width = S; tmp.height = S; }
      tg.globalCompositeOperation = 'source-over';
      tg.clearRect(0, 0, S, S);
      tg.drawImage(it.img, cell.col * S, cell.row * S, S, S, 0, 0, S, S);
      tg.globalCompositeOperation = 'source-atop';
      tg.fillStyle = dead ? 'rgba(44,47,52,0.74)' : 'rgba(' + SIDE_RGB[side].join(',') + ',0.07)';
      tg.fillRect(0, 0, S, S);
      g.save();
      g.translate(q.x, q.y); g.rotate(ang);
      if (!dead) {
        // a thin outline of the side's colour, then the hull itself brightened, without a blur over it
        g.shadowColor = 'rgba(' + SIDE_RGB[side].join(',') + ',0.9)'; g.shadowBlur = Math.max(2, Math.min(6, D * 0.03));
        g.drawImage(tmp, -D / 2, -D / 2, D, D);
        g.shadowColor = 'transparent'; g.shadowBlur = 0;
        g.filter = 'brightness(1.55) contrast(1.3) saturate(1.1)';
      }
      g.drawImage(tmp, -D / 2, -D / 2, D, D);
      g.filter = 'none';
      g.restore();
    }
    function renderHull(x, q, f, u, r, sz, side, dead) {
      var px = q.k * sz;
      var model = (px >= 14 ? DETAIL[x.h] : MESH[x.h]) || MESH.cruiser;
      var d = px * (x.h === 'titan' ? 7.7 : 6.1);
      var n = d < 46 ? 48 : d < 94 ? 96 : d < 184 ? 192 : d < 320 ? 320 : 512;
      // Reserve the highest detail for a few close ships. All pilots remain visible.
      if (n > 96 && renderBudget < n*n && x !== track) n=96;
      renderBudget -= n*n;
      var t = tiles[n];
      if (!t) {
        var canvas=doc.createElement('canvas'); canvas.width=canvas.height=n;
        var context=canvas.getContext('2d'), pixels=context.createImageData(n,n);
        pixels.depth=new Float32Array(n*n);
        t=tiles[n]={ canvas:canvas, ctx:context, pixels:pixels };
      }
      plate(t.ctx, model, side, dead, rot(f), rot(u), rot(r), mul(toCam(x._w),1/sz), n/d*Math.min(W,H)*.95, t.pixels);
      if (!dead) model.engines.forEach(function (nozzle) {
        var tail = proj(add(x._w, add(mul(f,nozzle[0]*sz),add(mul(u,nozzle[1]*sz),mul(r,nozzle[2]*sz)))));
        if (!tail) return;
        var size=Math.max(2,Math.min(50,px*nozzle[3]*3.3));
        var bloom=g.createRadialGradient(tail.x,tail.y,0,tail.x,tail.y,size);
        bloom.addColorStop(0,'rgba(174,239,255,.94)'); bloom.addColorStop(.24,'rgba(50,177,255,.48)');
        bloom.addColorStop(1,'rgba(20,108,222,0)');
        g.fillStyle=bloom; g.fillRect(tail.x-size,tail.y-size,2*size,2*size);
      });
      g.drawImage(t.canvas,q.x-d*.5,q.y-d*.5,d,d);
    }
    function drawShip(x, q, wall) {
      var dead = !alive(x), side = x.side === 1 ? 1 : 0, sz = hullSize(x) * weight(x), f = facing(x);
      var r = unit(cross(Math.abs(f[1]) > .999 ? [0,0,1] : [0,1,0], f)), u = cross(f, r);
      if (dead) {   // a wreck tumbles slowly and shrinks into the background
        var tum = (now - x.dies) / 1000 * 0.08 / Math.max(1, gk / 4);
        u = unit(add(mul(u, Math.cos(tum)), mul(r, Math.sin(tum))));
        r = cross(u, f);
        sz *= 1 - 0.4 * smooth((now - x.dies) / (1800 * gk));
      }
      var px = q.k * sz, it = classic && images[x.ship];
      g.globalAlpha = dead ? 0.7 : 1;
      if (!dead) trail(x, side, px);
      // the real hull: its sheet cell for the side the camera sees, turned so the hull's up (or, seen from
      // straight above or below, its nose) points where it does on screen. The sheet frames the hull's reach
      // at focal/dist of half a cell; the drawn hulls reach about 1.9 × size from their middle.
      var D = it && it.ok ? 2 * 1.9 * px / (it.ix.focal / it.ix.dist) : 0;
      if (D >= 14) {
        var c = toCam(x._w), cl = len(c) || 1, e = [-c[0] / cl, -c[1] / cl, -c[2] / cl];
        var cell = sheetCell(it.ix, e, rot(f), rot(r), rot(u));
        var tip = proj(add(x._w, mul(cell.up === 'f' ? f : u, sz)));
        var ang = tip ? Math.atan2(tip.y - q.y, tip.x - q.x) + Math.PI / 2 : 0;
        g.globalAlpha = dead ? 0.85 : 1;
        drawSheet(it, cell, q, D, ang, side, dead);
        g.globalAlpha = 1;
        if (dead) return;
      } else if (px < 2.6 || (renderBudget <= 0 && px < 9 && x !== track)) {   // far away: a small arrowhead
        var tipP = proj(add(x._w, mul(f, sz * 2))), dx = tipP ? tipP.x - q.x : 4, dy = tipP ? tipP.y - q.y : 0, l = Math.max(0.01, Math.hypot(dx, dy)), s = 4.5;
        dx /= l; dy /= l;
        g.beginPath(); g.moveTo(q.x + dx * s * 1.4, q.y + dy * s * 1.4); g.lineTo(q.x - dx * s - dy * s * 0.8, q.y - dy * s + dx * s * 0.8); g.lineTo(q.x - dx * s * 0.4, q.y - dy * s * 0.4); g.lineTo(q.x - dx * s + dy * s * 0.8, q.y - dy * s - dx * s * 0.8); g.closePath();
        g.fillStyle = dead ? '#4a4e55' : side ? '#f2b8b2' : '#bcd8f2'; g.fill();
        g.strokeStyle = dead ? '#e0675c' : side ? COL.s1 : COL.s0; g.lineWidth = 1.2; g.stroke();
      } else renderHull(x, q, f, u, r, sz, side, dead);
      g.globalAlpha = 1;
      if (dead) return;
      var wp = warping(sc, x, now);
      if (wp) {   // a warp: a long white streak along the warp line
        var far = proj(add(x._w, mul(x.wd, sc.R * 0.9 * (wp < 0 ? 1 : -1))));
        if (far) {
          g.save(); g.globalCompositeOperation = 'lighter';
          var lg = g.createLinearGradient(q.x, q.y, far.x, far.y);
          lg.addColorStop(0, 'rgba(230,245,255,0.95)'); lg.addColorStop(1, 'rgba(120,190,255,0)');
          g.strokeStyle = lg; g.lineWidth = Math.max(2, px * 0.6); g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(far.x, far.y); g.stroke();
          g.restore();
        }
      }
      if (!x.real) { g.strokeStyle = 'rgba(255,255,255,0.14)'; g.setLineDash([2, 3]); g.lineWidth = 1; g.beginPath(); g.arc(q.x, q.y, Math.max(7, px * 2.2), 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
    }
    function trail(x, side, px) {
      var pts = [], d = 140 * gk;
      for (var j = 1; j <= 7; j++) { var p = posAt(sc, x, now - j * d); if (!p) break; var q = proj(p); if (!q) break; pts.push(q); }
      if (pts.length < 2) return;
      var q0 = proj(x._w), rgb = SIDE_RGB[side];
      g.save(); g.lineCap = 'round';
      var prev = q0;
      pts.forEach(function (q, j) {
        g.strokeStyle = 'rgba(' + rgb.join(',') + ',' + (0.5 * (1 - j / pts.length)) + ')';
        g.lineWidth = Math.max(1, Math.min(4, px * 0.35)) * (1 - j / pts.length * 0.7);
        g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(q.x, q.y); g.stroke();
        prev = q;
      });
      g.restore();
    }
    function bez(p0, p1, p2, t) { var u = 1 - t; return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y }; }
    function drawTies(wall) {
      g.save(); g.globalCompositeOperation = 'lighter';
      sc.ties.forEach(function (s) {
        if (now < s.t || now > s.end + 4000 * gk || !alive(s.from) || !alive(s.to)) return;
        var A = s.from._w && proj(s.from._w), B = s.to._w && proj(s.to._w);
        if (!A || !B) return;
        var col = COL[s.fx] || COL.scram, ph = wall / 140;
        if (s.fx === 'neut') {   // a wavering beam that drains
          g.strokeStyle = col; g.lineWidth = 1.4; g.globalAlpha = 0.55 + 0.3 * Math.sin(ph);
          g.beginPath();
          for (var k = 0; k <= 16; k++) {
            var p = k / 16, nx = -(B.y - A.y), ny = B.x - A.x, nl = Math.max(1, Math.hypot(nx, ny)), w = Math.sin(p * 14 - ph) * 3 * Math.sin(p * Math.PI);
            var X = A.x + (B.x - A.x) * p + nx / nl * w, Y = A.y + (B.y - A.y) * p + ny / nl * w;
            if (k) g.lineTo(X, Y); else g.moveTo(X, Y);
          }
          g.stroke();
        } else if (s.fx === 'jam') {
          g.strokeStyle = col; g.globalAlpha = 0.7; g.lineWidth = 1;
          for (var j = 0; j < 2; j++) { var rr = 6 + ((wall / 18 + j * 10) % 20); g.beginPath(); g.arc(B.x, B.y, rr, 0, Math.PI * 2); g.stroke(); }
        } else {   // tackle: a dashed tether and a ring on the tackled ship
          g.strokeStyle = col; g.globalAlpha = 0.75; g.lineWidth = 1.2; g.setLineDash([5, 4]); g.lineDashOffset = -wall / 40;
          g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); g.setLineDash([]);
          g.beginPath(); g.arc(B.x, B.y, 9, 0, Math.PI * 2); g.stroke();
        }
      });
      g.restore(); g.globalAlpha = 1;
    }
    function drawFx(wall) {
      g.save(); g.globalCompositeOperation = 'lighter';
      fx = fx.filter(function (e) {
        var life = LIFE[e.s.kind], age = wall - e.born;
        if (age < 0) return true;
        if (age > life) return false;
        if (!e.s.from._w || !e.s.to._w) return false;
        var A = proj(e.s.from._w), B = proj(e.s.to._w);
        if (!A || !B) return true;
        var p = age / life, col = COL[e.s.kind];
        var jit = (e.seed - 0.5) * 10;
        B = { x: B.x + jit, y: B.y + (e.seed * 7 - 3.5), k: B.k };
        if (age < 90) hitFlash(A, col, .72 * (1 - age / 90), 6);
        // A grazing arc on the target, sized to the projected hull, never for a miss.
        var impact = IMPACT[e.s.kind];
        var phase = (p - impact) / (1 - impact);
        if (e.s.hit && phase > 0 && fx.length <= 80) {
          var bearing = Math.atan2(A.y - B.y, A.x - B.x), arc = .24 + phase * 1.23;
          var radius = Math.min(80, Math.max(5, B.k * hullSize(e.s.to) * 1.7)) * (1 + phase * .21);
          g.beginPath(); g.arc(B.x, B.y, radius, bearing - arc, bearing + arc);
          g.strokeStyle = '#57caff'; g.globalAlpha = .22 * (1 - phase); g.lineWidth = 5; g.stroke();
          g.strokeStyle = '#d8f6ff'; g.globalAlpha = .93 * (1 - phase); g.lineWidth = 1.2; g.stroke();
        }
        g.globalAlpha = 1;
        if (e.s.kind === 'laser') {
          var al = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
          g.strokeStyle = col; g.globalAlpha = al * 0.3; g.lineWidth = 6; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke();
          g.globalAlpha = al; g.lineWidth = 1.4; g.strokeStyle = '#fff6cf'; g.stroke();
          if (e.s.hit) hitFlash(B, col, al * 0.8, 6);
        } else if (e.s.kind === 'missile') {
          var c = { x: (A.x + B.x) / 2 + (e.seed - 0.5) * 110, y: (A.y + B.y) / 2 - 50 - e.seed * 60 };
          var head = bez(A, c, B, p);
          g.strokeStyle = 'rgba(200,200,210,0.35)'; g.lineWidth = 2.4; g.beginPath();   // smoke
          for (var k = 0; k <= 10; k++) { var q = bez(A, c, B, Math.max(0, p - 0.35 + k * 0.035)); if (k) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
          g.stroke();
          g.strokeStyle = col; g.lineWidth = 1.2; g.globalAlpha = 0.8; g.stroke();
          g.globalAlpha = 1; hitFlash(head, col, 0.9, 4);
          g.fillStyle = '#fff2e0'; g.beginPath(); g.arc(head.x, head.y, 1.6, 0, Math.PI * 2); g.fill();
          if (p > 0.92 && e.s.hit) hitFlash(B, col, (1 - p) * 12, 12);
        } else if (e.s.kind === 'drone') {
          var orb = wall / 160 + e.seed * 6, rad = 10 + e.seed * 8, d = { x: B.x + Math.cos(orb) * rad, y: B.y + Math.sin(orb) * rad * 0.5 };
          g.fillStyle = col; g.globalAlpha = 0.9; g.beginPath(); g.arc(d.x, d.y, 1.8, 0, Math.PI * 2); g.fill();
          if (Math.floor(p * 6) % 2 === 0) { g.strokeStyle = col; g.globalAlpha = 0.6; g.lineWidth = 1; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(B.x, B.y); g.stroke(); }
        } else if (e.s.kind === 'bomb') {
          var R = A.k * shipSize * (2 + p * 10);
          g.strokeStyle = col; g.globalAlpha = (1 - p) * 0.8; g.lineWidth = 2; g.beginPath(); g.arc(A.x, A.y, R, 0, Math.PI * 2); g.stroke();
          g.globalAlpha = (1 - p) * 0.15; g.fillStyle = col; g.fill();
        } else {   // projectile and hybrid turrets: fast tracers
          for (var m2 = 0; m2 < 3; m2++) {
            var pp = Math.min(1, p * 1.5 - m2 * 0.16);
            if (pp <= 0) continue;
            var hx = A.x + (B.x - A.x) * pp, hy = A.y + (B.y - A.y) * pp, tx = A.x + (B.x - A.x) * Math.max(0, pp - 0.1), ty = A.y + (B.y - A.y) * Math.max(0, pp - 0.1);
            g.strokeStyle = col; g.globalAlpha = 0.9; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx, hy); g.stroke();
          }
          if (p > 0.66 && e.s.hit) hitFlash(B, col, (1 - p) * 3, 6);
        }
        g.globalAlpha = 1;
        return true;
      });
      g.restore();
    }
    function hitFlash(B, col, al, r) {
      g.globalAlpha = Math.max(0, Math.min(1, al));
      var gr = g.createRadialGradient(B.x, B.y, 0, B.x, B.y, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(B.x, B.y, r, 0, Math.PI * 2); g.fill();
    }
    function drawBooms(wall) {
      g.save(); g.globalCompositeOperation = 'lighter';
      booms = booms.filter(function (b) {
        var age = wall - b.born, life = b.big ? 1900 : 800;
        if (age > life) return false;
        var q = proj(b.p);
        if (!q) return true;
        var p = age / life, base = Math.max(7, q.k * shipSize * (b.big ? 6 * ((SCALES[b.h] || 1) + 0.4) : 2.5));
        // A short hot core, then moving pockets of plasma. Bound glare even in tracking view.
        base = Math.min(base, Math.min(W, H) * .19);
        if (age < 240) {
          hitFlash(q, '#ffd995', .86 * (1 - age / 240), base * (.52 + age / 320));
          g.globalAlpha = 1;
        }
        if (b.big && p < .8 && booms.length <= 16) {
          for (var j = 0; j < 9; j++) {
            var angle = j * 2.4 + (b.s || 0), fade = p * 1.25, reach = base * Math.sqrt(fade) * (.5 + .24 * (j % 4));
            hitFlash({ x:q.x + reach * Math.cos(angle), y:q.y + reach * Math.sin(angle) * .74 },
              j % 3 ? '#ff7b30' : '#ffe5a0', .61 * (1 - fade), base * (.12 + .27 * fade));
          }
          g.globalAlpha = 1;
        }
        var gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, base * (0.4 + p));
        gr.addColorStop(0, 'rgba(255,255,240,' + (1 - p) + ')'); gr.addColorStop(0.35, 'rgba(255,170,80,' + (0.8 * (1 - p)) + ')'); gr.addColorStop(1, 'rgba(255,80,40,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, base * (0.4 + p), 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,200,140,' + (0.75 * (1 - p)) + ')'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(q.x, q.y, base * 2.6 * p, base * 2.6 * p * Math.max(0.3, Math.sin(cam.pitch)), 0, 0, Math.PI * 2); g.stroke();
        return true;
      });
      sparks = sparks.filter(function (s) {
        var age = wall - s.born;
        if (age > s.life) return false;
        var p1 = proj(add(s.p, mul(s.d, s.v * age))), p0 = proj(add(s.p, mul(s.d, s.v * Math.max(0, age - 90))));
        if (!p1 || !p0) return true;
        g.strokeStyle = 'rgba(255,' + (190 + (s.life - age) / s.life * 60 | 0) + ',140,' + (1 - age / s.life) + ')'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
        return true;
      });
      pods = pods.filter(function (o2) {   // the capsule ejects, then warps off
        var age = wall - o2.born;
        if (age > 2200) return false;
        var dd = age < 1300 ? age * span * 0.00005 : 1300 * span * 0.00005 + Math.pow((age - 1300) / 900, 3) * sc.R * 2;
        var q = proj(add(o2.p, mul(o2.d, dd)));
        if (!q) return true;
        hitFlash(q, '#bfe6ff', age < 1300 ? 0.8 : 1 - (age - 1300) / 900, 4);
        return true;
      });
      g.restore(); g.globalAlpha = 1;
    }
    function drawLabels(wall) {
      g.save(); g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'left';
      labels = labels.filter(function (l) {
        var age = wall - l.born;
        if (age > 6500) return false;
        var q = proj(l.p);
        if (!q) return true;
        g.globalAlpha = age < 300 ? age / 300 : age > 5700 ? (6500 - age) / 800 : 1;
        g.strokeStyle = l.s === 1 ? COL.s1 : COL.s0; g.lineWidth = 1;
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + 18, q.y - 22); g.stroke();
        tag(q.x + 22, q.y - 24, l.text, l.s === 1 ? COL.s1 : COL.s0, l.m);
        return true;
      });
      g.restore();
    }
    // the close-up: lock brackets on the ship about to die, dashed lines to who is shooting it, a range ring
    function drawFocus(k, wall) {
      var x = k.actor;
      if (!x || !x._w || !alive(x)) return;
      var q = proj(x._w);
      if (!q) return;
      var shooters = (k.by || []).map(function (c) {
        for (var i = 0; i < sc.actors.length; i++) { var y = sc.actors[i]; if (y.c === c && y !== x && y._w && alive(y)) return y; }
        return null;
      }).filter(Boolean).slice(0, 8);
      g.save();
      if (shooters.length) {
        var ds = shooters.map(function (y) { return len(sub(y._w, x._w)); }).sort(function (u, v) { return u - v; }), rr = ds[Math.floor(ds.length / 2)];
        g.globalCompositeOperation = 'lighter';
        ringAt(x._w, rr, 0.12, 7);
        var front = ringAt(x._w, rr, 0.75, 1.3);
        g.globalCompositeOperation = 'source-over';
        if (front) { g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(' + COL.grid + ',1)'; g.fillText(fmtKm(rr) + ' km', front.x, front.y + 15); }
        g.setLineDash([4, 6]); g.lineWidth = 1;
        shooters.forEach(function (y) {
          var p = proj(y._w);
          if (!p) return;
          g.strokeStyle = 'rgba(' + SIDE_RGB[y.side === 1 ? 1 : 0].join(',') + ',0.45)';
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
        });
        g.setLineDash([]);
      }
      var lock = Math.min(1, (wall - focusSince) / 600), b = Math.max(14, q.k * hullSize(x) * 2.4) * (1.8 - 0.8 * lock), c = b * 0.4;
      g.strokeStyle = COL.lock; g.lineWidth = 2; g.globalAlpha = 0.5 + 0.5 * lock;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) {
        g.beginPath(); g.moveTo(q.x + s[0] * b, q.y + s[1] * (b - c)); g.lineTo(q.x + s[0] * b, q.y + s[1] * b); g.lineTo(q.x + s[0] * (b - c), q.y + s[1] * b); g.stroke();
      });
      g.globalAlpha = 1; g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'left';
      tag(q.x + b + 8, q.y - b + 4, a.t('r3.lock') + ' · ' + a.ship(x.ship) + ' · ' + (a.name(x.c) || '?'), COL.lock, metaCol(x.ship));
      g.restore();
    }
    function director(dt, wall) {
      var k = findFocus();
      if (k !== focus) { focus = k; focusSince = wall; }
      if (track && track._w) { cam.c = track._w.slice(); return; }
      if (!cam.auto) return;
      var gc, gd, gp, yr;
      if (k && k.actor && k.actor._w) {
        gc = k.actor._w; gd = Math.max(span * 0.22, hullSize(k.actor) * 18); gp = 0.28; yr = 0;
      } else {
        var on = sc.actors.filter(function (x) { return x._w && alive(x); }), sum = [0, 0, 0];
        on.forEach(function (x) { sum = add(sum, x._w); });
        gc = on.length ? mul(sum, 1 / on.length) : mid;
        var rad = on.reduce(function (m, x) { return Math.max(m, len(sub(x._w, gc))); }, span * 0.3);
        gd = Math.max(span * 0.9, Math.min(span * 2.4, rad * 2.6)); gp = 0.5; yr = 0;
      }
      var e1 = 1 - Math.exp(-dt / 700), e2 = 1 - Math.exp(-dt / 1100);
      cam.c = lerp(cam.c, gc, e1);
      cam.dist += (gd - cam.dist) * e2;
      cam.pitch += (gp - cam.pitch) * e2;
      cam.yaw += dt * yr;
    }
    // the top view: straight down on the ships still flying, framed to fit them
    function topView(dt) {
      var on = sc.actors.filter(function (x) { return x._w && alive(x); }), sum = [0, 0, 0];
      on.forEach(function (x) { sum = add(sum, x._w); });
      var gc = on.length ? mul(sum, 1 / on.length) : mid;
      var rad = on.reduce(function (m, x) { return Math.max(m, len(sub(x._w, gc))); }, span * 0.3);
      var e = 1 - Math.exp(-dt / 450);
      cam.c = lerp(cam.c, gc, e);
      cam.pitch += (TOP - cam.pitch) * e;
      if (!cam.zoomed) cam.dist += (Math.max(span * 0.8, rad * 2.8) - cam.dist) * e;
    }
    function wake() {
      if (!closed && !raf && !doc.hidden) raf = win.requestAnimationFrame(frame);
    }
    function visibility() {
      last = 0;
      if (doc.hidden) { if (raf) win.cancelAnimationFrame(raf); raf = 0; }
      else wake();
    }
    function frame(wall) {
      raf = 0;
      if (closed || doc.hidden) return;
      var dt = last ? Math.min(100, wall - last) : 0;
      if (playing && dt > 0 && dt < (sc.actors.length > 90 ? 30 : 15)) { wake(); return; }
      last = wall;
      step(dt, wall);
      sc.actors.forEach(function (x) { x._w = posAt(sc, x, now); });
      director(dt, wall);
      if (cam.top) topView(dt);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!sky) {
        sky = g.createRadialGradient(W*.27,H*.19,0,W*.28,H*.2,Math.max(W,H)*.88);
        sky.addColorStop(0,'#1e354b'); sky.addColorStop(.36,'#0e1b2a'); sky.addColorStop(.76,'#080e19'); sky.addColorStop(1,'#03060c');
      }
      g.fillStyle = sky; g.fillRect(0,0,W,H);
      drawStars();
      drawGrid();
      drawTies(wall);
      var list = [];
      sc.actors.forEach(function (x) { if (x._w) { var q = proj(x._w); if (q) list.push({ x: x, q: q }); } });
      renderBudget = 700000;
      list = list.filter(function (item) {
        var p=item.q, d=p.k*hullSize(item.x)*4+20;
        return p.x>=-d && p.y>=-d && p.x<=W+d && p.y<=H+d;
      });
      list.sort(function (u, v) { return v.q.z - u.q.z; });
      var near = list.length > 48 ? list.slice(-48) : list;
      for (var i=0; i<list.length-near.length; i++) {
        var pt=list[i], l=pt.x;
        if (track===l || (focus && focus.actor===l)) drawShip(l,pt.q,wall);
        else {
          g.fillStyle = !alive(l) ? '#59616a' : l.side === 1 ? COL.s1 : COL.s0;
          g.fillRect(pt.q.x-1.5,pt.q.y-1.5,3,3);
        }
      }
      list=near;
      list.forEach(function (o2) { drawShip(o2.x, o2.q, wall); });
      drawFx(wall);
      drawBooms(wall);
      if (focus) drawFocus(focus, wall);
      drawLabels(wall);
      if (cardUntil && wall > cardUntil) { card.hidden = true; cardUntil = 0; }
      seek.value = String(Math.round((now - T0) / gameLen * 1000));
      clockEl.textContent = a.clock(now) + (fast && playing ? ' »' : '');
      if (playing) wake(); else last = 0;
    }
    function label() { playBtn.textContent = a.t(playing ? 'rp.pause' : now >= T1 ? 'r3.again' : 'r3.play'); showResume(); }
    function camLabel() { camBtn.setAttribute('aria-pressed', cam.auto ? 'true' : 'false'); topBtn.setAttribute('aria-pressed', cam.top ? 'true' : 'false'); showResume(); }
    // after a drag, a zoom or a pause the scene keeps still: one press plays on with the camera following again
    function showResume() { resumeBtn.hidden = playing && (cam.auto || cam.top); }
    function resume() {
      last = 0;
      if (now >= T1) reset(T0);
      track = null; cam.auto = true; cam.top = false; cam.zoomed = false; cam.touched = 0;
      playing = true; label(); camLabel();
    }
    function hand() { cam.auto = false; wake(); cam.touched = performance.now(); camLabel(); }   // the viewer took the camera: it stays theirs
    function close() {
      closed = true;
      if (raf) win.cancelAnimationFrame(raf);
      doc.removeEventListener('visibilitychange', visibility);
      tiles = {}; images = {};
      win.removeEventListener('resize', size);
      doc.removeEventListener('keydown', key, true);
      box.remove();
      if (back && back.focus) back.focus();
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === ' ' && e.target === doc.body) { e.preventDefault(); toggle(); }
    }
    function toggle() {
      if (now >= T1) { track = null; reset(T0); }
      playing = !playing; last = 0; label(); wake();
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]');
      if (!b) return;
      wake();
      if (b.dataset.k === 'hulls') {
        classic = !classic; b.setAttribute('aria-pressed', String(classic));
        images = {};
        var batch = images;
        if (classic) loadSheets(sc.actors.map(function (x) { return x.ship; }), wake, batch,
          function () { return !closed && classic && images === batch; });
      } else if (b.dataset.k === 'close') close();
      else if (b.dataset.k === 'play') toggle();
      else if (b.dataset.k === 'resume') resume();
      else if (b.dataset.k === 'again') { track = null; reset(T0); playing = true; last = 0; label(); }
      else if (b.dataset.k === 'cam') { track = null; cam.auto = !cam.auto; cam.top = false; cam.touched = 0; camLabel(); }
      else if (b.dataset.k === 'top') { cam.top = !cam.top; cam.auto = false; track = null; cam.zoomed = false; if (!cam.top) cam.pitch = 0.55; camLabel(); }
    });
    seek.addEventListener('input', function () { wake(); reset(T0 + +seek.value / 1000 * gameLen); });
    speedSel.addEventListener('change', function () { speed = +speedSel.value || 1; });
    // drag to turn, wheel to zoom: the viewer takes the camera for a while
    var drag = null;
    cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, moved: 0 }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) {
      if (drag) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y, moved = drag.moved + Math.abs(dx) + Math.abs(dy);
        if (moved > 3) {
          hand();
          cam.yaw += dx * 0.006;
          if (Math.abs(dy) > 0) { cam.top = false; camLabel(); cam.pitch = Math.max(0.05, Math.min(TOP, cam.pitch + dy * 0.005)); }
        }
        drag = { x: e.clientX, y: e.clientY, moved: moved }; tip.hidden = true;
        return;
      }
      hover(e);
    });
    cv.addEventListener('pointerup', function () { drag = null; });
    cv.addEventListener('pointerleave', function () { drag = null; tip.hidden = true; });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      cam.dist = Math.max(track ? hullSize(track) * 6 : span * 0.15, Math.min(span * 8, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
      cam.zoomed = true; hand();
    }, { passive: false });
    function hover(e) {
      var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, best = null, bd = 196;
      sc.actors.forEach(function (x) {
        var q = x._w && proj(x._w);
        if (!q) return;
        var d = (q.x - mx) * (q.x - mx) + (q.y - my) * (q.y - my);
        if (d < bd) { bd = d; best = x; }
      });
      if (!best) { tip.hidden = true; return; }
      var ship = best.ship ? a.ship(best.ship) : best.shipName || '?';
      tip.textContent = (a.name(best.c) || '?') + ' · ' + ship + (best.dies ? ' · ' + a.t('r3.diedAt', a.clock(best.dies)) : '');
      tip.style.left = Math.min(W - 260, mx + 14) + 'px'; tip.style.top = (my + 14) + 'px';
      tip.hidden = false;
    }
    cv.addEventListener('dblclick', function (e) {
      var rect = cv.getBoundingClientRect(), best = null, radius = 24;
      sc.actors.forEach(function (x) {
        var q = x._w && proj(x._w);
        if (!q) return;
        var d = Math.hypot(q.x - (e.clientX - rect.left), q.y - (e.clientY - rect.top));
        if (d < radius) { radius = d; best = x; }
      });
      if (!best) return;
      track = best; cam.top = false; cam.c = best._w.slice(); cam.dist = hullSize(best) * 10; hand();
    });
    win.addEventListener('resize', size);
    doc.addEventListener('visibilitychange', visibility);
    doc.addEventListener('keydown', key, true);
    reset(T0); label(); camLabel();
    sayEl.textContent = a.t('r3.start', sc.actors.length, sc.kills.filter(function (k) { return !k.pod; }).length);
    raf = win.requestAnimationFrame(frame);
    playBtn.focus();
    return { close: close };
  }

  return { tacticalHull: tacticalHull, weaponKind: weaponKind, scene: scene, posAt: posAt, hullClass: hullClass, sheetCell: sheetCell, open: open };
});
