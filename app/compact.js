/* The small route window (window.WCCompact): the route ahead, the next danger on it and where each character is, in a
   window that stays beside or on top of the game. The map page draws into it, so it loads no second map, reads
   nothing by itself and closes with the page.
   Chrome and Edge: a picture-in-picture window, always on top. The desktop app: its own window, always on top
   (desktop-map/main.js). Other browsers: a plain small window.
   model() is plain and works without a page. */
(function (root) {
  'use strict';
  var NAME = 'catseyeRoute', AHEAD = 8, MIN_W = 260, MIN_H = 240, SIZE = { w: 340, h: 520 }, BEAT = 5000;

  // Where on the route the character is. A route may pass a system twice, so the nearest pass at or after the last
  // known one counts; -1: not on the route.
  function place(path, at, last) {
    var from = last > 0 ? last : 0, k = path.indexOf(at, from);
    return at == null || at < 0 ? -1 : k >= 0 ? k : path.indexOf(at);
  }
  /* o: {path: [system], here: system or -1, last: position reached so far, info(system) -> {name, sec, camp, gank, lost},
     feed: {ready, text}} */
  function model(o) {
    if (!o.path || !o.path.length) return { state: 'none' };
    var k = place(o.path, o.here, o.last), known = o.here != null && o.here >= 0;
    var from = Math.max(0, k), end = o.path.length - 1;
    function at(n) { return o.at ? o.at[n] : n; }   // jumps to there: a way through the chain is one step of several jumps
    var m = { state: !known ? 'plan' : k < 0 ? 'off' : k === end ? 'there' : 'on', k: k, total: end, left: at(end) - at(from), next: [], danger: null, calm: false };
    var seen = null;
    for (var n = from; n <= end; n++) {
      var x = o.info(o.path[n]);
      if (!x) continue;   // Thera or another stop that is not on the map
      var kinds = [], hot = false;
      if (x.camp && x.camp.status) { hot = x.camp.status === 'camp'; kinds.push(hot ? 'camp' : 'gate'); }
      if (x.camp && x.camp.sb) { hot = true; kinds.push('sb'); }
      if (x.camp && x.camp.bubble) kinds.push('bubble');
      if (x.gank && x.gank.status) { hot = hot || x.gank.status === 'gank'; kinds.push('gank'); }
      var row = { i: o.path[n], d: at(n) - at(from), name: x.name, sec: x.sec, kinds: kinds, hot: hot, lost: x.lost };
      if (hot && !m.danger) m.danger = row;
      if (kinds.length) seen = seen || row;
      if (m.next.length < AHEAD) m.next.push(row);
    }
    m.more = Math.max(0, end - from + 1 - m.next.length);
    m.watch = m.danger ? null : seen;
    // never an all-clear from a feed that is off, late or has not read far enough back
    m.calm = !seen && !!(o.feed && o.feed.ready);
    m.feedText = o.feed && o.feed.text || '';
    return m;
  }

  // a saved place as the features of window.open(); the desktop app moves it back onto a screen that is there
  function features(saved) {
    var n = function (v, lo, hi, def) { return typeof v === 'number' && isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v))) : def; };
    var s = saved && typeof saved === 'object' ? saved : {}, w = n(s.w, MIN_W, 900, SIZE.w), h = n(s.h, MIN_H, 1400, SIZE.h);
    var f = 'popup=1,width=' + w + ',height=' + h;
    if (typeof s.x === 'number' && typeof s.y === 'number' && isFinite(s.x) && isFinite(s.y)) f += ',left=' + Math.round(s.x) + ',top=' + Math.round(s.y);
    return { w: w, h: h, text: f };
  }

  // env: {load, save, html(): the window's content, title(), act(name, value), changed(open), beat()}
  function create(env) {
    var win = null, beat = 0, kind = '', opening = false, shown = '';
    function open() { return !!win && !win.closed; }
    function look() {   // theme, accent, text size and language as on the page
      var from = document.documentElement, to = win.document.documentElement;
      Array.from(to.attributes).forEach(function (a) { if (!from.hasAttribute(a.name)) to.removeAttribute(a.name); });
      Array.from(from.attributes).forEach(function (a) { if (a.name !== 'class' && to.getAttribute(a.name) !== a.value) to.setAttribute(a.name, a.value); });
      to.className = 'cw-root';
    }
    function draw() {
      if (!open()) return;
      look();
      var box = win.document.getElementById('cw'), h = env.html(), title = env.title();
      if (win.document.title !== title) win.document.title = title;
      if (box && shown !== h) {
        var at = win.document.activeElement, key = at && at.dataset && at.dataset.cw ? at.dataset.cw + '|' + (at.dataset.v || '') : '';
        box.innerHTML = h; shown = h;
        if (key) box.querySelectorAll('[data-cw]').forEach(function (b) { if (b.dataset.cw + '|' + (b.dataset.v || '') === key) b.focus(); });
      }
    }
    function keep() {   // a picture-in-picture window is placed by the browser; only its size is ours
      if (!open()) return;
      var was = env.load('compact', null) || {}, v = { w: win.innerWidth, h: win.innerHeight, x: was.x, y: was.y };
      if (kind === 'popup') { v.x = win.screenX; v.y = win.screenY; }
      if (v.w < 100 || v.h < 100) return;   // being closed or minimized
      if (v.w !== was.w || v.h !== was.h || v.x !== was.x || v.y !== was.y) env.save('compact', v);
    }
    function gone() {
      if (!win) return;
      win = null; kind = '';
      env.changed(false);
    }
    function mount(w, how) {
      win = w; kind = how; shown = '';
      var d = w.document;
      d.head.innerHTML = ''; d.body.innerHTML = ''; d.body.className = 'cw-body';
      ['fonts', 'map'].forEach(function (n) {
        var own = document.querySelector('link[rel="stylesheet"][href*="app/' + n + '.css"]');
        if (!own) return;
        var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = own.href; d.head.appendChild(l);
      });
      var box = d.createElement('main'); box.id = 'cw'; d.body.appendChild(box);
      d.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-cw]');
        if (b) env.act(b.dataset.cw, b.dataset.v || '');
      });
      w.addEventListener('resize', keep);
      w.addEventListener('pagehide', function () { if (win === w) { keep(); clearInterval(beat); gone(); } });
      // the timer belongs to the small window, which stays visible while the browser slows down the covered map page
      beat = w.setInterval(function () { env.beat(); keep(); draw(); }, BEAT);
      env.changed(true);
      draw();
      return true;
    }
    function popup() {
      var f = features(env.load('compact', null)), w = null;
      try { w = root.open('', NAME, f.text); } catch (e) { /* refused */ }
      return !!w && mount(w, 'popup');
    }
    // resolves true when the window is there, false when the browser refused it
    function show() {
      if (open()) { win.focus(); return Promise.resolve(true); }
      if (opening) return Promise.resolve(true);
      var pip = root.documentPictureInPicture, f = features(env.load('compact', null));
      if (!pip || root.wcDesktop) return Promise.resolve(popup());
      opening = true;
      return pip.requestWindow({ width: f.w, height: f.h }).then(function (w) { return mount(w, 'pip'); }, popup)
        .finally(function () { opening = false; });
    }
    function close() { if (open()) { keep(); var w = win; gone(); w.close(); } }
    root.addEventListener('pagehide', close);
    return { show: show, close: close, draw: draw, open: open };
  }

  var api = { create: create, model: model, place: place, features: features, NAME: NAME, AHEAD: AHEAD };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCCompact = api;
}(typeof window !== 'undefined' ? window : this));
