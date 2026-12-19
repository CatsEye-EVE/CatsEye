'use strict';
// The daily live data check (tools/live-check.js, .github/workflows/live-check.yml): it asks ESI with the app's own
// compatibility date, covers each outside source the app reads, only warns for zKillboard's API (which may refuse a
// runner's address), and the workflow opens one issue on failure and closes it once a run passes again.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const tool = fs.readFileSync(path.join(root, 'tools', 'live-check.js'), 'utf8');
const flow = fs.readFileSync(path.join(root, '.github', 'workflows', 'live-check.yml'), 'utf8');

test('the check covers every source and warns only for the one a runner may be refused', () => {
  const { checks } = require('../tools/live-check.js');
  const names = checks.map((c) => c.name);
  assert.equal(new Set(names).size, names.length);
  for (const want of [/ESI status/, /market prices/, /market history/, /market orders/, /Fuzzwork/, /R2Z2/, /zKillboard API/, /EVE-Scout/]) {
    assert.ok(names.some((n) => want.test(n)), String(want));
  }
  assert.deepEqual(checks.filter((c) => c.soft).map((c) => c.name), ['zKillboard API (system stats)']);
  checks.forEach((c) => assert.equal(typeof c.run, 'function'));
});

test('ESI is asked with the date the app uses, and only GET requests are sent', () => {
  const live = fs.readFileSync(path.join(root, 'app', 'live.js'), 'utf8');
  assert.match(tool, /app', 'live\.js'/);
  assert.match(live, /compatibility_date=\d{4}-\d{2}-\d{2}/);
  assert.doesNotMatch(tool, /method:\s*'(POST|PUT|DELETE|PATCH)'/);
});

test('the workflow runs daily, reads the code only, and keeps one issue for failures', () => {
  assert.match(flow, /schedule:\s*\n\s*- cron: '41 12 \* \* \*'/);
  assert.match(flow, /workflow_dispatch:/);
  assert.match(flow, /contents: read/);
  assert.match(flow, /issues: write/);
  assert.doesNotMatch(flow, /contents: write|pages: write|releases/);
  assert.match(flow, /title="Live data check failed"/);
  assert.match(flow, /state=closed/);
  assert.match(flow, /if: steps\.run\.outcome == 'failure'\s*\n\s*run: exit 1/);
});
