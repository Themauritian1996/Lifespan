"""Transforme les morceaux créés avec Gemini (Lyria) en boucles pour l'app.
Usage : python3 boucler.py dossier_source dossier_sortie
Le morceau garde son intro et sa fin : la résonance finale est repliée sous la reprise, calée sur la mesure.
Fichier livré = 1,0 s de pré-roulement + boucle + 0,5 s de suite (voir musique.js)."""
import json, re, subprocess, sys
import numpy as np
SR = 44100
# identifiant : (titre, durée de boucle, niveau visé en LUFS)
PISTES = {'chemin': ('Le long chemin', 118.85, -18), 'aube': ('Aube sur la plaine', 118.70, -18.5), 'veillee': ('Veillée au coin du feu', 118.60, -18.5), 'combat': ("L'épreuve", 120.50, -18), 'nuit': ('Sous les étoiles', 113.20, -20), 'fete': ('Fête au village', 118.78, -18)}
def lire(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
def niveau(x):
    r = subprocess.run(['ffmpeg', '-nostats', '-hide_banner', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])
src, out = sys.argv[1:3]; liste = []
for k, (titre, dur, cible) in PISTES.items():
    x = lire(f'{src}/{k}.mp3'); n = int(round(dur * SR)); f = int(.03 * SR); x[-f:] *= np.linspace(1, 0, f)[:, None]
    b = np.zeros((n, 2)); m = min(n, len(x)); b[:m] = x[:m]; q = x[n:n + n]; b[:len(q)] += q
    b *= 10 ** ((cible - niveau(b)) / 20); assert abs(b).max() < .95, k
    y = np.concatenate([b[-SR:], b, b[:SR // 2]])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', f'{out}/mus-{k}.mp3'], input=y.astype(np.float32).tobytes(), check=True)
    liste.append({'id': 'mus-' + k, 'title': titre, 'dur': round(n / SR, 6)})
json.dump(liste, open(f'{out}/pistes.json', 'w'), ensure_ascii=False, indent=1)
