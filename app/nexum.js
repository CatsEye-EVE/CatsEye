// Read-only Nexum map backups. Never hand the imported graph to the shared chain.
(function (root) {
  'use strict';
  const LIMIT = 8 * 1024 * 1024, HOUR = 3600000;
  function check(ok) { if (!ok) throw new Error('Invalid Nexum map'); }
  function time(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s)) return NaN;
    const n = Date.parse(s);
    return Number.isFinite(n) && new Date(n).toISOString() === s.replace(/(T\d+:\d+:\d+)Z$/, '$1.000Z') ? n : NaN;
  }
  function key(s) { return typeof s === 'string' && /^[\w-]{1,80}$/.test(s); }
  function index(rows, max) {
    check(Array.isArray(rows) && rows.length <= max);
    const out = new Map();
    for (const r of rows) {
      check(r && key(r.id) && !out.has(r.id));
      out.set(r.id, r);
    }
    return out;
  }
  function parse(text, systems, wh, chain, now) {
    check(typeof text === 'string' && text.length <= LIMIT);
    const file = JSON.parse(text);
    check(file && file.format === 'nexum-map' && file.version === 2);
    const at = time(file.exportedAt);
    check(at > 0 && at <= now + 60000);
    const nodes = index(file.systems, 500), edges = index(file.connections, 2000);
    const sigs = index(file.signatures === undefined ? [] : file.signatures, 20000);
    check(nodes.size && edges.size);
    const names = new Map(systems.map(s => [s.id, s.en]));
    for (const [id, name] of wh.s) names.set(31000000 + id, typeof name === 'string' ? name : name[1]);
    const types = new Map(wh.w.map(w => [w[0], w])), seen = new Set();
    function resolve(node) {
      if (!node || !Number.isSafeInteger(node.eveSystemId)) return null;
      const id = node.eveSystemId;
      if (!names.has(id) || node.name !== names.get(id)) return null;
      return id;
    }
    for (const node of nodes.values()) {
      const id = resolve(node);
      if (id) { check(!seen.has(id)); seen.add(id); }
    }
    const sizes = new Map([['small',0], ['medium',1], ['large',2], ['xl',4]]);
    const links = [];
    for (const e of edges.values()) {
      const a = resolve(nodes.get(e.sourceId)), b = resolve(nodes.get(e.targetId));
      const type = typeof e.type === 'string' && types.get(e.type.toUpperCase());
      // Nexum leaves the lifetime blank until someone overrides it and counts it from
      // createdAt and the type's lifetime instead (web/src/utils/whLifetime.ts).
      const set = time(e.lifetimeExpiresAt), end = Number.isFinite(set) ? set : Infinity, born = time(e.createdAt);
      const z = type && sizes.has(e.size) ? Math.min(sizes.get(e.size), chain.sizeOf(type[4])) : -1;
      const expiry = Math.min(end, born + (type ? type[2] : 0) * HOUR);
      // Keep a four-hour safety margin before the known lifetime limit.
      const until = Math.min(at + 4 * HOUR, expiry - 4 * HOUR);
      function status() {
        if (!a || !b || a === b || !key(e.sourceId) || !key(e.targetId)) return 'mapping';
        if (e.broken === true || e.brokenAt != null || e.timeStatus === 'expired' || end <= now) return 'closed';
        if (['gate', 'jumpgate', 'cyno'].includes(e.connectionType)) return 'gate';
        if (e.connectionType !== 'standard' || e.broken !== false) return 'unknown';
        if (!type || !type[2] || !type[3]) return 'type';
        const evidence = [e];
        for (const side of ['source', 'target']) {
          const id = e[side + 'SignatureId'];
          if (id == null) continue;
          const sig = sigs.get(id);
          if (!sig || sig.systemId !== e[side + 'Id'] || sig.sigType !== 'wormhole') return 'unknown';
          evidence.push(sig);
        }
        for (const item of evidence) {
          if (item.eolAt != null || ['eol','lessThan4h','lessThan1h','expired'].includes(item.timeStatus)) return 'eol';
          if (['critical','destabilized'].includes(item.massStatus)) return 'mass';
          if (item !== e && !item.timeStatus && !item.massStatus) continue;
          // A blank state on the connection is Nexum's "nothing noted": stable and fresh.
          if (item.timeStatus && !['fresh','moreThan24h','lessThan24h'].includes(item.timeStatus)) return 'unknown';
          if (item.massStatus && !['stable','moreThan50'].includes(item.massStatus)) return 'unknown';
          if (item === e && (item.timeStatus === undefined || item.massStatus === undefined)) return 'unknown';
        }
        if (z < 0 || !Number.isFinite(until) || born > at || !(born > 0) ||
            !Number.isFinite(e.massUsed) || e.massUsed < 0) return 'unknown';
        if (expiry <= now) return 'closed';
        if (expiry - now <= 4 * HOUR) return 'eol';
        // Half of the lowest plausible total mass, allowing for variation.
        if (e.massUsed >= type[3] * (1 - chain.MASS_VAR) / 2) return 'mass';
        return '';
      }
      links.push({ a, b, left: names.get(a), right: names.get(b), z, until, reason: status() });
    }
    return { at, links };
  }
  function reason(l, size, now) {
    return l.reason || (l.until <= now ? 'closed' : l.z < size ? 'size' : '');
  }
  function candidate(base, selected, size, now, byId, chain) {
    const links = selected.filter(l => !reason(l, size, now));
    const ids = new Set();
    for (const l of links) { ids.add(l.a); ids.add(l.b); }
    const graph = { n: Array.from(ids, s => ({ s })), l: links };
    const wa = base.map(list => list.slice());
    for (const c of chain.tunnelsOf(graph, size)) {
      const a = byId[c.a], b = byId[c.b];
      if (a == null || b == null) continue;
      c.nexum = true;
      wa[a].push({to:b, hub:'chain', c:c.n, t:c});
      wa[b].push({to:a, hub:'chain', c:c.n, t:c});
    }
    return wa;
  }
  // A Nexum map backup as a Cat's Eye chain file ({kind: 'catseye-chain'}), for the Chain tab's
  // Import. Systems are matched by EVE id alone (Nexum takes names from the SDE); stargate links,
  // broken and expired holes and systems without an EVE id stay out. known(id): true for a
  // system the app knows. lifeOf(code): the type's lifetime in hours, or 0.
  // Returns {chain, skipped: {systems, links}}.
  const SIG_KIND = { wormhole: 'wh', combat: 'combat', relic: 'relic', data: 'data', gas: 'gas', ore: 'ore' };
  function toChain(text, known, lifeOf, now, max) {
    check(typeof text === 'string' && text.length <= LIMIT);
    const file = JSON.parse(text);
    check(file && file.format === 'nexum-map' && (file.version === 1 || file.version === 2) &&
      Array.isArray(file.systems) && Array.isArray(file.connections));
    check(file.systems.length <= 500 && file.connections.length <= 2000);
    const sigRows = Array.isArray(file.signatures) ? file.signatures.slice(0, 20000) : [];
    const when = v => { const n = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(n) ? n : NaN; };
    const byRow = new Map(), n = [], seen = new Set();
    for (const r of file.systems) {
      const id = r && r.eveSystemId;
      if (!Number.isSafeInteger(id) || !known(id) || seen.has(id) || !(typeof r.id === 'string' || typeof r.id === 'number')) continue;
      if (n.length >= (max || 300)) break;
      seen.add(id); byRow.set(String(r.id), id);
      const alias = typeof r.alias === 'string' ? r.alias.trim() : '';
      n.push({ s: id, x: 0, y: 0, k: alias.slice(0, 24), h: r.isHome === true ? 1 : 0, lk: r.locked === true ? 1 : 0, t: now, u: now });
    }
    const sigOf = new Map();
    for (const g of sigRows) if (g && (typeof g.id === 'string' || typeof g.id === 'number')) sigOf.set(String(g.id), g);
    const SIG = /^[A-Z]{3}-\d{3}$/, l = [], pairs = new Map(), weak = w => !w || w === 'K162';
    let dropped = 0;
    file.connections.forEach((c, i) => {
      const a = c && byRow.get(String(c.sourceId)), b = c && byRow.get(String(c.targetId));
      const pair = a < b ? a + '-' + b : b + '-' + a;
      if (!a || !b || a === b || (c.connectionType && c.connectionType !== 'standard') ||
          c.broken === true || c.brokenAt != null || c.timeStatus === 'expired') { dropped++; return; }
      const code = typeof c.type === 'string' && /^[A-Za-z]\d{3}$/.test(c.type.trim()) ? c.type.trim().toUpperCase() : '';
      const life = code === 'K162' ? 48 : lifeOf(code);
      const born = Math.min(now, when(c.createdAt) || now), set = when(c.lifetimeExpiresAt), eol = when(c.eolAt);
      // as Nexum: an override, else a legacy EOL mark (4 h), else creation plus the type's lifetime
      const end = Number.isFinite(set) ? set : Number.isFinite(eol) ? eol + 4 * HOUR : life ? born + life * HOUR : Infinity;
      const left = end - now;
      if (left <= 0) { dropped++; return; }
      let e = 0, el = 0;
      if (left <= HOUR || c.timeStatus === 'lessThan1h') { el = 2; e = Number.isFinite(end) && left <= HOUR ? end - HOUR : now; }
      else if (left <= 4 * HOUR || ['eol', 'lessThan4h'].includes(c.timeStatus)) { el = 1; e = Number.isFinite(end) && left <= 4 * HOUR ? end - 4 * HOUR : now; }
      const sig = side => { const g = sigOf.get(String(c[side + 'SignatureId'])); return g && SIG.test(g.sigId) ? g.sigId : ''; };
      const link = { id: 'nx' + i.toString(36) + '-' + (now % 1e6).toString(36), a, b, w: code, ws: 'a',
        // Nexum marks every new link "large" until told otherwise, so only the other sizes say something
        z: c.size === 'small' ? 0 : c.size === 'medium' ? 1 : c.size === 'xl' ? 3 : -1,
        m: c.massStatus === 'critical' ? 2 : c.massStatus === 'destabilized' ? 1 : 0, e, el,
        t: born, u: now, sa: sig('source'), sb: sig('target'), by: 'hand', p: [] };
      if (Number.isFinite(set)) link.end = set;
      // the chain keeps one link per pair: a typed hole wins over a K162 or an untyped one
      if (pairs.has(pair)) { const j = pairs.get(pair); if (weak(l[j].w) && !weak(code)) l[j] = link; dropped++; return; }
      pairs.set(pair, l.length);
      l.push(link);
    });
    const g = {};
    for (const r of sigRows) {
      const id = r && byRow.get(String(r.systemId));
      if (!id || !SIG.test(r.sigId)) continue;
      const list = g[id] = g[id] || [];
      if (list.length < 120 && !list.some(x => x.i === r.sigId))
        list.push({ i: r.sigId, k: SIG_KIND[r.sigType] || '', n: String(r.name || '').slice(0, 60), p: null, t: Math.min(now, when(r.createdAt) || now) });
    }
    return { chain: { kind: 'catseye-chain', v: 1, n, l, g }, skipped: { systems: file.systems.length - n.length, links: dropped } };
  }
  const api = { LIMIT, parse, reason, candidate, toChain };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCNexum = api;
})(typeof window !== 'undefined' ? window : globalThis);
