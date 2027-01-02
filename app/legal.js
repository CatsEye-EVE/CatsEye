/* Two pages of the Tools tab: what the app sends and keeps ("priv"), and the licence with the credits ("lic").
   window.WCLegal, loaded with the first visit of either page (app/util.js).
   Every sentence of the privacy page says what the code does. Change it together with that code, set CHECKED, and keep the
   table "Privacy" of the seven READMEs in step:
     login            app/sso.js (EXTRA: what may be asked for), desktop-map/credentials.js
     online counter   app/draw.js (startOnline, STATS_MS)        shared rooms   app/draw.js, app/roomlock.js, app/chain.js
     users per day    app/daily.js, server/reports/worker.js (come, sums)
     reports          app/optell.js, server/reports/worker.js    sync           app/sync.js, server/sync/worker.js (KEEP)
     bug reports      app/promo.js (sendRep)                     members        app/admin.js, tools/gift-bot.js
     short links      app/opshare.js (save, load), server/reports/worker.js (link, LIMIT.keep)
     pilots' ids      data/known.js, tools/build_groups.js      records        app/ledger.js, app/assets.js
   What nobody has looked up (how long another service keeps its logs) is said to be unknown, and nothing is promised.
   In the texts: {mail} the address, {kit} the streamer kit, {key} a text of app/i18n.js, so a button is named as it reads. */
(function (root) {
  'use strict';
  var CHECKED = '2026-12-27', MAIL = 'evecatseye@gmail.com', REPO = 'https://github.com/CatsEye-EVE/CatsEye/blob/main/';
  // LICENSE, word for word (tests/legal.test.js compares the two)
  var LICENSE = [
    'Cat\'s Eye',
    'Copyright (c) 2026 Enso Mighty. All rights reserved.',
    '',
    'You may download the released program and run it for your own use, free of charge, and you may',
    'read the source code in this repository.',
    '',
    'You may not modify, copy, redistribute, sublicense or sell this software, its source code or its',
    'images, in whole or in part, or use them in other projects, without written permission from the',
    'author (in-game mail to Enso Mighty).',
    '',
    'EVE Online and all data shown by the program belong to CCP hf. and to the services credited in',
    'README.md.',
    '',
    'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED. IN NO EVENT',
    'SHALL THE AUTHOR BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY ARISING FROM THE SOFTWARE OR',
    'ITS USE. Shared drawing rooms and the online counter pass through third-party relays the author does',
    'not run; they may be slow or unavailable at any time.',
    '',
    '한국어 요약: 프로그램을 받아서 실행하고 소스를 읽는 것까지는 자유입니다. 고치거나, 복사해서 다시',
    '올리거나, 다른 프로젝트에 가져다 쓰려면 만든 사람(Enso Mighty)의 허락이 있어야 합니다. 같이 그리기 방과',
    '접속자 수는 만든 사람이 운영하지 않는 중계 서버를 거치므로 느리거나 끊길 수 있습니다.'
  ].join('\n');
  var EVE = 'EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide. All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all associated logos and designs are the intellectual property of CCP hf.';
  // where the data comes from: the names here, the use of each in "data" of a language, in this order
  var DATA = ['CCP / Fenris Creations (ESI, SDE)', 'EVE Ref', 'zKillboard', 'EVE-Scout', 'Fuzzwork', 'anoik.is', 'Wormhole Site Guide (Rykki Atruin, Karr, Grubu Niminenson)', 'Electus Matari', 'EVE University Wiki', 'verite.space (StarFleetCommander)', 'European Central Bank (frankfurter.dev)', 'Bank of Russia', 'CEVE-History (MRD-E)', 'Steam (Valve)'];
  // [name, licence, address, which use in "parts"]
  var PARTS = [['IBM Plex Sans', 'SIL OFL 1.1 · © 2017 IBM Corp.', REPO + 'assets/fonts/OFL-IBMPlexSans.txt', 0], ['IBM Plex Sans KR', 'SIL OFL 1.1 · © 2018 IBM Corp.', REPO + 'assets/fonts/OFL-IBMPlexSansKR.txt', 0],
    ['Saira Semi Condensed', 'SIL OFL 1.1 · © 2016 The Saira Project Authors', REPO + 'assets/fonts/OFL-SairaSemiCondensed.txt', 0], ['Electron', 'MIT', '', 1], ['eve-ship-hologram', 'MIT · © 2026 Shawn Dibble', '', 2]];

  var X = {
    ko: { priv: {
      lead: 'Cat\'s Eye에는 따로 만드는 계정이 없어요. 지도와 시세, 계산기는 로그인 없이 쓸 수 있어요. 무엇이 내 기기에 남고, 무엇이 밖으로 나가고, 무엇이 따로 보관되는지 적었어요.',
      here: ['내 기기에만 남는 것', [
        '설정, 즐겨찾기, 저장한 경로, 그림, 웜홀 체인은 이 기기에 저장해요. {card.local}',
        '붙여 넣은 디스캔 원문과 전투 로그 분석에서 연 게임 로그는 기기 안에서만 읽어요.',
        '자산, 지갑, 계약은 EVE 서버에서 이 기기로 바로 받아요. 마지막으로 받은 자산 목록은 로그아웃하면 지워요. 하루 합계와 거래·수수료 장부는 로그아웃해도 남고, 3년이 지난 기록은 빠져요. 가진 LP는 화면에 보여 주기만 하고 저장하지 않아요.']],
      login: ['EVE 로그인', [
        '로그인은 선택이에요. 비밀번호는 EVE 공식 로그인 페이지에 넣고, Cat\'s Eye에는 오지 않아요.',
        '처음에는 캐릭터가 누구인지만 확인해요. 위치, 함선, 스킬, 자산, 지갑 같은 권한은 필요한 기능을 켤 때 따로 물어봐요. 메일, 연락처, 콥 권한은 요청하지 않아요.',
        '웹에서는 탭을 닫으면 로그인이 끝나요. 5.0.0 전에 한 웹 로그인은 로그아웃할 때까지 남아요. 데스크톱 앱은 운영체제의 보호 기능으로 암호화해 보관해요.',
        '일반 로그인 권한은 EVE에서만 써요. 파일럿 제보와 잠금 방에는 캐릭터만 확인하는 로그인 정보를 보내요. {sso.syncLogin}']],
      send: ['밖으로 나가는 것', ['받는 곳', '내용', '언제'], [
        ['EVE 서버(ESI), zKillboard, EVE-Scout, Fuzzwork, EVE Ref', '지도, 시세, 킬메일 같은 공개 자료 요청', '열 때와 새로고침할 때. 서버 열림 알림을 켜면 DT 때 서버 상태도'],
        ['EVE 서버(ESI), zKillboard', '조회하는 파일럿·콥·얼라의 이름이나 ID, 로컬 명단에 있는 이름과 ID', '로컬 명단을 붙여 넣거나 분석, 추적을 할 때'],
        ['EVE 서버(로그인, ESI)', '로그인, 그리고 내가 허락한 캐릭터 정보 요청', '로그인했을 때만'],
        ['공개 중계 서버(EMQX, HiveMQ)', '접속자 수를 세는 임시 번호를 30초마다, 3분마다 화면 언어와 버전, 웹·앱 구분도 함께. 캐릭터 정보는 없어요.', '열려 있는 동안. 위쪽 접속자 수를 눌러 끌 수 있어요.'],
        ['Cat\'s Eye 이용자 수 저장소(Cloudflare)', '한국 기준 날짜, 화면 언어, 버전, 웹·앱 구분, 이번 주·이번 달·처음 쓰는 것인지, 그때 화면에 보인 접속자 수. 번호나 캐릭터 정보는 보내지 않아요.', '하루에 한 번, 화면에 20초 넘게 열어 두었을 때. 위쪽 접속자 수를 끄면 이것도 보내지 않아요.'],
        ['공개 중계 서버', '공유 방의 그림과 마우스 위치. 방에 공유를 켜면 체인, 접속 중인 캐릭터의 이름·ID·위치·함선도 함께. 암호화해서 보내고, 방에 있는 사람은 볼 수 있어요.', '공유 방에 들어가 있을 때만'],
        ['Cat\'s Eye 제보 저장소(Cloudflare)', '제보한 내용과 대상 파일럿, 내 캐릭터 ID, 캐릭터만 확인하는 로그인 정보', '파일럿 분석에서 제보를 보낼 때만'],
        ['Cat\'s Eye 짧은 링크 저장소(Cloudflare)', '분석 결과 첫 장의 요약. 디스캔·로컬 결과는 함선과 물체의 종류·수·거리 구간, 로컬 명단의 이름. 로그인 정보는 보내지 않아요.', '{opi.sh.short}나 {share.go}를 누르거나 그 링크를 열 때만'],
        ['Cat\'s Eye 연동 저장소(Cloudflare)', '내 기기에서 암호화한 설정, 묶은 캐릭터의 ID, 연동용 일회성 로그인 정보', '멤버가 {sso.sync}을 켰을 때만'],
        ['Web3Forms를 거쳐 {mail}', '리포트 내용과 종류, 캐릭터 이름과 ID, 버전, 화면 언어, 웹·앱 구분, 브라우저', '버그 리포트를 보낼 때만'],
        ['내 디스코드 웹후크', '알림 문구: 제목, 항성계, 링크', '웹후크 주소를 넣은 뒤 알림이 뜰 때'],
        ['GitHub, EVE 이미지·정적 자료 서버', '배너와 공지, 패치노트, 업데이트, 함선 그림 같은 파일 요청', '열 때와 쓰는 동안']],
        ['요청을 받는 서버는 접속한 인터넷 주소(IP)를 알 수 있어요. 바깥 서비스가 기록을 얼마나 오래 보관하는지는 확인하지 못했어요.', '외부 방문 분석 도구나 광고 추적 코드는 넣지 않았어요. 배너를 봤는지, 눌렀는지도 모으지 않아요.']],
      kept: ['따로 보관하는 것', [
        ['파일럿 제보', '제보한 캐릭터의 ID, 대상 파일럿, 내용, 날짜, 공개 기록과 맞춰 본 결과, 제보를 얼마나 믿을지 매긴 점수를 보관해요. 만든 사람만 볼 수 있고, 자동으로 지우는 기한은 없어요.'],
        ['날짜별 이용자 수', '하루에 몇 명이 썼는지 언어, 버전, 웹·앱, 처음 쓰는지에 따라 더한 숫자와 시간대별 접속자 수만 보관해요. 누가 썼는지는 알 수 없고, 만든 사람만 볼 수 있어요. 접속 주소는 하루 횟수를 세는 데만 쓰고 저장하지 않아요. 지우는 기한은 없어요.'],
        ['짧은 링크', '분석한 파일럿·콥·얼라의 요약, 또는 디스캔의 함선·물체 종류와 수, 거리 구간, 로컬 명단의 이름을 만든 시각과 함께 365일 동안 보관하고 지워요. 함선에 붙인 이름은 남기지 않아요. 그 안에 로컬 명단의 이름이 있으면 그 파일럿과 함선 종류만 남겨요. 누가 만들었는지는 남기지 않아요. 접속 주소는 하루 횟수를 세는 데만 쓰고 저장하지 않아요. 링크를 아는 사람은 누구나 볼 수 있어요.'],
        ['기기 간 연동', '암호화한 설정, 캐릭터 ID, 기기 수, 날짜를 보관해요. 여는 코드는 저장소로 보내지 않아서 만든 사람도 설정을 열 수 없어요. 멤버십이 끝난 것이 확인된 뒤 90일이 지나거나 365일 동안 아무 기기도 쓰지 않으면 지워요.'],
        ['멤버십', 'ISK 후원으로 등록된 캐릭터, 콥, 얼라의 이름과 ID, 등급, 기간, 지갑 기록 번호는 GitHub에 있는 공개 목록에 올라가요. 누구나 볼 수 있어요.'],
        ['버그 리포트', '{mail} 메일함으로 와요.'],
        ['알려진 파일럿 목록', '공개 킬메일과 본인이 직접 밝힌 방송 채널로 만든 FC, 방송인, 얼라이언스 토너먼트 출전 파일럿 목록이 앱에 들어 있어요. 이름 없이 캐릭터 ID만 있어요. 콥·얼라 분석 자료는 최근 90일 공개 킬메일로 만들고, 거기에도 파일럿의 캐릭터 ID가 들어 있어요.']]],
      stop: ['끄거나 지우려면', [
        '위쪽 접속자 수를 누르면 이 기기를 세지 않게 할 수 있어요.',
        '캐릭터 메뉴에서 {sso.outAll}을 누르면 이 기기의 로그인 정보와 자산 목록을 지우고, EVE에도 연결을 끊어 달라고 요청해요.',
        '연동 저장본은 기기 간 연동 창의 {wipe}로 지워요.',
        '디스코드 웹후크는 {look.btn}의 {privacy.title}에서 지워요.',
        '보낸 제보나 버그 리포트를 지우거나, 멤버십 목록과 알려진 파일럿 목록에서 빠지고 싶으면 {mail}로 요청해 주세요.',
        '브라우저에서 이 사이트의 데이터를 지우면 이 브라우저에 저장된 것이 모두 사라져요.',
        '공유 방에서 다른 사람이 이미 받은 체인은 그 사람 기기에 남아요.']],
      checked: '{0}에 앱 코드를 보고 확인한 내용이에요.' },
    lic: {
      lead: 'Cat\'s Eye는 무료 프로그램이며, 저작권은 Enso Mighty에게 있습니다. 아래는 라이선스 요약이고, 정확한 조건은 원문을 따릅니다.',
      may: ['이용 범위', ['프로그램 다운로드와 개인 사용', 'GitHub에 공개된 소스 코드 열람', '방송과 영상에서 {kit} 사용']],
      ask: ['허락이 필요한 경우', ['프로그램, 소스 코드, 이미지의 수정, 복제, 재배포', '판매 또는 다른 프로젝트에서의 사용', '문의: 게임 내 메일 Enso Mighty']],
      know: ['보증과 책임', ['프로그램은 있는 그대로 제공되며 보증하지 않습니다. 사용 중 발생한 손해에 대해 제작자는 책임지지 않습니다.', '공유 방과 접속자 수는 외부 중계 서버를 이용하므로 느려지거나 끊길 수 있습니다.']],
      kit: '스트리머 키트', full: '라이선스 원문', eve: 'EVE Online 저작권',
      data: ['외부 자료', ['지도, 이름, 시세, 소버린티, 캐릭터와 콥 정보, 그림', '날짜별 킬메일 묶음', '게캠, 퍽치기, 교전, 파일럿·콥 분석', '테라·터너 연결(허가를 받아 사용)', '허브 시세 요약', '웜홀 스태틱', '슬리퍼 사이트', '포치벤 출구 후보', '포치벤 특성', '코얼리션 지도', '환율', '루블 환율', 'PLEX·오메가·스킬 추출기 할인 목록 대조', 'PLEX·오메가 스팀 가격']],
      parts: ['글꼴과 프로그램', ['글꼴', '데스크톱 앱', '3D 함선 모델 변환']] } },

    en: { priv: {
      lead: 'Cat\'s Eye has no accounts of its own. The map, public prices and calculators work without logging in. This page says what stays on your device, what leaves it and what is kept elsewhere.',
      here: ['Stays on your device', [
        'Settings, bookmarks, saved routes, drawings and the wormhole chain are saved on this device. {card.local}',
        'The text of the d-scans you paste and the game logs you open in the combat log analysis are read on this device only.',
        'Assets, wallet and contracts come straight from EVE to this device. The last list of assets is erased when you sign out. Daily totals and the trade and fee ledger stay after signing out; entries older than three years are dropped. Your loyalty points are shown and not kept.']],
      login: ['EVE login', [
        'Logging in is optional. Your password goes into EVE\'s own login page and never reaches Cat\'s Eye.',
        'At first a login only confirms which character you are. Location, ship, skills, assets, wallet and the like are asked for separately, when you turn on a feature that needs them. Mail, contacts and corporation access are never asked for.',
        'On the web a login ends when you close the tab. A web login from before 5.0.0 stays until you sign out. The desktop app keeps logins encrypted by the operating system.',
        'Regular login permissions are used only with EVE. Pilot reports and locked rooms get a login that only identifies your character. {sso.syncLogin}']],
      send: ['What leaves your device', ['Goes to', 'What', 'When'], [
        ['EVE servers (ESI), zKillboard, EVE-Scout, Fuzzwork, EVE Ref', 'Requests for public data such as map, prices and killmails', 'On open and on refresh; the server status around downtime if you turned that alert on'],
        ['EVE servers (ESI), zKillboard', 'Names or IDs of the pilots, corporations and alliances you look up, and those in a local list', 'When you paste a local list, run an analysis or track somebody'],
        ['EVE servers (login, ESI)', 'Your login, and requests for the character data you allowed', 'Only when you are logged in'],
        ['Public relays (EMQX, HiveMQ)', 'A temporary number for the online counter every 30 seconds, and every 3 minutes the page language, the version and web or app with it. Nothing about your characters.', 'While the page is open. Click the counter at the top to switch it off.'],
        ['Cat\'s Eye store for user numbers (Cloudflare)', 'Date in Korea, page language, version, web or app, whether it is your first time this week, this month or ever, and the online number shown at that moment. No ID and nothing about your characters.', 'Once a day, when the page has been on the screen for more than 20 seconds. Switching off the counter at the top stops this too.'],
        ['Public relay', 'Drawings and pointers in a shared room. With sharing on, also the chain and the names, IDs, locations and ships of your online characters. Sent encrypted; the people in the room can see it.', 'Only while you are in a shared room'],
        ['Cat\'s Eye report store (Cloudflare)', 'What you report and about whom, your character ID, and a login that only shows which character you are', 'Only when you send a report from the pilot analysis'],
        ['Cat\'s Eye store for short links (Cloudflare)', 'The summary on the first page of an analysis. For a d-scan or local list: the types, numbers and distance bands of ships and objects, and the names on the local list. No login is sent.', 'Only when you press {opi.sh.short} or {share.go}, or open such a link'],
        ['Cat\'s Eye sync store (Cloudflare)', 'Your settings, encrypted on your device, the IDs of the characters you joined, and a one-time sync login', 'Only when a member switches on {sso.sync}'],
        ['Web3Forms, which mails {mail}', 'Your report and its type, character name and ID, version, page language, web or app, browser', 'Only when you send a bug report'],
        ['Your own Discord webhook', 'Alert text: title, system and link', 'When an alert fires, after you entered a webhook address'],
        ['GitHub, EVE image and static data servers', 'Requests for files such as banners and notices, patch notes, updates and ship pictures', 'On open and while you use the app']],
        ['A server that gets a request can see the internet address (IP) it came from. How long outside services keep their records has not been confirmed.', 'There is no outside visitor analytics and no ad tracking. Whether you saw or clicked a banner is not collected.']],
      kept: ['What is kept elsewhere', [
        ['Pilot reports', 'The reporting character\'s ID, the pilot, what was reported, the date, how it compares with public records, and a score for how far the reports can be trusted. Only the author of Cat\'s Eye can see them. They are not deleted automatically.'],
        ['Users per day', 'Only sums: how many used the app each day, by language, version, web or app and first visits, and the online numbers by hour. They do not show who it was, and only the author of Cat\'s Eye can see them. The network address is only counted for the daily limit and not stored. The sums are not deleted.'],
        ['Short links', 'The summary of the pilot, corporation or alliance, or the types, numbers and distance bands of a d-scan and the names on a local list, with the time it was made; deleted after 365 days. Names given to ships are not kept. When one contains a name from the local list, only that pilot and the ship type are kept. Who made it is not recorded. The network address is only counted for the daily limit and not stored. Anyone who has the link can see what it holds.'],
        ['Sync between devices', 'The encrypted settings, character IDs, number of devices and dates. The code that opens them is not sent to the store, so not even the author can read the settings. They are deleted 90 days after a membership is found to have ended, or when no device has used them for 365 days.'],
        ['Membership', 'Characters, corporations and alliances registered through an ISK donation are on a public list on GitHub: name, ID, tier, dates and the number of the wallet entry. Anyone can see it.'],
        ['Bug reports', 'They arrive in the mailbox {mail}.'],
        ['List of known pilots', 'The app contains a list of FCs, streamers and Alliance Tournament pilots, made from public killmails and from channels the pilots named themselves. It holds character IDs, no names. The corporation and alliance analysis uses files made from public killmails of the last 90 days, which contain the character IDs of pilots too.']]],
      stop: ['Switching off and deleting', [
        'Click the online counter at the top to stop counting this device.',
        '{sso.outAll} in the character menu erases the logins and the list of assets on this device and asks EVE to end the connection.',
        '{wipe} in the sync window deletes what the sync store has.',
        'The Discord webhook is deleted under {look.btn}, {privacy.title}.',
        'To have a pilot report or bug report deleted, or to be taken off the list of members or of known pilots, write to {mail}.',
        'Clearing this site\'s data in the browser removes everything saved in this browser.',
        'A chain that others already received in a shared room stays on their devices.']],
      checked: 'Checked against the app\'s code on {0}.' },
    lic: {
      lead: 'Cat\'s Eye is free of charge. Copyright belongs to Enso Mighty. This is a summary of the licence; the full text below applies.',
      may: ['Permitted use', ['Downloading the program and personal use', 'Reading the source code published on GitHub', 'Using the {kit} in streams and videos']],
      ask: ['Permission required', ['Modifying, copying or redistributing the program, its source code or its images', 'Selling it or using it in other projects', 'Contact: in-game mail to Enso Mighty']],
      know: ['Warranty and liability', ['The program is provided as is, without warranty. The author is not liable for damage arising from its use.', 'Shared rooms and the online counter use external relay servers and may be slow or unavailable.']],
      kit: 'streamer kit', full: 'Full licence text', eve: 'EVE Online copyright',
      data: ['Outside data', ['Map, names, prices, sovereignty, character and corporation data, pictures', 'Daily killmail archives', 'Gate camps, ganks, fights, pilot and corporation analysis', 'Thera and Turnur connections, used with permission', 'Hub price summaries', 'Wormhole statics', 'Sleeper sites', 'Pochven exit candidates', 'Pochven traits', 'Coalition map', 'Exchange rates', 'Rouble rate', 'List of PLEX, Omega and Skill Extractor sales, for comparison', 'Steam prices of PLEX and Omega']],
      parts: ['Fonts and software', ['Font', 'Desktop app', 'Conversion of the 3D ship models']] } },

    ru: { priv: {
      lead: 'У Cat\'s Eye нет своих аккаунтов. Карта, открытые цены и калькуляторы работают без входа. Здесь написано, что остаётся на вашем устройстве, что его покидает и что хранится отдельно.',
      here: ['Остаётся на устройстве', [
        'Настройки, закладки, сохранённые маршруты, рисунки и цепочка вормхолов хранятся на этом устройстве. {card.local}',
        'Текст вставленного д-скана и игровые логи, открытые в разборе боя, читаются только на этом устройстве.',
        'Имущество, кошелёк и контракты приходят с серверов EVE прямо на устройство. Последний список имущества стирается при выходе. Суммы по дням и журнал сделок и комиссий остаются и после выхода; записи старше трёх лет убираются. Ваши LP только показываются и не сохраняются.']],
      login: ['Вход EVE', [
        'Вход не обязателен. Пароль вводится на странице входа самой EVE и до Cat\'s Eye не доходит.',
        'Сначала вход подтверждает только то, какой это персонаж. Местоположение, корабль, навыки, имущество, кошелёк и прочее запрашиваются отдельно, когда вы включаете нужную функцию. Почта, контакты и права корпорации не запрашиваются.',
        'В браузере вход заканчивается с закрытием вкладки. Вход, сделанный в браузере до версии 5.0.0, остаётся до выхода. Приложение для ПК хранит вход зашифрованным средствами операционной системы.',
        'Права обычного входа используются только в EVE. Для сообщений о пилотах и закрытых комнат вход лишь подтверждает персонажа. {sso.syncLogin}']],
      send: ['Что покидает устройство', ['Куда', 'Что', 'Когда'], [
        ['Серверы EVE (ESI), zKillboard, EVE-Scout, Fuzzwork, EVE Ref', 'Запросы открытых данных: карта, цены, киллмейлы', 'При открытии и обновлении; если включено оповещение об открытии сервера, то и его статус в даунтайм'],
        ['Серверы EVE (ESI), zKillboard', 'Имена или ID пилотов, корпораций и альянсов, которых вы ищете, и тех, кто в списке локала', 'Когда вы вставляете локал, запускаете анализ или слежение'],
        ['Серверы EVE (вход, ESI)', 'Вход и запросы разрешённых вами данных персонажа', 'Только после входа'],
        ['Открытые серверы-посредники (EMQX, HiveMQ)', 'Временный номер для счётчика каждые 30 секунд, а каждые 3 минуты с ним язык страницы, версия и веб или приложение. О персонажах ничего.', 'Пока страница открыта. Отключается нажатием на счётчик вверху.'],
        ['Хранилище числа пользователей Cat\'s Eye (Cloudflare)', 'Дата в Корее, язык страницы, версия, веб или приложение, впервые ли на этой неделе, в этом месяце или вообще, и показанное в этот момент число на счётчике. Без ID и без сведений о персонажах.', 'Раз в день, если страница была на экране дольше 20 секунд. Если отключить счётчик вверху, это тоже не отправляется.'],
        ['Открытый сервер-посредник', 'Рисунки и указатели в общей комнате. Если включён обмен, также цепочка и имена, ID, местоположение и корабли ваших персонажей в игре. Отправляется в зашифрованном виде; участники комнаты это видят.', 'Только пока вы в общей комнате'],
        ['Хранилище сообщений Cat\'s Eye (Cloudflare)', 'Что и о ком вы сообщили, ID вашего персонажа и вход, по которому видно только, какой это персонаж', 'Только когда вы отправляете сообщение из анализа пилота'],
        ['Хранилище коротких ссылок Cat\'s Eye (Cloudflare)', 'Сводка с первой страницы анализа. Для д-скана и локала: типы, число и полосы расстояний кораблей и объектов, имена из списка локала. Данные входа не отправляются.', 'Только когда вы нажимаете «{opi.sh.short}» или «{share.go}» либо открываете такую ссылку'],
        ['Хранилище синхронизации Cat\'s Eye (Cloudflare)', 'Настройки, зашифрованные на вашем устройстве, ID связанных персонажей и разовый вход для синхронизации', 'Только когда участник включает «{sso.sync}»'],
        ['Web3Forms, оттуда письмом на {mail}', 'Текст и тип отчёта, имя и ID персонажа, версия, язык страницы, веб или приложение, браузер', 'Только когда вы отправляете отчёт об ошибке'],
        ['Ваш вебхук Discord', 'Текст оповещения: заголовок, система, ссылка', 'При оповещении, если вы указали адрес вебхука'],
        ['GitHub, серверы изображений и статических данных EVE', 'Запросы файлов: баннеры и объявления, список изменений, обновления, картинки кораблей', 'При открытии и во время работы']],
        ['Сервер, получивший запрос, видит интернет-адрес (IP), с которого он пришёл. Сколько сторонние сервисы хранят записи, не проверено.', 'Сторонней аналитики посещений и рекламного слежения нет. Видели ли вы баннер и нажимали ли на него, не собирается.']],
      kept: ['Что хранится отдельно', [
        ['Сообщения о пилотах', 'ID персонажа, который сообщил, пилот, содержание, дата, сверка с открытыми записями и оценка доверия к сообщениям. Видит их только автор Cat\'s Eye. Автоматически они не удаляются.'],
        ['Число пользователей по дням', 'Только суммы: сколько устройств пользовалось приложением в каждый день, по языку, версии, типу клиента и первым визитам, и показания счётчика по часам. Кто это был, по ним не узнать; видит их только автор Cat\'s Eye. Сетевой адрес учитывается только для дневного предела и не сохраняется. Суммы не удаляются.'],
        ['Короткие ссылки', 'Сводка о пилоте, корпорации или альянсе либо типы, число и полосы расстояний из д-скана и имена из списка локала, а также время создания; удаляется через 365 дней. Названия, данные кораблям, не сохраняются. Если в таком названии есть имя из списка локала, остаются только этот пилот и тип корабля. Кто создал ссылку, не записывается. Сетевой адрес учитывается только для дневного предела и не сохраняется. Содержимое увидит любой, у кого есть ссылка.'],
        ['Синхронизация устройств', 'Зашифрованные настройки, ID персонажей, число устройств и даты. Код, который их открывает, в хранилище не отправляется, поэтому прочитать настройки не может даже автор. Они удаляются через 90 дней после того, как обнаружено окончание членства, или если 365 дней ими не пользовалось ни одно устройство.'],
        ['Членство', 'Персонажи, корпорации и альянсы, добавленные за пожертвование ISK, стоят в открытом списке на GitHub: имя, ID, уровень, даты и номер записи кошелька. Его может увидеть любой.'],
        ['Отчёты об ошибках', 'Приходят в почтовый ящик {mail}.'],
        ['Список известных пилотов', 'В приложении есть список ФК, стримеров и участников Alliance Tournament. Он составлен по открытым киллмейлам и каналам, которые пилоты указали сами. В нём только ID персонажей, без имён. Анализ корпораций и альянсов использует файлы, составленные по открытым киллмейлам за последние 90 дней; в них тоже есть ID пилотов.']]],
      stop: ['Как отключить или удалить', [
        'Нажмите на счётчик вверху, чтобы это устройство не учитывалось.',
        '«{sso.outAll}» в меню персонажа стирает на этом устройстве данные входа и список имущества и просит EVE прекратить связь.',
        '«{wipe}» в окне синхронизации удаляет всё, что есть в её хранилище.',
        'Вебхук Discord удаляется в меню «{look.btn}», раздел «{privacy.title}».',
        'Чтобы удалить сообщение о пилоте или отчёт об ошибке либо убрать себя из списка участников или известных пилотов, напишите на {mail}.',
        'Если очистить в браузере данные этого сайта, исчезнет всё, что сохранено в этом браузере.',
        'Цепочка, которую другие уже получили в общей комнате, остаётся на их устройствах.']],
      checked: 'Сверено с кодом приложения {0}.' },
    lic: {
      lead: 'Cat\'s Eye распространяется бесплатно. Авторские права принадлежат Enso Mighty. Ниже краткое изложение лицензии; действует полный текст.',
      may: ['Разрешённое использование', ['Скачивание программы и личное использование', 'Просмотр исходного кода, опубликованного на GitHub', 'Использование {kit} на стримах и в видео']],
      ask: ['Требуется разрешение', ['Изменение, копирование и распространение программы, исходного кода и изображений', 'Продажа или использование в других проектах', 'Контакт: внутриигровая почта, Enso Mighty']],
      know: ['Гарантии и ответственность', ['Программа предоставляется как есть, без гарантий. Автор не отвечает за ущерб, возникший при её использовании.', 'Общие комнаты и счётчик пользователей работают через сторонние серверы-посредники и могут быть медленными или недоступными.']],
      kit: 'набор для стримеров', full: 'Полный текст лицензии', eve: 'Авторские права EVE Online',
      data: ['Внешние данные', ['Карта, названия, цены, суверенитет, данные персонажей и корпораций, изображения', 'Архивы киллмейлов по дням', 'Гейткемпы, ганки, бои, анализ пилотов и корпораций', 'Проходы Thera и Turnur, с разрешения', 'Сводка цен в хабах', 'Статики вормхолов', 'Сайты слиперов', 'Возможные выходы из Почвена', 'Особенности Почвена', 'Карта коалиций', 'Курсы валют', 'Курс рубля', 'Список скидок на PLEX, Омегу и Skill Extractor для сверки', 'Цены PLEX и Омеги в Steam']],
      parts: ['Шрифты и программы', ['Шрифт', 'Приложение для ПК', 'Преобразование 3D-моделей кораблей']] } },

    ja: { priv: {
      lead: 'Cat\'s Eye に独自のアカウントはありません。マップ、公開価格、計算ツールはログインなしで使えます。このページでは、端末に残るもの、外に送るもの、別の場所に保管するものを説明します。',
      here: ['端末にだけ残るもの', [
        '設定、ブックマーク、保存したルート、描いた図、ワームホールのチェーンはこの端末に保存します。 {card.local}',
        '貼り付けたDスキャンの原文と、戦闘ログ分析で開いたゲームログは、この端末の中だけで読み取ります。',
        '資産、ウォレット、契約は EVE のサーバーからこの端末に直接届きます。最後に受け取った資産の一覧はログアウトすると消えます。日ごとの合計と取引・手数料の帳簿はログアウト後も残り、3年を過ぎた記録は外れます。所持LPは表示するだけで保存しません。']],
      login: ['EVE ログイン', [
        'ログインは任意です。パスワードは EVE 公式のログインページで入力し、Cat\'s Eye には届きません。',
        '最初はどのキャラクターかだけを確認します。位置、艦船、スキル、資産、ウォレットなどの権限は、必要な機能をオンにするときに別に確認します。メール、連絡先、コープの権限は求めません。',
        'ウェブではタブを閉じるとログインが終わります。5.0.0 より前のウェブのログインは、ログアウトするまで残ります。デスクトップアプリは OS の保護機能で暗号化して保管します。',
        '通常のログイン権限は EVE でのみ使います。パイロットの報告とロックルームにはキャラクターだけを確認するログイン情報を送ります。 {sso.syncLogin}']],
      send: ['外に送るもの', ['送り先', '内容', 'いつ'], [
        ['EVE のサーバー(ESI)、zKillboard、EVE-Scout、Fuzzwork、EVE Ref', 'マップ、価格、キルメールなど公開データの要求', '開いたときと更新したとき。サーバーオープンの通知をオンにした場合はDTの前後にサーバーの状態も'],
        ['EVE のサーバー(ESI)、zKillboard', '調べるパイロット・コープ・アライアンスの名前や ID、ローカルの一覧にある名前と ID', 'ローカルを貼り付けたとき、分析や追跡をするとき'],
        ['EVE のサーバー(ログイン、ESI)', 'ログインと、許可したキャラクター情報の要求', 'ログインしているときだけ'],
        ['公開中継サーバー(EMQX、HiveMQ)', '接続数を数える一時的な番号を30秒ごとに、3分ごとに表示言語、バージョン、ウェブかアプリかも一緒に送ります。キャラクターの情報は含みません。', '開いている間。上の接続数を押すとオフにできます。'],
        ['Cat\'s Eye の利用者数の保管先(Cloudflare)', '韓国時間の日付、表示言語、バージョン、ウェブかアプリか、今週・今月・全体で初めてかどうか、そのとき表示していた接続数。ID やキャラクターの情報は送りません。', '1日1回、画面に20秒より長く表示したとき。上の接続数をオフにすると、これも送りません。'],
        ['公開中継サーバー', '共有ルームの図とマウスの位置。共有をオンにすると、チェーンと、接続中のキャラクターの名前・ID・位置・艦船も送ります。暗号化して送り、ルームにいる人は見られます。', '共有ルームにいるときだけ'],
        ['Cat\'s Eye の報告の保管先(Cloudflare)', '報告の内容と対象のパイロット、自分のキャラクター ID、キャラクターだけを確認するログイン情報', 'パイロット分析から報告を送るときだけ'],
        ['Cat\'s Eye の短いリンクの保管先(Cloudflare)', '分析の最初のページの概要。Dスキャンとローカルの結果では、艦船と物体の種類・数・距離帯、ローカルの一覧の名前。ログイン情報は送りません。', '「{opi.sh.short}」か「{share.go}」を押したとき、またはそのリンクを開いたときだけ'],
        ['Cat\'s Eye の同期の保管先(Cloudflare)', '端末で暗号化した設定、まとめたキャラクターの ID、同期専用の一度限りのログイン情報', 'メンバーが「{sso.sync}」をオンにしたときだけ'],
        ['Web3Forms を通して {mail}', '報告の内容と種類、キャラクター名と ID、バージョン、表示言語、ウェブかアプリか、ブラウザ', '不具合報告を送るときだけ'],
        ['自分の Discord ウェブフック', '通知の文: タイトル、星系、リンク', 'ウェブフックのアドレスを入れたあと、通知が出るとき'],
        ['GitHub、EVE の画像・静的データのサーバー', 'バナーとお知らせ、パッチノート、更新、艦船の画像などのファイルの要求', '開いたときと使っている間']],
        ['要求を受けたサーバーには、接続元のインターネットアドレス(IP)が分かります。外部サービスが記録をどのくらい保管するかは確認できていません。', '外部のアクセス解析や広告の追跡は入れていません。バナーを見たか、押したかも集めていません。']],
      kept: ['別に保管するもの', [
        ['パイロットの報告', '報告したキャラクターの ID、対象のパイロット、内容、日付、公開記録と照らし合わせた結果、報告をどのくらい信頼するかの点数を保管します。見られるのは制作者だけです。自動で削除する期限はありません。'],
        ['日ごとの利用者数', '1日に何台で使われたかを、言語、バージョン、ウェブかアプリか、初めてかどうかで足した数と、時間帯ごとの接続数だけを保管します。誰が使ったかは分からず、見られるのは制作者だけです。接続元アドレスは1日の回数を数えるためだけに使い、保存しません。削除する期限はありません。'],
        ['短いリンク', 'パイロット、コープ、アライアンスの概要、またはDスキャンの艦船と物体の種類・数・距離帯とローカルの一覧の名前を、作成時刻と一緒に365日間保管し、その後削除します。艦船に付けた名前は残しません。その中にローカルの一覧の名前があるときは、そのパイロットと艦船の種類だけを残します。誰が作ったかは残しません。接続元アドレスは1日の回数を数えるためだけに使い、保存しません。リンクを知っている人は誰でも見られます。'],
        ['端末間の同期', '暗号化した設定、キャラクター ID、端末の数、日付を保管します。開くためのコードは保管先に送らないため、制作者も設定を開けません。メンバーシップの終了が確認されてから90日後、または365日間どの端末も使わなかったときに削除します。'],
        ['メンバーシップ', 'ISK の寄付で登録されたキャラクター、コープ、アライアンスの名前、ID、等級、期間、ウォレットの記録番号は、GitHub の公開リストに載ります。誰でも見られます。'],
        ['不具合報告', '{mail} のメールボックスに届きます。'],
        ['知られているパイロットの一覧', '公開キルメールと、本人が公表した配信チャンネルから作った、FC、配信者、アライアンストーナメント出場パイロットの一覧がアプリに入っています。名前はなく、キャラクター ID だけです。コープ・アライアンス分析のデータは直近90日間の公開キルメールから作り、そこにもパイロットのキャラクター ID が含まれます。']]],
      stop: ['オフにする・削除する', [
        '上の接続数を押すと、この端末を数えないようにできます。',
        'キャラクターメニューの「{sso.outAll}」を押すと、この端末のログイン情報と資産の一覧を消し、EVE にも接続を切るよう求めます。',
        '同期の保管先にあるものは、同期の画面の「{wipe}」で削除します。',
        'Discord ウェブフックは「{look.btn}」の「{privacy.title}」で削除します。',
        '送った報告や不具合報告の削除、メンバーの一覧や知られているパイロットの一覧から外すことを希望する場合は、{mail} までご依頼ください。',
        'ブラウザでこのサイトのデータを消すと、このブラウザに保存したものはすべてなくなります。',
        '共有ルームで他の人がすでに受け取ったチェーンは、その人の端末に残ります。']],
      checked: '{0} にアプリのコードで確認した内容です。' },
    lic: {
      lead: 'Cat\'s Eye は無料のプログラムで、著作権は Enso Mighty にあります。以下はライセンスの要約です。正確な条件は原文に従います。',
      may: ['利用できる範囲', ['プログラムのダウンロードと個人利用', 'GitHub で公開しているソースコードの閲覧', '配信や動画での{kit}の使用']],
      ask: ['許可が必要な場合', ['プログラム、ソースコード、画像の改変、複製、再配布', '販売、または他のプロジェクトでの使用', '連絡先: ゲーム内メール Enso Mighty']],
      know: ['保証と責任', ['プログラムは現状のまま提供され、保証はありません。使用によって生じた損害について、制作者は責任を負いません。', '共有ルームと接続数は外部の中継サーバーを利用するため、遅くなったり切断されたりすることがあります。']],
      kit: '配信者向けキット', full: 'ライセンス原文', eve: 'EVE Online の著作権',
      data: ['外部データ', ['マップ、名前、価格、領有権、キャラクターとコープの情報、画像', '日ごとのキルメール', 'ゲートキャンプ、ガンク、交戦、パイロット・コープ分析', 'テーラ・ターナーの接続(許可を得て使用)', 'ハブ価格の要約', 'ワームホールのスタティック', 'スリーパーサイト', 'ポックヴェンの出口候補', 'ポックヴェンの特性', '連合の地図', '為替レート', 'ルーブルのレート', 'PLEX、オメガ、スキルエクストラクターのセール一覧の照合', 'PLEXとオメガのSteam価格']],
      parts: ['フォントとソフトウェア', ['フォント', 'デスクトップアプリ', '3D艦船モデルの変換']] } },

    de: { priv: {
      lead: 'Cat\'s Eye hat keine eigenen Konten. Karte, öffentliche Preise und Rechner funktionieren ohne Anmeldung. Hier steht, was auf deinem Gerät bleibt, was es verlässt und was woanders liegt.',
      here: ['Bleibt auf deinem Gerät', [
        'Einstellungen, Lesezeichen, gespeicherte Routen, Zeichnungen und die Wurmlochkette liegen auf diesem Gerät. {card.local}',
        'Der Text eingefügter D-Scans und die Gamelogs, die du in der Kampflog-Analyse öffnest, werden nur auf diesem Gerät gelesen.',
        'Besitz, Wallet und Verträge kommen direkt von EVE auf dieses Gerät. Die letzte Besitzliste wird beim Abmelden gelöscht. Tagessummen und das Handels- und Gebührenbuch bleiben auch danach; Einträge, die älter als drei Jahre sind, fallen weg. Deine Loyalitätspunkte werden angezeigt, aber nicht gespeichert.']],
      login: ['EVE-Login', [
        'Der Login ist freiwillig. Dein Passwort gibst du auf der Login-Seite von EVE ein, Cat\'s Eye bekommt es nie.',
        'Zuerst bestätigt ein Login nur, welcher Charakter du bist. Standort, Schiff, Skills, Besitz, Wallet und Ähnliches werden einzeln abgefragt, wenn du eine Funktion einschaltest, die sie braucht. Mail, Kontakte und Corporation-Rechte werden nie abgefragt.',
        'Im Web endet ein Login, wenn du den Tab schließt. Ein Web-Login von vor 5.0.0 bleibt, bis du dich abmeldest. Die Desktop-App bewahrt Logins auf, verschlüsselt durch das Betriebssystem.',
        'Die Rechte der normalen Anmeldung gelten nur für EVE. Für Pilotenmeldungen und geschlossene Räume bestätigt die Anmeldung nur deinen Charakter. {sso.syncLogin}']],
      send: ['Was dein Gerät verlässt', ['Geht an', 'Was', 'Wann'], [
        ['EVE-Server (ESI), zKillboard, EVE-Scout, Fuzzwork, EVE Ref', 'Abfragen öffentlicher Daten wie Karte, Preise und Killmails', 'Beim Öffnen und Aktualisieren; mit eingeschalteter Server-Meldung auch der Serverstatus rund um die Downtime'],
        ['EVE-Server (ESI), zKillboard', 'Namen oder IDs der Piloten, Corporations und Allianzen, die du suchst, und derer in einer Local-Liste', 'Wenn du Local einfügst, eine Analyse startest oder jemanden verfolgst'],
        ['EVE-Server (Login, ESI)', 'Dein Login und Abfragen der Charakterdaten, die du erlaubt hast', 'Nur wenn du angemeldet bist'],
        ['Öffentliche Relays (EMQX, HiveMQ)', 'Eine vorübergehende Nummer für den Online-Zähler alle 30 Sekunden, alle 3 Minuten dazu Seitensprache, Version und Web oder App. Nichts über deine Charaktere.', 'Solange die Seite offen ist. Ein Klick auf den Zähler oben schaltet es ab.'],
        ['Speicher für Nutzerzahlen von Cat\'s Eye (Cloudflare)', 'Datum in Korea, Seitensprache, Version, Web oder App, ob es das erste Mal in dieser Woche, in diesem Monat oder überhaupt ist, und die gerade gezeigte Online-Zahl. Keine ID und nichts über deine Charaktere.', 'Einmal am Tag, wenn die Seite länger als 20 Sekunden auf dem Bildschirm war. Wer den Zähler oben abschaltet, schaltet auch das ab.'],
        ['Öffentliches Relay', 'Zeichnungen und Mauszeiger im geteilten Raum. Mit eingeschalteter Freigabe auch die Kette sowie Namen, IDs, Standorte und Schiffe deiner Charaktere, die online sind. Verschlüsselt gesendet; wer im Raum ist, kann es sehen.', 'Nur solange du in einem geteilten Raum bist'],
        ['Meldungsspeicher von Cat\'s Eye (Cloudflare)', 'Was du über wen meldest, deine Charakter-ID und ein Login, der nur zeigt, welcher Charakter du bist', 'Nur wenn du aus der Pilotenanalyse eine Meldung sendest'],
        ['Speicher für kurze Links von Cat\'s Eye (Cloudflare)', 'Die Kurzfassung von der ersten Seite einer Analyse. Bei D-Scan und Lokal: Typen, Zahlen und Entfernungsbereiche der Schiffe und Objekte sowie die Namen der Lokal-Liste. Ein Login wird nicht gesendet.', 'Nur wenn du „{opi.sh.short}“ oder „{share.go}“ klickst oder einen solchen Link öffnest'],
        ['Abgleichspeicher von Cat\'s Eye (Cloudflare)', 'Deine Einstellungen, auf deinem Gerät verschlüsselt, die IDs der verbundenen Charaktere und eine einmalige Anmeldung zum Abgleich', 'Nur wenn ein Mitglied „{sso.sync}“ einschaltet'],
        ['Web3Forms, von dort per Mail an {mail}', 'Deine Meldung und ihre Art, Charaktername und ID, Version, Seitensprache, Web oder App, Browser', 'Nur wenn du einen Fehler meldest'],
        ['Dein eigener Discord-Webhook', 'Text der Benachrichtigung: Titel, System, Link', 'Bei einer Benachrichtigung, nachdem du eine Webhook-Adresse eingetragen hast'],
        ['GitHub, Bild- und Datenserver von EVE', 'Abfragen von Dateien wie Banner und Hinweise, Patchnotes, Updates, Schiffsbilder', 'Beim Öffnen und während der Nutzung']],
        ['Ein Server, der eine Abfrage bekommt, sieht die Internetadresse (IP), von der sie kommt. Wie lange fremde Dienste ihre Aufzeichnungen behalten, ist nicht geklärt.', 'Es gibt keine fremde Besucheranalyse und kein Werbetracking. Ob du ein Banner gesehen oder angeklickt hast, wird nicht erfasst.']],
      kept: ['Was woanders liegt', [
        ['Pilotenmeldungen', 'Die ID des meldenden Charakters, der Pilot, der Inhalt, das Datum, der Vergleich mit öffentlichen Aufzeichnungen und eine Bewertung, wie weit den Meldungen zu trauen ist. Nur der Autor von Cat\'s Eye kann sie sehen. Automatisch gelöscht werden sie nicht.'],
        ['Nutzer pro Tag', 'Nur Summen: wie viele die App an jedem Tag genutzt haben, nach Sprache, Version, Web oder App und ersten Besuchen, dazu die Online-Zahlen nach Stunden. Wer es war, zeigen sie nicht, und nur der Autor von Cat\'s Eye kann sie sehen. Die Netzwerkadresse zählt nur für die Tagesgrenze und wird nicht gespeichert. Die Summen werden nicht gelöscht.'],
        ['Kurze Links', 'Die Kurzfassung zum Piloten, zur Corporation oder Allianz oder die Typen, Zahlen und Entfernungsbereiche eines D-Scans und die Namen einer Lokal-Liste, dazu die Zeit der Erstellung, gelöscht nach 365 Tagen. Eigennamen von Schiffen werden nicht gespeichert. Enthält einer einen Namen aus der Lokal-Liste, bleiben nur dieser Pilot und der Schiffstyp. Wer den Link erstellt hat, wird nicht festgehalten. Die Netzwerkadresse zählt nur für die Tagesgrenze und wird nicht gespeichert. Jeder mit dem Link kann den Inhalt sehen.'],
        ['Abgleich zwischen Geräten', 'Die verschlüsselten Einstellungen, Charakter-IDs, die Zahl der Geräte und Daten. Der Code zum Öffnen geht nicht an den Speicher, deshalb kann auch der Autor die Einstellungen nicht lesen. Gelöscht wird 90 Tage, nachdem das Ende einer Mitgliedschaft festgestellt wurde, oder wenn 365 Tage lang kein Gerät sie genutzt hat.'],
        ['Mitgliedschaft', 'Charaktere, Corporations und Allianzen, die durch eine ISK-Spende eingetragen sind, stehen in einer öffentlichen Liste auf GitHub: Name, ID, Stufe, Zeitraum und die Nummer des Wallet-Eintrags. Jeder kann sie sehen.'],
        ['Fehlermeldungen', 'Sie kommen im Postfach {mail} an.'],
        ['Liste bekannter Piloten', 'Die App enthält eine Liste von FCs, Streamern und Piloten des Alliance Tournament. Sie stammt aus öffentlichen Killmails und aus Kanälen, die die Piloten selbst genannt haben. Sie enthält nur Charakter-IDs, keine Namen. Die Corporation- und Allianzanalyse nutzt Dateien aus öffentlichen Killmails der letzten 90 Tage, auch darin stehen Charakter-IDs von Piloten.']]],
      stop: ['Abschalten und löschen', [
        'Ein Klick auf den Online-Zähler oben, und dieses Gerät wird nicht mehr gezählt.',
        '„{sso.outAll}“ im Charaktermenü löscht die Logins und die Besitzliste auf diesem Gerät und bittet EVE, die Verbindung zu beenden.',
        '„{wipe}“ im Fenster des Abgleichs löscht, was dort gespeichert ist.',
        'Den Discord-Webhook löschst du unter „{look.btn}“, „{privacy.title}“.',
        'Soll eine Piloten- oder Fehlermeldung gelöscht werden oder willst du von der Liste der Mitglieder oder der bekannten Piloten genommen werden, schreib an {mail}.',
        'Wenn du im Browser die Daten dieser Website löschst, ist alles weg, was in diesem Browser gespeichert ist.',
        'Eine Kette, die andere in einem geteilten Raum schon bekommen haben, bleibt auf ihren Geräten.']],
      checked: 'Geprüft am Code der App, Stand {0}.' },
    lic: {
      lead: 'Cat\'s Eye ist kostenlos. Das Urheberrecht liegt bei Enso Mighty. Dies ist eine Zusammenfassung der Lizenz; es gilt der vollständige Text unten.',
      may: ['Erlaubte Nutzung', ['Herunterladen des Programms und private Nutzung', 'Einsehen des auf GitHub veröffentlichten Quellcodes', 'Verwendung des {kit} in Streams und Videos']],
      ask: ['Genehmigung erforderlich', ['Ändern, Kopieren oder Weiterverbreiten von Programm, Quellcode oder Bildern', 'Verkauf oder Verwendung in anderen Projekten', 'Kontakt: Mail im Spiel an Enso Mighty']],
      know: ['Gewährleistung und Haftung', ['Das Programm wird ohne Gewährleistung bereitgestellt, so wie es ist. Der Autor haftet nicht für Schäden aus der Nutzung.', 'Geteilte Räume und der Online-Zähler nutzen externe Relay-Server und können langsam oder nicht erreichbar sein.']],
      kit: 'Streamer-Kit', full: 'Lizenz im Wortlaut', eve: 'Urheberrecht an EVE Online',
      data: ['Fremde Daten', ['Karte, Namen, Preise, Souveränität, Daten zu Charakteren und Corporations, Bilder', 'Killmail-Archive nach Tagen', 'Gatecamps, Ganks, Kämpfe, Analyse von Piloten und Corporations', 'Verbindungen über Thera und Turnur, mit Erlaubnis', 'Preisübersicht der Handelszentren', 'Statics der Wurmlöcher', 'Sleeper-Seiten', 'Mögliche Ausgänge aus Pochven', 'Eigenschaften von Pochven', 'Karte der Koalitionen', 'Wechselkurse', 'Rubelkurs', 'Liste der Angebote für PLEX, Omega und Skill Extractors zum Abgleich', 'Steam-Preise von PLEX und Omega']],
      parts: ['Schriften und Software', ['Schrift', 'Desktop-App', 'Umwandlung der 3D-Schiffsmodelle']] } },

    es: { priv: {
      lead: 'Cat\'s Eye no tiene cuentas propias. El mapa, los precios públicos y las calculadoras funcionan sin iniciar sesión. Aquí se explica qué se queda en tu dispositivo, qué sale de él y qué se guarda en otro sitio.',
      here: ['Se queda en tu dispositivo', [
        'Los ajustes, marcadores, rutas guardadas, dibujos y la cadena de agujeros de gusano se guardan en este dispositivo. {card.local}',
        'El texto de los d-scans que pegas y los registros del juego que abres en el análisis de combate se leen solo en este dispositivo.',
        'Los activos, la cartera y los contratos llegan directamente de EVE a este dispositivo. La última lista de activos se borra al cerrar sesión. Los totales diarios y el libro de operaciones y comisiones se quedan después; lo que tiene más de tres años se descarta. Tus PL solo se muestran, no se guardan.']],
      login: ['Sesión de EVE', [
        'Iniciar sesión es opcional. La contraseña se escribe en la página oficial de EVE y nunca llega a Cat\'s Eye.',
        'Al principio solo se confirma qué personaje eres. La ubicación, la nave, las habilidades, los activos, la cartera y demás se piden aparte, cuando activas una función que los necesita. Nunca se pide acceso al correo, los contactos ni la corporación.',
        'En la web, la sesión termina al cerrar la pestaña. Una sesión web anterior a la 5.0.0 sigue hasta que la cierres. La aplicación de escritorio guarda las sesiones cifradas por el sistema operativo.',
        'Los permisos del acceso habitual solo se usan en EVE. Para los informes de pilotos y las salas cerradas, el acceso solo identifica a tu personaje. {sso.syncLogin}']],
      send: ['Qué sale de tu dispositivo', ['Adónde va', 'Qué', 'Cuándo'], [
        ['Servidores de EVE (ESI), zKillboard, EVE-Scout, Fuzzwork, EVE Ref', 'Peticiones de datos públicos como mapa, precios y killmails', 'Al abrir y al actualizar; con el aviso del servidor activado, también su estado en torno al downtime'],
        ['Servidores de EVE (ESI), zKillboard', 'Nombres o ID de los pilotos, corporaciones y alianzas que buscas, y de los que están en una lista de local', 'Al pegar una lista de local, analizar o seguir a alguien'],
        ['Servidores de EVE (sesión, ESI)', 'Tu inicio de sesión y las peticiones de los datos del personaje que has permitido', 'Solo con la sesión iniciada'],
        ['Servidores de retransmisión públicos (EMQX, HiveMQ)', 'Un número temporal para el contador cada 30 segundos y, cada 3 minutos, con él el idioma de la página, la versión y si es web o aplicación. Nada sobre tus personajes.', 'Mientras la página está abierta. Se desactiva pulsando el contador de arriba.'],
        ['Almacén del número de usuarios de Cat\'s Eye (Cloudflare)', 'Fecha en Corea, idioma de la página, versión, web o aplicación, si es la primera vez en la semana, en el mes o en total, y el número de conectados que se ve en ese momento. Sin ID y sin nada sobre tus personajes.', 'Una vez al día, cuando la página ha estado en pantalla más de 20 segundos. Al desactivar el contador de arriba, esto tampoco se envía.'],
        ['Servidor de retransmisión público', 'Dibujos y punteros en una sala compartida. Si activas compartir, también la cadena y los nombres, ID, ubicaciones y naves de tus personajes conectados. Se envía cifrado; quienes están en la sala pueden verlo.', 'Solo mientras estás en una sala compartida'],
        ['Almacén de informes de Cat\'s Eye (Cloudflare)', 'Qué informas y sobre quién, el ID de tu personaje y una sesión que solo muestra qué personaje eres', 'Solo cuando envías un informe desde el análisis de piloto'],
        ['Almacén de enlaces cortos de Cat\'s Eye (Cloudflare)', 'El resumen de la primera página de un análisis. En d-scan y local: los tipos, cantidades y tramos de distancia de naves y objetos, y los nombres de la lista de local. No se envía ningún inicio de sesión.', 'Solo cuando pulsas «{opi.sh.short}» o «{share.go}», o abres uno de esos enlaces'],
        ['Almacén de sincronización de Cat\'s Eye (Cloudflare)', 'Tus ajustes, cifrados en tu dispositivo, los ID de los personajes unidos y un acceso de un solo uso para sincronizar', 'Solo cuando un miembro activa «{sso.sync}»'],
        ['Web3Forms, que lo envía a {mail}', 'Tu informe y su tipo, nombre e ID del personaje, versión, idioma de la página, web o aplicación, navegador', 'Solo cuando envías un informe de error'],
        ['Tu propio webhook de Discord', 'Texto del aviso: título, sistema y enlace', 'Cuando salta un aviso, después de poner la dirección del webhook'],
        ['GitHub, servidores de imágenes y datos estáticos de EVE', 'Peticiones de archivos como banners y avisos, notas de parche, actualizaciones e imágenes de naves', 'Al abrir y mientras se usa']],
        ['El servidor que recibe una petición puede ver la dirección de internet (IP) de la que viene. No se ha podido confirmar cuánto tiempo guardan sus registros los servicios externos.', 'No hay analítica de visitas externa ni seguimiento publicitario. Tampoco se recoge si has visto o pulsado un banner.']],
      kept: ['Qué se guarda en otro sitio', [
        ['Informes de pilotos', 'El ID del personaje que informa, el piloto, el contenido, la fecha, la comparación con registros públicos y una puntuación de hasta qué punto se puede confiar en los informes. Solo puede verlos el autor de Cat\'s Eye. No se borran automáticamente.'],
        ['Usuarios por día', 'Solo sumas: cuántos usaron la aplicación cada día, por idioma, versión, web o aplicación y primeras visitas, y los conectados por hora. No muestran quién fue y solo puede verlas el autor de Cat\'s Eye. La dirección de red solo se cuenta para el límite diario y no se guarda. Las sumas no se borran.'],
        ['Enlaces cortos', 'El resumen del piloto, la corporación o la alianza, o los tipos, cantidades y tramos de distancia de un d-scan y los nombres de una lista de local, con la hora en que se creó; se borra a los 365 días. Los nombres puestos a las naves no se guardan. Si uno contiene un nombre de la lista de local, solo quedan ese piloto y el tipo de nave. No se registra quién creó el enlace. La dirección de red solo se cuenta para el límite diario y no se guarda. Cualquiera que tenga el enlace puede ver su contenido.'],
        ['Sincronización entre dispositivos', 'Los ajustes cifrados, los ID de personajes, el número de dispositivos y las fechas. El código que los abre no se envía al almacén, así que ni el autor puede leer los ajustes. Se borran 90 días después de comprobarse que la membresía ha terminado, o si ningún dispositivo los usa en 365 días.'],
        ['Membresía', 'Los personajes, corporaciones y alianzas registrados por una donación de ISK aparecen en una lista pública en GitHub: nombre, ID, nivel, fechas y número del apunte de la cartera. Cualquiera puede verla.'],
        ['Informes de error', 'Llegan al buzón {mail}.'],
        ['Lista de pilotos conocidos', 'La aplicación incluye una lista de FC, streamers y pilotos del Alliance Tournament, hecha con killmails públicos y con canales que los propios pilotos han indicado. Solo contiene ID de personajes, sin nombres. El análisis de corporaciones y alianzas usa archivos hechos con killmails públicos de los últimos 90 días, que también contienen ID de pilotos.']]],
      stop: ['Desactivar y borrar', [
        'Pulsa el contador de arriba para que este dispositivo no se cuente.',
        '«{sso.outAll}», en el menú del personaje, borra de este dispositivo las sesiones y la lista de activos, y pide a EVE que corte la conexión.',
        '«{wipe}», en la ventana de sincronización, borra lo que hay en su almacén.',
        'El webhook de Discord se borra en «{look.btn}», «{privacy.title}».',
        'Para que se borre un informe de piloto o de error, o para salir de la lista de miembros o de pilotos conocidos, escribe a {mail}.',
        'Si borras los datos de este sitio en el navegador, desaparece todo lo guardado en ese navegador.',
        'La cadena que otros ya han recibido en una sala compartida se queda en sus dispositivos.']],
      checked: 'Comprobado con el código de la aplicación el {0}.' },
    lic: {
      lead: 'Cat\'s Eye es gratuito. Los derechos de autor pertenecen a Enso Mighty. Esto es un resumen de la licencia; se aplica el texto completo de abajo.',
      may: ['Uso permitido', ['Descarga del programa y uso personal', 'Consulta del código fuente publicado en GitHub', 'Uso del {kit} en directos y vídeos']],
      ask: ['Requiere permiso', ['Modificar, copiar o redistribuir el programa, su código fuente o sus imágenes', 'Venderlo o usarlo en otros proyectos', 'Contacto: correo dentro del juego a Enso Mighty']],
      know: ['Garantía y responsabilidad', ['El programa se ofrece tal cual, sin garantía. El autor no responde de los daños derivados de su uso.', 'Las salas compartidas y el contador de usuarios usan servidores de retransmisión externos y pueden ir lentos o no estar disponibles.']],
      kit: 'kit para streamers', full: 'Texto completo de la licencia', eve: 'Derechos de autor de EVE Online',
      data: ['Datos externos', ['Mapa, nombres, precios, soberanía, datos de personajes y corporaciones, imágenes', 'Archivos diarios de killmails', 'Gatecamps, ganks, combates, análisis de pilotos y corporaciones', 'Conexiones de Thera y Turnur, con permiso', 'Resumen de precios de los centros comerciales', 'Estáticos de los agujeros de gusano', 'Sitios de durmientes', 'Posibles salidas de Pochven', 'Rasgos de Pochven', 'Mapa de coaliciones', 'Tipos de cambio', 'Cambio del rublo', 'Lista de ofertas de PLEX, Omega y extractores, para cotejar', 'Precios de PLEX y Omega en Steam']],
      parts: ['Fuentes y programas', ['Fuente', 'Aplicación de escritorio', 'Conversión de los modelos 3D de naves']] } },

    fr: { priv: {
      lead: 'Cat\'s Eye n’a pas de comptes à lui. La carte, les prix publics et les calculateurs fonctionnent sans connexion. Cette page dit ce qui reste sur votre appareil, ce qui en sort et ce qui est conservé ailleurs.',
      here: ['Reste sur votre appareil', [
        'Les réglages, favoris, itinéraires enregistrés, dessins et la chaîne de trous de ver sont enregistrés sur cet appareil. {card.local}',
        'Le texte des d-scans collés et les journaux de jeu ouverts dans l’analyse de combat sont lus uniquement sur cet appareil.',
        'Les biens, le portefeuille et les contrats arrivent directement d’EVE sur cet appareil. La dernière liste de biens est effacée à la déconnexion. Les totaux quotidiens et le registre des transactions et des frais restent ensuite ; ce qui a plus de trois ans est retiré. Vos PL sont affichés, pas enregistrés.']],
      login: ['Connexion EVE', [
        'La connexion est facultative. Le mot de passe se saisit sur la page officielle d’EVE et n’arrive jamais à Cat\'s Eye.',
        'Au départ, elle confirme seulement quel personnage vous êtes. Position, vaisseau, compétences, biens, portefeuille et le reste sont demandés à part, quand vous activez une fonction qui en a besoin. L’accès aux mails, aux contacts et à la corporation n’est jamais demandé.',
        'Sur le web, la connexion prend fin quand vous fermez l’onglet. Une connexion web d’avant la 5.0.0 reste jusqu’à la déconnexion. L’application de bureau garde les connexions, chiffrées par le système d’exploitation.',
        'Les droits de la connexion habituelle ne sont utilisés qu’avec EVE. Pour les signalements de pilotes et les salons fermés, la connexion identifie seulement votre personnage. {sso.syncLogin}']],
      send: ['Ce qui sort de votre appareil', ['Destination', 'Quoi', 'Quand'], [
        ['Serveurs d’EVE (ESI), zKillboard, EVE-Scout, Fuzzwork, EVE Ref', 'Demandes de données publiques : carte, prix, killmails', 'À l’ouverture et à l’actualisation ; avec l’alerte du serveur activée, aussi son état autour du downtime'],
        ['Serveurs d’EVE (ESI), zKillboard', 'Noms ou ID des pilotes, corporations et alliances que vous cherchez, et de ceux d’une liste de local', 'Quand vous collez une liste de local, lancez une analyse ou un suivi'],
        ['Serveurs d’EVE (connexion, ESI)', 'Votre connexion et les demandes des données du personnage que vous avez autorisées', 'Seulement si vous êtes connecté'],
        ['Relais publics (EMQX, HiveMQ)', 'Un numéro temporaire pour le compteur toutes les 30 secondes et, toutes les 3 minutes, avec lui la langue de la page, la version et web ou application. Rien sur vos personnages.', 'Tant que la page est ouverte. Un clic sur le compteur en haut le désactive.'],
        ['Stockage du nombre d’utilisateurs de Cat\'s Eye (Cloudflare)', 'Date en Corée, langue de la page, version, web ou application, si c’est la première fois cette semaine, ce mois-ci ou depuis toujours, et le nombre de connectés affiché à ce moment. Aucun identifiant, rien sur vos personnages.', 'Une fois par jour, quand la page est restée à l’écran plus de 20 secondes. Désactiver le compteur en haut arrête aussi cet envoi.'],
        ['Relais public', 'Dessins et pointeurs dans un salon partagé. Si le partage est activé, aussi la chaîne et les noms, ID, positions et vaisseaux de vos personnages en ligne. Envoyé chiffré ; les personnes du salon peuvent le voir.', 'Seulement tant que vous êtes dans un salon partagé'],
        ['Stockage des signalements de Cat\'s Eye (Cloudflare)', 'Ce que vous signalez et sur qui, l’ID de votre personnage et une connexion qui montre seulement quel personnage vous êtes', 'Seulement quand vous envoyez un signalement depuis l’analyse de pilote'],
        ['Stockage des liens courts de Cat\'s Eye (Cloudflare)', 'Le résumé de la première page d’une analyse. Pour un d-scan ou un local : les types, nombres et tranches de distance des vaisseaux et objets, et les noms de la liste du local. Aucune connexion n’est envoyée.', 'Seulement quand vous appuyez sur « {opi.sh.short} » ou « {share.go} », ou ouvrez un tel lien'],
        ['Stockage de synchronisation de Cat\'s Eye (Cloudflare)', 'Vos réglages, chiffrés sur votre appareil, les ID des personnages liés et une connexion unique pour la synchronisation', 'Seulement quand un membre active « {sso.sync} »'],
        ['Web3Forms, qui transmet à {mail}', 'Votre rapport et son type, le nom et l’ID du personnage, la version, la langue de la page, web ou application, le navigateur', 'Seulement quand vous envoyez un rapport de bug'],
        ['Votre propre webhook Discord', 'Texte de l’alerte : titre, système, lien', 'Lors d’une alerte, une fois l’adresse du webhook saisie'],
        ['GitHub, serveurs d’images et de données statiques d’EVE', 'Demandes de fichiers : bannières et annonces, notes de version, mises à jour, images de vaisseaux', 'À l’ouverture et pendant l’utilisation']],
        ['Un serveur qui reçoit une demande voit l’adresse internet (IP) d’où elle vient. La durée de conservation des journaux par les services extérieurs n’a pas été vérifiée.', 'Il n’y a ni outil externe de mesure des visites ni pistage publicitaire. Avoir vu ou cliqué une bannière n’est pas enregistré.']],
      kept: ['Ce qui est conservé ailleurs', [
        ['Signalements de pilotes', 'L’ID du personnage qui signale, le pilote, le contenu, la date, la comparaison avec les données publiques et une note de confiance accordée aux signalements. Seul l’auteur de Cat\'s Eye peut les voir. Ils ne sont pas supprimés automatiquement.'],
        ['Utilisateurs par jour', 'Seulement des sommes : combien ont utilisé l’application chaque jour, par langue, version, web ou application et premières visites, et le nombre de connectés par heure. Elles ne montrent pas de qui il s’agit et seul l’auteur de Cat\'s Eye peut les voir. L’adresse réseau sert seulement à compter la limite du jour et n’est pas conservée. Les sommes ne sont pas supprimées.'],
        ['Liens courts', 'Le résumé du pilote, de la corporation ou de l’alliance, ou les types, nombres et tranches de distance d’un d-scan et les noms d’une liste du local, avec l’heure de création, supprimés au bout de 365 jours. Les noms donnés aux vaisseaux ne sont pas conservés. Si l’un d’eux contient un nom de la liste du local, seuls ce pilote et le type du vaisseau restent. L’auteur du lien n’est pas enregistré. L’adresse réseau sert seulement à compter la limite du jour et n’est pas conservée. Toute personne qui a le lien peut voir son contenu.'],
        ['Synchronisation entre appareils', 'Les réglages chiffrés, les ID des personnages, le nombre d’appareils et des dates. Le code qui les ouvre n’est pas envoyé au stockage, donc même l’auteur ne peut pas lire les réglages. Ils sont supprimés 90 jours après le constat de la fin de l’adhésion, ou si aucun appareil ne s’en est servi pendant 365 jours.'],
        ['Adhésion', 'Les personnages, corporations et alliances inscrits grâce à un don d’ISK figurent sur une liste publique sur GitHub : nom, ID, niveau, dates et numéro de l’écriture du portefeuille. Tout le monde peut la voir.'],
        ['Rapports de bug', 'Ils arrivent dans la boîte {mail}.'],
        ['Liste de pilotes connus', 'L’application contient une liste de FC, de streamers et de pilotes de l’Alliance Tournament, établie à partir de killmails publics et de chaînes indiquées par les pilotes eux-mêmes. Elle ne contient que des ID de personnages, sans noms. L’analyse des corporations et alliances utilise des fichiers tirés des killmails publics des 90 derniers jours, qui contiennent aussi des ID de pilotes.']]],
      stop: ['Désactiver et supprimer', [
        'Cliquez sur le compteur en haut pour que cet appareil ne soit plus compté.',
        '« {sso.outAll} », dans le menu du personnage, efface de cet appareil les connexions et la liste des biens, et demande à EVE de couper le lien.',
        '« {wipe} », dans la fenêtre de synchronisation, supprime ce qui se trouve dans son stockage.',
        'Le webhook Discord se supprime sous « {look.btn} », « {privacy.title} ».',
        'Pour faire supprimer un signalement ou un rapport de bug, ou pour être retiré de la liste des membres ou des pilotes connus, écrivez à {mail}.',
        'Effacer les données de ce site dans le navigateur supprime tout ce qui est enregistré dans ce navigateur.',
        'Une chaîne que d’autres ont déjà reçue dans un salon partagé reste sur leurs appareils.']],
      checked: 'Vérifié dans le code de l’application le {0}.' },
    lic: {
      lead: 'Cat\'s Eye est gratuit. Les droits d’auteur appartiennent à Enso Mighty. Ceci est un résumé de la licence ; le texte complet ci-dessous fait foi.',
      may: ['Utilisation autorisée', ['Téléchargement du programme et usage personnel', 'Consultation du code source publié sur GitHub', 'Utilisation du {kit} dans les streams et vidéos']],
      ask: ['Autorisation requise', ['Modifier, copier ou redistribuer le programme, son code source ou ses images', 'Le vendre ou l’utiliser dans d’autres projets', 'Contact : mail en jeu à Enso Mighty']],
      know: ['Garantie et responsabilité', ['Le programme est fourni tel quel, sans garantie. L’auteur n’est pas responsable des dommages résultant de son utilisation.', 'Les salons partagés et le compteur de connectés passent par des serveurs relais externes et peuvent être lents ou indisponibles.']],
      kit: 'kit pour streamers', full: 'Texte complet de la licence', eve: 'Droits d’auteur d’EVE Online',
      data: ['Données extérieures', ['Carte, noms, prix, souveraineté, données des personnages et corporations, images', 'Archives quotidiennes de killmails', 'Gatecamps, ganks, combats, analyse de pilotes et de corporations', 'Connexions de Thera et Turnur, avec autorisation', 'Résumé des prix des hubs', 'Statiques des trous de ver', 'Sites de Dormeurs', 'Sorties possibles de Pochven', 'Caractéristiques de Pochven', 'Carte des coalitions', 'Taux de change', 'Cours du rouble', 'Liste des promos sur les PLEX, l’Oméga et les extracteurs, pour comparaison', 'Prix de PLEX et Oméga sur Steam']],
      parts: ['Polices et logiciels', ['Police', 'Application de bureau', 'Conversion des modèles 3D de vaisseaux']] } }
  };
  // the button of the sync window as app/syncwin.js writes it (its texts are read with that window)
  var WIPE = { ko: '저장소에서 모두 지우기', en: 'Delete everything in the store', ru: 'Удалить всё из хранилища', ja: '保管先からすべて削除', de: 'Alles im Speicher löschen', es: 'Borrar todo lo guardado', fr: 'Tout effacer du stockage' };

  var api = null, P = {};
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lang() { var l = api.lang(); return X[l] ? l : 'en'; }
  function out(href, text) { return '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(text) + '</a>'; }
  function rich(s) {
    return esc(s).replace(/\{([\w.]+)\}/g, function (m, k) {
      if (k === 'mail') return '<a href="mailto:' + MAIL + '">' + MAIL + '</a>';
      if (k === 'kit') return out(REPO + 'assets/brand/streamer-kit/README.md', X[lang()].lic.kit);
      if (k === '0') return CHECKED;
      if (k === 'card.local') return esc(api.t(k, api.t('sso.sync'), api.t('card.open')));
      return '<b>' + esc(k === 'wipe' ? WIPE[lang()] : api.t(k)) + '</b>';
    });
  }
  function sec(title, body) { return '<section class="lg-sec"><h3>' + esc(title) + '</h3>' + body + '</section>'; }
  function list(l) { return '<ul>' + l.map(function (x) { return '<li>' + rich(x) + '</li>'; }).join('') + '</ul>'; }
  function pairs(l) { return '<dl>' + l.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>'; }
  function table(cols, rows) {
    return '<table class="lg-tbl"><thead><tr>' + cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
      return '<tr>' + r.map(function (c, i) { return i ? '<td data-h="' + esc(cols[i]) + '">' + rich(c) + '</td>' : '<th scope="row">' + rich(c) + '</th>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }
  function priv(x) {
    var cards = ['card.scan', 'util.ap', 'nav.measure', 'card.chain', 'rp.title', 'lpr.tab'].map(function (k) { return esc(api.t(k)); });
    return sec(x.here[0], list(x.here[1])) + sec(x.login[0], list(x.login[1])) + sec(x.send[0], table(x.send[1], x.send[2]) + '<p>' + esc(api.t('card.open')) + ' (' + cards.join(', ') + ') · ' + esc(api.t('card.notice')) + '</p>' + x.send[3].map(function (s) { return '<p>' + rich(s) + '</p>'; }).join('')) +
      sec(x.kept[0], pairs(x.kept[1].map(function (r) { return [esc(r[0]), rich(r[1])]; }))) + sec(x.stop[0], list(x.stop[1])) + '<p class="note">' + rich(x.checked) + '</p>';
  }
  function lic(x) {
    return [x.may, x.ask, x.know].map(function (s) { return sec(s[0], list(s[1])); }).join('') +
      sec(x.full, '<pre class="lg-text" lang="en" tabindex="0">' + esc(LICENSE) + '</pre>') + sec(x.eve, '<p lang="en">' + esc(EVE) + '</p><p>' + esc(api.t('fan')) + '</p>') +
      sec(x.data[0], pairs(DATA.map(function (n, i) { return [esc(n), esc(x.data[1][i])]; }))) +
      sec(x.parts[0], pairs(PARTS.map(function (p) { return [p[2] ? out(p[2], p[0]) : esc(p[0]), esc(x.parts[1][p[3]] + ' · ' + p[1])]; })));
  }
  function draw(k) {
    var x = X[lang()][k];
    P[k].innerHTML = '<div class="card util-own lg"><h2 class="util-h">' + esc(api.t('util.' + k)) + '</h2><p class="lg-lead">' + rich(x.lead) + '</p>' + (k === 'priv' ? priv(x) : lic(x)) + '</div>';
    P[k].wcLang = lang();
  }
  function init(k, a, el) { api = a; P[k] = el; draw(k); }
  function show(k) { if (P[k] && P[k].wcLang !== lang()) draw(k); }
  function setLang() { Object.keys(P).forEach(show); }

  var pub = { init: init, show: show, setLang: setLang, TEXT: X, WIPE: WIPE, LICENSE: LICENSE, EVE: EVE, DATA: DATA, PARTS: PARTS, MAIL: MAIL };
  if (typeof module !== 'undefined' && module.exports) module.exports = pub;
  root.WCLegal = pub;
}(typeof window !== 'undefined' ? window : globalThis));
