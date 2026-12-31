// Validate existing wcmap values independently. Loading a preset must not
// replace routes, characters, alert preferences or unrelated map settings.
(function (root) {
  'use strict';
  var MODES = ['sec', 'sov', 'coal', 'rat', 'k7', 'k90', 'h', 'et', 'fw', 'bm'];
  var UI_LAYERS = ['gatecamp', 'kills', 'thera', 'turnur', 'chain', 'camp', 'inc', 'station', 'poch'], UI_CARDS = ['measure', 'jump', 'live', 'follow', 'bm', 'intel', 'agents', 'wh', 'fw', 'pvp', 'legend'];
  var LAYER_DEFAULT = { turnur: true, thera: true, chain: true, poch: false, camp: false, inc: false, gatecamp: true, kills: true, station: false, agents: false, assets: false };
  var SECTORS = ['high', 'low', 'null', 'pochven'];   // security filter of the map; the ones turned off are kept in wcmap:secOff
  var SIMPLE_ON = ['mode:sec', 'mode:sov', 'card:measure', 'card:legend'];   // the "Simple" preset keeps only these
  var NET_UI = { 'layer:gatecamp': 1, 'layer:kills': 1, 'card:intel': 1, 'card:live': 1, 'card:follow': 1 };   // need ESI and zKillboard
  // Pirate faction of the belts and combat sites of each region (NPC rats), by region id. Source: evemaps.dotlan.net/region,
  // 2026-12-30. Pochven, Yasna Zakh and Exordium have none. Order: how the legend lists them.
  var RATS = [
    { id: 500011, c: 'angel', r: [10000005, 10000006, 10000007, 10000008, 10000009, 10000011, 10000012, 10000025, 10000028, 10000030, 10000031, 10000042, 10000056, 10000061, 10000062] },
    { id: 500010, c: 'guristas', r: [10000002, 10000003, 10000010, 10000015, 10000016, 10000023, 10000029, 10000033, 10000035, 10000045, 10000055, 10000069] },
    { id: 500012, c: 'blood', r: [10000038, 10000049, 10000050, 10000052, 10000054, 10000060, 10000063, 10000065, 10000067] },
    { id: 500019, c: 'sansha', r: [10000001, 10000014, 10000020, 10000022, 10000036, 10000039, 10000043, 10000047, 10000059] },
    { id: 500020, c: 'serpentis', r: [10000032, 10000037, 10000041, 10000044, 10000046, 10000048, 10000051, 10000057, 10000058, 10000064, 10000068] },
    { id: 500025, c: 'drones', r: [10000013, 10000018, 10000021, 10000027, 10000034, 10000040, 10000053, 10000066] }
  ];
  var RAT_OF = {};
  RATS.forEach(function (f) { f.r.forEach(function (r) { RAT_OF[r] = f; }); });
  function ratOf(region) { return RAT_OF[region] || null; }
  // the factions picked in the legend; none picked shows them all
  function ratPicks(raw) {
    return new Set((Array.isArray(raw) ? raw : []).filter(function (id) { return RATS.some(function (f) { return f.id === id; }); }));
  }
  function uiKeys() { return MODES.map(function (m) { return 'mode:' + m; }).concat(UI_LAYERS.map(function (l) { return 'layer:' + l; }), UI_CARDS.map(function (c) { return 'card:' + c; })); }
  var ROLES = {
    haul: 'mode:sec mode:h mode:fw layer:gatecamp layer:kills layer:thera layer:turnur layer:chain layer:station card:follow card:wh',
    pvp: 'mode:sec mode:sov mode:coal mode:h mode:et mode:k7 mode:k90 mode:fw layer:gatecamp layer:kills layer:camp layer:inc layer:station card:live card:follow card:intel card:fw card:pvp',
    capital: 'mode:sec mode:sov mode:coal mode:k7 mode:fw layer:gatecamp layer:kills layer:camp layer:station card:jump card:follow card:intel',
    wormhole: 'mode:sec mode:k7 mode:h layer:gatecamp layer:kills layer:chain layer:thera layer:turnur layer:poch card:wh card:intel card:live',
    industry: 'mode:sec mode:sov mode:k90 mode:et layer:gatecamp layer:inc layer:station card:agents card:jump',
    trade: 'mode:sec mode:h layer:gatecamp layer:kills layer:thera layer:turnur layer:station card:follow'
  };
  function presetHidden(p) {
    if (p === 'all') return [];
    if (p !== 'simple' && !Object.prototype.hasOwnProperty.call(ROLES, p)) return null;
    var on = p === 'simple' ? SIMPLE_ON : ROLES[p].split(' ').concat(['mode:bm', 'card:measure', 'card:legend', 'card:bm']);
    return uiKeys().filter(function (k) { return on.indexOf(k) < 0; });
  }
  function uiPreset(uiOff) {
    if (!uiOff.size) return 'all';
    return ['simple'].concat(Object.keys(ROLES)).find(function (p) {
      var off = presetHidden(p);
      return off.length === uiOff.size && off.every(function (k) { return uiOff.has(k); });
    }) || '';
  }
  function liveSkip(uiOff, whRoute, avoidIns) {
    var routeWh = whRoute && !uiOff.has('card:measure');
    return { fw: uiOff.has('mode:fw'), ins: uiOff.has('mode:fw') && !avoidIns, coal: uiOff.has('mode:coal') && uiOff.has('mode:sov'),
      scout: uiOff.has('layer:thera') && uiOff.has('layer:turnur') && uiOff.has('card:wh') && !routeWh,
      inc: uiOff.has('card:fw') && uiOff.has('layer:inc') };
  }
  function firstMode(uiOff) { return MODES.filter(function (m) { return !uiOff.has('mode:' + m); })[0] || 'sov'; }

  function toggle(off, key, on) {
    if (uiKeys().indexOf(key) < 0 || on === !off.has(key)) return false;
    if (!on && key.indexOf('mode:') === 0 && !MODES.some(function (m) {
      return key !== 'mode:' + m && !off.has('mode:' + m);
    })) return false;
    if (on) off.delete(key); else off.add(key);
    return true;
  }
  // switch one kind of space on or off; the last one stays on, so the map never goes dark as a whole
  function sector(off, key) {
    if (SECTORS.indexOf(key) < 0) return false;
    if (off.has(key)) { off.delete(key); return true; }
    if (off.size >= SECTORS.length - 1) return false;
    off.add(key);
    return true;
  }
  function sectors(raw) {
    var off = new Set();
    (Array.isArray(raw) ? raw : []).forEach(function (k) { if (!off.has(k)) sector(off, k); });
    return off;
  }
  function flags(defaults, raw) {
    var result = Object.assign({}, defaults);
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) Object.keys(defaults).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(raw, k) && typeof raw[k] === 'boolean') result[k] = raw[k];
    });
    return result;
  }
  function restore(load, ships) {
    function pick(key, choices, fallback) {
      var value = load(key, fallback);
      return choices.indexOf(value) >= 0 ? value : fallback;
    }
    var keys = uiKeys(), hidden = load('hideUi', []);
    var off = new Set((Array.isArray(hidden) ? hidden : []).filter(function (k) { return keys.indexOf(k) >= 0; }));
    if (MODES.every(function (m) { return off.has('mode:' + m); })) off.delete('mode:sov');
    var mode = pick('mode', MODES, 'sov'), dense = load('dense', false) === true;
    var layers = flags(LAYER_DEFAULT, load('layers', {}));
    UI_LAYERS.forEach(function (l) { if (off.has('layer:' + l)) layers[l] = false; });
    var dock = load('dock', []), coal = load('dockCoal', '');
    return {
      off: off, dense: dense, folded: pick('menuFold', [true, false], dense),
      map: {
        mode: off.has('mode:' + mode) ? firstMode(off) : mode,
        et: pick('et', Array.from({ length: 24 }, function (_, i) { return i; }), new Date().getUTCHours()),
        hour: pick('hour', ['ship', 'npc', 'jump', 'crab'], 'ship'),
        ship: pick('ship', ships.map(function (s) { return s.id; }), 'cap'),
        jdc: pick('jdc', [0, 1, 2, 3, 4, 5], 5),
        whSize: pick('whSize', [0, 1, 2, 3, 4], 0),
        whRoute: pick('whRoute', [true, false], true),
        secOff: sectors(load('secOff', [])),
        ratOnly: ratPicks(load('ratOnly', [])),
        layers: layers, show: flags({ short: true, safe: true }, load('show', {})),
        dock: new Set((Array.isArray(dock) ? dock : []).filter(function (id) { return Number.isSafeInteger(id) && id > 0; })),
        dockCoal: typeof coal === 'string' ? coal : ''
      }
    };
  }
  var api = { modes: MODES, layers: UI_LAYERS, cards: UI_CARDS, defaults: LAYER_DEFAULT, net: NET_UI,
    roles: Object.keys(ROLES), restore: restore, toggle: toggle, firstMode: firstMode, sectors: SECTORS, sector: sector, skip: liveSkip,
    preset: presetHidden, identify: uiPreset, rats: RATS, ratOf: ratOf, ratPicks: ratPicks };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WCMapSettings = api;
})(this);
