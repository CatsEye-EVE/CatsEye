// The store of the sync (server/sync/worker.js): who gets in, what a sold character opens, membership, two devices at once
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sqlite, setup } = require('./sync-setup');
const skip = sqlite ? false : 'needs node:sqlite';
const A = 90000001, B = 90000002, C = 90000003, DOC = 'AQ'.repeat(40), DOC2 = 'BR'.repeat(40), NOW = Date.UTC(2026, 11, 24, 12);
const T = async (s, id, over) => 'Bearer ' + await s.token(id, over, NOW), dev = (j) => 'Device ' + j.dev + '.' + j.key;
const rows = (s, q) => s.env.DB.db.prepare(q).all();

test('the first device makes a bundle, the second finds it by the same character', { skip }, async () => {
  const s = await setup();
  assert.deepEqual(await s.call('status'), { status: 200, open: true });
  assert.equal((await s.call('peek', await T(s, A), {}, NOW)).error, 'none');
  assert.equal((await s.call('join', await T(s, A), {}, NOW)).error, 'none', 'nothing is made without being asked for');
  const one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW);
  assert.equal(one.status, 200); assert.equal(one.rev, 1); assert.deepEqual(one.chars, [A]); assert.equal(one.devices, 1);
  assert.equal((await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW)).error, 'have', 'a second one is not made over it');
  const seen = await s.call('peek', await T(s, A), {}, NOW);
  assert.equal(seen.doc, DOC); assert.equal(seen.devices, 1, 'looking adds no device');
  const two = await s.call('join', await T(s, A), {}, NOW);
  assert.equal(two.devices, 2); assert.notEqual(two.key, one.key);
  assert.equal((await s.call('load', dev(two), { rev: 1 }, NOW)).doc, undefined, 'nothing new, nothing sent');
  assert.equal((await s.call('load', dev(two), { rev: 0 }, NOW)).doc, DOC);
  // what is kept says no name and holds no key as it is
  const all = JSON.stringify([rows(s, 'SELECT * FROM chars'), rows(s, 'SELECT * FROM devices'), rows(s, 'SELECT * FROM bundles')]);
  assert.ok(!all.includes(one.key) && !all.includes('owner-of') && !all.includes('Pilot'));
});

test('of two devices saving at once one has to merge first', { skip }, async () => {
  const s = await setup(), one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW), two = await s.call('join', await T(s, A), {}, NOW);
  assert.equal((await s.call('save', dev(one), { rev: 1, doc: DOC2 }, NOW)).rev, 2);
  const late = await s.call('save', dev(two), { rev: 1, doc: DOC }, NOW);
  assert.equal(late.status, 409); assert.equal(late.error, 'newer'); assert.equal(late.rev, 2); assert.equal(late.doc, DOC2);
  assert.equal((await s.call('save', dev(two), { rev: 2, doc: DOC }, NOW)).rev, 3);
});

test('only a sync login, for this app, still valid, opens anything', { skip }, async () => {
  const s = await setup(), no = async (over, why) => { const r = await s.call('peek', await T(s, A, over), {}, NOW); assert.equal(r.error, why); };
  await no({ scp: ['publicData', 'esi-location.read_location.v1'] }, 'scope');
  await no({ exp: NOW / 1000 - 1 }, 'old');
  await no({ aud: ['another app', 'EVE Online'] }, 'login');
  await no({ iss: 'https://example.com' }, 'login');
  await no({ owner: undefined }, 'owner');
  const t = (await T(s, A)).split('.'); assert.equal((await s.call('peek', t[0] + '.' + t[1] + '.' + t[2].replace(/^..../, 'AAAA'), {}, NOW)).error, 'login');
  const one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW);
  assert.equal((await s.call('load', 'Device ' + one.dev + '.' + '0'.repeat(64), {}, NOW)).status, 401);
  assert.equal((await s.call('load', 'Device x', {}, NOW)).status, 401);
  assert.equal((await s.call('load', '', {}, NOW)).status, 401);
  assert.equal((await s.call('save', dev(one), { rev: 1, doc: '<b>' }, NOW)).error, 'form');
  assert.equal((await s.call('save', dev(one), { rev: 1, doc: 'A'.repeat(s.P.LIMIT.doc + 1) }, NOW)).status, 413);
  assert.equal((await s.call('save', dev(one), 'x'.repeat(s.P.LIMIT.doc + 9000), NOW)).status, 413);
});

test('a sold character opens nothing of its old owner', { skip }, async () => {
  const s = await setup(), one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW);
  await s.call('add', dev(one), { token: await s.token(B, {}, NOW) }, NOW);
  const buyer = { owner: 'somebody-else' };
  s.world.members.push({ kind: 'character', id: B, tier: 'Ruby' }); s.P.reset();
  const r = await s.call('peek', await T(s, B, buyer), {}, NOW);
  assert.equal(r.error, 'none'); assert.equal(r.doc, undefined);
  assert.deepEqual((await s.call('load', dev(one), { rev: 0 }, NOW)).chars, [A], 'it left the old bundle');
  assert.equal((await s.call('join', await T(s, B, buyer), { new: 1, doc: DOC2 }, NOW)).status, 200, 'and starts one of its own');
  assert.equal((await s.call('load', dev(one), { rev: 0 }, NOW)).doc, DOC);
});

test('characters: both proven, one bundle each, the last one stays', { skip }, async () => {
  const s = await setup(), one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW);
  assert.equal((await s.call('add', dev(one), {}, NOW)).status, 401, 'no word of EVE for the second');
  assert.equal((await s.call('remove', dev(one), { char: A }, NOW)).error, 'last');
  assert.deepEqual((await s.call('add', dev(one), { token: await s.token(B, {}, NOW) }, NOW)).chars, [A, B]);
  assert.equal((await s.call('join', await T(s, B), {}, NOW)).devices, 2, 'either character opens it, B without a membership of its own');
  // C has a bundle already: only moved when asked for, and the old one goes when that was its only way in
  s.world.members.push({ kind: 'character', id: C, tier: 'Ruby' }); s.P.reset();
  const other = await s.call('join', await T(s, C), { new: 1, doc: DOC2 }, NOW);
  assert.equal((await s.call('add', dev(one), { token: await s.token(C, {}, NOW) }, NOW)).error, 'taken');
  assert.deepEqual((await s.call('add', dev(one), { token: await s.token(C, {}, NOW), move: 1 }, NOW)).chars, [A, B, C]);
  assert.equal((await s.call('load', dev(other), {}, NOW)).error, 'device');
  assert.equal(rows(s, 'SELECT * FROM bundles').length, 1);
  assert.deepEqual((await s.call('remove', dev(one), { char: B }, NOW)).chars, [A, C]);
  assert.equal((await s.call('peek', await T(s, B), {}, NOW)).error, 'tier', 'a character taken out leads nowhere');
});

test('the store asks the list itself; when a membership ends it waits 90 days', { skip }, async () => {
  const s = await setup(), D = s.P.DAY;
  assert.equal((await s.call('join', await T(s, B), { new: 1, doc: DOC }, NOW)).error, 'tier');
  const one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW);
  s.world.members = [{ kind: 'corporation', id: 98000001, tier: 'Obsidian' }]; s.P.reset();
  const end = await s.call('save', dev(one), { rev: 1, doc: DOC2 }, NOW + D);
  assert.equal(end.status, 403); assert.equal(end.error, 'tier'); assert.equal(end.until, NOW + 91 * D);
  assert.equal((await s.call('load', dev(one), { rev: 0 }, NOW + 5 * D)).until, NOW + 91 * D, 'the day does not move');
  // a corporation on the list covers its pilots
  s.world.corp[A] = 98000001; s.P.reset();
  assert.equal((await s.call('load', dev(one), { rev: 0 }, NOW + 30 * D)).doc, DOC, 'back with the next membership');
  s.world.members = []; s.P.reset();
  await s.call('load', dev(one), {}, NOW + 40 * D);
  assert.equal((await s.call('load', dev(one), {}, NOW + 129 * D)).error, 'tier');
  assert.equal((await s.call('load', dev(one), {}, NOW + 131 * D)).error, 'device');
  assert.equal(rows(s, 'SELECT * FROM chars').length + rows(s, 'SELECT * FROM devices').length, 0);
});

test('a list or ESI that does not answer stops nobody who is in', { skip }, async () => {
  const s = await setup(), one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW);
  s.world.members.push({ kind: 'alliance', id: 99000001, tier: 'Obsidian' });
  s.P.reset(); s.world.down = /banners/;
  assert.equal((await s.call('load', dev(one), { rev: 0 }, NOW)).doc, DOC);
  assert.equal((await s.call('join', await T(s, B), { new: 1, doc: DOC }, NOW)).error, 'list', 'but nobody new comes in');
  s.P.reset(); s.world.down = /jwks/;
  assert.equal((await s.call('peek', await T(s, A), {}, NOW)).status, 503);
});

test('leaving, dropping the others, deleting, a lost code; also without a membership', { skip }, async () => {
  const s = await setup(), one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW), two = await s.call('join', await T(s, A), {}, NOW), three = await s.call('join', await T(s, A), {}, NOW);
  s.world.members = []; s.P.reset();
  await s.call('leave', dev(three), {}, NOW);
  assert.equal((await s.call('load', dev(three), {}, NOW)).error, 'device');
  assert.equal((await s.call('others', dev(one), {}, NOW)).devices, 1);
  assert.equal((await s.call('load', dev(two), {}, NOW)).error, 'device');
  assert.equal((await s.call('wipe', dev(one), {}, NOW)).ok, 1);
  assert.equal(rows(s, 'SELECT * FROM bundles').length + rows(s, 'SELECT * FROM chars').length + rows(s, 'SELECT * FROM devices').length, 0);
  s.world.members = [{ kind: 'character', id: A, tier: 'VIP' }]; s.P.reset();
  await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW);
  assert.equal((await s.call('reset', await T(s, A, { owner: 'somebody-else' }), {}, NOW)).ok, 1);
  assert.equal(rows(s, 'SELECT * FROM bundles').length, 1, 'the buyer deletes nothing of the old owner');
});

test('limits: saves a day, devices, switched off', { skip }, async () => {
  const s = await setup(); let one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW), rev = 1;
  for (let i = 0; i < s.P.LIMIT.saves; i++) rev = (await s.call('save', dev(one), { rev, doc: DOC }, NOW)).rev;
  assert.equal(rev, s.P.LIMIT.saves + 1);
  assert.equal((await s.call('save', dev(one), { rev, doc: DOC }, NOW)).error, 'day');
  assert.equal((await s.call('save', dev(one), { rev, doc: DOC }, NOW + s.P.DAY)).rev, rev + 1);
  for (let i = 0; i < 12; i++) await s.call('join', await T(s, A), {}, NOW + i);
  assert.equal(rows(s, 'SELECT * FROM devices').length, s.P.LIMIT.devices);
  one = await s.call('join', await T(s, A), {}, NOW + 99);
  s.env.OPEN = '0';
  assert.equal((await s.call('load', dev(one), {}, NOW)).error, 'closed');
  assert.equal((await s.call('peek', await T(s, A), {}, NOW)).error, 'closed');
  assert.equal((await s.call('wipe', dev(one), {}, NOW)).ok, 1, 'deleting always works');
  s.env.DB = null;
  assert.equal((await s.call('load', dev(one), {}, NOW)).error, 'store');
});

test('any page may ask, and an old browser gets its answer to OPTIONS', { skip }, async () => {
  const s = await setup(), r = await s.P.handle(new Request('https://store.example/load', { method: 'OPTIONS' }), s.env, NOW, s.get);
  assert.equal(r.status, 204); assert.match(r.headers.get('access-control-allow-headers'), /Authorization/);
});

test('only the two sync scopes together open any login path', { skip }, async () => {
  const s = await setup(), wp = 'esi-ui.write_waypoint.v1', plain = await T(s, A, { scp: 'publicData' });
  for (const path of ['peek', 'join', 'reset']) {
    const r = await s.call(path, plain, {}, NOW);
    assert.deepEqual([r.status, r.error], [403, 'scope'], path);
  }
  for (const scp of [[wp], [wp, wp], ['publicData', 'publicData'], ['publicData', wp, 'esi-location.read_location.v1']])
    assert.equal((await s.call('peek', await T(s, A, { scp }), {}, NOW)).error, 'scope');
  const one = await s.call('join', await T(s, A, { scp: [wp, 'publicData'] }), { new: 1, doc: DOC }, NOW);
  const r = await s.call('add', dev(one), { token: await s.token(B, { scp: 'publicData' }, NOW) }, NOW);
  assert.deepEqual([r.status, r.error], [403, 'scope']);
  assert.equal((await s.call('load', dev(one), {}, NOW)).status, 200);
});

test('another device removes the other character just before the delete', { skip }, async () => {
  const s = await setup(), one = await s.call('join', await T(s, A), { new: 1, doc: DOC }, NOW);
  await s.call('add', dev(one), { token: await s.token(B, {}, NOW) }, NOW);
  const db = s.env.DB, prepare = db.prepare;
  db.prepare = (q) => {
    if (q.startsWith('DELETE FROM chars WHERE id')) db.db.prepare('DELETE FROM chars WHERE id = ?').run(B);
    return prepare(q);
  };
  const r = await s.call('remove', dev(one), { char: A }, NOW);
  assert.deepEqual([r.status, r.error], [409, 'last']);
  assert.deepEqual(rows(s, 'SELECT id FROM chars').map((x) => x.id), [A]);
});
