# The store for the same settings on every device

`worker.js` keeps one locked parcel of settings per member: a Cloudflare Worker with a D1 database, on the free plan. The
page's side is `app/sync.js` (what moves and how two devices come together) and `app/syncwin.js` (the window).

## Switching it on (once, in Cloudflare's pages)

1. Storage & databases, D1 SQL database, Create Database, name `catseye-sync`.
2. Workers & Pages, Create application, Start with Hello World!, name `catseye-sync`, Deploy.
3. In that Worker: Bindings, Add binding, D1 database, variable name `DB`, database `catseye-sync`.
4. Edit code: replace everything with the content of `worker.js`, Deploy.
5. Open the Worker's address with `/status` behind it. It answers `{"open":true}`.

The tables make themselves. There is no secret to set. The address stands in `STORE` in `app/sync.js`.

- **Stop it everywhere at once**: a variable `OPEN` with the value `0` on the Worker. Leaving and deleting go on working.
- **A new version**: paste `worker.js` again. Data stays.
- **An older day back**: D1's Time Travel. The devices add what is missing by themselves.
- **Try it here**: `node --test tests/sync-store.test.js tests/sync.test.js`, or `npx wrangler dev` in this folder.

## What is kept, and who can read it

| Table | What |
|---|---|
| `bundles` | the locked parcel, its number, dates, saves today, the day a membership was first seen to be over |
| `chars` | character id, a hash of the owner value in CCP's login, which bundle |
| `devices` | a hash of each device's key, which bundle, the day it was last seen |

The parcel is locked in the browser (AES-GCM, key from the player's code with PBKDF2). The code never comes here, so whoever
owns this database cannot read a parcel, and cannot help somebody who has lost the code on every device either. No names, EVE
tokens or addresses are kept.

## Rules

- A device joins with exactly `publicData` and `esi-ui.write_waypoint.v1`, then uses its own key. The extra scope rules out room passes, and Cat's Eye never uses this login to set a waypoint.
- One character belongs to one bundle. The owner value changes when a character is sold; it then leaves the bundle.
- One character of the bundle has to be on the members' list of the notice repository. The Worker reads the list itself. If the
  list or ESI does not answer, whoever is in stays in and nobody new gets in.
- A membership ends: saving and reading stop, the parcel is deleted after 90 days. No device for 365 days: deleted.
- At most 200 saves a day for a bundle, 512 KB, 20 characters, 10 devices (the one unseen for longest makes room).

## What it costs

The free plan of the whole account: 100,000 requests and 100,000 written rows a day, shared with `server/reports`. A device
that is open asks every 15 minutes at most, a change is sent after 12 seconds and not more often than every 45. With 14
requests a day each (an assumption) about 7,000 players fit. Over the limit the store answers with an error until 00:00 UTC,
nothing is charged, and the page goes on with the settings on the device.
