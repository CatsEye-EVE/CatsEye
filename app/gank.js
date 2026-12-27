/* Gank check (utility tab): paste a fit, see its tank, what it is worth, and how many gank ships it takes
   in each highsec security band before CONCORD arrives, against what the gankers can expect to loot.
   Tank and turret numbers come from CCP's static data (data/tank.js, tools/build_tank.py) through the game's
   own modifier rules: skills at V, stacking penalties, damage controls exempt. Prices are Jita sell orders
   (app/mkt.js). Nothing leaves this device but the price request. window.WCGank. */
(function (root) {
  'use strict';
  // ---------- dogma ----------
  var HP = { s: 263, a: 265, h: 9 };
  // resonance attributes per layer, damage types in the order em, thermal, kinetic, explosive
  var RES = { s: [271, 274, 273, 272], a: [267, 270, 269, 268], h: [113, 110, 109, 111] };
  var LAYERS = ['s', 'a', 'h'];
  var DMG = [114, 118, 117, 116];
  var DMG_MULT = 64, ROF = 51, SKILL_LEVEL = 280;
  var REQ = [182, 183, 184, 1285, 1289, 1290];
  // sources the game never stacking-penalizes: ships, charges, skills, implants, subsystems; damage controls
  var FREE_CAT = { 6: 1, 8: 1, 16: 1, 20: 1, 32: 1 }, FREE_GRP = { 60: 1 };
  // active effects left off: the assault damage control's burst, siege modules (Bastion enabled on Marauders)
  var OFF_EFFECT = { 7012: 1 }, OFF_GROUP = { 515: 1 };
  var TURRETS = { 53: 1, 55: 1, 74: 1 };
  var OPS = [-1, 0, 1, 2, 3, 4, 5, 6, 7];

  // the 40px ship picture, with the game's Tech II / faction corner mark when it has one
  function shipPic(ship) {
    var im = '<img class="ds-img" src="https://images.evetech.net/types/' + (+ship) + '/icon?size=64" width="40" height="40" alt="">';
    return root.WCUtil && root.WCUtil.metaWrap ? root.WCUtil.metaWrap(im, ship, 40) : im;
  }
  function index(T) {
    if (T._ix) return T._ix;
    var a = {}, t = {}, x = {};
    T.a.forEach(function (r) { a[r[0]] = r; });
    T.t.forEach(function (r) { t[r[0]] = r; });
    (T.x || []).forEach(function (r) { x[r[0]] = r; });
    return (T._ix = { a: a, t: t, x: x, skills: T.t.filter(function (r) { return r[2] === 16; }).map(function (r) { return r[0]; }) });
  }
  function isShip(T, type) { var r = index(T).t[type]; return !!(r && r[2] === 6); }

  // the modes of a tactical destroyer that count here: d defense (resists, the Hecate's repairers), p propulsion (align
  // time). s, sharpshooter, changes neither and is the plain hull. A fit's text never says which one is on
  var MODES = ['d', 's', 'p'];
  function modesOf(T, ship) {
    var r = (T.m || []).filter(function (x) { return x[0] === ship; })[0];
    return r ? { d: r[1], s: 0, p: r[2] } : null;
  }

  // fit {ship: type id, mods: [{type, charge, off}], mode: type id of a destroyer's mode} -> {tank: {s|a|h: {hp, res: [4]}}, guns: [{type, volley: [4], cycle}]}
  function calc(T, fit) {
    var ix = index(T);
    function item(type, kind) {
      var r = ix.t[type];
      if (!r) return null;
      var base = {};
      for (var i = 0; i < r[4].length; i += 2) base[r[4][i]] = r[4][i + 1];
      return { type: type, grp: r[1], cat: r[2], eff: r[3], base: base, kind: kind, mods: {}, memo: {}, busy: {},
        req: REQ.map(function (a) { return base[a]; }).filter(Boolean) };
    }
    var ship = item(fit.ship, 'ship');
    if (!ship) return null;
    var chr = { type: 0, grp: 0, cat: 1, eff: [], base: {}, kind: 'char', mods: {}, memo: {}, busy: {}, req: [] };
    var skills = ix.skills.map(function (s) { return item(s, 'skill'); });
    var mods = [], charges = [];
    (fit.mods || []).forEach(function (m) {
      var it = item(m.type, 'mod');
      if (!it) return;
      it.off = !!m.off;
      mods.push(it);
      var c = m.charge && item(m.charge, 'charge');
      if (c) { it.charge = c; charges.push(c); }
    });
    var mode = fit.mode && item(fit.mode, 'mod');
    if (mode) mods.push(mode);
    var fitted = mods.concat(charges);
    function targets(src, m) {
      var dom = m[0] === 0 ? src : m[0] === 1 ? ship : chr, f = m[1];
      if (f === 0) return [dom];
      if (f === 4) return fitted.filter(function (x) { return x.req.indexOf(m[5]) >= 0; });
      if (dom !== ship) return [];
      if (f === 1) return mods;
      if (f === 2) return fitted.filter(function (x) { return x.grp === m[5]; });
      if (f === 3) return fitted.filter(function (x) { return x.req.indexOf(m[5]) >= 0; });
      return [];
    }
    // All published Bastion variants carry the active effect 6658. The SDE permits
    // one per Marauder. Keep the individual type's attributes and rig-set effects.
    function isBastion(m) {
      return m.grp === 515 && m.eff.some(function (k) { return T.e[k][0] === 6658; });
    }
    var bastion = ship.grp === 900 && mods.find(function (m) { return !m.off && isBastion(m); });
    function on(src, cat, id) {
      if (src.kind !== 'mod') return cat === 0;
      if (isBastion(src)) return src === bastion && (cat !== 1 || id === 6658);
      if (src.off) return cat === 0;
      return cat !== 1 || !(OFF_EFFECT[id] || OFF_GROUP[src.grp]);
    }
    [ship].concat(skills, mods, charges).forEach(function (src) {
      src.eff.forEach(function (k) {
        var e = T.e[k];
        if (!e || !on(src, e[1], e[0])) return;
        e[2].forEach(function (m) {
          if (m[2] === SKILL_LEVEL || m[4] < -1 || m[4] > 7) return;
          targets(src, m).forEach(function (tg) { (tg.mods[m[2]] || (tg.mods[m[2]] = [])).push({ src: src, a: m[3], op: m[4] }); });
        });
      });
    });
    function base(it, a) {
      if (a === SKILL_LEVEL && it.kind === 'skill') return 5;
      return a in it.base ? it.base[a] : ix.a[a] ? ix.a[a][2] : 0;
    }
    function val(it, a) {
      if (a in it.memo) return it.memo[a];
      if (it.busy[a]) return base(it, a);
      it.busy[a] = 1;
      var v = base(it, a), list = it.mods[a];
      if (list) {
        var by = {}, stack = !ix.a[a] || ix.a[a][1];
        list.forEach(function (x) { (by[x.op] || (by[x.op] = [])).push(x); });
        OPS.forEach(function (op) {
          var xs = by[op];
          if (!xs) return;
          if (op === -1 || op === 7) { var l = xs[xs.length - 1]; v = val(l.src, l.a); return; }
          if (op === 2 || op === 3) { xs.forEach(function (x) { v += (op === 2 ? 1 : -1) * val(x.src, x.a); }); return; }
          var f = 1, up = [], down = [];
          xs.forEach(function (x) {
            var n = val(x.src, x.a), m = op === 0 || op === 4 ? n : op === 1 || op === 5 ? (n ? 1 / n : 1) : 1 + n / 100;
            if (!stack && !FREE_CAT[x.src.cat] && !FREE_GRP[x.src.grp]) (m > 1 ? up : down).push(m);
            else f *= m;
          });
          up.sort(function (p, q) { return q - p; });
          down.sort(function (p, q) { return p - q; });
          [up, down].forEach(function (g) { g.forEach(function (m, i) { f *= 1 + (m - 1) * Math.exp(-Math.pow(i / 2.67, 2)); }); });
          v *= f;
        });
      }
      it.busy[a] = 0;
      return (it.memo[a] = v);
    }
    var tank = {};
    LAYERS.forEach(function (L) { tank[L] = { hp: val(ship, HP[L]), res: RES[L].map(function (a) { return val(ship, a); }) }; });
    var guns = mods.filter(function (m) { return TURRETS[m.grp] && m.charge && !m.off; }).map(function (m) {
      var mult = val(m, DMG_MULT);
      return { type: m.type, volley: DMG.map(function (a) { return mult * val(m.charge, a); }), cycle: val(m, ROF) };
    });
    // Local, non-ancillary boosters/repairers. Cycle in ms, after skills and active effects.
    var repairs = mods.filter(function (m) { return !m.off && (m.grp === 62 || m.grp === 40 || m.grp === 63); }).map(function (m) {
      return { type: m.type, layer: m.grp === 63 ? 'h' : m.grp === 62 ? 'a' : 's', hp: val(m, m.grp === 63 ? 83 : m.grp === 62 ? 84 : 68), cycle: val(m, 73) };
    }).filter(function (r) { return r.hp > 0 && r.cycle > 0; });
    repairs.forEach(function (r) {
      var resonance = tank[r.layer].res.reduce(function (sum, x) { return sum + x; }, 0) / 4;
      r.ehps = r.hp * 1000 / r.cycle / resonance;
    });
    return { tank: tank, repairs: repairs, guns: guns, val: val, ship: ship };
  }

  // align time from a dead stop (EVE University "Instant align": the game rounds it up to whole server ticks, and a
  // ship that aligns in 2.00 s or less warps off before most gate campers can lock and tackle it): ln 4 x mass x
  // agility / 10^6 s, with skills at V, modules and rigs, propulsion modules (group 46) off.
  // -> {secs, ticks, insta} or null when the data file has no mass or agility for the hull
  var PROP_GRP = 46, INSTA = 2;
  function alignOf(T, fit) {
    var ix = index(T);
    var c = calc(T, { ship: fit.ship, mode: fit.mode, mods: (fit.mods || []).map(function (m) {
      var r = ix.t[m.type];
      return r && r[1] === PROP_GRP ? { type: m.type, charge: m.charge, off: true } : m;
    }) });
    if (!c) return null;
    var mass = c.val(c.ship, 4), agility = c.val(c.ship, 70);
    if (!(mass > 0) || !(agility > 0)) return null;
    var secs = Math.log(4) * mass * agility / 1e6;
    return { secs: secs, ticks: Math.max(1, Math.ceil(secs - 1e-9)), insta: secs <= INSTA + 1e-9 };
  }

  // damage soaked before the hull goes, for a damage mix (any scale): EHP when the mix sums to 1
  function ehp(tank, mix) {
    var sum = mix.reduce(function (s, x) { return s + x; }, 0) || 1;
    return LAYERS.reduce(function (s, L) {
      var r = tank[L].res.reduce(function (t, x, i) { return t + x * mix[i] / sum; }, 0);
      return s + (r > 0 ? tank[L].hp / r : Infinity);
    }, 0);
  }
  // how many of these volleys it takes to go through all three layers
  function volleysToKill(tank, volley) {
    return LAYERS.reduce(function (s, L) {
      var d = tank[L].res.reduce(function (t, x, i) { return t + x * volley[i]; }, 0);
      return s + (d > 0 ? tank[L].hp / d : Infinity);
    }, 0);
  }
  // all guns of one ship together: one volley and the slowest cycle
  function shipGuns(guns) {
    if (!guns.length) return null;
    var v = [0, 0, 0, 0], c = 0;
    guns.forEach(function (g) { g.volley.forEach(function (x, i) { v[i] += x; }); c = Math.max(c, g.cycle); });
    return { volley: v, cycle: c, alpha: v[0] + v[1] + v[2] + v[3], dps: c > 0 ? (v[0] + v[1] + v[2] + v[3]) / c * 1000 : 0, turrets: guns.length };
  }

  // CONCORD response in seconds as the EVE University wiki gives them ("roughly"; 19 s in 0.5) and the bands shown;
  // players report a few seconds either way in practice
  var SECS = [{ k: '0.5', t: 19 }, { k: '0.6', t: 14 }, { k: '0.7', t: 10 }, { k: '0.8', t: 7 }, { k: '0.9', t: 6 }];
  // the player may count CONCORD as landing this many seconds before the wiki time (saved as gankConcord);
  // -5 is CONCORD pulled away beforehand (to another grid in the system), so it lands about 5 s later: the
  // same wiki has 24 s for 19 in 0.5, 19 for 14 in 0.6 and 11 for 6 in 1.0. One spawn answers one ganker, so this holds
  // when as many spawns wait as there are gank ships.
  var EARLY = [0, 1, 2, -5];
  function earlyKey(k) { return k < 0 ? 'pull' : String(k); }
  function concordSecs(t, early) { return Math.max(1, t - (EARLY.indexOf(+early) >= 0 ? +early : 0)); }
  // security status (EVE University "Security status"): an unprovoked attack on a capsuleer's ship costs
  // 2.5 % x system security of the way down to -10, so (10 + status) x 0.025 x security; the victim's own
  // status moves this by a few percent at most and is left out. Clone Soldier tags give +0.5 each, one kind
  // per range: Negotiator -2..0, Transporter -5..-2, Recruiter -8..-5, Trainer -10..-8 (EVE University
  // "Security tags"). The CONCORD office's turn-in fee is not counted.
  var TAGS = [{ s: 0, type: 33141 }, { s: -2, type: 33140 }, { s: -5, type: 33139 }, { s: -8, type: 33138 }];
  function secLoss(start, sec) { return (10 + start) * 0.025 * sec; }
  function tagOf(start) { return TAGS.filter(function (x) { return x.s === start; })[0] || null; }
  // ISK of the tags that win back one ganker's loss, counted by the half point (tags are bought by the piece)
  function secCost(start, sec, tagPrice) { return tagPrice == null ? null : secLoss(start, sec) / 0.5 * tagPrice; }
  // ships needed when each fires its first volley at once and keeps firing until CONCORD lands
  // what gankers bring on top of the fit (EVE Ref item data): every turret overheated, which is +15 % damage for
  // blasters, autocannons and pulse lasers and -15 % cycle time for artillery; implants and a booster by level.
  // Implants and boosters are never stacking-penalized. mid: Surgical Strike SS-903 (+3 % all turrets), the
  // turret-size hardwiring -03 (+3 %), Agency 'Pyrolancea' DB3 (+3 %); full: SS-906, -06 (+6 % each) and DB7 (+7 %).
  var BOOST = { none: 1, mid: 1.03 * 1.03 * 1.03, full: 1.06 * 1.06 * 1.07 }, HEAT = 0.15;
  function pumped(gun, heat, lvl) {
    var m = (BOOST[lvl] || 1) * (heat === 'dmg' ? 1 + HEAT : 1), c = heat === 'rof' ? gun.cycle * (1 - HEAT) : gun.cycle;
    var v = gun.volley.map(function (x) { return x * m; }), a = v[0] + v[1] + v[2] + v[3];
    return { volley: v, cycle: c, alpha: a, dps: c > 0 ? a / c * 1000 : 0, turrets: gun.turrets };
  }
  function shipsNeeded(kill, gun, seconds) {
    var each = 1 + Math.floor(seconds * 1000 / gun.cycle);
    return Math.max(1, Math.ceil(kill / each - 1e-9));
  }
  // Resolve synchronized volleys at t=0 and each cycle, giving credit only for completed
  // local cycles up to the next volley. No overheal or revival after hull loss.
  function withRepairs(c, kill, gun, seconds) {
    var low = shipsNeeded(kill, gun, seconds);
    if (!c.repairs.length || !isFinite(kill) || !(gun.cycle > 0)) return low;
    var high = Math.ceil(kill), damage = {};
    LAYERS.forEach(function (l) {
      damage[l] = c.tank[l].res.reduce(function (sum, x, i) { return sum + x * gun.volley[i]; }, 0);
    });
    function breaks(n) {
      var hp = { s: c.tank.s.hp, a: c.tank.a.hp, h: c.tank.h.hp };
      for (var shot = 0; shot * gun.cycle <= seconds * 1000; shot++) {
        var time = shot * gun.cycle;
        if (shot) c.repairs.forEach(function (r) {
          var cycles = Math.floor(time / r.cycle + 1e-9) - Math.floor((time - gun.cycle) / r.cycle + 1e-9);
          hp[r.layer] = Math.min(c.tank[r.layer].hp, hp[r.layer] + cycles * r.hp);
        });
        var left = n;
        for (var i = 0; i < LAYERS.length && left > 0; i++) {
          var l = LAYERS[i], used = Math.min(left, hp[l] / damage[l]);
          hp[l] -= used * damage[l]; left -= used;
        }
        if (hp.h <= 1e-7) return true;
      }
      return false;
    }
    while (low < high) {
      var mid = Math.floor((low + high) / 2);
      if (breaks(mid)) high = mid; else low = mid + 1;
    }
    return low;
  }
  // wrecking shots (EVE University "Turret mechanics"): each shot has a 1 % chance to do 300 % damage, which is
  // two more shots' worth from that turret. The chance that one ship fewer (n - 1) still kills before CONCORD:
  // the shortfall in volleys, turned into wrecking shots needed among all shots fired, by the binomial sum.
  var WRECK = 0.01, LUCKY = 0.1;
  function luck(kill, gun, seconds, n) {
    if (n <= 1 || !gun.turrets) return 0;
    var each = 1 + Math.floor(seconds * 1000 / gun.cycle), V = (n - 1) * each, short = kill - V;
    if (short <= 0) return 1;
    var k = Math.ceil(short * gun.turrets / 2 - 1e-9), N = V * gun.turrets;
    if (k > N) return 0;
    var q = Math.pow(1 - WRECK, N), below = 0;
    for (var i = 0; i < k; i++) { below += q; q = q * (N - i) / (i + 1) * WRECK / (1 - WRECK); }
    return Math.max(0, 1 - below);
  }
  // verdict in nine steps from the ISK sides: half of what can drop (the hull never drops) over the gankers' cost,
  // from v1 "minimal incentive" (under 0.05) to v9 "juicy prey" (3 or more).
  // A gank under 50M ISK is cheap enough to be done for fun, so it is never below caution (v5).
  var CHEAP = 50e6, STEPS = [[3, 'v9'], [2, 'v8'], [1, 'v7'], [0.7, 'v6'], [0.5, 'v5'], [0.3, 'v4'], [0.15, 'v3'], [0.05, 'v2']];
  var VERDICTS = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9'];
  function verdict(cost, loot) {
    if (cost == null || loot == null) return null;
    var r = cost > 0 ? loot / cost : Infinity, v = 'v1';
    for (var i = 0; i < STEPS.length; i++) if (r >= STEPS[i][0]) { v = STEPS[i][1]; break; }
    return cost < CHEAP && v < 'v5' ? 'v5' : v;
  }
  // three tones for the headline (each step has its own colour in the table)
  function tone(v) { return v >= 'v7' ? 'high' : v >= 'v5' ? 'mid' : 'low'; }
  // the nine steps with the ratio each starts at, for the legend under "?"
  function legend() {
    return '<div class="gk-legend">' + VERDICTS.map(function (v, i) {
      var from = i ? STEPS[STEPS.length - i][0] : 0;
      return '<span class="gk-li"><span class="gk-v gk-' + tone(v) + ' gk-' + v + '">' + esc(t('gr.v.' + v)) + '</span><span class="gk-lr">' + (i ? '≥ ' + nf(from, 2) : '< ' + nf(STEPS[STEPS.length - 1][0], 2)) + '</span></span>';
    }).join('') + '</div>';
  }

  // gank ships as fits, worked out by the same engine (T2 guns, faction or T2 ammo, damage mods, no implants).
  // ammo: charges the ship can load instead (same size); the one that kills the target in fewest volleys is used,
  // as artillery pilots pick it for the target's weakest resist. Blasters (Void) and lasers (Conflagration) keep
  // their one best ammo, since their other faction ammo hits the same two damage types for less.
  var PRESETS = [
    { key: 'cat', fit: '[Catalyst, gank]\nMagnetic Field Stabilizer II\nMagnetic Field Stabilizer II\nMagnetic Field Stabilizer II\n' + rep('Light Neutron Blaster II, Void S', 8) +
      'Small Hybrid Collision Accelerator I\nSmall Ancillary Current Router I\nSmall Ancillary Current Router I\n' },
    { key: 'thr', fit: '[Thrasher, gank]\nGyrostabilizer II\nGyrostabilizer II\n' + rep('280mm Howitzer Artillery II, Republic Fleet EMP S', 7) +
      'Small Projectile Collision Accelerator I\nSmall Projectile Collision Accelerator I\nSmall Ancillary Current Router I\n',
      ammo: ['Republic Fleet Phased Plasma S', 'Republic Fleet Fusion S', 'Quake S'], heat: 'rof' },
    { key: 'tor', fit: '[Tornado, gank]\nGyrostabilizer II\nGyrostabilizer II\nGyrostabilizer II\n' + rep('1400mm Howitzer Artillery II, Republic Fleet EMP L', 8) +
      'Medium Projectile Collision Accelerator I\nMedium Ancillary Current Router I\nMedium Ancillary Current Router I\n',
      ammo: ['Republic Fleet Phased Plasma L', 'Republic Fleet Fusion L', 'Quake L'], heat: 'rof' },
    { key: 'coe', fit: '[Coercer, gank]\nHeat Sink II\nHeat Sink II\nHeat Sink II\n' + rep('Small Focused Pulse Laser II, Conflagration S', 8) +
      'Small Energy Collision Accelerator I\nSmall Energy Burst Aerator I\nSmall Energy Burst Aerator I\n' },
    { key: 'tal', fit: '[Talos, gank]\nMagnetic Field Stabilizer II\nMagnetic Field Stabilizer II\nMagnetic Field Stabilizer II\nMagnetic Field Stabilizer II\n' +
      rep('Neutron Blaster Cannon II, Void L', 8) + 'Medium Hybrid Collision Accelerator I\nMedium Ancillary Current Router I\nMedium Ancillary Current Router I\n' }
  ];
  function rep(line, n) { var s = ''; for (var i = 0; i < n; i++) s += line + '\n'; return s; }

  // hull groups gankers go for: freighters, jump freighters, haulers, blockade runners, deep space transports, barges, exhumers
  var TARGET_GRP = { 513: 1, 902: 1, 28: 1, 1202: 1, 380: 1, 463: 1, 543: 1, 941: 1 };

  // ---------- abyssal modules ----------
  // An abyssal (mutated) module has no market and no fixed stats, and its name does not say how good it is. T.x has the
  // modules each kind is made from, in three grades. The player says which grade it is about as good as; it then counts,
  // in price and in stats, as the one in the middle of that grade by Jita sell price (the lower of two)
  var GRADES = ['t2', 'fac', 'off'];
  function abyRow(T, type) { return (T && index(T).x[type]) || null; }
  function abyIds(row, g) { return row[2 + GRADES.indexOf(g)] || []; }
  function gradesOf(row) { return GRADES.filter(function (g) { return abyIds(row, g).length; }); }
  // the grade that counts for a kind: the chosen one, or the only one there is; '' while it is open
  function gradeOf(row, chosen) {
    var g = gradesOf(row);
    return g.length === 1 ? g[0] : g.indexOf(chosen) >= 0 ? chosen : '';
  }
  // what a kind gets when a grade is chosen for all of them: that one, else the next below, else the lowest it has
  function nearest(row, g) {
    var has = gradesOf(row), low = has.filter(function (x) { return GRADES.indexOf(x) <= GRADES.indexOf(g); });
    return low[low.length - 1] || has[0];
  }
  // ids, sell(type) -> ISK or null -> [type, ISK], or null when none of them is on sale
  function middle(ids, sell) {
    var l = ids.map(function (id) { return [id, sell(id)]; }).filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
    return l.length ? l[(l.length - 1) >> 1] : null;
  }
  // stats while the grade is open: the Tech II module of its kind
  function abyBase(row) { var ids = abyIds(row, gradesOf(row)[0]); return ids[(ids.length - 1) >> 1]; }
  // puts the grades chosen for a fit ({abyssal type: grade}) into it
  function graded(T, p, chosen, sell) {
    p.mods.concat(p.cargo).forEach(function (m) {
      var row = m.aby && abyRow(T, m.aby);
      if (!row) return;
      m.grade = gradeOf(row, (chosen || {})[m.aby]);
      var hit = m.grade && middle(abyIds(row, m.grade), sell);
      m.noSell = !!m.grade && !hit;   // a bid cannot stand in for a grade
      m.type = hit ? hit[0] : m.grade ? abyIds(row, m.grade)[0] : abyBase(row);
    });
    return p;
  }
  // the kinds in a fit, in its order: [{id, n}]
  function abyKinds(p) {
    var by = {}, out = [];
    p.mods.concat(p.cargo).forEach(function (m) {
      if (!m.aby) return;
      if (!by[m.aby]) out.push(by[m.aby] = { id: m.aby, n: 0 });
      by[m.aby].n += m.n || 1;
    });
    return out;
  }

  // ---------- fit text ----------
  // EFT ("[Ship, name]", "Module, Charge", "Drone x5", "[Empty Low slot]", "Module /offline") or an inventory copy
  // (name, tab, quantity). lookup(name) -> type id or 0. -> {ship, shipName, title, mods: [{type, charge, off}],
  // cargo: [{type, n}], unknown: [names]}. An abyssal module has aby, its own type; its type is the module it counts as
  function parseFit(text, lookup, shipTest, T) {
    T = T || root.WC_TANK;
    var out = { ship: 0, shipName: '', title: '', mods: [], cargo: [], unknown: [] }, stop = false;
    String(text || '').split(/\r?\n/).forEach(function (raw) {
      var line = raw.trim();
      if (!line || stop) return;
      // Pyfa writes the mutated modules' stats after the fit as "[1] Gyrostabilizer II" blocks: the fit ends there
      if (/^\[\d+\]\s/.test(line)) { stop = true; return; }
      line = line.replace(/\s\[\d+\]$/, '');
      var h = /^\[([^,\]]+)(?:,([^\]]*))?\]$/.exec(line);
      if (h) {
        if (/^empty\b/i.test(h[1]) || !h[2] && !lookup(h[1].trim())) return;
        if (!out.ship) {
          var st = lookup(h[1].trim());
          if (st) { out.ship = st; out.shipName = h[1].trim(); out.title = (h[2] || '').trim(); } else out.unknown.push(h[1].trim());
        }
        return;
      }
      var off = /\s\/offline$/i.test(line);
      line = line.replace(/\s\/offline$/i, '');
      var n = 0, m = /^(.*?)\s+x\s?([\d,.'  ]+)$/i.exec(line), cols = line.split('\t');
      if (m && /\d/.test(m[2])) { line = m[1]; n = +m[2].replace(/[^\d]/g, ''); }
      else if (cols.length > 1) {
        line = cols[0].trim();
        var q = (cols[1] || '').replace(/[^\d]/g, '');
        n = q ? +q : 1;
      }
      if ((m || cols.length > 1) && (!Number.isSafeInteger(n) || n <= 0)) { out.unknown.push(line); return; }
      var parts = n ? [line] : line.split(','), type = lookup(parts[0].trim()), row = abyRow(T, type), aby = row ? type : 0;
      if (aby) type = abyBase(row);
      if (!type) { out.unknown.push(parts[0].trim()); return; }
      if (n) { out.cargo.push(aby ? { type: type, n: n, aby: aby } : { type: type, n: n }); return; }
      if (!out.ship && shipTest && shipTest(type)) { out.ship = type; out.shipName = parts[0].trim(); return; }
      var charge = parts[1] ? lookup(parts[1].trim()) : 0;
      if (parts[1] && !charge) out.unknown.push(parts[1].trim());
      out.mods.push(aby ? { type: type, charge: charge || 0, off: off, aby: aby } : { type: type, charge: charge || 0, off: off });
    });
    return out;
  }
  // "2.5b", "800m", "1,200,000,000", "1.000.000,00 ISK", "15억", "3000만" -> ISK, or 0
  function parseIsk(s) {
    s = String(s || '').trim().toLowerCase().replace(/[\s\u00a0\u202f'\u2019]/g, '');
    if (!s) return 0;
    var m = /^([\d.,]+)(k|m|b|t|천|만|억|조|isk)?$/.exec(s.replace(/isk$/, ''));
    if (!m) return 0;
    // the last separator is the decimal mark, unless it stands there more than once or groups the thousands: three digits
    // after it and one to three before. A point before a unit is always one ("1.234b")
    var num = m[1], at = Math.max(num.lastIndexOf('.'), num.lastIndexOf(',')), head = num.slice(0, Math.max(at, 0)), tail = num.slice(at + 1);
    var group = at >= 0 && (head.indexOf(num.charAt(at)) >= 0 || (tail.length === 3 && /^[1-9]\d{0,2}$/.test(head) && !(m[2] && num.charAt(at) === '.')));
    var v = at < 0 ? +num : +(head.replace(/\D/g, '') + (group ? '' : '.') + tail);
    var mul = { k: 1e3, m: 1e6, b: 1e9, t: 1e12, '천': 1e3, '만': 1e4, '억': 1e8, '조': 1e12 }[m[2]] || 1;
    return isFinite(v) ? v * mul : 0;
  }
  // rigs: every type under the market's "Ship and Module Modifications > Rigs" group (1111) in data/items.js.
  // A rig is destroyed with the ship every time, so it counts toward the fit's value but never toward the drop.
  var RIG_MARKET = 1111;
  function rigTest(I) {
    if (!I || !I.g || !I.t) return function () { return false; };
    if (!I._rig) {
      var g = I.g.map(function () { return false; }), set = {};
      I.g.forEach(function (r, i) { g[i] = r[0] === RIG_MARKET || (r[1] >= 0 && g[r[1]]); });
      I.t.forEach(function (r) { if (g[r[1]]) set[r[0]] = 1; });
      I._rig = set;
    }
    return function (type) { return !!I._rig[type]; };
  }
  // ISK of a parsed fit: {hull, mods, rigs, cargo, unpriced}; hull, fitted modules (rigs among them, also in rigs)
  // and loaded charges; cargo and drones. I: data/items.js for telling rigs apart (window.WC_ITEMS when left out).
  function worth(p, price, T, I) {
    var r = { hull: 0, mods: 0, rigs: 0, cargo: 0, unpriced: 0, aby: 0 }, rig = rigTest(I || root.WC_ITEMS);
    function pr(type) { var x = price(type); if (Number.isFinite(x) && x > 0) return x; r.unpriced++; return 0; }
    r.hull = p.ship ? pr(p.ship) : 0;
    p.mods.forEach(function (m) {
      var row = T && index(T).t[m.type];
      if (row && row[2] === 20) return; // installed implants and boosters never enter the wreck
      if (m.aby && !m.grade) { r.aby++; return; }   // nobody has said how good it is
      if (m.noSell) { r.unpriced++; return; }
      var x = pr(m.type);
      r.mods += x;
      if (rig(m.type)) r.rigs += x;
    });
    p.cargo.forEach(function (c) {
      if (c.aby && !c.grade) { r.aby += c.n; return; }
      if (c.noSell) { r.unpriced++; return; }
      var unit = pr(c.type);
      if (!Number.isSafeInteger(c.n) || c.n <= 0 || !Number.isFinite(r.cargo + unit * c.n)) { r.unpriced++; return; }
      r.cargo += unit * c.n;
    });
    return r;
  }

  // everything the page shows, from a parsed fit, the static data, presets already worked out, and prices
  // -> {tank, ehp, value, loot, gankers: [{key, ship, alpha, dps, cycle, kill, cost}], bands: [{k, t, best, cost, verdict}]}
  // sec: {start, tagPrice} to add the gankers' security status repair to their bill, or null
  // boost: 'none' | 'mid' | 'full' for the gankers' implants and booster, with every turret overheated; left out,
  // the plain fit (no overheat) as before
  // opt: {items: data/items.js (rigs), early: seconds CONCORD lands before the wiki time, 0 | 1 | 2}
  function assess(T, p, gankers, price, extraCargo, sec, boost, opt) {
    var c = calc(T, p);
    if (!c) return null;
    opt = opt || {};
    var w = worth(p, price, T, opt.items), cargo = w.cargo + (extraCargo == null ? 0 : extraCargo);
    var priced = Number.isFinite(cargo) && (extraCargo == null || extraCargo >= 0) && !w.unpriced && !w.aby && !(p.unknown || []).length;
    // rigs never drop; about half of the other modules and of the cargo does
    var loot = (w.mods - w.rigs + cargo) / 2;
    var gk = gankers.map(function (g) {
      var v = (g.variants || [g]).map(function (x) {
          var gun = boost ? pumped(x.gun, g.heat, boost) : x.gun;
          return { x: x, gun: gun, kill: volleysToKill(c.tank, gun.volley), kill0: volleysToKill(c.tank, x.gun.volley) };
        }).sort(function (a, b) { return a.kill - b.kill; })[0], x = v.x, gun = v.gun;
      return { key: g.key, ship: g.ship, ammo: x.ammo || 0, alpha: gun.alpha, dps: gun.dps, cycle: gun.cycle, kill: v.kill, gun: gun, volley: gun.volley,
        kill0: v.kill0, gun0: x.gun, cost: x.cost !== undefined ? x.cost : g.cost };
    });
    var bands = SECS.map(function (b) {
      var s = { k: b.k, t: concordSecs(b.t, opt.early) };
      var sv = +s.k, each = sec ? secCost(sec.start, sv, sec.tagPrice) : 0;
      var opts = gk.map(function (g) {
        var n = withRepairs(c, g.kill, g.gun, s.t), ships = g.cost != null ? n * g.cost : null, tags = each == null ? null : n * each;
        var lk = c.repairs.length ? 0 : luck(g.kill, g.gun, s.t, n), cost = ships == null || tags == null ? null : ships + tags;
        // when wrecking shots make one ship fewer likely enough, gankers can plan for it and the verdict counts it
        var lucky = lk >= LUCKY && cost != null ? cost / n * (n - 1) : null;
        return { key: g.key, ship: g.ship, n: n, n0: withRepairs(c, g.kill0, g.gun0, s.t), ships: ships, sec: tags, cost: cost, luck: lk, lucky: lucky };
      });
      var best = opts.slice().sort(function (a, b) { return (a.cost == null ? Infinity : a.cost) - (b.cost == null ? Infinity : b.cost) || a.n - b.n; })[0];
      var low = opts.reduce(function (m, o) { var x = o.lucky != null ? o.lucky : o.cost; return x != null && (m == null || x < m) ? x : m; }, null);
      return { k: s.k, t: s.t, loss: sec ? secLoss(sec.start, sv) : 0, opts: opts, best: best, verdict: priced && opts.every(function (o) { return Number.isFinite(o.cost) && o.cost > 0; }) ? verdict(low, loot) : null };
    });
    // the verdict stays on tank and drop: insta-lock ships, smartbombs and bumping still catch insta-warp ships,
    // so a short align only adds a warning on the page
    return { tank: c.tank, repairs: c.repairs, align: alignOf(T, p), ehp: ehp(c.tank, [1, 1, 1, 1]), worth: w, cargo: cargo, loot: priced ? loot : null, gankers: gk, bands: bands,
      target: !!TARGET_GRP[c.ship.grp], grp: c.ship.grp };
  }
  function gankerOf(T, preset, lookup) {
    var one = function (fit) {
      var p = parseFit(fit, lookup), c = p.ship && calc(T, p), gun = c && shipGuns(c.guns);
      return gun ? { gun: gun, parsed: p, ammo: p.mods.filter(function (m) { return m.charge; }).map(function (m) { return m.charge; })[0] || 0 } : null;
    };
    var first = one(preset.fit);
    if (!first) return null;
    var base = first.ammo && (preset.fit.match(/\n[^\[\n][^\n]*?, ([^\n]+)\n/) || [])[1];
    var variants = [first].concat((preset.ammo || []).map(function (a) {
      return base ? one(preset.fit.split(', ' + base + '\n').join(', ' + a + '\n')) : null;
    }).filter(Boolean));
    return { key: preset.key, ship: first.parsed.ship, gun: first.gun, parsed: first.parsed, ammo: first.ammo, variants: variants, heat: preset.heat || 'dmg' };
  }

  // ---------- page ----------
  var api = null, el = null, built = false, shown = false, timer = 0, ready = null, names = {}, namesFor = '', priceMap = {}, priceReq = {}, gankers = null, whyOpen = false, drawn = null;
  var LI = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
  var JITA_STATION = 60003760;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function t() { return api.t.apply(null, arguments); }
  var NF = {};
  function nf(v, d) { var l = LOCALE[api.lang()] || 'en-US', k = l + d; return (NF[k] || (NF[k] = new Intl.NumberFormat(l, { maximumFractionDigits: d }))).format(v); }
  function isk(v) {
    if (v == null || !isFinite(v)) return '–';
    var a = Math.abs(v);
    return a >= 1e12 ? nf(v / 1e12, 2) + 'T' : a >= 1e9 ? nf(v / 1e9, 2) + 'B' : a >= 1e6 ? nf(v / 1e6, 1) + 'M' : a >= 1e3 ? nf(v / 1e3, 0) + 'K' : nf(v, 0);
  }
  function langs() { var l = [api.lang(), api.nameLang ? api.nameLang() : api.lang()]; return l.filter(function (x, i) { return x !== 'en' && LI[x] != null && l.indexOf(x) === i; }); }
  function load() {
    var need = langs(), key = need.join(',');
    if (ready && namesFor === key) return ready;
    var base = [root.WC_TANK ? null : 'data/tank.js', root.WC_ITEMS ? null : 'data/items.js'].filter(Boolean);
    ready = Promise.all(base.map(function (s) { return api.loadScript(s); })).then(function () {
      var N = root.WC_ITEMS_N || {};
      return Promise.all(need.filter(function (l) { return !N[l]; }).map(function (l) { return api.loadScript('data/items_' + l + '.js'); }));
    }).then(function () {
      var I = root.WC_ITEMS, N = root.WC_ITEMS_N || {};
      names = Object.create(null);
      I.n.forEach(function (n, k) { names[String(n).toLowerCase()] = I.t[k][0]; });
      Object.keys(N).forEach(function (l) { (N[l] || []).forEach(function (n, k) { if (n) names[String(n).toLowerCase()] = I.t[k][0]; }); });
      (root.WC_TANK.x || []).forEach(function (r) { r[1].forEach(function (n) { names[n.toLowerCase()] = r[0]; }); });   // abyssal modules, in every language
      namesFor = key;
      if (!gankers) gankers = PRESETS.map(function (p) { return gankerOf(root.WC_TANK, p, lookup); }).filter(Boolean);
    }, function (e) { ready = null; throw e; });
    return ready;
  }
  function lookup(name) { return names[String(name).trim().toLowerCase()] || 0; }
  function typeName(type) {
    var I = root.WC_ITEMS, N = root.WC_ITEMS_N, l = api.nameLang ? api.nameLang() : api.lang();
    var x = abyRow(root.WC_TANK, type);
    if (x) return x[1][LI[l]] || x[1][1];
    if (!I) return String(type);
    if (!I._k) { I._k = {}; I.t.forEach(function (r, k) { I._k[r[0]] = k; }); }
    var k = I._k[type];
    return k == null ? String(type) : (N && N[l] && N[l][k]) || I.n[k];
  }
  // Keep the same five-minute lifetime as stationPrices, including misses.
  var priceUntil = {}, priceAt = {};
  function price(type) {
    var x = priceUntil[type] > Date.now() && priceMap[type];
    if (!x) return null;
    return x.sell > 0 ? x.sell : x.buy > 0 ? x.buy : null;
  }
  function sellPrice(type) { var x = priceUntil[type] > Date.now() && priceMap[type]; return x && x.sell > 0 ? x.sell : null; }
  function fetchPrices(types) {
    var Mkt = root.WCMkt, wait = new Set(), want = [];
    if (!Mkt) return Promise.resolve(false);
    new Set(types).forEach(function (id) {
      if (!id || priceUntil[id] > Date.now()) return;
      if (priceReq[id]) wait.add(priceReq[id]); else want.push(id);
    });
    if (want.length) {
      var job = Mkt.stationPrices(JITA_STATION, want).then(function (r) {
        var until = (r.at || Date.now()) + 300000;
        want.forEach(function (id) { priceMap[id] = r[id] || null; priceUntil[id] = until; priceAt[id] = until - 300000; });
        return true;
      }, function () { return false; }).finally(function () {
        want.forEach(function (id) { delete priceReq[id]; });
      });
      want.forEach(function (id) { priceReq[id] = job; });
      wait.add(job);
    }
    return Promise.all(Array.from(wait)).then(function (results) { return results.some(Boolean); });
  }
  function fitTypes(p) {
    var ids = [p.ship];
    p.mods.forEach(function (m) { ids.push(m.type); });
    p.cargo.forEach(function (c) { ids.push(c.type); });
    return ids;
  }

  function render() {
    var out = $('gkOut'), text = $('gkIn').value;
    drawn = null;
    if (!text.trim()) { out.innerHTML = ''; return; }
    out.innerHTML = '<p class="note">' + esc(t('gr.loading')) + '</p>';
    load().then(function () {
      if ($('gkIn').value !== text) return;
      var T = root.WC_TANK, p = parseFit(text, lookup, function (x) { return isShip(T, x); });
      if (!p.ship || !isShip(T, p.ship)) { out.innerHTML = '<p class="note">' + esc(t('gr.noShip')) + '</p>'; return; }
      draw(p, out);
      priced(p, text);
    }, function () { if ($('gkIn').value === text) out.innerHTML = '<p class="note">' + esc(t('gr.fail')) + '</p>'; });
  }
  // prices for the fit on the page, then the same fit again
  function priced(p, text) { fetchPrices(allTypes(p, true)).then(function (got) { if (got && $('gkIn').value === text) draw(p, $('gkOut')); }); }
  // assess() with today's prices and the page's own settings for the gankers (security status, implants and booster)
  function rated(p, amount) {
    gankers.forEach(function (g) {
      (g.variants || [g]).forEach(function (x) { var w = worth(x.parsed, price); x.cost = w.unpriced || w.aby || x.parsed.unknown.length ? null : w.hull + w.mods; });
      g.cost = (g.variants || [g])[0].cost;
    });
    // A requested security repair with no price cannot be treated as free.
    var st = secStart(), tag = st == null ? null : tagOf(st);
    return assess(root.WC_TANK, p, gankers, price, amount, tag ? { start: st, tagPrice: price(tag.type) } : null, boostLvl(),
      { items: root.WC_ITEMS, early: concordEarly() });
  }
  function allTypes(p, grades) {   // everything rated() needs a price for; grades: and what every abyssal module may count as
    var types = fitTypes(p);
    if (grades) abyKinds(p).forEach(function (k) { types = types.concat.apply(types, abyRow(root.WC_TANK, k.id).slice(2, 5)); });
    gankers.forEach(function (g) { (g.variants || [g]).forEach(function (x) { types = types.concat(fitTypes(x.parsed)); }); });
    TAGS.forEach(function (x) { types.push(x.type); });
    return types;
  }
  // The same check for another page (app/haul-report.js): a fit, a cargo list or both, plus a cargo value typed in.
  // unpriced: type ids without a Jita price; failed: the price request itself failed; rate(sec): the verdict at that
  // security level, or null while something it needs is missing. rate is null without a ship to rate.
  function evaluate(text, amount) {
    return load().then(function () {
      var T = root.WC_TANK, p = parseFit(text, lookup, function (x) { return isShip(T, x); });
      if (p.ship && !isShip(T, p.ship)) { p.unknown.push(p.shipName); p.ship = 0; }
      return fetchPrices(allTypes(p)).then(function () {
        var own = fitTypes(p).filter(function (id) { var row = id && index(T).t[id]; return id && !(row && row[2] === 20); });
        var aby = p.mods.concat(p.cargo).filter(function (x) { return x.aby; }).map(function (x) { return x.aby; });
        var w = worth(p, price, T), r = p.ship ? rated(p, amount) : null, at = own.map(function (id) { return priceAt[id]; }).filter(Boolean);
        return { parsed: p, ship: p.ship, group: r ? r.grp : 0, shipValue: w.hull + w.mods, cargoValue: w.cargo + amount,
          unpriced: Array.from(new Set(own.filter(function (id) { return price(id) == null; }).concat(aby))),
          failed: own.some(function (id) { return !(priceUntil[id] > Date.now()); }),
          align: r && r.align, complete: !w.unpriced && !w.aby && !p.unknown.length, priceAt: at.length ? Math.min.apply(null, at) : 0,
          rate: r && function (sec) {
            var k = sec >= 0.9 ? '0.9' : sec.toFixed(1), b = r.bands.filter(function (x) { return x.k === k; })[0];
            return b ? b.verdict : null;
          } };
      });
    });
  }
  function volume(type) {   // packaged m3 of a type, null when the item list has none
    var I = root.WC_ITEMS;
    typeName(type);
    var k = I && I._k[type];
    return k == null ? null : +I.t[k][2] || null;
  }
  function draw(p, out) {
    var st = secStart(), tag = st == null ? null : tagOf(st), lvl = boostLvl();
    var rawCargo = $('gkCargo').value.trim(), amount = parseIsk(rawCargo);
    if (!Number.isFinite(amount) || (!amount && rawCargo && !/^0+(?:[.,]0+)?(?:\s*ISK)?$/i.test(rawCargo))) {
      out.innerHTML = '<p class="note">' + esc(t('gr.badCargo')) + '</p>';
      return;
    }
    var modes = modesOf(root.WC_TANK, p.ship), mode = modePick();
    p.mode = modes ? modes[mode] : 0;
    graded(root.WC_TANK, p, abyPick(p), sellPrice);
    drawn = p;
    var r = rated(p, amount);
    if (!r) { out.innerHTML = '<p class="note">' + esc(t('gr.noShip')) + '</p>'; return; }
    var pct = function (x) { return Math.round((1 - x) * 100) + '%'; };
    var h = '<div class="gk-head">' + shipPic(p.ship) +
      '<div><b class="gk-name">' + esc(typeName(p.ship)) + '</b><span class="gk-val">' + esc(t('gr.val', isk(r.worth.hull + r.worth.mods), isk(r.cargo), r.loot == null ? '–' : isk(r.loot))) + '</span>' +
      (r.align ? '<span class="gk-val gk-align">' + esc(t('gr.align', nf(r.align.secs, 2), r.align.ticks)) + '</span>' : '') + '</div></div>';
    if (modes) {
      h += '<div class="gk-mode"><span id="gkModeL">' + esc(t('gr.mode')) + '</span><div class="seg" role="radiogroup" aria-labelledby="gkModeL">' + MODES.map(function (k) {
        return '<button type="button" role="radio" data-gkmode="' + k + '" aria-checked="' + (k === mode) + '" tabindex="' + (k === mode ? 0 : -1) + '">' + esc(t('gr.mode.' + k)) + '</button>';
      }).join('') + '</div></div><p class="note">' + esc(t('gr.modeNote')) + '</p>';
    }
    h += abyHtml(p, r.worth.aby);
    if (r.align && r.align.insta) h += '<p class="gk-say gk-mid gk-insta">' + esc(t('gr.insta', nf(r.align.secs, 2))) + '</p>';
    // the headline: the worst band
    var worst = r.bands.filter(function (b) { return b.verdict && tone(b.verdict) === 'high'; }), mid = r.bands.filter(function (b) { return b.verdict && tone(b.verdict) === 'mid'; });
    if (r.loot == null || r.bands.some(function (b) { return !b.verdict; })) {
      if (!r.worth.aby || r.worth.unpriced || p.unknown.length) h += '<p class="note">' + esc(t('gr.noPrice')) + '</p>';   // else only the grades are missing, and the box above asks for them
    } else if (worst.length) h += '<p class="gk-say gk-high">' + esc(t('gr.say.high', span(worst), isk(worst[0].best.cost), isk(r.loot))) + '</p>';
    else if (mid.length) h += '<p class="gk-say gk-mid">' + esc(t('gr.say.mid', span(mid), shipsTxt(mid[0].best), isk(mid[0].best.cost))) + '</p>';
    else h += '<p class="gk-say gk-low">' + esc(t('gr.say.low', isk(r.bands[0].best && r.bands[0].best.cost), isk(r.loot))) + '</p>';
    h += '<p class="note gk-limit">' + esc(t('gr.limit')) + '</p>';
    if (r.target) h += '<p class="note gk-tgt">' + esc(t('gr.target')) + '</p>';
    if (p.unknown.length) h += '<p class="note">' + esc(t('gr.unknown', p.unknown.length, p.unknown.slice(0, 5).join(', '))) + '</p>';
    if (r.worth.unpriced) h += '<p class="note">' + esc(t('gr.unpriced', r.worth.unpriced)) + '</p>';
    // tank and one ship of each kind side by side when there is room, the bands below them
    h += '<div class="gk-cols"><section>';
    h += '<h3 class="gk-h">' + esc(t('gr.tank', nf(Math.round(r.ehp), 0))) + '</h3><table class="ds-t gk-t"><thead><tr><th></th><th class="num">HP</th>' +
      ['EM', t('gr.th'), t('gr.ki'), t('gr.ex')].map(function (x) { return '<th class="num">' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      [['s', 'pvp.layer.shield'], ['a', 'pvp.layer.armor'], ['h', 'pvp.layer.hull']].map(function (L) {
        var x = r.tank[L[0]];
        return '<tr><th>' + esc(t(L[1])) + '</th><td class="num">' + nf(Math.round(x.hp), 0) + '</td>' + x.res.map(function (v) { return '<td class="num">' + pct(v) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
    if (r.repairs.length) {
      h += r.repairs.map(function (rep) {
        return '<p class="gk-repair">' + esc(typeName(rep.type)) + ' · ' + nf(rep.hp, 1) + ' HP / ' + nf(rep.cycle / 1000, 3) +
          ' s · ' + nf(rep.hp * 1000 / rep.cycle, 1) + ' HP/s · ' + nf(rep.ehps, 1) + ' EHP/s</p>';
      }).join('') + '<p class="note">' + esc(t('gr.repairs')) + '</p>';
    }
    h += '</section><section>';
    h += '<h3 class="gk-h">' + esc(t('gr.ganker')) + '</h3><table class="ds-t gk-t"><thead><tr><th></th><th class="num">' + esc(t('gr.alpha')) + '</th><th class="num">' + esc(t('gr.volleys')) +
      '</th><th class="num">' + esc(t('gr.fitCost')) + '</th></tr></thead><tbody>' + r.gankers.map(function (g) {
        return '<tr><th>' + esc(typeName(g.ship)) + (g.ammo ? '<span class="gk-ammo">' + esc(typeName(g.ammo)) + ' · ' + esc(dmgKinds(g.volley)) + '</span>' : '') + '</th><td class="num">' + nf(Math.round(g.alpha), 0) + '</td><td class="num">' + esc(t('gr.shots', nf(Math.ceil(g.kill - 1e-9), 0))) +
          '</td><td class="num">' + isk(g.cost) + '</td></tr>';
      }).join('') + '</tbody></table>';
    // security bands: the cheapest gank, its ships and the gankers' security status repair
    var withSec = !!tag;
    h += '</section><section class="gk-wide"><h3 class="gk-h">' + esc(t('gr.bands')) + '</h3><table class="ds-t gk-t"><thead><tr><th>' + esc(t('gr.sec')) + '</th><th class="num">' + esc(t('gr.concord')) + '</th><th>' + esc(t('gr.cheapest')) +
      '</th>' + (withSec ? '<th class="num">' + esc(t('gr.shipCost')) + '</th><th class="num">' + esc(t('gr.secCost')) + '</th><th class="num">' + esc(t('gr.total')) + '</th>' : '<th class="num">' + esc(t('gr.cost')) + '</th>') +
      '<th>' + esc(t('gr.verdict')) + '</th></tr></thead><tbody>' + r.bands.map(function (b) {
        var all = b.opts.map(function (o) { return typeName(o.ship) + ' ' + t('gr.ships', o.n); }).join(' · '), o = b.best;
        return '<tr><th>' + esc(b.k) + '</th><td class="num">' + esc(t('gr.sec.s', b.t)) + '</td><td title="' + esc(all) + '">' + esc(shipsTxt(o)) + plainTxt(o) + luckTxt(o) + '</td>' +
          (withSec ? '<td class="num">' + isk(o && o.ships) + '</td><td class="num" title="' + esc(t('gr.secEach', nf(b.loss, 2))) + '">' + isk(o && o.sec) + '</td>' : '') + '<td class="num">' + isk(o && o.cost) +
          '</td><td>' + (b.verdict ? '<span class="gk-v gk-' + tone(b.verdict) + ' gk-' + b.verdict + '">' + esc(t('gr.v.' + b.verdict)) + '</span>' : '–') + '</td></tr>';
      }).join('') + '</tbody></table>';
    // how the verdict is reached, folded under "?" (it stays open across repaints once opened)
    h += '<details class="tip gk-why" id="gkWhy"' + (whyOpen ? ' open' : '') + '><summary>' + esc(t('gr.why')) + '</summary>' + legend() +
      '<p class="note">' + esc(t('gr.vNote')) + '</p><p class="note">' + esc(t('gr.boost.' + lvl)) + '</p>' +
      (withSec ? '<p class="note">' + esc(t('gr.secNote', typeName(tag.type), isk(price(tag.type)), nf(st, 1))) + '</p>' : '') +
      '<p class="note">' + esc(t('gr.note')) + '</p></details>';
    h += '</section></div>';
    h += '<p class="note"><a href="https://zkillboard.com/ship/' + (+p.ship) + '/losses/ganked/" target="_blank" rel="noopener">' + esc(t('gr.zkill')) + '</a></p>';
    var at = pickAt(document.activeElement);
    out.innerHTML = h;
    if (at && out.querySelector(at)) out.querySelector(at).focus();   // prices that come in later leave the keyboard where it was
    var why = $('gkWhy');
    if (why) why.addEventListener('toggle', function () { whyOpen = why.open; });
  }
  // bands in a row: "0.5~0.7". The bands stop at 0.9: 1.0 systems today are only where PvP is not allowed, so nobody
  // can gank there (the old 1.0 New Caldari is why an earlier version showed "0.9 · 1.0")
  function span(bs) { var a = bs[0].k, z = bs[bs.length - 1].k; return bs.length > 1 ? a + '~' + z : a; }
  // the damage types a volley mostly carries, "EM·열"
  function dmgKinds(v) {
    var sum = v.reduce(function (s, x) { return s + x; }, 0) || 1, keys = ['EM', 'gr.th', 'gr.ki', 'gr.ex'];
    return v.map(function (x, i) { return x / sum >= 0.15 ? (i ? t(keys[i]) : 'EM') : null; }).filter(Boolean).join('·');
  }
  // the gankers' starting security status from the page, or null when they don't repair it
  function secStart() { var v = $('gkSec') && $('gkSec').value; return v == null || v === 'none' ? null : +v; }
  function shipsTxt(o) { return o ? typeName(o.ship) + ' ' + t('gr.ships', o.n) : '–'; }
  function plainTxt(o) { return o && o.n0 !== o.n ? '<span class="gk-ammo">' + esc(t('gr.plain', o.n0)) + '</span>' : ''; }
  function luckTxt(o) { return o && o.lucky != null ? '<span class="gk-ammo">' + esc(t('gr.luck', o.n - 1, Math.min(99, Math.round(o.luck * 100)))) + '</span>' : ''; }
  function concordEarly() { var v = $('gkConcord') && +$('gkConcord').value; return EARLY.indexOf(v) >= 0 ? v : 0; }
  // the destroyer's mode chosen on the page; the plain hull until somebody says otherwise, so nothing looks safer than it is
  function modePick() { var v = String(api.load('gankMode', 's')); return MODES.indexOf(v) >= 0 ? v : 's'; }
  function setMode(k) {
    if (!drawn || k === modePick()) return;
    api.save('gankMode', k);
    repaint('[data-gkmode="' + k + '"]');
  }
  // the page after a choice on it: at once, and again when prices had run out
  function repaint(sel) {
    var p = drawn;
    draw(p, $('gkOut'));
    var b = $('gkOut').querySelector(sel);
    if (b) b.focus();
    priced(p, $('gkIn').value);
  }
  function pickAt(b) {
    var d = b && b.dataset;
    return !d ? '' : d.gkmode ? '[data-gkmode="' + d.gkmode + '"]' : d.gkaby ? '[data-gkaby="' + d.gkaby + '"][data-g="' + d.g + '"]' : '';
  }
  // The grades belong to the fit they were chosen for (ship, name of the fit, abyssal modules): another fit starts open,
  // since a grade nobody chose for it would make it look cheaper or richer than it is
  function abySig(p) { return [p.ship, p.title].concat(abyKinds(p).map(function (k) { return k.id; }).sort()).join('|'); }
  function abyPick(p) {
    var x = api.load('gankAby', null);
    return x && typeof x === 'object' && x.fit === abySig(p) && x.g && typeof x.g === 'object' ? x.g : {};
  }
  // id: an abyssal type, or 'all'
  function setGrade(id, g) {
    if (!drawn || GRADES.indexOf(g) < 0) return;
    var now = Object.assign({}, abyPick(drawn));
    abyKinds(drawn).forEach(function (k) {
      if (id === 'all' || +id === k.id) now[k.id] = nearest(abyRow(root.WC_TANK, k.id), g);
    });
    api.save('gankAby', { fit: abySig(drawn), g: now });
    repaint('[data-gkaby="' + id + '"][data-g="' + g + '"]');
  }
  function abyHtml(p, open) {   // open: how many have no grade yet
    var T = root.WC_TANK, kinds = abyKinds(p), pick = abyPick(p);
    if (!kinds.length) return '';
    var row = function (id, label, grades, on, money, under) {
      return '<div class="gk-ab"><span class="gk-abn" id="gkAb' + id + '">' + label + '</span><div class="seg" role="radiogroup" aria-labelledby="gkAb' + id + '">' + grades.map(function (g, i) {
        return '<button type="button" role="radio" data-gkaby="' + id + '" data-g="' + g[0] + '" aria-checked="' + (g[0] === on) + '" tabindex="' + (on ? (g[0] === on ? 0 : -1) : i ? -1 : 0) + '">' + esc(t('gr.ab.' + g[1])) +
          (money ? '<span class="gk-gp">' + isk(g[2]) + '</span>' : '') + '</button>';
      }).join('') + '</div>' + (under ? '<span class="gk-abm">' + under + '</span>' : '') + '</div>';
    };
    var many = kinds.filter(function (k) { return gradesOf(abyRow(T, k.id)).length > 1; });
    var rows = kinds.map(function (k) {
      var x = abyRow(T, k.id), on = gradeOf(x, pick[k.id]), hit = on && middle(abyIds(x, on), sellPrice);
      return row(k.id, esc(typeName(k.id)) + (k.n > 1 ? ' ×' + nf(k.n, 0) : ''), gradesOf(x).map(function (g) {
        var m = middle(abyIds(x, g), sellPrice);
        return [g, g === 't2' && x[5] ? 't1' : g, m && m[1]];
      }), on, true, hit ? esc(t('gr.ab.as', typeName(hit[0]))) : '');
    }).join('');
    var any = GRADES.filter(function (g) { return many.some(function (k) { return gradesOf(abyRow(T, k.id)).indexOf(g) >= 0; }); });
    var same = any.filter(function (g) { return many.every(function (k) { return pick[k.id] === nearest(abyRow(T, k.id), g); }); }).pop() || '';
    return '<div class="gk-abs"><h3 class="gk-h">' + esc(t('gr.ab.h')) + '</h3>' + (open ? '<p class="gk-say gk-mid gk-abq">' + esc(t('gr.aby', open)) + '</p>' : '') +
      (many.length > 1 ? row('all', esc(t('gr.ab.all')), any.map(function (g) { return [g, g]; }), same, false, '') : '') + rows +
      '<p class="note">' + esc(t('gr.ab.note')) + '</p></div>';
  }
  function choose(b) { if (b.dataset.gkaby) setGrade(b.dataset.gkaby, b.dataset.g); else setMode(b.dataset.gkmode); }
  function boostLvl() { var v = $('gkBoost') && $('gkBoost').value; return BOOST[v] ? v : 'mid'; }

  function build(section) {
    el = section;
    el.innerHTML = '<div class="card util-own"><h2 class="util-h" id="gkH"></h2><div class="ds-wrap gk-wrap"><div class="ds-inp">' +
      '<textarea id="gkIn" class="intel-in" rows="6" spellcheck="false" autocomplete="off"></textarea>' +
      '<label class="gk-cargo"><span id="gkCargoL"></span><input id="gkCargo" type="text" inputmode="decimal" autocomplete="off"></label>' +
      '<label class="gk-cargo"><span id="gkSecL"></span><select id="gkSec">' + TAGS.map(function (x) { return '<option value="' + x.s + '">' + x.s.toFixed(1) + '</option>'; }).join('') +
      '<option value="none" id="gkSecNone"></option></select></label>' +
      '<label class="gk-cargo"><span id="gkConcordL"></span><select id="gkConcord">' + EARLY.map(function (k) { return '<option value="' + k + '" id="gkConcord_' + k + '"></option>'; }).join('') + '</select></label>' +
      '<label class="gk-cargo"><span id="gkBoostL"></span><select id="gkBoost">' + ['none', 'mid', 'full'].map(function (k) { return '<option value="' + k + '" id="gkBoost_' + k + '"></option>'; }).join('') + '</select></label>' +
      '<div class="actions intel-btns"><button type="button" id="gkClear"></button></div></div><div id="gkOut" class="ds-out gk-out"></div></div></div>';
    var again = function () { clearTimeout(timer); timer = setTimeout(function () { api.save('gankFit', $('gkIn').value.slice(0, 20000)); api.save('gankCargo', $('gkCargo').value.slice(0, 40)); render(); }, 250); };
    $('gkIn').value = String(api.load('gankFit', '') || '');
    $('gkCargo').value = String(api.load('gankCargo', '') || '');
    var sv = String(api.load('gankSec', '0'));
    $('gkSec').value = sv === 'none' || tagOf(+sv) ? sv : '0';
    $('gkSec').addEventListener('change', function () { api.save('gankSec', $('gkSec').value); render(); });
    var cv = +api.load('gankConcord', 0);
    $('gkConcord').value = String(EARLY.indexOf(cv) >= 0 ? cv : 0);
    $('gkConcord').addEventListener('change', function () { api.save('gankConcord', $('gkConcord').value); render(); });
    var bv = String(api.load('gankBoost', 'mid'));
    $('gkBoost').value = BOOST[bv] ? bv : 'mid';
    $('gkBoost').addEventListener('change', function () { api.save('gankBoost', $('gkBoost').value); render(); });
    $('gkOut').addEventListener('click', function (e) { var b = e.target.closest('[data-gkmode],[data-gkaby]'); if (b) choose(b); });
    $('gkOut').addEventListener('keydown', function (e) {
      var b = e.target.closest('[data-gkmode],[data-gkaby]'), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!b || !step) return;
      e.preventDefault();
      var all = b.parentNode.children, k = [].indexOf.call(all, b);
      choose(all[(k + step + all.length) % all.length]);
    });
    $('gkIn').addEventListener('input', again);
    $('gkCargo').addEventListener('input', again);
    $('gkClear').addEventListener('click', function () { $('gkIn').value = ''; $('gkCargo').value = ''; again(); $('gkIn').focus(); });
    built = true;
  }
  // opt: the utility tab's api ({t, lang, nameLang, num, load, save, loadScript})
  function mount(section, opt) { api = opt; build(section); setLang(); }
  function setLang() {
    if (!built) return;
    $('gkH').textContent = t('util.gank');
    $('gkIn').placeholder = t('gr.ph');
    $('gkIn').setAttribute('aria-label', t('util.gank'));
    $('gkCargoL').textContent = t('gr.cargo');
    $('gkSecL').textContent = t('gr.secStart');
    $('gkSecNone').textContent = t('gr.secNone');
    $('gkConcordL').textContent = t('gr.concordL');
    EARLY.forEach(function (k) { $('gkConcord_' + k).textContent = t('gr.concordO.' + earlyKey(k)); });
    $('gkBoostL').textContent = t('gr.boostL');
    ['none', 'mid', 'full'].forEach(function (k) { $('gkBoost_' + k).textContent = t('gr.boostO.' + k); });
    $('gkClear').textContent = t('intel.clear');
    if (shown) render();
  }
  // the page came into view: the data files load the first time only
  function show() { if (built && !shown) { shown = true; render(); } }

  // a fit from another page; not saved, so the typed one comes back with the next visit
  function put(text) { if (!built) return; $('gkIn').value = text; $('gkCargo').value = ''; shown = true; render(); }

  root.WCGank = { mount: mount, put: put, setLang: setLang, show: show, evaluate: evaluate, volume: volume, typeName: typeName, calc: calc, ehp: ehp, volleysToKill: volleysToKill, shipGuns: shipGuns, shipsNeeded: shipsNeeded, withRepairs: withRepairs,
    verdict: verdict, tone: tone, alignOf: alignOf, modesOf: modesOf, VERDICTS: VERDICTS, STEPS: STEPS, luck: luck, pumped: pumped, BOOST: BOOST, secLoss: secLoss, secCost: secCost, span: span, TAGS: TAGS, rigTest: rigTest, GRADES: GRADES, middle: middle, graded: graded, gradesOf: gradesOf, nearest: nearest, abyKinds: abyKinds, concordSecs: concordSecs, EARLY: EARLY, parseFit: parseFit, parseIsk: parseIsk, worth: worth, assess: assess, gankerOf: gankerOf, PRESETS: PRESETS, SECS: SECS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCGank;
})(typeof window !== 'undefined' ? window : globalThis);
