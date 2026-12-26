// The LP calculator, its ranking and the ways between the tabs in Chrome, wide and on a phone, with made-up offers, prices and pilots:
// an item leads to its LP stores, reprocessing and a hauling report, a store to its agents and back, an opponent in the combat
// log to the analysis, a fit to the appraisal and the gank calculator. What was typed on those pages before stays saved.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { read, ROOT } = require('./helpers');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function parentPage() {
  const frame = document.querySelector('iframe'), out = document.getElementById('result'), lang = location.pathname.slice(1), at = { ko: 0, de: 4 }[lang], errors = [];
  let w, d, step = '', posts = [], offersRead = 0;
  const q = (s) => d.querySelector(s), all = (s) => [...d.querySelectorAll(s)], shown = (s) => { const e = q(s); return !!e && e.getClientRects().length > 0; };
  const check = (v, label) => { if (!v) throw Error(step + ': ' + label); };
  const tick = () => new Promise((ok) => { const x = new XMLHttpRequest(); x.onloadend = ok; x.open('GET', '/app/map.css'); x.send(); });
  const until = async (f, label) => { for (let i = 0; i < 1200; i++) { if (f()) return; await tick(); await new Promise((ok) => setTimeout(ok, 10)); } throw Error(step + ': waited for ' + label); };
  const T = (key, ...a) => w.WCText[key][at].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const put = (sel, v, type) => { const e = q(sel); check(e, 'no ' + sel); e.value = v; e.dispatchEvent(new w.Event(type || 'change', { bubbles: true })); };
  const num = (s) => +s.replace(/[^\d-]/g, ''), saved = (k) => JSON.parse(localStorage.getItem('wcmap:' + k));
  // Rifter, Tritanium, Pyerite, Gila; 21640 (Valkyrie II) hardly trades. The materials of a blueprint cost 1 each
  const PRICE = { 587: 1000000, 34: 4, 35: 10, 17715: 200e6, 21640: 5e6 }, VOL = { 21640: 0.1 }, one = (t) => PRICE[t] || 1;
  const O = (o) => Object.assign({ quantity: 1, lp_cost: 1000, isk_cost: 0, ak_cost: 0, required_items: [] }, o);
  let gila = 0;
  const OFFERS = () => [O({ offer_id: 1, type_id: 587, isk_cost: 100000 }), O({ offer_id: 2, type_id: 34, quantity: 100, lp_cost: 10, required_items: [{ type_id: 35, quantity: 1 }] }), O({ offer_id: 3, type_id: gila, lp_cost: 40000 }),
    O({ offer_id: 4, type_id: 587, ak_cost: 5 }), O({ offer_id: 5, type_id: 587, lp_cost: 0 }), O({ offer_id: 6, type_id: 21640 })];
  // the file behind the ranking: a Rifter that sells, one that hardly does, and a Gila whose orders stand at 2,000 times what is paid for it
  const RANK = { v: 1, day: '2026-12-24', days: 28, key: 'x', o: [[587, 1, 1000, 100000], [34, 100, 10, 0, 35, 1], [587, 1, 2000, 0], [21640, 1, 1000, 0], [17715, 1, 1000, 0]],
    s: [[[1000130], [0, 1]], [[1000035], [2]], [[1000036], [3]], [[1000160], [4]], [[1000137], [0]]],
    h: { jita: { 587: [5000, 50, 28, 1.55e6], 34: [1e6, 900, 28, 6], 35: [1e6, 900, 28, 15], 21640: [0.1, 0.1, 3, 5e6], 17715: [500, 50, 28, 1e5] } } };
  let ranked = false;
  const open = async (hash) => {
    await new Promise((r) => { frame.onload = r; frame.src = 'about:blank'; });
    await new Promise((r) => { frame.onload = r; frame.src = '/map.html'; });
    w = frame.contentWindow; d = frame.contentDocument;
    w.addEventListener('error', (e) => errors.push(e.message));
    w.WCMkt.stationPrices = async (st, types) => { const o = {}; types.forEach((t) => { o[t] = { sell: one(t) * 1.5, buy: one(t), sell5: one(t) * 1.5, buy5: one(t), sellVol: 1e6, buyVol: 1e6 }; }); return o; };
    // Amarr buys at three times Jita's price, so a load there pays
    w.WCMkt.orders = async (region, t) => { const h = w.WCMkt.HUBS.find((x) => x.region === region) || w.WCMkt.hub('jita'), k = h.key === 'amarr' ? 3 : 1, base = { volume_remain: 1e6, volume_total: 1e6, min_volume: 1, range: 'region', location_id: h.station, system_id: h.system, duration: 90, issued: new Date().toISOString() };
      return [Object.assign({ order_id: 1, is_buy_order: false, price: one(t) * 1.5 * k }, base), Object.assign({ order_id: 2, is_buy_order: true, price: one(t) * k }, base)]; };
    w.WCMkt.hubBook = async (h, t) => { const l = await w.WCMkt.orders(h.region, t); return { st: w.WCMkt.book(l, h.station), all: w.WCMkt.book(l, null), at: Date.now() }; };
    // rows as app/mkt.js keeps them: [day, average, highest, lowest, volume, trades]
    const today = Math.floor(Date.now() / 864e5);
    w.WCMkt.historyAt = async (h, t) => Array.from({ length: 40 }, (_, n) => [today - 40 + n, one(t) * 1.55, one(t) * 1.6, one(t), VOL[t] ? (n % 10 ? 0 : 1) : 5000, VOL[t] ? 1 : 50]);
    const net = w.WCNet.fetch, json = (v) => Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: async () => v, text: async () => JSON.stringify(v) });
    const answer = (u, o) => (/lprank\.json/.test(u) && ranked ? json(RANK) : /loyalty\/stores\/1000035/.test(u) ? json([O({ offer_id: 9, type_id: 587, lp_cost: 2000 })]) : /loyalty\/stores/.test(u) ? (offersRead++, json(OFFERS())) : /universe\/ids/.test(u) ? (posts.push(o && o.body), json({ characters: [{ id: 90000001, name: 'Bob Test' }] })) : null);
    w.WCNet.fetch = (u, ...a) => answer(String(u), a[0]) || net.call(w.WCNet, u, ...a);
    const f0 = w.fetch; w.fetch = (u, ...a) => answer(String(u && u.url || u), a[0]) || f0.call(w, u, ...a);
    await until(() => w.WCUtil && q('#utab-lp'), 'the page'); d.querySelectorAll('dialog[open]').forEach((x) => x.close());
    // after the made-up answers are in place; the page takes the address away once it is there
    if (hash) { w.location.hash = hash; await until(() => !w.location.hash, 'the address'); }
  };
  const row = (id) => q('[data-lpmore="' + id + '"]').closest('tr'), cell = (id, key) => num([...row(id).querySelectorAll('td[data-l]')].find((c) => c.dataset.l === T(key)).firstChild.textContent);
  const fits = (sel) => check(d.documentElement.scrollWidth <= w.innerWidth && all(sel + ' *').every((e) => { const r = e.getBoundingClientRect(); return !r.width || e.closest('.mscroll') || r.right <= w.innerWidth + 1; }), 'wider than the screen');
  (async () => {
    localStorage.setItem('wcmap:lang', JSON.stringify(lang)); localStorage.setItem('wcmap:welcome', '1');
    localStorage.setItem('wcmap:gankFit', JSON.stringify('[Bestower, mine]')); localStorage.setItem('wcmap:apIn', JSON.stringify('Pyerite 5')); localStorage.setItem('wcmap:haulTrip', JSON.stringify({ fit: '[Bestower, mine]', ship: 'dst' })); localStorage.setItem('wcmap:reIn', JSON.stringify('Pyerite 7'));
    step = 'the LP page'; await open(); const L = await new Promise((ok, no) => { const s = d.createElement('script'); s.src = 'data/lpstore.js'; s.onload = () => ok(w.WC_LP); s.onerror = no; d.head.appendChild(s); });
    gila = +Object.keys(L.bp).find((b) => L.bp[b][0] === 17715); check(gila, 'the blueprint of the Gila');
    q('#utab-lp').click(); await until(() => q('.lps-t tbody tr') && !all('#lpsOut .note').some((n) => n.textContent.includes(T('lps.reading', '', '').split('/')[0].trim())), 'the offers and their books');
    const fee = w.WCMkt.fees(null, 'jita'), rifter = 1e6 * (1 - fee.tax) - 1e5, mats = L.bp[gila].slice(2).reduce((s, x, i, a) => (i % 2 ? s + x * one(a[i - 1]) * 1.5 : s), 0);
    check(q('#utilNav [aria-current="page"]').id === 'utab-lp' && q('#lpsCo').value === '1000130' && offersRead === 1, 'Sisters of EVE first');
    check(cell(1, 'lps.profit') === Math.round(rifter) && Math.abs(cell(1, 'lps.per') - rifter / 1000) <= 1, 'an item: ' + cell(1, 'lps.profit'));
    check(Math.abs(cell(3, 'lps.profit') - (200e6 * (1 - fee.tax) - mats)) <= 1, 'a blueprint less its materials: ' + cell(3, 'lps.profit'));
    check(!q('[data-lpmore="6"]') && !q('[data-lpmore="4"]') && !q('[data-lpmore="5"]'), 'what cannot be weighed or sold is not in the list'); check(q('#lpsOut').textContent.includes(T('lps.hidden1')) && q('#lpsOut').textContent.includes(T('lps.skipped', 2)), 'and it says so');
    q('[data-lpthin]').click(); check(q('[data-lpmore="6"]') && row(6).textContent.includes(T('lps.days', 10)), 'shown when asked for'); q('[data-lpthin]').click();
    check(q('.rf-say').textContent === T('lps.best', all('.lps-t .icl span')[0].textContent, all('.lps-per b')[0].textContent), 'the best is on top');
    step = 'the points held'; put('[data-lp="have"]', '2500'); check(saved('lpCfg').have[1000130] === 2500, 'kept for this corporation');
    check(cell(1, 'lps.mine') === Math.round(rifter) * 2 || Math.abs(cell(1, 'lps.mine') - rifter * 2) <= 1, 'two Rifters'); check(row(3).textContent.includes(T('lps.short')) && !q('.rf-say').textContent.includes('Gila'), 'not enough for a Gila, so it is not the advice');
    q('[data-lpmore="2"]').click(); check(all('.rf-sub li').length === 4, 'sale, tax, the item asked for, the sum ' + all('.rf-sub li').length); check(num(all('.rf-sub .rf-isk')[2].textContent.replace('-', '')) === 15, 'one Pyerite from sell orders');
    const was = cell(1, 'lps.profit'); put('[data-lp="side"]', 'sell'); check(cell(1, 'lps.profit') > was, 'more as a sell order'); put('[data-lp="side"]', 'buy');
    put('#lpsQ', 'rift', 'input'); await until(() => all('[data-lpmore]').length === 1, 'the search'); put('#lpsQ', '', 'input'); await until(() => all('[data-lpmore]').length === 3, 'all again');
    fits('.lps'); check(!/undefined|NaN|\{\d\}|lps\./.test(q('.lps').textContent), 'broken text');

    step = 'a store and its agents'; q('[data-lpgo="agents"]').click(); await until(() => shown('#agentCard .lp-go') && !d.querySelector('.v-util'), 'the list on the map');
    check(saved('agentFind').co === 1000130 && all('#agentCard .lp-go').every((b) => b.dataset.lpCo === '1000130'), 'of this corporation');
    q('#agentCard .lp-go').click(); await until(() => shown('.lps-t') && q('#lpsCo').value === '1000130', 'and back'); check(offersRead === 1, 'without reading the offers again');

    step = 'the ranking'; ranked = true; await open(); q('#utab-lp').click(); await until(() => shown('.lps-t'), 'the store'); q('[data-lpview="rank"]').click();
    const top = () => all('#lprOut tbody tr:not(.rf-sub)'), said = () => shown('#lprOut .rf-say') && q('#lprOut .rf-say').textContent, name = (i) => top()[i].querySelector('.lpr-n').textContent, corp = (c) => { const x = w.WC_LP.co.find((r) => r[0] === c); return x[3 + at]; };
    // the two sides stand beside each other: 0 into buy orders, 1 with a sell order
    const side = (i, k) => top()[i].querySelectorAll('td.lps-per')[k], one1 = (i, k) => side(i, k).querySelector('b').textContent, lines = (i, k) => [...side(i, k).querySelectorAll('small')].map((x) => x.textContent), total = (i, k) => num(lines(i, k)[0]);
    await until(said, 'the answer'); const per = rifter / 1000, perSell = (1.5e6 * (1 - fee.tax - fee.broker) - 1e5) / 1000;
    check(top().length === 3 && name(0) === '1. ' + corp(1000130) && name(1) === '2. ' + corp(1000035) && name(2) === '3. ' + corp(1000160), 'by what a point brings: ' + top().map((r) => r.textContent).join(' | '));
    check(said() === T('lpr.bestB', corp(1000130), one1(0, 0)) + ' ' + T('lpr.bestS', corp(1000130), one1(0, 1)) && Math.abs(num(one1(0, 0)) - per) <= 1 && Math.abs(num(one1(0, 1)) - perSell) <= perSell * 0.01, 'the best one, both ways: ' + said() + ' ' + perSell);
    check(top().every((r) => r.querySelectorAll('td.lps-per').length === 2 && r.querySelectorAll('.lpr-off').length === 1), 'both values in every row');
    check(Math.abs(total(2, 0) - 100 * 1e5 * (1 - fee.tax)) <= 1, 'the absurd orders for a Gila count at what is paid for it: ' + top()[2].textContent); check(q('#lprOut').textContent.includes(T('lpr.out1')), 'the store with nothing that sells is left out, and it says so');
    check(!q('#lprOut').textContent.includes(corp(1000137)), 'agents that give no missions'); fits('.lps');
    q('#lprOut [data-lrmore]').click(); check(num(q('#lprOut .rf-out .rf-isk').textContent) === Math.round(rifter * 100), 'a hundred Rifters for 100,000 points: ' + q('#lprOut .rf-out').textContent); fits('.lps');
    const nf = w.WCAppraisal.nf, sold = () => q('#lprOut .rf-out li .rf-why').textContent, time = () => lines(0, 0).slice(1).join('|');
    check(q('#lprOut .lpr-top small').textContent === T('lpr.vol', nf(1000, 0)) && sold() === T('lpr.volOf', nf(1000, 0), nf(5000, 0), 20) && time() === T('lpr.quick'), 'a fifth of a day of trade, in the row and under it: ' + sold() + time());
    put('[data-lr="lp"]', '10000000'); const sum = total(0, 0); check(time() === T('lpr.slow', nf(7, 0)) + '|' + T('lpr.perDay', nf(+(sum / 7).toPrecision(3), 0)), 'a week of selling, and what a day of it leaves: ' + time()); fits('.lps');
    check(!/undefined|NaN|\{\d\}|lp[rs]\./.test(q('.lps').textContent), 'broken text');
    check(all('#lprOut .lpr-two .lpr-way').map((x) => x.textContent).join('|') === T('pi.sellB') + '|' + T('pi.sellS'), 'what is exchanged, for both ways');
    q('[data-lrsort="sell"]').click(); await until(said, 'the other order'); check(saved('lpCfg').side === 'sell' && q('[data-lr="side"]').value === 'sell' && q('#lprOut th[aria-sort] button').dataset.lrsort === 'sell' && said().startsWith(T('lpr.bestS', corp(1000130), one1(0, 1))) && side(0, 0).classList.contains('lpr-off'), 'ordered by the sell orders: ' + said()); fits('.lps');
    put('[data-lr="side"]', 'buy'); await until(said, 'and back'); check(saved('lpCfg').side === 'buy' && side(0, 1).classList.contains('lpr-off'), 'by the buy orders again');
    put('[data-lr="lp"]', '2000'); check(saved('lpCfg').rank.lp === 2000 && num(q('#lprOut .lps-sum .rf-isk').textContent) === Math.round(rifter * 2), 'another amount of points'); put('[data-lr="lp"]', 'x'); check(q('[data-lr="lp"]').value.replace(/\D/g, '') === '2000', 'nonsense is not taken');
    put('[data-lr="lv"]', '0'); check(top()[0].textContent.includes(T('lpr.also1')) && q('[data-lr="dv"]').disabled && q('#lprOut').textContent.includes(corp(1000137)) && q('#lprOut').textContent.includes(T('lpr.noAg')), 'every store, and who has no agents'); put('[data-lr="lv"]', '4');
    q('#lprOut [data-lrmore]').click(); all('#lprOut [data-lrmore]')[1].click(); q('#lprOut [data-lrstore]').click(); await until(() => shown('.lps-t') && q('#lpsCo').value === '1000035' && !shown('#lpsRank'), 'its store');
    await until(() => all('[data-lpmore]').length === 1 && q('[data-lpmore="9"]'), 'with the offers of this store, not of the one before'); check(saved('lpCfg').view === 'store', 'kept');
    q('[data-lpview="rank"]').click(); await until(() => shown('#lprOut [data-lragents]'), 'back in the ranking'); q('#lprOut [data-lragents]').click(); await until(() => shown('#agentCard .lp-go') && !d.querySelector('.v-util'), 'its agents on the map');
    check(saved('agentFind').co === 1000035 && saved('agentFind').lv === 4 && saved('agentFind').dv === 0 && saved('agentFind').sec === 'hi', 'the ones asked for');
    ranked = false; await open(); q('#utab-lp').click(); await until(() => shown('#lprOut [data-lrretry]'), 'a file that is not there is said'); ranked = true; q('#lprOut [data-lrretry]').click(); await until(said, 'and read again');
    ranked = false; q('[data-lpview="store"]').click(); put('[data-lp="co"]', '1000130'); await until(() => all('[data-lpmore]').length === 3, 'the store as it was');

    step = 'an item'; await open('#mkt=17715'); await until(() => shown('#mlinks button'), 'where it leads'); check(all('#mlinks button').map((b) => b.dataset.page).join() === 're,lp', all('#mlinks button').map((b) => b.dataset.page).join());
    await until(() => q('[data-act="haulrep"][data-to="amarr"]'), 'a load that pays'); const n = q('[data-act="haulrep"][data-to="amarr"]').dataset.q; fits('#mmain');
    q('#mlinks [data-page="lp"]').click(); await until(() => shown('.lps-find') && q('[data-lpmore]'), 'its stores'); check(all('[data-lpmore]').length === 1 && all('#lpsCo option').length === num(T('link.lp', w.WCLpStore.sellers(w.WC_LP, 17715).length)), 'only the stores that give it');
    check(w.WCLpStore.sellers(w.WC_LP, 17715).includes(+q('#lpsCo').value), 'one of them is open'); q('[data-lpall]').click(); check(all('#lpsCo option').length === w.WC_LP.co.length && !q('.lps-find'), 'all again');
    q('[data-lpitem]').click(); await until(() => shown('#mlinks'), 'back at an item');
    step = 'reprocessing'; await open('#mkt=17715'); await until(() => shown('#mlinks [data-page="re"]'), 'the button'); q('#mlinks [data-page="re"]').click(); await until(() => shown('#reOut .rf-say'), 'the answer'); check(/\t1$/.test(q('#reIn').value) && saved('reIn') === 'Pyerite 7', 'the typed list stays saved');
    step = 'hauling'; await open('#mkt=17715'); await until(() => q('[data-act="haulrep"][data-to="amarr"]'), 'the button'); q('[data-act="haulrep"][data-to="amarr"]').click(); await until(() => shown('#htFit') && q('#htFit').value, 'the report');
    check(q('#htFit').value === 'Gila\t' + n && saved('haulTrip').fit === '[Bestower, mine]' && saved('haulTrip').a === 30000142 && saved('haulTrip').b === 30002187, 'the load and the way, the typed fit stays saved ' + q('#htFit').value);

    step = 'an opponent'; await open('#utab-pvp'); await until(() => q('#pvpFile') && shown('#pvpCard'), 'the combat log');
    const s = (n) => '[ 2026.12.24 18:00:' + String(n).padStart(2, '0') + ' ]', line = (n, dir, c) => s(n) + ' (combat) <color=0x' + c + '><b>300</b> <color=0x77ffffff><font size=10>' + dir + '</font> <b><color=0xffffffff>Bob Test[BAD](Rifter)</b><font size=10><color=0x77ffffff> - 200mm AutoCannon II - Hits';
    const log = ['-----', '  Gamelog', '  Listener: Ann Test', '  Session Started: 2026.12.24 17:59:00', '-----', s(0) + ' (None) Jumping from Nourvukaiken to Tama', line(1, 'to', 'ff00ffff'), line(5, 'to', 'ff00ffff'), line(9, 'from', 'ffcc0000')].join('\r\n');
    const dt = new w.DataTransfer(); dt.items.add(new w.File([log], '20261224_175900_1.txt', { type: 'text/plain' })); q('#pvpFile').files = dt.files; q('#pvpFile').dispatchEvent(new w.Event('change', { bubbles: true }));
    await until(() => q('#pvpOut [data-pvp]') || q('[data-pvfoe]'), 'the fight'); if (!q('[data-pvfoe]')) q('#pvpOut [data-pvp]').click(); await until(() => shown('[data-pvfoe]'), 'the name');
    posts = []; q('[data-pvfoe]').click(); await until(() => shown('#upage-opi') && q('#opiIn, #upage-opi textarea, #upage-opi input'), 'the analysis'); await until(() => (q('#opiIn') || q('#upage-opi textarea')).value === 'Bob Test', 'of this pilot'); check(posts.length && posts[0].includes('Bob Test'), 'looked up by name');

    step = 'a fit'; const box = q('#upage-opi'), host = [...box.querySelectorAll('*')].find((e) => e.id === 'opi' || e.classList.contains('opi')) || box.firstElementChild;
    await until(() => w.WCFit && w.WCOpIntel, 'the drawing of fits');
    const press = (k) => { const b = d.createElement('button'); b.dataset.fitGo = k; b.dataset.fit = JSON.stringify({ hull: 587, rack: { low: [2048], mid: [447], high: [2873, 2873], rig: [], sub: [], bay: [[2456, 3]] } }); (q('#opiIn') || q('#upage-opi textarea')).parentNode.appendChild(b); b.click(); };
    press('ap'); await until(() => shown('#mktAp #apIn') && /^\[Rifter, /.test(q('#apIn').value), 'in the appraisal'); check(/Damage Control II/.test(q('#apIn').value) && /Hobgoblin II x3/.test(q('#apIn').value), q('#apIn').value);
    await until(() => q('#apOut .ap-t'), 'priced'); check(saved('apIn') === 'Pyerite 5', 'the typed list stays saved');
    q('.view-tab[data-view="util"]').click(); q('#utab-opi').click(); await until(() => shown('#upage-opi'), 'back'); press('gank'); await until(() => shown('#gkIn') && /^\[Rifter, /.test(q('#gkIn').value), 'in the gank calculator'); check(saved('gankFit') === '[Bestower, mine]', 'the typed fit stays saved');

    step = 'points out of the game'; const typed = saved('lpCfg'); localStorage.removeItem('wcmap:lpCfg'); await open();
    const who = [{ id: 90000001, name: 'Ann Test' }, { id: 90000002, name: 'Cid Test' }], may = {}, on = []; let read = 0, out1 = false, wanted = null, down = false; offersRead = 0;
    const LP = { 90000001: [{ corporation_id: 1000130, loyalty_points: 2500 }, { corporation_id: 1000035, loyalty_points: 90000 }, { corporation_id: 5, loyalty_points: 9 }], 90000002: [] };
    Object.assign(w.WCSSO, { available: () => true, chars: () => (out1 ? [] : who), current: () => (out1 ? null : who[0]), has: (s, id) => !out1 && s === 'esi-characters.read_loyalty.v1' && !!may[id], on: (f) => on.push(f), lastLogin: () => null,
      login: async (s, d2, id) => { wanted = [s.join(), id]; may[id] = 1; }, esi: async (p) => { read++; if (down) throw Error('down'); return { body: LP[+/characters\/(\d+)\/loyalty\/points/.exec(p)[1]] }; } });
    q('#utab-lp').click(); await until(() => q('[data-lpgrant]') && q('.lps-t'), 'the button'); check(!read && q('#lpsCo').value === '1000130' && q('[data-lp="who"]').options.length === 2, 'nothing is read before it is allowed');
    q('[data-lpgrant]').click(); await until(() => q('.lps-chip') && q('.lps-t'), 'the points'); check(wanted.join('|') === 'esi-characters.read_loyalty.v1|90000001', 'one permission, for this character: ' + wanted);
    check(q('#lpsCo').value === '1000035' && num(q('[data-lp="have"]').value) === 90000, 'the store with the most points is open'); check(all('.lps-chip').length === 2 && q('#lpsCo optgroup').label === T('lps.myStores') && q('#lpsCo optgroup').children.length === 2, 'the stores with points come first');
    check(all('#lpsCo option').length === w.WC_LP.co.length, 'every store is there once');
    q('.lps-chip[data-lpco="1000130"]').click(); await until(() => q('.lps-t') && q('#lpsCo').value === '1000130', 'another store'); check(num(q('[data-lp="have"]').value) === 2500 && q('.lps-chip[data-lpco="1000130"]').getAttribute('aria-pressed') === 'true', 'with its points');
    put('[data-lp="have"]', '7000'); check(num(q('[data-lp="have"]').value) === 7000 && q('#lpsWho').textContent.includes(T('lps.typed', '|').split('|')[0].trim()) && !Object.keys(saved('lpCfg').have).length, 'a number typed over them counts, and is not kept');
    read = 0; on.forEach((f) => f()); await tick(); check(!read && num(q('[data-lp="have"]').value) === 7000, 'a login elsewhere that changes nothing here');
    q('[data-lpback]').click(); check(num(q('[data-lp="have"]').value) === 2500 && !q('[data-lpback]'), 'back to the points of the game'); fits('.lps');
    may[90000002] = 1; down = true; put('[data-lp="who"]', '90000002'); await until(() => q('[data-lpread]'), 'a failure is said'); read = 0; on.forEach((f) => f()); await tick(); check(!read, 'not asked again and again'); check(!q('.lps-chip') && q('[data-lp="have"]').value === '', 'without the points of the other one');
    down = false; q('[data-lpread]').click(); await until(() => q('#lpsWho').textContent.includes(T('lps.noLp', 'Cid Test')), 'a character without points'); put('[data-lp="who"]', '90000001'); await until(() => all('.lps-chip').length === 2, 'the first one again');
    out1 = true; on.forEach((f) => f()); await until(() => !q('.lps-chip'), 'signed out'); check(q('[data-lpgrant]') && q('[data-lp="have"]').value === '' && !q('[data-lp="who"]'), 'the points go with the login'); check(!/undefined|NaN|\{\d\}|lps\./.test(q('.lps').textContent), 'broken text');
    localStorage.setItem('wcmap:lpCfg', JSON.stringify(typed)); check(!Object.keys(localStorage).some((k) => /90000/.test(localStorage.getItem(k)) && /lp/i.test(k)), 'nothing of it stays on the device');
    check(!errors.length, errors.join(', '));
    out.textContent = 'LINKS_RESULT PASS';
  })().catch((e) => { out.textContent = 'LINKS_RESULT FAIL ' + e.message + ' ' + errors.join(', '); });
}

test('the LP calculator, its ranking and the ways between the tabs in Chrome, desktop and phone', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 120000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'ko' || file === 'de') return send('text/html; charset=utf-8', '<!doctype html><output id="result"></output><iframe ' + (file === 'ko' ? 'width="1440" height="900"' : 'width="390" height="844"') +
      ' style="border:0"></iframe><script>(' + parentPage.toString() + ')()</script>');
    if (file === 'map.html') return send('text/html; charset=utf-8', read(file).replace(/connect-src [^;]+;/, "connect-src 'self';").replace(/img-src [^;]+;/, "img-src 'self' data: blob:;"));
    if (/^(app|data)\/[\w.-]+\.(js|css)$/.test(file) && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT, file)))
      return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css', read(file));
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  await Promise.all(['ko', 'de'].map(async (lang) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-links-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1500,1000', '--virtual-time-budget=60000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 80000, maxBuffer: 4000000 });
    const result = stdout.match(/LINKS_RESULT ([^<]+)/);
    assert.ok(result, lang + ': missing test result ' + stdout.slice(-260));
    assert.equal(result[1].trim(), 'PASS', lang);
  }));
});
