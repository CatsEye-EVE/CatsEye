// A single message for the release, independent of the community bot and in-app alerts.
'use strict';

function patchAnnouncement(tag, repository, patches, release) {
  const version = tag.replace(/^v/, '');
  const patch = patches.find(p => p.v === version);
  if (!patch?.title?.en?.trim() || !patch?.text?.en?.trim()) {
    throw new Error('Missing English patch notes for ' + tag);
  }
  const note = {id: 'patch-' + version, title: {en: "Cat's Eye " + version + ' · ' + patch.title.en}, text: patch.text};
  return announcement(tag, repository, [note], release);
}

function announcement(tag, repository, notices, release) {
  if (!tag) throw new Error('Missing release tag');
  const version = tag.replace(/^v/, '');
  const note = notices.find(n => n.id === 'patch-' + version);
  // The desktop release body is mostly installation instructions and checksums.
  // Only use app patch notes for this exact version, never the previous release.
  const title = note?.title?.en || release?.name || "Cat's Eye " + version;
  const description = note?.text?.en || release?.body || "A new Cat's Eye release is available.";
  const url = release?.html_url || 'https://github.com/' + repository + '/releases/tag/' + encodeURIComponent(tag);
  return {
    allowed_mentions: { parse: [] },
    embeds: [{ title: title.slice(0, 256), url, description: description.slice(0, 4000), color: 3447003 }]
  };
}

async function send(webhook, payload, post = fetch) {
  if (!webhook) throw new Error('CATSEYE_RELEASE_WEBHOOK is not configured');
  if (!/^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+(?:\?.*)?$/.test(webhook)) {
    throw new Error('Invalid Discord webhook URL');
  }
  const target = new URL(webhook);
  target.searchParams.set('wait', 'true'); // ask Discord to confirm message creation
  let response;
  try {
    response = await post(target, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'CatsEye-Release-Notifier/1.0' },
      body: JSON.stringify(payload)
    });
  } catch {
    // Network errors may include the webhook token. Don't log or retry an ambiguous delivery.
    throw new Error('Discord request failed. Check the channel before retrying.');
  }
  if (!response.ok) throw new Error('Discord returned HTTP ' + response.status);
}

async function main() {
  const { WEBHOOK, RELEASE_TAG, GITHUB_REPOSITORY, GITHUB_EVENT_PATH } = process.env;
  const { release } = JSON.parse(require('node:fs').readFileSync(GITHUB_EVENT_PATH, 'utf8'));
  const { patches } = require('../data/patches.json');
  await send(WEBHOOK, patchAnnouncement(RELEASE_TAG, GITHUB_REPOSITORY, patches, release));
  console.log('Discord announcement sent for ' + RELEASE_TAG);
}

module.exports = { announcement, patchAnnouncement, send };

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
