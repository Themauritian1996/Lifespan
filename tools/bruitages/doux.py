#!/usr/bin/env python3
"""Deux bruitages sans voix, faits par calcul : bol chantant (respirer) et deux notes chaudes (voir un proche), sur une brise légère.
Ils remplacent des sons tirés des films où l'on entendait un bout de parole coupé.
Usage : python3 tools/bruitages/doux.py   → app/assets/son/fx-sc-calme.mp3, fx-sc-ami.mp3"""
import subprocess
from pathlib import Path
import numpy as np

SR, OUT = 44100, Path(__file__).resolve().parents[2] / 'app/assets/son'
rng = np.random.default_rng(7)

def breeze(n):
    s = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft(s * np.exp(-((np.log2(np.maximum(f, 1) / 420)) ** 2) / 1.6), n)
    return x / np.abs(x).max() * (.6 + .4 * np.sin(np.linspace(0, np.pi, n)))

def bowl(n, f0):
    t = np.arange(n) / SR; x = np.zeros(n)
    for r, a, d in ((1, 1, 1.5), (2.71, .45, .8), (5.15, .16, .4), (8.2, .05, .2)):
        x += a * np.exp(-t / d) * (np.sin(2 * np.pi * f0 * r * t) + .6 * np.sin(2 * np.pi * (f0 * r + .9) * t))
    return x * np.minimum(1, t / .012)

def note(n, f0, at):
    t = np.arange(n) / SR - at; e = np.where(t > 0, np.exp(-np.maximum(t, 0) / .5) * np.minimum(1, np.maximum(t, 0) / .006), 0)
    return e * (np.sin(2 * np.pi * f0 * t) + .3 * np.exp(-np.maximum(t, 0) / .12) * np.sin(2 * np.pi * 3.01 * f0 * t))

def save(name, x, secs, lufs_like=.075):
    n = len(x); fade = int(.35 * SR); x[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2; x[:400] *= np.linspace(0, 1, 400)
    x = x / np.sqrt((x ** 2).mean()) * lufs_like; x = np.tanh(x * 1.1) / 1.1
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '64k', str(OUT / f'fx-sc-{name}.mp3')], input=x.astype('<f4').tobytes(), check=True)

n = int(2.4 * SR)
save('calme', bowl(n, 196) + .22 * breeze(n), 2.4)
n = int(2.0 * SR)
save('ami', note(n, 392, .05) + .9 * note(n, 523.25, .42) + .5 * note(n, 659.25, .44) + .12 * breeze(n), 2.0)
