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
      const end = time(e.lifetimeExpiresAt), born = time(e.createdAt);
      const z = type && sizes.has(e.size) ? Math.min(sizes.get(e.size), chain.sizeOf(type[4])) : -1;
      const expiry = Math.min(end, born + (type ? type[2] : 0) * HOUR);
      // Keep a four-hour safety margin before the known lifetime limit.
      const until = Math.min(at + 4 * HOUR, expiry - 4 * HOUR);
      function status() {
        if (!a || !b || a === b || !key(e.sourceId) || !key(e.targetId)) return 'mapping';
        if (e.broken === true || e.brokenAt != null || e.timeStatus === 'expired' || end <= now) return 'closed';
        if (e.connectionType !== 'standard' || e.broken !== false) return 'unknown';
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
          if (item === e || item.timeStatus) {
            if (!['fresh','moreThan24h','lessThan24h'].includes(item.timeStatus)) return 'unknown';
          }
          if ((item === e || item.massStatus) && !['stable','moreThan50'].includes(item.massStatus)) return 'unknown';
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
  const api = { LIMIT, parse, reason, candidate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WCNexum = api;
})(typeof window !== 'undefined' ? window : globalThis);
