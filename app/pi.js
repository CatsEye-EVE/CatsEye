/* Utility tab, PI profit page: what each planetary product earns at live hub prices, for one character's skills.
   Skills come from ESI (esi-skills.read_skills.v1, optional permission for the selected character) or are set by hand.
   Prices: Fuzzwork station summaries through app/mkt.js (about 30 minutes old). Nothing is sent anywhere else.
   Model (EVE University "Planetary Industry", "Planetary buildings", checked 2026-12-13):
   - factories run without a break: P1 3000 P0 -> 20 in 30 min, P2 40+40 -> 5, P3 10 each -> 3, P4 6 each (+40 P1) -> 1 an hour
   - customs: export = base x rate (launchpad), import = base x rate x 0.5; base 5 / 400 / 7,200 / 60,000 / 1,200,000 ISK;
     high-sec POCO rate = 10% + owner - 1% per Customs Code Expertise level, low/null/WH POCO = owner, NPC office 17%
   - factories per planet: what the command center level's CPU and power hold after the launchpads, with a link each
   - P1 is fed by extraction: the P0 an hour per planet set on the page, 6000 an hour keeps one basic factory busy
   - selling: sales tax (Accounting) and, for sell orders, the NPC broker fee (Broker Relations) from app/mkt.js
   - hauling: an ISK per m3 rate set on the page, for the product to the hub and the bought inputs from it; 0 until it is set
   - fees: by the skills on the page (standings 0), or the ones saved in the market tab (its seller, standings, own structure)
   - units traded a day: 30-day average of the hub's region (ESI market history), beside what the planets make
   - systems (EVE University "Planets", "Planetary buildings", checked 2026-12-24): with systems picked, a product stays when their
     planets hold every P0 its chain mines and, for P4, a barren or temperate planet; a chain that starts from bought inputs needs
     no P0. The day's amount stops at the planets there are. Shattered planets and the scorched one of Turnur take no colony.
     Planets come from data/sysinfo.js, those of wormhole systems from ESI. How rich a planet is, no public source tells
   window.WCPI in a page, module.exports in Node (the pure parts, for the tests). */
(function (root) {
  'use strict';
  // generated from data/items*.js (SDE 2026-12-10) and the recipes on EVE University "Planetary Commodities"
  // ITEMS: [type id, tier 0-4, names ko en ru ja de es fr]
  var ITEMS = [
    [2268,0,"수성 액체","Aqueous Liquids","Aqueous Liquids","水性液体","Aqueous Liquids","Líquido acuoso","Liquides aqueux"],
    [2305,0,"독립영양생물","Autotrophs","Autotrophs","独立栄養生物","Autotrophs","Autótrofos","Organismes autotrophes"],
    [2267,0,"일반 금속","Base Metals","Base Metals","ベースメタル","Base Metals","Metales básicos","Métaux de base"],
    [2288,0,"탄소화합물","Carbon Compounds","Carbon Compounds","炭素化合物","Carbon Compounds","Compuestos de carbón","Composés carboniques"],
    [2287,0,"복합 유기체","Complex Organisms","Complex Organisms","複合有機生命体","Complex Organisms","Organismos complejos","Organismes complexes"],
    [2307,0,"규장질 마그마","Felsic Magma","Felsic Magma","珪長質マグマ","Felsic Magma","Magma félsico","Magma felsique"],
    [2272,0,"중금속","Heavy Metals","Heavy Metals","ヘビーメタル","Heavy Metals","Metales pesados","Métaux lourds"],
    [2309,0,"이온 용액","Ionic Solutions","Ionic Solutions","イオン溶液","Ionic Solutions","Soluciones iónicas","Solutions d'ions"],
    [2073,0,"미생물","Microorganisms","Microorganisms","微生物","Microorganisms","Microorganismos","Micro-organismes"],
    [2310,0,"비활성 기체","Noble Gas","Noble Gas","ノーブルガス","Noble Gas","Gas noble","Gaz noble"],
    [2270,0,"희귀 금속","Noble Metals","Noble Metals","ノーブルメタル","Noble Metals","Metales nobles","Métaux nobles"],
    [2306,0,"CS-미포함 크리스탈","Non-CS Crystals","Non-CS Crystals","非CSクリスタル","Non-CS Crystals","Cristales no CS","Cristaux non-CS"],
    [2286,0,"플랑크톤 군집","Planktic Colonies","Planktic Colonies","プランクティックコロニー","Planktic Colonies","Colonias planctónicas","Colonies de plancton"],
    [2311,0,"활성 가스","Reactive Gas","Reactive Gas","反応性ガス","Reactive Gas","Gas reactivo","Gaz réactif"],
    [2308,0,"비활성 플라즈마","Suspended Plasma","Suspended Plasma","サスペンデッドプラズマ","Suspended Plasma","Plasma suspendido","Plasma suspendu"],
    [2393,1,"박테리아","Bacteria","Bacteria","バクテリア","Bacteria","Bacteria","Bactérie"],
    [2396,1,"바이오 연료","Biofuels","Biofuels","バイオ燃料","Biofuels","Biocombustible","Biocarburants"],
    [3779,1,"바이오매스","Biomass","Biomass","バイオマス","Biomass","Biomasa","Biomasse"],
    [2401,1,"카이랄 크리스탈","Chiral Structures","Chiral Structures","キラル建造物","Chiral Structures","Estructuras quirales","Structures chirales"],
    [2390,1,"전해질","Electrolytes","Electrolytes","電解質","Electrolytes","Electrolitos","Électrolytes"],
    [2397,1,"산업용 섬유","Industrial Fibers","Industrial Fibers","工業繊維","Industrial Fibers","Fibras industriales","Fibres industrielles"],
    [2392,1,"산화 복합체","Oxidizing Compound","Oxidizing Compound","酸化化合物","Oxidizing Compound","Compuesto oxidante","Composé oxydant"],
    [3683,1,"산소","Oxygen","Oxygen","酸素","Oxygen","Oxígeno","Oxygène"],
    [2389,1,"플라즈모이드","Plasmoids","Plasmoids","プラズモイド","Plasmoids","Plasmoide","Plasmoïdes"],
    [2399,1,"귀금속","Precious Metals","Precious Metals","プレシャスメタル","Precious Metals","Metales preciosos","Métaux précieux"],
    [2395,1,"단백질","Proteins","Proteins","タンパク質","Proteins","Proteínas","Protéines"],
    [2398,1,"활성 금속","Reactive Metals","Reactive Metals","反応金属","Reactive Metals","Metales reactivos","Métaux réactifs"],
    [9828,1,"규소","Silicon","Silicon","シリコン","Silicon","Silicio","Silicium"],
    [2400,1,"유독성 금속","Toxic Metals","Toxic Metals","毒性金属","Toxic Metals","Metales tóxicos","Métaux toxiques"],
    [3645,1,"물","Water","Water","水","Water","Agua","Eau"],
    [2329,2,"바이오셀","Biocells","Biocells","バイオセル","Biocells","Biocélulas","Biocellules"],
    [3828,2,"건축 자재","Construction Blocks","Construction Blocks","建設ブロック","Construction Blocks","Bloques de construcción","Blocs de construction"],
    [9836,2,"전자제품","Consumer Electronics","Consumer Electronics","電化製品","Consumer Electronics","Electrónica de consumo","Électronique grand public"],
    [9832,2,"냉각수","Coolant","Coolant","冷却液","Coolant","Refrigerante","Réfrigérant"],
    [44,2,"농축 우라늄","Enriched Uranium","Enriched Uranium","濃縮ウラン","Enriched Uranium","Uranio enriquecido","Uranium enrichi"],
    [3693,2,"비료","Fertilizer","Fertilizer","肥料","Fertilizer","Fertilizante","Engrais"],
    [15317,2,"유전자변형 가축","Genetically Enhanced Livestock","Genetically Enhanced Livestock","遺伝子組み換え生命体","Genetically Enhanced Livestock","Ganado genéticamente modificado","Bétail génétiquement modifié"],
    [3725,2,"가축","Livestock","Livestock","生命体","Livestock","Ganado","Bétail"],
    [3689,2,"기계 부품","Mechanical Parts","Mechanical Parts","機械部品","Mechanical Parts","Piezas mecánicas","Composants mécaniques"],
    [2327,2,"마이크로섬유 차폐막","Microfiber Shielding","Microfiber Shielding","超小型ファイバーシールド","Microfiber Shielding","Escudo de microfibra","Protection microfibre"],
    [9842,2,"미니어처 전자기기","Miniature Electronics","Miniature Electronics","ミニチュアエレクトロニクス","Miniature Electronics","Electrónica en miniatura","Micro-électronique"],
    [2463,2,"나나이트","Nanites","Nanites","ナノマシン","Nanites","Nanobots","Nanites"],
    [2317,2,"산화물","Oxides","Oxides","酸化物","Oxides","Óxidos","Oxydes"],
    [2321,2,"폴리아라미드","Polyaramids","Polyaramids","ポリアラミッド","Polyaramids","Poliaramidas","Polyaramides"],
    [3695,2,"폴리텍스타일","Polytextiles","Polytextiles","ポリテキスタイル","Polytextiles","Politextiles","Polytextiles"],
    [9830,2,"로켓 연료","Rocket Fuel","Rocket Fuel","ロケット燃料","Rocket Fuel","Combustible para cohetes","Carburant de roquette"],
    [3697,2,"규산염 유리","Silicate Glass","Silicate Glass","シリコンガラス","Silicate Glass","Vidrio de silicato","Verre de silice"],
    [9838,2,"초전도체","Superconductors","Superconductors","超電導体","Superconductors","Superconductores","Superconducteurs"],
    [2312,2,"고장력 플라스틱","Supertensile Plastics","Supertensile Plastics","超伸縮プラスチック","Supertensile Plastics","Plásticos superextensibles","Plastiques supertensiles"],
    [3691,2,"합성유","Synthetic Oil","Synthetic Oil","合成オイル","Synthetic Oil","Combustible sintético","Huile de synthèse"],
    [2319,2,"테스트 컬쳐","Test Cultures","Test Cultures","テスト用カルチャ","Test Cultures","Cultivos de prueba","Cultures test"],
    [9840,2,"송신기","Transmitter","Transmitter","トランスミッター","Transmitter","Transmisor","Transmetteur"],
    [3775,2,"바이러스 물질","Viral Agent","Viral Agent","ウィルス性物質","Viral Agent","Agente viral","Agent viral"],
    [2328,2,"수냉 CPU","Water-Cooled CPU","Water-Cooled CPU","水冷式CPU","Water-Cooled CPU","CPU refrigerada por agua","CPU refroidi par l'eau"],
    [2358,3,"생물공학 연구보고서","Biotech Research Reports","Biotech Research Reports","バイオテクノロジー研究報告書","Biotech Research Reports","Informes de investigación biotecnológica","Rapports de recherche biotechnologique"],
    [2345,3,"카메라 드론","Camera Drones","Camera Drones","カメラドローン","Camera Drones","Drones cámara","Drones caméra"],
    [2344,3,"응축물","Condensates","Condensates","凝縮物","Condensates","Condensados","Condensés"],
    [2367,3,"항냉동제 용액","Cryoprotectant Solution","Cryoprotectant Solution","抗凍結剤溶液","Cryoprotectant Solution","Solución crioprotectora","Solution cryoprotectrice"],
    [17392,3,"데이터 칩","Data Chips","Data Chips","データチップ","Data Chips","Chips de datos","Puces de données"],
    [2348,3,"젤-매트릭스 생물학 물질","Gel-Matrix Biopaste","Gel-Matrix Biopaste","ゲルマトリックスバイオペイスト","Gel-Matrix Biopaste","Biopasta matriz-gel","Matrice de gel bioadhésive"],
    [9834,3,"유도 시스템","Guidance Systems","Guidance Systems","誘導システム","Guidance Systems","Sistemas de guiado","Systèmes de guidage"],
    [2366,3,"위험 감지 시스템","Hazmat Detection Systems","Hazmat Detection Systems","危険物検出システム","Hazmat Detection Systems","Sistemas de detección de materiales peligrosos","Systèmes de détection hazmat"],
    [2361,3,"밀폐된 멤브레인","Hermetic Membranes","Hermetic Membranes","密封膜","Hermetic Membranes","Membranas herméticas","Membranes hermétiques"],
    [17898,3,"첨단 송신기","High-Tech Transmitters","High-Tech Transmitters","ハイテクトランスミッター","High-Tech Transmitters","Transmisores de alta tecnología","Transmetteurs High-Tech"],
    [2360,3,"산업용 폭발물","Industrial Explosives","Industrial Explosives","工業用爆発物","Industrial Explosives","Explosivos industriales","Explosifs industriels"],
    [2354,3,"네오콤","Neocoms","Neocoms","NeoCom","Neocoms","Neocom","Neocoms"],
    [2352,3,"원자력 반응로","Nuclear Reactors","Nuclear Reactors","原子炉","Nuclear Reactors","Reactores nucleares","Réacteurs nucléaires"],
    [9846,3,"지상 차량","Planetary Vehicles","Planetary Vehicles","惑星車両","Planetary Vehicles","Vehículos planetarios","Véhicules planétaires"],
    [9848,3,"로봇","Robotics","Robotics","ロボティックス","Robotics","Robótica","Robotique"],
    [2351,3,"스마트 소재","Smartfab Units","Smartfab Units","スマートファブユニット","Smartfab Units","Unidades Smartfab","Unités Smartfab"],
    [2349,3,"슈퍼컴퓨터","Supercomputers","Supercomputers","スーパーコンピュータ","Supercomputers","Superordenadores","Superordinateurs"],
    [2346,3,"인조 신경 접합부","Synthetic Synapses","Synthetic Synapses","合成シナプス","Synthetic Synapses","Sinapsis sintéticas","Synapses de synthèse"],
    [12836,3,"두개골 장착용 마이크로컨트롤러","Transcranial Microcontrollers","Transcranial Microcontrollers","脳内マイクロコントローラ","Transcranial Microcontrollers","Microcontroladores transcraneales","Microcontrôleur transcranial"],
    [17136,3,"우코미 초전도체","Ukomi Superconductors","Ukomi Superconductors","ユコミ超電導体","Ukomi Superconductors","Superconductores Ukomi","Superconducteurs Ukomi"],
    [28974,3,"백신","Vaccines","Vaccines","ワクチン","Vaccines","Vacunas","Vaccins"],
    [2867,4,"송수신 노드","Broadcast Node","Broadcast Node","ブロードキャストノード","Broadcast Node","Nodo de transmisión","Nœud de transmission"],
    [2868,4,"피해 복구 드론","Integrity Response Drones","Integrity Response Drones","最高機能応答ドローン","Integrity Response Drones","Drones de respuesta de integridad","Drones de contrôle d'intégrité"],
    [2869,4,"나노공장","Nano-Factory","Nano-Factory","ナノ工場","Nano-Factory","Nanofábrica","Nano-usine"],
    [2870,4,"유기 회반죽 살포기","Organic Mortar Applicators","Organic Mortar Applicators","有機モルタルアプリケーター","Organic Mortar Applicators","Aplicadores de argamasa orgánica","Applicateurs de mortier organique"],
    [2871,4,"재귀 모듈","Recursive Computing Module","Recursive Computing Module","再帰コンピューティングモジュール","Recursive Computing Module","Módulo de computación recursiva","Module informatique récursif"],
    [2872,4,"자가진단 파워코어","Self-Harmonizing Power Core","Self-Harmonizing Power Core","自己調和型パワーコア","Self-Harmonizing Power Core","Núcleo de potencia autoarmonizador","Réacteur principal à auto-harmonisation"],
    [2875,4,"멸균 도관","Sterile Conduits","Sterile Conduits","無菌導管","Sterile Conduits","Conductos estériles","Conduits stériles"],
    [2876,4,"생체두뇌 중앙 컴퓨터","Wetware Mainframe","Wetware Mainframe","ウェットウェアメインフレーム","Wetware Mainframe","Unidad central de wetware","Ordinateur central Wetware"]
  ];
  // RECIPES: [output id, output qty, cycle seconds, [[input id, qty]]]
  var RECIPES = [
    [3645,20,1800,[[2268,3000]]],
    [2397,20,1800,[[2305,3000]]],
    [2398,20,1800,[[2267,3000]]],
    [2396,20,1800,[[2288,3000]]],
    [2395,20,1800,[[2287,3000]]],
    [9828,20,1800,[[2307,3000]]],
    [2400,20,1800,[[2272,3000]]],
    [2390,20,1800,[[2309,3000]]],
    [2393,20,1800,[[2073,3000]]],
    [3683,20,1800,[[2310,3000]]],
    [2399,20,1800,[[2270,3000]]],
    [2401,20,1800,[[2306,3000]]],
    [3779,20,1800,[[2286,3000]]],
    [2392,20,1800,[[2311,3000]]],
    [2389,20,1800,[[2308,3000]]],
    [2329,5,3600,[[2396,40],[2399,40]]],
    [3828,5,3600,[[2398,40],[2400,40]]],
    [9836,5,3600,[[2400,40],[2401,40]]],
    [9832,5,3600,[[2390,40],[3645,40]]],
    [44,5,3600,[[2399,40],[2400,40]]],
    [3693,5,3600,[[2393,40],[2395,40]]],
    [15317,5,3600,[[2395,40],[3779,40]]],
    [3725,5,3600,[[2395,40],[2396,40]]],
    [3689,5,3600,[[2398,40],[2399,40]]],
    [2327,5,3600,[[2397,40],[9828,40]]],
    [9842,5,3600,[[2401,40],[9828,40]]],
    [2463,5,3600,[[2393,40],[2398,40]]],
    [2317,5,3600,[[2392,40],[3683,40]]],
    [2321,5,3600,[[2392,40],[2397,40]]],
    [3695,5,3600,[[2396,40],[2397,40]]],
    [9830,5,3600,[[2389,40],[2390,40]]],
    [3697,5,3600,[[2392,40],[9828,40]]],
    [9838,5,3600,[[2389,40],[3645,40]]],
    [2312,5,3600,[[3683,40],[3779,40]]],
    [3691,5,3600,[[2390,40],[3683,40]]],
    [2319,5,3600,[[2393,40],[3645,40]]],
    [9840,5,3600,[[2389,40],[2401,40]]],
    [3775,5,3600,[[2393,40],[3779,40]]],
    [2328,5,3600,[[2398,40],[3645,40]]],
    [2358,3,3600,[[2463,10],[3725,10],[3828,10]]],
    [2345,3,3600,[[3697,10],[9830,10]]],
    [2344,3,3600,[[2317,10],[9832,10]]],
    [2367,3,3600,[[2319,10],[3691,10],[3693,10]]],
    [17392,3,3600,[[2312,10],[2327,10]]],
    [2348,3,3600,[[2317,10],[2329,10],[9838,10]]],
    [9834,3,3600,[[2328,10],[9840,10]]],
    [2366,3,3600,[[3695,10],[3775,10],[9840,10]]],
    [2361,3,3600,[[2321,10],[15317,10]]],
    [17898,3,3600,[[2321,10],[9840,10]]],
    [2360,3,3600,[[3693,10],[3695,10]]],
    [2354,3,3600,[[2329,10],[3697,10]]],
    [2352,3,3600,[[2327,10],[44,10]]],
    [9846,3,3600,[[2312,10],[3689,10],[9842,10]]],
    [9848,3,3600,[[3689,10],[9836,10]]],
    [2351,3,3600,[[3828,10],[9842,10]]],
    [2349,3,3600,[[2328,10],[9832,10],[9836,10]]],
    [2346,3,3600,[[2312,10],[2319,10]]],
    [12836,3,3600,[[2329,10],[2463,10]]],
    [17136,3,3600,[[3691,10],[9838,10]]],
    [28974,3,3600,[[3725,10],[3775,10]]],
    [2867,1,3600,[[2354,6],[17392,6],[17898,6]]],
    [2868,1,3600,[[2348,6],[2366,6],[9846,6]]],
    [2869,1,3600,[[2360,6],[17136,6],[2398,40]]],
    [2870,1,3600,[[2344,6],[9848,6],[2393,40]]],
    [2871,1,3600,[[2346,6],[9834,6],[12836,6]]],
    [2872,1,3600,[[2345,6],[2352,6],[2361,6]]],
    [2875,1,3600,[[2351,6],[28974,6],[3645,40]]],
    [2876,1,3600,[[2349,6],[2358,6],[2367,6]]]
  ];
  // PLANETS: planet type -> the five raw resources it has
  var PLANETS = {"temperate":[2268,2305,2288,2287,2073],"barren":[2268,2267,2288,2073,2270],"oceanic":[2268,2288,2287,2073,2286],"ice":[2268,2272,2073,2310,2286],"gas":[2268,2267,2309,2310,2311],"lava":[2267,2307,2272,2306,2308],"storm":[2268,2267,2309,2310,2308],"plasma":[2267,2272,2270,2306,2308]};
  // SKILLS: key -> [type id, names ko en ru ja de es fr]
  var SKILLS = {"cc":[2505,"통제센터 업그레이드","Command Center Upgrades","Модификации наземной базы","司令基地強化","Command Center Upgrades","Actualizaciones del centro de mando","Améliorations de centre de commandement"],"ic":[2495,"행성 관리","Interplanetary Consolidation","Параллельное управление наземными базами","惑星間コンソリデーション","Interplanetary Consolidation","Consolidación interplanetaria","Consolidation interplanétaire"],"acc":[16622,"회계","Accounting","Бухгалтерский учёт","会計","Accounting","Contabilidad","Comptabilité"],"br":[3446,"브로커 인맥","Broker Relations","Брокерское дело","ブローカー関係","Broker Relations","Relaciones de correduría","Relations courtières"],"cce":[33467,"관세 전문화","Customs Code Expertise","Сокращение таможенных издержек","関税知識","Customs Code Expertise","Habilidad de código de aduanas","Expertise du code des douanes"]};
  var BASE = [5, 400, 7200, 60000, 1200000];   // customs base cost per unit, by tier
  var VOL = [0.005, 0.19, 0.75, 3, 50];   // m3 per unit by tier (data/items.js, SDE 2026-12-10: the same for every item of a tier)
  var CC = [[1675, 6000], [7057, 9000], [12136, 12000], [17215, 15000], [21315, 17000], [25415, 19000]];   // CPU, power per command center level
  // CPU, power: basic (P1), advanced (P2, P3), high-tech (P4), launchpad, one link of about 50 km (15 + 0.2/km CPU, 10 + 0.15/km power)
  var FAC = { 1: [200, 800], 2: [500, 700], 3: [500, 700], 4: [1100, 400] }, PAD = [3600, 700], LINK = [25, 18];
  var P0_PER_BASIC = 6000;   // P0 an hour one basic factory uses
  var HUB_JA = { jita: 'ジタ', amarr: 'アマー', dodixie: 'ドディクシー', rens: 'レンズ', hek: 'ヘク' };
  var LANG_IX = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };
  var DEF = { char: 0, hub: 'jita', sell: 'sell', mats: 'buy', zone: 'hs', owner: 5, cc: 4, ic: 4, cce: 3, acc: 4, br: 4, pads: 2, p0: 12000, nFac: 0, tier: 2, sort: 'day', tb: 'hour', from: 0, sys: [], haul: 0, fee: '', view: 'table' };
  // systems that take no colony at all, for their traffic or their story (EVE University, Planetary Industry, 2026-12-27): Amarr, Arnon,
  // Aunia, Auvergne, Balginia, Dodixie, Fricoure, Ichoriya, Irjunen, Isaziwa, Isinokka, Jita, Lustrevik, Motsu, Oursulaert, Rens, Sankkasen, Umokka
  var CLOSED = [30002187, 30005001, 30002657, 30002656, 30002528, 30002659, 30002734, 30045329, 30002792, 30002739, 30001426, 30000142, 30002545, 30002819, 30004969, 30002510, 30002783, 30001409];
  // planet type id -> its key in PLANETS; a type that is not here takes no colony (shattered, scorched barren)
  var PTYPE = { 11: 'temperate', 12: 'ice', 13: 'gas', 2014: 'oceanic', 2015: 'lava', 2016: 'barren', 2017: 'storm', 2063: 'plasma' };
  var HITECH = ['barren', 'temperate'], SYS_MAX = 20;   // where a P4 factory can stand; systems at once

  var item = {}, recipe = {};
  ITEMS.forEach(function (r) { item[r[0]] = { id: r[0], tier: r[1], names: r.slice(2) }; });
  RECIPES.forEach(function (r) { recipe[r[0]] = { out: r[0], qty: r[1], cycle: r[2], inputs: r[3].map(function (x) { return { id: x[0], qty: x[1] }; }) }; });
  var planetOf = {};
  Object.keys(PLANETS).forEach(function (p) { PLANETS[p].forEach(function (id) { (planetOf[id] = planetOf[id] || []).push(p); }); });

  function lv(x) { x = Math.round(+x || 0); return x < 0 ? 0 : x > 5 ? 5 : x; }
  function clampNum(x, lo, hi, d) { x = +x; return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; }

  // tax rate as a fraction: zone hs (high-sec POCO), pc (low/null/WH POCO), npc (NPC office)
  function taxRate(zone, ownerPct, cce) {
    var own = clampNum(ownerPct, 0, 100, 0) / 100;
    if (zone === 'npc') return 0.17;
    if (zone === 'pc') return own;
    return Math.max(0, 0.10 + own - 0.01 * lv(cce));
  }
  // planets a character can run: 1 + Interplanetary Consolidation
  function planets(ic) { return 1 + lv(ic); }
  // factories one planet holds at a command center level, after the launchpads, each with one link
  function factories(tier, cc, pads) {
    var c = CC[lv(cc)], f = FAC[tier] || FAC[2], n = Math.max(0, Math.round(+pads || 0));
    var cpu = c[0] - n * (PAD[0] + LINK[0]), pg = c[1] - n * (PAD[1] + LINK[1]);
    return Math.max(0, Math.min(Math.floor(cpu / (f[0] + LINK[0])), Math.floor(pg / (f[1] + LINK[1]))));
  }
  // factories busy per planet for a tier: P1 from the extraction, others from the command center (or a number set by hand)
  function perPlanet(tier, cfg) {
    if (tier === 1) return clampNum(cfg.p0, 0, 1e6, DEF.p0) / P0_PER_BASIC;
    var n = Math.round(+cfg.nFac || 0);
    return n > 0 ? n : factories(tier, cfg.cc, cfg.pads);
  }

  // the tier a product's chain starts from: P0 mined (0), or that tier bought; never the product's own tier or above
  function fromFor(id, cfg) { return Math.max(0, Math.min(Math.round(+cfg.from || 0), item[id].tier - 1)); }
  function perHour(id) { var r = recipe[id]; return r.qty * 3600 / r.cycle; }
  // planet hours to make qty of id with everything above `from` made on own planets, by the kind of planet the step needs:
  // {P0 id: hours mining it, fac: factory hours on any planet, hi: P4 factory hours}. P1 from mined P0 takes the
  // P0 an hour a planet extracts; higher tiers take factory hours over the factories one planet holds
  function steps(id, qty, cfg, from, out) {
    var r = recipe[id], tier = item[id].tier, add = function (k, h) { out[k] = (out[k] || 0) + h; };
    if (from == null) from = fromFor(id, cfg);
    out = out || {};
    if (tier === 1) {
      var p0 = clampNum(cfg.p0, 0, 1e6, DEF.p0);
      r.inputs.forEach(function (x) { add(x.id, p0 > 0 ? x.qty * qty / r.qty / p0 : Infinity); });
    } else {
      var n = Math.round(+cfg.nFac || 0) || factories(tier, cfg.cc, cfg.pads);
      add(tier === 4 ? 'hi' : 'fac', n > 0 ? qty / perHour(id) / n : Infinity);
    }
    r.inputs.forEach(function (x) { if (item[x.id].tier > from) steps(x.id, x.qty * qty / r.qty, cfg, from, out); });
    return out;
  }
  function planetHours(id, qty, cfg, from) {
    var st = steps(id, qty, cfg, from);
    return Object.keys(st).reduce(function (h, k) { return h + st[k]; }, 0);
  }

  // planets of a system by type, from [index into pt, count, ...] and pt [[type id, ...]] of data/sysinfo.js
  function planetCount(flat, pt) {
    var out = {};
    for (var i = 0; i + 1 < flat.length; i += 2) {
      var k = PTYPE[(pt[flat[i]] || [])[0]];
      if (k) out[k] = (out[k] || 0) + flat[i + 1];
    }
    return out;
  }
  // several systems added up: {type: planets}
  function addPlanets(list) {
    var out = {};
    list.forEach(function (m) { Object.keys(m).forEach(function (k) { out[k] = (out[k] || 0) + m[k]; }); });
    return out;
  }
  function usable(av) { return Object.keys(av).reduce(function (n, k) { return n + av[k]; }, 0); }
  // the planet types of av a step can run on
  function placesFor(step, av) {
    var ok = step === 'hi' ? HITECH : step === 'fac' ? null : planetOf[step] || [];
    return Object.keys(av).filter(function (k) { return av[k] > 0 && (!ok || ok.indexOf(k) >= 0); });
  }
  // can these planets run every step of the product's chain?
  function canMake(id, cfg, av) {
    return Object.keys(steps(id, 1, cfg)).every(function (k) { return placesFor(k, av).length > 0; });
  }
  // how many a character makes a day with all planets on this product's chain. av: the planets there are ({type: n}), or
  // nothing for no limit. Steps that only run on some of the types can't take more hours than those planets have, so the
  // tightest set of types decides (at most 8 types, 256 sets)
  function unitsPerDay(id, cfg, av) {
    var ph = planetHours(id, 1, cfg), pp = planets(cfg.ic);
    if (!(ph > 0 && isFinite(ph))) return 0;
    if (!av) return pp * 24 / ph;
    var st = steps(id, 1, cfg), types = Object.keys(av).filter(function (k) { return av[k] > 0; }), best = Infinity;
    var need = Object.keys(st).map(function (k) { return { h: st[k], on: placesFor(k, av).reduce(function (m, p) { return m | 1 << types.indexOf(p); }, 0) }; });
    for (var set = 0; set < 1 << types.length; set++) {
      var h = 0, n = 0;
      need.forEach(function (x) { if ((x.on & ~set) === 0) h += x.h; });
      types.forEach(function (p, i) { if (set & 1 << i) n += av[p]; });
      if (h > 0) best = Math.min(best, 24 * Math.min(pp, n) / h);
    }
    return best;
  }

  // one product, the batch one factory makes in an hour, with its whole chain down to the starting tier.
  // prices: {typeId: {sell, buy}}; fee: {tax, broker} (fractions); av: the planets there are, see unitsPerDay()
  // -> {id, tier, from, outQty, revenue, cost, tax, haul, profit, unit, margin, perDay, units, inputs: [{id, qty}], missing}
  function row(id, prices, cfg, fee, av) {
    var r = recipe[id], it = item[id];
    if (!r || !it) return null;
    cfg = cfg || DEF; fee = fee || { tax: 0, broker: 0 };
    var from = fromFor(id, cfg), outQty = perHour(id), rate = taxRate(cfg.zone, cfg.owner, cfg.cce), order = cfg.mats === 'order';
    var p = prices[id] || {}, missing = false;
    var perM3 = clampNum(cfg.haul, 0, 1e6, 0), haul = outQty * VOL[it.tier] * perM3;   // the product to the hub
    var outPrice = cfg.sell === 'buy' ? p.buy : p.sell;
    if (outPrice == null) missing = true;
    var revenue = (outPrice || 0) * outQty * (1 - fee.tax - (cfg.sell === 'buy' ? 0 : fee.broker));
    var tax = outQty * BASE[it.tier] * rate, cost = 0;
    // an input of qty: mined P0 is used where it is extracted; a bought one is carried up to the planet (import);
    // a made one leaves its planet (export) and comes in to the next (import), and its own inputs count too
    (function use(rr, qty) {
      rr.inputs.forEach(function (x) {
        var q = x.qty * qty / rr.qty, tin = item[x.id].tier;
        if (tin > from) { tax += q * BASE[tin] * rate * 1.5; use(recipe[x.id], q); return; }
        if (tin === 0 && from === 0) return;
        var ip = prices[x.id] || {}, price = order ? ip.buy : ip.sell;
        if (price == null) missing = true;
        cost += (price || 0) * q * (order ? 1 + fee.broker : 1);
        tax += q * BASE[tin] * rate * 0.5;
        haul += q * VOL[tin] * perM3;
      });
    })(r, outQty);
    var profit = revenue - cost - tax - haul, gross = (outPrice || 0) * outQty, units = unitsPerDay(id, cfg, av);
    return { id: id, tier: it.tier, from: from, outQty: outQty, revenue: revenue, cost: cost, tax: tax, haul: haul, profit: profit,
      unit: profit / outQty, margin: gross > 0 ? profit / gross : null, perDay: profit / outQty * units, units: units,
      inputs: r.inputs.map(function (x) { return { id: x.id, qty: x.qty }; }), missing: missing };
  }
  // a tier's products, all of them or those the planets of av can make
  function makeable(tier, cfg, av) {
    return RECIPES.filter(function (r) { return item[r[0]].tier === tier && (!av || canMake(r[0], cfg, av)); }).map(function (r) { return r[0]; });
  }
  function rows(tier, prices, cfg, fee, av) {
    var out = makeable(tier, cfg, av).map(function (id) { return row(id, prices, cfg, fee, av); });
    var key = cfg && cfg.sort === 'unit' ? 'unit' : cfg && cfg.sort === 'margin' ? 'margin' : 'perDay';
    return out.sort(function (a, b) {
      if (a.missing !== b.missing) return a.missing ? 1 : -1;
      return (b[key] == null ? -Infinity : b[key]) - (a[key] == null ? -Infinity : a[key]);
    });
  }
  // ESI /characters/{id}/skills/ answer -> {cc, ic, cce, acc, br} (active levels; a skill not trained is 0)
  function skillLevels(body) {
    var out = { cc: 0, ic: 0, cce: 0, acc: 0, br: 0 }, by = {};
    ((body && body.skills) || []).forEach(function (s) { by[s.skill_id] = s.active_skill_level != null ? s.active_skill_level : s.trained_skill_level; });
    Object.keys(out).forEach(function (k) { out[k] = lv(by[SKILLS[k][0]]); });
    return out;
  }
  // the fees taken off: 'mkt' the ones saved in the market tab (levels, standings and structure of the seller, also when the
  // tab shows its margins without them), 'own' by the levels on this page. Without a choice the market's, once there are any
  function feeMode(cfg, saved) { return cfg.fee === 'own' || cfg.fee === 'mkt' ? cfg.fee : saved ? 'mkt' : 'own'; }
  function feesFor(cfg, saved, M) {
    if (feeMode(cfg, saved) === 'own') return { tax: M.salesTax(cfg.acc), broker: M.brokerFee(cfg.br, 0, 0) };
    saved = saved && typeof saved === 'object' ? saved : {};
    var d = M.FEE_DEFAULT, level = function (v, def) { return v == null || (saved.v !== 2 && v === 4) ? def : v; };   // as loadFees() in app/mktview.js
    var f = M.fees({ on: true, acc: level(saved.acc, d.acc), br: level(saved.br, d.br), hubs: saved.hubs || {} }, cfg.hub);
    return { tax: f.tax, broker: f.broker };
  }
  function allTypes() { return ITEMS.map(function (r) { return r[0]; }); }

  // what qty of a product takes, made from the starting tier up -> {id, tier, qty, vol, how: make|buy|mine, kids: [same]}
  function tree(id, qty, from) {
    var r = recipe[id], it = item[id];
    if (!it) return null;
    var make = !!r && it.tier > from;
    var n = { id: id, tier: it.tier, qty: qty, vol: qty * VOL[it.tier], how: make ? 'make' : it.tier === 0 && from === 0 ? 'mine' : 'buy', kids: [] };
    if (make) n.kids = r.inputs.map(function (x) { return tree(x.id, x.qty * qty / r.qty, from); });
    return n;
  }
  // a tree's inputs added up by tier: {tier: {qty, vol, items: {id: qty}}}, the product itself left out
  function totals(node) {
    var out = {};
    (function walk(n, top) {
      if (!top) {
        var g = out[n.tier] || (out[n.tier] = { qty: 0, vol: 0, items: {} });
        g.qty += n.qty; g.vol += n.vol; g.items[n.id] = (g.items[n.id] || 0) + n.qty;
      }
      n.kids.forEach(function (k) { walk(k, false); });
    })(node, true);
    return out;
  }
  // the board: what one of a product takes, {id: units}, itself included, and every product it goes into, {id: true}
  function chainOf(id, from) {
    var need = {}, used = {};
    (function walk(n) { need[n.id] = (need[n.id] || 0) + n.qty; n.kids.forEach(walk); })(tree(id, 1, from));
    (function up(x) { RECIPES.forEach(function (r) { if (!used[r[0]] && r[3].some(function (i) { return i[0] === x; })) { used[r[0]] = true; up(r[0]); } }); })(id);
    return { need: need, used: used };
  }
  // what goes into what below a product: inputs, its own direct inputs in recipe order, one branch each; of, {id: [branch]};
  // edges, [input, product, [branch]], each pair once. An input that several branches use has them all
  function links(id, from) {
    var root = tree(id, 1, from), of = {}, pair = {}, edges = [];
    var put = function (list, b) { if (list.indexOf(b) < 0) list.push(b); };
    root.kids.forEach(function (kid, b) {
      (function walk(n, up) {
        var k = n.id + '>' + up;
        put(of[n.id] = of[n.id] || [], b);
        if (!pair[k]) edges.push(pair[k] = [n.id, up, []]);
        put(pair[k][2], b);
        n.kids.forEach(function (x) { walk(x, n.id); });
      })(kid, id);
    });
    return { inputs: root.kids.map(function (k) { return k.id; }), of: of, edges: edges };
  }
  // the lit boxes' order in their columns, {id: place}: each beside what it goes into, so that the lines cross little
  function rankOf(L, id) {
    var at = {}; at[id] = 0;
    [3, 2, 1, 0].forEach(function (k) {
      var list = Object.keys(L.of).map(Number).filter(function (x) { return item[x].tier === k; }).map(function (x) {
        var up = L.edges.filter(function (e) { return e[0] === x; }).map(function (e) { return at[e[1]]; });
        // an input of the picked product itself keeps its recipe's place
        return { id: x, w: L.inputs.indexOf(x) >= 0 && up.length === 1 ? L.inputs.indexOf(x) / L.inputs.length : up.reduce(function (a, b) { return a + b; }, 0) / up.length };
      });
      list.sort(function (a, b) { return a.w - b.w || L.of[a.id][0] - L.of[b.id][0]; }).forEach(function (x, i) { at[x.id] = (i + 0.5) / list.length; });
    });
    return at;
  }
  // the part of those links one input is in: {id: true} of what it takes and of everything it ends up in
  function trace(L, id) {
    var on = {}; on[id] = true;
    (function down(x) { L.edges.forEach(function (e) { if (e[1] === x) { on[e[0]] = true; down(e[0]); } }); })(id);
    (function up(x) { L.edges.forEach(function (e) { if (e[0] === x) { on[e[1]] = true; up(e[1]); } }); })(id);
    return on;
  }
  // how many of a product the material list is for: 1, one factory's hour, or every factory for a day
  function treeQty(id, cfg, av) {
    var r = recipe[id];
    if (!r) return 1;
    if (cfg.tb === 'one') return 1;
    var hour = r.qty * 3600 / r.cycle;
    return cfg.tb === 'day' ? unitsPerDay(id, cfg, av) : hour;
  }

  // ---------- page (browser only) ----------
  var api = null, box = null, cfg = null, built = false;
  var open = {}, prices = null, priceStation = null, priceAt = 0, priceState = '', skillState = '', skillChar = 0, skillGot = null, skOpen = null, reqN = 0;
  var SK = ['cc', 'ic', 'cce', 'acc', 'br'];
  var picked = 0, lines = null, traced = 0, boardRo = null;   // the board: the product lit up, its links(), the input followed, what redraws the lines
  var vols = {};   // 'region:type' -> {value, until}, including zero trades
  // the systems: their names, the planets of wormhole systems read so far, '' | 'wait' | 'fail', and the open suggestions
  var places = null, holes = {}, sysState = '', sysN = 0, sug = [], sugAt = 0;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sso() { return root.WCSSO || null; }
  function mkt() { return root.WCMkt || null; }
  function li(code) { var i = LANG_IX[code]; return i == null ? 1 : i; }
  function nameOf(names, code) { return names[li(code)] || names[1]; }
  function itemName(id) { return nameOf(item[id].names, api.nameLang ? api.nameLang() : api.lang()); }
  function skillName(k) { return nameOf(SKILLS[k].slice(1), api.lang()); }
  function hubs() { return (mkt() && mkt().HUBS) || []; }
  function hubOf(key) { return hubs().filter(function (h) { return h.key === key; })[0] || hubs()[0] || null; }
  function hubName(h) { return api.lang() === 'ja' && HUB_JA[h.key] ? HUB_JA[h.key] : h.key.charAt(0).toUpperCase() + h.key.slice(1); }
  function n2(v) { return api.num(Math.round(v * 100) / 100); }
  function isk(v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v);
    if (a >= 1e12) return n2(v / 1e12) + 'T';
    if (a >= 1e9) return n2(v / 1e9) + 'B';
    if (a >= 1e6) return n2(v / 1e6) + 'M';
    if (a >= 1000) return api.num(Math.round(v));
    return n2(v);
  }
  // item picture from CCP's image server (the same one the d-scan and market pages use)
  function icon(id, size) {
    return '<img class="ds-img pi-ic" src="https://images.evetech.net/types/' + (+id) + '/icon?size=' + (size >= 32 ? 64 : 32) + '" width="' + size + '" height="' + size + '" alt="" loading="lazy">';
  }
  function qtyTxt(v) { return api.num(Math.abs(v) < 10 && v % 1 ? Math.round(v * 100) / 100 : Math.round(v)); }
  function m3(v) { return api.num(v < 10 ? Math.round(v * 100) / 100 : Math.round(v)) + ' m³'; }
  // an input name: a button to its own row when it is made on a planet (P1 and up)
  function inputHtml(id, text) {
    if (item[id].tier < 1) return '<span class="pi-inp">' + icon(id, 16) + esc(text) + '</span>';
    return '<button type="button" class="pi-inp pi-go" data-pigo="' + id + '" title="' + esc(api.t('pi.goTo', itemName(id))) + '">' + icon(id, 16) + esc(text) + '</button>';
  }
  // ---------- the systems whose planets are used ----------
  function dispSec(v) { return v > 0 && v < 0.05 ? 0.1 : Math.round(v * 10) / 10; }   // as app/map.js
  function secOf(p) { return p.wh ? 'w' : p.sec >= 0.5 ? 'h' : p.sec > 0 ? 'l' : 'n'; }
  // every system with its names: New Eden from data/map.js, wormhole space from data/wh.js
  function loadNames() {
    if (places) return Promise.resolve();
    return Promise.all([root.WC_MAP || api.loadScript('data/map.js'), root.WC_WH || api.loadScript('data/wh.js').catch(function () { /* New Eden alone */ })]).then(function () {
      var M = root.WC_MAP, by = {};
      var put = function (id, names, more) {
        more.id = id; more.names = names; more.find = names.map(function (n) { return String(n).toLowerCase(); });
        by[id] = more;
      };
      M.s.forEach(function (r) {
        var g = M.r[M.c[r[9]][3]];
        put(r[0], [r[1], r[2]].concat([11, 12, 13, 14, 15].map(function (k) { return r[k] || r[2]; })),
          { sec: dispSec(r[8]), region: [g[1], g[2]].concat([3, 4, 5, 6, 7].map(function (k) { return g[k] || g[2]; })) });
      });
      ((root.WC_WH && root.WC_WH.s) || []).forEach(function (r) {
        put(31000000 + r[0], [].concat(r[1]), { wh: true, cls: r[2] <= 6 || r[2] === 13 ? 'C' + r[2] : '' });
      });
      places = by;
    });
  }
  function placeName(p) { return nameOf(p.names, api.nameLang ? api.nameLang() : api.lang()) || p.names[0]; }
  // names that begin with the text, then those that contain it; a wormhole's number works without its J
  function findSystems(q) {
    q = String(q || '').trim().toLowerCase();
    if (!q || !places) return [];
    var first = [], inside = [];
    Object.keys(places).forEach(function (id) {
      var p = places[id], at = Math.min.apply(null, p.find.map(function (n) { var i = n.indexOf(q); return i < 0 ? 99 : n === q ? -1 : p.wh && i === 1 ? 0 : i; }));
      if (at === 99 || cfg.sys.indexOf(+id) >= 0) return;
      if (at < 0) first.unshift(p); else if (at === 0) first.push(p); else inside.push(p);
    });
    return first.concat(inside).slice(0, 8);
  }
  // {type: planets} of a system; null until it is read
  function planetsIn(id) {
    if (CLOSED.indexOf(id) >= 0) return {};
    if (holes[id]) return holes[id];
    var D = root.WC_SYS, r = D && D.s[id];
    return r ? planetCount(r[0], D.pt) : null;
  }
  // a wormhole system's planets from ESI, a read for the system and one for each planet
  function readHole(id) {
    var get = function (path) { return root.WCNet.publicJson('https://esi.evetech.net/latest/universe/' + path + '/?datasource=tranquility'); };
    return get('systems/' + id).then(function (s) {
      return Promise.all((s.planets || []).map(function (p) { return get('planets/' + p.planet_id); }));
    }).then(function (list) {
      var n = {};
      list.forEach(function (p) { var k = PTYPE[p.type_id]; if (k) n[k] = (n[k] || 0) + 1; });
      holes[id] = n;
    });
  }
  // the planets of every chosen system together; null with none chosen or while one is still being read
  function avail() {
    if (!cfg.sys.length || sysState) return null;
    var list = cfg.sys.map(planetsIn);
    return list.every(Boolean) ? addPlanets(list) : null;
  }
  function loadPlaces() {
    var n = ++sysN;
    sysState = cfg.sys.length && !(places && cfg.sys.every(planetsIn)) ? 'wait' : '';
    sysOut(); out();
    if (!sysState) return;
    Promise.all([loadNames(), root.WC_SYS || api.loadScript('data/sysinfo.js')]).then(function () {
      var before = cfg.sys.length;
      cfg.sys = cfg.sys.filter(function (id) { return places[id] || id > 31000000 && !root.WC_WH; });   // a system that is gone from the data
      if (cfg.sys.length !== before) store();
      return Promise.all(cfg.sys.filter(function (id) { return !planetsIn(id); }).map(readHole));
    }).then(function () { return ''; }, function () { return 'fail'; }).then(function (st) {
      if (n === sysN) { sysState = st; sysOut(); out(); }
    });
  }
  function setSystems(list) { cfg.sys = list.slice(0, SYS_MAX); store(); loadPlaces(); }
  // the chosen systems, what planets they have, and what stands in the way
  function sysOut() {
    var t = api.t, chips = box && box.querySelector('#piChips'), msg = box && box.querySelector('#piSysMsg'), av = avail();
    if (!chips) return;
    chips.innerHTML = cfg.sys.map(function (id) {
      var p = places && places[id], name = p ? placeName(p) : '…';
      return '<span class="pi-chip"' + (CLOSED.indexOf(id) >= 0 ? ' title="' + esc(t('pi.sysNone')) + '"' : '') + '>' + esc(name) + (p ? ' <small>' + esc(p.wh ? p.cls : p.sec.toFixed(1)) + '</small>' : '') +
        '<button type="button" data-pisysdel="' + id + '" title="' + esc(t('pi.sysDel', name)) + '" aria-label="' + esc(t('pi.sysDel', name)) + '">×</button></span>';
    }).join('') + (cfg.sys.length > 1 ? '<button type="button" class="link" data-pisysdel="all">' + esc(t('pi.sysClear')) + '</button>' : '');
    var inp = box.querySelector('#piSysIn');
    inp.disabled = cfg.sys.length >= SYS_MAX;
    if (!cfg.sys.length) { msg.innerHTML = '<span>' + esc(t('pi.sysTip')) + '</span>'; return; }
    if (sysState === 'wait') { msg.innerHTML = '<span>' + esc(t('pi.sysWait')) + '</span>'; return; }
    if (!av) { msg.innerHTML = '<span class="pi-skb">' + esc(t('pi.sysFail')) + '</span> <button type="button" class="link" data-pisysretry>' + esc(t('room.retry')) + '</button>'; return; }
    var n = usable(av), h = n ? esc(t('pi.sysHas', n, Object.keys(PLANETS).filter(function (k) { return av[k]; }).sort(function (a, b) { return av[b] - av[a]; })
      .map(function (k) { return t('pi.pl.' + k) + ' ' + av[k]; }).join(', '))) : esc(t('pi.sysNone'));
    // the customs office set above does not go with these systems
    var secs = cfg.sys.map(function (id) { return places[id] ? secOf(places[id]) : 'w'; }), high = secs.filter(function (x) { return x === 'h'; }).length;
    var fix = cfg.zone === 'hs' && !high ? 'pc' : cfg.zone === 'pc' && high === secs.length ? 'hs' : '';
    msg.innerHTML = '<b>' + h + '</b>' + (fix ? ' <span class="pi-skc">' + esc(t(fix === 'pc' ? 'pi.sysLow' : 'pi.sysHigh')) + '</span> <button type="button" class="link" data-pizone="' + fix + '">' +
      esc(t('pi.sysZone', t(fix === 'pc' ? 'pi.zonePc' : 'pi.zoneHs'))) + '</button>' : '');
  }
  function sugDraw() {
    var ul = box.querySelector('#piSug'), inp = box.querySelector('#piSysIn');
    ul.hidden = !sug.length;
    inp.setAttribute('aria-expanded', String(!!sug.length));
    ul.innerHTML = sug.map(function (p, i) {
      var name = placeName(p), en = p.names[1] || p.names[0], li0 = p.region ? nameOf(p.region, api.nameLang ? api.nameLang() : api.lang()) + ' · ' + p.sec.toFixed(1) : p.cls;
      return '<li role="option" data-pisys="' + p.id + '" aria-selected="' + (i === sugAt) + '"><span>' + esc(name) + (name !== en ? ' <span class="s-where">' + esc(en) + '</span>' : '') + '</span><span class="s-where">' + esc(li0) + '</span></li>';
    }).join('');
  }
  function sugFor(inp) {
    var q = inp.value;
    loadNames().then(function () { if (inp.isConnected && inp.value === q) { sug = findSystems(q); sugAt = 0; sugDraw(); } }, function () { sysState = cfg.sys.length ? 'fail' : ''; sysOut(); if (!cfg.sys.length) box.querySelector('#piSysMsg').innerHTML = '<span class="pi-skb">' + esc(api.t('pi.sysFail')) + '</span>'; });
  }
  function sugClose() { sug = []; if (box.querySelector('#piSug')) sugDraw(); }
  // a system added from the box, which stays ready for the next one
  function sugPick(id) {
    var inp = box.querySelector('#piSysIn');
    inp.value = ''; sugClose();
    if (cfg.sys.indexOf(id) < 0) setSystems(cfg.sys.concat(id));
    if (!inp.disabled) inp.focus({ preventScroll: true });
  }
  function onKey(e) {
    if (e.target.id !== 'piSysIn' || e.isComposing) return;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && sug.length) { sugAt = Math.max(0, Math.min(sug.length - 1, sugAt + (e.key === 'ArrowDown' ? 1 : -1))); sugDraw(); e.preventDefault(); }
    else if (e.key === 'Enter') { if (sug.length) sugPick(sug[sugAt].id); e.preventDefault(); }
    else if (e.key === 'Escape' && sug.length) { sugClose(); e.stopPropagation(); }
    else if (e.key === 'Backspace' && !e.target.value && cfg.sys.length) setSystems(cfg.sys.slice(0, -1));
  }
  // where a P0 is mined: the planet types of the chosen systems, by system when there are several
  function whereTxt(id) {
    var list = cfg.sys.map(function (sid) {
      var on = placesFor(id, planetsIn(sid) || {}).map(function (k) { return api.t('pi.pl.' + k); }).join('·');
      return on && (cfg.sys.length > 1 && places[sid] ? placeName(places[sid]) + ' ' : '') + on;
    }).filter(Boolean);
    return list.join(', ');
  }

  // every product in a column of its tier. One pressed: what it takes stays lit with the amounts, what it goes into keeps
  // an outline, the rest goes dark. With systems chosen, what their planets can't give is marked
  function boardHtml(av, fe) {
    var t = api.t, from = picked && item[picked].tier ? fromFor(picked, cfg) : 0, c = picked ? chainOf(picked, from) : null, lack = [];
    var L = lines = picked ? links(picked, from) : null, many = !!L && L.inputs.length > 1;
    if (!L || !L.of[traced]) traced = 0;
    var rank = L ? rankOf(L, picked) : {};   // what is lit stands on top of its column, the dark ones under it
    var short = function (it) {   // a P0 no planet has, or a product that has nowhere to be made
      return !!av && (it.tier ? !canMake(it.id, cfg, av) : !placesFor(it.id, av).length);
    };
    var cols = [4, 3, 2, 1, 0].map(function (k) {
      return '<section class="pi-col" data-t="' + k + '"><h3>P' + k + '</h3><div>' + ITEMS.filter(function (r) { return r[1] === k; }).sort(function (x, y) {
        var a = rank[x[0]], b = rank[y[0]];
        return a == null ? b == null ? 0 : 1 : b == null ? -1 : a - b;
      }).map(function (r) {
        var it = item[r[0]], need = c && c.need[it.id], bad = short(it), cls = !c ? '' : it.id === picked ? ' on' : need ? ' need' : c.used[it.id] ? ' used' : ' off';
        var br = need && L.of[it.id] || [], into = !br.length ? '' : '→ ' + L.edges.filter(function (e) { return e[0] === it.id; }).map(function (e) { return itemName(e[1]); }).join(', ');
        if (br.length) cls += br.length > 1 ? ' many' : ' b' + br[0];
        if (need && bad && !k) lack.push(it.id);
        return '<button type="button" class="pi-b' + cls + (bad && !(need && k > 0 && k <= from) ? ' no' : '') + '" data-pipick="' + it.id + '" aria-pressed="' + (it.id === picked) + '">' + icon(it.id, 24) +
          '<span>' + esc(itemName(it.id)) + (into ? '<i class="pi-to">' + esc(into) + '</i>' : '') + '</span>' + (many ? br.map(branchTag).join('') : '') +
          (need && it.id !== picked ? '<small>' + qtyTxt(need) + '</small>' : '') + '</button>';
      }).join('') + '</div></section>';
    }).join('');
    var head = '<p class="note">' + esc(t('pi.boardTip')) + '</p>';
    if (picked) {
      var r = item[picked].tier && prices ? row(picked, prices, cfg, fe, av) : null, vals = !r ? '' : r.missing ? esc(t('pi.noPrice')) :
        esc(t('pi.cUnit')) + ' <b class="' + (r.unit < 0 ? 'pi-neg' : '') + '">' + isk(r.unit) + '</b>' + (r.units > 0 ? ' · ' + esc(t('pi.cDay')) + ' <b class="' + (r.perDay < 0 ? 'pi-neg' : '') + '">' + isk(r.perDay) + '</b>' : '');
      head = '<div class="pi-pick">' + icon(picked, 32) + '<div>' + nameHtml(picked) + '<span class="pi-in"><span>' + esc(t('pi.boardFor')) + '</span>' + (vals ? '<span>' + vals + '</span>' : '') + '</span></div>' +
        (item[picked].tier ? '<button type="button" class="mbtn" data-pirow="' + picked + '">' + esc(t('pi.boardRow')) + '</button>' : '') +
        '<button type="button" class="mbtn" data-pipick="' + picked + '">' + esc(t('pi.boardOff')) + '</button></div>' +
        (many ? '<div class="pi-keys">' + L.inputs.map(function (id, b) {
          return '<button type="button" class="pi-key b' + b + '" data-pitrace="' + id + '">' + branchTag(b) + icon(id, 16) + esc(itemName(id)) + '</button>';
        }).join('') + '</div>' : '') +
        '<p class="pi-trace" id="piTrace" aria-live="polite"></p>' +
        (lack.length ? '<p class="pi-lack">' + esc(t('pi.boardLack', lack.map(itemName).join(', '))) + '</p>' : '') +
        (av && item[picked].tier === 4 && !placesFor('hi', av).length ? '<p class="pi-lack">' + esc(t('pi.p4note')) + '</p>' : '');
    }
    return head + '<div class="pi-board' + (picked ? ' lit' : '') + '">' + (picked ? '<svg class="pi-links" aria-hidden="true"></svg>' : '') + cols + '</div>';
  }
  function branchTag(b) { return '<em class="pi-n b' + b + '">' + (b + 1) + '</em>'; }
  function touch() { return !!(root.matchMedia && root.matchMedia('(hover: none)').matches); }
  // the board is on the page: its lines drawn, again whenever a column changes size (window, font, language)
  function boardUp() {
    if (boardRo) boardRo.disconnect();
    var b = cfg.view === 'board' && picked ? box.querySelector('.pi-board') : null;
    if (!b) return;
    drawLinks(); follow(traced);
    if (!root.ResizeObserver) return;
    if (!boardRo) boardRo = new root.ResizeObserver(function () { drawLinks(); });
    boardRo.observe(b);
    // the boxes too: a font that arrives late can move two of them and leave their column as tall as before
    b.querySelectorAll('.pi-col > div, .pi-b.need').forEach(function (d) { boardRo.observe(d); });
  }
  // a line from every lit input to what it goes into, one for each branch it serves, side by side. They live inside the
  // board, so they scroll with it; the ends are spread along the boxes' edges so that lines into one box stay apart
  function drawLinks() {
    var b = box.querySelector('.pi-board'), svg = b && b.querySelector('.pi-links');
    if (!svg || !lines || !b.clientWidth || getComputedStyle(svg).display === 'none') return;
    var o = b.getBoundingClientRect(), at = {}, outs = {}, ins = {}, h = '';
    var rect = function (id) {
      if (at[id]) return at[id];
      var r = b.querySelector('.pi-b[data-pipick="' + id + '"]').getBoundingClientRect();
      return at[id] = { l: r.left - o.left, r: r.right - o.left, y: r.top - o.top + r.height / 2, h: r.height };
    };
    var all = [];
    lines.edges.forEach(function (e) { e[2].forEach(function (br) { all.push({ a: e[0], z: e[1], b: br }); }); });
    all.forEach(function (x) { (outs[x.a] = outs[x.a] || []).push(x); (ins[x.z] = ins[x.z] || []).push(x); });
    var spread = function (map, key, other) {
      Object.keys(map).forEach(function (id) {
        var list = map[id], r = rect(id), step = Math.min(5, (r.h - 10) / Math.max(1, list.length - 1));
        list.sort(function (p, q) { return rect(p[other]).y - rect(q[other]).y || p.b - q.b; }).forEach(function (x, i) { x[key] = r.y + (i - (list.length - 1) / 2) * step; });
      });
    };
    spread(outs, 'y1', 'z'); spread(ins, 'y2', 'a');
    all.forEach(function (x) {
      var x1 = rect(x.a).r, x2 = rect(x.z).l, bend = Math.max(14, Math.min(60, (x2 - x1) / 2));
      h += '<path class="b' + x.b + '" data-a="' + x.a + '" data-z="' + x.z + '" data-b="' + x.b + '" d="M' + [x1, x.y1].map(Math.round).join(' ') + 'C' + [x1 + bend, x.y1, x2 - bend, x.y2, x2, x.y2].map(Math.round).join(' ') + '"/>';
    });
    svg.setAttribute('width', b.clientWidth); svg.setAttribute('height', b.clientHeight);
    svg.innerHTML = h;
    follow(traced);
  }
  // one lit input followed: only its own lines and boxes stay bright, and a line of text says where it goes. 0: all of them
  function follow(id) {
    var b = box.querySelector('.pi-board'), p = box.querySelector('#piTrace');
    if (!b || !lines) return;
    var on = id && lines.of[id] ? trace(lines, id) : null;
    b.classList.toggle('follow', !!on);
    b.querySelectorAll('.pi-b').forEach(function (e) { e.classList.toggle('hot', !!on && !!on[e.dataset.pipick]); });
    b.querySelectorAll('.pi-links path').forEach(function (e) { e.classList.toggle('hot', !!on && !!on[e.dataset.a] && !!on[e.dataset.z] && lines.of[id].indexOf(+e.dataset.b) >= 0); });
    box.querySelectorAll('.pi-key').forEach(function (e) { e.setAttribute('aria-pressed', String(+e.dataset.pitrace === id)); });
    if (!p) return;
    var into = on ? lines.edges.filter(function (e) { return e[0] === id; }).map(function (e) { return itemName(e[1]); }).join(', ') : '';
    p.textContent = on ? itemName(id) + ' → ' + into + (touch() ? ' · ' + api.t('pi.traceAgain') : '') : lines.edges.length ? api.t(touch() ? 'pi.traceTap' : 'pi.traceTip') : '';
  }
  // the lit input under the pointer or the focus; the followed one again when it leaves
  function onPoint(e) {
    if (cfg.view !== 'board' || !lines || e.pointerType === 'touch') return;
    var x = e.target.closest && e.target.closest('.pi-b.need, .pi-key');
    follow(x ? +(x.dataset.pipick || x.dataset.pitrace) : traced);
  }
  // a product's name, which opens its market page: in the full app here, from pi.html in a window of its own
  function nameHtml(id) {
    var name = esc(itemName(id)), tip = ' title="' + esc(api.t('ap.openItem')) + '"';
    if (api.openItem) return '<button type="button" class="pi-mkt" data-pimkt="' + id + '"' + tip + '>' + name + '</button>';
    return api.itemUrl ? '<a class="pi-mkt" target="_blank" rel="noopener" href="' + esc(api.itemUrl(id)) + '"' + tip + '>' + name + '</a>' : '<b>' + name + '</b>';
  }
  // the material list under a row: every input down to P0 with amount and volume, then the sums by tier
  function treeHtml(id) {
    var t = api.t, av = avail(), q = treeQty(id, cfg, av), root = tree(id, q, fromFor(id, cfg)), sums = totals(root), lines = [];
    (function walk(n, depth) {
      lines.push('<li style="--d:' + depth + '"><span class="pi-tn">' + (depth ? inputHtml(n.id, itemName(n.id)) : '<span class="pi-inp">' + icon(n.id, 16) + '<b>' + esc(itemName(n.id)) + '</b></span>') +
        (depth && !n.kids.length ? '<em class="pi-tag pi-' + n.how + '">' + esc(t(n.how === 'mine' ? 'pi.tagMine' : 'pi.tagBuy')) + '</em>' : '') +
        (av && n.how === 'mine' ? '<small class="pi-where">' + esc(whereTxt(n.id)) + '</small>' : '') +
        '</span><span class="pi-tq">' + qtyTxt(n.qty) + '</span><span class="pi-tv">' + m3(n.vol) + '</span></li>');
      n.kids.forEach(function (k) { walk(k, depth + 1); });
    })(root, 0);
    var tiers = Object.keys(sums).map(Number).sort(function (a, b) { return b - a; });
    return '<div class="pi-tree-in"><div class="seg pi-tb" role="radiogroup" aria-label="' + esc(t('pi.more')) + '">' +
      [['one', t('pi.tbOne')], ['hour', t('pi.tbHour')], ['day', t('pi.tbDay')]].map(function (o) {
        return '<button type="button" role="radio" data-pitb="' + o[0] + '" aria-checked="' + (cfg.tb === o[0]) + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div>' +
      '<p class="pi-tfor">' + esc(t('pi.treeFor', itemName(id), qtyTxt(q), m3(root.vol))) + '</p>' +
      '<ul class="pi-tl">' + lines.join('') + '</ul>' +
      '<ul class="pi-sum">' + tiers.map(function (k) {
        var g = sums[k];
        return '<li><b>' + esc(t('pi.sum', 'P' + k, qtyTxt(g.qty), m3(g.vol))) + '</b><span class="pi-in">' + Object.keys(g.items).map(function (x) {
          return inputHtml(+x, itemName(+x) + ' ' + qtyTxt(g.items[x]));
        }).join(' ') + '</span></li>';
      }).join('') + '</ul><p class="note">' + esc(t('pi.sumNote')) + '</p></div>';
  }
  function pct2(x) { return api.num(Math.round(x * 10000) / 100) + '%'; }
  function pct(x) { return x == null || !isFinite(x) ? '–' : api.num(Math.round(x * 1000) / 10) + '%'; }

  // saved settings, each value checked
  function readCfg(v) {
    v = v && typeof v === 'object' ? v : {};
    var c = {}, pick = function (k, ok) { c[k] = ok.indexOf(v[k]) >= 0 ? v[k] : DEF[k]; };
    pick('sell', ['sell', 'buy']); pick('mats', ['buy', 'order']); pick('zone', ['hs', 'pc', 'npc']);
    pick('tier', [1, 2, 3, 4]); pick('sort', ['day', 'unit', 'margin']); pick('tb', ['one', 'hour', 'day']); pick('fee', ['', 'mkt', 'own']); pick('view', ['table', 'board']);
    c.hub = typeof v.hub === 'string' ? v.hub : DEF.hub;
    ['cc', 'ic', 'cce', 'acc', 'br'].forEach(function (k) { c[k] = v[k] == null ? DEF[k] : lv(v[k]); });
    c.char = +v.char > 0 ? +v.char : 0;
    c.from = Math.round(clampNum(v.from, 0, 3, DEF.from));
    c.owner = clampNum(v.owner, 0, 100, DEF.owner);
    c.pads = Math.round(clampNum(v.pads, 0, 3, DEF.pads));
    c.p0 = Math.round(clampNum(v.p0, 0, 1e6, DEF.p0));
    c.haul = clampNum(v.haul, 0, 1e6, DEF.haul);
    c.nFac = Math.round(clampNum(v.nFac, 0, 99, 0));
    c.sys = (Array.isArray(v.sys) ? v.sys : []).map(Number).filter(function (x, i, l) { return x % 1 === 0 && x > 30000000 && x < 32000000 && l.indexOf(x) === i; }).slice(0, SYS_MAX);
    return c;
  }
  function store() { api.save('pi', cfg); }
  function fee() {
    var m = mkt();
    return m ? feesFor(cfg, api.load('mktFees', null), m) : { tax: 0, broker: 0 };
  }
  // the units traded a day of the products shown, read in the background and put in their cells as they come
  function volCell(id, units) {
    var h = hubOf(cfg.hub), x = h && vols[h.region + ':' + id], v = x && x.until > Date.now() ? x.value : null;
    if (typeof v !== 'number') return v === 'fail' ? '–' : '…';
    var share = v > 0 ? units / v : null;
    return qtyTxt(v) + (share == null || !(units > 0) ? '' : '<small class="pi-units' + (share > 1 ? ' pi-skc' : '') + '">' + esc(api.t('pi.volShare', share < 0.001 ? '<0.1%' : pct(share))) + '</small>');
  }
  function loadVols(list) {
    var m = mkt(), h = hubOf(cfg.hub);
    if (!m || !h || !m.history) return;
    list.forEach(function (r) {
      var k = h.region + ':' + r.id, entry = vols[k];
      if (entry && entry.until > Date.now()) return;
      entry = vols[k] = { until: Infinity };
      var put = function (v) {
        if (vols[k] !== entry) return;   // refreshed or changed hubs meanwhile
        entry.value = v;
        entry.until = Date.now() + (v === 'fail' ? 60000 : 6 * 36e5);
        var td = box.querySelector('td[data-pivol="' + r.id + '"]'), now = hubOf(cfg.hub);
        if (td && now && now.region === h.region) td.innerHTML = volCell(r.id, +td.dataset.units);
      };
      m.history(h.region, r.id, { background: true }).then(function (x) { var s = m.summary(x); put(s ? s.vol30 : 0); }, function () { put('fail'); });
    });
  }

  function opts(list, cur) {
    return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
  }
  function lvls(k) { return opts([0, 1, 2, 3, 4, 5].map(function (n) { return [n, String(n)]; }), cfg[k]); }
  function sel(k, list, label, now) { return '<label class="pi-f"><span>' + esc(label) + '</span><select data-pi="' + k + '">' + opts(list, now == null ? cfg[k] : now) + '</select></label>'; }
  function numIn(k, label, max, step) {
    return '<label class="pi-f"><span>' + esc(label) + '</span><input type="number" inputmode="numeric" min="0" max="' + max + '" step="' + step + '" data-pi="' + k + '" value="' + esc(cfg[k]) + '"></label>';
  }

  function form() {
    var t = api.t, s = sso(), chars = s ? s.chars() : [];
    if (cfg.char && !chars.some(function (c) { return c.id === cfg.char; })) cfg.char = 0;
    var charList = [[0, t('pi.manual')]].concat(chars.map(function (c) { return [c.id, c.name]; }));
    // the character comes first; its skills are filled in and shown as one line, the five levels folded away
    // (open by hand, or while there is no character or its skills could not be read)
    var h = '<div class="pi-cfg"><div class="pi-who"><label class="pi-f pi-char"><span>' + esc(t('pi.char')) + '</span><select data-pi="char">' + opts(charList, cfg.char) + '</select></label>' +
      '<p class="pi-skl" id="piSkMsg" aria-live="polite"></p></div>' +
      '<details class="pi-skd" id="piSkd"' + (skOpenNow() ? ' open' : '') + '><summary>' + esc(t(cfg.char ? 'pi.skEdit' : 'pi.skLv')) + '</summary><div class="pi-set">' +
      SK.map(function (k) {
        return '<label class="pi-f"><span>' + esc(skillName(k)) + '</span><select data-pi="' + k + '">' + lvls(k) + '</select></label>';
      }).join('') + '</div></details>' +
      '<div class="pi-set">' +
      sel('hub', hubs().map(function (x) { return [x.key, hubName(x)]; }), t('pi.hub')) +
      sel('sell', [['sell', t('pi.sellS')], ['buy', t('pi.sellB')]], t('pi.sell')) +
      sel('mats', [['buy', t('pi.matsB')], ['order', t('pi.matsO')]], t('pi.mats')) +
      sel('zone', [['hs', t('pi.zoneHs')], ['pc', t('pi.zonePc')], ['npc', t('pi.zoneNpc')]], t('pi.zone')) +
      (cfg.zone === 'npc' ? '' : numIn('owner', t('pi.owner'), 100, 0.5)) +
      numIn('p0', t('pi.p0'), 1000000, 500) + numIn('nFac', t('pi.facN'), 99, 1) +
      numIn('haul', t('pi.haul'), 1000000, 50) +
      sel('fee', [['mkt', t('pi.feeMkt')], ['own', t('pi.feeOwn')]], t('pi.fee'), feeMode(cfg, api.load('mktFees', null))) +
      sel('pads', [0, 1, 2, 3].map(function (n) { return [n, String(n)]; }), t('pi.pads')) +
      '</div>' +
      '<div class="pi-sys"><label for="piSysIn">' + esc(t('pi.sys')) + '</label><div class="pi-sysrow"><span class="pi-chips" id="piChips"></span>' +
      '<div class="end-box"><input id="piSysIn" class="end-in" type="text" role="combobox" aria-expanded="false" aria-controls="piSug" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="' + esc(t('pi.sysPh')) + '">' +
      '<ul class="suggest" id="piSug" role="listbox" hidden></ul></div></div><p class="pi-sysmsg" id="piSysMsg" aria-live="polite"></p></div></div>' +
      '<div class="seg pi-view" role="radiogroup" aria-label="' + esc(t('pi.view')) + '">' + ['table', 'board'].map(function (v) {
        return '<button type="button" role="radio" data-piview="' + v + '" aria-checked="' + (cfg.view === v) + '">' + esc(t(v === 'table' ? 'pi.viewTable' : 'pi.viewBoard')) + '</button>';
      }).join('') + '</div>' +
      '<div class="seg pi-tiers" role="radiogroup" aria-label="' + esc(t('pi.tier')) + '">' + [1, 2, 3, 4].map(function (n) {
        return '<button type="button" role="radio" data-pitier="' + n + '" aria-checked="' + (cfg.tier === n) + '">P' + n + '</button>';
      }).join('') + '</div>' +
      '<div class="pi-from"><span>' + esc(t('pi.from')) + '</span><div class="seg" role="radiogroup" aria-label="' + esc(t('pi.from')) + '" id="piFrom"></div></div>' +
      '<p class="pi-layout" id="piLayout"></p><div id="piOut" class="pi-out"></div>' +
      '<div class="pi-foot"><span class="note" id="piAt" aria-live="polite"></span><button type="button" class="mbtn" id="piRefresh">' + esc(t('pi.refresh')) + '</button></div>' +
      '<p class="note">' + esc(t('pi.note')) + '</p>';
    box.querySelector('.pi-body').innerHTML = h;
    sug = [];
    skillMsg(); sysOut();
  }

  function skOpenNow() { return skOpen != null ? skOpen : !cfg.char || skillState === 'bad'; }
  // the line beside the character: skills applied (and their levels), changed by hand, loading, failed, or how to fill them
  function skillMsg() {
    var el = box && box.querySelector('#piSkMsg'), t = api.t, s = sso();
    if (!el) return;
    var lv = SK.map(function (k) { return '<span class="pi-lv">' + esc(skillName(k)) + ' <b>' + cfg[k] + '</b></span>'; }).join('');
    var changed = skillGot && skillState === 'ok' && SK.some(function (k) { return cfg[k] !== skillGot[k]; });
    if (!cfg.char) {
      var tip = s && s.available() ? (s.chars().length ? t('pi.skPick') : t('pi.loginTip')) : '';
      el.innerHTML = tip ? '<span class="pi-skh">' + esc(tip) + '</span>' : '';
    } else if (s && !s.enabled('skill', cfg.char)) {
      el.innerHTML = '<button type="button" class="link" data-pigrant>' + esc(t('sso.skillGrant')) + '</button>';
    } else if (skillState === 'ok') {
      el.innerHTML = (changed ? '<span class="pi-skh pi-skc">✎ ' + esc(t('pi.skChanged')) + '</span>' : '<span class="pi-skh pi-sko">✓ ' + esc(t('pi.skAuto')) + '</span>') + lv +
        (changed ? '<button type="button" class="link" data-pireset="1">' + esc(t('pi.skReset')) + '</button>' : '');
    } else el.innerHTML = '<span class="pi-skh' + (skillState === 'bad' ? ' pi-skb' : '') + '">' + esc(t(skillState === 'bad' ? 'pi.skillsBad' : 'pi.skillsWait')) + '</span>';
  }
  // skills of the chosen character from ESI; the selects stay editable afterwards
  function loadSkills() {
    var s = sso(), id = cfg.char;
    if (!id || !s || !s.enabled('skill', id)) return;
    skillState = 'wait'; skillChar = id; skillMsg();
    s.esi('/characters/' + id + '/skills/', { char: id }).then(function (r) {
      if (cfg.char !== id) return;
      var k = skillLevels(r.body);
      Object.keys(k).forEach(function (x) { cfg[x] = k[x]; });
      skillGot = k; skillState = 'ok'; store(); form(); out();
    }, function () { if (cfg.char === id) { skillState = 'bad'; skillGot = null; form(); } });
  }

  function loadPrices(force) {
    var m = mkt(), h = hubOf(cfg.hub), n = ++reqN;
    var station = h && h.station;
    if (force || station !== priceStation) vols = {};
    if (station !== priceStation) { prices = null; priceAt = 0; priceStation = station; }
    if (!m || !h) { priceState = 'fail'; out(); return; }
    priceState = 'wait'; out();
    m.stationPrices(h.station, allTypes()).then(function (p) {
      if (n !== reqN) return;
      prices = p; priceAt = p.at || Date.now(); priceState = ''; out();
    }, function () { if (n === reqN) { priceState = 'fail'; out(); } });
  }

  function out() {
    var t = api.t, el = box && box.querySelector('#piOut');
    if (!el) return;
    var av = avail(), board = cfg.view === 'board', tier = board && picked ? Math.max(1, item[picked].tier) : cfg.tier, fr = Math.min(cfg.from, tier - 1), pp = planets(cfg.ic);
    // no more planets than there are; P4 alone stands on two types
    if (av) pp = Math.min(pp, tier === 4 && fr === 3 ? HITECH.reduce(function (n, k) { return n + (av[k] || 0); }, 0) : usable(av));
    // with systems chosen, how many products of each tier their planets can make
    box.querySelectorAll('[data-pitier]').forEach(function (b) { b.innerHTML = 'P' + b.dataset.pitier + (av ? ' <small>' + makeable(+b.dataset.pitier, cfg, av).length + '</small>' : ''); });
    // where the chain starts: P0 mined, or a lower tier bought; a tier's own products can't be a start
    box.querySelector('.pi-from').hidden = tier === 1 || board && !picked;
    box.querySelector('.pi-tiers').hidden = board;
    box.querySelector('#piLayout').hidden = board && !(picked && item[picked].tier);
    box.querySelector('#piFrom').innerHTML = [0, 1, 2, 3].filter(function (k) { return k < tier; }).map(function (k) {
      return '<button type="button" role="radio" data-pifrom="' + k + '" aria-checked="' + (fr === k) + '">' + esc(k ? t('pi.fromBuy', 'P' + k) : t('pi.fromMine')) + '</button>';
    }).join('');
    box.querySelector('#piLayout').textContent = tier === 1 ? t('pi.layoutP1', pp, api.num(cfg.p0), n2(perPlanet(1, cfg))) :
      t('pi.layout', pp, perPlanet(tier, cfg)) + (cfg.nFac > 0 ? '' : ' ' + t('pi.ccAt', cfg.cc)) +
      (fr < tier - 1 ? ' ' + t('pi.layoutChain') : '');
    var fe = fee(), at = box.querySelector('#piAt'), h = hubOf(cfg.hub);
    at.textContent = priceState === 'wait' ? t('pi.loading') : priceState === 'fail' ? t('pi.priceFail') :
      priceAt && h ? t('pi.priceAt', hubName(h), api.ago ? api.ago(priceAt) : '') + ' · ' + t('fee.sum', pct2(fe.tax), pct2(fe.broker)) : '';
    if (board && !(cfg.sys.length && !av)) { el.innerHTML = boardHtml(av, fe); boardUp(); return; }
    if (!prices || (cfg.sys.length && !av)) { el.innerHTML = ''; return; }   // never the whole list under a system that is not read yet
    var list = rows(tier, prices, cfg, fe, av);
    if (!list.length) {
      el.innerHTML = '<p class="note">' + esc(!usable(av) ? t('pi.sysNone') : tier === 4 && !placesFor('hi', av).length ? t('pi.p4note') : t('pi.sysEmpty', 'P' + tier)) + '</p>';
      return;
    }
    var sortCol = function (k, label) {
      return '<th class="num"><button type="button" class="pi-sort' + (cfg.sort === k ? ' on' : '') + '" data-pisort="' + k + '" aria-pressed="' + (cfg.sort === k) + '">' + esc(label) + '</button></th>';
    };
    var hdr = '<thead><tr><th class="pi-hn">' + esc(t('pi.cItem')) + '</th>' + sortCol('unit', t('pi.cUnit')) + '<th class="num pi-hh">' + esc(t('pi.cHour')) + '</th>' +
      sortCol('day', t('pi.cDay')) + sortCol('margin', t('pi.cMargin')) + '<th class="num pi-hh" title="' + esc(t('pi.volNote')) + '">' + esc(t('mkt.vol30')) + '</th></tr></thead>';
    var body = list.map(function (r) {
      var cls = function (v) { return v != null && v < 0 ? ' pi-neg' : ''; };
      var from = r.inputs.map(function (x) {
        var nm = itemName(x.id) + ' ×' + api.num(x.qty);
        if (tier === 1) nm += ' (' + (av ? placesFor(x.id, av) : planetOf[x.id] || []).map(function (p) { return t('pi.pl.' + p); }).join(', ') + ')';
        return inputHtml(x.id, nm);
      }).join(' ');
      var o = !!open[r.id];
      var name = '<div class="pi-name"><button type="button" class="pi-more" data-pimore="' + r.id + '" aria-expanded="' + o + '" title="' + esc(t('pi.more')) + '" aria-label="' + esc(t('pi.more')) + '">' + (o ? '−' : '+') + '</button>' +
        icon(r.id, 32) + '<div>' + nameHtml(r.id) + '<span class="pi-in">' + from + '</span></div></div>';
      var sub = o ? '<tr class="pi-tree"><td colspan="6">' + treeHtml(r.id) + '</td></tr>' : '';
      if (r.missing) {
        return '<tr class="pi-miss" data-piid="' + r.id + '"><td>' + name + '</td><td class="num" colspan="5">' + esc(t('pi.noPrice')) + '</td></tr>' + sub;
      }
      var l = function (k) { return ' data-l="' + esc(t(k)) + '"'; };
      return '<tr data-piid="' + r.id + '"><td>' + name + '</td>' +
        '<td class="num' + cls(r.unit) + '"' + l('pi.cUnit') + '>' + isk(r.unit) + '</td><td class="num' + cls(r.profit) + '"' + l('pi.cHour') + '>' + isk(r.profit) + '</td>' +
        '<td class="num' + (r.perDay > 0 ? ' pi-pos' : cls(r.perDay)) + '"' + l('pi.cDay') + '><b>' + isk(r.perDay) + '</b><small class="pi-units">' + esc(t('pi.perDayN', qtyTxt(r.units)) + (cfg.haul > 0 ? ' · ' + m3(r.units * VOL[r.tier]) : '')) + '</small></td><td class="num' + cls(r.margin) + '"' + l('pi.cMargin') + '>' + pct(r.margin) + '</td>' +
        '<td class="num" data-pivol="' + r.id + '" data-units="' + r.units + '"' + l('mkt.vol30') + '>' + volCell(r.id, r.units) + '</td></tr>' + sub;
    }).join('');
    el.innerHTML = '<div class="pi-scroll"><table class="ds-t pi-t mc">' + hdr + '<tbody>' + body + '</tbody></table></div>' +
      (tier === 4 ? '<p class="note">' + esc(t('pi.p4note')) + '</p>' : '') +
      (av ? '<p class="note">' + (tier > 1 && fr > 0 ? esc(t('pi.sysBuy')) + ' ' : '') + esc(t(fr > 0 && tier > 1 ? 'pi.sysCap' : 'pi.sysNote')) + '</p>' : '') +
      '<p class="note">' + esc(t('pi.volNote')) + (cfg.haul > 0 ? ' ' + esc(t('pi.haulNote')) : '') + '</p>';
    loadVols(list);
  }

  function onChange(e) {
    var x = e.target.closest('[data-pi]');
    if (!x) return;
    var k = x.dataset.pi, v = x.value, next = {};
    Object.keys(cfg).forEach(function (q) { next[q] = cfg[q]; });
    next[k] = ['hub', 'sell', 'mats', 'zone', 'fee'].indexOf(k) >= 0 ? v : +v;
    var before = cfg;
    cfg = readCfg(next);
    store();
    if (k === 'char') { skillState = ''; skillGot = null; skOpen = null; form(); loadSkills(); }
    else if (SK.indexOf(k) >= 0) skillMsg();
    else if (k === 'zone' && (before.zone === 'npc') !== (cfg.zone === 'npc')) form();
    if (k === 'zone') sysOut();
    if (k === 'hub') loadPrices(); else out();
  }
  function tierButtons() {
    box.querySelectorAll('[data-pitier]').forEach(function (y) { y.setAttribute('aria-checked', String(+y.dataset.pitier === cfg.tier)); });
  }
  // an input's own row: its tier's tab, scrolled to and marked for a moment
  function goTo(id) {
    if (!item[id] || item[id].tier < 1) return;
    cfg.tier = item[id].tier; store(); tierButtons(); out();
    var tr = box.querySelector('tr[data-piid="' + id + '"]');
    if (!tr) return;
    if (tr.scrollIntoView) tr.scrollIntoView({ block: 'center', behavior: 'smooth' });
    tr.classList.add('pi-hit');
    setTimeout(function () { tr.classList.remove('pi-hit'); }, 1600);
  }
  function onClick(e) {
    if (e.target.closest('[data-pigrant]')) {
      var s = sso(), id = cfg.char;
      if (s && id) s.login(s.featureScopes(['skill']), false, id).then(function () {
        if (cfg.char === id) loadSkills();
      }, function () { skillMsg(); });
      return;
    }
    var b = e.target.closest('[data-pitier],[data-pisort],[data-pigo],[data-pimore],[data-pitb],[data-pifrom],[data-pireset],[data-pisys],[data-pisysdel],[data-pisysretry],[data-pizone],[data-pimkt],[data-pipick],[data-pitrace],[data-pirow],[data-piview],#piRefresh');
    if (!b) return;
    if (b.dataset.pireset) {
      if (skillGot) SK.forEach(function (k) { cfg[k] = skillGot[k]; });
      store(); form(); out(); return;
    }
    if (b.dataset.piview) {
      cfg.view = b.dataset.piview; store();
      box.querySelectorAll('[data-piview]').forEach(function (x) { x.setAttribute('aria-checked', String(x.dataset.piview === cfg.view)); });
      out(); return;
    }
    if (b.dataset.pipick) {
      var was = picked, bid = +b.dataset.pipick;
      if (touch() && b.matches('.pi-b.need') && traced !== bid) { traced = bid; follow(bid); return; }   // no pointer to follow with: the first tap does it
      traced = 0;
      picked = bid === was ? 0 : bid; out();
      var pb = box.querySelector('.pi-b[data-pipick="' + bid + '"]'), top = box.querySelector('.pi-view');
      if (pb) pb.focus({ preventScroll: true });
      if (picked && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' });   // the summary stands above the board
      return;
    }
    if (b.dataset.pitrace) { traced = traced === +b.dataset.pitrace ? 0 : +b.dataset.pitrace; follow(traced); return; }
    if (b.dataset.pirow) { cfg.view = 'table'; form(); goTo(+b.dataset.pirow); return; }
    if (b.dataset.pimkt) { api.openItem(+b.dataset.pimkt); return; }
    if (b.dataset.pisys) { sugPick(+b.dataset.pisys); return; }
    if (b.dataset.pisysdel) {
      setSystems(b.dataset.pisysdel === 'all' ? [] : cfg.sys.filter(function (id) { return id !== +b.dataset.pisysdel; }));
      box.querySelector('#piSysIn').focus({ preventScroll: true }); return;
    }
    if ('pisysretry' in b.dataset) { loadPlaces(); return; }
    if (b.dataset.pizone) { cfg.zone = b.dataset.pizone; store(); form(); out(); return; }
    if (b.id === 'piRefresh') { loadPrices(true); return; }
    if (b.dataset.pigo) { goTo(+b.dataset.pigo); return; }
    if (b.dataset.pimore) { var id = +b.dataset.pimore; open[id] = !open[id]; out(); return; }
    if (b.dataset.pitb) { cfg.tb = b.dataset.pitb; store(); out(); return; }
    if (b.dataset.pifrom) { cfg.from = +b.dataset.pifrom; store(); out(); return; }
    if (b.dataset.pitier) {
      cfg.tier = +b.dataset.pitier;
      tierButtons();
    } else cfg.sort = b.dataset.pisort;
    store(); out();
  }

  // a: the utility tab's api ({t, lang, nameLang, num, load, save, ago}); el: the page's section
  function init(a, el) {
    api = a; box = el;
    cfg = readCfg(api.load('pi', null));
    box.innerHTML = '<div class="card util-own pi"><h2 class="util-h" id="piH"></h2><div class="pi-body"></div></div>';
    box.addEventListener('change', onChange);
    box.addEventListener('click', onClick);
    box.addEventListener('input', function (e) { if (e.target.id === 'piSysIn') sugFor(e.target); });
    box.addEventListener('keydown', onKey);
    box.addEventListener('pointerover', onPoint);
    box.addEventListener('focusin', function (e) { if (!touch()) onPoint(e); });
    box.addEventListener('mousedown', function (e) { if (e.target.closest('#piSug')) e.preventDefault(); });   // the box keeps the focus until the click lands
    box.addEventListener('focusin', function (e) { if (e.target.id === 'piSysIn') { loadNames().catch(function () { /* said when a name is typed */ }); if (e.target.value) sugFor(e.target); } });
    box.addEventListener('focusout', function (e) { if (e.target.id === 'piSysIn') sugClose(); });
    // the folded skill levels stay as the user left them while the form is drawn again
    box.addEventListener('toggle', function (e) { if (e.target && e.target.id === 'piSkd') skOpen = e.target.open; }, true);
    var s = sso();
    if (s && s.on) s.on(function () { if (built) { form(); out(); } });
  }
  function feeSel() { var el = box.querySelector('[data-pi="fee"]'); if (el) el.value = feeMode(cfg, api.load('mktFees', null)); }
  // the page opened: build it the first time, read prices and skills when missing
  function show() {
    if (!box) return;
    if (!built) { built = true; setLang(); } else { feeSel(); out(); }   // the market's fees may have changed meanwhile
    if (cfg.sys.length && sysState !== 'wait' && !avail()) loadPlaces();
    if ((!prices || Date.now() - priceAt >= 36e5) && priceState !== 'wait') loadPrices();
    if (cfg.char && skillChar !== cfg.char) loadSkills();
    if (wanted) { var id = wanted; wanted = 0; cfg.view = 'table'; form(); goTo(id); }
  }
  var wanted = 0;   // a product another page asked for, shown once the page stands
  function setLang() {
    if (!box || !built) return;
    box.querySelector('#piH').textContent = api.t('util.pi');
    form(); out();
  }

  var WCPI = {
    ITEMS: ITEMS, RECIPES: RECIPES, PLANETS: PLANETS, SKILLS: SKILLS, BASE: BASE, DEF: DEF,
    taxRate: taxRate, planets: planets, factories: factories, perPlanet: perPlanet, row: row, rows: rows,
    fromFor: fromFor, planetHours: planetHours, unitsPerDay: unitsPerDay,
    skillLevels: skillLevels, allTypes: allTypes, readCfg: readCfg, VOL: VOL, tree: tree, totals: totals, treeQty: treeQty,
    steps: steps, planetCount: planetCount, addPlanets: addPlanets, canMake: canMake, makeable: makeable, PTYPE: PTYPE, feeMode: feeMode, feesFor: feesFor, chainOf: chainOf, links: links, trace: trace, rankOf: rankOf,
    init: init, show: show, setLang: setLang, put: function (type) { wanted = type; },
    reload: function () {   // the sync wrote them
      if (!api) return;
      cfg = readCfg(api.load('pi', null));
      if (!built) return;
      var h = hubOf(cfg.hub);
      form();
      if ((h && h.station) !== priceStation) loadPrices();
      loadPlaces();
    }
  };
  if (typeof module === 'object' && module.exports) module.exports = WCPI;
  else root.WCPI = WCPI;
})(typeof window !== 'undefined' ? window : this);
