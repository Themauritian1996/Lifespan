"""Moteur : écriture (accords, conduite des voix, motifs) + échantillonneur + mixage circulaire (boucle parfaite)."""
import re, pickle, itertools
import numpy as np
from scipy.signal import lfilter
from scipy import fft as F
from banque import SR, CACHE, f0
WK = 2
PCS = {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def npc(s): return (PCS[s[0]] + s.count('#') - s[1:].count('b')) % 12
def nm(s):
    m = re.fullmatch(r'([A-G][#b]?)(\d)', s); return 12*(int(m[2])+1) + PCS[m[1][0]] + (m[1][1:]=='#') - (m[1][1:]=='b')
QUAL = {'':[0,4,7],'m':[0,3,7],'7':[0,4,7,10],'maj7':[0,4,7,11],'m7':[0,3,7,10],'maj9':[0,4,7,11,2],'m9':[0,3,7,10,2],
        'sus4':[0,5,7],'sus2':[0,2,7],'add9':[0,4,7,2],'madd9':[0,3,7,2],'m6':[0,3,7,9],'7sus4':[0,5,7,10],'6':[0,4,7,9],'5':[0,7]}
def chord(s):
    m = re.fullmatch(r'([A-G][#b]?)([^/]*)(?:/([A-G][#b]?))?', s)
    r = npc(m[1]); return r, [(r+i)%12 for i in QUAL[m[2]]], npc(m[3]) if m[3] else r

# ---------- échantillonneur ----------
TIMB = {1:41.46,2:46.80,3:49.48,4:52.43,5:54.58}      # mode principal mesuré de chaque timbale
_B = {}
def banque(inst):
    if inst in _B: return _B[inst]
    L = pickle.load(open(f'{CACHE}/{inst}.pkl','rb')); out = []
    for r in L:
        if r['rms'] < 1e-6: continue
        g = r['genre']
        if inst == 'bec' and r['nom'] in (73, 74): continue     # attaque 37 cents trop haute : voisins transposés
        if g != 'd':
            if inst == 'piano': n = 21 + 2*int(r['b'][-7:-4])
            elif g == 't': n = TIMB[int(r['b'][7])]
            elif inst in ('harpe','violon','luth','dulcimer','bec','sifflet','choeur','corgm'): n = r['nom']
            else: n = r['nom'] + 12
            if inst == 'clar' and 'F#5' in r['b']: n -= 1      # fichier nommé fa# : c'est un fa
            if inst == 'cor' and n < 45: continue               # fondamentale trop faible
            # hauteur réelle mesurée autour de la hauteur attendue ; corrigée au-delà de 8 cents
            if g != 't':
                f, c = f0(r['x'], 0, float(n), g); d = f - n
                r['dev'] = d; r['amb'] = c
                n = n + (d if abs(d) > .03 and abs(d) < .45 else 0)
            r['n'] = float(n)
        x = r['x']
        if g == 's':                               # instant où 70 % du niveau tenu est atteint
            w = 441; m = np.sqrt((x[:len(x)//w*w].reshape(-1, w, 2)**2).mean((1,2)))
            r['t70'] = int(np.argmax(m > .7*r['rms']))*w
        k = min(len(x)//3, 1500); x = x.copy(); x[-k:] *= np.linspace(1,0,k,dtype=np.float32)[:,None]
        r['x'] = x; out.append(r)
    _B[inst] = out; return out

def interp(x, pos):
    i = pos.astype(np.int64); f = (pos-i).astype(np.float32)[:,None]; n = len(x)
    ok = i < n-3; i = np.minimum(i, n-3); a,b,c,d = x[np.maximum(i-1,0)], x[i], x[i+1], x[i+2]
    y = b + .5*f*(c-a + f*(2*a-5*b+4*c-d + f*(3*(b-c)+d-a))); y[~ok] = 0; return y

class Piece:
    def __init__(s, id, title, mood, bpm, bars, bpb, rt=1.9, seed=1, rubato=.0, phrase=4, lufs=-18, human=.005, unit=1., melgap=4.):
        s.__dict__.update(id=id,title=title,mood=mood,bpm=bpm,bars=bars,bpb=bpb,rt=rt,rubato=rubato,phrase=phrase,lufs=lufs,human=human,unit=unit,melgap=melgap)
        s.rng = np.random.default_rng(seed); s.ev = {}; s.parts = {}; s.ch = []; s.secs = []; s.last = {}
        s.beats = bars*bpb; L = s.beats*60/(bpm*unit)*SR; s.L = F.next_fast_len(int(round(L)), real=True); s.dur = s.L/SR
        g = np.linspace(0, s.beats, s.beats*32+1); pb = phrase*bpb; ph = (g % pb)/pb
        inv = 1 + rubato*np.exp(-((ph-1)/.10)**2) + rubato*.5*np.exp(-(ph/.05)**2) - rubato*.35*np.exp(-((ph-.5)/.2)**2)
        t = np.concatenate([[0], np.cumsum((inv[1:]+inv[:-1])/2)]); s.tg = g; s.tt = t/t[-1]*s.dur
    def T(s, b): k = np.floor(b/s.beats); return np.interp(b-k*s.beats, s.tg, s.tt) + k*s.dur
    def part(s, name, inst, db=0, pan=0, send=.3, width=.7, eq=(), mel=False, layers=None, atk=.05, rel=.12, lp=(2500,14000), course=False, skip=True, ring=0):
        s.parts[name] = dict(inst=inst,db=db,pan=pan,send=send,width=width,eq=eq,mel=mel,layers=layers,atk=atk,rel=rel,lp=lp,course=course,skip=skip,ring=ring); s.ev[name] = []
    def add(s, part, b, d, n, v, li=False, lo=False, dt=0): s.ev[part].append([b, d, n, float(np.clip(v,.05,1)), li, lo, dt])
    # accords
    def chords(s, bar, txt, name=None):
        bs = [x.split() for x in txt.split('|')]; r = []
        for i, c in enumerate(bs):
            for j, q in enumerate(c): r.append(((bar+i)*s.bpb + j*s.bpb/len(c), s.bpb/len(c), q))
        s.ch += r; s.secs.append((name or f's{bar}', bar, bar+len(bs))); return r
    def at(s, b):
        for c in s.ch:
            if c[0] <= b+1e-6 < c[0]+c[1]: return c
    # mélodie : "D5/1.5 E5/.5 r/1 | ..." ; (G5)A5/1 = appoggiature brève
    def mel(s, part, bar, txt, v=.6, tr=0, stac=1., arc=.12, double=None):
        b = bar*s.bpb; seq = []
        for i, m in enumerate(txt.split('|')):
            tot = 0
            for tok in m.split():
                g = re.fullmatch(r'(?:\(([A-G][#b]?\d)\))?([A-G][#b]?\d|r)/([\d.]+)', tok); d = float(g[3])
                seq.append((b, d, None if g[2]=='r' else nm(g[2])+tr, nm(g[1])+tr if g[1] else None)); b += d; tot += d
            assert abs(tot-s.bpb) < 1e-6, (s.id, part, bar+i, m, tot)
        i = 0
        while i < len(seq):
            if seq[i][2] is None: i += 1; continue
            j = i
            while j < len(seq) and seq[j][2] is not None: j += 1
            ph = seq[i:j]; b0, b1 = ph[0][0], ph[-1][0]+ph[-1][1]; top = max(q[2] for q in ph)
            for k, (b, d, n, gr) in enumerate(ph):
                x = (b-b0)/max(b1-b0, 1e-6)
                vv = v + arc*(np.sin(np.pi*min(1, x*.9+.1))-.6) + .05*(b % s.bpb == 0) - .008*(top-n) + s.rng.normal(0,.02)
                nx = ph[k+1] if k+1 < len(ph) else None; pv = ph[k-1] if k else None
                leg = stac >= .99
                if gr: s.add(part, b, .12, gr, vv*.8, False, True, dt=-.045)
                s.add(part, b, d*stac*(1 if nx else .93), n, vv, leg and bool(pv) and pv[2]!=n, leg and bool(nx) and nx[2]!=n)
                if double: s.add(double, b, d*stac*(1 if nx else .93), n, vv, leg and bool(pv) and pv[2]!=n, leg and bool(nx) and nx[2]!=n)
            i = j
    def melat(s, b):
        r = None
        for p, q in s.parts.items():
            if q['mel']:
                for e in s.ev[p]:
                    if e[0] <= b+1e-6 < e[0]+e[1] and not e[6]: r = max(r or 0, e[2])
        return r
    # basse la plus conjointe dans [lo, lo+12]
    def bassline(s, ch, lo, hi, first=None):
        o = []; p = first
        for b, d, c in ch:
            pc = chord(c)[2]; cand = [n for n in range(lo, hi+1) if n % 12 == pc]
            p = min(cand, key=lambda n: abs(n-(p if p is not None else (lo+hi)/2-2)) + .02*n); o.append(p)
        return o
    # conduite des voix par programmation dynamique
    def voices(s, ch, n, lo, hi, bass, center=None, gapmax=9, wm=1.):
        center = center or (lo+hi)/2; cands = []
        for (b, d, c), bn in zip(ch, bass):
            r, pcs, bp = chord(c); pool = [x for x in range(lo, hi+1) if x % 12 in pcs and x > bn+2]; need = set(pcs)
            m = s.melat(b); L = []
            for v in itertools.combinations(pool, n):
                have = {x % 12 for x in v} | {bn % 12}
                miss = need-have; cost = 0
                for q in miss: cost += {7:3, 0:6}.get((q-r) % 12, 9 if len(pcs)<=4 or (q-r)%12 in(3,4) else 4)
                gaps = np.diff(v)
                if (gaps > gapmax).any() or (gaps < 2).any(): continue
                cost += 2*(gaps==2).sum() + .25*abs(np.mean(v)-center)*n
                dup = [x % 12 for x in v]; cost += 2.5*(len(dup)-len(set(dup))) + 3*dup.count((r+4)%12 if (r+4)%12 in pcs else -1)*(bn%12==(r+4)%12)
                if m: cost += 12*any(abs(m-x) in (1,13) for x in v) + 3*(v[-1] > m)
                L.append((cost, v))
            L.sort(key=lambda q: q[0]); cands.append(L[:70])
        D = [[c for c, _ in cands[0]]]; back = []
        for i in range(1, len(ch)):
            row = []; bk = []; db = bass[i]-bass[i-1]
            for c, v in cands[i]:
                best = (1e9, 0)
                for j, (_, u) in enumerate(cands[i-1]):
                    t = D[-1][j] + c + wm*sum(abs(a-b) for a, b in zip(u, v))
                    if t >= best[0]: continue
                    A = (bass[i-1],)+u; B = (bass[i],)+v
                    for x in range(n+1):
                        for y in range(x+1, n+1):
                            iv = (A[y]-A[x]) % 12
                            if iv in (0,7) and (B[y]-B[x]) % 12 == iv and A[x] != B[x] and A[y] != B[y]: t += 14
                    if t < best[0]: best = (t, j)
                row.append(best[0]); bk.append(best[1])
            D.append(row); back.append(bk)
        j = int(np.argmin(D[-1])); o = [cands[-1][j][1]]
        for i in range(len(ch)-1, 0, -1): j = back[i-1][j]; o.append(cands[i-1][j][1])
        return o[::-1]
    # nappe : une voix par partie, notes communes tenues (≤ maxd s)
    def pad(s, parts, ch, V, v=.45, maxd=5.2, gap=0.):
        for k, p in enumerate(parts):
            i = 0
            while i < len(ch):
                b, d, _ = ch[i]; n = V[i][k]; j = i+1
                while j < len(ch) and V[j][k] == n and s.T(ch[j][0]+ch[j][1])-s.T(b) < maxd: d += ch[j][1]; j += 1
                s.add(p, b, d-gap*(j < len(ch)), n, v+s.rng.normal(0,.02), i > 0, j < len(ch)); i = j
    # motif : [(décalage, indice, vélocité, durée)] ; 0 = basse, 1..n voix, >n : voix à l'octave
    def motif(s, part, ch, V, bass, pat, v=.5, var=None):
        for (b, d, c), u, bn in zip(ch, V, bass):
            n = len(u); q = pat(b, d) if callable(pat) else pat
            for o, i, w, ln in q:
                if o >= d-1e-6: continue
                m = bn if i == 0 else (u[i-1] if i <= n else u[(i-1) % n]+12*((i-1)//n))
                s.add(part, b+o, max(min(ln, d-o), .25), m, v*(.35+.65*w))

    # ---------- rendu ----------
    def render_part(s, name):
        p = s.parts[name]; bk = banque(p['inst']); buf = np.zeros((s.L, 2), np.float32); perc = bk[0]['genre'] == 'd'
        lays = p['layers']; bk = [r for r in bk if lays is None or r['lay'] in lays or perc]; usage = set()
        for b, d, n, v, li, lo, dt in sorted(s.ev[name], key=lambda e: e[0]):
            t = s.T(b) + dt + float(np.clip(s.rng.normal(0, s.human), -.013, .013)); du = max(.03, s.T(b+d)-s.T(b))
            if perc:
                C = [r for r in bk if n is None or re.search(n, r['b'])]; ratio = 1.
                i = s.rng.integers(len(C)); i = (i+1) % len(C) if C[i]['b'] == s.last.get(name) and len(C) > 1 else i; r = C[i]
            else:
                m = min(abs(r['n']-n) for r in bk); C = [r for r in bk if abs(r['n']-n) < m+.6]
                assert m <= 3.05, (s.id, name, n, m)
                if len({r['lay'] for r in C}) > 1 and lays is None:       # couche de vélocité
                    ls = sorted({r['lay'] for r in C}, key=lambda q: np.mean([r['rms'] for r in C if r['lay']==q]))
                    q = ls[min(len(ls)-1, int(v*len(ls)))]; C = [r for r in C if r['lay'] == q]
                i = s.rng.integers(len(C)); i = (i+1) % len(C) if C[i]['b'] == s.last.get(name) and len(C) > 1 else i; r = C[i]
                ratio = 2**((n-r['n'])/12)
            s.last[name] = r['b']; usage.add(r['b']); x = r['x']; g = r['genre']; sus = g == 's'
            atk = (.06 if li else p['atk']) if sus else .001; rel = (.10 if lo else p['rel']) if sus else p['rel']
            off = 0
            if sus and p['skip']: off = max(0, r['t70'] - int((.03 if li else .07)*SR)) if (li or r['t70'] > .09*SR) else 0
            N = int((du+rel+(p['ring'] if not sus else 0))*SR)
            if perc: N = len(x)
            N = min(N, int((len(x)-off-4)/ratio)); 
            if N < 50: continue
            if sus: assert N >= (du*.97)*SR, (s.id, name, 'échantillon trop court', n, du, len(x)/SR)
            y = interp(x, off+np.arange(N)*ratio)
            e = np.ones(N, np.float32); a = min(int(atk*SR), N//2); e[:a] = np.sin(np.linspace(0, np.pi/2, a))**(1 if li else 1.5)
            R = min(int(rel*SR), N//2)
            if not perc: e[-R:] *= np.cos(np.linspace(0, np.pi/2, R))**(1 if lo else 1.6)
            if sus and du > .9: e *= .86 + .2*np.sin(np.pi*np.linspace(0,1,N)**.8)
            gain = 10**((-26 + 30*(v-.6))/20)/r['rms']
            if perc: gain = 10**((-26 + 30*(v-.6))/20)/np.sqrt(np.median([q['rms'] for q in C])*r['rms'])
            y = y*(e*gain)[:,None]
            fc = p['lp'][0]*(p['lp'][1]/p['lp'][0])**v; al = 1-np.exp(-2*np.pi*fc/SR)
            y = lfilter([al], [1, al-1], y, axis=0).astype(np.float32)
            i0 = int(round(t*SR)); s._mix(buf, y, i0)
            if p['course']:                                          # double corde du luth
                y2 = interp(x, off+np.arange(N)*ratio*2**(.045/12))*(e*gain*.5)[:,None]; s._mix(buf, y2.astype(np.float32), i0+int(s.rng.uniform(.004,.011)*SR))
        s.usage = getattr(s, 'usage', {}); s.usage[name] = usage; return buf
    def _mix(s, buf, y, i):
        i %= s.L; k = min(len(y), s.L-i); buf[i:i+k] += y[:k]
        if k < len(y): buf[:len(y)-k] += y[k:]
    def ir(s):
        r = np.random.default_rng(77); n = int((s.rt*1.25+.1)*SR); t = np.arange(n)/SR; w = r.standard_normal((2, n)); W = F.rfft(w, axis=1); fr = np.fft.rfftfreq(n, 1/SR); h = np.zeros((2, n))
        edges = [0,250,700,2000,5000,9000,16000]; rts = np.array([1.1,1.08,1.,.8,.55,.35])*s.rt; lv = [.8,1.,1.,.75,.45,.2]
        for i in range(6):
            lo, hi = edges[i], edges[i+1]; m = np.clip((fr-lo*.85)/(lo*.3+1), 0, 1)*np.clip((hi*1.15-fr)/(hi*.3), 0, 1)
            h += lv[i]*F.irfft(W*m, n, axis=1)*np.exp(-6.91*t/rts[i])
        h *= np.clip((t-.022)/.05, 0, 1)**.7; h /= np.sqrt((h**2).sum(1, keepdims=True))
        for ch in range(2):
            for k in range(14):
                q = int((.011+.072*(k+r.random())/14)*SR); h[ch, q] += .16*r.choice([-1,1])*np.exp(-k/7)
        h *= np.minimum(1, np.linspace(1,0,n)*8); return h
    def render(s, verbose=True):
        L = s.L; fr = np.fft.rfftfreq(L, 1/SR); jf = 1j*fr
        IR = F.rfft(s.ir(), L, axis=1, workers=WK); hpw = (fr/170)**2/(1+(fr/170)**2)
        kw = np.sqrt((fr/60)**4/(1+(fr/60)**4))*np.sqrt((1+(fr/1500)**4*10**.4)/(1+(fr/1500)**4))     # pondération K approchée
        s.kw = kw; bus = {}; s.stem = {}
        for name, p in s.parts.items():
            if not s.ev[name]: continue
            x = s.render_part(name); M = x.mean(1); S = (x[:,0]-x[:,1])/2*p['width']; th = (p['pan']+1)*np.pi/4
            y = np.stack([(M+S)*np.cos(th), (M-S)*np.sin(th)])*np.sqrt(2)*10**(p['db']/20)
            Y = F.rfft(y, axis=1, workers=WK); H = np.ones(len(fr))
            for e in p['eq']:
                if e[0] == 'hp': H *= (fr/e[1])**2/np.sqrt(1+(fr/e[1])**4)
                elif e[0] == 'lp': H *= 1/np.sqrt(1+(fr/e[1])**4)
                else: H *= 10**(e[2]/20*np.exp(-(np.log2(np.maximum(fr,1)/e[1])/e[3])**2))
            Y *= H; m = Y.mean(0); W = np.stack([.75*Y[0]+.25*m, .75*Y[1]+.25*m])*IR*hpw*p['send']
            Y += W; q = 'mel' if p['mel'] else 'acc'; bus[q] = bus.get(q, 0)+Y
            s.stem[name] = float(10*np.log10((np.abs(Y*kw)**2).sum()*2/L/L/2+1e-12))
        def tm(Y): return F.irfft(Y, L, axis=1, workers=WK)
        mel, acc = tm(bus['mel']), tm(bus['acc']); km, ka = tm(bus['mel']*kw), tm(bus['acc']*kw)
        # équilibre mélodie / accompagnement par section, fenêtres de 0,4 s où la mélodie sonne
        w = int(.4*SR); nb = L//w; em = (km[:,:nb*w].reshape(2,nb,w)**2).mean((0,2)); ea = (ka[:,:nb*w].reshape(2,nb,w)**2).mean((0,2)); tb = (np.arange(nb)+.5)*w/SR
        G = []; s.bal = []
        for (nme, a, b) in s.secs:
            i = (tb >= s.T(a*s.bpb)) & (tb < s.T(b*s.bpb)-1e-6); th = em[i] > em[i].max()*.02
            q = 10*np.log10(em[i][th].mean()/ea[i][th].mean()); g = float(np.clip(s.melgap-q, -9, 9)); G.append(g); s.bal.append((nme, round(q,1), round(q+g,1)))
        c = np.zeros(L); 
        for g, (nme, a, b) in zip(G, s.secs): c[int(s.T(a*s.bpb)*SR):int(s.T(b*s.bpb)*SR) if b < s.bars else L] = g
        k = int(.5*SR); cs = np.cumsum(np.concatenate([c[-k:], c, c[:k]])); c = (cs[2*k:]-cs[:-2*k])[:L]/(2*k)
        # moitié sur la mélodie, moitié sur l'accompagnement : le niveau global reste stable
        x = mel*10**(c*.5/20) + acc*10**(-c*.5/20); s.melw, s.accw = mel*10**(c*.5/20), acc*10**(-c*.5/20)
        X = F.rfft(x, axis=1, workers=WK)*((fr/32)**2/np.sqrt(1+(fr/32)**4)); X *= 10**(-1.5/20*np.exp(-(np.log2(np.maximum(fr,1)/280)/.9)**2)); x = tm(X)
        # nuances par section (dB), fondues sur 1,6 s
        if getattr(s, 'dyn', None):
            c = np.zeros(L)
            for g, (nme, a, b) in zip(s.dyn, s.secs): c[int(s.T(a*s.bpb)*SR):int(s.T(b*s.bpb)*SR) if b < s.bars else L] = g
            k = int(.8*SR); cs = np.cumsum(np.concatenate([c[-k:], c, c[:k]])); c = (cs[2*k:]-cs[:-2*k])[:L]/(2*k); x = x*10**(c/20)
        # niveau programme + compression très douce (enveloppe circulaire lente, 1,6:1)
        K = F.rfft((tm(F.rfft(x, axis=1, workers=WK)*kw)**2).mean(0)); y = F.irfft(K*np.exp(-(fr/.45)**2), L); y = 10*np.log10(np.maximum(y, y.max()*1e-5)); ref = np.percentile(y, 60)
        g = -np.maximum(0, y-ref)*.35 + np.clip(ref-6-y, 0, 6)*.25; x = x*10**(g/20)
        return x
