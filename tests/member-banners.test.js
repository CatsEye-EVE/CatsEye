// Hidden banners of members (app/map.js, app/promo.js): the choice counts while the membership does, and a notice always shows.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { read } = require('./helpers.js');
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

function page(store) {
  const js = read('app/map.js'), i = js.indexOf('  var promoOff = load('), j = js.indexOf('  // ---------- colour theme:', i), said = { refresh: 0, look: 0, wide: [] };
  assert.ok(i > 0 && j > i, 'map.js changed');
  const ctx = { answer: null, load: (k, d) => (k in store ? store[k] : d), save: (k, v) => { store[k] = v; }, canRefresh: () => true, esc: String, t: (k) => k, renderLookPop: () => said.look++,
    sso: () => ({ best: (wide) => { said.wide.push(wide); return ctx.answer; } }), WCPromo: { refresh: () => said.refresh++ } };
  ctx.window = ctx;
  vm.runInNewContext(js.slice(i, j) + '\nthis.hid = promoHid; this.tier = promoTier; this.html = promoHtml;', ctx);
  return { ctx, said, store, hid: ctx.hid, html: ctx.html, tell(x) { ctx.answer = x; ctx.tier(); } };
}

test('the switch is there for members alone, and hides nothing by itself', () => {
  const p = page({});
  p.tell(false); assert.deepStrictEqual([p.hid(), p.html(), p.said.refresh], [false, '', 0]);
  p.tell({ tier: 'Ruby', until: '' }); assert.strictEqual(p.hid(), false); assert.match(p.html(), /id="lookPromo"> look\.promo/); assert.strictEqual(p.said.look, 1);
});

test('hidden from the first moment of the next start, back by itself when the membership ends, hidden again with the next one', () => {
  const p = page({ promoOff: true, promoPass: day(3) });
  assert.strictEqual(p.hid(), true, 'before any login');
  p.tell(null); assert.strictEqual(p.hid(), true, 'not known: the last answer holds');
  p.tell(false); assert.deepStrictEqual([p.hid(), p.store.promoOff, p.said.refresh], [false, true, 1]);
  p.tell({ tier: 'VIP', until: '' }); assert.deepStrictEqual([p.hid(), p.store.promoPass, p.said.refresh], [true, day(7), 2]);
  p.tell({ tier: 'Ruby', until: day(2) }); assert.deepStrictEqual([p.store.promoPass, p.said.refresh], [day(2), 2], 'never past the last day, and nothing is drawn anew for it');
  assert.ok(p.said.wide.every((x) => x === true));
  for (const bad of [day(-1), '2099-01-01', 5, null, '']) assert.strictEqual(page({ promoOff: true, promoPass: bad }).hid(), false, String(bad));
});

test('the banners alone: the switch is asked in one place, and never for a notice', () => {
  const js = read('app/promo.js');
  assert.strictEqual((js.match(/o\.off\b/g) || []).length, 2);
  assert.match(js, /kind === 'promo' \? o\.off && o\.off\(\) \? \[\] : data\.items\.filter[^\n]*\n\s*: data\.notices\.filter/);
});
