"""Ajoute à l'app les morceaux créés avec Gemini (ORDRE ci-dessous : les 20 prompts, puis les ajouts).
Usage : python3 ajouter.py dossier_source dossier_travail [--installer]
Les fichiers sont pris dans l'ordre de leur numéro (01…21), ou par leur nom mus-….mp3. Sans --installer : analyse, boucles et rapport seulement.
La boucle dure un nombre entier de mesures ; la résonance finale est repliée sous la reprise. Fichier livré = 1,0 s de pré-roulement + boucle + 0,5 s de suite (voir musique.js)."""
import json, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
SR, SA, HOP = 44100, 22050, 128
ROOT = Path(__file__).resolve().parents[2]; SON = ROOT / 'app/assets/son'
# identifiant : (tempo demandé, temps par mesure, niveau visé en LUFS)
ORDRE = {'golem': (76, 4, -18), 'hibou': (92, 2, -18.5), 'dragon': (104, 4, -18), 'sirop': (132, 3, -18.5), 'tempete': (126, 4, -18), 'ombre': (72, 3, -19), 'pieuvre': (100, 4, -18.5), 'rouille': (88, 4, -18), 'voleur': (144, 4, -18.5), 'brume': (80, 4, -18.5),
         'monde-classique': (96, 4, -18.5), 'monde-tour': (84, 4, -19), 'monde-piste': (108, 4, -18.5), 'monde-espace': (70, 4, -20), 'monde-jardin': (66, 4, -20), 'effort': (128, 4, -18), 'respire': (60, 4, -21), 'camp': (90, 4, -18.5), 'suivi': (82, 4, -21), 'victoire': (112, 4, -17.5), 'etude': (81, 4, -21)}
def lire(f, sr=SR, ch=2): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-f', 'f32le', '-ac', str(ch), '-ar', str(sr), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, ch).astype(np.float64)
def niveau(x):
    r = subprocess.run(['ffmpeg', '-nostats', '-hide_banner', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])
def attaques(m):
    """Force des attaques (flux spectral), une valeur toutes les HOP/SA secondes."""
    n = 1024; w = np.hanning(n); t = (len(m) - n) // HOP; e = np.zeros(t); p = None
    for a in range(0, t, 4000):
        i = np.arange(a, min(t, a + 4000)); s = np.log1p(200 * np.abs(np.fft.rfft(m[i[:, None] * HOP + np.arange(n)] * w, axis=1)))
        q = np.vstack([s[:1] if p is None else p, s]); e[i] = np.maximum(0, np.diff(q, axis=0)).mean(1); p = s[-1:]
    k = int(.4 * SA / HOP); return np.maximum(0, e - np.convolve(e, np.ones(k) / k, 'same'))
def tempo(e, cible=None):
    """Période du temps en secondes, précise au millième, et netteté (0…1) mesurée 8 à 32 temps plus loin."""
    f = SA / HOP; x = e - e.mean(); N = 1 << int(np.ceil(np.log2(2 * len(x)))); r = np.fft.irfft(np.abs(np.fft.rfft(x, N)) ** 2)[:len(x)]; r = r / r[0] * len(x) / np.maximum(1, len(x) - np.arange(len(x)))
    at = lambda lag: np.interp(lag * f, np.arange(len(r)), r); bpm = np.arange(50, 190, .02); per = 60 / bpm; ks = [k for k in (1, 2, 4, 8, 16, 32) if k * per.max() * f < len(r) * .8]
    s = sum(at(k * per) for k in ks) / len(ks)
    if cible: s = s * np.exp(-.5 * (np.log2(bpm / cible) / .12) ** 2)
    i = int(np.argmax(s)); return float(per[i]), float(np.mean([at(k * per[i]) for k in ks if k >= 8] or [0]))
def boucle(x, bpm=None, temps=4):
    m = x.mean(1); m = np.interp(np.arange(0, len(m), SR / SA), np.arange(len(m)), m); e = attaques(m); p, net = tempo(e, bpm)
    # La dernière attaque compte seulement si la musique sonne encore : pas de long silence à la reprise
    c = np.concatenate([[0], np.cumsum(m ** 2)]); i = np.arange(len(e)) * HOP; v = np.sqrt((c[np.minimum(i + SA // 2, len(m))] - c[i]) / (SA // 2)); fort = np.where((e > .18 * np.percentile(e, 99.5)) & (v > .13 * np.median(v)))[0]; fin = (fort[-1] * HOP + 512) / SA; k = max(1, int(np.ceil((fin + .5 * p) / (p * temps)))); return k * p * temps, p, net, fin
def fichiers(src):
    l = [f for f in Path(src).iterdir() if f.suffix.lower() in ('.mp3', '.wav', '.m4a', '.ogg', '.flac', '.mp4')]; noms = {f.stem.lower().replace('mus-', '', 1): f for f in l if f.stem.lower().startswith('mus-')}
    if noms: return {k: noms[k] for k in ORDRE if k in noms}
    num = {}
    for f in l:
        g = re.match(r'\D*0*(\d+)', f.stem)
        if g and 1 <= int(g[1]) <= len(ORDRE): assert int(g[1]) not in num, f'numéro en double : {f.name}'; num[int(g[1])] = f
    return {k: num[i + 1] for i, k in enumerate(ORDRE) if i + 1 in num}
def un(a):
    k, f, out = a; bpm, temps, cible = ORDRE[k]; x = lire(f); r = np.convolve(np.abs(x).mean(1)[::441], np.ones(5) / 5, 'same'); x = x[max(0, (int(np.argmax(r > .01 * r.max())) - 5) * 441):].copy(); dur, p, net, fin = boucle(x, bpm, temps) # silence de tête retiré
    n = int(round(dur * SR)); d = int(.03 * SR); x[-d:] *= np.linspace(1, 0, d)[:, None]; b = np.zeros((n, 2)); b[:min(n, len(x))] = x[:n]; q = x[n:2 * n]; b[:len(q)] += q
    lu = niveau(b); b *= 10 ** ((cible - lu) / 20); b *= min(1, .94 / abs(b).max()); y = np.concatenate([b[-SR:], b, b[:SR // 2]])
    # 32 kHz : la fréquence à laquelle l'app décode déjà la musique
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1', str(out / f'mus-{k}.mp3')], input=y.astype(np.float32).tobytes(), check=True)
    return {'id': 'mus-' + k, 'dur': round(n / SR, 6)}, f"{k:17}{len(x) / SR:7.1f}{dur:8.2f}{60 / p:7.1f}{bpm:6}{net:6.2f}{lu:7.1f}  {f.name}" + ('' if net > .15 else '  ← tempo peu net, à vérifier')
def main(src, out, installer):
    out = Path(out); out.mkdir(parents=True, exist_ok=True); print(f"{'morceau':17}{'durée':>7}{'boucle':>8}{'tempo':>7}{'voulu':>6}{'net':>6}{'LUFS':>7}  fichier")
    with ProcessPoolExecutor(4) as ex: res = list(ex.map(un, [(k, f, out) for k, f in fichiers(src).items()]))
    pistes = [r[0] for r in res]; print('\n'.join(r[1] for r in res))
    json.dump(pistes, open(out / 'pistes.json', 'w'), indent=1)
    if not installer: return
    J = SON / 'pistes.json'; tout = {x['id']: x for x in json.load(open(J))}; js = ROOT / 'app/js/music-tracks.js'; s = js.read_text(); titres = {i: t.replace("\\'", "'") for i, t in re.findall(r"S\('(mus-[\w-]+)', '\w+', '((?:[^'\\]|\\.)+)'", s)}
    for x in pistes: (SON / (x['id'] + '.mp3')).write_bytes((out / (x['id'] + '.mp3')).read_bytes()); tout[x['id']] = {'id': x['id'], 'title': titres[x['id']], 'dur': x['dur']}
    ordre = {i: n for n, i in enumerate(titres)}; l = sorted(tout.values(), key=lambda x: ordre[x['id']]); J.write_text(json.dumps(l, ensure_ascii=False, indent=1))
    js.write_text(re.sub(r"/\* READY \*/.*?/\* FIN \*/", lambda _: "/* READY */ { " + ', '.join(f"'{x['id']}': {x['dur']:g}" if x['dur'] == round(x['dur'], 2) else f"'{x['id']}': {x['dur']}" for x in l) + " } /* FIN */", s, flags=re.S))
if __name__ == '__main__': main(sys.argv[1], sys.argv[2], '--installer' in sys.argv)
