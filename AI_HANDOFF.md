# AI collaboration and handoff

Owner: Enso Mighty.

## Responsibilities
- Claude: application features, UI/UX, fixes and performance.
- GPT: SEO, public content, branding, community and growth.
- Owner: priorities and release decisions.

## Workflow
- Read this file and CONTRIBUTING.md before editing. Refresh main; local users should pull --rebase with a clean working tree.
- Owner permits coordinated direct commits to main by GPT and Claude. Use branches for risky or overlapping changes; external contributors follow CONTRIBUTING.md.
- Check current files and recent commits before writing. Never force-push or overwrite concurrent changes. Coordinate shared files, especially pages.yml.
- Run applicable tests; report unrun tests explicitly. Do not edit data/coalitions.json manually or bump desktop versions for web-only SEO.
- Prefix commits with [GPT][SEO], [Claude][Feature], or an accurate agent/scope label.
- After each batch, record date, agent, commit references, changed files, purpose, tests, outstanding issues and next steps here. Re-read before updating.
- Never include credentials, tokens or private analytics in this public document.
- Ship every app patch with its own release and deployment. Use one patch step for small fixes and one minor step for medium changes. Ask the owner before a major overhaul release and wait for explicit approval for that version. See CONTRIBUTING.md for the release checks and approval record.
- For every version bump, prepend the matching entry to `data/patches.json` in the same commit. Include the version (no v prefix), ISO date, GitHub release tag URL, and titles and text in ko/en/ru/ja/de/es/fr. Keep the previous entries. The current `data/banners.json` notice and Discord announcement do not populate the web history.
- Run `node --test tests/version.test.js` before pushing. Both Pages and the Windows release job check the history and run `node tools/check-release.js` against the latest stable tag. If a missing entry stops the job, correct the history on main and dispatch the desktop workflow on the corrected commit. A history-only push rebuilds Pages.

## Handoff log

### 2026-12-15 — GPT — coordination setup
- Establish shared workflow; no application or deployment changes.
- Existing pages.yml generates metadata, canonical URLs, JSON-LD, sitemap and seven static language guides. Preserve these mechanisms.
- Next: inspect guide/about content and build useful static feature landing pages with internal links and sitemap integration.
- Google and Bing webmaster registration already completed per owner. Preserve verification. Indexing and deployment tests outstanding.

- Coordination commits: `27d07ed91be48d30e3886027940951f46184a545` (AI_HANDOFF.md), `d9b467d49609bff5c8b2764c2bf3b34803968f91` (CONTRIBUTING.md). Documentation-only changes; application tests not run.

### 2026-12-15 — GPT — Route planner SEO pilot
- `9089ce72c383262ad9d6f50c3210b3d62f53170e`: static English route planner page at tools/route-planner/index.html, based on app/guide-en.js.
- `2db78bf2d80e7431d6601d443fc9c7b13a4936aa`: Pages build copy, trigger and sitemap entry.
- `3dcf6220ba7f44d8716c2b11d8f32098db129f16`: visible English link from about.html.
- Checked edit anchors and successful API commits; full CI, browser rendering, deployment and indexing not yet verified. No desktop version change or app logic change.
- Next: verify Pages deployment, then expand to capital jumps and gate camps; localize after pilot validation.

### 2026-12-15 — GPT — Expand SEO pilot
- Added English static pages: capital-jump-planner (`342170a`), gate-camp-checker (`d01f323`), thera-turnur (`3451a14`), market-hauling (`5ed1064`). Content grounded in app/guide-en.js.
- Pages workflow publishes all five feature pages and sitemap entries (`a593a8b`); About links to all five (`9d62436`).
- Re-fetched all five pages and checked canonical, single H1, workflow trigger, sitemap entry and About link. All passed. Full CI, browser and live deployment not verified. No desktop/app logic or version changes.
- Next: confirm live deployment and indexing; improve cross-links and localize only after validating pilot. Existing search verification untouched.

### 2026-12-15 — GPT — Discord community banners
- Replaced seven house ad slots with localized 1200×200 WebP banners. Preserved external banners and notices. Notice commit: `ab25192ff876a5b0931c30529f9f284e600186fc`.
- Verified shared banner placement in map, market, utilities and wormhole chain in source; no application logic or version changes. Live browser/desktop rendering not verified.

### 2026-12-15 — GPT — Restore banner inquiry slots
- Restored all seven original Your Banner Here entries alongside Discord banners; external ad and notices preserved. Notice main `4d7b249`, CatsEye main `8a7a4ec`. Existing image files verified before restoring. Banner rotation uses existing 8 s timer; live rendering not independently tested.

### 2026-12-15 — GPT — Multilingual feature SEO
- `962efb0`, `cfd45e3`: added tools/feature_pages.js, generating 12 topic pages and one directory in each of seven languages (91 pages). Existing five English URLs and editorial content retained, with cross-links and reciprocal hreflang. Localized summaries plus curated existing guide instructions, not new app features.
- `e1b56dc`: added tests/feature-pages.test.js for counts, language/canonical links, guide anchors, images and navigation.
- `2857227`, `aff13a5`: integrated generator and sitemap into Pages workflow; added visible links on About.
- Generator exercised with current seven guide sources and in-memory filesystem: 91 distinct pages, single H1, canonical and eight alternate tags per page before final shortcut-copy adjustment. Full Node test, browser rendering, deployed sitemap and indexing are pending. No app logic or desktop version changes.

### 2026-12-15 — GPT — Match SEO pages to existing site visual identity
- `9e68b7e`: all 91 generated feature pages now use the existing Cat's Eye mark, IBM Plex/Saira fonts, guide/about palette, square panels and navigation. New visitors default to the site's Light palette; existing wcmap:theme preferences (Graphite, Classic, Light, faction accent and text size) are read without modifying storage. This only affects feature pages; no app code or version changed.
- `4bdf399`: extended feature-page tests to require common branding and the single same-origin theme script; tested default, saved and invalid preferences.
- In-memory generation against all seven actual guide sources: 91 pages, zero structural/branding/SEO metadata failures; all four theme cases passed. Live visual inspection and latest CI/Pages deployment pending. Original English pilot pages use the same template style at build time.

### 2026-12-15 — GPT — Local game names and full feature page footers
- `4772099`: Korean headings and titles now use 이브 온라인, with official EVE Online name in descriptions and branding. Japanese and Russian local aliases in descriptions and branding; German, Spanish, French and Russian titles use natural local word order while retaining the official trademark.
- All 91 feature pages, including the five original English pilots, receive localized About, guide, GitHub, Discord, download, developer and email links plus full localized trademark and independent fan-tool notices based on the existing site footer.
- `e340c4c`: regression tests extended for local names and footer destinations. In-memory generation using actual seven guide sources: 91 pages, zero failures for headings, canonical, hreflang and footer checks. Current CI and live deployment not yet verified. No URL or desktop version changes.
- Owner confirmed six priority Google URL indexing requests completed; actual indexing is not confirmed.

### 2026-12-15 — GPT — Discord release delivery and live checks
- `609e248` updated `.github/workflows/build.yml` and `.github/workflows/catseye-release.yml`, added `tools/discord-release.js` and `tests/discord-release.test.js`. The desktop job now calls the notifier only when it creates a release. GitHub's built-in token does not trigger a separate published event. Manual publication still uses the release event.
- The message links the exact tag and uses its English patch notice from `data/banners.json` when available. Keep the notice ID in sync with the version. No role pings. Linux and macOS attach their files separately after Windows publishes.
- Local checks passed with 309 Node tests, Python tools compilation, version consistency, actionlint on both workflows, web preparation and a Linux Electron smoke test. Mocked publishing sent one announcement for a new tag, one for a manual release, none for an existing tag or a failed creation.
- Live Pages checks passed for the 100 sitemap URLs including 91 localized feature pages and directories, the official invite and 15 banner files. Search indexing remains unverified.
- No version bump or live Discord test. On the next release, check the Discord job and verify one message in the intended channel before retrying any failed delivery. This workflow is independent of user-configured game alerts and the moderation bot.

### 2026-12-15 — GPT — Restore patch history and check releases
- `f92d09d` restored 3.13.0 through 3.15.9 in `data/patches.json` from all 12 tagged notices, using UTC publication dates and removing repeated version prefixes. Preserved the 32 earlier entries.
- `534bb0f` updated `tests/version.test.js` and `.github/workflows/build.yml`. The test checks the latest version, tag link and titles, localized bodies, UI validity and descending order. No version bump.
- Local checks passed for 44 entries in seven languages, seven version/Discord tests and five invalid fixtures. The release workflow passed the new preflight step.
- CI passed (unit and Linux/Windows smoke tests). Pages run 49516346574 deployed successfully. After refreshing, the live Korean patch history showed 44 entries, with all 12 restored versions before 3.12.0. Opened 3.15.9 and checked its body and release link.
- Next release: confirm the new entry and notice together. Older releases before 3.3.0 do not all have individual history entries and were left as published.

### 2026-12-15 — GPT — Online session counter
- `893c46d` changed app/draw.js, app/map.js, app/i18n.js, app/admin.js and added tests/online.test.js. Both relays are read, each heartbeat goes to one live relay, and repeated IDs count once. Tabs use BroadcastChannel to share an in-memory ID when supported. The chip waits for 35 seconds of signals and marks partial or sampled counts with ≈. Admin reports show relay status and distinct IDs across the 200-second usage window.
- 317 tests passed with Linux and Windows smoke checks on the branch and main. Pages run 49520363921 deployed successfully. Live Korean UI showed the waiting state, then matching counts at desktop and mobile widths in two tabs. Verified 44 patch entries through 3.15.9 in the deployment source.
- Physical phone network changes were not tested. Suspension and relay failover were simulated. Sessions on separate devices and older clients can still count separately. No version bump. Include this change in the next desktop release and verify mobile resume on a real device.

### 2026-12-15 — GPT — 4.0.0 release verification and GitHub patch notes
- Release commit `25233e2` rebuilt the tactical 3D battle replay with ten ship classes, a follow camera and a classic-image option; flight paths are estimates. It also reduced duplicate map/market requests, handled upstream rate limits and late logout responses, and updated seven locales. The tagged `data/patches.json` records the release details.
- Verified live Pages serves 4.0.0 and its Korean patch entry; Pages run `49526896090` and tests run `49526896032` succeeded. Desktop run `49526896075` passed packaged smoke checks for Windows, Linux and macOS; its Discord sub-job logged a successful v4.0.0 announcement. Do not repost it.
- `tools/release-notes.js` renders Korean and English highlights for the exact release version from `data/patches.json`, ahead of the existing installation and checksums. `build.yml` can prepend the same highlights once to an existing release made with the old install-only template, without re-tagging, replacing assets or triggering the Discord publication job. Manually written release notes are left alone.
- Local checks: all 327 Node tests passed; release workflow YAML and changed Bash blocks parsed. The release metadata update must still be verified against the existing public v4.0.0 release after the workflow runs. No version bump. Visual review of the new replay with a real battle report and physical-mobile resume were not part of this release-notes pass.

### 2026-12-15 — GPT — Per-patch release policy
- `ccdfd9c` added `tools/check-release.js` to the Pages and desktop build workflows, tightened `tools/bump_version.py` and added `tests/release-policy.test.js`. Unversioned app changes, skipped versions and major bumps without the version-specific approval record stop deployment. Ask the owner before recording approval.
- Updated AGENTS.md, CONTRIBUTING.md and this workflow for future releases. No app changes since v4.0.0. Keep that tag and its history entry unchanged.
- Local checks passed for all 330 Node tests, Python compilation, both workflow YAML files, the tag comparison and nine bump scenarios on temporary copies. Desktop packaging and live checks are left to the workflows. On the next app patch verify the new version on Pages and all release assets.

### 2026-12-15 — GPT — Incremental desktop killmail refresh (4.0.1)
- Based on `66ddad9`, release branch `perf/incremental-killmail`. The implementation and seven-language history are in the same 4.0.1 commit as this entry.
- `desktop-map/killers.js` checkpoints successful UTC archives and caches each day's distinct pilots and unfiltered co-attack, CRAB and Lancer data. A new or corrected day only requires parsing that day's killmails. Missing publications are retried. A bad archive is quarantined for the next refresh. The window still merges compact daily summaries when it changes, and the first run rebuilds them.
- Added eight cases in `tests/killers-cache.test.js`. 338 Node tests passed. An isolated Linux Electron profile with fixture archives and a stub for external live-data enrichment exercised the startup refresh and Refresh button through IPC and the worker. After one day was corrected, distinct pilot counts changed from 7/90 to 6/89.
- Version files in app and desktop-map and data/patches.json synchronized. Verify Pages and release assets after publication. A live full-network desktop refresh and physical Windows/macOS were not tested locally.

### 2026-12-15 — GPT — Dismiss live fight popups (4.0.2)
- Based on `cec54d5` after `4d1f5f4` (v4.0.1). This 4.0.2 commit includes the changes below.
- `app/map.js` adds a × target to each live fight header. Dismissal follows the fight across updates by killmail ID. Rings, system details and later fights in the same system remain available. Reloading the app resets dismissals.
- Added two regression cases in `tests/fight-alert.test.js`. Updated `app/version.js`, both desktop-map package files, `data/patches.json` and the localized patch notice in `data/banners.json`.
- All 340 Node tests and version consistency checks passed. Headless Chromium with fixture killmails verified dismissal, refresh, a separate fight and selecting Aldranette behind the Vlillirier popup with mouse and emulated touch. Physical devices and packaged apps were not tested locally.
- After publication, verify Pages, patch history and desktop release assets.
