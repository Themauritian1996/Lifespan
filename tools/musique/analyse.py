"""Contrôles sur les MP3 livrés et les bus de travail : hauteurs, équilibre, raccord, trous, clics, spectre (images dans $SND/img)."""
import sys, os, json, numpy as np
from scipy.signal import stft
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from banque import SR, SND, lire, f0
from rendre import OUT, WAV, ebu
import compos
os.makedirs(SND+'/img', exist_ok=True)
J = {q['id']: q for q in json.load(open(OUT+'/pistes.json'))}
db = lambda v: 10*np.log10(np.maximum(v, 1e-12))
for id in sys.argv[1:] or J:
    P = compos.TOUS[id](); z = np.load(f'{WAV}/{id}.npz'); x = lire(f'{OUT}/{id}.mp3'); L = P.L; print(f'== {id}  dur json {J[id]["dur"]}  mp3 {len(x)/SR:.3f}s  LUFS/LRA/TP {ebu(f"{OUT}/{id}.mp3")}')
    # 1. hauteur entendue de chaque note de mélodie (une seule partie mélodique à la fois)
    err = []; m = np.concatenate([z['mel'].T]*2)
    for p, q in P.parts.items():
        if not q['mel']: continue
        for e in P.ev[p]:
            d = P.T(e[0]+e[1])-P.T(e[0]); 
            if d < .3 or e[6]: continue
            a = int((P.T(e[0])+.05)*SR); y = m[a:a+int(min(d,1.2)*SR)]; y = np.pad(y, ((0, max(0, 2000-len(y))),(0,0)))
            Y = np.abs(np.fft.rfft(y.mean(1)*np.hanning(len(y)), 1<<18)); f = 440*2**((e[2]-69)/12); i = lambda c: int(f*2**(c/1200)*(1<<18)/SR)
            s = Y[i(-150):i(150)]; k = np.argmax(s)+i(-150); err.append((1200*np.log2(k*SR/(1<<18)/f), 20*np.log10(s.max()/Y.max()), p, e[0]/P.bpb+1, e[2]))
    c = np.array([q[0] for q in err]); print(f'  hauteur : {len(c)} notes, écart médian {np.median(c):+.1f} c, 90e centile |écart| {np.percentile(abs(c),90):.1f} c ; douteuses', [(q[2], round(q[3],2), q[4], round(q[0]), round(q[1])) for q in err if abs(q[0]) > 25 or q[1] < -30][:8])
    # 2. énergie hors accord+mélodie (chroma)
    X = np.fft.rfft; mono = x[SR:SR+L].mean(1); bad = []; hors = []
    for b, d, ch in P.ch:
        a, e = int(P.T(b)*SR)+4000, int(P.T(b+d)*SR); y = mono[a:e]; n = 1<<18; Y = np.abs(X(y*np.hanning(len(y)), n))**2; fr = np.arange(len(Y))*SR/n
        s = (fr > 130) & (fr < 2200); pc = np.round(12*np.log2(fr[s]/440)+69).astype(int) % 12; C = np.bincount(pc, Y[s], 12); ok = set(compos.chord(ch)[1]) | {compos.chord(ch)[2]}
        ok |= {ev[2] % 12 for p in P.ev for ev in P.ev[p] if isinstance(ev[2], int) and ev[0] < b+d-1e-6 and ev[0]+ev[1] > b+1e-6}
        r = db(sum(C[i] for i in range(12) if i not in ok)/C.sum()); hors.append(r)
        if r > -11: bad.append((round(b/P.bpb+1,1), ch, round(r,1)))
    print(f'  hors gamme/accord : médiane {np.median(hors):.1f} dB, max {max(hors):.1f} ;', bad[:6])
    # 3. raccord
    A = x[SR+L-2205:SR+L+2205]; B = x[SR-2205:SR+2205]; r = np.corrcoef(A.ravel(), B.ravel())[0,1]
    saut = np.abs(x[SR]-x[SR+L-1]).max(); typ = np.percentile(np.abs(np.diff(x[SR-4410:SR+4410], axis=0)), 99); y = np.concatenate([x[SR+L-22050:SR+L], x[SR:SR+22050]])
    f, t, S = stft(y.mean(1), SR, nperseg=1024, noverlap=768); S = np.abs(S)**2; fl = np.maximum(0, np.diff(np.sqrt(S), axis=1)).sum(0); j = len(fl)//2
    print(f'  raccord : corrélation fin/début {r:.4f}, saut {saut:.5f} (pas typique p99 {typ:.5f}), flux spectral au raccord {fl[j-3:j+3].max()/np.median(fl):.2f}× médiane, max alentour {fl.max()/np.median(fl):.2f}×')
    # 4. trous, clics, équilibre spectral
    w = SR//5; R = db((x[SR:SR+L//w*w].reshape(-1, w*2)**2).mean(1)); print(f'  niveau 200 ms : min {R.min():.1f} à {R.argmin()*.2:.1f}s, médiane {np.median(R):.1f}, p95 {np.percentile(R,95):.1f}')
    f, t, S = stft(x.T, SR, nperseg=256, noverlap=128); h = db((np.abs(S[:, f > 9000])**2).sum((0,1))); k = np.where(h > np.median(h)+45)[0]; print(f'  clics candidats : {len(k)}', np.round(t[k][:8],2))
    f, t, S = stft(x.T, SR, nperseg=4096); T = (np.abs(S)**2).mean((0,2)); bands = [(30,120),(120,300),(300,800),(800,2500),(2500,6000),(6000,14000)]; print('  bandes', {f'{a}-{b}': round(float(db(T[(f>=a)&(f<b)].sum()/T.sum())),1) for a, b in bands}, 'corr. stéréo', round(np.corrcoef(x.T)[0,1],2))
    fig, ax = plt.subplots(3, 1, figsize=(15, 10), gridspec_kw=dict(height_ratios=[3,3,1.2])); D = db((np.abs(S)**2).mean(0)); ax[0].pcolormesh(t, f, D, vmin=-110, vmax=-35, cmap='magma', rasterized=True); ax[0].set_yscale('log'); ax[0].set_ylim(40, 16000)
    f2, t2, S2 = stft(z['mel'].mean(0), SR, nperseg=8192, noverlap=6144); ax[1].pcolormesh(t2+1, 12*np.log2(np.maximum(f2,1)/440)+69, db(np.abs(S2)**2), vmin=-100, vmax=-35, cmap='magma', rasterized=True); ax[1].set_ylim(45, 105)
    for p, q in P.parts.items():
        if q['mel']:
            for e in P.ev[p]: ax[1].plot([P.T(e[0])+1, P.T(e[0]+e[1])+1], [e[2]]*2, 'c', lw=.7)
    ax[2].plot(np.arange(len(x))[::40]/SR, x[::40], lw=.3)
    for a in ax:
        a.set_xlim(0, len(x)/SR)
        for n, b0, b1 in P.secs: a.axvline(1+P.T(b0*P.bpb), color='w' if a is not ax[2] else 'r', lw=.7)
    ax[0].set_title(P.title); fig.tight_layout(); fig.savefig(f'{SND}/img/{id}.png', dpi=65); plt.close(fig)
