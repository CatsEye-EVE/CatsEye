# Working on Cat's Eye

Notes for whoever changes this repository (people and coding assistants alike).

## Branches and main

- Read [AI_HANDOFF.md](AI_HANDOFF.md) before starting AI-assisted work and record completed batches there.
- External contributors work on a branch and open a pull request. Owner-authorized GPT and Claude work may be committed directly to main after coordination and applicable tests; use a branch for risky or overlapping changes. Main is what the site and the desktop app ship.
- A push to main rebuilds the site (`pages.yml`). A new version in `desktop-map/package.json` on main also
  publishes a desktop Release (`build.yml`), so change the version only when a release should go out.
- A bot commits `data/coalitions.json` to main every few hours ("Coalition list matched to the verite.space
  map"). Before pushing to main, run `git pull --rebase`; the bot only touches that one file, so it never conflicts
  with your changes. Do not edit `data/coalitions.json` by hand.

## Tests

    node --test 'tests/*.test.js'

No packages to install. `test.yml` runs them on every branch and pull request, compiles the Python tools and
starts the desktop app on Linux and Windows (smoke test). It never publishes anything.

## Releasing an application patch

Each application patch ships with a new version, a GitHub Release and a Pages deployment.
Use the latest stable tag as the baseline. Pick one step for the whole patch.

| Scope | Example from 4.2.7 | Command |
|---|---|---|
| Small fix or adjustment | 4.2.8 | `python3 tools/bump_version.py patch` |
| Medium feature or improvement | 4.3.0 | `python3 tools/bump_version.py minor` |
| Major overhaul | 5.0.0 | Ask the owner first and wait for explicit approval for this version. |

After approval for a major release, run e.g. `python3 tools/bump_version.py major --approved-major 5.0.0`
and include the printed `Owner-Approved-Major: 5.0.0` trailer in the version commit on main.
The trailer records the decision. The person making the commit must obtain the approval.

1. Commit the app changes together with the synchronized version files and a new first entry in
   `data/patches.json`. Keep older entries. Include the date, exact tag URL, and titles and text
   in ko/en/ru/ja/de/es/fr. Match any patch notice to this version.
2. With tags fetched, run `python3 tools/bump_version.py --check`, `node --test 'tests/*.test.js'`
   and, after committing, `node tools/check-release.js`. The last command compares HEAD with the
   latest stable tag. Deployment checks run on scheduled builds too.
3. Push to main and verify the matching Pages version, patch history, GitHub tag and desktop downloads
   before shipping another patch. The in-app patch notice is made from `data/patches.json` once the release
   exists; `build.yml` (job `site-notice`) rebuilds the site after creating the release and fails if the
   notice has not moved. Do not add `patch-*` entries to the notice repository: apps from 4.0.3 on
   ignore them. Never move a published tag to cover new code.

Documentation, web-only SEO, notices, release tooling and scheduled data refreshes alone
do not require an application release.

### Release cadence

From 4.5.0, application releases go out once a week. Collect the week's changes on the
working branch and ship them together as one patch or minor version. Ship outside the weekly
release only for an urgent fix: a crash, data loss, a broken login or data source, or a
security problem. Say in that release's notes that it is an urgent fix.

## Adding a page script

A new `app/*.js` file has to be listed in three places, or the desktop app ships without it:

1. a `<script>` tag in `map.html`
2. the `files` list in `desktop-map/scripts/prepare-web.js`
3. the `paths` of `.github/workflows/build.yml`

`tests/build-files.test.js` checks all three.

## Package warnings

`npm audit` in `desktop-map/` reports 11 moderate warnings. All of them are in the packaging tools, not in the app:
electron-builder 26 pins `@electron/asar` 3, which needs the old `glob` 7 and `minimatch`. They read only this
repository's own files during a build, so the advisories (crafted glob patterns, braces in paths) have no way in.
electron-builder 27 (alpha as of December 2026) moves to `@electron/asar` 4 and clears them; update when it is
released. Do not run `npm audit fix --force`, which moves electron-builder back to 24.

`test.yml` fails if the app's own runtime packages or the site's build tools (`tools/`) get a warning.

## Release announcement check

Before a release, run `node --test tests/discord-release.test.js`. The notification reads the English title and body for the exact release tag from `data/patches.json`. The public Pages banner is generated separately. Check the rendered text as well as the delivery status. Never rerun a successful notification to refresh the wording.
