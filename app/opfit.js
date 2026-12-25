/* Whose fit is on a hull nobody saw lost, and who on local sits in which ship on the d-scan. window.WCFit.
   A fit is public only when a ship is lost, so a pilot who never lost a hull has none on record. find() then looks at
   what others in the pilot's corporation, alliance and at last everyone lost of that hull. It sorts whole losses by what
   they were fitted for (aimOf: webs, scrambler or disruptor, tank, weapon and reach) and gives, for up to three purposes,
   how likely each is and a real fit of it. match() pairs the pilots of a local list with the ships of a d-scan by what
   each one flies.
   Measured on 2,400 losses of 10-21 December 2026 of hulls the pilot had not lost before, with what was public before
   each (45 days of public archives, this code):
   - before 5.4.0 one fit was given, the closest to all losses, a bit of every purpose: webs, tackle, tank and weapon were
     all right in 49.8%. Now the first purpose is right in 52.9%, and one of those shown in 73.7% (of a pilot's own losses
     80.6% and 85.8%). The chances told hold: 34% was 33%, 54% was 48%, 75% was 72%, 96% was 92%;
   - of the modules themselves 47.3% were the same as on the ship lost next (47.4% before), and 54.8% on the best of the
     fits shown. A scrambler and a disruptor together were on 4.3% of the ships and on 4.1% of the fits given;
   - tried and left out, as they told no more on other pilots: how many people the pilot fights with, and the tackle and
     tank of the pilot's other losses.
   Own losses and pairing, from 1.87 million losses and 5 months of killmails, June to December 2026: the pilot's own last
   fit had 74% of the modules of the next loss (82% within two weeks, 65% after half a year); one pilot and four ships on
   the scan: right 68% of the time (26% by chance), and 92% when it says 80% or more.
   A kill names what each attacker used last: a gun, a missile, a drone, a scrambler (seen(), owner 2026-12-23). A gun or a
   module seen in the last three days was on 9 of 10 of the ships lost next, after a month on 5 to 6 of 10. So the losses
   that have it count more, and it is put on the fit (dress()): 94% of the weapon kinds right when something was seen, 85%
   over all. For a corporation or an alliance it only tips the scales (near): on 6,483 losses in fleet fights of ten days
   the purpose of a doctrine was right in 56.7%, among those shown in 76.1%, and more weight made it worse. */
(function (root) {
  'use strict';
  var DAY = 86400, ZK = 'https://zkillboard.com', POD = { 29: 1, 31: 1 };
  // own: [days since the loss, share of modules right]; pool: [agreement of the losses below, share], seen: the same when
  // the pilot was seen to use something on that hull (half of 2,400 losses of December 2026, within 0.05 on the other half)
  var SURE = { own: [[14, 0.81], [30, 0.76], [60, 0.72], [120, 0.69], [200, 0.65]],
    pool: [[0, 0.2], [0.29, 0.23], [0.36, 0.29], [0.42, 0.37], [0.49, 0.41], [0.61, 0.47], [2, 0.69]], seen: [[0, 0.3], [0.45, 0.41], [0.59, 0.5], [0.79, 0.69], [2, 0.87]] };
  // HALF: days in which what was seen fades to a third; TRIED: older than this it was not tested, and the share of a fit
  // without it is told
  var SEEN = { HALF: 10, TRIED: 60, TOP: 8, HULLS: 14 };
  var GUNS = { 53: 1, 55: 1, 74: 1, 1986: 1 };   // groups of turrets; TAKES: launchers and the groups of missiles they fire
  var TAKES = { 506: [386, 656, 396], 507: [387, 648], 508: [89, 657], 509: [384, 653, 394], 510: [385, 655, 395], 511: [384, 653, 394], 524: [476, 1678], 771: [772, 654], 862: [90, 863, 864], 1245: [385, 655, 395], 1673: [476, 1678], 1674: [1019, 1677] };
  var YEAR = 365, PEERS = { corp: 40, ally: 40, all: 120 }, ELSE = 0.3;   // ELSE: weight of a loss in another kind of space
  // W: how much a loss of the corporation, the alliance and of anybody counts; FADE: days in which a loss fades to a third;
  // EV: how much counts what the pilot was seen to use (EVG: a group); TOP: purposes told, the later ones from a share of LEAST on;
  // NEED: pilots after which the next, wider group is not asked
  var AIM = { W: { corp: 1, ally: 0.3, all: 0.03 }, FADE: 90, EV: 6, EVG: 1, TOP: 3, LEAST: 0.05, NEED: 12 };
  // how often each hull is seen in killmails, per ten thousand (90 days to 2026-11-20)
  var BASE = {
    582: 3, 583: 17.3, 584: 15.9, 585: 27.1, 586: 4.7, 587: 30, 588: 15.1, 589: 7.4, 590: 0.9, 591: 4.4, 592: 1.2, 593: 31.9, 594: 11.4, 596: 15, 597: 26.3, 598: 7.9, 599: 1.4, 601: 38.6,
    602: 25.3, 603: 21.7, 605: 31.4, 606: 23.2, 607: 5.2, 608: 15, 609: 12.2, 620: 7.3, 621: 52.7, 622: 34, 623: 21.2, 624: 29.8, 625: 6.4, 626: 49.4, 627: 18.2, 628: 8.4, 629: 20.2,
    630: 21.4, 631: 12.6, 632: 6.7, 633: 7, 634: 11.4, 638: 368.7, 639: 53.4, 640: 27.1, 641: 20.1, 642: 155.7, 643: 29.8, 644: 285.4, 645: 43.2, 648: 3, 649: 3.4, 650: 2.7, 651: 0.5,
    652: 1, 653: 1.7, 654: 0.8, 655: 5.6, 656: 1.5, 657: 3.2, 671: 1.5, 1944: 1.1, 2006: 8.8, 2161: 11.3, 2998: 0.9, 3756: 55.9, 3764: 1.5, 3766: 46.9, 4302: 18.2, 4306: 30.8, 4308: 14.7,
    4310: 35.5, 11172: 6, 11174: 26.8, 11176: 30.2, 11178: 34.4, 11182: 4, 11184: 34.1, 11186: 87.1, 11188: 5.1, 11190: 12.8, 11192: 14.9, 11194: 14.3, 11196: 9.4, 11198: 68.2, 11200: 7,
    11202: 8, 11365: 9.3, 11371: 28.4, 11377: 19.1, 11379: 16.1, 11381: 54.5, 11387: 47.1, 11393: 149.5, 11400: 25.6, 11567: 2.7, 11957: 6.9, 11959: 8.5, 11961: 103.9, 11963: 19.3,
    11965: 6.6, 11969: 25, 11971: 37.8, 11978: 18.6, 11985: 17, 11987: 29.4, 11989: 10.9, 11993: 115.4, 11995: 13.9, 11999: 42.4, 12003: 65.2, 12005: 66.4, 12011: 10, 12013: 22.1,
    12015: 185, 12017: 29.5, 12019: 182.9, 12021: 10.4, 12023: 27.4, 12032: 35.6, 12034: 37.1, 12038: 113.8, 12042: 7.7, 12044: 16.9, 12729: 1.6, 12731: 1.4, 12733: 0.6, 12735: 1.2,
    12743: 2.5, 12745: 2.3, 12747: 0.8, 12753: 0.7, 16227: 83.4, 16229: 22.7, 16231: 12.6, 16233: 5.7, 16236: 46.5, 16238: 33.1, 16240: 110.6, 16242: 64.3, 17476: 4.9, 17478: 7.4, 17480: 5,
    17619: 24.6, 17634: 56.6, 17636: 34, 17703: 18.3, 17709: 163, 17713: 35.5, 17715: 51.4, 17718: 11.9, 17720: 29.1, 17722: 22.9, 17726: 221.4, 17728: 10.3, 17732: 62.7, 17736: 127.7,
    17738: 142.5, 17740: 20, 17812: 11.2, 17841: 25.1, 17843: 30.1, 17918: 5.6, 17920: 16.5, 17922: 12.4, 17924: 7.2, 17926: 1.8, 17928: 8.6, 17930: 6.7, 17932: 7.3, 19720: 21.9,
    19722: 4.3, 19724: 2.7, 19726: 9.3, 19744: 8, 20125: 23, 22428: 83.1, 22430: 9.2, 22436: 36, 22440: 21.3, 22442: 19.7, 22444: 45.9, 22446: 41.5, 22448: 26.3, 22452: 20.3, 22456: 118.4,
    22460: 49.9, 22464: 152.3, 22466: 10.9, 22468: 45.9, 22470: 59.2, 22474: 37.2, 22544: 4.5, 22546: 0.6, 22548: 4, 22852: 2.1, 23757: 12.8, 23773: 1.4, 23911: 14.1, 23913: 1.3,
    23915: 0.8, 23917: 0.6, 23919: 1.1, 24483: 9.9, 24688: 76.6, 24690: 21.1, 24692: 77.4, 24694: 162.6, 24696: 21.9, 24698: 34.6, 24700: 8.4, 24702: 54.6, 28352: 10.5, 28606: 1.6,
    28659: 46.4, 28661: 35.2, 28665: 56.6, 28710: 23.7, 29248: 6.7, 29336: 40.6, 29337: 16.3, 29340: 130.2, 29344: 113, 29984: 59.4, 29986: 82.3, 29988: 100.5, 29990: 183.1, 32305: 3.5,
    32307: 2.3, 32309: 9.6, 32311: 115.3, 32872: 28.5, 32874: 5.4, 32876: 11.9, 32878: 13.8, 32880: 33, 33151: 47.9, 33153: 226.2, 33155: 23.8, 33157: 34, 33468: 22.5, 33470: 6.5,
    33472: 13.1, 33697: 7.2, 33816: 18.9, 33818: 35.5, 33820: 110.9, 34317: 41.9, 34562: 55.8, 34828: 103.2, 35683: 83.4, 37135: 1.4, 37453: 2.5, 37454: 5.1, 37455: 2.5, 37456: 7.1,
    37457: 6.1, 37458: 3.7, 37459: 1, 37460: 2.3, 37480: 26.4, 37481: 6.8, 37482: 18.2, 37483: 13.7, 37604: 2.1, 42244: 3.5, 42685: 3.8, 44993: 5.1, 44995: 1.9, 44996: 9.1, 45534: 25.9,
    47269: 2.3, 47270: 94.3, 47271: 55.1, 47466: 44.1, 49710: 136, 49711: 24.7, 49712: 1.4, 49713: 10, 52250: 2.9, 52252: 13.4, 52254: 15, 52907: 44.2, 54731: 0.6, 54732: 18.4, 54733: 10.2,
    58745: 0.9, 72811: 53.1, 72812: 26.5, 72869: 5.6, 72872: 48.7, 72903: 1.6, 72904: 4.1, 72907: 2.9, 72913: 3.4, 73787: 6.5, 73789: 18.2, 73790: 58.4, 73792: 20.7, 73793: 27.7, 73794: 59,
    73795: 25.9, 73796: 49.7, 77114: 7.6, 78333: 6.7, 78366: 6.3, 78367: 0.9, 78369: 19.5, 81008: 4.4, 81046: 1.8, 81047: 0.7, 85086: 26.3, 85087: 14.3, 88001: 1.8, 89240: 10.7, 89607: 1.6,
    89647: 1.1, 89648: 0.6, 89649: 4, 91775: 4.5, 91849: 10.9, 91857: 6.2, 91858: 3.4, 92822: 2.2, 92824: 1, 92825: 0.8, 95629: 2.3, 95630: 8.2, 95631: 1.3, 95632: 2.7, 95741: 4.3 };
  // A: how much a hull's general share counts beside the pilot's own days, POW and FADE (days): how a hull's days add up,
  // OUT: the pilot is on none of the ships, NAMED: the ship carries the pilot's name
  var M = { A: 4, POW: 0.7, FADE: 60, OUT: 0.05, NAMED: 400, MAX: 15 };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function inSlot(f) { return (f >= 11 && f <= 34) || (f >= 92 && f <= 99) || (f >= 125 && f <= 132); }
  // the modules of a loss without charges, drones and cargo, sorted
  function modules(items, types) {
    var o = [];
    (items || []).forEach(function (it) { if (inSlot(it.flag) && !root.WCCombat.isCharge(it.item_type_id, types)) o.push(it.item_type_id); });
    return o.sort(function (a, b) { return a - b; });
  }
  // share of modules two fits have in common (both sorted)
  function over(a, b) {
    var i = 0, j = 0, n = 0;
    while (i < a.length && j < b.length) { if (a[i] === b[j]) { n++; i++; j++; } else if (a[i] < b[j]) i++; else j++; }
    return n / Math.max(a.length, b.length, 1);
  }
  function spaceOf(k) {
    var s = k.solar_system_id, l = ((k.zkb && k.zkb.labels) || []).filter(function (x) { return x.slice(0, 4) === 'loc:'; })[0];
    return s >= 31000000 && s < 32000000 ? 'w-space' : l ? l.slice(4) : '';
  }
  // zKillboard killmails -> the losses of a hull that had a fit, newest first. A structure has an owner but no pilot: each
  // one counts by itself
  function lossesOf(kms, hull, types) {
    return (Array.isArray(kms) ? kms : []).filter(function (k) { return k && k.victim && k.victim.ship_type_id === hull; }).map(function (k) {
      return { id: k.killmail_id, t: Date.parse(k.killmail_time) / 1000, who: k.victim.character_id || 'k' + k.killmail_id, sp: spaceOf(k), built: !k.victim.character_id, items: k.victim.items, m: modules(k.victim.items, types) };
    }).filter(function (x) { return x.m.length >= 3 && x.t; }).sort(function (a, b) { return b.t - a.t; });
  }
  // the newest loss of each pilot of the last year, `not` left out
  function peers(list, not, now, max) {
    var seen = {};
    return list.filter(function (x) { return x.who !== not && now - x.t < YEAR * DAY && !seen[x.who] && (seen[x.who] = 1); }).slice(0, max);
  }
  // What a pilot (or, with side, the pilots of a group) was seen to use on kills: {hull: [[type, kills, last (s), weight
  // now], ...]}, the most telling first. A kill names one weapon for each attacker, the hull itself when there was none.
  function seen(kms, id, now, side) {
    var by = {}, once = {}, out = {};
    (Array.isArray(kms) ? kms : []).forEach(function (k) {
      if (!k || !k.killmail_time || once[k.killmail_id]) return;
      once[k.killmail_id] = 1;
      var t = Date.parse(k.killmail_time) / 1000, had = {}; if (!(now - t < YEAR * DAY)) return;
      (k.attackers || []).forEach(function (a) {
        var h = a.ship_type_id, w = a.weapon_type_id;
        if (a[side || 'character_id'] !== id || !h || !w || w === h || had[h + ':' + w]) return;
        had[h + ':' + w] = 1;
        var o = by[h] = by[h] || {}, x = o[w] = o[w] || [w, 0, 0, 0];
        x[1]++; x[2] = Math.max(x[2], Math.round(t)); x[3] += Math.exp(-Math.max(0, now - t) / DAY / SEEN.HALF);
      });
    });
    var sum = function (l) { return l.reduce(function (s, x) { return s + x[3]; }, 0); };
    Object.keys(by).forEach(function (h) { by[h] = Object.keys(by[h]).map(function (w) { return by[h][w]; }).sort(function (a, b) { return b[3] - a[3] || b[1] - a[1]; }).slice(0, SEEN.TOP); });
    Object.keys(by).sort(function (a, b) { return sum(by[b]) - sum(by[a]); }).slice(0, SEEN.HULLS).forEach(function (h) { out[h] = by[h].map(function (x) { return [x[0], x[1], x[2], +x[3].toPrecision(3)]; }); });
    return out;
  }
  function isGun(ty, types) { return !!GUNS[types.group(ty)]; }
  function isWeapon(ty, types) { return isGun(ty, types) || !!TAKES[types.group(ty)]; }
  function fires(launcher, missile, types) { return (TAKES[types.group(launcher)] || []).indexOf(types.group(missile)) >= 0; }
  function inBay(ty, types) { var c = types.cat(ty); return c === 18 || c === 87; }
  // how much of what was seen a loss has, 0..1; another module of the same kind counts for a part
  function has(x, us, types) {
    var s = 0, z = 0;
    us.forEach(function (u) {
      var ty = u[0], g = types.group(ty), w = u[3], l = inBay(ty, types) ? (x.items || []).filter(function (i) { return i.flag === 87 || (i.flag >= 158 && i.flag <= 163); }).map(function (i) { return i.item_type_id; }) : x.m;
      z += w;
      s += w * (types.cat(ty) === 8 ? (l.some(function (m) { return fires(m, ty, types); }) ? 1 : 0) : l.indexOf(ty) >= 0 ? 1 : l.some(function (m) { return g && types.group(m) === g; }) ? 0.6 : 0);
    });
    return z ? s / z : 0;
  }
  // the launcher for a missile when none of the losses at hand had one: by the size of the launchers on the ship
  var SIZE = { 507: 0, 509: 0, 510: 1, 511: 1, 771: 1, 506: 2, 508: 2, 1245: 2 }, USUAL = [[2404, 10631], [1877, 2410, 25715], [33450, 19739, 2420]];
  function launcherFor(missile, like, types) { return (USUAL[SIZE[types.group(like)]] || []).filter(function (ty) { return fires(ty, missile, types); })[0] || 0; }
  // Puts what was seen onto a loss that has something else there -> {items, put: {type: 1}}. All guns become the gun seen
  // last and most; launchers that cannot fire the missile seen become the kind most of `pool` fired it from; a module takes
  // the place of another of its group
  function dress(loss, us, pool, types) {
    var items = (loss.items || []).map(function (it) { return Object.assign({}, it); }), put = {}, m = function () { return items.filter(function (it) { return inSlot(it.flag) && !root.WCCombat.isCharge(it.item_type_id, types); }); };
    var lead = us.filter(function (u) { return isGun(u[0], types) || (types.cat(u[0]) === 8 && Object.keys(TAKES).some(function (g) { return TAKES[g].indexOf(types.group(u[0])) >= 0; })); })[0];
    var arm = lead && m().filter(function (it) { return isWeapon(it.item_type_id, types); }), to = 0, n = {};
    if (arm && arm.length) {
      if (isGun(lead[0], types)) to = arm.some(function (it) { return it.item_type_id === lead[0]; }) ? 0 : lead[0];
      else if (!arm.some(function (it) { return fires(it.item_type_id, lead[0], types); })) {
        pool.forEach(function (x) { x.m.forEach(function (ty) { if (fires(ty, lead[0], types)) n[ty] = (n[ty] || 0) + 1; }); });
        to = +Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0] || launcherFor(lead[0], arm[0].item_type_id, types);
      }
      if (to) { arm.forEach(function (it) { it.item_type_id = to; }); put[to] = 1; }
    }
    us.forEach(function (u) {
      var ty = u[0], g = types.group(ty); if (types.cat(ty) !== 7 || !g || isWeapon(ty, types)) return;
      var on = m(); if (on.some(function (it) { return it.item_type_id === ty; })) return;
      var at = on.filter(function (it) { return types.group(it.item_type_id) === g && !us.some(function (v) { return v[0] === it.item_type_id; }); })[0];
      if (at) { at.item_type_id = ty; put[ty] = 1; }
    });
    return { items: items, put: put };
  }
  // ---- what a fit is for ----
  /* Losses of one hull are different ships: a brawler with a scrambler and two webs, a kiter with a disruptor, a hauler.
     The fit closest to all of them is a bit of each (owner, 2026-12-23: "자주쓰였던 모듈들을 합쳐놓은 느낌"), so the losses are
     sorted by purpose first: webs (0, 1, 2 or more), scrambler or disruptor, the layer that holds, and the weapon with its
     reach. FAR: turrets that shoot far (artillery, railguns, beams), each number the step from the one before */
  // TOOLS: other modules that say what a ship is for, told with the weapon
  var TOOLS = { cyno: 1, ecm: 1, links: 1, neut: 1, remoteRep: 1, damp: 1, smartbomb: 1 }, FAR = {}, WEB = 65, HOLD = 52, BUBBLE = 899;
  ('ck 2 1 2 2 2 2 1 n 1 4 1 4 1 1r 4 2 3 2 2 1rn 14 g 14 8 8 8 8 g g 8 g g 9 8 8 8 8 8 4r 7d b a 2d0 2 2 2 26 2 2 2 10 2 2 2 2o 2 2 2 2m 2 2 2 26 2 2 2 22 2 2 4 10 2 2 2 22 2 2 2 y 2 2 2 y 2 2 2 y 2 2 2 y 2 2 2 y 2 2 2 14a 2 2 2 8a 2 2 2 4a 2 2 6 y 2 2 2 y 2 2 2 y 2 2 2 wt 2 8 2 2 2 19u 2 8 2 13e 1 4 2 2 1 9 2 4 6 4 4 4 2 1 2 2 3 2 2 2 1 u 1 1 1 1 2 2 1 1 2 2 1 1 1 1 1 a 1 ai 2 2 2 2 2 2 2 2t 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 a 2 2 2 a 2 2 2 6 2 2 2 11f 1 1 1 1 2 1 2 1 a 1 1 1 1 2 1 2 1 1 1 2 2 2 3 2 2 1 1 2 2 2 3 2 2 4t 1 4 1 2 1 3dy 2 6 3p 2 2 qk 2 4 2 4 2 1r5 4 2 4 4 2 adl 4 4 2xr 1 1 1 1 1 j 1 1 1 1 e 1 1 1 1').split(' ').reduce(function (n, x) { n += parseInt(x, 36); FAR[n] = 1; return n; }, 0);
  function aimOf(items, types) {
    var CB = root.WCCombat, o = CB.slots(items, types), web = 0, h = {}, arm = {}, gun = 0, far = 0;
    ['high', 'mid', 'low'].forEach(function (s) { Object.keys(o[s]).forEach(function (ty) {
      var g = types.group(+ty), n = o[s][ty];
      if (g === WEB) web += n; else if (g === HOLD) h[CB.SCRAM[ty] ? 'scram' : 'point'] = 1; else if (g === BUBBLE) h.bubble = 1;
      if (isWeapon(+ty, types)) arm[ty] = n;
    }); });
    Object.keys(arm).forEach(function (ty) { if (!gun || arm[ty] > arm[gun]) gun = +ty; });
    if (gun && isGun(gun, types) && types.group(gun) !== 1986) far = FAR[gun] ? 2 : 1;
    var tank = CB.tankOf(o, types).replace(/[BR]+$/, ''), hold = ['scram', 'point', 'bubble'].filter(function (k) { return h[k]; });
    return { web: web, hold: hold, gun: gun, far: far, key: [Math.min(web, 2), hold.join('+'), tank, gun ? types.group(gun) : 0, far].join() };
  }
  /* The purposes among losses ({m, t, sp, src, items}), the likeliest first: [{aim, p: its share, n, loss, agree, share:
     {module: share of the losses with this purpose that had it}}]. A loss counts by whose it is, how old it is, where it
     was, and by what the pilot was seen to use (us). The loss shown is a real one: the closest to the others of its
     purpose, and to all */
  function aims(list, space, us, types, now, ev) {
    var W = AIM.W, by = {}, z = 0, w = list.map(function (x) {
      var v = (W[x.src] || 1) * (!space || x.sp === space ? 1 : ELSE) * Math.exp(-Math.max(0, now - x.t) / DAY / AIM.FADE) * (us ? Math.exp((ev || AIM.EV) * (has(x, us, types) - 1)) : 1);
      z += v; return v;
    });
    list.forEach(function (x, i) { var a = x.aim = x.aim || aimOf(x.items, types), g = by[a.key] = by[a.key] || { w: 0, l: [] }; g.w += w[i]; g.l.push(i); });
    return Object.keys(by).sort(function (a, b) { return by[b].w - by[a].w; }).slice(0, AIM.TOP).map(function (k, r) {
      var g = by[k], p = z ? g.w / z : 0, best = -1, bs = -1, ba = 0, share = {};
      if (r && p < AIM.LEAST) return null;
      g.l.forEach(function (i) {
        var s = 2 * w[i], a = 0, n = 0, once = {};   // s: a close and recent loss speaks for itself
        list.forEach(function (y, j) { if (j === i) return; var v = w[j] * over(list[i].m, y.m); a += v; n += w[j]; s += y.aim.key === k ? 2 * v : v; });
        if (s > bs) { bs = s; best = i; ba = n ? a / n : -1; }
        list[i].m.forEach(function (ty) { if (!once[ty]) { once[ty] = 1; share[ty] = (share[ty] || 0) + 1; } });
      });
      Object.keys(share).forEach(function (ty) { share[ty] = Math.round(share[ty] / g.l.length * 100) / 100; });
      return { aim: list[best].aim, p: p, n: g.l.length, loss: list[best], agree: ba, share: share };
    }).filter(Boolean);
  }
  function step(table, x) { for (var i = 0; i < table.length; i++) if (x < table[i][0]) return table[i][1]; return 0; }
  // us: what was seen in use; dressed: what of it is put onto the fit
  function pack(hull, from, loss, n, sure, share, types, us, dressed) {
    var CB = root.WCCombat, d = dressed && dressed.length ? dress(loss, dressed, dressed.pool || [], types) : null, items = d ? d.items : loss.items, a = aimOf(items, types);
    var x = { hull: hull, from: from, id: loss.id, at: loss.t * 1000, n: n, sure: loss.built ? 0 : sure, rack: CB.rackOf(items, types), tank: loss.built ? '' : CB.tankOf(CB.slots(items, types), types) };
    if (loss.built) x.built = 1; else x.aim = [a.web, a.hold.join('+'), a.gun, a.far, CB.flagsOf(CB.slots(items, types), types).filter(function (k) { return TOOLS[k]; }).slice(0, 2).join('+')];
    if (share) { x.share = {}; modules(items, types).forEach(function (ty) { if (share[ty]) x.share[ty] = share[ty]; }); }
    if (d && Object.keys(d.put).length) x.put = d.put;
    if (d) dressed.forEach(function (u) { if (inBay(u[0], types) && !x.rack.bay.some(function (b) { return b[0] === u[0]; })) x.rack.bay.unshift([u[0], 0]); });
    return tell(x, us);
  }
  function tell(x, us) { if (us && us.length) x.seen = us.map(function (u) { return u.slice(0, 3); }); return x; }
  // the pilot's last own loss of a hull, with what they were seen to use since; their fits for another purpose beside it
  function own(hull, l, types, now, us) {
    var since = (us || []).filter(function (u) { return u[2] > l[0].t; }), last = l.slice(0, 20), g, x; since.pool = l;
    g = aims(last, '', null, types, now);
    var mine = g.filter(function (y) { return y.aim.key === l[0].aim.key; })[0], n = last.filter(function (y) { return y.aim.key === l[0].aim.key; }).length;
    x = pack(hull, 'own', l[0], l.length, step(SURE.own, (now - l[0].t) / DAY), n >= 3 && mine ? mine.share : null, types, us, since);
    if (l[0].built) return x;
    x.k = n; x.of = last.length;
    g = g.filter(function (y) { return y !== mine; }).slice(0, AIM.TOP - 1);
    if (g.length) x.alts = g.map(function (y) { var a = pack(hull, 'own', y.loss, l.length, 0, y.n >= 3 ? y.share : null, types); a.k = y.n; return a; });
    return x;
  }
  // the pilot's own fits from killmails at hand: {hull: fit}
  function ownFits(kms, id, types, now, used) {
    var by = {};
    (Array.isArray(kms) ? kms : []).forEach(function (k) { var v = k && k.victim; if (v && v.character_id === id && v.ship_type_id && !by[v.ship_type_id]) by[v.ship_type_id] = 1; });
    Object.keys(by).forEach(function (h) {
      var l = lossesOf(kms, +h, types).filter(function (x) { return x.who === id; });
      if (l.length) by[h] = own(+h, l, types, now, used && used[h]); else delete by[h];
    });
    return by;
  }
  /* who: {id, corp, ally, space, own: ownFits(), used: seen(), all: true when every loss of the pilot was read, near: not from everybody's losses}; zk(url) -> killmails.
     The pilot's own fit when there is one; else the likeliest purposes among the losses of the corporation, the alliance
     and everybody, asked in turn until there are enough. -> the fit, with the other purposes in alts */
  function find(who, hull, zk, types, now) {
    var mine = who.own && who.own[hull], us = (who.used && who.used[hull]) || [], told = us.filter(function (u) { return types.cat(u[0]); }), by = !who.near && told.length ? told : null;
    var table = by && by.some(function (u) { return now - u[2] < SEEN.TRIED * DAY; }) ? SURE.seen : SURE.pool, list = [], of = {}, had = {}, raw = [], ask = function (path) { return Promise.resolve(zk(ZK + '/api/losses/' + path + 'shipTypeID/' + hull + '/')).then(function (l) { return lossesOf(l, hull, types); }); };
    var from = function (kind, path) {
      return ask(path).then(function (l) {
        raw = raw.concat(l);
        peers(l, who.id, now, PEERS[kind]).forEach(function (x) { if (had[x.who]) return; had[x.who] = 1; x.src = kind; list.push(x); of[kind] = (of[kind] || 0) + 1; });
      }).catch(function (e) { if (!list.length) throw e; });   // no answer is not the same as no loss; what was found is kept
    };
    if (mine) return Promise.resolve(mine);
    return (who.all ? Promise.resolve([]) : ask('characterID/' + who.id + '/')).then(function (l) {
      l = l.filter(function (x) { return x.who === who.id; });
      if (l.length) return own(hull, l, types, now, us);
      return [['corp', who.corp >= 98e6 && 'corporationID/' + who.corp + '/'], ['ally', who.ally && 'allianceID/' + who.ally + '/']].concat(who.near ? [] : [['all', '']]).reduce(function (p, g) {
        return p.then(function () { return g[1] === '' || g[1] ? (list.length >= AIM.NEED ? null : from(g[0], g[1])) : null; });
      }, Promise.resolve()).then(function () {
        if (!list.length) return us.length ? tell({ hull: hull, from: 'seen' }, us) : null;   // no fit anywhere, but it was seen in use
        var put = by ? by.slice() : null, l = aims(list, who.space, told.length ? told : null, types, now, who.near ? AIM.EVG : AIM.EV).map(function (y, i) {
          if (put) put.pool = raw;
          var x = pack(hull, y.loss.src, y.loss, y.n, step(table, y.agree), y.n >= 3 ? y.share : null, types, i ? null : us, put);
          x.p = Math.round(y.p * 100) / 100;
          return x;
        }), x = l[0];
        x.of = of; if (l.length > 1) x.alts = l.slice(1);
        return x;
      });
    });
  }

  // ---- who is in which ship ----
  // the hulls of a pilot's killmails: {w: {hull: days flown, fading with age}, d: {hull: days}, n: days in all, last: {hull: s}}
  function flown(kms, id, now) {
    var o = { w: {}, d: {}, n: 0, last: {} }, seen = {};
    (Array.isArray(kms) ? kms : []).forEach(function (k) {
      if (!k || !k.killmail_time) return;
      var t = Date.parse(k.killmail_time) / 1000, d = Math.floor(t / DAY);
      [k.victim || {}].concat(k.attackers || []).forEach(function (a) {
        var h = a.character_id === id && a.ship_type_id;
        if (!h || seen[d + ':' + h]) return;
        seen[d + ':' + h] = 1;
        if (!seen[d]) { seen[d] = 1; o.n++; }
        o.w[h] = (o.w[h] || 0) + Math.exp(-Math.max(0, now - t) / DAY / M.FADE);
        o.d[h] = (o.d[h] || 0) + 1; o.last[h] = Math.max(o.last[h] || 0, t);
      });
    });
    return o;
  }
  /* pilots: [{name, fl: flown()}], ships: [{type, n, names: [ship names]}] -> for each pilot {top: [[hull, chance]], out:
     chance of being on none of them, named: the hull with the pilot's name on it}. Every ship seats one pilot. */
  function match(pilots, ships) {
    var out = [], cap = ships.map(function (s) { return s.n; }), v = ships.map(function () { return 1; }), u, i, j, it, s;
    var L = pilots.map(function (p, i) {
      var w = {}, sum = 0, name = String(p.name).toLowerCase();
      Object.keys(p.fl.w).forEach(function (h) { w[h] = Math.pow(p.fl.w[h], M.POW); sum += w[h]; });
      out[i] = { named: 0 };
      return ships.map(function (x) {
        var b = Math.max(1, BASE[x.type] || 0) / 1e4, l = x.n * ((w[x.type] || 0) + M.A * b) / (sum + M.A) / b;
        if (name.length >= 3 && x.names.some(function (y) { return String(y).toLowerCase().indexOf(name) >= 0; })) { out[i].named = x.type; l *= M.NAMED; }
        return l;
      });
    });
    u = L.map(function () { return 1; });
    for (it = 0; it < 30; it++) {
      for (i = 0; i < L.length; i++) { for (s = M.OUT, j = 0; j < v.length; j++) s += L[i][j] * v[j]; u[i] = 1 / s; }
      for (j = 0; j < v.length; j++) { for (s = 0, i = 0; i < L.length; i++) s += L[i][j] * u[i]; v[j] = Math.min(1, cap[j] / (s || 1)); }
    }
    L.forEach(function (l, i) {
      var z = M.OUT, p = l.map(function (x, j) { z += x * v[j]; return x * v[j]; });
      out[i].out = M.OUT / z;
      out[i].top = ships.map(function (x, j) { return [x.type, p[j] / z]; }).sort(function (a, b) { return b[1] - a[1]; });
    });
    return out;
  }

  // ---- drawing (the opponent analysis uses these too) ----
  // o: {t, name(type), hull(type), date(ms)}
  // a loss drawn as the game's fitting window: high slots on top, mid on the right, low at the bottom, rigs and
  // subsystems on the left. A dashed module (x.odd) is on half or fewer of the losses behind the fit.
  // One put on from what was seen on kills, or confirmed by it, has a frame of its own (x.sure1).
  var RING = { high: 0, mid: 90, low: 180, rig: 250, sub: 289, svc: 292 }, RACKS = ['high', 'mid', 'low', 'rig', 'sub', 'svc'], STEP = 11.2, RAD = 43.5;
  function pct(x) { return Math.round(x * 100) + '%'; }
  function img(ty, size) { return '<img class="opi-ic" src="https://images.evetech.net/types/' + (+ty) + '/icon?size=32" width="' + size + '" height="' + size + '" alt="" loading="lazy">'; }
  function ring(x, o) {
    var k = x.rack, h = '';
    RACKS.forEach(function (s, si) {
      var list = s === 'svc' ? (k[s] || []).slice(0, 5) : k[s] || [], all = si < 4 && x.slots && !(k.sub || []).length ? Math.max(list.length, x.slots[si] || 0) : list.length;
      for (var i = 0; i < all; i++) {
        var a = (RING[s] + (i - (all - 1) / 2) * STEP) * Math.PI / 180, ty = list[i], name = ty ? o.name(ty) + (x.share && x.share[ty] ? ' · ' + pct(x.share[ty]) : '') + (x.sure1 && x.sure1[ty] ? ' · ' + o.t('fit.seen') : '') : o.t('opi.fit.empty', o.t('opi.slot.' + s));
        h += '<button type="button" class="opi-mod m-' + s + (ty ? (x.sure1 && x.sure1[ty] ? ' seen' : x.odd && x.odd[ty] && s !== 'sub' ? ' odd' : '') : ' none') + '" data-opi-mod style="left:' + (50 + RAD * Math.sin(a)).toFixed(2) + '%;top:' + (50 - RAD * Math.cos(a)).toFixed(2) + '%" title="' + esc(name) + '" aria-label="' + esc(o.t('opi.slot.' + s) + ': ' + name) + '">' +
          (ty ? '<img src="https://images.evetech.net/types/' + (+ty) + '/icon?size=64" alt="" loading="lazy">' : '') + '</button>';
      }
    });
    return '<div class="opi-ring"><img class="opi-hull" src="https://images.evetech.net/types/' + (+x.hull) + '/render?size=256" alt="' + esc(o.hull(x.hull)) + '" loading="lazy">' + h + '</div>' +
      '<p class="opi-mod-name" aria-live="polite">' + esc(o.t('opi.fit.tap')) + '</p>' +
      (k.bay && k.bay.length ? '<p class="opi-bay">' + k.bay.map(function (b) { return '<span title="' + esc(o.name(b[0])) + '">' + img(b[0], 22) + esc(o.name(b[0])) + (b[1] ? ' ×' + b[1] : '') + '</span>'; }).join('') + '</p>' : '');
  }
  // a click on a module writes its name under the ring
  // or, on a purpose, shows its fit. go(page, hull, rack): takes the fit to another page (the appraisal, the gank calculator)
  function tap(e, go) {
    var f = go && e.target.closest('[data-fit-go]');
    if (f) { var x = JSON.parse(f.dataset.fit); go(f.dataset.fitGo, x.hull, x.rack); return true; }
    var m = e.target.closest('[data-opi-mod]'), a = e.target.closest('[data-fit-aim]');
    if (a) {
      var set = a.closest('.fit-set');
      [].forEach.call(set.querySelectorAll('[data-fit-aim]'), function (b) { b.setAttribute('aria-pressed', String(b === a)); });
      [].forEach.call(set.querySelectorAll('[data-aim]'), function (b) { b.hidden = b.dataset.aim !== a.dataset.fitAim; });
      return true;
    }
    if (!m) return false;
    var out = m.closest('.opi-ring').nextElementSibling;
    out.textContent = m.title; out.classList.add('on');
    return true;
  }
  // the purpose of a fit in words: what holds, how many webs, how it is tanked; below it the weapon, its reach, other tools
  function aimText(x, o) {
    var a = x.aim, t = o.t, l = [], m = [];
    if (a[1]) a[1].split('+').forEach(function (k) { l.push(t('fit.a.' + k)); });
    if (a[0]) l.push(a[0] === 1 ? t('fit.a.web') : a[0] === 2 ? t('fit.a.web2') : t('fit.a.webs', a[0]));
    if (!l.length) l.push(t('fit.a.free'));
    if (x.tank) l.push(t('opi.tank.' + x.tank));
    m.push(a[2] ? o.name(a[2]) + (a[3] ? ' (' + t(a[3] === 2 ? 'fit.a.far' : 'fit.a.near') + ')' : '') : t('fit.a.noGun'));
    if (a[4]) a[4].split('+').forEach(function (k) { m.push(t('opi.fl.' + k)); });
    return esc(l.join(' · ')) + '<br><span class="note">' + esc(m.join(' · ')) + '</span>';
  }
  // a find() result: the purposes with their chance (of a pilot's own losses: how many), and the fit of the one picked
  function fitHtml(x, o) {
    var t = o.t, told = (x.seen || []).slice(0, 6), l = [x].concat(x.alts || []);
    var used = told.length ? '<p class="fit-seen"><b>' + esc(t('fit.seen')) + '</b> ' + told.map(function (u) { return '<span title="' + esc(o.date(u[2] * 1000)) + '">' + img(u[0], 20) + esc(o.name(u[0])) + ' <span class="note">' + esc(t('fit.seenN', u[1])) + '</span></span>'; }).join('') + '</p>' : '';
    if (!x.rack) return used + '<p class="note">' + esc(t('fit.none')) + '</p>';
    if (!x.aim) return fitOne(x, x, o, used);
    var line = function (y) { return (y.aim[2] ? img(y.aim[2], 24) : '<i class="fit-nogun"></i>') + '<span>' + aimText(y, o) + '</span>' + (y.from === 'own' ? (x.of > 1 ? '<b>' + esc(t('opi.fit.lost', y.k)) + '</b>' : '') : '<b>' + esc(t('fit.p', pct(Math.min(0.97, y.p)))) + '</b>'); };
    if (l.length < 2) return '<p class="fit-aim fit-aim1">' + line(x) + '</p>' + fitOne(x, x, o, used);
    return '<div class="fit-set"><div class="fit-aims" role="group" aria-label="' + esc(t('fit.aims')) + '">' + l.map(function (y, i) { return '<button type="button" class="fit-aim" data-fit-aim="' + i + '" aria-pressed="' + (!i) + '">' + line(y) + '</button>'; }).join('') + '</div>' +
      used + l.map(function (y, i) { return '<div data-aim="' + i + '"' + (i ? ' hidden' : '') + '>' + fitOne(y, x, o, '') + '</div>'; }).join('') + '</div>';
  }
  function goHtml(z, o) {
    var fit = esc(JSON.stringify({ hull: z.hull, rack: z.rack }));
    return '<p class="fit-go">' + [['ap', 'fit.goPrice']].concat(z.built ? [] : [['gank', 'fit.goGank']]).map(function (g) { return '<button type="button" class="link" data-fit-go="' + g[0] + '" data-fit="' + fit + '">' + esc(o.t(g[1])) + '</button>'; }).join('') + '</p>';
  }
  // one fit (y) of the result x: where it is from in one line, the ring, and the module names folded
  function fitOne(z, x, o, used) {
    var t = o.t, km = function (s) { return '<a class="zk" href="' + ZK + '/kill/' + (+z.id) + '/" target="_blank" rel="noopener">' + esc(s) + '</a>'; };
    var y = Object.assign({}, z, { odd: {}, sure1: {}, slots: x.slots }), f = x.of || {}, all = (f.corp || 0) + (f.ally || 0) + (f.all || 0);
    (x.seen || []).forEach(function (u) { y.sure1[u[0]] = 1; });
    Object.keys(z.put || {}).forEach(function (ty) { y.sure1[ty] = 1; });
    Object.keys(z.share || {}).forEach(function (ty) { if (z.share[ty] <= 0.5) y.odd[ty] = 1; });
    var src = z.from === 'own' ? '<b>' + km(t('fit.own', o.date(z.at))) + '</b>' : all && !z.built ? '<b>' + esc(t('fit.of', all, z.n)) + '</b> · ' + km(o.date(z.at)) + '<br><span class="note">' + esc(['corp', 'ally', 'all'].filter(function (k) { return f[k]; }).map(function (k) { return t('fit.of.' + k, f[k]); }).join(' · ')) + '</span>' :
      '<b>' + esc(t('fit.' + z.from + (z.built ? 'B' : ''), z.n)) + '</b> · ' + km(o.date(z.at));
    return '<p class="opi-fit-src">' + src + (z.tank && !z.aim ? ' <span class="opi-tag">' + esc(t('opi.tank.' + z.tank)) + '</span>' : '') + (z.sure ? ' <span class="opi-tag opi-ai">' + esc(t('fit.sure', pct(z.sure))) + '</span>' : '') + '</p>' + used + ring(y, o) + (o.go ? goHtml(z, o) : '') +
      '<details class="tip"><summary>' + esc(t('opi.fit.names')) + '</summary>' + RACKS.filter(function (s) { return (z.rack[s] || []).length; }).map(function (s) {
        var n = {}, l = z.rack[s].filter(function (ty) { n[ty] = (n[ty] || 0) + 1; return n[ty] === 1; });
        return '<p class="opi-fit"><span class="note">' + esc(t('opi.slot.' + s)) + '</span> ' + esc(l.map(function (ty) { return o.name(ty) + (n[ty] > 1 ? ' ×' + n[ty] : ''); }).join(' · ')) + '</p>';
      }).join('') + '</details>';
  }
  // ESI's type of a hull -> its slots [high, mid, low, rig]
  function slotsOf(x) { return [14, 13, 12, 1137].map(function (a) { var v = ((x && x.dogma_attributes) || []).filter(function (y) { return y.attribute_id === a; })[0]; return v ? Math.round(v.value) : 0; }); }
  // the module and drone types of a fit, those for other purposes with it
  function typesIn(x) {
    var k = x.rack || {}, o = {}; (x.alts || []).forEach(function (y) { typesIn(y).forEach(function (ty) { o[ty] = 1; }); });
    (x.seen || []).slice(0, 6).forEach(function (u) { o[u[0]] = 1; }); RACKS.forEach(function (s) { (k[s] || []).forEach(function (ty) { o[ty] = 1; }); }); (k.bay || []).forEach(function (b) { o[b[0]] = 1; }); return Object.keys(o).map(Number);
  }
  function table() { var I = (root.WC_COMBAT && root.WC_COMBAT.items) || {}; return { group: function (ty) { return I[ty] ? I[ty][0] : 0; }, cat: function (ty) { return I[ty] ? I[ty][1] : 0; } }; }

  /* The panel of the d-scan & local intel card for a local list and a d-scan pasted one after the other (app/util.js).
     c: {t, lang(), nameLang(), load, save, loadScript, zk(url), esiPost(path, body), typeName(id, lang), typeSlots(id),
     mine(): the user's own characters by name, hull(type): a ship's name, analyse(id, name) optional} */
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
  function dateOf(ms, l) { return new Intl.DateTimeFormat(LOCALE[l] || 'en-US', { dateStyle: l === 'ko' || l === 'ja' ? 'long' : 'medium', timeZone: 'UTC' }).format(new Date(ms)); }
  function view(c) {
    var t = c.t, el = null, job = null, names = {};
    var low = function (s) { return String(s).toLowerCase(); };
    var draw = { go: !!c.toFit, t: t, name: function (ty) { return names[ty] || '#' + ty; }, hull: function (ty) { return c.hull(ty); }, date: function (ms) { return dateOf(ms, c.lang()); } };
    function mine() { var o = Object.create(null); (c.mine ? c.mine() : []).concat(c.load('intelMe', [])).forEach(function (n) { o[low(n)] = 1; }); return o; }
    function run(p) {
      var key = p.names.join('\n') + '|' + p.ships.map(function (s) { return s.type + 'x' + s.n + s.names.join(); }).join(), me = mine();
      if (job && job.key === key && !p.again && !job.err) { render(); return Promise.resolve(); }
      var J = job = { key: key, p: p, busy: true, err: '', list: [], done: 0, more: 0, me: p.names.some(function (n) { return me[low(n)]; }) };
      var left = p.names.filter(function (n) { return !me[low(n)]; });
      J.all = left.length;
      // a full local is more pilots than zKillboard should be asked for: then only those whose name a ship carries
      if (left.length > M.MAX) left = left.filter(function (n) { return n.length >= 3 && p.ships.some(function (s) { return s.names.some(function (y) { return low(y).indexOf(low(n)) >= 0; }); }); }).slice(0, M.MAX), J.more = 1;
      render();
      if (!left.length || !p.ships.length) { J.busy = false; render(); return Promise.resolve(); }
      return Promise.all([c.esiPost('/universe/ids', left), root.WCCombat || c.loadScript('app/opcombat.js'), root.WC_COMBAT || c.loadScript('data/combat.js')]).then(function (r) {
        J.list = ((r[0] && r[0].characters) || []).map(function (x) { return { id: x.id, name: x.name, fl: flown([], x.id, 0) }; });
        if (!J.list.length) return null;
        return c.esiPost('/characters/affiliation', J.list.map(function (x) { return x.id; }));
      }).then(function (aff) {
        (aff || []).forEach(function (a) { J.list.forEach(function (x) { if (x.id === a.character_id) { x.corp = a.corporation_id; x.ally = a.alliance_id || 0; } }); });
        if (J === job) render();
        var now = Date.now() / 1000, types = table();
        return J.list.reduce(function (q, x) {
          return q.then(function () {
            if (J !== job) return null;
            return Promise.resolve(c.zk(ZK + '/api/characterID/' + x.id + '/')).then(function (l) {
              l = Array.isArray(l) ? l : [];
              var sp = {}; l.forEach(function (k) { var s = spaceOf(k); if (s) sp[s] = (sp[s] || 0) + 1; });
              x.fl = flown(l, x.id, now); x.used = seen(l, x.id, now); x.own = ownFits(l, x.id, types, now, x.used); x.all = l.length < 200;
              x.space = Object.keys(sp).sort(function (a, b) { return sp[b] - sp[a]; })[0] || '';
              J.done++; if (J === job) render();
            });
          });
        }, Promise.resolve());
      }).then(function () {
        if (J !== job) return null;
        var r = match(J.list, p.ships);
        J.list.forEach(function (x, i) { x.m = r[i]; });
        J.list.sort(function (a, b) { return (b.m.named ? 1 : 0) - (a.m.named ? 1 : 0) || b.m.top[0][1] - a.m.top[0][1]; });
        J.busy = false; render();
        return alone() ? show(0) : null;
      }).catch(function (e) { J.busy = false; J.err = String((e && e.message) || e); if (J === job) render(); });
    }
    // the ship a pilot is taken to be in: the one the user picked, the one with the pilot's name on it, or the likeliest.
    // With several pilots a guess barely better than a coin among the ships is not named (VAGUE)
    var VAGUE = 0.35;
    function seat(x, one) { return x.pick || x.m.named || (one || x.m.top[0][1] >= VAGUE ? x.m.top[0][0] : 0); }
    function alone() { return job.list.length === 1 && !job.more; }
    // the fit of that ship, or of the one picked among the candidates
    function show(i, pick) {
      var J = job, x = J && J.list[i];
      if (!x || !x.m || x.looking) return Promise.resolve();
      if (pick) x.pick = pick;
      var hull = seat(x, alone()), lang = c.nameLang() || c.lang();
      x.fits = x.fits || {}; x.err = ''; x.open = 1;
      if (!hull || x.fits[hull] !== undefined) { render(); return Promise.resolve(); }
      x.looking = true; render();
      return find(x, hull, c.zk, table(), Date.now() / 1000).then(function (f) {
        if (!f) { x.fits[hull] = 0; return null; }
        return Promise.all([Promise.resolve(c.typeSlots ? c.typeSlots(hull) : null).then(function (n) { if (Array.isArray(n) && n.some(Boolean)) f.slots = n; }, function () { /* drawn without empty slots */ })]
          .concat(typesIn(f).filter(function (ty) { return !names[ty]; }).map(function (ty) { return Promise.resolve(c.typeName(ty, lang)).then(function (n) { if (n) names[ty] = n; }, function () { /* its number is shown */ }); })))
          .then(function () { x.fits[hull] = f; });
      }).catch(function (e) { x.err = String((e && e.message) || e); }).then(function () { x.looking = false; if (J === job) render(); });
    }
    function row(x, i, one) {
      var m = x.m, hull = m ? seat(x, one) : 0, fl = x.fl, f = hull && x.open && x.fits ? x.fits[hull] : undefined, body = '', p = 0;
      var h = '<li class="fit-row"><div class="fit-who">' + (hull ? img(hull, 32) : '<span class="fit-blank"></span>') + '<div><div><b><a class="zk" href="' + ZK + '/character/' + (+x.id) + '/" target="_blank" rel="noopener">' + esc(x.name) + '</a></b>';
      if (m) {
        m.top.forEach(function (y) { if (y[0] === hull) p = y[1]; });
        h += ' <span class="fit-arrow" aria-hidden="true">→</span> <b class="fit-hull">' + esc(hull ? c.hull(hull) : t('opi.in.unsure')) + '</b>' +
          (hull ? ' <span class="opi-tag opi-ai">' + esc(m.named === hull ? t('fit.named') : t('fit.p', pct(Math.min(0.97, Math.max(0.01, p))))) + '</span>' : '') + '</div>';
        var why = [hull && fl.d[hull] ? t('fit.flew', fl.n, fl.d[hull]) : fl.n ? (hull ? t('fit.never') : t('fit.neverAny')) : t('fit.nolog')];
        if (!m.named && m.out >= 0.15) why.push(t('fit.out', pct(m.out)));
        h += '<div class="note">' + esc(why.join(' · ')) + '</div>';
        var alt = m.top.filter(function (y) { return y[0] !== hull && (y[1] >= 0.05 || x.pick); }).slice(0, 4);
        if (alt.length) h += '<div class="note fit-alt">' + esc(t('fit.alt')) + ' ' + alt.map(function (y) { return '<button type="button" class="link" data-fit-pick="' + i + ':' + y[0] + '"' + (x.looking ? ' disabled' : '') + '>' + esc(c.hull(y[0]) + (y[1] >= 0.01 ? ' ' + pct(y[1]) : '')) + '</button>'; }).join(' ') + '</div>';
      } else h += '</div>';
      h += '</div></div><div class="fit-act">' + (hull && !x.looking && (x.err || (!one && !x.open)) ? '<button type="button" class="mbtn" data-fit-show="' + i + '">' + esc(t('fit.show')) + '</button>' : '') +
        (c.analyse ? '<button type="button" class="link" data-fit-an="' + i + '">' + esc(t('opi.run')) + '</button>' : '') +
        '<button type="button" class="link" data-fit-me="' + i + '">' + esc(t('fit.me')) + '</button></div>';
      if (x.looking) body = t('fit.look'); else if (x.err) body = t('fit.fail'); else if (f === 0) body = t('fit.none');
      if (body) h += '<p class="note fit-body" role="status">' + esc(body) + '</p>';
      else if (f) h += '<div class="fit-body">' + fitHtml(f, draw) + '</div>';
      return h + '</li>';
    }
    function html() {
      var J = job, head = '<h3 class="opi-h">' + esc(t('fit.title')) + ' <span class="opi-tag">' + esc(t('opi.est')) + '</span></h3>', say = function (s) { return '<p class="note" role="status">' + esc(s) + '</p>'; };
      if (!J) return '';
      if (!J.p.ships.length) return head + say(t('fit.noShip'));
      if (!J.all) return head + say(t('fit.noPilot'));
      if (J.err) return head + say(t('intel.err', J.err));
      if (J.busy) return head + say(t('fit.busy', J.done, J.list.length || J.all));
      if (!J.list.length) return head + say(J.more ? t('fit.many', J.all) : t('fit.noPilot'));
      var one = alone(), n = J.p.ships.reduce(function (s, x) { return s + x.n; }, 0);
      return head + (one ? '<p class="opi-lead">' + esc(t('fit.one', J.list[0].name, n)) + '</p>' : J.more ? say(t('fit.many', J.all)) : '') + '<ul class="fit-list' + (one ? ' fit-one' : '') + '">' + J.list.map(function (x, i) { return row(x, i, one); }).join('') + '</ul>' +
        (J.me ? '' : say(t('fit.meNote'))) + '<details class="tip"><summary>' + esc(t('fit.q')) + '</summary><p class="note">' + esc(t('fit.note')) + '</p></details>';
    }
    function render() {
      if (!el) return;
      var open = [].map.call(el.querySelectorAll('details'), function (d) { return d.open; });
      el.innerHTML = html(); el.hidden = !job;
      [].forEach.call(el.querySelectorAll('details'), function (d, k) { d.open = !!open[k]; });
    }
    return {
      mount: function (box) {
        el = box;
        el.addEventListener('click', function (e) {
          if (tap(e, c.toFit)) return;
          var b = e.target.closest('[data-fit-show]'), m = e.target.closest('[data-fit-me]'), a = e.target.closest('[data-fit-an]');
          var p = e.target.closest('[data-fit-pick]');
          if (b) show(+b.dataset.fitShow);
          if (p) show(+p.dataset.fitPick.split(':')[0], +p.dataset.fitPick.split(':')[1]);
          if (a) c.analyse(job.list[+a.dataset.fitAn].id, job.list[+a.dataset.fitAn].name);
          if (m) { c.save('intelMe', c.load('intelMe', []).concat([job.list[+m.dataset.fitMe].name]).slice(-30)); run({ names: job.p.names, ships: job.p.ships, again: true }); }
        });
      },
      run: run, show: show, render: function () { names = {}; if (job) job.list.forEach(function (x) { x.fits = null; x.open = 0; }); render(); if (job && !job.busy && alone()) show(0); },
      clear: function () { job = null; render(); }
    };
  }

  root.WCFit = { SURE: SURE, MATCH: M, modules: modules, over: over, aims: aims, aimOf: aimOf, AIM: AIM, lossesOf: lossesOf, peers: peers, spaceOf: spaceOf, ownFits: ownFits, seen: seen, dress: dress, SEEN: SEEN, find: find, flown: flown, match: match, ring: ring, fitHtml: fitHtml, typesIn: typesIn, slotsOf: slotsOf, tap: tap, view: view, POD: POD };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCFit;
})(typeof window !== 'undefined' ? window : globalThis);
