// Renderer only. The desktop shell selects and verifies release files and
// handles rollback. Background downloads are restricted to compatible packs.
(function (root) {
  'use strict';
  var errors = { net: 'upd.errNet', notyet: 'upd.errNotYet', hash: 'upd.errHash', sign: 'upd.errSign',
    none: 'upd.errNone', dev: 'upd.errDev', check: 'upd.errCheck', latest: 'upd.latest', disk: 'upd.errDisk',
    launch: 'upd.errLaunch' };
  function errorText(code) {
    return Object.prototype.hasOwnProperty.call(errors, code) ? errors[code] : errors.net;
  }
  function version(v) { return typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v); }
  function create(api, opts) {
    var state = { info: null, st: null, pct: 0, note: null, quiet: false, ready: null };
    var checking = null, manual = false, retry = false, timer;
    function set(stage, note) {
      state.st = stage;
      state.note = note || null;
      clearTimeout(timer);
      if (stage === 'latest' || stage === 'checkErr') {
        timer = setTimeout(function () { set(null); }, 5000);
      }
      opts.render(state);
    }
    function busy() { return ['dl', 'applying', 'restart', 'ready'].indexOf(state.st) >= 0; }
    function check(byUser, resume) {
      if (!api || busy()) return;
      if (byUser) { manual = true; set('checking'); }
      if (checking) return checking;
      var previous = state.info;
      checking = Promise.resolve().then(function () { return api.check(); }).then(function (result) {
        checking = null;
        var visible = manual;
        manual = false;
        if (!result || result.error || typeof result.newer !== 'boolean' || !version(result.latest)) {
          if (visible) set('checkErr');
          return;
        }
        state.info = result;
        retry = false;
        set(visible && !result.newer ? 'latest' : null);
        if (!result.newer) return;
        if (resume) {
          // A new version or a switch from a small pack to a full app needs a fresh click.
          if (previous && previous.latest === result.latest && !!previous.pack === !!result.pack) return download(false);
          return;
        }
        if (result.pack === true) return download(true);
      }, function () {
        checking = null;
        if (manual) set('checkErr');
        manual = false;
      });
      return checking;
    }
    function fail(code, quiet) {
      retry = true;
      state.ready = null;
      if (quiet) return set(null);
      var page = code === 'none' || code === 'dev' || code === 'sign';
      set(page ? 'page' : 'err', [errorText(code)]);
      if (page) opts.openRelease();
    }
    async function apply() {
      if (!api.apply) return fail('dev');
      set('applying');
      var r;
      try { r = await api.apply(); } catch (e) { return fail('net'); }
      if (!r || r.error || !version(r.version)) return fail(r && r.error || 'net');
      // On success the shell replaces this page and watches its ready signal.
    }
    async function download(quiet) {
      state.pct = 0;
      state.quiet = quiet;
      set('dl');
      var r;
      try { r = await api.install({ packOnly: quiet || state.info.pack === true }); }
      catch (e) { return fail('net', quiet); }
      if (!r || r.error) return fail(r && r.error || 'net', quiet);
      if (r.how === 'ready' && version(r.version)) {
        state.ready = r.version;
        return quiet ? set('ready') : apply();
      }
      if (quiet) return fail('net', true);
      if (r.how === 'restart') return set('restart');
      if (!r.file || (r.how !== 'opened' && r.how !== 'saved')) return fail('net');
      var how = r.how === 'saved' ? 'upd.howSaved' : r.kind === 'dmg' ? 'upd.howDmg' : r.kind === 'zip' ? 'upd.howZip' : 'upd.howDeb';
      set('opened', [how, r.file]);
    }
    function install() {
      if (!api) return;
      if (checking) return check(true);
      if (state.st === 'ready') return apply();
      if (busy()) return;
      if (!state.info || !state.info.newer) return check(true);
      return retry ? check(true, true) : download(false);
    }
    function progress(ev) {
      if (state.st !== 'dl' || ev.stage !== 'dl' || !Number.isFinite(ev.pct)) return;
      state.pct = Math.max(state.pct, Math.min(100, Math.round(ev.pct)));
      opts.render(state);
    }
    function dismiss() {
      if (state.st === 'err' || state.st === 'page') set(null);
      else { state.note = null; opts.render(state); }
    }
    return { state: state, check: check, install: install, progress: progress, dismiss: dismiss };
  }
  var controller = { create: create };
  if (typeof module === 'object' && module.exports) module.exports = controller;
  else root.WCUpdateController = controller;
})(this);
