// What each picture shows: {view: [w, h], keep: saved settings, hash: where the page opens, run(page, lang) -> clip}
'use strict';
const people = require('./people');
const JITA = 30000142, AMARR = 30002187, AMAMAKE = 30002537, DEPOT = 33474;   // Mobile Depot
const SCAN = [['29990', 'Loki', '14 km'], ['29990', 'Loki', '15 km'], ['29990', 'Loki', '17 km'], ['29988', 'Proteus', '12 km'], ['11987', 'Guardian', '9 km'], ['11987', 'Guardian', '11 km'],
  ['22456', 'Sabre', '9 km'], ['22456', 'Sabre', '24 km'], ['28665', 'Vargur', '18 km'], ['35683', 'Hecate', '6 km'], ['670', 'Capsule', '2 km'], ['11957', 'Falcon', '1,240 km'],
  ['12038', 'Purifier', '0.8 AU'], ['19722', 'Naglfar', '2.1 AU'], ['19720', 'Revelation', '2.3 AU'], ['17738', 'Machariel', '4.6 AU'], ['17738', 'Machariel', '4.6 AU'], ['3514', 'Revenant', '-']]
  .map((r) => [r[0], r[1], r[1], r[2]].join('\t')).join('\n');
const ITERON = `[Iteron Mark V, Courier]
Damage Control II
Reinforced Bulkheads II
Reinforced Bulkheads II

Medium Shield Extender II
Medium Shield Extender II
10MN Afterburner II

Medium Core Defense Field Extender I
Medium Core Defense Field Extender I
Medium Core Defense Field Extender I

Hornet EC-300 x5

Large Skill Injector x6
Compressed Bezdnacine x2000`;
const BUSTARD = `[Bustard, Hub run]
Damage Control II
Reinforced Bulkheads II

Large Shield Extender II
Large Shield Extender II
Multispectrum Shield Hardener II

Medium Core Defense Field Extender I
Medium Core Defense Field Extender I

Mobile Depot x200`;
const CARGO = ['Tritanium\t2400000', 'Pyerite\t850000', 'Mexallon\t120000', 'Isogen\t42000', 'Nocxium\t9500', 'PLEX\t500', 'Large Skill Injector\t2', 'Mobile Depot\t40', 'Damage Control II\t120'].join('\n');
const ORES = ['Compressed Veldspar\t60000', 'Compressed Scordite\t42000', 'Compressed Pyroxeres\t18000', 'Compressed Kernite\t6500', 'Compressed Bezdnacine\t1200', 'Damaged Artificial Neural Network\t300', 'Expanded Cargohold I\t150', '1MN Afterburner I\t220'].join('\n');
// a made-up chain between real systems
function chain() {
  const now = Date.now(), h = 3600000, node = (s, x, y, o) => Object.assign({ s, x, y, t: now - h, u: now - h }, o);
  const link = (id, a, b, sa, sb, o) => Object.assign({ id, a, b, w: '', z: 2, sa, sb, t: now - h, u: now - h }, o);
  const J = [31001886, 31000885, 31000361, 30002187, 30000144, 31001231, 30002813];
  return { chain: { v: 1, n: [node(J[0], 48, 216, { h: 1, k: 'Home' }), node(J[1], 312, 96), node(J[2], 312, 336), node(J[3], 576, 96), node(J[4], 576, 264), node(J[5], 576, 408), node(J[6], 840, 408)],
    l: [link('one', J[0], J[1], 'ABC-123', 'BCD-234'), link('two', J[1], J[3], 'CDE-345', 'DEF-456'), link('three', J[0], J[2], 'EFG-567', 'FGH-678'),
      link('four', J[2], J[4], 'GHI-789', 'HIJ-890', { e: now - 60000, el: 1 }), link('five', J[2], J[5], 'IJK-901', 'JKL-012'), link('six', J[5], J[6], 'KLM-123', 'LMN-234')], g: {}, gt: {}, d: {} } };
}

const nap = (page, ms) => page.waitForTimeout(ms);
// the map with its data in: the scale has left the start picture and the live feed has had a moment
async function map(page, ms) {
  await page.waitForFunction(() => window.WCUtil && document.querySelector('.view-tab[aria-selected="true"]'));
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {});
  const fold = page.locator('#notice .notice-x');   // patch notes: another version's by the next time
  if (await fold.isVisible()) await fold.click();
  await nap(page, ms || 4000);
}
// a page of the app opened from inside, as its menu does
async function open(page, hash, ms) { await page.evaluate((h) => { location.hash = h; }, hash); await nap(page, ms || 1500); }
async function to(page, sel, gap) {   // scrolls the box an element lies in until the element is near its top
  await page.evaluate(([s, g]) => {
    const e = document.querySelector(s); let b = e.parentElement;
    while (b && !(b.scrollHeight > b.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(b).overflowY))) b = b.parentElement;
    b = b || document.scrollingElement; b.scrollTop += e.getBoundingClientRect().top - Math.max(0, b.getBoundingClientRect().top) - g;
  }, [sel, gap || 0]);
  await nap(page, 400);
}
const paste = (page, sel, text) => page.evaluate(([q, v]) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [sel, text]);
async function analyse(page, name) {
  await page.fill('#opiQ', name); await page.click('#opiGo');
  await page.waitForSelector('.opi-top', { timeout: 60000 }); await page.waitForSelector('#opiGo:not([disabled])', { timeout: 60000 }); await nap(page, 3000);
}
// the panel at the right without the row of its tabs, as tall as asked
async function panel(page, sel, w, h) {
  const b = await page.locator(sel).boundingBox();
  return { x: Math.round(b.x + b.width / 2 - w / 2), y: Math.round(b.y), width: w, height: h };
}

module.exports = {
  // the moving picture of the READMEs: a page of each tab, two seconds each
  demo: {
    async run(page, lang, snap) {
      await map(page, 12000); await snap();
      await open(page, `#route=${JITA}-${AMAMAKE}&w=0`, 9000); await snap();
      await open(page, '#mkt', 7000); await snap();
      await open(page, '#utab-pi', 7000); await page.evaluate(() => { document.getElementById('piSkd').open = false; }); await nap(page, 500); await snap();
      await open(page, '#utab-act', 4000); await snap();
    }
  },
  screen: { async run(page) { await map(page, 15000); } },
  home: { hash: '#util', async run(page) { await map(page, 3000); } },
  act: { hash: '#utab-act', async run(page) { await map(page, 3000); } },
  route: {
    view: [1280, 1000], hash: `#route=${JITA}-${AMAMAKE}&w=0`,
    async run(page) { await map(page, 10000); return panel(page, '#measureCard', 380, 700); }
  },
  jump: {
    async run(page) {
      await map(page, 3000);
      await page.evaluate(() => { location.hash = '#tool-jump'; });
      await page.fill('#jStartIn', '1DQ1-A'); await page.press('#jStartIn', 'Enter');
      await page.fill('#jGoalIn', 'Amamake'); await page.press('#jGoalIn', 'Enter');
      await nap(page, 5000);
    }
  },
  modes: {
    hash: `#route=${JITA}-${AMARR}&w=0`,
    async run(page) { await map(page, 3000); await page.click('.mode[data-mode="k7"]'); await nap(page, 12000); }
  },
  system: { view: [1280, 1000], hash: `#sys=${JITA}`, async run(page) { await map(page, 6000); return panel(page, '#infoCard', 380, 589); } },
  agents: { hash: `#sys=${JITA}`, async run(page) { await map(page, 3000); await open(page, '#tool-agents', 3000); await page.locator('#agentBox details').first().evaluate((d) => { d.open = true; }).catch(() => {}); await nap(page, 1500); } },
  kills: {
    view: [1280, 2300], hash: `#sys=${AMAMAKE}`, keep: () => ({ infoFold: { fac: true, z: false } }),
    async run(page) { await map(page, 9000); const c = await panel(page, '#info [data-sec="z"]', 380, 589); c.y -= 12; return c; }
  },
  draw: {
    hash: `#sys=${JITA}`,
    async run(page) {
      await map(page, 3000);
      await page.locator('#stage button:has(path[d^="M3 13l1-3"]), .zoom button:has(path[d^="M3 13l1-3"])').first().click();
      await nap(page, 500);
      const drag = async (tool, a, b) => { await page.click(`[data-dt="${tool}"]`); await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 12 }); await page.mouse.up(); await nap(page, 300); };
      await drag('circle', [574, 400], [660, 470]);
      await drag('arrow', [390, 610], [540, 440]);
      await drag('pen', [660, 250], [780, 300]);
    }
  },
  chain: { hash: '#chain', keep: chain, async run(page) { await map(page, 3000); } },
  heat: { hash: '#mkt', async run(page) { await map(page, 6000); } },
  market: { hash: `#mkt=${DEPOT}`, async run(page) { await map(page, 7000); } },
  haul: { hash: `#mkt=${DEPOT}`, keep: () => ({ mktHaul: { ship: 'dst', route: 'short', sell: 'sell' } }), async run(page) { await map(page, 7000); await to(page, '#mtradeH', 20); } },
  book: { hash: `#mkt=${DEPOT}`, async run(page) { await map(page, 7000); await to(page, '#mmain [data-tab="orders"]', 20); } },
  ap: {
    hash: '#utab-ap', keep: () => ({ apIn: CARGO }),
    async run(page) { await map(page, 3000); await paste(page, '#apIn', CARGO); await page.locator('#apRun').click().catch(() => {}); await nap(page, 5000); await to(page, '#apOut', 20); }
  },
  pi: { hash: '#utab-pi', async run(page) { await map(page, 3000); await nap(page, 4000); await page.evaluate(() => { document.getElementById('piSkd').open = false; }); await nap(page, 500); } },
  re: {
    hash: '#utab-re',
    async run(page) { await map(page, 3000); await paste(page, '#reIn', ORES); await page.click('#reRun'); await nap(page, 6000); }
  },
  ore: {
    hash: '#utab-ore', keep: () => ({ oreNeed: [[34, 5000000], [35, 1200000], [36, 400000], [37, 90000], [38, 20000], [39, 6000], [40, 2500]] }),
    async run(page) { await map(page, 3000); await page.click('#orRun'); await page.waitForSelector('#orOut .rf-cards'); await nap(page, 1500); await to(page, '#orMins', 10); }
  },
  lp: {
    hash: '#utab-lp', keep: () => ({ lpCfg: { co: 1000130, have: { 1000130: 250000 } } }),
    async run(page) { await map(page, 3000); await page.waitForSelector('.lps-t tbody tr'); await nap(page, 9000); }
  },
  trip: {
    hash: '#utab-haul', keep: () => ({ haulTrip: { a: JITA, b: AMARR, ship: 'dst', fit: BUSTARD, sell: 'sell' } }),
    async run(page) {
      await map(page, 3000);
      await page.fill('#htFrom', 'Jita'); await page.press('#htFrom', 'Enter'); await page.fill('#htTo', 'Amarr'); await page.press('#htTo', 'Enter');
      await paste(page, '#htFit', BUSTARD); await page.selectOption('#htSell', 'sell'); await page.click('#htRun'); await nap(page, 12000); await to(page, '#upage-haul h2', 24);
    }
  },
  gank: { hash: '#utab-gank', async run(page) { await map(page, 3000); await paste(page, '#gkIn', ITERON); await nap(page, 7000); } },
  whsites: { hash: '#utab-wh-sites', async run(page) { await map(page, 3000); await page.click('[data-ws="c:5"]'); await nap(page, 1500); await page.locator('#wrOut details').first().evaluate((d) => { d.open = true; }).catch(() => {}); await nap(page, 1000); } },
  intel: { hash: '#utab-dscan', async run(page) { await map(page, 3000); await paste(page, '#dsIn', SCAN); await page.click('#dsAsScan'); await nap(page, 4000); } },
  dscan: { url: (base) => base.replace(/CatsEye\/$/, 'd/'), async run(page) { await page.waitForSelector('#dsIn'); await nap(page, 2000); await paste(page, '#dsIn', SCAN); await page.click('#dsAsScan'); await nap(page, 4000); } },
  phone: { view: [360, 800], async run(page) { await map(page, 12000); } },
  compact: { view: [360, 800], keep: () => ({ dense: true, menuFold: true, sheetFold: true }), async run(page) { await map(page, 12000); } },
  opi: { login: true, hash: '#utab-opi', async run(page) { await map(page, 4000); await analyse(page, people.PILOT); } },
  opg: { login: true, hash: '#utab-opi', async run(page) { await map(page, 4000); await analyse(page, people.GROUP); } },
  opgdoc: { login: true, hash: '#utab-opi', async run(page) { await map(page, 4000); await analyse(page, people.GROUP); 
      for (let i = 1; i < 6 && !(await page.locator('.opi-ring').first().isVisible().catch(() => false)); i++) { await page.click(`[data-opi-at="${i}"]`); await nap(page, 1200); }   // the page of doctrines
      await nap(page, 3000); await to(page, '.opi-nav', 8); } },
  combat: {
    people: true, hash: '#utab-pvp',
    async run(page) { await map(page, 3000); await page.setInputFiles('#pvpFile', people.gamelog()); await nap(page, 2500); await page.locator('#pvpOut [data-pvp]').first().click(); await nap(page, 2500); await to(page, '.pvp-3d, #pvpOut .pv-tiles, #pvpOut h3', 60); }
  },
  assetlist: { login: true, hash: '#mkt', keep: () => ({ asHist: people.worth() }), async run(page) { await map(page, 5000); await page.click('#mnav [data-board="assets"]'); await nap(page, 9000); } },
  assetmap: { login: true, async run(page) { await map(page, 4000); await page.click('[data-layer="assets"]'); await nap(page, 9000); } }
};
