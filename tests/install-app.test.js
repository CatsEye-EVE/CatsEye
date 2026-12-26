'use strict';
// "Install as an app" in the app menu of the website: the browser's own dialog when it is on offer, else where to find its button.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('./helpers');
const js = read('app/map.js'), html = read('map.html');
const src = /  var pwaAsk = null;\n[\s\S]*?\n  function initInstall\(menu, close\) \{[\s\S]*?\n  \}\n/.exec(js)[0];

function page({ brands = ['Chromium', 'Google Chrome'], standalone = false, ua = 'Windows NT 10.0' } = {}) {
  const on = {}, el = () => ({ hidden: true, textContent: '', cls: new Set(), classList: { add(c) { this.o.cls.add(c); }, remove(c) { this.o.cls.delete(c); } }, addEventListener(k, f) { this[k] = f; } });
  const btn = el(), text = el(), log = { closed: 0, prompts: 0, first: null };
  btn.classList.o = btn;
  const menu = { firstChild: 'windows', insertBefore(x, y) { log.first = [x, y]; } };
  const ctx = { $: (id) => ({ dlPwa: btn, dlPwaText: text })[id], t: (k) => k, navigator: { userAgent: ua, userAgentData: brands && { brands: brands.map((brand) => ({ brand })) } },
    window: { addEventListener(k, f) { on[k] = f; }, matchMedia: (q) => ({ matches: standalone && /standalone/.test(q) }) } };
  const fresh = vm.runInNewContext(src + '; initInstall', ctx)(menu, () => log.closed++);
  fresh();
  return { btn, text, log, fresh, offer: () => { let kept = false; on.beforeinstallprompt({ preventDefault() { kept = true; }, prompt() { log.prompts++; } }); assert.ok(kept); } };
}

test('the browser dialog opens once for each offer', () => {
  const p = page(); p.offer(); p.fresh();
  assert.equal(p.btn.hidden, false);
  p.btn.click(); assert.deepEqual([p.log.prompts, p.log.closed], [1, 1]);
  p.btn.click(); assert.equal(p.log.prompts, 1); assert.equal(p.text.textContent, 'dl.pwaHow');
});

test('before the offer the entry says where the button of the browser is, and starts over when the menu opens again', () => {
  const p = page(); assert.equal(p.btn.hidden, false); assert.equal(p.text.textContent, 'dl.pwaP');
  p.btn.click(); assert.equal(p.text.textContent, 'dl.pwaHow'); assert.ok(p.btn.cls.has('how')); assert.equal(p.log.closed, 0);
  p.fresh(); assert.equal(p.text.textContent, 'dl.pwaP'); assert.ok(!p.btn.cls.has('how'));
});

test('no entry in browsers that cannot install, in a page inside another app, and in the installed app itself', () => {
  assert.equal(page({ brands: null }).btn.hidden, true);
  assert.equal(page({ brands: ['Chromium', 'Android WebView'] }).btn.hidden, true);
  const p = page({ standalone: true }); p.offer(); p.fresh(); assert.equal(p.btn.hidden, true);
});

test('first in the menu on Android, where the files are of no use', () => {
  assert.equal(page().log.first, null);
  const p = page({ ua: 'Linux; Android 10; K' }); assert.equal(p.log.first[0], p.btn);
});

test('the menu carries the entry and the site a manifest the browser accepts', () => {
  assert.match(html, /id="dlMenu"[^>]*>\s*<button type="button" role="menuitem" id="dlPwa" hidden>/);
  assert.match(html, /<link rel="manifest" href="app\/manifest\.webmanifest">/);
  const m = JSON.parse(read('app/manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  for (const s of ['192x192', '512x512']) assert.ok(m.icons.some((i) => i.sizes === s && !i.purpose), s);
});
