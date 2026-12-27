'use strict';
// Ad blockers hide what has a class or id that reads like an ad, on every site. The page itself wore one: html.ad-on
// (5.12.0 to 5.19.0), and a player with a blocker saw an empty window (2026-12-26). No name of ours may read like one.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const AD = /^(ads?|adv|advert\w*|adbox|adslot|adsense|adsby\w*|banner|sponsor\w*)([-_]|$)/i;
const own = fs.readdirSync(path.join(root, 'app')), scripts = own.filter((f) => f.endsWith('.js') && !/^(i18n|guide-)/.test(f));

test('no class or id in the style sheets and the page reads like an ad', () => {
  assert.ok(AD.test('ad-on') && AD.test('ads') && AD.test('banner_top') && !AD.test('admT') && !AD.test('add') && !AD.test('foot-room'), 'the test sees one');
  let seen = 0;
  for (const f of own.filter((x) => x.endsWith('.css'))) for (const m of read('app/' + f).replace(/\/\*[^]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}').matchAll(/[.#](-?[A-Za-z_][\w-]*)/g)) { seen++; assert.ok(!AD.test(m[1]), f + ': ' + m[1]); }
  for (const m of read('map.html').matchAll(/\b(?:id|class)="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) { seen++; assert.ok(!AD.test(c), 'map.html: ' + c); }
  assert.ok(seen > 3000, seen);
});

test('nor does a class that a script puts on an element', () => {
  let seen = 0;
  for (const f of scripts) for (const m of read('app/' + f).matchAll(/classList\.(?:add|toggle)\(\s*(['"])([\w -]+)\1/g)) { seen++; assert.ok(!AD.test(m[2]), f + ': ' + m[2]); }
  assert.ok(seen > 50, seen);
  assert.match(read('app/promo.js'), /documentElement\.classList\.toggle\('foot-room', on\)/); assert.match(read('app/theme.js'), /root\.classList\.add\('foot-room'\)/);
});
