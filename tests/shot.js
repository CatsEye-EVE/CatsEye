const { serve, chrome } = require('./optell-browser.test.js'), { execFile } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  for (const [name, w, h] of [['phone', 390, 844], ['pc', 1200, 900]]) for (const stop of ['form', 'result', 'owner']) {
    const at = await serve({ after() {} }, w, 'ko'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 's-')), f = path.join(dir, 'a.png');
    await new Promise((r) => execFile(chrome, ['--headless', '--hide-scrollbars', '--no-first-run', '--user-data-dir=' + dir, '--window-size=' + Math.max(w, 520) + ',' + h, '--force-device-scale-factor=' + (w < 500 ? 2 : 1), '--virtual-time-budget=60000', '--screenshot=' + f, at + '/all?stop=' + stop], { timeout: 90000 }, (e, o, x) => { if (!fs.existsSync(f)) console.log('FAIL', name, stop, String(e), x.slice(-500)); r(); }));
    if (fs.existsSync(f)) { const b = fs.readFileSync(f).toString('base64'); console.log('SHOT ' + name + '-' + stop); for (let i = 0; i < b.length; i += 4000) console.log('B64 ' + b.slice(i, i + 4000)); console.log('END'); }
  }
  setTimeout(() => process.exit(0), 3000);
})();
