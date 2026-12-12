# Cat's Eye

**See New Eden Differently.**

One map. Every route. Your entire New Eden.<br>
A free, comprehensive mapping and navigation platform for EVE Online. Built by a capsuleer, for capsuleers.

English · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

Cat's Eye puts the map, route planning, the risk along the way, capital jump planning, wormhole shortcuts and
market data in one place, and they work together. A route shows the gate camps and roaming gangs on it. A jump
path prefers systems where you can dock. Thera and Turnur offer the shorter way when there is one, and the five
trade hubs sit side by side before you haul.

| Web | Desktop app |
|---|---|
| **[catseye-eve.github.io/CatsEye](https://catseye-eve.github.io/CatsEye/)** | **[Latest release](../../releases/latest)** |
| Nothing to install. Killmail numbers are rebuilt every 3 hours. | Windows 10/11, macOS 13+ and Linux x64. Reads 90 days of killmails on your PC and opens offline. |

Login is optional: everything but My assets works without it. No server of mine, no personal data. If you do log in,
the token stays on your device and goes only to Fenris. Details in [Login](#login-optional) and [Privacy](#privacy).

![Demo](assets/demo.webp)

## In practice

Three trips as the map showed them on Wednesday 2 December 2026, around 08:55 EVE time. Each link opens the same
view with current data.

### Jita to Amamake

The shortest route was 12 jumps, and two of them went through Thera: in at signature SAI-210 in Faurent, warp to
JAO-735 inside Thera, out at QOF-456 in Eystur. The safer route, mostly highsec, was 27 jumps.
[Open this route](https://catseye-eve.github.io/CatsEye/#route=30000142-30002537).

Amamake had no camp up. Its system card still showed about 12 kills at that hour on a normal day, most of them
between 19 and 22 EVE time, and Saturday is the worst day. Scout it anyway.

<p><img src="assets/guide/route-en.webp" width="300" alt="Route from Jita to Amamake through Thera"> <img src="assets/guide/kills-en.webp" width="300" alt="When kills happen in Amamake"></p>

### A carrier from Jita to VFK-IV

A carrier can't jump out of highsec, so the plan begins with 6 gates to Aunenen. From there the fewest jumps are 2,
13.3 light years, with one stop that has no station. Station stops take 3 jumps and 13.5 light years, and you can
dock at every one. [Open this plan](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=cap&j=5) with
a carrier at Jump Drive Calibration V.

A jump freighter jumps straight out of Jita: 3 jumps and 22.9 light years through Aunenen and Iitanmadan.
[Open the jump freighter plan](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=jf&j=5).

### Mobile Depots from Jita to Amarr

Bought in Jita at 1,494,000 and listed as sell orders in Amarr, where 141 sell a day, they left 113.91M ISK after
fees. A jump freighter needs 6 jumps for that, so 18.99M a jump. A Deep Space Transport on highsec gates needs 34
jumps, about 3.35M a jump. The [guide](https://catseye-eve.github.io/CatsEye/guide-en.html#haul) explains how
the table counts it.

<img src="assets/guide/haul-en.webp" width="640" alt="Profit per jump for Mobile Depots from Jita to the other hubs">

## At a glance

| Area | What you get |
|---|---|
| [Map](#map) | Colours by security, sovereignty, coalitions, faction warfare, pilots on killmails, the last hour or CRAB beacons |
| [Wormhole chain](#wormhole-chain-alpha) | Alpha: a chain recorded from your jumps after login, signatures, statics, effect colours, lock, home and your own names, routes through the chain, sharing in a room, box select to lock or delete many at once, colour marks, reduced or critical mass and EOL or super EOL marks, an invisible snap grid |
| [Routes](#routes) | Shortest and safer routes, stops in the best order, avoid list by system, constellation, region or security, Turnur/Thera shortcuts, Thera as a destination |
| [Gate camps](#gate-camps) | zKillboard's live kill feed: camped gates in low and null, ganks in highsec, red where it is happening now, alerts for your bookmarks |
| [Live kills](#live-kills-and-fights) | Every player kill of the last hour on the map, fights as they happen with both sides, roaming gangs drawn along their path, a warning when one is near your route |
| [Tracking](#tracking-and-discord-alerts) | Characters, corporations and alliances you follow: where they show up on killmails, alerts in the browser, the app or your Discord channel |
| [Local intel](#local-intel) | Paste local: pilots grouped by alliance and corporation with their logos, where those groups kill most, and who flies Lancers or kills jump freighters, with links to those killmails and a link to share the result |
| [Fight analysis](#fight-analysis) | Your own game logs read on your device: damage both ways, DPS, who tackled whom, weapons, hit quality, reps |
| [D-scan intel](#d-scan-intel) | Paste a d-scan: ships with their pictures by distance band and hull class, with the game's class icons, warnings for capitals, bubble, cyno and covert ships, and a link that shows the same summary to whoever opens it |
| [Capital jumps](#capital-jumps) | Light years, range per class and skill, a jump path that prefers stations |
| [System card](#system-card) | Planets, NPC stations, services, mission agents, when kills happen, sovereignty indices, links to Dotlan, zKillboard and EveWho |
| [Agent Finder](#agent-finder) | Agents by level, faction and division, nearest first, with the count on the map, where to spend LP, and the nearest NPC station of each faction |
| [Faction warfare](#faction-warfare) | Occupiers, fights happening now, victory point changes, warzone totals and militia corporations, pirate insurgencies |
| [Market](#market) | Market overview with 24-hour movers at the Jita sell price, intraday surges, volume spikes, a mineral index, ISK supply and a heatmap of Jita's market, five hubs side by side, order book, history, margins after fees, profit per jump |
| [My assets](#my-assets-and-transactions) | With login: net worth with a daily trend and allocation, assets by item or location at Fenris average prices with sell orders and buy order escrow, items in Asset Safety grouped at the top, market transactions by item and day, a map layer with the value per system and a box for wormhole assets, and a Contracts page |
| [Drawing](#drawing-together) | Pen tools on the map and encrypted shared rooms for FCs |
| [Login (optional)](#login-optional) | Location, ship, skills, jump fatigue, killmails, market orders, assets, wallet and contracts read from your character, routes sent to the in-game autopilot. Everything but My assets works without it |
| [Guide](https://catseye-eve.github.io/CatsEye/guide-en.html) | Every part step by step with real examples. The **?** button at the top of the map opens it |

Languages: English, Korean, Russian, Japanese, German, Spanish, French. The page opens in your browser's
language when it is one of the seven, otherwise in English; the globe menu switches it.

**Settings** (the gear at the top) holds the color theme and what to show. **Color theme**: Graphite by default, Classic, the cyan look of earlier
versions, or Light, a pale theme for daytime. The accent can follow one of the four empire factions. Color blind mode shows good and bad in blue
and red, and security as blue (highsec), orange (lowsec) and purple (null). Text size (Large, Larger)
enlarges the panel text and the names on the map. **Important Names** sets a separate language for system, region,
item and ship names, such as a Korean screen with English names; search accepts both. **Invert mouse wheel zoom**
flips the wheel direction.

**Show on screen**, in the same window, turns off the map modes, layers and windows you don't use, one by one.
**Simple** keeps Security, Sovereignty, Route and the legend; **Show all** brings everything back. A part that is
off also stops its downloads: with Thera, Turnur and the wormhole window off, EVE-Scout is not asked; with FW off,
the FW statistics, militia rankings and insurgency status are not requested, and FW alerts and the FW rows of the
system card stop too; with Coalitions and Sovereignty both off, the coalition list stays on the server. The choice
is saved on this device only.

**Layout.** On a screen 861 pixels wide or more, the map view (modes, layers, legend) has its own panel on the
left and the tools on the right show one window at a time. Either panel closes to give the map the room, and a
button on the map brings it back. Phones keep the single panel under the map.

## Map

| Mode | Colour shows |
|---|---|
| Security | Security status |
| Sovereignty | The holding alliance |
| Coalitions | Coalition territory, one label per stretch of land |
| 7d / 90d kills | Distinct pilots on killmails |
| Last hour | Ship kills, NPC kills or jumps (ESI), or CRAB beacons: where a CONCORD Rogue Analysis Beacon was destroyed on killmails over 7 days, bright ring for the live feed's last hour |
| FW | Occupying faction |
| Bookmarks | Your own colours and notes |

Busy systems get bigger, redder circles. A small scale on the map gives the real numbers, and the
legend lists the busiest systems. In sovereignty and coalition mode a click on a legend row hides that
colour; one button brings them all back.

Layers: gate camps and ganks, Thera and Turnur links (EVE-Scout, live), sovereignty hub fights
(ADM, vulnerability window), Pochven C729 exit odds.

| Control | Action |
|---|---|
| Right-click a system (long press on a phone) | Start, destination, stop, avoid the system, its constellation or region, bookmark colour, jump range, mark dockable |
| Right-click a square in a route's row | The same menu for that system |
| Right-click empty space | Route, view, drawing, layers and data |
| `+` `−` `All` `Jita` | Zoom, whole map, Jita in the middle |
| `Clear route` `Clear drawing` | Shown when there is a route or a drawing to remove |
| Pen | Drawing tools |
| Buttons at the top of the right panel | Pick the window. On a wide screen the panel shows one at a time and × closes it. On a phone the button scrolls to the window, folds one already in view, and the last button folds all |
| `‹` on the left panel, `Tools` on the map | Close the map panel, bring the tools back (wide screens) |
| Window headers | Stay at the top of the panel while you scroll, so a long route folds from anywhere |
| The panel's left edge | Drag to resize, double-click for the default width. Wide and ultrawide screens start wider |
| `/` | Puts the cursor in the search box (the item search on the Market tab) |
| `?` | Keyboard and mouse list |

## Routes

- Type the start and the destination in the route window, or right-click a system on the map.
- Shortest and safer routes side by side. The safer route counts every lowsec, nullsec or wormhole
  system it enters as 10,000 jumps, so it only goes there when nothing else connects.
- Each route is drawn as a row of squares, one per system from start to goal in its security colour. A bar
  marks a wormhole step, a red ring a camped system, and a square opens that system.
- **Stops**: up to 20 systems between start and destination, typed in the Via box or added with right-click → Add as stop.
  The route visits them in the listed order; ↑ moves one up, × removes it. **Best order** reorders them for the fewest
  jumps (exact up to 12 stops, a close approximation above). The map numbers them, and the squares of a stop are outlined.
- Avoid list, kept on your device: single systems, whole constellations or regions (right-click → Avoid in routes: with the
  constellation or region name), and all lowsec or all nullsec with one switch each. Clear all empties it.
- Turnur and Thera links that fit your ship size can be used as shortcuts. Every wormhole step shows the
  signature to warp to: the entrance, the exit inside Thera and the arrival side. Copy as text keeps them.
- **To Thera** sets Thera as the destination. The route ends at the nearest entrance that fits your
  ship and shows the entrance system, the signature to warp to, the hole type, time left and the
  signature on the Thera side.
- **From Thera** starts the route in Thera instead. It leaves through the exit that gets closest to the
  destination and shows the signature to warp to inside Thera and the one you land on. Swap turns one
  into the other.
- Save a route and open it later to check it again with live data, or copy it as text. **Copy link** gives an
  address that opens the same route for anyone who clicks it; the system card has one for a single system.
- The link carries the stops, jump ship, JDC, wormhole size and avoided systems. Systems a link avoids count for that
  route only until you add them to your own list. Copy as text ends with the same link.

Under each route, *Systems on the route* lists every system with ESI's ship and capsule kills of the last hour and a link to its zKillboard page.

## Wormhole chain (alpha)

The Chain tab is in alpha testing: its screen and storage may change, so keep important chains with Export.

| Item | Content |
|---|---|
| Auto record | With login, the location of each online character is read every 10 seconds. A jump that is not through a stargate adds the system and the wormhole link to the chain |
| By hand | Search a system and add it, then Link to… from the right-click menu (long press on a phone). Six digits are enough for a wormhole: 105443 is J105443 |
| Systems | Class, effect in its own colour, statics, recent kills and jumps. Hover the effect square for its numbers. Rename (J213429 can be "Cat House"), Home, Lock and a colour mark that gives the box a glow: blue safe, green friendly, yellow caution, red danger, violet other. A locked system stays put, survives expiry and Clear all, and cannot be deleted |
| Signatures | Paste the probe scanner list; pasting again removes the ones that are gone |
| Links | Wormhole type with the system's statics first, ship size, mass and lifetime, also from the right-click menu. The line shows Reduced or Critical mass and EOL (under 4 hours) or S-EOL (under 1 hour, the line blinks) with the time left. A bubble on the hole in either system is marked from the same menu and shows as a red ring at that end. Lines turn at right angles: a system's links leave along one trunk and branch off to each system, and a click or right-click on a link's own branch, or near it, takes that link |
| Several at once | Drag on the empty board to pick the systems in the box; Shift or Ctrl (Cmd on a Mac) with a click adds or removes one, Ctrl+A picks all. Drag one of them to move them together. The right-click menu locks, unlocks, colour-marks or deletes them all; Delete removes them, and Ctrl+Z or Undo in the message brings back what was deleted or cleared |
| View | Ctrl+wheel or pinch to zoom, Fit for the whole chain. Pan by dragging with the right or middle button, or with Space held; on a phone, drag with one finger and long-press empty space to box-select. Systems snap to an invisible 24 px grid so rows and columns line up (Alt while dragging places freely). Tall screens such as phones lay the chain out from top to bottom, with details in a sheet at the bottom |
| Map | With the Chain layer on, routes go through the chain where the link's ship size allows, and chain exits get a double ring |
| Share in room | In a shared room, members who switch it on merge their chains. The latest change to a system or link wins; each device keeps its own layout |

The chain is saved on your device. With Share in room on it crosses the public relay encrypted with the room
code, as drawings do. Statics come from anoik.is.

## Gate camps

| Item | Rule |
|---|---|
| Checked | Every lowsec and nullsec system, from zKillboard's live feed (R2Z2): new kills arrive within seconds, and on open the past hour is read newest first. Paused while the page is in the background, unless bookmark alerts are on |
| Counted | zKillboard kills from the last hour within 300 km of a stargate |
| Red | 2+ kills on one gate in 30 minutes, or a kill by 4+ pilots in the last 15. Shown across the whole map |
| Amber | Any gate kill in the last hour. Shown when zoomed in, on your route and for the selected system |
| On your route | A ring, a CAMP tag, and whether the camp sits on a gate you will use |
| Usual danger | Kills usually seen on this weekday within an hour of now: last month's kills spread by zKillboard's weekday and hour activity. Shown even when no camp is up |

Highsec shows ganks instead, from the same feed:

| Item | Rule |
|---|---|
| Counted | Kills zKillboard labels as ganked, and kills whose attacker CONCORD destroyed in the same system within 5 minutes (the label can arrive later than the feed) |
| Red | A gank in the last 15 minutes, or 2+ in 30. Shown across the whole map |
| Amber | Any gank in the last hour. Shown when zoomed in, on your route and for the selected system |
| Mark | A scope instead of the camp triangle; on your route a ring and a GANK tag |
| System card | Each gank with ship, ISK lost, attackers and time, linked to the killmail |

**Bookmark alerts** are switched on in the Bookmarks window. Cat's Eye then alerts you once when a bookmarked low or null
system turns red for a gate camp, or a highsec one for a gank. It works while the page or the app is open and keeps
reading the feed in a background tab. Without browser permission the alert shows on the page only. Clicking it opens
that system. The desktop app also flashes its taskbar or Dock icon.

## Live kills and fights

The Live kills layer reads zKillboard's live feed for all of New Eden. The last hour's kills are dots on the map,
larger for more ISK lost, and a new kill sends a ring out from its system.

Turning the layer on opens the Live kills window; *Reading the map* at its top explains the marks. A fight's tag is a small table above its ring: the system name on top, then one row per side, such as "Team A · 34 pilots · 9 lost · 1.4B" over "Team B · 21 pilots · 6 lost · 3.2B". Click the table for the fight details. The rows give the pilots of each side, the ships that side lost and what they were worth. A gang that runs into a fight and has no kill after it is shown as the fight only. A line on an unfolded fight names the side that destroyed more, such as "Team B: 9 destroyed, 6 lost". The Live kills window lists each fight on one line; click it to unfold. Unfolded, and in the card beside a system, you get each side's pilots, ships lost and ISK lost side by side. A gang's tag gives its pilots ("Gang of 5", or "Solo"). Click a system with kills in the last hour and a card opens beside it with the fight there, the latest five kills and the gangs that passed through; on a phone it sits at the bottom of the map. A system with a fight or a roaming gang opens the Live kills window at that fight or gang, unfolded. Corporations and alliances show their ticker first, `[TICK] Name`. Next to the system name the label shows the ticker of the sov holder, or the security status in lowsec. A fight where CONCORD destroyed at least half the ships is labelled Gank instead of Fight, and a fight above 100B destroyed sparkles in a gold border.

| Part | Rule |
|---|---|
| Fight | Six or more ships lost in one system with no gap over 10 minutes and losses on both sides; one-sided losses need 15 ships. Sides are split by who shot whom. A fight in progress gets a red ring and, for each side, its pilots and the ships it lost. A fight longer than an hour still counts from its first kill, up to 6 hours |
| Fight details | Alliances and corporations on each side, pilots, ships and ISK lost, and the zKill battle report |
| Roaming gang | Kills within 45 minutes that share two pilots (one, when both kills had at most two attackers) join one gang. A gang with kills in two or more systems is drawn as a path with an arrow; up to 10 that moved in the last 30 minutes |
| Route warning | A gang on your route or within 3 jumps of it adds a red line to the route window |
| Big kills | Kills over 1B ISK in their own tab; over 20B ISK they also stay in the alert list for 5 minutes |
| Big fight alert | Optional: fights over a ship count (10 to 200) or an ISK value (5B to 300B) you pick, 30 ships or 20B ISK by default |

## Tracking and Discord alerts

Type the full name of a character, corporation or alliance into the Tracking window, or press Track next to a name
in the fight and gang lists. Up to 50. Their kills and losses from the last 24 hours collect in the list, and the
map links the systems they passed with a line in that name's colour; the colour square next to the name changes it. Only killmails are known: not whether someone is online or
where they are now.

Alerts for bookmarks, tracking and big fights can also go to a Discord channel:

1. In Discord, open the channel's settings (Edit Channel), then Integrations → Webhooks → New Webhook, and press
   Copy Webhook URL. This needs the Manage Webhooks permission on that server.
2. In Cat's Eye, open Discord alerts under the Tracking window, paste the URL and press Test.

Your device posts the alerts itself while the page or app is open, and the URL stays on your device. Anyone who
has the URL can post to that channel, so keep it private.

## Local intel

Select the whole local member list in the game and copy it (Ctrl+A, Ctrl+C), paste it into Local intel on the Utility
tab and press Check. Chat logs work too: the speaker names are picked out.

| Item | Content |
|---|---|
| Groups | By alliance, or by corporation when there is none, largest first. NPC corporations share one line. Each line carries the alliance or corporation logo |
| Kills most in | For the three largest groups, the five systems with the most recent kills in zKillboard's stats. A click opens the system on the map |
| Camps and ganks | How many of these pilots are on gate camp or gank killmails from the last hour, while Camps & ganks is on |
| Lancers and jump freighter kills | Optional, a button under the groups: zKillboard's all-time stats for up to 60 pilots, one every 1.5 seconds. Lists who flies or has lost a Lancer Dreadnought and how many jump freighters each has destroyed, Lancer pilots first. The jump freighter tag and the numbers after it open the latest killmails on zKillboard |
| Copy link | Puts the names in a link: whoever opens it gets the same check on their own screen |

Names go to Fenris's ESI to look up their affiliation; the Lancer and jump freighter check sends character IDs to zKillboard.
Logos come from the CCP image server (images.evetech.net). Nothing is stored. Up to 2,000 names at a time.

## Fight analysis

The client writes every combat message to a game log in Documents\EVE\logs\Gamelogs, one file per session named
date_time_characterID.txt. Open those files in Fight analysis on the Utility tab, or drop them on it. Several files at
once are fine, from different characters too.

| Item | Content |
|---|---|
| Fights | Combat lines with no gap of two minutes or more, newest first, in the system of the last jump or undock before them. Fights with players only by default |
| Numbers | Damage dealt and taken, average and peak DPS (5-second bins), biggest hit, hit rate |
| Timeline | Damage dealt above the line, taken below, 5 seconds per bar |
| Opponents | Pilot, ticker and ship, damage both ways, who scrammed, pointed, jammed or neuted whom |
| Weapons | Your weapons with damage, hit rate and hit quality from Wrecks to Grazes and misses, and the weapons that hit you |
| Support | Remote repairs received and given by layer, capacitor lost to neuts and nos |
| Links | The system on the map, and zKillboard's related kills for that system and hour |

The files are read in the browser or the app on your device. Nothing is uploaded and nothing is saved; closing the
page forgets them. Logs from the English, Korean, Russian, Japanese, German, Spanish and French clients all work.

## D-scan intel

The Utility tab next to Map and Market holds D-scan intel, Local intel and Fight analysis. Copy the d-scan window
in the game (Ctrl+A, Ctrl+C) and paste it into D-scan intel; the summary appears as you paste.

| Item | Content |
|---|---|
| By distance | The default view. Six bands: within 500 km, 500–10,000 km (on grid), within 1 AU, 1–5 AU, 5–14.3 AU and no distance shown, each with its hull classes, counts, ship names and a picture of each ship. On wide windows the bands spread over several columns |
| By hull class | Ships grouped by hull class, largest group first, with an on-grid column for ships within 10,000 km |
| Class icons | The class brackets of the game overview, frigate to titan, before each hull class |
| Warnings | A line at the top for capitals, bubble ships (dictors, HICs), cyno ships (force recons, black ops) and covert ships (bombers, covert ops) |
| Other objects | Everything that is not a ship, counted under the list |
| Lines without a type ID | A line with only a ship name and a distance, such as "Nighthawk 133km", or a row copied from the overview, is read by the ship name in any of the seven client languages |

Copy link packs the summary into the part of the address after #, which browsers do not send to any server: whoever opens the link sees the same bands and counts, marked with the time it was taken. Otherwise the paste is read on your device only and is sent nowhere. Ship pictures come from the CCP image server (images.evetech.net).

## Capital jumps

Light years between any two systems, and the range of each class at your Jump Drive Calibration level.

| Class | Base | JDC V |
|---|---|---|
| Dreadnought, Carrier, Force Auxiliary | 3.5 ly | 7.0 ly |
| Command Carrier | 3.75 ly | 7.5 ly |
| Lancer Dreadnought | 4.0 ly | 8.0 ly |
| Supercarrier, Titan | 3.0 ly | 6.0 ly |
| Black Ops | 4.0 ly | 8.0 ly |
| Jump Freighter, Rorqual | 5.0 ly | 10.0 ly |

There are two jump routes. Fewest jumps takes the fewest jumps, then the fewest stops where you can't
dock, then the fewest light years. Station stops docks at every stop even if that costs jumps; where
stations alone can't reach, it keeps the stops without one to the fewest possible. The stop list and the
map follow the one you pick. Every stop shows its NPC stations. Stops set in the route window apply here too: each leg
runs to the next stop, and a stop in highsec or Pochven, where no jump can land, is named in the window.

| Option | Effect |
|---|---|
| Fewest jumps / Station stops | Which route the stop list and the map show; the other stays on the map as a faint line. Until you pick one: Station stops for a jump freighter, Fewest jumps for other ships |
| Skip Lancer stops | Avoids stops where a Lancer Dreadnought was on a killmail in the last 30 days (the "Lancer N" tag) |
| Other systems | Swaps a stop for another system in range of both neighbours; the pick stays pinned |
| Dockable | NPC stations count by themselves. Citadel access isn't public: mark a system dockable, or count one coalition's sovereignty |
| Launch system | Start in Pochven or Zarzakh, or in highsec with any ship but a jump freighter: the route first gates to a system where the drive starts, the one with the fewest jumps among those at most 5 gates past the nearest; Other launch systems compares gates and jumps for the rest. Gate camps and busy low/null systems on the gate leg get a warning tag; the pick does not change |
| Gate in, then one jump | The systems one jump from the first stop or the destination, fewest gates first, with how many of those gates lead into lowsec or null and the same warnings. A jump freighter in highsec gets the highsec systems it can reach through highsec gates only; it can also jump straight out of highsec. From lowsec or null the list appears when the target is 2 or more jumps away. **Jump from here** makes one the launch system |
| E-cyno check | A lowsec or null system measured against every system on the gate routes; the ones beyond your jump range are listed with their distance |

![Jump planning](assets/demo-jump.webp)

## System card

| Part | Content |
|---|---|
| Facilities | Planets by type, moons, belts |
| NPC stations | Services (repair, fitting, cloning, reprocessing %, market, factory, lab, LP store and more) and mission agents: security L1 to L5 with counts, distribution and mining |
| Activity | Last hour, distinct pilots on killmails over 7 and 90 days, jumps to the trade hubs, CRAB beacons destroyed and who runs them |
| Sovereignty | Holder and ADM. Click ADM for the military, industry and strategic index, the day the claim began and whether it is the alliance capital |
| Kill times | Weekday by hour heatmap from zKillboard in EVE time, the alliances and corporations doing the killing, the gates with the most kills |
| Links | Alliance, corporation and place names open zKillboard. Dotlan and EveWho next to the sovereignty holder; the Other tools row at the bottom: Dotlan system, Dotlan region map, zKillboard |
| Faction warfare | Occupier, status, contest % and its change since the previous update, frontline class, militia fights in the last hour, insurgency stages |
| Lancers | Killmails with a Lancer Dreadnought in the last 30 days (lowsec and nullsec) |

Facilities and kill times fold from their headers and stay folded.

## Agent Finder

Pick a division (security, distribution, mining), a level, a faction or corporation and highsec,
lowsec or nullsec. The card lists the NPC stations with those agents, sorted by jumps from the
selected system, and marks them with violet diamonds on the map, each labelled with the matching agents in
that system (L4 ×3). An LP tag means the agent's corporation
has its LP store in the same station; the "LP stores" division lists where a corporation's LP can be
spent. The "NPC stations" division finds NPC stations whatever their agents; with Faction on Any the nearest
station of each faction comes first, one line per faction (set Security to Any for pirate factions). Basic
agents only: storyline, FW and event agents are not included. The Agents button under Layers turns the
diamonds on and off.

## Faction warfare

Systems take the occupier's colour. The dot grows as a system gets closer to flipping, and vulnerable
systems get a white ring. The Faction warfare window lists the most contested systems. The system card names the class
by stargates: Frontline (an enemy system one jump away), Command Operations (one jump from a friendly
frontline) or Rearguard.

FW and Insurgencies are two buttons in the top bar, and either one opens the Faction warfare window. The switch at its top does the same; the legend keeps only the colour key.

| Part | What it shows |
|---|---|
| Fighting now | zKillboard kills with an enlisted militia pilot on either side: a red ring within 15 minutes, a dashed amber ring within the hour. The system card lists the kills, losses by faction and the latest killmails. |
| Victory point changes | ESI updates occupancy every 30 minutes. A triangle marks systems whose victory points moved more than 0.1% since the previous update (▲ in the attacker's colour, ▼ in the defender's). |
| Warzone totals | Systems, pilots, and kills and victory points for yesterday or the last 7 days, per faction. ESI counts them once a day. |
| Militia corporations | The top 5 corporations by kills and by victory points. |
| Insurgencies | The Angel Cartel and Guristas Pirates insurgencies. Corruption stage: size and shade of the purple dot. Suppression stage: light blue ring. Forward Operating Base: diamond. The number of systems at 100% corruption and at 100% suppression is shown against the victory threshold. |

With bookmark alerts on, FW systems also alert on a militia kill in the last 15 minutes and when they turn vulnerable.
Insurgency data comes from Fenris's insurgency status on eveonline.com. Browsers cannot read that address directly, so
the web version takes it every 3 hours with the site build and the desktop app on refresh.

## Market

The Market tab next to the map covers Jita, Amarr, Dodixie, Rens and Hek.

| Part | Content |
|---|---|
| Market overview | The first screen of the Market tab. The subtitle gives the time of the Jita prices and the last day of the daily history. Cards for the day: top movers among items trading 5B ISK a day or more (over 24 hours by the Jita 4-4 sell price at each web build against the build a day before; over 7 days by the average trade price, each checked against the trades behind it and the Jita order book); intraday surge (The Forge order book compared between two web builds 1 to 12 hours apart: items that filled 2B ISK or more over 5 or more orders, at least 5 times their usual share for those hours, with the side that was filled); volume spikes (with 1 day selected, units traded that day against the median of the 7 days before; with 7 days, the last week against the median week of the three before); PLEX, Large Skill Injector and Skill Extractor at the sell price of the last web build. Slower indicators: ISK supply with faucets and sinks from Fenris's Monthly Economic Report, about a month behind, and an index of the 8 minerals in The Forge with 90 days of history. The heatmap runs full width at the bottom, coloured by the same 24-hour or 7-day change. Narrower screens use two columns, phones one, starting with the intraday surge |
| Heatmap | The items with the most ISK traded in The Forge, by sector; tile size by ISK traded a day, taken as a square root so a few giants cannot fill it; green up and red down over 1 or 7 days, rebuilt daily from ESI history; a tile opens the item |
| Hubs | Sell, buy, margin, 7-day traded average, units per day, stock near the best price and a confidence rating, hub by hub |
| Hub to hub | What buying at one hub and selling at another earns, as a sell order or into buy orders, before hauling |
| Profit per jump | One load to each other hub in a Blockade Runner, Deep Space Transport, Freighter or Jump Freighter: jumps by gates (shortest or highsec only), through Thera and Turnur or by jump drive, then units, profit and how full the hold is |
| Order book | Buy orders on the left, sell orders on the right, 10 each with more on request, bars for the cumulative quantity; a row opens jumps, location, range and expiry. With login, your own orders are outlined and tagged Mine |
| Price history | Daily average with the day's high and low, volume, and a table |

![Market](assets/demo-market.webp)

Sell and buy are what 2% of a day's units (at least one) would fetch, walked through the order book. A
single small order at the top no longer sets the price: past a 1% difference the price is marked "by
volume", and the raw top order stays in the order book. A "!" marks a quote far from the last week's real
trades; when only troll orders are left, the margin is not shown.

Profit per jump buys the start hub's sell orders, cheapest first, for as long as they still earn at the other
hub. There the load goes into buy orders, or out as a sell order: no more than a day's units, at no more than
the median daily high of the last 7 days. Fees follow the fee settings. Jump freighter fuel, jump fatigue and
the risk on the way are not counted.

Lists for minerals, ice products, moon materials, fuel blocks, planetary materials, gas, salvage and PLEX,
a watchlist and the whole market tree; any list can compare two hubs. Search works in all seven
languages. PLEX prices come from its cluster-wide market.

Margins take fees off, as the in-game skill text gives them. Defaults: Accounting 5, Broker Relations 5. With the EVE login the levels come from your character; Load my skills in Fees reads them again.

| Fee | Rule |
|---|---|
| Sales tax | 7.5% × (1 − 0.11 × Accounting) |
| NPC broker fee | 3% − 0.3% × Broker Relations − 0.03% × faction standing − 0.02% × corporation standing |
| Player structure | The owner's rate plus 0.5% SCC; skills and standings don't apply |

Relisting costs and the 100 ISK minimum per order are not counted. The confidence rating comes from
trading days and ISK traded over 30 days, stock near the best price and how far prices sit from the
30-day average, with the reasons on hover.

## My assets and transactions

With the EVE login the Market tab adds My assets and Transactions. They need asset, wallet and structure-name
access, which Fenris asks for separately the first time you open one of them, once per character.

| Part | Content |
|---|---|
| Net worth | Item value plus wallet balances and the market escrow held by buy orders, with the change since the last daily record |
| Trend | One point for each day My assets is opened, kept on this device only; 7, 30 or 90 days |
| Allocation | A bar and legend by market group, location or character, up to eight slices |
| By item | The same item added up over every location: quantity, unit price, value, share and the places it sits in. Items listed on sell orders count too, tagged sell order |
| By location | The assets of every logged-in character, grouped by station, structure or system, highest value first. Values use Fenris average prices, the same basis as the estimate in the game's asset window; blueprint copies count as 0. Items inside containers and ships count where those sit. Search by item or place name; a system opens on the map. Items in Asset Safety come first as their own group, with a Show only these filter; ESI does not give their original structure or the time left |
| Transactions | 7 or 30 days of market buys and sells (ESI keeps about 30): sold, bought, net and wallet balance, daily bars, a By item tab with average buy and sell prices and the realized margin, and a Trades tab grouped by day. Contracts have their own page |
| Contracts | The contracts your characters put up, were assigned or accepted in the last 30 days: type, status, price or reward and collateral, the other party, place (start and end for couriers) and time left. Active and Finished tabs, a filter by type and character, tiles for ISK asked on your open ones and collateral in transit. A row opens to what the contract holds. The contract permission is asked from this page, once per character |
| My assets layer | A square on every system with assets, sized by value and labelled like 12.3B: gold below 1B, blue from 1B, sparkling gold from 100B and a larger rainbow with a neon glow from 1T. The system card shows the amount, and a click narrows My assets to that system. Assets in wormholes and Thera go in a Wormhole assets box in the empty space by the Jove regions |

Assets in a structure your character cannot dock at show as a structure without a name. Sell orders and escrow
come from your market orders, read with the permission the login already has. The game server refreshes the asset
list once an hour, so Refresh before then shows when the next update comes. Everything is read from Fenris's ESI on
your device and stays there.

## Drawing together

The pen under the zoom buttons opens drawing tools: pen, line, arrow, circle, rectangle, triangle, text, eraser,
colours, undo, hide and clear. Lines and arrows snap to systems. The circle wraps the box you drag, so every system
in the box ends up inside it, and rectangles and triangles follow the same box. Drawings stay in place when you pan or zoom.
They are saved on your device.

| Shared room | Detail |
|---|---|
| Open | The shared room icon at the top, the room button in the drawing tools (pen), or the right-click menu. In a room the icon shows how many are in it |
| Join | Room code or link |
| Relay | Public MQTT (broker.emqx.io, then broker.hivemq.com), or your alliance's own `wss://` relay |
| Encryption | AES-GCM with a key made from the room code; the topic is a hash of the code |
| Stored on the relay | Nothing. A pilot who joins later gets the drawings from someone in the room |

Anyone with the code can join. Outside a room no drawing is sent.

## Coalitions

Coalition names and colours come from [`data/coalitions.json`](data/coalitions.json). Core alliances are
matched every day to the [verite.space](https://www.verite.space/) coalition influence map: the site build reads the
colour under each system an alliance holds, and an alliance with at least 3 systems joins the coalition whose colour
covers 60% of them. Alliances that map shows as neutral are left out of every coalition. The app reads the latest
list on every refresh, so a fix reaches everyone without a new release. Every other alliance is placed by who it fights alongside: if at least 30% of its kills
over 90 days were shared with one coalition, with a clear lead over the others, it joins that one
(marked * in the list). Groups that fight together outside the list show up on their own, named after
their biggest alliance.

## Banners and notices

Banners sit under the right panel, and at the bottom of the screen on phones. Corporations and alliances,
EVE websites, YouTube channels and streams are all welcome.
With several, a random one comes first and the others follow in list order every 8 seconds; swipe or use the
dots to move on. To have a banner shown, send a 1200 × 200 picture (PNG, JPG, WebP or GIF) with a link or an
in-game channel to evecatseye@gmail.com.

Notices about Cat's Eye itself, release notes for example, show in the lower left corner of the map. On phones
they start as a tab above the legend. Collapse folds them into a tab in the same corner, and they stay folded on that device until a new notice arrives.
Under the notice, Patch notes lists every version, and Report a bug or send feedback mails the developer: log in
with EVE and write at least 10 characters. The report carries your character name and ID, the Cat's Eye version,
the page language, web or app and the browser, and goes through Web3Forms to evecatseye@gmail.com. Without a
login, or when sending fails, the same text opens in your mail app. Showing or clicking a banner or a notice is not recorded anywhere, and
links open without telling the other site where you came from.

## Login (optional)

Login is optional. Every feature but My assets works the same without it: logging in only fills in what you would otherwise
type or pick yourself. The EVE login button at the top opens Fenris's own login page, where you choose the character.

| With login | Without login |
|---|---|
| Your system on the map and as the route start, alerts within 3 jumps of you (while the character is online) | Type the start; alerts count from the route start |
| The current ship sets the ship class of the jump route | Pick the ship class |
| Jump Drive Calibration level from your skills | Pick the level |
| Accounting and Broker Relations levels for fees from your skills | Pick the levels in Fees |
| Jump fatigue time left | Type the time left as h:mm |
| A route sent to the in-game autopilot as waypoints, or one system from the right-click menu | Copy the route as text |
| Your recent kills and losses next to Fight analysis, matched to each fight | Game logs and zKillboard |
| My orders on the Market tab with your orders from the game: first, or undercut and by how much, with an alert you can turn off. Your orders are also marked in the order book, and My assets counts items on sell orders and buy order escrow | Enter your price on an item page (up to 50, kept on this device) |
| My assets, Transactions, Contracts and the My assets layer (asset, wallet, structure-name and contract permissions, asked only when you open them) | The asset and wallet windows in the game |
| Load my standings in Fees: standings toward each hub owner's corporation and faction for the broker fee (the standings permission is asked only from this button) | Type the standings in Fees |

Fenris asks you to approve eight permissions, listed in the login window: location, online status, current ship,
skills, jump fatigue, waypoints, your killmails and your market orders. Standings are asked separately, only when you
press Load my standings in Fees, assets, wallet and structure names only when you open My assets or Transactions, and contracts only from the Contracts page.
Nothing for mail, contacts or corporations. More than one character can be added; one is active at a time.

There is no server of mine in between. The refresh token is stored in this browser or app only, the short-lived
access token stays in memory, and every request goes from your device to Fenris: login.eveonline.com,
esi.evetech.net, and images.evetech.net for the portrait. Location is read only while the character is online and
the page is visible, or every 10 seconds also in the background while Auto record is on in the Chain tab; never more
often than ESI's cache allows. The desktop app opens the login page in a window of
its own that keeps no cookies. Log out removes the character and revokes its token at Fenris; the link at the bottom
of the window opens Fenris's list of authorized apps, where access can be removed as well.

## Privacy

| Goes to | What | When |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, this repository | Requests for public game data | On open and on refresh |
| ESI (Fenris) | Character names pasted into Local intel | Only when you press Check |
| zKillboard | Character IDs from Local intel, up to 60 | Only when you press the Lancer and jump freighter check |
| Fenris eveonline.com | Request for the pirate insurgency status | Desktop app only, on open and on refresh. The web version uses the copy taken at site build |
| Public MQTT relay | One random number every 30 seconds for the online counter, and every 3 minutes the same number with the page language, the Cat's Eye version and web or app | While the page is open; click the counter to switch it off |
| Public MQTT relay | Your drawings, encrypted | Only while you are in a shared room |
| Public MQTT relay | Your chain, encrypted: systems, links, signatures and the names you gave | Only while Share in room is on in a shared room |
| CCP image server (images.evetech.net) | Requests for ship pictures and alliance and corporation logos | When D-scan intel or Local intel shows results |
| GitHub (raw.githubusercontent.com), or this site when that fails | A request for the list of banners and notices, and their pictures | On open and every 15 minutes |
| This site (GitHub Pages) | A request for the patch notes file | The first time you open Patch notes |
| This site (GitHub Pages) | A request for the market heatmap file | When the Market tab opens |
| ESI (Fenris) | Names typed into Tracking, to look up their ID | Only when you press Track |
| Your Discord webhook | Alert text: title, system and a link | Only after you paste your own webhook URL, while the page or app is open |
| Web3Forms (api.web3forms.com), mailed to evecatseye@gmail.com | Your report, its type, character name and ID, Cat's Eye version, page language, web or app, browser | Only when you press Send under Report a bug |
| Nowhere | Game logs opened in Fight analysis, d-scan pastes, the daily net worth totals of My assets | Read and kept on your device only |
| Fenris (login.eveonline.com, esi.evetech.net) | Login, then the character data you allowed: see [Login](#login-optional) | Only after you log in |

Settings, bookmarks, saved routes, drawings and the chain stay on your device. The web version also keeps its
program files and the last data in the browser, so a return visit downloads only what changed and the page
opens without a network.

## Download and refresh

| | Web | Desktop app |
|---|---|---|
| Killmail numbers | Rebuilt every 3 hours | Read on your PC, 90 days. First run about 220 MB and a few minutes, then only new days |
| Live data | On open, then every 5 minutes as each source allows (Thera and Turnur every 5 minutes, ESI hourly), and a refresh button | The same, plus killmails every 30 minutes |
| Offline | Opens with the data of the last visit; on a slow connection the stored page shows after 4 seconds | Opens with the last data, about 50 MB (`%APPDATA%\CatsEye`, `~/Library/Application Support/CatsEye` on macOS, `~/.config/CatsEye` on Linux) |
| Install | Browser menu → Install app, or Add to Home Screen on a phone | Portable exe, dmg, deb or AppImage |
| Network | Your browser | The same path as Chrome, so the system proxy and certificates apply |

Windows: take `CatsEye-<version>.exe` from [Releases](../../releases/latest), or the download menu at the top of the web version (Windows, macOS, Linux), and run it. If your antivirus doesn't like the portable exe, take
`CatsEye-<version>-win.zip`, unzip it and run `CatsEye.exe`. The app isn't code-signed yet, so SmartScreen
will probably warn the first time: More info, then Run anyway. Every release lists the SHA256 of its
files (PowerShell: `Get-FileHash CatsEye-<version>.exe`), and the exe can go through virustotal.com
first. From 2.7.0 the release files are built by GitHub Actions from this repository's source and carry
signed build provenance: `gh attestation verify CatsEye-<version>.exe --repo CatsEye-EVE/CatsEye`. The version sits next to the name in the top left, and the app shows there when a newer release
is out.

macOS 13 or later, Apple Silicon and Intel: take `CatsEye-<version>-mac.dmg`, open it and drag CatsEye to
Applications. The app is not notarized by Apple, so the first launch is blocked: System Settings → Privacy &
Security → Open Anyway, or `xattr -dr com.apple.quarantine /Applications/CatsEye.app` in Terminal.

Linux x64: `CatsEye-<version>-linux-amd64.deb` for Ubuntu and Debian (`sudo apt install ./CatsEye-<version>-linux-amd64.deb`,
then run `catseye`), or `CatsEye-<version>-linux-x86_64.AppImage` for other distributions (`chmod +x`, then run it).
On Ubuntu 24.04 and later take the .deb: it installs the AppArmor profile Chromium's sandbox needs. The macOS and
Linux hashes are in `SHA256SUMS-mac.txt` and `SHA256SUMS-linux.txt`.

The badge in the top right says how old the map is: LIVE, then minutes or hours. Click it for the server time (EVE) and players online next to local time, and for each part of the map: when it is from, where it comes from and how often it is fetched. The coalition list is rechecked every 5 minutes; its date changes when the list itself is edited. If a download fails,
for example during ESI's daily downtime at 11:00 UTC, the map keeps the last data and says what failed.

Live data follows each server's cache headers (EVE-Scout 5 minutes, ESI up to an hour). A refresh inside that
time sends nothing; after it, only a check whether anything changed.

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
