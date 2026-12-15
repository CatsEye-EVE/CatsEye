# AI collaboration and handoff

Owner: Enso Mighty.

## Responsibilities
- Claude: application features, UI/UX, fixes and performance.
- GPT: SEO, public content, branding, community and growth.
- Owner: priorities and release decisions.

## Workflow
- Read this file and CONTRIBUTING.md before editing. Refresh main; local users should pull --rebase with a clean working tree.
- Owner permits coordinated direct commits to main by GPT and Claude. Use branches for risky or overlapping changes; external contributors follow CONTRIBUTING.md.
- Check current files and recent commits before writing. Never force-push or overwrite concurrent changes. Coordinate shared files, especially pages.yml.
- Run applicable tests; report unrun tests explicitly. Do not edit data/coalitions.json manually or bump desktop versions for web-only SEO.
- Prefix commits with [GPT][SEO], [Claude][Feature], or an accurate agent/scope label.
- After each batch, record date, agent, commit references, changed files, purpose, tests, outstanding issues and next steps here. Re-read before updating.
- Never include credentials, tokens or private analytics in this public document.

## Handoff log

### 2026-12-15 — GPT — coordination setup
- Establish shared workflow; no application or deployment changes.
- Existing pages.yml generates metadata, canonical URLs, JSON-LD, sitemap and seven static language guides. Preserve these mechanisms.
- Next: inspect guide/about content and build useful static feature landing pages with internal links and sitemap integration.
- Google and Bing webmaster registration already completed per owner. Preserve verification. Indexing and deployment tests outstanding.

- Coordination commits: `27d07ed91be48d30e3886027940951f46184a545` (AI_HANDOFF.md), `d9b467d49609bff5c8b2764c2bf3b34803968f91` (CONTRIBUTING.md). Documentation-only changes; application tests not run.
