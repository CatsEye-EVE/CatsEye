/* Banners and notices from the notice repository (banners.json, pictures in assets/banners/; the site keeps a copy
   in data/ for older apps and as a fallback); nothing is sent back.
   Banners ("items"): corporation and alliance promotion under the side panel, always at the bottom of the screen on phones.
   Notices: announcements and release notes over the lower left corner of the map on wide screens, each text notice
   ending with the same request to share the map and send feedback (notice.ask). The panel folds into a tab in the
   same corner and opens again from it (wcmap:noticeOpen); folded notices stay folded on this device
   (wcmap:noticeClosed) until a notice with a new id arrives. Under the notices, the patch notes of every version
   (data/patches.json) open one version at a time; the published list is shared with the release notice.
   Below them a logged-in character can send a bug report or feedback (notice.rep): the text, its kind, the character
   name and id, version, page language, web or desktop and the browser go to Web3Forms (api.web3forms.com), which mails
   them to MAIL. Without an access key, or when the send fails, the same text opens in the mail app instead. One report
   a minute and five a day per device (wcmap:reportLog).
   Several banners or notices rotate every 8 s (a banner after its own "secs"), banners from a random start, both in
   list order. They stand still while the window is in the background (another window has focus, or the tab is
   hidden), so a map left open on a second screen does not move, and go on when the window is used again. Links open
   without a referrer; a banner with only an in-game channel copies the channel name.

   data/banners.json: {"v": 1,
     "items": [{
       "name":    shown on hover and read by screen readers
       "img":     "assets/banners/<file>", 1200 x 200 (6:1) PNG, JPG, WebP or GIF in the public repository
       "url":     optional, https or mailto, opened on click
       "channel": optional, in-game channel name, copied on click when there is no url
       "langs":   optional, page languages to show it in, e.g. ["ko"]
       "from", "until": optional, YYYY-MM-DD in EVE time, both days included
       "secs":    optional, whole seconds it stays before the next one, 3 to 120; 8 without it (apps up to 5.5.1 always take 8)
     }],
     "notices": [{
       "id":      new id = shown again to people who closed the old one
       "title", "text": {"ko": "", "en": "", "ru": "", "ja": ""} or one string for every language;
                  the page language is used, else English, else the notice is not shown
       "img":     optional picture instead of the text, same rules as banners
       "url", "langs", "from", "until": as for banners
     }],
     "report": {"key": Web3Forms access key (UUID)}, optional}

   data/patches.json: {"v": 1,
     "patches": [{            newest first
       "v":     "X.Y.Z"
       "date":  YYYY-MM-DD, release day in UTC
       "title": optional, per language like notices, without the version
       "text":  per language like notices; the page language, else English
       "url":   optional, https
     }]} */
(function (root) {
  'use strict';
  var EVERY = 8000, SECS_MIN = 3, SECS_MAX = 120, RECHECK = 15 * 60e3, SWIPE = 40;
  var MAIL = 'evecatseye@gmail.com';   // closing line of every text notice
  var listText = '', listAt = 0, listBase = '', listDay = '';
  var o = null, data = { items: [], notices: [], report: null }, strips = [], patches = null, patchReq = null;
  var REPORT = 'https://api.web3forms.com/submit', REP_MIN = 10, REP_MAX = 3000, REP_GAP = 60e3, REP_DAY = 5, REP_TIMEOUT = 15000;
  var KINDS = ['bug', 'idea', 'ask', 'other'], KIND_EN = { bug: 'Bug', idea: 'Suggestion', ask: 'Question', other: 'Other' };

  function utcDay() { return new Date().toISOString().slice(0, 10); }
  function okImg(p) { return typeof p === 'string' && /^assets\/banners\/[\w.-]+\.(png|jpe?g|webp|gif)$/i.test(p); }
  function okUrl(u) { return typeof u === 'string' && /^(https:\/\/|mailto:)[^\s"'<>\\]+$/i.test(u); }
  function inWindow(b, lang, day) {
    return (!Array.isArray(b.langs) || !b.langs.length || b.langs.indexOf(lang) >= 0) &&
      (!b.from || String(b.from) <= day) && (!b.until || String(b.until) >= day);
  }
  function usable(b, lang, day) { return !!b && okImg(b.img) && (b.url == null || okUrl(b.url)) && inWindow(b, lang, day); }
  function stay(b) { var n = b && b.secs; return Number.isInteger(n) && n >= SECS_MIN && n <= SECS_MAX ? n * 1000 : EVERY; }   // ms a banner is shown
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
  function patchOk(p, lang) {
    return !!p && /^\d+\.\d+\.\d+$/.test(p.v) && /^\d{4}-\d\d-\d\d$/.test(p.date) &&
      (p.url == null || /^https:\/\/[^\s"'<>\\]+$/i.test(p.url)) && !!noticeLang({ text: p.text }, lang);
  }
  var heads = { ko: '지난 주요 업데이트 이후', en: 'Since the last major release', ru: 'После прошлого крупного обновления',
    ja: '前回の大型アップデート以降', de: 'Seit dem letzten großen Update', es: 'Desde la última versión principal', fr: 'Depuis la dernière version majeure' };
  function releaseNotice(doc) {
    var rows = doc && doc.patches, p = Array.isArray(rows) && rows[0];
    if (!p || p.v !== doc.published || !patchOk(p, 'en') ||
        p.url !== 'https://github.com/CatsEye-EVE/CatsEye/releases/tag/v' + p.v) throw Error('Unverified release');
    // The published row must be the newest visible version, even if the input was misordered.
    if (rows.slice(1).some(function (r) {
      return !r || !/^\d+\.\d+\.\d+$/.test(r.v) || r.v.localeCompare(p.v, 'en', { numeric: true }) >= 0;
    })) throw Error('Unpublished or duplicate version in history');
    var n = { id: 'patch-' + p.v, title: {}, text: {}, url: p.url }, refs = [];
    if (p.recap !== undefined) {
      if (!/^[1-9]\d*\.0\.0$/.test(p.v) || !Array.isArray(p.recap) || p.recap.length < 3 ||
          p.recap.length > 5 || new Set(p.recap).size !== p.recap.length) throw Error('Invalid major recap');
      refs = p.recap.map(function (v) {
        var r = rows.find(function (x) { return x.v === v; });
        if (!r || !/^\d+\.\d+\.\d+$/.test(v) || +v.split('.')[0] !== +p.v.split('.')[0] - 1 ||
            /\.0\.0$/.test(v)) throw Error('Invalid recap source');
        return r;
      });
    }
    if (typeof p.text !== 'object' || [p].concat(refs).some(function (r) { return typeof r.title !== 'object'; })) throw Error('Missing translation map');
    Object.keys(heads).forEach(function (l) {
      var titles = [p].concat(refs).map(function (r) { return textIn(r.title, l).trim(); });
      if (titles.indexOf('') >= 0 || new Set(titles).size !== titles.length || !textIn(p.text, l).trim()) throw Error('Invalid translation ' + l);
      n.title[l] = "Cat's Eye " + p.v + ' · ' + titles[0];
      n.text[l] = p.text[l] + (refs.length ? '\n\n' + heads[l] + '\n• ' + titles.slice(1).join('\n• ') : '');
    });
    return n;
  }
  function mergeNotices(rows, release) {
    var normal = (Array.isArray(rows) ? rows : []).filter(function (n) { return n && !/^patch-/i.test(n.id); });
    return release ? [release].concat(normal) : normal;
  }
  var release = null, releaseKey = '', relReq = null, relV = '';   // relV: newest version data/release.json named
  function useRelease(next) {
    var key = JSON.stringify(next);
    if (key === releaseKey) return;
    releaseKey = key; release = next;
    data.notices = mergeNotices(data.notices, release);
    pickAll();
  }
  // the whole history (about 120 KB): only for the update log
  function refreshPatches() {
    if (patchReq) return patchReq;
    patchReq = window.WCNet.fetch(siteBase() + 'data/patches.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        var next = releaseNotice(j);
        patches = j.patches;
        useRelease(next);
      }).finally(function () { patchReq = null; });
    return patchReq;
  }
  /* the version notice from data/release.json (the published row only, a few KB; tools/release-notice.js writes it
     beside the history). A site built before that file existed, or one that does not answer, falls back to the history. */
  function refreshRelease() {
    if (relReq) return relReq;
    relReq = window.WCNet.fetch(siteBase() + 'data/release.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        var p = j && Array.isArray(j.patches) && j.patches[0];
        relV = p && p.v || relV;
        if (relV && o && o.onVersion) o.onVersion(relV);
        useRelease(releaseNotice(j));
      }, function () { return refreshPatches(); })
      .finally(function () { relReq = null; });
    return relReq;
  }

  function repKey(r) {
    var k = r && r.key;
    return typeof k === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k) ? k : '';
  }
  // r: {kind, text, who: {id, name}, version, lang, desktop, agent} -> the mail fields, or null for a text under REP_MIN
  function reportFields(r) {
    var text = String(r.text || '').replace(/\r\n?/g, '\n').trim().slice(0, REP_MAX);
    if (text.length < REP_MIN || !r.who || !r.who.name) return null;
    var kind = KIND_EN[r.kind] ? r.kind : 'other';
    return {
      subject: "[Cat's Eye " + (r.version || '?') + '] ' + KIND_EN[kind] + ': ' + text.split('\n')[0].slice(0, 60),
      from_name: String(r.who.name),
      kind: KIND_EN[kind],
      character: r.who.name + ' (' + (+r.who.id || 0) + ')',
      version: String(r.version || ''),
      language: String(r.lang || ''),
      app: r.desktop ? 'desktop' : 'web',
      browser: String(r.agent || '').slice(0, 300),
      message: text
    };
  }
  function mailLink(f) {
    var body = f.message.slice(0, 1500) + '\n\n' + ['character', 'version', 'language', 'app', 'browser'].map(function (k) { return k + ': ' + f[k]; }).join('\n');
    function enc(x) { return encodeURIComponent(x).replace(/'/g, '%27'); }
    return 'mailto:' + MAIL + '?subject=' + enc(f.subject) + '&body=' + enc(body);
  }
  function repSent() {
    var v = o.load('reportLog', []), now = Date.now();
    return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'number' && now - x < 864e5 && x <= now; }) : [];
  }
  function repBlocked() { var l = repSent(); return l.length >= REP_DAY || (l.length > 0 && Date.now() - l[l.length - 1] < REP_GAP); }
  var KEEP = 4;   // lines of a notice shown at once
  function noticeId(n) { return String(n.id || (n.img || '') + '|' + JSON.stringify(n.title || '') + '|' + JSON.stringify(n.text || '')); }
  function closedIds() { var v = o.load('noticeClosed', []); return Array.isArray(v) ? v : []; }
  function narrow() { return !!(root.matchMedia && root.matchMedia('(max-width: 860px)').matches); }
  function still() { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  // the window is in use: its tab is shown and it has focus, not a map left open on another screen
  function active() { return !document.hidden && (typeof document.hasFocus !== 'function' || document.hasFocus()); }
  // pictures resolve beside the list that was read; patch notes come from the site
  function baseOf(u) { return String(u).replace(/(data\/)?banners\.json(\?.*)?$/, ''); }
  function srcs() { return o.srcs && o.srcs.length ? o.srcs : [o.src]; }
  function base() { return listBase || baseOf(srcs()[0]); }
  function siteBase() { var l = srcs(); return o.site != null ? o.site : baseOf(l[l.length - 1]); }
  var FOLD = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var UNFOLD = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 7.5 6 4l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // phones keep the banner at the bottom edge of the screen: html.foot-room makes the room (app/map.css). The next start keeps the
  // room free from its first moment (app/theme.js), so the map does not shrink when the list comes in.
  function room(on) { if (root.document && document.documentElement) document.documentElement.classList.toggle('foot-room', on); }

  // one rotating strip: kind 'promo' (banners) or 'notice'
  function strip(el, kind) {
    var s = { el: el, kind: kind, list: [], cur: 0, timer: 0, held: 0, swiped: 0, down: null, noteT: 0, folded: false };
    if (kind === 'promo') {
      el.innerHTML = '<div class="promo-in"><div class="promo-box"></div><span class="promo-tag"></span>' +
        '<div class="promo-dots" hidden></div><span class="promo-note" role="status" hidden></span></div>';
    } else {
      el.innerHTML = '<button type="button" class="notice-tab" aria-expanded="false">' + UNFOLD + '<span></span></button>' +
        '<div class="notice-head"><span class="notice-tag"></span><div class="promo-dots" hidden></div>' +
        '<button type="button" class="notice-x" aria-expanded="true">' + FOLD + '</button></div>' +
        '<div class="notice-scroll"><div class="notice-box"></div>' +
        '<details class="notice-log"><summary></summary><div class="notice-log-list"></div></details>' +
        '<details class="notice-rep"><summary></summary><div class="notice-rep-body"></div></details></div>';
    }
    s.box = el.querySelector(kind === 'promo' ? '.promo-box' : '.notice-box');
    s.tag = el.querySelector(kind === 'promo' ? '.promo-tag' : '.notice-tag');
    s.dots = el.querySelector('.promo-dots');
    s.note = el.querySelector('.promo-note');
    s.log = el.querySelector('.notice-log');
    s.rep = el.querySelector('.notice-rep');
    el.setAttribute('role', 'region');
    if (kind === 'promo') el.setAttribute('aria-roledescription', 'carousel');

    function slide(b, n) {
      if (kind === 'notice' && b.img == null) {
        var lg = noticeLang(b, o.lang()), d = document.createElement('div'), title = textIn(b.title, lg), text = textIn(b.text, lg);
        d.className = 'notice-slide';
        // a long list covered half the map: the first lines, the rest on request
        var lines = text.split('\n'), rest = lines.length > KEEP + 1 ? lines.splice(KEEP) : [];
        d.innerHTML = (title ? '<b>' + esc(title) + '</b>' : '') + (text ? '<p>' + esc(lines.join('\n')) + '</p>' : '') +
          (rest.length ? '<details class="notice-rest"><summary>' + esc(o.t('notice.rest', rest.length)) + '</summary><p>' + esc(rest.join('\n')) + '</p></details>' : '') +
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
      if (s.list.length > 1 && !s.held && !s.folded && active() && el.offsetWidth > 0) s.timer = setTimeout(function () { s.show(s.cur + 1, 1); s.arm(); }, kind === 'promo' ? stay(s.list[s.cur]) : EVERY);
    };
    function hold(bit, on) { s.held = on ? s.held | bit : s.held & ~bit; s.arm(); }
    s.render = function () {
      var on = s.list.length > 0;
      el.hidden = kind === 'promo' && !on;
      if (kind === 'promo' && (on || listText)) { room(on); if (o.load('adOn', false) !== on) o.save('adOn', on); }
      el.setAttribute('aria-label', o.t(kind === 'promo' ? 'promo.label' : 'notice.tag'));
      s.tag.textContent = o.t(kind === 'promo' ? 'promo.tag' : 'notice.head');
      if (kind === 'notice') {
        var x = el.querySelector('.notice-x'), tab = el.querySelector('.notice-tab');
        x.title = o.t('notice.fold'); x.setAttribute('aria-label', o.t('notice.fold'));
        tab.title = o.t('notice.unfold');
        tab.lastChild.textContent = o.t('notice.head');
        el.classList.toggle('folded', s.folded);
        el.classList.toggle('empty', !on);
        tab.setAttribute('aria-expanded', String(!s.folded));
        s.log.firstChild.textContent = o.t('notice.log');
        s.rep.firstChild.textContent = o.t('notice.rep');
        if (s.log.open) paintLog();
        if (s.rep.open) paintRep();
      }
      if (!on) { s.box.textContent = ''; s.dots.textContent = ''; s.dots.hidden = true; s.arm(); return; }
      if (s.cur >= s.list.length) s.cur = 0;
      s.show(s.cur, 0);
      s.arm();
    };
    s.pick = function () {
      var day = utcDay(), lang = o.lang(), closed = kind === 'notice' ? closedIds() : [];
      // a member may switch the banners off (app/map.js); notices are not banners and always show
      var next = kind === 'promo' ? o.off && o.off() ? [] : data.items.filter(function (b) { return usable(b, lang, day); })
        : data.notices.filter(function (n) { return noticeOk(n, lang, day); });
      // somebody on the map for the first time knows no older version: what changed in it stays folded
      if (kind === 'notice' && o.fresh && next.length) { o.fresh = false; closed = next.map(noticeId); o.save('noticeClosed', closed); }
      // a notice not folded yet opens the panel; otherwise it stays as the reader left it. Phones start folded.
      if (kind === 'notice') s.folded = narrow() ? (s.picked ? s.folded : true)
        : o.load('noticeOpen', false) !== true && !next.some(function (n) { return closed.indexOf(noticeId(n)) < 0; });
      s.picked = true;
      var key = kind === 'promo' ? function (b) { return b.img + '|' + (b.url || '') + '|' + (b.channel || ''); } : noticeId;
      if (next.map(key).join('\n') === s.list.map(key).join('\n')) { s.list = next; s.render(); return; }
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
        var shown = s.list.map(noticeId), ids = closedIds().filter(function (id) { return shown.indexOf(id) < 0; });
        o.save('noticeClosed', ids.concat(shown).slice(-50));
        o.save('noticeOpen', false);
        s.folded = true;
        s.render();
        el.querySelector('.notice-tab').focus();
      });
      el.querySelector('.notice-tab').addEventListener('click', function () {
        o.save('noticeOpen', true);
        s.folded = false;
        s.render();
        el.querySelector('.notice-x').focus();
      });
      s.log.addEventListener('toggle', function () {
        hold(8, s.log.open);
        el.classList.toggle('log-open', s.log.open);
        if (s.log.open) loadLog();
      });
      s.rep.addEventListener('toggle', function () {
        hold(16, s.rep.open);
        if (s.rep.open) paintRep();
      });
      s.rep.addEventListener('input', function (e) { if (e.target.name === 'text') s.repText = e.target.value; });
      s.rep.addEventListener('change', function (e) { if (e.target.name === 'kind') s.repKind = e.target.value; });
      s.rep.addEventListener('submit', function (e) { e.preventDefault(); sendRep(); });
      s.rep.addEventListener('click', function (e) { if (e.target.closest('[data-rep="login"]') && o.login) o.login(); });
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
    function loadLog() {
      // the history read earlier still serves, unless a newer version came out since (seen in data/release.json)
      if (patches && !(relV && patches[0] && patches[0].v !== relV)) { paintLog(); return; }
      paintLog();
      refreshPatches().then(paintLog, function () { paintLog(true); });
    }
    function paintLog(failed) {
      var box = s.log.lastChild;
      if (!patches) { box.innerHTML = '<p class="notice-log-note">' + esc(o.t(failed ? 'notice.logFail' : 'mkt.loading')) + '</p>'; return; }
      var lang = o.lang(), open = {};
      Array.prototype.forEach.call(box.querySelectorAll('details[open]'), function (d) { open[d.dataset.v] = 1; });
      var history = patches.filter(function (p) { return patchOk(p, lang); }).map(function (p) {
        var lg = noticeLang({ text: p.text }, lang), title = textIn(p.title, lg) || textIn(p.text, lg).split('\n')[0].replace(/^[·•\s]+/, '');
        return '<details class="notice-ver" data-v="' + esc(p.v) + '"' + (open[p.v] ? ' open' : '') + '><summary><b>' + esc(p.v) + '</b><time>' + esc(p.date) + '</time>' +
          (title ? '<span>' + esc(title) + '</span>' : '') + '</summary><p>' + esc(textIn(p.text, lg)) + '</p>' +
          (p.url ? '<a class="notice-more" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">' + esc(o.t('notice.more')) + '</a>' : '') + '</details>';
      }).join('') || '<p class="notice-log-note">' + esc(o.t('notice.logFail')) + '</p>';
      box.innerHTML = '<a class="notice-more" href="' + esc(siteBase() + 'patches-' + lang + '.atom') + '" target="_blank" rel="noopener noreferrer">' + esc(o.t('notice.log')) + ' · Atom</a>' + history;
    }
    function paintRep() {
      var box = s.rep.lastChild, who = o.who ? o.who() : null;
      if (!who) {
        box.innerHTML = '<p class="notice-log-note">' + esc(o.t('notice.repLogin')) + '</p>' +
          (o.login ? '<button type="button" class="notice-rep-go" data-rep="login">' + esc(o.t('sso.go')) + '</button>' : '') +
          '<p class="notice-log-note">' + esc(o.t('notice.repMail')) + ' <a href="mailto:' + MAIL + '">' + MAIL + '</a></p>';
        return;
      }
      var kind = KIND_EN[s.repKind] ? s.repKind : 'bug', msg = box.querySelector('.notice-rep-msg');
      box.innerHTML = '<form class="notice-rep-form" novalidate>' +
        '<p class="notice-rep-who">' + esc(o.t('notice.repFrom', who.name)) + '</p>' +
        '<select name="kind" aria-label="' + esc(o.t('notice.repKind')) + '">' + KINDS.map(function (k) {
          return '<option value="' + k + '"' + (k === kind ? ' selected' : '') + '>' + esc(o.t('notice.rep.' + k)) + '</option>';
        }).join('') + '</select>' +
        '<textarea name="text" rows="5" maxlength="' + REP_MAX + '" aria-label="' + esc(o.t('notice.rep')) + '" placeholder="' + esc(o.t('notice.repPh')) + '"></textarea>' +
        '<p class="notice-rep-info">' + esc(o.t('notice.repInfo')) + '</p>' +
        '<div class="notice-rep-acts"><button type="submit" class="notice-rep-go"' + (s.repBusy ? ' disabled' : '') + '>' + esc(o.t('notice.repSend')) + '</button>' +
        '<span class="notice-rep-msg" role="status">' + (msg ? msg.innerHTML : '') + '</span></div></form>';
      box.querySelector('textarea').value = s.repText || '';
    }
    s.paintRep = paintRep;
    // open the report form with a kind chosen; false where the notice window is not shown (phones)
    s.report = function (k) {
      if (kind !== 'notice') return false;
      if (s.folded) { s.folded = false; o.save('noticeOpen', true); s.render(); }
      if (!el.getClientRects().length) return false;
      if (KIND_EN[k]) s.repKind = k;
      if (s.rep.open) paintRep(); else s.rep.open = true;
      setTimeout(function () {
        var f = s.rep.querySelector('textarea') || s.rep.querySelector('.notice-rep-go');
        s.rep.scrollIntoView({ block: 'nearest' });
        if (f) f.focus();
      }, 0);
      return true;
    };
    function repSay(key, link) {
      var m = s.rep.querySelector('.notice-rep-msg');
      if (m) m.innerHTML = esc(o.t(key)) + (link ? ' <a href="' + esc(link) + '">' + esc(o.t('notice.repApp')) + '</a>' : '');
    }
    function sendRep() {
      if (s.repBusy || !o.who) return;
      var draft = s.repText, f = reportFields({ kind: s.repKind || 'bug', text: draft, who: o.who(), version: root.WC_VERSION, lang: o.lang(),
        desktop: !!root.wcDesktop, agent: root.navigator ? navigator.userAgent : '' });
      if (!f) { repSay('notice.repShort'); return; }
      if (repBlocked()) { repSay('notice.repWait', mailLink(f)); return; }
      var key = repKey(data.report);
      if (!key) { repSay('notice.repFail', mailLink(f)); return; }
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, REP_TIMEOUT);
      function busy(on) { s.repBusy = on; var b = s.rep.querySelector('.notice-rep-go[type="submit"]'); if (b) b.disabled = on; }
      busy(true); repSay('notice.repBusy');
      fetch(REPORT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, referrerPolicy: 'no-referrer',
        body: JSON.stringify(Object.assign({ access_key: key }, f)), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j || j.success !== true) throw new Error('HTTP ' + r.status); }); })
        .then(function () {
          o.save('reportLog', repSent().concat(Date.now()).slice(-REP_DAY));
          if (s.repText === draft) {
            s.repText = '';
            var ta = s.rep.querySelector('textarea'); if (ta) ta.value = '';
          }
          repSay('notice.repDone');
        }, function () { repSay('notice.repFail', mailLink(f)); })
        .then(function () { clearTimeout(timer); busy(false); });
    }
    return s;
  }

  function pickAll() { strips.forEach(function (s) { s.pick(); }); }
  // notices edited in the admin window reach open pages within RECHECK; unchanged lists keep the rotation
  function fetchList() {
    listAt = Date.now();
    refreshRelease().catch(function () { /* retain the last verified in-memory release */ });
    var list = srcs();
    function from(i) {   // the first address that answers with JSON, in order
      return window.WCNet.fetch(list[i], { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (text) { JSON.parse(text); return [text, list[i]]; })
        .catch(function (e) { if (i + 1 < list.length) return from(i + 1); throw e; });
    }
    return from(0)
      .then(function (got) {
        var day = utcDay(), same = got[0] === listText && listBase === baseOf(got[1]);
        if (same && listDay === day) return;
        listDay = day;
        if (same) { pickAll(); return; }   // a new day: some of the same list start or end with it
        var j = JSON.parse(got[0]);
        listText = got[0]; listBase = baseOf(got[1]);
        data.items = j && Array.isArray(j.items) ? j.items : [];
        data.notices = mergeNotices(j && j.notices, release);
        data.report = j && j.report && typeof j.report === 'object' ? j.report : null;
        pickAll();
      }).catch(function () { if (!listText) room(false); /* keep what is shown */ });
  }

  // opt: {el, notice, below, off: () => true where no banner is to be shown, t, lang: () => code, load, save, srcs: banners.json addresses tried in order (pictures resolve beside the one read), site: base for data/patches.json,
  //   onVersion: (v) => the newest version, at every look (about every RECHECK), who: () => logged-in character {id, name} or null, login: () => open the login, onWho: (f) => call f when who changes}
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
    // in the background the strips stand still; back in use they wait a full turn before moving on
    root.addEventListener('blur', function () { strips.forEach(function (s) { s.arm(); }); });
    root.addEventListener('focus', function () { strips.forEach(function (s) { s.arm(); }); });
    document.addEventListener('visibilitychange', function () {
      strips.forEach(function (s) { s.arm(); });
      if (!document.hidden && Date.now() - listAt >= RECHECK) fetchList();
    });
    if (opt.onWho) opt.onWho(function () { strips.forEach(function (s) { if (s.rep && s.rep.open) s.paintRep(); }); });
    fetchList();
    // a hidden tab waits; the visibilitychange handler above catches up when it is shown again
    setInterval(function () { if (!document.hidden) fetchList(); }, RECHECK);
  }
  function setLang() { if (o && strips.length) pickAll(); }
  function refresh() { if (o && strips.length) strips[0].pick(); }   // the answer of off() may have changed
  function report(k) { return strips.some(function (x) { return x.report && x.report(k); }); }

  root.WCPromo = { current: function () { return release; }, releaseNotice: releaseNotice, mergeNotices: mergeNotices, init: init, setLang: setLang, refresh: refresh, report: report, usable: usable, stay: stay, noticeOk: noticeOk, noticeLang: noticeLang, patchOk: patchOk, reportFields: reportFields, repKey: repKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCPromo;
})(typeof window !== 'undefined' ? window : globalThis);
