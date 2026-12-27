/* Cat's Eye — 3D fight replay (loaded on the first click of "3D replay", nothing before that).
   scene(input) turns a fight report into actors, kills and shots on a time line (plain data, tested in Node);
   open(doc, a, sc, o) plays it on a canvas: no 3D library, a small perspective projection of our own.
   Ships that died sit where their killmail says (metres in the system, ESI victim.position); every other ship
   is placed near its side for the picture, and the screen says so. Distances in labels are the real ones.
   window.WCPvp3D in a page, module.exports in Node. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WCPvp3D = api;
})(typeof window !== 'undefined' ? window : this, function (root) {
  'use strict';

  var PODS = [670, 33328];
  /* a weapon or drone name as the game log writes it, in any client language -> what the replay draws */
  var KIND_RE = [
    ['bomb', /smart ?bomb|스마트 ?폭탄|스마트밤|умная бомба|スマートボム|smartbombe|bomba inteligente|bombe intelligente/i],
    ['missile', /missile|rocket|torpedo|launcher|미사일|로켓|어뢰|런처|ракет|торпед|пусков|ミサイル|ロケット|魚雷|ランチャー|rakete|werfer|misil|cohete|torpedo|lanzador|roquette|lanceur/i],
    ['drone', /drone|fighter|드론|파이터|дрон|истребител|ドローン|ファイター|drohne|jäger|dron|caza|chasseur|hobgoblin|hammerhead|ogre|warrior|valkyrie|berserker|acolyte|infiltrator|praetor|hornet|vespa|wasp|curator|bouncer|garde|warden|gecko|templar|dragonfly|firbolg|einherji|홉고블린|해머헤드|오우거|워리어|발키리|버서커|아콜라이트|인필트레이터|프라이토르|호넷|베스파|와스프|큐레이터|바운서|가드|워든|게코/i],
    ['laser', /laser|beam|pulse|레이저|빔|펄스|лазер|レーザー|láser|faisceau/i]
  ];
  var WEAPON_ROWS = [["drone",30,[1201,2173,2175,2183,2185,2193,2195,2203,2205,2436,2444,2446,2454,2456,2464,2466,2476,2478,2486,2488,2948,15508,15510,21638,21640,23055,23057,23059,23061,23525,23559,23561,23563,28209,28211,28213,28215,28262,28264,28266,28268,28270,28272,28274,28276,28278,28280,28282,28284,28286,28288,28290,28292,28294,28296,28298,28300,28302,28304,28306,28308,31864,31866,31868,31870,31872,31874,31876,31878,31880,31882,31884,31886,31888,31890,31892,31894,32325,32340,32342,32344,32465,33681,40358,40359,40360,40361,40362,40363,40364,40365,40552,40553,40554,40555,40556,40557,40558,40559,40560,40561,40562,40563,40564,40565,40566,40567,48744,60478,60479,60480,60481,60766,83579,83582,83583,83584,83585,83586,83587,83589]],["laser",5,[450,5175,5177,5181]],["laser",6,[451,453,3017,5179,5215,5217,5221,13803,13826,15853,15868,34272]],["laser",7,[3001,5219,6671,6673,6677,13797,13823,15856,15871,23836]],["laser",8,[3041,6675,13811,13830,15849,15864,85012,85013]],["laser",9,[455]],["laser",10,[6757,6759]],["laser",11,[452,456,3285,6633,6761,6763,23834]],["laser",12,[454,6631,6637,6805,6807,13819,13833,15846,15861,23838,34274]],["laser",13,[458,2993,3512,6635,6715,6717,6809,6811,13795,13822,15857,15872]],["laser",14,[3033,6719,6721,6919,6921,13801,13825,15854,15869,23842]],["laser",15,[3520,6923,6925,13809,13829,15850,15865]],["laser",16,[13807,13828,15851,15866,85014,85015]],["laser",22,[457]],["laser",23,[460,6861,23840]],["laser",24,[6859,7001,34276]],["laser",25,[6865,6999]],["laser",26,[459,462,3009,6863,7005]],["laser",27,[4147,6961,7003,7085,13791,13799,13821,13824,14425,14427,14429,14431,15855,15858,15870,15873,23844,23846]],["laser",28,[6959,7083]],["laser",29,[6965,7089]],["laser",30,[3025,3057,6963,7087,13815,13832,14441,14443,14445,14447,15847,15862]],["laser",32,[13805,13827,15852,15867]],["laser",41,[461,37290,37297,41063,41065]],["laser",43,[7045,41064]],["laser",44,[7043,37296,41066,41067]],["laser",46,[7049]],["laser",48,[463,2985,7047,13793,13820,14417,14419,14421,14423,15859,15874]],["laser",50,[7125,23848]],["laser",52,[7123,20444,41099,41100,41102]],["laser",54,[464,7131,41101]],["laser",56,[3049,3559,7127,7169,13813,13831,14433,14435,14437,14439,15848,15863,23850,37298,41103,41104]],["laser",58,[7167]],["laser",61,[7173]],["laser",63,[3065,7171,13817,13834,14449,14451,14453,14455,15845,15860]],["laser",121,[20446,41114,41115,41117]],["laser",126,[41116]],["laser",131,[3561,37299,41118,41119]],["missile",4,[266,2512,2514,2516,2817,10629,10631,13931,13933,16065,16521,16523,16525,16527,17488,20593,21542,22564,24471,24473,24475,27313,27315,27317,27319,27321,27323,27325,27327,27329,27331,27333,27335,28511,34290,85021]],["missile",7,[13119,24477,24478,24479]],["missile",8,[2679,24486,24488,24490]],["missile",9,[2647,20138,20306,20307,20308,21867,24501,24503,24505,25707,25709,25711,25713,25715,27393,27397,27401,27403,27405,27407,27411,27413,27415,27417,27419,27421,28375,28377,28379,28381,28383,28565,34292,85023]],["missile",11,[2811,24519,24521,24523]],["missile",13,[267,503,2420,2506,2508,2510,8001,8113,8115,8117,13923,13924,14524,14525,14526,14527,14680,14681,14682,14683,16067,17490,20603,22569,27337,27339,27341,27343,27345,27347,27349,27351,27355,27357,27359,27363,28513,34294,37288,37292,37293,41223,41224]],["missile",14,[2613,2655,13856,24492,24493,24494,24495,24497,24499,24513,24515,24517]],["missile",19,[210,211,212,213,269,499,1810,1814,1816,1875,1877,2404,2801,8007,8023,8025,8027,8089,8091,13919,13920,13925,13926,16061,16068,17484,17491,20595,20597,22565,22566,24525,24527,24529,27353,27361,27365,27367,27369,27371,27375,27379,27381,27383,27385,27387,27507,27513,27519,27525,32461,32463]],["missile",21,[2629,24507,24509,24511]],["missile",22,[41271,41273,41275,41277]],["missile",26,[3565,17857,17859,17861,17863,20539,29616,29618,29620,29622,37294,41180,41181,41182]],["missile",28,[206,207,208,209,501,1818,1820,1822,1824,2410,7997,8101,8103,8105,13921,13922,16064,17487,20599,22567,27433,27435,27437,27439,27441,27443,27445,27447,27449,27451,27453,27455,27483,27489,27495,27501,33440,33441,33442,33446,33448,33450,33452,33453,33454,33455,33456,33457,33458,33459,33461,33462,33463,33464,33465,33466]],["missile",33,[2637,24537,24539,24541]],["missile",39,[41270,41272,41274,41276]],["missile",49,[2621,24531,24533,24535]],["missile",50,[32782]],["missile",52,[41286,41290,41295,41298]],["missile",66,[202,203,204,205,1826,1828,1830,1832,13320,13927,13929,14516,14518,14520,14522,14672,14674,14676,14678,16062,16513,16515,16517,16519,17485,19739,20601,22568,27373,27377,27389,27391,27395,27399,27409,27423,27425,27427,27429,27431,27459,27465,27471,27477]],["missile",79,[41287,41291,41294,41299]],["missile",105,[2178,2180,2182,2188,3563,32436,32438,32440,32442,32444,37295,41174,41175,41176]],["missile",840,[37843]],["missile",900,[37844]],["missile",1035,[37846]],["missile",1102,[37847]],["missile",1425,[37848]],["turret",2,[562,563,3162,3170,7487,7489,7491,7493,7535,7537,7539,7541,13886,13887,15827,15828,22899,22901,34278]],["turret",3,[484,485,564,2873,2881,3178,7579,7581,7583,7585,8759,8785,8787,8789,8815,8817,8819,8821,13773,13776,13888,15826,16046,16049,22903,34284,85008]],["turret",4,[486,566,569,2889,3130,7619,7621,7623,7625,8863,8865,8867,8869,13777,13884,15832,16050,21545,22905,85010]],["turret",5,[3138,7663,7665,7667,7669,13885,15831,22907,34280]],["turret",6,[489,568,2937,3146,7703,7705,7707,7709,9071,9073,9091,9093,13786,13892,15830,16058,22909,34286,85009]],["turret",7,[490,491,571,2897,7745,7747,9127,9129,9131,9133,13778,13889,14375,14377,15833,16051]],["turret",8,[561,2913,3122,7249,7251,7253,7743,7749,9135,9137,9139,9141,13782,16054,21551,22911,85011]],["turret",9,[575,3098,7247,7831,13890,13893,13894,14379,14381,15816,15829,15836]],["turret",10,[3154,7827,7829,7833,22913,34282]],["turret",11,[573,7787,13891,14383,14385,15825]],["turret",12,[487,494,2945,3186,7783,7785,7789,9247,9249,9251,9253,10678,10688,10690,13787,14469,14471,16059,22915,34288]],["turret",13,[495,8905,8907,9289,9291,10680,10692,10694,13864,15844,21547]],["turret",14,[488,496,567,2905,2953,7331,8903,8909,9287,9293,13779,13788,13865,14473,14475,15824,16052,16060]],["turret",15,[565,2929,7329,7333,9327,9329,9331,9333,9413,9415,13785,14457,14459,16057,20587,21549,21557]],["turret",16,[2977,3106,7289,7291,7327,9411,9417,13781,13880,15835,16053]],["turret",17,[3074,7287,7293,13866,13881,15815,15843]],["turret",19,[13867,15823]],["turret",21,[12344,13868,15841]],["turret",22,[14272,14274]],["turret",23,[14276]],["turret",24,[12346,14278]],["turret",25,[492]],["turret",26,[9209,9211,13870,15821,21553,37291,37301,41076,41078]],["turret",27,[570,572,9213,20589,41077]],["turret",28,[2921,7371,7411,9207,13783,16055,37300,41079]],["turret",29,[493,7369,7409]],["turret",30,[7373,7413,9453,21555]],["turret",31,[3082,3114,7367,7407,9455,13872,13882,14407,14409,15834,15840]],["turret",32,[9457,20450,37289,37305,41080,41081,41082,41126,41127,41129]],["turret",33,[2969,9451,13784,13873,13883,14411,15814,15820,16056]],["turret",34,[3546,37302,37304,41083,41128,41130]],["turret",35,[14413]],["turret",36,[14415]],["turret",39,[20452,41150,41151,41153]],["turret",41,[12354,41152]],["turret",42,[3573,37306,41154]],["turret",43,[14280]],["turret",45,[14282]],["turret",46,[14284]],["turret",48,[12356,13874,14286,14387,14389,15838]],["turret",50,[497]],["turret",51,[9369,13876,14391,14463,15818,21559]],["turret",53,[9371,14393]],["turret",54,[574,20591]],["turret",55,[9377,14395]],["turret",56,[2865,7451,9367,13774,14461,16047]],["turret",58,[498,7449]],["turret",59,[21561]],["turret",60,[7453,9493]],["turret",62,[9495]],["turret",63,[3090,7447,13878,14397,14399,15837]],["turret",64,[9497]],["turret",66,[2961,9491,13775,14465,14467,16048]],["turret",67,[13879,14401,15817]],["turret",70,[14403]],["turret",73,[14405]],["turret",136,[20448,41138,41139,41141]],["turret",139,[20454,41156,41157,41159]],["turret",142,[41140]],["turret",144,[41158]],["turret",148,[3550,3571,37303,37307,41142,41160]]];
  // Generated by tools/build_replay_weapons.py. Distances are diagram hints, never telemetry.
  var profiles = new Map();
  WEAPON_ROWS.forEach(function (row) {
    row[2].forEach(function (id) { profiles.set(id, { kind: row[0], km: row[1] }); });
  });
  function weaponKind(w) {
    var s = String(w || '');
    for (var i = 0; i < KIND_RE.length; i++) if (KIND_RE[i][1].test(s)) return KIND_RE[i][0];
    return 'turret';
  }
  function hash(n) { var x = Math.sin((+n || 1) * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function len(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  function unit(a) { var l = len(a); return l ? mul(a, 1 / l) : [1, 0, 0]; }
  // true once SLOW_RUN frames in a row took longer than SLOW_MS each: a computer that draws WebGL without a graphics
  // card manages 3 or 4 frames a second with 300 hulls, and the fight then plays in slow motion. A lone hitch, while a
  // hull is being read, does not count.
  var SLOW_MS = 140, SLOW_RUN = 10;
  function pacer() {
    var n = 0;
    return function (gap) { n = gap > SLOW_MS ? n + 1 : 0; if (n < SLOW_RUN) return false; n = 0; return true; };
  }
  function median(list) { var s = list.slice().sort(function (a, b) { return a - b; }); return s.length ? s[Math.floor(s.length / 2)] : 0; }

  /* input: {start, end, kms: [{id, t, s (side), isk, v: {c, ship, pos: [x, y, z] metres}, a: [{c, ship, fb, w: weapon type, d: damage}]}],
       wname(type id) -> weapon name (optional: what each killmail attacker shot with),
       pilots: [{c, side, ship, shipName}] (the report's ship tiles), anchors: [{id, name, pos: [metres]}],
       fire: [{t, from: character id, to: character id, w: weapon name, hit}] (game log lines)}
     -> {anchor, actors: [{key, c, side, ship, shipName, al, co (its alliance, else corporation), real, at (km, real), p (km, drawn), dies, km, isk}],
         kills: [{t, actor, km (distance from the anchor), pod}], shots: [{t, from, to, kind, n}], t0, t1, R, staged} */
  function scene(inp) {
    var kms = (inp.kms || []).filter(function (k) { return k && k.v; }).slice().sort(function (a, b) { return a.t - b.t || a.id - b.id; });
    var placed = kms.filter(function (k) { return k.v.pos; });
    var mid = placed.length ? [0, 1, 2].map(function (i) { return median(placed.map(function (k) { return k.v.pos[i]; })); }) : null;
    var anchor = null;
    if (mid) (inp.anchors || []).forEach(function (x) {
      if (!x || !x.pos) return;
      var d = len(sub(x.pos, mid));
      if (!anchor || d < anchor.d) anchor = { id: x.id, name: x.name, kind: x.kind || '', pos: x.pos, d: d };
    });
    var origin = anchor ? anchor.pos : mid || [0, 0, 0];
    var km = function (pos) { var r = mul(sub(pos, origin), 0.001); return [r[0], r[1], -r[2]]; };   // EVE's z points away; flip so the picture isn't mirrored
    var actors = [], byC = {}, kills = [];
    // each pilot's alliance (else corporation) from the killmails, for its logo: {c: {al, co}}
    var org = {};
    kms.forEach(function (k) { [k.v].concat(k.a || []).forEach(function (p) { if (p && p.c && (p.al || p.co) && !org[p.c]) org[p.c] = { al: p.al || 0, co: p.co || 0 }; }); });
    function actor(o) {
      var g = (o.al || o.co) ? o : org[o.c];
      o.al = g ? g.al || 0 : 0; o.co = g && !o.al ? g.co || 0 : 0;
      var prev = o.c && byC[o.c];
      if (prev) o.after = prev[prev.length - 1].dies;
      actors.push(o); (byC[o.c] = byC[o.c] || []).push(o); return o;
    }
    kms.forEach(function (k) {
      var pod = PODS.indexOf(k.v.ship) >= 0;
      var at = k.v.pos ? km(k.v.pos) : null;
      var x = null;
      if (pod) {   // a pod dies where its ship did: no actor of its own, a small pop
        x = (byC[k.v.c] || []).filter(function (y) { return y.dies && y.dies <= k.t; }).pop() || null;
        kills.push({ t: k.t, actor: x, at: at, km: at ? len(at) : null, pod: true, id: k.id, c: k.v.c, ship: k.v.ship, isk: k.isk, drop: k.drop || 0, s: k.s });
        return;
      }
      x = actor({ key: 'k' + k.id, c: k.v.c, side: k.s, ship: k.v.ship, real: !!at, at: at, dies: k.t, km: k.id, isk: k.isk, al: k.v.al || 0, co: k.v.co || 0 });
      kills.push({ t: k.t, actor: x, at: at, km: at ? len(at) : null, pod: false, id: k.id, c: k.v.c, ship: k.v.ship, isk: k.isk, drop: k.drop || 0, s: k.s, by: (k.a || []).map(function (y) { return y.c; }).filter(Boolean) });
    });
    (inp.pilots || []).forEach(function (p) {
      if (!p || !p.c) return;
      var prior = byC[p.c];
      if (prior) {
        var loss = prior[prior.length - 1];
        if (!loss.km || !kms.some(function (k) {
          return k.t > loss.dies && (k.a || []).some(function (a) { return a.c === p.c && a.ship === p.ship; });
        })) return;
      }
      actor({ key: 'p' + p.c, c: p.c, side: p.side, ship: p.ship || 0, shipName: p.shipName || '', real: false, at: null, dies: 0, al: p.al || 0, co: p.co || 0 });
    });
    // where each side was: the middle of its own wrecks; a side with none faces the other one
    var cen = [0, 1].map(function (s) {
      var r = actors.filter(function (x) { return x.side === s && x.at; });
      if (!r.length) return null;
      return mul(r.reduce(function (a, x) { return add(a, x.at); }, [0, 0, 0]), 1 / r.length);
    });
    [0, 1].forEach(function (s) {
      if (cen[s]) return;
      var o = cen[1 - s];
      if (!o) { cen[s] = [s ? 15 : -15, 0, 0]; return; }
      var away = len(o) > 1 ? mul(unit(o), -1) : [s ? 1 : -1, 0, 0];
      cen[s] = add(o, mul(away, Math.min(30, len(o) * 0.5 + 12)));
    });
    var spread = Math.max(4, Math.min(20, len(sub(cen[0], cen[1])) * 0.35));
    var staged = 0;
    actors.forEach(function (x) {
      if (x.at) { x.p = x.at; return; }
      staged++;
      var u = hash(x.c || x.key.length), v = hash((x.c || 3) * 7 + 1), w = hash((x.c || 5) * 13 + 2);
      var th = u * Math.PI * 2, ph = (v - 0.5) * 0.9, r = spread * (0.35 + 0.65 * Math.sqrt(w));
      x.p = add(cen[x.side === 1 ? 1 : 0], [Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r * 0.5, Math.sin(th) * Math.cos(ph) * r]);
    });
    // a fight spread over thousands of km would leave the grid a dot: squeeze the far ones, labels keep real km
    var rs = actors.map(function (x) { return len(x.p); }), m = Math.max(1, median(rs)), far = Math.max.apply(null, rs.concat([1]));
    if (far > m * 8) {
      var knee = m * 3;
      actors.forEach(function (x) {
        var r = len(x.p);
        if (r > knee) {
          x.p = mul(unit(x.p), knee + Math.sqrt((r - knee) * knee));
          // Keep the motion endpoint in display space. Distance labels still use k.at in real km.
          if (x.at) x.at = x.p;
        }
      });
    }
    kills.forEach(function (k) { if (k.pod) k.p = k.actor ? k.actor.p : k.at ? k.at : null; else k.p = k.actor.p; });
    var R = Math.max(8, Math.max.apply(null, actors.map(function (x) { return len(x.p); }).concat([0])) * 1.08);
    // shots: one per shooter, target, kind and second (a group of guns is one volley)
    var pick = function (c, t) {
      var l = byC[c];
      if (!l) return null;
      for (var i = 0; i < l.length; i++) if ((!l[i].after || l[i].after < t) && (!l[i].dies || l[i].dies >= t - 1000)) return l[i];
      return null;
    };
    var seen = {}, shots = [];
    (inp.fire || []).forEach(function (f) {
      if (!f || !f.from || !f.to || f.from === f.to) return;
      var a = pick(f.from, f.t), b = pick(f.to, f.t);
      if (!a || !b) return;
      var kind = weaponKind(f.w), key = a.key + '>' + b.key + ':' + kind + ':' + Math.floor(f.t / 1000);
      if (seen[key]) { seen[key].n++; return; }
      shots.push(seen[key] = { t: f.t, from: a, to: b, kind: kind, n: 1, hit: f.hit !== false });
    });
    // a kill no log saw: its attackers' last volleys, so every wreck has someone shooting at it
    var shotAt = {};
    shots.forEach(function (x) { shotAt[x.to.key] = 1; });
    kms.forEach(function (k) {
      if (PODS.indexOf(k.v.ship) >= 0) return;
      var v = (byC[k.v.c] || []).filter(function (y) { return y.km === k.id; })[0];
      (k.a || []).forEach(function (att) {
        var x = att.c && pick(att.c, k.t), profile = profiles.get(+att.w);
        if (x && x.after && !x.returned && att.ship === x.ship) x.returned = k.t;
        if (!x || !profile || (att.ship && x.ship && att.ship !== x.ship)) return;
        var scores = x.weaponDamage || (x.weaponDamage = {});
        scores[att.w] = (scores[att.w] || 0) + Math.max(1, att.d || 0);
        if (!x.weapon || scores[att.w] > scores[x.weapon]) {
          x.weapon = att.w; x.profile = profile;
        }
      });
      if (!v || shotAt[v.key]) return;
      // the killmail's own attacker list: the heaviest hitters first, more volleys for a bigger share of the
      // damage. Unknown weapon events still inform movement but do not invent a projectile.
      var at = (k.a || []).filter(function (a) { return a.c; }), tot = at.reduce(function (n, a) { return n + (a.d || 0); }, 0);
      at.slice().sort(function (p, q) { return (q.d || 0) - (p.d || 0) || (q.fb ? 1 : 0) - (p.fb ? 1 : 0); }).slice(0, 10).forEach(function (a, i) {
        var x = pick(a.c, k.t);
        if (!x || x === v) return;
        var info = profiles.get(+a.w), name = a.w && inp.wname && inp.wname(a.w);
        var kind = info ? info.kind : weaponKind(name);
        if (!info && a.w && kind === 'turret' && !/gun|cannon|blaster|artillery|howitzer|포대|레일건|블래스터/i.test(name || '')) return;
        var n = tot ? Math.max(1, Math.min(6, Math.round((a.d || 0) / tot * 12))) : 3;
        for (var j = 0; j < n; j++) shots.push({ t: Math.max((x.after || 0) + 1, (v.after || 0) + 1, k.t - 6000 + j * (5000 / n) + i * 140), from: x, to: v, kind: kind, n: 1, hit: true, unidentified: !a.w });
      });
    });
    shots.sort(function (a, b) { return a.t - b.t; });
    if (shots.length > 6000) shots = shots.filter(function (_, i) { return i % Math.ceil(shots.length / 6000) === 0; });
    // tackle and capacitor warfare from the logs: one tether per pilot pair and kind while it keeps going
    var ties = [], tieBy = {};
    (inp.ewar || []).forEach(function (e) {
      if (!e || !e.from || !e.to || e.from === e.to) return;
      var a = pick(e.from, e.t), b = pick(e.to, e.t);
      if (!a || !b) return;
      var fx = e.fx === 'nos' ? 'neut' : e.fx === 'point' ? 'scram' : e.fx, key = a.key + '>' + b.key + ':' + fx, prev = tieBy[key];
      if (prev && e.t - prev.end <= 30000) { prev.end = Math.max(prev.end, e.t); prev.n++; return; }
      ties.push(tieBy[key] = { t: e.t, end: e.t, from: a, to: b, fx: fx, n: 1 });
    });
    ties.sort(function (a, b) { return a.t - b.t; });
    if (ties.length > 1500) ties = ties.slice(0, 1500);
    var t0 = Math.min(inp.start || Infinity, kms.length ? kms[0].t : Infinity, shots.length ? shots[0].t : Infinity);
    var t1 = Math.max(inp.end || 0, kms.length ? kms[kms.length - 1].t : 0, shots.length ? shots[shots.length - 1].t : 0);
    if (!isFinite(t0)) t0 = t1 - 60000;
    var sc = { anchor: anchor ? { name: anchor.name, kind: anchor.kind, p: [0, 0, 0] } : null, actors: actors, kills: kills, shots: shots, ties: ties,
      t0: t0 - 3000, t1: t1 + 4000, R: R, staged: staged, cen: cen };
    sc.play = Math.max(20000, Math.min(90000, (sc.t1 - sc.t0) / 8));   // wall ms the whole fight takes at 1×
    motion(sc, inp.hull);
    return sc;
  }

  /* how each ship moves (km, game time). Nothing in the killmails or logs says where a ship flew, so the
     motion is drawn from who fought whom: a ship closes on its main targets and orbits them at its weapons'
     range; a ship that died spirals in to the exact spot its killmail gives, at the exact time; a ship first
     seen well after the start warps in, one last seen long before the end (and alive) warps out. */
  var SPEED = { pod: 1.2, frig: 1.1, dest: 0.85, cruiser: 0.55, bc: 0.4, bs: 0.25, indy: 0.3, cap: 0.1, super: 0.07, titan: 0.06 };   // km/s
  var RANGE = { turret: 7, laser: 14, missile: 30, drone: 18, bomb: 3 };   // km, a typical engagement range per weapon
  /* a ship type's group name (English) -> a hull class for speed and projected size */
  // the corner mark colours, as in map.css .mt-* (Tech II, Tech III, faction, storyline, officer, deadspace)
  function hullClass(group) {
    var g = String(group || '');
    if (/Capsule/.test(g)) return 'pod';
    if (/Titan/.test(g)) return 'titan';
    if (/Supercarrier/.test(g)) return 'super';
    if (/Carrier|Dreadnought|Force Auxiliary|Capital|Freighter|Rorqual/.test(g)) return 'cap';
    if (/Industrial|Hauler|Transport|Blockade|Barge|Exhumer|Yacht/.test(g)) return 'indy';
    if (/Battlecruiser|Command Ship/.test(g)) return 'bc';
    if (/Battleship|Black Ops|Marauder/.test(g)) return 'bs';
    if (/Destroyer|Interdictor$/.test(g)) return 'dest';
    if (/Cruiser|Recon|Logistics$|Strategic|Expedition Command/.test(g)) return 'cruiser';
    if (/Frigate|Interceptor|Covert|Electronic Attack|Bomber|Shuttle|Corvette|Prototype/.test(g)) return 'frig';
    return '';
  }
  function circ(r, ang, tilt) { var c = Math.cos(ang) * r, s = Math.sin(ang) * r; return [c, s * Math.sin(tilt), s * Math.cos(tilt)]; }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function motion(sc, hullOf) {
    var k = (sc.t1 - sc.t0) / sc.play, WARP = Math.max(1500, 1400 * k), BLEND = Math.max(6000, 2500 * k);
    sc.warp = WARP;
    var ev = {}, busy = {}, PAD = Math.max(4000, 2500 * k);
    function seen(x, t, t2) {
      var o = ev[x.key] || (ev[x.key] = { a: t, b: t }); o.a = Math.min(o.a, t); o.b = Math.max(o.b, t2 || t);
      (busy[x.key] = busy[x.key] || []).push([t - PAD, (t2 || t) + PAD]);
    }
    var outgoing = new Map(), incoming = new Map(), firstTie = new Map();
    sc.shots.forEach(function (s) {
      seen(s.from, s.t); seen(s.to, s.t);
      if (!outgoing.has(s.from)) outgoing.set(s.from, []);
      outgoing.get(s.from).push(s);
      if (!incoming.has(s.to)) incoming.set(s.to, s);
    });
    sc.ties.forEach(function (s) {
      seen(s.from, s.t, s.end); seen(s.to, s.t, s.end);
      if (!firstTie.has(s.from)) firstTie.set(s.from, s);
      if (!firstTie.has(s.to)) firstTie.set(s.to, s);
    });
    sc.kills.forEach(function (q) { if (q.actor) seen(q.actor, q.t); });
    var span = Math.max(1, sc.t1 - sc.t0);
    sc.actors.forEach(function (x) {
      var n = x.c || x.key.length;
      x.h = (hullOf && x.ship && hullOf(x.ship)) || (PODS.indexOf(x.ship) >= 0 ? 'pod' : x.isk > 6e10 ? 'titan' : x.isk > 2e10 ? 'super' : x.isk > 3e9 ? 'cap' : 'cruiser');
      x.v = SPEED[x.h] || 0.5;
      // the weapon it used most and the targets it shot, in order
      var kinds = {}, seq = [];
      (outgoing.get(x) || []).forEach(function (s) {
        kinds[s.kind] = (kinds[s.kind] || 0) + s.n;
        var last = seq[seq.length - 1];
        if (!last || (last.x !== s.to && s.t - last.t > BLEND)) seq.push({ t: s.t, x: s.to });
      });
      var first = incoming.get(x) || firstTie.get(x);
      if (!seq.length && first) seq.push({ t: first.t, x: first.from === x ? first.to : first.from });
      x.wk = Object.keys(kinds).sort(function (a, b) { return kinds[b] - kinds[a]; })[0] || 'turret';
      x.role = x.profile ? x.profile.kind : ((outgoing.get(x) || []).some(function (s) { return !s.unidentified; }) ? x.wk : '');
      x.estimate = x.profile ? x.profile.km : RANGE[x.role] || 0;
      x.range = Math.max(1, Math.min(RANGE[x.wk] || 8, sc.R * 0.45));
      x.seq = seq.slice(0, 40).map(function (q) { return { t: q.t, c: q.x.p }; });
      x.ph = hash(n * 3 + 1) * Math.PI * 2;
      x.tilt = (hash(n * 5 + 2) - 0.5) * 0.9;
      x.dir = hash(n * 7 + 3) < 0.5 ? -1 : 1;
      x.orb = Math.min(x.range, Math.max(1.5, sc.R * 0.08));
      var e = ev[x.key];
      x.eng = e ? e.a : sc.t0;
      x.tIn = e && e.a - sc.t0 > Math.max(45000, span * 0.12) ? e.a - WARP * 2 : 0;
      if (x.after) x.tIn = Math.max(x.after + 1, Math.min(e ? e.a : Infinity, x.returned || Infinity, x.dies || sc.t1) - WARP * 2);
      x.tOut = e && !x.dies && sc.t1 - e.b > Math.max(90000, span * 0.2) ? e.b + WARP * 3 : 0;
      // warps come from behind its own side and leave away from the other one
      var other = sc.cen[x.side === 1 ? 0 : 1], away = unit(sub(x.p, other));
      x.wd = unit([away[0], 0.25 + hash(n * 11) * 0.3, away[2]]);
      x.wD = sc.R * 3;
      x.T = sc.t0;
      // the times it shot, was shot or held a point or a neut, merged: it only moves inside these
      var iv = (busy[x.key] || []).sort(function (p, q) { return p[0] - q[0]; }), m = [];
      iv.forEach(function (r) { var l = m[m.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else m.push(r.slice()); });
      var acc = 0;
      x.busy = m.map(function (r) { var o = { a: r[0], b: r[1], c: acc }; acc += r[1] - r[0]; return o; });
    });
  }
  /* ms of game time up to t that actor x spent fighting: its orbit only turns by these, so an idle ship holds still */
  function actT(x, t) {
    var b = x.busy, lo = 0, hi = b ? b.length - 1 : -1;
    if (hi < 0 || t <= b[0].a) return 0;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (b[m].a <= t) lo = m; else hi = m - 1; }
    return b[lo].c + Math.min(t, b[lo].b) - b[lo].a;
  }
  /* where actor x is at game time t (km), null while it isn't on grid */
  function posAt(sc, x, t) {
    if ((x.after && t <= x.after) || (x.tIn && t < x.tIn - sc.warp)) return null;
    if (x.tOut && t > x.tOut + sc.warp) return null;
    var p;
    if (x.at) {
      if (t >= x.dies) return x.at;
      var left = x.dies - t, r = x.orb * smooth(left / 50000 + 0.15);
      p = add(x.at, circ(r, x.ph - x.dir * (actT(x, x.dies) - actT(x, t)) / 1000 * x.v / Math.max(1, r), x.tilt));
    } else {
      var seq = x.seq, c = x.p, i = 0;
      if (seq.length) {
        while (i + 1 < seq.length && seq[i + 1].t <= t) i++;
        c = seq[i].c;
        if (i > 0 && t - seq[i].t < sc.warp * 4) c = lerp(seq[i - 1].c, c, smooth((t - seq[i].t) / (sc.warp * 4)));
      }
      var orbit = seq.length ? add(c, circ(x.range, x.ph + x.dir * actT(x, t) / 1000 * x.v / x.range, x.tilt)) : x.p;
      p = lerp(x.p, orbit, smooth((t - (x.eng - 40000)) / 40000));
    }
    if (x.tIn && t < x.tIn) { var a = (x.tIn - t) / sc.warp; p = add(p, mul(x.wd, x.wD * a * a * a)); }
    if (x.tOut && t > x.tOut) { var b = (t - x.tOut) / sc.warp; p = add(p, mul(x.wd, -x.wD * b * b * b)); }
    return p;
  }
  /* is x warping at t: -1 in, 1 out, 0 no */
  function warping(sc, x, t) {
    if (x.tIn && t < x.tIn && t >= x.tIn - sc.warp) return -1;
    if (x.tOut && t > x.tOut && t <= x.tOut + sc.warp) return 1;
    return 0;
  }

  /* the A ↔ B battlefield: each side's ships packed into small units of one hull class (and one ship type where
     there are a few of it), the units in lines the way a field army stands (brawlers in front, long range behind
     them, ships that never fired (logistics, links) behind those, capitals at the back, frigates and destroyers on
     the wings), A on the left, B on the right. Units close in once their ships start fighting. A picture of the fight, not where anyone was:
     the spatial view keeps the killmail positions. x: across (A < 0 < B), y: up, z: along the line. */
  var FIELD_BANDS = ['titan', 'supercarrier', 'carrier', 'dreadnought', 'forceauxiliary', 'freighter', 'battleship', 'battlecruiser', 'cruiser', 'destroyer', 'frigate', 'industrialcommand', 'industrial', 'mining', 'capsule', 'other'];
  var FIELD_OF_HULL = { frig: 'frigate', dest: 'destroyer', cruiser: 'cruiser', bc: 'battlecruiser', bs: 'battleship', indy: 'industrial', cap: 'dreadnought', super: 'supercarrier', titan: 'titan', pod: 'capsule' };
  // the room one ship takes in its unit, in field units (a frigate is 1)
  var FIELD_GAP = { frigate: 1, destroyer: 1.15, cruiser: 1.35, battlecruiser: 1.55, battleship: 1.8, industrialcommand: 2, industrial: 1.5, mining: 1.5, freighter: 2.6,
    dreadnought: 2.6, carrier: 2.6, forceauxiliary: 2.6, supercarrier: 3.1, titan: 3.6, capsule: .7, other: 1.2 };
  var FIELD_FRONT = 5.5, FIELD_UNIT = 14, FIELD_LINE = 40, FIELD_TYPE = 3;
  // the ship types in a unit, most first: [[type id, ships]]
  function typesOf(members) {
    var n = {}, order = [];
    members.forEach(function (x) { var k = x.ship || 0; if (!n[k]) order.push(k); n[k] = (n[k] || 0) + 1; });
    return order.map(function (k) { return [k, n[k]]; }).sort(function (l, r) { return r[1] - l[1] || l[0] - r[0]; });
  }
  /* ranks: 0 front line, 1 long range, 2 support, 3 capitals, 4 rear; wings ride beside the main line */
  function fieldRank(band, x) {
    if (band === 'frigate' || band === 'destroyer') return 'wing';
    if (/^(titan|supercarrier|carrier|dreadnought|forceauxiliary)$/.test(band)) return 3;
    if (/^(freighter|industrialcommand|industrial|mining|capsule|other)$/.test(band)) return 4;
    if (!x.role) return 2;
    return (x.estimate || 0) >= 25 ? 1 : 0;
  }
  function formation(sc, brk, tall) {
    // a tall (phone) screen: wider, shallower units in longer lines, so the field is narrower than it is long
    var wide = tall ? 3.2 : 1.3, LINE = tall ? 90 : FIELD_LINE;
    var groups = {}, units = [];
    sc.actors.forEach(function (x) {
      var b = brk ? brk(x.ship) : '';
      if (/^mining/.test(b)) b = 'mining';
      if (FIELD_BANDS.indexOf(b) < 0) b = FIELD_OF_HULL[x.h] && !b ? FIELD_OF_HULL[x.h] : 'other';
      x.band = b;
      var side = x.side === 1 ? 1 : 0, rank = fieldRank(b, x), key = side + ':' + rank + ':' + b;
      (groups[key] = groups[key] || { side: side, rank: rank, band: b, list: [] }).list.push(x);
    });
    Object.keys(groups).forEach(function (key) {
      var gr = groups[key], list = gr.list.sort(function (l, r) {
        return (l.estimate || 25) - (r.estimate || 25) || String(l.role || '').localeCompare(String(r.role || '')) || (l.ship || 0) - (r.ship || 0) || (l.c || 0) - (r.c || 0);
      });
      // a unit flies one ship type, so its banner can name it: FIELD_TYPE or more of a type make their own units,
      // the odd ones of the class share one
      var count = {}, own = {}, packs = [], odd = [];
      list.forEach(function (x) { count[x.ship] = (count[x.ship] || 0) + 1; });
      list.forEach(function (x) {
        if (count[x.ship] < FIELD_TYPE) { odd.push(x); return; }
        if (!own[x.ship]) packs.push(own[x.ship] = []);
        own[x.ship].push(x);
      });
      if (odd.length) packs.push(odd);
      packs.forEach(function (pack) {
        var n = Math.ceil(pack.length / FIELD_UNIT), size = Math.ceil(pack.length / n);
        for (var i = 0; i < n; i++) {
          var members = pack.slice(i * size, (i + 1) * size), s = FIELD_GAP[gr.band] || 1.2;
          var files = Math.min(members.length, Math.max(1, Math.ceil(Math.sqrt(members.length * wide)))), ranks = Math.ceil(members.length / files);
          units.push({ side: gr.side, rank: gr.rank, band: gr.band, members: members, types: typesOf(members), s: s, files: files, ranks: ranks,
            w: files * s, dep: Math.max(s, ranks * s * 0.85) });
        }
      });
    });
    units.sort(function (l, r) { return FIELD_BANDS.indexOf(l.band) - FIELD_BANDS.indexOf(r.band) || l.members[0].c - r.members[0].c; });
    var ext = { x: 1, z: 1, y0: 0, y1: 0 };
    [0, 1].forEach(function (side) {
      var mine = units.filter(function (u) { return u.side === side; }), sg = side ? 1 : -1, depth = FIELD_FRONT, line = 0, rows = [];
      // no ship of this side was seen firing (no game log): the hulls that would fight make the front line
      if (!mine.some(function (u) { return u.rank === 0 || u.rank === 1; })) mine.forEach(function (u) { if (u.rank === 2) u.rank = 0; });
      // the main line and the ranks behind it; a rank too long for the field wraps into a second row
      [0, 1, 2, 3, 4].forEach(function (rank) {
        var row = [], width = 0;
        mine.filter(function (u) { return u.rank === rank; }).forEach(function (u) {
          if (row.length && width + u.w > LINE) { rows.push({ rank: rank, units: row, w: width }); row = []; width = 0; }
          row.push(u); width += u.w + (row.length > 1 ? 1.4 : 0);
        });
        if (row.length) rows.push({ rank: rank, units: row, w: width });
      });
      var wings = mine.filter(function (u) { return u.rank === 'wing'; });
      if (!rows.length && wings.length) {   // a frigate gang: the wings are the line
        wings.forEach(function (u) { u.rank = 0; });
        var row = [], width = 0;
        wings.forEach(function (u) {
          if (row.length && width + u.w > LINE) { rows.push({ rank: 0, units: row, w: width }); row = []; width = 0; }
          row.push(u); width += u.w + (row.length > 1 ? 1.4 : 0);
        });
        rows.push({ rank: 0, units: row, w: width });
        wings = [];
      }
      rows.forEach(function (row, i) {
        var dep = Math.max.apply(null, row.units.map(function (u) { return u.dep; })), z = -row.w / 2;
        row.units.forEach(function (u) {
          u.c = [sg * (depth + u.dep / 2), (typeof row.rank === 'number' ? row.rank : 0) * 0.55, z + u.w / 2];
          u.adv = [3.8, 3.1, 2.6, 1.8, 1][row.rank] * (i && rows[i - 1].rank === row.rank ? 0.9 : 1);
          z += u.w + 1.4;
        });
        if (row.rank <= 2) line = Math.max(line, row.w);
        depth += dep + (i + 1 < rows.length && rows[i + 1].rank === row.rank ? 0.8 : 1.6);
      });
      // wings: alternate ends of the main line, a little forward, and they sweep in further than the line
      var ends = [line / 2 + 1.8, line / 2 + 1.8];
      wings.forEach(function (u, i) {
        var e = i % 2, zs = e ? 1 : -1;
        u.c = [sg * (FIELD_FRONT - 1 + u.dep / 2), 0.3, zs * (ends[e] + u.w / 2)];
        u.adv = FIELD_FRONT - 1.5;
        ends[e] += u.w + 1.2;
      });
    });
    units.forEach(function (u, ui) {
      var sg = u.side ? 1 : -1;
      u.eng = Infinity;
      u.members.forEach(function (x, i) {
        var r = Math.floor(i / u.files), f = i % u.files, inRow = Math.min(u.files, u.members.length - r * u.files), n = x.c || ui * 31 + i;
        var lx = (r + 0.5) * u.s * 0.85 - u.dep / 2 + (hash(n * 17 + 5) - 0.5) * 0.32 * u.s;
        var lz = (f - (inRow - 1) / 2) * u.s + (hash(n * 19 + 7) - 0.5) * 0.36 * u.s + (r % 2 ? 0.25 * u.s : 0);
        var ly = (hash(n * 23 + 11) - 0.5) * 0.55 * u.s;
        x.f = { u: u, home: [u.c[0] + sg * lx, u.c[1] + ly, u.c[2] + lz], ph: hash(n * 29 + 13) * Math.PI * 2 };
        u.eng = Math.min(u.eng, x.eng == null ? -Infinity : x.eng);
        ext.x = Math.max(ext.x, Math.abs(x.f.home[0])); ext.z = Math.max(ext.z, Math.abs(x.f.home[2]));
        ext.y0 = Math.min(ext.y0, x.f.home[1]); ext.y1 = Math.max(ext.y1, x.f.home[1]);
      });
      if (!isFinite(u.eng)) u.eng = -Infinity;
    });
    var span = Math.max(1, (sc.t1 || 0) - (sc.t0 || 0));
    return { units: units, ext: ext, ramp: Math.max(6000, Math.min(90000, span * 0.2)), back: ext.x * 2 + 10 };
  }
  /* where actor x stands on the battlefield at game time t (null while it isn't on grid). wall: a clock for
     the idle sway. A unit closes on the enemy over ramp ms from a little before its first shot; a wreck stays
     where its ship died and drifts down slowly. */
  function fieldPos(fd, sc, x, t, wall) {
    var f = x.f;
    if (!f) return null;
    if ((x.after && t <= x.after) || (x.tIn && t < x.tIn - sc.warp)) return null;
    if (x.tOut && t > x.tOut + sc.warp) return null;
    var u = f.u, sg = u.side ? 1 : -1, at = x.dies && t > x.dies ? x.dies : t;
    var k = smooth((at - u.eng + fd.ramp * 0.5) / fd.ramp), p = [f.home[0] - sg * u.adv * k, f.home[1], f.home[2]];
    if (x.dies && t > x.dies) p[1] -= 0.5 * u.s * smooth((t - x.dies) / Math.max(20000, fd.ramp));
    else if (wall != null) {
      p[1] += Math.sin(wall * 0.0011 + f.ph) * 0.09 * u.s;
      p[2] += Math.sin(wall * 0.0007 + f.ph * 1.7) * 0.07 * u.s;
      p[0] += Math.sin(wall * 0.0005 + f.ph * 2.3) * 0.05 * u.s;
    }
    // reinforcements warp in from behind their own side; a ship that leaves warps out the same way
    if (x.tIn && t < x.tIn) { var a = (x.tIn - t) / sc.warp; p[0] += sg * fd.back * a * a * a; }
    if (x.tOut && t > x.tOut) { var b = (t - x.tOut) / sc.warp; p[0] += sg * fd.back * b * b * b; }
    return p;
  }

  /* ships drawn on top of one another, spread out: items [{x, y (screen), s (picture size), side, key, keep}],
     cap (largest grid cell, px) -> for each item [dx, dy, size]: the move that puts it in its cluster's grid and
     the size it takes there, or null when it covers nothing. Square pictures that cover a fifth or more of each
     other form a cluster; in it A stands left of the middle and B right of it, each side in a small square grid,
     in a fixed order (key). A kept item (the ship locked or followed) does not move ([0, 0]) and the others
     gather beside it. */
  function spreadOut(items, cap) {
    var n = items.length, up = items.map(function (_, i) { return i; }), out = new Array(n).fill(null);
    var at = items.map(function (it) { return [it.x, it.y, it.s]; });
    function top(i) { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }
    function covers(p, q) { var r = (p[2] + q[2]) * 0.4; return Math.abs(p[0] - q[0]) < r && Math.abs(p[1] - q[1]) < r; }
    var order = up.slice(), groupsLeft = n;
    function join() {
      var more = false, largest = 0;
      // Only nearby pictures can overlap. Sort indices, keeping the original order for layout and locks.
      if (n > 32) {
        for (var k = 0; k < n; k++) largest = Math.max(largest, at[k][2]);
        order.sort(function (a, b) { return at[a][0] - at[b][0]; });
      }
      for (var a = 0; a < n; a++) {
        var i = order[a], reach = (at[i][2] + largest) * 0.4;
        for (var b = a + 1; b < n; b++) {
          var j = order[b];
          if (n > 32 && at[j][0] - at[i][0] >= reach) break;
          if (top(i) !== top(j) && covers(at[i], at[j])) {
            up[top(i)] = top(j); more = true;
            if (--groupsLeft === 1) return true;
          }
        }
      }
      return more;
    }
    function lay(m) {
      var keep = -1, cx = 0, cy = 0, by = [[], []];
      m.forEach(function (i) { if (items[i].keep && keep < 0) keep = i; });
      var size = Math.min(cap || 96, Math.max.apply(null, m.map(function (i) { return i === keep ? 0 : items[i].s; }))), cell = size * 1.1;
      if (keep >= 0) { cx = items[keep].x; cy = items[keep].y; out[keep] = [0, 0]; }
      else { m.forEach(function (i) { cx += items[i].x; cy += items[i].y; }); cx /= m.length; cy /= m.length; }
      m.forEach(function (i) { if (i !== keep) by[items[i].side === 1 ? 1 : 0].push(i); });
      var centred = keep < 0 && !(by[0].length && by[1].length), gap = keep >= 0 ? items[keep].s / 2 + cell * 0.12 : cell * 0.12;
      [0, 1].forEach(function (sd) {
        var l = by[sd].sort(function (p, q) { return String(items[p].key) < String(items[q].key) ? -1 : 1; });
        if (!l.length) return;
        var cols = Math.ceil(Math.sqrt(l.length)), rows = Math.ceil(l.length / cols);
        l.forEach(function (i, k) {
          var col = k % cols, row = Math.floor(k / cols);
          var X = centred ? cx + (col - (cols - 1) / 2) * cell : cx + (sd ? 1 : -1) * (gap + cell / 2 + col * cell);
          out[i] = [X - items[i].x, cy + (row - (rows - 1) / 2) * cell - items[i].y, Math.min(items[i].s, size)];
          at[i] = [X, cy + (row - (rows - 1) / 2) * cell, out[i][2]];
        });
      });
    }
    if (!join()) return out;
    // a spread group can land on another: the two become one group, laid out again (a few rounds at most)
    for (var pass = 0; pass < 5; pass++) {
      var groups = {};
      out.fill(null);
      at = items.map(function (it) { return [it.x, it.y, it.s]; });
      for (var i = 0; i < n; i++) (groups[top(i)] = groups[top(i)] || []).push(i);
      Object.keys(groups).forEach(function (k) { var m = groups[k]; if (m.length > 1 && m.length <= 160) lay(m); });
      if (groupsLeft === 1 || !join()) break;
    }
    return out;
  }

  /* the battlefield camera: cam {c (centre), dist, yaw, pitch, cy (screen row of the centre)}; camProject draws a
     point the way the 2D layers do, camMatrix is the same projection as one 4×4 (column-major) for the WebGL layer */
  function camRot(cam, p) {
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var x1 = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy;
    return [x1, p[1] * cp + z1 * sp, z1 * cp - p[1] * sp];
  }
  function camProject(cam, W, H, p, dist) {
    var c = camRot(cam, sub(p, cam.c)), d = dist || cam.dist;
    c[2] += d;
    if (c[2] < d * 0.05) return null;
    var f = Math.min(W, H) * 0.95;
    return { x: W / 2 + c[0] * f / c[2], y: cam.cy - c[1] * f / c[2], k: f / c[2], z: c[2] };
  }
  function camMatrix(cam, W, H) {
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var R = [[cy, 0, -sy], [sy * sp, cp, cy * sp], [sy * cp, -sp, cy * cp]], C = cam.c, d = cam.dist;
    var t = R.map(function (r, i) { return -(r[0] * C[0] + r[1] * C[1] + r[2] * C[2]) + (i === 2 ? d : 0); });
    var f = Math.min(W, H) * 0.95, near = d * 0.05, far = d * 20, za = (far + near) / (far - near), zb = -2 * far * near / (far - near);
    var row = function (i) { return R[i].concat([t[i]]); }, r0 = row(0), r1 = row(1), r2 = row(2), k1 = 1 - 2 * cam.cy / H;
    var rows = [r0.map(function (v) { return v * 2 * f / W; }), r1.map(function (v, i) { return v * 2 * f / H + k1 * r2[i]; }),
      r2.map(function (v, i) { return za * v + (i === 3 ? zb : 0); }), r2];
    var m = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) m[c * 4 + r] = rows[r][c];
    return { m: m, eye: [C[0] - d * R[2][0], C[1] - d * R[2][1], C[2] - d * R[2][2]] };
  }
  // ---------------------------------------------------------------- CCP's hulls in WebGL (the battlefield)
  /* The site carries the game's own hull meshes under ships/3d/ (ships.yml converts them from the game client with
     eve-ship-hologram, MIT © 2026 Shawn Dibble, and pages.yml puts them on the site; they are CCP's art, so never in
     this repository). A hull file is gzip around: a 4-byte header length, a JSON header, then the values in three
     byte planes (low, middle, high byte). unpackHull reads that layout, as eve-ship-hologram's own viewer does. */
  function unpackHull(buf) {
    var bytes = new Uint8Array(buf), dv = new DataView(buf), headerEnd = 4 + dv.getUint32(0, true);
    var head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, headerEnd)));
    var plane = (bytes.length - headerEnd) / 3, read = headerEnd;
    function next() { var v = bytes[read] | (bytes[read + plane] << 8) | (bytes[read + 2 * plane] << 16); read++; return v; }
    function refs(n) { var seen = 0, out = new Uint32Array(n); for (var i = 0; i < n; i++) { var b = next(); out[i] = b === 0 ? seen++ : seen - b; } return out; }
    function col(n) { var v = 0, out = new Int32Array(n); for (var i = 0; i < n; i++) { var d = next(); v += d & 1 ? -(d + 1) / 2 : d / 2; out[i] = v; } return out; }
    var tri = head.parts.reduce(function (s, p) { return s + p.triangles * 3; }, 0);
    var indices = refs(tri), posOf = refs(head.vertices), axes = head.origin.map(function () { return col(head.positions); });
    var nx = col(head.vertices), ny = col(head.vertices);
    col(head.vertices); col(head.vertices);   // texture coordinates: the bare hull needs none
    var pos = new Float32Array(head.vertices * 3), nrm = new Float32Array(head.vertices * 3);
    var c = head.centre || [0, 0, 0], r = head.radius || head.size || 1;
    for (var i = 0; i < head.vertices; i++) {
      for (var a = 0; a < 3; a++) pos[i * 3 + a] = (head.origin[a] + axes[a][posOf[i]] * head.step - c[a]) / r;   // centred, reach 1
      var x = nx[i] / 255 * 2 - 1, y = ny[i] / 255 * 2 - 1, z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { var ox = x; x = (1 - Math.abs(y)) * (ox < 0 ? -1 : 1); y = (1 - Math.abs(ox)) * (y < 0 ? -1 : 1); }
      var l = Math.sqrt(x * x + y * y + z * z) || 1;
      nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l;
    }
    return { pos: pos, nrm: nrm, idx: indices };
  }
  var HULLS = { base: null, index: null, got: new Map() };
  function hullBase() { return (HULLS.base = HULLS.base || sheetBase() + '3d/'); }
  function hullIndex() {
    if (!HULLS.index) HULLS.index = (root.WCNet ? root.WCNet.fetch(hullBase() + 'ships.json') : root.fetch(hullBase() + 'ships.json'))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (ix) { if (!ix || !ix.types || !ix.hulls) HULLS.index = null; return ix; }, function () { HULLS.index = null; return null; });
    return HULLS.index;
  }
  /* one type's hull, decoded once per page (null when the build has none or it fails to load) */
  function loadHull(type, signal) {
    if (HULLS.got.has(type)) return HULLS.got.get(type);
    var p = hullIndex().then(function (ix) {
      var name = ix && ix.types[type], h = name != null && ix.hulls[name];
      if (!h || !h.mesh) return null;
      return root.fetch(hullBase() + 'hulls/' + h.mesh + '.hull', { signal: signal }).then(function (r) {
        if (!r.ok || !r.body) throw new Error('hull ' + r.status);
        return new Response(r.body.pipeThrough(new root.DecompressionStream('gzip'))).arrayBuffer();
      }).then(unpackHull);
    }).then(null, function () { HULLS.got.delete(type); return null; });
    HULLS.got.set(type, p);
    return p;
  }
  var HULL_VS = '#version 300 es\n' +
    'layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;\n' +
    'layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec4 iC;\n' +
    'uniform mat4 uM; out vec3 vN; out vec3 vW; out vec4 vC;\n' +
    'void main() {\n' +
    '  vec3 f = normalize(iB.xyz), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r);\n' +
    '  vec3 p = (aP.x * r + aP.y * u + aP.z * f) * iA.w + iA.xyz;\n' +
    '  vN = aN.x * r + aN.y * u + aN.z * f; vW = p; vC = iC;\n' +
    '  gl_Position = uM * vec4(p, 1.0);\n' +
    '}\n';
  // lit from the upper left like the 2D renders, a fill from behind; the hull is washed in its side's colour and the
  // rim carries it strongly, so the ship itself tells the side (the floor stays neutral); a wreck is dull grey
  var HULL_FS = '#version 300 es\nprecision highp float;\n' +
    'in vec3 vN; in vec3 vW; in vec4 vC; uniform vec3 uEye; out vec4 o;\n' +
    'void main() {\n' +
    '  vec3 n = normalize(vN), v = normalize(uEye - vW);\n' +
    '  if (dot(n, v) < 0.0) n = -n;\n' +
    '  vec3 L = normalize(vec3(-0.45, 0.8, -0.4)), B = normalize(vec3(0.6, 0.25, 0.75));\n' +
    '  float lam = max(dot(n, L), 0.0), fill = max(dot(n, B), 0.0) * 0.28, rim = pow(1.0 - max(dot(n, v), 0.0), 2.5);\n' +
    '  float spec = pow(max(dot(n, normalize(L + v)), 0.0), 28.0);\n' +
    '  vec3 hull = mix(vec3(0.74, 0.77, 0.82), vC.rgb, 0.34), col;\n' +
    '  if (vC.a > 0.5) col = vec3(0.26, 0.27, 0.29) * (0.35 + 0.65 * lam) + rim * 0.06;\n' +
    '  else col = hull * (0.16 + 0.78 * lam + fill) + spec * 0.55 + rim * vC.rgb * 1.25 + vC.rgb * 0.08;\n' +
    '  o = vec4(col, 1.0);\n' +
    '}\n';
  /* a WebGL 2 layer that draws hulls, many of a type in one call. null where WebGL 2 or gzip reading is missing. */
  function hullLayer(canvas, onLost) {
    if (!root.DecompressionStream || typeof Response === 'undefined') return null;
    var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true });
    if (!gl) return null;
    function shader(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, shader(gl.VERTEX_SHADER, HULL_VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, HULL_FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { return null; }
    var uM = gl.getUniformLocation(prog, 'uM'), uEye = gl.getUniformLocation(prog, 'uEye');
    var types = new Map(), lost = false;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; if (onLost) onLost(); });
    return {
      has: function (type) { return !lost && types.has(type); },
      size: function () { return lost ? 0 : types.size; },
      add: function (type, h) {
        if (lost || types.has(type)) return;
        var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, h.pos, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        var n = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, n); gl.bufferData(gl.ARRAY_BUFFER, h.nrm, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
        var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, h.idx, gl.STATIC_DRAW);
        var inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
        for (var k = 0; k < 3; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, 48, k * 16); gl.vertexAttribDivisor(2 + k, 1); }
        gl.bindVertexArray(null);
        types.set(type, { vao: vao, inst: inst, n: h.idx.length, bufs: [b, n, ib, inst] });
      },
      /* m: the field camera as a column-major 4×4, eye: its position; byType: type -> Float32Array, 12 floats a ship */
      draw: function (w, h, m, eye, byType) {
        if (lost) return;
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
        gl.useProgram(prog); gl.uniformMatrix4fv(uM, false, m); gl.uniform3fv(uEye, eye);
        byType.forEach(function (data, type) {
          var t = types.get(type);
          if (!t || !data.length) return;
          gl.bindVertexArray(t.vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, t.inst); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
          gl.drawElementsInstanced(gl.TRIANGLES, t.n, gl.UNSIGNED_INT, 0, data.length / 12);
        });
        gl.bindVertexArray(null);
      },
      clear: function () { if (!lost) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } },
      close: function () {
        types.forEach(function (t) { t.bufs.forEach(function (x) { gl.deleteBuffer(x); }); gl.deleteVertexArray(t.vao); });
        types.clear();
        var ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
        lost = true;
      }
    };
  }

  // ---------------------------------------------------------------- view
  // the two sides' colours, in this one place (map.css --r3-s0 / --r3-s1 match): A electric blue, B neon orange.
  // Only the ships, their marks and labels carry them; the floor stays neutral.
  var SIDE_RGB = [[74, 125, 255], [255, 106, 31]];
  function rgbHex(c) { return '#' + c.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  var COL = { bg0: '#000000', bg1: '#141416', grid: '214,209,200', s0: rgbHex(SIDE_RGB[0]), s1: rgbHex(SIDE_RGB[1]), text: '#e4e2de', muted: '#8f9aa3',
    laser: '#ffd34d', turret: '#ffb26b', missile: '#ff7a45', drone: '#7fd6ff', bomb: '#c69bff', neut: '#8fdcff', scram: '#c69bff', jam: '#7cf29a', lock: '#ff5a4f' };
  // Draw outside the opaque render. Alternate the badge corner so opposite
  // teams are discernible even when their projected centers coincide.
  function teamFrame(g, side, size, round, dead, dense) {
    var r = size / 2 + 1, hue = side ? COL.s1 : COL.s0;
    var width = size < 24 ? 2 : size < 45 ? 2.5 : 3;
    g.save();
    g.globalAlpha = dead ? 0.56 : 1;
    g.beginPath();
    if (round) g.arc(0, 0, r, 0, Math.PI * 2);
    else g.rect(-r, -r, r * 2, r * 2);
    g.strokeStyle = '#03101a'; g.lineWidth = width + 3; g.stroke();
    if (!dead && !dense) { g.shadowColor = hue; g.shadowBlur = 7; }
    g.strokeStyle = hue; g.lineWidth = width; g.stroke();
    g.restore();
  }
  // logo: the pilot's alliance (else corporation) logo when it has come; it sits in the same circle (A) or
  // square (B), ringed in its side's colour, so the side still reads at a glance
  function teamBadge(g, side, size, dead, logo) {
    var r = Math.min(9, Math.max(5, size / 5)), dir = side ? 1 : -1;
    g.save();
    g.globalAlpha = dead ? 0.68 : 1;
    g.translate(dir * (size / 2 - 1), -size / 2 - 1);
    if (logo) {
      r = Math.min(12, Math.max(7, size / 4.2));
      g.beginPath();
      if (side) g.rect(-r, -r, 2 * r, 2 * r);
      else g.arc(0, 0, r, 0, Math.PI * 2);
      g.fillStyle = '#050506'; g.fill();
      g.save(); g.clip();
      g.drawImage(logo, -r, -r, 2 * r, 2 * r);
      g.restore();
      g.strokeStyle = '#000'; g.lineWidth = 3.2; g.stroke();
      g.strokeStyle = side ? COL.s1 : COL.s0; g.lineWidth = 1.6; g.stroke();
      g.restore();
      return;
    }
    g.fillStyle = side ? COL.s1 : COL.s0;
    g.strokeStyle = '#000'; g.lineWidth = 1.5;
    g.beginPath();
    if (side) g.rect(-r, -r, 2*r, 2*r);
    else g.arc(0, 0, r + 0.5, 0, Math.PI * 2);
    g.fill(); g.stroke();
    g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 ' + Math.round(r * 1.5) + 'px system-ui, sans-serif';
    g.fillText(side ? 'B' : 'A', 0, 0);
    g.restore();
  }
  // the small A / B mark of a ship in a packed unit: the same circle (A) or square (B), without the letter
  function teamPip(g, side, size, dead) {
    if (dead) return;
    var r = Math.max(2, Math.min(4, size / 9)), dir = side ? 1 : -1;
    g.save();
    g.translate(dir * size * 0.36, -size * 0.36);
    g.fillStyle = side ? COL.s1 : COL.s0; g.strokeStyle = '#000'; g.lineWidth = 1;
    g.beginPath();
    if (side) g.rect(-r, -r, 2 * r, 2 * r);
    else g.arc(0, 0, r + 0.4, 0, Math.PI * 2);
    g.fill(); g.stroke();
    g.restore();
  }
  var IMPACT = { laser:.05, turret:.67, missile:.88, drone:.56, bomb:.55 };
  var LIFE = { laser: 520, turret: 560, missile: 1280, drone: 2050, bomb: 650 };
  var RINGS = [1, 2.5, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
  var KINDS = ['laser', 'turret', 'missile', 'drone', 'bomb', 'neut', 'scram', 'jam'];

  // Class affects projected size and flight only. Never infer artwork from it or ISK.
  var SCALES = { pod: .32, frig: .7, dest: .85, cruiser: 1, bc: 1.25, bs: 1.6, indy: 1.3, cap: 2.6, super: 3.1, titan: 3.8 };
  // A replay owns its queue and decoded images. A failed type stays a marker until
  // the next open. The kill card and all pilots of this type use the same Image.
  function loadRenders(types, api, wake) {
    var ids = Array.from(new Set(types)).filter(function (id) {
      return Number.isSafeInteger(id) && id > 0 && api.isShip(id);
    });
    var images = new Map(), abort = new AbortController(), cursor = 0;
    function next() {
      if (abort.signal.aborted || cursor === ids.length) return;
      var id = ids[cursor++];
      function done(im) {
        if (abort.signal.aborted) return;
        if (im && im.naturalWidth && im.naturalHeight) {
          images.set(id, im);
          wake();
        }
        next();
      }
      api.loadImage('types/' + id + '/render?size=256', null, abort.signal).then(done, function () { done(null); });
    }
    for (var i = 0; i < 6; i++) next();
    return { ids: ids, images: images, close: function () { abort.abort(); images.clear(); } };
  }

  // Optional, pre-existing multi-angle sheets. Missing cells use the same CCP render.
  var SHEETS = { base: null, index: null };
  function sheetBase() {
    var l = root.location;
    return l && /^https?:$/.test(l.protocol) && /(^|\.)github\.io$/.test(l.hostname) ? 'ships/' : 'https://catseye-eve.github.io/CatsEye/ships/';
  }
  function loadSheets(types, wake, images, active, max) {
    if (!root.fetch || typeof root.Image !== 'function') return;
    var base = SHEETS.base || (SHEETS.base = sheetBase());
    SHEETS.index = SHEETS.index || (root.WCNet ? root.WCNet.fetch(base + 'index.json') : root.fetch(base + 'index.json')).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    SHEETS.index.then(function (ix) {
      if (!ix || !ix.types || !Array.isArray(ix.pitch) || !ix.pitch.length || !(ix.size > 0 && ix.yaw > 0 && ix.focal > 0 && ix.dist > 0)) { SHEETS.index = null; return; }
      var ids = Array.from(new Set(types)).filter(function (id) { return id && ix.types[id]; }).slice(0, max || 8);
      function next() {
        if (!active() || !ids.length) return;
        var id = ids.shift(), img = new root.Image(), it = { id: id, img: img, ok: false, ix: ix };
        images[id] = it;
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = function () { it.ok = img.naturalWidth >= ix.size * ix.yaw && img.naturalHeight >= ix.size * (ix.pitch.length + 1); if (active()) { wake(); next(); } };
        img.onerror = function () { delete images[id]; next(); };
        img.src = base + id + '.webp?v=' + encodeURIComponent(ix.build || '1');
      }
      next(); next();
    });
  }
  function releaseSheets(images) {
    Object.keys(images).forEach(function (id) {
      var im = images[id].img;
      im.onload = im.onerror = null;
      im.removeAttribute('src');
    });
  }
  /* the cell to use for a ship seen from e (unit vector from the ship to the eye) with forward f, right r, up u,
     and the turn that brings the cell's "up" onto the screen: {col, row, up: 'u' | 'f'} */
  function sheetCell(ix, e, f, r, u) {
    var pitch = Math.asin(Math.max(-1, Math.min(1, dot(e, u)))) * 180 / Math.PI, P = ix.pitch;
    if (pitch > (P[P.length - 1] + 90) / 2) return { col: 0, row: P.length, up: 'f' };
    if (pitch < (P[0] - 90) / 2) return { col: 1, row: P.length, up: 'f' };
    var yaw = Math.atan2(dot(e, r), dot(e, f)) * 180 / Math.PI, row = 0;
    P.forEach(function (p, i) { if (Math.abs(p - pitch) < Math.abs(P[row] - pitch)) row = i; });
    return { col: ((Math.round(yaw / (360 / ix.yaw)) % ix.yaw) + ix.yaw) % ix.yaw, row: row, up: 'u' };
  }
  // a stargate's ring and a station's block for the anchor
  var GATE = (function () {
    var v = [], f = [], N = 18;
    for (var i = 0; i < N; i++) {
      var a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      v.push([0.14, c, s], [0.14, c * 0.72, s * 0.72], [-0.14, c * 0.72, s * 0.72], [-0.14, c, s]);
    }
    for (var j = 0; j < N; j++) {
      var p = j * 4, q = ((j + 1) % N) * 4;
      f.push([p, q, q + 1, 0], [p, q + 1, p + 1, 0], [p + 3, q + 3, q + 2, 0], [p + 3, q + 2, p + 2, 0], [p, q, q + 3, j % 3 ? 0 : 1], [p, q + 3, p + 3, j % 3 ? 0 : 1]);
    }
    return { v: v, f: f, s: 1 };
  })();
  var LIGHT = unit([-0.45, 0.75, -0.5]);
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  /* a: {t, esc, name(c), ship(type id), isk(v), clock(ms), dur(s)}; o: {where, start, secs, sides: [name, name]} */
  // the kills as marks under the time line: [{at: 0..1, s: side, n, isk}], those of a side that would cover one another as one
  function killMarks(kills, t0, t1) {
    var by = {}, len = Math.max(1, t1 - t0);
    kills.forEach(function (k) {
      if (k.pod || k.t < t0 || k.t > t1) return;
      var at = Math.round((k.t - t0) / len * 200) / 200, s = k.s === 1 ? 1 : 0, m = by[s + ':' + at] || (by[s + ':' + at] = { at: at, s: s, n: 0, isk: 0 });
      m.n++; m.isk += k.isk || 0;
    });
    return Object.keys(by).map(function (x) { return by[x]; }).sort(function (l, r) { return l.at - r.at || l.s - r.s; });
  }
  // where to play from for the kill before (dir -1) or after `now`: `lead` before it. Going back soon after a kill's start
  // (`back`) means the one before it. null when there is none
  function killStart(kills, t0, now, dir, lead, back) {
    var list = kills.filter(function (k) { return !k.pod; }), at = null;
    (list.length ? list : kills).forEach(function (k) {
      var s = Math.max(t0, k.t - lead);
      if (dir < 0 ? s < now - back : at == null && s > now + back / 20) at = s;
    });
    return at;
  }

  function open(doc, a, sc, o) {
    var win = doc.defaultView || root, back = doc.activeElement;
    var still = win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sides = o.sides || ['', ''];
    var box = doc.createElement('div');
    box.className = 'r3';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', a.t('r3.title'));
    var speeds = [0.5, 1, 2, 4];
    // each side's mark: its biggest group's alliance or corporation logo once it has come, A / B until then
    var sideLogo = ['', ''];
    function chip(s) {
      return sideLogo[s] ? '<img class="r3-logo" data-s="' + s + '" alt="" src="' + a.esc(sideLogo[s]) + '">' : '<b class="r3-team" data-s="' + s + '">' + (s ? 'B' : 'A') + '</b>';
    }
    var vs = sides[0] || sides[1] ? '<span class="s0">' + chip(0) + ' ' + a.esc(sides[0] || '?') + '</span> <i>vs</i> <span class="s1">' + chip(1) + ' ' + a.esc(sides[1] || '?') + '</span>' : '';
    var when = a.esc(a.clock(o.start) + ' · ' + a.dur(o.secs)) + (sc.anchor ? ' · ' + a.esc(a.t('r3.near', sc.anchor.name)) : '');
    box.innerHTML = '<canvas class="r3-c"></canvas>' +
      '<div class="r3-head"><span class="r3-kick">COMBAT REPLAY · 3D <span class="tab-alpha" title="' + a.esc(a.t('r3.alphaT')) + '">' + a.esc(a.t('r3.alpha')) + '</span></span><b class="r3-where">' + a.esc(o.where || '') + '</b>' +
      (vs ? '<span class="r3-vs">' + vs + '</span>' : '') + '<span class="r3-when">' + when + '</span></div>' +
      (still ? '' : '<div class="r3-intro" aria-hidden="true"><span class="r3-kick">COMBAT REPLAY · ' + a.esc(o.where || '') + '</span>' +
        '<b>' + (vs || a.esc(o.where || '')) + '</b><span>' + when + '</span></div>') +
      '<div class="r3-side"><div class="r3-score"></div><ul class="r3-feed" aria-live="polite"></ul></div>' +
      '<div class="r3-card" hidden></div>' +
      '<div class="r3-big"><b></b><span>' + a.esc(a.t('r3.isk')) + '</span></div>' +
      '<div class="r3-tip" hidden></div>' +
      '<button type="button" class="r3-resume" data-k="resume" hidden>' + a.esc(a.t('r3.resume')) + '</button>' +
      '<div class="r3-foot"><p class="r3-say"></p>' +
      '<div class="r3-bar"><button type="button" class="rp-btn" data-k="play"></button>' +
      '<button type="button" class="rp-btn" data-k="again" aria-label="' + a.esc(a.t('r3.again')) + '">↺</button>' +
      '<button type="button" class="rp-btn" data-k="prev" title="' + a.esc(a.t('r3.prev')) + '" aria-label="' + a.esc(a.t('r3.prev')) + '">|◀</button>' +
      '<button type="button" class="rp-btn" data-k="next" title="' + a.esc(a.t('r3.next')) + '" aria-label="' + a.esc(a.t('r3.next')) + '">▶|</button>' +
      '<span class="r3-line"><input type="range" class="r3-seek" min="0" max="1000" value="0" aria-label="' + a.esc(a.t('r3.seek')) + '">' +
      '<span class="r3-marks" aria-hidden="true">' + killMarks(sc.kills, sc.t0, sc.t1).map(function (m) {
        return '<i class="s' + m.s + '" style="left:' + (m.at * 100) + '%"></i>';
      }).join('') + '</span></span>' +
      '<span class="r3-clock"></span>' +
      '<select class="r3-speed" aria-label="' + a.esc(a.t('r3.speed')) + '">' + speeds.map(function (s) { return '<option value="' + s + '"' + (s === 1 ? ' selected' : '') + '>' + s + '×</option>'; }).join('') + '</select>' +
      '<button type="button" class="rp-btn" data-k="hulls" aria-pressed="false">' + a.esc(a.t('r3.classic')) + '</button>' +
      '<button type="button" class="rp-btn" data-k="teams" aria-pressed="true">' + a.esc(a.t('r3.teams')) + '</button>' +
      '<button type="button" class="rp-btn" data-k="cam" aria-pressed="' + (still ? 'false' : 'true') + '">' + a.esc(a.t('r3.cam')) + '</button>' +
      '<button type="button" class="rp-btn" data-k="top" aria-pressed="false">' + a.esc(a.t('r3.top')) + '</button>' +
      '<button type="button" class="rp-btn" data-k="view" hidden>' + a.esc(a.t('r3.view')) + '</button>' +
      '<button type="button" class="rp-btn" data-k="close">' + a.esc(a.t('rp.close')) + '</button></div>' +
      '<p class="r3-note">' + KINDS.map(function (k) { return '<i style="background:' + COL[k] + '"></i>' + a.esc(a.t('r3.w.' + k)); }).join(' ') +
      ' · ' + a.esc(a.t('r3.inspect')) + ' · ' + a.esc(a.t('r3.ccp')) + '</p></div>';
    doc.body.appendChild(box);
    var images = {}, classic = false, track = null, closed = false;
    // the battlefield draws CCP's own hull models (the site's sprite sheets, made from the game client's ships)
    // turned to face the other side; types without a sheet keep CCP's render. Most common types first.
    var fieldSheets = {}, fieldCount = {};
    sc.actors.forEach(function (x) { if (x.ship) fieldCount[x.ship] = (fieldCount[x.ship] || 0) + 1; });
    loadSheets(Object.keys(fieldCount).map(Number).sort(function (l, r) { return fieldCount[r] - fieldCount[l] || l - r; }), wake, fieldSheets,
      function () { return !closed; }, 12);
    var renders = loadRenders(sc.actors.concat(sc.kills).map(function (x) { return x.ship; }), a, wake);
    // alliance and corporation logos from the image server: each side's biggest group for the title, then the
    // groups of the pilots, most pilots first. One image per group, shared by every ship of it.
    var logos = new Map(), logoStop = typeof AbortController === 'function' ? new AbortController() : null;
    function orgPath(x) { return x && x.al ? 'alliances/' + (+x.al) : x && x.co ? 'corporations/' + (+x.co) : ''; }
    function logoOf(x) { var k = orgPath(x); return k ? logos.get(k) || null : null; }
    (function () {
      var n = {}, want = [];
      (o.groups || []).forEach(function (gr) { var k = orgPath(gr); if (k && !n[k]) { n[k] = 1e9; want.push(k); } });
      sc.actors.forEach(function (x) { var k = orgPath(x); if (k) { if (!n[k]) want.push(k); n[k] = (n[k] || 0) + 1; } });
      want = want.sort(function (l, r) { return n[r] - n[l]; }).slice(0, 60);
      if (!a.loadImage) return;
      var at = 0;
      function next() {
        if (closed || at >= want.length) return;
        var k = want[at++];
        a.loadImage(k + '/logo?size=64', null, logoStop && logoStop.signal).then(function (im) {
          if (closed) return;
          if (im && im.naturalWidth) {
            logos.set(k, im);
            [0, 1].forEach(function (sd) {
              if (sideLogo[sd] || orgPath((o.groups || [])[sd]) !== k) return;
              sideLogo[sd] = im.src;
              [].forEach.call(box.querySelectorAll('.r3-team[data-s="' + sd + '"]'), function (el) { el.outerHTML = chip(sd); });
            });
            wake();
          }
          next();
        }, next);
      }
      for (var i = 0; i < 4; i++) next();
    })();
    var cv = box.querySelector('canvas'), g = cv.getContext('2d'), seek = box.querySelector('.r3-seek'), clockEl = box.querySelector('.r3-clock');
    // the battlefield's hulls: CCP's meshes on a WebGL layer between the ground (under) and the shots and labels (cv).
    // Most common types first; a type whose hull does not come stays a CCP render, and no WebGL 2 keeps them all renders.
    var under = doc.createElement('canvas'), glc = doc.createElement('canvas'), gf = g, gb = under.getContext('2d');
    under.className = glc.className = 'r3-c r3-under';
    under.hidden = glc.hidden = true;
    box.insertBefore(under, cv); box.insertBefore(glc, cv);
    var hl = null, hullStop = typeof AbortController === 'function' ? new AbortController() : null;
    try { hl = hullLayer(glc, function () { wake(); }); } catch (e) { hl = null; }
    if (hl) {
      var hullWant = Object.keys(fieldCount).map(Number).filter(function (id) { return PODS.indexOf(id) < 0; })
        .sort(function (l, r) { return fieldCount[r] - fieldCount[l] || l - r; }).slice(0, Math.min(box.clientWidth, box.clientHeight) < 640 ? 10 : 24);
      (function more() {
        if (closed || !hullWant.length) return;
        var id = hullWant.shift();
        loadHull(id, hullStop && hullStop.signal).then(function (h) { if (h && !closed && hl) { hl.add(id, h); wake(); } more(); });
      })();
    }
    var sayEl = box.querySelector('.r3-say'), feed = box.querySelector('.r3-feed'), score = box.querySelector('.r3-score'), tip = box.querySelector('.r3-tip');
    var card = box.querySelector('.r3-card'), big = box.querySelector('.r3-big b');
    var playBtn = box.querySelector('[data-k="play"]'), camBtn = box.querySelector('[data-k="cam"]'), topBtn = box.querySelector('[data-k="top"]'), speedSel = box.querySelector('.r3-speed');
    var foot = box.querySelector('.r3-foot'), bigBox = box.querySelector('.r3-big'), resumeBtn = box.querySelector('[data-k="resume"]');
    var viewBtn = box.querySelector('[data-k="view"]');
    var W = 0, H = 0, dpr = 1, glScale = 1;   // glScale: below 1 once the hulls draw too slowly (eased)
    function size() {
      dpr = Math.min(2, win.devicePixelRatio || 1);
      W = box.clientWidth; H = box.clientHeight;
      if (raf !== undefined) wake();
      sky = null;
      [cv, under, glc].forEach(function (c) {
        var k = c === glc ? Math.min(dpr, W < 640 ? 1.25 : 1.5) * glScale : dpr;
        c.width = Math.round(W * k); c.height = Math.round(H * k);
        c.style.width = W + 'px'; c.style.height = H + 'px';
      });
      footAt = '';
      overFoot();
    }
    // the kill card, the ISK total and the resume button sit above the caption, however tall it and the bar wrap;
    // on a phone the card goes above the total, as the two do not fit side by side
    var footAt = '';
    function overFoot() {
      if (!foot) return;
      var fh = (foot.offsetHeight || 120) + 12, key = W + '/' + fh;
      if (key === footAt) return;
      footAt = key;
      bigBox.style.bottom = resumeBtn.style.bottom = fh + 'px';
      card.style.bottom = (W < 640 ? fh + bigBox.offsetHeight + 8 : fh) + 'px';
    }
    size();
    var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    sc.actors.forEach(function (x) { for (var i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], x.p[i]); hi[i] = Math.max(hi[i], x.p[i]); } });
    if (!sc.actors.length) { lo = [-10, -10, -10]; hi = [10, 10, 10]; }
    var span = Math.max(10, len(sub(hi, lo)) * 0.62);
    var mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    // the camera: auto follows the fight (wide shots, then in close on each kill), a drag hands it to the viewer
    var cam = { c: mid.slice(), dist: span * 3.4, yaw: -0.6, pitch: 0.55, auto: !still, top: false, touched: 0 };
    var TOP = 1.52;   // looking straight down (a hair short of it, so the turn stays defined)
    var shipSize = span * 0.014;
    var stars = [], sky = null;
    for (var i = 0; i < 420; i++) {
      var u = hash(i + 1) * 2 - 1, th = hash(i * 3 + 7) * Math.PI * 2, rr = Math.sqrt(1 - u * u);
      stars.push({ d: [rr * Math.cos(th), u, rr * Math.sin(th)], b: 0.15 + Math.pow(hash(i * 5 + 3), 2) * 0.85, s: hash(i * 11 + 1) < 0.05 ? 1.5 : 0.8, warm: hash(i * 13 + 5) < 0.55 });
    }
    function rot(p) {   // world -> camera (no perspective)
      var x = p[0], y = p[1], z = p[2];
      var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      var x1 = x * cy - z * sy, z1 = x * sy + z * cy;
      return [x1, y * cp + z1 * sp, z1 * cp - y * sp];
    }
    function toCam(p) { var c = rot(sub(p, cam.c)); c[2] += cam.dist; return c; }
    function projC(c) {
      if (c[2] < cam.dist * 0.04) return null;
      var f = Math.min(W, H) * 0.95;
      return { x: W / 2 + c[0] * f / c[2], y: H * 0.47 - c[1] * f / c[2], k: f / c[2], z: c[2] };
    }
    // The A ↔ B battlefield (formation above) has a camera of its own, low over the field like a strategy
    // game's, A on the left and B on the right. Positions are a picture; the scene, clock and distances stay real.
    var teams = true, slots = new Map(), teamBtn = box.querySelector('[data-k="teams"]');
    var field = null, layoutKey = '';
    // turn (drag) and zoom (wheel) stay the viewer's on top of the framing: uyaw, upitch, uzoom
    var fcam = { c: [0, 0, 0], dist: 60, fit: 60, base: [0, 0, 0], yaw: 0.16, yaw0: 0.16, pitch: 0.6, pitch0: 0.6, cy: H / 2, top: 0, bottom: H,
      uyaw: 0, upitch: 0, uzoom: 1, moved: false };
    function frot(p) { return camRot(fcam, p); }
    function fproj(p, dist) { return camProject(fcam, W, H, p, dist); }
    function flying(x) { return !!x._b && alive(x); }
    function unitAdv(u, t) { return smooth((t - u.eng + field.ramp * 0.5) / field.ramp); }
    // frame the whole field, as it starts and at its closest, between the title and the controls
    function fieldFit() {
      var tall = H > W * 1.1;
      if (!field || field.tall !== tall) { field = formation(sc, a.brk, tall); field.tall = tall; }
      fcam.top = Math.min(H * .2, W < 640 ? 96 : 132) + 14;
      fcam.bottom = H - (foot.offsetHeight || 120) - 18;
      fcam.cy = (fcam.top + fcam.bottom) / 2;
      fcam.yaw0 = fcam.yaw = W < H ? 0.06 : 0.16;
      fcam.pitch0 = fcam.pitch = W < H ? 0.98 : 0.62;   // a phone looks down more steeply, so the length of the line fills its height
      var pts = [];
      sc.actors.forEach(function (x) {
        if (!x.f) return;
        var u = x.f.u, sg = u.side ? 1 : -1;
        pts.push([x.f.home, u.s], [[x.f.home[0] - sg * u.adv, x.f.home[1], x.f.home[2]], u.s]);
      });
      field.units.forEach(function (u) { pts.push([[u.c[0], u.c[1] + u.s + 1.6, u.c[2]], 1]); });
      if (!pts.length) pts.push([[0, 0, 0], 1]);
      var y0 = Infinity, y1 = -Infinity;
      pts.forEach(function (q) { y0 = Math.min(y0, q[0][1]); y1 = Math.max(y1, q[0][1]); });
      fcam.c = fcam.base = [0, (y0 + y1) / 2, 0];
      function fits(d) {
        return pts.every(function (q) {
          var r = fproj(q[0], d);
          if (!r) return false;
          var h = Math.min(170, r.k * q[1] * 0.5) + 6;
          return r.x - h >= 10 && r.x + h <= W - 10 && r.y - h >= fcam.top && r.y + h <= fcam.bottom;
        });
      }
      var hi = 4000;
      // fit, then centre what is drawn between the title and the controls, and fit again
      for (var pass = 0; pass < 3; pass++) {
        var lo = 1;
        hi = 4000;
        for (var i = 0; i < 40; i++) { var m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
        var ya = Infinity, yb = -Infinity;
        pts.forEach(function (q) {
          var r = fproj(q[0], hi);
          if (!r) return;
          var h = Math.min(170, r.k * q[1] * 0.5) + 6;
          ya = Math.min(ya, r.y - h); yb = Math.max(yb, r.y + h);
        });
        if (isFinite(ya)) fcam.cy += (fcam.top + fcam.bottom) / 2 - (ya + yb) / 2;
      }
      fcam.fit = fcam.dist = hi * 1.08;   // room for the drift and for leaning in on a kill
    }
    // a slow drift over the field; on each kill worth a close-up it leans in toward the ship going down
    function fieldCamera(dt, wall) {
      var c = fcam.base, d = fcam.fit, x = focus && focus.actor;
      if (!still && x && x._b && alive(x)) { c = lerp(fcam.base, x._b, 0.12); d = fcam.fit * 0.92; }
      var e = dt ? 1 - Math.exp(-dt / 900) : 1;
      fcam.c = lerp(fcam.c, c, e);
      fcam.dist += (d * fcam.uzoom - fcam.dist) * e;
      fcam.yaw = fcam.yaw0 + fcam.uyaw + (still || fcam.moved ? 0 : 0.04 * Math.sin(wall / 9000));
      fcam.pitch = Math.max(PITCH[0], Math.min(PITCH[1], fcam.pitch0 + fcam.upitch));
    }
    var PITCH = [0.08, 1.5];   // from just over the ground to nearly straight down
    // the viewer turns the battlefield (drag) or zooms it (wheel); it stays the battlefield
    function fieldTurn(dx, dy) {
      fcam.uyaw += dx * 0.006;
      fcam.upitch = Math.max(PITCH[0] - fcam.pitch0, Math.min(PITCH[1] - fcam.pitch0, fcam.upitch + dy * 0.005));
      fcam.moved = true; viewBtn.hidden = false; wake();
    }
    function fieldZoom(f) {
      var z = Math.max(0.25, Math.min(3, fcam.uzoom * f));
      fcam.dist *= z / fcam.uzoom; fcam.uzoom = z;
      fcam.moved = true; viewBtn.hidden = false; wake();
    }
    function fieldReset() { fcam.uyaw = fcam.upitch = 0; fcam.uzoom = 1; fcam.moved = false; viewBtn.hidden = true; wake(); }
    function teamLayout(dt, wall) {
      var key = [W, H, foot.offsetHeight].join('/');
      if (layoutKey !== key) { layoutKey = key; fieldFit(); }
      fieldCamera(dt, wall);
      slots.clear();
      sc.actors.forEach(function (x) {
        x._b = x._w ? fieldPos(field, sc, x, now, still ? null : wall) : null;
        var q = x._b && fproj(x._b);
        if (!q) return;
        q.d = Math.max(6, Math.min(170, q.k * x.f.u.s * 1.05 * weight(x)));
        q.fk = q.k; q.width = q.d * 1.8;
        q.k = q.d / (5 * Math.max(.01, hullSize(x) * weight(x)));   // effects keep their size against the ship
        x._3d = !classic && !!(hl && hl.has(x.ship));   // classic images: CCP's pictures on the battlefield too
        slots.set(x.p, q);
        slots.set(x._w, q);
      });
      drawField();
    }
    // which way a ship on the field points: at the other side, a little turned per ship
    function fieldNose(x) {
      var sg = x.side === 1 ? 1 : -1, tw = (hash((x.c || 1) * 37 + 3) - 0.5) * 0.5;
      return [-sg * Math.cos(tw), 0, Math.sin(tw)];
    }
    function fieldMatrix() { return camMatrix(fcam, W, H); }
    var glowSprites = [0, 1].map(function (side) {
      var c = doc.createElement('canvas'); c.width = c.height = 32;
      var x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16), rgb = SIDE_RGB[side].join(',');
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.3, 'rgba(' + rgb + ',0.8)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
      return c;
    });
    function engineGlow(x, q) {
      var n = fieldNose(x), e = fproj(add(x._b, mul(n, -x.f.u.s * 0.5 * weight(x))));
      if (!e) return;
      var r = Math.max(3, q.d * 0.16) * (0.85 + 0.15 * Math.sin(fxTime / 90 + (x.c || 0)));
      g.save(); g.globalCompositeOperation = 'lighter';
      g.drawImage(glowSprites[x.side === 1 ? 1 : 0], e.x - r, e.y - r, 2 * r, 2 * r);
      g.restore();
    }
    // the hulls, one draw a type; under each live one a glow on the ground in its side's colour
    var TINT = SIDE_RGB.map(function (c) { return c.map(function (v) { return v / 255; }); });
    function drawHulls() {
      var byType = new Map(), count = new Map();
      sc.actors.forEach(function (x) { if (x._3d && x._b && slots.get(x._w)) count.set(x.ship, (count.get(x.ship) || 0) + 1); });
      count.forEach(function (n, type) { byType.set(type, { a: new Float32Array(n * 12), i: 0 }); });
      g.save();
      sc.actors.forEach(function (x) {
        var q = x._3d && x._b && slots.get(x._w);
        if (!q) return;
        var dead = !alive(x), side = x.side === 1 ? 1 : 0, n = fieldNose(x), b = byType.get(x.ship), o = b.i * 12, tint = TINT[side];
        b.a.set([x._b[0], x._b[1], x._b[2], x.f.u.s * 0.5 * weight(x), n[0], n[1], n[2], 0, tint[0], tint[1], tint[2], dead ? 1 : 0], o);
        b.i++;
        if (!dead) {   // a soft dark shadow under the hull, no colour on the floor
          g.fillStyle = 'rgba(0,0,0,0.5)';
          g.beginPath(); g.ellipse(q.x, q.y + q.d * 0.32, q.d * 0.45, q.d * 0.14, 0, 0, Math.PI * 2); g.fill();
        }
      });
      g.restore();
      var data = new Map();
      byType.forEach(function (b, type) { data.set(type, b.a); });
      var fm = fieldMatrix();
      hl.draw(glc.width, glc.height, fm.m, fm.eye, data);
    }
    function fieldPath(pts) {
      var ps = pts.map(function (p) { return fproj(p); });
      if (ps.some(function (p) { return !p; })) return false;
      g.beginPath(); g.moveTo(ps[0].x, ps[0].y);
      for (var i = 1; i < ps.length; i++) g.lineTo(ps[i].x, ps[i].y);
      return true;
    }
    // the ground: a faint pool of light under the armies, a grid, the line where they meet, and each unit's
    // footprint in its side's colour
    function drawField() {
      var X = field.ext.x + 8, Z = field.ext.z + 8, Y = field.ext.y0 - 1.6, step = Math.max(2, Math.round(Math.max(X, Z) / 9));
      g.save(); g.lineWidth = 1;
      var c0 = fproj([0, Y, 0]), c1 = fproj([X * 1.4, Y, 0]);
      if (c0 && c1 && fieldPath([[-X * 1.4, Y, -Z * 1.3], [X * 1.4, Y, -Z * 1.3], [X * 1.4, Y, Z * 1.3], [-X * 1.4, Y, Z * 1.3]])) {
        g.closePath();
        var fl = g.createRadialGradient(c0.x, c0.y, 0, c0.x, c0.y, Math.max(40, Math.hypot(c1.x - c0.x, c1.y - c0.y)));
        fl.addColorStop(0, 'rgba(236,229,217,0.055)'); fl.addColorStop(0.6, 'rgba(236,229,217,0.02)'); fl.addColorStop(1, 'rgba(236,229,217,0)');
        g.fillStyle = fl; g.fill();
      }
      for (var v = -Math.floor(Z / step) * step; v <= Z; v += step) {
        g.strokeStyle = 'rgba(' + COL.grid + ',0.07)';
        if (fieldPath([[-X, Y, v], [X, Y, v]])) g.stroke();
      }
      for (v = -Math.floor(X / step) * step; v <= X; v += step) {
        g.strokeStyle = 'rgba(' + COL.grid + ',' + (v ? 0.07 : 0.3) + ')';
        if (!v) g.setLineDash([8, 6]);
        if (fieldPath([[v, Y, -Z], [v, Y, Z]])) g.stroke();
        g.setLineDash([]);
      }
      // no tile under each unit: only the ships carry their side's colour (owner, 4.4.0)
      g.restore();
    }
    // a banner over each unit: CCP's picture and the name of each ship type in it, with how many of a type still
    // fly (up to three types; "+n" for the rest). Hovering a banner lists them all.
    var bannerAt = [];
    function typeName(id, u) {
      if (id && a.isShip && a.isShip(id)) return a.ship(id);
      var m = u && u.members.filter(function (x) { return (x.ship || 0) === id && x.shipName; })[0];
      return m ? m.shipName : a.t('r3.unknown') + (id ? ' #' + id : '');
    }
    // per ship type of a unit: how many fly now, and how many have shown up so far
    function flyingOf(u) {
      var fly = {}, seen = {}, n = 0;
      u.members.forEach(function (x) {
        var t = x.ship || 0;
        if (x._b) seen[t] = (seen[t] || 0) + 1;
        if (flying(x)) { fly[t] = (fly[t] || 0) + 1; n++; }
      });
      return { by: fly, seen: seen, n: n };
    }
    function drawBanners() {
      var small = W < 640, taken = [], ic = small ? 14 : 18, rowH = ic + 3, maxW = small ? 150 : 220;
      bannerAt = [];
      g.save(); g.font = '600 ' + (small ? 10 : 11) + 'px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
      function fit(text, room) {
        if (g.measureText(text).width <= room) return text;
        while (text && g.measureText(text + '…').width > room) text = text.slice(0, -1);
        return text + '…';
      }
      function hit(l, t, w, h) {
        for (var i = 0; i < taken.length; i++) { var b = taken[i]; if (l < b[0] + b[2] + 3 && b[0] < l + w + 3 && t < b[1] + b[3] + 2 && b[1] < t + h + 2) return b; }
        return null;
      }
      // the biggest units first; a banner that would cover one already up moves above it, or is left off
      field.units.slice().sort(function (l, r) { return r.members.length - l.members.length || l.s - r.s; }).forEach(function (u) {
        var sg = u.side ? 1 : -1, k = unitAdv(u, now), fl = flyingOf(u), n = fl.n;
        if (!n && !u.members.some(function (x) { return x._b; })) return;
        var q = fproj([u.c[0] - sg * u.adv * k, u.c[1] + u.s * 0.75 + 0.8, u.c[2]]);
        if (!q) return;
        // the types that have shown up, most first
        var types = (u.types || typesOf(u.members)).filter(function (t) { return fl.seen[t[0]]; });
        var shown = types.slice(0, types.length > 3 ? 2 : 3), more = types.length - shown.length;
        var rows = shown.map(function (t, i) {
          var c = fl.by[t[0]] || 0, m = fl.seen[t[0]];
          // "Ferox ×3" while all three fly, "Ferox 1/3" once two are down
          var tail = m < 2 ? '' : c === m ? ' ×' + c : ' ' + c + '/' + m;
          return { id: t[0], text: typeName(t[0], u) + tail, live: c > 0, more: i === shown.length - 1 && more > 0 ? ' +' + more : '' };
        });
        var w = Math.min(maxW, Math.max.apply(null, rows.map(function (r) { return g.measureText(r.text + r.more).width; })) + ic + 17);
        var h = rows.length * rowH + 5, left = Math.max(4, Math.min(W - w - 4, q.x - w / 2)), top = q.y - 18 - h, b;
        for (var tries = 0; tries < 4 && (b = hit(left, top, w, h)); tries++) top = b[1] - h - 3;
        if (b || top < fcam.top - 60) return;
        taken.push([left, top, w, h]);
        bannerAt.push({ x: left, y: top, w: w, h: h, u: u });
        var hue = n ? (u.side ? COL.s1 : COL.s0) : '#6d7580';
        g.globalAlpha = n ? 1 : 0.55;
        g.strokeStyle = hue; g.lineWidth = 1; g.globalAlpha *= 0.7;
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x, top + h); g.stroke();
        g.globalAlpha = n ? 1 : 0.55;
        g.fillStyle = 'rgba(10,10,12,0.84)'; g.fillRect(left, top, w, h);
        g.strokeStyle = 'rgba(255,255,255,0.08)'; g.strokeRect(left + 0.5, top + 0.5, w - 1, h - 1);
        g.fillStyle = hue; g.fillRect(left, top, 2, h);
        rows.forEach(function (r, i) {
          var y = top + 3 + i * rowH, pic = renders.images.get(r.id);
          g.globalAlpha = (n ? 1 : 0.55) * (r.live ? 1 : 0.5);
          if (pic) g.drawImage(pic, left + 6, y, ic, ic);
          else { g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(left + 6, y, ic, ic); }
          var room = w - ic - 17, main = fit(r.text, room - (r.more ? g.measureText(r.more).width : 0));
          g.fillStyle = r.live ? COL.text : '#8a8f96'; g.fillText(main, left + ic + 11, y + ic / 2 + 0.5);
          if (r.more) { g.fillStyle = '#8a8f96'; g.fillText(r.more, left + ic + 11 + g.measureText(main).width, y + ic / 2 + 0.5); }
        });
      });
      g.restore(); g.globalAlpha = 1;
    }
    function bannerHit(mx, my) {
      for (var i = bannerAt.length - 1; i >= 0; i--) { var b = bannerAt[i]; if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) return b.u; }
      return null;
    }
    function proj(p) { return teams ? slots.get(p) : spot.get(p) || projC(toCam(p)); }
    /* the spatial view: ships whose pictures land on one another spread out around their middle, A to the left and
       B to the right, each tied by a thin line to where it really is. The ship being locked or followed stays put.
       Shots, tethers and the hover follow the spread pictures (spot); positions and distances stay the real ones. */
    var spot = new Map();
    function spread(list, dt) {
      spot.clear();
      if (teams) { list.forEach(function (o2) { o2.x._sp = null; }); return; }
      var e = dt ? 1 - Math.exp(-dt / 180) : 1;
      var sizes = list.map(function (o2) { return Math.max(12, imageSize(o2.x, o2.q)); });
      var want = spreadOut(list.map(function (o2, i) {
        var x = o2.x;
        return { x: o2.q.x, y: o2.q.y, s: sizes[i], side: x.side === 1 ? 1 : 0, key: x.key, keep: x === track || !!(focus && focus.actor === x) };
      }), W < 640 ? 56 : 88);
      list.forEach(function (o2, i) {
        // where it goes and how big it is there (a share of its own size, so a zoom does not undo it), eased
        var x = o2.x, w = want[i], cur = x._sp || [0, 0, 1], k = w && w[2] ? w[2] / sizes[i] : 1;
        w = w || [0, 0];
        cur = [cur[0] + (w[0] - cur[0]) * e, cur[1] + (w[1] - cur[1]) * e, cur[2] + (k - cur[2]) * e];
        if (!want[i] && Math.abs(cur[0]) + Math.abs(cur[1]) < 0.6 && cur[2] > 0.99) { x._sp = null; return; }
        x._sp = cur;
        var q = o2.q;
        o2.q = { x: q.x + cur[0], y: q.y + cur[1], k: q.k, z: q.z, rx: q.x, ry: q.y, moved: Math.abs(cur[0]) + Math.abs(cur[1]) > 1 };
        if (cur[2] < 0.99) o2.q.d = sizes[i] * cur[2];
        spot.set(x._w, o2.q);
      });
    }
    // from where a spread ship really is to its picture
    function drawTethers(list) {
      g.save(); g.lineWidth = 1;
      list.forEach(function (o2) {
        var q = o2.q;
        if (!q.moved || Math.hypot(q.x - q.rx, q.y - q.ry) < 4) return;
        var rgb = alive(o2.x) ? SIDE_RGB[o2.x.side === 1 ? 1 : 0] : [120, 124, 130];
        g.strokeStyle = 'rgba(' + rgb.join(',') + ',0.32)';
        g.beginPath(); g.moveTo(q.rx, q.ry); g.lineTo(q.x, q.y); g.stroke();
        g.fillStyle = 'rgba(' + rgb.join(',') + ',0.75)';
        g.beginPath(); g.arc(q.rx, q.ry, 1.8, 0, Math.PI * 2); g.fill();
      });
      g.restore();
    }
    function offset(p, v) {
      if (!teams) return proj(add(p, v));
      var q = slots.get(p);
      return q && { x: q.x + v[0] * q.k, y: q.y - v[1] * q.k, k: q.k };
    }
    // time: the whole fight in sc.play ms at 1×, slowed down around each kill
    var T0 = sc.t0, T1 = sc.t1, gameLen = Math.max(1, T1 - T0), playLen = sc.play || 40000, gk = gameLen / playLen;
    var now = T0, speed = 1, playing = !still, raf = 0, last = 0, nextShot = 0, nextKill = 0;
    var fxTime = 0, fx = [], booms = [], sparks = [], pods = [], labels = [], lost = [0, 0], iskLost = [0, 0], cardUntil = 0, focus = null, focusSince = 0;
    function reset(t) {
      cardUntil = 0; focus = null;
      sc.actors.forEach(function (x) { x._f = null; });
      now = t; fxTime = 0; fx = []; booms = []; sparks = []; pods = []; labels = [];
      nextShot = 0; while (nextShot < sc.shots.length && sc.shots[nextShot].t < t) nextShot++;
      nextKill = 0; lost = [0, 0]; iskLost = [0, 0];
      feed.innerHTML = ''; card.hidden = true;
      while (nextKill < sc.kills.length && sc.kills[nextKill].t < t) { count(sc.kills[nextKill]); nextKill++; }
      drawScore();
      // what had been lost by then: the last few in the list, the latest in the caption
      feed.setAttribute('aria-live', 'off');
      var past = sc.kills.slice(0, nextKill).filter(function (k) { return !k.pod; });
      past.slice(-FEED).forEach(feedRow);
      sayEl.textContent = past.length ? sayKill(past[past.length - 1]) : startText();
    }
    var FEED = 8;
    function startText() { return a.t('r3.start', sc.actors.length, sc.kills.filter(function (k) { return !k.pod; }).length); }
    function sayKill(k) { return a.clock(k.t) + ' · ' + killText(k) + (k.isk ? ' · ' + a.isk(k.isk) : ''); }
    function feedRow(k) {
      var li = doc.createElement('li');
      li.className = k.s === 1 ? 's1' : 's0';
      li.textContent = a.clock(k.t) + ' ' + (a.name(k.c) || '?') + ' · ' + a.ship(k.ship);
      feed.insertBefore(li, feed.firstChild);
      while (feed.children.length > FEED) feed.removeChild(feed.lastChild);
    }
    function count(k) { var s = k.s === 1 ? 1 : 0; if (!k.pod) lost[s]++; iskLost[s] += k.isk || 0; }
    function drawScore() {
      score.innerHTML = [0, 1].map(function (s) {
        return '<span class="s' + s + '">' + chip(s) + ' ' + (sides[s] ? a.esc(sides[s]) + ' · ' : '') + a.esc(a.t('r3.lost', lost[s], a.isk(iskLost[s]))) + '</span>';
      }).join('');
      big.textContent = a.isk(iskLost[0] + iskLost[1]);
    }
    function fmtKm(v) { return v >= 100 ? Math.round(v).toLocaleString() : v >= 10 ? v.toFixed(0) : v.toFixed(1); }
    function killText(k) {
      var who = a.name(k.c) || '?', ship = a.ship(k.ship);
      return k.km != null && sc.anchor ? a.t('r3.kill', who, ship, sc.anchor.name, fmtKm(k.km)) : a.t('r3.killNo', who, ship);
    }
    function onKill(k, wall) {
      count(k); drawScore();
      var p = k.p || (k.actor && live(k.actor));
      if (!p) return;
      booms.push({ p: p, born: wall, big: !k.pod, s: k.s, h: k.actor ? k.actor.h : 'pod' });
      var n = k.pod ? 6 : 18;
      for (var j = 0; j < n && sparks.length < 500; j++) {
        var d = unit([hash(k.id * 3 + j) - 0.5, (hash(k.id * 5 + j) - 0.5) * 0.7, hash(k.id * 7 + j) - 0.5]);
        sparks.push({ p: p, d: d, v: span * (0.0002 + hash(k.id + j * 13) * 0.0005), born: wall, life: 900 + hash(j * 17 + k.id) * 900 });
      }
      if (k.pod) return;
      if (pods.length < 30) pods.push({ p: p, d: unit([hash(k.id) - 0.5, 0.4, hash(k.id * 2) - 0.5]), born: wall });
      labels.push({ p: p, text: (a.name(k.c) || '?') + ' · ' + a.ship(k.ship) + (k.isk ? ' −' + a.isk(k.isk).replace(/ ISK$/, '') : '') +
        (k.km != null && sc.anchor ? ' · ' + fmtKm(k.km) + ' km' : ''), born: wall, s: k.s });
      sayEl.textContent = sayKill(k);
      feed.setAttribute('aria-live', 'polite');
      feedRow(k);
      // the kill card: the ship's render, who flew it, what it cost and what fell out of it
      card.className = 'r3-card s' + (k.s === 1 ? 1 : 0);
      var pic = renders.images.get(k.ship);
      var mt = pic && a.metaOf && a.metaOf(k.ship) === 4 && a.metaTag ? a.metaTag(k.ship, 96) : '';
      card.innerHTML = (mt ? '<span class="mt-w">' + mt + '</span>' : '') +
        '<div><span class="r3-card-k">' + a.esc(a.t('r3.down')) + ' · ' + a.esc(a.clock(k.t)) + '</span>' +
        '<b>' + a.esc(a.ship(k.ship)) + '</b><span>' + a.esc(a.name(k.c) || '?') + '</span>' +
        (k.isk ? '<span class="r3-card-isk">' + a.esc(a.isk(k.isk)) + (k.drop ? ' · ' + a.esc(a.t('rp.dropped', a.isk(k.drop))) : '') + '</span>' : '') +
        (k.km != null && sc.anchor ? '<span>' + a.esc(a.t('r3.from', sc.anchor.name, fmtKm(k.km))) + '</span>' : '') + '</div>';
      if (pic) {
        pic.alt = '';
        (mt ? card.firstChild : card).prepend(pic);
      }
      card.hidden = false; cardUntil = wall + 4800;
    }
    function spawn(s, t) {
      if (s.unidentified || fx.length > 420) return;
      var n = Math.min(3, s.n);
      for (var j = 0; j < n; j++) fx.push({ s: s, born: t + j * 70, seed: hash(s.t + j + s.from.key.length) });
    }
    // the next kill worth a close-up, or the one that just happened
    function findFocus() {
      var look = 3400 * gk, hold = 1900 * gk, best = null;
      var low = 0, high = sc.kills.length;
      while (low < high) { var m = (low + high) >>> 1; if (sc.kills[m].t < now - hold) low = m + 1; else high = m; }
      for (var i = low; i < sc.kills.length; i++) {
        var k = sc.kills[i];
        if (k.pod || k.t < now - hold) continue;
        if (k.t > now + look) break;
        if (!best || (best.t < now && k.t >= now) || (k.isk || 0) > (best.isk || 0) * 3) best = k;
      }
      return best;
    }
    // when something happens, in game time: shots, tackle, kills, warps in and out
    var busy = [];
    sc.shots.forEach(function (x) { busy.push(x.t); });
    sc.kills.forEach(function (x) { busy.push(x.t); });
    sc.ties.forEach(function (x) { busy.push(x.t, x.end); });
    sc.actors.forEach(function (x) { if (x.tIn) busy.push(x.tIn); if (x.tOut) busy.push(x.tOut); });
    busy.push(T1);
    busy.sort(function (u, v) { return u - v; });
    var bi = 0, LEAD = 900 * gk, TAIL = 1400 * gk;
    function quiet(t) {   // nothing happened just now and nothing will for a while: skip through it
      while (bi > 0 && busy[bi - 1] > t) bi--;
      while (bi < busy.length && busy[bi] <= t) bi++;
      var prev = bi ? busy[bi - 1] : -Infinity, next = bi < busy.length ? busy[bi] : Infinity;
      return t - prev > TAIL && next - t > LEAD;
    }
    var fast = false;
    function step(dt, wall) {
      if (!playing) return;
      var f = findFocus(), slow = f && Math.abs(f.t - now) < 1300 * gk ? 0.42 : 1;
      fast = slow === 1 && quiet(now);
      var to = Math.min(T1, now + dt * speed * slow * gk * (fast ? 10 : 1)), born = 0;
      if (fast) { var nx = bi < busy.length ? busy[bi] - LEAD * 0.8 : T1; if (to > nx && nx > now) to = nx; }
      while (nextShot < sc.shots.length && sc.shots[nextShot].t <= to) {
        var s = sc.shots[nextShot++];
        if (born++ < 60) spawn(s, fxTime);
      }
      now = to;
      while (nextKill < sc.kills.length && sc.kills[nextKill].t <= to) onKill(sc.kills[nextKill++], wall);
      if (now >= T1) { playing = false; label(); }
    }
    function alive(x) { return !x.dies || x.dies > now; }
    function live(x) { return x._w; }
    function facing(x) {
      if (x.dies && now >= x.dies && x._f) return x._f;
      var d = 500 * gk, p1 = posAt(sc, x, now - d), p2 = posAt(sc, x, now + d);
      var v = p1 && p2 ? sub(p2, p1) : null;
      var f = v && len(v) > 0.02 ? unit(v) : unit(sub(sc.cen[x.side === 1 ? 0 : 1], x._w || x.p));
      x._f = f;
      return f;
    }
    // ---- drawing ----
    function ringAt(c0, r, alpha, width) {
      if (teams) return null;
      var pts = [], n = 72;
      for (var k = 0; k <= n; k++) { var th = k / n * Math.PI * 2, q = proj(add(c0, [Math.cos(th) * r, 0, Math.sin(th) * r])); if (q) pts.push(q); }
      if (pts.length < 2) return null;
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
      for (var j = 1; j < pts.length; j++) g.lineTo(pts[j].x, pts[j].y);
      g.lineWidth = width || 1; g.strokeStyle = 'rgba(' + COL.grid + ',' + alpha + ')'; g.stroke();
      return pts.reduce(function (b, q) { return !b || q.y > b.y ? q : b; }, null);
    }
    function drawGrid() {
      var shown = RINGS.filter(function (r) { return r <= sc.R * 1.15 && r >= sc.R * 0.08; }).slice(-4);
      if (!shown.length) shown = [sc.R];
      g.save();
      g.setLineDash([2, 6]); ringAt([0, 0, 0], sc.R * 1.25, 0.1);
      shown.forEach(function (r, i) {
        var outer = i === shown.length - 1;
        g.setLineDash(outer ? [] : [6, 5]);
        var f = ringAt([0, 0, 0], r, outer ? 0.4 : 0.22, outer ? 1.4 : 1);
        if (f) {
          g.setLineDash([]); g.fillStyle = 'rgba(' + COL.grid + ',0.75)'; g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center';
          g.fillText(r.toLocaleString() + ' km', f.x, f.y + 14);
        }
      });
      g.setLineDash([]);
      var c = proj([0, 0, 0]);
      if (c) {
        var gl = Math.max(20, c.k * span * 0.06);
        var glow = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, gl);
        glow.addColorStop(0, 'rgba(' + COL.grid + ',0.45)'); glow.addColorStop(1, 'rgba(' + COL.grid + ',0)');
        g.fillStyle = glow; g.beginPath(); g.arc(c.x, c.y, gl, 0, Math.PI * 2); g.fill();
        var kind = sc.anchor ? sc.anchor.kind : '';
        if (kind === 'stargates') mesh(GATE, [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], span * 0.05, null, false);
        else if (kind === 'stations') {
          var size = Math.max(6, c.k * span * 0.03);
          g.strokeStyle = 'rgb(' + COL.grid + ')'; g.strokeRect(c.x - size, c.y - size, 2 * size, 2 * size);
        }
        else if (sc.anchor) {
          var pr = Math.max(6, c.k * span * 0.03), pg = g.createRadialGradient(c.x - pr * 0.35, c.y - pr * 0.35, pr * 0.1, c.x, c.y, pr);
          pg.addColorStop(0, '#e9eef3'); pg.addColorStop(1, '#3b4652');
          g.fillStyle = pg; g.beginPath(); g.arc(c.x, c.y, pr, 0, Math.PI * 2); g.fill();
        }
        if (sc.anchor) { g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'left'; tag(c.x + 16, c.y - 22, sc.anchor.name, 'rgba(' + COL.grid + ',0.9)'); }
      }
      g.restore();
    }
    function tag(x, y, text, line) {
      var w = g.measureText(text).width + 12, i = text.indexOf(' −'), j = i < 0 ? -1 : text.indexOf(' · ', i);
      g.fillStyle = 'rgba(10,10,12,0.84)'; g.fillRect(x - 6, y - 13, w, 19);
      g.strokeStyle = line; g.lineWidth = 1; g.strokeRect(x - 6 + 0.5, y - 13 + 0.5, w - 1, 18);
      g.fillStyle = COL.text;
      if (i < 0) { g.fillText(text, x, y); return; }
      var head = text.slice(0, i), loss = j < 0 ? text.slice(i) : text.slice(i, j), rest = j < 0 ? '' : text.slice(j), hw = g.measureText(head).width, lw = g.measureText(loss).width;
      g.fillText(head, x, y);
      g.fillStyle = '#ffd34d'; g.fillText(loss, x + hw, y);   // the loss in the kill card's gold
      if (rest) { g.fillStyle = COL.text; g.fillText(rest, x + hw + lw, y); }
    }
    /* the backdrop: black space, a soft warm light from the upper left, a cooler one low on the right, two faint
       veils of dust and a dark edge, painted once per size at half resolution (it is all soft) */
    function paintSky() {
      var c = doc.createElement('canvas'), w = Math.max(2, Math.ceil(W / 2)), h = Math.max(2, Math.ceil(H / 2)), x = c.getContext('2d'), M = Math.max(w, h);
      c.width = w; c.height = h;
      function glow(cx, cy, r, stops, sx, sy, turn) {
        x.save(); x.translate(cx, cy); if (turn) x.rotate(turn); x.scale(sx || 1, sy || 1);
        var gr = x.createRadialGradient(0, 0, 0, 0, 0, r);
        stops.forEach(function (st) { gr.addColorStop(st[0], st[1]); });
        x.fillStyle = gr; x.fillRect(-r, -r, 2 * r, 2 * r);
        x.restore();
      }
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
      glow(w * .2, h * .1, M * .95, [[0, 'rgba(62,57,52,.62)'], [.4, 'rgba(26,24,22,.4)'], [1, 'rgba(0,0,0,0)']]);
      glow(w * .9, h * 1.02, M * .65, [[0, 'rgba(30,34,41,.5)'], [1, 'rgba(0,0,0,0)']]);
      glow(w * .64, h * .3, M * .3, [[0, 'rgba(84,70,60,.13)'], [1, 'rgba(0,0,0,0)']], 2.4, .5, -.32);
      glow(w * .3, h * .72, M * .26, [[0, 'rgba(52,56,66,.1)'], [1, 'rgba(0,0,0,0)']], 2.1, .45, .22);
      glow(w / 2, h / 2, M * .78, [[0, 'rgba(0,0,0,0)'], [.55, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.72)']]);
      return c;
    }
    function drawStars() {
      var f = Math.min(W, H) * 0.95, cy = teams ? fcam.cy : H * 0.47;
      stars.forEach(function (s) {
        var c = teams ? camRot(fcam, s.d) : rot(s.d);   // the sky turns with whichever camera is in use
        if (c[2] <= 0.05) return;
        var x = W / 2 + c[0] * f / c[2] * 0.6, y = cy - c[1] * f / c[2] * 0.6;
        if (x < 0 || y < 0 || x > W || y > H) return;
        g.globalAlpha = s.b * 0.55; g.fillStyle = s.warm ? '#f2ece2' : '#dfe4ea'; g.fillRect(x, y, s.s, s.s);
      });
      g.globalAlpha = 1;
    }
    /* a shaded mesh: panels lit from the upper left, painted back to front. side: 0, 1 or null (anchor) */
    function mesh(m, P, f, u, r, sz, side, dead) {
      var cs = m.v.map(function (v) { return toCam(add(P, add(add(mul(f, v[0] * sz), mul(u, v[1] * sz)), mul(r, v[2] * sz)))); });
      var ps = cs.map(projC);
      if (ps.some(function (p) { return !p; })) return;
      var acc = side == null ? [206, 201, 192] : SIDE_RGB[side], tris = [];
      m.f.forEach(function (t) {
        var A = cs[t[0]], B = cs[t[1]], C = cs[t[2]], n = cross(sub(B, A), sub(C, A)), l = len(n);
        if (l < 1e-12) return;
        n = mul(n, 1 / l);
        if (dot(n, A) > 0) n = mul(n, -1);   // face the camera (the eye sits at the camera's origin)
        var lam = Math.max(0, dot(n, LIGHT)), rim = Math.pow(1 - Math.abs(n[2]), 3) * 0.35, sh = 0.22 + 0.7 * lam + rim, col;
        if (dead) col = [70 * sh + 20, 72 * sh + 20, 76 * sh + 22];
        else if (t[3] === 2) col = [150 + 90 * sh, 215 + 40 * sh, 255];
        else if (t[3] === 1) col = [acc[0] * (0.45 + 0.6 * sh), acc[1] * (0.45 + 0.6 * sh), acc[2] * (0.45 + 0.6 * sh)];
        else col = [(222 * 0.55 + acc[0] * 0.45) * sh + 18, (228 * 0.55 + acc[1] * 0.45) * sh + 18, (236 * 0.55 + acc[2] * 0.45) * sh + 18];   // the hull in its side's colour
        tris.push({ a: ps[t[0]], b: ps[t[1]], c: ps[t[2]], z: A[2] + B[2] + C[2], col: 'rgb(' + Math.min(255, col[0] | 0) + ',' + Math.min(255, col[1] | 0) + ',' + Math.min(255, col[2] | 0) + ')' });
      });
      tris.sort(function (p, q) { return q.z - p.z; });
      g.lineWidth = 0.6; g.lineJoin = 'round';
      tris.forEach(function (t) {
        g.beginPath(); g.moveTo(t.a.x, t.a.y); g.lineTo(t.b.x, t.b.y); g.lineTo(t.c.x, t.c.y); g.closePath();
        g.fillStyle = t.col; g.fill(); g.strokeStyle = t.col; g.stroke();
      });
    }
    function hullSize(x) { return shipSize * (SCALES[x.h] || 1); }
    // the costliest losses stand out a little: up to 12% bigger from 300M ISK to 30B
    function weight(x) { return x.isk > 3e8 ? 1 + 0.12 * Math.min(1, Math.log(x.isk / 3e8) / Math.log(100)) : 1; }
    var tmp = doc.createElement('canvas'), tg = tmp.getContext('2d');
    /* one cell of a ship's sprite sheet: washed in its side's colour with a glow of it around the hull,
       or dark grey once it is a wreck */
    // a ship's picture with its tint, outline and brightness, made once per type, angle, side and size step, then only
    // copied: the canvas filter and shadow are too slow to run for every ship in every frame (300 ships took 1.4 s a
    // frame without a graphics card)
    var baked = new Map(), BAKED_MAX = 400, PAD = 10;
    function bake(key, size, paint) {
      var c = baked.get(key);
      if (c) { baked.delete(key); baked.set(key, c); return c; }   // the ones in use stay the longest
      c = doc.createElement('canvas'); c.width = c.height = size;
      paint(c.getContext('2d'));
      baked.set(key, c);
      if (baked.size > BAKED_MAX) baked.delete(baked.keys().next().value);
      return c;
    }
    function drawSheet(it, cell, q, D, ang, side, dead) {
      var px = Math.max(32, Math.min(1024, Math.ceil(D * dpr / 32) * 32)), full = px + 2 * PAD;   // PAD: room for the outline
      var c = bake([it.id, cell.col, cell.row, side, dead ? 1 : 0, px].join(), full, function (b) { paintSheet(b, it, cell, px, side, dead); });
      var w = D * full / px;
      g.save();
      g.translate(q.x, q.y); g.rotate(ang);
      g.drawImage(c, -w / 2, -w / 2, w, w);
      g.restore();
    }
    function paintSheet(b, it, cell, px, side, dead) {
      var S = it.ix.size;
      if (tmp.width !== S) { tmp.width = S; tmp.height = S; }
      tg.globalCompositeOperation = 'source-over';
      tg.clearRect(0, 0, S, S);
      tg.drawImage(it.img, cell.col * S, cell.row * S, S, S, 0, 0, S, S);
      tg.globalCompositeOperation = 'source-atop';
      tg.fillStyle = dead ? 'rgba(44,47,52,0.74)' : 'rgba(' + SIDE_RGB[side].join(',') + ',0.24)';
      tg.fillRect(0, 0, S, S);
      if (!dead) {
        // a thin outline of the side's colour, then the hull itself brightened, without a blur over it
        b.shadowColor = 'rgba(' + SIDE_RGB[side].join(',') + ',0.9)'; b.shadowBlur = Math.max(2, Math.min(6, px / dpr * 0.03));
        b.drawImage(tmp, PAD, PAD, px, px);
        b.shadowColor = 'transparent'; b.shadowBlur = 0;
        b.filter = 'brightness(1.55) contrast(1.3) saturate(1.1)';
      }
      b.drawImage(tmp, PAD, PAD, px, px);
    }
    // the fixed-angle render, brightened (a wreck greyed) once per type
    function litRender(id, pic, dead) {
      return bake('render,' + id + ',' + (dead ? 1 : 0), 256, function (b) {
        b.filter = dead ? 'grayscale(1) brightness(0.62)' : 'brightness(1.35) contrast(1.2)';
        b.drawImage(pic, 0, 0, 256, 256);
      });
    }
    function shipLabel(x) {
      if (x.ship && a.isShip(x.ship)) return a.ship(x.ship);
      return x.shipName || a.t('r3.unknown') + (x.ship ? ' #' + x.ship : '');
    }
    function imageSize(x, q) {
      if (q.d) return q.d;
      var n = sc.actors.length, min = n > 48 ? 12 : n > 12 ? 24 : W < 640 ? 36 : n <= 6 ? 76 : 54;
      var max = n <= 6 ? 256 : n <= 12 ? 180 : n <= 48 ? 128 : 96;   // in a big fight a close-up is not a wall of cards
      return Math.min(W < 640 ? Math.min(max, 120) : max, Math.max(min, q.k * hullSize(x) * weight(x) * 5));
    }
    function drawShip(x, q) {
      if (teams && x._3d) { q.badgeSize = q.d; if (alive(x)) engineGlow(x, q); return; }   // drawn in 3D: its engines here
      var dead = !alive(x), side = x.side === 1 ? 1 : 0, sz = hullSize(x) * weight(x);
      var col = dead ? '#727a86' : side ? COL.s1 : COL.s0;
      var fade = dead ? 1 - 0.4 * smooth((now - x.dies) / (1800 * gk)) : 1;
      var px = q.k * sz * fade, it = classic && images[x.ship], pic = renders.images.get(x.ship);
      var d = imageSize(x, q) * fade;
      if (!teams && !dead && !q.moved && (sc.actors.length <= 48 || px >= 4 || x === track || (focus && focus.actor === x))) trail(x, side, px);
      var D = !teams && it && it.ok ? 3.8 * px / (it.ix.focal / it.ix.dist) : 0;
      if (D >= 14) {
        var f = facing(x), r = unit(cross(Math.abs(f[1]) > .999 ? [0,0,1] : [0,1,0], f)), u = cross(f, r);
        var c = toCam(x._w), cl = len(c) || 1, e = [-c[0] / cl, -c[1] / cl, -c[2] / cl];
        var cell = sheetCell(it.ix, e, rot(f), rot(r), rot(u));
        var tip = proj(add(x._w, mul(cell.up === 'f' ? f : u, sz)));
        var ang = tip ? Math.atan2(tip.y - (q.moved ? q.ry : q.y), tip.x - (q.moved ? q.rx : q.x)) + Math.PI / 2 : 0;
        drawSheet(it, cell, q, D, ang, side, dead);
        g.save(); g.translate(q.x, q.y);
        teamFrame(g, side, d, true, dead, sc.actors.length > 48);
        g.restore();
      } else {
        // The Image Server returns opaque square renders at a fixed angle.
        // Keep the full frame upright, including long noses and vertical hulls.
        g.save();
        g.translate(q.x, q.y);
        if (teams) {
          // on the battlefield the render's black square drops away (screen blend) so a unit reads as ships,
          // not a stack of cards; a soft dark shadow sits under each hull (no colour on the floor), a wreck goes grey
          if (!dead) {
            g.fillStyle = 'rgba(0,0,0,0.5)';
            g.beginPath(); g.ellipse(0, d * 0.3, d * 0.42, d * 0.13, 0, 0, Math.PI * 2); g.fill();
          }
          var fs = (classic && images[x.ship]) || fieldSheets[x.ship];
          if (fs && fs.ok && x._b) {
            // the model from the angle the field camera sees it, nose toward the enemy (a little turned per ship)
            var ff = fieldNose(x), fr = unit(cross([0, 1, 0], ff)), fu = cross(ff, fr);
            var fc = frot(sub(x._b, fcam.c)); fc[2] += fcam.dist;
            var fl = len(fc) || 1, cell = sheetCell(fs.ix, [-fc[0] / fl, -fc[1] / fl, -fc[2] / fl], frot(ff), frot(fr), frot(fu));
            var nose = fproj(add(x._b, mul(cell.up === 'f' ? ff : fu, x.f.u.s * 0.4)));
            var turn = nose ? Math.atan2(nose.y - q.y, nose.x - q.x) + Math.PI / 2 : 0;
            drawSheet(fs, cell, { x: 0, y: 0 }, d * 0.9 / (fs.ix.focal / fs.ix.dist), turn, side, dead);
          } else if (pic) {
            g.globalCompositeOperation = 'screen';
            g.drawImage(litRender(x.ship, pic, dead), -d / 2, -d / 2, d, d);
            g.globalCompositeOperation = 'source-over';
          } else {
            d = Math.min(18, d);
            g.fillStyle = dead ? '#5d646d' : col;
            g.beginPath(); g.arc(0, 0, d / 3, 0, Math.PI * 2); g.fill();
          }
        }
        else {
          if (dead) g.globalAlpha = 0.38;
          if (pic) {
            g.drawImage(pic, -d / 2, -d / 2, d, d);
          } else {
            d = Math.min(22, d);
            g.fillStyle = COL.bg1;
            g.beginPath(); g.arc(0, 0, d / 2, 0, Math.PI * 2); g.fill();
            g.fillStyle = COL.text; g.font = 'bold 11px system-ui'; g.textAlign = 'center'; g.fillText('?', 0, 4);
          }
        }
        if (!teams) teamFrame(g, side, d, !pic, dead, sc.actors.length > 48);
        if (!dead && (teams ? d >= 84 || x === track : !pic || d >= 36 || x === track)) {
          var name = shipLabel(x);
          g.textAlign = 'left'; g.font = '600 12px system-ui, sans-serif';
          if (teams && g.measureText(name).width > q.width - 16) {
            var short = name;
            while (short && g.measureText(short + '…').width > q.width - 16) short = short.slice(0, -1);
            name = short ? short + '…' : '';
          }
          if (name) tag(-g.measureText(name).width / 2, d / 2 + 15, name, col);
        }
        g.restore();
      }
      q.badgeSize = d;
      if (dead) return;
      var wp = warping(sc, x, now);
      if (!teams && wp) {   // a warp: a long white streak along the warp line
        var far = proj(add(x._w, mul(x.wd, sc.R * 0.9 * (wp < 0 ? 1 : -1))));
        if (far) {
          g.save(); g.globalCompositeOperation = 'lighter';
          var lg = g.createLinearGradient(q.x, q.y, far.x, far.y);
          lg.addColorStop(0, 'rgba(230,245,255,0.95)'); lg.addColorStop(1, 'rgba(120,190,255,0)');
          g.strokeStyle = lg; g.lineWidth = Math.max(2, px * 0.6); g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(far.x, far.y); g.stroke();
          g.restore();
        }
      }
      if (!x.real) { g.strokeStyle = 'rgba(255,255,255,0.14)'; g.setLineDash([2, 3]); g.lineWidth = 1; g.beginPath(); g.arc(q.x, q.y, Math.max(7, d * 0.73), 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
    }
    function trail(x, side, px) {
      var pts = [], d = 140 * gk;
      for (var j = 1; j <= 7; j++) { var p = posAt(sc, x, now - j * d); if (!p) break; var q = proj(p); if (!q) break; pts.push(q); }
      if (pts.length < 2) return;
      var q0 = proj(x._w), rgb = SIDE_RGB[side];
      g.save(); g.lineCap = 'round';
      var prev = q0;
      pts.forEach(function (q, j) {
        g.strokeStyle = 'rgba(' + rgb.join(',') + ',' + (0.5 * (1 - j / pts.length)) + ')';
        g.lineWidth = Math.max(1, Math.min(4, px * 0.35)) * (1 - j / pts.length * 0.7);
        g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(q.x, q.y); g.stroke();
        prev = q;
      });
      g.restore();
    }
    function bez(p0, p1, p2, t) { var u = 1 - t; return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y }; }
    function drawTies(wall) {
      g.save(); g.globalCompositeOperation = 'lighter';
      sc.ties.forEach(function (s) {
        if (now < s.t || now > s.end + 4000 * gk || !alive(s.from) || !alive(s.to)) return;
        var A = s.from._w && proj(s.from._w), B = s.to._w && proj(s.to._w);
        if (!A || !B) return;
        var col = COL[s.fx] || COL.scram, ph = wall / 140;
        if (s.fx === 'neut') {   // a wavering beam that drains
          g.strokeStyle = col; g.lineWidth = 1.4; g.globalAlpha = 0.55 + 0.3 * Math.sin(ph);
          g.beginPath();
          for (var k = 0; k <= 16; k++) {
            var p = k / 16, nx = -(B.y - A.y), ny = B.x - A.x, nl = Math.max(1, Math.hypot(nx, ny)), w = Math.sin(p * 14 - ph) * 3 * Math.sin(p * Math.PI);
            var X = A.x + (B.x - A.x) * p + nx / nl * w, Y = A.y + (B.y - A.y) * p + ny / nl * w;
            if (k) g.lineTo(X, Y); else g.moveTo(X, Y);
          }
          g.stroke();
        } else if (s.fx === 'jam') {
          g.strokeStyle = col; g.globalAlpha = 0.7; g.lineWidth = 1;
          for (var j = 0; j < 2; j++) { var rr = 6 + ((wall / 18 + j * 10) % 20); g.beginPath(); g.arc(B.x, B.y, rr, 0, Math.PI * 2); g.stroke(); }
        } else {   // tackle: a dashed tether and a ring on the tackled ship
          g.strokeStyle = col; g.globalAlpha = 0.75; g.lineWidth = 1.2; g.setLineDash([5, 4]); g.lineDashOffset = -wall / 40;
          g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); g.setLineDash([]);
          g.beginPath(); g.arc(B.x, B.y, 9, 0, Math.PI * 2); g.stroke();
        }
      });
      g.restore(); g.globalAlpha = 1;
    }
    // Original low-poly drone. Roll its vertices about the flight axis, then
    // draw the facets back to front. A pair of engine pods marks its heading.
    var droneMesh = [[13,0,0],[-8,-4,0],[-8,4,0],[-1,0,5],[-1,0,-4],
      [-10,-12,0],[4,-5,1],[-10,12,0],[4,5,1],[-6,-8,2],[-6,8,2]];
    var faces = [[0,1,3],[0,3,2],[1,2,3],[0,4,1],[0,2,4],[1,4,2],
      [1,5,9],[6,9,5],[6,1,9],[2,10,7],[8,7,10],[8,10,2]];
    function droneModel(q, yaw, bank, scale) {
      var cs = Math.cos(bank), sn = Math.sin(bank);
      var v = droneMesh.map(function (p) { return [p[0],p[1]*cs-p[2]*sn,p[1]*sn+p[2]*cs]; });
      g.save(); g.translate(q.x, q.y); g.rotate(yaw); g.scale(scale, scale);
      g.globalCompositeOperation = 'source-over'; g.lineWidth = .7;
      faces.map(function (f, index) {
        return { f:f, i:index, z:v[f[0]][2]+v[f[1]][2]+v[f[2]][2] };
      }).sort(function (a,b) { return a.z-b.z; }).forEach(function (face) {
        g.beginPath();
        face.f.forEach(function (id) { g.lineTo(v[id][0],v[id][1]); });
        g.closePath(); g.fillStyle = ['#d6e9f4','#62859d','#29455f'][face.i%3];
        g.fill(); g.strokeStyle = '#152f42'; g.stroke();
      });
      [5,7].forEach(function (id) {
        g.fillStyle = '#5cfcff'; g.fillRect(-12,v[id][1]-1,5,2);
        g.fillStyle = '#239eed'; g.fillRect(-17,v[id][1]-.6,5,1.2);
      });
      g.fillStyle = '#ffc666'; g.fillRect(4,-1,5,2); g.restore();
    }
    function flyby(A, B, p, seed) {
      var u = p < .55 ? smooth(p / .55) : 1 - smooth((p - .65) / .35);
      var dx = B.x-A.x, dy = B.y-A.y, length = Math.max(1, Math.hypot(dx,dy));
      var bend = (seed < .5 ? -1 : 1) * Math.min(length*.22,75) * Math.sin(p*2*Math.PI);
      var at = u * (1 - Math.min(.38, 48/length));
      return { x:A.x+dx*at-dy*bend/length, y:A.y+dy*at+dx*bend/length };
    }
    function drawFx(wall) {
      g.save(); g.globalCompositeOperation = 'lighter';
      fx = fx.filter(function (e) {
        var life = LIFE[e.s.kind], age = wall - e.born;
        if (age < 0) return true;
        if (age > life) return false;
        if (!e.s.from._w || !e.s.to._w) return false;
        var A = proj(e.s.from._w), B = proj(e.s.to._w);
        if (!A || !B) return true;
        var p = age / life, col = COL[e.s.kind];
        var jit = (e.seed - 0.5) * 10;
        B = { x: B.x + jit, y: B.y + (e.seed * 7 - 3.5), k: B.k };
        var vx = B.x - A.x, vy = B.y - A.y, span = Math.max(1, Math.abs(vx), Math.abs(vy));
        var start = Math.min(.35, imageSize(e.s.from, A) / (2 * span));
        var end = Math.min(.35, imageSize(e.s.to, B) / (2 * span));
        A = { x:A.x+vx*start, y:A.y+vy*start, k:A.k };
        B.x -= vx*end; B.y -= vy*end;
        if (!e.s.hit) { B.x -= vy/span*46; B.y += vx/span*46; }
        if (age < 90) hitFlash(A, col, .72 * (1 - age / 90), 6);
        // A grazing arc on the target, sized to the projected hull, never for a miss.
        var impact = IMPACT[e.s.kind];
        var phase = (p - impact) / (1 - impact);
        if (e.s.hit && phase > 0 && fx.length <= 80) {
          var bearing = Math.atan2(A.y - B.y, A.x - B.x), arc = .24 + phase * 1.23;
          var radius = Math.min(80, Math.max(5, B.k * hullSize(e.s.to) * 1.7)) * (1 + phase * .21);
          g.beginPath(); g.arc(B.x, B.y, radius, bearing - arc, bearing + arc);
          g.strokeStyle = '#57caff'; g.globalAlpha = .22 * (1 - phase); g.lineWidth = 5; g.stroke();
          g.strokeStyle = '#d8f6ff'; g.globalAlpha = .93 * (1 - phase); g.lineWidth = 1.2; g.stroke();
        }
        g.globalAlpha = 1;
        if (e.s.kind === 'laser') {
          var al = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
          g.strokeStyle = col; g.globalAlpha = al * 0.3; g.lineWidth = 6; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke();
          g.globalAlpha = al; g.lineWidth = 1.4; g.strokeStyle = '#fff6cf'; g.stroke();
          if (e.s.hit) hitFlash(B, col, al * 0.8, 6);
        } else if (e.s.kind === 'missile') {
          var c = { x: (A.x + B.x) / 2 + (e.seed - 0.5) * 110, y: (A.y + B.y) / 2 - 50 - e.seed * 60 };
          var travel = Math.min(1,p/impact), head = bez(A, c, B, travel);
          g.strokeStyle = 'rgba(200,200,210,0.35)'; g.lineWidth = 2.4; g.beginPath();   // smoke
          for (var k = 0; k <= 10; k++) { var q = bez(A, c, B, Math.max(0, travel - 0.35 + k * 0.035)); if (k) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
          g.stroke();
          g.strokeStyle = col; g.lineWidth = 1.2; g.globalAlpha = 0.8; g.stroke();
          g.globalAlpha = 1; hitFlash(head, col, 0.9, 4);
          if (travel < 1) {
            var tail = bez(A,c,B,Math.max(0,travel-.015));
            g.save(); g.translate(head.x,head.y); g.rotate(Math.atan2(head.y-tail.y,head.x-tail.x));
            g.globalCompositeOperation = 'source-over';
            g.fillStyle = '#ff892d'; g.beginPath(); g.moveTo(-22,0); g.lineTo(-5,-2); g.lineTo(-5,2); g.fill();
            g.fillStyle = '#e4efff'; g.beginPath(); g.moveTo(10,0); g.lineTo(4,-2); g.lineTo(-4,-2);
            g.lineTo(-8,-5); g.lineTo(-7,5); g.lineTo(-4,2); g.lineTo(4,2); g.fill();
            g.fillStyle = '#ed512d'; g.fillRect(2,-2,3,4); g.restore();
          } else if (e.s.hit) hitFlash(B,col,1-phase,24+phase*10);
        } else if (e.s.kind === 'drone') {
          var d = flyby(A,B,p,e.seed), next = flyby(A,B,p+.005,e.seed);
          var firing = p > .5 && p < .69;
          if (firing && Math.floor(p*35)%2) {
            g.strokeStyle = '#95faff'; g.lineWidth = 2; g.beginPath(); g.moveTo(d.x,d.y); g.lineTo(B.x,B.y); g.stroke();
            if (e.s.hit) hitFlash(B,col,.85,11);
          }
          g.globalAlpha = 1;
          var aim = firing ? B : next;
          if (fx.length < 70) droneModel(d, Math.atan2(aim.y-d.y,aim.x-d.x), Math.sin(p*9+e.seed)*.95, W<640 ? .64 : 1);
          else { g.fillStyle = col; g.fillRect(d.x-2,d.y-2,4,4); }
        } else if (e.s.kind === 'bomb') {
          var R = A.k * shipSize * (2 + p * 10);
          g.strokeStyle = col; g.globalAlpha = (1 - p) * 0.8; g.lineWidth = 2; g.beginPath(); g.arc(A.x, A.y, R, 0, Math.PI * 2); g.stroke();
          g.globalAlpha = (1 - p) * 0.15; g.fillStyle = col; g.fill();
        } else {   // projectile and hybrid turrets: fast tracers
          for (var m2 = 0; m2 < 3; m2++) {
            var pp = Math.min(1, p * 1.5 - m2 * 0.16);
            if (pp <= 0 || pp >= 1) continue;
            var hx = A.x + (B.x - A.x) * pp, hy = A.y + (B.y - A.y) * pp, tx = A.x + (B.x - A.x) * Math.max(0, pp - 0.1), ty = A.y + (B.y - A.y) * Math.max(0, pp - 0.1);
            g.strokeStyle = col; g.globalAlpha = 0.9; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx, hy); g.stroke();
            g.fillStyle = "#fff0cb"; g.fillRect(hx-2,hy-2,4,4);
          }
          if (p > 0.66 && e.s.hit) hitFlash(B, col, (1 - p) * 3, 6);
        }
        g.globalAlpha = 1;
        return true;
      });
      g.restore();
    }
    function hitFlash(B, col, al, r) {
      g.globalAlpha = Math.max(0, Math.min(1, al));
      var gr = g.createRadialGradient(B.x, B.y, 0, B.x, B.y, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(B.x, B.y, r, 0, Math.PI * 2); g.fill();
    }
    function drawBooms(wall) {
      g.save(); g.globalCompositeOperation = 'lighter';
      booms = booms.filter(function (b) {
        var age = wall - b.born, life = b.big ? 1900 : 800;
        if (age > life) return false;
        var q = proj(b.p);
        if (!q) return true;
        var p = age / life, base = Math.max(7, q.k * shipSize * (b.big ? 6 * ((SCALES[b.h] || 1) + 0.4) : 2.5));
        // A short hot core, then moving pockets of plasma. Bound glare even in tracking view.
        base = Math.min(base, Math.min(W, H) * .19);
        if (age < 240) {
          hitFlash(q, '#ffd995', .86 * (1 - age / 240), base * (.52 + age / 320));
          g.globalAlpha = 1;
        }
        if (b.big && p < .8 && booms.length <= 16) {
          for (var j = 0; j < 9; j++) {
            var angle = j * 2.4 + (b.s || 0), fade = p * 1.25, reach = base * Math.sqrt(fade) * (.5 + .24 * (j % 4));
            hitFlash({ x:q.x + reach * Math.cos(angle), y:q.y + reach * Math.sin(angle) * .74 },
              j % 3 ? '#ff7b30' : '#ffe5a0', .61 * (1 - fade), base * (.12 + .27 * fade));
          }
          g.globalAlpha = 1;
        }
        var gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, base * (0.4 + p));
        gr.addColorStop(0, 'rgba(255,255,240,' + (1 - p) + ')'); gr.addColorStop(0.35, 'rgba(255,170,80,' + (0.8 * (1 - p)) + ')'); gr.addColorStop(1, 'rgba(255,80,40,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, base * (0.4 + p), 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,200,140,' + (0.75 * (1 - p)) + ')'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(q.x, q.y, base * 2.6 * p, base * 2.6 * p * Math.max(0.3, Math.sin(cam.pitch)), 0, 0, Math.PI * 2); g.stroke();
        return true;
      });
      sparks = sparks.filter(function (s) {
        var age = wall - s.born;
        if (age > s.life) return false;
        var p1 = offset(s.p, mul(s.d, s.v * age)), p0 = offset(s.p, mul(s.d, s.v * Math.max(0, age - 90)));
        if (!p1 || !p0) return true;
        g.strokeStyle = 'rgba(255,' + (190 + (s.life - age) / s.life * 60 | 0) + ',140,' + (1 - age / s.life) + ')'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
        return true;
      });
      pods = pods.filter(function (o2) {   // the capsule ejects, then warps off
        var age = wall - o2.born;
        if (age > 2200) return false;
        var dd = age < 1300 ? age * span * 0.00005 : 1300 * span * 0.00005 + Math.pow((age - 1300) / 900, 3) * sc.R * 2;
        var q = offset(o2.p, mul(o2.d, dd));
        if (!q) return true;
        hitFlash(q, '#bfe6ff', age < 1300 ? 0.8 : 1 - (age - 1300) / 900, 4);
        return true;
      });
      g.restore(); g.globalAlpha = 1;
    }
    function drawLabels(wall) {
      g.save(); g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'left';
      labels = labels.filter(function (l) {
        var age = wall - l.born;
        if (age > 6500) return false;
        var q = proj(l.p);
        if (!q) return true;
        g.globalAlpha = age < 300 ? age / 300 : age > 5700 ? (6500 - age) / 800 : 1;
        g.strokeStyle = l.s === 1 ? COL.s1 : COL.s0; g.lineWidth = 1;
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + 18, q.y - 22); g.stroke();
        tag(q.x + 22, q.y - 24, l.text, l.s === 1 ? COL.s1 : COL.s0);
        return true;
      });
      g.restore();
    }
    // the close-up: lock brackets on the ship about to die, dashed lines to who is shooting it, a range ring
    function drawFocus(k, wall) {
      var x = k.actor;
      if (!x || !x._w || !alive(x)) return;
      var q = proj(x._w);
      if (!q) return;
      var shooters = (k.by || []).map(function (c) {
        for (var i = 0; i < sc.actors.length; i++) { var y = sc.actors[i]; if (y.c === c && y !== x && y._w && alive(y)) return y; }
        return null;
      }).filter(Boolean).slice(0, 8);
      g.save();
      if (shooters.length) {
        var ds = shooters.map(function (y) { return len(sub(y._w, x._w)); }).sort(function (u, v) { return u - v; }), rr = ds[Math.floor(ds.length / 2)];
        g.globalCompositeOperation = 'lighter';
        ringAt(x._w, rr, 0.12, 7);
        var front = ringAt(x._w, rr, 0.75, 1.3);
        g.globalCompositeOperation = 'source-over';
        if (front) { g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(' + COL.grid + ',1)'; g.fillText(fmtKm(rr) + ' km', front.x, front.y + 15); }
        g.setLineDash([4, 6]); g.lineWidth = 1;
        shooters.forEach(function (y) {
          var p = proj(y._w);
          if (!p) return;
          g.strokeStyle = 'rgba(' + SIDE_RGB[y.side === 1 ? 1 : 0].join(',') + ',0.45)';
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
        });
        g.setLineDash([]);
      }
      var lock = Math.min(1, (wall - focusSince) / 600), b = Math.max(14, imageSize(x, q) / 2 + 5) * (1.8 - 0.8 * lock), c = b * 0.4;
      g.strokeStyle = COL.lock; g.lineWidth = 2; g.globalAlpha = 0.5 + 0.5 * lock;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) {
        g.beginPath(); g.moveTo(q.x + s[0] * b, q.y + s[1] * (b - c)); g.lineTo(q.x + s[0] * b, q.y + s[1] * b); g.lineTo(q.x + s[0] * (b - c), q.y + s[1] * b); g.stroke();
      });
      g.globalAlpha = 1; g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'left';
      var title = a.t('r3.lock') + ' · ' + shipLabel(x) + ' · ' + (a.name(x.c) || '?');
      var width = g.measureText(title).width;
      var left = q.x + b + 8;
      if (left + width + 8 > W) left = q.x - b - width - 8;
      tag(Math.max(8, left), Math.max(15, q.y - b + (left < 8 ? -9 : 4)), title, COL.lock);
      g.restore();
    }
    function director(dt, wall) {
      var k = findFocus();
      if (k !== focus) { focus = k; focusSince = wall; }
      if (track && track._w) { cam.c = track._w.slice(); return; }
      if (!cam.auto) return;
      var gc, gd, gp, yr;
      if (k && k.actor && k.actor._w) {
        gc = k.actor._w; gd = Math.max(span * 0.22, hullSize(k.actor) * 18); gp = 0.28; yr = 0;
      } else {
        var on = sc.actors.filter(function (x) { return x._w && alive(x); }), sum = [0, 0, 0];
        on.forEach(function (x) { sum = add(sum, x._w); });
        gc = on.length ? mul(sum, 1 / on.length) : mid;
        var rad = on.reduce(function (m, x) { return Math.max(m, len(sub(x._w, gc))); }, span * 0.3);
        gd = Math.max(span * 0.9, Math.min(span * 2.4, rad * 2.6)); gp = 0.5; yr = 0;
      }
      var e1 = 1 - Math.exp(-dt / 700), e2 = 1 - Math.exp(-dt / 1100);
      cam.c = lerp(cam.c, gc, e1);
      cam.dist += (gd - cam.dist) * e2;
      cam.pitch += (gp - cam.pitch) * e2;
      cam.yaw += dt * yr;
    }
    // the top view: straight down on the ships still flying, framed to fit them
    function topView(dt) {
      var on = sc.actors.filter(function (x) { return x._w && alive(x); }), sum = [0, 0, 0];
      on.forEach(function (x) { sum = add(sum, x._w); });
      var gc = on.length ? mul(sum, 1 / on.length) : mid;
      var rad = on.reduce(function (m, x) { return Math.max(m, len(sub(x._w, gc))); }, span * 0.3);
      var e = 1 - Math.exp(-dt / 450);
      cam.c = lerp(cam.c, gc, e);
      cam.pitch += (TOP - cam.pitch) * e;
      if (!cam.zoomed) cam.dist += (Math.max(span * 0.8, rad * 2.8) - cam.dist) * e;
    }
    function wake() {
      if (!closed && !raf && !doc.hidden) raf = win.requestAnimationFrame(frame);
    }
    function visibility() {
      last = 0;
      if (doc.hidden) { if (raf) win.cancelAnimationFrame(raf); raf = 0; }
      else wake();
    }
    // CCP's pictures in place of the 3D hulls
    function setClassic(on) {
      classic = on; box.querySelector('[data-k="hulls"]').setAttribute('aria-pressed', String(classic));
      releaseSheets(images); images = {};
      var batch = images;
      if (classic) loadSheets(renders.ids, wake, batch,
        function () { return !closed && classic && images === batch; });
    }
    // too slow for the 3D hulls: fewer pixels first, then the pictures. A viewer who pressed the button keeps their choice.
    var tooSlow = pacer(), picked = false;
    function ease(gap) {
      if (picked || !tooSlow(gap)) return;
      if (glScale === 1) { glScale = 0.6; size(); return; }
      setClassic(true);
      sayEl.textContent = a.t('r3.slow');
    }
    function frame(wall) {
      raf = 0;
      if (closed || doc.hidden) return;
      var gap = last ? wall - last : 0, dt = Math.min(100, gap);
      if (playing && dt > 0 && dt < Math.max(sc.actors.length > 90 ? 30 : 15, o.fps ? 1000 / o.fps - 3 : 0)) { wake(); return; }
      last = wall;
      overFoot();
      if (playing) fxTime += dt;
      step(dt, wall);
      sc.actors.forEach(function (x) { x._w = posAt(sc, x, now); });
      director(dt, wall);
      if (cam.top) topView(dt);
      if (playing && !glc.hidden) ease(gap);   // glc shows when the frame before drew hulls
      var three = teams && !classic && hl && hl.size() > 0;
      under.hidden = glc.hidden = !three;
      g = three ? gb : gf;   // with hulls in 3D the sky and the ground go under them, the rest over them
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!sky) sky = paintSky();
      g.drawImage(sky, 0, 0, W, H);
      drawStars();
      if (teams) teamLayout(dt, wall); else drawGrid();
      var list = [];
      spot.clear();   // the real places first; spread() then moves the pictures that cover one another
      sc.actors.forEach(function (x) { if (x._w) { var q = proj(x._w); if (q) list.push({ x: x, q: q }); } });
      list = list.filter(function (item) {
        var p=item.q, d=Math.max(imageSize(item.x, p) / 2, p.k*hullSize(item.x)*4)+20;
        return p.x>=-d && p.y>=-d && p.x<=W+d && p.y<=H+d;
      });
      list.sort(function (u, v) { return v.q.z - u.q.z; });
      spread(list, dt);
      if (three) {
        // a type whose hull has not come is still its render, on the ground layer where its black square screens away
        list.forEach(function (o2) { if (!o2.x._3d) drawShip(o2.x, o2.q); });
        drawHulls();
        g = gf; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      }
      if (!teams) drawTethers(list);
      drawTies(wall);
      if (teams) drawFx(fxTime);
      list.forEach(function (o2) { if (!three || o2.x._3d) drawShip(o2.x, o2.q); });
      if (!teams) drawFx(fxTime);
      drawBooms(wall);
      if (focus) drawFocus(focus, wall);
      if (teams) drawBanners();
      list.forEach(function (item) {
        var q = item.q;
        g.save(); g.translate(q.x, q.y);
        if (teams && q.badgeSize < 56) teamPip(g, item.x.side === 1 ? 1 : 0, q.badgeSize, !alive(item.x));
        else teamBadge(g, item.x.side === 1 ? 1 : 0, q.badgeSize, !alive(item.x), logoOf(item.x));
        g.restore();
      });
      drawLabels(wall);
      if (cardUntil && wall > cardUntil) { card.hidden = true; cardUntil = 0; }
      seek.value = String(Math.round((now - T0) / gameLen * 1000));
      var at = a.clock(now);
      clockEl.textContent = at + (fast && playing ? ' »' : '');
      if (seek.getAttribute('aria-valuetext') !== at) seek.setAttribute('aria-valuetext', at);
      if (playing) wake(); else last = 0;
    }
    function label() { playBtn.textContent = a.t(playing ? 'rp.pause' : now >= T1 ? 'r3.again' : 'r3.play'); showResume(); }
    function camLabel() { teamBtn.setAttribute('aria-pressed', String(teams)); camBtn.setAttribute('aria-pressed', !teams && cam.auto ? 'true' : 'false'); topBtn.setAttribute('aria-pressed', cam.top ? 'true' : 'false'); viewBtn.hidden = !(teams && fcam.moved); showResume(); }
    // after a drag, a zoom or a pause the scene keeps still: one press plays on with the camera following again
    function showResume() { resumeBtn.hidden = playing && (teams || cam.auto || cam.top); }
    function resume() {
      last = 0;
      if (now >= T1) reset(T0);
      track = null; cam.auto = true; cam.top = false; cam.zoomed = false; cam.touched = 0;
      playing = true; label(); camLabel();
    }
    function hand() { cam.auto = false; teams = false; wake(); cam.touched = performance.now(); camLabel(); }   // the viewer took the camera: it stays theirs
    function close() {
      closed = true;
      if (raf) win.cancelAnimationFrame(raf);
      doc.removeEventListener('visibilitychange', visibility);
      renders.close(); releaseSheets(images); images = {}; releaseSheets(fieldSheets); fieldSheets = {}; baked.clear();
      if (hullStop) hullStop.abort();
      if (logoStop) logoStop.abort();
      logos.clear();
      if (hl) { hl.close(); hl = null; }
      win.removeEventListener('resize', size);
      doc.removeEventListener('keydown', key, true);
      box.remove();
      if (back && back.focus) back.focus();
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === ' ' && e.target === doc.body) { e.preventDefault(); toggle(); }
      else if (e.key === 'Tab') {   // the page behind stays out of reach while the replay is open
        var all = [].filter.call(box.querySelectorAll('button, input, select'), function (x) { return x.offsetParent !== null; }), i = all.indexOf(doc.activeElement);
        if (i < 0 || i === (e.shiftKey ? 0 : all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.altKey && !e.ctrlKey && !e.metaKey && !/^(INPUT|SELECT)$/.test(e.target.tagName)) {
        e.preventDefault(); jump(e.key === 'ArrowLeft' ? -1 : 1);
      }
    }
    // play the kill before or after this moment
    function jump(dir) {
      var at = killStart(sc.kills, T0, now, dir, 900 * gk, 1500 * gk);
      if (at == null) return;
      track = null; reset(at); playing = true; last = 0; label(); wake();
    }
    function toggle() {
      if (now >= T1) { track = null; reset(T0); }
      playing = !playing; last = 0; label(); wake();
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]');
      if (!b) return;
      wake();
      if (b.dataset.k === 'teams') {
        teams = !teams; track = null; cam.top = false; camLabel(); return;
      }
      if (b.dataset.k === 'view') { fieldReset(); return; }
      // classic images keep the view the viewer is in (on the battlefield: CCP's pictures in place of the 3D hulls)
      if (b.dataset.k === 'cam' || b.dataset.k === 'top') {
        if (teams) cam.auto = false;
        teams = false; camLabel();
      }
      if (b.dataset.k === 'hulls') { picked = true; setClassic(!classic); } else if (b.dataset.k === 'close') close();
      else if (b.dataset.k === 'play') toggle();
      else if (b.dataset.k === 'resume') resume();
      else if (b.dataset.k === 'prev' || b.dataset.k === 'next') jump(b.dataset.k === 'prev' ? -1 : 1);
      else if (b.dataset.k === 'again') { track = null; reset(T0); playing = true; last = 0; label(); }
      else if (b.dataset.k === 'cam') { track = null; cam.auto = !cam.auto; cam.top = false; cam.touched = 0; camLabel(); }
      else if (b.dataset.k === 'top') { cam.top = !cam.top; cam.auto = false; track = null; cam.zoomed = false; if (!cam.top) cam.pitch = 0.55; camLabel(); }
    });
    seek.addEventListener('input', function () { wake(); reset(T0 + +seek.value / 1000 * gameLen); label(); });
    speedSel.addEventListener('change', function () { speed = +speedSel.value || 1; });
    // drag to turn, wheel to zoom: on the battlefield it turns the field and stays there; in the spatial view the
    // viewer takes the camera for a while
    var drag = null, held = new Map(), pinch = 0;   // held: every finger or button down on the view
    function zoom(f) {
      cam.dist = Math.max(track ? hullSize(track) * 6 : span * 0.15, Math.min(span * 8, cam.dist * f));
      cam.zoomed = true; hand();
    }
    function apart() { var p = Array.from(held.values()); return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
    cv.addEventListener('pointerdown', function (e) {
      held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      tip.hidden = true;
      drag = held.size === 1 ? { x: e.clientX, y: e.clientY, moved: 0 } : null;
      pinch = held.size === 2 ? apart() : 0;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', function (e) {
      if (held.has(e.pointerId)) held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (held.size > 1) {   // two fingers: closer together or further apart zooms
        if (held.size === 2 && pinch) {
          var to = Math.max(10, apart()), f = Math.max(0.5, Math.min(2, pinch / to));
          pinch = to;
          if (teams) fieldZoom(f); else zoom(f);
        }
        return;
      }
      if (drag) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y, moved = drag.moved + Math.abs(dx) + Math.abs(dy);
        if (moved > 3 && teams) fieldTurn(dx, dy);
        else if (moved > 3) {
          hand();
          cam.yaw += dx * 0.006;
          if (Math.abs(dy) > 0) { cam.top = false; camLabel(); cam.pitch = Math.max(0.05, Math.min(TOP, cam.pitch + dy * 0.005)); }
        }
        drag = { x: e.clientX, y: e.clientY, moved: moved }; tip.hidden = true;
        return;
      }
      hover(e);
    });
    function letGo(e) {
      var tap = drag && drag.moved <= 3 && held.size === 1 && e.type === 'pointerup' && e.pointerType === 'touch';
      held.delete(e.pointerId); pinch = 0;
      // the finger still down goes on turning from where it is; it has moved, so lifting it is no tap
      var rest = held.size === 1 ? held.values().next().value : null;
      drag = rest ? { x: rest.x, y: rest.y, moved: 4 } : null;
      if (tap) hover(e);   // a finger cannot hover: a tap tells what a ship is
    }
    cv.addEventListener('pointerup', letGo);
    cv.addEventListener('pointercancel', letGo);
    cv.addEventListener('pointerleave', function (e) { letGo(e); if (e.pointerType !== 'touch') tip.hidden = true; });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      if (teams) { fieldZoom(e.deltaY > 0 ? 1.1 : 0.9); return; }
      zoom(e.deltaY > 0 ? 1.1 : 0.9);
    }, { passive: false });
    // The full projected thumbnail is a target, even when zoomed in.
    function shipAt(mx, my, radius) {
      var best = null, nearest = Infinity;
      sc.actors.forEach(function (x) {
        var q = x._w && proj(x._w);
        if (!q) return;
        var dx = q.x - mx, dy = q.y - my, dist = dx * dx + dy * dy;
        var half = renders.images.has(x.ship) ? imageSize(x, q) / 2 : 0;
        if (dist < nearest && (dist < radius * radius || Math.max(Math.abs(dx), Math.abs(dy)) <= half)) {
          nearest = dist; best = x;
        }
      });
      return best;
    }
    function hover(e) {
      var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, best = shipAt(mx, my, 14);
      var u = !best && teams ? bannerHit(mx, my) : null;
      if (u) {   // a unit's banner: every ship type in it, still flying / all
        var fl = flyingOf(u);
        tip.textContent = (u.types || typesOf(u.members)).map(function (t) { return typeName(t[0], u) + '  ' + (fl.by[t[0]] || 0) + ' / ' + t[1]; }).join('\n');
      }
      if (u) { tip.style.left = Math.min(W - 260, mx + 14) + 'px'; tip.style.top = (my + 14) + 'px'; tip.hidden = false; return; }
      if (!best) { tip.hidden = true; return; }
      var ship = shipLabel(best), tk = (best.al || best.co) && a.tick ? a.tick(best) : '';
      tip.textContent = (a.name(best.c) || '?') + (tk ? ' [' + tk + ']' : '') + ' · ' + ship + (best.role ? ' · ' + a.t('r3.w.' + best.role) + (best.weapon ? ' #' + best.weapon : '') + (best.estimate && best.role !== 'drone' ? ' · ' + a.t('r3.estimated') + ' ≈' + best.estimate + ' km' : '') : '') + (best.dies ? ' · ' + a.t('r3.diedAt', a.clock(best.dies)) : '');
      tip.style.left = Math.min(W - 260, mx + 14) + 'px'; tip.style.top = (my + 14) + 'px';
      tip.hidden = false;
    }
    cv.addEventListener('dblclick', function (e) {
      var rect = cv.getBoundingClientRect(), best = shipAt(e.clientX - rect.left, e.clientY - rect.top, 24);
      if (!best) { if (teams && fcam.moved) fieldReset(); return; }   // on empty ground: the field as it was framed
      track = best; cam.top = false; cam.c = best._w.slice(); cam.dist = hullSize(best) * 10; hand();
    });
    win.addEventListener('resize', size);
    doc.addEventListener('visibilitychange', visibility);
    doc.addEventListener('keydown', key, true);
    reset(T0); label(); camLabel();
    raf = win.requestAnimationFrame(frame);
    playBtn.focus();
    return { close: close };
  }

  return { pacer: pacer, SLOW_MS: SLOW_MS, SLOW_RUN: SLOW_RUN, killMarks: killMarks, killStart: killStart, SIDE: [COL.s0, COL.s1], spreadOut: spreadOut, typesOf: typesOf, camProject: camProject, camMatrix: camMatrix, unpackHull: unpackHull, hullLayer: hullLayer, formation: formation, fieldPos: fieldPos, teamFrame: teamFrame, teamBadge: teamBadge, teamPip: teamPip, loadRenders: loadRenders, weaponKind: weaponKind, scene: scene, posAt: posAt, hullClass: hullClass, sheetCell: sheetCell, open: open };
});
