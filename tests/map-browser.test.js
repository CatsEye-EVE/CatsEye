// Exercise the actual map in Chrome on the Linux CI runner. No accounts or remote feeds.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const exec = require('node:util').promisify(require('node:child_process').execFile);
const {read, ROOT} = require('./helpers');
const chrome = ['/usr/bin/google-chrome', '/opt/google/chrome/chrome'].find(f => fs.existsSync(f));

function fixture() {
  const errors = [];
  window.addEventListener('error', e => errors.push(e.message));
  let sample=null;
  document.addEventListener('DOMContentLoaded',()=>{
    const create=WCGateRisk.create;
    WCGateRisk.create=info=>{
      const risk=create(info), camps=risk.camps;
      risk.camps=(rows,now)=>sample || camps(rows,now);
      return risk;
    };
  });
  const params = new URLSearchParams(location.search);
  const lang = params.get('lang');
  let connected = !params.has('return');
  Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>connected});
  localStorage.setItem('wcmap:lang', JSON.stringify(lang));
  if (!params.has('return')) {
    localStorage.setItem('wcmap:dcHook', JSON.stringify('https://discord.com/api/webhooks/123/fixture-only'));
    localStorage.setItem('wcmap:noCount', 'false');
  }
  // Isolate the map's selected pilot. Chain auto-tracking independently reads every permitted pilot.
  if (params.has('return')) localStorage.setItem('wcmap:chainAuto','false');
  if (params.has('return')) localStorage.setItem('wcmap:sso',JSON.stringify({
    cur: 12345678, chars: [{id:12345678, name:'Test Pilot', scp:['publicData']}]
  }));
  function finish(value) { parent.document.getElementById('result').textContent = 'MAP_RESULT ' + value; }
  function check(value,label) { if (!value) throw Error(label); }
  const q = selector => document.querySelector(selector);
  const click = selector => {
    const el = q(selector);
    check(el && el.getClientRects().length, 'hidden control ' + selector);
    el.click();
  };
  window.addEventListener('load', () => setTimeout(async () => {
    try {
      check(!errors.length,errors.join(', '));
      check(document.documentElement.lang === lang,'language');
      check(q('#map').width > 0,'canvas');
      if (!params.has('return')) {
        const original = WCNet.fetch, prior = q('#mapModes [aria-checked="true"]');
        const last = Math.floor(Date.now()/3600000), row = Array(120).fill(0);
        let requests = 0;
        row[23*5+1] = 8000;
        WCNet.fetch = async (url,opts) => {
          if (!String(url).endsWith('data/et-hours.json')) return original(url,opts);
          requests++;
          return {ok:true,json:async()=>({v:1,days:28,kmDays:20,kmEnd:new Date().toISOString().slice(0,10),
            n:Array(24).fill(20),latest:Array.from({length:24},(_,h)=>last-(last-h)%24),s:{30000142:row}})};
        };
        try {
          const pick = q('#modeSel'), mobile = innerWidth <= 860;
          const selectMode = key => {
            pick.value = key;
            pick.dispatchEvent(new Event('change', {bubbles:true}));
          };
          if (mobile) {
            if (q('#app').classList.contains('menu-folded')) click('#mapMenu');
            check(pick.value === prior.dataset.mode && !prior.offsetWidth, 'native filter instead of swipe');
            check(pick.options.length === q('#mapModes').children.length && pick.selectedOptions[0].text === prior.textContent, 'translated options');
            selectMode('et');
          } else {
            check(!pick.offsetWidth, 'desktop filter buttons');
            q('.mode[data-mode="et"]').click();
          }
          const hour = q('#etSel');
          check(!hour.hidden && hour.options.length===24 && q('#hourSel').hidden,'ET hour control');
          hour.value='23';
          hour.dispatchEvent(new Event('change',{bubbles:true}));
          await new Promise(resolve=>setTimeout(resolve,30));
          check(requests===1 && q('#mapLegend .ramp') && q('#mapLegend').textContent.includes('23:00–00:00 ET'),'ET scale');
          check(!q('#legend .top-list') && localStorage.getItem('wcmap:et')==='23','ET observations only');
          if (mobile) {
            const originalWidth = frameElement.width, language = q('#lang'), metric = q('#hourSel');
            const ctx = document.createElement('canvas').getContext('2d');
            const checkRow = other => {
              const box = pick.getBoundingClientRect(), time = other.getBoundingClientRect();
              const label = language.value + ' ' + innerWidth + ' ' + other.id;
              check(box.height >= 44 && time.height >= 44, 'filter touch targets ' + label);
              check(box.left >= 0 && time.right <= innerWidth + 1 && box.right <= time.left && box.top === time.top, 'single filter row ' + label);
              check(time.bottom <= q('.layers').getBoundingClientRect().top, 'separate overlays ' + label);
              for (const el of [pick, other]) {
                const style = getComputedStyle(el);
                ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
                const text = el.selectedOptions[0].text;
                const needed = Math.ceil(ctx.measureText(text).width) + 20;
                check(needed <= el.clientWidth, 'room for text and arrow ' + label + ' ' + text + ' ' + needed + '/' + el.clientWidth);
              }
            };
            const changeLanguage = async code => {
              language.value = code;
              language.dispatchEvent(new Event('change', {bubbles:true}));
              await Promise.resolve();
              check(document.documentElement.lang === code, 'changed language ' + code);
            };
            const savedMetric = metric.value;
            for (const key of ['et','h']) {
              if (key === 'h') selectMode('h');
              for (const code of ['ru','de','fr','es','ja','ko','en']) {
                await changeLanguage(code);
                check(pick.value === key, 'mode preserved in ' + code);
                if (key === 'h') check(pick.selectedOptions[0].text === WCText['phone.hour'][language.selectedIndex], 'short hour in ' + code);
                for (const width of [320, 360, 390, 480, 768, 860]) {
                  frameElement.width = String(width);
                  frameElement.getBoundingClientRect();
                  if (code === 'ru') {
                    const sectors = [...document.querySelectorAll('.stage > .sectors .sector')];
                    const rects = sectors.map(b => b.getBoundingClientRect());
                    check(rects.length === 4 && rects.every((box,i) => box.top === rects[0].top && box.height >= 36 &&
                      box.left >= 0 && box.right <= innerWidth && sectors[i].scrollWidth <= sectors[i].clientWidth + 1),
                      'Russian security switches on one line at ' + width);
                  }
                  if (key === 'et') checkRow(hour);
                  else for (const option of metric.options) { metric.value = option.value; checkRow(metric); }
                }
              }
            }
            frameElement.width = originalWidth;
            frameElement.getBoundingClientRect();
            metric.value = savedMetric;
            await changeLanguage(lang);
            check(!q('#hourSel').hidden && hour.hidden, 'mobile last hour selector');
            selectMode(prior.dataset.mode);
            check(pick.offsetWidth >= innerWidth - 50 && q('#hourSel').hidden, 'full-width current mode');
          } else prior.click();
          check(hour.hidden,'ET control after changing mode');
        } finally { WCNet.fetch=original; }
      }
      // Exercise the native Path2D on a separate canvas in both browser layouts.
      const surface = document.createElement('canvas').getContext('2d');
      const map = WCViewport.create([{i:0,x:2,y:6},{i:1,x:18,y:6}],[0,1]);
      const view = {k:1,ox:0,oy:0};
      for (const dpr of [1,2]) {
        surface.setTransform(dpr,0,0,dpr,0,0);
        surface.clearRect(0,0,60,60);
        surface.lineWidth = 2;
        surface.strokeStyle = dpr === 1 ? '#ff0000' : '#00ff00';
        map.project(view,60,60).strokeGates(surface);
        check(surface.getImageData(10*dpr,6*dpr,1,1).data[dpr-1] === 255,'gate DPR or style');
      }
      view.oy = 10;
      surface.clearRect(0,0,60,60);
      map.project(view,60,60).strokeGates(surface);
      check(surface.getImageData(20,12,1,1).data[3] === 0 &&
        surface.getImageData(20,32,1,1).data[3] === 255,'stale gate after pan');
      check(!window.reads.length,'unexpected personal data read ' + window.reads[0]);
      click('#ssoBtn');
      check(document.querySelectorAll('[data-permission]').length === 5,'permission options');
      check(!q('[data-permission]:checked'),'permissions must start clear');
      const returning = params.has('return');
      if (returning) check(q('[data-sso="grant"]').disabled,'empty grant');
      click('[data-permission="loc"]');
      click(returning ? '[data-sso="grant"]' : '[data-sso="login"]');
      check(window.asked[0].join(',') === 'esi-location.read_location.v1,esi-location.read_online.v1','location only');
      check(window.asked[2] === (returning ? 12345678 : 0),'pilot target');
      click('#ssoBtn');
      click('#look');
      click('#privacySettings > summary');
      check(!q('#privacySettings').innerHTML.includes('fixture-only'),'hook exposed');
      check(q('#privacySettings').textContent.includes('Web3Forms'),'report disclosure');
      check(q('#privacyCounter').checked === returning,'counter setting');
      const idle = q('#privacyIdle');
      check(idle.value===(returning?'60':'0'),'idle default and persistence');
      check(Array.from(idle.options,o=>o.value).join(',')==='0,30,60,90','idle periods');
      idle.value=returning?'0':'60';
      idle.dispatchEvent(new Event('change',{bubbles:true}));
      check(WCSSO.idle.days()===Number(idle.value),'idle setting saved');
      check(localStorage.getItem('wcmap:ssoIdle')===null ? returning : !returning,'idle marker');
      if (!returning) {
        click('#privacyCounter');
        check(localStorage.getItem('wcmap:noCount') === 'true','counter opt out');
        click('#privacyHook');
        check(!localStorage.getItem('wcmap:dcHook') && !q('#dcHook').value,'clear webhook');
      } else {
        check(!q('#privacyHook') && q('#privacyOut'),'login and hook status');
        window.confirm = () => false;
        click('#privacyOut');
        check(WCSSO.current()?.id===12345678,'cancelled logout lost pilot');
        window.confirm = () => true;
        click('#privacyOut');
        check(!WCSSO.current() && !q('#privacyOut'),'sign out all');
      }
      click('#privacySettings > summary');
      if (!params.has('return')) {
        for (const role of ['pvp','capital','wormhole','industry','trade','simple','all','haul']) {
          const key = '[data-ui-preset="' + role + '"]';
          click(key);
          check(q(key).getAttribute('aria-pressed') === 'true',role);
        }
        const write=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v) {
          if(k==='wcmap:mapFps') throw new DOMException('full','QuotaExceededError');
          return write.call(this,k,v);
        };
        try {
          click('[data-map-fps="30"]');
          check(!q('#mapSaveWarn').hidden,'missing preference write warning');
        } finally { Storage.prototype.setItem=write; }
        for (const n of [30,0,15]) click('[data-map-fps="' + n + '"]');
        check(q('#mapSaveWarn').hidden,'preference write warning did not clear');
        // A partially restored older profile must still open the map.
        localStorage.setItem('wcmap:dock','{}');
        localStorage.setItem('wcmap:mode','"unknown"');
        const layers=JSON.parse(localStorage.getItem('wcmap:layers')||'{}');
        localStorage.setItem('wcmap:layers',JSON.stringify({...layers,camp:true,assets:'false'}));
        check(!errors.length,errors.join(', '));
        location.replace(location.href + '&return=1');
        return;
      }
      check(q('#fresh').textContent===(lang==='ko'?'오프라인':'Offline'),'offline reload badge');
      check(q('[data-map-fps="15"]').getAttribute('aria-pressed') === 'true','fps after reload');
      check(q('[data-ui-preset="haul"]').getAttribute('aria-pressed') === 'true','preset after reload');
      check(q('.mode[data-mode="sec"]').getAttribute('aria-checked')==='true','hidden mode restored');
      check(q('#modeSel').value === 'sec' && q('#modeSel').options.length === document.querySelectorAll('#mapModes [data-mode]:not(.ui-off)').length, 'restored preset filters');
      for(const key of ['camp','assets']) check(q('.layer[data-layer="'+key+'"]').getAttribute('aria-pressed')==='false','layer '+key);
      const pop = q('#lookPop').getBoundingClientRect();
      check(pop.width > 0 && pop.right <= innerWidth+1 && pop.left >= -1,'settings overflow ' + pop.left + '/' + pop.right);
      click('#look');
      if (q('#routeWh').checked) q('#routeWh').click();
      for (const [sel,name] of [['#startIn','Jita'],['#goalIn','Amarr']]) {
        const input = q(sel);
        input.value = name;
        input.dispatchEvent(new Event('input',{bubbles:true}));
        input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
      }
      // A stalled feed cannot produce a green all-clear, even with an hour of cached history.
      const feedStatus=WCFeed.status;
      const stale={on:true,at:Date.now(),checkedAt:Date.now()-180000,stale:true,cover:60};
      WCFeed.status=()=>stale;
      q('#measureNums [data-route="short"]').click();
      const delayed=lang==='ko'?'갱신 지연':'Feed delayed';
      check(q('#measureNums').textContent.includes(delayed) && !q('#measureNums .gc-sum.ok'),'stale route warning');
      q('#fresh').click();
      check(q('#freshPop').textContent.includes(delayed),'stale feed timestamp');
      q('#fresh').click();
      WCFeed.status=feedStatus;
      q('#measureNums [data-route="short"]').click();
      const observed=Date.UTC(2026,11,21,23,47);
      sample={status:'camp',bubble:true,sb:0,gates:[{hot:true,sg:42,bubbleLast:observed,last:observed+60000}]};
      const note=WCText['gc.bubbleNote'][lang==='ko'?0:1];
      let copied='';
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>{copied=s;}}});
      try {
        WCFeed.status=()=>stale;
        for(const zoom of ['#zin','#zout']) {
          q(zoom).click();
          q('#measureNums [data-route="safe"]').click();
          check(q('#measureNums').textContent.includes(note),'missing dictor explanation '+zoom);
          copied='';
          q('#routeCopy').click();
          check(copied.includes(note) && copied.includes('2026-12-21 23:47') &&
            copied.includes(delayed) && !copied.includes('2026-12-21 23:48'),'copied risk '+zoom);
        }
      } finally {
        delete navigator.clipboard;
        sample=null;
        WCFeed.status=feedStatus;
      }
      q('#measureNums [data-route="safe"]').click();
      q('#measureNums [data-route="safe"]').click();
      const route = q('#measureNums').textContent;
      check(route.includes('11') && route.includes('34'),'Jita to Amarr ' + route.slice(0,140));
      const systems = key => document.querySelectorAll('#measureNums [data-rsys="'+key+'"] li').length;
      check(systems('short')===12 && systems('safe')===35,'route detail counts');
      q('#measureNums [data-route="short"]').click();
      check(!systems('short') && systems('safe')===35,'hide shortest only');
      q('#measureNums [data-route="short"]').click();
      check(systems('short')===12 && systems('safe')===35,'restore shortest');
      check(document.querySelectorAll('#measureNums .rstrip button[data-go]').length===47,'route strip systems');
      check(!errors.length,errors.join(', '));
      check(!window.WCPI && !q('#piH'),'PI must not run at startup');
      q('[data-view="util"]').click();
      check(!q('#utab-pi').disabled,'PI option disabled');
      // Chrome runs this page on virtual time: 80 timers of 20 ms are over in a few real milliseconds. It stands
      // still only while a request is open, which reading the picked log file is not. So each further look also
      // waits for an answer that the server holds back by the clock, about 10 s in all, within the same budget.
      const until = async selector => {
        for (let i=0;i<80 && !q(selector);i++) {
          await new Promise(resolve=>setTimeout(resolve,20));
          if (i && !q(selector)) await fetch('/wait?ms=' + Math.min(i*20,140));
        }
        check(!!q(selector),'missing '+selector);
      };
      q('#utab-pi').click();
      q('#utab-pi').click();
      await until('#upage-pi button');
      check(!window.WCPI && !!q('#upage-pi [role=alert]'),'PI retry prompt');
      q('#upage-pi button').click();
      await until('#piH');
      check(q('#piH').textContent.length > 0,'PI title');
      q('#utab-dscan').click();
      q('#utab-pi').click();
      check(document.querySelectorAll('head script[src*="app/pi.js"]').length===2,'one PI retry and no duplicate loads');
      check(!errors.length,errors.join(', '));
      check(!window.WCMktView && !window.WCPvp && !window.WCPvpView,'unexpected initial feature load');
      location.hash = '#rp=30000142-1700000000-1700000300';
      await until('#pvpOut .pvp-shared');
      check(!window.WCPvp && !window.WCPvpView,'report link started the log reader');
      q('#pvpOut [data-rp-unshare]').click();
      const drop = new DataTransfer();
      drop.items.add(new File(['Listener: Test Pilot'], 'sample.txt', {type:'text/plain'}));
      q('#pvpFile').files = drop.files;
      q('#pvpFile').dispatchEvent(new Event('change'));
      await until('#pvpOut [role=alert] button');
      q('#pvpOut [role=alert] button').click();
      await until('#pvpOut .pvp-head');
      check(document.querySelectorAll('head script[src*="app/pvpview.js"]').length===1,'duplicate fight UI');
      q('[data-view="mkt"]').click();
      q('[data-view="mkt"]').click();
      await until('#mkt [role=alert] button');
      q('#mkt [role=alert] button').click();
      q('[data-view="map"]').click();
      for (let i=0;i<80 && !window.WCMktView;i++) await new Promise(resolve=>setTimeout(resolve,20));
      check(window.WCMktView && !q('#mmain'), 'market opened after leaving');
      check(q('#mkt').hidden,'late response changed view');
      q('[data-view="mkt"]').click();
      await until('#mmain [role=alert] + button');
      WCMktView.openAssets(0);
      check(WCMktView.pageKey()==='b:assets','pending asset shortcut');
      q('#mmain [role=alert] + button').click();
      await until('#mnav button');
      const apLink = q('#mnav .mnav-ap a');
      check(q('#mnav [data-board="ap"]') && apLink.href === location.origin + '/appraisal.html' && apLink.target === '_blank' && apLink.relList.contains('noopener'), 'bookmarkable appraisal');
      if (innerWidth <= 860) check(apLink.offsetWidth >= 44, 'appraisal touch target');
      check(WCMktView.pageKey()==='b:assets','asset shortcut after retry');
      check(q('#promo').parentNode===q(innerWidth >= 861 ? '#mkt' : '#app'),'banner after market retry');
      q('[data-view="map"]').click();
      check(q('#promo').parentNode===q('#app'),'banner after leaving market');
      // Exercise a real refresh, including the popup and recovery, with local ESI fixtures.
      const refresh=WCLive.buildLive;
      let offline=true;
      WCLive.buildLive=(M,L)=>refresh(M,L,{
        skip:{fw:true,inc:true,scout:true,coal:true},
        fetch:async url=>{
          if (offline && url.includes('system_jumps')) throw Error('traffic unavailable');
          const body=url.includes('sovereignty/systems') ? {solar_systems:[]} : [];
          return new Response(JSON.stringify(body),{headers:{'Last-Modified':new Date().toUTCString()}});
        }
      });
      const reload=async()=>{
        await until('#refresh:enabled');
        q('#refresh').click();
        await until('#refresh:enabled');
      };
      connected=true;
      window.dispatchEvent(new Event('online'));
      check(q('#fresh').textContent!=='LIVE','unconfirmed recovery');
      await until('#refresh:enabled');
      check(q('#fresh').textContent===(lang==='ko'?'일부 갱신':'Partial'),'missing partial badge');
      q('#fresh').click();
      check(q('#freshPop').textContent.includes(lang==='ko'?'점프 (교통량)':'Jumps (traffic)'),'missing stale layer');
      check(q('#freshPop .fr-section') && !/Invalid Date|NaN|undefined/.test(q('#freshPop').textContent),'valid source timestamps');
      q('#fresh').click();
      offline=false;
      await reload();
      check(q('#fresh').textContent==='LIVE' && !q('#refreshStatus').textContent,'recovery badge');
      check(q('#measureNums').textContent.includes('34'),'route after recovery');
      // Real controls, two temporary identities and local responses only.
      const near=q('#nearAlert'), status=q('#nearStatus'), originalRead=WCSSO.esi;
      if (window.Notification) Notification.requestPermission=async()=> 'denied';
      near.click();
      const originText=status.textContent;
      check(near.checked && !status.hidden && originText.includes(lang==='ko'?'출발지':'Route start'),'no start for nearby alerts');
      const locScopes=['publicData','esi-location.read_location.v1','esi-location.read_online.v1'];
      sessionStorage.setItem('wcmap:sso', JSON.stringify({cur:12000001,chars:[
        {id:12000001,name:'First',scp:locScopes},{id:12000002,name:'Second',scp:locScopes}
      ]}));
      const pilotReads=[];
      let release;
      WCSSO.esi=async (path,opts)=>{
        pilotReads.push(path);
        const first=opts.char===12000001;
        if (path.endsWith('/online/')) return {body:{online:first},expires:Date.now()+60000};
        if (first && path.endsWith('/location/')) return new Promise(done=>{release=done;});
        return originalRead(path,opts);
      };
      WCSSO.use(12000001);
      await new Promise(resolve=>setTimeout(resolve,10));
      check(typeof release==='function','missing pilot location request');
      WCSSO.use(12000002);
      release({body:{solar_system_id:30000142},expires:Date.now()+60000});
      await new Promise(resolve=>setTimeout(resolve,10));
      check(status.textContent.includes(lang==='ko'?'일시 중지':'paused') && q('#meFromBtn').hidden,'offline pilot inherited old location');
      WCSSO.esi=originalRead;
      check(pilotReads.join(',')==='/characters/12000001/online/,/characters/12000001/location/,/characters/12000002/online/',
        'unexpected pilot read '+pilotReads.join(','));
      // Removing just the first login would ask the still-active second pilot to refresh.
      WCSSO.logoutAll();
      check(status.textContent===originText,'missing route fallback after logout');
      near.click();
      check(status.hidden && !status.textContent,'stale reference after disabling nearby alerts');
      // A suspended tab resumes after another tab set the inactivity policy.
      const pilot=JSON.stringify({cur:12345678,chars:[{id:12345678,name:'Test Pilot',scp:['publicData']}]});
      sessionStorage.setItem('wcmap:sso',pilot);
      sessionStorage.setItem('wcmap:ssoRoom',pilot);
      check(WCSSO.current() && WCSSO.pass.current(),'idle fixture not loaded');
      localStorage.setItem('wcmap:ssoIdle',JSON.stringify({days:30,at:Date.now()-31*86400000}));
      let expiredPilotSeen=false;
      WCSSO.on(()=>{if (WCSSO.current() || WCSSO.pass.current()) expiredPilotSeen=true;});
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
      check(!expiredPilotSeen,'expired pilot briefly restored');
      check(!WCSSO.current() && !WCSSO.pass.current(),'idle tab retained sign-in');
      check(!sessionStorage.getItem('wcmap:sso') && !sessionStorage.getItem('wcmap:ssoRoom'),'idle tab retained credentials');
      check(localStorage.getItem('wcmap:noCount')==='true','idle cleanup erased other settings');
      check(q('#measureNums').textContent.includes('34'),'route after idle sign-out');
      check(!window.reads.length,'unexpected personal data request '+window.reads.join(','));
      check(!errors.length,errors.join(', '));
      finish('PASS ' + lang + ' ' + innerWidth);
    } catch (e) { finish('FAIL ' + e.message + ' ' + errors.join(', ')); }
  }, 150));
}

test('map in Chrome at desktop and phone widths, including reload and gate routing', {
  skip: !chrome && !process.env.GITHUB_ACTIONS ? 'needs Chrome on the Linux runner' : false, timeout: 90000
}, async t => {
  assert.ok(chrome,'Chrome not installed');
  let piRequests, marketRequests, logRequests, itemRequests;
  const server = http.createServer((req,res) => {
    const file = new URL(req.url,'http://localhost').pathname.slice(1);
    function send(type,data) { res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'}); res.end(data); }
    if (file === 'ko' || file === 'en') {
      const size = file === 'ko' ? 'width="1440" height="900"' : 'width="390" height="844"';
      return send('text/html','<!doctype html><output id="result"></output><iframe ' + size + ' src="/map.html?lang=' + file + '"></iframe>');
    }
    if (file === 'wait') return setTimeout(send,+new URL(req.url,'http://localhost').searchParams.get('ms'),'text/plain','');
    if (file === 'mock-login.js') return send('application/javascript', `
      window.reads = [];
      WCSSO.available = () => true;
      WCSSO.login = async (...args) => { window.asked = args; };
      WCSSO.esi = async path => { window.reads.push(path); throw Error('unexpected ESI read'); };
    `);
    if ((file === 'app/pi.js' && ++piRequests === 1) ||
        (file === 'app/mktview.js' && ++marketRequests === 1) ||
        (file === 'data/items.js' && ++itemRequests === 1) ||
        (file === 'app/pvplog.js' && ++logRequests === 1)) { res.writeHead(503,{'Cache-Control':'no-store'}); return res.end(); }
    if (file === 'fixture.js') return send('application/javascript','(' + fixture.toString() + ')()');
    if (file === 'map.html') return send('text/html; charset=utf-8',read('map.html')
      .replace('<script defer src="app/sso.js"></script>', '$&<script defer src="mock-login.js"></script>')
      .replace(/connect-src [^;]+;/,"connect-src 'self';").replace('img-src \'self\' data: blob: https:',"img-src 'self' data: blob:")
      .replace('<script src="app/theme.js">','<script src="fixture.js"></script><script src="app/theme.js">'));
    if (/^(app|data)\/[\w.-]+\.(js|css)$/.test(file) && file !== 'app/sw.js' && fs.existsSync(path.join(ROOT,file)))
      return send(file.endsWith('.js')?'application/javascript; charset=utf-8':'text/css',read(file));
    res.writeHead(404); res.end();
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  for (const [width,height,lang] of [[1440,900,'ko'],[390,844,'en']]) {
    piRequests = marketRequests = logRequests = itemRequests = 0;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'catseye-browser-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const {stdout} = await exec(chrome, ['--headless','--disable-background-networking','--no-first-run',
      '--user-data-dir='+dir,'--window-size='+width+','+height,'--virtual-time-budget=4500','--dump-dom',
      'http://127.0.0.1:'+server.address().port+'/'+lang], {timeout:35000,maxBuffer:4000000});
    const result = stdout.match(/MAP_RESULT ([^<]+)/);
    assert.ok(result,'missing test result '+stdout.slice(-260));
    assert.deepEqual([piRequests,marketRequests,logRequests,itemRequests],[2,2,2,2],result[1]);
    assert.match(result[1], new RegExp('^PASS '+lang+' '+width+'$'));
  }
});
