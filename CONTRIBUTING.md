# Working on Cat's Eye

Notes for whoever changes this repository (people and coding assistants alike).

## Branches and main

- Work on a branch and open a pull request; main is what the site and the desktop app ship.
- A push to main rebuilds the site (`pages.yml`). A new version in `desktop-map/package.json` on main also
  publishes a desktop Release (`build.yml`), so change the version only when a release should go out.
- A bot commits `data/coalitions.json` to main every few hours ("Coalition list matched to the verite.space
  map"). Before pushing to main, run `git pull --rebase`; the bot only touches that one file, so it never conflicts
  with your changes. Do not edit `data/coalitions.json` by hand.

## Tests

    node --test 'tests/*.test.js'

No packages to install. `test.yml` runs them on every branch and pull request, compiles the Python tools and
starts the desktop app on Linux and Windows (smoke test). It never publishes anything.

## Version

    python3 tools/bump_version.py patch      # or minor, major, or x.y.z
    python3 tools/bump_version.py --check

It sets `app/version.js`, `desktop-map/package.json` and its lock file together.

## Adding a page script

A new `app/*.js` file has to be listed in three places, or the desktop app ships without it:

1. a `<script>` tag in `map.html`
2. the `files` list in `desktop-map/scripts/prepare-web.js`
3. the `paths` of `.github/workflows/build.yml`

`tests/build-files.test.js` checks all three.
