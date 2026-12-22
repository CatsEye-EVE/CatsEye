/* Cat's Eye page text: puts the visitor's language into map.html as soon as app/i18n.js is there, before the map
   data arrives: the saved pick, else the browser's language if we have it, else English (as app/map.js). */
(function () {
  try {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('wcmap:lang')); } catch (e) { /* storage blocked */ }
    var n = (navigator.language || 'en').toLowerCase();
    var K = { ko: 0, en: 1, ru: 2, ja: 3, de: 4, es: 5, fr: 6 }, b = n.slice(0, 2);
    var l = K[saved] != null ? saved : K[b] != null ? b : 'en';
    var k = K[l], T = window.WCText || {};
    var tx = function (key) { var r = T[key], v = r && (r[k] || r[1]); return v && v.indexOf('{') < 0 ? v : null; };
    document.documentElement.lang = l;
    document.querySelectorAll('[data-t]').forEach(function (el) { var v = tx(el.getAttribute('data-t')); if (v) el.textContent = v; });
    document.querySelectorAll('[data-tp]').forEach(function (el) { var v = tx(el.getAttribute('data-tp')); if (v) el.setAttribute('placeholder', v); });
    document.querySelectorAll('[data-ta]').forEach(function (el) { var v = tx(el.getAttribute('data-ta')); if (v) el.setAttribute('aria-label', v); });
    var sel = document.getElementById('lang');
    if (sel) sel.value = l;
  } catch (e) { /* app/map.js sets the language anyway */ }
})();
