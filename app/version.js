/* Cat's Eye version (header chip, app window title). Change it only with tools/bump_version.py. */
(function (v) {
  if (typeof module === 'object' && module.exports) module.exports = v;
  else window.WC_VERSION = v;
})('2.14.1');
