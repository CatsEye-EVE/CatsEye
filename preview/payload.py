import base64, json, os, re, sys
out, dist, dest = sys.argv[1], sys.argv[2], sys.argv[3]
files = {}
for root, _, fs in os.walk(out):
    for f in fs:
        p = os.path.join(root, f); rel = os.path.relpath(p, out).replace(os.sep, '/')
        files[rel] = base64.b64encode(open(p, 'rb').read()).decode()
mods = {}
for f in os.listdir(dist):
    if f.endswith('.js'):
        mods[f] = open(os.path.join(dist, f), encoding='utf-8').read()
deps = {k: sorted(set(re.findall(r'from\s+"\./([\w.]+)"', v) + re.findall(r"from\s+'\./([\w.]+)'", v))) for k, v in mods.items()}
order, seen = [], set()
def visit(k, stack=()):
    if k in seen: return
    if k in stack: raise SystemExit('cycle ' + k)
    for d in deps[k]: visit(d, stack + (k,))
    seen.add(k); order.append(k)
visit('index.js')
json.dump({'files': files, 'mods': {k: mods[k] for k in order}, 'order': order}, open(dest, 'w'))
print(len(order), 'modules', len(files), 'files', os.path.getsize(dest) // 1024, 'KB')
