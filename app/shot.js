/* A part of the page as a PNG, to paste into a chat. window.WCShot.png(node, options) -> Promise<Blob>.
   The node is put into an SVG picture together with the page's own style rules, and the browser draws that picture on a
   canvas. The picture has its own width, so a phone gives the same wide layout as a desktop. An SVG picture may load
   nothing from outside: every image and web font it needs is put inside as a data: address first. */
(function (root) {
  'use strict';
  var kept = {}, BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', TALL = 8000;
  // a file as a data: address; a picture that does not come is left blank
  function data(url) {
    if (/^data:/.test(url)) return Promise.resolve(url);
    if (!kept[url]) {
      kept[url] = root.fetch(url, { mode: 'cors', credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then(function (b) {
        return new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = no; f.readAsDataURL(b); });
      }).catch(function () { delete kept[url]; return ''; });
    }
    return kept[url];
  }
  // "U+AC00-AC7F, U+30??" -> [[from, to]]
  function ranges(s) {
    return String(s || '').split(',').map(function (x) {
      var m = /U\+([0-9A-F?]+)(?:-([0-9A-F]+))?/i.exec(x);
      return m ? [parseInt(m[1].replace(/\?/g, '0'), 16), parseInt(m[2] || m[1].replace(/\?/g, 'F'), 16)] : null;
    }).filter(Boolean);
  }
  function needs(range, codes) { var r = ranges(range); return !r.length || codes.some(function (c) { return r.some(function (x) { return c >= x[0] && c <= x[1]; }); }); }
  // The page's rules: plain ones as they are, web fonts only when the text needs them. The plain ones are read from the
  // file again: a browser gives a "font: ... var(--ui)" followed by another font property back without the font.
  function plain(s, rules) {
    var kept = function () { return rules.map(function (r) { return r.cssText; }).join('\n'); };
    if (!rules.length) return '';
    if (!s.href) return s.ownerNode ? s.ownerNode.textContent : kept();
    return root.fetch(s.href).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).catch(kept);
  }
  function styles(doc, text, families) {
    var css = [], fonts = [], codes = {};
    for (var i = 0; i < text.length; i++) codes[text.codePointAt(i)] = 1;
    codes = Object.keys(codes).map(Number);
    [].forEach.call(doc.styleSheets, function (s) {
      var rules; try { rules = s.cssRules; } catch (e) { return; }
      css.push(plain(s, [].filter.call(rules, function (r) { return r.type !== 5; })));
      [].forEach.call(rules, function (r) {
        if (r.type !== 5) return;
        var fam = r.style.getPropertyValue('font-family').replace(/["']/g, '').trim(), src = /url\(["']?([^"')]+)["']?\)/.exec(r.style.getPropertyValue('src') || r.cssText);
        if (!src || families.indexOf(fam) < 0 || !needs(r.style.getPropertyValue('unicode-range'), codes)) return;
        fonts.push(data(new URL(src[1], s.href || doc.baseURI).href).then(function (d) {
          return d && '@font-face{font-family:"' + fam + '";font-style:' + (r.style.getPropertyValue('font-style') || 'normal') + ';font-weight:' + (r.style.getPropertyValue('font-weight') || '400') +
            ';src:url(' + d + ');unicode-range:' + (r.style.getPropertyValue('unicode-range') || 'U+0-10FFFF') + '}';
        }));
      });
    });
    return Promise.all([Promise.all(fonts), Promise.all(css)]).then(function (x) { return x[0].join('') + x[1].join('\n'); });
  }
  function picture(svg) {
    return new Promise(function (ok, no) {
      var i = new Image();
      i.onload = function () { (i.decode ? i.decode().catch(function () {}) : Promise.resolve()).then(function () { ok(i); }); };
      i.onerror = function () { no(new Error('svg')); };
      i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  /* node: an element made for the picture (it need not be in the page); o: {width: CSS px, scale, in: the element of the
     page whose place it takes, so that rules about its parents still apply} */
  function png(node, o) {
    var doc = o.in.ownerDocument, html = doc.documentElement, W = o.width || 1200, scale = o.scale || 2;
    var look = root.getComputedStyle(doc.body), families = [];
    var wrap = node, ns = 'http://www.w3.org/1999/xhtml';
    for (var p = o.in; p && p !== html; p = p.parentElement) {
      var e = doc.createElementNS(ns, p.tagName.toLowerCase());
      [].forEach.call(p.attributes, function (a) { if (/^(class|id|data-[\w-]+)$/.test(a.name)) e.setAttribute(a.name, a.value); });
      e.setAttribute('style', 'display:contents!important;');
      e.appendChild(wrap); wrap = e;
    }
    var top = doc.createElementNS(ns, 'html');
    [].forEach.call(html.attributes, function (a) { if (/^(class|lang|data-[\w-]+)$/.test(a.name)) top.setAttribute(a.name, a.value); });
    top.setAttribute('style', 'display:block!important;height:auto!important;min-height:0!important;overflow:visible!important;background:none!important;' + ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'font-variant-numeric'].map(function (k) { return k + ':' + look.getPropertyValue(k); }).join(';'));
    top.appendChild(wrap);
    node.setAttribute('style', (node.getAttribute('style') || '') + ';box-sizing:border-box;margin:0!important;width:' + W + 'px');
    [look.fontFamily, root.getComputedStyle(html).getPropertyValue('--num'), root.getComputedStyle(html).getPropertyValue('--ui')].join(',').split(',').forEach(function (f) { f = f.replace(/["']/g, '').trim(); if (f && families.indexOf(f) < 0) families.push(f); });
    [].forEach.call(node.querySelectorAll('details:not([open])'), function (d) { d.remove(); });
    var imgs = [].slice.call(node.querySelectorAll('img')).map(function (i) {
      i.removeAttribute('loading'); i.removeAttribute('srcset');
      return data(new URL(i.getAttribute('src'), doc.baseURI).href).then(function (d) { i.setAttribute('src', d || BLANK); });
    });
    return Promise.all([styles(doc, node.textContent + ' 0123456789%.,:', families)].concat(imgs)).then(function (r) {
      var body = new XMLSerializer().serializeToString(top).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), attrs = '';
      [].forEach.call(html.attributes, function (a) { if (/^data-[\w-]+$/.test(a.name)) attrs += ' ' + a.name + '="' + a.value.replace(/[<>&"]/g, '') + '"'; });
      var make = function (H) {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"' + attrs + ' style="background:none;overflow:visible"><style>' + r[0].replace(/&/g, '&amp;').replace(/</g, '&lt;') +
          '</style><foreignObject x="0" y="0" width="' + W + '" height="' + H + '">' + body + '</foreignObject></svg>';
      };
      // how tall it is: a narrow strip of a very tall picture, to the last painted row
      return picture(make(TALL)).then(function (im) {
        var cv = doc.createElement('canvas'), g; cv.width = 4; cv.height = TALL;
        g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, W, TALL);
        var a = g.getImageData(1, 0, 1, TALL).data, H = TALL;
        while (H > 1 && !a[H * 4 - 1]) H--;
        return picture(make(H)).then(function (im2) {
          cv = doc.createElement('canvas'); cv.width = W * scale; cv.height = H * scale;
          g = cv.getContext('2d'); g.drawImage(im2, 0, 0, W * scale, H * scale);
          return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('png')); }, 'image/png'); });
        });
      });
    });
  }
  root.WCShot = { png: png, ranges: ranges, needs: needs };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WCShot;
})(typeof window !== 'undefined' ? window : globalThis);
