// the wormhole reference reads plainly and fits its box: own row names with bonus or penalty, a picked class shows just
// its numbers, connections and the type list wrap instead of scrolling sideways
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { read } = require('./helpers');

global.window = global.window || {};
const els = {};
global.document = { getElementById: (id) => els[id] || (els[id] = { id, innerHTML: '', textContent: '', addEventListener() {} }) };
require('../data/wh.js');
const W = window.WC_WH;
const T = require('../app/i18n.js');
const R = require('../app/whref.js');
const tr = (k, ...a) => (T[k] ? T[k][0] : k).replace(/\{(\d)\}/g, (_, i) => a[i]);
const ix = (en) => W.xl.findIndex((l) => l[1] === en);
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('every effect row in the data has its own name and a direction', () => {
  for (const l of W.xl) assert.ok(R.FXN[l[1]], 'no plain name for ' + l[1]);
  for (const k of Object.values(R.FXN)) assert.strictEqual((T['wr.fx.' + k[0]] || []).filter(Boolean).length, 7, k[0]);
  for (const k of ['wr.good', 'wr.bad', 'wr.all', 'wr.alsoC13', 'wr.alsoDrift', 'wr.stLine', 'wr.pickNone', 'wr.pickHint']) assert.strictEqual(T[k].length, 7, k);
});

test('targeting range is a penalty in a Magnetar and a bonus in a Black Hole', () => {
  const l = W.xl[ix('Targeting Range Bonus')];
  assert.deepStrictEqual(R.fxName(l, -50, 0, tr), { n: '타겟팅 거리', k: 'bad' });
  assert.deepStrictEqual(R.fxName(l, 30, 0, tr), { n: '타겟팅 거리', k: 'good' });
  assert.deepStrictEqual(R.fxName(W.xl[ix('Signature Penalty')], -15, 1, tr).k, 'good', 'a smaller signature helps');
  assert.deepStrictEqual(R.fxName(W.xl[ix('Capacitor recharge multiplier')], 30, 0, tr), { n: '캐패시터 충전 시간', k: 'bad' });
  assert.deepStrictEqual(R.fxName(['낯선 값', 'Unknown thing'], 5, 0, tr), { n: '낯선 값', k: '' }, 'a new SDE row keeps CCP\'s name');
  assert.doesNotMatch(read('app/i18n.js'), /사보너스/);
});

function page(pick, tab) {
  const store = { whrefPick: pick, whrefTab: tab };
  const api = { t: tr, lang: () => 'ko', load: (k, d) => (k in store ? store[k] : d), save: (k, v) => { store[k] = v; }, loadScript: () => Promise.resolve() };
  R.mount({ innerHTML: '' }, api);
  R.show();
  return new Promise((ok) => setTimeout(() => ok(els.wrOut.innerHTML), 5));
}

test('no class picked: one C1-C6 table per effect, with the words in place of CCP\'s', async () => {
  const h = await page(0, 'fx');
  assert.match(text(h), /마그네타 C1 C2 C3 C4 C5 C6 타겟팅 거리 페널티 -15% -22% -29% -36% -43% -50%/);
  assert.match(text(h), /블랙홀 C1 C2 C3 C4 C5 C6[^]*타겟팅 거리 보너스 \+30%/);
  assert.doesNotMatch(h, />C1[4-8]<|wr-on/, 'no Drifter columns');
  assert.match(h, /data-wrpick="0" aria-pressed="true"/);
});

test('a picked class lists just its numbers, C13 and Drifters at C6 and C2 strength', async () => {
  let h = await page(5, 'fx');
  assert.match(text(h), /마그네타 타겟팅 거리 페널티 -43% 트래킹 속도 페널티 -43%/);
  assert.match(h, /<dl class="wr-fxd">/);
  assert.doesNotMatch(h, /<table/);
  h = await page(13, 'fx');
  assert.match(text(h), /볼프-레이에성 장갑 내구도 보너스 \+100%/);
  assert.doesNotMatch(text(h), /마그네타/, 'an effect no C13 system has is left out');
  h = await page(14, 'fx');
  assert.match(text(h), /마그네타 타겟팅 거리 페널티 -22%/);
});

test('connections: one wrapping line per class instead of a wide grid', async () => {
  const h = await page(0, 'st');
  assert.doesNotMatch(h, /wr-st-t/);
  assert.match(h, /<div class="wr-sr" role="listitem"><div class="wr-sf"><b class="ch-cls ch-c1"[^>]*>C1<\/b><span class="wr-arr" aria-hidden="true">→<\/span><\/div><div class="wr-sto">/);
  assert.match(text(h), /C1 → C1 H121 C2 C125/);
});

test('type list and jump distances become cards in a narrow box', async () => {
  const h = await page(0, 'list');
  assert.match(h, /<td class="num" data-l="총 질량">/);
  assert.match(await page(0, 'jump'), /<td class="wr-jn">[^<]+<\/td><td class="num" data-l="/);
  const css = read('app/map.css');
  assert.match(css, /\.wr-out \{ display: flex; flex-direction: column; gap: 8px; min-width: 0; container-type: inline-size; \}/);
  assert.match(css, /@container \(max-width: 720px\) \{\n  \.wr-list, \.wr-list tbody, \.wr-jump, \.wr-jump tbody \{ display: block; width: 100%; \}/);
  assert.match(css, /@container \(max-width: 380px\) \{\n  \.wr-fxt, \.wr-fxt thead, \.wr-fxt tbody \{ display: block; \}/);
  assert.doesNotMatch(css, /\.wr-list \{ min-width: 760px; \}/);
});

test('the chain tab\'s effect box uses the same words', () => {
  const ch = read('app/chain.js');
  assert.match(ch, /R && R\.fxName \? R\.fxName\(l, v, li, api\.t\)/);
  assert.match(ch, /<b class="wr-k">' \+ esc\(api\.t\('wr\.' \+ r\[2\]\)\)/);
});
