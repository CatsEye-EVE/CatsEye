/* Cat's Eye version shown in the page (header chip, window title of the Windows app). Same number as
   desktop-map/package.json: change both with `python3 tools/bump_version.py X.Y.Z`; test/mkt.test.js
   and tools/export_public.py refuse a mismatch. */
(function (v) {
  if (typeof module === 'object' && module.exports) module.exports = v;
  else window.WC_VERSION = v;
})('1.5.0');
