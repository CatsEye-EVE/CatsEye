/* Risk estimate for the opponent analysis (app/opintel.js): of the small fights (9 attackers or fewer) a pilot will be
   in during the coming weeks, what share they will win, read from what the analysis already fetched (the newest
   killmails, the loss page, zKillboard's monthly stats and the birthday). A fight is counted once, however many
   killmails it left, so tags in a big fleet battle move nothing here. Weights only, no names or ids:
   the model was fitted and checked in the private research (analysis/risk: pilots sampled across every kind of space,
   signs taken before a cutoff, the weeks after it as the answer, scored on pilots it was not fitted on). Every result
   is an estimate and carries how much data it stands on and how far off it was in that test.
   The same signs() feed the research scripts, so what the app computes is what was measured.
   window.WCRisk in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCRisk = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // hulls that hunt: interceptor, interdictor, HIC, force and combat recon, T3 cruiser and destroyer, assault frigate,
  // HAC, stealth bomber, black ops, covert ops
  var HUNT = new Set([831, 541, 894, 833, 906, 963, 1305, 324, 358, 834, 898, 830]);
  // what people who are not out to fight lose: haulers, mining barges and exhumers, freighters, transports, blockade
  // runners, industrial command ships, the Rorqual, shuttles
  var PVE = new Set([28, 463, 543, 513, 902, 380, 1202, 941, 883, 31]);
  // hulls whose job their ship group does not say: the tech 1 logistics cruisers, the Rodiva and the Nestor, and the tech 1
  // e-war hulls, all filed under frigates, cruisers and battleships. By the fits of 45 days of losses (2026-06-28 to
  // 2026-12-24): two remote repairers on 89-98% of the four cruisers and 54% of the Nestors, the one mutadaptive repairer a ship can
  // carry on every Rodiva, e-war on 61-93% of the seven. Left out: the logistics frigates (15-45%), Arbitrator and Bellicose
  // (45-47%), Crucifier Navy Issue (e-war beside a full rack of guns)
  var HULL_ROLE = { 620: 'logi', 625: 'logi', 631: 'logi', 634: 'logi', 49712: 'logi', 33472: 'logi',
    584: 'ewar', 609: 'ewar', 2161: 'ewar', 3766: 'ewar', 632: 'ewar', 633: 'ewar', 640: 'ewar' };
  function roleOf(type) { return HULL_ROLE[type] || ''; }
  var POD = 29, SMALL = 9, BLOB = 25, WINDOW = 200, MORE = 800, DAY = 864e5, FIGHT_GAP = 30 * 60000;
  var SPACES = ['highsec', 'lowsec', 'nullsec', 'w-space'];

  function logit(p) { return Math.log(p / (1 - p)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function labels(k) { return (k.zkb && k.zkb.labels) || []; }

  // Fights: records of one pilot (or group) in one system, each less than 30 minutes after the one before. side(k):
  // 1 a kill, -1 a loss, 0 not theirs. A big battle leaves dozens of killmails with the same pilot on them; counted by
  // fight, what a pilot did later was called better on every indicator of the report than counted by killmail
  // (research analysis/blob: 3,286 pilots, records before 2026-11-20 against the 30 days after).
  function fights(kms, side) {
    var rows = [], open = {}, out = [];
    (kms || []).forEach(function (k) { var s = side(k), t = Date.parse(k.killmail_time); if (s && !isNaN(t)) rows.push({ k: k, t: t, s: s }); });
    rows.sort(function (a, b) { return a.t - b.t; }).forEach(function (r) {
      var sys = r.k.solar_system_id, f = open[sys];
      if (!f || r.t - f.end > FIGHT_GAP) { f = { sys: sys, start: r.t, end: r.t, n: 0, kills: [], losses: [] }; open[sys] = f; out.push(f); }
      f.end = r.t; f.n = Math.max(f.n, (r.k.attackers || []).length);
      (r.s > 0 ? f.kills : f.losses).push(r.k);
    });
    return out;
  }

  // raw signs. kms: the pilot's killmails, any order (kills and losses); losses: their loss page (may repeat kms);
  // st: zKillboard stats (months, info.birthday); now: ms. opts.group(type) -> SDE group; opts.before: 'YYYYMM', only
  // months before it count (the research cutoff), else every month.
  function signs(id, kms, losses, st, now, opts) {
    var group = (opts && opts.group) || function () { return 0; }, seen = new Set();
    var clean = function (list) {
      return (Array.isArray(list) ? list : []).filter(function (k) {
        if (!k || !k.killmail_id || !k.killmail_time || seen.has(k.killmail_id) || (k.zkb && k.zkb.npc)) return false;
        seen.add(k.killmail_id); return true;
      });
    };
    var all = clean(kms).sort(function (a, b) { return Date.parse(b.killmail_time) - Date.parse(a.killmail_time); }).slice(0, MORE), W = all.slice(0, WINDOW);
    var extra = clean(losses);
    var isVic = function (k) { return !!k.victim && k.victim.character_id === id; };
    var me = function (k) { var a = k.attackers || []; for (var i = 0; i < a.length; i++) if (a[i].character_id === id) return a[i]; return null; };
    var f = { n: W.length, k: 0, l: 0, sk: 0, sl: 0, solo: 0, soloL: 0, days: 0, idle: null, gang: 0, blob: 0, dmg: 0, fb: 0, hunt: 0,
      fw: 0, fx: 0, fl: 0, hk: 0, hl: 0, lossN: 0, pod: 0, pve: 0, kd: 0, kl: 0, iskEff: null, age: null, hi: 0, lo: 0, ns: 0, wh: 0 };
    var days = new Set(), kills = 0, gang = 0, dmg = 0, lossG = [], sp = [0, 0, 0, 0];
    W.forEach(function (k) {
      var small = (k.attackers || []).length <= SMALL, a;
      days.add(k.killmail_time.slice(0, 10));
      var L = labels(k);
      for (var s = 0; s < SPACES.length; s++) if (L.indexOf('loc:' + SPACES[s]) >= 0) sp[s]++;
      if (isVic(k)) {
        f.l++; if (small) f.sl++;
        if (k.zkb && k.zkb.solo) f.soloL++;
        lossG.push(group(k.victim.ship_type_id));
      } else if ((a = me(k))) {
        f.k++; if (small) f.sk++;
        if (k.zkb && k.zkb.solo) f.solo++;
        var att = k.attackers, tot = 0;
        for (var i = 0; i < att.length; i++) tot += att[i].damage_done || 0;
        kills++; gang += att.length;
        if (att.length >= BLOB) f.blob++;
        dmg += (a.damage_done || 0) / (tot || 1);
        if (a.final_blow) f.fb++;
        if (HUNT.has(group(a.ship_type_id))) f.hunt++;
      }
    });
    extra.forEach(function (k) { if (isVic(k)) lossG.push(group(k.victim.ship_type_id)); });
    // small fights won (a kill, no ship lost), traded (both) and lost (a ship lost, no kill); an own pod alone is neither
    fights(all, function (k) {
      if ((k.attackers || []).length > SMALL) return 0;
      if (isVic(k)) return group(k.victim.ship_type_id) === POD ? 0 : -1;
      return me(k) ? 1 : 0;
    }).forEach(function (x) { if (!x.losses.length) f.fw++; else if (x.kills.length) f.fx++; else f.fl++; });
    f.days = days.size;
    if (W.length) f.idle = Math.max(0, Math.round((now - Date.parse(W[0].killmail_time)) / DAY));
    if (kills) { f.gang = gang / kills; f.blob /= kills; f.dmg = dmg / kills; f.fb /= kills; f.hunt /= kills; }
    f.lossN = lossG.length;
    if (lossG.length) {
      f.pod = lossG.filter(function (g) { return g === POD; }).length / lossG.length;
      f.pve = lossG.filter(function (g) { return PVE.has(g); }).length / lossG.length;
    }
    if (W.length) { f.hi = sp[0] / W.length; f.lo = sp[1] / W.length; f.ns = sp[2] / W.length; f.wh = sp[3] / W.length; }
    var months = (st && st.months) || {}, iD = 0, iL = 0, before = opts && opts.before, d6 = new Date(now), half;
    d6 = new Date(Date.UTC(d6.getUTCFullYear(), d6.getUTCMonth() - 5, 1)); half = d6.toISOString().slice(0, 7).replace('-', '');
    Object.keys(months).forEach(function (ym) {
      if (before && ym >= before) return;
      var m = months[ym] || {};
      if (ym >= half) { f.hk += m.shipsDestroyed || 0; f.hl += m.shipsLost || 0; }
      f.kd += m.shipsDestroyed || 0; f.kl += m.shipsLost || 0; iD += m.iskDestroyed || 0; iL += m.iskLost || 0;
    });
    if (iD + iL > 0) f.iskEff = iD / (iD + iL);
    var born = Date.parse(st && st.info && st.info.birthday);
    if (!isNaN(born)) f.age = (now - born) / (365.25 * DAY);
    return f;
  }

  // the model's inputs, each a plain number from the raw signs
  var FEATS = {
    sgFight: function (f) { return Math.log((f.fw + f.fx / 2 + 1) / (f.fl + f.fx / 2 + 1)); },
    halfKD: function (f) { return Math.log((f.hk + 1) / (f.hl + 1)); },
    kShare: function (f) { return logit((f.k + 1) / (f.k + f.l + 2)); },
    sgShare: function (f) { return logit((f.sk + 1) / (f.sk + f.sl + 2)); },
    n: function (f) { return Math.log(1 + f.n); },
    solo: function (f) { return Math.log(1 + f.solo); },
    iskEff: function (f) { return f.iskEff == null ? 0 : logit(clamp(f.iskEff, 0.01, 0.99)); },
    allKD: function (f) { return logit((f.kd + 1) / (f.kd + f.kl + 2)); },
    allN: function (f) { return Math.log(1 + f.kd + f.kl); },
    gang: function (f) { return Math.log(1 + f.gang); },
    blob: function (f) { return f.blob; }, dmg: function (f) { return f.dmg; }, fb: function (f) { return f.fb; }, hunt: function (f) { return f.hunt; },
    pod: function (f) { return f.pod; }, pve: function (f) { return f.pve; },
    idle: function (f) { return Math.log(1 + (f.idle || 0)); }, days: function (f) { return Math.log(1 + f.days); },
    age: function (f) { return Math.min(f.age || 0, 15) / 10; },
    hi: function (f) { return f.hi; }, lo: function (f) { return f.lo; }, ns: function (f) { return f.ns; }, wh: function (f) { return f.wh; }
  };

  // fitted weights (standardised inputs: (x - mu) / sd, then log-odds). Research fit of 2026-12-21 (analysis/blob): 12,343
  // pilots from EVE Ref's killmail dumps, cutoff 2026-11-20, small fights won over the next 30 days (a trade is half a
  // win). The small-fight record counted by fight carries most of it; six months of kills against losses adds a little.
  // Against the first model (239 pilots, counted by killmail) its log loss was lower by 0.0027 on held-out pilots
  // (95%: 0.0018 to 0.0035).
  var MODEL = { names: ['sgFight', 'halfKD'], mu: [0.58814, 1.29241], sd: [1.40736, 1.79621], b: [0.79951, 0.88342, 0.34751] };

  function predict(f, model) {
    var m = model || MODEL;
    if (!m) return null;
    var z = m.b[0];
    for (var j = 0; j < m.names.length; j++) z += m.b[j + 1] * (FEATS[m.names[j]](f) - m.mu[j]) / m.sd[j];
    return 1 / (1 + Math.exp(-z));
  }

  // risk levels 1-10 from the chance to win (owner: as fine as the data allows). Most pilots who fight win most small
  // fights, so the steps are finer at the top. On held-out pilots (research analysis/blob/risk-fit.js) the levels came
  // true as predicted: 18/35/45/56/65/75/83/87/92/97% predicted, 18/36/48/56/65/75/82/88/93/98% happened.
  var LEVELS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95];
  // five words for the ten levels: 1-2 low, 3-4 moderate, 5-6 high, 7-8 very high, 9-10 extreme
  function band(level) { return Math.ceil(level / 2); }
  // reliability: [at least n small fights read, at most idle days]. ERR: average distance between the estimate and what
  // happened, by label (3,224 pilots with 10 or more small fights afterwards; part of it is the luck of a few weeks).
  var RELY = { high: [40, 30], med: [10, 30] };
  var ERR = { high: 0.08, med: 0.11, low: 0.18 };
  function reliability(f) {
    var n = f.fw + f.fx + f.fl;
    if (n >= RELY.high[0] && f.idle != null && f.idle <= RELY.high[1]) return 'high';
    if (n >= RELY.med[0] && f.idle != null && f.idle <= RELY.med[1]) return 'med';
    return 'low';
  }
  // the estimate for one pilot, with what moved it most (standardised sign times its weight, in log-odds)
  function assess(id, kms, losses, st, now, opts) {
    var m = (opts && opts.model) || MODEL, f = signs(id, kms, losses, st, now, opts);
    if (!m || !f.n) return null;
    var p = Math.round(predict(f, m) * 100) / 100, level = 1;   // the level follows the percent shown
    for (var i = 0; i < LEVELS.length; i++) if (p >= LEVELS[i]) level = i + 2;
    var why = m.names.map(function (k, j) { return [k, m.b[j + 1] * (FEATS[k](f) - m.mu[j]) / m.sd[j]]; })
      .filter(function (x) { return Math.abs(x[1]) >= 0.15; })
      .sort(function (a, b) { return Math.abs(b[1]) - Math.abs(a[1]); }).slice(0, 3)
      .map(function (x) { return { k: x[0], up: x[1] > 0 }; });
    var rel = reliability(f);
    return { p: p, level: level, band: band(level), rel: rel, err: ERR[rel], n: f.n, idle: f.idle, w: f.fw, x: f.fx, lo: f.fl, k: f.k, l: f.l, why: why, estimate: true };
  }

  return { roleOf: roleOf, signs: signs, fights: fights, FEATS: FEATS, predict: predict, assess: assess, reliability: reliability, band: band, MODEL: MODEL, LEVELS: LEVELS, RELY: RELY, ERR: ERR, SMALL: SMALL, HUNT: HUNT, PVE: PVE };
});
