// The form under a pilot's report and the owner's list in Chrome, against the store's own code: a report is typed, sent and
// kept, the owner sees it, looks at it again and marks one wrong. Nothing is wider than the window, on a phone either.
// ?stop=form|result|owner leaves the page standing there, for pictures. Made-up pilots
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { read, exists } = require('./helpers');
const { sqlite, setup } = require('./reports-setup');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));
const FILES = ['app/i18n.js', 'data/ships.js', 'app/opmbx.js', 'app/opcombat.js', 'app/oprisk.js', 'app/opintel.js', 'app/opknown.js', 'app/admin-reports.js'];

function page() {
  const out = document.getElementById('result'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = (s, e) => (e || document).querySelector(s), stop = new URLSearchParams(location.search).get('stop'), KO = document.documentElement.lang === 'ko';
  const check = (ok, what) => { if (!ok) throw Error(what); }, until = async (f, what) => { for (let i = 0; i < 100; i++) { if (f()) return; await wait(50); } throw Error('waited for ' + what + ': ' + document.body.innerText.slice(-400)); };
  const DAY = 864e5, T0 = Date.now() - 36e5, ME = 2100000001, ALT = 2100000900, MATE = 2100007000, FOE = 2100005000, READER = 95000001, OWNER = 2115848793, HULL = 33697;
  const NAMES = { [ME]: 'Harrow Vex', [ALT]: 'Harrow Vexa', [MATE]: 'Late Lantern', [FOE]: 'Salt Marrow', [READER]: 'Quiet Reader', [OWNER]: 'Enso Mighty' };
  const who = (c, ship) => ({ character_id: c, corporation_id: 98000001, ship_type_id: ship || HULL, damage_done: 100 }), km = (id, ms, sys, victim, attackers) => ({ killmail_id: id, killmail_time: new Date(ms).toISOString(), solar_system_id: sys, victim, attackers, zkb: { totalValue: 1e8 } });
  const kills = Array.from({ length: 24 }, (_, d) => km(100 + d, T0 - d * DAY, 30000142, who(3000 + d, 587), [who(ME), who(MATE, 587)])), duels = [1, 2, 3, 4].map((d) => km(500 + d, T0 - d * DAY - 36e5, 30000142, who(FOE, 587), [who(ME)]));
  const T = (k, ...a) => String((WCText[k] || [k, k])[KO ? 0 : 1]).replace(/\{(\d)\}/g, (_, n) => (a[+n] == null ? '' : a[+n])), store = {}, token = (id, mine) => fetch('/token?id=' + id + (mine ? '&mine=1' : '')).then((r) => r.text());
  const C = { t: T, num: String, isk: (v) => Math.round(v / 1e6) + 'M', lang: () => (KO ? 'ko' : 'en'), ago: () => (KO ? '1시간 전' : '1 h ago'), when: String, sysLink: () => 'Jita', portrait: () => Promise.resolve(null), loadShips: () => Promise.resolve(), loadScript: (f) => new Promise((r) => { if (f !== 'app/optell.js' || window.WCTell) return r(); const e = document.createElement('script'); e.src = f; e.onload = () => { WCTell.store = location.origin + '/store'; r(); }; document.head.append(e); }),
    sso: { current: () => ({ id: READER, name: NAMES[READER] }), member: () => false, onMember() {}, on() {}, login() {}, plain: () => ({ id: READER, name: NAMES[READER] }), proof: () => token(READER), pass: { login() {} } },
    load: (k, d) => (k in store ? JSON.parse(store[k]) : d), save: (k, v) => { store[k] = JSON.stringify(v); },
    esiGet: (p) => Promise.resolve(/corporationhistory/.test(p) ? (p.includes(ME) || p.includes(ALT) ? [{ corporation_id: 98000001, start_date: '2026-02-01T10:00:30Z' }, { corporation_id: 98000002, start_date: '2026-06-01T10:00:30Z' }] : []) : { birthday: p.includes(ALT) || p.includes(ME) ? '2025-01-01T00:01:00Z' : '2024-05-0' + (p.length % 9 + 1) + 'T00:00:00Z', description: '' }),
    esiPost: (p, l) => Promise.resolve(/ids$/.test(p) ? { characters: Object.keys(NAMES).filter((k) => l.some((n) => n.toLowerCase() === NAMES[k].toLowerCase())).map((k) => ({ id: +k, name: NAMES[k] })) } : /affiliation/.test(p) ? [] : l.map((id) => ({ id, name: NAMES[id] || 'Pilot ' + id }))),
    zk: (u) => Promise.resolve(/\/stats\//.test(u) ? { shipsDestroyed: 420, shipsLost: 61, iskDestroyed: 9e10, iskLost: 1e10, groups: {}, info: { name: NAMES[ME], corporationID: 98000001 } } : u.includes(FOE) ? duels : /shipTypeID|losses/.test(u) || u.includes(ALT) ? [] : kills.concat(duels)) };
  const fits = (el, what) => check(el.scrollWidth <= el.clientWidth + 1, what + ' is wider than the window: ' + el.scrollWidth + ' ' + el.clientWidth);
  (async () => {
    WCOpIntel.mount(q('#opi'), C); await WCOpIntel.open({ kind: 'character', id: ME, name: NAMES[ME] });
    await until(() => q('[data-tell="open"]'), 'the form'); q('[data-tell="open"]').click();
    check(document.activeElement === q('#opiTellA'), 'the cursor stands in the box');
    q('#opiTellA').value = 'Harrow Vexa\nSalt Marrow'; q('#opiTellA').dispatchEvent(new Event('input', { bubbles: true })); q('[data-tell-k="lc"]').click();
    if (stop === 'form') ['tackle', 'jf'].forEach((k) => q('[data-tell-k="' + k + '"]').click());
    else { const rest = [...document.querySelectorAll('[data-tell-k]')].filter((x) => !x.checked), at = q('.tell-k'); rest.slice(0, 4).forEach((x) => x.click()); check(rest.slice(4).every((x) => x.disabled) && at === q('.tell-k') && /5/.test(q('.tell-k legend').innerText), 'five roles, then no more'); rest.slice(0, 4).forEach((x) => x.click()); check(!q('[data-tell-k]:disabled') && document.querySelectorAll('.tell-c.on').length === 1, 'and back'); }
    document.querySelectorAll('.tell-c').forEach((x) => check(x.scrollWidth <= x.clientWidth + 1, 'a role is cut: ' + x.innerText));
    fits(document.documentElement, 'the form');
    if (stop === 'form') { document.activeElement.blur(); q('#opiTell').scrollIntoView({ block: 'end' }); out.textContent = 'TELL_RESULT STOP'; return; }
    WCOpIntel.setLang(); check(q('#opiTellA').value.includes('Salt') && q('[data-tell-k="lc"]').checked, 'a new drawing keeps what was typed');
    q('[data-tell="send"]').click(); await until(() => q('.tell-res'), 'the answer');
    check(q('.tell-res').children.length === 3 && q('.tell-res').innerText.includes(T('opi.why.joins')), 'what was found: ' + q('.tell-res').innerText); check(q('.tell-res').children[1].innerText.includes(T('opt.r.none')) && q('.tell-res').children[2].innerText.includes(T('opt.r.lc')), 'no word about their fights'); fits(document.documentElement, 'the answer');
    if (stop === 'result') { q('#opiTell').scrollIntoView({ block: 'end' }); out.textContent = 'TELL_RESULT STOP'; return; }
    // the owner's list
    q('#opi').remove(); const box = document.createElement('div'); box.className = 'adm'; box.innerHTML = '<div class="adm-win"><header class="adm-head"><h2>' + (KO ? '관리자 · 제보' : 'Admin · Reports') + '</h2></header><div class="adm-body"><div id="admTell"></div></div></div>'; document.body.append(box);
    let me = null; const api = { esc: (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'), lang: C.lang, plan: { to: { name: NAMES[OWNER] } }, loadScript: C.loadScript, reports: { who: () => me, ctx: () => C, login: async () => { me = { mine: await token(OWNER, true), exp: Date.now() + 6e5 }; return me; } } };
    WCAdminReports.mount(q('#admTell'), api); check(!q('.adr-row') && q('[data-rp="login"]'), 'a login first'); q('[data-rp="login"]').click();
    await until(() => document.querySelectorAll('.adr-row').length === 3, 'the list'); const row = (s) => [...document.querySelectorAll('.adr-row')].find((x) => x.innerText.includes(s));
    check(row('Salt Marrow').querySelector('.adr-bad') && row('Harrow Vexa').querySelector('.adr-valid') && row('LC').querySelector('.adr-hold'), 'sorted'); fits(q('.adm-body'), 'the list');
    q('[data-rp="due"]').click(); await until(() => !q('[data-rp="due"]').disabled && row('Harrow Vexa') && !/확인 전|not checked/.test(row('Harrow Vexa').innerText), 'looked at again');
    if (stop === 'owner') { out.textContent = 'TELL_RESULT STOP'; return; }
    row('LC').querySelector('[data-rp="no"]').click(); await until(() => row('LC') && row('LC').querySelector('[data-rp="undo"]'), 'marked wrong');
    const kind = q('[data-rp-kind]'); check(kind.options.length === WCTell.KINDS.length + 2, 'every kind in the list'); kind.value = 'lc'; kind.dispatchEvent(new Event('change', { bubbles: true })); await until(() => document.querySelectorAll('.adr-row').length === 1 && q('[data-rp-kind]').value === 'lc', 'only the LC');
    q('[data-rp-kind]').value = ''; q('[data-rp-kind]').dispatchEvent(new Event('change', { bubbles: true })); await until(() => document.querySelectorAll('.adr-row').length === 3, 'all kinds again');
    q('[data-rp="state"][data-v="bad"]').click(); await until(() => document.querySelectorAll('.adr-row').length === 2, 'only the bad ones');
    window.confirm = () => true; row('LC').querySelector('[data-rp="delall"]').click(); await until(() => !q('.adr-row') && !q('[data-rp="due"]').disabled, 'all of one reporter gone');
    out.textContent = 'TELL_RESULT PASS';
  })().catch((e) => { out.textContent = 'TELL_RESULT FAIL ' + e.message; });
}

async function serve(t, width, lang, font) {
  const store = await setup(Date.now());
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://localhost'), file = u.pathname.slice(1), send = (type, data, status, head) => { res.writeHead(status || 200, Object.assign({ 'Content-Type': type, 'Cache-Control': 'no-store' }, head)); res.end(data); };
    if (file === 'in') return send('text/html; charset=utf-8', '<!doctype html><html lang="' + lang + '"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="app/map.css">' + (font || '') + '<style>html,body{height:auto;overflow:auto;margin:0}#opi{padding:10px}</style><div id="opi"></div><output id="result" hidden></output>' + FILES.map((f) => '<script src="' + f + '"></script>').join('') + '<script>(' + page.toString() + ')()</script>');
    if (file === 'all') return send('text/html', '<!doctype html><iframe src="/in' + u.search + '" width="' + width + '" height="844" style="border:0;position:absolute;left:0;top:0"></iframe><output id="r"></output><script>var i=setInterval(function(){var d=frames[0].document,e=d&&d.getElementById("result");if(e&&e.textContent){clearInterval(i);document.getElementById("r").textContent=e.textContent}},100)</script>');
    if (file === 'token') return (u.searchParams.has('mine') ? store.boss() : store.token(+u.searchParams.get('id'), { exp: Date.now() / 1000 + 900 })).then((k) => send('text/plain', k));
    if (file.startsWith('store/')) { let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => store.call(file.slice(5), String(req.headers.authorization || '').slice(7), req.method === 'POST' ? b : undefined, Date.now()).then((r) => send('application/json', JSON.stringify(r.j), r.status))); return undefined; }
    if (/^(app|data|assets)\/[\w./-]+$/.test(file) && !file.includes('..') && exists(file)) return send(/\.js$/.test(file) ? 'application/javascript; charset=utf-8' : /\.css$/.test(file) ? 'text/css' : 'application/octet-stream', /\.(js|css)$/.test(file) ? read(file) : fs.readFileSync(path.join(__dirname, '..', file)));
    return send('text/plain', '', 404);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  return 'http://127.0.0.1:' + server.address().port;
}

for (const width of [390, 1000]) test('reporting an alt and the owner\'s list in Chrome, ' + width + ' px', {
  skip: !sqlite || (!chrome && !process.env.GITHUB_ACTIONS) ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const at = await serve(t, width, width === 390 ? 'ko' : 'en'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-tell-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1100,900', '--virtual-time-budget=60000', '--dump-dom', at + '/all'], { timeout: 80000, maxBuffer: 8000000 });
  const result = stdout.match(/<output id="r">TELL_RESULT ([^<]+)/);
  assert.ok(result, 'missing test result ' + stdout.slice(-300));
  assert.equal(result[1], 'PASS');
});
module.exports = { serve, chrome };
