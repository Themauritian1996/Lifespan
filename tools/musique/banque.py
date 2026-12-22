"""Banque d'échantillons : lecture, début réel, hauteur réelle (cents), niveau ; cache .npz.
VSCO-2-CE (CC0) + notes isolées rendues avec FluidSynth / FluidR3_GM (MIT).
Convention interne : midi 60 = do4 = 261,6 Hz."""
import os, re, sys, glob, pickle, subprocess, struct
import numpy as np
from concurrent.futures import ProcessPoolExecutor
SR = 44100
SND = os.environ.get('SND', '/tmp/snd'); V = SND + '/VSCO-2-CE'; CACHE = SND + '/cache'
SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
PC = {'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}
# nom : (dossier, filtre, genre)  genre s=tenu p=pincé g=glock d=percussion t=timbale
INST = {
 'harpe':('Strings/Harp','', 'p'), 'celli':('Strings/Cello Section/susvib','','s'),
 'celli_sp':('Strings/Cello Section/spic','','p'), 'celli_pz':('Strings/Cello Section/pizzT','','p'),
 'alti':('Strings/Viola Section/susvib','','s'), 'alti_sp':('Strings/Viola Section/spic','','p'),
 'violons':('Strings/Violin Section/susVib','','s'), 'violons_sp':('Strings/Violin Section/Spic','','p'),
 'violon':('Strings/Solo Violin/Arco Vib','','s'), 'cb':('Strings/Solo Contrabass/SusVib','','s'),
 'cb_pz':('Strings/Solo Contrabass/Pizz','','p'), 'flute':('Woodwinds/Flute/susvib','','s'),
 'flute_nv':('Woodwinds/Flute/susNV','','s'), 'hautbois':('Woodwinds/Oboe/Vib','','s'),
 'clar':('Woodwinds/Clarinet/susLong','','s'), 'cor':('Brass/F Horn/sus','','s'),
 'glock':('Percussion/Glock','','g'), 'piano':('Keys/Upright Piano','','p'),
 'timb':('Percussion/Timpani','Hit','t'),
 'tamb':('VSCO 1 Percussion/varWood','tambourine_','d'), 'tamb_sh':('Percussion','Tamb1-Shake','d'),
 'shaker':("VSCO 1 Percussion/varWood/Camo's Shaker",'','d'),
 'cadre':('VSCO 1 Percussion/drums/other/ethnic/giant/hand','hit_','d'),
 'tri':('Percussion','Triangle3-Hit_','d'),
}
# FluidR3 : programme GM, étendue, durée de note
GM = {'luth':(24,40,84,3.5,'p'),'dulcimer':(15,48,88,3.0,'p'),'bec':(74,60,98,3.5,'s'),
      'choeur':(52,48,80,6.0,'s'),'corgm':(60,43,79,4.,'s'),'sifflet':(72,62,98,3.5,'s')}

def lire(p):
    r = subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout
    return np.frombuffer(r,np.float32).reshape(-1,2).copy()

def debut(x):
    m = np.abs(x).max(1); w=64; n=len(m)//w; e=m[:n*w].reshape(n,w).max(1)
    i=int(np.argmax(e>e.max()*0.02)); return max(0,i*w-88)

def f0(x, on, guess=None, genre='s'):
    a,b=(0.35,1.7) if genre=='s' else ((0.08,1.0) if genre!='t' else (0.1,0.9))
    y=x[on+int(a*SR):on+int(b*SR)].mean(1)
    if len(y)<4000: y=x[on:].mean(1)[:SR]
    y=y*np.hanning(len(y)); N=1<<19
    S=np.abs(np.fft.rfft(y,N)); fr=SR/N
    if guess is None:                       # produit harmonique sur grille d'un demi-ton/20
        lo,hi=(21,109) if genre!='t' else (36,62)
        g=np.arange(lo,hi,0.05); F=440*2**((g-69)/12)
        L=np.log(S/S.max()+1e-4); sc=np.zeros(len(F)); K=8 if genre!='t' else 1
        for k in range(1,K+1):
            ix=np.minimum((F*k/fr).astype(int),len(S)-1)
            w=max(1,int(3)); v=np.max([L[np.clip(ix+d,0,len(S)-1)] for d in range(-w*4,w*4+1,2)],0)
            v=np.where(F*k<16000,v,-9); sc+=v/k**0.4
            if genre!='t':
                ih=np.minimum((F*(k-.5)/fr).astype(int),len(S)-1); sc-=0.5*np.maximum(L[ih],-6)/k**0.4
        if genre=='t':
            sc=L[np.minimum((F/fr).astype(int),len(S)-1)]
        guess=g[int(np.argmax(sc))]
    # raffinage : partiels proches de k*f, pondérés
    F=440*2**((guess-69)/12); num=den=0
    for k in range(1,2 if genre in 'gt' else 6):
        c=F*k
        if c>12000: break
        i0,i1=int(c*2**(-0.7/12)/fr),int(c*2**(0.7/12)/fr)+2
        j=i0+int(np.argmax(S[i0:i1]))
        if j in(i0,i1-1): continue
        p=S[j-1:j+2]; d=.5*(p[0]-p[2])/(p[0]-2*p[1]+p[2]+1e-20)
        w=(S[j]/S.max())**.7/(1 if genre=='s' else k*k); num+=w*12*np.log2((j+d)*fr/c); den+=w
    return guess+(num/den if den else 0), (S[max(0,int(F*2**(-.5/12)/fr)):int(F*2**(.5/12)/fr)+2].max()/S.max())

def nominal(b):
    m=re.search(r'_([A-G]#?)(\d)(?=_|\.)',b) or re.search(r'^susvib_([A-G]#?)(\d)',b)
    return (12*(int(m[2])+1)+PC[m[1]]) if m else None

def un(a):
    inst,p,genre=a; b=os.path.basename(p); x=lire(p)
    if x.shape[0]<200: return None
    on=debut(x); x=x[on:]; nom=nominal(b)
    m=re.search(r'_v(\d)|dyn(\d)|_(p|mf|f)\.wav|_hit_(ppp|pp|p|mp|f|ff)_',b)
    lay=next((g for g in (m.groups() if m else ()) if g),'1')
    r=dict(nom=nom,b=b,lay=lay,genre=genre)
    if genre!='d': r['f'],r['conf']=f0(x,0,None,genre)
    # niveau : partie tenue ou attaque
    y=x[int(.3*SR):int(1.8*SR)] if genre=='s' else x[:int(.35*SR)]
    r['rms']=float(np.sqrt((y**2).mean())+1e-9); r['x']=x[:int(9*SR)]
    return r

def vlq(n):
    o=[n&127]; n>>=7
    while n: o.insert(0,(n&127)|128); n>>=7
    return bytes(o)
def gm(inst):
    prog,lo,hi,dur,genre=GM[inst]; out=[]
    vels=(50,85,112) if genre=='p' else (80,)
    tail=1.5 if genre=='p' else .6; slot=dur+tail
    for v in vels:
        ev=vlq(0)+bytes([0xC0,prog])+b''.join(vlq(0)+bytes([0xB0,c,0]) for c in(91,93)); wait=0
        for n in range(lo,hi+1):
            ev+=vlq(wait)+bytes([0x90,n,v])+vlq(int(dur*1000))+bytes([0x80,n,0]); wait=int(tail*1000)
        ev+=vlq(2000)+b'\xff\x2f\x00'
        t=vlq(0)+b'\xff\x51\x03'+(1000000).to_bytes(3,'big')
        mid=b'MThd'+struct.pack('>IHHH',6,0,1,1000)+b'MTrk'+struct.pack('>I',len(t+ev))+t+ev
        mp=f'{SND}/gm_{inst}_{v}.mid'; wp=mp[:-3]+'wav'; open(mp,'wb').write(mid)
        subprocess.run(['fluidsynth','-ni','-R','0','-C','0','-g','0.5','-r',str(SR),'-F',wp,SF2,mp],check=True,capture_output=True)
        x=lire(wp)
        for i,n in enumerate(range(lo,hi+1)):
            s=int(i*slot*SR); y=x[s:s+int((slot-.02)*SR)]; on=debut(y); y=y[on:].copy()
            if genre=='s': y=y[:int((dur-.05)*SR)-on]
            f,c=f0(y,0,None,genre); z=y[int(.3*SR):int(1.8*SR)] if genre=='s' else y[:int(.35*SR)]
            out.append(dict(nom=n,b=f'{inst}_{n}_{v}',lay=str(v),genre=genre,f=f,conf=c,rms=float(np.sqrt((z**2).mean())+1e-9),x=y))
        os.remove(wp)
    return out

def construire():
    os.makedirs(CACHE,exist_ok=True)
    with ProcessPoolExecutor(2) as ex:
        for inst,(d,flt,g) in INST.items():
            fs=[p for p in sorted(glob.glob(glob.escape(V+'/'+d)+'/*.wav')) if flt in p]
            pickle.dump([r for r in ex.map(un,[(inst,p,g) for p in fs]) if r],open(f'{CACHE}/{inst}.pkl','wb'),4); print(inst,len(fs),flush=True)
        for inst,l in zip(GM,ex.map(gm,GM)): pickle.dump(l,open(f'{CACHE}/{inst}.pkl','wb'),4); print(inst,len(l),flush=True)
if __name__=='__main__': construire()
