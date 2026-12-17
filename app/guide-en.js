(window.WCGuide = window.WCGuide || {}).en = {
  title: "Cat's Eye guide",
  sub: 'Learn to use the map and tools. Prices change over time. Assets marked DEMO are fictional.',
  open: 'Open the map', toc: 'Contents', ex: 'Example', tip: 'Tip', lang: 'Language',
  sections: [
    { id: 'start', h: 'Getting started',
      p: ['Cat\'s Eye comes as a web page that needs no install and as a desktop app for Windows, macOS and Linux that reads 90 days of killmails on your own PC. Both look the same.'],
      list: [
        "Your first visit to the website opens About. Choose Open the map to get started. After the first sync, the desktop app reuses daily killmail totals and retries missing days.",
        "Use the four tabs for Map, Market, Chain and Utility. On wide screens map modes and layers are on the left.",
        "Click the data age for EVE status. The person icon shows sessions seen over 75 seconds after 35 seconds of collection. ≈ means partial coverage or sampling. Click to opt out.",
        'On the <b>left of the map</b>: zoom in and out, the whole map, back to Jita, and the drawing tools (pen).',
        'The <b>right panel</b> holds windows such as the system card, the route and the jump route. The buttons at its top pick the window.',
        'On a screen 861 pixels wide or more, the map modes and layers move to the <b>left panel</b> with the legend and data sources, and the right panel shows one window at a time. × closes that window and <b>‹</b> on the left panel folds the map panel away; buttons on the map bring either back.'
      ],
      img: ['screen'],
      tip: 'On a phone the right panel moves to the bottom of the screen, and a long press on a system opens the right-click menu.' },
    { id: 'route', h: 'Planning a gate route',
      steps: [
        'Type the start in the <b>Start</b> box of the route window, or right-click a system on the map (long press on a phone) and choose <b>Set as start</b>. The search box at the top finds a system too; on a PC the <b>/</b> key jumps there. <b>?</b> opens the list of keys and mouse actions.',
        'Do the same for the destination: type it in the <b>Goal</b> box, or right-click the system and choose <b>Set as destination</b>.',
        'To pass through other systems on the way, type them in the <b>Via</b> box or right-click a system and choose <b>Add as stop</b>, up to 20. The route visits them in the listed order; ↑ moves one up and × removes it. <b>Best order</b> reorders them for the fewest jumps.',
        'Set WH and ship size in Route or in the wormhole panel. Both use the same settings. Avoid ↓ jumps to exclusions. The wormhole panel also opens Chain and the wormhole reference.',
        'The route window shows the shortest route and a safer one. The safer route counts every lowsec, nullsec or wormhole system it enters as 10,000 jumps, so it only goes there when nothing else connects.',
        'Under each route, a row of squares shows every system from start to goal in its security colour; a red ring marks a camp and a bar a wormhole step. Click a square to open that system; right-click it for the same menu as on the map. <b>Systems on the route</b> below it lists each one with ESI\'s ship and capsule kills of the last hour and a zKillboard link.',
        'To keep a system out of your routes, right-click it and choose <b>Avoid in routes</b>. The same menu avoids its whole constellation or region. Under the avoid list, <b>All lowsec</b> and <b>All nullsec</b> keep routes out of those areas, and <b>Clear all</b> empties the list.',
        '<b>Save route</b> lets you check the same route later with fresh data, and <b>Copy as text</b> gives you something to paste into Discord. <b>Copy link</b> gives an address that opens the same route for whoever clicks it; the same button in the system card opens that system. The link also carries the stops, jump ship, JDC, wormhole size and avoided systems, and Copy as text ends with the same link.'
      ],
      ex: 'Jita to Amamake was 15 jumps on the shortest route, 10 of them in lowsec or nullsec; no Thera hole made it shorter at that moment. The safer route, staying in highsec where it could, was 27 jumps, with Amamake itself the only lowsec system.',
      img: ['route'],
      tip: 'Wormhole shortcuts only use holes that are open right now and fit your ship. Set your hull under <b>My ship size</b> in the route window. <b>To Thera</b> and <b>From Thera</b> make Thera the destination or the start.' },
    { id: 'camps', h: 'Gate camps and ganks',
      p: ['The map reads zKillboard\'s live kill feed for every lowsec and nullsec system. New kills arrive within seconds, and when the page opens it reads the past hour back from the newest kill. Only kills within 300 km of a stargate count as gate kills.'],
      list: [
        'Paste a Marauder fit into the gank calculator in Utilities. The online Bastion variant affects resists and repair cycles. EHP is durability before repairs and EHP/s is effective repair per second. Mutation rolls are excluded.',
        '<b>Red</b>: 2 or more kills on one gate within 30 minutes, or a kill by 4 or more pilots within 15. Treat it as a camp. Red marks show across the whole map, with or without a route.',
        '<b>Amber</b>: a gate kill somewhere in the last hour. Amber marks show when you zoom in, on your route and for the selected system.',
        '<b>Busy at this hour</b>: how many kills this system usually sees on this weekday around this time, shown even when nobody is camping right now.',
        '<b>Ganks</b>: in highsec the same feed marks ganks with a scope instead of a triangle. A gank is a kill zKillboard labels as ganked, or a kill whose attacker CONCORD destroyed in the same system within 5 minutes. Red for one in the last 15 minutes or 2 within 30, amber within the hour. The system card lists each one with the ship, ISK lost and attackers, linked to the killmail.',
        '<b>Bookmark alerts</b>: switch them on in the Bookmarks window and you get one alert when a bookmarked low or null system turns red for a gate camp, or a highsec one for a gank. They work while the page or the app is open, also from a background tab. Clicking the alert opens the system.'
      ],
      ex: 'Around 23:35 EVE time on Friday 4 December, Amamake usually saw about 64 kills at that hour, the most on the route from Jita. A place like that deserves care even without a red mark.',
      tip: 'The <b>Camps &amp; ganks</b> layer button shows how many red marks there are.' },
    { id: 'intel', h: 'Local intel',
      steps: [
        'In the game, click the local member list and copy all of it with Ctrl+A, Ctrl+C.',
        'Open the <b>Utility</b> tab at the top, paste it into <b>Local intel</b> and press <b>Check</b>. A chat log works too: the speaker names are picked out.',
        'Pilots are grouped by alliance, or by corporation when there is none, largest first. NPC corporations share one line. Each line carries the alliance logo, or the corporation logo when there is none.',
        'The three largest groups get the five systems where they killed most lately, from zKillboard\'s stats. A click opens the system on the map.',
        'With <b>Camps &amp; ganks</b> on, it also says how many of them are on camp or gank killmails from the last hour.',
        'Below the groups, <b>Check N pilots on zKillboard</b> reads the all-time stats of up to 60 pilots, one every 1.5 seconds, and lists who flies or has lost a Lancer Dreadnought and how many jump freighters each has destroyed, Lancer pilots first.',
        'A tag such as "Jump freighters killed: 1" opens the latest killmail on zKillboard, and the numbers after it open the others. <b>Copy link</b> puts the names in a link: whoever opens it gets the same check on their own screen.'
      ],
      tip: 'Names go to Fenris\'s ESI to look up their affiliation; the Lancer and jump freighter check sends character IDs to zKillboard. Nothing is stored. Alliance and corporation logos come from the CCP image server (images.evetech.net).' },
    { id: 'pvp', h: 'Fight analysis',
      steps: [
        'The client writes every combat message to a game log. The files are in <b>Documents\\EVE\\logs\\Gamelogs</b>, one per session, named date_time_characterID.txt.',
        'On the <b>Utility</b> tab, open <b>Fight analysis</b>, press <b>Open game logs</b> and pick one or more files, or drop them on the window. Logs from different characters can go in together.',
        'A gap of two minutes or more between combat lines starts a new fight. The newest fights come first, and the system is the one of the last jump or undock before the fight. <b>Fights with players only</b> leaves out ratting and missions.',
        'Open a fight for damage dealt and taken, average and peak DPS, the biggest hit and the hit rate. The timeline puts damage dealt above the line and damage taken below, 5 seconds per bar.',
        '<b>Opponents</b> lists each pilot with ticker and ship, damage both ways, and any scram, point, jam, neut or nos between you. <b>My weapons</b> shows hit quality from Wrecks to Grazes and the misses; <b>Weapons on me</b> shows what hit you.',
        'Remote repairs received and given are split into shield, armor and hull. <b>Show on map</b> opens the system, and the zKillboard link lists the kills there in that hour.',
        "Open <b>3D replay</b> in a fight report. Double-click to follow a ship, drag to orbit and scroll to zoom. Ships use fixed-angle 2D renders from CCP by default. A labeled marker replaces an unavailable image. Flight paths are estimated. Classic hull images load on demand for up to eight types."
      ],
      tip: 'The files are read on your device only. Nothing is uploaded or saved, and closing the page forgets them. Logs from all seven client languages work.' },
    { id: 'dscan', h: 'D-scan intel',
      steps: [
        'In the game, click into the d-scan results and copy them all with Ctrl+A, Ctrl+C.',
        'Open <b>D-scan intel</b> on the <b>Utility</b> tab and paste. The summary appears at once, no button needed.',
        'The default view is <b>By distance</b>: within 500 km, 500–10,000 km (on grid), within 1 AU, 1–5 AU, 5–14.3 AU, and no distance shown. Each band lists the hull classes with their counts and ship names, and the icon before a class is the class bracket from the game overview. <b>By hull class</b> shows the table with the on-grid column. Each ship name comes with a picture of the ship. On wide windows the paste box moves to the left and the bands spread over several columns.',
        'Capitals, bubble ships (dictors, HICs), cyno ships (force recons, black ops) and covert ships (bombers, covert ops) get their own warning line at the top.',
        '<b>Copy link</b> packs the summary into a link. Whoever opens it, or pastes it into the d-scan box, sees the same bands and counts with the time the scan was taken. The summary rides in the part of the link after #, which browsers send to no server.'
      ],
      tip: 'Scans passed on through Discord or chat, with the tabs turned into spaces, are read as well; chat prefixes and talk are skipped. The paste is read on this device only and is sent nowhere. Ship names show in the page language. Ship pictures come from the CCP image server (images.evetech.net).' },
    { id: 'live', h: 'Live kills and fights',
      p: ['zKillboard\'s live feed brings in player kills from all of New Eden. Turn on the <b>Live kills</b> layer and the last hour\'s kills show as dots on the map; a new kill sends a ring out from its system. Bigger dots mean more ISK lost. Switching the layer on also opens the <b>Live kills</b> window; <b>Reading the map</b> at its top explains every mark.'],
      list: [
        'Open D-scan intel, Local intel or Fight analysis straight from Live kills.',
        'Press − to fold the fight popup and + to reopen the updated summary. You can still select systems while it is folded.',
        '<b>Card beside a system</b>: click a system with kills in the last hour and a card opens next to it with the fight there, the latest five kills (the victim\'s corporation and the attacker count) and the gangs that passed through. On a phone the card sits at the bottom of the map. A system with a fight or a roaming gang opens the Live kills window at that fight or gang, unfolded; on a phone it goes straight there without the card. <b>Open in Live kills</b> at the bottom of the card does the same.',
        '<b>Fights</b>: six or more ships lost in one system with no gap over 10 minutes, and losses on both sides, make a fight; one-sided losses need 15 ships. A fight longer than an hour still counts from its first kill, up to 6 hours. A fight in progress gets a red ring and, above it, a small table with the system name on top and one row per side, such as "Team A · 34 pilots · 9 lost · 1.4B" over "Team B · 21 pilots · 6 lost · 3.2B"; click the table for the fight details. The rows give the pilots of each side, the ships that side lost and what they were worth. The Live kills window lists each fight on one line with the same numbers; click the line to unfold it. Unfolded, and in the card beside a system, both sides sit next to each other with pilots, ships lost and ISK lost; the bar underneath is the share of ships lost. A line below names the side that destroyed more, such as "Team B: 9 destroyed, 6 lost", so a small side that won reads as such. Open it in the <b>Fights</b> tab of the <b>Live kills</b> window for both sides\' alliances and corporations, pilot counts, ships and ISK lost, and the zKill battle report. Next to the system name the label shows the ticker of the sov holder, or the security status in lowsec. A fight where CONCORD destroyed at least half the ships is labelled Gank instead of Fight, and a fight above 100B destroyed sparkles in a gold border.',
        '<b>Roaming gangs</b>: the same pilots on several killmails within 45 minutes form one gang. A gang with kills in two or more systems is drawn as a path with an arrow. A gang that joins a fight and has no kill after it is shown as that fight only. Its tag gives the pilots, "Gang of 5", or "Solo" for one pilot. Up to 10 gangs that moved in the last 30 minutes are shown; <b>Show on map</b> in the list highlights one.',
        '<b>Route warning</b>: a roaming gang on your route or within 3 jumps of it adds a red <b>Roaming gang nearby</b> line to the route window.',
        '<b>Big kills</b>: kills over 1B ISK collect in the <b>Big kills</b> tab; over 20B ISK they also show in the alert list for 5 minutes.',
        '<b>Big fight alert</b>: switch it on in the Live kills window and pick the ship count (10 to 200) and the ISK value (5B to 300B) that count as big; 30 ships or 20B ISK by default.'
      ],
      tip: 'Works in the web version and the app. On first open it fills the last hour from the newest kill backwards.' },
    { id: 'track', h: 'Tracking pilots, corporations and alliances',
      steps: [
        'Type the full name of a character, corporation or alliance into the <b>Tracking</b> window and press <b>Track</b>. The <b>Track</b> button next to names in the fight and gang lists does the same. Up to 50 can be tracked.',
        'When they show up on a killmail, kills and losses collect in the list and the map links the systems they passed with a line in that name\'s colour; the colour square next to the name changes it. The log keeps 24 hours.',
        'Switch on <b>Alert me when they show up on a killmail</b> for browser or app notifications. Alerts for the same name are grouped, one every 5 minutes.'
      ],
      tip: 'Only killmails are known: not whether they are online or where they are now. The list and its log stay on this device and hold only killmails read while the page or app was open.' },
    { id: 'discord', h: 'Alerts in Discord',
      steps: [
        'In Discord, open the gear of the channel that should get the alerts (<b>Edit Channel</b>), then <b>Integrations</b> → <b>Webhooks</b> → <b>New Webhook</b>. You need the Manage Webhooks permission on that server.',
        'Click the new webhook, name it and press <b>Copy Webhook URL</b>. The address starts with <code>https://discord.com/api/webhooks/</code>.',
        'In Cat\'s Eye, open <b>Discord alerts</b> under the <b>Tracking</b> window, paste the address and press <b>Test</b>. A "Test alert." message in the channel means it works.',
        'Every alert you have switched on (bookmark gate camps, ganks and FW, tracking, big fights) now also goes to that channel. Clear the field to stop.'
      ],
      tip: 'Anyone with the webhook address can post to that channel, so keep it private. This device sends the alerts itself while the page or app is open, and the address is stored only on this device.' },
    { id: 'jump', h: 'Capital jump routes',
      steps: [
        'In the jump route window, pick your ship class (dreadnought, carrier and force auxiliary, jump freighter and others) and your Jump Drive Calibration level.',
        'Type the start and the destination in the route window, or set them with a right-click. Stops set in the route window apply here too: each leg runs to the next stop.',
        'Pochven and Zarzakh block jump drives, and so does highsec for every ship except jump freighters: a jump freighter jumps straight out of highsec and only can\'t jump into it. Otherwise the route opens with a <b>launch system</b> to reach by gates: the one with the fewest jumps among those at most 5 gates past the nearest, and <b>Other launch systems</b> lists gates against jumps for the rest. Gate camps and busy low/null systems on the way (100+ characters on killmails in 7 days, or 5+ losses in the last hour) get a warning tag; the pick itself stays as chosen.',
        'Two routes appear side by side. <b>Fewest jumps</b> takes the fewest jumps; <b>Station stops</b> docks at every stop. Until you pick one, a jump freighter gets Station stops and other ships Fewest jumps.',
        '<b>Other systems</b> next to a stop swaps it for another system in range of both neighbours.',
        '<b>Gate in, then one jump</b>: the window lists the systems one jump from the first stop or the destination, fewest gates first, with how many of those gates lead into lowsec or null and warnings for camps and busy systems. A jump freighter in highsec gets the highsec systems it can reach through highsec gates only and can compare them with the direct jump route above. From lowsec or null the list appears when the target is 2 or more jumps away; <b>Jump from here</b> makes one the launch system.',
        '<b>E-cyno check</b>: type a lowsec or null system and every system on the gate routes is measured against your jump range from it. Systems out of range are listed with their distance.'
      ],
      ex: 'A carrier at JDC V from Jita to VFK-IV: the drive can\'t start in Jita, so the route first takes 6 gates to Aunenen. From there fewest jumps is 2 jumps and 13.3 ly with 1 stop that has no station. Station stops take 3 jumps and 13.5 ly, with a dock at every stop.',
      img: ['jump'],
      tip: 'Citadel docking rights aren\'t public, so mark systems with your own structures through right-click → <b>Mark as dockable</b>, or count a whole coalition\'s sovereignty as dockable. Another option skips stops where a Lancer Dreadnought showed up on killmails in the last 30 days.' },
    { id: 'system', h: 'The system card',
      p: ['Click a system and its card opens on the right.'],
      list: [
        'Below the hub distances, expand Bookmark to edit the colour and note or Pilots on kills to compare 7 and 90 days.',
        '<b>Facilities</b>: planets by type, moons, belts, NPC stations with their services (repair, cloning, reprocessing %, LP store and more) and mission agent levels.',
        '<b>Activity</b>: the last hour\'s kills and jumps, how many pilots appeared on killmails over 7 and 90 days, and jumps to the trade hubs.',
        '<b>Sovereignty</b>: the holding alliance and its ADM. Click ADM for the military, industry and strategic index, the day the claim began and whether it is the alliance capital.',
        '<b>Kill times</b>: kills by weekday and hour in EVE time, the alliances and corporations doing most of the killing, and the busiest gates.'
      ],
      img: ['system', 'kills'],
      tip: 'Alliance, corporation and place names open zKillboard. Next to the sovereignty holder and in the <b>Other tools</b> row at the bottom: Dotlan, EveWho and zKillboard.' },
    { id: 'modes', h: 'Map modes and the legend',
      list: [
        '<b>Security</b>, <b>Sovereignty</b> and <b>Coalitions</b> colour the map by area. Coalition mode places alliances by who they shared killmails with over 90 days. Coalition names follow the verite.space coalition map, and core alliances are matched to it every day. Alliances that map shows as neutral are not attached by killmails either.',
        '<b>7d kills</b>, <b>90d kills</b> and <b>Last hour</b> show activity as bigger, redder circles. The scale in the lower left gives the real numbers.',
        '<b>CRAB beacons (7 days)</b> in the <b>Last hour</b> list marks systems where a CONCORD Rogue Analysis Beacon was destroyed on killmails over the last 7 days. Owners usually destroy their own beacon when a run ends, so this shows where CRAB sites are run. A bright ring means a beacon killmail on the live feed in the last hour; the system info gives the 7 and 90 day counts and who runs them most. A running beacon is not in ESI.',
        '<b>FW</b> shows occupiers and how close each system is to flipping; <b>Bookmarks</b> shows only the colours you set.',
        '<b>FW</b> and <b>Insurgencies</b> are two buttons in the top bar, and either one opens the <b>Faction warfare</b> window. The switch at the top of that window does the same thing. Occupancy shows where militias are fighting now (red ring: 15 min, dashed amber: 1 hour), victory point changes from the 30-minute ESI updates (triangles), warzone totals and militia corporations. Insurgencies shows the corruption and suppression stages and the Forward Operating Bases of the Angel Cartel and the Guristas Pirates.',
        'In the legend window, click a coalition or alliance row to switch its colour off and on.'
      ],
      img: ['modes'] },
    { id: 'agents', h: 'Finding agents',
      steps: [
        'In the Agent Finder window, pick a division (security, distribution, mining), a level, a faction or corporation, and highsec, lowsec or nullsec.',
        'Matching NPC stations are listed nearest first from the selected system and marked on the map with violet diamonds. The <b>Agents</b> button under Layers turns the diamonds on and off. Beside each diamond is the count of matching agents in that system, such as L4 ×3.',
        'An LP tag means the agent\'s corporation has its LP store in the same station. Switch the division to <b>LP stores</b> to look only for places to spend LP. Switch it to <b>NPC stations</b> to find NPC stations whatever their agents. With Faction on Any, the nearest station of each faction is listed first, one line per faction.'
      ],
      ex: 'Level 4 security agents of the Caldari State in highsec: 104 stations.',
      img: ['agents'] },
    { id: 'chain', h: 'Wormhole chain (alpha)',
      steps: [
        'The <b>Chain</b> tab at the top is in alpha testing. Its screen and storage may change, so save important chains to a file with <b>Export</b>.',
        'Log in and switch on <b>Auto record</b>: whenever an online character jumps through a wormhole, the system and the link join the chain within 10 seconds. To build it by hand, search a system name and add it (or right-click an empty spot on the board to put one there), then right-click a system (long press on a phone) and pick <b>Link to…</b>.',
        'Click a system to see its class, effect, statics and recent kills and jumps on the right (at the bottom on a phone). Copy the probe scanner list in game with Ctrl+A, Ctrl+C and paste it to add signatures; pasting again removes the ones that are gone. Hover the coloured effect square on a system to see the effect\'s numbers; the system window on the right always shows them.',
        'Click a link to note the wormhole type, ship size, mass and end of life (EOL). When you pick the type, the system\'s statics come first. When a logged-in character jumps a link, the ship, its mass and the time are kept on that link, and once the mass through makes it Reduced or Critical for certain (allowing for the hole’s ±10 %), the mass state changes by itself. You can still change it by hand.',
        'The right-click menu has <b>Rename</b>, so J213429 can be called "Cat House", plus <b>Home</b> and <b>Lock</b>. A locked system stays put, survives expiry cleanup and <b>Clear all</b>, and cannot be deleted.',
        'Ctrl+wheel or two fingers zoom, and <b>Fit</b> puts the whole chain on screen. On tall screens such as phones the chain runs from top to bottom.',
        'The right-click menu also gives a system a <b>Colour mark</b> that makes its box glow: blue safe, green friendly, yellow caution, red danger, violet other. A link\'s menu sets the mass (<b>Reduced</b>, <b>Critical</b>) and the lifetime: <b>EOL</b> under 4 hours or <b>Super EOL</b> under 1 hour, shown on the line with the time left; a super EOL line blinks. A link closes by itself 48 hours after it was found (sooner if its type lives shorter), an EOL 4 hours after it was marked, a super EOL after 1 hour. Six digits are enough to add a wormhole: 105443 is J105443. The same menu marks a <b>Bubble</b> on the hole in either system, shown as a red bubble at that end. Lines turn at right angles: a system\'s links come down one trunk and branch off to each system.',
        'Hold Shift and drag on the empty board to pick every system in the box (Ctrl or Cmd adds them to the pick); Shift or Ctrl (Cmd on a Mac) with a click adds or removes one, and Ctrl+A picks all. Drag one of the picked systems to move them together. Right-click them to lock, unlock, colour-mark or delete them all, or press Delete. Right-clicking the empty board offers the delete too, with the count (for example <b>Delete 7</b>). <b>Undo</b> in the message, or Ctrl+Z, brings back what was deleted or cleared. The last 10 removals can be undone one by one, and they stay for 48 hours even after a reload or an app restart.',
        'Drag the empty board with any mouse button to move around it. On a phone, drag with one finger and long-press empty space to box-select. Systems snap to an invisible grid so rows and columns line up; hold Alt while dragging to place one freely.',
        'With the <b>Chain</b> layer on the map, routes can go through the chain and its exits get a double ring.',
        'Join a shared room and switch on <b>Share in room</b>: members who switch it on merge their chains. For the same system the latest change wins, and each device keeps its own layout. Sharing switches on by itself when you join a room; switch it off and it stays off on that device. <b>Refresh</b> in the toolbar reads my characters’ places and the kills and jumps again and asks the room for everyone’s chain and characters at once.'
      ],
      tip: 'The chain is saved on this device only. With Auto record on, location is also read while the page is in the background. Only with Share in room on does the chain (systems, links, signatures and the names you gave) cross the public relay, encrypted with the room code. It also sends the name, system and ship of each of your online characters, which people in the room see on the <b>Right now</b> tab of the system panel. Statics come from anoik.is.' },
    { id: 'market', h: 'Reading the market',
      steps: [
        'The <b>Market</b> tab opens on the <b>market overview</b>. The subtitle gives the time of the Jita prices and the last day of the daily history. Cards for the day: top movers (the Jita sell price at each web build against 24 hours before), intraday surge (items filled far above the usual on The Forge order book in the hours since the previous web build, with the side that was filled), volume spikes (units traded that day against the usual), PLEX and skill injector prices. Slower indicators: ISK supply with faucets and sinks from Fenris\'s Monthly Economic Report, and the mineral index. At the bottom, a heatmap of the items with the most ISK traded in The Forge by sector (bigger tile, more ISK; green up and red down over 24 hours or 7 days). Click a tile or a row to open that item.',
        'Open the <b>Market</b> tab and search for an item. Every supported language and English work.',
        'One table shows sell, buy, margin, the 7-day traded average, units per day and a confidence rating for Jita, Amarr, Dodixie, Rens and Hek.',
        'Sell and buy are the price of 2% of a day\'s volume walked down the order book, not the single top order. When a small order sits on top, the price is tagged <b>by volume</b>.',
        'A <b>!</b> marks a price far from the last week\'s real trades. Where only troll orders are left, no margin is shown.',
        'The <b>Fees</b> button takes your Accounting and Broker Relations levels, standings and NPC station or player structure, and every margin uses them.'
      ],
      img: ['heat', 'market', 'book'],
      tip: 'The Orders tab below has an in-game style order book, and Price history has a daily chart and table. Press ☆ on items you check often to keep them in the watchlist.' },
    { id: 'haul', h: 'Profit per jump',
      steps: [
        'On an item page, pick a ship and a route above the <b>Buy in … sell at another hub</b> table.',
        'Ships: Blockade Runner, Deep Space Transport, Freighter or Jump Freighter. Routes: shortest by gates, highsec only, with Thera and Turnur, or jump drive.',
        '<b>Into buy orders</b> fills the other hub\'s buy orders from the best price down. <b>As a sell order</b> sells at most a day\'s volume, at no more than the median daily high of the last 7 days.',
        'Each hub gets jumps, units, profit, how full the hold is, and the profit per jump.'
      ],
      ex: 'Mobile Depots bought in Jita at 1,427,000 and listed as sell orders in Amarr (137 a day) cleared 88.68M ISK after fees. A jump freighter does it in 6 jumps, 14.78M per jump; a Deep Space Transport on highsec gates needs 34 jumps, about 2.61M per jump.',
      img: ['haul'],
      tip: 'Jump freighter fuel, jump fatigue and the risk on the way are not counted. Prices move, so check again before you load.' },
    { id: 'assets', h: 'My assets and transactions',
      steps: [
        'Choose start and end dates in Transactions. Under By item select an item to review its purchases and sales by date. In the DEMO example, select Jita on the asset map and press Show list to see just that system. All balances are fictional.',
        'Asset map in My assets turns on the map layer. If you opened a single system with Show list, it takes you back there.',
        'Log in, open the <b>Market</b> tab and press <b>My assets</b> on the left. The first time, a <b>Log in with asset and wallet access</b> button appears: press it once per character and approve.',
        'The top shows your estimated net worth: item value plus wallet balances, with the change since the last record. The <b>Net worth over time</b> chart below gains one point on each day this page is opened and shows 7, 30 or 90 days. The <b>Allocation</b> bar beside it splits the total by market group, location or character. Market escrow held by your buy orders is added too, and items listed on sell orders count with a <b>sell order</b> tag.',
        '<b>By item</b> adds up the same item over every location and shows quantity, unit price, value and share; click the location count to see where it sits. <b>By location</b> is the list per station and structure. The search box takes an item or place name, and a system name opens that system on the map. Items in Asset Safety are grouped as <b>Asset Safety</b> at the top. <b>Show only these</b> in the line above the list leaves just those items, with the owning character when several are logged in. ESI does not give the original structure or the time left, so check those in the game\'s asset window.',
        '<b>Transactions</b> shows what you sold and bought over the last 7 or 30 days, the net and the wallet balance, with daily bars below: sales above the line, purchases under it. <b>By item</b> gives the average buy and sell prices and the realized margin per item; <b>Trades</b> lists the trades grouped by day. ESI keeps only about the last 30 days.',
        '<b>Contracts</b> on the left lists what your characters put up, were assigned or accepted in the last 30 days: type, status, price or reward and collateral, the other party, the place and the time left. The <b>Active</b> and <b>Finished</b> tabs split them, and a click on a row shows what the contract holds. The first time, press <b>Log in with contract access</b> once per character.',
        'Turn on <b>My assets</b> under <b>Layers</b> on the map and every system holding your assets gets a gold square and a value such as 12.3B. The <b>My assets</b> line in a system card narrows the market list to that system. From 1B the value turns blue, and from 1T it glows gold. Assets in wormholes and Thera have no place on the map, so a <b>Wormhole assets</b> box in the empty space by the Jove regions lists them.'
      ],
      img: ['assetmap', 'assetlist'],
      tip: 'Values use Fenris average prices, the same basis as the estimate in the game\'s asset window. Blueprint copies count as 0. Assets in a structure you cannot dock at show as a structure without a name. The net worth history is stored on this device only, so a PC and a phone build separate charts. The game server refreshes the asset list once an hour. Pressing Refresh before then tells you when the next update comes.' },
    { id: 'draw', h: 'Drawing and shared rooms',
      steps: [
        'The pen on the left of the map opens the drawing tools. Lines and arrows snap to systems, and drawings stay in place when you pan or zoom. The circle wraps the box you drag, so every system in the box ends up inside it. Rectangles and triangles follow the same box.',
        'Click the people icon at the top and <b>Create a room</b> to get a room code. Send the code or the link, and everyone draws on the same map.',
        'While you are in a room, the icon shows how many are in it. Drawings travel through a public relay encrypted with the room code, and the relay keeps nothing.'
      ],
      img: ['draw'],
      tip: 'If your alliance runs its own relay, put its wss:// address under <b>Your own relay</b> in the room window.' },
    { id: 'login', h: 'Login (optional)',
      p: ['Use the map, routes, public prices and calculators without logging in. Personal assets, wallet transactions and contracts require EVE SSO and the corresponding permissions.'],
      steps: [
        'Press <b>EVE login (optional)</b> at the top. The window lists what is read and how to do the same without login. <b>Log in with EVE Online</b> opens Fenris\'s login page.',
        'Choose the character on Fenris\'s page and approve the eight permissions; you come back to the map. The button now shows the character\'s name.',
        'The same window adds or switches characters. <b>Log out</b> removes a character and revokes its token at Fenris.'
      ],
      list: [
        '<b>Location</b>: while the character is online, the map marks your system and <b>From my location</b> in the Route window fills the start. Alerts within 3 jumps count from you. With the target button on the left of the map (<b>Follow my location</b>) on, the map moves to you on every jump. It starts on; press it again to turn it off.',
        '<b>Home</b>: each character keeps one home system. Right-click a system on the map or in the chain and pick <b>Set as my home</b>, or use <b>Change</b> in the character menu at the top. <b>Home</b> in the Route window or the map\'s right-click menu finds the way from where you are to your home. For a wormhole home it uses the Chain tab\'s links: the gate route to the way in, then the wormholes in order with their signatures.',
        '<b>Ship, skills, fatigue</b>: the Jump route window gets the ship class, the Jump Drive Calibration level and the jump fatigue time left. Fees on the Market tab take Accounting and Broker Relations from your skills; <b>Load my skills</b> in Fees reads them again. <b>Load my standings</b> asks for one more permission, then fills in the standings toward each hub owner\'s corporation and faction.',
        '<b>Waypoints</b>: each route gets <b>Send to the in-game autopilot</b>, and <b>Set Destination in game</b> in the right-click menu sends one system. Routes with wormhole legs cannot be sent.',
        '<b>Killmails</b>: the Fight analysis window lists your recent kills and losses, and the ones that match the chosen fight.',
        '<b>Market orders</b>: <b>My orders</b> on the Market tab takes in your game orders and checks every 5 minutes whether you are first or undercut. The button at the top of <b>My orders</b> turns undercut alerts off. Orders for the same item at the same place that differ only in price share one row; click it to expand. In the order book your own orders are outlined and tagged <b>Mine</b>. <b>My assets</b> reads the same orders to count items on sell orders and the escrow of buy orders.',
        '<b>Assets and wallet</b>: <b>My assets</b> and <b>Transactions</b> on the Market tab and the <b>My assets</b> layer on the map. This access is approved separately the first time you open one of them, and it also reads the names of structures that hold your assets.'
      ],
      tip: 'Tokens stay on this device and go only to Fenris. The standings permission is asked only from Load my standings in Fees. Asset and wallet access is also asked separately, the first time you open My assets or Transactions. No permissions for mail, contacts or corporations. Without login, type the start, ship, level and fatigue yourself, and for My orders enter your price on an item page.' },
    { id: 'save', h: 'Saving, web and desktop app',
      list: [
        'Turn on ⚙ → Compact UI. On phones this folds the toolbar and details while keeping search visible. Use ☰ Menu and the bottom button independently. Choices stay on this device. Compare the standard and compact views below.',
        'Bookmark colours, avoided systems, saved routes, drawings and settings stay on this device.',
        'The web page loads fresh data when you open it and every 5 minutes after that (Thera and Turnur every 5 minutes, ESI\'s numbers once an hour); killmail numbers are rebuilt every 3 hours. After one visit the page also opens without a network, with the data of that visit. The browser menu can install it as an app (Add to Home Screen on a phone). On a slow connection the stored page shows after 4 seconds.',
        'The desktop app (Windows, macOS, Linux) does the same, reads 90 days of killmails on your PC every 30 minutes and opens with the last data when you are offline.',
        'Change the language at the top right: Korean, English, Russian, Japanese, German, Spanish and French.',
        'The gear at the top opens <b>Settings</b>. Its <b>Color theme</b> switches between Graphite, Classic and Light (a pale theme for daytime), takes an accent in the colour of one of the four empire factions, and has <b>Color blind mode</b>, which shows security as blue (highsec), orange (lowsec) and purple (null). <b>Text size</b> (Normal, Large, Larger) enlarges the panel text and the names on the map. <b>Invert mouse wheel zoom</b> flips the wheel direction. <b>Important Names</b> sets a separate language for system, region, item and ship names, for example a Korean screen with English names. Search accepts both languages.',
        '<b>Show on screen</b>, in the same window, turns off the map modes, layers and cards you don’t use, one by one. <b>Simple</b> keeps Security, Sovereignty, Route and the legend; <b>Show all</b> brings everything back. A part that is off also stops downloading: with Thera, Turnur and the wormhole window off, EVE-Scout is not asked, and with FW off the FW statistics, militia rankings and insurgency status are not requested. FW alerts and the FW rows of the system card stop too. With every layer off, the layer box goes as well.'
      ],
      img: ['phone', 'compact'],
      tip: 'When a new version is out, the version next to the name in the desktop app turns amber; click it to download.' },
    { id: 'faq', h: 'Questions',
      qa: [
        ['SmartScreen warns me when I start the Windows app.', 'The app isn\'t code-signed yet. Choose <b>More info</b>, then <b>Run anyway</b>. Every release lists SHA256 hashes if you want to compare. From 2.7.0 the files also carry GitHub Actions build provenance: <code>gh attestation verify</code> shows they were built from the repository\'s source.'],
        ['macOS will not open the app the first time.', 'The app is not notarized by Apple. Go to <b>System Settings</b> → <b>Privacy &amp; Security</b> and choose <b>Open Anyway</b>. In Terminal, <code>xattr -dr com.apple.quarantine /Applications/CatsEye.app</code> does the same.'],
        ['The badge says "40 min ago" instead of LIVE.', 'After 15 minutes the badge shows the age of the data. Press the refresh icon. During ESI\'s daily downtime at 11:00 UTC a refresh can fail, and the map keeps the last data meanwhile.'],
        ['My citadel isn\'t counted as dockable.', 'Structure access is not read, even when logged in, so only NPC stations count by themselves. Use right-click → <b>Mark as dockable</b>.'],
        ['A price has a ! next to it.', 'It is far from the last week\'s real trades, most likely a small troll order.'],
        ['How do I get a banner in the app?', 'Corporations and alliances, EVE websites, YouTube channels and streams are all welcome. Send a 1200×200 picture with a link or an in-game channel to <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a>.'],
        ['Where do bugs and ideas go?', 'In-game mail to Enso Mighty, or <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a>. On a PC, clicking the email address at the bottom left opens the bug report form in the notice window, where you pick Bug, Suggestion, Question or Other. On phones, the <b>Notices · Patch notes · Bug reports</b> tab above the legend at the bottom left of the map opens the same window, and tapping the email address also goes to the bug report.']
      ] }
  ]
};
