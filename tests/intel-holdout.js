// Handwritten evaluation pastes, not generated from training templates.
// Each string is one complete example. Never load this file when fitting.
'use strict';
module.exports = {
  ds: [
    // Localized distance conventions and columns not used in training.
    '22470\t白猫\tNighthawk\t2.3 天文単位\r\n22470\t虎\tNighthawk\t-',
    '11985\tПример\tGuardian\t1\u202f270 км\n11985\tЯкорь\tGuardian\t3,5 а. е.',
    '16240  Lune  Catalyst  2,45 UA\n16240  Ciel  Catalyst  11\u00a0300 m',
    '32880\t광부\t벤처\t1\'900 km\r\n\r\n32880\t두 번째\t벤처\t-\r\n',
    '  24702\t   Blue Moon    \tHurricane\t7.890 km  ',
    // Full date and non-English forwarded rows; last-speaker variations.
    '[ 2026.11.03 17:32:58 ] Ferra Vox > 33820 전초기지 Orthrus 15,5 AU',
    '[3:12 PM] Vu Mori: 17738  R1  Machariel  -',
    '[ 11:42 ] Yuu > 29984\tPony\tTengu\t200 m\n[ 11:44 ] Kei > 29984 Pony Tengu -',
    // Reordered loose columns, translated or multi-word hulls, distances at either end.
    '3,2 AE\tAnker\tDrake Navy Issue\n12,7 AE\tKern\tHurricane Fleet Issue',
    'Vexor Navy Issue 4,06 UA\nHurricane Fleet Issue 1\u00a0010 km',
    '0.4AU Tengu\n1.1AU Proteus\n0.6AU Loki',
    'Nighthawk 124km\r\n991 m Gnosis\r\nVenture 1,5 AE',
    '  1,8 а.е.  \tМаяк\tGila  ',
    'Canary\tVenture\t-\nLion\tStabber\t1 AE',
    'Carrier 1  Thanatos  999km\nCamera 2  Scythe  1,4 AU\nCamera 3  Osprey  400 m',
  ],
  lc: [
    // Log headers, body punctuation, copied duplicates, mixed casing and handles.
    '[ 2026.11.03 17:33:10 ] Vika Fenn > こんにちは\n[17:33:12] Rin Ink > 안녕 o7',
    '[2:13 pm] Bryn Ell > 5 km left\n[3:00 pm] Ryse > ok? (yes!)',
    '[2026/11/05 01:22:34] Cora Zee > https://example.invalid/path\r\n[2026/11/05 01:22:36] Cora Zee > done',
    '[2026-11-06 12:34:00] Foxtrot-2 > or > maybe not',
    '[ 01:10:22 ] Arvo > o7\n[01:10:23] arvo > o/\n[01:10:25] Bi Su > hi',
    '  Wren Holt  \r\n\r\n  Wren-20\r\nTemple Nox\r\n',
    '\uFEFFYoshi Star\nYoshi Star\nYoshi Sea\nYoshi Sea\nYoshi Red',
    "Ai D'Or\nXahn T'Rin\nNu-Rex\nLia Mae-Rae",
    'Silas Thed Eon\nFaye Ibn Noor\nHalo XII\nGox\nPeri\nSix22',
    'LyrisVale\nM3chaRon\n4nDr0\nOxx-IV\n9lives',
    'redFox\nrebelious\nsnake7\nwarpNova\ntiger-lily',
    '0cean Mist\nNora De Saan\nKeke Omen',
    'Qinn IX\nQinn-X\nQinn XI\nQinn XII\nQinn XIII\nQinn-X',
    'Sir Vex Jr.\nRae St. Hark\nRiver Glen',
  ],
  unsure: [
    // Non-local text, numerical tables, only coordinates, incomplete formats.
    'Cash Flow\t2026\t2027\nUSD\t34\t99',
    '100,20\t46,22\t105,22\n30,33\t126,03\t90,77',
    '1.0 AU\r\n23,2 км\r\n100\u202f200 m',
    '00:45\n03:53\n02:17', '-0.4\n+0.9\n+0.2',
    '22235\tGreen\tParts\t5\n24422\tRed\tParts\t8',
    'Sailing away from the station\nI hope to come back soon.',
    'Try Again\nCan You Help\nPlease Wait',
    'Finance Department\nConfidential Memo\nTravel Schedule',
    '세금 계산서\n총무팀\n예산안',
    'User One\npass@example.invalid\nUser Three',
    'Enlist Pilot\n#ds=zsomerandomtoken',
    'https://example.invalid/scan?pilot=Someone\nSomeone Else',
    'Maven Holt\nMAVEN HOLT\nmaven holt', 'Ari Van Den',
    'Guardian\nDrake Navy Issue\nHurricane Fleet Issue',
    'Nighthawk\nRin Snow\nJack Mori\nMisty Ridge',
    'Sky Finch\nTengu\nProteus\nGnosis',
    '[ 2026.01.01 09:10:32 ] EVE System > Channel changed to Local',
    '[12:15:33] 123 > 2\n[12:15:34] 456 > 7',
    'Name\tShip\tDistance\nBadger\tMoth\t?',
    // Mixed format even with a majority and partial final rows.
    'Ana Zen\nQuill Kite\nTes Ria\nKira Seo\nRen Tan\nLuna Ska\n12 km Nighthawk',
    '[ 04:33:22 ] Orin S > hello\n[ 04:33:30 ] Orin S > 11985\tX\tGuardian\t-',
    'Gila 999m\nVenture 4.2 AU\nTengu 16 km\nHaru\n2.2 AU Hulk',
    'Min Yu\nAshir\nRoi Fang\n[ 22:33 ] Kale > gf\nVerda Lee',
    '22470  Scout  Nighthawk  18 km\n22470\tScout\t',
    'Tess Lee\nTess-1\nTess-2\nTess-3\nTess-4\nTess-5\nTess-6\n?!',
    // Genuine counterexamples: ordinary titles can be indistinguishable from pilots.
    'Blue Cedar\nRed Maple', 'Summer Rain\nWinter Snow\nAutumn Wind',
  ],
};
