// The real map page with one invented member logged in, for tests/member-banners-browser.test.js: made-up answers of EVE's
// login, ESI and the owner's list. window.looks.rows(tier) changes the list. The ids are nobody's.
'use strict';
const { start } = require('./asset-page');

function mock() {
  const S = window.WCSSO, real = window.fetch.bind(window), ME = { id: 90000001, name: 'Olga Sample' };
  const CORP = 98000001;
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const row = (kind, id, tier) => ({ kind, id, name: 'Sample', tier, from: '2020-01-01' });
  let mine = null;
  S.available = () => true;   // EVE's login only answers the real address
  const items = [{ name: 'Sample banner', img: 'assets/banners/ad-here-en.webp', url: 'https://example.com/' }];
  const notices = [{ id: 'n1', title: 'Sample notice', text: 'Shown with banners off too.' }];
  window.fetch = async (url, opt) => {
    const u = String(url && url.url || url), json = (b, status) => new Response(JSON.stringify(b), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
    if (/login\.eveonline\.com\/v2\/oauth\/token/.test(u)) return json({ access_token: 'h.' + b64({ sub: 'CHARACTER:EVE:' + ME.id, name: ME.name, aud: [S.CLIENT_ID, 'EVE Online'], iss: 'https://login.eveonline.com', exp: Date.now() / 1000 + 1200, scp: [] }) + '.s', refresh_token: 'x', expires_in: 1199 });
    if (/characters\/affiliation/.test(u)) return json(JSON.parse(opt.body).map((id) => ({ character_id: id, corporation_id: CORP })));
    if (/banners\.json/.test(u)) return json({ v: 1, items, notices, unlimited: mine ? [row('character', ME.id, mine)] : [] });
    if (/^(https?:)?\/\//.test(u) && !u.startsWith(location.origin)) throw new TypeError('no network here');
    return real(url, opt);
  };
  const wait = () => real('tick?' + Math.random()).then((r) => r.text());   // real time: work of the crypto threads does not hold the browser's virtual clock
  const until = async (f, what) => { for (let i = 0; i < 400; i++) { if (f()) return; await wait(); await new Promise((ok) => setTimeout(ok, 15)); } throw Error('waited for ' + what); };
  window.looks = { until, rows(tier) { mine = tier; S.recheck(); } };
}

// before(): runs ahead of the page's scripts. pages: more files by name
function open(before, pages) {
  const js = (body) => ({ type: 'application/javascript; charset=utf-8', body });
  const login = "localStorage.setItem('wcmap:sso', JSON.stringify({ cur: 90000001, chars: [{ id: 90000001, name: 'Olga Sample', rt: 'x' }], extra: [] }));";
  return start(Object.assign({ 'mock-assets.js': js('(' + mock.toString() + ')()'), 'login.js': js(login), 'before.js': js('(' + before.toString() + ')()'),
    tick: { type: 'text/plain', body: '.' } }, pages), ['login.js', 'before.js']);
}
module.exports = { open };
