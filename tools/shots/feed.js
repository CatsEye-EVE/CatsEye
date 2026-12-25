// Reads the past hour of the live kill feed once, as an open map does (two requests a second, up to ten minutes), so that
// every picture shows the same full hour: node tools/shots/feed.js FILE. take.js runs it when its copy is older than 40 minutes.
'use strict';
const fs = require('node:fs');
const { chromium } = require('playwright');

async function readFeed(base, file) {
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.routeWebSocket(/.*/, () => { /* no session counter */ });
  await page.addInitScript(() => { localStorage.setItem('wcmap:welcome', '1'); localStorage.setItem('wcmap:noCount', 'true'); });
  await page.goto(base, { waitUntil: 'load' });
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(10000);
    const s = await page.evaluate(() => { const f = window.WCFeed.status(); return { filling: f.filling, at: f.at, n: window.WCFeed.kills().length, err: f.err }; });
    fs.writeFileSync(file, await page.evaluate(() => localStorage.getItem('wcmap:kf') || ''));
    if (s.at && !s.filling) break;
  }
  await browser.close();
}
module.exports = { readFeed };
if (require.main === module) readFeed(process.argv[3] || 'https://catseye-eve.github.io/CatsEye/', process.argv[2]);
