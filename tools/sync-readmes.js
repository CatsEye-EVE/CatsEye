// Keep release summaries aligned with the canonical seven-language patch history.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const patch = require('../data/patches.json').patches[0];
function summary(lang) {
  const bullets = patch.text[lang].trim().split(/\n+/).map(line => '- ' + line.replace(/^·\s*/, '')).join('\n');
  return '<!-- release:start -->\n**[' + patch.v + ' · ' + patch.title[lang] + '](' + patch.url + ')**\n\n' + bullets + '\n<!-- release:end -->';
}
function sync(check, root = path.join(__dirname, '..')) {
  for (const lang of ['ko', 'en', 'ru', 'ja', 'de', 'es', 'fr']) {
    const file = path.join(root, lang === 'en' ? 'README.md' : 'README.' + lang + '.md');
    const old = fs.readFileSync(file, 'utf8');
    const section = /<!-- release:start -->[\s\S]*?<!-- release:end -->/;
    if (!section.test(old)) throw Error('Missing release markers in ' + file);
    // Keep the checkout's line endings when comparing and when updating the release block.
    const eol = old.includes('\r\n') ? '\r\n' : '\n';
    const updated = old.replace(section, () => summary(lang).replace(/\n/g, eol));
    if (old !== updated) {
      if (check) throw Error('Run node tools/sync-readmes.js to update ' + file);
      fs.writeFileSync(file, updated);
    }
  }
}
if (require.main === module) sync(process.argv.includes('--check'));
module.exports = { sync };
