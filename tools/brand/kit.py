# Streamer kit: assets/brand/streamer-kit/ (logos, Twitch panel, OBS overlays, thumbnail badge, end card)
# Run from anywhere: python3 tools/brand/kit.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(lib.ROOT, 'assets/brand/streamer-kit')
URL = 'catseye-eve.github.io/CatsEye'
TAG = 'EVE ONLINE · INTELLIGENCE · OVERVIEW'

def wordmark(h, text_col=lib.TEXT, tag=True, tag_col=(150,166,186)):
    """icon + CAT'S EYE (+ tagline) on transparent, height h."""
    ss = 2; H = h*ss
    ic = lib.icon(H)
    ws = int(H*0.42); track = int(ws*0.24)
    tw = lib.width("CAT'S EYE", ws, 700, 'saira', track)
    ts = int(H*0.13); ttr = int(ts*0.28)
    tgw = lib.width(TAG, ts, 600, 'saira', ttr) if tag else 0
    W = H + int(H*0.28) + int(max(tw, tgw)) + 4
    im = Image.new('RGBA', (W, H), (0,0,0,0)); im.alpha_composite(ic)
    d = ImageDraw.Draw(im); x = H + int(H*0.28)
    if tag:
        lib.draw(d, (x, int(H*0.58)), "CAT'S EYE", ws, 700, text_col, 'saira', track)
        lib.draw(d, (x, int(H*0.84)), TAG, ts, 600, tag_col, 'saira', ttr)
    else:
        lib.draw(d, (x, int(H*0.68)), "CAT'S EYE", ws, 700, text_col, 'saira', track)
    return im.resize((W//ss, h), Image.LANCZOS)

def save(im, name): im.save(f'{OUT}/{name}', optimize=True)

def pill(size, fill, r):
    im = Image.new('RGBA', size, (0,0,0,0)); ImageDraw.Draw(im).rounded_rectangle([0,0,size[0]-1,size[1]-1], r, fill=fill); return im

T = dict(
 ko=dict(panel='EVE 지도 · 경로 · 게캠 · 시세', lower='Cat\'s Eye 지도 사용 중', end_h='오늘 방송에서 쓴 지도', end_s='경로, 게캠, 실시간 킬, 캡 점프, 지타 시세까지 무료로', plat='웹 · Windows · macOS · Linux · 무료', thumb='CAT\'S EYE 지도'),
 en=dict(panel='EVE map · routes · camps · market', lower='Map: Cat\'s Eye', end_h='The EVE map used today', end_s='Routes, gate camps, live kills, capital jumps and Jita prices in one place', plat='Web · Windows · macOS · Linux · Free', thumb='MAP: CAT\'S EYE'),
)

def logos():
    save(lib.icon(512), 'logo-icon-512.png')
    save(wordmark(240), 'logo-wordmark-light.png')            # for dark backgrounds
    save(wordmark(240, (20,24,30), True, (70,84,100)), 'logo-wordmark-dark.png')  # for light backgrounds
    wm = wordmark(160, tag=False)
    b = pill((wm.width+96, 220), (11,13,16,235), 28)
    ImageDraw.Draw(b).rounded_rectangle([0,0,b.width-1,b.height-1], 28, outline=(60,80,104,255), width=3)
    b.alpha_composite(wm, (48, 30)); save(b, 'logo-badge.png')

def panel(lang):
    W, H = 320, 100; ss = 3
    im = Image.new('RGBA', (W*ss, H*ss), (11,13,16,255))
    sm = lib.starmap(W*ss, H*ss, *lib.sysxy('Jita'), 4.0*ss, dot=1.4*ss, alpha=0.5)
    fade = lib.hgrad(W*ss, H*ss, [(0,(0,0,0,0)),(0.45,(0,0,0,0)),(1,(0,0,0,255))]).split()[3]
    sm.putalpha(Image.composite(sm.split()[3], Image.new('L', sm.size, 0), fade)); im.alpha_composite(sm)
    d = ImageDraw.Draw(im)
    d.rectangle([0,0,4*ss,H*ss], fill=lib.DATA+(255,))
    im.alpha_composite(lib.icon(64*ss), (18*ss, 18*ss))
    lib.draw(d, (96*ss, 50*ss), "CAT'S EYE", 24*ss, 700, lib.TEXT, 'saira', 5*ss)
    t = T[lang]['panel']; s = lib.fit(t, 206*ss, 13*ss, 500)
    lib.draw(d, (96*ss, 74*ss), t, s, 500, (170,180,192))
    save(im.resize((W, H), Image.LANCZOS).convert('RGB'), f'twitch-panel-{lang}.png')

def lower_third(lang):
    W, H = 1920, 1080
    im = Image.new('RGBA', (W, H), (0,0,0,0))
    t = T[lang]
    hs, us = 40, 26
    w = max(lib.width(t['lower'], hs, 700), lib.width(URL, us, 600)) + 150
    bar = pill((int(w), 132), (11,13,16,225), 18)
    d = ImageDraw.Draw(bar)
    d.rounded_rectangle([0,0,bar.width-1,bar.height-1], 18, outline=(60,80,104,255), width=2)
    d.rectangle([0,18,5,bar.height-18], fill=lib.DATA+(255,))
    bar.alpha_composite(lib.icon(92), (24, 20))
    lib.draw(d, (136, 64), t['lower'], hs, 700, lib.TEXT)
    lib.draw(d, (136, 104), URL, us, 600, lib.DATA)
    im.alpha_composite(bar, (64, H-64-132))
    save(im, f'overlay-lower-third-{lang}.png')

def corner():
    wm = wordmark(64, tag=False)
    b = pill((wm.width+40, 88), (11,13,16,200), 16)
    b.alpha_composite(wm, (20, 12)); save(b, 'overlay-corner.png')

def thumb_badge(lang):
    t = T[lang]['thumb']; s = 54
    w = lib.width(t, s, 700, 'saira', 6) + 150
    b = pill((int(w), 120), (11,13,16,240), 22)
    d = ImageDraw.Draw(b); d.rounded_rectangle([0,0,b.width-1,b.height-1], 22, outline=lib.DATA+(255,), width=4)
    b.alpha_composite(lib.icon(84), (20, 18))
    lib.draw(d, (122, 82), t, s, 700, lib.TEXT, 'saira', 6)
    save(b, f'thumbnail-badge-{lang}.png')

def endcard(lang):
    W, H = 1920, 1080; t = T[lang]
    im = Image.new('RGBA', (W, H), (9,11,14,255))
    jx, jy = lib.sysxy('Jita')
    im.alpha_composite(lib.starmap(W, H, jx-40, jy+90, 2.2, dot=1.6, alpha=0.8))
    im.alpha_composite(lib.hgrad(W, H, [(0,(9,11,14,250)),(0.5,(9,11,14,190)),(1,(9,11,14,60))]))
    d = ImageDraw.Draw(im)
    im.alpha_composite(wordmark(150), (140, 170))
    hs = lib.fit(t['end_h'], 1100, 96, 700)
    lib.draw(d, (140, 520), t['end_h'], hs, 700, lib.TEXT)
    y = 600
    for ln in lib.wrap(t['end_s'], 1000, 40, 400): lib.draw(d, (140, y), ln, 40, 400, (186,190,196)); y += 58
    lib.draw(d, (140, 860), URL, 54, 600, lib.DATA)
    lib.draw(d, (140, 930), t['plat'], 34, 400, lib.MUTED)
    save(im.convert('RGB'), f'endcard-{lang}.png')

if __name__ == '__main__':
    logos(); corner()
    for lang in T: panel(lang); lower_third(lang); thumb_badge(lang); endcard(lang)
