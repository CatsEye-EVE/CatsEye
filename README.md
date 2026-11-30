# Cat's Eye

English · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md)

![Cat's Eye](assets/banner.jpg)

A 2D map of New Eden for EVE Online. Gate and jump routes, capital jump ranges, sovereignty and
coalitions, last-hour activity, Turnur/Thera links and Pochven exits, all in one window, plus market
prices at the five trade hubs. English, Korean, Russian and Japanese: the page starts in English, and
the globe menu in the top right switches it (the choice is remembered).

**Try it in your browser: https://catseye-eve.github.io/CatsEye/**

No login, no ESI sign-in, no server of mine, nothing collected. The map talks straight to ESI,
EVE-Scout, EVE Ref and zKillboard from your browser or PC.

![Demo](assets/demo.gif)

## Download

The web version needs nothing at all. Its killmail numbers are rebuilt once a day, and everything else
refreshes when you open it. The Windows app counts the killmails itself and keeps working offline.

Grab `CatsEye-<version>.exe` from [Releases](../../releases/latest) and run it. Nothing to install.
If your antivirus doesn't like the portable exe, take `CatsEye-<version>-win.zip` instead, unzip it and
run `CatsEye.exe`. Windows 10/11, 64-bit. It isn't code-signed yet, so SmartScreen will probably
complain the first time: More info, then Run anyway. Every release lists the SHA256 of its files
(PowerShell: `Get-FileHash CatsEye-<version>.exe`), and you can upload the exe to virustotal.com
before running it. The version is shown next to the name in the top left, and the app tells you there
when a newer release is out.

## What it does

- Colour the map by security, sovereignty, coalition, pilots on kills (7 or 90 days), the last hour
  (ship kills, NPC kills, jumps) or your own bookmarks. Busy systems get bigger and redder circles,
  with the real numbers in a small scale on the map.
- Shortest and safer routes side by side. Avoid systems, or cut through Turnur/Thera if your ship fits.
- Gate camps in lowsec and nullsec (highsec kills are mostly ganks, so they're left out): with the
  layer on, the app looks at zKillboard's last hour every 5 minutes and counts kills within 300 km of
  a gate. A gate with 2+ kills in 30 minutes, or a kill by 4+ pilots in the last 15, gets a red warning
  mark. On your route it also gets a ring and a CAMP tag, and the route says whether the camp sits on a
  gate you'll use.
- Light years between any two systems, the jump range of each capital class at your skill level, and a
  jump path. Every stop shows whether you can dock there. With the same number of jumps, stops where
  you can dock win, then the shortest light years. Tick "only stop where I can dock" and the path never
  uses a system without a station, even if that costs a jump. "Other systems" on a stop lists what else
  is in range of both neighbours, and the one you pick stays pinned. NPC stations count by themselves;
  citadel access isn't public, so right-click a system to mark it dockable, or count a whole
  coalition's sovereignty as dockable.
- Save a route and open it later to check it again with live data, or copy it as text.
- The system card shows planets by type, moons, belts and every NPC station with its services (repair,
  fitting, cloning, reprocessing %, market, factory, lab, LP store and so on), plus when kills happen
  there: a weekday by hour heatmap from zKillboard in your time zone, who has been killing there and
  which gates see the most kills.
- Faction warfare: systems coloured by occupier, bigger dots the closer a system is to flipping, a white
  ring when it is vulnerable, and the most contested systems in the legend.
- Live Turnur/Thera links from EVE-Scout, Pochven C729 exit odds, sovereignty hub fights with ADM and
  vulnerability windows.
- Right-click a system (long-press on a phone) to set start or destination, avoid it, bookmark it in
  a colour, or show its jump range.

![Jump planning](assets/demo-jump.gif)

## Market

The Market tab next to the map works like the in-game market window. An item shows Jita, Amarr, Dodixie,
Rens and Hek side by side: lowest sell, highest buy, the margin, units traded per day and how much is on
offer near those prices, straight from ESI orders. Each hub gets a confidence rating (high, check, low) from
its trading days and ISK traded over 30 days, stock near the best price and how far today's prices are
from the 30-day average, with the reasons on hover. Below that: what buying at one hub and selling at
another earns (as a sell order or straight into buy orders, before taxes and hauling), then the order book
with jumps, quantity, price, location, range and expiry for the hub station or the whole region, and the
price history on its own tab. Search works in all four languages. There are lists for minerals, ice
products, moon materials, fuel blocks, planetary materials, gas, salvage and PLEX, a watchlist, and the
whole market tree; any list can compare two hubs. PLEX prices come from its cluster-wide market.

## Coalitions

Coalition names and their core alliances come from a short list in
[`data/coalitions.json`](data/coalitions.json). The app reads the latest copy from this repository every
time it refreshes, so a fix there reaches everyone without a new release. Every other alliance is placed
by who it actually fights alongside: if most of its kills over the last 90 days were shared with one
coalition, it joins that one (marked * in the list). Groups that fight together outside any listed
coalition show up on their own, named after their biggest alliance.

## Refresh

The app refreshes on its own when it opens and every 30 minutes, and there's a button for when you
don't want to wait. Everything happens on your PC, nothing goes through a server of mine: it talks
straight to ESI (`esi.evetech.net`), EVE-Scout (`api.eve-scout.com`), EVE Ref (`data.everef.net`),
zKillboard (`zkillboard.com`, gate camps only) and this repository, using the same network path as Chrome,
so your Windows proxy and certificates apply. The first run pulls about 220 MB of daily killmail archives
(90 days), which takes a few minutes. After that it only fetches the new days. Data lives in
`%APPDATA%\CatsEye` (about 50 MB), so the map still opens offline. The badge in the top right says how old
the map is: LIVE, then minutes or hours. If a download fails, for example during ESI's daily downtime at
11:00 UTC, the map keeps the last data and says what failed.

## Data

ESI (CCP), EVE-Scout (Turnur/Thera), EVE Ref (killmails), zKillboard (gate camps), Fuzzwork (hub price
summaries), CCP's image server (item icons), Electus Matari's Pochven entry manual (C729 candidates),
EVE University wiki (Pochven traits), CCP static data (map, names, NPC stations). The first coalition list
followed the null-sec coalition influence map on verite.space (curated by StarFleetCommander). Thanks to
all of them.

## Build

```
cd desktop-map
npm ci
npm run dist          # release/CatsEye-<version>.exe and -win.zip
```

Map data: `python3 tools/killers.py fetch CACHE`, then
`python3 tools/build_map.py --sde eve-online-static-data-latest-jsonl.zip --killers CACHE`.
`map.html` also opens straight in a browser.

## License

All rights reserved. You can download Cat's Eye, run it and read the code here. Changing it, copying
it into other projects or putting it up somewhere else needs permission from Enso Mighty. See
[LICENSE](LICENSE).

## Credits

Made by **Enso Mighty**. If it saves you a few jumps, ISK and in-game mail with bugs or ideas are welcome.

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. This is a fan-made tool, not
affiliated with or endorsed by CCP hf.
