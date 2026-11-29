# Cat's Eye · 캣츠아이

A 2D map of New Eden for EVE Online players — routes, jump drive ranges, sovereignty, activity,
Turnur/Thera wormholes and Pochven exits in one window. Korean, English, Russian and Japanese.

EVE Online 플레이어를 위한 뉴 에덴 2D 지도예요. 경로, 점프 드라이브 사거리, 소버린티, 활동량,
투르누르·테라 웜홀, 포시벤 출구를 한 화면에서 봅니다. 한국어·영어·러시아어·일본어.

## Download · 받기

**[Releases](../../releases/latest)** → `CatsEye-<version>.exe` (portable) or
`CatsEye-<version>-win.zip` (unzip and run `CatsEye.exe`). Windows 10/11, 64-bit.

The program is not code-signed, so Windows SmartScreen may warn: *More info → Run anyway*.
If your antivirus holds the portable .exe, use the zip.

서명되지 않은 프로그램이라 Windows가 경고할 수 있어요: *추가 정보 → 실행*. 백신이 포터블 exe를
막으면 zip판을 쓰세요.

## Features · 기능

- **Map**: CCP's own 2D layout, every k-space system plus Pochven; search in any of the four languages
- **Colours**: security · sovereignty (blocs estimated from killmails, each independent alliance its own colour) ·
  pilots on kills (7 / 90 days) · last hour (ship kills, NPC kills, jumps) · your bookmarks.
  Activity views grow the circle and deepen the red with the value, with a scale of real numbers on the map
- **Routes**: shortest and safer (highsec first) side by side, avoid systems, optional Turnur/Thera wormholes by ship size
- **Jump drives**: light-year distance, jump range highlight and a jump path for each capital class and skill level
- **Wormholes · Pochven**: live Turnur/Thera links (EVE-Scout); Pochven C729 exit candidates and their odds
- **Sovereignty fights**: upcoming and running hub fights (ESI), hub ADM and vulnerability windows
- **Refresh**: one click pulls ESI, EVE-Scout and the last 90 days of killmails (EVE Ref). The first refresh
  downloads ~90 daily archives (a few minutes); later ones only fetch new days
- **Right-click** a system (long-press on touch): set start/destination, avoid, bookmark colour, jump range

## Refresh · 새로고침

Refresh runs on your own PC; there is no server in between. The app asks three public sources directly —
ESI (`esi.evetech.net`), EVE-Scout (`api.eve-scout.com`) and EVE Ref (`data.everef.net`) — through the same
network path as Chrome or Edge, so your Windows proxy settings and certificates apply.

- First refresh: about 220 MB of daily killmail archives (90 days), a few minutes; later ones fetch only new days
- Data stays in `%APPDATA%\CatsEye` (about 50 MB); the map opens with the last data even offline
- If a source is down (ESI's daily downtime starts 11:00 UTC), the map keeps the last data and shows what failed
- A request that hangs gives up after a minute (three for a killmail archive)

새로고침은 각자의 PC에서 돌아요(중간 서버 없음). ESI·EVE-Scout·EVE Ref에 바로 접속하고, 크롬·엣지와 같은
네트워크 경로라 윈도우의 프록시·인증서 설정을 그대로 써요. 처음엔 킬메일 90일치(약 220MB)를 받느라 몇 분,
그다음부터는 새 날짜만 받아요. 데이터는 `%APPDATA%\CatsEye`(약 50MB)에 남아 인터넷이 없어도 마지막 데이터로
열려요. ESI 점검(매일 11:00 UTC, 한국 20:00) 등으로 실패하면 이전 데이터를 그대로 두고 무엇이 실패했는지 보여 줘요.

## Data · 데이터

ESI (CCP), EVE-Scout (Turnur/Thera), EVE Ref (killmails), Electus Matari's Pochven entry manual (C729 candidates),
EVE University wiki (Pochven traits), CCP static data (map, names). Thanks to all of them.

## Build · 직접 빌드

```
cd desktop-map
npm ci
npm run dist          # release/CatsEye-<version>.exe and -win.zip
```

Map data: `python3 tools/killers.py fetch CACHE` then
`python3 tools/build_map.py --sde eve-online-static-data-latest-jsonl.zip --killers CACHE`.
`map.html` also opens directly in a browser.

## Credits · 만든 사람

Made by **Enso Mighty**.

- **Donate** — enjoying it? Donate ISK to *Enso Mighty* in game.
- **Feedback** — suggestions or bugs? Send an in-game mail to *Enso Mighty*.

만든 사람 **Enso Mighty**

- **후원** — 도움이 됐다면 게임에서 *Enso Mighty*에게 ISK로 후원해 주세요.
- **건의** — 건의사항·버그는 게임 안에서 *Enso Mighty*에게 메일로 보내 주세요.

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. This is a fan-made tool, not
affiliated with or endorsed by CCP hf.
