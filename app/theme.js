/* Display settings: theme (graphite, the default, classic or light), selection colour by faction, colour-blind mode and text size.
   Stored in localStorage wcmap:theme as {t, a, cvd, fz} and set on <html> as data-theme / data-accent / data-cvd / data-fs
   while the head loads, so the first paint already has them. pal() gives the colours drawn outside CSS
   (map canvas, market charts); map.js and mktview.js read it again after on() fires.
   Member themes (Ruby and up): kept as m beside t, the free theme underneath, so t is what shows when a membership ends
   and nothing has to be set again. This script runs before anybody is logged in, so it goes by wcmap:lookPass, {l: 1 Ruby,
   2 Obsidian and VIP, d: the last day it holds}: the map writes it when the tier is confirmed (member()). It holds for
   GRACE days without a new answer (no network, EVE's login down) and never past the end of the membership. */
(function () {
  'use strict';

  // first script of every page: nothing from outside (a link, a paste, a room) may put a value on every object of the page
  Object.preventExtensions(Object.prototype);

  var THEMES = ['graphite', 'classic', 'light'], ACCENTS = ['', 'amarr', 'caldari', 'gallente', 'minmatar'];
  var SIZES = ['', 'l', 'xl'], SCALE = { '': 1, l: 1.125, xl: 1.25 };   // text size: normal, large, larger (matches --fz in map.css)
  var MEMBER = { ruby: 1, nebula: 1, obsidian: 2 }, PASS = 'wcmap:lookPass', GRACE = 7;   // the level each member theme needs
  var KEY = 'wcmap:theme', root = document.documentElement, subs = [];

  // In-game security colours, 0.0 and below .. 1.0; the colour-blind set keeps highsec blue, lowsec orange, null purple.
  var SEC = ['#8d3264', '#731f1f', '#bb1116', '#ce440f', '#dc6d07', '#f3fd82', '#71e554', '#60dba3', '#4ecef8', '#399aeb', '#2c75e1'];
  var SEC_CVD = ['#c86fa8', '#b84f14', '#d86b1c', '#e88f2c', '#f0b24a', '#a6d8f8', '#84c5f4', '#68b1ee', '#529ce6', '#3f86dc', '#2f6fd0'];
  // the same hues darkened to read on the light theme
  var SEC_LIGHT = ['#8d3264', '#731f1f', '#b3100f', '#bf3e0c', '#bd5f05', '#8f8a00', '#3a9a26', '#1f9566', '#1689b5', '#2675c4', '#2259b8'];
  var SEC_LIGHT_CVD = ['#a8508a', '#a34510', '#bb5a14', '#c06f18', '#a8761a', '#4f97c6', '#4388c2', '#3878ba', '#2f6ab2', '#285ea8', '#22529c'];

  var PAL = {
    graphite: {
      bg: '#101112', ink: '#f0eeea', good: '#5fae7b', bad: '#e0675c', alarm: '#d94840', amber: '#d39a45',
      iskB: '#62c6f2', iskH: ['#fff4bd', '#ffcf4d', '#e39a24'], iskGlow: 'rgba(255, 196, 64, 0.8)', rainbow: [95, 66], spark: '#ffffff',
      hub: { turnur: '#58b39f', thera: '#b08ad8', chain: '#e0a040' }, route: { short: '#6ea8dc', safe: '#5fae7b' },
      poch: '#d0606b', pochFill: '#a84a54', camp: '#d9822b', inc: '#8fc24a', avoid: '#e0675c',
      npc: '#66645f', empire: '#2b2c2f', off: '#232427', neutral: '#8f8c86',
      heat: ['#43413e', '#8c7650', '#e0873a', '#e23b2e', '#9e0a12'],
      gate: '150, 147, 141', gateA: [0.4, 0.24],
      region: 'rgba(228, 225, 219, 0.55)', regionPoch: 'rgba(214, 120, 128, 0.9)', cons: 'rgba(170, 166, 158, 0.85)',
      sysHi: 'rgba(200, 196, 189, 0.85)', sysLo: 'rgba(236, 233, 228, 0.95)', halo: 'rgba(16, 17, 18, 0.9)',
      land: [0.07, 0.035], soften: 0.28, indieSat: 40, caps: false, glow: false,
      chart: { line: '#6ea8dc', band: 'rgba(110, 168, 220, 0.12)', vol: '#3d6a93', volOn: '#6ea8dc', grid: '#242528', surface: '#18191b', cross: '#8f8c86' },
      heatUp: ['#004c3d', '#00614d', '#00765c', '#00886a'], heatDown: ['#672a24', '#852f28', '#a5342b', '#bf372e'],
      heatMid: '#2c2d30', heatNone: '#1c1d20'
    },
    classic: {
      bg: '#05070a', ink: '#eef4f7', good: '#5fca86', bad: '#ff6b6b', alarm: '#ff3b30', amber: '#e3a23b',
      iskB: '#4fd8ff', iskH: ['#fff6b8', '#ffd033', '#f0a010'], iskGlow: 'rgba(255, 200, 60, 0.85)', rainbow: [100, 62], spark: '#ffffff',
      hub: { turnur: '#2fd1c1', thera: '#e45fc8', chain: '#ffb340' }, route: { short: '#5fb3e6', safe: '#5fca86' },
      poch: '#ff4d5e', pochFill: '#c7404f', camp: '#f0932b', inc: '#a6e22e', avoid: '#ff5c5c',
      npc: '#5f6577', empire: '#262f3a', off: '#1f2731', neutral: '#8d96a1',
      heat: ['#3b4249', '#8c7650', '#e0873a', '#e23b2e', '#9e0a12'],
      gate: '110, 150, 175', gateA: [0.45, 0.28],
      region: 'rgba(200, 214, 224, 0.7)', regionPoch: 'rgba(255, 120, 130, 0.92)', cons: 'rgba(150, 175, 190, 0.85)',
      sysHi: 'rgba(185, 200, 210, 0.85)', sysLo: 'rgba(230, 236, 240, 0.95)', halo: 'rgba(5, 7, 10, 0.9)',
      land: [0.1, 0.05], soften: 0, indieSat: 58, caps: true, glow: true,
      chart: { line: '#3fa9c6', band: 'rgba(63, 169, 198, 0.12)', vol: '#1f8ab3', volOn: '#4fb8d4', grid: '#1a232a', surface: '#0d1115', cross: '#9aa8b1' },
      heatUp: ['#004c3d', '#00614d', '#00765c', '#00886a'], heatDown: ['#672a24', '#852f28', '#a5342b', '#bf372e'],
      heatMid: '#2d3134', heatNone: '#1b1f23'
    },
    light: {
      bg: '#c2c7cb', ink: '#12110f', good: '#2b8250', bad: '#c0403a', alarm: '#c42e27', amber: '#9a6812',
      iskB: '#0b67a3', iskH: ['#a87400', '#c98a00', '#8f5a00'], iskGlow: 'rgba(240, 170, 40, 0.55)', rainbow: [85, 38], spark: '#5c3d00',
      hub: { turnur: '#1a8272', thera: '#7d4dbd', chain: '#b0650a' }, route: { short: '#2f6fae', safe: '#2b8250' },
      poch: '#af3946', pochFill: '#c25a66', camp: '#b55d15', inc: '#4f7d17', avoid: '#c0403a',
      npc: '#767a7e', empire: '#9a9ea2', off: '#a8acb0', neutral: '#5b5f63',
      heat: ['#a7abaf', '#a8864d', '#d9782c', '#d0352a', '#9e0a12'],
      gate: '52, 56, 60', gateA: [0.6, 0.38],
      region: 'rgba(22, 25, 28, 0.74)', regionPoch: 'rgba(166, 46, 60, 0.9)', cons: 'rgba(40, 44, 48, 0.85)',
      sysHi: 'rgba(28, 31, 34, 0.9)', sysLo: 'rgba(10, 11, 12, 0.95)', halo: 'rgba(194, 199, 203, 0.92)',
      land: [0.14, 0.07], soften: 0.12, indieSat: 48, caps: false, glow: false,
      chart: { line: '#2f6fae', band: 'rgba(47, 111, 174, 0.12)', vol: '#9fb9d4', volOn: '#2f6fae', grid: '#d2cfc8', surface: '#efede8', cross: '#5f5b54' },
      heatUp: ['#004c3d', '#00614d', '#00765c', '#00886a'], heatDown: ['#672a24', '#852f28', '#a5342b', '#bf372e'],
      heatMid: '#55534f', heatNone: '#6e6b66'
    }
  };
  // member themes are dark: Graphite with their own ground, lines and map greys (same names as in app/map.css)
  function dark(o) { return Object.assign({}, PAL.graphite, o); }
  PAL.ruby = dark({
    bg: '#120c0e', ink: '#f8eeee', good: '#62b582', bad: '#ff7263', alarm: '#f2483c', amber: '#dba24e',
    hub: { turnur: '#5fc0aa', thera: '#b994e2', chain: '#e8aa4a' }, route: { short: '#7eb0de', safe: '#62b582' },
    poch: '#de6a76', camp: '#e48c34', inc: '#98cb52', avoid: '#ff7263', npc: '#6e5d62', empire: '#33252a', off: '#2a1e22', neutral: '#9b8a8e',
    gate: '172, 134, 142', gateA: [0.42, 0.26], region: 'rgba(238, 218, 220, 0.58)', cons: 'rgba(190, 160, 166, 0.85)',
    sysHi: 'rgba(214, 192, 196, 0.88)', sysLo: 'rgba(244, 230, 232, 0.95)', halo: 'rgba(18, 12, 14, 0.9)',
    chart: { line: '#7eb0de', band: 'rgba(126, 176, 222, 0.12)', vol: '#4a6d92', volOn: '#7eb0de', grid: '#2f2026', surface: '#1d1317', cross: '#9b8a8e' },
    heatMid: '#33262b', heatNone: '#20161a'
  });
  PAL.nebula = dark({
    bg: '#0a0c18', ink: '#f0f2fd', good: '#5cc08d', bad: '#f2706c', alarm: '#f04a44', amber: '#dda650',
    hub: { turnur: '#4fcbb8', thera: '#c58cf0', chain: '#eab04c' }, route: { short: '#62b6ea', safe: '#5cc08d' },
    poch: '#e2667a', camp: '#e68f38', inc: '#9cd054', avoid: '#f2706c', npc: '#5d6488', empire: '#262c48', off: '#1e233c', neutral: '#8a92b4',
    gate: '128, 142, 205', gateA: [0.42, 0.26], region: 'rgba(214, 220, 246, 0.62)', cons: 'rgba(158, 168, 210, 0.85)',
    sysHi: 'rgba(190, 198, 228, 0.88)', sysLo: 'rgba(230, 234, 250, 0.95)', halo: 'rgba(10, 12, 24, 0.9)', soften: 0.12, indieSat: 50,
    chart: { line: '#62b6ea', band: 'rgba(98, 182, 234, 0.12)', vol: '#2f6f9c', volOn: '#62b6ea', grid: '#1e2442', surface: '#13172b', cross: '#8a92b4' },
    heatMid: '#262b45', heatNone: '#171b30'
  });
  PAL.obsidian = dark({
    bg: '#050507', ink: '#f6f5fb', good: '#63bb86', bad: '#ee6b60', alarm: '#ea463d', amber: '#dba44b',
    hub: { turnur: '#5dc4b0', thera: '#c08cf0', chain: '#e8ab47' }, route: { short: '#74b2e8', safe: '#63bb86' },
    poch: '#dc6672', camp: '#e48a30', inc: '#97cc50', avoid: '#ee6b60', npc: '#5f5d69', empire: '#25242d', off: '#1d1c24', neutral: '#8b8996',
    gate: '146, 142, 168', gateA: [0.42, 0.25], region: 'rgba(226, 224, 238, 0.6)', cons: 'rgba(168, 165, 184, 0.85)',
    sysHi: 'rgba(200, 198, 212, 0.88)', sysLo: 'rgba(238, 236, 246, 0.95)', halo: 'rgba(5, 5, 7, 0.92)', soften: 0.18, indieSat: 48,
    chart: { line: '#74b2e8', band: 'rgba(116, 178, 232, 0.12)', vol: '#3a678f', volOn: '#74b2e8', grid: '#1d1c25', surface: '#0f0f13', cross: '#8b8996' },
    heatMid: '#26252e', heatNone: '#15141a'
  });
  // colour-blind mode: good becomes blue, so good/bad and gains/losses differ in hue for every type of colour blindness
  var CVD = { good: '#5b9bd5', heatUp: ['#1f4a78', '#245d96', '#2a70b3', '#3384cc'] };

  function read() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* storage blocked */ }
    v = v && typeof v === 'object' ? v : {};
    return { t: THEMES.indexOf(v.t) >= 0 ? v.t : 'graphite', m: need(v.m) ? v.m : '', a: ACCENTS.indexOf(v.a) >= 0 ? v.a : '', cvd: v.cvd === true, fz: SIZES.indexOf(v.fz) >= 0 ? v.fz : '' };
  }
  function need(m) { return typeof m === 'string' && Object.prototype.hasOwnProperty.call(MEMBER, m) ? MEMBER[m] : 0; }
  function day(n) { return new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); }   // EVE's day, like the dates of the list
  // 0, 1 or 2 from the pass. A day further off than member() ever writes is not one of its own
  function readPass() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem(PASS)); } catch (e) { /* storage blocked */ }
    return v && (v.l === 1 || v.l === 2) && typeof v.d === 'string' && v.d >= day(0) && v.d <= day(GRACE + 1) ? v.l : 0;
  }
  var cur = read(), lvl = readPass();
  function worn() { return cur.m && lvl >= need(cur.m) ? cur.m : cur.t; }   // the theme on the page
  // The map's word on the tier: {tier, until} of WCSSO, or false once it is known that nobody here has one. Never called
  // while that is not known
  function member(x) {
    var was = worn(), l = !x ? 0 : x.tier === 'Ruby' ? 1 : 2, end = day(GRACE);
    if (l && x.until && x.until < end) end = x.until;
    try { if (l) localStorage.setItem(PASS, JSON.stringify({ l: l, d: end })); else localStorage.removeItem(PASS); } catch (e) { /* storage blocked: this page only */ }
    var other = l !== lvl;
    lvl = l;
    if (worn() !== was) apply();
    if (other) notify();
  }

  function apply() {
    var w = worn();
    root.setAttribute('data-theme', w);
    if (cur.a) root.setAttribute('data-accent', cur.a); else root.removeAttribute('data-accent');
    if (cur.cvd) root.setAttribute('data-cvd', ''); else root.removeAttribute('data-cvd');
    if (cur.fz) root.setAttribute('data-fs', cur.fz); else root.removeAttribute('data-fs');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', { classic: '#0a0e12', light: '#f4f3ef', ruby: '#181013', nebula: '#0f1222', obsidian: '#0a0a0d' }[w] || '#151618');
  }
  function notify() { subs.forEach(function (fn) { try { fn(get()); } catch (e) { /* one listener must not stop the rest */ } }); }
  function get() { return { t: worn(), a: cur.a, cvd: cur.cvd, fz: cur.fz }; }
  // t: a free theme, which takes a member theme off; m: a member theme over the free one
  function set(o) {
    if (o.m && (!need(o.m) || lvl < need(o.m))) return;
    var next = { t: o.t != null ? o.t : cur.t, m: o.m != null ? o.m : o.t != null ? '' : cur.m, a: o.a != null ? o.a : cur.a, cvd: o.cvd != null ? !!o.cvd : cur.cvd, fz: o.fz != null ? o.fz : cur.fz };
    if (THEMES.indexOf(next.t) < 0 || ACCENTS.indexOf(next.a) < 0 || SIZES.indexOf(next.fz) < 0) return;
    cur = next;
    try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) { /* storage blocked: this page only */ }
    apply(); notify();
  }
  function pal() {
    var b = PAL[worn()], p = {}, k;
    for (k in b) p[k] = b[k];
    var lt = worn() === 'light';
    p.sec = lt ? SEC_LIGHT : SEC;
    if (cur.cvd) { p.good = lt ? '#2f6fb0' : CVD.good; p.heatUp = CVD.heatUp; p.sec = lt ? SEC_LIGHT_CVD : SEC_CVD; }
    p.accent = (getComputedStyle(root).getPropertyValue('--accent') || '').trim() || p.ink;
    return p;
  }
  function on(fn) { subs.push(fn); }

  apply();
  // another tab changed the setting
  window.addEventListener('storage', function (e) { 
    if (e.key !== KEY && e.key !== PASS && e.key !== null) return;
    var l = lvl;
    lvl = readPass();
    if (e.key === PASS && l === lvl) return;   // only its last day moved on
    cur = read(); apply(); notify();
  });

  function scale() { return SCALE[cur.fz] || 1; }   // for text drawn on canvases

  // The map page while its scripts are on the way (map.html, data-start on <html>; map.css): the map as it was left stands
  // where the real one will be and a line runs under the header; the tools come with the map, in one go, instead of a
  // half-made page that jumps. map.js keeps the picture (wcmap:snap) and ends this as it starts.
  function starting() {
    if (!root.hasAttribute('data-start')) return;
    var kept = function (k) { try { return JSON.parse(localStorage.getItem('wcmap:' + k)); } catch (e) { return null; } };
    var onMap = !/[?&]tool=/.test(location.search) && !location.hash && (kept('view') || 'map') === 'map', s = kept('snap');
    root.setAttribute('data-start', onMap ? 'map' : 'page');
    if (s && Array.isArray(s.r) && s.vw === innerWidth && Math.abs(s.vh - innerHeight) < 160 && s.r.every(isFinite)) {
      var px = function (k, v) { root.style.setProperty('--s-' + k, Math.round(v) + 'px'); };
      px('x', s.r[0]); px('y', s.r[1]); px('w', s.r[2]); px('h', s.r[3] + innerHeight - s.vh);   // a phone's address bar comes and goes
      if (onMap && s.t === worn() && /^data:image\/(webp|jpeg);base64,[\w+/=]+$/.test(s.d)) {
        root.style.setProperty('--s-img', 'url("' + s.d + '")');
        root.style.setProperty('--s-size', Math.round(s.r[2]) + 'px ' + Math.round(s.r[3]) + 'px');
        root.style.setProperty('--s-pad', '0px');
        onMap = false;
      }
    }
    if (onMap) {   // no picture of their own yet: every system as a plain dot (tools/map_start.js), asked for ahead of the scripts
      var im = new Image();
      im.fetchPriority = 'high'; im.src = 'assets/map-start.webp';
      root.style.setProperty('--s-img', 'url("' + im.src + '")');
    }
    // a script that never came must not leave the page without its buttons
    window.addEventListener('load', function () { setTimeout(started, 5000); });
    window.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'SCRIPT') started(); }, true);
  }
  function started() {
    if (!root.hasAttribute('data-start')) return;
    root.removeAttribute('data-start');
    ['x', 'y', 'w', 'h', 'img', 'size', 'pad'].forEach(function (k) { root.style.removeProperty('--s-' + k); });
  }
  starting();

  window.WCTheme = { started: started, get: get, set: set, pal: pal, on: on, scale: scale, member: member, level: function () { return lvl; }, looks: Object.assign({}, MEMBER), themes: THEMES.slice(), accents: ACCENTS.slice(), sizes: SIZES.slice() };
})();
