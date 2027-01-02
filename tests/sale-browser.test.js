// PLEX, Omega and Skill Extractor sales (app/sale.js) in Chrome, wide in Korean and on a phone in German, with made-up sales: the currency of
// the language, packs and terms, the marks of the chart with the pointer and the keys, the order of the list, and what is kept.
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

// days around today, so that one sale is on
const DAY = 864e5, back = (n) => new Date(Date.now() - n * DAY).toISOString().slice(0, 10);
const SALES = { v: 1, at: back(0) + 'T00:00', cur: ['KRW', 'EUR'], list: { plex: [[back(400), { 1000: 50, 500: 25 }]], oc: [[back(400), { 12: 144 }]], op: [[back(400), { 12: 3600 }]], xc: [[back(150), { 1: 4, 10: 35, 50: 165 }]], xp: [[back(400), { 10: 1200 }]] }, ext: [4e8, 4e8, 4e8, 5e8, 5e8],
  days: [[back(400), 5e6, 1000, 0.5], [back(300), 5e6, 1000, 0.5], [back(200), 4e6, 2000, 0.5], [back(100), 8e6, 1000, 0.5], [back(2), 5e6, 1000, 0.5]],
  sales: [{ k: 'plex', s: back(2), e: back(-5), p: { 1000: 20 }, n: 'now-on' }, { k: 'plex', s: back(100), e: back(95), p: { 1000: 20, 500: 10 }, n: 'cheapest' }, { k: 'plex', s: back(200), e: back(195), p: { 1000: 20 }, n: 'dear-dollar' },
    { k: 'plex', s: back(300), e: back(295), p: { 1000: 90 }, n: '', u: 1 }, { k: 'op', s: back(100), e: back(95), p: { 12: 2700 }, n: 'omega' },
    { k: 'xc', s: back(100), e: back(95), p: { 1: 50, 10: 50, 50: 50 }, n: 'two-for-one' }, { k: 'xp', s: back(200), e: back(195), p: { 10: 800 }, n: 'nes-extractors' }],
  steam: { at: back(0) + 'T00:00', log: [[back(1), { KRW: { plex: { 1000: [49000, 39200] }, oc: { 12: [141120, 141120] } }, EUR: { plex: { 1000: [50, 45] }, oc: { 12: [144, 144] } } }]] } };

// n confirmed sales at 5M and 1,000 won, the discount of each by its number; now 20% off
const past = (n, off) => Object.assign({}, SALES, { steam: null, days: [[back(400), 5e6, 1000, 0.5]].concat(Array.from({ length: 50 }, (_, i) => [back(392 - 8 * i), 5e6, 1000, 0.5])),
  sales: [{ k: 'plex', s: back(0), e: back(-5), p: { 1000: 20 }, n: 'now-on' }].concat(Array.from({ length: n }, (_, i) => ({ k: 'plex', s: back(392 - 8 * i), e: back(391 - 8 * i), p: { 1000: off(i) }, n: 'past-' + i }))) });
const PAST = { 'data/low.json': past(9, (i) => 1 + i), 'data/high.json': past(9, (i) => 30 + i), 'data/many.json': past(45, (i) => i < 20 ? 21 + i : (i - 20) / 2) };

function parentPage() {
  const frame = document.querySelector('iframe'), out = document.getElementById('result'), lang = location.pathname.slice(1), ko = lang === 'ko', errors = [];
  let w, d, step = '';
  const q = (s) => d.querySelector(s), all = (s) => [...d.querySelectorAll(s)];
  const check = (v, label) => { if (!v) throw Error(step + ': ' + label); };
  const tick = () => new Promise((ok) => { const x = new XMLHttpRequest(); x.onloadend = ok; x.open('GET', '/app/map.css'); x.send(); });
  const until = async (f, label) => { for (let i = 0; i < 1200; i++) { if (f()) return; await tick(); await new Promise((ok) => setTimeout(ok, 10)); } throw Error(step + ': waited for ' + label); };
  const put = (sel, v) => { const e = q(sel); e.value = v; e.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const saved = () => JSON.parse(localStorage.getItem('wcmap:saleCfg'));
  const first = () => all('#slTable tbody tr').map((r) => { const a = r.querySelector('a'); return a ? a.getAttribute('href').split('/').pop() : '-'; }).join();
  const open = async () => {
    await new Promise((r) => { frame.onload = r; frame.src = 'about:blank'; });
    await new Promise((r) => { frame.onload = r; frame.src = '/map.html#utab-sale'; });
    w = frame.contentWindow; d = frame.contentDocument; w.addEventListener('error', (e) => errors.push(e.message));
    await until(() => q('#slTable tbody tr') && q('.sl-ch svg'), 'the page');
    d.querySelectorAll('dialog[open]').forEach((x) => x.close());
  };
  (async () => {
    localStorage.setItem('wcmap:lang', JSON.stringify(lang)); localStorage.setItem('wcmap:salesSrc', '"/data/sales.json"');
    step = 'first look'; await open();
    // now 40 dollars for 1,000 PLEX at 5M: 8 dollars, 8,000 won, 8 euros (the store asks as many as dollars). Steam asks 39,200 won,
    // 7,840 for 1B ISK, or 45 euros, 9 for it. The cheapest sale was 5 dollars; the 90% one is not confirmed and does not count
    const text = q('.sl-hero').textContent, big = q('.sl-big b').textContent;
    check(ko ? big === '₩7,840' && /₩8,000/.test(text) && /₩5,000/.test(text) : /^8,00\s€$/.test(big) && /9,00\s€/.test(text) && /5,00\s€/.test(text), 'the answer first, in the currency of the language: ' + text);
    check(q('.sl-else li b').textContent === (ko ? '스팀' : 'EVE Store') && all('.sl-else li').length === 2 && all('.sl-bar i').length === 2, 'where, the other place, and two sales to compare with');
    // owner, 2026-12-27: "현재 위치가 정확히 어딘지 흰점 하나로는너무 직관성이 떨어져": the mark lies between the cheaper and the dearer sale, the money over it
    { const bar = q('.sl-bar').getBoundingClientRect(), mark = q('.sl-bar b').getBoundingClientRect(), money = q('.sl-big').getBoundingClientRect(), x = mark.x + mark.width / 2;
      check(Math.abs(x - bar.x - bar.width / 2) < 1 && money.left <= x && money.right >= x && money.bottom <= mark.top + 1, 'now is marked at its place'); check(!q('.sl-part') && !q('.sl-bar .on'), 'two sales are too few for a word'); }
    check(q('[data-sale="cur"]').value === (ko ? 'KRW' : 'EUR') && first() === 'now-on,cheapest,dear-dollar,-', 'newest first: ' + first());
    check(all('#slTable .sl-low a').map((a) => a.getAttribute('href').split('/').pop()).join() === 'cheapest', 'the cheapest is marked'); check(q('#slTable .sl-on'), 'the running one too');
    check(d.documentElement.scrollWidth <= w.innerWidth, 'nothing past the edge');

    // enough sales for a word: now cheaper than all of them, dearer than all of them, and one of 45
    const real = localStorage.getItem('wcmap:salesSrc'), look = async (src) => { localStorage.setItem('wcmap:salesSrc', JSON.stringify(src)); await open();
      const bar = q('.sl-bar').getBoundingClientRect(), mark = q('.sl-bar b').getBoundingClientRect(), money = q('.sl-big').getBoundingClientRect(), card = q('.sl-hero').getBoundingClientRect();
      check(money.left >= bar.left - 1 && money.right <= bar.right + 1 && mark.left >= card.left && mark.right <= card.right, 'the money and the mark stay in the card');
      return { at: Math.round((mark.x + mark.width / 2 - bar.x) / bar.width * 100), cells: all('.sl-bar i').map((x) => x.className === 'on' ? 1 : 0).join(''), word: q('.sl-part .on').textContent, n: all('.sl-part span').length, fine: all('.sl-bar.fine').length }; };
    let r;
    step = 'cheapest of all'; r = await look('/data/low.json'); check(r.at === 0 && r.cells === '111000000' && r.word === (ko ? '싼 편' : 'Günstig') && r.n === 3, JSON.stringify(r));
    step = 'dearest of all'; r = await look('/data/high.json'); check(r.at === 100 && r.cells === '000000111' && r.word === (ko ? '비싼 편' : 'Teuer'), JSON.stringify(r));
    step = 'many'; r = await look('/data/many.json'); check(r.at === 44 && r.cells.length === 45 && r.word === (ko ? '보통' : 'Mittel') && r.fine === 1 && all('.sl-bar i')[0].getBoundingClientRect().width > 3, JSON.stringify(r));
    localStorage.setItem('wcmap:salesSrc', real); await open();

    step = 'order'; q('[data-salesort="v"]').click(); check(first() === '-,cheapest,now-on,dear-dollar', first()); check(d.activeElement === q('[data-salesort="v"]'), 'the focus stays'); q('[data-salesort="d"]').click();

    step = 'chart'; const svg = q('.sl-ch svg'), tip = q('.sl-tip'); check(tip.hidden && all('.sl-ch circle:not(.e)').length === 4, 'four marks'); check(all('.sl-ch path.l').length === (ko ? 3 : 2) && all('[data-saleline]').length === (ko ? 3 : 2), 'every line in one chart, a rate only where it has a part');
    svg.focus(); svg.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); check(!tip.hidden && /5[.,]00M ISK/.test(tip.textContent), 'the newest by key: ' + tip.textContent);
    svg.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); check(tip.hidden, 'and away');
    const m = all('.sl-ch circle:not(.u):not(.e)')[1].getBoundingClientRect(); svg.dispatchEvent(new w.PointerEvent('pointermove', { clientX: m.x + m.width / 2 + 3, clientY: m.y + m.height / 2, pointerType: 'mouse', bubbles: true }));
    check(!tip.hidden && /8[.,]00M ISK/.test(tip.textContent), 'the mark under the pointer: ' + tip.textContent); check(tip.getBoundingClientRect().right <= w.innerWidth, 'the note stays inside');

    // owner, 2026-12-26: "아니그냥 여러개 선을 그리면 되지plex선 환율선 해가지고", with filters
    step = 'lines'; check(/[+]?\d+\s?%/.test(q('.sl-ch text').textContent), 'percent while there are more than one'); q('[data-saleline="v"]').click();
    check(q('[data-saleline="v"]').getAttribute('aria-pressed') === 'false' && d.activeElement === q('[data-saleline="v"]') && all('.sl-ch circle:not(.e)').length === 0 && saved().hide.join() === 'v', 'the money and its marks are gone');
    if (ko) q('[data-saleline="fx"]').click();
    check(/M$/.test(q('.sl-ch text').textContent) && q('[data-saleline="isk"]').getAttribute('aria-disabled') === 'true', 'PLEX alone, in ISK: ' + q('.sl-ch text').textContent); q('[data-saleline="isk"]').click(); check(all('.sl-ch path.l').length === 1, 'the last one stays');
    q('[data-saleline="v"]').click(); if (ko) q('[data-saleline="fx"]').click();
    step = 'time'; q('[data-salespan="1"]').click(); check(saved().span === 1 && all('.sl-ch circle:not(.e)').length === 4 && all('.sl-ch path.l')[0].getAttribute('d').split('L').length === 4, 'a day older than a year is left out'); q('[data-salespan="0"]').click();

    step = 'another pack'; put('[data-sale="pack"]', '500'); check(first() === 'cheapest' && saved().pack === 500, first());
    step = 'dollars'; put('[data-sale="pack"]', '1000'); put('[data-sale="cur"]', 'USD'); check(saved().cur === 'USD' && all('#slTable thead th').length === 5 && !/[₩€]/.test(q('#slOut').textContent), 'dollars only, without a rate');
    await open(); check(q('[data-sale="cur"]').value === 'USD', 'kept');
    step = 'own currency again'; put('[data-sale="cur"]', ko ? 'KRW' : 'EUR'); check(saved().cur === '', 'goes with the language');

    step = 'Omega'; q('[data-saleview="omega"]').click(); check(saved().view === 'omega' && first() === 'omega' && all('.sl-ch rect').length === 1, 'the other list');
    // 3,600 PLEX at 40 dollars for 1,000: 12 dollars a month, as much as 144 dollars a year; on the sale 2,700 PLEX: 9
    check(/2[.,]700 PLEX/.test(q('#slTable').textContent) && /1[.,]80B ISK/.test(q('#slTable').textContent) && new RegExp(ko ? '₩9,000' : '9,00\\s€').test(q('#slTable').textContent), q('#slTable tbody').textContent);
    check(all('.sl-else li').length === 3, 'three places'); check(d.documentElement.scrollWidth <= w.innerWidth, 'nothing past the edge');
    step = 'PLEX ahead'; const box = q('#slEarly'); check(!box.open && !q('#slEarly table'), 'an option, closed at first'); q('#slEarly summary').click(); await until(() => q('#slEarly tbody tr'), 'the pairs');
    check(saved().ahead === true && /cheapest|PLEX/.test(q('#slEarly').textContent) && new RegExp(ko ? '₩9,000' : '9,00\\s€').test(q('#slEarly tbody').textContent), q('#slEarly tbody').textContent); put('[data-sale="stock"]', '500'); check(saved().stock === 500 && q('#slEarly').open && d.activeElement === q('[data-sale="stock"]'), 'stays open'); check(d.documentElement.scrollWidth <= w.innerWidth, 'nothing past the edge');
    // 35 dollars for 10 now; two for one came to 1.75 dollars each, and sold at 500M to 3.50 dollars for 1B ISK
    step = 'extractors'; q('[data-saleview="ext"]').click(); check(saved().view === 'ext' && first() === 'two-for-one,nes-extractors' && all('.sl-ch rect').length === 1 && all('.sl-ch circle:not(.e)').length === 1, first());
    check(new RegExp(ko ? '₩1,750' : '1,75\\s€').test(q('#slTable tbody').textContent) && new RegExp(ko ? '₩3,500' : '3,50\\s€').test(q('#slTable tbody').textContent) && all('#slTable thead th').length === all('#slTable tbody tr')[0].cells.length, q('#slTable tbody').textContent);
    check(all('.sl-else li').length === 3 && q('.sl-sell') && !q('#slEarly'), 'EVE Store, NES and Jita: ' + q('.sl-else').textContent); check(d.documentElement.scrollWidth <= w.innerWidth, 'nothing past the edge');
    // a New Eden Store sale from before the store had this pack for money is still inside the chart
    { const box = q('.sl-ch').getBoundingClientRect(); check(all('.sl-ch rect, .sl-ch circle').every((e) => { const r = e.getBoundingClientRect(); return r.left >= box.left + 20 && r.right <= box.right + 1; }), 'every mark inside the chart'); }
    put('[data-sale="ext"]', '1'); check(saved().ext === 1 && first() === 'two-for-one' && all('.sl-else li').length === 2, 'single ones: ' + first());
    check(!errors.length, errors.join(', '));
    out.textContent = 'SALE_RESULT PASS';
  })().catch((e) => { out.textContent = 'SALE_RESULT FAIL ' + e.message + ' ' + errors.join(', '); });
}

test('PLEX and Omega sales in Chrome, desktop and phone', { skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 120000 }, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (type, data) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
    if (file === 'ko' || file === 'de') return send('text/html; charset=utf-8', '<!doctype html><output id="result"></output><iframe ' + (file === 'ko' ? 'width="1440" height="900"' : 'width="390" height="844"') + ' style="border:0"></iframe><script>(' + parentPage.toString() + ')()</script>');
    if (file === 'data/sales.json') return send('application/json', JSON.stringify(SALES));
    if (PAST[file]) return send('application/json', JSON.stringify(PAST[file]));
    if (file === 'map.html') return send('text/html; charset=utf-8', read(file).replace(/connect-src [^;]+;/, "connect-src 'self';").replace(/img-src [^;]+;/, "img-src 'self' data: blob:;"));
    if (/^(app|data)\/[\w.-]+\.(js|css)$/.test(file) && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT, file))) return send(file.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'text/css', read(file));
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  await Promise.all(['ko', 'de'].map(async (lang) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-sale-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1500,1000', '--virtual-time-budget=60000', '--dump-dom', 'http://127.0.0.1:' + server.address().port + '/' + lang], { timeout: 80000, maxBuffer: 4000000 });
    const result = stdout.match(/SALE_RESULT ([^<]+)/);
    assert.ok(result, lang + ': missing test result ' + stdout.slice(-260)); assert.equal(result[1].trim(), 'PASS', lang);
  }));
});
