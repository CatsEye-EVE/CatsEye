'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const { start } = require('./asset-page');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find((f) => fs.existsSync(f));

function parentPage() {
  const frame = document.querySelector('iframe'), out = document.getElementById('result'), phone = frame.width < 600, errors = [];
  let w = null, d = null, n = 0, step = '';
  const q = (s) => d.querySelector(s), all = (s) => [...d.querySelectorAll(s)], shown = (s) => { const e = q(s); return !!e && e.getClientRects().length > 0; };
  const check = (ok, what) => { if (!ok) throw Error(step + ': ' + what + ' [' + where() + ']'); };
  // a request holds the browser's virtual clock while files are read; a timer alone does not
  const tick = () => new Promise((ok) => { const x = new XMLHttpRequest(); x.onloadend = ok; x.open('GET', '/app/map.css'); x.send(); });
  const until = async (f, what) => { for (let i = 0; i < 400; i++) { if (f()) return; await tick(); await new Promise((ok) => setTimeout(ok, 10)); } throw Error(step + ': waited for ' + what + ' [' + where() + ']'); };
  const load = async (hash, saved) => {
    step = hash || JSON.stringify(saved || 'start');
    ['view', 'mkt', 'mapSub'].forEach((k) => localStorage.removeItem('wcmap:' + k));
    Object.entries(saved || {}).forEach(([k, v]) => localStorage.setItem('wcmap:' + k, JSON.stringify(v)));
    await new Promise((r) => { frame.onload = r; frame.src = '/map.html?' + (++n) + (hash || ''); });
    w = frame.contentWindow; d = frame.contentDocument;
    w.addEventListener('error', (e) => errors.push(e.message));
    await until(() => w.WCUtil && q('.view-tab[aria-selected="true"]') && q('#utilNav button'), 'the page');
    d.querySelectorAll('dialog[open]').forEach((x) => x.close());
  };
  const tab = () => all('.view-tab[aria-selected="true"]').map((b) => b.dataset.view).join();
  const sub = () => shown('#mapSw') ? all('#mapSw [aria-pressed="true"]').map((b) => b.dataset.sub).join() : '';
  const sect = () => ['mkt', 'util', 'chain'].filter((k) => shown('#' + k)).join() || 'map';
  const page = () => sect() === 'util' ? w.WCUtil.pageKey() : sect() === 'mkt' && w.WCMktView ? w.WCMktView.pageKey() : '';
  function where() { try { return [tab(), sub(), sect(), page()].join(' '); } catch (e) { return ''; } }
  // t: top tab, s: view of the map, p: page
  const at = (t, s, p) => tab() === t && sub() === (s || '') && (p == null || page() === p);
  const on = () => all('#utilNav [aria-current="page"]').map((b) => b.id).join();
  const wait = (t, s, p) => until(() => at(t, s, p), [t, s, p].join(' '));
  const go = async (t) => { step = 'tab ' + t; q('.view-tab[data-view="' + t + '"]').click(); await until(() => tab() === t, 'the tab'); };
  const heading = (s) => { const h = q(s); return h && h.getClientRects().length && h.textContent.trim(); };
  (async () => {
    await load('');
    check(!w.WCEconomy && !w.WC_FACTORY,'no economy scripts on map');
    await go('mkt');
    await until(()=>shown('#mnav [data-board="econ"]'),'market menu');
    w.console.warn=(e)=>{if(e instanceof w.Error)errors.push(e.stack.slice(0,180));};
    w.testTier=false;
    w.WCMkt.stationPrices=async(station,list)=>Object.fromEntries(list.map(x=>[x,{sell:1000,buy:1200}]));
    w.WCMkt.hubBook=async()=>({st:{sells:[{p:1000,q:100}],buys:[{p:1200,q:100,min:1}]},at:Date.now()});
    q('#mnav [data-board="econ"]').click();
    await until(()=>shown('#ce-form textarea'),'trade page');
    const click=k=>q('[data-ec=tab][data-value="'+k+'"]').click();
    q('#ce-form textarea').value='Tritanium';
    q('#ce-form [name=margin]').value=1;
    q('#ce-form button[type=submit]').click();
    await until(()=>shown('#ce-out summary'),'order book results '+q('#ce-out').textContent);
    check(!q('#ce-out .ec-copy'),'free results');
    click('lp');await until(()=>q('#ce-view').textContent.includes('Ruby'),'locked');
    w.testTier={tier:'Obsidian'};
    for(const [k,selector] of [['alerts','[name=cool]'],['lp','[name=LP]'],['pi','[name=planet]'],['build','[name=ME]'],['stock','[data-value=build]'],['report','[name=income]'],['scan','[name=budget]']]){
      step=k;click(k);
      await until(()=>shown('#ce-view '+selector),'profit panel '+k);
      check(q('.ec-work').scrollWidth <= q('.ec-work').clientWidth+2,'fit '+k);
    }
    click('report');
    await until(()=>shown('[name=income]'),'sessions');
    q('#ce-form [name=note]').value='sample';
    q('#ce-form [name=income]').value=200;
    q('#ce-form button[type=submit]').click();
    await until(()=>q('#ce-view table')?.textContent.includes('sample'),'session persisted');
    check(!errors.length, errors.join(', '));
    out.textContent = 'TABS_RESULT PASS';
  })().catch((e) => { out.textContent = 'TABS_RESULT FAIL ' + e.message + ' ' + errors.join(', ') + ' ' + q('#ce-view')?.textContent.slice(0,80); });
}

test('economy in Chrome at phone and desktop widths, storage, rights and order depth', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 170000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  // Serve the mock membership source only in the fixture. The real SSO member property is read-only.
  const {read}=require('./helpers');
  const pages = {'app/sso.js':{type:'application/javascript',body:read('app/sso.js').replace(
    'function member() {','function member() { return window.testTier || false;')}};
  for (const [w, h] of [[1280, 860], [390, 844]]) pages['in' + w] = { type: 'text/html; charset=utf-8', body: '<!doctype html><output id="result"></output><iframe width="' + w + '" height="' + h + '" style="border:0"></iframe><script>(' + parentPage.toString() + ')()</script>' };
  const server = await start(pages);
  t.after(() => server.close());
  const got = await Promise.all(Object.keys(pages).filter(k=>k.startsWith('in')).map(async (k) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-economy-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1400,1000', '--virtual-time-budget=120000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + k], { timeout: 150000, maxBuffer: 8000000 });
    return k + ' ' + (/TABS_RESULT ([^<]+)/.exec(stdout) || [0, 'no result'])[1].trim();
  }));
  assert.deepEqual(got, ['in1280 PASS', 'in390 PASS']);
});
