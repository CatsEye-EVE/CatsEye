// The real map page with one invented member logged in, for tests/member-looks-browser.test.js: made-up answers of EVE's
// login, ESI and the owner's list, and a relay inside the page. window.looks.rows(tier) changes the list; looks.room()
// makes a locked room with checked and unchecked pilots in it. The ids are nobody's.
'use strict';
const { start } = require('./asset-page');
const { read } = require('./helpers');

function mock() {
  const S = window.WCSSO, real = window.fetch.bind(window), ME = { id: 90000001, name: 'Olga Sample' };
  const PEOPLE = [ME, { id: 90000002, name: 'Ada Sample' }, { id: 90000003, name: 'Bo Sample' }, { id: 90000004, name: 'Vi Sample' }, { id: 90000005, name: 'Cyn Sample' }], CORP = 98000001;
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const row = (kind, id, tier) => ({ kind, id, name: 'Sample', tier, from: '2020-01-01' });
  let mine = null;
  S.available = () => true;   // EVE's login only answers the real address
  const others = [row('character', 90000002, 'Ruby'), row('character', 90000004, 'VIP'), row('character', 90000005, 'Obsidian')];
  const items = [{ name: 'Sample banner', img: 'assets/banners/ad-here-en.webp', url: 'https://example.com/' }];
  const notices = [{ id: 'n1', title: 'Sample notice', text: 'Shown with banners off too.' }];
  window.fetch = async (url, opt) => {
    const u = String(url && url.url || url), json = (b, status) => new Response(JSON.stringify(b), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
    if (/login\.eveonline\.com\/v2\/oauth\/token/.test(u)) return json({ access_token: 'h.' + b64({ sub: 'CHARACTER:EVE:' + ME.id, name: ME.name, aud: [S.CLIENT_ID, 'EVE Online'], iss: 'https://login.eveonline.com', exp: Date.now() / 1000 + 1200, scp: [] }) + '.s', refresh_token: 'x', expires_in: 1199 });
    if (/characters\/affiliation/.test(u)) return json(JSON.parse(opt.body).map((id) => ({ character_id: id, corporation_id: CORP })));
    if (/banners\.json/.test(u)) return json({ v: 1, items, notices, unlimited: others.concat(mine ? [row('character', ME.id, mine)] : []) });
    if (/^(https?:)?\/\//.test(u) && !u.startsWith(location.origin)) throw new TypeError('no network here');
    return real(url, opt);
  };
  const wait = () => real('tick?' + Math.random()).then((r) => r.text());   // real time: work of the crypto threads does not hold the browser's virtual clock
  const until = async (f, what) => { for (let i = 0; i < 400; i++) { if (f()) return; await wait(); await new Promise((ok) => setTimeout(ok, 15)); } throw Error('waited for ' + what); };
  // a relay that answers and keeps silent
  window.wire = (topic, on, state) => { setTimeout(() => state('live'), 1); return { pub() {}, sub() {}, unsub() {}, close() {} }; };
  window.looks = {
    until, rows(tier) { mine = tier; S.recheck(); },
    async room() {
      S.pass.current = () => ME; S.pass.token = async () => 'x';
      const T = window.T, R = window.WCRoomLock;
      R.jwks = async () => ({ keys: [] }); R.checkToken = async () => ME; R.names = async () => [];
      R.affiliation = async (l) => l.map((id) => ({ character_id: id, corporation_id: CORP }));
      window.WCDraw.openRoom(); await T.createLocked('Olga', ''); await until(() => T.room() && T.room().lk.dsE === 0 && T.room().st === 'live', 'the room');
      const L = T.room().lk; let q = Date.now();
      const COLOR = ['#ffb02e', '#5fca86', '#4fb8d4', '#b48cff'], AT = [[0.62, 0.2], [0.8, 0.36], [0.6, 0.62], [0.82, 0.6]], c = document.getElementById('map').getBoundingClientRect();
      for (const [i, who] of PEOPLE.slice(1).entries()) {
        const sg = await R.newSigner(), dh = await R.newDh(), u = 'peer' + 'abcdef'.repeat(2).slice(i, i + 6);
        // Cyn was let in by Ada: only a member's word so far
        const cc = i === 3 ? [window.ada[0], await R.issue(window.ada[1], L.c10, L.e, sg.pub, { id: who.id, name: who.name, corp: CORP, ally: 0 })] : [await R.issue(L.sg, L.c10, L.e, sg.pub, { id: who.id, name: who.name, corp: CORP, ally: 0 })];
        if (!i) window.ada = [cc[0], sg];
        T.handle({ k: 'hi', u, n: who.name.split(' ')[0], c: COLOR[i], dp: dh.pub, sp: sg.pub, cc, ds: await R.signDp(sg, L.c10, L.e, dh.pub), q: ++q });
        const at = T.toMap(c.width * AT[i][0], c.height * AT[i][1]);
        T.handle({ k: 'cur', u, x: at.x, y: at.y, q: ++q });
      }
      await until(() => Object.values(T.room().peers).filter((p) => p.w).length === 4 && Object.values(T.room().peers).filter((p) => p.mk).length === 2 && document.querySelectorAll('.dr-people .dr-gem').length === 5, 'the marks');
    }
  };
}

const drawJs = () => {
  const src = read('app/draw.js'), i = src.indexOf('  function mqtt('), j = src.indexOf('  // ---------- room: session', i);
  return (src.slice(0, i) + '  function mqtt(url, id, topic, on, state) { return window.wire(topic, on, state); }\n\n' + src.slice(j))
    .replace("return 'https://images.evetech.net/corporations/' + (+corp) + '/logo?size=64';", "return 'app/mark.png?' + corp;").replace('  window.WCDraw = {', '  window.T = { room: function () { return room; }, createLocked: createLocked, handle: handle, toMap: function (x, y) { return api.toMap(x, y); } };\n  window.WCDraw = {');
};
// before(): runs ahead of the page's scripts. pages: more files by name
function open(before, pages) {
  const js = (body) => ({ type: 'application/javascript; charset=utf-8', body });
  const login = "localStorage.setItem('wcmap:sso', JSON.stringify({ cur: 90000001, chars: [{ id: 90000001, name: 'Olga Sample', rt: 'x' }], extra: [] }));";
  return start(Object.assign({ 'mock-assets.js': js('(' + mock.toString() + ')()'), 'app/draw.js': js(drawJs()), 'login.js': js(login), 'before.js': js('(' + before.toString() + ')()'),
    tick: { type: 'text/plain', body: '.' } }, pages), ['login.js', 'before.js']);
}
module.exports = { open };
