// Tells the search engines that take part in IndexNow (Bing, Naver, Yandex, Seznam and others) which pages changed.
// They pass a report on to each other, so one address is enough. https://www.indexnow.org/documentation
//   node tools/indexnow.js pages <site> <base>          prints {address: digest} of the sitemap's pages (build job)
//   node tools/indexnow.js send <pages.json> <sent.json>  reports what differs from the last report (after the deploy)
// The key is public: it is the name and content of a file at the root of the host, in the repository
// catseye-eve.github.io. On another host the same file has to lie at that root too.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const KEY = 'c852ce653cbf3849ca9b15fdc10f460d';
const API = 'https://api.indexnow.org/indexnow';

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1].replace(/&amp;/g, '&'), m[2]]);

// What a visitor reads, without the version tags and hashes that every build of the scripts changes.
function pages(site, base) {
  const out = {};
  for (const [url] of locs(fs.readFileSync(path.join(site, 'sitemap.xml'), 'utf8'))) {
    if (!url.startsWith(base)) throw Error('Address outside the site: ' + url);
    const rel = url.slice(base.length), file = path.join(site, !rel || rel.endsWith('/') ? rel + 'index.html' : rel);
    const html = fs.readFileSync(file, 'utf8').replace(/<script>window\.WC_HASH = [^]*?<\/script>|sha256-[^']+|\?v=[a-f0-9]{10}/g, '');
    out[url] = crypto.createHash('sha256').update(html).digest('hex').slice(0, 16);
  }
  return out;
}

// sent: {address: [digest, day]} of earlier reports. A page goes out at most once a day; a second change waits for the
// next day. An address that is gone is reported too, so that it leaves the index.
function due(now, sent, day) {
  return [...Object.keys(now).filter((u) => !sent[u] || (sent[u][0] !== now[u] && sent[u][1] !== day)),
    ...Object.keys(sent).filter((u) => !(u in now))];
}

async function send(now, sent, { day = new Date().toISOString().slice(0, 10), get = fetch } = {}) {
  const urls = due(now, sent, day);
  if (!urls.length) return { status: 0, urls, sent };
  const host = new URL(urls[0]).host;
  const res = await get(API, {
    method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: KEY, urlList: urls }), signal: AbortSignal.timeout(30000)
  });
  if (res.status !== 200 && res.status !== 202) return { status: res.status, urls, sent };   // all of it again with the next build
  const next = { ...sent };
  for (const u of urls) if (u in now) next[u] = [now[u], day]; else delete next[u];
  return { status: res.status, urls, sent: next };
}

// The root repository's own pages (/d/) have no build to compare: their sitemap's date stands for the content.
async function rootPages(now, get = fetch) {
  const first = Object.keys(now)[0], origin = first && new URL(first).origin;
  try {
    const res = await get(origin + '/sitemap.xml', { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw Error('HTTP ' + res.status);
    return Object.fromEntries(locs(await res.text()).filter(([u]) => u.startsWith(origin + '/') && !(u in now)));
  } catch (e) {
    console.log('Root sitemap not read: ' + e.message);
    return null;
  }
}

async function main([mode, a, b]) {
  if (mode === 'pages') return void process.stdout.write(JSON.stringify(pages(a, b)));
  if (mode !== 'send') throw Error('Use: pages <site> <base> | send <pages.json> <sent.json>');
  const now = JSON.parse(fs.readFileSync(a, 'utf8')), sent = fs.existsSync(b) ? JSON.parse(fs.readFileSync(b, 'utf8')) : {};
  const base = Object.keys(now)[0], root = await rootPages(now);   // the home page comes first in the sitemap
  // unread is not gone: keep what is known of the root's pages until its sitemap answers again
  for (const [u, date] of root ? Object.entries(root) : Object.entries(sent).filter(([u]) => !u.startsWith(base)).map(([u, x]) => [u, x[0]])) now[u] = date;
  const r = await send(now, sent);
  if (r.status === 0) return void console.log('No page changed.');
  if (r.sent === sent) return void console.log(`::warning::IndexNow answered ${r.status}; ${r.urls.length} pages wait for the next build.`);
  fs.writeFileSync(b, JSON.stringify(r.sent));
  console.log(`IndexNow answered ${r.status} for ${r.urls.length} pages:\n` + r.urls.join('\n'));
}

module.exports = { KEY, API, pages, due, send, rootPages };
if (require.main === module) main(process.argv.slice(2)).catch((e) => {
  if (process.argv[2] === 'pages') { console.error(e); process.exitCode = 1; } else console.log('::warning::IndexNow not reached: ' + e.message);
});
