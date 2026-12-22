import cv2,numpy as np
I=cv2.imread('f4.png');H,W=I.shape[:2];a=np.load('a.npy');yy,xx=np.mgrid[:H,:W]
b,g,r=[I[...,k].astype(int) for k in range(3)]
# mât et cordages : écart au ciel flou
sky=cv2.medianBlur(I,61);d=(sky.astype(int).sum(2)-I.astype(int).sum(2));z=(yy<215)&(xx>455)&(xx<690)
mast=(z&((d>45)|((r-b)>4)&(d>-30)))|(z&((r-b)>14))
mast=cv2.morphologyEx(mast.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3)))
n,l,s,_=cv2.connectedComponentsWithStats(((mast|a)>0).astype(np.uint8),connectivity=8);keep=np.zeros(n,bool);keep[1:]=s[1:,4]>60;keep[l[300,640]]=True
a=(keep[l]).astype(np.uint8);a[(xx<318)&(yy>600)]=0
def soft(m):return np.clip((cv2.GaussianBlur(m.astype(np.float32),(0,0),1.1)-.28)/.6,0,1)
def bleed(img,m,it=14):
    o=img.astype(np.float32);k=m.astype(np.float32)
    for _ in range(it):
        kb=cv2.blur(k,(3,3));ob=cv2.blur(o*k[...,None],(3,3));new=(k==0)&(kb>0)
        o[new]=ob[new]/kb[new][:,None];k[new]=1
    return o
# tête et cou
P=np.array([[588,168],[600,157],[641,149],[684,157],[699,170],[708,205],[710,250],[700,283],[695,300],[697,345],[699,385],[690,415],[668,432],[620,432],[596,415],[583,385],[581,345],[584,300],[578,283],[574,250],[577,205]],np.int32)
h=np.zeros((H,W),np.uint8);cv2.fillPoly(h,[P],1);h&=a
hs=soft(h)*np.clip((432-yy)/26.,0,1)
er=cv2.erode(a,np.ones((3,3)))
# corps sans la tête : la zone du haut est reconstruite, le bas du cou reste
hole=(cv2.dilate(h,np.ones((11,11)))&(yy<405)&(yy>150)).astype(np.uint8)
body=cv2.inpaint(I,hole,9,cv2.INPAINT_TELEA)
# carapace derrière la tête : texture voisine en miroir, qui suit la courbe du dos
top=lambda x:np.interp(x,[430,500,575,641,709,780,850],[250,206,181,173,180,204,246])
X=xx.astype(np.float32);sl=1132-X;sr=1436-X
def cl(sx):return cv2.remap(I,sx.astype(np.float32),(yy+top(sx)-top(X)).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT).astype(np.float32)
t=np.clip((X-622)/40,0,1)[...,None];cln=cl(sl)*(1-t)+cl(sr)*t
k=cv2.GaussianBlur((hole*(yy<318)).astype(np.float32),(0,0),2)[...,None]*hole[...,None]*np.clip((318-yy)/22.,0,1)[...,None]
k=np.maximum(k,(hole*(yy<290)).astype(np.float32)[...,None]);dk=np.array([22,34,52],np.float32)
low=body*.45+dk*.55;body=np.where(hole[...,None]>0,np.where(yy[...,None]>286,low*(1-k)+cln*k,cln),body).astype(np.float32)
body=np.clip(body,0,255).astype(np.uint8)
# au-dessus de l'épaule de la carapace, la tête cachait le ciel : contour de carapace interpolé
cr=np.interp(xx[0],[575,600,641,684,709],[182,179,180,184,184]);ab=a.copy();ab[(xx>574)&(xx<710)&(yy<cr[None,:])&(h>0)]=0
cv2.imwrite('body0.png',body)
E1=cv2.erode(ab,np.ones((3,3)));Bc=bleed(body,E1);A=soft(ab)
cv2.imwrite('body.png',np.dstack([np.clip(Bc,0,255),A*255]).astype(np.uint8))
Hc=bleed(I,cv2.erode(h,np.ones((3,3))));cv2.imwrite('head.png',np.dstack([np.clip(Hc,0,255),hs*255]).astype(np.uint8))
# décor : chaque ligne relie ce qu'on voit à gauche et à droite
zz=((yy>70)&(yy<255)&(((xx>370)&(xx<520))|((xx>770)&(xx<915))))
gr=I.astype(int).sum(2);ref=cv2.resize(cv2.medianBlur(cv2.resize(I,(W//4,H//4)),71),(W,H)).astype(int).sum(2)
sm=cv2.dilate((zz&(gr-ref>14)).astype(np.uint8),np.ones((15,15)))&zz.astype(np.uint8)
m=cv2.dilate(a,np.ones((9,9)))|sm;o=I.astype(np.float32).copy()
for y in range(H):
    x=np.flatnonzero(m[y]);
    if not len(x):continue
    for seg in np.split(x,np.flatnonzero(np.diff(x)>1)+1):
        p,q=seg[0],seg[-1];L=I[y,max(0,p-14):p].mean(0) if p>0 else None;R=I[y,q+1:q+15].mean(0) if q<W-1 else None
        t=np.linspace(0,1,len(seg))[:,None];o[y,seg]=L*(1-t)+R*t
bl=cv2.GaussianBlur(o,(0,0),14);bs=cv2.GaussianBlur(o,(0,0),2.2)
w=np.clip((470-yy)/16.,0,1)[...,None];f=bl*w+bs*(1-w)
mm=cv2.GaussianBlur(m.astype(np.float32),(0,0),2.)[...,None];mm=np.maximum(mm,m[...,None]);out=o*(1-mm)+f*mm
out+=np.random.default_rng(1).normal(0,1.2,(H,W,1))*mm
cv2.imwrite('bg.png',np.clip(out,0,255).astype(np.uint8))
def over(im,b):
    al=im[...,3:].astype(float)/255;return b*(1-al)+im[...,:3]*al
B=cv2.imread('body.png',-1);Hh=cv2.imread('head.png',-1);pk=np.full((H,W,3),(255,0,255),float)
s1=over(B,pk);s2=over(Hh,pk);s3=over(Hh,over(B,cv2.imread('bg.png').astype(float)))
cv2.imwrite('chk.png',np.vstack([np.hstack([cv2.imread('bg.png'),s1]),np.hstack([s2,s3])])[::1])
z=cv2.resize(I[150:300,560:725],None,fx=6,fy=6,interpolation=cv2.INTER_CUBIC)
for k in range(0,165,20):cv2.putText(z,str(560+k),(k*6,12),0,.45,(255,255,255));cv2.line(z,(k*6,0),(k*6,900),(255,255,255),1)
for k in range(0,150,20):cv2.putText(z,str(150+k),(0,k*6+12),0,.45,(255,255,255));cv2.line(z,(0,k*6),(990,k*6),(255,255,255),1)
cv2.imwrite('zoom.png',z)
