// Offline preview only. Never write patch history or invoke release workflows.
'use strict';
const {releaseNotice} = require('../app/promo');
const langs = ['ko','en','ru','ja','de','es','fr'];
const url = v => 'https://github.com/CatsEye-EVE/CatsEye/releases/tag/v' + v;
const norm = s => typeof s === 'string' ? s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'') : '';

function preview(history, releases, target, picks = []) {
  if (!/^[1-9]\d*\.0\.0$/.test(target)) throw Error('Expected a major version');
  const start = history.patches.findIndex(p => p.v === target);
  if (start < 0) throw Error('Missing target');
  const rows = history.patches.slice(start), major = rows[0], stable = new Map();
  for (const r of releases) {
    if (r.draft !== false || r.prerelease !== false || !/^v\d+\.\d+\.\d+$/.test(r.tag_name)) continue;
    const v = r.tag_name.slice(1);
    if (r.html_url !== url(v) || !Number.isFinite(Date.parse(r.published_at))) continue;
    if (stable.has(v) && stable.get(v) !== r.published_at) throw Error('Conflicting release ' + v);
    stable.set(v,r.published_at);
  }
  const before = stable.has(target) ? Date.parse(stable.get(target)) : Date.now();
  const previous = Number(target.split('.')[0])-1;
  const eligible = rows.slice(1).filter(p => p.v.split('.')[0] === String(previous) &&
    p.v !== previous+'.0.0' && p.url === url(p.v) && Date.parse(stable.get(p.v)) < before);
  const byVersion = new Map(eligible.map(p=>[p.v,p]));
  if (byVersion.size !== eligible.length) throw Error('Duplicate history');
  const titles = langs.map(l=>new Set([norm(major.title[l])]));
  const selected = [], series = new Set();
  // Prefer feature releases, then recent fixes. Avoid filling the list with a single series.
  const candidates = picks.length ? picks.map(v=>byVersion.get(v)) :
    eligible.slice().sort((a,b)=>Number(b.v.endsWith('.0'))-Number(a.v.endsWith('.0')) ||
      b.v.localeCompare(a.v,'en',{numeric:true}));
  for (const p of candidates) {
    if (!p) throw Error('Unverified source');
    const minor = p.v.split('.')[1];
    if (!picks.length && series.has(minor)) continue;
    const keys = langs.map(l=>norm(p.title?.[l]));
    if (keys.some((key,i)=>!key || titles[i].has(key) || norm(major.text[langs[i]]).includes(key))) {
      if (picks.length) throw Error('Duplicate or missing title');
      continue;
    }
    keys.forEach((key,i)=>titles[i].add(key));
    series.add(minor);
    selected.push(p);
    if (!picks.length && selected.length === 5) break;
  }
  const recap = selected.map(p=>p.v);
  const notice = releaseNotice({published:target,patches:[{...major,recap},...rows.slice(1)]});
  return {previewOnly:true, target, recap,
    sources:selected.map(p=>({version:p.v,url:p.url,published_at:stable.get(p.v)})),
    title:notice.title, text:notice.text};
}
module.exports = preview;
if (require.main === module) {
  const [target,...files] = process.argv.slice(2);
  const cut = files.indexOf('--pick');
  const picks = cut < 0 ? [] : files.splice(cut).slice(1);
  const releases = files.flatMap(f=>JSON.parse(require('node:fs').readFileSync(f,'utf8')));
  console.log(JSON.stringify(preview(require('../data/patches.json'),releases,target,picks),null,2));
}
