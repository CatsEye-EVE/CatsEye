# Prints only sizes and counts of a converted build: no file contents.
import os, sys, statistics
root = sys.argv[1]
folders = {}
for d, _, files in os.walk(root):
    rel = os.path.relpath(d, root)
    top = rel.split(os.sep)[0] if rel != '.' else '(top)'
    for f in files:
        s = os.path.getsize(os.path.join(d, f))
        ext = os.path.splitext(f)[1] or '(none)'
        folders.setdefault((top, ext), []).append(s)
total = 0
for (top, ext), sizes in sorted(folders.items(), key=lambda kv: -sum(kv[1])):
    t = sum(sizes); total += t
    print(f"{top:24s} {ext:8s} files={len(sizes):6d} total={t/1e6:9.1f}MB median={statistics.median(sizes)/1e3:8.1f}KB max={max(sizes)/1e3:9.1f}KB")
print(f"TOTAL {total/1e6:.1f}MB")
