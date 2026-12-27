"""Generate type metadata only, never icon files. Pass the CCP JSONL SDE zip."""
import json
from pathlib import Path
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as z:
    ships = {g['_key'] for g in map(json.loads, z.open('groups.jsonl')) if g.get('categoryID') == 6}
    special = {k: [] for k in (1, 5, 15)}
    for t in map(json.loads, z.open('types.jsonl')):
        if t.get('published') and t.get('metaGroupID') in special:
            if t['metaGroupID'] != 1 or t['groupID'] in ships:
                special[t['metaGroupID']].append(t['_key'])
assert special[1] and 60479 in special[15] and 14484 in special[5]
path = Path(__file__).resolve().parents[1] / 'app/util.js'
s = path.read_text()
i = s.index('  var SPECIAL = ')
j = s.index('\n', i)
path.write_text(s[:i] + '  var SPECIAL = ' + json.dumps(special, separators=(',', ':')) + ';' + s[j:])
