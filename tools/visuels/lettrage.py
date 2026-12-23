#!/usr/bin/env python3
"""Le mot « Lifespan » : serif d'affiche crème, une feuille à la place du point du i, ombre douce, aucun contour.
Usage : python3 tools/visuels/lettrage.py   → app/assets/film/titre-lifespan.webp ; icones.py s'en sert pour l'icône.
Police : Gloock (licence SIL OFL, voir Gloock-OFL.txt)."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
INK = ((0, (255, 253, 244)), (.55, (255, 246, 222)), (1, (251, 224, 172)))  # crème, plus chaude en bas

def leaf(size, angle):
    k = 4; L = size * k; W = int(L * 1.3); im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    t = np.linspace(0, 1, 60); w = np.sin(np.pi * t ** .8) * L * .27; x0, c = (W - L) / 2, W / 2
    up, low = [(x0 + L * a, c - b) for a, b in zip(t, w)], [(x0 + L * a, c + b * .92) for a, b in zip(t, w)]
    d.polygon(up + low[::-1], fill=(166, 208, 96, 255)); d.polygon([(x0 + L * a, c) for a in t] + low[::-1], fill=(126, 176, 74, 255))
    d.line([(x0 - L * .1, c), (x0 + L * .86, c)], fill=(66, 110, 46, 255), width=max(2, int(L * .035)))
    im = im.rotate(angle, resample=Image.BICUBIC, expand=True)
    return im.resize((im.width // k, im.height // k), Image.LANCZOS)

def word(width=1100, shadow=.62, weight=0):
    """Image RGBA du mot, large de `width` pixels. `weight` épaissit les traits (petites tailles)."""
    size = 520; font = ImageFont.truetype(str(HERE / 'Gloock.ttf'), size); W, H = int(size * 6.4), int(size * 2.6)
    mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask); x, y = size * .6, int(size * 1.75); stem = None
    for i, c in enumerate('L\u0131fespan'):  # i sans point : la feuille le remplace
        d.text((x, y), c, font=font, fill=255, anchor='ls')
        if i == 1: stem = (x + font.getlength(c) / 2, d.textbbox((x, y), c, font=font, anchor='ls')[1])
        x += font.getlength(c)
    if weight: mask = mask.filter(ImageFilter.MaxFilter(weight * 2 + 1))
    lf = leaf(size * .36, 52); at = (int(stem[0] - lf.width * .40), int(stem[1] - size * .02 - weight - lf.height * .93))
    shape = mask.copy(); shape.paste(255, at, lf.getchannel('A'))
    sh = shape.filter(ImageFilter.GaussianBlur(size * .055)).point(lambda v: int(v * shadow))
    out = Image.new('RGBA', (W, H), (10, 34, 46, 0)); out.putalpha(sh)
    top, bottom = mask.getbbox()[1], mask.getbbox()[3]; t = np.clip((np.arange(H) - top) / (bottom - top), 0, 1)
    g = np.stack([np.interp(t, [a for a, _ in INK], [c[k] for _, c in INK]) for k in range(3)], 1)[:, None, :].repeat(W, 1)
    face = Image.fromarray(g.astype('uint8')).convert('RGBA'); face.putalpha(mask); out.alpha_composite(face); out.alpha_composite(lf, at)
    out = out.crop(out.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    return out.resize((width, round(out.height * width / out.width)), Image.LANCZOS)

if __name__ == '__main__':
    im = word(1100); im.save(ROOT / 'app/assets/film/titre-lifespan.webp', quality=92, method=6); print(im.size)
