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

To update an external action, review the upstream release and verify the commit its tag points to.
Replace the full 40-digit commit SHA and the version comment in every workflow that uses it, including sub-actions.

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

Before committing, refresh the desktop catalogue, translations and ships with `python3 tools/build_map.py --sde sde.zip --no-verite` using CCP’s latest JSONL archive.

1. Commit the app changes together with the synchronized version files and a new first entry in
   `data/patches.json`. Keep older entries. Include the date, exact tag URL, and titles and text
   in ko/en/ru/ja/de/es/fr. Run `node tools/sync-readmes.js` to update all seven README files. Match any patch notice to this version.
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

## Desktop shell and web packs

From 4.6.0 each Release also carries a web pack: `CatsEye-<v>-web.pack`, `.json` and `.json.sig`, made from
`desktop-map/web` by `desktop-map/scripts/make-pack.js` and signed in `build.yml` with the same key as the SHA256
lists. A desktop app downloads that pack (a few MB) instead of the whole app when the pack was made for its shell,
and uses it from the next start or when the player presses Apply (`desktop-map/pack.js`, `updater.js`).

The shell is what only a new exe, dmg, AppImage or .deb can bring: `desktop-map/main.js`, `preload.js`,
`updater.js`, `pack.js`, `killers.js`, `killers-worker.js` and `package.json` (Electron, build settings).
`desktop-map/shell.json` holds `api`, the shell generation packs are made for, and `sum`, a hash of those files.

- Change only page files (`map.html`, `app/`, `data/`, assets): nothing to do. Players get the pack.
- Change a shell file: run `node desktop-map/scripts/shell-sum.js --bump`. It raises `api` and records the new
  sum, so the next Release goes out as the full download for everyone; apps with the older shell no longer take
  its pack. `tests/pack.test.js` fails until you do.
- `--write` records the sum without raising `api`. Use it only for a change that makes no difference to a running
  app, such as a comment.
- `app/live.js` runs in the main process too, and comes from the pack. If you change what `main.js` calls in it,
  you change `main.js` as well, and the rule above applies.
- `app/winstate.js` keeps the window's size, place and maximized state (`<userData>/window-state.json`). `app/live.js`
  starts it in the main process, so it is a page file and comes with the pack: 4.6.0 apps got it without a full
  download. It takes the window over from the page before when a pack is applied while the app runs. Keep such
  main-process code small and limited to what the 4.6.0 shell's Electron offers; anything that needs `main.js`
  itself still follows the rule above.

`test.yml` starts the app from a pack signed with a throwaway key, and from a broken pack, which must send the app
back to its built-in page (`desktop-map/scripts/pack-test.js`).

## Adding a page script

A new `app/*.js` file has to be listed in three places, or the desktop app ships without it:

1. a `<script>` tag in `map.html`
2. the `files` list in `desktop-map/scripts/prepare-web.js`
3. the `paths` of `.github/workflows/build.yml`

`tests/build-files.test.js` checks all three.

## Package warnings

`npm audit` in `desktop-map/` reports 9 warnings (5 moderate, 4 high, December 2026). All of them are in the packaging
tools, not in the app: electron-builder 26 pins older `plist`, `minimatch` and `semver`. They read only this repository's
own files during a build, so the advisories (crafted property lists, glob patterns and version ranges) have no way in.
Newer majors of `plist` and `minimatch` would change macOS signing, which only the release workflow can check.
electron-builder 27 (alpha as of December 2026) moves to newer ones; update when it is released. Do not run
`npm audit fix --force`, which moves electron-builder back to 24.

`test.yml` fails if the app's own runtime packages or the site's build tools (`tools/`) get a warning.

## Release announcement check

Before a release, run `node --test tests/discord-release.test.js`. The notification reads the English title and body for the exact release tag from `data/patches.json`. The public Pages banner is generated separately. Check the rendered text as well as the delivery status. Never rerun a successful notification to refresh the wording.
