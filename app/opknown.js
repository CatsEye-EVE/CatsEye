/* What killmails alone do not say about a pilot: a short list from research (data/known.js, made outside this repository).
   fc: a Monitor on three or more days in the months read; the pilot report asks zKillboard itself (monitorLog in
   app/opintel.js), but the local threat check reads one page a pilot, where the Monitor is often missing (13 of 48 such
   pilots on 2026-12-23), and none before it starts. media: Twitch or YouTube, only when the pilot says so themselves, each
   with the page that says it. at: how an alliance did in the Alliance Tournament. flew: who is on the killmails of its
   matches; those are fought on Tranquility in closed systems of one region. Ids only, never a name. window.WCKnown. */
(function (root) {
  'use strict';
  var from = null, FC = {}, FLEW = {}, AT_REGION = 10000004, MARK = { s: 'media', y: 'tube' }, TAG = { s: 'streamer', y: 'youtuber' };
  var POST = /^https:\/\/forums\./, OK = /^https:\/\/(?:www\.twitch\.tv\/|www\.youtube\.com\/|forums\.eveonline\.com\/t\/)[\w@./-]+$/;
  function data() {
    var K = root.WC_KNOWN || null;
    if (K !== from) { from = K; FC = {}; FLEW = {}; ((K && K.fc) || []).forEach(function (id) { FC[id] = 1; });
      // {mask: [ids]}: bit i of the mask stands for the tournament flewIn[i]
      Object.keys((K && K.flew) || {}).forEach(function (m) { K.flew[m].forEach(function (id) { FLEW[id] = +m; }); });
    }
    return K;
  }
  function media(id) { var K = data(); return ((K && K.media && K.media[id]) || []).filter(function (x) { return MARK[x[0]]; }); }
  /* where a streamer's or YouTuber's mark leads: {src, post: a forum post of theirs instead of a channel}, null when nowhere is
     known. bio: the channel in their own bio (channelOf in app/opintel.js), which goes before a post when it is of the same kind */
  function chan(id, mark, bio) {
    if (mark !== 'media' && mark !== 'tube') return null;
    var named = media(id), own = named.filter(function (x) { return MARK[x[0]] === mark && OK.test(x[1]); }), at = own.filter(function (x) { return !POST.test(x[1]); })[0];
    if (at) return { src: at[1], post: false };
    if (bio && OK.test(bio) && !POST.test(bio) && (!named.length || /youtube/.test(bio) === (mark === 'tube'))) return { src: bio, post: false };
    return own[0] ? { src: own[0][1], post: true } : null;
  }
  // such a mark, as a link. t: the page's texts, at: the answer of chan()
  function link(mark, t, at) {
    return '<a class="opi-neon opi-n-' + mark + '" href="' + esc(at.src) + '" target="_blank" rel="noopener" title="' + esc(t(at.post ? 'opi.k.post' : 'opi.k.chan')) + '">' + esc(t('opi.nb.' + mark)) + ' ↗</a>';
  }
  // the tournaments the pilot flew in, the oldest first
  function flew(id) { var K = data(), m = FLEW[id] || 0; return ((K && K.flewIn) || []).filter(function (t, i) { return m >> i & 1; }); }
  // the marks of one pilot: fc, media (streams), tube (makes videos), at (flew in the Alliance Tournament)
  function marks(id) { return data() ? (FC[id] ? ['fc'] : []).concat(media(id).map(function (x) { return MARK[x[0]]; }), FLEW[id] ? ['at'] : []) : []; }
  /* the list's marks before those read from killmails; a channel link in the bio is only called "media", so what the list
     knows about the kind of channel takes its place */
  function join(id, own) {
    var k = marks(id), named = k.indexOf('media') >= 0 || k.indexOf('tube') >= 0;
    return k.concat((own || []).filter(function (m) { return k.indexOf(m) < 0 && !(named && m === 'media'); }));
  }
  /* for the card "Known about them": [{tag: streamer|youtuber, src, post}], and at: {best, name, n, of, own} of the alliance
     looked up, or of the pilot's when the pilot flew in a tournament: beside anybody else of a large alliance it read like
     their own record (owner, 2026-12-26: "참가했던사람만 나오게 해놨니?"), flew: the tournaments the pilot was in, src: their killmails */
  function about(kind, id, ally) {
    var K = data(), F = kind === 'character' ? flew(id) : [], a = K && K.at && (kind === 'alliance' || F.length) && K.at[kind === 'alliance' ? id : ally];
    return { list: K && kind === 'character' ? media(id).map(function (x) { return { tag: TAG[x[0]], src: OK.test(x[1]) ? x[1] : '', post: POST.test(x[1]) }; }) : [],
      fc: !!K && kind === 'character' && !!FC[id], flew: F, src: 'https://zkillboard.com/character/' + (+id) + '/region/' + AT_REGION + '/', to: (K && K.to) || '', at: a ? { best: a[0], name: a[1], n: a[2], of: K.tours, own: kind === 'alliance' } : null };
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* who of a local list is known, one line for each mark, '' for nobody. people: [{id, name}], t: the page's texts, num: its
     numbers. Nothing is asked of zKillboard for it */
  function html(people, t, num) {
    var by = { fc: [], media: [], tube: [], at: [] }, MAX = 12;
    // beside a streamer's name, the way to the channel: the mark stands for all of them here
    var go = function (p, m) { var at = chan(p.id, m), n = at && t(at.post ? 'opi.k.post' : 'opi.k.chan'); return at ? ' <a class="zk" href="' + esc(at.src) + '" target="_blank" rel="noopener" title="' + esc(n) + '" aria-label="' + esc(p.name + ': ' + n) + '">↗</a>' : ''; };
    people.forEach(function (p) { marks(p.id).forEach(function (m) { by[m].push(p); }); });
    return Object.keys(by).filter(function (m) { return by[m].length; }).map(function (m) {
      return '<p class="opl-known"><span class="opi-neons"><span class="opi-neon opi-n-' + m + '">' + esc(t('opi.nb.' + m)) + '</span></span><span class="num">' + esc(num(by[m].length)) + '</span> ' +
        by[m].slice(0, MAX).map(function (p) { return '<a class="zk" href="https://zkillboard.com/character/' + (+p.id) + '/" target="_blank" rel="noopener" title="zKillboard">' + esc(p.name) + '</a>' + go(p, m); }).join(' · ') + (by[m].length > MAX ? ' +' + esc(num(by[m].length - MAX)) : '') + '</p>';
    }).join('');
  }
  // loadScript: the page's own loader. Without the list everything works as before
  function load(loadScript) {
    if (root.WC_KNOWN || !loadScript) return Promise.resolve();
    return Promise.resolve(loadScript('data/known.js')).then(function () { }, function () { });
  }
  root.WCKnown = { marks: marks, join: join, about: about, chan: chan, link: link, html: html, load: load, flew: flew };
})(typeof window !== 'undefined' ? window : this);
