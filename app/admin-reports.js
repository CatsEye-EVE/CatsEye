/* The owner's list of what players reported in the pilot analysis (a tab of app/admin.js, which loads this file): who said
   what, how it was sorted and why, how far the reporter is trusted. The owner may say "right" or "wrong", which goes before
   every estimate, delete an entry or all of one reporter, have the waiting ones looked at again, and take the entries along
   as a file for tools/reports-lab.js (without the reporters).
   Everything is read from the store (server/reports) with a login of the owner's character made for this (WCSSO.mine); it
   lasts 20 minutes and nothing of it is kept on the device. window.WCAdminReports. */
(function (root) {
  'use strict';
  var S = {
    ko: { what: '분석기에서 유저들이 보낸 제보입니다. 여기에서만 볼 수 있습니다.', login: '제보를 보려면 {0} 캐릭터로 EVE에 로그인해 주세요. 확인용 로그인이라 20분이 지나면 끝나고, 기기에 남지 않습니다.', go: 'EVE 로그인', other: '{0} 캐릭터로 로그인해야 볼 수 있습니다.',
      off: '저장소 주소가 아직 없습니다. 저장소를 만든 뒤에 볼 수 있습니다.', loading: '불러오는 중입니다.', fail: '불러오지 못했습니다: {0}', none: '제보가 없습니다.', all: '전체', st: { valid: '유효', hold: '보류', bad: '무효' }, kind: '종류', k: { alt: '알트', fc: 'FC', lc: 'LC (로지 FC)', media: '스트리머', cap: '캐피탈', tackle: '태클러', dic: '딕터·힉터', skirm: '스커미쉬', boost: '커맨드 버스트', logi: '로지', ewar: '전자전', bomber: '바머', blops: '블랙옵스', cyno: '사이노', scout: '스카우트', haul: '운송러', jf: '점프 프레이터', roll: '홀 롤러', camp: '게이트캠퍼', gank: '하이섹 갱커', rat: '랫질러', mine: '채굴러' },
      quiet: '학습에서 빠진 제보자 {0}명', due: '기록 다시 확인', dueWhat: '확인 전이거나 보류된 지 2주가 지난 제보를 최대 20개까지 공개 기록과 다시 맞춰 봅니다. 하나에 몇 초씩 걸립니다.', dueNo: '지금 다시 확인할 제보가 없습니다.', dueN: '확인하는 중입니다. ({0}/{1})', dueOk: '{0}개를 다시 확인했습니다.', file: '학습용 파일 받기', fileWhat: '누가 제보했는지는 파일에 들어가지 않습니다.', more: '더 보기', again: '새로 고침',
      alt: '{0}의 알트: {1}', is: '{0}: {1}', by: '제보 {0}', self: '본인 제보', trust: '믿음 {0}/100', out: '학습에서 제외', ck: '{0} 확인', ck0: '확인 전', ckLc: '킬메일로는 확인할 수 없음', yes: '맞음', no: '아님', undo: '판단 취소', del: '삭제', delAll: '이 제보자 전부 삭제', delAsk: '이 제보를 지울까요?', delAllAsk: '{0}의 제보를 전부 지울까요? 되돌릴 수 없습니다.', own: { valid: '직접 확인: 맞음', bad: '직접 확인: 아님' },
      s: { said: '자기소개에 명시', made: '생성일 근접', join: '콥 가입 시각 일치', joins: '콥 가입 시각 2회 이상 일치', bio: '자기소개 동일', face: '초상화 유사', died: '동시 손실', follow: '활동일 일치', sync: '교전 시작·종료 일치', twin: '같은 피팅 동시 손실', box: '함선 교체 일치', name: '이름 유사', kin: '이름 일부 일치', fit: '함선·무기 일치', day: '같은 날 콥 가입', via: '다른 알트와 같은 세트' },
      n: { d: '동행 {0}일', foe: '서로 싸운 날 {0}일', split: '다른 곳에서 동시 교전 {0}회', kl: '모니터 킬 {0}', lo: '모니터 손실 {0}', lg: '플릿 로지 {0}일', cp: '캐피탈 기록 {0}', fl: '플릿 {0}일', rd: '역할 근거 {0}', al: '전체 {0}', ls: '전체 기간 손실 {0}척' }, f: { bio: '자기소개에 채널', known: '알려진 파일럿 목록', miss: '기록 일부 못 받음' }, no0: '근거 없음',
      flag: { foe: '서로 싸우는 사이 {0}건', fame: '유명 파일럿 {0}명', wide: '한 캐릭터를 여러 명의 알트로 {0}건', burst: '한꺼번에 입력 {0}회' } },
    en: { what: 'What players reported in the pilot analysis. It is shown here only.', login: 'Log in with EVE as {0} to see the reports. The login is made for this list, ends after 20 minutes and is not kept on the device.', go: 'Log in with EVE', other: 'Only {0} can see this list.',
      off: 'There is no store address yet. The list works once the store is made.', loading: 'Loading.', fail: 'Could not load: {0}', none: 'No reports.', all: 'All', st: { valid: 'Valid', hold: 'On hold', bad: 'Invalid' }, kind: 'Kind', k: { alt: 'Alt', fc: 'FC', lc: 'LC (logi FC)', media: 'Streamer', cap: 'Capital', tackle: 'Tackler', dic: 'Dictor / HIC', skirm: 'Skirmisher', boost: 'Command bursts', logi: 'Logi', ewar: 'EWAR', bomber: 'Bomber', blops: 'Black Ops', cyno: 'Cyno', scout: 'Scout', haul: 'Hauler', jf: 'Jump freighter', roll: 'Hole roller', camp: 'Gate camper', gank: 'Highsec ganker', rat: 'Ratter', mine: 'Miner' },
      quiet: 'Reporters left out of the learning: {0}', due: 'Check records again', dueWhat: 'Compares up to 20 reports with the public records: those never checked, and those on hold for two weeks. A few seconds each.', dueNo: 'Nothing to check right now.', dueN: 'Checking ({0}/{1})', dueOk: 'Checked again: {0}', file: 'Download learning file', fileWhat: 'The file does not say who reported.', more: 'Show more', again: 'Refresh',
      alt: 'Alt of {0}: {1}', is: '{0}: {1}', by: 'by {0}', self: 'about themselves', trust: 'trust {0}/100', out: 'left out', ck: 'checked {0}', ck0: 'not checked', ckLc: 'killmails cannot tell', yes: 'Right', no: 'Wrong', undo: 'Undo', del: 'Delete', delAll: 'Delete all by this reporter', delAsk: 'Delete this report?', delAllAsk: 'Delete all reports by {0}? This cannot be undone.', own: { valid: 'Your word: right', bad: 'Your word: wrong' },
      s: { said: 'written in a bio', made: 'made together', join: 'joined a corp together', joins: 'joined corps together, more than once', bio: 'same bio', face: 'look-alike portraits', died: 'died together', follow: 'out on the same days', sync: 'start and end together', twin: 'same fit lost together', box: 'change ships together', name: 'names alike', kin: 'part of the name', fit: 'same ship and weapon', day: 'joined a corp on one day', via: 'one set with another alt' },
      n: { d: '{0} days together', foe: 'fought each other on {0} days', split: 'fighting in two places at once: {0}', kl: 'Monitor kills {0}', lo: 'Monitors lost {0}', lg: '{0} fleet days in logi', cp: 'capital records {0}', fl: '{0} fleet days', rd: 'shows the role: {0}', al: 'out of {0}', ls: 'ever lost: {0}' }, f: { bio: 'channel in the bio', known: 'on the list of known pilots', miss: 'records incomplete' }, no0: 'nothing found',
      flag: { foe: 'pairs who fight each other: {0}', fame: 'well-known pilots: {0}', wide: 'one character for many: {0}', burst: 'entered at once: {0}' } }
  };
  var api = null, el = null, R = { state: '', kind: '', list: null, more: false, sum: [], quiet: 0, busy: '', msg: '', bad: false }, names = {};
  function L() { return S[api.lang() === 'ko' ? 'ko' : 'en']; }
  function f(s) { var a = arguments; return String(s).replace(/\{(\d)\}/g, function (m, i) { return a[+i + 1] != null ? a[+i + 1] : m; }); }
  function esc(s) { return api.esc(s); }
  function me() { var m = api.reports && api.reports.who(); return m && m.mine && m.exp > Date.now() + 5000 ? m : null; }
  function ask(path, body) {
    var m = me();
    if (!m) return Promise.reject(new Error(L().go));
    return root.WCTell.ask('/owner/' + path, m.mine, body || {});
  }
  function nm(id) { return names[id] || '#' + id; }
  function pilot(id) { return '<a class="zk" href="https://zkillboard.com/character/' + (+id) + '/" target="_blank" rel="noopener">' + esc(nm(id)) + '</a>'; }
  function naming(list) {
    var want = {}; list.forEach(function (x) { [x.by, x.who, x.cand].forEach(function (id) { if (id && !names[id]) want[id] = 1; }); });
    want = Object.keys(want).map(Number);
    return !want.length ? Promise.resolve() : api.reports.ctx().esiPost('/universe/names', want).then(function (l) { l.forEach(function (x) { names[x.id] = x.name; }); }, function () { /* numbers, then */ });
  }
  // the numbers of a check in words
  function words(ev) {
    var T = L(), l = (ev.s || []).map(function (k) { return T.s[k]; }).filter(Boolean);
    Object.keys(T.n).forEach(function (k) { if (ev[k]) l.push(f(T.n[k], ev[k])); });
    Object.keys(T.f).forEach(function (k) { if (ev[k]) l.push(T.f[k]); });
    return l.length ? l.join(' · ') : T.no0;
  }
  function blind(k) { return (root.WCTell ? root.WCTell.BLIND : ['lc']).indexOf(k) >= 0; }
  function day(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function rowHtml(x) {
    var T = L(), st = x.own || x.state, btn = function (a, t) { return '<button type="button" data-rp="' + a + '" data-id="' + x.id + '">' + esc(t) + '</button>'; };
    var flags = Object.keys(x.flags || {}).map(function (k) { return T.flag[k] && f(T.flag[k], x.flags[k]); }).filter(Boolean);
    return '<li class="adr-row' + (x.use ? '' : ' off') + '"><div class="adm-row-main"><b>' + (x.kind === 'alt' ? f(esc(T.alt), pilot(x.who), pilot(x.cand)) : f(esc(T.is), pilot(x.who), esc(T.k[x.kind]))) + '</b> <span class="opi-tag adr-' + st + '">' + esc(x.own ? T.own[x.own] : T.st[st]) + '</span>' +
      '<span class="note">' + esc(words(x.ck || x.ev)) + '</span><span class="note">' + esc(day(x.at)) + ' · ' + f(esc(T.by), pilot(x.by)) + (x.self ? ' (' + esc(T.self) + ')' : '') + ' · ' + esc(f(T.trust, x.trust)) + (x.use ? '' : ' · ' + esc(T.out)) + (flags.length ? ' · ' + esc(flags.join(', ')) : '') + ' · ' + esc(x.ckat ? f(T.ck, day(x.ckat)) : blind(x.kind) ? T.ckLc : T.ck0) + '</span></div>' +
      '<div class="adm-row-acts">' + (x.own ? btn('undo', T.undo) : btn('yes', T.yes) + btn('no', T.no)) + btn('del', T.del) + btn('delall', T.delAll) + '</div></li>';
  }
  function html() {
    var T = L(), who = api.plan && api.plan.to.name, m = api.reports && api.reports.who(), n = function (st) { return R.sum.reduce(function (s, x) { return s + ((!st || x.state === st) && (!R.kind || x.kind === R.kind) ? x.n : 0); }, 0); };
    if (!root.WCTell || !root.WCTell.store) return '<p class="note">' + esc(T.off) + '</p>';
    if (!me()) return '<p>' + esc(T.what) + '</p><p class="note">' + esc(f(m && m.mine === '' ? T.other : T.login, who)) + '</p><div class="adm-acts"><button type="button" class="adm-go" data-rp="login">' + esc(T.go) + '</button></div>';
    var pick = function (key, vals, label) { return '<div class="adm-acts" role="group">' + [''].concat(vals).map(function (v) { return '<button type="button" data-rp="' + key + '" data-v="' + v + '" aria-pressed="' + (R[key] === v) + '"' + (R[key] === v ? ' class="on"' : '') + '>' + esc(label(v)) + '</button>'; }).join('') + '</div>'; };
    var dis = R.busy ? ' disabled' : '';
    return '<p>' + esc(T.what) + '</p><div class="adm-acts"><button type="button" class="adm-go" data-rp="due"' + dis + '>' + esc(T.due) + '</button><button type="button" data-rp="file"' + dis + '>' + esc(T.file) + '</button><button type="button" data-rp="again"' + dis + '>' + esc(T.again) + '</button></div>' +
      '<p class="note">' + esc(T.dueWhat) + ' ' + esc(T.fileWhat) + '</p>' + (R.busy || R.msg ? '<p class="note' + (R.bad && !R.busy ? ' bad' : '') + '" role="status">' + esc(R.busy || R.msg) + '</p>' : '') +
      pick('state', ['valid', 'hold', 'bad'], function (v) { return (v ? T.st[v] : T.all) + ' ' + n(v); }) + '<label class="adr-kind">' + esc(T.kind) + ' <select data-rp-kind' + dis + '>' + [''].concat(Object.keys(T.k)).map(function (v) {
        var c = R.sum.reduce(function (q, x) { return q + (!v || x.kind === v ? x.n : 0); }, 0);
        return '<option value="' + v + '"' + (R.kind === v ? ' selected' : '') + '>' + esc((v ? T.k[v] : T.all) + ' ' + c) + '</option>';
      }).join('') + '</select></label>' + (R.quiet ? '<p class="note">' + esc(f(T.quiet, R.quiet)) + '</p>' : '') +
      (!R.list ? '' : R.list.length ? '<ul class="adm-list">' + R.list.map(rowHtml).join('') + '</ul>' : '<p class="note">' + esc(T.none) + '</p>') + (R.more ? '<div class="adm-acts"><button type="button" data-rp="more"' + dis + '>' + esc(T.more) + '</button></div>' : '');
  }
  function paint() { if (el && el.isConnected) { el.innerHTML = html(); if (R.busy) el.querySelectorAll('button').forEach(function (b) { b.disabled = true; }); } }
  function job(text, p) {
    R.busy = text; R.msg = ''; R.bad = false; paint();
    return Promise.resolve().then(p).catch(function (e) { R.msg = f(L().fail, e.message); R.bad = true; })
      .finally(function () { R.busy = ''; paint(); });
  }
  function load(more) {
    return job(L().loading, function () {
      return ask('list', { state: R.state, kind: R.kind, before: more && R.list.length ? R.list[R.list.length - 1].id : 0 }).then(function (j) {
        return naming(j.list).then(function () { R.list = (more ? R.list : []).concat(j.list); R.more = j.more; R.sum = j.sum; R.quiet = j.quiet; });
      });
    });
  }
  // the waiting ones, looked at from this page: what it finds is what the store believes
  function due() {
    var T = L(), done = 0;
    return job(T.loading, function () {
      return ask('due').then(function (j) {
        if (!j.list.length) { R.msg = T.dueNo; return; }
        return naming(j.list).then(function () {
          return j.list.reduce(function (p, x, i) {
            return p.then(function () {
              if (!el || !el.isConnected || !me()) return;   // the window was closed, or the login ran out
              R.busy = f(T.dueN, i + 1, j.list.length); paint();
              return root.WCTell.check(api.reports.ctx(), x, names).then(function (ev) { return ask('check', { id: x.id, ev: ev }); }).then(function () { done++; });
            });
          }, Promise.resolve());
        }).then(function () { return done; });
      });
    }).then(function () { if (done && me()) return load().then(function () { R.msg = f(T.dueOk, done); paint(); }); });
  }
  function file() {
    return job(L().loading, function () {
      return ask('export').then(function (j) {
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(j)], { type: 'application/json' })); a.download = 'reports-export-' + day(Date.now()) + '.json';
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      });
    });
  }
  function change(x, path, body) {
    return job(L().loading, function () { return ask(path, body).then(function (j) { if (j.entry) Object.assign(x, j.entry); }); }).then(function () { if (!R.bad) return load(); });
  }
  function click(e) {
    var b = e.target.closest('[data-rp]'), a = b && b.dataset.rp, x = b && (R.list || []).filter(function (y) { return y.id === +b.dataset.id; })[0], T = L();
    if (!b || R.busy) return;
    if (a === 'login') api.reports.login().then(function (c) { if (c) { paint(); if (me()) load(); } }, function () { /* the login page shows its own error */ });
    else if (!me()) paint();
    else if (a === 'state') { R.state = b.dataset.v; load(); }
    else if (a === 'again') load(); else if (a === 'more') load(true); else if (a === 'due') due(); else if (a === 'file') file();
    else if (!x) return;
    else if (a === 'yes' || a === 'no' || a === 'undo') change(x, 'set', { id: x.id, own: a === 'yes' ? 'valid' : a === 'no' ? 'bad' : '' });
    else if (a === 'del' && root.confirm(T.delAsk)) change(x, 'drop', { id: x.id });
    else if (a === 'delall' && root.confirm(f(T.delAllAsk, nm(x.by)))) change(x, 'drop', { by: x.by });
  }
  function mount(box, a) {
    api = a; el = box;
    el.addEventListener('click', click);
    el.addEventListener('change', function (e) { if (e.target.matches('[data-rp-kind]') && !R.busy && me()) { R.kind = e.target.value; load(); } });
    paint();
    if (!root.WCTell) return Promise.resolve(a.loadScript('app/optell.js')).then(function () { paint(); if (root.WCTell.store && me() && !R.list) load(); }, function () { /* without it there is no list */ });
    if (root.WCTell.store && me() && !R.list && !R.busy) load();
  }
  root.WCAdminReports = { mount: mount, words: function (ev, a) { api = a || api; return words(ev); }, S: S };
})(typeof window !== 'undefined' ? window : globalThis);
