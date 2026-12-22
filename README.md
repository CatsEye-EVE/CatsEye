# Cat's Eye: EVE Online map and navigation

**See New Eden Differently.**<br>
One map. Every route. Your entire New Eden.

English · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.0.0 · Map presets and clearer risk estimates](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.0.0)**

- New Appraisal in Utility. Paste an item list for its buy, split and sell value in five hubs or from NPC orders, what it reprocesses into, and the cheapest compressed ore for its minerals. Share it as a link. Appraisal, the gank calculator and fight analysis also open in their own windows.
- New hauling report in Utility. It compares the shortest, safer and jump drive routes by jumps, recent danger signs, usual kills by hour, gank incentive and profit per jump. Without full price and kill data it gives no rating. Input and trips stay on your device.
- New small route window beside the game: jumps left, danger signs ahead and where your characters are. Off the route, recalculate from where you are. The character menu shows everyone's status, system, ship and jump fatigue.
- Choose device or Discord delivery for each kind of alert. Backups include bookmarks, avoided systems and alert settings. Adding a character no longer hides earlier net worth history.
- Chain: pilots can edit one chain at the same time without losing each other's changes. Merge or replace on import; undo keeps later edits. Links show the mass left and which of your ships fit. Routes warn about critical and end-of-life holes.
- Jump routes show the wait before each jump and your fatigue on arrival. For supercarriers and titans, only Keepstars you marked count as dockable. See which regions lose more ships than in earlier hours. In the 3D replay, skip between kills or pinch to zoom.
- Pick a map layout for hauling, PvP, capitals, wormholes, industry or trading in Settings. Limit the map to 30 or 15 FPS without slowing alerts. PI, Market and fight analysis load on first use. Order alerts run with Market closed.
- Routes show when a dictor or HIC was last on a kill; bubbles are unconfirmed. Incomplete fits or prices get no gank rating. If EVE-Scout is down, the list shows its last update. Expired connections leave your routes. Gate warnings cover every visit to a system, not wormhole crossings. Old or unrelated kills no longer trigger them.
- The map names ESI layers that did not update. A stalled kill feed reconnects after a pause, and another tab takes over if the reading tab closes. Nearby alerts work with the kill layer off and show their system, the last location check or why they paused. Routes flag a late feed. Recovery no longer repeats tracking alerts.
- New pilots no longer inherit other pilots' permission requests. Sign out all pilots on this device or clear a saved Discord webhook. Sign-out after 30, 60 or 90 idle days is optional.
- Sign in with identity only or choose location and online status, ship, skills, jump fatigue and waypoints. Killmails and orders need separate consent. Failed order reads no longer loop. Orders and price history refresh when the provider’s cache expires.
- Chain: wormhole signatures are marked Closed 48 hours after first seen or when their link closes, and stay listed. Signatures older than 24 hours are dimmed and can be cleared at once. Pilots leave the shared location list when automatic tracking stops or a position check fails.
- Manage privacy and the online counter in Settings. Sharing your chain and pilot locations needs confirmation in each room. New web logins use tab session storage; sign out all connections to switch. Opting out stops sending the counter ID immediately.
- Desktop 5.0.0 needs the full app download. Logins and Discord webhooks use OS protection or stay in memory only if unavailable.
- Fewer duplicate alerts across tabs. The map marks cached data while offline and refreshes on reconnect. Invalid map settings reset one by one, with a warning if they cannot be saved.
- Copied routes include feed warnings and dictor/HIC times. Unpriced cargo gets no risk rating. The welcome page links to three quick guides.
- Fixed after CCP retired ESI routes: ship mass in Chain, wormhole regions in My assets, places in the 3D replay. Exported chains omit pilot names. Slow 3D replays switch to classic hull images.
<!-- release:end -->

Cat's Eye is a free EVE Online map and route planner, in your browser or as a desktop app. Plot a route and the gate camps and roaming gangs on it show up with it. Capital jumps stop where you can dock, Thera and Turnur offer the shorter way when there is one, and the five trade hubs sit side by side before you haul. Built by a capsuleer, for capsuleers.

## Get started

| Web | Desktop app |
|---|---|
| **[Open the map](https://catseye-eve.github.io/CatsEye/)** | **[Download the latest version](../../releases/latest)** |
| Nothing to install. Killmail numbers are rebuilt every 3 hours. | Windows 10/11, macOS 13+ and Linux x64. Reads 90 days of killmails on your PC and opens offline. |

Your first visit to the website opens About. Choose Open the map to get started. After the first sync, the desktop app reuses daily killmail totals and retries missing days.

Use the map, routes, public prices and calculators without logging in. Personal assets, wallet transactions and contracts require EVE SSO and the corresponding permissions.

![Cat's Eye in use](assets/demo.webp)

## What you can do

- **[Plan a route](https://catseye-eve.github.io/CatsEye/guide-en.html#route)**: shortest and safer routes side by side, up to 20 stops in the best order, an avoid list, and Thera and Turnur shortcuts with the signatures to warp to. Insurgency lowsec (bubbles) keeps routes out of lowsec where bubbles and bombs work. A small window keeps the jumps left and the danger ahead beside the game.
- **[Spot gate camps and ganks](https://catseye-eve.github.io/CatsEye/guide-en.html#camps)**: zKillboard's live feed marks camped gates in low and null and ganks in highsec, on the map and on your route.
- **[Follow live kills and fights](https://catseye-eve.github.io/CatsEye/guide-en.html#live)**: every player kill of the last hour on the map, fights with both sides, and roaming gangs drawn along their path.
- **[Plan capital jumps](https://catseye-eve.github.io/CatsEye/guide-en.html#jump)**: range for every class and skill level, and jump routes that stop where you can dock. Each jump shows how long to wait first and your fatigue on arrival.
- **[Trade and haul](https://catseye-eve.github.io/CatsEye/guide-en.html#market)**: the five hubs side by side, order books, margins after fees and profit per jump.
- **[Find agents](https://catseye-eve.github.io/CatsEye/guide-en.html#agents)**: by level, faction and division, nearest first.
- **[Map a wormhole chain](https://catseye-eve.github.io/CatsEye/guide-en.html#chain)**: (alpha) recorded from your jumps, with signatures, statics, mass and time left. A Nexum map backup (JSON) can be imported onto the chain too.
- **[Look up wormhole sites](https://catseye-eve.github.io/CatsEye/guide-en.html#whref)**: system effects, statics, wormhole types, jump distance by mass, and every C1–C6 sleeper site with its waves, triggers and blue loot.
- **[Read intel](https://catseye-eve.github.io/CatsEye/guide-en.html#intel)**: paste a d-scan or a local list into one box and it tells them apart, or break down a fight from your game logs or killmails and replay it in 3D.
- **[Draw together](https://catseye-eve.github.io/CatsEye/guide-en.html#draw)**: draw on the map and share it with your fleet in an encrypted room.
- **[See your assets](https://catseye-eve.github.io/CatsEye/guide-en.html#assets)**: with login, net worth, assets, orders and transactions in one place. Trades, fees and net worth stay on your device for up to 3 years.
- **[Utility](https://catseye-eve.github.io/CatsEye/guide-en.html#start)**: [item appraisal](https://catseye-eve.github.io/CatsEye/guide-en.html#ap), gank risk calculator, [hauling report](https://catseye-eve.github.io/CatsEye/guide-en.html#trip), wormhole reference, PI profit and frequently asked questions in one tab. The gank check rates a fit from Minimal incentive to Juicy prey.
- **[Set it up your way](https://catseye-eve.github.io/CatsEye/guide-en.html#save)**: ready-made map layouts for hauling, PvP, capitals, wormholes, industry and trading, a 30 or 15 FPS limit for multiboxing, and a choice of device or [Discord](https://catseye-eve.github.io/CatsEye/guide-en.html#discord) for each kind of alert.

<p><img src="assets/guide/route-en.webp" width="260" alt="Route from Jita to Amamake around insurgency lowsec"> <img src="assets/guide/kills-en.webp" width="260" alt="When kills happen in a system"> <img src="assets/guide/market-en.webp" width="260" alt="The five trade hubs side by side"></p>

<p><img src="assets/guide/whsites-en.webp" width="400" alt="Sleeper sites in the wormhole reference"> <img src="assets/guide/gank-en.webp" width="400" alt="Gank risk calculator rating a hauler as Juicy prey"></p>

<p><img src="assets/guide/ap-en.webp" width="400" alt="Item appraisal in five trade hubs"> <img src="assets/guide/trip-en.webp" width="400" alt="Hauling report comparing three routes"></p>

Every part is explained step by step, with real examples, in the [guide](https://catseye-eve.github.io/CatsEye/guide-en.html). The **?** button at the top of the map opens it too.

Seven languages: English, Korean, Russian, Japanese, German, Spanish and French. The map opens in your browser's language, and the globe menu at the top switches it.

## Install the desktop app

### Windows 10/11

Download `CatsEye-<version>.exe` from the [latest release](../../releases/latest) and run it. There is nothing to install. The app isn't code-signed yet, so Windows will probably warn the first time: **More info**, then **Run anyway**. If your antivirus blocks the exe, take `CatsEye-<version>-win.zip`, unzip it and run `CatsEye.exe`.

### macOS 13+

Open `CatsEye-<version>-mac.dmg` and drag CatsEye to Applications. It runs on Apple Silicon and Intel. The app isn't notarized by Apple, so the first launch is blocked: System Settings → Privacy & Security → **Open Anyway**.

### Linux x64

Ubuntu and Debian: `sudo apt install ./CatsEye-<version>-linux-amd64.deb`, then run `catseye`. On Ubuntu 24.04 and later take the .deb, which installs the AppArmor profile the sandbox needs. Other distributions: `CatsEye-<version>-linux-x86_64.AppImage`, `chmod +x`, then run it.

The first run downloads about 220 MB of killmails and takes a few minutes; after that only new days come in. When a new version is out, the app downloads it by itself and shows an Apply update button in the top left. From 4.6.0 on, releases that change only the map, its data or its screens come down as a few MB, so there is no app file to download again. Only the rare releases that change the app itself take the full download, through the Update button. 5.0.0 is one of them.

<details>
<summary>Checking the files, and where the app keeps its data</summary>

- Every release lists the SHA256 of its files. Windows: `Get-FileHash CatsEye-<version>.exe` in PowerShell; macOS and Linux: `SHA256SUMS-mac.txt` and `SHA256SUMS-linux.txt`.
- Since 2.7.0 the release files are built by GitHub Actions from this repository's source and carry signed build provenance: `gh attestation verify CatsEye-<version>.exe --repo CatsEye-EVE/CatsEye`.
- The exe can go through virustotal.com first.
- On macOS, `xattr -dr com.apple.quarantine /Applications/CatsEye.app` in Terminal works instead of System Settings.
- The app keeps about 50 MB of data in `%APPDATA%\CatsEye` (Windows), `~/Library/Application Support/CatsEye` (macOS) or `~/.config/CatsEye` (Linux).

</details>

## Login is optional

Use the map, routes, public prices and calculators without logging in. Personal assets, wallet transactions and contracts require EVE SSO and the corresponding permissions. Leave all boxes clear to sign in with identity only. Add permissions later from the character menu. Grant killmail and order access in their respective tools.

A new login on the website lasts until you close the tab. The desktop app keeps logins, encrypted by the operating system. A web login from before 5.0.0 stays until you choose Sign out all on this device. Regular login tokens go only to EVE login and ESI. Joining a locked room sends a separate encrypted publicData token to a member who checks your identity. Mail, contacts and corporation access are never asked for. More in the [guide](https://catseye-eve.github.io/CatsEye/guide-en.html#login).

## Privacy

Character records stay on your device. By default the online counter sends a temporary ID, language, version and web/app type to a public MQTT relay. Click the counter to opt out.

<details>
<summary>Everything that is sent, and where</summary>

| Goes to | What | When |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, this repository | Requests for public game data | On open and on refresh |
| ESI (Fenris) | Character names pasted into Local intel | When a local list is pasted (with auto-check off, only when you press Check local) |
| zKillboard | Character IDs from Local intel, up to 60 | Only when you press the Lancer and jump freighter check |
| Fenris eveonline.com | Request for the pirate insurgency status | Desktop app only, on open and on refresh. The web version uses the copy taken at site build |
| Public MQTT relay | One random number every 30 seconds for the online counter, and every 3 minutes the same number with the page language, the Cat's Eye version and web or app | While the page is open; click the counter to switch it off |
| Public MQTT relay | Your drawings, encrypted | Only while you are in a shared room |
| Public MQTT relay | Your chain, encrypted: systems, links, signatures and the names you gave · online pilots’ names, IDs, locations and ships | Only while Share in room is on in a shared room |
| CCP image server (images.evetech.net) | Requests for ship pictures and alliance and corporation logos | When D-scan intel or Local intel shows results |
| CCP static data (sde.evetech.net) | ID of a ship type, a system or a celestial | When the chain counts the mass of a ship that jumped, My assets lists something in a wormhole, or a 3D replay opens |
| GitHub (raw.githubusercontent.com), or this site when that fails | A request for the list of banners and notices, and their pictures | On open and every 15 minutes |
| This site (GitHub Pages) | A request for the patch notes file | The first time you open Patch notes |
| This site (GitHub Pages) | A request for the market heatmap file | When the Market tab opens |
| This site (GitHub Pages) | A request for the sleeper sites file | When Sleeper sites opens in the wormhole reference |
| ESI (Fenris) | Names typed into Tracking, to look up their ID | Only when you press Track |
| Your Discord webhook | Alert text: title, system and a link | Only after you paste your own webhook URL, while the page or app is open |
| Web3Forms (api.web3forms.com), mailed to evecatseye@gmail.com | Your report, its type, character name and ID, Cat's Eye version, page language, web or app, browser | Only when you press Send under Report a bug |
| Nowhere | Game logs opened in Fight analysis, d-scan pastes, the daily net worth totals and the last list of My assets (the list is erased when you sign out), the trade and fee ledger and backup files of My records, Nexum files opened in Route | Read and kept on your device only |
| Fenris (login.eveonline.com, esi.evetech.net) | Login, then the character data you allowed: see [Login](https://catseye-eve.github.io/CatsEye/guide-en.html#login) | Only after you log in |

</details>

Settings, bookmarks, saved routes, drawings and the chain stay on your device. The web version also keeps its
program files and the last data in the browser, so a return visit downloads only what changed and the page
opens without a network.

## For streamers and YouTubers

Using Cat's Eye on stream or in a video? The logos, a Twitch panel, OBS overlays, a thumbnail badge and an end card are free to use. No need to ask.

[Download the kit (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [Files and terms of use](assets/brand/streamer-kit/README.md) · [About page](https://catseye-eve.github.io/CatsEye/about.html?lang=en)

## Banners, bugs and ideas

**Banners.** A 1200×200 banner shows under the map and the market. Corporations and alliances, EVE websites, YouTube channels and streams are all welcome. Send the picture (PNG, JPG, WebP or GIF) and its link or in-game channel to evecatseye@gmail.com.

**Bugs and ideas.** Use Report a bug under the notice in the lower left of the map (EVE login needed), or mail evecatseye@gmail.com. What changed in each version is on the [Releases](../../releases) page and under Patch notes in the app.

## Data sources

| Source | Used for |
|---|---|
| ESI (Fenris) | Sovereignty, faction warfare, last hour, market orders and history, stargates, character affiliation, names and tickers of corporations and alliances |
| Fenris eveonline.com | Pirate insurgencies (corruption and suppression stages, victory thresholds) |
| Fenris static data | Map, names, NPC stations, agents |
| Fenris image server | Item icons, ship pictures, alliance and corporation logos |
| EVE Ref | Daily killmail archives |
| zKillboard | Gate camps, ganks, militia fights, kill times, where groups in local kill most, Lancer and jump freighter history of pilots in local |
| EVE-Scout | Turnur and Thera links and signatures, used with permission |
| Fuzzwork | Hub price summaries |
| Electus Matari's Pochven entry manual | C729 exit candidates |
| EVE University wiki | Pochven traits |
| anoik.is | Wormhole statics |
| Wormhole Site Guide (Google sheet by Rykki Atruin, Karr and Grubu Niminenson) | Sleeper sites: waves, triggers, blue loot, gas and ore values |
| verite.space (StarFleetCommander) | Coalition map the core alliances are matched to every day |

Thanks to all of them.

## License

All rights reserved. You can download Cat's Eye, run it and read the code here. Changing it, copying
it into other projects or putting it up somewhere else needs permission from Enso Mighty. See
[LICENSE](LICENSE).

## Credits

<img src="app/enso.webp" alt="Enso Mighty" width="96" height="96">

Made by **Enso Mighty**. If it saves you a few jumps, ISK and in-game mail with bugs or ideas are welcome.
Contact: [evecatseye@gmail.com](mailto:evecatseye@gmail.com)

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. This is a fan-made tool, not
affiliated with or endorsed by CCP hf.
