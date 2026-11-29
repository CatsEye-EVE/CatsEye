// Gallery/link-preview picture for the published map: 1200×630 JPEG at dist/map/thumb.jpg.
// Run after `python3 tools/build_map.py ... --bundle`:  node tools/map_thumb.js
'use strict';
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('wcmap:lang', '"ko"');
      localStorage.setItem('wcmap:mode', '"sov"');
      localStorage.setItem('wcmap:layers', JSON.stringify({ turnur: true, thera: true, poch: false, camp: true }));
    } catch (e) { /* ignore */ }
  });
  const page = await ctx.newPage();
  await page.goto('file://' + path.join(root, 'map.html'));
  await page.addStyleTag({ content: '.app{grid-template-columns:minmax(0,1fr)!important;grid-template-areas:"bar" "stage"!important}.side,.hint,.zoom,.refresh,.bar-end{display:none!important}' });
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.getElementById('zfit').click());
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(root, 'dist', 'map', 'thumb.jpg'), type: 'jpeg', quality: 86 });
  await browser.close();
  console.log('dist/map/thumb.jpg');
})();
