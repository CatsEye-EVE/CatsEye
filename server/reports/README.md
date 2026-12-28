# The store for player reports, short links and the users of each day

`worker.js` keeps what players report in the pilot analysis (alts, and 21 roles from FC to miner): a
Cloudflare Worker with a D1 database, on the free plan. The page's side is `app/optell.js`, the owner's list
`app/admin-reports.js`, the learning `tools/reports-lab.js`.

## Switching it on (once, in Cloudflare's pages)

1. Storage & databases, D1 SQL database, Create Database, name `catseye-reports`.
2. Workers & Pages, Create application, Start with Hello World!, name `catseye-reports`, Deploy.
3. In that Worker: Bindings, Add binding, D1 database, variable name `DB`, database `catseye-reports`.
4. Edit code: replace everything with the content of `worker.js`, Deploy.
5. Open the Worker's address with `/status` behind it. It answers `{"open":true,"day":10,"kinds":[...],"roles":5,"links":1,"days":1}`.

The tables make themselves with the first report. There is no secret to set: a reporter is known by a login of EVE, the
owner by a login of the owner's character. Then the address goes into `STORE` in `app/optell.js` and into `connect-src` of
`d/index.html` in the repository catseye-eve.github.io; until then the form does not show.

- **Close the form everywhere at once**: a variable `OPEN` with the value `0` on the Worker.
- **A new version**: paste `worker.js` again (step 4) and open `/status`. Data stays; new tables make themselves, the ones
  for reports have not changed since the first version. The app asks `/status` which kinds the store takes, so either may be updated first: with the first
  version, which names no `kinds`, the form offers FC, logi FC, streamer and capital only.
- **Limits**: 10 a day for a character (an alt is one, and all roles of one pilot together are one), five roles of one pilot
  from one reporter, 1,000 entries a day in all, so the free plan's daily limits are far away.
- **Try it here**: `node --test tests/reports-store.test.js`, or `npx wrangler dev` in this folder.

## Short links

`Copy short link` sends the packed first page of a result (`app/opshare.js`, the text a long link carries in its address) to
`POST /l` and gets six characters. `https://catseye-eve.github.io/d/#` + those opens it: the page asks `GET /l/<code>`. A
version of this file without short links answers 404, and so does no answer at all: then the app copies a link of about 115
characters that needs no server.

`Share as a short link` above a d-scan or a local list (`shareNow()` of `app/util.js`, since 5.15.0) uses the same two
addresses with the text of `linkData()`: ship types, numbers and distance bands, the names on the local list. A text over
2,400 characters (about 200 names) goes in up to nine parts, and a last code stands for them (`save()` of `app/opshare.js`),
so this file did not have to change. Each part counts as a link.

- 1,000 new links a day in all, 40 from one address (counted in memory, never stored), deleted after 365 days (`LIMIT`).
- No login: a link shows no more than the long one, and the page takes what comes out of it as text and numbers only.
- **A short domain of our own**: put it in front of this Worker (Settings, Domains & Routes, Custom domain).
  `https://<domain>/<code>` already leads to the page; the app then only needs the new address in `PAGE` of
  `app/opshare.js` and in `findLink()` of `app/util.js`.

### Public result cards

The preview in `app/util.js` stays local until the pilot copies a link, a message or an iframe.
Deploy this Worker before enabling those buttons. `POST /s` accepts a summary in one of the seven
languages, up to 100 rows and 12,000 bytes after validation. It shares the limits and the
`links` table above. Only `GET /s/<code>` can read a card. An existing `/l` code cannot become a card.

The HTML has no script, login or analytics. Anyone with the address can read or embed it.
Chat services may cache previews independently. The only links lead back to Cat’s Eye.
Routes can pass endpoints and stops, and fights can pass a system and time range.
Prices, routes and wormhole connections describe the point in time on the card.

## Users per day

A device says once a day "one more" (`app/daily.js`, `POST /day`): the day in Korea, web or app, page language, version, whether it is the first
time this week, this month or ever, and the number the online counter shows. It remembers on its own side that it was counted,
so no id is needed and none is sent. The owner reads the sums in the tab Usage of the owner window (`app/admin-days.js`).

- **What counts as one**: a browser profile or an installed app that had the page on the screen for 20 seconds. One person with a
  phone and a PC is two. Devices with the online counter switched off are missing.
- **Days** turn at midnight in Korea, the owner's time. The store counts only its own day: for another one it answers 409 with
  that day, and the page asks once more with it or waits. So a clock that is wrong counts nobody twice.
- **Made-up traffic**: 20 a day from one address (a home network of IPv6 is one), counted in memory only; 20,000 in all; no
  robots, and not the test starts of the app on GitHub (Microsoft's network). Nobody can be told apart, so somebody with many
  addresses could still add some. The tab says how many addresses were stopped. The online number of an hour is the middle one of
  all that were reported, so one made-up number moves nothing.
- **Reading**: the first look needs a login of the owner's character (`POST /owner/days`) and hands out a key for `POST /days`,
  which opens the sums only. Unused for 90 days it is gone; ten at most. To take all keys back: `DELETE FROM keys` in the D1 console.
- **Switch it off**: a variable `DAYS` with the value `0`.
- **Room in the free plan**: a visitor costs one request, about 100 rows read and two written. 100,000 requests and rows written and
  5 million rows read a day are free, so some tens of thousands of visitors a day fit (the account's other stores share that).

## What is kept

For the users of a day: sums by day, language, version, web or app and first times, and the online numbers by hour. Nothing
about a device, no address; they are not deleted.

For a short link: the code, the packed text and the time, nothing about who made it.

For a report: the reporter's character id, the pilot, the reported character or mark, the time, the numbers the check of the
public records gave, and how far the reporter is trusted. No names, tokens or addresses. **None of it belongs into this
repository**, nor does the file from the owner window.

## When the public records show a role

`ROLE` in `worker.js` and the same table in `app/optell.js`. Counted on the newest killmail page (up to 200) by `traces()` in
`app/opcombat.js`; the all-time losses come from zKillboard's totals. The last column: how many of 1,999 random pilots with 10
or more sorties pass (75 days of public killmails up to 2026-12-22), so it says how little a match proves by itself.

| Role | Shown by | Random pilots |
|---|---|---|
| fc | the Monitor lost once or on 3 kills, or the list in `data/known.js` | 1.0% |
| tackle | point, web or an interceptor or interdictor on 3 days and a third of all days | 33.8% |
| dic | interdictor or heavy interdictor on 3 days, 10% | 13.7% |
| skirm | 10 kills with 2 to 9 pilots, 60% of the kills | 23.8% |
| boost | lost with a command burst fitted on 2 days, 5% | 8.9% |
| logi | logistics hull, or lost with two remote repairers, on 3 days, 15% | 6.6% |
| ewar | recon or electronic attack ship, or lost with two e-war modules, on 3 days, 20% | 10.6% |
| bomber | 3 days, 10% | 6.2% |
| blops | black ops battleship on 3 days, 5% | 7.7% |
| cap | any capital, ever | not measured |
| cyno | lost with one in a high slot on 2 days | 3.5% |
| scout | covert ops, or lost with a probe launcher and at most one gun, on 3 days, 15% | 6.6% |
| haul | industrial, transport or freighter on 2 days, or 2 ever lost | 4.5% |
| jf | one jump freighter lost, ever | under 0.1% |
| camp | 10 kills within 300 km of a stargate, 40% of the kills outside wormholes | 20.9% (of 110) |
| gank | a ship lost to CONCORD on 3 days | 1.5% |
| rat, mine | 3 ships lost at it in 120 days | 8.1%, 2.1% |
| media | a channel in the bio, or the list | |
| lc, roll | nothing: only the owner's "right" | |

Everything short of that waits ("hold"); nothing about a role is ever "bad" by itself.
