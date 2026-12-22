// phones: my assets show the region, a tap on a trade-history day lists that day, market lists become cards
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const { read } = require('./helpers');
const T = require('../app/i18n.js');

const css = read('app/map.css');
const mkt = read('app/mktview.js');

// pull plain functions out of app/mktview.js and run them with small stand-ins
function fns(names, extra) {
  const src = names.map((n) => {
    const m = new RegExp('\\n  function ' + n + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n').exec(mkt);
    assert.ok(m, n + ' not found');
    return m[0];
  }).join('\n');
  const ctx = Object.assign({
    esc: (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    t: (k, ...a) => k + (a.length ? '(' + a.join(',') + ')' : ''),
    isk: (v) => String(Math.round(v)), nf: (v) => String(v), fullIsk: (v) => String(v), locale: () => 'en-US',
    typeCell: (type) => '<span>#' + type + '</span>', wlPlace: () => 'Jita', WL_ROWS: 300,
  }, extra || {});
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx;
}
const day = (y, m, d, h) => new Date(y, m, d, h || 12).getTime();

test('my assets by location: the region stays on phones, on the second line with the system', () => {
  const block = /@media \(max-width: 560px\) \{\n  \.as-top[\s\S]*?\n\}/.exec(css)[0];
  assert.doesNotMatch(block, /as-reg/, 'the phone rule no longer hides the region');
  assert.match(css, /\.as-pt \.as-ph \.as-reg \{ order: 12; \}/);
  assert.match(css, /\.as-pt \.as-ph \.as-sysc \{ order: 11;/);
  assert.match(mkt, /<td class="as-reg">' \+ esc\(asRegion\(p\)\) \+ '<\/td><td class="as-sysc">/);
});

test('trade history chart: every day is a button and the picked one is marked', () => {
  const c = fns(['wlChart']);
  const days = [{ at: day(2026, 11, 12, 0), b: 0, s: 5 }, { at: day(2026, 11, 13, 0), b: 3, s: 0 }];
  const h = c.wlChart(days, days[1].at);
  assert.strictEqual((h.match(/data-act="wlDay"/g) || []).length, 2);
  assert.match(h, new RegExp('class="wl-col on" data-act="wlDay" data-v="' + days[1].at + '"'));
  assert.match(h, /aria-pressed="false"[\s\S]*aria-pressed="true"/);
  assert.match(h, /wl\.tapDay/);
});

test('a picked day lists only that day, with its totals and a close button', () => {
  const c = fns(['wlOfDay', 'wlSigned', 'wlTone', 'wlTrades', 'wlDayHtml']);
  const tx = [
    { at: day(2026, 11, 13, 9), buy: false, qty: 2, price: 50, type: 34, char: 1, loc: 1 },
    { at: day(2026, 11, 13, 23), buy: true, qty: 1, price: 30, type: 35, char: 1, loc: 1 },
    { at: day(2026, 11, 12, 23), buy: false, qty: 9, price: 9, type: 36, char: 1, loc: 1 },
  ];
  const list = c.wlOfDay(tx, day(2026, 11, 13, 0));
  assert.deepStrictEqual(list.map((x) => x.type), [34, 35]);
  const h = c.wlDayHtml(list, day(2026, 11, 13, 0), {}, false);
  assert.match(h, /id="wlDayP"/);
  assert.match(h, /data-act="wlDay" data-v="0"/, 'close button');
  assert.match(h, /<b class="wl-in">100<\/b>/);
  assert.match(h, /<b class="wl-out">30<\/b>/);
  assert.match(h, /<b class="wl-in">\+70<\/b>/);
  assert.doesNotMatch(h, /#36/);
  assert.doesNotMatch(h, /class="wl-day"/, 'no second day header inside the panel');
  assert.match(c.wlDayHtml([], day(2026, 11, 11, 0), {}, false), /wl\.dayNone/);
});

test('the day is pressed again or closed to fold it, and a day outside the period is dropped', () => {
  assert.match(mkt, /if \(a === 'wlDay'\) \{\n\s*var at = \+el\.dataset\.v \|\| 0;\n\s*wlF\.day = at && at !== wlF\.day \? at : 0;/);
  assert.match(mkt, /if \(wlF\.day && !S\.day\.some\(function \(d\) \{ return d\.at === wlF\.day; \}\)\) wlF\.day = 0;/);
  assert.match(mkt, /wlChart\(S\.day, wlF\.day\) \+ dayP/);
  assert.match(mkt, /e\.target\.matches\('g\[data-act\]'\)\) \{ e\.preventDefault\(\); onClick\(e\); \}/, 'Enter and Space press a chart column');
});

test('net worth chart: a tap pins that day, and its total and change show without a mouse', () => {
  const c = fns(['niceStep', 'iskTick', 'asPctChg', 'asShort', 'asChart', 'asTipText', 'asTipHtml'], {
    asDayMs: (n) => new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100).getTime(), asDate: (n) => 'D' + n,
    wlSigned: (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v)), wlTone: (v) => (v > 0 ? ' wl-in' : v < 0 ? ' wl-out' : ''),
    AS_PH: 132, AS_BH: 40, AS_PAD: 8, AS_IN: 24, AS_DOTS: 16, asPlot: null,
  });
  const pts = [{ d: 20261211, v: 100 }, { d: 20261212, v: 120 }, { d: 20261213, v: 90 }];
  const h = c.asChart(pts, 20261212);
  assert.match(h, /class="as-pt on" data-act="asPt" data-v="20261212" data-k="1"/);
  // each day says its total and change to a screen reader and in the pinned tooltip
  assert.match(h, /aria-label="D20261212 · 120 ISK · \+20 \(\+20%\) as\.chg\(D20261211\)"/);
  assert.match(c.asTipHtml(pts, 2), /as-tip-c wl-out">−30 \(−25%\)/);
  assert.equal(c.asPlot.pick, 20261212);
  assert.deepStrictEqual(c.asPlot.chg, [0, 20, -30]);
  // two change bars: one up, one down
  assert.equal((h.match(/class="as-up"/g) || []).length, 1);
  assert.equal((h.match(/class="as-dn"/g) || []).length, 1);
  assert.match(mkt, /if \(a === 'asPt'\) \{ var pd = \+el\.dataset\.v \|\| 0; asF\.pt = pd === asF\.pt \? 0 : pd;/);
});

test('hover only marks a column where there is a mouse, so a tap does not leave it grey', () => {
  assert.doesNotMatch(css, /\.wl-chart g:hover/);
  assert.match(css, /@media \(hover: hover\) \{ \.wl-chart \.wl-col:hover \.wl-hit/);
  // the net worth chart follows a mouse only; a finger pins a day with a tap instead
  assert.match(mkt, /box\.addEventListener\('pointermove', function \(e\) \{ if \(e\.pointerType !== 'touch'\) show\(near\(e\)\); \}\);/);
  assert.doesNotMatch(css, /\.as-chart \.as-pt:hover/);
});

test('phones: the market lists are cards, not tables that scroll sideways', () => {
  for (const cls of ['as-t as-ht mc', 'as-t as-pt mc', 'wl-t wl-it mc', 'wl-t wl-tt mc', 'as-t ct-t mc', 'mine-t mc', 'mhubs-t mc', 'mtrade-t mc']) {
    assert.ok(mkt.includes('<table class="mtable ' + cls + '"'), cls);
  }
  const block = /@media \(max-width: 560px\) \{\n  \.mtable\.mc \{[\s\S]*?\n\}/.exec(css)[0];
  assert.match(block, /\.mtable\.mc thead \{ display: none; \}/);
  assert.match(block, /\.mtable\.mc tr\[hidden\] \{ display: none; \}/, 'folded rows stay folded');
  assert.match(block, /\.mtable\.mc td\[data-l\]::before \{ content: attr\(data-l\)/);
  assert.match(block, /\.mtable\.mc :where\(td\.cname\)/, 'low specificity so each list can size its name cell');
  assert.match(read('app/pi.js'), /<table class="ds-t pi-t mc">/);
});

test('item page: every figure on a hub card is labelled from its column heading', () => {
  const src = /\n  function mcLabels\(body\) \{[\s\S]*?\n  \}\n/.exec(mkt)[0];
  const td = (cls, span) => ({ classList: { contains: (c) => cls.split(' ').includes(c) }, colSpan: span || 1, dataset: {}, hasAttribute: (a) => a === 'colspan' && span > 1 });
  const ths = ['Hub', 'Sell', 'Buy', 'Margin'].map((x) => ({ textContent: ' ' + x + ' ' }));
  const row = [td('cname'), td('cnum'), td('cnum'), td('cnum')], wait = [td('cname'), td('cnum', 3)];
  const body = { closest: () => ({ querySelectorAll: () => ths }), querySelectorAll: () => [{ children: row }, { children: wait }] };
  vm.runInNewContext(src + 'mcLabels(body);', { body });
  assert.deepStrictEqual(row.map((x) => x.dataset.l), [undefined, 'Sell', 'Buy', 'Margin']);
  assert.strictEqual(wait[1].dataset.l, undefined, 'a loading cell over several columns gets no label');
  assert.match(mkt, /\}\)\.join\(''\);\n    mcLabels\(body\);\n    var cf = cfOf/);
});

test('fight charts: a tap shows the value under the finger and it stays', () => {
  const pv = read('app/pvpview.js');
  assert.match(pv, /doc\.addEventListener\('pointerdown', show\);/);
  assert.match(pv, /pointerleave', function \(e\) \{ if \(e\.pointerType === 'mouse'\)/);
});

test('touch screens get larger buttons', () => {
  assert.match(css, /@media \(pointer: coarse\) \{\n  \.mbtn \{ min-height: 32px; \}/);
});

test('new phrases exist in every language', () => {
  for (const k of ['wl.tapDay', 'wl.dayClose', 'wl.dayNone']) {
    const row = T.STR ? T.STR[k] : null;
    if (row) assert.strictEqual(row.filter(Boolean).length, 7, k);
    else assert.match(read('app/i18n.js'), new RegExp("'" + k.replace('.', '\\.') + "': \\['[^']+', '[^']+', '[^']+', '[^']+', '[^']+', '[^']+', '[^']+'\\]"));
  }
});

test('map: the crosshair button says what it is, and a press says what it now does', () => {
  const html = read('map.html');
  assert.match(html, /id="zme"[^>]*>[\s\S]*?<span class="zme-l" data-t="zme\.lbl">Me<\/span><\/button>/);
  const js = read('app/map.js');
  assert.match(js, /\$\('zme'\)\.addEventListener\('click', function \(\) \{ setFollow\(!meFollow\); zmeTip\(\); \}\);/);
  assert.match(js, /tip\.textContent = t\(meFollow \? 'zme\.on' : 'zme\.off'\);/);
  assert.match(css, /\.zoom \.zme-tip \{ position: absolute; left: calc\(100% \+ 8px\)/);
  assert.match(read('app/i18n.js'), /'zme\.lbl': \['내 위치', 'Me'/);
});

test('wallet custom range includes both local dates and excludes the following midnight', () => {
  const {wlStats,wlDate}=fns(['wlStats','wlDate']);
  const rows=[8,9,10,11].map((d,i)=>({at:new Date(2026,2,d,0,0).getTime(),type:i===1?34:35,buy:true,qty:1,price:10}));
  const s=wlStats(rows,30,day(2026,2,12),'2026-03-09','2026-03-10');
  assert.equal(s.day.length,2);assert.equal(s.list.length,2);assert.equal(s.tot.b,20);
  assert.equal(wlDate(s.day[0].at),'2026-03-09');
  assert.equal(wlStats(rows.filter(t=>t.type===34),30,day(2026,2,12),'2026-03-09','2026-03-09').list.length,1);
  assert.match(mkt,/data-act="wlPick"/);
});

function restoreDisplay(saved) {
  const source = read('app/map.js');
  const ctx = {
    mapSettings: require('../app/map-settings'), SHIPS: [], state: {},
    load: (key, fallback) => Object.hasOwn(saved,key) ? saved[key] : fallback,
    setDense: value => { ctx.dense=value; }, phoneMenu: value => { ctx.folded=value; }
  };
  vm.runInNewContext(source.slice(source.indexOf('  function uiLoad()'),source.indexOf('  function fwOn()')),ctx);
  ctx.uiLoad();
  return ctx;
}

test('Compact UI keeps visibility and canvas coordinates independent of density', () => {
  const src = require('fs').readFileSync(require.resolve('../app/map.js'), 'utf8');
  const css = require('fs').readFileSync(require.resolve('../app/map.css'), 'utf8');
  assert.strictEqual(restoreDisplay({}).dense,false);
  assert.strictEqual(restoreDisplay({dense:'true'}).dense,false);
  const compact=restoreDisplay({dense:true,hideUi:['mode:fw']});
  assert.strictEqual(compact.dense,true);
  assert.deepStrictEqual(Array.from(compact.uiOff),['mode:fw']);
  const action = src.slice(src.indexOf("if (e.target.closest('#denseUi'))"), src.indexOf('if (pr) { setPreset'));
  assert.match(action, /save\('dense', dense\)/);
  assert.doesNotMatch(action, /uiOff|hideUi|setPreset/);
  assert.match(css, /\.side-grip::after/);
  assert.doesNotMatch(css.slice(css.indexOf('html.ui-dense')), /zoom:|scale\(/);
});

test('mobile map controls remain native buttons, store both folds and preserve explicit folds on selection', () => {
  const html = read('map.html'), src = read('app/map.js');
  for (const id of ['mapMenu', 'sheetToggle']) {
    assert.match(html, new RegExp('<button [^>]*id="' + id + '"[^>]*aria-expanded='));
    assert.match(css, new RegExp('[#.]' + (id === 'mapMenu' ? id : 'sheet-toggle') + ' \\{[^}]*min-height: 44px'));
  }
  for (const key of ['menuFold', 'sheetFold']) {
    assert.ok(src.includes("save('" + key + "', fold)"));
  }
  assert.ok(src.includes("load('sheetFold'"));
  for (const dense of [true,false]) {
    assert.strictEqual(restoreDisplay({dense}).folded,dense);
    assert.strictEqual(restoreDisplay({dense,menuFold:!dense}).folded,!dense);
  }
  assert.match(src, /selection && phoneSheet\(\) && load\('sheetFold', false\) === true/);
  assert.match(css, /\.bar \.views \{[^}]*flex-wrap: wrap/);
  assert.match(css, /\.gk-cols \.gk-ammo \{ white-space: normal/);
});

test('a link opens and shows what it names on a phone: a system its details, a tool its card', () => {
  const src = read('app/map.js');
  assert.match(src, /if \(m\[1\] === 'sys'\) \{ centerOn\(a, 6\); select\(a\); setSheet\(false, true\); return true; \}/);
  assert.match(src, /if \(phoneSheet\(\)\) setSheet\(false\);\n\s+bringCard\(tool\[1\]\); return true;/);
  const fn = src.slice(src.indexOf('  function bringCard('), src.indexOf('  function cardOf('));
  const run = ({ tabs = false, moved = false }) => {
    const went = [], card = { hidden: false, open: false, getBoundingClientRect: () => ({ top: 400 }) }, win = { scrollY: 0 }, later = [];
    const bring = new Function('cardOf', 'openCard', 'tabMode', 'scrollToCard', 'navH', 'window', 'setTimeout', fn + ' return bringCard;')(
      () => card, () => { card.open = true; }, () => tabs, () => went.push(win.scrollY), () => 78, win, (f, ms) => later.push([ms, f]));
    bring('wh');
    later.sort((a, b) => a[0] - b[0]).forEach(([ms, f]) => { if (ms > 1000 && moved) win.scrollY = 900; f(); });
    return went.length;
  };
  assert.strictEqual(run({ tabs: true }), 0, 'tabs show one card at a time');
  assert.strictEqual(run({}), 2, 'once more when the cards above have filled');
  assert.strictEqual(run({ moved: true }), 1, 'but not under a reader who scrolls');
});

test('a system name stands clear of the ring around it and is written once', () => {
  const src = read('app/map.js');
  const off = new Function('state', src.slice(src.indexOf('  function offRing('), src.indexOf('  var placed;')) + ' return offRing;')({ sel: 1, start: 2, goal: 3, stops: [4] });
  assert.strictEqual(off(9, 13, 1), 13);
  assert.ok(off(1, 13, 1) >= 12 + 1 + 6, 'half the line height below the ring of the selected system');
  [2, 3, 4].forEach((i) => assert.ok(off(i, 13, 1) >= 9 + 1 + 6));
  assert.match(src, /if \(named\[j\] \|\| /);
});

test('the system card says what comes next once one end of a route is set', () => {
  const src = read('app/map.js');
  const hint = (state) => new Function('state', 'endName', 'esc', 't', src.slice(src.indexOf('  function endHint('), src.indexOf('  function renderInfo() {')) + ' return endHint;')(
    state, (k) => (k === 'start' ? (state.fromThera ? 'Thera' : state.start >= 0 ? 'S' + state.start : '') : state.toThera ? 'Thera' : state.goal >= 0 ? 'S' + state.goal : ''), String, (k, ...a) => k + '(' + a.join() + ')');
  const at = { start: 1, goal: -1, routes: {} };
  assert.ok(hint(at)(1).includes('end.needGoal(toGoal())') && hint(at)(5) === '');
  assert.ok(hint({ start: -1, goal: 2, routes: {} })(2).includes('end.needStart(toStart())'));
  const both = hint({ start: 1, goal: 2, routes: { short: { jumps: 1 } } })(2);
  assert.ok(both.includes('S1 → S2') && both.includes('jumps1(1)') && both.includes('data-act="route"'));
  assert.ok(hint({ start: 1, goal: -1, toThera: true, routes: {} })(1).includes('S1 → Thera'));
});
