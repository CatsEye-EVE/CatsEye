// The two pages Reprocessing and Compressed ore of the Industry tab in Chrome, wide and on a phone, with made-up prices and a
// made-up login: the answer comes first, the skills and the tax change it, and old settings and links still work.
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
  const frame = document.querySelector('iframe'), out = document.getElementById('result'), lang = location.pathname.slice(1), at = { ko: 0, ru: 2 }[lang], phone = frame.width < 600;
  const EVIL = '"><img src=x data-evil onerror="parent.evil=1">', errors = [];
  let w, d, copied = '', skills = 0, step = '', adjust = 0;
  const q = (s) => d.querySelector(s), all = (s) => [...d.querySelectorAll(s)], shown = (s) => { const e = q(s); return !!e && e.getClientRects().length > 0; };
  const check = (v, label) => { if (!v) throw Error(step + ': ' + label); };
  const tick = () => new Promise((ok) => { const x = new XMLHttpRequest(); x.onloadend = ok; x.open('GET', '/app/map.css'); x.send(); });
  const until = async (f, label) => { for (let i = 0; i < 400; i++) { if (f()) return; await tick(); await new Promise((ok) => setTimeout(ok, 10)); } throw Error(step + ': waited for ' + label); };
  const T = (key, ...a) => w.WCText[key][at].replace(/\{(\d)\}/g, (_, n) => a[n]);
  const put = (sel, v, type) => { const e = q(sel); check(e, 'no ' + sel); e.value = v; e.dispatchEvent(new w.Event(type || 'change', { bubbles: true })); };
  const num = (s) => +s.replace(/[^\d]/g, '');
  const cards = (p) => all(p + ' .rf-card b').map((b) => num(b.textContent));
  const PRICE = { 62516: 10, 34: 4, 587: 1000000 };                  // Compressed Veldspar, Tritanium, Rifter; the rest 1
  const open = async (hash) => {
    await new Promise((r) => { frame.onload = r; frame.src = 'about:blank'; });
    await new Promise((r) => { frame.onload = r; frame.src = '/map.html' + (hash || ''); });
    w = frame.contentWindow; d = frame.contentDocument;
    w.addEventListener('error', (e) => errors.push(e.message));
    Object.defineProperty(w.navigator, 'clipboard', { configurable: true, value: { writeText: async (s) => { copied = s; } } });
    const one = (t) => PRICE[t] || 1;
    w.WCMkt.stationPrices = async (st, types) => { const o = {}; types.forEach((t) => { o[t] = { sell: one(t) * 1.5, buy: one(t), sell5: one(t) * 1.5, buy5: one(t) }; }); return o; };
    w.WCMkt.orders = async (region, t) => [{ is_buy_order: false, price: one(t) * 1.5, volume_remain: 1e12, location_id: 60003760, system_id: 30000142 }, { is_buy_order: true, price: one(t), volume_remain: 1e12, location_id: 60003760, system_id: 30000142, range: 'station' }];
    const net = w.WCNet.fetch; w.WCNet.fetch = (u, ...a) => (/markets\/prices/.test(u) ? (adjust++, Promise.resolve({ ok: true, status: 200, json: async () => [{ type_id: 34, adjusted_price: 2, average_price: 9 }] })) : net(u, ...a));
    Object.assign(w.WCSSO, { available: () => true, chars: () => [{ id: 7, name: 'Pilot ' + EVIL }], current: () => ({ id: 7, name: 'Pilot' }), enabled: () => true,
      esi: async (p) => { if (/skills/.test(p)) { skills++; return { body: { skills: [{ skill_id: 3385, active_skill_level: 5 }, { skill_id: 3389, active_skill_level: 4 }, { skill_id: 12196, active_skill_level: 5 }] } }; } throw Error('offline'); } });
    await until(() => w.WCUtil && q('#utab-re'), 'the page'); d.querySelectorAll('dialog[open]').forEach((x) => x.close());
  };
  (async () => {
    localStorage.setItem('wcmap:lang', JSON.stringify(lang)); localStorage.setItem('wcmap:welcome', '1');
    localStorage.setItem('wcmap:apCfg', JSON.stringify({ hub: 'jita', ore: 0.9063 }));
    step = 'reprocessing'; await open(); q('#utab-re').click();
    await until(() => shown('#reIn') && q('#reRun').textContent, 'its page');
    check(!shown('#apIn') && !q('#upage-re .ap-sum') && q('#utilNav [aria-current="page"]').id === 'utab-re', 'a page of its own, without the appraisal');
    await until(() => skills === 1 && q('#upage-re .pi-sko'), 'the skills of the character logged in');
    check(!localStorage.getItem('wcmap:refine'), 'levels read from a character are not saved, so synced devices do not overwrite each other');
    q('#reRun').click(); check(q('#reSay').textContent === T('ap.empty'), 'nothing pasted');
    put('#reIn', 'Compressed Veldspar 1000\nRifter 2\nTritanium 5\nVeldspar 7\n' + EVIL, 'input'); q('#reRun').click();
    await until(() => q('#reOut .rf-say') && q('#reOut').textContent.includes(w.WCText['ap.checked'][at].split('{0}').sort((a, b) => b.length - a.length)[0]), 'the order books');
    // 53% x 1.12 x 1.055, Reprocessing V, Efficiency IV, no skill for the ore, no implant
    const trit = Math.floor(10 * 400 * 0.53 * 1.12 * 1.055 * 1.15 * 1.08 + 1e-6);
    check(q('#reOut').firstElementChild.matches('.rf-say') && q('.rf-say').textContent === T('rfn.re.head', '1', '1'), 'the answer comes first: ' + q('.rf-say').textContent);
    check(all('#reOut tbody tr').length === 4 && all('.rf-re').length === 1 && all('.rf-no').length === 2, 'a verdict for every item');
    const c = cards('#reOut'); check(c[1] === 10000 + 2e6 + 20 + 7 && c[0] === c[1] - 10000 + trit * 4 && c[2] < c[0], 'the sums ' + c);
    check(q('.rf-re').textContent.includes('+'), 'the difference'); check(q('#reOut .ap-warn li').textContent === EVIL, 'the unread line is text');
    q('.rf-re [data-rfmore]').click(); check(num(q('.rf-sub li > span').textContent) === trit && q('.rf-re [data-rfmore]').getAttribute('aria-expanded') === 'true', 'the materials');
    q('[data-rfcopy="re"]').click(); check(/\t1000$/.test(copied) && !copied.includes('\n'), 'copied ' + copied);
    q('[data-rffilter="sell"]').click(); check(all('#reOut tbody tr').length === 1, 'only what sells better'); q('[data-rffilter=""]').click();

    step = 'tax'; check(!adjust, 'no tax, no question for adjusted prices');
    put('#upage-re [data-rf="tax"]', '10'); await until(() => adjust === 1 && cards('#reOut')[0] === c[0] - Math.round(trit * 2 * 0.1), 'the tax on adjusted prices ' + cards('#reOut'));
    put('#upage-re [data-rf="place"]', 'npc'); check(q('#upage-re [data-rf="tax"]').value === '5' && !q('#upage-re [data-rf="rig"]'), 'an NPC station: 5%, no rig');
    put('#upage-re [data-rf="place"]', 'own'); put('#upage-re [data-rf="ownOre"]', '50'); put('#upage-re [data-rf="tax"]', '0');
    await until(() => cards('#reOut')[0] === c[1], 'half the minerals are worth less than the ore ' + cards('#reOut'));
    put('#upage-re [data-rf="place"]', 'tatara'); put('#upage-re [data-rfsk="3385"]', '0'); check(q('#upage-re .pi-skc') && d.activeElement !== null, 'changed by hand'); q('#upage-re [data-rfreset]').click(); check(q('#upage-re .pi-sko') && cards('#reOut')[0] === c[0], 'back to the character');

    step = 'compressed ore'; q('#utab-ore').click(); await until(() => shown('#orMins input'), 'its page'); check(!shown('#reIn') && all('#orMins input').length === 8, 'eight minerals');
    q('#orRun').click(); check(q('#orSay').textContent === T('rfn.ore.none'), 'no amounts');
    put('#orMins [data-rfneed="34"]', '1000000'); check(num(q('#orMins [data-rfneed="34"]').value) === 1e6, 'the amount'); q('#orRun').click();
    await until(() => q('#orOut .rf-say') && !q('#orOut.rf-busy'), 'the plan');
    const o = cards('#orOut'); check(o[1] === 6e6 && o[0] < o[1] && q('#orOut').firstElementChild.textContent.startsWith(T('rfn.ore.less', 'x', 'x').split('x')[0]), 'cheaper than the minerals ' + o);
    check(q('#orOut .rf-say').textContent.replace(/[^\d]/g, '').includes(String(o[1] - o[0])), 'by how much');
    check(all('.rf-buy li').length >= 1 && all('.rf-buy li > span:nth-child(2)').every((s) => num(s.textContent) % 100 === 0), 'whole batches');
    q('[data-rfcopy="buy"]').click(); check(/\t\d+$/.test(copied), 'for the multibuy window');
    q('[data-rffold="paste"]').open = true; put('#orIn', 'Pyerite 5000\nHeavy Water 100\nRifter 1', 'input'); q('#orPut').click();
    await until(() => all('#orMins input').length === 10 && num(q('#orMins [data-rfneed="35"]').value) === 5000 && !q('#orMins [data-rfneed="34"]').value, 'the pasted list');
    await until(() => q('#orOut').textContent.includes(T('ap.oreIgnored')), 'the ship is left out');
    check(d.documentElement.scrollWidth <= w.innerWidth && all('.rf *').every((e) => { const r = e.getBoundingClientRect(); return !r.width || e.closest('.mscroll') || r.right <= w.innerWidth + 1; }), 'wider than the screen');
    if (phone) { const r = (s) => q(s).getBoundingClientRect().top; check(r('#orRun') < r('#orOut') && r('#orOut') < r('#orTop'), 'on a phone the answer stands under the button, the settings below it'); }
    check(!d.querySelector('[data-evil]') && !window.evil, 'markup from a list or a name'); check(!/undefined|NaN|\{\d\}/.test(q('.rf').textContent + q('#orOut').textContent + q('#reOut').textContent), 'broken text');

    step = 'the next visit'; await new Promise((r) => setTimeout(r, 500)); await open('#utab-ore'); await until(() => all('#orMins input').length === 10, 'the amounts are kept');
    q('#utab-re').click(); await until(() => shown('#reIn') && q('#reIn').value.startsWith('Compressed Veldspar'), 'the list is kept');
    step = 'the appraisal'; q('.view-tab[data-view="mkt"]').click(); await until(() => q('#mnav [data-board="ap"]'), 'the market'); q('#mnav [data-board="ap"]').click(); await until(() => shown('#mktAp #apIn'), 'the appraisal');
    put('#apIn', 'Compressed Veldspar 1000', 'input'); q('#apRun').click(); await until(() => q('[data-aptab="re"]'), 'its tabs'); check(all('[data-aptab]').length === 3, 'list, reprocess, ore');
    q('[data-aptab="re"]').click(); await until(() => q('#apReOre') && q('#apReOre').value === '0.9063' && q('#apBody .ap-t'), 'its own reprocessing');
    check(!errors.length, errors.join(', '));
    out.textContent = 'REFINE_RESULT PASS';
  })().catch((e) => { out.textContent = 'REFINE_RESULT FAIL ' + e.message + ' ' + errors.join(', '); });
}

test('reprocessing and compressed ore on their own pages in Chrome, desktop and phone', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 120000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'ko' || file === 'ru') return send('text/html; charset=utf-8', '<!doctype html><output id="result"></output><iframe ' + (file === 'ko' ? 'width="1440" height="900"' : 'width="390" height="844"') +
      ' style="border:0"></iframe><script>(' + parentPage.toString() + ')()</script>');
    if (file === 'map.html') return send('text/html; charset=utf-8', read(file).replace(/connect-src [^;]+;/, "connect-src 'self';").replace(/img-src [^;]+;/, "img-src 'self' data: blob:;"));
    if (/^(app|data)\/[\w.-]+\.(js|css)$/.test(file) && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT, file)))
      return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css', read(file));
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  await Promise.all(['ko', 'ru'].map(async (lang) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-refine-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1500,1000', '--virtual-time-budget=60000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 80000, maxBuffer: 4000000 });
    const result = stdout.match(/REFINE_RESULT ([^<]+)/);
    assert.ok(result, lang + ': missing test result ' + stdout.slice(-260));
    assert.equal(result[1].trim(), 'PASS', lang);
  }));
});
