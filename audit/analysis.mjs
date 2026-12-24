export default async function ({ ctx, open, shot, scan, metrics, gc, closeDialogs, wait, R, hosts }) {
  const jobs = [['silver', { id: 95465499, name: 'CCP Bartender' }, 'pc', 'ko', [['character', 2115848793, 'Enso Mighty']]],
    ['member', { id: 2115848793, name: 'Enso Mighty' }, 'pc', 'ko', [['alliance', 99003581, 'Fraternity.'], ['corporation', 98575203, 'Dark Venture Corporation'], ['character', 2122576268, 'misterrabbit']]],
    ['phone', { id: 95465499, name: 'CCP Bartender' }, 'phone', 'en', [['character', 2115848793, 'Enso Mighty']]]];
  await Promise.all(jobs.slice(0, 1).map(run)); for (const j of jobs.slice(1)) await run(j);
  async function run([name, me, kind, lang, targets]) {
    const c = await ctx(kind, { lang, me }), p = await open(c, '#utab-opi'), O = R[name] = {};
    await wait(5000); await closeDialogs(p); await p.evaluate(() => document.getElementById('utab-opi') && document.getElementById('utab-opi').click()); await wait(2500);
    O.tier = await p.evaluate(() => Promise.resolve(window.WCSSO.member()).then((m) => JSON.stringify(m)).catch((e) => String(e)));
    for (const [k, id, nm] of targets) {
      const n0 = p.log.reqs.length, t = Date.now(), m0 = await metrics(p), key = k + '-' + id; O[key] = {};
      try {
        await p.evaluate((x) => { window.__done = 0; window.__first = 0; Promise.resolve(window.WCOpIntel.open(x)).then(() => { window.__done = performance.now(); }, (e) => { window.__done = String(e); }); }, { kind: k, id, name: nm });
        for (let i = 0; i < 180 && !(await p.evaluate(() => window.__done)); i++) await wait(500);
        O[key].ms = Date.now() - t; O[key].done = await p.evaluate(() => window.__done);
        const m1 = await metrics(p); O[key].cpu = +(m1.task - m0.task).toFixed(2); O[key].script = +(m1.script - m0.script).toFixed(2); O[key].heap = m1.heap; O[key].nodes = m1.nodes;
        O[key].reqs = p.log.reqs.length - n0; O[key].hosts = hosts(p.log.reqs.slice(n0)); await wait(1500);
        O[key].text = await p.evaluate(() => document.getElementById('opi').innerText.replace(/[ \t]+/g, ' ').slice(0, 9000));
        O[key].scan = await scan(p); await shot(p, 'an-' + name + '-' + key);
        const el = await p.$('#opi'); if (el) await el.screenshot({ path: 'out/an-full-' + name + '-' + key + '.jpg', type: 'jpeg', quality: 55 }).catch(() => {});
        O[key].slides = await p.evaluate(() => document.querySelectorAll('#opi [data-slide],#opi .opi-slide').length);
      } catch (e) { O[key].fail = e.message.slice(0, 300); }
    }
    O.long = await p.evaluate(() => window.__lt.filter((x) => x[1] > 150).slice(0, 30)); O.errors = [...new Set(p.log.errors)].slice(0, 30); O.bad = [...new Set(p.log.bad)].slice(0, 30); await c.close();
  }
}
