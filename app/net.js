/* Cat's Eye network helper: fetch with a time limit. A request that never answers (a stalled ESI, GitHub or
   zKillboard connection) used to leave its promise pending for good, and with it a busy flag or a cached
   request, so the feature stayed stuck until a reload. WCNet.fetch aborts it after TIMEOUT_MS (or ms) without
   a response, which rejects like any network error. The limit covers the wait for the response, not the
   download of a large body. window.WCNet. */
(function (root) {
  'use strict';
  var TIMEOUT_MS = 20000;
  function timedFetch(url, opt, ms) {
    if (typeof AbortController !== 'function' || (opt && opt.signal)) return root.fetch(url, opt);
    var ctl = new AbortController(), o = {}, k;
    for (k in opt || {}) if (Object.prototype.hasOwnProperty.call(opt, k)) o[k] = opt[k];
    o.signal = ctl.signal;
    var timer = setTimeout(function () { ctl.abort(); }, ms || TIMEOUT_MS);
    return root.fetch(url, o).then(function (r) { clearTimeout(timer); return r; },
      function (e) { clearTimeout(timer); throw e && e.name === 'AbortError' ? new Error('timeout') : e; });
  }
  root.WCNet = { fetch: timedFetch, TIMEOUT_MS: TIMEOUT_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCNet;
})(typeof window !== 'undefined' ? window : globalThis);
