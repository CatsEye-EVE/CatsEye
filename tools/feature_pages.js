// Static, localized feature landing pages. Existing English pilot pages retain their editorial copy.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const LANGS = ['en','ko','ru','ja','de','es','fr'];
const NAMES = ['English','한국어','Русский','日本語','Deutsch','Español','Français'];
const PILOTS = ['route-planner','capital-jump-planner','gate-camp-checker','thera-turnur','market-hauling'];
const UI = [
 ['EVE Online tools','Open Cat’s Eye','User guide','How to use it','Related tools','Download','Official Discord','Independent fan-made tool; not endorsed by the EVE Online developer.','Data and limitations'],
 ['이브 온라인 올인원 도구','캣츠아이 실행','사용 가이드','사용 방법','관련 도구','다운로드','공식 디스코드','EVE Online 개발사의 공식 또는 인증 서비스가 아닌 팬 제작 도구입니다.','데이터와 한계'],
 ['Инструменты для EVE Online','Открыть Cat’s Eye','Руководство','Как пользоваться','Другие инструменты','Скачать','Официальный Discord','Независимый фанатский инструмент, не одобренный разработчиком EVE Online.','Данные и ограничения'],
 ['EVE Online（イブオンライン）ツール','Cat’s Eyeを開く','ユーザーガイド','使い方','関連ツール','ダウンロード','公式Discord','EVE Onlineの開発元とは無関係の非公式ファンツールです。','データと注意点'],
 ['Tools für EVE Online','Cat’s Eye öffnen','Anleitung','So funktioniert es','Weitere Tools','Download','Offizieller Discord','Unabhängiges Fan-Tool ohne Empfehlung des EVE Online-Entwicklers.','Daten und Grenzen'],
 ['Herramientas para EVE Online','Abrir Cat’s Eye','Guía de usuario','Cómo usarlo','Otras herramientas','Descargar','Discord oficial','Herramienta independiente de aficionados, sin respaldo del desarrollador de EVE Online.','Datos y limitaciones'],
 ['Outils pour EVE Online','Ouvrir Cat’s Eye','Guide utilisateur','Mode d’emploi','Outils associés','Télécharger','Discord officiel','Outil indépendant créé par des fans, non approuvé par le développeur d’EVE Online.','Données et limites']
];
// [slug, guide section(s), screenshot or empty, selected detail indexes, titles, unique summaries, page that opens only this tool]
// Details come from the corresponding maintained, translated user-guide section.
const TOOLS = [
 ['route-planner',['route','routex'],'route',[0,2,4,5],
 ['Route Planner','경로 계산기','Планировщик маршрутов','ルートプランナー','Routenplaner','Planificador de rutas','Planificateur d’itinéraires'],
 ['Compare shortest and safer gate routes, reorder waypoints and avoid dangerous systems before undocking.','최단 경로와 안전 우선 경로를 비교하고 경유지를 최적화하며 위험한 항성계를 회피하세요.','Сравнивайте короткие и более безопасные маршруты, меняйте порядок остановок и исключайте опасные системы.','最短ルートと安全優先ルートを比較し、経由地を並べ替え、危険な星系を回避できます。','Vergleiche kürzeste und sicherere Routen, optimiere Zwischenstopps und meide gefährliche Systeme.','Compara rutas cortas y más seguras, optimiza las paradas y evita sistemas peligrosos.','Comparez les trajets courts et plus sûrs, optimisez les étapes et évitez les systèmes dangereux.']],
 ['capital-jump-planner',['jump','jumpx'],'jump',[0,1,3,4],
 ['Capital Jump Planner','캡 점프 경로 계산기','Планировщик прыжков капиталов','キャピタルジャンププランナー','Capital-Sprungplaner','Planificador de saltos de capitales','Planificateur de sauts de capitaux'],
 ['Compare capital jump routes by ship class and Jump Drive Calibration, including stops with docking options.','함선 종류와 점프 드라이브 캘리브레이션 레벨에 따라 캡 점프 경로와 도킹 가능한 경유지를 비교하세요.','Сравнивайте маршруты капиталов с учётом класса корабля, Jump Drive Calibration и возможности докинга.','艦種とJump Drive Calibrationに応じて、ドッキング可能な経由地を含むジャンプルートを比較できます。','Vergleiche Sprungrouten nach Schiffsklasse und Jump Drive Calibration, auch mit Docking-Stopps.','Compara rutas de salto según la nave, Jump Drive Calibration y las opciones de atraque.','Comparez les routes de saut selon le vaisseau, Jump Drive Calibration et les possibilités de dock.']],
 ['gate-camp-checker',['camps'],'kills',[0,1,2,3,5],
 ['Gate Camp Checker','게이트 캠프 확인','Проверка гейткемпов','ゲートキャンプ確認','Gatecamp-Checker','Detector de gatecamps','Détecteur de gatecamps'],
 ['Run a gate camp check on your route: recent gate kills, likely gatecamps and highsec ganks. A lack of warnings does not mean the route is safe.','이동 경로의 최근 게이트 킬, 의심 게캠과 하이섹 퍽치기를 확인하세요. 경고가 없어도 안전을 보장하지 않습니다.','Проверяйте недавние киллы у гейтов, возможные кемпы и ганки в хайсеке. Отсутствие предупреждения не означает безопасность.','ルート上のゲートキル、キャンプの可能性、ハイセクのガンクを確認できます。警告がなくても安全とは限りません。','Prüfe Gate-Kills, vermutete Camps und Highsec-Ganks entlang deiner Route. Keine Warnung bedeutet keine Sicherheitsgarantie.','Revisa muertes en portales, posibles gatecamps y ganks en alta seguridad. La ausencia de avisos no garantiza seguridad.','Vérifiez les kills aux portails, les camps possibles et les ganks en highsec. L’absence d’alerte ne garantit pas la sécurité.']],
 ['thera-turnur',['routex'],'route',[],
 ['Thera & Turnur Route Planner','테라·터너 웜홀 경로','Маршруты через Теру и Турнур','Thera・Turnur経由ルート','Thera- und Turnur-Routenplaner','Rutas por Thera y Turnur','Itinéraires via Thera et Turnur'],
 ['Find possible wormhole shortcuts through Thera and Turnur using EvE-Scout connections. Check ship size and the current connection before travel.','EvE-Scout 연결 정보를 활용해 테라·터너 지름길을 찾고 함선 크기와 현재 웜홀 상태를 확인하세요.','Ищите короткие пути через Теру и Турнур по данным EvE-Scout. Перед вылетом проверьте размер корабля и состояние прохода.','EvE-Scoutの接続情報を使ってTheraとTurnur経由の近道を探し、艦のサイズと接続状況を確認できます。','Finde Abkürzungen über Thera und Turnur mit EvE-Scout-Daten. Prüfe Schiffsgröße und die aktuelle Verbindung.','Busca atajos por Thera y Turnur con los datos de EvE-Scout. Comprueba el tamaño de la nave y el estado de la conexión.','Trouvez des raccourcis via Thera et Turnur grâce à EvE-Scout. Vérifiez la taille du vaisseau et l’état de la connexion.']],
 ['market-hauling',['market','haul'],'market',[3,4,5,7],
 ['Market & Hauling Tool','시세·운송 수익 계산기','Рынок и прибыль от перевозок','相場・輸送利益計算','Markt- und Hauling-Tool','Mercado y transporte','Marché et transport'],
 ['Compare five trade hubs, order-book depth, fees and hauling profit per jump before buying cargo.','5대 거래 허브의 시세, 주문 깊이, 수수료와 점프당 운송 수익을 비교하세요.','Сравнивайте пять торговых хабов, глубину стакана, комиссии и прибыль за прыжок до закупки груза.','5つの主要交易拠点の相場、注文の厚み、手数料、ジャンプあたりの輸送利益を比較できます。','Vergleiche fünf Handelszentren, Orderbuchtiefe, Gebühren und Transportgewinn pro Sprung.','Compara cinco centros comerciales, profundidad de órdenes, comisiones y beneficio de transporte por salto.','Comparez cinq hubs, la profondeur du carnet, les frais et le profit de transport par saut.']],
 ["item-appraisal",["ap"],"ap",[0,1,2,3,4,5],
 ["Item Appraisal","아이템 감정","Оценка предметов","アイテム査定","Gegenstandsschätzung","Tasación de objetos","Estimation d’objets"],
 ["Paste an inventory, cargo scan or fit and get its buy, split and sell value in Jita, Amarr, Dodixie, Rens or Hek, its reprocessed minerals and the cheapest compressed ore. Share the result as a link.","인벤토리, 화물 스캔, 피팅을 붙여 넣으면 지타·아마르·도딕시·렌스·헤크의 바이가, 중간가, 셀가 합계와 재처리 결과, 가장 싼 압축 광석을 계산합니다. 결과는 링크로 공유하세요.","Вставьте инвентарь, скан груза или фит и получите стоимость по покупке, середине и продаже в Жите, Амарре, Додикси, Ренсе или Хеке, итог переработки и самую дешёвую сжатую руду. Результатом можно поделиться по ссылке.","インベントリ、カーゴスキャン、フィットを貼り付けると、ジタ・アマー・ドディキシー・レンス・ヘクの買値・中間値・売値の合計、再処理の結果、最安の圧縮鉱石を計算します。結果はリンクで共有できます。","Füge Inventar, Frachtscan oder Fitting ein und sieh Kauf-, Mittel- und Verkaufswert in Jita, Amarr, Dodixie, Rens oder Hek, die Aufbereitung und das günstigste komprimierte Erz. Das Ergebnis lässt sich als Link teilen.","Pega un inventario, un escaneo de carga o un ajuste y obtén su valor de compra, medio y venta en Jita, Amarr, Dodixie, Rens o Hek, el reprocesado y la mena comprimida más barata. Comparte el resultado con un enlace.","Collez un inventaire, un scan de cargaison ou un fit et obtenez sa valeur d’achat, médiane et de vente à Jita, Amarr, Dodixie, Rens ou Hek, le retraitement et le minerai compressé le moins cher. Partagez le résultat par un lien."],"appraisal.html"],
 ["hauling-report",["trip"],"trip",[0,1,2,3,4],
 ["Hauling Risk Report","운송 위험 보고서","Отчёт о риске перевозки","輸送リスクレポート","Transportrisiko-Bericht","Informe de riesgo de transporte","Rapport de risque de transport"],
 ["Compare the shortest, safer and jump drive routes for one load: jumps, danger signs from the last hour, usual kills by hour, gank incentive and profit per jump. Missing data is named, not guessed.","화물 하나를 두고 최단, 안전 우선, 점프 드라이브 경로를 비교합니다. 점프 수, 최근 1시간 위험 징후, 시간대별 평소 킬, 퍽치기 유인, 점프당 수익을 보여 주고, 부족한 자료는 추측하지 않고 표시합니다.","Сравните для одного груза кратчайший, более безопасный и прыжковый маршруты: прыжки, признаки опасности за час, обычные киллы по часам, выгоду ганка и прибыль за прыжок. Недостающие данные названы, а не додуманы.","1つの貨物について、最短、安全優先、ジャンプドライブのルートを比べます。ジャンプ数、直近1時間の危険の兆候、時間帯別の普段のキル、ガンクの誘因、ジャンプあたりの利益を示し、足りないデータは推測せずに明記します。","Vergleiche für eine Ladung die kürzeste, die sicherere und die Sprungantriebsroute: Sprünge, Gefahrenzeichen der letzten Stunde, übliche Kills nach Uhrzeit, Anreiz für Ganker und Gewinn pro Sprung. Fehlende Daten werden genannt, nicht geraten.","Compara para una carga la ruta más corta, la más segura y la de motor de salto: saltos, señales de peligro de la última hora, bajas habituales por hora, incentivo para gankearte y beneficio por salto. Los datos que faltan se indican, no se inventan.","Comparez pour une cargaison la route la plus courte, la plus sûre et celle au moteur de saut : sauts, signes de danger de la dernière heure, kills habituels par heure, intérêt à vous ganker et profit par saut. Les données manquantes sont signalées, pas devinées."]],
 ["gank-calculator",["gank"],"gank",[0,1,2,4,6,7],
 ["Gank Risk Calculator","퍽치기 위험도 계산기","Калькулятор риска ганка","ガンク危険度計算機","Gank-Risikorechner","Calculadora de riesgo de gankeo","Calculateur de risque de gank"],
 ["Paste a fit and cargo to see its EHP, how many gank ships each highsec security level takes before CONCORD arrives, and whether the expected drop pays for them.","피팅과 화물을 붙여 넣으면 EHP, 콩코드가 오기 전 하이섹 보안 등급별로 필요한 퍽치기(갱킹) 함선 수, 예상 드롭이 그 비용을 넘는지 계산합니다.","Вставьте фит и груз и узнайте EHP, сколько кораблей нужно гангерам до прибытия CONCORD при каждом уровне безопасности хайсека и окупит ли их ожидаемый дроп.","フィットと貨物を貼り付けると、EHP、CONCORD到着までにハイセクの各セキュリティで必要なガンク艦の数、予想ドロップがその費用に見合うかを計算します。","Füge Fitting und Fracht ein: EHP, nötige Gank-Schiffe je Highsec-Sicherheitsstufe bis zum Eintreffen von CONCORD und ob sich der erwartete Drop dafür lohnt.","Pega un ajuste y su carga para ver su EHP, cuántas naves de gankeo hacen falta en cada nivel de highsec antes de que llegue CONCORD y si el botín esperado las paga.","Collez un fit et sa cargaison pour voir ses EHP, combien de vaisseaux de gank il faut à chaque niveau de sécurité highsec avant l’arrivée de CONCORD, et si le butin attendu les rembourse."],"gank.html"],
 ['wormhole-mapper',['chain','chainsig','chainedit'],'chain',[0,1,2,3,5],
 ['Wormhole Mapper','웜홀 체인 매핑','Карта цепочки червоточин','ワームホールマッパー','Wurmloch-Mapper','Mapa de agujeros de gusano','Cartographie des trous de ver'],
 ['Build a wormhole chain with signatures, statics, mass and lifetime notes. Export important chains; the chain map is in alpha.','시그니처, 스태틱, 질량과 수명 정보를 웜홀 체인에 기록하세요. 알파 단계 기능이므로 중요한 체인은 내보내기로 보관하세요.','Создавайте цепочки с сигнатурами, статиками, массой и сроком жизни. Экспортируйте важные цепочки: функция в альфе.','シグネチャ、スタティック、質量、寿命を記録したチェーンを作成できます。アルファ版なので重要なチェーンはエクスポートしてください。','Erstelle Wurmlochketten mit Signaturen, Statics, Masse und Lebensdauer. Exportiere wichtige Ketten; die Funktion ist im Alpha-Stadium.','Crea cadenas con firmas, estáticos, masa y vida restante. Exporta las importantes: la función está en alfa.','Construisez des chaînes avec signatures, statics, masse et durée de vie. Exportez les chaînes importantes : la fonction est en alpha.']],
 ['wormhole-sites',['whref'],'whsites',[0,1,2,3,4],
 ['Wormhole Sleeper Site Guide','웜홀 슬리퍼 사이트 가이드','Справочник сайтов слиперов в червоточинах','ワームホール スリーパーサイト早見表','Sleeper-Seiten-Guide für Wurmlöcher','Guía de sitios de durmientes en agujeros de gusano','Guide des sites dormeurs en trou de ver'],
 ['Look up sleeper waves, triggers, blue loot and gas or ore value for every C1–C6 site, plus wormhole effects, statics and jump distance by mass. The community Wormhole Site Guide sheet is credited as the source.','C1~C6 사이트마다 슬리퍼 웨이브, 트리거, 블루 룻, 가스·광석 가치를 찾아보고 웜홀 이펙트, 스태틱, 질량별 점프 거리도 확인하세요. 커뮤니티 시트 Wormhole Site Guide를 출처로 표기합니다.','Волны слиперов, триггеры, синий лут и стоимость газа или руды для каждого сайта C1–C6, а также эффекты червоточин, статики и дальность прыжка по массе. Источник — общественная таблица Wormhole Site Guide.','C1〜C6の各サイトのスリーパーのウェーブ、トリガー、ブルールート、ガス・鉱石の価値と、ワームホール効果、固定接続、質量別ジャンプ距離を調べられます。出典はコミュニティのシートWormhole Site Guideです。','Sleeper-Wellen, Trigger, Blue Loot sowie Gas- und Erzwert jeder C1–C6-Seite nachschlagen, dazu Wurmloch-Effekte, Statics und Sprungabstand nach Masse. Quelle: das Community-Sheet Wormhole Site Guide.','Consulta las oleadas de durmientes, los disparadores, el botín azul y el valor del gas o mineral de cada sitio C1–C6, además de efectos, estáticos y distancia de salto por masa. Fuente: la hoja comunitaria Wormhole Site Guide.','Consultez les vagues de dormeurs, les déclencheurs, le butin bleu et la valeur du gaz ou du minerai de chaque site C1–C6, ainsi que les effets, statiques et distances de saut selon la masse. Source : la feuille communautaire Wormhole Site Guide.'],'wormholes.html'],
 ['dscan',['dscan'],'dscan',[0,1,2,3,4],
 ['D-Scan Analyzer','디스캔 분석기','Анализатор D-скана','Dスキャン分析ツール','D-Scan-Analyse','Analizador de D-scan','Analyseur D-scan'],
 ['Paste directional scanner results to group ships by distance or hull class and flag notable ship types. The pasted scan is processed on your device.','방향성 스캐너 결과를 붙여 넣어 거리·함급별로 분류하고 주의할 함선을 확인하세요. 스캔 내용은 기기에서 처리됩니다.','Вставьте результаты направленного сканера для группировки по дистанции и классу корабля. Данные скана обрабатываются на устройстве.','指向性スキャンを貼り付け、距離や艦種ごとに分類し、注意すべき艦を確認できます。スキャンは端末内で処理されます。','Füge D-Scan-Ergebnisse ein, gruppiere Schiffe nach Entfernung oder Klasse und erkenne auffällige Schiffstypen. Die Verarbeitung erfolgt lokal.','Pega el escaneo direccional para agrupar naves por distancia o clase. El escaneo se procesa en tu dispositivo.','Collez un scan directionnel pour regrouper les vaisseaux par distance ou classe. Le scan est traité sur votre appareil.'],'../d/'],
 ['local-intel',['intel','threat'],'',[0,1,2,3,4],
 ['Local Intel Tool','로컬 인텔 분석기','Анализ локального чата','ローカルインテル分析','Local-Intel-Tool','Herramienta de intel local','Outil d’intel du local'],
 ['Paste a local member list to group pilots by alliance or corporation and review recent kill activity. With the EVE login, the threat check shows who is dangerous and who flies together. Not live positions.','로컬 인원 목록을 붙여 넣어 얼라이언스·콥별로 묶고 최근 킬 활동을 확인하세요. EVE로 로그인하면 위협 분석으로 누가 위험하고 누가 함께 다니는지도 알 수 있습니다. 현재 위치를 추적하는 기능은 아닙니다.','Вставьте список пилотов локала, чтобы сгруппировать их по альянсам и корпорациям и проверить недавние киллы. После входа через EVE оценка угроз покажет, кто опасен и кто летает вместе. Это не отслеживание позиции в реальном времени.','ローカルのメンバーリストを貼り付け、アライアンスやコーポごとの人数と最近のキル活動を確認できます。EVEでログインすると、脅威分析で危険な人と一緒に動く人もわかります。現在位置を示す機能ではありません。','Füge die Local-Liste ein, gruppiere Piloten nach Allianz oder Corporation und prüfe jüngste Kills. Mit EVE-Anmeldung zeigt der Bedrohungscheck, wer gefährlich ist und wer zusammen fliegt. Das zeigt keine Live-Positionen.','Pega la lista del local para agrupar pilotos por alianza o corporación y revisar actividad reciente. Con la sesión de EVE, el análisis de amenazas muestra quién es peligroso y quién vuela junto. No rastrea posiciones en directo.','Collez la liste du local pour regrouper les pilotes par alliance ou corporation et consulter les kills récents. Avec la connexion EVE, l’analyse des menaces montre qui est dangereux et qui vole ensemble. Ce ne sont pas des positions en direct.'],'../d/'],
 ['opponent-analysis',['opi','opirole','opgrp'],'opi',[0,1,2,3,5,6],
 ['Pilot, Corp & Alliance Analysis','파일럿·콥·얼라 분석','Анализ пилота, корпорации и альянса','パイロット・コープ・アライアンス分析','Piloten-, Corp- und Allianzanalyse','Análisis de piloto, corporación y alianza','Analyse de pilote, corporation et alliance'],
 ['Look up a pilot, corporation or alliance before a fight: danger, active hours, usual ships, lost fits and likely alts, or when, where and in what a group fights and its main doctrines. ISK donors see more doctrines and the likely FCs. From public killmails. EVE login needed.','싸우기 전에 파일럿, 콥, 얼라이언스를 분석하세요. 공개 킬메일로 파일럿의 위험도, 활동 시간, 주력 함선, 피팅, 알트 추정 캐릭터를, 콥과 얼라의 활동 시간, 주요 교전 성계, 주력 함선, 주요 독트린을 보여 줍니다. ISK 후원자는 더 많은 독트린과 유력 FC도 봅니다. EVE 로그인이 필요합니다.','Изучите пилота, корпорацию или альянс перед боем: опасность, время активности, обычные корабли, потерянные фиты и вероятные альты, а у группы — когда, где и на чём она воюет и её основные доктрины. Пожертвовавшие ISK видят больше доктрин и вероятных FC. По публичным киллмейлам. Нужен вход через EVE.','戦う前にパイロット、コーポ、アライアンスを分析できます。公開キルメールから、パイロットの危険度、活動時間、よく乗る艦船、失ったフィット、サブと思われるキャラクターを、グループの活動時間、戦う場所、よく乗る艦船、主要ドクトリンを表示します。ISKを寄付した方はさらに多くのドクトリンと有力FCを見られます。EVEログインが必要です。','Prüfe vor dem Kampf einen Piloten, eine Corporation oder Allianz: Gefahr, aktive Zeiten, übliche Schiffe, verlorene Fittings und wahrscheinliche Twinks, bei Gruppen wann, wo und womit sie kämpfen, samt Hauptdoktrinen. ISK-Spender sehen mehr Doktrinen und wahrscheinliche FCs. Aus öffentlichen Killmails. EVE-Anmeldung nötig.','Consulta un piloto, una corporación o una alianza antes del combate: peligro, horas de actividad, naves habituales, fits perdidos y posibles alts, o cuándo, dónde y en qué combate un grupo y sus doctrinas principales. Quienes donan ISK ven más doctrinas y los posibles FC. Según killmails públicos. Requiere sesión de EVE.','Étudiez un pilote, une corporation ou une alliance avant le combat : danger, heures d’activité, vaisseaux habituels, fits perdus et alts probables, ou quand, où et avec quoi un groupe se bat, et ses doctrines principales. Les donateurs d’ISK voient plus de doctrines et les FC probables. D’après les killmails publics. Connexion EVE requise.']],
 ['combat-log-analyzer',['pvp','report'],'combat',[0,1,2,3,4,5],
 ['Combat Log Analyzer','전투 로그 분석기','Анализатор боевых логов','戦闘ログ分析','Kampflog-Analyse','Analizador de registros de combate','Analyseur de journaux de combat'],
 ['Review damage dealt and received, DPS, weapon hit quality, opponents and remote repairs using your EVE game logs. Files stay on your device.','EVE 전투 로그에서 가한 피해와 받은 피해, DPS, 명중 품질, 상대 함선과 원격 수리를 분석하세요. 로그 파일은 기기 밖으로 전송되지 않습니다.','Разбирайте нанесённый и полученный урон, DPS, качество попаданий, противников и удалённый ремонт по игровым логам. Файлы остаются на устройстве.','ゲームログから与ダメージ、被ダメージ、DPS、命中品質、相手艦、リモート修理を分析できます。ファイルは端末内に留まります。','Analysiere aus Spiellogs Schaden, DPS, Trefferqualität, Gegner und Remote-Reparaturen. Die Dateien bleiben auf deinem Gerät.','Analiza daño infligido y recibido, DPS, calidad de impactos, adversarios y reparaciones remotas. Los archivos permanecen en tu dispositivo.','Analysez dégâts infligés et reçus, DPS, qualité des tirs, adversaires et réparations à distance. Les fichiers restent sur votre appareil.']],
 ['asset-manager',['assets','ledger'],'',[0,1,2,3,4,5],
 ['Multi-character Asset Manager','다계정 자산 관리','Управление имуществом персонажей','複数キャラクター資産管理','Asset-Verwaltung für mehrere Charaktere','Gestor de activos de personajes','Gestionnaire de biens multicaractères'],
 ['Review character assets, wallet balances, transactions and contracts in one place with separately approved EVE login permissions.','EVE 로그인에서 별도 권한을 승인해 여러 캐릭터의 자산, 지갑, 거래 내역과 계약을 한곳에서 확인하세요.','Просматривайте имущество, кошельки, сделки и контракты нескольких персонажей после отдельного разрешения EVE.','EVEログインで個別の権限を承認し、複数キャラクターの資産、ウォレット、取引、契約を確認できます。','Prüfe Assets, Wallets, Transaktionen und Verträge mehrerer Charaktere mit separat genehmigten EVE-Berechtigungen.','Consulta activos, carteras, transacciones y contratos de varios personajes con permisos de EVE aprobados por separado.','Consultez biens, portefeuilles, transactions et contrats de plusieurs personnages avec les autorisations EVE correspondantes.']],
 ['agent-finder',['agents'],'agents',[0,1,2],
 ['Agent Finder','미션 에이전트 찾기','Поиск агентов','エージェント検索','Agenten-Finder','Buscador de agentes','Recherche d’agents'],
 ['Find mission agents by level, division, faction, corporation and security space. Compare nearby NPC stations and LP stores.','레벨, 부서, 팩션, 콥, 시큐리티 조건으로 미션 에이전트와 가까운 NPC 스테이션·LP 상점을 찾으세요.','Ищите агентов по уровню, отделу, фракции, корпорации и безопасности пространства. Сравнивайте ближайшие NPC-станции и LP-магазины.','レベル、部門、勢力、コーポ、セキュリティでミッションエージェントや近くのNPCステーション、LPストアを検索できます。','Finde Missionsagenten nach Level, Abteilung, Fraktion, Corporation und Sicherheitsstatus sowie nahe NPC-Stationen und LP-Stores.','Busca agentes de misión por nivel, división, facción, corporación y seguridad. Compara estaciones NPC y tiendas LP cercanas.','Trouvez les agents par niveau, division, faction, corporation et sécurité. Comparez stations PNJ et boutiques LP proches.']],
 ['sovereignty-map',['modes','system'],'modes',[0,1,3,4],
 ['Sovereignty & Faction Warfare Map','소버린티·팩션워페어 지도','Карта суверенитета и фракционных войн','領有権・勢力戦マップ','Souveränitäts- und Faction-Warfare-Karte','Mapa de soberanía y guerra de facciones','Carte de souveraineté et de guerre de factions'],
 ['Explore New Eden sovereignty, coalition groupings, security status, faction warfare and recent kill activity on the interactive map.','뉴에덴의 소버린티, 콜리션, 시큐리티, 팩션워페어와 최근 킬 활동을 지도에서 살펴보세요.','Изучайте суверенитет, коалиции, безопасность, фракционные войны и недавние киллы на интерактивной карте Нового Эдема.','ニューヘイデンの領有権、連合、セキュリティ、勢力戦、最近のキル活動をインタラクティブなマップで確認できます。','Erkunde Souveränität, Koalitionen, Sicherheitsstatus, Faction Warfare und jüngste Kills auf der interaktiven Karte.','Explora soberanía, coaliciones, seguridad, guerra de facciones y muertes recientes en el mapa interactivo.','Explorez souveraineté, coalitions, sécurité, guerre de factions et kills récents sur la carte interactive.']],
 ['lp-store-calculator',['lp'],'lp',[0,1,2,3,4],
 ['LP Store Calculator','LP 상점 계산기','Калькулятор LP-магазина','LPストア計算機','LP-Store-Rechner','Calculadora de tienda de PL','Calculateur de boutique PL'],
 ['See which loyalty point offers leave the most ISK per LP after items, materials, taxes and fees, and which NPC corporation’s missions pay best. Prices come from real trades, not from asking prices nobody pays.','LP를 어떤 품목으로 바꿔야 1 LP당 ISK가 가장 많이 남는지, 어느 NPC 콥의 미션이 가장 돈이 되는지 계산합니다. 교환 아이템, 재료, 세금과 수수료를 빼고, 호가가 아니라 실제 거래된 가격으로 비교합니다.','Узнайте, какие предложения LP-магазина дают больше всего ISK за LP после вычета предметов, материалов, налогов и комиссий и миссии какой NPC-корпорации выгоднее. Цены взяты из реальных сделок, а не из ордеров, по которым никто не покупает.','LPをどの品目に替えれば1 LPあたりのISKが最も多く残るか、どのNPCコープのミッションが最も稼げるかを計算します。交換アイテム、材料、税金、手数料を引き、提示価格ではなく実際の取引価格で比べます。','Sieh, welche Angebote im LP-Store nach Gegenständen, Material, Steuern und Gebühren am meisten ISK pro LP bringen und welche NPC-Corporation die lohnendsten Missionen hat. Die Preise stammen aus echten Käufen, nicht aus Wunschpreisen.','Descubre qué ofertas de la tienda de puntos de lealtad dejan más ISK por PL tras descontar objetos, materiales, impuestos y comisiones, y qué corporación NPC tiene las misiones más rentables. Los precios salen de compras reales.','Voyez quelles offres de la boutique de points de loyauté rapportent le plus d’ISK par PL une fois déduits objets, matériaux, taxes et frais, et quelle corporation PNJ a les missions les plus rentables. Les prix viennent de ventes réelles.']],
 ['pi-calculator',['pi'],'pi',[0,1,2,3,4,5],
 ['PI Profit Calculator','PI 행성 산업 수익 계산기','Калькулятор прибыли ПИ','PI惑星開発 利益計算機','PI-Gewinnrechner','Calculadora de beneficios de PI','Calculateur de profit PI'],
 ['Compare what every planetary industry product from P1 to P4 earns per day, with your skills, customs tax, trade hub and hauling cost. Enter a system or J number to see what its planets can make.','행성 산업(PI) 품목 P1~P4의 하루 수익을 내 스킬, 세관세, 거래 허브, 운송비까지 넣어 비교합니다. 항성계 이름이나 J번호를 넣으면 그곳 행성으로 만들 수 있는 품목만 보여 줍니다.','Сравните дневную прибыль каждого продукта планетарного производства от P1 до P4 с учётом ваших навыков, таможни, хаба и перевозки. Введите систему или J-номер и узнайте, что можно делать на её планетах.','惑星開発（PI）のP1からP4まで、全品目の1日の利益を、自分のスキル、関税、取引ハブ、輸送費を入れて比べられます。星系名かJ番号を入れると、その惑星で作れる品目だけが出ます。','Vergleiche den Tagesgewinn aller Produkte der Planeteninteraktion von P1 bis P4 mit deinen Skills, Zoll, Hub und Transportkosten. Gib ein System oder eine J-Nummer ein und sieh, was die Planeten dort hergeben.','Compara lo que gana al día cada producto de industria planetaria, de P1 a P4, con tus habilidades, la aduana, el centro comercial y el transporte. Escribe un sistema o número J para ver qué pueden producir sus planetas.','Comparez le gain par jour de chaque produit d’industrie planétaire, de P1 à P4, avec vos compétences, la douane, le hub et le transport. Saisissez un système ou un numéro J pour voir ce que ses planètes produisent.'],'pi.html'],
 ['reprocessing-calculator',['refine'],'re',[0,1,2,3],
 ['Reprocessing & Compressed Ore Calculator','재처리·압축 광석 계산기','Калькулятор переработки и сжатой руды','再処理・圧縮鉱石計算機','Aufbereitungs- und Erzrechner','Calculadora de reprocesado y mineral comprimido','Calculateur de retraitement et de minerai compressé'],
 ['Find out for every item whether selling it or reprocessing it pays more, with your skills, structure, rigs and tax, and which compressed ore gives the minerals you need for the least ISK.','품목마다 그냥 파는 것과 재처리해서 파는 것 중 어느 쪽이 이득인지 내 스킬, 시설, 리그, 세금으로 계산하고, 필요한 미네랄을 가장 싸게 채우는 압축 광석 조합을 찾아 줍니다.','Узнайте для каждого предмета, что выгоднее: продать или переработать, с учётом навыков, сооружения, ригов и налога, и какая сжатая руда даст нужные минералы дешевле всего.','品目ごとに、そのまま売るのと再処理して売るのとどちらが得かを、自分のスキル、施設、リグ、税で計算します。必要なミネラルを最も安くそろえる圧縮鉱石の組み合わせも出します。','Finde für jeden Gegenstand heraus, ob Verkaufen oder Aufbereiten mehr bringt, mit deinen Skills, Anlage, Rigs und Steuer, und welches komprimierte Erz die nötigen Mineralien am günstigsten liefert.','Averigua, objeto por objeto, si renta más venderlo o reprocesarlo con tus habilidades, estructura, rigs e impuesto, y qué mineral comprimido te da los minerales que necesitas por menos ISK.','Voyez pour chaque objet s’il vaut mieux le vendre ou le retraiter, avec vos compétences, la structure, les rigs et la taxe, et quel minerai compressé fournit les minéraux voulus au plus bas prix.']],
 ['battle-report',['report','fights'],'',[0,1,2,3,4,5],
 ['Battle Report Tool','전투 리포트 만들기','Отчёты о боях','戦闘レポート作成','Kampfbericht-Tool','Informes de combate','Rapports de combat'],
 ['Turn a fight into a report: both sides’ losses in ISK, ships by class, damage ranking and final blows, from zKillboard killmails or your own game log. Share it as a link or a picture.','전투 하나를 보고서로 만듭니다. zKillboard 킬메일이나 내 게임로그로 양쪽의 ISK 손실, 함급별 척수, 피해 순위, 막타를 비교하고 링크나 그림으로 공유하세요.','Превратите бой в отчёт: потери сторон в ISK, корабли по классам, рейтинг урона и последние удары — по килмейлам zKillboard или вашему игровому логу. Делитесь ссылкой или картинкой.','1つの戦闘をレポートにします。zKillboardのキルメールか自分のゲームログから、双方のISK損失、艦種ごとの隻数、ダメージ順位、最後の一撃を比べ、リンクや画像で共有できます。','Mach aus einem Kampf einen Bericht: Verluste beider Seiten in ISK, Schiffe nach Klasse, Schadensrangliste und Todesstöße, aus zKillboard-Killmails oder deinem Spiel-Log. Teilen per Link oder Bild.','Convierte un combate en un informe: pérdidas de ambos bandos en ISK, naves por clase, daño y golpes finales, con los killmails de zKillboard o tu registro de juego. Compártelo como enlace o imagen.','Transformez un combat en rapport : pertes des deux camps en ISK, vaisseaux par classe, dégâts et coups fatals, d’après les killmails de zKillboard ou votre journal. Partagez-le en lien ou en image.']]
];
// Pages with the route check on them (tools/route-check.js, its texts in route-check-text.js): a form that works at once.
const CHECK = {'gate-camp-checker':'route','route-planner':'route','capital-jump-planner':'jump'};
const esc = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rel = (slug,l) => 'tools/' + (slug ? slug + '/' : '') + (l === 'en' ? '' : l + '/');
// Keep the official trademark; add established local spellings and natural local word order.
const GAME = ['EVE Online','이브 온라인','EVE Online','EVE Online','EVE Online','EVE Online','EVE Online'];
const TAGLINE = [
 'All-in-One Tool for EVE Online',
 '이브 온라인(EVE Online) 올인원 도구',
 'Универсальный инструмент для EVE Online (Ева онлайн)',
 'EVE Online（イブオンライン）向けオールインワンツール',
 'All-in-One-Tool für EVE Online',
 'Herramienta todo en uno para EVE Online',
 'Outil tout-en-un pour EVE Online'
];
// what a search result says about the list of tools
const HUB = [
 'Every free Cat’s Eye tool on one page: route planner, gate camp checker, capital jumps, wormhole mapper, d-scan, pilot analysis, LP, PI and gank calculators.',
 '경로 계산기, 게이트 캠프 확인, 캡 점프, 웜홀 매핑, 디스캔, 파일럿 분석, LP·PI·퍽치기 계산기까지 캣츠아이의 무료 도구를 한곳에 모았습니다.',
 'Все бесплатные инструменты Cat’s Eye: маршруты, гейткемпы, прыжки капиталов, червоточины, д-скан, анализ пилотов, расчёт LP, ПИ и ганка.',
 'ルート計算、ゲートキャンプ確認、キャピタルジャンプ、ワームホールマップ、Dスキャン、パイロット分析、LP・PI・ガンク計算機まで、Cat’s Eyeの無料ツールの一覧です。',
 'Alle kostenlosen Cat’s-Eye-Tools: Routenplaner, Gatecamps, Capital-Sprünge, Wurmlöcher, D-Scan, Pilotenanalyse sowie Rechner für LP, PI und Ganks.',
 'Todas las herramientas gratuitas de Cat’s Eye: rutas, gatecamps, saltos de capitales, agujeros de gusano, d-scan, análisis de pilotos, PL, PI y ganks.',
 'Tous les outils gratuits de Cat’s Eye : itinéraires, gatecamps, sauts de capitaux, trous de ver, d-scan, analyse de pilotes, calculs PL, PI et gank.'
];
const title = (topic,i) => {
 const n=topic[4][i];
 return [GAME[0]+' '+n,GAME[1]+' '+n,n+' для EVE Online','EVE Online '+n,n+' für EVE Online',n+' para EVE Online',n+' pour EVE Online'][i];
};
// What a page title adds behind the page's name, in the order of LANGS. Bing calls short titles out, so a name that is
// already long enough adds nothing (''). tests/feature-pages.test.js holds the limits.
const MORE = {
 '':['routes, market, wormholes and PvP','경로·시세·웜홀·PvP','маршруты, рынок, червоточины','ルート・市場・PvP','Routen, Markt, Wurmlöcher und PvP','rutas, mercado y PvP','itinéraires, marché et PvP'],
 start:['map basics and first agent','지도와 첫 미션','карта и первый агент','','Karte und erster Agent','el mapa y tu primer agente','carte et premier agent'],
 routes:['gate camps, capital jumps','게이트 캠프와 퍽치기 확인','кемпы и ганки','ゲートキャンプとガンク','Gatecamps und Ganks','gatecamps y gankeos','gatecamps et ganks'],
 wormholes:['chains and Sleeper sites','체인 매핑과 슬리퍼 사이트','цепочки и слиперы','チェーンとスリーパー','Ketten und Sleeper','',''],
 trade:['prices, appraisal and assets','시세 비교와 아이템 감정','цены и оценка предметов','相場比較とアイテム査定','Preise, Beute und Assets','precios, tasación y activos','prix, estimation et biens'],
 intel:['d-scan, local and combat logs','디스캔·로컬·전투 로그 분석','D-скан, локал и боевые логи','Dスキャンと戦闘ログ','D-Scan, Local, Kampflogs','D-scan, local y killmails','D-scan, local, killmails'],
 industry:['planets and reprocessing','행성 수익과 재처리 계산','планеты и переработка','惑星の利益と再処理の計算','Planeten und Aufbereitung','planetas y reprocesado','planètes et retraitement'],
 'route-planner':['','최단 경로와 하이섹 경로','короче или безопаснее','最短とハイセク優先','kurz oder durchs Highsec','cortas o más seguras',''],
 'capital-jump-planner':['','점프 거리와 피로도','','','Reichweite & Fatigue','',''],
 'gate-camp-checker':['','경로별 게이트 킬과 퍽치기','киллы по маршруту','ルート上のキルを調べる','Kills auf deiner Route','bajas en tu ruta',''],
 'thera-turnur':['','지름길 찾기','','','','',''],
 'market-hauling':['','5대 거래 허브 비교','','5大交易拠点を比較','','beneficio por salto','profit par saut'],
 'hauling-report':['compare routes for a load','화물별 경로 비교','','貨物ごとにルート比較','','',''],
 'gank-calculator':['','','EHP, груз и CONCORD','','','',''],
 'wormhole-mapper':['signatures, mass and statics','시그니처·질량·스태틱 기록','','シグネチャと質量を記録','Signaturen und Masse','',''],
 'wormhole-sites':['','웨이브와 블루 룻','','','','',''],
 dscan:['ships by class and range','거리·함급별 분류','','','Schiffe nach Klasse','','distance et classe'],
 'opponent-analysis':['','위험도와 주력 함선','','','','',''],
 'combat-log-analyzer':['DPS, hits and remote reps','DPS와 명중 품질','','DPSと命中品質を確認','DPS und Trefferqualität','',''],
 'asset-manager':['','자산·지갑·계약 한눈에','','','','',''],
 'agent-finder':['missions by level and corp','레벨·부서·콥별 검색','по уровню и корпорации','レベルとコーポで絞り込み','nach Level und Corporation','por nivel y corp','niveau et corporation'],
 'sovereignty-map':['','콜리션과 최근 킬','','連合と最近のキル','','',''],
 'lp-store-calculator':['best ISK per LP','1 LP당 ISK 비교','','1 LPあたりのISKを比較','meiste ISK pro LP','',''],
 'pi-calculator':['','P1~P4 품목별','','','P1 bis P4 pro Tag','',''],
 'reprocessing-calculator':['','판매가와 비교','','売却と比較','','',''],
 'battle-report':['ISK losses and damage','양쪽 손실과 피해 순위','потери в ISK и урон','ISK損失とダメージ順位','ISK-Verluste und Schaden','pérdidas en ISK y daño','pertes en ISK et dégâts']
};
const COLON = [': ',': ',': ','：',': ',': ',' : '];
const pageTitle = (slug,i,h) => h+(MORE[slug]&&MORE[slug][i]?COLON[i]+MORE[slug][i]:'')+" | Cat's Eye";
const LEGAL = [
 ["About Cat’s Eye","How to use","Contact","Made by","A fan-made tool, not affiliated with or endorsed by Fenris Creations (formerly CCP Games). EVE Online and the EVE logo are registered trademarks of CCP hf. All rights reserved. Other trademarks belong to their respective owners. EVE Online, the EVE logo, EVE and all associated logos and designs are the intellectual property of CCP hf."],
 ["캣츠아이 소개","사용법","문의","제작자","이브 온라인의 공식 서비스가 아닌 독립적인 팬 제작 도구이며, Fenris Creations(구 CCP Games)와 제휴하거나 그 승인을 받은 서비스가 아닙니다. EVE Online 및 EVE 로고는 CCP hf.의 등록상표입니다. 모든 권리는 해당 권리자에게 있습니다. 기타 상표는 각 소유자에게 귀속됩니다. EVE Online, EVE 로고, EVE 및 관련 로고와 디자인은 CCP hf.의 지식재산입니다."],
 ["О Cat’s Eye","Как пользоваться","Связь","Автор","Независимый фанатский инструмент, не связанный с Fenris Creations (бывшая CCP Games) и не одобренный ею. EVE Online и логотип EVE — зарегистрированные товарные знаки CCP hf. Все права защищены. Прочие товарные знаки принадлежат их владельцам. EVE Online, EVE, логотип EVE и связанные логотипы и дизайны являются интеллектуальной собственностью CCP hf."],
 ["Cat’s Eyeについて","使い方","お問い合わせ","制作","Fenris Creations（旧CCP Games）と提携しておらず、同社の承認を受けていない非公式のファン制作ツールです。EVE OnlineおよびEVEロゴはCCP hf.の登録商標です。すべての権利は留保されています。その他の商標は各権利者に帰属します。EVE Online、EVEロゴ、EVEおよび関連するロゴとデザインはCCP hf.の知的財産です。"],
 ["Über Cat’s Eye","Anleitung","Kontakt","Erstellt von","Ein unabhängiges Fan-Tool, das weder mit Fenris Creations (ehemals CCP Games) verbunden noch von ihr empfohlen ist. EVE Online und das EVE-Logo sind eingetragene Marken von CCP hf. Alle Rechte vorbehalten. Andere Marken gehören ihren jeweiligen Inhabern. EVE Online, EVE, das EVE-Logo sowie zugehörige Logos und Designs sind geistiges Eigentum von CCP hf."],
 ["Acerca de Cat’s Eye","Cómo se usa","Contacto","Creado por","Herramienta independiente hecha por fans, sin afiliación ni respaldo de Fenris Creations (antes CCP Games). EVE Online y el logotipo de EVE son marcas registradas de CCP hf. Todos los derechos reservados. Las demás marcas pertenecen a sus respectivos propietarios. EVE Online, EVE, el logotipo de EVE y los logotipos y diseños asociados son propiedad intelectual de CCP hf."],
 ["À propos de Cat’s Eye","Mode d’emploi","Contact","Créé par","Outil indépendant créé par des fans, sans affiliation ni approbation de Fenris Creations (anciennement CCP Games). EVE Online et le logo EVE sont des marques déposées de CCP hf. Tous droits réservés. Les autres marques appartiennent à leurs propriétaires respectifs. EVE Online, EVE, le logo EVE et les logos et designs associés sont la propriété intellectuelle de CCP hf."]
];
const DL = 'https://github.com/CatsEye-EVE/CatsEye/releases/latest';
const DISCORD = 'https://discord.gg/vTZBW32BdU';
const CSS = `
/* Match the existing guide/about palette, type and squared EVE-style panels. */
:root {
 --bg:#eceae5;--win:#f9f8f5;--win2:#f4f3ef;--sunk:#e8e6e1;--bar:#f4f3ef;--line:#d4d1ca;--line2:#bdb9b1;
 --text:#2a2926;--muted:#625e57;--ink:#161513;--link:#2b4d75;--accent-base:#2f2e2b;--accent:var(--accent-base);
 --ui:"IBM Plex Sans","IBM Plex Sans KR",system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic","Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif;
 --fz:1; color-scheme:light;
}
html[data-theme="graphite"] {
 --bg:#101112;--win:#18191b;--win2:#1c1d20;--sunk:#141517;--bar:#161719;--line:#2c2d30;--line2:#3d3f43;
 --text:#e4e2de;--muted:#a09d97;--ink:#f0eeea;--link:#8db7e3;--accent-base:#e9e6e1;color-scheme:dark;
}
html[data-theme="classic"] {
 --bg:#05070a;--win:#0b1014;--win2:#0d1318;--sunk:#070a0d;--bar:#080b0e;--line:#1d2a33;--line2:#2a3a45;
 --text:#d7e2e7;--muted:#8ea3ad;--ink:#eef4f7;--link:#8ecce0;--accent-base:#4fb8d4;color-scheme:dark;
 --ui:"Saira Semi Condensed","IBM Plex Sans KR",system-ui,-apple-system,"Malgun Gothic","Hiragino Sans","Yu Gothic UI",sans-serif;
}
html[data-accent="amarr"]{--accent:#96701f}html[data-accent="caldari"]{--accent:#2d69b0}html[data-accent="gallente"]{--accent:#1c805f}html[data-accent="minmatar"]{--accent:#a14d2d}
html:is([data-theme="graphite"],[data-theme="classic"])[data-accent="amarr"]{--accent:#d2a64c}
html:is([data-theme="graphite"],[data-theme="classic"])[data-accent="caldari"]{--accent:#5f9fe6}
html:is([data-theme="graphite"],[data-theme="classic"])[data-accent="gallente"]{--accent:#45b48f}
html:is([data-theme="graphite"],[data-theme="classic"])[data-accent="minmatar"]{--accent:#c86c4c}
html[data-fs="l"]{--fz:1.125}html[data-fs="xl"]{--fz:1.25}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:calc(16px * var(--fz))/1.65 var(--ui);overflow-wrap:anywhere;-webkit-text-size-adjust:100%}
html[lang="ko"] body{word-break:keep-all}
a{color:var(--link)}a:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
header{background:var(--bar);border-bottom:1px solid var(--line)}
.topbar,.language-bar,main,footer{max-width:1180px;margin:auto;padding-inline:22px}
.topbar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;min-height:60px;padding-block:10px}
.brand{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);font-weight:700;white-space:nowrap}
.brand img{width:38px;height:26px;display:block;object-fit:contain;border:0;background:#0e141b;border-radius:3px}
.brand small{display:block;color:var(--muted);font-size:11px;font-weight:400;letter-spacing:.02em;white-space:normal}
.toplinks{display:flex;flex-wrap:wrap;gap:10px 18px;margin-left:auto;align-items:center;font-size:14px}
.language-bar{display:flex;flex-wrap:wrap;gap:3px 7px;padding-block:8px;border-top:1px solid var(--line)}
.language-bar a{padding:3px 8px;font-size:13px;text-decoration:none;color:var(--muted);border:1px solid transparent}
.language-bar a[aria-current="page"]{color:var(--ink);border-color:var(--line2);background:var(--win);box-shadow:inset 0 -2px var(--accent)}
.language-bar a:hover{color:var(--ink);background:var(--win2)}
main{padding-block:32px 48px;min-width:0}h1{font-size:clamp(28px,4.5vw,42px);line-height:1.2;color:var(--ink);margin:0 0 22px}
h2{margin:30px 0 12px;font-size:calc(21px * var(--fz));line-height:1.35;color:var(--ink);padding-bottom:7px;border-bottom:1px solid var(--line)}
h3{font-size:calc(17px * var(--fz));color:var(--ink);margin:18px 0 5px}p{margin:0 0 14px}li{margin:5px 0}ol,ul{padding-inline-start:24px}
img{max-width:100%;height:auto;object-fit:contain;border:1px solid var(--line2)}
.hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;align-items:start;background:var(--win);border:1px solid var(--line);padding:24px}
.hero>img{display:block;justify-self:center;max-height:540px;width:auto;max-width:100%}
.cta{display:inline-flex;align-items:center;min-height:40px;padding:8px 16px;background:color-mix(in srgb,var(--accent) 14%,var(--win));color:var(--ink);border:1px solid var(--accent);font-weight:600;text-decoration:none}
.cta:hover{background:color-mix(in srgb,var(--accent) 23%,var(--win))}
.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:24px}
.card{min-width:0;background:var(--win);border:1px solid var(--line);padding:18px 20px}
.card:hover,.card:focus-within{border-color:var(--accent)}
.card h2{margin:0 0 10px;font-size:calc(19px * var(--fz));border:0;padding:0}.card h2 a{color:var(--ink);text-decoration:none}.card h2 a:hover{text-decoration:underline}.card p{margin:0;color:var(--muted)}
.crumbs{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;margin-bottom:18px;font-size:14px}
.crumbs a[aria-current]{color:var(--text);text-decoration:none}
.card ul{padding-inline-start:18px;margin-bottom:0}
.cta,.brand,.toplinks,.hero>div{min-width:0;max-width:100%}
.related{margin-top:32px;background:var(--win);border:1px solid var(--line);padding:18px 22px}
.related h2{margin-top:0}.related ul{columns:2;column-gap:30px}.related li{break-inside:avoid}
footer{color:var(--muted);border-top:1px solid var(--line);padding-block:22px 30px;font-size:13px}
.footer-inner{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:16px 28px;padding-bottom:12px}
.footer-brand p{margin:8px 0 0}.footer-links{display:flex;flex-wrap:wrap;gap:8px 18px;margin-bottom:10px}
.footer-legal{border-top:1px solid var(--line);padding-top:14px;margin:0;line-height:1.6;max-width:100%}
@media(max-width:700px){.footer-inner{grid-template-columns:1fr}}
@media(max-width:900px){.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.hero{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){.topbar,.language-bar,main,footer{padding-inline:14px}.toplinks{margin-left:0}.cards{grid-template-columns:1fr}.hero,.card,.related{padding:16px}.related ul{columns:1}main{padding-top:22px}}
`;
// Read only the site's existing display preferences; never change app storage.
// A first-time search visitor gets the same Light palette already offered in Cat's Eye.
const THEME_JS = `(function(){
 var root=document.documentElement;
 function apply(){
  var v={};try{v=JSON.parse(localStorage.getItem('wcmap:theme'))||{};}catch(e){}
  root.setAttribute('data-theme',['graphite','classic','light'].indexOf(v.t)>=0?v.t:'light');
  if(['amarr','caldari','gallente','minmatar'].indexOf(v.a)>=0)root.setAttribute('data-accent',v.a);else root.removeAttribute('data-accent');
  if(['l','xl'].indexOf(v.fz)>=0)root.setAttribute('data-fs',v.fz);else root.removeAttribute('data-fs');
 }
 apply();window.addEventListener('storage',function(e){if(e.key==='wcmap:theme'||e.key===null)apply();});
})();`;
function pageStyle(base) {
 return '<link rel="stylesheet" href="'+esc(base+'app/fonts.css')+'"><script src="'+esc(base+'tools/feature-theme.js')+'"></script><style>'+CSS+'</style>';
}
function header(base,slug,l) {
 const u=UI[LANGS.indexOf(l)];
 return '<header><div class="topbar"><a class="brand" href="'+esc(base)+'"><img src="'+esc(base+'app/mark.png')+'" alt="" width="38" height="26"><span>Cat’s Eye<small>'+esc(TAGLINE[LANGS.indexOf(l)])+'</small></span></a><div class="toplinks"><a href="'+esc(base+rel('',l))+'">'+esc(u[0])+'</a><a href="'+esc(base+'guide-'+l+'.html')+'">'+esc(u[2])+'</a><a class="cta" href="'+esc(base)+'">'+esc(u[1])+'</a></div></div>'+languages(base,slug,l)+'</header>';
}
// Guide languages start with English. The app and SDE tables start with Korean.
const TEXT = require('../app/i18n.js'), LP = require('../app/lpstore.js');
const column = l => ['ko','en','ru','ja','de','es','fr'].indexOf(l);
const words = (l,k,...args) => TEXT[k][column(l)].replace(/\{(\d+)\}/g,(_,n)=>args[n]);
// One primary home per tool. Keep the flat addresses so old links and route fragments still work.
const GROUPS = {
 start: ['agent-finder'],
 routes: ['route-planner','gate-camp-checker','hauling-report','gank-calculator','capital-jump-planner'],
 wormholes: ['wormhole-mapper','wormhole-sites','thera-turnur'],
 trade: ['market-hauling','item-appraisal','lp-store-calculator','asset-manager'],
 intel: ['dscan','local-intel','opponent-analysis','sovereignty-map','combat-log-analyzer','battle-report'],
 industry: ['pi-calculator','reprocessing-calculator']
};
const NEXT = {
 'agent-finder':['route-planner','lp-store-calculator','item-appraisal'],
 'route-planner':['thera-turnur'], 'gate-camp-checker':['local-intel'],
 'hauling-report':['market-hauling'], 'gank-calculator':['item-appraisal'],
 'capital-jump-planner':['sovereignty-map'],
 'wormhole-mapper':['dscan'], 'wormhole-sites':['item-appraisal'], 'thera-turnur':['route-planner'],
 'market-hauling':['hauling-report'], 'item-appraisal':['reprocessing-calculator'], 'lp-store-calculator':['agent-finder'],
 'pi-calculator':['market-hauling','hauling-report'], 'reprocessing-calculator':['item-appraisal','market-hauling']
};
const bySlug = new Map(TOOLS.map(t=>[t[0],t]));
const parent = new Map();
for(const [group,slugs] of Object.entries(GROUPS)) for(const slug of slugs) {
 if(!bySlug.has(slug)||parent.has(slug)) throw Error('Unknown or repeated tool '+slug);
 parent.set(slug,group);
}
if(parent.size!==TOOLS.length) throw Error('Every tool must belong to one group');
const groups = Object.keys(GROUPS).map(slug=>[
 slug,slug==='start'?['start','screen','login','faq']:[],'',[],
 LANGS.map(l=>words(l,'site.'+slug)),LANGS.map(l=>words(l,'site.'+slug+'.desc'))
]);
const TOPICS = [...TOOLS,...groups];
const OPEN = {
 'wormhole-mapper':'#chain','hauling-report':'#utab-haul','opponent-analysis':'#utab-opi',
 'combat-log-analyzer':'#utab-pvp','battle-report':'#utab-pvp','agent-finder':'#tool-agents',
 'lp-store-calculator':'#utab-lp','reprocessing-calculator':'#utab-re'
};
const feedName = l => 'patches-'+l+'.atom';
function patchFeed(base,l,patches) {
 const xml = s => esc(s.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,''));
 const url = xml(base+feedName(l)), updated = p => p.date+'T00:00:00Z';
 const entries = patches.map(p=>{
  // The earliest notes pointed to guide sections, sometimes the same one.
  if(!/^\d+\.\d+\.\d+$/.test(p.v) || !/^\d{4}-\d\d-\d\d$/.test(p.date) ||
     !(p.url==='https://github.com/CatsEye-EVE/CatsEye/releases/tag/v'+p.v ||
       /^https:\/\/catseye-eve\.github\.io\/CatsEye\/guide\.html#\w+$/.test(p.url))) throw Error('Invalid patch '+p.v);
  return '<entry><id>'+xml(base)+'#patch-'+p.v+'</id><updated>'+updated(p)+'</updated>'+
   '<title>'+p.v+' · '+xml(p.title ? p.title[l] : words(l,'notice.log'))+'</title><link href="'+xml(p.url)+'"/>'+
   '<content type="text">'+xml(p.text[l])+'</content></entry>';
 });
 return '<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="'+l+'">'+
  '<title>Cat’s Eye · '+xml(words(l,'notice.log'))+'</title><id>'+url+'</id><link rel="self" href="'+url+'"/>'+
  '<author><name>Cat’s Eye</name></author><updated>'+updated(patches[0])+'</updated>\n'+entries.join('\n')+'\n</feed>\n';
}

// The history also contains materials bought to fill offers. Count only
// products that meet the calculator's own trading thresholds, once per type.
function lpVolumes(base,l,D,regions,names) {
 const products=new Set(D.o.map(o=>o[0])), t=(k,...args)=>words(l,k,...args);
 const volume=new Intl.NumberFormat(l,{maximumFractionDigits:3});
 let html='';
 for(const {key,region} of require('../app/mkt.js').HUBS) {
  const h=D.h[key]||{}, r=regions.find(r=>r[0]===region);
  const best=Array.from(products).filter(id=>Number.isSafeInteger(id)&&names.get(id)&&LP.sure(h[id])&&h[id][0]>0)
   .sort((a,b)=>h[b][0]-h[a][0]||a-b).slice(0,5);
  if(!best.length||!r) continue;
  html+='<article class="card"><h3>'+esc(r[1+column(l)]||r[2])+'</h3><ol>'+best.map(id=>
   '<li><a href="'+esc(base+'#mkt='+id)+'">'+esc(names.get(id))+'</a> · '+volume.format(h[id][0])+'</li>').join('')+'</ol></article>';
 }
 return html?'<section id="lp-volume"><h2>'+esc(t('card.trades'))+'</h2><p>'+esc(t('card.region',D.days))+
  ' '+esc(LP.historyNote(D,t))+'</p><div class="cards">'+html+'</div></section>':'';
}
function productNames(l,items) {
 const raw=l==='en'?'':fs.readFileSync(path.join(ROOT,'data/items_'+l+'.js'),'utf8');
 const names=raw?JSON.parse(raw.slice(raw.indexOf('['),raw.lastIndexOf(']')+1)):[];
 return new Map(items.t.map((row,i)=>[row[0],names[i]||items.n[i]]));
}

function footer(base,l) {
 const i=LANGS.indexOf(l),a=LEGAL[i],u=UI[i];
 return '<footer><div class="footer-inner"><div class="footer-brand"><a class="brand" href="'+esc(base)+'"><img src="'+esc(base+'app/mark.png')+'" alt="" width="38" height="26"><span>Cat’s Eye<small>'+esc(TAGLINE[i])+'</small></span></a><p>'+esc(a[3])+': <a href="https://zkillboard.com/character/2115848793/">Enso Mighty</a></p></div><div><nav class="footer-links" aria-label="'+esc(a[0])+'"><a href="'+esc(base+'about.html?lang='+l)+'">'+esc(a[0])+'</a><a href="'+esc(base+'guide-'+l+'.html')+'">'+esc(a[1])+'</a><a href="'+esc(base+feedName(l))+'">'+esc(words(l,'notice.log'))+' · Atom</a><a href="https://github.com/CatsEye-EVE/CatsEye">GitHub</a><a href="'+esc(DISCORD)+'">'+esc(u[6])+'</a><a href="'+esc(DL)+'">'+esc(u[5])+'</a></nav><p>'+esc(a[2])+': <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a></p></div></div><p class="footer-legal">'+esc(a[4])+'</p></footer>';
}
// ---------- the route check ----------
const CT = require('./route-check-text.js');
const CHECK_CSS = fs.readFileSync(path.join(__dirname,'route-check.css'),'utf8');
// a file's address with its content tag, the same one pages.yml gives it (the map and these pages then share the copy)
function tagged(base,site,rel) {
 const f=[path.join(site,rel),path.join(ROOT,rel)].find(x=>fs.existsSync(x));
 if(!f) throw Error('Missing '+rel);
 return base+rel+'?v='+crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0,10);
}
// The systems and gates of data/map.js without the parts only the map needs, about 60 KB sent; Korean and Japanese
// names go into files of their own.
function routeData(site) {
 const ctx={window:{}};
 vm.createContext(ctx);
 for(const f of ['data/map.js','data/map_live.js']) vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx);
 const M=ctx.window.WC_MAP, L=ctx.window.WC_LIVE, regions=M.r.map(r=>r[2]);
 const sec=v=>v>0&&v<0.05?1:Math.round(v*10);   // dispSec in app/map.js, times ten
 const s=M.s.map(r=>{
  const reg=M.c[r[9]][3], flags=(regions[reg]==='Pochven'?1:0)|(L.fwx&&L.fwx[r[0]]?2:0), row=[r[0]-30000000,r[2],sec(r[8]),reg];
  if(flags) row.push(flags);
  return row;
 });
 const D=JSON.stringify({r:regions,s,g:M.g});
 for(const [l,col] of [['en',2],['ko',1],['ja',12]])
  fs.writeFileSync(path.join(site,'tools','route-data'+(l==='en'?'':'-'+l)+'.js'),'window.WC_ROUTES='+D+';\n'+(l==='en'?'':'window.WC_ROUTES.n='+JSON.stringify(M.s.map(r=>r[col]&&r[col]!==r[2]?r[col]:0))+';\n'),'utf8');
 return M.r;
}
function checkForm(base,site,l,slug) {
 const kind=CHECK[slug], t=CT.TEXT[l], jump=kind==='jump', local=l==='ko'||l==='ja'?'-'+l:'';
 const files={data:tagged(base,site,'tools/route-data'+local+'.js')};
 if(!jump) Object.assign(files,{route:tagged(base,site,'app/route.js'),risk:tagged(base,site,'app/gate-risk.js'),feed:tagged(base,site,'app/killfeed.js'),gates:tagged(base,site,'data/gates.js')});
 const field=(id,label,hint)=>'<div class="rc-f"><label for="'+id+'">'+esc(label)+'</label><input id="'+id+'" type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="'+id+'L" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="'+esc(hint)+'"><ul id="'+id+'L" class="rc-sug" role="listbox" aria-label="'+esc(label)+'" hidden></ul></div>';
 const swap='<button type="button" id="rcSwap" aria-label="'+esc(t.swap)+'" title="'+esc(t.swap)+'"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 4v14m0 0-3-3m3 3 3-3M17 20V6m0 0-3 3m3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
 const opts=jump
  ?'<div class="rc-f"><label for="rcShip">'+esc(t.ship)+'</label><select id="rcShip">'+Object.keys(CT.SHIPS).map(k=>'<option value="'+k+'">'+esc(CT.shipName(k,l))+'</option>').join('')+'</select></div><div class="rc-f"><label for="rcJdc">'+esc(t.jdc)+'</label><select id="rcJdc">'+[0,1,2,3,4,5].map(n=>'<option'+(n===5?' selected':'')+'>'+n+'</option>').join('')+'</select></div>'
  :'<fieldset><legend>'+esc(t.pref)+'</legend><div class="rc-seg"><label><input type="radio" name="rcPref" value="short" checked><span>'+esc(t.short)+'</span></label><label><input type="radio" name="rcPref" value="safe"><span>'+esc(t.safe)+'</span></label></div></fieldset>';
 const pairs=jump?[]:[[30000142,30002187,'Jita','Amarr'],[30000142,30002659,'Jita','Dodixie'],[30002187,30002813,'Amarr','Tama']];
 const tries=pairs.length?'<p class="rc-try">'+esc(t.tryIt)+' '+pairs.map(p=>'<button type="button" data-from="'+p[0]+'" data-to="'+p[1]+'">'+p[2]+' → '+p[3]+'</button>').join(' ')+'</p>':'';
 return '<section class="rc" id="rc" data-kind="'+kind+'" data-base="'+esc(base)+'" data-files="'+esc(JSON.stringify(files))+'" data-t="'+esc(JSON.stringify(t))+'"><form novalidate><div class="rc-row">'+field('rcFrom',t.from,t.ph)+swap+field('rcTo',t.to,jump?t.ph:t.toOpt)+'</div><div class="rc-row rc-opts">'+opts+'<button type="submit" class="cta">'+esc(jump?t.plan:t.run)+'</button></div></form><p id="rcMsg" class="rc-msg" role="alert" hidden></p>'+tries+'<noscript><style>.rc form,.rc-try{display:none}</style><p class="rc-msg">'+esc(t.noscript)+'</p></noscript><p id="rcSay" class="rc-say" aria-live="polite"></p><div id="rcOut" hidden></div></section><script defer src="'+esc(tagged(base,site,'tools/route-check.js'))+'"></script>';
}
function withCheck(html,base,site,l,slug) {
 if(!CHECK[slug]) return html;
 const out=html.replace('</h1>',()=>'</h1>'+checkForm(base,site,l,slug)).replace('</head>',()=>'<style>'+CHECK_CSS+'</style></head>');
 if(!out.includes('id="rc"')||!out.includes('.rc{')) throw Error('No place for the route check in '+slug);
 return out;
}
function loadGuides() {
 global.window = {};
 for(const l of LANGS) require(path.join(ROOT,'app','guide-'+l+'.js'));
 return window.WCGuide;
}
function alternates(base,slug) {
 return LANGS.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+esc(base+rel(slug,l))+'">').join('\n')+'\n<link rel="alternate" hreflang="x-default" href="'+esc(base+rel(slug,'en'))+'">';
}
function languages(base,slug,l) {
 return '<nav class="language-bar" aria-label="'+esc(words(l,'site.language'))+'">'+LANGS.map((x,i)=>'<a href="'+esc(base+rel(slug,x))+'" lang="'+x+'" hreflang="'+x+'"'+(x===l?' aria-current="page"':'')+'>'+NAMES[i]+'</a>').join(' ')+'</nav>';
}
function related(base,l,topics) {
 const i=LANGS.indexOf(l);
 return '<section class="related"><h2>'+esc(UI[i][4])+'</h2><ul>'+topics.map(t=>'<li><a href="'+esc(base+rel(t[0],l))+'">'+esc(t[4][i])+'</a></li>').join('')+'</ul></section>';
}
function links(base,l,slug) {
 const siblings=GROUPS[parent.get(slug)].filter(s=>s!==slug);
 return related(base,l,[...siblings,...(NEXT[slug]||[])].map(s=>bySlug.get(s)));
}
// a description of at most 160 characters that ends with a sentence, or else with a word
function clip(x) {
 const a=Array.from(x);
 if(a.length<=160) return x;
 const cut=a.slice(0,159).join(''), end=[...cut.matchAll(/[.!?](?=\s)|。/g)].map(m=>m.index+1).pop()||0;
 if(end>=70) return cut.slice(0,end);
 return cut.replace(/[\s,、，;:·—(]+[^\s、，]*$/,'')+'…';
}
// Share the exact trail and card labels between the HTML and the search data.
function navigation(base,slug,l,h,desc,shot,cards) {
 const url=base+rel(slug,l), group=parent.get(slug);
 const trail=[["Cat’s Eye",base]];
 if(slug) trail.push([group?words(l,'site.'+group):UI[LANGS.indexOf(l)][0],base+rel(group||'',l)]);
 trail.push([h,url]);
 const crumbs='<nav class="crumbs" aria-label="'+esc(words(l,'site.trail'))+'">'+trail.map(([name,item],i)=>
  '<a href="'+esc(item)+'"'+(i===trail.length-1?' aria-current="page"':'')+'>'+esc(name)+'</a>').join(' <span aria-hidden="true">›</span> ')+'</nav>';
 const page={'@type':cards?'CollectionPage':CHECK[slug]?'WebApplication':'WebPage',name:h,url,description:desc,
  inLanguage:l,image:base+(shot||'assets/social.jpg'),isPartOf:{'@id':base+'#website'}};
 if(cards) page.mainEntity={'@type':'ItemList',itemListElement:cards.map(({name,url},i)=>({'@type':'ListItem',position:i+1,name,url}))};
 const graph=[{'@type':'BreadcrumbList',itemListElement:trail.map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))},page];
 const ld='<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph}).replace(/</g,'\\u003c')+'</script>';
 return {crumbs,ld};
}
function shell(base,slug,l,h,desc,body,{shot='',cards,summary=desc}) {
 const {crumbs,ld}=navigation(base,slug,l,h,desc,shot,cards);
 const i=LANGS.indexOf(l), url=base+rel(slug,l), t=pageTitle(slug,i,h);
 const fullDesc=GAME[i]+(i===1?' (EVE Online)':i===2?' (Ева онлайн)':i===3?'（イブオンライン）':'')+' — '+summary;
 const metaDesc=clip(fullDesc);
 return '<!doctype html>\n<html lang="'+l+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noai, noimageai"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">\n<title>'+esc(t)+'</title><meta name="description" content="'+esc(metaDesc)+'"><link rel="canonical" href="'+esc(url)+'">\n'+alternates(base,slug)+'\n<meta property="og:title" content="'+esc(t)+'"><meta property="og:description" content="'+esc(metaDesc)+'"><meta property="og:url" content="'+esc(url)+'"><meta property="og:image" content="'+esc(base+(shot||'assets/social.jpg'))+'"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="'+esc(base+'assets/favicon-32.png')+'">'+ld+pageStyle(base)+'</head><body>\n'+header(base,slug,l)+'<main>'+crumbs+'<h1>'+esc(h)+'</h1>'+body+'</main>'+footer(base,l)+'</body></html>\n';
}
function ctas(base,l,guide,own) {
 const u=UI[LANGS.indexOf(l)];
 return '<p><a class="cta" href="'+esc(new URL(own||'',base).href)+'">'+esc(u[1])+'</a> · <a href="'+esc(DL)+'">'+esc(u[5])+'</a> · <a href="'+esc(DISCORD)+'">'+esc(u[6])+'</a></p>'+(guide?'<p><a href="'+esc(base+'guide-'+l+'.html#'+guide)+'">'+esc(u[2])+'</a></p>':'');
}
function feature(base,l,t,g,extra) {
 const i=LANGS.indexOf(l), u=UI[i], [slug,ids,key,indices]=t, lead=t[5][i];
 const intent='site.intent.'+slug;
 const h=TEXT[intent]?GAME[i]+' · '+words(l,intent):title(t,i);
 const sections=ids.map(id=>g.sections.find(s=>s.id===id));
 if(sections.some(s=>!s)) throw Error('Missing guide section '+slug+' '+l);
 const s=sections[0], raw=s.steps||s.list||[], selected=indices.map(n=>raw[n]).filter(Boolean);
 if(selected.length!==indices.length) throw Error('Missing guide detail '+slug+' '+l);
 const shot=key?'assets/guide/'+key+'-'+l+'.webp':'';
 let body='<div'+(shot?' class="hero"':'')+'><div><p>'+esc(lead)+'</p>'+ctas(base,l,ids[0],t[6]||OPEN[slug])+'</div>'+(shot?'<img src="'+esc(base+shot)+'" alt="'+esc(h)+'" decoding="async">':'')+'</div>';
 body+=extra;
 if(selected.length) body+='<h2>'+esc(u[3])+'</h2><'+(s.steps?'ol':'ul')+'>'+selected.map(x=>'<li>'+x+'</li>').join('')+'</'+(s.steps?'ol':'ul')+'>';
 if(slug==='thera-turnur') {
  const how=[
   ['Enable Thera and Turnur in the map layers and enable wormhole shortcuts in the route window.','Enter your start and destination, select your ship size and compare routes.','Check the security at both ends and the hole in game; connections can collapse or expire.'],
   ['지도에서 테라와 터너 레이어를 켜고 경로 창에서 웜홀 지름길을 활성화하세요.','출발지·목적지·함선 크기를 설정하고 경로를 비교하세요.','양쪽 항성계의 시큐리티와 실제 웜홀 상태를 확인하세요. 연결이 만료되거나 붕괴할 수 있습니다.'],
   ['Включите слои Теры и Турнура и использование червоточин в окне маршрута.','Укажите начальную и конечную системы, размер корабля и сравните маршруты.','Проверьте безопасность обоих концов и состояние червоточины в игре: она может схлопнуться.'],
   ['マップのTheraとTurnurレイヤーを有効にし、ルート画面でワームホール経由を許可します。','出発地、目的地、艦のサイズを指定してルートを比較します。','両側のセキュリティとゲーム内の穴の状態を確認してください。接続が消滅することがあります。'],
   ['Aktiviere Thera und Turnur in den Kartenebenen und Wurmloch-Abkürzungen im Routenfenster.','Wähle Start, Ziel und Schiffsgröße und vergleiche die Routen.','Prüfe die Sicherheit beider Enden und das Loch im Spiel; Verbindungen können kollabieren oder ablaufen.'],
   ['Activa las capas de Thera y Turnur y los atajos por agujeros de gusano en el planificador.','Indica origen, destino y tamaño de nave y compara rutas.','Comprueba la seguridad de ambos extremos y el agujero en el juego; la conexión puede colapsar o caducar.'],
   ['Activez les couches Thera et Turnur et les raccourcis par trous de ver dans le planificateur.','Indiquez départ, destination et taille du vaisseau puis comparez les itinéraires.','Vérifiez la sécurité des deux extrémités et le trou en jeu : la connexion peut expirer ou s’effondrer.']
  ][i];
  body+='<h2>'+esc(u[3])+'</h2><ol>'+how.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol><p><a href="https://www.eve-scout.com/">EvE-Scout — Thera / Turnur</a></p>';
 }
 for(const x of sections.slice(1)) {
  const more=(x.steps||x.list||[]).slice(0,4);
  body+='<h2>'+esc(x.h)+'</h2><ul>'+more.map(y=>'<li>'+y+'</li>').join('')+'</ul><p><a href="'+esc(base+'guide-'+l+'.html#'+x.id)+'">'+esc(u[2])+'</a></p>';
 }
 const notes=sections.map(x=>x.tip).filter(Boolean);
 if(notes.length) body+='<h2>'+esc(u[8])+'</h2>'+notes.map(x=>'<p>'+x+'</p>').join('');
 // the guide's links to its other topics lead to the guide here
 body=body.replace(/href="#(\w+)"/g,(m,id)=>'href="'+esc(base+'guide-'+l+'.html#'+id)+'"');
 // The short guide summary distinguishes the instructions from the standalone calculator.
 const end=l==='ja'?'。':'.';
 const summary=t[6]?t[4][i]+' · '+words(l,'site.guide')+end+' '+s.s+(/[.!?。]$/.test(s.s)?'':end):lead;
 return shell(base,slug,l,h,lead,body+links(base,l,slug),{shot,summary});
}
function hub(base,l,g,group) {
 const i=LANGS.indexOf(l), slug=group?group[0]:'', h=group?GAME[i]+' · '+group[4][i]:UI[i][0], desc=group?group[5][i]:HUB[i];
 const contents=group?GROUPS[slug].map(s=>bySlug.get(s)):groups;
 const item=t=>({name:t[4][i],url:base+rel(t[0],l)});
 const cards=contents.map(t=>({...item(t),lead:t[5][i],children:group?[]:GROUPS[t[0]].map(s=>item(bySlug.get(s)))}));
 let body='<p>'+esc(desc)+'</p>';
 if(group&&group[1].length) {
  body+='<ol>'+group[1].map(id=>'<li><a href="'+esc(base+'guide-'+l+'.html#'+id)+'">'+esc(g.sections.find(s=>s.id===id).h)+'</a></li>').join('')+'</ol>';
 }
 body+='<div class="cards">'+cards.map(c=>{
  const list=group?'':'<ul>'+c.children.map(child=>'<li><a href="'+esc(child.url)+'">'+esc(child.name)+'</a></li>').join('')+'</ul>';
  return '<article class="card"><h2><a href="'+esc(c.url)+'">'+esc(c.name)+'</a></h2><p>'+esc(c.lead)+'</p>'+list+'</article>';
 }).join('')+'</div>';
 if(group) body+=related(base,l,groups.filter(t=>t!==group));
 return shell(base,slug,l,h,desc,body,{cards:cards.flatMap(c=>[c,...c.children])});
}

// Keep About's first visit and the map's saved language. Both pages already set html[lang].
function home(base) {
 const nav=l=>'<nav class="site-home" lang="'+l+'"><p>'+esc(words(l,'site.home'))+'</p><div>'+
  groups.map(t=>'<a href="'+esc(base+rel(t[0],l))+'">'+esc(t[4][LANGS.indexOf(l)])+'</a>').join('')+'</div></nav>';
 const style='<style>.site-home{display:none;overflow-wrap:anywhere}'+LANGS.map(l=>'html[lang="'+l+'"] .site-home[lang="'+l+'"]').join(',')+
  '{display:block}.site-home div,.site-langs{display:flex;flex-wrap:wrap;gap:4px 16px}.site-home a,.site-langs a{color:var(--link);padding:5px 0}</style>';
 const fallback='<noscript><style>#app{display:none}html,body{height:auto;overflow:auto}.site-reader strong{font-size:1.75rem}.site-reader{max-width:44rem;margin:auto;padding:1rem;font-size:16px;line-height:1.6;overflow-wrap:anywhere}</style>'+
  '<main class="site-reader"><strong role="heading" aria-level="1">Cat’s Eye</strong>'+nav('en')+'<p><a href="'+esc(base+'guide-en.html')+'">'+esc(UI[0][2])+'</a></p>'+
  '<nav class="site-langs">'+LANGS.map((l,i)=>'<a href="'+esc(base+rel('',l))+'" lang="'+l+'">'+NAMES[i]+'</a>').join('')+'</nav></main></noscript>';
 return {style,nav:LANGS.map(nav).join(''),fallback,desc:words('en','site.home')};
}

function pilot(src,base,slug,l) {
 const r=rel(slug,l), name=src.match(/<h1>([^<]+)<\/h1>/)[1].replace(/&amp;/g,'&');
 const lead=src.match(/<div class="hero"><div><p>([^<]+)<\/p>/)[1].replace(/&amp;/g,'&');
 const shot=src.match(/<img src="\.\.\/\.\.\/(assets\/guide\/[^"]+)"/)[1];
 const {crumbs,ld}=navigation(base,slug,l,name,lead,shot);
 return src.replace(/<link rel="canonical" href="[^"]+">/,'<link rel="canonical" href="'+esc(base+r)+'">')
  .replace(/<meta property="og:url" content="[^"]+">/,'<meta property="og:url" content="'+esc(base+r)+'">')
  .replace(/(<meta property="og:image" content=")[^"]+?(assets\/guide\/[^"]+")/,(m,tag,image)=>tag+esc(base)+image)
  .replace('</head>',()=>alternates(base,slug)+'\n<meta name="twitter:card" content="summary_large_image">\n'+ld+'\n</head>')
  .replace(/<header>[\s\S]*?<\/header>/,header(base,slug,l)).replace(/<style>[\s\S]*?<\/style>/,pageStyle(base))
  .replace('<main>','<main>'+crumbs).replace('</main>',links(base,l,slug)+'</main>').replace(/<footer>[\s\S]*?<\/footer>/,footer(base,l));
}
function build(base,site,guides=loadGuides()) {
 if(!base.endsWith('/')) throw Error('Base must end with /');
 const files=[];
 fs.mkdirSync(path.join(site,'tools'),{recursive:true});
 fs.writeFileSync(path.join(site,'tools','feature-theme.js'),THEME_JS,'utf8');
 const regions=routeData(site);
 // release-notice.js has already removed unpublished versions from the Pages copy.
 const data=fs.existsSync(path.join(site,'data/patches.json'))?site:ROOT;
 const patches=JSON.parse(fs.readFileSync(path.join(data,'data/patches.json'),'utf8')).patches;
 const ranking=JSON.parse(fs.readFileSync(path.join(ROOT,'data/lprank.json'),'utf8'));
 const raw=fs.readFileSync(path.join(ROOT,'data/items.js'),'utf8');
 const items=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1));
 fs.copyFileSync(path.join(__dirname,'route-check.js'),path.join(site,'tools','route-check.js'));
 function write(r,html,slug,l){
  html=html.replace('</head>','<link rel="alternate" type="application/atom+xml" title="'+esc(words(l,'notice.log'))+'" href="'+esc(base+feedName(l))+'"></head>');
  const f=path.join(site,r,'index.html');
  const policy="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; "+(CHECK[slug]==='route'?'connect-src https://r2z2.zkillboard.com; ':'')+"base-uri 'none'; form-action 'none'; object-src 'none'";
  const head='<meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="referrer" content="strict-origin-when-cross-origin">';
  html=html.replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/i,head);
  if(!html.includes(head))throw Error('No CSP in '+r);
  fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,html,'utf8');files.push(r);
 }
 for(const l of LANGS){
  fs.writeFileSync(path.join(site,feedName(l)),patchFeed(base,l,patches));
  write(rel('',l),hub(base,l,guides[l]),'',l);
  for(const group of groups) write(rel(group[0],l),hub(base,l,guides[l],group),group[0],l);
  for(const t of TOOLS){
   const slug=t[0],r=rel(slug,l);
   if(l==='en'&&PILOTS.includes(slug)){
    const src=fs.readFileSync(path.join(ROOT,'tools',slug,'index.html'),'utf8');
    if(!src.includes('</head>')||!src.includes('</main>'))throw Error('Pilot markup missing '+slug);
    const html=pilot(src,base,slug,l);
    write(r,withCheck(html,base,site,l,slug),slug,l);
   }else {
    const extra=slug==='lp-store-calculator'?lpVolumes(base,l,ranking,regions,productNames(l,items)):'';
    write(r,withCheck(feature(base,l,t,guides[l],extra),base,site,l,slug),slug,l);
   }
  }
 }
 return files;
}
module.exports={LANGS,TOPICS,PILOTS,CHECK,rel,build,loadGuides,patchFeed,lpVolumes};
if(require.main===module) {
 const [base,site,mode]=process.argv.slice(2), files=build(base,site);
 const tools=Object.fromEntries(LANGS.map((l,i)=>[l,UI[i][0]]));
 process.stdout.write(JSON.stringify(mode==='--site'?{files,home:home(base),groups:Object.keys(GROUPS),checks:CHECK,tools}:files));
}
