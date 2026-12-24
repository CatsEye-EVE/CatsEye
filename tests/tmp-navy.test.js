// Temporary: pictures and a look at CCP's icons. Never merge.
'use strict';
const test = require('node:test');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { start } = require('./asset-page');
const { read } = require('./helpers');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function gallery() {
  const p = new URLSearchParams(location.search), before = p.get('b') === '1';
  document.documentElement.dataset.theme = p.get('th');
  const U = WCUtil, D = WC_SHIPS, name = (id) => (D.t.find((r) => r[0] === id) || [])[2] || '#' + id;
  const tag = (id, size) => { let h = U.metaTag(id, size); if (before) h = h.replace('mt-navy"', 'mt-navy"' + (size >= 24 ? ' data-g="N" style="font-size:' + Math.max(7, Math.round(size * 0.17)) + 'px"' : '')); return h; };
  const wrap = (im, id, size, cls) => '<span class="mt-w' + (cls ? ' ' + cls : '') + '">' + im + tag(id, size) + '</span>';
  const img = (id, kind, px, size, cls) => '<img class="' + cls + '" src="https://images.evetech.net/types/' + id + '/' + kind + '?size=' + px + '" width="' + size + '" height="' + size + '">';
  const ids = [17634, 17843, 17709, 29344, 33153, 17812, 17715];
  const row = (label, f) => '<p style="display:flex;align-items:center;gap:10px;margin:7px 0"><span style="width:88px;font-size:12px">' + label + '</span>' + ids.map(f).join('') + '</p>';
  const T0 = Date.UTC(2026, 11, 12, 20), P = (c, al, ship) => ({ c, co: al * 10, al, ship }), A = (c, al, ship, fb) => ({ c, co: al * 10, al, ship, fb: !!fb });
  const km = (id, t, v, a, isk) => ({ id, t: T0 + t * 1000, sys: 30000142, isk, v, a });
  const kms = [km(1, 0, P(21, 2, 17634), [A(11, 1, 17843, true), A(12, 1, 17709), A(13, 1, 17715)], 3e8), km(2, 60, P(22, 2, 33153), [A(11, 1, 17843), A(13, 1, 17715, true)], 3e8), km(3, 120, P(12, 1, 17709), [A(23, 2, 17812, true)], 9e7)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const LI = 0, t = (k, ...v) => { const x = (window.WCText || {})[k]; return x ? x[LI].replace(/\{(\d)\}/g, (_, n) => v[n]) : k; };
  const a = { t, esc, num: String, isk: (v) => Math.round(v / 1e6) + 'M', name: (c) => 'Pilot ' + c, group: (g) => 'Group ' + (g.al || g.co), ship: name, clock: (x) => new Date(x).toISOString().slice(11, 16), when: String, dur: (s) => s + 's', km: (id, h) => '<a>' + h + '</a>', brk: U.brkOf, gradeName: U.gradeName, isNavy: U.isNavy, metaTag: tag };
  const r = WCPvpReport.build(kms, { us: [11] });
  let rep = ''; try { rep = WCPvpReport.report(a, r, { where: 'Jita', start: T0, secs: 240, w: 600, key: 'k' }); } catch (e) { rep = 'REPORT ' + e.message; }
  const el = document.createElement('div'); el.innerHTML = rep;
  const grid = [...el.querySelectorAll('.rp-ship-grid, .rp-top')].map((x) => x.outerHTML).join('');
  document.body.style.cssText = 'padding:10px;overflow:auto;height:auto;background:var(--panel,var(--bg));color:var(--ink)';
  document.body.innerHTML = '<b>' + (before ? '전' : '후') + '</b>' + (p.get('only') ? '' : '') +
    row('킬 피드 16', (id) => wrap(img(id, 'icon', 32, 16, 'gk-ship'), id, 16, 'gk')) + row('디스캔 20', (id) => wrap(img(id, 'icon', 64, 20, 'ds-img'), id, 20)) +
    row('체인 22', (id) => wrap(img(id, 'render', 64, 22, 'ch-ship'), id, 22)) + row('디스캔 28', (id) => wrap(img(id, 'icon', 64, 28, 'ds-img'), id, 28)) +
    row('마켓 32', (id) => wrap(img(id, 'icon', 32, 32, 'micon'), id, 32)) + row('갱크 40', (id) => wrap(img(id, 'icon', 64, 40, 'ds-img'), id, 40)) + row('마켓 64', (id) => wrap(img(id, 'icon', 64, 64, 'micon'), id, 64)) + '<div style="max-width:560px">' + grid + '</div><div id="card"></div>';
  if (p.get('card')) WCPvpReport.picture(document, a, r, { where: 'Jita', start: T0, secs: 240 }).then((c) => { c.style.cssText = 'width:900px;display:block'; document.getElementById('card').append(c); }, (e) => { document.getElementById('card').textContent = 'CARD ' + e.message; });
}
function probe() {
  const D = WC_SHIPS, U = WCUtil, out = [], rows = D.t.filter((r) => U.metaOf(r[0]));
  const look = (id, kind, size) => new Promise((ok) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onerror = () => ok('x'); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, Math.round(im.height * 0.16), 1, 1).data; ok([...d].slice(0, 3).join('.')); }; im.src = 'https://images.evetech.net/types/' + id + '/' + kind + '?size=' + size; });
  (async () => {
    for (let i = 0; i < rows.length; i += 20) out.push(...await Promise.all(rows.slice(i, i + 20).map(async (r) => [r[0], U.gradeName(r[0]), r[3], await look(r[0], 'icon', 64), await look(r[0], 'icon', 32)].join('|'))));
    document.body.innerHTML = '<pre id="o"></pre>'; document.getElementById('o').textContent = 'PROBE ' + out.join(';;') + ' ENDPROBE';
  })();
}
function real() {
  const p = new URLSearchParams(location.search);
  localStorage.setItem('wcmap:lang', '"ko"'); localStorage.setItem('wcmap:theme', JSON.stringify({ t: p.get('th') }));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = (s) => document.querySelector(s);
  addEventListener('load', () => setTimeout(async () => {
    if (p.get('v') === 'market') {
      q('[data-view="mkt"]').click(); await wait(1500);
      WCMktView.goPage('i:17634'); await wait(1500);
    } else {
      q('[data-view="util"]').click(); await wait(500);
      const b = q('[data-upage="dscan"]'); if (b) b.click(); await wait(400);
      const N = { 17634: 'Caracal Navy Issue', 17843: 'Vexor Navy Issue', 17709: 'Omen Navy Issue', 29344: 'Exequror Navy Issue', 33153: 'Drake Navy Issue', 17812: 'Republic Fleet Firetail', 17715: 'Gila', 621: 'Caracal' };
      q('#dsIn').value = [17634, 17634, 17843, 17709, 29344, 33153, 17812, 17715, 621].map((id, i) => id + '\tShip ' + i + '\t' + N[id] + '\t' + (i * 7 + 3) + ' km').join('\n');
      q('#dsIn').dispatchEvent(new Event('input', { bubbles: true })); q('#dsIn').dispatchEvent(new Event('paste', { bubbles: true })); await wait(300); [...document.querySelectorAll('#util button')].find((x) => x.textContent.trim() === '디스캔 분석').click(); await wait(2500);
      const o = q('#dsOut'); if (o) o.scrollIntoView();
    }
  }, 600));
}
const js = (f) => ({ type: 'application/javascript', body: '(' + f.toString() + ')()' });
test('pictures', { skip: !chrome, timeout: 400000 }, async (t) => {
  const libs = ['data/ships.js', 'app/i18n.js', 'app/util.js', 'app/pvpreport.js'].map((f) => '<script src="' + f + '"></script>').join('');
  const g = (css) => ({ type: 'text/html; charset=utf-8', body: '<!doctype html><html><head><link rel="stylesheet" href="app/fonts.css"><link rel="stylesheet" href="' + css + '"></head><body>' + libs + '<script src="gallery.js"></script></body></html>' });
  const pages = { 'gallery.js': js(gallery), 'probe.js': js(probe), 'real.js': js(real), 'before.css': { type: 'text/css', body: read('tests/tmp-before.css') }, 'g1': g('before.css'), 'g0': g('app/map.css'),
    'probe': { type: 'text/html', body: '<!doctype html><body>' + libs + '<script src="probe.js"></script>' } };
  for (const th of ['graphite', 'light']) pages['pair-' + th] = { type: 'text/html', body: '<!doctype html><body style="margin:0;display:flex">' + [1, 0].map((b) => '<iframe style="border:0;width:600px;height:770px" src="/g' + b + '?b=' + b + '&th=' + th + '"></iframe>').join('') };
  for (const w of [1280, 390]) pages['w' + w] = { type: 'text/html', body: '<!doctype html><body style="margin:0"><script>document.write(\'<iframe style="border:0" width="' + w + '" height="844" src="/map.html\' + location.search + \'"></iframe>\')</script>' };
  const server = await start(pages, ['real.js']); t.after(() => server.close());
  const run = async (url, size, extra) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'navy-')); const r = await exec(chrome, ['--headless', '--no-first-run', '--hide-scrollbars', '--user-data-dir=' + dir, '--window-size=' + size, ...extra(dir), 'http://127.0.0.1:' + server.address().port + '/' + url], { timeout: 90000, maxBuffer: 2e7 }); return [r.stdout, dir]; };
  const jobs = [];
  if (0) jobs.push(run('probe', '800,600', () => ['--virtual-time-budget=60000', '--dump-dom']).then(([o]) => { const s = (/PROBE ([^]*?) ENDPROBE/.exec(o) || [0, 'none ' + o.slice(-300)])[1].split(';;'); return ['PROBE', s]; }));
  const shot = (name, url, size, scale) => jobs.push(run(url, size, (d) => ['--force-device-scale-factor=' + scale, '--virtual-time-budget=20000', '--screenshot=' + path.join(d, 'x.png')]).then(([, d]) => [name, fs.readFileSync(path.join(d, 'x.png')).toString('base64')]));
  shot('pairdark', 'pair-graphite', '1200,770', 1.5); shot('pairlight', 'pair-light', '1200,770', 1);
  for (const w of [1280, 390]) for (const v of ['dscan']) for (const th of w === 390 ? ['graphite'] : ['graphite', 'light']) shot('r' + w + v + th, 'w' + w + '?v=' + v + '&th=' + th, Math.max(w, 500) + ',844', w === 390 ? 2 : 1.25);
  const done = await Promise.allSettled(jobs); console.log('start'); await new Promise((r) => setTimeout(r, 300));
  for (const j of done) {
    if (j.status !== 'fulfilled') { console.log('JOBFAIL ' + String(j.reason).slice(0, 300)); continue; }
    const [n, v] = j.value;
    if (n === 'PROBE') { for (const l of v) console.log('PROBE ' + l); continue; }
    for (let i = 0; i * 3000 < v.length; i++) { console.log('SHOT' + n + ' ' + i + ' ' + v.slice(i * 3000, i * 3000 + 3000) + ' END'); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 4)); }
  }
});
