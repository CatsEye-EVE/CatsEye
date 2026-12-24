
export default async function ({ ctx, open, shot, scan, metrics, closeDialogs, wait, R }) {
  { const c = await ctx('pc', { lang: 'ko' }), p = await open(c), O = R.map = { modes: {} }; await wait(6000); await closeDialogs(p);
    for (const m of ['sec', 'sov', 'coal', 'k7', 'k90', 'h', 'fw', 'ins', 'bm']) { const n = p.log.errors.length; O.modes[m] = await p.evaluate(async (k) => { const e = document.querySelector('.modes [data-mode="' + k + '"]'); if (!e) return 'none'; const t = performance.now(); e.click(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return [Math.round(performance.now() - t), e.getAttribute('aria-checked')]; }, m); await wait(1200); O.modes[m].push(p.log.errors.slice(n).filter((x) => !/404/.test(x))); await shot(p, 'mode-' + m); }
    const t0 = await metrics(p); await p.mouse.move(700, 450); for (let i = 0; i < 40; i++) { await p.mouse.wheel(0, i < 20 ? -120 : 120); await wait(30); } await p.mouse.down(); for (let i = 0; i < 60; i++) { await p.mouse.move(700 + 4 * i, 450 + 2 * i); await wait(16); } await p.mouse.up(); const t1 = await metrics(p); O.pan = { cpu: +(t1.task - t0.task).toFixed(2), long: await p.evaluate(() => window.__lt.slice(-6)) };
    O.gear = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => /설정/.test(x.title + x.innerText + (x.getAttribute('aria-label') || ''))); return b.map((x) => x.id + '|' + x.className + '|' + x.innerText.slice(0, 20)); });
    O.set = []; for (const g of O.gear.slice(0, 4)) { const id = g.split('|')[0]; if (!id) continue; await p.evaluate((i) => document.getElementById(i).click(), id); await wait(700); O.set.push([id, await p.evaluate(() => [...document.querySelectorAll('dialog[open],[popover]:popover-open,.pop:not([hidden])')].map((d) => d.innerText.replace(/\s+/g, ' ').slice(0, 700)))]); await shot(p, 'set-' + id); await closeDialogs(p); }
    O.scan = await scan(p); O.errors = [...new Set(p.log.errors)].filter((x) => !/404/.test(x)); await c.close(); }
  for (const [name, kind, lang] of [['pc', 'pc', 'ko'], ['phone', 'phone', 'ko']]) {
    const c = await ctx(kind, { lang, me: { id: 2115848793, name: 'Enso Mighty' } }), p = await open(c, '#utab-opi'), O = R[name] = {}; await wait(5000); await closeDialogs(p); await p.evaluate(() => { const e = document.getElementById('utab-opi'); if (e) e.click(); }); await wait(2500);
    O.tier = await p.evaluate(() => Promise.resolve(window.WCSSO.member()).then((m) => JSON.stringify(m)).catch((e) => String(e)));
    for (const x of kind === 'pc' ? [{ kind: 'character', id: 2115848793, name: 'Enso Mighty' }, { kind: 'corporation', id: 98575203, name: 'Dark Venture Corporation' }] : [{ kind: 'corporation', id: 98575203, name: 'Dark Venture Corporation' }]) {
      const t = Date.now(), K = O[x.kind] = {}; await p.evaluate((y) => { window.__done = 0; Promise.resolve(window.WCOpIntel.open(y)).then(() => { window.__done = 1; }, (e) => { window.__done = String(e); }); }, x);
      for (let i = 0; i < 180 && !(await p.evaluate(() => window.__done)); i++) await wait(500); K.ms = Date.now() - t; await wait(1500);
      K.text = await p.evaluate(() => document.getElementById('opi').innerText.replace(/[ \t]+/g, ' ').slice(0, 14000)); K.scan = await scan(p);
      const el = await p.$('#opi'); if (el) await el.screenshot({ path: 'out/vip-' + name + '-' + x.kind + '.jpg', type: 'jpeg', quality: 55 }).catch(() => {}); }
    O.errors = [...new Set(p.log.errors)].filter((x) => !/404/.test(x)).slice(0, 20); await c.close(); }
}
