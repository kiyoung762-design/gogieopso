#!/usr/bin/env python3
"""불판 캐릭터(grill.png)로 앱 아이콘 세트를 만든다."""
import os
from PIL import Image, ImageDraw

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
SRC = os.path.abspath(os.path.join(ROOT, '..', 'gogieopso-icons', 'grill.png'))
OUT = ROOT
BG = (20, 16, 13)  # #14100d


def inner_square(im):
    """검은 여백을 잘라내고 안쪽 둥근 사각형(아이콘) 영역을 찾는다."""
    g = im.convert('L')
    w, h = g.size
    px = g.load()
    thr = 26
    xs, ys = [], []
    for y in range(0, h, 3):
        for x in range(0, w, 3):
            if px[x, y] > thr:
                xs.append(x); ys.append(y)
    if not xs:
        return (0, 0, w, h)
    pad = 6
    return (max(0, min(xs) - pad), max(0, min(ys) - pad), min(w, max(xs) + pad), min(h, max(ys) + pad))


def square(im, box):
    l, t, r, b = box
    side = max(r - l, b - t)
    cx, cy = (l + r) // 2, (t + b) // 2
    l2, t2 = cx - side // 2, cy - side // 2
    return im.crop((l2, t2, l2 + side, t2 + side))


def save(im, size, name):
    im.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)
    print(name, size)


def main():
    src = Image.open(SRC).convert('RGB')
    box = inner_square(src)
    print('crop box', box, 'of', src.size)
    art = square(src, box)
    save(art, 512, 'icon-512.png')
    save(art, 192, 'icon-192.png')
    save(art, 180, 'apple-touch-icon.png')
    save(art, 32, 'favicon-32.png')
    save(art, 16, 'favicon-16.png')

    # maskable: 안전 영역(가운데 80%)을 지키도록 배경 위에 축소 배치
    for size, name in ((512, 'icon-maskable-512.png'), (192, 'icon-maskable-192.png')):
        canvas = Image.new('RGB', (size, size), BG)
        inner = int(size * 0.78)
        art2 = art.resize((inner, inner), Image.LANCZOS)
        canvas.paste(art2, ((size - inner) // 2, (size - inner) // 2))
        canvas.save(os.path.join(OUT, name), optimize=True)
        print(name, size)

    art.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])
    print('favicon.ico')


if __name__ == '__main__':
    main()
