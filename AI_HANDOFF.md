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

### 2026-12-18 — Claude — 4.3.2: incursions, side panel lists folded, wormhole routing set in Route (branch ui/wh-panel-tidy)
- Owner asked: the Turnur, Thera and Pochven lists in the right panel's wormhole card should start folded; drop the Route / Chain / Wormholes buttons there; whether routes use Thera, Turnur and chain belongs in the Route card, not the wormhole card. Based on main d4bc98b (4.3.1). Not merged, not released: owner decides.
- `map.html`: wormhole card loses `#whLinks` (whPlan, whChain, the wormhole reference button) and `.wh-opts` (whRoute checkbox, whSize select). Route card: the checkbox now reads "Use Thera, Turnur and chain wormholes in routes" (`route.whUse`; `whRoute` text when the chain tab is not available) on its own line, then "My ship size" with the select and Avoid ↓.
- `app/map.js`: `renderWh`/`renderPoch` wrap each list in `details.wh-fold` (closed at first); `whOpen` keeps what the viewer opened while the app runs, so redraws (live refresh, size change) do not fold it again. Only `#routeWh`/`#routeSize` set `state.whRoute`/`state.whSize`; storage keys and share links unchanged, so saved choices carry over. The route switch no longer hides with the wormhole card in Layout (it is a route setting now).
- Owner then asked the same for Sovereignty fights and Faction warfare. `foldHtml(key, head, body)` makes every fold: sovereignty campaigns one fold per event type (with count); faction warfare occupancy sections (fights, VP moves, contested systems, warzone totals, militia corps) and insurgency sections (each campaign, pirate fights, pirate militia) each fold. The occupancy/insurgency switch and the map link stay outside. Card names and contents unchanged (owner is still deciding what that card should hold).
- Incursions (owner: "인커전 좋다"; none anywhere in the app before, though the freshness note `fr.hourHow` already named them). `app/live.js` asks ESI `/incursions` with the other ESI parts (same cache rules, stops with the hidden tab like every light refresh, skipped when both the sovereignty fights card and the new layer are hidden) and keeps `inc: {at, list: [[staging, [infested], state, influence, boss, faction, constellation]]}` (`incOf`); `tools/build_map.py` writes the same into the site snapshot (failure leaves it out). `app/map.js`: `incs` sorted established → mobilizing → withdrawing; a folded "Incursions" section at the end of the sovereignty fights card (staging link, constellation/region, state, boss, influence %, faction, infested system links, a "show on the map" link); layer `inc` (off by default, colour `inc` in the three themes): solid ring on staging, dashed rings on infested systems. tests/incursions.test.js (3).
- `app/i18n.js`: `route.whUse` (7 languages), `nx.enable` points to the switch above. Guides (7): route step 4 rewritten for the new place. `app/map.css`: fold arrow, route-size label, dropped `.wh-opts`/`#whLinks`.
- tools/bump_version.py patch → 4.3.2, first entry in data/patches.json (seven languages). tests/wh-panel.test.js (4). `node --test 'tests/*.test.js'` passes. Headless Chrome (puppeteer) at 1440×900 and 390×844 with a refreshed copy of the bundled EVE-Scout list: lists folded, an opened Thera list stays open after changing ship size, saved whRoute false and whSize 2 survive a reload; an opened FW totals section stays open after switching its period; insurgency view folded; made-up incursions (three, one per state) listed, the map link turns the layer on and a staging link selects the system. Live ESI `/incursions` not reached here (host blocked).

### 2026-12-18 — Claude — 4.3.3: Conflicts window, Agents layer without the card, station bookmarks (branch ui/conflicts)
- Owner asked (2026-12-18): merge Sovereignty fights and Faction warfare into one "분쟁 지역" (Conflicts) window with four tabs (occupancy / insurgencies / incursions / sovereignty fights); "지금 교전 중" → "실시간 교전"; fold the agent list ("지타 기준 점프 수"); let the Agents filter work without opening the Agents tab. Based on main 68a9a66 (4.3.2). Not merged, not released: owner decides.
- `map.html`: `#campCard` removed; `#fwCard` (key `fw`) titled `card.fw` = Conflicts in seven languages (`nav.fw` too). `app/map.js`: `state.cfTab` in `CF_TABS` (occ, ins, inc, sov), saved as `cfTab`; occupancy/insurgencies still follow `state.fwView` and the map's FW mode (`setFwView` sets the tab), incursions and sov fights are independent (`incPanel`, `sovPanel`; `renderCamp` now just calls `renderFw`). With the FW mode hidden in Layout the card keeps only incursions and sov fights (it no longer disappears). Layers camp/inc open the card on their tab (`LAYER_TAB`). Migration: a saved tool `camp` opens `fw` on the sov tab (`toolWasCamp`), `open.camp` carries to `open.fw`; `card:camp` drops out of Layout (`UI_CARDS`), incursion requests now follow `card:fw`.
- Agents: `#agLayer` always shown, default off. Turning it on runs the saved (or default) search through `afEnsure` (loads data/sysinfo.js once) and draws without opening the card (`agents` removed from `LAYER_CARD`). On start, the layer stays on only for people who have a saved search (`agentFind`), and then draws after 2.5 s. The result list folds (`foldHtml('af-list', …)`), the "from here" link stays outside.
- Guides (7): the FW step names the Conflicts window and its four tabs. tests/conflicts.test.js (4); incursions/wh-panel tests follow the new card. 429 tests pass, check-release ok. Headless Chrome 1440×900 and 390×844: four tabs, old `tool: camp` opens the sov tab, the Agents layer draws 260 L4 security marks from a fresh load without the card.
- Bookmarks review for the owner (no code): systems only, 10 colours + 60-character memo, set from the right-click menu or the system card, listed in the Bookmarks card, a "Bookmarks" map mode, one on/off alert for camps/ganks/FW fights in all bookmarks (+ Discord). Stored with the avoid list in localStorage (web), on the PC (desktop), synced only when run inside Claude (host db). No groups, export/import, per-bookmark alert, distance or live status in the list, or station bookmarks.
- Owner: no export/import; asked whether the desktop app keeps bookmarks over updates, and for station bookmarks. Storage: the page loads with `win.loadFile` from the app's own `web/` folder, Chromium keeps one localStorage area for every file: URL, and Electron stores it under userData (named by productName `CatsEye`, never set by hand), so a portable exe run from a new temp folder, an AppImage swapped in place or a reinstall elsewhere all read the same data. Checked with Electron 39: written from /tmp/…/a-4.3.2/web/map.html, read back from /tmp/…/b-4.3.3-other/web/map.html under the same app name. Lost only if the app name changes or the user deletes %APPDATA%/CatsEye (or ~/.config/CatsEye, ~/Library/Application Support/CatsEye). tests/conflicts.test.js pins productName and loadFile.
- Station bookmarks: same `bm` record (localStorage, host db sync), key = station id, `y` = system id (`bmStations`); `bmList` skips them, so alerts and the Bookmarks map mode stay per system, and older versions ignore but keep them. ☆ in front of each NPC station in the system card's Facilities (`data-st-bm`); the Bookmarks list puts stations under their system (a plain header row when the system itself is not bookmarked), dot cycles colour, inline note (60 characters), the name sets the route destination (`setEnd('goal')`, route card). Names come from data/sysinfo.js, loaded when the list has stations. Structures (citadels) are not offered: the system card lists NPC stations only. Guides (7) and the 4.3.3 patch entry say so. 431 tests pass.

### 2026-12-18 — Claude — 4.3.4: system window folds, admin notice tab, gate camp page copy (branch ui/434)
- Owner asked (2026-12-18): Facilities and kill times in the system window start folded; the sitemap still shows "Couldn't fetch" in Search Console; tune the gate camp page for "eve gate check" / "gatecamp check" queries (86 impressions, 0 clicks); review the app's gate camp feature (report only); the admin window's notice tab still shows 4.2.3 while 4.3.3 is live. Based on main 6a79628 (4.3.3). Not merged, not released.
- `app/map.js`: `secShut(key)` = shut unless `infoFold[key] === false` (opened by the viewer, saved in `wcmap:infoFold`), used by `secHead`/`secBox`/`toggleSec`; keys `fac` and `z`. `renderZ` returns with the header only while `z` is shut, so no zKillboard stats call until it is opened. Older saved `true` (folded) values still read as folded.
- Admin notices: the app drops `patch-*` rows from CatsEye-EVE/notice banners.json (`WCPromo.mergeNotices`) and builds the version notice from the site's data/patches.json (`releaseNotice`), but `app/admin.js` listed the raw notice-repo rows, so the hand-added `patch-4.2.3` (9c5f583) looked current. Now `WCPromo.current()` returns the release notice the app built, map.js passes it as `release` to `WCAdmin.init`, the notice tab shows it read-only on top (`relHtml`, no buttons), and `patch-*` rows are greyed with a note that the app does not show them (`oldPatch`). Notice-repo data was not changed: deleting `patch-4.2.3` is the owner's call (Delete button in the tab).
- Sitemap: repo side checked. pages.yml writes `_site/sitemap.xml` (100 absolute https://catseye-eve.github.io/CatsEye/… URLs, valid XML, validated by tools/check_site.py in the same step); the root repo robots.txt has `Sitemap: https://catseye-eve.github.io/CatsEye/sitemap.xml`. The live site cannot be fetched from Claude's sandbox. Nothing to change; the owner re-tests the live URL in Search Console and resubmits.
- `tools/gate-camp-checker/index.html` (English pilot page): title "EVE Online Gate Camp Check – Gatecamp Checker", new description and H1, first paragraph states the actual rules (red = 2+ gate kills this hour with the latest inside 30 min, or a kill under 15 min with 4+ pilots; route lists every marked system). `tools/feature_pages.js` English lead mentions "gate camp check". Other six languages unchanged.
- Gate camp review for the owner (no code): candidates were routing around red camps in one tap, alerts for camps anywhere on the active route, showing what kind of camp (attacker ships, corp/alliance; gate rows keep only character ids today), and per-gate history for known hotspots.
- tools/bump_version.py patch → 4.3.4, first entry in data/patches.json (seven languages). tests/system-panel-fold.test.js (2), tests/admin-notices.test.js (4).

### 2026-12-18 — Claude — 4.4.0: replay ship names, alliance logos, a formation you can turn, spread ships, black space (branch claude/confident-feynman-mbmkt5)
- Owner asked (2026-12-18, with two replay screenshots): ships piled on one spot make the fight unreadable; formation labels should name ships, not classes ("배틀쉽 · 3척"); keep the classic ship images (기존 함선 이미지) and let the A/B formation turn with the mouse. Then: alliance or corporation marks instead of the A/B letters, and black space with tasteful shading instead of the blue look, like the videos the user XRP posts on the EVE DC Inside gallery. Based on main 619348d (4.3.4). Not merged, not released: owner decides.
- XRP's videos: not found in this repository, its history or this log (data/banners.json only links gallery post 392686, a banner). The restyle follows the owner's description; screenshots or links were asked for.
- `app/pvp3d.js` formation: inside each side, rank and class band, a ship type with 3 or more ships gets its own pack and rarer types share one; packs split into units of at most 14 (`typesOf`, `u.types`). Banners list up to three types per unit with the CCP render, the ship name and the count against ships of that type seen so far (`Ferox ×3`, `Ferox 1/3`; types not yet seen are left out); the hover lists every type. Banners that would cover another move above it or are left off.
- Turning: drag turns (yaw, pitch 0.08–1.5), the wheel zooms (0.25–3×), double-click on empty ground or the new `↺ Reset view` button (`r3.view`, 7 languages) goes back; the formation stays on. Classic images (`hulls`) now keep the formation and draw the 2D sheets there.
- Logos: `scene()` keeps alliance (or corporation) ids per character from the killmails; map.js passes each side's top group. Logos load from the image server (`…/logo?size=64`, side groups first, then the commonest, at most 60, 4 at a time, aborted on close) and replace the A/B letter in the title, the score and on ship badges (circle for A, square for B, side-coloured ring). Without a logo the letter stays.
- Spatial view: `spreadOut` (pure, exported) gathers ships whose pictures cover each other, lays them out as a grid (A left, B right, the locked/followed ship kept in place) and joins groups that would then land on each other, up to 5 passes. Pictures shrink to the grid cell, ease in over 180 ms and are tied by a thin line to the real spot; shots, tethers and hover follow the picture, distances stay real. Card size is capped by fight size (256 px up to 6 ships, 96 px above 48).
- Look: black background with a warm and a cool glow, dust and a vignette drawn once to a half-size canvas; warmer, dimmer stars that turn with the formation camera; neutral grey grid and accents in place of teal; panels and buttons near-black (`app/map.css`). Side colours unchanged.
- Kill card, ISK total and resume button now move with the caption height every frame (`overFoot`); on phones the card sits above the total. Before, a caption that wrapped to two lines put the card over it (seen at 390×844, also in 4.3.4).
- Guides (7): the replay step describes names, logos, turning, reset and the spread spatial view (it said zoom or drag left the formation). `r3.inspect` starts with drag/wheel in 7 languages.
- tools/bump_version.py minor → 4.4.0, first entry in data/patches.json (seven languages). tests/pvp3d.test.js: 5 new tests (type units, organisations from killmails, logo badge, spreadOut including two crowds, turning formation and no blue sky) and updated source checks. 442 Node tests, version and Discord tests pass; previewed the exact v4.4.0 English announcement.
- Headless Chromium (SwiftShader) with a made-up 70-ship fight (real type and alliance ids, CCP hulls, renders and logos from the live site and image server) at 1440×900 and 390×844: ship-name banners, logos in the title and score, turning and zoom keep the formation, reset button, classic images in the formation, spatial view without overlapping pictures near and far, no page errors. Compared with 4.3.4 in the same harness.
- Not checked: real killmails, a physical phone (touch turning), the packaged desktop app. Large fights in the far spatial view can push a spread group past the screen edge; zooming out brings it back.
- Follow-up, same day, still 4.4.0 (not released yet): owner found the coloured floor tiles confusing ("걍 배에만 색상을 주자") and the sky-blue/yellow pair too AI-looking, asking for something like neon orange. Unit tiles are gone and the coloured glow under each hull is a neutral dark shadow; hulls are washed in their side colour (WebGL shader mixes 34 % into the hull, stronger rim; sprite sheets tinted 24 %). Side colours now live in `SIDE_RGB` (pvp3d.js, exported as `SIDE`) and `--r3-s0`/`--r3-s1` on `.r3` (map.css), checked equal by a test: A electric blue #4a7dff, B neon orange #ff6a1f. Orange against ice white and against lime were shot too; the owner chose to keep electric blue ("전기 파랑 유지", 2026-12-18). Changing the pair later means editing those two places. Resume button glow neutral. Patch notes updated in seven languages; 30 replay tests pass.
- Released 2026-12-18 at the owner's request ("main에 병합"): main fast-forwarded 619348d → 320f7fa. Desktop run 50287658933 (Windows, Linux, macOS, site-notice, Discord), web 50287658938 and tests 50287658847 all succeeded. Release "Cat's Eye 4.4.0" on tag v4.4.0 (320f7fa) is the latest, with exe, win zip, AppImage, deb, dmg and signed checksums. Live site serves app/version.js 4.4.0 and the 4.4.0 patch entry first. Discord logged "Discord announcement sent for v4.4.0" once; do not resend. The tests run of the same commit on the branch (50286061992) had failed its desktop smoke tests on ESI 502 answers (sovereignty/systems, fw/systems) at 11:30 UTC; ESI answered 200 again minutes later and the release run passed.

### 2026-12-18 — Claude — 4.4.1: lighter start (interface text per language, small release file, admin panel on demand) (branch claude/confident-feynman-mbmkt5)
- Owner asked (2026-12-18): review again for what is unnecessary. Make it lighter, optimised and free of bottlenecks without hurting performance ("가볍게, 최적화, 병목제거, 그러나 성능에는 문제가 없도록"). Based on main 86ea19d (4.4.0). Not merged, not released: owner decides.
- Live 4.4.0 site measured in headless Chromium with a fresh profile:
  - Start: load about 3.0 s; main thread busy 857 ms in the first 8 s (script 274 ms); long tasks of 80 ms and 172 ms; heap 18 MB.
  - Idle: 1.7–2.1 % of a core while visible, 81 ms in 30 s while hidden. CPU is not the bottleneck; the startup download is.
  - Startup scripts total 1193 KB gzip: app/i18n.js 263 KB (all seven languages), data/map.js 246, data/gates.js 173, data/map_live.js 150, data/patches.json 120 (read at start and every 15 minutes only for the version notice), app/map.js 97.
- `tools/split_i18n.js` (new; pages.yml Site step, before minifying):
  - Writes `_site/app/i18n-<lang>.js`, one language each. `langName` and `ch.cls.*` stay whole, since the language menu and the wormhole class search use every language.
  - Replaces map.html's `app/i18n.js` tag with a loader that picks the file the way the page picks its language: a valid saved `wcmap:lang`, else the browser's language, else English. The loader writes the file with `document.write` (same origin, so CSP `'self'` allows it).
  - An entry of unknown shape stops the build.
  - gzip per language is 38–47 KB, against 270 KB for all seven. `WC_HASH` now also tags `app/i18n-xx.js` and `app/admin.js`.
- `app/map.js` (`langLoaded`, `langReady`, `pickLang`, `startLang`):
  - The language menu loads the next file, then switches. The last pick wins, and a failed load puts the menu back.
  - `start()` uses a loaded language while the wanted one is missing, and switches once it arrives.
  - A saved value that is not one of ours now falls back to the browser language, as map.html's scripts always did; before, map.js alone fell back to English.
  - The desktop app and local copies keep `app/i18n.js` whole, so every language counts as loaded.
- Release notice:
  - `tools/release-notice.js` also writes `data/release.json`: the published row plus any recap rows, checked to give the same notice as the history.
  - `app/promo.js` (`refreshRelease`) reads that file at start and every 15 minutes. It falls back to patches.json when the file is missing (a site built before this) or does not answer.
  - The history loads when the patch log opens, and loads again if release.json names a newer version than the history read earlier.
- `app/admin.js`: no longer in map.html. map.js loads it on `#admin` (`adminLoad`). The desktop app still ships it (prepare-web.js).
- Measured on local copies of the Pages build: the Site step run on 86ea19d and on this tree, served with gzip, service worker blocked, 3 runs each.
  - Same-origin JS at start: 1182 → 945 KB (en) and 951 KB (ko). UI text: 261 → 37–43 KB.
  - Notice check: 120 KB of history → release.json (5 KB before gzip).
  - Local timings unchanged (about 0.5 s). At 1.6 Mbps and 150 ms: DOMContentLoaded 11.8 → 10.4 s, load 14.5 → 13.2 s. Heap 22–23 → 21–22 MB.
  - No page errors. Language switching works for ko→de→ja→en→ko and for a fast ru→fr (fr wins). Reload keeps fr and loads only i18n-fr.js.
  - `#admin` loads admin.js and opens the panel.
  - The notice is the same 4.4.0 HTML from release.json, and the log shows 63 rows once it loads patches.json.
  - Both builds pass tools/check_site.py.
- Left alone (proposals for the owner):
  - data/gates.js: needed at start for camp detection.
  - Snapshot and ESI overlap at start: small gain for the added complexity.
  - CSS minification: map.css is 55 KB; small gain, with a risk to `calc()` spacing.
  - fonts.css and its fonts: needed for symbols.
  - Lazy-loading mktview, chain, fieldref, draw and pi: all are initialised at start, so this is a larger refactor.
  - The R2Z2 hour backfill (about 2400 small files on a fresh start): by design, for camp detection.
- Release: tools/bump_version.py patch → 4.4.1, plus the first entry in data/patches.json (seven languages).
- Tests:
  - New tests/i18n-split.test.js (5): each file against the original, the merge against the whole table, the loader against map.js's choice, Pages wiring, the admin panel on demand.
  - tests/release-notice.test.js: +2 for release.json and promo wiring.
  - 450 Node tests, version and Discord tests pass. The exact v4.4.1 English announcement was previewed.
- Not checked: a live Pages deploy, real phones, the packaged desktop app. A desktop 4.4.1 that starts before Pages has deployed release.json reads patches.json once, through the fallback.
- Owner, same day: the five items left alone stay as they are ("이거는 너말대로 손안대는게 좋겠다"): data/gates.js, fonts, CSS minification, lazy-loading the other views, the R2Z2 hour backfill. Do not raise them again unless the owner asks.
- Follow-up, same day, still 4.4.1:
  - The owner sent a screenshot of the net worth card (481.72B, −13.27M shown as −0.00%, a bare area line from 12/13 to 12/19) and asked for something more intuitive ("날짜별 이거 좀 아쉽넹 차트가 낫지않으려나?").
  - `app/mktview.js` `asChart`: the plot now has a value axis with clean steps (`niceStep`, `iskTick`, e.g. 470/475/480/485B) and solid hairline gridlines. Dates sit under it (every day up to 8 points, else about five). Each day gets a dot (up to 16 points; past that only the last one).
  - Under the plot, a strip of change-per-day bars (`as.daily`): green up, red down, from the centre line, against the day recorded before.
  - `asChartBind`: a mouse gets a crosshair across both plots plus a tooltip with the day, the total and the change since the previous record; it sits beside the line, so it never covers the dot. A tap pins a day (`asF.pt`, as before), and keyboard focus on a day shows it too. Each day's `aria-label` carries the same text.
  - The caption shows the change over the days shown. `asDayTable` (`mkt.table`) lists every day, newest first.
  - `asPctChg` keeps the digits of a small move (−13.27M of 481.72B → −0.003%; under 0.001% → <0.001%), in the hero, the caption, the tooltip and the table.
  - Points are inset from the edges (`AS_IN`), so end dots and bars stay inside.
  - The owner then sent the Transactions page with 36 linked characters: 36 chips in seven rows. `asChips(chars, val, num)`: up to 8 characters stay chips. Past that, characters read in full fold into one `details.as-chars-fold` list in columns, largest first (`num`). Characters not read, or read in part, stay as chips above it, and the summary counts them (`as.nChars`, `as.nLook`). This covers My assets, Transactions and Contracts.
  - Folds marked `data-keep` remember being open over repaints (a capturing `toggle` listener on the market root, `keepOpen`).
  - New texts in seven languages: `as.daily`, `as.net`, `as.chgCol`, `as.nChars`, `as.nLook`. Guides (7): the asset step now names the tooltip, the change bars and the daily table. The 4.4.1 patch entry has a new title and three new lines in seven languages; the line saying screens were unchanged is gone.
  - Tests: new tests/assets-trend.test.js (5). tests/mobile-ux.test.js: two net-worth-chart tests rewritten for the pinned tooltip and mouse-only hover. 455 Node tests pass.
  - Headless Chromium, with app/sso.js and app/assets.js replaced by stubs (36 characters, one failed, one read in part, 7 and 30 days of history with gaps):
    - 1440×1100 and 390 px wide: axis, dots, bars, hover tooltip.
    - Touch phone: a tap pins the day.
    - The list stays open after switching 7/30 days. No page errors.
- Owner approved merging and releasing 4.4.1 with these fixes ("이거까지 수정해서 4.4.1로 병합 배포", 2026-12-18).
- Next, asked by the owner the same day: review the market tab, including market trends, for behaviour that does not match its intent and for design flaws, and propose directions that raise the app's functional reliability. Report first; nothing is to be changed before the owner decides.

### 2026-12-19 — Claude — 4.4.1 released; market review (report only, nothing changed) (branch claude/confident-feynman-mbmkt5)
- 4.4.1 shipped from main e38422a:
  - The release "Cat's Eye 4.4.1" is on tag v4.4.1 with 11 assets.
  - Tests, web and desktop builds passed. Windows, mac, linux and the Discord announcement succeeded.
  - The live site serves app/version.js 4.4.1 and app/i18n-ko.js.
  - data/patches.json and data/release.json announce 4.4.1 (`published`). The site-notice job passed.
- Market review asked by the owner (2026-12-18, from the market tab screenshots session). Reported in Korean; no code changed. The owner decides what goes into a later release.
- Findings, most serious first:
  1. `Mkt.summary` (app/mkt.js:313) counts its windows from the item's last trade day, not from today. ESI history has no rows for days without trades.
     - Effect: an item last traded 4 months ago still reports 30 trading days and its old volume.
     - It also gets confidence "high" (score 100).
     - `chg7` can compare against a day 59 days back.
     - Repro: a 30-day history that ends 91 days ago.
  2. A failed or rate-limited history request reads as a fact about the item:
     - On the board it shows "no trade history", confidence low (app/mktview.js:1969).
     - On the item page it shows a 30-day volume of 0 (mktview.js:2126, 2157).
     - Background history requests are never retried after the 429 cooldown.
  3. The board and the item page price the same item two ways:
     - The board uses Fuzzwork's raw minimum and maximum (about 30 minutes old). It skips the stock-near-best check (`sellVol: null`, mktview.js:1957).
     - The item page uses ESI with prices for 2% of daily volume.
     - Example: one cheap unit on top gives a board margin of −27.9% against −4.3% on the item page.
     - The item page's "stock near best" is measured from the raw top, not from the volume price.
  4. Wallet "실현 차익" (`wlStats`, mktview.js:1200) is min(bought, sold) × (average sell − average buy). Sales tax and broker fees are not taken off, and the screen does not say so.
  5. Net worth uses CCP's cluster average price (`/markets/prices/`), else the adjusted price (app/assets.js:160).
     - Thin items can be far off. Live example: High-grade Spur Gamma averages 161.8M, while the Jita best buy is 22M and there are no sell orders.
     - Liquid items match Jita closely: PLEX, injectors, minerals, Machariel.
  6. The hub rows' "7-day average" and "30-day volume" are the whole region's (ESI history is per region). For Jita that includes Perimeter structures; the screen does not say so.
  7. Smaller issues:
     - My orders checks the current character only, so an alt's order counts as an undercut.
     - Character orders are cached by ESI for 20 minutes, so a just-repriced order can still alert.
     - The heatmap tooltip and table show the daily average price next to a 24-hour change taken from Jita sell prices.
     - Intraday fills count cancels near the best price (documented).
     - The `haul` sell mode assumes one hub sells a whole region day's volume.
  8. Mine, from 4.4.1: `niceStep` is declared twice in app/mktview.js (843 and 2340). The later one wins for both charts, so behaviour is unchanged and tests pass. Remove one in the next patch.
- Checked and fine:
  - The fee rates match the in-game skill texts (Accounting 11% of 7.5%; Broker Relations 0.3% of 3%).
  - The live heat.json: newest day 2026-12-17 filled from ESI, `now` 0.1 h old with a 24.0 h reference, intraday 4.67 h, MER 2026-11.
  - The orders 20-page cap is not reachable for one type.
- Directions proposed, not started:
  - Count from today and show the last trade date. Cap confidence for stale items.
  - Separate "failed to load" from "no data" everywhere, with a retry after the cooldown.
  - One price model across board, item page and net worth, with labels.
  - Fees in the wallet results; the actual fees from the wallet journal if wanted.
  - Net worth in two modes: Jita buy (liquidation) and Jita sell. Flag items whose average is far from the hub.
  - Read ESI rate-limit headers in app/mkt.js as app/sso.js already does.
  - Fall back to ESI for visible rows when Fuzzwork is down.
  - A data-age line per card.
  - Fixture tests for stale or failed data.

### 2026-12-19 — Claude — 4.4.2: market fixes 1–4 from the review, Other listed in Allocation (branch claude/confident-feynman-mbmkt5, not merged yet)
- Owner's choice: fix items 1–4 of the review above, as a patch. Also from the owner (screenshot of My assets): unfold Other in the Allocation card so it matches the taller trend chart. Item 8 (`niceStep` twice) folded in.
- 1. Windows from today (app/mkt.js):
  - `histDay(now)` is the newest day ESI can hold (it updates at 11:05 UTC).
  - `summary(h, now)` counts 7/30-day windows back from that day, with one day's grace when ESI is late. It no longer counts from the item's last trade.
  - Adds `idle` (days since the last trade).
  - `chg7`/`chg30` are null unless the window has a trade and so does the window before it.
  - `confidence()` takes 20 off and adds `cf.stale` when `idle >= 7`.
  - Example: Heimatar type 20889 read +14,851,385% over 7 days before; now it reads –, low.
- 2. Failures (app/mktview.js):
  - The board and the item page keep the error (`d.herr`, `d.berr`, `histErr`).
  - They show `cf.err` "확인 실패" or a dim – with `mkt.fail` in the title, instead of "no trades".
  - `later()` retries up to 3 times, after `Mkt.cooldown(kind)` or 15 s × try, plus up to 8 s of random spread (one 429 used to fail every queued row at once).
  - A failure replaces data only when nothing loaded before it.
- 3. One price model:
  - New `Mkt.quote(book, summary)` gives the depth prices, the stock within 10% of them and the confidence.
  - The item page uses it.
  - The first 100 board rows read their ESI book in the background (`orders(..., {background:true})`, a queue key, promoted when the user opens the item) and switch to the same price.
  - Until then the board shows Fuzzwork's top order with a dotted underline (`.mquick`, `mkt.listTip`).
  - `sellVol: null` is gone.
- 4. Wallet:
  - app/assets.js also reads `/wallet/journal/` (same scope) and keeps `transaction_tax` and `brokers_fee` rows (`fees`, `feeOk`).
  - Realized = matched qty × (avg sell × (1 − rate) − avg buy). The rate is the period's tax paid over all sales, capped at the base 7.5%; the fee settings rate is used without a journal.
  - A Fees tile shows the tax and broker totals; it is hidden when filtered by type.
  - Correction to my review: `wl.realNote` already said fees were not included. The owner was told.
- Allocation:
  - The `rest` slice carries `parts`; `asRestHtml` lists them under the legend with hollow grey swatches, so there are still 8 hues at most.
  - A container query on `.as-top` (≥648 px) stretches the card to the trend card's height; the list scrolls inside.
  - Stacked layouts cap it at 240 px.
- Checked in Chromium on a local server with stubbed ESI/Fuzzwork:
  - Board 429 → "확인 실패", then loads on retry.
  - Stale Mexallon low with "마지막 거래 89일 전".
  - Pyerite depth price 10.10 with 1.0M near best (was 1 unit).
  - Wallet −30,233 fees, realized after 3.375% tax.
  - Allocation cards both 394 px at 1440; stacked at 900/390.
- Tests: tests/market-reliability.test.js (10); full suite 465/465.
- Not done (from the review's directions): net worth in Jita buy/sell modes, ESI rate-limit headers in mkt.js, an ESI fallback when Fuzzwork is down, a data-age line per card, alt orders in undercut checks.

### 2026-12-19 — Claude — 4.4.2 released; proposal for trust and reasons to come back (proposal only, nothing built) (branch claude/confident-feynman-mbmkt5)
- Owner approved "4.4.2 병합 및 배포". main was fast-forwarded to ee22d51.
  - Release v4.4.2: 11 assets, tag at ee22d51.
  - Jobs: windows, mac, linux, site-notice and discord all succeeded.
  - Pages serves 4.4.2, and patches.json heads with 4.4.2.
- Owner then asked: "오래 장수할수있게 신뢰도와 꾸준히 이용해야만 하는 이유를 만들어야해". I sent a proposal in Korean and asked which to build. Facts it rests on:
  - Wallet transactions and journal come from ESI, which keeps about 30 days. Cat's Eye does not keep them past that.
  - Net worth history (`asHist`) keeps 120 days in one browser's storage only. It is lost across devices, and the owner works from a PC, a laptop and a phone.
  - There is no backup or export of settings, history or watchlists.
  - Releases: about 40 between 12-12 (3.8.x) and 12-18 (4.4.1), with several per day on 12-18. Desktop downloads run 5–37 per version, and the unsigned app needs a manual download each time.
  - README.md (and its translations) still lead with 4.2.3.
- Proposed, in this order:
  1. A personal ledger that grows: transactions and fees past ESI's 30 days, net worth without the 120-day cap, monthly profit, and CSV plus a backup file to move between devices.
  2. "Since your last visit": net worth change, orders filled or undercut, contracts done, the character's kills and losses, and big watchlist moves.
  3. Trust:
     - Source and age on each card.
     - Net worth valued by Jita buy, Jita sell or CCP average, with items far from the hub flagged.
     - A daily live check against ESI, Fuzzwork and zKillboard.
     - A weekly release rhythm, with hotfixes only.
     - A current README header.
     - Code signing (costs money; the owner decides).

### 2026-12-19 — Claude — 4.5.0: trade ledger, backups, since-last-visit card, Jita valuation, daily live check, weekly releases (branch claude/confident-feynman-mbmkt5 → main)
- Owner: "1번부터 3번까지 전부 진행하되, 코드서명은 나중에하자 / 릴리스 이번에 완전하게 패치후 4.5.0 버전 내고 이제 릴리즈는 긴급이 아니면 1주일에 한번씩 낸다고 공지에 추가하자". This approves shipping 4.5.0 to main. Code signing is deferred.
- 1. Ledger (new app/ledger.js, `window.WCLedger`):
  - Storage: IndexedDB `catseye-ledger` / store `kv`. Keys `tx:<char>`, `fee:<char>`, `nw` and `meta` (names, row counts, covered spans). Without IndexedDB it keeps memory only (`kept()` false) and the panel warns.
  - `mergeWallet(w)` adds each wallet read (app/assets.js `wallet()`) to what is kept and returns every kept row.
    - A read covers [at − 29 d, at]; a full page of 2500 rows covers only back to its oldest row. The holes between covered spans are shown as a gap note (`rec.gap`).
    - Fees are covered only for characters whose journal came whole. assets.js now gives `fees: null` when a journal page was missed, and journal rows carry their `id`.
  - Net worth days: up to 3660 (`NW_KEEP`) in IndexedDB. The localStorage `asHist` (120 days) stays as a fallback and is adopted once (`adoptNw`).
  - Backup file `catseye-backup-YYYYMMDD.json` = {kind "Cat's Eye backup", v 1, ledger, nw, local}.
    - `check()` refuses a wrong file whole, before any change.
    - `restore()` merges rows by id and days by date. The lists (mktWatch, mktMine, routes, follows) are joined; the settings (`LOCAL.sets`) are taken only when this device has none.
  - CSV: trades for the chosen period and month totals, with a BOM, quoting and a formula guard.
  - Wallet (app/mktview.js):
    - Periods 7/30/90/365 days.
    - New By month tab (`wlMonths`). It counts fees only for months the journal covers, and realized profit per month.
    - The My records panel (`recHtml`, `#recBox`) sits under both Transactions and My assets.
  - Net worth trend: ranges 7/30/90/365/All. Past 120 days (`AS_TABS`), only the picked and the last day are tab stops.
- 2. Since your last visit (`seenList`/`seenBase`/`seenPut`/`seenLoad`/`seenHtml`):
  - Storage: localStorage `seen`, the last 8 visits. The base is the latest earlier visit that ended an hour or more ago.
  - Rows: net worth change (items + escrow + wallet per character), trades since, contracts (finished, newly offered to you, yours expired), kills and losses, and watchlist movers of 3% or more.
  - Kills and losses: `killmails/recent` needs `esi-killmails.read_killmails.v1`. Only new ids are read, at most 20 bodies (public ESI).
  - Watch prices come from Fuzzwork for Jita.
  - Not done: orders filled or undercut (needs order history per character).
- 3. Trust:
  - Valuation seg (`asF.val`, saved as `asVal`): CCP average / Jita buy / Jita sell.
    - `asJitaLoad` reads Fuzzwork Jita prices for every held type in the background. `asView` revalues a copy of the summary; types with no order on that side keep the average (`as.valKept`).
    - The history stays at the average, so the day change is hidden while revalued and the trend caption says "(at CCP average)".
  - Flags: `asFarOf` flags types worth at least 10M whose average is at least 2× Jita buy, or that have no Jita buy. They get an `.as-far` tag in the list and a line with a "See at Jita buy" button.
  - Sources: `asSrcLine` says assets ESI time · CCP average time (`priceAt`, new in gather) · Jita Fuzzwork time.
  - Daily live check: tools/live-check.js (ESI status/prices/history/orders, Fuzzwork, R2Z2, zKill API soft, EVE-Scout) and .github/workflows/live-check.yml (daily 12:41 UTC). It opens, comments on or closes one issue titled "Live data check failed". It passed locally (8/8).
  - Weekly releases: CONTRIBUTING.md "Release cadence" and a line in AGENTS.md. The 4.5.0 notes tell players in 7 languages.
  - README ×7 now lead with 4.5.0, and their privacy tables list the ledger and backup files as kept on the device.
- Checked in Chromium on a local server, with stubbed SSO, assets and wallet plus ESI and Fuzzwork:
  - My assets at 1440 and 390 px, Korean and English: the since card, the valuation seg (Jita buy 41.40B against an average of 406.52B, flags 16) and the source line.
  - Records: saving a backup, loading it back (0 new), and a bad file refused with nothing changed.
  - Wallet: the By month tab gives realized +12,113 after 17,888 tax. Both CSV buttons are present.
  - No page errors.
- Tests: new tests/ledger.test.js (8), tests/since-value.test.js (7) and tests/live-check.test.js (3). tests/assets-trend.test.js was updated for the tab-stop limit. Full suite 483/483.
- Not done:
  - A data-age line on the market board and item page cards.
  - Orders filled or undercut in the since card.
  - Code signing (deferred by the owner).
  - The site notice repository (separate repo) was not changed: the patch notes carry the weekly-release notice.
- Shipped: main was fast-forwarded to a4b39cc.
  - Release v4.5.0: 11 assets, tag at a4b39cc. Jobs windows, mac, linux, site-notice and discord all succeeded; the tests and web workflows succeeded too.
  - Pages serves version 4.5.0, patches.json heads with 4.5.0, and app/ledger.js is served.
  - The live data check workflow was run once by hand (run 50427881108). All 8 sources were ok on the GitHub runner, zKill API included, and no issue was opened.

### 2026-12-19 — Claude — After 4.5.0: two fixes held for the next weekly release (branch claude/confident-feynman-mbmkt5, not on main)
- Under the new weekly cadence these wait on the branch. Bump to 4.5.1 (or 4.6.0 if more lands) with a 7-language entry at the next weekly release, or sooner only if the owner calls one urgent.
- d3985f7 My assets › By location: places now fold while a search, system or Asset Safety filter is on.
  - Owner's screenshot: searched "cat", and the headers would not close.
  - Cause: `open = filt || asOpen[p.key]` forced every match open.
  - Fix: `asShut` remembers places closed by hand under the current filter (`asFilt()`); a new search opens every match again.
  - Checked in Chromium: a real mouse click toggles it.
- PI profit form. Owner: "캐릭터만 선택하면 스킬은 자동적용된다는 걸 직관적으로".
  - The character select comes first and larger (`.pi-who`/`.pi-char`). Beside it, one line reads "✓ 스킬 자동 적용됨" with the five levels.
  - The five level selects fold into `<details id="piSkd">` ("스킬 레벨 직접 바꾸기"). They are open with no character (`pi.skPick` hint) or when ESI fails; a hand toggle is kept across redraws.
  - Changing a level after it loaded shows "✎ 바꾼 스킬로 계산 중" and a "캐릭터 스킬로 되돌리기" link (`skillGot`, `data-pireset`).
  - `pi.skillsOk` was removed; six `pi.sk*` keys were added in 7 languages.
  - Checked in Chromium at 1100 and 390 px, Korean and English: auto, changed, reset, manual, loading and a second character all behave. No page errors.
- Tests: tests/since-value.test.js +1, tests/pi.test.js +1; full suite 485/485.
- Owner chose "Wait for weekly" for these two fixes. Ship them with the next weekly release, not as an urgent patch.

### 2026-12-19 — Claude — Data-age line on the market board and item page (branch, held for the weekly release)
- Owner: "마켓 보드에서 데이터 기준 시각 표시해줘". Held on the branch with the two earlier fixes, per "Wait for weekly".
- app/mkt.js:
  - `stationPrices()` results carry a non-enumerable `at` (when Fuzzwork answered; the oldest chunk).
  - ESI `orders()` rows carry a non-enumerable `at`: ESI's Last-Modified (a CORS-safelisted header), else the arrival time. The rows array is now a copy.
  - `hubBook()` returns `{st, all, at}`.
- app/mktview.js: `#mAt` under the title of a board (`atSlot('board')`) and an item page (`atSlot('item')`).
  - Example: "데이터 기준 · 가격 hh:mm(Fuzzwork, 약 30분 주기 집계) · 주문서 hh:mm–hh:mm(ESI) · 일별 기록 12월 18일까지(ESI, 매일 [local 11:05 UTC] 갱신)".
  - `paintAt` works it out from what is loaded (`fzAt[hub]`, each row's `d.bk.at` and `d.sum.last`, or `item.books`/`item.hists`), so a board redrawn from memory still shows the right age. It is coalesced with `atSoon()` (150 ms).
  - Four new `mkt.at*` keys in 7 languages; `.msub.mat` style.
- Checked in Chromium: board at 1440 and item page at 390, Korean. No page errors.
- Tests: new tests/data-age.test.js (4); full suite 489/489.

### 2026-12-19 — Claude — 4.5.1 "4.5.0 follow-up" shipped outside the weekly cadence, by the owner's choice (branch → main)
- The owner first asked to add the held changes to 4.5.0 itself. I refused: already-installed 4.5.0 apps would never be offered them, there would be two different 4.5.0 builds, the published tag would have to move, and check-release blocks it.
- The owner then chose "4.5.1 as a 4.5.0 follow-up, now": "응 1. 진행". It is an owner exception to the weekly cadence, not an urgent fix.
- Contents: d3985f7 (places fold during a search), ecb4fd4 (PI character first, skills on one line) and 1bb70ca (data-age line on market boards and item pages). The titles say "4.5.0 마무리 보완" in 7 languages.
- READMEs still lead with 4.5.0 (the feature release). Their 4.5.0 text stays accurate, so they were not changed.

### 2026-12-19 — Claude — 4.6.0: in-app updates through signed web packs (branch claude/happy-lamport-hcmauj → main)
- Owner asked whether the desktop app could keep one executable and update its contents like firmware, since players found downloading a new exe for every update inconvenient ("실행파일은 하나인데 안에 내용은 업데이트되는 일종의 펌웨어 형식"). After a plain summary (possible, no signing work for the owner, players download once more and then update inside the app), the owner approved: "4.6.0 작업 시작". Merge and release wait for the owner; the weekly cadence applies.
- Why it fits: of the 21 releases from v4.0.0 to v4.5.1, only 4.0.1 (killers.js) and 4.1.0 (main.js, killers) changed desktop-map code, and Electron stayed 45.7.0. The other 19 changed only web/, yet shipped as a 105 MB exe (219 MB dmg). web/ as a pack is 7.5 MB (469 files).
- desktop-map/pack.js (new):
  - Format: `CatsEye-<v>-web.pack` (the web/ files joined end to end, gzipped) plus `CatsEye-<v>-web.json`, a one-line manifest (kind, version, shell api, pack size and SHA256, each file's path, size and SHA256), plus `.json.sig`.
  - The manifest is signed with the existing UPDATE_SIGNING_KEY / PUBKEY (tools/sign-sums.js signs it like the SHA256 lists). It is one line of JSON, so it can never read as a SHA256 list, and a SHA256 list never parses as a manifest.
  - Strict manifest parsing: safe relative paths only (no `..`, dot files, backslashes, case duplicates, file-as-folder), at most 4000 files and 256 MB, and map.html, app/version.js and app/live.js must be present.
  - Installed under `<userData>/pack/<version>/` (web/ + pack.json + pack.sig), written to a `.tmp-` folder and renamed.
  - At every start the signature and every file's SHA256 are checked again (about 19 ms for the real pack). The newest pack that is newer than the built-in web/, made for this shell's api and not marked bad is used.
  - `state.json` counts starts until the page reports ready. Two starts without ready mark the pack bad. Cleanup 15 s after start keeps the active pack and the newest one; `.tmp-`/`.dl-` leftovers go only after an hour, so a running download is left alone.
- desktop-map/shell.json (new) `{api, sum}` and desktop-map/scripts/shell-sum.js:
  - The shell = main.js, preload.js, updater.js, pack.js, killers.js, killers-worker.js and package.json without its version.
  - tests/pack.test.js fails when the sum differs. Run `shell-sum.js --bump` (raises api, so the next release goes out as the full download) or `--write` for a change that makes no difference to a running app. CONTRIBUTING.md has a new section on this.
  - 4.6.0 is api 1, the first shell that knows packs.
- desktop-map/updater.js:
  - `check()` looks for the Release's pack (signed, version equals tag, `shell === api`, not marked bad). When found, it returns `pack: true, auto: true, size`.
  - `install()` then downloads only the pack and returns `{how: 'ready', kind: 'pack'}`; no exe, spawn or quit.
  - `install(progress, {packOnly: true})` never falls back to the full app (`nopack`). A network error while reading the manifest is not cached as "no pack".
  - `version` may be a function (the version in use), and `forget()` drops the cached release after Apply.
  - Packs also work for dmg, .deb, zip and Linux arm64 ('none'), where the full app cannot replace itself.
- desktop-map/main.js:
  - `WEB` is chosen at start (`startWeb` → `Pack.startPick`). live.js, data/map.js, map_live.js and bzip2.js for the worker come from the same folder. `inWeb`/`fromPage` follow it.
  - New `update:apply` reloads the window into the newest pack without restarting.
  - A pack page that fails to load, crashes, or sends no page:ready within 60 s is marked bad, and the window goes back to the built-in page (or an older good pack). The updater then offers that version as the full download.
  - Only a packaged app uses the release key. From source, packs load only with `CATSEYE_PACK_TEST_KEY`, and `CATSEYE_PACK_READY_MS` shortens the wait; a packaged app ignores both.
  - New `--start-test [--expect-web=pack|built-in]` for CI.
- Page (app/map.js, preload, app/i18n.js):
  - A check that finds a pack starts a quiet download (`packOnly`), shown as a calm "받는 중 n%". The button then reads "새 버전 적용"; it applies on click, or at the next start.
  - The Update button pressed by hand downloads and applies at once. A quiet failure leaves the normal Update button with no note.
  - The window re-checks every 6 hours.
  - New keys in 7 languages: upd.goTipPack, upd.ready, upd.readyTip, upd.applying, upd.errDisk.
- Release pipeline:
  - build.yml (Windows job) runs `scripts/make-pack.js` after packaging, signs `release/CatsEye-$VERSION-web.json` in the same step as SHA256SUMS.txt (still three UPDATE_SIGNING_KEY uses), adds the pack to build provenance, and uploads pack, json and json.sig with the Release only when the .sig exists.
  - The release body explains the pack files in English and Korean.
  - test.yml (Linux and Windows) starts the app from a throwaway-key pack (`--expect-web=pack`), then from a broken pack with a 5 s wait (`--expect-web=built-in`), and checks state.json marks it bad (`scripts/pack-test.js`).
- Version 4.6.0 (bump_version minor) with a 7-language first entry in data/patches.json, dated 2026-12-19. If the weekly release goes out on another day, correct the date before merging. The 7 READMEs' "new version" sentence now describes in-app updates.
- Checks:
  - Node: 505/505, including new tests/pack.test.js (16): format, refusals, tampering, choose/startPick/cleanup, updater pack path, shell sum, wiring.
  - actionlint 1.7.12 is clean on build.yml and test.yml.
  - The release-notes highlights and the exact v4.6.0 English Discord embed were previewed (991 chars, no mentions).
  - Electron 45.7.0 from source on Linux: the start test from built-in, from a pack, and from a broken pack (back to built-in, marked bad, skipped on the next start). The full `--smoke-test` with live refresh passed both built-in and with live.js from a pack.
  - Playwright + Electron: on the built-in page, localStorage and IndexedDB were written; a pack was installed while running; `update.apply()` reloaded into the pack (path, WC_VERSION and title 4.6.1), both stores were still there, and a second apply answered `latest`.
  - Chromium with a stubbed bridge, Korean and English: quiet download → Apply → applying; a quiet failure leaves Update; a manual click sends packOnly false. No page errors.
  - `electron-builder --linux dir`: the asar holds pack.js and shell.json, and the packaged app ignored a throwaway-key pack (built-in).
- CI on the branch (tests run 50492718179, commit 05d6290) passed:
  - unit: Node tests, Python compile and the package audit.
  - Linux: smoke test, the start from a web pack and from a broken one, and the packaged smoke test.
  - Windows: smoke test, and the start from a web pack and from a broken one.
- Not checked before the release: a real signed pack from GitHub (needs the release key), Windows and macOS packaged builds with a pack, real slow networks. Before the release the download/install path was exercised only through fakes in Node. After the release the real pack was checked in Node (see Shipped below); a packaged app applying a real pack is first seen at the next web-only release.
- Players on 4.5.x get 4.6.0 through their existing Update button (full exe). From then on web-only releases come as packs.
- Remaining limit (not changed): a full exe update still writes `CatsEye-<v>.exe` next to the old exe, so shortcuts keep the old file. This now matters only for shell releases.
- Owner approved the release the same day: "main에 병합 배포" (2026-12-19). Like 4.5.1, this ships outside the weekly cadence by the owner's choice; it is not an urgent fix. main fast-forwarded from 0aa9053.
- Shipped: main fast-forwarded to 39572ef (0aa9053 → 05d6290, 50e1399, 39572ef).
  - Release v4.6.0, published 13:48:31 UTC, has 14 assets: exe, win.zip, mac.dmg, AppImage, deb, the three SHA256SUMS files with their .sig files, and CatsEye-4.6.0-web.pack (7.47 MB, 469 files) with web.json and web.json.sig.
  - Desktop run 50494518735 succeeded: windows, mac, linux, site-notice and discord. The web run (50494518713), the dispatched Pages run (50495058762) and both tests runs (50494518813, 50494522799) succeeded too.
  - The three SHA256SUMS signatures verify with the release key (updater.js PUBKEY).
  - Real pack, checked from this container: the real makeUpdater posed as a 4.5.9 portable app with shell api 1, against the live GitHub release. check() answered pack true, size 7829458, signed. install() fetched only releases/latest, web.json, web.json.sig and web.pack (no exe), and answered how ready, kind pack, version 4.6.0. The release key verified the manifest, and Pack.choose picked 4.6.0.
  - Discord: "Discord announcement sent for v4.6.0", once. No retry, no resend.
  - Pages: app/version.js is 4.6.0, and release.json and patches.json announce 4.6.0. The Pages edges this container reaches (IAD) kept the pre-release patches.json (published 4.5.1, last-modified 13:45:58) for about two minutes after site-notice saw 4.6.0 at 13:52:48, then served 4.6.0. release.json, which the in-app notice reads, was already 4.6.0.
  - Players on 4.5.x: the Update button downloads the full 4.6.0 exe one last time. From 4.6.0 on, a web-only release comes in as a pack and is applied with the button.

### 2026-12-19 — Claude — Player feedback (Froody Guy, Discord): window and map state, banners in the background, market search (branch claude/happy-lamport-hcmauj, not on main, held for the next release)
- Owner, after reading the five requests: "5가지 모두 작업". For the banner: "2번은 너말대로 비활성화했을때멈추기" (stop while the window is not in use). No version bump or patch notes yet: they go with the release (7 languages).
- 1. State as it was left:
  - Window size, place and maximized state: new app/winstate.js, saved in `<userData>/window-state.json`. It runs in the main process, started by app/live.js only when `process.type === 'browser'`. So it is a page file and comes with the web pack: 4.6.0 apps get it without a full download, and the shell is unchanged (`shell-sum.js` still matches). A place on a screen that is gone opens centered on the main screen. A title bar off every screen does not count. The size is fitted to the screen, minimum 960×600. Maximize happens on ready-to-show, never in the CI starts. When a pack is applied while running, the new page takes the window over without moving it. The EVE login window (it has a parent) is left alone. desktop-map/scripts/prepare-web.js and the build.yml paths list carry the file. CONTRIBUTING notes the rule.
  - Map zoom and position: app/map.js `wcmap:cam` = [centre x, centre y, zoom] in map units. It is saved 1.5 s after the view stops moving and on pagehide, and restored at the first size instead of fit(). Share links are read after that, so they still move the map.
  - Already kept before this change, so not touched: the top tab (view), the market page and orders/history tab, the chain tab, the side tool, the panel width and the folds.
  - Not changed: the Utility tab opens on its menu. That was the 4.2.1 design (89656d9 removed wcmap:utilPage), and tests/utility_navigation.py checks it. The owner was told and can decide.
- 2. Banners and notices: app/promo.js `active()` = tab shown and `document.hasFocus()`. The 8 s turn waits while another window has focus and starts a full turn again on focus (window blur/focus listeners).
- 3–5. Market search (app/mktview.js):
  - Each row has a title with the whole name and group.
  - A pick from the list keeps the words in the box (`openItem(k, fromList)`).
  - A click, focus or ↓ on the box brings the list back, with the last pick highlighted.
  - Escape still clears the box: that is the search field's own behaviour.
- Tests: tests/restore-state.test.js (12: window geometry and wiring with stand-ins for Electron, the live.js start, the map camera), tests/market-search.test.js (3), and one more in tests/side-banner.test.js. Full suite 521/521. bump_version --check, check-release and shell-sum match.
- Checked in Chromium on a local server:
  - Search "Advanced Comp": the rows are cut, and the titles hold the whole names (L-Set … Efficiency I / II).
  - A pick keeps "Advanced Comp". A click brings the list back on the picked row. ↓ and Enter work. Clicking outside and back brings the list back.
  - Banner: it moved while in use, stood still for 17 s with hasFocus false and a blur event, and moved again after focus.
  - Map: zoom and drag, reload, the same view (cam [122.85,-54.28,5.51] → [122.85,-54.51,5.51]; fit would be [-24.65,28.96,0.64]). A #sys= link still centres on Jita. No page errors.
- Checked in Electron 45.7.0 from source (Xvfb, the 4.6.0 shell), as a 4.6.0 player gets it:
  - The built-in page was the v4.6.0 tag's page, which does not save the window. A test pack of this branch's page (4.6.1, throwaway key) was installed while the app ran. Apply moved to it without moving the window. Closing saved {640,300,1300,820}. The next two starts from the pack opened at the saved places.
  - The new built-in page alone: a saved place at x 3400 on a 2560 screen opened centered (530,245).
  - `--start-test` built-in, from a pack, and from a broken pack (back to built-in, marked bad) all passed.
  - The minified build (prepare-web.js) saved and restored the same way.
- Not checked: maximize on a real desktop (Xvfb has no window manager; covered by the stand-in test), Windows and macOS, real multi-monitor hardware (geometry tests only), and real window focus changes in Electron (Chromium with a simulated blur).
- Branch CI, tests run 50523112994 on 0b81b55: unit, desktop ubuntu and desktop windows all passed (the Windows job includes the start from a web pack and from a broken one).
- Released as 4.6.1. Owner: "4.6.1 지금 배포" (2026-12-19). Like 4.5.1 and 4.6.0, this ships outside the weekly cadence by the owner's choice; it is not an urgent fix. `bump_version.py patch`; the data/patches.json 4.6.1 entry is in 7 languages. Shell unchanged (api 1, sum matches), so this is the first Release whose web pack 4.6.0 apps take in place of the full download. Previewed the release notes and the exact v4.6.1 English Discord embed (1051 chars, allowed_mentions parse []).
- Shipped: main fast-forwarded to a885c48 (from f192ee3: 0b81b55, a1b8cad, a885c48).
  - Release v4.6.1, published 18:46:11 UTC, has 14 assets. Desktop run 50524955164 succeeded: windows, mac, linux, site-notice and discord ("Discord announcement sent for v4.6.1", once). The web run (50524955147) and the tests runs (50524955175, 50524952088) succeeded too. The three SHA256SUMS signatures verify with the release key. Pages serves 4.6.1: app/version.js, release.json and patches.json (published 4.6.1).
  - The real updater in Node, posing as a 4.6.0 portable app with shell api 1, against the live release: pack true, 7830900 bytes, signed. It fetched only latest, web.json, .sig and .pack, and answered ready 4.6.1. The pack holds 470 files, including app/winstate.js, and its version.js is 4.6.1.
  - The released v4.6.0 Linux AppImage was downloaded; its SHA256 matched the signed list. It was unpacked and run under Xvfb from a fresh profile, and driven through its DevTools port (Playwright's Electron launcher cannot attach to the packaged app). The real release key was used, with no test key.
  - About 3 s after the page started, the quiet download finished and the Apply update button showed (#brandUpd, next to "v4.6.0 → 4.6.1"). Pressing it reloaded into pack/4.6.1 (WC_VERSION 4.6.1) without moving the window. A resize from the page was saved by winstate from the pack (1500×960). The next start of the same 4.6.0 app opened from pack/4.6.1 at 1500×960.
  - This is the first packaged app applying a real pack, which the 4.6.0 entry listed as not yet seen. Still not seen: Windows and macOS packaged apps applying it.
  - Testing note: in an earlier run my script only read the version label, so it missed the Apply button and reported no quiet download. update.check() answered pack true six times in a row. The SSL handshake errors in the log come from this container's proxy, not the app.

### 2026-12-20 — Claude — Map panel: resizable and wide enough for the legend (branch claude/amazing-carson-lyuoks, not on main, held for the next release)
- Bug report from the site form (web app, 4.6.1, English, Linux Chrome): "The map (left) panel is too narrow for the contents of the legend and the panel cannot be resized." The reporter's name is not recorded here.
- Reproduced in Chromium at 1366×768 and 1920×1080: the map panel was a fixed `calc(216px * var(--fz))`. In every language 3–4 legend names were cut (e.g. "Curatores Veritatis All…", "PUT THE FRIES IN TH…"), and in the activity modes the Busiest list broke system names ("4-HWWF" over two lines) next to long region names. Only the tool panel on the right had a grip.
- Measured how many names were cut at each width (en/ru/de/ko): 216 px 3–4, 240 px 1–3, 260 px 0–2, 280 px none.
- Changes (page files only; the shell sum still matches, so 4.6.x desktop apps take it as a web pack):
  - map.html: `#lpGrip` (role separator, tabindex 0, aria-controls lpanel, data-ta grip.tip) right after the map panel.
  - app/map.css: default width 248 px·fz, 280 px·fz from 1600 px wide. Both lay-b column rules cap it with `min(var(--lp-w), 40vw)`. The grip shows only with `.app.lay-b:not(.lp-off):not(.v-page)` and looks like the tool panel's grip. In the legend's Busiest list a system name never wraps, and a long region name is cut instead.
  - app/map.js: one grip helper for both panels (`GRIPS`, `initPanelGrip`). The tool panel keeps its behaviour (wcmap:sideW, 300 px to 50vw, ← widens). The map panel: wcmap:lpW, 200 px to 40vw, → widens, arrows step 20 px, double-click resets to the default. Legend names, coalition names and Busiest regions carry a title with the whole name. The grip's tip follows a language change. No new interface text: grip.tip is reused.
- Tests: new tests/map-panel-width.test.js (10: markup, CSS limits and visibility, legend titles, the grip code in a vm for drag, the limits, a wiggle, keys for both panels, restore, double-click, an ignored saved width). Full suite 531/531. `bump_version --check` and `shell-sum` match.
- Checked in Chromium on a local server, with no page errors:
  - 1366: default 248. Drag +60 gave 308 (saved). Far right stopped at 546 (40vw), far left at 200. ←← gave 506, then 5× → from 200 gave 300. 300 was still there after a reload, and a double-click went back to 248 (saved 0).
  - The tool panel grip still works: drag 380 → 440 (saved), → went to 420.
  - The grip is hidden while the map panel is closed, on the Market page and at 390 px wide.
  - 1920: default 280, and no legend name is cut in Sovereignty or Coalitions.
  - At 1366 (248 px), 1–2 long names are still cut in Sovereignty/Coalitions; hover shows them, and the grip widens the panel.
  - The minified desktop page (prepare-web.js with tools/ terser) had the same default and drag, with no errors.
- Not checked: touch dragging on a real tablet, and Electron. The grip uses the same pointer code as the tool panel's grip.
- Branch CI, tests run 50574805564 on f775b4a: unit, desktop ubuntu and desktop windows all passed.
- No version bump or patch notes yet. This waits for the weekly release, or ships sooner if the owner decides. For the release, add a 7-language data/patches.json entry (patch step, 4.6.2) and credit the bug report in the text without the player's name.

### 2026-12-20 — Claude — Short d-scan links (branch claude/amazing-carson-lyuoks, not on main, held with the map panel fix)
- Owner (mobile): a copied d-scan link was too long ("디스캔인포 링크복사하니까 이렇게 너무길게나오는데,, 이거줄일방법필요할듯"). The example was 378 characters: 13 ship entries and 4 objects. The token was deflated JSON (251 bytes), with object names in the sender's language (Korean takes 3 bytes a character). Deflate saves little on such a small body, and base64 adds a third.
- Options offered with measured lengths (that scan / a 45-entry fleet scan): now 378/685; names kept, compact bytes 265/477; objects as type ids 125/255. The site is static and has no server of ours, so a short-link service was not an option (it would also put scans on a server).
- Owner chose type ids with names from ESI. Then checked: at ESI_DATE 2026-11-19, `/universe/types/{id}` is gone (it still answers at 2025-12-16). `/universe/names` answers in English whatever Accept-Language says (tried ko, ko-KR, de, ja). The owner was told this corrected the earlier "each reader's language", and chose English names for non-ship objects. Ships keep their 7-language names from data/ships.js. Links carry only ids, so a built-in name table added later would localize links already made.
- Format (app/util.js `packScan` / `unpackScan`), token `b` + base64url:
  - Byte 1 (format version), then minutes since 2025-01-01 UTC.
  - Ships: count, then [type id step, count·8 + band], sorted by type and band.
  - Objects: count, then [type id step, count, on grid], sorted.
  - Named objects: count, then [UTF-8 length, name, count, on grid]. These are only for rows without a type id, which happens when an older link is copied again.
  - Varints are unsigned base 128, at most 5 bytes. Lists of more than 5000 are refused, and so are names over 240 bytes, short reads and other versions.
  - `unpack` and `findLink` accept b, z and j, so old links still open. Local-list links (#lc=) are unchanged.
- Sender: `scanPayload` (v 2) keys objects by type id when the row has one. Copy link uses `packScan` for d-scans.
- Receiver: rows from a b link name objects "물체 #id" (new key ds.obj, 7 languages). Once ships.js is in, `nameObjects` sends one POST `/universe/names` (map.js `typeNames` → esiPost) with the unknown non-ship ids, only when `api.canLocal()`. Names are kept for the session, the shared rows take them, and the scan is drawn again. Offline, or when ESI fails, the numbers stay.
- Privacy text: intel.privacy (7 languages) now adds that opening a shared link fetches object names from ESI in English. Guide line 78 (Copy link, d-scan) says the same in all 7 guides.
- Old apps: an app older than this change shows "could not open the link" for a b link. 4.6.x desktop apps get the new page as a web pack. Say so in the patch notes.
- Tests: new tests/short-scan-link.test.js (10): the owner's real 4.6.1 link still opens (38 ships, 12 objects), the same scan as a b link is ≤130 characters with the site address and reads back the same, time kept to the minute, an old link copied again keeps its names, payload keys, rows from a b link, junk refused (cut short, wrong version, 6000 entries, an endless varint), Copy link wiring, ESI wiring, privacy text and guides. Full suite 541/541. bump_version --check and shell-sum match.
- Checked in Chromium with ESI mocked by Playwright, on map.html and on the minified desktop page (prepare-web.js), with no page errors:
  - Pasting 9 rows and pressing Copy link gave a 44-character token (78 characters on the local server, about 86 on the site).
  - Opening it showed the same 5 ships in Korean. One ESI call went out for 1529, 29624 and 33474, and Mobile Depot, Stargate (Amarr System) and Caldari Administrative Station appeared.
  - With ESI failing, the objects showed as 물체 #33474 and so on.
  - The owner's old link showed its 38 ships and Korean object names, with no ESI call.
  - Copy link from an opened link gave the same link.
  - The real ESI POST `/universe/names` at 2026-11-19 was checked with curl (English names, CORS *).
- Not checked: a real browser against live ESI (curl only), and old desktop apps opening a b link.

### 2026-12-20 — Claude — D-scan page at catseye-eve.github.io/d/ (branches claude/amazing-carson-lyuoks in CatsEye and catseye-eve.github.io, not on main, held with the two entries above)
- Owner: d-scan channels use links of about 10–15 characters. Is there a way? And a separate d-scan site under the Cat's Eye address, to bookmark, because people often need only that ("디스캔인포 채널만 별도로 캣츠아이 기본주소에 뒤에 따로 사이트를 따서 즐겨찾기로 운영하고싶기도 해 사람들이 저것만 필요로할때가 많아서").
- Links of 10–15 characters need a server that stores each scan under a short key. The site is static, and the public MQTT brokers draw.js uses do not keep data reliably. The owner chose "no server, keep the current links" and the address catseye-eve.github.io/d/.
- How it is split:
  - The root site repo holds only a shell: d/index.html (CSP, /CatsEye/app/fonts.css, map.css, dscan-page.css, theme.js) and d/boot.js. boot.js loads net.js, intelmodel.js, util.js and dscan-page.js from /CatsEye/app/, fetched together and run in order. If any file fails, or util.js has no `initDscan` (a release before this one), it opens the full app with the same link (`#<token>` becomes `#ds=<token>`). The README says the same.
  - Everything else is in this repo, so the page follows each release:
    - app/dscan-page.js: header (mark, title, "Open full Cat's Eye", language menu), the card, the fan notice and the CCP legal line. It picks the language like map.html and loads app/i18n-<lang>.js, else app/i18n.js. It switches language without a reload and saves wcmap:lang. It has its own t/when/ago/num/copyLink/typeNames, as in map.js.
    - app/dscan-page.css: the page scrolls, plus the header and footer styles.
    - util.js `initDscan(api, el)`: only the d-scan card (`dscanCard()`, also used by `build()`). `go()` does nothing in this mode, and `setLang()` skips the menu and other pages.
  - map.html does not load these files, so they are not on the desktop list.
- Links:
  - The D-scan page copies `catseye-eve.github.io/d/#<token>`, 9 characters shorter than `/CatsEye/#ds=`.
  - The full app copies the same /d/ link only when its page address starts with https://catseye-eve.github.io/CatsEye/ (map.js `OFFICIAL_SITE`, `DS_PAGE`, api `linkFor`). The desktop app (webBase is the official site) copies them too. Forks, local servers and claude.ai previews keep `#ds=` links to their own page.
  - `findLink` also finds `/d/#<token>` in pasted text. The page opens `#<token>`, `#ds=` and `#lc=`, and listens for hash changes.
  - Local lists: the page has no pilot lookup. `runLocal` shows "Local checks run in the full Cat's Eye." (dp.lc) and a button (dp.lcGo) to `/CatsEye/#lc=<token>`. Copy link for a local list gives that full-app link too.
- New text: dp.name, dp.full, dp.lc, dp.lcGo (7 languages). The page keeps English copies for the minutes a cached i18n file can be older than the script. Each of the 7 guides got a step after Copy link pointing to the page.
- Weight, measured in Chromium on a site copy (split text, minified scripts), gzip:
  - First visit to /d/: 354 KB, of which 171 KB is fonts. The fonts are the same files as the full app's, so the browser cache shares them.
  - The full app opened at the d-scan tab: 1683 KB.
  - Reading a scan adds data/ships.js (15 KB).
- Tests: new tests/dscan-page.test.js (7): /d/ links found in text, page links (ds to itself, lc to the full app), map.js linkFor only for the official site, every api field util.js uses is there, language and time zone like the full app, the new text in 7 languages, `initDscan` and solo `go`. Full suite 548/548.
- Checked in Chromium on a copy of the site built like pages.yml (split_i18n, minify), served at the real addresses through Playwright routes, with ESI mocked and no page errors:
  - First visit in English: English title and header, only i18n-en.js loaded, focus in the box.
  - Paste, Analyze, Copy link gave `https://catseye-eve.github.io/d/#b…`, 76 characters for 6 ships and 2 objects, with no ESI call.
  - Opening that link: "Shared result", one ESI call for the 2 objects, English object names, the box left empty. Copying again gave the same link.
  - The owner's 4.6.1 link as /d/#ds=… opened with 38 ships. Pasting a /d/ link into the box opened it.
  - A local list offered the full-app link; clicking it opened the list in the full app.
  - Switching to Korean loaded i18n-ko.js, changed the page without a reload, saved wcmap:lang, and was still Korean after a reload.
  - The full app at the official address copied the same /d/ link and still opens `#ds=` links.
  - Fallbacks: with app/dscan-page.js missing, /d/#token went to /CatsEye/#ds=token and showed the scan. With a util.js lacking initDscan, /d/ went to /CatsEye/. A first-time visitor then gets the existing about.html welcome.
  - iPhone 13 (Korean): no sideways scroll. Screenshots at 1366 and on the phone looked right.
- Not checked: the real site (needs both deploys), live ESI from the page, Electron.
- Branch CI, tests run 50589929872 on bf31134: unit, desktop ubuntu and desktop windows all passed. The root repo change is 43b9007 on its branch (that repo has no CI; Pages serves its main).
- Owner decision, 2026-12-20 ("주간 배포 때 함께"): the map panel fix, short d-scan links and this page ship together as 4.6.2 with the weekly release, not sooner. Until then nothing goes to main in either repository. At release: bump_version patch, a 7-language patches.json entry (credit the bug report without the player's name; say apps older than 4.6.2 cannot open the new b links), merge the root repo's d/ to its main first, then release CatsEye.
- Owner, after that: the page should feel like a sub-site of its own that people bookmark separately ("디스캔 인텔 페이지는 별도 북마크 지정도 가능하도록 별도 하위사이트 느낌"). It already has its own address and opens straight there. Added its own name, dp.name (디스캔 / D-scan / …): the tab and bookmark title is now "디스캔 · Cat's Eye" (was "디스캔ㆍ로컬 인텔 · Cat's Eye", the full app's card title), and the header shows "Cat's Eye | 디스캔" with the name beside the brand instead of a dim subtitle. The static title in d/index.html ("D-scan · Cat's Eye") already matched. Browser check rerun on the site copy: all passed, including the Korean title after a reload.
- Deploy order when released: merge the root repo's d/ to its main first (it falls back to the full app until the CatsEye release is live), then the CatsEye release. In the other order, links copied from the new full app would point to a /d/ page that does not exist yet. Both main merges need the owner's go-ahead.

### 2026-12-20 — Claude — 4.7.0: D-scan page, short d-scan links, resizable map panel (branch claude/amazing-carson-lyuoks → main)
- Owner changed the timing: "Archer Reid 라는 유저가 제보해준 메일이었어 아까 / 이거 그냥 바로 패치하자". Asked two questions. The owner chose "세 가지 모두 지금" (map panel, short links and the D-scan page, released now) and "이름 넣어 감사 표시" (credit the reporter by name in the public notes).
- This is an owner exception to the weekly cadence, as with 4.5.1, not an urgent fix. It replaces the "4.6.2 at the weekly release" decision above.
- Version 4.7.0, a minor step: the D-scan page and the new link format are a medium change. Earlier entries said 4.6.2; read them as 4.7.0.
- The patch notes credit Archer Reid by name in all 7 languages, by the owner's choice. The earlier entries keep the name out because they were written before that choice.
- Contents: f775b4a (map panel), a6933b2 (short links), bf31134 and 5992b25 (D-scan page), plus this version commit (app/version.js, desktop-map/package.json and lock, data/patches.json).
- The shell sum still matches, so 4.6.x desktop apps take 4.7.0 as a web pack.
- Deploy order: the root repo's d/ (43b9007) goes to its main first, then CatsEye main.
- Not changed: the READMEs still lead with 4.5.0. Mentioning the D-scan page there is public content for GPT to consider.
- Shipped: the root repo's main fast-forwarded to 43b9007 (d/ shell) first. With 4.6.1 still live, /d/#ds=… went to /CatsEye/#ds=… as intended. Then CatsEye main fast-forwarded to 6e648db (from dce2a28).
  - Runs on 6e648db all succeeded: desktop 50593482663 (windows, mac, linux, site-notice, discord: "Discord announcement sent for v4.7.0", once), web 50593482677 and the site-notice rebuild 50593926566, tests 50593482652.
  - Release v4.7.0, published 06:58:55 UTC, has 14 assets including CatsEye-4.7.0-web.pack/.json/.sig. The manifest says shell 1.
  - Pages serves app/version.js 4.7.0, app/dscan-page.js and .css, and patches.json and release.json starting with 4.7.0. The credit to Archer Reid is in the text.
  - The real updater in Node, posing as a 4.6.1 Windows portable app with shell api 1, against the live release: newer true, pack true, auto true, 7833580 bytes. 4.6.x apps get the in-app update.
- Live check in Chromium on the real site, with real ESI and no page errors:
  - /d/ stays on the page, titled "디스캔 · Cat's Eye" in Korean.
  - Paste and Copy link gave https://catseye-eve.github.io/d/#b… (76 characters).
  - Opening it sent one POST /universe/names, showed English object names and loaded the ship pictures.
  - The full app (WC_VERSION 4.7.0) copied the same /d/ link.
- Not checked live: Windows and macOS packaged apps applying this pack, and a phone browser on the real site (checked on the site copy).

### 2026-12-20 — Claude — 4.7.1: a button straight to the D-scan page (branch claude/amazing-carson-lyuoks → main)
- Owner, after 4.7.0: "어 유틸리티에서 디스캔인텔 누르면 별도창으로 간느게 아니네? 이러면 사람들이 이걸 북마크 못하지 바로". From the full app there was no way to reach /d/ to bookmark it.
- Asked two questions. Owner chose "카드에 '전용 페이지' 버튼 (추천)" over "메뉴 누르면 바로 새 탭". The menu item keeps opening the in-app card, where local lookups work. Owner also chose "바로 4.7.1로 배포", an owner exception to the weekly cadence like 4.5.1 and 4.7.0.
- 997fae7:
  - app/util.js: the d-scan card's title row has an `a#dsPage.mbtn.ds-page` (target _blank, rel noopener) reading "디스캔 전용 페이지 ↗", with a tip (dp.openTip).
  - The menu item for D-scan sits in `.unav-row` with an `a.unav-ext` "↗" (aria-label dp.open, the same tip). The click handler still keys on [data-upage], so the ↗ only opens the page.
  - Both come from `dsPage()`: map.js returns DS_PAGE only when pageBase starts with OFFICIAL_SITE (the official site and the desktop app; linkFor uses the same helper now). The D-scan page gives no dsPage, so it shows neither.
  - Desktop: target _blank goes through setWindowOpenHandler to the browser.
  - app/map.css: .ds-head, .unav-row, .unav-ext (44 px on narrow screens), focus outline for links in the menu.
  - app/i18n.js: dp.open and dp.openTip (7 languages). The guides' D-scan page step names the button and the ↗.
  - tests/dscan-page.test.js: 8 tests now; the new one checks the markup, solo mode and the page api.
- Checked in Chromium on a site copy (split text, minified), with no page errors:
  - Official address, Korean: the button and the ↗ point to /d/, with Korean text and tip. Each opens /d/ in a new tab. The menu item still opens the card in place. Switching to English changes both.
  - /d/ itself and a copy at another address (fork.example) show neither.
  - iPhone 13: the ↗ is 44×44 and there is no sideways scroll. Screenshots at 1366 and on the phone looked right.
- Version 4.7.1 (patch), with 7-language notes. The shell is unchanged, so 4.6.x and 4.7.0 apps get it as a web pack.
- Shipped: main fast-forwarded to 0618862 (from 40e0204: 997fae7, 0618862).
  - Runs on 0618862 all succeeded: desktop 50595814101 (windows, mac, linux, site-notice, discord: "Discord announcement sent for v4.7.1", once), web 50595814134 and the site-notice rebuild 50596274406, tests 50595814162.
  - Release v4.7.1, published 07:24:56 UTC, has 14 assets.
  - Pages serves version.js 4.7.1, and patches.json starts with 4.7.1.
  - Live check in Chromium with no page errors: on the real site (WC_VERSION 4.7.1), the card button and the menu ↗ point to /d/. The button opened the live D-scan page ("디스캔 · Cat's Eye") in a new tab.
  - The real updater posing as a 4.7.0 Windows portable app (shell api 1) gets newer true, pack true, auto true, 7834746 bytes.
- Note for the next release: run `git fetch --tags` before `node tools/check-release.js`. Without the fresh v4.7.0 tag it compared against v4.6.1 and refused 4.7.1.

### 2026-12-20 — Claude — Opponent analysis prototype (branch claude/amazing-carson-lyuoks only, not released)
- Owner: "디스캔 인텔이나 로컬인텔에 서 "분석" 기능 같은걸 넣어서 누르면 / 상대 닉네임/ 콥티커 얼라이름 보고 그 상대가 보통 몇시에 누구랑 같이 다니며 어떻게 싸우는지 뭘주로타고 플릿과 인원 구성은어떻게 되는지 상세하게 분석해주는거지 최근에 어떤활동을 했고 이런걸 / 이건 일단 로그인유저가 하루 1회만 가능하게하고 추후 프로모션 프로그램으로 쓰려고하는거니 우선 만들어서 예시로 한번 내게 보여줘". Added mid-way: "얘가 바보인지 고수인지 이런것도 알면 좋을듯".
- Owner, later: "AT경험이 있는사람의 경우 스커미쉬 고수일 가능성이 있고 고린클레이드 같은 얼라 말이지.. 이런걸 분석하기 전에 아마 빅데이터를 수집하는게 먼저일것같긴해 누가 FC고 유튜버고 스트리머고". Not built yet; see the next steps below.
- What it is: an "상대 분석" box under the d-scan & local intel card (full app only), plus an "분석" button on each local intel group. It takes a pilot, corporation or alliance name, or a ticker. ESI /universe/ids is tried first; it also resolves corporation tickers. zKillboard /autocomplete/ (CORS *) covers the rest. When several match, the user picks one. A capitalised short word lists groups first.
- Data, all public, no server: zKillboard /api/stats/{kind}ID/{id}/kills/ (all-time stats) and /api/{kind}ID/{id}/ (the latest 200 killmails with attackers), through map.js zkApi (same queue and cache). Names come from one ESI /universe/names call, and ship names and classes from data/ships.js.
- The report has 8 sections:
  - Skill estimate (0–100, tiers 초보/미숙/보통/숙련자/고수, or "판단 보류" under 20 killmails). Points: small-gang (4 or fewer attackers) K/L 35, ISK efficiency 25, solo kills weighted by solo K/L 15, record size 15, character age 10 (pilots only). Every factor is shown with its value and points, together with zKillboard's danger ratio and average gang size. The note warns that blob kills and PvE hunting inflate the numbers.
  - Active hours: zKillboard's weekday × hour grid moved to the page's time zone (KST/JST for ko/ja, EVE time otherwise). Shows the busiest 3 hours and their share, EVE time, a 24-hour strip, a weekday heatmap, the busiest days and zKillboard's TZ split.
  - How they fight: style tags (solo, small gang, mid or large fleets, capitals, highsec ganking, wormholes, FW, abyssal, awox), gang-size bars, space, and roles from their hulls on recent kills. "FC or booster (estimate)" appears when command/boost hulls are ≥25% of a pilot's recent kills, or with 3+ Monitor kills.
  - Main ships: recently flown, all-time top, recently lost.
  - Who they fly with: companions and groups on recent kills (for groups: most active members and outside groups).
  - Fleet make-up: median and maximum attackers, hull classes, the most-seen hulls as the likely doctrine.
  - Recent activity: last 7 days, 6 months of kills/losses, the latest 8 killmails, top systems.
  - Known about them: an empty hook (`c.notable(kind, id)`, tags fc/streamer/youtuber/at) for a curated list later.
- Gate (**limit replaced on 2026-12-22, see the 5.0.3 entry**): WCSSO.current() must be a character. Once per character between two downtimes (11:00 EVE time = 20:00 KST), no exceptions, admin included (owner: "응 무조건 1회로 하고 DT 기준으로"; commit "Reset the daily opponent analysis at downtime"). Kept in localStorage `wcmap:opiUsed`. A failed or no-data run does not count. Today's report is kept in `wcmap:opiLast` and shown again for free. This is a soft, client-side limit; a promotion needs a server to enforce it. The login button shows only where WCSSO.available().
- Files:
  - app/opintel.js (new, loaded lazily by map.js when Utilities builds).
  - app/map.js: the opi api, opiCtx, a button per local intel group.
  - app/util.js: the #opi box. Solo mode (/d/) has no opi; that page's CSP allows only ESI.
  - app/map.css: .opi-*.
  - app/i18n.js: 121 opi.* keys in 7 languages.
  - The desktop list, build.yml paths, and pages.yml lazy content tags list app/opintel.js.
  - tests/opintel.test.js: 10 tests. tests/dscan-page.test.js excludes api.opi.
- Tests: full suite 559/559.
- Demo in Chromium on the working tree, with real zKillboard/ESI and login simulated (WCSSO.current stubbed), no page errors:
  - GORYN: the ticker matched pilot "Goryn" and corp Goryn Clade, listed corp first. Result 93 (고수): small gang 7.3 K/L, solo 3,091, peak 21:00–24:00 KST, last kill 14 days ago.
  - Amelia Duskspace: 100.
  - Arthur Hemanseh (FRT, large fleets): 94 in English.
  - The second run the same day was refused, and the report was still shown after reload. iPhone 13 showed no sideways scroll.
  - Screenshots are in the session scratchpad only.
- Facts checked on the way: "Goryn Clade" is a corporation [GORYN] (98567606, 75 members), not an alliance. A web search found nothing on it and the Alliance Tournament. AT matches run on the tournament server, so zKillboard has no AT data.
- Next steps (owner decisions):
  - Wording and tiers of the grade. (Daily limit decided: no exceptions, reset at downtime. **Replaced by the owner on 2026-12-22: two a day, none counted for United Cats [CAT]; see the 5.0.3 entry.**)
  - A curated list (FC, YouTuber/streamer, AT rosters) with sources. Possibly GitHub Actions collecting zKillboard data on a schedule, within zKillboard's rate limits.
  - A server for real limits if the promotion needs it.
  - Release only after the owner says so: a minor step (4.8.0) with 7-language notes.

### 2026-12-20 — Claude — Notable-pilot research, first pass (branch claude/amazing-carson-lyuoks only)
- Owner: "응 무조건 1회로 하고 DT 기준으로 EVE 시간 11시인가? / 커뮤니티를 읽고 학습하고, 트위치나 유튜브 검색을통해 유저이름들 수집하고, 대충하자는게아냐 며칠에 걸쳐 아주 상세하게 수집해서 FC가 누구고 이런것까지 다 완전 빅데이터를 쌓고 분석해서 적층시키는거야 뭐 당장 배포 이런게 중요한게아냐지금". Release is not the goal now; collect carefully over several days.
- Where: the private repository CatsEye-EVE/catseye-research, folder notable/ (README.md = sources, rules, data shapes; PLAN.md = progress and next batches), pushed to its main branch. It was first pushed here under research/notable; at the owner's request ("Move to private repo") it was moved, and this branch's commit was rewritten so the data is no longer in its history. The app does not load it; publishing a trimmed list for the app needs the owner's go-ahead.
- Rules: public sources only; keep only what a pilot published about their EVE play (character, corp/alliance, channel handles, killmail facts); never real names, faces, ages, places or other contacts; every entry has a source; opt-outs go to data/optout.json.
- Layers (tools/*.js, data/*.json):
  - A monitor.js: Monitor (FC-only flag cruiser) pilots from zKillboard month pages. 12 months (2025-12 to 2026-11), 779 pilots, 193 on 10+ days.
  - B twitch.js: Playwright samples of the live Twitch EVE category plus About pages, names checked with ESI; About text is not stored. 1 sample (14 channels) so far.
  - C forums.js: first-person claims on forums.eveonline.com (posts are signed by the character): 175 pilots, fc 76, csm 67, streamer 27, youtuber 27. Kept clause is scrubbed of links and contact handles.
  - D at.js: AT XVIII–XXII results typed in from the official wrap-up posts, resolved to 70 alliances. Rosters are not public, so this tags alliances only.
  - merge.js: data/notable.json, 932 characters with tags and confidence (fc high/med/low by Monitor days), 70 alliances.
- Next: Twitch samples at other hours over several days, YouTube channels, more forum phrases and languages, older Monitor months, small-gang strength (layer E), then hook notable.json into the analysis's "known" section. Proxy note: Node fetch needs NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt in the cloud session.
### 2026-12-20 — Claude — Smartbomb and bubble camp warnings on routes (branch claude/amazing-carson-lyuoks only, not released)
- Owner: "경로에 스마트밤 여러개로 죽이는거 셔틀로 가다가도 아바존같은데서 캡슐 다 갈릴수도 있거든? / 이거 맛밤게캠 이라고 부르는데 경로 딱 찍었는데 이게 있으면 버블게캠있다고 알려주는 뭔가 그런게 있으면 좋을거같은데".
- app/killfeed.js: gate rows get flag 4 when an attacker's weapon_type_id is in the Smart Bomb group (72; 138 type ids from ESI /latest/universe/groups/72/, listed in SMARTBOMBS). Old stored rows simply lack the flag.
- app/map.js:
  - gateSummary counts smartbomb kills (sb, sbLast); one smartbomb gate kill makes that gate a camp (red) for 30 min.
  - campOf adds sb (newest smartbomb gate kill this hour) and bubble (a red camp with an interdictor/HIC on its kills).
  - routeCamps adds a "스마트밤 게캠" line (any smartbomb gate kill this hour on a route system, with its age and a note to go around) and a "버블 게캠" line (red camps with bubbles). The camp list tags each system (스마트밤/버블).
  - The same words appear in the route squares' tooltip, copied route text, the system card's gate lines and the map tag ("게캠 · 스마트밤").
- app/i18n.js: gc.sb, gc.sbRoute, gc.sbNote, gc.bubbleRoute, gc.bubbleNote (7 languages). app/map.css: .gc-tag, .gc-kind. Guides (7 languages): a "Smartbombs and bubbles" bullet in Gate camps and ganks.
- Tests: tests/smartbomb-camp.test.js (flag from a fake R2Z2 file, the 30-minute rule, route texts in 7 languages); full suite 562/562. Chromium check with a fake feed on Hykkota → Shera (2 jumps through Ahbazon): both lines and tags shown in ko/en, no page errors.
- Release: the owner chose "Ship this week"; shipped as 4.7.3 (see the 4.7.3 entries below). The branch got main back by a merge afterwards.

### 2026-12-20 — Claude — 4.7.2: sleeper sites, insurgency bubble avoidance, nine-step gank check and smaller fixes (branch claude/vibrant-clarke-r2y14p → main)
- Owner asked for one batch shipped as 4.7.2, an owner exception to the weekly cadence like 4.5.1, 4.7.0 and 4.7.1 ("이상의 내용 전부 반영해서 4.7.2로 업데이트 배포해주고"). The requests, in the owner's numbering:
  1. Chain: right-click on empty space offers Select all.
  2. Market → My assets: keep data on each user's device for up to about 3 years ("불가능하면 말해줘").
  3–4. Gank risk calculator: nine verdicts instead of seven, from "오토파일럿 가능" to "맛좋은 먹잇감", with a neon/highlight look; the criteria fold under a "?".
  5. Wormhole reference: import the community Wormhole Site Guide Google sheet. Keep the raw data in the repository, show it in a friendly form, credit the source.
  6. D-scan card: at middle window widths the paste box went wide and short; keep it tall.
  7. More bookmark colours. 9. The 경유 (Via) tag was spaced differently from 출발/도착. 10. S/M/L/XL before the ship size on Thera/Turnur rows.
  12. (added later) A route button that avoids lowsec where an insurgency allows bubbles.
- 1e8c363 (features) and 474f299 (version 4.7.2, 7-language patches.json entry dated 2026-12-20):
  - app/chain.js: `boardItems` adds `pickall` (ch.selAll, with the count) when not everything is picked.
  - app/ledger.js: KEEP_DAYS 1096 for trades, fees and net worth; `protect()` asks navigator.storage.persist once a visit; `stats()` reports keepDays and safe. app/mktview.js shows rec.keep / rec.safe / rec.unsafe and a 3-year wallet range.
  - app/gank.js: STEPS v2–v9 on expected drop ÷ gank cost (3, 2, 1, 0.7, 0.5, 0.3, 0.15, 0.05), a floor of v5 under 50M ISK, `tone()`; the criteria sit in `details#gkWhy` with a legend. map.css: glowing `.gk-v` badges per step, reduced motion and the light theme handled.
  - Sleeper sites: tools/build_whsites.py (`--fetch`, `--raw`, `--out`) turns the 17 raw tabs in tools/whsites/raw/*.csv into data/whsites.js (69 sites, 33 sleepers, 3 capital escalations). tools/whsites/README.md has the source, credits (Rykki Atruin, Karr, Grubu Niminenson), file table, refresh command and the download date. app/whref.js has a `sites` tab (TABS fx, st, list, sites, jump) loading data/whsites.js on demand; 63 `ws.*` keys in 7 languages; `.ws-*` styles. The sheet is not fetched by pages.yml: a refresh is a reviewed commit.
  - Route avoid area `ins`: `insBubble(s)` = running insurgency at corruption stage 5 in lowsec (0 < sec < 0.5). Source: EVE University wiki Corruption_and_Suppression and the EVE news article on pirate insurgencies (stage 5 in lowsec allows unscripted warp disruption field generators, interdiction sphere launchers, bombs). areaGen bumps the avoid cache key when the set changes; prepLive rebuilds it after insPrep. The system card and the insurgency list mark those systems ("버블").
  - map.js: 17 bookmark colours (BM_PALETTE, BM_STATION for station bookmarks), `SIZE_TAG` S/M/L/XL/XL in holeSize and the wh list, size select options with the letter. map.css: `.stop-list > .stop` instead of `.stop` (the bare rule also hit `.end-tag.stop`), `.wh-sz`, the D-scan layout from 720 px of content (box left, sticky, clamp heights).
  - New file data/whsites.js is listed in desktop-map/scripts/prepare-web.js and build.yml paths.
  - Tests: tests/whsites.test.js (8) and additions to conflicts, dscan-page, gank, ledger and chain-controls tests. 564 pass.
- Checked before shipping: check-release, bump_version --check, discord-release tests, the English announcement preview; Chromium on the source and on a site build (split text, minified, check_site.py) for the sleeper tab, the gank badges, the D-scan box at 900/1274/2000 px and on a phone, the context menu and route tags, Thera/Turnur letters with fresh EVE-Scout data, and the insurgency button (Ohide → Oyeman went from 4 to 6 jumps).
- Shipped: main fast-forwarded 643a3b3 → 474f299.
  - Runs on 474f299 all succeeded: desktop 50617781785 (windows, mac, linux, site-notice, discord: "Discord announcement sent for v4.7.2", once), web 50617781851 and the site-notice rebuild 50618252936, tests 50617781825 and 50617779016.
  - Release v4.7.2 has 14 assets (same set as 4.7.1, web pack and signatures included).
  - Pages serves version.js 4.7.2, patches.json starts with 4.7.2, data/whsites.js answers 200. `node tools/live-check.js`: every source ok.
  - The real updater in Node, posing as a 4.7.1 Windows portable app (shell api 1), against the live release: newer true, pack true, auto true, signed, 7856833 bytes. The shell is unchanged (shell-sum matches), so 4.6.x–4.7.1 apps take it in the app.
- Answers for the owner: 3 years on the device works; a browser can still clear site data under storage pressure unless it grants persistence (now asked for), so backups stay advised; the desktop app keeps its own storage. Telling the sheet's maintainer (Grubu Niminenson in game) that the data is reused with credit would be courteous.
- Live insurgency data at release time: the button counted 8 lowsec systems at first and 6 a few hours later; the list follows CCP Frontlines.

### 2026-12-20 — Claude — Guides, About, feature pages, READMEs and pictures brought up to 4.7.2 (on main, no version bump)
- Owner asked, after the release: refresh About, tool pages, the GitHub front page and every other material we can, pictures and text ("이미지 포함해서 글 내용까지"). Documentation and pictures only; check-release excludes app/guide*.js and app/about.js.
- app/guide-*.js (7 languages, same layout per line):
  - New section `whref` (Wormhole reference: five tabs, sleeper sites, capital escalations, jump distance; tip credits the sheet), in the Routes group of the contents (app/guide.js GROUPS), picture whsites.
  - Route: the avoid step names the insurgency button; the tip explains S/M/L/XL. Camps: the gank line rewritten for any EFT fit and the nine steps (Bastion and EHP/s kept, tests/guide-review.test.js needs them), picture gank. D-scan: picture dscan. System: 17 bookmark colours. Chain: Select all. Assets: trend ranges (7, 30, 90 days, 1 year, all), wallet ranges up to 3 years, the 30-day ESI note replaced by the ledger, and a tip on 3-year keeping, the persistence request and backups.
- Pictures from the live 4.7.2 site in Chromium (1280×720, notice folded; panel crops 380 wide): new assets/guide/whsites, gank (Iteron Mark V with skill injectors: Juicy prey, criteria open), dscan (the /d/ page) in ko/en; refreshed screen, intel (in-app D-scan, new layout), route (Jita → Amamake with Insurgency lowsec on, 380×700, PIC_SIZE updated), system (bookmark colours open). assets/demo*.webp (7 languages, 4 frames, 2 s: map, Jita, Jita → Amamake, 7d kills) retaken on the live site. demo-market*.webp and demo-jump*.webp stay as they were (not linked).
- about.html / app/about.js: four more tiles (whref, gank → guide #camps, dscan, system), 16 in all; related release link v4.7.2 in about.html and guide.html.
- tools/feature_pages.js: new page tools/wormhole-sites/ (7 languages, from the whref section, picture whsites); dscan and wormhole-mapper pages now show the dscan and chain pictures. Sitemap 107 entries.
- README*.md (7): 4.7.2 news instead of 4.5.0, the route and assets bullets extended, a new wormhole sites bullet, the utility bullet mentions the nine steps, a second picture row (whsites, gank), the sheet in Data sources, the sleeper file in the privacy table.
- Checked: node --test 'tests/*.test.js' 564 pass; check-release passes; a Pages build from the working tree (pages.yml Site step) passed check_site.py; in Chromium the built About shows 16 tiles with no broken pictures in ko and en, the guide shows the new section and pictures, the feature pages build (their pictures use the live URL, so they appear after deploy).
- Seen, not changed (app code, would need a release): on the D-scan page (/d/) ship names stay in English in every language, while the in-app card shows them in the screen language (로키, プロテウス). The guide's D-scan tip says names follow the screen language.
- The root site repository (catseye-eve.github.io) has no version-specific text; nothing changed there.

### 2026-12-20 — Claude — 4.7.3: smartbomb and bubble camp warnings on routes (branch claude/amazing-carson-lyuoks → main)
- Owner: "경로에 스마트밤 여러개로 죽이는거 셔틀로 가다가도 아바존같은데서 캡슐 다 갈릴수도 있거든? / 이거 맛밤게캠 이라고 부르는데 경로 딱 찍었는데 이게 있으면 버블게캠있다고 알려주는 뭔가 그런게 있으면 좋을거같은데". Asked whether to ship it this week; owner chose "Ship this week". 4.7.2 had gone out the same day, so this is an owner exception to the weekly cadence like 4.7.0–4.7.2.
- Only this change ships. The opponent analysis prototype (app/opintel.js, d-scan/local intel "분석") stays on the branch claude/amazing-carson-lyuoks, unreleased; the feature commit was cherry-picked onto main without it.
- app/killfeed.js: gate rows get flag 4 when an attacker's weapon_type_id is in the Smart Bomb group (72; the 138 type ids from ESI /latest/universe/groups/72/ in SMARTBOMBS). Rows stored before have no flag 4.
- app/map.js:
  - gateSummary counts smartbomb kills (sb, sbLast); one smartbomb gate kill makes that gate red for 30 min.
  - campOf adds sb (newest smartbomb gate kill in the hour) and bubble (a red camp with an interdictor/HIC on its kills).
  - routeCamps: a "스마트밤 게캠" line (route systems with a smartbomb gate kill in the hour, with its age, and a note to go around) and a "버블 게캠" line (red camps with bubbles); the camp list tags systems 스마트밤/버블 (campKinds).
  - The same words in the route squares' tooltips, copied route text, the system card's gate lines and the map tag ("게캠 · 스마트밤").
- app/i18n.js: gc.sb, gc.sbRoute, gc.sbNote, gc.bubbleRoute, gc.bubbleNote (7 languages). app/map.css: .gc-tag, .gc-kind. Guides (7 languages): a "Smartbombs and bubbles" bullet in Gate camps and ganks, after Amber.
- tests/smartbomb-camp.test.js: the flag from a fake R2Z2 file, the 30-minute rule, route texts in 7 languages.
- Version 4.7.3 (patch) with 7-language notes. Shell unchanged, so 4.6.x–4.7.2 apps get a web pack.
- Checked before shipping: node --test 'tests/*.test.js' 567 pass; bump_version --check (4.7.3 everywhere); check-release passes; discord-release, version, release-notes, release-policy and pack tests 30 pass; the English announcement preview; a Pages build of the Site step (split text, minified, check_site.py with 107 sitemap entries); Chromium on that build with a fake gate feed through Ahbazon (Hykkota → Shera) in ko and en: both camp lines with notes, the camp list tags, the route square tooltip, no page errors.
- Shipped: main fast-forwarded f66343f → 5ec6e27 at about 18:51 UTC.
  - Runs on 5ec6e27 all succeeded: desktop 50665713215 (windows, mac, linux, site-notice, discord: "Discord announcement sent for v4.7.3", once), web 50665713074 and the site-notice rebuild 50666241229, tests 50665713054.
  - Release v4.7.3, published 18:56:14 UTC, has 14 assets (installers, web pack/json/sig, SHA256SUMS and signatures; same set as 4.7.2).
  - Pages serves version.js 4.7.3 and patches.json starts with 4.7.3. `node tools/live-check.js`: every source ok.
  - The real updater in Node, posing as a 4.7.2 Windows portable app (shell api 1), against the live release: newer true, pack true, auto true, 7858627 bytes. 4.6.x–4.7.2 apps take it in the app.
- Opponent analysis and the notable-pilot research stay off main (the research is in the private repository CatsEye-EVE/catseye-research).

### 2026-12-22 — Claude — 4.7.4 hotfix: rigs out of the gank drop, CONCORD arrival choice (branch fix/gank-rigs-concord → main)
- Owner, after a Reddit comment ("'expected drop' including fitted rigs", "CONCORD reaction times were too optimistic"): "리그가 떨어지면안되지", "실제로는 콩코드가 1~2초 정도 일찍 온다는 느낌", then "4.7.4 로 핫픽스 해주고, 작업이력 남겨놔 그래야 5.0.0 지금 작업중인거에서 클로드코드가 발견할 테니까". Owner exception to the weekly cadence; the notes say urgent fix.
- Release commit c783ad6 on top of main 0df850b (fix + version + patches.json in one commit). Files: app/gank.js, app/i18n.js, tests/gank.test.js, data/patches.json, version files.
- app/gank.js:
  - `rigTest(I)`: a type is a rig when any ancestor of its market group in data/items.js (WC_ITEMS.g/t) is 1111 "Rigs" (ship and structure rigs). Cached on `I._rig`. data/tank.js holds only rigs with tank/damage effects, so it cannot tell rigs apart.
  - `worth(p, price, T, I)` gains `rigs` (ISK of fitted rigs, also still inside `mods`). I defaults to `window.WC_ITEMS`.
  - `assess(..., boost, opt)` takes `opt = {items, early}`. Loot is now `(mods - rigs + cargo) / 2`. The fit value line (hull + mods) still includes rigs, since the owner loses them. Without `opt.items` (and no window.WC_ITEMS) nothing counts as a rig, as before.
  - `EARLY = [0, 1, 2]`, `concordSecs(t, early)` = wiki seconds minus 0/1/2 (never below 1). Each band's `t` (CONCORD column, ships needed, wrecking-shot luck, repairs) uses it. SECS keeps the EVE University wiki values.
  - Page: a "콩코드 도착 / CONCORD arrival" select (`#gkConcord`, options 위키 기준 / 1초 일찍 / 2초 일찍) between security status and boosters. New saved key `gankConcord` ('0' | '1' | '2', default 0), next to gankFit, gankCargo, gankSec, gankBoost.
  - Exports: rigTest, concordSecs, EARLY.
- app/i18n.js: new gr.concordL, gr.concordO.0/1/2; gr.val says hull and rigs are left out of the drop; gr.note says rigs never drop and points to the CONCORD choice (7 languages).
- tests/gank.test.js: three tests (rigs counted in the fit, not in the drop; band times and ships with 2 s early; the new words in 7 languages and the saved key). `node --test 'tests/*.test.js'` 570 pass; bump_version --check 4.7.4 everywhere; check-release passes; discord/version/release/pack tests 38 pass; English announcement previewed. Shell files unchanged, so 4.6.x–4.7.3 apps take the web pack. Not checked in a browser (no browser in that workspace).
- For 5.0.0: merge or cherry-pick c783ad6 onto the 5.0.0 branch. If gank.js changed there, keep the three pieces: loot subtracts `w.rigs`, bands go through `concordSecs(b.t, opt.early)`, and draw() passes `{ items: root.WC_ITEMS, early: concordEarly() }` to assess. Keep the 4.7.4 entry in data/patches.json below the 5.0.0 entry.

### 2026-12-22 — Claude — 4.7.5: CONCORD pulled choice (+5 s) in the gank check (branch fix/gank-concord-pull → main)
- Owner: "-1 , -2 초 에 이어 +5초 풀링 기능도 넣어야겠다", then "4.7.5로 내줘". Owner exception to the weekly cadence, right after the 4.7.4 hotfix (main 4404f6e).
- Release commit e283c67 on main 4404f6e. Files: app/gank.js, app/i18n.js, tests/gank.test.js, data/patches.json, version files.
- app/gank.js: `EARLY = [0, 1, 2, -5]`; -5 means CONCORD was pulled to another grid in the system first and lands about 5 s later (`concordSecs(t, -5)` = t + 5). `earlyKey(k)` maps -5 to the word key `pull`. Saved key `gankConcord` can now be '-5'; older values still load.
- +5 s is a rough figure: no exact pull delay is published. gr.concordO.pull ("풀링 +5초 (대략)", "Pulled, about +5 s", 7 languages) and gr.note say so.
- Tests: one more in tests/gank.test.js (band times 24/19/15/12/11 s, never more ships than the wiki times). 571 pass; bump_version --check 4.7.5; check-release passes; discord/version/release/pack tests pass; English announcement previewed. Shell unchanged (web pack). Not checked in a browser.
- For 5.0.0: take c783ad6 (4.7.4) and e283c67 (4.7.5) together; keep `earlyKey` in setLang and both entries in data/patches.json below 5.0.0.

### 2026-12-22 — Claude — 4.7.6: gank check security bands end at 0.9 (branch fix/gank-no-1-0 → main)
- Reddit comment: "it lists 0.9-1.0, but I think 1.0 is only Exordium now where PVP isn't allowed". Owner: the "0.9 · 1.0" label came from the old 1.0 New Caldari; "이것도 고쳐줘". Built on main 54c525c (4.7.5).
- Release commit a1be9a9. app/gank.js: the band table row shows b.k as is (no "0.9 · 1.0"); `span()` (headline "0.7~0.9", now exported as span) no longer turns 0.9 into 1.0. SECS unchanged (0.5–0.9). No i18n words carried 1.0. Guide pictures (assets/guide gank) still show the old "0.9 · 1.0" row until the next picture refresh.
- tests/gank.test.js: one test (bands, span, no 1.0 label). 572 pass; bump_version --check 4.7.6; check-release passes. Not checked in a browser.
- For 5.0.0: take c783ad6, e283c67 and a1be9a9 together.

### 2026-12-22 — Claude — 4.7.7: align time and insta-warp warning in the gank check (branch feat/gank-align → main)
- Reddit comment (xiangkunwan): a sub-2 s Atron with 96M cargo reads "Juicy prey" in 0.5 but never got caught passing Uedama with 100M+. Owner: "정렬 시간 경고도 넣어줘". Built on main 620b049 (4.7.6).
- Release commit f479427. app/gank.js: `alignOf(T, fit)` = ln 4 × mass × agility / 10^6 s from the dogma engine (skills V, modules, rigs, implants if pasted), with propulsion modules (group 46) set off. Returns {secs, ticks (rounded up to whole server ticks), insta (secs ≤ 2.00)} or null when the data has no mass/agility. `assess()` adds `align`; draw() shows "정렬 x초 (서버 틱으로 y초)" under the value line and, for insta-warp ships, an amber note (gr.align, gr.insta, 7 languages; map.css .gk-align, .gk-insta).
- Threshold source: EVE University "Instant align" — align ≤ 2.00 s aligns instantly, align times round up to whole seconds, and lock-and-tackle takes at least two server ticks; the same page says insta-lockers catch insta-warp interceptors at gate camps.
- Verdict unchanged on purpose: insta-lock ships, smartbombs (4.7.3 camp warnings) and bumping still catch such ships, and the verdict answers "worth it if caught". The note says the result may overstate the danger.
- Data: tools/build_tank.py SEED gains 'mass', 'agility' (and everything that modifies them). The workspace could not reach developers.eveonline.com (proxy 403), so the committed data/tank.js was extended from ESI instead: tools/sde/esi_mirror.py mirrors categories 6/7/8/16/20/32 from ESI into an SDE-shaped zip; build_tank.py on it reproduced the committed file's 5366 types (all present), and tools/sde/merge_align_esi.py added only the new chain (24 attributes, 47 effects, 35 types) to the committed copy. ESI modifiers have no group/skill ids: plate mass bonuses → group 329, T3 propulsion subsystem skills → 957, Thukker/Christmas implant sets → 300/1730; the interdictor massAddition bonus (8095) and the HIC WDFG bonus (6166) were left out (prop-module/active only). Checked: Atron 1,050,000 kg × 2.8 × 0.75 × 0.9 → 2.75 s; nanofibers + inertial stabilizer + 3 LFNJ → 1.08 s; a 200mm plate adds mass; MWD ignored; Obelisk 41 s.
- The Pages build reruns build_tank.py on the real SDE (pages.yml) and replaces the site's tank.js with the exact chain. The desktop pack takes the committed copy, so the next time someone can reach the SDE, run `python3 tools/build_tank.py --sde sde.zip` and commit data/tank.js; tools/sde is then only a fallback.
- Tests: two in tests/gank.test.js (align numbers, insta flag, prop off, no data → null, verdict unchanged; 7-language words, SEED). 574 pass; bump_version --check 4.7.7; check-release passes. A stub-DOM run of the page showed the align line, the warning and the CONCORD labels; not checked in a real browser.
- For 5.0.0: take f479427 with c783ad6, e283c67, a1be9a9; keep data/tank.js from the newest real-SDE build if 5.0.0 rebuilt it (mass/agility must be in it).

### 2026-12-21 — Map presets, risk estimates and optional private reads (weekly candidate)
- Branch work/pilot-safety-20261221 from fba1c05. First batch 75fb41c and the follow-up carrying this entry. No main change, deployment, billing or announcement. 4.8.0 is a candidate. Reconcile with the latest main/tag and update the release date before merging.
- app/map.js, gank.js, sso.js, mktview.js, assets.js, map.html, i18n and guides: six role presets, 15/30 FPS limits, dictor participation timestamps, incomplete pricing handling, device sign-out, webhook removal, per-pilot extra scopes, optional killmail and market reads, bounded order retries and shared price lookups.
- Seven READMEs now follow data/patches.json via node tools/sync-readmes.js. Version files, tests, CONTRIBUTING.md and docs/ACTION_PLAN.ko.md updated. No desktop shell change.
- 75fb41c passed GitHub tests (575), package checks and desktop smoke on Ubuntu and Windows (run 50687598431). Follow-up passed the local 145-test subset and version/README checks. English announcement previewed only. Check the new branch run before merging.
- Next: use the checklist in docs/ACTION_PLAN.ko.md for actual phone/desktop UI, live permission transitions with test accounts, storage migration and performance measurement. No local Chromium executable was available for the UI check.

### 2026-12-21 — Claude — Closed and old chain signatures, folded into the 5.0.0 candidate (this branch)
- Community feedback (Discord DM): the Chain tab never drops expired signatures; suggestion: treat signatures over 24 h as expired and ask. Owner: wormhole signatures closed after 48 h, link rules unchanged (48 h, EOL 4 h, super EOL 1 h), do not delete closed signatures but only cut the link so players keep the history ("지우지는 말고 연결만 끊자"), and ship it with the next weekly release instead of its own version and announcement ("B로"). So this is part of 5.0.0; no 4.7.4. Branch claude/busy-turing-vcfeby holds the earlier 4.7.4 candidate of the same change: superseded, do not merge it.
- The link rules already existed (closesAt, expire). A full scanner paste already replaced a system's list; signatures stayed when only new lines were pasted, and a closed link's signatures stayed unmarked.
- app/chain.js:
  - foundAt: a link counts its time from the earlier of its own or its signatures' first sighting; closeTime is used by expire() and the link panel.
  - closedSigs + markClosed + closeSigs inside expire(): wormhole signatures 48 h after first seen (x = first seen + 48 h) and the closing links' own signatures (x = the link's close time) get `x` and stay in the list; only the link goes. The same rule gives the same data on every device, and closeSigs writes the lists into `last`, so stamp() gives them no new time and a member's newer paste still wins in a room. clean() keeps `x`; a fresh scanner paste (mergeSigs) drops it. A closed signature is not offered for a link. Rows: ID struck through, "Closed" tag, closed time on hover.
  - oldSigs: first seen 24 h ago or more, no link points at it, not closed. Rows dimmed with "N h ago"; a note and button in the system panel (act clroldsig) and a toolbar button "Clear N signatures older than 24 h" (#chOldBox, refreshed by render() and the 30 s tick; first in the phone toolbar row). Clearing is the player's choice, kept in undo, stamped as a change so it reaches the room; dropSigs leaves an emptied list as [] with its time so an older room list does not come back.
- app/i18n.js: ch.sigOld, ch.sigOldClr, ch.sigOldBar, ch.sigOldTip, ch.sigOldDone, ch.sigAge, ch.sigClosed, ch.sigClosedAt (7 languages). app/map.css: dimmed and closed rows, tags. Guides (7): one sentence after the paste sentence in the Chain section. data/patches.json: a fifth 5.0.0 bullet "Chain: …" in 7 languages; READMEs re-synced with node tools/sync-readmes.js.
- tests/chain-sig-age.test.js (8). Checked on this branch: node --test 'tests/*.test.js' 589 pass; bump_version --check; check-release passes for 5.0.0; Chromium on the source with a seeded chain in ko and en: a 49 h wormhole signature and an EOL link's signature (marked 5 h before) stay marked closed while the link goes, list time unchanged, 4 unclosed old signatures offered, cleared and undone, no page errors. Earlier on the 4.7.4 candidate: the Pages Site step (check_site.py, 107 sitemap entries) and a 390×844 phone check.
- Not checked: a live room with two devices, the desktop app, real scanner pastes in game.

### 2026-12-21 — Single 5.0.0 candidate, feature consent, room privacy and session storage
- The owner requested one 5.0.0 release after the whole plan. The unpublished 4.8.0 entry was replaced. Main is still fba1c05 (4.7.3). No release, publication, billing or message sent. Keep the major approval trailer on the version-changing commit when merging.
- d2ff455 adds CI Chrome checks. b07b009 sets the version and changes sso/map/pi/market/chain to ask per feature. a06c4b6 is preserved, including the chain signature changes and patch bullet.
- 4a9b4ac and 8f27b1d add visit-specific consent, late poll guards, the Settings privacy section, matching consent tests and the action plan. 0ca494a keeps new web login and room credentials in sessionStorage, preserves existing logins until sign-out, checks room token scope and pilot identity, updates seven locales, guides, release notes and READMEs.
- CI run 50718233951 on 0ca494a passed all 594 Node tests including Chrome plus Windows/Ubuntu desktop smoke. Version and README checks, seven-language patch check and exact v5.0.0 English announcement preview passed. Latest application release tag checked against v4.7.3. This partial local checkout lacks tag history, so run check-release again in the full checkout before shipping.
- This documentation batch records the interim comparison in docs/PROGRESS_5.0.ko.md and adds tools/bench-route.js. The 800 search samples exclude rendering and feeds. No end-to-end speedup inferred.
- Next follow docs/ACTION_PLAN.ko.md. Real two-pilot login and room transitions, OS-backed desktop storage, restored tabs, signed installs, live feeds, sustained 12-client loads, product and operational tasks remain. After release verify Pages, downloads and announcements, then audit GitHub main/About and all site About/Tools pages before final scoring.

### 2026-12-21 — Desktop credential protection, first-use PI and privacy controls
- fb76e1d changes desktop-map main/preload, adds credentials.js and bumps the shell API to 2. Ship the full desktop builds for 5.0.0. Do not distribute this web pack to shell 1. app/sso.js and map.js use the protected store for desktop logins, room passes and Discord webhooks. Unsupported systems keep new records in memory. CI 50724681544 passed 600 Node tests. The real Windows check used protected storage and Ubuntu exercised memory fallback, both with isolated dummy data.
- fea589d defers PI startup, preserves offline warming and adds a retry. Browser measurements use a local server, not telemetry. The first run hit a Chrome profile cleanup race. e54b8d9 fixed cleanup and added browser restore and backup coverage. CI 50725303982 passed all 603 Node tests and both desktop jobs.
- This batch stops the counter's farewell ID on explicit opt-out, adds retention guidance to Settings, updates seven locales, README summaries, tests/online.test.js, the action plan and interim report. Local online suite passed 8/8. Verify the branch CI before release. No main merge, release or external announcement.
- Still to test on real devices: 4.7.3 to 5.0.0 profile migration and offline use, macOS Keychain and Linux keyring, two real EVE accounts, code signing and sustained multi-client load. Next separate market/fight startup carefully, keeping alerts and deep links working, and review provider caching. See docs/ACTION_PLAN.ko.md.

### 2026-12-21 — Market and combat log startup, market expiry and wormhole refresh
- The previous candidate 7694522 passed all 604 tests in run 50725706660. 2495453 defers the Market and combat log scripts in map.html and app/map.js. app/mktview.js retries item and language data. Keep the offline template URLs, manual and authorized order monitors, shared reports, asset links and banner placement. New Chrome tests simulate 503 responses. Three source checks still expected the old synchronous calls.
- 7de3c5c updates those checks and exercises the banner in Chrome. app/mkt.js honors cache deadlines across order pages and restored history, shares pending calls and bounds completed entries. tests/market-expiry.test.js covers expiry, storage restrictions, failures and eviction. The Chrome timing pair timed out once in run 50728776797.
- 60e52d5 updates app/live.js, app/map.js and app/i18n.js. A failed or skipped Scout refresh no longer gives an old list a live label. Expiring links invalidate routes. Public GETs honor Retry-After. tests/scout-refresh.test.js covers these cases. tests/map-latency.test.js keeps all 10 pairs and 20 route samples, reduces Chrome backgrounding, records the pair on timeout and allows 25 seconds per pair. Seven-language notes and READMEs synchronized across these commits.
- Run 50729168574 passed 615/615 including Chrome, plus Ubuntu and Windows desktop smoke. Local partial suite 223 passed, two Chrome checks skipped locally. Version consistency, patch notes and announcement preview checked. Verified v4.7.3 and the b07b009 approval trailer via GitHub. Run check-release with full tag history before shipping. No main push or publication.
- Updated docs/ACTION_PLAN.ko.md and docs/PROGRESS_5.0.ko.md with results and limitations. Next test partial ESI failures, kill feed reconnects, desktop migration and offline restarts, long-idle access and 6-hour load. Live pilot alerts and real provider responses remain unverified. Keep the single 5.0.0 plan and perform the public page audit after release.

### 2026-12-21 — Partial ESI refresh and kill feed recovery
- 2f54b7a isolates five ESI layers in app/live.js, preserves timestamps for kills and jumps separately and maps old alliance indices back through IDs. app/map.js and app/i18n.js identify stale layers in the header and freshness popup. app/killfeed.js limits the whole response to 20 seconds and releases reader slots after failures. The seven release summaries and English v5.0.0 announcement preview were checked. No publication.
- tests/live-partial.test.js and tests/killfeed-recovery.test.js add nine offline scenarios. Local partial suite passed 232 with two Chrome skips. CI run 50762902934 passed 624/624 including Chrome and both desktop jobs succeeded. The following test update exercises the traffic outage and recovery in tests/map-browser.test.js at both widths. See docs/ACTION_PLAN.ko.md and docs/PROGRESS_5.0.ko.md for evidence and limits.
- Next test 4.7.3 profile migration and inactivity, map modularization, sustained multi-client load, real alert delivery and feed handover between tabs. Long outages can exceed backfill limits. Keep the 5.0.0 candidate on the work branch until the full plan is complete.

### 2026-12-21 — Optional inactivity sign-out and desktop migration checks
- Keep the existing free feature set in 5.0.0. Limit the release, README, announcements, About, Tools and guides to features actually shipping. Later business plans are outside the release scope and are not release gates. Updated docs/ACTION_PLAN.ko.md and docs/PROGRESS_5.0.ko.md accordingly.
- ad2360a adds optional 30/60/90 day sign-out (default off) in app/sso.js, app/map.js, app/i18n.js and seven-language release summaries. Input in this profile counts, background refresh does not. The desktop main.js changes were confined to isolated smoke fixtures, so the shell checksum was refreshed with --write and API 2 is unchanged.
- Run 50765485382 passed 630/630, Windows protected storage and Ubuntu memory mode with 4.7.3-shaped profiles. tests/desktop-credentials.test.js, ledger.test.js and scope-stale.test.js check migration, sign-out and backup boundaries. Version sync and the English v5.0.0 preview passed. No release, main push or announcement.
- Additional restoration check reproduced a stale pilot notification before a changed inactivity policy was applied. app/sso.js now checks before notifying; tests/scope-stale.test.js passes the previously failing case. tests/map-browser.test.js covers cancellation and an expired restored session. Local partial suite 239 passed, two Chrome checks deferred to CI.
- Still needed: actual full installer upgrades and reauthentication, macOS and Linux keyrings, multi-client load, map modularization and remaining plan items. Verify tagged history before release.

### 2026-12-21 — Map geometry and desktop load measurements

- On work/pilot-safety-20261221, 14cc7ae extracts viewport projection, gate paths, hit testing and label placement to app/viewport.js. Recreate the viewport if system coordinates, data order or the gate array ever change. The current frame is mutable and only valid until the next projection. Keep the chain model active for expiry, routing, movement and shared state even when its UI is hidden.
- Run 50769606772 passed 636 tests, including Chrome canvas checks, and both desktop jobs. Run node tools/bench-viewport.js to compare geometry and pointer reads. Stable cameras built 1 gate path for 120 strokes. Timings vary between runners. The cold p95 increased by 63 ms in this pair. No CPU or game FPS gain has been established.
- 56af934 adds tools/measure-desktop.ps1 for local opt-in measurements outside the app. See docs/PROGRESS_5.0.ko.md for steps and missing evidence. Next: layer and route UI separation, offline restarts, real 6h/12-client runs, feed recovery and multi-tab checks. Retain the single 5.0.0 candidate. Verify full tagged history and refresh the English preview again before release.

### 2026-12-21 — Route display and gate warnings

- On work/pilot-safety-20261221, 04d389d moves canvas lines and alert markers into app/route-layers.js and route details into app/route-view.js. Per-visit labels follow the router's folded Thera legs. Only gate legs add destinations to the per-system set. No change to pathfinding. The first CI run caught an obsolete comment-based draw-order test, now checking actual calls in paint().
- 12a65cc moves time windows and distance checks into app/gate-risk.js. The 15-minute test needs four distinct pilots on one kill. Gate and gank caches depend on gcFeed replacing the input arrays and loadGates rebuilding the evaluator when positions arrive. Keep all three page scripts in map.html, prepare-web.js and the desktop build paths.
- Local checks passed 261 with 4 environment skips. CI 50817172364 ran 653 tests including Chrome and PowerShell with zero skips. Seven-language notes and README summaries synced, version and English announcement preview checked. See docs/PROGRESS_5.0.ko.md for the route and time-window comparisons. Continue with live intel and other layers, feed recovery and multi-tab checks. Real accounts, sustained 12-client load and release checks with tagged history are still pending.

### 2026-12-21 — Shared kill feed and live intel

- On work/pilot-safety-20261221, eb15bde moves gate, gank, militia, CRAB and roaming group calculations to app/live-intel.js. Keep the script registered in map.html, desktop-map/scripts/prepare-web.js and the desktop workflow. app/map.js now uses one pruned feed snapshot per refresh. Running node tools/bench-live-intel.js on the bundled gate graph returned the same distances and order for 500 simulated cases with 68,175 adjacency reads instead of 228,219. This measures graph lookups only.
- app/killfeed.js now restores 11–14 field combat rows, cancels in-flight reads on pagehide and ignores responses from the previous owner. Run 50820817522 exposed two early snapshot writes in error handling. 3631a81 keeps the large snapshot on the 30-second schedule with a flush on handoff and shares retry deadlines in the lease. If storage is blocked, an individual page retains its own cooldown but cannot coordinate other tabs.
- Local tests passed 278 with 5 environment skips. Run 50821680029 passed 668 with no skips, plus Ubuntu and Windows desktop smoke tests. tests/killfeed-browser.test.js uses two same-origin Chrome frames and mock responses. Continue other map overlays, character changes, alerts and stale data checks. Test real outages, offline restarts, mobile suspension and a 12-client soak separately. Keep the single 5.0.0 candidate and verify tagged history before release.

### 2026-12-21 — Map overlays and nearby warnings

- On work/pilot-safety-20261221, 2e5e440 separates territory, Pochven, sovereignty battles, incursions, assets, wormholes, jumps and pilot markers into app/map-layers.js. Keep it and app/pilot-watch.js registered in map.html, prepare-web.js and the desktop workflow. A one-off mock canvas comparison against f373585 matched 50,208 drawing calls and style writes across 384 scenarios. See tests/map-layers.test.js for persistent regression checks.
- app/pilot-watch.js and app/map.js coalesce foreground reads and drop late responses after pilot or scope changes. Nearby warnings keep the feed active without the kill layer. A pilot with location access needs a known gate system. Otherwise alerts pause, with the reason shown in seven languages. Without location access the route start is used. The hidden map uses the last confirmed position for alerts. Chain tracking polls independently. The displayed time is the client check time, not the server observation time.
- tests/pilot-watch.test.js covers the polling and radar logic. d8a712a and c932394 exercise real Chrome controls with two simulated pilots in tests/map-browser.test.js. Log both out together so removing one does not trigger another poll for the remaining pilot. 0febcc1 isolates the map by turning off automatic chain tracking for the reload fixture. The fixture checks the three expected reads explicitly. Run 50828574913 passed all 678 tests and both desktop jobs.
- 50d8c82 clears shared positions on disabled tracking, revoked access and failed polls in app/chain.js. tests/chain-location.test.js uses a fake room and confirms that recovery does not infer a crossing from a missing observation. Local checks passed 292 with 5 environment skips. Run 50829046718 passed 682 with no skips and both desktop jobs. Version, seven README summaries and English preview checked. Next verify feed outage recovery, stale times, alert suppression and delivery, then split FW and fight overlays. Real pilots, room transport, mobile suspension and long load tests remain open. Keep a single 5.0.0 candidate and verify full tag history before release.

### 2026-12-22 — Kill feed coverage, recovery and combat overlays

- 7f696a5 on work/pilot-safety-20261221 separates the last HTTP answer from the confirmed feed head in app/killfeed.js. Only a forward 404 certifies checkedAt and checkedSeq. Compute coverage from the contiguous range containing that sequence. Legacy checkpoints require confirmation. The 90 s stale threshold allows 30 s idle polling, 30 s sharing, a 20 s timeout and margin. app/map.js and app/route-view.js use the same status. Require 30 minutes of continuous coverage before reporting no detected threats on a route.
- app/intel-alerts.js handles bookmark transitions, recent kill IDs, tracking and fight thresholds. It keeps page-local state. It is loaded by map.html and included in both desktop input lists. app/map-layers.js now draws militia, battles and trails. tests/map-browser.test.js checks delayed route and freshness indicators in Chrome. Tests use simulated outages and no external notification delivery.
- Run 50905829751 caught a legacy fight-report fixture that provided only the last HTTP response time. 3e04168 updates tests/zk-limit.test.js to require the confirmed head through the 10-minute reporting margin, including a negative boundary case one millisecond short and a missing timestamp. Local suite passed 311 with 5 environment skips. Seven-language summaries, version and English preview checked.
- Run 50906285315 passed 694 tests with no skips, plus Windows and Ubuntu desktop jobs. Next isolate alert delivery and refresh scheduling, test cross-tab duplicate notifications, offline restarts and real device suspension. Actual provider delays, OS and Discord delivery, sustained load and checks against full tagged history remain open for the single 5.0.0 candidate.

### 2026-12-22 — Shared alert dispatch and offline map refresh

- 940e357 on work/pilot-safety-20261221 routes external notifications through app/alert-delivery.js. Each map retains its local list. Web Locks serialize same-origin attempts for each channel. The bounded shared record uses a digest, timestamp and channel bits. The 90 s window allows three feed sharing periods. No webhook or message text is written to that record. Shared suppression is best effort without locks or usable storage. A dispatch attempt does not confirm OS or Discord receipt.
- app/map.js supplies event types and kill IDs. app/mktview.js distinguishes changed prices. app/refresh-schedule.js coalesces timers, reconnect and visibility events, invalidates responses after disconnection, and preserves explicit retry. Seven-language offline and cached labels live in app/i18n.js. Commit a new web pack hash only after successful merge. Both modules are included in map.html, the desktop input list and the build workflow. Version, README summaries and English preview checked for the single 5.0.0 candidate.
- tests/alert-delivery.test.js and tests/refresh-schedule.test.js add 12 cases. tests/killfeed-browser.test.js uses two same-origin Chrome frames and mock dispatch. tests/map-browser.test.js simulates an offline reload and partial recovery at desktop and phone widths. Run 50909148092 passed 704 of 706 and both desktop jobs. a9f43ef changes tests/fight-alert.test.js to exercise notification clicks and defers phone layout writes in app/map.js to avoid changing grid height during ResizeObserver delivery.
- The local run passed 331 with 5 environment skips after including the eight existing fight tests. Run 50909600686 passed all 706 with no skips and both Windows and Ubuntu desktop jobs. Next isolate settings and update handling and test preference retention, failed checks and recovery. Still verify real notifications, mobile suspension, installed offline restarts, prolonged load and full tag history before release.

### 2026-12-22 — Map preferences and desktop update recovery

- 2e0a91d on work/pilot-safety-20261221 moves map display presets, validation and layer visibility into app/map-settings.js. app/map.js still applies the UI and preserves existing storage keys. Reject non-boolean layer flags and malformed docking preferences. Show a seven-language warning from app/i18n.js until every failed display write has succeeded. Existing login, alert and route data remain separate.
- app/update-controller.js shares manual and background checks and rechecks release metadata when retrying a failed download. A changed version or download type requires another click. Automatic installs request packs only. The desktop shell still verifies files and handles rollback. Both modules are in map.html, desktop-map/scripts/prepare-web.js and .github/workflows/build.yml. The seven patch summaries and English preview were checked for the single 5.0.0 candidate.
- tests/map-settings.test.js and tests/update-controller.test.js add 12 cases. tests/pack.test.js and tests/map-controls.test.js exercise the extracted modules. tests/map-browser.test.js simulates storage quota failures and a malformed profile. Run 50912136209 passed 713 of 718 and both desktop jobs. Five tests looked for expressions at their former source locations. 7aae7ae changes tests/incursions.test.js, tests/mobile-ux.test.js and tests/wh-panel.test.js to check request decisions, menu preferences and wormhole restore behavior.
- Local suite passed 381 with 5 Chrome and PowerShell skips. Run 50912620452 passed 718 with no skips and the Ubuntu and Windows desktop jobs. Next verify route warnings, copied text and missing cargo prices across seven languages, then first-visit guidance and recovery of existing preferences. Installed 4.7.3 upgrades, credential recovery, actual offline restarts, notification receipt, sustained load, signing and full tag history remain open.

### 2026-12-22 — Copied route evidence, unpriced cargo and starting guides

- 1970a0a on work/pilot-safety-20261221 shares the hot gate observation time between app/route-view.js and app/map.js. Copied routes include feed warnings, the Dictor/HIC participation time in EVE time and the limits of killmail evidence. A smartbomb sighting alone does not label the system a camp. app/gank.js withholds ratings for unpriced abyssal cargo and invalid quantities. app/i18n.js explains partial totals.
- about.html and app/about.js link three tasks to localized guides without applying an example route. tests/welcome.test.js checks language changes and saved settings. tests/gank.test.js and tests/route-view.test.js compare complete and incomplete inputs and seven localized outputs. tests/map-browser.test.js verifies zoom controls and intercepts clipboard writes in Chrome with simulated sightings.
- Local suite passed 384 with 5 environment skips. Run 50915085640 passed 721 with no skips plus both Ubuntu and Windows desktop jobs. Seven README summaries, version and announcement preview checked. Device clipboard and layout checks, native review and first-time user timing remain open. Next integrate a hauling report using existing route, fitting and price data, then review multi-character workflows. Keep the single 5.0.0 candidate on the work branch pending the remaining release checks.

### 2026-12-22 — Hauling report in Utility

- On work/pilot-safety-20261221, app/haul-report.js adds the haul page to Utility. build() is plain arithmetic and takes everything from its caller; tripApi() in app/map.js supplies routes, camps, the feed state and hourly kills by system id. The script loads on first use through the haulSource template and LAZY in app/util.js, which now also covers the PI calculator. It is registered in map.html, prepare-web.js and the desktop workflow.
- Hold rules: no all-clear unless the feed is on, current and has 30 minutes of unbroken coverage. Unpriced, unknown or shipless fits withhold the loss and the gank verdict. Hours are compared only when at least half of a route's systems are known. Every hold is listed with its reason. WCGank.evaluate() in app/gank.js shares the gank page's own pricing and settings, so both pages give the same verdict.
- Inputs are saved as haulTrip and trips as haulTrips (100 at most), both on this device and in the existing backup. Item numbers and system numbers are the only values sent out. A courier's loss uses the collateral when entered, otherwise the cargo value.
- tests/haul-report.test.js adds 12 cases and tests/haul-browser.test.js exercises the page in Chrome at desktop and phone widths with mock prices and feed. The local run passed 732 of 734 with no failures and 2 environment skips. Fuel, the way back and time to sell are not modelled. Next: pilot overview, compact route window and backup checks.

### 2026-12-22 — Pilot overview, small route window, alert channels and backups

- app/pilots.js (WCPilots) reads every signed-in character for the sign-in window and the small window, three at a time, and only while one of them is open. Each row has its own state: expired login, nothing allowed, refused, failed, online or offline. app/pilot-watch.js still polls the map's own character.
- app/compact.js (WCCompact) draws the route, the next danger and the characters into a small window. The map page writes its DOM, so it loads no scripts and closes with the page. Chrome and Edge use document picture-in-picture, the desktop app its own always-on-top window, other browsers a plain popup. While it is open the kill feed and character reads continue behind a covered page.
- desktop-map/main.js allows one child window: frame name catseyeRoute, about:blank, opened by our own page. Its saved place is moved onto a connected monitor. This is a shell change, so shell.json is at api 3. The child has no preload bridge (checked in Electron 45.7.0).
- alertWays switches device and Discord delivery off per alert kind; nothing stored means everything is sent. LOCAL in app/ledger.js now covers bookmarks, avoided systems and alert settings. A new save() key must be added to LOCAL or to LEFT_OUT in tests/ledger.test.js.
- asTrend() in app/mktview.js leaves recently added characters out of the net worth line instead of dropping every earlier day.
- Local run: 758 of 760 passed, no failures, 2 environment skips. Electron was driven under xvfb and picture-in-picture in headed Chromium with mock characters. Real accounts, Windows and macOS window behaviour and a real monitor change are not verified. Request interception in Playwright holds back a popup's stylesheets, so do not use it when checking this window. Next: wormhole chain, capitals and 3D replay.

### 2026-12-22 — Chain merging, capitals, region risk and the 3D replay

- app/chain.js keeps an edit time per group of fields (f on nodes and links; NODE_G, LINK_G). Merges must give the same result in any order: on equal times the larger value wins, and a deletion beats an edit. load() and imports go through clean() and capTimes(). Rooms more than five minutes apart by clock are not merged.
- Undo steps carry what they changed and when; undoInto() leaves later edits alone. Steps saved by older versions still restore the whole chain.
- app/fatigue.js (WCFatigue.plan) is minutes only and has no DOM. The ship share of the distance is SHIPS[].fat in app/map.js. ESI has no jump activation timer, so waitLeft() gives the longest it can still be.
- supers() in app/map.js: supercarriers and titans dock only where the pilot marked a system. Use dockKind()/dockText() for every docking label.
- app/risk-trend.js compares ESI's last hour with up to 24 earlier hours this device saw (regHist). It says nothing with fewer than three hours or data older than about two hours. L.k, L.kc and L.kr are distinct pilots over 7 or 90 days and must not be compared as rates.
- app/pvp3d.js: killMarks() and killStart() are pure. The replay asks catseye-eve.github.io for hulls; tests/replay-browser.test.js blocks that with a CSP and runs in real time, because animation frames and Chrome's virtual time do not keep step.
- Local run: 786 of 788 passed, no failures, 2 environment skips. Not verified: two real devices sharing a chain, fatigue against a real jump, real touch hardware. Next: performance, security, API and install regression, then the final assessment.

### 2026-12-22 — ESI route removal, performance, security and install checks

- Merged main (4.7.4 to 4.7.7) into this branch; main itself is unchanged.
- ESI dropped its static /universe routes from compatibility date 2026-11-19. WCNet.sde(table, id) in app/net.js reads CCP's sde.evetech.net instead (table name and number only). tools/live-check.js compares every ESI route the app uses with CCP's published list. The public 4.7.7 still calls the old routes: ship mass in Chain, wormhole regions in My assets and places in the 3D replay are missing there.
- tools/build_tank.py now takes hull mass from types.jsonl. Without it the Pages build drops mass, so the public website shows no align time. Both faults need the owner's decision on a 4.7.x fix; nothing was sent to main.
- app/pvp3d.js prepares each ship picture once (bake()); never set a canvas filter or shadow per ship per frame. pacer() steps down to fewer pixels, then to the classic images, after ten slow frames in a row. Pressing the images button ends that for the session.
- app/chain.js: room data goes through fromRoom() (nothing later than now plus SKEW_MS), MAX_LINKS and TOMB_MAX bound a chain, and unnamed() replaces pilot names in exported files. addPasses() treats a numbered pass as the same jump as a named one at that second in that ship.
- tests/markup-browser.test.js fills every list a backup, chain file or room can supply with markup. A new LOCAL key in app/ledger.js must be added to its stored() list.
- Electron 45.8.2, recorded with shell-sum --write because api 3 has not been released. Packaging warnings are explained in CONTRIBUTING.md.
- Checked on Linux: smoke test from source, good and broken web packs, AppImage and deb, and a profile written by the real 4.7.3 code opened by 5.0.0 and back. Local run: 808 of 810 passed, no failures, 2 environment skips. Not verified: Windows and macOS packages, signing, OS key stores, real accounts, a real six-hour run and twelve clients. Next: the final assessment.

### 2026-12-22 — Final assessment

- docs/REPORT_5.0.ko.md holds the final score (82.5, from 77.5) on the original ten items, with evidence and limits for each. Scores that need people or real devices were not raised.
- Every view now fits a phone in all seven languages; the chain bar was too wide. tests/phone-width-browser.test.js checks it.
- Local run: 809 of 811 passed, no failures, 2 environment skips. All 19 live service checks passed.
- Open for the owner: whether to ship a 4.7.x fix for the removed ESI routes and the missing align time on the website, approval of the 5.0.0 release, and code signing. Nothing was merged to main, tagged, released or announced. After the release, add its links and checks to the report.

### 2026-12-22 — Appraisal and tool windows

- Owner's request: the features of janice.e-351.com in Utility, in Cat's Eye's own look, and own windows for the appraisal, gank calculator and fight analysis. No code, design or name was taken from Janice, and its API (key required) is not used.
- app/appraisal.js (WCAppraisal) loads on demand. The upper half is pure and tested: parse(), totals(), reaches(), reprocess(), plan() with cheapest() (dual simplex, then whole batches). Prices are Fuzzwork summaries first, then ESI order books and history for the 100 most valuable items.
- An item without a price is named and left out; a total with no price at all shows a dash, never 0. Results that arrive late go through later(), which waits while a button is pressed and leaves the form alone. Do not call paint() from a price callback.
- data/reproc.js comes from tools/build_reproc.py (CCP static data) and data/npc.js from tools/build_npc.py (ESI, about two minutes, once per CCP build in pages.yml). Both keep the committed copy when they fail.
- MENU in app/util.js lists tools with their own window first. toolPage() in app/map.js gives the addresses: appraisal.html and gank.html (app/dscan-page.js, data-tool) and ?tool=pvp, which hides the rest of the app and does not save the view. The separate /d/ page is unchanged.
- C-N4OD is not offered: public ESI has no sell orders for that structure. It would need the structure market scope on the CCP application and a pilot with docking access. Ask the owner before adding a scope.
- Discord release posts are cut at 4,000 characters; tests/discord-release.test.js now fails when the English notes are longer.
- Owner decision: no Windows signing and no macOS notarisation, because of the cost.
- Local run: 825 of 827 passed, no failures, 2 environment skips. The site was built with the steps of pages.yml in a scratch copy and its three windows opened in Chrome. Not verified: the desktop app opening the windows in a real browser, and a real sign-in from the fight analysis window. Nothing was merged to main or released. Whether this ships in 4.7.8 or 5.0.0 is open.

### 2026-12-22 — 5.0.0 release preparation
- The owner requested the 5.0.0 release on December 22. Integrated work/pilot-safety-20261221 through 00a591a on top of 4.7.7 (0520321). Updated the first entry date in data/patches.json in 1380c18. No changes to the application code from the tested candidate. Kept the existing scan, local list and combat log tools.
- Run 50993239036 passed all 827 tests plus Windows and Ubuntu desktop checks. Local run passed 814 with 13 environment skips. Verified version sync, seven README summaries, Python compilation, desktop web packaging and the exact v5.0.0 English announcement (3,997 characters). The desktop shell changes require the full application download.
- Check the published tag and files for each platform, the Pages notice and the single automatic announcement before closing the release.

### 2026-12-22 — Preserve Windows line endings in the release summary check
- The Windows job for 7693101 (run 51001735309) stopped before publishing because tools/sync-readmes.js compared the LF summary with the CRLF checkout. Preserve the file's existing line endings when rendering. tests/version.test.js checks all seven CRLF files, rejects a stale section and restores it exactly.
- All 14 version, release notes and Discord tests passed. No change to the app or the announcement. Dispatch build.yml on the corrected main because release tooling alone does not start the desktop workflow.

### 2026-12-20 — Claude — D-scan page ship names follow the language (branch claude/vibrant-clarke-r2y14p, not on main, held for the next release)
- Owner, after the 4.7.2 report: "다음 릴리스에 포함" (put the /d/ ship-name fix in the next release, not a release of its own).
- Cause: app/dscan-page.js gave util.js `nameLang: () => nameLang`, which is '' unless the full app's name-language setting was picked. util.js `typeName` reads `row[2 + LI[nameLang()]] || row[3]`, so '' fell back to English in every language. map.js passes `nl()` (`nameLang || lang`). The page now does the same: `nameLang || lang`. A name language picked in the full app (same origin, wcmap:nameLang) still wins.
- Page file only: shell-sum matches, so 4.6.x+ desktop apps take it with the web pack. No new text, no guide change (the D-scan tip already says names follow the screen language). The root repo's d/ shell is unchanged.
- Tests: one more in tests/dscan-page.test.js (ko/ja/en follow the page, a saved en/de wins, an unknown saved value follows the page, and the real ships.js row for Loki gives 로키 with the page's value and Loki with ''). It fails on the 4.7.2 page code. Full suite 565/565. bump_version --check same everywhere.
- Checked in Chromium on a local copy of the site layout (/CatsEye/ = this repo, /d/ = the root repo's d/): pasting Loki, Ishtar, Retribution gave 로키/이슈타르/레트리뷰션 in ko, ロキ/イシュタル in ja, English in de and en (German ship names are English in EVE). Switching the page from Korean to English redrew them in English. No page errors.
- For the release: add one line to the next data/patches.json entry (7 languages), for example "The D-scan page (/d/) shows ship names in the chosen language, as the app does."

### 2026-12-22 — After 5.0.0: release check, two fixes and documents brought up to date (branch claude/keen-maxwell-jgddo6, not on main)

- Owner asked for a review of 5.0.0, a measurement of how heavy the website is, and the README, guide, About, Tools pages and pictures brought up to 5.0.0. Nothing here is merged, tagged or released.
- App fixes, for the next version (they need a fresh version and a data/patches.json entry in seven languages):
  - `b7b6d20`: the D-scan page and the own windows of the appraisal and gank calculator show ship names in the page's language. This is the fix held since 12-20 that 5.0.0 did not include.
  - `c8a11eb`: the hauling report names the pasted hull and its hold instead of "Deep space transporter, 60,000 m³" when the hull is not a hauler.
- `b91cd66`, `3c98790`: the macOS launch checks from the CI branch that produced the 5.0.0 dmg. They are not on main, so the next release can hang on macOS again without them.
- tests/appraisal-browser.test.js expects the Korean hull name from the data and serves its frame page as UTF-8.
- Documents: app/guide-*.js (7 languages) cover the small route window, jump waits and fatigue, Keepstar docking, region risk change, mass left, the 3D kill skip, map layouts and FPS limit, alert channels, backup contents and login until the tab closes; new section `trip` (hauling report). about.html and app/about.js: tiles `ap` and `trip`, one more intro sentence. tools/feature_pages.js: new pages item-appraisal, hauling-report and gank-calculator; the first and last open appraisal.html and gank.html. The four hand-written Tools pages, the seven READMEs and docs/REPORT_5.0.ko.md (section on the days after the release) follow.
- Pictures from the live 5.0.0 site in Chromium with an hour of the real kill feed read first; only the project's own banner is shown. New: ap, trip. Retaken in ko and en: screen, route, modes, jump, system, agents, heat, market, haul, book, gank, intel, whsites, chain (made-up links between real systems), kills, compact, phone; assets/demo*.webp in seven languages. Not retaken: assetlist, assetmap and draw (still 4.2.3), replay, dscan (its page changes with the next release).
- Release check: the hashes of exe, win.zip, dmg, AppImage, deb and web.pack match the published lists; the `.sig` files were not verified. tools/live-check.js: 19 of 19 services answer. All tabs, utilities and own windows of the live site opened without page errors at desktop and phone size.
- Website weight, medians on a local HTTP/2 copy (phone at 4x CPU slowdown, 10 Mbps, 80 ms): map 2,358 ms to load, 884 ms blocked, 1,586 KB; appraisal window 1,143 ms, 101 ms, 569 KB. Loading chain, draw, fight analysis, gank, wormhole reference, assets and market code on demand: 1,991 ms, 601 ms, 1,430 KB. The first visit loads the whole map before app/map.js sends it to About, and about.js loads the English pictures before the Korean ones: with both fixed 3,506 ms becomes 1,786 ms and 2,710 KB becomes 1,493 KB. content-visibility on the guide's sections: 2,070 ms becomes 1,176 ms, blocked 1,014 ms becomes 215 ms. Measured only; nothing of this is implemented.
- Seen, not changed: a pasted "Tritanium 0" or a negative count is read as 1; blueprint copies are not recognised; the hauling report says only that the kill feed is being read for the first minutes, without progress; the open patch notice covers much of the map on a desktop.
- Tests: 830 run in four parts, 828 pass, 0 fail, 2 environment skips. In Chromium the About page (18 tiles) and the guide opened from the working tree in ko, de and fr at 1280 and 390 px: no missing picture, no page error, no sideways scroll. The Tools pages build in seven languages (119 pages).
- Not checked: a real sign-in, the installed Windows and macOS apps, chain sharing between two devices, the small route window over the game.
- Next: the owner decides on a small version with the two fixes, merging the documents (a push to main deploys the site), and which of the loading changes to build. The GitHub description still lacks the appraisal, hauling report and chain; it can only be changed in the repository settings.

### 2026-12-22 — The site should feel fast: start of the map, first visit, My assets, light pages (branch claude/keen-maxwell-jgddo6, not on main)

- Owner: the site is widely called heavy, My assets loads slowly; follow the recommended direction and make the whole thing feel fast. Nothing here is merged, tagged or released.
- Correction to the entry above: its loading times were taken with the CSP meta removed. With it, Chromium's preload scanner is off, so plain scripts were requested one after another (43 of 45 on the live site). The real 5.0.0 page is slower than written there.
- `19ab36c`: page scripts are `defer`, so they load together and run in order. The first bare visit goes to About from an inline script in the head, before anything of the map is asked for; editing that script needs a new sha256 in the CSP meta of map.html (tests/welcome.test.js). About pictures have one address each. Guide sections outside the screen are not laid out (`content-visibility`).
- `2eacaad`: My assets shows each character's last list at once and reads again only what ESI has a newer copy of; characters come in one by one on a first visit, structure names last. Lists are kept in IndexedDB `catseye-kept` through `WCSSO.keep`: only for a logged-in character, erased at sign-out, or after 30 days. `sum.part` marks a list that is still coming in; it is never recorded in the trend.
- `b1bf294`: while the scripts are on the way, `html[data-start]` (app/theme.js, app/map.css) shows the map as it was left (`wcmap:snap`: systems and gates only, nothing of a login, chain, route or intel) or assets/map-start.webp (tools/map_start.js). `WCTheme.started()` ends it. The gank, wormhole and field reference pages are filled after the start. A phone's map no longer comes back about 20 px lower on every visit.
- `af2b9ef`: wormholes.html and pi.html, light pages like appraisal.html and gank.html. Tools with an own window come first in the menu.
- Decided against, with the reason: loading chain, draw, assets and the fight report on demand saves 94 KB and about 60 ms of 2.9 s once the scripts load together. The fight analysis stays at ?tool=pvp: about 900 lines in app/map.js depend on the system data, the login and the kill feed. Script order in the head and `fetchpriority` were tried and changed nothing.
- Medians on a local HTTP/2 copy, other hosts blocked, 5.0.0 documents build against this branch. Phone (4x CPU slowdown, 10 Mbps, 80 ms): map first seen 6.3 s -> 0.6 s, usable 6.3 -> 2.8 s; first visit seen 5.8 -> 0.7 s, 3,151 -> 1,351 KB; guide usable 2.6 -> 0.6 s; appraisal, PI and wormhole pages 0.8 s. Desktop (50 Mbps, 40 ms): map first seen 2.6 -> 0.2 s, usable 2.5 -> 0.5 s; first visit 2.5 -> 0.2 s. My assets with six made-up characters and delayed answers: first list 6.7 -> 1.2 s, again within the hour 5.5 -> 0.1 s, three hours later 6.3 -> under 0.1 s with the new data in at 3.3 s.
- Tests: 850 run in four parts, 848 pass, 0 fail, 2 environment skips. New: assets-kept, sso-keep-browser, start-view. The packaged desktop copy opened from disk in Chromium with a late bridge: no page error.
- Not checked: the live site, a real phone, a real sign-in with many characters, Safari, the installed desktop apps.
- For the release: a fresh version and a data/patches.json entry in seven languages, together with the two fixes of the entry above. New files wormholes.html, pi.html and assets/map-start.webp are in pages.yml, build.yml and prepare-web.js as needed.

### 2026-12-22 — 5.0.1 release preparation
- The owner approved merging this branch and releasing it as 5.0.1 (website and desktop apps) on December 22, ahead of the weekly date. It ships everything from b7b6d20 to 38a51f8: the loading work, My assets, the two light pages, the ship name and hauling report fixes, and the documents brought up to 5.0.0.
- Version set with `tools/bump_version.py patch`; a seven-language first entry in data/patches.json; READMEs synced. No desktop shell file changed (shell api 3, sum matches), so apps on 5.0.0 take the web pack. A pack built locally was accepted by `parseManifest` and holds the new files.
- Check the published tag and files for each platform, the Pages version and notice, and the single automatic announcement before closing the release.

### 2026-12-22 — 5.0.1 released and checked
- main fast-forwarded to `66462f9`; tag v5.0.1 points to it. Runs: tests 51051342368, desktop 51051342117 (Windows, Linux, both macOS jobs, one Discord announcement, site notice), Pages 51051342146, all green.
- Release files: exe, zip, dmg, AppImage, deb, web pack. All five hashes in the SHA256 lists match the published files and the three lists carry a valid signature. The published web pack installs through `desktop-map/pack.js` with the app's own key (shell api 3, the same as 5.0.0) and its page opens from disk without an error.
- Live site in Chromium: version 5.0.1 with the new notice, first visit, map, guide, wormholes.html and pi.html open without a page error. Desktop size, from a cloud machine: first visit seen at 0.2 s, map 0.5 s and loaded at 1.7 s, second visit 0.2 s and 0.5 s.
- A 404 from r2z2.zkillboard.com in the console is the kill feed asking for the next kill before there is one, not a fault.
- Still not checked: a real phone, Safari, a real sign-in with many characters, the update inside an installed desktop app. The delivery of the announcement was confirmed by its job, not by looking at the channel.
- Next: watch for reports on the start picture and My assets. The next application release follows the weekly cadence.

### 2026-12-21 — Claude — Plan for the analysis-boost research (private repo branch claude/analysis-boost; nothing merged, nothing released)
- Owner: another session put analysis/ on catseye-research branch claude/analysis-boost (coalitions and relations, creator characters, multibox estimates, role estimates). Asked: read analysis/HANDOFF.md and README.md; keep the data in the private repository only (no character name or id lists in this public repository); show a plan for notable/tools/merge.js (coalition membership, creator links) and for moving the multibox and role scoring into app/opintel.js; ask before merging to main or releasing.
- Checked: the branch's synthetic test reproduces (6-client set high, 3-client set med, friends and random pilots not grouped); its check.js reproduces the 8-case review table in the README.
- Found before any merge:
  - HANDOFF names `alliances[id].bloc`, but the politics file keeps `coalitions[key].alliances[]`; 19 of 34 bloc alliances and all 23 creator characters have no id yet (ESI /universe/ids needed).
  - The app already has coalitions (app/coal.js, data/coalitions.json: 6 coalitions, others placed from killmails; the file is generated, never edited by hand). The research table has 3 blocs with other keys (winterco/winter, initiative/init).
  - The 8 review cases are the ones the round-5 rules were tuned on, so they are not an independent test; new labelled cases are needed before showing results.
  - A blog-quoted note on an alliance's nationality and an About quote hinting at age stay out of merged data and the app.
- Plan (waiting for the owner): merge.js reads analysis/data in place, resolves ids, adds `coalition` per alliance (keys matched to the app's) and creator handles/tags (own forum post or About = med, handle match or 2017 lists = low; corporation/alliance channels go to the alliance, not a character). App: a new pure module for the multibox score (weights and rules only, no names), run per analysis on the target's killmails plus at most 4 co-attackers' pages within the once-a-day run; roles limited to what the target's own killmails show (cyno fitted on a loss as fact; covert/capital drop and tackle as estimates); coalition from the existing WCCoal. Tests use synthetic killmails only; the real review cases stay in the private repository.

### 2026-12-21 — Claude — Multibox and role estimates in opponent analysis (branch claude/amazing-carson-lyuoks; nothing merged, nothing released)
- Owner approved the plan above as recommended: show only high-confidence multibox groups; coalition relations and events stay in the private repository; work on this branch and on catseye-research claude/analysis-boost. Merging to main and any release still wait for the owner.
- Private side (catseye-research claude/analysis-boost `ca37441`): ids resolved from ESI, notable/tools/merge.js adds coalition membership and creator links, two personal notes removed from the data. No names or ids from it are in this repository.
- New `app/opmbx.js` (WCMbx): the research multibox score (weights and rules only, no names or ids), the near-complete grouping and merge of made-together sets, confidence rules and the proof killmail. Left out: support-alt satellites and the first-in / main-body / bait roles. Roles: cyno fitted on a loss (fact), normal/covert drop and tackle (estimates, with killmail links).
- `app/opintel.js`: for a character, at most 4 extra zKillboard pages for co-attackers with 3 or more shared kills, inside the same once-a-day run; names in one ESI call. New sections "alts (estimate)" (high only; corporation and alliance reports list up to 5 high groups) and "fight roles" (character only). Older saved reports show no new section. Header shows the coalition from the app's own table (`coalOf` in map.js from WCCoal; no new data file).
- Also: `app/map.js` loads opmbx.js with opintel.js; i18n keys in 7 languages (`opi.s.alts`, `opi.s.fight`, `opi.alts*`, `opi.why.*`, `opi.fr.*`, `opi.fight0`, `opi.fightNote`, `opi.fact`, `opi.est`, `opi.coal`); map.css; pages.yml lazy list, build.yml paths and prepare-web.js list include the new file.
- Tests: `tests/opmbx.test.js` (synthetic killmails only) and a new opintel integration test; `node --test 'tests/*.test.js'` 582/582 pass. The app port gives the same pair scores, groups, confidence and proof as the research model on 5 synthetic seeds and a named set; roles also identical. Minified files load.
- Live checks (in the private repository's review cases): 4 of 6 show the right group, 2 show nothing (mains that mostly fly alone need more than 1 + 4 pages); no wrong pilot shown. Chromium: Korean pilot report with a 3-client group and roles, English corporation report, phone width, alliance report with the coalition label; no page errors and no sideways scroll.
- Owner approved the research merge: catseye-research main fast-forwarded to `ca37441`, then `06052ea` records it. Rerunning merge.js changed only the build time, so the merged file was kept. The six-hourly research batch now includes the analysis data.
- Open: owner decision on releasing this feature. Possible next steps: more co-attacker pages for recall; new labelled cases not used for tuning.

### 2026-12-21 — Claude — Loss pages for the multibox estimate; analysis release held (branch claude/amazing-carson-lyuoks only)
- Owner: keep improving the opponent analysis on this branch and release it once, when the feature is complete; it does not go into a weekly release before then. Ask the owner before any release as usual.
- Why: two review cases showed nothing. More pages of the pilot (up to 3) or more companions (up to 8) did not change that. One case needed the "died together" sign, which a page of mixed kills rarely shows.
- Change:
  - `app/opintel.js` companions() also reads the zKillboard loss pages (`/api/losses/characterID/`) of the pilot and of the first companion, and resolves to `{ all, losses }`. One analysis now makes 8 zKillboard requests instead of 6 (about 13 s in Chromium). The pilot's losses also feed the fight roles (more fitted cynos seen).
  - `app/opmbx.js` build() takes `opts.lossOnly`: those killmails add only the victim's row, marked, for the died-together sign. They count neither as shared killmails nor in the coupling or its time span (mixed in, the main's own losses lowered the coupling and dropped members from a large set). Without the option the results are still identical to the private research model.
  - Tried and dropped: choosing companions by same hull, weapon and damage. It ranked the known alts first but put a wrong pilot into a closed set.
- Tests: `tests/opmbx.test.js` adds a synthetic case (two old characters linked only by dying together on 7 days; coupling and shared counts unchanged by the loss pages); `tests/opintel.test.js` checks the 2 loss pages, the `{ all, losses }` result and the loss count. `node --test 'tests/*.test.js'` 583/583 pass; minified copies load.
- Review sets (private repository, `analysis/tools/app-check.js`, the app's own pipeline): 7 of 8 sets shown as high, no wrong pilot in a closed set. The one left is a main whose alts are rarely on its kills and share no name pattern. Chromium (Korean): the newly found pair shows "died together", 0 page errors.

### 2026-12-21 — Claude — Small-fight risk estimate for the opponent analysis (branch claude/amazing-carson-lyuoks only)
- Owner: the analyzer ships only after GPT's 5.0.0 overhaul is done. Until then the work is the model: risk from killboard data and how reliable the analysis is. Model code stays UI-free (`app/oprisk.js`, like `app/opmbx.js`) so it moves into 5.0.0 unchanged. No release, no main merge.
- Backtest (private research repository, `analysis/risk/`): 288 pilots sampled from current killmails in every kind of space; signs taken before a cutoff 30 days back, the next 30 days as the answer, cross-validated by pilot. Target: the share of fights with 9 attackers or fewer in which the pilot is on the killing side.
  - The existing skill score was the weakest predictor. Two signs (recent small-fight kill share, all-time kills against losses) beat it in every bootstrap resample and did as well as models with 3 to 21 signs.
  - Levels at 50/70/85% came true as predicted on held-out pilots (37/62/78/91% predicted and happened).
  - Reliability: high = 100+ recent killmails and active within 30 days (average error 11 points), medium = 10+ and within 30 days (18), else low (21). Pilots idle more than 30 days were off about twice as much.
  - Report sections: peak hours read from under 10 killmails matched later activity about as often as chance.
- Change:
  - `app/oprisk.js` (new, `window.WCRisk`): `signs()` (the same function the research scripts call), the fitted weights, levels, reliability rule and tested error. Weights and rules only, no names or ids.
  - `app/opintel.js`: for a character, `r.risk` from the pages the analysis already reads (no extra requests). The skill card starts with the risk level, the chance, the reliability label, what moved it and the tested error. The hours card adds a caution under 10 killmails. Without the module the analysis works as before. The old skill grade is unchanged; whether 5.0.0 replaces it with the risk level is open.
  - `app/map.js` loads `app/oprisk.js` beside `app/opmbx.js`; added to `pages.yml` (lazy tag), `build.yml` and `prepare-web.js`. Seven-language text (`opi.risk*`, `opi.rel*`, `opi.rw.*`, `opi.hoursFew`) and styles in `map.css`.
- Tests: `tests/oprisk.test.js` (synthetic pilots: signs, levels, reliability, small-fight counting, shipping lists) and a render test in `tests/opintel.test.js`. `node --test tests/*.test.js` 590/590 pass; minified copies load. Chromium (ko, ja, en): the risk line draws, 0 page errors.
- Open: forward test of the fixed estimates after 2027-01-10 (research repository); owner decision on the release with 5.0.0.

### 2026-12-21 — Claude — Risk wording; the analyzer is parked for 5.0.0 (branch claude/amazing-carson-lyuoks only)
- Owner: show the risk as plain chances to win and to lose ("승리 확률 · 패배 확률"), not "being on the killing side". A small fight (9 attackers or fewer) on the killing side counts as a win, as the victim as a loss. `opi.riskP` takes both numbers, `opi.riskRec` reads "{0} won · {1} lost", the evidence reads "small-fight win rate". Seven languages; tests 590/590; Chromium ko/en checked.
- Owner: keep this work as it is; it is attached after GPT finishes 5.0.0. Until then the analyzer stays on this branch only and is not merged or released.
- What to attach later (every change of this branch against main at fba1c05 is the analyzer, apart from this log):
  - New modules: `app/opintel.js` (analysis and drawing), `app/opmbx.js` (multibox and fight roles), `app/oprisk.js` (risk); tests `tests/opintel.test.js`, `tests/opmbx.test.js`, `tests/oprisk.test.js`.
  - Hooks: `app/util.js` (the `#opi` box on the d-scan & local intel page, `api.opi`), `app/map.js` (`opiCtx`, `opiGo`, the Analyze button on local intel rows, the lazy loader of the three scripts), `opi.*` text in `app/i18n.js`, `.opi*` styles in `app/map.css`, shipping lists (`pages.yml` lazy tag, `build.yml`, `desktop-map/scripts/prepare-web.js`), `tests/dscan-page.test.js` (the D-scan page has no analysis).
  - Rules carried with it: one analysis per logged-in user per day, reset at downtime 11:00 EVE time; multibox shown at high confidence only; every estimate labelled with its evidence; no character names or id lists in this repository.
  - Open for that integration: whether the old skill grade gives way to the risk level.
- A second copy (one patch against fba1c05 plus the module files and a checklist) is kept in the private research repository.

### 2026-12-21 — Claude — Risk in ten levels replaces the skill grade in the analysis (branch claude/amazing-carson-lyuoks only)
- Owner: it was unclear whose chance the line meant; the risk level should replace the old grade and be as fine as possible.
- Wording: the subject is always the analysed pilot ("this pilot wins a fight of 9 or fewer: 81% · loses: 19%", "this pilot's recent fights: 56 won · 14 lost"), with a line saying what the level means (higher = more dangerous to engage).
- Levels: 1-10 from the chance to win, cut at 30/40/50/60/70/80/85/90/95% (finer at the top, where most fighting pilots are; median 73%). On held-out pilots (research `analysis/risk/grain.js`) 22/36/45/56/65/75/82/87/93/96% were predicted and 22/34/49/60/59/78/81/84/94/98% happened; levels 4 and 5 could not be told apart in that sample. Five words for the ten levels (low, moderate, high, very high, extreme). The level follows the shown percent.
- Drawing: for a pilot with an estimate the header box shows "7/10 · risk very high" instead of the old grade, and the "Skill estimate" card becomes "Risk" (ten steps, chances, record, reliability, tested error) with the all-time zKillboard record below it, without the old points. Corporations, alliances and a missing module keep the old grade.
- Tests 590/590; Chromium ko/en: 0 page errors.

### 2026-12-21 — Claude — Owner's test analysis: multibox from either side, wormhole system names (branch claude/amazing-carson-lyuoks only)
- Owner asked for a test analysis of one pilot. Two faults showed:
  - The pilot's known alt (a labelled pair in the private review sets) was not shown from this side, though it is shown from the alt's side. The alt was the second companion, and only the first companion's loss page was read, so their deaths together were not seen. `MBX_LOSS` 1 → 2: the loss pages of the pilot and the first two companions (9 zKillboard requests instead of 8, about 14 s). A new check in the private repository (`analysis/tools/app-sym.js`) runs every review set from up to four of its members: the change found the pair from both sides and changed no other row, no new wrong pilot.
  - Wormhole systems showed as numbers (#3100xxxx): the map does not hold J-space. `wanted()` now also asks ESI to name systems the map does not know, and such a system links to its zKillboard page under its J-code.
- Still open from that check (same with either setting): a few members of larger sets see nothing from their side (alt beyond the four companion pages, or little data), and one member of a closed set adds one pilot who is not in it. Not changed yet.
- Tests 590/590; Chromium (ko): the pair shows as 2 clients from the other side, J-codes in the header and recent kills, 0 page errors.

### 2026-12-21 — Claude — Owner signs for multibox, main ships from small fights, alt names, look-alike names in local (branch claude/amazing-carson-lyuoks only)
- Owner asked (same day, one conversation): fix the remaining multibox faults; a pilot's "main ship" was a big-fleet handout hull flown for F1 kills; add portrait likeness, corporation join times and character creation times to the multibox score, and a small score for names in the same style (capitals included); list the likely alt names in the result; in local intel, group names like A, A-1, A-2 as one player.
- `app/opmbx.js`:
  - Wingman rule (`prune`): in a group of 3 or more, a member with no owner sign to anyone in it (loss sync, close ids, look-alike names, identical fits, one corporation, or the new signs below) is dropped. `attach`: a loose pilot joins a group only with strong links to a third of it, few weak ones, and one owner sign.
  - New same-owner signs from ESI (`opts.owners`: birthday, corporation history, a 128 px portrait hash): created within 10 min (weight 2.0), joined the same player corporation within 10 min (1.2 per join, at most 2), portrait difference hash within 10 bits (1.5), portrait background alike (0.5), and a rare name style the same (0.3). Measured on the private review sets (705 pairs): inside a set 51% / 69% / 69% / 60%, across sets 0% / 0% / 0% / 5%. The blank portrait is ignored. Close ids count once when the birthdays already say the same.
  - Made-together sets merge on these signs too; confidence is taken per merged part, so a merge does not lower it.
  - `nameGroups(people)`: look-alike names in a pasted local (one stem plus a number or roman numeral in one style, at least 3 letters; or one letter apart with one player corporation or made the same day). Default citizen names and mixed numbering styles stay apart. Pure, no names or ids stored.
- `app/opintel.js`: main ships count only fights of 9 or fewer attackers; big-fleet hulls are listed on their own line ("may be handed-out doctrine ships"). After the companions, `deepen()` reads ESI birthday, corporation history and portraits for up to 24 candidates (the pilot's group first) and runs the estimate again with them. Extra companion pages for look-alike names or ids made the same day. The header lists up to 6 likely alt names.
- `app/map.js`: `esiGet` in the analysis context; local intel shows "names that look like one player (estimate)" with reasons (name pattern, made the same day, same corporation) and a help tip. `map.css`: `#dsLocal summary` hid every help tip inside local intel on the utility page; it now hides the card title only.
- Seven-language text: `opi.fleetFlown*`, `opi.why.joined`, `opi.why.face`, `opi.altHead`, `opi.altMore`, `intel.same*`; changed `opi.flown*`, `opi.allTime`.
- Checks (private repository, `analysis/tools/app-sym.js`, every review set from up to four members): no wrong pilot in any set; most sets now found from the members that saw nothing before. Still not found: three members with little data or no link to their set (left as hard cases). One analysis with owner data: about 9 zKillboard requests, about 48 ESI character requests, 24 portraits, about 16 s.
- Tests 596/596 (synthetic data only); Chromium (ko): analysis header, fleet-hull line and the local name block render, 0 page errors.
- Open: the owner was asked whether two labelled review sets belong to one owner (that decides whether one merge seen in the check is right). No release, no main merge.

### 2026-12-21 — Claude — Name inside another name as a small multibox sign (branch claude/amazing-carson-lyuoks only)
- Owner ran a second test analysis; a companion whose name sits inside the pilot's name was not counted as look-alike. Owner: measure it, then add it as a weak name sign.
- Measured in the private repository (`analysis/tools/name-inside.js`, `pair-signs.js`) on 54k co-attacker pairs from the review checks: pairs only this rule finds carry an ESI owner sign (birth, corp join or portrait within 10 min / 10 bits) in 12 of 20; pairs with unlike names 0 of 40; pairs the existing stem / one-letter rule finds 36 of 40. None of 331 review-set friends matched; no review-set pair is new.
- `app/opmbx.js`: `nameInside()` (shorter name of 6+ letters and digits is the longer with one run of 1–6 taken out, or the longer adds one or two whole words), weight 0.3 (`nameLike` is 0.4). Counts as a name sign for the coupling bypass and in `owned()`; not in `mergeMade` (merging whole groups stays on the stronger signs). `nameGroups` uses it with a corporation or same-day sign; `intel.same.note` updated in 7 languages.
- Checks: every review set from up to four members gives the same table as before (no new wrong pilot). The test pilot's pair gets the sign but stays below the gate (few shared kills, no owner sign), so the analysis still shows no multibox. Tests 597/597 (synthetic names only).

### 2026-12-21 — Claude — Group-level combat context in pilot analysis (branch claude/duet-analysis, from claude/amazing-carson-lyuoks bbb4228)
- Owner asked that the combat research done in the private repository (doctrines and counters, hot-drop range, capital pilot profile, loss fits, wormhole residents) show up in the app's pilot analysis. This branch adds it on top of the unmerged analysis branch. No release, no main merge, no version bump.
- `app/opcombat.js` (new, ES5, from the private repository's `analysis/combat/app-port`): `capitalProfile` (score out of 100 = 100×(1−e^(−s/3)), decay 30 days, wormhole capitals weight 10, last 180 days), `pilotFits` (most lost hulls with slots, tank and module flags; skips shuttles, capsules, rookie ships and empty fits), `matchDoctrine`, `threats`, `holeCapitalPilots`. Runs only on killmails the analysis already fetched.
- `data/combat.js` (new, 1.4 MB, about 320 KB gzip): `window.WC_COMBAT`, made by the private repository's `analysis/combat/tools/pack.js` (pack v2). Group summaries only: doctrines, presence, hot-drop bases and range, activity, wormhole residents by group, item map, counter text in ko/en. No character names or ids (a test checks this). Relations between groups and battle history are not in it.
- `app/opintel.js`: `deepen()` ends with `duet()`, which loads `data/combat.js` on demand and adds four sections: capital (score out of 100, fights, losses, last date, hulls), loss fits (top 2 hulls with slots and flags), the pilot's group (hot-drop base and range, 30-day drops, dread/black ops counts, top 3 doctrines with counters), and wormholes seen in the pilot's kills with their resident groups. Groups show as [TICKER] Name (pack, then ESI). Dates show the year. Facts only, estimates are labelled.
- `app/map.js`: `loadScript` in the analysis context, `app/opcombat.js` loaded with the analysis. Workflows and `desktop-map/scripts/prepare-web.js` include the two new files.
- Seven-language text: 54 new `opi.*` keys (`opi.s.cap/fits/group/holes`, `opi.cap*`, `opi.fit*`, `opi.slot.*`, `opi.tank.*`, `opi.fl.*`, `opi.drop*`, `opi.doc*`, `opi.hole*`, `opi.duetNote`, `opi.lastOn`). Module flag names follow the game client's names per language.
- Tests 600/600 (`tests/opcombat.test.js` new: capital profile, fits filter, pack has no character data). No browser here: rendered with the app code in Node and WeasyPrint for before/after images (single column, no remote images).
- Known differences from the private research: the app sees the pilot's recent kills plus the loss page, so capital losses can be higher than in the research store; the capital score can differ by a point.
- Open (owner decision): relations between groups and battle history (kept private so far); merge and release.

### 2026-12-21 — Claude — Friends, enemies and fights of the pilot's group (branch claude/duet-analysis)
- Owner chose (same day) to show group relations and engagement history in the pilot analysis at group level. Group pairs only ([TICKER] groups), no characters.
- `data/combat.js` regenerated with `pack.js --relations` (2.2 MB, about 530 KB gzip, loaded only when an analysis runs): `relations` (for every group its 8 strongest known friends and 8 enemies: last 4 weeks, 4 weeks before, all time, and shot-together / shot-each-other / same-side / opposite-side counts), `battles` (for every group its 8 most frequent opponents: fights, won/lost/even by share of ISK lost 60%/40%, ISK and ships each way, last date, biggest fight), `relInfo`, `battleInfo`. One row per pair; the app reads it from either side.
- `app/opintel.js`: new section `opi-s-rel` after the group section: friendly groups, hostile groups (last 4 weeks, else all time, with a note when the 4 weeks before differed) and the 5 groups fought most, seen from the pilot's group, with the biggest fight's date, system and ISK. 16 new `opi.rel*` / `opi.bat*` keys in seven languages.
- Tests 600/600. `tests/opintel.test.js` now fails when an analysis key is defined twice (found and fixed: a new `opi.rel` row hid the existing reliability text). `tests/opcombat.test.js` checks that relations and battles are group pairs and that the record is flipped to the pilot's side.
- Screenshots: this session has no browser (download disabled). The owner wants pictures like the real app capture (three columns, portraits, ship icons). To take them: serve the repository, open `map.html` in Chromium (ko), run the pilot analysis for the two test pilots the owner used, and take a full-page screenshot of the analysis panel before (claude/amazing-carson-lyuoks) and after (this branch).
- Open: owner review; merge and release need the owner's yes.

### 2026-12-21 — Claude — Sorties, contribution weights and a learned next-sortie model (branch claude/duet-analysis)
- Owner's points (same day): a tag on a big fight is not the pilot's own record; "most flown" must count trips, not kills (one trip with 100 kills is not 60 trips); zKillboard counts are records, not analysis; the analysis should be a model that learns from a large data set and beats those counts on a time-split test.
- Data: EVE Ref daily killmail dumps (data.everef.net, public), 2025-12-01 to 2026-12-18, 384 days, 5,487,909 killmails, reduced to the fields the tools read (private research repository: `analysis/combat/tools/fetch-everef.js`, `lib.js eachDay`). Studies use a 30% sample of characters by id hash.
- Contribution (`app/opcombat.js contrib`, research `bench-weight.js`): size decay above 9 attackers × (0.5 + 0.5 × damage share against an even split of up to 10, or the final blow). On the time split (train before 2026-11-15, test after), against 1 per kill: next-month companions 31.6% → 35.7%, small-fight hulls top 3 36.7% → 39.5%, small-fight win share rank correlation 0.535 → 0.589, capital use again AUC 0.656 → 0.700. Used for companions, groups and roles in `analyze()`; fleet size and hull mix stay plain counts.
- Sorties (`records`, `sorties`, `sortieHulls`): one pilot in one hull, records under 3 hours apart, a loss ends it; pods, shuttles and rookie ships left out. "Main ships" now shows sorties and kills per hull ("출격 n회 · 킬 m").
- Next sortie (`nextSortie`, research `ml-next.js`): conditional logit over the pilot's own hulls / regions (J-space by class, `data/wh.js`) / 3-hour blocks, 10 features per candidate, trained on sorties 2026-10-10..2026-11-15 (19,877 pilots), tested after 2026-11-15 (18,538 pilots, 166,777 sorties), features from the last 250 records as the app sees them. Top pick right: hull 23.0% (zKillboard-style kill count 18.2%, plain sortie count 22.7%), region 45.2% (37.7%, 44.3%), 3-hour block 34.3% (31.5%, 32.8%). The top pick's chance shown is the fit period's hit rate for that raw probability (checked on the test period). New section `opi-s-next` with the test accuracy beside it, labelled AI estimate.
- `data/combat.js`: `next` (model, calibration, test) and `weight` (test numbers). `map.js` analysis context: `sysRegion`, `regionName`.
- Tests 601/601 (`tests/opcombat.test.js`: contribution, sorties, next sortie). App and research scoring checked to give the same top pick on 200 pilots.
- Not done yet: role classification, play-style clusters, owner-level (multibox) profiles, small-fight outcome on the large data set (the risk model in `app/oprisk.js` is unchanged). No release, no main merge.

### 2026-12-21 — Claude — Role model from real fits; play-style groups tested and left out (branch claude/duet-analysis)
- Owner asked for role classification and play-style groups on the same year of killmails.
- Role (`app/opcombat.js fitRole`, `pilotRoles`; research `ml-role.js`): the truth is each lost ship's fit (cyno, 2+ remote repairers, command burst, 2+ e-war, probe launcher or cloak with at most one gun, tackle on a small hull, else damage; capitals, bombers, shuttles and industrials by hull). 5,075,648 losses with a fit; trained before 2026-11-15, tested on 397,161 losses after. Combat hulls right: fixed hull table (the app's `ROLE`) 61.5%, role shares per hull 82.0%, plus the pilot's own last fit of that hull 88.7%; macro F1 0.578 → 0.824 → 0.891. The style section now shows role shares over the pilot's sorties ("AI estimate") with that test beside it; new role `cyno`. `data/combat.js` carries `role` (357 hulls with 20+ losses, the rest by hull group).
- Play-style groups (research `ml-style.js`, k-means, 12 groups, 23 features: space, fight size, role shares, kills per sortie, loss share, hour concentration): predicting the next period's space / fight size / role shares, the group's centre was worse than the pilot's own past (total variation 0.27 vs 0.18 for space; also for pilots with 15 or fewer sorties), and pulling toward the group did not help. Not shipped in the app; kept in the research repository.
- Tests 602/602. No release, no main merge.

### 2026-12-21 — Claude — Section kind badges and easier reading in pilot analysis (branch claude/duet-analysis)
- Owner wanted the result easier to read and share in parts. Each section now says what kind of answer it is: AI estimate (a model trained and tested on killmails: risk, alts, next sortie), estimate (rules checked on a later period: capital, fight roles, group, relations, wormholes) or record (counted from zKillboard and the killmails). A badge in the heading and a coloured top edge (blue, amber, grey); AI sections get a faint blue ground. Sub-heads, numbers and tag shares are brighter, bars 6 px. `opi.kind.ai/est/rec` in seven languages. Tests 602/602.

### 2026-12-21 — Claude — State of claude/duet-analysis and what to check before merging
- Owner's decision (2026-12-21): keep this work on the branch claude/duet-analysis only. Do not merge it into main and do not release it yet. After the owner's Claude Code session is back (from 2026-12-24 20:00 KST), check the screen in a real browser, then merge it with a weekly release if the owner says yes.
- What the branch adds to the pilot analysis (on top of claude/amazing-carson-lyuoks bbb4228): capital, loss fits, the pilot's group (drops, doctrines), friends/enemies/fights of the group, wormhole residents, sorties and contribution counting, next sortie (AI estimate), roles from real fits (AI estimate), kind badges on every section. Details in the entries above.
- How to check the screen (this session had no browser):
  1. Serve the repository root over HTTP and open `map.html` in Chromium with the language set to Korean, signed in so the pilot analysis runs.
  2. Run the pilot analysis for the two test pilots the owner used (one United Cats pilot with capital use, one wormhole small-gang pilot) and for one pilot outside wormholes.
  3. Look at each new section: badges (AI estimate blue, estimate amber, record grey), ship icons and portraits, system and region names (no `#3000xxxx`), J-space names, dates with the year, scores out of 100, [TICKER] before groups, the 3-column layout on desktop and one column on a phone width.
  4. Check that `data/combat.js` (about 2.2 MB, 530 KB gzip) loads only when an analysis runs, and that `data/wh.js` loads for wormhole pilots.
  5. Take full-page screenshots before (claude/amazing-carson-lyuoks) and after (this branch).
- Data behind the models: EVE Ref daily killmail dumps 2025-12-01..2026-12-18 (5,487,909 killmails), kept in the private research repository's work folder; the tools are on its branch claude/combat-context. Regenerate `data/combat.js` with `analysis/combat/tools/pack.js --relations`.

### 2026-12-21 — Claude — Pilot analysis counts fights, not killmails (branch claude/amazing-carson-lyuoks)
- Owner's request: tags in big null-sec battles blur a pilot's indicators. `claude/duet-analysis` (af7fbeb) and main (0df850b) are merged into this branch, and the work goes on here. Still on hold: no main merge and no release without the owner.
- Unit: a fight = one side's records in one system less than 30 minutes apart (`app/oprisk.js fights()`). Fight size, space, hours, style, companions, groups, fleet mix, systems and the latest list count each fight once; fleet and hull shares are the average fight. With fewer than 10 fights (20 for the hours) zKillboard's all-time counts stand in, and the section says which was used. A pilot whose newest page is mostly battles gets up to 4 pages (until 60 small-fight killmails).
- Measured on EVE Ref dumps, 2026-06-01 to 12-20, indicators before 11-20 against fights after it. Big-fleet pilots (527): fight-size error 1.27 → 0.83, hull classes 0.65 → 0.53, space 0.28 → 0.22; companions still flying together 18% → 28%. All pilots: companions 44.4% → 50.8%.
- Risk model refit on fights (12,343 pilots): inputs are the small-fight win rate and kills against losses of the last 6 months; log loss 0.4948 → 0.4921. Reliability now goes by the small fights read (40, 10); tested error 8, 11 and 18 points.
- Awox tag: zKillboard's label marks anyone's stray fire on the killmail. Counted now only when the pilot shot a ship of its own corporation or alliance in a fight of 9 or fewer.
- Groups fought beside: a group that lost ships to the pilot's side in the same fight counts against, clear enemies are left out, and one shared fight is not enough.
- From the review of the merged work: a trained model is called that (not AI), relations only when the evidence is one-sided (with the test figures), no counter advice, a first guess under 15% (20% for the time) is not named, uses of capitals are killmails and not drops, a base is hidden when most uses are in one system, ship names are visible, empty sections come last, module names missing from the table come from ESI in the client's language.
- `data/combat.js` 2.2 MB → 1.3 MB (`pack.js --relations --app`); `matchDoctrine`, `threats` and `whoAt` in `app/opcombat.js` need the full pack.
- Tests 608/608. Checked in Chromium on a null-sec fleet pilot and two wormhole pilots, desktop and 390 px, Korean and English: no page errors, raw ids, broken images or sideways scroll.

### 2026-12-21 — Claude — Local intel runs on the dedicated page too (branch claude/amazing-carson-lyuoks, both repositories)
- Owner's request: a local list pasted on catseye-eve.github.io/d/ must be checked there, with no jump back to the full app.
- New `app/localintel.js`, loaded with the first list: alliances and corporations (ESI), where the three largest groups kill most, the optional Lancer and jump freighter check (zKillboard, one request at a time). `app/map.js` keeps its own copy, which adds the camp feed and the analysis button; after the 5.0.0 rework the two can share this module.
- Links: a local list copied on the page or in the full app is `/d/#lc=<token>`; old `/CatsEye/#lc=` links still open the full app. System names link to the map in a new tab.
- `catseye-eve.github.io` branch: `d/index.html` allows `https://zkillboard.com` in connect-src (without it the group systems and the pilot check stay empty) and names local in the title. Release it no later than the app files.
- Does not need the pilot analysis: this commit can go to main on its own. Not released, waiting for the owner.
- Tests: `tests/localintel.test.js`, `tests/dscan-page.test.js`. Checked in Chromium with live data: paste, check, copy, open the copied link, phone width.

### 2026-12-22 — Claude — Help tips say what they explain (branch claude/amazing-carson-lyuoks)
- Owner's request: a "?" with only 도움말 beside it does not say what it is about. `tip.how` is gone; each tip has its own short label (`tip.cyno`, `tip.same`, `tip.risk`, `tip.avoid`, `tip.follow`, `tip.alert`, `tip.local`). `tipHtml(text, label)` in `app/map.js` needs a label now. Do not bring back a generic help label.
- Still generic, left for the 5.0.0 rework: `qTip(text)` calls without a label show `q.how` (설명 / About this) in `app/map.js` and `app/mktview.js`.
- `intel.where` reads 주요 활동 성계 (main systems), the owner's wording.
- Can go to main without the pilot analysis.


### 2026-12-22 — Claude — Pilot analysis: findings first, round fitting window, each language's own times (branch claude/amazing-carson-lyuoks)
- Owner's requests: listing zKillboard numbers is not analysis, so show what they mean; fold notes behind a "?" and make the result readable at a glance; draw fits as the in-game round window; times and dates in the reader's language; Stealth Bomber is 바머 in Korean. Still on hold: no main merge and no release before 5.0.0 and the owner's yes.
- New `app/opinsight.js` (`WCInsight`, no UI, loaded with the analysis): chances for the next fight (how many pilots, a small start growing past 10, capitals or black ops on their side, what they shoot), the chance of a fight within 3 and 24 hours, traits as a place among 4,938 active pilots, a 30-day trend. Constants are fitted on 203 days of public killmails; the tools and results are in the private research repository, `analysis/insight/`. To refit, run them and paste the block `app-const.js` prints.
- Tested on fights after 2026-11-20 by 1,524 pilots not used for the settings; log loss, lower is better, everyone's average / own record alone / model: fight size 1.542 / 1.429 / 1.267; growth 0.178 / 0.225 / 0.169; capitals 0.261 / 0.235 / 0.216; black ops 0.208 / 0.192 / 0.167; targets 1.668 / 1.691 / 1.531. A fight within 24 h: AUC 0.799 (own rate alone 0.762); 3 h: 0.858 (0.768). Traits shown are only those that last: 60% or more of the top tenth stayed in the top quarter the next month (25% by chance).
- Screen (`app/opintel.js`): the board "At a glance" comes first and takes the old next-sortie card's place. Every card opens with one finding; notes sit behind a "?" whose label says what it explains (`opi.q.*`, no generic help label). Bars of one list share one scale. A guess that is too weak is said to be unclear, with its candidates. Cards flow in columns, so short cards leave no holes.
- Round fitting window (`ringHtml`): high slots on top, mid right, low bottom, rigs and subsystems left, empty slots faint, a dashed frame for modules on half or fewer of the losses, names on hover or tap and in a folded list. Slot counts come from ESI (`opiCtx().typeSlots`).
- Times and dates go through `Intl` in the reader's language: Korean shows Korean time, Japanese shows Japan time, the others EVE time, always with the year.
- Also fixed: one repeated id made ESI refuse a whole name request, which left group and wormhole names as numbers.
- The new file is listed in `build.yml`, `pages.yml` (on-demand tags) and `prepare-web.js`. The 5.0.0 rework must keep all analyzer files in those three places.
- Tests 620/620, new `tests/opinsight.test.js`. Checked in Chromium with live data on a null-sec fleet pilot, two wormhole pilots and one alliance, desktop and 390 px, Korean, Japanese and English: no page errors, raw ids, broken images or sideways scroll.

### 2026-12-22 — Claude — A character always with a multibox group is named apart (branch claude/amazing-carson-lyuoks)
- The step that drops a "daily wingman" from a group (`app/opmbx.js prune`) was added for one case, and the owner has confirmed that case was another character of the same player: an account holds three characters, so two sets of one player can fly together. Killmails, birth dates, corporation joins and portraits show no sign between such sets (0 of 108 pairs).
- With the step off, all 24 labelled analyses still name no wrong pilot. The labelled sets hold no known steady friend, so that test cannot show the step is needless. It stays, and the dropped character is now kept in `near` and shown under its own heading as always with them, one player or a friend unknown. It is never called an alt.
- Tests 620/620; checked in Chromium.

### 2026-12-22 — Claude — Everything ships together later; wormhole card and two labels tidied (branch claude/amazing-carson-lyuoks)
- Owner's decision (2026-12-22): nothing from this branch goes out in the weekly release. The local list lookup on `/d/`, the tip labels and the pilot analysis all ship together later. Keep `catseye-eve.github.io` branch `claude/amazing-carson-lyuoks` for the same release. Ask the owner again before merging or releasing.
- `claude/duet-analysis` (af7fbeb) is fully contained in this branch.
- Wormhole card: one line per wormhole, one line per group. The fight-role card no longer says there is no tackle at all when the share is only low. The traits heading says the figures are the last 90 days, since the chance next to it is a forecast and differs.
- Tests 620/620, checked in Chromium.

### 2026-12-22 — Claude — Alts of a pilot named one by one with reasons (branch claude/amazing-carson-lyuoks)
- Owner's request: a well-known four-client pilot showed "no clear sign", although the same-owner conditions were all there. Cause: only the first four companions' pages were read, by kills, and the alt was not among them.
- `app/opintel.js companions()`: companions are ordered by days together, a day counting by its smallest fight, support and tackle pilots double. The owner signs of the first 32 are read first, then the pages of 7: signed or like-named ones first, some other player's set last. The pilot's own pages go back 100 days (3 at most). About 14 zKillboard requests instead of 9, so an analysis takes about 30 s instead of 20.
- `app/opmbx.js`: new signs `sameBio` (a bio of their own, the game's default texts left out) and `follow` (out only on days the main is out). The corporation join window is 2 minutes instead of 10: when a corporation is founded friends join within the hour. The portrait and died-together rules are stricter.
- `altsOf()`: "likely" needs two reasons or a high group, "possible" one. The card and the header name both, with the reasons. Corporation and alliance reports still show high groups only. Reports saved before still draw.
- Measured on labelled sets: the follow rule finds 175 of 247 known pairs and 1 of 931 pairs of different people. No stranger is named in the 22 labelled runs.
- Tests 624/624; checked in Chromium with live data in Korean and English, desktop and 390 px. Still held for the single later release.

### 2026-12-22 — Claude — Who comes along and in which ship, role marks, the place of the fight (branch claude/amazing-carson-lyuoks)
- Owner's requests: looking up a tackle alt should predict that the main comes along and in which ship; neon role marks; exact ship names instead of classes; the wormhole effect, the size of the hole on the way, shield or armour, and in null the distance for capitals and black ops all change the ship.
- `app/opcombat.js comesAlong()`: the chance that the main (or an alt) is in the same fight, from fights of the last 100 days that both characters' pages cover, newer ones heavier, and their ship: half what they flew then, half the next-sortie model. Tested on about 2,100 fights of six known multiboxers, each from earlier records only: said 93% was 93%, 55% was 53%; first ship right 30%, one of three 50%.
- `app/opintel.js`: `comesHtml` (top of the board), `neon` / `marksOf` (main, FC, streamer, capital, cyno, one fight role; "Tackle alt" for an alt), `altFlies` (exact hulls). FC = the Monitor on their records, streamer = a Twitch or YouTube channel in their own in-game bio; the private creator and FC lists are not used. An alt now also finds its main (`companions`), and a character with an owner sign to somebody outside the set is no longer called this pilot's alt (`altsOf`).
- New `app/opplace.js` (`WCPlace`, no UI) and `data/place.js` (61 KB, groups only, no characters), loaded with an analysis. The board has a system box and selects for the space, the effect and the hole; everything about the next fight follows. The user's own system is the default when it is known and not in highsec. Reports keep a compact sortie list (`r.hist`); older saved reports draw without the place row.
  - Learned from 2.84 million public killmails (EVE Ref), 35,605 pilots; tested on 80,977 later sorties: first pick 31.6% to 32.9%, in wormholes with an effect 28.3% to 30.7%, Wolf-Rayet 21.1% to 27.5%. Wormholes have their own weights.
  - Hulls too big for the hole are left out by the game's rule. C1 medium, C2-C4 large, C5-C6 capital, C13 frigate unless the user picks another size.
  - Capitals and black ops of the group: its rate over 60 days times the distance from where it uses them. Within 6 ly capitals are about twice as likely, past 7 ly the usual or less, past 20 ly under half; on an untouched period AUC 0.85 against 0.78 for the rate alone.
  - The distance works on the odds. The first version multiplied the rate and stopped at 50%, so a group with black ops in 62% of its fights showed 50% inside jump range. Capital forecasts above one half came true less often than said, so they stop at one half, or at the group's own rate when that is higher.
  - `data/place.js` ages: rebuild it with the private research repository's `analysis/place/` before the release.
- The new files are in `build.yml`, `pages.yml` and `prepare-web.js`; the 5.0.0 rework must keep them there.
- New `tests/opplace.test.js`. Checked in Chromium with live data, Korean and English, desktop and 390 px, dark and light marks. Still held for the single later release.

### 2026-12-22 — Claude — Lost tractor units and depots no longer count as ships (branch claude/amazing-carson-lyuoks)
- Seen while analysing a pilot: Mobile Tractor Unit was among the ships they fly. A deployable's killmail names its owner as the victim, though the owner need not be there. 7% of all losses are deployables, and for about one pilot in seven they are 20% or more of the losses.
- `app/opintel.js disown()`: every killmail page read for a report is checked once. When the victim has an owner, the type is not in `data/ships.js` and nothing is fitted, nobody is its victim. A ship newer than the table still counts, since it has modules fitted. Shooting somebody else's deployable still counts as a kill. Pages keep their length, so paging works as before.
- The risk weights stay. On 12,229 pilots' small fights after 2026-11-20 the log loss goes from 0.4834 to 0.4808, and from 0.4994 to 0.4676 for the 1,103 pilots with many such losses (said 75%, happened 77%; before 69%). Refitting gave the same (0.4809). Script: private research repository, `analysis/blob/risk-ships.js`.
- zKillboard's own all-time numbers still include them.
- Tests 630/630, one new. Checked in Chromium with live data.

### 2026-12-22 — Claude — Ratter and miner marks on a pilot (branch claude/amazing-carson-lyuoks)
- Owner's request: call it 랫질러 (Ratter), and add a mark for mining. Both stand beside the other role marks, on the pilot and on their likely alts, from 3 such ships lost in the last 120 days.
- `app/opcombat.js pve()`, data `r.duet.pve`. Ratting: a rat's faction on the killmail, or the pilot's own tractor unit lost there within the hour. Mining: a harvester fitted. The hull alone does not say it: 76% of the Ventures lost without a harvester carried an industrial cyno. Abyssal losses do not count.
- Whoever hunts ratters has the rats on the killmail too, so a loss with a scrambler, disruptor or bubble fitted, or in a system where the pilot shot somebody else that hour, does not count as ratting; nor do scouting, hauling, tackle and logistics hulls.
- "한눈에 보는 분석" gives the chance of another such loss within 60 days beside the average, from the second one on. "전투 방식" lists the ships, with the last date and system. The rule and the test are behind its "?".
- Chances fitted on 90,666 pilots and checked on 89,136 others at a later date: with the mark 38% lost another ship ratting (average 8%) and 27% mining (average 4%). The number of such losses says it, their share of all losses hardly does. Script: private research repository, `analysis/pve/`.
- `disown()` now keeps the owner of a lost deployable in `k.gear`.
- Tests 631/631, one new. Checked in Chromium with live data. Not released.

### 2026-12-22 — Claude — Fight sizes count pilots only, and duels are no awoxing (branch claude/amazing-carson-lyuoks)
- Seen while analysing a pilot: a kill made alone read "2 pilots", because a rat was on the killmail, and one-on-one practice with a corporation mate in Jita read "Awoxing 9%".
- NPC attackers (rats, gate guns, structures) sit on 29% of low-sec and 14% of null-sec killmails. `app/opintel.js headcount()` and `app/opinsight.js rowsOf()` now count characters. The size, growth and trait numbers in `app/opinsight.js` were refitted on the same killmails; the "when" model does not use sizes and stays.
- Tested on 1,524 pilots' fights after 2026-11-20: the log loss of the size forecast goes from 1.2820 to 1.2692. For the 80 pilots with NPCs in a fifth or more of their fights it said 17.5% solo, now 36.2%, and 35.9% happened.
- `app/oprisk.js` still draws its "9 or fewer" line on attackers, as it was fitted; NPCs move only 0.3% of killmails over that line.
- `ownShot()`: one pilot against one in high sec is a duel unless the victim flew a hauler or a mining ship. A third of all small-fight kills of an own-group ship are such duels, and 1% of them had an unarmed victim. The same shot in low, null or wormhole space still counts.
- Tests 631/631 (two cases added). Checked in Chromium with live data. Not released.

### 2026-12-22 — Claude — Report as slides with pictures, fits of likely ships, and who is in which ship (branch claude/amazing-carson-lyuoks)
- Owner: one long picture of the report cannot be pasted anywhere; three cards to a row, on slides. Where is the fit of the ships this pilot probably flies? And with a local list and a d-scan together, take the only other pilot to be in the ship on the scan and find that fit too. Also: which corporation and alliance a pilot is in is public, not an estimate.
- **Slides** (`app/opintel.js navHtml, slideTo, shotNode`): the pilot stays on top; three cards to a slide, the likely fits on one of their own, cards with nothing to say together on the last. Previous/next, numbers, arrow keys, swipe. "Copy this page as an image" and "Save all" draw each slide 1,240 px wide through `app/shot.js` (`WCShot.png`): the node goes into an SVG `foreignObject` with the style sheets, the needed web fonts and the images inside. The rules are read from the CSS file again, because `cssText` loses `font: … var(--ui)` when another font property follows it.
- **Fits of likely ships** (`app/opfit.js`, `WCFit`): a fit is public only when a ship is lost, so a hull never lost had none. `find()` takes the pilot's own last loss, else the most typical fit of the corporation, the alliance, then everybody (one loss per pilot, same kind of space first), and says whose it is and what share of the modules to expect right. Up to three likely hulls, looked up after the report is drawn and when the place changes. If zKillboard does not answer, the card says so and offers a retry; that is never saved as "none".
- **Who is in which ship** (`WCFit.match, view`, `app/util.js pairNow`): the last local list and the last d-scan are kept side by side for 20 minutes, on both the utility card and `/d/`. One other pilot: the fit is shown at once. More: a button each, up to 15 pilots; above that only those whose name a ship carries. Below 35% no ship is named, only candidates, and any candidate can be picked. Own characters are left out (logged-in ones, or "That's me", kept in this browser as `intelMe`).
- A paste with d-scan rows and names mixed now says so; "Check local" uses both. A short name list with one of the user's own characters in it counts as local at once.
- `/d/` showed ship names in English under a Korean page: `nameLang` now follows the page's language, as in the full app.
- The group card is called "Corporation and alliance" and marked as a record; only the doctrines in it are marked as an estimate. The wormhole card is a record too (its residents were already marked).
- Tested on 1.87 million losses and 5 months of killmails: the pilot's own last fit has 74% of the next one's modules, a corporation mate's 55%, an alliance mate's 40%, anybody's 33%. One pilot and four ships: right 68% of the time (26% by chance), 92% when it says 80% or more. Scripts: private research repository, `analysis/fits/`.
- Tests 648/648, 17 new. Checked in Chromium with live data (desktop and phone width, outage and retry, reopening a saved report). Copying a picture was not tried in Safari or Firefox. Not released.

### 2026-12-22 — Claude — Ratting losses are marked an estimate; the last slide fills up (branch claude/amazing-carson-lyuoks)
- Seen while analysing a pilot: a Tornado fitted to snipe other pilots (artillery, two sensor boosters, no tank) was listed under "Lost while ratting" as a fact, because an NPC was on the killmail.
- Tried leaving out ships with a scan resolution script loaded and did not keep it: on 2,018 such losses the pilots lost a tractor unit of their own (30% against 20%) or another ship while ratting (51% against 43%) on another day at least as often as the rest. The rule would drop real ratters.
- So the line in "전투 방식" now carries the estimate mark, and its "?" says such a ship can slip in.
- `reportHtml()`: cards with nothing to say join the last slide when it has room, instead of taking one of their own.
- Tests 648/648. Checked in Chromium with live data. Not released.

### 2026-12-22 — Claude — Colours that say friend or enemy, won or lost; alts in the fleet size (branch claude/amazing-carson-lyuoks)
- Owner: the report is not intuitive enough. Paint "enemy" red and "friend" blue, so that nobody has to read the heading first.
- **Friends and enemies** (`app/opintel.js relHtml`): the word itself is a filled label in the heading, red for enemy and blue for friend, and its groups stand in a block of the same colour with the count on the right. Estimated residents of a wormhole get the same label (`sideTag`): enemy, friend or own group.
- **Won, lost, killed**: green and red numbers in the header, the risk card, the monthly kills and losses, each fight and the head-to-head records ("22승 6무 7패"). The head-to-head heading names the group whose results they are. A bar under the risk text shows win against lose.
- `hue(c, value)` marks a value inside a text and `ink(text)` escapes the text and draws the marks, so all seven languages keep their word order. `--friend` is a new colour in all three themes. Words and signs stay, so nothing depends on colour alone; the colour-blind mode still swaps green for blue.
- **Alts in the size tile** (`crewOf`, `r.crew`): how many likely alts usually fly along, in how many of the recent fights, and how many people that leaves when alts count as one. Up to 40 fights of the last 180 days, each by its fullest killmail; shown from 3 fights with alts and 10% of all. Marked an estimate. Reports saved before this draw without it.
- Tests 650/650, two new. Checked in Chromium with live data: three themes, colour-blind mode, seven languages, phone width. Not released.

### 2026-12-22 — Claude — A sniper is no ratter; every likely alt gets a chance to come along (branch claude/amazing-carson-lyuoks)
- Owner: a Tornado listed under "ships lost while ratting" was not ratting. Right: it was a sniping fit without tank, and a rat happened to be on the killmail.
- The earlier check asked whether the **pilot** rats on other days. The question is whether **this loss** was at a site, so it was measured again loss by loss (own tractor unit lost in the same system within the hour). Cruisers and larger with rats on the killmail: 8.2% with a tank module, 0.5% without, 0.2% without tank and without rats. Frigates and destroyers: 1.3% and 1.1%, no difference.
- `app/opcombat.js pve()`: a cruiser or larger without one tank module or tank rig no longer counts as ratting on the rats alone (`bare`). An own tractor unit lost there still counts, and nothing is left out when a module is unknown. The chances by count were fitted again (`PVE.rat`); the log loss falls from 0.275 to 0.241 on the test half, and marked pilots still lose another one 38% of the time.
- **Who is likely to come along** showed four at most. Now the four likeliest keep their cards and everybody else follows in short lines with ship and chance.
- The chance needs the alt's own killmail page, and only seven companions are read to find the alts. `altPages()` reads the likely alts still missing, six at most, after the alts are named. The estimate of who is an alt does not use them. About 1 to 1.5 seconds each.
- Tests 651/651. Checked live in Chromium in seven languages and at phone width. Not released.

### 2026-12-22 — Claude — Likely alts who mostly fly apart are named on the first slide (branch claude/amazing-carson-lyuoks)
- Owner chose to show them. Before, a likely alt with under 10% chance to come along (`COME_MIN`) was simply missing from the first slide, which looked as if none had been found.
- `app/opintel.js apartHtml()`: its own row below those who come along, "대체로 따로 다니는 알트", with the chance, the record and the two ships the alt flies most on its own. Only alts rated likely; the "?" note says where the line is.
- Tests 651/651. Checked live in Chromium: seven languages, light theme, phone width. Not released.

### 2026-12-22 — Claude — A cyno counts only when it was fitted (branch claude/amazing-carson-lyuoks)
- Fault: `roles()` in `app/opmbx.js` took any cynosural field generator on a loss mail as "fitted", also one in the cargo hold (flag 5) or fleet hangar (155), and the report labels it a fact. On four full days of public killmails (66,937) 70 of 1,140 such losses (6%) only carried it, which marked 67 of 948 pilots (7%) wrongly. Now high slots only (flags 27 to 34). Every other module counter already checked the slot.
- `opi.fight0` no longer says tackle duty is rare: it could contradict the tackle mark. `opi.dropAt` says that its share covers older records too, since it stands under a 30-day count.
- Tests 651/651, checked live. Not released.

### 2026-12-22 — Claude — The last-7-days line tells kills and losses apart (branch claude/amazing-carson-lyuoks)
- zKillboard's `activepvp.kills` counts kills and losses together (checked on six pilots, all equal), but the report called the sum kills. `analyze()` now adds `week.split` [kills, losses] when the killmails read add up to that sum; otherwise, and for saved reports without it, the line says it is both together (`opi.weekAll`).
- Tests 651/651, checked live. Not released.

### 2026-12-22 — Claude — The pilot analysis brought onto 5.0.1 (branch claude/happy-edison-z3l7qq; not on main, not released)
- Owner: several assistants worked on the analysis side by side; sort it out and combine it. The line to continue is `claude/amazing-carson-lyuoks`: it holds everything of `claude/duet-analysis` and 19 newer commits. **Do not show or build on `claude/duet-analysis`**: it still counts 19 days of kills together with two years of losses, so "ships flown most" were the ships lost most.
- That line is merged here with main 5.0.1. Where both changed the same place: the light pages and their `TOOLS` list of 5.0.x stay, and the D-scan page answers a local list itself. `api.opi()` is called in the deferred `mountRest()` of `app/util.js`, so the analysis does not slow the start of the map. The word list is the union of both; `dp.lc*` is gone.
- Faults the merge brought out: the help tip of the jump card would have said "undefined" (new `tip.fat`, seven languages); the check of ESI routes did not know `/characters/{}/corporationhistory`; `opiLast`, `opiUsed` and `intelMe` were not named in the backup test (left out of the backup on purpose).
- The companion change of catseye-eve.github.io (`d/index.html` allows zkillboard.com, new title) is on the branch of the same name there. It must be live no later than this.
- Tests 934: 932 passed, 2 skipped, none failed. Checked in Chromium with live data: a full pilot analysis (31 s, seven slides), `/d/` with a local list in Korean and in English at phone width, appraisal, PI, wormhole and map pages without a page error. Not checked: desktop packaging, a real sign-in, Safari, a real phone.
- The owner's earlier word stands: ask again before merging to main or releasing. A release needs a version and a `data/patches.json` entry.

### 2026-12-22 — Claude — A whole local at once, and a pilot report that starts after five seconds (branch claude/happy-edison-z3l7qq; not on main, not released)
- Owner: make the combat analysis faster and build a tool for a local with many different pilots.
- **New: "로컬 전투 분석"** (`app/oplocal.js`, `#oplBox` under the local intel result, wired in `localFight()` of `app/map.js`). One button reads one zKillboard page per pilot (1.6 s each, 40 a go, the rest on request, can be stopped) and draws after every page: how many are dangerous, active, quiet, without a record; the gangs with their size in a fight, hulls, roles, likely number of real people and which gangs fought each other; the pilots to watch with risk, last fight and ships. "자세히 분석" opens the full report. Own characters and own corporation or alliance are left out. Nothing is read before the button.
- zKillboard refuses several pilots in one request, so the gain is in the order: a page also names everyone who fought beside the pilot, and the pilot nobody has mentioned yet is read next, largest group first (`next()`).
- **Gangs**: two pilots are tied by a shared fight in the last 30 days or by the same alliance, or corporation without one (NPC corporations tie nobody). Two sets join only when half of all pairs between them are tied and they did not mostly shoot each other; joining on any one tie chained strangers together. On 1,965 locals rebuilt from public killmails (EVE Ref, 2026-10-01 to 12-20), pairs put together were right 94%, 92% of the true pairs were found; after five pages 84 to 88% already. Pairs of the same group without a shared killmail were left out of the count.
- **Risk from one page** (`MODEL`): 19,251 pilots, cut 2026-12-01, five folds, log loss 0.512; the full model without its monthly numbers has 0.526. It can differ from the full report by a point, the "?" says so.
- **Bands** (34,996 pilots, cut 2026-12-13): a small-fight kill within the next seven days for 72% of "dangerous" (10 or more in 30 days and a fight this week), 30% of "active", 3% of "quiet". A high chance to win with few kills is no reason for the top band: 40%. **A pilot whose own page is not read is never called quiet**: a friend's page shows that somebody is active, not that they are not.
- It needs the EVE login and does **not** use up the one full analysis a day. That limit is the owner's to decide; it was asked for the full report only. (Decided the same day: two lists a day, see "5.0.2 release preparation".)
- **The pilot report comes in two steps** (`fetchReport(c, target, early)`): as soon as the pilot's own page is read, a copy marked `part` is drawn (about 5 s instead of 29 to 31), then the whole one replaces it on the same slide. `part` reports are not saved and do not start the search for fits; when the rest fails, the report shown before comes back. After a local analysis the first step takes 3 s, since the page is already in hand.
- Tests: `tests/oplocal.test.js` (12, made-up pilots). Suite 946: 944 passed, 2 skipped. Checked in Chromium with live data on a list of 64 real names: Korean and English, 360 to 1,440 px, seven languages, three themes, stop, no login. Not checked: desktop packaging, a real sign-in, Safari, a real phone.

### 2026-12-22 — Claude — Twelve companions are read for the alts, not seven (branch claude/happy-edison-z3l7qq; not on main, not released)
- Owner: a pilot's alt was missing from the report. It was out on 30 days in the time both pages cover, the pilot on every one of them, 85% of its kills next to the pilot's: a plain `followOf` case. Its page was never read. It stood tenth in `onDays()`, only seven pages were read, and it shows no owner sign that would have moved it up (made five years later, joined the corporation 11 minutes after the pilot, not 2; other name).
- `MBX_PAGES` 7 -> 12. On 81 days of public killmails 251 of 2,500 busy pilots (10%) had a companion who is only out with them below the seventh place; those with an owner sign were moved up and read already, so the pilots helped are fewer. ESI owner signs (birth, corporation joins) for 150 such pairs each: 63% at places 1 to 7, 65% at 8 to 12, 40% at 13 to 24, 3% for companions who fail the check. So 12, not more.
- The missing alt is now named as "possible": one reason alone is never "likely". Reading up to 24 companions added nobody else for this pilot.
- The full report takes about 38 s instead of 29 to 31; the first slides still come after five.
- Joining a corporation within 30 minutes was looked at as a further sign and left out: it adds 0 to 6% of such pairs.

### 2026-12-22 — Claude — 5.0.2 release preparation: two local analyses a day, the report as a web page (branch claude/happy-edison-z3l7qq, released from main)
- Owner, on whether to merge both repositories to main: the local analysis is for logged-in users only, **two a day, reset at downtime** ("really important"); leave the number-of-killmails choice out for now; add the web page save at once; release it as 5.0.2. So this ships outside the weekly rhythm and as a patch step, both by the owner's word.
- **Limit** (`app/oplocal.js` `gate`, `spend`, `LIMIT = 2`): per logged-in character and EVE day (11:00 UTC). One local list counts once, whatever the order of its names; "read more" and going on after a stop belong to the same one. It is counted when the first page of zKillboard has arrived, so a refusal uses nothing. The gate is asked in `run()`, before every page and on every draw, not only by the button; signing out or a second tab that took the last one ends the reading. The count starts again on the open page at downtime.
- Stored as `oplUsed` ({character: {d: day, l: [list keys]}}) and, for a list read to its end, `oplLast` (the latest two results, shown again today without reading). Both are left out of the backup on purpose (`tests/ledger.test.js`). Like the one full report a day, the count lives in the browser: another browser or device has its own, and clearing the site data gives it back. A limit across devices needs a server that knows the login; there is none.
- "Who is in which ship" (up to 15 pilots) stays open without a login and uncounted, as before. The owner may want to decide on it.
- **Web page save** (made by GPT as `web-slides.patch`, read in full before use): `app/shot.js web/deck/reader`, button in the slide bar, web only. One HTML file with all pages, pictures inside, a content policy that allows no network, noindex, no login data. Added here: a report that is still being read cannot be saved, and the messages say what happens. GPT's `killmail-windows.patch` (choose 50 to 200 killmails) is not in.
- The guide and the seven READMEs name the new tools; the sentence that `/d/` hands local lists to the full app is gone, and the table of what is sent where has a row for the analyses.
- `data/place.js` was not rebuilt: its data ends 2026-12-20 and the private research repository is not part of this session. Rebuild it for a later release.
- No shell file changed, so apps on 5.0.0 and 5.0.1 take the web pack.
- `catseye-eve.github.io` main goes first (its `/d/` must allow zkillboard.com before the new page files arrive).

### 2026-12-22 — Claude — Gank check: the note on a pulled CONCORD gives the wiki's figures (branch claude/happy-edison-z3l7qq, released with 5.0.3)
- Owner, after two Reddit comments on pulling: correct the note. It said nobody has an exact figure; the EVE University wiki has one (CONCORD and Suicide ganking pages): 24 s for 19 in 0.5, 19 for 14 in 0.6, 11 for 6 in 1.0. The tool's +5 s was right, no number changed.
- Added: one CONCORD spawn answers one ganker, so "Pulled" holds when as many spawns wait as there are gank ships. Seven languages (`gr.note`), and the comment at `EARLY` in `app/gank.js`.
- Rules, for replies: Lead GM Arcade's post of 2021-12-01 (forum topic 334480, post 54) withdrew the ban in its own update; pulling and defensive spawning are "currently permitted". The official list of known exploits could not be opened from here, so a later change is not ruled out.

### 2026-12-22 — Claude — 5.0.2 is out and checked
- Desktop run 51078975499, web and tests runs: all jobs succeeded. The release has 14 files, and the dmg, exe, win.zip, AppImage and deb match the published SHA256SUMS. The site serves 5.0.2 as the first patch entry. Not checked: an installed app taking the update, a real sign-in.

### 2026-12-22 — Claude — 5.0.3 preparation: both analyses on /d/, two pilot analyses a day, none counted for United Cats, the main told from the alts (branch claude/happy-edison-z3l7qq in CatsEye and catseye-eve.github.io, released from main)
- Owner: why does /d/ not have the analyses; why was a pilot's main not found; two pilot analyses a day instead of one; "United Cats [CAT] 얼라이언스 멤버면 전부 무제한"; why do ships show as numbers; the role label "부스터".
- **/d/ runs both analyses** (`app/dscan-fight.js`, loaded by `app/dscan-page.js` after the reader, d-scan tool only). It gives `opintel.js`, `oplocal.js` and `opfit.js` what `opiCtx()` of `app/map.js` gives them; systems come from `data/map.js`, loaded with the ships. **When an analysis starts to use a new field of that context, add it in both places**; `tests/dscan-fight.test.js` compares them. Missing on /d/: the coalition of an alliance and "my system". Everything there shares one zKillboard queue (`WCLocalIntel.zkQueue`).
- **Login on /d/**: EVE knows one callback, `/CatsEye/`. `app/sso.js` marks a login begun on /d/ (`to: 'd'` in the pending entry), and the script at the head of `map.html` passes `?code&state` on to `/d/`, a fixed path, where `WCSSO.resume()` finishes it. After a change of that script put its new hash into the page's policy (`tests/welcome.test.js` checks it). What was pasted is kept in this tab's session storage over the login. A new web login lives per tab, so a /d/ tab opened from the logged-in app asks for its own.
- **Release order**: `catseye-eve.github.io` main first. Its /d/ policy must allow login.eveonline.com and images.evetech.net before the new page files arrive.
- **Limits**: `LIMIT = 2` in both files, reset at downtime. The opponent analysis counts targets (`opiUsed` {character: {d, l: [kind+id]}}; an old bare day counts as one), and the same target is free for the day. `opiLast` is a list now, up to six reports a character. `WCSSO.member()`: alliance 99012067 from public `POST /characters/affiliation`, asked once an hour; no answer means the count applies. The owner replaced the earlier "no exceptions, admin included". zKillboard's own refusals still apply to members. The public texts do not mention the exception; only members see it on the panel.
- **The missed main** was not the model: with every page read the pair is found as "likely" (84 days out together, both lost ships on 26 of them). The page that shows it was among the last of 18 requests, and pages zKillboard refused were dropped in silence, after which the report said that nobody was found. Replayed: the same screen appears when the queue stops after 3 to 16 answers. Now the losses of the two closest are read before the companions' own pages, a dropped connection or 5xx is tried once more (`zkPump` in map.js, `ask` in localintel.js), `r.miss` counts pages not delivered, the report says so, never "none found", and "read the rest" is free. That it happened this way on the owner's side is likely, not proven.
- **Numbers for ships**: a saved report was drawn after a reload before `data/ships.js` was there and never again. `reopen()` draws it once the ship and module names are loaded.
- **"부스터"** (`opi.nb.command`, `opi.r.command`, `opi.fc`): it is about command ships, not about combat boosters. All seven languages now use the game's own name of the group Command Burst (ESI group 1770), by the owner's word: the official term where the everyday word is not certain. "갱부" and "링스" are what Korean players also say.
- **Main or alt** (owner: the page took the pilot looked up for the main and their real main for a tackle alt). `mainOf()` in `app/opintel.js`: the main is the character made 90+ days before every other likely one, with 1.5+ times the kills in all of each. `mainFacts()` asks zKillboard for the all-time totals of up to five likely alts (one request each); birthdays are read before. `r.mbx.main` is an id, 0 when the two signs disagree, and missing when a request failed or there are more than five; then only the older sign counts (who keeps to whose days, `out.main`). `mainId()` is the one place that answers it. With 0 the page says "characters of the same player" and never "main" or "alt". Tested on 38 players whose public bio says which character is the main, found among about 61,000 bios of pilots on public killmails (each player once; ordinary words, quoted chat and one joke left out by hand): named for 27, right for all 27; age alone 34 of 38, kills alone 32. The thresholds were set before the test. The list has names, so it is not in this repository.
- **First slide** (owner: some boxes were needlessly big; show more in short form, the other pages stay as detailed as they are). `.opi-tiles` is a flex row of boxes as high as their content; the share of the pilot count stands beside its number. `factsHtml()` draws "기록 요약" under it: ships flown most, last ship lost, roles, capitals, last seven days, busiest days, systems, small-gang ratio, and the own characters who come along. These are the values of the later slides, never new ones.
- Checked in Chromium under the real addresses with the login server stood in for and live ESI and zKillboard: start, login and return with the pasted list kept, local analysis, full pilot report with alts (45 s), a member without a limit, saving the web page, English at 390 px. Not checked: a real sign-in, the installed desktop app, Safari, a real phone.

### 2026-12-22 — Claude — 5.0.3 is out and checked
- Desktop, web and tests runs: all jobs succeeded. The release has 14 files and they match the published SHA256SUMS. The site serves 5.0.3 as the first patch entry. Not checked: an installed app taking the update, a real sign-in.

### 2026-12-23 — Claude — 5.1.0 preparation, overnight: tools easier to find, jump planner, bios read for alts, lighter start (branch claude/happy-edison-z3l7qq, NOT released: main waits for the owner's word)
- Owner, before going to sleep: the analyses are hard to find and their names overlap (d-scan, local intel, combat analysis); strengthen the guidance for new users that 5.0.0 was meant to give; keep the site light; run many unknown accounts through the analysis and mend what it misses; do not neglect the jump planner and the map; describe the new functions in the README, guide, Tools and About.
- **Names and places**: "Opponent analysis" (`opi`) is a page of the utilities and a tab of /d/. One box takes a name or a whole local list. "D-scan & local" (`dscan`) only reads pasted text. `#tool-<card>`, `#utab-<page>`, `#mkt` and `#chain` open a place directly; About's start list uses them. `util.home` lists the tools by purpose.
- **Loaded when opened**: `LAZY` in `app/util.js` now also holds the questions (`field`, `app/fieldref.js`). A tool there may give its own `init` and `show`. Built as the web build, on a slowed phone (4x CPU, 1.6 Mbit/s): the map page went from 1,671 KB in 87 files to 1,593 KB in 80, page elements from 1,595 to 1,217. First paint is the same within the spread (about 1.5 s), the load event about half a second earlier. Measure built copies only: the raw source counts all seven languages.
- **Jump planner**: start and goal fields in the panel, results before the rare settings (`jump.more`), waits and fatigue in three rows (`fat.row`, `fat.next`, `fat.end`; `fatTotal` stays for the copied text). A `#route=` link opens the sheet on phones. `sheet.open` says what the button opens.
- **Links on phones**: `#sys=` opens the system's details, `#tool-` goes to its card also when other cards are open above it (`bringCard`, looks once more after 1.8 s because the cards above fill late, not when the reader has scrolled).
- **System details**: `endHint()` names the next step after one end of a route is chosen, and with both ends shows the jumps and a button to the route.
- **Names on the map**: a favourite's own label replaces the plain one (`named`), and `offRing()` keeps a name clear of the ring around the selected system and the ends of the route.
- **Bios** (`saidIn`, `saidOf`, `linkedIn` in `app/opmbx.js`; `declared`, `SAID_MAX = 8` in `app/opintel.js`): a character linked in a bio next to a word for main or alt is listed with the reason `said`, also without shared killmails, and a stated main beats the estimate. Characters the pilot's bio merely links to are read as well, for they may name the pilot in turn. It is the pilots' own statement; whether it is true cannot be checked, and the page says so.
- **Second reason shown**: an alt called likely on one sign rests on the score of all shared fights; the card now names that too (`opi.why.set`), as the note under the card promises two reasons.
- **Bios further down the list** (`farSaid`, `BIO_MORE = 28`): the companions on places 33 to 60 are read for their bio alone, one ESI request each and no zKillboard request; only one that names the pilot, or a character already taken for theirs, is looked at in full. In 63 reports this found one alt nothing else had found (place 40); none was lost. Places 61 to 120 stay unread.
- **Names shown as numbers**: 5 of 63 reports showed a number for an alliance everybody knows. ESI answers 404 for a whole `/universe/names` list when it refuses one id in it, and it does that for characters that exist, for a while at a time (seen the same day: named first, refused half an hour later, while `/characters/{id}/` answered). `named` in `app/opintel.js` and `app/localintel.js` and `namesAsk` in the map's local intel now halve the list until that id is alone (at most 30 requests in the report, 20 in the lookup); the report then reads that one by itself. Any other failure is asked once more, but not after a 429 or 420. `/d/` passes the status on for this (`esiPost` in `app/dscan-page.js`). The lost names also weakened the estimate: with them back, three alts of one pilot went from possible to likely.
- **5.1.1 prepared on the work branch** (owner, 2026-12-23: "2회, 2회 였던거 3회, 3회로 늘려줘", meaning the opponent and the local analysis): `LIMIT = 3` in `app/opintel.js` and `app/oplocal.js`; the app's texts take the number from there, the guides and READMEs name it in words. The combat log analysis has no limit. The feature groups and the hourly schedule are on main since `565764c` and checked live (web only; the desktop app gets them with 5.1.1).
- **5.1.0 is out and checked** (2026-12-23 KST): release v5.1.0 with 14 files, the five installers match their SHA256SUMS; the site announces 5.1.0; gank modes, guide and `/d/` opened live without page errors. The first web build of `9406322` failed in `tools/check_site.py` ("Broken guide section ... #opi"): `opi` was missing in `GROUPS` of `app/guide.js`, so the section was overwritten by the next one. Fixed in `dbb8951` (main), with a test that renders the guide pages. **Lesson:** before a release run the "Site" step of pages.yml locally (`npm ci --prefix tools`, on a copy of the repository); the test suite alone did not cover it.
- **Login error reported by a user** (`invalid_scope`, "The requested 'publicData' scope is not valid."): a login with no feature chosen (since 5.0.0) and the pass of a locked room (since 3.11.0) ask for `publicData` only. EVE lets an application ask only for scopes that its registration at developers.eveonline.com lists, and the owner added `publicData` there on 2026-12-23 (KST); no release was needed. A login with at least one feature ticked never asked for it. Not confirmed yet with a real login without features: EVE checks the scope only after the sign-in, so it cannot be tried from here.
- **On main since `565764c`:** the features on the About page and in the seven READMEs stand in groups (owner: "카테고리화 하면 더 좋을듯"), and pages.yml runs hourly instead of every 3 hours (owner: the market overview was 1.5 hours old). The texts that say "every 3 hours" were left, since GitHub skips many scheduled runs; look at the real interval after a few days.
- **Tactical destroyer modes in the gank check** (owner, 2026-12-23: "T3 모드 선택 넣고 5.1.0 배포해줘"): `tools/build_tank.py` now keeps the defense and propulsion modes (unpublished types, group 1306, tied to a hull by their English name) and writes `m: [[ship, defense, propulsion]]`; `data/tank.js` was rebuilt from the real SDE (build 3857798) and differs only by these ten types. `calc(T, {ship, mods, mode})`, `modesOf(T, ship)`, setting `gankMode`. Defense divides the resonances of the hull's layers by 1.5 without a stacking penalty and speeds the Hecate's armor repairers, propulsion divides agility by 1.5 or 3. The plain hull equals the sharpshooter mode and is the default, so nothing looks safer than it is; the hauling report uses it too. The Anhinga's modes change no resistances and are left out.
- **Batch of the night**: 63 pilots read (34 with a character named in a bio, 29 at random), no page error, no broken text. Replayed from the stored answers with this code: nothing lost. Of the characters whose other one is known from a bio, 18 of 19 alts and 8 of 15 mains lead to it. This is partly circular, since the bio is also what the analysis reads; most mains that miss have no killmail with the alt and do not name it.
- **Known limits**: an alt that never appears on a killmail with the pilot and is named in no bio cannot be found. A Cyrillic font file (29 KB) loads on every page because of "Русский" in the language list.
- Before the release: `python3 tools/bump_version.py --check` (5.1.0 is set), the date in `data/patches.json`, then main. `catseye-eve.github.io` has no change this time.

### 2026-12-23 — Claude — 5.2.0 preparation: doctrines and FCs of a group, unlimited use for a period, clearer names (branch claude/happy-edison-z3l7qq in CatsEye and catseye-eve.github.io, NOT released: main waits for the owner's word)
5.1.1 was never released; its points are part of 5.2.0.
- **Admin tab "후원자 이용권"** (first called "무제한 이용"; owner: "특정콥이나 얼라를 1달 또는 2달간 무제한으로 열어준다던지"): one entry per pilot, corporation or alliance with a first and a last day (or none), in the key `unlimited` of `banners.json` in the notice repository, saved like the banners. `WCSSO.member` returns `{home}` or `{until}`; the limit itself is still kept by the browser only. The list is public, as the whole file is. `/d/` reads it too, for which `d/index.html` allows raw.githubusercontent.com.
- **Names** (owner: "이름을 좀 구분지으면 좋겠는데 햇갈리고"): `util.pvp` My combat logs, `util.opi` Pilot & corp analysis, `opl.title` Local threat check, `util.dscan` D-scan & local intel. Ids, addresses and the tool page URLs stay as they were. Older entries of `data/patches.json` keep the old names.
- **Layout**: the local threat check sits under the looked-up list in the d-scan and local card (`threat` in `app/util.js`), the other analysis has a page of its own. A login begun there comes back to it (`came`).
- **Fleets of a corporation or alliance** (`app/opgroup.js`, `window.WCGroup`; owner: "주요 독트린에 대한 정보도 알려준다던지 세세하게", "FC가 누구라던지"). Four more zKillboard pages: kills over 1 billion ISK, and killmails with command ships (group 540), command destroyers (1534) and the Monitor (45534). Fights are put together per system with a break of 30 minutes; own hulls per pilot; fleets of 10 or more own pilots (5 when there are few) are joined by likeness of their hulls (`SAME`), and only what comes back on a second day is called a doctrine. FCs come from who flew a Monitor; regulars in command ships are listed apart.
- **How good it is** (44 groups, each split in time, the last quarter of its fleets held back, 626 fleets; the raw data is not in this repository): measured again below, with full pages as they stood at the time (the first figures, 51% against 6% and 4%, gave the older data fewer pages). Seen again by level: 33%, 48%, 78% (Ruby), 31%, 52%, 63% (Obsidian). Later Monitor fights (120) with one of the first three named in it: 68%. Flown again by level: 29%, 55%, 80%. 22 of the 44 groups have no Monitor on record, and 16% of the regulars in command ships turned out to fly one. These figures stand in `TEST` and are shown on the cards; measure again when a constant changes.
- **Tiers** (owner, 2026-12-23: "독트린 이런건아마 유료가 되어야겠지?", "3단계로 나눠서 하나는 진짜 최상위 유저들을 위한 모델", "기본등급은 실버 중간등급은 루비 최상위는 흑요석"; numbered models and Platinum came before and are gone): `TIERS` in `app/opintel.js`. Silver is all that 5.1.0 showed, for everybody. Ruby adds a group's doctrines and likely FCs. Obsidian adds the fits and the regulars and reads up to four more pages (`DEEP` in `app/opgroup.js`, about 6 s longer). Ruby and Obsidian go by the `tier` that `WCSSO.member()` gives. A Silver report of a group carries only how many of each were found (`r.found`, never a name or a ship, also not in `opiLast`), a Ruby report no regular; `moreHtml` tells what is above, and where nothing was found it says so and asks for nothing. `tierTable` is the comparison (owner: "모델을 각각 비교하는 표 한장으로"). The pilot report is the same for all.
- **What the longer record is worth**, on the same 626 later fleets of 44 groups, each path read as it stood before them: one page of each path 56% of the fleets matched one of six doctrines, with the deeper pages 59%, the newest page alone 18%, another group's doctrines 6 to 7%. 49 against 78 fleet fights read on average. FCs did not improve. These figures are in `WCGroup.TEST` and `WORTH`, and the table shows them: sell Obsidian by the fits, the regulars and the longer record, not as much more accurate.
- **Limits** (owner: "유저 검색은 일3회 정책을 유지하고 콥 얼라는 1회만 하자", then "나 30툰이라 툰 마다 1회면 사실 무제한이야"): `LIMIT` = 3 pilots and 1 corporation or alliance a day, 3 local threat checks, counted for the device whichever character is logged in. `opiUsed` and `oplUsed` keep their form (a list per character id); all lists of today are read as one. Another browser, a private window or cleared site data starts anew: only a server could tell.
- **ISK gifts** (owner: "Enso Mighty 가 후원금을 받게되겠지", "후원이스크를받으면 어떻게 인식해서 엑세스를 등록해줄것인지"): `PLAN` in `app/sso.js` has the receiver and the amounts a month; Ruby is for one character (100M ISK), Obsidian for a whole corporation (3B; owner: "옵시디언은 코퍼레이션 단위", "5B 너무 비싼듯.. 3B 정도로 하자"), so an amount never means two things. An alliance is only added by hand. The admin tab reads the receiver's wallet journal (`WCAssets.gifts`, 30 days, refreshed hourly by ESI; the character must be logged in on that device with the wallet right), names the giver, their corporation and alliance, and a button for the pilot and one for their corporation says which tier the amount pays for and how many whole months (`giftFor`). For Obsidian the giver writes the corporation's name into the reason. The entry keeps the journal ids in `pay`, so no device offers them twice; amounts and notes are not saved. ISK only: CCP's Developer License Agreement (4.2, 4.4) allows access for ISK paid to the developer, and money only as a gift that opens nothing.
- **What it is not**: a lock. The code is public and runs in the browser; whoever changes it sees Obsidian. A real lock needs a server.
- **Known limits**: small roams without command ships or a kill over 1 billion ISK are caught less; an FC who leads from any other ship is not found; the fit of a doctrine needs losses of that hull by the group (`near` in `app/opfit.js` keeps other people's losses out).
- Tests: `tests/opgroup.test.js`, `tests/oplimit.test.js` (tiers, limits) and `tests/admin-free.test.js` (the list, gifts), made-up pilots.
- **Changes after the owner saw the pictures** (2026-12-23, still not released):
  - *Category colours* (owner: "카테고리 나눈거 색상을 좀 입혀서 상위카테고리 라는걸 좀 눈에 띄게"): maps and travel `--data`, intel and fights `--bad`, market `--amber`, wormholes and reference `--thera`; the same four on `.fgroup` in `about.html` and on `.uh-g` in `app/map.css`. A new group needs its `--g`.
  - *FC* (owner: "커맨드쉽을 탄다는건 보통 커맨드버스트를 쓰거나, 독트린DPS로도 많이 쓰다보니 FC라고 단정짓기는 어려워"): only the Monitor names an FC. Command ships are the role `command` in the regulars' card; the main hull of a doctrine, and any hull of a quarter of it that is no logistics ship, counts as DPS. `g.cmd`, `opg.cmd*` and `opg.line` are gone. The pilot page says only that somebody often flies command ships.
  - *Words* (owner: "DPS 그리고, 통일성있게 LOGI", "너무 AI스럽게 말을 나열해둔 느낌"): Korean labels are short nouns (유력 FC, 플릿 주축 파일럿, 피팅 (로스메일 기준), 주요 교전 성계, 신뢰도 낮음/보통/높음), explanations stay behind the "?". Keep new texts in this style.
  - *Automatic registration* (owner: "자산은 5분마다 불러와서 자동으로 루비면 루비, 옵시디언이면 옵시디언 권한부여", "콥 이름을 꼭 정확하지 않더라도 이렇게 잘 추정"): `tools/gift-bot.js`, run once an hour (first every 5 minutes; owner: "1시간마다 확인하면 되겠네", since EVE refreshes only hourly) by `.github/workflows/gifts.yml` of the notice repository (on its work branch; it only runs from main there). EVE refreshes the journal once an hour, so one to two hours is what users are told (`opi.how.whenV`). Rules in `app/admin.js` (`judge`, `named`, `other`, `pieces`), shared with the owner window, which shows the guess as a button: no reason, less than 3B or the word Ruby is Ruby for the sender; otherwise the sender's own corporation compared loosely (ticker, name, 4 for "for", spelling, initials, Hangul by its consonants), then any other by its whole name or ticker through ESI and zKillboard. Anything unclear is held (`gifts.json`, journal numbers only).
  - Set-up by the owner, once: owner window → 후원자 등급 → 지갑 연결 (login with the wallet scope alone, `WCSSO.key`; handed over in memory, never stored) → secret `EVE_WALLET` in the notice repository; optional `EVE_SKIP` with the owner's own characters outside United Cats, since the list is public. ISK from characters in United Cats is never registered by itself. A refused login fails one run a day, so GitHub mails the owner.
  - Order: release CatsEye first (the workflow checks out its main), then notice main, then the secret. Without the secret nothing is registered while the tier table already says that it happens by itself.
  - Never tried: the real wallet login and a real gift.
  - *Alliances* (owner: "얼라 단위는 United Cats 처럼 관리자랑 직접 문의를 통해서만 상담"): `judge` answers `ally` when the reason speaks of an alliance, names the sender's own, or is the name or ticker of one and no corporation is mentioned; such a gift waits in the owner window. The how-to has a line for alliances (`opi.how.ally`), the link is "관리자 문의". No price is named for them.
  - *Combat log analysis* (owner: "전투 로그 분석 으로 정리해줘", "3D재생은 솔직히 난 아직 좋은기능이라고 생각안해 .. 완성도가 너무 떨어져"): the tool has its old name back in all languages (My combat logs was never released). The 3D replay is no longer advertised: gone from the About page, the READMEs and the pictures (`combat-{ko,en}.webp` instead of `replay-*`), one step in the guide that calls it experimental. The button in the fight report stays. Do not promote it again before the owner says it is good.
  - *Found on the way*: two functions `eveClock` in `app/map.js`, the later one won, so a fight's EVE time was the present time (since 33d9764, also in 5.1.0). The first is `eveAt` now; `tests/double-names.test.js` looks for such pairs. The legend squares of scram and point had lost their colour to `.pv-key i[class^="pv"]`.
  - *Reported ways round the tiers* (2026-12-23, from a player who read the work branch, which is public): (1) replacing `WCSSO.member` in the console, (2) an own list by `wcmap:bannerSrc`, (3) another character's id in the stored login, (4) clearing the site data for a new daily count. All four were reproduced; none opens private data, because ESI asks for EVE's own token, and the owner window can write nothing without the GitHub token. Closed: (2) the address of the list can no longer be changed (removed from `app/sso.js` and `app/map.js`), (3) `member()` answers only after EVE itself has named the character on this page (`proven`, set in `take()`), (1) `WCSSO` and `WCSSO.member` cannot be reassigned, a hurdle only. Open: whoever changes the page's files or runs an own copy still gets everything, and (4). Only a server can close those: it would check EVE's signed token and the list, and work out what Ruby and Obsidian pay for, with that code out of this public repository.
  - *Rooms, saved settings, desktop app* (owner: "너가 스스로 방어체계를 만들라고"; still not released): what arrives from a room, a link, a backup or another site is checked where it comes in (`app/draw.js`, `app/chain.js`, `app/map.js`, `app/ledger.js`, `app/sso.js`); what a member removes from a shared chain can be undone, and the chain from before sharing is kept; the desktop shell reads only its own folder and takes only packs whose file list it knows, so its api number is up and 5.2.0 needs a full download. In the workflows only the small job `coalitions` may write to the repository. Several browsers in one room can be tried in one process with `tests/room-sim.js`. New ways in need the same checks and a case in `tests/security.test.js`.
  - *Last room* (a player: "the next day I had to re-create the room"): no relay keeps a room, but its code stays good. `lastRoom` stays on the device (never in a backup) and fills the code field; an invitation in the address shows the map tab, where the window is, whichever tab was open last. A link alone still joins nothing.
  - *Roles* (owner: "역할 카드에 태클 FC 이런거처럼 캐피탈 팍스 타이탄 하울러(운송)"): titan, FAX and hauler beside capital, by the class of the hull (`BY_HULL` in `app/opcombat.js`, `ROLE` in `app/opintel.js`, `SEAT` in `app/opgroup.js`). Korean says 운송, English Hauler. A hauler lost with a cyno fitted counts as cyno.
  - *Speed* against the code before these changes (slow phone profile, three runs each): map page loads in 12.06 s both times, 5 KB more; analysis of 1,341 killmails 21 ms both; 1,000 room messages 87 instead of 81 ms, within the scatter of the runs.
  - *Release*: the owner approved 5.2.0 on 2026-12-23 ("응 5.2.0 배포 진행해줘"): CatsEye main, then /d/, then the registration program of the notice repository. Outside the weekly rhythm because of the security fixes; the notes say so.
  - *Released* 2026-12-23 03:39 UTC as `e0bb3f8`: website, /d/ (`1cd3549`), Windows, Linux and macOS files, Discord announcement and the registration program (`8579505` in the notice repository) are out; checksums and signatures of the published files checked, live pages checked in seven languages. The registration program answers "Not set up" until the owner presses 지갑 연결 and stores the secret `EVE_WALLET`. Open: that secret, a first real gift, and the repository settings proposed to the owner (no deletion or forced push of `main`, private vulnerability reports, security updates).

### 2026-12-23 — Claude — 5.2.1 preparation: United Cats on the list, portrait frames, membership label (branch claude/happy-edison-z3l7qq in CatsEye and notice, NOT released)

- **Release: the hold ("나중에 배포") was lifted by the owner on 2026-12-23** ("우선 5.2.1 다른세션에서 배포 안했어 여기서 정리해서 5.2.1로 한번에 배포해줘"), from the session on `claude/amazing-carson-lyuoks`; see the next entry. The order: (1) the United Cats row (Obsidian, 2026-12-23 to 2036-12-22) onto notice `main`, keeping what the hourly gift program wrote there; (2) CatsEye `main`. The other way round its members drop to Silver.
- Waiting for the owner's answer: which new functions go by tier (suggested: a watch list for hostile groups).
- Owner: "그냥 유나이티드 캣츠를 뭐 얘만 영구무제한 이런식으로 두지말고, 옵시디언을 120개월 부여해주는 쪽으로"; "루비나 옵시디언은 캐릭터 초상화에 테두리에 효과"; "이브캐릭터 안에도 언제까지인지"; "Membership(멤버쉽) 을 어딘가 표기"; "멤버쉽의 기능은 계속 추가된다고 등급 비교표 하단에"; "Ruby부터 제공 -> Ruby 등급부터 제공".
  - *United Cats*: `HOME_ALLIANCE` and `home` are gone from `app/sso.js`; the alliance is a row of `unlimited` in the notice repository's `banners.json` (Obsidian, 2026-12-23 to 2036-12-22). **Order: that row must be on notice main before this version goes out**, or its members drop to Silver. It waits on the work branch of notice. Versions up to 5.2.0 keep their built-in exception and are not disturbed by the row.
  - *Tiers of all characters*: `WCSSO.tiers()` answers for every stored character with one affiliation request; each still needs EVE's own word (a renewed login) before it shows a tier. Asked when the character window opens; the header asks for the current character three seconds after the start.
  - *Frame*: `.tier-ring` in `app/map.css`; only the gradient behind the picture turns (transform). Once in the bar, always in the open window, never with reduced motion. `#ssoFace` is written only when it changes.
  - *Order of the characters*: a renewed login moved its character to the end of the list (`take()`); it keeps its place now.
  - *Membership*: `.mbr` buttons beside the count of the pilot & corp analysis and of the local threat check, and in the character window; all open the table (`WCUtil.tiers`, `WCOpIntel.tiers`). The table says that member features keep being added.
  - *Owner window*: quick periods 1, 3, 12 and 120 months. The wallet steps name the green "New repository secret" button, and the link opens the form itself until the first run has left its state.
  - *Registration program*: a gift is left to the owner when the alliance of the character **or of the corporation** it is for has Obsidian on the list that day (it was a fixed alliance and characters only).
  - *Wallet connected* by the owner on 2026-12-23: run 03:59 UTC answered "Checked. New: 0"; `since` in `gifts.json` is 2026-12-23T03:59:38Z, transfers from before are never registered by itself. A first real gift is still open. The rulesets "Keep main" and private vulnerability reporting are on in all three repositories.
  - *Stones* (owner: "맨우측에 실버로 된 보석 하나를 이쁘게 박아준다던지"): `gem()` in `app/opintel.js` cuts one per tier out of plain polygons (no gradient ids, so it stands in saved pictures and pages); at the right end of a result (small and without a name since 5.2.2), over the columns of the table and beside the title of the local threat check.
  - *Tier of a result* (owner: "유나이티드캣츠는 왜 실버로 뜨냐"): `r.model` says what a report contains, always Silver for a pilot; the page showed it as the reader's tier. `r.tier` is the reader's now, and is what the stone shows (the line and the foot of a picture name no tier since 5.2.2).
  - *Weapons from kills in the expected fits* (owner: "그 해당 포티자로 발생된 킬을 찾아서 어떤 전자전, 무기를 썼는지", "다른무기들도 마찬가지로"): `seen()` in `app/opfit.js` reads what the pilot used on each kill of the last year; `find()` chooses the fit by it and `dress()` puts it on, `x.seen` and a bright frame tell which. Measured with public archives of 70 days (data.everef.net) on December 2026: weapons right 60% -> 81% for a hull never lost (1,070 losses), 76% -> 81% on an own fit older than two weeks. For the typical fit of a corporation or alliance it did not help (57.2% -> 57.4%, 53.5% -> 52.0% of modules), so there the weapons are only listed. `SURE_SEEN` is from November and was checked on December.
  - *Structures*: a structure on a lossmail has no pilot, so `lossesOf()` used to drop them all; now each counts by itself, no share is claimed (not tested), loaded ammunition is told from modules by `LOADED` in `app/opcombat.js`, service modules and launch tubes are read.
  - *FC in "Known about them"* (owner: "FC인데 왜 알려진 정보에 FC라고 표기가 안될까?"): the card only knew a list kept by hand. `monitorLog()` asks zKillboard for the pilot's killmails with a Monitor (one small request per pilot report); one loss or three kills make the FC mark, any record is told with sorties, kills and losses.
  - *Dependabot* reports weaknesses in packages that only build the installers (plist, semver, minimatch under electron-builder); `npm audit --omit=dev` finds none in what is shipped. Left as it is: the fix offered is an older electron-builder.
  - *Speed*, slow phone profile, against 5.2.0: load 12.08 and 12.06 s, 2 KB more.

### 2026-12-23 — Claude — 5.2.1, second part and release: known pilots, better alt estimate, kinds of tank, EVE time (branch claude/amazing-carson-lyuoks)

One release with everything above, on the owner's word.
- **Known pilots** (owner: "현재 5.2 버전이상으로 라이브로 분석기 기능이 제공되고 있으니, 반영해도 좋을것같은데"): `data/known.js` holds character ids, no character names: 422 whose killmails show them in a Monitor on three or more days, 32 who say themselves which Twitch or YouTube channel is theirs (with the address of that channel, or of their own forum post about it), and the results of alliances in the Alliance Tournament. It is written by `notable/tools/publish.js` of the private research repository; do not edit it by hand and do not add names. `app/opknown.js` turns it into the marks on the "Known about them" card and in the local list, before any analysis is started. Whoever wants to be left out writes on the official Discord; the id then goes into the skip list of the research repository.
- **Alt estimate** (`app/opmbx.js`; owner: "내가 준 정보는 참고를 해서 일반화에 적용시켜야한다 이해했지?"): a player with many clients was found only in part, because the main and the set of alts had no owner's sign between them. Two general signs are new, and no name or id is written into the code:
  - *Same hulls as the set* (`boxed`, reason `box`): an outsider who changes to the very hull of a multibox set day after day. It needs the outsider's own page, three days, two hulls, the same hull on 85% of the days, the set out on 70% of the outsider's days, and enough surprise (`info`: a hull that everybody in the fleet flies tells nothing). With three hulls and `info` of 5 it is enough for "likely" by itself.
  - *Joint joins on two dates* (`joinTimes`, reason `joins`): the same player corporation joined within two minutes on dates at least 20 days apart counts as two signs. One such date stays one sign, and so do several when they are under 15% of the joins of the one with fewer (`OWNER.part`): pilots who change corporations dozens of times meet by chance or with friends (70 such pairs, none with names alike, against 21% above the line).
  - *How good it is*, on 60 days of all public killmails with the owner's own alliance left out: of 1,500 outsiders beside 477 multibox sets about 450 pass. They share names and joining minutes with the set about as often as characters that surely belong to one owner (95% and 107% of their rate). In 60 ordinary pilots beside such sets, replayed with the old and the new code, 113 more characters are named as likely, about 70% of them with a further sign, and nothing that was found before is lost. In 45 pilots drawn at random 21 more, 9 with a further sign, nothing lost. Sets known from their players: no stranger tied in.
  - *Limits*: a character that never appears on a killmail with the others cannot be found. These are estimates from public killmails and the page says so.
- **Kinds of tank** (owner: "실드탱킹/아머탱킹 도 버퍼가 있고 리페어 핏이 있어", "헐탱킹으로도 많이 써"): `tankOf()` in `app/opcombat.js` names shield or armor buffer, active shield or armor, both, or a hull tank (bulkheads with a damage control and no other tank). On 29,714 losses that were not used to choose the rule it is right in 99.1%, judged by which layer the modules really add to.
- **EVE time** (owner: "그냥 무조건 이브타임으로 뜨게 해줘"): every hour in an analysis result is EVE time in every language, also in results kept from before. `eveTime()` in `app/opintel.js`; the group report, the local threat check and the d-scan fight view follow. Other parts of the app still use the clock of the language.
- **Guide** (owner: "가이드에도 그 카테고리 색상 넣어주면 좋을듯 가볍게 터치하는 느낌정도로라도"): the contents of `guide.html` carry the four category colours of the utilities page (`--c-intel`, `--c-move`, `--c-trade`, `--c-know`, equal to those in `app/map.css`; `tests/guide-box.test.js` compares them).
- **Idea of the owner, not built**: let the estimate learn from what people look up. Login tokens must not be collected for it: killmails and corporation histories are public without one, and a token would only open that person's own data. Proposed instead: a button "right / wrong" under the alts, sent without a name and only when pressed. It needs a small place to store answers, which the project does not have.
- Tests use made-up pilots only.
- **Released 2026-12-23 05:11 UTC as `0d0b0d1`** (tag v5.2.1): the United Cats row on notice main first (`41ea7c5`), then CatsEye main. Website, Windows, Linux and macOS files and the Discord announcement are out; the 14 files match SHA256SUMS; the live site was opened in Chromium (guide in seven languages, an analysis with a made-up login). Not checked: a real EVE login, the installed desktop app, Safari, a real phone.
- **Not in 5.2.1**: `3d30f45` on `claude/serene-keller-qdingf` ("Say ISK donation wherever the Ruby and Obsidian tiers are explained"), pushed by another session while this release was prepared. It starts from 5.2.0, so it needs the present main merged in before it can go out.

### 2026-12-23 — Claude — 5.2.2: an analysis by link, small stones (released 2026-12-23 07:35 UTC as `98701b2`)

- **Released** by the owner's word ("5.2.2 배포"): site, tests, desktop release and Discord notice went through; the site showed 5.2.2. `3d30f45` on `claude/serene-keller-qdingf` (the ISK donation wording) was not in it.
- *Sharing a result by link* (owner: "사람들이 대부분 디코로 분석결과를 빠르게 공유하고싶을건데", then "5.2.1에 넣기"; 5.2.1 went out from another session before it was finished): "Copy Discord link" under a result copies a short text and `/d/#op=<token>`, which also opens in the full app. The link holds the first page only; "Open the full analysis" runs the analysis in the reader's browser with the reader's own tier and daily count, after a login if there is none (the summary is back afterwards). `app/opshare.js` writes and reads the token: a list in a fixed order without key names (ids, minutes before the report, shares as 1/10,000, amounts with four digits), packed by `pack()` of `app/util.js`; about 500 characters for a pilot, 200 for an alliance. Its word lists only grow at their end. **A link of a corporation or alliance carries only how many doctrines and FCs were found**, or a member's link would show everybody what Ruby pays for. Whoever makes a link can write any number into it, so `unpack()` takes nothing as it comes, and the page says that it is a summary from when it was shared. A message with very many alts drops the last ones to stay under Discord's 2,000 characters. When `/d/` cannot load the app's files, its `boot.js` opens the full app without the summary. Not tried: a real Discord client, Safari.
- *Look of results* (owner: "영어로 이름을 적지는 말고 그냥 저 보석만 아주 작게", "이거 색상도 뒤에가 너무 퍼렇다", "루비등급이면 우리 등급 비교표에 있는 그 루비 색상으로"): the stone stands alone, 16 pixels, in the corner of the header; no tier is written on a result, its picture, its page or in the copied message (the line `opi.model` is gone). The saved web page uses the app's own dark values instead of a blue palette of its own. A tier named in a text takes the colour of its column in the table (`.tier-name`).
- Tests: `tests/opshare.test.js` (the same first page, no doctrine or FC in a group's link, about a thousand damaged links, the word lists), made-up pilots. Tried in Chromium on `/d/` and in the full app, 1280, 720 and 390 pixels wide, dark and light.

### 2026-12-23 — Claude — The hourly wallet check did not run by itself (notice: on main since `8c3d9ba`; CatsEye: branch claude/amazing-carson-lyuoks, NOT on main)

Owner, 16:18 Korean time, with a picture of the owner window: "이거 왜 마지막 확인이 1시에 멈춰있냐".
- **Cause**: GitHub never started the schedule of `gifts.yml`. All three runs until then were started by hand (03:40, 03:59 and, for this question, 07:22 UTC, "New: 0"). The program and the wallet login are fine, and no gift is lost: the next run reads everything since `since`. The same happens to `pages.yml` here: 3 to 5 scheduled runs a day when it was 3-hourly, one in the first 9 hours since it is hourly. A shorter interval is therefore no cure.
- **In notice, on main by the owner's word ("타이머 올리기")**: `gifts.yml` starts the new `timer.yml` at its end; that one waits an hour and starts `gifts.yml` again. The wait is the wait timer of the environment `hourly`, so no machine runs meanwhile. The owner has to set it once (Settings, Environments, hourly, wait timer 60). Without it the timer notices and starts nothing, so it cannot run in circles. The schedule stays, to get a stopped chain going again. Tried on main at 07:30 UTC: the check ran, started the timer, and that one stopped with its warning, because the wait timer was not set yet. The owner then set 60 minutes; the chain began at 07:32 UTC and the timer waits as meant. Confirmed: the timer ended after 60 minutes and started the next check by itself at 08:32:57 UTC (success), which started the next timer at 08:33:25. The time of the check moves on by about a minute each round. Same idea for `pages.yml`, if the owner wants the market overview hourly.
- **Prepared here**: the owner window says "확인 지연" (Late) in amber instead of a green "작동 중" when the last check is over three hours old (`autoState` in `app/admin.js`, `tests/admin-free.test.js`). No patch note: only the owner sees it.

### 2026-12-23 — Claude — The supporter tiers are called ISK donation (branch claude/serene-keller-qdingf, for the next weekly release)
- A player asked whether a third-party tool may open features for donations. CCP's Developer License Agreement (https://developers.eveonline.com/license-agreement, read on this day): 4.4(a) allows access to depend on ISK paid to the developer or a corporation the developer is in; 4.4(b) allows donations of real money only when nothing depends on them; 4.4 leaves the last word to CCP. It names no partner status as a condition. So Ruby and Obsidian stay ISK only, also for alliances arranged by hand, and real money must never open a tier.
- Owner: "ISK 후원이나 ISK donation 정도로 하면 되지 않을까" ("이용권" was too odd). The texts for players now say ISK every time: `opi.moreTag`, `opi.moreHow`, the tier paragraph in the seven guides, the analysis page in `tools/feature_pages.js` and the seven READMEs. The owner window, the 5.2.0 patch entry and the published release keep their words.
- Merged into claude/happy-edison-z3l7qq for the version after 5.2.2. Since 5.2.1 the tiers together are called *membership* (owner: "Membership(멤버쉽) 을 어딘가 표기해주는게 좋을듯"), so the tag stays "멤버십 전용"; how to get one says ISK donation.
- No version change: ship with the next weekly release and add a line to its patch entry. Tests: 1042 run in four parts, 1040 pass, 0 fail, 2 environment skips. The card was drawn at 340 px in seven languages; nothing overflows.

### 2026-12-23 — Claude — 5.3.0: groups from 90 days of all killmails, more of a pilot's record, more alts, what Ruby and Obsidian add, kill and loss bars (branch claude/happy-edison-z3l7qq)

- **Released 2026-12-23 from `d71de96` (tag v5.3.0).** The first run of the group steps on GitHub worked: 73 seconds, files for 368 alliances and 1,159 corporations on the site. The site names 5.3.0 only after the desktop release exists (`tools/release-notice.js`), so for some minutes the new code runs under the old number.
- **The owner gave the word** (2026-12-23: "차이까지넣고 뭔지궁금하게 가려놓으면 좋겠군", the answer to whether 5.3.0 goes out now or with the tier differences). Version, notes in seven languages, READMEs and guides are ready on this branch. It contains `main` at 5.2.2 and the two branches that waited: `claude/amazing-carson-lyuoks` (owner window: late wallet check) and `claude/serene-keller-qdingf` (ISK donation wording). Nothing in the other repositories has to change.
- *Groups* (owner: "콥이나 얼라는 킬메일 200개 가지고 판단하기가 좀 힘들어", "한 1천건씩은 분석해야", "규모에 따라 재야할거같아"): `tools/build_groups.js` reads the killmail days that `tools/killers.py fetch km 90` keeps for the site and writes `grp/<a|c><id>.json` for every alliance and corporation with 1,000 killmails or more (about 1,300 files, 20 MB, typically 2.4 KB packed, under a minute). `pages.yml` makes them once a day (kept in the cache by day and by the code that makes them; if it fails the site goes out with the last ones). The page reads that file and the newest 200 killmails; without a file up to five pages of 200. No tier gets less than before; Ruby shows up to 6 doctrines, Obsidian 12.
  - The archive has no zKillboard labels, so the build derives the kind of space from the system; on 31,107 killmails it agrees with zKillboard but for about 70.
  - Test (`TEST` in `app/opgroup.js`), the last 14 days hidden, 126 groups, 5,433 later fleets: 6 doctrines match 39% of the later fleets, 12 match 45%, the newest 200 killmails alone 8%, another group's doctrines 6% and 10% (written as 2 to 3% in 5.3.0: that control drew groups with hardly any doctrine). The old figures (56% and 59%) were from 626 fleets of 44 groups and an easier test; do not compare them.
  - `grp/` and `km/` are never committed.
- *Pilots* (owner: "가능하면 200건보다는 더 많이"): the older pages already read for the companions (up to 600 killmails or 100 days; 800 for pilots of big battles) now count in the hours, ships, companions, systems and fits (`widen()` in `app/opintel.js`). On 520 active pilots against the two weeks after: named companions seen again 66.2% with 200, 68.5% with 600, 67.9% with 1,000; so 600 is where it stops. Danger and next ship still go by the newest page, as they were tuned.
- *Alts* (owner named several sets that were missed, and asked for the start of the day and the same fit as signs): `kin` (names that begin alike or share a word), `sync` (first and last killmail of the day within five minutes, same ship), `twin` (same ship, same fit, lost side by side), `via` (an alt of an alt). The measurements stand beside each in `app/opmbx.js`. 36 pilots drawn at random, old against new: 124 alts and 131, the 7 new ones all "possible", none lost, 6 raised to likely, each with a joint corporation join. No name or id is in the code.
- *Alts on no killmail* (owner named a corporation whose twelve members are one player; one member had only losses and was missed): `nearOf()`, `neighbours()` and `onePlayer()` in `app/opintel.js`, `nearIds()` and `nearSign()` in `app/opmbx.js`. ESI's `/characters/affiliation` answers for 241 neighbouring ids in one request; corporation mates among them who joined a player corporation in the same two minutes are likely alts, on the same day possible ones; then the same for up to four likely alts whose ids lie elsewhere. Measured: 193 mates within 120 ids of 286 pilots drawn at random, 138 of them joined within two minutes; among 697,000 ids 6,000 away 72 mates and none. Of 36 random pilots 4 have such mates, and all of those were already likely alts by the killmails alone. A corporation report says "n of m members look like one player" from half of the members on (0 of 186 small corporations drawn at random). ESI turns a list down when one id in it belongs to nobody (the ends of the id ranges): then the two halves are asked once.
- **Standing instruction of the owner** (2026-12-23, "내가 말한건 예시들일뿐인거 알지? 이규칙들을 계속해서 수집하고 일반화 하라는거 잊지마"; before: "내가 준 정보는 참고를 해서 일반화에 적용시켜야한다"): alts the owner names are examples, never the target. For each one missed, find the general sign behind it, measure it on all public killmails against an owner's sign the rule does not look at (joined a player corporation in the same two minutes, born within the hour), take it only when it beats chance clearly, check pilots drawn at random for false alarms, and never write a name or id into the code. Keep looking for new signs without being asked.
- *Main*: also a character a month older with five times the kills; 40 players who say it themselves: 31 named, 30 right.
- *Speed*: `build()` in `app/opmbx.js` took up to seven seconds on pilots of large alliances (already in 5.2.2); two to four times faster now, output compared number for number on 31 pilots.
- **Rule for the tiers** (owner: "기존버전에 있던기능을 빼는건 아니고 루비랑 옵시디언은 추가혜택이 있어야하는거야"): nothing that was free goes behind a tier. Ruby and Obsidian only add. `tests/opdeep.test.js` checks that Silver keeps every card, `tests/perks.test.js` the same for the map.
- *Pilot report by tier* (`DEEP`, `pilotFights()`, `foesOf()`, `helpOf()`, `deeper()` in `app/opintel.js`): Ruby adds the groups fought most, Obsidian reinforcements (who joins a fight begun by five or fewer that at least doubles, how soon, in what) and the same for each likely alt. No request more than Silver makes. A lower tier's report holds only counts (`r.cover`), also in what the browser keeps, and shows covered cards (`cover()`); the shapes stand for text that is not in the page. Pictures, the saved page and shared links leave them out. A group's locked card shows covered boxes with the true counts too (`groupCovers()`).
  - Test with the finished code (`DEEP_TEST`), 518 pilots against their next two weeks: one of the five groups in 45% of 15,503 fights (another pilot's five: 19%); one of the five who join came again in 48% of 738 reinforced fights (another pilot's: under 1%), in the same ship only 25% of the time, so ships are shown as a record, not a forecast. "What beats them" and "ships of arrivals" were no better than everybody's average and are not built.
- *Members on the map* (owner: "분석외에도 추가혜택 넣는거 잊지말고"): `PERKS` in `app/intel-alerts.js`. Near alerts 3 jumps free, up to 10 in Ruby, 20 in Obsidian; tracked names 50, 100, 200; tracking alerts kept to a range (Ruby); a whole list at once and copying it for corp mates (Obsidian). A saved range counts only up to the tier of now; names already tracked stay when a membership ends. Like every tier it is checked in the browser only.
- *Kill and loss bars* (owner: "젯킬보면 좌우 그래프로 막 이쁘게"): `duel()` in `app/opintel.js`, green from the left, red from the right: ships and ISK in the header, the record rows, the last week, the groups fought most.
- Not checked: the installed desktop app, Safari, a real phone; and the new alt signs (`kin`, `sync`, `twin`, `via`, neighbouring ids) against the labelled sets that 5.2.1 was measured on. They were measured on pilots drawn at random and on the cases the owner named.

### 2026-12-23 — Claude — 5.3.1: the doctrine rate in the tier table

- Owner: "독트린 적중률이 형편없는데.. 구독하고싶은 마음이 안들듯 매일 개선작업 한다고 써둬야하나 ㅠ 우선 이거까지해서 배포해". The row with the bare 39% and 45% is gone from the table; the rate stands under it with what was compared, the control and why fleets do not match. The line above says that group data is renewed daily and that the accuracy is being worked on, not that it is improved every day: nobody does that daily.
- The control in 5.3.0 was wrong (2 and 3%): it drew groups with hardly any doctrine. Against groups with as many doctrines it is 6% and 10%.
- Tried on the same 129 groups and 5,459 fleets, no gain worth a change: ranking by the last 5, 7 or 14 days instead of 30 (12 named: 45 to 46%), choosing the set that covers most recent fleets (45 to 48%), 20 named (49 to 55%). A fleet matches some single earlier fleet in 65%, so that is about the ceiling. Large fleets (40 and more) match in 47% and 61%, but only 26 groups had three of them (40% and 56% there): not solid enough to print. The main ship alone is easier to foresee: the 6 and 12 main ships of the last weeks cover 47% and 60% of the later fleets, another group's 10% and 17%. That is the next thing to try.
- Pushed to main first without a version (`d30c278`): the site and desktop builds refuse app changes under a released tag, and the hourly builds would have failed with it. `tools/check-release.js` only sees this when the newest tag is there: `git fetch origin tag vX.Y.Z` before running it.

### 2026-12-23 — Claude — Who lives in a wormhole, and likely fits by tier (5.3.2, released on the owner's "5.3.2 배포")

- 5.3.1 is out: web, tests and desktop succeeded, 14 files, Discord notice sent, the site shows 5.3.1.
- Owner: "주요 웜홀? 이거 주민 추정 이게 직관성 너무떨어져 그래서 집주인이 누구라는건지 모르겠어". The card listed the three groups the private research had seen most, from a fixed file of 436 wormholes. Now each wormhole has one line: home of, probably home of, unknown, or nobody (Thera and the drifter wormholes, where nothing can be anchored), and under it what that rests on. The report also says where the pilot's own group lives, on the card and on the first page.
- The rule (`tools/build_groups.js holesOf`, numbers in `WCOpIntel.HOLD`): in the 90 days of killmails a group was there on 5 days or more, at least twice as often as in any other wormhole, and within the last 30 days. Alliances and single corporations are both looked at: with alliances alone 173 wormholes had an answer, with corporations 441. 15 days and more is "home", unless the group lost its own Upwell structure there; everything else is "probable". The build writes it to `grp/holes.json` (436 wormholes with an answer, 97 KB, 24 KB packed, 0.2 s more). Only reports with a fight in a wormhole ask for it. Without the file the old list stands there without a verdict.
- Tested by reading 90 days and looking at the next 30: the group was in the same wormhole again in 94% (159 of 169, home), 65% (179 of 276, probable) and 26% (366 of 1,396, the group seen most where nobody is named). Before, the first of the list was there again in 26%.
- What it cannot say: who owns the structures. Of the structures lost in those wormholes only about a quarter belonged to the group named, and 182 of 268 owners had never been on a killmail there before: quiet residents are not found. The help text says so.
- Owner: "예상 함선 피팅을 실버2개 루비3개 옵시디언 4개 이런싣으로 차등두면 좋을듯?". Three were free, and nothing free is taken away (his own rule), so it is 3, 4 and 5 (`FLY`). The ones a tier does not see stand covered beside the others: how likely each is, not which ship. Ships under 3% are left out in every tier, so some pilots have fewer.
- Not checked: the desktop app reading the file, and the file made on GitHub.

### 2026-12-23 — Claude — 5.3.3: doctrines 2 / 4 / 6, hull tank, donation wording, VIP (released on the owner's "응 배포해")

- 5.3.2 is out: web, tests and desktop succeeded, 14 files, Discord notice sent. On the live site the wormhole card names residents from `grp/holes.json` (made on GitHub: 2,055 wormholes, 478 with a resident) and the fits are 3 / 4 / 5.
- Owner: "콥도 주요독트린 6개보여주는거, 2/4/6/ 으로 해줘". `DOCS` in `app/opgroup.js` is `[2, 4, 6]`. Silver now draws two doctrines; Ruby has two fewer than in 5.3.2 and Obsidian six fewer. That is the owner's explicit order and the one exception to the rule that tiers only add; Silver lost nothing (`rich()` in `app/opintel.js` keeps its fleet card and companions). In Silver the commanders and regulars stay out of the data, only their number is known (`r.found`).
  - Same test as before (126 groups, 5,433 later fleets): 2 named match 22%, 4 match 33%, 6 match 39%; another group's doctrines 2%, 4% and 7%.
- Owner: "벌크헤드 끼면 헐탱일 가능성이 높은데 여전히 장갑탱킹이라고하네". The fit in the picture is a hull tank with the rule of 5.2.1; the picture has words that left the app with 5.2.0, so it came from a page or app opened before that. Two things follow:
  - An open web page now learns of a new version: `pageOld()` in `app/map.js`, from the `data/release.json` that `app/promo.js` reads every 15 minutes anyway. The version beside the logo turns amber and a click reloads. Pages opened before 5.3.3 cannot know this.
  - `tankOf()` in `app/opcombat.js`: as many points for the hull as for another layer is a hull tank now, not "mixed". On 3,156 losses with bulkheads of five days, 50 were such ties and the bulkheads raised the hull most in 43 of them. What is left are mostly one transverse bulkhead rig beside an armor repairer, which are active armor tanks.
- Owner: "가격 이라는 표현 좀 잘못된거같아.. 이게어쨋든 후원 개념이니까": the tier table and the guidance say donation in seven languages. The line on the registration now says that name, tier and dates are kept in a public file on GitHub; "public list" made him look for it on the site.
- Owner: "루비 옵시디언 외에 내가 지정할 수 있게 VIP 로 해서 황금색으로 ... 그냥 무제한기능을 탑재하면될듯?". `tier: 'VIP'` in the "unlimited" list, picked in the owner window, for a character, corporation or alliance: no daily count, golden stone and ring, otherwise what Silver shows, on the map too. Not in the comparison table (nobody can donate for it) and not in the patch note. A Ruby or Obsidian row goes before it. ISK of a VIP opens the tier it pays for in a row of its own. Versions before 5.3.3 read a VIP row as Ruby.
- Not checked: the installed desktop app, Safari, a real phone, a VIP row in the real list.

### 2026-12-23 — Claude — 5.3.4: a changed tier reaches open pages (branch claude/happy-edison-z3l7qq, not released)

- 5.3.3 is out: tests, web and desktop succeeded, 14 files, Discord notice sent, the site shows doctrines 2 / 4 / 6, the donation wording and VIP. The first web build failed: it ran at 11:01 UTC, in EVE's daily downtime, when ESI answers 504. The next one, minutes later, was fine. Do not release between 11:00 and 11:15 UTC.
- Owner changed his alliance's row from Obsidian to VIP and his own page kept Obsidian: "내 캐릭 United Cats 소속인데 금색으로 안바ㅏ뀌고 기존 옵시디언 10년~ 으로 뜬다". The list was right and a page opened anew was golden. A page that was open asked for the list only when something called `member()`, so without opening the character window or an analysis it kept the old tier for hours, though the owner window promises 15 minutes.
- `app/sso.js`: `follow()` looks once a minute while the page is visible, the list is asked for every 9 minutes (GitHub's copy is up to 5 old), a tier that ends with the day goes too. `recheck()` after a save in the owner window asks the repository itself (`api.github.com`, without the token) and for 6 minutes in that tab, so the owner sees the change at once, also after a reload. Pages that never needed a tier still ask nothing.
- Tested in the browser with the clock moved on (5.3.3: still Obsidian after 31 minutes; now VIP after 11) and with the owner window against a stand-in for GitHub (golden 0.1 s after the save, still golden after a reload with the old copy).
