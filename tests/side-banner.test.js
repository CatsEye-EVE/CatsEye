// banners: at the bottom of the map; under the left column of the market, chain and utility tabs on wide screens
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

const css = read('app/map.css');
const js = read('app/map.js');
const rule = (sel) => { const m = new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}').exec(css); return m ? m[1] : ''; };

test('the page tabs have a left column with room for the banner under it', () => {
  assert.match(rule('.mkt'), /grid-template-columns: 320px minmax\(0, 1fr\)/);
  assert.match(rule('.mkt'), /grid-template-areas: "top top" "nav main" "ad main"/);
  assert.match(rule('.util'), /grid-template-columns: 320px minmax\(0, 1fr\)/);
  assert.match(rule('.util'), /grid-template-areas: "nav main" "ad main"/);
  assert.match(rule('.chain'), /grid-template-columns: 320px minmax\(0, 1fr\)/);
  assert.match(rule('.chain'), /grid-template-areas: "bar bar" "side board" "ad board"/);
  assert.match(css, /\.mkt > \.promo, \.util > \.promo, \.chain > \.promo \{ grid-area: ad;/);
});

test('the bottom banner rules only reach the banner while it is a child of the page', () => {
  assert.ok(!/\.app\.v-page \.promo/.test(css), 'v-page rules use > .promo');
  assert.ok(!/side-off \.promo/.test(css), 'lay-b rules use > .promo');
});

test('map.js moves the banner into the open page tab on wide screens and back otherwise', () => {
  assert.match(js, /function placePromo\(\) \{[^}]*curView !== 'map' && tabMode\(\) \? \$\(curView\) : \$\('app'\)/);
  assert.match(js, /wideMq\.addEventListener\('change', placePromo\)/);
});

const chainSrc = read('app/chain.js');

test('chain zoom: a small column at the lower left of the board, not in the top bar', () => {
  assert.match(chainSrc, /<div class="ch-zoomer" id="chZoomer" role="group"><button type="button" id="chZoomIn">/);
  assert.doesNotMatch(chainSrc, /actions ch-zoom/);
  assert.match(css, /\.ch-zoomer \{ grid-area: board; align-self: end; justify-self: start;/);
});

test('chain: dragging from a name links two systems, elsewhere on the box moves it', () => {
  assert.match(chainSrc, /var pull = !add && !!e\.target\.closest\('\.ch-n-name'\);/);
  assert.match(chainSrc, /if \(drag\.pull\) \{ pullTo\(e\.clientX, e\.clientY\); return; \}/);
  assert.match(chainSrc, /nl = addLink\(d\.id, d\.to, 'hand'\)/);
  assert.match(css, /\.ch-pull \{[^}]*pointer-events: none/);
});

test('chain: critical mass is a stronger red than the theme red', () => {
  assert.match(css, /\.chain \{ --crit: color-mix\(in srgb, var\(--bad\) 35%, #ff1f1f\); \}/);
  assert.match(css, /\.ch-link\.m2 \.ln \{ stroke: var\(--crit\); \}/);
});

test('in the left column the banner has no margin or frame and fills the 320px column', () => {
  assert.match(css, /\.mkt > \.promo, \.util > \.promo, \.chain > \.promo \{ grid-area: ad; padding: 0; border-left: 0;/);
  assert.match(css, /\.mkt > \.promo \.promo-box, \.util > \.promo \.promo-box, \.chain > \.promo \.promo-box \{ border: 0; \}/);
});

// 3.14.0: placePromo ran before the market and chain tabs built their section with innerHTML on first open, so the
// banner moved in there was thrown away (no banners on those tabs, then none on the map until a reload)
test('the banner moves into a page tab only after that tab has built its section', () => {
  const body = /function setView\(v, target\) \{([\s\S]*?)\n  \}/.exec(js)[1];
  const at = (s) => { const i = body.indexOf(s); assert.ok(i >= 0, s); return i; };
  const place = at('placePromo();');
  assert.ok(place > at('showMarket(target)'), 'after starting the market tab');
  const market = /function showMarket\(target\) \{([\s\S]*?)\n  \}/.exec(js)[1];
  assert.match(market, /function show\(view\) \{[^]*?view\.show\(\);[^]*?placePromo\(\);\n    \}/, 're-attach after deferred construction');
  assert.match(market, /loadMarket\(\)\.then\(show,/, 'after the script becomes ready');
  assert.ok(place > at('window.WCChain.show()'), 'after the chain tab is built');
  assert.ok(place > at('window.WCUtil.show(first)'), 'after the utility tab is shown');
  assert.match(js, /var p = promoEl \|\| \(promoEl = \$\('promo'\)\)/, 'keeps the element so a detached banner is put back');
});

test('a section rebuilt with innerHTML keeps the banner: simulated with a tiny DOM', () => {
  // the same steps as setView with a fake DOM: build on first show, then place the banner
  function el(id) { return { id, kids: [], parentNode: null, set innerHTML(_) { this.kids.forEach((k) => { k.parentNode = null; }); this.kids = []; },
    appendChild(c) { if (c.parentNode) c.parentNode.kids = c.parentNode.kids.filter((k) => k !== c); c.parentNode = this; this.kids.push(c); } }; }
  const app = el('app'), mkt = el('mkt'), promo = el('promo');
  app.appendChild(promo);
  let built = false, promoEl = null;
  const byId = (id) => [app, mkt, promo].find((x) => x.id === id && (x === app || x === mkt || x.parentNode)) || null;
  function place(view) { const p = promoEl || (promoEl = byId('promo')); const host = view === 'map' ? app : mkt; if (p && p.parentNode !== host) host.appendChild(p); }
  function setView(view) { if (view === 'mkt' && !built) { built = true; mkt.innerHTML = '<nav></nav>'; } place(view); }
  setView('mkt');
  assert.strictEqual(promo.parentNode, mkt, 'banner in the market tab');
  setView('map');
  assert.strictEqual(promo.parentNode, app, 'banner back on the map');
  mkt.innerHTML = '';   // a later rebuild still loses nothing for good
  setView('mkt');
  assert.strictEqual(promo.parentNode, mkt);
});

// the map tab's banner kept the old margin and frame after the left-column banners were made to fill their column
test('on wide screens the map tab banner fills its column too; full-width strips keep their frame', () => {
  assert.match(css, /@media \(min-width: 861px\) \{ \.app > \.promo \{ padding: 0; \} \.app > \.promo \.promo-in \{ width: 100%; \} \.app > \.promo \.promo-box \{ border: 0; \}/);
  assert.match(css, /\.app\.v-page > \.promo \.promo-box, \.app\.lay-b\.lp-off\.side-off > \.promo \.promo-box \{ border: 1px solid var\(--line\); \}/);
});

test('banners and notices stand still while the window is in the background', () => {
  const promo = read('app/promo.js');
  assert.match(promo, /function active\(\) \{ return !document\.hidden && \(typeof document\.hasFocus !== 'function' \|\| document\.hasFocus\(\)\); \}/);
  assert.match(promo, /if \(s\.list\.length > 1 && !s\.held && !s\.folded && active\(\) && el\.offsetWidth > 0\) s\.timer = setTimeout/);
  assert.match(promo, /root\.addEventListener\('blur', function \(\) \{ strips\.forEach\(function \(s\) \{ s\.arm\(\); \}\); \}\);/);
  assert.match(promo, /root\.addEventListener\('focus', function \(\) \{ strips\.forEach\(function \(s\) \{ s\.arm\(\); \}\); \}\);/);
});
