// copy the page and its data into web/ for packaging; the page scripts (app/*.js) are minified there
// (tools/minify.js), the data files are not. --plain keeps them readable, for npm start.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const web = path.resolve(__dirname, '..', 'web');
const files = ['map.html', 'app/map.js', 'app/map.css', 'app/i18n.js', 'app/page-text.js', 'app/live.js', 'app/winstate.js', 'app/coal.js', 'app/bzip2.js', 'app/mark.png', 'assets/map-start.webp', 'app/enso.webp',
  'app/version.js', 'app/mkt.js', 'app/mktview.js', 'app/economy.js', 'app/economy-view.js', 'app/economy-text.js', 'app/economy-worker.js', 'data/factory.js', 'app/draw.js', 'app/daily.js', 'app/roomlock.js', 'app/pi.js', 'app/promo.js', 'app/opintel.js', 'app/opmbx.js', 'app/oprisk.js', 'app/opcombat.js', 'app/opinsight.js', 'app/opplace.js', 'app/opfit.js', 'app/activity.js', 'app/activity.css', 'app/oplocal.js', 'app/localact.js', 'app/opgroup.js', 'app/opcorp.js', 'app/opknown.js', 'app/optell.js', 'app/admin-reports.js', 'app/admin-days.js', 'app/sync.js', 'app/syncwin.js', 'app/opshare.js', 'app/shot.js', 'data/combat.js', 'data/place.js', 'data/known.js', 'data/map.js', 'data/map_live.js',
  'data/items.js', 'data/items_ko.js', 'data/items_ru.js', 'data/items_ja.js', 'data/items_de.js', 'data/items_es.js', 'data/items_fr.js',
  'data/sysinfo.js', 'data/gates.js', 'data/ships.js', 'data/entities.js', 'app/killfeed.js', 'app/live-intel.js', 'app/intel-alerts.js', 'app/alert-delivery.js', 'app/server-up.js', 'app/refresh-schedule.js', 'app/map-settings.js', 'app/et-hours.js', 'app/update-controller.js', 'app/map-layers.js', 'app/pilot-watch.js', 'app/pilots.js', 'app/compact.js', 'app/livewar.js', 'app/pvplog.js', 'app/pvpview.js', 'app/pvpreport.js', 'app/pvp3d.js', 'app/sso.js', 'app/assets.js', 'app/ledger.js', 'app/net.js', 'app/gank.js', 'app/haul-report.js', 'app/appraisal.js', 'app/refine.js', 'app/lpstore.js', 'app/lprank.js', 'app/sale.js', 'data/lpstore.js', 'data/reproc.js', 'data/npc.js', 'data/tank.js', 'app/whref.js', 'data/whsites.js', 'app/fieldref.js', 'app/legal.js', 'app/intelmodel.js', 'app/util.js', 'app/viewport.js', 'app/fatigue.js', 'app/risk-trend.js', 'app/gate-risk.js', 'app/route-view.js', 'app/route-layers.js', 'app/route.js', 'app/nexum.js', 'app/chain.js', 'data/wh.js', 'app/admin.js', 'app/manifest.webmanifest', 'assets/favicon-32.png', 'assets/icon-192.png', 'app/fonts.css', 'app/theme.js'];
const dirs = ['assets/fonts'];

fs.rmSync(web, { recursive: true, force: true });
for (const f of files) {
  const from = path.join(root, f);
  const to = path.join(web, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}
for (const d of dirs) fs.cpSync(path.join(root, d), path.join(web, d), { recursive: true });
console.log('web/ ready:', files.length, 'files and', dirs.join(', '));

if (!process.argv.includes('--plain')) {
  const scripts = files.filter((f) => /^app\/[^/]+\.js$/.test(f)).map((f) => path.join(web, f));
  require(path.join(root, 'tools', 'minify.js')).minifyFiles(scripts).then((r) => {
    console.log(`web/ scripts minified: ${r.files} files, ${(r.before / 1024).toFixed(0)} KB -> ${(r.after / 1024).toFixed(0)} KB`);
  }, (e) => { console.error('minify failed: ' + e.message); process.exit(1); });
}
