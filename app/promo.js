/* Banners and notices from the public site (data/banners.json, pictures in assets/banners/); nothing is sent back.
   Banners ("items"): corporation and alliance promotion under the side panel, at the bottom of the screen on phones.
   Notices: announcements and release notes over the lower left corner of the map on wide screens, each text notice
   ending with the same request to share the map and send feedback (notice.ask); a closed notice
   stays closed on this device (wcmap:noticeClosed) until its id changes. Several of either rotate every 8 s,
   banners from a random start, both in list order. Links open without a referrer; a banner with only an in-game
   channel copies the channel name.

   data/banners.json: {"v": 1,
     "items": [{
       "name":    shown on hover and read by screen readers
       "img":     "assets/banners/<file>", 1200 x 200 (6:1) PNG, JPG, WebP or GIF in the public repository
       "url":     optional, https or mailto, opened on click
       "channel": optional, in-game channel name, copied on click when there is no url
       "langs":   optional, page languages to show it in, e.g. ["ko"]
       "from", "until": optional, YYYY-MM-DD in EVE time, both days included
     }],
     "notices": [{
       "id":      new id = shown again to people who closed the old one
       "title", "text": {"ko": "", "en": "", "ru": "", "ja": ""} or one string for every language;
                  the page language is used, else English, else the notice is not shown
       "img":     optional picture instead of the text, same rules as banners
       "url", "langs", "from", "until": as for banners
     }]} */
(function (root) {
  'use strict';
  var EVERY = 8000, RECHECK = 3 * 3600e3, SWIPE = 40;
  var MAIL = 'evecatseye@gmail.com';   // closing line of every text notice
  var o = null, data = { items: [], notices: [] }, strips = [];

  function utcDay() { return new Date().toISOString().slice(0, 10); }
  function okImg(p) { return typeof p === 'string' && /^assets\/banners\/[\w.-]+\.(png|jpe?g|webp|gif)$/i.test(p); }
  function okUrl(u) { return typeof u === 'string' && /^(https:\/\/|mailto:)[^\s"'<>\\]+$/i.test(u); }
  function inWindow(b, lang, day) {
    return (!Array.isArray(b.langs) || !b.langs.length || b.langs.indexOf(lang) >= 0) &&
      (!b.from || String(b.from) <= day) && (!b.until || String(b.until) >= day);
  }
  function usable(b, lang, day) { return !!b && okImg(b.img) && (b.url == null || okUrl(b.url)) && inWindow(b, lang, day); }
  function textIn(m, lang) { return typeof m === 'string' ? m : m && typeof m[lang] === 'string' ? m[lang] : ''; }
  // the language a notice is shown in: the page's, else English, else none
  function noticeLang(n, lang) {
    if (textIn(n.title, lang) || textIn(n.text, lang)) return lang;
    return textIn(n.title, 'en') || textIn(n.text, 'en') ? 'en' : null;
  }
  function noticeOk(n, lang, day) {
    if (!n || (n.url != null && !okUrl(n.url)) || !inWindow(n, lang, day)) return false;
    return n.img != null ? okImg(n.img) : !!noticeLang(n, lang);
  }
  function noticeId(n) { return String(n.id || (n.img || '') + '|' + JSON.stringify(n.title || '') + '|' + JSON.stringify(n.text || '')); }
  function closedIds() { var v = o.load('noticeClosed', []); return Array.isArray(v) ? v : []; }
  function still() { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function base() { return o.src.replace(/data\/banners\.json(\?.*)?$/, ''); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // one rotating strip: kind 'promo' (banners) or 'notice'
  function strip(el, kind) {
    var s = { el: el, kind: kind, list: [], cur: 0, timer: 0, held: 0, swiped: 0, down: null, noteT: 0 };
    if (kind === 'promo') {
      el.innerHTML = '<div class="promo-in"><div class="promo-box"></div><span class="promo-tag"></span>' +
        '<div class="promo-dots" hidden></div><span class="promo-note" role="status" hidden></span></div>';
    } else {
      el.innerHTML = '<div class="notice-head"><span class="notice-tag"></span><div class="promo-dots" hidden></div>' +
        '<button type="button" class="notice-x"><svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div>' +
        '<div class="notice-box"></div>';
    }
    s.box = el.querySelector(kind === 'promo' ? '.promo-box' : '.notice-box');
    s.tag = el.querySelector(kind === 'promo' ? '.promo-tag' : '.notice-tag');
    s.dots = el.querySelector('.promo-dots');
    s.note = el.querySelector('.promo-note');
    el.setAttribute('role', 'region');
    if (kind === 'promo') el.setAttribute('aria-roledescription', 'carousel');

    function slide(b, n) {
      if (kind === 'notice' && b.img == null) {
        var lg = noticeLang(b, o.lang()), d = document.createElement('div'), title = textIn(b.title, lg), text = textIn(b.text, lg);
        d.className = 'notice-slide';
        d.innerHTML = (title ? '<b>' + esc(title) + '</b>' : '') + (text ? '<p>' + esc(text) + '</p>' : '') +
          '<p class="notice-ask">' + esc(o.t('notice.ask')) + ' <a href="mailto:' + MAIL + '">' + MAIL + '</a></p>' +
          (b.url ? '<a class="notice-more" href="' + esc(b.url) + '" target="_blank" rel="noopener noreferrer">' + esc(o.t('notice.more')) + '</a>' : '');
        return d;
      }
      var a = document.createElement(b.url ? 'a' : 'button'), img = document.createElement('img');
      a.className = kind === 'promo' ? 'promo-slide' : 'notice-slide notice-pic';
      a.draggable = false;
      if (b.url) { a.href = b.url; if (!/^mailto:/i.test(b.url)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } }
      else a.type = 'button';
      a.dataset.n = n;
      a.title = [b.name || '', b.channel ? o.t('promo.channel', b.channel) : ''].filter(Boolean).join(' · ');
      a.setAttribute('aria-label', a.title || o.t(kind === 'promo' ? 'promo.tag' : 'notice.tag'));
      img.src = base() + b.img; img.alt = ''; img.decoding = 'async'; img.draggable = false;
      a.appendChild(img);
      return a;
    }
    function preload(n) {
      var b = s.list.length > 1 && s.list[(n + s.list.length) % s.list.length];
      if (b && b.img) { var im = new Image(); im.src = base() + b.img; }
    }
    s.show = function (n, dir) {
      if (!s.list.length) return;
      n = (n + s.list.length) % s.list.length;
      while (s.box.children.length > 1) s.box.removeChild(s.box.firstElementChild);
      var old = s.box.firstElementChild, nu = slide(s.list[n], n);
      s.cur = n;
      if (kind === 'notice' || !old || !dir || still()) {
        s.box.textContent = ''; s.box.appendChild(nu);
        if (kind === 'notice' && old && !still()) nu.classList.add('fade');
      } else {
        nu.style.transform = 'translateX(' + dir * 100 + '%)';
        s.box.appendChild(nu);
        void nu.offsetWidth;
        nu.classList.add('go'); old.classList.add('go');
        nu.style.transform = 'translateX(0)';
        old.style.transform = 'translateX(' + -dir * 100 + '%)';
        setTimeout(function () { if (old.parentNode === s.box && s.box.children.length > 1) s.box.removeChild(old); }, 450);
      }
      paintDots();
      preload(n + 1);
    };
    function paintDots() {
      s.dots.hidden = s.list.length < 2;
      if (s.dots.hidden) { s.dots.textContent = ''; return; }
      var h = '';
      for (var i = 0; i < s.list.length; i++) h += '<button type="button" data-i="' + i + '" aria-label="' + (i + 1) + ' / ' + s.list.length + '"' + (i === s.cur ? ' aria-current="true"' : '') + '></button>';
      s.dots.innerHTML = h;
    }
    s.arm = function () {
      clearTimeout(s.timer); s.timer = 0;
      if (s.list.length > 1 && !s.held && !document.hidden && el.offsetWidth > 0) s.timer = setTimeout(function () { s.show(s.cur + 1, 1); s.arm(); }, EVERY);
    };
    function hold(bit, on) { s.held = on ? s.held | bit : s.held & ~bit; s.arm(); }
    s.render = function () {
      var on = s.list.length > 0;
      el.hidden = !on;
      el.setAttribute('aria-label', o.t(kind === 'promo' ? 'promo.label' : 'notice.tag'));
      s.tag.textContent = o.t(kind === 'promo' ? 'promo.tag' : 'notice.tag');
      if (kind === 'notice') { var x = el.querySelector('.notice-x'); x.title = o.t('notice.close'); x.setAttribute('aria-label', o.t('notice.close')); }
      if (!on) { s.box.textContent = ''; s.dots.textContent = ''; s.arm(); return; }
      if (s.cur >= s.list.length) s.cur = 0;
      s.show(s.cur, 0);
      s.arm();
    };
    s.pick = function () {
      var day = utcDay(), lang = o.lang(), closed = kind === 'notice' ? closedIds() : [];
      var next = kind === 'promo' ? data.items.filter(function (b) { return usable(b, lang, day); })
        : data.notices.filter(function (n) { return noticeOk(n, lang, day) && closed.indexOf(noticeId(n)) < 0; });
      var key = kind === 'promo' ? function (b) { return b.img + '|' + (b.url || '') + '|' + (b.channel || ''); } : noticeId;
      if (next.map(key).join('\n') === s.list.map(key).join('\n')) { s.render(); return; }
      s.list = next;
      s.cur = kind === 'promo' && next.length ? Math.floor(Math.random() * next.length) : 0;
      s.render();
    };
    function say(text) {
      clearTimeout(s.noteT);
      s.note.textContent = text; s.note.hidden = false;
      s.noteT = setTimeout(function () { s.note.hidden = true; }, 2600);
    }

    el.addEventListener('mouseenter', function () { hold(1, true); });
    el.addEventListener('mouseleave', function () { hold(1, false); });
    el.addEventListener('focusin', function () { hold(2, true); });
    el.addEventListener('focusout', function () { hold(2, false); });
    s.dots.addEventListener('click', function (e) {
      var d = e.target.closest('button[data-i]');
      if (d && +d.dataset.i !== s.cur) { s.show(+d.dataset.i, +d.dataset.i > s.cur ? 1 : -1); s.arm(); }
    });
    if (kind === 'notice') {
      el.querySelector('.notice-x').addEventListener('click', function () {
        var n = s.list[s.cur];
        if (!n) return;
        var ids = closedIds().filter(function (id) { return id !== noticeId(n); });
        ids.push(noticeId(n));
        o.save('noticeClosed', ids.slice(-50));
        s.list.splice(s.cur, 1);
        s.render();
      });
    } else {
      s.box.addEventListener('pointerdown', function (e) { s.down = { x: e.clientX, y: e.clientY, id: e.pointerId }; hold(4, true); });
      var up = function (e) {
        if (!s.down || e.pointerId !== s.down.id) return;
        var dx = e.clientX - s.down.x, dy = e.clientY - s.down.y;
        s.down = null;
        setTimeout(function () { hold(4, false); }, 3000);
        if (e.type === 'pointerup' && Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) && s.list.length > 1) { s.swiped = Date.now(); s.show(s.cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); }
      };
      s.box.addEventListener('pointerup', up);
      s.box.addEventListener('pointercancel', up);
      s.box.addEventListener('click', function (e) {
        if (Date.now() - s.swiped < 500) { e.preventDefault(); return; }
        var a = e.target.closest('.promo-slide'), b = a && s.list[+a.dataset.n];
        if (b && !b.url && b.channel) {
          var name = b.channel;
          try { navigator.clipboard.writeText(name).then(function () { say(o.t('promo.copied', name)); }, function () { say(o.t('promo.channel', name)); }); }
          catch (err) { say(o.t('promo.channel', name)); }
        }
      });
    }
    return s;
  }

  function pickAll() { strips.forEach(function (s) { s.pick(); }); }
  function fetchList() {
    return fetch(o.src).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        data.items = j && Array.isArray(j.items) ? j.items : [];
        data.notices = j && Array.isArray(j.notices) ? j.notices : [];
        pickAll();
      }, function () { /* keep what is shown */ });
  }

  // opt: {el, notice, below, t, lang: () => code, load, save, src: banners.json address (pictures resolve beside it)}
  function init(opt) {
    o = opt;
    if (!opt.el || typeof fetch !== 'function') return;
    strips = [strip(opt.el, 'promo')];
    if (opt.notice) strips.push(strip(opt.notice, 'notice'));
    // a notice sits above the map legend when the legend is open
    if (opt.notice && opt.below && root.ResizeObserver) {
      new root.ResizeObserver(function () {
        var h = opt.below.offsetHeight;
        opt.notice.style.setProperty('--below', h ? h + 8 + 'px' : '0px');
      }).observe(opt.below);
    }
    document.addEventListener('visibilitychange', function () { strips.forEach(function (s) { s.arm(); }); });
    fetchList();
    setInterval(fetchList, RECHECK);
  }
  function setLang() { if (o && strips.length) pickAll(); }

  root.WCPromo = { init: init, setLang: setLang, usable: usable, noticeOk: noticeOk, noticeLang: noticeLang };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCPromo;
})(typeof window !== 'undefined' ? window : globalThis);
