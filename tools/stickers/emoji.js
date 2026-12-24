// The still emoji of the Discord server: node tools/stickers/emoji.js <folder with the stones> [output folder]
// Still, because moving emoji need Nitro. 128 x 128, no words: in a line of chat an emoji is about 22 pixels high, so the head
// fills the picture and carries at most one large sign. The file name becomes the name of the emoji. Called by make.py.
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const { head, limb, paw, coin, heart, text, defs, fontCss, INK } = require('./draw.js'), { eye } = require('../discord_kit.js');
const [stones, dir] = process.argv.slice(2), out = path.resolve(dir || path.join(__dirname, '..', '..', 'assets', 'brand', 'discord', 'emoji'));
// the head round (160, 131), moved to (x, y) and enlarged
const H = (o, k = 1.33, x = 160, y = 160) => `<g transform="translate(${x},${y}) scale(${k}) translate(-160,-131)">${head(o)}</g>`;
const at = (x, y, k, body) => `<g transform="translate(${x},${y}) scale(${k})">${body}</g>`;
const sign = `<path d="M0,-32L33,25H-33Z" fill="#ff3b2a" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M0,-13V7M0,15.5V16" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`;
const check = `<circle r="30" fill="#2fbf71" stroke="${INK}" stroke-width="6"/><path d="M-13,1L-4,11L14,-10" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
const tag = `<path d="M0,-46L34,-16V46H-34V-16Z" fill="#ffc24f" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><circle cy="-20" r="7" fill="${INK}"/><path d="M0,-4C9,8 9,24 0,37C-9,24 -9,8 0,-4Z" fill="#a85a08"/>`;
const vein = [[INK, 17], ['#ff3b2a', 9]].map(([c, w]) => `<path d="M-30,-9C-14,-9 -9,-14 -9,-30M30,-9C14,-9 9,-14 9,-30M-30,9C-14,9 -9,14 -9,30M30,9C14,9 9,14 9,30" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
const halo = ['stroke="' + INK + '" stroke-width="22"', 'stroke="#ffd45c" stroke-width="11"'].map((x) => `<ellipse cx="160" cy="46" rx="68" ry="19" fill="none" ${x}/>`).join('');
// a wider white edge than on the stickers, so that the black cat still stands out at 22 pixels on a dark screen
const EDGED = `<filter id="edge" x="0" y="0" width="320" height="320" filterUnits="userSpaceOnUse"><feGaussianBlur in="SourceAlpha" stdDeviation="6.5"/><feComponentTransfer result="o"><feFuncA type="linear" slope="16" intercept="-1.3"/></feComponentTransfer><feFlood flood-color="#fffaf5"/><feComposite in2="o" operator="in" result="w"/><feMerge><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
const FUR = '#1d1413', EDGE = '#ff8a55', stone = (n) => `<image href="data:image/png;base64,${stones ? fs.readFileSync(path.join(stones, n + '_00.png')).toString('base64') : ''}" x="14" y="14" width="292" height="292"/>`;
const E = {
  cat_o7: () => at(-28, 10, 1.1, head({ tilt: -3, mouth: 'w' }) + limb('M286,190L254,236', 50, EDGE) + limb('M286,190L254,236', 40, FUR) + limb('M232,118L286,190', 50, EDGE) + limb('M232,118L286,190', 40, FUR) + limb('M286,190L278,202', 40, FUR) + '<path d="M216,108l10,13M229,99l7,14" stroke="#ff8a55" stroke-width="5" stroke-linecap="round"/>'),
  cat_happy: () => H({ mood: 'happy', mouth: 'open', blush: 1 }),
  cat_love: () => H({ mood: 'happy', mouth: 'open', blush: 1, tilt: -4 }, 1.24, 148, 172) + heart(262, 74, 4.6),
  cat_wink: () => H({ moodL: 'happy', mouth: 'open', tilt: -4 }),
  cat_shock: () => H({ mood: 'wide', gaze: 1, ear: 1, mouth: 'o', gape: 13 }, 1.34, 160, 152),
  cat_sleep: () => H({ mood: 'closed', mouth: 'w', tilt: -5, ear: .3 }, 1.24, 146, 180) + text('Z', 268, 116, 128, '#9fc6ff', 10),
  cat_peek: () => H({ look: 1, pupil: 1.7, mouth: 'none' }, 1.36, 160, 208) + limb('M66,286V330', 58, EDGE) + limb('M66,286V330', 47, FUR) + limb('M254,286V330', 58, EDGE) + limb('M254,286V330', 47, FUR)
    + '<path d="M58,268v15M75,268v15M246,268v15M263,268v15" stroke="#ff8a55" stroke-width="5" stroke-linecap="round"/>',
  cat_angry: () => H({ open: .55, pupil: .7, ear: .45, mouth: 'flat' }, 1.28, 152, 170) + at(262, 66, 1.35, vein),
  cat_camp: () => H({ open: .62, pupil: .8, ear: .35, mouth: 'flat' }, 1.24, 146, 146) + at(248, 240, 1.9, sign),
  cat_fixed: () => H({ moodL: 'happy', mouth: 'open', tilt: -3 }, 1.24, 146, 146) + at(250, 244, 1.75, check),
  cat_buy: () => H({ mood: 'wide', gaze: .8, mouth: 'open' }, 1.24, 146, 150) + at(250, 244, 2.35, coin(0, 0)),
  cat_sell: () => H({ moodL: 'happy', mouth: 'open', tilt: -3 }, 1.24, 146, 146) + `<g transform="translate(250,232) rotate(-12) scale(1.45)">${tag}</g>`,
  cat_rip: () => H({ mood: 'x', mouth: 'flat', tilt: 3, ear: .45 }, 1.24, 160, 188) + halo,
  gem_silver: () => stone('silver'), gem_ruby: () => stone('ruby'), gem_obsidian: () => stone('obsidian'), gem_vip: () => stone('vip'),
  catseye: () => `<g transform="translate(160,164) scale(.37) translate(-414,-412)">${eye({ rings: false, id: 'm' })}</g>`
};
if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 128, height: 128 } });
  await p.setContent(`<style>${fontCss} html,body{margin:0;background:transparent}</style><div id="r"><span style="font:700 40px 'Saira Semi Condensed'">Z</span></div>`);
  await p.evaluate(() => document.fonts.ready);
  for (const n of Object.keys(E)) {
    await p.evaluate(async (h) => { document.getElementById('r').innerHTML = h; const im = document.querySelector('image'); if (im) { const x = new Image(); x.src = im.getAttribute('href'); await x.decode(); } },
      `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 320 320" style="display:block">${defs}${EDGED}${n === 'catseye' ? E[n]() : `<g filter="url(#edge)"><g transform="translate(6.4,6.4) scale(.96)">${E[n]()}</g></g>`}</svg>`);
    await p.screenshot({ path: path.join(out, n + '.png'), omitBackground: true });
  }
  await b.close();
  console.log(Object.keys(E).length + ' emoji in ' + out);
})();
