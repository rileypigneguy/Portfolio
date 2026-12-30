"""Lay the real screenshots onto the rendered screens, in their true colours: comp2.py <render> <output>"""
import sys,json,numpy as np
from PIL import Image,ImageDraw
src,dst=sys.argv[1:3]
im=Image.open(src+'.png').convert('RGB');W,H=im.size
for q in json.load(open(src+'.json')):
    s=Image.open(f"/tmp/sc/{q['image']}-screen.png").convert('RGB');P=[(x*W,y*H) for x,y in q['corners']]
    # shrink the screenshot towards its size in the picture first, so the warp samples cleanly
    w=int(np.hypot(P[1][0]-P[0][0],P[1][1]-P[0][1])*2.2)
    if w<s.width: s=s.resize((w,round(w*s.height/s.width)),Image.LANCZOS)
    w,h=s.size;K=2;A=[];B=[]
    for (x,y),(u,v) in zip(P,[(0,0),(w,0),(w,h),(0,h)]):
        x*=K;y*=K;A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]];B+=[u,v]
    c=np.linalg.solve(np.array(A,float),np.array(B,float))
    m=Image.new('L',(w,h),0);ImageDraw.Draw(m).rounded_rectangle((0,0,w-1,h-1),q['radius']*w,fill=255)
    warp=lambda i,f:i.transform((W*K,H*K),Image.PERSPECTIVE,c,f).resize((W,H),Image.LANCZOS)
    im.paste(warp(s,Image.BICUBIC),(0,0),warp(m,Image.BILINEAR))
im.save(dst)
