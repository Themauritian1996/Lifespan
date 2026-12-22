"""Rend les morceaux : python3 rendre.py [id ...]  → WAV de travail ($SND/wav) puis MP3 dans app/assets/son."""
import sys, os, json, subprocess, re, time
import numpy as np
from scipy import fft as F
from scipy.ndimage import minimum_filter1d
from banque import SR, SND
import compos
OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../app/assets/son')); WAV = SND+'/wav'
def wav(x, p):
    pcm = np.clip(x.T, -1, 1).astype('<f4').tobytes()
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','pcm_f32le',p], input=pcm, check=True)
def ebu(p):
    o = subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; o = o[o.rfind('Summary'):]
    return [float(re.search(k, o)[1]) for k in (r'I:\s+(-?[\d.]+)', r'LRA:\s+(-?[\d.]+)', r'Peak:\s+(-?[\d.]+)')]
def limit(x, ceil):
    """Limiteur circulaire à anticipation, crêtes estimées ×4."""
    L = x.shape[1]; up = F.irfft(F.rfft(x, axis=1), 4*L, axis=1)*4; pk = np.abs(up).max(0).reshape(L, 4).max(1)
    need = np.minimum(1, ceil/np.maximum(pk, 1e-9)); red = -20*np.log10(need.min())
    if red <= 0: return x, 0.
    w = int(.006*SR)|1; m = minimum_filter1d(need, 2*w+1, mode='wrap'); h = np.hanning(w); h /= h.sum()
    g = F.irfft(F.rfft(m)*F.rfft(np.roll(np.pad(h, (0, L-w)), -(w//2))), L); return x*np.minimum(g, 1), red
def master(P, x):
    os.makedirs(WAV, exist_ok=True); os.makedirs(OUT, exist_ok=True); p = f'{WAV}/{P.id}.wav'; red = 0
    pre, post = SR, SR//2
    full = lambda y: np.concatenate([y[:,-pre:], y, y[:,:post]], 1)
    x = x*10**(-6/20)/np.abs(x).max(); g = 1.
    for _ in range(3):
        y, red = limit(x*g, 10**(-2.4/20)); wav(full(y), p); I = ebu(p)[0]; g *= 10**((P.lufs+.42-I)/20)
        if abs(P.lufs+.42-I) < .1: break
    kb = 112 if (P.dur+1.5)*112/8 < 1180 else 96; mp3 = f'{OUT}/{P.id}.mp3'
    subprocess.run(['ffmpeg','-y','-v','error','-i',p,'-c:a','libmp3lame','-b:a',f'{kb}k','-ar','44100','-ac','2','-map_metadata','-1','-metadata',f'title={P.title}','-metadata','artist=Lifespan',mp3], check=True)
    return y, red, kb, ebu(mp3), os.path.getsize(mp3)
if __name__ == '__main__':
    ids = sys.argv[1:] or list(compos.TOUS)
    for i in ids:
        t = time.time(); P = compos.TOUS[i](); compos.verifier(P); x = P.render(); y, red, kb, m, sz = master(P, x)
        np.savez(f'{WAV}/{i}.npz', mel=P.melw.astype(np.float32), acc=P.accw.astype(np.float32))
        print(f'{i}: {P.dur:.3f}s {kb}k {sz/1e6:.2f}Mo LUFS {m[0]} LRA {m[1]} TP {m[2]} limiteur {red:.1f}dB  [{time.time()-t:.0f}s]'); print('  équilibre', P.bal); print('  pistes', {k: round(v,1) for k, v in P.stem.items()}, flush=True)
        f = f'{OUT}/pistes.json'; J = {q['id']: q for q in (json.load(open(f)) if os.path.exists(f) else [])}
        J[i] = dict(id=i, title=P.title, dur=round(P.dur, 6), bpm=P.bpm, mood=P.mood)
        json.dump([J[k] for k in compos.TOUS if k in J], open(f, 'w'), ensure_ascii=False, indent=1)
