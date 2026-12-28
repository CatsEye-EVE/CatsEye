// the D-scan page, catseye-eve.github.io/d/ (owner, 2026-12-20: players often need only the d-scan reader and want
// it as a bookmark of its own). app/dscan-page.js runs the d-scan card of app/util.js there; the root site's
// d/index.html and d/boot.js (CatsEye-EVE/catseye-eve.github.io) load it from /CatsEye/app/.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const util = require('../app/util.js');
const { read } = require('./helpers');

const TOK = util.packScan({ t: 1797745260, s: [[587, 1, 1], [11393, 0, 3]], o: [[33474, 1, 0]] });

// app/dscan-page.js in a bare context: enough of a page for its setup, no DOM
function page(lang) {
  const store = new Map();
  const ctx = {
    document: { currentScript: { src: 'https://catseye-eve.github.io/CatsEye/app/dscan-page.js' } },
    location: { href: 'https://catseye-eve.github.io/d/', origin: 'https://catseye-eve.github.io', pathname: '/d/', hash: '' },
    navigator: { language: lang || 'en-US' },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    URL, Intl, Promise, setTimeout, clearTimeout,
    WCText: require('../app/i18n.js')
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('app/dscan-page.js'), ctx);
  return ctx.WCDscanPage.api;
}

test('a link copied on the D-scan page is found in pasted text, as the full app\'s links are', () => {
  assert.deepStrictEqual(util.findLink('scan https://catseye-eve.github.io/d/#' + TOK + ' here'), { kind: 'ds', token: TOK });
  assert.deepStrictEqual(util.findLink('https://catseye-eve.github.io/CatsEye/#ds=' + TOK), { kind: 'ds', token: TOK });
  assert.deepStrictEqual(util.findLink('https://catseye-eve.github.io/CatsEye/#lc=zAbCdEf'), { kind: 'lc', token: 'zAbCdEf' });
  assert.strictEqual(util.findLink('https://example.com/#' + TOK), null, 'a bare #token elsewhere is not ours');
});

test('the page links d-scans and local lists to itself (owner, 2026-12-21: local runs there too)', () => {
  const api = page();
  assert.strictEqual(api.linkFor('ds', TOK), 'https://catseye-eve.github.io/d/#' + TOK);
  assert.strictEqual(api.linkFor('lc', 'zAbCdEf'), 'https://catseye-eve.github.io/d/#lc=zAbCdEf');
  assert.deepStrictEqual(util.findLink('https://catseye-eve.github.io/d/#lc=zAbCdEf'), { kind: 'lc', token: 'zAbCdEf' });
  assert.ok(!/BASE \+ '#lc='|dp\.lcGo/.test(read('app/dscan-page.js')), 'no way out to the full app for a local list');
  assert.ok(('https://catseye-eve.github.io/d/#' + TOK).length < ('https://catseye-eve.github.io/CatsEye/#ds=' + TOK).length);
});

test('the full app copies d-scan and local links for the D-scan page only from the official site', () => {
  const src = read('app/map.js');
  assert.match(src, /OFFICIAL_SITE = 'https:\/\/catseye-eve\.github\.io\/CatsEye\/', DS_PAGE = 'https:\/\/catseye-eve\.github\.io\/d\/'/);
  assert.match(src, /function dsPage\(\) \{ return pageBase\(\)\.indexOf\(OFFICIAL_SITE\) === 0 \? DS_PAGE : ''; \}/);
  assert.match(src, /var d = dsPage\(\);\n\s+return d \? d \+ '#' \+ \(kind === 'ds' \? '' : kind \+ '='\) \+ tok : pageBase\(\) \+ '#' \+ kind \+ '=' \+ tok;/);
  assert.match(src, /dsPage: dsPage,/);
});

test('the page gives util.js everything the d-scan card asks of it', () => {
  const api = page();
  const used = new Set([...read('app/util.js').matchAll(/\bapi\.([a-zA-Z]+)/g)].map((m) => m[1]));
  // the other utility pages and the page menu only (not built on the D-scan page) and the link to the page itself
  ['nav', 'onPage', 'fwAvailable', 'openFwMap', 'dsPage', 'docPage', 'toolPage', 'trip', 'activity', 'openPrices', 'openAppraisal', 'openTool', 'saleSrc'].forEach((k) => used.delete(k));
  assert.deepStrictEqual([...used].filter((k) => api[k] == null), []);
  assert.strictEqual(api.cards.length, 0, 'no other cards');
  assert.strictEqual(api.canLocal(), true, 'a local list is looked up on the page');
  assert.strictEqual(api.localBusy(), false);
});

test('the page picks the language as the full app does and writes times the same way', () => {
  assert.strictEqual(page('ko-KR').lang(), 'ko');
  assert.strictEqual(page('pt-BR').lang(), 'en', 'a language we do not have falls back to English');
  const ms = Date.UTC(2026, 11, 20, 9, 5);
  assert.strictEqual(page('ko-KR').when(ms), '12/20 18:05', 'Korean in KST');
  assert.strictEqual(page('de-DE').when(ms), '12/20 09:05', 'others in EVE time');
  assert.strictEqual(page('ko-KR').t('linkCopy'), '링크 복사');
  assert.strictEqual(page('ko-KR').t('dp.name'), '디스캔·로컬 인텔', 'the page\'s own name for its tab and bookmarks');
});

test('ship names follow the page language unless the full app\'s name language is set (owner, after 4.7.2)', () => {
  // 4.7.2 passed nameLang '' to util.js, which then fell back to the English column for every language
  assert.strictEqual(page('ko-KR').nameLang(), 'ko');
  assert.strictEqual(page('ja-JP').nameLang(), 'ja');
  assert.strictEqual(page('en-US').nameLang(), 'en');
  const set = (lang, nl) => {
    const store = new Map([['wcmap:nameLang', JSON.stringify(nl)]]);
    const ctx = {
      document: { currentScript: { src: 'https://catseye-eve.github.io/CatsEye/app/dscan-page.js' } },
      location: { href: 'https://catseye-eve.github.io/d/', origin: 'https://catseye-eve.github.io', pathname: '/d/', hash: '' },
      navigator: { language: lang },
      localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
      URL, Intl, Promise, setTimeout, clearTimeout, WCText: require('../app/i18n.js')
    };
    ctx.window = ctx;
    vm.createContext(ctx);
    vm.runInContext(read('app/dscan-page.js'), ctx);
    return ctx.WCDscanPage.api.nameLang();
  };
  assert.strictEqual(set('ko-KR', 'en'), 'en', 'names in English when the full app was set to English names');
  assert.strictEqual(set('en-US', 'de'), 'de');
  assert.strictEqual(set('ko-KR', 'xx'), 'ko', 'an unknown saved value follows the page');
  // util.js typeName reads row[2 + LI[nameLang()]] and falls back to row[3] (English): with '' every language got English
  const box = { window: {} };
  vm.createContext(box);
  vm.runInContext(read('data/ships.js'), box);
  const LI = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };
  const loki = box.window.WC_SHIPS.t.find((r) => r[0] === 29990);
  const name = (nl) => loki[2 + LI[nl]] || loki[3];
  assert.strictEqual(name(''), 'Loki', 'the 4.7.2 page: English whatever the language');
  assert.strictEqual(name(page('ko-KR').nameLang()), '로키');
  assert.notStrictEqual(name(page('ja-JP').nameLang()), 'Loki');
});

test('the page\'s own texts are in all seven languages', () => {
  const T = require('../app/i18n.js');
  ['dp.name', 'dp.open', 'dp.openTip', 'dp.full'].forEach((k) => {
    assert.strictEqual(T[k].length, 7, k);
    assert.ok(T[k].every((s) => typeof s === 'string' && s.trim()), k);
  });
});

test('util.js has the D-scan-only mode the page starts', () => {
  assert.strictEqual(typeof util.initDscan, 'function');
  const src = read('app/util.js');
  assert.match(src, /function go\(p, leaf, code\) \{\n\s+if \(solo\) \{ if \(p==='opi' \|\| p==='dscan'\) soloGo\(p\); return; \}/, 'two tabs, no other pages to open');
});

// owner, after 4.7.0: from the full app's d-scan card people could not get to the page to bookmark it
test('the full app offers the D-scan page on the card and beside the menu item, never on the page itself', () => {
  const src = read('app/util.js');
  assert.match(src, /<a class="mbtn ds-page" id="dsPage" target="_blank" rel="noopener" hidden><\/a>/, 'a button on the card, hidden until there is a page');
  assert.match(src, /function dsPage\(\) \{ return !solo && api\.dsPage \? api\.dsPage\(\) : ''; \}/, 'none on the D-scan page itself');
  assert.match(src, /var own=pageOk\(p\)\?ownPage\(p\):'', ds=p==='dscan';\n\s+return own \? '<div class="unav-row">'\+b\+'<a class="unav-ext" href="'\+esc\(own\)\+'" target="_blank" rel="noopener"/, 'the menu item');
  assert.match(src, /function ownPage\(p\) \{ return p === 'dscan' \? dsPage\(\) : /, 'its address is the D-scan page');
  assert.match(src, /dpa\.hidden = !dp;\n\s+if \(dp\) \{ dpa\.href = dp; dpa\.textContent = t\('dp\.open'\) \+ ' ↗'; dpa\.title = t\('dp\.openTip'\); \}/);
  assert.strictEqual(page().dsPage, undefined, 'the page gives util.js no D-scan page to link to');
});

test('the paste box sits beside the result from 720 px of content and stays tall when stacked (owner, 4.7.2)', () => {
  const css = read('app/map.css');
  const mid = /@container \(min-width: 720px\) \{([\s\S]*?)\n\}/.exec(css);
  assert.ok(mid, 'a 720 px container rule');
  assert.match(mid[1], /\.ds-wrap \{ display: grid; grid-template-columns: minmax\(250px, 300px\) minmax\(0, 1fr\)/);
  assert.match(mid[1], /\.ds-inp \.intel-in \{ height: clamp\(260px/);
  // stacked: never the 72 px strip of the plain intel box
  assert.match(css, /\n\.ds-inp \.intel-in \{ height: clamp\(150px, 32vh, 280px\); \}/);
});

test('a slow language file cannot undo the latest selection or save it over the full app’s language', async () => {
  const fields = {}, scripts = [], store = new Map(), text = { 'util.dscan': [null, 'D-scan'] };
  const ctx = {
    document: { documentElement: {}, createElement: () => ({}), head: { appendChild: s => scripts.push(s) },
      getElementById: id => fields[id] ||= { dataset: {}, querySelector: () => null, addEventListener(k, f) { this[k] = f; } } },
    location: new URL('https://catseye-eve.github.io/d/'), navigator: { language: 'en' },
    localStorage: { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) },
    WCText: text, WCUtil: { initDscan() {}, setLang() {}, findLink: util.findLink }, URL, addEventListener() {}
  };
  ctx.window = ctx;
  vm.runInNewContext(read('app/dscan-page.js'), ctx);
  await ctx.WCDscanPage.start();
  const sel = fields.dpLang;
  sel.value = 'ko'; sel.change();
  sel.value = 'fr'; sel.change();
  text['util.dscan'][6] = 'FR'; scripts[1].onload();
  await new Promise(setImmediate);
  assert.equal(ctx.WCDscanPage.api.lang(), 'fr');
  text['util.dscan'][0] = 'KO'; scripts[0].onload();
  await new Promise(setImmediate);
  assert.equal(ctx.WCDscanPage.api.lang(), 'fr');
  assert.equal(sel.value, 'fr');
  assert.equal(store.get('wcmap:lang'), '"fr"');
});

test('the full app accepts the fallback link for a six-character D-scan or analysis code', () => {
  assert.deepStrictEqual(util.findLink('#op=A2xY9k'), { kind: 'op', token: 'A2xY9k' });
  assert.equal(util.findLink('#op=A2xY9k7'), null);
  assert.equal(util.findLink('#lc=A2xY9k'), null);
});

test('the five standalone pages link back to their own guide in the selected language', async () => {
  const text = require('../app/i18n.js');
  const names = ['ko','en','ru','ja','de','es','fr'];
  for (const [kind, slug] of Object.entries({ds:'dscan',ap:'item-appraisal',pi:'pi-calculator',gank:'gank-calculator',wh:'wormhole-sites'})) {
    const fields = {}, mod = {mount(){}, init(){}, initDscan(){}, show(){}, setLang(){}, findLink:util.findLink};
    const ctx = {
      document: {documentElement:{}, getElementById: id => fields[id] ||= {
        dataset:{}, querySelector:()=>null, addEventListener(k, f){this[k]=f;}
      }},
      location:new URL('https://catseye-eve.github.io/d/'), navigator:{language:'en'}, URL,
      WCText:text, WCUtil:mod, WCAppraisal:mod, WCPI:mod, WCGank:mod, WCWhRef:mod, addEventListener(){}
    };
    ctx.window=ctx;
    vm.runInNewContext(read('app/dscan-page.js'),ctx);
    await ctx.WCDscanPage.start(kind);
    assert.match(fields.dp.innerHTML,/id="dpGuide"/);
    for(const [i,l] of names.entries()) {
      fields.dpLang.value=l;
      fields.dpLang.change();
      await new Promise(setImmediate);
      assert.equal(fields.dpGuide.href,'https://catseye-eve.github.io/CatsEye/tools/'+slug+'/'+(l==='en'?'':l+'/'));
      assert.equal(fields.dpGuide.textContent,text['site.guide'][i]);
    }
  }
});

test('a cached language file without the new guide label uses the existing label in that language', async () => {
  const fields = {}, text = require('../app/i18n');
  const ctx = {
    document: {documentElement:{}, getElementById: id => fields[id] ||= {
      dataset:{}, querySelector:()=>null, addEventListener(k, f){this[k]=f;}
    }},
    location:new URL('https://catseye-eve.github.io/d/'), navigator:{language:'en'}, URL,
    WCText:{...text, 'site.guide': [null, text['help.guide'][1]]},
    WCUtil:{initDscan(){},setLang(){},findLink:util.findLink}, addEventListener(){}
  };
  ctx.window=ctx;
  vm.runInNewContext(read('app/dscan-page.js'),ctx);
  await ctx.WCDscanPage.start();
  fields.dpLang.value='de';
  fields.dpLang.change();
  await new Promise(setImmediate);
  assert.equal(fields.dpGuide.textContent,text['help.guide'][4]);
});
