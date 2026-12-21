/* Risk estimate for the opponent analysis (app/opintel.js): of the small fights (9 attackers or fewer) a pilot will be
   on in the coming weeks, what share they will be on the killing side, read from what the analysis already fetched
   (the newest killmails, the loss page, zKillboard's monthly stats and the birthday). Weights only, no names or ids:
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
  var POD = 29, SMALL = 9, BLOB = 25, WINDOW = 200, DAY = 864e5;
  var SPACES = ['highsec', 'lowsec', 'nullsec', 'w-space'];

  function logit(p) { return Math.log(p / (1 - p)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function labels(k) { return (k.zkb && k.zkb.labels) || []; }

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
    var W = clean(kms).sort(function (a, b) { return Date.parse(b.killmail_time) - Date.parse(a.killmail_time); }).slice(0, WINDOW);
    var extra = clean(losses);
    var isVic = function (k) { return !!k.victim && k.victim.character_id === id; };
    var me = function (k) { var a = k.attackers || []; for (var i = 0; i < a.length; i++) if (a[i].character_id === id) return a[i]; return null; };
    var f = { n: W.length, k: 0, l: 0, sk: 0, sl: 0, solo: 0, soloL: 0, days: 0, idle: null, gang: 0, blob: 0, dmg: 0, fb: 0, hunt: 0,
      lossN: 0, pod: 0, pve: 0, kd: 0, kl: 0, iskEff: null, age: null, hi: 0, lo: 0, ns: 0, wh: 0 };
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
    f.days = days.size;
    if (W.length) f.idle = Math.max(0, Math.round((now - Date.parse(W[0].killmail_time)) / DAY));
    if (kills) { f.gang = gang / kills; f.blob /= kills; f.dmg = dmg / kills; f.fb /= kills; f.hunt /= kills; }
    f.lossN = lossG.length;
    if (lossG.length) {
      f.pod = lossG.filter(function (g) { return g === POD; }).length / lossG.length;
      f.pve = lossG.filter(function (g) { return PVE.has(g); }).length / lossG.length;
    }
    if (W.length) { f.hi = sp[0] / W.length; f.lo = sp[1] / W.length; f.ns = sp[2] / W.length; f.wh = sp[3] / W.length; }
    var months = (st && st.months) || {}, iD = 0, iL = 0, before = opts && opts.before;
    Object.keys(months).forEach(function (ym) {
      if (before && ym >= before) return;
      var m = months[ym] || {};
      f.kd += m.shipsDestroyed || 0; f.kl += m.shipsLost || 0; iD += m.iskDestroyed || 0; iL += m.iskLost || 0;
    });
    if (iD + iL > 0) f.iskEff = iD / (iD + iL);
    var born = Date.parse(st && st.info && st.info.birthday);
    if (!isNaN(born)) f.age = (now - born) / (365.25 * DAY);
    return f;
  }

  // the model's inputs, each a plain number from the raw signs
  var FEATS = {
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

  // fitted weights (standardised inputs: (x - mu) / sd, then log-odds). Research fit of 2026-12-20: 239 pilots, cutoff
  // 2026-11-20, small-fight win share over the next 30 days. In cross-validation it beat the score the analysis showed
  // before (log loss 0.497 against 0.516, better in every bootstrap resample) and matched models with 3 to 21 signs.
  // The small-fight kill share carries most of it; the all-time kills against losses adds a little.
  var MODEL = { names: ['sgShare', 'allKD'], mu: [0.61696, 0.99405], sd: [1.6467, 1.64433], b: [0.92354, 1.00006, 0.18549] };

  function predict(f, model) {
    var m = model || MODEL;
    if (!m) return null;
    var z = m.b[0];
    for (var j = 0; j < m.names.length; j++) z += m.b[j + 1] * (FEATS[m.names[j]](f) - m.mu[j]) / m.sd[j];
    return 1 / (1 + Math.exp(-z));
  }

  // risk levels 1-10 from the chance to win (owner: as fine as the data allows). Most pilots who fight win most small
  // fights (median 73%), so the steps are finer at the top. On held-out pilots (research analysis/risk/grain.js) the
  // levels came true as predicted: 22/36/45/56/65/75/82/87/93/96% predicted, 22/34/49/60/59/78/81/84/94/98% happened.
  // Levels 4 and 5 (50-70%) could not be told apart in that sample; the forward test checks them again.
  var LEVELS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95];
  // five words for the ten levels: 1-2 low, 3-4 moderate, 5-6 high, 7-8 very high, 9-10 extreme
  function band(level) { return Math.ceil(level / 2); }
  // reliability: [at least n killmails, at most idle days]. A pilot idle for more than 30 days was off by twice as much,
  // so idle alone drops it to low. ERR: average distance between the estimate and what happened, by label (pilots
  // with 10 or more small fights afterwards; part of it is the luck of a few weeks).
  var RELY = { high: [100, 30], med: [10, 30] };
  var ERR = { high: 0.11, med: 0.18, low: 0.21 };
  function reliability(f) {
    if (f.n >= RELY.high[0] && f.idle != null && f.idle <= RELY.high[1]) return 'high';
    if (f.n >= RELY.med[0] && f.idle != null && f.idle <= RELY.med[1]) return 'med';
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
    return { p: p, level: level, band: band(level), rel: rel, err: ERR[rel], n: f.n, idle: f.idle, sk: f.sk, sl: f.sl, k: f.k, l: f.l, why: why, estimate: true };
  }

  return { signs: signs, FEATS: FEATS, predict: predict, assess: assess, reliability: reliability, band: band, MODEL: MODEL, LEVELS: LEVELS, RELY: RELY, ERR: ERR, SMALL: SMALL, HUNT: HUNT, PVE: PVE };
});
