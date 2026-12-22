'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./helpers');
const { announcement, patchAnnouncement, send } = require('../tools/discord-release.js');

const repo = 'CatsEye-EVE/CatsEye';
const hook = 'https://discord.com/api/webhooks/123/test-only';
const notes = [
  { id: 'patch-1.0.0', text: { en: 'Previous release' } },
  { id: 'patch-1.0.1', title: { en: "Cat's Eye 1.0.1" }, text: { en: 'New map @everyone' } }
];

test('desktop publishing calls Discord only on a new release, manual publishing still works', () => {
  const build = read('.github/workflows/build.yml');
  const notify = read('.github/workflows/catseye-release.yml');
  assert.match(build, /gh release view[^]*?exit 0[^]*?gh release create[^]*?echo "tag=\$tag"[^]*?echo "published=true"/);
  const job = build.split('\n  discord:')[1].split('\n  linux:')[0];
  assert.match(job, /needs: windows/);
  assert.match(job, /if: needs\.windows\.outputs\.published == 'true'/);
  assert.ok(job.includes('uses: ./.github/workflows/catseye-release.yml'));
  assert.ok(job.includes('needs.windows.outputs.tag'));
  assert.ok(job.includes('secrets.CATSEYE_RELEASE_WEBHOOK'));
  assert.match(notify, /release:\s+types: \[published\]/);
  assert.match(notify, /workflow_call:/);
  assert.ok(notify.includes('inputs.tag || github.event.release.tag_name'));
  assert.ok(notify.includes('node tools/discord-release.js'));
});

test('automatic announcement links the exact tag and uses only its patch notes without pings', () => {
  const message = announcement('v1.0.1', repo, notes);
  assert.deepEqual(message.allowed_mentions, { parse: [] });
  assert.equal(message.embeds.length, 1);
  const [embed] = message.embeds;
  assert.equal(embed.title, "Cat's Eye 1.0.1");
  assert.equal(embed.url, 'https://github.com/' + repo + '/releases/tag/v1.0.1');
  assert.equal(embed.description, 'New map @everyone');
});

test('no matching notice falls back to the release or a neutral new version message', () => {
  const [fallback] = announcement('v1.0.2', repo, notes).embeds;
  assert.equal(fallback.title, "Cat's Eye 1.0.2");
  assert.equal(fallback.description, "A new Cat's Eye release is available.");
  assert.throws(() => announcement('', repo, notes), /Missing release tag/);
  const release = { name: 'N'.repeat(500), body: 'B'.repeat(5000), html_url: 'https://github.com/' + repo + '/releases/tag/beta' };
  const [manual] = announcement('beta', repo, [], release).embeds;
  assert.equal(manual.url, release.html_url);
  assert.equal(manual.title, 'N'.repeat(256));
  assert.equal(manual.description, 'B'.repeat(4000));
});

test('one POST asks for confirmation and keeps the exact message', async () => {
  const message = announcement('v1.0.1', repo, notes);
  const calls = [];
  await send(hook, message, async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: 200 };
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.href, hook + '?wait=true');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.redirect, 'error');
  assert.deepEqual(JSON.parse(calls[0].options.body), message);
});

test('missing configuration or failed delivery is visible without logging a webhook', async () => {
  let calls = 0;
  const offline = async () => { calls++; throw new Error('Failed to reach ' + hook); };
  await assert.rejects(send('', {}, offline), /not configured/);
  await assert.rejects(send('https://example.org', {}, offline), /Invalid Discord/);
  assert.equal(calls, 0);
  await assert.rejects(send(hook, {}, offline), e => e.message.includes('request failed') && !e.message.includes(hook));
  assert.equal(calls, 1);
  await assert.rejects(send(hook, {}, async () => ({ ok: false, status: 429 })), /HTTP 429/);
});

test('release workflow renders the exact tag from localized history without sending', () => {
  const {patchAnnouncement} = require('../tools/discord-release');
  const {patches} = require('../data/patches.json');
  const workflow = read('.github/workflows/catseye-release.yml');
  assert.ok(workflow.includes('data/patches.json'));
  assert.ok(!workflow.includes('data/banners.json'));
  for (const version of ['4.0.3','4.1.0','4.1.1']) {
    const p = patches.find(x=>x.v===version);
    const {embeds:[e]} = patchAnnouncement('v'+version, repo, patches);
    assert.equal(e.title,"Cat's Eye "+version+' · '+p.title.en);
    assert.equal(e.description,p.text.en);
    assert.equal(e.url,p.url);
  }
  assert.throws(()=>patchAnnouncement('v99.0.0',repo,patches), /Missing English/);
  assert.throws(()=>patchAnnouncement('v1.0.1',repo,[{v:'1.0.1',title:{en:'X'},text:{en:' '}}]), /Missing English/);
});

test('the announcement of the current version carries its whole patch note', () => {
  const { patches } = JSON.parse(read('data/patches.json'));
  const [embed] = patchAnnouncement('v' + patches[0].v, repo, patches).embeds;
  assert.equal(embed.description, patches[0].text.en, patches[0].text.en.length + ' characters, over the 4,000 that are sent');
});
