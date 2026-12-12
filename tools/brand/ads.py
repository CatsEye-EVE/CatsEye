# Ad-inquiry banners, 1200x200: assets/brand/ad-inquiry/ad-{map,slot}-<lang>.webp
# Run from anywhere: python3 tools/brand/ads.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(lib.ROOT, 'assets/brand/ad-inquiry')
E = 'evecatseye@gmail.com'
T = {
 'ko': dict(h1='EVE 파일럿들이 쓰는 지도에 배너를 걸어 보세요', sub='1200×200 배너와 링크를 {e} 으로 보내 주세요',
            lab='광고 문의', h2='이 자리에 배너를 걸 수 있어요', sub2='지도·시세 화면 아래 배너 자리'),
 'en': dict(h1='Put your banner on the map EVE pilots use', sub='Send a 1200×200 banner and its link to {e}',
            lab='ADVERTISE', h2='This spot is open', sub2='Banner slot under the map and the market'),
 'ru': dict(h1='Ваш баннер на карте пилотов EVE', sub='Баннер 1200×200 и ссылку присылайте на {e}',
            lab='РЕКЛАМА', h2='Это место свободно', sub2='Баннер под картой и рынком'),
 'ja': dict(h1='EVEパイロットが使う地図にバナーを', sub='1200×200 の画像とリンク先を {e} まで',
            lab='広告募集', h2='この枠、空いています', sub2='マップとマーケット画面の下のバナー枠'),
 'de': dict(h1='Ihr Banner auf der Karte der EVE-Piloten', sub='Banner (1200×200) und Link an {e}',
            lab='WERBUNG', h2='Dieser Platz ist frei', sub2='Bannerplatz unter Karte und Markt'),
 'es': dict(h1='Tu banner en el mapa de los pilotos de EVE', sub='Envía un banner de 1200×200 y su enlace a {e}',
            lab='PUBLICIDAD', h2='Este espacio está libre', sub2='Espacio bajo el mapa y el mercado'),
 'fr': dict(h1='Votre bannière sur la carte des pilotes d’EVE', sub='Envoyez une bannière 1200×200 et son lien à {e}',
            lab='PUBLICITÉ', h2='Cet emplacement est libre', sub2='Emplacement sous la carte et le marché'),
}

def rich(d, x, y, tmpl, size, w=400, fill=lib.MUTED, hi=lib.DATA, hw=600):
    a, b = tmpl.split('{e}')
    x += lib.draw(d, (x, y), a, size, w, fill)
    x += lib.draw(d, (x, y), E, size, hw, hi)
    lib.draw(d, (x, y), b, size, w, fill)

def richw(tmpl, size, w=400, hw=600):
    a, b = tmpl.split('{e}')
    return lib.width(a, size, w) + lib.width(E, size, hw) + lib.width(b, size, w)

def map_variant(lang):
    W, H = 1200, 200
    im = Image.new('RGBA', (W, H), (11,13,16,255))
    jx, jy = lib.sysxy('Jita')
    sm = lib.starmap(760, H, jx-90, jy+10, 2.8, dot=1.7)
    fade = lib.hgrad(760, H, [(0,(0,0,0,0)),(0.5,(0,0,0,0)),(0.75,(0,0,0,255)),(1,(0,0,0,255))]).split()[3]
    sm.putalpha(Image.composite(sm.split()[3], Image.new('L', sm.size, 0), fade))
    im.alpha_composite(sm, (W-760, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0,0,3,H], fill=lib.DATA+(255,))
    ic = lib.icon(116); im.alpha_composite(ic, (34, 42))
    t = T[lang]; x0 = 178; maxw = 780
    s1 = lib.fit(t['h1'], maxw, 46, 700)
    lib.draw(d, (x0, 96), t['h1'], s1, 700, lib.TEXT)
    s2 = 24
    while richw(t['sub'], s2) > maxw and s2 > 14: s2 -= 1
    rich(d, x0, 142, t['sub'], s2)
    return im.convert('RGB')

def slot_variant(lang):
    W, H = 1200, 200
    im = lib.grid_bg(W, H, (12,14,17), (22,27,33), 40).convert('RGBA')
    d = ImageDraw.Draw(im)
    # dashed frame: an empty slot
    def dash(p0, p1):
        (x0,y0),(x1,y1) = p0,p1; L = ((x1-x0)**2+(y1-y0)**2)**.5; n = int(L//18)
        for i in range(n):
            a, b = i*18/L, min(1,(i*18+10)/L)
            d.line([(x0+(x1-x0)*a, y0+(y1-y0)*a), (x0+(x1-x0)*b, y0+(y1-y0)*b)], fill=lib.AMBER+(200,), width=2)
    m = 12
    for p in [((m,m),(W-m,m)),((W-m,m),(W-m,H-m)),((W-m,H-m),(m,H-m)),((m,H-m),(m,m))]: dash(*p)
    t = T[lang]
    ic = lib.icon(84); im.alpha_composite(ic, (44, 58))
    x0 = 152
    lw = lib.width(t['lab'], 17, 700, track=2)
    d.rounded_rectangle([x0, 36, x0+lw+24, 64], 6, fill=(44,34,20,255), outline=lib.AMBER+(255,))
    lib.draw(d, (x0+12, 57), t['lab'], 17, 700, lib.AMBER, track=2)
    s = lib.fit(t['h2'], 560, 44, 700)
    lib.draw(d, (x0, 116), t['h2'], s, 700, lib.TEXT)
    lib.draw(d, (x0, 154), t['sub2'], lib.fit(t['sub2'], 560, 21), 400, lib.MUTED)
    # right: size + email card
    cx0, cx1 = 760, 1160
    d.rounded_rectangle([cx0, 44, cx1, 156], 12, fill=(18,24,31,255), outline=(46,64,84,255))
    lib.draw(d, ((cx0+cx1)/2, 86), '1200 × 200', 34, 600, lib.TEXT, family='saira', track=3, anchor='ms')
    es = lib.fit(E, cx1-cx0-40, 26, 600)
    lib.draw(d, ((cx0+cx1)/2, 132), E, es, 600, lib.DATA, anchor='ms')
    return im.convert('RGB')

if __name__ == '__main__':
    for lang in T:
        map_variant(lang).save(f'{OUT}/ad-map-{lang}.webp', quality=90, method=6)
        slot_variant(lang).save(f'{OUT}/ad-slot-{lang}.webp', quality=90, method=6)
