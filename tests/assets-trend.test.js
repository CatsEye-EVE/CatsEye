'use strict';
// The net worth trend (app/mktview.js): a value axis with clean steps, small changes in percent without a
// misleading −0.00%, a dot and a tooltip per day, the change per day as bars, a table of the days; and the
// character chips folding into one list once many characters are linked.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'mktview.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'app', 'map.css'), 'utf8');
const T = require('../app/i18n.js');

// a function of mktview.js by name, up to the line that closes it
function fn(name) {
  const at = src.indexOf('  function ' + name + '(');
  assert.ok(at >= 0, name);
  return src.slice(at, src.indexOf('\n  }\n', at) + 4);
}
function sandbox() {
  const box = { FMT: {}, locale: () => 'en-US' };
  vm.runInNewContext(fn('nf') + fn('niceStep') + fn('iskTick') + fn('asPctChg') + 'this.f = { niceStep, iskTick, asPctChg };', box);
  return box.f;
}

test('the value axis steps by 1, 2 or 5 and labels only the decimals it needs', () => {
  const { niceStep, iskTick } = sandbox();
  assert.equal(niceStep(9.25e9, 4), 5e9);       // 472B..481B: 470, 475, 480, 485
  assert.equal(niceStep(3e9, 4), 1e9);
  assert.equal(niceStep(0.6e9, 4), 0.2e9);
  assert.equal(iskTick(475e9, 5e9, 485e9), '475B');
  assert.equal(iskTick(1.2e9, 0.2e9, 1.6e9), '1.2B');
  assert.equal(iskTick(1.5e12, 0.5e12, 2e12), '1.5T');
  assert.equal(iskTick(250e6, 50e6, 300e6), '250M');
});

test('a small change keeps its digits instead of reading −0.00%', () => {
  const { asPctChg } = sandbox();
  assert.equal(asPctChg(-13.27e6, 481.73e9), '−0.003%');   // the owner's screenshot: −13.27M on 481.72B
  assert.equal(asPctChg(9.23e9, 472.49e9), '+1.95%');
  assert.equal(asPctChg(0, 1e9), '0%');
  assert.equal(asPctChg(1e3, 481e9), '+<0.001%');
  assert.equal(asPctChg(5, 0), '');
  // the hero and the range caption use it
  assert.match(fn('paintAssets'), /asPctChg\(chg, prev\.v\)/);
  assert.match(fn('paintAssets'), /asPctChg\(rng, pts\[0\]\.v\)/);
  assert.doesNotMatch(fn('paintAssets'), /nf\(Math\.abs\(chg \/ prev\.v \* 100\), 2\)/);
});

test('the chart has a value axis, a dot per day, a hover layer, the change per day and a table', () => {
  const chart = fn('asChart');
  assert.match(chart, /class="as-yax"/);
  assert.match(chart, /class="as-grid"/);
  assert.match(chart, /class="as-xax"/);
  assert.match(chart, /n <= AS_DOTS \|\| k === n - 1/);          // dots while they fit, else the last one
  assert.match(chart, /stroke-linecap|h0/);
  assert.match(chart, /'as-up' : 'as-dn'/);                      // change per day above or below the centre line
  assert.match(chart, /t\('as\.daily'\)/);
  // every day is a tab stop up to AS_TABS days; past that (a year or more kept) only the picked and the last day
  assert.match(chart, /data-act="asPt"[^]*?tabindex="' \+ \(n <= AS_TABS \|\| on \|\| k === n - 1 \? 0 : -1\)[^]*?aria-label/);
  const bind = fn('asChartBind');
  assert.match(bind, /pointermove/);
  assert.match(bind, /focusin/);
  assert.match(bind, /pointerleave/);
  assert.match(fn('asTipHtml'), /t\('as\.chg', asDate\(q\.d\)\)/);
  assert.match(fn('asDayTable'), /data-keep="asDays"/);
  assert.match(fn('paintAssets'), /asChartBind\(\)/);
  // a dot stays round while the plot stretches: a round cap on a non-scaling stroke
  assert.match(css, /\.as-chart \.as-dot \{[^}]*stroke-linecap: round;[^}]*vector-effect: non-scaling-stroke;/);
  assert.match(css, /\.as-tip \{[^}]*pointer-events: none;/);
});

test('many characters fold into one list, and the ones to check stay in view', () => {
  const chips = fn('asChips');
  assert.match(src, /var AS_CHIPS = 8, keepOpen = \{\}/);
  assert.match(chips, /chars\.length <= AS_CHIPS/);
  assert.match(chips, /c\.state === 'wait' \|\| \(c\.state === 'ok' && !c\.missed\)/);   // read in full, or still being read
  assert.match(chips, /num\(b\) \|\| 0\) - \(num\(a\) \|\| 0\)/);   // largest first
  assert.match(chips, /data-keep="chars"/);
  // the fold stays as the viewer left it over repaints (toggle does not bubble: caught on the way down)
  assert.match(src, /root\.addEventListener\('toggle', function \(e\) \{ var k = e\.target\.dataset && e\.target\.dataset\.keep; if \(k\) keepOpen\[k\] = e\.target\.open; \}, true\);/);
  // every page with chips says how to sort them
  assert.equal((src.match(/asChips\([^;]*?, function \(c\) \{ return [^}]*\}, function \(c\) \{/g) || []).length, 2);
  assert.match(src, /asChips\(sum\.chars, chv, chn, true\)/);   // my assets: the values the tabs show as well
  // run it: ten characters, one failed
  const box = { esc: (s) => String(s), t: (k, a) => k + (a != null ? ':' + a : ''), nf: (v) => String(v), window: { WCAssets: { PAGES_MAX: 50 } } };
  vm.runInNewContext('var AS_CHIPS = 8, keepOpen = {};' + fn('asChip') + fn('asChipTip') + fn('asChipVal') + fn('asChips') + 'this.f = asChips;', box);
  const chars = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: 'C' + i, state: i === 3 ? 'err' : 'ok', v: i * 10 }));
  const html = box.f(chars, (c) => c.v + ' ISK', (c) => c.v);
  assert.equal((html.match(/class="as-chip off"/g) || []).length, 1);
  assert.equal((html.match(/<li>/g) || []).length, 9);
  assert.ok(html.indexOf('C9') < html.indexOf('C8') && html.indexOf('C1') < html.indexOf('C0'), 'largest first');
  assert.match(html, /as\.nChars:10/);
  assert.match(box.f(chars.slice(0, 8), (c) => c.v, (c) => c.v), /^<div class="as-chars">/);
});

test('the new texts are in seven languages', () => {
  for (const k of ['as.daily', 'as.net', 'as.chgCol', 'as.nChars', 'as.nLook']) {
    assert.equal(T[k].length, 7, k);
    assert.ok(T[k].every(Boolean), k);
  }
  assert.ok(T['as.nChars'].every((s) => s.includes('{0}')));
});

// three years of days for `old` characters; `fresh` ones start `days` days before the end
function trend(old, fresh, days, total = 1096) {
  const day = (n) => { const d = new Date(2024, 0, 1 + n); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const hist = Array.from({ length: total }, (_, n) => {
    const c = {};
    for (let i = 1; i <= old; i++) if (!(n === 40 && i === 1)) c[i] = [1e9 + n * 1e6, 1e8];   // day 40: one character failed
    for (let i = 1; i <= fresh; i++) if (n >= total - days) c[100 + i] = [5e9, 0];
    return { d: day(n), c };
  });
  const box = { hist, Date };
  vm.runInNewContext(fn('asDay') + fn('asSeries') + fn('asTrend') + 'function asHist() { return hist; } this.f = asTrend;', box);   // the last asHist counts
  const ids = [...Array(fresh).keys()].map((i) => 101 + i).concat([...Array(old).keys()].map((i) => 1 + i));
  return JSON.parse(JSON.stringify(box.f(ids, 0)));
}
test('adding a character keeps the years already recorded and names who is left out', () => {
  const one = trend(3, 1, 1);
  assert.equal(one.pts.length, 1095);   // every day but the one with a failed read
  assert.deepEqual(one.left, [101]);
  assert.equal(one.pts[0].v, 3 * 1.1e9);
  const many = trend(4, 8, 20);
  assert.equal(many.pts.length, 1095);
  assert.equal(many.left.length, 8);
});
test('characters recorded for most of the time all stay in the trend, and a first day has no line', () => {
  const all = trend(11, 1, 700);
  assert.deepEqual([all.pts.length, all.left.length], [700, 0]);
  assert.equal(trend(12, 0, 0).left.length, 0);
  const first = trend(0, 2, 1, 1);
  assert.deepEqual([first.pts.length, first.left.length], [1, 0]);
  assert.match(fn('paintAssets'), /t\('as\.trendLeft'/);
});

test('an incomplete order read is marked on the character in every language', () => {
  const box = { esc: String };
  vm.runInNewContext(fn('asChipVal'), box);
  for (let i = 0; i < 7; i++) {
    box.t = key => T[key][i];
    const text = box.asChipVal({ state: 'ok', ordersMissing: true }, () => '100 ISK');
    assert.ok(text.startsWith('100 ISK · '));
    assert.ok(T['as.ordersMissing'][i] && text.includes(T['as.ordersMissing'][i]));
  }
});
