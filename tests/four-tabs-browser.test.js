// The tabs Map, Market, Industry and Tools (5.11.0) on the real page in Chrome, wide and on a phone: every menu entry opens
// its screen, no screen of 5.10.0 lost its way in, and old links and saved views still lead where they did.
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
    localStorage.setItem('wcmap:lang', '"ko"');
    await load('');
    check(all('.view-tab').map((b) => b.textContent.trim()).join() === '지도,마켓,산업,도구', 'names ' + all('.view-tab').map((b) => b.textContent.trim()));
    check(at('map', 'map') && all('#mapSw button').map((b) => b.textContent.trim()).join() === 'New Eden,Wormhole', 'switch');

    // the map: its two views; a second press on the tab goes to the map itself, and it comes back to the view used last
    for (const s of ['chain', 'map', 'chain']) { step = 'switch ' + s; q('#mapSw [data-sub="' + s + '"]').click(); await wait('map', s); check(sect() === s, 'section'); }
    await go('util'); await go('map'); check(at('map', 'chain'), 'the view used last');
    await go('map'); check(at('map', 'map'), 'a second press goes to the map');

    // the market: its menu, the groups open from the start in the order of their ids, the appraisal and my assets
    await go('mkt'); await until(() => page() === 'b:heat' && q('#mtree .tbtn'), 'the overview');
    // Rebuild the translated picker with the real market controls still mounted.
    await until(() => all('#mhubs [data-hub]').length >= 5, 'trade hubs');
    for (const code of ['ru', 'ko']) {
      q('#lang').value = code;
      q('#lang').dispatchEvent(new w.Event('change', { bubbles: true }));
      await until(() => d.documentElement.lang === code, 'translated market ' + code);
      const modes = all('#mapModes [data-mode]:not(.ui-off)').map(b => b.dataset.mode);
      check(modes.includes('bm') && all('#modeSel option').map(o => o.value).join() === modes.join(), 'only map filters ' + code);
    }
    const hub = q('#mhubs [aria-checked="true"]').dataset.hub;
    await go('map');
    const picker = q('#modeSel'), before = picker.value;
    for (const key of ['bm', before]) {
      picker.value = key;
      picker.dispatchEvent(new w.Event('change', { bubbles: true }));
      check(q('#mapModes [aria-checked="true"]').dataset.mode === key, 'map selection ' + key);
      check(q('#mhubs [aria-checked="true"]').dataset.hub === hub, 'market selection preserved');
    }
    await go('mkt'); await until(() => page() === 'b:heat' && q('#mtree .tbtn'), 'return to market');
    const ids = all('#mtree .tbtn').filter((b) => b.parentNode.parentNode.id === 'mtree').map((b) => b.querySelector('.tname').textContent.trim());
    check(ids.length === 19, ids.length + ' groups');
    check(phone ? all('.mcats [data-cat]').length === 19 && shown('.mcats [data-cat]') : shown('#mtree .tbtn') && !shown('.mcats'), 'the groups are on screen');
    if (phone) {
      check(all('.mcats [data-cat] > span:first-child').map((e) => e.textContent.trim()).join() === ids.join(), 'the same groups');
      q('.mcats [data-cat]').click(); await until(() => shown('#mtree .tbtn') && q('#mtree .tbtn[aria-expanded="true"]'), 'the group opens');
    }
    for (const k of ['watch', 'ap', 'mine', 'assets', 'contracts', 'wallet', 'heat']) {
      step = 'market ' + k; q('#mnav [data-board="' + k + '"]').click();
      await until(() => at('mkt', '', 'b:' + k) && (k === 'ap' ? shown('#mktAp #apIn') && !shown('#mmain') : shown('#mmain') && !shown('#mktAp') && q('#mmain').textContent.trim()), 'the page');
    }

    // industry: the tools, the price lists, and the two that are still to come
    await go('ind'); await until(() => heading('#piH'), 'the first page'); check(at('ind', '', 'pi') && on() === 'utab-pi', 'the first page');
    if (phone) check(q('#utilMenuToggle').getAttribute('aria-expanded') === 'true' && shown('#utab-price-min'), 'the list is open on a phone');
    check(all('#utilNav [data-rail="ind"] button:disabled').map((b) => b.textContent.trim()).join() === '리액션준비 중', 'still to come');
    q('#utab-price-prod').click();
    await until(() => at('ind','','b:prod') && shown('#ce-form [name=ME]'), 'manufacturing');
    check(on()==='utab-price-prod','production selected');
    for (const [k, h] of [['re', '#reH'], ['ore', '#orH'], ['pi', '#piH']]) {
      step = 'industry ' + k; q('#utab-' + k).click(); await until(() => at('ind', '', k) && heading(h), 'the page'); check(on() === 'utab-' + k, 'the menu says ' + on());
    }
    for (const k of ['min', 'ice', 'moon', 'fuel', 'gas', 'pi']) {
      step = 'prices ' + k; q('#utab-price-' + k).click();
      await until(() => at('ind', '', 'b:q:' + k) && on() === 'utab-price-' + k && all('#mmain tbody tr').length > 2, 'the list');
      check(phone ? shown('#utilMenuToggle') : shown('#utab-price-' + k), 'the industry menu stays'); check(!shown('#mnav'), 'not the market menu');
    }
    q('#utab-re').click(); await wait('ind', '', 're'); check(shown('#util #utilMenuToggle') || shown('#util #utilNav'), 'the menu is back beside the tools');
    q('#utab-price-moon').click(); await wait('ind', '', 'b:q:moon');
    await go('mkt'); await until(() => at('mkt', '', 'b:heat'), 'the market itself, not the list of Industry'); check(shown('#mnav') || phone, 'its menu');

    // tools: the first page, then every entry
    await go('util'); check(at('util', '', '') && all('#utilHome [data-home]').filter((b) => b.getClientRects().length).length === 12, 'the first page');
    check(all('#utilNav [data-rail="util"] .mnav-h').map((e) => e.textContent.trim()).join() === '인텔,계산기,데이터베이스,윈도우 프로그램,도움말·정보', 'the groups');
    check(all('#utilHome h3').map((e) => e.textContent.trim()).join() === '인텔,계산기,데이터베이스,윈도우 프로그램,도움말·정보', 'the same groups on the first page');
    for (const k of ['opi', 'dscan', 'pvp', 'act', 'lp', 'sale', 'gank', 'haul', 'abyss', 'wh', 'field', 'priv', 'lic']) {
      step = 'tools ' + k; check(!q('#utab-' + k).disabled, 'disabled'); q('#utab-' + k).click();
      await until(() => at('util', '', k) && shown('#upage-' + k) && q('#upage-' + k).textContent.trim().length > 5, 'the page'); check(on() === 'utab-' + k, 'the menu says ' + on());
    }
    q('#utab-wh').click(); await until(() => at('util', '', 'wh') && heading('#wrH') === '웜홀 참고표', 'the wormhole reference');
    for (const k of ['list', 'sites', 'fx', 'jump', 'st']) { step = 'wormhole table ' + k; q('#wrTabs [data-wrtab="' + k + '"]').click(); await until(() => w.WCWhRef.tabKey() === k && q('#wrTabs [aria-selected="true"]').dataset.wrtab === k && q('#wrOut').textContent.trim().length > 40, 'the table'); check(on() === 'utab-wh', 'the menu says ' + on()); }
    step = 'pages beside the app'; const PREVIEW = 'https://github.com/CatsEye-EVE/CatsEye/releases/tag/catseye-preview'; check(all('#utilNav [data-doc]').map((a) => a.getAttribute('href')).join() === PREVIEW + ',guide.html?lang=ko,about.html?lang=ko', 'the program, the guide and About in the menu');
    check(all('#utilHome a[data-doc]').map((a) => a.getAttribute('href')).join() === PREVIEW + ',guide.html?lang=ko,about.html?lang=ko', 'and on the first page');
    step = 'help'; q('#help').click(); await until(() => shown('#helpGuide') && shown('#helpFaq'), 'the guide and the questions');
    q('#helpFaq').click(); await until(() => at('util', '', 'field') && q('#helpMenu').hidden, 'the questions');

    // the back button walks through the tabs
    step = 'back'; await go('mkt'); await until(() => page() === 'b:heat', 'market'); q('#mnav [data-board="ap"]').click(); await wait('mkt', '', 'b:ap');
    await tick(); await go('ind'); await wait('ind', '', 'pi'); await tick(); q('#utab-price-gas').click(); await wait('ind', '', 'b:q:gas'); await tick();
    w.history.back(); await wait('ind', '', 'pi'); await until(() => heading('#piH'), 'planets again');
    w.history.back(); await wait('mkt', '', 'b:ap'); await until(() => shown('#mktAp #apIn'), 'the appraisal again');

    // old links
    for (const [hash, t, s, p] of [['#util', 'util', '', ''], ['#chain', 'map', 'chain'], ['#mkt', 'mkt', '', 'b:heat'], ['#mkt=34', 'mkt', '', 'i:34'], ['#utab-ap', 'mkt', '', 'b:ap'], ['#utab-pi', 'ind', '', 'pi'],
      ['#utab-haul', 'util', '', 'haul'], ['#utab-gank', 'util', '', 'gank'], ['#utab-priv', 'util', '', 'priv'], ['#utab-lic', 'util', '', 'lic'], ['#utab-dscan', 'util', '', 'dscan'], ['#utab-opi', 'util', '', 'opi'], ['#utab-pvp', 'util', '', 'pvp'], ['#utab-act', 'util', '', 'act'],
      ['#utab-abyss', 'util', '', 'abyss'], ['#utab-field', 'util', '', 'field'], ['#utab-field-abyss', 'util', '', 'field'], ['#utab-wh', 'util', '', 'wh'], ['#utab-wh-fx', 'util', '', 'wh'], ['#tool-jump', 'map', 'map'], ['#sys=30000142', 'map', 'map']]) {
      await load(hash); await wait(t, s, p);
      if (hash === '#utab-abyss') {
        await until(() => shown('#ab-tier'), 'the Abyss reference without first opening the FAQ');
        const pick = (id, value) => { q(id).value = value; q(id).dispatchEvent(new w.Event('change', { bubbles:true })); };
        pick('#ab-tier','5'); pick('#ab-hull','1');
        const total = () => all('.ab-totals strong').map(e => e.textContent).join('/');
        check(total() === '7/571.2 → 1428/73.5', 'T5 Vedmak example');
        check(q('#ab-room').value === 'vedmak' && !all('#ab-room option').some(o=>o.textContent.includes('×')), 'room names only');
        q('.ab-book').open=true; await until(()=>all('.ab-index-row').length===108, 'NPC index');
        const lookup=q('.ab-book input');lookup.value='48087';lookup.dispatchEvent(new w.Event('input'));
        check(all('.ab-index-row').length===1, 'NPC filter');
        q('.ab-index-row').open=true;await until(()=>q('.ab-index-row .ab-defense'), 'resistances');
        check(q('.ab-index-row').textContent.includes('660') && q('.ab-index-row').textContent.includes('53%'), 'signature and kinetic resistance');
        q('.ab-rat[data-type="48087"] button').click();
        check(total() === '6/412.8 → 1032/55.5', 'reduced incoming damage and neut');
        q('.ab-scenario button').click();
        const original = frame.width;
        for (const code of ['ru','ja','de','fr','es','en','ko']) {
          pick('#lang',code);
          await until(() => d.documentElement.lang === code, code);
          check(q('#ab-tier').value === '5' && q('#ab-hull').value === '1' && q('.ab-status').dataset.state === 'suspect', code+' selections');
          all('.ab-ref details').forEach((el) => { el.open = true; });
          for (const width of phone ? [320,390] : [768,1280]) {
            frame.width = width;
            await until(() => w.innerWidth === width, code+' viewport '+width);
            if (code === 'ru') {
              const sec = q('#ab-sec').getBoundingClientRect(), hull = q('#ab-hull').getBoundingClientRect();
              check(sec.top === hull.top && sec.right <= hull.left, 'Russian selectors aligned at '+width);
              if (width <= 390) check(q('.ab-status strong').getBoundingClientRect().left === q('.ab-status b').getBoundingClientRect().left, 'Russian result aligned at '+width);
            }
            const overflow = all('.ab-ref, .ab-ref *').filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1);
            check(!overflow.length, code+' '+width+' overflow: '+overflow.map(e => e.className || e.tagName).join());
          }
        }
        frame.width = original;
        all('.ab-row button')[2].click();
        await wait('mkt','','i:47891');
      }
      if (hash === '#utab-wh-fx') check(on() === 'utab-wh' && w.WCWhRef.tabKey() === 'fx', 'the table of effects');
      if (hash === '#utab-field-abyss') await until(() => q('#utab-field-abyss') && q('#utab-field-abyss').open, 'the question');
      check(!w.location.hash, 'the link has done its job');
    }
    // what an earlier version had saved, then what this one saves
    for (const [saved, t, s, p] of [[{ view: 'map' }, 'map', 'map'], [{ view: 'mkt' }, 'mkt', '', 'b:heat'], [{ view: 'chain' }, 'map', 'chain'], [{ view: 'util' }, 'util', '', ''], [{ view: 'nothing' }, 'map', 'map'],
      [{ view: 'mkt', mkt: { page: { type: 34 } } }, 'mkt', '', 'i:34'], [{ view: 'mkt', mkt: { page: { board: 'q:min' } } }, 'ind', '', 'b:q:min'], [{ view: 'mkt', mkt: { page: { board: 'q:plex' } } }, 'mkt', '', 'b:q:plex'],
      [{ view: 'mkt', mkt: { page: { board: 'assets' } } }, 'mkt', '', 'b:assets'], [{ view: 'ind' }, 'ind', '', 'pi'], [{ view: 'wh', mapSub: 'wh' }, 'util', '', 'wh']]) {
      await load('', saved); await wait(t, s, p);
    }
    await go('map'); check(at('map', 'map'), 'the map, not the wormhole tables that stood in this tab up to 5.27');
    // shared scans and the page a login was asked from, over a saved view
    const token = await w.WCUtil.pack({ v: 1, t: Math.round(Date.now() / 1000), s: [[587, 0, 2]] });
    for (const kind of ['ds', 'lc', 'op']) { await load('#' + kind + '=' + token, { view: 'mkt' }); await wait('util', '', kind === 'op' ? 'opi' : 'dscan'); }
    sessionStorage.setItem('wcmap:dsBack', JSON.stringify({ at: Date.now(), v: '587\tA\tRifter\t12 km', as: 'ds' }));
    await load('', { view: 'mkt' }); await wait('util', '', 'dscan'); await until(() => /Rifter/.test(q('#dsIn').value), 'the list pasted before the login');
    sessionStorage.setItem('wcmap:opiBack', JSON.stringify({ at: Date.now(), q: 'Sample' }));
    await load('', { view: 'chain' }); await wait('util', '', 'opi'); sessionStorage.removeItem('wcmap:opiBack');
    step = 'saved'; await load(''); await go('ind'); check(localStorage.getItem('wcmap:view') === '"ind"', 'industry is remembered');
    q('#utab-price-fuel').click(); await wait('ind', '', 'b:q:fuel'); check(localStorage.getItem('wcmap:view') === '"mkt"', 'so is a price list');
    check(!errors.length, errors.join(', '));
    out.textContent = 'TABS_RESULT PASS';
  })().catch((e) => { out.textContent = 'TABS_RESULT FAIL ' + e.message + ' ' + errors.join(', '); });
}

test('four tabs in Chrome: every screen has a way in, old links and saved views still work', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 170000
}, async (t) => {
  assert.ok(chrome, 'Chrome not installed');
  const pages = {};
  for (const [w, h] of [[1280, 860], [390, 844]]) pages['in' + w] = { type: 'text/html; charset=utf-8', body: '<!doctype html><output id="result"></output><iframe width="' + w + '" height="' + h + '" style="border:0"></iframe><script>(' + parentPage.toString() + ')()</script>' };
  const server = await start(pages);
  t.after(() => server.close());
  const got = await Promise.all(Object.keys(pages).map(async (k) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catseye-four-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const { stdout } = await exec(chrome, ['--headless', '--disable-background-networking', '--no-first-run', '--user-data-dir=' + dir, '--window-size=1400,1000', '--virtual-time-budget=120000', '--dump-dom',
      'http://127.0.0.1:' + server.address().port + '/' + k], { timeout: 150000, maxBuffer: 8000000 });
    return k + ' ' + (/TABS_RESULT ([^<]+)/.exec(stdout) || [0, 'no result'])[1].trim();
  }));
  assert.deepEqual(got, ['in1280 PASS', 'in390 PASS']);
});
