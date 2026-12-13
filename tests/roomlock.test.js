// app/roomlock.js: locked-room crypto (code from owner key, owner chain, signed allowlist, boxes, EVE token check)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const R = require('../app/roomlock.js');
const S = globalThis.crypto.subtle;
const enc = new TextEncoder();

async function code(signer) { return R.codeOf(signer.pub); }

test('code is 10 characters from the room code alphabet and fixed by the key', async () => {
  const s = await R.newSigner();
  const c = await code(s);
  assert.strictEqual(c.length, 10);
  assert.ok([...c].every((ch) => R.CODE_CHARS.includes(ch)));
  assert.strictEqual(await R.codeOf(s.pub), c);
  const again = await R.signerFrom(s.jwk);
  assert.strictEqual(again.pub, s.pub);
});

test('sign and verify, tampered object fails', async () => {
  const s = await R.newSigner();
  const sig = await R.sign(s, { a: 1, b: [2, 3] });
  assert.strictEqual(await R.verify(s.pub, { b: [2, 3], a: 1 }, sig), true);
  assert.strictEqual(await R.verify(s.pub, { a: 2, b: [2, 3] }, sig), false);
  assert.strictEqual(await R.verify(s.pub, { a: 1 }, 'garbage'), false);
});

test('owner chain: handover checks, forged or reordered steps fail', async () => {
  const a = await R.newSigner(), b = await R.newSigner(), x = await R.newSigner();
  const c = await code(a);
  let ch = R.genesis(a.pub);
  assert.strictEqual(await R.checkChain(c, ch), a.pub);
  const ch2 = await R.handover(c, ch, a, b.pub);
  assert.strictEqual(await R.checkChain(c, ch2), b.pub);
  assert.ok(R.extends(ch, ch2));
  // someone else signs a handover to themselves
  const forged = await R.handover(c, ch, x, x.pub);
  await assert.rejects(R.checkChain(c, forged));
  // a chain whose first key is not the code's
  await assert.rejects(R.checkChain(c, R.genesis(x.pub)));
  // the same chain under another code
  const other = await code(x);
  await assert.rejects(R.checkChain(other, ch2));
  assert.ok(!R.extends(ch2, ch));
});

test('allowlist: signed by the owner, tamper or wrong signer gives null', async () => {
  const a = await R.newSigner(), x = await R.newSigner();
  const c = await code(a);
  const signed = await R.signList(c, a, { v: 3, p: [90000001], c: [98000001], a: [99000001], n: { 98000001: 'Corp<b>' } });
  const l = await R.checkList(c, a.pub, signed);
  assert.ok(l);
  assert.strictEqual(l.n[98000001], 'Corpb');
  assert.strictEqual(R.allowed(l, { character_id: 1, corporation_id: 98000001 }), 'c');
  assert.strictEqual(R.allowed(l, { character_id: 90000001, corporation_id: 5 }), 'p');
  assert.strictEqual(R.allowed(l, { character_id: 2, corporation_id: 5, alliance_id: 99000001 }), 'a');
  assert.strictEqual(R.allowed(l, { character_id: 2, corporation_id: 5 }), '');
  const added = JSON.parse(JSON.stringify(signed)); added.list.c.push(98000002);
  assert.strictEqual(await R.checkList(c, a.pub, added), null);
  const extra = JSON.parse(JSON.stringify(signed)); extra.list.x = 1;
  assert.strictEqual(await R.checkList(c, a.pub, extra), null);
  assert.strictEqual(await R.checkList(c, x.pub, signed), null);
  assert.strictEqual(await R.checkList(await code(x), a.pub, signed), null);
});

test('box: only the two ends open it', async () => {
  const m = await R.newDh(), n = await R.newDh(), z = await R.newDh();
  const b = await R.box(m, n.pub, { rk: 'k', e: 2 });
  assert.deepStrictEqual(await R.unbox(n, m.pub, b), { rk: 'k', e: 2 });
  await assert.rejects(R.unbox(z, m.pub, b));
  await assert.rejects(R.unbox(n, m.pub, 'x'));
});

test('room key and key id', async () => {
  const rk = R.newRoomKey();
  await R.roomKey(rk);
  const id = await R.keyId(rk);
  assert.match(id, /^[0-9a-f]{12}$/);
  assert.notStrictEqual(await R.keyId(R.newRoomKey()), id);
});

// ---------- EVE token: our own RS256 and ES256 keys stand in for CCP's ----------
function b64(o) { return R.b64u(enc.encode(JSON.stringify(o))); }
async function keypair(alg) {
  const p = alg === 'RS256'
    ? { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
    : { name: 'ECDSA', namedCurve: 'P-256' };
  const k = await S.generateKey(p, true, ['sign', 'verify']);
  const jwk = await S.exportKey('jwk', k.publicKey);
  return { k, jwk: Object.assign({}, jwk, { kid: 'JWT-Signature-Key', alg }), p };
}
async function token(kp, alg, claims) {
  const h = b64({ alg, kid: 'JWT-Signature-Key', typ: 'JWT' }), b = b64(claims);
  const sp = alg === 'RS256' ? kp.p : { name: 'ECDSA', hash: 'SHA-256' };
  const sig = await S.sign(sp, kp.k.privateKey, enc.encode(h + '.' + b));
  return h + '.' + b + '.' + R.b64u(new Uint8Array(sig));
}
const NOW = 1_800_000_000_000;
function claims(extra) {
  return Object.assign({ iss: 'https://login.eveonline.com', aud: ['cid123', 'EVE Online'], sub: 'CHARACTER:EVE:90000001', name: 'Pilot',
    jti: 'j-' + Math.random(), iat: NOW / 1000 - 10, exp: NOW / 1000 + 1190 }, extra);
}

for (const alg of ['RS256', 'ES256']) {
  test('token ' + alg + ': good, used once, old, wrong audience, wrong issuer, bad signature', async () => {
    const kp = await keypair(alg), jwks = { keys: [kp.jwk] }, seen = {};
    const opt = { clientId: 'cid123', now: NOW, seen };
    const good = await token(kp, alg, claims({ jti: 'once' }));
    const r = await R.checkToken(good, jwks, opt);
    assert.strictEqual(r.id, 90000001);
    assert.strictEqual(r.name, 'Pilot');
    await assert.rejects(R.checkToken(good, jwks, opt), /used/);
    await assert.rejects(R.checkToken(await token(kp, alg, claims({ iat: NOW / 1000 - 400 })), jwks, opt), /old/);
    await assert.rejects(R.checkToken(await token(kp, alg, claims({ exp: NOW / 1000 - 1 })), jwks, opt), /old/);
    await assert.rejects(R.checkToken(await token(kp, alg, claims({ aud: ['other', 'EVE Online'] })), jwks, opt), /token/);
    await assert.rejects(R.checkToken(await token(kp, alg, claims({ iss: 'https://evil.example' })), jwks, opt), /token/);
    await assert.rejects(R.checkToken(await token(kp, alg, claims({ sub: 'CORPORATION:EVE:1' })), jwks, opt), /token/);
    const other = await keypair(alg);
    await assert.rejects(R.checkToken(await token(other, alg, claims()), jwks, opt), /token/);
    // body swapped after signing
    const parts = good.split('.');
    const swapped = parts[0] + '.' + b64(claims({ sub: 'CHARACTER:EVE:5' })) + '.' + parts[2];
    await assert.rejects(R.checkToken(swapped, jwks, { clientId: 'cid123', now: NOW, seen: {} }), /token/);
    await assert.rejects(R.checkToken('not.a', jwks, opt), /token/);
  });
}

test('token with alg none or unknown key id is refused', async () => {
  const kp = await keypair('RS256');
  const none = b64({ alg: 'none', kid: 'JWT-Signature-Key' }) + '.' + b64(claims()) + '.';
  await assert.rejects(R.checkToken(none, { keys: [kp.jwk] }, { clientId: 'cid123', now: NOW, seen: {} }), /token/);
  const t = await token(kp, 'RS256', claims());
  await assert.rejects(R.checkToken(t, { keys: [Object.assign({}, kp.jwk, { kid: 'other' })] }, { clientId: 'cid123', now: NOW, seen: {} }), /token/);
});

// ---------- member chains: only a member the owner vouched for (directly or through members) can stand in the lobby ----------
const W = (id) => ({ id, name: 'P' + id, corp: 98000001, ally: 0 });

test('member chain: owner to A to B checks, and gives B\'s key and character', async () => {
  const o = await R.newSigner(), a = await R.newSigner(), b = await R.newSigner();
  const c = await code(o);
  const ca = await R.issue(o, c, 3, a.pub, W(1));
  const cb = await R.issue(a, c, 3, b.pub, W(2));
  const leaf = await R.checkCerts(c, o.pub, 3, [ca, cb]);
  assert.strictEqual(leaf.sp, b.pub);
  assert.strictEqual(leaf.w.id, 2);
  assert.strictEqual(leaf.n, 2);
  assert.strictEqual((await R.checkCerts(c, o.pub, 3, [ca])).sp, a.pub);
});

test('member chain: other epoch, other room, changed character, wrong root or broken link fail', async () => {
  const o = await R.newSigner(), a = await R.newSigner(), b = await R.newSigner(), x = await R.newSigner();
  const c = await code(o), c2 = await code(x);
  const ca = await R.issue(o, c, 3, a.pub, W(1));
  const cb = await R.issue(a, c, 3, b.pub, W(2));
  assert.strictEqual(await R.checkCerts(c, o.pub, 4, [ca]), null, 'a chain is for one epoch');
  assert.strictEqual(await R.checkCerts(c2, o.pub, 3, [ca]), null, 'and for one room');
  assert.strictEqual(await R.checkCerts(c, o.pub, 3, [Object.assign({}, ca, { w: W(99) })]), null, 'the character is signed');
  assert.strictEqual(await R.checkCerts(c, o.pub, 3, [Object.assign({}, ca, { w: Object.assign(W(1), { extra: 1 }) })]), null);
  assert.strictEqual(await R.checkCerts(c, x.pub, 3, [ca]), null, 'must start at the owner');
  assert.strictEqual(await R.checkCerts(c, o.pub, 3, [cb]), null, 'B alone is not vouched for by the owner');
  const self = await R.issue(x, c, 3, x.pub, W(7));
  assert.strictEqual(await R.checkCerts(c, o.pub, 3, [ca, self]), null, 'a stranger cannot hang itself on a chain');
  assert.strictEqual(await R.checkCerts(c, o.pub, 3, []), null);
  assert.strictEqual(await R.checkCerts(c, o.pub, 3, null), null);
});

test('member chain: longer than the limit is refused', async () => {
  const o = await R.newSigner();
  const c = await code(o);
  let prev = o, cc = [];
  for (let i = 0; i <= R.MAX_CERTS; i++) {
    const k = await R.newSigner();
    cc.push(await R.issue(prev, c, 0, k.pub, W(i + 1)));
    prev = k;
  }
  assert.strictEqual(await R.checkCerts(c, o.pub, 0, cc.slice(0, R.MAX_CERTS)) !== null, true);
  assert.strictEqual(await R.checkCerts(c, o.pub, 0, cc), null);
});

test('lobby beacon: someone with the code cannot swap in their own box key (relay of a knocker\'s login)', async () => {
  const o = await R.newSigner(), m = await R.newSigner(), evil = await R.newSigner();
  const c = await code(o);
  const real = await R.newDh(), mine = await R.newDh();
  const cc = [await R.issue(o, c, 5, m.pub, W(10))];
  const ds = await R.signDp(m, c, 5, real.pub);
  // the real member's beacon checks
  assert.deepStrictEqual((await R.checkMember(c, o.pub, 5, cc, m.pub, real.pub, ds)).w.id, 10);
  // copied chain and signature, attacker's box key: refused
  assert.strictEqual(await R.checkMember(c, o.pub, 5, cc, m.pub, mine.pub, ds), null);
  // attacker signs its own box key with its own key on the member's chain: refused
  const eds = await R.signDp(evil, c, 5, mine.pub);
  assert.strictEqual(await R.checkMember(c, o.pub, 5, cc, evil.pub, mine.pub, eds), null);
  // attacker makes its own chain: not from the owner, refused
  const ecc = [await R.issue(evil, c, 5, evil.pub, W(10))];
  assert.strictEqual(await R.checkMember(c, o.pub, 5, ecc, evil.pub, mine.pub, eds), null);
  // an old epoch's signature does not carry over
  assert.strictEqual(await R.checkMember(c, o.pub, 6, cc, m.pub, real.pub, ds), null);
});

test('draw.js: beacons and hellos are checked against member chains, not taken at their word', () => {
  const { read } = require('./helpers');
  const src = read('app/draw.js');
  const fn = (name) => { const i = src.indexOf('function ' + name + '('); return src.slice(i, src.indexOf('\n  }\n', i)); };
  assert.match(fn('beacon'), /checkMember\(/, 'a beacon\'s box key must be signed by a vouched member');
  assert.match(fn('lockPeer'), /checkMember\(/, 'a hello\'s box key and character come from its chain');
  assert.doesNotMatch(fn('lockPeer'), /m\.w\b/, 'the character a hello claims for itself is not used');
  assert.doesNotMatch(fn('hiMsg'), /m\.w\s*=/);
  assert.match(fn('admit'), /R\.issue\(/, 'whoever lets someone in vouches for their key');
  assert.match(fn('admit'), /L\.dsE !== L\.e/, 'only a member with a chain lets anyone in');
  assert.match(fn('knock'), /sp: L\.sg\.pub/);
  assert.match(fn('admitted'), /m\.dp !== L\.knockDp/, 'the answer must come from the member that was asked');
  assert.match(fn('rotate'), /R\.issue\(/, 'a key change gives each member a fresh chain from the owner');
  assert.match(fn('audit'), /x\.p\.pe === L\.e/, 'only members with a checked chain for this epoch count');
});
