# Cat's Eye · 캣츠아이

![Cat's Eye](assets/banner.jpg)

A 2D map of New Eden for EVE Online. Gate and jump routes, capital jump ranges, sovereignty and
coalitions, last-hour activity, Turnur/Thera links and Pochven exits, all in one window.
Korean, English, Russian and Japanese.

EVE Online 뉴 에덴 2D 지도입니다. Dotlan으로 캡 점프 경로를 짜는 게 너무 번거로워서 만들었습니다.
경로, 캡 점프 사거리, 소버린티와 코얼리전, 지난 1시간 활동, 터너·테라 연결, 포치벤 출구까지
한 화면에서 봅니다. 한국어, 영어, 러시아어, 일본어로 쓸 수 있습니다.

**Try it in your browser · 웹에서 바로 쓰기: https://catseye-eve.github.io/CatsEye/**

No login, no ESI sign-in, no server of mine, nothing collected. The map talks straight to ESI,
EVE-Scout, EVE Ref and zKillboard from your browser or PC.

로그인도, ESI 인증도, 따로 도는 서버도 없고 아무것도 수집하지 않습니다. 지도는 각자의 브라우저나
PC에서 ESI, EVE-Scout, EVE Ref, zKillboard에 바로 접속합니다.

![Demo](assets/demo.gif)

## Download · 받기

The web version needs nothing at all. Its killmail numbers are rebuilt once a day, and everything else
refreshes when you open it. The Windows app counts the killmails itself and keeps working offline.

웹판은 설치가 필요 없습니다. 킬메일 통계는 하루에 한 번 새로 만들고, 나머지는 열 때마다 새로 받습니다.
윈도우 앱은 킬메일을 직접 세고, 인터넷이 끊겨도 마지막 상태로 열립니다.

Grab `CatsEye-<version>.exe` from [Releases](../../releases/latest) and run it. Nothing to install.
If your antivirus doesn't like the portable exe, take `CatsEye-<version>-win.zip` instead, unzip it and
run `CatsEye.exe`. Windows 10/11, 64-bit. It isn't code-signed yet, so SmartScreen will probably
complain the first time: More info, then Run anyway. Every release lists the SHA256 of its files
(PowerShell: `Get-FileHash CatsEye-<version>.exe`), and you can upload the exe to virustotal.com
before running it. The version is shown next to the name in the top left, and the app tells you there
when a newer release is out.

[Releases](../../releases/latest)에서 `CatsEye-<버전>.exe`를 받아 실행하면 끝입니다. 설치는 없습니다.
백신이 exe를 막으면 zip을 받아서 풀고 `CatsEye.exe`를 실행하면 됩니다. 코드 서명이 아직 없어서 처음 켤 때
윈도우가 경고를 띄울 수 있습니다. "추가 정보"를 누르고 "실행"을 누르면 됩니다. 릴리스마다 파일의
SHA256 값이 적혀 있어서 받은 파일이 맞는지 비교할 수 있고(PowerShell: `Get-FileHash CatsEye-<버전>.exe`),
실행 전에 virustotal.com에 올려서 검사해 봐도 됩니다. 버전은 왼쪽 위 이름 옆에 나오고, 새 버전이 나오면 앱이
그 자리에 알려 줍니다.

## What it does · 기능

- Colour the map by security, sovereignty, coalition, pilots on kills (7 or 90 days), the last hour
  (ship kills, NPC kills, jumps) or your own bookmarks. Busy systems get bigger and redder circles,
  with the real numbers in a small scale on the map.
- Shortest and safer routes side by side. Avoid systems, or cut through Turnur/Thera if your ship fits.
- Gate camps in lowsec and nullsec (highsec kills are mostly ganks, so they're left out): with the
  layer on, the app looks at zKillboard's last hour every 5 minutes and counts kills within 300 km of
  a gate. A gate with 2+ kills in 30 minutes, or a kill by 4+ pilots in the last 15, gets a red warning
  mark. On your route it also gets a ring and a CAMP tag, and the route says whether the camp sits on a
  gate you'll use.
- Light years between any two systems, the jump range of each capital class at your skill level, and a
  jump path.
- Live Turnur/Thera links from EVE-Scout, Pochven C729 exit odds, sovereignty hub fights with ADM and
  vulnerability windows.
- Right-click a system (long-press on a phone) to set start or destination, avoid it, bookmark it in
  a colour, or show its jump range.

색칠은 보안, 소버린티, 코얼리전, 킬 참여 캐릭(7일·90일), 지난 1시간(함선 킬, NPC 킬, 점프), 내
즐겨찾기 중에 고릅니다. 활동이 많은 곳일수록 원이 커지고 빨개지며, 지도 위 작은 범례에 실제 숫자가
나옵니다. 경로는 최단과 안전을 나란히 보여 주고, 피할 항성계를 빼거나 배 크기가 맞으면 터너·테라를
거쳐 갑니다.

게이트 캠프는 로섹·널만 봅니다. 하이섹 킬은 거의 퍽치기라 뺐습니다. 표시를 켜 두면 zKillboard의 최근
1시간 킬 중 게이트 300km 안에서 난 킬을 5분마다 세고, 같은 게이트에서 30분 안에 2킬 넘게 났거나 15분 안에
4명 넘게 붙어서 잡은 곳에 빨간 경고를 띄웁니다. 내 경로 위면 고리와 "게캠" 글씨가 붙고, 경로 칸에 그
게캠이 내가 지나갈 게이트인지도 나옵니다.

캡 점프는 광년, 함급·스킬별 사거리, 점프 경로까지 계산합니다. 항성계를 우클릭(폰은 길게 누르기)하면
출발·도착 지정, 피하기, 즐겨찾기 색, 점프 범위가 바로 뜹니다.

![Jump planning](assets/demo-jump.gif)

## Market · 시세

The Market tab next to the map shows Jita, Amarr, Dodixie, Rens and Hek side by side: lowest sell, highest
buy, the margin and how much is on offer near those prices, straight from ESI orders. Below that come a daily
chart (average price with the day's high and low, units traded per day) and the best sell and buy orders.
Search works in all four languages. There are lists for minerals, ice products, moon materials, fuel blocks,
planetary materials, gas, salvage and PLEX, a watchlist, and the whole market tree. PLEX prices come from its
cluster-wide market.

지도 옆 시세 탭은 지타·아마르·도딕시·렌스·헤크를 한 줄씩 나란히 보여 줍니다. 셀가, 바가, 마진, 그 가격
근처에 걸린 물량이 ESI 주문에서 바로 나옵니다. 아래에는 일별 차트(평균가와 그날 최고·최저, 하루 거래량)와
셀오더·바이오더 상위 주문이 붙습니다. 검색은 네 언어 모두 됩니다. 미네랄, 아이스, 위성 자원, 연료 블록,
행성 자원, 가스, 샐비지, PLEX 목록이 있고 관심 품목과 마켓 분류 전체도 있습니다. PLEX는 전 우주 공통 시장
가격을 씁니다.

## Coalitions · 코얼리전

Coalition names and their core alliances come from a short list in
[`data/coalitions.json`](data/coalitions.json). The app reads the latest copy from this repository every
time it refreshes, so a fix there reaches everyone without a new release. Every other alliance is placed
by who it actually fights alongside: if most of its kills over the last 90 days were shared with one
coalition, it joins that one (marked * in the list). Groups that fight together outside any listed
coalition show up on their own, named after their biggest alliance.

코얼리전 이름과 핵심 얼라는 [`data/coalitions.json`](data/coalitions.json) 목록에서 가져옵니다. 앱이
새로고침할 때마다 이 저장소의 최신 목록을 받기 때문에, 여기만 고치면 새 버전 없이 모두에게 반영됩니다.
나머지 얼라는 실제로 누구와 같이 싸웠는지로 붙입니다. 90일치 킬메일에서 한 코얼리전과 같이 찍힌 킬이
대부분이면 그쪽으로 들어가고(목록에 * 표시), 어느 코얼리전에도 안 맞지만 자기들끼리 같이 싸우는
얼라들은 제일 큰 얼라 이름으로 따로 묶입니다. 목록에 빠진 코얼리전이나 바뀐 동맹이 있으면 알려 주세요.

## Refresh · 새로고침

The app refreshes on its own when it opens and every 30 minutes, and there's a button for when you
don't want to wait. Everything happens on your PC, nothing goes through a server of mine: it talks
straight to ESI (`esi.evetech.net`), EVE-Scout (`api.eve-scout.com`), EVE Ref (`data.everef.net`),
zKillboard (`zkillboard.com`, gate camps only) and this repository, using the same network path as Chrome, so your Windows proxy and certificates apply.
The first run pulls about 220 MB of daily killmail archives (90 days), which takes a few minutes. After
that it only fetches the new days. Data lives in `%APPDATA%\CatsEye` (about 50 MB), so the map still
opens offline. The badge in the top right says how old the map is: LIVE, then minutes or hours.

켤 때 한 번, 그다음엔 30분마다 알아서 새로고침하고, 기다리기 싫으면 버튼을 누르면 됩니다. 전부 각자
PC에서 돌아갑니다. 중간에 서버 같은 건 없고 ESI, EVE-Scout, EVE Ref, zKillboard(게캠), 이 저장소에
바로 붙습니다. 크롬과 같은 네트워크 경로를 써서 윈도우 프록시·인증서 설정도 그대로 따라갑니다. 처음 한
번은 킬메일 90일치(약 220MB)를 받느라 몇 분 걸리고, 그다음부터는 새 날짜만 받습니다. 데이터는
`%APPDATA%\CatsEye`(약 50MB)에 남아서 인터넷이 끊겨도 마지막 상태로 열립니다. 오른쪽 위 표시가 지도가
얼마나 최신인지 알려 줍니다. 방금 받았으면 LIVE, 아니면 몇 분 전, 몇 시간 전입니다. ESI 점검 시간(매일
11:00 UTC, 한국 20:00)처럼 받기에 실패하면 이전 데이터를 그대로 두고 무엇이 실패했는지 띄웁니다.

## Data · 데이터

ESI (CCP), EVE-Scout (Turnur/Thera), EVE Ref (killmails), zKillboard (gate camps), Fuzzwork (hub price summaries), CCP's image server (item icons), Electus Matari's Pochven entry manual
(C729 candidates), EVE University wiki (Pochven traits), CCP static data (map and names). The first
coalition list followed the null-sec coalition influence map on verite.space (curated by
StarFleetCommander). Thanks to all of them.

## Build · 직접 빌드

```
cd desktop-map
npm ci
npm run dist          # release/CatsEye-<version>.exe and -win.zip
```

Map data: `python3 tools/killers.py fetch CACHE`, then
`python3 tools/build_map.py --sde eve-online-static-data-latest-jsonl.zip --killers CACHE`.
`map.html` also opens straight in a browser.

## License · 라이선스

All rights reserved. You can download Cat's Eye, run it and read the code here. Changing it, copying
it into other projects or putting it up somewhere else needs permission from Enso Mighty. See
[LICENSE](LICENSE).

받아서 쓰고 코드를 읽는 것은 자유입니다. 고치거나, 다른 프로젝트에 가져다 쓰거나, 다른 곳에 다시
올리려면 Enso Mighty의 허락이 필요합니다. 자세한 내용은 [LICENSE](LICENSE)에 있습니다.

## Credits · 만든 사람

Made by **Enso Mighty**. If it saves you a few jumps, ISK and in-game mail with bugs or ideas are welcome.

만든 사람은 **Enso Mighty**입니다. 쓸 만했다면 게임 안에서 ISK 후원이나 버그·건의 메일을 보내 주세요.

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. This is a fan-made tool, not
affiliated with or endorsed by CCP hf.
