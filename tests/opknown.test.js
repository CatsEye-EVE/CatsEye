'use strict';
// app/opknown.js with data/known.js: known commanders, creators and tournament alliances. Made-up pilots only.
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), j = (x) => JSON.parse(JSON.stringify(x));
function load(files, known) { const ctx = { Date, Math, JSON, Promise, console, Intl, URL, setTimeout, clearTimeout, WC_KNOWN: known }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx); files.forEach((f) => vm.runInContext(read(f), ctx, { filename: f })); return ctx; }
const POST = 'https://forums.eveonline.com/t/1/2', K = { v: 1, to: '2026-12-23', tours: 5, fc: [11, 12], media: { 12: [['s', 'https://www.twitch.tv/made_up']], 13: [['y', POST]], 14: [['y', 'https://example.com/x"><b>']] }, at: { 77: [1, 'XXI', 3], 78: [0, 'XX', 1], 79: [8, 'XXII', 2] }, flewIn: ['XX', 'XXI', 'XXII'], flew: { 5: [12, 15], 2: [16] } };

test('marks: the list stands before what the killmails say and names the kind of channel', () => {
  const W = load(['app/opknown.js'], K).WCKnown;
  assert.deepStrictEqual(j([W.marks(11), W.marks(12), W.marks(13), W.marks(99), W.marks(15)]), [['fc'], ['fc', 'media', 'at'], ['tube'], [], ['at']]);
  assert.deepStrictEqual(j([W.flew(12), W.flew(16), W.flew(99)]), [['XX', 'XXII'], ['XXI'], []], 'the tournaments, the oldest first');
  assert.deepStrictEqual(j(W.join(11, ['tackle', 'fc'])), ['fc', 'tackle'], 'never twice');
  assert.deepStrictEqual(j(W.join(13, ['media', 'dps'])), ['tube', 'dps'], 'a channel in the bio is the same channel');
  assert.deepStrictEqual(j(W.join(99, ['media'])), ['media']); assert.deepStrictEqual(j(W.join(99)), []);
});

test('without the list nothing changes, and it is asked for once', async () => {
  const ctx = load(['app/opknown.js']), W = ctx.WCKnown, asked = [];
  assert.deepStrictEqual(j([W.marks(11), W.join(11, ['fc']), W.about('character', 11, 77)]), [[], ['fc'], { list: [], fc: false, flew: [], src: 'https://zkillboard.com/character/11/region/10000004/', to: '', at: null }]);
  await W.load((f) => { asked.push(f); return Promise.reject(new Error('offline')); });
  assert.deepStrictEqual(j(W.marks(11)), []);
  await W.load((f) => { asked.push(f); ctx.WC_KNOWN = K; return Promise.resolve(); }); await W.load(() => { asked.push('again'); });
  assert.deepStrictEqual(asked, ['data/known.js', 'data/known.js']); assert.deepStrictEqual(j(W.marks(11)), ['fc'], 'a list that comes later is read');
});

test('the card: channels with their page, the tournament of the alliance, no address from elsewhere', () => {
  const ctx = load(['app/i18n.js', 'app/opknown.js', 'app/oprisk.js', 'app/opintel.js'], K), TX = ctx.WCText, L = ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr'];
  const W = ctx.WCKnown;
  assert.deepStrictEqual(j(W.about('character', 13, 79)), { list: [{ tag: 'youtuber', src: POST, post: true }], fc: false, flew: [], src: 'https://zkillboard.com/character/13/region/10000004/', to: '2026-12-23', at: null }, 'a member of a tournament alliance who never flew there');
  assert.deepStrictEqual(j(W.about('character', 16, 79).at), { best: 8, name: 'XXII', n: 2, of: 5, own: false }, 'who flew there sees how the alliance did as well');
  assert.strictEqual(W.about('character', 14).list[0].src, ''); assert.strictEqual(W.about('alliance', 77).at.own, true);
  assert.deepStrictEqual(j(W.about('corporation', 11, 78)), { list: [], fc: false, flew: [], src: 'https://zkillboard.com/character/11/region/10000004/', to: '2026-12-23', at: null }, 'a corporation with the number of a pilot is no pilot');
  const src = read('app/i18n.js'); ['opi.nb.tube', 'opi.k.chan', 'opi.k.post', 'opi.k.src', 'opi.at.1', 'opi.at.2', 'opi.at.3', 'opi.at.top', 'opi.at.out', 'opi.at.ally', 'opi.at.n', 'opi.at.nA', 'opi.at.q', 'opi.at.km', 'opi.at.flewQ', 'opi.nb.at', 'opi.mk.at'].forEach((k) => {
    const m = src.split(`    '${k}': [`); assert.strictEqual(m.length, 2, k);
    const row = vm.runInNewContext('[' + m[1].slice(0, m[1].indexOf('],\n')) + ']'); assert.strictEqual(row.length, L.length, k); assert.ok(row.every(Boolean), k);
    const holes = row.map((x) => (x.match(/\{\d\}/g) || []).sort().join()); assert.ok(holes.every((x) => x === holes[0]), k);
  });
  assert.ok(TX);
  assert.deepStrictEqual(j(W.about('character', 12).flew), ['XX', 'XXII']); assert.deepStrictEqual(j(W.about('alliance', 12).flew), [], 'an alliance with the number of a pilot is no pilot');
});

test('the line for a local list: counted, linked, names as text, nothing for nobody', () => {
  const W = load(['app/opknown.js'], K).WCKnown, t = (k) => k, L = [{ id: 11, name: '<i>Made Up' }, { id: 12, name: 'Other One' }, { id: 99, name: 'Nobody' }];
  const h = W.html(L, t, String); assert.strictEqual((h.match(/opl-known/g) || []).length, 3, 'commanders, streamers and tournament pilots'); assert.match(h, /opi-n-at">opi\.nb\.at<\/span><\/span><span class="num">1</);
  assert.match(h, /opi-n-fc">opi\.nb\.fc<\/span><\/span><span class="num">2<\/span> <a class="zk" href="https:\/\/zkillboard\.com\/character\/11\/"/); assert.ok(h.includes('&lt;i&gt;Made Up') && !h.includes('<i>') && !h.includes('Nobody'));
  assert.strictEqual(W.html([{ id: 99, name: 'Nobody' }], t, String), '');
  const many = load(['app/opknown.js'], { fc: Array.from({ length: 20 }, (x, i) => i + 1) }).WCKnown.html(Array.from({ length: 20 }, (x, i) => ({ id: i + 1, name: 'P' + i })), t, String);
  assert.match(many, / \+8<\/p>$/);
});

test('a streamer\'s mark leads to the channel: from the list, from the bio, else to their own post, never elsewhere', () => {
  const W = load(['app/opknown.js'], K).WCKnown, TV = 'https://www.twitch.tv/own_bio', YT = 'https://www.youtube.com/@own_bio', t = (k) => k;
  assert.deepStrictEqual(j(W.chan(12, 'media', TV)), { src: 'https://www.twitch.tv/made_up', post: false }, 'the channel on the list goes first');
  assert.deepStrictEqual(j([W.chan(13, 'tube'), W.chan(13, 'tube', YT), W.chan(13, 'tube', TV)]), [{ src: POST, post: true }, { src: YT, post: false }, { src: POST, post: true }], 'a post gives way to a channel of the same kind');
  assert.deepStrictEqual(j(W.chan(99, 'media', YT)), { src: YT, post: false }, 'a pilot who is not on the list');
  assert.deepStrictEqual([W.chan(99, 'media'), W.chan(14, 'tube'), W.chan(12, 'fc', TV), W.chan(99, 'media', 'https://example.com/x'), W.chan(99, 'media', 'https://www.twitch.tv/x"><b>')], [null, null, null, null, null]);
  assert.strictEqual(W.link('media', t, W.chan(12, 'media')), '<a class="opi-neon opi-n-media" href="https://www.twitch.tv/made_up" target="_blank" rel="noopener" title="opi.k.chan">opi.nb.media ↗</a>');
  const h = W.html([{ id: 12, name: 'Other <One' }, { id: 13, name: 'Maker' }, { id: 14, name: 'No Page' }], t, String);
  assert.ok(h.includes('href="https://www.twitch.tv/made_up"') && h.includes('aria-label="Other &lt;One: opi.k.chan"') && h.includes('title="opi.k.post"')); assert.strictEqual((h.match(/↗/g) || []).length, 2);
});

test('the channel in a bio: Twitch and YouTube only, and none when the name is not clear', () => {
  const f = load(['app/opintel.js'], K).WCOpIntel.channelOf;
  const yes = { 'live: twitch.tv/Some_Pilot.': 'https://www.twitch.tv/Some_Pilot', '<font size="12"><a href="https://www.twitch.tv/pilot/about">x</a>': 'https://www.twitch.tv/pilot', '<url=http://m.youtube.com/channel/UCab-c_D>y</url>': 'https://www.youtube.com/channel/UCab-c_D',
    'YouTube.com/@Made.Up and more': 'https://www.youtube.com/@Made.Up', 'clips.twitch.tv/Funny then twitch.tv/pilot': 'https://www.twitch.tv/pilot', 'https://evil.example/?u=https://www.twitch.tv/pilot': 'https://www.twitch.tv/pilot' };
  Object.entries(yes).forEach(([text, url]) => assert.strictEqual(f(text), url, text));
  ['', null, 'twitch.tv/videos/123', 'twitch.tv/popout/pilot/chat', 'clips.twitch.tv/Funny', 'nottwitch.tv/pilot', 'youtube.com/watch?v=abc', 'https://youtube.com/@Made한글', 'youtube.com/@%ED%95%9C', 'twitch.tv/a-b', 'twitch.tv/ab'].forEach((text) => assert.strictEqual(f(text), '', String(text)));
});

test('data/known.js: ids and public pages only, no names, and every build carries it', () => {
  const ctx = {}; ctx.window = ctx; vm.runInNewContext(read('data/known.js'), ctx); const D = j(ctx.WC_KNOWN);
  assert.deepStrictEqual(Object.keys(D).sort(), ['at', 'fc', 'flew', 'flewIn', 'media', 'to', 'tours', 'v']); assert.match(D.to, /^\d{4}-\d\d-\d\d$/);
  assert.ok(D.fc.every((x) => Number.isInteger(x) && x > 9e7) && new Set(D.fc).size === D.fc.length);
  Object.entries(D.media).forEach(([id, l]) => { assert.ok(+id > 9e7 && l.length); l.forEach((x) => { assert.strictEqual(x.length, 2); assert.match(x[0], /^[sy]$/); assert.match(x[1], /^https:\/\/(www\.twitch\.tv\/|www\.youtube\.com\/|forums\.eveonline\.com\/t\/)[\w@./-]+$/); }); });
  Object.entries(D.at).forEach(([id, a]) => { assert.ok(+id > 9e7); assert.ok(Number.isInteger(a[0]) && a[0] <= 16 && /^X[VIX]+$/.test(a[1]) && a[2] >= 1 && a[2] <= D.tours, id); });
  assert.ok(D.flewIn.length >= 10 && D.flewIn.every((t) => /^X[VIX]+$/.test(t)) && new Set(D.flewIn).size === D.flewIn.length);
  const flew = Object.values(D.flew).flat(); assert.ok(flew.every((x) => Number.isInteger(x) && x > 9e7) && new Set(flew).size === flew.length); assert.ok(Object.keys(D.flew).every((m) => +m > 0 && +m < 1 << D.flewIn.length));
  assert.ok(read('data/known.js').length < 60000);
  ['app/opknown.js', 'data/known.js'].forEach((f) => { assert.ok(read('desktop-map/scripts/prepare-web.js').includes(`'${f}'`), f); assert.ok(read('.github/workflows/build.yml').includes(`- '${f}'`), f); });
  assert.match(read('.github/workflows/pages.yml'), /'app\/opknown\.js',/);
});
