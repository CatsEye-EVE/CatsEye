# Share cards per feature, 1280x640: assets/brand/share/share-<feature>-<lang>.jpg
# Run from anywhere: python3 tools/brand/cards.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from PIL import Image, ImageDraw, ImageFilter
G = os.path.join(lib.ROOT, 'assets/guide')
OUT = os.path.join(lib.ROOT, 'assets/brand/share')
URL = 'catseye-eve.github.io/CatsEye'
F = [  # id, shots [(file, crop box)], texts
 ('app', [('screen', (0,0,1280,640))],
  dict(ko=('EVE 온라인 지도와 시세를 한 화면에', '경로, 게캠, 실시간 킬, 캡 점프, 지타 시세까지. 설치 없이 브라우저에서 바로 씁니다.'),
       en=('EVE Online map and market in one place', 'Routes, gate camps, live kills, capital jumps and Jita prices. Runs in the browser, nothing to install.'))),
 ('route', [('route', (0,0,380,589)), ('system', (0,0,380,589))],
  dict(ko=('게이트 경로 짜기', '가장 짧은 길과 더 안전한 길을 나란히 보여 주고, 가는 길의 게캠과 최근 킬도 함께 짚어 줍니다.'),
       en=('Plan a gate route', 'The shortest route and a safer one side by side, with gate camps and recent kills along the way.'))),
 ('jump', [('jump', (440,40,1270,650))],
  dict(ko=('캡 점프 경로', '배 종류와 점프 드라이브 최적화 레벨만 고르면 점프 경로와 거리를 광년으로 계산합니다.'),
       en=('Capital jump routes', 'Pick your ship and Jump Drive Calibration level, and get the jump route and its distance in light-years.'))),
 ('kills', [('modes', (220,40,1240,640))],
  dict(ko=('게캠·퍽치기와 실시간 킬', 'zKillboard 실시간 피드로 로섹·널섹 킬을 몇 초 안에 지도에 찍습니다.'),
       en=('Gate camps and live kills', "zKillboard's live feed puts lowsec and nullsec kills on the map within seconds."))),
 ('market', [('market', (250,0,1090,630))],
  dict(ko=('시세 보기', '지타 시세, 급등·급락 품목, 체결 급증을 한 화면에서 봅니다.'),
       en=('Reading the market', 'Jita prices, top movers and volume spikes on one screen.'))),
 ('haul', [('haul', (255,95,1270,560))],
  dict(ko=('점프당 수익', '한 허브에서 사서 다른 허브에 팔 때 점프 하나당 얼마가 남는지 계산합니다.'),
       en=('Profit per jump', 'Buy at one hub, sell at another, and see what each jump earns.'))),
 ('agents', [('agents', (480,0,1280,640))],
  dict(ko=('에이전트 찾기', '분야, 레벨, 팩션, 시큐리티로 에이전트를 찾고 몇 점프 거리인지 보여 줍니다.'),
       en=('Finding agents', 'Find agents by division, level, faction and security, with the jumps to each one.'))),
 ('draw', [('draw', (0,0,920,650))],
  dict(ko=('그리기와 공유 방', '지도에 선과 화살표를 그리고, 공유 방에서 플릿과 같은 그림을 봅니다.'),
       en=('Drawing and shared rooms', 'Draw lines and arrows on the map and share them with your fleet in a room.'))),
]
SUB = dict(ko='웹 · Windows · macOS · Linux · 무료', en='Web · Windows · macOS · Linux · Free')

def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0,0,im.width-1,im.height-1], r, fill=255)
    im = im.convert('RGBA'); im.putalpha(m); return im

def panel(canvas, img, box):
    x0,y0,x1,y1 = box; bw, bh = x1-x0, y1-y0
    s = min(bw/img.width, bh/img.height)
    im = img.resize((int(img.width*s), int(img.height*s)), Image.LANCZOS)
    px = x0 + (bw-im.width)//2; py = y0 + (bh-im.height)//2
    sh = Image.new('RGBA', canvas.size, (0,0,0,0))
    ImageDraw.Draw(sh).rounded_rectangle([px+6,py+14,px+im.width+6,py+im.height+14], 14, fill=(0,0,0,170))
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(16)))
    canvas.alpha_composite(rounded(im, 12), (px, py))
    ImageDraw.Draw(canvas).rounded_rectangle([px,py,px+im.width-1,py+im.height-1], 12, outline=(60,80,104,255), width=2)

def card(fid, shots, lang, title, desc):
    W, H = 1280, 640
    im = Image.new('RGBA', (W, H), (11,13,16,255))
    jx, jy = lib.sysxy('Jita')
    sm = lib.starmap(W, H, jx+40, jy+60, 1.9, dot=1.3, alpha=0.45)
    im.alpha_composite(sm)
    shade = lib.hgrad(W, H, [(0,(11,13,16,250)),(0.42,(11,13,16,225)),(1,(11,13,16,120))])
    im.alpha_composite(shade)
    d = ImageDraw.Draw(im)
    d.rectangle([0,0,W,5], fill=lib.DATA+(255,))
    im.alpha_composite(lib.icon(64), (60, 56))
    lib.draw(d, (140, 100), "CAT'S EYE", 30, 700, lib.TEXT, family='saira', track=7)
    X, MW = 64, 460
    ts = 54
    while ts > 30:
        lines = lib.wrap(title, MW, ts, 700)
        if len(lines) <= 2: break
        ts -= 2
    y = 230 if len(lines) == 1 else 210
    for ln in lines:
        lib.draw(d, (X, y), ln, ts, 700, lib.TEXT); y += int(ts*1.22)
    y += 14
    for ln in lib.wrap(desc, MW, 25, 400)[:4]:
        lib.draw(d, (X, y), ln, 25, 400, (186,190,196)); y += 38
    lib.draw(d, (X, 552), URL, 24, 600, lib.DATA)
    lib.draw(d, (X, 590), SUB[lang], 19, 400, lib.MUTED)
    imgs = [Image.open(f'{G}/{f}-{lang}.webp').convert('RGB').crop(b) for f, b in shots]
    if len(imgs) == 1:
        panel(im, imgs[0], (560, 60, 1236, 584))
    else:
        panel(im, imgs[0], (566, 52, 896, 590)); panel(im, imgs[1], (912, 52, 1242, 590))
    return im.convert('RGB')

if __name__ == '__main__':
    for fid, shots, tx in F:
        for lang, (t, ds) in tx.items():
            card(fid, shots, lang, t, ds).save(f'{OUT}/share-{fid}-{lang}.jpg', quality=90, optimize=True, progressive=True)
