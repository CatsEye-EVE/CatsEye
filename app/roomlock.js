/* Locked rooms: who may enter a shared room (app/draw.js), checked with an EVE login. window.WCRoomLock.
   An open room's key comes from its code, so anyone with the code reads everything. A locked room keeps a random room
   key instead; the code only finds the room and protects the knock. A newcomer proves who they are with a fresh EVE
   login token (scope publicData, nothing private) sent, encrypted, to one member already inside. That member's browser
   checks CCP's signature on the token, looks up the character's corporation and alliance on ESI and, if the room's
   allowlist has the character, the corporation or the alliance, hands over the room key encrypted to the newcomer.
   The allowlist is signed by the room owner. Ownership is a signing key: the code is a hash of the first owner's
   public key, and each handover is signed by the owner before, so a newcomer can check the list it receives.
   Pure helpers only (no DOM, no network but jwks()/affiliation()/ids()); Node runs them in tests/roomlock.test.js. */
(function (root) {
  'use strict';
  var C = root.crypto, S = C && C.subtle;
  var CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var MAX_LIST = 200;
  var TOKEN_AGE_S = 300;   // a proof token must have been issued in the last 5 minutes (a used one is remembered)
  var ESI = 'https://esi.evetech.net', DS = 'compatibility_date=2026-11-19';
  var JWKS_URL = 'https://login.eveonline.com/oauth/jwks';
  var enc = new TextEncoder(), dec = new TextDecoder();

  function b64u(bytes) {
    bytes = new Uint8Array(bytes);
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(s) {
    s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  // the same text for the same object whatever the key order, so a signature checks on any browser
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function sha(s) { return S.digest('SHA-256', typeof s === 'string' ? enc.encode(s) : s).then(function (h) { return new Uint8Array(h); }); }

  // ---------- room code from the first owner's public key ----------
  function codeOf(pub) {
    return sha('catseye-lock-v1:' + pub).then(function (h) {
      var s = '';
      for (var i = 0; i < 10; i++) s += CODE_CHARS[h[i] % 32];
      return s;
    });
  }

  // ---------- signing keys (ECDSA P-256): owner and handover target ----------
  var SIG = { name: 'ECDSA', namedCurve: 'P-256' }, SIGH = { name: 'ECDSA', hash: 'SHA-256' };
  function newSigner() {
    return S.generateKey(SIG, true, ['sign', 'verify']).then(function (k) {
      return Promise.all([S.exportKey('raw', k.publicKey), S.exportKey('jwk', k.privateKey)]).then(function (x) {
        return { pub: b64u(x[0]), jwk: x[1], key: k.privateKey };
      });
    });
  }
  function signerFrom(jwk) {
    return S.importKey('jwk', jwk, SIG, true, ['sign']).then(function (key) { return { jwk: jwk, key: key, pub: pubOfJwk(jwk) }; });
  }
  // raw public key (65 bytes, uncompressed point) from a private JWK
  function pubOfJwk(jwk) {
    var x = unb64u(jwk.x), y = unb64u(jwk.y), out = new Uint8Array(65);
    out[0] = 4; out.set(x, 1); out.set(y, 33);
    return b64u(out);
  }
  function sign(signer, obj) {
    return S.sign(SIGH, signer.key, enc.encode(canon(obj))).then(b64u);
  }
  function verify(pub, obj, sig) {
    return S.importKey('raw', unb64u(pub), SIG, false, ['verify'])
      .then(function (k) { return S.verify(SIGH, k, unb64u(sig), enc.encode(canon(obj))); })
      .catch(function () { return false; });
  }

  // ---------- owner chain: [{seq: 0, pub}, {seq: 1, pub, sig}, ...], each handover signed by the owner before ----------
  function genesis(pub) { return [{ seq: 0, pub: pub }]; }
  function handover(code, chain, signer, pub) {
    var seq = chain.length, body = { room: code, seq: seq, pub: pub };
    return sign(signer, body).then(function (sig) { return chain.concat([{ seq: seq, pub: pub, sig: sig }]); });
  }
  // resolves the current owner's public key, or rejects: the first key must hash to the code and every step must check
  function checkChain(code, chain) {
    if (!Array.isArray(chain) || !chain.length || chain.length > 500) return Promise.reject(new Error('chain'));
    return codeOf(chain[0].pub).then(function (c0) {
      if (c0 !== code || chain[0].seq !== 0) throw new Error('chain');
      var p = Promise.resolve();
      chain.slice(1).forEach(function (h, i) {
        p = p.then(function () {
          if (!h || h.seq !== i + 1 || typeof h.pub !== 'string') throw new Error('chain');
          return verify(chain[i].pub, { room: code, seq: h.seq, pub: h.pub }, h.sig).then(function (ok) { if (!ok) throw new Error('chain'); });
        });
      });
      return p.then(function () { return chain[chain.length - 1].pub; });
    });
  }
  // a newer chain must start with the one we already know
  function extends_(older, newer) {
    if (!Array.isArray(older) || !Array.isArray(newer) || newer.length < older.length) return false;
    return older.every(function (h, i) { return newer[i].pub === h.pub && newer[i].sig === h.sig; });
  }

  // ---------- allowlist: {room, v, p: [character ids], c: [corporation ids], a: [alliance ids], n: {id: name}} ----------
  function ids(l) { return Array.isArray(l) ? l.filter(function (x) { return typeof x === 'number' && x > 0 && x < 1e10 && x === Math.floor(x); }).slice(0, MAX_LIST) : []; }
  function cleanList(code, l) {
    l = l && typeof l === 'object' ? l : {};
    var n = {}, src = l.n && typeof l.n === 'object' ? l.n : {};
    var out = { room: code, v: typeof l.v === 'number' && l.v >= 0 ? Math.floor(l.v) : 0, p: ids(l.p), c: ids(l.c), a: ids(l.a), n: n };
    out.p.concat(out.c, out.a).forEach(function (id) { if (typeof src[id] === 'string') n[id] = src[id].replace(/[\u0000-\u001f<>]/g, '').slice(0, 40); });
    return out;
  }
  function signList(code, signer, list) {
    var l = cleanList(code, list);
    return sign(signer, l).then(function (sig) { return { list: l, sig: sig }; });
  }
  function checkList(code, owner, signed) {
    if (!signed || !signed.list || typeof signed.sig !== 'string') return Promise.resolve(null);
    var l = cleanList(code, signed.list);
    if (canon(l) !== canon(signed.list)) return Promise.resolve(null);   // something outside the shape was added
    return verify(owner, l, signed.sig).then(function (ok) { return ok ? l : null; });
  }
  // who: {character_id, corporation_id, alliance_id}; the matching entry kind ('p', 'c' or 'a') or ''
  function allowed(list, who) {
    if (!list || !who) return '';
    if (list.p.indexOf(who.character_id) >= 0) return 'p';
    if (list.c.indexOf(who.corporation_id) >= 0) return 'c';
    if (who.alliance_id && list.a.indexOf(who.alliance_id) >= 0) return 'a';
    return '';
  }

  // ---------- member certificates: who may speak for the room in the lobby ----------
  // A member's signing key is vouched for by the member who let it in (cert = issuer's signature over the room, the
  // epoch, the key and the character the issuer checked), back to the owner. A beacon and a hello carry the chain and a
  // signature by that key over the session's box key (dp), so a knocker only hands its EVE login to a checked member
  // and nobody can swap in a box key of their own. The owner's key change gives everyone a fresh chain of one.
  var MAX_CERTS = 12;
  function cleanW(w) {
    if (!w || typeof w !== 'object') return null;
    var id = +w.id;
    if (!(id > 0 && id < 1e10 && id === Math.floor(id))) return null;
    return { id: id, name: String(w.name || id).replace(/[\u0000-\u001f<>]/g, '').slice(0, 40), corp: +w.corp > 0 ? +w.corp : 0, ally: +w.ally > 0 ? +w.ally : 0 };
  }
  function certBody(code, e, sp, w) { return { k: 'cert', room: code, e: e, sp: sp, w: w }; }
  function issue(signer, code, e, sp, w) {
    w = cleanW(w);
    if (!w || typeof sp !== 'string') return Promise.reject(new Error('cert'));
    return sign(signer, certBody(code, e, sp, w)).then(function (sig) { return { e: e, sp: sp, w: w, sig: sig }; });
  }
  // resolves {sp, w, n, by} for the last key of a chain that starts at the owner, or null; by: the member who vouches
  // for the character ('' when the owner does): any member can sign any name, so the list shows whose word it is
  function checkCerts(code, owner, e, cc) {
    if (!Array.isArray(cc) || !cc.length || cc.length > MAX_CERTS || typeof owner !== 'string') return Promise.resolve(null);
    var p = Promise.resolve(true);
    cc.forEach(function (c, i) {
      p = p.then(function (ok) {
        if (!ok || !c || c.e !== e || typeof c.sp !== 'string' || c.sp.length > 200 || typeof c.sig !== 'string') return false;
        var w = cleanW(c.w);
        if (!w || canon(w) !== canon(c.w)) return false;
        return verify(i ? cc[i - 1].sp : owner, certBody(code, e, c.sp, w), c.sig);
      });
    });
    return p.then(function (ok) {
      if (!ok) return null;
      var last = cc[cc.length - 1], up = cc[cc.length - 2], w = up && up.sp !== owner ? cleanW(up.w) : null;
      return { sp: last.sp, w: cleanW(last.w), n: cc.length, by: w ? w.name || String(w.id) : '' };
    });
  }
  function signDp(signer, code, e, dp) { return sign(signer, { k: 'dp', room: code, e: e, dp: dp }); }
  // a beacon or hello: the chain checks, its last key is sp and sp signed this box key; resolves {w, n, by} or null
  function checkMember(code, owner, e, cc, sp, dp, ds) {
    if (typeof sp !== 'string' || typeof dp !== 'string' || dp.length > 200 || typeof ds !== 'string') return Promise.resolve(null);
    return checkCerts(code, owner, e, cc).then(function (leaf) {
      if (!leaf || leaf.sp !== sp) return null;
      return verify(sp, { k: 'dp', room: code, e: e, dp: dp }, ds).then(function (ok) { return ok ? { w: leaf.w, n: leaf.n, by: leaf.by } : null; });
    });
  }

  // ---------- boxes: ECDH P-256 between two browsers, then AES-GCM ----------
  var DH = { name: 'ECDH', namedCurve: 'P-256' };
  function newDh() {
    return S.generateKey(DH, false, ['deriveBits']).then(function (k) {
      return S.exportKey('raw', k.publicKey).then(function (raw) { return { pub: b64u(raw), key: k.privateKey }; });
    });
  }
  function boxKey(mine, theirPub) {
    return S.importKey('raw', unb64u(theirPub), DH, false, []).then(function (pk) {
      return S.deriveBits({ name: 'ECDH', public: pk }, mine.key, 256);
    }).then(function (bits) { return S.importKey('raw', bits, 'HKDF', false, ['deriveKey']); }).then(function (base) {
      return S.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode('catseye-lock-box-v1') }, base,
        { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function box(mine, theirPub, obj) {
    var iv = C.getRandomValues(new Uint8Array(12));
    return boxKey(mine, theirPub).then(function (k) { return S.encrypt({ name: 'AES-GCM', iv: iv }, k, enc.encode(JSON.stringify(obj))); })
      .then(function (ct) { return b64u(iv) + '.' + b64u(ct); });
  }
  function unbox(mine, theirPub, s) {
    var parts = String(s || '').split('.');
    if (parts.length !== 2) return Promise.reject(new Error('box'));
    return boxKey(mine, theirPub).then(function (k) { return S.decrypt({ name: 'AES-GCM', iv: unb64u(parts[0]) }, k, unb64u(parts[1])); })
      .then(function (pt) { return JSON.parse(dec.decode(pt)); });
  }

  // ---------- room key (AES-GCM 256, raw bytes passed in boxes) ----------
  function newRoomKey() { return b64u(C.getRandomValues(new Uint8Array(32))); }
  function roomKey(raw) { return S.importKey('raw', unb64u(raw), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  function keyId(raw) { return sha('catseye-lock-id:' + raw).then(function (h) { var s = ''; for (var i = 0; i < 6; i++) s += (h[i] < 16 ? '0' : '') + h[i].toString(16); return s; }); }

  // ---------- EVE login token (JWT) checked with CCP's public keys ----------
  function jwtParts(jwt) {
    var p = String(jwt || '').split('.');
    if (p.length !== 3) throw new Error('token');
    return { head: JSON.parse(dec.decode(unb64u(p[0]))), body: JSON.parse(dec.decode(unb64u(p[1]))), data: enc.encode(p[0] + '.' + p[1]), sig: unb64u(p[2]) };
  }
  // jwks: {keys: [...]} from login.eveonline.com; opt: {clientId, now (ms), seen: {jti: 1}}
  // resolves {id, name, jti, iat} or rejects with 'token' (bad signature or claims), 'old' (too old) or 'used'
  function checkToken(jwt, jwks, opt) {
    var x;
    try { x = jwtParts(jwt); } catch (e) { return Promise.reject(new Error('token')); }
    var keys = (jwks && Array.isArray(jwks.keys) ? jwks.keys : []).filter(function (k) { return k.kid === x.head.kid && k.alg === x.head.alg; });
    var alg = x.head.alg === 'RS256' ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } : x.head.alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256' } : null;
    if (!alg || !keys.length) return Promise.reject(new Error('token'));
    var jwk = {}, k = keys[0];
    ['kty', 'n', 'e', 'crv', 'x', 'y'].forEach(function (f) { if (k[f] != null) jwk[f] = k[f]; });
    return S.importKey('jwk', jwk, alg, false, ['verify']).then(function (pk) {
      return S.verify(alg.name === 'ECDSA' ? SIGH : alg, pk, x.sig, x.data);
    }).then(function (ok) {
      var c = x.body, now = (opt && opt.now) || Date.now(), aud = [].concat(c.aud || []);
      if (!ok) throw new Error('token');
      if (!/^(https:\/\/)?login\.eveonline\.com\/?$/.test(String(c.iss || ''))) throw new Error('token');
      if (aud.indexOf(opt.clientId) < 0 || aud.indexOf('EVE Online') < 0) throw new Error('token');
      var id = +String(c.sub || '').split(':')[2];
      if (!id || String(c.sub).indexOf('CHARACTER:EVE:') !== 0) throw new Error('token');
      var exp = (+c.exp || 0) * 1000, iat = (+c.iat || (+c.exp - 1199)) * 1000;
      if (exp < now) throw new Error('old');
      if (now - iat > TOKEN_AGE_S * 1000 || iat - now > 120000) throw new Error('old');
      var jti = String(c.jti || '');
      if (!jti || (opt.seen && opt.seen[jti])) throw new Error('used');
      if (opt.seen) opt.seen[jti] = exp;
      return { id: id, name: String(c.name || id).slice(0, 40), jti: jti, iat: iat };
    });
  }

  // ---------- network (browser): CCP's keys and public ESI lookups ----------
  var jwksCache = null;
  function get(url, opt) { return (root.WCNet ? root.WCNet.fetch(url, opt) : root.fetch(url, opt)); }
  function jwks() {
    if (jwksCache && jwksCache.t > Date.now() - 3600e3) return Promise.resolve(jwksCache.v);
    return get(JWKS_URL).then(function (r) { if (!r.ok) throw new Error('jwks'); return r.json(); })
      .then(function (v) { jwksCache = { v: v, t: Date.now() }; return v; });
  }
  function post(path, body) {
    return get(ESI + path + '?' + DS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('ESI ' + r.status); return r.json(); });
  }
  // [{character_id, corporation_id, alliance_id?}] for up to 1000 characters
  function affiliation(list) { return list.length ? post('/characters/affiliation/', list.slice(0, 1000)) : Promise.resolve([]); }
  // exact names to {characters: [{id, name}], corporations: [...], alliances: [...]}
  function lookup(names) { return post('/universe/ids/', names.slice(0, 100)).catch(function (e) { if (/404/.test(e.message)) return {}; throw e; }); }
  function names(list) { return list.length ? post('/universe/names/', list.slice(0, 1000)) : Promise.resolve([]); }

  var api = {
    CODE_CHARS: CODE_CHARS, MAX_LIST: MAX_LIST, TOKEN_AGE_S: TOKEN_AGE_S,
    b64u: b64u, unb64u: unb64u, canon: canon, codeOf: codeOf,
    newSigner: newSigner, signerFrom: signerFrom, sign: sign, verify: verify,
    genesis: genesis, handover: handover, checkChain: checkChain, extends: extends_,
    cleanList: cleanList, signList: signList, checkList: checkList, allowed: allowed,
    MAX_CERTS: MAX_CERTS, cleanW: cleanW, issue: issue, checkCerts: checkCerts, signDp: signDp, checkMember: checkMember,
    newDh: newDh, box: box, unbox: unbox,
    newRoomKey: newRoomKey, roomKey: roomKey, keyId: keyId,
    checkToken: checkToken, jwks: jwks, affiliation: affiliation, lookup: lookup, names: names
  };
  root.WCRoomLock = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
