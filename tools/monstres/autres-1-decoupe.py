import cv2,numpy as np
G={'golem':[(485,95),(540,86),(640,92),(785,95),(800,180),(850,188),(845,245),(920,245),(950,320),(965,430),(1020,420),(1055,520),(1090,640),(1095,719),(195,719),(200,620),(210,500),(250,445),(320,425),(318,330),(365,245),(440,255),(432,190),(485,180)],
'hibou':[(505,120),(530,142),(558,150),(562,85),(595,85),(605,150),(690,152),(690,80),(718,80),(718,152),(775,132),(758,200),(775,300),(800,310),(800,250),(828,250),(838,350),(852,360),(850,430),(838,540),(790,622),(480,622),(445,540),(425,440),(425,345),(452,340),(452,250),(478,255),(490,310),(515,280),(520,180)],
'sirop':[(465,20),(560,-1),(700,-1),(690,90),(740,130),(745,200),(800,210),(910,260),(925,300),(965,330),(972,440),(930,500),(930,560),(1000,640),(1220,680),(1240,719),(40,719),(60,690),(300,640),(330,520),(262,560),(255,470),(290,420),(270,370),(200,380),(180,270),(205,180),(225,150),(260,180),(330,250),(330,360),(380,270),(480,210),(490,110)],
'voleur':[(550,110),(600,135),(680,140),(735,110),(750,160),(790,165),(790,130),(860,130),(850,190),(910,190),(905,240),(915,300),(895,390),(880,470),(850,480),(850,600),(930,640),(930,662),(740,662),(790,600),(800,500),(740,560),(800,600),(790,625),(660,612),(610,622),(510,622),(510,585),(400,575),(290,545),(270,470),(235,400),(330,440),(500,480),(500,350),(530,260),(530,190)]}
for m,P in G.items():
    I=cv2.imread(f'k-{m}.png');H,W=I.shape[:2];o=np.zeros((H,W),np.uint8);cv2.fillPoly(o,[np.array(P,np.int32)],1)
    er=cv2.erode(o,np.ones((3,3)),iterations=18,borderValue=1);g=np.where(o>0,cv2.GC_PR_FGD,cv2.GC_BGD).astype(np.uint8);g[er>0]=cv2.GC_FGD
    b=np.zeros((1,65));f=np.zeros((1,65));cv2.grabCut(I,g,None,b,f,8,cv2.GC_INIT_WITH_MASK);a=((g==1)|(g==3)).astype(np.uint8)
    a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((3,3)));n,l,s,_=cv2.connectedComponentsWithStats(a);keep=s[:,4]>150;keep[0]=False;a=keep[l].astype(np.uint8)
    n,l,s,_=cv2.connectedComponentsWithStats(1-a)
    for k in range(1,n):
        if s[k,4]<500:a[l==k]=1
    np.save(f'm-{m}.npy',a)
    d=cv2.dilate(a,np.ones((9,9)));hf=cv2.resize(cv2.inpaint(cv2.resize(I,(W//2,H//2),interpolation=cv2.INTER_AREA),cv2.resize(d,(W//2,H//2),interpolation=cv2.INTER_NEAREST),5,cv2.INPAINT_TELEA),(W,H),interpolation=cv2.INTER_CUBIC)
    k=np.maximum(cv2.GaussianBlur(d.astype(np.float32),(0,0),1.5),d)[...,None];bg=(I*(1-k)+hf*k).astype(np.uint8);cv2.imwrite(f'bg-{m}.png',bg)
    v=I.copy();v[a==0]=(255,0,255);cv2.imwrite(f'v-{m}.png',np.hstack([v,bg]))
R=[cv2.resize(cv2.imread(f'v-{m}.png'),(1280,360)) for m in G];cv2.imwrite('v.png',np.vstack([np.hstack(R[:2]),np.hstack(R[2:])]))
