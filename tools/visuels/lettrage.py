#!/usr/bin/env python3
"""Le mot « Lifespan » en lettres d'affiche : lettres posées sur un arc, remplissage peint (ciel de la page d'entrée), biseau, contour et épaisseur.
Usage : python3 tools/visuels/lettrage.py   → app/assets/film/titre-lifespan.webp ; icones.py s'en sert pour l'icône.
Police : Berkshire Swash (licence SIL OFL, voir BerkshireSwash-OFL.txt)."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]

def lum(im, k):  # flou puis relief : la matière peinte, sans ses couleurs
    a = np.asarray(im.convert('L'), float); b = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(k)), float)
    return a - b

def word(width=1500, arc=.10, outline=.026, depth=.045, painted=True):
    """Image RGBA recadrée du mot, large de `width` pixels environ."""
    S = 2; size = int(width * S * .27); font = ImageFont.truetype(str(HERE / 'BerkshireSwash.ttf'), size)
    big = ImageFont.truetype(str(HERE / 'BerkshireSwash.ttf'), int(size * 1.22))
    W, H = int(width * S * 1.25), int(size * 2.5); mask = Image.new('L', (W, H), 0)
    text = 'Lifespan'; x = 0; pos = []
    for i, c in enumerate(text):
        f = big if i == 0 else font; pos.append((x, f, c)); x += f.getlength(c) + size * (.012 if i else -.03)
    x0 = (W - x) / 2
    for px, f, c in pos:  # chaque lettre suit l'arc et penche un peu
        u = (px + f.getlength(c) / 2) / x * 2 - 1; dy = arc * size * 1.6 * (u * u)
        t = Image.new('L', (int(size * 2.4), int(size * 2.8)), 0); d = ImageDraw.Draw(t)
        d.text((size * 1.2, size * 1.7), c, font=f, fill=255, anchor='ms')
        t = t.rotate(-u * arc * 62, resample=Image.BICUBIC, center=(size * 1.2, size * 1.7))
        ox, oy = int(x0 + px + f.getlength(c) / 2 - size * 1.2), int(H * .62 + dy - size * 1.7)
        lay = Image.new('L', (W, H), 0); lay.paste(t, (ox, oy)); mask = ImageChops.lighter(mask, lay)
    o = int(size * outline)
    grow = lambda m, r: m.filter(ImageFilter.GaussianBlur(r * .75)).point(lambda v: min(255, max(0, int((v - 22) * 9))))
    rim, rim2 = grow(mask, o), grow(mask, o * 1.9)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    def put(color, m, dx=0, dy=0): out.alpha_composite(Image.composite(Image.new('RGBA', (W, H), color + (255,)), Image.new('RGBA', (W, H), color + (0,)), ImageChops.offset(m, dx, dy)))
    dp = int(size * depth)
    put((58, 20, 14), rim2, 0, dp)                                                  # pied sombre
    for k in range(dp, 0, -max(1, S)): put((122, 38, 24), rim2, 0, k)                    # épaisseur rouille
    put((58, 20, 14), rim2); put((176, 62, 38), rim)                                 # contour
    # Remplissage : crème en haut, or puis ambre en bas, avec la matière du ciel peint
    bb = mask.getbbox(); g = np.zeros((H, W, 3)); y = np.clip((np.arange(H) - bb[1]) / (bb[3] - bb[1]), 0, 1)
    for ch, stops in enumerate(zip((255, 252, 238), (255, 232, 158), (250, 196, 84), (226, 140, 48))): g[..., ch] = np.interp(y, (0, .38, .68, 1), stops)[:, None]
    if painted:
        sky = Image.open(ROOT / 'app/assets/film/titre-h.webp').convert('RGB').crop((250, 60, 1450, 420)).resize((W, H), Image.LANCZOS)
        g = g + np.clip(lum(sky, size * .12), -40, 40)[..., None] * .3
    # Biseau : lumière venue d'en haut à gauche
    h = np.asarray(mask.filter(ImageFilter.GaussianBlur(size * .022)), float) / 255; gy, gx = np.gradient(h); s = -(gx * .6 + gy) * size * .05
    g = g + np.clip(s, -1, 1)[..., None] * np.array([46, 46, 40]) * 1.2
    face = Image.fromarray(np.clip(g, 0, 255).astype('uint8')).convert('RGBA'); face.putalpha(mask); out.alpha_composite(face)
    b = out.getbbox(); out = out.crop(b); return out.resize((width, round(out.height * width / out.width)), Image.LANCZOS)

if __name__ == '__main__':
    im = word(1100); im.save(ROOT / 'app/assets/film/titre-lifespan.webp', quality=90, method=6); print(im.size)
