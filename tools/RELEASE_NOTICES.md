# Published release notices

The public GitHub Releases latest endpoint supplies only the stable tag and its URL. The corresponding row in data/patches.json supplies all copy. Do not maintain patch-* entries in the operations repository. Its other notices, banners, pictures and report settings stay independent.

## Pages and runtime

Pages pulls operations data and runs tools/release-notice.js on the staging copy after the pull, even when it falls back to committed banners. It checks the release URL, publication timestamp and stable tag. A missing or invalid release stops that build and leaves the previously deployed site intact. History is ordered newest first. The staged copy begins at the published row, omitting pending entries, and carries a published marker. The site banner copy includes one generated entry for older clients.

Web and desktop use the same app/promo.js generator. The operations feed is still fetched first among banner sources. Its patch-* IDs are ignored even on fallback. The published history is fetched independently on the existing 15-minute refresh and shared with the patch log. On failure, the last verified in-memory release remains. A cold client with no verified history can still show normal notices. Closing the panel keeps the existing patch-VERSION ID in wcmap:noticeClosed. An update becomes visible after the first successful Pages build following publication and the client's next refresh. If the push build beats the release, the scheduled build runs every three hours.

## Major releases

For X.0.0 choose three to five distinct user-facing changes from (X−1).y.z, excluding (X−1).0.0 and anything already described in the current release. Add a recap array of version strings to the major patch record. Each title becomes one bullet under a separate localized heading in the announcement. Review for semantic overlap in each language. Do not add this field to ordinary patches. The generator rejects duplicate or missing sources, duplicate titles, invalid cycles and blank translations. Supply title and text in ko, en, ru, ja, de, es and fr. The patch record itself and GitHub release body remain unchanged by the renderer.

For the 4.0.0 review preview only, use ["3.15.6","3.13.0","3.12.0","3.11.0"]. The Korean section reads as follows.

### 지난 주요 업데이트 이후

- 로그 없이 보는 큰 전투 리포트
- 이제 앱에서 바로 업데이트됩니다
- 유틸리티에 PI 수익 계산과 퍽치기 위험도 추가
- 지도가 내 위치를 따라가고, 집으로 가는 길을 바로 찾기

## Local validation

Run these commands at the repository root. The outputs stay in a temporary directory.

    stage=$(mktemp -d)
    cp data/patches.json data/banners.json "$stage/"
    curl -fsSL https://api.github.com/repos/CatsEye-EVE/CatsEye/releases/latest -o "$stage/latest.json"
    node tools/release-notice.js "$stage" "$stage/latest.json"
    node --test tests/release-notice.test.js tests/version.test.js

To preview 4.0.0 without publishing, use the major preview fixture in tests/release-notice.test.js. For browser testing serve the staged history at the application's site data URL. Return an older patch notice from the raw operations URL. Check the map notice title, language switch, fold and reload, then fail the history request during a refresh. No notification or release API writes are required.
