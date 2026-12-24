/* Drawing on the map and shared rooms.
   Shapes are stored in map units so they follow pan and zoom; lines and arrows snap to systems; solo drawings
   stay in localStorage (wcmap:draw). Rooms run over a public MQTT relay. Each message is AES-GCM encrypted with a key
   derived from the room code (PBKDF2) and the topic is a second, separate PBKDF2 of the code (v2; v1 rooms used a fast hash). The relay keeps nothing; a newcomer gets
   the shapes from someone in the room. map.js calls init(api), forwards pointer events and calls paint(ctx).
   Locked rooms (code L-XXXXX-XXXXX, app/roomlock.js): the code only opens the lobby; what the room says is sealed with a
   random room key that a member hands over after checking the newcomer's EVE login against the owner's allowlist. */
(function () {
  'use strict';
  var api = null;
  var COLORS = ['#ff5a4e', '#ffb02e', '#ffe14d', '#5fca86', '#4fb8d4', '#b48cff', '#f2f4f6'];
  var BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  var CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var MAX_SHAPES = 600, CUR_MS = 100, HELLO_MS = 8000, PEER_TTL = 25000, CUR_TTL = 15000, MAX_PEERS = 64;
  var TOOLS = ['pen', 'line', 'arrow', 'circle', 'rect', 'tri', 'text', 'erase'], BOX = { circle: 1, rect: 1, tri: 1 };
  var ICONS = {
    draw: '<path d="M3 13l1-3 7-7 2 2-7 7-3 1z"/><path d="M9.5 4.5l2 2"/>',
    pen: '<path d="M2.5 11c2-3 3.5-4 4.5-3s-.5 3 .5 3.5S11 9 13.5 5"/>',
    line: '<path d="M3 13L13 3"/><circle cx="3" cy="13" r="1.2"/><circle cx="13" cy="3" r="1.2"/>',
    arrow: '<path d="M3 13L12.5 3.5M7 3h6v6"/>',
    circle: '<circle cx="8" cy="8" r="5"/>',
    rect: '<rect x="2.8" y="4" width="10.4" height="8"/>',
    tri: '<path d="M8 3l5.5 10h-11z"/>',
    text: '<path d="M3.5 4h9M8 4v9"/>',
    erase: '<path d="M6 13h7M3.2 9.8l5.6-5.6 4 4L8 13H6.4z"/>',
    undo: '<path d="M5 6.5h5a3 3 0 010 6H7M5 6.5L7.5 4M5 6.5L7.5 9"/>',
    hide: '<path d="M1.8 8S4 4 8 4s6.2 4 6.2 4S12 12 8 12 1.8 8 1.8 8z"/><circle cx="8" cy="8" r="1.8"/>',
    clear: '<path d="M3.5 5h9M6.5 5V3.5h3V5M5 5l.7 8h4.6L11 5"/>',
    room: '<circle cx="6" cy="6" r="2.2"/><circle cx="11.2" cy="6.8" r="1.7"/><path d="M2.5 13c.5-2.4 1.9-3.6 3.5-3.6S9 10.6 9.5 13M10 10c.4-.5.8-.7 1.2-.7 1.2 0 2.1 1.1 2.4 3"/>'
  };
  var st = { open: false, tool: null, color: COLORS[0], hide: false, local: [], mine: [], drag: null };
  var room = null, textBox = null, pendingCode = '', pendingRelay = '', measure = null;

  function $(id) { return document.getElementById(id); }
  function t() { return api.t.apply(null, arguments); }
  function esc(s) { return api.esc(s); }
  function rnd(n, chars) {
    var a = chars || 'abcdefghijkmnopqrstuvwxyz23456789', r = new Uint8Array(n), s = '';
    crypto.getRandomValues(r);
    for (var i = 0; i < n; i++) s += a[r[i] % a.length];
    return s;
  }
  function shapes() { return room ? room.shapes : st.local; }
  function P(x, y) { return api.toScreen(x, y); }
  function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
  function segDist(a, b, p) {
    var dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, u = l ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l : 0;
    u = Math.max(0, Math.min(1, u));
    return dist({ x: a.x + u * dx, y: a.y + u * dy }, p);
  }
  function r2(v) { return Math.round(v * 100) / 100; }

  // ---------- shapes: checked when they come from storage or from someone else ----------
  function okColor(c) { return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : null; }
  function isNum(v) { return typeof v === 'number' && isFinite(v) && Math.abs(v) < 1e7; }
  function isPt(a) { return Array.isArray(a) && a.length === 2 && isNum(a[0]) && isNum(a[1]); }
  function clean(s) {
    if (!s || typeof s !== 'object' || typeof s.id !== 'string' || s.id.length > 40) return null;
    var c = okColor(s.c);
    if (!c) return null;
    if (s.t === 'pen') return Array.isArray(s.p) && s.p.length && s.p.length <= 4000 && s.p.every(isPt) ? { id: s.id, t: 'pen', c: c, p: s.p } : null;
    if (s.t === 'line' || s.t === 'arrow') return isPt(s.a) && isPt(s.b) ? { id: s.id, t: s.t, c: c, a: s.a, b: s.b } : null;
    if (s.t === 'circle') {
      if (!isPt(s.a) || !isNum(s.r) || s.r < 0) return null;
      var o = { id: s.id, t: 'circle', c: c, a: s.a, r: s.r };
      if (isNum(s.rx) && isNum(s.ry) && s.rx >= 0 && s.ry >= 0) { o.rx = s.rx; o.ry = s.ry; }
      return o;
    }
    if (s.t === 'rect' || s.t === 'tri') return isPt(s.a) && isPt(s.b) ? { id: s.id, t: s.t, c: c, a: s.a, b: s.b } : null;
    if (s.t === 'text') return isPt(s.a) && typeof s.s === 'string' && s.s.trim() ? { id: s.id, t: 'text', c: c, a: s.a, s: s.s.slice(0, 80) } : null;
    return null;
  }
  function saveLocal() { if (!room) api.save('draw', st.local.slice(-MAX_SHAPES)); }
  function addShape(s, remote) {
    var list = shapes();
    for (var n = 0; n < list.length; n++) if (list[n].id === s.id) return;
    list.push(s);
    if (list.length > MAX_SHAPES) list.shift();
    if (!remote) { st.mine.push(s.id); send({ k: 'add', s: s }); saveLocal(); }
    api.redraw();
  }
  function delShape(id, remote) {
    var list = shapes();
    for (var n = 0; n < list.length; n++) {
      if (list[n].id !== id) continue;
      list.splice(n, 1);
      if (!remote) { send({ k: 'del', id: id }); saveLocal(); }
      api.redraw();
      return true;
    }
    return false;
  }
  function clearAll(remote) {
    shapes().length = 0;
    st.mine = [];
    if (!remote) { send({ k: 'clr' }); saveLocal(); }
    api.redraw();
  }
  function undo() { while (st.mine.length) if (delShape(st.mine.pop())) return; }

  // ---------- the stone and the corporation's logo beside a name ----------
  // Only in a locked room, and only where the room owner's own word stands behind the character: there an EVE login was
  // checked. In an open room a name is whatever somebody typed, so nothing is shown; nor for whom another member vouches
  // (that member could sign any name) until the owner has seen the login too (vouch()). The tier itself is never taken from
  // a message: every browser looks it up on the public list. The logo comes with Obsidian and VIP.
  // It is as good as the owner's word: an owner with a changed program could sign false names, as for the whole room.
  function marks() {
    var r = room, A = window.WCSSO, L = r && r.lk, who = [];
    if (!L || !A || !A.tierFor) return;
    if (L.w && !L.by) who.push(L.w.id);
    Object.keys(r.peers).forEach(function (u) { var p = r.peers[u]; if (p.w && !p.by && !p.plain) who.push(p.w.id); });
    var x = A.tierFor(who), of = function (id) {
      var m = x[id];
      return m ? { tier: m.tier, corp: m.tier !== 'Ruby' && m.corp >= 98e6 ? m.corp : 0 } : null;   // a player corporation
    };
    r.mk = L.w && !L.by && !plainMe() ? of(L.w.id) : null;
    Object.keys(r.peers).forEach(function (u) { var p = r.peers[u]; p.mk = p.w && !p.by && !p.plain ? of(p.w.id) : null; });
  }
  function plainMe() { return api.load('roomPlain', false) === true; }
  function gemSrc(tier) { return 'assets/gems/' + tier.toLowerCase() + '.webp'; }
  function logoSrc(corp) { return 'https://images.evetech.net/corporations/' + (+corp) + '/logo?size=64'; }
  function markHtml(k) {
    if (!k) return '';
    return '<img class="dr-gem" src="' + esc(gemSrc(k.tier)) + '" width="16" height="16" alt="' + esc(k.tier) + '" title="' + esc(k.tier) + '">' +
      (k.corp ? '<img class="dr-gem" src="' + logoSrc(k.corp) + '" width="16" height="16" alt="">' : '');
  }
  var pics = {};
  function pic(src) {   // a picture for the canvas, once it is here. Asked for with CORS, so that the map can still be saved as a picture
    var im = pics[src];
    if (!im) {
      im = pics[src] = new Image();
      if (/^https:/.test(src)) im.crossOrigin = 'anonymous';
      im.onload = function () { api.redraw(); };
      im.src = src;
    }
    return im.complete && im.naturalWidth ? im : null;
  }

  // ---------- painting ----------
  function textWidth(s) {
    if (!measure) measure = document.createElement('canvas').getContext('2d');
    measure.font = '600 15px ' + api.font();
    return measure.measureText(s).width;
  }
  // rect: the dragged box; tri: apex on the edge where the drag began, base on the other
  function corners(s) {
    var a = P(s.a[0], s.a[1]), b = P(s.b[0], s.b[1]);
    if (s.t === 'rect') return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
    return [{ x: (a.x + b.x) / 2, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }];
  }
  function drawShape(ctx, s, live) {
    ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineWidth = 3; ctx.globalAlpha = live ? 0.8 : 1;
    if (s.t === 'pen') {
      ctx.beginPath();
      for (var n = 0; n < s.p.length; n++) { var q = P(s.p[n][0], s.p[n][1]); if (n) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }
      if (s.p.length === 1) { var o = P(s.p[0][0], s.p[0][1]); ctx.lineTo(o.x + 0.1, o.y); }
      ctx.stroke();
    } else if (s.t === 'line' || s.t === 'arrow') {
      var a = P(s.a[0], s.a[1]), b = P(s.b[0], s.b[1]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      if (s.t === 'arrow' && dist(a, b) > 4) {
        var ang = Math.atan2(b.y - a.y, b.x - a.x), L = 15;
        ctx.beginPath(); ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - L * Math.cos(ang - 0.42), b.y - L * Math.sin(ang - 0.42));
        ctx.lineTo(b.x - L * Math.cos(ang + 0.42), b.y - L * Math.sin(ang + 0.42));
        ctx.closePath(); ctx.fill();
      }
    } else if (s.t === 'circle') {
      var c = P(s.a[0], s.a[1]), k = api.scale(), rx = s.rx != null ? s.rx : s.r, ry = s.ry != null ? s.ry : s.r;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, Math.max(2, rx * k), Math.max(2, ry * k), 0, 0, Math.PI * 2); ctx.stroke();
    } else if (s.t === 'rect' || s.t === 'tri') {
      var pts = corners(s);
      ctx.beginPath(); pts.forEach(function (q, n) { if (n) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }); ctx.closePath(); ctx.stroke();
    } else if (s.t === 'text') {
      var p = P(s.a[0], s.a[1]);
      ctx.font = '600 15px ' + api.font(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(5, 7, 10, 0.92)';
      ctx.strokeText(s.s, p.x, p.y); ctx.fillText(s.s, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }
  function drawPeers(ctx) {
    var now = Date.now();
    ctx.font = '600 11px ' + api.font(); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    Object.keys(room.peers).forEach(function (u) {
      var p = room.peers[u];
      if (!p.cur || now - p.cur.t > CUR_TTL) return;
      var a = P(p.cur.x, p.cur.y);
      ctx.fillStyle = p.c; ctx.strokeStyle = 'rgba(5, 7, 10, 0.9)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + 2.5, a.y + 14); ctx.lineTo(a.x + 6.5, a.y + 9.5); ctx.lineTo(a.x + 12.5, a.y + 9);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeText(p.n, a.x + 12, a.y + 12); ctx.fillText(p.n, a.x + 12, a.y + 12);
      if (!p.mk) return;
      var x = a.x + 15 + ctx.measureText(p.n).width;
      [gemSrc(p.mk.tier), p.mk.corp ? logoSrc(p.mk.corp) : ''].forEach(function (src) {
        var im = src && pic(src);
        if (im) { ctx.drawImage(im, x, a.y + 10, 15, 15); x += 17; }
      });
    });
  }
  function paint(ctx) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (!st.hide) shapes().forEach(function (s) { drawShape(ctx, s); });
    if (st.drag && st.drag.shape) {
      if (st.drag.from) {   // the box being dragged; the circle goes round it
        var f = P(st.drag.from[0], st.drag.from[1]), g = P(st.drag.to[0], st.drag.to[1]);
        ctx.save(); ctx.setLineDash([4, 4]); ctx.lineWidth = 1; ctx.strokeStyle = st.drag.shape.c; ctx.globalAlpha = 0.6;
        ctx.strokeRect(Math.min(f.x, g.x), Math.min(f.y, g.y), Math.abs(g.x - f.x), Math.abs(g.y - f.y)); ctx.restore();
      }
      drawShape(ctx, st.drag.shape, true);
    }
    if (room) drawPeers(ctx);
  }

  // ---------- pointer (map.js forwards these while a tool is on) ----------
  function active() { return st.open && !!st.tool; }
  function newId() { return (room ? room.me.u : 'me') + '-' + rnd(7); }
  function hit(s, p) {
    var R = 9;
    if (s.t === 'pen') {
      if (s.p.length === 1) return dist(P(s.p[0][0], s.p[0][1]), p) < R;
      for (var n = 1; n < s.p.length; n++) if (segDist(P(s.p[n - 1][0], s.p[n - 1][1]), P(s.p[n][0], s.p[n][1]), p) < R) return true;
      return false;
    }
    if (s.t === 'line' || s.t === 'arrow') return segDist(P(s.a[0], s.a[1]), P(s.b[0], s.b[1]), p) < R;
    if (s.t === 'circle') {
      var c = P(s.a[0], s.a[1]), k = api.scale(), rx = Math.max(2, (s.rx != null ? s.rx : s.r) * k), ry = Math.max(2, (s.ry != null ? s.ry : s.r) * k);
      var e = Math.sqrt(Math.pow((p.x - c.x) / rx, 2) + Math.pow((p.y - c.y) / ry, 2));
      return Math.abs(e - 1) * Math.min(rx, ry) < R;
    }
    if (s.t === 'rect' || s.t === 'tri') {
      var q = corners(s);
      for (var i = 0; i < q.length; i++) if (segDist(q[i], q[(i + 1) % q.length], p) < R) return true;
      return false;
    }
    if (s.t === 'text') { var q = P(s.a[0], s.a[1]); return p.x > q.x - 4 && p.x < q.x + textWidth(s.s) + 4 && Math.abs(p.y - q.y) < 12; }
    return false;
  }
  function eraseAt(p) {
    var list = shapes();
    for (var n = list.length - 1; n >= 0; n--) if (hit(list[n], p)) { delShape(list[n].id); return; }
  }
  function down(p) {
    closeColors();
    var m = api.toMap(p.x, p.y);
    if (st.tool === 'erase') { st.drag = { erase: true }; eraseAt(p); return; }
    if (st.tool === 'text') { openText(p, m); return; }
    if (st.hide) { st.hide = false; renderBar(); }
    var id = newId(), c = st.color;
    if (st.tool === 'pen') st.drag = { shape: { id: id, t: 'pen', c: c, p: [[m.x, m.y]] }, last: p };
    else if (st.tool === 'circle') st.drag = { shape: { id: id, t: 'circle', c: c, a: [m.x, m.y], r: 0, rx: 0, ry: 0 }, from: [m.x, m.y], to: [m.x, m.y] };
    else if (BOX[st.tool]) st.drag = { shape: { id: id, t: st.tool, c: c, a: [m.x, m.y], b: [m.x, m.y] } };
    else { var s = api.snap(p.x, p.y); st.drag = { shape: { id: id, t: st.tool, c: c, a: [s.x, s.y], b: [s.x, s.y] } }; }
    api.redraw();
  }
  function move(p) {
    var d = st.drag;
    if (!d) return;
    if (d.erase) { eraseAt(p); return; }
    var s = d.shape, m = api.toMap(p.x, p.y);
    if (s.t === 'pen') { if (Math.abs(p.x - d.last.x) + Math.abs(p.y - d.last.y) < 3) return; s.p.push([m.x, m.y]); d.last = p; }
    else if (s.t === 'circle') {
      var f = d.from;
      d.to = [m.x, m.y];
      s.a = [(f[0] + m.x) / 2, (f[1] + m.y) / 2];
      s.rx = Math.abs(m.x - f[0]) / Math.SQRT2; s.ry = Math.abs(m.y - f[1]) / Math.SQRT2;
      s.r = Math.max(s.rx, s.ry);
    }
    else if (s.t === 'rect' || s.t === 'tri') s.b = [m.x, m.y];
    else { var q = api.snap(p.x, p.y); s.b = [q.x, q.y]; }
    api.redraw();
  }
  function up() {
    var d = st.drag;
    st.drag = null;
    if (!d || d.erase) { api.redraw(); return; }
    var s = d.shape, k = api.scale(), ok;
    if (s.t === 'pen') { ok = s.p.length > 1; s.p = s.p.map(function (q) { return [r2(q[0]), r2(q[1])]; }); }
    else if (s.t === 'circle') { ok = s.r * k > 4; s.a = [r2(s.a[0]), r2(s.a[1])]; s.r = r2(s.r); s.rx = r2(s.rx); s.ry = r2(s.ry); }
    else { ok = Math.sqrt(Math.pow((s.b[0] - s.a[0]) * k, 2) + Math.pow((s.b[1] - s.a[1]) * k, 2)) > 6; s.a = [r2(s.a[0]), r2(s.a[1])]; s.b = [r2(s.b[0]), r2(s.b[1])]; }
    if (ok) addShape(s); else api.redraw();
  }
  // where this pilot's pointer is, for the others in a room
  var curTimer = 0, curLast = 0, curNext = null;
  function hover(p) {
    if (!room || room.st !== 'live') return;
    var m = api.toMap(p.x, p.y);
    curNext = { x: r2(m.x), y: r2(m.y) };
    var wait = CUR_MS - (Date.now() - curLast);
    if (wait <= 0) flushCur();
    else if (!curTimer) curTimer = setTimeout(flushCur, wait);
  }
  function flushCur() {
    curTimer = 0;
    if (!curNext) return;
    curLast = Date.now();
    send({ k: 'cur', x: curNext.x, y: curNext.y });
    curNext = null;
  }

  // ---------- text ----------
  function openText(p, m) {
    closeText();
    var box = document.createElement('input');
    box.type = 'text'; box.maxLength = 80; box.className = 'draw-textbox'; box.placeholder = t('draw.textPh');
    box.style.left = Math.round(p.x) + 'px'; box.style.top = Math.round(p.y - 15) + 'px'; box.style.color = st.color;
    api.stage.appendChild(box);
    textBox = { el: box, m: m };
    box.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); commitText(); } else if (e.key === 'Escape') closeText();
    });
    box.addEventListener('blur', function () { setTimeout(commitText, 0); });
    setTimeout(function () { box.focus(); }, 0);
  }
  function commitText() {
    if (!textBox) return;
    var v = textBox.el.value.trim(), m = textBox.m;
    closeText();
    if (v) addShape({ id: newId(), t: 'text', c: st.color, a: [r2(m.x), r2(m.y)], s: v.slice(0, 80) });
  }
  function closeText() { if (!textBox) return; var el = textBox.el; textBox = null; el.remove(); }

  // ---------- toolbar (under the zoom buttons) ----------
  function svg(name) {
    return '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
  }
  function btn(attrs, label, inner, pressed) {
    return '<button type="button" ' + attrs + ' title="' + esc(label) + '" aria-label="' + esc(label) + '"' +
      (pressed != null ? ' aria-pressed="' + (!!pressed) + '"' : '') + '>' + inner + '</button>';
  }
  function peerCount() { return room ? Object.keys(room.peers).length + 1 : 0; }
  function renderBar() {
    var bar = $('drawBar');
    if (!bar) return;
    var h = btn('data-da="toggle" class="draw-toggle' + (st.open ? ' on' : '') + '"', t('draw.toggle'), svg('draw'), st.open);
    if (st.open) {
      h += '<div class="draw-tools">' + TOOLS.map(function (k) { return btn('data-dt="' + k + '"', t('draw.' + k), svg(k), st.tool === k); }).join('') +
        btn('data-da="color" class="draw-color"', t('draw.color'), '<span style="background:' + st.color + '"></span>') +
        '<div class="draw-colors" id="drawColors" hidden>' + COLORS.map(function (c) {
          return '<button type="button" data-dc="' + c + '" style="background:' + c + '" aria-label="' + c + '"' + (c === st.color ? ' class="on"' : '') + '></button>';
        }).join('') + '</div>' +
        btn('data-da="undo"', t('draw.undo'), svg('undo')) +
        btn('data-da="hide"', t(st.hide ? 'draw.show' : 'draw.hide'), svg('hide'), st.hide) +
        btn('data-da="clear"', t('draw.clear'), svg('clear')) +
        (api.canNet ? btn('data-da="room" class="draw-room-btn' + (room ? ' live' : '') + '"', t('room.title'), svg('room') + (room ? '<span class="draw-n">' + peerCount() + '</span>' : '')) : '') +
        '</div>';
    }
    bar.innerHTML = h;
    api.canvas.classList.toggle('drawing', active());
    renderChip();
  }
  // header icon: opens the room window; in a room it also shows how many are in it
  function renderChip() {
    var chip = $('roomChip');
    if (!chip || !api.canNet) return;
    chip.hidden = false;
    $('roomChipT').textContent = room ? String(peerCount()) : '';
    chip.classList.toggle('in', !!room);
    chip.classList.toggle('live', !!room && room.st === 'live');
    chip.title = room ? t('room.chipIn', peerCount()) : t('room.title');
  }
  function openRoom() {
    if (!api.canNet) return;
    if (!st.open) { st.open = true; api.save('drawOpen', true); renderBar(); }
    if (api.show) api.show();   // the window lies on the map tab
    var box = $('drawRoom');
    box.hidden = false;
    renderRoom();
    var first = box.querySelector(room ? '[data-ra="copyLink"]' : '#drName');
    if (first) first.focus({ preventScroll: true });
  }
  function askClear() { if (shapes().length && window.confirm(t(room ? 'draw.clearAskRoom' : 'draw.clearAsk'))) clearAll(); }
  function closeColors() { var c = $('drawColors'); if (c) c.hidden = true; }
  function setTool(k) {
    closeText();
    st.tool = st.tool === k ? null : k;
    renderBar();
  }
  function onBar(e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.dt) { setTool(b.dataset.dt); return; }
    if (b.dataset.dc) { st.color = b.dataset.dc; api.save('drawColor', st.color); renderBar(); return; }
    var a = b.dataset.da;
    if (a === 'toggle') { st.open = !st.open; if (!st.open) { st.tool = null; closeText(); } api.save('drawOpen', st.open); renderBar(); }
    else if (a === 'color') { var c = $('drawColors'); if (c) c.hidden = !c.hidden; }
    else if (a === 'undo') undo();
    else if (a === 'hide') { st.hide = !st.hide; renderBar(); api.redraw(); }
    else if (a === 'clear') askClear();
    else if (a === 'room') { if ($('drawRoom').hidden) openRoom(); else $('drawRoom').hidden = true; }
  }
  function onKey(e) {
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && st.open) { e.preventDefault(); undo(); }
    else if (e.key === 'Escape' && st.tool) { st.tool = null; renderBar(); }
  }

  // ---------- room panel ----------
  function myName() { var n = api.load('drawName', ''); return typeof n === 'string' && n ? n : t('room.pilot') + ' ' + rnd(3, '0123456789'); }
  // The room of last time, to come back to: no relay keeps a room, but its code stays good. Only on this device
  function lastRoom() {
    var v = api.load('lastRoom', null), c = v && typeof v === 'object' ? normCode(v.c) : '';
    return okCode(c) && (c.length === 10 || canLock()) ? { c: c, r: okRelay(v.r) } : null;
  }
  // open rooms: 10 characters; locked rooms: L and 10 characters (older versions refuse those, so they never talk in the lobby)
  function fmtCode(c) { return c.length === 11 ? 'L-' + c.slice(1, 6) + '-' + c.slice(6) : c.slice(0, 5) + '-' + c.slice(5); }
  function normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function okCode(c) { return c.length === 10 || (c.length === 11 && c[0] === 'L'); }
  function okRelay(u) { return typeof u === 'string' && /^wss:\/\/[^\s"'<>]+$|^ws:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[^\s"'<>]*)?$/.test(u) ? u : ''; }
  function savedRelay() { return okRelay(api.load('drawBroker', '')); }
  function roomLink() { return api.webUrl + '#room=' + fmtCode(room.code) + (room.relay ? '&relay=' + encodeURIComponent(room.relay) : ''); }
  function brokers() { var b = (room && room.relay) || savedRelay(); return b ? [b] : BROKERS; }
  function host(u) { return String(u).replace(/^wss?:\/\//, '').replace(/[:/].*$/, ''); }
  var roomSubs = [], msgSubs = [];
  function passLine() {
    var P = pass(), me = P && P.current();
    return '<p class="note">' + esc(t('sso.store')) + '</p>' + (me ? '<p class="note">' + esc(t('lock.pass', me.name)) + ' <button type="button" class="mbtn dr-link" data-ra="passLogin">' + esc(t('lock.change')) + '</button></p>'
      : '<p class="note">' + esc(t('lock.passNone')) + '</p><button type="button" class="mbtn" data-ra="passLogin">' + esc(t('lock.login')) + '</button>');
  }
  function renderRoom() {
    marks();
    renderChip();
    roomSubs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } });
    var box = $('drawRoom');
    if (!box || box.hidden) return;
    var last = !room && !pendingCode && lastRoom();
    var h = '<div class="dr-head"><span>' + esc(t('room.title')) + '</span><button type="button" class="win-x" data-ra="close" aria-label="' + esc(t('close')) + '"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>';
    if (!room) {
      h += '<label class="dr-field"><span>' + esc(t('room.name')) + '</span><input id="drName" maxlength="24" value="' + esc(myName()) + '"></label>' +
        (canLock() ? '<label class="dr-check"><input type="checkbox" id="drLock"' + (api.load('drawLockMake', false) === true ? ' checked' : '') + '> ' + esc(t('lock.make')) + '</label>' +
          (api.load('drawLockMake', false) === true ? passLine() : '') : '') +
        '<button type="button" class="mbtn dr-main" data-ra="create">' + esc(t('room.create')) + '</button>' +
        '<div class="dr-join"><input id="drCode" maxlength="15" autocomplete="off" spellcheck="false" placeholder="' + esc(t('room.codePh')) + '" value="' + esc(pendingCode || (last ? fmtCode(last.c) : '')) + '">' +
        '<button type="button" class="mbtn" data-ra="join">' + esc(t('room.join')) + '</button></div>' +
        (last ? '<p class="note">' + esc(t('room.last')) + '</p>' : '') +
        '<p class="dr-msg" id="drMsg"></p>' +
        (normCode(pendingCode).length === 11 ? '<p class="note dr-warn">' + esc(t('lock.warn')) + '</p>' : '') +
        '<p class="note">' + esc(t('room.note', host(brokers()[0]))) + '</p>' +
        '<details class="dr-adv"' + (pendingRelay || savedRelay() ? ' open' : '') + '><summary>' + esc(t('room.relay')) + '</summary>' +
        '<input id="drRelay" spellcheck="false" autocomplete="off" placeholder="wss://relay.example.com/mqtt" value="' + esc(pendingRelay || savedRelay()) + '">' +
        '<p class="note">' + esc(t('room.relayNote')) + '</p></details>';
    } else {
      var L = room.lk, mine = L && L.w ? L.w.name + ' · ' + room.me.n : room.me.n;
      var people = [{ n: mine + ' (' + t('room.you') + ')', c: room.me.c, mk: room.mk, own: L && isOwner(L) }].concat(Object.keys(room.peers).map(function (u) {
        var p = room.peers[u];
        return { u: u, n: p.w ? p.w.name + ' · ' + p.n : p.n, c: p.c, mk: p.mk, own: L && p.sp && p.sp === L.owner, by: L && p.w && p.by || '', give: L && isOwner(L) && p.sp && p.w };
      }));
      h += '<div class="dr-code"><span>' + esc(t('room.code')) + '</span><b>' + esc(fmtCode(room.code)) + '</b>' + (L ? '<span class="dr-badge">' + esc(t('lock.badge')) + '</span>' : '') + '</div>' +
        '<div class="dr-row"><button type="button" class="mbtn" data-ra="copyCode">' + esc(t('room.copyCode')) + '</button>' +
        '<button type="button" class="mbtn" data-ra="copyLink">' + esc(t('room.copyLink')) + '</button></div>' +
        '<p class="dr-state dr-' + room.st + '">' + esc(t('room.' + room.st, host(room.url || ''))) + '</p>' +
        (room.st === 'fail' ? '<button type="button" class="mbtn" data-ra="retry">' + esc(t('room.retry')) + '</button>' : '') +
        (L && room.st === 'live' ? lockHtml(room) : '') + (L ? '<p class="dr-msg" id="drMsg"></p>' : '') +
        '<div class="dr-sub">' + esc(t('room.people', people.length)) + '</div><ul class="dr-people">' + people.map(function (p) {
          return '<li><span class="dr-dot" style="background:' + esc(p.c) + '"></span><span class="dr-nm">' + esc(p.n) + '</span>' + markHtml(p.mk) +
            (p.own ? '<span class="dr-badge">' + esc(t('lock.owner')) + '</span>' : '') +
            (p.by ? '<span class="dr-badge">' + esc(t('lock.by', p.by)) + '</span>' : '') +
            (p.give ? '<button type="button" class="mbtn dr-give" data-ra="give" data-u="' + esc(p.u) + '">' + esc(t('lock.give')) + '</button>' : '') + '</li>';
        }).join('') + '</ul>' +
        (!L && window.WCTheme && window.WCTheme.level && window.WCTheme.level() ? '<p class="note">' + esc(t('room.mark')) + '</p>' : '') +
        '<p class="note">' + esc(t(L ? 'lock.note' : 'room.board')) + '</p>' +
        '<button type="button" class="mbtn" data-ra="leave">' + esc(t('room.leave')) + '</button>';
    }
    box.innerHTML = h;
  }
  function flashMsg(text) { var m = $('drMsg'); if (m) m.textContent = text; }
  function copy(text, b) {
    var done = function () { var old = b.textContent; b.textContent = t('room.copied'); setTimeout(function () { b.textContent = old; }, 1400); };
    try { navigator.clipboard.writeText(text).then(done, function () {}); } catch (e) { /* no clipboard */ }
  }
  function onRoom(e) {
    var b = e.target.closest('[data-ra]');
    if (!b) return;
    var a = b.dataset.ra;
    if (a === 'close') { $('drawRoom').hidden = true; return; }
    if (a === 'create' || a === 'join') {
      var raw = ($('drRelay').value || '').trim(), relay = okRelay(raw);
      if (raw && !relay) { flashMsg(t('room.badRelay')); return; }
      if (relay !== pendingRelay) api.save('drawBroker', relay);   // one that came with a link is for that room only
      var lockIt = a === 'create' && $('drLock') && $('drLock').checked;
      if (lockIt) {
        api.save('drawName', String($('drName').value || '').trim().slice(0, 24));
        if (!pass().current()) { passLogin('#newlock=1'); return; }
        createLocked($('drName').value, relay).catch(function () { /* shown */ });
        return;
      }
      var code = a === 'create' ? rnd(10, CODE_CHARS) : normCode($('drCode').value);
      if (!okCode(code)) { flashMsg(t('room.bad')); return; }
      if (code.length === 11 && !canLock()) { flashMsg(t('lock.cant')); return; }
      var back = !pendingCode && lastRoom();   // a room on a relay of its own is found there only
      join(code, $('drName').value, relay || (back && back.c === code ? back.r : ''));
    }
    else if (a === 'passLogin') {
      if (room && room.lk) passLogin('#room=' + fmtCode(room.code) + (room.relay ? '&relay=' + encodeURIComponent(room.relay) : '') + '&go=1');
      else passLogin(api.load('drawLockMake', false) === true ? '#newlock=1' : '');
    }
    else if (a === 'reknock' && room && room.lk) { room.lk.tried = Object.create(null); room.lk.why = ''; room.lk.st = 'wait'; sendLobby({ k: 'kh' }); knock(room); renderRoom(); }
    else if (a === 'add' && room && room.lk) addEntry(room, $('drKind').value, $('drAdd').value);
    else if (a === 'drop' && room && room.lk) dropEntry(room, b.dataset.k, +b.dataset.id);
    else if (a === 'give' && room && room.lk) give(room, b.dataset.u);
    else if (a === 'copyCode') copy(fmtCode(room.code), b);
    else if (a === 'copyLink') copy(roomLink(), b);
    else if (a === 'retry') { room.bi = 0; connect(); }
    else if (a === 'leave') leave();
  }

  // ---------- room: crypto ----------
  function hex(b) { var s = ''; for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }
  function prepare(code) {
    var sub = typeof crypto !== 'undefined' && crypto.subtle, enc = new TextEncoder();
    if (!sub) return Promise.reject(new Error('crypto'));
    return Promise.all([
      sub.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']).then(function (base) {
        return sub.deriveKey({ name: 'PBKDF2', salt: enc.encode('catseye-room-v1'), iterations: 120000, hash: 'SHA-256' }, base,
          { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      }),
      // the topic is public (anyone on the relay can list topics), so it comes from a slow hash too: a fast one let a
      // single GPU walk every 10-character code in about a day and find the open rooms behind the topics it saw
      sub.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']).then(function (base) {
        return sub.deriveBits({ name: 'PBKDF2', salt: enc.encode('catseye-topic-v2'), iterations: 120000, hash: 'SHA-256' }, base, 128);
      }).then(function (h) { return 'catseye/v2/' + hex(new Uint8Array(h)); })
    ]).then(function (r) { return { key: r[0], topic: r[1] }; });
  }
  function seal(r, obj) { return sealK(r.key, obj); }
  function sealK(key, obj) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(JSON.stringify(obj))).then(function (ct) {
      var out = new Uint8Array(12 + ct.byteLength);
      out.set(iv); out.set(new Uint8Array(ct), 12);
      return out;
    });
  }
  function unseal(r, bytes) { return unsealK(r.key, bytes); }
  function unsealK(key, bytes) {
    if (bytes.length < 29) return Promise.reject(new Error('short'));
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)).then(function (pt) {
      return JSON.parse(new TextDecoder().decode(pt));
    });
  }

  // ---------- MQTT 3.1.1 over WebSocket, QoS 0 (connect, subscribe, publish, ping) ----------
  function utf8(s) { return new TextEncoder().encode(s); }
  function strField(s) { var b = utf8(s), out = new Uint8Array(2 + b.length); out[0] = b.length >> 8; out[1] = b.length & 255; out.set(b, 2); return out; }
  function join_(parts) {
    var n = 0, k = 0;
    parts.forEach(function (p) { n += p.length; });
    var out = new Uint8Array(n);
    parts.forEach(function (p) { out.set(p, k); k += p.length; });
    return out;
  }
  function packet(head, body) {
    var len = [], x = body.length;
    do { var d = x % 128; x = Math.floor(x / 128); len.push(x > 0 ? d | 128 : d); } while (x > 0);
    return join_([new Uint8Array([head].concat(len)), body]);
  }
  // MQTT 3.1.1 over WebSocket, QoS 0. topics: one filter or a list, subscribed after CONNACK.
  var PACKET_MAX = 16e6;   // bytes; public relays pass on 1 MB at most, so more comes only from a relay that wants to fill the memory
  function mqtt(url, clientId, topics, onMsg, onState, monitor) {
    var lastRx = Date.now();
    var ws, buf = new Uint8Array(0), ready = false, closed = false, pinger = 0, timer = 0, pid = 0, list = [].concat(topics);
    var none = { pub: function () {}, sub: function () {}, unsub: function () {}, close: function () {} };
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { setTimeout(function () { onState('fail'); }, 0); return none; }
    function nextId() { pid = pid % 65535 + 1; return new Uint8Array([pid >> 8, pid & 255]); }
    function subPacket(filters, unsub) {
      var parts = [nextId()];
      filters.forEach(function (f) { parts.push(strField(f)); if (!unsub) parts.push(new Uint8Array([0])); });
      return packet(unsub ? 0xA2 : 0x82, join_(parts));
    }
    ws.binaryType = 'arraybuffer';
    timer = setTimeout(function () { if (!ready) { closed = true; try { ws.close(); } catch (e) { /* gone */ } onState('fail'); } }, 9000);
    ws.onopen = function () {
      ws.send(packet(0x10, join_([strField('MQTT'), new Uint8Array([4, 0x02, 0, 60]), strField(clientId)])));
    };
    ws.onmessage = function (ev) { if (closed) return; lastRx = Date.now(); buf = join_([buf, new Uint8Array(ev.data)]); parse(); };
    ws.onclose = function () {
      clearInterval(pinger); clearTimeout(timer);
      if (!closed) { closed = true; onState(ready ? 'lost' : 'fail'); }
    };
    function parse() {
      while (buf.length >= 2) {
        var mul = 1, len = 0, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while ((b & 128) && i < 5);
        if (len > PACKET_MAX) { buf = new Uint8Array(0); ws.close(); return; }
        if (buf.length < i + len) return;
        var head = buf[0], type = head >> 4, body = buf.slice(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) {   // CONNACK
          if (body[1] === 0) ws.send(subPacket(list));
          else { closed = true; ws.close(); onState('fail'); }
        } else if (type === 9 && !ready) {   // first SUBACK
          if (monitor && (body.length < list.length + 2 || body.slice(2).includes(128))) { ws.close(); return; }
          ready = true; clearTimeout(timer);
          pinger = setInterval(function () {
            if (monitor && Date.now() - lastRx > 70000) { ws.close(); return; }
            if (ws.readyState === 1) ws.send(new Uint8Array([0xC0, 0]));
          }, 25000);
          onState('live');
        } else if (type === 3) {   // PUBLISH
          var tl = (body[0] << 8) | body[1], at = 2 + tl + (((head >> 1) & 3) ? 2 : 0);
          onMsg(body.slice(at), String.fromCharCode.apply(null, body.slice(2, 2 + tl)));
        }
      }
    }
    return {
      pub: function (payload, topic) { if (ready && ws.readyState === 1) ws.send(packet(0x30, join_([strField(topic || list[0]), payload]))); },
      sub: function (filters) { if (ready && ws.readyState === 1 && filters.length) ws.send(subPacket(filters)); },
      unsub: function (filters) { if (ready && ws.readyState === 1 && filters.length) ws.send(subPacket(filters, true)); },
      close: function () { closed = true; clearInterval(pinger); clearTimeout(timer); try { if (ws.readyState === 1) ws.send(new Uint8Array([0xE0, 0])); ws.close(); } catch (e) { /* gone */ } }
    };
  }

  // ---------- room: session ----------
  function join(code, name, relay) {
    leave(true);
    api.save('lastRoom', relay ? { c: code, r: relay } : { c: code });
    var me = { u: rnd(10), n: String(name || '').trim().slice(0, 24) || myName(), c: COLORS[Math.floor(Math.random() * COLORS.length)] };
    api.save('drawName', me.n);
    room = { code: code, me: me, peers: Object.create(null), shapes: [], st: 'connecting', bi: 0, mq: null, gotState: false, waiting: Object.create(null), url: '', relay: relay || '', q: 0, nums: Object.create(null), numN: 0 };
    if (code.length === 11) room.lk = lockState(code);
    st.mine = [];
    pendingCode = ''; pendingRelay = '';
    if (!st.open) { st.open = true; api.save('drawOpen', true); }
    renderBar(); renderRoom(); api.redraw();
    var r = room;
    Promise.all([prepare(code), r.lk ? lockLoad(r) : null]).then(function (k) { if (room !== r) return; r.key = k[0].key; r.topic = k[0].topic; connect(); },
      function () { if (room === r) { r.st = 'fail'; renderRoom(); } });
  }
  function connect() {
    var r = room;
    if (!r || !r.key) return;
    if (r.mq) r.mq.close();
    var list = brokers();
    r.url = list[r.bi % list.length];
    r.st = r.st === 'live' || r.st === 'lost' ? 'lost' : 'connecting';
    renderRoom();
    r.mq = mqtt(r.url, 'ce-' + r.me.u, r.topic, function (bytes) {
      if (room !== r) return;
      var L = r.lk, lobby = function () {
        unseal(r, bytes).then(function (m) { if (room === r) { if (L) lobbyMsg(m); else handle(m); } }, function () { /* not ours or broken */ });
      };
      if (L && L.key) unsealK(L.key, bytes).then(function (m) { if (room === r) handle(m); }, lobby);
      else lobby();
    }, function (s) {
      if (room !== r) return;
      if (s === 'live') {
        r.st = 'live'; r.tries = 0;
        if (r.lk) lockLive(r);
        else send({ k: 'hi', n: r.me.n, c: r.me.c, first: !r.gotState });
        clearInterval(r.beat);
        r.beat = setInterval(beat, HELLO_MS);
      } else if (s === 'fail' && r.st !== 'lost' && r.bi + 1 < list.length) {
        r.bi++; connect(); return;
      } else if (s === 'fail' && r.st !== 'lost') {
        r.st = 'fail';
      } else {   // lost after being live, retry with backoff
        r.st = 'lost'; r.tries = (r.tries || 0) + 1;
        setTimeout(function () { if (room === r) connect(); }, Math.min(30000, 1500 * r.tries));
      }
      renderRoom(); renderBar();
    });
  }
  function beat() {
    var r = room;
    if (!r) return;
    send(hiMsg(r));
    if (r.lk) lockBeat(r);
    var now = Date.now(), gone = false;
    Object.keys(r.peers).forEach(function (u) { if (now - r.peers[u].last > PEER_TTL) { delete r.peers[u]; gone = true; } });
    if (gone) { renderRoom(); renderBar(); api.redraw(); }
    else if (r.lk) marks();
  }
  // parting: the bye still goes out after room is cleared
  // a locked room's messages go under the room key, and nowhere before this browser has it
  function send(obj, parting) {
    var r = room;
    if (!r || r.st !== 'live' || !r.mq) return;
    if (r.lk && !r.lk.key) return;
    stamp(r, obj);
    (r.lk ? sealK(r.lk.key, obj) : seal(r, obj)).then(function (b) { if ((room === r || parting) && r.mq) r.mq.pub(b); }, function () {});
  }
  // lobby: sealed with the code's key, for knocking on a locked room
  function sendLobby(obj) {
    var r = room;
    if (!r || r.st !== 'live' || !r.mq) return;
    stamp(r, obj);
    seal(r, obj).then(function (b) { if (room === r && r.mq) r.mq.pub(b); }, function () {});
  }
  // Every message carries its sender's rising number. The relay sees only sealed bytes, but it could send recorded ones
  // again (someone who left would stand in the list, a cleared drawing would come back): a number is taken once per
  // sender, the last NUMS may come out of order, and a sender seen for the first time is not from before yesterday.
  // Versions before 5.2.0 send no number: taken as they are.
  var NUMS = 64, DAY = 864e5;
  function stamp(r, obj) { obj.u = r.me.u; obj.q = r.q = Math.max(r.q + 1, Date.now()); }
  function newer(r, m) {
    var x = r.nums[m.u], now = Date.now();
    if (m.q == null) return !x;
    if (typeof m.q !== 'number' || !(m.q < now + DAY)) return false;
    if (!x) {
      if (m.q < now - DAY) return false;
      if (++r.numN > 5000) { r.nums = Object.create(null); r.numN = 1; }
      x = r.nums[m.u] = { low: m.q - 10000, got: [] };
    }
    if (m.q <= x.low || x.got.indexOf(m.q) >= 0) return false;
    x.got.push(m.q);
    if (m.k === 'bye') x.low = m.q;   // nothing from before a goodbye counts after it
    else if (x.got.length > NUMS) x.low = Math.max(x.low, x.got.shift());
    return true;
  }
  function hiMsg(r, first) {
    var m = { k: 'hi', n: r.me.n, c: r.me.c };
    if (first) m.first = true;
    if (r.lk && plainMe()) m.plain = 1;   // no stone beside this name, by its own wish
    var L = r.lk;
    if (L && L.key) { m.dp = L.dh.pub; m.sp = L.sg ? L.sg.pub : ''; if (L.dsE === L.e && L.cc) { m.cc = L.cc; m.ds = L.ds; } }
    return m;
  }
  function handle(m) {
    var r = room;
    if (!r || !okU(m, r) || !newer(r, m)) return;
    var p = r.peers[m.u], fresh = !p;
    if (!p) {
      p = { n: '?', c: '#cccccc', last: 0 };
      // a full list only limits the list: what a member draws or shares still arrives
      if (Object.keys(r.peers).length < MAX_PEERS) r.peers[m.u] = p;
      else if (m.k === 'hi' || m.k === 'cur') return;
      else fresh = false;
    }
    p.last = Date.now();
    if (m.k === 'hi') {
      p.n = String(m.n || '?').replace(/[\u0000-\u001f]/g, '').slice(0, 24) || '?';
      p.c = okColor(m.c) || p.c;
      p.plain = m.plain === 1;
      if (r.lk) lockPeer(r, p, m);
      if (m.first) offerState(m.u);
      // answer a newcomer right away so their list fills
      if (fresh || m.first) setTimeout(function () { if (room === r) send(hiMsg(r)); }, 80 + Math.random() * 400);
      renderRoom(); renderBar();
    } else if (m.k === 'cur') {
      if (isNum(m.x) && isNum(m.y)) { p.cur = { x: m.x, y: m.y, t: Date.now() }; api.redraw(); }
    } else if (m.k === 'add') {
      var s = clean(m.s); if (s) addShape(s, true);
    } else if (m.k === 'del') {
      if (typeof m.id === 'string') delShape(m.id, true);
    } else if (m.k === 'clr') {
      clearAll(true);
    } else if (m.k === 'st') {
      if (m.to === r.me.u && !r.gotState && Array.isArray(m.shapes)) {
        r.gotState = true;
        m.shapes.slice(-MAX_SHAPES).forEach(function (x) { var s = clean(x); if (s) addShape(s, true); });
      } else if (r.waiting[m.to]) { clearTimeout(r.waiting[m.to]); delete r.waiting[m.to]; }
    } else if (m.k === 'ch') {   // a member's wormhole chain (app/chain.js checks it)
      if (m.c && typeof m.c === 'object') msgSubs.forEach(function (f) { try { f(m.c, p.n, m.u); } catch (e) { /* listener */ } });
    } else if (m.k === 'bye') {
      delete r.peers[m.u]; renderRoom(); renderBar(); api.redraw();
    } else if (r.lk && (m.k === 'ls' || m.k === 'ow')) {
      lockUpdate(r, m);
    }
    if (fresh && m.k !== 'hi' && m.k !== 'bye') renderRoom();
  }
  // one member answers a state request; the others stand down when they see it
  function offerState(to) {
    var r = room;
    if (!r.shapes.length || r.waiting[to]) return;
    r.waiting[to] = setTimeout(function () { delete r.waiting[to]; send({ k: 'st', to: to, shapes: r.shapes }); }, 150 + Math.random() * 700);
  }
  function leave(quiet) {
    var r = room;
    if (!r) return;
    send({ k: 'bye' }, true);
    clearInterval(r.beat);
    if (r.lk) { clearTimeout(r.lk.timer); clearInterval(r.lk.audit); }
    Object.keys(r.waiting).forEach(function (k) { clearTimeout(r.waiting[k]); });
    var mq = r.mq;
    setTimeout(function () { if (mq) mq.close(); }, 400);
    room = null;
    st.mine = [];
    if (quiet) emitRoom();   // reset sharing before a direct switch to a new room
    if (!quiet) { renderRoom(); renderBar(); api.redraw(); }
  }

  // ---------- room: locked rooms (app/roomlock.js) ----------
  // r.lk.st: member (holds the room key), need (no EVE login yet), wait (nobody inside to check), knock (asked a
  // member), refused (every member said no). Saved per room (wcmap:roomLocks): room key, epoch, owner chain, signed
  // list, this browser's signing key (owner key or handover target) and the character a member checked.
  var KNOCK_MS = 15000, AUDIT_MS = 10 * 60e3, LOCKS_MAX = 30;
  function RL() { return window.WCRoomLock; }
  function pass() { return window.WCSSO && window.WCSSO.pass && window.WCSSO.available() ? window.WCSSO.pass : null; }
  function canLock() { return !!(RL() && pass()); }
  function lockState(code) {
    return { c10: code.slice(1), st: 'need', key: null, rk: '', e: -1, es: null, ch: null, owner: '', list: null, s: null, sg: null, w: null,
      cc: null, ds: '', dsE: -1, knockDp: '', by: '', vouch: '', vouchN: 0, vouchT: 0, vouchDp: '',
      dh: null, beacons: Object.create(null), tried: Object.create(null), seen: Object.create(null), why: '', busy: false, knocks: Object.create(null), knockN: 0, knockT: 0, stale: 0, note: '' };
  }
  function locks() { var v = api.load('roomLocks', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  function lockSave(r) {
    var L = r.lk, all = locks();
    if (!L.rk) return;
    all[r.code] = { rk: L.rk, e: L.e, es: L.es, ch: L.ch, s: L.s, sg: L.sg ? L.sg.jwk : null, w: L.w, cc: L.cc, t: Date.now() };
    var keys = Object.keys(all).sort(function (a, b) { return (all[b].t || 0) - (all[a].t || 0); }).slice(0, LOCKS_MAX), out = {};
    keys.forEach(function (k) { out[k] = all[k]; });
    api.save('roomLocks', out);
  }
  // the key goes, the longest owner chain seen stays: an earlier owner cannot come back with a shorter one
  function lockForget(code) { var all = locks(), x = all[code]; delete all[code]; if (x && x.ch) all[code] = { ch: x.ch, t: x.t || 0 }; api.save('roomLocks', all); }
  // what this browser kept about the room, checked again before it is used
  function lockLoad(r) {
    var L = r.lk, x = locks()[r.code];
    return RL().newDh().then(function (dh) {
      L.dh = dh;
      if (x && !x.rk && x.ch) return RL().checkChain(L.c10, x.ch).then(function () { L.ch = x.ch; });
      if (!x || !x.rk) return null;
      return Promise.all([x.sg ? RL().signerFrom(x.sg) : null, adopt(r, x)]).then(function (y) {
        L.sg = y[0];
        if (!y[1]) return;
        L.w = x.w || null; L.cc = Array.isArray(x.cc) ? x.cc : null;
        // a member kept from before member chains (3.14.0 and older) has none: it knocks again
        return lockProve(r).then(function (ok) { if (!ok) { dropKey(L); lockForget(r.code); } });
      });
    }).catch(function () { /* start over: knock again */ });
  }
  // takes {rk, e, es, ch, s} when the chain, the list and the epoch all check; resolves true or false
  function adopt(r, x) {
    var L = r.lk, R = RL();
    if (!x || typeof x.rk !== 'string' || typeof x.e !== 'number' || !x.es) return Promise.resolve(false);
    return R.checkChain(L.c10, x.ch).then(function (owner) {
      if (L.ch && !R.extends(L.ch, x.ch)) throw new Error('chain');   // never back to an owner before a handover
      return Promise.all([owner, R.checkList(L.c10, owner, x.s), R.keyId(x.rk),
        R.verify(owner, { room: L.c10, e: x.e, rid: x.es.rid }, x.es.sig)]);
    }).then(function (y) {
      if (!y[1] || !y[3] || x.es.rid !== y[2] || x.es.e !== x.e) return false;
      if (L.list && y[1].v < L.list.v && L.e >= x.e && x.ch.length === L.ch.length) return false;
      return R.roomKey(x.rk).then(function (key) {
        L.key = key; L.rk = x.rk; L.e = x.e; L.es = x.es; L.ch = x.ch; L.owner = y[0]; L.list = y[1]; L.s = x.s;
        L.st = 'member'; L.why = ''; L.tried = Object.create(null); L.stale = 0;
        return true;
      });
    }).catch(function () { return false; });
  }
  function isOwner(L) { return !!(L && L.sg && L.owner && L.sg.pub === L.owner); }
  // this browser's proof for the epoch: its member chain (the owner signs its own) and its signature over its box key.
  // resolves true when the chain leads from the owner to this browser's signing key
  function lockProve(r) {
    var L = r.lk, R = RL(), e = L.e;
    if (!L.key || !L.sg || !L.dh) return Promise.resolve(false);
    var mine = isOwner(L) && L.w ? R.issue(L.sg, L.c10, e, L.sg.pub, L.w).then(function (c) { return [c]; }) : Promise.resolve(L.cc);
    return mine.then(function (cc) {
      return R.checkCerts(L.c10, L.owner, e, cc).then(function (leaf) {
        if (!leaf || leaf.sp !== L.sg.pub) return false;
        return R.signDp(L.sg, L.c10, e, L.dh.pub).then(function (ds) {
          if (L.e !== e) return false;
          L.cc = cc; L.ds = ds; L.dsE = e; L.w = leaf.w; L.by = leaf.by;
          return true;
        });
      });
    }).catch(function () { return false; });
  }
  function dropKey(L) {
    L.key = null; L.rk = ''; L.cc = null; L.ds = ''; L.dsE = -1;
    L.st = pass() && pass().current() ? 'wait' : 'need';
  }
  function lockLive(r) {
    var L = r.lk;
    if (L.key) { send(hiMsg(r, !r.gotState)); lockBeat(r); }
    else { L.st = pass() && pass().current() ? 'wait' : 'need'; sendLobby({ k: 'kh' }); }
    clearInterval(L.audit);
    L.audit = setInterval(function () { if (room === r && isOwner(L)) audit(r, false); }, AUDIT_MS);
    renderRoom();
  }
  function lockBeat(r) {
    var L = r.lk;
    // only a member with a checked chain says it is inside (a chain at its longest cannot let anyone else in)
    if (L.key && L.es && L.dsE === L.e && L.cc && L.cc.length < RL().MAX_CERTS) {
      sendLobby({ k: 'lk', dp: L.dh.pub, ch: L.ch, es: L.es, sp: L.sg.pub, cc: L.cc, ds: L.ds });
    }
    else if (L.st === 'wait') sendLobby({ k: 'kh' });
  }
  // a member's hello: its box key, signing key and character count only when its member chain checks (the character
  // comes from the chain, never from what the hello says about itself)
  function lockPeer(r, p, m) {
    var L = r.lk;
    if (!L.key || typeof m.dp !== 'string' || typeof m.sp !== 'string' || typeof m.ds !== 'string' || !Array.isArray(m.cc)) return;
    var e = L.e, id = e + '|' + m.dp + '|' + m.sp + '|' + m.ds + '|' + JSON.stringify(m.cc);
    if (p.pid === id || id.length > 8000) return;
    p.pid = id; p.pend = true;
    RL().checkMember(L.c10, L.owner, e, m.cc, m.sp, m.dp, m.ds).then(function (ok) {
      if (room !== r || p.pid !== id) return;
      p.pend = false;
      if (ok) { p.dp = m.dp; p.sp = m.sp; p.w = ok.w; p.pe = e; p.by = ok.by; } else { p.dp = ''; p.sp = ''; p.w = null; p.pe = -1; p.by = ''; }
      renderRoom();
    });
  }
  // a sender's id is a key of our lists: only what join() makes, never a word like __proto__ (it changed every object of the page)
  function okU(m, r) { return !!m && typeof m === 'object' && typeof m.u === 'string' && /^[a-z0-9]{10}$/.test(m.u) && m.u !== r.me.u; }
  function lobbyMsg(m) {
    var r = room, L = r && r.lk;
    if (!L || !okU(m, r) || !newer(r, m)) return;
    if (m.k === 'kh') { if (L.key) setTimeout(function () { if (room === r) lockBeat(r); }, 100 + Math.random() * 600); }
    else if (m.k === 'lk') beacon(r, m);
    else if (m.to !== r.me.u) return;
    else if (m.k === 'kq') admit(r, m);
    else if (m.k === 'kr') admitted(r, m);
    else if (m.k === 'kn') refused(r, m);
    else if (m.k === 'rk') rotated(r, m);
  }
  // a member says it is inside: its owner chain must hash to the code, its epoch must carry the owner's signature and
  // its box key must be signed by a key the owner vouched for (directly or through the members who let it in), so a
  // stranger with the code cannot put up a box key of their own and catch a knocker's login
  function beacon(r, m) {
    var L = r.lk, R = RL();
    if (typeof m.dp !== 'string' || m.dp.length > 200 || !m.es || typeof m.es.e !== 'number' || !Array.isArray(m.ch)) return;
    if (typeof m.sp !== 'string' || typeof m.ds !== 'string' || !Array.isArray(m.cc)) return;
    var b = L.beacons[m.u];
    if (b && b.dp === m.dp && b.e === m.es.e) {
      b.t = Date.now();
      // the owner was here already when another member opened the door: ask the owner now (b.sp and b.dp were checked)
      if (L.key && b.sp === L.owner && b.e === L.e) vouch(r, { u: m.u, dp: b.dp });
      return;
    }
    R.checkChain(L.c10, m.ch).then(function (owner) {
      return Promise.all([R.verify(owner, { room: L.c10, e: m.es.e, rid: m.es.rid }, m.es.sig),
        R.checkMember(L.c10, owner, m.es.e, m.cc, m.sp, m.dp, m.ds)]);
    }).then(function (y) {
      if (!y[0] || !y[1] || room !== r) return;
      if (L.ch && !R.extends(L.ch, m.ch)) { delete L.beacons[m.u]; return; }   // from before a handover this browser knows of
      var handed = L.ch && m.ch.length > L.ch.length;
      L.beacons[m.u] = { dp: m.dp, sp: m.sp, e: m.es.e, h: m.ch.length, n: y[1].n, t: Date.now() };
      if (L.key && (handed || m.es.e > L.e)) {   // the owner changed the key while this browser was away: knock again
        L.key = null; L.rk = ''; L.st = 'wait'; L.tried = Object.create(null); renderRoom(); renderBar();
      }
      if (!L.key && (L.st === 'wait' || L.st === 'refused' && !L.tried[m.u])) knock(r);
      else if (L.key && m.sp === L.owner) vouch(r, m);
    }, function () { /* not a member */ });
  }
  // Let in by a member, not by the owner: with the owner here now, this browser shows the owner its login too, so that the
  // owner's own word stands behind the name (a key change keeps only those, and only those get a stone, marks()). Up to three
  // times per owner session and epoch: an answer can get lost.
  function vouch(r, m) {
    var L = r.lk, P = pass(), id = m.dp + '|' + L.e;
    if (isOwner(L) || !L.sg || L.dsE !== L.e || !L.by || (L.vouch === id && (L.vouchN >= 3 || Date.now() - L.vouchT < 20000)) || L.busy || !P || !P.current() || !L.w || P.current().id !== L.w.id) return;
    L.vouchN = L.vouch === id ? L.vouchN + 1 : 1;
    L.vouch = id; L.vouchT = Date.now();
    P.token().then(function (jwt) { return RL().box(L.dh, m.dp, { jwt: jwt, sp: L.sg.pub }); }).then(function (bx) {
      if (room !== r || !L.key) return;
      L.vouchDp = m.dp;
      sendLobby({ k: 'kq', to: m.u, dp: L.dh.pub, box: bx });
    }).catch(function () { /* stays as it is: the next key change asks again */ });
  }
  function vouched(r, m) {
    var L = r.lk, e = L.e;
    if (typeof m.dp !== 'string' || m.dp !== L.vouchDp) return;
    RL().unbox(L.dh, m.dp, m.box).then(function (x) {
      if (!x || x.e !== e) return;
      return RL().checkCerts(L.c10, L.owner, e, x.cc).then(function (leaf) {
        if (!leaf || leaf.by || leaf.sp !== L.sg.pub || room !== r || L.e !== e || !L.w || leaf.w.id !== L.w.id) return;
        L.cc = x.cc; L.vouchDp = '';
        return lockProve(r).then(function (ok) { if (ok && room === r) { lockSave(r); send(hiMsg(r)); lockBeat(r); renderRoom(); } });
      });
    }, function () { /* not for this */ });
  }
  function knock(r) {
    var L = r.lk, P = pass();
    if (L.busy || L.key) return;
    if (!P || !P.current()) { L.st = 'need'; renderRoom(); return; }
    var now = Date.now(), best = null, top = null;
    Object.keys(L.beacons).forEach(function (u) {
      var b = L.beacons[u];
      if (now - b.t > PEER_TTL * 2 || L.tried[u]) return;
      var d = !top ? 1 : (b.h - top.h) || (b.e - top.e) || (top.n - b.n);
      if (d > 0 || (d === 0 && Math.random() < 0.5)) { top = b; best = u; }
    });
    if (!best) {
      L.st = L.why ? 'refused' : 'wait'; renderRoom();
      // asked everyone and nobody answered (a lost message, a member still busy with the last knock): once more later
      if (!L.why) { clearTimeout(L.timer); L.timer = setTimeout(function () { if (room === r && !L.key && L.st === 'wait') { L.tried = Object.create(null); knock(r); } }, 2 * KNOCK_MS); }
      return;
    }
    L.busy = true; L.st = 'knock'; L.tried[best] = 1; renderRoom();
    var b = L.beacons[best];
    L.knockDp = b.dp;
    (L.sg ? Promise.resolve(L.sg) : RL().newSigner()).then(function (sg) {
      L.sg = sg;
      return P.token();
    }).then(function (jwt) {
      return RL().box(L.dh, b.dp, { jwt: jwt, sp: L.sg.pub });
    }).then(function (bx) {
      if (room !== r) return;
      sendLobby({ k: 'kq', to: best, dp: L.dh.pub, box: bx });
      clearTimeout(L.timer);
      L.timer = setTimeout(function () { if (room === r && !L.key) { L.busy = false; knock(r); } }, KNOCK_MS);
    }, function (e) {
      L.busy = false;
      if (room !== r) return;
      L.st = /login|400|401/.test(String(e && (e.message || e.status))) ? 'need' : 'refused';
      if (L.st === 'refused') L.why = 'check';
      renderRoom();
    });
  }
  // a member's answer: the room key, checked like a saved one, and a member chain for this browser's signing key
  function admitted(r, m) {
    var L = r.lk;
    if (L.key) { vouched(r, m); return; }
    if (!L.sg || typeof m.dp !== 'string' || m.dp !== L.knockDp) return;
    RL().unbox(L.dh, m.dp, m.box).then(function (x) {
      return adopt(r, x).then(function (ok) {
        if (!ok || room !== r) return;
        var me = pass() && pass().current();
        L.cc = Array.isArray(x.cc) ? x.cc : null; L.w = null;
        return lockProve(r).then(function (proven) {
          if (room !== r) return;
          clearTimeout(L.timer); L.busy = false;
          if (!proven || !me || !L.w || L.w.id !== me.id) {   // no chain for this browser: ask the next member
            dropKey(L); L.why = 'check'; knock(r); return;
          }
          lockSave(r);
          r.gotState = false;
          send(hiMsg(r, true)); lockBeat(r);
          renderRoom(); renderBar(); emitRoom();
        });
      });
    }, function () { /* not for this knock */ });
  }
  function refused(r, m) {
    var L = r.lk;
    if (L.key || L.st !== 'knock') return;
    L.why = ['no', 'token', 'old', 'check', 'ver'].indexOf(m.why) >= 0 ? m.why : 'check';
    clearTimeout(L.timer); L.busy = false;
    knock(r);   // the next member, or refused when everyone was asked
  }
  // a member checks a knock: CCP's signature on the login, the character's corporation and alliance, the list
  function admit(r, m) {
    var L = r.lk, R = RL(), now = Date.now();
    if (!L.key || L.dsE !== L.e || !L.cc || L.cc.length >= R.MAX_CERTS) return;   // only a member with a chain lets anyone in
    if (typeof m.dp !== 'string' || typeof m.box !== 'string' || m.box.length > 8000) return;
    if (now - L.knockT > 60e3) { L.knockT = now; L.knockN = 0; }
    if (++L.knockN > 20 || now - (L.knocks[m.u] || 0) < 4000) return;   // a flood of knocks costs ESI calls
    L.knocks[m.u] = now;
    var who = null, sp = '';
    R.unbox(L.dh, m.dp, m.box).then(function (x) {
      if (!x || typeof x.sp !== 'string' || x.sp.length > 200) throw new Error('ver');   // an app from before member chains
      sp = x.sp;
      return R.jwks().catch(function () { throw new Error('check'); }).then(function (keys) {
        return R.checkToken(x.jwt, keys, { clientId: window.WCSSO.CLIENT_ID, seen: L.seen });
      });
    }).then(function (c) {
      who = c;
      return R.affiliation([c.id]).catch(function () { throw new Error('check'); });
    }).then(function (aff) {
      var a = (aff || []).filter(function (x) { return x.character_id === who.id; })[0];
      if (!a) throw new Error('check');
      if (!R.allowed(L.list, a)) throw new Error('no');
      var w = { id: who.id, name: who.name, corp: a.corporation_id || 0, ally: a.alliance_id || 0 };
      return R.issue(L.sg, L.c10, L.e, sp, w).then(function (cert) {
        return R.box(L.dh, m.dp, { rk: L.rk, e: L.e, es: L.es, ch: L.ch, s: L.s, cc: L.cc.concat([cert]) });
      }).then(function (bx) {
        if (room === r) sendLobby({ k: 'kr', to: m.u, dp: L.dh.pub, box: bx });
      });
    }).catch(function (e) {
      var why = e && /^(no|token|old|used|check|ver)$/.test(e.message) ? e.message : null;
      if (why === 'used') why = 'old';
      if (why && room === r) sendLobby({ k: 'kn', to: m.u, why: why });
    });
  }
  // the owner changed the room key; this member is still on the list
  function rotated(r, m) {
    var L = r.lk;
    if (typeof m.dp !== 'string' || !L.dh) return;
    RL().unbox(L.dh, m.dp, m.box).then(function (x) {
      if (typeof x.e !== 'number' || (x.e <= L.e && !(Array.isArray(x.ch) && L.ch && x.ch.length > L.ch.length))) return;
      return adopt(r, x).then(function (ok) {
        if (!ok || room !== r) return;
        clearTimeout(L.timer); L.busy = false;   // it may have been knocking for the same key
        L.cc = Array.isArray(x.cc) ? x.cc : null;
        return lockProve(r).then(function () {
          if (room !== r) return;
          lockSave(r); send(hiMsg(r)); lockBeat(r); renderRoom(); renderBar();
        });
      });
    }, function () { /* not ours */ });
  }
  // a new list or a new owner, sent inside the room
  function lockUpdate(r, m) {
    var L = r.lk, R = RL();
    if (!L.key || !Array.isArray(m.ch) || !R.extends(L.ch, m.ch)) return;
    R.checkChain(L.c10, m.ch).then(function (owner) {
      return (m.k === 'ls' ? R.checkList(L.c10, owner, m.s) : Promise.resolve(null)).then(function (list) {
        if (room !== r) return;
        var was = isOwner(L), handed = m.ch.length > L.ch.length;
        L.ch = m.ch; L.owner = owner;
        if (list && (!L.list || handed || list.v > L.list.v)) { L.list = list; L.s = m.s; }
        lockSave(r); renderRoom();
        if (was || !isOwner(L)) return;
        // handed the room: the list gets this browser's signature (under the last owner's it no longer checks and nobody
        // could come in), then everyone a new key, as member chains now start here
        return R.signList(L.c10, L.sg, Object.assign({}, L.list, { v: L.list.v + 1 })).then(function (s) {
          if (room !== r || !isOwner(L)) return;
          L.list = s.list; L.s = s; lockSave(r);
          return audit(r, true);
        });
      });
    }, function () { /* forged */ });
  }
  function emitRoom() { roomSubs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } }); }

  // ---------- owner: list, key change, handover ----------
  function setList(r, list, removed) {
    var L = r.lk, R = RL();
    list.v = (L.list ? L.list.v : 0) + 1;
    return R.signList(L.c10, L.sg, list).then(function (s) {
      if (room !== r) return;
      L.list = s.list; L.s = s; lockSave(r);
      send({ k: 'ls', s: s, ch: L.ch });
      renderRoom();
      if (removed) return audit(r, true);
    });
  }
  // members in the room checked again on ESI; anyone who no longer fits (or force: someone was taken off the list,
  // and may hold the key while away) gets left out of a new room key
  function audit(r, force) {
    // a member counts only with a checked chain for this epoch; one still being checked is left for the next round
    var L = r.lk, R = RL(), peers = Object.keys(r.peers).map(function (u) { return { u: u, p: r.peers[u] }; }).filter(function (x) { return !x.p.pend; });
    // the owner signs only for names it checked itself: someone let in by a member knocks again (they do so by themselves)
    var ok = peers.filter(function (x) { return x.p.w && x.p.dp && x.p.sp && x.p.pe === L.e && !x.p.by; });
    return R.affiliation(ok.map(function (x) { return x.p.w.id; })).then(function (aff) {
      var by = {};
      (aff || []).forEach(function (a) { by[a.character_id] = a; });
      var keep = ok.filter(function (x) { return R.allowed(L.list, by[x.p.w.id]); });
      if (keep.length < peers.length || force) return rotate(r, keep);
    }, function () { if (force) return rotate(r, ok.filter(function (x) { return R.allowed(L.list, { character_id: x.p.w.id, corporation_id: x.p.w.corp, alliance_id: x.p.w.ally }); })); });
  }
  function rotate(r, keep) {
    var L = r.lk, R = RL(), rk = R.newRoomKey(), e = L.e + 1;
    return R.keyId(rk).then(function (rid) {
      return R.sign(L.sg, { room: L.c10, e: e, rid: rid }).then(function (sig) {
        var es = { e: e, rid: rid, sig: sig };
        return Promise.all(keep.map(function (k) {   // each member gets a chain of one, straight from the owner
          return R.issue(L.sg, L.c10, e, k.p.sp, k.p.w).then(function (cert) {
            return R.box(L.dh, k.p.dp, { rk: rk, e: e, es: es, ch: L.ch, s: L.s, cc: [cert] });
          }).then(function (bx) { sendLobby({ k: 'rk', to: k.u, dp: L.dh.pub, box: bx }); });
        })).then(function () { return R.roomKey(rk); }).then(function (key) {
          if (room !== r) return;
          L.key = key; L.rk = rk; L.e = e; L.es = es;
          var stay = {};
          keep.forEach(function (k) { stay[k.u] = 1; });
          Object.keys(r.peers).forEach(function (u) { if (!stay[u]) delete r.peers[u]; });
          L.note = t('lock.rotated');
          setTimeout(function () { if (r.lk && r.lk.note === t('lock.rotated')) { r.lk.note = ''; renderRoom(); } }, 8000);
          return lockProve(r).then(function () {
            if (room !== r) return;
            lockSave(r); send(hiMsg(r)); lockBeat(r); renderRoom(); renderBar(); api.redraw();
          });
        });
      });
    });
  }
  function give(r, u) {
    var L = r.lk, p = r.peers[u];
    if (!isOwner(L) || !p || !p.sp) return;
    if (!window.confirm(t('lock.giveAsk', p.w ? p.w.name : p.n))) return;
    RL().handover(L.c10, L.ch, L.sg, p.sp).then(function (ch) {
      if (room !== r) return;
      L.ch = ch; L.owner = p.sp; lockSave(r);
      send({ k: 'ow', ch: ch });
      renderRoom();
    });
  }
  function addEntry(r, kind, name) {
    var L = r.lk, R = RL();
    name = String(name || '').trim();
    if (!name || !isOwner(L)) return;
    var field = { p: 'characters', c: 'corporations', a: 'alliances' }[kind];
    flashMsg('');
    R.lookup([name]).then(function (got) {
      var hit = ((got && got[field]) || []).filter(function (x) { return String(x.name).toLowerCase() === name.toLowerCase(); })[0];
      if (!hit) { flashMsg(t('lock.notFound', name)); return; }
      var l = JSON.parse(JSON.stringify(L.list));
      if (l[kind].indexOf(hit.id) < 0) l[kind].push(hit.id);
      l.n[hit.id] = hit.name;
      return setList(r, l, false);
    }, function () { flashMsg(t('lock.why.check')); });
  }
  function dropEntry(r, kind, id) {
    var L = r.lk;
    if (!isOwner(L)) return;
    var l = JSON.parse(JSON.stringify(L.list));
    l[kind] = l[kind].filter(function (x) { return x !== id; });
    delete l.n[id];
    setList(r, l, true);
  }
  // a new locked room: this browser's signing key is the first owner and the code is its hash
  function createLocked(name, relay) {
    var R = RL(), P = pass(), me = P && P.current(), sg, code;
    if (!me) return Promise.reject(new Error('login'));
    flashMsg(t('lock.making'));
    return R.newSigner().then(function (k) { sg = k; return R.codeOf(sg.pub); }).then(function (c10) {
      code = 'L' + c10;
      return P.token().then(function (jwt) {   // also proves this browser can check logins (CCP's keys reachable)
        return R.jwks().then(function (keys) { return R.checkToken(jwt, keys, { clientId: window.WCSSO.CLIENT_ID }); });
      });
    }).then(function (who) {
      return R.affiliation([who.id]).then(function (aff) {
        var a = aff[0] || {};
        return R.names([a.corporation_id].filter(Boolean)).then(function (nm) {
          var n = {};
          n[who.id] = who.name;
          (nm || []).forEach(function (x) { n[x.id] = x.name; });
          var list = { v: 1, p: [who.id], c: a.corporation_id ? [a.corporation_id] : [], a: [], n: n };
          var rk = R.newRoomKey(), c10 = code.slice(1);
          return Promise.all([R.signList(c10, sg, list), R.keyId(rk)]).then(function (y) {
            return R.sign(sg, { room: c10, e: 0, rid: y[1] }).then(function (sig) {
              var all = locks();
              all[code] = { rk: rk, e: 0, es: { e: 0, rid: y[1], sig: sig }, ch: R.genesis(sg.pub), s: y[0], sg: sg.jwk,
                w: { id: who.id, name: who.name, corp: a.corporation_id || 0, ally: a.alliance_id || 0 }, t: Date.now() };
              api.save('roomLocks', all);
              join(code, name, relay);
            });
          });
        });
      });
    }).catch(function (e) { flashMsg(t('lock.makeFail', t(/login|400|401/.test(String(e && e.message)) ? 'lock.why.token' : 'lock.why.check'))); throw e; });
  }
  // the room pass login; on the web the page leaves and comes back with the hash set here
  function passLogin(hash) {
    var P = pass();
    if (!P) return;
    if (hash) {
      try { sessionStorage.setItem(GO, JSON.stringify({ h: hash, t: Date.now() })); } catch (e) { /* storage off: the join button is there */ }
      try { history.replaceState(history.state, '', location.pathname + location.search + hash); } catch (e) { location.hash = hash; }
    }
    P.login().then(function () { goOn(); }, function () { /* the page left, or the login was closed */ });
  }
  // The hash alone never joins or makes a room: anyone can write it into a link, and joining a locked room shows this
  // character's login to a member there. It counts once, in the tab whose own login button wrote it
  var GO = 'wcmap:roomGo', GO_MS = 30 * 60e3;
  function asked(h) {
    var x = null;
    try { x = JSON.parse(sessionStorage.getItem(GO) || 'null'); } catch (e) { /* none */ }
    return !!x && x.h === h && Date.now() - x.t >= 0 && Date.now() - x.t < GO_MS;
  }
  // after a room pass login: carry on with what the hash asked (join a locked room, make one)
  function goOn() {
    var P = pass();
    if (/[#&](go|newlock)=1/.test(location.hash || '') && !asked(location.hash)) { clearGo(); renderRoom(); return; }
    if (!P || !P.current()) return;   // still on the way back from the login
    var h = location.hash || '', m = /[#&]room=([A-Za-z0-9-]{10,15})/.exec(h);
    if (/[#&]go=1/.test(h) && m) {
      clearGo();
      var code = normCode(m[1]);
      if (room && room.code === code && room.lk) { room.lk.st = 'wait'; sendLobby({ k: 'kh' }); knock(room); renderRoom(); }
      else if (!room && okCode(code)) join(code, myName(), pendingRelay);
    } else if (/[#&]newlock=1/.test(h) && !room) {
      clearGo();
      createLocked(myName(), savedRelay()).catch(function () { /* shown */ });
    } else if (room && room.lk && room.lk.st === 'need') { room.lk.st = 'wait'; sendLobby({ k: 'kh' }); renderRoom(); }
    else renderRoom();
  }
  function clearGo() {
    try { sessionStorage.removeItem(GO); } catch (e) { /* none */ }
    var h = (location.hash || '').replace(/[#&](go|newlock)=1/g, '').replace(/^&/, '#');
    try { history.replaceState(history.state, '', location.pathname + location.search + (h === '#' ? '' : h)); } catch (e) { /* file */ }
  }
  var KINDS = ['p', 'c', 'a'];
  function lockHtml(r) {
    var L = r.lk, own = isOwner(L), P = pass(), me = P && P.current(), h = '';
    h += '<p class="dr-state dr-lk-' + L.st + '">' + esc(L.st === 'refused' ? t('lock.st.refused', t('lock.why.' + (L.why || 'check'))) : t('lock.st.' + L.st)) + '</p>';
    if (L.note) h += '<p class="dr-msg">' + esc(L.note) + '</p>';
    if (L.st === 'need' || L.st === 'refused') {
      h += '<button type="button" class="mbtn dr-main" data-ra="passLogin">' + esc(me ? t('lock.change') : t('lock.login')) + '</button>';
      if (L.st === 'refused') h += '<button type="button" class="mbtn" data-ra="reknock">' + esc(t('room.retry')) + '</button>';
    }
    if (me) h += '<p class="note">' + esc(t('lock.pass', me.name)) + '</p>';
    if (L.list) {
      var n = KINDS.reduce(function (a, k) { return a + L.list[k].length; }, 0);
      h += '<details class="dr-adv dr-allow"' + (own ? ' open' : '') + '><summary>' + esc(t('lock.list', n)) + '</summary><ul class="dr-people">';
      KINDS.forEach(function (k) {
        L.list[k].forEach(function (id) {
          h += '<li><span class="dr-kind">' + esc(t('lock.kind.' + k)) + '</span><span class="dr-nm">' + esc(L.list.n[id] || String(id)) + '</span>' +
            (own ? '<button type="button" class="mbtn dr-x" data-ra="drop" data-k="' + k + '" data-id="' + id + '" aria-label="' + esc(t('lock.remove')) + '" title="' + esc(t('lock.remove')) + '">×</button>' : '') + '</li>';
        });
      });
      h += '</ul>';
      if (own) {
        h += '<div class="dr-join dr-add"><select id="drKind">' + KINDS.map(function (k) { return '<option value="' + k + '"' + (k === 'c' ? ' selected' : '') + '>' + esc(t('lock.kind.' + k)) + '</option>'; }).join('') + '</select>' +
          '<input id="drAdd" maxlength="40" autocomplete="off" spellcheck="false" placeholder="' + esc(t('lock.addPh')) + '">' +
          '<button type="button" class="mbtn" data-ra="add">' + esc(t('lock.add')) + '</button></div>';
      } else h += '<p class="note">' + esc(t('lock.ownerOnly')) + '</p>';
      h += '</details>';
    }
    return h;
  }

  // ---------- online counter ----------
  // Each open page sends its browser session's random id every 30 s to one of 16 shard topics; the count is the ids seen in the last 75 s.
  // Above SAMPLE_HI ids a page listens to half as many shards (down to one) and scales the count up; below SAMPLE_LO
  // it listens to twice as many. Shards subscribed less than ONLINE_WARM ago stay out of the estimate.
  // Older versions send to one legacy topic, which is always counted in full. Opting out sends nothing.
  var ONLINE_LEGACY = 'catseye/v1/online', ONLINE_SHARD = 'catseye/v1/on/', SHARDS = 16;
  var ONLINE_MS = 30000, ONLINE_TTL = 75000, ONLINE_WARM = 35000, SAMPLE_HI = 96, SAMPLE_LO = 24;
  // the topics are public: a flood of made-up ids is capped and counted at most once a second
  var ONLINE_MAX_SEEN = 4000, ONLINE_REPORT_MS = 1000;
  // anonymous usage line next to the counter: the same random id, page language, version, web or app
  var STATS_TOPIC = 'catseye/v1/st', STATS_MS = 180000, STATS_TTL = 200000;
  var STAT_RE = /^([a-z0-9]{10}) ([a-z]{2}) (\d{1,3}\.\d{1,3}\.\d{1,3}) (web|app)$/;
  var online = null;
  function onlineBrokers() { var b = okRelay(api.load('onlineBroker', '')); return b ? [b] : BROKERS; }
  function shardsAt(o, lv) {   // shards sharing the low lv bits of this page's shard
    var mask = (1 << lv) - 1, out = [];
    for (var s = 0; s < SHARDS; s++) if ((s & mask) === (o.shard & mask)) out.push(s);
    return out;
  }
  function filtersAt(o, lv) { return lv ? shardsAt(o, lv).map(function (s) { return ONLINE_SHARD + s.toString(16); }) : [ONLINE_SHARD + '+']; }
  function shardOf(topic) {   // -1 legacy topic, 0-15 shard, null anything else
    if (topic === ONLINE_LEGACY) return -1;
    var x = topic.indexOf(ONLINE_SHARD) === 0 ? topic.slice(ONLINE_SHARD.length) : '';
    return /^[0-9a-f]$/.test(x) ? parseInt(x, 16) : null;
  }
  // Subscribe to both public relays. Publish each beat just once, preferring the first live relay.
  // Each listener retries independently. A stale socket must never write into a new connection.
  function relayPool(prefix, filters, receive, changed) {
    var active = true, links = onlineBrokers().map(function (url) {
      return { url: url, live: false, tries: 0, since: 0, retry: 0, mq: null };
    });
    function connect(link) {
      clearTimeout(link.retry);
      var mq = mqtt(link.url, prefix + rnd(10), filters(), function (bytes, topic) {
        if (active && link.mq === mq && link.live) receive(bytes, topic, link);
      }, function (state) {
        if (!active || link.mq !== mq) return;
        link.live = state === 'live';
        link.since = link.live ? Date.now() : 0;
        if (link.live) link.tries = 0;
        else {
          link.mq = null;
          link.retry = setTimeout(function () { if (active) connect(link); }, Math.min(120000, 4000 * ++link.tries));
        }
        changed(link);
      }, true);
      link.mq = mq;
    }
    function close(link) {
      clearTimeout(link.retry);
      var mq = link.mq;
      link.live = false; link.mq = null; link.since = 0;
      if (mq) mq.close();
    }
    links.forEach(connect);
    return {
      links: links,
      ready: function () { return links.filter(function (l) { return l.live; }); },
      reconnect: function () { if (active) links.forEach(function (l) { close(l); connect(l); }); },
      stop: function () { active = false; links.forEach(close); }
    };
  }
  // Keep the session ID in memory. Same-origin tabs agree on the oldest open session, even on simultaneous starts.
  // A different MQTT client ID per socket prevents the broker from evicting another tab.
  function shareSession(o) {
    try { o.channel = new BroadcastChannel('wcmap:online:v1'); } catch (e) { return; }
    o.announce = function (kind) {
      o.channel.postMessage({ kind: kind, tab: o.tab, id: o.me, born: o.born, shard: o.shard });
    };
    o.channel.onmessage = function (ev) {
      var m = ev.data;
      if (online !== o || !m || !/^[a-z0-9]{10}$/.test(m.id) || !/^[a-z0-9]{10}$/.test(m.tab) ||
          !Number.isFinite(m.born) || !Number.isInteger(m.shard) || m.shard < 0 || m.shard >= SHARDS) return;
      if (m.kind === 'bye') { delete o.peers[m.tab]; return; }
      if (m.kind !== 'hello' && m.kind !== 'here') return;
      o.peers[m.tab] = Date.now();
      if (m.born < o.born || (m.born === o.born && m.id < o.me)) {
        var old = o.me;
        if (o.sender) onlineLeave(o);
        delete o.seen[old];
        o.me = m.id; o.born = m.born; o.shard = m.shard; o.statAt = 0;
        if (o.lv) onlineLevel(o, 0);
        if (o.sender) onlineBeat(o);
      }
      if (m.kind === 'hello') o.announce('here');
    };
    o.announce('hello');
  }
  function startOnline(cb) {
    if (online || !api.canNet || api.load('noCount', false) === true) return;
    var b = new Uint8Array(1);
    crypto.getRandomValues(b);
    var o = online = { me: rnd(10), tab: rnd(10), born: Date.now(), peers: Object.create(null),
      shard: b[0] & (SHARDS - 1), lv: 0, subs: {}, seen: Object.create(null), nSeen: 0, soon: 0,
      cb: cb, moved: 0, sender: null, lastBeat: Date.now(), statAt: 0 };
    shardsAt(o, 0).forEach(function (s) { o.subs[s] = 0; });
    shareSession(o);
    o.pool = relayPool('ce-o-', function () { return [ONLINE_LEGACY].concat(filtersAt(o, o.lv)); }, function (bytes, topic) {
      var s = shardOf(topic);
      if (s === null || bytes.length > 11) return;
      var id = new TextDecoder().decode(bytes);
      if (/^-[a-z0-9]{10}$/.test(id)) {
        if (o.seen[id.slice(1)]) { delete o.seen[id.slice(1)]; o.nSeen--; onlineSoon(o); }
        return;
      }
      if (!/^[a-z0-9]{10}$/.test(id)) return;
      if (!o.seen[id] && o.nSeen >= ONLINE_MAX_SEEN) return;
      if (!o.seen[id]) o.nSeen++;
      o.seen[id] = [Date.now(), s]; onlineSoon(o);
    }, function (link) {
      var live = o.pool.ready();
      if (link.live) {
        if (live.length === 1) Object.keys(o.subs).forEach(function (s) { o.subs[s] = link.since; });
        clearTimeout(link.warm);
        link.warm = setTimeout(function () { if (online === o) onlineReport(); }, ONLINE_WARM);
      }
      if (o.sender !== live[0]) {
        o.sender = live[0];
        if (o.sender) onlineBeat(o);
      }
      onlineReport();
    });
    function resume() {
      if (online !== o || document.hidden) return;
      if (api.load('noCount', false) === true) { stopOnline(true); return; }
      if (!o.pool.ready().length || Date.now() - o.lastBeat > ONLINE_TTL || (o.hiddenAt && Date.now() - o.hiddenAt > ONLINE_TTL)) {
        o.sender = null; o.lastBeat = Date.now(); o.pool.reconnect();
      } else onlineBeat(o);
      o.hiddenAt = 0;
      onlineReport();
    }
    function visibility() {
      if (document.hidden) o.hiddenAt = Date.now();
      else resume();
    }
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('online', resume);
    o.unbind = function () {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('online', resume);
    };
    o.timer = setInterval(function () {
      if (!document.hidden && Date.now() - o.lastBeat > ONLINE_TTL) resume();
      else onlineBeat(o);
    }, ONLINE_MS);
    onlineReport();
  }
  function onlineBeat(o) {
    // A sibling tab may have opted out before the storage event reaches this page.
    if (online !== o) return;
    if (api.load('noCount', false) === true) { stopOnline(true); return; }
    o.lastBeat = Date.now();
    if (o.announce) o.announce('here');
    Object.keys(o.peers).forEach(function (k) { if (o.lastBeat - o.peers[k] > ONLINE_TTL) delete o.peers[k]; });
    if (!o.sender) return;
    var mq = o.sender.mq;
    mq.pub(utf8(o.me), ONLINE_SHARD + o.shard.toString(16));
    if (api.stat && (!o.statAt || Date.now() - o.statAt >= STATS_MS)) {
      var line = o.me + ' ' + api.stat();
      if (STAT_RE.test(line)) { mq.pub(utf8(line), STATS_TOPIC); o.statAt = Date.now(); }
    }
    o.seen[o.me] = [Date.now(), o.shard];
    onlineReport();
  }
  function onlineLevel(o, lv) {
    var now = Date.now(), before = filtersAt(o, o.lv), after = filtersAt(o, lv), subs = {};
    o.pool.ready().forEach(function (link) {
      link.mq.sub(after.filter(function (f) { return before.indexOf(f) < 0; }));
      link.mq.unsub(before.filter(function (f) { return after.indexOf(f) < 0; }));
    });
    shardsAt(o, lv).forEach(function (s) { subs[s] = s in o.subs ? o.subs[s] : now; });
    o.subs = subs; o.lv = lv; o.moved = now;
  }
  function round2(n) {   // two significant digits for estimates
    if (n < 100) return Math.round(n);
    var p = Math.pow(10, Math.floor(Math.log(n) / Math.LN10) - 1);
    return Math.round(n / p) * p;
  }
  function onlineSoon(o) {
    if (!o.soon) o.soon = setTimeout(function () { o.soon = 0; if (online === o) onlineReport(); }, ONLINE_REPORT_MS);
  }
  function onlineReport() {
    var o = online;
    if (!o) return;
    var now = Date.now(), legacy = 0, per = {}, keys = Object.keys(o.subs).map(Number);
    Object.keys(o.seen).forEach(function (k) {
      var e = o.seen[k];
      if (now - e[0] > ONLINE_TTL || (e[1] >= 0 && !(e[1] in o.subs))) delete o.seen[k];
      else if (e[1] < 0) legacy++;
      else per[e[1]] = (per[e[1]] || 0) + 1;
    });
    o.nSeen = Object.keys(o.seen).length;
    var warm = keys.filter(function (s) { return o.subs[s] && now - o.subs[s] >= ONLINE_WARM; });
    var ready = o.pool.ready().filter(function (link) { return now - link.since >= ONLINE_WARM; });
    if (!ready.length || !warm.length) { o.cb(null, false); return; }
    var use = warm, sample = 0, got = 0;
    keys.forEach(function (s) { sample += per[s] || 0; });
    use.forEach(function (s) { got += per[s] || 0; });
    var approx = use.length < SHARDS, n = legacy + (approx ? round2(got * SHARDS / use.length) : got);
    if (warm.length === keys.length && now - o.moved >= ONLINE_WARM) {
      if (sample > SAMPLE_HI && o.lv < 4) onlineLevel(o, o.lv + 1);
      else if (sample < SAMPLE_LO && o.lv > 0) onlineLevel(o, o.lv - 1);
    }
    o.cb(n, approx || ready.length < o.pool.links.length);
  }
  function onlineLeave(o) {
    if (api.load('noCount', false) === true) return;
    var bye = utf8('-' + o.me);
    o.pool.ready().forEach(function (link) {
      link.mq.pub(bye, ONLINE_SHARD + o.shard.toString(16));
      if (o.statAt) link.mq.pub(bye, STATS_TOPIC);
    });
  }
  function stopOnline(optedOut) {
    var o = online;
    if (!o) return;
    online = null;
    clearInterval(o.timer); clearTimeout(o.soon);
    o.unbind();
    if (o.channel) { o.announce('bye'); o.channel.close(); }
    if (!optedOut && !Object.keys(o.peers).length) onlineLeave(o);
    o.pool.links.forEach(function (link) { clearTimeout(link.warm); });
    o.pool.stop();
  }

  // Deduplicate the 3-minute usage reports across relays. Per-relay counts can overlap after failover.
  function watchStats(cb) {
    if (!api || !api.canNet) return function () {};
    var seen = Object.create(null), n = 0;
    function report() {
      var now = Date.now(), rows = [];
      var relays = pool.links.map(function (link) { return { name: host(link.url), live: link.live, count: 0 }; });
      Object.keys(seen).forEach(function (k) {
        var entry = seen[k];
        if (now - entry.at > STATS_TTL) { delete seen[k]; n--; return; }
        rows.push(entry.row);
        relays.forEach(function (r, i) { if (now - entry.times[i] <= STATS_TTL) r.count++; });
      });
      cb({ live: pool.ready().length > 0, rows: rows, relays: relays });
    }
    var pool = relayPool('ce-a-', function () { return [STATS_TOPIC]; }, function (bytes, topic, link) {
      if (topic !== STATS_TOPIC || bytes.length > 40) return;
      var s = new TextDecoder().decode(bytes);
      if (/^-[a-z0-9]{10}$/.test(s)) {
        if (seen[s.slice(1)]) { delete seen[s.slice(1)]; n--; }
        return;
      }
      var m = STAT_RE.exec(s);
      if (!m) return;
      var entry = seen[m[1]];
      if (!entry) {
        if (n >= ONLINE_MAX_SEEN) return;
        entry = seen[m[1]] = { times: [] }; n++;
      }
      entry.at = Date.now(); entry.row = m.slice(2); entry.times[pool.links.indexOf(link)] = entry.at;
    }, report);
    var tick = setInterval(report, 5000);
    return function () { clearInterval(tick); pool.stop(); };
  }

  // ---------- public ----------
  function init(a) {
    api = a;
    var saved = api.load('draw', []);
    st.local = Array.isArray(saved) ? saved.map(clean).filter(Boolean) : [];
    st.color = okColor(api.load('drawColor', '')) || COLORS[0];
    st.open = api.load('drawOpen', false) === true;
    var bar = document.createElement('div');
    bar.className = 'draw-bar'; bar.id = 'drawBar';
    api.toolbarHost.appendChild(bar);
    bar.addEventListener('click', onBar);
    var box = document.createElement('div');
    box.className = 'draw-room'; box.id = 'drawRoom'; box.hidden = true;
    api.stage.appendChild(box);
    box.addEventListener('click', onRoom);
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.id === 'drCode') { e.preventDefault(); onRoom({ target: box.querySelector('[data-ra="join"]') }); }
      if (e.key === 'Enter' && e.target.id === 'drAdd') { e.preventDefault(); onRoom({ target: box.querySelector('[data-ra="add"]') }); }
    });
    box.addEventListener('change', function (e) {
      if (e.target.id === 'drLock') { api.save('drawLockMake', e.target.checked); api.save('drawName', String($('drName').value || '').trim().slice(0, 24)); renderRoom(); }
    });
    if (window.WCSSO) window.WCSSO.on(function () { goOn(); });
    if (window.WCSSO && window.WCSSO.onMember) window.WCSSO.onMember(function () { if (room && room.lk) { renderRoom(); api.redraw(); } });
    document.addEventListener('keydown', onKey);
    var chip = $('roomChip');
    if (chip && api.canNet) chip.addEventListener('click', function () { if ($('drawRoom').hidden || !box.getClientRects().length) openRoom(); else $('drawRoom').hidden = true; });
    window.addEventListener('beforeunload', function () { leave(true); });
    setInterval(function () { if (online) onlineReport(); }, 15000);
    if (/[#&]newlock=1/.test(location.hash || '') && api.canNet) { st.open = true; box.hidden = false; setTimeout(goOn, 0); }
    if (invited()) { st.open = true; box.hidden = false; if (/[#&]go=1/.test(location.hash || '')) setTimeout(goOn, 0); }
    window.addEventListener('hashchange', function () { if (!room && !/[#&]go=1/.test(location.hash || '') && invited()) openRoom(); });
    renderBar(); renderRoom();
  }
  // an invitation in the address: the code goes into the window, joining stays a press of the button
  function invited() {
    var m = /[#&]room=([A-Za-z0-9-]{10,15})/.exec(location.hash || ''), rl = /[#&]relay=([^&]+)/.exec(location.hash || '');
    if (!m || !api.canNet) return false;
    pendingCode = fmtCode(normCode(m[1]));
    try { pendingRelay = rl ? okRelay(decodeURIComponent(rl[1])) : ''; } catch (e) { pendingRelay = ''; }
    return true;
  }
  function setLang() { renderBar(); renderRoom(); }
  window.WCDraw = { init: init, active: active, down: down, move: move, up: up, hover: hover, paint: paint, setLang: setLang,
    startOnline: startOnline, stopOnline: stopOnline, watchStats: watchStats, statsWindow: STATS_MS, openRoom: openRoom, canRoom: function () { return !!(api && api.canNet); },
    clear: askClear, count: function () { return shapes().length; },
    roomLive: function () { return !!room && room.st === 'live' && (!room.lk || !!room.lk.key); },
    inRoom: function () { return !!room; },
    plain: function (v) { if (v == null) return plainMe(); api.save('roomPlain', !!v); if (room && room.lk) { send(hiMsg(room)); renderRoom(); } }, invited: function () { return !!pendingCode; },
    roomRelay: function () { return host(brokers()[0]); },
    roomSend: function (c) { send({ k: 'ch', c: c }); },
    onRoomMsg: function (f) { msgSubs.push(f); }, onRoom: function (f) { roomSubs.push(f); },
    _state: function () { return { shapes: shapes().length, tool: st.tool, room: room ? { st: room.st, peers: Object.keys(room.peers).length, code: room.code, cursors: Object.keys(room.peers).filter(function (u) { return !!room.peers[u].cur; }).length } : null }; },
    _test: { clean: clean, packet: packet, strField: strField, prepare: prepare, seal: seal, unseal: unseal, normCode: normCode, fmtCode: fmtCode, okRelay: okRelay,
      online: function () { return online && { lv: online.lv, shard: online.shard, subs: Object.keys(online.subs).length, seen: Object.keys(online.seen).length }; },
      okCode: okCode, lockState: lockState } };
})();
