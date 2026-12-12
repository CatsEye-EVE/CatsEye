# Shared drawing helpers for the brand images (tools/brand/*.py). Needs Pillow, fontTools and brotli
# (pip install pillow fonttools brotli) and, for Japanese, Noto Sans JP: put NotoSansJP.ttf (the variable font from
# github.com/google/fonts, ofl/notosansjp) in tools/brand/fonts/ or point CATSEYE_JP_FONT at it.
import os, glob, functools, subprocess
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FD = os.path.join(ROOT, 'assets/fonts')
JP = os.environ.get('CATSEYE_JP_FONT') or os.path.join(os.path.dirname(__file__), 'fonts', 'NotoSansJP.ttf')
DJ = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
DJB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

@functools.lru_cache(None)
def cmap(path):
    try:
        return set(TTFont(path, lazy=True).getBestCmap().keys())
    except Exception:
        return set()

def chain(family, w):
    if family == 'saira':
        c = sorted(glob.glob(f'{FD}/saira-{w}-*.woff2'))
    else:
        c = [f'{FD}/plex-{w}-{s}.woff2' for s in ('latin','latin-ext','cyrillic','cyrillic-ext','greek','vietnamese')]
    c += sorted(glob.glob(f'{FD}/plexkr-{w}-*.woff2'), key=lambda p:int(p.rsplit('-',1)[1].split('.')[0]))
    c += [JP, DJB if w >= 600 else DJ]
    return c

@functools.lru_cache(None)
def pick(ch, family, w):
    o = ord(ch)
    for p in chain(family, w):
        if o in cmap(p):
            return p
    return DJ

@functools.lru_cache(None)
def font(path, size, w):
    f = ImageFont.truetype(path, size)
    if path == JP or '/plex-' in path:
        try:
            axes = f.get_variation_axes()
            f.set_variation_by_axes([w if a.get('name',b'') in (b'Weight','Weight') or i==0 else a['default'] for i,a in enumerate(axes)])
        except Exception: pass
    return f

def runs(text, family, w):
    out = []
    for ch in text:
        p = pick(ch, family, w) if not ch.isspace() else (out[-1][0] if out else pick('a', family, w))
        if out and out[-1][0] == p: out[-1][1] += ch
        else: out.append([p, ch])
    return out

def width(text, size, w=400, family='plex', track=0):
    tot = 0
    for p, s in runs(text, family, w):
        f = font(p, size, w)
        if track:
            for ch in s: tot += f.getlength(ch) + track
        else:
            tot += f.getlength(s)
    return tot - (track if track and text else 0)

def draw(d, xy, text, size, w=400, fill=(228,226,222), family='plex', track=0, anchor='ls'):
    """anchor: l/m/r + s (baseline). y is the baseline."""
    x, y = xy
    tw = width(text, size, w, family, track)
    if anchor[0] == 'm': x -= tw/2
    elif anchor[0] == 'r': x -= tw
    for p, s in runs(text, family, w):
        f = font(p, size, w)
        if track:
            for ch in s:
                d.text((x, y), ch, font=f, fill=fill, anchor='ls'); x += f.getlength(ch) + track
        else:
            d.text((x, y), s, font=f, fill=fill, anchor='ls'); x += f.getlength(s)
    return tw

def fit(text, maxw, size, w=400, family='plex', track=0, minsize=10):
    while size > minsize and width(text, size, w, family, track) > maxw: size -= 1
    return size

def wrap(text, maxw, size, w=400, family='plex'):
    words = text.split(' ')
    if len(words) == 1 or ' ' not in text:
        # CJK: wrap by char
        lines, cur = [], ''
        for ch in text:
            if width(cur+ch, size, w, family) > maxw and cur: lines.append(cur); cur = ch
            else: cur += ch
        return lines + ([cur] if cur else [])
    lines, cur = [], ''
    for wd in words:
        t = (cur + ' ' + wd).strip()
        if width(t, size, w, family) > maxw and cur: lines.append(cur); cur = wd
        else: cur = t
    return lines + ([cur] if cur else [])

ICON = os.path.join(ROOT, 'assets/icon-512.png')
def icon(size):
    return Image.open(ICON).convert('RGBA').resize((size, size), Image.LANCZOS)

def eye(size):
    """Eye mark without tile: inner crop of icon on transparent, keyed by brightness."""
    im = Image.open(ICON).convert('RGBA')
    W = im.width; c = int(W*0.13)
    im = im.crop((c, c, W-c, W-c)).resize((size, size), Image.LANCZOS)
    px = im.load()
    for yy in range(size):
        for xx in range(size):
            r,g,b,a = px[xx,yy]
            lum = max(r,g,b)
            k = max(0, min(255, int((lum-30)*255/90)))
            px[xx,yy] = (r,g,b, min(a, k))
    return im

def grid_bg(W, H, base=(12,15,19), line=(24,30,38), step=40):
    im = Image.new('RGB', (W, H), base); d = ImageDraw.Draw(im)
    for x in range(0, W, step): d.line([(x,0),(x,H)], fill=line)
    for y in range(0, H, step): d.line([(0,y),(W,y)], fill=line)
    return im

def vignette(im, strength=0.55):
    W,H = im.size
    m = Image.new('L', (W,H), 0); d = ImageDraw.Draw(m)
    d.ellipse([-W*0.2, -H*0.6, W*1.2, H*1.6], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(min(W,H)*0.3))
    dark = Image.new('RGB', (W,H), (0,0,0))
    return Image.composite(im, Image.blend(im, dark, strength), m)

def hgrad(W, H, stops):
    """stops: list of (pos0..1, (r,g,b,a))"""
    im = Image.new('RGBA', (W,H)); px = im.load()
    for x in range(W):
        t = x/(W-1)
        for i in range(len(stops)-1):
            if stops[i][0] <= t <= stops[i+1][0]:
                a,b = stops[i], stops[i+1]; u = (t-a[0])/max(1e-9,b[0]-a[0])
                c = tuple(int(a[1][k]+(b[1][k]-a[1][k])*u) for k in range(4)); break
        for y in range(H): px[x,y] = c
    return im

BG=(16,17,18); TEXT=(228,226,222); MUTED=(150,156,164); DATA=(110,168,220); AMBER=(211,154,69); TURN=(88,179,159); THERA=(176,138,216)

import json as _json
_SYS = None
def sysdata():
    global _SYS
    if _SYS is None:   # [id, English name, x, y, security] per system, and the gate pairs, from data/map.js
        js = ("global.window={};require(process.argv[1]);const M=window.WC_MAP;"
              "process.stdout.write(JSON.stringify({s:M.s.map(r=>[r[0],r[2],r[3],r[4],r[8]]),g:M.g}))")
        _SYS = _json.loads(subprocess.run(['node', '-e', js, os.path.join(ROOT, 'data/map.js')], capture_output=True, check=True).stdout)
    return _SYS

def seccol(sec):
    if sec >= 0.45: return (120, 170, 225)
    if sec > 0.0: return (211, 154, 69)
    return (196, 92, 80)

def starmap(W, H, cx=0, cy=0, scale=1.0, mono=None, lines=True, glow=True, ss=2, dot=1.6, alpha=1.0):
    """Render New Eden k-space from data/map.js. scale = px per map unit at output size."""
    D = sysdata(); S = D['s']
    Wb, Hb = W*ss, H*ss
    im = Image.new('RGBA', (Wb, Hb), (0,0,0,0)); d = ImageDraw.Draw(im)
    def P(r): return ((r[2]-cx)*scale*ss + Wb/2, (-r[3]-cy)*scale*ss + Hb/2)
    ks = lambda r: str(r[0]).startswith('300')
    if lines:
        g = D['g']
        for k in range(0, len(g), 2):
            a, b = S[g[k]], S[g[k+1]]
            if not (ks(a) and ks(b)): continue
            pa, pb = P(a), P(b)
            if max(pa[0],pb[0])<0 or min(pa[0],pb[0])>Wb or max(pa[1],pb[1])<0 or min(pa[1],pb[1])>Hb: continue
            d.line([pa, pb], fill=(90,110,140,int(70*alpha)), width=max(1,ss//1))
    dots = Image.new('RGBA', (Wb, Hb), (0,0,0,0)); dd = ImageDraw.Draw(dots)
    rr = dot*ss
    for r in S:
        if not ks(r): continue
        x, y = P(r)
        if -5<x<Wb+5 and -5<y<Hb+5:
            c = mono or seccol(r[4])
            dd.ellipse([x-rr,y-rr,x+rr,y+rr], fill=c+(int(235*alpha),))
    if glow:
        gl = dots.filter(ImageFilter.GaussianBlur(4*ss))
        im = Image.alpha_composite(im, gl); im = Image.alpha_composite(im, gl)
    im = Image.alpha_composite(im, dots)
    return im.resize((W, H), Image.LANCZOS)

def sysxy(name):
    for r in sysdata()['s']:
        if r[1] == name: return r[2], -r[3]
