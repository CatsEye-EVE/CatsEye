/* Whose fit is on a hull nobody saw lost, and who on local sits in which ship on the d-scan. window.WCFit.
   A fit is public only when a ship is lost, so a pilot who never lost a hull has none on record. find() then looks at
   what others in the pilot's corporation, alliance and at last everyone lost of that hull, and gives the fit closest to
   all of them. match() pairs the pilots of a local list with the ships of a d-scan by what each one flies.
   Measured on 1.87 million losses and 5 months of killmails, June to December 2026 (each number is from the weeks after
   the ones the estimate was made from):
   - share of modules that were the same on the next loss: the pilot's own last fit 74% (82% within two weeks, 65% after
     half a year), a corporation mate's 55%, an alliance mate's 40%, anybody's 33%. A group whose fits agree with each
     other tells more: that is the table SURE;
   - one pilot and four ships on the scan: right 68% of the time (26% by chance), and 92% when it says 80% or more.
   A kill names what each attacker used last: a gun, a missile, a drone, a scrambler (seen(), owner 2026-12-23). Tested on
   losses of December 2026 with everything before them (public archives, 70 days): a gun or a module seen in the last three
   days was on 9 of 10 of the ships lost next, after a month on 5 to 6 of 10. For a hull never lost, choosing the fit by it
   and putting it on (dress()) got 81% of the weapons right instead of 60%, and 63% of all modules instead of 56% (1,070
   losses, this code); on the pilot's own fit of more than two weeks ago 81% of the weapons instead of 76%. The typical fit of a corporation or an alliance did not
   get better, so there it is only told (near). */
(function (root) {
  'use strict';
  var DAY = 86400, ZK = 'https://zkillboard.com', POD = { 29: 1, 31: 1 };
  // [agreement below, share of modules right]; own: [days since the loss, share]; one: a single loss of the group
  var SURE = { own: [[14, 0.81], [30, 0.76], [60, 0.72], [120, 0.69], [200, 0.65]],
    corp: [[0.31, 0.34], [0.52, 0.40], [0.69, 0.53], [0.88, 0.66], [2, 0.78]], ally: [[0.33, 0.24], [0.43, 0.32], [0.53, 0.40], [0.69, 0.48], [2, 0.64]],
    all: [[0.29, 0.20], [0.35, 0.26], [0.39, 0.33], [0.43, 0.37], [0.49, 0.40], [2, 0.43]], one: { corp: 0.42, ally: 0.33, all: 0.2 } };
  // the same for a fit chosen by what the pilot was seen to use (from November 2026, held on December within 0.05)
  var SURE_SEEN = { corp: [[0.49, 0.52], [0.72, 0.65], [0.88, 0.79], [0.97, 0.90], [2, 0.93]], ally: [[0.45, 0.47], [0.61, 0.56], [0.79, 0.70], [0.93, 0.85], [2, 0.94]],
    all: [[0.37, 0.40], [0.47, 0.50], [0.55, 0.55], [0.68, 0.65], [2, 0.81]], one: { corp: 0.6, ally: 0.5, all: 0.3 } };
  // HALF: days in which what was seen fades to a third; PICK, ADD: how much it counts in the choice; TRIED: older than
  // this it was not tested, and the share of a fit without it is told
  var SEEN = { HALF: 10, PICK: 4, ADD: 0.5, TRIED: 60, TOP: 8, HULLS: 14 };
  var GUNS = { 53: 1, 55: 1, 74: 1, 1986: 1 };   // groups of turrets; TAKES: launchers and the groups of missiles they fire
  var TAKES = { 506: [386, 656, 396], 507: [387, 648], 508: [89, 657], 509: [384, 653, 394], 510: [385, 655, 395], 511: [384, 653, 394], 524: [476, 1678], 771: [772, 654], 862: [90, 863, 864], 1245: [385, 655, 395], 1673: [476, 1678], 1674: [1019, 1677] };
  var ENOUGH = 0.5, YEAR = 365, PEERS = { corp: 40, ally: 40, all: 120 }, ELSE = 0.3;   // ELSE: weight of a loss in another kind of space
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
  // the fit closest to all the others -> {loss, agree: how alike they are, share: {module: share of the losses with it}}.
  // With us, what the pilot was seen to use, the losses that have it count more
  function typical(list, space, us, types) {
    var best = null, bs = -1, ba = 0, share = {}, a = us ? list.map(function (x) { return has(x, us, types); }) : null;
    var w = list.map(function (x, i) { return (!space || x.sp === space ? 1 : ELSE) * (a ? Math.exp(SEEN.PICK * (a[i] - 1)) : 1); });
    list.forEach(function (x, i) {
      var s = 0, n = 0, once = {};
      list.forEach(function (y, j) { if (i !== j) { s += w[j] * over(x.m, y.m); n += w[j]; } });
      s /= n || 1;
      if (s + (a ? SEEN.ADD * a[i] : 0) > bs) { bs = s + (a ? SEEN.ADD * a[i] : 0); ba = s; best = x; }
      x.m.forEach(function (ty) { if (!once[ty]) { once[ty] = 1; share[ty] = (share[ty] || 0) + 1; } });
    });
    Object.keys(share).forEach(function (ty) { share[ty] = Math.round(share[ty] / list.length * 100) / 100; });
    return best && { loss: best, agree: list.length > 1 ? ba : -1, share: share };
  }
  function step(table, x) { for (var i = 0; i < table.length; i++) if (x < table[i][0]) return table[i][1]; return 0; }
  // us: what was seen in use; dressed: what of it is put onto the fit
  function pack(hull, from, loss, n, sure, share, types, us, dressed) {
    var CB = root.WCCombat, d = dressed && dressed.length ? dress(loss, dressed, dressed.pool || [], types) : null, items = d ? d.items : loss.items;
    var x = { hull: hull, from: from, id: loss.id, at: loss.t * 1000, n: n, sure: loss.built ? 0 : sure, rack: CB.rackOf(items, types), tank: loss.built ? '' : CB.tankOf(CB.slots(items, types), types) };
    if (loss.built) x.built = 1;
    if (share) { x.share = {}; modules(items, types).forEach(function (ty) { if (share[ty]) x.share[ty] = share[ty]; }); }
    if (d && Object.keys(d.put).length) x.put = d.put;
    if (d) dressed.forEach(function (u) { if (inBay(u[0], types) && !x.rack.bay.some(function (b) { return b[0] === u[0]; })) x.rack.bay.unshift([u[0], 0]); });
    return tell(x, us);
  }
  function tell(x, us) { if (us && us.length) x.seen = us.map(function (u) { return u.slice(0, 3); }); return x; }
  // the pilot's last own loss of a hull, with what they were seen to use since
  function own(hull, l, share, types, now, us) {
    var since = (us || []).filter(function (u) { return u[2] > l[0].t; }); since.pool = l;
    return pack(hull, 'own', l[0], l.length, step(SURE.own, (now - l[0].t) / DAY), share, types, us, since);
  }
  // the pilot's own fits from killmails at hand: {hull: fit}
  function ownFits(kms, id, types, now, used) {
    var by = {};
    (Array.isArray(kms) ? kms : []).forEach(function (k) { var v = k && k.victim; if (v && v.character_id === id && v.ship_type_id && !by[v.ship_type_id]) by[v.ship_type_id] = 1; });
    Object.keys(by).forEach(function (h) {
      var l = lossesOf(kms, +h, types).filter(function (x) { return x.who === id; });
      if (l.length) by[h] = own(+h, l, l.length >= 3 ? typical(l.slice(0, 20)).share : null, types, now, used && used[h]); else delete by[h];
    });
    return by;
  }
  /* who: {id, corp, ally, space, own: ownFits(), used: seen(), all: true when every loss of the pilot was read, near: not from everybody's losses}; zk(url) -> killmails.
     The pilot's own fit when there is one; else the group whose fits tell most, asked in turn until one is good enough. */
  function find(who, hull, zk, types, now) {
    var mine = who.own && who.own[hull], best = null, us = (who.used && who.used[hull]) || [], by = who.near ? [] : us.filter(function (u) { return types.cat(u[0]); });
    if (!by.length) by = null;
    var table = by && us.some(function (u) { return now - u[2] < SEEN.TRIED * DAY; }) ? SURE_SEEN : SURE;
    var ask = function (path) { return Promise.resolve(zk(ZK + '/api/losses/' + path + 'shipTypeID/' + hull + '/')).then(function (l) { return lossesOf(l, hull, types); }); };
    var from = function (kind, path) {
      return ask(path).then(function (l) {
        var p = peers(l, who.id, now, PEERS[kind]), y = p.length && typical(p, who.space, by, types);
        if (!y) return;
        var sure = p.length > 1 ? step(table[kind], y.agree) : table.one[kind], put = by ? by.slice() : null;
        if (put) put.pool = l;
        if (!best || sure > got) got = sure, best = pack(hull, kind, y.loss, p.length, sure, p.length >= 3 ? y.share : null, types, us, put);
      }).catch(function (e) { if (!best) throw e; });   // no answer is not the same as no loss; a fit already found is kept
    };
    if (mine) return Promise.resolve(mine);
    var got = 0;
    return (who.all ? Promise.resolve([]) : ask('characterID/' + who.id + '/')).then(function (l) {
      l = l.filter(function (x) { return x.who === who.id; });
      if (l.length) return own(hull, l, null, types, now, us);
      return [['corp', who.corp >= 98e6 && 'corporationID/' + who.corp + '/'], ['ally', who.ally && 'allianceID/' + who.ally + '/']].concat(who.near ? [] : [['all', '']]).reduce(function (p, g) {
        return p.then(function () { return g[1] === '' || g[1] ? (best && got >= ENOUGH ? null : from(g[0], g[1])) : null; });
      }, Promise.resolve()).then(function () { return best || (us.length ? tell({ hull: hull, from: 'seen' }, us) : null); });   // no fit anywhere, but it was seen in use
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
  function tap(e) {
    var m = e.target.closest('[data-opi-mod]');
    if (!m) return false;
    var out = m.closest('.opi-ring').nextElementSibling;
    out.textContent = m.title; out.classList.add('on');
    return true;
  }
  // the source of a fit() result in one line, the ring, and the module names folded
  function fitHtml(x, o) {
    var t = o.t, km = function (s) { return '<a class="zk" href="' + ZK + '/kill/' + (+x.id) + '/" target="_blank" rel="noopener">' + esc(s) + '</a>'; };
    var told = (x.seen || []).slice(0, 6), y = Object.assign({}, x, { odd: {}, sure1: {} });
    var used = told.length ? '<p class="fit-seen"><b>' + esc(t('fit.seen')) + '</b> ' + told.map(function (u) { return '<span title="' + esc(o.date(u[2] * 1000)) + '">' + img(u[0], 20) + esc(o.name(u[0])) + ' <span class="note">' + esc(t('fit.seenN', u[1])) + '</span></span>'; }).join('') + '</p>' : '';
    if (!x.rack) return used + '<p class="note">' + esc(t('fit.none')) + '</p>';
    (x.seen || []).forEach(function (u) { y.sure1[u[0]] = 1; });
    Object.keys(x.put || {}).forEach(function (ty) { y.sure1[ty] = 1; });
    Object.keys(x.share || {}).forEach(function (ty) { if (x.share[ty] <= 0.5) y.odd[ty] = 1; });
    return '<p class="opi-fit-src">' + (x.from === 'own' ? '<b>' + km(t('fit.own', o.date(x.at))) + '</b>' : '<b>' + esc(t('fit.' + x.from + (x.built ? 'B' : ''), x.n)) + '</b> · ' + km(o.date(x.at))) +
      (x.tank ? ' <span class="opi-tag">' + esc(t('opi.tank.' + x.tank)) + '</span>' : '') + (x.sure ? ' <span class="opi-tag opi-ai">' + esc(t('fit.sure', pct(x.sure))) + '</span>' : '') + '</p>' + used + ring(y, o) +
      '<details class="tip"><summary>' + esc(t('opi.fit.names')) + '</summary>' + RACKS.filter(function (s) { return (x.rack[s] || []).length; }).map(function (s) {
        var n = {}, l = x.rack[s].filter(function (ty) { n[ty] = (n[ty] || 0) + 1; return n[ty] === 1; });
        return '<p class="opi-fit"><span class="note">' + esc(t('opi.slot.' + s)) + '</span> ' + esc(l.map(function (ty) { return o.name(ty) + (n[ty] > 1 ? ' ×' + n[ty] : ''); }).join(' · ')) + '</p>';
      }).join('') + '</details>';
  }
  // ESI's type of a hull -> its slots [high, mid, low, rig]
  function slotsOf(x) { return [14, 13, 12, 1137].map(function (a) { var v = ((x && x.dogma_attributes) || []).filter(function (y) { return y.attribute_id === a; })[0]; return v ? Math.round(v.value) : 0; }); }
  // the module and drone types of a fit
  function typesIn(x) { var k = x.rack || {}, o = {}; (x.seen || []).slice(0, 6).forEach(function (u) { o[u[0]] = 1; }); RACKS.forEach(function (s) { (k[s] || []).forEach(function (ty) { o[ty] = 1; }); }); (k.bay || []).forEach(function (b) { o[b[0]] = 1; }); return Object.keys(o).map(Number); }
  function table() { var I = (root.WC_COMBAT && root.WC_COMBAT.items) || {}; return { group: function (ty) { return I[ty] ? I[ty][0] : 0; }, cat: function (ty) { return I[ty] ? I[ty][1] : 0; } }; }

  /* The panel of the d-scan & local intel card for a local list and a d-scan pasted one after the other (app/util.js).
     c: {t, lang(), nameLang(), load, save, loadScript, zk(url), esiPost(path, body), typeName(id, lang), typeSlots(id),
     mine(): the user's own characters by name, hull(type): a ship's name, analyse(id, name) optional} */
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
  function dateOf(ms, l) { return new Intl.DateTimeFormat(LOCALE[l] || 'en-US', { dateStyle: l === 'ko' || l === 'ja' ? 'long' : 'medium', timeZone: 'UTC' }).format(new Date(ms)); }
  function view(c) {
    var t = c.t, el = null, job = null, names = {};
    var low = function (s) { return String(s).toLowerCase(); };
    var draw = { t: t, name: function (ty) { return names[ty] || '#' + ty; }, hull: function (ty) { return c.hull(ty); }, date: function (ms) { return dateOf(ms, c.lang()); } };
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
          if (tap(e)) return;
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

  root.WCFit = { SURE: SURE, MATCH: M, modules: modules, over: over, typical: typical, lossesOf: lossesOf, peers: peers, spaceOf: spaceOf, ownFits: ownFits, seen: seen, dress: dress, SURE_SEEN: SURE_SEEN, SEEN: SEEN, find: find, flown: flown, match: match, ring: ring, fitHtml: fitHtml, typesIn: typesIn, slotsOf: slotsOf, tap: tap, view: view, POD: POD };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCFit;
})(typeof window !== 'undefined' ? window : globalThis);
