/* About page (about.html): the page holds the English text; this file swaps in another language and the matching
   screenshots. Language: ?lang=xx, then the one saved by the map or guide, then the browser's. Feature names and
   the intro paragraph are the guide's and README's own words. */
(function () {
  'use strict';
  try { localStorage.setItem('wcmap:welcome', '1'); } catch (e) { /* optional */ }
  var LANGS = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
  var NAMES = { ko: '한국어', en: 'English', ru: 'Русский', ja: '日本語', de: 'Deutsch', es: 'Español', fr: 'Français' };
  var FEAT = ['route', 'camps', 'live', 'jump', 'market', 'haul', 'ap', 'trip', 'agents', 'draw', 'chain', 'intel', 'opi', 'pvp', 'assets', 'whref', 'gank', 'dscan', 'system', 'act'];
  var T = {
    en: {
      startH: "Try it right away", startRoute: "Compare routes from Jita to Amarr", startRisk: "Check for gate camps before hauling", startJump: "Find a capital jump within range", startLocal: "See who is in local", startWho: "Size up a pilot before a fight",
      title: "About Cat's Eye: free EVE Online map for web and desktop", lang: 'Language', open: 'Open the map', guide: 'Guide',
      sub: 'One map. Every route. Your entire New Eden.',
      intro: 'Cat\'s Eye puts the map, route planning, the risk along the way, capital jump planning, wormhole shortcuts and market data in one place, and they work together. A route shows the gate camps and roaming gangs on it. A jump path prefers systems where you can dock. Thera and Turnur offer the shorter way when there is one, and the five trade hubs sit side by side before you haul. Paste a load to appraise it at those hubs, and the hauling report compares three routes for risk and profit per jump.',
      dl: 'Download the desktop app', featH: 'What it does', more: 'Read in the guide',
      g: ['Map and routes', 'Intel and fights', 'Market and assets', 'Wormholes'],   // the four groups of the features
      f: ['Planning a gate route', 'Gate camps and ganks', 'Live kills and fights', 'Capital jump routes', 'Reading the market', 'Profit per jump', 'Item appraisal', 'Hauling report', 'Finding agents', 'Drawing and shared rooms', 'Mapping a wormhole chain', 'D-scan and local intel', 'Pilot, corp and alliance analysis', 'Combat log analysis', 'Your assets and wallet', 'Wormhole reference and sleeper sites', 'Gank risk calculator', 'The D-scan page', 'The system card', 'Sector activity board'],
      getH: 'Web or desktop', web: 'Web', webP: 'Nothing to install. Killmail numbers are rebuilt every 3 hours.',
      desk: 'Desktop app', deskP: 'Windows 10/11, macOS 13+ and Linux x64. Reads 90 days of killmails on your PC and opens offline. After the first sync, the desktop app reuses daily killmail totals and retries missing days.',
      strH: 'For streamers and YouTubers', strP: 'Using Cat\'s Eye on stream or in a video? Take the logos, a Twitch panel, OBS overlays, a thumbnail badge and an end card.',
      strDl: 'Download the kit (zip)', strTerms: 'Files and terms of use',
      adH: 'Advertise on Cat\'s Eye', adP: 'A 1200×200 banner shows under the map and the market. Send the banner and its link to evecatseye@gmail.com.'
    },
    ko: {
      startH: "바로 해 보기", startRoute: "지타에서 아마르까지 경로 비교하기", startRisk: "운송 전 게이트캠프 확인하기", startJump: "점프 범위 안의 캐피탈 경유지 찾기", startLocal: "로컬에 누가 있는지 보기", startWho: "싸우기 전에 상대 파일럿 분석하기",
      title: 'Cat\'s Eye: EVE 온라인 지도와 길찾기', lang: '언어', open: '지도 열기', guide: '가이드',
      sub: '완전히 새로운 뉴에덴, 캣츠아이로 경험하세요.',
      intro: 'EVE Online용 무료 지도입니다. 경로를 찍으면 가는 길에 있는 게캠과 로밍 갱이 같이 표시되고, 캡 점프 경로는 도킹할 수 있는 항성계 위주로 잡아 줍니다. 테라나 터너를 거치는 지름길이 있으면 알려 주고, 운송 전에는 5대 허브 시세를 나란히 놓고 비교할 수 있습니다. 화물 목록을 붙여 넣으면 허브 시세로 감정하고, 운송 보고서가 세 경로의 위험과 점프당 수익을 비교해 줍니다.',
      dl: '데스크톱 앱 받기', featH: '주요 기능', more: '자세히 보기',
      g: ['지도와 길 찾기', '인텔과 전투', '시세와 자산', '웜홀'],
      f: ['게이트 경로 짜기', '게캠·퍽치기 확인', '실시간 킬·교전', '캡 점프 경로', '시세 보기', '점프당 수익', '아이템 감정', '운송 보고서', '에이전트 찾기', '지도 그리기·공유 방', '웜홀 체인', '디스캔·로컬 인텔', '파일럿·콥·얼라 분석', '전투 로그 분석', '내 자산과 거래 내역', '웜홀 참고표·슬리퍼 사이트', '퍽치기 위험도 계산기', '디스캔 전용 페이지', '항성계 정보', '섹터 활동지수'],
      getH: '웹 버전과 데스크톱 앱', web: '웹 버전', webP: '설치 없이 바로 씁니다. 킬메일 통계는 3시간마다 갱신됩니다.',
      desk: '데스크톱 앱', deskP: '윈도우 10/11, macOS 13 이상, 리눅스(x64)를 지원합니다. 최근 90일 킬메일을 PC에서 직접 받아 오고, 인터넷이 끊겨도 실행됩니다. 데스크톱 앱은 첫 동기화 이후 날짜별 킬메일 집계를 재사용하고 누락된 날짜를 다시 불러옵니다.',
      strH: '스트리머·유튜버용 배너', strP: '방송이나 영상에 Cat\'s Eye를 쓰신다면 로고, 트위치 패널, OBS 오버레이, 썸네일 배지, 엔드 카드를 자유롭게 가져다 쓰세요.',
      strDl: '키트 받기 (zip)', strTerms: '파일 목록과 사용 조건',
      adH: '배너 광고 문의', adP: '지도와 시세 화면 아래에 1200×200 배너가 들어갑니다. 배너 이미지와 연결할 링크를 evecatseye@gmail.com 으로 보내 주세요.'
    },
    ru: {
      startH: "Попробуйте сразу", startRoute: "Сравнить маршруты из Житы в Амарр", startRisk: "Проверить кемпы перед перевозкой", startJump: "Найти систему в радиусе прыжка капитала", startLocal: "Узнать, кто в локале", startWho: "Изучить пилота перед боем",
      title: 'Cat\'s Eye: карта и навигатор для EVE Online', lang: 'Язык', open: 'Открыть карту', guide: 'Руководство',
      sub: 'Одна карта. Все маршруты. Весь Новый Эдем.',
      intro: 'Бесплатная карта и навигатор для EVE Online. Карта, прокладка маршрута, риск по пути, планирование прыжков капиталов, короткие пути через вормхолы и рынок связаны в одном окне. На маршруте видны гейткемпы и роумы. Путь прыжков сначала выбирает системы, где можно пристыковаться. Thera и Turnur подсказывают короткую дорогу, если она есть, а пять торговых хабов стоят рядом перед перевозкой. Вставьте список груза, чтобы оценить его по ценам этих хабов, а отчёт о перевозке сравнит риск и прибыль за прыжок на трёх маршрутах.',
      dl: 'Скачать приложение', featH: 'Что умеет', more: 'Подробнее в руководстве',
      g: ['Карта и маршруты', 'Разведка и бои', 'Рынок и имущество', 'Червоточины'],
      f: ['Маршрут по гейтам', 'Гейткемпы и ганки', 'Киллы и бои онлайн', 'Прыжковые маршруты капиталов', 'Рынок', 'Прибыль за прыжок', 'Оценка предметов', 'Отчёт о перевозке', 'Поиск агентов', 'Рисование и общие комнаты', 'Цепочка вормхолов', 'Д-скан и разведка локала', 'Анализ пилота, корпорации и альянса', 'Разбор боевого лога', 'Имущество и кошелёк', 'Справочник по червоточинам и сайты слиперов', 'Калькулятор риска ганка', 'Страница д-скана', 'Карточка системы', 'Табло активности секторов'],
      getH: 'Веб или ПК', web: 'Веб-версия', webP: 'Ничего не нужно устанавливать. Статистика по киллмейлам пересобирается каждые 3 часа.',
      desk: 'Приложение для ПК', deskP: 'Windows 10/11, macOS 13+ и Linux x64. Само читает киллмейлы за 90 дней и открывается без интернета. После первой синхронизации приложение использует сохранённые суточные сводки киллмейлов и повторно запрашивает пропущенные дни.',
      strH: 'Для стримеров и ютуберов', strP: 'Используете Cat\'s Eye на стриме или в видео? Берите логотипы, панель для Twitch, оверлеи для OBS, значок для превью и финальную заставку.',
      strDl: 'Скачать набор (zip)', strTerms: 'Файлы и условия',
      adH: 'Реклама в Cat\'s Eye', adP: 'Баннер 1200×200 показывается под картой и рынком. Баннер и ссылку присылайте на evecatseye@gmail.com.'
    },
    ja: {
      startH: "すぐに試す", startRoute: "ジタからアマーまでの経路を比較", startRisk: "輸送前にゲートキャンプを確認", startJump: "主力艦のジャンプ範囲内で中継地点を探す", startLocal: "ローカルに誰がいるか見る", startWho: "戦う前に相手パイロットを分析",
      title: 'Cat\'s Eye：EVE Online のマップとナビ', lang: '言語', open: 'マップを開く', guide: 'ガイド',
      sub: 'ひとつのマップで、すべてのルートを。ニューエデンのすべてを。',
      intro: 'EVE Online のための無料のマップ兼ナビゲーションツールです。マップ、ルート探索、道中の危険度、キャピタルのジャンプ計画、ワームホールの近道、相場が一つの画面でつながっています。ルートを引くとその道のゲートキャンプやローミングギャングも表示されます。ジャンプルートはドックできるシステムを優先します。テーラやターナーを通る近道があれば知らせ、運送の前には5つのハブの相場を並べて比べられます。積荷のリストを貼り付けるとハブの相場で査定でき、輸送レポートが3つのルートの危険度とジャンプあたりの利益を比べます。',
      dl: 'デスクトップアプリを入手', featH: 'できること', more: 'ガイドで見る',
      g: ['マップとルート', 'インテルと戦闘', '相場と資産', 'ワームホール'],
      f: ['ゲートルートを作る', 'ゲートキャンプとガンクを確認する', 'ライブキルと戦闘', 'キャピタルのジャンプルート', '相場を見る', 'ジャンプあたり利益', 'アイテム査定', '輸送レポート', 'エージェントを探す', '描画と共有ルーム', 'ワームホールチェーン', 'Dスキャン・ローカル情報', 'パイロット・コープ・アライアンス分析', '戦闘ログ分析', '自分の資産と取引履歴', 'ワームホール参考表・スリーパーサイト', 'ガンク危険度計算機', 'Dスキャン専用ページ', 'ソーラーシステム情報', 'セクター活動指数'],
      getH: 'Web版とデスクトップアプリ', web: 'Web版', webP: 'インストール不要。キルメールの集計は3時間ごとに作り直します。',
      desk: 'デスクトップアプリ', deskP: 'Windows 10/11、macOS 13以降、Linux x64。90日分のキルメールを PC で読み込み、オフラインでも開けます。 デスクトップ版は初回の同期後、日ごとのキルメール集計を再利用し、抜けている日を再取得します。',
      strH: '配信者・YouTuber の方へ', strP: '配信や動画で Cat\'s Eye を使うなら、ロゴ、Twitch パネル、OBS オーバーレイ、サムネイル用バッジ、エンドカードをお使いください。',
      strDl: 'キットをダウンロード (zip)', strTerms: 'ファイル一覧と利用条件',
      adH: 'Cat\'s Eye に広告を出す', adP: 'マップとマーケット画面の下に 1200×200 のバナーが表示されます。画像とリンク先を evecatseye@gmail.com まで。'
    },
    de: {
      startH: "Gleich ausprobieren", startRoute: "Routen von Jita nach Amarr vergleichen", startRisk: "Vor dem Transport Gatecamps prüfen", startJump: "Sprungziel in Reichweite des Capitals finden", startLocal: "Sehen, wer im Local ist", startWho: "Einen Piloten vor dem Kampf einschätzen",
      title: 'Cat\'s Eye: Karte und Navigation für EVE Online', lang: 'Sprache', open: 'Karte öffnen', guide: 'Anleitung',
      sub: 'Eine Karte. Jede Route. Ganz New Eden.',
      intro: 'Eine kostenlose Karte und Navigationshilfe für EVE Online. Karte, Routenplanung, das Risiko unterwegs, Sprungplanung für Capitals, Wurmloch-Abkürzungen und Marktdaten hängen in einem Fenster zusammen. Eine Route zeigt die Gatecamps und Roaming-Gangs auf ihr. Ein Sprungweg bevorzugt Systeme, in denen man andocken kann. Thera und Turnur bieten den kürzeren Weg, wenn es einen gibt, und vor dem Transport stehen die fünf Handelshubs nebeneinander. Füge eine Ladung ein, um sie zu den Preisen dieser Zentren zu schätzen; der Transportbericht vergleicht Risiko und Gewinn pro Sprung auf drei Routen.',
      dl: 'Desktop-App herunterladen', featH: 'Was es kann', more: 'In der Anleitung lesen',
      g: ['Karte und Routen', 'Intel und Kämpfe', 'Markt und Assets', 'Wurmlöcher'],
      f: ['Eine Route über Sprungtore planen', 'Gatecamps und Ganks prüfen', 'Live-Kills und Kämpfe', 'Sprungrouten für Capitals', 'Den Markt lesen', 'Gewinn pro Sprung', 'Gegenstandsschätzung', 'Transportbericht', 'Agenten finden', 'Zeichnen und geteilte Räume', 'Wurmloch-Kette', 'D-Scan und Local-Intel', 'Piloten-, Corp- und Allianzanalyse', 'Kampflog-Analyse', 'Assets und Wallet', 'Wurmloch-Nachschlagewerk und Sleeper-Seiten', 'Gank-Risikorechner', 'Die D-Scan-Seite', 'Die Systemkarte', 'Sektoraktivität'],
      getH: 'Web oder Desktop', web: 'Web', webP: 'Keine Installation. Die Killmail-Zahlen werden alle 3 Stunden neu berechnet.',
      desk: 'Desktop-App', deskP: 'Windows 10/11, macOS 13+ und Linux x64. Liest 90 Tage Killmails auf dem eigenen PC und startet auch offline. Nach der ersten Synchronisierung verwendet die Desktop-App die Killmail-Tageswerte erneut und lädt fehlende Tage nach.',
      strH: 'Für Streamer und YouTuber', strP: 'Nutzt du Cat\'s Eye im Stream oder im Video? Nimm dir Logos, ein Twitch-Panel, OBS-Overlays, ein Thumbnail-Abzeichen und eine Endkarte.',
      strDl: 'Paket herunterladen (zip)', strTerms: 'Dateien und Nutzungsbedingungen',
      adH: 'Werbung auf Cat\'s Eye', adP: 'Ein Banner mit 1200×200 erscheint unter der Karte und dem Markt. Banner und Link an evecatseye@gmail.com.'
    },
    es: {
      startH: "Pruébalo ya", startRoute: "Comparar rutas de Jita a Amarr", startRisk: "Comprobar las emboscadas antes del transporte", startJump: "Buscar un destino al alcance de una nave capital", startLocal: "Ver quién está en el local", startWho: "Evaluar a un piloto antes del combate",
      title: 'Cat\'s Eye: mapa y navegación para EVE Online', lang: 'Idioma', open: 'Abrir el mapa', guide: 'Guía',
      sub: 'Un mapa. Todas las rutas. Todo New Eden.',
      intro: 'Un mapa y navegador gratuito para EVE Online. El mapa, la planificación de rutas, el riesgo del camino, los saltos de capitales, los atajos por agujeros de gusano y los datos del mercado están conectados en una sola ventana. Una ruta muestra los gatecamps y gangs en roaming que hay en ella. Un camino de saltos prefiere sistemas donde se puede atracar. Thera y Turnur ofrecen el camino corto cuando lo hay, y los cinco hubs comerciales se comparan lado a lado antes de transportar. Pega una carga para tasarla con los precios de esos centros, y el informe de transporte compara el riesgo y la ganancia por salto de tres rutas.',
      dl: 'Descargar la app de escritorio', featH: 'Qué hace', more: 'Leer en la guía',
      g: ['Mapa y rutas', 'Intel y combates', 'Mercado y activos', 'Agujeros de gusano'],
      f: ['Planear una ruta por portales', 'Comprobar gatecamps y ganks', 'Muertes y combates en vivo', 'Rutas de salto para capitales', 'Leer el mercado', 'Beneficio por salto', 'Tasación de objetos', 'Informe de transporte', 'Buscar agentes', 'Dibujar y salas compartidas', 'Cadena de agujeros de gusano', 'D-scan e intel de local', 'Análisis de piloto, corp y alianza', 'Análisis del registro de combate', 'Tus activos y cartera', 'Referencia de agujeros de gusano y sitios de durmientes', 'Calculadora de riesgo de gankeo', 'La página de D-scan', 'La ficha del sistema', 'Actividad por sector'],
      getH: 'Web o escritorio', web: 'Web', webP: 'Nada que instalar. Las cifras de killmails se recalculan cada 3 horas.',
      desk: 'App de escritorio', deskP: 'Windows 10/11, macOS 13+ y Linux x64. Lee 90 días de killmails en tu PC y abre sin conexión. Tras la primera sincronización, la aplicación reutiliza los totales diarios de bajas y vuelve a descargar los días que faltan.',
      strH: 'Para streamers y youtubers', strP: '¿Usas Cat\'s Eye en directo o en un vídeo? Llévate los logos, un panel de Twitch, overlays para OBS, una insignia para miniaturas y una pantalla final.',
      strDl: 'Descargar el kit (zip)', strTerms: 'Archivos y condiciones de uso',
      adH: 'Anúnciate en Cat\'s Eye', adP: 'Un banner de 1200×200 aparece bajo el mapa y el mercado. Envía el banner y su enlace a evecatseye@gmail.com.'
    },
    fr: {
      startH: "Essayer tout de suite", startRoute: "Comparer les routes de Jita à Amarr", startRisk: "Repérer les embuscades avant le transport", startJump: "Trouver un relais à portée de saut du vaisseau capital", startLocal: "Voir qui est dans le local", startWho: "Évaluer un pilote avant le combat",
      title: 'Cat\'s Eye : carte et navigation pour EVE Online', lang: 'Langue', open: 'Ouvrir la carte', guide: 'Guide',
      sub: 'Une carte. Chaque itinéraire. Tout New Eden.',
      intro: 'Une carte et un outil de navigation gratuits pour EVE Online. La carte, le calcul d’itinéraire, le risque en chemin, les sauts de capitaux, les raccourcis par trous de ver et les données de marché sont reliés dans une seule fenêtre. Un itinéraire montre les gatecamps et les gangs en roaming sur son chemin. Un trajet de sauts préfère les systèmes où l’on peut docker. Thera et Turnur proposent le chemin court quand il existe, et les cinq hubs commerciaux se comparent côte à côte avant un transport. Collez une cargaison pour l’estimer aux prix de ces hubs, et le rapport de transport compare le risque et le profit par saut de trois routes.',
      dl: 'Télécharger l’app de bureau', featH: 'Ce qu’il fait', more: 'Lire dans le guide',
      g: ['Carte et itinéraires', 'Intel et combats', 'Marché et biens', 'Trous de ver'],
      f: ['Préparer un itinéraire par portails', 'Repérer les gatecamps et les ganks', 'Kills et combats en direct', 'Itinéraires de saut des capitaux', 'Lire le marché', 'Profit par saut', 'Estimation d’objets', 'Rapport de transport', 'Trouver des agents', 'Dessin et salons partagés', 'Chaîne de trous de ver', 'D-scan et intel du local', 'Analyse de pilote, corpo et alliance', 'Analyse du journal de combat', 'Vos biens et portefeuille', 'Référence des trous de ver et sites dormeurs', 'Calculateur de risque de gank', 'La page D-scan', 'La fiche du système', 'Activité des secteurs'],
      getH: 'Web ou bureau', web: 'Web', webP: 'Rien à installer. Les chiffres des killmails sont recalculés toutes les 3 heures.',
      desk: 'App de bureau', deskP: 'Windows 10/11, macOS 13+ et Linux x64. Lit 90 jours de killmails sur votre PC et s’ouvre hors ligne. Après la première synchronisation, l’application réutilise les bilans journaliers de killmails et récupère les jours manquants.',
      strH: 'Pour les streamers et youtubeurs', strP: 'Vous utilisez Cat\'s Eye en stream ou en vidéo ? Prenez les logos, un panneau Twitch, des overlays OBS, un badge de miniature et un écran de fin.',
      strDl: 'Télécharger le kit (zip)', strTerms: 'Fichiers et conditions d’utilisation',
      adH: 'Faire de la publicité sur Cat\'s Eye', adP: 'Une bannière 1200×200 s’affiche sous la carte et le marché. Envoyez la bannière et son lien à evecatseye@gmail.com.'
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
    var L = T[lang] || T.en, shot = lang === 'ko' ? 'ko' : 'en';
    document.documentElement.lang = lang;
    document.title = L.title;
    Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (el) {
      var k = el.getAttribute('data-t'); if (L[k] != null) el.textContent = L[k];
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-f]'), function (el) {
      var i = FEAT.indexOf(el.getAttribute('data-f')); if (i >= 0) el.textContent = L.f[i];
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-g]'), function (el) { el.textContent = L.g[+el.getAttribute('data-g')]; });
    Array.prototype.forEach.call(document.querySelectorAll('img[data-shot]'), function (el) {
      el.src = 'assets/guide/' + el.getAttribute('data-shot') + '-' + shot + '.webp';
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
