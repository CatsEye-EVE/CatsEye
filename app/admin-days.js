/* How many use the app each day: the upper half of the owner's tab Usage (app/admin.js loads this file with the first look).
   The sums come from the store (server/reports, sums()); devices report to it once a day (app/daily.js). The first look on a
   device needs a login of the owner's character (WCSSO.mine); the store then hands out a key that opens these sums and nothing
   else, kept here as wcmap:daysKey, so later looks need none. Days turn at midnight in Korea. window.WCAdminDays. */
(function (root) {
  'use strict';
  var S = {
    ko: { head: '날짜별 이용자', login: '처음 한 번만 {0} 캐릭터로 EVE에 로그인해 주세요. 다음부터 이 기기에서는 바로 보입니다. 90일 동안 열지 않으면 다시 로그인합니다.', go: 'EVE 로그인', other: '{0} 캐릭터로 로그인해야 볼 수 있습니다.', loading: '불러오는 중입니다.', fail: '불러오지 못했습니다: {0}',
      old: '저장소가 아직 예전 버전입니다. Cloudflare에서 catseye-reports 코드를 새것으로 바꾸면 쌓이기 시작합니다.', none: '아직 쌓인 기록이 없습니다.', again: '새로 고침', today: '오늘', yday: '어제', week: '이번 주', month: '이번 달', lweek: '지난주 {0}명', lmonth: '지난달 {0}명', fresh: '처음 온 사람 {0}명', sofar: '지금까지',
      per: '{0}일', n: '{0}명', day: '{0}({1})', wd: ['일', '월', '화', '수', '목', '금', '토'], peak: '동시접속 최고 약 {0}명 ({1})', chart: '날짜별 이용자 수', hours: '시간대별 동시접속 ({0}일 평균)', hour: '{0}시', on: '약 {0}명', table: '표로 보기', cols: ['날짜', '이용자', '처음', '동시접속 최고'], app: '웹 / 앱', lang: '화면 언어', ver: '버전', web: '웹', apps: '앱', rest: '기타', nohours: '동시접속 기록이 아직 적습니다.',
      patch: '패치 {0}',
      stop: '한 곳에서 너무 많이 들어와 세지 않은 주소가 {0}개 있었습니다.', what: '어떻게 센 숫자인가요?', since: '{0}부터 셉니다. 그 전 기록은 없습니다.',
      notes: ['브라우저나 설치한 앱 하나를 하루에 한 번 셉니다. 한 사람이 폰과 PC를 같이 쓰면 2명입니다.', '화면에 20초 넘게 띄워 둔 경우만 셉니다. 날짜는 한국 시간 0시에 바뀝니다.', '접속자 수를 끈 기기와 이 기능이 없는 예전 버전은 빠집니다. 시크릿 창이나 저장 기록을 지운 브라우저는 처음 온 사람으로 다시 셉니다.', '동시접속은 이용자 화면에 보인 숫자를 시간마다 모아 가운데 값을 쓴 추정치입니다.'] },
    en: { head: 'Users per day', login: 'Log in with EVE as {0} once. After that this device shows the numbers right away, and asks again only after 90 days without a look.', go: 'Log in with EVE', other: 'Only {0} can see this.', loading: 'Loading.', fail: 'Could not load: {0}',
      old: 'The store still runs the older version. Counting begins once the code of catseye-reports is replaced at Cloudflare.', none: 'Nothing counted yet.', again: 'Refresh', today: 'Today', yday: 'Yesterday', week: 'This week', month: 'This month', lweek: 'last week {0}', lmonth: 'last month {0}', fresh: 'first time: {0}', sofar: 'so far',
      per: '{0} days', n: '{0}', day: '{0} ({1})', wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], peak: 'most online: about {0} (at {1})', chart: 'Users per day', hours: 'Online by hour (average of {0} days)', hour: '{0}:00', on: 'about {0}', table: 'Show as a table', cols: ['Date', 'Users', 'First time', 'Most online'], app: 'Web / app', lang: 'Page language', ver: 'Version', web: 'Web', apps: 'App', rest: 'Other', nohours: 'Too few numbers of the online counter so far.',
      patch: 'Patch {0}',
      stop: 'Addresses not counted further because too many came from one place: {0}', what: 'What do these numbers mean?', since: 'Counted since {0}. There is no record from before.',
      notes: ['One browser or installed app counts once a day. One person with a phone and a PC counts as two.', 'Only when the page was on the screen for more than 20 seconds. Days turn at midnight in Korea (15:00 EVE time).', 'Devices with the online counter switched off and versions from before this feature are missing. A private window or a browser whose data was erased counts as a first visit again.', 'Online by hour is an estimate: the middle one of the numbers players saw in that hour.'] }
  };
  var DAY = 86400000, FEW = 3, OLD = 300000, STORE = 'https://catseye-reports.evecatseye.workers.dev', PER = [7, 30, 90];
  var api = null, el = null, R = { per: 30, data: null, at: 0, pick: 0, hour: -1, busy: false, err: '', open: {} };
  function L() { return S[api.lang() === 'ko' ? 'ko' : 'en']; }
  function f(s) { var a = arguments; return String(s).replace(/\{(\d)\}/g, function (m, i) { return a[+i + 1] != null ? a[+i + 1] : m; }); }
  function esc(s) { return api.esc(s); }
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','); }
  function date(d) { return new Date(d * DAY).toISOString().slice(0, 10); }
  function named(d) { var T = L(); return f(T.day, date(d), T.wd[new Date(d * DAY).getUTCDay()]); }
  function me() { var m = api.reports && api.reports.who(); return m && m.mine && m.exp > Date.now() + 5000 ? m : null; }
  function key() { var k = api.load('daysKey', null); return typeof k === 'string' ? k : ''; }

  // ---------- the numbers ----------
  function week(d) { return Math.floor((d + 3) / 7); }
  function month(d) { return date(d).slice(0, 7); }
  // what the tab shows, from the store's answer (sums() in server/reports/worker.js). A day without anybody is a day with 0
  function read(j) {
    var by = {}, tops = {}, per = {}, i, o = { today: j.today, since: j.since, from: Math.max(j.from, j.since || j.from), days: [], hours: [] };
    j.daily.forEach(function (x) { by[x.day] = x; });
    j.hours.forEach(function (x) {
      if (x.total >= FEW && (!tops[x.day] || x.mid > tops[x.day].mid)) tops[x.day] = x;
      (per[x.hour] = per[x.hour] || []).push(x.mid);
    });
    for (i = o.from; i <= o.today; i++) o.days.push({ day: i, n: by[i] ? by[i].n : 0, fresh: by[i] ? by[i].fresh : 0, top: tops[i] || null });
    for (i = 0; i < 24; i++) o.hours.push(per[i] ? per[i].reduce(function (s, n) { return s + n; }, 0) / per[i].length : null);
    var add = function (field, same) { return j.daily.reduce(function (s, x) { return s + (same(x.day) ? x[field] : 0); }, 0); }, w = week(o.today), m = month(o.today), lm = month(Date.parse(m + '-01T00:00:00Z') / DAY - 1);
    o.week = add('week', function (d) { return week(d) === w; }); o.lweek = j.since <= (w - 1) * 7 - 3 ? add('week', function (d) { return week(d) === w - 1; }) : null;   // only a week that was counted whole
    o.month = add('month', function (d) { return month(d) === m; }); o.lmonth = j.since <= Date.parse(lm + '-01T00:00:00Z') / DAY ? add('month', function (d) { return month(d) === lm; }) : null;
    o.now = by[o.today] || { n: 0, fresh: 0 }; o.yday = j.since < o.today ? by[o.today - 1] || { n: 0, fresh: 0 } : null;
    o.parts = { app: [], lang: [], ver: [] };
    j.parts.forEach(function (x) { o.parts[x.k].push([x.v, x.n]); });
    Object.keys(o.parts).forEach(function (k) { o.parts[k].sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? 1 : -1); }); });
    o.stops = j.stops.reduce(function (s, x) { return s + x.n; }, 0);
    return o;
  }

  // ---------- public patch history, once per opening, independent of the counts ----------
  var KST = 9 * 3600000, patches = null;
  function patchDays(rows, times) {
    var days = {};
    rows.forEach(function (p) {
      if (!p || !/^\d+\.\d+\.\d+$/.test(p.v) || !/^\d{4}-\d\d-\d\d$/.test(p.date)) return;
      var at = times['v' + p.v], day = at == null ? Date.parse(p.date) / DAY : Math.floor((at + KST) / DAY);
      (days[day] = days[day] || []).push({ v: p.v, at: at, title: patchTitle(p) });
    });
    Object.keys(days).forEach(function (day) {
      days[day].sort(function (a, b) {
        return a.at != null && b.at != null ? b.at - a.at : b.v.localeCompare(a.v, 'en', { numeric: true });
      });
    });
    return days;
  }
  async function loadPatches() {
    if (patches || !R.data || R.data.since == null) return;
    var box = el, get = (root.WCNet && root.WCNet.fetch) || root.fetch, times = {};
    patches = {};
    try {
      var site = root.location && /\.github\.io$/.test(root.location.hostname) ? '' : 'https://catseye-eve.github.io/CatsEye/';
      var r = await get(site + 'data/patches.json', { cache: 'no-cache' });
      if (!r.ok) return;
      var rows = (await r.json()).patches;
      if (box !== el || !box.isConnected || !Array.isArray(rows) || !rows.length) return;
      patches = patchDays(rows, times);
      paint();   // the published dates suffice even if GitHub is slow or rate limited
      var repo = (root.WCLive && root.WCLive.REPO) || 'CatsEye-EVE/CatsEye';
      r = await get('https://api.github.com/repos/' + repo + '/releases?per_page=100', { credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) return;
      var releases = await r.json();
      if (box !== el || !Array.isArray(releases)) return;
      releases.forEach(function (x) {
        if (!x || x.draft || x.prerelease || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(x.published_at)) return;
        var at = Date.parse(x.published_at);
        if (Number.isFinite(at)) times[x.tag_name] = at;
      });
      patches = patchDays(rows, times);
      paint();
    } catch (e) { /* optional public data */ }
  }
  function localTime(at, day) {
    var stamp = new Date(at - new Date(at).getTimezoneOffset() * 60000).toISOString();
    return (stamp.slice(0, 10) === date(day) ? '' : stamp.slice(0, 10) + ' ') + stamp.slice(11, 16);
  }
  function patchTitle(p) {
    var lang = api.lang() === 'ko' ? 'ko' : 'en';
    function text(m) {
      var s = typeof m === 'string' ? m : m && (m[lang] || m.en);
      return typeof s === 'string' ? s : '';
    }
    return text(p.title) || text(p.text).split('\n')[0].replace(/^[·•\s]+/, '');
  }

  // ---------- drawing ----------
  function tile(name, n, sub) { return '<div class="add-tile"><span>' + esc(name) + '</span><b>' + esc(n == null ? '–' : f(L().n, num(n))) + '</b><small>' + esc(sub || '') + '</small></div>'; }
  function top(max) { var p = Math.pow(10, Math.floor(Math.log(Math.max(max, 1)) / Math.LN10)); return [1, 2, 3, 4, 5, 6, 8, 10].map(function (x) { return x * p; }).filter(function (x) { return x >= max && x % 2 === 0; })[0] || Math.max(4, 10 * p); }
  // columns on one scale with a line at the half and the top. v: {n, name, cls}; the chosen one is told in words below
  function columns(l, kind, picked, label, marks) {
    var hi = top(l.reduce(function (m, x) { return Math.max(m, x.n || 0); }, 0));
    return '<div class="add-chart" role="group" aria-label="' + esc(label) + '"><div class="add-y" aria-hidden="true"><span>' + num(hi) + '</span><span>' + num(hi / 2) + '</span><span>0</span></div><div class="add-plot">' + l.map(function (x, i) {
      var mark = x.patch ? '<span class="add-patch" aria-hidden="true"></span>' : '';
      return '<button type="button" data-add="' + kind + '" data-i="' + i + '" aria-pressed="' + (picked === i) + '" class="' + (picked === i ? 'on' : '') + (x.part ? ' part' : '') + '" title="' + esc(x.name) + '" aria-label="' + esc(x.name) + '">' + mark + '<i style="height:' + (x.n ? Math.max(1, x.n / hi * 100).toFixed(1) : 0) + '%"></i></button>';
    }).join('') + '</div><div class="add-x" aria-hidden="true">' + marks.map(function (m) { return '<span style="left:' + ((m[0] + 0.5) / l.length * 100).toFixed(2) + '%"' + (m[0] === 0 && l.length > 7 ? ' class="l"' : m[0] === l.length - 1 && l.length > 7 ? ' class="r"' : '') + '>' + esc(m[1]) + '</span>'; }).join('') + '</div></div>';
  }
  function dayWords(x, today) {
    var T = L(), l = [f(T.n, num(x.n)) + (x.day === today ? ' (' + T.sofar + ')' : ''), f(T.fresh, num(x.fresh))];
    var list = patches && patches[x.day] || [], timed = list.some(function (p) { return p.at != null; });
    if (x.top) l.push(f(T.peak, num(x.top.mid), timed ? localTime(x.day * DAY - KST + x.top.hour * 3600000, x.day) : f(T.hour, x.top.hour)));
    return '<b>' + esc(named(x.day)) + '</b> ' + esc(l.join(' · ')) + list.map(function (p) {
      return '<br><b>' + esc(f(T.patch, p.v)) + '</b> ' + (p.at == null ? '' : esc(localTime(p.at, x.day)) + ' · ') + esc(p.title);
    }).join('');
  }
  function share(list, label, name) {
    var all = list.reduce(function (s, x) { return s + x[1]; }, 0), l = list.slice(0, 6), rest = all - l.reduce(function (s, x) { return s + x[1]; }, 0);
    if (rest) l.push(['', rest]);
    return '<div><h3>' + esc(label) + '</h3><ul class="adm-bars">' + l.map(function (x) { var p = x[1] / all * 100; return '<li><span>' + esc(name(x[0]) || L().rest) + '</span><i style="width:' + p.toFixed(1) + '%"></i><b>' + (p > 0 && p < 1 ? '<1' : Math.round(p)) + '%</b></li>'; }).join('') + '</ul></div>';
  }
  function fold(k, label, body) { return '<details class="add-more" data-add-fold="' + k + '"' + (R.open[k] ? ' open' : '') + '><summary>' + esc(label) + '</summary>' + body + '</details>'; }
  function shown(D) {
    var T = L(), n = D.days.length, sel = D.days.map(function (x) { return x.day; }).indexOf(R.pick), step = n <= 7 ? 1 : n <= 31 ? 7 : n <= 62 ? 14 : 28, marks = [], i, hours = D.hours.some(function (x) { return x != null; }), nm = { web: T.web, app: T.apps };
    if (sel < 0) sel = n - 1;
    for (i = n - 1; i >= 0; i -= step) marks.push([i, date(D.days[i].day).slice(5)]);
    var days = D.days.map(function (x) {
      var list = patches && patches[x.day], name = named(x.day) + ' ' + f(T.n, num(x.n));
      if (list) name += ' · ' + list.map(function (p) { return f(T.patch, p.v); }).join(', ');
      return { n: x.n, name: name, part: x.day === D.today, patch: !!list };
    });
    var busiest = D.hours.reduce(function (b, x, h) { return x != null && (b < 0 || x > D.hours[b]) ? h : b; }, -1), hr = R.hour >= 0 ? R.hour : busiest;
    return '<div class="add-tiles">' + tile(T.today, D.now.n, T.sofar) + tile(T.yday, D.yday && D.yday.n, D.yday ? f(T.fresh, num(D.yday.fresh)) : '') + tile(T.week, D.week, D.lweek == null ? T.sofar : f(T.lweek, num(D.lweek))) + tile(T.month, D.month, D.lmonth == null ? T.sofar : f(T.lmonth, num(D.lmonth))) + '</div>' +
      '<div class="adm-acts add-per" role="group">' + PER.map(function (p) { return '<button type="button" data-add="per" data-i="' + p + '" aria-pressed="' + (R.per === p) + '"' + (R.per === p ? ' class="on"' : '') + '>' + esc(f(T.per, p)) + '</button>'; }).join('') + '<button type="button" data-add="again">' + esc(T.again) + '</button></div>' +
      columns(days, 'day', sel, T.chart, marks) + '<p class="add-say" aria-live="polite">' + dayWords(D.days[sel], D.today) + '</p>' +
      fold('table', T.table, '<div class="add-scroll"><table class="add-table"><thead><tr>' + T.cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + D.days.slice().reverse().map(function (x) {
        return '<tr><th scope="row">' + esc(named(x.day)) + '</th><td>' + num(x.n) + '</td><td>' + num(x.fresh) + '</td><td>' + (x.top ? '≈' + num(x.top.mid) : '–') + '</td></tr>';
      }).join('') + '</tbody></table></div>') +
      '<h3>' + esc(f(T.hours, n)) + '</h3>' + (hours ? columns(D.hours.map(function (x, h) { return { n: x, name: f(T.hour, h) + ' ' + (x == null ? '–' : f(T.on, num(x))) }; }), 'hour', hr, f(T.hours, n), [0, 6, 12, 18, 23].map(function (h) { return [h, f(T.hour, h)]; })) + '<p class="add-say" aria-live="polite"><b>' + esc(f(T.hour, hr)) + '</b> ' + esc(D.hours[hr] == null ? '–' : f(T.on, num(D.hours[hr]))) + '</p>' : '<p class="note">' + esc(T.nohours) + '</p>') +
      '<div class="add-parts">' + share(D.parts.app, T.app, function (v) { return nm[v]; }) + share(D.parts.lang, T.lang, function (v) { return (api.langs || {})[v] || v; }) + share(D.parts.ver, T.ver, function (v) { return v; }) + '</div>' +
      (D.stops ? '<p class="note adm-warn">' + esc(f(T.stop, num(D.stops))) + '</p>' : '') +
      fold('what', T.what, '<ul class="adm-help"><li>' + esc(f(T.since, date(D.since))) + '</li>' + T.notes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
  }
  function html() {
    var T = L(), who = api.plan && api.plan.to.name, m = api.reports && api.reports.who(), h = '<h3 class="add-h">' + esc(T.head) + '</h3>';
    if (R.data && R.data.since != null) h += shown(R.data);
    else if (R.data) h += '<p>' + esc(T.none) + '</p>';
    else if (R.busy) h += '<p>' + esc(T.loading) + '</p>';
    else if (!key() && !me()) return h + '<p>' + esc(f(m && m.mine === '' ? T.other : T.login, who)) + '</p><div class="adm-acts"><button type="button" class="adm-go" data-add="login">' + esc(T.go) + '</button></div>';
    if (R.err) h += '<p class="note bad" role="status">' + esc(R.err) + '</p>';
    return h + (R.data && R.data.since != null || R.busy ? '' : '<div class="adm-acts"><button type="button" data-add="again">' + esc(T.again) + '</button></div>');
  }
  function paint() {
    if (!el || !el.isConnected) return;
    var a = root.document.activeElement, at = a && el.contains(a) && a.dataset.add ? '[data-add="' + a.dataset.add + '"]' + (a.dataset.i != null ? '[data-i="' + a.dataset.i + '"]' : '') : '';
    el.innerHTML = html();
    if (at && el.querySelector(at)) el.querySelector(at).focus({ preventScroll: true });
  }

  // ---------- the store ----------
  function ask(path, body, token) {
    return ((root.WCNet && root.WCNet.fetch) || root.fetch)(STORE + path, { method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function (e) { if (r.ok) throw e; return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'HTTP ' + r.status); e.status = r.status; throw e; } return j; });
    });
  }
  function load() {
    var k = key(), m = me(), per = R.per;
    if (R.busy || (!k && !m)) { paint(); return Promise.resolve(); }
    R.busy = true; R.err = ''; if (!R.data) paint();
    return (k ? ask('/days', { k: k, days: per }) : ask('/owner/days', { days: per }, m.mine)).then(function (j) {
      if (j.k) api.save('daysKey', j.k);
      R.data = read(j); R.at = Date.now(); loadPatches();
    }).catch(function (e) {
      if (k && e.status === 401 && e.message === 'key') { api.save('daysKey', null); R.data = null; }   // not opened for long: the login once more
      else R.err = (k && e.message === 'login') || e.status === 404 ? L().old : f(L().fail, e.message);   // a store from before /days asks for a login, or knows no such page
    }).finally(function () { R.busy = false; paint(); return R.per !== per && !R.err ? load() : null; });   // another period was chosen meanwhile
  }
  function click(e) {
    var b = e.target.closest('[data-add]'), a = b && b.dataset.add, i = b && +b.dataset.i;
    if (!b) return;
    if (a === 'login') {
      try { root.sessionStorage.setItem('wcmap:admBack', 'stats'); } catch (x) { /* storage off: back in the list of reports */ }
      api.reports.login().then(function (c) { try { root.sessionStorage.removeItem('wcmap:admBack'); } catch (x) { /* storage off */ } if (c) load(); }, function () { /* the login page shows its own error */ });
    } else if (a === 'per') { R.per = i; R.pick = 0; paint(); load(); } else if (a === 'again') load();
    else if (a === 'day') { R.pick = R.data.days[i].day; paint(); } else if (a === 'hour') { R.hour = i; paint(); }
  }
  function mount(box, a) {
    api = a; el = box; patches = null;
    el.addEventListener('click', click);
    el.addEventListener('toggle', function (e) { var k = e.target.dataset && e.target.dataset.addFold; if (k) R.open[k] = e.target.open; }, true);
    paint(); loadPatches();
    if ((key() || me()) && !R.busy && Date.now() - R.at > OLD) return load();
    return Promise.resolve();
  }
  var X = { mount: mount, read: read, S: S, store: STORE, top: top };
  if (typeof module === 'object' && module.exports) module.exports = X; else root.WCAdminDays = X;
})(typeof window !== 'undefined' ? window : globalThis);
