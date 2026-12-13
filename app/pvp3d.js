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

  /* input: {start, end, kms: [{id, t, s (side), isk, v: {c, ship, pos: [x, y, z] metres}, a: [{c, ship, fb}]}],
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
        kills.push({ t: k.t, actor: x, at: at, km: at ? len(at) : null, pod: true, id: k.id, c: k.v.c, ship: k.v.ship, isk: k.isk, s: k.s });
        return;
      }
      x = actor({ key: 'k' + k.id, c: k.v.c, side: k.s, ship: k.v.ship, real: !!at, at: at, dies: k.t, km: k.id, isk: k.isk });
      kills.push({ t: k.t, actor: x, at: at, km: at ? len(at) : null, pod: false, id: k.id, c: k.v.c, ship: k.v.ship, isk: k.isk, s: k.s });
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
        if (r > knee) x.p = mul(unit(x.p), knee + Math.sqrt((r - knee) * knee));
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
      (k.a || []).filter(function (a) { return a.c; }).slice(0, 8).forEach(function (a, i) {
        var x = pick(a.c, k.t);
        if (!x || x === v) return;
        for (var j = 0; j < 3; j++) shots.push({ t: k.t - 5500 + j * 1800 + i * 140, from: x, to: v, kind: 'turret', n: 1, hit: true });
      });
    });
    shots.sort(function (a, b) { return a.t - b.t; });
    if (shots.length > 6000) shots = shots.filter(function (_, i) { return i % Math.ceil(shots.length / 6000) === 0; });
    var t0 = Math.min(inp.start || Infinity, kms.length ? kms[0].t : Infinity, shots.length ? shots[0].t : Infinity);
    var t1 = Math.max(inp.end || 0, kms.length ? kms[kms.length - 1].t : 0, shots.length ? shots[shots.length - 1].t : 0);
    if (!isFinite(t0)) t0 = t1 - 60000;
    return { anchor: anchor ? { name: anchor.name, kind: anchor.kind, p: [0, 0, 0] } : null, actors: actors, kills: kills, shots: shots,
      t0: t0 - 3000, t1: t1 + 4000, R: R, staged: staged, cen: cen };
  }

  // ---------------------------------------------------------------- view
  var COL = { bg0: '#03060b', bg1: '#08121c', grid: '47,211,176', s0: '#6ea8dc', s1: '#e0675c', text: '#e4e2de', muted: '#8f9aa3',
    laser: '#ffd34d', turret: '#ffb26b', missile: '#ff7a45', drone: '#7fd6ff', bomb: '#c69bff' };
  var LIFE = { laser: 280, turret: 420, missile: 950, drone: 760, bomb: 650 };
  var RINGS = [1, 2.5, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
  var SHIP = [[1.7, 0, 0], [-1, 0, 1], [-0.55, 0, 0], [-1, 0, -1], [-0.9, 0.55, 0]];   // nose, wing, tail, wing, fin

  /* a: {t, esc, name(c), ship(type id), isk(v), clock(ms), dur(s)}; o: {where, start, secs} */
  function open(doc, a, sc, o) {
    var win = doc.defaultView || root, back = doc.activeElement;
    var still = win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var box = doc.createElement('div');
    box.className = 'r3';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', a.t('r3.title'));
    var speeds = [0.5, 1, 2, 4];
    box.innerHTML = '<canvas class="r3-c"></canvas>' +
      '<div class="r3-head"><span class="r3-kick">COMBAT REPLAY · 3D</span><b class="r3-where">' + a.esc(o.where || '') + '</b>' +
      '<span class="r3-when">' + a.esc(a.clock(o.start) + ' · ' + a.dur(o.secs)) + (sc.anchor ? ' · ' + a.esc(a.t('r3.near', sc.anchor.name)) : '') + '</span></div>' +
      '<div class="r3-side"><div class="r3-score"></div><ul class="r3-feed" aria-live="polite"></ul></div>' +
      '<div class="r3-tip" hidden></div>' +
      '<div class="r3-foot"><p class="r3-say"></p>' +
      '<div class="r3-bar"><button type="button" class="rp-btn" data-k="play"></button>' +
      '<button type="button" class="rp-btn" data-k="again" aria-label="' + a.esc(a.t('r3.again')) + '">↺</button>' +
      '<input type="range" class="r3-seek" min="0" max="1000" value="0" aria-label="' + a.esc(a.t('r3.seek')) + '">' +
      '<span class="r3-clock"></span>' +
      '<select class="r3-speed" aria-label="' + a.esc(a.t('r3.speed')) + '">' + speeds.map(function (s) { return '<option value="' + s + '"' + (s === 1 ? ' selected' : '') + '>' + s + '×</option>'; }).join('') + '</select>' +
      '<button type="button" class="rp-btn" data-k="close">' + a.esc(a.t('rp.close')) + '</button></div>' +
      '<p class="r3-note">' + ['laser', 'turret', 'missile', 'drone', 'bomb'].map(function (k) { return '<i style="background:' + COL[k] + '"></i>' + a.esc(a.t('r3.w.' + k)); }).join(' ') +
      ' · ' + a.esc(a.t(sc.staged ? 'r3.posNote' : 'r3.posAll')) + ' · ' + a.esc(a.t('r3.hint')) + '</p></div>';
    doc.body.appendChild(box);
    var cv = box.querySelector('canvas'), g = cv.getContext('2d'), seek = box.querySelector('.r3-seek'), clockEl = box.querySelector('.r3-clock');
    var sayEl = box.querySelector('.r3-say'), feed = box.querySelector('.r3-feed'), score = box.querySelector('.r3-score'), tip = box.querySelector('.r3-tip');
    var playBtn = box.querySelector('[data-k="play"]'), speedSel = box.querySelector('.r3-speed');
    var W = 0, H = 0, dpr = 1;
    function size() {
      dpr = Math.min(2, win.devicePixelRatio || 1);
      W = box.clientWidth; H = box.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    size();
    // the camera circles the middle of the fight
    var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    sc.actors.forEach(function (x) { for (var i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], x.p[i]); hi[i] = Math.max(hi[i], x.p[i]); } });
    if (!sc.actors.length) { lo = [-10, -10, -10]; hi = [10, 10, 10]; }
    var center = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2 * 0.5, (lo[2] + hi[2]) / 2];
    var span = Math.max(10, len(sub(hi, lo)) * 0.62);
    var cam = { yaw: -0.6, pitch: 0.42, dist: span * 2.3, touched: 0 };
    var shipSize = span * 0.016;
    // facing: every ship points at the other side
    sc.actors.forEach(function (x) {
      var f = unit(sub(sc.cen[x.side === 1 ? 0 : 1], x.p));
      x.f = [f[0], f[1] * 0.3, f[2]];
      x.f = unit(x.f);
      x.r = [x.f[2], 0, -x.f[0]];
    });
    var stars = [];
    for (var i = 0; i < 360; i++) {
      var u = hash(i + 1) * 2 - 1, th = hash(i * 3 + 7) * Math.PI * 2, rr = Math.sqrt(1 - u * u);
      stars.push({ d: [rr * Math.cos(th), u, rr * Math.sin(th)], b: 0.25 + hash(i * 5 + 3) * 0.75, s: hash(i * 11 + 1) < 0.08 ? 1.6 : 0.9 });
    }
    function rot(p) {   // world -> camera (no perspective)
      var x = p[0], y = p[1], z = p[2];
      var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      var x1 = x * cy - z * sy, z1 = x * sy + z * cy;
      var y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      return [x1, y2, z2];
    }
    function proj(p) {
      var c = rot(sub(p, center)), z = c[2] + cam.dist;
      if (z < cam.dist * 0.05) return null;
      var f = Math.min(W, H) * 0.95;
      return { x: W / 2 + c[0] * f / z, y: H * 0.47 - c[1] * f / z, k: f / z, z: z };
    }
    // time: the whole fight plays in 20 to 90 seconds at 1×
    var T0 = sc.t0, T1 = sc.t1, gameLen = Math.max(1, T1 - T0), playLen = Math.max(20000, Math.min(90000, gameLen / 8));
    var now = T0, speed = 1, playing = !still, raf = 0, last = 0, nextShot = 0, nextKill = 0, fx = [], booms = [], labels = [], lost = [0, 0], iskLost = [0, 0];
    function reset(t) {
      now = t; fx = []; booms = []; labels = [];
      nextShot = 0; while (nextShot < sc.shots.length && sc.shots[nextShot].t < t) nextShot++;
      nextKill = 0; lost = [0, 0]; iskLost = [0, 0];
      feed.innerHTML = '';
      while (nextKill < sc.kills.length && sc.kills[nextKill].t < t) { count(sc.kills[nextKill]); nextKill++; }
      drawScore();
    }
    function count(k) { var s = k.s === 1 ? 1 : 0; if (!k.pod) lost[s]++; iskLost[s] += k.isk || 0; }
    function drawScore() {
      score.innerHTML = '<span class="s0">' + a.esc(a.t('r3.lost', lost[0], a.isk(iskLost[0]))) + '</span><span class="s1">' + a.esc(a.t('r3.lost', lost[1], a.isk(iskLost[1]))) + '</span>';
    }
    function killText(k) {
      var who = a.name(k.c) || '?', ship = a.ship(k.ship);
      return k.km != null && sc.anchor ? a.t('r3.kill', who, ship, sc.anchor.name, fmtKm(k.km)) : a.t('r3.killNo', who, ship);
    }
    function fmtKm(v) { return v >= 100 ? Math.round(v).toLocaleString() : v >= 10 ? v.toFixed(0) : v.toFixed(1); }
    function onKill(k) {
      count(k); drawScore();
      booms.push({ p: k.p, born: performance.now(), big: !k.pod, s: k.s });
      if (k.pod) return;
      var text = killText(k);
      labels.push({ p: k.p, text: (a.name(k.c) || '?') + ' · ' + a.ship(k.ship) + (k.km != null && sc.anchor ? ' · ' + fmtKm(k.km) + ' km' : ''), born: performance.now(), s: k.s });
      sayEl.textContent = a.clock(k.t) + ' · ' + text + (k.isk ? ' · ' + a.isk(k.isk) : '');
      var li = doc.createElement('li');
      li.className = k.s === 1 ? 's1' : 's0';
      li.textContent = a.clock(k.t) + ' ' + (a.name(k.c) || '?') + ' · ' + a.ship(k.ship);
      feed.insertBefore(li, feed.firstChild);
      while (feed.children.length > 8) feed.removeChild(feed.lastChild);
    }
    function spawn(s, t) {
      if (fx.length > 400) return;
      var n = Math.min(3, s.n);
      for (var j = 0; j < n; j++) fx.push({ s: s, born: t + j * 70, seed: hash(s.t + j + s.from.key.length) });
    }
    function step(dt) {
      if (!playing) return;
      var to = Math.min(T1, now + dt * speed * gameLen / playLen), wall = performance.now(), born = 0;
      while (nextShot < sc.shots.length && sc.shots[nextShot].t <= to) {
        var s = sc.shots[nextShot++];
        if (born++ < 60) spawn(s, wall);
      }
      while (nextKill < sc.kills.length && sc.kills[nextKill].t <= to) onKill(sc.kills[nextKill++]);
      now = to;
      if (now >= T1) { playing = false; label(); }
    }
    function alive(x) { return !x.dies || x.dies > now; }
    function shipAt(x) { return x.p; }
    // ---- drawing ----
    function ring(r, alpha) {
      var pts = [], n = 96;
      for (var k = 0; k <= n; k++) { var th = k / n * Math.PI * 2, q = proj([Math.cos(th) * r, 0, Math.sin(th) * r]); if (q) pts.push(q); }
      if (pts.length < 2) return null;
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
      for (var j = 1; j < pts.length; j++) g.lineTo(pts[j].x, pts[j].y);
      g.strokeStyle = 'rgba(' + COL.grid + ',' + alpha + ')'; g.stroke();
      var front = pts.reduce(function (b, q) { return !b || q.y > b.y ? q : b; }, null);
      return front;
    }
    function drawGrid() {
      var shown = RINGS.filter(function (r) { return r <= sc.R * 1.15 && r >= sc.R * 0.08; }).slice(-4);
      if (!shown.length) shown = [sc.R];
      g.save(); g.lineWidth = 1;
      g.setLineDash([2, 6]); ring(sc.R * 1.25, 0.12);
      shown.forEach(function (r, i) {
        g.setLineDash(i === shown.length - 1 ? [] : [6, 5]);
        g.lineWidth = i === shown.length - 1 ? 1.6 : 1;
        var f = ring(r, i === shown.length - 1 ? 0.55 : 0.3);
        if (f) {
          g.setLineDash([]); g.fillStyle = 'rgba(' + COL.grid + ',0.8)'; g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center';
          g.fillText(r.toLocaleString() + ' km', f.x, f.y + 14);
        }
      });
      g.setLineDash([]);
      // the anchor: a gate, station or planet at the middle of the rings
      var c = proj([0, 0, 0]);
      if (c) {
        var glow = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, 26);
        glow.addColorStop(0, 'rgba(' + COL.grid + ',0.55)'); glow.addColorStop(1, 'rgba(' + COL.grid + ',0)');
        g.fillStyle = glow; g.beginPath(); g.arc(c.x, c.y, 26, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(' + COL.grid + ',0.95)'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(c.x, c.y, 9, 9 * Math.max(0.25, Math.sin(cam.pitch)), 0, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(c.x, c.y - 14); g.lineTo(c.x, c.y + 4); g.stroke();
        if (sc.anchor) {
          g.fillStyle = COL.text; g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'left';
          tag(c.x + 14, c.y - 18, sc.anchor.name, 'rgba(' + COL.grid + ',0.9)');
        }
      }
      g.restore();
    }
    function tag(x, y, text, line) {
      var w = g.measureText(text).width + 12;
      g.fillStyle = 'rgba(5,10,16,0.78)'; g.fillRect(x - 6, y - 13, w, 19);
      g.strokeStyle = line; g.lineWidth = 1; g.strokeRect(x - 6 + 0.5, y - 13 + 0.5, w - 1, 18);
      g.fillStyle = COL.text; g.fillText(text, x, y);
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
    function drawShip(x, q) {
      var dead = !alive(x), col = x.side === 1 ? COL.s1 : COL.s0, sz = shipSize * (x.isk > 2e9 ? 2.2 : x.isk > 3e8 ? 1.5 : 1);
      var up = [0, 1, 0], pts = SHIP.map(function (v) { return proj(add(x.p, add(add(mul(x.f, v[0] * sz), mul(up, v[1] * sz)), mul(x.r, v[2] * sz)))); });
      if (pts.some(function (p) { return !p; })) return;
      g.globalAlpha = dead ? 0.55 : x.real ? 1 : 0.85;
      // hull: two wings, then the fin
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y); g.lineTo(pts[2].x, pts[2].y); g.lineTo(pts[3].x, pts[3].y); g.closePath();
      g.fillStyle = dead ? '#3a3d42' : col; g.fill();
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[4].x, pts[4].y); g.lineTo(pts[2].x, pts[2].y); g.closePath();
      g.fillStyle = dead ? '#55595f' : '#eef3f7'; g.globalAlpha *= 0.75; g.fill();
      g.globalAlpha = 1;
      if (dead) {
        g.strokeStyle = '#e0675c'; g.lineWidth = 1.5; var r = Math.max(3, q.k * sz * 0.9);
        g.beginPath(); g.moveTo(q.x - r, q.y - r); g.lineTo(q.x + r, q.y + r); g.moveTo(q.x + r, q.y - r); g.lineTo(q.x - r, q.y + r); g.stroke();
        return;
      }
      var tail = proj(add(x.p, mul(x.f, -1.1 * sz)));   // engine glow
      if (tail) {
        var gr = g.createRadialGradient(tail.x, tail.y, 0, tail.x, tail.y, Math.max(3, q.k * sz * 0.9));
        gr.addColorStop(0, 'rgba(150,220,255,0.9)'); gr.addColorStop(1, 'rgba(150,220,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(tail.x, tail.y, Math.max(3, q.k * sz * 0.9), 0, Math.PI * 2); g.fill();
      }
      if (!x.real) { g.strokeStyle = 'rgba(255,255,255,0.18)'; g.setLineDash([2, 3]); g.beginPath(); g.arc(q.x, q.y, Math.max(5, q.k * sz * 1.6), 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
    }
    function bez(p0, p1, p2, t) { var u = 1 - t; return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y }; }
    function drawFx(wall) {
      g.save(); g.globalCompositeOperation = 'lighter';
      fx = fx.filter(function (e) {
        var life = LIFE[e.s.kind], age = wall - e.born;
        if (age < 0) return true;
        if (age > life) return false;
        var A = proj(shipAt(e.s.from)), B = proj(shipAt(e.s.to));
        if (!A || !B) return true;
        var p = age / life, col = COL[e.s.kind];
        var jit = (e.seed - 0.5) * 10;
        B = { x: B.x + jit, y: B.y + (e.seed * 7 - 3.5) };
        if (e.s.kind === 'laser') {
          var al = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
          g.strokeStyle = col; g.globalAlpha = al * 0.35; g.lineWidth = 5; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke();
          g.globalAlpha = al; g.lineWidth = 1.4; g.strokeStyle = '#fff6cf'; g.stroke();
          if (e.s.hit) hitFlash(B, col, al * 0.8, 5);
        } else if (e.s.kind === 'missile') {
          var c = { x: (A.x + B.x) / 2 + (e.seed - 0.5) * 80, y: (A.y + B.y) / 2 - 40 - e.seed * 50 };
          var head = bez(A, c, B, p);
          g.strokeStyle = col; g.lineWidth = 1.6; g.globalAlpha = 0.65; g.beginPath();
          for (var k = 0; k <= 8; k++) { var q = bez(A, c, B, Math.max(0, p - 0.25 + k * 0.03125)); if (k) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
          g.stroke();
          g.globalAlpha = 1; g.fillStyle = '#fff2e0'; g.beginPath(); g.arc(head.x, head.y, 2, 0, Math.PI * 2); g.fill();
          if (p > 0.9 && e.s.hit) hitFlash(B, col, (1 - p) * 10, 9);
        } else if (e.s.kind === 'drone') {
          var orb = wall / 160 + e.seed * 6, rad = 10 + e.seed * 8, d = { x: B.x + Math.cos(orb) * rad, y: B.y + Math.sin(orb) * rad * 0.5 };
          g.fillStyle = col; g.globalAlpha = 0.9; g.beginPath(); g.arc(d.x, d.y, 1.8, 0, Math.PI * 2); g.fill();
          if (Math.floor(p * 6) % 2 === 0) { g.strokeStyle = col; g.globalAlpha = 0.6; g.lineWidth = 1; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(B.x, B.y); g.stroke(); }
        } else if (e.s.kind === 'bomb') {
          var R = A.k * shipSize * (2 + p * 10);
          g.strokeStyle = col; g.globalAlpha = (1 - p) * 0.8; g.lineWidth = 2; g.beginPath(); g.arc(A.x, A.y, R, 0, Math.PI * 2); g.stroke();
          g.globalAlpha = (1 - p) * 0.15; g.fillStyle = col; g.fill();
        } else {   // projectile and hybrid turrets: two fast tracers
          for (var m2 = 0; m2 < 2; m2++) {
            var pp = Math.min(1, p * 1.4 - m2 * 0.18);
            if (pp <= 0) continue;
            var hx = A.x + (B.x - A.x) * pp, hy = A.y + (B.y - A.y) * pp, tx = A.x + (B.x - A.x) * Math.max(0, pp - 0.12), ty = A.y + (B.y - A.y) * Math.max(0, pp - 0.12);
            g.strokeStyle = col; g.globalAlpha = 0.9; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx, hy); g.stroke();
          }
          if (p > 0.7 && e.s.hit) hitFlash(B, col, (1 - p) * 3, 5);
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
        var age = wall - b.born, life = b.big ? 1400 : 700;
        if (age > life || !b.p) return false;
        var q = proj(b.p);
        if (!q) return true;
        var p = age / life, base = Math.max(6, q.k * shipSize * (b.big ? 7 : 3));
        var gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, base * (0.4 + p));
        gr.addColorStop(0, 'rgba(255,255,240,' + (1 - p) + ')'); gr.addColorStop(0.35, 'rgba(255,170,80,' + (0.8 * (1 - p)) + ')'); gr.addColorStop(1, 'rgba(255,80,40,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, base * (0.4 + p), 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,190,120,' + (0.7 * (1 - p)) + ')'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(q.x, q.y, base * 2.2 * p, base * 2.2 * p * Math.max(0.3, Math.sin(cam.pitch)), 0, 0, Math.PI * 2); g.stroke();
        return true;
      });
      g.restore();
    }
    function drawLabels(wall) {
      g.save(); g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'left';
      labels = labels.filter(function (l) {
        var age = wall - l.born;
        if (age > 5000) return false;
        var q = proj(l.p);
        if (!q) return true;
        g.globalAlpha = age < 300 ? age / 300 : age > 4200 ? (5000 - age) / 800 : 1;
        g.strokeStyle = l.s === 1 ? COL.s1 : COL.s0; g.lineWidth = 1;
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + 18, q.y - 22); g.stroke();
        tag(q.x + 22, q.y - 24, l.text, l.s === 1 ? COL.s1 : COL.s0);
        return true;
      });
      g.restore();
    }
    function frame(wall) {
      var dt = last ? Math.min(100, wall - last) : 0;
      last = wall;
      step(dt);
      if (!still && wall - cam.touched > 4000) cam.yaw += dt * 0.00006;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var bg = g.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
      bg.addColorStop(0, COL.bg1); bg.addColorStop(1, COL.bg0);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      drawStars();
      drawGrid();
      var list = sc.actors.map(function (x) { return { x: x, q: proj(x.p) }; }).filter(function (o2) { return o2.q; }).sort(function (u, v) { return v.q.z - u.q.z; });
      list.forEach(function (o2) { drawShip(o2.x, o2.q); });
      drawFx(wall);
      drawBooms(wall);
      drawLabels(wall);
      seek.value = String(Math.round((now - T0) / gameLen * 1000));
      clockEl.textContent = a.clock(now);
      raf = win.requestAnimationFrame(frame);
    }
    function label() { playBtn.textContent = a.t(playing ? 'rp.pause' : now >= T1 ? 'r3.again' : 'r3.play'); }
    function close() {
      if (raf) win.cancelAnimationFrame(raf);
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
      if (now >= T1) reset(T0);
      playing = !playing; label();
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]');
      if (!b) return;
      if (b.dataset.k === 'close') close();
      else if (b.dataset.k === 'play') toggle();
      else if (b.dataset.k === 'again') { reset(T0); playing = true; label(); }
    });
    seek.addEventListener('input', function () { reset(T0 + +seek.value / 1000 * gameLen); });
    speedSel.addEventListener('change', function () { speed = +speedSel.value || 1; });
    // drag to turn, wheel or pinch to zoom
    var drag = null;
    cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; cam.touched = performance.now(); cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) {
      if (drag) {
        cam.yaw += (e.clientX - drag.x) * 0.006;
        cam.pitch = Math.max(0.05, Math.min(1.45, cam.pitch + (e.clientY - drag.y) * 0.005));
        drag = { x: e.clientX, y: e.clientY }; cam.touched = performance.now(); tip.hidden = true;
        return;
      }
      hover(e);
    });
    cv.addEventListener('pointerup', function () { drag = null; });
    cv.addEventListener('pointerleave', function () { drag = null; tip.hidden = true; });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      cam.dist = Math.max(span * 0.5, Math.min(span * 8, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
      cam.touched = performance.now();
    }, { passive: false });
    function hover(e) {
      var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, best = null, bd = 196;
      sc.actors.forEach(function (x) {
        var q = proj(x.p);
        if (!q) return;
        var d = (q.x - mx) * (q.x - mx) + (q.y - my) * (q.y - my);
        if (d < bd) { bd = d; best = x; }
      });
      if (!best) { tip.hidden = true; return; }
      var ship = best.ship ? a.ship(best.ship) : best.shipName || '?';
      var where = best.real ? (sc.anchor ? a.t('r3.atKm', sc.anchor.name, fmtKm(len(best.at))) : a.t('r3.real')) : a.t('r3.staged');
      tip.textContent = (a.name(best.c) || '?') + ' · ' + ship + (best.dies ? ' · ' + a.t('r3.diedAt', a.clock(best.dies)) : '') + ' · ' + where;
      tip.style.left = Math.min(W - 260, mx + 14) + 'px'; tip.style.top = (my + 14) + 'px';
      tip.hidden = false;
    }
    win.addEventListener('resize', size);
    doc.addEventListener('keydown', key, true);
    reset(T0); label();
    sayEl.textContent = a.t('r3.start', sc.actors.length, sc.kills.filter(function (k) { return !k.pod; }).length);
    raf = win.requestAnimationFrame(frame);
    playBtn.focus();
    return { close: close };
  }

  return { weaponKind: weaponKind, scene: scene, open: open };
});
