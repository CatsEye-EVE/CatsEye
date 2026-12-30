/* Compact, original gameplay summaries. Community references for terminology;
   CCP support and patch notes for mechanics. No live data or external embeds. */
(function (root) {
  'use strict';
  var indexDate = '2026-12-17';
  var S = 'https://support.eveonline.com/hc/en-us/articles/', W = 'https://wiki.eveuniversity.org/', F = 'https://funzinnu.com/evewiki/', P = 'https://www.eveonline.com/news/view/';
  var sources = {
    security: [['CCP · Exordium', S+'27939780240924-Exordium-Starter-Space'], ['펀즈위키 · 성계 시큐리티', F+'system_security'], ['UniWiki · System security', W+'System_security']],
    crimewatch: [['CCP · Ship safety', S+'205268171-Ship-Safety-Setting'], ['CCP · Suspect timer', S+'203268571-Suspect-Timer'], ['CCP · Criminal timer', S+'203268591-Criminal-Timer'], ['CCP · Weapon timers', S+'203208932-Weapon-and-Logoff-Timers'], ['펀즈위키 · 안전장치', F+'safety']],
    abyss: [['CCP · Abyssal Deadspace', S+'360000852629-Abyssal-Deadspace'], ['CCP · 23.02 / T0', P+'patch-notes-version-23-02'], ['CCP · Suspect and tiers', P+'changes-to-security-status-and-abyssal-filaments'], ['펀즈위키 · 어비셜', F+'abyssal_deadspace'], ['UniWiki · Abyssal Deadspace', W+'Abyssal_Deadspace']],
    scanning: [['CCP · Scanning', S+'203209902-Scanning'], ['UniWiki · Directional scanning', W+'Directional_scanning']],
    travel: [['CCP · Warp disruption', S+'115004925705-Warp-Scrambling-and-Warp-Disruption'], ['CCP · Nullifiers', S+'4500991290908-Interdiction-Nullifiers'], ['UniWiki · Bookmarks', W+'Bookmarks']],
    assets: [['CCP · Asset Safety', S+'208289365-Asset-Safety'], ['UniWiki · Asset safety', W+'Asset_safety']]
  };
  var topics = [
    ['security','safety','highsec hisec lowsec losec nullsec exordium concord truesec 하이섹 로섹 널섹 콩코드 진시큐'],
    ['crimewatch','safety','crimewatch suspect criminal weapons timer safety gcc concord 서스펙트 크리미널 세이프티 무기 타이머 초록 노랑 빨강'],
    ['abyss','pve','abyss abyssal filament t0 t1 t2 t3 t4 t5 t6 weather 어비셜 어비설 필라멘트 티어 날씨 다크 일렉 감마'],
    ['scanning','scan','dscan d-scan directional probe core combat signature anomaly 탐사 탐색 디스캔 차원 스캔 프로브 시그니처 어노말리'],
    ['travel','travel','bubble align warp scram point bookmark nullifier hauling 버블 널리파이어 북마크 얼라인 워프 운송'],
    ['assets','stations','asset safety abandoned structure upwell citadel wormhole 포기 버려진 자산회수 애셋세이프티 업웰 시타델 웜홀']
  ];
  // Additional lookup topics are checked against the specific rule pages linked in their footers.
  sources.logoff = [["CCP · Safe logoff",S+"115001018305-Safe-Logoff"], ["CCP · Logoff timers",S+"203208932-Weapon-and-Logoff-Timers"]];
  topics.push(["logoff","safety","안전 로그오프 · 세이프 로그오프 로그아웃 logoff disconnect pvp timer"]);
  sources.overview = [["CCP · Overview",S+"203273831-Overview-Settings"], ["펀즈위키 · 오버뷰",F+"overview"], ["UniWiki · Overview",W+"Overview"]];
  topics.push(["overview","scan","overview presets filters 오버뷰 프리셋 필터 컴뱃프로브"]);
  sources.clones = [["CCP · Jump clones",S+"203217202-Jump-Clones"], ["UniWiki · Jump clones",W+"Jump_Clones"], ["펀즈위키 · 점프 클론",F+"%EC%A0%90%ED%94%84_%ED%81%B4%EB%A1%A0"]];
  topics.push(["clones","travel","clone jump pod medical implants 점프클론 임플란트 포드 홈스테이션 메디컬"]);
  sources.fatigue = [["CCP · Capital jumps",S+"212726865-Jump-Activation-Cooldown-and-Jump-Fatigue"], ["UniWiki · Capital jumps",W+"Jump_drives"]];
  topics.push(["fatigue","travel","jump fatigue cooldown cyno carrier jdc 캐피탈 점프피로 사이노 쿨다운"]);
  sources.missions = [["CCP · Mission standings",S+"203217152-Standings"], ["UniWiki · Mission standings",W+"Missions"]];
  topics.push(["missions","pve","missions standings lp agent 에이전트 미션 스탠딩 평판 거절"]);
  sources.fw = [["CCP · Faction warfare",S+"27857397762588-Military-Campaigns"], ["UniWiki · Faction warfare",W+"Faction_warfare"]];
  topics.push(["fw","combat","faction warfare fw plex militia lp 팩션워페어 민병대 플렉스 로열티"]);
  sources.tether = [["CCP · Tethering",S+"207568639-Upwell-Structure-Ship-Tethering"], ["펀즈위키 · 테더링",F+"upwell_structure"], ["UniWiki · Tethering",W+"Tethering"]];
  topics.push(["tether","stations","upwell tether dock acl 테더 테더링 도킹 거부 업웰 퀀텀코어"]);
  sources.fees = [["CCP · Broker fees and sales tax",S+"203218962-Broker-Fee-and-Sales-Tax"], ["CCP · Buy and sell orders",S+"203218932-Buy-and-Sell-Orders"], ["펀즈위키 · 마켓 수수료",F+"market"]];
  topics.push(["fees","industry","broker fee sales tax relist margin 중개수수료 판매세 거래세 마진 바이 셀 오더"]);
  sources.courier = [["CCP · Courier contracts",S+"203218982-Courier-Contracts"], ["펀즈위키 · 운송",F+"%EC%9A%B4%EC%86%A1"], ["펀즈위키 · 계약",F+"%EC%BB%A8%ED%8A%B8%EB%9E%99"]];
  topics.push(["courier","industry","courier collateral contract hauling volume hauling 보증금 운송계약 담보 컨트랙 부피"]);
  sources.planetary = [["CCP · Planetary industry",S+"203269871-Planetary-Interaction"], ["펀즈위키 · 행성 개발(PI)",F+"%ED%96%89%EC%84%B1_%EA%B0%9C%EB%B0%9C"], ["UniWiki · Planetary industry",W+"Planetary_Industry"]];
  topics.push(["planetary","industry","planetary interaction industry poco p0 p1 p2 customs pi 행성개발 행성산업 포코 세율 제조"]);
  var related = {abyss:['abyss'], security:['gank'], crimewatch:['gank'], scanning:['dscan','wh:list'], travel:['dscan','wh:jump'], assets:['wh:st'], overview:['dscan'], planetary:['pi']};
  // Six high-sec rows. Values are highest no-suspect tier and permitted maximum.
  var abyssTiers = [['1.0',0,0],['0.9',0,0],['0.8',3,6],['0.7',4,6],['0.6',5,6],['0.5',6,6]];
  var labels = {
    en:{intro:"Search for a wormhole code or a topic.", placeholder:"Search: T4, suspect, probes…", index:"Wiki topics", empty:"No matching topics.", sources:"Sources", checked:"Checked", related:"Related tools", systemSecurity:"System security", noSuspect:"No suspect", suspectOnExit:"Suspect on exit", fallback:"English articles"},
    ko:{intro:"웜홀 코드나 궁금한 내용을 검색하세요.", placeholder:"검색: T4, 서스펙트, 프로브…", index:"위키 주제", empty:"일치하는 항목이 없습니다.", sources:"출처", checked:"확인일", related:"관련 도구", systemSecurity:"성계 시큐리티", noSuspect:"서스펙트 없음", suspectOnExit:"복귀 시 서스펙트", fallback:"영어 본문"},
    ru:{intro:"Краткие ответы на игровые вопросы.", placeholder:"Поиск: T4, suspect, probes…", index:"Темы вики", empty:"Ничего не найдено.", sources:"Источники", checked:"Проверено", related:"Инструменты", systemSecurity:"Безопасность системы", noSuspect:"Без флага подозреваемого", suspectOnExit:"Флаг подозреваемого при выходе", fallback:"Статьи на английском"},
    ja:{intro:"プレイ中によく調べるルールをすばやく確認。", placeholder:"検索：T4、suspect、プローブ…", index:"ウィキの項目", empty:"該当する項目はありません。", sources:"出典", checked:"確認日", related:"関連ツール", systemSecurity:"星系のセキュリティ", noSuspect:"容疑者なし", suspectOnExit:"退出時に容疑者", fallback:"本文は英語"},
    de:{intro:"Kurze Antworten auf häufige Spielfragen.", placeholder:"Suche: T4, suspect, probes…", index:"Wiki-Themen", empty:"Keine passenden Themen.", sources:"Quellen", checked:"Geprüft", related:"Verwandte Werkzeuge", systemSecurity:"Systemsicherheit", noSuspect:"Kein Suspect", suspectOnExit:"Suspect beim Verlassen", fallback:"Artikel auf Englisch"},
    es:{intro:"Respuestas rápidas para consultas habituales.", placeholder:"Buscar: T4, suspect, sondas…", index:"Temas de la wiki", empty:"No hay resultados.", sources:"Fuentes", checked:"Revisado", related:"Herramientas relacionadas", systemSecurity:"Seguridad del sistema", noSuspect:"Sin sospechoso", suspectOnExit:"Sospechoso al salir", fallback:"Artículos en inglés"},
    fr:{intro:"Des réponses rapides aux questions de jeu.", placeholder:"Rechercher : T4, suspect, sondes…", index:"Sujets du wiki", empty:"Aucun sujet trouvé.", sources:"Sources", checked:"Vérifié", related:"Outils associés", systemSecurity:"Sécurité du système", noSuspect:"Sans statut suspect", suspectOnExit:"Suspect à la sortie", fallback:"Articles en anglais"}
  };
  // Heading, one-line answer, then distinct points. Neither wiki's prose or imagery is reproduced.
  var articles = {
    ko: {
      security:['성계 시큐리티 · 하이섹 / 로섹 / 널섹','성계 치안은 지역 규칙, 캐릭터 시큐리티는 내 위법 행위에 따른 평판이다.',[
        '1.0 엑조디엄: 신규 유저 지역. 일반 하이섹과 달리 PvP가 금지되고 세이프티는 초록으로 고정된다.',
        '0.9–0.5 하이섹: 불법 공격에는 CONCORD가 대응하지만, 공격 자체를 막아주지는 않는다.',
        '0.4–0.1 로섹: 일반적인 불법 플레이어 공격에 CONCORD가 오지 않는다. 게이트·스테이션 센트리와 시큐리티 페널티는 별개다.',
        '0.0 이하 널섹과 웜홀: 일반 제국 치안 규칙을 기대하지 말 것. 특수 지역은 별도 규칙을 확인한다.'
      ]],
      crimewatch:['세이프티 · 서스펙트 · 범죄자 · 무기 타이머','초록 세이프티는 내가 저지를 행동을 막는 설정이지, 남이 나를 공격하지 못하게 하는 보호막이 아니다.',[
        '초록: 서스펙트·범죄자 행동 차단. 노랑: 서스펙트까지 허용. 빨강: 세이프티로 차단하지 않음.',
        '서스펙트(용의자) 15분: 다른 플레이어가 합법적으로 공격 가능. 하이섹에서 남의 잔해에서 물건을 가져가면 발생할 수 있다.',
        '범죄자 15분: 하이섹에서 CONCORD가 대응한다. 로섹에서는 적용 조건과 결과가 다르다.',
        '무기 타이머 60초: 활성 중에는 도킹이나 스타게이트 통과가 막힌다. 세션 변경 타이머와는 별개다.'
      ]],
      abyss:['어비셜 데드스페이스 · 티어와 날씨','출발 전 필라멘트 티어·날씨, 복귀 시 서스펙트 여부를 같이 확인.',[
        '필라멘트로 진입해 세 구역을 20분 내 탈출. 시간 초과나 경계 이탈로 함선과 캡슐을 잃을 수 있다.',
        '다크: 속도 증가 / 무기 사거리 감소. 일렉트리컬: 캐퍼시터 재충전 개선 / EM 저항 감소.',
        '엑조틱: 스캔 해상도 증가 / 키네틱 저항 감소. 파이어스톰: 아머 HP 증가 / 열 저항 감소. 감마: 실드 HP 증가 / 폭발 저항 감소.',
        '1.0·0.9는 T0만 가능. 아래 표는 하이섹 조건이며, 서스펙트가 없다고 복귀 지점이 안전한 건 아니다.'
      ]],
      scanning:['D-스캔 · 프로브 · 시그니처','D-스캔은 근처에 무엇이 있는지, 프로브는 워프할 위치를 찾는 도구.',[
        'D-스캔 최대 약 14.3 AU. 먼저 360°로 보고, 대상 방향에 맞춰 각도와 범위를 좁힌다.',
        '결과가 비어도 클로킹, 범위 밖, 필터로 빠진 대상은 확인할 수 없다.',
        '아노말리는 프로브 없이 찾을 수 있지만, 시그니처는 프로브로 100%까지 스캔해야 워프할 수 있다. 코어 프로브는 시그니처, 컴뱃 프로브는 함선 등도 탐지한다.'
      ]],
      travel:['워프 · 버블 · 북마크','목적지뿐 아니라 게이트 접근 방향과 도착 후 다음 워프까지 생각한다.',[
        '버블 같은 광역 워프 차단과 함선에 직접 거는 스크램·디스럽터는 다르다. 인터딕션 널리파이어는 광역 필드용이며, 적용하려면 워프 명령 전에 작동.',
        '세이프 북마크는 빈 공간에서 방향을 바꾸기 좋지만, 컴뱃 프로브에 스캔될 수 있다.',
        '자주 다니는 곳이라면 게이트 관측 지점과 정거장 인스턴트 언독을 미리 만들어 둔다.'
      ]],
      assets:['자산 안전 · 구조물에 보관하기','구조물이 터져도 항상 돌려받는 건 아니다. 적재 전 지역과 구조물 상태부터 확인.',[
        '일반 개인 자산 안전: 5일 후 같은 성계 내 목적지를 고를 수 있고, 20일 동안 옮기지 않으면 자동 이동한다. 회수 비용은 같은 성계 0.5%, 다른 성계 15%.',
        '웜홀·포치벤 Upwell과 일부 특수 구조물(FLEX)은 일반 자산 안전 대상이 아니다. 방치(Abandoned)된 구조물은 파괴 시 자동 발동하지 않는다.',
        '캣츠아이 자산 지도에 보이는 위치와 게임에서 실제로 도킹·인출할 수 있는지는 별개다.'
      ]]
    },
    en: {
      security:['System security · high, low and null','System security sets local rules. Character security status is your own record of unlawful actions.',[
        '1.0 Exordium is starter space. PvP is prohibited and safety is locked to green.',
        '0.9–0.5 highsec: CONCORD reacts to illegal attacks; it does not prevent the initial attack.',
        '0.4–0.1 lowsec: no CONCORD response to ordinary illegal attacks. Gate and station sentries and security penalties are separate.',
        '0.0 and below in nullsec, or in wormhole space: do not count on Empire policing. Check the rules for special regions separately.'
      ]],
      crimewatch:['Safety · suspect · criminal · weapons timers','Green safety limits what you can do. It does not stop another pilot from attacking you.',[
        'Green blocks suspect and criminal actions; yellow allows suspect actions; red removes those blocks.',
        'Suspect lasts 15 minutes and makes you a legal target. Taking items from someone else’s wreck in highsec can start it.',
        'Criminal lasts 15 minutes and brings a CONCORD response in highsec. Lowsec rules and consequences differ.',
        'An active 60-second weapons timer prevents docking and stargate jumps. A session-change timer is separate.'
      ]],
      abyss:['Abyssal Deadspace · tiers and weather','Check the filament tier, weather and whether you’ll be suspect when you return.',[
        'Clear three pockets and exit within 20 minutes. Running out of time or crossing the boundary can cost both ship and capsule.',
        'Dark: faster ships, shorter weapon ranges. Electrical: better capacitor recharge, lower EM resistance.',
        'Exotic: higher scan resolution, lower kinetic resistance. Firestorm: more armor HP, lower thermal resistance. Gamma: more shield HP, lower explosive resistance.',
        'Only T0 works in 1.0 or 0.9. The table shows highsec rules; no suspect flag does not make your exit safe.'
      ]],
      scanning:['D-scan · probes · signatures','D-scan checks what is nearby; probes can get a warpable position.',[
        'D-scan reaches about 14.3 AU. Start at 360°, then narrow angle and range toward the object you want to check.',
        'An empty scan does not rule out cloaked objects, things outside the scan or entries hidden by your filter.',
        'Anomalies do not need probes. Scan signatures to 100% to warp to them. Core probes scan signatures; combat probes can also scan ships and other objects.'
      ]],
      travel:['Warp · bubbles · bookmarks','Check the approach to your next gate and plan where you’ll warp from the other side.',[
        'A bubble is an area effect, unlike a targeted point or scram. An interdiction nullifier counters bubbles, not a targeted tackle. Activate it before issuing warp.',
        'A safe spot gives you an empty grid to regroup on, but combat probes can still find you.',
        'For regular routes, make gate observation bookmarks and instant-undock bookmarks in advance.'
      ]],
      assets:['Asset safety · storing items in structures','Items are not always recoverable after a structure loss. Check the region and structure status before storing them.',[
        'Standard personal asset safety: choose a destination in the same system after 5 days, or it moves automatically after 20 days if left untouched. Recovery costs 0.5% in-system or 15% out of system.',
        'Standard asset safety does not apply to wormhole or Pochven Upwell structures or FLEX structures. It does not trigger automatically when an Abandoned structure is destroyed.',
        'The position shown on Cat’s Eye’s asset map is not a promise that you can dock or retrieve those items.'
      ]]
    }
  };
  articles.ko.logoff = ["안전 로그오프 · 접속을 끊어도 배가 남나?","우주에서 창을 닫는 것과 안전 로그오프는 다르다.",["함선 HUD에서 안전 로그오프를 선택해 30초 카운트가 끝나는 걸 확인한다. 먼저 창을 닫으면 일반 로그오프가 된다.","NPC 로그오프 타이머는 5분, 캡슐리어 타이머는 15분이다. 접속을 끊은 뒤에도 다른 플레이어가 계속 공격하면 캡슐리어 타이머가 갱신된다."]];
  articles.ko.overview = ["오버뷰 · 배나 프로브가 안 보일 때","대상이 없다고 결론 내리기 전에 오버뷰와 D-스캔 필터부터 확인.",["이동 탭에는 게이트·정거장, 전투 탭에는 함선·필요한 드론, 탐사용에는 프로브처럼 목적별 프리셋을 둔다.","D-스캔을 오버뷰 설정에 연동했다면, 선택한 프리셋에 없는 대상은 스캔에 표시되지 않을 수 있다."]];
  articles.ko.clones = ["점프 클론 · 임플란트와 홈 스테이션","점프 클론은 살아 있는 상태에서 갈아타는 몸, 홈 스테이션은 캡슐 사망 후 깨어나는 곳.",["비싼 임플란트는 원래 몸에 남는다. 위험한 이동 전에는 임플란트 없는 클론으로 바꿔 탈 수 있다.","이동 전 클론베이 가동·도킹 권한과 점프 재사용 시간을 확인한다. 업웰 클론베이는 중단될 수 있다."]];
  articles.ko.fatigue = ["캐피탈 점프 · 재사용 대기와 피로도","다음 점프 가능 시각과 점프 피로도는 서로 다른 타이머.",["재사용 대기가 끝나야 다시 점프할 수 있다. 피로도가 남은 상태로 연달아 점프하면 이후 대기가 길어질 수 있다.","경로 확인에 그치지 말고 함선의 사거리, 연료, 목적지 사이노와 도킹 가능 여부, 타이머를 각각 확인한다."]];
  articles.ko.missions = ["미션 평판 · 거절하기 전에 볼 것","같은 에이전트에게 4시간 안에 두 번 거절하면 평판이 떨어질 수 있다.",["미션 수락 전 에이전트, 소속 코퍼레이션, 팩션 평판을 구분해 본다. 미션에 실패해도 평판 페널티가 생길 수 있다.","특정 팩션의 함선·시설 파괴나 스토리라인 완료는 다른 팩션과의 평판에도 영향을 줄 수 있다. 적대 팩션 미션은 수락 전에 확인한다."]];
  articles.ko.fw = ["팩션 워페어 · 플렉스와 LP","출발 전 민병대 상태, 들어갈 수 있는 함급, 성계의 전장 구분을 확인.",["플렉스마다 진입 가능한 함급·종류에 제한이 있다. 비콘에 워프하기 전 인게임 이름과 가속 게이트 설명을 확인한다.","민병대에 가입하면 적 민병대와의 교전 규칙이 달라진다. 현재 전장과 가입 상태는 인게임 전쟁 대시보드에서 본다."]];
  articles.ko.tether = ["테더링 · 도킹과 같은 게 아님","구조물 옆에 도착했어도 테더 표시가 켜졌는지 먼저 확인.",["도킹 권한은 테더를 받기 위한 기본 조건이지만, 구조물 상태나 함선 타이머에 따라 테더가 안 걸릴 수 있다.","사이노로 도착하면 테더 대기 시간이 생길 수 있으며 이 대기는 도킹을 막지는 않는다. 무기 타이머로 인한 도킹 제한은 별개다."]];
  articles.ko.fees = ["마켓 수수료 · 주문 수정과 실제 마진","매수·매도 가격차가 그대로 이익은 아니다.",["즉시 체결이 아닌 주문을 올릴 때 중개 수수료가 생기고, 판매세는 실제 체결 시 판매자에게 부과된다.","주문 가격을 바꾸기 전 변경 창의 재등록 비용을 확인한다. 이미 낸 중개 수수료, 판매세, 운송비까지 빼고 마진을 비교한다."]];
  articles.ko.courier = ["운송 계약 · 담보·부피·도킹 체크","수락하기 전에 부피, 담보, 도킹 권한, 배달 기한, 실제 경로를 확인.",["운송 성공 시 담보를 돌려받는다. 실패하면 담보는 계약 생성자에게 넘어간다.","포장된 화물을 개봉하면 실패 처리된다. 업웰 구조물은 도킹 권한을 따로 확인하고, 배달 행어가 사용 가능한지도 본다."]];
  articles.ko.planetary = ["행성 개발(PI) · 라우팅과 세금","시설을 연결했다고 재료가 자동으로 흐르는 건 아니다.",["추출물과 가공품의 이동 경로를 각각 지정한다. 가공 시설이 멈추면 원료 공급, 저장공간, 링크 용량을 확인한다.","행성 간 운반 전 이용할 커스텀 오피스의 접근과 수출입 세율을 확인. 판매가에서 투입 원가·세금·운송비를 빼고 비교한다."]];
  articles.en.logoff = ["Safe logoff · will my ship stay in space?","Closing the client is not the same as logging off safely.",["Use Log off safely in the ship HUD and let the 30-second countdown finish. Closing the client first causes a normal logoff.","The NPC logoff timer lasts five minutes and the capsuleer timer 15 minutes. Continued attacks by another pilot can refresh the latter even while you are offline."]];
  articles.en.overview = ["Overview · why is that ship or probe missing?","Check your Overview and D-scan filters before deciding that nothing is there.",["Use separate presets for travel, combat and exploration so each one shows the objects that matter for the task.","When D-scan uses an Overview preset, it can hide objects missing from that preset."]];
  articles.en.clones = ["Jump clones · implants and home station","A jump clone is a body you switch to while alive. Your home station is where you wake after capsule loss.",["Implants stay with the body they were installed in. You can switch to a clean clone before a risky trip.","Check clone bay availability, docking access and the jump cooldown before planning a trip around a stored clone."]];
  articles.en.fatigue = ["Capital jumps · cooldown versus fatigue","Jump activation cooldown and jump fatigue are different timers.",["The cooldown must expire before the next jump. Jumping again while fatigue remains can increase the delay on later jumps.","Before departure, check actual ship range, fuel, the destination cyno, docking and both timers."]];
  articles.en.missions = ["Mission standings · before declining","Declining twice from the same agent within four hours can cost standings.",["Distinguish agent, corporation and faction standings. Failing a mission can also cost standings.","Storylines and destroying ships or structures belonging to a faction can affect standings. Check the opposing faction before accepting."]];
  articles.en.fw = ["Faction warfare · complexes and LP","Check enlistment, your ship’s eligibility and the system’s warzone status before undocking.",["Complexes restrict eligible hull sizes or types. Check the site name and acceleration gate requirements in game.","Enlisting changes your engagement rules with enemy militias. Use the in-game war dashboard for your current enlistment and warzone."]];
  articles.en.tether = ["Tethering · not the same as docking","Arriving beside a structure does not mean you are tethered. Check the indicator.",["Docking access is a prerequisite, but structure state and ship timers can still prevent tethering.","Cynosural arrival can delay tethering without delaying docking. A weapons timer can block docking separately."]];
  articles.en.fees = ["Market fees · relisting and actual margin","The difference between the buy and sell prices is not your profit.",["Creating a non-immediate order incurs a broker fee. Sales tax applies to the seller when the transaction takes place.","Check the market’s price-change dialog for any relist fee. Compare margins after broker fees, sales taxes and hauling costs."]];
  articles.en.courier = ["Courier contracts · collateral, volume and access","Before accepting, check package volume, collateral, docking, deadline and the actual route.",["The hauler gets collateral back on successful delivery. If the contract fails, it goes to the issuer.","Opening the courier package fails the contract. Check both docking and delivery hangar availability for Upwell destinations."]];
  articles.en.planetary = ["Planetary industry · routes and taxes","A link between facilities does not move any material unless it has a route.",["Set routes for extracted and processed materials. If a processor stops, check inputs, storage space and link capacity.","Check customs office access and import/export taxes before moving goods between planets. Compare sale proceeds after inputs, taxes and hauling."]];
  // Common pilot questions, grouped by task. Sources cover mechanics, not popularity.
  var wormholes = [['UniWiki · Wormholes', W+'Wormholes'], ['펀즈위키 · 웜홀', F+'%EC%9B%9C%ED%99%80']];
  var scanning = ['CCP · Scanning', S+'203209902-Scanning'];
  var bookmarks = ['UniWiki · Bookmarks', W+'Bookmark'];
  function add(id, group, keywords, refs, ko, en) {
    topics.push([id,group,keywords]);
    sources[id]=refs; articles.ko[id]=ko; articles.en[id]=en;
  }
  add('k162','wh','K162 show info EOL crit reduced lifetime mass 수명 질량 수축 붕괴 롤링',
    wormholes.concat([['UniWiki · Wormhole attributes', W+'Wormhole_attributes']]),
    ['K162 · 이 구멍으로 다시 돌아올 수 있을까?', 'K162는 반대편 입구라는 뜻이다. 코드만 보고 목적지 등급이나 통과 질량을 확정할 수 없다.',[
      '정보 보기에서 남은 수명과 질량 상태를 따로 읽는다. EOL이면 수명이 얼마 안 남았고, 질량이 임계 상태(Crit)면 통과 한 번에 닫힐 수도 있다.',
      '반대편 타입을 알면 웜홀 종류 표에서 1회 통과 한도와 총질량을 비교한다. 총질량은 생성 시 기준값에서 ±10% 차이가 날 수 있다.',
      '예를 들어 1회 한도보다 가벼운 배라도 돌아올 자리가 보장되진 않는다. 비싼 화물을 옮기기 전엔 양쪽 입구를 저장하고 다른 출구도 찾아둔다.'
    ]],
    ['K162 · can I get back through?', 'K162 marks the reverse side. The code alone cannot tell you the destination class or jump mass.',[
      'Check lifetime and mass separately in Show Info. An EOL hole is short on time; a critical hole may close on the very next transit.',
      'With the type from the opposite side, compare the single-jump cap with total mass in Wormhole types. The initial total can vary by ±10% from the listed value.',
      'Being under the single-jump cap does not reserve room for your return. Bookmark both sides and scout a backup exit before moving valuables.'
    ]]);
  add('polar','wh','polarization polarisation polarized 5 min 분극화 양극화 폴라 편광 타이머 왕복',
    wormholes,
    ['분극화 · 왕복은 됐는데 왜 다시 못 넘어가지?', '같은 파일럿이 같은 웜홀을 같은 방향으로 두 번 통과하려면 5분을 기다려야 한다.',[
      '12:00에 A → B, 12:01에 B → A로 돌아왔다면 A → B는 12:05, B → A는 12:06부터 가능하다. 방향마다 따로 센다.',
      '배를 바꿔도 파일럿의 제한은 남는다. 다른 웜홀에는 적용되지 않는다.',
      '첫 왕복을 마친 뒤에는 입구에서 다음 점프에 의존하지 말고 남은 시간을 확인한다. 세션 변경 대기와는 별개다.'
    ]],
    ['Polarization · why is my third jump blocked?', 'One pilot can cross a given hole in a given direction only once every five minutes.',[
      'Cross A → B at 12:00 and return B → A at 12:01. Your next A → B is at 12:05, and B → A at 12:06. Each direction has its own clock.',
      'Changing ships does not clear the pilot’s timer. A different hole has its own timers.',
      'Check the remaining time before relying on another jump to escape. This restriction is separate from a session change.'
    ]]);
  add('rescue','faq','stuck stranded rescue exit lost probes evescout signal cartel 구조 조난 고립 갇힘 갇혔 길 잃 분실 출구 프로브 재연결',
    [scanning, ['Signal Cartel · EvE-Scout Rescue','https://signalcartel.org/stranded-in-a-wormhole-what-now'], wormholes[0]],
    ['웜홀에 갇혔을 때 · 출구도 프로브도 없다면?', '자폭하기 전에 안전한 위치로 이동하고, 북마크와 프로브부터 확인한다.',[
      '개인·공유 북마크에서 현재 성계의 출구를 찾는다. 접속이 끊긴 거라면 프로브 스캐너의 Reconnect to Lost Probes로 수명이 남은 프로브를 다시 연결해 본다.',
      '런처와 프로브가 있다면 다른 시그니처도 스캔한다. 입구가 닫혀도 같은 길로 나갈 필요는 없다. 새 웜홀을 넘으면 워프하기 전에 반대편도 저장한다.',
      '수단이 없다면 아래 Signal Cartel의 EvE-Scout Rescue에서 구조를 요청한다. 위치를 확인해 보급 캐시나 진입 경로를 찾는 방식이라 구조까지 시간이 걸릴 수 있다.'
    ]],
    ['Stranded · no exit bookmark or probes?', 'Before self-destructing, get somewhere safer and check bookmarks and probes.',[
      'Look for personal or shared exit bookmarks in this system. After a disconnect try Reconnect to Lost Probes in the probe scanner before they expire.',
      'With a launcher and probes, scan other signatures. You need not leave by the way you came in. Save the far side of each new hole before warping off.',
      'If stuck, use Signal Cartel’s EvE-Scout Rescue link below. Rescuers check your location for a supply cache or a chain into the system; help may take time.'
    ]]);
  add('sleepers','faq','relic data exploration sleeper forgotten unsecured ghost site npc 랠릭 렐릭 유물 데이터 슬리퍼 고스트 탐사',
    [['UniWiki · Relic and data sites', W+'Relic_and_data_sites'],['UniWiki · Site names', W+'List_of_data_and_relic_sites']],
    ['유물·데이터 사이트 · 슬리퍼가 나올까?', '유물이나 데이터 표시만으로는 구분이 안 된다. 스캔한 사이트 이름의 첫 단어부터 본다.',[
      'Forgotten으로 시작하는 유물 사이트와 Unsecured로 시작하는 데이터 사이트는 슬리퍼 전투를 예상해야 한다. 해킹 전용 프리깃이면 피한다.',
      '일반 해적 사이트와 고스트 사이트는 다르다. Covert Research Facility는 시간 제한과 폭발 위험이 있으니 일반 해킹 사이트처럼 접근하지 않는다.',
      '아래 이름표에서 Safe는 NPC나 폭발 위험을 기준으로 한 표시다. 다른 플레이어가 없는지는 따로 살펴야 한다.'
    ]],
    ['Relic and data sites · are there Sleepers?', 'The relic or data icon is not enough. Read the first words of the site name.',[
      'Expect Sleeper combat in Forgotten relic sites and Unsecured data sites. Skip them in a hacking-only frigate.',
      'A Covert Research Facility is a Ghost Site, not a normal pirate hack. It has time pressure and an explosion risk.',
      'Safe in the linked table describes PvE hazards only. It says nothing about another pilot waiting for you.'
    ]]);
  add('pinpoint','faq','99% 99.9% 100% probe strength pinpoint signature deviation 스캔 강도 탐사 프로브 신호',
    [scanning,['펀즈위키 · 탐험가',F+'career_explorer'],['UniWiki · Probe scanning', W+'Probe_scanning']],
    ['스캔 강도 · 99%에서 올라가지 않을 때', '시그니처는 100%가 돼야 워프할 수 있다. 범위를 줄이기 전에 중심부터 맞춘다.',[
      '프로브를 신호에 맞춘 다음 지도를 옆으로 돌려 높이까지 맞춘다. 범위를 한 단계씩 줄이며 다시 스캔한다.',
      '신호가 사라지면 한 단계 넓혀 다시 잡는다. 아예 목록에 없다면 제외한 결과와 필터부터 확인한다.',
      '가장 좁은 범위에서도 반복해서 막히면 탐사 보너스가 있는 함선, 프로브와 스킬의 스캔 강도를 확인한다.'
    ]],
    ['Probe strength · stuck at 99%?', 'You need 100% to warp to a signature. Recenter before shrinking the scan radius.',[
      'Center the probes on the result and rotate the map to check the vertical axis. Narrow the range one step and scan again.',
      'If you lose the signal, widen the range a step. If it is missing from the list, check ignored results and filters.',
      'Still short at minimum range? Check your hull’s scan bonus, probe strength and scanning skills.'
    ]]);
  add('cloak','faq','gate cloak camp activation point scram bubble nullifier 게이트 클록 클락 캠프 널리파이어 버블',
    [['CCP · Interdiction nullifiers', S+'4500991290908-Interdiction-Nullifiers'], ['UniWiki · Jump cloak', W+'Cloaking#Jump_cloak']],
    ['게이트 캠프 · 점프 직후 뭘 먼저 할까?', '점프 클록은 최대 60초다. 바로 얼라인하지 말고 먼저 주변을 확인한다.',[
      '오버뷰와 디스캔으로 게이트까지의 거리, 주변 함선과 버블 위치를 본다. 이동 명령을 내리면 점프 클록이 풀린다.',
      '버블을 무시하고 워프할 계획이라면 사용 가능한 인터딕션 널리파이어를 워프 명령 전에 켠다. 게이트 클록 중에도 켤 수 있다.',
      '널리파이어는 상대가 직접 건 포인트나 스크램을 해제하지 않는다. 다음 게이트에서도 쓸 수 있는지 재사용 대기를 확인한다.'
    ]],
    ['Gate camp · what do I do after jumping?', 'Jump cloak lasts up to 60 seconds. Look around before issuing an align command.',[
      'Check gate distance, nearby ships and bubble positions on the Overview and D-scan. Moving breaks jump cloak.',
      'To warp through a bubble, activate an available interdiction nullifier before issuing warp. You can activate it under gate cloak.',
      'It does not cancel a targeted point or scram. Check cooldown before relying on it at the next gate.'
    ]]);
  add('perch','faq','bubble gate ping perch tactical drag catch stop gatecamp 게이트 관측 핑 북마크 드래그 버블',
    [bookmarks,['UniWiki · Interdictors', W+'Interdictors'],['UniWiki · Bubbles', W+'Bubble']],
    ['관측 핑 · 게이트에서 멀리 떨어졌는데 왜 버블에 걸리지?', '버블이 목적지 앞에서 멈추게 하거나 뒤로 끌어당길 수 있다. 거리에 더해 진입 각도가 중요하다.',[
      '버블이 목적지에서 500km 이내에 있고 접근 직선이나 그 연장선과 겹치면 캐치·드래그가 가능하다. 게이트 뒤에 둔 버블도 살핀다.',
      '한산할 때 빠른 배로 게이트 간 직선에서 위나 옆으로 벗어나 관측 지점을 저장한다. 게이트로 다시 워프할 수 있게 150km보다 여유 있게 떨어진다.',
      '다음에는 핑으로 먼저 워프해 게이트 주변과 두 번째 워프 경로를 본다. 핑 자체가 다른 게이트와 일직선이면 그 방향에서 접근할 때는 취약하다.'
    ]],
    ['Gate pings · why did a bubble pull me off course?', 'A bubble can stop you short or drag you beyond the gate. Your approach angle matters as much as distance.',[
      'A bubble within 500 km of the destination can intercept the line of travel or its extension. Check behind the gate too.',
      'When quiet, fly a fast ship above or to the side of the gate-to-gate line and bookmark a perch. Stay comfortably over 150 km away so you can warp to the gate.',
      'Next time, warp to the perch and inspect the gate and second leg. A perch in line with another gate may be exposed when approached from that direction.'
    ]]);
  add('dock','faq','insta dock undock bookmark trade hub jita 언독 도킹 인스타 북마크 지타',
    [bookmarks],
    ['지타 도킹·언독 · 북마크는 어디에 찍지?', '도킹용은 도킹 범위 안쪽에, 언독용은 출항 방향 멀리 찍는다.',[
      '도킹: 정거장으로 바로 워프하면 도킹 범위 밖에 떨어지기도 한다. 경계보다 2.5km 이상 안쪽에 저장하고 여러 방향에서 실제 도킹을 시험한다.',
      '언독: 빠른 배로 출항 방향을 따라 수천 km 이동해 저장한다. 언독 각도에 편차가 있어 얼라인 없이 매번 워프할 수 있는 건 아니다.',
      '비싼 화물로 처음 시도하지 않는다. 특히 느린 배는 도착 지점에서 다시 스캔될 수 있다.'
    ]],
    ['Trade hubs · where do I put dock and undock bookmarks?', 'Place the dock mark well inside docking range and the undock mark far down the departure line.',[
      'Dock: a direct warp to station may land outside docking range. Save a point at least 2.5 km inside the boundary and test docking from different directions.',
      'Undock: use a fast ship to travel several thousand kilometers straight out. Departure angles vary, so an instant warp is not guaranteed.',
      'Test with an empty hold. A slow ship can still be probed at the destination.'
    ]]);
  related.k162=['wh:list']; related.polar=['wh:jump']; related.rescue=['wh:st']; related.cloak=['dscan'];
  // Localized search terms and short labels for related questions.
  // Cross-links keep situational answers findable without duplicating them.
  var faqLinks={k162:['rescue','sleepers'], polar:['rescue'], scanning:['pinpoint','sleepers'], travel:['cloak','perch','dock'], tether:['dock']};
  var localTitles = {
    ko:['성계 시큐리티','세이프티·타이머','어비셜 티어·날씨','디스캔·프로브','워프·버블·북마크','자산 안전','안전 로그오프','오버뷰 필터','점프 클론','점프 피로도','미션 평판','팩션 워페어 입문','테더링','마켓 수수료','운송 계약','행성 개발·세금','K162·수명·질량','분극화·왕복 제한','웜홀에 갇혔을 때','유물·데이터와 슬리퍼','스캔이 99%에 멈출 때','점프 클록·널리파이어','관측 핑·드래그 버블','도킹·언독 북마크'],
    en:['System security','Safety & timers','Abyss tiers & weather','D-scan & probes','Warp & bubbles','Asset safety','Safe logoff','Overview filters','Jump clones','Jump fatigue','Mission standings','Getting started with Faction Warfare','Tethering','Market fees','Courier contracts','Planetary industry & taxes','K162, life & mass','Polarization','Stranded in a wormhole','Relic, data & Sleepers','Stuck at 99%','Gate cloak & nullifiers','Gate pings & drag bubbles','Dock & undock bookmarks'],
    ru:['Безопасность систем','Предохранитель и таймеры','Бездны · уровни и эффекты','D-скан и зонды','Варп, пузыри и закладки','Сохранность активов','Безопасный выход','Фильтры обзора','Прыжковые клоны','Усталость от прыжков','Задания и отношения','Введение во фракционные войны','Привязка','Комиссии рынка','Курьерские контракты','Планетарное производство и налоги','K162, срок и масса','Поляризация','Застрял в ВХ','Спящие на объектах','Сканирование на 99%','Маскировка и стабилизаторы нуль-поля','Закладки у врат и пузыри','Закладки входа и выхода'],
    ja:['星系セキュリティ','セーフティとタイマー','アビサル · ティアと天候','Dスキャンとプローブ','ワープ・バブル・ブックマーク','資産保護','安全なログオフ','オーバービューの絞り込み','ジャンプクローン','ジャンプ疲労','ミッションとスタンディング','国家間戦争入門','テザリング','取引手数料','輸送契約','惑星開発と税金','K162・寿命・質量','分極化','ワームホールで遭難したら','遺物・データとスリーパー','スキャンが99%で止まる','ゲートクロークと無効化','ゲート偵察とバブル','入出港ブックマーク'],
    de:['Systemsicherheit','Sicherheit und Timer','Abyss · Stufen und Wetter','D-Scan und Sonden','Warp, Bubbles und Lesezeichen','Asset Safety','Sicher ausloggen','Übersichtsfilter','Sprungklone','Sprungermüdung','Missionen und Ansehen','Einstieg in den Fraktionskrieg','Tethering','Marktgebühren','Kurierverträge','Planetenindustrie und Steuern','K162, Dauer und Masse','Polarisation','Im Wurmloch gestrandet','Relikt-, Datengebiete und Sleeper','Scan bleibt bei 99 %','Sprungtarnung und Nullifier','Gate-Pings und Drag-Bubbles','Lesezeichen zum An- und Abdocken'],
    es:['Seguridad del sistema','Seguridad y temporizadores','Abismo · niveles y clima','Escáner y sondas','Warp, burbujas y marcadores','Seguridad de activos','Cierre de sesión seguro','Filtros de vista general','Clones de salto','Fatiga de salto','Reputación y misiones','Introducción a la guerra de facciones','Anclaje protector','Comisiones del mercado','Contratos de transporte','Industria planetaria e impuestos','K162, duración y masa','Polarización','Atrapado en un agujero de gusano','Reliquias, datos y Sleepers','Escaneo al 99 %','Camuflaje de salto y anuladores','Puntos de observación y burbujas','Marcadores de atraque y salida'],
    fr:['Sécurité des systèmes','Sécurité et minuteurs','Abysses · niveaux et météo','D-scan et sondes','Warp, bulles et signets','Sécurité des biens','Déconnexion sécurisée','Filtres de la vue d’ensemble','Clones de saut','Fatigue de saut','Missions et réputation','Introduction à la guerre de factions','Amarrage','Frais de marché','Contrats de transport','Industrie planétaire et taxes','K162, durée et masse','Polarisation','Bloqué dans un trou de ver','Reliques, données et Sleepers','Scan bloqué à 99 %','Camouflage de saut et neutraliseurs','Points de guet et bulles','Signets d’entrée et de sortie']
  };
  // Stable topic IDs link to individual rows of one searchable FAQ.
  var questions={
    security:['성계 시큐리티에 따라 어떤 위험이 달라지나요?', 'How does system security affect my safety?'],
    crimewatch:['세이프티와 타이머는 언제 공격을 막나요?', 'When do safety settings and timers restrict my actions?'],
    abyss:['어비셜에 들어가기 전 티어와 날씨는 어떻게 확인하나요?', 'Which Abyss tier and weather should I check before entering?'],
    scanning:['D-스캔과 프로브는 언제 쓰나요?', 'When should I use D-scan or probes?'],
    travel:['워프할 때 버블을 어떻게 피하나요?', 'How do I avoid bubbles when warping?'],
    assets:['구조물을 잃으면 자산은 어디서 찾나요?', 'How do I recover assets after losing a structure?'],
    logoff:['안전 로그오프는 언제 가능한가요?', 'When can I log off safely?'],
    overview:['오버뷰에 함선이나 프로브가 안 보이면 어떻게 하나요?', 'Why are ships or probes missing from my overview?'],
    clones:['점프 클론으로 이동하면 임플란트는 어떻게 되나요?', 'What happens to my implants when I jump clones?'],
    fatigue:['점프 피로도와 재사용 대기시간은 어떻게 다른가요?', 'How does jump fatigue differ from the cooldown?'],
    missions:['미션을 거절하면 평판이 떨어지나요?', 'When does declining a mission cost standings?'],
    fw:['팩션 워페어 입문 · 전장과 플렉스는 어떻게 고르나요?', 'Getting started with Faction Warfare · How do I choose a warzone and complex?'],
    tether:['구조물에서 테더링이 안 되는 이유는 뭔가요?', 'Why won’t a structure tether my ship?'],
    fees:['마켓 수수료는 주문과 수정 때 어떻게 붙나요?', 'Which market fees apply when I place or change an order?'],
    courier:['운송 계약 수락 전에 무엇을 확인하나요?', 'What should I check before accepting a courier contract?'],
    planetary:['행성 개발에서 경로와 세금은 어떻게 확인하나요?', 'How do I check planetary routes and taxes?']
  };
  function question(id,row,lang,label) {
    if (lang!=='ko' && lang!=='en') return label;
    return questions[id] ? questions[id][lang==='ko'?0:1] : row[0];
  }
  var host, api, query, result, intro, empty, selected='';
  // The table links open the existing interactive module, not a duplicate of its data.
  function tables() {
    if (!root.WCWhRef) return [];
    var aliases={st:'등급 스태틱 static connections c1 c2 c3 c4 c5 c6',list:'종류 타입 type mass 질량',
      fx:'성계 효과 마그네타 펄사 블랙홀 울프라예 레드자이언트 magnetar pulsar black hole wolf rayet red giant cataclysmic',
      jump:'점프 거리 질량 jump distance mass'};
    return Object.keys(aliases).map(function(key){
      return {tab:key,title:api.t('wr.tab.'+key),aliases:aliases[key]};
    });
  }
  function hasTopic(id) { return Object.hasOwn(articles.en,id); }
  function select(id) {
    selected=hasTopic(id)?id:'';
    query.value='';
    render();
    if (api.scrollTop) api.scrollTop();
  }
  function current() { return query.value.trim()?'':selected; }
  function node(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function norm(s) { return s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[‐‑–—]/g, '-'); }
  function tierRange(first, last) { return first === last ? 'T'+first : 'T'+first+'–T'+last; }
  function tierTable(L) {
    var table = node('table','field-tiers'), head = table.createTHead().insertRow(), body = table.createTBody();
    [L.systemSecurity,L.noSuspect,L.suspectOnExit].forEach(function (v) { var h=node('th','',v); h.scope='col'; head.appendChild(h); });
    abyssTiers.forEach(function (r) {
      var tr = body.insertRow(), th = node('th','',r[0]);
      th.scope='row'; tr.appendChild(th);
      tr.insertCell().textContent=tierRange(0,r[1]); tr.insertCell().textContent=r[1]===r[2] ? '—' : tierRange(r[1]+1,r[2]);
    });
    return table;
  }
  // The full reference and the short FAQ share the same high-sec limits.
  // Type IDs in each weather row follow the tier selector from T0 to T6.
  var abyssNames = ['Tranquil','Calm','Agitated','Fierce','Raging','Chaotic','Cataclysmic'];
  var abyssKo = ['고요한','안정된','불안정한','난폭한','격렬한','혼돈의','파멸의'];
  var weather = [
    ['Dark','암흑','speed','range',[56132,47762,47892,47893,47894,47895,56140]],
    ['Electrical','전기폭풍','cap','em',[56131,47765,47904,47905,47906,47907,56139]],
    ['Exotic','엑조틱','scan','kin',[56133,47761,47888,47889,47890,47891,56141]],
    ['Firestorm','화염폭풍','armor','thermal',[56134,47763,47896,47897,47898,47899,56142]],
    ['Gamma','감마','shield','exp',[56136,47764,47900,47901,47902,47903,56143]]
  ];
  // Each row groups encounters by a recognisable hull or faction, not by an exact wave.
  // Sample sightings indexed by tier. A blank means no example here, never a spawn ban.
  // UniWiki Possible rooms (rev. 233413), supplemented by the T2/T5/T6 guides linked below.
  var roomSources = [
    ['CCP · SDE 3857798','https://developers.eveonline.com/static-data'],
    ['UniWiki · T0–T6', W+'index.php?title=Possible_rooms_in_Abyssal_Deadspace&oldid=233413'],
    ['UniWiki · NPC', W+'Abyssal_Deadspace'],
    ['T2 · Retribution', 'https://www.youtube.com/watch?v=fHumJ_eJtQY&t=395s'],
    ['T5 · Gila', 'https://www.youtube.com/watch?v=Mhg9J-tuhdo'],
    ['T6 · Minmatar Fleet — Duo Jackdaws T6 Dark Abyss Fit']
  ];
  var roomLabels = {
    "marshal": ["마샬방", "Marshal", "마셜 마샬방 마샬룸 CONCORD Disparu Troop EDENCOM"],
    "overmind": ["오버마인드방", "Abyssal Overmind", "로그 드론 battleship rogue drone BS"],
    "deep": ["딥워처방", "Lucid Deepwatcher", "딥와처 슬리퍼 sleeper BS"],
    "karen": ["카렌방", "Karybdis Tyrannos", "카리브디스 카립디스 드리프터 Karen Drifter BS"],
    "leshak": ["레샥방", "Leshak", "레삭 레샤크 트리글라비안 Triglavian BS"],
    "angel": ["엔젤방", "Angel Cartel", "엔젤 카르텔 시나발 Cynabal Lucifer"],
    "sansha": ["산샤방", "Sansha", "나이트 Devoted Knight 산샤스"],
    "tessera": ["드론 배틀크루저방", "Tessera", "BC 배크 테세라 Rogue Drone"],
    "tessella": ["드론 프리깃방", "Tessella", "드론 떼 테셀라 swarm Rogue Drone"],
    "kiki": ["키키모라방", "Kikimora", "키키방 트리글라비안 Triglavian"],
    "vedmak": ["베드막방", "Vedmak", "베드맥 베드마크 트리글라비안 Triglavian"],
    "drek": ["드레카박방", "Drekavac", "드레카백 드렉 트리글라비안 Triglavian"],
    "vila": ["빌라방", "Vila", "빌라 스워머 Vila Swarmer Triglavian"],
    "dama": ["다마빅방", "Damavik", "다마비크 트리글라비안 Triglavian"],
    "sleeper": ["슬리퍼 혼성방", "Lucid / Ephialtes", "시커 슬리퍼 sleeper seeker"],
    "scylla": ["스킬라방", "Scylla Tyrannos", "드리프터 실라 Drifter cruiser"],
    "light": ["에덴컴·콩코드 소형방", "Skybreaker / Pacifier", "스카이브레이커 퍼시파이어 EDENCOM CONCORD Disparu"]};
  // CCP SDE 3857798. Name, raw DPS, spooled DPS, [GJ, seconds, optimal km, falloff km], abilities, web km, physical profile (see tools/build_abyss.py).
  var abyssStats = {
    "47847": ["Sparkneedle Tessella",25,25,[],[],0,[1500,1000,50,[200,0,20.0,40,50],[500,60,35,25,10.0],[450,0,0,0,0]]],
    "47848": ["Emberneedle Tessella",25,25,[],[],0,[1500,1000,50,[200,0,20.0,40,50],[500,50,35,35,10.0],[450,0,0,0,0]]],
    "47849": ["Strikeneedle Tessella",25,25,[],[],0,[1500,1000,50,[550,0,20.0,40,50],[200,50,45.0,25,10.0],[400,0,0,0,0]]],
    "47850": ["Fieldweaver Tessella",0,0,[],["rr"],0,[900,null,75,[500,0,0,0,0],[300,0,0,0,0],[500,0,0,0,0]]],
    "47851": ["Snarecaster Tessella",10,10,[],["webTag"],10,[1500,null,50,[300,0,20.0,40,50],[300,60,35,25,10.0],[400,0,0,0,0]]],
    "47852": ["Fogcaster Tessella",10,10,[],["td"],0,[1000,null,50,[350,0,20.0,40,50],[350,60,35,25,10.0],[300,0,0,0,0]]],
    "47853": ["Gazedimmer Tessella",10,10,[],["damp"],0,[1000,null,50,[350,0,20.0,40,50],[350,60,35,25,10.0],[300,0,0,0,0]]],
    "47854": ["Spotlighter Tessella",10,10,[],["tp"],0,[1000,null,50,[350,0,20.0,40,50],[350,60,35,25,10.0],[300,0,0,0,0]]],
    "47855": ["Blastneedle Tessella",25,25,[],[],0,[1500,1000,50,[550,0,20.0,40,50],[200,50,35,25,20.0],[400,0,0,0,0]]],
    "47856": ["Sparklance Tessella",50,50,[],[],0,[1500,1000,50,[200,0,20.0,40,50],[1000,60,35,25,10.0],[450,0,0,0,0]]],
    "47857": ["Emberlance Tessella",50,50,[],[],0,[1500,1000,50,[200,0,20.0,40,50],[1000,50,35,35,10.0],[450,0,0,0,0]]],
    "47858": ["Strikelance Tessella",50,50,[],[],0,[1500,1000,50,[1100,0,20.0,40,50],[200,50,45.0,25,10.0],[400,0,0,0,0]]],
    "47859": ["Blastlance Tessella",50,50,[],[],0,[1500,1000,50,[1100,0,20.0,40,50],[200,50,35,25,20.0],[400,0,0,0,0]]],
    "47860": ["Plateforger Tessella",0,0,[],["rr"],0,[900,null,75,[300,0,0,0,0],[500,0,0,0,0],[500,0,0,0,0]]],
    "47876": ["Photic Abyssal Overmind",108.64197531,108.64197531,[],[],0,[200,null,465,[9000,0,20.0,40,50],[10000,62.5,51.25,51.25,32.5],[10625,33.0,33.0,33.0,33.0]]],
    "47877": ["Twilit Abyssal Overmind",274.28571429,274.28571429,[],[],0,[250,null,465,[9000,12.5,30.0,47.5,56.25],[10000,68,59.0,77,68],[10625,60,60,60,60]]],
    "47878": ["Bathyic Abyssal Overmind",386.91588785,386.91588785,[],[],0,[300,null,465,[9000,12.5,30.0,47.5,56.25],[20000,68,59.0,59.0,68],[10625,60,60,60,60]]],
    "47879": ["Hadal Abyssal Overmind",472.21238938,472.21238938,[],[],0,[350,null,455,[11875,12.5,30.0,47.5,56.25],[22500,77,70,70,68],[13750,60,60,60,60]]],
    "47880": ["Benthic Abyssal Overmind",594.86146096,594.86146096,[],["webTag"],15,[400,null,455,[11875,21.0,37,53,61],[25750,76,68,68,70],[13750,68,68,68,68]]],
    "47953": ["Drifter Foothold Battleship",100,100,[],[],0,[300,null,400,[40000,50,50,50,50],[10000,50,50,50,50],[20000,null,null,null,null]]],
    "47954": ["Drifter Rearguard Battleship",200,200,[],[],0,[300,null,400,[40000,50,50,50,50],[10000,50,50,50,50],[20000,null,null,null,null]]],
    "47955": ["Drifter Frontline Battleship",300,300,[],[],0,[300,null,400,[40000,50,50,50,50],[10000,50,50,50,50],[20000,null,null,null,null]]],
    "47956": ["Drifter Vanguard Battleship",400,400,[],[],0,[300,null,400,[40000,50,50,50,50],[10000,50,50,50,50],[20000,null,null,null,null]]],
    "47957": ["Drifter Assault Battleship",500,500,[],[],0,[300,null,400,[40000,50,50,50,50],[10000,50,50,50,50],[20000,null,null,null,null]]],
    "47958": ["Drifter Entanglement Cruiser",40,40,[],["webTag"],10,[1000,800,400,[10000,50,50,50,50],[5000,50,50,50,50],[7500,null,null,null,null]]],
    "47959": ["Drifter Nullwarp Cruiser",40,40,[],["scram"],0,[1000,800,400,[10000,50,50,50,50],[5000,50,50,50,50],[7500,null,null,null,null]]],
    "47960": ["Drifter Nullcharge Cruiser",40,40,[150,10,10,0],[],0,[1000,800,400,[10000,50,50,50,50],[5000,50,50,50,50],[7500,null,null,null,null]]],
    "48086": ["Ghosting Damavik",24,60,[],["rr","td"],0,[2800,1400,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48087": ["Starving Vedmak",158.4,396,[360,20,10,5],[],0,[1800,900,660,[2000,0,20.0,40,50],[7000,60,48,53,36],[3000,33.0,33.0,33.0,33.0]]],
    "48088": ["Tangling Damavik",24,60,[],["rr","webTag"],10,[3000,1500,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48089": ["Anchoring Damavik",24,60,[],["rr","scram"],0,[3000,1500,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48090": ["Starving Damavik",24,60,[100,8,4,9],[],0,[2700,1350,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48091": ["Harrowing Vedmak",158.4,396,[],["rr"],0,[2000,1000,660,[2000,0,20.0,40,50],[7000,60,48,53,36],[3000,33.0,33.0,33.0,33.0]]],
    "48092": ["Striking Damavik",24,60,[],["rr"],0,[2900,1450,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48122": ["Striking Leshak",98.56,246.4,[],["rr"],0,[400,null,370,[5000,0,20.0,40,50],[13000,60,48,53,36],[10000,33.0,33.0,33.0,33.0]]],
    "48123": ["Renewing Leshak",98.56,246.4,[],["rr"],0,[400,null,370,[5000,0,20.0,40,50],[13000,60,48,53,36],[10000,33.0,33.0,33.0,33.0]]],
    "48124": ["Tangling Leshak",98.56,246.4,[],["rr","webTag"],15,[400,null,370,[5000,0,20.0,40,50],[13000,60,48,53,36],[10000,33.0,33.0,33.0,33.0]]],
    "48125": ["Starving Leshak",98.56,246.4,[600,24,30,20],["rr"],0,[400,null,370,[5000,0,20.0,40,50],[13000,60,48,53,36],[10000,33.0,33.0,33.0,33.0]]],
    "48126": ["Warding Leshak",98.56,246.4,[],["rr"],0,[400,null,370,[5000,0,20.0,40,50],[13000,60,48,53,36],[10000,33.0,33.0,33.0,33.0]]],
    "48127": ["Blinding Leshak",98.56,246.4,[],["damp","rr"],0,[400,null,370,[5000,0,20.0,40,50],[13000,60,48,53,36],[10000,33.0,33.0,33.0,33.0]]],
    "48234": ["Ephialtes Lancer",36.64,36.64,[],[],0,[1400,1000,150,[2500,10.0,10.0,10.0,10.0],[1500,10.0,10.0,10.0,10.0],[1000,null,null,null,null]]],
    "48235": ["Ephialtes Entangler",24.98,24.98,[],["webTag"],10,[1400,1000,150,[2500,10.0,10.0,10.0,10.0],[1500,10.0,10.0,10.0,10.0],[1000,null,null,null,null]]],
    "48236": ["Ephialtes Spearfisher",24.98,24.98,[],["scram"],0,[1400,1000,150,[2500,10.0,10.0,10.0,10.0],[1500,10.0,10.0,10.0,10.0],[1000,null,null,null,null]]],
    "48237": ["Ephialtes Illuminator",24.98,24.98,[],["tp"],0,[1400,1000,150,[2500,10.0,10.0,10.0,10.0],[1500,10.0,10.0,10.0,10.0],[1000,null,null,null,null]]],
    "48238": ["Ephialtes Dissipator",24.98,24.98,[100,10,8,4],[],0,[1400,1000,150,[2500,10.0,10.0,10.0,10.0],[1500,10.0,10.0,10.0,10.0],[1000,null,null,null,null]]],
    "48239": ["Ephialtes Obfuscator",24.98,24.98,[],["damp"],0,[1400,1000,150,[2500,10.0,10.0,10.0,10.0],[1500,10.0,10.0,10.0,10.0],[1000,null,null,null,null]]],
    "48240": ["Ephialtes Confuser",24.98,24.98,[],["td"],0,[1400,1000,150,[2500,10.0,10.0,10.0,10.0],[1500,10.0,10.0,10.0,10.0],[1000,null,null,null,null]]],
    "48241": ["Lucid Escort",28.16666667,28.16666667,[],["rr"],0,[1750,1400,70,[null,null,null,null,null],[800,50,50,50,50],[900,null,null,null,null]]],
    "48245": ["Lucid Aegis",42.25,42.25,[],["rr"],0,[1000,800,70,[null,null,null,null,null],[1000,50,50,50,50],[1250,null,null,null,null]]],
    "48246": ["Lucid Warden",23.75,23.75,[],["rr","webTag"],10,[1750,1400,70,[null,null,null,null,null],[800,50,50,50,50],[900,null,null,null,null]]],
    "48247": ["Lucid Firewatcher",33.75,33.75,[40,5,5,5],["rr"],0,[1000,800,70,[null,null,null,null,null],[1000,50,50,50,50],[1250,null,null,null,null]]],
    "48248": ["Lucid Watchman",59.85714286,59.85714286,[],["rr"],0,[700,525,150,[null,null,null,null,null],[3500,60,60,60,60],[3250,null,null,null,null]]],
    "48249": ["Lucid Upholder",50.375,50.375,[],["rr","webTag"],10,[800,600,150,[null,null,null,null,null],[3500,60,60,60,60],[3250,null,null,null,null]]],
    "48250": ["Lucid Sentinel",50.375,50.375,[150,10,12,6],["rr"],0,[600,450,150,[null,null,null,null,null],[3500,60,60,60,60],[3250,null,null,null,null]]],
    "48251": ["Lucid Preserver",0,0,[],["rr"],0,[1100,null,100,[null,null,null,null,null],[1200,20.0,20.0,20.0,20.0],[1100,null,null,null,null]]],
    "48252": ["Lucid Deepwatcher",348,348,[],["rr","tp"],0,[100,null,400,[null,null,null,null,null],[22000,70,70,70,70],[25000,null,null,null,null]]],
    "48253": ["Vila Swarmer",8,8,[],[],0,[3500,null,25,[50,0,20.0,40,50],[200,50,35,25,20.0],[100,0,0,0,0]]],
    "48255": ["Harrowing Vila Vedmak",79.2,198,[],[],0,[2000,1000,660,[2000,0,20.0,40,50],[7000,60,48,53,36],[3000,33.0,33.0,33.0,33.0]]],
    "48256": ["Striking Vila Damavik",6,15,[],[],0,[2900,1450,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48257": ["Tangling Vila Damavik",6,15,[],["webTag"],10,[3000,1500,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48258": ["Anchoring Vila Damavik",6,15,[],["scram"],0,[3000,1500,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48259": ["Shining Vila Damavik",6,15,[],["tp"],0,[2800,1400,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48260": ["Blinding Vila Damavik",6,15,[],["damp"],0,[2700,1350,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48261": ["Ghosting Vila Damavik",6,15,[],["td"],0,[2700,1350,192,[500,0,20.0,40,50],[2200,60,48,53,36],[650,33.0,33.0,33.0,33.0]]],
    "48262": ["Sparkgrip Tessera",200,200,[],[],0,[775,null,300,[3000,60,70,70,60],[2300,60,70,70,60],[2500,0,0,0,0]]],
    "48263": ["Embergrip Tessera",200,200,[],[],0,[525,null,300,[3000,60,70,70,60],[2300,60,70,70,60],[2500,0,0,0,0]]],
    "48264": ["Strikegrip Tessera",200,200,[],[],0,[650,null,300,[3000,60,70,70,60],[2300,60,70,70,60],[2500,0,0,0,0]]],
    "48265": ["Blastgrip Tessera",200,200,[],[],0,[900,null,300,[3000,60,70,70,60],[2300,60,70,70,60],[2500,0,0,0,0]]],
    "56138": ["Devoted Hunter",48.88888889,48.88888889,[],[],0,[740,400,49,[2500,5.0,19.0,29.0,40],[700,5.0,19.0,29.0,40],[675,null,null,null,null]]],
    "56148": ["Devoted Knight",148.57142857,148.57142857,[160,10,10,3],["webTag"],10,[580,270,660,[6500,25,62,56.0,40],[1500,50,20.0,25,35],[2000,null,null,null,null]]],
    "56150": ["Striking Kikimora",83.33333333,208.33333333,[],["rr"],0,[1400,450,192,[1100,0,20.0,40,50],[2900,60,48,53,36],[1300,33.0,33.0,33.0,33.0]]],
    "56151": ["Ghosting Kikimora",83.33333333,208.33333333,[],["rr","td"],0,[1400,450,192,[1100,0,20.0,40,50],[2900,60,48,53,36],[1300,33.0,33.0,33.0,33.0]]],
    "56152": ["Tangling Kikimora",83.33333333,208.33333333,[],["rr","webTag"],10,[1400,450,192,[1100,0,20.0,40,50],[2900,60,48,53,36],[1300,33.0,33.0,33.0,33.0]]],
    "56159": ["Renewing Rodiva",65.1,162.75,[],["rr"],0,[1900,380,150,[1200,0,20.0,40,50],[4700,60,48,53,36],[2400,33.0,33.0,33.0,33.0]]],
    "56160": ["Striking Drekavac",115.5,288.75,[],["rr"],0,[450,null,300,[2700,0,20.0,40,50],[9500,60,48,53,36],[6800,33.0,33.0,33.0,33.0]]],
    "56161": ["Shining Drekavac",94.5,236.25,[],["rr","tp"],0,[450,null,300,[2700,0,20.0,40,50],[9500,60,48,53,36],[6800,33.0,33.0,33.0,33.0]]],
    "56162": ["Devoted Fisher",27.588,27.588,[],["webTag"],10,[740,320,49,[1500,5.0,15.0,25,35],[500,5.0,20.0,30.0,40],[525,null,null,null,null]]],
    "56163": ["Devoted Priest",27.588,27.588,[],["rr"],0,[740,400,49,[1500,5.0,15.0,25,35],[500,5.0,20.0,30.0,40],[525,null,null,null,null]]],
    "56164": ["Devoted Trapper",27.588,27.588,[],["scram"],0,[740,400,49,[1500,5.0,15.0,25,35],[500,5.0,20.0,30.0,40],[525,null,null,null,null]]],
    "56165": ["Devoted Smith",27.588,27.588,[120,10,8,5],[],0,[740,400,49,[1500,5.0,15.0,25,35],[500,5.0,20.0,30.0,40],[525,null,null,null,null]]],
    "56166": ["Devoted Lookout",27.588,27.588,[],["damp"],0,[740,400,49,[1500,5.0,15.0,25,35],[500,5.0,20.0,30.0,40],[525,null,null,null,null]]],
    "56167": ["Devoted Herald",27.588,27.588,[],["td"],0,[740,400,49,[1500,5.0,15.0,25,35],[500,5.0,20.0,30.0,40],[525,null,null,null,null]]],
    "56168": ["Devoted Torchbearer",27.588,27.588,[],["tp"],0,[740,400,49,[1500,5.0,15.0,25,35],[500,5.0,20.0,30.0,40],[525,null,null,null,null]]],
    "56170": ["Attacker Pacifier Disparu Troop",39.6,39.6,[],[],0,[2400,1000,150,[1450,30.0,30.0,30.0,30.0],[1450,30.0,30.0,30.0,30.0],[290,30.0,30.0,30.0,30.0]]],
    "56171": ["Arrester Pacifier Disparu Troop",39.6,39.6,[],["webTag"],10,[2400,1000,150,[1450,30.0,30.0,30.0,30.0],[1450,30.0,30.0,30.0,30.0],[290,30.0,30.0,30.0,30.0]]],
    "56172": ["Marker Pacifier Disparu Troop",39.6,39.6,[],["tp"],0,[2400,1000,150,[1450,30.0,30.0,30.0,30.0],[1450,30.0,30.0,30.0,30.0],[290,30.0,30.0,30.0,30.0]]],
    "56173": ["Drainer Pacifier Disparu Troop",39.6,39.6,[100,8,9,9],[],0,[2400,1000,150,[1450,30.0,30.0,30.0,30.0],[1450,30.0,30.0,30.0,30.0],[290,30.0,30.0,30.0,30.0]]],
    "56174": ["Assault Enforcer Disparu Troop",130.76923077,130.76923077,[],[],0,[1300,1000,660,[5200,30.0,30.0,30.0,30.0],[5200,30.0,30.0,30.0,30.0],[1050,30.0,30.0,30.0,30.0]]],
    "56175": ["Drainer Enforcer Disparu Troop",123.07692308,123.07692308,[360,20,10,5],[],0,[1300,900,660,[5200,30.0,30.0,30.0,30.0],[5200,30.0,30.0,30.0,30.0],[1050,30.0,30.0,30.0,30.0]]],
    "56176": ["Attacker Marshal Disparu Troop",427.5,427.5,[],[],0,[340,100,370,[7500,30.0,30.0,30.0,30.0],[7500,30.0,30.0,30.0,30.0],[5200,30.0,30.0,30.0,30.0]]],
    "56177": ["Arrester Marshal Disparu Troop",427.5,427.5,[],["webTag"],15,[340,100,370,[7500,30.0,30.0,30.0,30.0],[7500,30.0,30.0,30.0,30.0],[5200,30.0,30.0,30.0,30.0]]],
    "56178": ["Drainer Marshal Disparu Troop",427.5,427.5,[400,24,30,20],[],0,[340,100,370,[7500,30.0,30.0,30.0,30.0],[7500,30.0,30.0,30.0,30.0],[5200,30.0,30.0,30.0,30.0]]],
    "56188": ["Skybreaker Disparu Troop",74,74,[],[],0,[2000,500,192,[1600,44.0,44.0,65,65],[400,50,10.0,25,45.0],[450,33.0,33.0,33.0,33.0]]],
    "56189": ["Stormbringer Disparu Troop",74,74,[],[],0,[1000,300,660,[7500,44.0,44.0,65,65],[800,50,10.0,25,45.0],[1300,33.0,33.0,33.0,33.0]]],
    "56200": ["Thunderchild Disparu Troop",164.66666667,164.66666667,[],[],0,[400,null,370,[11500,44.0,44.0,65,65],[5100,50,10.0,25,45.0],[7400,33.0,33.0,33.0,33.0]]],
    "56213": ["Endobenthic Abyssal Overmind",725.44080605,725.44080605,[],["webTag"],15,[400,null,455,[14850,21.0,37,53,61],[32180,76,68,68,70],[17000,68,68,68,68]]],
    "56214": ["Drifter Command Battleship",600,600,[],[],0,[300,null,400,[40000,50,50,50,50],[10000,50,50,50,50],[20000,null,null,null,null]]],
    "56216": ["Marker Enforcer Disparu Troop",130.76923077,130.76923077,[],["tp"],0,[1300,1000,660,[5200,30.0,30.0,30.0,30.0],[5200,30.0,30.0,30.0,30.0],[1050,30.0,30.0,30.0,30.0]]],
    "56295": ["Lucifer Cynabal",70.71428571,70.71428571,[70,10,9,10],["webTag"],13,[2070,328,146,[2912,60,58.0,53,50],[1460,60,35,25,10.0],[1460,33.0,33.0,33.0,33.0]]],
    "56315": ["Elite Lucifer Cynabal",110,110,[100,10,10,14],["webTag"],15,[2658,410,146,[4368,70,68,63,60],[2190,65,40,30.0,15.0],[2190,54,54,54,54]]],
    "56316": ["Lucifer Ixion",47.2,47.2,[],["td","tp"],0,[1489,200,125,[2480,60,58.0,53,50],[1120,60,35,25,10.0],[1120,33.0,33.0,33.0,33.0]]],
    "56346": ["Lucifer Dramiel",21.6,21.6,[],[],0,[3219,575,70,[737,55.0,53,48,45.0],[737,60,35,25,10.0],[650,33.0,33.0,33.0,33.0]]],
    "56347": ["Elite Lucifer Dramiel",31.53333333,31.53333333,[],["webTag"],12,[3709,620,70,[1100,60,58.0,53,50],[1100,65,40,30.0,15.0],[975,54,54,54,54]]],
    "56348": ["Lucifer Fury",11.66666667,11.66666667,[25,5,8,6],[],0,[3000,500,80,[700,55.0,53,48,45.0],[700,60,35,25,10.0],[600,33.0,33.0,33.0,33.0]]],
    "56349": ["Lucifer Echo",11.66666667,11.66666667,[],["scram","webTag"],12,[4125,550,80,[650,55.0,53,48,45.0],[650,60,35,25,10.0],[650,33.0,33.0,33.0,33.0]]],
    "56350": ["Lucifer Medusa",20,20,[],["damp"],0,[2800,350,90,[700,55.0,53,48,45.0],[600,60,35,25,10.0],[600,33.0,33.0,33.0,33.0]]],
    "56351": ["Lucifer Burst",0,0,[],["rr"],0,[2430,270,100,[700,50,48,43.0,40],[700,60,35,25,10.0],[500,33.0,33.0,33.0,33.0]]],
    "56352": ["Lucifer Swordspine",11.66666667,11.66666667,[],["tp"],0,[3188,425,90,[700,55.0,53,48,45.0],[600,60,35,25,10.0],[600,33.0,33.0,33.0,33.0]]]
  };
  // Observed counts from UniWiki, rev. 233413. [count or range, one or more alternative IDs].
  // Zero-only groups are manual checklists. Never sum the maxima of independent ranges.
  var abyssSamples = [
    [ // T0
      ["light",[1,56188]],
      ["light",[1,56170]],
      ["tessella",["2-3",47847,47848,47849,47855]],
      ["tessella",[1,47847,47848,47849,47855],[1,47856,47857,47858,47859]],
      ["angel",[1,56348]],
      ["angel",[1,56349]],
      ["angel",[1,56352]],
      ["angel",[1,56350]],
      ["angel",[1,56346]],
      ["sleeper",[1,48241,48245]],
      ["sleeper",[1,48234]],
      ["dama",[1,48092]],
      ["vila",[1,48256],[0,48253]],
      ["sansha",[1,56138]]
    ],
    [ // T1
      ["light",["0-2",56188],["0-3",56170,56172]],
      ["marshal",[1,56176]],
      ["tessera",[1,48262,48263,48264,48265]],
      ["tessella",["3-6",47847,47848,47849,47855],["0-3",47856,47857,47858,47859],["0-1",48092]],
      ["overmind",[1,47876],["1-2",47847,47848,47849,47855]],
      ["angel",[3,56346,56349,56350,56348,56352]],
      ["angel",[1,56295],[1,56346,56349,56350,56348,56352]],
      ["angel",[1,56316],[1,56346,56349,56350,56348,56352]],
      ["sleeper",["0-3",48241,48245,48247,48246],["0-3",48234,48237,48236]],
      ["sleeper",[1,48248,48249,48250],["0-1",48241,48245,48247,48246],["0-1",48234,48237,48236],["0-1",47958,47959,47960]],
      ["karen",["0-1",47958,47959,47960],["0-1",48234],["0-1",47953]],
      ["deep",[1,48252]],
      ["kiki",[1,56150],[1,48092]],
      ["dama",[3,48092,48089,48086]],
      ["vila",[2,48256,48258,48259],[0,48253]],
      ["drek",[1,56160,56161]],
      ["leshak",[1,48122,48127],["0-1",47847,47848,47849,47850,47851,47852,47853,47854,47855,47856,47857,47858,47859,47860]],
      ["sansha",[3,56138,56164,56168]],
      ["sansha",[1,56148]]
    ],
    [ // T2
      ["marshal",["0-1",56177],["0-1",56200],["0-1",56175],["0-1",56189],["0-3",56188]],
      ["tessella",[5,47855],[3,47847],[3,47852]],
      ["tessera",[1,48263],[1,48265],["0-3",47851],["0-2",47850,47860]],
      ["overmind",[1,47877],["2-3",47853]],
      ["angel",["0-1",56316],["0-2",56295],["0-1",56315],["0-6",56346,56347,56350,56352,56348,56349,56351]],
      ["sleeper",[2,48234],[4,48238]],
      ["sleeper",[2,48241],[3,48246],[1,48247]],
      ["deep",[1,48252],[1,48239],[2,48241]],
      ["scylla",[1,48248],[1,48250],[2,47958,47959,47960]],
      ["karen",[1,47954],[2,48239]],
      ["sleeper",[2,48235],[3,48245],[1,48251]],
      ["drek",[2,56161],[1,48092]],
      ["kiki",[1,56150],[1,56159]],
      ["drek",[1,48092],[1,56150],[1,56160]],
      ["leshak",[1,48122],[1,48124]],
      ["vedmak",[1,48091],[1,48092],[1,48088]],
      ["vila",[2,48256],[2,48257],[12,48253]],
      ["kiki",[1,48092],[2,48090],[3,56150]],
      ["sansha",[0,56138],[0,56148],[0,56162],[0,56163],[0,56164],[0,56165],[0,56166],[0,56167],[0,56168]]
    ],
    [ // T3
      ["marshal",["0-3",56176],["0-2",56200],["0-2",56175],["0-3",56172]],
      ["tessella",[3,47857],[4,47858],[2,47850],[2,47854]],
      ["overmind",[1,47878],[2,47855],[1,47853],["1-2",47852]],
      ["tessella",[5,47857],[2,47852],[2,47853],["1-3",56159]],
      ["tessera",["1-2",48262],[1,48264],[1,48263],[2,47860],[3,47851]],
      ["angel",["0-2",56316],["0-3",56295],["0-2",56315],["3-6",56346,56347,56350,56352,56348,56349,56351]],
      ["deep",[2,48252],["0-1",48234],["0-1",48241,48245]],
      ["sleeper",["0-2",48249],["1-6",48247],[2,48241,48245],[1,48246]],
      ["karen",[1,47955],["0-4",48234,48235,48236,48237,48238,48239,48240],["0-4",47958,47959,47960]],
      ["scylla",[2,48234],[1,47958,47959,47960],[4,48240],[2,48237]],
      ["kiki",["1-2",48092],["1-2",56151],["0-2",56159],["0-3",56160]],
      ["leshak",["2-3",48122],[1,48123],["0-3",47853]],
      ["vedmak",[1,48091],[1,48087],[2,48086],[1,48092]],
      ["vila",[1,48255],[1,48256],[3,48258],[16,48253]],
      ["sansha",["0-3",56148],["1-10",56138,56162,56163,56164,56165,56166,56167,56168]]
    ],
    [ // T4
      ["marshal",[2,56172],["0-4",56174],["0-4",56200],["0-5",56177]],
      ["overmind",[1,47879],[2,47854],[2,47852],[2,47850],[1,47848]],
      ["tessella",[10,47859],[2,47851],[3,47854]],
      ["tessella",["5-6",47859],["1-2",47851],["0-4",56159]],
      ["tessera",[2,48264],[1,48262],[2,48263],["0-6",47850,47860],["0-5",47851]],
      ["angel",["0-4",56316],["0-5",56295],["0-5",56315],["3-6",56346,56347,56350,56352,56348,56349,56351]],
      ["deep",[2,48252],["0-2",48238],["0-1",48247],["0-2",48245]],
      ["karen",[1,47956],["0-8",47958,47959,47960]],
      ["sleeper",["0-8",48248,48249,48250],["0-4",47958,47959,47960],["0-4",48234,48235,48236,48237,48238,48239,48240],["0-15",48241,48245,48246,48247,48251]],
      ["vedmak",["0-4",48091,48087],["0-12",48089]],
      ["leshak",["0-6",48122,48123,48124,48125,48126,48127],["0-4",47851]],
      ["vila",["0-4",48255],[1,48259],[3,48261],[1,48258],[23,48253]],
      ["drek",["0-4",56160,56161],["0-3",56159],["1-8",56150,56151,56152],["0-12",48089]],
      ["sansha",["0-4",56148],["1-10",56138,56162,56163,56164,56165,56166,56167,56168]]
    ],
    [ // T5
      ["marshal",[2,56172],[2,56174],[1,56200],[2,56177],[1,56178]],
      ["overmind",[1,47880],[4,47851],[3,47852],[4,47850],[2,47854]],
      ["tessera",[2,48263],[1,48265],[3,48262],[4,47860],[2,47851]],
      ["tessella",["4-5",47857],["1-2",47859],[2,47854],["3-4",47853]],
      ["scylla",[4,47958,47959,47960],[3,48236],[2,48248],[2,48234],[3,48249]],
      ["karen",[1,47957],[3,48238],[3,47958,47959,47960],[3,48235],[2,48237]],
      ["deep",[3,48252],["0-1",48241]],
      ["vedmak",[1,48091],[2,48087],[3,48090],[1,48088]],
      ["leshak",[1,48124],[1,48126],[4,48123],[3,47860],[4,47854]],
      ["vila",[3,48255],[2,48261],[3,48258],[1,48256],[30,48253]],
      ["drek",[3,48088],[1,56150],[5,56160]],
      ["angel",[0,56295],[0,56315],[0,56316],[0,56346],[0,56347],[0,56348],[0,56349],[0,56350],[0,56351],[0,56352]],
      ["sansha",[0,56148],[0,56138],[0,56162],[0,56163],[0,56164],[0,56165],[0,56166],[0,56167],[0,56168]]
    ],
    [ // T6
      ["overmind",[2,47854],[1,47853],[3,47851],[1,47852],[1,56213]],
      ["deep",["0-3",48241,48245],["0-2",48234],[4,48252]],
      ["vedmak",[5,48091],[3,48092],[1,48088],[2,48090]],
      ["marshal",[0,56177],[0,56178],[0,56176],[0,56200],[0,56174],[0,56175],[0,56172]],
      ["karen",[0,56214],[0,47958],[0,47959],[0,47960],[0,48238],[0,48235]],
      ["scylla",[0,47958],[0,47959],[0,47960],[0,48238],[0,48235],[0,48234]],
      ["leshak",[0,48122],[0,48123],[0,48124],[0,48125],[0,48126],[0,48127]],
      ["kiki",[0,56150],[0,56151],[0,56152],[0,56159],[0,48090],[0,48088]],
      ["drek",[0,56160],[0,56161],[0,56159],[0,56150],[0,48088],[0,48089]],
      ["vila",[0,48255],[0,48256],[0,48258],[0,48261],[0,48253]],
      ["tessera",[0,48262],[0,48263],[0,48264],[0,48265],[0,47851]],
      ["tessella",[0,47856],[0,47857],[0,47858],[0,47859],[0,47851],[0,47853],[0,47854]],
      ["sleeper",[0,48250],[0,48249],[0,48248],[0,48247],[0,48246],[0,48241],[0,48234],[0,48238]],
      ["angel",[0,56295],[0,56315],[0,56316],[0,56346],[0,56347],[0,56348],[0,56349],[0,56350],[0,56351],[0,56352]],
      ["sansha",[0,56148],[0,56138],[0,56162],[0,56163],[0,56164],[0,56165],[0,56166],[0,56167],[0,56168]]
    ]
  ];
  // Suggested focus order within each example. Scrams matter to MWD fits,
  // webs to speed tanks and capacitor pressure to active tanks.
  function priority(id, npc) {
    var name=abyssStats[npc][0];
    var targets={
      vedmak:[/Starving Vedmak/,/Tangling/,/Starving/,/Harrowing/,/Ghosting/],
      leshak:[/Starving/,/Tangling|Snarecaster/,/Renewing/,/Plateforger/,/Blinding/],
      vila:[/Anchoring/,/Tangling/,/Vedmak/,/Ghosting/,/Damavik/,/Swarmer/],
      drek:[/Tangling|Anchoring/,/Rodiva/,/Kikimora/,/Drekavac/],
      kiki:[/Starving|Anchoring/,/Rodiva/,/Kikimora/],
      dama:[/Starving|Anchoring|Tangling/,/Ghosting/],
      marshal:[/Drainer Marshal/,/Arrester Marshal/,/Marshal/,/Drainer/,/Marker/,/Thunderchild/],
      light:[/Drainer|Arrester/,/Marker/,/Pacifier/],
      overmind:[/Snarecaster/,/Overmind/,/Fieldweaver|Plateforger/],
      tessera:[/Snarecaster/,/Tessera/], tessella:[/Snarecaster/,/Rodiva/,/lance/,/needle/],
      angel:[/Echo/,/Fury/,/Cynabal/,/Burst/,/Ixion/],
      sansha:[/Fisher|Trapper/,/Smith/,/Knight/,/Priest/,/Hunter/],
      deep:[/Dissipator|Firewatcher/,/Deepwatcher/],
      karen:[/Dissipator|Entangler|Nullcharge|Entanglement/,/Karybdis/],
      scylla:[/Dissipator|Nullcharge|Entanglement|Upholder/,/Spearfisher/,/Scylla/],
      sleeper:[/Firewatcher|Sentinel|Dissipator/,/Entangler|Warden|Upholder/,/Preserver/,/Aegis|Escort/]
    };
    var rank=targets[id].findIndex(function (re) { return re.test(name); });
    return rank<0?99:rank;
  }
  var roomView={tier:-1, query:'', key:'', counts:null, open:true};
  function encounterPanel(panel,t,lang,L) {
    var picker=node('select'), search=node('input'), body=node('div','ab-guide');
    var guide=node('div','ab-focus'), none=node('p','note',t('ar.none')), last=-1, view=roomView;
    var factions=[
      ['트리글라비안','Triglavian','vedmak leshak vila drek kiki dama'],
      ['콩코드','CONCORD / EDENCOM','marshal light'],
      ['로그 드론','Rogue Drones','overmind tessera tessella'],
      ['드리프터·슬리퍼','Drifters / Sleepers','karen deep scylla sleeper'],
      ['엔젤','Angel Cartel','angel'],['산샤','Sansha','sansha']
    ];
    panel.id='ab-rooms'; panel.open=view.open;
    panel.addEventListener('toggle',function () { if (panel.isConnected) view.open=panel.open; });
    search.type='search'; search.placeholder=t('ar.role'); search.autocomplete='off';
    search.setAttribute('aria-label',search.placeholder); search.value=view.query;
    picker.id='ab-room'; picker.setAttribute('aria-label',t('ar.rooms'));
    var matches={}, variants=node('select','ab-variants');
    variants.setAttribute('aria-label',t('ar.sample'));
    var controls=node('div','ab-tools');
    controls.append(picker,search);
    function name(i) {
      var s=abyssStats[i][0].replace(' Disparu Troop','');
      return s.replace('Drifter ','').replace(' Battleship',' · Karybdis').replace(' Cruiser',' · Scylla');
    }
    function num(n) { return String(Math.round(n*10)/10); }
    function dps(a,b) { return num(a)+(a===b?'':' → '+num(b)); }
    function button(label,action) {
      var b=node('button','mbtn',label); b.type='button'; b.addEventListener('click',action); return b;
    }
    // Both room entries and the full index use the same unmodified dogma stats.
    var layers=['shield','armor','hull'].map(function (k) {return t('pvp.layer.'+k);});
    var fields=['NPC',t('ws.speed'),t('ar.orbit'),t('ar.sig'),'HP','DPS',t('ar.neut')];
    body.append(indexPanel(),controls,variants,none,guide); panel.appendChild(body);
    function fmt(value) {return value==null?'—':String(value);}
    function metrics(i) {
      var s=abyssStats[i], p=s[6], n=s[3];
      return [name(i),p[0],p[1],p[2],p[3][0]+p[4][0]+p[5][0],s[2],n.length?n[0]/n[1]:0];
    }
    function profile(i) {
      var p=abyssStats[i][6], grid=node('div','ab-profile'), item=metrics(i);
      grid.appendChild(node('small','ab-motion',fields[1]+' '+fmt(p[0])+' m/s · '+fields[2]+' '+fmt(p[1])+
        (p[1]==null?'':' m/s')+' · '+fields[3]+' '+p[2]+' m · '+item[4]+' HP'));
      var table=node('div','ab-defense');
      ['','HP','EM','TH','KI','EX'].forEach(function (h) {table.appendChild(node('b','',h));});
      layers.forEach(function (label,j) {
        var layer=p[j+3], available=layer.slice(1).filter(function (v) {return v!=null;});
        var low=Math.min.apply(null,available), high=Math.max.apply(null,available);
        table.appendChild(node('b','',label));
        layer.forEach(function (v,k) {
          table.appendChild(node('span',k && v===low && low<high?'ab-weak':'',fmt(v)+(k && v!=null?'%':'')));
        });
      });
      grid.append(table,node('small','',abyssStats[i][0]+' · ID '+i+' · '+t('ar.base')));
      return grid;
    }
    function indexPanel() {
      var book=node('details','ab-book'), title=node('summary','field-title'), bar=node('div','ab-tools');
      var find=node('input'), sort=node('select'), list=node('div','ab-index');
      find.type='search'; find.placeholder=t('ar.filter'); find.setAttribute('aria-label',find.placeholder);
      sort.setAttribute('aria-label',t('ar.sort'));
      fields.forEach(function (key,k) {
        var opt=node('option','',key+(k?' ↓':' A–Z')); opt.value=String(k); sort.appendChild(opt);
      });
      sort.value='0';
      bar.append(find,sort); book.append(title,bar,list); title.textContent=t('ar.book')+' · '+Object.keys(abyssStats).length;
      function renderIndex() {
        var term=norm(find.value.trim()), k=Number(sort.value);
        var ids=Object.keys(abyssStats).filter(function (i) {
          return norm(i+' '+name(i)+' '+abyssStats[i][0]).includes(term);
        });
        ids.sort(function (a,b) {
          var x=metrics(a), y=metrics(b);
          return (k?((y[k]??-1)-(x[k]??-1)):0) || x[0].localeCompare(y[0]);
        });
        title.textContent=t('ar.book')+' · '+ids.length;
        list.replaceChildren();
        var head=node('div','ab-columns ab-index-head');
        fields.forEach(function (label,j) {
          head.appendChild(node('b','',label+(['',' m/s',' m/s',' m','','',' GJ/s'][j])));
        });
        list.appendChild(head);
        ids.forEach(function (i) {
          var row=node('details','ab-index-row'), line=node('summary','ab-columns'), s=abyssStats[i];
          row.dataset.type=i;
          metrics(i).forEach(function (v,j) {
            var value=j===5?dps(s[1],s[2]):j===6?num(v):fmt(v);
            var cell=node('span','',value);
            cell.dataset.label=fields[j]+(['',' m/s',' m/s',' m','','',' GJ/s'][j]);
            line.appendChild(cell);
          });
          row.appendChild(line);
          row.addEventListener('toggle',function () {
            if (row.open && !row.dataset.ready) {row.dataset.ready='1'; row.appendChild(profile(i));}
          });
          list.appendChild(row);
        });
      }
      book.addEventListener('toggle',function () {if (book.open && !list.firstElementChild) renderIndex();});
      find.addEventListener('input',renderIndex); sort.addEventListener('change',renderIndex);
      return book;
    }
    function switchSample(key) {
      if (view.key===key) return;
      view.key=key; view.counts=null; view.modified=false;
    }
    function chooseRoom() {
      var keys=matches[picker.value];
      if (!keys.includes(view.key)) switchSample(keys[0]);
      variants.replaceChildren();
      variants.hidden=keys.length===1;
      keys.forEach(function (key,j) {
        var sample=abyssSamples[chosen.tier][Number(key)];
        var names=sample.slice(1,3).map(function (g) {
          return g.slice(1,3).map(name).join('/')+(g.length>3?'…':'')+(g[0]?' ×'+g[0]:'');
        });
        var o=node('option','',t('ar.sample')+' '+(j+1)+' · '+names.join(' + '));
        o.value=key; variants.appendChild(o);
      });
      variants.value=view.key; show();
    }
    function show() {
      var sample=abyssSamples[chosen.tier][Number(view.key)], id=sample[0], groups=sample.slice(1);
      var variable=groups.some(function (g) { return g[0]===0 || g.length>2 || typeof g[0]==='string'; });
      var manual=groups.every(function (g) { return g[0]===0; });
      if (!view.counts) {
        view.counts={};
        groups.forEach(function (g) {
          g.slice(1).forEach(function (i) {
            // Alternative subtypes share a count. Do not assume which ones appeared.
            var amount=g.length===2?parseInt(g[0],10):0;
            view.counts[i]=(view.counts[i]||0)+amount;
          });
        });
      }
      var counts=view.counts, ids=Object.keys(counts).map(Number).sort(function (a,b) {
        return priority(id,a)-priority(id,b) || abyssStats[b][1]-abyssStats[a][1];
      });
      var header=node('div','ab-scenario'), reset=button(t('ar.reset'),function () {view.counts=null; view.modified=false; show();});
      var hint=node('span','',t(manual?'ar.manual':variable?'ar.var':'ar.auto'));
      var edited=node('small','ab-edited',t('ar.edited')); edited.hidden=!view.modified;
      header.append(hint,edited,reset);
      var totals=node('div','ab-totals'), values=[], order=node('p','ab-order'), tip=node('p','ab-tip');
      totals.setAttribute('role','status');
      [t('ar.count'),t('ar.raw'),t('ar.neut')+' · GJ/s'].forEach(function (label) {
        var tile=node('div'), value=node('strong'); values.push(value);
        tile.append(node('small','',label),value); totals.appendChild(tile);
      });
      guide.replaceChildren(header);
      var shared=groups.filter(function (g) {return g.length>2;}).map(function (g) {
        var summary=node('p','ab-range');
        guide.appendChild(summary);
        return {ids:g.slice(1),amount:g[0],summary:summary};
      });
      var list=node('div','ab-roster'), advice=t('ar.'+id);
      if (id==='overmind' && chosen.tier>=5) advice+=' '+t('ar.web');
      if (id==='overmind' && chosen.tier===2) advice+=' '+t('ar.twilit');
      if (id==='vedmak' && chosen.tier===5) advice=t('ar.cap');
      tip.textContent=advice;
      var caution=node('p','ab-range',t('ar.partial'));
      guide.append(totals,caution,order,tip,node('small','ab-unit',t('ar.unit')+' · DPS / '+t('ar.neut')+' (GJ/s)'),list);
      function updateTotals() {
        var count=0, first=0, max=0, drain=0, targets=[];
        ids.forEach(function (i) {
          var n=counts[i], s=abyssStats[i], e=s[3];
          count+=n; first+=n*s[1]; max+=n*s[2]; if (e.length) drain+=n*e[0]/e[1];
          if (n && i!==48253) targets.push(name(i)+(n>1?' ×'+n:''));
        });
        values[0].textContent=String(count); values[1].textContent=count?dps(first,max):'—';
        values[2].textContent=count?num(drain):'—';
        shared.forEach(function (entry) {
          var n=entry.ids.reduce(function (sum,i) {return sum+counts[i];},0);
          entry.summary.textContent=t('ar.group')+' '+n+' / '+entry.amount+' · '+entry.ids.map(name).join(' / ');
        });
        caution.hidden=!groups.some(function (g) {
          return g.length>2 && g.slice(1).reduce(function (sum,i) {return sum+counts[i];},0)<parseInt(g[0],10);
        });
        order.hidden=!targets.length;
        order.textContent=t('ar.order')+' · '+targets.slice(0,3).join(' → ')+(targets.length>3?' …':'');
      }
      ids.forEach(function (i) {
        var row=node('div','ab-rat'), info=node('div','ab-info'), stats=abyssStats[i], e=stats[3];
        row.dataset.type=String(i);
        var group=groups.find(function (g) {return g.slice(1).includes(i);});
        var label=!group || group[0]===0?'manualTag':group.length>2?'group':
          typeof group[0]==='string'?'adjust':id==='deep' && i===48252?'core':'example';
        var badge=node('span','ab-kind ab-'+label,t('ar.'+label)+(group && group[0]?' ×'+group[0]:''));
        info.append(node('b','',name(i)),badge);
        if (e.length) info.appendChild(node('span','ab-tag ab-drain',t('ar.neut')+' '+num(e[0]/e[1])+' GJ/s'));
        stats[4].forEach(function (tag) {
          info.appendChild(node('span','ab-tag ab-'+tag,t('ar.'+tag)+(tag==='webTag'?' '+stats[5]+' km':'')));
        });
        info.appendChild(node('small','ab-fire',dps(stats[1],stats[2])+' DPS'+
          (e.length?' · '+e[0]+' GJ / '+e[1]+' s · '+e[2]+(e[3]?' + '+e[3]:'')+' km':'')));
        var step=node('div','ab-step'), input=node('input');
        input.type='number'; input.inputMode='numeric'; input.min='0'; input.max='99'; input.step='1';
        input.value=String(counts[i]); input.setAttribute('aria-label',name(i)+' · '+t('ar.count'));
        function set(n) {
          view.modified=true; edited.hidden=false;
          counts[i]=Math.max(0,Math.min(99,Math.trunc(Number(n)||0)));
          input.value=String(counts[i]); row.dataset.zero=String(!counts[i]); updateTotals();
        }
        var minus=button('−',function () {set(counts[i]-1);}), plus=button('+',function () {set(counts[i]+1);});
        minus.setAttribute('aria-label','− '+name(i)); plus.setAttribute('aria-label','+ '+name(i));
        input.addEventListener('input',function () {var blank=input.value===''; set(input.value); if (blank) input.value='';});
        input.addEventListener('change',function () {set(input.value);});
        row.dataset.zero=String(!counts[i]);
        var more=node('details','ab-more');
        more.append(node('summary','',t('ar.info')+' · '+metrics(i)[4]+' HP'),profile(i));
        step.append(minus,input,plus); row.append(info,step,more); list.appendChild(row);
      });
      updateTotals();
      var add=node('select','ab-add'), opt=node('option','','+ '+t('ar.add')); opt.value=''; add.appendChild(opt);
      add.setAttribute('aria-label',t('ar.add'));
      Object.keys(abyssStats).filter(function (i) {return !(i in counts);}).sort(function (a,b) {
        return name(a).localeCompare(name(b));
      }).forEach(function (i) {var o=node('option','',name(i)); o.value=i; add.appendChild(o);});
      add.addEventListener('change',function () {
        if (!add.value) return;
        counts[add.value]=1; view.modified=true; show();
      });
      var sources=node('details','ab-method'), links=node('div','field-links');
      sources.append(node('summary','',t('ar.detail')),node('p','',t('ar.calc')),node('p','',t('ar.note')));
      links.appendChild(node('b','',L.sources));
      roomSources.forEach(function (s) {
        if (!s[1]) { links.appendChild(node('span','',s[0])); return; }
        var a=node('a','',s[0]); a.href=s[1]; a.target='_blank'; a.rel='noopener noreferrer'; links.appendChild(a);
      });
      sources.appendChild(links); guide.append(add,sources);
    }
    function draw() {
      var tier=chosen.tier, words=norm(view.query.trim().replace(/트리글방/g,'트리글').replace(/트리글라비안방/g,'트리글라비안')).split(/\s+/).filter(Boolean), keys=[];
      last=tier;
      if (view.tier!==tier) { view.tier=tier; switchSample(''); }
      picker.replaceChildren(); matches={};
      factions.forEach(function (f) {
        var group=node('optgroup'); group.label=lang==='ko'?f[0]:f[1];
        f[2].split(' ').forEach(function (id) {
          abyssSamples[tier].forEach(function (sample,j) {
            if (sample[0]!==id) return;
            var names=sample.slice(1).map(function (g) {return g.slice(1).map(name).join(' / ');});
            var title=roomLabels[id], hay=norm([f[0],f[1],title.join(' '),names.join(' ')].join(' '));
            if (!words.every(function (w) {return hay.includes(w);})) return;
            if (!matches[id]) {
              matches[id]=[];
              var o=node('option','',lang==='ko'?title[0]:title[1]);
              o.value=id; group.appendChild(o); keys.push(id);
            }
            matches[id].push(String(j));
          });
        });
        if (group.firstElementChild) picker.appendChild(group);
      });
      panel.firstElementChild.textContent='T'+tier+' · '+t('ar.rooms')+' ('+keys.length+')';
      none.hidden=!!keys.length; picker.hidden=guide.hidden=!keys.length;
      if (!keys.length) {variants.hidden=true; return;}
      picker.value=keys.find(function (id) {return matches[id].includes(view.key);}) || keys[0];
      chooseRoom();
    }
    picker.addEventListener('change',chooseRoom);
    variants.addEventListener('change',function () {switchSample(variants.value); show();});
    search.addEventListener('input',function () {view.query=search.value; draw();});
    return function () { if (last!==chosen.tier) draw(); };
  }
  var abyssBox, abyssApi, abyssLang, chosen = {tier:0, sec:2, hull:0};
  function mountAbyss(box, ctx) { abyssBox=box; abyssApi=ctx; }
  function showAbyss() {
    if (!abyssBox || abyssLang===abyssApi.lang()) return;
    var lang=abyssApi.lang(), t=abyssApi.t, L=labels[lang] || labels.en;
    var card=node('div','util-own ab-ref'), controls=node('div','ab-choices');
    card.append(node('h2','util-h',t('util.abyss')),node('p','ab-limit',t('ab.limit')),controls);
    function picker(key, options) {
      var label=node('label','',t('ab.'+key)), sel=node('select');
      sel.id='ab-'+key;
      options.forEach(function (v,i) {
        var opt=node('option','',v); opt.value=String(i); sel.appendChild(opt);
      });
      sel.value=String(chosen[key]);
      sel.addEventListener('change',function () { chosen[key]=Number(sel.value); update(); });
      label.appendChild(sel); controls.appendChild(label);
    }
    picker('tier',abyssNames.map(function (n,i) { return 'T'+i+' · '+(lang==='ko' ? abyssKo[i]+' '+n : n); }));
    picker('sec',abyssTiers.map(function (r) { return r[0]; }));
    picker('hull',['cruiser','destroyer','frigate'].map(function (h) { return t('rp.hc.'+h); }));
    var status=node('div','ab-status'), flag=node('strong'), count=node('b'), help=node('p');
    status.setAttribute('role','status'); status.append(flag,count,help);
    var roll=node('p','ab-roll'), rows=node('div','ab-rows');
    card.append(status,node('p','note',t('ab.trace')));
    var refreshRoom=encounterPanel(group(t('ar.rooms')),t,lang,L);
    card.append(node('h3','',t('ab.weather')),roll,rows);
    var head=node('div','ab-row ab-head');
    head.append(node('span','',t('ab.weather')),node('span','',t('ab.effect')),node('span','',t('view.mkt')));
    rows.appendChild(head);
    var buttons=weather.map(function (w) {
      var row=node('div','ab-row'), title=node('b','',w[0]), fx=node('div'), b=node('button','mbtn');
      if (lang==='ko') title.appendChild(node('small','',w[1]));
      fx.append(node('span','ab-bonus',t('ab.'+w[2])+(w[2]==='cap'?' −50%':' +50%')),node('span','ab-penalty',t('ab.'+w[3])));
      b.type='button'; b.addEventListener('click',function () { abyssApi.openItem(w[4][chosen.tier]); });
      row.append(title,fx,b); rows.appendChild(row);
      return b;
    });
    function update() {
      var tier=chosen.tier, sec=abyssTiers[chosen.sec], n=chosen.hull+1;
      var state=tier>sec[2] ? 'blocked' : tier>sec[1] ? 'suspect' : 'clear';
      refreshRoom();
      status.dataset.state=state;
      flag.textContent=sec[0]+' · T'+tier+' · '+(state==='blocked' ? t('ab.block') : state==='suspect' ? L.suspectOnExit : L.noSuspect);
      count.textContent=t('ab.count',n);
      help.textContent=n===1 ? t('ab.solo') : t('ab.fleet',n);
      roll.textContent=t('ab.roll',tier,tier<4?30:50,tier<4?50:70);
      buttons.forEach(function (b,i) {
        b.textContent='T'+tier+' ↗';
        b.title=abyssNames[tier]+' '+weather[i][0]+' Filament';
        b.setAttribute('aria-label',t('view.mkt')+' · T'+tier+' '+b.title);
      });
    }
    function group(title) {
      var panel=node('details','field-entry');
      panel.appendChild(node('summary','field-title',title)); card.appendChild(panel);
      return panel;
    }
    function notes(key, items) {
      var list=node('dl','ab-list');
      items.forEach(function (pair) { list.append(node('dt','',pair[0]),node('dd','',t('ab.'+pair[1]))); });
      group(t('ab.'+key)).appendChild(list);
    }
    notes('hazards',[['Filament','orange'],['Bioluminescence','blue'],['Tachyon','white'],
      ['Deviant Automata Suppressor','suppress'],['Multibody Tracking Pylon','pylon']]);
    notes('enemies',[['Starving','neut'],['Tangling','web'],['Anchoring','scram'],['Renewing','repair'],['Ghosting','disrupt'],['Blinding','damp']]);
    var steps=node('ol');
    ['start','room','loot'].forEach(function (key) { steps.appendChild(node('li','',t('ab.'+key))); });
    group(t('ab.route')).appendChild(steps);
    group(t('ab.sec')).appendChild(tierTable(L));
    var links=node('div','field-links');
    links.appendChild(node('strong','',L.sources));
    sources.abyss.forEach(function (s) {
      var a=node('a','',s[0]); a.href=s[1]; a.target='_blank'; a.rel='noopener noreferrer'; links.appendChild(a);
    });
    card.append(links,node('small','note',L.checked+' · 2026-12-30'));
    update(); abyssBox.replaceChildren(card); abyssLang=lang;
  }
  function render() {
    if (!host) return;
    var lang = api.lang(), L = labels[lang] || labels.en, data = articles[lang] || articles.en, count = 0;
    var terms = norm(query.value.trim()).split(/\s+/).filter(Boolean);
    var active=current(), titles=localTitles[lang] || localTitles.en;
    intro.hidden=!!articles[lang];
    intro.textContent=articles[lang]?'':L.fallback+'.';
    query.placeholder=api.t('util.wikiSearch');
    host.querySelector('h2').textContent=api.t('util.faq');
    result.replaceChildren();
    function match(group, text) {
      var hay=norm([api.t('util.'+group),group==='wh'?'wh wormhole 웜홀':'',text].join(' '));
      return terms.every(function(term){return hay.includes(term);});
    }
    if (terms.length) tables().forEach(function(link){
      var code=query.value.trim().toUpperCase();
      var exactCode=link.tab==='list' && Object.hasOwn(root.WCWhRef.SRC,code);
      if (!exactCode && !match('wh',link.title+' '+link.aliases)) return;
      var b=node('button','field-table-link',link.title);
      b.type='button'; b.dataset.whTab=link.tab;
      b.addEventListener('click',function(){
        api.openPage('wh',link.tab,exactCode?code:'');
      });
      result.appendChild(b);
      count++;
    });
    [['gank',' gank hauling 퍽치기'],['haul',' hauling freight route report 운송 화물 경로']].forEach(function(tool){
      if (!terms.length || !match('industry',api.t('util.'+tool[0])+' '+api.t('util.transport')+tool[1])) return;
      var calc=node('button','field-table-link',api.t('util.'+tool[0]));
      calc.type='button'; calc.dataset.tool=tool[0];
      calc.addEventListener('click',function(){api.openPage(tool[0]);});
      result.appendChild(calc); count++;
    });
    topics.forEach(function (t,i) {
      var id=t[0], row=data[id], title=question(id,row,lang,titles[i]);
      var words=[title,id==='abyss'?api.t('util.abyss')+' '+api.t('util.home.abyss')+' Starving Tangling Anchoring Renewing Ghosting Blinding Tachyon Bioluminescence 구름 뉴트 웹 스크램':'',t[2],titles[i],localTitles.ko[i],localTitles.en[i],id==='courier'?api.t('util.transport'):''];
      if (questions[id]) words.push.apply(words,questions[id]);
      if (!match(t[1],words.concat(articles.en[id],articles.ko[id]).flat().join(' '))) return;
      count++;
      var detail=node('details','field-entry'), summary=node('summary','field-title',title);
      detail.name='field-reference'; detail.open=active===id; detail.dataset.article=id;
      detail.id='utab-field-'+id;
      detail.addEventListener('toggle',function(){
        if (!detail.isConnected || query.value.trim()) return;
        if (detail.open) selected=id;
        else if (selected===id) selected='';
      });
      var body=node('div','field-body'), list=node('ul');
      var originalLang=lang==='ko'?'ko':'en';
      body.lang=originalLang;
      if (!articles[lang]) body.appendChild(node('strong','field-question',question(id,row,'en',titles[i])));
      body.appendChild(node('p','field-answer',row[1]));
      row[2].forEach(function (p){list.appendChild(node('li','',p));}); body.appendChild(list);
      if (id==='abyss') { var table=tierTable(L); table.lang=labels[lang]?lang:'en'; body.appendChild(table); }
      var footer=node('div','field-footer'), links=node('p','field-links');
      links.appendChild(node('strong','',L.sources+': '));
      sources[id].forEach(function (s) {var a=node('a','',s[0]); a.href=s[1]; a.target='_blank'; a.rel='noopener noreferrer'; links.appendChild(a);});
      footer.appendChild(links); footer.appendChild(node('p','note',L.checked+': '+indexDate));
      if (related[id]) {
        var tools=node('div','field-related'); tools.appendChild(node('strong','',L.related+': '));
        related[id].forEach(function(p) {
          var dest=p.split(':'), b=node('button','mbtn',api.t(dest[1]?'wr.tab.'+dest[1]:'util.'+p)); b.type='button';
          b.addEventListener('click',function(){api.openPage(dest[0],dest[1]);});
          tools.appendChild(b);
        });
        footer.appendChild(tools);
      }
      if (faqLinks[id]) {
        var linksToFAQ=node('div','field-related');
        linksToFAQ.appendChild(node('strong','',api.t('util.faq')+': '));
        faqLinks[id].forEach(function(key){
          var b=node('button','mbtn',titles[topics.findIndex(function(t){return t[0]===key;})]);
          b.type='button'; b.dataset.faq=key; b.addEventListener('click',function(){api.openPage('field',key);});
          linksToFAQ.appendChild(b);
        });
        footer.appendChild(linksToFAQ);
      }
      footer.lang=labels[lang]?lang:'en';
      detail.appendChild(summary);
      if (id==='fw' && api.openFwMap) {
        var cta=node('button','mbtn field-fw',api.t('util.fwMap'));
        cta.type='button'; cta.addEventListener('click',api.openFwMap);
        var hint=node('p','note field-fw-hint',api.t('util.fwHidden'));
        detail.append(cta,hint);
      }
      detail.append(body,footer);
      result.appendChild(detail);
    });
    syncFw();
    empty.hidden=!!count;
  }
  function syncFw() {
    if (!api || !api.fwAvailable) return;
    var btn=result.querySelector('.field-fw');
    if (!btn) return;
    btn.disabled=!api.fwAvailable();
    result.querySelector('.field-fw-hint').hidden=!btn.disabled;
  }
  function setLang() {
    showAbyss();
    if (!host) return;
    var l=api.lang(), L=labels[l] || labels.en;
    query.setAttribute('aria-label',api.t('util.wikiSearch'));
    empty.textContent=L.empty;
    render();
  }
  function mount(el, ctx) {
    host=el; api=ctx;
    var card=node('div','card util-own field-guide'), filters=node('div','field-filters');
    intro=node('p','note field-intro');
    query=node('input'); query.type='search'; query.autocomplete='off'; query.spellcheck=false;
    result=node('div','field-results'); empty=node('p','note field-empty'); empty.setAttribute('role','status');
    filters.append(query);
    api.searchHost.appendChild(filters);
    card.append(node('h2','util-h'),intro,empty,result);
    el.appendChild(card);
    query.addEventListener('input',function(){render(); if(api.onSearch) api.onSearch(!!query.value.trim());});
    setLang();
  }
  function clearSearch() { query.value=''; render(); }
  root.WCFieldRef = {mountAbyss:mountAbyss,showAbyss:showAbyss,hasTopic:hasTopic,syncFw:syncFw,clearSearch:clearSearch,mount:mount,setLang:setLang,tables:tables,select:select,current:current};
})(typeof window === 'undefined' ? module.exports : window);
