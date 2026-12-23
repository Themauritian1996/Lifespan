#!/usr/bin/env python3
"""Fabrique toutes les tailles de l'icône à partir de l'image peinte (carrée, 1024 px au moins).
Usage : python3 tools/visuels/icones.py icone.png
  app/assets/icon-*.png            → site, onglet, écran d'accueil
  android-extra/res/mipmap-*/      → APK (icône adaptative : l'image occupe la zone visible, le bord prolongé reste hors champ)"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[2]
src = Image.open(sys.argv[1]).convert('RGB').resize((1024, 1024), Image.LANCZOS)
app, res = ROOT / 'app/assets', ROOT / 'android-extra/res'

def shaped(size, radius):
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius * size * 4, fill=255)
    im = src.resize((size, size), Image.LANCZOS).convert('RGBA')
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im

for s in (32, 96, 192, 512):
    shaped(s, .22).save(app / f'icon-{s}.png', optimize=True)
src.resize((180, 180), Image.LANCZOS).save(app / 'icon-apple.png', optimize=True)
src.resize((512, 512), Image.LANCZOS).save(app / 'icon-maskable.png', optimize=True)

# 108 dp au total, 72 dp visibles : l'image prend les 72 dp, un reflet prolonge le décor autour (jamais vu à l'arrêt)
big = Image.new('RGB', (1536, 1536))
f, m = ImageOps.flip(src), ImageOps.mirror(src)
for x, a in ((-768, 1), (256, 0), (1280, 1)):
    for y, b in ((-768, 1), (256, 0), (1280, 1)):
        big.paste({(0, 0): src, (1, 0): m, (0, 1): f, (1, 1): ImageOps.mirror(f)}[(a, b)], (x, y))
for name, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    d = res / f'mipmap-{name}'; d.mkdir(parents=True, exist_ok=True)
    big.resize((int(108 * k),) * 2, Image.LANCZOS).save(d / 'lifespan_icon.webp', quality=92, method=6)
    shaped(int(48 * k), .22).save(d / 'ic_launcher.png', optimize=True)
    shaped(int(48 * k), .5).save(d / 'ic_launcher_round.png', optimize=True)
