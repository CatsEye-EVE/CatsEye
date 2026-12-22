// assets/map-start.webp: every system as a grey dot on nothing, cut to the map's edges. map.css shows it where the map
// will be while the page of someone without a kept picture starts. Run again only when the systems move:
//   node tools/map_start.js
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..'), out = path.join(root, 'assets', 'map-start.webp');
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.addScriptTag({ path: path.join(root, 'data', 'map.js') });
  const url = await page.evaluate(() => {
    const s = window.WC_MAP.s.map((r) => [r[3], -r[4]]), xs = s.map((p) => p[0]), ys = s.map((p) => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), h = 560, k = h / (Math.max(...ys) - y0);
    const c = document.createElement('canvas'); c.height = h; c.width = Math.round((Math.max(...xs) - x0) * k);
    const g = c.getContext('2d'); g.fillStyle = 'rgb(128, 128, 128)';
    s.forEach((p) => { g.beginPath(); g.arc((p[0] - x0) * k, (p[1] - y0) * k, 1, 0, 7); g.fill(); });
    // four steps of transparency are enough for dots and a quarter of the size
    const d = g.getImageData(0, 0, c.width, h);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 128; d.data[i + 3] = Math.round(d.data[i + 3] / 85) * 48; }
    g.putImageData(d, 0, 0);
    return c.toDataURL('image/webp', 0.1);
  });
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  await browser.close();
  console.log(out, fs.statSync(out).size);
})();
