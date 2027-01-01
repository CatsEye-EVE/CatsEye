/* About page (about.html): the page holds the English text; this file swaps in another language and the matching
   screenshots. Language: ?lang=xx, then the one saved by the map or guide, then the browser's. Feature names are
   the guide's and README's own words. The pictures are taken by tools/shots. */
(function () {
  'use strict';
  try { localStorage.setItem('wcmap:welcome', '1'); } catch (e) { /* optional */ }
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
  var NAMES = { ko: '한국어', en: 'English', ru: 'Русский', ja: '日本語', de: 'Deutsch', es: 'Español', fr: 'Français' };
  var FEAT = ['route', 'camps', 'live', 'jump', 'market', 'haul', 'ap', 'trip', 'agents', 'draw', 'chain', 'intel', 'opi', 'pvp', 'assets', 'whref', 'gank', 'dscan', 'system', 'act', 'pi', 're', 'lp'];
  // g: the groups of the features; f and d: the name of each feature and a line about it, in the order of FEAT
  var T = {
    en: {
      startH: 'Try it right away', startRoute: 'Compare routes from Jita to Amarr', startRisk: 'Check for gate camps before hauling', startJump: 'Find a capital jump within range', startLocal: 'See who is in local', startWho: 'Size up a pilot before a fight', startPi: 'Work out what your planets earn a day',
      title: "About Cat's Eye: free EVE Online map for web and desktop", lang: 'Language', open: 'Open the map', guide: 'Guide',
      sub: 'One map. Every route. Your entire New Eden.',
      intro: "Cat's Eye is a free map and toolbox for EVE Online. In the Map tab, plot a route and the gate camps and roaming gangs on it show up with it, along with the way through Thera or Turnur when that is shorter. Capital jumps prefer systems where you can dock. The Market tab puts the five trade hubs side by side. The Industry tab works out planets, reprocessing and compressed ore. The Tools tab reads a d-scan or a local list, sizes up the pilots and corporations you meet, and works out LP and hauling trips.",
      dl: 'Download the desktop app', featH: 'What it does', more: 'Read in the guide',
      g: ['Map and routes', 'Intel and fights', 'Market and assets', 'Industry and hauling', 'Wormholes'],
      f: ['Planning a gate route', 'Gate camps and ganks', 'Live kills and fights', 'Capital jump routes', 'Reading the market', 'Profit per jump', 'Item appraisal', 'Hauling calculator', 'Finding agents', 'Drawing and shared rooms', 'Mapping a wormhole chain', 'D-scan and local intel', 'Pilot, corp and alliance analysis', 'Combat log analysis', 'Your assets and wallet', 'Wormhole reference and sleeper sites', 'Gank risk calculator', 'The D-scan page', 'The system card', 'Sector activity board', 'PI profit', 'Reprocessing and compressed ore', 'LP calculator'],
      d: [
        'Shortest and safer routes side by side, with up to 20 stops in the best order.',
        'Camped gates and highsec ganks, on the map and on your route.',
        'Every kill of the last hour, the fights going on, and where the gangs went.',
        'The range for your class and skills, with stops where you can dock.',
        'Five hubs, order books and margins after fees on one page.',
        'What a trip between two hubs earns, per jump, for your ship.',
        'Paste a list and see what it is worth in all five hubs.',
        'Three routes for your fit and cargo: danger, trips and profit per jump.',
        'By level, faction and division, nearest first.',
        'Sketch a plan on the map and share it with your fleet in an encrypted room.',
        'Recorded from your own jumps, with signatures, mass and time left.',
        'Paste a d-scan or a local list and get the ships, corporations and alliances.',
        'Danger, active hours, usual ships and doctrines, from public killmails.',
        'Damage, DPS, hit rate and tackle, read from your own game log.',
        'Net worth, where everything is, orders and transactions of all your characters.',
        'Effects, statics and mass, and the waves of every C1–C6 sleeper site.',
        'Whether your fit and cargo are worth ganking, and in which ships.',
        'A lighter page for d-scans and local lists. The result can be sent as a link.',
        'Owner, recent kills, stations and the way to the hubs, one click on a system.',
        'Kills in highsec, lowsec, nullsec, wormholes and Pochven against the past year.',
        'What each product earns a day, or only what the planets of your systems can make.',
        'Sell it or reprocess it, item by item, and the cheapest ore for the minerals you need.',
        'Whose missions pay best in LP, and what to exchange them for.'
      ],
      getH: 'Web, desktop and phone', web: 'Web', webP: 'Nothing to install. Killmail numbers are rebuilt about every hour, and after one visit the page also opens without a connection.',
      desk: 'Desktop app', deskP: 'Windows 10/11, macOS 13+ and Linux x64. Reads 90 days of killmails on your PC, opens offline and updates itself, usually a few MB at a time.',
      phone: 'Phone', phoneP: 'The same address on your phone. The search stays at the top, and Compact UI in Settings folds the rest away for a bigger map.',
      ownH: 'Login and support', login: 'Logging in is optional', loginP: "The map, routes, public prices and calculators work without it. Your assets, transactions and the pilot analysis use EVE's own login page, and you approve each permission. Settings and records stay on your device.", priv: 'Privacy', lic: 'Licence',
      isk: 'ISK donors', iskP: "Cat's Eye is free. If you send ISK in the game, the daily limit on pilot and corporation analysis goes away, and you see more: further doctrines, likely FCs, the changes of the last 30 days. Settings can also be kept the same on all your devices, and Cat's Eye Preview, a Windows program with live previews of all your EVE clients, is included.", iskA: 'Compare membership tiers',
      strH: 'For streamers and YouTubers', strP: "Using Cat's Eye on stream or in a video? Take the logos, a Twitch panel, OBS overlays, a thumbnail badge and an end card.",
      strDl: 'Download the kit (zip)', strTerms: 'Files and terms of use',
      adH: "Advertise on Cat's Eye", adP: 'A 1200×200 banner shows on every page of the app, and stays at the bottom of the screen on phones. Send the banner and its link to evecatseye@gmail.com.'
    },
    ko: {
      startH: '바로 해 보기', startRoute: '지타에서 아마르까지 경로 비교하기', startRisk: '운송 전 게이트캠프 확인하기', startJump: '점프 범위 안의 캐피탈 경유지 찾기', startLocal: '로컬에 누가 있는지 보기', startWho: '싸우기 전에 상대 파일럿 분석하기', startPi: '행성 생산으로 하루에 얼마 버는지 계산하기',
      title: "Cat's Eye: EVE 온라인 지도와 길찾기", lang: '언어', open: '지도 열기', guide: '가이드',
      sub: '완전히 새로운 뉴에덴, 캣츠아이로 경험하세요.',
      intro: 'EVE Online용 무료 지도이자 도구 모음입니다. 지도 탭에서 경로를 찍으면 가는 길에 있는 게캠과 로밍 갱이 같이 표시되고, 테라나 터너를 거치는 지름길이 있으면 알려 줍니다. 캡 점프 경로는 도킹할 수 있는 항성계 위주로 잡습니다. 마켓 탭은 5대 허브 시세를 나란히 놓고 비교합니다. 산업 탭은 PI 수익, 재처리, 압축 광석을 계산합니다. 도구 탭은 디스캔과 로컬 명단을 정리하고, 마주친 파일럿과 콥을 분석하고, LP와 운송 수익을 계산합니다.',
      dl: '데스크톱 앱 받기', featH: '주요 기능', more: '자세히 보기',
      g: ['지도와 길 찾기', '인텔과 전투', '시세와 자산', '산업과 운송', '웜홀'],
      f: ['게이트 경로 짜기', '게캠·퍽치기 확인', '실시간 킬·교전', '캡 점프 경로', '시세 보기', '점프당 수익', '아이템 감정', '운송 계산기', '에이전트 찾기', '지도 그리기·공유 방', '웜홀 체인', '디스캔·로컬 인텔', '파일럿·콥·얼라 분석', '전투 로그 분석', '내 자산과 거래 내역', '웜홀 참고표·슬리퍼 사이트', '퍽치기 위험도 계산기', '디스캔 전용 페이지', '항성계 정보', '섹터 활동지수', 'PI 수익 계산', '재처리·압축 광석', 'LP 환산기'],
      d: [
        '최단 경로와 안전 경로를 나란히 봅니다. 경유지는 20곳까지, 가장 짧은 순서로 정렬합니다.',
        '지금 막힌 게이트와 하이섹 퍽치기를 지도와 내 경로 위에 표시합니다.',
        '최근 1시간의 킬과 진행 중인 교전, 로밍 갱이 지나온 길을 봅니다.',
        '함급과 스킬에 맞춰 사거리를 계산하고, 도킹할 수 있는 곳을 골라 잇습니다.',
        '5대 허브 시세, 호가창, 수수료를 뺀 마진을 한 화면에서 봅니다.',
        '허브 사이에 물건을 옮기면 점프당 얼마가 남는지 배에 맞춰 계산합니다.',
        '목록을 붙여 넣으면 5대 허브에서 각각 얼마인지 감정합니다.',
        '피팅과 화물을 넣으면 세 경로의 위험, 왕복 횟수, 점프당 수익을 비교합니다.',
        '레벨, 팩션, 분야를 고르면 가까운 순서대로 찾아 줍니다.',
        '지도에 작전을 그리고, 암호화된 방에서 플릿원들과 같이 봅니다.',
        '내가 점프한 기록으로 체인을 그리고 시그, 질량, 남은 시간을 표시합니다.',
        '디스캔이나 로컬 명단을 붙여 넣으면 함선과 콥, 얼라이언스별로 정리합니다.',
        '위험도, 활동 시간, 주력 함선, 독트린을 공개 킬메일로 분석합니다.',
        '내 게임로그에서 피해량, DPS, 명중률, 태클 시점을 뽑아 정리합니다.',
        '내 캐릭터들의 총 자산, 자산 위치, 오더, 거래 내역을 한곳에서 봅니다.',
        '이펙트, 스태틱, 질량과 C1~C6 슬리퍼 사이트의 웨이브를 찾아봅니다.',
        '내 피팅과 화물이 퍽치기할 만한 먹잇감인지, 어떤 배로 터지는지 보여 줍니다.',
        '디스캔과 로컬 명단만 다루는 가벼운 페이지입니다. 결과를 링크로 보낼 수 있습니다.',
        '항성계를 누르면 소유 얼라이언스, 최근 킬, 정거장, 허브까지 거리가 나옵니다.',
        '하이섹, 로우섹, 널섹, 웜홀, 포치벤의 킬을 최근 1년 평균과 비교합니다.',
        '품목별 하루 수익을 계산합니다. 성계를 넣으면 그 행성에서 만들 수 있는 것만 보여 줍니다.',
        '그냥 팔지 재처리할지 품목마다 비교하고, 필요한 미네랄을 가장 싼 압축 광석으로 채워 줍니다.',
        '어느 콥 미션의 LP가 가장 돈이 되는지, 그 LP를 무엇으로 바꿔야 하는지 보여 줍니다.'
      ],
      getH: '웹, 데스크톱 앱, 휴대폰', web: '웹 버전', webP: '설치 없이 바로 씁니다. 킬메일 통계는 약 1시간마다 갱신되고, 한 번 열어 본 뒤에는 인터넷이 끊겨도 열립니다.',
      desk: '데스크톱 앱', deskP: '윈도우 10/11, macOS 13 이상, 리눅스(x64)를 지원합니다. 최근 90일 킬메일을 PC에서 직접 받아 오고, 인터넷이 끊겨도 실행됩니다. 업데이트는 앱이 알아서 받으며, 대부분 몇 MB입니다.',
      phone: '휴대폰', phoneP: '휴대폰에서도 같은 주소로 엽니다. 검색창은 늘 위에 있고, 설정에서 컴팩트 UI를 켜면 나머지를 접어 지도를 크게 볼 수 있습니다.',
      ownH: '로그인과 후원', login: '로그인은 선택', loginP: '지도, 경로, 공개 시세와 계산기는 로그인 없이 쓸 수 있습니다. 내 자산, 거래 내역, 파일럿 분석은 EVE 공식 로그인 페이지로 로그인하고, 권한은 하나씩 직접 승인합니다. 설정과 기록은 내 기기에 저장됩니다.', priv: '개인정보 안내', lic: '라이선스',
      isk: 'ISK 후원', iskP: "Cat's Eye는 무료입니다. 게임 안에서 ISK로 후원하면 파일럿·콥 분석의 하루 횟수 제한이 없어지고, 더 많은 독트린, 유력 FC, 최근 30일 변화까지 볼 수 있습니다. 여러 기기의 설정도 똑같이 맞춰 주고, 여러 이브 클라이언트를 실시간 미리보기로 전환하는 윈도우 프로그램 Cat's Eye Preview도 쓸 수 있습니다.", iskA: '멤버십 등급 비교표',
      strH: '스트리머·유튜버용 배너', strP: "방송이나 영상에 Cat's Eye를 쓰신다면 로고, 트위치 패널, OBS 오버레이, 썸네일 배지, 엔드 카드를 자유롭게 가져다 쓰세요.",
      strDl: '키트 받기 (zip)', strTerms: '파일 목록과 사용 조건',
      adH: '배너 광고 문의', adP: '앱의 모든 화면에 1200×200 배너가 들어가고, 휴대폰에서는 화면 맨 아래에 계속 보입니다. 배너 이미지와 연결할 링크를 evecatseye@gmail.com 으로 보내 주세요.'
    },
    ru: {
      startH: 'Попробуйте сразу', startRoute: 'Сравнить маршруты из Житы в Амарр', startRisk: 'Проверить кемпы перед перевозкой', startJump: 'Найти систему в радиусе прыжка капитала', startLocal: 'Узнать, кто в локале', startWho: 'Изучить пилота перед боем', startPi: 'Посчитать, сколько приносят планеты за сутки',
      title: "Cat's Eye: карта и навигатор для EVE Online", lang: 'Язык', open: 'Открыть карту', guide: 'Руководство',
      sub: 'Одна карта. Все маршруты. Весь Новый Эдем.',
      intro: 'Бесплатная карта и набор инструментов для EVE Online. На вкладке «Карта» маршрут сразу показывает гейткемпы и роумы на пути, а также дорогу через Thera или Turnur, если она короче. Прыжки капиталов по возможности идут через системы, где можно пристыковаться. Вкладка «Рынок» ставит рядом пять торговых хабов. «Промышленность» считает планеты, переработку и сжатую руду. «Инструменты» разбирают д-скан и список локала, оценивают встреченных пилотов и корпорации, считают LP и перевозки.',
      dl: 'Скачать приложение', featH: 'Что умеет', more: 'Подробнее в руководстве',
      g: ['Карта и маршруты', 'Разведка и бои', 'Рынок и имущество', 'Промышленность и перевозки', 'Червоточины'],
      f: ['Маршрут по гейтам', 'Гейткемпы и ганки', 'Киллы и бои онлайн', 'Прыжковые маршруты капиталов', 'Рынок', 'Прибыль за прыжок', 'Оценка предметов', 'Калькулятор перевозки', 'Поиск агентов', 'Рисование и общие комнаты', 'Цепочка вормхолов', 'Д-скан и разведка локала', 'Анализ пилота, корпорации и альянса', 'Разбор боевого лога', 'Имущество и кошелёк', 'Справочник по червоточинам и сайты слиперов', 'Калькулятор риска ганка', 'Страница д-скана', 'Карточка системы', 'Табло активности секторов', 'Доход с ПИ', 'Переработка и сжатая руда', 'Калькулятор LP'],
      d: [
        'Кратчайший и безопасный маршруты рядом, до 20 точек в лучшем порядке.',
        'Занятые кемпом гейты и ганки в хайсеке на карте и на вашем маршруте.',
        'Все киллы за последний час, идущие бои и пройденный путь роумов.',
        'Дальность под ваш класс и навыки, остановки там, где можно пристыковаться.',
        'Пять хабов, стакан и маржа после комиссий на одной странице.',
        'Сколько приносит рейс между хабами за каждый прыжок на вашем корабле.',
        'Вставьте список и узнайте, сколько он стоит в каждом из пяти хабов.',
        'Три маршрута для вашего фита и груза: риск, число рейсов и прибыль за прыжок.',
        'По уровню, фракции и отделу, ближайшие первыми.',
        'Нарисуйте план на карте и покажите его флоту в зашифрованной комнате.',
        'Записывается по вашим прыжкам, с сигнатурами, массой и оставшимся временем.',
        'Вставьте д-скан или список локала и получите корабли, корпорации и альянсы.',
        'Опасность, часы активности, обычные корабли и доктрины по публичным киллмейлам.',
        'Урон, DPS, попадания и тэкл из вашего игрового журнала.',
        'Общая стоимость, расположение вещей, ордера и сделки всех ваших персонажей.',
        'Эффекты, статики, масса и волны всех сайтов слиперов C1–C6.',
        'Стоит ли вас ганкать с таким фитом и грузом и на каких кораблях это сделают.',
        'Лёгкая страница для д-скана и списка локала. Результат можно отправить ссылкой.',
        'Владелец, недавние киллы, станции и путь до хабов по одному нажатию на систему.',
        'Киллы в хайсеке, лоусеке, нулях, червоточинах и Почвене в сравнении с прошлым годом.',
        'Доход каждого продукта за сутки или только то, что дают планеты ваших систем.',
        'Продать или переработать, по каждому предмету, и самая дешёвая руда под нужные минералы.',
        'Чьи миссии выгоднее по LP и на что эти LP менять.'
      ],
      getH: 'Веб, ПК и телефон', web: 'Веб-версия', webP: 'Ничего не нужно устанавливать. Статистика по киллмейлам обновляется примерно каждый час, а после первого визита страница открывается и без интернета.',
      desk: 'Приложение для ПК', deskP: 'Windows 10/11, macOS 13+ и Linux x64. Само читает киллмейлы за 90 дней, открывается без интернета и само обновляется, обычно по несколько МБ.',
      phone: 'Телефон', phoneP: 'Тот же адрес работает и на телефоне. Поиск всегда сверху, а «Компактный интерфейс» в настройках сворачивает остальное, чтобы карта была крупнее.',
      ownH: 'Вход и поддержка', login: 'Вход не обязателен', loginP: 'Карта, маршруты, публичные цены и калькуляторы работают без входа. Для имущества, сделок и анализа пилотов используется страница входа самой EVE, и каждое разрешение вы подтверждаете сами. Настройки и записи хранятся на вашем устройстве.', priv: 'Конфиденциальность', lic: 'Лицензия',
      isk: 'Поддержка в ISK', iskP: "Cat's Eye бесплатен. Если прислать ISK в игре, пропадает дневной лимит на анализ пилотов и корпораций и видно больше: другие доктрины, вероятных FC, изменения за 30 дней. Настройки можно держать одинаковыми на всех устройствах. Входит и Cat's Eye Preview: программа для Windows с живыми превью всех ваших клиентов EVE.", iskA: 'Сравнить уровни членства',
      strH: 'Для стримеров и ютуберов', strP: "Используете Cat's Eye на стриме или в видео? Берите логотипы, панель для Twitch, оверлеи для OBS, значок для превью и финальную заставку.",
      strDl: 'Скачать набор (zip)', strTerms: 'Файлы и условия',
      adH: "Реклама в Cat's Eye", adP: 'Баннер 1200×200 показывается на всех страницах приложения, а на телефоне закреплён внизу экрана. Баннер и ссылку присылайте на evecatseye@gmail.com.'
    },
    ja: {
      startH: 'すぐに試す', startRoute: 'ジタからアマーまでの経路を比較', startRisk: '輸送前にゲートキャンプを確認', startJump: '主力艦のジャンプ範囲内で中継地点を探す', startLocal: 'ローカルに誰がいるか見る', startWho: '戦う前に相手パイロットを分析', startPi: '惑星生産の1日の収益を計算',
      title: "Cat's Eye：EVE Online のマップとナビ", lang: '言語', open: 'マップを開く', guide: 'ガイド',
      sub: 'ひとつのマップで、すべてのルートを。ニューエデンのすべてを。',
      intro: 'EVE Online のための無料のマップ兼ツール集です。マップタブでルートを引くと、その道のゲートキャンプやローミングギャングも表示され、テーラやターナーを通る近道があれば知らせます。キャピタルのジャンプルートはドックできるシステムを優先します。相場タブは5つのハブを並べて比べます。産業タブはPIの収益、再処理、圧縮鉱石を計算します。ツールタブはDスキャンやローカルのリストを整理し、出会ったパイロットやコープを分析し、LPと輸送の利益を計算します。',
      dl: 'デスクトップアプリを入手', featH: 'できること', more: 'ガイドで見る',
      g: ['マップとルート', 'インテルと戦闘', '相場と資産', '産業と輸送', 'ワームホール'],
      f: ['ゲートルートを作る', 'ゲートキャンプとガンクを確認する', 'ライブキルと戦闘', 'キャピタルのジャンプルート', '相場を見る', 'ジャンプあたり利益', 'アイテム査定', '輸送計算機', 'エージェントを探す', '描画と共有ルーム', 'ワームホールチェーン', 'Dスキャン・ローカル情報', 'パイロット・コープ・アライアンス分析', '戦闘ログ分析', '自分の資産と取引履歴', 'ワームホール参考表・スリーパーサイト', 'ガンク危険度計算機', 'Dスキャン専用ページ', 'ソーラーシステム情報', 'セクター活動指数', 'PI収益計算', '再処理と圧縮鉱石', 'LP換算機'],
      d: [
        '最短ルートと安全ルートを並べて表示。経由地は20か所まで、最短の順に並べます。',
        '塞がれているゲートとハイセクのガンクを、マップと自分のルートに表示します。',
        '直近1時間のキル、進行中の戦闘、ローミングギャングの通った道を見られます。',
        '艦種とスキルに合わせて射程を計算し、ドックできる所をつなぎます。',
        '5つのハブの相場、板、手数料を引いたマージンを1画面で見られます。',
        'ハブ間の輸送でジャンプあたりいくら残るかを、艦に合わせて計算します。',
        'リストを貼り付けると、5つのハブそれぞれの価格で査定します。',
        'フィットと積荷から、3つのルートの危険度、往復回数、ジャンプあたり利益を比べます。',
        'レベル・勢力・部門を選ぶと、近い順に探します。',
        'マップに作戦を描き、暗号化されたルームでフリートと共有します。',
        '自分のジャンプからチェーンを記録し、シグネチャ、質量、残り時間を表示します。',
        'Dスキャンやローカルのリストを貼ると、艦船とコープ、アライアンス別に整理します。',
        '危険度、活動時間、よく乗る艦船、ドクトリンを公開キルメールから分析します。',
        '自分のゲームログから、ダメージ、DPS、命中率、タックルの時間を整理します。',
        '全キャラクターの総資産、資産の場所、注文、取引履歴をまとめて見られます。',
        '効果、スタティック、質量と、C1〜C6のスリーパーサイトのウェーブを調べられます。',
        '自分のフィットと積荷が狙われる獲物か、どの艦で落とされるかを示します。',
        'Dスキャンとローカルのリストだけを扱う軽いページです。結果はリンクで送れます。',
        'システムを押すと、領有、最近のキル、ステーション、ハブまでの距離が出ます。',
        'ハイ・ロー・ヌル・ワームホール・ポクヴェンのキルを過去1年の平均と比べます。',
        '品目ごとの1日の収益を計算。星系を入れると、そこの惑星で作れるものだけを出します。',
        'そのまま売るか再処理するかを品目ごとに比べ、必要な鉱物を一番安い圧縮鉱石で揃えます。',
        'どのコーポのミッションがLPで一番儲かるか、そのLPを何に交換すべきかを表示します。'
      ],
      getH: 'Web版・デスクトップアプリ・スマホ', web: 'Web版', webP: 'インストール不要。キルメールの集計は約1時間ごとに更新され、一度開いたあとはオフラインでも開けます。',
      desk: 'デスクトップアプリ', deskP: 'Windows 10/11、macOS 13以降、Linux x64。90日分のキルメールを PC で読み込み、オフラインでも開けます。更新はアプリが自動で受け取り、ほとんどは数MBです。',
      phone: 'スマホ', phoneP: 'スマホでも同じアドレスで開けます。検索はいつも上にあり、設定の「コンパクトUI」で他を折りたたむとマップを大きく見られます。',
      ownH: 'ログインとサポート', login: 'ログインは任意', loginP: 'マップ、ルート、公開相場、計算機はログインなしで使えます。資産、取引履歴、パイロット分析には EVE 公式のログインページを使い、権限は一つずつ自分で承認します。設定と記録は自分の端末に保存されます。', priv: 'プライバシー', lic: 'ライセンス',
      isk: 'ISKでの支援', iskP: "Cat's Eye は無料です。ゲーム内で ISK を寄付すると、パイロット・コープ分析の1日の回数制限がなくなり、さらに多くのドクトリン、有力FC、直近30日の変化も見られます。複数の端末の設定も同じに保てます。複数のEVEクライアントをライブプレビューで切り替えるWindowsプログラム、Cat's Eye Preview も使えます。", iskA: 'メンバーシップ比較表',
      strH: '配信者・YouTuber の方へ', strP: "配信や動画で Cat's Eye を使うなら、ロゴ、Twitch パネル、OBS オーバーレイ、サムネイル用バッジ、エンドカードをお使いください。",
      strDl: 'キットをダウンロード (zip)', strTerms: 'ファイル一覧と利用条件',
      adH: "Cat's Eye に広告を出す", adP: 'アプリのすべての画面に 1200×200 のバナーが表示され、スマホでは画面の下に固定されます。画像とリンク先を evecatseye@gmail.com まで。'
    },
    de: {
      startH: 'Gleich ausprobieren', startRoute: 'Routen von Jita nach Amarr vergleichen', startRisk: 'Vor dem Transport Gatecamps prüfen', startJump: 'Sprungziel in Reichweite des Capitals finden', startLocal: 'Sehen, wer im Local ist', startWho: 'Einen Piloten vor dem Kampf einschätzen', startPi: 'Ausrechnen, was deine Planeten am Tag bringen',
      title: "Cat's Eye: Karte und Navigation für EVE Online", lang: 'Sprache', open: 'Karte öffnen', guide: 'Anleitung',
      sub: 'Eine Karte. Jede Route. Ganz New Eden.',
      intro: 'Eine kostenlose Karte und Werkzeugsammlung für EVE Online. Im Tab Karte zeigt eine Route die Gatecamps und Roaming-Gangs auf ihr und den Weg über Thera oder Turnur, wenn er kürzer ist. Capital-Sprünge führen bevorzugt über Systeme, in denen man andocken kann. Der Tab Markt stellt die fünf Handelshubs nebeneinander. Der Tab Industrie rechnet Planeten, Aufbereitung und komprimiertes Erz durch. Der Tab Werkzeuge wertet D-Scan und Local-Liste aus, schätzt Piloten und Corporations ein, denen du begegnest, und rechnet LP und Transporte durch.',
      dl: 'Desktop-App herunterladen', featH: 'Was es kann', more: 'In der Anleitung lesen',
      g: ['Karte und Routen', 'Intel und Kämpfe', 'Markt und Assets', 'Industrie und Transport', 'Wurmlöcher'],
      f: ['Eine Route über Sprungtore planen', 'Gatecamps und Ganks prüfen', 'Live-Kills und Kämpfe', 'Sprungrouten für Capitals', 'Den Markt lesen', 'Gewinn pro Sprung', 'Gegenstandsschätzung', 'Transportrechner', 'Agenten finden', 'Zeichnen und geteilte Räume', 'Wurmloch-Kette', 'D-Scan und Local-Intel', 'Piloten-, Corp- und Allianzanalyse', 'Kampflog-Analyse', 'Assets und Wallet', 'Wurmloch-Nachschlagewerk und Sleeper-Seiten', 'Gank-Risikorechner', 'Die D-Scan-Seite', 'Die Systemkarte', 'Sektoraktivität', 'PI-Gewinn', 'Aufbereitung und komprimiertes Erz', 'LP-Rechner'],
      d: [
        'Kürzeste und sicherere Route nebeneinander, mit bis zu 20 Stopps in der besten Reihenfolge.',
        'Gecampte Gates und Ganks im Highsec, auf der Karte und auf deiner Route.',
        'Alle Kills der letzten Stunde, laufende Kämpfe und der Weg der Gangs.',
        'Reichweite für deine Klasse und Skills, mit Halt dort, wo man andocken kann.',
        'Fünf Hubs, Orderbuch und Marge nach Gebühren auf einer Seite.',
        'Was eine Fahrt zwischen zwei Hubs pro Sprung einbringt, passend zu deinem Schiff.',
        'Liste einfügen und sehen, was sie in jedem der fünf Hubs wert ist.',
        'Drei Routen für Fitting und Ladung: Gefahr, Fahrten und Gewinn pro Sprung.',
        'Nach Stufe, Fraktion und Abteilung, die nächsten zuerst.',
        'Einen Plan auf die Karte zeichnen und im verschlüsselten Raum mit der Flotte teilen.',
        'Aus deinen eigenen Sprüngen aufgezeichnet, mit Signaturen, Masse und Restzeit.',
        'D-Scan oder Local-Liste einfügen: Schiffe, Corporations und Allianzen sind sortiert.',
        'Gefahr, aktive Zeiten, übliche Schiffe und Doktrinen aus öffentlichen Killmails.',
        'Schaden, DPS, Trefferquote und Tackle aus deinem eigenen Gamelog.',
        'Gesamtwert, Lagerorte, Orders und Transaktionen aller deiner Charaktere.',
        'Effekte, Statics, Masse und die Wellen jeder Sleeper-Seite von C1 bis C6.',
        'Ob sich ein Gank auf Fitting und Ladung lohnt und mit welchen Schiffen er gelingt.',
        'Eine leichtere Seite für D-Scan und Local-Liste. Das Ergebnis lässt sich als Link verschicken.',
        'Besitzer, letzte Kills, Stationen und der Weg zu den Hubs mit einem Klick aufs System.',
        'Kills in Highsec, Lowsec, Nullsec, Wurmlöchern und Pochven im Vergleich zum letzten Jahr.',
        'Was jedes Produkt am Tag bringt, oder nur, was die Planeten deiner Systeme hergeben.',
        'Verkaufen oder aufbereiten, Posten für Posten, und das günstigste Erz für deine Mineralien.',
        'Wessen Missionen bei den LP am meisten bringen und wofür man sie eintauscht.'
      ],
      getH: 'Web, Desktop und Handy', web: 'Web', webP: 'Keine Installation. Die Killmail-Zahlen werden etwa stündlich neu berechnet, und nach dem ersten Besuch öffnet die Seite auch ohne Verbindung.',
      desk: 'Desktop-App', deskP: 'Windows 10/11, macOS 13+ und Linux x64. Liest 90 Tage Killmails auf dem eigenen PC, startet auch offline und aktualisiert sich selbst, meist mit wenigen MB.',
      phone: 'Handy', phoneP: 'Dieselbe Adresse funktioniert auf dem Handy. Die Suche bleibt oben, und „Kompakte UI“ in den Einstellungen klappt den Rest weg, damit die Karte größer wird.',
      ownH: 'Login und Unterstützung', login: 'Der Login ist freiwillig', loginP: 'Karte, Routen, öffentliche Preise und Rechner funktionieren ohne Login. Für Assets, Transaktionen und die Pilotenanalyse meldest du dich auf der Login-Seite von EVE an und bestätigst jede Berechtigung einzeln. Einstellungen und Aufzeichnungen bleiben auf deinem Gerät.', priv: 'Datenschutz', lic: 'Lizenz',
      isk: 'Mit ISK unterstützen', iskP: "Cat's Eye ist kostenlos. Wer im Spiel ISK schickt, hat bei der Piloten- und Corp-Analyse kein Tageslimit mehr und sieht mehr: weitere Doktrinen, wahrscheinliche FCs, die Änderungen der letzten 30 Tage. Außerdem lassen sich die Einstellungen auf allen Geräten gleich halten, und Cat's Eye Preview gehört dazu, ein Windows-Programm mit Live-Vorschau aller deiner EVE-Clients.", iskA: 'Mitgliedschaften vergleichen',
      strH: 'Für Streamer und YouTuber', strP: "Nutzt du Cat's Eye im Stream oder im Video? Nimm dir Logos, ein Twitch-Panel, OBS-Overlays, ein Thumbnail-Abzeichen und eine Endkarte.",
      strDl: 'Paket herunterladen (zip)', strTerms: 'Dateien und Nutzungsbedingungen',
      adH: "Werbung auf Cat's Eye", adP: 'Ein Banner mit 1200×200 erscheint auf jeder Seite der App und bleibt auf dem Handy am unteren Bildschirmrand. Banner und Link an evecatseye@gmail.com.'
    },
    es: {
      startH: 'Pruébalo ya', startRoute: 'Comparar rutas de Jita a Amarr', startRisk: 'Comprobar las emboscadas antes del transporte', startJump: 'Buscar un destino al alcance de una nave capital', startLocal: 'Ver quién está en el local', startWho: 'Evaluar a un piloto antes del combate', startPi: 'Calcular cuánto rinden tus planetas al día',
      title: "Cat's Eye: mapa y navegación para EVE Online", lang: 'Idioma', open: 'Abrir el mapa', guide: 'Guía',
      sub: 'Un mapa. Todas las rutas. Todo New Eden.',
      intro: 'Un mapa y un conjunto de herramientas gratuito para EVE Online. En la pestaña Mapa, una ruta muestra los gatecamps y las gangs en roaming que hay en ella, y el camino por Thera o Turnur cuando es más corto. Los saltos de capitales prefieren sistemas donde se puede atracar. La pestaña Mercado pone los cinco hubs lado a lado. Industria calcula planetas, reprocesado y mineral comprimido. Herramientas lee un d-scan o una lista de local, evalúa a los pilotos y corporaciones que te cruzas y calcula PL y transportes.',
      dl: 'Descargar la app de escritorio', featH: 'Qué hace', more: 'Leer en la guía',
      g: ['Mapa y rutas', 'Intel y combates', 'Mercado y activos', 'Industria y transporte', 'Agujeros de gusano'],
      f: ['Planear una ruta por portales', 'Comprobar gatecamps y ganks', 'Muertes y combates en vivo', 'Rutas de salto para capitales', 'Leer el mercado', 'Beneficio por salto', 'Tasación de objetos', 'Calculadora de transporte', 'Buscar agentes', 'Dibujar y salas compartidas', 'Cadena de agujeros de gusano', 'D-scan e intel de local', 'Análisis de piloto, corp y alianza', 'Análisis del registro de combate', 'Tus activos y cartera', 'Referencia de agujeros de gusano y sitios de durmientes', 'Calculadora de riesgo de gankeo', 'La página de D-scan', 'La ficha del sistema', 'Actividad por sector', 'Beneficio de PI', 'Reprocesado y mineral comprimido', 'Calculadora de PL'],
      d: [
        'La ruta más corta y la más segura lado a lado, con hasta 20 paradas en el mejor orden.',
        'Portales acampados y ganks en highsec, en el mapa y en tu ruta.',
        'Cada kill de la última hora, los combates en curso y el recorrido de las gangs.',
        'El alcance para tu clase y habilidades, con paradas donde puedes atracar.',
        'Cinco hubs, libro de órdenes y margen tras comisiones en una página.',
        'Lo que deja un viaje entre dos hubs por salto, según tu nave.',
        'Pega una lista y mira cuánto vale en cada uno de los cinco hubs.',
        'Tres rutas para tu ajuste y tu carga: peligro, viajes y beneficio por salto.',
        'Por nivel, facción y división, los más cercanos primero.',
        'Dibuja un plan en el mapa y compártelo con tu flota en una sala cifrada.',
        'Registrada a partir de tus saltos, con firmas, masa y tiempo restante.',
        'Pega un d-scan o una lista de local y verás naves, corporaciones y alianzas.',
        'Peligro, horas de actividad, naves habituales y doctrinas, con killmails públicos.',
        'Daño, DPS, aciertos y tackle, leídos de tu propio registro de juego.',
        'Patrimonio, dónde está cada cosa, órdenes y transacciones de tus personajes.',
        'Efectos, estáticos, masa y las oleadas de cada sitio de durmientes C1–C6.',
        'Si tu ajuste y tu carga merecen un gank, y con qué naves lo harían.',
        'Una página más ligera para d-scan y listas de local. El resultado se envía como enlace.',
        'Dueño, kills recientes, estaciones y camino a los hubs con un clic en el sistema.',
        'Kills en highsec, lowsec, nullsec, agujeros de gusano y Pochven frente al último año.',
        'Lo que rinde cada producto al día, o solo lo que dan los planetas de tus sistemas.',
        'Vender o reprocesar, objeto por objeto, y el mineral más barato para lo que necesitas.',
        'Qué misiones rinden más en PL y en qué canjearlos.'
      ],
      getH: 'Web, escritorio y móvil', web: 'Web', webP: 'Nada que instalar. Las cifras de killmails se recalculan más o menos cada hora, y tras la primera visita la página también abre sin conexión.',
      desk: 'App de escritorio', deskP: 'Windows 10/11, macOS 13+ y Linux x64. Lee 90 días de killmails en tu PC, abre sin conexión y se actualiza sola, casi siempre con unos pocos MB.',
      phone: 'Móvil', phoneP: 'La misma dirección funciona en el móvil. La búsqueda queda siempre arriba, y «Interfaz compacta» en los ajustes pliega lo demás para ver el mapa más grande.',
      ownH: 'Sesión y apoyo', login: 'Iniciar sesión es opcional', loginP: 'El mapa, las rutas, los precios públicos y las calculadoras funcionan sin sesión. Para tus activos, transacciones y el análisis de pilotos se usa la página de inicio de sesión de EVE, y apruebas cada permiso. Los ajustes y registros se quedan en tu dispositivo.', priv: 'Privacidad', lic: 'Licencia',
      isk: 'Apoyo con ISK', iskP: "Cat's Eye es gratis. Si envías ISK dentro del juego, desaparece el límite diario del análisis de pilotos y corporaciones y ves más: otras doctrinas, posibles FC, los cambios de los últimos 30 días. También puedes mantener los mismos ajustes en todos tus dispositivos, y se incluye Cat's Eye Preview, un programa para Windows con vistas previas en vivo de todos tus clientes de EVE.", iskA: 'Comparar membresías',
      strH: 'Para streamers y youtubers', strP: "¿Usas Cat's Eye en directo o en un vídeo? Llévate los logos, un panel de Twitch, overlays para OBS, una insignia para miniaturas y una pantalla final.",
      strDl: 'Descargar el kit (zip)', strTerms: 'Archivos y condiciones de uso',
      adH: "Anúnciate en Cat's Eye", adP: 'Un banner de 1200×200 aparece en todas las páginas de la app, y en el móvil queda fijo abajo. Envía el banner y su enlace a evecatseye@gmail.com.'
    },
    fr: {
      startH: 'Essayer tout de suite', startRoute: 'Comparer les routes de Jita à Amarr', startRisk: 'Repérer les embuscades avant le transport', startJump: 'Trouver un relais à portée de saut du vaisseau capital', startLocal: 'Voir qui est dans le local', startWho: 'Évaluer un pilote avant le combat', startPi: 'Calculer ce que vos planètes rapportent par jour',
      title: "Cat's Eye : carte et navigation pour EVE Online", lang: 'Langue', open: 'Ouvrir la carte', guide: 'Guide',
      sub: 'Une carte. Chaque itinéraire. Tout New Eden.',
      intro: 'Une carte et une boîte à outils gratuites pour EVE Online. Dans l’onglet Carte, un itinéraire montre les gatecamps et les gangs en roaming sur son chemin, ainsi que le passage par Thera ou Turnur quand il est plus court. Les sauts de capitaux préfèrent les systèmes où l’on peut docker. L’onglet Marché met les cinq hubs côte à côte. Industrie calcule les planètes, le retraitement et le minerai compressé. Outils lit un d-scan ou une liste du local, évalue les pilotes et corporations que vous croisez et calcule PL et transports.',
      dl: 'Télécharger l’app de bureau', featH: 'Ce qu’il fait', more: 'Lire dans le guide',
      g: ['Carte et itinéraires', 'Intel et combats', 'Marché et biens', 'Industrie et transport', 'Trous de ver'],
      f: ['Préparer un itinéraire par portails', 'Repérer les gatecamps et les ganks', 'Kills et combats en direct', 'Itinéraires de saut des capitaux', 'Lire le marché', 'Profit par saut', 'Estimation d’objets', 'Calculateur de transport', 'Trouver des agents', 'Dessin et salons partagés', 'Chaîne de trous de ver', 'D-scan et intel du local', 'Analyse de pilote, corpo et alliance', 'Analyse du journal de combat', 'Vos biens et portefeuille', 'Référence des trous de ver et sites dormeurs', 'Calculateur de risque de gank', 'La page D-scan', 'La fiche du système', 'Activité des secteurs', 'Bénéfice PI', 'Retraitement et minerai compressé', 'Calculateur de PL'],
      d: [
        'Le plus court et le plus sûr côte à côte, avec jusqu’à 20 étapes dans le meilleur ordre.',
        'Portails campés et ganks en highsec, sur la carte et sur votre itinéraire.',
        'Tous les kills de la dernière heure, les combats en cours et le trajet des gangs.',
        'La portée selon votre classe et vos compétences, avec des arrêts où l’on peut docker.',
        'Cinq hubs, carnet d’ordres et marge après frais sur une seule page.',
        'Ce que rapporte un trajet entre deux hubs, par saut, avec votre vaisseau.',
        'Collez une liste et voyez ce qu’elle vaut dans chacun des cinq hubs.',
        'Trois itinéraires pour votre fit et votre cargaison : danger, voyages et profit par saut.',
        'Par niveau, faction et division, les plus proches d’abord.',
        'Dessinez un plan sur la carte et partagez-le avec votre flotte dans un salon chiffré.',
        'Enregistrée à partir de vos sauts, avec signatures, masse et temps restant.',
        'Collez un d-scan ou une liste du local : vaisseaux, corporations et alliances sont triés.',
        'Danger, heures d’activité, vaisseaux habituels et doctrines, d’après les killmails publics.',
        'Dégâts, DPS, précision et tackle, lus dans votre propre journal de jeu.',
        'Valeur totale, emplacements, ordres et transactions de tous vos personnages.',
        'Effets, statiques, masse et les vagues de chaque site dormeur C1–C6.',
        'Si votre fit et votre cargaison valent un gank, et avec quels vaisseaux.',
        'Une page plus légère pour le d-scan et le local. Le résultat s’envoie par un lien.',
        'Propriétaire, kills récents, stations et trajet vers les hubs, en un clic sur le système.',
        'Les kills en highsec, lowsec, nullsec, trous de ver et Pochven face à l’année passée.',
        'Ce que rapporte chaque produit par jour, ou seulement ce que permettent vos systèmes.',
        'Vendre ou retraiter, objet par objet, et le minerai le moins cher pour vos minéraux.',
        'Quelles missions rapportent le plus en PL et contre quoi les échanger.'
      ],
      getH: 'Web, bureau et téléphone', web: 'Web', webP: 'Rien à installer. Les chiffres des killmails sont recalculés environ toutes les heures, et après une première visite la page s’ouvre aussi sans connexion.',
      desk: 'App de bureau', deskP: 'Windows 10/11, macOS 13+ et Linux x64. Lit 90 jours de killmails sur votre PC, s’ouvre hors ligne et se met à jour seule, le plus souvent en quelques Mo.',
      phone: 'Téléphone', phoneP: 'La même adresse fonctionne sur téléphone. La recherche reste en haut, et « Interface compacte » dans les réglages replie le reste pour agrandir la carte.',
      ownH: 'Connexion et soutien', login: 'La connexion est facultative', loginP: 'La carte, les itinéraires, les prix publics et les calculateurs fonctionnent sans connexion. Pour vos biens, vos transactions et l’analyse de pilotes, vous passez par la page de connexion d’EVE et approuvez chaque autorisation. Réglages et relevés restent sur votre appareil.', priv: 'Confidentialité', lic: 'Licence',
      isk: 'Soutien en ISK', iskP: "Cat's Eye est gratuit. Si vous envoyez des ISK en jeu, la limite quotidienne de l’analyse de pilotes et de corporations disparaît et vous en voyez plus : d’autres doctrines, les FC probables, les changements des 30 derniers jours. Vos réglages peuvent aussi rester identiques sur tous vos appareils, et Cat's Eye Preview est compris : un programme Windows qui montre tous vos clients EVE en aperçus en direct.", iskA: 'Comparer les adhésions',
      strH: 'Pour les streamers et youtubeurs', strP: "Vous utilisez Cat's Eye en stream ou en vidéo ? Prenez les logos, un panneau Twitch, des overlays OBS, un badge de miniature et un écran de fin.",
      strDl: 'Télécharger le kit (zip)', strTerms: 'Fichiers et conditions d’utilisation',
      adH: "Faire de la publicité sur Cat's Eye", adP: 'Une bannière 1200×200 s’affiche sur toutes les pages de l’app et reste en bas de l’écran sur téléphone. Envoyez la bannière et son lien à evecatseye@gmail.com.'
    }
  };

  function load(key, def) { try { var v = localStorage.getItem('wcmap:' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function save(key, v) { try { localStorage.setItem('wcmap:' + key, JSON.stringify(v)); } catch (e) { /* storage may be blocked */ } }
  function pickLang() {
    var q = /[?&]lang=([a-z]{2})/.exec(location.search), l = q && q[1];
    // a first visit through ?lang=xx: the tools this page opens speak the same language
    if (LANGS.indexOf(l) >= 0) { if (LANGS.indexOf(load('lang', null)) < 0) save('lang', l); return l; }
    l = load('lang', null);
    if (LANGS.indexOf(l) >= 0) return l;
    l = (navigator.language || 'en').toLowerCase().slice(0, 2);
    return LANGS.indexOf(l) >= 0 ? l : 'en';
  }

  function apply(lang) {
    var L = T[lang] || T.en;
    document.documentElement.lang = lang;
    document.title = L.title;
    Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (el) {
      var k = el.getAttribute('data-t'); if (L[k] != null) el.textContent = L[k];
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-f]'), function (el) {
      var i = FEAT.indexOf(el.getAttribute('data-f')); if (i >= 0) el.textContent = L.f[i];
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-d]'), function (el) {
      var i = FEAT.indexOf(el.getAttribute('data-d')); if (i >= 0) el.textContent = L.d[i];
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-g]'), function (el) { el.textContent = L.g[+el.getAttribute('data-g')]; });
    Array.prototype.forEach.call(document.querySelectorAll('img[data-shot]'), function (el) {
      el.src = 'assets/guide/' + el.getAttribute('data-shot') + '-' + lang + '.webp';
    });
    Array.prototype.forEach.call(document.querySelectorAll('a[data-guide]'), function (el) {
      el.href = 'guide.html?lang=' + lang + '#' + el.getAttribute('data-guide');
    });
    Array.prototype.forEach.call(document.querySelectorAll('img[data-kit]'), function (el) {
      el.src = 'assets/brand/streamer-kit/' + el.getAttribute('data-kit') + '-' + (lang === 'ko' ? 'ko' : 'en') + '.png';
    });
    var ad = document.getElementById('aAdImg');
    if (ad) ad.src = 'assets/brand/ad-inquiry/ad-map-' + lang + '.webp';
  }

  if (typeof document !== 'undefined') {
    var sel = document.getElementById('aLang'), lang = pickLang();
    LANGS.forEach(function (l) { var o = document.createElement('option'); o.value = l; o.textContent = NAMES[l]; sel.appendChild(o); });
    sel.value = lang;
    sel.addEventListener('change', function () { save('lang', sel.value); apply(sel.value); });
    var ver = document.getElementById('aVer');
    if (ver && window.WC_VERSION) ver.textContent = 'v' + window.WC_VERSION;
    apply(lang);
  }
  if (typeof module !== 'undefined') module.exports = { T: T, LANGS: LANGS, FEAT: FEAT };
})();
