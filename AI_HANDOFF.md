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
- Describe the change in plain language in public commit subjects, pull request titles, and release titles. Do not prefix or label them with the name of a model, assistant, or development tool. Preserve accurate author metadata and required attribution.
- After each batch, record the date, commit references, changed files, purpose, tests, outstanding issues, and next steps. Use change-focused headings for new entries. Re-read before updating.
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

### GPT — Work review based on 9cb072a (4.0.2)
- Only the incremental killmail work shipped in 4d1f5f4 (4.0.1). Confirmed CI tests, Pages version + history, Windows/Linux/macOS builds, 11 release files and the existing automatic announce job. 4.0.2 arrived separately. No other review changes shipped. Assign a fresh version and localized patch notes only if approved.
- Recovered f3c6ae65 by matching its patch ID to the saved CCP patch. No other paused workspace or original killmail patch was accessible. The remaining work was reconstructed and kept in separate commits.
- 25e48e2 opens About once for new web visits to the root or index. It preserves desktop, existing settings, direct map URLs and shared/login links. Refreshed 21 animated WebPs and 26 guide screenshots using app views, deployed map data, public ESI markets and zKillboard stats. These show the 4.0.2 baseline. Seven localized READMEs, guides and About cover the recent update.
- 839b726 adds inclusive local dates within the wallet's existing 30 days, item drilldown and more rows. 55f427c adds Compact UI independent of Simple and a visible resize grip. Verify on physical touch devices before shipping.
- 16b70b7 regenerates tank.js from CCP SDE (2026-12-15). Compared Pyfa v2.71.0 eos/effects.py Effect6658 with SDE 33400. Online Marauders use resistance multipliers of 0.7, local repair amount ×1.6, duration ×0.8. Installed category 20 items do not drop. Explicit quantity lines remain cargo. Fleet estimates count completed ordinary local cycles under sufficient capacitor, synchronized volleys and no wrecking-shot adjustment when repairs run. No full Pyfa GUI equivalence, capacitor simulation, ancillary reloads or fit legality checks.
- bacbec6 and b0635f6 distinguish Navy within SDE meta group 4 via canonical Navy/Fleet Issue names and four frigate names. New exceptions may need updates. Verified Harbinger Navy Issue 33155 and Gila 17715, including the loss overlay.
- dba7def uses fixed-angle CCP 2D renders at 3D locations, retaining tracking, camera, effects, optional classic sheets and named fallback markers. https://developers.eveonline.com/docs/services/image-server/ . Verified HEAD and GET 200, opaque JPEG 256 px for Nighthawk 22470, Basilisk 11985, Nyx 23913, Naglfar 19722, Avatar 11567. The original 250-actor fixture made five type requests. No extraction from a game client. A live browser TLS failure was isolated with downloaded CCP responses.
- Verified 350 Node tests plus Chromium fresh entry, Settings → Compact UI, pointer selection and resizing, Market → wallet (fixture), Utility → fitting, battle report → replay (fixture), view toggles, tracking, mobile viewport, failure and reopen. Linux Electron smoke checks were run separately on the earlier replay and released killmail trees. Physical devices, a real SSO wallet, the full online desktop refresh and installed builds on Windows and macOS were not exercised in Work.
### GPT — Release notice automation, review only
- Isolated from earlier Work changes on 9cb072a. Observed the Pages copy serving patch-4.0.0 while raw notice/main served patch-4.0.2. The deployed web scripts requested raw first. Chromium used downloaded public HTML, JS, styles and notice responses after direct navigation failed.
- Pages now stages only the GitHub latest stable release and earlier history, then generates the patch notice from that history. app/promo.js shares the same generator, ignores external patch-* entries and revalidates history every 15 minutes. A failed build leaves the last deployment in place. A release published after the push build is picked up by the next scheduled build.
- See tools/RELEASE_NOTICES.md for seven-language checks and the separate 4.0.0 preview. No edits to the external repository, old release, version files, Discord or live site. Approval and a fresh version are needed to ship the app change.
- 343 Node tests passed. Browser checks covered the stale fallback, Korean and English, read state after reload, a failed refresh and the major preview. Native apps and an actual Pages run of this branch were not tested.

### 2026-12-16 · GPT · 4.0.3 integration on 9cb072a
- The owner requested one combined 4.0.3 release. This supersedes review-only scope above for ad76d3b (wallet, density, Navy, replay, fitting, welcome and guide assets), 62fdd5f (published notices, applied as 6b5a876) and 01c2142 (fight controls). External map import remains research only.
- app/map.js and tests/fight-alert.test.js keep the visible −/+ target attached across a throttled feed update and repaint. Mouse, touch emulation and headless Linux Electron passed Vlillirier 8 → folded → 9 → Aldranette with fixture kills.
- app/gank.js and tests/gank.test.js select one online Bastion on a Marauder by effect 6658, applying the module's own attributes. Confirmed published SDE IDs 33400, 93999, 94010, 94009 and 94008. Pasted all five into both Paladin and Golem fits. The EHP/s line assumes even damage. Earlier simulation limits still apply.
- Updated app/version.js, desktop-map package files, data/patches.json and data/banners.json together. 356 Node tests passed. Rechecked fresh visit, wallet and Compact UI plus report → replay with saved CCP images, tracking, offline, reopen, mobile viewport and Navy/Faction badges. No real wallet, physical mobile device or installed Windows/macOS test.
- Verify Pages history after the stable release is public, desktop downloads and the automated announcement. A push build may stage the prior published history until the next Pages refresh. Do not resend notifications.

### 2026-12-16 · GPT · 4.0.3 Pages notice refresh
- `39aff795` updated `.github/workflows/pages.yml`. Attempt 2 of Pages run `49707882149` built the 4.0.3 notice but deploy found two artifacts with the same name. Builds now use an artifact name containing the attempt number and pass the selected name to deploy as a build output, including for deploy-only retries.
- Validated the YAML artifact wiring. CI `49729939810` and Pages build/deploy `49729939855` passed. Live `data/patches.json` and `data/banners.json` both returned 4.0.3 with the correct public release link. No desktop republish, retag, or Discord resend. A later Pages retry was not exercised.

### 2026-12-16 · GPT · 4.0.3 audit follow-up, local review only
- Based on bf48dcf in review/audit-followup. No version, public history, tag, deployment or announcement changes. Keep the original 4.0.0 release intact.
- f58f3f8, 702efd7, ccda026 — map.html, app/map.js, map.css, i18n.js and tests/mobile-ux.test.js. Mobile header and sheet have separate persisted controls. Compact starts with both folded and keeps search available. Browser history records the open state before revealing details. Utility labels wrap and narrow fitting tables fit the column.
- f7bb455, 15ea61d — app/killfeed.js, desktop-map/main.js, killers-worker.js, killers.js and feed, archive and PvP tests. Flush rows and successful sequence ranges together before handing off the lease. Respect the six-second head wait and Retry-After. Validate UTC archives before rename. Rebuild derived summaries once from existing raw days and suppress repeated IDs. Existing refresh serialization and 90-day retention plus grace remain.
- 1c1d40c — tools/build_tank.py, data/tank.js, app/gank.js, app/i18n.js and tests/gank.test.js. Added group 63 and attribute 83, corrected volley boundary rounding and surfaced simulation limits. CCP SDE dated 2026-12-15 matched 220 fixed local repairs. Pyfa v2.71.0 Effect6658 source and five published Bastion variants were cross-checked on fixed fits. Individual mutation rolls, ancillary charge/reload behavior, capacitor exhaustion and fit legality remain outside the approximation.
- aeac5da — tools/preview-recap.js, RELEASE_NOTICES.md and notice tests. Offline preview from public GitHub stable releases and seven-language patch rows. Check meaning before adopting any candidate. No workflow publishes previews.
- ba93cf2 — seven guide sources, app/guide.js, assets/guide, READMEs, app/i18n.js, .github/workflows/build.yml and tests/guide-review.test.js. Updated feature instructions and EVE SSO requirements. Korean and English screenshots use a local DEMO character, synthetic balances and real UI navigation.
- Passed 368 Node tests and Python compilation. Local touch Chromium, 360×800 in seven languages and 412×915 in Korean. Compact map visible height 535→695 and 685→810 CSS pixels. Verified fresh About → Map → Help → Map, settings persistence, fitted ships, date and item filters, asset list, stale notice rejection, battle popup refresh, navy badges and official fixed-angle replay renders. Linux Electron source popup also passed.
- Before release, check hardware Android browser insets, real consent/API behavior with an authorized test account and packaged OS builds. Fixtures covered public data flow and failures without using a personal account. No live release action requested for this review.

### 2026-12-16 · GPT · 4.1.0 release
- Owner explicitly authorized the 4.1.0 full release. Promote the tested audit follow-up tree (local review head b5880d4) with synced app/desktop versions and a new first patch history entry in seven languages. Keep the previous releases and historical patch entries.
- Use the existing desktop and Pages workflows. Verify the public tag, all desktop downloads and the single automated Discord announcement. After publication, check the live 4.1.0 version, patch history and notice; if Pages built before publication, use the next fresh Pages run.
- Hardware Android, actual EVE SSO, and installed Windows/macOS testing remain outside the local checks. External map imports remain research only.

### 2026-12-16 · 4.1.1 · Replay team contrast
- From aa01baa, owner-authorized patch release. app/pvp3d.js and app/map.css add brighter outlined frames, upper-left cyan A circles and upper-right amber B squares, also in the legend. Dense fleets skip the blur. No changes to the asset overlay or the fixed-angle CCP render loader.
- tests/pvp3d.test.js covers both sides, boundary sizes, dimmed ships, fallback and dense markers. Local Chromium fixture through the combat report verified the same five types before and after, mobile, tracking, zoom, image failure and reopening. No physical phone or installed desktop test.
- Version files and seven-language patches.json updated together. Verify the stable release, automatic announcement and Pages after publication.

### 2026-12-16 · 4.1.1 release documentation and announcement follow-up
- Public 2e560f2 shipped all five verified downloads, desktop run 49822884819 and Pages 49822884704 attempt 2. The deployed replay and announcement were checked with fixture killmails. Discord posted once, but the old checked-in banner list lacked 4.1.0 and 4.1.1 so both messages used generic copy.
- Link the current replay example from all seven READMEs and expose release links in the About and Guide metadata. For future notifications use data/patches.json from the checkout. Test three exact versions and missing notes without posting. Leave existing GitHub releases, tags, and Discord messages untouched.

### 2026-12-17 — Highlight the selected constellation (4.1.2)
- System details → Highlight constellation. Default off, stored locally as wcmap:highlightConstellation. The map draws violet rings for visible members of the selected system's constellation before gates, routes and intel. No selection means no rings. This does not filter the map or change routing.
- Checked from system search on Chromium, 360×800 touch emulation and Linux Electron with sample fight intel. Vlillirier → Aldranette route, Jita selection, reload and toggle off passed. No physical phone or Windows/macOS runtime check. 372 Node tests passed. Previewed the exact English tag announcement locally.

### 2026-12-17 — Local Nexum snapshot route preview
- Review only on 6a8d5ec. No version bump or public release. Excludes replay formation.
- Map → Route → Import Nexum JSON. Read the v2 sidebar export locally. Load bundled WH reference data when opening the panel, before file selection. Only explicit selections enter the alternative shortest/safer calculations. A copied adjacency list and WCChain.tunnelsOf keep them out of saved/shared chains, route alerts, intel queries and destinations. Removing links, clearing or reloading discards them. Reimport starts unchecked. Cancel and invalid input preserve active choices.
- Checked GQuantrill/eve-nexum da3227b, web/public/help/index.html, web/src/components/ui/MapSidebar.tsx handleExport, server/src/routes/maps.ts, server/src/services/mapBackup.ts and its unit and integration tests. Reproduce with node -e "console.log(JSON.stringify(require('./tests/nexum-fixture')(Date.now())))" > sample.json and Jita → Amarr. Checked Chromium, 360×800 touch emulation, Linux Electron, local assets, synthetic data only. 377 tests passed.
- Deliberately conservative. UTF-8 .json up to 8 MiB, 500 nodes, 2000 edges. Requires matching SDE system ID and English name, known standard type, size, lifetime clocks and healthy statuses. Rejects reduced/critical or uncertain mass and half the minimum plausible mass already used. Four-hour snapshot cap and four-hour buffer before lifetime expiry are local safeguards. No live updates, no proof of actual passage or exact fitted ship mass. Ordinary known-space route endpoints only. No private exports tested.

### 2026-12-17 — Group map controls and import Nexum routes (4.1.3)
- Map tools are grouped by task. Route exposes wormhole size and avoidance controls; Wormholes and Live fights link to related tools. System details put bookmark editing and long-range kill statistics behind disclosures, and My assets links back to its map layer.
- Nexum v2 JSON imports are local, previewed and opt-in for separate route alternatives. Imported connections never enter the shared chain. Live sync, Wanderer, storms, incursions and replay formations are not part of this release.
- Check the same desktop and touch route scenarios with both changes applied, then verify the tag, five desktop downloads, live Pages history and one Discord announcement.

### 2026-12-17 — Side-by-side teams in combat replays (4.1.4)
- Combat report → 3D replay starts with team A on the left and B on the right. Formation is a diagram. Ship slots, selection and effects use the same layout. Report positions stay intact. Toggle the formation off, zoom, drag or double-click a ship for the spatial camera. The bottom margin keeps resume and loss controls clear.
- Checked coincident ships, five cached CCP renders, fallback, zoom and tracking, 65 ships at 360 px and 1440 px, and reopen with synthetic reports. Linux Electron menu and Nexum regression checks passed. 378 Node tests passed. English announcement preview checked for v4.1.4. Very large battles can still crowd badges or event labels. No physical phone test.

### 2026-12-17 · Game field reference (review only)
- Based on ab888f46; the Utility tab gains a searchable, category-filtered field reference. The existing wormhole reference stays separate. Six articles cover security, Crimewatch, Abyssal filaments and weather, scanning, travel and asset safety. Short summaries are original; each article links to its sources and shows a review date. Korean and English articles, with seven localized menus and explicit English fallback.
- Cross-checked the 1.0/0.9 T0 exception against CCP 23.02 and Exordium support; keep it when reviewing older wiki or patch summaries. Added isolated reference tests and desktop bundle wiring. No version bump, public deployment, release or announcement. Assign the release version from latest stable only when approved.

### 2026-12-17 · Field reference categories and expanded coverage (review only)
- Category navigation in the Utility rail on desktop; collapsible category list on small screens. Search spans all categories and clearing it returns to the selected category. The existing wormhole page and other tools stay independent.
- Original bilingual coverage expanded from six to 16 articles: safe logoff, Overview, jump clones and fatigue, standings and faction warfare, tether, market fees, courier contracts and PI. Specific CCP and community sources are linked in each article. Still based on 4.1.3 for review, not part of the 4.1.4 replay-only release.

### 2026-12-17 · Utility tree and EVE Wiki (review only)
- Review base ab888f46 plus the 16-article draft. app/util.js, app/whref.js, app/fieldref.js, app/i18n.js and app/map.css: one desktop rail / touch disclosure; eight wiki categories with 24 bilingual entries including six situational FAQ answers, plus four original interactive wormhole tables. The seven menus have localized labels and identify English article fallback. Community questions guided topic selection; each answer links to its mechanics references.
- 383 Node tests passed, including field-reference and UI navigation tests. Plain desktop bundle prepared. Chromium checked desktop and 360/412px touch layouts across seven locales with local assets; B274, static-to-type, class persistence, search, FAQ links and tools. Integrate the matching combined intel input before shipping: this navigation routes legacy intel to dscan. Not a release or version change.

### 2026-12-17 · Utility tree and one-paste intel (integrated review)
- Review based on public 4.1.4 (3845da8); no release or version changes. The Utility rail groups combat/intel and industry tools separately from the EVE Wiki. The wiki includes 24 Korean/English articles, a FAQ section and four existing live wormhole tables. Legacy map/chain entry points still resolve to the matching page.
- D-scan and Local share one editor, with old share hashes preserved. D-scan stays on device. Local inference combines the real client format and reproducibly fitted weights, and only a recognized deliberate paste can start the optional automatic ESI lookup. An unrecognized or ambiguous list does not start a lookup. Out-of-order responses and repastes are tested with mocked data.
- The 98-paste independent synthetic check produced 25/25 automatic D-scans, 16/24 automatic Local lookups with 8 deferring, and no automatic lookups on 49 unrelated or mixed examples. These are fixture results, not live accuracy. See the training notes for reproduction and limitations.

### 2026-12-17 · Classify Utility articles by task (review only)
- Industry houses PI profit, market fees, courier contracts and PI tax/routing. Faction warfare belongs with combat/intel, not the PvE chapter. The wiki rail now groups wormholes, safety, travel/clones, exploration/scanning, PvE/missions, stations/structures and FAQs. Each of 24 articles has one rail location; integrated search includes combat and industry and prints their real locations. Dock/undock remains one FAQ reachable from tethering.
- Keep old wormhole and Intel routes and data unchanged. Tests cover unique placement of all 24 topics and four live wormhole tables in seven locales, search outside the wiki and restoring the current FAQ after clearing a search. No version change or deployment.

### 2026-12-17 — Review of combat formation, weapons and report exports
- Local review/tactics on 3845da8. No release or version change. app/pvp3d.js uses the report bracket class and the damage-leading reported weapon to arrange teams about a diagram axis. Original positions remain available. Beams, tracers, finned missiles and a generic banked drone mesh illustrate salvos. At 70 concurrent effects drones simplify to points.
- Rebuild type metadata with python tools/build_replay_weapons.py and python tools/build_item_grades.py, each taking a CCP JSONL SDE zip (checked with 3844434). Gun estimates use optimal plus half falloff, missiles use base speed × lifetime or a launcher-family median. Drones use a 30 km layout convention. Killmails lack real tracks, complete fits and salvo timing. Log-only classification uses names. Unknown weapons can lack an effect.
- app/pvpreport.js, map.js, util.js, map.css, i18n.js and tools/build_map.py keep official Image Server icons visible and use localized grades. Navy N is an app label. No IEC graphics bundled. PNG shares class rows, grouping by type and status, full brightness with corner loss marks and up to 48 groups per side. Explicit Tech I only, no grade guessed from missing SDE metadata.
- node --test tests/*.test.js passed 380/380 including corrected laser fixture (3057, not 2929). Local Chromium report link → copy image with test clipboard and 3D replay, controls, 360px and 1440px with 65 coincident ships, tracking, offline/reopen, prepared desktop file with stub bridge. Synthetic data and cached CCP images. No native OS clipboard, physical phone, packaged Electron or live deployment check. Review before publishing.

### 2026-12-17 — Utilities, combined intel input and combat reports (4.2.0)
- Integrated the utility review de328c8 and combat review 3f91dd5 once on 3845da8. The Utility rail groups tools and searchable reference topics by task. D-scan and Local share one editor with on-device classification and an ESI notice. Preserved legacy entry points. Updated the desktop file list and build triggers. The seven-language release notes lead with Utilities. Replay captions identify estimated firing times and ranges.
- 397 Node tests passed. Reproduced classifier weights. Tested the touch menu and combined paste panel at 360px and 1366px with mock ESI, including ambiguous input, duplicate handling and shared links. Tested all seven menu locales, chain links, desktop Electron D-scan, industry, wiki, menu and replay, and Nexum in web, touch and Electron. Tested report image copy with a mock clipboard, 65-actor formations and render retry. Updated tests/intel_browser.py to open the mobile menu. Physical phones and Windows/macOS GUI not tested locally.
- Checked exact-tag English announcement preview and notice generation for both 4.1.4 and 4.2.0. Verify public assets, workflow announcement and Pages after publication.

### 2026-12-17 — Utilities navigation and searchable FAQ (local review)
- Base d031470, branch review/utility-transport. In app/util.js, app/map.css and app/i18n.js the calculator now lives under Industry → Hauling. Its gank ID, mounted form and calculations are unchanged. Four working wormhole tables have a localized button that opens and focuses their list.
- app/fieldref.js uses one FAQ for all 24 short articles, including courier contracts. The one search outside the menu matches English and Korean questions and answers, tools and wormhole codes. Original bodies, sources and dates match the base. app/map.js handles former topic anchors and the calculator anchor. The FW answer opens occupancy and respects hidden FW settings.
- tests/field-reference.test.js and tests/utility_navigation.py cover the new UI. All 397 Node tests passed. Local Chromium passed 10 navigation cases across seven languages (360/412 touch emulation, 1366 keyboard, including a hidden FW case), plus Map and Chain shortcuts. Local Linux Electron passed combined paste, PI, FAQ, calculator, B274, list focus and FW map selection.
- No public release or version change. External data was blocked or simulated. Physical phones and Windows/macOS installers were not tested. Review before release.

### 2026-12-17 — Utility menu and searchable FAQ (4.2.1)
- Integrated only the utility review 727ed99 on d031470. Synchronized app/version.js and the desktop package files. Added seven localized entries for this version in data/patches.json. No release workflow changes.
- Release candidate passed 397 Node tests, 10 localized navigation cases, intel paste checks at 360 and 1366px, Map and Chain shortcuts, and the local Linux Electron navigation check. Previewed the exact-tag English announcement and both published-version notice scenarios without sending a message.
- Verify the public release, signed checksums and automated announcement. If Pages still sees 4.2.0 during packaging, allow the next scheduled build to refresh notices.

### 2026-12-17 — Nexum imports on the chain and a 4.x load review (branch fix/nexum-import-audit, not released)
- 08a641a app/nexum.js, app/chain.js, app/map.js (Route preview), app/i18n.js, tests/nexum.test.js. A real Nexum export leaves lifetimeExpiresAt, massStatus and timeStatus null until someone notes them, so 4.1.3 refused every link as unknown and the Route import showed nothing usable (the community "import works but nothing shows" report; not Linux-specific). Blank fields now read as Nexum reads them (lifetime from the type, no remark); K162/untyped and gate links get their own reasons. The Chain tab's Import now accepts a Nexum map backup (WCNexum.toChain): EVE systems, home, aliases, open wormhole links with EOL/mass, signatures; one link per pair, typed holes win; the skipped count is shown. This changes the 4.1.3 rule that Nexum links never enter the chain: owner to confirm. An imported chain is shared in a room like any chain import.
- 8596833 app/promo.js, app/map.js: the 15-minute notice/patch check, the 5-minute wormhole-age redraw and the 15-second map-age label wait while the tab is hidden and catch up when shown.
- Measured in headless Chrome 160 on a local server: map.html loads 47 files, about 4.9 MB uncompressed (the 31 synchronous scripts are 3.64 MB, about 1.12 MB gzip), one 102 ms long task, 21 MB heap. Network refreshes (ESI, EVE-Scout, zKill feed) already pause in hidden tabs; the online counter keeps a 30-second beat while hidden by design. Proposals only, not done: load i18n per language (712 KB holds all seven), defer or lazy-load pvpreport/pvp3d/mktview/chain/data/map_live.js until their view opens.
- Tests: node --test 'tests/*.test.js' 399 passed; merged with fix/zk-limit c1362f7 without conflicts, 406 passed. Browser-checked the Chain import and Route preview with a realistic Nexum file in headless Chrome. Not checked: a real .deb build, a file exported from a live Nexum account, EVE login, phones.

### 2026-12-17 — Fewer zKillboard requests and Nexum imports on the chain (4.2.3)
- Owner approved 4.2.3 for both changes. Based on 4.2.2 (efcb67b): the three fix/nexum-import-audit commits (08a641a, 8596833, 69d7074, see the entry above) plus the fix/zk-limit change (c1362f7, cherry-picked).
- zKill change, app/killfeed.js, app/map.js, tests/zk-limit.test.js: live-feed rows now keep the killmail hash, dropped value and location. A fight report for a live battle, or a logged fight inside a window the feed covered without gaps, reads killmails straight from ESI with those hashes and makes no zKillboard request. Older fights still use zKillboard. Route "usual kills" stats run on a background queue at 4 s spacing and wait while a report is reading; one error still pauses both queues. A blocked queue shows the minutes left instead of the generic "could not read killmails".
- tools/bump_version.py patch, new first entry in data/patches.json (seven languages), notice patch-4.2.3 in data/banners.json and the notice repository.
- 406 Node tests and version/Discord tests passed; check-release run after commit. Not checked: live zKillboard/ESI calls, a real browser session, phones, installed desktop builds. Rows stored before 4.2.3 have no hash, so for about the first hour after updating, live battles still go to zKillboard.

### 2026-12-17 — Patch notice follows each release (on main without a version bump; first real run at the next release)
- Cause: since 4.0.3 the web and desktop apps build the patch notice from the site's data/patches.json, which pages.yml cuts at GitHub's latest release, and ignore patch-* entries in the notice repository. The push build of a version commit runs before build.yml has created the release, so it still announced the previous version. A release made with GITHUB_TOKEN starts no other workflow, so the notice waited for a timed build (3 hours, often skipped). Editing the notice repository did not help current apps.
- .github/workflows/build.yml: new job site-notice after windows, only when a release was created. It dispatches pages.yml on main and polls the live data/patches.json until published equals the new version (90 tries a minute apart), failing with an error otherwise. Needs actions: write; no new secret.
- tests/release-site.test.js checks the job and that a dispatched Pages build stamps the published version. CONTRIBUTING.md and tools/RELEASE_NOTICES.md describe the new step; no patch-* entries in the notice repository.
- No app change and no version bump (release tooling only). The poll script was run with a fake curl (moves after two tries, and never moves). Not checked: a real dispatch and Pages run; that happens on the next release.

### 2026-12-17 — Guides, READMEs, About and screenshots brought up to 4.2.3 (on main, no version bump)
- Owner asked to refresh the guide, GitHub front page and pictures for 4.2.3. Documentation and pictures only: no app code, no version bump (check-release excludes app/guide*.js and app/about.js).
- app/guide-*.js (7 languages): D-scan and local now point to the one D-scan & local intel box with auto-check; Route and Chain explain Nexum imports; fight analysis adds the A ↔ B formation and Copy image; System adds Highlight constellation; Start lists the Utility menu and the one-card phone map; gank calculator renamed. Section ids unchanged (feature pages and anchors keep working). New pictures intel, chain, replay.
- README*.md (7): 4.2.3 news instead of 4.1.1, Nexum and Utility in the feature list, privacy table for local auto-check and Nexum route files. about.html/app/about.js: four more feature tiles (chain, intel, fight report, assets); related release link v4.2.3 in about.html and guide.html.
- Pictures taken in headless Chrome from a local server with the repo's own data (map_live.js about 6 days old). ESI, zKillboard, EVE-Scout and the live site were not reachable, so: the kill feed was stubbed as quiet (no camps shown), CCP images were blank, the house Discord banner was forced, the Nexum chain and the 3D replay use synthetic data (no real pilots). Refreshed assets/guide screen, route, system, modes, jump, agents, phone, compact (ko/en) and assets/demo*.webp and demo-jump*.webp (7 languages, 4 frames, 2 s). Not refreshed (need live market/zKillboard data or a login): market, heat, book, haul, kills, assetlist, assetmap, draw and demo-market*.webp.
- Tests: node --test 'tests/*.test.js' 408 passed. Not checked: the deployed Pages build.

### 2026-12-18 — Claude — Battlefield formation for the 3D replay (branch feat/battlefield-formation)
- Owner feedback: the A ↔ B formation view stood ships in even rows; asked for packed units facing each other like a field battle.
- `app/pvp3d.js`: new `formation()` and `fieldPos()` (exported, tested in Node). Each side's ships form units of up to 14 by bracket class: short-range line in front, long range behind, ships never seen firing (logistics, links) behind those, capitals and haulers/pods at the rear, frigates and destroyers on the wings. A stays left, B right. Units close in from just before their first shot; wrecks stay where they died, grey, and sink a little; late ships warp in from behind their side. Phones get wider, shallower units.
- The formation view now has its own camera (low, slow drift, leans in on a kill), a ground grid with the centre line, a footprint and a banner (class · ships still flying) per unit. Renders are drawn with a screen blend so their black squares drop away; small A/B pips replace the lettered badges below 56 px. The spatial view is unchanged.
- Kept: grey wrecks, costlier hulls slightly bigger, fire from damage and weapons, quiet stretches sped up, CCP renders. Removed the estimated-range axis of the old diagram.
- 411 Node tests pass (old row-layout test replaced by four battlefield tests). Headless Chromium with a made-up 76-ship fight at 1440×900 and 390×844, playing and paused, no page errors; CCP's image server was out of reach, so stand-in hull pictures. Not merged, no version bump: owner decides on main and release.
- Follow-up (owner: real EVE hulls, not stand-ins): the battlefield now loads the site's sprite sheets (CCP hull models converted by ships.yml, eve-ship-hologram; up to 12 types, most common first) and turns each hull to face the other side; types without a sheet draw CCP's Image Server render with its black square screened out. The stand-in silhouettes were only in the local preview because images.evetech.net and catseye-eve.github.io were out of reach; the sheet path was checked with a stand-in sheet served in place of the site's. A WebGL model view is not attempted: the same hosting rule as the sheets would apply (CCP art, on the site only, never in the repository).
- `app/map.js` setView() now calls barSoon(): on the web at 1280 px, logged in, Market > My assets > Asset map left settings, help and language off screen until a resize (the bar neither resized nor mutated). Reproduced in headless Chromium (page 1363 px wide before, 1280 after).

### 2026-12-18 — Claude — 4.3.0: the battlefield draws CCP's hull meshes in WebGL
- Owner approved 4.3.0 for this work ("진짜 3D엔진을 붙이고 … 4.3.0으로 배포", 2026-12-18 KST, this version only). Contains the battlefield formation and the top bar fix above.
- `app/pvp3d.js`: a small WebGL 2 layer of its own (no library, nothing extra to download) draws each hull type once per frame with instancing, between a ground canvas (sky, grid, unit footprints) and the existing 2D canvas (shots, explosions, banners, A/B marks, engine glows). `unpackHull` reads eve-ship-hologram's hull files (gzip via DecompressionStream; layout as in its MIT viewer). Hulls load lazily when a replay opens, most common types first, 24 (10 on small screens); a type without a hull stays a CCP render, and without WebGL 2 or DecompressionStream the battlefield is the 2D one. `camProject`/`camMatrix` share one camera (checked equal to 1e-3 px). Wrecks grey, costlier hulls slightly bigger, side colour on the rim and the engines.
- `.github/workflows/ships.yml`: also keeps `ships.json` and `hulls/` of the converted build (no paint) as cache `hull3d-<client>-07ce35c`, converting only when the hull cache is missing. `pages.yml` copies them to `_site/ships/3d/`. CCP's art: never committed (a test checks no `.hull` is tracked).
- `r3.ccp` note updated in seven languages. Tests: 415 pass (hull format against eve-ship-hologram's own decoder on a made-up stand-in hull, camera match, workflows). Headless Chromium (SwiftShader WebGL 2) with stand-in hulls served in place of the site's: hulls drawn, aligned with the 2D layer, no page errors, at 1440×900 and 390×844; no stand-in served: 2D fallback. Real CCP hulls not seen locally (site and image server unreachable here).
- After release: confirm the Ship sprites run saved `hull3d-…`, the next Pages run logs "hull meshes: N files", and `ships/3d/ships.json` is live; then open a replay to see real hulls.


### 2026-12-18 — Claude — 4.3.1: lighter while the map stays open (branch perf/lighter)
- Owner asked for a sweep of inefficient zKillboard/ESI calls, stutter and background load ("프로그램은 가벼운 게 좋으니까"). Based on 4.3.0 (4735fab). Not merged, not released: owner decides.
- Measured the web build in Electron 45 (Xvfb, software rendering) with every https host stubbed: R2Z2 one kill every 2 s plus an hour of backlog, ESI/EVE-Scout/GitHub answers, MQTT relays refused. 20 min visible without input, then 5 min hidden. Main-thread busy time and JS time from CDP Performance metrics, CPU profiles per phase, localStorage writes counted by wrapping Storage.setItem.
- Before: busy time climbed with the kept kill history from 5 % to 9.7 % of a core (average 7.4 %, JS 3.0 %); wcmap:kf (about 0.9 MB with an hour of kills) was rewritten 523 times, 292 MB in 20 min. Hidden: about 0. Network use was already within the feed and cache rules (R2Z2 2400 files = the hour backfill plus new kills, ESI every 5 min by its cache headers).
- `app/killfeed.js`: the shared store is written at most every 30 s (SAVE_MS) instead of 2 s, and at once when the tab is hidden, stopped or closed (pagehide, release, onVisible). Other tabs see new kills up to 30 s later through storage events; a tab that takes the lease reads the store the old leader flushed on release.
- `app/map.js`: feed updates are gathered (gcFeedSoon, at most every 2 s; they came once per killmail, twice a second while the hour filled in). campOf memoizes each system's gate summaries per feed update for up to 15 s (it measured every kill against its gate for each map redraw, the layer count and the cards). A hidden tab with alerts only runs alertCheck/meNearCheck/warUpdate and draws once when shown (gcShown). Name lookups: ids asked for within 400 ms go in one /universe/names call; only a 404 splits a call (before, any failure split a 1000-id call down to single ids, so one ESI outage could send about 2000 requests and hit the error limit); ids a good answer leaves out wait an hour instead of re-asking every 300 ms; wcmap:names (4000 names) is written at most every 5 s and on pagehide. repNames uses the same helper.
- After, same run: average busy 2.1 % (end of run 2.7 % instead of 9.7 %), JS 0.9 %; wcmap:kf written 41 times, 24 MB in 20 min. With fight alerts on (feed keeps reading while hidden), 2 min visible then 3.5 min hidden: hidden busy 1.1 % → 0.4 %, wcmap:kf writes 138 → 12. Requests unchanged apart from /universe/names 57 → 53. Startup unchanged (48 files, 4.9 MB, 1.7 MB gzip; two long tasks at load).
- tools/bump_version.py patch → 4.3.1, first entry in data/patches.json (seven languages). tests/esi-names.test.js (3). node --test 'tests/*.test.js' passes.
- Not done, proposals: load i18n per language (app/i18n.js is the largest startup file, 268 KB gzip, all seven languages); load data/gates.js (172 KB gzip, loaded at start for the gate-camp layer) and mktview/chain/pvp* only when their view opens. Not checked: a real browser with GPU, live ESI/zKillboard, phones, the packaged desktop app, several tabs at once.

### 2026-12-18 — Remaining guide pictures from past and made-up data (on main, no version bump)
- Owner asked to redo the pictures the 4.2.3 refresh left out, using past data or made-up data. Pictures only: no app code, no version bump.
- Market, heat, haul, book (ko/en) and assets/demo-market*.webp (7 languages, 4 frames, 2 s): daily market data from data/heat.json (Dec 2). Mobile Depot hub prices and order book reuse the numbers from the 4.0.2 pictures; other items use heat.json prices. Not live.
- Kills (ko/en): Jita's zKillboard stats box with names and counts copied from the old picture and a made-up hour/day grid.
- Draw (ko/en): an arrow and a circle drawn around Jita with the agents card open.
- Assetlist and assetmap (ko/en): a made-up character DEMO (no real account). A fake SSO token and fake ESI answers for assets, wallet, transactions, one order and skills (Accounting and Broker Relations 5); total 2.86B over Jita, Amarr, Dodixie and Rens. Pages were served from the public address so the browser login counts as available.
- Found while shooting, not fixed (app code): on the web at 1280 px with a character logged in, Market > My assets > Asset map switches to the map without refitting the top bar (fitBar runs only on bar changes and resize), so Settings, Help and the language menu sit off screen until the window is resized. Calling barSoon() when the view changes should fix it.
- demo-market*.webp and demo-jump*.webp are not linked from any page or README.
