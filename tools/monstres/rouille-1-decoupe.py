import cv2,numpy as np,glob
fs=sorted(glob.glob('f*.png'));I=cv2.imread(fs[-1]);H,W=I.shape[:2]
b,g,r=[I[...,k].astype(int) for k in range(3)]
warm=(r-b)
m=np.full((H,W),cv2.GC_PR_BGD,np.uint8)
m[warm>38]=cv2.GC_PR_FGD;m[warm>58]=cv2.GC_FGD
yy,xx=np.mgrid[:H,:W]
m[(warm<8)&~((yy>150)&(yy<560)&(xx>400)&(xx<880))]=cv2.GC_BGD
m[:, :290]=cv2.GC_BGD;m[:,985:]=cv2.GC_BGD;m[688:]=cv2.GC_BGD
cv2.grabCut(I,m,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
a=((m==1)|(m==3)).astype(np.uint8)
n,l,s,_=cv2.connectedComponentsWithStats(a);big=1+np.argmax(s[1:,4]);a=(l==big).astype(np.uint8)
# bouche les petits trous
n,l,s,_=cv2.connectedComponentsWithStats(1-a)
for k in range(1,n):
    if s[k,4]<900:a[l==k]=1
np.save('a.npy',a);v=I.copy();v[a==0]=(255,0,255);cv2.imwrite('cut.png',v)
