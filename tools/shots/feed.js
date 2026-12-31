// Keeps the live kill feed read in a page of its own, as an open map does (two requests a second, the first hour takes up to
// ten minutes). Every picture starts from its latest copy: one older than 90 seconds would show as delayed.
'use strict';
const fs = require('node:fs');
const { chromium } = require('playwright');

// {read() -> the feed as the page saves it, close()}; file keeps the last copy, so that a second run starts at once
async function openFeed(base, file) {
  const browser = await chromium.launch(), page = await browser.newPage();
  const saved = fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < 40 * 60000 ? fs.readFileSync(file, 'utf8') : '';
  const read = async () => {
    const kf = await page.evaluate(() => localStorage.getItem('wcmap:kf') || '');
    if (kf) fs.writeFileSync(file, kf);
    return kf;
  };
  await page.routeWebSocket(/.*/, () => { /* no session counter */ });
  await page.addInitScript((kf) => {
    localStorage.setItem('wcmap:welcome', '1'); localStorage.setItem('wcmap:noCount', 'true');
    if (kf && !localStorage.getItem('wcmap:kf')) localStorage.setItem('wcmap:kf', kf);
  }, saved);
  await page.goto(base, { waitUntil: 'load' });
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(10000);
    const s = await page.evaluate(() => window.WCFeed.status());
    await read();
    if (s.at && !s.filling && !s.stale && !s.syncing) break;
  }
  return { read, close: () => browser.close() };
}
module.exports = { openFeed };
