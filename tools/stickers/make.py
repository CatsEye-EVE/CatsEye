#!/usr/bin/env python3
"""The stickers and the still emoji of the Discord server, assets/brand/discord/: python3 tools/stickers/make.py [output folder]

Discord wants 320 x 320 and at most 512 KB, an APNG when it moves. The stones of the tiers come from tools/gems/gem.c, tipped a
little further round in every frame. Needs gcc, node with Playwright, numpy, Pillow and imagequant; about two minutes.
"""
import glob, importlib.util, os, struct, subprocess, sys, tempfile, zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np, imagequant
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GEMS = os.path.join(HERE, '..', 'gems')
FRAMES, PX = 20, 232


def stones(tmp):
    spec = importlib.util.spec_from_file_location('gems', os.path.join(GEMS, 'make.py'))
    gems = importlib.util.module_from_spec(spec); spec.loader.exec_module(gems)
    src, line = open(os.path.join(GEMS, 'gem.c')).read(), 'for(i=0;i<n;i++)N[i]=rot(N[i]);'
    assert src.count(line) == 1
    # ROLL: turned once more in the plane of the picture, so the stone can be tipped to any side and the wobble closes
    src = '#include <stdlib.h>\n' + src.replace(line, '{D q=atof(getenv("ROLL")),cr=cos(R(q)),sr=sin(R(q));V a0=M0,a1=M1;M0=v(cr*a0.x-sr*a1.x,cr*a0.y-sr*a1.y,cr*a0.z-sr*a1.z);'
        'M1=v(sr*a0.x+cr*a1.x,sr*a0.y+cr*a1.y,sr*a0.z+cr*a1.z);}' + line)
    c, exe = os.path.join(tmp, 'gem.c'), os.path.join(tmp, 'gem')
    open(c, 'w').write(src)
    subprocess.run(['gcc', '-O3', '-march=native', '-fopenmp', c, '-o', exe, '-lm'], check=True)
    for name, (cut, ior, left, more, look) in gems.STONES.items():
        shape, _, turn = cut.split()
        tilt = {'Silver': 11, 'Ruby': 11, 'Obsidian': 10, 'VIP': 12}[name]
        for i in range(FRAMES):
            raw, a = os.path.join(tmp, 'raw'), 360 * i / FRAMES
            subprocess.run([exe, shape, str(PX), '3', str(tilt), str(float(turn) + a), raw] + ior.split() + left.split() + more.split(),
                           check=True, env={**os.environ, 'ROLL': str(-a)}, stdout=subprocess.DEVNULL)
            gems.picture(raw, PX, *look).save(os.path.join(tmp, 'stones', '%s_%02d.png' % (name.lower(), i)))


def chunk(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))


def z(a): return zlib.compress(b''.join(b'\0'+r.tobytes() for r in a),9)


# one palette for all frames; only the part that changes is stored
def pack(files,out,ms,limit=500_000):
    F=[np.asarray(Image.open(f).convert('RGBA')).copy() for f in files]
    for a in F: a[a[...,3]==0]=0
    h,w=F[0].shape[:2]
    for colours in (256,200,160,128,96,80,64):
        q=imagequant.quantize_pil_image(Image.fromarray(np.concatenate(F)),dithering_level=.6 if colours>100 else .4,max_colors=colours)
        idx=np.asarray(q).reshape(len(F),h,w); rgba=np.asarray(q.convert('RGBA')).reshape(-1,4); fl=idx.reshape(-1)
        pal=np.zeros((int(fl.max())+1,4),np.uint8); pal[fl]=rgba
        o=[b'\x89PNG\r\n\x1a\n',chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,3,0,0,0)),chunk(b'acTL',struct.pack('>II',len(F),0)),chunk(b'PLTE',pal[:,:3].tobytes()),chunk(b'tRNS',pal[:,3].tobytes())]; n=0
        for i,a in enumerate(idx):
            if i:
                d=np.argwhere(a!=idx[i-1]); (y0,x0),(y1,x1)=(d.min(0),d.max(0)+1) if len(d) else ((0,0),(1,1))
            else: y0=x0=0; y1,x1=h,w
            o.append(chunk(b'fcTL',struct.pack('>IIIIIHHBB',n,x1-x0,y1-y0,x0,y0,ms,1000,0,0))); n+=1; data=z(a[y0:y1,x0:x1])
            if i: o.append(chunk(b'fdAT',struct.pack('>I',n)+data)); n+=1
            else: o.append(chunk(b'IDAT',data))
        o.append(chunk(b'IEND',b'')); b=b''.join(o)
        if len(b)<=limit: break
    open(out,'wb').write(b); return len(b),colours,len(F)


def main():
    top = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'assets', 'brand', 'discord')
    out = os.path.join(top, 'stickers')
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for d in ('stones', 'frames'):
            os.mkdir(os.path.join(tmp, d))
        stones(tmp)
        subprocess.run(['node', os.path.join(HERE, 'draw.js'), os.path.join(tmp, 'stones'), os.path.join(tmp, 'frames')], check=True)
        subprocess.run(['node', os.path.join(HERE, 'emoji.js'), os.path.join(tmp, 'stones'), os.path.join(top, 'emoji')], check=True)
        frames = sorted(glob.glob(os.path.join(tmp, 'frames', '*.png')))
        names = sorted({os.path.basename(f)[:-7] for f in frames})
        with ProcessPoolExecutor() as pool:
            jobs = {n: [f for f in frames if os.path.basename(f)[:-7] == n] for n in names}
            jobs = {n: pool.submit(pack, f, os.path.join(out, n + '.png'), 90 if len(f) == FRAMES else 72) for n, f in jobs.items()}
            for n, j in jobs.items():
                print(n, '%d bytes, %d colours, %d frames' % j.result())


if __name__ == '__main__':
    main()
