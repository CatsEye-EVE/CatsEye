// app/chain.js: signatures age like the holes they belong to. A wormhole signature is closed 48 h after it was first seen,
// a link's signatures when the link closes (48 h, EOL 4 h, super EOL 1 h); closed ones stay in the list, marked, so the
// player keeps the history. Any signature first seen 24 h ago or more that no link points at is offered for clearing.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const chain = require('../app/chain.js');
const { read } = require('./helpers.js');
const H = 3600000, t0 = 1e12;

test('a wormhole signature closes 48 hours after it was first seen; other kinds never close by themselves', () => {
  const g = { 1: [{ i: 'AAA-111', k: 'wh', t: t0 }, { i: 'BBB-222', k: 'wh', t: t0 + H }, { i: 'CCC-333', k: 'relic', t: t0 - 72 * H }, { i: 'DDD-444', k: '', t: t0 - 72 * H }] };
  assert.deepStrictEqual(chain.closedSigs(g, [], t0 + 50 * H), { 1: { 'AAA-111': t0 + 48 * H, 'BBB-222': t0 + 49 * H } }, 'closed at 48 h, on every device alike');
  assert.deepStrictEqual(chain.closedSigs(g, [], t0 + 48 * H - 1), {});
  assert.strictEqual(chain.SIG_WH_MS, 48 * H);
});

test('a closing link closes its own signatures, at any age, at the time the link closed', () => {
  const g = { 1: [{ i: 'AAA-111', k: 'wh', t: t0 }], 2: [{ i: 'BBB-222', k: '', t: t0 }, { i: 'CCC-333', k: 'data', t: t0 }] };
  const closing = [{ a: 1, b: 2, sa: 'AAA-111', sb: 'BBB-222', x: t0 + 4 * H }];
  assert.deepStrictEqual(chain.closedSigs(g, closing, t0 + 5 * H), { 1: { 'AAA-111': t0 + 4 * H }, 2: { 'BBB-222': t0 + 4 * H } });
});

test('closed signatures stay in the list, marked with when they closed, and are not closed twice', () => {
  const g = { 1: [{ i: 'AAA-111', k: 'wh', t: t0, n: 'Unstable Wormhole' }, { i: 'BBB-222', k: 'relic', t: t0 }] };
  const before = g[1];
  assert.deepStrictEqual(chain.markClosed(g, chain.closedSigs(g, [], t0 + 50 * H)), ['1']);
  assert.strictEqual(g[1].length, 2, 'nothing removed');
  assert.deepStrictEqual(g[1][0], { i: 'AAA-111', k: 'wh', t: t0, n: 'Unstable Wormhole', x: t0 + 48 * H });
  assert.strictEqual(g[1][1], before[1], 'the others untouched');
  assert.deepStrictEqual(chain.closedSigs(g, [], t0 + 60 * H), {}, 'already closed');
  assert.deepStrictEqual(chain.markClosed(g, {}), []);
  // the mark is kept when saved and read back, and a fresh scanner paste (proof it is still there) clears it
  const c = chain.clean({ v: 1, n: [{ s: 31000001, x: 0, y: 0 }], l: [], g: { 31000001: g[1] }, gt: {}, d: {} });
  assert.strictEqual(c.g[31000001][0].x, t0 + 48 * H);
  assert.strictEqual(c.g[31000001][1].x, undefined);
  const r = chain.mergeSigs(c.g[31000001], [{ i: 'AAA-111', k: 'wh', n: 'Unstable Wormhole', p: 100 }], t0 + 61 * H);
  assert.strictEqual(r.list[0].x, undefined);
});

test('a link counts from when it or a signature it points at was first seen, so it never outlives its signature', () => {
  const g = { 1: [{ i: 'AAA-111', k: 'wh', t: t0 }], 2: [{ i: 'BBB-222', k: 'wh', t: t0 + 30 * H }] };
  const l = { a: 1, b: 2, t: t0 + 20 * H, sa: 'AAA-111', sb: 'BBB-222', e: 0 };
  assert.strictEqual(chain.foundAt(l, g), t0);
  assert.strictEqual(chain.closesAt({ t: chain.foundAt(l, g), e: 0 }, 0), t0 + 48 * H);
  assert.strictEqual(chain.foundAt({ a: 1, b: 2, t: t0 + 20 * H, sa: '', sb: 'BBB-222' }, g), t0 + 20 * H, 'a later signature does not move it');
  assert.strictEqual(chain.foundAt({ a: 1, b: 2, t: t0 + 20 * H, sa: 'ZZZ-999' }, g), t0 + 20 * H, 'a signature no longer listed is ignored');
  // EOL still counts from the mark
  const eol = { a: 1, b: 2, t: t0 + 20 * H, sa: 'AAA-111', e: t0 + 21 * H, el: 1 };
  assert.strictEqual(chain.closesAt({ t: chain.foundAt(eol, g), e: eol.e, el: eol.el }, 0), t0 + 25 * H);
});

test('signatures first seen 24 hours ago or more that no link points at may be gone', () => {
  const g = {
    1: [{ i: 'AAA-111', k: 'relic', t: t0 }, { i: 'BBB-222', k: 'wh', t: t0 }, { i: 'CCC-333', k: 'combat', t: t0 + H }],
    2: [{ i: 'DDD-444', k: '', t: t0 }]
  };
  const links = [{ a: 1, b: 2, sa: 'BBB-222', sb: '' }];
  const at = t0 + 24 * H;
  assert.deepStrictEqual(chain.oldSigs(g, links, at), { 1: ['AAA-111'], 2: ['DDD-444'] });
  assert.deepStrictEqual(chain.oldSigs(g, links, at, 2), { 2: ['DDD-444'] }, 'one system');
  assert.deepStrictEqual(chain.oldSigs(g, links, at - 1), {});
  g[1].push({ i: 'EEE-555', k: 'wh', t: t0, x: t0 + 20 * H });
  assert.deepStrictEqual(chain.oldSigs(g, links, at)[1], ['AAA-111'], 'a closed one is history, not offered');
  assert.strictEqual(chain.countIds(chain.oldSigs(g, links, at)), 2);
  assert.strictEqual(chain.SIG_OLD_MS, 24 * H);
});

test('clearing leaves an empty list in place, so a shared room does not bring the old one back', () => {
  const g = { 1: [{ i: 'AAA-111', k: 'relic', t: t0 }], 2: [{ i: 'BBB-222', k: 'relic', t: t0 }, { i: 'CCC-333', k: 'gas', t: t0 }] };
  assert.deepStrictEqual(chain.dropSigs(g, { 1: ['AAA-111'], 2: ['CCC-333'], 3: ['DDD-444'] }), ['1', '2']);
  assert.deepStrictEqual(g, { 1: [], 2: [{ i: 'BBB-222', k: 'relic', t: t0 }] });
  // a member's older list does not replace it
  const mine = chain.clean({ v: 1, n: [{ s: 31000001, x: 0, y: 0 }], l: [], g: { 31000001: [] }, gt: { 31000001: t0 + 2 * H }, d: {} });
  const theirs = chain.clean({ v: 1, n: [{ s: 31000001, x: 0, y: 0 }], l: [], g: { 31000001: [{ i: 'AAA-111', k: 'relic', t: t0 }] }, gt: { 31000001: t0 + H }, d: {} });
  chain.mergeChain(mine, theirs);
  assert.deepStrictEqual(mine.g[31000001], []);
});

test('the chain closes signatures on its own clock without stamping them as a change, and the player clears the rest', () => {
  const src = read('app/chain.js'), css = read('app/map.css');
  assert.ok(/function closeTime\(l\) \{ return closesAt\(\{ t: foundAt\(l, ch\.g\), e: l\.e, el: l\.el, end: l\.end \}, lifeOf\(l\)\); \}/.test(src));
  assert.ok(/if \(t >= closeTime\(l\)\) gone\.push\(l\)/.test(src), 'links close counting from their signatures');
  assert.ok(/var sigs = closeSigs\(gone\.map\(function \(l\) \{ return \{ a: l\.a, b: l\.b, sa: l\.sa, sb: l\.sb, x: Math\.min\(t, closeTime\(l\)\) \}; \}\), t\);\s*if \(!gone\.length\) return sigs;/.test(src), 'signatures close even when no link does');
  assert.ok(/var keys = markClosed\(ch\.g, closedSigs\(ch\.g, gone, t\)\);/.test(src), 'marked, never removed by the clock');
  assert.ok(!/dropSigs\(ch\.g, closedSigs/.test(src));
  assert.ok(/\(s\.k === 'wh' \|\| !s\.k\) && !s\.x/.test(src), 'a closed signature is not offered for a link');
  assert.ok(/<span class="ch-sig-closed">/.test(src) && /\.ch-sigs tr\.closed td \{ opacity: \.5; \}/.test(css));
  assert.ok(/if \(last\) keys\.forEach\(function \(k\) \{ last\.g\[k\] = JSON\.stringify\(ch\.g\[k\]\); \}\)/.test(src), 'no new time for the room');
  assert.ok(/var left = closeTime\(l\) - now\(\);/.test(src), 'the link panel shows the same time');
  assert.ok(/id="chOldBox" hidden><button type="button" id="chOldSig">/.test(src), 'toolbar offer');
  assert.ok(/\$\('chOldSig'\)\.addEventListener\('click', function \(\) \{ clearOld\(\); \}\)/.test(src));
  assert.ok(/if \(a === 'clroldsig' && n\) \{ clearOld\(n\.s\); return; \}/.test(src), 'one system from its panel');
  assert.ok(/keepUndo\(t\('ch\.sigOldBar', n\)\);/.test(src), 'clearing can be undone');
  assert.ok(/renderOld\(\); \}/.test(src), 'the offer follows the clock while the tab is open');
  assert.ok(/\.ch-sigs tr\.old td \{ opacity: \.55; \}/.test(css));
});

test('the new texts exist in all seven languages', () => {
  const src = read('app/i18n.js');
  ['ch.sigOld', 'ch.sigOldClr', 'ch.sigOldBar', 'ch.sigOldTip', 'ch.sigOldDone', 'ch.sigAge', 'ch.sigClosed', 'ch.sigClosedAt'].forEach((k) => {
    const m = src.match(new RegExp("'" + k.replace('.', '\\.') + "': \\[(.*)\\],\\n"));
    assert.ok(m, k);
    const parts = m[1].match(/'(?:[^'\\]|\\.)*'/g);
    assert.strictEqual(parts.length, 7, k);
    if (k !== 'ch.sigOldClr' && k !== 'ch.sigOldTip' && k !== 'ch.sigClosed') parts.forEach((p) => assert.ok(p.includes('{0}'), k + ' ' + p));
  });
});
