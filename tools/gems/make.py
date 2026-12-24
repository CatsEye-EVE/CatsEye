#!/usr/bin/env python3
"""The stones of the tiers (app/opintel.js, gem()): python3 tools/gems/make.py [--large DIR]

gem.c follows the light through a cut stone: refraction, reflections inside, colour lost on the way, once per colour.
Needs gcc, numpy and Pillow. Writes the four small pictures into app/opintel.js and three of them
to assets/gems; --large also saves them at 1024 px.
"""
import base64, io, os, re, subprocess, sys, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, '..', '..', 'app', 'opintel.js')
PX = 72   # shown at 13 to 24, on screens of up to three times the density
# cut, tilt, turn | index of refraction, spread to red and to blue | light left per radius in r, g, b | sheen, light from behind | exposure, colour, glare
STONES = {
    'Silver': ('round 16 11', '2.42 .012 .032', '.89 .935 .975', '0 1.2', (1.25, .8, .35)),
    'Ruby': ('octagon 14 0', '1.77 .006 .010', '.87 .045 .17', '0 1', (1.45, 1.0, .35)),
    'Obsidian': ('marquise 8 9', '1.75 .003 .004', '.23 .042 .33', '.05 .25', (1.6, 1.1, .35)),
    'VIP': ('hexagon 16 0', '1.93 .008 .012', '.985 .70 .13', '0 1', (1.6, 1.1, .3)),
}


def blur(a, r):
    n = int(r * 3) + 1
    x = np.arange(-n, n + 1)
    k = np.exp(-x * x / (2 * r * r))
    m = a.shape[0] + 2 * n
    f = np.fft.rfft(k / k.sum(), m)
    for ax in (0, 1):
        b = np.fft.irfft(np.fft.rfft(a, m, axis=ax) * (f[:, None] if ax == 0 else f[None, :]), m, axis=ax)
        a = np.take(b, np.arange(n, n + a.shape[ax]), axis=ax)
    return a


def picture(raw, size, exposure, colour, glare):
    a = np.fromfile(raw, np.float32).reshape(size, size, 4)
    al, rgb = a[..., 3:4], a[..., :3]
    hot, b = np.clip(rgb * exposure - 1.2, 0, 6), np.zeros_like(rgb)
    for r, w in ((size / 90, .5), (size / 30, .3)):
        for c in range(3):
            b[..., c] += w * blur(hot[..., c], r)
    x = (np.where(al > 0, rgb / np.maximum(al, 1e-6), 0) + glare * b * (al > 0)) * exposure
    m = x @ np.array([.3, .45, .25], np.float32)   # what is very bright goes towards white
    k = .05 + .20 * np.clip(m - .55, 0, 1.2)[..., None]
    x = x * (1 - k) + m[..., None] * k
    x = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
    g = x.mean(-1, keepdims=True)
    x = np.clip(g + (x - g) * colour, 0, 1) ** (1 / 2.2)
    return Image.fromarray((np.concatenate([x, al], -1) * 255 + .5).astype(np.uint8), 'RGBA')


def main():
    large = sys.argv[sys.argv.index('--large') + 1] if '--large' in sys.argv else None
    size, out = 1024 if large else 576, {}
    with tempfile.TemporaryDirectory() as tmp:
        exe = os.path.join(tmp, 'gem')
        subprocess.run(['gcc', '-O3', '-march=native', '-fopenmp', os.path.join(HERE, 'gem.c'), '-o', exe, '-lm'], check=True)
        for name, (cut, ior, left, more, look) in STONES.items():
            raw, (c, tilt, turn) = os.path.join(tmp, name), cut.split()
            subprocess.run([exe, c, str(size), '4', tilt, turn, raw] + ior.split() + left.split() + more.split(), check=True)
            im = picture(raw, size, *look)
            if large:
                im.save(os.path.join(large, name.lower() + '.png'))
            f = io.BytesIO()
            im.resize((PX, PX), Image.LANCZOS).save(f, 'WEBP', quality=86, method=6)
            out[name] = base64.b64encode(f.getvalue()).decode()
            print(name, len(f.getvalue()), 'bytes')
    src = open(APP, encoding='utf-8').read()
    for name, data in out.items():
        src, n = re.subn(r"(\n      " + name + r": ')[A-Za-z0-9+/=]*'", lambda m: m.group(1) + data + "'", src)
        assert n == 1, name
    open(APP, 'w', encoding='utf-8').write(src)
    for name, data in out.items():   # the same pictures as files, for the names in a map room and the member themes
        if name != 'Silver':
            open(os.path.join(HERE, '..', '..', 'assets', 'gems', name.lower() + '.webp'), 'wb').write(base64.b64decode(data))


if __name__ == '__main__':
    main()
