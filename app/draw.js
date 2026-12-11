/* Drawing on the map and shared rooms.
   Shapes are stored in map units so they follow pan and zoom; lines and arrows snap to systems; solo drawings
   stay in localStorage (wcmap:draw). Rooms run over a public MQTT relay. Each message is AES-GCM encrypted with a key
   derived from the room code (PBKDF2) and the topic is a hash of the code. The relay keeps nothing; a newcomer gets
   the shapes from someone in the room. map.js calls init(api), forwards pointer events and calls paint(ctx). */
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
  function fmtCode(c) { return c.slice(0, 5) + '-' + c.slice(5); }
  function normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function okRelay(u) { return typeof u === 'string' && /^wss:\/\/[^\s"'<>]+$|^ws:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[^\s"'<>]*)?$/.test(u) ? u : ''; }
  function savedRelay() { return okRelay(api.load('drawBroker', '')); }
  function roomLink() { return api.webUrl + '#room=' + fmtCode(room.code) + (room.relay ? '&relay=' + encodeURIComponent(room.relay) : ''); }
  function brokers() { var b = (room && room.relay) || savedRelay(); return b ? [b] : BROKERS; }
  function host(u) { return String(u).replace(/^wss?:\/\//, '').replace(/[:/].*$/, ''); }
  var roomSubs = [], msgSubs = [];
  function renderRoom() {
    renderChip();
    roomSubs.forEach(function (f) { try { f(); } catch (e) { /* listener */ } });
    var box = $('drawRoom');
    if (!box || box.hidden) return;
    var h = '<div class="dr-head"><span>' + esc(t('room.title')) + '</span><button type="button" class="win-x" data-ra="close" aria-label="' + esc(t('close')) + '"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>';
    if (!room) {
      h += '<label class="dr-field"><span>' + esc(t('room.name')) + '</span><input id="drName" maxlength="24" value="' + esc(myName()) + '"></label>' +
        '<button type="button" class="mbtn dr-main" data-ra="create">' + esc(t('room.create')) + '</button>' +
        '<div class="dr-join"><input id="drCode" maxlength="13" autocomplete="off" spellcheck="false" placeholder="' + esc(t('room.codePh')) + '" value="' + esc(pendingCode) + '">' +
        '<button type="button" class="mbtn" data-ra="join">' + esc(t('room.join')) + '</button></div>' +
        '<p class="dr-msg" id="drMsg"></p>' +
        '<p class="note">' + esc(t('room.note', host(brokers()[0]))) + '</p>' +
        '<details class="dr-adv"' + (pendingRelay || savedRelay() ? ' open' : '') + '><summary>' + esc(t('room.relay')) + '</summary>' +
        '<input id="drRelay" spellcheck="false" autocomplete="off" placeholder="wss://relay.example.com/mqtt" value="' + esc(pendingRelay || savedRelay()) + '">' +
        '<p class="note">' + esc(t('room.relayNote')) + '</p></details>';
    } else {
      var people = [{ n: room.me.n + ' (' + t('room.you') + ')', c: room.me.c }].concat(Object.keys(room.peers).map(function (u) { return room.peers[u]; }));
      h += '<div class="dr-code"><span>' + esc(t('room.code')) + '</span><b>' + esc(fmtCode(room.code)) + '</b></div>' +
        '<div class="dr-row"><button type="button" class="mbtn" data-ra="copyCode">' + esc(t('room.copyCode')) + '</button>' +
        '<button type="button" class="mbtn" data-ra="copyLink">' + esc(t('room.copyLink')) + '</button></div>' +
        '<p class="dr-state dr-' + room.st + '">' + esc(t('room.' + room.st, host(room.url || ''))) + '</p>' +
        (room.st === 'fail' ? '<button type="button" class="mbtn" data-ra="retry">' + esc(t('room.retry')) + '</button>' : '') +
        '<div class="dr-sub">' + esc(t('room.people', people.length)) + '</div><ul class="dr-people">' + people.map(function (p) {
          return '<li><span class="dr-dot" style="background:' + esc(p.c) + '"></span>' + esc(p.n) + '</li>';
        }).join('') + '</ul>' +
        '<p class="note">' + esc(t('room.board')) + '</p>' +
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
      api.save('drawBroker', relay);
      var code = a === 'create' ? rnd(10, CODE_CHARS) : normCode($('drCode').value);
      if (code.length !== 10) { flashMsg(t('room.bad')); return; }
      join(code, $('drName').value, relay);
    }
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
      sub.digest('SHA-256', enc.encode('catseye-topic-v1:' + code)).then(function (h) { return 'catseye/v1/' + hex(new Uint8Array(h)).slice(0, 32); })
    ]).then(function (r) { return { key: r[0], topic: r[1] }; });
  }
  function seal(r, obj) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, r.key, new TextEncoder().encode(JSON.stringify(obj))).then(function (ct) {
      var out = new Uint8Array(12 + ct.byteLength);
      out.set(iv); out.set(new Uint8Array(ct), 12);
      return out;
    });
  }
  function unseal(r, bytes) {
    if (bytes.length < 29) return Promise.reject(new Error('short'));
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, r.key, bytes.slice(12)).then(function (pt) {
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
  function mqtt(url, clientId, topics, onMsg, onState) {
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
    ws.onmessage = function (ev) { buf = join_([buf, new Uint8Array(ev.data)]); parse(); };
    ws.onclose = function () {
      clearInterval(pinger); clearTimeout(timer);
      if (!closed) { closed = true; onState(ready ? 'lost' : 'fail'); }
    };
    function parse() {
      while (buf.length >= 2) {
        var mul = 1, len = 0, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while ((b & 128) && i < 5);
        if (buf.length < i + len) return;
        var head = buf[0], type = head >> 4, body = buf.slice(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) {   // CONNACK
          if (body[1] === 0) ws.send(subPacket(list));
          else { closed = true; ws.close(); onState('fail'); }
        } else if (type === 9 && !ready) {   // first SUBACK
          ready = true; clearTimeout(timer);
          pinger = setInterval(function () { if (ws.readyState === 1) ws.send(new Uint8Array([0xC0, 0])); }, 25000);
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
    var me = { u: rnd(10), n: String(name || '').trim().slice(0, 24) || myName(), c: COLORS[Math.floor(Math.random() * COLORS.length)] };
    api.save('drawName', me.n);
    room = { code: code, me: me, peers: {}, shapes: [], st: 'connecting', bi: 0, mq: null, gotState: false, waiting: {}, url: '', relay: relay || '' };
    st.mine = [];
    pendingCode = ''; pendingRelay = '';
    if (!st.open) { st.open = true; api.save('drawOpen', true); }
    renderBar(); renderRoom(); api.redraw();
    var r = room;
    prepare(code).then(function (k) { if (room !== r) return; r.key = k.key; r.topic = k.topic; connect(); },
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
      unseal(r, bytes).then(handle, function () { /* not ours or broken */ });
    }, function (s) {
      if (room !== r) return;
      if (s === 'live') {
        r.st = 'live'; r.tries = 0;
        send({ k: 'hi', n: r.me.n, c: r.me.c, first: !r.gotState });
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
    send({ k: 'hi', n: r.me.n, c: r.me.c });
    var now = Date.now(), gone = false;
    Object.keys(r.peers).forEach(function (u) { if (now - r.peers[u].last > PEER_TTL) { delete r.peers[u]; gone = true; } });
    if (gone) { renderRoom(); renderBar(); api.redraw(); }
  }
  // parting: the bye still goes out after room is cleared
  function send(obj, parting) {
    var r = room;
    if (!r || r.st !== 'live' || !r.mq) return;
    obj.u = r.me.u;
    seal(r, obj).then(function (b) { if ((room === r || parting) && r.mq) r.mq.pub(b); }, function () {});
  }
  function handle(m) {
    var r = room;
    if (!r || !m || typeof m !== 'object' || typeof m.u !== 'string' || m.u === r.me.u || m.u.length > 20) return;
    var p = r.peers[m.u], fresh = !p;
    if (!p && Object.keys(r.peers).length >= MAX_PEERS) return;
    if (!p) p = r.peers[m.u] = { n: '?', c: '#cccccc', last: 0 };
    p.last = Date.now();
    if (m.k === 'hi') {
      p.n = String(m.n || '?').replace(/[\u0000-\u001f]/g, '').slice(0, 24) || '?';
      p.c = okColor(m.c) || p.c;
      if (m.first) offerState(m.u);
      // answer a newcomer right away so their list fills
      if (fresh || m.first) setTimeout(function () { if (room === r) send({ k: 'hi', n: r.me.n, c: r.me.c }); }, 80 + Math.random() * 400);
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
    Object.keys(r.waiting).forEach(function (k) { clearTimeout(r.waiting[k]); });
    var mq = r.mq;
    setTimeout(function () { if (mq) mq.close(); }, 400);
    room = null;
    st.mine = [];
    if (!quiet) { renderRoom(); renderBar(); api.redraw(); }
  }

  // ---------- online counter ----------
  // Each open page sends a random id every 30 s to one of 16 shard topics; the count is the ids seen in the last 75 s.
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
  function startOnline(cb) {
    if (online || !api.canNet) return;
    var b = new Uint8Array(1);
    crypto.getRandomValues(b);
    online = { me: rnd(10), shard: b[0] & (SHARDS - 1), lv: 0, subs: {}, seen: {}, nSeen: 0, soon: 0, cb: cb, bi: 0, live: false, moved: 0 };
    onlineConnect();
  }
  function onlineConnect() {
    var o = online;
    if (!o) return;
    var list = onlineBrokers();
    o.subs = {};
    shardsAt(o, o.lv).forEach(function (s) { o.subs[s] = 0; });
    o.mq = mqtt(list[o.bi % list.length], 'ce-o-' + o.me, [ONLINE_LEGACY].concat(filtersAt(o, o.lv)), function (bytes, topic) {
      if (online !== o) return;
      var s = shardOf(topic), id = '';
      if (s === null) return;
      try { id = new TextDecoder().decode(bytes); } catch (e) { return; }
      if (/^-[a-z0-9]{10}$/.test(id)) { if (o.seen[id.slice(1)]) { delete o.seen[id.slice(1)]; o.nSeen--; } onlineSoon(o); return; }   // closed or switched off
      if (!/^[a-z0-9]{10}$/.test(id)) return;
      if (!o.seen[id] && o.nSeen >= ONLINE_MAX_SEEN) return;
      if (!o.seen[id]) o.nSeen++;
      o.seen[id] = [Date.now(), s]; onlineSoon(o);
    }, function (state) {
      if (online !== o) return;
      clearInterval(o.timer);
      if (state === 'live') {
        var now = Date.now();
        Object.keys(o.subs).forEach(function (s) { o.subs[s] = now; });
        o.live = true; o.bi = 0; onlineBeat(); o.timer = setInterval(onlineBeat, ONLINE_MS);
      } else { o.live = false; o.tries = (o.tries || 0) + 1; o.bi++; o.retry = setTimeout(onlineConnect, Math.min(120000, 4000 * o.tries)); }
      onlineReport();
    });
  }
  function onlineBeat() {
    var o = online;
    if (!o || !o.mq) return;
    o.mq.pub(new TextEncoder().encode(o.me), ONLINE_SHARD + o.shard.toString(16));
    if (api.stat && Date.now() - (o.statAt || 0) >= STATS_MS) {
      var line = o.me + ' ' + api.stat();
      if (STAT_RE.test(line)) { o.mq.pub(new TextEncoder().encode(line), STATS_TOPIC); o.statAt = Date.now(); }
    }
    o.seen[o.me] = [Date.now(), o.shard];
    onlineReport();
  }
  function onlineLevel(o, lv) {
    var now = Date.now(), before = filtersAt(o, o.lv), after = filtersAt(o, lv), subs = {};
    o.mq.sub(after.filter(function (f) { return before.indexOf(f) < 0; }));
    o.mq.unsub(before.filter(function (f) { return after.indexOf(f) < 0; }));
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
    var use = warm.length ? warm : keys, sample = 0, got = 0;
    keys.forEach(function (s) { sample += per[s] || 0; });
    use.forEach(function (s) { got += per[s] || 0; });
    var approx = use.length < SHARDS, n = legacy + (approx ? round2(got * SHARDS / use.length) : got);
    if (o.live && warm.length === keys.length && now - o.moved >= ONLINE_WARM) {
      if (sample > SAMPLE_HI && o.lv < 4) onlineLevel(o, o.lv + 1);
      else if (sample < SAMPLE_LO && o.lv > 0) onlineLevel(o, o.lv - 1);
    }
    o.cb(o.live ? n : null, approx);
  }
  function stopOnline() {
    var o = online;
    if (!o) return;
    online = null;
    clearInterval(o.timer); clearTimeout(o.retry); clearTimeout(o.soon);
    if (o.mq) {
      if (o.live) {
        o.mq.pub(new TextEncoder().encode('-' + o.me), ONLINE_SHARD + o.shard.toString(16));
        if (o.statAt) o.mq.pub(new TextEncoder().encode('-' + o.me), STATS_TOPIC);
      }
      var mq = o.mq;
      setTimeout(function () { mq.close(); }, 200);
    }
  }

  // usage lines for the admin window: {live, rows: [[lang, version, web|app]]} every 5 s until the returned stop()
  function watchStats(cb) {
    if (!api || !api.canNet) return function () {};
    var seen = {}, n = 0, on = true, live = false, mq = null, bi = 0, tries = 0, retry = 0, tick = 0;
    function report() {
      var now = Date.now(), rows = [];
      Object.keys(seen).forEach(function (k) {
        if (now - seen[k][0] > STATS_TTL) { delete seen[k]; n--; } else rows.push(seen[k].slice(1));
      });
      cb({ live: live, rows: rows });
    }
    function connect() {
      var list = onlineBrokers();
      mq = mqtt(list[bi % list.length], 'ce-a-' + rnd(10), [STATS_TOPIC], function (bytes) {
        var s = '';
        try { s = new TextDecoder().decode(bytes); } catch (e) { return; }
        if (/^-[a-z0-9]{10}$/.test(s)) { if (seen[s.slice(1)]) { delete seen[s.slice(1)]; n--; } return; }
        var m = STAT_RE.exec(s);
        if (!m) return;
        if (!seen[m[1]]) { if (n >= ONLINE_MAX_SEEN) return; n++; }
        seen[m[1]] = [Date.now(), m[2], m[3], m[4]];
      }, function (state) {
        if (!on) return;
        live = state === 'live';
        if (live) tries = 0;
        else { bi++; tries++; retry = setTimeout(connect, Math.min(120000, 4000 * tries)); }
        report();
      });
    }
    connect();
    tick = setInterval(report, 5000);
    return function () { on = false; clearInterval(tick); clearTimeout(retry); if (mq) mq.close(); };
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
    });
    document.addEventListener('keydown', onKey);
    var chip = $('roomChip');
    if (chip && api.canNet) chip.addEventListener('click', function () { if ($('drawRoom').hidden) openRoom(); else $('drawRoom').hidden = true; });
    window.addEventListener('beforeunload', function () { leave(true); stopOnline(); });
    setInterval(function () { if (online) onlineReport(); }, 15000);
    var m = /[#&]room=([A-Za-z0-9-]{10,13})/.exec(location.hash || ''), rl = /[#&]relay=([^&]+)/.exec(location.hash || '');
    if (m && api.canNet) {
      pendingCode = fmtCode(normCode(m[1]));
      try { pendingRelay = rl ? okRelay(decodeURIComponent(rl[1])) : ''; } catch (e) { pendingRelay = ''; }
      st.open = true; box.hidden = false;
    }
    renderBar(); renderRoom();
  }
  function setLang() { renderBar(); renderRoom(); }
  window.WCDraw = { init: init, active: active, down: down, move: move, up: up, hover: hover, paint: paint, setLang: setLang,
    startOnline: startOnline, stopOnline: stopOnline, watchStats: watchStats, statsWindow: STATS_MS, openRoom: openRoom, canRoom: function () { return !!(api && api.canNet); },
    clear: askClear, count: function () { return shapes().length; },
    roomLive: function () { return !!room && room.st === 'live'; },
    inRoom: function () { return !!room; },
    roomSend: function (c) { send({ k: 'ch', c: c }); },
    onRoomMsg: function (f) { msgSubs.push(f); }, onRoom: function (f) { roomSubs.push(f); },
    _state: function () { return { shapes: shapes().length, tool: st.tool, room: room ? { st: room.st, peers: Object.keys(room.peers).length, code: room.code, cursors: Object.keys(room.peers).filter(function (u) { return !!room.peers[u].cur; }).length } : null }; },
    _test: { clean: clean, packet: packet, strField: strField, prepare: prepare, seal: seal, unseal: unseal, normCode: normCode, fmtCode: fmtCode, okRelay: okRelay,
      online: function () { return online && { lv: online.lv, shard: online.shard, subs: Object.keys(online.subs).length, seen: Object.keys(online.seen).length }; } } };
})();
