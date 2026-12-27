/* Multibox and fight-role estimates for the opponent analysis (app/opintel.js). Rules and weights only: no character
   names or ids are kept here; everything is computed from the killmails the analysis fetches from zKillboard.
   Ported from the private research tools (multiboxing model, round 5, and fight roles). Every result is an estimate
   with killmail evidence, except a cyno fitted on a lost ship, which the killmail itself shows.
   Left out on purpose: support alts attached by presence (needs far more killmails than one analysis reads) and the
   first-in / main-body / bait roles (need the other kills of each engagement, not only the pilot's own).
   window.WCMbx in a page, module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCMbx = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- multibox: weights are log-odds points ----------
  var W = {
    prior: -4.0,          // two random co-attackers are almost never the same person
    shared: 1.15,         // per unit of rarity-weighted shared killmails (log scale)
    coupling: 3.0,        // each is on most of the other's killmails, both ways
    days: 0.9,            // per log2(distinct shared days)
    systems: 0.5,         // per log2(distinct shared systems)
    sameHull: 1.2,        // share of shared kills in the same hull
    supportPair: 0.6,     // one of them only ever flies logi/booster/ewar next to the other
    sameCorp: 0.6,        // same corporation on most shared killmails
    lossSync: 1.4,        // per lost-together event (same system, within LOSS_SYNC seconds), capped at 3
    split: -1.5,          // per time both fight on different killmails in different systems within SPLIT seconds
    nameLike: 0.4,        // names share a stem or differ by one letter; never enough alone
    nameInside: 0.3,      // one name inside the other (nameInside); a little less sure than nameLike, never enough alone
    deathLink: 3.0,       // died together in small fights on DEATH_DAYS+ different days
    idClose: 1.0,         // character ids within 50 of each other (made minutes apart); new ids only
    identicalFit: 0.8,    // same hull, same weapon, damage within 15% on the same killmail, repeatedly
    // signs from ESI and the portrait (opts.owners), measured on the review sets: inside a set / two owners
    bornClose: 2.0,       // made within OWNER.born seconds of each other (51% / 0%); within an hour half of it
    joinSync: 1.2,        // per player corporation both joined within OWNER.join seconds (73% / 0%), up to 2
    sameBio: 2.0,         // the same bio, word for word, that is not one of the game's own (bioKey)
    follow: 3.0,          // one is out only when the other is (followOf; 70% / 0%), less where a whole gang keeps to those days
    portrait: 1.5,        // one portrait (sameFace; 69% / 0%)
    portraitBg: 0.5,      // only the background and light alike (a preset many pick): a little, never an owner sign
    nameStyle: 0.3        // names written the same way (capitals, spaces, digits) in a style few names use (60% / 5%)
  };
  // join: every one of 180 known pairs that joined a corporation together did so within 2 minutes; the pairs 2 to 60
  // minutes apart were other people, a whole corp moving in the hour it was founded
  var OWNER = { born: 600, bornHour: 3600, join: 120, portrait: 10, bg: 9, apart: 20 * 86400, part: 0.15, blank: '337161693371c000' };   // blank: no portrait set
  // styles of 1% or more of 22k pilot names (Aa = a capitalised word, a = lower case, 9 = digits): no sign at all
  var COMMON_STYLES = new Set(['Aa Aa', 'Aa', 'a', 'AaAa', 'Aa Aa Aa', 'a9', 'Aa9', 'a a', 'Aa A', 'Aa AaAa', 'Aa a', 'a Aa']);
  var GATE = { coupling: 0.5, days: 2 };
  var DEATH_DAYS = 6, DEATH_SHARE = 0.2, MIN_SHARED = 3, LOSS_SYNC = 120, SPLIT = 90, BIG_FLEET = 60, NEW_ID = 2100000000;
  var THRESH = { high: 4.0, med: 2.0, low: 0.5 };
  var SUPPORT_GROUPS = new Set([832, 1527, 1538, 540, 1534, 1972, 833, 906, 893]);   // logi, command, FAX, flag cruiser, recon, ewar

  function lev1(a, b) {   // at most one letter apart
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, d = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++d > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return d + (a.length - i) + (b.length - j) <= 1;
  }
  // a name takes part in hundreds of pairs: what is made of it is kept
  function once(f) { var m = new Map(); return function (x) { var v = m.get(x); if (v === undefined) { if (m.size > 5000) m.clear(); m.set(x, v = f(x)); } return v; }; }
  var stem = once(function (name) { return String(name || '').toLowerCase().replace(/[\s._-]*(\d+|[ivx]+|alt|jr|sr)$/i, '').replace(/[^a-z]/g, ''); });
  var plain = once(function (name) { return String(name).toLowerCase().replace(/[^a-z0-9]/g, ''); });
  function similarNames(x, y) {
    if (!x || !y) return false;
    var a = stem(x), b = stem(y);
    if (a.length > 2 && a === b) return true;
    var p = plain(x), q = plain(y);
    return p.length >= 4 && q.length >= 4 && lev1(p, q);
  }
  // one name inside the other: the shorter (6+ letters and digits) is the longer with one run of 1 to 6 taken out,
  // or the longer adds one or two whole words ("The X", "X Alt Two"). On 54k co-attacker pairs of the review checks:
  // 60% of such pairs carry an ESI owner sign (birth, corp join or portrait), against 0% of pairs with unlike names and
  // 90% of the pairs similarNames finds; none of 331 review-set friends matched.
  function nameInside(x, y) {
    if (!x || !y) return false;
    var s = plain(x), l = plain(y), t;
    if (s.length > l.length) { t = s; s = l; l = t; }
    var d = l.length - s.length, p = 0, q = 0;
    if (s.length >= 6 && d >= 1 && d <= 6) {
      while (p < s.length && s[p] === l[p]) p++;
      while (q < s.length && s[s.length - 1 - q] === l[l.length - 1 - q]) q++;
      if (p + q >= s.length) return true;
    }
    var a = String(x).toLowerCase().split(/[\s._-]+/).filter(Boolean), b = String(y).toLowerCase().split(/[\s._-]+/).filter(Boolean), i = 0;
    if (a.length > b.length) { t = a; a = b; b = t; }
    if (a.join('').length < 5 || b.length - a.length < 1 || b.length - a.length > 2) return false;
    b.forEach(function (w) { if (i < a.length && w === a[i]) i++; });
    return i === a.length;
  }
  // Two names that begin with the same five letters or digits and more (one family of names, as "Coppercup" and
  // "Copperpot"), when the two rules above do not find them alike. In 90 days of public killmails 51% of such pairs who
  // fly together carry an ESI owner sign, 67% of those who keep to each other's days, against 6% and 24% of pairs with
  // unlike names and 66% and 75% by the rules above (2,599 pairs, one vote for each beginning). Common first words are no worse.
  var START = 5;
  function nameStart(x, y) {
    var a = plain(x || ''), b = plain(y || '');
    return a.length > START && b.length > START && a.slice(0, START) === b.slice(0, START) && !similarNames(x, y) && !nameInside(x, y);
  }
  // ... or one whole word of four letters and more in both, wherever it stands: 52% of 607 such pairs who fly together
  // (one vote for each word). Words on 30 and more of 38,000 fighting pilots are left out: 35%, whoever wears them.
  var COMMON = new Set(('citizen lord alex john dark captain hawk black jack shadow dragon minmatar star king zero gallente mining agent team ' +
    'miss white maximus morgan knight amarr little mercenary nova killer caldari jove capsuleer').split(' '));
  var ownWords = once(function (s) { return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(function (v) { return v.length >= 4 && !/^\d+$/.test(v) && !COMMON.has(v); }); });
  function nameWord(x, y) {
    var b = ownWords(y);
    return ownWords(x).some(function (v) { return b.indexOf(v) >= 0; }) && !similarNames(x, y) && !nameInside(x, y);
  }
  function nameKin(x, y) { return nameStart(x, y) || nameWord(x, y); }
  var nameStyle = once(function (n) { return String(n || '').replace(/[0-9]+/g, '9').replace(/[a-z]+/g, 'a').replace(/[A-Z]+/g, 'A'); });
  function sameStyle(x, y) { var a = nameStyle(x); return !!x && !!y && a === nameStyle(y) && !COMMON_STYLES.has(a); }
  // a 64-bit difference hash of a portrait (RGBA bytes, as canvas ImageData gives them): grey means of a 9x8 grid,
  // one bit per neighbour pair, "left is brighter"; 16 hex digits
  function dhash(px, w, h) {
    var g = [], out = '';
    for (var r = 0; r < 8; r++) for (var c = 0; c < 9; c++) {
      var x0 = Math.floor(c * w / 9), x1 = Math.max(x0 + 1, Math.floor((c + 1) * w / 9)), y0 = Math.floor(r * h / 8), y1 = Math.max(y0 + 1, Math.floor((r + 1) * h / 8)), s = 0;
      for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) { var i = (y * w + x) * 4; s += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; }
      g.push(s / ((x1 - x0) * (y1 - y0)));
    }
    for (var q = 0; q < 8; q++) { var v = 0; for (var k = 0; k < 8; k++) v = v * 2 + (g[q * 9 + k] > g[q * 9 + k + 1] ? 1 : 0); out += (v < 16 ? '0' : '') + v.toString(16); }
    return out;
  }
  // the portrait's edge (12 outer cells of a 4x4 grid, mean R, G, B): the background and light; 72 hex digits
  function bgSig(px, w, h) {
    var out = '';
    for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) {
      if (r > 0 && r < 3 && c > 0 && c < 3) continue;
      var x0 = Math.floor(c * w / 4), x1 = Math.floor((c + 1) * w / 4), y0 = Math.floor(r * h / 4), y1 = Math.floor((r + 1) * h / 4), m = [0, 0, 0];
      for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) { var i = (y * w + x) * 4; m[0] += px[i]; m[1] += px[i + 1]; m[2] += px[i + 2]; }
      m.forEach(function (v) { v = Math.round(v / ((x1 - x0) * (y1 - y0))); out += (v < 16 ? '0' : '') + v.toString(16); });
    }
    return out;
  }
  function bgDist(a, b) {
    if (!a || !b || a.length !== b.length) return 255;
    var d = 0;
    for (var i = 0; i < a.length; i += 2) d += Math.abs(parseInt(a.substr(i, 2), 16) - parseInt(b.substr(i, 2), 16));
    return d / (a.length / 2);
  }
  // what the analysis keeps of a portrait: its shape hash and its edge colours, or nothing for the blank one
  function portraitSig(px, w, h) { var ph = dhash(px, w, h); return ph === OWNER.blank ? null : { ph: ph, bg: bgSig(px, w, h) }; }
  function hamming(a, b) {
    if (!a || !b || a.length !== b.length) return 64;
    var d = 0;
    for (var i = 0; i < a.length; i++) { var x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { d += x & 1; x >>= 1; } }
    return d;
  }
  // one portrait: the shapes nearly equal, or alike with the same background and light. The shape alone at 10 bits took
  // in 75 of 7,094 pairs of different people (faces of one bloodline); so 104 of the 104 known pairs it found, and 2
  function sameFace(oa, ob) {
    var h = oa && ob ? hamming(oa.ph, ob.ph) : 64;
    return h <= OWNER.portrait / 2 || (h <= OWNER.portrait && bgDist(oa.bg, ob.bg) <= OWNER.bg);
  }
  // player corporations (ids from 98e6 up; NPC corps take every new character) both joined within OWNER.join
  function joinSync(a, b) {
    var n = 0, seen = new Set();
    (a || []).forEach(function (x) {
      if (x[0] < 98e6 || seen.has(x[0])) return;
      if ((b || []).some(function (y) { return y[0] === x[0] && Math.abs(y[1] - x[1]) <= OWNER.join; })) { n++; seen.add(x[0]); }
    });
    return n;
  }
  // how often two characters joined a player corporation together, on dates OWNER.apart or more from each other. Of 1,500
  // pairs of corporation mates in 719 corporations (60 days of killmails) those with two such dates look like one owner's
  // (names, birthdays) as often as those with three or more, and once is less sure: a recruiter accepts friends together
  // (often made and moved in one evening). Pilots who change corporations dozens of times meet by chance or with friends:
  // where the joint joins are under OWNER.part of all joins of the one with fewer, since both exist, not one of 70 such
  // pairs had names alike (21% of the 3,331 above it), so more than one date says no more than one there
  function joinTimes(a, b) {
    var at = [], met = 0, first = function (l) { return l.reduce(function (m, x) { return Math.min(m, x[1]); }, Infinity); };
    a = a || []; b = b || [];
    var since = Math.max(first(a), first(b)) - 86400, own = function (l) { return l.filter(function (x) { return x[0] >= 98e6 && x[1] >= since; }); }, A = own(a), B = own(b);
    A.forEach(function (x) {
      if (!B.some(function (y) { return y[0] === x[0] && Math.abs(y[1] - x[1]) <= OWNER.join; })) return;
      met++;
      if (!at.some(function (t) { return Math.abs(t - x[1]) < OWNER.apart; })) at.push(x[1]);
    });
    return at.length > 1 && met / Math.min(A.length, B.length) < OWNER.part ? 1 : at.length;
  }
  /* Characters one player makes in one sitting have neighbouring ids, and that shows without a single killmail: a scout, a
     hauler, a client that never fought. ESI's affiliation answers for a whole range of ids at once, so those in the same
     player corporation are known with one request, and their join dates say the rest. Measured on 2026-12-23 with pilots
     drawn at random from the public killmails: of 193 corporation mates within 120 ids of 286 pilots 138 joined a
     corporation in the same two minutes, 167 within a day. Among 697,000 ids 6,000 away (as many pilots, the same
     corporations) there were 72 mates, 6 within a day and none within two minutes. Beyond 120 ids they thin out, and
     being in one alliance only says nothing (1 of 337). */
  var NEAR = { ids: 120, day: 86400 };
  // ids were counted up from 90,000,000 to 98,000,000 and again from 2,100,000,000; between them there is no neighbour
  function nearIds(id) {
    var out = [];
    if (!(id > 9e7 + NEAR.ids && id < 98e6 - NEAR.ids) && !(id > NEW_ID + NEAR.ids)) return out;
    for (var x = id - NEAR.ids; x <= id + NEAR.ids; x++) out.push(x);
    return out;
  }
  // how two corporation mates with neighbouring ids joined: 'joins' (together, more than once), 'join', 'day' or ''
  function nearSign(a, b) {
    var n = joinTimes(a, b);
    if (n || joinSync(a, b)) return n > 1 ? 'joins' : 'join';
    return (a || []).some(function (x) { return x[0] >= 98e6 && (b || []).some(function (y) { return y[0] === x[0] && Math.abs(y[1] - x[1]) <= NEAR.day; }); }) ? 'day' : '';
  }
  // the game's own bio for a new character, one per school and career in every client language (hashes of the texts in
  // the static data): many strangers share those. A text of one's own is a sign, not proof: of 489 such bios 14 texts
  // were on 2+ characters, 8 of them plainly one player's (names made alike), the rest a corp motto or a copied overview
  var DEFAULT_BIO = new Set((
    '12pi86t 12vc8af 136nhh7 141ymd4 1514yvm 1536ck2 181xsmi 18fg46 18k7peq 1a1k338 1aapru7 1azctwj 1b8cm36 1c8tfy3 1dpaa5f ' +
    '1duwuz7 1dvyydz 1epb6df 1eu5wnl 1gufi6n 1gzrm5f 1hil3k3 1humieh 1iatjct 1jxhb1k 1l6hc6q 1lj4vw5 1lot9cg 1lpneym 1lt1djf ' +
    '1m21ok1 1nekyf7 1nw64ba 1ol82v3 1orncw8 1orvq11 1p5gxrp 1qfzpbu 1r3rgib 1rag8u7 1rbao1q 1s5vb77 1t93p0e 1uwddeg 1vrmwgg ' +
    '1w4c2ql 1wauzgk 1wbu6ye 1wcuxik 1y1y8st 1yjvkdj 31vbyk 3q5abx 41zwoa 47alu2 50i4w7 5cfxsf 62ntu5 65imwk 6dx136 8v65rw ' +
    '9m3dv ab72yt b30tg2 c9atw6 cqj37t czbuss dtck34 et1gao eu0biu gj76f9 gjgytn gv3nv5 ia8dlc icwny iz3fiq ju7pfr k4gp4n ' +
    'lrpvuj lwk2d7 lyb7fp mvra14 nxssu1 odj8fz pxnedi qdjafh s7ejta s8i7sg u4vmog uq1ea9 uyl472 v041cg w047ht w6hsa5 x5zhmu ' +
    'z34z4k').split(' '));
  // a bio reduced to what two characters of one player would share, or '' when it says nothing (empty, too short, the
  // game's own). ESI sends some bios as the text u'\\uc548...', which is read back first
  function bioText(s) {
    s = String(s || '');
    var m = /^u(['"])([\s\S]*)\1$/.exec(s);
    if (m) s = m[2].replace(/\\u([0-9a-f]{4})/gi, function (x, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/\\x([0-9a-f]{2})/gi, function (x, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/\\[nrt]/g, ' ').replace(/\\(['"\\])/g, '$1');
    return s;
  }
  function bioKey(s) {
    s = bioText(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (s.length < 3 && !/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3]{2}/.test(s)) return '';
    return DEFAULT_BIO.has(bioHash(s)) ? '' : s.slice(0, 600);
  }
  /* The characters a pilot names as their own in the bio: "Main: <link>", "Alt of <link>", "<link> is my alt". Links to
     characters only, since a name written as plain text was somebody else's in 1 of 4 bios looked at. Lines that deny it, quote
     somebody or paste a chat are left out. as: 'main', 'alt' or '' (one person, which is which not said). */
  var SAID = { line: 70,   // characters beside the links; longer lines were stories and quotes
    no: /\b(?:not|no|isn'?t|never|nicht|kein|pas|sold|bought|rip|bro(?:ther)?|friend|corp|ceo|chance)\b|(?:^|\s)не(?=\s)|아님|아니|["“”?]|\d\d:\d\d|\u0002\s*(?:&gt;|>)\s*\S/i,
    old: /\b(?:old|former|ex|historical|first|alt(?:er|e))\b|옛|예전/i,
    of: /(?:\balt(?:\s*char(?:acter)?)?\s+(?:of|to|for|von|de|от)\b)[^\u0001\u0002]{0,24}$/i,
    main: /(?:\bmain\b|\bhaupt(?:char\w*)?\b|\bprincipal\b|основ\S*|본캐|메인|メイン|大号|大號)[^\u0001\u0002]{0,24}$/i,
    alt: /(?:\b(?:alts?|twink\w*)\b|альт\S*|твин\S*|부캐|알트|サブ|小号|小號)[^\u0001\u0002]{0,24}$/i,
    altAfter: /^\s*[-(:=]?\s*(?:(?:is|=)\s+(?:my|an?)\s+|my\s+)?(?:[\w-]+\s)?(?:alts?\b|부캐|알트)/i, ofAfter: /^\s*(?:['’]\s*s\s+(?:\w+\s+)?alts?\b|的小[号號]|(?:의\s*)(?:부캐|알트))/i,
    mainAfter: /^\s*[-(:=]?\s*(?:is\s+my\s+|my\s+)?(?:main\b|본캐|메인)/i };
  function saidIn(desc, self) {
    var out = [], seen = {};
    bioText(desc).replace(/<br\s*\/?>/gi, '\n').split('\n').forEach(function (line) {
      if (!/showinfo:13\d\d\/\//.test(line)) return;
      var t = line.replace(/<(?:a\s+href|url)=["']?showinfo:13(?:7[3-9]|8[0-6])\/\/(\d+)["']?>[\s\S]*?<\/(?:a|url)>/gi, '\u0001$1\u0002').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ');
      if (SAID.no.test(t) || t.replace(/\u0001\d+\u0002/g, '').trim().length > SAID.line) return;
      var last = '', re = /\u0001(\d+)\u0002/g, m, end = 0;
      while ((m = re.exec(t))) {
        var id = +m[1], pre = t.slice(end, m.index), post = t.slice(re.lastIndex).split('\u0001')[0], as = null;
        end = re.lastIndex;
        if (SAID.of.test(pre)) as = 'main';
        else if (SAID.main.test(pre)) as = SAID.alt.test(pre) || SAID.old.test(pre) ? '' : 'main';
        else if (SAID.alt.test(pre)) as = 'alt';
        else if (last === 'alt' && /^[\s,;/&+|·-]*(?:and|und|et|y|и)?[\s,;/&+|·-]*$/i.test(pre)) as = 'alt';   // "Alts: A, B, C"
        else if (SAID.ofAfter.test(post)) as = 'main';
        else if (SAID.mainAfter.test(post)) as = SAID.old.test(t) ? '' : 'main';
        else if (SAID.altAfter.test(post)) as = /^\s*[-(:=]|\bmy\b|\bis\b/i.test(post) ? 'alt' : '';   // "<link> alt": of theirs or of mine
        last = as;
        if (as != null && id !== +self && !seen[id]) { seen[id] = 1; out.push({ id: id, as: as }); }
      }
    });
    return out;
  }
  // every character a bio links to, whatever is written beside it: a list of links says nothing alone, but one of them may
  // name the pilot in turn
  function linkedIn(desc, self) {
    var out = [], re = /showinfo:13(?:7[3-9]|8[0-6])\/\/(\d+)/g, m;
    desc = bioText(desc);
    while ((m = re.exec(desc))) if (+m[1] !== +self && out.indexOf(+m[1]) < 0) out.push(+m[1]);
    return out;
  }
  function said(o, id) { return !!(o && o.said && o.said.some(function (x) { return x.id === id; })); }
  /* The pilot's other characters by what they and those characters write themselves: through owners[id].said, both ways,
     from the pilot and the characters already taken for theirs. main: the one they agree on, 0 when they do not say. */
  function saidOf(id, mine, owners) {
    var core = [id].concat(mine), got = [], mains = {}, grew = true;
    while (grew) {
      grew = false;
      Object.keys(owners).concat(core).forEach(function (k) {
        var x = +k, l = (owners[x] || {}).said || [];
        l.forEach(function (s) {
          var a = core.indexOf(x) >= 0, b = core.indexOf(s.id) >= 0, y = a ? s.id : x;
          if (a === b) return;
          core.push(y); got.push(y); grew = true;
        });
      });
    }
    core.forEach(function (x) { ((owners[x] || {}).said || []).forEach(function (s) { if (s.as === 'main') mains[s.id] = 1; else if (s.as === 'alt') mains[x] = 1; }); });
    // somebody else's alt is no main, whoever calls them one
    core.forEach(function (x) { ((owners[x] || {}).said || []).forEach(function (s) { if (s.as === 'main') delete mains[x]; else if (s.as === 'alt') delete mains[s.id]; }); });
    var m = Object.keys(mains);
    return { ids: got, main: m.length === 1 ? +m[0] : 0 };
  }
  function bioHash(s) {
    var w = s.toLowerCase().replace(/[\s!-/:-@[-`{-~\u2000-\u206f\u3000-\u303f\uff00-\uff20\u00a1-\u00bf]+/g, '').slice(0, 40), h = 5381;
    for (var i = 0; i < w.length; i++) h = (h * 33 + w.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  // Is x out only when m is? Over the time both pages cover: x has FOLLOW.days+ days, FOLLOW.in of them are days m is
  // out too, FOLLOW.with of x's killmails are within half an hour and one system of one of m's, and m is not out nearly
  // every day (everyone "follows" a commander who is). With what zKillboard's pages hold, 175 of 247 known pairs and 1
  // of 931 pairs of different people, so alone it is 'maybe'. (with 0.7 and base 0.6: 160 and 1, but known alts sat at
  // 0.69 and came and went with a day's kills.)
  // Only for two characters whose own pages were read, and only since both pages are complete (opts.full: character id
  // to that time in seconds): before it a companion is seen only on the kills it shares, and would always "follow".
  /* What that is worth. A whole gang follows its organiser, and its members then seem to follow each other: a streamer with a
     few alts had twelve companions who all passed. So it counts by how many other players keep to the same days (gangOf), and
     by whether each keeps to the other's days (both) or only one does (one). When both of the two follow a third one, and more
     closely than each other, those who follow that one count (hub). Measured on 70 days of killmails of the whole server
     (2026-12-26), 2,403 pilots and 2,931 pairs that pass; an ESI owner sign carry, with 0, 1, 2, 3 and 4 or more other players:
       both 82, 52, 46, 46 and 14%, one 46, 32, 11, 14 and 6%; pairs that do not pass 4%.
     The factors are these in log-odds. From `from` players on it is told, but is no reason of its own. How many characters follow
     does not matter: an owner's set is one player. Names and dates are not looked at for the two themselves, for a character
     can be bought (owner, 2026-12-26: "스킬이 잘 쳐진 툰을 사서 쓰기도해서 닉네임이 꼭 비슷하지않은경우도 있어") */
  var FOLLOW = { days: 10, in: 0.85, with: 0.6, base: 0.7, near: 1800, both: [1, 1, 0.9, 0.9, 0.4], one: [0.9, 0.75, 0.35, 0.35, 0.15], from: { both: 4, one: 2 } };
  // the players in a list beside the characters `but`: those with an owner sign or a like name to each other are one, and those
  // with one to somebody of `but` are no strangers. A set of clients without any sign to its main counts once, as it should
  function gangOf(but, list, alike) {
    var o = list.filter(function (y) { return but.indexOf(y) < 0; }), sets = [];
    o.forEach(function (y) {
      var mine = sets.filter(function (g) { return g.some(function (z) { return alike(y, z); }); });
      sets = sets.filter(function (g) { return mine.indexOf(g) < 0; });
      sets.push(mine.reduce(function (a, g) { return a.concat(g); }, [y]));
    });
    return sets.filter(function (g) { return !g.some(function (y) { return but.some(function (z) { return alike(y, z); }); }); }).length;
  }
  function followOf(M, X, since) {
    var own = function (l) { return l.filter(function (r) { return !r.so; }); }, m = own(M), x = own(X);
    if (!m.length || !x.length) return null;
    var lim = function (l, f) { return l.reduce(function (v, r) { return f(v, r.t); }, l[0].t); }, dayN = function (t) { return Math.floor((t - 39600) / 86400); };
    var from = Math.max(lim(m, Math.min), lim(x, Math.min), since || 0), to = Math.min(lim(m, Math.max), lim(x, Math.max));
    var d0 = dayN(from) + (since >= from ? 1 : 0), d1 = dayN(to), days = function (l) { return new Set(l.map(function (r) { return dayN(r.t); }).filter(function (d) { return d >= d0 && d <= d1; })); };
    if (d1 <= d0) return null;
    var dm = days(m), dx = days(x), both = 0, at = {}, n = 0, w = 0;
    dx.forEach(function (d) { if (dm.has(d)) both++; });
    m.forEach(function (r) { (at[r.s] = at[r.s] || []).push(r.t); });
    x.forEach(function (r) {
      if (r.t < from || r.t > to || (r.loss ? r.na : r.n) > BIG_FLEET) return;
      n++; if ((at[r.s] || []).some(function (t) { return Math.abs(t - r.t) <= FOLLOW.near; })) w++;
    });
    var o = { days: dx.size, both: both, share: n ? w / n : 0, base: dm.size / (d1 - d0 + 1) };
    o.ok = o.days >= FOLLOW.days && both / o.days >= FOLLOW.in && o.share >= FOLLOW.with && o.base <= FOLLOW.base;
    return o;
  }
  // Do two characters log in and out together? (owner, 2026-12-23: "교전을 시작한 시각? 같은전투에 같은피팅의 같은배?") On the EVE days
  // both are seen: the share on which the first killmails of the two are within five minutes of each other, and the last
  // ones too; hull: in the fights they share, how often in the same ship, day by day. Of 2,392 pairs with unlike names who
  // keep to each other's days 17% carry an ESI owner sign: 2% of those with an hour of play a day and less than a tenth of
  // such days, 66% of those that pass here. A pair the name rules find alike reaches 75% to 90%, so that is about the most there is to see.
  var SYNC = { days: 8, all: 0.6, ends: 0.6, hull: 0.6, near: 300, fights: 5 }, NO_HULL = { 670: 1, 33328: 1 };   // pods
  function syncOf(A, B, since) {
    var by = function (l) {
      var m = new Map();
      l.forEach(function (r) {
        if (r.so || r.t < (since || 0)) return;
        var d = Math.floor((r.t - 39600) / 86400), o = m.get(d); if (!o) m.set(d, o = { f: r.t, l: r.t, k: {} });
        o.f = Math.min(o.f, r.t); o.l = Math.max(o.l, r.t); if (!r.loss && r.ship && !NO_HULL[r.ship]) o.k[r.k] = r.ship;
      });
      return m;
    };
    var X = by(A), Y = by(B), o = { days: 0, ends: 0, hull: 0, fights: 0 };
    X.forEach(function (p, d) {
      var q = Y.get(d), n = 0, h = 0; if (!q) return;
      o.days++; if (Math.abs(p.f - q.f) <= SYNC.near && Math.abs(p.l - q.l) <= SYNC.near) o.ends++;
      Object.keys(p.k).forEach(function (k) { if (q.k[k]) { n++; if (q.k[k] === p.k[k]) h++; } });
      if (n) { o.fights++; o.hull += h / n; }
    });
    o.hull = o.fights ? o.hull / o.fights : 0;
    // a day with one fight starts and ends together by itself: so the days they share must be most of all days
    // either is out: 66% of 384 such pairs, 30% of 33 below that
    o.ok = o.days >= SYNC.days && o.days >= SYNC.all * (X.size + Y.size - o.days) && o.ends >= SYNC.ends * o.days && o.fights >= SYNC.fights && o.hull >= SYNC.hull;
    return o;
  }
  // Do two characters lose the same ship with the same fit side by side? Both losses in one system within 15 minutes, nine
  // of ten modules alike, on two EVE days and more in fights with at most 20 attackers, on SHARE of such double losses and on
  // a third of the days either lost a ship: 57% of 671 such pairs carry an ESI owner sign, 7% of corporation mates who lost
  // the same ship together with another fit (44 days of all public losses). In a big fleet all fits are the doctrine's.
  var TWIN = { days: 2, like: 0.9, share: 0.7, near: 900, att: 20, part: 0.3 };
  function fitOf(items) {
    var slot = {}, out = {}, n = 0;
    (items || []).forEach(function (i) { var f = i.flag; if ((f >= 11 && f <= 34) || (f >= 92 && f <= 99) || (f >= 125 && f <= 132)) (slot[f] = slot[f] || []).push(i.item_type_id); });
    Object.keys(slot).forEach(function (f) { slot[f].forEach(function (t) { out[t] = (out[t] || 0) + 1; n++; }); });
    return Object.keys(slot).length >= 5 ? { n: n, m: out } : null;
  }
  function twinOf(A, B) {
    // only the time both are seen: a pilot of ten years has lost ships on hundreds of days before the other was made
    var first = function (l) { return l.reduce(function (m, r) { return Math.min(m, r.t); }, Infinity); }, from = Math.max(first(A), first(B)) - TWIN.near;
    var dead = function (l) { return l.filter(function (r) { return r.loss && r.t >= from && r.ship && !NO_HULL[r.ship]; }); }, X = dead(A), Y = dead(B), n = 0, same = 0, d = new Set();
    var days = function (l) { return new Set(l.map(function (r) { return eveDay(r.t); })).size; };
    X.forEach(function (x) { Y.forEach(function (y) {
      if (x.ship !== y.ship || x.s !== y.s || x.k === y.k || Math.abs(x.t - y.t) > TWIN.near) return;
      var f = fitOf(x.items), g = fitOf(y.items), c = 0; if (!f || !g) return;
      Object.keys(f.m).forEach(function (t) { c += Math.min(f.m[t], g.m[t] || 0); });
      n++; if (c < TWIN.like * Math.max(f.n, g.n)) return;
      same++; if (x.na <= TWIN.att && y.na <= TWIN.att) d.add(eveDay(x.t));
    }); });
    return { days: d.size, n: n, same: same, ok: d.size >= TWIN.days && same >= TWIN.share * n && d.size >= TWIN.part * Math.min(days(X), days(Y)) };
  }
  var DAY_NAME = {};
  function eveDay(t) {   // the EVE day turns at downtime
    var d = Math.floor((t - 39600) / 86400);
    return DAY_NAME[d] || (DAY_NAME[d] = new Date(d * 864e5).toISOString().slice(0, 10));
  }
  function r2(v) { return Math.round(v * 100) / 100; }

  // One meeting index for the name lookup, owner lookup and final estimate.
  function meet(kms) {
    var seen = new Set(), on = new Map();
    var list = (kms || []).filter(function (k) {
      if (!k || !k.killmail_id || !k.killmail_time || seen.has(k.killmail_id) || (k.zkb && k.zkb.npc)) return false;
      seen.add(k.killmail_id); return true;
    });
    list.forEach(function (k) {
      var t = Date.parse(k.killmail_time) / 1000, s = k.solar_system_id;
      var att = (k.attackers || []).filter(function (a) { return a.character_id; }), n = att.length;
      var put = function (c, row) { if (!on.has(c)) on.set(c, []); on.get(c).push(row); };
      att.forEach(function (a) { put(a.character_id, { k: k.killmail_id, t: t, s: s, ship: a.ship_type_id, corp: a.corporation_id, ally: a.alliance_id, loss: false, n: n, weapon: a.weapon_type_id, dmg: a.damage_done || 0 }); });
      var v = k.victim || {};
      if (v.character_id) put(v.character_id, { k: k.killmail_id, t: t, s: s, ship: v.ship_type_id, corp: v.corporation_id, ally: v.alliance_id, loss: true, n: 1, na: n, items: v.items });
    });
    // candidate pairs: together on MIN_SHARED+ killmails that are not big fleet fights
    var byKm = new Map();
    on.forEach(function (rows, c) { rows.forEach(function (r) { if (!r.so && (r.n <= BIG_FLEET || r.loss)) { if (!byKm.has(r.k)) byKm.set(r.k, []); byKm.get(r.k).push([c, r]); } }); });
    // whoever is on fewer than MIN_SHARED of them is in no pair: a pilot of a large alliance meets thousands of them, and
    // pairing them all up took most of the time (up to seven seconds in which the page stood still, 2026-12-23)
    var times = new Map(), nth = new Map(), pairs = new Map();
    byKm.forEach(function (members) {
      var twice = new Set(members.map(function (m) { return m[0]; })).size < members.length;   // on their own loss as well
      members.forEach(function (m) { times.set(m[0], (times.get(m[0]) || 0) + (twice ? MIN_SHARED : 1)); });
    });
    times.forEach(function (n, c) { if (n >= MIN_SHARED) nth.set(c, nth.size); });
    byKm.forEach(function (all, km) {
      var members = all.filter(function (m) { return nth.has(m[0]); });
      if (members.length < 2) return;
      for (var i = 0; i < members.length; i++) for (var j = i + 1; j < members.length; j++) {
        var a = members[i][0], ra = members[i][1], b = members[j][0], rb = members[j][1];
        if (a === b) continue;
        if (a > b) { var x = a; a = b; b = x; var y = ra; ra = rb; rb = y; }
        var key = nth.get(a) * nth.size + nth.get(b);
        if (!pairs.has(key)) pairs.set(key, { a: a, b: b, km: [], w: 0, days: new Set(), sys: new Set(), sameHull: 0, sameCorp: 0, fit: 0 });
        var p = pairs.get(key), n = Math.max(ra.n, rb.n, 2);
        p.km.push(km);
        p.w += 1 / Math.log2(1 + n);   // a 2-man kill counts ~1.6x a 4-man kill, ~5x a 50-man kill
        p.days.add(eveDay(ra.t));
        p.sys.add(ra.s);
        if (ra.ship && ra.ship === rb.ship) p.sameHull++;
        if (ra.corp && ra.corp === rb.corp) p.sameCorp++;
        if (!ra.loss && !rb.loss && ra.ship === rb.ship && ra.weapon && ra.weapon === rb.weapon && ra.dmg && rb.dmg &&
          Math.abs(ra.dmg - rb.dmg) / Math.max(ra.dmg, rb.dmg) < 0.15) p.fit++;
      }
    });
    pairs.forEach(function (p, key) { if (p.km.length < MIN_SHARED) pairs.delete(key); });
    return { seen: seen, on: on, byKm: byKm, pairs: pairs };
  }
  function build(kms, opts) {
    var group = (opts && opts.group) || function () { return 0; };
    var names = (opts && opts.names) || {}, owners = (opts && opts.owners) || {}, full = (opts && opts.full) || {};
    var cache = opts && opts.analysis, m = (cache && cache.meet) || meet(kms);
    var on = m.on, byKm = m.byKm, pairs = m.pairs, seen = m.seen, lossOnly = opts && opts.lossOnly;
    // opts.lossOnly: loss pages read only for the died-together sign. The victim's row is kept but marked (so), and it
    // counts neither as a shared killmail nor in the coupling: an alt is never on its main's own loss, so these
    // losses would only dilute the coupling of the few characters whose loss pages were read.
    (lossOnly || []).forEach(function (k) {
      var v = (k && k.victim) || {};
      if (!k || !k.killmail_id || !k.killmail_time || !v.character_id || seen.has(k.killmail_id) || (k.zkb && k.zkb.npc)) return;
      seen.add(k.killmail_id);
      if (!on.has(v.character_id)) on.set(v.character_id, []);
      on.get(v.character_id).push({ k: k.killmail_id, t: Date.parse(k.killmail_time) / 1000, s: k.solar_system_id, ship: v.ship_type_id, corp: v.corporation_id,
        ally: v.alliance_id, loss: true, n: 1, na: (k.attackers || []).filter(function (a) { return a.character_id; }).length, so: true, items: v.items });
    });
    // During deepen, names and owner records arrive by id and loss rows are appended once.
    var changed = new Set();
    if (cache) {
      cache.meet = m;
      if (!cache.inputs) cache.inputs = new Map();
      on.forEach(function (rows, id) {
        var was = cache.inputs.get(id);
        if (was && was.name === names[id] && was.owner === owners[id] && was.n === rows.length) return;
        changed.add(id);
        cache.inputs.set(id, { name: names[id], owner: owners[id], n: rows.length });
      });
    }
    // what a pair needs of each of its two characters, worked out once for each: first and last time seen, rows by time,
    // the times of their killmails that are not big fleet fights, whether they lost a ship, whether they only fly support
    var facts = new Map(), byTime = function (x, y) { return x.t - y.t; };
    var of = function (c) {
      var o = facts.get(c), rows = on.get(c), once = new Set(); if (o) return o;
      facts.set(c, o = { from: Infinity, to: -Infinity, rows: rows.slice().sort(byTime), small: [], lost: false, support: rows.length > 0 && rows.every(function (r) { return SUPPORT_GROUPS.has(group(r.ship)); }) });
      o.rows.forEach(function (r) {
        if (r.loss) o.lost = true;
        if (r.so) return;
        o.from = Math.min(o.from, r.t); o.to = Math.max(o.to, r.t);
        if ((r.n <= BIG_FLEET || r.loss) && !once.has(r.k)) { once.add(r.k); o.small.push(r.t); }
      });
      return o;
    };
    // the place of the first one at t or later, in a list ordered by time
    var place = function (l, t, at) { var lo = 0, hi = l.length; while (lo < hi) { var m = (lo + hi) >> 1; if (at(l[m]) < t) lo = m + 1; else hi = m; } return lo; };
    var self = function (x) { return x; }, timeOf = function (r) { return r.t; };
    var out = [], keeps = new Map(), after = {}, likes = {};   // after: who keeps to the days of whom, and how closely (the share)
    pairs.forEach(function (p) {   // first who keeps to whose days: fa: a is out only when b is; fb: the other way round
      if (full[p.a] == null || full[p.b] == null) return;
      var since = Math.max(full[p.a], full[p.b]), A = of(p.a).rows, B = of(p.b).rows, fa = followOf(B, A, since), fb = followOf(A, B, since);
      keeps.set(p, [fa, fb, since]);
      if (fa && fa.ok) (after[p.b] = after[p.b] || {})[p.a] = fa.share;
      if (fb && fb.ok) (after[p.a] = after[p.a] || {})[p.b] = fb.share;
    });
    var alike = function (x, y) {
      var k = x < y ? x + ':' + y : y + ':' + x, oa = owners[x], ob = owners[y];
      if (likes[k] == null) likes[k] = ownerSign(oa, ob) || !!(oa && ob && oa.bio && oa.bio === ob.bio) || (x > NEW_ID && Math.abs(x - y) <= 50) || similarNames(names[x], names[y]) || nameInside(names[x], names[y]) || nameKin(names[x], names[y]);
      return likes[k];
    };
    pairs.forEach(function (p) {
      // who keeps to whose days is weighed by the others around them (gang), so a word about any of those counts here too
      var kept = keeps.get(p), days = kept && ((kept[0] && kept[0].ok) || (kept[1] && kept[1].ok));
      if (cache && !changed.has(p.a) && !changed.has(p.b) && !(days && changed.size)) { out.push(p.result); return; }
      var A = on.get(p.a), B = on.get(p.b), oA = of(p.a), oB = of(p.b);
      // coupling only over the time both characters play: a new alt of an old main is on most of the main's kills since
      var from = Math.max(oA.from, oB.from) - 3600, to = Math.min(oA.to, oB.to) + 3600;
      var count = function (l) { return place(l, to + 1e-6, self) - place(l, from, self); }, nA = count(oA.small), nB = count(oB.small), nab = p.km.length;
      var pba = Math.min(1, nab / Math.max(1, nA)), pab = Math.min(1, nab / Math.max(1, nB));
      var split = 0, lossSync = 0, splitKm = [], syncKm = [], syncDays = new Set();
      var tb = oB.rows, win = Math.max(SPLIT, LOSS_SYNC);
      A.forEach(function (ra) {
        for (var q = place(tb, ra.t - win, timeOf); q < tb.length; q++) {
          var rb = tb[q];
          if (rb.t > ra.t + win) break;
          // two characters both doing damage in two systems at once: two people (a scout or cyno alt may sit elsewhere)
          if (ra.k !== rb.k && ra.s !== rb.s && Math.abs(ra.t - rb.t) <= SPLIT && !ra.loss && !rb.loss && ra.dmg > 0 && rb.dmg > 0) { split++; if (splitKm.length < 3) splitKm.push([ra.k, rb.k]); }
          if (ra.loss && rb.loss && ra.k !== rb.k && ra.s === rb.s && Math.abs(ra.t - rb.t) <= LOSS_SYNC) {
            lossSync++; if (syncKm.length < 3) syncKm.push([ra.k, rb.k]);
            if (ra.na <= 20 && rb.na <= 20) syncDays.add(eveDay(ra.t));   // died together in a small fight
          }
        }
      });
      // on DEATH_DAYS+ days, and on a fair share of the days either lost a ship: two friends of six years reach six days
      var lossDays = function (rows) { return new Set(rows.filter(function (r) { return r.loss && r.na <= 20; }).map(function (r) { return eveDay(r.t); })).size; };
      var deaths = syncDays.size >= DEATH_DAYS && syncDays.size >= DEATH_SHARE * Math.min(lossDays(A), lossDays(B));
      var oa = owners[p.a] || {}, ob = owners[p.b] || {}, born = oa.born && ob.born ? Math.abs(oa.born - ob.born) : Infinity;
      var keep = keeps.get(p), fa = keep ? keep[0] : null, fb = keep ? keep[1] : null, sync = keep ? syncOf(A, B, keep[2]) : null;
      var toB = !!(fa && fa.ok), toA = !!(fb && fb.ok), passes = toA || toB, way = toA && toB ? 'both' : 'one', two = [p.a, p.b];
      var beside = function (h, but) { return gangOf(but, Object.keys(after[h]).map(Number), alike); };
      var gang = Math.max(toB ? beside(p.b, two) : 0, toA ? beside(p.a, two) : 0);
      if (passes) Object.keys(after).forEach(function (h) {
        var l = after[h]; h = +h;
        if (two.indexOf(h) >= 0 || !(l[p.a] >= (toB ? fa.share : 0)) || !(l[p.b] >= (toA ? fb.share : 0)) || alike(h, p.a) || alike(h, p.b)) return;
        gang = Math.max(gang, 1 + beside(h, two.concat(h)));   // the hub is a player as well
      });
      var fol = passes && gang < FOLLOW.from[way];
      var f = {
        shared: W.shared * Math.log2(1 + p.w),
        coupling: W.coupling * 2 * (Math.min(pba, pab) - 0.5),   // both ways: a friend of a multiboxer is 100% one way only
        days: W.days * Math.log2(p.days.size),
        systems: W.systems * Math.log2(p.sys.size),
        sameHull: W.sameHull * (p.sameHull / nab),
        supportPair: oA.support !== oB.support ? W.supportPair : 0,
        sameCorp: W.sameCorp * (p.sameCorp / nab > 0.8 ? 1 : 0),
        lossSync: W.lossSync * Math.min(lossSync, 3),
        deathLink: deaths ? W.deathLink : 0,
        split: W.split * Math.min(split, 4),
        nameLike: similarNames(names[p.a], names[p.b]) ? W.nameLike : 0,
        nameInside: !similarNames(names[p.a], names[p.b]) && nameInside(names[p.a], names[p.b]) ? W.nameInside : 0,
        idClose: p.a > NEW_ID && Math.abs(p.a - p.b) <= 50 && born > OWNER.bornHour ? W.idClose : 0,   // the same fact as bornClose
        identicalFit: W.identicalFit * Math.min(p.fit / 3, 1),
        bornClose: born <= OWNER.born ? W.bornClose : born <= OWNER.bornHour ? W.bornClose / 2 : 0,
        joinSync: W.joinSync * Math.min(joinSync(oa.joins, ob.joins), 2),
        sameBio: oa.bio && oa.bio === ob.bio ? W.sameBio : 0,
        follow: passes ? W.follow * FOLLOW[way][Math.min(gang, 4)] : 0,
        portrait: sameFace(oa, ob) ? W.portrait : 0,
        portraitBg: !sameFace(oa, ob) && bgDist(oa.bg, ob.bg) <= OWNER.bg ? W.portraitBg : 0,
        nameStyle: sameStyle(names[p.a], names[p.b]) ? W.nameStyle : 0
      };
      var score = W.prior;
      Object.keys(f).forEach(function (k) { score += f[k]; });
      // low coupling blocks a link unless a busy main explains it: died together on many days; the alt is almost never
      // out without the main and they look made together; or one naming pattern on 20+ shared kills
      var named = f.nameLike > 0 || f.nameInside > 0 || f.idClose > 0 || f.bornClose > 0 || f.joinSync > 0 || f.sameBio > 0 || f.portrait > 0;   // same corporation alone is not enough: a corp follows its FC too
      var follows = Math.max(pba, pab) >= 0.85 && p.days.size >= 10 && named;
      var nameSet = named && nab >= 20 && p.days.size >= 5;
      var bypass = deaths || follows || nameSet || fol;
      if ((Math.min(pba, pab) < GATE.coupling || p.days.size < GATE.days) && !bypass) score = Math.min(score, THRESH.low - 0.01);
      if ((follows || nameSet) && !(deaths)) score = Math.max(score, THRESH.med + 0.5);
      if (deaths || fol) score = Math.max(score, THRESH.med + 0.5);
      var fr = {}; Object.keys(f).forEach(function (k) { fr[k] = r2(f[k]); });
      out.push({ a: p.a, b: p.b, score: r2(score), shared: nab, together: [Math.round(pba * 100), Math.round(pab * 100)],
        days: p.days.size, systems: p.sys.size, split: split, lossSync: lossSync, syncDays: syncDays.size, follows: follows, nameSet: nameSet, joins: f.joinSync ? joinTimes(oa.joins, ob.joins) : 0, out: [fa, fb], gang: gang, weak: passes && !fol, f: fr,
        sync: sync, twin: oA.lost && oB.lost ? twinOf(A, B) : { days: 0, n: 0, same: 0, ok: false }, kin: nameKin(names[p.a], names[p.b]),   // for altsOf only: the score and the groups are as they were tuned
        km: p.km.slice(-5), splitKm: splitKm, syncKm: syncKm });
      if (cache) p.result = out[out.length - 1];
    });
    out.sort(function (x, y) { return y.score - x.score; });
    return { pairs: out, on: on, byKm: byKm };
  }

  // pairs to players: near-complete linkage, so one strong group does not pull its friends in through a single link
  function cluster(pairs, min) {
    var edge = new Map(); pairs.forEach(function (p) { edge.set(p.a + ':' + p.b, p.score); });
    var sc = function (a, b) { return edge.get(a < b ? a + ':' + b : b + ':' + a); };
    var of = new Map(), groups = [];
    for (var n = 0; n < pairs.length; n++) {
      var p = pairs[n];
      if (p.score < min) break;
      var ga = of.get(p.a), gb = of.get(p.b);
      if (ga && ga === gb) continue;
      var A = ga ? ga.m : [p.a], B = gb ? gb.m : [p.b];
      var lo = Infinity, missing = 0;
      A.forEach(function (x) { B.forEach(function (y) { var v = sc(x, y); if (v == null) missing++; else lo = Math.min(lo, v); }); });
      if (missing > (A.length * B.length) * 0.25 || lo < min) continue;
      var g = ga || gb || { m: [] };
      if (!ga && !gb) { g.m = [p.a, p.b]; groups.push(g); }
      else if (ga && gb) { Array.prototype.push.apply(ga.m, gb.m); groups.splice(groups.indexOf(gb), 1); gb.m.forEach(function (x) { of.set(x, ga); }); }
      else g.m.push(ga ? p.b : p.a);
      g.m.forEach(function (x) { of.set(x, g); });
    }
    return groups.map(function (g) { return g.m; });
  }
  // two groups plainly made as one set (ids next to each other, one naming pattern, born or joining corps in the same
  // minutes, one portrait) and on 3+ kills together (any scored pair; the gate may hold its score down): one player
  // (a 12-client set stayed split 9 + 2 until portraits were read)
  function ownerSign(oa, ob) {
    if (!oa || !ob) return false;
    return (oa.born && ob.born && Math.abs(oa.born - ob.born) <= OWNER.bornHour) || joinSync(oa.joins, ob.joins) > 0 || sameFace(oa, ob);
  }
  function mergeMade(groups, pairs, names, owners) {
    var edge = new Map(); pairs.forEach(function (p) { edge.set(p.a + ':' + p.b, p.score); });
    var sc = function (a, b) { return edge.get(a < b ? a + ':' + b : b + ':' + a); };
    owners = owners || {};
    var made = function (a, b) { return (a > NEW_ID && Math.abs(a - b) <= 50) || similarNames(names[a], names[b]) || ownerSign(owners[a], owners[b]); };
    var changed = true;
    while (changed) {
      changed = false;
      for (var i = 0; i < groups.length && !changed; i++) for (var j = i + 1; j < groups.length && !changed; j++) {
        var A = groups[i], B = groups[j], n = 0, m = 0, linked = false;
        A.forEach(function (x) { B.forEach(function (y) { n++; if (made(x, y)) m++; if (sc(x, y) != null) linked = true; }); });
        if (m / n >= 0.8 && linked) {
          A.parts = (A.parts || [A.slice()]).concat(B.parts || [B.slice()]);   // each part keeps its own strong links
          Array.prototype.push.apply(A, B); groups.splice(j, 1); changed = true;
        }
      }
    }
    return groups;
  }

  // a sign that two characters may be one owner, not two people who fly together: they died together, look made
  // together (ids next to each other, one naming pattern, born minutes apart), joined a corp in the same minutes, share
  // a portrait, fit the same hull and weapon for the same damage again and again, or sit in one corporation (weak: a
  // corp follows its FC too, but a logi or booster alt often has nothing else)
  function owned(p) { return p.lossSync > 0 || p.f.idClose > 0 || p.f.nameLike > 0 || p.f.nameInside > 0 || p.f.identicalFit >= W.identicalFit || p.f.sameCorp > 0 || p.f.bornClose > 0 || p.f.joinSync > 0 || p.f.sameBio > 0 || p.f.follow > 0 || p.f.portrait > 0; }
  // in a group of 3+, a member with no such sign towards anyone in it may be a wingman (a friend who flies with a
  // multiboxer every day is on most of their kills, both ways, but never dies with them, was not made with them, flies
  // their own hull and sits in another corp) or a character from another set of the same owner: an account holds three
  // characters, and two sets of one owner showed no birth, join or portrait sign across 108 pairs. Killmails cannot tell
  // the two apart, so the member is not called an alt; it is kept in `near`, always with the group.
  function prune(groups, edge) {
    return groups.map(function (m) {
      if (m.length < 3) return m;
      var keep = m.filter(function (x) {
        return m.some(function (y) { var p = y !== x && edge.get(Math.min(x, y) + ':' + Math.max(x, y)); return p && owned(p); });
      });
      if (keep.length < 2) return m;
      if (keep.length < m.length) keep.near = m.filter(function (x) { return keep.indexOf(x) < 0; });
      if (m.parts) keep.parts = m.parts.map(function (q) { return q.filter(function (x) { return keep.indexOf(x) >= 0; }); });
      return keep;
    });
  }

  // a character left out of a group only because one of its pairs is weak or unseen (too few shared kills) joins it
  // when it links strongly to many members, weakly to few, and shows an owner sign towards one of them (from one
  // member of a 12-character set: 9 links of 4.1 to 8.5 and one held under the gate kept it out of its own set)
  function attach(groups, pairs, edge) {
    var inG = new Set(); groups.forEach(function (m) { m.forEach(function (x) { inG.add(x); }); });
    var loose = new Set(); pairs.forEach(function (p) { if (!inG.has(p.a)) loose.add(p.a); if (!inG.has(p.b)) loose.add(p.b); });
    loose.forEach(function (x) {
      var best = null, most = 0;
      groups.forEach(function (m) {
        var links = m.map(function (y) { return edge.get(Math.min(x, y) + ':' + Math.max(x, y)); }).filter(Boolean);
        var strong = links.filter(function (p) { return p.score >= THRESH.high; }).length, weak = links.filter(function (p) { return p.score < THRESH.low; }).length;
        if (m.length >= 2 && strong >= Math.max(2, Math.ceil(m.length / 3)) && strong > most && weak <= Math.floor(strong / 4) && links.some(owned)) { best = m; most = strong; }
      });
      if (best) best.push(x);
    });
    return groups;
  }

  function report(kms, opts) {
    var b = build(kms, opts), pairs = b.pairs, byKm = b.byKm;
    var edge = new Map(pairs.map(function (p) { return [p.a + ':' + p.b, p]; }));
    var groups = prune(attach(mergeMade(cluster(pairs, THRESH.low), pairs, (opts && opts.names) || {}, opts && opts.owners), pairs, edge), edge);
    var players = groups.map(function (m) {
      var links = [];
      for (var i = 0; i < m.length; i++) for (var j = i + 1; j < m.length; j++) {
        var p = edge.get(Math.min(m[i], m[j]) + ':' + Math.max(m[i], m[j])); if (p) links.push(p);
      }
      var q25 = function (list) { var v = list.map(function (p) { return p.score; }).sort(function (x, y) { return x - y; }); return v[Math.floor(v.length * 0.25)]; };
      var ls = links.map(function (p) { return p.score; }), mean = q25(links);   // the weak links decide
      // a set merged as made together: each part by its own links (the links across are held down by the gate)
      var parts = (m.parts || []).filter(function (q) { return q.length >= 2; });
      if (parts.length > 1) mean = Math.min.apply(null, parts.map(function (q) { return q25(links.filter(function (p) { return q.indexOf(p.a) >= 0 && q.indexOf(p.b) >= 0; })); }));
      var best = 0, bestKm = 0, set = new Set(m);   // hard lower bound: most members on one killmail
      byKm.forEach(function (members, km) {
        var u = new Set(members.filter(function (x) { return set.has(x[0]); }).map(function (x) { return x[0]; })).size;
        if (u > best) { best = u; bestKm = km; }
      });
      var conf = mean >= THRESH.high ? 'high' : mean >= THRESH.med ? 'med' : 'low';
      var hard = links.some(function (p) { return p.f.identicalFit > 0 || p.lossSync > 0; });   // a duo always together looks like a 2-box
      var share = function (ok) { return links.filter(ok).length / Math.max(1, links.length); };
      var made = share(function (p) { return p.f.idClose > 0 || p.f.nameLike > 0 || p.f.nameInside > 0 || p.f.bornClose > 0; });
      var joined = share(function (p) { return p.f.joinSync > 0; }), faces = share(function (p) { return p.f.portrait > 0; });
      var longRun = ls.length && links.map(function (p) { return p.days; }).sort(function (x, y) { return x - y; })[Math.floor(links.length / 2)] >= 8;
      var died = links.some(function (p) { return p.lossSync > 0; });
      var strong = made >= 0.3 || died || joined >= 0.3 || faces >= 0.3, owner = strong || longRun;
      var confidence = m.length === 2 && !hard && conf === 'high' ? 'med' : conf;
      if (confidence === 'high' && !owner) confidence = 'med';
      if (confidence === 'high' && !strong) confidence = 'med';
      if (confidence === 'med' && m.length >= 3 && made >= 0.6) confidence = 'high';   // a set made together and fighting together
      if (m.length === 2 && !owner && confidence === 'med') confidence = 'low';
      return { chars: m, near: m.near || [], clients: { estimate: m.length, seenTogetherMax: best, proofKm: bestKm }, confidence: confidence,
        why: { madeTogether: Math.round(made * 100), diedTogether: died, manyDays: !!longRun, joinedTogether: Math.round(joined * 100), sameFace: Math.round(faces * 100) }, score: r2(mean),
        evidence: links.sort(function (x, y) { return y.score - x.score; }).slice(0, 6), estimate: true };
    }).sort(function (x, y) { return y.clients.estimate - x.clients.estimate || y.score - x.score; });
    return { players: players, pairs: pairs, on: b.on, killmails: byKm.size, box: boxed(players, b.on, byKm, (opts && opts.full) || {}) };
  }
  /* Who changes ships together with a multibox set? A set of 3+ clients flies one hull; its owner's other characters fly that
     very hull with it, day after day and hull after hull, while friends beside it bring their own. Per day and hull of the set:
     an outsider in the same hull scores by how rare that hull was among the other outsiders (a doctrine fleet scores nothing).
     Measured on 60 days of killmails of the whole server, 848 sets, without the alliance this was first seen in: of 1,500
     outsiders 450 pass. Names and corporation joins, which the rule does not look at, match the set's as often for the sure
     ones as for characters surely of one owner (all of that rate), for the others 72% and 93% of it: so those stay 'maybe'. */
  var BOX = { set: 3, one: 0.7, days: 3, hulls: 2, same: 0.85, info: 4, out: 0.7, sure: { hulls: 3, info: 5 }, pod: new Set([670, 33328]) };
  function boxed(players, on, byKm, full) {
    var out = [];
    players.forEach(function (g) {
      if (g.confidence !== 'high' || g.chars.length < BOX.set) return;
      var set = new Set(g.chars), D = {}, setDays = new Set(), who = {}, first = Infinity;
      g.chars.forEach(function (c) { (on.get(c) || []).forEach(function (r) { if (!r.so) { setDays.add(eveDay(r.t)); first = Math.min(first, r.t); } }); });
      byKm.forEach(function (m) {
        var n = {}, all = 0, top = 0, day = '';
        m.forEach(function (x) { if (set.has(x[0]) && !x[1].loss && x[1].ship && !BOX.pod.has(x[1].ship)) { all++; n[x[1].ship] = (n[x[1].ship] || 0) + 1; day = eveDay(x[1].t); } });
        Object.keys(n).forEach(function (h) { if (n[h] > (n[top] || 0)) top = +h; });
        if (!top || n[top] < 2 || n[top] < BOX.one * all) return;
        var o = D[day + ':' + top] = D[day + ':' + top] || { day: day, hull: top, by: {} };
        m.forEach(function (x) { if (!set.has(x[0]) && !x[1].loss && x[1].ship && !BOX.pod.has(x[1].ship)) o.by[x[0]] = o.by[x[0]] || x[1].ship === top; });
      });
      Object.keys(D).forEach(function (k) {
        var o = D[k], ids = Object.keys(o.by), same = ids.filter(function (c) { return o.by[c]; }).length;
        ids.forEach(function (c) {
          var w = who[c] = who[c] || { days: new Set(), same: new Set(), hulls: new Set(), info: 0 };
          w.days.add(o.day);
          if (o.by[c]) { w.same.add(o.day); w.hulls.add(o.hull); w.info -= Math.log2((same - 1 + 0.3) / ids.length); }
        });
      });
      Object.keys(who).forEach(function (c) {
        var w = who[c], id = +c, share = w.same.size / w.days.size, mine = new Set(), both = 0;
        // their own page is needed: of a client seen only on the set's killmails nobody knows the days it is out without it
        if (full[id] == null || w.same.size < BOX.days || w.hulls.size < BOX.hulls || share < BOX.same || w.info < BOX.info) return;
        (on.get(id) || []).forEach(function (r) { if (!r.so && r.t >= Math.max(full[id], first)) mine.add(eveDay(r.t)); });
        mine.forEach(function (d) { if (setDays.has(d)) both++; });
        var with1 = mine.size ? both / mine.size : 0;
        if (with1 < BOX.out) return;
        out.push({ id: id, set: g.chars, days: w.same.size, hulls: w.hulls.size, info: r2(w.info), share: r2(share), with1: r2(with1),
          sure: w.hulls.size >= BOX.sure.hulls && w.info >= BOX.sure.info });
      });
    });
    return out;
  }
  // characters worth naming before scoring (names feed the "made together" signs): everyone in a candidate pair
  function pairChars(kms, opts) {
    var ids = new Set();
    build(kms, opts).pairs.forEach(function (p) { if (p.score >= THRESH.low - 1) { ids.add(p.a); ids.add(p.b); } });
    return Array.from(ids);
  }
  // The alts of one pilot, each with the reasons, for a report that names the likely ones and the possible ones. A group
  // needs its members tied to each other; an alt need only be tied to the pilot (a scout or tackle alt and a second
  // fighter may never meet), so every character on 3+ of the pilot's killmails is looked at on its own.
  // Reasons that hardly ever join two people: made (born within 10 minutes, ids next to each other), join, bio, face, died
  // (together on DEATH_DAYS+ days), follow, box (changes ships with a multibox set, boxed). 2+ of them, or one and a name
  // made alike, make it 'high'; joining corporations together on two dates and a sure box count twice; one alone 'maybe' (with 3+ days together). One fit for the same damage is only told: a doctrine fleet
  // has that too. A 'high' alt's own ties count as the pilot's.
  // sync (they log in and out together, in the same ship) and twin (they lose the same ship with the same fit side by side)
  // are two more, but the same habits as follow and died: each two count once. A name with the same beginning or a word in
  // common (kin) is as good as one made alike beside another reason. A name by itself makes it 'maybe' when the two are
  // together on NAME_DAYS+ days and never fought in two places at once: 52% of such pairs carry an ESI owner sign, 72% of
  // those with names made alike, 6% of pairs with unlike names. A main who plays every day has no other sign (2026-12-23).
  var NAME_DAYS = 5;
  function reasons(p) {
    var f = p.f, hard = [], soft = [];
    if (f.bornClose >= W.bornClose || f.idClose > 0 || (f.bornClose > 0 && p.a > NEW_ID && Math.abs(p.a - p.b) <= 50)) hard.push('made');
    if (f.joinSync > 0) hard.push('join');
    if (f.sameBio > 0) hard.push('bio');
    if (f.portrait > 0) hard.push('face');
    if (f.deathLink > 0) hard.push('died');
    if (f.follow > 0) (p.weak ? soft : hard).push('follow');
    if (p.sync && p.sync.ok) hard.push('sync');
    if (f.nameLike > 0 || f.nameInside > 0) soft.push('name');
    if (p.twin && p.twin.ok) hard.push('twin');
    if (p.kin) soft.push('kin');
    if (f.identicalFit >= W.identicalFit) soft.push('fit');
    return { hard: hard, soft: soft, twice: p.joins >= 2 ? 'join' : '' };
  }
  // how many reasons of their own: two that tell one habit count once
  function signs(o) {
    var has = function (w) { return o.hard.indexOf(w) >= 0; };
    return o.hard.length + (typeof o.twice === 'string' ? (o.twice ? 1 : 0) : Object.keys(o.twice).length) - (has('sync') && has('follow') ? 1 : 0) - (has('twin') && has('died') ? 1 : 0);
  }
  function altsOf(rep, id) {
    var g = playerOf(rep, id), group = g && g.confidence === 'high' ? g.chars.filter(function (x) { return x !== id; }) : [];
    var core = [id].concat(group), got = {}, by = {};
    rep.pairs.forEach(function (p) { (by[p.a] = by[p.a] || []).push(p); (by[p.b] = by[p.b] || []).push(p); });
    var look = function () {
      var c = {};
      core.forEach(function (x) { (by[x] || []).forEach(function (p) {
        var y = p.a === x ? p.b : p.a;
        if (y === id || (core.indexOf(y) >= 0 && x !== id)) return;
        var w = reasons(p), o = c[y] = c[y] || { hard: [], soft: [], twice: {}, days: 0, shared: 0, out: null };
        if (w.twice) o.twice[w.twice] = 1;
        if (p.split) o.split = 1;
        w.hard.forEach(function (k) { if (o.hard.indexOf(k) < 0) o.hard.push(k); });
        w.soft.forEach(function (k) { if (o.soft.indexOf(k) < 0) o.soft.push(k); });
        if (x === id || (!o.own && p.days > o.days)) { o.days = p.days; o.shared = p.shared; o.own = x === id; }
        // which of the two keeps to the other's days: the alt to the pilot's, or the pilot to theirs (then they are the main)
        var alt = y === p.a ? p.out[0] : p.out[1], main = y === p.a ? p.out[1] : p.out[0], out = alt && alt.ok ? alt : main && main.ok ? main : null;
        if (out && (x === id || !o.out)) o.out = { days: out.days, both: out.both, main: out !== alt && x === id };
      }); });
      // a set the pilot (or an alt of theirs) changes ships with, or somebody who does so with the pilot's own set
      (rep.box || []).forEach(function (b) {
        var inside = b.set.some(function (x) { return core.indexOf(x) >= 0; }), it = core.indexOf(b.id) >= 0;
        if (inside === it) return;
        (it ? b.set : [b.id]).forEach(function (y) {
          var o = c[y] = c[y] || { hard: [], soft: [], twice: {}, days: 0, shared: 0, out: null };
          if (o.hard.indexOf('box') < 0) o.hard.push('box');
          if (b.sure) o.twice.box = 1;
          if (!o.own && b.days > o.days) o.days = b.days;
        });
      });
      return c;
    };
    for (var turn = 0, grew = true; turn < 3 && grew; turn++) {
      grew = false;
      var c = look();
      Object.keys(c).forEach(function (k) {
        var o = c[k], y = +k, soft = function (w) { return o.soft.indexOf(w) >= 0; };
        var like = soft('name') || soft('kin'), n = signs(o), inG = group.indexOf(y) >= 0;
        var level = inG || n >= 2 || (n && like) ? 'high' : (n && o.days >= 3) || (like && o.days >= NAME_DAYS && !o.split) ? 'maybe' : '';
        // one found through another alt has fewer ties to the pilot alone, and the next turn looks at those only
        if (!level || (got[y] && got[y].level === 'high' && level !== 'high')) return;
        // one: a sign that is enough by itself, so the report need not look for a second reason to tell
        got[y] = { id: y, level: level, why: o.hard.map(function (h) { return h === 'join' && o.twice.join ? 'joins' : h; }).concat(o.soft.filter(function (w) { return w !== 'kin' || !soft('name'); })), days: o.days, shared: o.shared, out: o.out };
        if (Object.keys(o.twice).length) got[y].one = 1;
        if (level === 'high' && core.indexOf(y) < 0) { core.push(y); grew = true; }
      });
    }
    // the same set as a possible one (two signs with it, or one and a like name) and also out with the pilot: as possible as that one
    Object.keys(got).forEach(function (k) {
      if (got[k].level !== 'maybe') return;
      (by[k] || []).forEach(function (p) {
        var z = p.a === +k ? p.b : p.a, w = reasons(p), n = signs(w), mine = (by[id] || []).filter(function (q) { return q.a === z || q.b === z; })[0];
        if (z === id || got[z] || !mine || mine.days < 3 || mine.split || !(n >= 2 || (n && (w.soft.indexOf('name') >= 0 || w.soft.indexOf('kin') >= 0)))) return;
        got[z] = { id: z, level: 'maybe', why: ['via'], via: +k, days: mine.days, shared: mine.shared, out: null };
      });
    });
    // only keeps to the pilot's days, and has an owner sign with somebody else who is not in this set: that one's alt
    Object.keys(got).forEach(function (k) {
      var o = got[k], y = +k;
      if (o.level !== 'maybe' || o.why[0] !== 'follow' || o.why.indexOf('name') >= 0 || !o.out || o.out.main) return;
      var other = playerOf(rep, y);
      if ((other && other.confidence === 'high' && other.chars.indexOf(id) < 0) || (by[y] || []).some(function (p) {
        var z = p.a === y ? p.b : p.a;
        return z !== id && !got[z] && reasons(p).hard.some(function (h) { return h !== 'follow' && h !== 'died'; });
      })) delete got[k];
    });
    group.forEach(function (y) { if (!got[y]) got[y] = { id: y, level: 'high', why: [], days: 0, shared: 0, out: null }; });
    return Object.keys(got).map(function (k) { return got[k]; }).sort(function (a, b) {
      return (a.level === 'high' ? 0 : 1) - (b.level === 'high' ? 0 : 1) || b.why.length - a.why.length || b.days - a.days;
    });
  }
  // logi, boosters, ewar, bubblers and tacklers: the hulls a second client is most often parked in
  function supportHull(g) { return SUPPORT_GROUPS.has(g) || TACKLE_HULLS.has(g); }
  // two characters' owner signs alone, before any page is read (whose pages are worth reading)
  function signsOf(oa, ob, na, nb) {
    return (ownerSign(oa, ob) || (oa && ob && oa.bio && oa.bio === ob.bio) ? 2 : 0) + (similarNames(na, nb) || nameInside(na, nb) || nameKin(na, nb) ? 1 : 0);
  }
  // the player a character belongs to, or the players inside a corporation / alliance (most of their rows in it)
  function playerOf(rep, id) { return rep.players.filter(function (p) { return p.chars.indexOf(id) >= 0; })[0] || null; }
  function playersIn(rep, kind, id) {
    var field = kind === 'alliance' ? 'ally' : 'corp';
    return rep.players.filter(function (p) {
      var rows = [].concat.apply([], p.chars.map(function (c) { return (rep.on.get(c) || []).filter(function (r) { return !r.so; }); }));
      return rows.length && rows.filter(function (r) { return r[field] === id; }).length / rows.length >= 0.5;
    });
  }

  // ---------- fight roles of one pilot from their own killmails ----------
  var DROP_GROUPS = new Set([30, 659, 547, 485, 1538, 4594, 5120, 883]);   // titan, super, carrier, dread, FAX, lancer, command carrier, rorqual
  var BLOPS = 898, DROP_MAX = 40;
  var CYNO_HULLS = new Set([833, 830, 834, 898, 25, 28, 237]);       // force recon, covert ops, bomber, black ops, T1 frigate, T1 industrial, corvette
  var TACKLE_HULLS = new Set([831, 541, 894]);                       // interceptor, interdictor, heavy interdictor
  var CYNO = { 21096: 'normal', 28646: 'covert', 52694: 'industrial' };   // counted in a high slot only: 6% of the losses with one just carried it
  var TACKLE_MODS = new Set([   // warp scramblers and disruptors (group 52), stasis webs (group 65), from ESI
    447, 448, 3242, 3244, 5399, 5401, 5403, 5405, 5439, 5441, 5443, 5445, 14242, 14244, 14246, 14248, 14250, 14252, 14254, 14256, 14258,
    14260, 14656, 14658, 14660, 14662, 14664, 14666, 14668, 14670, 15431, 15433, 15887, 15889, 15891, 15893, 16140, 21510, 21512, 22476,
    28516, 28518, 32459, 40730, 40731, 40732, 40733, 40734, 40736, 40737, 40750, 40752, 40754, 40756, 40758, 40762, 40764, 41061, 41062,
    47732, 47736, 56303, 56304, 97956, 97957,
    526, 527, 4025, 4027, 4029, 4031, 14262, 14264, 14266, 14268, 14270, 14648, 14650, 14652, 14654, 15419, 17500, 17559, 28514, 30328,
    41038, 47702, 97955, 98712, 98845]);

  function roles(kms, id, opts) {
    var g = (opts && opts.group) || function () { return 0; };
    var seen = new Set(), p = { kills: 0, losses: 0, cynoFit: [], drop: { normal: [], covert: [] }, tackle: [] };
    (kms || []).forEach(function (k) {
      if (!k || !k.killmail_id || seen.has(k.killmail_id) || (k.zkb && k.zkb.npc)) return;
      seen.add(k.killmail_id);
      var all = k.attackers || [], att = all.filter(function (a) { return a.character_id; }), v = k.victim || {};
      var total = att.reduce(function (s, a) { return s + (a.damage_done || 0); }, 0) || 1;
      var small = all.length <= DROP_MAX;
      var caps = small && all.some(function (a) { return DROP_GROUPS.has(g(a.ship_type_id)); });
      var blops = small && !caps && all.some(function (a) { return g(a.ship_type_id) === BLOPS; });
      att.forEach(function (a) {
        if (a.character_id !== id) return;
        p.kills++;
        var hull = g(a.ship_type_id), low = (a.damage_done || 0) / total < 0.03;
        if ((caps || blops) && low && CYNO_HULLS.has(hull) && !DROP_GROUPS.has(hull)) p.drop[caps ? 'normal' : 'covert'].push(k.killmail_id);
        if (TACKLE_HULLS.has(hull) || TACKLE_MODS.has(a.weapon_type_id)) p.tackle.push(k.killmail_id);
      });
      if (v.character_id === id) {
        p.losses++;
        for (var i = 0; i < (v.items || []).length; i++) { var it = v.items[i], c = it.flag >= 27 && it.flag <= 34 && CYNO[it.item_type_id]; if (c) { p.cynoFit.push([k.killmail_id, c]); break; } }
      }
    });
    var out = [], share = function (x) { return p.kills ? x / p.kills : 0; };
    var conf = function (n, s) { return n >= 10 && s >= 0.3 ? 'high' : n >= 4 && s >= 0.15 ? 'med' : 'low'; };
    if (p.cynoFit.length) {
      var kinds = Array.from(new Set(p.cynoFit.map(function (x) { return x[1]; }))).sort();
      out.push({ role: 'cyno', kinds: kinds, fact: true, n: p.cynoFit.length, confidence: 'high', km: p.cynoFit.slice(-3).map(function (x) { return x[0]; }) });
    }
    ['normal', 'covert'].forEach(function (kind) {
      var list = p.drop[kind];
      if (list.length >= 2) out.push({ role: 'drop-' + kind, n: list.length, share: Math.round(share(list.length) * 100), confidence: conf(list.length, share(list.length)), km: list.slice(-3) });
    });
    if (p.tackle.length >= 3) out.push({ role: 'tackle', n: p.tackle.length, share: Math.round(share(p.tackle.length) * 100), confidence: conf(p.tackle.length, share(p.tackle.length)), km: p.tackle.slice(-3) });
    return { kills: p.kills, losses: p.losses, roles: out };
  }

  // ---------- look-alike names in a pasted local: A, A-1, A-2 or Name I, Name II as one probable player ----------
  // From the names alone (plus ids and corporations when known). On 22k pilot names a random 300-name local held about
  // 0.6 such sets, most made the same day (ids within DAY_IDS), e.g. one stem with I to XVIII a few hundred ids apart.
  var DAY_IDS = 5000;   // character ids made in about a day (2018 to 2026: some 13M ids)
  var CITIZEN = /^(Amarr|Caldari|Gallente|Minmatar) Citizen\b/;   // the game's default names, shared by strangers
  function parseName(n) {
    var m = /^(.*[^\d\s._-])([\s._-]*)(\d{1,3})$/.exec(n);
    if (m) return { s: m[1], st: m[2] + '9' };
    m = /^(.*\S)([\s._-]+)([IVX]{1,5})$/.exec(n);
    if (m) return { s: m[1], st: m[2] + 'I' };
    return { s: n, st: '' };
  }
  function nameGroups(people) {
    var by = {}, groups = [], inG = new Set();
    (people || []).forEach(function (p) {
      if (!p || !p.id || !p.name) return;
      var q = parseName(String(p.name));
      (by[q.s] = by[q.s] || []).push({ id: p.id, name: String(p.name), corp: p.corp || 0, s: q.s, st: q.st });
    });
    Object.keys(by).forEach(function (s) {
      var g = by[s], st = {};
      g.forEach(function (x) { if (x.st) st[x.st] = 1; });
      // one numbering style (A-1, A-2 or A 1, A 2, not A-1 and A 2), a real stem, not a default "<race> Citizen" name
      if (g.length < 2 || Object.keys(st).length !== 1 || s.replace(/[^A-Za-z]/g, '').length < 3 || CITIZEN.test(s)) return;
      groups.push(g); g.forEach(function (x) { inG.add(x.id); });
    });
    // one letter apart ("de In", "fe In") only with a second sign: one player corporation or made the same day
    var rest = [];
    Object.keys(by).forEach(function (s) { if (!CITIZEN.test(s)) by[s].forEach(function (x) { if (!inG.has(x.id)) rest.push(x); }); });
    if (rest.length <= 1000) {
      var link = {}, find = function (x) { while (link[x] !== undefined && link[x] !== x) x = link[x]; return x; };
      for (var i = 0; i < rest.length; i++) for (var j = i + 1; j < rest.length; j++) {
        var a = rest[i], b = rest[j], corp = a.corp >= 98e6 && a.corp === b.corp, day = a.id > NEW_ID && b.id > NEW_ID && Math.abs(a.id - b.id) <= DAY_IDS;
        // one stem was judged above (Nyx II and Nyx 89: two numbering styles, two players)
        if ((corp || day) && a.s !== b.s && (similarNames(a.name, b.name) || nameInside(a.name, b.name))) { var ra = find(a.id), rb = find(b.id); link[ra] = ra; if (ra !== rb) link[rb] = ra; }
      }
      var sets = {};
      rest.forEach(function (x) { if (link[x.id] === undefined) return; var r = find(x.id); (sets[r] = sets[r] || []).push(x); });
      Object.keys(sets).forEach(function (k) { if (sets[k].length >= 2) groups.push(sets[k]); });
    }
    return groups.map(function (g) {
      g.sort(function (x, y) { return x.name.localeCompare(y.name, undefined, { numeric: true }); });
      var ids = g.map(function (x) { return x.id; }).sort(function (x, y) { return x - y; });
      return { chars: g.map(function (x) { return x.id; }), names: g.map(function (x) { return x.name; }), estimate: true,
        why: { sameDay: ids[0] > NEW_ID && ids[ids.length - 1] - ids[0] <= DAY_IDS, sameCorp: g[0].corp >= 98e6 && g.every(function (x) { return x.corp === g[0].corp; }) } };
    }).sort(function (x, y) { return y.chars.length - x.chars.length || x.names[0].localeCompare(y.names[0]); });
  }

  return { W: W, THRESH: THRESH, build: build, cluster: cluster, mergeMade: mergeMade, report: report, pairChars: pairChars,
    playerOf: playerOf, playersIn: playersIn, roles: roles, similarNames: similarNames, nameInside: nameInside, nameKin: nameKin, syncOf: syncOf, twinOf: twinOf, dhash: dhash, bgSig: bgSig, bgDist: bgDist, portraitSig: portraitSig, hamming: hamming, sameFace: sameFace, nameStyle: nameStyle, OWNER: OWNER, NEW_ID: NEW_ID, NEAR: NEAR, nameGroups: nameGroups,
    nearIds: nearIds, nearSign: nearSign, bioKey: bioKey, bioHash: bioHash, saidIn: saidIn, linkedIn: linkedIn, saidOf: saidOf, said: said, followOf: followOf, altsOf: altsOf, boxed: boxed, joinTimes: joinTimes, signsOf: signsOf, supportHull: supportHull };
});
