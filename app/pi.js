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
  var CC = [[1675, 6000], [7057, 9000], [12136, 12000], [17215, 15000], [21315, 17000], [25415, 19000]];   // CPU, power per command center level
  // CPU, power: basic (P1), advanced (P2, P3), high-tech (P4), launchpad, one link of about 50 km (15 + 0.2/km CPU, 10 + 0.15/km power)
  var FAC = { 1: [200, 800], 2: [500, 700], 3: [500, 700], 4: [1100, 400] }, PAD = [3600, 700], LINK = [25, 18];
  var P0_PER_BASIC = 6000;   // P0 an hour one basic factory uses
  var HUB_JA = { jita: 'ジタ', amarr: 'アマー', dodixie: 'ドディクシー', rens: 'レンズ', hek: 'ヘク' };
  var LANG_IX = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };
  var DEF = { char: 0, hub: 'jita', sell: 'sell', mats: 'buy', zone: 'hs', owner: 5, cc: 4, ic: 4, cce: 3, acc: 4, br: 4, pads: 2, p0: 12000, nFac: 0, tier: 2, sort: 'day', tb: 'hour', from: 0 };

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
  // planet hours to make qty of id with everything above `from` made on own planets: P1 from mined P0 takes the
  // P0 an hour a planet extracts; higher tiers take factory hours over the factories one planet holds
  function planetHours(id, qty, cfg, from) {
    var r = recipe[id], tier = item[id].tier, h;
    if (from == null) from = fromFor(id, cfg);
    if (tier === 1) {
      var p0 = clampNum(cfg.p0, 0, 1e6, DEF.p0);
      h = p0 > 0 ? r.inputs.reduce(function (s, x) { return s + x.qty * qty / r.qty; }, 0) / p0 : Infinity;
    } else {
      var n = Math.round(+cfg.nFac || 0) || factories(tier, cfg.cc, cfg.pads);
      h = n > 0 ? qty / perHour(id) / n : Infinity;
    }
    r.inputs.forEach(function (x) { if (item[x.id].tier > from) h += planetHours(x.id, x.qty * qty / r.qty, cfg, from); });
    return h;
  }
  // how many a character makes a day with all planets on this product's chain
  function unitsPerDay(id, cfg) {
    var ph = planetHours(id, 1, cfg);
    return ph > 0 && isFinite(ph) ? planets(cfg.ic) * 24 / ph : 0;
  }

  // one product, the batch one factory makes in an hour, with its whole chain down to the starting tier.
  // prices: {typeId: {sell, buy}}; fee: {tax, broker} (fractions)
  // -> {id, tier, from, outQty, revenue, cost, tax, profit, unit, margin, perDay, units, inputs: [{id, qty}], missing}
  function row(id, prices, cfg, fee) {
    var r = recipe[id], it = item[id];
    if (!r || !it) return null;
    cfg = cfg || DEF; fee = fee || { tax: 0, broker: 0 };
    var from = fromFor(id, cfg), outQty = perHour(id), rate = taxRate(cfg.zone, cfg.owner, cfg.cce), order = cfg.mats === 'order';
    var p = prices[id] || {}, missing = false;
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
      });
    })(r, outQty);
    var profit = revenue - cost - tax, gross = (outPrice || 0) * outQty, units = unitsPerDay(id, cfg);
    return { id: id, tier: it.tier, from: from, outQty: outQty, revenue: revenue, cost: cost, tax: tax, profit: profit,
      unit: profit / outQty, margin: gross > 0 ? profit / gross : null, perDay: profit / outQty * units, units: units,
      inputs: r.inputs.map(function (x) { return { id: x.id, qty: x.qty }; }), missing: missing };
  }
  function rows(tier, prices, cfg, fee) {
    var out = RECIPES.filter(function (r) { return item[r[0]].tier === tier; }).map(function (r) { return row(r[0], prices, cfg, fee); });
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
  function allTypes() { return ITEMS.map(function (r) { return r[0]; }); }

  // m3 per unit by tier (data/items.js, SDE 2026-12-10: the same for every item of a tier)
  var VOL = [0.005, 0.19, 0.75, 3, 50];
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
  // how many of a product the material list is for: 1, one factory's hour, or every factory for a day
  function treeQty(id, cfg) {
    var r = recipe[id];
    if (!r) return 1;
    if (cfg.tb === 'one') return 1;
    var hour = r.qty * 3600 / r.cycle;
    return cfg.tb === 'day' ? unitsPerDay(id, cfg) : hour;
  }

  // ---------- page (browser only) ----------
  var api = null, box = null, cfg = null, built = false;
  var open = {}, prices = null, priceAt = 0, priceState = '', skillState = '', skillChar = 0, skillGot = null, skOpen = null, reqN = 0;
  var SK = ['cc', 'ic', 'cce', 'acc', 'br'];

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
  // the material list under a row: every input down to P0 with amount and volume, then the sums by tier
  function treeHtml(id) {
    var t = api.t, q = treeQty(id, cfg), root = tree(id, q, fromFor(id, cfg)), sums = totals(root), lines = [];
    (function walk(n, depth) {
      lines.push('<li style="--d:' + depth + '"><span class="pi-tn">' + (depth ? inputHtml(n.id, itemName(n.id)) : '<span class="pi-inp">' + icon(n.id, 16) + '<b>' + esc(itemName(n.id)) + '</b></span>') +
        (depth && !n.kids.length ? '<em class="pi-tag pi-' + n.how + '">' + esc(t(n.how === 'mine' ? 'pi.tagMine' : 'pi.tagBuy')) + '</em>' : '') +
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
  function pct(x) { return x == null || !isFinite(x) ? '–' : api.num(Math.round(x * 1000) / 10) + '%'; }

  // saved settings, each value checked
  function readCfg(v) {
    v = v && typeof v === 'object' ? v : {};
    var c = {}, pick = function (k, ok) { c[k] = ok.indexOf(v[k]) >= 0 ? v[k] : DEF[k]; };
    pick('sell', ['sell', 'buy']); pick('mats', ['buy', 'order']); pick('zone', ['hs', 'pc', 'npc']);
    pick('tier', [1, 2, 3, 4]); pick('sort', ['day', 'unit', 'margin']); pick('tb', ['one', 'hour', 'day']);
    c.hub = typeof v.hub === 'string' ? v.hub : DEF.hub;
    ['cc', 'ic', 'cce', 'acc', 'br'].forEach(function (k) { c[k] = v[k] == null ? DEF[k] : lv(v[k]); });
    c.char = +v.char > 0 ? +v.char : 0;
    c.from = Math.round(clampNum(v.from, 0, 3, DEF.from));
    c.owner = clampNum(v.owner, 0, 100, DEF.owner);
    c.pads = Math.round(clampNum(v.pads, 0, 3, DEF.pads));
    c.p0 = Math.round(clampNum(v.p0, 0, 1e6, DEF.p0));
    c.nFac = Math.round(clampNum(v.nFac, 0, 99, 0));
    return c;
  }
  function store() { api.save('pi', cfg); }
  function fee() {
    var m = mkt();
    return m ? { tax: m.salesTax(cfg.acc), broker: m.brokerFee(cfg.br, 0, 0) } : { tax: 0, broker: 0 };
  }

  function opts(list, cur) {
    return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
  }
  function lvls(k) { return opts([0, 1, 2, 3, 4, 5].map(function (n) { return [n, String(n)]; }), cfg[k]); }
  function sel(k, list, label) { return '<label class="pi-f"><span>' + esc(label) + '</span><select data-pi="' + k + '">' + opts(list, cfg[k]) + '</select></label>'; }
  function numIn(k, label, max, step) {
    return '<label class="pi-f"><span>' + esc(label) + '</span><input type="number" inputmode="numeric" min="0" max="' + max + '" step="' + step + '" data-pi="' + k + '" value="' + esc(cfg[k]) + '"></label>';
  }

  function form() {
    var t = api.t, s = sso(), chars = s ? s.chars() : [];
    if (cfg.char && !chars.some(function (c) { return c.id === cfg.char; })) cfg.char = 0;
    var charList = [[0, t('pi.manual')]].concat(chars.map(function (c) { return [c.id, c.name]; }));
    // the character comes first; its skills are filled in and shown as one line, the five levels folded away
    // (open by hand, or while there is no character or its skills could not be read)
    var h = '<div class="pi-who"><label class="pi-f pi-char"><span>' + esc(t('pi.char')) + '</span><select data-pi="char">' + opts(charList, cfg.char) + '</select></label>' +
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
      sel('pads', [0, 1, 2, 3].map(function (n) { return [n, String(n)]; }), t('pi.pads')) +
      '</div>' +
      '<div class="seg pi-tiers" role="radiogroup" aria-label="' + esc(t('pi.tier')) + '">' + [1, 2, 3, 4].map(function (n) {
        return '<button type="button" role="radio" data-pitier="' + n + '" aria-checked="' + (cfg.tier === n) + '">P' + n + '</button>';
      }).join('') + '</div>' +
      '<div class="pi-from"><span>' + esc(t('pi.from')) + '</span><div class="seg" role="radiogroup" aria-label="' + esc(t('pi.from')) + '" id="piFrom"></div></div>' +
      '<p class="pi-layout" id="piLayout"></p><div id="piOut" class="pi-out"></div>' +
      '<div class="pi-foot"><span class="note" id="piAt" aria-live="polite"></span><button type="button" class="mbtn" id="piRefresh">' + esc(t('pi.refresh')) + '</button></div>' +
      '<p class="note">' + esc(t('pi.note')) + '</p>';
    box.querySelector('.pi-body').innerHTML = h;
    skillMsg();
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
    if (!m || !h) { priceState = 'fail'; out(); return; }
    if (force) prices = null;
    priceState = 'wait'; out();
    m.stationPrices(h.station, allTypes()).then(function (p) {
      if (n !== reqN) return;
      prices = p; priceAt = Date.now(); priceState = ''; out();
    }, function () { if (n === reqN) { priceState = 'fail'; out(); } });
  }

  function out() {
    var t = api.t, el = box && box.querySelector('#piOut');
    if (!el) return;
    var tier = cfg.tier, pp = planets(cfg.ic), fr = Math.min(cfg.from, tier - 1);
    // where the chain starts: P0 mined, or a lower tier bought; a tier's own products can't be a start
    box.querySelector('.pi-from').hidden = tier === 1;
    box.querySelector('#piFrom').innerHTML = [0, 1, 2, 3].filter(function (k) { return k < tier; }).map(function (k) {
      return '<button type="button" role="radio" data-pifrom="' + k + '" aria-checked="' + (fr === k) + '">' + esc(k ? t('pi.fromBuy', 'P' + k) : t('pi.fromMine')) + '</button>';
    }).join('');
    box.querySelector('#piLayout').textContent = tier === 1 ? t('pi.layoutP1', pp, api.num(cfg.p0), n2(perPlanet(1, cfg))) :
      t('pi.layout', pp, perPlanet(tier, cfg)) + (cfg.nFac > 0 ? '' : ' ' + t('pi.ccAt', cfg.cc)) +
      (fr < tier - 1 ? ' ' + t('pi.layoutChain') : '');
    var at = box.querySelector('#piAt'), h = hubOf(cfg.hub);
    at.textContent = priceState === 'wait' ? t('pi.loading') : priceState === 'fail' ? t('pi.priceFail') :
      priceAt && h ? t('pi.priceAt', hubName(h), api.ago ? api.ago(priceAt) : '') : '';
    if (!prices) { el.innerHTML = ''; return; }
    var list = rows(tier, prices, cfg, fee()), sortCol = function (k, label) {
      return '<th class="num"><button type="button" class="pi-sort' + (cfg.sort === k ? ' on' : '') + '" data-pisort="' + k + '" aria-pressed="' + (cfg.sort === k) + '">' + esc(label) + '</button></th>';
    };
    var hdr = '<thead><tr><th class="pi-hn">' + esc(t('pi.cItem')) + '</th>' + sortCol('unit', t('pi.cUnit')) + '<th class="num pi-hh">' + esc(t('pi.cHour')) + '</th>' +
      sortCol('day', t('pi.cDay')) + sortCol('margin', t('pi.cMargin')) + '</tr></thead>';
    var body = list.map(function (r) {
      var cls = function (v) { return v != null && v < 0 ? ' pi-neg' : ''; };
      var from = r.inputs.map(function (x) {
        var nm = itemName(x.id) + ' ×' + api.num(x.qty);
        if (tier === 1) nm += ' (' + (planetOf[x.id] || []).map(function (p) { return t('pi.pl.' + p); }).join(', ') + ')';
        return inputHtml(x.id, nm);
      }).join(' ');
      var o = !!open[r.id];
      var name = '<div class="pi-name"><button type="button" class="pi-more" data-pimore="' + r.id + '" aria-expanded="' + o + '" title="' + esc(t('pi.more')) + '" aria-label="' + esc(t('pi.more')) + '">' + (o ? '−' : '+') + '</button>' +
        icon(r.id, 32) + '<div><b>' + esc(itemName(r.id)) + '</b><span class="pi-in">' + from + '</span></div></div>';
      var sub = o ? '<tr class="pi-tree"><td colspan="5">' + treeHtml(r.id) + '</td></tr>' : '';
      if (r.missing) {
        return '<tr class="pi-miss" data-piid="' + r.id + '"><td>' + name + '</td><td class="num" colspan="4">' + esc(t('pi.noPrice')) + '</td></tr>' + sub;
      }
      var l = function (k) { return ' data-l="' + esc(t(k)) + '"'; };
      return '<tr data-piid="' + r.id + '"><td>' + name + '</td>' +
        '<td class="num' + cls(r.unit) + '"' + l('pi.cUnit') + '>' + isk(r.unit) + '</td><td class="num' + cls(r.profit) + '"' + l('pi.cHour') + '>' + isk(r.profit) + '</td>' +
        '<td class="num' + cls(r.perDay) + '"' + l('pi.cDay') + '><b>' + isk(r.perDay) + '</b><small class="pi-units">' + esc(t('pi.perDayN', qtyTxt(r.units))) + '</small></td><td class="num' + cls(r.margin) + '"' + l('pi.cMargin') + '>' + pct(r.margin) + '</td></tr>' + sub;
    }).join('');
    el.innerHTML = '<div class="pi-scroll"><table class="ds-t pi-t mc">' + hdr + '<tbody>' + body + '</tbody></table></div>' +
      (tier === 4 ? '<p class="note">' + esc(t('pi.p4note')) + '</p>' : '');
  }

  function onChange(e) {
    var x = e.target.closest('[data-pi]');
    if (!x) return;
    var k = x.dataset.pi, v = x.value, next = {};
    Object.keys(cfg).forEach(function (q) { next[q] = cfg[q]; });
    next[k] = ['hub', 'sell', 'mats', 'zone'].indexOf(k) >= 0 ? v : +v;
    var before = cfg;
    cfg = readCfg(next);
    store();
    if (k === 'char') { skillState = ''; skillGot = null; skOpen = null; form(); loadSkills(); }
    else if (SK.indexOf(k) >= 0) skillMsg();
    else if (k === 'zone' && (before.zone === 'npc') !== (cfg.zone === 'npc')) form();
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
    var b = e.target.closest('[data-pitier],[data-pisort],[data-pigo],[data-pimore],[data-pitb],[data-pifrom],[data-pireset],#piRefresh');
    if (!b) return;
    if (b.dataset.pireset) {
      if (skillGot) SK.forEach(function (k) { cfg[k] = skillGot[k]; });
      store(); form(); out(); return;
    }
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
    // the folded skill levels stay as the user left them while the form is drawn again
    box.addEventListener('toggle', function (e) { if (e.target && e.target.id === 'piSkd') skOpen = e.target.open; }, true);
    var s = sso();
    if (s && s.on) s.on(function () { if (built) { form(); out(); } });
  }
  // the page opened: build it the first time, read prices and skills when missing
  function show() {
    if (!box) return;
    if (!built) { built = true; setLang(); }
    if (!prices && priceState !== 'wait') loadPrices();
    if (cfg.char && skillChar !== cfg.char) loadSkills();
  }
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
    init: init, show: show, setLang: setLang,
    reload: function () { if (!api) return; cfg = readCfg(api.load('pi', null)); if (built) { form(); out(); } }   // the sync wrote them
  };
  if (typeof module === 'object' && module.exports) module.exports = WCPI;
  else root.WCPI = WCPI;
})(typeof window !== 'undefined' ? window : this);
