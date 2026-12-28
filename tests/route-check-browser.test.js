// The route check on the gate camp page in Chrome, with a made-up kill feed: nothing is loaded before the visitor
// types, a camp on the way is shown with its gate, Avoid goes around it, and no language is wider than a phone.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const FP = require('../tools/feature_pages.js');
const { ROOT } = require('./helpers');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function parentPage() {
  const frame = document.querySelector('iframe'), out = document.getElementById('result'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const open = async (u) => { await new Promise((r) => { frame.onload = r; frame.src = u; }); await wait(300); return frame.contentDocument; };
  // --virtual-time-budget runs the clock ahead of the server, so every turn also waits for a real answer from it
  const until = async (f, what) => {
    for (let n = 0; n < 100; n++) { if (f()) return; await fetch('/tick'); await wait(200); }
    const o = frame.contentDocument.getElementById('rcOut');
    throw Error('waited for ' + what + ': ' + (o ? o.textContent.slice(0, 200) : 'no page'));
  };
  (async () => {
    let d = await open('/CatsEye/tools/gate-camp-checker/');
    if (frame.contentWindow.WC_ROUTES || frame.contentWindow.WCFeed) throw Error('loaded before a visitor acts');
    const from = d.getElementById('rcFrom'), to = d.getElementById('rcTo');
    from.focus(); from.value = 'jita'; to.value = 'dodixie';
    d.querySelector('#rc form').requestSubmit();
    const text = () => d.getElementById('rcOut').textContent;
    await until(() => /Danger in Sujarento/.test(text()), 'the camp');
    if (!/Likely camp Tama gate you land here/.test(text()) || !/2 kills/.test(text())) throw Error('camp row ' + text());
    if (d.querySelectorAll('.rc-list li').length !== 13) throw Error('systems ' + d.querySelectorAll('.rc-list li').length);
    await until(() => /Last hour read/.test(text()), 'the whole hour');
    d.querySelector('[data-avoid]').click();
    await until(() => /Avoiding Sujarento/.test(text()) && !/Danger/.test(text()), 'the way around');
    if (!/^No gate kills or ganks on this route in the last \d+ min/.test(d.querySelector('.rc-head').textContent)) throw Error('head ' + d.querySelector('.rc-head').textContent);
    const map = d.querySelector('.rc-foot a').getAttribute('href');
    if (!/\/CatsEye\/#route=30000142-30002659&x=30002809$/.test(map)) throw Error('map link ' + map);
    from.value = 'nosuchplace'; d.querySelector('#rc form').requestSubmit(); await wait(200);
    if (!/nosuchplace/.test(d.getElementById('rcMsg').textContent)) throw Error('no word on an unknown system');
    const wide = [];
    for (const slug of ['gate-camp-checker', 'route-planner', 'capital-jump-planner']) for (const l of ['', 'ko/', 'ru/', 'ja/', 'de/', 'es/', 'fr/']) {
      d = await open('/CatsEye/tools/' + slug + '/' + l + '?' + (slug[0] === 'c' ? '' : '#route=30000142-30002659'));
      if (slug[0] !== 'c') await until(() => d.querySelectorAll('.rc-list li').length === 13, slug + ' ' + l);
      if (d.documentElement.scrollWidth > 360) wide.push(slug + ' ' + l + d.documentElement.scrollWidth);
    }
    // No scripts in the child frame. Only the test harness can inspect the resulting phone layout.
    frame.setAttribute('sandbox', 'allow-same-origin');
    frame.width = '320';
    for (const slug of ['', 'start/', 'routes/', 'wormholes/', 'trade/', 'industry/', 'intel/', 'gate-camp-checker/']) {
      for (const l of ['', 'ko/', 'ru/', 'ja/', 'de/', 'es/', 'fr/']) {
        const url = '/CatsEye/tools/' + slug + l;
        d = await open(url);
        const link = d.querySelector('.card a, .hero a');
        if (!link || !link.offsetWidth || !d.querySelector('.crumbs').offsetHeight || !d.querySelector('main > p, .hero p').offsetHeight)
          throw Error('no readable content ' + url);
        if (d.querySelector('.rc form')?.offsetHeight) throw Error('inactive route form ' + url);
        if (d.documentElement.scrollWidth > 320) wide.push(url + ' ' + d.documentElement.scrollWidth);
      }
    }
    out.textContent = 'CHECK_RESULT ' + (wide.length ? 'FAIL ' + wide.join(', ') : 'PASS');
  })().catch((e) => { out.textContent = 'CHECK_RESULT FAIL ' + e.message; });
}

test('the gate check page finds a camp and a way around it in Chrome', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 100000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-check-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const site = path.join(dir, 'site');
  // the gate from Sujarento to Tama and where it stands
  const G = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'data/gates.js'), 'utf8'))(G);
  const GATE = 50010156, p = require('../tools/route-check.js').gateInfo(G.WC_GATES)[GATE];
  assert.equal(p[0], 30002813);
  const start = Date.now(), TOP = 5000, FILES = 40;   // one killmail every two minutes, back over 80 minutes
  const kill = (seq) => {
    const n = TOP - seq, time = start - n * 120000 - 60000, camp = n === 1 || n === 3;
    return { sequence_id: seq, killmail_id: 700000 + seq, uploaded_at: Math.round(time / 1000) + 5, hash: 'h' + seq,
      esi: { killmail_id: 700000 + seq, killmail_time: new Date(time).toISOString(), solar_system_id: camp ? 30002809 : 30004759,
        victim: { character_id: 1, corporation_id: 2, ship_type_id: 587, position: { x: p[1], y: p[2], z: p[3] } },
        attackers: [{ character_id: 3, corporation_id: 4, ship_type_id: 11999, final_blow: true, damage_done: 9 }] },
      zkb: { locationID: camp ? GATE : 40000001, totalValue: 1e6, npc: false, labels: [] } };
  };
  const type = { '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname.slice(1);
    const send = (ct, body) => { res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' }); res.end(body); };
    if (file === 'all') return send('text/html', '<!doctype html><output id="result"></output><iframe width="360" height="780" style="border:0"></iframe><script>(' + parentPage.toString() + ')()</script>');
    if (file === 'tick') return setTimeout(() => send('text/plain', ''), 50);
    if (file === 'feed/sequence.json') return send('application/json', JSON.stringify({ sequence: TOP - 1 }));
    const seq = +(/^feed\/(\d+)\.json$/.exec(file) || [])[1];
    if (seq && seq < TOP && seq >= TOP - FILES) return send('application/json', JSON.stringify(kill(seq)));
    const f = file.replace(/^CatsEye\//, '') + (file.endsWith('/') ? 'index.html' : '');
    const full = [path.join(site, f), path.join(ROOT, f)].find((x) => /^(tools|app|data|assets)\//.test(f) && !f.includes('..') && fs.existsSync(x));
    if (!full) { res.writeHead(404); return res.end(); }
    let body = fs.readFileSync(full);
    if (f === 'app/killfeed.js') body = String(body).replace("'https://r2z2.zkillboard.com/ephemeral/'", "'/feed/'");
    if (f.endsWith('.html')) body = String(body).replace('connect-src https://r2z2.zkillboard.com', "connect-src 'self'");
    send(type[path.extname(f)] || 'application/octet-stream', body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const at = 'http://127.0.0.1:' + server.address().port;
  FP.build(at + '/CatsEye/', site);
  const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + path.join(dir, 'user'), '--window-size=1000,1000', '--virtual-time-budget=90000', '--dump-dom', at + '/all'], { timeout: 80000, maxBuffer: 4000000 });
  const result = stdout.match(/CHECK_RESULT ([^<]+)/);
  assert.ok(result, 'missing test result ' + stdout.slice(-260));
  assert.equal(result[1], 'PASS');
});
