# Cat's Eye: EVE 온라인 지도와 길찾기

**완전히 새로운 뉴에덴, 캣츠아이로 경험하세요.**

[English](README.md) · 한국어 · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.20.2 · 분석과 LP 랭킹 수치 수정, 더 안전한 앱 업데이트](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.20.2)**

- 고침(급함): 기기 간 연동에 새로 연결하거나 관리자 창에서 제보를 확인하고 나면 EVE 로그인이 만료될 수 있던 문제를 고쳤습니다.
- 고침: LP 랭킹이 많은 품목의 거래량을 실제보다 적게 보던 문제를 고쳤습니다. 할인 체감가의 오메가 계산은 오늘의 PLEX 값을 씁니다.
- 고침: 콥·얼라 분석은 교전마다 그때의 동맹으로 세고, 한 교전에서 갈아탄 배도 모두 셉니다. 파일럿 분석의 하이섹 갱킹 비율은 하이섹 킬만 셉니다. 로컬 위협 분석은 NPC에게 잃은 배도 보고 어비설 러너를 알아봅니다.
- 분석에 나오는 스트리머와 유튜버 표시를 누르면 그 파일럿의 채널이 열립니다. 늘 같이 다니는 갱원을 부캐로 잘못 보는 일이 줄고, 나중에 만든 캐릭터가 본캐인 경우도 더 잘 찾습니다.
- 고침: 전투 로그 분석은 이름만 바꾼 로그를 두 번 세지 않고, 길어진 로그를 다시 넣으면 새 부분만 더합니다. 게이트를 넘으면 전투를 나눕니다. 갈아탄 배가 전투 리포트와 3D 전투 재생에 나옵니다.
- 고침: 계산기가 1,000,000.00처럼 소수점까지 적은 ISK 금액을 바르게 읽습니다. 운송 계약 화물은 여러 번에 나눠 나르는 것으로 계산하지 않습니다. PI 수익 계산은 지타처럼 PI를 할 수 없는 성계 18곳을 구분합니다.
- 고침: 지도에서 블랙옵스도 하이섹에서 점프를 시작할 수 있습니다. 캐피탈 점프 페이지에서 지도를 열면 점프 카드가 바로 보입니다. 경로 확인 페이지는 한국어나 일본어 이름이 같은 성계를 구분합니다.
- 고침: 기기 간 연동에 새로 연결할 때 저장 공간이 모자라면 기존 설정을 그대로 둡니다. 백업을 복원하다 저장하지 못한 항목이 있으면 알려 줍니다. 다른 탭에서 지운 체인 시그니처가 되살아나지 않습니다.
- 감정과 재처리의 산출량 등급에 절반인 -50%와 두 배인 +100%가 생겼습니다.
- 가이드의 틀린 설명, 실제와 다른 버튼 이름, 어색한 문장을 7개 언어에서 270여 곳 고쳤습니다.
- 데스크톱 앱: 업데이트하다 디스크가 가득 차거나 새 버전이 열리지 않아도 쓰던 앱이 남습니다. 앱 자체가 바뀌어 이번에는 전체 파일을 받습니다.
<!-- release:end -->

이브 온라인(EVE Online)용 무료 지도입니다. 브라우저에서 바로 쓰거나 데스크톱 앱으로 받아 쓸 수 있습니다. 경로를 찍으면 가는 길에 있는 게캠과 로밍 갱이 같이 표시되고, 캡 점프 경로는 도킹할 수 있는 항성계 위주로 잡아 줍니다. 테라나 터너를 거치는 지름길이 있으면 알려 주고, 운송 전에는 5대 허브 시세를 나란히 놓고 비교할 수 있습니다.

## 바로 시작하기

| 웹 버전 | 데스크톱 앱 |
|---|---|
| **[지도 열기](https://catseye-eve.github.io/CatsEye/)** | **[최신 버전 받기](../../releases/latest)** |
| 설치 없이 바로 씁니다. 킬메일 통계는 약 1시간마다 갱신됩니다. | 윈도우 10/11, macOS 13 이상, 리눅스(x64)를 지원합니다. 최근 90일 킬메일을 PC에서 직접 받아 오고, 인터넷이 끊겨도 실행됩니다. |

웹에 처음 방문하면 소개 페이지가 열립니다. 지도 열기를 눌러 시작하세요. 데스크톱 앱은 첫 동기화 이후 날짜별 킬메일 집계를 재사용하고 누락된 날짜를 다시 불러옵니다.

지도, 경로 탐색, 공개 시세와 계산기는 로그인 없이 쓸 수 있습니다. 개인 자산, 지갑 거래 내역, 컨트랙트를 읽으려면 EVE SSO로 로그인하고 각 권한을 승인하세요.

![Cat's Eye 사용 화면](assets/demo-ko.webp)

## 주요 기능

### 지도와 길 찾기

- **[경로 짜기](https://catseye-eve.github.io/CatsEye/guide-ko.html#route)**: 최단 경로와 안전 경로를 나란히 보여 줍니다. 경유지는 20곳까지 넣을 수 있고, 점프가 가장 적은 순서로 다시 정렬해 줍니다. 피할 항성계를 정해 두거나 테라·터너 지름길을 시그 번호까지 받아 쓸 수 있습니다. '반란 버블 로섹'을 켜면 버블과 폭탄을 쓸 수 있는 로섹을 피합니다. 남은 점프와 앞쪽 위험은 작은 창으로 게임 옆에 띄워 둘 수 있습니다.
- **[캡 점프 경로](https://catseye-eve.github.io/CatsEye/guide-ko.html#jump)**: 점프 창에 출발과 도착을 넣으면 함급과 스킬에 맞춰 사거리를 계산하고, 도킹할 수 있는 곳 위주로 점프 경로를 잡습니다. 점프마다 기다릴 시간과 도착 시 피로도도 나옵니다.
- **[에이전트 찾기](https://catseye-eve.github.io/CatsEye/guide-ko.html#agents)**: 레벨, 팩션, 분야를 고르면 가까운 순서대로 찾아 줍니다.
- **[지도 그리기·공유 방](https://catseye-eve.github.io/CatsEye/guide-ko.html#draw)**: 지도에 작전을 그리고, 암호화된 방에서 플릿원들과 같이 봅니다.

### 인텔과 전투

- **[게캠·퍽치기 확인](https://catseye-eve.github.io/CatsEye/guide-ko.html#camps)**: zKillboard 실시간 킬 피드로 로섹·널의 게캠과 하이섹 퍽치기를 지도와 내 경로 위에 표시합니다.
- **[실시간 킬·교전](https://catseye-eve.github.io/CatsEye/guide-ko.html#live)**: 최근 1시간 동안 난 킬을 전부 지도에 찍습니다. 진행 중인 교전은 양쪽 편까지, 로밍 갱은 지나온 길까지 그려 줍니다.
- **[섹터 활동지수](https://catseye-eve.github.io/CatsEye/guide-ko.html#act)**: 하이섹, 로우섹, 널섹, 웜홀, 포치벤의 최근 7일 킬을 최근 1년 평균과 비교해 전광판으로 보여 줍니다. 4대 팩션 영토의 손실과 4대 무역 허브의 물류량도 함께 비교합니다. 1년 그래프와 평소와 다른 지역도 확인할 수 있고, ISK 후원자는 지역별 주요 활동 단체와 교전이 많은 성계까지 봅니다.
- **[디스캔·로컬 인텔](https://catseye-eve.github.io/CatsEye/guide-ko.html#intel)**: 디스캔 결과나 로컬 명단을 한 칸에 붙여 넣으면 알아서 구분해 정리합니다. EVE로 로그인하면 그 아래 로컬 위협 분석이 명단에서 누가 위험하고 누가 함께 다니는지 알려 줍니다(하루 3회). [전투 로그 분석](https://catseye-eve.github.io/CatsEye/guide-ko.html#pvp)은 내 게임로그나 킬메일로 피해량, DPS, 명중률, 상대를 정리합니다.
- **[파일럿·콥·얼라 분석](https://catseye-eve.github.io/CatsEye/guide-ko.html#opi)**: EVE로 로그인하고 파일럿을 넣으면 위험도, 활동 시간, 주력 함선, 피팅, 알트 추정 캐릭터, 다음 교전 예상을 보여 줍니다. 콥이나 얼라이언스를 넣으면 활동 시간, 주요 교전 성계, 주력 함선, 주요 독트린을 알려 주고, ISK 후원자는 더 많은 독트린, 유력 FC, 최근 30일 변화, 우리 콥과의 맞대결까지 봅니다. 공개 킬메일 기준이고, 하루에 파일럿 3회와 콥·얼라 1회입니다.

### 시세와 자산

- **[시세·운송](https://catseye-eve.github.io/CatsEye/guide-ko.html#market)**: 5대 허브 시세를 나란히 비교합니다. 호가창, 수수료를 뺀 마진, 점프당 수익까지 계산해 줍니다. [아이템 감정](https://catseye-eve.github.io/CatsEye/guide-ko.html#ap)은 붙여 넣은 목록이 허브마다 얼마인지 알려 줍니다.
- **[내 자산](https://catseye-eve.github.io/CatsEye/guide-ko.html#assets)**: 로그인하면 총 자산, 자산 목록, 오더, 거래 내역을 한곳에서 봅니다. 거래·수수료·총 자산 기록은 이 기기에 최대 3년 남습니다.

### 산업과 운송

- **[PI 수익 계산](https://catseye-eve.github.io/CatsEye/#utab-pi)**: 품목별 하루 수익을 계산하고 재료까지 펼쳐 봅니다. 성계를 넣으면 그 행성에서 만들 수 있는 것만 보여 줍니다.
- **[재처리](https://catseye-eve.github.io/CatsEye/#utab-re)와 [압축 광석 구매](https://catseye-eve.github.io/CatsEye/#utab-ore)**: 그냥 팔지 재처리할지 품목마다 비교하고, 필요한 미네랄을 가장 싼 압축 광석으로 채워 줍니다. 재료 시세도 같은 탭에 있습니다.
- **[LP 환산기](https://catseye-eve.github.io/CatsEye/#utab-lp)**: NPC 콥 LP 상점에서 무엇을 바꿔야 1 LP당 ISK가 가장 많이 남는지 지금 시세로 보여 줍니다. 드는 ISK와 아이템, 블루프린트 재료비는 뺀 값입니다. EVE로 로그인하면 가진 LP를 게임에서 읽어 올 수도 있습니다.
- **[운송 계산기](https://catseye-eve.github.io/CatsEye/guide-ko.html#trip)**: 피팅과 화물을 넣으면 세 경로의 위험, 왕복 횟수, 점프당 수익을 비교합니다. [퍽치기 위험도 계산기](https://catseye-eve.github.io/CatsEye/#utab-gank)는 내 배가 먹잇감인지 '수익 유인 최소'부터 '맛좋은 먹잇감'까지 판단합니다.

### 웜홀

- **[웜홀 체인](https://catseye-eve.github.io/CatsEye/guide-ko.html#chain)**: (알파) 내가 점프한 기록으로 체인을 그리고 시그, 스태틱, 질량, 남은 시간을 표시합니다. Nexum 지도 백업(JSON)도 가져와 체인에 그릴 수 있습니다.
- **[웜홀 참고표](https://catseye-eve.github.io/CatsEye/guide-ko.html#whref)**: 웜홀 이펙트, 스태틱, 웜홀 종류, 질량별 점프 거리와 C1~C6 슬리퍼 사이트의 웨이브, 트리거, 블루 룻을 찾아봅니다.

### 도구와 설정

- **[도구 모음](https://catseye-eve.github.io/CatsEye/guide-ko.html#start)**: 도구 탭에 인텔, 점프·게이트 경로, 사용 가이드, 자주 묻는 질문, 개인정보 안내, 라이선스가 모여 있습니다.
- **[내 방식대로 설정](https://catseye-eve.github.io/CatsEye/guide-ko.html#save)**: 운송, PvP, 캐피탈, 웜홀, 산업, 거래용 지도 구성을 한 번에 고르고, 여러 클라이언트를 띄울 때는 지도를 30 또는 15 FPS로 제한합니다. 알림은 종류마다 기기와 [디스코드](https://catseye-eve.github.io/CatsEye/guide-ko.html#discord) 중 받을 곳을 고릅니다.

<p><img src="assets/guide/route-ko.webp" width="260" alt="반란 로섹을 피해 지타에서 아마마케로 가는 경로"> <img src="assets/guide/kills-ko.webp" width="260" alt="항성계별 킬이 나는 시간대"> <img src="assets/guide/market-ko.webp" width="260" alt="5대 허브 시세 비교"></p>

<p><img src="assets/guide/opi-ko.webp" width="260" alt="가상 파일럿의 분석 결과"> <img src="assets/guide/jump-ko.webp" width="260" alt="점프 창에 출발과 도착을 넣은 캡 점프 경로"> <img src="assets/guide/home-ko.webp" width="260" alt="하려는 일별로 나눈 도구 목록"></p>

<p><img src="assets/guide/whsites-ko.webp" width="400" alt="웜홀 참고표의 슬리퍼 사이트"> <img src="assets/guide/gank-ko.webp" width="400" alt="운송선을 맛좋은 먹잇감으로 판단한 퍽치기 위험도 계산기"></p>

<p><img src="assets/guide/ap-ko.webp" width="400" alt="5대 허브 기준 아이템 감정"> <img src="assets/guide/trip-ko.webp" width="400" alt="세 경로를 비교하는 운송 계산기"></p>

<p><img src="assets/guide/pi-ko.webp" width="400" alt="PI 품목별 하루 수익"> <img src="assets/guide/re-ko.webp" width="400" alt="그냥 팔기와 재처리를 품목마다 비교한 화면"></p>

기능마다 실제 예시를 들어 [가이드](https://catseye-eve.github.io/CatsEye/guide-ko.html)에 차근차근 정리해 두었습니다. 지도 위쪽 **?** 버튼으로도 열 수 있습니다.

한국어, 영어, 러시아어, 일본어, 독일어, 스페인어, 프랑스어를 지원합니다. 처음엔 브라우저 언어로 열리고, 오른쪽 위 지구본 메뉴에서 바꿀 수 있습니다.

## 데스크톱 앱 설치

### Windows 10/11

[최신 버전](../../releases/latest)에서 `CatsEye-<버전>.exe`를 받아 실행하면 끝입니다. 따로 설치할 필요는 없습니다. 코드 서명이 아직 없어서 처음 켤 때 윈도우가 경고를 띄울 수 있는데, **추가 정보**를 누르고 **실행**을 누르면 됩니다. 백신이 exe를 막으면 `CatsEye-<버전>-win.zip`을 받아 압축을 풀고 `CatsEye.exe`를 실행하세요.

### macOS 13+

`CatsEye-<버전>-mac.dmg`를 열고 CatsEye를 응용 프로그램 폴더로 끌어다 놓으세요. 애플 실리콘, 인텔 모두 됩니다. 애플 공증을 받지 않은 앱이라 처음엔 실행이 막히는데, 시스템 설정 → 개인정보 보호 및 보안에서 **그래도 열기**를 누르면 됩니다.

### Linux x64

우분투·데비안은 `sudo apt install ./CatsEye-<버전>-linux-amd64.deb`로 설치하고 `catseye`로 실행합니다. 우분투 24.04 이상은 .deb를 쓰세요. 샌드박스에 필요한 AppArmor 프로필이 같이 설치됩니다. 다른 배포판은 `CatsEye-<버전>-linux-x86_64.AppImage`에 `chmod +x`로 실행 권한을 주고 실행하면 됩니다.

처음 실행할 때는 킬메일 약 220MB를 받느라 몇 분 걸리고, 그다음부터는 새로 생긴 날짜만 받습니다. 새 버전이 나오면 앱이 알아서 받아 두고 왼쪽 위에 '새 버전 적용' 버튼을 띄웁니다. 4.6.0부터는 지도·데이터·화면만 바뀐 업데이트를 몇 MB로 받으므로, 실행 파일을 다시 받을 필요가 없습니다. 앱 자체가 바뀌는 드문 업데이트만 '업데이트' 버튼으로 전체를 받습니다. 5.0.0이 그런 업데이트입니다.

<details>
<summary>받은 파일 확인하기, 데이터 저장 위치</summary>

- 릴리스마다 파일의 SHA256 값이 적혀 있습니다. 윈도우는 PowerShell에서 `Get-FileHash CatsEye-<버전>.exe`, 맥과 리눅스는 `SHA256SUMS-mac.txt`, `SHA256SUMS-linux.txt`와 비교하면 됩니다.
- 2.7.0부터는 이 저장소의 소스로 GitHub Actions가 릴리스 파일을 빌드하고 서명된 빌드 증명을 붙입니다: `gh attestation verify CatsEye-<버전>.exe --repo CatsEye-EVE/CatsEye`
- 실행하기 전에 virustotal.com에 올려 봐도 됩니다.
- 맥은 시스템 설정 대신 터미널에서 `xattr -dr com.apple.quarantine /Applications/CatsEye.app`을 실행해도 열립니다.
- 데이터(약 50MB)는 `%APPDATA%\CatsEye`(윈도우), `~/Library/Application Support/CatsEye`(맥), `~/.config/CatsEye`(리눅스)에 저장됩니다.

</details>

## 로그인은 선택

지도, 경로 탐색, 공개 시세와 계산기는 로그인 없이 쓸 수 있습니다. 개인 자산, 지갑 거래 내역, 컨트랙트를 읽으려면 EVE SSO로 로그인하고 각 권한을 승인하세요. 선택하지 않으면 캐릭터 신원만 확인합니다. 로그인 후 캐릭터 메뉴에서 필요한 권한을 추가하세요. 킬메일과 주문은 각 기능에서 따로 허용합니다.

웹에서 새로 한 로그인은 탭을 닫으면 끝납니다. 데스크톱 앱은 로그인을 운영체제 보호 기능으로 암호화해 보관합니다. 5.0.0 전에 웹에서 한 로그인은 '이 기기에서 모두 로그아웃'을 누르기 전까지 유지됩니다. 일반 로그인 토큰은 EVE 로그인과 ESI에만 보냅니다. 잠금 방 입장 시 별도의 publicData 토큰을 암호화해 방 안의 검증자에게 보냅니다. 메일, 연락처, 콥 권한은 받지 않습니다. 자세한 내용은 [가이드](https://catseye-eve.github.io/CatsEye/guide-ko.html#login)에 있습니다.

## 개인 정보

캐릭터 기록은 기기에 저장됩니다. 기본으로 켜진 접속자 집계는 공개 MQTT 중계 서버에 임시 ID, 언어, 버전, 웹·앱 구분을 보내고, 하루에 한 번 ID 없이 Cat's Eye 저장소에 알려 날짜별 이용자를 셉니다. 상단 접속자 수를 눌러 끌 수 있습니다.

<details>
<summary>어디로 무엇이 가는지 전체 보기</summary>

| 가는 곳 | 내용 | 언제 |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, 이 저장소 | 공개 게임 데이터 요청 | 열 때와 새로고침할 때 |
| ESI(Fenris) | 디스캔·로컬 인텔에 붙여 넣은 캐릭 이름 | 로컬 명단을 붙여 넣었을 때(자동 조회를 끄면 로컬 조회를 누를 때만) |
| zKillboard | 붙여 넣은 로컬 명단의 그룹 8곳과 파일럿 20명까지의 ID | 로컬을 조회할 때, 주로 하는 활동과 타는 함선을 보여 주려고. 나머지 파일럿은 더 보기를 누르거나 랜서·점프 프레이터 확인(60명까지)을 누를 때만 |
| ESI(Fenris), zKillboard | 파일럿·콥·얼라 분석에 입력한 이름 · 분석하는 파일럿과 함께 다니거나 자기소개에 적힌 캐릭터의 ID, 로컬 명단에 있는 파일럿의 ID | 파일럿·콥·얼라 분석이나 로컬 위협 분석을 누를 때(로그인 필요). 로컬 명단과 디스캔을 둘 다 붙여 넣으면 배를 맞춰 보려고 15명까지 |
| Cat's Eye 제보 저장소(Cloudflare) | 제보한 파일럿과 내용, 내 캐릭터 ID, 날짜, 공개 기록에서 확인한 결과 · 이름만 확인하는 EVE 로그인 | 파일럿 분석 아래 제보하기에서 보내기를 누를 때만 |
| Cat's Eye 짧은 링크 저장소(Cloudflare) | 분석 결과 첫 장의 요약, 또는 디스캔의 함선·물체 종류와 수, 거리 구간, 로컬 명단의 이름과 만든 시각, 365일 보관 · 로그인 정보와 만든 사람은 남기지 않음 | 짧은 링크 복사나 짧은 링크로 공유를 누르거나 그 링크를 열 때만 |
| Cat's Eye 연동 저장소(Cloudflare) | 기기에서 잠근 설정(여는 코드는 보내지 않음), 묶은 캐릭터의 ID, 기기 수, 날짜 · 연동용 일회성 EVE 로그인(경유지 권한을 묻지만 쓰지 않음) | 멤버가 기기 간 연동을 켰을 때만. 캐릭터 메뉴에서 끄거나 모두 지울 수 있음 |
| Fenris eveonline.com | 해적 반란 현황 요청 | 데스크톱 앱에서만, 열 때와 새로고침할 때. 웹판은 사이트를 만들 때 받은 값을 씀 |
| 공개 MQTT 중계 서버 | 접속자 수용 무작위 번호 하나를 30초마다. 3분마다 같은 번호에 화면 언어, Cat's Eye 버전, 웹/앱 구분을 붙여 한 번 더 | 페이지가 열려 있는 동안. 접속자 수를 눌러 끌 수 있음 |
| Cat's Eye 이용자 수 저장소(Cloudflare) | 화면 언어, 버전, 웹/앱 구분, 이번 주·이번 달·처음 쓰는 것인지, 화면에 보인 접속자 수 · ID는 보내지 않고 날짜별 합계만 보관 | 하루에 한 번, 화면에 20초 넘게 열어 두었을 때. 접속자 수를 누르면 함께 꺼짐 |
| 공개 MQTT 중계 서버 | 내 그림(암호화) | 공유 방에 들어가 있을 때만 |
| 공개 MQTT 중계 서버 | 내 체인(암호화): 항성계, 연결, 시그니처, 내가 붙인 이름 · 접속 중인 캐릭터의 이름·ID·위치·함선 | 공유 방에서 방에 공유를 켰을 때만 |
| CCP 이미지 서버(images.evetech.net) | 함선 그림, 파일럿 얼굴, 얼라·콥 마크 요청 | 디스캔·로컬 인텔 결과를 보여 줄 때 |
| CCP 정적 자료(sde.evetech.net) | 함선 종류, 성계, 천체의 ID | 체인에서 통과한 함선의 질량을 셀 때, 내 자산에 웜홀 성계가 나올 때, 3D 전투 재생을 열 때 |
| GitHub(raw.githubusercontent.com), 안 되면 이 사이트 | 배너·공지 목록과 그림 요청 | 열 때와 15분마다 |
| 이 사이트(GitHub Pages) | 패치노트 파일 요청 | 패치노트 기록을 처음 열 때 |
| 이 사이트(GitHub Pages) | 시세 히트맵 파일 요청 | 마켓 탭을 열 때 |
| 이 사이트(GitHub Pages) | 슬리퍼 사이트 파일 요청 | 웜홀 참고표에서 슬리퍼 사이트를 열 때 |
| ESI (Fenris) | 추적 창에 넣은 이름(ID를 찾으려고) | 추적을 누를 때만 |
| 본인의 디스코드 웹후크 | 알림 문구(제목, 항성계, 링크) | 본인 웹후크 주소를 넣은 뒤, 페이지나 앱이 열려 있는 동안만 |
| Web3Forms(api.web3forms.com)를 거쳐 evecatseye@gmail.com | 리포트 내용과 종류, 캐릭터 이름과 ID, Cat's Eye 버전, 화면 언어, 웹/앱 구분, 브라우저 | 버그 리포트에서 보내기를 누를 때만 |
| 어디에도 보내지 않음 | 전투 로그 분석에서 연 게임로그, 붙여 넣은 디스캔 원문, 내 자산의 하루 합계 기록과 마지막 자산 목록(목록은 로그아웃하면 지움), 거래·수수료 장부와 '내 기록 보관'의 백업 파일, 경로 창에서 연 Nexum 파일 | 이 기기 안에서만 읽고 보관함 |
| Fenris (login.eveonline.com, esi.evetech.net) | 로그인, 그리고 허락한 캐릭터 정보([로그인](https://catseye-eve.github.io/CatsEye/guide-ko.html#login) 참고) | 로그인한 뒤에만 |

</details>

설정, 즐겨찾기, 저장한 경로, 그림, 체인은 이 기기에만 남습니다. 웹판은 프로그램 파일과 마지막 데이터도 브라우저에
보관해서, 다시 열 때는 바뀐 파일만 받고 인터넷이 끊겨도 열립니다.
멤버가 기기 간 연동을 켜면 설정과 즐겨찾기, 저장한 경로는 잠긴 채로 연동 저장소에도 보관됩니다.

## 스트리머·유튜버용 배너

방송이나 영상에 Cat's Eye를 쓰신다면 로고, 트위치 패널, OBS 오버레이, 썸네일 배지, 엔드 카드를 마음껏 가져다 쓰세요. 따로 허락받지 않아도 됩니다.

[키트 받기 (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [파일 목록과 사용 조건](assets/brand/streamer-kit/README.md) · [소개 페이지](https://catseye-eve.github.io/CatsEye/about.html?lang=ko)

## 배너 광고·버그 제보

**배너 광고**: 앱의 모든 화면에 1200×200 배너가 들어가고, 휴대폰에서는 화면 맨 아래에 계속 보입니다. 콥·얼라 모집, 이브 관련 사이트, 유튜브 채널, 방송 모두 받습니다. 이미지(PNG, JPG, WebP, GIF)와 연결할 링크나 게임 채널 이름을 evecatseye@gmail.com 으로 보내 주세요.

**버그·건의**: 지도 왼쪽 아래 공지 밑의 "버그 리포트 · 의견 보내기"로 보내 주세요(EVE 로그인 필요). 메일로 보내셔도 됩니다. 버전별 변경 내용은 [릴리스](../../releases)와 앱의 패치노트 기록에서 볼 수 있습니다.

## 데이터 출처

| 출처 | 쓰는 곳 |
|---|---|
| ESI(Fenris) | 소버린티, 팩션워페어, 지난 1시간, 시장 주문과 내역, 스타게이트, 캐릭 소속, 콥·얼라 이름과 티커 |
| Fenris eveonline.com | 해적 반란(변절·억제 단계, 승리 기준) |
| Fenris 정적 데이터 | 지도, 이름, NPC 정거장, 에이전트 |
| Fenris 이미지 서버 | 아이템 아이콘, 함선 그림, 얼라·콥 마크 |
| EVE Ref | 일별 킬메일 묶음 |
| zKillboard | 게캠, 퍽치기, 팩션워페어 교전, 킬 시간대, 로컬 조회의 최근 킬 장소, 그룹과 파일럿이 주로 하는 활동과 타는 함선, 랜서·점프 프레이터 기록, 파일럿·콥·얼라 분석과 로컬 위협 분석 |
| EVE-Scout | 터너·테라 연결과 시그(허가를 받아 사용) |
| Fuzzwork | 허브 시세 요약 |
| anoik.is | 웜홀 스태틱 |
| Wormhole Site Guide (Rykki Atruin, Karr, Grubu Niminenson의 Google 시트) | 슬리퍼 사이트: 웨이브, 트리거, 블루 룻, 가스·광석 가치 |
| Electus Matari의 포치벤 진입 안내 | C729 출구 후보 |
| EVE University 위키 | 포치벤 특성 |
| verite.space(StarFleetCommander 정리) | 핵심 얼라를 매일 맞추는 코얼리전 지도 |
| EVE 스토어, 스팀, EVE 뉴스 | PLEX·오메가 할인의 가격과 날짜 |
| 유럽중앙은행(frankfurter.dev), 러시아 중앙은행 | 할인 체감가의 환율 |
| CEVE-History (MRD-E) | PLEX·오메가 할인 목록 대조 |

모두 고맙습니다.

## 라이선스

받아서 쓰고 코드를 읽는 것은 자유입니다. 고치거나, 다른 프로젝트에 가져다 쓰거나, 다른 곳에 다시
올리려면 Enso Mighty의 허락이 필요합니다. 자세한 내용은 [LICENSE](LICENSE)에 있습니다.

## 만든 사람

<img src="app/enso.webp" alt="Enso Mighty" width="96" height="96">

만든 사람은 **Enso Mighty**입니다. 쓸 만했다면 게임 안에서 ISK 후원이나 버그·건의 메일을 보내 주세요.
문의: [evecatseye@gmail.com](mailto:evecatseye@gmail.com)

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. 이브 온라인 공식 프로그램이 아닌 팬 제작 도구입니다.
