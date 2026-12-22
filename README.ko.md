# Cat's Eye: EVE 온라인 지도와 길찾기

**완전히 새로운 뉴에덴, 캣츠아이로 경험하세요.**

[English](README.md) · 한국어 · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.0.0 · 지도 프리셋과 위험 정보 개선](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.0.0)**

- 유틸리티에 운송 보고서를 추가했습니다. 최단·안전 우선·점프 드라이브 경로의 점프 수, 최근 위험 징후, 시간대별 평소 킬, 퍽치기 유인, 점프당 수익을 한 표에서 비교합니다. 가격이나 킬 피드가 부족하면 이유를 적고 판정을 보류합니다. 입력과 운송 기록은 기기에만 저장합니다.
- 작은 경로 창을 추가했습니다. 남은 점프, 경로 위 위험 징후, 로그인한 캐릭터의 위치를 게임 옆에 띄웁니다. 경로를 벗어나면 현재 위치에서 다시 계산할 수 있습니다. 캐릭터 창에서는 모든 캐릭터의 접속 상태, 위치, 함선, 점프 피로도를 함께 확인합니다.
- 알림 종류별로 기기와 Discord 수신을 따로 켜고 끕니다. 백업에 즐겨찾기, 회피 성계, 알림 설정을 포함합니다. 캐릭터를 추가하면 이전 자산 추이가 사라지던 문제를 수정했습니다.
- 설정에서 운송·PvP·캐피탈·웜홀·산업·거래용 지도를 선택하고 지도 프레임을 30 또는 15 FPS로 제한할 수 있습니다. 위험 알림은 유지됩니다. 행성 산업 계산기는 처음 열 때 실행하며 로딩에 실패하면 다시 시도할 수 있습니다. 시세 화면과 전투 로그 분석기는 필요할 때 실행합니다. 기존 주문 알림은 시세 화면을 열지 않아도 확인합니다. 지도를 움직이지 않을 때는 게이트 연결선을 재사용하며 경보와 위험도는 계속 갱신합니다.
- 딕터·HIC 참여 시각을 표시합니다. 버블 전개 여부는 미확인입니다. 가격이나 피팅 정보가 부족하면 퍽치기 등급을 보류합니다. EVE-Scout 갱신 실패 시 이전 목록의 확인 시각을 표시하고 만료된 연결은 경로에서 제외합니다. 같은 성계를 다시 지날 때도 실제로 이용할 게이트의 캠프를 표시합니다. 웜홀 구간은 게이트 판정에서 제외합니다. 게이트 캠프 판정에서 오래된 킬이나 다른 킬의 공격자가 합산되던 오류를 수정했습니다.
- ESI 일부 항목만 갱신되면 지도에 미갱신 항목을 표시합니다. 킬 피드가 응답 도중 멈추면 대기 후 다시 연결합니다. 킬 피드를 읽던 탭을 닫으면 다른 탭이 최근 전투 기록과 재시도 대기 시간을 이어받습니다. 근거리 경보는 킬 레이어를 꺼도 작동합니다. 기준 성계와 위치 확인 시각 또는 중지 사유를 표시합니다. 킬 피드 확인이 늦어지면 경로에 지연 상태를 표시합니다. 복구 중 같은 킬의 추적 알림이 반복되는 문제를 수정했습니다.
- 새 캐릭터가 다른 캐릭터의 추가 권한을 요청하지 않습니다. 이 기기의 전체 로그아웃과 Discord 웹훅 삭제 버튼을 추가했습니다. 설정에서 미사용 30일·60일·90일 후 자동 로그아웃을 선택할 수 있습니다. 기본값은 꺼짐입니다.
- 첫 로그인은 캐릭터 신원만 확인할 수 있습니다. 위치·접속 상태, 함선, 스킬, 점프 피로도, 경로 전송 권한을 직접 고르세요. 킬메일과 주문은 별도 승인하며 주문 조회 실패 시 즉시 재시도를 반복하지 않습니다. 주문과 가격 기록은 제공처가 지정한 만료 시각을 지나면 다시 조회합니다.
- 체인: 웜홀 시그니처는 처음 본 지 48시간, 연결에 붙은 시그니처는 연결이 닫힐 때 ‘닫힘’으로 표시하고 목록에 남깁니다. 24시간이 지난 시그니처는 흐리게 표시하며 한 번에 정리할 수 있습니다. 체인 자동 기록을 끄거나 위치 조회가 실패하면 해당 캐릭터를 공유 위치 목록에서 제외합니다.
- 설정에서 개인정보와 접속 집계를 관리합니다. 웜홀 체인과 캐릭터 위치는 방마다 직접 공유를 켜야 전송됩니다. 새 웹 로그인은 탭 세션에 저장합니다. 기존 연결은 전체 로그아웃 후 전환됩니다. 집계를 끄면 임시 ID 전송을 즉시 멈춥니다.
- 데스크톱 5.0.0으로 전환하려면 전체 앱을 다운로드해야 합니다. 로그인과 Discord 웹훅은 운영체제 보호 저장소를 사용하고, 사용할 수 없으면 앱 실행 중에만 유지합니다.
- 여러 탭에서 같은 경보가 반복되는 경우를 줄였습니다. 오프라인에서는 저장된 지도임을 표시하고 재연결 시 갱신합니다.
- 잘못된 지도 설정은 항목별로 복구하고 저장 실패를 알립니다. 데스크톱 업데이트를 다시 시도할 때 파일 목록을 새로 확인합니다.
- 복사한 경로에 킬 피드 상태와 딕터·HIC 참여 시각을 표시합니다. 가격 미상 화물은 위험 등급을 보류합니다. 시작 화면에 목적별 가이드를 추가했습니다.
<!-- release:end -->

이브 온라인(EVE Online)용 무료 지도입니다. 브라우저에서 바로 쓰거나 데스크톱 앱으로 받아 쓸 수 있습니다. 경로를 찍으면 가는 길에 있는 게캠과 로밍 갱이 같이 표시되고, 캡 점프 경로는 도킹할 수 있는 항성계 위주로 잡아 줍니다. 테라나 터너를 거치는 지름길이 있으면 알려 주고, 운송 전에는 5대 허브 시세를 나란히 놓고 비교할 수 있습니다.

## 바로 시작하기

| 웹 버전 | 데스크톱 앱 |
|---|---|
| **[지도 열기](https://catseye-eve.github.io/CatsEye/)** | **[최신 버전 받기](../../releases/latest)** |
| 설치 없이 바로 씁니다. 킬메일 통계는 3시간마다 갱신됩니다. | 윈도우 10/11, macOS 13 이상, 리눅스(x64)를 지원합니다. 최근 90일 킬메일을 PC에서 직접 받아 오고, 인터넷이 끊겨도 실행됩니다. |

웹에 처음 방문하면 소개 페이지가 열립니다. 지도 열기를 눌러 시작하세요. 데스크톱 앱은 첫 동기화 이후 날짜별 킬메일 집계를 재사용하고 누락된 날짜를 다시 불러옵니다.

지도, 경로 탐색, 공개 시세와 계산기는 로그인 없이 쓸 수 있습니다. 개인 자산, 지갑 거래 내역, 컨트랙트를 읽으려면 EVE SSO로 로그인하고 각 권한을 승인하세요.

![Cat's Eye 사용 화면](assets/demo-ko.webp)

## 주요 기능

- **[경로 짜기](https://catseye-eve.github.io/CatsEye/guide-ko.html#route)**: 최단 경로와 안전 경로를 나란히 보여 줍니다. 경유지는 20곳까지 넣을 수 있고, 점프가 가장 적은 순서로 다시 정렬해 줍니다. 피할 항성계를 정해 두거나 테라·터너 지름길을 시그 번호까지 받아 쓸 수 있습니다. '반란 버블 로섹'을 켜면 버블과 폭탄을 쓸 수 있는 로섹을 피합니다.
- **[게캠·퍽치기 확인](https://catseye-eve.github.io/CatsEye/guide-ko.html#camps)**: zKillboard 실시간 킬 피드로 로섹·널의 게캠과 하이섹 퍽치기를 지도와 내 경로 위에 표시합니다.
- **[실시간 킬·교전](https://catseye-eve.github.io/CatsEye/guide-ko.html#live)**: 최근 1시간 동안 난 킬을 전부 지도에 찍습니다. 진행 중인 교전은 양쪽 편까지, 로밍 갱은 지나온 길까지 그려 줍니다.
- **[캡 점프 경로](https://catseye-eve.github.io/CatsEye/guide-ko.html#jump)**: 함급과 스킬에 맞춰 사거리를 계산하고, 도킹할 수 있는 곳 위주로 점프 경로를 잡습니다.
- **[시세·운송](https://catseye-eve.github.io/CatsEye/guide-ko.html#market)**: 5대 허브 시세를 나란히 비교합니다. 호가창, 수수료를 뺀 마진, 점프당 수익까지 계산해 줍니다.
- **[에이전트 찾기](https://catseye-eve.github.io/CatsEye/guide-ko.html#agents)**: 레벨, 팩션, 분야를 고르면 가까운 순서대로 찾아 줍니다.
- **[웜홀 체인](https://catseye-eve.github.io/CatsEye/guide-ko.html#chain)**: (알파) 내가 점프한 기록으로 체인을 그리고 시그, 스태틱, 질량, 남은 시간을 표시합니다. Nexum 지도 백업(JSON)도 가져와 체인에 그릴 수 있습니다.
- **[웜홀 참고표](https://catseye-eve.github.io/CatsEye/guide-ko.html#whref)**: 웜홀 이펙트, 스태틱, 웜홀 종류, 질량별 점프 거리와 C1~C6 슬리퍼 사이트의 웨이브, 트리거, 블루 룻을 찾아봅니다.
- **[인텔](https://catseye-eve.github.io/CatsEye/guide-ko.html#intel)**: 디스캔 결과나 로컬 명단을 한 칸에 붙여 넣으면 알아서 구분해 정리해 주고, 내 게임로그나 킬메일로 전투를 분석하고 3D로 다시 봅니다.
- **[지도 그리기·공유 방](https://catseye-eve.github.io/CatsEye/guide-ko.html#draw)**: 지도에 작전을 그리고, 암호화된 방에서 플릿원들과 같이 봅니다.
- **[내 자산](https://catseye-eve.github.io/CatsEye/guide-ko.html#assets)**: 로그인하면 총 자산, 자산 목록, 오더, 거래 내역을 한곳에서 봅니다. 거래·수수료·총 자산 기록은 이 기기에 최대 3년 남습니다.
- **[유틸리티](https://catseye-eve.github.io/CatsEye/guide-ko.html#start)**: 퍽치기 위험도 계산기, 웜홀 참고표, PI 수익 계산, 자주 묻는 질문을 탭 하나에 모았습니다. 퍽치기 계산기는 '수익 유인 최소'부터 '맛좋은 먹잇감'까지 판단합니다.

<p><img src="assets/guide/route-ko.webp" width="260" alt="반란 로섹을 피해 지타에서 아마마케로 가는 경로"> <img src="assets/guide/kills-ko.webp" width="260" alt="항성계별 킬이 나는 시간대"> <img src="assets/guide/market-ko.webp" width="260" alt="5대 허브 시세 비교"></p>

<p><img src="assets/guide/whsites-ko.webp" width="400" alt="웜홀 참고표의 슬리퍼 사이트"> <img src="assets/guide/gank-ko.webp" width="400" alt="운송선을 맛좋은 먹잇감으로 판단한 퍽치기 위험도 계산기"></p>

기능마다 실제 예시를 들어 [가이드](https://catseye-eve.github.io/CatsEye/guide-ko.html)에 차근차근 정리해 두었습니다. 지도 위쪽 **?** 버튼으로도 열 수 있습니다.

한국어, 영어, 러시아어, 일본어, 독일어, 스페인어, 프랑스어를 지원합니다. 처음엔 브라우저 언어로 열리고, 오른쪽 위 지구본 메뉴에서 바꿀 수 있습니다.

## 데스크톱 앱 설치

### Windows 10/11

[최신 버전](../../releases/latest)에서 `CatsEye-<버전>.exe`를 받아 실행하면 끝입니다. 따로 설치할 필요는 없습니다. 코드 서명이 아직 없어서 처음 켤 때 윈도우가 경고를 띄울 수 있는데, **추가 정보**를 누르고 **실행**을 누르면 됩니다. 백신이 exe를 막으면 `CatsEye-<버전>-win.zip`을 받아 압축을 풀고 `CatsEye.exe`를 실행하세요.

### macOS 13+

`CatsEye-<버전>-mac.dmg`를 열고 CatsEye를 응용 프로그램 폴더로 끌어다 놓으세요. 애플 실리콘, 인텔 모두 됩니다. 애플 공증을 받지 않은 앱이라 처음엔 실행이 막히는데, 시스템 설정 → 개인정보 보호 및 보안에서 **그래도 열기**를 누르면 됩니다.

### Linux x64

우분투·데비안은 `sudo apt install ./CatsEye-<버전>-linux-amd64.deb`로 설치하고 `catseye`로 실행합니다. 우분투 24.04 이상은 .deb를 쓰세요. 샌드박스에 필요한 AppArmor 프로필이 같이 설치됩니다. 다른 배포판은 `CatsEye-<버전>-linux-x86_64.AppImage`에 `chmod +x`로 실행 권한을 주고 실행하면 됩니다.

처음 실행할 때는 킬메일 약 220MB를 받느라 몇 분 걸리고, 그다음부터는 새로 생긴 날짜만 받습니다. 새 버전이 나오면 앱이 알아서 받아 두고 왼쪽 위에 '새 버전 적용' 버튼을 띄웁니다. 4.6.0부터는 지도·데이터·화면만 바뀐 업데이트를 몇 MB로 받으므로, 실행 파일을 다시 받을 필요가 없습니다. 앱 자체가 바뀌는 드문 업데이트만 '업데이트' 버튼으로 전체를 받습니다.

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

새 웹 로그인은 탭 세션에 저장합니다. 기존 연결은 전체 로그아웃 후 전환됩니다. 일반 로그인 토큰은 EVE 로그인과 ESI에만 보냅니다. 잠금 방 입장 시 별도의 publicData 토큰을 암호화해 방 안의 검증자에게 보냅니다. 메일, 연락처, 콥 권한은 받지 않습니다. 자세한 내용은 [가이드](https://catseye-eve.github.io/CatsEye/guide-ko.html#login)에 있습니다.

## 개인 정보

캐릭터 기록은 기기에 저장됩니다. 기본으로 켜진 접속자 집계는 공개 MQTT 중계 서버에 임시 ID, 언어, 버전, 웹·앱 구분을 보냅니다. 상단 접속자 수를 눌러 끌 수 있습니다.

<details>
<summary>어디로 무엇이 가는지 전체 보기</summary>

| 가는 곳 | 내용 | 언제 |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, 이 저장소 | 공개 게임 데이터 요청 | 열 때와 새로고침할 때 |
| ESI(Fenris) | 로컬 인텔에 붙여 넣은 캐릭 이름 | 로컬 명단을 붙여 넣었을 때(자동 조회를 끄면 로컬 조회를 누를 때만) |
| zKillboard | 로컬 인텔의 캐릭터 ID(60명까지) | 랜서·점프 프레이터 확인을 누를 때만 |
| Fenris eveonline.com | 해적 반란 현황 요청 | 데스크톱 앱에서만, 열 때와 새로고침할 때. 웹판은 사이트를 만들 때 받은 값을 씀 |
| 공개 MQTT 중계 서버 | 접속자 수용 무작위 번호 하나를 30초마다. 3분마다 같은 번호에 화면 언어, Cat's Eye 버전, 웹/앱 구분을 붙여 한 번 더 | 페이지가 열려 있는 동안. 접속자 수를 눌러 끌 수 있음 |
| 공개 MQTT 중계 서버 | 내 그림(암호화) | 공유 방에 들어가 있을 때만 |
| 공개 MQTT 중계 서버 | 내 체인(암호화): 항성계, 연결, 시그니처, 내가 붙인 이름 · 접속 중인 캐릭터의 이름·ID·위치·함선 | 공유 방에서 방에 공유를 켰을 때만 |
| CCP 이미지 서버(images.evetech.net) | 함선 그림, 얼라·콥 마크 요청 | 디스캔 인텔이나 로컬 인텔 결과를 보여 줄 때 |
| GitHub(raw.githubusercontent.com), 안 되면 이 사이트 | 배너·공지 목록과 그림 요청 | 열 때와 15분마다 |
| 이 사이트(GitHub Pages) | 패치노트 파일 요청 | 패치노트 기록을 처음 열 때 |
| 이 사이트(GitHub Pages) | 시세 히트맵 파일 요청 | 시세 탭을 열 때 |
| 이 사이트(GitHub Pages) | 슬리퍼 사이트 파일 요청 | 웜홀 참고표에서 슬리퍼 사이트를 열 때 |
| ESI (Fenris) | 추적 창에 넣은 이름(ID를 찾으려고) | 추적을 누를 때만 |
| 본인의 디스코드 웹후크 | 알림 문구(제목, 항성계, 링크) | 본인 웹후크 주소를 넣은 뒤, 페이지나 앱이 열려 있는 동안만 |
| Web3Forms(api.web3forms.com)를 거쳐 evecatseye@gmail.com | 리포트 내용과 종류, 캐릭터 이름과 ID, Cat's Eye 버전, 화면 언어, 웹/앱 구분, 브라우저 | 버그 리포트에서 보내기를 누를 때만 |
| 어디에도 보내지 않음 | 전투 분석에서 연 게임로그, 디스캔 인텔에 붙여 넣은 내용, 내 자산의 하루 합계 기록, 거래·수수료 장부와 '내 기록 보관'의 백업 파일, 경로 창에서 연 Nexum 파일 | 이 기기 안에서만 읽고 보관함 |
| Fenris (login.eveonline.com, esi.evetech.net) | 로그인, 그리고 허락한 캐릭터 정보([로그인](https://catseye-eve.github.io/CatsEye/guide-ko.html#login) 참고) | 로그인한 뒤에만 |

</details>

설정, 즐겨찾기, 저장한 경로, 그림, 체인은 이 기기에만 남습니다. 웹판은 프로그램 파일과 마지막 데이터도 브라우저에
보관해서, 다시 열 때는 바뀐 파일만 받고 인터넷이 끊겨도 열립니다.

## 스트리머·유튜버용 배너

방송이나 영상에 Cat's Eye를 쓰신다면 로고, 트위치 패널, OBS 오버레이, 썸네일 배지, 엔드 카드를 마음껏 가져다 쓰세요. 따로 허락받지 않아도 됩니다.

[키트 받기 (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [파일 목록과 사용 조건](assets/brand/streamer-kit/README.md) · [소개 페이지](https://catseye-eve.github.io/CatsEye/about.html?lang=ko)

## 배너 광고·버그 제보

**배너 광고**: 지도와 시세 화면 아래에 1200×200 배너가 들어갑니다. 콥·얼라 모집, 이브 관련 사이트, 유튜브 채널, 방송 모두 받습니다. 이미지(PNG, JPG, WebP, GIF)와 연결할 링크나 게임 채널 이름을 evecatseye@gmail.com 으로 보내 주세요.

**버그·건의**: 지도 왼쪽 아래 공지 밑의 "버그 리포트 · 의견 보내기"로 보내 주세요(EVE 로그인 필요). 메일로 보내셔도 됩니다. 버전별 변경 내용은 [릴리스](../../releases)와 앱의 패치노트 기록에서 볼 수 있습니다.

## 데이터 출처

| 출처 | 쓰는 곳 |
|---|---|
| ESI(Fenris) | 소버린티, 팩션워페어, 지난 1시간, 시장 주문과 내역, 스타게이트, 캐릭 소속, 콥·얼라 이름과 티커 |
| Fenris eveonline.com | 해적 반란(변절·억제 단계, 승리 기준) |
| Fenris 정적 데이터 | 지도, 이름, NPC 정거장, 에이전트 |
| Fenris 이미지 서버 | 아이템 아이콘, 함선 그림, 얼라·콥 마크 |
| EVE Ref | 일별 킬메일 묶음 |
| zKillboard | 게캠, 퍽치기, 팩션워페어 교전, 킬 시간대, 로컬 인텔의 최근 킬 장소와 랜서·점프 프레이터 기록 |
| EVE-Scout | 터너·테라 연결과 시그(허가를 받아 사용) |
| Fuzzwork | 허브 시세 요약 |
| anoik.is | 웜홀 스태틱 |
| Wormhole Site Guide (Rykki Atruin, Karr, Grubu Niminenson의 Google 시트) | 슬리퍼 사이트: 웨이브, 트리거, 블루 룻, 가스·광석 가치 |
| Electus Matari의 포치벤 진입 안내 | C729 출구 후보 |
| EVE University 위키 | 포치벤 특성 |
| verite.space(StarFleetCommander 정리) | 핵심 얼라를 매일 맞추는 코얼리전 지도 |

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
