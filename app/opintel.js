/* Opponent analysis: what a pilot, corporation or alliance usually does, read from zKillboard's public records
   (the all-time stats and the latest 200 killmails): when they play, who they fly with, how they fight, what they fly,
   how their fleets are made up, what they did lately, and an estimate of their skill, always shown with its evidence.
   Counted by fight, not by killmail (owner, 2026-12-21: tagging kills in big null-sec battles blurs a pilot's
   indicators): one battle is one fight however many of its killmails carry the pilot's name.
   For logged-in pilots, LIMIT targets a day per device, the day turning at downtime (11:00 EVE time); supporters
   (WCSSO.member) are not counted. A run that fails or finds nothing does not count, and the same target
   again is no second one. The count is kept on this device, so it is a soft limit: a real limit for a promotion needs a server. Loaded by app/map.js when the d-scan & local intel page opens, with
   app/opmbx.js (multibox and fight-role estimates; works without it). */
(function (root) {
  'use strict';
  var ZK = 'https://zkillboard.com';
  var KINDS = { character: 'characterID', corporation: 'corporationID', alliance: 'allianceID' };
  // zKillboard labels a killmail by its number of attackers; '#:100+' and '#:1000+' are shown together
  var GANG = [['#:1'], ['#:2+'], ['#:5+'], ['#:10+'], ['#:25+'], ['#:50+'], ['#:100+', '#:1000+']];
  var GANG_TXT = ['1', '2–4', '5–9', '10–24', '25–49', '50–99', '100+'];
  var SPACE = ['highsec', 'lowsec', 'nullsec', 'w-space', 'pochven', 'abyssal'];
  var TZS = [['tz:eu', 'EU'], ['tz:ru', 'RU'], ['tz:au', 'AU'], ['tz:use', 'US East'], ['tz:usw', 'US West']];
  // ship group (SDE groupID, as data/ships.js has it) -> what that hull does in a fleet; anything else deals damage
  var ROLE = {
    831: 'tackle', 541: 'tackle', 894: 'tackle', 832: 'logi', 1527: 'logi', 1538: 'fax',
    540: 'command', 1534: 'command', 1972: 'command', 5120: 'command', 833: 'ewar', 906: 'ewar', 893: 'ewar', 834: 'bomber',
    485: 'capital', 4594: 'capital', 547: 'capital', 659: 'capital', 30: 'titan', 830: 'covert', 898: 'covert',
    29: 'other', 31: 'other', 28: 'hauler', 380: 'hauler', 1202: 'hauler', 513: 'hauler', 902: 'hauler', 463: 'other', 543: 'other',
    883: 'other', 941: 'other', 1022: 'other', 5087: 'other', 4902: 'other', 1283: 'other'
  };
  function byHull(ty) { return (root.WCRisk && root.WCRisk.roleOf && root.WCRisk.roleOf(ty)) || ''; }   // tech 1 logistics and e-war
  var ROLES = ['dps', 'tackle', 'logi', 'command', 'ewar', 'bomber', 'capital', 'titan', 'fax', 'covert', 'hauler', 'other'];
  var FLAG_CRUISER = 1972, LOW_DATA = 20, DAY = 864e5;
  var SMALL_FIGHT = 9;   // pilots attacking on a killmail: the small fight the risk estimate counts too (app/oprisk.js SMALL)
  var BIG_FIGHT = 50, TAG = 0.01;   // a big battle, and the share of the damage under which a kill in one is only a tag
  // indicators come from the fights read when there are this many, else from zKillboard's all-time counts
  var CREW_DAYS = 180, CREW_FIGHTS = 40;   // the alts beside a pilot change over the years: the latest fights only
  var MIN_FIGHTS = 10, MIN_HOURS = 20;
  // a page of zKillboard is 200 killmails, which can be two evenings of one war: a pilot's older pages are read until
  // SMALL_WANT small-fight killmails are in hand, up to PAGES pages (research analysis/blob: 'more' against 'r200')
  var PAGE = 200, PAGES = 4, SMALL_WANT = 60;
  // of the 8 companions named, the share who fought beside the pilot 2+ times in the next 30 days: counted by
  // killmail, and by fight with small and recent fights first (research analysis/blob/bench-own.js, 2,463 pilots)
  var WITH_TEST = [0.444, 0.508];
  var LI = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 };
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ru: 'ru-RU', ja: 'ja-JP', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lab(st, k, f) { var L = (st && st.labels) || {}; return (L[k] && +L[k][f]) || 0; }
  function add(map, key, n) { if (key) map[key] = (map[key] || 0) + (n == null ? 1 : n); }
  function top(map, n) {
    return Object.keys(map).map(function (k) { return [k, map[k]]; })
      .sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }).slice(0, n);
  }
  function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (p, q) { return p - q; }), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); }
  function ratio(v) { return v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10); }
  var DT = 11 * 3600000;   // daily downtime, 11:00 EVE time (UTC): the analysis day turns there
  function day(ms) { return new Date(ms - DT).toISOString().slice(0, 10); }   // the day since the last downtime

  // ---------- skill: four or five scored signals, each shown with its value and points ----------
  // small-gang kill/loss (4 or fewer attackers on the killmail) weighs most: blob kills inflate the plain kill/loss
  function skill(st, kind, now) {
    var D = 'shipsDestroyed', L = 'shipsLost';
    var sgD = lab(st, '#:1', D) + lab(st, '#:2+', D), sgL = lab(st, '#:1', L) + lab(st, '#:2+', L);
    var kd = +st.shipsDestroyed || 0, kl = +st.shipsLost || 0, iD = +st.iskDestroyed || 0, iL = +st.iskLost || 0;
    var solo = +st.soloKills || 0, soloL = +st.soloLosses || 0, info = st.info || {};
    var born = Date.parse(kind === 'character' ? info.birthday : info.date_founded), years = isNaN(born) ? 0 : (now - born) / (365.25 * DAY);
    var sg = (sgD + 1) / (sgL + 1), eff = iD + iL > 0 ? iD / (iD + iL) : 0, soloKL = (solo + 1) / (soloL + 1);
    var f = [
      { k: 'sg', v: [ratio(sg), sgD, sgL], p: clamp(Math.log2(sg) + 1, 0, 4) / 4 * 35, m: 35 },
      { k: 'isk', v: [Math.round(eff * 100)], p: clamp((eff - 0.4) / 0.55, 0, 1) * 25, m: 25 },
      { k: 'solo', v: [solo, ratio(soloKL), soloL], p: clamp(Math.log10(solo + 1) / 3, 0, 1) * clamp(0.5 + soloKL / 4, 0.5, 1) * 15, m: 15 },
      { k: 'exp', v: [kd, kl], p: clamp(Math.log10(kd + kl + 1) / 4, 0, 1) * 15, m: 15 }
    ];
    if (kind === 'character') f.push({ k: 'age', v: [ratio(years)], p: clamp(years / 8, 0, 1) * 10, m: 10 });
    var got = sum(f.map(function (x) { return x.p; })), max = sum(f.map(function (x) { return x.m; }));
    var score = Math.round(got / max * 100), n = kd + kl;
    var tier = n < LOW_DATA ? 0 : score >= 80 ? 5 : score >= 60 ? 4 : score >= 40 ? 3 : score >= 20 ? 2 : 1;
    f.forEach(function (x) { x.p = Math.round(x.p); });
    return { score: score, tier: tier, n: n, f: f, danger: st.dangerRatio, gang: st.avgGangSize };
  }

  // ---------- active hours: zKillboard's weekday x hour grid, in EVE time (UTC) for everybody (owner, 2026-12-23) ----------
  // off (minutes) turns the grid; only results kept from versions before 5.2.1 need it, see eveTime()
  function hours(act, off) {
    var grid = [], byH = [], tot = 0, sh = Math.round((off || 0) / 60), d, h;
    for (d = 0; d < 7; d++) { grid.push([]); for (h = 0; h < 24; h++) grid[d].push(0); }
    for (h = 0; h < 24; h++) byH.push(0);
    for (d = 0; d < 7; d++) {
      var row = (act && act[d]) || {};
      for (h = 0; h < 24; h++) {
        var n = +row[h] || 0;
        if (!n) continue;
        var lh = h + sh, ld = d;
        while (lh >= 24) { lh -= 24; ld = (ld + 1) % 7; }
        while (lh < 0) { lh += 24; ld = (ld + 6) % 7; }
        grid[ld][lh] += n; byH[lh] += n; tot += n;
      }
    }
    if (!tot) return null;
    var best = -1, at = 0;
    for (h = 0; h < 24; h++) { var s = byH[h] + byH[(h + 1) % 24] + byH[(h + 2) % 24]; if (s > best) { best = s; at = h; } }
    var days = grid.map(sum), order = days.map(function (v, i) { return i; }).sort(function (p, q) { return days[q] - days[p]; });
    return { grid: grid, byH: byH, tot: tot, peak: at, share: best / tot, days: days, top: order.slice(0, 2), sh: sh };
  }

  // ---------- fights ----------
  // (app/oprisk.js; without that module every killmail stands alone, as zKillboard counts)
  // pilots on the attacking side: rats, gate guns and structures join a killmail but are no gang (NPCs sit on 29% of
  // low-sec killmails; research analysis/insight: the size forecast is better without them, log loss 1.282 -> 1.269)
  function headcount(k) { return (k.attackers || []).filter(function (a) { return a.character_id; }).length; }
  function fightsOf(kms, side) {
    if (root.WCRisk && root.WCRisk.fights) return root.WCRisk.fights(kms, side);
    return kms.filter(side).map(function (k) {
      var t = Date.parse(k.killmail_time), won = side(k) > 0;
      return { sys: k.solar_system_id, start: t, end: t, n: headcount(k), kills: won ? [k] : [], losses: won ? [] : [k] };
    }).sort(function (a, b) { return a.start - b.start; });
  }
  function sizeW(n) { return n <= SMALL_FIGHT ? 1 : 1 / (1 + (n - SMALL_FIGHT) / 10); }   // as contrib() in app/opcombat.js
  function maxAtt(list) { return list.reduce(function (m, k) { return Math.max(m, headcount(k)); }, 0); }
  // fights in the shape of zKillboard's stats (labels and the weekday x hour grid), so the same code reads either
  // awox labels say a friend was among the shooters of that killmail, which in a big battle is stray fire of anyone's:
  // counted here only when the pilot's own group shot a ship of its own corporation or alliance in a small fight
  // one pilot against one in high sec is a duel, not awoxing: a third of all such kills, 1% of them haulers or miners.
  // Nor is it a betrayal by itself, so the tag says only what happened: of 5,196 pilots who shot a fitted combat ship of
  // their own side 4% were in another corporation 30 days later, of all pilots 6%. Ships blown up on agreement are left out where the
  // killmail shows it: nothing fitted, a corvette or a shuttle, and gank ships of friends that CONCORD was shooting as well
  var CONCORD = 1000125, UNARMED = { 28: 1, 380: 1, 1202: 1, 513: 1, 902: 1, 463: 1, 543: 1, 1283: 1, 941: 1, 883: 1, 4902: 1 };
  function ownShot(k, mine, group) {
    var v = k.victim, at = k.attackers || [], n = headcount(k), pod = v.ship_type_id === 670 || v.ship_type_id === 33328;
    if (n === 1 && ((k.zkb && k.zkb.labels) || []).indexOf('loc:highsec') >= 0 && !UNARMED[group(v.ship_type_id)]) return false;
    var g = group(v.ship_type_id), bare = v.bare || Array.isArray(v.items) && !v.items.some(function (i) { return i.flag >= 11 && i.flag <= 34; });
    if (g === 31 || g === 237 || bare || at.some(function (a) { return a.corporation_id === CONCORD; })) return false;
    return !pod && n <= 9 && at.some(function (a) { return mine(a) && ((v.corporation_id >= 98e6 && a.corporation_id === v.corporation_id) || (!!v.alliance_id && a.alliance_id === v.alliance_id)); });
  }
  function asStats(F, mine, group) {
    var st = { shipsDestroyed: 0, shipsLost: 0, labels: {}, activity: {} };
    F.forEach(function (f) {
      var won = f.kills.length > 0, list = won ? f.kills : f.losses, key = won ? 'shipsDestroyed' : 'shipsLost', n = maxAtt(list), L = {}, d = new Date(f.start);
      st[key]++;
      L[n <= 1 ? '#:1' : n <= 4 ? '#:2+' : n <= 9 ? '#:5+' : n <= 24 ? '#:10+' : n <= 49 ? '#:25+' : n <= 99 ? '#:50+' : '#:100+'] = 1;
      list.forEach(function (k) { ((k.zkb && k.zkb.labels) || []).forEach(function (x, i, labels) { if (x.charAt(0) !== '#' && !/awox/.test(x) && (x !== 'ganked' || labels.indexOf('loc:highsec') >= 0)) L[x] = 1; }); if (won && ownShot(k, mine, group)) L.awox = 1; });
      Object.keys(L).forEach(function (x) { var o = st.labels[x] = st.labels[x] || {}; o[key] = (o[key] || 0) + 1; });
      var row = st.activity[d.getUTCDay()] = st.activity[d.getUTCDay()] || {}; row[d.getUTCHours()] = (row[d.getUTCHours()] || 0) + 1;
    });
    return st;
  }

  // ---------- fighting style, from the labels ----------
  function gangOf(st, f) { return GANG.map(function (ks) { return sum(ks.map(function (k) { return lab(st, k, f); })); }); }
  function styles(st) {
    var D = 'shipsDestroyed', g = gangOf(st, D), tot = sum(g), kd = +st.shipsDestroyed || tot, out = [];
    if (!tot) return out;
    var solo = g[0] / tot, small = (g[0] + g[1]) / tot, mid = (g[2] + g[3]) / tot, big = (g[4] + g[5] + g[6]) / tot;
    if (solo >= 0.15) out.push(['solo', solo]);
    if (small >= 0.5) out.push(['small', small]); else if (mid >= 0.5) out.push(['mid', mid]); else if (big >= 0.4) out.push(['blob', big]);
    var share = function (k) { return lab(st, k, D) / kd; };
    if (share('capinv') >= 0.2) out.push(['cap', share('capinv')]);
    var gank = Math.min(share('ganked'), share('loc:highsec')) + share('concord');
    if (gank >= 0.1) out.push(['gank', gank]);
    if (share('loc:w-space') >= 0.35) out.push(['wh', share('loc:w-space')]);
    if (share('fw:amamin') + share('fw:calgal') >= 0.2) out.push(['fw', share('fw:amamin') + share('fw:calgal')]);
    if (share('loc:abyssal') >= 0.1) out.push(['aby', share('loc:abyssal')]);
    if (share('awox') + share('a:awox') >= 0.03) out.push(['awox', share('awox') + share('a:awox')]);
    return out;
  }

  // ---------- faction warfare ----------
  // Everybody enlisted with a militia has its faction on their killmails, the two pirate ones included. zKillboard's labels
  // of the war are only for kills of one empire's militia by the other's, so a pilot of the Angels or the Guristas (a quarter
  // of all militia pilots in December 2026) had none. Being enlisted is no style yet: highsec gankers enlist too, and one in
  // seven of the others hardly meets another militia, so the tag goes by the fights against one.
  // rows: the newest killmails first. [faction, killmails with it, of, killmails against another militia]
  var MILITIA = { 500001: 1, 500002: 1, 500003: 1, 500004: 1, 500010: 1, 500011: 1 }, MIL_LAST = 50, MIL_MIN = 5;
  function militia(rows, mine) {
    var last = rows.slice(0, MIL_LAST), by = {}, foe = {}, newest = {}, best, fac = function (p) { return p && p.character_id && MILITIA[p.faction_id] ? p.faction_id : 0; };
    last.forEach(function (k, i) {
      var seen = {}, at = k.attackers || [], vf = fac(k.victim), lost = mine(k.victim);
      [k.victim].concat(at).forEach(function (p) { if (mine(p) && fac(p)) seen[p.faction_id] = 1; });
      Object.keys(seen).forEach(function (f) {
        by[f] = (by[f] || 0) + 1; if (!i) newest[f] = 1;
        if (lost ? at.some(function (p) { return fac(p) && fac(p) !== +f; }) : vf && vf !== +f) foe[f] = (foe[f] || 0) + 1;
      });
    });
    best = top(by, 1)[0];
    return best && best[1] >= MIL_MIN && best[1] / last.length >= 0.5 && newest[best[0]] ? [+best[0], best[1], last.length, foe[best[0]] || 0] : null;
  }
  // kills that say little about a fight: ships caught in high sec before CONCORD came, and the gank ships it destroyed
  // afterwards, which are flown to be lost. [share of the kills, ships lost to CONCORD, share of the losses]
  function ganks(st, kills) {
    var D = 'shipsDestroyed', L = 'shipsLost', kd = +st.shipsDestroyed || 0, kl = +st.shipsLost || 0, n = lab(st, 'concord', L);
    // Only a complete list can give the overlap. Otherwise cap the label at the highsec total.
    var g = Math.min(lab(st, 'ganked', D), lab(st, 'loc:highsec', D));
    if (kd && kills.length === kd && kills.every(function (k) { return k.zkb && Array.isArray(k.zkb.labels); })) {
      g = kills.filter(function (k) { return k.zkb.labels.indexOf('ganked') >= 0 && k.zkb.labels.indexOf('loc:highsec') >= 0; }).length;
    }
    var a = kd ? g / kd : 0;
    if (!isFinite(kl) || kl <= 0 || kl < n) n = 0;
    var r = [a >= 0.3 && kd >= LOW_DATA ? Math.round(a * 1000) / 1000 : 0, n >= 10 && n / kl >= 0.2 ? n : 0, kl ? Math.round(n / kl * 1000) / 1000 : 0];
    return r[0] || r[1] ? r : null;
  }

  // ---------- the whole report: plain data, so it can be kept for the day and tested without a page ----------
  // ships: { group(type) -> SDE groupID or 0 }
  var GROUP_HOURS = 500;
  function acts(st) { var a = st.activity || {}, n = 0; Object.keys(a).forEach(function (d) { Object.keys(a[d] || {}).forEach(function (h) { n += +a[d][h] || 0; }); }); return n; }
  function analyze(kind, id, st, kms, now, ships) {
    st = st || {};
    var mine = function (p) { return !!p && (kind === 'character' ? p.character_id === id : kind === 'corporation' ? p.corporation_id === id : p.alliance_id === id); };
    kms = (Array.isArray(kms) ? kms : []).filter(function (k) { return k && k.victim && k.killmail_time && !(k.zkb && k.zkb.npc) && !(k.gear && !(k.attackers || []).some(mine)); });
    var groupKey = function (p) { return p.alliance_id ? 'a' + p.alliance_id : p.corporation_id ? 'c' + p.corporation_id : ''; };
    var kills = [], losses = [];
    kms.forEach(function (k) { if (mine(k.victim)) losses.push(k); else if ((k.attackers || []).some(mine)) kills.push(k); });
    var F = fightsOf(kms, function (k) { return mine(k.victim) ? -1 : (k.attackers || []).some(mine) ? 1 : 0; }), KF = F.filter(function (f) { return f.kills.length; });
    // own hulls by fight size: a pilot picks their own ship for a small fight, while a big fleet often hands one out
    // (a doctrine hull flown with F1 for a fleet's kills), so the two are counted apart
    var own = {}, flown = {}, fleetFlown = {}, roles = {}, lost = {}, withC = {}, withG = {}, cN = {}, gN = {}, withM = {}, cls = {}, types = {}, sizes = [], sys = {}, flag = 0, big = 0, tag = 0;
    var group = function (ty) { return (ships && ships.group(ty)) || 0; }, noShip = { 29: 1, 31: 1 };   // pods and shuttles
    KF.forEach(function (f) {
      var small = {}, seenC = {}, seenG = {}, dead = {}, mix = {}, mixN = 0, pilotsN = 0, w = 0;
      f.kills.forEach(function (k) {
        dead[groupKey(k.victim)] = 1;
        var pilots = (k.attackers || []).filter(function (a) { return a.character_id; }), n = pilots.length, sw = sizeW(n);
        pilotsN = Math.max(pilotsN, pilots.length); w = Math.max(w, sw);
        pilots.forEach(function (a) {
          var ty = a.ship_type_id;
          if (ty && !noShip[group(ty)]) { add(mix, ty); mixN++; }
          if (mine(a)) { own[groupKey(a)] = 1; if (ty) small[ty] = small[ty] || n <= SMALL_FIGHT; if (kind !== 'character') seenC[a.character_id] = Math.max(seenC[a.character_id] || 0, sw); }
          else { if (kind === 'character') seenC[a.character_id] = Math.max(seenC[a.character_id] || 0, sw); var g = groupKey(a); if (g) seenG[g] = Math.max(seenG[g] || 0, sw); }
        });
      });
      var fresh = Math.exp(-Math.max(0, now - f.start) / (45 * DAY));   // small and recent fights say most about who flies with whom
      Object.keys(small).forEach(function (ty) { var g = group(+ty); add(small[ty] ? flown : fleetFlown, ty); add(roles, byHull(+ty) || ROLE[g] || 'dps', w); if (g === FLAG_CRUISER) flag++; });
      Object.keys(seenC).forEach(function (id2) { add(withC, id2, seenC[id2] * fresh); add(cN, id2); });
      // several sides shoot the same ships in a big brawl: a group that lost ships to the pilot's side in this fight was
      // no friend in it (research analysis/blob/friends-rule.js: enemies among the groups named 45% -> 35% for big-fleet pilots)
      Object.keys(seenG).forEach(function (g) { var foe = dead[g] && !own[g]; add(withG, g, (foe ? -1 : 1) * seenG[g] * fresh); if (!foe) add(gN, g); });
      Object.keys(mix).forEach(function (ty) { add(types, ty, mix[ty] / mixN); add(cls, group(+ty), mix[ty] / mixN); });
      sizes.push(pilotsN);
    });
    // the multibox step reads the pages of the companions ranked by contribution (app/opcombat.js), as it was tuned
    var CB = root.WCCombat, wOf = function (k, a) { return CB ? CB.weightOf(k, a) : 1; };
    kills.forEach(function (k) {
      var pilots = (k.attackers || []).filter(function (a) { return a.character_id; }), me = kind === 'character' ? pilots.filter(mine)[0] : null, tot = 0;
      if (me) {
        pilots.forEach(function (a) { if (!mine(a)) add(withM, a.character_id, wOf(k, me) * wOf(k, a)); });
        if (pilots.length >= BIG_FIGHT) {
          big++;
          k.attackers.forEach(function (a) { tot += a.damage_done || 0; });
          if (!me.final_blow && (me.damage_done || 0) / (tot || 1) < TAG) tag++;
        }
      }
    });
    losses.forEach(function (k) { if (!noShip[group(k.victim.ship_type_id)]) add(lost, k.victim.ship_type_id); });
    F.forEach(function (f) { add(sys, f.sys); });
    var times = kms.map(function (k) { return Date.parse(k.killmail_time); }).filter(function (v) { return !isNaN(v); });
    var newest = kms.slice().sort(function (p, q) { return Date.parse(q.killmail_time) - Date.parse(p.killmail_time); });
    // what the report counts by: the fights read, or zKillboard's all-time killmails when too few were read
    var ps = asStats(F, mine, group), cs = KF.length >= MIN_FIGHTS ? ps : st, hs = F.length >= MIN_HOURS ? ps : st;
    // a large group's newest page is a few hours, so its clock is zKillboard's own count of late, when that has enough
    if (kind !== 'character' && acts(st) >= GROUP_HOURS) hs = st;
    var mil = militia(newest, mine), sty = styles(cs), fw = sty.filter(function (x) { return x[0] === 'fw'; })[0];
    if (mil && fw) fw[1] = Math.max(fw[1], mil[3] / mil[2]); else if (mil && mil[3] / mil[2] >= 0.2) sty.push(['fw', mil[3] / mil[2]]);
    var share = function (x) { return [+x[0], Math.round(x[1] / (KF.length || 1) * 1000) / 1000]; };
    var info = st.info || {};
    var labs = function (from, list, f) { return list.map(function (k) { return lab(from, k, f); }); };
    var tzD = labs(hs, TZS.map(function (x) { return x[0]; }), 'shipsDestroyed'), tzL = labs(hs, TZS.map(function (x) { return x[0]; }), 'shipsLost');
    var spD = labs(cs, SPACE.map(function (s) { return 'loc:' + s; }), 'shipsDestroyed');
    var allGang = gangOf(st, 'shipsDestroyed');
    var months = Object.keys(st.months || {}).sort().slice(-6).map(function (k) { var m = st.months[k]; return [k, +m.shipsDestroyed || 0, +m.shipsLost || 0]; });
    var allTime = (((st.topAllTime || []).filter(function (x) { return x.type === 'ship'; })[0] || {}).data || [])
      .slice(0, 6).map(function (v) { return [v.shipTypeID, v.kills]; });
    // zKillboard's count for the last 7 days is kills and losses together; told apart when the killmails read add up to it
    var ap = st.activepvp || {}, week = [kills, losses].map(function (l) { return l.filter(function (k) { return Date.parse(k.killmail_time) >= now - 7 * 864e5; }).length; });
    if (week[0] + week[1] !== ((ap.kills && ap.kills.count) || 0)) week = null;
    var rolesTop = top(roles, ROLES.length), mineN = sum(rolesTop.map(function (x) { return x[1]; }));
    var cmd = roles.command || 0;
    return {
      v: 1, kind: kind, id: id, at: now,
      name: info.name || '', ticker: info.ticker || '', corp: info.corporationID || 0, ally: info.allianceID || 0,
      sec: info.secStatus, born: kind === 'character' ? info.birthday || '' : info.date_founded || '',
      members: info.memberCount || 0, corps: info.corpCount || 0,
      n: kms.length, kills: kills.length, losses: losses.length,
      from: times.length ? Math.min.apply(null, times) : 0, to: times.length ? Math.max.apply(null, times) : 0,
      lastSys: newest.length ? newest[0].solar_system_id : 0,
      totals: { kd: +st.shipsDestroyed || 0, kl: +st.shipsLost || 0, iskD: +st.iskDestroyed || 0, iskL: +st.iskLost || 0 },
      // fights: read, with a kill, with the pilot's kills in big battles and those that were only a tag; all: the same
      // share over zKillboard's all-time kills
      fights: { n: F.length, kf: KF.length, by: cs === ps, hours: hs === ps, big: big, tag: tag, all: sum(allGang) ? (allGang[5] + allGang[6]) / sum(allGang) : 0 },
      skill: skill(st, kind, now), hours: hours(hs.activity), styles: sty, mil: mil, gk: ganks(st, kills),
      tz: TZS.map(function (x, i) { return [x[1], tzD[i] + tzL[i]]; }), gang: gangOf(cs, 'shipsDestroyed'),
      space: SPACE.map(function (s, i) { return [s, spD[i]]; }),
      roles: rolesTop, fc: kind === 'character' && KF.length >= 5 && (cmd / mineN >= 0.25 || flag >= 3),
      flown: top(flown, 8).map(function (x) { return [+x[0], x[1]]; }), fleetFlown: top(fleetFlown, 6).map(function (x) { return [+x[0], x[1]]; }), allTime: allTime,
      lost: top(lost, 5).map(function (x) { return [+x[0], x[1]]; }),
      // companions and groups: [id, fights together], in the order of the weight above; withM: [id, contribution]
      withC: top(withC, 8).map(function (x) { return [+x[0], cN[x[0]]]; }), withG: top(withG, 12).filter(function (x) { return x[1] > 0 && gN[x[0]] >= (KF.length >= MIN_FIGHTS ? 2 : 1); })   // one shared fight in many is chance
       .map(function (x) { return [x[0], gN[x[0]]]; }),
      withM: top(withM, 8).map(function (x) { return [+x[0], Math.round(x[1] * 10) / 10]; }),
      // hull mix: the average fight's shares, so one battle of 200 weighs as much as any other fight
      fleet: { med: median(sizes), max: sizes.length ? Math.max.apply(null, sizes) : 0, cls: top(cls, 8).map(share), types: top(types, 8).map(share) },
      months: months, lately: lately(st, now), systems: top(sys, 5).map(function (x) { return [+x[0], x[1]]; }),
      // the latest fights, each by one killmail: the ship lost in it (not a pod if a ship died too), else the dearest kill
      events: F.slice().sort(function (p, q) { return q.end - p.end; }).slice(0, 8).map(function (f) {
        var val = function (k) { return (k.zkb && +k.zkb.totalValue) || 0; }, best = function (l) { return l.slice().sort(function (p, q) { return val(q) - val(p); })[0]; };
        var ship = f.losses.filter(function (k) { return !noShip[group(k.victim.ship_type_id)]; }), k = best(ship) || best(f.kills) || best(f.losses);
        var loss = mine(k.victim), me = loss ? k.victim : (k.attackers || []).filter(mine)[0] || {};
        return { km: k.killmail_id, t: Date.parse(k.killmail_time), loss: loss, ship: me.ship_type_id || 0, vs: loss ? 0 : k.victim.ship_type_id || 0,
          sys: k.solar_system_id, isk: val(k), n: headcount(k), k: f.kills.length, l: f.losses.length };
      }),
      week: { kills: (ap.kills && ap.kills.count) || 0, split: week, ships: (ap.ships && ap.ships.count) || 0, systems: (ap.systems && ap.systems.count) || 0 },
      names: {}
    };
  }
  // ids the report shows by name: companions, groups, the pilot's corporation and alliance, ships not in data/ships.js
  // ids to name through ESI: pilots, groups, item types missing from the ship table, and systems the map does not
  // know (wormhole space), so a J-space system reads as its J-code, not as a number
  function wanted(r, isShip, onMap) {
    var ids = {}, sys = function (id) { if (id && !(onMap && onMap(id))) ids[id] = 1; };
    r.withC.forEach(function (x) { ids[x[0]] = 1; });
    if (r.grp && root.WCGroup) {
      root.WCGroup.ids(r.grp).forEach(function (id) { ids[id] = 1; });
      r.grp.docs.forEach(function (d) { d.sys.forEach(function (x) { sys(x[0]); }); d.hulls.forEach(function (x) { if (!isShip(x[0])) ids[x[0]] = 1; }); });
    }
    r.withG.forEach(function (x) { ids[+x[0].slice(1)] = 1; });
    if (r.corp) ids[r.corp] = 1;
    if (r.ally) ids[r.ally] = 1;
    if (r.kind !== 'character' && r.id) ids[r.id] = 1;
    [].concat(r.flown, r.fleetFlown || [], r.allTime, r.lost, r.fleet.types).forEach(function (x) { if (x[0] && !isShip(x[0])) ids[x[0]] = 1; });
    r.events.forEach(function (e) { [e.ship, e.vs].forEach(function (ty) { if (ty && !isShip(ty)) ids[ty] = 1; }); sys(e.sys); });
    sys(r.lastSys);
    (r.systems || []).forEach(function (x) { sys(x[0]); });
    return Object.keys(ids).map(Number).filter(Boolean).slice(0, 1000);
  }

  // ---------- the tiers ----------
  // Named like jewellery, not numbered (owner, 2026-12-23: "3단계로 나눠서 하나는 진짜 최상위 유저들을 위한 모델", "기본등급은 실버
  // 중간등급은 루비 최상위는 흑요석"). Silver: what the website of 5.1.0 showed, for everybody, and two doctrines of a corporation
  // or alliance. Ruby: four doctrines and the likely FCs (app/opgroup.js). Obsidian: six, their fits and the regulars.
  // Ruby and Obsidian go by WCSSO.member(). A pilot's report: everything it had is for all, Ruby and Obsidian add to it
  // (deeper()). Drawn and checked in the browser, from public files: it keeps the tiers apart, it does not keep a secret
  // WORTH: what the table says of the three, the numbers of WCGroup.TEST and DOCS and of PERKS in
  // app/intel-alerts.js (a test compares them)
  var TIERS = ['Silver', 'Ruby', 'Obsidian'], WORTH = { groups: 126, fleets: 5433, named: [0.22, 0.33, 0.39], other: [0.02, 0.04, 0.07], docs: [2, 4, 6], mates: [0, 3, 8], near: [3, 10, 20], track: [50, 100, 200] }, LOCAL = 3;
  // VIP: whom the owner puts on the list by hand, without ISK: everything Obsidian has, in gold (owner, 2026-12-23: "VIP는
  // 옵시디언/루비 모든 기능을 다 해제해야지"). A mark (r.vip), not a tier of the table
  function vip(m) { return !!m && m.tier === 'VIP'; }
  function tierOf(m) { return !m ? 0 : vip(m) || m.tier === 'Obsidian' ? 2 : 1; }
  // ---------- the stone of each tier (owner, 2026-12-23: "좀더.. 진짜 보석처럼"): Silver a brilliant, Ruby an emerald cut,
  // Obsidian a pointed oval of dark glass, VIP a golden hexagon. Pictures worked out by tools/gems/make.py, which writes them here
  // (WebP, 72 px); inside the page's own code, so they also stand in a saved picture or web page ----------
  var gem = (function () {
    var PIC = {
      Silver: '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',
      Ruby: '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',
      Obsidian: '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',
      VIP: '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'
    };
    return function (tier, size) {
      return !PIC[tier] ? '' : '<svg class="gem gem-' + tier.toLowerCase() + '" viewBox="0 0 64 64" width="' + size + '" height="' + size + '" role="img" aria-label="' + tier + '"><image width="64" height="64" href="data:image/webp;base64,' + PIC[tier] + '"/></svg>';
    };
  })();
  var GEM = 16;   // pixels beside a result, here and in app/oplocal.js
  // the reader's tier when the analysis was run. What a report contains is r.model
  function readerTier(r) { return r.vip || (!S.share && S.c && vip(gate(S.c, Date.now()).free)) ? 'VIP' : r.tier || (r.kind === 'character' && S.c ? TIERS[tierOf(gate(S.c, Date.now()).free)] : r.model); }
  // owner, 2026-12-23: "영어로 이름을 적지는 말고 그냥 저 보석만 아주 작게"; the name is there for a pointer and a screen reader
  function gemHtml(r) { var x = readerTier(r); return x ? '<span class="gem-mark" title="' + x + '">' + gem(x, GEM) + '</span>' : ''; }
  var DISCORD = 'https://discord.gg/vTZBW32BdU';   // the official server, as on the tool pages
  var PREVIEW = 'https://github.com/CatsEye-EVE/CatsEye/releases/tag/catseye-preview';   // as docPage in app/map.js
  function modelName(v) { return ("Cat's Eye " + (v || '')).trim(); }

  // ---------- who may run it: a logged-in pilot, LIMIT targets between two downtimes ----------
  // One count for the device, whoever is logged in (owner, 2026-12-23, with thirty characters: "툰 마다 1회면 사실 무제한이야").
  // Another browser, a private window or cleared site data starts anew: nothing short of a server can see that
  // Pilots and groups are counted apart (owner, 2026-12-23: three pilots, one corporation or alliance)
  // opiUsed: {character id: {d: day, l: [target key]}}; up to 5.0.2 a bare day, which counts as one pilot
  var LIMIT = { pilot: 3, group: 1 }, HELD = 6, spent = {};   // HELD: reports of today kept on the device for one login; spent: the count in memory, where the browser keeps nothing
  function targetKey(x) { return x.kind + x.id; }
  function usedBy(c, now) {
    var d = day(now), out = [];
    [c.load('opiUsed', {}), spent].forEach(function (s) {
      Object.keys(s || {}).forEach(function (id) { var u = s[id]; (u === d ? ['?'] : u && u.d === d && Array.isArray(u.l) ? u.l : []).forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); }); });
    });
    return out;
  }
  function pool(k) { return /^(corporation|alliance)/.test(k) ? 'group' : 'pilot'; }
  function leftOf(l, p) { return Math.max(0, LIMIT[p] - l.filter(function (k) { return pool(k) === p; }).length); }
  // k: the target's key, once it is known; without it, whether anything is left at all. again: already counted today
  function gate(c, now, k) {
    var who = c.sso && c.sso.current && c.sso.current();
    if (!who) return { ok: false, why: 'login' };
    var m = c.sso.member && c.sso.member();
    if (m) return { ok: true, who: who, pilot: LIMIT.pilot, group: LIMIT.group, free: m };
    var l = usedBy(c, now), o = { ok: true, who: who, pilot: leftOf(l, 'pilot'), group: leftOf(l, 'group'), again: !!k && l.indexOf(k) >= 0 };
    if (!o.again && !(k ? o[pool(k)] : o.pilot || o.group)) { o.ok = false; o.why = 'used'; }
    return o;
  }
  // false: another tab took the last one while this one was reading
  function spend(c, who, now, k) {
    var l = usedBy(c, now), all = c.load('opiUsed', {}) || {}, d = day(now);
    if (l.indexOf(k) >= 0) return true;
    if (!leftOf(l, pool(k))) return false;
    Object.keys(all).forEach(function (id) { if (all[id] !== d && !(all[id] && all[id].d === d)) delete all[id]; });
    all[who.id] = spent[who.id] = { d: d, l: l.concat([k]) };
    c.save('opiUsed', all);
    return true;
  }
  // today's reports of this pilot, oldest first; up to 5.0.2 one report, not a list
  function savedAll(c) { return [].concat(c.load('opiLast', []) || []).filter(function (x) { return x && x.r && x.r.v === 1; }); }
  function saved(c, who, now) { return who ? savedAll(c).filter(function (x) { return x.who === who.id && x.day === day(now); }) : []; }
  function untilReset(now) { var d = new Date(now - DT); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) + DT - now; }

  // ---------- names to search: exact names first (ESI), then zKillboard's search, which knows tickers ----------
  function clean(q) { return String(q || '').trim().replace(/^[<[]\s*|\s*[>\]]$/g, '').replace(/\s+/g, ' ').slice(0, 50); }
  function candidates(q, esi, auto) {
    var out = [], seen = {}, lq = q.toLowerCase();
    var put = function (kind, id, name) { if (id && !seen[kind + id]) { seen[kind + id] = 1; out.push({ kind: kind, id: +id, name: name }); } };
    ['characters', 'corporations', 'alliances'].forEach(function (k) { ((esi && esi[k]) || []).forEach(function (x) { put(k.slice(0, -1), x.id, x.name); }); });
    var list = (Array.isArray(auto) ? auto : []).filter(function (x) { return x && KINDS[x.type]; });
    var tick = list.filter(function (x) { var m = /[<[]([^>\]]+)[>\]]\s*$/.exec(x.name); return m && m[1].toLowerCase() === lq; });
    var exact = list.filter(function (x) { return x.name.replace(/\s*\([^)]*\)\s*$/, '').replace(/\s*[<[][^>\]]+[>\]]\s*$/, '').toLowerCase() === lq; });
    (out.length || tick.length ? tick : exact.length ? exact : list.slice(0, 6)).forEach(function (x) { put(x.type, x.id, x.name); });
    // typed in capitals, a short word is most likely a ticker: corporations and alliances first
    if (q.length <= 5 && q === q.toUpperCase() && /[A-Z]/.test(q)) {
      out = out.filter(function (x) { return x.kind !== 'character'; }).concat(out.filter(function (x) { return x.kind === 'character'; }));
    }
    return out;
  }
  function resolve(c, q) {
    q = clean(q);
    if (q.length < 2) return Promise.resolve([]);
    var esi = c.esiPost('/universe/ids', [q]).catch(function () { return {}; });
    return esi.then(function (e) {
      var hits = candidates(q, e, []);
      // a short word may be a ticker even when it is also a name
      if (hits.length && (q.length > 5 || /\s/.test(q))) return hits;
      return c.zk(ZK + '/autocomplete/' + encodeURIComponent(q) + '/').catch(function () { return []; })
        .then(function (a) { return candidates(q, e, a); });
    });
  }

  // ---------- reading the records ----------
  function shipTable() {
    var D = root.WC_SHIPS, rows = {};
    if (D) D.t.forEach(function (r) { rows[r[0]] = r; });
    return {
      D: D, rows: rows,
      group: function (ty) { var r = rows[ty]; return r && D ? D.g[r[1]][0] : 0; },
      name: function (ty, l) { var r = rows[ty]; return r ? r[2 + (LI[l] || 0)] || r[3] : ''; },
      groupName: function (gid, l) { var g = D && D.g.filter(function (x) { return x[0] === gid; })[0]; return g ? g[1 + (LI[l] || 0)] || g[2] : ''; }
    };
  }
  // Mobile tractor units, depots, bubbles and the like carry their owner as the victim, and the owner need not be there:
  // 7% of all losses. Counted as ships they were "flown", and fights lost. Left out, the small fights that followed were
  // called better (research analysis/blob/risk-ships.js: log loss 0.499 -> 0.468 for the 9% of pilots who lose many).
  // The killmail stays in its page, so page lengths still tell whether there is more, but nobody is its victim.
  function fitted(it) { var f = it.flag; return (f >= 11 && f <= 34) || (f >= 92 && f <= 99) || (f >= 125 && f <= 132); }
  function disown(list, rows) {
    if (Array.isArray(list) && rows && Object.keys(rows).length) list.forEach(function (k) {
      var v = k && k.victim;
      if (!v || !v.character_id || !v.ship_type_id || rows[v.ship_type_id] || (v.items || []).some(fitted)) return;
      k.gear = v.character_id; v.character_id = v.corporation_id = v.alliance_id = 0;
    });
    return list;
  }
  // early(r): called with a copy as soon as the pilot's own page is read, some 3 seconds in; the rest takes 25 more
  // level: the tier the reader has (TIERS)
  function fetchReport(c0, target, early, level) {
    var base = KINDS[target.kind], c = Object.create(c0), rows = null, miss = 0;
    if (!base) return Promise.reject(new Error('kind'));
    // a page zKillboard did not hand over is left out of the estimates below, and the report says so (r.miss)
    c.zk = function (u) { return Promise.resolve(c0.zk(u)).then(function (l) { return disown(l, rows); }, function (e) { if (!e || e.stop !== false) miss++; throw e; }); };
    // security status from ESI: zKillboard reads a pilot's record once a day and showed -5.3 for a pilot at -9.0 (2027-01-02).
    // The first view does not wait for it, and without an answer zKillboard's value stays
    var sec = null, own = target.kind === 'character' && c.esiGet ? Promise.resolve(c.esiGet('/characters/' + target.id + '/', true)).then(function (x) {
      if (x && typeof x.security_status === 'number') sec = x.security_status;
    }, function () { /* zKillboard's, then */ }) : null;
    return Promise.all([
      c.zk(ZK + '/api/stats/' + base + '/' + target.id + '/kills/'),
      c.zk(ZK + '/api/' + base + '/' + target.id + '/'),
      c.loadShips ? Promise.resolve(c.loadShips()).catch(function () { return null; }) : null
    ]).then(function (got) {
      var st = got[0], ships = shipTable(), first;
      rows = ships.rows; first = disown(got[1], rows);
      if ((!st || !st.info) && !(Array.isArray(first) && first.length)) throw new Error(c.t('opi.noData'));
      return Promise.all([morePages(c, target, first), target.kind === 'character' ? null : groupPages(c, target, level === 2, first)]).then(function (g) {
        var kms = g[0], r = analyze(target.kind, target.id, st, kms, Date.now(), ships);
        return Promise.resolve(g[1] ? withFleets(c, r, st, kms, g[1], ships, level) : null).then(function () { return { kms: kms, r: r }; });
      }).then(function (g) {
        var kms = g.kms, r = g.r;
        r.model = TIERS[r.grp || target.kind === 'character' ? level || 0 : 0]; r.tier = TIERS[level || 0];
        if (!r.name) r.name = target.name || String(target.id);
        if (sec != null) r.sec = sec;
        if (target.kind === 'character' && root.WCInsight) r.ins = root.WCInsight.analyse(kms, target.id, ships.group, Date.now() / 1000, kms.length < PAGE);
        if (early && target.kind === 'character') {
          var p = Object.assign({}, r, { part: true, names: Object.assign({}, r.names) }), g = function (ty) { return ships.group(ty) || 0; };
          p.risk = risk(r.id, kms, [], st, { group: g });
          named(c, p, wanted(p, function (ty) { return !!ships.rows[ty]; }, function (id) { return !!(c.sysLink && c.sysLink(id)); })).then(function () { if (!r.done) early(p); }, function () { /* the whole report follows */ });
        }
        return deepen(c, r, kms, st, ships, first, level).then(function (x) { return Promise.resolve(own).then(function () { return x; }); }).then(function (x) { if (sec != null) x.sec = sec; r.done = 1; if (miss) r.miss = miss; return x; });
      });
    });
  }
  // a pilot's older pages, one after the other, while the killmails in hand are mostly big battles
  function morePages(c, target, first) {
    var kms = Array.isArray(first) ? first : [], small = function (l) { return l.filter(function (k) { return k && headcount(k) <= SMALL_FIGHT; }).length; };
    var step = function (n, last) {
      if (target.kind !== 'character' || n > PAGES || last < PAGE || small(kms) >= SMALL_WANT) return Promise.resolve(kms);
      return Promise.resolve(c.zk(ZK + '/api/' + KINDS[target.kind] + '/' + target.id + '/page/' + n + '/')).then(function (l) {
        if (!Array.isArray(l) || !l.length) return kms;
        var seen = {}; kms.forEach(function (k) { seen[k.killmail_id] = 1; });
        kms = kms.concat(l.filter(function (k) { return k && !seen[k.killmail_id]; }));
        return step(n + 1, l.length);
      }, function () { return kms; });   // the pages in hand are enough
    };
    return step(2, kms.length);
  }
  // after the pilot's own pages: companions' pages, risk, names, the same-owner signs and the multibox estimate
  // (also what the private research check runs, with its own zk, esiPost, esiGet and portrait)
  // first: the pilot's newest page alone, which the multibox and fight-role estimates were tuned on
  // A corporation or alliance needs far more than the newest 200 killmails, by its size (owner, 2026-12-23: "한 1천건씩은
  // 분석해야 제대로된 분석이 아닐까", "규모에 따라 재야"). With 1,000 and more in 90 days it has a file on the site with all of
  // them (tools/build_groups.js); any other one is read page by page, up to GROUP_PAGES or half a year back
  var GROUP_PAGES = 5, GROUP_DAYS = 180, GROUP_FEW = 60, FILE_OLD = 14, FILE_WAIT = 20000;
  function groupFile(c, target) {
    var k = target.kind === 'alliance' ? 'a' : 'c';
    return daily(c, function (x) { return (x[k] || []).indexOf(target.id) >= 0 ? k + target.id : ''; }).then(function (d) { return d && d.id === target.id && Array.isArray(d.f) && d.w ? d : null; });
  }
  // a file of the daily build (tools/build_groups.js); null when there is none, it is too old or it does not come in time
  function daily(c, name) {
    if (!c.site) return Promise.resolve(null);
    var got = Promise.resolve(c.site('grp/index.json')).then(function (x) {
      var f = x && x.v === 1 ? name(x) : ''; return f ? c.site('grp/' + f + '.json?v=' + (+x.to)) : null;
    }).then(function (d) { return d && d.v === 1 && Date.now() - d.to < FILE_OLD * DAY_MS ? d : null; }).catch(function () { return null; });
    return Promise.race([got, new Promise(function (ok) { setTimeout(function () { ok(null); }, c.fileWait || FILE_WAIT); })]);
  }
  function oldest(l) { return l.reduce(function (m, k) { return Math.min(m, Date.parse(k.killmail_time) || Infinity); }, Infinity); }
  // -> {file, pages: the older pages, more: the pages of WCGroup.paths}. The Monitor's page is read for every group: who
  // commands is seldom seen, and it reaches back further. The other paths are a choice of dear and big fights: for the fits
  // of the top tier, and for a group whose pages do not even reach back GROUP_FEW days. A page that does not come is left
  // out; without the module the report is as it was
  // deep: the older pages of those paths too, each only when the one before was full. With the
  // fleets in hand one page of each is enough, for the fits
  function groupPages(c, target, deep, first) {
    var base = KINDS[target.kind] + '/' + target.id + '/', out = { file: null, pages: [], more: [], region: c.sysRegion };
    var older = function (n, last) {
      if (n > GROUP_PAGES || last.length < PAGE || oldest(last) < Date.now() - GROUP_DAYS * DAY_MS) return Promise.resolve();
      return c.zk(ZK + '/api/' + base + 'page/' + n + '/').then(function (l) { l = Array.isArray(l) ? l : []; out.pages = out.pages.concat(l); return older(n + 1, l); }, function () { /* the pages in hand */ });
    };
    return Promise.all([Promise.resolve(root.WCGroup || (c.loadScript ? c.loadScript('app/opgroup.js') : null)), groupFile(c, target), loadCorp(c)]).then(function (g) {
      if (!root.WCGroup) return null;
      out.file = g[1];
      return out.file ? null : older(2, Array.isArray(first) ? first : []);
    }).then(function () {
      if (!root.WCGroup) return null;
      var own = (Array.isArray(first) ? first : []).concat(out.pages); out.few = !out.file && own.length >= PAGE * GROUP_PAGES && oldest(own) > Date.now() - GROUP_FEW * DAY_MS;
      return Promise.all(root.WCGroup.paths(base).map(function (p, i) {
        if (!deep && !out.few && i !== root.WCGroup.MONITOR) return [];
        var all = [], step = function (n) {
          return c.zk(ZK + '/api/' + p + (n > 1 ? 'page/' + n + '/' : '')).then(function (l) {
            all = all.concat(Array.isArray(l) ? l : []);
            return deep && (out.few || i === root.WCGroup.MONITOR) && n < root.WCGroup.DEEP[i] && Array.isArray(l) && l.length >= PAGE ? step(n + 1) : all;
          }, function () { return all; });
        };
        return step(1);
      })).then(function (l) { out.more = [].concat.apply([], l); return out; });
    }, function () { return null; });
  }
  // ---------- the members' cards of a group (app/opcorp.js): 30 days, the own corporation against it, the own corporation ----------
  function loadCorp(c) { return root.WCCorp || !c.loadScript ? Promise.resolve() : Promise.resolve(c.loadScript('app/opcorp.js')).catch(function () { /* the report without them */ }); }
  // the corporation and alliance of the pilot who is logged in; null for one of an NPC corporation
  function ownGroup(c) {
    var who = c.sso && c.sso.current && c.sso.current();
    return !who || !c.esiPost ? Promise.resolve(null) : Promise.resolve(c.esiPost('/characters/affiliation', [who.id])).then(function (l) {
      var x = Array.isArray(l) && l[0]; return x && x.corporation_id >= 98e6 ? { key: 'c' + x.corporation_id, ally: x.alliance_id ? 'a' + x.alliance_id : '' } : null;
    }, function () { return null; });
  }
  // Since when a group's pages are complete: a last page that is not full ends the record. A kill that comes in between two
  // pages stands on both, so a few may be missing from a full one
  function whole(l) { var x = l.length % PAGE; return l.length && (!x || x > PAGE - 5) ? oldest(l) : 0; }
  // the tickers of these groups ('a…', 'c…') that are not known yet
  function tickers(c, r, keys) {
    var tk = r.tk = r.tk || {};
    return !c.esiGet ? null : Promise.all(keys.filter(function (g) { return !tk[g]; }).slice(0, 8).map(function (g) {
      var id = g.slice(1);
      return Promise.resolve(c.esiGet(g[0] === 'a' ? '/alliances/' + id + '/' : '/corporations/' + id + '/')).then(function (o) { if (o && o.ticker) tk[g] = o.ticker; }, function () { /* tickers are optional */ });
    }));
  }
  // the own corporation's 90 days: its file, else its pages; read once a day and kept on this device
  function ownFacts(c, key) {
    var had = c.load('opiCorp', null), d = day(Date.now()), id = +key.slice(1), url = ZK + '/api/corporationID/' + id + '/';
    if (had && had.k === key && had.d === d && had.x) return Promise.resolve(had.x);
    return groupFile(c, { kind: 'corporation', id: id }).then(function (f) {
      if (f) return f.x || null;
      var all = [], step = function (n) {
        return Promise.resolve(c.zk(url + (n > 1 ? 'page/' + n + '/' : ''))).then(function (l) {
          l = Array.isArray(l) ? l : []; all = all.concat(l);
          return n < GROUP_PAGES && l.length >= PAGE && oldest(l) > Date.now() - root.WCCorp.SPAN ? step(n + 1) : null;
        });
      };
      return step(1).then(function () { return root.WCCorp.facts(all, function (p) { return !!p && p.corporation_id === id; }, Date.now(), c.sysRegion, whole(all)); });
    }).then(function (x) { if (x) c.save('opiCorp', { k: key, d: d, x: x }); return x; }, function () { return null; });
  }
  // r.more: what the reader's tier shows. r.cover: of the rest only how much there is
  function members(c, r, ships, level) {
    var K = root.WCCorp, t = r.grp && r.grp.turn, x = r.facts, C = {}, D = {};
    var pal = r.mates; delete r.facts; delete r.mates; if (r.grp) delete r.grp.turn;
    if (r.kind === 'character' || !r.grp || !K) return Promise.resolve(r);
    var chg = K.change(x, t), k = (r.kind === 'alliance' ? 'a' : 'c') + r.id;
    if (chg && level >= 1) D.chg = chg; else if (K.news(chg)) C.chg = { n: K.news(chg) };
    if (pal && level >= 1) D.pal = K.matesFor(pal, level); else if (pal && pal.l.length) C.pal = { n: pal.l.length };
    if (pal && pal.l.length && level < 2) C.palx = { n: pal.l.length };   // what each brings, and those after the third
    return ownGroup(c).then(function (own) {
      if (!own) return null;
      if (own.key === k || own.ally === k) { if (level >= 2) D.self = K.self(x, r.grp); else if (x) C.self = 1; return null; }
      if (own.ally && r.ally && own.ally === 'a' + r.ally) return null;   // a corporation of the same alliance
      var they = { key: k };
      if (level < 2) { var y = K.versus(own, null, x, they).rec; if (y) C.vs = { n: y.k + y.l }; return null; }
      return ownFacts(c, own.key).then(function (o) { D.vs = K.versus(own, o, x, they); if (!D.vs.rec && !D.vs.all && !D.vs.h) delete D.vs; });
    }).then(function () {
      r.more = D; r.cover = C;
      var l = K.ids(r), onMap = function (id) { return !!(c.sysLink && c.sysLink(id)); };
      return Promise.all([named(c, r, l.groups.map(function (g) { return +g.slice(1); }).concat(l.sys.filter(function (id) { return id && !onMap(id); }), l.hulls.filter(function (id) { return !ships.rows[id]; }))), tickers(c, r, l.groups)]);
    }).then(function () { return r; }, function () { return r; });
  }
  // doctrines, commanders and regulars from all of it; who they fly with, where and in what too, for every tier.
  // Silver names the first two doctrines and keeps only how many commanders and regulars it found; Ruby leaves the regulars out
  function withFleets(c, r, st, kms, got, ships, level) {
    var once = function (l) { var seen = {}; return l.filter(function (k) { return k && k.killmail_id && !seen[k.killmail_id] && (seen[k.killmail_id] = 1); }); };
    var read = once((Array.isArray(kms) ? kms : []).concat(got.pages, got.few ? got.more : [])), all = once(read.concat(got.more)), file = got.file;
    var side = r.kind === 'alliance' ? 'alliance_id' : 'corporation_id', w;
    var grp = root.WCGroup.read(read, function (p) { return !!p && p[side] === r.id; }, function (ty) { return ships.group(ty) || 0; }, r.at, { file: file, more: got.more, docs: root.WCGroup.DOCS[level || 0], pool: true });
    grp.src = file ? 'file' : got.few ? 'few' : 'pages';
    // what the lists below go by: the file's own, made by analyze() from all its killmails, or the pages just read
    w = file ? file.w : analyze(r.kind, r.id, st, read, r.at, ships);
    ['withC', 'withG', 'systems', 'space', 'roles', 'flown', 'fleetFlown', 'lost', 'fleet'].forEach(function (k) { if (w[k]) r[k] = w[k]; });
    // sizes and style: of zKillboard's labels the archive cannot give the ganks and the faction war, those stay the page's
    if (file ? file.kf >= MIN_FIGHTS : w.fights.by) {
      var liveOwn = file && !w.fits, tags = liveOwn ? w.styles.filter(function (x) { return x[0] !== 'awox'; }) : w.styles;
      var page = (r.styles || []).filter(function (x) { return file && (x[0] === 'gank' || x[0] === 'fw' || (liveOwn && x[0] === 'awox')) && !tags.some(function (y) { return y[0] === x[0]; }); });
      r.gang = w.gang; r.styles = tags.concat(page); r.fights.by = true;
    }
    // the clock is zKillboard's own count when that has enough (analyze)
    if (!file) { r.hours = w.hours; r.fights.hours = w.fights.hours; } else if (r.fights.hours && w.hours) r.hours = w.hours;
    r.fights.wide = file ? file.fights : w.fights.n; r.fights.wideK = file ? file.kf : w.fights.kf;
    r.wide = { n: grp.n, from: grp.from, to: Math.max(grp.to, r.to || 0) };
    if (root.WCCorp) r.facts = file ? file.x : root.WCCorp.facts(read, function (p) { return !!p && p[side] === r.id; }, r.at || Date.now(), got.region, whole(once((Array.isArray(kms) ? kms : []).concat(got.pages))));
    if (root.WCCorp) r.mates = file ? file.y : root.WCCorp.mates(once((Array.isArray(kms) ? kms : []).concat(got.pages)), function (p) { return !!p && p[side] === r.id; }, r.at || Date.now(), function (ty) { return ships.group(ty) || 0; });
    // Killmails give membership at the fight. The badge uses the corporation today.
    if (r.mates && r.kind === 'corporation') r.mates.l.forEach(function (x) { x[9] = r.ally && x[0] === 'a' + r.ally ? 1 : 0; });
    grp.lv = level || 0;
    return stayed(c, r, grp, side).then(function () {
      if (level !== 2) r.found = { docs: grp.named, fcs: grp.fcs.length, steady: grp.steady };
      if (!level) grp.fcs = [];
      if (level === 2) { grp.deep = 1; if (root.WCFit) grp.used = root.WCFit.seen(all, r.id, r.at / 1000, side); } else { grp.core = []; grp.roles = {}; }
      r.grp = grp;
    });
  }
  // Killmails keep the corporation of their day, and the Monitor's page reaches back years: whoever has left since is not
  // named. ESI's affiliation says where everybody is now. Without its word a likely FC is named only when the last fight
  // in the Monitor is under STAY old; the fleets are of the last 90 days, so the regulars stay
  var STAY = 30 * 864e5;
  function stayed(c, r, grp, side) {
    var l = root.WCGroup.ids(grp, true), now = {};
    return Promise.resolve(l.length && c.esiPost ? c.esiPost('/characters/affiliation', l.slice(0, 1000)) : []).catch(function () { return []; }).then(function (a) {
      (Array.isArray(a) ? a : []).forEach(function (x) { if (x && x.character_id && x.corporation_id) now[x.character_id] = x; });
      root.WCGroup.trim(grp, function (id, last) { return now[id] ? now[id][side] === r.id : !last || r.at - last < STAY; });
      grp.fcs.concat(grp.core).forEach(function (x) { if (now[x.id]) x.corp = now[x.id].corporation_id; });
    });
  }
  // A busy pilot's newest page is two weeks. The older pages read for the companions (history(), up to 600 killmails) go into
  // the lists as well. Checked on 520 pilots with 400 killmails and more in 76 days against the two weeks after them
  // (2026-12-23): of the companions named 66% came again with 200 killmails, 68.5% with 600 and 68% with 1,000; fights in
  // the active hours 41, 43 and 42%; whose 200 were under two weeks 77 to 80% and 40 to 44%. So 600 is where it stops.
  // The danger and the next ship go by the newest page, as they were tuned
  function widen(r, st, kms, mine, ships) {
    if (r.kind !== 'character' || !mine || mine.length <= kms.length) return;
    var w = analyze(r.kind, r.id, st, mine, r.at, ships);
    ['n', 'kills', 'losses', 'from', 'to', 'fights', 'hours', 'styles', 'tz', 'gang', 'space', 'roles', 'fc', 'flown', 'fleetFlown', 'lost', 'withC', 'withG', 'fleet', 'systems'].forEach(function (k) { r[k] = w[k]; });
    r.older = mine;
  }
  function deepen(c, r, kms, st, ships, first, level) {
    first = first || kms;
    var M = root.WCMbx, opts = { group: function (ty) { return (ships && ships.group(ty)) || 0; } };
    var log = monitorLog(c, r), near = r.kind === 'character' ? nearOf(c, r.id) : null;
    var names = r.kind === 'character' && M ? named(c, r, (r.withM || r.withC).slice(0, 8).map(function (x) { return x[0]; })) : Promise.resolve();
    return names.then(function () { return companions(c, r, first, kms, opts.group); }).then(function (got) {
      var all = got.all;
      widen(r, st, kms, got.mine, ships);
      if (got.full) opts.full = got.full;
      if (r.kind === 'character') r.risk = risk(r.id, kms, got.losses, st, opts);
      var ids = wanted(r, function (ty) { return !!ships.rows[ty]; }, function (id) { return !!(c.sysLink && c.sysLink(id)); });
      opts.analysis = {};   // keep the index only through estimate
      var pc = M ? M.pairChars(all, opts) : [], seen = {};
      ids = ids.concat(pc).filter(function (x) { return !seen[x] && (seen[x] = 1); }).slice(0, 1000);
      opts.names = r.names; opts.lossOnly = got.losses;
      var have = got.own || {};
      if (got.own) opts.owners = have;
      var own = r.kind === 'character' && M ? owners(c, ownerIds(M, all, opts, r.id).filter(function (x) { return !have[x]; })).then(function (o) {
        Object.keys(have).forEach(function (x) { o = o || {}; o[x] = have[x]; }); return o;
      }) : Promise.resolve(null);
      // who the pilot, or one of the companions, names as their own in the bio: those characters' facts and names too, and
      // whoever the pilot's bio links to, since that character's bio may name the pilot
      own = Promise.all([own, got.far]).then(function (g) {
        var o = g[0], far = g[1] || {};
        if (!o || !M) return o;
        var told = M.saidOf ? M.saidOf(r.id, [], o).ids : [], ours = [r.id].concat(told);
        var telling = Object.keys(far).map(Number).filter(function (x) { return far[x].some(function (y) { return ours.indexOf(y) >= 0; }); });
        var more = told.concat(telling, (o[r.id] || {}).links || []).filter(function (x, i, l) { return !o[x] && l.indexOf(x) === i; }).slice(0, SAID_MAX);
        return more.length ? Promise.all([owners(c, more), named(c, r, more)]).then(function (g) { Object.keys(g[0] || {}).forEach(function (x) { o[x] = g[0][x]; }); return o; }) : o;
      });
      return Promise.all([named(c, r, ids), own]).then(function (g) {
        if (M) { if (g[1]) { opts.owners = g[1]; r.mbxOwn = Object.keys(g[1]).length; } estimate(M, r, all, first, opts); delete opts.analysis; if (c.debug) c.debug(all, opts); }
        return neighbours(c, r, st, near, opts, all);
      }).then(function () {
        return Promise.all([altPages(c, r, all, opts.full || {}), mainFacts(c, r, opts.owners || {})]).then(function (y) { return y[0]; });
      }).then(function (x) {
        return Promise.all([log, foreignHulls(c, r, ships)]).then(function () { return duet(c, r, kms, got.losses, ships, { all: x.all, st: st, own: opts.owners || {}, full: x.full, fcLog: r.fcLog, older: r.older }); }).then(function () { return deeper(c, r, kms.concat(r.older || [], got.losses || []), x, ships, level || 0); });
      }).then(function () { delete r.older; return r; });
    });
  }
  // The chance that an alt comes along needs the alt's own page, and only MBX_PAGES companions were read to find the alts:
  // the likely alts still missing are read now, up to ALT_PAGES. Only for what they fly and when they come; the estimate
  // of who is an alt stays as it was tuned.
  function altPages(c, r, all, full) {
    var need = r.kind === 'character' && r.mbx && full[r.id] != null ? r.mbx.alts.filter(function (x) { return x.level === 'high' && full[x.id] == null; }).slice(0, ALT_PAGES) : [], out = { all: all, full: Object.assign({}, full) };
    return Promise.all(need.map(function (x) { return Promise.resolve(c.zk(ZK + '/api/characterID/' + x.id + '/')).catch(function () { return []; }); })).then(function (lists) {
      lists.forEach(function (l, i) { if (Array.isArray(l) && l.length) { out.full[need[i].id] = since(l); out.all = out.all.concat(l); } });
      return out;
    });
  }
  // Which of one player's characters is the main (owner, 2026-12-22: the pilot looked up was taken for the main and their
  // main for a tackle alt). The older character with clearly more kills in all; when the two disagree nobody is named, and
  // the page then speaks of characters of the same person, not of alts. A month is enough when the
  // kills are many times as many (a main of 3,000 kills stayed unnamed beside an alt made 83 days later). On 40
  // players whose public bio says which character is the main (2026-12-23, each player once) most kills alone,
  // whatever the age, were wrong three times instead of once.
  // A trained character can be bought (owner, 2026-12-26), and then the alt is the older one: so it was for 27 of 120 players
  // who say it themselves. So a younger one is the main too when it has `young` times the kills of every other, in all and in
  // the last `span` months (n), when the character was in its owner's hands. MAIN_TEST is of that day: two samples of 27 and
  // 32 such players (bios of 159,000 pilots, two characters with 30+ kills each, jokes not sorted out). Without the
  // younger ones 37 of the 59 were named and 31 of them right, now 48 and 39
  var MAIN = { days: 90, kills: 1.5, soon: 30, many: 5, read: 5, young: 2, span: 24, least: 20 }, MAIN_TEST = { n: 59, named: 48, right: 39 };
  function mainOf(list) {
    var top = list.slice().sort(function (a, b) { return b.k - a.k; })[0];
    var over = function (x, days, times) { return x.born - top.born >= days * 86400 && top.k >= times * Math.max(1, x.k); };
    if (!top) return 0;
    var others = list.filter(function (x) { return x !== top; });
    if (others.every(function (x) { return over(x, MAIN.days, MAIN.kills) || over(x, MAIN.soon, MAIN.many); })) return top.id;
    return top.k >= MAIN.least && top.n >= MAIN.least && others.every(function (x) { return top.k >= MAIN.young * x.k && top.n >= MAIN.young * x.n; }) ? top.id : 0;
  }
  // kills of the last MAIN.span months in zKillboard's totals
  function lately(st, now) {
    var d = new Date(now), at = d.getUTCFullYear() * 12 + d.getUTCMonth() + 1, m = (st && st.months) || {};
    return Object.keys(m).reduce(function (n, k) { return n + (at - (m[k].year * 12 + m[k].month) < MAIN.span ? +m[k].shipsDestroyed || 0 : 0); }, 0);
  }
  // the pilot's likely alts with their creation dates (read before) and all-time totals, one zKillboard request each
  function mainFacts(c, r, own) {
    var alts = r.kind === 'character' && r.mbx ? r.mbx.alts.filter(function (x) { return x.level === 'high'; }) : [];
    if (r.mbx && r.mbx.saidMain) r.mbx.main = r.mbx.saidMain;   // their own words before any estimate
    if (!alts.length || alts.length > MAIN.read) return Promise.resolve();
    return Promise.all(alts.map(function (x) { return Promise.resolve(c.zk(ZK + '/api/stats/characterID/' + x.id + '/kills/')).catch(function () { return null; }); })).then(function (l) {
      var now = r.at || Date.now(), all = [{ id: r.id, born: (own[r.id] || {}).born || Date.parse(r.born) / 1000 || 0, k: r.totals.kd, n: r.lately }].concat(alts.map(function (x, i) {
        return { id: x.id, born: (own[x.id] || {}).born || 0, k: l[i] && l[i].info ? l[i].shipsDestroyed || 0 : null, n: lately(l[i], now) };
      }));
      if (!r.mbx.saidMain && all.every(function (x) { return x.born && x.k != null; })) r.mbx.main = mainOf(all);   // a refused request decides nothing
      r.mbx.facts = {}; all.forEach(function (x) { r.mbx.facts[x.id] = [x.born, x.k]; });
    });
  }
  // the main among the pilot and the likely alts: its id, 0 when it cannot be told. A report saved before 5.0.3 has only
  // the sign of who keeps to whose days
  function mainId(r) {
    var m = r.mbx || {}, up = (m.alts || []).filter(function (x) { return x.out && x.out.main; })[0];
    return m.main != null ? m.main : up ? up.id : 0;
  }
  var NAME_ASKS = 30;
  function named(c, r, ids) {
    // each id once: ESI turns a list with a repeated id down as a whole
    ids = ids.filter(function (x, i) { return x && !r.names[x] && ids.indexOf(x) === i; });
    // One request holds up to a thousand names, those of the alliance and of the possible alts among them, so a failure is
    // asked once more, but not when ESI asks for a pause. One id ESI does not know turns the whole list down as well (404):
    // halves until it is alone, within NAME_ASKS questions. That happens to characters that exist, for a while at a time (5
    // of 63 reports showed numbers after one, 2026-12-23), so such an id is looked up by itself
    var left = NAME_ASKS;
    var alone = function (id) {
      var kind = id >= 98e6 && id < 99e6 ? 'corporations' : id >= 99e6 && id < 1e8 ? 'alliances' : id >= 9e7 ? 'characters' : '';
      return kind && c.esiGet ? Promise.resolve(c.esiGet('/' + kind + '/' + id + '/')).then(function (x) { if (x && x.name) r.names[id] = x.name; }, function () { /* optional */ }) : null;
    };
    var ask = function (list, again) {
      if (!list.length || left-- <= 0) return Promise.resolve();
      return Promise.resolve(c.esiPost('/universe/names', list)).then(function (got) {
        (Array.isArray(got) ? got : []).forEach(function (x) { r.names[x.id] = x.name; });
      }, function (e) {
        var st = e && e.status;
        if (st !== 404) return again || st === 429 || st === 420 ? null : new Promise(function (ok) { setTimeout(ok, c.nameWait || 2500); }).then(function () { return ask(list, true); });
        if (list.length < 2) return alone(list[0]);
        var h = Math.ceil(list.length / 2);
        return ask(list.slice(0, h)).then(function () { return ask(list.slice(h)); });
      });
    };
    return c.esiPost ? ask(ids) : Promise.resolve();
  }
  // Same-owner signs from ESI and the portrait, for the characters the estimate is about: the pilot, their group so far
  // and their strongest pairs, up to MBX_OWN. Born minutes apart, joining a player corp in the same minutes and a
  // look-alike portrait were 51%, 69% and 69% of pairs inside the review sets and 0% of 705 pairs across them.
  var MBX_OWN = 24, MBX_NEAR = 16;
  function ownerIds(M, all, opts, id) {
    var rep = M.report(all, opts), out = [id], seen = {};
    seen[id] = 1;
    var push = function (x) { if (!seen[x] && out.length < MBX_OWN) { seen[x] = 1; out.push(x); } };
    var mine = M.playerOf(rep, id), core = mine ? mine.chars : [id], touch = {};
    var near = rep.pairs.filter(function (p) { return p.a === id || p.b === id; }).slice(0, MBX_NEAR).map(function (p) { return p.a === id ? p.b : p.a; });
    core.forEach(push);
    // then other groups linked to the pilot's (the other half of a set split in two), then the pilot's next pairs
    rep.pairs.forEach(function (p) { var ia = core.indexOf(p.a) >= 0, ib = core.indexOf(p.b) >= 0; if (ia !== ib) { var x = ia ? p.b : p.a; touch[x] = (touch[x] || 0) + 1; } });
    var links = function (g) { return g.chars.reduce(function (n, x) { return n + (touch[x] || 0); }, 0) / g.chars.length; };
    rep.players.filter(function (g) { return g.confidence !== 'low' && links(g) > 0 && g.chars.indexOf(id) < 0; })
      .sort(function (x, y) { return links(y) - links(x); }).forEach(function (g) { g.chars.forEach(push); });
    near.forEach(push);
    return out;
  }
  // a Twitch or YouTube channel in the pilot's own bio: 52 of 151 known creators have one there, 5 of 1,894 other pilots
  var CHANNEL = /twitch\.tv\/(?!videos|directory|clip)\w{3,}|youtube\.com\/(?:@|c\/|channel\/|user\/)[\w%.-]+/i;
  /* the address of that channel, '' when it cannot be told for sure. Only the name is taken from the bio, never its link: it goes
     to Twitch or YouTube, whatever else the pilot wrote there. Not a clip, a page of Twitch itself or a name cut short */
  function channelOf(text) {
    var re = /([\w.-]*)(twitch\.tv|youtube\.com)\/((?:@|c\/|channel\/|user\/)?)([\w.-]+)/gi, m;
    while ((m = re.exec(String(text || '')))) {
      var tv = /^t/i.test(m[2]), name = m[4].replace(/\.+$/, '');
      if (!/^(?:www\.|m\.)?$/i.test(m[1]) || /^[^\s\u0000-\u007f]|^%/.test(String(text).slice(re.lastIndex, re.lastIndex + 1))) continue;
      if (tv ? !m[3] && /^\w{3,25}$/.test(name) && !/^(?:videos|directory|clips?|popout|team|settings|search|login|signup|downloads|jobs|store|moderator|subscriptions)$/i.test(name) : m[3] && name) return tv ? 'https://www.twitch.tv/' + name : 'https://www.youtube.com/' + m[3].toLowerCase() + name;
    }
    return '';
  }
  var SAID_MAX = 8;   // characters named in bios that are read as well
  // the characters named in the bios join the list: sure, also when no killmail has the two together (apart)
  function declared(M, r, own) {
    if (!M.saidOf) return;
    var m = r.mbx, high = function () { return m.alts.filter(function (x) { return x.level === 'high'; }).map(function (x) { return x.id; }); };
    var s = M.saidOf(r.id, high(), own);
    var all = high().concat(s.ids);
    all.forEach(function (id) {
      if (s.ids.indexOf(id) < 0 && !all.concat(r.id).some(function (y) { return M.said(own[id], y) || M.said(own[y], id); })) return;
      var x = m.alts.filter(function (a) { return a.id === id; })[0];
      if (!x) m.alts.push(x = { id: id, level: 'high', why: [], days: 0, shared: 0, out: null, apart: 1 });
      x.level = 'high'; x.why = ['said'].concat(x.why);
    });
    altOrder(m.alts);
    if (s.main) m.saidMain = s.main;
  }
  // Corporation mates made one after the other with the character (WCMbx.nearIds): [{id, sign}], the nearest first. One
  // request for the whole range and one for each mate's corporations
  var NEAR_READ = 40, NEAR_SEEDS = 4, NEAR_FACTS = 8;
  function joinsOf(list) { return (Array.isArray(list) ? list : []).map(function (h) { return [h.corporation_id, Date.parse(h.start_date) / 1000]; }).filter(function (x) { return x[0] && x[1]; }); }
  function nearOf(c, id) {
    var M = root.WCMbx, ids = M && M.nearIds && c.esiPost && c.esiGet ? M.nearIds(id) : [];
    if (!ids.length) return Promise.resolve([]);
    // a number nobody has turns the whole list down (the end of a range): then the side below and the side above apart
    var ask = function (l, again) {
      return Promise.resolve(c.esiPost('/characters/affiliation', l)).catch(function (e) {
        if (again || !e || (e.status !== 400 && e.status !== 404)) return [];
        return Promise.all([ask(l.filter(function (x) { return x <= id; }), true), ask(l.filter(function (x) { return x >= id; }), true)]).then(function (g) { return g[0].concat(g[1]); });
      }).then(function (l) { return Array.isArray(l) ? l : []; });
    };
    var joins = function (x) { return Promise.resolve(c.esiGet('/characters/' + x + '/corporationhistory/')).then(joinsOf, function () { return []; }); };
    return ask(ids).then(function (l) {
      var me = l.filter(function (x) { return x.character_id === id; })[0], corp = me && me.corporation_id;
      if (!(corp >= 98e6)) return [];
      var mates = l.filter(function (x) { return x.corporation_id === corp && x.character_id !== id; }).map(function (x) { return x.character_id; })
        .sort(function (a, b) { return Math.abs(a - id) - Math.abs(b - id); }).slice(0, NEAR_READ);
      return !mates.length ? [] : Promise.all([id].concat(mates).map(joins)).then(function (h) {
        return mates.map(function (x, i) { return { id: x, sign: M.nearSign(h[0], h[i + 1]) }; }).filter(function (x) { return x.sign; });
      });
    }).catch(function () { return []; });
  }
  function altOrder(l) { return l.sort(function (a, b) { return (a.level === 'high' ? 0 : 1) - (b.level === 'high' ? 0 : 1) || (a.apart || 0) - (b.apart || 0); }); }
  // Those mates join the pilot's alts, also when no killmail has the two together (apart); then the mates of the likely alts
  // whose ids lie elsewhere, since an alt's alt is the pilot's; of a possible alt's only those who fight beside the pilot too,
  // and as possible as that one. near: nearOf() of the pilot, asked for at the start
  function neighbours(c, r, st, near, opts, all) {
    var m = r.mbx, M = root.WCMbx;
    if (!m || !M || !M.nearIds) return Promise.resolve();
    if (r.kind !== 'character') return r.kind === 'corporation' ? onePlayer(c, r, st) : Promise.resolve();
    var by = {}, added = [], asked = [r.id];
    m.alts.forEach(function (x) { by[x.id] = x; });
    // on the pilot's killmails: how many, and on how many days
    var beside = function (y) {
      var days = {}, seen = {}, n = 0;
      (all || []).forEach(function (k) {
        var a = (k && k.attackers) || [], has = function (z) { return a.some(function (x) { return x.character_id === z; }); };
        if (!k || seen[k.killmail_id] || !has(y) || !has(r.id)) return;
        seen[k.killmail_id] = 1; n++; days[String(k.killmail_time).slice(0, 10)] = 1;
      });
      return { n: n, days: Object.keys(days).length };
    };
    var put = function (seed, list, only) {
      list.forEach(function (n) {
        var x = by[n.id], sure = n.sign !== 'day', own = seed === r.id, why = !own ? ['via'] : sure ? ['made', n.sign] : ['made'];
        if (n.id === r.id || (!sure && (!own || x)) || (only && x)) return;
        if (!x) {
          var b = beside(n.id);
          if (only && b.days < 3) return;
          m.alts.push(x = by[n.id] = { id: n.id, level: sure && !only ? 'high' : 'maybe', why: why, days: b.days, shared: b.n, out: null, one: 1, near: 1 });
          if (!b.n) x.apart = 1;
          if (!own) x.via = seed;
          added.push(n.id);
          return;
        }
        why.forEach(function (w) { if (x.why.indexOf(w) < 0 && !(w === 'join' && x.why.indexOf('joins') >= 0) && (own || x.level !== 'high')) { x.why.push(w); if (w === 'via') x.via = seed; } });
        x.level = 'high'; x.one = 1;
      });
    };
    return Promise.resolve(near).then(function (l) {
      put(r.id, l || []);
      var seeds = [];
      m.alts.filter(function (x) { return x.level === 'high'; }).concat(m.alts.filter(function (x) { return x.level !== 'high'; })).forEach(function (x) {
        if (seeds.length >= NEAR_SEEDS || asked.some(function (y) { return Math.abs(y - x.id) <= M.NEAR.ids / 2; })) return;
        asked.push(x.id); seeds.push(x.id);
      });
      return Promise.all(seeds.map(function (x) { return nearOf(c, x); })).then(function (g) { g.forEach(function (l, i) { put(seeds[i], l, by[seeds[i]].level !== 'high'); }); });
    }).then(function () {
      if (!added.length) return;
      altOrder(m.alts);
      // their creation dates and portraits as of the others, for the question of the main; and the names
      return Promise.all([owners(c, added.slice(0, NEAR_FACTS)), named(c, r, added)]).then(function (g) {
        opts.owners = opts.owners || {};
        Object.keys(g[0] || {}).forEach(function (x) { opts.owners[x] = opts.owners[x] || g[0][x]; });
      });
    }).catch(function () { /* the alts found on the killmails stand */ });
  }
  // A corporation that is one player's: the biggest set of its multiboxers with their neighbours who are on no killmail,
  // and the CEO's neighbours, against the number of members
  function onePlayer(c, r, st) {
    var m = r.mbx, G = (m.groups || []).slice(0, 3), ceo = +((st && st.info) || {}).ceoID || 0, sets = G.map(function (g) { return { g: g, ids: g.chars.slice() }; });
    if (ceo && !G.some(function (g) { return g.chars.indexOf(ceo) >= 0; })) sets.push({ g: null, ids: [ceo] });
    return Promise.all(sets.map(function (s) { return nearOf(c, s.ids[0]); })).then(function (g) {
      sets.forEach(function (s, i) {
        var more = g[i].filter(function (x) { return x.sign !== 'day' && s.ids.indexOf(x.id) < 0; }).map(function (x) { return x.id; });
        s.ids = s.ids.concat(more);
        if (s.g && more.length) s.g.off = more.length;
      });
      // the CEO may be in one of the sets by now
      var all = sets.reduce(function (l, s) {
        var o = l.filter(function (q) { return q.some(function (x) { return s.ids.indexOf(x) >= 0; }); })[0];
        if (o) s.ids.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); else l.push(s.ids.slice());
        return l;
      }, []).sort(function (a, b) { return b.length - a.length; })[0] || [];
      if (all.length < 3 || r.members < 3 || all.length < r.members * ONE_SHARE) return;
      // the killmails go back months: who of them is still a member
      return Promise.resolve(c.esiPost('/characters/affiliation', all)).then(function (l) {
        var n = (Array.isArray(l) ? l : []).filter(function (x) { return x.corporation_id === r.id; }).length;
        if (n >= 3 && n >= r.members * ONE_SHARE) m.one = { n: Math.min(n, r.members), of: r.members };
      });
    }).catch(function () { /* optional */ });
  }
  var ONE_SHARE = 0.5;
  function owners(c, ids) {
    var out = {}, nil = function () { return null; };
    if (!c.esiGet || !ids.length) return Promise.resolve(null);
    return Promise.all(ids.map(function (id) {
      return Promise.all([
        Promise.resolve(c.esiGet('/characters/' + id + '/')).catch(nil),
        Promise.resolve(c.esiGet('/characters/' + id + '/corporationhistory/')).catch(nil),
        Promise.resolve((c.portrait || portrait)(id)).catch(nil)
      ]).then(function (g) {
        var o = {}, born = g[0] && Date.parse(g[0].birthday);
        if (born) o.born = born / 1000;
        if (Array.isArray(g[1])) o.joins = joinsOf(g[1]);
        if (g[2]) { o.ph = g[2].ph; o.bg = g[2].bg; }
        if (g[0] && root.WCMbx && root.WCMbx.bioKey) o.bio = root.WCMbx.bioKey(g[0].description);
        if (g[0] && CHANNEL.test(g[0].description || '')) { o.media = 1; var chan = channelOf(g[0].description); if (chan) o.chan = chan; }
        var said = g[0] && root.WCMbx && root.WCMbx.saidIn ? root.WCMbx.saidIn(g[0].description, id) : [];
        if (said.length) o.said = said;
        var links = g[0] && root.WCMbx && root.WCMbx.linkedIn ? root.WCMbx.linkedIn(g[0].description, id) : [];
        if (links.length) o.links = links;
        if (o.born || o.joins || o.ph) out[id] = o;
      });
    })).then(function () { return out; });
  }
  // Companions beyond the MBX_SEEN looked at in full: only what they write about themselves, one light request each.
  // -> {id: [characters named as their main or alt]}. An alt on place 40 by days together was found this way (2026-12-23)
  function farSaid(c, ids) {
    var M = root.WCMbx, out = {};
    if (!c.esiGet || !M || !M.saidIn) return Promise.resolve(out);
    return Promise.all(ids.map(function (id) {
      return Promise.resolve(c.esiGet('/characters/' + id + '/')).then(function (x) {
        var l = M.saidIn(x && x.description, id);
        if (l.length) out[id] = l.map(function (y) { return y.id; });
      }).catch(function () { /* optional */ });
    })).then(function () { return out; });
  }
  // the portrait drawn on a canvas (images.evetech.net allows it), reduced to what WCMbx.portraitSig keeps
  function portrait(id) {
    return new Promise(function (ok, no) {
      if (typeof Image === 'undefined' || typeof document === 'undefined' || !root.WCMbx) return no(new Error('no canvas'));
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var cv = document.createElement('canvas'); cv.width = cv.height = 128;
          var g = cv.getContext('2d'); g.drawImage(img, 0, 0, 128, 128);
          ok(root.WCMbx.portraitSig(g.getImageData(0, 0, 128, 128).data, 128, 128));
        } catch (e) { no(e); }
      };
      img.onerror = function () { no(new Error('portrait')); };
      img.src = 'https://images.evetech.net/characters/' + (+id) + '/portrait?size=128';
    });
  }
  // The multibox estimate needs each candidate's own killmails too (is the pilot on most of theirs, both ways; are they
  // ever out without the pilot), so a pilot's analysis reads, through the same zKillboard queue:
  // - the pilot's older pages, up to HIST_PAGES in all or HIST_DAYS days back: a busy pilot's newest page is a few weeks, too
  //   short to tell a companion who is only out with them (WCMbx.followOf) from one who happened to be;
  // - the owner signs (ESI birthday, corporation history, bio, portrait) of the MBX_SEEN companions first in onDays;
  // - the pages of up to MBX_PAGES of them: first those with an owner sign or a name like the pilot's, then by days, where
  //   a companion who only flies support or tackle hulls (the usual second client) counts double, and last those made
  //   with another companion;
  // - the loss pages of the pilot and of the first MBX_LOSS: two characters dying together on many days is the sign
  //   of one player that a page of mixed kills rarely shows. The pilot's losses also show more fitted cynos.
  // Why 12: with 7, one of 10 busy pilots (251 of 2,500) had a companion who is only out with them further down,
  // read only when an owner sign moved it up. Those at places 8 to 12 carry an owner sign as often as those above (65% and 63%), from 13 on only 40%
  var MBX_PAGES = 12, ALT_PAGES = 6, MBX_MIN = 3, MBX_LOSS = 2, MBX_SEEN = 32, MBX_SOON = 24, BIO_MORE = 28, KIN_NAMES = 600, KIN_MORE = 8, HIST_PAGES = 3, HIST_DAYS = 100, HOURS_MIN = 10, DAY_MS = 86400000, POD = 670;
  function history(c, id, kms) {
    var list = kms.slice(), seen = {};
    list.forEach(function (k) { seen[k.killmail_id] = 1; });
    var step = function (n, last) {
      if (n > HIST_PAGES || last < PAGE || (Date.now() / 1000 - since(list)) >= HIST_DAYS * 86400) return Promise.resolve(list);
      return Promise.resolve(c.zk(ZK + '/api/characterID/' + id + '/page/' + n + '/')).then(function (l) {
        if (!Array.isArray(l) || !l.length) return list;
        l.forEach(function (k) { if (k && !seen[k.killmail_id]) { seen[k.killmail_id] = 1; list.push(k); } });
        return step(n + 1, l.length);
      }, function () { return list; });
    };
    return list.length < PAGE ? Promise.resolve(list) : step(Math.ceil(list.length / PAGE) + 1, PAGE);
  }
  // since when a character's pages are complete (seconds): a short page is everything there is
  function since(l) { return l.length < PAGE ? 0 : l.reduce(function (t, k) { return Math.min(t, Date.parse(k.killmail_time) / 1000 || t); }, Infinity); }
  // who is with the pilot on 3+ killmails that are not big fleet fights, by the number of days; a day counts by its
  // smallest fight together (three on a kill say more than thirty). Of 139 known alts 128 are among the first 16 this
  // way, 124 by plain days; 136 and 137 among the first 24 and 32
  function onDays(kms, id, support) {
    var by = {};
    kms.forEach(function (k) {
      var att = (k.attackers || []).filter(function (a) { return a.character_id; });
      if (att.length > 60 || !att.some(function (a) { return a.character_id === id; })) return;
      var day = Math.floor((Date.parse(k.killmail_time) - DT) / DAY_MS);
      att.forEach(function (a) { if (a.character_id !== id) { var o = by[a.character_id] = by[a.character_id] || { id: a.character_id, n: 0, d: {}, h: 0, s: 0 }; o.n++; o.d[day] = Math.max(o.d[day] || 0, 1 / Math.log2(1 + att.length)); if (a.ship_type_id && a.ship_type_id !== POD) { o.h++; if (support && support(a.ship_type_id)) o.s++; } } });
    });
    return Object.keys(by).map(function (k) {
      var o = by[k], days = Object.keys(o.d).length;
      return { id: o.id, n: o.n, days: days, w: Object.keys(o.d).reduce(function (t, d) { return t + o.d[d]; }, 0) * (days >= 4 && o.h && o.s >= 0.8 * o.h ? 2 : 1) };
    }).filter(function (x) { return x.n >= MBX_MIN; }).sort(function (x, y) { return y.w - x.w || y.n - x.n; });
  }
  function companions(c, r, first, kms, group) {
    var newest = Array.isArray(first) ? first : [], M = root.WCMbx;
    if (r.kind !== 'character' || !M) return Promise.resolve({ all: newest, losses: [] });
    var got = {}, page = function (u) { return got[u] || (got[u] = Promise.resolve(c.zk(u)).then(function (list) { return Array.isArray(list) ? list : []; }, function () { return []; })); };
    var lossUrl = function (id) { return ZK + '/api/losses/characterID/' + id + '/'; }, pageUrl = function (id) { return ZK + '/api/characterID/' + id + '/'; };
    // Names, dates and portraits of the companions took 4 to 6 seconds in which zKillboard was asked nothing (2026-12-25, four
    // pilots: 38 seconds in all). A busy pilot's older pages take as long, and most companions are on the newest page already:
    // theirs are asked for beside those pages. facts(): each character once
    var known = {}, facts = function (ids) {
      var fresh = ids.filter(function (id, i) { return !known[id] && ids.indexOf(id) === i; }), p = fresh.length ? owners(c, fresh) : null;
      fresh.forEach(function (id) { known[id] = p.then(function (o) { return o && o[id]; }); });
      return Promise.all(ids.map(function (id) { return known[id]; })).then(function (l) { var o = {}; l.forEach(function (x, i) { if (x) o[ids[i]] = x; }); return o; });
    };
    var support = group && function (ty) { return M.supportHull(group(ty)); };
    if (newest.length >= PAGE) facts([r.id].concat(onDays(newest, r.id, support).slice(0, MBX_SOON).map(function (x) { return x.id; })));
    return history(c, r.id, Array.isArray(kms) && kms.length > newest.length ? kms : newest).then(function (mine) {
      var often = onDays(mine, r.id, support), look = often.slice(0, MBX_SEEN).map(function (x) { return x.id; }), far;
      page(lossUrl(r.id));   // read in any case, so it is asked for while ESI answers
      // A main who flies with hundreds has alts far down that list (place 40 and more, one of them on two days of the last
      // weeks): the names of up to KIN_NAMES companions come in one request, and those like the pilot's are looked at as well
      var more = often.slice(MBX_SEEN, KIN_NAMES).map(function (x) { return x.id; }), only = more.filter(function (id) { return !r.names[id]; });
      return Promise.all([named(c, r, look), named(c, r, more)]).then(function () {
        var kin = more.filter(function (id) { return r.names[id] && M.signsOf(null, null, r.name, r.names[id]); }).slice(0, KIN_MORE);
        look = look.concat(kin);
        far = farSaid(c, more.slice(0, BIO_MORE).filter(function (id) { return kin.indexOf(id) < 0; }));   // read while zKillboard is asked one by one
        only.forEach(function (id) { if (kin.indexOf(id) < 0) delete r.names[id]; });   // a report keeps only the names it shows
        return facts([r.id].concat(look)); }).then(function (own) {
        var sign = function (id) { return M.signsOf(own[r.id], own[id], r.name, r.names[id]) + (r.id > M.NEW_ID && Math.abs(id - r.id) <= 50 ? 2 : 0); };
        // No sign with the pilot but one with a companion: an alt of the pilot's alt goes right after those; of some other
        // player's set the closest member is read in turn (it may be the pilot's main) and the rest only when nobody is left
        var via = function (id, i) {
          var like = look.filter(function (y) { return y !== id && M.signsOf(own[id], own[y], r.names[id], r.names[y]) >= 2; });
          return like.some(sign) ? 0.5 : like.some(function (y) { return look.indexOf(y) < i; }) ? -1 : 0;
        };
        var ids = look.map(function (id, i) { var v = sign(id); return { id: id, s: v || via(id, i), i: i }; }).sort(function (x, y) { return y.s - x.s || x.i - y.i; }).slice(0, MBX_PAGES).map(function (x) { return x.id; });
        var lossOf = [r.id].concat(ids.slice(0, MBX_LOSS)), full = {};
        r.mbxPages = ids.length + lossOf.length;
        // asked in this order, for zKillboard may stop answering: dying together is the surest sign, so the closest
        // companions' losses come before the pages of the others (one refused loss page hid an alt of 84 days)
        var lost = lossOf.map(function (id) { return page(lossUrl(id)); });
        return Promise.all(ids.map(function (id) { return page(pageUrl(id)); }).concat(lost))
          .then(function (lists) {
            full[r.id] = since(mine);
            ids.forEach(function (id, i) { if (lists[i].length) full[id] = since(lists[i]); });
            // from an alt: its own page reaches months back and its main's a few weeks. The companion out on half or more
            // of the pilot's days gets the older pages the pilot did not need. And so does the one most often there without any sign
            // of one owner: four weeks do not tell a main from the organiser of a gang, whom everybody follows (WCMbx FOLLOW),
            // and two reports about one pair said different things (2026-12-26)
            var days = {}, back = [];
            mine.forEach(function (k) { days[Math.floor((Date.parse(k.killmail_time) - DT) / DAY_MS)] = 1; });
            var short = function (part) { return ids.filter(function (id) {
              var o = often.filter(function (x) { return x.id === id; })[0];
              return o && full[id] > full[r.id] + 14 * 86400 && o.days >= part * Object.keys(days).length;
            }); };
            if (mine.length <= PAGE) back = short(0.5).slice(0, 1);
            var together = function (id) { return often.filter(function (x) { return x.id === id; })[0].days; };
            var loose = short(0.4).filter(function (id) { return !sign(id); }).sort(function (x, y) { return together(y) - together(x); })[0];
            if (loose && back.indexOf(loose) < 0) back.push(loose);
            return Promise.all(back.map(function (id) { return history(c, id, lists[ids.indexOf(id)]); })).then(function (more) {
              more.forEach(function (l, i) { lists[ids.indexOf(back[i])] = l; full[back[i]] = since(l); });
              return { all: [].concat.apply(mine.slice(), lists.slice(0, ids.length)), losses: [].concat.apply([], lists.slice(ids.length)), own: own, full: full, far: far, mine: mine };
            });
          });
      });
    });
  }
  // small-fight risk (app/oprisk.js), from the pilot's page, their loss page and the stats already read; optional
  function risk(id, kms, losses, st, opts) {
    var R = root.WCRisk;
    if (!R) return null;
    try { return R.assess(id, kms, losses, st, Date.now(), opts); } catch (e) { return null; }
  }
  // ---------- combat context (research analysis/combat, app/opcombat.js and data/combat.js) ----------
  // Pilot level, from the killmails already read: capital use (which hull, how lately, in which holes) and the fits of
  // the pilot's own losses. Group level, from data/combat.js (group summaries only, no characters): the group's
  // capital and black ops drops and its doctrines; from the daily build, who lives in the wormholes the pilot shows up in.
  // Everything here is optional: without the module or the file the report is the same as before.
  var WH0 = 31000000, WH1 = 32000000, ONE_SYS = 0.7;
  // friend and enemy labels need this share of the evidence on one side (a shared kill 0.1, a battle side 3, a kill on
  // each other 1). REL_HOLD: how often such a label still held in the next two weeks (6 cut dates, June to December
  // 2026, research analysis/combat/tools/rel-test.js); labels under these shares held 54-87% of the time and are left out
  var WITH_G = 6;
  var REL_MIN = { f: 0.9, e: 0.75 }, REL_HOLD = { f: 0.942, e: 0.952 };
  // the next-sortie model's first pick is shown only when it is likely enough to mean something
  var NEXT_MIN = { hull: 0.15, region: 0.15, block: 0.2 };
  function isWh(s) { return s >= WH0 && s < WH1; }
  // Who lives in a wormhole (owner, 2026-12-23: "집주인이 누구라는건지 모르겠어"). The three groups seen most said little: the
  // first of them was there again in the next 30 days in 26% of the wormholes. Now one group is named or none. days, times,
  // quiet: the rule (tools/build_groups.js holesOf, where it stands in words); sure: with so many days, and no structure of its
  // own lost there, it is as good as certain. test: of the groups named sure, named with fewer days, and of those seen most
  // where nobody is named, how many were there again in the 30 days after the 90 that were read (n: of how many wormholes)
  var HOLD = { days: 5, times: 2, quiet: 30, sure: 15, test: [0.94, 0.65, 0.26], n: [169, 276, 1396] }, WH_OPEN = 6;
  function lordOf(h) { return !h || !h.l ? 0 : h.l[1] >= HOLD.sure && !(h.o && h.o[2] === 1 && h.o[0] === h.l[0]) ? 2 : 1; }
  function loadPack(c) {
    if (root.WC_COMBAT) return Promise.resolve(root.WC_COMBAT);
    if (!c.loadScript) return Promise.resolve(null);
    return Promise.resolve(c.loadScript('data/combat.js')).then(function () { return root.WC_COMBAT || null; }, function () { return null; });
  }
  // where the stargates are, for kills made at one
  function loadGates(c) { return root.WC_GATES || !c.loadScript ? Promise.resolve() : Promise.resolve(c.loadScript('data/gates.js')).catch(function () { /* that mark is left out */ }); }
  // module names: the app's item tables (data/items.js and the language file), loaded when a fit is shown
  function loadItems(c, lang) {
    if (!c.loadScript) return Promise.resolve();
    var N = root.WC_ITEMS_N || {};
    return Promise.resolve(root.WC_ITEMS ? null : c.loadScript('data/items.js')).then(function () {
      return lang && lang !== 'en' && !(root.WC_ITEMS_N || {})[lang] ? c.loadScript('data/items_' + lang + '.js') : null;
    }).catch(function () { /* names are optional */ });
  }
  // the client's own names of those modules in the page's language, one ESI call each; English is filled in after
  function moduleNames(c, r, ids, lang) {
    if (!c.typeName || !lang || lang === 'en') return Promise.resolve();
    return Promise.all(ids.map(function (id) {
      return Promise.resolve(c.typeName(id, lang)).then(function (n) { if (n) r.names[id] = n; }, function () { /* English is used */ });
    }));
  }
  // structures are flown too, but the ship table has none: their names in the reader's language, English until then
  function foreignHulls(c, r, ships) {
    var ids = [].concat(r.flown, r.fleetFlown || [], r.allTime, r.lost, r.fleet.types).map(function (x) { return x[0]; }).filter(function (ty, i, l) { return ty && !ships.rows[ty] && l.indexOf(ty) === i; }).slice(0, 8);
    return ids.length && c.typeName ? moduleNames(c, r, ids, c.nameLang ? c.nameLang() : c.lang()) : Promise.resolve();
  }
  function groupKey(r) { return r.kind === 'character' ? (r.ally ? 'a' + r.ally : r.corp ? 'c' + r.corp : '') : (r.kind === 'alliance' ? 'a' : 'c') + r.id; }
  // what an alt flies, from every page read: its ships by sorties, the main role, and capitals with the days the pilot
  // had one out as well (two capitals of one player). mine: the pilot's own killmails
  function altFlies(CB, P, id, all, losses, mine, pilot, types) {
    var recs = CB.records(all, id, types), S = CB.sorties(recs);
    if (!S.length) return null;
    var out = { n: S.length, hulls: CB.sortieHulls(S, Date.now() / 1000).slice().sort(function (x, y) { return y.sorties - x.sorties; }).slice(0, 3).map(function (h) { return [h.hull, h.sorties]; }) };
    var role = P && P.role && CB.pilotRoles(all.concat(losses), id, S, types, P.role), capDays = function (kms, who, hulls) {
      var d = {};
      kms.forEach(function (k) {
        [k.victim || {}].concat(k.attackers || []).forEach(function (a) {
          if (a.character_id !== who || !CB.isCapital(types.group(a.ship_type_id))) return;
          d[Math.floor((Date.parse(k.killmail_time) - DT) / DAY_MS)] = 1; if (hulls) hulls[a.ship_type_id] = Math.max(hulls[a.ship_type_id] || 0, Date.parse(k.killmail_time));
        });
      });
      return d;
    };
    out.roles = role;
    var used = {}, days = Object.keys(capDays(all.concat(losses), id, used)), own = capDays(mine, pilot);
    // compared only over the days the pilot's own pages reach
    var from = mine.reduce(function (t, k) { return Math.min(t, Date.parse(k.killmail_time) || t); }, Infinity), near = days.filter(function (d) { return +d >= Math.floor((from - DT) / DAY_MS); });
    if (days.length) out.cap = { hulls: Object.keys(used).map(Number).sort(function (x, y) { return used[y] - used[x]; }).slice(0, 3), days: near.length,
      both: near.filter(function (d) { return own[d]; }).length, last: Math.max.apply(null, Object.keys(used).map(function (t) { return used[t]; })) };
    return out;
  }
  /* Roles shown as neon marks, the surest first. fc: the Monitor, a hull only fleet commanders fly (all-time record of the
     pilot, the killmails read for an alt). media: a channel in their own bio. titan, super, lancer, capital (dreadnoughts and
     carriers), fax: used lately, each on its own (capitalProfile). cyno: fitted on 2+ losses and 30% of them, or on one when a third of the sorties look like it. dic, blops,
     jf, gank, smart: by the hull, the weapon or CONCORD on the killmails (ROLE_MIN). Then one role by lost fits and hulls when it is a
     third of the sorties, one word on the size of the fights (solo, skirm, fleet), camp when half of the kills outside wormholes are
     at stargates, ded, mis, aby, explo: 2+ ships lost in the last 120 days that show a deadspace complex, a mission, the Abyss or an
     analyzer fitted, and rat, mine: 3+ lost while ratting or mining (pve in app/opcombat.js).
     The shares were set on 75 days of public killmails (2026-10-09 to 12-22, 1,999 random pilots with 10+ sorties) and tried on
     1,349 of them, the first 42 days against the rest: marked solo, 48% of the later kills were alone (others 8%); skirm, 73%
     with 2 to 9 pilots (34%); fleet, 53% with 30+ (14%); dic, 41% of the later sorties (3%); blops, 27% (1%); smart, 16% of the
     later days (1%); gank, 88% lost a ship to CONCORD again (3%). why, when given, takes what each mark stands on: [kind, n, of]. */
  var ROLE_MIN = { dic: [3, 0.2], blops: [3, 0.1], smart: [2, 0.2], gank: 3, solo: [5, 1 / 3], skirm: [10, 0.75], fleet: [10, 0.5], camp: [10, 0.5] };
  // what stands on the killmails or in the pilot's own words; the other marks are estimates and drawn with a broken line
  var FIRM = { fc: 1, media: 1, tube: 1, at: 1, capital: 1, titan: 1, 'super': 1, lancer: 1, fax: 1, cyno: 1, dic: 1, blops: 1, bomber: 1, jf: 1, hauler: 1, gank: 1, smart: 1, solo: 1, skirm: 1, fleet: 1, mine: 1, aby: 1, explo: 1 };
  var MONITOR = 45534, FLAG = 1972, PVE_KINDS = ['ded', 'mis', 'aby', 'explo', 'rat', 'mine'];
  // Every killmail of the pilot in or with a Monitor (owner, 2026-12-23: "모니터 타고 몇번 출격했었다 이런게 있어야하지않나"): one
  // request of a few rows. The pages read otherwise reach back some hundred killmails, the all-time totals name ten hulls.
  function monitorLog(c, r) {
    if (r.kind !== 'character' || !c.zk) return Promise.resolve();
    return Promise.resolve(c.zk(ZK + '/api/characterID/' + r.id + '/shipTypeID/' + MONITOR + '/')).then(function (l) {
      if (!Array.isArray(l) || !root.WCCombat) return;
      var o = { trips: 0, kills: 0, lost: 0, last: '', km: [], more: l.length >= PAGE }, in1 = l.filter(function (k) {
        var v = k && k.victim, mine = v && v.character_id === r.id && v.ship_type_id === MONITOR, by = !mine && k && (k.attackers || []).some(function (a) { return a.character_id === r.id && a.ship_type_id === MONITOR; });
        if (mine) o.lost++; else if (by) o.kills++;
        return mine || by;
      }).sort(function (a, b) { return a.killmail_time < b.killmail_time ? 1 : -1; });
      if (!in1.length) return void (r.fcLog = o);
      o.trips = root.WCCombat.sorties(root.WCCombat.records(in1, r.id, { group: function (ty) { return ty === MONITOR ? FLAG : 0; }, cat: function () { return 6; } }).filter(function (e) { return e.hull === MONITOR; })).length;
      o.last = in1[0].killmail_time; o.km = in1.slice(0, 5).map(function (k) { return k.killmail_id; });
      r.fcLog = o;
    }).catch(function () { /* the all-time totals decide */ });
  }
  var CAPS = { titan: [30], 'super': [659], lancer: [4594], capital: [485, 547, 5120], fax: [1538] };
  function lastIn(kms, id, types, gs) {
    return kms.reduce(function (t, k) { return k.killmail_time > t && [k.victim || {}].concat(k.attackers || []).some(function (a) { return a.character_id === id && gs.indexOf(types.group(a.ship_type_id)) >= 0; }) ? k.killmail_time : t; }, '').slice(0, 10);
  }
  function marksOf(CB, id, kms, losses, roles, types, more, pv, why) {
    var out = [], W = why || {}, M = root.WCMbx, every = kms.concat(losses.filter(function (k) { return k && k.victim && k.victim.character_id === id; })), own = more.own[id] || {}, lost = 0, flew = 0;
    if (id === more.id && more.st) {
      lost = ((more.st.groups || {})[FLAG] || {}).shipsLost || 0;
      (more.st.topAllTime || []).forEach(function (t) { if (t.type === 'ship') (t.data || []).forEach(function (x) { if (x.shipTypeID === MONITOR) flew = x.kills; }); });
    }
    every.forEach(function (k) {
      if (k.victim && k.victim.character_id === id && k.victim.ship_type_id === MONITOR) lost = lost || 1;
      if (id !== more.id && (k.attackers || []).some(function (a) { return a.character_id === id && a.ship_type_id === MONITOR; })) flew++;
    });
    var log = id === more.id && more.fcLog;
    if (log ? log.lost || log.kills >= 3 : lost || flew >= (id === more.id ? 10 : 3)) { out.push('fc'); W.fc = ['fc']; }
    if (own.media) { out.push('media'); W.media = ['bio']; }
    var cap = CB.capitalProfile(every, id, types, Date.now() / 1000);
    if (cap.capital && cap.strength !== 'old') {
      var K = { titan: 0, 'super': 0, lancer: 0, capital: 0, fax: 0 }, seen = Object.keys(K);
      Object.keys(cap.kindScore).forEach(function (k) { K[K[k] == null ? 'capital' : k] += cap.kindScore[k]; });
      var clear = seen.filter(function (k) { return K[k] >= 1; });   // the least that counts as lately; when only all of them together do, the one used most
      clear = clear.length ? clear : seen.sort(function (a, b) { return K[b] - K[a]; }).slice(0, 1);
      clear.forEach(function (k) { W[k] = ['cap', lastIn(every, id, types, CAPS[k])]; });
      out = out.concat(clear);
    }
    var sorties = (id === more.id && more.S) || CB.sorties(CB.records(kms, id, types)), gone = id === more.id && more.st ? (more.st.groups || {})[902] : null;
    var hulls = function (gs) { return sorties.filter(function (x) { return gs.indexOf(types.group(x.hull)) >= 0; }).length; };
    var add = function (k, n, of, kind) { var R = ROLE_MIN[k]; if (n >= R[0] && n >= R[1] * of) { out.push(k); W[k] = [kind, n, of]; return true; } return false; };
    var T = CB.traces(every, id, types), N = T.k;
    var f = M && M.roles ? M.roles(every, id, { group: types.group }) : { roles: [], losses: 0 }, sh = {};
    ((roles && roles.shares) || []).forEach(function (x) { sh[x.role] = x.share; });
    if ((T.cyno && sh.cyno >= 1 / 3) || f.roles.some(function (x) { return x.role === 'cyno' && x.n >= 2 && x.n >= 0.3 * f.losses; })) { out.push('cyno'); W.cyno = ['cyno', T.cyno || 0]; }
    add('blops', hulls([898]), sorties.length, 'sortie');
    var dic = add('dic', hulls([541, 894]), sorties.length, 'sortie');
    if (T.jf || (gone && gone.shipsLost)) { out.push('jf'); W.jf = ['jf', (gone && gone.shipsLost) || T.jf]; }
    if (T.gank >= ROLE_MIN.gank) { out.push('gank'); W.gank = ['gank', T.gank]; }
    add('smart', T.smart || 0, T.all || 0, 'smart');
    var skip = ['dps', 'other', 'capital', 'titan', 'fax', 'cyno'].concat(dic ? 'tackle' : [], out.indexOf('jf') >= 0 ? 'hauler' : [], out.indexOf('blops') >= 0 ? 'covert' : []);
    var main = Object.keys(sh).filter(function (k) { return skip.indexOf(k) < 0 && sh[k] >= 1 / 3; }).sort(function (a, b) { return sh[b] - sh[a]; })[0];
    if (!main && !out.length && sh.dps >= 0.5) main = 'dps';
    if (main) { out.push(main); W[main] = ['role', Math.round(sh[main] * 100)]; }
    if (!add('solo', N.solo, N.n, 'solo') && !add('skirm', N.small, N.n, 'small')) add('fleet', N.big, N.n, 'big');
    add('camp', N.gate, N.ks, 'gate');
    return out.concat(PVE_KINDS.filter(function (k) { if (!(pv && pv[k] && pv[k].n >= (CB.PVE[k].p ? CB.PVE.mark : CB.PVE.site))) return false; W[k] = [k, pv[k].n, CB.PVE.days]; return true; }));
  }
  // the groups the wormhole card names, those who live there first
  function holeGroups(d) {
    var a = [], b = [], hs = (d.holes || []).concat(d.home || []);
    hs.forEach(function (x) { var h = x.h || {}; if (h.l) a.push(h.l[0]); [h.w, h.o].concat(h.m || [], x.res || []).forEach(function (y) { if (y) b.push(y[0]); }); [h.l, h.w].forEach(function (y) { if (y && y[4]) b.push(y[4]); }); });
    return a.concat(b).filter(function (g, i, l) { return l.indexOf(g) === i; });
  }
  function duet(c, r, kms, losses, ships, more) {
    var CB = root.WCCombat;
    if (!CB) return Promise.resolve(r);
    var whs = (r.systems || []).some(function (x) { return isWh(x[0]); });
    return Promise.all([loadPack(c), whs ? daily(c, function () { return 'holes'; }) : null, whs && !root.WC_WH && c.loadScript ? Promise.resolve(c.loadScript('data/wh.js')).catch(function () { /* the class is optional */ }) : null, r.kind === 'character' ? loadGates(c) : null]).then(function (got) {
      var P = got[0], HF = got[1] && got[1].h, items = (P && P.items) || {};
      var types = { group: function (ty) { var g = ships && ships.group(ty); if (g) return g; var x = items[ty]; return x ? x[0] : 0; },
        cat: function (ty) { var x = items[ty]; return x ? x[1] : (ships && ships.group(ty) ? 6 : 0); } };
      if (root.WC_GATES) types.gate = CB.gateTest(root.WC_GATES);
      var d = r.duet = { g: groupKey(r), pack: P ? String(P.made || '').slice(0, 10) : '' }, seen = {}, mine = [];
      (Array.isArray(kms) ? kms : []).concat((more && more.older) || [], losses || []).forEach(function (k) { if (k && k.killmail_id && !seen[k.killmail_id]) { seen[k.killmail_id] = 1; mine.push(k); } });
      if (r.kind === 'character') {
        // sorties (one trip in one hull) and the next sortie, from the pilot's own records. Only the killmail pages
        // count here: the loss page reaches years further back, and its losses alone would look like sorties without
        // kills. Older losses still tell about fits and capitals.
        var recs = CB.records((Array.isArray(kms) ? kms : []).filter(function (k) { return k && !(k.zkb && k.zkb.npc); }), r.id, types), S = CB.sorties(recs), now = Date.now() / 1000;
        d.sortie = { n: S.length, hulls: CB.sortieHulls(S, now).slice(0, 8), from: recs.length ? recs[0].t : 0 };
        var year = mine.filter(function (k) { return Date.parse(k.killmail_time) / 1000 > now - 365 * 86400; });
        if (P && P.role) d.roles = CB.pilotRoles(year, r.id, S, types, P.role), d.roleTest = P.role.test;
        if (P && P.next && recs.length >= 10) d.nextReady = { recs: recs, now: now };
        d.cap = CB.capitalProfile(mine, r.id, types, Date.now() / 1000);
        var alts = (r.mbx && r.mbx.alts) || [];
        more = more || { own: {}, full: {} }; more.id = r.id; more.S = S; r.why = {};
        d.pve = CB.pve(mine, r.id, types, now);
        r.marks = marksOf(CB, r.id, year, [], d.roles, types, more, d.pve, r.why);
        if ((more.own[r.id] || {}).chan) r.chan = more.own[r.id].chan;
        if (alts.length && more.all) {
          var once = {}, every = more.all.filter(function (k) { return k && k.killmail_id && !(k.zkb && k.zkb.npc) && !once[k.killmail_id] && (once[k.killmail_id] = 1); });
          alts.slice(0, ALT_LIST).forEach(function (x) {
            x.fly = altFlies(CB, P, x.id, every, losses || [], Array.isArray(kms) ? kms : [], r.id, types);
            x.marks = marksOf(CB, x.id, every, losses || [], x.fly && x.fly.roles, types, more, CB.pve(more.all.concat(losses || []), x.id, types, now));
            if ((more.own[x.id] || {}).chan) x.chan = more.own[x.id].chan;
            if (x.fly) delete x.fly.roles;
            // only over the time both own pages cover
            if (more.full[r.id] != null && more.full[x.id] != null) x.recs = CB.records(every, x.id, types), x.comes = CB.comesAlong(every, r.id, x.id, types, now, Math.max(more.full[r.id], more.full[x.id]), P && P.next && P.next.models.hull);
          });
        }
        // fits of the last year when it has a few losses, else of every loss read
        var f = CB.pilotFits(year, r.id, types, now);
        if (f.losses < 3) f = CB.pilotFits(mine, r.id, types, now);
        f.fits = f.fits.slice(0, 2);
        mine.forEach(function (k) { f.fits.forEach(function (x) { if (x.latest && x.latest.id === k.killmail_id) x.latest.at = Date.parse(k.killmail_time); }); });
        d.fits = f;
        // for the fits of the ships they are likely to fly next (app/opfit.js): every hull they lost, with its last fit
        if (root.WCFit) {
          var sp = {}; mine.forEach(function (k) { var x = root.WCFit.spaceOf(k); if (x) sp[x] = (sp[x] || 0) + 1; });
          d.used = root.WCFit.seen(mine, r.id, now);
          d.lost = root.WCFit.ownFits(mine, r.id, types, now, d.used); d.lostAll = Array.isArray(losses) && losses.length < PAGE;
          d.space = Object.keys(sp).sort(function (a, b) { return sp[b] - sp[a]; })[0] || '';
        }
      }
      var ids = ((d.cap && d.cap.holes) || []).map(function (x) { return x[0]; }).concat(PVE_KINDS.map(function (k) { return d.pve && d.pve[k] && d.pve[k].sys; }).filter(Boolean)).filter(function (id) { return !(c.sysLink && c.sysLink(id)); });
      if (P && d.g) {
        var drop = (P.drops || []).filter(function (x) { return x.g === d.g; })[0];
        // top: [system, share] when most of the uses were in one system (then a base says nothing); else the estimated
        // base, unless its confidence is low
        if (drop) {
          var at1 = drop.top && drop.top[1] >= ONE_SYS ? drop.top[0] : 0, base = !at1 && drop.conf !== 'low' ? drop.base : 0;
          d.drop = { base: base, at: at1, atShare: at1 ? drop.top[1] : 0, range: drop.range, n: drop.drops30, classes: drop.classes, last: drop.last };
          if (base || at1) ids.push(base || at1);
        }
        d.docs = (P.doctrines || []).filter(function (x) { return x.g === d.g; }).sort(function (a, b) { return b.fleets - a.fleets; });
        // a doctrine the fleets just read show as well stands on their card, with what the longer research saw of it
        if (r.grp) d.docs = d.docs.filter(function (x) {
          var on = r.grp.docs.filter(function (y) { return y.main === x.main; })[0];
          if (on && !on.pack) on.pack = { fleets: x.fleets, last: x.last, range: x.fit && x.fit.rangeKm != null ? Math.round(x.fit.rangeKm) : null };
          return !on;
        });
        d.docs = d.docs.slice(0, 3);
        // friends and enemies (group pairs, last 4 weeks first) and the groups they fought most, seen from d.g
        var lab = function (x) { return x[2] !== 'u' ? x[2] : x[4]; }, rels = (P.relations || []).filter(function (x) { return x[0] === d.g || x[1] === d.g; }).map(function (x) {
          return { g: x[0] === d.g ? x[1] : x[0], l: lab(x), recent: x[2] !== 'u', was: x[3], co: x[2] !== 'u' ? x[5] : x[9], hit: x[2] !== 'u' ? x[6] : x[10], same: x[2] !== 'u' ? x[7] : x[11], opp: x[2] !== 'u' ? x[8] : x[12], w: x[5] + x[6] + (x[9] + x[10]) / 100 };
        }).sort(function (a, b) { return b.w - a.w; });
        // shown only when the evidence is one-sided (REL_MIN)
        var clear = function (x) { var f = 0.1 * x.co + 3 * x.same, e = x.hit + 3 * x.opp; return (x.l === 'f' ? f : e) / (f + e || 1) >= REL_MIN[x.l]; };
        var side = function (l) { return rels.filter(function (x) { return x.l === l && clear(x); }).slice(0, 5); };
        // a clear enemy is not named among those fought beside, whatever they shot at together
        var foes = {}; rels.forEach(function (x) { if (x.l === 'e' && clear(x)) foes[x.g] = 1; });
        r.withG = r.withG.filter(function (x) { return !foes[x[0]]; });
        d.side = {}; rels.forEach(function (x) { if ((x.l === 'e' || x.l === 'f') && clear(x)) d.side[x.g] = x.l; });
        if (P.relInfo) d.rel = { from: P.relInfo.from, friends: side('f'), enemies: side('e') };
        d.bat = (P.battles || []).filter(function (x) { return x[0] === d.g || x[1] === d.g; }).map(function (x) {
          var me = x[0] === d.g;
          return { g: me ? x[1] : x[0], n: x[2], w: me ? x[3] : x[4], l: me ? x[4] : x[3], d: x[5], iskK: me ? x[6] : x[7], iskL: me ? x[7] : x[6], last: x[10], big: x[11] };
        }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
        d.bat.forEach(function (x) { if (x.big) ids.push(x.big[1]); });
        d.batFrom = P.battleInfo ? P.battleInfo.from : '';
      }
      if (whs) {
        // without the daily file: the groups the longer research saw most, and no word on who lives there
        var RES = (P && P.wormholes && P.wormholes.holes) || {}, WHC = {};
        ((root.WC_WH && root.WC_WH.s) || []).forEach(function (row) { WHC[WH0 + row[0]] = row[2]; });
        d.holes = r.systems.filter(function (x) { return isWh(x[0]); }).map(function (x) {
          var k = WHC[x[0]], o = { sys: x[0], n: x[1], cls: k ? (k <= 6 || k === 13 ? 'C' + k : '') : RES[x[0]] ? RES[x[0]].cls : '' };
          if (HF) o.h = HF[x[0] - WH0] || {}; else o.res = RES[x[0]] ? RES[x[0]].residents : [];
          return o;
        });
        if (HF) {
          d.holeDays = Math.round((got[1].to - got[1].from) / DAY);
          // the wormhole their own group lives in, whether or not they were seen there; the corporation's before the alliance's
          var us = r.kind === 'alliance' ? ['a' + r.id] : ['c' + (r.kind === 'corporation' ? r.id : r.corp), 'a' + r.ally], homes = [];
          Object.keys(HF).forEach(function (n) { ['l', 'w'].forEach(function (y) { var x = HF[n][y]; if (x && us.indexOf(x[0]) >= 0) homes.push([us.indexOf(x[0]), WH0 + +n, { l: x, o: HF[n].o }]); }); });
          homes.sort(function (a, b) { return a[0] - b[0] || b[2].l[1] - a[2].l[1]; });
          if (homes.length) d.home = { sys: homes[0][1], h: homes[0][2] };
        }
      }
      if (d.side) { var live = {}; holeGroups(d).forEach(function (g) { if (d.side[g]) live[g] = d.side[g]; }); d.side = live; }   // the report is saved: only the groups it names
      // [TICKER] for every group the report names: the pack has most, ESI the rest
      var tk = r.tk = r.tk || {}, want = {};
      var gl = function (g) { var x = P && P.groups && P.groups[g]; if (x && x[1]) tk[g] = x[1]; else if (g) want[g] = 1; };
      if (r.corp) gl('c' + r.corp); if (r.ally) gl('a' + r.ally);
      if (r.kind !== 'character') gl(groupKey(r));
      r.withG.slice(0, WITH_G).forEach(function (x) { gl(x[0]); });
      holeGroups(d).forEach(function (g) { if (!tk[g]) gl(g); if (P && P.groups && P.groups[g] && !r.names[g.slice(1)]) r.names[g.slice(1)] = P.groups[g][0]; ids.push(+g.slice(1)); });
      ((d.rel && d.rel.friends.concat(d.rel.enemies)) || []).concat(d.bat || []).forEach(function (x) { if (!tk[x.g]) gl(x.g); });
      var esiTk = Object.keys(want).slice(0, 12).map(function (g) {
        if (!c.esiGet) return null;
        var gid = g.slice(1);
        return Promise.resolve(c.esiGet(g[0] === 'a' ? '/alliances/' + gid + '/' : '/corporations/' + gid + '/')).then(function (o) {
          if (o && o.ticker) tk[g] = o.ticker; if (o && o.name && !r.names[g.slice(1)]) r.names[g.slice(1)] = o.name;
        }, function () { /* tickers are optional */ });
      });
      ((d.rel && d.rel.friends.concat(d.rel.enemies)) || []).concat(d.bat || []).forEach(function (x) { var p = P.groups && P.groups[x.g]; if (p && !r.names[x.g.slice(1)]) r.names[x.g.slice(1)] = p[0]; });
      var lang = c.nameLang ? c.nameLang() : c.lang ? c.lang() : 'en';
      var needItems = (d.fits && d.fits.fits.length) || (d.docs && d.docs.length);
      // how many slots the hulls have, so the fitting ring can draw the empty ones too
      var slotsP = c.typeSlots && d.fits ? Promise.all(d.fits.fits.map(function (x) {
        return Promise.resolve(c.typeSlots(x.hull)).then(function (n) { if (Array.isArray(n) && n.some(Boolean)) x.slots = n; }, function () { /* drawn without empty slots */ });
      })) : null;
      var nextP = Promise.resolve(d.nextReady ? loadPlace(c) : null).then(function () {
        if (!d.nextReady) return;
        var W = root.WC_WH, whc = {}, whe = {};
        if (W && W.s) W.s.forEach(function (row) { whc[WH0 + row[0]] = row[2]; whe[WH0 + row[0]] = row[3]; });
        var regionKey = function (sys) { if (isWh(sys)) return whc[sys] ? 'wh' + whc[sys] : null; var g = c.sysRegion ? c.sysRegion(sys) : null; return g ? String(g) : null; };
        var M = P.next.models, nr = d.nextReady, lim = P.next.records;
        d.next = { test: P.next.test, split: P.next.split, fit: P.next.fit, killmails: P.next.killmails,
          hull: CB.nextSortie(nr.recs, nr.now, M.hull, function (s) { return String(s.hull); }, lim, FLY[2]),
          region: CB.nextSortie(nr.recs, nr.now, M.region, function (s) { return regionKey(s.sys); }, lim),
          block: CB.nextSortie(nr.recs, nr.now, M.block, function (s) { return String(Math.floor(new Date(s.start * 1000).getUTCHours() / 3)); }, lim) };
        (d.next.region && d.next.region.top || []).forEach(function (x) { if (x.key.slice(0, 2) !== 'wh' && c.regionName) r.names['r' + x.key] = c.regionName(+x.key); });
        if (root.WCPlace && c.sysSpace) {
          var info = function (sys) { return isWh(sys) ? (whc[sys] ? { sp: 'w', c: whc[sys], e: whe[sys] } : null) : { sp: c.sysSpace(sys) || 'x' }; };
          r.hist = {}; r.hist[r.id] = root.WCPlace.pack(CB.sorties(nr.recs.slice(-250)), info);
          ((r.mbx && r.mbx.alts) || []).forEach(function (x) { if (x.comes && x.comes.p >= COME_MIN && x.recs) r.hist[x.id] = root.WCPlace.pack(CB.sorties(x.recs.slice(-250)), info); });
        }
        delete d.nextReady;
      }).then(function () { ((r.mbx && r.mbx.alts) || []).forEach(function (x) { delete x.recs; }); });
      return Promise.all([named(c, r, ids), needItems ? loadItems(c, lang) : null, nextP, slotsP].concat(esiTk)).then(function () {
        // modules the item tables do not have (abyssal and other non-market items): their English name from ESI
        var I = root.WC_ITEMS, miss = [];
        if (I && !I._k) { I._k = {}; I.t.forEach(function (row, k) { I._k[row[0]] = k; }); }
        var want = function (ty) { if (ty && !(I && I._k[ty] != null) && !r.names[ty] && miss.indexOf(ty) < 0) miss.push(ty); };
        ((d.fits && d.fits.fits) || []).forEach(function (x) { x.modules.concat(x.latest ? x.latest.modules : []).forEach(function (m) { want(m[1]); }); var k = x.latest && x.latest.rack; if (k) { k.sub.forEach(want); k.bay.forEach(function (b) { want(b[0]); }); } if (d.lost && d.lost[x.hull]) root.WCFit.typesIn(d.lost[x.hull]).forEach(want); });
        (d.docs || []).forEach(function (x) { if (x.fit) want(x.fit.weapon); });
        return moduleNames(c, r, miss.slice(0, 40), lang).then(function () { return named(c, r, miss.slice(0, 200)); });
      }).then(function () { return r; });
    }, function () { return r; });
  }

  // How many alts fly along, and how many people a fight really has: the likely alts only, counted on each fight's fullest
  // killmail like the fight sizes. alts: ids. Null when there is too little to say.
  function crewOf(kms, id, alts, now) {
    var mine = {}, at = function (k) { return (k.attackers || []).some(function (a) { return a.character_id === id; }); };
    [id].concat(alts || []).forEach(function (x) { mine[x] = 1; });
    var F = fightsOf((kms || []).filter(function (k) { return k && k.victim && k.victim.character_id !== id && !(k.zkb && k.zkb.npc) && now - Date.parse(k.killmail_time) < CREW_DAYS * DAY; }), function (k) { return at(k) ? 1 : 0; })
      .filter(function (f) { return f.kills.length; }).slice(-CREW_FIGHTS).map(function (f) {
        return f.kills.reduce(function (best, k) {
          var seen = {}, all = 0, own = 0;
          (k.attackers || []).forEach(function (a) { var x = a.character_id; if (x && !seen[x]) { seen[x] = 1; all++; if (mine[x]) own++; } });
          return all > best[0] || (all === best[0] && own > best[1]) ? [all, own] : best;
        }, [0, 0]);
      });
    var w = F.filter(function (x) { return x[1] > 1; });
    if (F.length < 5 || w.length < 3 || w.length < F.length * 0.1) return null;
    return { n: F.length, w: w.length, alts: median(w.map(function (x) { return x[1] - 1; })), people: median(F.map(function (x) { return x[0] - x[1] + 1; })) };
  }

  // ---------- what Ruby and Obsidian add to a pilot's report ----------
  // Owner, 2026-12-23: "기존버전에 있던기능을 빼는건 아니고 루비랑 옵시디언은 추가혜택이 있어야하는거야". Nothing that was there before
  // stands behind a tier. Ruby adds whom the pilot fights most, Obsidian who joins their small fights later and both
  // for each likely alt. A lower tier's report keeps counts and no names (r.cover), and shows covered cards.
  // DEEP_TEST: this code on 518 pilots of public killmails, read up to a day and compared with their next two weeks
  // (measured 2026-12-23: 15,503 fights, 738 of them reinforced): foes = share of later fights against one of the five groups named, then
  // against the five of another pilot; join = share of later reinforced fights that one of the five named joined, then the
  // five of another pilot; ship = share of arrivals in the hull that pilot had used most
  var DEEP = { days: 365, foes: 5, twice: 2, small: 5, grow: 2, fights: 3, who: 5, alts: 6, altFights: 5 };
  var DEEP_TEST = { foes: [0.45, 0.19], join: [0.48, 0.01], ship: 0.25 };
  function pilotFights(kms, id, now) {
    var seen = {}, is = function (a) { return a.character_id === id; };
    return fightsOf((kms || []).filter(function (k) {
      if (!k || !k.victim || seen[k.killmail_id] || (k.zkb && k.zkb.npc) || now - Date.parse(k.killmail_time) > DEEP.days * DAY) return false;
      seen[k.killmail_id] = 1; return true;
    }), function (k) { return is(k.victim) ? -1 : (k.attackers || []).some(is) ? 1 : 0; });
  }
  // a pilot's alliance, else their corporation; the game's own corporations say nothing
  function sideKey(p) { return !p ? '' : p.alliance_id ? 'a' + p.alliance_id : p.corporation_id >= 98e6 ? 'c' + p.corporation_id : ''; }
  // the groups a pilot fights most, each counted once per fight: whose ships they killed and who shot theirs. own: the
  // pilot's own groups
  function foesOf(F, own) {
    var by = {}, n = 0;
    F.forEach(function (f) {
      var hit = {}, add = function (p, i) { var g = sideKey(p); if (g && own.indexOf(g) < 0) (hit[g] = hit[g] || [0, 0])[i]++; };
      f.kills.forEach(function (k) { add(k.victim, 0); });
      f.losses.forEach(function (k) { var u = {}; (k.attackers || []).forEach(function (a) { var g = a.character_id && sideKey(a); if (g && !u[g]) { u[g] = 1; add(a, 1); } }); });
      var l = Object.keys(hit); if (!l.length) return;
      n++;
      l.forEach(function (g) {
        var x = by[g] = by[g] || { g: g, n: 0, k: 0, l: 0, last: 0, sys: {} };
        x.n++; x.k += hit[g][0]; x.l += hit[g][1]; x.last = Math.max(x.last, f.end); x.sys[f.sys] = (x.sys[f.sys] || 0) + 1;
      });
    });
    var list = Object.keys(by).map(function (g) { return by[g]; }).filter(function (x) { return x.n >= DEEP.twice; }).sort(function (a, b) { return b.n - a.n || b.last - a.last; }).slice(0, DEEP.foes);
    list.forEach(function (x) { var top = Object.keys(x.sys).sort(function (a, b) { return x.sys[b] - x.sys[a]; })[0]; x.sys = x.sys[top] > 1 ? +top : 0; });
    return { n: n, list: list };
  }
  // fights that began with few on the pilot's side and ended with twice as many or more: who was not on the first
  // killmail, how many minutes later they were on one, and in which ship. Null with too few of them
  function helpOf(F, id) {
    var n = 0, grew = [], who = {};
    F.forEach(function (f) {
      if (f.kills.length < 2) return;
      var t0 = 0, first = 0, at = {}, ship = {};
      f.kills.slice().sort(function (a, b) { return Date.parse(a.killmail_time) - Date.parse(b.killmail_time); }).forEach(function (k, i) {
        var t = Date.parse(k.killmail_time);
        if (!i) t0 = t;
        (k.attackers || []).forEach(function (a) { var c = a.character_id; if (c && at[c] == null) { at[c] = (t - t0) / 60000; ship[c] = a.ship_type_id || 0; if (!i) first++; } });
      });
      if (!first || first > DEEP.small) return;
      n++;
      var all = Object.keys(at), late = all.filter(function (c) { return at[c] > 0 && +c !== id; });
      if (all.length < DEEP.grow * first || !late.length) return;
      grew.push({ min: median(late.map(function (c) { return at[c]; })), more: all.length - first });
      late.forEach(function (c) { var x = who[c] = who[c] || { id: +c, n: 0, min: [], hulls: {} }; x.n++; x.min.push(at[c]); if (ship[c] && ship[c] !== 670) x.hulls[ship[c]] = (x.hulls[ship[c]] || 0) + 1; });
    });
    if (grew.length < DEEP.fights) return null;
    var m = function (x) { return Math.max(1, Math.round(x)); };
    return { n: n, grew: grew.length, min: m(median(grew.map(function (x) { return x.min; }))), more: m(median(grew.map(function (x) { return x.more; }))),
      list: Object.keys(who).map(function (c) { return who[c]; }).filter(function (x) { return x.n >= DEEP.twice; }).sort(function (a, b) { return b.n - a.n || a.id - b.id; }).slice(0, DEEP.who).map(function (x) {
        return { id: x.id, n: x.n, min: m(median(x.min)), hulls: Object.keys(x.hulls).sort(function (a, b) { return x.hulls[b] - x.hulls[a]; }).slice(0, 3).map(Number) };
      }) };
  }
  // the three hours of EVE time with the most fights
  function bestHours(F) {
    var h = [], at = 0, best = 0, i;
    for (i = 0; i < 24; i++) h.push(0);
    F.forEach(function (f) { h[new Date(f.start).getUTCHours()]++; });
    for (i = 0; i < 24; i++) { var v = h[i] + h[(i + 1) % 24] + h[(i + 2) % 24]; if (v > best) { best = v; at = i; } }
    return at;
  }
  function deeper(c, r, kms, x, ships, level) {
    if (r.kind !== 'character') return members(c, r, ships, level);
    var now = r.at || Date.now(), mine = ['a' + r.ally, 'c' + r.corp], F = pilotFights(kms, r.id, now), foes = foesOf(F, mine), help = helpOf(F, r.id), full = (x && x.full) || {}, D = {}, C = {}, ids = [];
    foes.from = F.length ? F[0].start : 0;
    var alts = ((r.mbx && r.mbx.alts) || []).filter(function (a) { return a.level === 'high' && full[a.id] != null; }).map(function (a) {
      var G = pilotFights(((x && x.all) || []).filter(function (k) { return k && k.victim; }), a.id, now), own = mine.slice(), last = null;
      G.forEach(function (f) { f.kills.concat(f.losses).forEach(function (k) { last = k; }); });
      if (last) { var p = last.victim.character_id === a.id ? last.victim : last.attackers.filter(function (y) { return y.character_id === a.id; })[0]; own.push(sideKey(p)); }
      return { id: a.id, n: G.length, foes: foesOf(G, own).list.slice(0, 3), help: helpOf(G, a.id), at: bestHours(G) };
    }).filter(function (a) { return a.n >= DEEP.altFights; }).slice(0, DEEP.alts);
    if (level >= 1) { D.foes = foes; foes.list.forEach(function (y) { ids.push(+y.g.slice(1)); if (y.sys && !(c.sysLink && c.sysLink(y.sys))) ids.push(y.sys); }); }
    else if (foes.list.length) C.foes = { n: foes.n, rows: foes.list.map(function (y) { return y.n; }) };
    if (level >= 2) {
      D.help = help; D.alts = alts;
      alts.forEach(function (a) { a.foes.forEach(function (y) { ids.push(+y.g.slice(1)); }); if (a.help) a.help.list = a.help.list.slice(0, 3); });
      [help].concat(alts.map(function (a) { return a.help; })).forEach(function (h) { if (h) h.list.forEach(function (y) { ids.push(y.id); y.hulls.forEach(function (t) { if (!ships.rows[t]) ids.push(t); }); }); });
    } else {
      if (help && help.list.length) C.help = { n: help.n, grew: help.grew, rows: help.list.map(function (y) { return y.n; }) };
      if (alts.length) C.alts = alts.map(function (a) { return [a.id, a.n]; });   // their names stand on the alt card of every tier
    }
    r.deep = D; r.cover = C;
    return named(c, r, ids).then(function () { return r; }, function () { return r; });
  }

  // Only "high" groups are shown (owner's choice): two pilots who always fly together look like one at "med".
  function estimate(M, r, all, kms, opts) {
    var rep = M.report(all, opts), pack = function (p) {
      return { chars: p.chars, near: p.near || [], clients: p.clients.estimate, proven: p.clients.seenTogetherMax, proofKm: p.clients.proofKm, why: p.why };
    };
    r.mbx = { n: rep.killmails, pages: r.mbxPages || 0 };
    if (r.kind === 'character') {
      var mine = M.playerOf(rep, r.id);
      r.mbx.player = mine && mine.confidence === 'high' ? pack(mine) : null;
      r.mbx.alts = M.altsOf(rep, r.id);
      declared(M, r, opts.owners || {});
      r.mbx.read = Object.keys(opts.owners || {}).length;
      r.crew = crewOf(kms, r.id, r.mbx.alts.filter(function (x) { return x.level === 'high'; }).map(function (x) { return x.id; }), r.at || Date.now());
      // the most of the pilot and these alts on one killmail
      var set = {}, best = 0, bestKm = 0;
      [r.id].concat(r.mbx.alts.map(function (x) { return x.id; })).forEach(function (x) { set[x] = 1; });
      (all || []).forEach(function (k) { var u = {}; (k.attackers || []).forEach(function (a) { if (set[a.character_id]) u[a.character_id] = 1; }); var n = Object.keys(u).length; if (n > best) { best = n; bestKm = k.killmail_id; } });
      r.mbx.max = best; r.mbx.maxKm = bestKm;
      var lost = (opts.lossOnly || []).filter(function (k) { return k && k.victim && k.victim.character_id === r.id; });
      r.fight = M.roles((kms || []).concat(lost), r.id, opts);
    } else {
      var inside = M.playersIn(rep, r.kind, r.id).filter(function (p) { return p.confidence === 'high'; });
      r.mbx.total = inside.length;
      r.mbx.groups = inside.slice(0, 5).map(pack);
    }
  }

  // ---------- drawing ----------
  var S = { el: null, c: null, busy: false, pick: null, rep: null, err: '', q: '', slide: 0, keep: null, flyBad: {} }, CUR = null;   // CUR: the report being drawn
  function T(k) { return S.c.t.apply(null, arguments); }
  function fmtN(n) { return S.c.num ? S.c.num(n) : String(n); }
  function isk(v) { return S.c.isk ? S.c.isk(v) : String(Math.round(v)); }
  function pct1(x) { return fmtN(Math.round(x * 1000) / 10) + '%'; }
  function pct(x) { return x >= 0.995 ? '100%' : x < 0.005 ? '<1%' : Math.round(x * 100) + '%'; }
  // hours and dates the way each language writes them; the hours are EVE time in every language and
  // say so, so that everybody who reads a result or its picture means the same hour
  var HOUR = { ko: ['{0}시', '~'], ja: ['{0}時', '〜'], de: ['{0}', '–', ' Uhr'], fr: ['{0} h', '–'] };
  function hh(h) { h = ((h % 24) + 24) % 24; return HOUR[S.c.lang()] ? String(h) : String(h).padStart(2, '0') + ':00'; }
  function hour(h) { var f = HOUR[S.c.lang()]; return f ? f[0].replace('{0}', hh(h)) + (f[2] || '') : hh(h); }
  function hours3(h, n) { var f = HOUR[S.c.lang()], one = function (x) { return f ? f[0].replace('{0}', x === 24 ? 24 : hh(x)) : hh(x); }; h = ((h % 24) + 24) % 24; return one(h) + (f ? f[1] : '–') + one(h + (n || 3)) + ((f && f[2]) || ''); }
  // a result kept by 5.2.0 on a Korean or Japanese page has its hours moved by nine: back to EVE time
  function eveTime(r) { if (r.off && r.hours) r.hours = hours(r.hours.grid, -r.off); r.off = 0; }
  var DATE = { ko: 'long', ja: 'long' };
  function fmtDate(ms, o) { try { return new Intl.DateTimeFormat(LOCALE[S.c.lang()] || 'en-US', Object.assign({ timeZone: 'UTC' }, o)).format(new Date(ms)); } catch (e) { return new Date(ms).toISOString().slice(0, 10); } }
  // a day written '2026-12-19' (or a month '202612'), in the language's own form with its year
  function dayS(s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? fmtDate(Date.UTC(+m[1], m[2] - 1, +m[3]), { dateStyle: DATE[S.c.lang()] || 'medium' }) : s || ''; }
  function monthS(s) { s = String(s); return fmtDate(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, 1), { year: 'numeric', month: DATE[S.c.lang()] || 'short' }); }
  function ago(ms) {
    var d = Math.floor((Date.now() - ms) / DAY);
    return d >= 1 ? T('opi.agoD', fmtN(d)) : S.c.ago ? S.c.ago(ms) : '';
  }
  function zkA(kind, id, text) { return '<a class="zk" href="' + ZK + '/' + kind + '/' + (+id) + '/" target="_blank" rel="noopener" title="zKillboard">' + esc(text) + '</a>'; }
  function nameOf(r, id) { return (r && r.names[id]) || '#' + id; }
  function shipName(ships, ty) { return ships.name(ty, S.c.nameLang ? S.c.nameLang() : S.c.lang()) || CUR && CUR.names[ty] || '#' + ty; }
  function icon(ty, size) { return ty ? '<img class="opi-ic" src="https://images.evetech.net/types/' + (+ty) + '/icon?size=32" width="' + size + '" height="' + size + '" alt="" loading="lazy">' : ''; }
  // a system on the map links to it; any other (wormhole space) links to its zKillboard page, by name once ESI gave one
  function sysHtml(id) { var h = S.c.sysLink && S.c.sysLink(id); return h || (id ? zkA('system', id, CUR && CUR.names[id] || '#' + id) : ''); }
  function bar(x) { return '<span class="opi-bar"><i style="width:' + Math.max(2, Math.round(clamp(x, 0, 1) * 100)) + '%"></i></span>'; }
  function rows(list, label, maxV, fmt) {
    var m = maxV || Math.max.apply(null, list.map(function (x) { return x[1]; }).concat([1]));
    fmt = fmt || fmtN;
    return '<ul class="opi-rows">' + list.map(function (x) { return '<li><span class="opi-k">' + label(x) + '</span>' + bar(x[1] / m) + '<span class="num">' + fmt(x[1]) + '</span></li>'; }).join('') + '</ul>';
  }
  // what kind of answer each section gives: ai = a model trained and tested on killmails, est = hand-set rules checked
  // against known cases or a later period, rec = records (zKillboard and the killmails, counted and arranged); the badge and colour say which
  var KIND = { gsum: 'est', gdoc: 'est', gfc: 'est', gcore: 'rec', insight: 'ai', risk: 'ai', alts: 'est', cap: 'est', fly: 'est', fight: 'est', rel: 'est', holes: 'est',
    self: 'rec', atk: 'rec', pal: 'est', chg: 'rec', vs: 'rec', skill: 'rec', hours: 'rec', style: 'rec', ships: 'rec', with: 'rec', fleet: 'rec', fits: 'rec', recent: 'rec', known: 'rec' };
  // empty: nothing to say here; reportHtml puts these last, so they leave no holes between the full ones
  // help: how the card was worked out, folded behind a "?" whose label says what it explains (owner: no loose notes)
  function sec(key, body, empty, help) {
    var k = KIND[key] || 'rec';
    return '<section class="opi-sec opi-s-' + key + ' opi-k-' + k + (empty ? ' opi-none' : '') + '"><h4><span>' + esc(T('opi.s.' + key)) + '</span><i class="opi-kb">' + esc(T('opi.kind.' + k)) + '</i></h4>' + body + tip(T('opi.q.' + key), help) + '</section>';
  }
  function tip(label, help) {
    help = (help || []).filter(Boolean);
    return help.length ? '<details class="tip opi-help"><summary>' + esc(label) + '</summary>' + help.map(function (x) { return '<p class="note">' + (x.html || esc(x)) + '</p>'; }).join('') + '</details>' : '';
  }
  // the finding of a card in one line, above its records
  // Colours that say what a word or number means (owner: friend blue, enemy red, so that nobody has to read the heading
  // first). hue() marks it in the text, ink() escapes the text and draws the marks. f friend, e enemy, g won or killed,
  // r lost, m neither, n just the number that counts
  function hue(c, v) { return '\u0002' + c + v + '\u0003'; }
  function ink(t) { return esc(t).replace(/\u0002([fegrmn])([^\u0003]*)\u0003/g, '<b class="opi-c opi-c-$1">$2</b>'); }
  function wdl(w, d, l) {
    return '<span class="opi-wdl">' + [['g', 'w', w], ['m', 'd', d], ['r', 'l', l]].map(function (x) { return '<b class="opi-c opi-c-' + (x[2] ? x[0] : 'm') + '">' + esc(T('opi.n.' + x[1], fmtN(x[2]))) + '</b>'; }).join('') + '</span>';
  }
  function wlBar(w, d, l) { return '<span class="opi-wl" aria-hidden="true"><i class="w" style="flex-grow:' + w + '"></i>' + (d ? '<i class="d" style="flex-grow:' + d + '"></i>' : '') + '<i class="l" style="flex-grow:' + l + '"></i></span>'; }
  // friend, enemy or own group, as a small filled word before the group's name
  // a: the alliance of a corporation, which is what friend and enemy are known of
  function sideTag(r, g, a) {
    var own = g === 'c' + r.corp || g === 'a' + r.ally || g === (r.duet && r.duet.g), t = '';
    if (a && !own && !(r.duet && r.duet.side && r.duet.side[g]) && (t = sideTag(r, a))) return t;
    var l = own ? 'o' : r.duet && r.duet.side && r.duet.side[g];
    return l ? '<b class="opi-c opi-c-' + (l === 'o' ? 'f' : l) + '">' + esc(T(own ? 'opi.own' : 'opi.relL.' + l)) + '</b> ' : '';
  }
  function lead(s) { return '<p class="opi-lead">' + s + '</p>'; }
  function none() { return '<p class="note">' + esc(T('opi.empty')) + '</p>'; }
  function weekday(d) {
    var l = LOCALE[S.c.lang()] || 'en-US';
    try { return new Intl.DateTimeFormat(l, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + d))); } catch (e) { return String(d); }
  }

  // the pilot's own role marks beside the name; "Tackle alt" when somebody else looks like the main
  function headMarks(r) {
    if (r.kind !== 'character') return '';
    var m = ownMarks(r), main = mainId(r);
    return neon(main === r.id ? ['main'].concat(m) : m, main && main !== r.id, 6, r);
  }
  function ownMarks(r) { var m = (r.marks || []).slice(); return root.WCKnown ? root.WCKnown.join(r.id, m) : m; }
  // every mark of the pilot with what it stands on, and whether that is a record or an estimate
  function markRows(r) {
    var W = r.why || {}, AT = root.WCKnown ? root.WCKnown.flew(r.id) : [], SAY = { fc: ['fc'], media: ['bio'], tube: ['bio'], at: ['at', AT.length, AT[AT.length - 1]] };
    return ownMarks(r).filter(function (k) { return PVE_KINDS.indexOf(k) < 0; }).map(function (k) {   // those have their own lines below
      var w = W[k] || SAY[k], n = w && w.slice(1).map(function (x) { return typeof x === 'number' ? fmtN(x) : x; });
      if (!w || (w[0] === 'cyno' && !w[1])) return '';
      if (w[0] === 'cap') n = [dayS(w[1])];
      return '<li>' + neon([k], false, 1, r) + '<span class="opi-tag' + (FIRM[k] ? '' : ' opi-guess') + '">' + esc(T(FIRM[k] ? 'opi.mk.rec' : 'opi.est')) + '</span><span class="note">' + esc(T.apply(null, ['opi.mk.' + w[0]].concat(n))) + '</span></li>';
    }).join('');
  }
  function headHtml(r) {
    var img = r.kind === 'character' ? 'characters/' + r.id + '/portrait?size=64' : (r.kind === 'corporation' ? 'corporations/' : 'alliances/') + r.id + '/logo?size=64';
    var sub = [esc(T('opi.kind.' + r.kind))];
    var co = S.c.coalOf && S.c.coalOf(r.kind === 'alliance' ? r.id : r.ally);
    if (r.kind === 'character') {
      if (r.corp) sub.push(gLink(r, 'c' + r.corp));
      if (r.ally) sub.push(gLink(r, 'a' + r.ally));
      if (r.sec != null) sub.push(esc(T('opi.secSt', (Math.round(r.sec * 10) / 10).toFixed(1))));
    } else {
      if (r.members) sub.push(esc(T('opi.members', fmtN(r.members))));
      if (r.corps) sub.push(esc(T('opi.corps', fmtN(r.corps))));
    }
    if (co) sub.push('<span class="opi-coal" style="--coal:' + esc(co.color || 'var(--muted)') + '">' + esc(T('opi.coal', co.name)) + '</span>');
    var born = Date.parse(r.born);
    if (!isNaN(born)) sub.push(esc(T(r.kind === 'character' ? 'opi.born' : 'opi.founded', new Date(born).getUTCFullYear())));
    return '<header class="opi-top"><img class="opi-face" src="https://images.evetech.net/' + img + '" width="56" height="56" alt="">' +
      '<div class="opi-who"><div class="opi-name">' + zkA(r.kind, r.id, r.name) + (r.ticker ? ' <span class="note">' + esc((r.kind === 'alliance' ? '<' : '[') + r.ticker + (r.kind === 'alliance' ? '>' : ']')) + '</span>' : '') + headMarks(r) + '</div>' +
      '<div class="opi-sub">' + sub.join(' · ') + '</div>' +
      (r.to ? '<div class="opi-sub">' + esc(T('opi.last', T('opi.lastOn', ago(r.to), ymd(r.to)))) + ' · ' + sysHtml(r.lastSys) + (r.fights && r.fights.all >= 0.1 ? ' · ' + esc(T('opi.bigAll', pct(r.fights.all))) : '') + '</div>' : '') + altHead(r) + '</div>' +
      gradeHtml(r) + gemHtml(r) + (r.brief ? '' : '<div class="opi-duels">' + duel(T('opi.du.ships'), r.totals.kd, r.totals.kl, fmtN) + duel(T('opi.du.isk'), r.totals.iskD, r.totals.iskL, isk) + '</div>') + '</header>';
  }
  // owner: the names of the likely alts at the top, not only in their section below (as there: the likely ones first)
  var ALT_HEAD = 6, ALT_LIST = 14;
  function altHead(r) {
    var p = r.kind === 'character' && r.mbx && r.mbx.player, alts = p ? p.chars.filter(function (id) { return id !== r.id; }) : [];
    var sure = {}, gone = r.gone || 0;   // gone: alts left out of a shared summary
    if (r.kind === 'character' && r.mbx && r.mbx.alts) { alts = r.mbx.alts.map(function (x) { sure[x.id] = x.level; return x.id; }); }
    if (!alts.length) return '';
    // "alts" only when it is known who the main is; else characters of the same player
    var main = mainId(r), up = alts.indexOf(main) >= 0, tag = function (k) { return '<span class="opi-tag">' + esc(T(k)) + '</span> '; };
    var who = function (id) { return zkA('character', id, nameOf(r, id)) + (sure[id] === 'maybe' ? ' (' + esc(T('opi.alv.maybe')) + ')' : ''); };
    if (up) alts = alts.filter(function (x) { return x !== main; });
    return '<div class="opi-sub opi-althead">' + (up ? tag('opi.mainHead') + who(main) + (alts.length ? ' ' : '') : '') +
      (alts.length ? tag(main ? 'opi.altHead' : 'opi.sameHead') + alts.slice(0, ALT_HEAD).map(who).join(', ') : '') +
      (alts.length + gone > ALT_HEAD ? ' ' + esc(T('opi.altMore', fmtN(alts.length + gone - Math.min(ALT_HEAD, alts.length)))) : '') + '</div>';
  }
  // the header box: the risk level out of 10 for a pilot (owner: it replaces the old skill grade), else the old grade
  function gradeHtml(r) {
    var k = r.risk, s = r.skill;
    if (k) return '<div class="opi-grade opi-rb' + k.band + '" title="' + esc(T('opi.riskHelp')) + '"><b>' + k.level + '<small>/10</small></b><span>' + esc(T('opi.riskHead', T('opi.rb' + k.band))) + '</span></div>';
    return '<div class="opi-grade opi-t' + s.tier + '"><b>' + esc(T('opi.tier' + s.tier)) + '</b>' + (s.tier ? '<span>' + esc(T('opi.score', s.score)) + '</span>' : '') + '</div>';
  }
  // the risk estimate: level, the chance to win and to lose a small fight (won: a kill and no ship lost; lost: a ship
  // and no kill; both: a trade, half a win), how reliable it is and how far off it was in testing
  function riskHtml(r) {
    var k = r.risk;
    if (!k) return '';
    var why = k.why.map(function (x) { return T('opi.rw.' + x.k) + (x.up ? ' ↑' : ' ↓'); }), title = T('opi.risk', k.level, T('opi.rb' + k.band)), cells = '';
    for (var i = 1; i <= 10; i++) cells += '<i class="' + (i <= k.level ? 'on' : '') + '"></i>';
    return '<div class="opi-risk opi-rb' + k.band + '"><div class="opi-risk-h"><b>' + esc(title) + '</b>' +
      '<span class="opi-rel opi-rel-' + k.rel + '">' + esc(T('opi.rel', T('opi.rel.' + k.rel))) + '</span></div>' +
      '<div class="opi-steps" role="img" aria-label="' + esc(title) + '">' + cells + '</div>' +
      '<p>' + ink(T('opi.riskP', hue('g', pct(k.p)), hue('r', pct(1 - k.p)))) + '</p>' + wlBar(Math.round(k.p * 100), 0, Math.round((1 - k.p) * 100)) +
      '<p class="note">' + ink(T('opi.riskRec', hue(k.w ? 'g' : 'm', fmtN(k.w)), hue('m', fmtN(k.x)), hue(k.lo ? 'r' : 'm', fmtN(k.lo))) + (why.length ? ' · ' + T('opi.riskWhy', why.join(', ')) : '')) + '</p></div>';
  }
  // a pilot with a risk estimate gets the risk card, with the all-time record below it (no points: the old grade is
  // gone); without one (groups, or the module missing) the old skill grade as before
  function skillHtml(r) {
    var s = r.skill, k = r.risk;
    var h = k ? riskHtml(r) + '<div class="fac-sub">' + esc(T('opi.evid')) + '</div>' :
      s.tier ? '<div class="opi-meter" role="img" aria-label="' + esc(T('opi.score', s.score)) + '"><i style="left:' + s.score + '%"></i></div>' : '<p class="note">' + esc(T('opi.lowData', fmtN(s.n))) + '</p>';
    // kills against losses as a bar; the rest, and a report kept from before 5.3.0, as text
    var t = r.totals || {}, two = function (x) {
      return x.k === 'sg' ? duel('', x.v[1], x.v[2], fmtN) : x.k === 'solo' && x.v[2] != null ? duel('', x.v[0], x.v[2], fmtN) : x.k === 'exp' ? duel('', x.v[0], x.v[1], fmtN) : x.k === 'isk' && t.iskD + t.iskL > 0 ? duel('', t.iskD, t.iskL, isk) : '';
    }, name = { sg: 'opi.f.sg', solo: 'opi.du.solo', exp: 'opi.du.ships', isk: 'opi.du.isk' };
    h += '<ul class="opi-ev' + (k ? ' opi-ev2' : '') + '">' + s.f.map(function (x) {
      var d = two(x);
      if (d) return '<li class="opi-ev-d"><span>' + esc(T(name[x.k])) + '</span><b>' + esc(x.k === 'isk' ? x.v[0] + '%' : 'K/L ' + (x.k === 'sg' ? x.v[0] : x.k === 'solo' ? x.v[1] : ratio(x.v[0] / Math.max(1, x.v[1])))) + '</b>' + (k ? '' : '<span class="num">' + x.p + '/' + x.m + '</span>') + d + '</li>';
      return '<li><span>' + esc(T('opi.f.' + x.k)) + '</span><b>' + ink(T.apply(null, ['opi.v.' + x.k].concat(x.v.map(function (v, i) { var t = typeof v === 'number' ? fmtN(v) : v, at = i - (x.k === 'sg' ? 1 : x.k === 'exp' ? 0 : 9); return at === 0 ? hue('g', t) : at === 1 ? hue('r', t) : t; })))) + '</b>' + (k ? '' : '<span class="num">' + x.p + '/' + x.m + '</span>') + '</li>';
    }).join('') + '</ul>';
    var more = [];
    if (s.danger != null) more.push(T('opi.danger', s.danger));
    if (s.gang) more.push(T('opi.avgGang', s.gang));
    if (more.length) h += '<p class="note">' + esc(more.join(' · ')) + '</p>';
    if (r.gk && r.gk[0]) h += '<p class="note">' + esc(T('opi.gk.kill', pct(r.gk[0]))) + '</p>';
    if (r.gk && r.gk[1]) h += '<p class="note">' + esc(T('opi.gk.loss', fmtN(r.gk[1]), pct(r.gk[2]))) + '</p>';
    return sec(k ? 'risk' : 'skill', h, false, [k && T('opi.riskHelp'), k && T('opi.relWhy', fmtN(k.w + k.x + k.lo), r.to ? ago(r.to) : '—') + ' · ' + T('opi.riskNote', Math.round(k.err * 100)), T('opi.gradeNote')]);
  }
  function hoursHtml(r) {
    var H = r.hours;
    if (!H) return sec('hours', none(), true);
    var m = Math.max.apply(null, H.byH), cells = Math.max.apply(null, H.grid.map(function (row) { return Math.max.apply(null, row); })) || 1;
    var h = '<p class="opi-peak">' + esc(T('opi.peak', hours3(H.peak), T('opi.eve'), pct(H.share))) + '</p>', help = [];
    h = h.replace('opi-peak', 'opi-lead');
    if (r.fights && r.fights.hours) help.push(T('opi.byFights', fmtN(r.fights.wide || r.fights.n)));
    // in the research test, peak hours read from under 10 killmails held about as often as a guess did
    if (r.n && r.n < HOURS_MIN) help.push(T('opi.hoursFew', fmtN(r.n)));
    h += '<div class="opi-day">' + H.byH.map(function (v, i) {
      var on = (i - H.peak + 24) % 24 < 3;
      return '<i class="' + (on ? 'on' : '') + '" style="height:' + Math.max(3, Math.round(v / (m || 1) * 100)) + '%" title="' + esc(hour(i) + ' · ' + fmtN(v)) + '"></i>';
    }).join('') + '</div><div class="opi-axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>';
    h += '<div class="opi-heat" role="img" aria-label="' + esc(T('opi.heat')) + '">' + H.grid.map(function (row, d) {
      return '<span class="opi-wd">' + esc(weekday(d)) + '</span>' + row.map(function (v) {
        var a = v ? Math.round(15 + v / cells * 85) : 0;
        return '<i style="background:' + (a ? 'color-mix(in srgb, var(--data) ' + a + '%, var(--line-soft))' : 'var(--line-soft)') + '"></i>';
      }).join('');
    }).join('') + '</div>';
    h += '<p class="note">' + esc(T('opi.days', H.top.map(weekday).join(', '))) + '</p>';
    var tz = r.tz.filter(function (x) { return x[1]; }), tt = sum(tz.map(function (x) { return x[1]; }));
    if (tt) help.push(T('opi.tzs') + ' ' + tz.sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return x[0] + ' ' + pct(x[1] / tt); }).join(' · '));
    return sec('hours', h, false, help);
  }
  function styleHtml(r, ships) {
    var h = r.styles.length ? '<div class="opi-tags">' + r.styles.map(function (x) { return '<span class="opi-tag">' + esc(T('opi.st.' + x[0])) + ' <b>' + pct(x[1]) + '</b></span>'; }).join('') + '</div>' : '';
    if (r.mil) h += '<p class="note">' + esc(T('opi.mil', T('opi.mil.' + r.mil[0]), fmtN(r.mil[2]), fmtN(r.mil[1]), fmtN(r.mil[3]))) + '</p>';
    var g = r.gang, gt = sum(g), F = r.fights || {}, help = [], sz = r.ins && r.ins.next && r.ins.next.size, r0 = r.duet && r.duet.roles && r.duet.roles.shares[0];
    if (sz && r0) h = lead(esc(T('opi.ld.style', T('opi.r.' + r0.role), pct(r0.share), T('opi.sz' + sz.indexOf(Math.max.apply(null, sz)))))) + h;
    if (gt) h += '<div class="fac-sub">' + esc(F.by ? T('opi.gangF', fmtN(F.wideK || F.kf)) : T('opi.gang')) + '</div>' + rows(g.map(function (v, i) { return [i, v]; }), function (x) { return esc(x[0] ? GANG_TXT[x[0]] : T('opi.solo1')); });
    // how much of what was read are kills in big battles, and only tags: a fact the reader can weigh
    if (r.kind === 'character' && F.big && F.big / (r.kills || 1) >= 0.1) help.push(T('opi.bigNote', fmtN(r.kills), fmtN(F.big), pct(F.big / r.kills), fmtN(F.tag)));
    if (r.styles.some(function (x) { return x[0] === 'awox'; })) help.push(T('opi.ownNote'));
    var sp = r.space.filter(function (x) { return x[1]; });
    if (sp.length) h += '<div class="fac-sub">' + esc(T(F.by ? 'opi.spaceF' : 'opi.space')) + '</div>' + rows(sp.sort(function (a, b) { return b[1] - a[1]; }), function (x) { return esc(T('opi.sp.' + x[0])); });
    var dr = r.duet && r.duet.roles;
    if (dr && dr.shares.length) {
      var rtst = r.duet.roleTest || {};
      help.push(T('opi.rolesTest', fmtN(dr.ownFit), rtst.hullPilot ? pct(rtst.hullPilot.acc) : '—', rtst.static ? pct(rtst.static.acc) : '—'));
      h += '<div class="fac-sub">' + esc(T('opi.rolesAi', fmtN(dr.sorties))) + ' <span class="opi-tag opi-ai">' + esc(T('opi.ai')) + '</span></div><div class="opi-tags">' +
        dr.shares.slice(0, 6).map(function (x) { return '<span class="opi-tag">' + esc(T('opi.r.' + x.role)) + ' <b>' + pct(x.share) + '</b></span>'; }).join('') + '</div>';
    } else if (r.roles.length) {
      var rt = sum(r.roles.map(function (x) { return x[1]; }));
      h += '<div class="fac-sub">' + esc(T('opi.roles', fmtN(F.wideK || F.kf || 0))) + '</div><div class="opi-tags">' + r.roles.map(function (x) { return '<span class="opi-tag">' + esc(T('opi.r.' + x[0])) + ' <b>' + pct(x[1] / rt) + '</b></span>'; }).join('') + '</div>';
    }
    var mk = r.kind === 'character' ? markRows(r) : '';
    if (mk) { h += '<div class="fac-sub">' + esc(T('opi.mk.t')) + '</div><ul class="opi-mks">' + mk + '</ul>'; help.push(T('opi.mk.note')); }
    var pv = r.duet && r.duet.pve, PV = root.WCCombat && root.WCCombat.PVE;
    if (pv && PV && PVE_KINDS.some(function (k) { return pv[k]; })) {
      ['rat', 'ded', 'mis', 'aby', 'explo', 'mine'].forEach(function (k) {
        var y = pv[k]; if (!y) return;
        h += '<div class="fac-sub">' + esc(T('opi.pv.' + k + 'L', fmtN(y.n), PV.days)) + (!FIRM[k] ? ' <span class="opi-tag opi-guess">' + esc(T('opi.est')) + '</span>' : '') + '</div><div class="opi-tags">' +
          y.hulls.slice(0, 5).map(function (x) { return '<span class="opi-tag">' + esc(shipName(ships, x[0])) + ' <b>' + fmtN(x[1]) + '</b></span>'; }).join('') + '</div><p class="note">' + (y.by || []).map(function (n, i) { return n ? esc(T('opi.pv.by.' + k + i, fmtN(n))) + ' · ' : ''; }).join('') +
          esc(T('opi.pv.last', dayS(new Date(y.last * 1000).toISOString()))) + (y.sys ? ' · ' + sysHtml(y.sys) : '') + '</p>';
      });
      if (pv.ded || pv.mis) help.push(T('opi.pv.site', PV.days, PV.site, fmtN(PV.siteTested), PV.ahead, pct1(PV.ded.marked), pct1(PV.ded.base), pct1(PV.mis.marked), pct1(PV.mis.base)));
      if (pv.aby || pv.explo) help.push(T('opi.pv.run', PV.days, PV.site, fmtN(PV.runTested), PV.ahead, pct1(PV.aby.marked), pct1(PV.aby.base), pct1(PV.explo.marked), pct1(PV.explo.base)));
      if (pv.rat || pv.mine) help.push(T('opi.pv.note', PV.days, PV.mark, fmtN(PV.tested), PV.ahead, pct(PV.rat.marked), pct(PV.rat.base), pct(PV.mine.marked), pct(PV.mine.base)));
    }
    if (r.fc) h += '<p class="opi-hint">' + esc(T('opi.fc')) + '</p>';
    return sec('style', h || none(), !h, help);
  }
  function shipList(list, ships, fmt) {
    return '<ul class="opi-ships">' + list.map(function (x) { return '<li>' + icon(x[0], 24) + '<span>' + esc(shipName(ships, x[0])) + '</span><span class="num">' + (fmt || fmtN)(x[1]) + '</span></li>'; }).join('') + '</ul>';
  }
  // Two amounts against each other on one bar, green from the left and red from the right (owner, 2026-12-23: "킬 로스 격파
  // 손실 저거를 좀 가시성 있게 ... 젯킬보면 좌우 그래프로"). name: said above the bar, or '' beside a label of its own
  function duel(name, a, b, fmt) {
    var n = a + b, p = n ? a / n : 0, l = fmt(a), r = fmt(b);
    return '<div class="opi-duel' + (name ? '' : ' opi-duel-s') + '">' + (name ? '<div class="opi-du-h"><span>' + esc(name) + '</span><b>' + (n ? pct(p) : '—') + '</b></div>' : '') +
      '<div class="opi-du-r"><b class="opi-c opi-c-' + (a ? 'g' : 'm') + '">' + esc(l) + '</b><span class="opi-du-b" aria-hidden="true">' + (n ? (a ? '<i class="w" style="flex-grow:' + Math.max(0.02, p).toFixed(3) + '"></i>' : '') + (b ? '<i class="l" style="flex-grow:' + Math.max(0.02, 1 - p).toFixed(3) + '"></i>' : '') : '') + '</span><b class="opi-c opi-c-' + (b ? 'r' : 'm') + '">' + esc(r) + '</b></div></div>';
  }
  // hulls by sorties (one trip in one hull, app/opcombat.js), once the deeper read has run
  var MAIN_HULL = 0.2;
  function sortieHtml(r, ships) {
    var d = r.duet, so = d && d.sortie;
    if (!so || !so.hulls.length) return '';
    // the hull of most sorties when it stands out; else that none does
    var a = so.hulls.slice().sort(function (p, q) { return q.sorties - p.sorties; })[0], one = a.sorties / so.n >= MAIN_HULL;
    return lead(one ? icon(a.hull, 20) + esc(T('opi.ld.ships', shipName(ships, a.hull), pct(a.sorties / so.n))) : esc(T('opi.ld.shipsNo', fmtN(so.n)))) + '<div class="fac-sub">' + esc(T('opi.sortieHead')) + '</div><ul class="opi-ships opi-so">' + so.hulls.map(function (x) {
      return '<li>' + icon(x.hull, 24) + '<span>' + esc(shipName(ships, x.hull)) + '</span><span class="num">' + esc(T('opi.sortieRow', fmtN(x.sorties), fmtN(x.small), ymd(x.last * 1000))) + '</span></li>';
    }).join('') + '</ul>';
  }
  // What the records mean, ahead of the records (app/opinsight.js and the sortie model of app/opcombat.js): what the next
  // fight with this pilot looks like, how likely the things worth knowing are beside the average pilot, and what sets
  // them apart. All of it was tested on later fights; the tests are behind the "?".
  function crewHtml(r) {
    var w = r.crew;
    return !w ? '' : '<div class="opi-crew"><span>' + ink(T('opi.crew.a', hue('n', fmtN(w.alts)))) + ' <span class="opi-tag opi-guess">' + esc(T('opi.est')) + '</span></span><span class="opi-ts">' +
      ink(T('opi.crew.n', fmtN(w.n), fmtN(w.w)) + ' · ' + T('opi.crew.p', hue('n', fmtN(w.people)))) + '</span></div>';
  }
  // what the later slides count, one line each, under the forecast (owner, 2026-12-22: the boxes of the first slide were
  // bigger than their content; put more of the report there in short form). Records, not forecasts, so under their own
  // name; the values are the ones those slides show
  function factsHtml(r, ships) {
    var d = r.duet || {}, l = [], add = function (k, v) { if (v) l.push('<li><span class="opi-tn">' + esc(T(k)) + '</span><span>' + v + '</span></li>'); };
    var list = function (a) { return a.join('<i class="opi-dot"> · </i>'); }, hull = function (ty, more) { return '<span class="opi-fh">' + icon(ty, 18) + esc(shipName(ships, ty)) + (more ? ' <em>' + more + '</em>' : '') + '</span>'; };
    var so = d.sortie && d.sortie.hulls.length ? d.sortie : null;
    add('opi.gl.ships', list(so ? so.hulls.slice().sort(function (p, q) { return q.sorties - p.sorties; }).slice(0, 3).map(function (x) { return hull(x.hull, pct(x.sorties / so.n)); }) :
      (r.flown || []).slice(0, 3).map(function (x) { return hull(x[0]); })));
    var lost = (r.events || []).filter(function (e) { return e.loss; })[0];
    add('opi.gl.lost', lost ? '<a class="zk" href="' + ZK + '/kill/' + (+lost.km) + '/" target="_blank" rel="noopener">' + hull(lost.ship) + '</a> <span class="note">' + esc(ago(lost.t) + ' · ' + isk(lost.isk)) + '</span>' : '');
    var ro = d.roles && d.roles.shares.length ? d.roles.shares.map(function (x) { return [x.role, x.share]; }) : (function (a) { var n = sum(a.map(function (x) { return x[1]; })); return a.map(function (x) { return [x[0], x[1] / n]; }); })(r.roles || []);
    add('opi.gl.role', list(ro.filter(function (x) { return x[0] !== 'other' && x[1] >= 0.05; }).slice(0, 3).map(function (x) { return esc(T('opi.r.' + x[0])) + ' <em>' + pct(x[1]) + '</em>'; })));
    if (d.cap && d.cap.capital) add('opi.s.cap', esc(T('opi.capHead', d.cap.score100, kindName(ships, d.cap.mainKind))));
    var w = r.week || {};
    if (w.kills) add(w.split ? 'opi.gl.week' : 'opi.gl.weekAll', w.split ? duel('', w.split[0], w.split[1], fmtN) : esc(fmtN(w.kills)));
    add('opi.gl.day', r.hours && r.hours.top.length ? esc(r.hours.top.map(weekday).join(', ')) : '');
    add('opi.gl.sys', list((r.systems || []).slice(0, 2).map(function (x) { return sysHtml(x[0]) + ' <em>' + fmtN(x[1]) + '</em>'; })));
    if (d.home) add('opi.home' + lordOf(d.home.h), sysHtml(d.home.sys));
    var sg = ((r.skill && r.skill.f) || []).filter(function (x) { return x.k === 'sg'; })[0];
    if (sg && sg.v[1] + sg.v[2]) add('opi.f.sg', duel('', sg.v[1], sg.v[2], fmtN));
    return l.length < 2 && !r.crew ? '' : '<div class="opi-tile opi-facts"><span class="opi-tn">' + esc(T('opi.gl.t')) + '</span><ul>' + l.join('') + '</ul>' + crewHtml(r) + '</div>';
  }
  function insightHtml(r, ships) {
    var I = root.WCInsight, x = r.ins, N = r.duet && r.duet.next, help = [], h = '';
    if (!I) x = null;   // the sortie model stands on its own
    var come = r.kind === 'character' ? comesHtml(r, ships) : '', apart = r.kind === 'character' ? apartHtml(r, ships) : '';
    if (r.kind !== 'character' || !(x || N || come || apart)) return '';
    var tile = function (cls, name, big, sub) { return '<div class="opi-tile ' + cls + '"><span class="opi-tn">' + esc(name) + '</span><b>' + big + '</b><span class="opi-ts">' + sub + '</span></div>'; };
    // the next sortie: ship, time, region, each with how often the top pick is right for pilots this regular
    var pick = function (key, m, label, min) {
      if (!m || !m.top.length) return '';
      var rest = m.top.slice(1, 3).map(function (y) { return label(y, 1); });
      if (m.chance < min) return tile('opi-dim', key ? T(key) : T('opi.nextTime') + ' (' + T('opi.eve') + ')', esc(T('opi.in.unsure')), m.top.slice(0, 3).map(function (y) { return label(y, 1); }).join(', '));
      return tile('', key ? T(key) : T('opi.nextTime') + ' (' + T('opi.eve') + ')', label(m.top[0]), '<em>' + pct(m.chance) + '</em>' + (rest.length ? ' · ' + T('opi.in.alt', rest.join(', ')) : ''));
    };
    var here = placeOn(), at = here && nextAt(r, r.id, ships);
    h += placeHtml(r) + come + apart;
    if (come || apart) help.push(T('opi.come.note'));
    if (apart) help.push(T('opi.come.apartN', pct(COME_MIN)));
    if (r.hist) help.push(T('opi.pl.note'));
    var t = '';
    if (N || at) {
      if (at && !at.top.length) t += tile('opi-dim', T('opi.nextShip'), esc(T('opi.in.unsure')), esc(T('opi.pl.big')));
      else t += pick('opi.nextShip', at || (N && N.hull), function (y, small) { return (small ? '' : icon(+y.key, 24)) + esc(shipName(ships, +y.key)); }, NEXT_MIN.hull);
      if (N) t += pick(null, N.block, function (y) { return esc(hours3(+y.key * 3)); }, NEXT_MIN.block);
      if (here) t += reachTiles(r, tile);   // the place is given: the region is no question
      else t += pick('opi.nextRegion', N.region, function (y) { return esc(y.key.slice(0, 2) === 'wh' ? T('opi.whCls', y.key.slice(2)) : (r.names['r' + y.key] || y.key)); }, NEXT_MIN.region);
    }
    var nx = x && x.next, M = I && I.MIX, wide = '', facts = factsHtml(r, ships);
    if (nx) {
      var i = nx.size.indexOf(Math.max.apply(null, nx.size));
      wide = '<div class="opi-tile opi-wide"><span class="opi-tn">' + esc(T('opi.in.size')) + '</span><b>' + esc(T('opi.sz' + i)) + ' <span class="opi-ts"><em>' + pct(nx.size[i]) + '</em> · ' + esc(T('opi.in.avg', pct(M.size.base[i]))) + '</span></b>' +
        '<div class="opi-stack" role="img" aria-label="' + esc(nx.size.map(function (p, k) { return T('opi.sz' + k) + ' ' + pct(p); }).join(', ')) + '">' + nx.size.map(function (p, k) { return '<i class="z' + k + (k === i ? ' on' : '') + '" style="flex-grow:' + Math.max(1, Math.round(p * 100)) + '" title="' + esc(T('opi.sz' + k) + ' ' + pct(p)) + '"></i>'; }).join('') + '</div>' +
        '<div class="opi-stack-k">' + nx.size.map(function (p, k) { return '<span class="z' + k + '">' + esc(T('opi.sz' + k)) + ' ' + pct(p) + '</span>'; }).join('') + '</div></div>';
      if (r.crew) help.push(T('opi.crew.note'));
    }
    if (t || wide) h += '<div class="fac-sub">' + esc(T(here ? 'opi.pl.next' : 'opi.in.next')) + '</div><div class="opi-tiles">' + t + wide + '</div>';
    h += facts;
    // chances beside the average pilot: the mark on the bar is the average. One scale for a whole list, so that the
    // bars can be compared with each other.
    var oddsList = function (list) {
      list = list.filter(function (y) { return y[1] != null; });
      var max = Math.min(1, 1.05 * Math.max.apply(null, list.map(function (y) { return Math.max(y[1], y[2]); }).concat([0.2])));
      return list.length ? '<ul class="opi-odds">' + list.map(function (y) { return odds(y[0], y[1], y[2], max); }).join('') + '</ul>' : '';
    };
    var odds = function (name, p, avg, max) {
      var k = p / avg;
      return '<li class="' + (k >= 1.5 ? 'hi' : k <= 0.67 ? 'lo' : '') + '"><span>' + esc(name) + '</span><b>' + pct(p) + '</b><span class="opi-odd"><i style="width:' + Math.max(0.5, Math.min(100, p / max * 100)).toFixed(1) + '%"></i><u style="left:' + Math.min(100, avg / max * 100).toFixed(1) + '%"></u></span>' +
        '<span class="note">' + esc(T('opi.in.avg', pct(avg)) + ' · ' + (pct(p) === pct(avg) ? T('opi.in.even') : k >= 1.15 ? T('opi.in.x', k >= 9.5 ? fmtN(Math.round(k)) : k.toFixed(1)) : k <= 0.87 ? T('opi.in.below') : T('opi.in.even'))) + '</span></li>';
    };
    var o = [];
    if (x) o.push([T('opi.in.h24'), x.h24, I.WHEN.h24.base], [T('opi.in.h3'), x.h3, I.WHEN.h3.base]);
    if (nx) o.push([T('opi.in.grow'), nx.grow && nx.grow[1], M.grow.base[1]], [T('opi.in.cap'), nx.cap[1], M.cap.base[1]], [T('opi.in.blops'), nx.blops[1], M.blops.base[1]]);
    // another ship lost while ratting or mining, shown from the second such loss: that is twice the average or more
    var pv = (r.duet && r.duet.pve) || {}, PV = root.WCCombat && root.WCCombat.PVE;
    if (PV) ['rat', 'mine'].forEach(function (k) { if (pv[k] && pv[k].n >= 2) o.push([T('opi.pv.' + k, PV.ahead), pv[k].p, PV[k].base]); });
    o = oddsList(o);
    var tr = x && x.traits, c2 = '';
    if (o) c2 += '<div><div class="fac-sub">' + esc(T('opi.in.odds')) + '</div>' + o + '</div>';
    if (nx) {
      var py = I.PREY.map(function (k, j) { return [k, nx.prey[j], M.prey.base[j]]; }).filter(function (y) { return y[1] >= 0.05; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
      c2 += '<div><div class="fac-sub">' + esc(T('opi.in.prey')) + '</div>' + oddsList(py.map(function (y) { return [T('opi.py.' + y[0]), y[1], y[2]]; })) + '</div>';
    }
    if (tr) {
      var val = function (y) {
        return y.k === 'busy' ? T('opi.tv.busy', y.v.toFixed(1), y.avg.toFixed(1)) : y.k === 'hulls' ? T('opi.tv.hulls', fmtN(y.v)) :
          (y.k === 'home' ? '\u0001 · ' : y.k === 'clock' ? hours3(y.x) + ' · ' : '') + T('opi.tv', pct(y.v), pct(y.avg));
      };
      c2 += '<div><div class="fac-sub">' + esc(T('opi.in.traits')) + '</div>' + (tr.list.length ? '<ul class="opi-traits">' + tr.list.map(function (y) {
        return '<li><span class="opi-top-n t' + y.top + '">' + esc(T('opi.in.top', y.top)) + '</span><b>' + esc(T('opi.tr.' + y.k)) + '</b><span class="note">' + esc(val(y)).replace('\u0001', y.k === 'home' ? sysHtml(y.x) : '') + '</span></li>';
      }).join('') + '</ul>' : '<p class="note">' + esc(T(tr.n < 10 ? 'opi.in.few' : 'opi.in.none', fmtN(tr.n))) + '</p>') + '</div>';
    }
    if (c2) h += '<div class="opi-cols">' + c2 + '</div>';
    if (!h) return '';
    if (nx || tr) help.push(T('opi.in.asof', stamp(r.at)), T('opi.in.note', fmtN(I.TESTED), dayS(I.CUT), fmtN(I.ACTIVE)));
    if (N && N.test) {   // not in a shared summary
      var q = N.test || {}, a = function (f, k) { return q[f] && q[f][k] ? [pct(q[f][k].model), pct(q[f][k].sortieRule)] : ['—', '—']; };
      var hu = a('hull', 'top1'), re = a('region', 'top1'), bl = a('block', 'top1');
      help.push(T('opi.nextTest', dayS(N.split), fmtN((q.hull && q.hull.sorties) || 0), hu[0], hu[1], re[0], re[1], bl[0], bl[1]));
      help.push(T('opi.nextNote', fmtN(N.killmails || 0), fmtN((q.hull && q.hull.pilotsFit) || 0), dayS(N.fit), dayS(N.split), fmtN((q.hull && q.hull.pilots) || 0)));
    }
    return sec('insight', h, false, help);
  }
  function shipsHtml(r, ships) {
    var so = sortieHtml(r, ships), h = so;
    if (so) { /* sorties replace the per-kill hull lists */ } else if (r.flown.length) h += '<div class="fac-sub">' + esc(T(r.kind === 'character' ? 'opi.flown' : 'opi.flownG')) + '</div>' + shipList(r.flown, ships);
    if (!so && r.fleetFlown && r.fleetFlown.length) h += '<div class="fac-sub">' + esc(T(r.kind === 'character' ? 'opi.fleetFlown' : 'opi.fleetFlownG')) + '</div>' + shipList(r.fleetFlown, ships);
    // zKillboard's all-time list counts killmails, so a big fleet's hull leads it: only when few sorties were read
    if (r.allTime.length && !(so && r.duet.sortie.n >= MIN_FIGHTS)) h += '<div class="fac-sub">' + esc(T('opi.allTime')) + '</div>' + shipList(r.allTime, ships);
    if (r.lost.length) h += '<div class="fac-sub">' + esc(T('opi.lost')) + '</div>' + shipList(r.lost, ships);
    return sec('ships', h || none(), !h, [so && T('opi.sortieNote', fmtN(r.duet.sortie.n), ymd(r.duet.sortie.from * 1000))]);
  }
  function rich(r) { return !!r.grp && r.grp.lv !== 0; }   // a group's report of Ruby or Obsidian
  function withHtml(r) {
    var h = '', kf = (r.fights || {}).kf || 0, c0 = r.withC[0];
    if (r.kind === 'character' && c0 && kf >= MIN_FIGHTS) h = lead(face(c0[0]) + T('opi.ld.with', '\u0001', esc(pct(c0[1] / kf))).replace('\u0001', zkA('character', c0[0], nameOf(r, c0[0]))));
    if (r.withC.length && !rich(r)) h += '<div class="fac-sub">' + esc(T(r.kind === 'character' ? 'opi.withC' : 'opi.members2')) + '</div>' +
      rows(r.withC, function (x) { return '<img class="opi-ic" src="https://images.evetech.net/characters/' + (+x[0]) + '/portrait?size=32" width="18" height="18" alt="" loading="lazy">' + zkA('character', x[0], nameOf(r, x[0])); });
    if (r.withG.length) h += '<div class="fac-sub">' + esc(T(r.kind === 'character' ? 'opi.withG' : 'opi.allies')) + '</div>' +
      rows(r.withG.slice(0, WITH_G), function (x) { return gLink(r, x[0]); });
    if (!h) return sec('with', none(), true);
    return sec('with', h, false, [T('opi.withNote', fmtN((r.fights || {}).wideK || kf)), r.kind === 'character' && T('opi.withTest', pct(WITH_TEST[1]), pct(WITH_TEST[0]))]);
  }
  function fleetHtml(r, ships) {
    var F = r.fleet;
    if (rich(r) && r.grp.docs.length) return '';   // the doctrine cards say it, of the group's own pilots; Silver has two of them and keeps this one
    if (!r.kills) return sec('fleet', none(), true);
    var kf = fmtN((r.fights || {}).wideK || (r.fights || {}).kf || 0);
    var l = S.c.nameLang ? S.c.nameLang() : S.c.lang();
    var h = lead(esc(T('opi.fleetSize', fmtN(F.med), fmtN(F.max), kf)));
    h += '<div class="fac-sub">' + esc(T('opi.classes')) + '</div>' + rows(F.cls.map(function (x) { return [x[0], x[1]]; }), function (x) { return esc(className(ships, x[0], l)); }, F.cls.length ? F.cls[0][1] : 1, pct);
    h += '<div class="fac-sub">' + esc(T('opi.doctrine')) + '</div>' + shipList(F.types, ships, pct);
    return sec('fleet', h, false, [T('opi.fleetNote', kf)]);
  }
  // hull classes by the client's names, except stealth bombers, which Korean pilots call 바머 (owner)
  function className(ships, g, l) { return (g === 834 && l === 'ko' ? S.c.t('opi.r.bomber') : ships.groupName(g, l)) || T('opi.r.other'); }
  function recentHtml(r, ships) {
    var h = '', tr = r.ins && r.ins.trend;
    if (tr && tr.now + tr.was >= 5) {
      var dir = tr.now >= tr.was * 1.3 + 1 ? 'up' : tr.now * 1.3 + 1 <= tr.was ? 'down' : 'flat';
      h = lead('<span>' + ink(T('opi.ld.recent', fmtN(tr.now), fmtN(tr.was), (dir === 'up' ? '▲ ' : dir === 'down' ? '▼ ' : '') + T('opi.dir.' + dir))) + '</span>');
    }
    if (r.week.kills) h += '<p class="opi-peak">' + ink([r.week.split ? T('opi.week', hue('g', fmtN(r.week.split[0])), hue('r', fmtN(r.week.split[1]))) : T('opi.weekAll', fmtN(r.week.kills))].concat(r.week.ships ? T('opi.weekShips', fmtN(r.week.ships)) : [], r.week.systems ? T('opi.weekSys', fmtN(r.week.systems)) : []).join(' · ')) + '</p>';
    if (r.months.length) {
      var m = Math.max.apply(null, r.months.map(function (x) { return x[1] + x[2]; }).concat([1]));
      h += '<div class="fac-sub">' + esc(T('opi.months')) + '</div><ul class="opi-rows">' + r.months.map(function (x) {
        return '<li><span class="opi-k">' + esc(monthS(x[0])) + '</span><span class="opi-bar opi-kl"><i style="width:' + Math.round(x[1] / m * 100) + '%"></i><i class="l" style="width:' + Math.round(x[2] / m * 100) + '%"></i></span><span class="num">' + ink(hue(x[1] ? 'g' : 'm', fmtN(x[1])) + ' / ' + hue(x[2] ? 'r' : 'm', fmtN(x[2]))) + '</span></li>';
      }).join('') + '</ul>';
    }
    if (r.events.length) h += '<div class="fac-sub">' + esc(T('opi.events')) + '</div><ul class="opi-ev opi-km">' + r.events.map(function (e) {
      var ty = e.loss ? e.ship : e.vs;
      return '<li><span class="opi-kind ' + (e.loss ? 'l' : 'k') + '">' + esc(T(e.loss ? 'opi.loss' : 'opi.kill')) + '</span>' +
        '<a class="zk" href="' + ZK + '/kill/' + (+e.km) + '/" target="_blank" rel="noopener">' + icon(ty, 20) + esc(shipName(ships, ty)) + '</a>' +
        '<span class="note">' + sysHtml(e.sys) + ' · ' + esc(T('opi.lastOn', ago(e.t), ymd(e.t))) + ' · ' + esc(isk(e.isk)) + (e.loss ? '' : ' · ' + esc(T('opi.with', fmtN(e.n)))) + (e.k + e.l > 1 ? ' · ' + ink(T('opi.fightKL', hue(e.k ? 'g' : 'm', fmtN(e.k)), hue(e.l ? 'r' : 'm', fmtN(e.l)))) : '') + '</span></li>';
    }).join('') + '</ul>';
    if (r.systems.length) h += '<div class="fac-sub">' + esc(T('opi.systems')) + '</div><p>' + r.systems.map(function (x) { return sysHtml(x[0]) + ' <span class="note">' + fmtN(x[1]) + '</span>'; }).join(' · ') + '</p>';
    return sec('recent', h || none(), !h);
  }
  function whyTags(w) {
    var t = [];
    if (w.madeTogether >= 30) t.push(T('opi.why.made'));
    if (w.diedTogether) t.push(T('opi.why.died'));
    if (w.manyDays) t.push(T('opi.why.days'));
    if (w.joinedTogether >= 30) t.push(T('opi.why.joined'));
    if (w.sameFace >= 30) t.push(T('opi.why.face'));
    return t.length ? '<div class="opi-tags">' + t.map(function (x) { return '<span class="opi-tag">' + esc(x) + '</span>'; }).join('') + '</div>' : '';
  }
  function kmLink(km, text) { return '<a class="zk" href="' + ZK + '/kill/' + (+km) + '/" target="_blank" rel="noopener">' + esc(text) + '</a>'; }
  // a date with its year in the page's time zone, for anything a reader may check later
  function ymd(ms) { return ms ? dayS(new Date(ms).toISOString()) : ''; }
  // the same with the time of day
  function stamp(ms) { return ms ? fmtDate(ms, { dateStyle: DATE[S.c.lang()] || 'medium', timeStyle: 'short' }) : ''; }
  // "[TICK] Name" for a group key ('a99003581' / 'c98000001'), the ticker from data/combat.js or ESI
  function gName(r, g) { var t = r.tk && r.tk[g], n = nameOf(r, +String(g).slice(1)); return t ? '[' + t + '] ' + n : n; }
  function gLink(r, g) { return zkA(g[0] === 'a' ? 'alliance' : 'corporation', +g.slice(1), gName(r, g)); }
  // a module's name from the app's item tables (the client's own names), else what ESI gave, else its number
  function itemName(ty) {
    var I = root.WC_ITEMS, N = root.WC_ITEMS_N, l = S.c.nameLang ? S.c.nameLang() : S.c.lang();
    if (I) { if (!I._k) { I._k = {}; I.t.forEach(function (row, k) { I._k[row[0]] = k; }); } var k = I._k[ty]; if (k != null) return (N && N[l] && N[l][k]) || I.n[k]; }
    return (CUR && CUR.names[ty]) || '#' + ty;
  }
  var CAPG = { titan: 30, super: 659, carrier: 547, dread: 485, fax: 1538, lancer: 4594, cmdcar: 5120, blops: 898 };
  function kindName(ships, k) { var l = S.c.nameLang ? S.c.nameLang() : S.c.lang(); return ships.groupName(CAPG[k], l) || k; }
  function slotsHtml(mods) {
    var by = { high: [], mid: [], low: [], rig: [] };
    mods.forEach(function (m) { if (by[m[0]]) by[m[0]].push(itemName(m[1])); });
    return ['high', 'mid', 'low', 'rig'].filter(function (s) { return by[s].length; }).map(function (s) {
      return '<p class="opi-fit"><span class="note">' + esc(T('opi.slot.' + s)) + '</span> ' + esc(by[s].join(' · ')) + '</p>';
    }).join('');
  }
  function capHtml(r, ships) {
    var d = r.duet, p = d && d.cap;
    if (r.kind !== 'character' || !p) return '';
    if (!p.capital) return sec('cap', '<p class="note">' + esc(T('opi.cap0')) + '</p>', true);
    var h = lead(esc(T('opi.capHead', p.score100, kindName(ships, p.mainKind)))) +
      '<p>' + esc(T('opi.capFacts', fmtN(p.fights), fmtN(p.losses), dayS(p.last))) + (p.alt ? ' <span class="opi-tag">' + esc(T('opi.capAlt')) + '</span>' : '') + '</p>';
    h += rows(p.hulls.map(function (x) { return [x.type, x.n]; }), function (x) { return icon(x[0], 18) + esc(shipName(ships, x[0])); });
    if (p.holes.length) h += '<div class="fac-sub">' + esc(T('opi.capHoles')) + '</div><p>' + p.holes.map(function (x) { return sysHtml(x[0]); }).join(' · ') + '</p>';
    h += '<p class="note">' + p.evidence.map(function (km, i) { return kmLink(km, String(i + 1)); }).join(' ') + '</p>';
    return sec('cap', h, false, [T('opi.capNote')]);
  }
  function fitDraw(ships) { return { go: !!S.c.toFit, t: T, name: itemName, hull: function (ty) { return shipName(ships, ty); }, date: ymd }; }
  // a loss drawn as the game's fitting window (app/opfit.js). A dashed module is not on the pilot's usual fit of that
  // hull (over half of its losses).
  function ringHtml(x, ships) {
    var usual = {}, odd = {}, k = x.latest.rack;
    if (!root.WCFit) return slotsHtml(x.latest.modules);
    x.modules.forEach(function (m) { usual[m[1]] = 1; });
    if (x.losses >= 3) ['high', 'mid', 'low', 'rig'].forEach(function (s) { (k[s] || []).forEach(function (ty) { if (!usual[ty]) odd[ty] = 1; }); });
    var used = {}; ((CUR && CUR.duet && CUR.duet.used && CUR.duet.used[x.hull]) || []).forEach(function (u) { used[u[0]] = 1; });
    return root.WCFit.ring({ hull: x.hull, rack: k, slots: x.slots, odd: odd, sure1: used }, fitDraw(ships));
  }
  // The ships this pilot is most likely to bring (at the chosen place, when there is one): up to three, with a fit each.
  // A fit is public only when a ship is lost; for a hull they never lost it is the one their corporation, alliance or
  // everybody uses (WCFit.find), and the card says whose it is.
  // Of a group: a fit for its first FLY_G doctrines, looked up one after the other while the report is read
  // FLY: how many of a pilot's likely ships come with a fit, by tier (owner, 2026-12-23: "차등두면 좋을듯"; three were free
  // before, so three stay free). all: what the top tier would see
  var FLY = [3, 4, 5], FLY_G = 6, FLY_MIN = 0.03;
  function flyN(r) { return FLY[Math.max(0, TIERS.indexOf(r.tier))]; }
  function likely(r, ships, all) {
    var d = r.duet, F = root.WCFit, had = {};
    if (r.grp) return !F || !root.WCGroup || !r.grp.deep ? [] : r.grp.docs.slice(0, FLY_G).filter(function (x) { return !had[x.main] && (had[x.main] = 1); }).map(function (x) { return [x.main, 0]; });
    if (r.kind !== 'character' || !F || !d || !d.lost) return [];
    // p ranks only the candidate hulls (one candidate always gets 1). Only the first has a measured hit rate.
    var n = nextAt(r, r.id, ships) || (d.next && d.next.hull), l = ((n && n.top) || []).map(function (y, i) {
      return [+y.key, y.p, i ? null : n.chance || 0];
    }).filter(function (x) { return x[1] >= FLY_MIN; });
    if (!l.length && !placeOn()) l = ((d.sortie && d.sortie.hulls) || []).map(function (x) { return [x.hull, 0]; });
    return l.filter(function (x) { return x[0] && !F.POD[ships.group(x[0])]; }).slice(0, all ? FLY[2] : flyN(r));
  }
  // the ships after those, covered: how likely each is, and the stone of the tier that shows it
  function flyMore(r, ships) { return r.grp ? [] : likely(r, ships, true).slice(flyN(r)); }
  function flyCover(r, ships) {
    var l = flyMore(r, ships), n = flyN(r); if (!l.length || S.bare) return '';
    return cover(r, 'fly', n < FLY[1] ? 1 : 2, T('opi.cvFly', fmtN(l.length)), l.map(function (x, i) {
      return cvRow(i, 0, '<span class="cv-n">' + gem(TIERS[n + i < FLY[1] ? 1 : 2], 13) + '</span><i class="cv-t" style="width:' + CV_W[i][0] + '%"></i>', x[1] ? T('opi.fly.p', pct(x[1])) : '');
    }));
  }
  function flyCard(r, ships, x) {
    var note = x[2] != null ? (x[2] < NEXT_MIN.hull ? T('opi.in.unsure') : T('opi.fly.hit', pct(x[2]))) : x[1] ? T('opi.fly.p', pct(x[1])) : '';
    var f = r.fly && r.fly[x[0]], h = lead(icon(x[0], 24) + ' ' + esc(shipName(ships, x[0])) + (note ? ' <span class="note">' + esc(note) + '</span>' : ''));
    return sec('fly', h + flyFit(r, ships, x[0]), false, f ? [T('fit.note'), f.tank && T('opi.tank.q')] : null).replace('<section ', '<section data-fly="' + (+x[0]) + '" ');
  }
  function flyFit(r, ships, ty) {
    var f = r.fly && r.fly[ty], bad = f == null && S.flyBad[ty];   // zKillboard gave no answer: said as it is, and never kept
    return f ? root.WCFit.fitHtml(f, fitDraw(ships)) : '<p class="note" role="status">' + esc(T(bad ? 'fit.fail' : f == null ? 'fit.look' : r.grp ? 'opg.fitNone' : 'fit.none')) + '</p>' +
      (bad ? '<button type="button" class="mbtn" data-opi-refit>' + esc(T('fit.again')) + '</button>' : '');
  }
  // the cards of a corporation's or alliance's fleets (app/opgroup.js), with the drawing tools of this file
  function fleetCards(r, ships) {
    if (!r.grp || !root.WCGroup) return null;
    var look = {}; likely(r, ships).forEach(function (x) { look[x[0]] = 1; });
    return root.WCGroup.view(r, ships, { T: T, esc: esc, fmtN: fmtN, pct: pct, icon: icon, shipName: shipName, face: face, zkA: zkA, nameOf: nameOf, hours3: hours3, ymd: ymd, dayS: dayS,
      sysHtml: sysHtml, kindName: kindName, lead: lead, rows: rows, sec: sec, gLink: gLink, fit: function (ty) { return look[ty] ? flyFit(r, ships, ty) : ''; } });
  }
  // the members' cards of a group (app/opcorp.js)
  function corpCards(r, ships) {
    if (r.kind === 'character' || !root.WCCorp || !r.more) return [];
    return root.WCCorp.view(r, { T: T, esc: esc, fmtN: fmtN, num: S.c.num || String, pct: pct, lead: lead, duel: duel, hours3: hours3, hour: hour, ymd: ymd, md: function (ms) { return fmtDate(ms, { month: 'short', day: 'numeric' }); }, sysHtml: sysHtml, secT: secT,
      gLink: function (g) { return sideTag(r, g) + gLink(r, g); }, gName: function (g) { return gName(r, g); }, region: function (id) { return (S.c.regionName && S.c.regionName(id)) || '#' + id; },
      hull: function (ty) { return '<span class="opg-p">' + icon(ty, 18) + '<span>' + esc(shipName(ships, ty)) + '</span></span>'; } });
  }
  // looks the missing ones up, one after the other, and puts each into its card
  var looking = false;
  function needFits() {
    var r = S.rep, c = S.c, F = root.WCFit;
    if (!r || r.part || looking || !F || !c.zk || !root.WCCombat) return;
    var ships = shipTable(), x = likely(r, ships).filter(function (y) { return !S.flyBad[y[0]] && (!r.fly || r.fly[y[0]] === undefined); })[0], lang = c.nameLang ? c.nameLang() : c.lang();
    if (!x) return;
    looking = true;
    var set = function (f) { (r.fly = r.fly || {})[x[0]] = f || 0; };
    loadPack(c).then(function (P) {
      var I = (P && P.items) || {}, types = { group: function (ty) { return ships.group(ty) || (I[ty] ? I[ty][0] : 0); }, cat: function (ty) { return I[ty] ? I[ty][1] : 0; } };
      return F.find(r.grp ? { id: 0, corp: r.kind === 'corporation' ? r.id : 0, ally: r.kind === 'alliance' ? r.id : r.ally, all: true, near: true, used: r.grp.used } :
        { id: r.id, corp: r.corp, ally: r.ally, space: r.duet.space, own: r.duet.lost, used: r.duet.used, all: r.duet.lostAll }, x[0], c.zk, types, Date.now() / 1000);
    }).then(function (f) {
      if (!f) return set(0);
      return Promise.all([loadItems(c, lang), c.typeSlots ? Promise.resolve(c.typeSlots(x[0])).then(function (n) { if (Array.isArray(n) && n.some(Boolean)) f.slots = n; }, function () { /* drawn without empty slots */ }) : null]).then(function () {
        CUR = r;
        var miss = F.typesIn(f).filter(function (ty) { return itemName(ty).charAt(0) === '#'; });
        return moduleNames(c, r, miss, lang).then(function () { return miss.length ? named(c, r, miss) : null; });
      }).then(function () { set(f); });
    }).catch(function () { if (S.rep === r) S.flyBad[x[0]] = 1; }).then(function () {
      looking = false;
      if (S.rep !== r) return needFits();
      keep(r); CUR = r;
      var at = S.el.querySelectorAll('[data-fly="' + x[0] + '"]'), now = likely(r, ships).filter(function (y) { return y[0] === x[0]; })[0], cards = r.grp && fleetCards(r, ships);
      if (now) [].forEach.call(at, function (el) { el.outerHTML = cards ? cards.docs[+el.dataset.doc] : flyCard(r, ships, now); });
      needFits();
    });
  }
  function keep(r) {
    var w = S.keep; if (!w) return;
    var l = savedAll(S.c).filter(function (x) { return x.day === w[1]; }), k = targetKey(r), i = l.findIndex(function (x) { return x.who === w[0] && targetKey(x.r) === k; }), x = { who: w[0], day: w[1], r: r };
    if (i >= 0) l[i] = x; else l.push(x);
    var mine = l.filter(function (y) { return y.who === w[0]; });
    mine.slice(0, Math.max(0, mine.length - HELD)).forEach(function (y) { l.splice(l.indexOf(y), 1); });   // the oldest go: a member's day of reports filled the browser's store
    S.c.save('opiLast', l);
  }
  function fitsHtml(r, ships) {
    var f = r.duet && r.duet.fits;
    if (r.kind !== 'character' || !f || !f.losses) return '';
    var shown = {}; likely(r, ships).forEach(function (x) { shown[x[0]] = 1; });   // a hull with a card of its own
    var odd = false, tank = false, aimed = false, h = f.fits.filter(function (x) { return !shown[x.hull]; }).map(function (x) {
      var k = x.latest && x.latest.rack, s = lead(esc(shipName(ships, x.hull)) + ' · ' + esc(T('opi.tank.' + x.tank)) + ' <span class="note">' + esc(T('opi.fit.lost', fmtN(x.losses))) + '</span>');
      // sorted by purpose, as the likely ships are (app/opfit.js); a report saved before that keeps its latest loss
      var own = r.duet.lost && r.duet.lost[x.hull];
      if (own && own.aim && root.WCFit) tank = aimed = true;
      if (own && own.aim && root.WCFit) return s.replace(' · ' + esc(T('opi.tank.' + x.tank)), '') + root.WCFit.fitHtml(Object.assign({}, own, { slots: x.slots }), fitDraw(ships));
      tank = true;
      if (!k) return s + slotsHtml(x.modules);   // a report saved before the ring
      if (x.losses >= 3) odd = true;
      return s + ringHtml(x, ships) + '<p class="note opi-fit-of">' + kmLink(x.latest.id, T('opi.fitLatest', ymd(x.latest.at))) + '</p>' +
        '<details class="tip"><summary>' + esc(T('opi.fit.names')) + '</summary>' + slotsHtml(x.latest.modules) + (x.losses >= 3 && x.modules.length ? '<p class="note">' + esc(T('opi.fitUsual')) + '</p>' + slotsHtml(x.modules) : '') + '</details>';
    }).join('');
    var fl = Object.keys(f.flags).filter(function (k) { return T('opi.fl.' + k) !== 'opi.fl.' + k; }).sort(function (a, b) { return f.flags[b] - f.flags[a]; }).filter(function (k, i) { return f.flags[k] >= 0.05 && i < 8; });
    if (fl.length) h += '<div class="fac-sub">' + esc(T('opi.flagsHead', fmtN(f.losses))) + '</div><div class="opi-tags">' +
      fl.map(function (k) { return '<span class="opi-tag">' + esc(T('opi.fl.' + k)) + ' ' + pct(f.flags[k]) + '</span>'; }).join('') + '</div>';
    return sec('fits', h || none(), !h, [odd && T('opi.fit.note'), aimed && T('fit.note'), tank && T('opi.tank.q')]);
  }
  function groupHtml(r, ships) {
    var d = r.duet;
    if (!d || !d.g || (!d.drop && !(d.docs && d.docs.length))) return '';
    var older = r.grp && r.grp.docs.length;   // the doctrines of the last fleets have cards of their own
    // which corporation and alliance a pilot is in is public (owner: it is no estimate); only the doctrines are worked out
    var at = r.kind === 'character' && r.corp ? ['c' + r.corp].concat(r.ally ? ['a' + r.ally] : []) : [d.g];
    var h = '<p class="opi-peak">' + at.map(function (g) { return gLink(r, g); }).join(' · ') + '</p>';
    h += '<div class="fac-sub">' + esc(T('opi.dropHead')) + '</div>';
    if (d.drop) {
      h += '<p>' + esc(T('opi.drop', fmtN(d.drop.n), dayS(d.drop.last))) + '</p>';
      if (d.drop.at) h += '<p class="note">' + esc(T('opi.dropAt', '\u0001', pct(d.drop.atShare))).replace('\u0001', sysHtml(d.drop.at)) + '</p>';
      else if (d.drop.base) h += '<p class="note">' + esc(T('opi.dropBase', '\u0001', d.drop.range)).replace('\u0001', sysHtml(d.drop.base)) + '</p>';
      var ks = Object.keys(d.drop.classes || {}).sort(function (a, b) { return d.drop.classes[b] - d.drop.classes[a]; });
      if (ks.length) h += '<div class="opi-tags">' + ks.map(function (k) { return '<span class="opi-tag">' + esc(kindName(ships, k)) + ' ' + fmtN(d.drop.classes[k]) + '</span>'; }).join('') + '</div>';
    } else h += '<p class="note">' + esc(T('opi.dropNo')) + '</p>';
    if (d.docs && d.docs.length) {
      var docFit = [];
      h += '<div class="fac-sub">' + esc(T(older ? 'opg.older' : 'opi.docHead')) + ' <span class="opi-tag opi-guess">' + esc(T('opi.est')) + '</span></div>' + d.docs.map(function (x) {
        var f = x.fit, mix = Object.keys(x.hulls).sort(function (a, b) { return x.hulls[b] - x.hulls[a]; }).slice(0, 4);
        // named after its core hull, unless another hull is at least twice as common in the fleets
        var name = mix.length && x.hulls[mix[0]] >= 2 * (x.hulls[x.main] || 0) ? +mix[0] : x.main;
        var s = '<p>' + icon(name, 18) + esc(T('opi.doc', shipName(ships, name), fmtN(x.fleets), fmtN(x.pilots), dayS(x.last))) + '</p>' +
          '<p class="note">' + mix.map(function (t) { return esc(shipName(ships, +t)) + ' ' + pct(x.hulls[t]); }).join(' · ') + '</p>';
        if (f && f.weapon) docFit.push(T('opi.docFit', T('opi.tank.' + (f.tank || 'none')), itemName(f.weapon), f.rangeKm != null ? fmtN(Math.round(f.rangeKm)) : '?', shipName(ships, x.main)));
        return s;
      }).join('') + tip(T('opi.q.doc'), docFit);
    }
    return sec('group', h, false, [T('opi.duetNote', dayS(d.pack))]);
  }
  function relHtml(r) {
    var d = r.duet;
    if (!d || !d.g || (!d.rel && !(d.bat && d.bat.length))) return '';
    var row = function (x) {
      var when = x.recent ? T('opi.relRecent') : T('opi.relAll', dayS(d.rel.from));
      var was = x.recent && x.was && x.was !== 'u' && x.was !== x.l ? T('opi.relWas', hue(x.was, T('opi.relL.' + x.was))) : '';
      return '<li title="' + esc(when + ' · ' + T('opi.relCo', fmtN(x.co), fmtN(x.hit), fmtN(x.same), fmtN(x.opp))) + '">' + gLink(r, x.g) + '<span class="num">' + fmtN(x.l === 'e' ? x.hit : x.co) + '</span>' + (was ? '<span class="note">' + ink(was) + '</span>' : '') + '</li>';
    };
    var block = function (l, list) {
      if (!list.length) return '';
      any = true;
      return '<div class="opi-side opi-side-' + l + '"><div class="opi-side-h"><span>' + ink(T(l === 'e' ? 'opi.relEnemy' : 'opi.relFriend', hue(l, T('opi.relL.' + l)))) + '</span><span class="note">' + esc(T(l === 'e' ? 'opi.relHit' : 'opi.relSame')) + '</span></div><ul>' + list.map(row).join('') + '</ul></div>';
    };
    var h = '<p class="opi-peak">' + gLink(r, d.g) + '</p>', any = false, big = [];
    if (d.rel) h += block('e', d.rel.enemies) + block('f', d.rel.friends);
    if (d.bat && d.bat.length) {
      any = true;
      h += '<div class="fac-sub">' + esc(T('opi.batHead', (r.tk && r.tk[d.g]) || gName(r, d.g))) + '</div><ul class="opi-alts opi-bats">' + d.bat.map(function (x) {
        var ef = x.iskK + x.iskL > 0 ? x.iskK / (x.iskK + x.iskL) : 0.5, eff = x.iskK + x.iskL > 0 ? pct(ef) : '—';
        if (x.big) big.push({ html: gLink(r, x.g) + ': ' + esc(T('opi.batBig', dayS(String(x.big[2])), '\u0001', isk(x.big[0]))).replace('\u0001', sysHtml(x.big[1])) });
        return '<li><span class="opi-bat-h">' + gLink(r, x.g) + wdl(x.w, x.d, x.l) + '</span>' + wlBar(x.w, x.d, x.l) + '<span class="note">' + ink(T('opi.bat', fmtN(x.n), hue(ef >= 0.55 ? 'g' : ef <= 0.45 ? 'r' : 'm', eff))) + '</span></li>';
      }).join('') + '</ul>';
    }
    h += tip(T('opi.q.big'), big);
    if (!any) h += '<p class="note">' + esc(T('opi.relNone')) + '</p>';
    var shown = d.rel && (d.rel.friends.length || d.rel.enemies.length);
    return sec('rel', h, !any, [shown && T('opi.relTest', pct(REL_HOLD.e), pct(REL_HOLD.f)), T('opi.relNote', dayS(d.batFrom || (d.rel && d.rel.from) || ''))]);
  }
  // One line that says who lives in the wormhole, or that it cannot be told, and under it what that rests on
  function lordHtml(lv, body) { return '<div class="opi-lord opi-lord-' + lv + '"><span class="opi-tag">' + esc(T('opi.lord' + lv)) + '</span>' + (body ? ' <b>' + body + '</b>' : '') + '</div>'; }
  function dayN(n) { return fmtDate(n * DAY, { dateStyle: DATE[S.c.lang()] || 'medium' }); }
  function holesHtml(r) {
    var d = r.duet;
    if (!d || !d.holes || !d.holes.length) return '';
    var who = function (y) { return sideTag(r, y[0], y[4]) + gLink(r, y[0]); }, note = function (x) { return '<span class="note">' + x + '</span>'; };
    var act = function (y) { return note(esc(T('opi.holeAct', fmtN(d.holeDays || 90), fmtN(y[1]), fmtN(y[2]), dayN(y[3])))); }, any = false;
    var most = function (l, day) { return note(esc(T('opi.holeSeen'))) + '<ul>' + l.map(function (y) { return '<li>' + who([y[0]]) + ' ' + note(esc(T('opi.holeDays', fmtN(day ? y[1] : y[2]), day ? dayN(y[2]) : dayS(y[3])))) + '</li>'; }).join('') + '</ul>'; };
    // their own home first, unless its line is in the list anyway
    var H = d.home, h = H && !d.holes.some(function (x) { return x.sys === H.sys; }) ? '<p class="opi-lead opi-home"><span class="opi-tag">' + esc(T('opi.home' + lordOf(H.h))) + '</span><b>' + sysHtml(H.sys) + '</b>' + act(H.h.l) + '</p>' : '';
    h += '<ul class="opi-holes">' + d.holes.map(function (x) {
      var y = x.h, lv = lordOf(y), t = '<li><b>' + sysHtml(x.sys) + '</b> ' + note(esc((x.cls ? x.cls + ' · ' : '') + T('opi.holeN', fmtN(x.n))));
      if (x.sys <= WH0 + WH_OPEN) return t + lordHtml('x') + note(esc(T('opi.holeOpen'))) + '</li>';
      if (!y) return t + (x.res && x.res.length ? '<div>' + most(x.res.slice(0, 3)) + '</div>' : '') + '</li>';   // the daily file did not come
      any = true;
      t += lordHtml(lv, lv ? who(y.l) : '') + (lv ? act(y.l) : y.m ? most(y.m, true) : note(esc(T('opi.holeNo'))));
      if (lv && y.w) t += '<div class="opi-hole-m">' + note(esc(T('opi.holeCo'))) + ' ' + who(y.w) + '</div>';
      if (y.o) t += '<div class="opi-hole-m">' + note(esc(T('opi.holeLost'))) + ' ' + who(y.o.slice(0, 1)) + ' ' + note(esc(dayN(y.o[1]))) + '</div>';
      return t + '</li>';
    }).join('') + '</ul>';
    return sec('holes', h, false, any || H ? [T('opi.holeRule', fmtN(d.holeDays || 90), HOLD.days, HOLD.times, HOLD.quiet, HOLD.sure), T('opi.holeTest', pct(HOLD.test[0]), pct(HOLD.test[1]), pct(HOLD.test[2]))] : [T('opi.duetNote', dayS(d.pack))]);
  }
  function face(id) { return '<img class="opi-ic" src="https://images.evetech.net/characters/' + (+id) + '/portrait?size=32" width="18" height="18" alt="" loading="lazy">'; }
  // a pilot's estimated alts one per line, each with how sure and why; the likely ones (2+ reasons) first
  // role marks; alt: named as an alt's ("Tackle alt")
  var NO_ALT = { main: 1, fc: 1, media: 1, tube: 1, at: 1, solo: 1, skirm: 1, fleet: 1, gank: 1, camp: 1, smart: 1 };
  // x: whose they are, {id, chan}: a streamer's or YouTuber's mark leads to the channel (owner, 2026-12-26: "분석에서 스트리머 가 뜨면 링크 연동해줄수있냐")
  function neon(list, alt, max, x) {
    return (list || []).length ? '<span class="opi-neons">' + list.slice(0, max || 4).map(function (k) {
      var at = x && root.WCKnown && root.WCKnown.chan(x.id, k, x.chan); if (at) return root.WCKnown.link(k, T, at);
      var n = T('opi.nb.' + k); return '<span class="opi-neon opi-n-' + k + '" title="' + esc(T(FIRM[k] ? 'opi.mk.rec' : 'opi.est')) + '">' + esc(alt && !NO_ALT[k] ? T('opi.nb.alt', n) : n) + '</span>';
    }).join('') + '</span>' : '';
  }
  // the marks of one of the pilot's other characters: "Main", "Tackle alt", or only "Tackle" while the main is not known
  function altNeon(r, x) { var M = mainId(r); return neon(x.id === M ? ['main'].concat(x.marks || []) : x.marks, M && x.id !== M, 0, x); }
  // What to expect with this pilot: the main or the alts likely to be in the same fight, and their ship
  var COME_MIN = 0.1;
  // ---- the place of the fight (app/opplace.js): a system, or only the kind of space, the wormhole effect and the
  // largest ship the way in lets through. Everything about the next fight is then worked out for that place
  function placeOn() { return S.place && root.WCPlace && root.WC_PLACE ? S.place : null; }
  function sysAt(id) {
    if (isWh(id)) { var w = ((root.WC_WH && root.WC_WH.s) || []).filter(function (x) { return WH0 + x[0] === id; })[0]; return w ? { sp: 'w', c: w[2], e: w[3] } : null; }
    var sp = S.c.sysSpace ? S.c.sysSpace(id) : ''; return sp ? { sp: sp, c: 0, e: -1 } : null;
  }
  // wormhole systems are in data/wh.js: a J number, with or without the J, or a named one
  function whName(id) { var w = ((root.WC_WH && root.WC_WH.s) || []).filter(function (x) { return WH0 + x[0] === id; })[0]; return w ? (typeof w[1] === 'string' ? w[1] : w[1][1]) : ''; }
  function findPlace(q) {
    var k = q.toLowerCase(); if (/^\d{6}$/.test(k)) k = 'j' + k;
    var w = ((root.WC_WH && root.WC_WH.s) || []).filter(function (x) { return [].concat(x[1]).some(function (n) { return n.toLowerCase() === k; }); })[0];
    return w ? WH0 + w[0] : S.c.findSys ? S.c.findSys(q) : 0;
  }
  function placeName(id) { return isWh(id) ? whName(id) : (S.c.sysName && S.c.sysName(id)) || ''; }
  function loadPlace(c) {
    if (!c.loadScript) return Promise.resolve();
    return Promise.all([root.WCPlace || c.loadScript('app/opplace.js'), root.WC_PLACE || c.loadScript('data/place.js'), root.WC_WH || c.loadScript('data/wh.js')]).catch(function () { /* the report works without a place */ });
  }
  function setPlace(p) {
    if (p && p.sys && !p.sp) { var i = sysAt(p.sys); p = i ? { sp: i.sp, c: i.c, e: i.e, sys: p.sys } : null; }
    if (p && p.hole === undefined) p.hole = p.sp === 'w' ? root.WCPlace.holeOf(p.c) : null;
    S.place = p; draw();
  }
  function nextAt(r, id, ships) {
    var p = placeOn(), H = r.hist && r.hist[id];
    return p && H ? root.WCPlace.next(H, r.at / 1000, p, root.WC_PLACE, function (t) { return ships.group(t); }) : null;
  }
  // the ships of somebody who comes along: half what they flew when this pilot was there, half their own next sortie
  function comeHulls(r, x, ships) {
    var n = nextAt(r, x.id, ships), p = placeOn(), m = {}, sum = 0;
    if (!n) return x.comes.hulls;
    var cond = (x.comes.with || []).filter(function (h) { return p.hole == null || root.WCPlace.sizeOf(ships.group(h[0]), h[0]) <= p.hole; });
    cond.forEach(function (h) { sum += h[1]; });
    cond.forEach(function (h) { m[h[0]] = 0.5 * h[1] / sum; });
    n.top.forEach(function (h) { m[h.key] = (m[h.key] || 0) + (sum ? 0.5 : 1) * h.p; });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 3).map(function (k) { return [+k, m[k]]; });
  }
  function placeHtml(r) {
    if (r.kind !== 'character' || !r.hist) return '';
    var p = S.place, W = root.WC_WH, li = S.c.nameLang ? S.c.nameLang() : S.c.lang();
    var opt = function (v, name, cur) { return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(name) + '</option>'; };
    var fx = function (e) { return e[Math.max(1, ['id', 'ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'].indexOf(li))]; };
    var kind = !p ? '' : p.sp === 'w' ? 'w' + p.c : p.sp, h = '<div class="opi-place"><label><span>' + esc(T('opi.pl.t')) + '</span><input id="opiPl" type="search" autocomplete="off" spellcheck="false" maxlength="30" placeholder="' + esc(T('opi.pl.ph')) + '" value="' + esc(p && p.sys ? placeName(p.sys) : S.plQ || '') + '"></label>' +
      '<label><span>' + esc(T('opi.pl.kind')) + '</span><select id="opiPlSp">' + opt('', T('opi.pl.any'), kind) + opt('h', T('opi.sp.highsec'), kind) + opt('l', T('opi.sp.lowsec'), kind) + opt('n', T('opi.sp.nullsec'), kind) +
      [1, 2, 3, 4, 5, 6, 13].map(function (c) { return opt('w' + c, T('opi.whCls', c), kind); }).join('') + (p && p.sp === 'w' && [1, 2, 3, 4, 5, 6, 13].indexOf(p.c) < 0 ? opt(kind, T('opi.whCls', p.c), kind) : '') + '</select></label>';
    if (p && p.sp === 'w') {
      h += '<label><span>' + esc(T('ch.effect')) + '</span><select id="opiPlFx">' + opt(-1, T('opi.pl.fx0'), p.e) + ((W && W.e) || []).map(function (e, i) { return opt(i, fx(e), p.e); }).join('') + '</select></label>' +
        '<label><span>' + esc(T('opi.pl.hole')) + '</span><select id="opiPlHole">' + opt('', T('opi.pl.holeAny'), p.hole == null ? '' : p.hole) + [0, 1, 2, 4].map(function (z) { return opt(z, ['S', 'M', 'L', 'XL', 'XL'][z] + ' · ' + (S.c.sizeName ? S.c.sizeName(z) : ''), p.hole); }).join('') + '</select></label>';
    }
    var tk = placeOn() && p.sp === 'w' && p.e >= 0 && root.WC_PLACE.tank[p.e], line = tk && tk.length ? '<p class="opi-pl-fx">' + esc(T('opi.pl.fxLine', fx(W.e[p.e]), tk.slice(0, 4).map(function (x) {
      return T('opi.pl.' + x[1]) + ' ' + (S.c.sizeName ? S.c.sizeName(x[0]) : x[0]) + ' ' + T('opi.pl.x', x[2].toFixed(1));
    }).join(' · '))) + '</p>' : '';
    return h + '</div>' + line + (S.plErr ? '<p class="note opi-err" role="status">' + esc(T('opi.pl.none', S.plErr)) + '</p>' : '');
  }
  // capitals and black ops of the pilot's group: the chance that one of its fights here has one
  function reachTiles(r, tile) {
    var p = placeOn(), x = p && S.c.sysLy ? root.WCPlace.reach(root.WC_PLACE, groupKey(r), p, S.c.sysLy) : null;
    if (!x) return '';
    return [['cap', x.cap, 7], ['blops', x.blops, 8]].map(function (y) {
      if (!y[1]) return '';
      var far = y[1].ly > y[2], k = y[1].p / y[1].avg;
      return tile(far ? 'opi-dim' : '', T('opi.pl.' + y[0]), esc(pct(y[1].p)) + (k >= 1.15 ? ' ↑' : k <= 0.87 ? ' ↓' : ''),
        esc(T('opi.pl.avg', pct(y[1].avg))) + ' · ' + T(far ? 'opi.pl.out' : 'opi.pl.in', sysHtml(y[1].base), y[1].ly.toFixed(1), y[2]));
    }).join('');
  }
  // the likely alts who hardly ever come along: said as such, with the ships they fly on their own
  function apartHtml(r, ships) {
    var list = ((r.mbx && r.mbx.alts) || []).filter(function (x) { return x.level === 'high' && x.comes && x.comes.p < COME_MIN; }).sort(function (a, b) { return b.comes.p - a.comes.p; });
    return !list.length ? '' : '<div class="fac-sub">' + esc(T('opi.come.apart')) + '</div><ul class="opi-come-r opi-come-a">' + list.map(function (x) {
      var H = ((x.fly && x.fly.hulls) || []).slice(0, 2);
      return '<li>' + face(x.id) + '<span>' + zkA('character', x.id, nameOf(r, x.id)) + altNeon(r, x) + (H.length ? '<span class="note">' + H.map(function (h) { return '<span>' + icon(h[0], 18) + esc(shipName(ships, h[0])) + '</span>'; }).join('') + '</span>' : '') + '</span>' +
        '<div class="opi-come-p"><b>' + pct(x.comes.p) + '</b><span class="note">' + esc(T('opi.come.p')) + '</span>' + (x.comes.fights ? '<span class="note">' + esc(T('opi.come.n', fmtN(x.comes.fights), fmtN(x.comes.came))) + '</span>' : '') + '</div></li>';
    }).join('') + '</ul>';
  }
  function comesHtml(r, ships) {
    var M = mainId(r), list = ((r.mbx && r.mbx.alts) || []).filter(function (x) { return x.comes && x.comes.p >= COME_MIN; }).sort(function (a, b) {
      return (b.id === M ? 1 : 0) - (a.id === M ? 1 : 0) || b.comes.p - a.comes.p;
    }), rest = list.slice(4);
    if (!list.length) return '';
    // the four likeliest with their ship and record, everybody else below in one short line each
    return '<div class="fac-sub">' + esc(T('opi.come.t')) + '</div><ul class="opi-come">' + list.slice(0, 4).map(function (x) {
      var H = comeHulls(r, x, ships);
      return '<li>' + face(x.id) + '<div><div class="opi-come-n">' + zkA('character', x.id, nameOf(r, x.id)) + altNeon(r, x) + '</div>' +
        (H.length ? '<div class="opi-come-s">' + icon(H[0][0], 24) + '<b>' + esc(shipName(ships, H[0][0])) + '</b>' + (H[0][1] ? ' <em>' + pct(H[0][1]) + '</em>' : '') + (H.length > 1 ? '<span class="note"> · ' + esc(T('opi.in.alt', H.slice(1).map(function (h) { return shipName(ships, h[0]); }).join(', '))) + '</span>' : '') + '</div>' :
          placeOn() ? '<div class="opi-come-s note">' + esc(T('opi.pl.big')) + '</div>' : '') +
        '</div><div class="opi-come-p"><b>' + pct(x.comes.p) + '</b><span class="note">' + esc(T('opi.come.p')) + '</span>' + (x.comes.fights ? '<span class="note">' + esc(T('opi.come.n', fmtN(x.comes.fights), fmtN(x.comes.came))) + '</span>' : '') + '</div></li>';
    }).join('') + '</ul>' + (!rest.length ? '' : '<div class="opi-come-h">' + esc(T('opi.altMore', fmtN(rest.length))) + '</div><ul class="opi-come-r">' + rest.map(function (x) {
      var H = comeHulls(r, x, ships)[0];
      return '<li title="' + esc(T('opi.come.p') + ' ' + pct(x.comes.p) + ' · ' + T('opi.come.n', fmtN(x.comes.fights), fmtN(x.comes.came))) + '">' + face(x.id) + '<span>' + zkA('character', x.id, nameOf(r, x.id)) + (x.id === M ? neon(['main'], false) : '') +
        (H ? '<span class="note">' + icon(H[0], 18) + esc(shipName(ships, H[0])) + ' ' + pct(H[1]) + '</span>' : '') + '</span><b>' + pct(x.comes.p) + '</b></li>';
    }).join('') + '</ul>');
  }
  function altFly(f) {
    if (!f) return '';
    var ships = shipTable(), H = f.hulls || [], list = H[0] && H[0][1] >= 0.5 * f.n ? H.slice(0, 1) : H;
    return '<span class="opi-alt-m opi-alt-fly">' + list.map(function (h) { return '<span>' + icon(h[0], 20) + esc(shipName(ships, h[0])) + ' ' + esc(pct(h[1] / f.n)) + '</span>'; }).join('') +
      '</span>' +
      (f.cap ? '<span class="opi-alt-m">' + esc(T('opi.altCap', f.cap.hulls.map(function (t) { return shipName(ships, t); }).join(', '), ymd(f.cap.last))) +
        (f.cap.both >= 2 ? '<span class="note"> · ' + esc(T('opi.altCapBoth', f.cap.days, f.cap.both)) + '</span>' : '') + '</span>' : '');
  }
  function altList(r, m) {
    // those only a bio names were never seen flying along: they are no clients to count
    var apart = m.alts.filter(function (x) { return x.apart; }).length, likely = m.alts.filter(function (x) { return x.level === 'high' && !x.apart; }).length, n = m.alts.length - apart, near = ((m.player && m.player.near) || []).filter(function (id) { return !m.alts.some(function (x) { return x.id === id; }); });
    var note = [T('opi.altsNoteC', fmtN(m.n), fmtN(m.read || 0)), m.facts && T('opi.mainNote', MAIN.kills.toFixed(1), fmtN(MAIN_TEST.n), fmtN(MAIN_TEST.named), fmtN(MAIN_TEST.right), fmtN(MAIN.soon), fmtN(MAIN.many), fmtN(MAIN.young))], h = '';
    if (!m.alts.length) return sec('alts', '<p class="note">' + esc(T(r.miss ? 'opi.altsMiss' : 'opi.altsC0')) + '</p>', !r.miss, note);
    var dash = (HOUR[S.c.lang()] || [])[1] || '–', count = likely === n || !likely ? String(n + 1) : (likely + 1) + dash + (n + 1);
    var off = m.alts.filter(function (x) { return x.near && x.apart; }).length;   // on no killmail with the pilot (neighbours)
    h = '<p class="opi-peak"><b>' + esc(n ? T('opi.alts', count) : off ? T('opi.altsOff', fmtN(off)) : T('opi.altsSaid', fmtN(apart))) + '</b>' + (m.max > 1 ? ' · ' + kmLink(m.maxKm, T('opi.altsProven', m.max)) : '') + (n && off ? ' · ' + esc(T('opi.altsOff', fmtN(off))) : '') + ' <span class="opi-tag">' + esc(T('opi.est')) + '</span></p>' +
      '<ul class="opi-alts">' + m.alts.slice(0, ALT_LIST).map(function (x) {
        var why = x.why.map(function (k) { return k === 'follow' ? T(x.out && x.out.main ? 'opi.why.main' : 'opi.why.follow', x.out ? x.out.days : 0, x.out ? x.out.both : 0) : k === 'via' ? T('opi.why.via', nameOf(r, x.via)) : T('opi.why.' + k); });
        // likely on one sign or none: the score of all their shared fights (a high group with this pilot in it) is the other reason
        if (x.level === 'high' && why.length < 2 && x.why[0] !== 'said' && !x.one) why.push(T('opi.why.set'));
        if (x.days) why.push(T('opi.why.n', x.days));
        var f = m.facts && m.facts[x.id];
        if (f && f[0] && f[1] != null) why.push(T('opi.why.facts', new Date(f[0] * 1000).getUTCFullYear(), fmtN(f[1])));
        return '<li>' + face(x.id) + zkA('character', x.id, nameOf(r, x.id)) + altNeon(r, x) + ' <span class="opi-tag opi-alv-' + x.level + '">' + esc(T('opi.alv.' + x.level)) + '</span>' +
          altFly(x.fly) + '<span class="opi-alt-m note">' + why.map(esc).join(' · ') + '</span></li>';
      }).join('') + '</ul>' + (m.alts.length > ALT_LIST ? '<p class="note">' + esc(T('opi.altMore', fmtN(m.alts.length - ALT_LIST))) + '</p>' : '');
    if (m.alts.some(function (x) { return x.why.indexOf('said') >= 0; })) note.push(T('opi.saidNote'));
    if (m.alts.some(function (x) { return x.near; })) note.push(T('opi.nearNote'));
    if (near.length) note.push(T('opi.altsNearNote'));
    if (near.length) h += '<div class="fac-sub">' + esc(T('opi.altsNear')) + '</div><ul class="opi-alts">' + near.slice(0, 5).map(function (id) { return '<li>' + face(id) + zkA('character', id, nameOf(r, id)) + '</li>'; }).join('') + '</ul>';
    return sec('alts', h, false, note);
  }
  function altsHtml(r) {
    var m = r.mbx;
    if (!m) return '';   // a report saved before this section existed
    var note = [T('opi.altsNote', fmtN(m.n))], h = '';
    if (r.kind === 'character' && m.alts) return altList(r, m);
    if (r.kind === 'character') {   // a report saved before the alts were listed one by one
      var p = m.player;
      if (!p) return sec('alts', '<p class="note">' + esc(T('opi.alts0')) + '</p>', true, note);
      h = '<p class="opi-peak"><b>' + esc(T('opi.alts', p.clients)) + '</b> · ' + kmLink(p.proofKm, T('opi.altsProven', p.proven)) + ' <span class="opi-tag">' + esc(T('opi.est')) + '</span></p>' +
        whyTags(p.why) + '<ul class="opi-alts">' + p.chars.map(function (id) {
          return '<li>' + face(id) + zkA('character', id, nameOf(r, id)) + (id === r.id ? ' <span class="note">' + esc(T('opi.altsSelf')) + '</span>' : '') + '</li>';
        }).join('') + '</ul>';
      // flew with the group all the time, but nothing says one owner: named apart, never as an alt
      if (p.near && p.near.length) h += '<div class="fac-sub">' + esc(T('opi.altsNear')) + '</div><ul class="opi-alts">' + p.near.slice(0, 5).map(function (id) { return '<li>' + face(id) + zkA('character', id, nameOf(r, id)) + '</li>'; }).join('') + '</ul>', note.push(T('opi.altsNearNote'));
      return sec('alts', h, false, note);
    }
    var one = m.one ? '<p class="opi-peak"><b>' + esc(T('opi.altsOne', fmtN(m.one.n), fmtN(m.one.of))) + '</b> <span class="opi-tag">' + esc(T('opi.est')) + '</span></p>' : '';
    if (one || (m.groups || []).some(function (g) { return g.off; })) note.push(T('opi.nearNote'));
    if (!m.groups || !m.groups.length) return sec('alts', one || '<p class="note">' + esc(T('opi.alts0g')) + '</p>', !one, note);
    h = one + '<p class="opi-peak"><b>' + esc(T('opi.altsIn', fmtN(m.total))) + '</b> <span class="opi-tag">' + esc(T('opi.est')) + '</span></p><ul class="opi-alts">' + m.groups.map(function (g) {
      var shown = g.chars.slice(0, 4).map(function (id) { return zkA('character', id, nameOf(r, id)); }).join(', ') + (g.chars.length > 4 ? ' …' : '');
      return '<li><b>' + esc(T('opi.alts', g.clients)) + '</b> · ' + kmLink(g.proofKm, T('opi.altsProven', g.proven)) + (g.off ? ' · ' + esc(T('opi.altsOff', fmtN(g.off))) : '') + '<span class="opi-alt-m">' + shown + '</span></li>';
    }).join('') + '</ul>';
    return sec('alts', h, false, note);
  }
  // fight roles from the pilot's own killmails: a cyno on a lost ship is a fact, the rest are estimates
  function fightHtml(r) {
    var f = r.fight;
    if (r.kind !== 'character' || !f) return '';
    var shown = f.roles.filter(function (x) { return x.fact || x.confidence !== 'low'; });
    if (!shown.length) return sec('fight', '<p class="note">' + esc(T('opi.fight0')) + '</p>', true);
    var h = '<ul class="opi-alts">' + shown.map(function (x) {
      var what = x.role === 'cyno' ? T('opi.fr.cyno', x.kinds.map(function (k) { return T('opi.fr.' + k); }).join(', '), x.n)
        : x.role === 'tackle' ? T('opi.fr.tackle', x.n, pct(x.share / 100)) : T('opi.fr.' + x.role, x.n);
      var links = x.km.map(function (km, i) { return kmLink(km, String(i + 1)); }).join(' ');
      return '<li>' + esc(what) + ' <span class="opi-tag' + (x.fact ? ' opi-star' : '') + '">' + esc(T(x.fact ? 'opi.fact' : 'opi.est')) + '</span> <span class="note">' + links + '</span></li>';
    }).join('') + '</ul>';
    return sec('fight', h, false, [T('opi.fightNote')]);
  }
  function knownHtml(r) {
    var K = root.WCKnown ? root.WCKnown.about(r.kind, r.id, r.ally) : { list: [], flew: [], at: null }, tags = K.list, A = K.at, F = K.flew;
    var ships = shipTable(), g = r.fcLog, fc = (r.marks || []).indexOf('fc') >= 0 || K.fc, log = '', help = [];
    if (g && g.kills + g.lost) {
      var mon = shipName(ships, MONITOR);
      log = '<p>' + (fc ? '<span class="opi-tag opi-star">' + esc(T('opi.k.fc')) + '</span> ' : '') + icon(MONITOR, 20) + ' <b>' + esc(T('opi.fcLog', mon, fmtN(g.trips) + (g.more ? '+' : ''))) + '</b></p>' +
        '<p class="note">' + esc(T('opi.fcLogN', fmtN(g.kills), fmtN(g.lost), dayS(g.last))) + ' · ' + g.km.map(function (km, i) { return kmLink(km, String(i + 1)); }).join(' ') + '</p>';
      help = [T('opi.fcLogQ', mon)];
    } else if (fc) log = '<p><span class="opi-tag opi-star">' + esc(T('opi.k.fc')) + '</span></p>';
    if (!tags.length && (r.marks || []).indexOf('media') >= 0) log += '<p><span class="opi-tag opi-star">' + esc(T('opi.nb.media')) + '</span> ' + (r.chan ? '<a class="zk" href="' + esc(r.chan) + '" target="_blank" rel="noopener">' + esc(T('opi.k.chan')) + ' ↗</a> ' : '') + '<span class="note">' + esc(T('opi.k.bio')) + '</span></p>';
    tags.forEach(function (x) {
      log += '<p><span class="opi-tag opi-star">' + esc(T('opi.k.' + x.tag)) + '</span>' + (x.src ? ' <a class="zk" href="' + esc(x.src) + '" target="_blank" rel="noopener">' + esc(T(x.post ? 'opi.k.post' : 'opi.k.chan')) + ' ↗</a>' : '') + '</p>';
    });
    if (F.length) log += '<p><span class="opi-tag opi-star">' + esc(T('opi.nb.at')) + '</span> <b>' + esc(T('opi.mk.at', fmtN(F.length), F[F.length - 1])) + '</b></p><p class="note">' + (F.length > 1 ? esc('AT ' + F.join(', ')) + ' · ' : '') + '<a class="zk" href="' + esc(K.src) + '" target="_blank" rel="noopener">' + esc(T('opi.at.km')) + ' ↗</a></p>';
    // the alliance's own result: in its report, and for its pilots only beside a tournament they flew in themselves (WCKnown.about)
    if (A) log += '<p><span class="opi-tag opi-star">AT</span> <b>' + esc((A.own ? '' : T('opi.at.ally') + ' · ') + (A.best ? (A.best < 4 ? T('opi.at.' + A.best) : T('opi.at.top', A.best)) + ' (AT ' + A.name + ')' : T('opi.at.out'))) + '</b></p><p class="note">' + esc(T(A.own ? 'opi.at.n' : 'opi.at.nA', A.of, A.n)) + '</p>';
    if (tags.length) help.push(T('opi.k.src', K.to));
    if (F.length) help.push(T('opi.at.flewQ', K.to));
    if (A && !A.own) help.push(T('opi.at.q'));
    return sec('known', log || '<p class="note">' + esc(T('opi.known0')) + '</p>', !log, help);
  }
  // ---- the cards of Ruby and Obsidian. With a lower tier: covered, with what was found in numbers only (owner,
  // 2026-12-23: "뭔지궁금하게 가려놓으면 좋겠군"). Nothing found: no covered card, so that nobody gives ISK for an empty one ----
  var CV_W = [[38, 22], [26, 30], [44, 14], [30, 24], [36, 18]];
  // the shapes that stand for hidden text. lead: what may be read in the row, end: the number at its end
  function cvRow(i, face, lead, end) {
    var w = CV_W[i % CV_W.length];
    return '<li>' + (lead || (face ? '<i class="cv-f"></i>' : '') + '<i class="cv-t" style="width:' + w[0] + '%"></i>') + '<i class="cv-t" style="width:' + w[1] + '%"></i>' + (end ? '<b class="num">' + esc(end) + '</b>' : '') + '</li>';
  }
  function cover(r, key, need, said, rows) {
    var has = S.c ? tierOf(gate(S.c, Date.now()).free) : 0;
    return '<section class="opi-sec opi-s-' + key + ' opi-cover opi-cv-' + TIERS[need].toLowerCase() + '"><h4><span>' + esc(T('opi.s.' + key)) + '</span><i class="opi-kb">' + gem(TIERS[need], 13) + esc(T('opi.moreTag')) + '</i></h4>' + lead(esc(said)) +
      '<ul class="opi-cv" aria-hidden="true">' + rows.join('') + '</ul>' + (has >= need ? '<button type="button" class="mbtn" data-opi-full' + (S.busy ? ' disabled' : '') + '>' + esc(T('opi.moreRun', modelName(TIERS[has]))) + '</button>' :
        '<button type="button" class="mbtn" data-opi-tiers>' + esc(T('opi.tb.t')) + '</button>') + '</section>';
  }
  // a card only members see carries the stone it came with
  function secT(key, need, body, empty, help) { return sec(key, body, empty, help).replace('</span><i class="opi-kb">', '</span>' + (empty ? '' : gem(TIERS[need], 13).replace(/\$/g, '$$$$')) + '<i class="opi-kb">'); }
  function foesHtml(r) {
    var d = r.deep && r.deep.foes, C = !d && r.cover && r.cover.foes, help = [T('opi.foesNote', DEEP.foes, pct(DEEP_TEST.foes[0]), pct(DEEP_TEST.foes[1]))];
    if (C) return S.bare ? '' : cover(r, 'foes', 1, T('opi.cvFoes', fmtN(C.rows.length), fmtN(C.n)), C.rows.map(function (n, i) { return cvRow(i, 0, '', T('opi.holeN', fmtN(n))); }));
    if (!d) return '';
    if (!d.list.length) return secT('foes', 1, '<p class="note">' + esc(T('opi.foes0')) + '</p>', true, help);
    return secT('foes', 1, lead(esc(T('opi.foesN', fmtN(d.n), ymd(d.from)))) + '<ul class="opi-alts opi-bats">' + d.list.map(function (x) {
      return '<li><span class="opi-bat-h"><span>' + sideTag(r, x.g) + gLink(r, x.g) + '</span><span class="num">' + esc(T('opi.holeN', fmtN(x.n))) + ' <span class="note">' + pct(x.n / d.n) + '</span></span></span>' + duel('', x.k, x.l, fmtN) +
        '<span class="note">' + esc(T('opi.foesLast', ymd(x.last))) + (x.sys ? ' · ' + sysHtml(x.sys) : '') + '</span></li>';
    }).join('') + '</ul>', false, help);
  }
  function isAlt(r, id) { return ((r.mbx && r.mbx.alts) || []).filter(function (x) { return x.id === id && x.level === 'high'; })[0]; }
  function helpHtml(r) {
    var d = r.deep && r.deep.help, C = !d && r.cover && r.cover.help, ships = shipTable(), help = [T('opi.helpNote', DEEP.small), T('opi.helpTest', DEEP.who, pct(DEEP_TEST.join[0]), pct(DEEP_TEST.join[1]), pct(DEEP_TEST.ship))];
    if (C) return S.bare ? '' : cover(r, 'help', 2, T('opi.helpN', fmtN(C.n), fmtN(C.grew)), C.rows.map(function (n, i) { return cvRow(i, 1, '', T('opi.helpCame', fmtN(n))); }));
    if (!d) return r.deep && 'help' in r.deep ? secT('help', 2, '<p class="note">' + esc(T('opi.help0')) + '</p>', true, help) : '';
    return secT('help', 2, lead(esc(T('opi.helpN', fmtN(d.n), fmtN(d.grew)))) + '<div class="opi-facts"><ul><li><span class="opi-tn">' + esc(T('opi.helpMin')) + '</span><b>' + esc(T('opi.helpMinV', fmtN(d.min))) + '</b></li><li><span class="opi-tn">' + esc(T('opi.helpMore')) + '</span><b>' + esc(T('opi.helpMoreV', fmtN(d.more))) + '</b></li></ul></div>' +
      (d.list.length ? '<div class="fac-sub">' + esc(T('opi.helpWho')) + '</div><ul class="opi-alts opi-bats">' + d.list.map(function (x) {
        var a = isAlt(r, x.id);
        return '<li><span class="opi-bat-h"><span>' + face(x.id) + ' ' + zkA('character', x.id, nameOf(r, x.id)) + (a ? ' <span class="opi-tag opi-alv-high">' + esc(T('opi.helpAlt')) + '</span>' : '') + '</span><span class="num">' + esc(T('opi.helpCame', fmtN(x.n))) + '</span></span>' +
          '<span class="note opi-help-s"><span>' + esc(T('opi.helpMinV', fmtN(x.min))) + '</span>' + x.hulls.map(function (t) { return '<span>' + icon(t, 18) + esc(shipName(ships, t)) + '</span>'; }).join('') + '</span></li>';
      }).join('') + '</ul>' : ''), false, help);
  }
  function altdHtml(r) {
    var d = r.deep && r.deep.alts, C = !d && r.cover && r.cover.alts, help = [T('opi.altdNote')];
    if (C) return S.bare ? '' : cover(r, 'altd', 2, T('opi.cvAlts', fmtN(C.length)), C.slice(0, 5).map(function (x, i) { return cvRow(i, 1, '<span class="cv-n">' + face(x[0]) + ' ' + esc(nameOf(r, x[0])) + '</span>', T('opi.holeN', fmtN(x[1]))); }));
    if (!d) return '';
    if (!d.length) return secT('altd', 2, '<p class="note">' + esc(T('opi.altd0')) + '</p>', true, help);
    var line = function (k, v) { return v ? '<li><span class="note">' + esc(T(k)) + '</span><span>' + v + '</span></li>' : ''; };
    return secT('altd', 2, '<ul class="opi-alts opi-bats">' + d.map(function (x) {
      return '<li><span class="opi-bat-h"><span>' + face(x.id) + ' ' + zkA('character', x.id, nameOf(r, x.id)) + '</span><span class="num">' + esc(T('opi.holeN', fmtN(x.n))) + '</span></span><ul class="opg-facts">' +
        line('opi.altdFoe', x.foes.map(function (y) { return '<span class="opi-nb">' + gLink(r, y.g) + ' <span class="note">' + esc(fmtN(y.n)) + '</span></span>'; }).join(', ')) +
        line('opi.s.help', x.help && esc(T('opi.altdHelp', fmtN(x.help.n), fmtN(x.help.grew), fmtN(x.help.min)))) +
        line('opi.helpWho', x.help && x.help.list.map(function (y) { return zkA('character', y.id, nameOf(r, y.id)); }).join(', ')) +
        line('opg.time', esc(hours3(x.at) + ' (' + T('opi.eve') + ')')) + '</ul></li>';
    }).join('') + '</ul>', false, help);
  }
  // one line under the first page: what stands covered on a later one
  function peekHtml(r, at, fly) {
    var C = r.cover || {}, l = [['fly', fly], ['foes', C.foes && C.foes.rows.length], ['help', C.help && C.help.rows.length], ['altd', C.alts && C.alts.length]].filter(function (x) { return x[1]; });
    return '<p class="opi-peek">' + gem(C.foes || (fly && flyN(r) < FLY[1]) ? 'Ruby' : 'Obsidian', 14) + '<span>' + esc(T('opi.cvPeek')) + ': ' + l.map(function (x) { return '<b>' + esc(T('opi.s.' + x[0])) + '</b>'; }).join(' · ') + '</span><button type="button" class="link" data-opi-at="' + at + '">' + esc(T('opi.cvSee')) + '</button></p>';
  }
  // bare: without the covered cards, for a page that is saved
  function reportHtml(r, bare) {
    S.bare = bare; try { return drawReport(r); } finally { S.bare = false; }
  }
  function onlyCovers(h) { var n = (h.match(/<section class="opi-sec/g) || []).length; return n > 0 && n === (h.match(/<section class="opi-sec opi-s-\w+ opi-cover/g) || []).length; }
  function drawReport(r) {
    var ships = shipTable();
    CUR = r; eveTime(r);
    var W = r.wide || r, src = r.n ? T('opi.src', fmtN(W.n), stamp(W.from), stamp(W.to), T('opi.eve')) : T('opi.srcStats');
    var none1 = function (x) { return x.slice(0, 90).indexOf(' opi-none') > 0; }, full = function (l) { return l.filter(Boolean).filter(function (x) { return !none1(x); }); };
    var a = [skillHtml(r), hoursHtml(r), styleHtml(r, ships), shipsHtml(r, ships), withHtml(r), altsHtml(r), foesHtml(r), helpHtml(r), altdHtml(r)], fly = likely(r, ships).map(function (x) { return flyCard(r, ships, x); }),
      b = [fightHtml(r), capHtml(r, ships), fitsHtml(r, ships), fleetHtml(r, ships), groupHtml(r, ships), relHtml(r), holesHtml(r), recentHtml(r, ships), knownHtml(r)];
    // owner: one long picture cannot be pasted anywhere. Three cards to a slide, and each slide is a picture of its own:
    // the findings, the pilot, the likely fits together, then the rest; cards with nothing to say share the last slide
    var row3 = function (l, n) { var o = []; n = n || ROW; for (var i = 0; i < l.length; i += n) o.push('<div class="opi-grid">' + l.slice(i, i + n).join('') + '</div>'); return o; };
    var tall = function (x) { return x.slice(0, 90).indexOf(' data-fly=') > 0; };   // a doctrine with its fit; two rows of the others fit on a slide
    var first = insightHtml(r, ships), none = a.concat(b).filter(none1), G = fleetCards(r, ships), K = corpCards(r, ships), lead3 = [];
    // a group's cards for members come right after the summary, with the commanders and regulars beside them
    if (G) { first = G.sum; fly = G.docs;
      if (K.length) lead3 = K.concat(G.fc || [], G.core || []); else a = [G.fc, G.core].filter(Boolean).concat(a); }
    a = full(a); b = full(b);
    while (lead3.length % ROW && a.length) lead3.push(a.shift());
    if (!G) { fly = fly.concat(flyCover(r, ships) || []); while (fly.length % ROW && b.length) fly.push(b.shift()); }   // the covered ones beside them
    while (a.length % ROW && b.length) a.push(b.shift());   // no half-empty row while there is something to put there
    if (b.length % ROW && b.length % ROW + none.length <= ROW) b = b.concat(none.splice(0));   // the last slide has room for them
    var slides = (first ? [first] : []).concat(row3(lead3), G ? row3(fly.filter(tall)).concat(row3(fly.filter(function (x) { return !tall(x); }), 2 * ROW)) : [], row3(a), G ? [] : row3(fly), row3(b), none.length ? ['<div class="opi-grid">' + none.join('') + '</div>'] : []);
    if (r.found && slides.length) slides[0] = first ? slides[0] + moreHtml(r) : slides[0].replace(/<\/div>$/, moreHtml(r).replace(/\$/g, '$$$$') + '</div>');   // beside three cards it fills the fourth place
    var hid = slides.map(function (h) { return h.indexOf(' opi-cover ') > 0; }).indexOf(true);
    if (hid > 0) slides[0] += peekHtml(r, hid, flyMore(r, ships).length);
    var at = Math.min(S.slide, slides.length - 1);
    var gap = r.miss ? '<p class="note opi-miss" role="status">' + esc(T('opi.miss', fmtN(r.miss))) + ' <button type="button" class="mbtn" data-opi-more' + (S.busy ? ' disabled' : '') + '>' + esc(T('opi.missGo')) + '</button></p>' : '';
    return '<article class="opi-rep">' + headHtml(r) + gap + navHtml(slides, at) + slides.map(function (h, i) { return '<div class="opi-slide" data-slide="' + i + '"' + (onlyCovers(h) ? ' data-cover' : '') + (i === at ? '' : ' hidden') + '>' + h + '</div>'; }).join('') + tip(T('opi.q.src'), [src]) + '</article>';
  }
  // ---- slides ----
  var ROW = 3, SHOT_W = 1240;
  function navHtml(slides, at) {
    var titles = slides.map(function (h) { return (h.match(/<h4><span>[^<]*/g) || []).map(function (x) { return x.slice(10); }).filter(function (x, i, l) { return l.indexOf(x) === i; }).join(', '); });   // already escaped
    return '<nav class="opi-nav" aria-label="' + esc(T('opi.sl.nav')) + '"><div class="opi-pages"><button type="button" class="mbtn" data-opi-to="-1"' + (at ? '' : ' disabled') + '>‹ ' + esc(T('opi.sl.prev')) + '</button>' +
      titles.map(function (x, i) { return '<button type="button" class="mbtn opi-page" data-opi-at="' + i + '"' + (i === at ? ' aria-current="page"' : '') + ' title="' + x + '" aria-label="' + (i + 1) + ': ' + x + '">' + (i + 1) + '</button>'; }).join('') +
      '<button type="button" class="mbtn" data-opi-to="1"' + (at < slides.length - 1 ? '' : ' disabled') + '>' + esc(T('opi.sl.next')) + ' ›</button></div>' +
      '<div class="opi-shots">' + '<button type="button" class="mbtn" data-opi-link>' + esc(T('opi.sh.copy')) + '</button><button type="button" class="mbtn" data-opi-short>' + esc(T('opi.sh.short')) + '</button>' + (root.wcDesktop ? '' : '<button type="button" class="mbtn" data-opi-web>' + esc(T('opi.sl.web')) + '</button>') +
      '<button type="button" class="mbtn" data-opi-shot="copy">' + esc(T('opi.sl.copy')) + '</button>' + (root.wcDesktop ? '' : '<button type="button" class="mbtn" data-opi-shot="save">' + esc(T('opi.sl.save', slides.filter(function (h) { return !onlyCovers(h); }).length)) + '</button>') +
      '<span class="note" id="opiShotMsg" role="status"></span></div></nav>';
  }
  function slideTo(i) {
    var l = S.el.querySelectorAll('.opi-slide'), nav = S.el.querySelector('.opi-nav');
    if (!l.length || i < 0 || i >= l.length) return;
    S.slide = i;
    [].forEach.call(l, function (x, k) { x.hidden = k !== i; });
    [].forEach.call(nav.querySelectorAll('[data-opi-at]'), function (b) { if (+b.dataset.opiAt === i) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    nav.querySelector('[data-opi-to="-1"]').disabled = !i; nav.querySelector('[data-opi-to="1"]').disabled = i === l.length - 1;
    nav.querySelector('#opiShotMsg').textContent = '';
    if (nav.getBoundingClientRect().top < 0 && nav.scrollIntoView) nav.scrollIntoView({ block: 'start' });
  }
  // a slide as a picture: the pilot's header, the slide, and a line that says where it is from. Notes and controls are
  // left out; a chosen place is written as text
  function shotNode(i) {
    var l = S.el.querySelectorAll('.opi-slide'), box = document.createElement('div'), s = l[i].cloneNode(true), pl = s.querySelector('.opi-place');
    box.className = 'opi-rep opi-shot';
    placeText(pl, l[i]);
    [].forEach.call(s.querySelectorAll('details,.opi-mod-name,.opi-more,.opi-peek,.opi-cover button'), function (x) { x.remove(); });
    s.hidden = false;
    box.appendChild(S.el.querySelector('.opi-top').cloneNode(true)); box.appendChild(s);
    var f = document.createElement('p'); f.className = 'opi-shot-foot';
    f.textContent = modelName() + ' · catseye-eve.github.io/CatsEye · ' + ymd(S.rep.at || Date.now()) + (l[i].hasAttribute('data-cover') ? '' : ' · ' + (shotPages().indexOf(i) + 1) + '/' + shotPages().length);
    box.appendChild(f);
    return box;
  }
  // the slides worth a picture: not one of covered cards alone
  function shotPages() { return [].map.call(S.el.querySelectorAll('.opi-slide'), function (x, i) { return x.hasAttribute('data-cover') ? -1 : i; }).filter(function (i) { return i >= 0; }); }
  function placeText(pl, source) {
    var said = [];
    if (pl) {
      if (S.place) [].forEach.call(source.querySelectorAll('.opi-place label'), function (x) {
        var f = x.querySelector('input,select'), v = f.tagName === 'SELECT' ? (f.options[f.selectedIndex] || {}).text : f.value;
        if (v) said.push(x.querySelector('span').textContent + ' ' + v);
      });
      var p = document.createElement('p'); p.className = 'opi-pl-fx'; p.textContent = said.join(' · ');
      pl.replaceWith(p); if (!said.length) p.remove();
    }
  }
  // Export all slides in one file. No upload, login details, input drafts or stored character list.
  function saveWeb() {
    var r = S.rep, msg = S.el.querySelector('#opiShotMsg'), btn = S.el.querySelector('[data-opi-web]');
    if (!r || !msg || !btn || btn.disabled) return;
    var box = document.createElement('div');
    box.innerHTML = reportHtml(r, true);
    var pending = [].some.call(box.querySelectorAll('[data-fly]'), function (b) {
      var id = b.dataset.fly;
      return !S.flyBad[id] && (!r.fly || r.fly[id] === undefined);
    });
    if (r.part || pending) { msg.textContent = T('opi.sl.wait'); return; }   // still being read: half a report is not handed on
    box.querySelectorAll('[data-opi-refit],[data-opi-more],.opi-more').forEach(function (b) { b.remove(); });
    placeText(box.querySelector('.opi-place'), box);
    var opts = { name:r.name, lang:S.c.lang(), date:stamp(r.at), full:T('opi.sl.full'), copy:T('room.copyLink'), copied:T('room.copied') };
    var filename = shotName(0).replace(/-1\.png$/, '.html');
    btn.disabled = true; msg.textContent = T('opi.sl.making');
    return Promise.resolve(root.WCShot || S.c.loadScript('app/shot.js')).then(function () {
      return root.WCShot.web(box.firstElementChild, opts);
    }).then(function (blob) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      msg.textContent = T('opi.sl.saved');
    }).catch(function () { msg.textContent = T('opi.sl.fail'); }).then(function () { btn.disabled = false; });
  }
  function shoot(i) {
    return Promise.resolve(root.WCShot || S.c.loadScript('app/shot.js')).then(function () { return root.WCShot.png(shotNode(i), { in: S.el, width: SHOT_W, scale: 2 }); });
  }
  function shotName(i) { return 'catseye-' + S.rep.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '-' + (i + 1) + '.png'; }
  function shotGo(what) {
    var say = function (k) { var m = S.el.querySelector('#opiShotMsg'); if (m) m.textContent = T(k); };
    var fail = function () { say(what === 'copy' && !root.wcDesktop ? 'rp.imgFail' : 'rp.imgFailNoSave'); }, pages = shotPages(), n = pages.length;
    say('rp.imgMaking');
    if (what === 'copy') {
      // the picture is handed over as a promise so the copy still counts as the click (Safari)
      try { return navigator.clipboard.write([new root.ClipboardItem({ 'image/png': shoot(S.slide) })]).then(function () { say('rp.imgCopied'); }, fail); } catch (e) { fail(); return Promise.resolve(); }
    }
    var step = function (i) {
      return i >= n ? say('rp.imgSaved') : shoot(pages[i]).then(function (b) {
        var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = shotName(i);
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        return new Promise(function (ok) { setTimeout(ok, 350); });   // browsers drop downloads that start together
      }).then(function () { return step(i + 1); });
    };
    return step(0).catch(fail);
  }

  // ---------- the first page as a link (app/opshare.js) ----------
  // The one who opens it sees the page at once, without a login or a count; the button under it runs the whole analysis in
  // their own browser, with their own tier. What is copied is a short text and the link behind a word of it.
  var SHARE = 'https://catseye-eve.github.io/d/#op=', MESSAGE = 1950, SHARED_ALTS = [10, 6, 3, 0];   // Discord: 2,000 characters
  function loadShare(c) { return Promise.resolve(root.WCOpShare || c.loadScript('app/opshare.js')).then(function () { return root.WCOpShare; }); }
  function md(s) { return String(s).replace(/([\\*_~`|[\]<>])/g, '\\$1'); }   // a name is no formatting
  function regionName(r, k) { return k.slice(0, 2) === 'wh' ? T('opi.whCls', k.slice(2)) : (S.c.regionName && S.c.regionName(+k)) || r.names['r' + k] || k; }
  function shareText(r, url) {
    var ships = shipTable(), N = r.duet && r.duet.next, g = r.grp, f = r.found || {}, l = ['**' + md(r.name) + '**' + (r.ticker ? ' [' + md(r.ticker) + ']' : '') + ' · Cat’s Eye'];
    var eve = function (h) { return hours3(h) + ' (' + T('opi.eve') + ')'; };
    if (r.kind === 'character') {
      if (r.risk) l.push(T('opi.sh.risk', r.risk.level, T('opi.rb' + r.risk.band)));
      var P = N ? [[N.hull, NEXT_MIN.hull, function (k) { return md(shipName(ships, +k)); }], [N.block, NEXT_MIN.block, function (k) { return eve(+k * 3); }], [N.region, NEXT_MIN.region, function (k) { return md(regionName(r, k)); }]] : [];
      P = P.filter(function (x) { return x[0] && x[0].top.length && x[0].chance >= x[1]; }).map(function (x) { return x[2](x[0].top[0].key); });
      if (P.length) l.push(T('opi.in.next') + ': ' + P.join(' · '));
      var al = ((r.mbx && r.mbx.alts) || []).filter(function (x) { return x.comes && x.comes.p >= COME_MIN; }).sort(function (a, b) { return b.comes.p - a.comes.p; }).slice(0, 3);
      if (al.length) l.push(T('opi.come.t') + ': ' + al.map(function (x) { var h = x.comes.hulls[0]; return md(nameOf(r, x.id)) + ' ' + pct(x.comes.p) + (h ? ' (' + md(shipName(ships, h[0])) + ')' : ''); }).join(', '));
    } else {
      var a = [], docs = f.docs || (g && g.docs.length), fcs = f.fcs || (g && g.fcs.length);
      if (g && g.med) a.push(T('opg.size') + ' ' + T('opg.people', fmtN(g.med)));
      if (r.hours) a.push(T('opg.time') + ' ' + eve(r.hours.peak));
      if (a.length) l.push(a.join(' · '));
      if (docs || fcs) l.push(T('opg.main') + ' ' + T('opi.sh.docs', fmtN(docs || 0)) + ' · ' + T('opg.fc') + ' ' + T('opi.sh.fcs', fmtN(fcs || 0)));
    }
    return l.join('\n') + '\n[' + T('opi.sh.open') + '](<' + url + '>)';
  }
  // the text to paste; with very many alts the last ones stay out, so that it fits into one message
  function shareMessage(r) { return shareFull(r).then(function (x) { return x.text; }); }
  function shareFull(r) {
    return loadShare(S.c).then(function (X) {
      var turn = function (i) {
        return root.WCUtil.pack(X.pack(r, { tier: readerTier(r), alts: SHARED_ALTS[i], main: mainId(r), come: COME_MIN })).then(function (tok) {
          var s = shareText(r, SHARE + tok);
          return s.length > MESSAGE && i + 1 < SHARED_ALTS.length ? turn(i + 1) : { text: s, token: tok };
        });
      };
      return turn(0);
    });
  }
  // The plain link: six characters behind the page's address, the text waits on the server. Without an answer from there the
  // link holds the numbers itself and is about 115 characters long (short() of app/opshare.js)
  function shortLink(r) {
    return shareFull(r).then(function (x) {
      var X = root.WCOpShare;
      return X.save(x.token).then(function (code) { return X.PAGE + code; }, function () { return SHARE + X.short(r, { tier: readerTier(r), main: mainId(r) }); });
    });
  }
  function shareGo(brief) {
    var r = S.rep, say = function (k) { var m = S.el.querySelector('#opiShotMsg'); if (m) m.textContent = T(k); };
    if (!r) return Promise.resolve();
    if (r.part) { say('opi.sh.wait'); return Promise.resolve(); }
    var job = brief ? shortLink(r) : shareMessage(r);
    return root.WCUtil.copyLater(job, root).then(function () { say(brief ? 'opi.sh.shortDone' : 'opi.sh.done'); }, function () { say('opi.sh.fail'); });
  }
  // The names a short link leaves out and the all-time totals: one question to zKillboard, which the whole analysis asks as
  // well and then finds answered, and one to ESI
  function fill(r) {
    var c = S.c, get = function (p) { return Promise.resolve(p).catch(function () { return null; }); };
    return get(c.zk && c.zk(ZK + '/api/stats/' + KINDS[r.kind] + '/' + r.id + '/kills/')).then(function (st) {
      if (st && st.info) {
        var x = analyze(r.kind, r.id, st, [], Date.now(), shipTable());
        ['name', 'ticker', 'corp', 'ally', 'sec', 'born', 'members', 'corps', 'totals', 'week'].forEach(function (k) { if (x[k]) r[k] = x[k]; });
        r.brief = false;
      }
      return get(named(c, r, [r.id, r.corp, r.ally].concat(((r.mbx && r.mbx.alts) || []).map(function (y) { return y.id; }))));
    }).then(function () { if (r.names[r.id] && r.name === String(r.id)) r.name = r.names[r.id]; });
  }
  // a: what the token of a link held, the token itself when it is a short one or six characters of the server, null when it
  // could not be read
  function shared(a) {
    if (!S.el) return Promise.resolve();
    var bad = function () { S.share = null; S.err = T('share.bad'); draw(); };
    if (!a) { bad(); return Promise.resolve(); }
    return loadShare(S.c).then(function (X) {
      if (typeof a === 'string' && X.CODE.test(a)) {
        S.share = S.rep = null; S.err = T('opi.sh.load'); draw();
        var here = function () { return !S.busy && !S.rep && !S.share; };   // nothing else was opened meanwhile
        return X.load(a).then(function (tok) { return root.WCUtil.unpack(tok).catch(function () { return null; }).then(function (p) { return !here() ? null : p && (p.k === 'ds' || p.k === 'lc') ? (S.err = S.q = '', draw(), root.WCUtil.openShared(p, a)) : shared(p); }); },   // a scan or a local list has its own page
          function (e) { if (here()) { S.err = T(e.status === 404 ? 'opi.sh.gone' : 'opi.sh.off'); draw(); } });
      }
      var brief = typeof a === 'string', r = brief ? X.open(a) : X.unpack(a);
      S.share = r; S.token = a; S.rep = null; S.err = ''; S.pick = null; S.q = r.name; S.from = '';
      return Promise.all([S.c.loadShips && S.c.loadShips(), root.WCKnown && root.WCKnown.load(S.c.loadScript)]).catch(function () { /* numbers for names */ }).then(function () {
        if (!brief) return draw();
        var shown = function () { if (S.share === r) { S.q = r.name; draw(); } }, job = fill(r).then(shown);
        return Promise.race([job, new Promise(function (ok) { setTimeout(ok, 1500); }).then(shown)]);   // the numbers do not wait for a slow answer
      });
    }).catch(bad);
  }
  function sharedHtml(r) {
    var ships = shipTable(), g = gate(S.c, Date.now()), who = g.who || (S.c.sso && S.c.sso.current && S.c.sso.current()), one = r.kind === 'character', place = S.place, body;
    CUR = r;
    if (one) {
      ((r.duet.next && r.duet.next.region.top) || []).forEach(function (x) { r.names['r' + x.key] = regionName(r, x.key); });
      S.place = null;   // the place the reader chose for another pilot: the link has no record to work it out from
      try { body = insightHtml(r, ships); } finally { S.place = place; }
    } else {
      var q = r.sum, tile = function (k, b, s) { return '<div class="opi-tile"><span class="opi-tn">' + esc(k) + '</span><b>' + esc(b) + '</b><span class="opi-ts">' + s + '</span></div>'; };
      var from = '<span class="opi-tag tier-name tier-ruby">' + esc(T('opi.sh.from')) + '</span>', facts = [];
      if (q.steady) facts.push([T('opg.steady'), esc(T('opg.steadyV', fmtN(q.steady), fmtN(q.pilots)))]);
      if (r.systems.length) facts.push([T('opi.gl.sys'), r.systems.map(function (x) { return sysHtml(x[0]); }).join('<i class="opi-dot"> · </i>')]);
      body = sec('gsum', '<div class="opi-tiles">' + tile(T('opg.main'), T('opi.sh.docs', fmtN(q.docs)), '') + tile(T('opg.fc'), T('opi.sh.fcs', fmtN(q.fcs)), q.fcs ? from : '') +
        (q.med ? tile(T('opg.size'), T('opg.people', fmtN(q.med)), esc(T('opg.max', fmtN(q.max)))) : '') + (r.hours ? tile(T('opg.time') + ' (' + T('opi.eve') + ')', hours3(r.hours.peak), esc(T('opg.timeS', pct(r.hours.share)))) : '') + '</div>' +
        (facts.length ? '<div class="opi-facts"><ul>' + facts.map(function (x) { return '<li><span class="opi-tn">' + esc(x[0]) + '</span><span>' + x[1] + '</span></li>'; }).join('') + '</ul></div>' : ''));
    }
    var left = one ? g.pilot : g.group, count = !who ? T('opi.sh.login') : g.free ? T('opi.sh.free') : left ? T(one ? 'opi.sh.left1' : 'opi.sh.left2', left) : T('opi.resetIn', hoursLeft(untilReset(Date.now())));
    return '<div class="opi-bar-top"><span class="note">' + esc(T('opi.sh.asof', stamp(r.at))) + '</span><button type="button" class="link" id="opiClose">' + esc(T('opi.close')) + '</button></div>' +
      '<article class="opi-rep">' + headHtml(r) + '<div class="opi-slide">' + body + '</div><section class="opi-sec opi-sh"><h4><span>' + esc(T('opi.sh.more')) + '</span></h4><p>' + esc(T(one ? 'opi.sh.what1' : 'opi.sh.what2')) + '</p>' +
      '<div class="opi-sh-go"><button type="button" class="mbtn" data-opi-shfull>' + esc(T('opi.sh.go')) + '</button><span class="note">' + esc(count) + '</span></div><p class="note">' + esc(T('opi.sh.note')) + '</p>' +
      (!one && !g.free ? '<p class="note">' + esc(T('opi.sh.tier')) + '</p>' + tierTable() : '') + '</section></article>';
  }
  // what players know and killmails do not show: the form under a pilot's report (app/optell.js)
  var tellOn = null;
  function tell() {
    var c = S.c;
    if (tellOn || !S.rep || S.rep.kind !== 'character') return;
    if (root.WCTell) {
      root.WCTell.init(c, { esc: esc, face: face, link: function (id, n) { return zkA('character', id, n); }, rep: function () { return S.rep; } }, function () { if (!S.busy) draw(); });
    } else if (c.loadScript) {
      tellOn = Promise.resolve(c.loadScript('app/optell.js')).then(function () { tellOn = null; if (root.WCTell) tell(); }, function () { tellOn = null; });
    }
  }
  function draw() {
    var el = S.el, c = S.c;
    if (!el || !c) return;
    if (S.share && !S.busy) { el.innerHTML = sharedHtml(S.share); return; }
    var now = Date.now(), g = gate(c, now), who = g.who || (c.sso && c.sso.current && c.sso.current());
    var at = document.activeElement, focus = at && (at.id === 'opiQ' || at.id === 'opiTellA') ? [at.id, at.selectionStart] : null;
    var h = (S.from === 'local' ? '<button type="button" class="mbtn opi-back" id="opiBack">← ' + esc(T('opi.closeLocal')) + '</button>' : '') + '<div class="opi-form"><textarea id="opiQ" rows="' + boxRows(S.q) + '" autocomplete="off" spellcheck="false" maxlength="200000" placeholder="' + esc(T('opi.ph')) + '" aria-label="' + esc(T('opi.ph')) + '">' + esc(S.q) + '</textarea>' +
      '<button type="button" id="opiGo"' + (S.busy ? ' disabled' : '') + '>' + esc(goText()) + '</button>' +
      (who || !(c.sso && c.sso.available && c.sso.available()) ? '' : '<button type="button" class="mbtn" id="opiLogin">' + esc(T('opi.loginBtn')) + '</button>') + '</div>';
    var line = !who ? T('opi.login', LIMIT.pilot, LIMIT.group) : g.free ? freeLine(who, g.free) : T('opi.left', who.name, g.pilot, g.group) + (g.pilot && g.group ? '' : ' · ' + T('opi.resetIn', hoursLeft(untilReset(now))));
    var need = S.err && S.err === line;   // "log in first" is the line itself, only marked
    h += '<div class="opi-limit"><span class="note' + (need ? ' opi-err" role="status' : '') + '">' + esc(line) + '</span>' + (g.free ? '' : '<button type="button" class="mbr" data-opi-tiers>' + esc(T('opi.mbr')) + '</button>' + tip(T('opi.q.limit'), [T('opi.limitNote', LIMIT.pilot, LIMIT.group, resetAt())])) +
      (who ? '<button type="button" class="mbtn opi-own" data-opi-own' + (S.busy ? ' disabled' : '') + '>' + gem('Obsidian', 14) + esc(T('opc.go')) + '</button>' : '') + '</div>' + tierTable();
    var before = saved(c, who, now).map(function (x) { return x.r; }).filter(function (r) { return !S.rep || targetKey(r) !== targetKey(S.rep); });
    if (before.length && !S.busy) h += '<div class="opi-pick"><span class="note">' + esc(T('opi.today')) + '</span>' + before.map(function (r) { return '<button type="button" class="mbtn" data-opi-old="' + esc(targetKey(r)) + '">' + esc(r.name) + '</button>'; }).join('') + '</div>';
    if (S.busy) h += '<p class="note" role="status">' + esc(T(S.rep && S.rep.part ? 'opi.part' : 'opi.busy')) + '</p>';
    if (S.err && !need) h += '<p class="note opi-err" role="status">' + esc(S.err) + '</p>';
    if (S.pick) h += '<div class="opi-pick"><p class="note">' + esc(T(S.pick.length ? 'opi.pick' : 'opi.none', S.q)) + '</p>' + S.pick.map(function (x, i) {
      return '<button type="button" class="mbtn" data-opi-pick="' + i + '">' + esc(T('opi.kind.' + x.kind)) + ' · ' + esc(x.name) + '</button>';
    }).join(' ') + '</div>';
    if (S.rep) h += '<div class="opi-bar-top"><button type="button" class="link" id="opiClose">' + esc(T('opi.close')) + '</button></div>' + reportHtml(S.rep) + (root.WCTell && !S.busy ? root.WCTell.html(S.rep) : '');
    el.innerHTML = h;
    if (focus) { var q = el.querySelector('#' + focus[0]), to = q && (focus[0] === 'opiQ' ? q.value.length : focus[1]); if (q) { q.focus(); q.setSelectionRange(to, to); } }
    needFits();
  }
  // which tier a report is from. Reports kept from before there were tiers say nothing
  function price(v) { return isk(v).replace(/ ISK$/, ''); }   // the line around it says ISK
  function plan() { return S.c && S.c.sso && S.c.sso.PLAN; }
  // how to pay, in the short lines players know from zKillboard's payments page (owner). at: the first tier to price, when the
  // table is not beside it
  function howTo(at) {
    var P = plan(), li = function (k, v) { return '<li><span class="note">' + esc(T(k)) + '</span><span>' + v + '</span></li>'; };
    if (!P) return '';
    return '<div class="opi-how"><b>' + esc(T('opi.moreHow')) + '</b><ul class="opg-facts">' +
      (at ? li('opi.how.price', TIERS.slice(at).map(function (x) { return esc(T('opi.how.price' + x, price(P.tiers[x].isk))); }).join('<br>')) : '') +
      li('opi.how.to', '<b>' + esc(P.to.name) + '</b>') + (at < 2 ? li('opi.how.amount', esc(T('opi.how.amountV', price(P.tiers.Ruby.isk * 15), 15))) : '') + li('opi.how.note', esc(T('opi.how.noteV'))) + li('opi.how.when', esc(T('opi.how.whenV'))) + li('opi.how.ally', esc(T('opi.how.allyV'))) +
      '</ul><a href="' + DISCORD + '" target="_blank" rel="noopener">' + esc(T('opi.moreAsk')) + '</a></div>';
  }
  // the three tiers side by side, a line for each thing they show (owner: "모델을 각각 비교하는 표 한장으로")
  function tierTable() {
    var P = plan(), yes = '<span class="opi-y" role="img" aria-label="' + esc(T('opi.tb.yes')) + '">✓</span>', no = '<span class="opi-x" role="img" aria-label="' + esc(T('opi.tb.no')) + '">✕</span>', mine = S.c ? gate(S.c, Date.now()).free : false, now = vip(mine) ? -1 : tierOf(mine);
    var head = function (k) { return '<tr class="opi-tt-g"><th colspan="4" scope="colgroup">' + esc(T(k)) + '</th></tr>'; };
    var row = function (k, v) { return '<tr><th scope="row">' + esc(T(k)) + '</th>' + v.map(function (x, i) { return '<td' + (i === now ? ' class="on"' : '') + '>' + (x === 1 ? yes : x === 0 ? no : esc(x)) + '</td>'; }).join('') + '</tr>'; };
    // what every tier has, on one line (owner, 2026-12-24, on "가격을 맨 위로, 이용 횟수도 위로, 똑같은 줄 합치기": "응 좋아")
    var all = [['opi.tb.gPilot', T('opi.tb.pilot')], ['opi.tb.gGroup', T('opi.tb.base') + ' · ' + T('opi.tb.count')], ['opi.tb.span', T('opi.tb.days', 90)]].map(function (x) { return '<small><b>' + esc(T(x[0])) + ':</b> ' + esc(x[1]) + '</small>'; }).join('');
    // the ring round the portrait as it turns, on the reader's own portrait; a plain figure without a login or a network
    // (owner, 2026-12-24: "테두리 효과를 등급비교표에 넣어주면 좋을거같고")
    var me = S.c && S.c.sso && S.c.sso.current && S.c.sso.current();
    var ring = '<tr class="opi-tt-r"><th scope="row">' + esc(T('opi.tb.ring')) + '</th>' + TIERS.map(function (x, i) {
      return '<td' + (i === now ? ' class="on"' : '') + '><span role="img" aria-label="' + esc(T(i ? 'opi.tb.yes' : 'opi.tb.no')) + '" class="' + (i ? 'tier-ring tier-' + x.toLowerCase() : 'tier-none') + '" style="--at:-' + Date.now() % 7000 + 'ms"><span class="opi-tf"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15" r="7"/><path d="M5 40c0-10 6-15 15-15s15 5 15 15z"/></svg>' +
        (me ? '<img src="https://images.evetech.net/characters/' + (+me.id) + '/portrait?size=64" width="40" height="40" alt="">' : '') + '</span></span></td>';
    }).join('') + '</tr>';
    var day = function (n) { return [T('opi.tb.day', n), T('opi.tb.any'), T('opi.tb.any')]; };
    return '<details class="tip opi-help" id="opiTiers"' + (S.tiers ? ' open' : '') + '><summary>' + esc(T('opi.tb.t')) + '</summary>' + (vip(mine) ? '<p class="opi-vip">' + gem('VIP', 24) + '<span>' + esc(T('opi.tb.vip')) + '</span></p>' : '') + '<table class="opi-tt"><thead><tr><td></td>' +
      TIERS.map(function (x, i) { return '<th scope="col"' + (i === now ? ' class="on"' : '') + '>' + gem(x, 36) + x + (i === now ? '<small>' + esc(T('opi.tb.now')) + '</small>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (P ? row('opi.tb.cost', [T('opi.tb.free'), price(P.tiers.Ruby.isk), price(P.tiers.Obsidian.isk)]).replace('<tr>', '<tr class="opi-tt-p">') + row('opi.tb.whom', [T('opi.tb.wAll'), T('opi.tb.wOne'), T('opi.tb.wCorp')]) : '') +
      head('opi.tb.gUse') + row('opi.tb.gPilot', day(LIMIT.pilot)) + row('opi.tb.gGroup', day(LIMIT.group)) + row('opl.title', day(LOCAL)) +
      '<tr class="opi-tt-a"><th colspan="4" scope="row"><span class="opi-y" aria-hidden="true">✓</span> ' + esc(T('opi.tb.all')) + all + '</th></tr>' +
      head('opi.tb.gLook') + ring + row('opi.tb.promo', [0, 1, 1]) +
      head('sso.sync') + row('opi.tb.sync', [0, 1, 1]) +
      head('util.preview') + row('opi.tb.prev', [0, 1, 1]).replace('</th>', ' <a href="' + PREVIEW + '" target="_blank" rel="noopener">' + esc(T('opi.tb.prevGet')) + ' ↗</a></th>') +
      head('opi.tb.gPilot') + row('opi.tb.fly', FLY.map(function (n) { return T('opi.tb.upto', n); })) + row('opi.tb.foes', [0, 1, 1]) + row('opi.tb.help', [0, 0, 1]) + row('opi.tb.altd', [0, 0, 1]) +
      head('opi.tb.gGroup') + row('opi.tb.docs', WORTH.docs.map(function (n) { return T('opi.tb.upto', n); })) + row('opi.tb.fcs', [0, 1, 1]) + row('opi.tb.pal', WORTH.mates.map(function (n) { return n ? T('opi.tb.upto', n) : 0; })) + row('opi.tb.chg', [0, 1, 1]) + row('opi.tb.fits', [0, 0, T('opi.tb.upto', FLY_G)]) + row('opi.tb.core', [0, 0, 1]) + row('opi.tb.palX', [0, 0, 1]) + row('opi.tb.vs', [0, 0, 1]) + row('opi.tb.self', [0, 0, 1]) +
      head('opi.tb.gMap') + row('opi.tb.near', WORTH.near.map(function (n, i) { return i ? T('opi.tb.upJ', n) : T('jumps', n); })) + row('opi.tb.track', WORTH.track.map(function (n) { return T('opi.tb.upto', n); })) + row('opi.tb.far', [0, 1, 1]) + row('opi.tb.many', [0, 0, 1]) +
      head('act.title') + row('opi.tb.reg', [0, 1, 1]) +
      '</tbody></table><p>' + esc(T('opi.tb.grow')) + '</p><p class="note">' + esc(T('opi.tb.test', fmtN(WORTH.groups), fmtN(WORTH.fleets), pct(WORTH.named[0]), pct(WORTH.named[1]), pct(WORTH.named[2]), pct(WORTH.other[0]), pct(WORTH.other[1]), pct(WORTH.other[2]))) + '</p><p class="note">' + esc(T('opi.tb.note')) + '</p>' + howTo(0) + '</details>';
  }
  // the doctrines, FCs and regulars found, covered like the cards of a pilot. at: the tier the report is from
  function groupCovers(f, at, C) {
    // C: the members' cards (members()); of the report on the own corporation there is nothing to count
    var box = function (need, key, n, face, plus) {
      var l = [], i; for (i = 0; i < Math.min(3, n); i++) l.push(cvRow(i, face));
      return n > 0 && need > at ? '<div class="opi-cv-' + TIERS[need].toLowerCase() + '"><p>' + gem(TIERS[need], 13) + '<b>' + esc(T(key)) + '</b>' + (plus === null ? '' : '<span class="num">' + (plus || '') + esc(fmtN(n)) + '</span>') + '</p><ul class="opi-cv" aria-hidden="true">' + l.join('') + '</ul></div>' : '';
    };
    var D = WORTH.docs, more = function (lv) { return Math.min(f.docs, D[lv]) - D[lv - 1]; };   // how many more each tier names
    var h = box(1, 'opi.s.gdoc', more(1), 0, '+') + box(1, 'opi.tb.fcs', f.fcs, 1) + box(1, 'opi.s.pal', C.pal ? C.pal.n : 0, 0) + box(1, 'opi.s.chg', C.chg ? C.chg.n : 0, 0) +
      box(2, 'opi.s.gdoc', more(2), 0, '+') + box(2, 'opi.s.gcore', f.steady, 1) + box(2, 'opc.palX', C.palx ? C.palx.n : 0, 0) + box(2, 'opi.s.vs', C.vs ? C.vs.n : 0, 0) + box(2, 'opi.s.self', C.self ? 3 : 0, 0, null);
    return h && '<div class="opi-cvs">' + h + '</div>';
  }
  // what the higher tiers show of this corporation or alliance: how many were found, without a name. Nothing found: said, so
  // that nobody gives ISK for an empty page
  function moreHtml(r) {
    var f = r.found, C = r.cover || {}, at = Math.max(0, TIERS.indexOf(r.model)), up = TIERS.slice(at + 1).join(' · '), has = S.c ? tierOf(gate(S.c, Date.now()).free) : 0, some = f && (f.docs || f.fcs || C.chg || C.pal || C.palx || C.vs || C.self);
    if (!f || !up || (at && !some)) return '';
    if (!at && some && f.docs <= WORTH.docs[0] && !f.fcs && !C.chg && !C.pal) { at = 1; up = TIERS[2]; }   // Ruby would add nothing here, and is not offered
    var h = '<section class="opi-sec opi-more"><h4><span>' + esc(T('opi.moreHead', up)) + '</span><span class="opi-tag">' + esc(T('opi.moreTag')) + '</span></h4>';
    if (!some) return h + '<p class="note">' + esc(T('opi.moreNone', up)) + '</p></section>';
    h += '<p>' + esc(T('opi.moreFound', fmtN(f.docs), fmtN(f.fcs), fmtN(f.steady))) + '</p>' + groupCovers(f, at, C) + '<ul class="opi-moreL">' +
      [['Ruby', 'opi.moreP'], ['Obsidian', 'opi.moreD']].slice(at).map(function (x) { return '<li><b class="tier-name tier-' + x[0].toLowerCase() + '">' + x[0] + '</b> ' + esc(T(x[1])) + '</li>'; }).join('') + '</ul>';
    return h + (has > at ? '' : howTo(at + 1)) + '<div class="opi-moreB">' + (has > at ? '<button type="button" class="mbtn" data-opi-full>' + esc(T('opi.moreRun', modelName(TIERS[has]))) + '</button>' : '') +
      '<button type="button" class="mbtn" data-opi-tiers>' + esc(T('opi.tb.t')) + '</button></div></section>';
  }
  // no daily count: the owner's alliance, or opened by the owner until a day or for good (WCSSO.member)
  function freeLine(who, m) { return m.until ? T('opi.freeTill', who.name, m.until) : T('opi.freeOpen', who.name); }
  function resetAt() { return hour(11) + ' (' + T('opi.eve') + ')'; }   // downtime
  function hoursLeft(ms) { var m = Math.ceil(ms / 60000), h = Math.floor(m / 60); return h ? T('opi.hm', h, m % 60) : T('opi.m', m); }

  // why there is no report. zKillboard not answering is common, and "timeout" told nobody when to try again
  function failed(e) {
    if (e && e.until) return T(e.why === 'limit' ? 'rp.zkLimit' : 'rp.zkBusy', Math.max(1, Math.ceil((e.until - Date.now()) / 60000))) + ' ' + T('opi.unused');
    return T('opi.err', String((e && e.message) || e));
  }
  // one of today's reports again: nothing is read and nothing counted
  function reopen(k) {
    var c = S.c, now = Date.now(), who = c.sso && c.sso.current && c.sso.current(), x = saved(c, who, now).filter(function (y) { return targetKey(y.r) === k; })[0];
    if (!x) return false;
    S.share = null; S.rep = x.r; S.keep = [x.who, x.day]; S.slide = 0; S.flyBad = {}; S.err = ''; S.pick = null; S.q = x.r.name || S.q;
    tell();
    // the tables its names come from: after a reload they are not there yet, and it was drawn with type numbers for good
    // (owner, 2026-12-22: "#33697" for a Prospect). The ships first, then the modules when there are fits to name
    var show = function () { if (S.rep === x.r && !S.busy) draw(); }, lang = c.nameLang ? c.nameLang() : c.lang(), fits = x.r.fly || (x.r.duet && x.r.duet.fits && x.r.duet.fits.losses);
    if (x.r.grp && !(root.WCGroup && root.WCCorp) && c.loadScript) Promise.all([root.WCGroup || c.loadScript('app/opgroup.js'), loadCorp(c)]).then(show, function () { /* the rest of the report */ });
    if (root.WC_SHIPS) show();
    Promise.resolve(!root.WC_SHIPS && c.loadShips ? c.loadShips().then(show) : null).catch(function () { /* numbers, then */ }).then(function () { return fits ? loadItems(c, lang).then(show) : null; });
    return true;
  }
  // pilots and groups are counted apart: which of the two is used up, and what is still left
  function refused(g, k) { return g.why === 'login' ? T('opi.login', LIMIT.pilot, LIMIT.group) : !k || !(g.pilot || g.group) ? T('opi.usedShort') : pool(k) === 'group' ? T('opi.usedGroup', g.pilot) : T('opi.usedPilot', g.group); }
  function run(target) {
    var c = S.c, k = targetKey(target), g = gate(c, Date.now(), k), had = g.who && saved(c, g.who, Date.now()).filter(function (x) { return targetKey(x.r) === k; })[0];
    S.pick = null; S.err = ''; S.share = null;
    if (g.ok && had && !had.r.miss && !g.free) { reopen(k); return Promise.resolve(had.r); }
    if (!g.ok) { S.err = refused(g, k); draw(); return Promise.resolve(null); }
    S.busy = true; S.q = target.name || S.q; draw();
    var old = S.rep, drop = function () { if (S.rep && S.rep.part) S.rep = old; };
    return fetchReport(c, target, function (p) { if (vip(g.free)) p.vip = 1; S.rep = p; S.slide = 0; S.flyBad = {}; draw(); }, tierOf(g.free)).then(function (r) {
      delete r.done; if (vip(g.free)) r.vip = 1;
      if (!g.free && !spend(c, g.who, Date.now(), k)) { drop(); S.err = refused(gate(c, Date.now(), k), k); return null; }
      if (had && had.r.miss && r.miss > had.r.miss && !(r.grp && !had.r.grp)) r = had.r;   // the second try got less than the first
      if (!S.rep || !S.rep.part) S.slide = 0;   // the page being read stays open
      S.rep = r; S.flyBad = {}; S.keep = [g.who.id, day(Date.now())];
      // the user's own system, when it is known and somewhere people fight
      var me = !S.place && r.hist && c.hereSys && c.hereSys(), i = me && root.WCPlace && sysAt(me);
      if (i && i.sp !== 'h') S.place = { sp: i.sp, c: i.c, e: i.e, sys: me, hole: i.sp === 'w' ? root.WCPlace.holeOf(i.c) : null };
      keep(r); tell();
      return r;
    }, function (e) {
      drop(); S.err = failed(e);
      return null;
    }).then(function (r) { S.busy = false; draw(); return r; });
  }
  // ---------- the box takes one name; a pasted local list or d-scan goes to the page that reads those ----------
  function asked(text) { return S.c.asked && /\S\s*\n\s*\S/.test(text) ? S.c.asked(text) : { kind: 'one', names: [] }; }
  function boxRows(text) { return Math.min(10, Math.max(1, String(text || '').replace(/\s+$/, '').split('\n').length)); }
  function goText() { var a = asked(S.q); return a.kind === 'list' ? T('intel.query') : a.kind === 'scan' ? T('intel.scan') : T('opi.run'); }
  function submit() {
    var a = asked(S.el.querySelector('#opiQ').value), U = root.WCUtil, lk = U && U.findLink && U.findLink(S.el.querySelector('#opiQ').value);
    S.from = '';
    if (lk && lk.kind === 'op') return lk.token[0] === 'b' || lk.token.length === 6 ? shared(lk.token) : U.unpack(lk.token).then(shared, function () { return shared(null); });   // a link to a summary, pasted here
    if (a.kind !== 'one' && S.c.toIntel) { S.c.toIntel(S.el.querySelector('#opiQ').value, a.kind); S.q = ''; S.err = ''; draw(); return Promise.resolve(null); }
    var c = S.c, q = clean(S.el.querySelector('#opiQ').value), g = gate(c, Date.now());
    S.q = q; S.err = ''; S.pick = null;
    if (q.length < 2) { draw(); return Promise.resolve(null); }
    var had = saved(c, g.who, Date.now()).filter(function (x) { return !x.r.miss && String(x.r.name).toLowerCase() === q.toLowerCase(); });
    if (had.length === 1 && !g.free) { reopen(targetKey(had[0].r)); return Promise.resolve(had[0].r); }
    if (!g.ok) { S.err = refused(g); draw(); return Promise.resolve(null); }
    S.busy = true; draw();
    return resolve(c, q).then(function (list) {
      S.busy = false;
      if (list.length === 1) return run(list[0]);
      S.pick = list; draw(); return null;
    }, function (e) { S.busy = false; S.err = failed(e); draw(); return null; });
  }
  function placeChange(id, v) {
    return loadPlace(S.c).then(function () {
      if (!root.WCPlace) return;
      S.plErr = ''; S.plQ = '';
      if (id === 'opiPl') {
        v = clean(v); if (!v) return setPlace(null);
        var sys = findPlace(v);
        if (!sys || !sysAt(sys)) { S.plErr = S.plQ = v; S.place = null; return draw(); }
        return setPlace({ sys: sys });
      }
      var p = S.place ? { sp: S.place.sp, c: S.place.c, e: S.place.e, sys: S.place.sys, hole: S.place.hole } : null;
      if (id === 'opiPlSp') return setPlace(!v ? null : v[0] === 'w' ? { sp: 'w', c: +v.slice(1), e: p && p.sp === 'w' ? p.e : -1, sys: 0 } : { sp: v, c: 0, e: -1, sys: 0 });
      if (!p) return;
      if (id === 'opiPlFx') { p.e = +v; p.sys = 0; } else p.hole = v === '' ? null : +v;
      setPlace(p);
    });
  }
  // the login leaves the page: what stood in the box is put back when it returns (this tab, half an hour)
  var BACK = 'wcmap:opiBack', BACK_MS = 30 * 60000;
  function remember() { try { sessionStorage.setItem(BACK, JSON.stringify({ at: Date.now(), q: String(S.q || '').slice(0, 200000), sh: S.share ? S.token : null })); } catch (e) { /* typed again, then */ } }
  function putBack() {
    try { var x = JSON.parse(sessionStorage.getItem(BACK) || 'null'); sessionStorage.removeItem(BACK); if (x && Date.now() - x.at < BACK_MS) { S.q = String(x.q || ''); S.token = x.sh || null; } } catch (e) { /* nothing kept */ }
  }
  // back from the login made for a report on a pilot (app/optell.js keeps what stood in its form): that pilot's report again
  function toldOf(c) {
    var id = 0; try { id = JSON.parse(sessionStorage.getItem('wcmap:opiTell') || '{}').id; } catch (e) { /* nothing kept */ }
    return id && saved(c, c.sso && c.sso.current && c.sso.current(), Date.now()).filter(function (x) { return x.r.kind === 'character' && x.r.id === id; })[0];
  }
  function mount(el, c) {
    if (c.sso && c.sso.login) {
      var sso = c.sso, own = Object.create(sso);
      own.login = function () { remember(); return sso.login.apply(sso, arguments); };
      if (sso.pass) own.pass = Object.assign({}, sso.pass, { login: function () { remember(); return sso.pass.login(); } });   // for a report on a pilot (app/optell.js)
      c = Object.assign({}, c, { sso: own });
    }
    S.el = el; S.c = c; el.hidden = false; putBack();
    if (c.loadScript) Promise.resolve(root.WCKnown || c.loadScript('app/opknown.js')).then(function () { return root.WCKnown.load(c.loadScript); }).then(function () { if (S.rep && !S.busy) draw(); }, function () { /* without the list */ });
    var last = saved(c, c.sso && c.sso.current && c.sso.current(), Date.now()).pop();   // today's newest report, shown again for free
    el.addEventListener('click', function (e) {
      if (e.target.closest('#opiGo')) submit();
      else if (e.target.closest('#opiLogin') && c.sso && c.sso.login) c.sso.login().catch(function () { /* the login page shows its own error */ });
      else if (e.target.closest('#opiClose')) { if (S.share) { S.share = null; S.q = ''; } S.rep = null; draw(); }
      else if (e.target.closest('[data-opi-shfull]')) {
        // not logged in: the login first; the summary is still there afterwards, with what is left today under the button
        if (S.share && gate(c, Date.now()).why === 'login' && c.sso && c.sso.login) c.sso.login().catch(function () { /* the login page shows its own error */ });
        else if (S.share) open({ kind: S.share.kind, id: S.share.id, name: S.share.name });
      }
      else if (e.target.closest('[data-opi-link]')) shareGo();
      else if (e.target.closest('[data-opi-short]')) shareGo(true);
      else if (e.target.closest('#opiBack')) { S.from = ''; draw(); c.back(); }
      else if (e.target.closest('[data-opi-at]')) slideTo(+e.target.closest('[data-opi-at]').dataset.opiAt);
      else if (e.target.closest('[data-opi-to]')) slideTo(S.slide + +e.target.closest('[data-opi-to]').dataset.opiTo);
      else if (e.target.closest('#opiTiers > summary')) S.tiers = !e.target.closest('#opiTiers').open;
      else if (e.target.closest('[data-opi-tiers]')) tiers();
      else if (e.target.closest('[data-opi-full]')) { if (!S.busy && S.rep) run({ kind: S.rep.kind, id: S.rep.id, name: S.rep.name }); }
      else if (e.target.closest('[data-opi-own]')) ownGo();
      else if (e.target.closest('[data-opi-web]')) saveWeb();
      else if (e.target.closest('[data-opi-old]')) reopen(e.target.closest('[data-opi-old]').dataset.opiOld);
      else if (e.target.closest('[data-opi-more]')) { if (S.rep && !S.busy) run({ kind: S.rep.kind, id: S.rep.id, name: S.rep.name }); }
      else if (e.target.closest('[data-opi-shot]')) shotGo(e.target.closest('[data-opi-shot]').dataset.opiShot);
      else if (e.target.closest('[data-opi-refit]')) { S.flyBad = {}; draw(); }
      else if (root.WCTell && root.WCTell.click(e)) return;
      else if (root.WCFit && root.WCFit.tap(e, c.toFit)) return;
      else { var p = e.target.closest('[data-opi-pick]'); if (p && S.pick) run(S.pick[+p.dataset.opiPick]); }
    });
    el.addEventListener('keydown', function (e) {
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.closest('.opi-nav')) { e.preventDefault(); slideTo(S.slide + (e.key === 'ArrowLeft' ? -1 : 1)); }
      if (e.key !== 'Enter') return;
      // Enter starts a single name; in a list it is a new line, and the button starts it
      if (e.target.id === 'opiQ' && !e.shiftKey && !e.isComposing && !/\n/.test(e.target.value.trim())) { e.preventDefault(); submit(); }
      if (e.target.id === 'opiPl') { e.preventDefault(); e.target.blur(); }   // the change event does the rest
    });
    // a sideways swipe turns the page
    var from = null;
    el.addEventListener('touchstart', function (e) { var p = e.touches[0]; from = e.touches.length === 1 && e.target.closest('.opi-slide') && !e.target.closest('input,select') ? [p.clientX, p.clientY] : null; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      var p = e.changedTouches[0], dx = from ? p.clientX - from[0] : 0, dy = from ? p.clientY - from[1] : 0;
      from = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2.5 * Math.abs(dy)) slideTo(S.slide + (dx < 0 ? 1 : -1));
    }, { passive: true });
    el.addEventListener('change', function (e) { if (/^opiPl/.test(e.target.id)) placeChange(e.target.id, e.target.value); });
    el.addEventListener('input', function (e) { if ((root.WCTell && root.WCTell.input(e)) || e.target.id !== 'opiQ') return; S.q = e.target.value; e.target.rows = boxRows(S.q); el.querySelector('#opiGo').textContent = goText(); });
    if (c.sso && c.sso.on) c.sso.on(function () { if (!S.busy) draw(); });
    if (c.sso && c.sso.onMember) c.sso.onMember(function () { if (!S.busy) draw(); });
    draw();
    if (S.token) shared(S.token);
    else if ((last = toldOf(c) || (!S.q && last))) reopen(targetKey(last.r));
  }
  // from a local intel group or pilot: fills the box and runs at once. target.from 'local': a button leads back to that list
  function tiers() {   // the membership table, open and in view
    if (!S.el) return;
    S.tiers = true; draw(); var tt = S.el.querySelector('#opiTiers'); if (tt && tt.scrollIntoView) tt.scrollIntoView({ block: 'start' });
  }
  // the report on the own corporation: Obsidian; for the others the table that says so
  function ownGo() {
    var c = S.c;
    if (S.busy) return Promise.resolve(null);
    if (tierOf(gate(c, Date.now()).free) < 2) { tiers(); return Promise.resolve(null); }
    S.busy = true; S.err = ''; S.pick = null; draw();
    var x = { names: {} };
    return ownGroup(c).then(function (own) { x.own = own; return own && named(c, x, [+own.key.slice(1)]); }).then(function () {
      S.busy = false;
      if (!x.own) { S.err = T('opc.npc'); draw(); return null; }
      var id = +x.own.key.slice(1); S.from = '';
      return run({ kind: 'corporation', id: id, name: x.names[id] || '' });
    });
  }
  function open(target) {
    if (!S.el) return Promise.resolve(null);
    if (S.c.show) S.c.show();
    S.q = target.name || ''; S.from = S.c.back ? target.from || '' : '';
    if (S.el.scrollIntoView) S.el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return run(target);
  }

  var part = function (f) { return function (r) { var o = S.c; S.c = o || { t: function (k) { return k; }, lang: function () { return 'en'; } }; try { return f(r, shipTable()); } finally { S.c = o; } }; };
  root.WCOpIntel = { FLY: FLY, likely: part(likely), flyMore: part(flyMore), flyCover: part(flyCover), shipTable: shipTable, disown: disown, channelOf: channelOf, marksOf: marksOf, FIRM: FIRM,   // the analysis of a whole local uses these (app/oplocal.js)
    mount: mount, open: open, tiers: tiers, gem: gem, GEM: GEM, setLang: function () { draw(); }, analyze: analyze, estimate: estimate, crewOf: crewOf, altPages: altPages, named: named, companions: companions, nearOf: nearOf, neighbours: neighbours, mainOf: mainOf, lately: lately, mainFacts: mainFacts, pilotFights: pilotFights, foesOf: foesOf, helpOf: helpOf, DEEP: DEEP, DEEP_TEST: DEEP_TEST, fetchReport: fetchReport, deepen: deepen, owners: owners, ownerIds: ownerIds, risk: risk, skill: skill, hours: hours, styles: styles,
    candidates: candidates, resolve: resolve, clean: clean, gate: gate, spend: spend, LIMIT: LIMIT, TIERS: TIERS, WORTH: WORTH, HOLD: HOLD, LOCAL: LOCAL, wanted: wanted, day: day, untilReset: untilReset, shared: shared, shareMessage: function (r, c) { S.c = S.c || c; return shareMessage(r); },
    render: function (r, c) { var o = S.c; S.c = c; try { return r.shared ? sharedHtml(r) : reportHtml(r); } finally { S.c = o; } } };
})(typeof window !== 'undefined' ? window : globalThis);
