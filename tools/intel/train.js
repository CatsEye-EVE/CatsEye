// Offline, dependency-free, deterministic full-batch softmax regression.
// No evaluation inputs are loaded by this script.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const target = path.resolve(__dirname, '../../app/intelmodel.js');

// Pin only the six English hulls used in training. Future SDE changes
// must not change the result of fitting the same examples.
function readModel() {
  const ships = ['Bantam', 'Condor', 'Griffin', 'Slasher', 'Rifter', 'Reaper'];
  const window = {WC_SHIPS: {t: ships.map(s => [0, 0, s])}}, module = {exports: {}};
  vm.runInNewContext(fs.readFileSync(target, 'utf8'), {window, module});
  return module.exports;
}

function fit() {
  const {labels, features} = readModel();
  const samples = require('./training');
  const rows = labels.flatMap((label, y) => samples[label].map(text => ({
    x: features(text)?.vector, y, weight: 1 / samples[label].length / labels.length,
  })));
  if (rows.some(row => !row.x)) throw new Error('Invalid training row');
  const weights = labels.map(() => Array(rows[0].x.length).fill(0));
  for (let epoch = 0; epoch < 900; epoch++) {
    const gradients = weights.map(w => w.map(a => 0.001 * a));
    for (const {x, y, weight} of rows) {
      const logits = weights.map(w => w.reduce((s, a, k) => s + a*x[k], 0));
      const exp = logits.map(z => Math.exp(z - Math.max(...logits)));
      const sum = exp.reduce((a, b) => a + b);
      for (let j = 0; j < weights.length; j++) {
        const d = weight * (exp[j] / sum - Number(j === y));
        for (let k = 0; k < x.length; k++) gradients[j][k] += d*x[k];
      }
    }
    weights.forEach((w, j) => w.forEach((a, k) => { w[k] = a - gradients[j][k]; }));
  }
  return weights.map(w => w.map(v => Number(v.toFixed(6))));
}

if (require.main === module) {
  const old = fs.readFileSync(target, 'utf8');
  const marker = /^  var weights = .*; \/\/ fitted$/m;
  if (!marker.test(old)) throw new Error('Missing weight marker');
  const next = old.replace(marker, '  var weights = ' + JSON.stringify(fit()) + '; // fitted');
  if (process.argv[2] === '--write') fs.writeFileSync(target, next);
  else if (old !== next) throw new Error('Weights differ; run node tools/intel/train.js --write');
  console.log('Offline training complete; fitted weights verified.');
}
