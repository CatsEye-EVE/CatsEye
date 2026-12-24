# The store for player reports

`worker.js` keeps what players report in the pilot analysis (alts, FC, logi FC, streamer, capital character): a
Cloudflare Worker with a D1 database, on the free plan. The page's side is `app/optell.js`, the owner's list
`app/admin-reports.js`, the learning `tools/reports-lab.js`.

## Switching it on (once, in Cloudflare's pages)

1. Storage & databases, D1 SQL database, Create Database, name `catseye-reports`.
2. Workers & Pages, Create application, Start with Hello World!, name `catseye-reports`, Deploy.
3. In that Worker: Bindings, Add binding, D1 database, variable name `DB`, database `catseye-reports`.
4. Edit code: replace everything with the content of `worker.js`, Deploy.
5. Open the Worker's address with `/status` behind it. It answers `{"open":true,"day":10}`.

The tables make themselves with the first report. There is no secret to set: a reporter is known by a login of EVE, the
owner by a login of the owner's character. Then the address goes into `STORE` in `app/optell.js` and into `connect-src` of
`d/index.html` in the repository catseye-eve.github.io; until then the form does not show.

- **Close the form everywhere at once**: a variable `OPEN` with the value `0` on the Worker.
- **A new version**: paste `worker.js` again. Data stays.
- **Limits**: 10 entries a day for a character, 1,000 a day in all, so the free plan's daily limits are far away.
- **Try it here**: `node --test tests/reports-store.test.js`, or `npx wrangler dev` in this folder.

## What is kept

The reporter's character id, the pilot, the reported character or mark, the time, the numbers the check of the public
records gave, and how far the reporter is trusted. No names, tokens or addresses. **None of it belongs into this
repository**, nor does the file from the owner window.
