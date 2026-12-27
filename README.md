# Cat's Eye: EVE Online map and navigation

**See New Eden Differently.**<br>
One map. Every route. Your entire New Eden.

English · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.20.2 · Corrected analysis and LP ranking, safer app updates](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.20.2)**

- Fixed (urgent): the EVE login could end after a device joined the sync, or after player reports were checked in the admin window.
- Fixed: the LP ranking counted too few trades for many items. The Omega figures of "What sales were worth" use the PLEX price of today.
- Fixed: the corporation and alliance analysis goes by the allies of each fight and counts every ship a pilot changed to. The share of highsec ganks in the pilot analysis counts highsec kills only. The local threat check also looks at losses to NPCs and recognises Abyss runners.
- The Streamer and YouTuber marks in the analysis now open that pilot's channel. Gang mates who are always there are taken for alts less often, and a main that was created later is found more often.
- Fixed: the combat log analysis no longer counts a renamed log twice, and a log that has grown adds only what is new. A jump through a gate ends the fight. Ships that pilots came back in show up in the fight report and the 3D replay.
- Fixed: the calculators read ISK amounts with decimals such as 1,000,000.00 correctly. A courier contract is no longer split into several trips. PI profit knows the 18 systems where PI is not possible, such as Jita.
- Fixed: on the map, Black Ops can also start a jump in highsec. The capital jump page opens the map right on the jump card. The route check tells systems with the same Korean or Japanese name apart.
- Fixed: if storage runs out while a device joins the sync, its settings stay as they were. Restoring a backup tells you when some items could not be saved. A chain signature deleted in another tab no longer comes back.
- The yield grades of the appraisal and of reprocessing now include -50% (half) and +100% (double).
- The guide: about 270 corrections in seven languages, from wrong explanations and button names to awkward sentences.
- Desktop app: a full disk or a new version that will not open no longer costs you the installed app. The app itself has changed, so this time it downloads the full file.
<!-- release:end -->

Cat's Eye is a free EVE Online map and route planner, in your browser or as a desktop app. Plot a route and the gate camps and roaming gangs on it show up with it. Capital jumps stop where you can dock, Thera and Turnur offer the shorter way when there is one, and the five trade hubs sit side by side before you haul. Built by a capsuleer, for capsuleers.

## Get started

| Web | Desktop app |
|---|---|
| **[Open the map](https://catseye-eve.github.io/CatsEye/)** | **[Download the latest version](../../releases/latest)** |
| Nothing to install. Killmail numbers are rebuilt about every hour. | Windows 10/11, macOS 13+ and Linux x64. Reads 90 days of killmails on your PC and opens offline. |

Your first visit to the website opens About. Choose Open the map to get started. After the first sync, the desktop app reuses daily killmail totals and retries missing days.

Use the map, routes, public prices and calculators without logging in. Personal assets, wallet transactions and contracts require EVE SSO and the corresponding permissions.

![Cat's Eye in use](assets/demo.webp)

## What you can do

### Map and routes

- **[Plan a route](https://catseye-eve.github.io/CatsEye/guide-en.html#route)**: shortest and safer routes side by side, up to 20 stops in the best order, an avoid list, and Thera and Turnur shortcuts with the signatures to warp to. Insurgency lowsec (bubbles) keeps routes out of lowsec where bubbles and bombs work. A small window keeps the jumps left and the danger ahead beside the game.
- **[Plan capital jumps](https://catseye-eve.github.io/CatsEye/guide-en.html#jump)**: enter start and goal in the jump panel for the range of every class and skill level, and jump routes that stop where you can dock. Each jump shows how long to wait first and your fatigue on arrival.
- **[Find agents](https://catseye-eve.github.io/CatsEye/guide-en.html#agents)**: by level, faction and division, nearest first.
- **[Draw together](https://catseye-eve.github.io/CatsEye/guide-en.html#draw)**: draw on the map and share it with your fleet in an encrypted room.

### Intel and fights

- **[Spot gate camps and ganks](https://catseye-eve.github.io/CatsEye/guide-en.html#camps)**: zKillboard's live feed marks camped gates in low and null and ganks in highsec, on the map and on your route.
- **[Follow live kills and fights](https://catseye-eve.github.io/CatsEye/guide-en.html#live)**: every player kill of the last hour on the map, fights with both sides, and roaming gangs drawn along their path.
- **[See which space is busy](https://catseye-eve.github.io/CatsEye/guide-en.html#act)**: a board compares the kills of the last 7 days in highsec, lowsec, nullsec, wormholes and Pochven with the average of the past year, next to the space of the four empires and the volume traded around the four hubs, with a chart and the regions that stand out. ISK donors also see who is active in each region and where the fights are.
- **[Read intel](https://catseye-eve.github.io/CatsEye/guide-en.html#intel)**: paste a d-scan or a local list into one box and it tells them apart. Log in with EVE and the local threat check below it shows who on the list is dangerous and who flies together, three lists a day. [Combat log analysis](https://catseye-eve.github.io/CatsEye/guide-en.html#pvp) breaks down a fight from your game logs or killmails: damage, DPS, hit rate and opponents.
- **[Know who you face](https://catseye-eve.github.io/CatsEye/guide-en.html#opi)**: log in with EVE and look up a pilot: danger, active hours, usual ships, lost fits, likely alts and the next fight. A corporation or alliance shows when, where and in what it fights, with its main doctrines; ISK donors see more doctrines, the likely FCs, what changed in the last 30 days and the record against their own corporation. Three pilots and one corporation or alliance a day, from public killmails.

### Market and assets

- **[Trade and haul](https://catseye-eve.github.io/CatsEye/guide-en.html#market)**: the five hubs side by side, order books, margins after fees and profit per jump. [Item appraisal](https://catseye-eve.github.io/CatsEye/guide-en.html#ap) tells what a pasted list is worth in each hub.
- **[See your assets](https://catseye-eve.github.io/CatsEye/guide-en.html#assets)**: with login, net worth, assets, orders and transactions in one place. Trades, fees and net worth stay on your device for up to 3 years.

### Industry and hauling

- **[Work out PI profit](https://catseye-eve.github.io/CatsEye/#utab-pi)**: what each product earns a day, down to its materials. Add systems and it lists only what their planets can make.
- **[Reprocess](https://catseye-eve.github.io/CatsEye/#utab-re) or [buy as compressed ore](https://catseye-eve.github.io/CatsEye/#utab-ore)**: sell or reprocess, item by item, and the cheapest compressed ore for the minerals you need. Material prices are in the same tab.
- **[LP calculator](https://catseye-eve.github.io/CatsEye/#utab-lp)**: which offer of a corporation's loyalty store leaves the most ISK per LP at today's prices, with the ISK, items and blueprint materials taken off. With your login it can read the LP you have.
- **[Plan a haul](https://catseye-eve.github.io/CatsEye/guide-en.html#trip)**: three routes for your fit and cargo, with the danger, the number of trips and the profit per jump. The [gank risk calculator](https://catseye-eve.github.io/CatsEye/#utab-gank) rates your ship from Minimal incentive to Juicy prey.

### Wormholes

- **[Map a wormhole chain](https://catseye-eve.github.io/CatsEye/guide-en.html#chain)**: (alpha) recorded from your jumps, with signatures, statics, mass and time left. A Nexum map backup (JSON) can be imported onto the chain too.
- **[Look up wormhole sites](https://catseye-eve.github.io/CatsEye/guide-en.html#whref)**: system effects, statics, wormhole types, jump distance by mass, and every C1–C6 sleeper site with its waves, triggers and blue loot.

### Tools and settings

- **[Tools in one place](https://catseye-eve.github.io/CatsEye/guide-en.html#start)**: the Tools tab holds intel, jump and gate routes, the guide, common questions, privacy and the licence.
- **[Set it up your way](https://catseye-eve.github.io/CatsEye/guide-en.html#save)**: ready-made map layouts for hauling, PvP, capitals, wormholes, industry and trading, a 30 or 15 FPS limit for multiboxing, and a choice of device or [Discord](https://catseye-eve.github.io/CatsEye/guide-en.html#discord) for each kind of alert.

<p><img src="assets/guide/route-en.webp" width="260" alt="Route from Jita to Amamake around insurgency lowsec"> <img src="assets/guide/kills-en.webp" width="260" alt="When kills happen in a system"> <img src="assets/guide/market-en.webp" width="260" alt="The five trade hubs side by side"></p>

<p><img src="assets/guide/opi-en.webp" width="260" alt="Analysis of a demo pilot"> <img src="assets/guide/jump-en.webp" width="260" alt="Capital jump route with start and goal in the jump panel"> <img src="assets/guide/home-en.webp" width="260" alt="Tools sorted by what you want to do"></p>

<p><img src="assets/guide/whsites-en.webp" width="400" alt="Sleeper sites in the wormhole reference"> <img src="assets/guide/gank-en.webp" width="400" alt="Gank risk calculator rating a hauler as Juicy prey"></p>

<p><img src="assets/guide/ap-en.webp" width="400" alt="Item appraisal in five trade hubs"> <img src="assets/guide/trip-en.webp" width="400" alt="Hauling calculator comparing three routes"></p>

<p><img src="assets/guide/pi-en.webp" width="400" alt="What each PI product earns a day"> <img src="assets/guide/re-en.webp" width="400" alt="Selling compared with reprocessing, item by item"></p>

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

Character records stay on your device. By default the online counter sends a temporary ID, language, version and web/app type to a public MQTT relay, and once a day the app tells Cat's Eye's own store, without any ID, that one more device used it. Click the counter to opt out.

<details>
<summary>Everything that is sent, and where</summary>

| Goes to | What | When |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, this repository | Requests for public game data | On open and on refresh |
| ESI (Fenris) | Character names pasted into D-scan & local intel | When a local list is pasted (with auto-check off, only when you press Check local) |
| zKillboard | IDs of up to 8 groups and 20 pilots of a pasted local list | When a local list is looked up, to show what they mostly do and fly; more pilots only when you press Check more or the Lancer and jump freighter check (up to 60) |
| ESI (Fenris), zKillboard | The name typed into Pilot & corp analysis · IDs of the analyzed pilot and the characters flying along or named in a bio, IDs of the pilots in a local list | When you run Pilot & corp analysis or the local threat check (login needed). With both a local list and a d-scan pasted, up to 15 pilots to match them with ships |
| Cat's Eye report store (Cloudflare) | The pilot and what you report about them, your character ID, the date and what the public records showed · an EVE login that only confirms your name | Only when you press Send in Report, under a pilot's analysis |
| Cat's Eye store for short links (Cloudflare) | The summary on the first page of an analysis, or the ship and object types, numbers and distance bands of a d-scan and the names on a local list, and the time, kept for 365 days · no login, nothing about who made it | Only when you press Copy short link or Share as a short link, or open such a link |
| Cat's Eye sync store (Cloudflare) | Your settings, locked on your device (the code that opens them is not sent), the IDs of the characters you joined, how many devices, dates · a one-time EVE login for the sync (asks for the waypoint permission, never used) | Only when a member switches on Sync between devices. Switch it off or delete everything in the character menu |
| Fenris eveonline.com | Request for the pirate insurgency status | Desktop app only, on open and on refresh. The web version uses the copy taken at site build |
| Public MQTT relay | One random number every 30 seconds for the online counter, and every 3 minutes the same number with the page language, the Cat's Eye version and web or app | While the page is open; click the counter to switch it off |
| Cat's Eye store for user numbers (Cloudflare) | Page language, version, web or app, whether it is the first time this week, this month or ever, and the online number shown · no ID, only sums for each day are kept | Once a day, when the page has been on the screen for more than 20 seconds; clicking the counter off stops this too |
| Public MQTT relay | Your drawings, encrypted | Only while you are in a shared room |
| Public MQTT relay | Your chain, encrypted: systems, links, signatures and the names you gave · online pilots’ names, IDs, locations and ships | Only while Share in room is on in a shared room |
| CCP image server (images.evetech.net) | Requests for ship pictures, pilot portraits and alliance and corporation logos | When D-scan & local intel shows results |
| CCP static data (sde.evetech.net) | ID of a ship type, a system or a celestial | When the chain counts the mass of a ship that jumped, My assets lists something in a wormhole, or a 3D replay opens |
| GitHub (raw.githubusercontent.com), or this site when that fails | A request for the list of banners and notices, and their pictures | On open and every 15 minutes |
| This site (GitHub Pages) | A request for the patch notes file | The first time you open Patch notes |
| This site (GitHub Pages) | A request for the market heatmap file | When the Market tab opens |
| This site (GitHub Pages) | A request for the sleeper sites file | When Sleeper sites opens in the wormhole reference |
| ESI (Fenris) | Names typed into Tracking, to look up their ID | Only when you press Track |
| Your Discord webhook | Alert text: title, system and a link | Only after you paste your own webhook URL, while the page or app is open |
| Web3Forms (api.web3forms.com), mailed to evecatseye@gmail.com | Your report, its type, character name and ID, Cat's Eye version, page language, web or app, browser | Only when you press Send under Report a bug |
| Nowhere | Game logs opened in Combat log analysis, the text of d-scan pastes, the daily net worth totals and the last list of My assets (the list is erased when you sign out), the trade and fee ledger and backup files of My records, Nexum files opened in Route | Read and kept on your device only |
| Fenris (login.eveonline.com, esi.evetech.net) | Login, then the character data you allowed: see [Login](https://catseye-eve.github.io/CatsEye/guide-en.html#login) | Only after you log in |

</details>

Settings, bookmarks, saved routes, drawings and the chain stay on your device. The web version also keeps its
program files and the last data in the browser, so a return visit downloads only what changed and the page
opens without a network.
When a member switches on Sync between devices, settings, bookmarks and saved routes are also kept, locked, in the sync store.

## For streamers and YouTubers

Using Cat's Eye on stream or in a video? The logos, a Twitch panel, OBS overlays, a thumbnail badge and an end card are free to use. No need to ask.

[Download the kit (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [Files and terms of use](assets/brand/streamer-kit/README.md) · [About page](https://catseye-eve.github.io/CatsEye/about.html?lang=en)

## Banners, bugs and ideas

**Banners.** A 1200×200 banner shows on every page of the app, and stays at the bottom of the screen on phones. Corporations and alliances, EVE websites, YouTube channels and streams are all welcome. Send the picture (PNG, JPG, WebP or GIF) and its link or in-game channel to evecatseye@gmail.com.

**Bugs and ideas.** Use Report a bug under the notice in the lower left of the map (EVE login needed), or mail evecatseye@gmail.com. What changed in each version is on the [Releases](../../releases) page and under Patch notes in the app.

## Data sources

| Source | Used for |
|---|---|
| ESI (Fenris) | Sovereignty, faction warfare, last hour, market orders and history, stargates, character affiliation, names and tickers of corporations and alliances |
| Fenris eveonline.com | Pirate insurgencies (corruption and suppression stages, victory thresholds) |
| Fenris static data | Map, names, NPC stations, agents |
| Fenris image server | Item icons, ship pictures, alliance and corporation logos |
| EVE Ref | Daily killmail archives |
| zKillboard | Gate camps, ganks, militia fights, kill times, where groups in local kill most, what groups and pilots in local mostly do and fly, Lancer and jump freighter history of pilots in local, pilot and corp analysis and the local threat check |
| EVE-Scout | Turnur and Thera links and signatures, used with permission |
| Fuzzwork | Hub price summaries |
| Electus Matari's Pochven entry manual | C729 exit candidates |
| EVE University wiki | Pochven traits |
| anoik.is | Wormhole statics |
| Wormhole Site Guide (Google sheet by Rykki Atruin, Karr and Grubu Niminenson) | Sleeper sites: waves, triggers, blue loot, gas and ore values |
| verite.space (StarFleetCommander) | Coalition map the core alliances are matched to every day |
| EVE Store, Steam and EVE news | Prices and dates of PLEX and Omega sales |
| European Central Bank (frankfurter.dev), Bank of Russia | Exchange rates on the page of past sales |
| CEVE-History (MRD-E) | List of PLEX and Omega sales, for comparison |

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
