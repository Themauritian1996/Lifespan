#!/usr/bin/env python3
"""Fabrique toutes les tailles de l'icône : l'image peinte (icone-source.webp) et le mot « Lifespan » (lettrage.py).
Le mot tient dans le cercle le plus serré d'Android. Aux plus petites tailles (32 px, logo dans l'app), l'image reste seule.
Usage : python3 tools/visuels/icones.py
  app/assets/icon-*.png            → site, onglet, écran d'accueil
  android-extra/res/mipmap-*/      → APK (icône adaptative : l'image occupe la zone visible, le bord prolongé reste hors champ)"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps
from lettrage import word

ROOT = Path(__file__).resolve().parents[2]
plain = Image.open(Path(__file__).with_name('icone-source.webp')).convert('RGB').resize((1024, 1024), Image.LANCZOS)
src = plain.convert('RGBA'); w = word(840, shadow=.8, weight=5); y = 720 - w.height // 2
shade = Image.new('RGBA', src.size, (14, 40, 34, 0)); shade.putalpha(Image.linear_gradient('L').resize(src.size).point(lambda v: max(0, int(125 - abs(v - 184) * (1.9 if v < 184 else 1.1))))); src.alpha_composite(shade)
src.alpha_composite(w, ((1024 - w.width) // 2, y)); src = src.convert('RGB')
app, res = ROOT / 'app/assets', ROOT / 'android-extra/res'

def shaped(size, radius, src=src):
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius * size * 4, fill=255)
    im = src.resize((size, size), Image.LANCZOS).convert('RGBA')
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im

for s in (32, 96, 192, 512):
    shaped(s, .22, plain if s < 100 else src).save(app / f'icon-{s}.png', optimize=True)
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
