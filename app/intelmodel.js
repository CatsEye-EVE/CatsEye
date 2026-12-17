/* Local paste classifier. The caller must still validate the rows with the
   actual parsers. A score isn't consent to query ESI, or a measured accuracy.
   Regenerate the fitted weights: node tools/intel/train.js --write */
(function (root) {
  'use strict';

  var labels = ['ds', 'lc', 'unsure'];
  var weights = [[-0.574127,-0.629739,-0.145466,1.127482,0.317452,1.456865,0.555703,0.880359,2.177512,-0.991376,-0.835154,-0.736101,-0.146951,-0.466247,-0.482477,-0.117907,-1.100928,-1.014826,-0.337612,-0.512922],[-0.319279,0.601721,0.211201,-0.651948,-0.381989,-0.846636,-0.232407,-0.659345,-0.995755,2.623582,-0.901674,1.396586,0.224655,-0.188283,2.655349,-3.223455,-1.151054,-0.526929,-1.323258,-1.665559],[0.893406,0.028018,-0.065734,-0.475534,0.064536,-0.610229,-0.323296,-0.221014,-1.181758,-1.632206,1.736829,-0.660486,-0.077704,0.654529,-2.172872,3.341362,2.251982,1.541756,1.66087,2.178481]]; // fitted
  var source, hulls = new Set();

  // Reuse the ship names the D-scan parser already loaded, never fetch data.
  function shipNames() {
    var table = root.WC_SHIPS && root.WC_SHIPS.t;
    if (source !== table) {
      source = table;
      hulls = new Set();
      if (table) table.forEach(function (row) {
        row.slice(2).forEach(function (s) { if (typeof s === 'string') hulls.add(s.toLowerCase()); });
      });
    }
    return hulls;
  }

  var time = /^\[\s*(?:\d{4}[./-]\d\d[./-]\d\d\s+)?\d{1,2}:\d\d(?::\d\d)?\s*(?:[ap]m)?\s*\]\s*([^>:\t]{1,38})[>:]\s*/i;
  var unit = /(?:^|\s)\d[\d.,'’\s]{0,24}(?:km|m|au|ae|ua|км|м|а\.?\s?е\.?|天文単位)(?=\s|$)/i;
  var name = /^[a-z0-9][a-z0-9.'-]*(?: [a-z0-9.'-]+){0,2}$/i;
  // Ordinary instructions and headings can also be short and capitalized.
  var prose = /\b(?:i|we|you|is|are|the|it|of|to|from|and|please|can|go|buy|sell|list|shopping|price|total|item|quantity|password|email|send|report|meeting|notes|todo|secret|token|phone|contact|address|account|private|login|invoice|bank|card|credentials|key|passcode|access|code|work|task|number|name|company|customer|employee|first|last|home|office|table|summary|update|call|pay|team|delivery|agenda|budget|check|daily|weekly|final|draft|project|food|milk|bread|apple|coffee|hello|thanks|good|morning|finance|test|document|confidential|department|manager|expense|schedule|file|payroll|medical|patient|contract|salary|date|payment|order|amount|balance|client|credit|security|database|phonebook|fruit|banana|join|channel|local|system|bearer)(?=\b|\d)/i;

  // Aggregate document-level features only. No name, message or paste history
  // is retained; the only cache above is an index of public hull types.
  function features(text) {
    if (typeof text !== 'string' || !text || text.length > 500000) return null;
    var lines = text.split(/\r\n?|\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var n = lines.length;
    if (!n || n > 2000 || lines.some(function (s) { return s.length > 1024; })) return null;
    var ships = shipNames(), distinct = new Set();
    var chat = 0, ids = 0, cols = 0, distance = 0, dash = 0, hull = 0, scan = 0;
    var names = 0, title = 0, handle = 0, words = 0, sentences = 0, bad = 0;
    lines.forEach(function (line) {
      var m = time.exec(line), row = m ? line.slice(m[0].length) : line;
      var range = unit.exec(row);
      var id = /^\d{1,8}\s/.test(row) && !(range && range.index === 0), tabular = /\t|\s{2,}/.test(row);
      var dist = !!range, missing = /\s-$/.test(row);
      var body = row.replace(unit, ' ').trim().toLowerCase();
      var known = ships.has(body) || body.split(/\t|\s{2,}/).some(function (s) { return ships.has(s.trim()); });
      var isScan = !!body && (dist || missing) && (id || known || tabular);
      if (isScan) scan++;
      if (m && !isScan) {
        var speaker = m[1].trim();
        if (speaker.length >= 3 && name.test(speaker) && /[a-z]/i.test(speaker) && !/^EVE System$/i.test(speaker)) chat++;
        else bad++;
        return;
      }
      if (id) ids++;
      if (tabular) cols++;
      if (dist) distance++;
      if (missing) dash++;
      if (known) hull++;
      if (isScan) return;
      if (line.length < 3 || line.length > 37 || !name.test(line) || !/[a-z]/i.test(line) ||
          dist || known || /^EVE System$/i.test(line)) { bad++; return; }
      names++;
      distinct.add(line.toLowerCase());
      if (line.split(' ').every(function (s) { return /^[A-Z]/.test(s); })) title++;
      if (/\d|['-]|[a-z][A-Z]/.test(line)) handle++;
      if (line.includes(' ')) words++;
      if (prose.test(line) || /\.$/.test(line)) sentences++;
    });
    return {scanOnly: scan === n, localOnly: chat === n || (names === n && distinct.size >= 2),
      vector: [1, Number(n > 1), Number(n >= 4), ids/n, cols/n, distance/n, dash/n, hull/n,
      scan/n, chat/n, names/n, title/n, handle/n, words/n, Number(distinct.size >= 2),
      Number(sentences > 0), Number(bad > 0), Number(scan > 0 && scan < n),
      Number(chat > 0 && chat < n), Number(names > 0 && names < n)]};
  }

  function predict(text) {
    var f = features(text);
    if (!f) return {kind: 'unsure', confidence: 0};
    var x = f.vector;
    var z = weights.map(function (w) { return w.reduce(function (s, v, i) { return s + v*x[i]; }, 0); });
    var best = Math.max.apply(null, z);
    var score = 1 / z.reduce(function (s, v) { return s + Math.exp(v - best); }, 0);
    var kind = labels[z.indexOf(best)];
    // Do not select a positive class on an incomplete or mixed paste, even
    // when one format strongly dominates. The score is uncalibrated.
    if (score < 0.85 || (kind === 'ds' && !f.scanOnly) || (kind === 'lc' && !f.localOnly)) {
      return {kind: 'unsure', confidence: 0};
    }
    return {kind: kind, confidence: score};
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = {predict: predict, features: features, labels: labels};
  if (typeof window !== 'undefined') root.WCIntelModel = {predict: predict};
})(typeof window !== 'undefined' ? window : globalThis);
