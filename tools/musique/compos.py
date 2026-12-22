"""Les six compositions originales de Lifespan. Écriture : "note/durée" (noires, sauf Fête : croches), mesures séparées par |."""
from moteur import Piece, chord, nm
import numpy as np
DOUX = [('hp',90),('bell',2600,-3,.8)]
LUTH = [('hp',85),('bell',190,-2.5,.7),('bell',2300,3,.9),('lp',11000)]
HARPE = [('hp',60),('bell',300,-2,.8),('lp',12000)]
CORDES = [('hp',110),('bell',3200,-3,.8),('lp',9500)]
BASSE = [('hp',38),('bell',110,1.5,.7),('lp',4500)]

def _decal(L, bar, bpb): return [(b-bar*bpb, d, c) for b, d, c in L]

def chemin():
    """Ré dorien ; une quarte montante puis un pas : le motif du voyageur (repris dans L'épreuve)."""
    P = Piece('mus-chemin','Le long chemin','voyage tranquille, doux-amer',84,32,4,rt=1.9,seed=11,rubato=.035,phrase=4)
    P.dyn = [-1, 0, 0, 1]
    P.part('flute','flute',0,-.08,.34,mel=True,atk=.045,rel=.16,eq=[('hp',200),('bell',3500,-1.5,.8)],lp=(3500,15000))
    P.part('violon','violon',-1.5,.18,.36,mel=True,layers=['f'],atk=.07,rel=.2,eq=[('hp',180),('bell',2800,-4,.9),('lp',9000)],lp=(2500,9000))
    P.part('luth','luth',-1,-.32,.22,eq=LUTH,course=True,rel=.4,ring=.7,lp=(2500,12000))
    P.part('harpe','harpe',5,.36,.35,eq=HARPE,rel=.4,ring=.4)
    P.part('pz','celli_pz',1,.12,.2,eq=BASSE,rel=.25,ring=.5)
    P.part('v2','violons',-5,-.42,.45,layers=['2'],eq=CORDES,atk=.22,rel=.4,lp=(1800,8000)); P.part('al','alti',-4,.3,.42,layers=['2'],eq=CORDES,atk=.22,rel=.4,lp=(1800,8000))
    P.part('vc','celli',-3,.22,.38,layers=['3'],eq=CORDES,atk=.18,rel=.35,lp=(1500,7000)); P.part('cb','cb',-9,.1,.25,layers=['3'],eq=BASSE,atk=.15,rel=.3)
    P.part('contre','clar',-1,.3,.35,layers=['2'],eq=[('hp',140)],atk=.06,rel=.2,lp=(2000,8000)); P.part('cadre','cadre',-15,.0,.25,eq=[('hp',55),('lp',4000)])
    A = P.chords(0,'Dm | G/B | F/A | C | Dm | Am/C | G/B | Asus4 Am','A'); A2 = P.chords(8,'Dm | G/B | F/A | C | Dm | C/E | F G | Dm',"A'")
    B = P.chords(16,'F | C/E | Dm | Am/C | Bb | F/A | Gm7/Bb | Asus4 A','B'); A3 = P.chords(24,'Dm | G/B | F/A | C | Dm/F | C/E | Em7 | Dm',"A''")
    P.mel('flute',0,'A4/1.5 D5/.5 E5/1 F5/1 | G5/1.5 F5/.5 D5/2 | C5/1 F5/1 E5/.5 D5/.5 C5/1 | E5/3 r/1 | A4/1.5 D5/.5 E5/1 F5/1 | A5/1.5 G5/.5 E5/2 | D5/1 B4/1 G4/.5 A4/.5 B4/1 | A4/3 r/1',.56)
    P.mel('flute',8,'A4/1.5 D5/.5 E5/1 F5/1 | G5/1 A5/.5 F5/.5 D5/2 | C5/1 F5/1 (G5)A5/.5 F5/.5 C5/1 | E5/2 G5/1 r/1 | F5/1.5 E5/.5 D5/1 F5/1 | G5/1.5 A5/.5 G5/1 E5/1 | F5/1 C5/1 D5/1 B4/1 | D5/3 r/1',.62)
    P.mel('violon',16,'C5/2 A4/1 C5/1 | G5/3 E5/1 | F5/1.5 E5/.5 D5/1 A4/1 | C5/3 r/1 | D5/2 Bb4/1 D5/1 | A5/3 F5/1 | G5/1.5 F5/.5 D5/1 Bb4/1 | D5/2 C#5/1 r/1',.62)
    P.mel('flute',24,'A4/1.5 D5/.5 E5/1 F5/1 | G5/1.5 A5/.5 B5/1 G5/1 | A5/1 F5/1 E5/.5 D5/.5 C5/1 | E5/3 r/1 | A5/1.5 G5/.5 F5/1 E5/1 | G5/1.5 E5/.5 C5/2 | B4/1 D5/1 G5/1 E5/1 | D5/3 r/1',.64)
    P.mel('violon',24,'A4/1.5 D5/.5 E5/1 F5/1 | G5/1.5 A5/.5 B5/1 G5/1 | A5/1 F5/1 E5/.5 D5/.5 C5/1 | E5/3 r/1 | A5/1.5 G5/.5 F5/1 E5/1 | G5/1.5 E5/.5 C5/2 | B4/1 D5/1 G5/1 E5/1 | D5/3 r/1',.46,tr=-12)
    P.mel('contre',8,'r/1 A4/2 F4/1 | D4/3 G4/1 | A4/2 F4/2 | G4/2 E4/2 | A4/2 F4/2 | E4/2 G4/2 | A4/2 G4/2 | F4/3 r/1',.5)
    P.mel('contre',16,'r/2 F4/1 A4/1 | C5/2 G4/2 | A4/2 F4/2 | E4/2 r/2 | F4/2 D4/2 | C4/2 F4/2 | D4/2 F4/2 | E4/3 r/1',.42)
    ch = A+A2+B+A3; bs = P.bassline(ch,41,53,50); V = P.voices(ch,3,57,72,bs,64); VL = P.voices(ch,3,52,69,bs,60)
    def pat(b, d):
        dens = 1 if b < 32 else 0
        q = [(0,0,1,1),(.5,1,.62,1),(1,2,.72,1),(1.5,3,.8,1),(2,1,.75,1),(2.5,2,.62,1),(3,3,.78,1),(3.5,2,.6,.5)] if d > 3 else [(0,0,1,1),(.5,1,.62,1),(1,3,.78,1),(1.5,2,.62,.5)]
        if int(b//4) % 4 == 3: q = [(o,i,w*(.8 if o > 3 else 1),l) for o,i,w,l in q]
        if int(b//4) % 2 == 1 and d > 3: q = [x if x[0] != 2.5 else (2.5,3,.6,.5) for x in q if x[0] != 2]+[(2,0,.7,1)]
        return q
    P.motif('luth',ch,VL,bs,pat,.6)
    P.motif('pz',A2+B[4:]+A3,V[9:18]+V[22:],bs[9:18]+bs[22:],[(0,0,1,1.5),(2,0,.7,1)],.55)
    P.motif('harpe',B+A3,V[18:],[x for x in bs[18:]],lambda b,d: [(.5,1,.7,2),(1,2,.7,2),(1.5,3,.8,2),(2,4,.75,2)] if d>3 else [(.5,2,.7,1),(1,3,.8,1)],.5)
    k = 5; i2 = len(A)
    P.pad(['v2','al','vc'],A[3:],[(v[2],v[1],v[0]) for v in V[3:i2]],.34)
    P.pad(['v2','al','vc'],A2+B+A3,[(v[2],v[1],v[0]) for v in V[i2:]],.46)
    P.motif('cb',B+A3,V[i2+len(A2):],bs[i2+len(A2):],[(0,0,1,4)],.45)
    for b in range(16,32):
        for o, w in ((0,.55),(1.5,.3),(2,.42),(3.5,.28)): P.add('cadre',b*4+o,.2,'_(p|pp|mp)_' if w>.4 else '_(pp|ppp)_',w)
    return P

def aube():
    """Sol lydien ; harpe en longues vagues, cordes lentes."""
    P = Piece('mus-aube','Aube sur la plaine','lumineux, contemplatif',66,24,4,rt=2.6,seed=22,rubato=.06,phrase=4)
    P.dyn = [-1, 0, 1]
    P.part('vln','violons',0,-.15,.42,layers=['2'],mel=True,atk=.12,rel=.35,eq=[('hp',170),('bell',3000,-3,.9),('lp',10000)],lp=(2500,10000))
    P.part('htb','hautbois',0,.12,.4,layers=['1'],mel=True,atk=.05,rel=.22,eq=[('hp',200),('bell',1500,-3,.6),('bell',3400,-3,.8)],lp=(2500,9000))
    P.part('fl','flute',-1,.05,.42,mel=True,atk=.05,rel=.25,eq=[('hp',220)],lp=(3000,14000))
    P.part('harpe','harpe',0,-.25,.4,eq=HARPE,rel=.6,ring=.6); P.part('harpe2','harpe',9,.35,.45,eq=HARPE,rel=.7,ring=.8)
    P.part('v2','violons',-9,-.45,.5,layers=['2'],eq=CORDES,atk=.35,rel=.6,lp=(1500,7000)); P.part('al','alti',-8,.35,.45,layers=['2'],eq=CORDES,atk=.35,rel=.6,lp=(1500,7000))
    P.part('vc','celli',-7,.2,.42,layers=['3'],eq=CORDES,atk=.3,rel=.5,lp=(1400,6000)); P.part('cb','cb',-8,.05,.3,layers=['3'],eq=BASSE,atk=.3,rel=.5)
    P.part('contre','celli',-4,.28,.4,layers=['3'],eq=CORDES,atk=.12,rel=.3,lp=(1800,8000))
    A = P.chords(0,'Gmaj7 | A/G | D/F# | Em7 | Gmaj7/B | A | Em9 | Asus4 A','A'); B = P.chords(8,'Bm | A | G | D | Em7 | Bm/D | Cmaj7 | Asus4 A','B')
    A2 = P.chords(16,'Gmaj7 | A/G | D/F# | Em7 | Gmaj7 | A/G | Em7 A | Gmaj9',"A'")
    P.mel('vln',0,'B4/2 D5/1 F#5/1 | E5/3 C#5/1 | A4/2 D5/2 | B4/3 r/1 | D5/2 F#5/1 B5/1 | A5/2 E5/1 C#5/1 | G5/1.5 F#5/.5 E5/1 D5/1 | D5/2 C#5/1 r/1',.54)
    P.mel('htb',8,'F#5/1.5 E5/.5 D5/1 B4/1 | C#5/3 A4/1 | B4/1 D5/1 G5/2 | F#5/2 D5/1 r/1 | E5/1.5 F#5/.5 G5/1 B5/1 | F#5/3 D5/1 | E5/2 G5/1 E5/1 | E5/3 r/1',.56)
    m = 'B4/1.5 C#5/.5 D5/1 F#5/1 | E5/2.5 D5/.5 C#5/1 | A4/2 D5/1 F#5/1 | E5/3 r/1 | B5/2 A5/1 F#5/1 | A5/2 E5/2 | G5/1 F#5/1 E5/1 C#5/1 | D5/3 r/1'
    P.mel('vln',16,m,.6); P.mel('fl',16,m,.44,tr=12)
    P.mel('contre',8,'D4/3 F#4/1 | E4/2 C#4/2 | D4/2 B3/2 | A3/3 r/1 | B3/2 E4/2 | D4/2 F#4/2 | G4/2 E4/2 | D4/2 C#4/1 r/1',.46)
    P.mel('contre',16,'r/2 D4/2 | C#4/3 E4/1 | F#4/2 D4/2 | G4/2 B3/2 | D4/3 F#4/1 | E4/2 C#4/2 | B3/2 A3/2 | B3/3 r/1',.46)
    ch = A+B+A2; bs = P.bassline(ch,40,52,43); V = P.voices(ch,3,57,73,bs,65); VH = P.voices(ch,4,55,74,bs,64,gapmax=7)
    def vague(b, d):
        if d < 3: return [(0,0,1,2),(.5,2,.65,2),(1,3,.72,2),(1.5,4,.8,1)]
        k = int(b//4) % 4
        if k == 3: return [(0,0,1,4),(.5,1,.62,3),(1,2,.68,3),(1.5,3,.74,2),(2,4,.82,2),(3,5,.6,1)]
        if k == 1: return [(0,0,1,4),(.5,1,.62,3),(1,3,.7,3),(1.5,4,.78,2),(2,5,.84,2),(2.5,4,.66,1.5),(3,3,.62,1),(3.5,2,.55,.5)]
        return [(0,0,1,4),(.5,1,.62,3),(1,2,.68,3),(1.5,3,.74,2.5),(2,4,.84,2),(2.5,6,.72,1.5),(3,4,.64,1),(3.5,3,.55,.5)]
    P.motif('harpe',ch,VH,bs,vague,.62)
    n = len(A)
    P.motif('harpe2',A2,VH[-len(A2):],bs[-len(A2):],lambda b,d: [(.25,5,.6,3),(.75,6,.6,3),(1.25,7,.65,3)] if d>3 and int(b//4)%2==0 else [],.5)
    P.pad(['v2','al','vc'],ch,[(v[2],v[1],v[0]) for v in V],.42); P.motif('cb',ch[2:],V[2:],bs[2:],lambda b,d:[(0,0,1,d)],.42)
    return P

def veillee():
    """Fa majeur teinté de mineur (si bémol mineur) ; valse à voix basse."""
    P = Piece('mus-veillee','Veillée au coin du feu','intime, chaleureux',96,40,3,rt=1.35,seed=33,rubato=.06,phrase=4)
    P.part('vc','celli',0,.1,.28,layers=['3'],mel=True,atk=.07,rel=.22,eq=[('hp',75),('bell',2600,-2,.9),('lp',9000)],lp=(2200,9000))
    P.part('clar','clar',0,-.05,.3,layers=['2'],mel=True,atk=.05,rel=.18,eq=[('hp',150)],lp=(2500,10000))
    P.part('pmel','piano',0,-.12,.3,layers=['1','2'],mel=True,rel=.3,ring=.4,eq=[('hp',120),('bell',3000,-2,1)],lp=(2500,10000))
    P.part('piano','piano',-3,-.15,.25,layers=['1','2'],eq=[('hp',55),('bell',260,-2.5,.8),('bell',3000,-3,1)],rel=.45,ring=.6,lp=(1800,8000))
    P.part('luth','luth',-3,.4,.2,eq=LUTH,course=True,rel=.25,ring=.4); P.part('cb','cb_pz',0,.05,.18,eq=BASSE,rel=.25,ring=.4)
    P.part('v2','violons',-3,-.4,.36,layers=['2'],eq=CORDES,atk=.3,rel=.5,lp=(1500,6500)); P.part('al','alti',-3,.32,.36,layers=['2'],eq=CORDES,atk=.3,rel=.5,lp=(1500,6500))
    P.part('contre','violon',-1,-.3,.38,layers=['f'],eq=[('hp',180),('bell',2800,-4,.9),('lp',7500)],atk=.1,rel=.3,lp=(1800,7000))
    A = P.chords(0,'F | C/E | Dm7 | Bbmaj7 | F/A | Gm7 | C7sus4 | C7','A'); A2 = P.chords(8,'F | C/E | Dm7 | Bb | F/A | Bbm6 | C7 | F',"A'")
    B = P.chords(16,'Dm | A7/C# | Dm/C | G/B | Bbmaj7 | F/A | Gm7 | C7','B'); C = P.chords(24,'F | C/E | Dm7 | Bbmaj7 | F/A | Gm7 | C7sus4 | C7','C')
    A3 = P.chords(32,'F | C/E | Dm7 | Bb | F/A | Bbm6 | C7 | F',"A''")
    P.mel('vc',0,'A3/2 C4/1 | G4/2 E4/1 | F4/1.5 E4/.5 D4/1 | D4/2 Bb3/1 | C4/2 F4/1 | D4/2 F4/1 | F4/1.5 G4/.5 D4/1 | C4/2 r/1',.55)
    P.mel('vc',8,'A3/2 C4/1 | G4/1.5 A4/.5 G4/1 | F4/2 D4/1 | D4/1 F4/1 Bb4/1 | A4/2 F4/1 | G4/2 F4/1 | E4/1.5 F4/.5 G4/1 | F4/2 r/1',.6)
    P.mel('clar',16,'F4/1 A4/1 D5/1 | C#5/2 E5/1 | D5/1.5 C5/.5 A4/1 | B4/2 r/1 | D5/1 F5/1 D5/1 | C5/2 A4/1 | Bb4/1.5 A4/.5 G4/1 | G4/2 r/1',.56)
    P.mel('pmel',24,'A4/.5 C5/.5 F5/1 C5/1 | E5/1 G5/1 E5/1 | F5/1 E5/.5 D5/.5 A4/1 | D5/2 r/1 | C5/.5 F5/.5 A5/1 F5/1 | G5/1 F5/.5 D5/.5 Bb4/1 | C5/1 D5/1 F5/1 | E5/2 r/1',.6)
    P.mel('vc',32,'A3/2 C4/1 | G4/1.5 A4/.5 G4/1 | F4/1 E4/1 D4/1 | D4/1 F4/1 Bb4/1 | A4/2 F4/1 | G4/2 F4/1 | E4/1 C4/1 E4/1 | F4/2 r/1',.62)
    P.mel('contre',32,'F5/3 | E5/3 | A5/2 F5/1 | F5/2 D5/1 | C5/3 | Db5/3 | C5/2 Bb4/1 | A4/2 r/1',.46)
    P.mel('contre',12,'r/1 C5/2 | Db5/3 | C5/2 Bb4/1 | A4/2 r/1',.38)
    ch = A+A2+B+C+A3; bs = P.bassline(ch,40,52,41); V = P.voices(ch,3,60,77,bs,67); Vc = P.voices(ch,3,57,74,bs,64)
    w1 = lambda b,d: [(0,0,1,2.5),(1,1,.62,.9),(1,2,.6,.9),(1.02,3,.66,.9)]+([(2,1,.52,.8),(2,2,.5,.8),(2.02,3,.56,.8)] if int(b//3)%4 != 3 else [(2,2,.4,1)])
    w2 = lambda b,d: [(0,0,.9,2.5),(.5,1,.55,2),(1,2,.62,2),(1.5,3,.66,1.5),(2,2,.58,1)]
    na = len(A); 
    P.motif('piano',A+A2,V[:16],bs[:16],w1,.56); P.motif('piano',A3,V[32:],bs[32:],w1,.58)
    P.motif('luth',A2+B,Vc[8:24],bs[8:24],w2,.56); P.motif('luth',A3,Vc[32:],bs[32:],w2,.5)
    P.motif('piano',C,V[24:32],bs[24:32],lambda b,d:[(0,0,1,2.8),(1.5,1,.5,1.4),(2,2,.5,1)],.46)
    P.motif('luth',C[4:],Vc[28:32],bs[28:32],lambda b,d:[(1,1,.6,2),(1.5,2,.6,1.5)],.42)
    P.motif('cb',A2+B,V[8:24],bs[8:24],[(0,0,1,2)],.5); P.motif('cb',A3,V[32:],bs[32:],[(0,0,1,2)],.52)
    P.pad(['v2','al'],B,[(v[1],v[0]) for v in Vc[16:24]],.4); P.pad(['v2','al'],A3,[(v[1],v[0]) for v in Vc[32:]],.42)
    return P

def combat():
    """Mi dorien ; le motif du voyageur, au cor, sur un ostinato 3+3+2. La lumière gagne en B, le calme en C."""
    P = Piece('mus-combat',"L'épreuve",'tendu, courageux, sans agressivité',126,40,4,rt=1.6,seed=44,phrase=8,human=.004,melgap=3.4)
    P.dyn = [-1.5, 0, 0.5, -3.5, 1]
    P.part('cor','corgm',0,-.12,.36,mel=True,atk=.05,rel=.18,eq=[('hp',110),('bell',350,-2,.7)],lp=(1800,7500))
    P.part('vln','violons',.5,-.2,.34,layers=['2'],mel=True,atk=.06,rel=.18,eq=[('hp',180),('bell',3000,-2.5,.9),('lp',11000)],lp=(3000,12000))
    P.part('fl','flute',0,.1,.4,mel=True,atk=.045,rel=.2,eq=[('hp',200)],lp=(3500,14000))
    P.part('osc','celli_sp',-1,.25,.24,layers=['2'],eq=[('hp',60),('bell',250,-2,.8),('lp',9000)],rel=.12,ring=.12,lp=(2000,9000))
    P.part('osa','alti_sp',-3,.42,.26,layers=['2'],eq=[('hp',130),('lp',9500)],rel=.12,ring=.1,lp=(2200,9500))
    P.part('osv','violons_sp',-6,-.45,.28,layers=['2'],eq=[('hp',180),('lp',10000)],rel=.12,ring=.1,lp=(2200,9500))
    P.part('cb','cb',-6,.05,.2,layers=['3'],eq=BASSE,atk=.06,rel=.15); P.part('timb','timb',-6,.0,.32,layers=['3'],eq=[('hp',42),('lp',5000)],rel=.5,ring=.8,lp=(1200,7000))
    P.part('cadre','cadre',-9,-.05,.24,eq=[('hp',60),('lp',5000)]); P.part('sh','shaker',-19,.3,.15,eq=[('hp',1500),('lp',11000)])
    P.part('v2','violons',-9,-.4,.4,layers=['2'],eq=CORDES,atk=.12,rel=.3,lp=(1800,8000)); P.part('al','alti',-8,.3,.38,layers=['2'],eq=CORDES,atk=.12,rel=.3,lp=(1800,8000))
    P.part('contre','corgm',-4,.15,.4,atk=.06,rel=.2,eq=[('hp',110)],lp=(1500,5000)); P.part('harpe','harpe',-4,-.3,.35,eq=HARPE,rel=.4,ring=.7)
    A = P.chords(0,'Em | G/D | A/C# | Cmaj7 | G/B | D/A | A | Bm','A'); A2 = P.chords(8,'Em | G/D | A/C# | Cmaj7 | G/B | D/A | A | Bm',"A'")
    B = P.chords(16,'G | D/F# | Em | Bm/D | Cmaj7 | G/B | A | Bsus4 B','B'); C = P.chords(24,'Em9 | A/E | Em | A/E | Cmaj7 | D | A/C# | Bm','C')
    A3 = P.chords(32,'Em | G/D | A/C# | Cmaj7 | G/B | D/A | Bm | Em',"A''")
    P.mel('cor',0,'B3/1.5 E4/.5 F#4/1 G4/1 | B4/3 A4/1 | A4/2 E4/1 C#4/1 | E4/3 r/1 | D4/1 G4/1 B4/2 | A4/1.5 F#4/.5 D4/2 | E4/1 A4/1 C#5/2 | B4/3 r/1',.6)
    P.mel('vln',8,'B4/1.5 E5/.5 F#5/1 G5/1 | B5/2 A5/1 G5/1 | A5/1.5 G5/.5 E5/1 C#5/1 | E5/2 G5/1 r/1 | D5/1 G5/1 B5/1.5 A5/.5 | A5/2 F#5/1 D5/1 | E5/1 C#5/1 A5/1 G5/1 | F#5/3 r/1',.6)
    P.mel('vln',16,'D5/2 B4/1 D5/1 | A5/2 F#5/2 | G5/1.5 F#5/.5 E5/1 B4/1 | D5/3 r/1 | E5/2 C5/1 E5/1 | D5/1 G5/1 B5/2 | A5/1.5 G5/.5 E5/1 C#5/1 | E5/2 D#5/1 r/1',.62)
    P.mel('fl',24,'G5/2 F#5/1 E5/1 | C#5/3 r/1 | B4/1 E5/1 G5/1 F#5/1 | E5/3 r/1 | G5/2 E5/1 B4/1 | D5/1 A5/1 F#5/2 | E5/1.5 F#5/.5 E5/1 C#5/1 | D5/3 r/1',.54)
    m = 'B4/1.5 E5/.5 F#5/1 G5/1 | B5/3 A5/1 | A5/2 E5/1 C#5/1 | E5/3 r/1 | D5/1 G5/1 B5/1.5 A5/.5 | A5/2 F#5/1 D5/1 | F#5/1 D5/1 B4/1 D5/1 | E5/3 r/1'
    P.mel('vln',32,m,.64); P.mel('cor',32,m,.5,tr=-12)
    P.mel('contre',8,'G3/2 B3/2 | D4/2 B3/2 | C#4/3 E4/1 | E4/2 C4/2 | D4/3 B3/1 | A3/2 D4/2 | C#4/2 E4/2 | D4/2 B3/1 r/1',.5)
    P.mel('contre',16,'B3/2 D4/2 | A3/3 D4/1 | B3/2 E4/2 | D4/2 B3/2 | G3/2 C4/2 | B3/2 D4/2 | E4/2 C#4/2 | B3/3 r/1',.5)
    ch = A+A2+B+C+A3; bs = P.bassline(ch,40,52,40); V = P.voices(ch,3,55,71,bs,62,gapmax=8)
    acc = {0:1,3:.95,6:.88}
    def ost(ix):
        return lambda b,d: [(k*.5, ix[k], acc.get(k,.66)+(.0 if k%2==0 else -.03), .42) for k in range(int(d*2))]
    n = [8,16,25,33]
    full = lambda a,b: (ch[a:b],V[a:b],bs[a:b])
    P.motif('osc',*full(0,25),ost([0,0,1,0,0,1,0,1]),.6); P.motif('osa',*full(0,25),ost([2,1,3,2,1,3,2,1]),.52)
    P.motif('osv',*full(8,25),ost([3,2,4,3,2,4,3,2]),.5)
    P.motif('osc',*full(25,33),lambda b,d:[(0,0,.9,.5),(1.5,1,.7,.5),(3,0,.72,.5)],.48); P.motif('harpe',*full(25,33),[(0,0,.9,2),(.5,1,.62,2),(1,2,.68,2),(1.5,3,.8,2),(2,2,.6,1),(2.5,1,.58,1),(3,3,.76,1),(3.5,2,.58,.5)],.56)
    P.motif('osc',*full(33,41),ost([0,0,1,0,0,1,0,1]),.64); P.motif('osa',*full(33,41),ost([2,1,3,2,1,3,2,1]),.56); P.motif('osv',*full(33,41),ost([3,2,4,3,2,4,3,2]),.54)
    P.pad(['v2','al'],ch[17:],[(v[2],v[0]) for v in V[17:]],.48); P.motif('cb',ch[8:],V[8:],bs[8:],lambda b,d:[(0,0,1,d)],.5)
    def tb(b):
        r, pcs, bp = chord(P.at(b)[2]); c = [n for n in range(40,57) if n%12 == r] or [n for n in range(40,57) if n%12 in pcs]; return min(c, key=lambda n: abs(n-48))
    for m in range(40):
        s = m//8; b = m*4
        if s == 3:
            if m % 2 == 0: P.add('timb',b,2,tb(b),.36)
            if m == 31:
                for k in range(12): P.add('timb',b+1+k*.25,.3,tb(b),.26+.026*k)
            continue
        P.add('timb',b,1.4,tb(b),.6); 
        if m % 2: P.add('timb',b+3,.8,tb(b),.46)
        if m % 4 == 3: P.add('timb',b+3.5,.5,tb(b),.52)
        for k in range(8):
            w = {0:.6,3:.52,6:.5}.get(k,.3)
            if s or k in (0,3,6): P.add('cadre',b+k*.5,.2,'_(f|mp)_' if w>.45 else '_(pp|ppp|p)_',w)
            if s in (1,2,4): P.add('sh',b+k*.5,.2,None,.62 if k%2==0 else .46)
    return P

def nuit():
    """Ré bémol lydien ; presque immobile."""
    P = Piece('mus-nuit','Sous les étoiles','très calme, nocturne',56,20,4,rt=3.4,seed=55,rubato=.08,phrase=4,human=.007,lufs=-18.3)
    P.part('glock','glock',0,.1,.55,mel=True,rel=.8,ring=1.8,eq=[('hp',400),('lp',5500)],lp=(2500,9000)); P.part('clar','clar',-1,-.12,.5,layers=['1'],mel=True,atk=.09,rel=.35,eq=[('hp',150)],lp=(1800,7000))
    P.part('double','flute_nv',-4,.0,.6,layers=['1'],mel=True,atk=.14,rel=.5,eq=[('hp',220),('lp',7000)],lp=(1800,6500))
    P.part('harpe','harpe',-1,-.3,.5,eq=HARPE,rel=1.,ring=1.1,lp=(1800,9000))
    P.part('v2','violons',-6,-.45,.6,layers=['2'],eq=CORDES,atk=.7,rel=1.1,lp=(1300,5000)); P.part('al','alti',-6,.4,.55,layers=['2'],eq=CORDES,atk=.7,rel=1.1,lp=(1300,5000))
    P.part('vc','celli',-6,.15,.5,layers=['3'],eq=CORDES,atk=.6,rel=1.,lp=(1200,4500)); P.part('cb','cb',-8,0,.4,layers=['3'],eq=BASSE,atk=.6,rel=.9)
    P.part('contre','clar',-5,.25,.55,layers=['1'],atk=.12,rel=.4,eq=[('hp',140)],lp=(1500,6000))
    A = P.chords(0,'Dbmaj9 | Eb/Db | Fm7/C | Bbm9 | Dbmaj9 | Eb/G | Bbm7 | Absus4 Ab','A'); B = P.chords(8,'Gbmaj9 | Dbmaj7/F | Gbmaj9 | Absus4 Ab','B')
    A2 = P.chords(12,'Dbmaj9 | Eb/Db | Fm7/C | Bbm9 | Dbmaj7 | Eb/G | Bbm7 Absus4 | Dbmaj9',"A'")
    m1 = 'F5/3 Ab5/1 | G5/3 r/1 | Ab5/2 C6/2 | F5/3 r/1 | F5/1 Ab5/1 Eb6/2 | Bb5/3 G5/1 | Ab5/2 F5/2 | Eb5/3 r/1'
    m2 = 'F5/2 Ab5/1 C6/1 | Bb5/3 r/1 | Ab5/1 C6/1 Eb6/2 | Db6/3 r/1 | Ab5/2 F5/2 | G5/3 Bb5/1 | F5/2 Eb5/2 | F5/3 r/1'
    P.mel('glock',0,m1,.5,tr=12); P.mel('double',0,m1,.4); P.mel('glock',12,m2,.52,tr=12); P.mel('double',12,m2,.42)
    P.mel('clar',8,'Bb4/2 Db5/1 F5/1 | C5/2 Ab4/1 r/1 | Bb4/1 Db5/1 Ab5/2 | Eb5/3 r/1',.5)
    P.mel('contre',12,'Ab4/3 F4/1 | G4/3 r/1 | Eb4/2 Ab4/2 | F4/3 r/1 | Eb4/2 Ab4/2 | Bb4/3 r/1 | Ab4/2 Eb4/2 | Ab4/3 r/1',.42)
    ch = A+B+A2; bs = P.bassline(ch,41,53,49); V = P.voices(ch,3,56,72,bs,64); VH = P.voices(ch,4,56,76,bs,66,gapmax=7)
    def goutte(b, d):
        if d < 3: return [(0,0,.95,2),(.5,2,.6,2),(1,4,.7,1.5)]
        return [[(0,0,.95,4),(.5,2,.6,3.5),(1,3,.66,3),(1.5,4,.72,2.5)],[(0,0,.9,4),(1,1,.55,3),(1.5,3,.62,2.5),(2,4,.7,2),(3,6,.6,1)],[(0,0,.95,4),(.5,1,.55,3),(1,2,.6,3),(1.5,3,.66,2.5),(2,5,.7,2)],[(0,0,.9,4),(1,2,.55,3),(2,4,.62,2)]][int(b//4)%4]
    P.motif('harpe',ch,VH,bs,goutte,.54); P.pad(['v2','al','vc'],ch,[(v[2],v[1],v[0]) for v in V],.42,maxd=4.6)
    P.motif('cb',ch,V,bs,lambda b,d:[(0,0,1,d)],.4)
    return P

def fete():
    """Ré mixolydien, 6/8 ; unité = croche."""
    P = Piece('mus-fete','Fête au village','joyeux, dansant',112,64,6,rt=1.2,seed=66,phrase=8,human=.0045,unit=3.)
    P.dyn = [-1, 0, 0, 1, -3, -1, 0, 1]
    P.part('bec','bec',0,-.05,.26,mel=True,atk=.012,rel=.06,eq=[('hp',300),('bell',3200,1,.9),('lp',12000)],lp=(5000,16000),skip=False)
    P.part('sif','sifflet',-7,.05,.28,mel=True,atk=.012,rel=.06,eq=[('hp',300)],lp=(5000,15000)); P.part('lmel','luth',-1,-.1,.24,mel=True,eq=LUTH,course=True,rel=.12,ring=.2,lp=(3500,13000))
    P.part('viol','violon',6,.25,.26,layers=['f'],mel=True,atk=.03,rel=.08,eq=[('hp',190),('bell',2800,-4,.9),('lp',9000)],lp=(2500,9000))
    P.part('luth','luth',-3,-.4,.2,eq=LUTH,course=True,rel=.12,ring=.12,lp=(2500,12000)); P.part('dul','dulcimer',-6,.42,.26,eq=[('hp',150),('bell',3000,-1,1)],rel=.2,ring=.4)
    P.part('pz','celli_pz',-1,.08,.18,eq=BASSE,rel=.15,ring=.2); P.part('bourdon','celli',-11,.2,.3,layers=['3'],eq=CORDES,atk=.1,rel=.2,lp=(1500,6000)); P.part('al','alti',-11,-.25,.32,layers=['2'],eq=CORDES,atk=.1,rel=.25,lp=(1800,7000))
    P.part('tamb','tamb',-9,.22,.2,eq=[('hp',350),('bell',7000,-3,1),('lp',12000)]); P.part('cadre','cadre',-8,0,.22,eq=[('hp',60),('lp',5000)])
    c1 = 'D | D | C | G | D | Bm | C | D'; c2 = 'D | D | C | G | D | Bm | Am | D'; g1 = 'G | D/F# | Em | C | G | D | Am | D'; g2 = 'G | D/F# | Em | C | G | D | C G | D'
    h1 = 'Bm | A | G | D/F# | Bm | A | G A | D'
    A = P.chords(0,c1,'A')+P.chords(8,c2,"A'"); B = P.chords(16,g1,'B')+P.chords(24,g2,"B'"); C = P.chords(32,h1,'C')+P.chords(40,h1,"C'"); D = P.chords(48,c1,'A2')+P.chords(56,c2,"A''")
    a1 = 'A5/2 F#5/1 A5/1 B5/1 A5/1 | D6/2 A5/1 F#5/2 D5/1 | E5/2 G5/1 C6/2 G5/1 | B5/3 G5/2 A5/1 | A5/2 F#5/1 A5/1 B5/1 C6/1 | D6/2 B5/1 F#5/2 B5/1 | C6/1 B5/1 A5/1 G5/1 E5/1 G5/1 | F#5/3 D5/2 r/1'
    a2 = '(B5)A5/2 F#5/1 A5/1 B5/1 A5/1 | D6/1 C6/1 A5/1 F#5/2 D5/1 | E5/2 G5/1 C6/1 B5/1 G5/1 | B5/3 G5/2 A5/1 | (B5)A5/2 F#5/1 A5/1 B5/1 C6/1 | D6/2 B5/1 F#5/2 B5/1 | C6/1 B5/1 A5/1 E5/1 G5/1 E5/1 | D5/5 r/1'
    b1 = 'B5/2 A5/1 G5/2 B5/1 | A5/2 F#5/1 D5/3 | E5/2 G5/1 B5/2 G5/1 | C6/2 B5/1 C6/1 G5/1 E5/1 | B5/2 G5/1 D6/2 B5/1 | A5/1 B5/1 A5/1 F#5/2 D5/1 | E5/2 A5/1 C6/2 E5/1 | F#5/3 A5/2 r/1'
    b2 = 'B5/2 A5/1 G5/1 A5/1 B5/1 | (B5)A5/2 F#5/1 D5/3 | E5/1 F#5/1 G5/1 B5/2 G5/1 | C6/2 B5/1 C6/1 G5/1 E5/1 | D6/2 B5/1 G5/2 B5/1 | (B5)A5/1 B5/1 A5/1 F#5/2 D5/1 | E5/1 G5/1 C6/1 B5/2 G5/1 | F#5/2 E5/1 D5/2 r/1'
    l1 = 'B4/1 C#5/1 D5/1 F#5/2 D5/1 | E5/2 C#5/1 A4/3 | B4/2 D5/1 G5/2 D5/1 | F#5/2 E5/1 D5/3 | D5/1 E5/1 F#5/1 B5/2 F#5/1 | A5/2 E5/1 C#5/3 | D5/2 B4/1 C#5/2 E5/1 | D5/5 r/1'
    up = 'r/3 D6/2 F#6/1 | E6/3 C#6/2 r/1 | B5/3 D6/2 r/1 | A5/3 D6/2 r/1 | F#6/3 D6/2 r/1 | C#6/3 A5/2 r/1 | B5/3 A5/2 G5/1 | F#5/5 r/1'
    P.mel('bec',0,a1,.58,stac=.92,double='sif'); P.mel('bec',8,a2,.62,stac=.92,double='sif')
    P.mel('viol',16,b1,.56); P.mel('bec',24,b2,.62,stac=.92,double='sif'); P.mel('viol',24,b2,.46)
    P.mel('lmel',32,l1,.62,stac=.98); P.mel('lmel',40,l1,.62,stac=.98); P.mel('bec',40,up,.44)
    P.mel('bec',48,a1,.62,stac=.92,double='sif'); P.mel('bec',56,a2,.64,stac=.92,double='sif'); P.mel('viol',56,a2,.5)
    ch = A+B+C+D; bs = P.bassline(ch,41,53,50); V = P.voices(ch,3,57,73,bs,65)
    def gig(b, d):
        q = [(0,0,1,1.4),(2,1,.6,.7),(2,2,.6,.7),(2.03,3,.68,.7)]
        if d > 4: q += [(3,1,.8,1),(3.03,2,.8,1),(3.06,3,.85,1),(5,2,.58,.7),(5.03,3,.64,.7)]
        return q
    iC = [i for i, c in enumerate(ch) if 192 <= c[0] < 288]; o0, o1 = iC[0], iC[-1]+1; oB2 = [i for i, c in enumerate(ch) if c[0] >= 240][0]
    sl = lambda a,b: (ch[a:b],V[a:b],bs[a:b])
    P.motif('luth',*sl(0,o0),gig,.56); P.motif('luth',*sl(oB2,len(ch)),gig,.56)
    arp = lambda b,d: [(0,1,.8,2),(1,2,.6,2),(2,3,.7,2)]+([(3,4,.78,2),(4,3,.6,1),(5,2,.58,1)] if d>4 else [])
    P.motif('dul',*sl(8,o0),arp,.5); P.motif('dul',*sl(o0,o1),lambda b,d:[(0,1,.8,2),(2,3,.6,2)]+([(3,2,.7,2)] if d>4 else []),.46); P.motif('dul',*sl(o1,len(ch)),arp,.52)
    P.motif('pz',*sl(0,len(ch)),lambda b,d:[(0,0,1,1.8)]+([(3,0,.72,1.2)] if d>4 else []),.6)
    P.pad(['al','bourdon'],ch[16:],[(v[1],v[0]) for v in V[16:]],.46,maxd=4)
    for m in range(64):
        b = m*6; s = m//8
        calme = s in (4,)
        for k, w in ((0,.6),(3,.5),(5,.32)) if not calme else ((0,.42),):
            P.add('cadre',b+k,.3,'_(f|mp)_' if w>.45 else '_(pp|p|ppp)_',w)
        if s not in (0,4):
            for k, w in ((0,.5),(2,.4),(3,.6),(5,.42)): P.add('tamb',b+k,.3,'[dD]own',w)
            if m % 8 == 7: P.add('tamb',b+4,.3,'up',.5)
    return P
TOUS = {'mus-chemin':chemin,'mus-aube':aube,'mus-veillee':veillee,'mus-combat':combat,'mus-nuit':nuit,'mus-fete':fete}

def verifier(P):
    """Contrôle symbolique : notes de mélodie longues étrangères à l'accord, frottements de demi-ton entre parties, quintes/octaves parallèles des voix extrêmes."""
    pb = 0; N = [(e[0], e[0]+e[1], e[2], p) for p in P.ev for e in P.ev[p] if isinstance(e[2], int) and not e[6]]
    for p, q in P.parts.items():
        if not (q['mel'] or p == 'contre'): continue
        for e in P.ev[p]:
            c = P.at(e[0])
            if e[6] or not c: continue
            fort = e[1]*(1/P.unit) >= .99 or e[0] % P.bpb == 0
            r, pcs, bp = chord(c[2])
            if fort and e[2] % 12 not in pcs: print(f'  étrangère {P.id} mes {e[0]/P.bpb+1:.2f} {p} {e[2]} ({"C C#D D#E F F#G G#A A#B "[e[2]%12*2:][:2]}) sur {c[2]} durée {e[1]}'); pb += 1
    S = sorted(N); v = set()
    for i, a in enumerate(S):
        for b in S[i+1:]:
            if b[0] >= a[1]-1e-6: break
            ov = min(a[1], b[1])-b[0]
            if ov >= .95*P.unit and abs(a[2]-b[2]) in (1,13): v.add((round(b[0]/P.bpb+1,2), a[3], a[2], b[3], b[2], P.at(b[0])[2]))
    for x in sorted(v): print('  frottement', P.id, *x)
    # extrêmes : mélodie / basse sur les changements d'accord
    bs = {}
    for c in P.ch:
        l = [n for (s, e, n, p) in N if s <= c[0]+1e-6 < e]; m = P.melat(c[0])
        if l and m: bs[c[0]] = (min(l), m)
    k = sorted(bs)
    for a, b in zip(k, k[1:]):
        (l0, m0), (l1, m1) = bs[a], bs[b]
        if (m0-l0) % 12 == (m1-l1) % 12 in (0,7) and l0 != l1 and (m1-m0)*(l1-l0) > 0: print(f'  parallèle {P.id} mes {b/P.bpb+1:.2f} {l0}-{m0} → {l1}-{m1}')
