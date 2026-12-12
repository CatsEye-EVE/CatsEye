# Top-bar eye mark: app/mark.png (map, guide, About page; shown at 38x26 CSS px).
# Cut from assets/icon-512.png with room around the whole eye, keyed to transparent by brightness,
# so it sits on the bar colour instead of a dark box. The light theme puts a dark tile behind it in CSS.
# Run from anywhere: python3 tools/brand/mark.py
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
ICON = os.path.join(ROOT, 'assets/icon-512.png')

W, H = 38, 26          # CSS px
SCALE = 3              # file is 3x for sharp screens
BOX = (56, 150, 436, 410)  # eye with both lids and the tear point, in icon-512 px (380x260, same ratio as W:H)
LO, HI = 24, 104       # brightness that maps to alpha 0 .. 255

def mark():
    im = Image.open(ICON).convert('RGBA').crop(BOX).resize((W*SCALE, H*SCALE), Image.LANCZOS)
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            k = max(0, min(255, int((max(r, g, b) - LO) * 255 / (HI - LO))))
            px[x, y] = (r, g, b, min(a, k))
    return im

if __name__ == '__main__':
    out = os.path.join(ROOT, 'app/mark.png')
    mark().save(out, optimize=True)
    print('wrote', out)
